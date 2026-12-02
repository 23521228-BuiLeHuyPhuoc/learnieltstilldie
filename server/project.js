/* "Dự án của bạn": đọc vài file code của người dùng để AI hỏi phỏng vấn. Chỉ đọc trong thư mục dự án,
   chỉ những file trong danh sách đã cài đặt, không đọc file bí mật, che các chuỗi trông như khóa bí mật. */
'use strict';
const fs = require('fs');
const path = require('path');

const DEFAULT_LEGACY_PROJECT_DIR = 'E:\\baitap\\xom-lay';
const DEFAULT_LEGACY_PROJECT_FILES = [
  'server/src/room.ts',
  'server/src/roomManager.ts',
  'server/src/games/engine.ts',
  'server/src/games/wordchain.ts',
  'app/src/useGame.ts',
  'app/src/screens/WordChainScreen.tsx',
].join('\n');

const DEFAULT_PROJECT_DIRS = [
  { id: 'travel-booking', name: 'Travel Booking', dir: 'E:\\baitap\\backendnodejs\\project1' },
  { id: 'copypro', name: 'CopyPro AI Copywriting', dir: 'E:\\THUCTAP\\NT114.Q21-Web-Copy-Writing' },
  { id: 'xom-lay', name: 'Xóm Lầy', dir: DEFAULT_LEGACY_PROJECT_DIR },
];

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

// Thư mục bỏ qua khi quét tự động file chính cho Mentor dự án.
const SCAN_SKIP_DIRS = new Set([
  '.git', 'node_modules', '.expo', '.gradle', 'build', 'dist', 'out',
  '.idea', '.kotlin', '.cxx', 'pods', '.next', 'coverage', 'target', '__pycache__', '.venv', 'venv',
]);

function filePriority(rel) {
  const low = rel.toLowerCase();
  const base = path.posix.basename(low);
  if (base === 'readme.md') return 1;
  if (base === 'package.json' || base === 'app.json' || base === 'app.config.ts' || base === 'app.config.js') return 2;
  if (base === 'build.gradle.kts' || base === 'build.gradle' || base === 'settings.gradle.kts' || base === 'libs.versions.toml') return 3;
  if (base === 'androidmanifest.xml') return 4;
  if (/(^|\/)(app|src)\//.test(low) && /\.(kt|kts|ts|tsx|js|jsx)$/i.test(low)) return 5;
  if (/\.(kt|kts|ts|tsx|js|jsx)$/i.test(low)) return 6;
  return 8;
}

// Quét tối đa maxTree file hợp lệ trong thư mục dự án (dùng checkRel để luôn chặn file bí mật, symlink thoát root và thư mục build).
function scanProjectFiles(root, opts) {
  const o = opts || {};
  const maxDepth = o.maxDepth || 5;
  const maxTree = o.maxTree || 60;
  const maxPick = Math.min(MAX_FILES, o.maxFiles || MAX_FILES);
  const dir = String(root || '').trim();
  const name = path.basename(dir || '');
  if (!dir) return { exists: false, dir, name, tree: [], files: [], error: 'Chưa chọn thư mục dự án' };
  let realRoot;
  try {
    const st = fs.statSync(dir);
    if (!st.isDirectory()) return { exists: false, dir, name, tree: [], files: [], error: 'Đường dẫn không phải thư mục' };
    realRoot = fs.realpathSync(dir);
  } catch (e) {
    return { exists: false, dir, name, tree: [], files: [], error: 'Không thấy thư mục dự án' };
  }

  const found = [];
  const visitedDirs = new Set([realRoot]);

  function walk(absDir, relPrefix, depth) {
    if (depth > maxDepth || found.length >= maxTree * 3) return;
    let entries;
    try { entries = fs.readdirSync(absDir, { withFileTypes: true }); }
    catch (e) { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (let i = 0; i < entries.length; i++) {
      if (found.length >= maxTree * 3) break;
      const ent = entries[i];
      const low = ent.name.toLowerCase();
      if (SCAN_SKIP_DIRS.has(low)) continue;
      if (ent.name.startsWith('.') && low !== '.gitignore') continue;
      const rel = relPrefix ? relPrefix + '/' + ent.name : ent.name;
      const full = path.join(absDir, ent.name);
      if (ent.isDirectory()) {
        let realSub;
        try { realSub = fs.realpathSync(full); } catch (e) { continue; }
        const r = path.relative(realRoot, realSub);
        if (!r || r.startsWith('..') || path.isAbsolute(r) || visitedDirs.has(realSub)) continue;
        visitedDirs.add(realSub);
        walk(realSub, rel, depth + 1);
      } else if (ent.isFile() || ent.isSymbolicLink()) {
        if (checkRel(rel) !== null) continue;
        found.push(rel);
      }
    }
  }

  walk(realRoot, '', 0);
  found.sort((a, b) => filePriority(a) - filePriority(b) || a.split('/').length - b.split('/').length || a.localeCompare(b));
  return {
    exists: true,
    dir,
    name,
    tree: found.slice(0, maxTree),
    files: found.slice(0, maxPick),
    totalFound: found.length,
  };
}

// Gom danh sách file chính và nội dung đã che bí mật (trong ngân sách ký tự an toàn) cho Mentor dự án.
function buildMentorBundle(root, customFilesStr, opts) {
  const o = opts || {};
  const maxTotalChars = o.maxTotalChars || 11000;
  const perFileChars = o.perFileChars || 2200;
  const scanned = scanProjectFiles(root, o);
  if (!scanned.exists) return Object.assign({}, scanned, { files: [] });

  const custom = parseFileList(customFilesStr);
  const chosen = custom.length ? custom : scanned.files;
  let used = 0;
  const files = chosen.map(rel => {
    const r = safeRead(root, rel);
    if (r.error) return { path: rel, ok: false, error: r.error };
    const clean = redactSecrets(r.text);
    const lines = clean.split('\n').length;
    const remain = Math.max(0, maxTotalChars - used);
    const lim = Math.min(perFileChars, remain);
    const excerpt = lim > 0 ? clean.slice(0, lim) : '';
    const truncated = clean.length > excerpt.length;
    used += excerpt.length;
    return { path: rel, ok: true, bytes: r.bytes, lines, excerpt, truncated };
  });

  return {
    exists: true,
    dir: scanned.dir,
    name: scanned.name,
    auto: !custom.length,
    tree: scanned.tree,
    totalFound: scanned.totalFound,
    files,
  };
}

// ---------------- Đợt U3: Nhiều dự án cho Phỏng vấn theo code ----------------
function stripViDiacritics(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function slugifyProjectId(raw, fallback) {
  const slug = stripViDiacritics(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || String(fallback || 'du-an');
}

// Chuẩn hóa danh sách projectDirs: [{ id, name, dir, (files?) }].
// Tương thích ngược: nếu rawProjectDirs không phải mảng (settings cũ chỉ có projectDir),
// tự sinh 2 dự án mặc định (travel-booking, copypro) cộng mục xom-lay từ legacyProjectDir.
function normalizeProjectDirs(rawProjectDirs, legacyProjectDir, legacyProjectFiles) {
  if (!Array.isArray(rawProjectDirs)) {
    const oldDir = String(legacyProjectDir || '').trim() || DEFAULT_LEGACY_PROJECT_DIR;
    const oldFiles = legacyProjectFiles !== undefined ? String(legacyProjectFiles || '').trim() : '';
    const xom = { id: 'xom-lay', name: 'Xóm Lầy', dir: oldDir };
    if (oldFiles) xom.files = oldFiles;
    return [
      Object.assign({}, DEFAULT_PROJECT_DIRS[0]),
      Object.assign({}, DEFAULT_PROJECT_DIRS[1]),
      xom,
    ];
  }
  const seen = new Set();
  const out = [];
  rawProjectDirs.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const dir = String(raw.dir || '').trim();
    const rawName = String(raw.name || '').trim();
    if (!dir && !rawName) return;
    const name = rawName || path.basename(dir) || ('Dự án ' + (idx + 1));
    const rawId = String(raw.id || '').trim().toLowerCase();
    const baseId = /^[a-z0-9][a-z0-9-]{0,47}$/.test(rawId) ? rawId : slugifyProjectId(rawId || name, 'du-an-' + (idx + 1));
    let id = baseId;
    let n = 2;
    while (seen.has(id)) {
      id = baseId.slice(0, 44) + '-' + n;
      n++;
    }
    seen.add(id);
    const entry = { id, name, dir };
    if (raw.files !== undefined) {
      const fStr = String(raw.files || '').trim();
      if (fStr) entry.files = fStr;
    }
    out.push(entry);
  });
  return out;
}

function findProjectDir(projectDirs, projectId) {
  const list = Array.isArray(projectDirs) ? projectDirs : [];
  const pid = String(projectId || '').trim();
  if (pid) return list.find(p => p && p.id === pid) || null;
  return list[0] || null;
}

// Giải mã cardId của track "Dự án của bạn": hỗ trợ cả định dạng mới project:<projectId>:<file>#<chunk> và cũ project:<file>#<chunk>.
function parseProjectCardId(cardId) {
  const s = String(cardId || '').trim();
  const mNew = /^project:([a-z0-9-]+):(.+)#(\d+)$/.exec(s);
  if (mNew) return { projectId: mNew[1], file: normRel(mNew[2]), chunk: Number(mNew[3]) };
  const mOld = /^project:(.+)#(\d+)$/.exec(s);
  if (mOld) return { projectId: '', file: normRel(mOld[1]), chunk: Number(mOld[2]) };
  return null;
}

const INTERVIEW_CODE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|kt|kts|java|swift|py)$/i;
const INTERVIEW_SKIP_NAME = /^(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|tsconfig.*\.json|next-env\.d\.ts|postcss\.config\.|tailwind\.config\.|eslint|jest\.config\.|vite\.config\.|babel\.config\.)/i;
const INTERVIEW_SKIP_RE = /(\.min\.js|\.d\.ts)$/i;

function interviewFileRank(rel) {
  const low = rel.toLowerCase();
  const base = path.posix.basename(low);
  if (INTERVIEW_SKIP_NAME.test(base) || INTERVIEW_SKIP_RE.test(low)) return 99;
  const isCode = INTERVIEW_CODE_EXT.test(low);
  const isTest = /(^|\/)(__tests__|tests?|spec)(\/|$)|\.(test|spec)\.[a-z0-9]+$/i.test(low);
  if (isCode && !isTest) {
    if (/(^|\/)(controllers?|services?|routes?|middlewares?|models?|api|src|app|hooks|screens|components|pages|lib|utils)\//.test(low)) return 1;
    if (/^(index|server|app|main)\.(ts|tsx|js|jsx|mjs|cjs|kt|py)$/i.test(base)) return 1;
    return 2;
  }
  if (isCode && isTest) return 5;
  if (base === 'package.json') return 6;
  if (base === 'readme.md') return 7;
  return 8;
}

// Chọn tối đa MAX_FILES file mã nguồn tiêu biểu cho buổi phỏng vấn khi dự án không ghim danh sách file cố định.
function pickInterviewFiles(tree, maxFiles) {
  const lim = Math.min(MAX_FILES, maxFiles || MAX_FILES);
  const list = Array.isArray(tree) ? tree.filter(Boolean) : [];
  const ranked = list
    .map(rel => ({ rel, rank: interviewFileRank(rel), depth: rel.split('/').length }))
    .filter(x => x.rank < 99)
    .sort((a, b) => a.rank - b.rank || a.depth - b.depth || a.rel.localeCompare(b.rel));
  const codeOnly = ranked.filter(x => x.rank <= 5);
  const pool = codeOnly.length ? codeOnly : ranked;
  const picked = [];
  const perDir = new Map();
  const overflow = [];
  pool.forEach(x => {
    const segs = x.rel.split('/');
    const dirKey = segs.length > 1 ? segs.slice(0, Math.min(2, segs.length - 1)).join('/') : '.';
    const cnt = perDir.get(dirKey) || 0;
    if (cnt < 3 && picked.length < lim) {
      picked.push(x.rel);
      perDir.set(dirKey, cnt + 1);
    } else {
      overflow.push(x.rel);
    }
  });
  for (let i = 0; i < overflow.length && picked.length < lim; i++) picked.push(overflow[i]);
  return picked.slice(0, lim);
}

// Kiểm tra một dự án trong projectDirs: thư mục tồn tại hay không và danh sách file có thể đọc an toàn.
function inspectProject(project) {
  const id = String((project && project.id) || '').trim();
  const dir = String((project && project.dir) || '').trim();
  const name = String((project && project.name) || '').trim() || path.basename(dir || '');
  const custom = parseFileList(project && project.files);
  const auto = !custom.length;
  if (!dir) {
    return { projectId: id, id, dir: '', name, exists: false, auto, files: [], error: 'Chưa nhập đường dẫn thư mục dự án' };
  }
  let exists = false;
  try { exists = fs.statSync(dir).isDirectory(); } catch (e) { /* không thấy thư mục */ }
  if (!exists) {
    const files = custom.map(p => ({ path: p, ok: false, error: 'Không thấy thư mục dự án' }));
    return { projectId: id, id, dir, name, exists: false, auto, files, error: 'Không thấy thư mục dự án' };
  }
  let relList = custom;
  let totalFound = custom.length;
  if (auto) {
    const scanned = scanProjectFiles(dir, { maxDepth: 5, maxTree: 120, maxFiles: MAX_FILES });
    relList = pickInterviewFiles(scanned.tree, MAX_FILES);
    totalFound = scanned.totalFound || relList.length;
  }
  const files = relList.map(p => {
    const r = safeRead(dir, p);
    if (r.error) return { path: p, ok: false, error: r.error };
    const chunks = chunkText(r.text, CHUNK_CHARS);
    return { path: p, ok: true, bytes: r.bytes, lines: r.text.split('\n').length, chunks: chunks.map(c => ({ start: c.start, end: c.end })) };
  });
  return { projectId: id, id, dir, name, exists: true, auto, totalFound, files };
}

// Đọc một đoạn code đã che bí mật từ đúng thư mục dự án qua safeRead.
function readProjectExcerpt(project, file, chunk) {
  if (!project || !String(project.dir || '').trim()) throw new Error('Chưa cấu hình thư mục cho dự án này');
  const rel = normRel(file);
  const why = checkRel(rel);
  if (why) throw new Error(why);
  const custom = parseFileList(project.files);
  if (custom.length && !custom.includes(rel)) {
    throw new Error('File "' + rel + '" không có trong danh sách file của dự án "' + (project.name || project.id || '') + '"');
  }
  const r = safeRead(project.dir, rel);
  if (r.error) throw new Error(rel + ': ' + r.error);
  const chunks = chunkText(redactSecrets(r.text), CHUNK_CHARS);
  const i = Math.max(0, Math.min(chunks.length - 1, Number(chunk) || 0));
  return {
    projectId: String(project.id || ''),
    projectName: String(project.name || path.basename(project.dir || '')),
    file: rel,
    index: i,
    total: chunks.length,
    start: chunks[i].start,
    end: chunks[i].end,
    totalLines: r.text.split('\n').length,
    text: chunks[i].text,
  };
}

function readProjectReadme(project) {
  if (!project || !String(project.dir || '').trim()) return '';
  const r = safeRead(project.dir, 'README.md');
  return r.error ? '' : redactSecrets(r.text).slice(0, 1500);
}

module.exports = {
  DEFAULT_LEGACY_PROJECT_DIR, DEFAULT_LEGACY_PROJECT_FILES, DEFAULT_PROJECT_DIRS,
  MAX_FILES, MAX_FILE_BYTES, CHUNK_CHARS, SCAN_SKIP_DIRS,
  normRel, parseFileList, checkRel, resolveInside, safeRead, chunkText, redactSecrets,
  scanProjectFiles, buildMentorBundle,
  slugifyProjectId, normalizeProjectDirs, findProjectDir, parseProjectCardId,
  pickInterviewFiles, inspectProject, readProjectExcerpt, readProjectReadme,
};
