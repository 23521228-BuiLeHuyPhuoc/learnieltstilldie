'use strict';
// Chữ của từng trang sách (24/12/2026): web cần chữ để tìm từ B2–C1 phải học trước khi làm bài.
// Trang có sẵn lớp chữ thì lấy luôn (PyMuPDF). Trang scan thì dựng ảnh rồi dùng bộ nhận chữ có sẵn trong Windows: không cần mạng,
// không tốn lượt AI, khoảng 2 giây mỗi trang. Đọc một lần rồi nhớ trong data/user/chu-trang/ (chữ của sách, không đưa lên git);
// file sách đổi cỡ hoặc đổi giờ sửa thì đọc lại.
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PY = path.join(__dirname, 'chu_trang.py');
const PS = path.join(__dirname, 'ocr_win.ps1');
const BAN = 1;            // đổi cách đọc thì tăng số này, bản đã nhớ sẽ được đọc lại
const PAGES_MAX = 40;     // một lượt hỏi tối đa chừng này trang
const LUOT = 8;           // mỗi lần gọi Python làm bấy nhiêu trang, để việc khác chen vào được

// Chạy một lệnh, gom chữ in ra. missing: máy không có chương trình hoặc thư viện (mã 3)
function chay(cmd, args, ms) {
  return new Promise(resolve => {
    let child, done = false;
    const out = [], err = [];
    const finish = r => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const timer = setTimeout(() => { try { child.kill(); } catch (e) { /* đã tắt */ } finish({ ok: false, reason: 'chạy quá ' + Math.round(ms / 1000) + ' giây' }); }, ms);
    try { child = spawn(cmd, args, { windowsHide: true, shell: false }); } catch (e) { return finish({ ok: false, missing: true, reason: e.message }); }
    child.stdout.on('data', d => out.push(d));
    child.stderr.on('data', d => err.push(d));
    child.on('error', e => finish({ ok: false, missing: e.code === 'ENOENT', reason: e.code === 'ENOENT' ? 'máy chưa có ' + path.basename(cmd) : e.message }));
    child.on('close', code => {
      const e = Buffer.concat(err).toString('utf8').trim().split(/\r?\n/).pop() || '';
      finish(code === 0 ? { ok: true, out: Buffer.concat(out).toString('utf8') } : { ok: false, missing: code === 3, reason: (e || 'thoát mã ' + code).slice(0, 200) });
    });
  });
}
const chayPy = (args, ms, o) => chay((o && o.python) || process.env.TRAM_PYTHON || 'python', ['-E', PY].concat(args.map(String)), ms);
const chayOcr = (dir, ms) => chay('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', PS, '-dir', dir], ms);

// Khoảng trang hợp lệ: số nguyên từ 1, xuôi chiều, không quá PAGES_MAX trang
function khoang(from, to) {
  const a = Math.max(1, Math.round(Number(from)) || 1);
  return [a, Math.min(a + PAGES_MAX - 1, Math.max(a, Math.round(Number(to)) || a))];
}

// o: { dir: thư mục nhớ, py?, ocr? } (py, ocr thay được khi thử)
function createReader(o) {
  const py = o.py || chayPy, ocr = o.ocr || chayOcr;
  const fileOf = rel => path.join(o.dir, crypto.createHash('sha1').update(String(rel)).digest('hex').slice(0, 16) + '.json');
  const nho = new Map();   // rel → bản đang giữ trong bộ nhớ
  let hang = Promise.resolve();   // đọc lần lượt từng file: dựng ảnh và nhận chữ đều nặng
  function mo(f) {
    const sig = [BAN, f.size, f.mtime].join('|');
    const cur = nho.get(f.rel);
    if (cur && cur.sig === sig) return cur;
    let x = null;
    try { x = JSON.parse(fs.readFileSync(fileOf(f.rel), 'utf8')); } catch (e) { /* chưa đọc lần nào */ }
    const db = x && x.sig === sig && x.trang ? x : { sig, pdf: f.rel, n: 0, trang: {} };
    nho.set(f.rel, db);
    return db;
  }
  function luu(f, db) {
    fs.mkdirSync(o.dir, { recursive: true });
    const p = fileOf(f.rel), tmp = p + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    try { fs.renameSync(tmp, p); } catch (e) { try { fs.copyFileSync(tmp, p); fs.unlinkSync(tmp); } catch (e2) { /* lần sau đọc lại */ } }
  }
  const thieu = (db, a, b) => { const out = []; for (let i = a; i <= (db.n ? Math.min(db.n, b) : b); i++) if (db.trang[i] === undefined) out.push(i); return out; };
  // Đọc một mẻ trang liền nhau vào db. Trả lý do khi hỏng; trang scan mà máy không nhận chữ được thì không ghi vào db.
  async function docMe(f, db, a, b) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-chu-'));
    try {
      const r = await py([f.file, a, b, tmp], 90000, o);
      if (!r.ok) return { reason: r.reason, missing: !!r.missing };
      let j;
      try { j = JSON.parse(r.out); } catch (e) { return { reason: 'không đọc được kết quả lấy chữ' }; }
      db.n = Number(j.n) || 0;
      const scan = Object.keys(j.trang).filter(p => j.trang[p].a);
      let loi = null;
      if (scan.length) {
        const q = await ocr(tmp, 30000 + 8000 * scan.length);
        if (!q.ok) loi = { reason: 'trang scan chưa nhận được chữ: ' + q.reason, missing: !!q.missing };
      }
      Object.keys(j.trang).forEach(p => {
        const x = j.trang[p];
        if (!x.a) { db.trang[p] = String(x.t || ''); return; }
        let t = null;
        try { t = fs.readFileSync(path.join(tmp, x.a.replace(/\.png$/, '.txt')), 'utf8'); } catch (e) { /* trang này chưa nhận được */ }
        if (t !== null) db.trang[p] = t;
      });
      return loi;
    } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* dọn sau */ } }
  }
  async function docHet(f, a, b) {
    const db = mo(f);
    let loi = null;
    while (!loi) {
      const m = thieu(db, a, b);
      if (!m.length) break;
      let to = m[0];
      while (to + 1 - m[0] < LUOT && m.includes(to + 1)) to++;
      const n0 = Object.keys(db.trang).length;
      loi = await docMe(f, db, m[0], to);
      if (Object.keys(db.trang).length > n0) luu(f, db);
      else if (!loi && !(db.n && m[0] > db.n)) loi = { reason: 'không lấy được chữ của trang ' + m[0] };
    }
    return loi;
  }
  // → { n: số trang của file, from, to, trang: { số trang: chữ }, loi? } ; loi kèm theo thì phần đọc được vẫn trả
  async function read(f, from, to) {
    const [a, b] = khoang(from, to);
    let loi = null;
    if (thieu(mo(f), a, b).length) {
      const run = hang.then(() => docHet(f, a, b));
      hang = run.catch(() => {});
      loi = await run;
    }
    const db = mo(f), trang = {};
    for (let i = a; i <= (db.n ? Math.min(db.n, b) : b); i++) if (db.trang[i] !== undefined) trang[i] = db.trang[i];
    return Object.assign({ n: db.n, from: a, to: db.n ? Math.min(db.n, b) : b, trang }, loi ? { loi: loi.reason, thieu: !!loi.missing } : {});
  }
  return { read };
}

module.exports = { createReader, khoang, chayPy, chayOcr, PAGES_MAX, PY, PS };
