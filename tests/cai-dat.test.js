/* Cài đặt: để trống ô hạn nộp hay mục tiêu giờ rồi lưu thì về mặc định, không ghi giá trị hỏng làm lần lưu sau kẹt.
   Chạy server thật ở cổng tạm với thư mục dữ liệu tạm. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cai-dat-'));
const file = path.join(dir, 'settings.json');
// Bản cài đặt đã hỏng từ trước (lưu bằng bản web cũ)
fs.writeFileSync(file, JSON.stringify({ agyPath: path.join(dir, 'khong-co.exe'), thesisDate: '', thesisTargetHours: 0, dailyNewWords: 12 }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  let failed = 0, srv = null;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };
  const PORT = await freePort();
  const base = 'http://127.0.0.1:' + PORT;
  const put = body => fetch(base + '/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, s: (await r.json()).settings }));
  try {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(PORT)], {
      env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: 'ignore', windowsHide: true,
    });
    let up = false;
    for (let i = 0; i < 300 && !up; i++) { try { await fetch(base + '/api/ai/status'); up = true; } catch (e) { await wait(100); } }
    assert.ok(up, 'server không lên');
    await t('bản cài đặt đã hỏng từ trước tự lành khi mở web', async () => {
      const s = (await (await fetch(base + '/api/state')).json()).settings;
      assert.strictEqual(s.thesisDate, '2026-12-31');
      assert.strictEqual(s.thesisTargetHours, 40);
      assert.strictEqual(s.dailyNewWords, 12, 'giá trị đúng thì giữ nguyên');
    });
    await t('để trống hạn nộp và mục tiêu giờ thì về mặc định', async () => {
      const r = await put({ thesisDate: '', thesisTargetHours: '' });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.s.thesisDate, '2026-12-31');
      assert.strictEqual(r.s.thesisTargetHours, 40);
      const luu = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.deepStrictEqual([luu.thesisDate, luu.thesisTargetHours], ['2026-12-31', 40]);
    });
    await t('giá trị hợp lệ được giữ, giá trị vô lý bị kẹp', async () => {
      const r = await put({ thesisDate: '2027-01-15', thesisTargetHours: '33' });
      assert.deepStrictEqual([r.s.thesisDate, r.s.thesisTargetHours], ['2027-01-15', 33]);
      const x = await put({ thesisDate: 'mai', thesisTargetHours: -5 });
      assert.deepStrictEqual([x.s.thesisDate, x.s.thesisTargetHours], ['2026-12-31', 1]);
    });
  } catch (e) { failed++; console.log('✗ dựng server thử\n  ' + e.message); }
  await t('ô nhập sai nằm trong nhóm đang gập thì nhóm tự mở, không im lặng bỏ qua nút Lưu', () => {
    const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
    assert.ok(/\$\('#setForm'\)\.addEventListener\('invalid', [\s\S]{0,160}?closest\('details'\)[\s\S]{0,80}?\.open = true[\s\S]{0,40}?, true\)/.test(app), 'chưa thấy chỗ mở nhóm khi ô nhập sai');
  });
  if (srv) srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exitCode = failed ? 1 : 0;   // không gọi process.exit: kết nối còn đang đóng thì Node trên Windows sập
})();
