/* Số phiên bản dữ liệu (state.json, vocab.json) để chặn tab cũ ghi đè dữ liệu mới, nay sống qua lần khởi động lại server.
   Trước đây số này là Date.now() lúc server bật: mỗi lần khởi động lại (cập nhật app, bấm Áp dụng ở "Sửa app", start.bat),
   tab đang mở bị coi là cũ, lần lưu sau bị từ chối và người học mất phần chưa lưu (ngày 29/11 mất một bài Speaking).
   Giờ số phiên bản được ghi kèm thời điểm sửa file (mtime) vào revs.json. Lúc khởi động, file dữ liệu không bị sửa từ bên ngoài
   (mtime khớp) thì dùng lại số cũ; khác (ai đó sửa hoặc khôi phục file) thì cấp số mới để tab cũ không ghi đè lên dữ liệu mới.
   Hàm thuần, test trong tests/revs.test.js. */
'use strict';

const KEYS = ['state', 'vocab'];

// saved: nội dung revs.json ({ state: { rev, mtime }, vocab: {...} }) hoặc null; mtimes: { state: mtimeMs | null, vocab: ... }
function loadRevs(saved, mtimes, now) {
  const out = {};
  KEYS.forEach(k => {
    const s = saved && saved[k];
    const m = mtimes && mtimes[k];
    const ok = s && Number.isFinite(Number(s.rev)) && m !== null && m !== undefined && Number(s.mtime) === Number(m);
    out[k] = ok ? Number(s.rev) : Number(now) || Date.now();
  });
  return out;
}

// Nội dung ghi ra revs.json sau mỗi lần lưu
function snapshot(revs, mtimes) {
  const out = {};
  KEYS.forEach(k => { out[k] = { rev: revs[k], mtime: mtimes && mtimes[k] !== undefined ? mtimes[k] : null }; });
  return out;
}

module.exports = { loadRevs, snapshot, KEYS };
