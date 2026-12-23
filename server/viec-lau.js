/* Việc lâu (AI chấm bài, AI đọc trang sách, máy nghe băng) không giữ kết nối của trình duyệt (23/12/2026).
   Trình duyệt chỉ mở 6 kết nối tới một địa chỉ, tính chung mọi tab. Mỗi bài Nghe, Đọc vừa nộp để lại hai yêu cầu chờ AI vài phút, nên nộp
   ba bài liền là hết sáu: file nghe bài sau không nạp được, bài làm không lưu được, bấm Nộp cũng đứng.
   Trang gửi header "X-Viec-Lau: 1" (js/app.js, hàm api). Quá NHANH_MS chưa xong thì trả 202 { viec: mã }, việc vẫn chạy tiếp, trang hỏi lại
   GET /api/viec/<mã> tới khi có kết quả: đúng mã trạng thái và nội dung mà yêu cầu ban đầu phải nhận. */
'use strict';
const crypto = require('crypto');

const NHANH_MS = 1500;
const GIU_MS = 30 * 60000;      // xong mà chưa ai lấy (máy vừa ngủ, tab bị trình duyệt cho nghỉ)
const GIU_THEM_MS = 2 * 60000;  // đã lấy rồi thì giữ thêm chút, lỡ câu trả lời rớt giữa đường
const JSON_HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

// Phản hồi giả đưa cho hàm xử lý: gom lại, chưa gửi đi đâu
function phanHoiGia() {
  const chunks = [];
  let bao;
  const r = {
    statusCode: 200, headers: {}, headersSent: false, writableEnded: false, destroyed: false,
    writeHead(status, head) { if (r.writableEnded) return r; r.statusCode = status; Object.assign(r.headers, head || {}); r.headersSent = true; return r; },
    setHeader(k, v) { r.headers[k] = v; return r; },
    getHeader(k) { return r.headers[k]; },
    write(c) { if (!r.writableEnded) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c))); return true; },
    end(c) { if (r.writableEnded) return r; if (c !== undefined && c !== null) r.write(c); r.writableEnded = true; bao(); return r; },
    body: () => Buffer.concat(chunks),
  };
  r.xong = new Promise(f => { bao = f; });
  return r;
}

class ViecLau {
  constructor(o) {
    const x = o || {};
    this.nhanhMs = x.nhanhMs === undefined ? NHANH_MS : x.nhanhMs;
    this.giuMs = x.giuMs || GIU_MS;
    this.giuThemMs = x.giuThemMs || GIU_THEM_MS;
    this.viec = new Map();   // mã → { g: phản hồi giả, hen: đồng hồ dọn }
  }
  _don(id, ms) {
    const v = this.viec.get(id);
    if (!v) return;
    clearTimeout(v.hen);
    v.hen = setTimeout(() => this.viec.delete(id), ms);
    if (v.hen.unref) v.hen.unref();
  }
  _tra(res, g) { res.writeHead(g.statusCode, g.headers); res.end(g.body()); }
  // chay(res): hàm xử lý yêu cầu, ghi câu trả lời vào res như thường
  async nhan(res, chay) {
    const g = phanHoiGia();
    let hen;
    Promise.resolve().then(() => chay(g)).catch(e => { g.writeHead(500, JSON_HEAD); g.end(JSON.stringify({ error: (e && e.message) || String(e) })); });
    const kip = await Promise.race([g.xong.then(() => true), new Promise(f => { hen = setTimeout(() => f(false), this.nhanhMs); })]);
    clearTimeout(hen);
    if (kip) return this._tra(res, g);
    const id = crypto.randomBytes(12).toString('hex');
    this.viec.set(id, { g, hen: null });
    g.xong.then(() => this._don(id, this.giuMs));
    res.writeHead(202, JSON_HEAD);
    res.end(JSON.stringify({ viec: id }));
  }
  hoi(res, id) {
    const v = this.viec.get(String(id));
    if (!v) {
      res.writeHead(404, JSON_HEAD);
      return res.end(JSON.stringify({ error: 'Trạm học vừa khởi động lại nên việc này bị dừng giữa chừng. Bấm làm lại', code: 'mat_viec' }));
    }
    if (!v.g.writableEnded) { res.writeHead(202, JSON_HEAD); return res.end(JSON.stringify({ viec: id })); }
    this._tra(res, v.g);
    this._don(id, this.giuThemMs);
  }
}

// Cùng một việc (cùng khóa) thì chỉ chạy một lần: đang chạy thì chờ chung, xong thì dùng lại kết quả; hỏng thì bỏ để lần sau chạy lại.
// Dùng cho máy nghe từng đoạn băng: tải lại trang lúc đang chia câu thì đoạn đang nghe không phải nghe lại, máy cũng không chạy hai Whisper cho một đoạn.
// dung(r): kết quả này có đáng giữ không (hàm báo lỗi bằng { ok: false } chứ không ném lỗi)
function dungChung(max, dung) {
  const kho = new Map();
  return (khoa, chay) => {
    let p = kho.get(khoa);
    if (p) kho.delete(khoa);
    else { p = Promise.resolve().then(chay); const bo = () => { if (kho.get(khoa) === p) kho.delete(khoa); }; p.then(r => { if (dung && !dung(r)) bo(); }, bo); }
    kho.set(khoa, p);
    while (kho.size > max) kho.delete(kho.keys().next().value);
    return p;
  };
}

module.exports = { ViecLau, phanHoiGia, dungChung, NHANH_MS };
