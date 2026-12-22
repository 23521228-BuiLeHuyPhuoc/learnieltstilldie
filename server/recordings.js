/* File ghi âm Speaking: kiểm tên file, giải mã base64 và chọn bản cũ để xóa. Hàm thuần, test được bằng Node. */
'use strict';
const path = require('path');

const MAX_FILE_BYTES = 3 * 1024 * 1024;   // 60 giây opus chỉ khoảng 0,3–0,5 MB
const MAX_TOTAL_BYTES = 300 * 1024 * 1024; // vượt mức này thì xóa bản ghi cũ nhất
const MAX_PART = 9;
const WEBM_MAGIC = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]); // đầu file EBML/WebM

// Tên file hợp lệ: <attemptId>-<i>.webm. attemptId chỉ gồm chữ thường và số (uid() của giao diện).
function recordingName(attemptId, i) {
  const id = String(attemptId === undefined || attemptId === null ? '' : attemptId);
  const n = typeof i === 'string' && /^\d+$/.test(i) ? Number(i) : i;
  if (!/^[a-z0-9]{4,40}$/.test(id)) return null;
  if (!Number.isInteger(n) || n < 0 || n > MAX_PART) return null;
  return id + '-' + n + '.webm';
}

// Đường dẫn tuyệt đối của file, hoặc null nếu tên không hợp lệ hay thoát ra khỏi thư mục ghi âm.
function recordingPath(dir, attemptId, i) {
  const name = recordingName(attemptId, i);
  if (!name) return null;
  const base = path.resolve(dir);
  const full = path.resolve(base, name);
  return path.dirname(full) === base ? full : null;
}

// Nhận chuỗi base64 (có thể kèm tiền tố data:audio/webm;...;base64,). Trả { buf } hoặc { error }.
function decodeAudio(data, maxBytes) {
  const max = maxBytes || MAX_FILE_BYTES;
  if (typeof data !== 'string' || !data) return { error: 'Thiếu dữ liệu ghi âm' };
  const m = data.match(/^data:([^,]*?)(;base64)?,/);
  if (m && !m[2]) return { error: 'Dữ liệu phải ở dạng base64' };
  const b64 = m ? data.slice(m[0].length) : data;
  if (b64.length > Math.ceil((max * 4) / 3) + 4) return { error: 'File ghi âm quá lớn (tối đa ' + Math.round(max / 1048576) + ' MB)' };
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) return { error: 'Base64 không hợp lệ' };
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 16) return { error: 'File ghi âm rỗng' };
  if (buf.length > max) return { error: 'File ghi âm quá lớn' };
  if (!buf.subarray(0, 4).equals(WEBM_MAGIC)) return { error: 'Không phải file WebM' };
  return { buf };
}

// files: [{ name, size, mtime }]. Trả danh sách tên cần xóa (cũ nhất trước) để tổng dung lượng <= maxTotal.
function pickToDelete(files, maxTotal) {
  let total = files.reduce((a, f) => a + f.size, 0);
  const out = [];
  for (const f of files.slice().sort((a, b) => a.mtime - b.mtime)) {
    if (total <= maxTotal) break;
    out.push(f.name); total -= f.size;
  }
  return out;
}

module.exports = { MAX_FILE_BYTES, MAX_TOTAL_BYTES, recordingName, recordingPath, decodeAudio, pickToDelete };
