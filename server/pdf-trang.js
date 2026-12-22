'use strict';
// Cắt vài trang của file PDF lớn ra file nhỏ để AI (Gemini qua agy) đọc được: sách scan Official Guide, Trainer
// nặng 75–120 MB, quá giới hạn file PDF của model. Gọi Python + PyMuPDF có sẵn trên máy (server/pdf_trang.py);
// máy không có thì trả lý do, nơi gọi tự quyết dùng cả file hay báo người học.
const { spawn } = require('child_process');
const path = require('path');

const SCRIPT = path.join(__dirname, 'pdf_trang.py');
const LIMIT_MS = 60000;

// Cửa sổ trang quanh trang đích: lùi 1 trang, tới thêm `after` trang. Trả { from, to, rel } với rel là vị trí trang đích trong file cắt.
function pageWindow(page, after) {
  const p = Math.max(1, Math.round(Number(page) || 1));
  const from = Math.max(1, p - 1);
  const to = p + Math.max(0, Math.round(Number(after) || 0));
  return { from, to, rel: p - from + 1 };
}

function extractPages(src, dst, from, to, opt) {
  const py = (opt && opt.python) || process.env.TRAM_PYTHON || 'python';
  return new Promise(resolve => {
    let child, err = '', out = '', done = false;
    const finish = r => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    try {
      child = spawn(py, ['-E', SCRIPT, src, dst, String(from), String(to)], { windowsHide: true, shell: false });
    } catch (e) {
      return resolve({ ok: false, reason: 'không chạy được Python: ' + e.message });
    }
    const timer = setTimeout(() => { try { child.kill(); } catch (e) { /* đã tắt */ } finish({ ok: false, reason: 'cắt trang quá 60 giây' }); }, LIMIT_MS);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => finish({ ok: false, reason: e.code === 'ENOENT' ? 'máy chưa có Python' : 'không chạy được Python: ' + e.message }));
    child.on('close', code => {
      if (code === 0) {
        const m = out.trim().split(/\s+/).map(Number);
        return finish({ ok: true, from: m[0] || from, to: m[1] || to, pages: m[2] || 0 });
      }
      finish({ ok: false, reason: code === 3 ? 'Python chưa có PyMuPDF (pip install pymupdf)' : (err.trim().split(/\r?\n/).pop() || 'Python thoát mã ' + code).slice(0, 200) });
    });
  });
}

module.exports = { pageWindow, extractPages, SCRIPT };
