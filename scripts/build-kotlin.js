/* Dựng nội dung Xưởng Kotlin: data/kotlin/src/*.js → data/kotlin/curriculum.json + data/kotlin/lessons/<chương>.json.
   Kiểm chặt trước khi ghi:
   - Đúng định dạng (mỗi bài có mục tiêu, phần giải thích, bài tập có test và 3 gợi ý, câu hỏi 4 phương án).
   - Biên dịch và chạy THẬT: mọi ví dụ có "output" phải in ra đúng; mọi lời giải phải Accepted; code khởi đầu không được Accepted
     (nếu khởi đầu đã đạt thì test quá dễ).
   Chạy: node scripts/build-kotlin.js            (kiểm + ghi JSON)
         node scripts/build-kotlin.js --no-run   (chỉ kiểm định dạng, không chạy Kotlin) */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const K = require('../server/kotlin-runner.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'data', 'kotlin', 'src');
const OUT = path.join(ROOT, 'data', 'kotlin');
const noRun = process.argv.includes('--no-run');
const force = process.argv.includes('--force');
// Chương đã chạy thật thành công và không đổi nội dung (cùng mã băm file nguồn) thì bỏ qua bước chạy lại. --force để chạy hết.
const CACHE_FILE = path.join(OUT, 'build-cache.json');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { cache = {}; }
const srcHash = id => crypto.createHash('sha1').update(fs.readFileSync(path.join(SRC, id + '.js'))).update(fs.readFileSync(path.join(__dirname, '..', 'server', 'kotlin-runner.js'))).digest('hex');

const errors = [];
const err = (where, msg) => errors.push(where + ': ' + msg);
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;

function checkExercise(ex, where) {
  if (!nonEmpty(ex.id) || !nonEmpty(ex.title) || !nonEmpty(ex.prompt)) err(where, 'thiếu id/title/prompt');
  if (typeof ex.starter !== 'string') err(where, 'thiếu starter');
  if (!nonEmpty(ex.solution)) err(where, 'thiếu solution');
  if (!Array.isArray(ex.tests) || !ex.tests.length) err(where, 'cần ít nhất 1 test');
  (ex.tests || []).forEach((t, i) => {
    const okExpr = nonEmpty(t.expr) && nonEmpty(t.expect);
    const okIo = typeof t.stdout === 'string';
    if (!okExpr && !okIo) err(where + '/test' + (i + 1), 'test phải có { expr, expect } hoặc { stdin, stdout }');
  });
  if (!Array.isArray(ex.hints) || ex.hints.length !== 3 || !ex.hints.every(nonEmpty)) err(where, 'cần đúng 3 gợi ý');
}
function checkLesson(l, where, known) {
  ['id', 'title'].forEach(k => { if (!nonEmpty(l[k])) err(where, 'thiếu ' + k); });
  if (!Array.isArray(l.goals) || l.goals.length < 2) err(where, 'cần ít nhất 2 mục tiêu');
  if (!Array.isArray(l.sections) || !l.sections.length) err(where, 'thiếu phần giải thích');
  (l.sections || []).forEach((s, i) => {
    const w = where + '/sec' + (i + 1);
    if (!['text', 'compare', 'example', 'tip', 'warn'].includes(s.type)) err(w, 'loại phần lạ: ' + s.type);
    if ((s.type === 'text' || s.type === 'tip' || s.type === 'warn') && !nonEmpty(s.md)) err(w, 'thiếu md');
    if (s.type === 'compare' && (!nonEmpty(s.ts) || !nonEmpty(s.kt))) err(w, 'compare cần ts và kt');
    if (s.type === 'example' && !nonEmpty(s.code)) err(w, 'example cần code');
  });
  (l.prereq || []).forEach(p => { if (!known.has(p)) err(where, 'prereq trỏ tới bài chưa có hoặc nằm sau: ' + p); });
  if (!Array.isArray(l.exercises) || l.exercises.length < 2) err(where, 'cần ít nhất 2 bài tập');
  (l.exercises || []).forEach(ex => checkExercise(ex, where + '/' + (ex.id || '?')));
  if (!Array.isArray(l.quiz) || l.quiz.length < 2) err(where, 'cần ít nhất 2 câu hỏi');
  (l.quiz || []).forEach((q, i) => {
    if (!nonEmpty(q.q) || !Array.isArray(q.options) || q.options.length !== 4 || new Set(q.options).size !== 4 || !(q.answer >= 0 && q.answer <= 3) || !nonEmpty(q.explain)) err(where + '/quiz' + (i + 1), 'câu hỏi cần q, 4 phương án khác nhau, answer 0–3 và explain');
  });
}

async function runChecks(ch) {
  const lessons = ch.lessons || [];
  for (const l of lessons) {
    for (const [i, s] of (l.sections || []).entries()) {
      if (s.type !== 'example' || typeof s.output !== 'string') continue;
      const r = await K.runProgram(s.code);
      const got = String(r.stdout || '').replace(/\r\n/g, '\n').trim();
      if (r.verdict !== 'OK' || got !== s.output.trim()) err(l.id + '/sec' + (i + 1), 'ví dụ chạy ra khác "output": ' + JSON.stringify(r.verdict === 'Compile Error' ? r.diagnostics : got).slice(0, 300));
    }
    for (const ex of l.exercises || []) await checkRun(ex, l.id + '/' + ex.id);
  }
  if (ch.project) await checkRun(ch.project, ch.id + '/project');
}
async function checkRun(ex, where) {
  const good = await K.runExercise({ code: ex.solution, tests: ex.tests });
  if (good.verdict !== 'Accepted') {
    const bad = (good.results || []).filter(r => r.status !== 'OK').map(r => r.name + ': ' + (r.error || ('nhận ' + r.actual + ', mong đợi ' + r.expected)));
    err(where, 'lời giải chưa Accepted (' + good.verdict + '): ' + (good.error || '') + ' ' + JSON.stringify(good.diagnostics || []).slice(0, 200) + ' ' + bad.join(' | '));
  }
  const start = await K.runExercise({ code: ex.starter || '', tests: ex.tests });
  if (start.verdict === 'Accepted') err(where, 'code khởi đầu đã đạt hết test: test quá dễ');
}

(async () => {
  const outline = require(path.join(SRC, 'outline.js'));
  const files = fs.readdirSync(SRC).filter(f => /^c\d+\.js$/.test(f)).sort();
  const chapters = files.map(f => require(path.join(SRC, f)));
  const known = new Set();
  chapters.forEach(ch => {
    if (!outline.chapters.find(o => o.id === ch.id)) err(ch.id, 'chương không có trong outline.js');
    (ch.lessons || []).forEach(l => { checkLesson(l, l.id || ch.id, known); known.add(l.id); });
    if (ch.project) checkExercise(ch.project, ch.id + '/project');
  });
  if (!noRun && !errors.length) {
    const st = K.status();
    if (!st.ok) { console.log('⚠ Không tìm thấy Kotlin, bỏ qua bước chạy thật: ' + st.error); }
    else {
      console.log('Đang biên dịch và chạy thật bằng Kotlin ' + st.version + '…');
      for (const ch of chapters) {
        const h = srcHash(ch.id);
        if (!force && cache[ch.id] === h) { console.log('  ' + ch.id + ': không đổi, bỏ qua chạy lại'); continue; }
        const before = errors.length;
        await runChecks(ch);
        if (errors.length === before) cache[ch.id] = h; else delete cache[ch.id];
        console.log('  ' + ch.id + ': ' + (errors.length === before ? 'đạt' : 'có lỗi'));
      }
      K.shutdown();
      fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 1));
    }
  }
  if (errors.length) {
    errors.forEach(e => console.log('✗ ' + e));
    console.log('Có ' + errors.length + ' lỗi, chưa ghi file.');
    process.exitCode = 1;
    return;
  }
  // Ghi: bỏ solution khỏi bản giao diện? Không: giao diện cần lời giải để mở sau 3 gợi ý; server không gửi trước khi người học mở.
  fs.mkdirSync(path.join(OUT, 'lessons'), { recursive: true });
  const curriculum = {
    builtAt: new Date().toISOString().slice(0, 10),
    parts: outline.parts,
    chapters: outline.chapters.map(o => {
      const ch = chapters.find(c => c.id === o.id);
      return {
        id: o.id, part: o.part, title: ch ? ch.title : o.title, summary: ch ? ch.summary : '', ready: Boolean(ch),
        lessons: ch ? ch.lessons.map(l => ({ id: l.id, title: l.title, minutes: l.minutes || 20, prereq: l.prereq || [], concepts: l.concepts || [], goals: l.goals }))
          : o.lessons.map((t, i) => ({ id: o.id + '-l' + String(i + 1).padStart(2, '0'), title: t, ready: false })),
        project: ch && ch.project ? { id: ch.project.id, title: ch.project.title } : null,
      };
    }),
  };
  fs.writeFileSync(path.join(OUT, 'curriculum.json'), JSON.stringify(curriculum, null, 1));
  chapters.forEach(ch => fs.writeFileSync(path.join(OUT, 'lessons', ch.id + '.json'), JSON.stringify(ch, null, 1)));
  const nEx = chapters.reduce((a, ch) => a + ch.lessons.reduce((b, l) => b + l.exercises.length, 0) + (ch.project ? 1 : 0), 0);
  console.log('✓ Xưởng Kotlin: ' + chapters.length + ' chương có nội dung / ' + outline.chapters.length + ' chương trong lộ trình, ' + chapters.reduce((a, c) => a + c.lessons.length, 0) + ' bài, ' + nEx + ' bài tập' + (noRun ? ' (chưa chạy thật)' : ', mọi lời giải đã chạy đạt'));
})();
