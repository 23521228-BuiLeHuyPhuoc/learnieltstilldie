/* Trạm học: server nhỏ chạy trên máy. Phục vụ file tĩnh, lưu dữ liệu cá nhân vào data/user/, gọi AI qua agy.
   Chạy: node server/server.js [--open] [--port 8777] */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile, exec, spawn } = require('child_process');
const Core = require('../js/core.js');
const { AiQueue, modelTooLow } = require('./ai.js');
const { BUFFER, TASKS } = require('./prompts.js');
const Rec = require('./recordings.js');
const Proj = require('./project.js');
const GrammarCache = require('./grammar-cache.js');
const Wordlists = require('./wordlists.js');
const ItVocab = require('./it-vocab.js');
const Cambridge = require('./cambridge.js');
const BookUnits = require('./book-units.js');
const PdfTrang = require('./pdf-trang');
const ChuTrang = require('./chu-trang.js');
const HinhSach = require('./hinh-sach.js');
const CauSai = require('./cau-sai.js');
// Ba việc AI đọc sách scan: đề Writing/Speaking, đáp án L/R, dạng câu L/R. Mỗi việc một file cache trong data/user.
const BOOK_READ = {
  ws: { file: 'ielts-book-ws.json', task: 'ielts_book_ws' },
  key: { file: 'ielts-book-keys.json', task: 'ielts_book_key' },
  types: { file: 'ielts-book-types.json', task: 'ielts_book_types' },
  // Khổ luyện 20/12: chữ đáng học trong passage Reading / transcript Listening của một đề (web tự lọc cấp B2–C1)
  words: { file: 'ielts-book-words.json', task: 'ielts_book_words' },
  // 22/12: bài tập của từng unit sách và đề mẫu chính thức (ô trả lời, đáp án), đọc mỗi lượt vài trang kèm trang đáp án
  ex: { file: 'ielts-book-ex.json', task: 'ielts_book_ex' },
};
const exReading = new Map();      // mã lượt đọc đang chạy → Promise: tải lại trang thì chờ tiếp lượt đó, không gọi AI lần hai
const partReading = new Map();    // như trên, cho từ vựng, dạng câu, đáp án, đề Writing/Speaking: loại|mã → Promise của { status, body }
const pdfInfoCache = new Map();   // đường dẫn|cỡ|giờ sửa → { pages, keyFrom }
const PDF_CUT_MIN = 20 * 1048576;   // file lớn hơn thì cắt trang trước khi đưa AI đọc
const PDF_AI_MAX = 45 * 1048576;    // giới hạn an toàn dưới mức file PDF tối đa của model
const Dsa = require('./dsa.js');
const CppRunner = require('./cpp-runner.js');
const CppAlgoRunner = require('./cpp-algo-runner.js');
const Content = require('./content.js');
const Lint = require('./lint.js');
const KotlinRunner = require('./kotlin-runner.js');
const AndroidLab = require('./android-lab.js');
const Whisper = require('./whisper.js');
const { ViecLau, dungChung } = require('./viec-lau.js');
const Tts = require('./tts.js');
const NgheGemini = require('./nghe-gemini.js');
const Thesis = require('./thesis.js');
const { FixBot, DEFAULT_MODEL: FIX_MODEL } = require('./fixbot.js');
const { KotlinVariants } = require('./kotlin-variants.js');
const { CppAlgoVariants } = require('./cpp-algo-variants.js');
const Phone = require('./phone.js');
let fixbot = null;   // chatbot sửa app, tạo sau khi có cài đặt

const ROOT = path.join(__dirname, '..');
// Chạy từ bản sao phụ (E:\ai-thucchien-hoc…) thì vẫn dùng dữ liệu thật ở thư mục dự án chính (xem server/user-dir.js)
const USER = require('./user-dir.js').defaultUserDir(ROOT);
const hinhCutter = HinhSach.createCutter({ dir: path.join(USER, 'ielts-hinh') });   // ảnh hình trong sách đã cắt
const argv = process.argv.slice(2);
const PORT = Number((argv[argv.indexOf('--port') + 1]) || process.env.PORT || 8777) || 8777;

// ---------------- Lưu file JSON ----------------
fs.mkdirSync(USER, { recursive: true });
function readJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(USER, name), 'utf8')); } catch (e) { return fallback; }
}
function writeJson(name, data) {
  const f = path.join(USER, name);
  const tmp = f + '.' + process.pid + '.tmp';
  const text = JSON.stringify(data, null, 1);
  fs.writeFileSync(tmp, text);
  // Windows: chương trình khác (chép dự phòng, diệt virus, trình soạn thảo) đang mở file thì đổi tên báo EPERM. Chờ rồi thử lại, tối đa khoảng 1 giây.
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, f); break; } catch (e) {
      if (i >= 50 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
  if (fixbot) fixbot.noteWrite(name, text);   // chatbot sửa app canh state.json/vocab.json
}

// ---------------- Cài đặt ----------------
const DEFAULT_SETTINGS = {
  agyPath: path.join(os.homedir(), '.gemini', 'bin', 'agy.exe'),
  gppPath: '',
  modelFast: 'gemini-helium-high',      // mọi model từ mức high trở lên (modelTooLow trong ai.js)
  modelStrong: 'gemini-4-neon-high',
  // Chatbot sửa app: model sửa code (mặc định neon xhigh), nhánh nhận bản sửa và thư mục worktree riêng (trống = <repo>-chatbot)
  modelFix: FIX_MODEL,
  fixBranch: 'tram-hoc-mvp',
  fixDir: '',
  ieltsDate: Core.IELTS_DEFAULT_DATE,   // ngày thi IELTS Academic dự kiến (đích 7.5), sửa trong Cài đặt
  ieltsReadyDate: Core.IELTS_READY_DEFAULT,   // mốc nội bộ sẵn sàng thi (Đợt 1c); Đợt 5: dời được trong Cài đặt khi hụt giờ
  cambridgeDir: '',                     // thư mục chứa sách Cambridge (PDF, audio) trên máy; để trống dùng data/user/ielts/
  thesisDate: '2026-12-31',
  thesisTargetHours: 40,
  thesisMaxSessions: 4,
  dailyNewWords: 10,     // mức trần từ mới mỗi ngày
  vocabMinutes: 30,      // thời gian cho từ vựng mỗi ngày; kế hoạch tự tính số từ mới vừa sức (core.vocabBudgetPlan)
  preVocab: true,        // 24/12: bắt học từ B2–C1 của bài trước khi làm bài tập (js/tu-truoc.js)
  // "Dự án của bạn" trong Phòng phỏng vấn: danh sách nhiều dự án (đợt U3) + giữ khóa cũ để tương thích ngược
  projectDir: Proj.DEFAULT_LEGACY_PROJECT_DIR,
  projectFiles: Proj.DEFAULT_LEGACY_PROJECT_FILES,
  projectDirs: Proj.normalizeProjectDirs(null, Proj.DEFAULT_LEGACY_PROJECT_DIR, Proj.DEFAULT_LEGACY_PROJECT_FILES),
  // Mục 7: bật/tắt track đưa vào nhiệm vụ hằng ngày (mặc định bật hết, không khóa track theo ngày)
  enabledTracks: Core.normalizeEnabledTracks(null),
  // Đợt H: mặc định tắt — Kotlin và các dự án chỉ vào kế hoạch hằng ngày từ ngày bắt đầu gợi ý trong lộ trình
  earlyTracks: false,
  // Đợt K: tự mở đồng hồ nổi (Document PiP) khi bắt đầu phiên tập trung khóa luận
  autoPipFocus: true,
  // Mục 7: thư mục dự án riêng cho từng project trong Lộ trình (rn-project-2, kotlin-project-1, kotlin-project-2)
  roadmapProjects: {},
  // Xưởng Kotlin: để trống thì tự tìm Kotlin trong IntelliJ IDEA; hoặc chỉ thư mục IntelliJ / kotlinc
  kotlinHome: '',
  // Xưởng Kotlin Phần 2 (Android): để trống thì tự tìm (Android Studio ở Program Files, SDK theo ANDROID_HOME hoặc E:\Android\Sdk)
  androidStudioDir: '',
  androidSdkDir: '',
  androidLabDir: '',
  // Speaking: máy nghe lại bản ghi. 'gemini' = Gemini qua agy (lỗi thì tự dùng Whisper), 'whisper' = chỉ Whisper trên máy
  asrEngine: 'gemini',
  // Whisper chạy trên máy (để trống thì tìm ở E:\Whisper)
  whisperExe: '',
  whisperModel: '',
  // Giọng đọc Kokoro chạy trên máy (server/tts.js): thư mục có venv và models; để trống thì tìm ở ai-thucchien-tts cạnh repo
  ttsDir: '',
  // Khóa luận: sheet kế hoạch (chế độ ai có link cũng xem được) và repo KLTN trên máy
  thesisSheetId: '1LmYDS_EgcnR4lH8aH6BwEVuVhvaWkN9nW_y1x6WVw_0',
  thesisRepoDir: 'E:\\baitap\\KLTN\\KLTN',
};
function sanitizeRoadmapProjects(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  Object.keys(raw).forEach(k => {
    if (!/^[a-z0-9-]+$/.test(k)) return;
    const v = raw[k];
    if (!v || typeof v !== 'object') return;
    out[k] = { dir: String(v.dir || '').trim(), files: String(v.files || '').trim() };
  });
  return out;
}
const rawSettings = readJson('settings.json', {});
// Hạn nộp, mục tiêu giờ để trống hay gõ sai thì về mặc định. Trước 23/12 web lưu thành '' và 0: trang Khóa luận mất ngày, lần lưu sau bị trình duyệt chặn.
function chinhKhoaLuan(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s.thesisDate || ''))) s.thesisDate = DEFAULT_SETTINGS.thesisDate;
  s.thesisTargetHours = Math.max(1, Math.round(Number(s.thesisTargetHours)) || DEFAULT_SETTINGS.thesisTargetHours);
  return s;
}
let settings = chinhKhoaLuan(Object.assign({}, DEFAULT_SETTINGS, rawSettings));
settings.projectDirs = Proj.normalizeProjectDirs(rawSettings.projectDirs, settings.projectDir, settings.projectFiles);
settings.enabledTracks = Core.normalizeEnabledTracks(settings.enabledTracks);
settings.earlyTracks = settings.earlyTracks === true;
settings.autoPipFocus = settings.autoPipFocus !== false;
settings.preVocab = settings.preVocab !== false;
settings.roadmapProjects = sanitizeRoadmapProjects(settings.roadmapProjects);
delete settings.toeicTarget;
delete settings.toeicDate;
settings.thesisMaxSessions = Math.max(1, Math.min(8, Math.round(Number(settings.thesisMaxSessions) || 4)));
['modelFast', 'modelStrong', 'modelFix'].forEach(k => { if (modelTooLow(settings[k])) settings[k] = DEFAULT_SETTINGS[k]; });
const getSettings = () => settings;

// ---------------- Từ vựng: nhập từ sheet lần đầu ----------------
function loadVocab() {
  let v = readJson('vocab.json', null);
  if (v) return v;
  const words = readJson(path.join('import', 'sheet-words.json'), null);
  const levels = readJson(path.join('import', 'sheet-levels.json'), []);
  v = words ? Core.importSheet(words, levels, Core.dayKey()) : [];
  writeJson('vocab.json', v);
  console.log('Đã nhập ' + v.length + ' từ từ sheet.');
  return v;
}
let vocab = loadVocab();

// Số phiên bản của state.json và vocab.json. Mỗi tab gửi kèm số nó đang giữ; lệch thì từ chối (409),
// để tab mở lâu (hoặc tab chạy code cũ, không gửi số) không ghi đè tiến độ vừa lưu ở tab khác.
// Khởi tạo bằng giờ chạy server, nên tab mở từ lần chạy trước cũng phải tải lại.
// Số phiên bản dữ liệu sống qua lần khởi động lại (server/revs.js): tab đang mở vẫn lưu được sau khi cập nhật app
const Revs = require('./revs.js');
const fileMtime = n => { try { return fs.statSync(path.join(USER, n)).mtimeMs; } catch (e) { return null; } };
const revMtimes = () => ({ state: fileMtime('state.json'), vocab: fileMtime('vocab.json') });
const revs = Revs.loadRevs(readJson('revs.json', null), revMtimes(), Date.now());
// Nhật ký các bản vá một phần (kết quả chấm bài, kế hoạch ôn) trong bộ nhớ để PUT /api/state từ tab khác tự gộp, không báo 409 oan
let statePatchLog = [];
function bumpRev(k) {
  revs[k]++;
  try { fs.writeFileSync(path.join(USER, 'revs.json'), JSON.stringify(Revs.snapshot(revs, revMtimes()))); } catch (e) { /* lần khởi động sau sẽ cấp số mới */ }
}
const STALE = { error: 'Dữ liệu đã được lưu ở tab khác, hoặc trang đang mở là bản cũ. Tải lại trang (F5) rồi làm tiếp.', code: 'stale' };

// ---------------- AI + kho soạn sẵn ----------------
const ai = new AiQueue({ getSettings, cwd: path.join(USER, 'agy-cwd') });
// Hàng đợi riêng cho Gemini nghe bản ghi Speaking: người học đang chờ, không xếp sau các việc soạn sẵn; file ghi âm tạm nằm ở thư mục này
const kokoro = new Tts.Kokoro({ getSettings, root: ROOT, cacheDir: path.join(USER, 'tts-cache') });
const aiNghe = new AiQueue({ getSettings, cwd: path.join(USER, 'agy-cwd-nghe') });
// Thư mục sách IELTS của người học
const bookReadDir = () => { const c = String(settings.cambridgeDir || '').trim(); return c ? path.resolve(c) : path.join(USER, 'ielts'); };
const chuTrang = ChuTrang.createReader({ dir: path.join(USER, 'chu-trang') });   // chữ từng trang sách, để tìm từ học trước khi làm bài
// ----- 22/12: giải thích câu sai (server/cau-sai.js) -----
const ngheMoc = new CauSai.NgheMoc({ cacheFile: path.join(USER, 'ielts-nghe-moc.json'), whisper: () => Whisper.findWhisper(settings) });
const WHY = { file: 'ielts-book-why.json', task: 'ielts_book_why' };
const whyRunning = new Map();   // mã Part → Promise lượt đang chạy: hỏi trùng thì chờ, không gọi AI lần hai
const WHY_PAGES = 24;           // một lượt đưa AI tối đa từng này trang mỗi file
const tidyAns = v => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
// b: { name, skill, part, testNum, printTest, pdf, page, pageTo, src: [{ pdf, from, to }], heardFrom: { path, from, to }, asks: [{ id, key, user }], nen }
// Trả { items: { id: lời giải } }, gồm câu đã có sẵn và câu vừa hỏi. Đáp án của đề đã sửa thì câu đó hỏi lại.
async function readWhy(b, cacheKey, f) {
  const asks = (Array.isArray(b.asks) ? b.asks : []).slice(0, WHY_PAGES).map(x => ({ id: String((x && x.id) || '').slice(0, 40), no: x && x.no, n: x && x.n, q: x && x.q, key: String((x && x.key) || '').slice(0, 160), user: String((x && x.user) || '').slice(0, 160) })).filter(x => x.id && x.key);
  if (!asks.length) throw new Error('Chưa có câu nào để giải thích');
  const kept = () => (readJson(WHY.file, {})[cacheKey] || {}).items || {};
  // Câu AI bỏ sót được ghi lại: trong 24 giờ chỉ hỏi lại khi người học bấm Thử lại, khỏi tốn lượt mỗi lần mở trang
  const lack = () => { const c = readJson(WHY.file, {})[cacheKey] || {}, old = c.items || {}, miss = c.miss || {}; return asks.filter(x => (!old[x.id] || tidyAns(old[x.id].key) !== tidyAns(x.key)) && (b.again || !miss[x.id] || miss[x.id].key !== tidyAns(x.key) || Date.now() - miss[x.id].t > 864e5)); };
  while (whyRunning.has(cacheKey)) {
    if (!b.nen) ai.promote(WHY.task, cacheKey);
    await whyRunning.get(cacheKey).catch(e => { if (e.code === 'het_luot' || e.code === 'missing') throw e; });   // hỏi lại cũng vậy, báo luôn
  }
  const need = b.fresh ? asks : lack();
  if (need.length) {
    const run = askWhy(b, cacheKey, f, need);
    whyRunning.set(cacheKey, run);
    try { await run; } finally { whyRunning.delete(cacheKey); }
  }
  const all = kept(), items = {};
  asks.forEach(x => { if (all[x.id]) items[x.id] = all[x.id]; });
  return { items };
}
async function askWhy(b, cacheKey, f, asks) {
  const span = (file, from, to) => { const a = Math.max(1, Math.round(Number(from)) || 1), z = Math.round(Number(to)) || 0; return { file, from: a, to: Math.min(z >= a ? z : a + WHY_PAGES - 1, a + WHY_PAGES - 1) }; };
  const src = [];
  let whole = null;   // file lời thoại gộp cả cuốn: lượt đầu chỉ đưa khoảng trang của đề này, không thấy thì đưa cả file
  for (const k of (Array.isArray(b.src) ? b.src : []).slice(0, 3)) {
    const kf = Cambridge.safeResolveFile(bookReadDir(), k && k.pdf);
    if (!kf.ok || kf.ext !== '.pdf') throw new Error('Không mở được file lời thoại' + (kf.error ? ': ' + kf.error : ''));
    if (Number(k.from) > 0) { src.push(span(kf.file, k.from, k.to)); continue; }
    const info = await PdfTrang.pdfInfo(kf.file);
    if (!info.ok) throw new Error('Chưa đọc được file lời thoại: ' + info.reason);
    const w = CauSai.transcriptWindow(info.pages, b.testNum);
    whole = { file: kf.file, from: 1, to: info.pages };
    src.push(Object.assign({ file: kf.file }, w));
  }
  let heard = '';
  if (!src.length && b.heardFrom && b.heardFrom.path) {
    const a = Cambridge.safeResolveFile(bookReadDir(), b.heardFrom.path);
    if (!a.ok) throw new Error('Không mở được file audio: ' + a.error);
    const r = await ngheMoc.wait({ file: a.file, rel: a.rel, size: a.size, from: b.heardFrom.from, to: b.heardFrom.to, nen: Boolean(b.nen) });
    if (r.state !== 'xong') throw new Error('Đề này không kèm lời thoại, máy cũng chưa nghe được audio: ' + (r.error || ''));
    heard = r.segs.map(x => x[2]).join(' ');
  }
  const ask = async parts => {
    const name = 'sach-' + require('crypto').randomBytes(6).toString('hex') + '.pdf', file = path.join(ai.cwd, name);
    fs.mkdirSync(ai.cwd, { recursive: true });
    try {
      const cut = await PdfTrang.joinPages(parts, file);
      if (!cut.ok) throw Object.assign(new Error('Chưa cắt được trang sách: ' + cut.reason), { code: 'khong_cat' });
      const task = TASKS[WHY.task];
      const input = { file: name, name: String(b.name || '').slice(0, 120), skill: b.skill, testNum: Number(b.testNum) || 1, printTest: Number(b.printTest) || 0, part: Number(b.part) || 1, pages: cut.counts[0], srcPages: cut.counts.slice(1).reduce((x, y) => x + y, 0), heard, asks };
      const out = await ai.enqueue({ kind: WHY.task, id: cacheKey, wait: true, tier: task.tier, priority: b.nen ? 'low' : 'high', toolsOk: true, prompt: task.prompt(input), validate: x => task.validate(x, input) });
      return Object.assign({ qPages: input.pages }, out);
    } finally { try { fs.unlinkSync(file); } catch (e) { /* đã xóa */ } }
  };
  const q = span(f.file, b.page, b.pageTo);
  let r = await ask([q].concat(src));
  if (r.missing && whole) r = await ask([q, whole]);
  if (r.missing) throw new Error(b.skill === 'reading' ? 'AI không tìm thấy bài đọc này trong file sách' : 'AI không tìm thấy lời thoại của phần này trong file sách');
  const cache = readJson(WHY.file, {}), old = (cache[cacheKey] || {}).items || {}, miss = (cache[cacheKey] || {}).miss || {};
  asks.forEach(x => { if (r.items[x.id]) delete miss[x.id]; else miss[x.id] = { t: Date.now(), key: tidyAns(x.key) }; });
  asks.forEach(x => { if (r.items[x.id]) old[x.id] = Object.assign({}, r.items[x.id], { page: r.items[x.id].page >= 1 && r.items[x.id].page <= r.qPages ? q.from + r.items[x.id].page - 1 : 0, key: x.key, user: x.user, heard: heard ? 1 : undefined }); });
  cache[cacheKey] = { t: Date.now(), items: old, miss };
  writeJson(WHY.file, cache);
}
// File ghi âm tạm còn sót từ lần chạy trước (server bị tắt giữa lúc đang nghe/chấm)
[ai.cwd, aiNghe.cwd].forEach(d => NgheGemini.donFileTam(d, 10 * 60000));
let buffer = readJson('buffer.json', { items: {}, recent: {} });
buffer.items = buffer.items || {}; buffer.recent = buffer.recent || {};
const saveBuffer = () => writeJson('buffer.json', buffer);
let uidN = 0;
const uid = () => Date.now().toString(36) + (uidN++).toString(36);

function loadGrammarTopics() {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'grammar', 'topics.json'), 'utf8'));
    return Array.isArray(raw) ? raw : (Array.isArray(raw && raw.topics) ? raw.topics : []);
  } catch (e) { return []; }
}
let grammarTopics = loadGrammarTopics();
const etymologyEntries = Wordlists.loadEtymology(ROOT, USER);
let wordlistCatalogCache = null;
function getWordlistCatalog() {
  if (!wordlistCatalogCache) wordlistCatalogCache = Wordlists.loadWordlistCatalog(ROOT, USER);
  return wordlistCatalogCache;
}
// Bản cho các API: chưa có thì nạp ở luồng riêng, trang khác không phải chờ theo
async function khoTu() {
  if (!wordlistCatalogCache) {
    const c = await Wordlists.loadWordlistCatalogAsync(ROOT, USER);
    if (!wordlistCatalogCache) wordlistCatalogCache = c;
  }
  return wordlistCatalogCache;
}
// Thứ tự học bộ Phỏng vấn IT (từ JD trước, DSA chỉ khi chọn riêng), lấy theo kho album.
function techOrder() {
  return Core.techOrderFromAlbums(getWordlistCatalog().albums);
}
let dsaCatalogCache = null;
function getDsaCatalog() {
  if (!dsaCatalogCache) dsaCatalogCache = Dsa.loadDsaProblems(ROOT);
  return dsaCatalogCache;
}
function invalidateContentCache(kind) {
  if (kind === 'grammar') grammarTopics = loadGrammarTopics();
  if (kind === 'dsa') dsaCatalogCache = null;
}
function loadCardsData() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cards', 'cards.json'), 'utf8')); }
  catch (e) { return { tracks: {}, cards: [] }; }
}
function loadRoadmapData() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'roadmap.json'), 'utf8')); }
  catch (e) { return { tracks: [] }; }
}
function getKotlinModules() {
  const rm = loadRoadmapData();
  const track = (rm.tracks || []).find(t => t && t.id === 'kotlin-android');
  return (track && Array.isArray(track.milestones)) ? track.milestones : [];
}
function cardsForIds(cardIds) {
  const want = new Set(Array.isArray(cardIds) ? cardIds : []);
  if (!want.size) return [];
  return (loadCardsData().cards || []).filter(c => c && want.has(c.id));
}
function enrichEtymology(input) {
  const isBatch = Array.isArray(input && input.words);
  const rawWords = isBatch
    ? input.words.slice(0, 5)
    : (input && typeof input.word === 'string' && input.word.trim() ? [{ word: input.word.trim() }] : []);
  const etymology = Wordlists.matchEtymology(etymologyEntries, rawWords, 8);
  const out = Object.assign({}, input, { etymology });
  if (isBatch) out.words = rawWords;
  return out;
}

function bufferInput(kind, opts) {
  const spec = BUFFER[kind];
  if (kind === 'vocab_quiz') {
    const scope = Core.normVocabScope(opts && opts.scope);
    const inBuf = new Set((buffer.items.vocab_quiz || []).map(it => it.wordId));
    const words = Core.pickWordsForScope(vocab.filter(w => !inBuf.has(w.id)), Core.dayKey(), spec.batch, scope);
    return { words };
  }
  if (kind === 'new_word_cards') {
    const inBuf = new Set((buffer.items.new_word_cards || []).map(it => it.wordId));
    const album = opts && opts.album ? String(opts.album) : '';
    // Chỉ soạn trước cho từ đã biết là cần học (đã bấm Chưa biết, đã chọn học, từ IT); từ chưa hỏi biết / chưa biết
    // thì để màn lướt đầu bài hỏi trước, khỏi soạn thẻ cho từ người học sẽ bấm Biết rồi (21/12).
    const pool = vocab.filter(w => Core.newWordReadyForCard(w) && !inBuf.has(w.id) && !w.learnCard);
    let words = album ? Core.pickNewWordsForSession(pool, album, spec.batch, null, album === Core.TECH_ALBUM_KEY ? techOrder() : null) : [];
    if (words.length < spec.batch && album !== Core.TECH_ALBUM_KEY) {
      const used = new Set(words.map(w => w.id));
      words = words.concat(Core.pickNewWordsForSession(pool.filter(w => !used.has(w.id)), null, spec.batch - words.length));
    }
    const etymology = Wordlists.matchEtymology(etymologyEntries, words, 8);
    return { words, etymology };
  }
  if (kind === 'grammar_spot') {
    const st = readJson('state.json', null);
    const priIds = new Set(((st && st.studyPlan && st.studyPlan.grammarPriority) || []).map(p => p && p.id).filter(Boolean));
    const pri = grammarTopics.filter(t => priIds.has(t.id));
    const rest = Core.shuffle(grammarTopics.filter(t => !priIds.has(t.id)));
    const topics = pri.concat(rest).slice(0, spec.batch);
    return { n: spec.batch, topics, avoid: buffer.recent[kind] || [] };
  }
  if (kind === 'kotlin_quiz') {
    const mods = getKotlinModules();
    const wantId = opts && opts.moduleId ? String(opts.moduleId).trim() : '';
    let mod = wantId ? mods.find(m => m.id === wantId) : null;
    if (!mod && mods.length) {
      const counts = new Map(mods.map(m => [m.id, 0]));
      (buffer.items.kotlin_quiz || []).forEach(it => {
        if (it && counts.has(it.moduleId)) counts.set(it.moduleId, counts.get(it.moduleId) + 1);
      });
      mod = mods.slice().sort((a, b) => (counts.get(a.id) || 0) - (counts.get(b.id) || 0))[0];
    }
    const cards = mod ? cardsForIds(mod.cardIds) : (loadCardsData().cards || []).filter(c => c.track === 'kotlin' || c.track === 'android').slice(0, 6);
    return { n: spec.batch, module: mod || { id: 'kotlin', title: 'Kotlin & Android', summary: '' }, cards, avoid: buffer.recent[kind] || [] };
  }
  if (kind === 'paraphrase_items') {
    const techs = Core.PARAPHRASE_TECHNIQUES;
    const wantId = opts && opts.tech ? String(opts.tech).trim() : '';
    let tech = wantId ? Core.paraphraseTechnique(wantId) : null;
    if (!tech && techs.length) {
      const counts = new Map(techs.map(t => [t.id, 0]));
      (buffer.items.paraphrase_items || []).forEach(it => {
        if (it && counts.has(it.tech)) counts.set(it.tech, counts.get(it.tech) + 1);
      });
      tech = techs.slice().sort((a, b) => (counts.get(a.id) || 0) - (counts.get(b.id) || 0))[0];
    }
    const existingSources = (buffer.items.paraphrase_items || [])
      .filter(it => it && (!tech || it.tech === tech.id) && it.source)
      .map(it => it.source);
    const recentSources = (buffer.recent.paraphrase_items || []).slice(-30);
    const avoid = Array.from(new Set(existingSources.concat(recentSources))).slice(-35);
    return { n: spec.batch, tech: tech ? tech.id : techs[0].id, avoid };
  }
  // Đề IELTS (Writing Task 1/2, Speaking): giao cho AI vài chủ đề IELTS chưa dùng gần đây; Writing có thể xin đúng một dạng đề
  if (IELTS_BUF.includes(kind)) {
    const used = ((buffer.recentSeeds || {})[kind] || []).slice(-12);
    const pool = Core.IELTS_TOPICS.map(t => t.en);
    const fresh = pool.filter(x => !used.includes(x));
    const src = (fresh.length >= spec.batch ? fresh : pool).slice();
    for (let i = src.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = src[i]; src[i] = src[j]; src[j] = tmp; }
    return { n: spec.batch, avoid: buffer.recent[kind] || [], topics: src.slice(0, spec.batch), type: ieltsBufType(kind, opts) };
  }
  return { n: spec.batch, avoid: buffer.recent[kind] || [] };
}

// Mỗi loại chỉ có một lượt soạn đang chạy. Trước đây take?wait=1 khi kho rỗng xếp cả lượt soạn nền (refill)
// lẫn lượt soạn gấp, hai lượt cùng danh sách "tránh chủ đề" nên AI ra đề trùng nhau.
const inflight = {};
// Kho đề IELTS; Writing lọc được theo dạng đề (opts.type)
// Không soạn sẵn Writing Task 1: biểu đồ, bản đồ, bảng phải là hình thật trong sách (22/12/2026)
const IELTS_BUF = ['ielts_w2', 'ielts_s_set', 'ielts_r_set'];
function ieltsBufType(kind, opts) {
  const t = opts && opts.type ? String(opts.type).trim() : '';
  if (kind === 'ielts_w2') return Core.IELTS_W_TASKS[2].types.some(x => x.id === t) ? t : '';
  if (kind === 'ielts_r_set') return Core.ieltsRFocusOk(t);   // Đợt 6c: bài luyện đọc riêng một dạng câu
  return '';
}
const normalizeParaphraseTech = opts => {
  const raw = opts && opts.tech ? String(opts.tech).trim() : '';
  if (!raw) return '';
  const found = Core.paraphraseTechnique(raw);
  return found ? found.id : raw;
};
const inflightKeyOf = (kind, opts) => {
  if (kind === 'paraphrase_items') {
    const tid = normalizeParaphraseTech(opts);
    if (tid) return kind + ':' + tid;
  }
  if (kind === 'vocab_quiz' && opts && Core.isTechScope(opts.scope)) {
    return kind + ':' + Core.normVocabScope(opts.scope);
  }
  if (ieltsBufType(kind, opts)) return kind + ':' + ieltsBufType(kind, opts);
  return kind;
};
const itemKey = (kind, it) => (
  kind === 'vocab_quiz' || kind === 'new_word_cards'
    ? it.wordId
    : kind === 'grammar_spot'
      ? (Array.isArray(it.segments) ? it.segments.join(' ') : String(it.topic || '')).toLowerCase().trim()
      : kind === 'kotlin_quiz'
        ? String(it.code || it.topic || '').replace(/\s+/g, ' ').trim()
        : kind === 'paraphrase_items'
          ? Core.normalizeText(it.source || '')
          : IELTS_BUF.includes(kind)
            ? Core.ieltsBufKey(kind, it)
            : String(it.topic || '').toLowerCase().trim()
);
// Khóa nội dung của đề IELTS đã soạn gần đây (cả đề đã lấy ra khỏi kho), để AI ra lại đúng đề cũ thì vẫn bị lọc
const IELTS_RECENT_KEYS = 300;
// Lúc nạp kho từ file: bỏ mục trùng do lỗi soạn đôi trước đây.
Object.keys(buffer.items).forEach(kind => {
  buffer.items[kind] = Core.dedupeByKey(buffer.items[kind], it => itemKey(kind, it));
});
function produce(kind, priority, opts) {
  const ik = inflightKeyOf(kind, opts);
  if (inflight[ik]) { if (priority === 'high') ai.promote(kind); return inflight[ik]; }
  const spec = BUFFER[kind];
  const input = bufferInput(kind, opts);
  if ((kind === 'vocab_quiz' || kind === 'new_word_cards') && !input.words.length) return Promise.resolve([]);
  // Kho soạn sẵn dùng model nhanh, trừ loại ghi tier riêng (bài đọc Đợt 5 cần model mạnh để chép đúng câu chứng cứ)
  const p = ai.enqueue({ kind, tier: spec.tier || 'fast', priority, prompt: spec.prompt(input), validate: out => spec.validate(out, input) })
    .then(got => {
      const seen = new Set((buffer.items[kind] || []).map(it => itemKey(kind, it)));
      if (kind === 'paraphrase_items') {
        (buffer.recent[kind] || []).forEach(s => { const k = Core.normalizeText(s); if (k) seen.add(k); });
      }
      if (IELTS_BUF.includes(kind)) ((buffer.recentKeys || {})[kind] || []).forEach(k => seen.add(k));
      const items = Core.dedupeByKey(got, it => itemKey(kind, it), seen);
      items.forEach(it => { it.id = uid(); it.made = Date.now(); });
      if (IELTS_BUF.includes(kind) && items.length) {
        buffer.recentKeys = buffer.recentKeys || {};
        buffer.recentKeys[kind] = (buffer.recentKeys[kind] || []).concat(items.map(it => itemKey(kind, it)).filter(Boolean)).slice(-IELTS_RECENT_KEYS);
      }
      buffer.items[kind] = (buffer.items[kind] || []).concat(items);
      const topics = kind === 'paraphrase_items'
        ? items.map(it => it.source).filter(Boolean)
        : items.map(it => it.topic).filter(Boolean);
      if (topics.length) buffer.recent[kind] = (buffer.recent[kind] || []).concat(topics).slice(-150);
      if (Array.isArray(input.topics) && input.topics.length) {
        buffer.recentSeeds = buffer.recentSeeds || {};
        buffer.recentSeeds[kind] = (buffer.recentSeeds[kind] || []).concat(input.topics).slice(-40);
      }
      saveBuffer();
      return items;
    })
    .finally(() => { delete inflight[ik]; });
  inflight[ik] = p;
  return p;
}

function refill(kind, opts) {
  const spec = BUFFER[kind];
  const ik = inflightKeyOf(kind, opts);
  const perTech = kind === 'paraphrase_items' && Boolean(normalizeParaphraseTech(opts));
  const perScope = kind === 'vocab_quiz' && Boolean(opts && Core.isTechScope(opts.scope));
  const perType = Boolean(ieltsBufType(kind, opts));
  if (!spec || ai.state === 'het_luot' || ai.state === 'missing' || inflight[ik] || (!perTech && !perScope && !perType && ai.isPending(kind))) return;
  if (perType) {
    if ((buffer.items[kind] || []).filter(it => it && it.type === ieltsBufType(kind, opts)).length >= 1) return;
    produce(kind, 'low', opts).catch(e => console.log('[soạn sẵn ' + kind + '] ' + e.message));
    return;
  }
  if (kind === 'vocab_quiz' && perScope) {
    const byId = new Map(vocab.map(w => [w.id, w]));
    const ready = (buffer.items.vocab_quiz || []).filter(it => {
      const w = byId.get(it.wordId);
      return w && Core.isTechWord(w) && !Core.isNewWord(w);
    });
    if (ready.length >= spec.batch) return;
  } else if (kind === 'new_word_cards') {
    const album = opts && opts.album ? String(opts.album) : '';
    const byId = new Map(vocab.map(w => [w.id, w]));
    const ready = (buffer.items.new_word_cards || []).filter(it => {
      const w = byId.get(it.wordId);
      return w && Core.newWordReadyForCard(w) && Core.wordMatchesAlbum(w, album);
    });
    if (ready.length >= (album ? spec.batch : Math.ceil(spec.target / 2))) return;
  } else if (kind === 'kotlin_quiz') {
    const modId = opts && opts.moduleId ? String(opts.moduleId).trim() : '';
    const list = buffer.items.kotlin_quiz || [];
    const ready = modId ? list.filter(it => it && it.moduleId === modId) : list;
    if (ready.length >= (modId ? spec.batch : Math.ceil(spec.target / 2))) return;
  } else if (kind === 'paraphrase_items') {
    const techId = normalizeParaphraseTech(opts);
    const list = buffer.items.paraphrase_items || [];
    const ready = techId ? list.filter(it => it && it.tech === techId) : list;
    if (ready.length >= (techId ? spec.batch : Math.ceil(spec.target / 2))) return;
  } else if ((buffer.items[kind] || []).filter(it => !(kind === 'ielts_r_set' && it && it.type)).length >= Math.ceil(spec.target / 2)) {
    return;
  }
  produce(kind, 'low', opts).catch(e => console.log('[soạn sẵn ' + kind + '] ' + e.message));
}

function take(kind, n, opts) {
  const list = buffer.items[kind] || [];
  let picked;
  if (kind === 'vocab_quiz') {
    const today = Core.dayKey();
    const sc = Core.normVocabScope(opts && opts.scope);
    const byId = new Map(vocab.map(w => [w.id, w]));
    const valid = list.filter(it => {
      const w = byId.get(it.wordId);
      if (!w) return false;
      if (sc === 'tech') return Core.isTechWord(w) && !Core.isNewWord(w);
      return !Core.isNewWord(w);
    });
    valid.sort((a, b) => Number(Core.isDue(byId.get(b.wordId), today)) - Number(Core.isDue(byId.get(a.wordId), today)));
    picked = valid.slice(0, n);
  } else if (kind === 'kotlin_quiz') {
    const modId = opts && opts.moduleId ? String(opts.moduleId).trim() : '';
    const valid = modId ? list.filter(it => it && it.moduleId === modId) : list;
    picked = valid.slice(0, n);
  } else if (kind === 'paraphrase_items') {
    const techId = normalizeParaphraseTech(opts);
    const valid = techId ? list.filter(it => it && it.tech === techId) : list;
    picked = valid.slice(0, n);
  } else if (ieltsBufType(kind, opts)) {
    picked = list.filter(it => it && it.type === ieltsBufType(kind, opts)).slice(0, n);
  } else if (kind === 'new_word_cards') {
    const byId = new Map(vocab.map(w => [w.id, w]));
    const album = opts && opts.album ? String(opts.album) : '';
    const wantIds = opts && Array.isArray(opts.wordIds) && opts.wordIds.length ? new Set(opts.wordIds) : null;
    const valid = list.filter(it => {
      const w = byId.get(it.wordId);
      if (!w || !Core.isPendingNewWord(w)) return false;
      if (wantIds) return wantIds.has(w.id);
      return Core.wordMatchesAlbum(w, album);
    });
    valid.sort((a, b) => Number(!!byId.get(b.wordId).wantLearn) - Number(!!byId.get(a.wordId).wantLearn));
    picked = valid.slice(0, n);
    const ids = new Set(picked.map(it => it.id));
    // Tiện tay dọn luôn các thẻ mà từ tương ứng đã học xong hoặc đã xóa khỏi sổ.
    buffer.items[kind] = list.filter(it => !ids.has(it.id) && byId.has(it.wordId) && Core.isPendingNewWord(byId.get(it.wordId)));
    saveBuffer();
    if (!(opts && opts.noRefill)) refill(kind, opts);
    return picked;
  } else if (kind === 'ielts_r_set') {
    picked = list.filter(it => it && !it.type).slice(0, n);
  } else picked = list.slice(0, n);
  const ids = new Set(picked.map(it => it.id));
  buffer.items[kind] = list.filter(it => !ids.has(it.id));
  saveBuffer();
  if (!(opts && opts.noRefill)) refill(kind, opts);
  return picked;
}

function bufferStatus(opts) {
  const out = {};
  const byId = new Map(vocab.map(w => [w.id, w]));
  const sc = opts && opts.scope ? Core.normVocabScope(opts.scope) : 'all';
  const album = opts && opts.album ? String(opts.album) : '';
  Object.keys(BUFFER).forEach(k => {
    const list = buffer.items[k] || [];
    let count;
    if (k === 'new_word_cards') {
      count = list.filter(it => { const w = byId.get(it.wordId); return w && Core.isPendingNewWord(w) && (!album || Core.wordMatchesAlbum(w, album)); }).length;
    } else if (k === 'vocab_quiz' && Core.isTechScope(sc)) {
      count = list.filter(it => { const w = byId.get(it.wordId); return w && Core.isTechWord(w) && !Core.isNewWord(w); }).length;
    } else {
      count = list.length;
    }
    out[k] = { count, pending: ai.isPending(k) };
  });
  return out;
}

// ---------------- File ghi âm Speaking ----------------
const REC_DIR = path.join(USER, 'recordings');
function pruneRecordings() {
  try {
    const files = fs.readdirSync(REC_DIR).filter(n => /\.webm$/.test(n)).map(name => { const st = fs.statSync(path.join(REC_DIR, name)); return { name, size: st.size, mtime: st.mtimeMs }; });
    Rec.pickToDelete(files, Rec.MAX_TOTAL_BYTES).forEach(n => { try { fs.unlinkSync(path.join(REC_DIR, n)); } catch (e) { /* bỏ qua */ } });
  } catch (e) { /* chưa có thư mục */ }
}

// ---------------- Dự án của bạn (Phòng phỏng vấn · nhiều dự án) ----------------
function resolveInterviewProject(projectId) {
  const pid = String(projectId || '').trim();
  const found = Proj.findProjectDir(settings.projectDirs, pid);
  if (!found) {
    if (pid) throw new Error('Không tìm thấy dự án "' + pid + '" trong Cài đặt');
    throw new Error('Chưa cấu hình dự án nào trong Cài đặt');
  }
  return found;
}
function projectInfo(projectId) {
  const pid = String(projectId || '').trim();
  const proj = Proj.findProjectDir(settings.projectDirs, pid);
  if (!proj) {
    return {
      projectId: pid,
      id: pid,
      dir: '',
      name: '',
      exists: false,
      auto: true,
      files: [],
      error: pid ? ('Không tìm thấy dự án "' + pid + '"') : 'Chưa cấu hình dự án nào trong Cài đặt',
    };
  }
  return Proj.inspectProject(proj);
}
function allProjectsInfo() {
  const list = Array.isArray(settings.projectDirs) ? settings.projectDirs : [];
  return { projects: list.map(p => Proj.inspectProject(p)) };
}
// Một đoạn code đã che bí mật, luôn đọc trong đúng thư mục dự án qua Proj.safeRead.
function projectExcerpt(file, chunk, projectId) {
  const proj = resolveInterviewProject(projectId);
  return Proj.readProjectExcerpt(proj, file, chunk);
}
function projectReadme(projectId) {
  const proj = Proj.findProjectDir(settings.projectDirs, projectId);
  return proj ? Proj.readProjectReadme(proj) : '';
}
// Gắn code vào input của các việc phỏng vấn dự án, ngay trên server.
function enrichProject(taskName, input) {
  if (taskName === 'interview_discuss') {
    if (!input || !input.card || input.card.track !== 'project') return input;
    const parsed = Proj.parseProjectCardId(input.card.id);
    const pid = String(input.projectId || input.card.projectId || (parsed && parsed.projectId) || '').trim();
    const proj = resolveInterviewProject(pid);
    const file = input.card.file || (parsed && parsed.file);
    const chunk = input.card.chunk !== undefined ? input.card.chunk : (parsed && parsed.chunk);
    const ex = Proj.readProjectExcerpt(proj, file, chunk);
    return Object.assign({}, input, { project: { id: proj.id, name: proj.name || path.basename(proj.dir || ''), readme: '' }, excerpt: ex });
  }
  if (taskName === 'interview_summary') {
    // Chia ngân sách code cho các câu về dự án để cả prompt tổng kết vẫn dưới giới hạn dòng lệnh.
    const nProj = (input.items || []).filter(it => it.card && it.card.track === 'project').length;
    const budget = Math.max(800, Math.min(2500, Math.floor(10000 / Math.max(1, nProj))));
    const items = (input.items || []).map(it => {
      if (!it.card || it.card.track !== 'project') return it;
      let code = '';
      try {
        const parsed = Proj.parseProjectCardId(it.card.id);
        const pid = String(it.card.projectId || (parsed && parsed.projectId) || input.projectId || '').trim();
        const file = it.card.file || (parsed && parsed.file);
        const chunk = it.card.chunk !== undefined ? it.card.chunk : (parsed && parsed.chunk);
        code = projectExcerpt(file, chunk, pid).text.slice(0, budget);
      } catch (e) { code = '(không đọc được file: ' + e.message + ')'; }
      return Object.assign({}, it, { code });
    });
    return Object.assign({}, input, { items });
  }
  const pid = String((input && input.projectId) || '').trim();
  const proj = resolveInterviewProject(pid);
  const ex = Proj.readProjectExcerpt(proj, input.file, input.chunk);
  return Object.assign({}, input, {
    project: { id: proj.id, name: proj.name || path.basename(proj.dir || ''), readme: Proj.readProjectReadme(proj) },
    excerpt: ex,
  });
}

// ---------------- Mentor dự án cho từng project trong Lộ trình (mục 7) ----------------
function roadmapProjectConfig(projectId) {
  const id = String(projectId || '').trim();
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Mã dự án không hợp lệ');
  const cfg = (settings.roadmapProjects && settings.roadmapProjects[id]) || null;
  return { id, dir: cfg ? String(cfg.dir || '').trim() : '', files: cfg ? String(cfg.files || '').trim() : '' };
}
function roadmapProjectInfo(projectId) {
  const cfg = roadmapProjectConfig(projectId);
  if (!cfg.dir) return { projectId: cfg.id, dir: '', filesConfig: cfg.files, exists: false, tree: [], files: [], error: 'Chưa chọn thư mục dự án' };
  const bundle = Proj.buildMentorBundle(cfg.dir, cfg.files, { maxTotalChars: 11000, perFileChars: 2200 });
  return {
    projectId: cfg.id,
    dir: bundle.dir,
    name: bundle.name,
    filesConfig: cfg.files,
    auto: !!bundle.auto,
    exists: bundle.exists,
    error: bundle.error || '',
    totalFound: bundle.totalFound || 0,
    tree: bundle.tree || [],
    files: (bundle.files || []).map(f => ({ path: f.path, ok: f.ok, lines: f.lines || 0, bytes: f.bytes || 0, truncated: !!f.truncated, error: f.error || '' })),
  };
}
function enrichMentor(input) {
  const cfg = roadmapProjectConfig(input && input.projectId);
  if (!cfg.dir) throw new Error('Chưa chọn thư mục cho dự án này. Hãy nhập đường dẫn thư mục dự án rồi bấm Lưu trước khi nhờ mentor xem.');
  const bundle = Proj.buildMentorBundle(cfg.dir, cfg.files, { maxTotalChars: 11000, perFileChars: 2200 });
  if (!bundle.exists) throw new Error('Không thấy thư mục dự án "' + cfg.dir + '". Kiểm tra lại đường dẫn thư mục nhé.');
  return Object.assign({}, input, { projectBundle: bundle });
}

// ---------- Xưởng Kotlin: tra bài tập theo id ----------
// Ôn tập Kotlin bằng bài mới cùng kiến thức (server/kotlin-variants.js)
const kotlinVariants = new KotlinVariants({
  userDir: USER,
  readLesson: lessonId => {
    const ch = readStaticJson(path.join('data', 'kotlin', 'lessons', String(lessonId).slice(0, 3) + '.json'));
    const lesson = ch && (ch.lessons || []).find(l => l.id === lessonId);
    return lesson ? { lesson, chapter: ch } : null;
  },
  curriculum: () => readStaticJson(path.join('data', 'kotlin', 'curriculum.json')),
  generate: input => ai.enqueue({ kind: 'kotlin_variant', tier: TASKS.kotlin_variant.tier, priority: 'high', prompt: TASKS.kotlin_variant.prompt(input), validate: out => TASKS.kotlin_variant.validate(out, input) }),
  run: t => KotlinRunner.runExercise(t, { kotlinHome: settings.kotlinHome }),
});
function findKotlinExercise(id) {
  // Bài ôn tập do AI soạn (id <bài gốc>-btN), đã chạy thật lời giải trước khi lưu
  if (Core.kotlinIsVariantId(id)) return kotlinVariants.get(id);
  // Chương c01–c17 và Project thật p01–p02 (Core.kotlinIsExerciseId chặn mọi id lạ, kể cả đường dẫn).
  if (!Core.kotlinIsExerciseId(id)) return null;
  const ch = readStaticJson(path.join('data', 'kotlin', 'lessons', Core.kotlinChapterIdOf(id) + '.json'));
  if (!ch) return null;
  if (ch.project && ch.project.id === id) return ch.project;
  for (const l of ch.lessons || []) for (const ex of l.exercises || []) if (ex.id === id) return ex;
  return null;
}

// ---------- Xưởng Thuật toán C++: bài ôn biến thể và tra bài tập ----------
const cppAlgoVariants = new CppAlgoVariants({
  userDir: USER,
  readLesson: lessonId => {
    const ch = readStaticJson(path.join('data', 'cpp-algo', 'lessons', String(lessonId).slice(0, 3) + '.json'));
    const lesson = ch && (ch.lessons || []).find(l => l.id === lessonId);
    return lesson ? { lesson, chapter: ch } : null;
  },
  curriculum: () => readStaticJson(path.join('data', 'cpp-algo', 'curriculum.json')),
  generate: input => ai.enqueue({ kind: 'cpp_algo_variant', tier: TASKS.cpp_algo_variant.tier, priority: 'high', prompt: TASKS.cpp_algo_variant.prompt(input), validate: out => TASKS.cpp_algo_variant.validate(out, input) }),
  run: t => CppAlgoRunner.runExercise(t, { gppPath: settings.gppPath }),
});
function findCppAlgoExercise(id) {
  if (Core.cppAlgoIsVariantId(id)) return cppAlgoVariants.get(id);
  if (!Core.cppAlgoIsExerciseId(id)) return null;
  const ch = readStaticJson(path.join('data', 'cpp-algo', 'lessons', Core.cppAlgoChapterIdOf(id) + '.json'));
  if (!ch) return null;
  if (ch.project && ch.project.id === id) return ch.project;
  for (const l of ch.lessons || []) for (const ex of l.exercises || []) if (ex.id === id) return ex;
  return null;
}
function readStaticJson(rel) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) { return null; }
}

// ---------- Khóa luận: đọc sheet (lưu đệm 10 phút trong thesis-cache.json) và repo ----------
let thesisCache = readJson('thesis-cache.json', null);
async function thesisData(refresh) {
  const fresh = thesisCache && thesisCache.sheetId === settings.thesisSheetId && Date.now() - Date.parse(thesisCache.fetchedAt) < 10 * 60 * 1000;
  let warning = '';
  if (refresh || !fresh) {
    try {
      const plan = await Thesis.loadPlan(settings.thesisSheetId);
      thesisCache = Object.assign({ sheetId: settings.thesisSheetId }, plan);
      writeJson('thesis-cache.json', thesisCache);
    } catch (e) {
      if (!thesisCache) throw e;
      warning = 'Chưa đọc lại được sheet (' + e.message + '), đang dùng bản lưu lúc ' + thesisCache.fetchedAt.slice(0, 16).replace('T', ' ');
    }
  }
  const today = Core.dayKey();
  return {
    ok: true, warning, fetchedAt: thesisCache.fetchedAt, sheetUrl: 'https://docs.google.com/spreadsheets/d/' + settings.thesisSheetId + '/edit',
    months: thesisCache.months,
    summary: Thesis.summarize(thesisCache.months, today, settings.thesisDate),
    next: Thesis.nextTasks(thesisCache.months, today, 8),
    repo: await Thesis.repoInfo(settings.thesisRepoDir),
  };
}

let modelsCache = null;
function listModels() {
  return new Promise(resolve => {
    if (modelsCache) return resolve(modelsCache);
    const exe = settings.agyPath;
    if (!exe || !fs.existsSync(exe) || /\.(c?js|mjs)$/i.test(exe)) return resolve([]);
    execFile(exe, ['models'], { timeout: 60000, windowsHide: true }, (e, stdout) => {
      const list = String(stdout || '').split(/\r?\n/).map(l => l.split('\t')).filter(p => p[0] && /^[a-z0-9.-]+$/.test(p[0].trim()))
        .map(p => ({ id: p[0].trim(), name: (p[1] || p[0]).trim() })).filter(m => !/^claude-/i.test(m.id) && !modelTooLow(m.id));
      if (list.length) modelsCache = list;
      resolve(list);
    });
  });
}

// ---------------- HTTP ----------------
const MIME = { '.html': 'text/html; charset=utf-8', '.woff': 'font/woff', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8' };

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > (maxBytes || 5e6)) { reject(new Error('Dữ liệu quá lớn')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new Error('JSON không hợp lệ')); } });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  const relFromRoot = path.relative(ROOT, file).split(path.sep).join('/');
  if (relFromRoot.startsWith('..') || /^(data\/user|server|node_modules|\.git|\.claude)(\/|$)/.test(relFromRoot)) return send(res, 403, 'Không được phép', 'text/plain; charset=utf-8');
  fs.readFile(file, (e, buf) => {
    if (e) return send(res, 404, 'Không tìm thấy', 'text/plain; charset=utf-8');
    send(res, 200, buf, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

async function api(req, res, pathname, query) {
  const m = req.method;
  if (pathname === '/api/state' && m === 'GET') return send(res, 200, { state: readJson('state.json', null), vocab, settings, today: Core.dayKey(), stateRev: revs.state, vocabRev: revs.vocab });
  if (pathname === '/api/state' && m === 'PUT') {
    const b = await readBody(req);
    if (b.baseRev === revs.state) {
      writeJson('state.json', b.state || {}); bumpRev('state');
      return send(res, 200, { ok: true, rev: revs.state });
    }
    // Nếu giữa baseRev và revs.state chỉ có các bản vá chấm bài / kế hoạch ôn (không có tab khác ghi cả state), tự gộp lại
    const patches = Revs.findRebasePatches(statePatchLog, b.baseRev, revs.state);
    if (patches) {
      const merged = Core.applyStatePatches(b.state || {}, patches);
      if (merged.ok) {
        writeJson('state.json', merged.state); bumpRev('state');
        return send(res, 200, { ok: true, rev: revs.state, mergedPatches: patches });
      }
    }
    return send(res, 409, Object.assign({ rev: revs.state }, STALE));
  }
  if (pathname === '/api/state/patch' && m === 'POST') {
    const b = await readBody(req);
    const patch = b && b.patch && typeof b.patch === 'object' ? b.patch : null;
    if (!patch || !['ielts_result', 'ielts_sent_result', 'study_plan'].includes(patch.kind)) {
      return send(res, 400, { ok: false, applied: false, error: 'Bản vá dữ liệu không hợp lệ' });
    }
    const curState = readJson('state.json', null);
    if (!curState || typeof curState !== 'object') {
      return send(res, 404, { ok: false, applied: false, error: 'Chưa có state.json' });
    }
    const applied = Core.applyStatePatch(curState, patch);
    if (!applied.applied) {
      return send(res, 404, { ok: false, applied: false, error: 'Không tìm thấy mục cần cập nhật' });
    }
    const prevRev = revs.state;
    writeJson('state.json', applied.state); bumpRev('state');
    statePatchLog = Revs.recordPatch(statePatchLog, { fromRev: prevRev, toRev: revs.state, patch });
    return send(res, 200, { ok: true, applied: true, prevRev, rev: revs.state });
  }
  if (pathname === '/api/vocab' && m === 'PUT') {
    const b = await readBody(req);
    if (!Array.isArray(b.vocab)) return send(res, 400, { error: 'Thiếu danh sách từ' });
    if (b.baseRev !== revs.vocab) return send(res, 409, Object.assign({ rev: revs.vocab }, STALE));
    vocab = b.vocab; writeJson('vocab.json', vocab); bumpRev('vocab');
    return send(res, 200, { ok: true, rev: revs.vocab });
  }
  // Chế độ học trên điện thoại: chỉ bật/tắt và đổi PIN từ máy tính (cổng điện thoại chặn /api/phone).
  if (pathname === '/api/phone' && m === 'GET') return send(res, 200, phoneStatus());
  if (pathname === '/api/phone' && m === 'POST') {
    const b = await readBody(req);
    if (b.newPin === true) phoneCfg = Object.assign({}, phoneCfg, { pin: Phone.newPin() }); // PIN mới: điện thoại cũ phải nhập lại
    if (typeof b.on === 'boolean') phoneCfg = Object.assign({}, phoneCfg, { on: b.on });
    writeJson('phone.json', phoneCfg);
    if (phoneCfg.on) startPhoneServer(); else stopPhoneServer();
    await new Promise(r => setTimeout(r, 400)); // chờ cổng mở xong (hoặc báo lỗi) rồi mới trả trạng thái
    return send(res, 200, phoneStatus());
  }
  if (pathname === '/api/settings' && m === 'PUT') {
    const b = await readBody(req);
    const next = Object.assign({}, settings);
    Object.keys(DEFAULT_SETTINGS).forEach(k => {
      if (b[k] === undefined) return;
      if (k === 'enabledTracks') next.enabledTracks = Core.normalizeEnabledTracks(b.enabledTracks);
      else if (k === 'roadmapProjects') next.roadmapProjects = sanitizeRoadmapProjects(b.roadmapProjects);
      else if (k === 'projectDirs') next.projectDirs = Proj.normalizeProjectDirs(b.projectDirs, next.projectDir, next.projectFiles);
      else if (k === 'ieltsDate') next.ieltsDate = Core.ieltsExamDate({ ieltsDate: b.ieltsDate });
      else if (k === 'ieltsReadyDate') next.ieltsReadyDate = Core.ieltsReadyDate({ ieltsReadyDate: b.ieltsReadyDate });
      else if (typeof DEFAULT_SETTINGS[k] === 'boolean') next[k] = b[k] === true || b[k] === 'true' || b[k] === '1' || b[k] === 'on';
      else next[k] = typeof DEFAULT_SETTINGS[k] === 'number' ? Number(b[k]) : String(b[k]);
    });
    if (b.projectDirs !== undefined) {
      const legacyEntry = next.projectDirs.find(p => p.id === 'xom-lay') || next.projectDirs[0];
      if (legacyEntry) {
        next.projectDir = legacyEntry.dir;
        if (legacyEntry.files !== undefined) next.projectFiles = legacyEntry.files;
      }
    } else if (b.projectDir !== undefined || b.projectFiles !== undefined) {
      const curList = Array.isArray(next.projectDirs) ? next.projectDirs.slice() : Proj.normalizeProjectDirs(null, next.projectDir, next.projectFiles);
      const xIdx = curList.findIndex(p => p && p.id === 'xom-lay');
      if (xIdx >= 0) {
        const updated = Object.assign({}, curList[xIdx], { dir: String(next.projectDir || '').trim() });
        const fStr = String(next.projectFiles || '').trim();
        if (fStr) updated.files = fStr;
        else delete updated.files;
        curList[xIdx] = updated;
        next.projectDirs = curList;
      }
    }
    next.dailyNewWords = Math.max(1, Math.min(50, Math.round(Number(next.dailyNewWords) || 10)));
    next.vocabMinutes = Math.max(10, Math.min(120, Math.round(Number(next.vocabMinutes) || 30)));
    next.preVocab = next.preVocab !== false;
    next.thesisMaxSessions = Math.max(1, Math.min(8, Math.round(Number(next.thesisMaxSessions) || 4)));
    chinhKhoaLuan(next);
    next.gppPath = String(next.gppPath || '').trim();
    next.kotlinHome = String(next.kotlinHome || '').trim();
    ['androidStudioDir', 'androidSdkDir', 'androidLabDir', 'whisperExe', 'whisperModel', 'ttsDir', 'cambridgeDir'].forEach(k => { next[k] = String(next[k] || '').trim(); });
    next.asrEngine = next.asrEngine === 'whisper' ? 'whisper' : 'gemini';
    const rawSheet = String(next.thesisSheetId || '').trim();
    const sheetUrlM = rawSheet.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/);
    next.thesisSheetId = sheetUrlM ? sheetUrlM[1] : rawSheet;
    next.thesisRepoDir = String(next.thesisRepoDir || '').trim();
    next.fixDir = String(next.fixDir || '').trim();
    next.fixBranch = String(next.fixBranch || '').trim() || 'tram-hoc-mvp';
    if (!/^[A-Za-z0-9._/-]+$/.test(next.fixBranch)) return send(res, 400, { error: 'Tên nhánh cho chatbot không hợp lệ' });
    next.modelFix = String(next.modelFix || '').trim() || FIX_MODEL;
    if (/^claude-/i.test(next.modelFast) || /^claude-/i.test(next.modelStrong) || /^claude-/i.test(next.modelFix)) return send(res, 400, { error: 'Không dùng model Claude qua agy' });
    if ([next.modelFast, next.modelStrong, next.modelFix].some(modelTooLow)) return send(res, 400, { error: 'Chọn model từ mức high trở lên, không dùng low hay medium' });
    if (next.agyPath !== settings.agyPath) modelsCache = null;
    settings = next; writeJson('settings.json', settings);
    if (ai.state === 'missing') ai.retry();
    if (aiNghe.state === 'missing') aiNghe.retry();
    return send(res, 200, { settings });
  }
  if (pathname === '/api/roadmap/project' && m === 'PUT') {
    const b = await readBody(req);
    const id = String(b.projectId || '').trim();
    if (!/^[a-z0-9-]+$/.test(id)) return send(res, 400, { error: 'Mã dự án không hợp lệ' });
    const nextProjects = Object.assign({}, settings.roadmapProjects || {});
    nextProjects[id] = { dir: String(b.dir || '').trim(), files: String(b.files || '').trim() };
    settings = Object.assign({}, settings, { roadmapProjects: nextProjects });
    writeJson('settings.json', settings);
    return send(res, 200, { ok: true, settings, info: roadmapProjectInfo(id) });
  }
  if (pathname === '/api/roadmap/project/files' && m === 'GET') {
    try { return send(res, 200, roadmapProjectInfo(query.get('projectId'))); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (pathname === '/api/wordlists' && m === 'GET') {
    // bookWords: server biết đọc từ trong đề sách (book-read kind 'words', khổ luyện 20/12); server cũ không có cờ này
    return send(res, 200, Object.assign(Wordlists.summarizeCatalog(await khoTu(), vocab), { bookWords: true }));
  }
  if (pathname === '/api/wordlists/album' && m === 'GET') {
    const name = String(query.get('name') || '').trim();
    const found = ((await khoTu()).albums || []).find(a => a.album === name);
    if (!found) return send(res, 404, { error: 'Không tìm thấy album "' + name + '"' });
    return send(res, 200, found);
  }
  if (pathname === '/api/vocab/import-group' && m === 'POST') {
    const b = await readBody(req);
    const groupName = String(b.group || (b.album === Core.TECH_ALBUM_KEY ? ItVocab.IT_GROUP : '') || '').trim();
    if (!groupName) return send(res, 400, { error: 'Thiếu tên nhóm album' });
    const r = Wordlists.importGroupIntoVocab(await khoTu(), vocab, groupName, { today: Core.dayKey() });
    if (r.error) return send(res, 404, { error: r.error });
    if (r.added > 0) {
      vocab = r.vocab;
      writeJson('vocab.json', vocab); bumpRev('vocab');
      if (!b.noWarm) refill('new_word_cards', { album: groupName === ItVocab.IT_GROUP ? Core.TECH_ALBUM_KEY : r.albums[0] });
    }
    return send(res, 200, { ok: true, group: groupName, albums: r.albums, added: r.added, skipped: r.skipped, addedEntries: r.addedEntries, total: vocab.length, vocabRev: revs.vocab });
  }
  if (pathname === '/api/vocab/import-album' && m === 'POST') {
    const b = await readBody(req);
    const albumName = String(b.album || '').trim();
    if (albumName === Core.TECH_ALBUM_KEY) {
      const r = Wordlists.importGroupIntoVocab(await khoTu(), vocab, ItVocab.IT_GROUP, { today: Core.dayKey() });
      if (r.error) return send(res, 404, { error: r.error });
      if (r.added > 0) {
        vocab = r.vocab;
        writeJson('vocab.json', vocab); bumpRev('vocab');
        if (!b.noWarm) refill('new_word_cards', { album: Core.TECH_ALBUM_KEY });
      }
      return send(res, 200, { ok: true, album: albumName, group: ItVocab.IT_GROUP, albums: r.albums, added: r.added, skipped: r.skipped, addedEntries: r.addedEntries, total: vocab.length, vocabRev: revs.vocab });
    }
    let wordList = Array.isArray(b.words) ? b.words : null;
    let source = String(b.source || '').trim();
    if (!wordList) {
      const found = ((await khoTu()).albums || []).find(a => a.album === albumName);
      if (!found) return send(res, 404, { error: 'Không tìm thấy album "' + albumName + '"' });
      wordList = Wordlists.albumImportItems(found);
      source = source || found.source;
    }
    if (!albumName) return send(res, 400, { error: 'Thiếu tên album' });
    const r = Wordlists.importWordsIntoVocab(vocab, wordList, { album: albumName, source: source || 'wordlist', today: Core.dayKey() });
    if (r.added > 0) {
      vocab = r.vocab;
      writeJson('vocab.json', vocab); bumpRev('vocab');
      // noWarm: Lướt nhanh cần AI soạn nghĩa trước, tự xin soạn thẻ học sau (hàng đợi AI chạy từng việc một)
      if (!b.noWarm) refill('new_word_cards', { album: albumName });
    }
    return send(res, 200, { ok: true, album: albumName, source, added: r.added, skipped: r.skipped, addedEntries: r.addedEntries, total: vocab.length, vocabRev: revs.vocab });
  }
  if (pathname === '/api/vocab/import-file' && m === 'POST') {
    const b = await readBody(req);
    const parsed = Wordlists.parseUploadedWordFile(b.content, { filename: b.filename, format: b.format, album: b.album, source: b.source });
    if (parsed.error) return send(res, 400, { error: parsed.error });
    const r = Wordlists.importWordsIntoVocab(vocab, parsed.items, { album: b.album, source: b.source, today: Core.dayKey() });
    if (r.added > 0) {
      vocab = r.vocab;
      writeJson('vocab.json', vocab); bumpRev('vocab');
      if (parsed.albums[0]) refill('new_word_cards', { album: parsed.albums[0] });
    }
    return send(res, 200, { ok: true, added: r.added, skipped: r.skipped, albums: parsed.albums, addedEntries: r.addedEntries, total: vocab.length, vocabRev: revs.vocab });
  }
  if (pathname === '/api/models' && m === 'GET') return send(res, 200, { models: await listModels() });
  if (pathname === '/api/ai/status' && m === 'GET') return send(res, 200, { ai: ai.status(), buffer: bufferStatus() });
  if (pathname === '/api/ai/retry' && m === 'POST') { ai.retry(); aiNghe.retry(); return send(res, 200, { ai: ai.status() }); }
  if (pathname === '/api/ai/run' && m === 'POST') {
    const b = await readBody(req);
    const task = TASKS[b.task];
    if (!task || task.serverOnly) return send(res, 400, { error: 'Không có việc ' + b.task });
    let input = b.input || {};
    if (task.project) {
      try { input = enrichProject(b.task, input); } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (task.mentor) {
      try { input = enrichMentor(input); } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (task.etymology) {
      input = enrichEtymology(input);
    }
    // Chấm Speaking có nghe giọng: chép bản ghi đã lưu vào thư mục của agy để Gemini nghe, chấm xong thì xóa
    let ghi = null;
    if (task.audio) {
      try { ghi = NgheGemini.ganBanGhi(input, { recDir: REC_DIR, cwd: ai.cwd, recordingPath: Rec.recordingPath }); input = ghi.input; }
      catch (e) { ghi = null; }
    }
    try {
      const inp = input;
      const result = await ai.enqueue({ kind: b.task, tier: task.tier, priority: 'high', toolsOk: Boolean(ghi && ghi.count), prompt: task.prompt(inp), validate: out => task.validate(out, inp) });
      return send(res, 200, { result });
    } catch (e) { return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' }); }
    finally { if (ghi) ghi.cleanup(); }
  }
  if (pathname === '/api/buffer/status' && m === 'GET') {
    const stOpts = {};
    if (query.get('scope')) stOpts.scope = query.get('scope');
    if (query.get('album')) stOpts.album = query.get('album');
    return send(res, 200, bufferStatus(Object.keys(stOpts).length ? stOpts : undefined));
  }
  if (pathname === '/api/buffer/warm' && m === 'POST') {
    const b = await readBody(req);
    const opts = {};
    if (b.album) opts.album = String(b.album);
    if (b.scope) opts.scope = String(b.scope);
    if (b.moduleId) opts.moduleId = String(b.moduleId);
    if (b.type) opts.type = String(b.type);
    if (b.tech) {
      const tObj = Core.paraphraseTechnique(String(b.tech).trim());
      if (tObj) opts.tech = tObj.id;
    }
    const passOpts = Object.keys(opts).length ? opts : undefined;
    (b.kinds || []).forEach(k => refill(k, passOpts));
    return send(res, 200, bufferStatus(passOpts));
  }
  if (pathname === '/api/buffer/take' && m === 'GET') {
    const kind = query.get('kind'); const n = Math.max(1, Math.min(50, Number(query.get('n')) || 1));
    if (!BUFFER[kind]) return send(res, 400, { error: 'Không có loại ' + kind });
    const opts = {};
    if (query.get('album')) opts.album = query.get('album');
    if (query.get('scope')) opts.scope = query.get('scope');
    if (query.get('moduleId')) opts.moduleId = query.get('moduleId');
    if (query.get('tech')) opts.tech = query.get('tech').trim();
    if (query.get('type')) opts.type = query.get('type').trim();
    if (kind === 'paraphrase_items' && opts.tech) {
      const tObj = Core.paraphraseTechnique(opts.tech);
      if (!tObj) return send(res, 400, { error: 'Kỹ thuật paraphrase không hợp lệ: ' + opts.tech });
      opts.tech = tObj.id;
    }
    if (query.get('wordIds')) opts.wordIds = query.get('wordIds').split(',').map(s => s.trim()).filter(Boolean);
    const wait = query.get('wait') === '1';
    let items = take(kind, n, wait ? Object.assign({ noRefill: true }, opts) : opts);
    if (items.length < n && wait) {
      try {
        await produce(kind, 'high', opts);
        // Tab đã đóng hay F5 trong lúc chờ: để câu vừa soạn nằm lại trong kho cho lần mở sau, đừng gửi vào chỗ không ai nhận
        if (!items.length && (res.destroyed || req.socket.destroyed)) return;
        const more = take(kind, n - items.length, opts);
        items = items.concat(more);
      } catch (e) {
        if (!items.length) return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' });
      }
    } else if (wait) {
      refill(kind, opts);
    }
    return send(res, 200, { items, status: bufferStatus(opts)[kind] });
  }
  if (pathname === '/api/buffer/drop' && m === 'POST') {
    const b = await readBody(req);
    const kind = String(b.kind || '').trim();
    if (!BUFFER[kind]) return send(res, 400, { error: 'Không có loại kho soạn sẵn ' + kind });
    const itemId = String(b.itemId || '').trim();
    const list = buffer.items[kind] || [];
    let removedItem = null;
    if (itemId) {
      const idx = list.findIndex(it => it && it.id === itemId);
      if (idx >= 0) {
        removedItem = list[idx];
        buffer.items[kind] = list.filter((_, i) => i !== idx);
      }
    }
    const refItem = removedItem || (b.item && typeof b.item === 'object' ? b.item : null);
    const recentVal = kind === 'paraphrase_items'
      ? (refItem && typeof refItem.source === 'string' ? refItem.source.trim() : '')
      : (refItem && typeof refItem.topic === 'string' ? refItem.topic.trim() : '');
    if (recentVal) {
      const recent = buffer.recent[kind] || [];
      if (recent[recent.length - 1] !== recentVal) {
        buffer.recent[kind] = recent.concat(recentVal).slice(-150);
      }
    }
    saveBuffer();
    const opts = {};
    if (b.album) opts.album = String(b.album);
    if (b.scope) opts.scope = String(b.scope);
    if (b.moduleId) opts.moduleId = String(b.moduleId);
    if (b.type) opts.type = String(b.type);
    if (b.tech) {
      const tObj = Core.paraphraseTechnique(String(b.tech).trim());
      if (tObj) opts.tech = tObj.id;
    }
    refill(kind, Object.keys(opts).length ? opts : undefined);

    const reports = readJson('reports.json', []);
    reports.push({
      t: new Date().toISOString(),
      type: 'dropped',
      kind,
      itemId,
      page: String(b.page || ''),
      note: String(b.note || '').trim().slice(0, 500),
      item: refItem,
    });
    writeJson('reports.json', reports);
    return send(res, 200, { ok: true, kind, itemId, removed: !!removedItem, remaining: (buffer.items[kind] || []).length, status: bufferStatus()[kind] });
  }
  if (pathname === '/api/content/propose' && m === 'POST') {
    const b = await readBody(req);
    const kind = String(b.kind || '').trim();
    const id = String(b.id || '').trim();
    const note = String(b.note || '').trim().slice(0, 4000);
    if (!Content.isValidKind(kind)) return send(res, 400, { error: 'Loại nội dung không hợp lệ: ' + kind });
    if (!Content.isValidId(id)) return send(res, 400, { error: 'Mã mục nội dung không hợp lệ' });
    if (!note) return send(res, 400, { error: 'Hãy ghi chỗ nào lỗi thời hoặc sai trước khi nhờ AI sửa.' });

    const found = Content.getItem(kind, id, { rootDir: ROOT });
    if (!found) return send(res, 404, { error: 'Không tìm thấy mục "' + id + '"' });

    const today = Core.dayKey();
    const validateCtx = { strict: true, checkFile: false, requireSource: kind === 'image' };
    if (kind === 'card' && found.meta && found.meta.tracks) validateCtx.tracks = found.meta.tracks;
    if (kind === 'milestone' && found.meta && Array.isArray(found.meta.cardIds)) validateCtx.cardIds = new Set(found.meta.cardIds);
    if (kind === 'grammar' && found.meta && Array.isArray(found.meta.groups)) {
      validateCtx.groups = new Set(found.meta.groups.map(g => (typeof g === 'string' ? g : g && (g.name || g.id || g.title))).filter(Boolean));
    }

    const input = { kind, item: found.item, note, today, meta: found.meta || {}, validateCtx };
    const spec = TASKS.content_fix;
    try {
      const proposal = await ai.enqueue({
        kind: 'content_fix',
        tier: spec.tier,
        priority: 'high',
        prompt: spec.prompt(input),
        validate: out => spec.validate(out, input),
      });
      return send(res, 200, {
        kind: found.kind,
        id: found.id,
        title: found.title,
        current: found.item,
        proposal,
        hash: found.hash,
        editableFields: found.editableFields,
      });
    } catch (e) {
      return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' });
    }
  }
  if (pathname === '/api/content/apply' && m === 'POST') {
    const b = await readBody(req);
    const hash = typeof b.hash === 'string' ? b.hash.trim() : '';
    if (!hash) return send(res, 400, { error: 'Thiếu hash của bản hiện tại' });
    const r = Content.applyItem(b.kind, b.id, b.item, {
      rootDir: ROOT,
      userDir: USER,
      hash,
      note: b.note,
      changes_vi: b.changes_vi,
      sources: b.sources,
      today: Core.dayKey(),
    });
    if (!r.ok) return send(res, r.status || 400, { error: r.error, code: r.code, errors: r.errors });
    invalidateContentCache(r.kind);
    return send(res, 200, { ok: true, kind: r.kind, id: r.id, item: r.item, hash: r.hash, logEntry: r.logEntry, logIndex: r.logIndex });
  }
  if (pathname === '/api/content/undo' && m === 'POST') {
    const b = await readBody(req);
    const r = Content.undoLogEntry(b.logIndex, {
      rootDir: ROOT,
      userDir: USER,
      hash: typeof b.hash === 'string' && b.hash.trim() ? b.hash.trim() : undefined,
    });
    if (!r.ok) return send(res, r.status || 400, { error: r.error, code: r.code });
    invalidateContentCache(r.kind);
    return send(res, 200, { ok: true, kind: r.kind, id: r.id, item: r.item, hash: r.hash, logIndex: r.logIndex, undoneAt: r.undoneAt });
  }
  if (pathname === '/api/content/log' && m === 'GET') {
    const raw = Content.readContentLog(USER);
    const log = raw.map((entry, index) => Object.assign({}, entry, {
      index,
      kindLabel: (Content.KINDS[entry.kind] && Content.KINDS[entry.kind].label) || entry.kind,
      canUndo: !entry.undoneAt,
    }));
    return send(res, 200, { log });
  }
  if (pathname === '/api/recording' && m === 'POST') {
    const b = await readBody(req);
    const file = Rec.recordingPath(REC_DIR, b.attemptId, b.i);
    if (!file) return send(res, 400, { error: 'Tên bài hoặc số phần không hợp lệ' });
    const d = Rec.decodeAudio(b.data);
    if (d.error) return send(res, 400, { error: d.error });
    fs.mkdirSync(REC_DIR, { recursive: true });
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, d.buf);
    fs.renameSync(tmp, file);
    pruneRecordings();
    return send(res, 200, { ok: true, bytes: d.buf.length });
  }
  if (pathname === '/api/recording' && m === 'GET') {
    const file = Rec.recordingPath(REC_DIR, query.get('attemptId'), query.get('i'));
    if (!file) return send(res, 400, { error: 'Tên bài hoặc số phần không hợp lệ' });
    let st;
    try { st = fs.statSync(file); } catch (e) { return send(res, 404, { error: 'Không có bản ghi' }); }
    res.writeHead(200, { 'Content-Type': 'audio/webm', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
    return fs.createReadStream(file).pipe(res);
  }
  if (pathname === '/api/ielts/library' && m === 'GET') {
    const defaultDir = path.join(USER, 'ielts');
    const customDir = String(settings.cambridgeDir || '').trim();
    const rootDir = customDir ? path.resolve(customDir) : defaultDir;
    const scan = await Cambridge.scanLibraryAsync(rootDir);
    // 19/12: bảng unit của sách trong Tủ sách, web gắn vào chủ điểm ngữ pháp, chủ đề từ vựng và bài học tương ứng
    const albumNames = new Set((await khoTu()).albums.filter(a => a.kind === 'book').map(a => a.album));
    return send(res, 200, Object.assign(scan, { defaultDir, customDir, bookUnits: BookUnits.bookUnitsFor(scan.books, albumNames) }));
  }
  // Đợt 7: AI đọc đề Writing/Speaking hoặc trang đáp án trong PDF sách trên máy (bản scan), lưu cache trong data/user.
  // GET ?kind=ws|key trả cả cache để trang biết đề nào đã đọc; POST đọc một đề (có cache thì trả luôn, fresh=1 đọc lại).
  // Bản lưu từ trước khi sửa bộ lọc của prompt: chạy lại validate để trả cùng dạng với bản đọc mới (lỗi thì trả nguyên)
  const bookReadClean = (kind, item) => {
    if (!item || kind !== 'ws') return item;
    try { return Object.assign({}, item, TASKS.ielts_book_ws.validate(item, { has: item.has })); } catch (e) { return item; }
  };
  // 22/12: đáp án và dạng câu đã khai trong de.json (soát từ ảnh trang sách) dùng thay cho bản AI đọc, không tốn lượt. 23/12: cả lời đề Viết, Nói
  const bookReadDeclared = kind => (['key', 'types', 'ws'].includes(kind) ? Cambridge.manifestReads(bookReadDir())[kind] : {});
  // Vì sao câu này sai: câu chứa đáp án, bản dịch, giải thích. Mỗi lượt hỏi các câu sai của một Part/Passage, chỉ hỏi câu chưa có lời giải.
  if (pathname === '/api/ielts/cau-sai' && m === 'POST') {
    const b = await readBody(req), cacheKey = String(b.cacheKey || '').trim();
    if (!/^[a-z0-9:#._-]{3,80}$/i.test(cacheKey)) return send(res, 400, { error: 'Mã đề không hợp lệ' });
    const f = Cambridge.safeResolveFile(bookReadDir(), b.pdf);
    if (!f.ok) return send(res, f.status, { error: f.error });
    if (f.ext !== '.pdf') return send(res, 400, { error: 'Chỉ đọc được file PDF' });
    try { return send(res, 200, await readWhy(b, cacheKey, f)); } catch (e) { return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' }); }
  }
  // Mốc giờ của audio để phát đúng câu làm sai: Whisper nghe ở nền, trang hỏi lại vài giây một lần, có tới đâu dùng tới đó
  if (pathname === '/api/ielts/nghe-moc' && m === 'POST') {
    const b = await readBody(req);
    const f = Cambridge.safeResolveFile(bookReadDir(), b.path);
    if (!f.ok) return send(res, f.status, { error: f.error });
    if (!/^\.(mp3|wav|ogg|flac)$/.test(f.ext)) return send(res, 400, { error: 'Chưa dò được đoạn nghe trong file ' + f.ext });
    return send(res, 200, ngheMoc.ask({ file: f.file, rel: f.rel, size: f.size, from: b.from, to: b.to, nen: Boolean(b.nen), hoi: Boolean(b.hoi) }));
  }
  if (pathname === '/api/ielts/book-read' && m === 'GET') {
    const kind = BOOK_READ[query.get('kind')] ? query.get('kind') : 'ws';
    const raw = Object.assign({}, readJson(BOOK_READ[kind].file, {}), bookReadDeclared(kind));
    const cache = {};
    const only = String(query.get('dau') || '');   // chỉ lấy các mục có mã bắt đầu bằng chuỗi này (bài tập cả kho rất dài)
    Object.keys(raw).filter(k => k.startsWith(only)).forEach(k => { cache[k] = bookReadClean(kind, raw[k]); });
    return send(res, 200, { cache });
  }
  if (pathname === '/api/ielts/book-read' && m === 'POST') {
    const b = await readBody(req);
    if (b.kind && !BOOK_READ[b.kind]) return send(res, 400, { error: 'Bản Trạm học đang chạy chưa đọc được mục này, tắt rồi mở lại start.bat' });   // đừng đọc nhầm thành đề Writing
    const kind = BOOK_READ[b.kind] ? b.kind : 'ws';
    const cacheFile = BOOK_READ[kind].file;
    const cacheKey = String(b.cacheKey || '').trim();
    if (!/^[a-z0-9:#._-]{3,80}$/i.test(cacheKey)) return send(res, 400, { error: 'Mã đề không hợp lệ' });
    const cache = Object.assign({}, readJson(cacheFile, {}), bookReadDeclared(kind));
    if (cache[cacheKey] && !b.fresh) return send(res, 200, { item: bookReadClean(kind, cache[cacheKey]), cached: true });
    const f = Cambridge.safeResolveFile(bookReadDir(), b.pdf);
    if (!f.ok) return send(res, f.status, { error: f.error });
    if (f.ext !== '.pdf') return send(res, 400, { error: 'Chỉ đọc được file PDF' });
    const task = TASKS[BOOK_READ[kind].task];
    // Bài tập: ghép các trang đề (page..pageTo) với trang đáp án (keys: [{ pdf, from, to }], có thể ở file khác) thành một PDF nhỏ
    if (kind === 'ex') {
      const from = Math.max(1, Math.round(Number(b.page)) || 1), to = Math.max(from, Math.min(from + 5, Math.round(Number(b.pageTo)) || from));
      const parts = [{ file: f.file, from, to }];
      for (const k of (Array.isArray(b.keys) ? b.keys : []).slice(0, 3)) {
        const kf = Cambridge.safeResolveFile(bookReadDir(), k && k.pdf);
        if (!kf.ok || kf.ext !== '.pdf') return send(res, kf.ok ? 400 : kf.status, { error: 'Không mở được file đáp án' + (kf.error ? ': ' + kf.error : '') });
        const a = Math.max(1, Math.round(Number(k.from)) || 1);
        parts.push({ file: kf.file, from: a, to: Math.max(a, Math.min(a + 5, Math.round(Number(k.to)) || a)) });
      }
      const name = 'sach-' + require('crypto').randomBytes(6).toString('hex') + '.pdf', file = path.join(ai.cwd, name);
      if (exReading.has(cacheKey)) {
        if (!b.nen) ai.promote(BOOK_READ.ex.task, cacheKey);   // đang đọc trước ở nền mà người học đã mở tới thì đưa lên đầu hàng
        try { return send(res, 200, { item: await exReading.get(cacheKey) }); } catch (e) { return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' }); }
      }
      const read = async () => {
        fs.mkdirSync(ai.cwd, { recursive: true });
        const cut = await PdfTrang.joinPages(parts, file);
        if (!cut.ok) throw Object.assign(new Error('Chưa cắt được trang sách: ' + cut.reason), { code: 'khong_cat' });
        const input = { file: name, name: String(b.name || '').slice(0, 120), pages: cut.counts[0], keyPages: cut.counts.slice(1).reduce((x, y) => x + y, 0) };
        const result = await ai.enqueue({ kind: BOOK_READ[kind].task, id: cacheKey, wait: true, tier: task.tier, priority: b.nen ? 'low' : 'high', toolsOk: true, prompt: task.prompt(input), validate: out => task.validate(out, input) });
        // Trang trong file ghép đổi về trang của file sách
        const item = { t: Date.now(), pdf: f.rel, page: from, pageTo: from + cut.counts[0] - 1, key: input.keyPages > 0, count: result.count, blocks: result.blocks.map(x => Object.assign({}, x, { page: from + x.page - 1 })) };
        const fresh = readJson(cacheFile, {});
        fresh[cacheKey] = item;
        writeJson(cacheFile, fresh);
        return item;
      };
      const run = read().finally(() => { exReading.delete(cacheKey); try { fs.unlinkSync(file); } catch (e) { /* đã xóa */ } });
      exReading.set(cacheKey, run);
      try { return send(res, 200, { item: await run }); } catch (e) { return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' }); }
    }
    const tmpName = 'sach-' + require('crypto').randomBytes(6).toString('hex') + '.pdf';
    const tmp = path.join(ai.cwd, tmpName);
    const reading = kind + '|' + cacheKey;
    if (partReading.has(reading)) {
      if (!b.nen) ai.promote(BOOK_READ[kind].task, cacheKey);   // người học vừa bấm đúng phần đang đọc ở nền
      const r = await partReading.get(reading);
      return send(res, r.status, r.body);
    }
    let settle;
    partReading.set(reading, new Promise(ok => { settle = ok; }));
    const reply = (status, body) => { settle({ status, body }); return send(res, status, body); };
    try {
      fs.mkdirSync(ai.cwd, { recursive: true });
      let page = Number(b.page) || 0, cutDone = false;
      // Sách scan lớn (Official Guide 75 MB, Trainer 120 MB) vượt giới hạn file của model: cắt vài trang quanh trang đã khai
      // Đề Writing/Speaking khai rõ khoảng trang (Task 1, Task 2, Speaking ở các trang rời nhau) thì luôn cắt đúng khoảng đó
      const wsTo = kind === 'ws' && Number(b.pageTo) > page ? Math.min(Number(b.pageTo), page + 9) : 0;
      // Dạng câu và từ vựng: đã khai khoảng trang giữa sách thì cũng cắt, đưa cả cuốn 200 trang thì model hay báo không thấy bài
      const cutPart = (kind === 'types' || kind === 'words') && page > 1 && Number(b.pageTo) >= page;
      if ((f.size > PDF_CUT_MIN || wsTo || cutPart) && page > 0) {
        // Dạng câu cần cả các trang đề (Reading khoảng 13 trang, Listening khoảng 6), tối đa 24 trang
        const span = kind === 'types' || kind === 'words' ? Math.max(4, Math.min(24, (Number(b.pageTo) || page + 14) - page + 1)) : wsTo ? wsTo - page : 2;
        const w = PdfTrang.pageWindow(page, span);
        const cut = await PdfTrang.extractPages(f.file, tmp, w.from, w.to);
        if (cut.ok) { page = w.rel; cutDone = true; }
        else if (f.size > PDF_AI_MAX) return reply(422, { error: 'File ' + Math.round(f.size / 1048576) + ' MB quá lớn để AI đọc, và chưa cắt được trang (' + cut.reason + '). Gõ đáp án theo trang PDF.', code: 'qua_lon' });
        else fs.copyFileSync(f.file, tmp);
      } else if (f.size > PDF_AI_MAX) {
        return reply(422, { error: 'File ' + Math.round(f.size / 1048576) + ' MB quá lớn để AI đọc. Khai trang đáp án trong Thư viện để web cắt riêng trang đó.', code: 'qua_lon' });
      } else fs.copyFileSync(f.file, tmp);
      const input = { file: tmpName, name: String(b.name || '').slice(0, 80), skill: b.skill === 'reading' ? 'reading' : 'listening', testNum: Number(b.testNum) || 1, page: kind === 'ws' && !cutDone ? 0 : page, pageTo: wsTo && cutDone ? page + wsTo - (Number(b.page) || 0) : 0, has: kind === 'ws' && Array.isArray(b.has) ? b.has.map(String) : undefined, printTest: Number(b.printTest) || 0, part: Math.max(0, Math.min(4, Math.round(Number(b.part) || 0))) };
      const result = await ai.enqueue({ kind: BOOK_READ[kind].task, id: cacheKey, wait: true, tier: task.tier, priority: b.nen ? 'low' : 'high', toolsOk: true, prompt: task.prompt(input), validate: out => task.validate(out, input) });
      const item = Object.assign({ t: Date.now(), pdf: f.rel, page: Number(b.page) || 0 }, input.has ? { has: input.has } : {}, result);
      const fresh = readJson(cacheFile, {});
      fresh[cacheKey] = item;
      writeJson(cacheFile, fresh);
      return reply(200, { item });
    } catch (e) {
      return reply(e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' });
    } finally {
      partReading.delete(reading);
      try { fs.unlinkSync(tmp); } catch (e) { /* đã xóa */ }
    }
  }
  // 24/12: chữ của các trang sách để web tìm từ B2–C1 phải học trước khi làm bài. Trang scan thì Windows nhận chữ, không gọi AI.
  // parts: [{ pdf, from, to }] → { parts: [{ pdf, from, to, trang: { số trang: chữ }, loi? }] } theo đúng thứ tự hỏi
  if (pathname === '/api/ielts/chu-trang' && m === 'POST') {
    const b = await readBody(req), out = [];
    for (const x of (Array.isArray(b.parts) ? b.parts : []).slice(0, 12)) {
      const f = Cambridge.safeResolveFile(bookReadDir(), x && x.pdf);
      if (!f.ok || f.ext !== '.pdf') { out.push({ pdf: String((x && x.pdf) || ''), trang: {}, loi: f.ok ? 'Chỉ đọc được file PDF' : f.error }); continue; }
      const r = await chuTrang.read(Object.assign({}, f, { mtime: Math.round(fs.statSync(f.file).mtimeMs) }), x.from, x.to);
      out.push(Object.assign({ pdf: f.rel }, r));
    }
    return send(res, 200, { parts: out });
  }
  // 22/12: số trang của một file PDF và trang đầu tiên in lời thoại/đáp án, để web không hiện đáp án trước khi làm
  if (pathname === '/api/ielts/pdf-info' && m === 'GET') {
    const f = Cambridge.safeResolveFile(bookReadDir(), query.get('pdf'));
    if (!f.ok) return send(res, f.status, { error: f.error });
    if (f.ext !== '.pdf') return send(res, 400, { error: 'Chỉ xem được file PDF' });
    const s = fs.statSync(f.file), ck = f.rel + '|' + s.size + '|' + Math.round(s.mtimeMs);
    if (!pdfInfoCache.has(ck)) {
      const r = await PdfTrang.pdfInfo(f.file);
      if (!r.ok) return send(res, r.missing ? 501 : 422, { error: 'Chưa đọc được số trang: ' + r.reason });
      pdfInfoCache.set(ck, { pages: r.pages, keyFrom: r.keyFrom });
    }
    return send(res, 200, pdfInfoCache.get(ck));
  }
  // 22/12: hình trong đề (bản đồ, sơ đồ, biểu đồ, bảng) cắt thẳng từ trang PDF sách, web không vẽ lại.
  // ?ma=<mã trong data/ielts/hinh-sach.json>&pdf=<file Thư viện thấy>&p=<trang>. Chưa có vị trí hình thì trả cả trang.
  if (pathname === '/api/ielts/hinh' && m === 'GET') {
    const root = bookReadDir();
    const real = {};
    const find = rel => real[rel] || (real[rel] = Cambridge.safeResolveFile(root, rel));
    // Mã có trong hinh-sach.json thì theo file đó, không thì tìm khung khai trong de*.json của thư mục sách (23/12)
    const index = HinhSach.withDeclared(readStaticJson('data/ielts/hinh-sach.json'), query.get('ma'), Cambridge.manifestReads(root).figs);
    const fig = HinhSach.figureFor(index, query.get('ma'), {
      pdf: query.get('pdf'), page: query.get('p'), sizeOf: rel => { const x = find(rel); return x.ok ? x.size : 0; },
    });
    if (!fig) return send(res, 404, { error: 'Chưa biết hình này nằm ở file nào' });
    const f = find(fig.pdf);
    if (!f.ok) return send(res, f.status, { error: f.error });
    if (f.ext !== '.pdf') return send(res, 400, { error: 'Chỉ cắt được hình từ file PDF' });
    const pic = await hinhCutter.get(f.file, f.rel, fs.statSync(f.file), fig.parts);
    if (!pic.ok) return send(res, pic.missing ? 501 : 500, { error: 'Chưa cắt được hình: ' + pic.reason });
    const tag = '"' + pic.name.replace('.jpg', '') + '"';
    const head = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-cache', ETag: tag };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    res.writeHead(200, Object.assign(head, { 'Content-Length': fs.statSync(pic.file).size }));
    return fs.createReadStream(pic.file).pipe(res);
  }
  if (pathname === '/api/ielts/file' && (m === 'GET' || m === 'HEAD')) {
    const customDir = String(settings.cambridgeDir || '').trim();
    const rootDir = customDir ? path.resolve(customDir) : path.join(USER, 'ielts');
    const r = Cambridge.safeResolveFile(rootDir, query.get('path'));
    if (!r.ok) return send(res, r.status, { error: r.error });
    const range = Cambridge.parseRangeHeader(req.headers.range, r.size);
    if (range && range.invalid) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + r.size, 'Cache-Control': 'no-store' });
      return res.end();
    }
    const baseHeaders = {
      'Content-Type': r.mime,
      'Accept-Ranges': 'bytes',
      'Content-Disposition': 'inline',
      'Cache-Control': 'no-store',
    };
    if (range) {
      const len = range.end - range.start + 1;
      res.writeHead(206, Object.assign(baseHeaders, {
        'Content-Range': 'bytes ' + range.start + '-' + range.end + '/' + r.size,
        'Content-Length': len,
      }));
      if (m === 'HEAD') return res.end();
      return fs.createReadStream(r.file, { start: range.start, end: range.end }).pipe(res);
    }
    res.writeHead(200, Object.assign(baseHeaders, { 'Content-Length': r.size }));
    if (m === 'HEAD') return res.end();
    return fs.createReadStream(r.file).pipe(res);
  }
  if (pathname === '/api/project/files' && m === 'GET') {
    if (query.get('all') === '1') return send(res, 200, allProjectsInfo());
    return send(res, 200, projectInfo(query.get('projectId')));
  }
  if (pathname === '/api/project/excerpt' && m === 'GET') {
    try { return send(res, 200, projectExcerpt(query.get('file'), query.get('chunk'), query.get('projectId'))); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (pathname === '/api/grammar/cache' && m === 'GET') {
    const cache = readJson('grammar-cache.json', {});
    const id = query.get('id');
    if (id !== null && id !== '') {
      if (!GrammarCache.isValidTopicId(id)) return send(res, 400, { error: 'Mã chủ điểm ngữ pháp không hợp lệ' });
      return send(res, 200, Object.assign({ id }, GrammarCache.getIeltsView(cache, id)));
    }
    return send(res, 200, { cache });
  }
  if (pathname === '/api/grammar/cache' && (m === 'PUT' || m === 'POST')) {
    const b = await readBody(req);
    const cache = readJson('grammar-cache.json', {});
    const r = GrammarCache.setCacheEntry(cache, b.id, b.data, Date.now());
    if (r.error) return send(res, 400, { error: r.error });
    writeJson('grammar-cache.json', r.cache);
    return send(res, 200, { ok: true, id: b.id, item: r.item });
  }
  if (pathname === '/api/dsa/cpp-status' && m === 'GET') {
    return send(res, 200, await CppRunner.checkGpp(settings.gppPath));
  }
  if (pathname === '/api/dsa/run' && m === 'POST') {
    const b = await readBody(req);
    const problem = Dsa.findDsaProblem(getDsaCatalog(), b.problemId);
    if (!problem) return send(res, 404, { error: 'Không tìm thấy bài DSA "' + String(b.problemId || '') + '"' });
    const mode = b.mode === 'sample' ? 'sample' : 'submit';
    const lang = b.lang === 'cpp' ? 'cpp' : 'python';
    const result = lang === 'cpp'
      ? await CppRunner.runCppDsa({ problem, code: String(b.code || ''), mode, gppPath: settings.gppPath })
      : await Dsa.runPythonDsa({ problem, code: String(b.code || ''), mode });
    return send(res, 200, result);
  }
  // ---------- Kiểm lỗi khi đang gõ (ô code DSA, Xưởng Kotlin) ----------
  if (pathname === '/api/lint' && m === 'POST') {
    const b = await readBody(req);
    const lang = String(b.lang || '').toLowerCase();
    if (lang === 'kotlin' || lang === 'kt') return send(res, 200, await KotlinRunner.lintKotlin(String(b.code || ''), { kotlinHome: settings.kotlinHome }));
    if (lang === 'kotlin-android') {
      const r = await KotlinRunner.lintKotlin(String(b.code || ''), { kotlinHome: settings.kotlinHome });
      const syntax = /Expecting|Unexpected tokens|Syntax error|Unclosed|Missing '|Unresolved string|Incomplete code/i;
      return send(res, 200, Object.assign({}, r, { diagnostics: (r.diagnostics || []).filter(d => d.severity === 'error' && syntax.test(d.message)) }));
    }
    const g = lang === 'cpp' ? CppRunner.findGpp(settings.gppPath) : null;
    return send(res, 200, await Lint.lintCode({ lang, code: String(b.code || '') }, { gppPath: g && g.found ? g.path : '' }));
  }
  // ---------- Xưởng Kotlin ----------
  if (pathname === '/api/kotlin/status' && m === 'GET') {
    const st = KotlinRunner.status({ kotlinHome: settings.kotlinHome });
    if (st.ok && query.get('warm') === '1') KotlinRunner.warmUp({ kotlinHome: settings.kotlinHome }); // khởi động sẵn, không chờ
    return send(res, 200, st);
  }
  if (pathname === '/api/kotlin/run' && m === 'POST') {
    const b = await readBody(req);
    try { return send(res, 200, await KotlinRunner.runProgram(String(b.code || ''), { kotlinHome: settings.kotlinHome, stdin: String(b.stdin || '') })); }
    catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }
  if (pathname === '/api/kotlin/variant' && m === 'GET') {
    // ?ex=<bài gốc>&fresh=1&solved=<id,id>: bài ôn mới cùng kiến thức (AI soạn, đã chạy thật lời giải)
    const solved = String(query.get('solved') || '').split(',').filter(x => Core.kotlinIsVariantId(x));
    try { return send(res, 200, await kotlinVariants.variantFor(String(query.get('ex') || ''), { fresh: query.get('fresh') === '1', solvedIds: solved })); }
    catch (e) { return send(res, e.status || 500, { error: e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi thử lại.' : e.message }); }
  }
  if (pathname === '/api/kotlin/check' && m === 'POST') {
    // Chấm bài tập theo id: test lấy từ data/kotlin/lessons trên máy, không nhận test từ trình duyệt.
    const b = await readBody(req);
    const ex = findKotlinExercise(String(b.exerciseId || ''));
    if (!ex) return send(res, 404, { ok: false, error: 'Không tìm thấy bài tập ' + String(b.exerciseId || '') });
    try { return send(res, 200, await KotlinRunner.runExercise({ code: String(b.code || ''), tests: ex.tests }, { kotlinHome: settings.kotlinHome })); }
    catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }
  // ---------- Xưởng Thuật toán C++ ----------
  if (pathname === '/api/cpp-algo/status' && m === 'GET') {
    if (query.get('warm') === '1') CppAlgoRunner.warmUp({ gppPath: settings.gppPath });
    return send(res, 200, await CppAlgoRunner.status({ gppPath: settings.gppPath }));
  }
  if (pathname === '/api/cpp-algo/run' && m === 'POST') {
    const b = await readBody(req);
    try { return send(res, 200, await CppAlgoRunner.runProgram(String(b.code || ''), { gppPath: settings.gppPath, stdin: String(b.stdin || '') })); }
    catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }
  if (pathname === '/api/cpp-algo/variant' && m === 'GET') {
    const solved = String(query.get('solved') || '').split(',').filter(x => Core.cppAlgoIsVariantId(x));
    try { return send(res, 200, await cppAlgoVariants.variantFor(String(query.get('ex') || ''), { fresh: query.get('fresh') === '1', solvedIds: solved })); }
    catch (e) { return send(res, e.status || 500, { error: e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi thử lại.' : e.message }); }
  }
  if (pathname === '/api/cpp-algo/check' && m === 'POST') {
    // Chấm bài tập theo id: test lấy từ data/cpp-algo/lessons trên máy, không nhận test từ trình duyệt.
    const b = await readBody(req);
    const ex = findCppAlgoExercise(String(b.exerciseId || ''));
    if (!ex) return send(res, 404, { ok: false, error: 'Không tìm thấy bài tập ' + String(b.exerciseId || '') });
    try { return send(res, 200, await CppAlgoRunner.runExercise({ code: String(b.code || ''), tests: ex.tests }, { gppPath: settings.gppPath })); }
    catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }
  // ---------- Giọng đọc Kokoro chạy trên máy (server/tts.js); trang học trên điện thoại cũng dùng được ----------
  if (pathname === '/api/tts/status' && m === 'GET') {
    if (query.get('warm') === '1') kokoro.warm();
    return send(res, 200, kokoro.status());
  }
  if (pathname === '/api/tts' && m === 'GET') {
    // ?voice=af_heart&speed=0.95&text=...[&pause=1 giữ chỗ ngắt tự nhiên]: trả WAV (lưu đệm ở USER/tts-cache)
    try {
      const r = await kokoro.synth(query.get('voice'), query.get('speed'), query.get('text'), { pause: query.get('pause') === '1' });
      const st = fs.statSync(r.file);
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': st.size, 'Cache-Control': 'no-store', 'X-Tts-Cached': r.cached ? '1' : '0' });
      return fs.createReadStream(r.file).pipe(res);
    } catch (e) { return send(res, e.status || 500, { error: e.message }); }
  }
  // ---------- Speaking: máy nghe lại bản ghi (Gemini qua agy, lỗi thì Whisper trên máy) ----------
  if (pathname === '/api/speech/status' && m === 'GET') {
    const w = Whisper.findWhisper(settings);
    const engine = NgheGemini.pickEngine(settings, Boolean(settings.agyPath && fs.existsSync(settings.agyPath)));
    return send(res, 200, { ok: engine === 'gemini' || w.ok, engine, error: engine === 'gemini' ? '' : w.error, model: engine === 'gemini' ? settings.modelFast : w.modelName, whisperOk: w.ok });
  }
  if (pathname === '/api/speech/transcribe' && m === 'POST') {
    // Thân: { wav: base64 của WAV 16 kHz mono 16-bit, engine?: 'whisper' }. Trả { ok, engine, text, words, metrics, seconds, ms, fallback? }.
    // engine 'whisper' (Đợt 4b: chia câu bài nghe, so lời nhại) bắt buộc dùng Whisper vì cần mốc thời gian từng từ.
    let b;
    try { b = await readBody(req, 12e6); } catch (e) { return send(res, 413, { ok: false, error: e.message }); }
    const buf = Buffer.from(String(b.wav || ''), 'base64');
    const engine = b.engine === 'whisper' ? 'whisper' : NgheGemini.pickEngine(settings, Boolean(settings.agyPath && fs.existsSync(settings.agyPath)));
    const nghe = () => NgheGemini.transcribeBest(buf, { engine, queue: aiNghe, model: settings.modelFast, settings, nhanh: Boolean(b.nhanh) });
    try { return send(res, 200, await (engine === 'whisper' ? ngheMotLan(require('crypto').createHash('sha1').update(buf).digest('hex') + (b.nhanh ? 'n' : ''), nghe) : nghe())); }
    catch (e) { return send(res, 500, { ok: false, error: e.message }); }
  }
  // ---------- Xưởng Kotlin Phần 2: phòng lab Android, điện thoại qua USB ----------
  if (pathname === '/api/android/status' && m === 'GET') return send(res, 200, AndroidLab.status(settings));
  if (pathname === '/api/android/prepare' && m === 'POST') return send(res, 200, AndroidLab.prepareLab(settings));
  if ((pathname === '/api/android/check' || pathname === '/api/android/preview') && m === 'POST') {
    // Test và tên Preview lấy từ data/kotlin/lessons trên máy; trình duyệt chỉ gửi code của các file mà đề cho sửa.
    const b = await readBody(req);
    const ex = findKotlinExercise(String(b.exerciseId || ''));
    if (!ex || ex.kind !== 'android') return send(res, 404, { ok: false, error: 'Không tìm thấy bài tập Android ' + String(b.exerciseId || '') });
    const allowed = (ex.files || []).map(f => f.path);
    const sent = Array.isArray(b.files) ? b.files : [];
    const files = allowed.map(p => {
      const got = sent.find(f => f && f.path === p);
      const def = (ex.files || []).find(f => f.path === p);
      return { path: p, dir: def.dir, code: got && typeof got.code === 'string' ? got.code : (def.starter || '') };
    }).concat((ex.support || []).map(f => ({ path: f.path, dir: f.dir, code: f.code })));
    try {
      if (pathname === '/api/android/check') return send(res, 200, await AndroidLab.checkExercise({ files, testCode: ex.testCode }, settings));
      if (!ex.preview) return send(res, 400, { ok: false, error: 'Bài này không có Preview' });
      return send(res, 200, await AndroidLab.renderPreview({ files, fqn: ex.preview }, settings));
    } catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }
  if (pathname === '/api/android/devices' && m === 'GET') return send(res, 200, await AndroidLab.devices(settings));
  if (pathname === '/api/android/screenshot' && m === 'POST') { const b = await readBody(req); return send(res, 200, await AndroidLab.screenshot(String(b.serial || ''), settings)); }
  if (pathname === '/api/android/crashes' && m === 'POST') { const b = await readBody(req); return send(res, 200, await AndroidLab.crashLog(String(b.serial || ''), String(b.pkg || ''), settings)); }
  if (pathname === '/api/android/foreground' && m === 'POST') { const b = await readBody(req); return send(res, 200, await AndroidLab.foreground(String(b.serial || ''), settings)); }
  if (pathname === '/api/android/project-test' && m === 'POST') {
    // Chạy unit test trong project Android của người học; thư mục lấy từ Cài đặt (roadmapProjects), không nhận đường dẫn từ trình duyệt.
    const b = await readBody(req);
    const id = String(b.projectId || '');
    const cfg = /^[a-z0-9-]+$/.test(id) && settings.roadmapProjects ? settings.roadmapProjects[id] : null;
    if (!cfg || !cfg.dir) return send(res, 400, { ok: false, error: 'Chưa đặt thư mục project cho ' + id + ' trong Cài đặt' });
    try { return send(res, 200, await AndroidLab.runProjectTests(cfg.dir, settings)); }
    catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }
  // ---------- Khóa luận: sheet kế hoạch + repo KLTN ----------
  if (pathname === '/api/thesis' && m === 'GET') {
    try { return send(res, 200, await thesisData(query.get('refresh') === '1')); }
    catch (e) { return send(res, 502, { ok: false, error: e.message }); }
  }
  // ---------- Chatbot sửa app (server/fixbot.js) ----------
  if (pathname.startsWith('/api/fixbot')) return fixbotApi(req, res, pathname, query);
  if (pathname === '/api/report' && m === 'POST') {
    const b = await readBody(req);
    const list = readJson('reports.json', []);
    list.push(Object.assign({ t: new Date().toISOString() }, b));
    writeJson('reports.json', list);
    return send(res, 200, { ok: true, count: list.length });
  }
  return send(res, 404, { error: 'Không có API ' + pathname });
}

fixbot = new FixBot({ root: ROOT, userDir: USER, getSettings });
async function fixbotApi(req, res, pathname, query) {
  const m = req.method;
  const fail = e => send(res, e.status || 500, { error: e.message, code: e.code });
  try {
    if (pathname === '/api/fixbot' && m === 'GET') return send(res, 200, await fixbot.info());
    if (pathname === '/api/fixbot/send' && m === 'POST') {
      const b = await readBody(req, 2e5);
      return send(res, 200, await fixbot.send({ message: b.message, context: b.context }));
    }
    if (pathname === '/api/fixbot/fix-checks' && m === 'POST') return send(res, 200, await fixbot.fixChecks());
    if (pathname === '/api/fixbot/stop' && m === 'POST') return send(res, 200, { ok: fixbot.stop() });
    if (pathname === '/api/fixbot/diff' && m === 'GET') return send(res, 200, { diff: await fixbot.diff(query.get('turn') || 'all') });
    if (pathname === '/api/fixbot/undo' && m === 'POST') return send(res, 200, await fixbot.undoLast());
    if (pathname === '/api/fixbot/discard' && m === 'POST') return send(res, 200, await fixbot.discardAll());
    if (pathname === '/api/fixbot/new' && m === 'POST') return send(res, 200, fixbot.newConversation());
    if (pathname === '/api/fixbot/fix-conflicts' && m === 'POST') return send(res, 200, await fixbot.fixConflicts());
    if (pathname === '/api/fixbot/restore-discard' && m === 'POST') return send(res, 200, await fixbot.restoreDiscard());
    if (pathname === '/api/fixbot/recheck' && m === 'POST') { fixbot.runChecks().catch(() => {}); return send(res, 200, { ok: true }); }
    if (pathname === '/api/fixbot/apply' && m === 'POST') {
      const b = await readBody(req);
      const r = await fixbot.apply({ force: b.force === true });
      send(res, 200, r);
      if (r.restart) restartSelf();
      return;
    }
  } catch (e) { return fail(e); }
  return send(res, 404, { error: 'Không có API ' + pathname });
}
// Khởi động lại server sau khi áp dụng bản sửa: tiến trình phụ chờ server cũ thoát rồi chạy server mới (cùng cổng, cùng TRAM_USER_DIR).
function restartSelf() {
  const child = spawn(process.execPath, [path.join(ROOT, 'server', 'restart.js'), String(process.pid), String(PORT)], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true, env: process.env });
  child.unref();
  setTimeout(() => process.exit(0), 600);
}

// Chặn trang web lạ gọi server trên máy: Host phải là localhost (chống DNS rebinding), và yêu cầu có Origin
// thì Origin cũng phải là localhost (chống trang khác POST chéo, ví dụ /api/ai/run hay /api/settings đổi agyPath).
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
function fromLocal(req) {
  if (!LOCAL_HOST.test(req.headers.host || '')) return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  try { return LOCAL_HOST.test(new URL(origin).host); } catch (e) { return false; } // "null" (iframe sandbox, file://) bị chặn
}

const viecLau = new ViecLau(), ngheMotLan = dungChung(40, r => r && r.ok);
function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/viec/') && req.method === 'GET') viecLau.hoi(res, url.pathname.slice('/api/viec/'.length));
  else if (url.pathname.startsWith('/api/')) {
    const lam = r => api(req, r, url.pathname, url.searchParams).catch(e => send(r, 500, { error: e.message }));
    // Việc lâu thì trả mã để trang hỏi lại, không giữ kết nối (server/viec-lau.js). Chỉ POST: lấy bài soạn sẵn (GET buffer/take) cần biết tab còn mở không
    if (req.method === 'POST' && req.headers['x-viec-lau'] === '1') viecLau.nhan(res, lam); else lam(res);
  } else if (req.method === 'GET') serveStatic(req, res, url.pathname);
  else send(res, 405, 'Method not allowed', 'text/plain; charset=utf-8');
}

const server = http.createServer((req, res) => {
  if (!fromLocal(req)) return send(res, 403, 'Chỉ nhận yêu cầu từ localhost', 'text/plain; charset=utf-8');
  route(req, res);
});

// ---------------- Học trên điện thoại cùng Wi-Fi (server/phone.js) ----------------
// Cổng riêng (mặc định PORT + 10 = 8787) mở cho mạng nội bộ khi bật trong Cài đặt; phải nhập mã PIN,
// không dùng được chatbot "Sửa app", đổi cài đặt hay bật tắt chế độ này.
const PHONE_PORT = Number((argv.includes('--phone-port') && argv[argv.indexOf('--phone-port') + 1]) || process.env.PHONE_PORT || PORT + 10) || PORT + 10;
// TRAM_PHONE_HOST chỉ dùng khi thử (127.0.0.1 để không bật hộp hỏi tường lửa); bình thường mở cho mọi card mạng.
const PHONE_HOST = process.env.TRAM_PHONE_HOST || '0.0.0.0';
let phoneCfg = Phone.normalizeConfig(readJson('phone.json', null));
let phoneServer = null;
let phoneState = { listening: false, error: '' };
const phoneLimiter = Phone.createLimiter();
const HTML = 'text/html; charset=utf-8';
const TEXT = 'text/plain; charset=utf-8';

function readRawBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > maxBytes) { reject(new Error('Dữ liệu quá lớn')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function phoneHandler(req, res) {
  if (!phoneCfg.on) return send(res, 403, 'Chế độ học trên điện thoại đang tắt. Bật trong Cài đặt trên máy tính.', TEXT);
  const host = req.headers.host || '';
  if (!Phone.isPrivateHost(host) || !Phone.sameOrigin(req.headers.origin, host)) return send(res, 403, 'Chỉ nhận yêu cầu từ mạng nội bộ', TEXT);
  const url = new URL(req.url, 'http://localhost');
  const ip = String(req.socket.remoteAddress || '');
  if (url.pathname === '/dang-nhap') {
    if (req.method !== 'POST') return send(res, 200, Phone.loginPageHtml(''), HTML);
    if (phoneLimiter.blocked(ip)) return send(res, 429, Phone.loginPageHtml('Nhập sai nhiều lần. Đợi 10 phút rồi thử lại.'), HTML);
    const { pin } = Phone.parseLoginBody(await readRawBody(req, 4096));
    if (!Phone.safeEqual(pin, phoneCfg.pin)) {
      phoneLimiter.fail(ip);
      return send(res, 401, Phone.loginPageHtml('Sai mã PIN. Xem lại mã trong Cài đặt trên máy tính.'), HTML);
    }
    phoneLimiter.reset(ip);
    res.writeHead(303, { Location: '/', 'Set-Cookie': Phone.cookieHeader(phoneCfg), 'Cache-Control': 'no-store' });
    return res.end();
  }
  if (!Phone.hasValidCookie(req.headers.cookie, phoneCfg)) {
    if (url.pathname.startsWith('/api/')) return send(res, 401, { error: 'Chưa nhập mã PIN', code: 'phone_login' });
    res.writeHead(302, { Location: '/dang-nhap', 'Cache-Control': 'no-store' });
    return res.end();
  }
  if (url.pathname.startsWith('/api/') && Phone.blockedApi(url.pathname, req.method)) {
    return send(res, 403, { error: 'Việc này chỉ làm được trên máy tính (http://localhost:' + PORT + ').', code: 'phone_blocked' });
  }
  route(req, res);
}

function startPhoneServer() {
  if (phoneServer) return;
  phoneState = { listening: false, error: '' };
  const s = http.createServer((req, res) => {
    phoneHandler(req, res).catch(e => { try { send(res, 500, { error: e.message }); } catch (x) { /* đã gửi */ } });
  });
  s.on('error', e => {
    phoneState = { listening: false, error: e.code === 'EADDRINUSE' ? 'Cổng ' + PHONE_PORT + ' đang bị chương trình khác dùng.' : String(e.message || e) };
    if (phoneServer === s) phoneServer = null;
  });
  s.listen(PHONE_PORT, PHONE_HOST, () => {
    phoneState = { listening: true, error: '' };
    console.log('Học trên điện thoại (cùng Wi-Fi): cổng ' + PHONE_PORT + ', cần mã PIN trong Cài đặt.');
  });
  phoneServer = s;
}

function stopPhoneServer() {
  const s = phoneServer;
  phoneServer = null;
  phoneState = { listening: false, error: '' };
  if (!s) return;
  s.close();
  if (typeof s.closeAllConnections === 'function') s.closeAllConnections();
}

function phoneStatus() {
  return { on: phoneCfg.on, pin: phoneCfg.pin, port: PHONE_PORT, listening: phoneState.listening, error: phoneState.error, urls: Phone.lanUrls(os.networkInterfaces(), PHONE_PORT) };
}

function openBrowser() {
  const u = 'http://localhost:' + PORT;
  if (process.platform === 'win32') exec('start "" "' + u + '"');
  else exec((process.platform === 'darwin' ? 'open ' : 'xdg-open ') + u);
}

server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.log('Cổng ' + PORT + ' đang được dùng (có thể Trạm học đã chạy rồi). Mở trình duyệt thôi.');
    if (argv.includes('--open')) openBrowser();
    setTimeout(() => process.exit(0), 500);
  } else { console.error(e); process.exit(1); }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Trạm học đang chạy: http://localhost:' + PORT + '  (Ctrl+C để tắt)');
  if (argv.includes('--open')) openBrowser();
  if (phoneCfg.on) startPhoneServer();
  khoTu().catch(() => { /* lần hỏi sau nạp lại */ });
});

module.exports = { server };
