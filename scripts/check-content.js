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
      if (!Array.isArray(l.practice) || l.practice.length !== 5) err(lbl, 'cần đúng 5 câu luyện');
      (l.practice || []).forEach((p, j) => {
        const right = p && Array.isArray(p.right) ? p.right.filter(x => typeof x === 'string' && x.trim()) : [];
        if (!p || typeof p.wrong !== 'string' || !p.wrong.trim() || !right.length) return err(lbl + ' câu ' + (j + 1), 'thiếu câu sai hoặc cách sửa');
        if (right.some(r => C.ieltsNormSent(r) === C.ieltsNormSent(p.wrong))) err(lbl + ' câu ' + (j + 1), 'cách sửa trùng câu sai');
      });
    });
  }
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
console.log(errors.length ? `Có ${errors.length} lỗi nội dung.` : `✓ Nội dung hợp lệ: ${n} thẻ, ${(grammar && grammar.topics || []).length} chủ điểm ngữ pháp, ${(roadmap && roadmap.tracks || []).length} track lộ trình, ${(dsa && dsa.problems || []).length} bài DSA, ${(collocations && collocations.items || []).length} mục collocation, ${(idioms && idioms.items || []).length} idiom, ${(itVocab && itVocab.items || []).length} từ phỏng vấn IT${ieltsVocabRes ? `, IELTS ${ieltsVocabRes.topics.length} chủ đề / ${ieltsVocabRes.total} từ / ${ieltsVocabRes.idiomCount} idiom` : ''}${ieltsLessons && ieltsLessons.lessons ? `, ${ieltsLessons.lessons.length} bài học W/S` : ''}${ieltsStrategies && ieltsStrategies.strategies ? `, ${ieltsStrategies.strategies.length} chiến thuật L/R` : ''}${rnTotal ? `, React Native ${rnTotal.lessons} bài / ${rnTotal.items} mục / ${rnTotal.questions} câu` : ''}${caTotal ? `, Thuật toán C++ ${caTotal.chapters} chương / ${caTotal.lessons} bài / ${caTotal.exercises} bài tập` : ''}${ltTotal ? `, Lý thuyết phỏng vấn ${ltTotal.lessons} bài / ${ltTotal.cards} câu` : ''}.`);
process.exitCode = errors.length ? 1 : 0;
