/* Dựng nội dung Lý thuyết phỏng vấn C++: data/ly-thuyet/src/*.js → data/ly-thuyet/index.json + data/ly-thuyet/bai/<id>.json.
   Kiểm chặt trước khi ghi (server/ly-thuyet.js):
   - Đúng định dạng: mục tiêu, ≥ 3 phần lý thuyết, có ví dụ code, ≥ 3 câu kiểm tra nhanh 4 phương án, câu hỏi phỏng vấn là thẻ track cpp có thật.
   - Độ phủ: mọi thẻ track cpp trong data/cards/cards.json đều có bài dạy.
   - Biên dịch và chạy THẬT bằng g++ -std=c++17: mọi ví dụ (trừ run: false) phải chạy xong không lỗi; ví dụ có "output" phải in ra đúng y như vậy.
   Chạy: node scripts/build-ly-thuyet.js            (kiểm + chạy g++ + ghi JSON)
         node scripts/build-ly-thuyet.js --no-run   (chỉ kiểm định dạng, không chạy g++)
         node scripts/build-ly-thuyet.js --force    (chạy lại cả ví dụ đã chạy đạt trước đó) */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const LT = require('../server/ly-thuyet.js');
const R = require('../server/cpp-algo-runner.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'data', 'ly-thuyet', 'src');
const OUT = path.join(ROOT, 'data', 'ly-thuyet');
const noRun = process.argv.includes('--no-run');
const force = process.argv.includes('--force');
const noCover = process.argv.includes('--no-cover');   // khi đang viết dở: bỏ qua kiểm độ phủ thẻ
const CACHE_FILE = path.join(OUT, 'build-cache.json');

// Chữ ¦ trong nguồn là dấu ` (viết `code` trong markdown mà không phải thoát trong template literal)
const tick = v => typeof v === 'string' ? v.replace(/¦/g, '`') : Array.isArray(v) ? v.map(tick)
  : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tick(x)])) : v;

function loadSources() {
  const outline = require(path.join(SRC, 'outline.js'));
  const files = fs.readdirSync(SRC).filter(f => /^p\d+.*\.js$/.test(f)).sort();
  const lessons = files.flatMap(f => {
    const mod = require(path.join(SRC, f));
    if (!Array.isArray(mod)) throw new Error(f + ' phải export một mảng bài');
    return mod.map(tick);
  });
  return { outline, lessons };
}

const norm = s => String(s || '').replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n+$/, '');

async function runExamples(lessons, errors) {
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { cache = {}; }
  const jobs = [];
  lessons.forEach(l => (l.sections || []).forEach((s, i) => {
    if (s.type !== 'example' || s.run === false) return;
    const key = crypto.createHash('sha1').update(s.code).update('\0').update(s.output === undefined ? '\u0001' : s.output).digest('hex');
    jobs.push({ where: 'bài ' + l.id + '/phần ' + (i + 1) + ' (' + s.title + ')', s, key });
  }));
  const next = {};
  let ran = 0;
  let idx = 0;
  async function worker() {
    while (idx < jobs.length) {
      const j = jobs[idx++];
      if (!force && cache[j.key]) { next[j.key] = cache[j.key]; continue; }
      ran++;
      let r;
      try { r = await R.runProgram(j.s.code, { runTimeoutMs: 8000 }); } catch (e) { r = { ok: false, error: e.message }; }
      if (!r || r.ok === false) { errors.push(j.where + ': không chạy được g++ (' + ((r && r.error) || '?') + ')'); continue; }
      if (r.verdict !== 'OK') {
        const diag = (r.diagnostics || []).slice(0, 3).map(d => 'dòng ' + d.line + ': ' + d.message).join(' | ');
        errors.push(j.where + ': ' + r.verdict + ' ' + (r.error || diag || r.stderr || ''));
        continue;
      }
      if (j.s.output !== undefined && norm(r.stdout) !== norm(j.s.output)) {
        errors.push(j.where + ': output khác.\n--- mong đợi ---\n' + norm(j.s.output) + '\n--- chạy thật ---\n' + norm(r.stdout));
        continue;
      }
      next[j.key] = new Date().toISOString().slice(0, 10);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  fs.writeFileSync(CACHE_FILE, JSON.stringify(next, null, 1) + '\n');
  return { total: jobs.length, ran };
}

async function main() {
  const { outline, lessons } = loadSources();
  const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cards', 'cards.json'), 'utf8')).cards;
  const errors = LT.validateAll(outline, lessons, cards).filter(e => !(noCover && /độ phủ|order phải/.test(e)));
  let runInfo = null;
  if (!noRun) runInfo = await runExamples(lessons, errors);
  if (errors.length) {
    console.log('✗ ' + errors.length + ' lỗi:\n' + errors.map(e => '  - ' + e).join('\n'));
    process.exit(1);
  }
  const builtAt = new Date().toISOString().slice(0, 10);
  const index = LT.buildIndex(outline, lessons, builtAt);
  fs.mkdirSync(path.join(OUT, 'bai'), { recursive: true });
  const keep = new Set(lessons.map(l => l.id + '.json'));
  fs.readdirSync(path.join(OUT, 'bai')).filter(f => f.endsWith('.json') && !keep.has(f)).forEach(f => fs.unlinkSync(path.join(OUT, 'bai', f)));
  lessons.forEach(l => fs.writeFileSync(path.join(OUT, 'bai', l.id + '.json'), JSON.stringify(l, null, 1) + '\n'));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1) + '\n');
  const nQuiz = lessons.reduce((a, l) => a + l.quiz.length, 0);
  const nCards = new Set(lessons.flatMap(l => l.cards)).size;
  console.log('✓ ' + lessons.length + ' bài · ' + nQuiz + ' câu kiểm tra nhanh · ' + nCards + ' câu phỏng vấn' +
    (runInfo ? ' · ' + runInfo.total + ' ví dụ chạy được (' + runInfo.ran + ' vừa chạy g++)' : ' · chưa chạy g++ (--no-run)'));
}

main().catch(e => { console.error(e); process.exit(1); });
