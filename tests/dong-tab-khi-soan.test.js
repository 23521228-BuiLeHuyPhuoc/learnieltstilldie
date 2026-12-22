/* Đóng tab lúc AI đang soạn: bài soạn xong phải nằm lại trong kho, lần mở sau lấy được ngay mà không gọi AI lần nữa.
   Chạy server thật ở cổng tạm, thư mục dữ liệu tạm, agy thay bằng một file js trả bài mẫu. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-dong-tab-'));
const log = path.join(dir, 'goi.txt');
const agy = path.join(dir, 'agy-gia.js');
fs.writeFileSync(agy, `const fs = require('fs'); const p = process.argv[process.argv.indexOf('-p') + 1] || '';
if (!p.includes('practises Matching sentence endings')) { console.error('không làm việc này'); process.exit(1); }
fs.appendFileSync(${JSON.stringify(log)}, 'x');
const bai = require(${JSON.stringify(path.join(__dirname, 'fixtures', 'doc-sau-dang.json'))}).endings; bai.title += ' (lần ' + fs.readFileSync(${JSON.stringify(log)}, 'utf8').length + ')';
setTimeout(() => console.log(JSON.stringify({ status: 'SUCCESS', response: JSON.stringify([bai]) })), 900);`);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ agyPath: agy }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').length : 0);
// Hỏi qua web, không đọc buffer.json: đang mở file đúng lúc server ghi thì Windows không cho server ghi đè
let base = '';
const kho = async () => { const j = await (await fetch(base + '/api/buffer/status')).json(); return ((j.buffer || j).ielts_r_set || {}).count || 0; };

// Cổng do máy cấp nên hai lượt test chạy cùng lúc không giẫm nhau
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  let failed = 0, srv = null;
  try {
    const PORT = await freePort();
    base = 'http://127.0.0.1:' + PORT;
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(PORT)], {
      env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: 'ignore', windowsHide: true,
    });
    let up = false;
    for (let i = 0; i < 300 && !up; i++) { try { await fetch(base + '/api/ai/status'); up = true; } catch (e) { await wait(100); } }
    assert.ok(up, 'server không lên');
    const url = base + '/api/buffer/take?kind=ielts_r_set&n=1&wait=1&type=endings';
    const ac = new AbortController();
    const gone = fetch(url, { signal: ac.signal }).then(() => false, () => true);
    for (let i = 0; i < 400 && !calls(); i++) await wait(50);   // AI đã bắt đầu soạn
    assert.strictEqual(calls(), 1, 'AI phải bắt đầu soạn');
    ac.abort();
    assert.strictEqual(await gone, true);
    for (let i = 0; i < 400 && !(await kho()); i++) await wait(50);
    assert.strictEqual(await kho(), 1, 'bài soạn xong phải nằm lại trong kho');

    const j = await (await fetch(url)).json();
    assert.strictEqual(j.items && j.items.length, 1);
    assert.strictEqual(j.items[0].focus, 'endings');
    assert.ok(/\(lần 1\)$/.test(j.items[0].title), 'phải là đúng bài đã soạn lúc đóng tab, không phải bài AI soạn lại: ' + j.items[0].title);
    console.log('✓ đóng tab khi AI đang soạn: bài nằm lại trong kho, lần sau lấy được ngay');
  } catch (e) { failed++; console.log('✗ đóng tab khi AI đang soạn\n  ' + e.message); }
  if (srv) srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exitCode = failed ? 1 : 0;   // không gọi process.exit: kết nối còn đang đóng thì Node trên Windows sập
})();
