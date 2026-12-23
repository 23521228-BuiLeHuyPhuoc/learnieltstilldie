/* Thư viện đề Cambridge cục bộ (data/user/ielts/ hoặc thư mục người học chỉ định trong Cài đặt).
   Chỉ đọc file PDF và audio hợp lệ trong thư mục gốc (không đưa sách vào git, không vượt ra ngoài root kể cả qua symlink).
   Hỗ trợ phân tích HTTP Range để tua audio và mở PDF mượt trên trình duyệt. */
'use strict';

const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const Core = require('../js/core.js');

const ALLOWED_EXT_MIME = {
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};
const PDF_EXTS = new Set(['.pdf']);
const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.flac']);
const MAX_DEPTH = 4;
// 18/12/2026: thư mục thật đã vượt 600 file (12 quyển Cambridge, đề mẫu C1, podcast) nên quét bị cắt mất thư mục cuối
const MAX_FILES = 5000;
// Ghi chú nguồn đặt ở gốc thư mục sách (trang đáp án từng Test, số Test trong bản in…), đọc tối đa 32 KB
const NOTE_FILE = /^(nguon|ngu[oồ]n)[^/\\]*\.(txt|md)$/i;
const NOTE_MAX = 32 * 1024;
// Đợt 7: "de.json" ở gốc một thư mục sách khai đề của sách ngoài bộ Cambridge đánh số (Official Guide, Trainer…)
// 23/12/2026: bộ nhiều đề thì tách thành "de-nghe.json", "de-doc.json"…, web gộp lại (Core.ieltsMergeManifests)
const MANIFEST_FILE = /^de(-[a-z0-9-]{1,30})?\.json$/i;
const MANIFEST_MAX = 256 * 1024;
const SKIP_DIRS = new Set(['.git', 'node_modules', '.claude', '__macosx']);

function naturalCompare(a, b) {
  return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
}

function isInsideRoot(realRoot, realTarget) {
  const norm = p => (process.platform === 'win32' ? p.toLowerCase() : p);
  const r = norm(realRoot);
  const t = norm(realTarget);
  if (t === r) return false;
  const prefix = r.endsWith(path.sep) ? r : r + path.sep;
  return t.startsWith(prefix);
}

// Kiểm tra đường dẫn tương đối và giải symlink để chặn path traversal (.., đường dẫn tuyệt đối, symlink thoát root).
function safeResolveFile(rootDir, relPath) {
  if (!rootDir || typeof rootDir !== 'string') {
    return { ok: false, status: 400, error: 'Chưa cấu hình thư mục đề Cambridge' };
  }
  const raw = String(relPath || '').replace(/\\/g, '/').trim();
  if (!raw || raw.includes('\0') || raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
    return { ok: false, status: 400, error: 'Đường dẫn file không hợp lệ' };
  }
  const segs = raw.split('/').filter(Boolean);
  if (!segs.length || segs.some(s => s === '.' || s === '..')) {
    return { ok: false, status: 400, error: 'Đường dẫn không được chứa ..' };
  }
  const ext = path.extname(segs[segs.length - 1]).toLowerCase();
  const mime = ALLOWED_EXT_MIME[ext];
  if (!mime) {
    return { ok: false, status: 403, error: 'Chỉ cho phép mở file PDF và audio (.pdf, .mp3, .m4a, .wav, .ogg, .aac, .flac)' };
  }
  let realRoot;
  try {
    realRoot = fs.realpathSync(rootDir);
    if (!fs.statSync(realRoot).isDirectory()) return { ok: false, status: 404, error: 'Thư mục đề Cambridge không tồn tại' };
  } catch (e) {
    return { ok: false, status: 404, error: 'Thư mục đề Cambridge không tồn tại' };
  }
  const candidate = path.join(realRoot, ...segs);
  let realFile;
  try {
    realFile = fs.realpathSync(candidate);
  } catch (e) {
    return { ok: false, status: 404, error: 'Không tìm thấy file trong thư mục đề' };
  }
  if (!isInsideRoot(realRoot, realFile)) {
    return { ok: false, status: 403, error: 'File nằm ngoài thư mục đề Cambridge' };
  }
  let st;
  try { st = fs.statSync(realFile); } catch (e) { return { ok: false, status: 404, error: 'Không đọc được file' }; }
  if (!st.isFile()) return { ok: false, status: 404, error: 'Đường dẫn không phải file' };
  return { ok: true, file: realFile, rel: segs.join('/'), ext, mime, size: st.size };
}

// Phân tích header HTTP Range (chỉ một dải bytes=start-end / bytes=start- / bytes=-suffix).
function parseRangeHeader(header, fileSize) {
  const size = Number(fileSize);
  if (!header || typeof header !== 'string') return null;
  const s = header.trim();
  if (!/^bytes=/i.test(s)) return null;
  const spec = s.slice(6).trim();
  if (!spec || spec.includes(',')) return null; // nhiều dải: phục vụ nguyên file 200 cho đơn giản và ổn định
  if (!Number.isFinite(size) || size <= 0) return { invalid: true };
  const m = spec.match(/^(\d*)-(\d*)$/);
  if (!m || (m[1] === '' && m[2] === '')) return { invalid: true };
  let start, end;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true };
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(size - 1, Number(m[2]));
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= size || end < start) {
    return { invalid: true };
  }
  return { start, end };
}

// Đợt 7: file giống nhau từng byte (cùng bài mẫu đăng ở cả Cambridge English lẫn IDP) mang cùng "fp", để web chỉ đưa một lần.
// Chỉ băm các file trùng kích thước, nhớ theo đường dẫn + kích thước + giờ sửa nên lần quét sau không đọc lại.
// 23/12/2026: file lớn chỉ đọc đầu, giữa, cuối. Trước đây đọc trọn 442 MB file trùng cỡ, lần quét đầu sau khi bật máy chủ mất hơn 20 giây.
const FP_CACHE = new Map();
const FP_FULL_MAX = 1048576;
const FP_MAU = 131072;
function fileFingerprint(full, size, mtime) {
  const k = full + '|' + size + '|' + mtime;
  if (FP_CACHE.has(k)) return FP_CACHE.get(k);
  let fp = '';
  try {
    const h = crypto.createHash('sha1');
    if (size <= FP_FULL_MAX) h.update(fs.readFileSync(full));
    else {
      const fd = fs.openSync(full, 'r');
      try {
        const buf = Buffer.alloc(FP_MAU);
        [0, Math.floor((size - FP_MAU) / 2), size - FP_MAU].forEach(at => { fs.readSync(fd, buf, 0, FP_MAU, at); h.update(buf); });
      } finally { fs.closeSync(fd); }
      h.update(String(size));
    }
    fp = h.digest('hex').slice(0, 16);
  } catch (e) { fp = ''; }
  if (FP_CACHE.size > 5000) FP_CACHE.clear();
  FP_CACHE.set(k, fp);
  return fp;
}
function markDuplicates(fileStat) {
  const bySize = new Map();
  fileStat.forEach((st, item) => {
    if (!(item.size > 0)) return;
    const list = bySize.get(item.size) || [];
    list.push(item);
    bySize.set(item.size, list);
  });
  bySize.forEach(list => {
    if (list.length < 2) return;
    const fps = list.map(item => { const st = fileStat.get(item); return fileFingerprint(st.full, item.size, st.mtime); });
    list.forEach((item, i) => { if (fps[i] && fps.filter(x => x === fps[i]).length > 1) item.fp = fps[i]; });
  });
}

// Đáp án, dạng câu, lời đề Viết/Nói và khung hình Task 1 khai sẵn trong các de.json (Core.ieltsManifestReads). Chỉ đọc <thư mục sách>/de*.json, nhớ theo giờ sửa
// file để khỏi quét cả thư mục sách mỗi lần web hỏi. File hỏng thì bỏ qua (lần quét thư viện đã báo lỗi file đó).
const READS_CACHE = { sig: '', data: null };
function manifestReads(rootDir) {
  const none = { key: {}, types: {}, ws: {}, figs: { w1: {} } };
  let dirs;
  try { dirs = fs.readdirSync(rootDir, { withFileTypes: true }); } catch (e) { return none; }
  const files = [];
  dirs.forEach(d => {
    if (d.name.startsWith('.') || SKIP_DIRS.has(d.name.toLowerCase())) return;
    let names = [];
    try { names = fs.readdirSync(path.join(rootDir, d.name)).filter(n => MANIFEST_FILE.test(n)).sort(); } catch (e) { return; }   // file lẻ ở gốc, thư mục không đọc được
    names.forEach(n => {
      const full = path.join(rootDir, d.name, n);
      try { const st = fs.statSync(full); if (st.isFile() && st.size <= MANIFEST_MAX) files.push({ full, sig: full + '|' + st.size + '|' + st.mtimeMs }); } catch (e) { /* vừa bị xóa */ }
    });
  });
  const sig = files.map(f => f.sig).join('\n');
  if (READS_CACHE.data && READS_CACHE.sig === sig) return READS_CACHE.data;
  const list = files.map(f => { try { return JSON.parse(fs.readFileSync(f.full, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } });
  READS_CACHE.sig = sig;
  READS_CACHE.data = Core.ieltsManifestReads(list);
  return READS_CACHE.data;
}

// Quét thư mục đề Cambridge thành danh sách sách (mỗi thư mục con cấp 1 là 1 cuốn; file đặt ở gốc vào "Thư mục gốc").
function scanLibrary(rootDir) {
  const dir = String(rootDir || '').trim();
  if (!dir) return { dir: '', exists: false, books: [] };
  let realRoot;
  try {
    realRoot = fs.realpathSync(dir);
    if (!fs.statSync(realRoot).isDirectory()) return { dir, exists: false, books: [] };
  } catch (e) {
    return { dir, exists: false, books: [] };
  }

  const bookMap = new Map();
  const fileStat = new Map();
  let totalFiles = 0;
  const getBook = name => {
    let b = bookMap.get(name);
    if (!b) {
      b = { id: Core.ieltsTestId('reading', name).replace(/^reading:/, ''), name, pdfs: [], audios: [] };
      bookMap.set(name, b);
    }
    return b;
  };

  function walk(curDir, relSegs, depth) {
    if (depth > MAX_DEPTH || totalFiles >= MAX_FILES) return;
    let entries;
    try { entries = fs.readdirSync(curDir, { withFileTypes: true }); } catch (e) { return; }
    entries.forEach(ent => {
      if (totalFiles >= MAX_FILES) return;
      const name = ent.name;
      if (!name || name.startsWith('.') || SKIP_DIRS.has(name.toLowerCase())) return;
      const full = path.join(curDir, name);
      // curDir đã là đường dẫn thật, nên chỉ liên kết (symlink, junction) mới phải tra lại; tra hết 2.000 file mất hơn 2 giây
      let real = full;
      if (ent.isSymbolicLink()) {
        try { real = fs.realpathSync(full); } catch (e) { return; }
        if (!isInsideRoot(realRoot, real)) return;
      }
      let st;
      try { st = fs.statSync(real); } catch (e) { return; }
      const nextSegs = relSegs.concat([name]);
      if (st.isDirectory()) {
        walk(real, nextSegs, depth + 1);
      } else if (st.isFile()) {
        const ext = path.extname(name).toLowerCase();
        if (nextSegs.length === 2 && MANIFEST_FILE.test(name)) {
          const book = getBook(nextSegs[0]);
          try {
            if (st.size > MANIFEST_MAX) throw new Error('file quá lớn');
            (book._mans = book._mans || []).push({ file: name, data: JSON.parse(fs.readFileSync(real, 'utf8').replace(/^\uFEFF/, '')) });
          } catch (e) { book.manifestError = (book.manifestError ? book.manifestError + '; ' : '') + 'Không đọc được ' + nextSegs.join('/') + ': ' + String(e.message || e).slice(0, 120); }
          return;
        }
        if (nextSegs.length === 2 && NOTE_FILE.test(name)) {
          try {
            const buf = fs.readFileSync(real);
            getBook(nextSegs[0]).note = buf.slice(0, NOTE_MAX).toString('utf8').replace(/^\uFEFF/, '');
          } catch (e) { /* bỏ qua ghi chú không đọc được */ }
          return;
        }
        if (!ALLOWED_EXT_MIME[ext]) return;
        totalFiles++;
        const bookName = nextSegs.length > 1 ? nextSegs[0] : 'Thư mục gốc';
        const book = getBook(bookName);
        const item = { rel: nextSegs.join('/'), name, size: st.size };
        fileStat.set(item, { full: real, mtime: st.mtimeMs });
        if (PDF_EXTS.has(ext)) book.pdfs.push(item);
        else if (AUDIO_EXTS.has(ext)) book.audios.push(item);
      }
    });
  }

  walk(realRoot, [], 0);
  markDuplicates(fileStat);
  const books = Array.from(bookMap.values())
    .sort((a, b) => (a.name === 'Thư mục gốc' ? 1 : b.name === 'Thư mục gốc' ? -1 : naturalCompare(a.name, b.name)))
    .map(b => {
      b.pdfs.sort((x, y) => naturalCompare(x.rel, y.rel));
      b.audios.sort((x, y) => naturalCompare(x.rel, y.rel));
      if (b._mans) { b.manifest = Core.ieltsMergeManifests(b._mans.sort((x, y) => naturalCompare(x.file, y.file))); delete b._mans; }
      return b;
    });
  return { dir: realRoot, exists: true, books };
}

// Bản cho máy chủ web: quét ở luồng riêng, vì quét hàng nghìn file bằng lệnh đồng bộ thì mọi yêu cầu khác phải đứng chờ (máy đang bận đĩa: hơn 10 giây).
// Hai trang hỏi cùng lúc thì chung một lượt quét. Dấu vân tay đã tính đưa sang luồng sau để khỏi đọc lại file. Không mở được luồng thì quét thẳng.
const DANG_QUET = new Map();
function scanLibraryAsync(rootDir) {
  const k = String(rootDir || '');
  if (DANG_QUET.has(k)) return DANG_QUET.get(k);
  const p = new Promise((ok, loi) => {
    const w = new Worker(__filename, { workerData: { quetThuVien: k, fp: Array.from(FP_CACHE) } });
    w.once('message', m => { if (m.loi) return loi(new Error(m.loi)); m.fp.forEach(([a, b]) => FP_CACHE.set(a, b)); ok(m.kq); });
    w.once('error', loi);
    w.once('exit', () => loi(new Error('luồng quét dừng giữa chừng')));   // đã có kết quả thì lời báo này không còn tác dụng
  }).catch(() => scanLibrary(rootDir)).finally(() => DANG_QUET.delete(k));
  DANG_QUET.set(k, p);
  return p;
}
if (!isMainThread && workerData && typeof workerData.quetThuVien === 'string') {
  workerData.fp.forEach(([a, b]) => FP_CACHE.set(a, b));
  try { const kq = scanLibrary(workerData.quetThuVien); parentPort.postMessage({ kq, fp: Array.from(FP_CACHE) }); } catch (e) { parentPort.postMessage({ loi: String((e && e.message) || e) }); }
}

module.exports = {
  MANIFEST_FILE,
  ALLOWED_EXT_MIME,
  PDF_EXTS,
  AUDIO_EXTS,
  naturalCompare,
  safeResolveFile,
  parseRangeHeader,
  scanLibrary,
  scanLibraryAsync,
  manifestReads,
  guessTestAudio: Core.ieltsGuessAudio,
};
