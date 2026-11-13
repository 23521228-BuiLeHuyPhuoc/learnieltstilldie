/* "Dự án của bạn": đọc vài file code của người dùng để AI hỏi phỏng vấn. Chỉ đọc trong thư mục dự án,
   chỉ những file trong danh sách đã cài đặt, không đọc file bí mật, che các chuỗi trông như khóa bí mật. */
'use strict';
const fs = require('fs');
const path = require('path');

const MAX_FILES = 12;
const MAX_FILE_BYTES = 400 * 1024;
const CHUNK_CHARS = 9000; // agy nhận prompt qua dòng lệnh (Windows giới hạn ~32k ký tự) nên mỗi câu hỏi chỉ kèm một đoạn
const TEXT_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|kt|kts|java|swift|py|css|html|ya?ml|txt|gradle|xml)$/i;
// Đường dẫn bị cấm dù có đuôi hợp lệ. Áp dụng cho cả đường dẫn và tên file.
const BLOCK_PATH = [/(^|\/)\.git(\/|$)/i, /(^|\/)node_modules(\/|$)/i, /(^|\/)\.expo(\/|$)/i];
const BLOCK_NAME = [/^\.env/i, /^\.npmrc$/i, /secret/i, /credential/i, /^id_(rsa|ed25519|ecdsa|dsa)/i, /service[-_]?account/i,
  /^google-services\.json$/i, /^GoogleService-Info\.plist$/i, /\.(pem|key|p12|pfx|keystore|jks|crt|cer)$/i];

const normRel = s => String(s || '').trim().replace(/\\/g, '/').replace(/^\.\/+/, '');

// "a.ts\nb.ts, c.ts" -> ['a.ts','b.ts','c.ts'] (bỏ trùng, tối đa MAX_FILES)
function parseFileList(s) {
  const out = [];
  String(s || '').split(/[\r\n,]+/).map(normRel).filter(Boolean).forEach(p => { if (!out.includes(p)) out.push(p); });
  return out.slice(0, MAX_FILES);
}

// Trả lý do bị từ chối (tiếng Việt) hoặc null nếu đường dẫn tương đối này được phép đọc.
function checkRel(rel) {
  const r = normRel(rel);
  if (!r) return 'Đường dẫn trống';
  if (/^([a-z]:|\/)/i.test(r)) return 'Phải là đường dẫn tương đối trong thư mục dự án';
  if (r.split('/').includes('..')) return 'Không được đi ra ngoài thư mục dự án';
  if (BLOCK_PATH.some(re => re.test(r))) return 'Thư mục này không được đọc';
  if (BLOCK_NAME.some(re => re.test(path.posix.basename(r)))) return 'File có thể chứa bí mật nên không đọc';
  if (!TEXT_EXT.test(r)) return 'Chỉ đọc file code hoặc văn bản';
  return null;
}

// Đường dẫn tuyệt đối nằm trong root, hoặc null.
function resolveInside(root, rel) {
  if (!root) return null;
  const base = path.resolve(root);
  const full = path.resolve(base, normRel(rel));
  const r = path.relative(base, full);
  if (!r || r.startsWith('..') || path.isAbsolute(r)) return null;
  return full;
}

// Đọc file một cách an toàn: kiểm tên, nằm trong root (cả sau khi giải symlink), kích thước. Trả { text, bytes } hoặc { error }.
function safeRead(root, rel, maxBytes) {
  const why = checkRel(rel);
  if (why) return { error: why };
  const full = resolveInside(root, rel);
  if (!full) return { error: 'Không được đi ra ngoài thư mục dự án' };
  let st, real, realRoot;
  try { realRoot = fs.realpathSync(root); real = fs.realpathSync(full); st = fs.statSync(real); }
  catch (e) { return { error: 'Không tìm thấy file' }; }
  const r = path.relative(realRoot, real);
  if (!r || r.startsWith('..') || path.isAbsolute(r)) return { error: 'File trỏ ra ngoài thư mục dự án' };
  if (!st.isFile()) return { error: 'Không phải file' };
  if (st.size > (maxBytes || MAX_FILE_BYTES)) return { error: 'File quá lớn (' + Math.round(st.size / 1024) + ' KB)' };
  const buf = fs.readFileSync(real);
  if (buf.includes(0)) return { error: 'File nhị phân' };
  return { text: buf.toString('utf8').replace(/\r\n/g, '\n'), bytes: st.size };
}

// Cắt văn bản theo dòng thành các đoạn <= size ký tự. Trả [{ text, start, end }] (số dòng bắt đầu từ 1).
function chunkText(text, size) {
  const lim = size || CHUNK_CHARS;
  const lines = String(text || '').split('\n');
  const out = [];
  let cur = [], len = 0, start = 1;
  const flush = end => { if (cur.length) out.push({ text: cur.join('\n'), start, end }); cur = []; len = 0; start = end + 1; };
  lines.forEach((l, i) => {
    const line = l.length > lim ? l.slice(0, lim - 20) + ' …(cắt bớt)' : l;
    if (len + line.length + 1 > lim && cur.length) flush(i);
    cur.push(line); len += line.length + 1;
  });
  flush(lines.length);
  return out.length ? out : [{ text: '', start: 1, end: 1 }];
}

// Che những giá trị trông như bí mật trước khi gửi cho AI.
function redactSecrets(text) {
  return String(text || '')
    .replace(/((?:api[_-]?key|secret|passw(?:or)?d|token|private[_-]?key|client[_-]?secret|auth[_-]?key)\w*["']?\s*[:=]\s*)(["'`])([^"'`\n]{6,})\2/gi, '$1$2***$2')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s:@/'"`]+:[^\s@/'"`]+@/gi, '$1***:***@')
    .replace(/\b(sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,}|xox[abp]-[A-Za-z0-9-]{10,})/g, '***');
}

module.exports = { MAX_FILES, MAX_FILE_BYTES, CHUNK_CHARS, normRel, parseFileList, checkRel, resolveInside, safeRead, chunkText, redactSecrets };
