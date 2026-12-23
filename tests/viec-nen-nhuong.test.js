/* Việc AI chạy nền (đọc từ vựng trong đề sách sau mỗi bài) phải nhường bài người học đang chờ chấm.
   Chạy server thật ở cổng tạm, thư mục dữ liệu tạm, agy thay bằng một file js ghi lại thứ tự được gọi. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-viec-nen-'));
const log = path.join(dir, 'goi.txt');
const agy = path.join(dir, 'agy-gia.js');
const books = path.join(dir, 'sach');
fs.mkdirSync(books);
fs.writeFileSync(path.join(books, 'de.pdf'), '%PDF-1.4 file thu');
// Tên đề và câu trả lời là dấu để biết agy đang được gọi cho việc nào
fs.writeFileSync(agy, `const fs = require('fs'); const p = process.argv[process.argv.indexOf('-p') + 1] || '';
const ai = ['DE-SACH-MOT', 'DE-SACH-HAI', 'DE-SACH-BA', 'CAU-TRA-LOI'].find(x => p.includes(x)) || 'khac';
if (ai !== 'khac') fs.appendFileSync(${JSON.stringify(log)}, ai + '\\n');
const items = ['ancient', 'harbour', 'drought', 'fertile', 'migrate', 'orchard'].map(w => ({ w, s: 'The ' + w + ' text.', q: [] }));
setTimeout(() => console.log(JSON.stringify({ status: 'SUCCESS', response: JSON.stringify({ found: true, test: 1, part: 1, items }) })), 700);`);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ agyPath: agy, cambridgeDir: books }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []);
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  let failed = 0, srv = null;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };
  const PORT = await freePort();
  const base = 'http://127.0.0.1:' + PORT;
  const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
  const docTu = (name, nen) => post('/api/ielts/book-read', { kind: 'words', cacheKey: 'w#' + name.toLowerCase() + '#1', part: 1, pdf: 'de.pdf', page: 1, pageTo: 1, skill: 'reading', testNum: 1, name, nen });
  const cham = () => post('/api/ai/run', { task: 'grade_cv_quick', input: { items: [{ id: 'q0', card: { id: 'c', question: 'What is a closure?', key_points: ['scope'] }, answer: 'CAU-TRA-LOI', lang: 'en' }] } });
  const dangCho = async n => { for (let i = 0; i < 200; i++) { const j = await (await fetch(base + '/api/ai/status')).json(); if (j.ai.queued.length >= n) return; await wait(20); } throw new Error('việc chưa vào hàng đợi'); };
  try {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(PORT)], {
      env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: 'ignore', windowsHide: true,
    });
    let up = false;
    for (let i = 0; i < 300 && !up; i++) { try { await fetch(base + '/api/ai/status'); up = true; } catch (e) { await wait(100); } }
    assert.ok(up, 'server không lên');

    await t('đọc từ trong đề sách ở nền thì nhường bài người học đang chờ chấm', async () => {
      const mot = docTu('DE-SACH-MOT', true);
      for (let i = 0; i < 400 && !calls().length; i++) await wait(20);
      const hai = docTu('DE-SACH-HAI', true);
      await dangCho(1);
      const bai = cham();
      const r = await Promise.all([mot, hai, bai]);
      assert.deepStrictEqual(calls().filter((x, i, a) => a.indexOf(x) === i), ['DE-SACH-MOT', 'CAU-TRA-LOI', 'DE-SACH-HAI']);
      assert.strictEqual(r[1].status, 200, 'việc nền vẫn chạy xong sau đó');
    });
  } catch (e) { failed++; console.log('✗ dựng server thử\n  ' + e.message); }
  await t('web báo lượt đọc từ tự chạy là việc nền; người học bấm đọc lại thì không', () => {
    const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
    const goi = app.match(/api\('\/ielts\/book-read', 'POST', \{ kind: 'words'[\s\S]*?\}\);/);
    assert.ok(goi, 'không thấy chỗ gọi đọc từ');
    assert.match(goi[0], /nen: !opt\.force\b/);
  });
  if (srv) srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exitCode = failed ? 1 : 0;   // không gọi process.exit: kết nối còn đang đóng thì Node trên Windows sập
})();
