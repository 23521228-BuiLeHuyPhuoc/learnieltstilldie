/* Kiểm toàn bộ nội dung tĩnh của Trạm học sau khi sửa tay hoặc nhờ chatbot/web sửa phần lỗi thời.
   Chạy: node scripts/check-content.js            (kiểm, in lỗi, thoát mã 1 nếu có lỗi)
         node scripts/check-content.js --stale    (thêm: liệt kê thẻ quá hạn kiểm lại)
   Bộ đề DSA kiểm riêng: node scripts/check-dsa.js */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'js', 'core.js'));
const Content = require(path.join(ROOT, 'server', 'content.js'));
const { validateCollocations } = require(path.join(ROOT, 'scripts', 'check-collocations.js'));
const { validateIdioms } = require(path.join(ROOT, 'scripts', 'check-idioms.js'));
const RnQuiz = require(path.join(ROOT, 'scripts', 'check-rn-quiz.js'));
const ItVocab = require(path.join(ROOT, 'server', 'it-vocab.js'));
const IeltsVocab = require(path.join(ROOT, 'server', 'ielts-vocab.js'));
const LyThuyet = require(path.join(ROOT, 'server', 'ly-thuyet.js'));
const HinhSach = require(path.join(ROOT, 'server', 'hinh-sach.js'));

const errors = [];
const warns = [];
const err = (where, msg) => errors.push(where + ': ' + msg);
function load(rel) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
  catch (e) { err(rel, 'không đọc được JSON (' + e.message + ')'); return null; }
}
function collect(res) {
  if (!res) return;
  (res.warnings || []).forEach(w => warns.push(w));
  (res.errors || []).forEach(e => errors.push(e));
}

// ---------- Thẻ kiến thức ----------
const cardsDoc = load('data/cards/cards.json');
let cardIds = null;
if (cardsDoc) {
  const r = Content.validateDocument('card', cardsDoc, { rootDir: ROOT });
  collect(r);
  cardIds = r.ids;
}

// ---------- Lộ trình ----------
const roadmap = load('data/roadmap.json');
if (roadmap) {
  collect(Content.validateDocument('milestone', roadmap, { rootDir: ROOT, cardIds }));
}

// ---------- Ngữ pháp ----------
const grammar = load('data/grammar/topics.json');
if (grammar) {
  collect(Content.validateDocument('grammar', grammar, { rootDir: ROOT }));
}

// ---------- Bộ đề DSA (chỉ kiểm khung; chạy lời giải bằng scripts/check-dsa.js) ----------
const dsa = load('data/dsa/problems.json');
if (dsa) {
  collect(Content.validateDocument('dsa', dsa, { rootDir: ROOT }));
}

// ---------- Bẫy collocation ----------
const collocations = load('data/wordlists/collocations.json');
if (collocations) {
  collect(validateCollocations(collocations));
}

// ---------- Idiom ----------
const idioms = load('data/wordlists/idioms.json');
if (idioms) {
  collect(validateIdioms(idioms));
}

// ---------- Từ vựng phỏng vấn IT ----------
const itVocab = load('data/wordlists/it-interview.json');
if (itVocab) {
  collect(ItVocab.validateItVocab(itVocab));
}

// ---------- Từ vựng 20 chủ đề IELTS Academic (đợt B) ----------
const ieltsVocab = load('data/wordlists/ielts-topics.json');
let ieltsVocabRes = null;
if (ieltsVocab) {
  ieltsVocabRes = IeltsVocab.validateIeltsVocab(ieltsVocab);
  collect(ieltsVocabRes);
}

// Đợt 6.0: mọi bài học IELTS (Writing/Speaking, chiến thuật L/R, sổ lỗi, nhóm phát âm) phải có danh sách nguồn
// { label, url } trỏ tới nơi uy tín: ielts.org, Cambridge, British Council, IDP, từ điển Cambridge/Oxford, bài nghiên cứu đã duyệt.
const SOURCE_HOSTS = ['ielts.org', 'cambridgeenglish.org', 'cambridge.org', 'dictionary.cambridge.org', 'takeielts.britishcouncil.org',
  'britishcouncil.org', 'idp.com', 'ielts.idp.com', 'oxfordlearnersdictionaries.com', 'mdpi.com', 'real.mtak.hu'];
function checkSources(lbl, sources) {
  if (!Array.isArray(sources) || !sources.length) return err(lbl, 'thiếu sources (nguồn đối chiếu)');
  sources.forEach((x, i) => {
    let host = '';
    try { host = new URL(String((x && x.url) || '')).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
    if (!x || typeof x.label !== 'string' || !x.label.trim()) err(lbl, 'nguồn ' + (i + 1) + ' thiếu label');
    if (!/^https:\/\//.test(String((x && x.url) || '')) || !SOURCE_HOSTS.some(h => host === h || host.endsWith('.' + h))) err(lbl, 'nguồn ' + (i + 1) + ' không thuộc danh sách nguồn uy tín: ' + ((x && x.url) || ''));
  });
}
if (ieltsVocab && Array.isArray(ieltsVocab.sources)) checkSources('data/wordlists/ielts-topics.json', ieltsVocab.sources);
else if (ieltsVocab) err('data/wordlists/ielts-topics.json', 'thiếu sources');

// ---------- 22/12: bài học ngữ pháp tự soạn (data/grammar/bai-hoc) ----------
let nGramLessons = 0, nGramQs = 0;
const noLevel = [];   // bài học chưa có căn cứ để xếp độ khó: không phải lỗi, in ra để biết
{
  const GL = require('../server/grammar-lessons.js');
  const gdir = path.join(ROOT, 'data', 'grammar', 'bai-hoc');
  const ids = new Set(((grammar && grammar.topics) || []).map(t => t.id));
  const files = fs.existsSync(gdir) ? fs.readdirSync(gdir).filter(f => f.endsWith('.json') && f !== 'muc-luc.json').sort() : [];
  const docs = files.map(file => ({ file, lessons: (load('data/grammar/bai-hoc/' + file) || {}).lessons || [] }));
  docs.forEach(({ file, lessons }) => lessons.forEach(l => {
    const lbl = 'bai-hoc/' + file + ' · ' + (l && l.id);
    GL.lessonProblems(l, ids).forEach(p => err(lbl, p));
    checkSources(lbl, l && l.sources);
    if (l && !l.level) noLevel.push(l.id);
    nGramLessons++; nGramQs += ((l && l.practice) || []).length;
  }));
  if (files.length) {
    const built = GL.buildIndex(docs);
    built.problems.forEach(p => err('bai-hoc', p));
    const idx = load('data/grammar/bai-hoc/muc-luc.json');
    if (idx && JSON.stringify(idx) !== JSON.stringify(built.index)) err('bai-hoc/muc-luc.json', 'mục lục cũ, chạy lại node scripts/build-bai-ngu-phap.js');
  }
}

// ---------- 22/12: bài kỹ năng IELTS tự soạn (data/ielts/bai-hoc) ----------
let nSkillLessons = 0, nSkillQs = 0;
{
  const GL = require('../server/grammar-lessons.js');
  const sdir = path.join(ROOT, 'data', 'ielts', 'bai-hoc');
  const files = fs.existsSync(sdir) ? fs.readdirSync(sdir).filter(f => f.endsWith('.json') && f !== 'muc-luc.json') : [];
  files.filter(f => !GL.SKILLS.includes(f.replace('.json', ''))).forEach(f => err('ielts/bai-hoc/' + f, 'tên file phải là một trong ' + GL.SKILLS.join(', ')));
  const docs = GL.SKILLS.map(s => s + '.json').filter(f => files.includes(f)).map(file => ({ file, lessons: (load('data/ielts/bai-hoc/' + file) || {}).lessons || [] }));
  docs.forEach(({ file, lessons }) => lessons.forEach(l => {
    const lbl = 'ielts/bai-hoc/' + file + ' · ' + (l && l.id);
    GL.skillLessonProblems(l).forEach(p => err(lbl, p));
    if (l && l.skill !== file.replace('.json', '')) err(lbl, 'skill không khớp tên file');
    checkSources(lbl, l && l.sources);
    if (l && !l.level) noLevel.push(l.id);
    ((l && l.practice) || []).forEach((q, i) => {
      (q.answer || []).forEach(a => { if (!C.grammarLessonOk(q, a)) err(lbl, 'câu ' + (i + 1) + ': bộ chấm không nhận đáp án "' + a + '"'); });
      (q.options || []).filter(o => !(q.answer || []).includes(o)).forEach(o => { if (C.grammarLessonOk(q, o)) err(lbl, 'câu ' + (i + 1) + ': bộ chấm nhận nhầm "' + o + '"'); });
    });
    nSkillLessons++; nSkillQs += ((l && l.practice) || []).length;
  }));
  if (docs.length) {
    const built = GL.buildSkillIndex(docs);
    built.problems.forEach(p => err('ielts/bai-hoc', p));
    const idx = load('data/ielts/bai-hoc/muc-luc.json');
    if (idx && JSON.stringify(idx) !== JSON.stringify(built.index)) err('ielts/bai-hoc/muc-luc.json', 'mục lục cũ, chạy lại node scripts/build-bai-ngu-phap.js');
  }
  // Bài đọc theo dạng đề, bài chiến thuật, sổ lỗi, nhóm phát âm: có nhãn độ khó đúng khoảng, hoặc noLevel ghi vì sao chưa có
  const oldLevel = (file, xs) => (xs || []).forEach((l, i) => {
    const lbl = file + '#' + ((l && l.id) || i);
    if (l && l.level) GL.levelProblems(l.level).forEach(p => err(lbl, p));
    else if (l && typeof l.noLevel === 'string' && l.noLevel.trim()) noLevel.push(l.id);
    else err(lbl, 'thiếu level (nhãn độ khó), hoặc noLevel ghi lý do chưa có căn cứ');
  });
  oldLevel('data/ielts/lessons.json', (load('data/ielts/lessons.json') || {}).lessons);
  oldLevel('data/ielts/lr-strategies.json', (load('data/ielts/lr-strategies.json') || {}).strategies);
  oldLevel('data/ielts/error-lessons.json', (load('data/ielts/error-lessons.json') || {}).lessons);
  oldLevel('data/ielts/pron-drills.json', (load('data/ielts/pron-drills.json') || {}).groups);
}

// ---------- 20/12: đề tự soạn (data/ielts/tu-soan) và ngân hàng câu vá lỗi ----------
// Mỗi câu phải chỉ đúng chỗ chứa đáp án; bài dựa trên sự kiện thật phải ghi nơi đối chiếu (facts).
const FACT_HOSTS = ['en.wikipedia.org', 'journals.plos.org', 'doi.org', 'croptrust.org', 'devonwildlifetrust.org', 'britannica.com', 'pmc.ncbi.nlm.nih.gov', 'journals.biologists.com'];
const KOKORO_VOICES = new Set(['af_heart', 'af_bella', 'af_nicole', 'bf_emma', 'af_kore', 'am_michael', 'am_puck', 'am_fenrir', 'bf_isabella', 'bm_fable', 'bm_george', 'bm_lewis']);
// 22/12: hình trong đề cắt từ PDF sách trên máy người học. Repo chỉ giữ dạng đề và vị trí hình, không giữ hình hay lời đề.
const figFile = 'data/ielts/hinh-sach.json';
const figIndex = load(figFile);
if (figIndex) {
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  ['files', 'w1', 'rieng'].forEach(k => { if (!isObj(figIndex[k])) err(figFile, 'thiếu mục ' + k); });
  const files = figIndex.files || {}, w1 = figIndex.w1 || {}, rieng = figIndex.rieng || {};
  const checkFig = (lbl, x) => {
    const list = x && x.fig;
    if (!Array.isArray(list) || !list.length) return err(lbl, 'thiếu khung hình (fig)');
    list.forEach(b => { if (!HinhSach.boxOk(b) || b[0] < 1) err(lbl, 'khung hình không hợp lệ, cần [trang, trái, trên, phải, dưới] theo phần trăm: ' + JSON.stringify(b)); });
  };
  Object.keys(files).forEach(f => {
    if (!/\.pdf$/i.test(f) || /\\|^\/|^[a-z]:|(^|\/)\.\.(\/|$)/i.test(f)) err(figFile, 'đường dẫn file phải là PDF tính từ thư mục sách: ' + f);
    if (!Number.isInteger(files[f]) || files[f] <= 0) err(figFile, 'cỡ file không hợp lệ: ' + f);
  });
  Object.keys(w1).forEach(k => {
    const lbl = figFile + '#' + k;
    if (!/^[a-z]+\d*-t\d+$/.test(k)) err(lbl, 'mã đề Task 1 không đúng dạng');
    if (!C.ieltsWType(1, w1[k] && w1[k].type)) err(lbl, 'dạng Task 1 lạ: ' + (w1[k] && w1[k].type));
    checkFig(lbl, w1[k]);
    // Mỗi Test của Cambridge là một PDF riêng; thiếu cỡ file thì web luôn hiện cả trang thay vì hình cắt
    const cam = k.match(/^cam(\d+)-t(\d+)$/);
    if (cam && !files['Cambridge ' + cam[1] + ' Academic/Test ' + cam[2] + ' - Writing va Speaking.pdf']) err(lbl, 'chưa ghi cỡ file PDF của đề này trong files');
  });
  Object.keys(rieng).forEach(k => {
    const lbl = figFile + '#' + k, x = rieng[k] || {};
    if (w1[k]) err(lbl, 'trùng mã với một đề Task 1');
    if (!x.pdf || !files[x.pdf]) err(lbl, 'file PDF của hình chưa có trong files: ' + x.pdf);
    if (!String(x.src || '').trim()) err(lbl, 'thiếu nguồn của hình (src)');
    checkFig(lbl, x);
  });
}
const ownList = load('data/ielts/tu-soan/muc-luc.json');
((ownList && ownList.tests) || []).forEach(meta => {
  const file = 'data/ielts/tu-soan/' + meta.file;
  const t = load(file);
  if (!t) return;
  if (t.id !== meta.id || t.skill !== meta.skill || t.name !== meta.name) err(file, 'id, skill hoặc name lệch với muc-luc.json');
  C.validateOwnTest(t, { voices: KOKORO_VOICES, figs: figIndex }).forEach(m => err(file, m));
  (t.parts || []).forEach(p => {
    (p.facts || []).forEach(x => {
      let host = '';
      try { host = new URL(x.url).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
      if (!x.label || !FACT_HOSTS.includes(host)) err(file + '#' + p.id, 'nguồn sự kiện không hợp lệ: ' + (x && x.url));
    });
    const mp = (meta.parts || []).find(x => x.id === p.id);
    const types = [...new Set(p.groups.map(g => g.type))].join(',');
    if (!mp || mp.title !== p.title || mp.topic !== p.topic || (mp.types || []).join(',') !== types) err(file + '#' + p.id, 'mục lục chưa khớp (chạy node scripts/build-tu-soan.js)');
  });
});
const fixBank = load('data/ielts/bai-va.json');
if (fixBank) {
  const seenB = new Set();
  C.validateFixBank(fixBank).forEach(m => err('data/ielts/bai-va.json', m));
  (fixBank.banks || []).forEach(b => { seenB.add(b.id); checkSources('data/ielts/bai-va.json#' + b.id, b.sources); });
  C.IELTS_FIX_IDS.forEach(id => { if (!seenB.has(id)) err('data/ielts/bai-va.json', 'thiếu ngân hàng cho mẫu lỗi ' + id); });
}
// Đề Viết/Nói tự soạn: đủ phân tích đề, khung đoạn, gợi ý; Task 1 đi theo đề trong sách và đúng dạng với hình
const ownWS = load('data/ielts/tu-soan/viet-noi.json');
if (ownWS) C.validateOwnWS(ownWS, figIndex).forEach(m => err('data/ielts/tu-soan/viet-noi.json', m));
// Khóa học theo module: mỗi bài giảng gắn vào phải có thật, mỗi dạng câu phải có module dạy
const courseFile = load('data/ielts/khoa-hoc.json');
if (courseFile) {
  const lsF = load('data/ielts/lessons.json'), lrF = load('data/ielts/lr-strategies.json');
  const lessonIds = new Set([...((lsF && lsF.lessons) || []).map(x => x.id), ...((lrF && lrF.strategies) || []).map(x => x.id)]);
  C.validateCourse(courseFile, lessonIds).forEach(m => err('data/ielts/khoa-hoc.json', m));
}

// ---------- Bài học Writing/Speaking & Chiến thuật L/R IELTS ----------
const ieltsLessons = load('data/ielts/lessons.json');
if (ieltsLessons) {
  if (!Array.isArray(ieltsLessons.lessons) || !ieltsLessons.lessons.length) {
    err('data/ielts/lessons.json', 'thiếu mảng lessons');
  } else {
    const seenL = new Set();
    ieltsLessons.lessons.forEach((l, i) => {
      const lbl = 'data/ielts/lessons.json#' + ((l && l.id) || i);
      if (!l || !l.id || !l.title || !l.lead || !['writing', 'speaking'].includes(l.skill)) err(lbl, 'thiếu trường cơ bản');
      else if (seenL.has(l.id)) err(lbl, 'trùng id bài học');
      else seenL.add(l.id);
      if (!Array.isArray(l && l.sections) || !l.sections.length) err(lbl, 'thiếu sections');
      checkSources(lbl, l && l.sources);
    });
  }
}

// Đợt 2: bài học sổ lỗi IELTS. id phải là nhóm lỗi trong IELTS_ERR_CATS; mỗi bài có quy tắc và đúng 5 câu luyện
const errLessons = load('data/ielts/error-lessons.json');
if (errLessons) {
  if (!Array.isArray(errLessons.lessons) || !errLessons.lessons.length) {
    err('data/ielts/error-lessons.json', 'thiếu mảng lessons');
  } else {
    const seenE = new Set();
    errLessons.lessons.forEach((l, i) => {
      const lbl = 'data/ielts/error-lessons.json#' + ((l && l.id) || i);
      if (!l || !C.IELTS_ERR_CATS[l.id] || !l.label) return err(lbl, 'id không phải nhóm lỗi trong IELTS_ERR_CATS hoặc thiếu label');
      if (seenE.has(l.id)) err(lbl, 'trùng id');
      seenE.add(l.id);
      if (!Array.isArray(l.rules_vi) || l.rules_vi.length < 2) err(lbl, 'cần ít nhất 2 quy tắc');
      checkSources(lbl, l.sources);
      if (!Array.isArray(l.practice) || l.practice.length !== 5) err(lbl, 'cần đúng 5 câu luyện');
      (l.practice || []).forEach((p, j) => {
        const right = p && Array.isArray(p.right) ? p.right.filter(x => typeof x === 'string' && x.trim()) : [];
        if (!p || typeof p.wrong !== 'string' || !p.wrong.trim() || !right.length) return err(lbl + ' câu ' + (j + 1), 'thiếu câu sai hoặc cách sửa');
        if (right.some(r => C.ieltsNormSent(r) === C.ieltsNormSent(p.wrong))) err(lbl + ' câu ' + (j + 1), 'cách sửa trùng câu sai');
      });
    });
  }
}

// Đợt 3: tầng 4 lộ trình từ vựng (cụm theo chức năng). Mỗi cụm thuộc một chức năng có thật, đủ nghĩa,
// dạng dùng, ví dụ Anh/Việt; câu ví dụ phải chứa cụm (so theo gốc từ đầu của cụm, vì động từ được chia thì);
// không trùng chữ với nhau.
const funcPhrases = load('data/wordlists/function-phrases.json');
if (funcPhrases) {
  const FP = 'data/wordlists/function-phrases.json';
  const fns = Array.isArray(funcPhrases.functions) ? funcPhrases.functions : [];
  const items = Array.isArray(funcPhrases.items) ? funcPhrases.items : [];
  if (!fns.length || !items.length) err(FP, 'thiếu functions hoặc items');
  const fnIds = new Set();
  fns.forEach((f, i) => {
    if (!f || !f.id || !f.vi) return err(FP + '#functions/' + i, 'thiếu id hoặc vi');
    if (fnIds.has(f.id)) err(FP + '#' + f.id, 'trùng id chức năng');
    fnIds.add(f.id);
  });
  const seenP = new Set();
  const USES = new Set(['T1', 'T2', 'S']);
  // Từ chức năng bỏ qua khi so câu ví dụ với cụm (động từ bất quy tắc như rise → rose vẫn qua nhờ từ còn lại).
  const FP_STOP = new Set(['the', 'and', 'for', 'that', 'this', 'with', "i'd", 'are', 'was']);
  items.forEach((it, i) => {
    const lbl = FP + '#' + ((it && it.phrase) || i);
    if (!it || typeof it.phrase !== 'string' || !it.phrase.trim()) return err(lbl, 'thiếu phrase');
    const key = C.normalizeText(it.phrase);
    if (seenP.has(key)) err(lbl, 'trùng cụm');
    seenP.add(key);
    if (!fnIds.has(it.func)) err(lbl, 'func không có trong functions');
    ['meaning_vi', 'pattern', 'note_vi', 'example_en', 'example_vi'].forEach(k => { if (typeof it[k] !== 'string' || !it[k].trim()) err(lbl, 'thiếu ' + k); });
    if (!Array.isArray(it.use) || !it.use.length || it.use.some(u => !USES.has(u))) err(lbl, 'use phải là mảng gồm T1, T2, S');
    const ex = String(it.example_en || '').toLowerCase();
    const words = String(it.phrase).toLowerCase().split(/\s+/).map(w => w.replace(/[^a-z']/g, '')).filter(w => w.length >= 3 && !FP_STOP.has(w));
    const hits = words.filter(w => ex.indexOf(w.length > 5 ? w.slice(0, -2) : w) >= 0).length;
    if (words.length && hits < Math.ceil(words.length / 2)) err(lbl, 'câu ví dụ không chứa cụm');
  });
  fns.forEach(f => { if (f && f.id && !items.some(it => it && it.func === f.id)) err(FP + '#' + f.id, 'chức năng chưa có cụm nào'); });
}

// Đợt 4c: bài luyện phát âm. Đuôi -s/-ed phải khớp quy tắc theo âm cuối của từ gốc và khớp IPA; trọng âm: các âm tiết ghép lại
// đúng chữ của từ, vị trí nhấn hợp lệ, IPA có dấu nhấn chính; cặp từ: hai từ khác nhau, đủ IPA, nhóm có thật, id không trùng.
const pronDrills = load('data/ielts/pron-drills.json');
if (pronDrills) {
  const PD = 'data/ielts/pron-drills.json';
  const groups = Array.isArray(pronDrills.groups) ? pronDrills.groups : [];
  const items = Array.isArray(pronDrills.items) ? pronDrills.items : [];
  if (!groups.length || !items.length) err(PD, 'thiếu groups hoặc items');
  const gIds = new Set(groups.filter(g => g && g.id && g.title && g.desc_vi).map(g => g.id));
  if (gIds.size !== groups.length) err(PD, 'nhóm thiếu id/title/desc_vi');
  groups.forEach(g => checkSources(PD + '#' + ((g && g.id) || '?'), g && g.sources));
  const seenPd = new Set();
  const ipaOk = x => typeof x === 'string' && /^\/[^/]+\/$/.test(x);
  items.forEach((it, i) => {
    const lbl = PD + '#' + ((it && it.id) || i);
    if (!it || !it.id) return err(lbl, 'thiếu id');
    if (seenPd.has(it.id)) err(lbl, 'trùng id');
    seenPd.add(it.id);
    if (!gIds.has(it.group)) err(lbl, 'group không có trong groups');
    if (it.kind === 'pair') {
      if (!it.a || !it.b || !it.a.w || !it.b.w || it.a.w === it.b.w) err(lbl, 'cặp từ phải có a.w, b.w khác nhau');
      if (!ipaOk(it.a && it.a.ipa) || !ipaOk(it.b && it.b.ipa)) err(lbl, 'thiếu IPA dạng /.../');
      if (!it.note_vi) err(lbl, 'thiếu note_vi');
    } else if (it.kind === 's' || it.kind === 'ed') {
      const rule = C.ieltsPronEndingRule(it.kind, it.last);
      if (it.ans !== rule) err(lbl, 'đáp án ' + it.ans + ' sai quy tắc (âm cuối /' + it.last + '/ phải là ' + rule + ')');
      const tail = { s: 's', z: 'z', iz: 'ɪz', t: 't', d: 'd', id: 'ɪd' }[it.ans];
      if (!ipaOk(it.ipa) || !it.ipa.replace(/\/$/, '').endsWith(tail)) err(lbl, 'IPA không kết thúc bằng /' + tail + '/');
      if (it.kind === 's' ? !/s$/.test(it.w) : !/ed$/.test(it.w)) err(lbl, 'từ không có đuôi ' + (it.kind === 's' ? '-s' : '-ed'));
    } else if (it.kind === 'stress') {
      const syl = Array.isArray(it.syl) ? it.syl : [];
      if (syl.length < 2 || syl.join('') !== it.w) err(lbl, 'các âm tiết ghép lại không ra chữ ' + it.w);
      if (!Number.isInteger(it.st) || it.st < 0 || it.st >= syl.length) err(lbl, 'vị trí trọng âm không hợp lệ');
      if (!ipaOk(it.ipa) || it.ipa.indexOf('ˈ') < 0) err(lbl, 'IPA thiếu dấu nhấn ˈ');
      if (!it.ex || it.ex.toLowerCase().indexOf(it.w.slice(0, -2)) < 0) err(lbl, 'câu ví dụ không chứa từ');
    } else err(lbl, 'kind lạ: ' + it.kind);
  });
  // Từ có hai cách nhấn theo từ loại phải ghi pos
  const byWord = {};
  items.filter(x => x && x.kind === 'stress').forEach(x => { (byWord[x.w] = byWord[x.w] || []).push(x); });
  Object.keys(byWord).forEach(w => { if (byWord[w].length > 1 && byWord[w].some(x => !x.pos)) err(PD + '#' + w, 'từ có nhiều cách nhấn phải ghi pos'); });
  groups.forEach(g => { if (g && g.id && !items.some(it => it && it.group === g.id)) err(PD + '#' + g.id, 'nhóm chưa có câu nào'); });
}

const ieltsStrategies = load('data/ielts/lr-strategies.json');
if (ieltsStrategies) {
  if (!Array.isArray(ieltsStrategies.strategies) || !ieltsStrategies.strategies.length) {
    err('data/ielts/lr-strategies.json', 'thiếu mảng strategies');
  } else {
    const seenS = new Set();
    const covered = { listening: new Set(), reading: new Set() };
    ieltsStrategies.strategies.forEach((s, i) => {
      const lbl = 'data/ielts/lr-strategies.json#' + ((s && s.id) || i);
      if (!s || !s.id || !s.title || !s.lead || !['listening', 'reading'].includes(s.skill)) {
        err(lbl, 'thiếu trường cơ bản (id/skill/title/lead)');
      } else {
        if (seenS.has(s.id)) err(lbl, 'trùng id chiến thuật');
        seenS.add(s.id);
        if (s.type) covered[s.skill].add(s.type);
      }
      if (!Array.isArray(s && s.steps) || s.steps.length < 3) err(lbl, 'cần ít nhất 3 bước làm bài');
      if (!Array.isArray(s && s.traps) || s.traps.length < 2) err(lbl, 'cần ít nhất 2 bẫy hay gặp');
      if (!s || !s.example || !s.example.source || !s.example.question || !s.example.answer || !s.example.why_vi) err(lbl, 'thiếu ví dụ minh họa');
      if (!Array.isArray(s && s.checklist) || s.checklist.length < 2) err(lbl, 'cần ít nhất 2 mục checklist');
      checkSources(lbl, s && s.sources);
    });
    ['listening', 'reading'].forEach(sk => {
      (C.IELTS_TYPES[sk] || []).forEach(tp => {
        if (!covered[sk].has(tp.id)) err('data/ielts/lr-strategies.json', 'thiếu chiến thuật cho ' + sk + '/' + tp.id);
      });
    });
  }
}

// ---------- Lý thuyết + trắc nghiệm React Native (data/rn-quiz) ----------
let rnTotal = null;
try {
  const rnToc = RnQuiz.loadToc();
  const { docs, loadErrors } = RnQuiz.loadDocs(rnToc);
  loadErrors.forEach(e => errors.push('rn-quiz/' + e));
  const r = RnQuiz.validateRnQuiz(docs, rnToc);
  collect({ errors: r.errors.map(e => 'rn-quiz/' + e), warnings: r.warnings.map(w => 'rn-quiz/' + w) });
  rnTotal = r.total;
} catch (e) {
  err('data/rn-quiz', 'không kiểm được (' + e.message + ')');
}

// ---------- Xưởng Thuật toán C++ (data/cpp-algo) ----------
const caCurPath = path.join(ROOT, 'data', 'cpp-algo', 'curriculum.json');
let caTotal = null;
if (fs.existsSync(caCurPath)) {
  const caCur = load('data/cpp-algo/curriculum.json');
  if (caCur) {
    if (!Array.isArray(caCur.parts) || !Array.isArray(caCur.chapters)) {
      err('data/cpp-algo/curriculum.json', 'thiếu parts hoặc chapters');
    } else {
      let lessons = 0, exercises = 0, quizzes = 0;
      const seenEx = new Set();
      caCur.chapters.forEach(ch => {
        if (!ch || !ch.id || !ch.ready) return;
        const chDoc = load('data/cpp-algo/lessons/' + ch.id + '.json');
        if (!chDoc || !Array.isArray(chDoc.lessons)) {
          err('data/cpp-algo/lessons/' + ch.id + '.json', 'thiếu danh sách lessons');
          return;
        }
        chDoc.lessons.forEach(l => {
          lessons++;
          if (!l || !l.id || !l.title || !Array.isArray(l.goals) || l.goals.length < 2 || !Array.isArray(l.sections) || !l.sections.length) {
            err('cpp-algo/' + ((l && l.id) || ch.id), 'thiếu trường cơ bản của bài học');
          }
          if (!Array.isArray(l.exercises) || l.exercises.length < 2) {
            err('cpp-algo/' + ((l && l.id) || ch.id), 'cần ít nhất 2 bài tập');
          } else {
            l.exercises.forEach(ex => {
              exercises++;
              if (!ex || !ex.id || seenEx.has(ex.id)) err('cpp-algo/' + ch.id, 'id bài tập rỗng hoặc trùng: ' + (ex && ex.id));
              else seenEx.add(ex.id);
              if (!ex || (ex.difficulty !== 'easy' && ex.difficulty !== 'medium') || !Array.isArray(ex.tests) || ex.tests.length < 3 || !Array.isArray(ex.hints) || ex.hints.length !== 3) {
                err('cpp-algo/' + ((ex && ex.id) || ch.id), 'bài tập thiếu difficulty/tests/hints hợp lệ');
              }
            });
          }
          if (!Array.isArray(l.quiz) || l.quiz.length < 2) {
            err('cpp-algo/' + ((l && l.id) || ch.id), 'cần ít nhất 2 câu hỏi nhanh');
          } else {
            quizzes += l.quiz.length;
          }
        });
        if (chDoc.project) {
          exercises++;
          if (!chDoc.project.id || !Array.isArray(chDoc.project.tests) || chDoc.project.tests.length < 3 || !Array.isArray(chDoc.project.hints) || chDoc.project.hints.length !== 3) {
            err('cpp-algo/' + ch.id + '/project', 'thử thách chương thiếu tests/hints hợp lệ');
          }
        }
      });
      caTotal = { chapters: caCur.chapters.filter(c => c && c.ready).length, lessons, exercises, quizzes };
    }
  }
}

// ---------- Lý thuyết phỏng vấn C++ (data/ly-thuyet, không chạy g++) ----------
const ltIdxPath = path.join(ROOT, 'data', 'ly-thuyet', 'index.json');
let ltTotal = null;
if (fs.existsSync(ltIdxPath)) {
  const ltIdx = load('data/ly-thuyet/index.json');
  if (ltIdx && Array.isArray(ltIdx.parts) && Array.isArray(ltIdx.lessons)) {
    const ltLessons = ltIdx.lessons
      .map(m => m && m.id ? load('data/ly-thuyet/bai/' + m.id + '.json') : null)
      .filter(Boolean);
    const ltOutline = { parts: ltIdx.parts, order: ltIdx.lessons.map(m => m && m.id) };
    const ltErrs = LyThuyet.validateAll(ltOutline, ltLessons, cardsDoc && cardsDoc.cards);
    ltErrs.forEach(e => errors.push(e));
    ltTotal = { lessons: ltLessons.length, cards: new Set(ltLessons.flatMap(l => l.cards || [])).size };
  } else if (ltIdx) {
    err('data/ly-thuyet/index.json', 'thiếu parts hoặc lessons');
  }
}

// ---------- Báo cáo ----------
const today = C.dayKey();
if (process.argv.includes('--stale') && cardsDoc) {
  const stale = (cardsDoc.cards || []).filter(c => C.cardStale(c, today));
  console.log('Thẻ quá ' + C.CARD_STALE_DAYS + ' ngày chưa kiểm: ' + stale.length);
  stale.forEach(c => console.log('  ' + c.verified + '  ' + c.id + '  ' + c.concept));
}
warns.forEach(w => console.log('⚠ ' + w));
errors.forEach(e => console.log('✗ ' + e));
const n = (cardsDoc && cardsDoc.cards ? cardsDoc.cards.length : 0);
if (noLevel.length) console.log(`· ${noLevel.length} bài học chưa có nhãn độ khó vì chưa tìm được căn cứ: ${noLevel.join(', ')}`);
console.log(errors.length ? `Có ${errors.length} lỗi nội dung.` : `✓ Nội dung hợp lệ: ${n} thẻ, ${(grammar && grammar.topics || []).length} chủ điểm ngữ pháp (${nGramLessons} bài học, ${nGramQs} câu bài tập), ${(roadmap && roadmap.tracks || []).length} track lộ trình, ${(dsa && dsa.problems || []).length} bài DSA, ${(collocations && collocations.items || []).length} mục collocation, ${(idioms && idioms.items || []).length} idiom, ${(itVocab && itVocab.items || []).length} từ phỏng vấn IT${ieltsVocabRes ? `, IELTS ${ieltsVocabRes.topics.length} chủ đề / ${ieltsVocabRes.total} từ / ${ieltsVocabRes.idiomCount} idiom` : ''}${ieltsLessons && ieltsLessons.lessons ? `, ${ieltsLessons.lessons.length} bài học W/S` : ''}${ieltsStrategies && ieltsStrategies.strategies ? `, ${ieltsStrategies.strategies.length} chiến thuật L/R` : ''}${rnTotal ? `, React Native ${rnTotal.lessons} bài / ${rnTotal.items} mục / ${rnTotal.questions} câu` : ''}${caTotal ? `, Thuật toán C++ ${caTotal.chapters} chương / ${caTotal.lessons} bài / ${caTotal.exercises} bài tập` : ''}${ltTotal ? `, Lý thuyết phỏng vấn ${ltTotal.lessons} bài / ${ltTotal.cards} câu` : ''}.`);
process.exitCode = errors.length ? 1 : 0;
