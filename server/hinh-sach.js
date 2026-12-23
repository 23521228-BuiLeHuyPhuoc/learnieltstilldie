'use strict';
// Hình trong đề (bản đồ, sơ đồ, quy trình, biểu đồ, bảng số liệu) cắt thẳng từ trang PDF sách trên máy, web không vẽ lại.
// Repo chỉ giữ vị trí hình (data/ielts/hinh-sach.json). Ảnh cắt ra nằm trong data/user/ielts-hinh/, không lên git.
// Cắt bằng Python + PyMuPDF như server/pdf-trang.js; máy không có thì trả lý do, web tự chuyển sang mở trang PDF.
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SCRIPT = path.join(__dirname, 'pdf_hinh.py');
const LIMIT_MS = 45000;
const PAGE_WIDTH = 1800;   // bề ngang cả trang khi dựng ảnh: chữ nhỏ trong hình vẫn đọc được khi phóng to
const FULL = [0, 0, 100, 100];

const pageNo = v => { const n = Math.round(Number(v) || 0); return n >= 1 && n <= 2000 ? n : 0; };
function boxOk(b) {
  return Array.isArray(b) && b.length === 5 && pageNo(b[0]) > 0 && pageNo(b[0]) === b[0] && b.slice(1).every(n => typeof n === 'number' && n >= 0 && n <= 100) && b[3] - b[1] >= 5 && b[4] - b[2] >= 3;
}
function entryOf(index, ma) {
  const i = index && typeof index === 'object' ? index : {};
  const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
  return own(i.rieng, ma) || own(i.w1, ma) || null;
}
// Khung hình khai trong de*.json (declared: { w1: { mã: { pdf, fig } } }) nằm cạnh chính file PDF nên không so cỡ file. Mã đã có trong
// index thì giữ của index.
function withDeclared(index, ma, declared) {
  const id = String(ma || '');
  const d = declared && declared.w1 && Object.prototype.hasOwnProperty.call(declared.w1, id) ? declared.w1[id] : null;
  if (!d || entryOf(index, id)) return index;
  return { rieng: {}, files: {}, w1: { [id]: { type: d.type, pdf: d.pdf, fig: d.fig, trust: true } } };
}
// Hình nào của file nào. ma: mã trong hinh-sach.json (mã đề Task 1 như "cam10-t2", hoặc mã hình riêng); pdf, page: file và
// trang Task 1 mà Thư viện đang thấy; sizeOf(pdf): cỡ file thật. → { pdf, parts: [[trang, trái, trên, phải, dưới]], whole }.
// Chưa có vị trí, hoặc file khác bản đã đo (vị trí có thể lệch): trả cả trang.
function figureFor(index, ma, opt) {
  const o = opt || {};
  const e = entryOf(index, String(ma || ''));
  const pdf = String((e && e.pdf) || o.pdf || '');
  if (!pdf) return null;
  const fig = e && Array.isArray(e.fig) && e.fig.length && e.fig.every(boxOk) ? e.fig : null;
  const size = Number(((index && index.files) || {})[pdf]) || 0;
  if (fig && ((e.trust === true) || (size && Number(o.sizeOf ? o.sizeOf(pdf) : 0) === size))) return { pdf, parts: fig.map(b => b.slice()), whole: false };
  return { pdf, parts: [[pageNo(o.page) || (fig ? fig[0][0] : 1)].concat(FULL)], whole: true };
}
// Tên ảnh lưu lại: đổi file, đổi khung hay đổi độ nét thì ra tên khác nên không lấy nhầm ảnh cũ
function cacheName(rel, stat, parts, width) {
  const s = JSON.stringify([rel, Number(stat.size) || 0, Math.round(Number(stat.mtimeMs) || 0), parts, width || PAGE_WIDTH, 1]);
  return crypto.createHash('sha1').update(s).digest('hex').slice(0, 24) + '.jpg';
}

function runPython(src, dst, parts, width, opt) {
  const py = (opt && opt.python) || process.env.TRAM_PYTHON || 'python';
  return new Promise(resolve => {
    let child, err = '', done = false, timer = null;
    const finish = r => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    try {
      child = spawn(py, ['-E', SCRIPT, src, dst, String(width)].concat(parts.map(p => p.join(':'))), { windowsHide: true, shell: false });
    } catch (e) {
      return resolve({ ok: false, reason: 'không chạy được Python: ' + e.message });
    }
    timer = setTimeout(() => { try { child.kill(); } catch (e) { /* đã tắt */ } finish({ ok: false, reason: 'cắt hình quá 45 giây' }); }, LIMIT_MS);
    child.stdout.on('data', () => {});
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => finish({ ok: false, missing: e.code === 'ENOENT', reason: e.code === 'ENOENT' ? 'máy chưa có Python' : 'không chạy được Python: ' + e.message }));
    child.on('close', code => finish(code === 0 ? { ok: true }
      : { ok: false, missing: code === 3, reason: code === 3 ? 'Python chưa có PyMuPDF (pip install pymupdf)' : (err.trim().split(/\r?\n/).pop() || 'Python thoát mã ' + code).slice(0, 200) }));
  });
}

// Bộ cắt: ảnh đã có thì trả luôn; hai trang cùng hỏi một hình thì chỉ cắt một lần; tối đa `limit` lượt Python cùng lúc.
function createCutter(opt) {
  const o = opt || {};
  const dir = o.dir, run = o.run || runPython, limit = o.limit || 2, width = o.width || PAGE_WIDTH;
  const doing = new Map(), waiting = [];
  let active = 0;
  const next = () => { while (active < limit && waiting.length) { active++; waiting.shift()(); } };
  const slot = () => new Promise(r => { waiting.push(r); next(); });
  async function make(src, rel, stat, parts) {
    const name = cacheName(rel, stat, parts, width);
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return { ok: true, file, name, cached: true };
    await slot();
    const tmp = path.join(dir, name.replace(/\.jpg$/, '') + '.tmp' + process.pid + '.jpg');
    try {
      fs.mkdirSync(dir, { recursive: true });
      const r = await run(src, tmp, parts, width);
      if (!r.ok) return Object.assign({ ok: false }, r);
      if (!fs.existsSync(tmp)) return { ok: false, reason: 'không thấy ảnh sau khi cắt' };
      fs.renameSync(tmp, file);
      return { ok: true, file, name, cached: false };
    } catch (e) {
      return { ok: false, reason: e.message };
    } finally {
      try { fs.unlinkSync(tmp); } catch (e) { /* đã đổi tên */ }
      active--; next();
    }
  }
  return {
    get(src, rel, stat, parts) {
      const key = cacheName(rel, stat, parts, width);
      if (!doing.has(key)) doing.set(key, make(src, rel, stat, parts).finally(() => doing.delete(key)));
      return doing.get(key);
    },
  };
}

module.exports = { figureFor, withDeclared, cacheName, boxOk, createCutter, runPython, SCRIPT, PAGE_WIDTH };
