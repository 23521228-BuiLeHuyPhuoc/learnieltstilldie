/* Khởi động lại server Trạm học (gọi từ server.js sau khi áp dụng bản sửa của chatbot):
   chờ tiến trình server cũ thoát hẳn để nhả cổng, rồi chạy server mới trong cửa sổ thu nhỏ (Windows) với cùng biến môi trường.
   Cách dùng: node server/restart.js <pid server cũ> <cổng> */
'use strict';
const path = require('path');
const { spawn } = require('child_process');

const pid = Number(process.argv[2]);
const port = String(Number(process.argv[3]) || 8777);
const serverJs = path.join(__dirname, 'server.js');
const alive = () => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const t0 = Date.now();

(function wait() {
  if (pid && alive() && Date.now() - t0 < 20000) return setTimeout(wait, 200);
  const opts = { cwd: path.join(__dirname, '..'), detached: true, stdio: 'ignore', env: process.env };
  const child = process.platform === 'win32'
    // start "" /min <node> <server.js> --port N: mở cửa sổ console thu nhỏ, tắt cửa sổ đó là tắt server
    ? spawn('cmd.exe', ['/c', 'start', '', '/min', process.execPath, serverJs, '--port', port], Object.assign({ windowsHide: true }, opts))
    : spawn(process.execPath, [serverJs, '--port', port], opts);
  child.unref();
  setTimeout(() => process.exit(0), 300);
})();
