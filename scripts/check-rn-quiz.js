/* Kiểm kho lý thuyết + trắc nghiệm React Native (data/rn-quiz/m01..m17.json) theo mục lục data/rn-quiz/muc-luc.json.
   Chạy: node scripts/check-rn-quiz.js              (kiểm đủ 17 module, in lỗi ✗, cảnh báo ⚠, thống kê; thoát mã 1 nếu có lỗi)
         node scripts/check-rn-quiz.js --module 7   (chỉ kiểm m07.json; dùng khi đang soạn từng module)
   Export validateRnModule / validateRnQuiz để scripts/check-content.js và tests/ gọi chung.
   Luật lấy từ docs/superpowers/specs/2026-12-01-trac-nghiem-react-native-design.md, mục "Luật kiểm nội dung". */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data', 'rn-quiz');

const KINDS = new Set(['component', 'hook', 'function', 'prop', 'type', 'cli', 'config', 'concept', 'flow']);
const NAME_IN_THEORY_KINDS = new Set(['component', 'hook', 'function', 'prop', 'type', 'cli', 'config']);
const PKG_REQUIRED_KINDS = new Set(['component', 'hook', 'function', 'prop', 'type']);
const Q_TYPES = new Set(['ten-ra-cong-dung', 'cong-dung-ra-ten', 'code-lam-gi', 'code-dien-cho-trong', 'luong-thu-tu', 'phan-biet']);
const WATCH_ONLY_BANNED = new Set(['code-lam-gi', 'code-dien-cho-trong']);
const SECTION_ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const MAX_SHORTEST_SHARE = 0.4;     // đáp án đúng là phương án ngắn nhất ở không quá 40% số câu
const MIN_SHORTEST_SHARE = 0.15;    // …và ở ít nhất 15%: nếu không, "loại câu dài nhất + câu ngắn nhất" thành mẹo đoán
const MAX_POSITION_SHARE = 0.4;     // một vị trí đáp án (A/B/C/D) không chiếm quá 40% số câu trong module
const LEN_RATIO_WARN = 2.5;
// Điều chỉnh 2026-12-02 (người dùng: "học thuộc cái cốt lõi, cái gì để làm gì, mức intern/fresher, thiên về code"):
const CORE_SECTION_ID = 'cot-loi';  // mục lý thuyết đầu tiên của mỗi bài: "Code cốt lõi" có khối ```
const MAX_ITEMS = 8;                 // mỗi bài tối đa 8 mục kiến thức cốt lõi
const MIN_CODE_SHARE = 0.6;          // bài không phải "chỉ xem": ít nhất 60% câu là câu code
const Q_LEN_WARN = 260;              // câu hỏi dài quá thì cảnh báo (nên ngắn, đọc một lần là hiểu)
const VI_DIACRITIC = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
// Phương án "là code": không có chữ tiếng Việt có dấu, và hoặc không có khoảng trắng, hoặc có ký tự code
const looksLikeCode = o => { const s = String(o).trim(); return !!s && !VI_DIACRITIC.test(s) && (!/\s/.test(s) || /[(){}<>=.'"`:;[\]/]/.test(s)); };
// Câu code: có đoạn code, hoặc cả 4 phương án đều là code (ví dụ "muốn làm X thì gọi hàm nào")
const isCodeQuestion = q => !!(q && (String(q.code || '').trim() || (Array.isArray(q.options) && q.options.length && q.options.every(looksLikeCode))));

const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const len = s => [...String(s)].length;
const pad2 = n => String(n).padStart(2, '0');
const lessonPrefix = (m, l) => 'm' + pad2(m) + '-l' + pad2(l) + '-';

// Dòng tiêu đề "#" nằm ngoài khối ``` (trong code, "# cài đặt" là chú thích shell, không tính)
function headingLines(md) {
  const out = [];
  let inCode = false;
  String(md || '').replace(/\r\n/g, '\n').split('\n').forEach(line => {
    if (/^\s*```/.test(line)) { inCode = !inCode; return; }
    if (!inCode && /^\s*#{1,6}\s/.test(line)) out.push(line.trim());
  });
  return out;
}
const wordCount = s => String(s || '').split(/\s+/).filter(Boolean).length;

/* doc: nội dung mNN.json; tocModule: phần tử tương ứng trong muc-luc.json.modules.
   seen (không bắt buộc): { items:Set, questions:Set } để bắt trùng id giữa các module. */
function validateRnModule(doc, tocModule, seen) {
  const errors = [];
  const warnings = [];
  const ids = seen || { items: new Set(), questions: new Set() };
  const stats = { module: tocModule ? tocModule.module : null, lessons: 0, items: 0, questions: 0, byType: {}, correctShortest: 0, positions: [0, 0, 0, 0], theoryWords: 0 };
  const tag = 'm' + pad2(tocModule ? tocModule.module : 0) + '.json';
  const err = (where, msg) => errors.push(tag + (where ? '#' + where : '') + ': ' + msg);
  const warn = (where, msg) => warnings.push(tag + (where ? '#' + where : '') + ': ' + msg);

  if (!tocModule) { err('', 'không có module này trong muc-luc.json'); return { errors, warnings, stats }; }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) { err('', 'gốc JSON phải là object'); return { errors, warnings, stats }; }
  if (doc.module !== tocModule.module) err('', `module phải là ${tocModule.module}`);
  if (doc.title !== tocModule.title) err('', `title phải đúng mục lục: "${tocModule.title}"`);
  if (!Array.isArray(doc.lessons)) { err('', 'thiếu mảng lessons'); return { errors, warnings, stats }; }
  if (doc.lessons.length !== tocModule.lessons.length) err('', `có ${doc.lessons.length} bài, mục lục có ${tocModule.lessons.length} bài`);

  tocModule.lessons.forEach((tl, li) => {
    const L = doc.lessons[li];
    const lw = 'bai-' + tl.lesson;
    if (!L || typeof L !== 'object') { err(lw, 'thiếu bài này'); return; }
    stats.lessons++;
    if (L.lesson !== tl.lesson) err(lw, `lesson phải là ${tl.lesson} (thứ tự theo mục lục)`);
    if (L.title !== tl.title) err(lw, `title phải đúng mục lục: "${tl.title}"`);
    if (L.watchOnly !== undefined && typeof L.watchOnly !== 'boolean') err(lw, 'watchOnly phải là true/false');
    const prefix = lessonPrefix(tocModule.module, tl.lesson);

    // ----- Lý thuyết -----
    const th = L.theory;
    const sectionMd = {};
    if (!th || typeof th !== 'object') err(lw, 'thiếu theory');
    else {
      if (!nonEmpty(th.intro_vi)) err(lw, 'theory.intro_vi rỗng');
      if (!Array.isArray(th.sections) || !th.sections.length) err(lw, 'theory.sections phải có ít nhất 1 mục');
      else th.sections.forEach((s, si) => {
        const sw = lw + '/' + (s && s.id ? s.id : 'muc-' + si);
        if (!s || typeof s !== 'object') { err(sw, 'mục lý thuyết phải là object'); return; }
        if (!nonEmpty(s.id) || !SECTION_ID_RE.test(s.id)) err(sw, 'id mục lý thuyết thiếu hoặc sai dạng (chữ thường, số, gạch ngang)');
        else if (Object.prototype.hasOwnProperty.call(sectionMd, s.id)) err(sw, 'id mục lý thuyết bị trùng trong bài');
        if (!nonEmpty(s.title)) err(sw, 'thiếu title');
        if (!nonEmpty(s.md)) err(sw, 'md rỗng');
        else {
          const hs = headingLines(s.md);
          if (hs.length) err(sw, 'md không được có dòng tiêu đề "#": ' + hs[0].slice(0, 40));
          if ((s.md.match(/```/g) || []).length % 2) err(sw, 'md có khối ``` chưa đóng');
          stats.theoryWords += wordCount(s.md);
        }
        if (nonEmpty(s.id)) sectionMd[s.id] = String(s.md || '');
      });
      if (!Array.isArray(th.recap_vi) || th.recap_vi.length < 3 || th.recap_vi.length > 8 || !th.recap_vi.every(nonEmpty)) err(lw, 'theory.recap_vi phải có 3–8 dòng không rỗng');
      if (!Array.isArray(th.sources) || !th.sources.some(u => /^https?:\/\//.test(String(u)))) err(lw, 'theory.sources phải có ít nhất một URL http');
      stats.theoryWords += wordCount(th.intro_vi);
    }

    // ----- Mục kiến thức -----
    const itemIds = new Set();
    if (!Array.isArray(L.items) || !L.items.length) err(lw, 'bài phải có ít nhất 1 mục kiến thức');
    (L.items || []).forEach((it, ii) => {
      const iw = lw + '/' + (it && it.id ? it.id : 'muc-kien-thuc-' + ii);
      if (!it || typeof it !== 'object') { err(iw, 'mục kiến thức phải là object'); return; }
      stats.items++;
      if (!nonEmpty(it.id) || !it.id.startsWith(prefix) || !SLUG_RE.test(it.id.slice(prefix.length))) err(iw, `id phải dạng ${prefix}<chữ-thường-gạch-ngang>`);
      else if (ids.items.has(it.id)) err(iw, 'id mục kiến thức bị trùng');
      else ids.items.add(it.id);
      if (nonEmpty(it.id)) itemIds.add(it.id);
      if (!KINDS.has(it.kind)) err(iw, 'kind không hợp lệ: ' + it.kind);
      if (!nonEmpty(it.name)) err(iw, 'thiếu name');
      if (!nonEmpty(it.purpose_vi)) err(iw, 'thiếu purpose_vi');
      if (typeof it.pkg !== 'string') err(iw, 'pkg phải là chuỗi (để "" nếu là khái niệm)');
      else if (PKG_REQUIRED_KINDS.has(it.kind) && !nonEmpty(it.pkg)) err(iw, `kind ${it.kind} phải có pkg`);
      if (!/^(code:.+|docs:https?:\/\/.+)$/.test(String(it.source || ''))) err(iw, 'source phải bắt đầu bằng "code:" hoặc "docs:http"');
      if (it.note_vi !== undefined && !nonEmpty(it.note_vi)) err(iw, 'note_vi có thì không được rỗng');
      if (!nonEmpty(it.section) || !Object.prototype.hasOwnProperty.call(sectionMd, it.section)) err(iw, 'section phải trỏ tới mục lý thuyết có thật trong bài: ' + it.section);
      else if (NAME_IN_THEORY_KINDS.has(it.kind) && nonEmpty(it.name) && !sectionMd[it.section].includes(it.name)) err(iw, `"${it.name}" không xuất hiện trong md của mục lý thuyết ${it.section}`);
    });

    // ----- Câu hỏi -----
    const perItem = {};
    (L.questions || []).forEach((q, qi) => {
      const qw = lw + '/' + (q && q.id ? q.id : 'cau-' + qi);
      if (!q || typeof q !== 'object') { err(qw, 'câu hỏi phải là object'); return; }
      stats.questions++;
      if (!nonEmpty(q.id) || !q.id.startsWith(prefix) || !SLUG_RE.test(q.id.slice(prefix.length))) err(qw, `id phải dạng ${prefix}q01…`);
      else if (ids.questions.has(q.id)) err(qw, 'id câu hỏi bị trùng');
      else ids.questions.add(q.id);
      if (!itemIds.has(q.item)) err(qw, 'item phải là id mục kiến thức của chính bài này: ' + q.item);
      if (!Q_TYPES.has(q.type)) err(qw, 'type không hợp lệ: ' + q.type);
      else {
        stats.byType[q.type] = (stats.byType[q.type] || 0) + 1;
        if (L.watchOnly && WATCH_ONLY_BANNED.has(q.type)) err(qw, `bài chỉ xem không dùng kiểu ${q.type}`);
      }
      if (!nonEmpty(q.q)) err(qw, 'thiếu q');
      if (q.code !== undefined && !nonEmpty(q.code)) err(qw, 'code có thì không được rỗng');
      if ((q.type === 'code-lam-gi' || q.type === 'code-dien-cho-trong') && !nonEmpty(q.code)) err(qw, `kiểu ${q.type} phải có code`);
      if (q.type === 'code-dien-cho-trong' && nonEmpty(q.code) && !q.code.includes('____')) err(qw, 'code-dien-cho-trong phải có chỗ trống ____ trong code');
      if (nonEmpty(q.code) && q.code.split('\n').length > 14) warn(qw, 'code dài hơn 14 dòng');
      if (!nonEmpty(q.explain_vi)) err(qw, 'thiếu explain_vi');
      const opts = q.options;
      if (!Array.isArray(opts) || opts.length !== 4 || !opts.every(nonEmpty)) { err(qw, 'options phải có đúng 4 chuỗi không rỗng'); return; }
      if (new Set(opts.map(norm)).size !== 4) err(qw, '4 phương án phải khác nhau');
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) { err(qw, 'answer phải là số nguyên 0–3'); return; }
      stats.positions[q.answer]++;
      const lens = opts.map(len);
      const right = lens[q.answer];
      const wrong = lens.filter((_, i) => i !== q.answer);
      if (!(Math.max(...wrong) > right)) err(qw, `đáp án đúng là phương án dài nhất (${right} ký tự); phải có phương án sai dài hơn`);
      if (right <= Math.min(...wrong)) stats.correctShortest++;
      const mx = Math.max(...lens), mn = Math.min(...lens);
      if (mn > 0 && mx / mn > LEN_RATIO_WARN) warn(qw, `phương án lệch độ dài (${mx}/${mn} ký tự > ${LEN_RATIO_WARN} lần)`);
      if (itemIds.has(q.item)) {
        perItem[q.item] = perItem[q.item] || { n: 0, types: new Set() };
        perItem[q.item].n++;
        if (Q_TYPES.has(q.type)) perItem[q.item].types.add(q.type);
      }
    });
    itemIds.forEach(id => {
      const p = perItem[id];
      if (!p || p.n < 2) err(lw + '/' + id, `mục kiến thức cần ít nhất 2 câu (đang có ${p ? p.n : 0})`);
      else if (p.types.size < 2) err(lw + '/' + id, '2 câu của mục kiến thức phải thuộc ít nhất 2 type khác nhau');
    });

    // ----- Luật "cốt lõi, thiên về code, mức intern/fresher" -----
    const secs = th && Array.isArray(th.sections) ? th.sections : [];
    if (!secs.length || secs[0].id !== CORE_SECTION_ID) err(lw, `mục lý thuyết đầu tiên phải là "Code cốt lõi" (id "${CORE_SECTION_ID}")`);
    else if (!/```/.test(String(secs[0].md || ''))) err(lw, `mục "${CORE_SECTION_ID}" phải có khối code \`\`\``);
    if (Array.isArray(L.items) && L.items.length > MAX_ITEMS) err(lw, `bài có ${L.items.length} mục kiến thức, tối đa ${MAX_ITEMS} mục cốt lõi`);
    const qs = Array.isArray(L.questions) ? L.questions : [];
    const nCode = qs.filter(isCodeQuestion).length;
    stats.codeQuestions = (stats.codeQuestions || 0) + nCode;
    if (!L.watchOnly && qs.length && nCode / qs.length < MIN_CODE_SHARE) err(lw, `chỉ ${nCode}/${qs.length} câu là câu code; cần ít nhất ${Math.round(MIN_CODE_SHARE * 100)}%`);
    qs.forEach(q => { if (q && typeof q.q === 'string' && q.q.length > Q_LEN_WARN) warn(lw + '/' + q.id, `câu hỏi dài ${q.q.length} ký tự, nên ngắn gọn hơn`); });
  });

  if (stats.questions >= 10) {
    if (stats.correctShortest / stats.questions > MAX_SHORTEST_SHARE) err('', `đáp án đúng là phương án ngắn nhất ở ${stats.correctShortest}/${stats.questions} câu (> ${MAX_SHORTEST_SHARE * 100}%): mẹo "chọn câu ngắn nhất" sẽ đúng quá nhiều`);
    else if (stats.correctShortest / stats.questions < MIN_SHORTEST_SHARE) warn('', `đáp án đúng là phương án ngắn nhất chỉ ở ${stats.correctShortest}/${stats.questions} câu (< ${MIN_SHORTEST_SHARE * 100}%): người làm có thể loại cả câu dài nhất lẫn câu ngắn nhất để đoán; nên cho đáp án đúng là phương án ngắn nhất ở khoảng 20–30% số câu`);
    const top = Math.max(...stats.positions);
    if (top / stats.questions > MAX_POSITION_SHARE) warn('', `vị trí đáp án lệch: A/B/C/D = ${stats.positions.join('/')} (app có trộn, nhưng nên rải đều)`);
  }
  return { errors, warnings, stats };
}

function loadToc() {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'muc-luc.json'), 'utf8'));
}
function moduleFile(n) { return path.join(DATA_DIR, 'm' + pad2(n) + '.json'); }

/* docs: { 1: doc, 2: doc, ... } (thiếu module nào thì báo lỗi module đó). toc: muc-luc.json. */
function validateRnQuiz(docs, toc) {
  const errors = [];
  const warnings = [];
  const seen = { items: new Set(), questions: new Set() };
  const all = [];
  const mods = (toc && Array.isArray(toc.modules) ? toc.modules : []).filter(m => m.quiz);
  if (!mods.length) errors.push('muc-luc.json: không có module nào quiz=true');
  mods.forEach(m => {
    const doc = docs ? docs[m.module] : null;
    if (!doc) { errors.push('m' + pad2(m.module) + '.json: chưa có file'); return; }
    const r = validateRnModule(doc, m, seen);
    errors.push(...r.errors); warnings.push(...r.warnings); all.push(r.stats);
  });
  const total = all.reduce((a, s) => ({ lessons: a.lessons + s.lessons, items: a.items + s.items, questions: a.questions + s.questions, correctShortest: a.correctShortest + s.correctShortest }), { lessons: 0, items: 0, questions: 0, correctShortest: 0 });
  return { errors, warnings, stats: all, total };
}

function loadDocs(toc, onlyModule) {
  const docs = {};
  const loadErrors = [];
  toc.modules.filter(m => m.quiz && (!onlyModule || m.module === onlyModule)).forEach(m => {
    const f = moduleFile(m.module);
    if (!fs.existsSync(f)) return;
    try { docs[m.module] = JSON.parse(fs.readFileSync(f, 'utf8')); }
    catch (e) { loadErrors.push(path.basename(f) + ': không đọc được JSON (' + e.message + ')'); }
  });
  return { docs, loadErrors };
}

function printStats(s) {
  const types = Object.keys(s.byType).sort().map(t => t + ' ' + s.byType[t]).join(', ');
  const avgWords = s.lessons ? Math.round(s.theoryWords / s.lessons) : 0;
  console.log(`  M${pad2(s.module)}: ${s.lessons} bài, ${s.items} mục, ${s.questions} câu, lý thuyết ~${avgWords} chữ/bài, đúng-là-ngắn-nhất ${s.correctShortest}/${s.questions}, vị trí A/B/C/D ${s.positions.join('/')}`);
  if (types) console.log('       ' + types);
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const mi = argv.indexOf('--module');
  const only = mi >= 0 ? parseInt(argv[mi + 1], 10) : 0;
  const toc = loadToc();
  const { docs, loadErrors } = loadDocs(toc, only);
  let res;
  if (only) {
    const tm = toc.modules.find(m => m.module === only && m.quiz);
    if (!tm) { console.log('✗ Module ' + only + ' không nằm trong phạm vi quiz'); process.exit(1); }
    res = docs[only] ? validateRnModule(docs[only], tm) : { errors: ['m' + pad2(only) + '.json: chưa có file'], warnings: [], stats: null };
    res.stats = res.stats ? [res.stats] : [];
  } else res = validateRnQuiz(docs, toc);
  const errors = loadErrors.concat(res.errors);
  res.warnings.forEach(w => console.log('⚠ ' + w));
  errors.forEach(e => console.log('✗ ' + e));
  console.log('Thống kê:');
  res.stats.forEach(printStats);
  console.log(errors.length ? `Có ${errors.length} lỗi.` : '✓ Kho trắc nghiệm React Native hợp lệ.');
  process.exitCode = errors.length ? 1 : 0;
}

module.exports = { validateRnModule, validateRnQuiz, loadToc, loadDocs, headingLines, isCodeQuestion, looksLikeCode };
