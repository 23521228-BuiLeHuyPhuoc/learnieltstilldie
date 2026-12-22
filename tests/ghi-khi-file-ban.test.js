/* Lúc web đang lưu mà có chương trình khác mở đúng file đó (diệt virus, sao lưu, trợ lý đang đọc), Windows không cho ghi đè.
   Server phải đợi một chút rồi ghi lại, không báo lỗi và không bỏ dữ liệu. Chạy server thật ở cổng tạm, thư mục dữ liệu tạm. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-file-ban-'));
const file = path.join(dir, 'state.json');
const wait = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  let failed = 0, srv = null, fd = null;
  try {
    fs.writeFileSync(file, '{"xp":1}');
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ agyPath: path.join(dir, 'khong-co.exe') }));
    const port = await freePort(), base = 'http://127.0.0.1:' + port;
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(port)], { env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: 'ignore', windowsHide: true });
    let up = false;
    for (let i = 0; i < 300 && !up; i++) { try { await fetch(base + '/api/ai/status'); up = true; } catch (e) { await wait(100); } }
    assert.ok(up, 'server không lên');
    const g = await (await fetch(base + '/api/state')).json();
    fd = fs.openSync(file, 'r');
    const free = setTimeout(() => { fs.closeSync(fd); fd = null; }, 120);
    const r = await fetch(base + '/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: { xp: 50 }, baseRev: g.stateRev }) });
    const text = await r.text();
    if (fd !== null) { clearTimeout(free); fs.closeSync(fd); fd = null; }
    assert.strictEqual(r.status, 200, text.slice(0, 120));
    assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).xp, 50);
    assert.deepStrictEqual(fs.readdirSync(dir).filter(x => /\.tmp$/.test(x)), [], 'không để lại file tạm');
    console.log('✓ lưu tiến độ lúc file đang bị chương trình khác mở');
  } catch (e) { failed++; console.log('✗ lưu tiến độ lúc file đang bị chương trình khác mở\n  ' + e.message); }
  if (fd !== null) fs.closeSync(fd);
  if (srv) srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exitCode = failed ? 1 : 0;
})();
