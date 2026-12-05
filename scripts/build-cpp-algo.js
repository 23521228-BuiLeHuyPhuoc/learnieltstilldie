/* Dựng nội dung Xưởng Thuật toán C++: data/cpp-algo/src/*.js → data/cpp-algo/curriculum.json + data/cpp-algo/lessons/<chương>.json.
   Kiểm chặt trước khi ghi:
   - Đúng định dạng (mỗi bài có mục tiêu, phần giải thích, bài tập Easy/Medium có >=3 test và 3 gợi ý, câu hỏi nhanh 4 phương án).
   - Biên dịch và chạy THẬT bằng g++ -std=c++17: mọi ví dụ có "output" phải in ra đúng; mọi lời giải phải Accepted;
     code khởi đầu không được Accepted (nếu khởi đầu đã đạt thì test quá dễ).
   Chạy: node scripts/build-cpp-algo.js            (kiểm + ghi JSON)
         node scripts/build-cpp-algo.js --no-run   (chỉ kiểm định dạng, không chạy g++)
         node scripts/build-cpp-algo.js --force --only=c01,c02 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const R = require('../server/cpp-algo-runner.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'data', 'cpp-algo', 'src');
const OUT = path.join(ROOT, 'data', 'cpp-algo');
const noRun = process.argv.includes('--no-run');
const force = process.argv.includes('--force');
const onlyArg = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const CACHE_FILE = path.join(OUT, 'build-cache.json');

let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { cache = {}; }

const docChu = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const srcHash = id => crypto.createHash('sha1')
  .update(docChu(path.join(SRC, id + '.js')))
  .update(docChu(path.join(__dirname, '..', 'server', 'cpp-algo-runner.js')))
  .digest('hex');

const errors = [];
const err = (where, msg) => errors.push(where + ': ' + msg);
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;

function checkExercise(ex, where, isProject) {
  if (!nonEmpty(ex.id) || !nonEmpty(ex.title) || !nonEmpty(ex.prompt)) err(where, 'thiếu id/title/prompt');
  if (ex.difficulty !== 'easy' && ex.difficulty !== 'medium') err(where, 'difficulty phải là "easy" hoặc "medium"');
  if (isProject && ex.difficulty !== 'medium') err(where, 'thử thách chương nên là "medium"');
  if (!Number.isInteger(Number(ex.level)) || Number(ex.level) < 1 || Number(ex.level) > 3) err(where, 'level phải trong 1..3');
  if (typeof ex.starter !== 'string') err(where, 'thiếu starter');
  if (!nonEmpty(ex.solution)) err(where, 'thiếu solution');
  if (!Array.isArray(ex.tests) || ex.tests.length < 3) err(where, 'cần ít nhất 3 test');
  (ex.tests || []).forEach((t, i) => {
    const okExpr = nonEmpty(t.expr) && nonEmpty(t.expect);
    const okIo = typeof t.stdout === 'string';
    if (!okExpr && !okIo) err(where + '/test' + (i + 1), 'test phải có { expr, expect } hoặc { stdin, stdout }');
    if (t.compare !== undefined && !['exact', 'unordered', 'unordered-2d'].includes(t.compare)) {
      err(where + '/test' + (i + 1), 'compare không hợp lệ: ' + t.compare);
    }
  });
  if (!Array.isArray(ex.hints) || ex.hints.length !== 3 || !ex.hints.every(nonEmpty)) err(where, 'cần đúng 3 gợi ý');
}

function checkLesson(l, where, known) {
  ['id', 'title'].forEach(k => { if (!nonEmpty(l[k])) err(where, 'thiếu ' + k); });
  if (!Array.isArray(l.concepts) || !l.concepts.length) err(where, 'cần ít nhất 1 concept');
  if (!Array.isArray(l.goals) || l.goals.length < 2) err(where, 'cần ít nhất 2 mục tiêu');
  if (!Array.isArray(l.sections) || !l.sections.length) err(where, 'thiếu phần giải thích');
  (l.sections || []).forEach((s, i) => {
    const w = where + '/sec' + (i + 1);
    if (!['text', 'compare', 'example', 'tip', 'warn'].includes(s.type)) err(w, 'loại phần lạ: ' + s.type);
    if ((s.type === 'text' || s.type === 'tip' || s.type === 'warn') && !nonEmpty(s.md)) err(w, 'thiếu md');
    if (s.type === 'compare' && (!nonEmpty(s.left) || !nonEmpty(s.right))) err(w, 'compare cần left và right');
    if (s.type === 'example' && !nonEmpty(s.code)) err(w, 'example cần code');
  });
  (l.prereq || []).forEach(p => { if (!known.has(p)) err(where, 'prereq trỏ tới bài chưa có hoặc nằm sau: ' + p); });
  if (!Array.isArray(l.exercises) || l.exercises.length < 2) err(where, 'cần ít nhất 2 bài tập');
  (l.exercises || []).forEach(ex => checkExercise(ex, where + '/' + (ex.id || '?'), false));
  if (!Array.isArray(l.quiz) || l.quiz.length < 2) err(where, 'cần ít nhất 2 câu hỏi');
  (l.quiz || []).forEach((q, i) => {
    if (!nonEmpty(q.q) || !Array.isArray(q.options) || q.options.length !== 4 || new Set(q.options).size !== 4 || !(q.answer >= 0 && q.answer <= 3) || !nonEmpty(q.explain)) {
      err(where + '/quiz' + (i + 1), 'câu hỏi cần q, 4 phương án khác nhau, answer 0–3 và explain');
    }
  });
}

async function runPool(tasks, limit) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const cur = idx++;
      await tasks[cur]();
    }
  }
  const n = Math.max(1, Math.min(limit || 3, tasks.length));
  await Promise.all(Array.from({ length: n }, () => worker()));
}

async function checkRun(ex, where) {
  const good = await R.runExercise({ code: ex.solution, tests: ex.tests });
  if (!good.ok || good.verdict !== 'Accepted') {
    const bad = (good.results || []).filter(r => r.status !== 'OK')
      .map(r => r.name + ': ' + (r.error || ('nhận ' + r.actual + ', mong đợi ' + r.expected)));
    err(where, 'lời giải chưa Accepted (' + (good.verdict || good.error) + '): ' + (good.error || '') + ' ' + JSON.stringify(good.diagnostics || []).slice(0, 250) + ' ' + bad.join(' | '));
  }
  const start = await R.runExercise({ code: ex.starter || '', tests: ex.tests });
  if (start.ok && start.verdict === 'Accepted') {
    err(where, 'code khởi đầu đã đạt hết test: test quá dễ');
  }
}

async function runChecks(ch) {
  const tasks = [];
  for (const l of ch.lessons || []) {
    (l.sections || []).forEach((s, i) => {
      if (s.type !== 'example' || typeof s.output !== 'string') return;
      tasks.push(async () => {
        const r = await R.runProgram(s.code);
        const got = String(r.stdout || '').replace(/\r\n/g, '\n').trim();
        if (!r.ok || r.verdict !== 'OK' || got !== s.output.trim()) {
          err(l.id + '/sec' + (i + 1), 'ví dụ chạy ra khác "output": ' + JSON.stringify(r.verdict === 'Compile Error' ? (r.diagnostics || r.error) : got).slice(0, 300));
        }
      });
    });
    for (const ex of l.exercises || []) {
      tasks.push(() => checkRun(ex, l.id + '/' + ex.id));
    }
  }
  if (ch.project) {
    tasks.push(() => checkRun(ch.project, ch.id + '/project'));
  }
  await runPool(tasks, 3);
}

(async () => {
  const outline = require(path.join(SRC, 'outline.js'));
  const files = fs.readdirSync(SRC).filter(f => /^c\d{2}\.js$/.test(f)).sort();
  const chapters = files.map(f => require(path.join(SRC, f)));
  const known = new Set();
  chapters.forEach(ch => {
    if (!outline.chapters.find(o => o.id === ch.id)) err(ch.id, 'chương không có trong outline.js');
    (ch.lessons || []).forEach(l => { checkLesson(l, l.id || ch.id, known); known.add(l.id); });
    if (ch.project) checkExercise(ch.project, ch.id + '/project', true);
  });

  if (!noRun && !errors.length) {
    const st = await R.status();
    if (!st.ok) {
      console.log('⚠ Không tìm thấy g++, bỏ qua bước chạy thật: ' + st.error);
    } else {
      console.log('Đang chuẩn bị Precompiled Header và biên dịch chạy thật với ' + st.version + '…');
      await R.warmUp();
      for (const ch of chapters) {
        if (onlyArg && !onlyArg.split(',').includes(ch.id)) continue;
        const h = srcHash(ch.id);
        if (!force && cache[ch.id] === h) { console.log('  ' + ch.id + ': không đổi, bỏ qua chạy lại'); continue; }
        const before = errors.length;
        const t0 = Date.now();
        await runChecks(ch);
        if (errors.length === before) cache[ch.id] = h; else delete cache[ch.id];
        console.log('  ' + ch.id + ': ' + (errors.length === before ? 'đạt' : 'có lỗi') + ' (' + Math.round((Date.now() - t0) / 1000) + 's)');
      }
      fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 1));
    }
  }

  if (errors.length) {
    errors.forEach(e => console.log('✗ ' + e));
    console.log('Có ' + errors.length + ' lỗi, chưa ghi file.');
    process.exitCode = 1;
    return;
  }

  fs.mkdirSync(path.join(OUT, 'lessons'), { recursive: true });
  const curriculum = {
    builtAt: new Date().toISOString().slice(0, 10),
    parts: outline.parts,
    chapters: outline.chapters.map(o => {
      const ch = chapters.find(c => c.id === o.id);
      return {
        id: o.id,
        part: o.part,
        title: ch ? ch.title : o.title,
        summary: ch ? ch.summary : '',
        ready: Boolean(ch),
        lessons: ch
          ? ch.lessons.map(l => ({
              id: l.id,
              title: l.title,
              minutes: l.minutes || 25,
              prereq: l.prereq || [],
              concepts: l.concepts || [],
              goals: l.goals,
            }))
          : o.lessons.map((t, i) => ({ id: o.id + '-l' + String(i + 1).padStart(2, '0'), title: t, ready: false })),
        project: ch && ch.project ? { id: ch.project.id, title: ch.project.title, difficulty: ch.project.difficulty } : null,
      };
    }),
  };
  fs.writeFileSync(path.join(OUT, 'curriculum.json'), JSON.stringify(curriculum, null, 1));
  chapters.forEach(ch => fs.writeFileSync(path.join(OUT, 'lessons', ch.id + '.json'), JSON.stringify(ch, null, 1)));
  const nLessons = chapters.reduce((a, c) => a + c.lessons.length, 0);
  const nEx = chapters.reduce((a, ch) => a + ch.lessons.reduce((b, l) => b + l.exercises.length, 0) + (ch.project ? 1 : 0), 0);
  const nQuiz = chapters.reduce((a, ch) => a + ch.lessons.reduce((b, l) => b + l.quiz.length, 0), 0);
  console.log('✓ Xưởng Thuật toán C++: ' + chapters.length + '/' + outline.chapters.length + ' chương, ' + nLessons + ' bài học, ' + nEx + ' bài tập/thử thách, ' + nQuiz + ' câu hỏi nhanh' + (noRun ? ' (chưa chạy g++)' : ', mọi ví dụ và lời giải đã chạy đạt'));
})();
