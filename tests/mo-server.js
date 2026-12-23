/* Mở server thật cho test (không phải file test). Chờ đúng dòng "đang chạy" server tự in, không gõ cửa cổng chưa mở:
   Node 24 trên Windows thỉnh thoảng sập (0xC0000409, bash báo mã 127, không in gì) khi nối vào cổng đang đóng.
   Đo 23/12: 3 lần sập trong 320 lượt có nối vào cổng đóng, 0 lần trong 600 lượt không nối. */
'use strict';
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

// Cổng do máy cấp nên hai lượt test chạy cùng lúc không giẫm nhau
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

// → { srv, base }. userDir: thư mục dữ liệu tạm của test
async function moServer(userDir, maxMs) {
  const port = await freePort();
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(port)], {
    env: Object.assign({}, process.env, { TRAM_USER_DIR: userDir }), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  let out = '';
  await new Promise((ok, no) => {
    const hen = setTimeout(() => { srv.kill(); no(new Error('server không lên: ' + out.slice(-300))); }, maxMs || 60000);
    const nghe = d => { if (out.length < 5000) out += d; if (/đang chạy: http/.test(out)) { clearTimeout(hen); ok(); } };
    srv.stdout.setEncoding('utf8'); srv.stderr.setEncoding('utf8');
    srv.stdout.on('data', nghe); srv.stderr.on('data', nghe);
    srv.on('exit', m => { clearTimeout(hen); no(new Error('server tắt ngay khi mở (mã ' + m + '): ' + out.slice(-300))); });
  });
  return { srv, base: 'http://127.0.0.1:' + port };
}
module.exports = { moServer };
