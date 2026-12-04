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

// ---------- Ảnh TOEIC ----------
const imgs = load('data/toeic-images/images.json');
if (imgs) {
  collect(Content.validateDocument('image', imgs, { rootDir: ROOT, checkFile: true }));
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
console.log(errors.length ? `Có ${errors.length} lỗi nội dung.` : `✓ Nội dung hợp lệ: ${n} thẻ, ${(grammar && grammar.topics || []).length} chủ điểm ngữ pháp, ${(roadmap && roadmap.tracks || []).length} track lộ trình, ${(imgs && imgs.images || []).length} ảnh, ${(dsa && dsa.problems || []).length} bài DSA, ${(collocations && collocations.items || []).length} mục collocation, ${(idioms && idioms.items || []).length} idiom, ${(itVocab && itVocab.items || []).length} từ phỏng vấn IT${rnTotal ? `, React Native ${rnTotal.lessons} bài / ${rnTotal.items} mục / ${rnTotal.questions} câu` : ''}.`);
process.exitCode = errors.length ? 1 : 0;
