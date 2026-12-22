/* Đóng tab lúc AI đang soạn: bài soạn xong phải nằm lại trong kho, lần mở sau lấy được ngay mà không gọi AI lần nữa.
   Chạy server thật ở cổng tạm, thư mục dữ liệu tạm, agy thay bằng một file js trả bài mẫu. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-dong-tab-'));
const PORT = 19300 + Math.floor(Math.random() * 500);
const base = 'http://127.0.0.1:' + PORT;
const log = path.join(dir, 'goi.txt');
const agy = path.join(dir, 'agy-gia.js');
fs.writeFileSync(agy, `const fs = require('fs'); const p = process.argv[process.argv.indexOf('-p') + 1] || '';
if (!p.includes('practises Matching sentence endings')) { console.error('không làm việc này'); process.exit(1); }
fs.appendFileSync(${JSON.stringify(log)}, 'x');
setTimeout(() => console.log(JSON.stringify({ status: 'SUCCESS', response: JSON.stringify([require(${JSON.stringify(path.join(__dirname, 'fixtures', 'doc-sau-dang.json'))}).endings]) })), 900);`);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ agyPath: agy }));
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(PORT)], {
  env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: 'ignore',
});
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').length : 0);
const kho = () => { try { return (JSON.parse(fs.readFileSync(path.join(dir, 'buffer.json'), 'utf8')).items.ielts_r_set || []).length; } catch (e) { return 0; } };

(async () => {
  let failed = 0;
  try {
    for (let i = 0; i < 80; i++) { try { await fetch(base + '/api/state'); break; } catch (e) { await wait(100); } }
    const url = base + '/api/buffer/take?kind=ielts_r_set&n=1&wait=1&type=endings';
    const ac = new AbortController();
    const gone = fetch(url, { signal: ac.signal }).then(() => false, () => true);
    for (let i = 0; i < 100 && !calls(); i++) await wait(50);   // AI đã bắt đầu soạn
    assert.strictEqual(calls(), 1, 'AI phải bắt đầu soạn');
    ac.abort();
    assert.strictEqual(await gone, true);
    for (let i = 0; i < 160 && !kho(); i++) await wait(50);
    assert.strictEqual(kho(), 1, 'bài soạn xong phải nằm lại trong kho');

    const t = Date.now();
    const j = await (await fetch(url)).json();
    assert.strictEqual(j.items && j.items.length, 1);
    assert.strictEqual(j.items[0].focus, 'endings');
    assert.ok(Date.now() - t < 700, 'lấy từ kho phải có ngay, mất ' + (Date.now() - t) + ' ms');
    console.log('✓ đóng tab khi AI đang soạn: bài nằm lại trong kho, lần sau lấy được ngay');
  } catch (e) { failed++; console.log('✗ đóng tab khi AI đang soạn\n  ' + e.message); }
  srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exit(failed ? 1 : 0);
})();
