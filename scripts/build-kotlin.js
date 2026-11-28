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
const AL = require('../server/android-lab.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'data', 'kotlin', 'src');
const OUT = path.join(ROOT, 'data', 'kotlin');
const noRun = process.argv.includes('--no-run');
const force = process.argv.includes('--force');
const withPreviews = process.argv.includes('--previews'); // render ảnh mẫu cho bài có Preview (chậm, khoảng 30 giây mỗi ảnh)
const onlyArg = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7); // ví dụ --only=c09,c10
const PREVIEW_DIR = path.join(ROOT, 'data', 'kotlin', 'previews');
// Chương đã chạy thật thành công và không đổi nội dung (cùng mã băm file nguồn) thì bỏ qua bước chạy lại. --force để chạy hết.
const CACHE_FILE = path.join(OUT, 'build-cache.json');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { cache = {}; }
// Chương Kotlin thuần phụ thuộc kotlin-runner.js; chương Android phụ thuộc android-lab.js và project lab mẫu.
const docChu = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'); // bỏ qua kiểu xuống dòng (LF/CRLF)
const srcHash = (id, android) => { const h = crypto.createHash('sha1').update(docChu(path.join(SRC, id + '.js'))); if (android) h.update(docChu(path.join(__dirname, '..', 'server', 'android-lab.js'))).update(AL.labHash()); else h.update(docChu(path.join(__dirname, '..', 'server', 'kotlin-runner.js'))); return h.digest('hex'); };

const errors = [];
const err = (where, msg) => errors.push(where + ': ' + msg);
let mocCache = null;
function milestoneIds() {
  if (mocCache) return mocCache;
  mocCache = new Set();
  try {
    const rm = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'roadmap.json'), 'utf8'));
    (rm.tracks || []).forEach(t => (t.milestones || []).forEach(m => mocCache.add(m.id)));
  } catch (e) { /* không đọc được thì mọi milestone đều báo lỗi */ }
  return mocCache;
}
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;

function checkExercise(ex, where) {
  if (!nonEmpty(ex.id) || !nonEmpty(ex.title) || !nonEmpty(ex.prompt)) err(where, 'thiếu id/title/prompt');
  if (ex.kind === 'android') return checkAndroidExercise(ex, where);
  if (ex.kind === 'task') return checkTask(ex, where);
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
// Bài Android: sửa 1 hoặc vài file trong gói vn.tramhoc.lab.bai, chấm bằng class BaiTest (JUnit, có thể dùng Robolectric).
function checkAndroidExercise(ex, where) {
  if (!Array.isArray(ex.files) || !ex.files.length) err(where, 'bài Android cần files');
  (ex.files || []).forEach(f => {
    if (!AL.validFileName(f.path)) err(where, 'tên file không hợp lệ: ' + f.path);
    if (typeof f.starter !== 'string' || !nonEmpty(f.solution)) err(where, 'file ' + f.path + ' cần starter và solution');
  });
  (ex.support || []).forEach(f => { if (!AL.validFileName(f.path) || !nonEmpty(f.code)) err(where, 'file cho sẵn không hợp lệ: ' + f.path); });
  const names = (ex.files || []).concat(ex.support || []).map(f => f.path);
  (ex.files || []).concat(ex.support || []).forEach(f => { if (f.dir && f.dir !== 'test') err(where, 'dir chỉ nhận "test": ' + f.path); if (f.path === 'BaiTest.kt') err(where, 'BaiTest.kt là tên dành riêng'); });
  if (new Set(names).size !== names.length) err(where, 'trùng tên file');
  if (!nonEmpty(ex.testCode) || !/class BaiTest\b/.test(ex.testCode) || !/^package vn\.tramhoc\.lab\.bai\b/m.test(ex.testCode)) err(where, 'testCode phải có package vn.tramhoc.lab.bai và class BaiTest');
  // Tên test trong dấu backtick: JVM cấm . ; [ ] / < > : \ (lỗi "Name contains illegal characters")
  [...String(ex.testCode || '').matchAll(/fun\s+`([^`]+)`/g)].forEach(m => { if (/[.;\[\]\/<>:\\]/.test(m[1])) err(where, 'tên test có ký tự JVM cấm (. ; [ ] / < > : \\): ' + m[1]); });
  if (ex.preview && !/^vn\.tramhoc\.lab\.bai\.[A-Za-z0-9_]+Kt\.[A-Za-z0-9_]+$/.test(ex.preview)) err(where, 'preview phải là tên đầy đủ, ví dụ vn.tramhoc.lab.bai.TheKt.ThePreview');
  if (!Array.isArray(ex.hints) || ex.hints.length !== 3 || !ex.hints.every(nonEmpty)) err(where, 'cần đúng 3 gợi ý');
}
// Việc làm trong Android Studio / trên điện thoại: có các bước, tự xác nhận hoặc kiểm bằng adb.
function checkTask(ex, where) {
  if (!Array.isArray(ex.steps) || ex.steps.length < 2 || !ex.steps.every(nonEmpty)) err(where, 'việc thực hành cần ít nhất 2 bước');
  if (ex.verify && !['foreground', 'crash', 'project-test'].includes(ex.verify.type)) err(where, 'verify.type lạ: ' + ex.verify.type);
  if (!Array.isArray(ex.hints) || ex.hints.length < 1 || ex.hints.length > 3 || !ex.hints.every(nonEmpty)) err(where, 'việc thực hành cần 1–3 gợi ý');
}
function checkLesson(l, where, known) {
  ['id', 'title'].forEach(k => { if (!nonEmpty(l[k])) err(where, 'thiếu ' + k); });
  if (!Array.isArray(l.goals) || l.goals.length < 2) err(where, 'cần ít nhất 2 mục tiêu');
  if (!Array.isArray(l.sections) || !l.sections.length) err(where, 'thiếu phần giải thích');
  (l.sections || []).forEach((s, i) => {
    const w = where + '/sec' + (i + 1);
    if (!['text', 'compare', 'example', 'tip', 'warn', 'steps'].includes(s.type)) err(w, 'loại phần lạ: ' + s.type);
    if (s.type === 'steps' && (!Array.isArray(s.items) || s.items.length < 2 || !s.items.every(nonEmpty))) err(w, 'steps cần ít nhất 2 bước');
    if ((s.type === 'text' || s.type === 'tip' || s.type === 'warn') && !nonEmpty(s.md)) err(w, 'thiếu md');
    if (s.type === 'compare' && (!nonEmpty(s.ts) || !nonEmpty(s.kt))) err(w, 'compare cần ts và kt');
    if (s.type === 'example' && !nonEmpty(s.code)) err(w, 'example cần code');
  });
  (l.prereq || []).forEach(p => { if (!known.has(p)) err(where, 'prereq trỏ tới bài chưa có hoặc nằm sau: ' + p); });
  // Bài của Project thật (p01, p02) gắn với một mốc trên trang dự án (data/roadmap.json).
  if (l.milestone !== undefined && !milestoneIds().has(l.milestone)) err(where, 'milestone không có trong data/roadmap.json: ' + l.milestone);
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
    for (const ex of l.exercises || []) {
      if (ex.kind === 'task') continue;
      if (ex.kind === 'android') await checkAndroidRun(ex, l.id + '/' + ex.id);
      else await checkRun(ex, l.id + '/' + ex.id);
    }
  }
  if (ch.project && ch.project.kind === 'android') await checkAndroidRun(ch.project, ch.id + '/project');
  else if (ch.project && ch.project.kind !== 'task') await checkRun(ch.project, ch.id + '/project');
}
const androidFiles = (ex, which) => ex.files.map(f => ({ path: f.path, dir: f.dir, code: f[which] })).concat((ex.support || []).map(f => ({ path: f.path, dir: f.dir, code: f.code })));
async function checkAndroidRun(ex, where) {
  const t0 = Date.now();
  const good = await AL.checkExercise({ files: androidFiles(ex, 'solution'), testCode: ex.testCode }, {});
  if (!good.ok || good.verdict !== 'Accepted') {
    const bad = (good.results || []).filter(r => r.status !== 'OK').map(r => r.name + ': ' + r.message);
    err(where, 'lời giải chưa Accepted (' + (good.verdict || good.error) + '): ' + (good.error || '') + ' ' + JSON.stringify((good.diagnostics || []).map(d => d.file + ':' + d.line + ' ' + d.message)).slice(0, 600) + ' ' + bad.join(' | ').slice(0, 600));
  } else if (!good.total || good.total < 2) err(where, 'cần ít nhất 2 test (đang có ' + good.total + ')');
  const start = await AL.checkExercise({ files: androidFiles(ex, 'starter'), testCode: ex.testCode }, {});
  if (start.ok && start.verdict === 'Accepted') err(where, 'code khởi đầu đã đạt hết test: test quá dễ');
  if (withPreviews && ex.preview && good.verdict === 'Accepted') {
    const p = await AL.renderPreview({ files: androidFiles(ex, 'solution'), fqn: ex.preview }, {});
    if (p.ok) { fs.mkdirSync(PREVIEW_DIR, { recursive: true }); fs.writeFileSync(path.join(PREVIEW_DIR, ex.id + '.png'), Buffer.from(p.image.split(',')[1], 'base64')); }
    else err(where, 'không render được Preview: ' + p.error);
  }
  console.log('    ' + where + ': ' + (good.verdict || good.error) + ' / khởi đầu: ' + (start.verdict || start.error) + ' (' + Math.round((Date.now() - t0) / 1000) + ' giây)');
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
  // cNN.js là chương bài học, pNN.js là Project thật (Phần 3). Sắp theo tên nên c01…c17 đứng trước p01, p02,
  // để prereq của bài project trỏ được về bài ở chương trước.
  const files = fs.readdirSync(SRC).filter(f => /^[cp]\d{2}\.js$/.test(f)).sort();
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
      const hasAndroid = ch => (ch.lessons || []).some(l => (l.exercises || []).some(e => e.kind === 'android')) || (ch.project && ch.project.kind === 'android');
      let labErr = null;
      for (const ch of chapters) {
        if (onlyArg && !onlyArg.split(',').includes(ch.id)) continue;
        if (hasAndroid(ch) && labErr === null) {
          console.log('  Chuẩn bị phòng lab Android (lần đầu tải thư viện)…');
          labErr = await AL.ensureLabReady({});
          if (labErr) console.log('⚠ Không chuẩn bị được phòng lab Android: ' + labErr);
        }
        if (hasAndroid(ch) && labErr) { err(ch.id, 'không chạy được bài Android: ' + labErr); continue; }
        const h = srcHash(ch.id, hasAndroid(ch));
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
        lessons: ch ? ch.lessons.map(l => Object.assign({ id: l.id, title: l.title, minutes: l.minutes || 20, prereq: l.prereq || [], concepts: l.concepts || [], goals: l.goals }, l.milestone ? { milestone: l.milestone } : {}))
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
