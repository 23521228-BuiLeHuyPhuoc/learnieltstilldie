/* Trạm học: server nhỏ chạy trên máy. Phục vụ file tĩnh, lưu dữ liệu cá nhân vào data/user/, gọi AI qua agy.
   Chạy: node server/server.js [--open] [--port 8777] */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile, exec } = require('child_process');
const Core = require('../js/core.js');
const { AiQueue } = require('./ai.js');
const { BUFFER, TASKS } = require('./prompts.js');
const Rec = require('./recordings.js');
const Proj = require('./project.js');

const ROOT = path.join(__dirname, '..');
const USER = process.env.TRAM_USER_DIR || path.join(ROOT, 'data', 'user');
const argv = process.argv.slice(2);
const PORT = Number((argv[argv.indexOf('--port') + 1]) || process.env.PORT || 8777) || 8777;

// ---------------- Lưu file JSON ----------------
fs.mkdirSync(USER, { recursive: true });
function readJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(USER, name), 'utf8')); } catch (e) { return fallback; }
}
function writeJson(name, data) {
  const f = path.join(USER, name);
  const tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, f);
}

// ---------------- Cài đặt ----------------
const DEFAULT_SETTINGS = {
  agyPath: path.join(os.homedir(), '.gemini', 'bin', 'agy.exe'),
  modelFast: 'gemini-4-hydrogen-low',
  modelStrong: 'gemini-4-neon-medium',
  toeicDate: '2026-12-25',
  thesisDate: '2026-12-31',
  thesisTargetHours: 40,
  // "Dự án của bạn" trong Phòng phỏng vấn: thư mục dự án và các file AI được đọc (mỗi dòng một đường dẫn tương đối)
  projectDir: 'E:\\baitap\\xom-lay',
  projectFiles: ['server/src/room.ts', 'server/src/roomManager.ts', 'server/src/games/engine.ts', 'server/src/games/wordchain.ts', 'app/src/useGame.ts', 'app/src/screens/WordChainScreen.tsx'].join('\n'),
};
let settings = Object.assign({}, DEFAULT_SETTINGS, readJson('settings.json', {}));
const getSettings = () => settings;

// ---------------- Từ vựng: nhập từ sheet lần đầu ----------------
function loadVocab() {
  let v = readJson('vocab.json', null);
  if (v) return v;
  const words = readJson(path.join('import', 'sheet-words.json'), null);
  const levels = readJson(path.join('import', 'sheet-levels.json'), []);
  v = words ? Core.importSheet(words, levels, Core.dayKey()) : [];
  writeJson('vocab.json', v);
  console.log('Đã nhập ' + v.length + ' từ từ sheet.');
  return v;
}
let vocab = loadVocab();

// ---------------- AI + kho soạn sẵn ----------------
const ai = new AiQueue({ getSettings, cwd: path.join(USER, 'agy-cwd') });
let buffer = readJson('buffer.json', { items: {}, recent: {} });
buffer.items = buffer.items || {}; buffer.recent = buffer.recent || {};
const saveBuffer = () => writeJson('buffer.json', buffer);
let uidN = 0;
const uid = () => Date.now().toString(36) + (uidN++).toString(36);

function bufferInput(kind) {
  const spec = BUFFER[kind];
  if (kind === 'vocab_quiz') {
    const inBuf = new Set((buffer.items.vocab_quiz || []).map(it => it.wordId));
    const words = Core.pickWords(vocab.filter(w => !inBuf.has(w.id)), Core.dayKey(), spec.batch);
    return { words };
  }
  return { n: spec.batch, avoid: buffer.recent[kind] || [] };
}

// Mỗi loại chỉ có một lượt soạn đang chạy. Trước đây take?wait=1 khi kho rỗng xếp cả lượt soạn nền (refill)
// lẫn lượt soạn gấp, hai lượt cùng danh sách "tránh chủ đề" nên AI ra đề trùng nhau.
const inflight = {};
const itemKey = (kind, it) => (kind === 'vocab_quiz' ? it.wordId : String(it.topic || '').toLowerCase().trim());
// Lúc nạp kho từ file: bỏ mục trùng do lỗi soạn đôi trước đây.
Object.keys(buffer.items).forEach(kind => {
  const seen = new Set();
  buffer.items[kind] = (buffer.items[kind] || []).filter(it => { const key = it && itemKey(kind, it); if (!it || (key && seen.has(key))) return false; seen.add(key); return true; });
});
function produce(kind, priority) {
  if (inflight[kind]) { if (priority === 'high') ai.promote(kind); return inflight[kind]; }
  const spec = BUFFER[kind];
  const input = bufferInput(kind);
  if (kind === 'vocab_quiz' && !input.words.length) return Promise.resolve([]);
  const p = ai.enqueue({ kind, tier: 'fast', priority, prompt: spec.prompt(input), validate: out => spec.validate(out, input) })
    .then(got => {
      const seen = new Set((buffer.items[kind] || []).map(it => itemKey(kind, it)));
      const items = got.filter(it => { const key = itemKey(kind, it); if (key && seen.has(key)) return false; seen.add(key); return true; });
      items.forEach(it => { it.id = uid(); it.made = Date.now(); });
      buffer.items[kind] = (buffer.items[kind] || []).concat(items);
      const topics = items.map(it => it.topic).filter(Boolean);
      if (topics.length) buffer.recent[kind] = (buffer.recent[kind] || []).concat(topics).slice(-40);
      saveBuffer();
      return items;
    })
    .finally(() => { delete inflight[kind]; });
  inflight[kind] = p;
  return p;
}

function refill(kind) {
  const spec = BUFFER[kind];
  if (!spec || ai.state === 'het_luot' || ai.state === 'missing' || inflight[kind] || ai.isPending(kind)) return;
  if ((buffer.items[kind] || []).length >= Math.ceil(spec.target / 2)) return;
  produce(kind, 'low').catch(e => console.log('[soạn sẵn ' + kind + '] ' + e.message));
}

function take(kind, n) {
  const list = buffer.items[kind] || [];
  let picked;
  if (kind === 'vocab_quiz') {
    const today = Core.dayKey();
    const byId = new Map(vocab.map(w => [w.id, w]));
    const valid = list.filter(it => byId.has(it.wordId));
    valid.sort((a, b) => Number(Core.isDue(byId.get(b.wordId), today)) - Number(Core.isDue(byId.get(a.wordId), today)));
    picked = valid.slice(0, n);
  } else picked = list.slice(0, n);
  const ids = new Set(picked.map(it => it.id));
  buffer.items[kind] = list.filter(it => !ids.has(it.id));
  saveBuffer();
  refill(kind);
  return picked;
}

function bufferStatus() {
  const out = {};
  Object.keys(BUFFER).forEach(k => { out[k] = { count: (buffer.items[k] || []).length, pending: ai.isPending(k) }; });
  return out;
}

// ---------------- File ghi âm Speaking ----------------
const REC_DIR = path.join(USER, 'recordings');
function pruneRecordings() {
  try {
    const files = fs.readdirSync(REC_DIR).filter(n => /\.webm$/.test(n)).map(name => { const st = fs.statSync(path.join(REC_DIR, name)); return { name, size: st.size, mtime: st.mtimeMs }; });
    Rec.pickToDelete(files, Rec.MAX_TOTAL_BYTES).forEach(n => { try { fs.unlinkSync(path.join(REC_DIR, n)); } catch (e) { /* bỏ qua */ } });
  } catch (e) { /* chưa có thư mục */ }
}

// ---------------- Dự án của bạn (Phòng phỏng vấn) ----------------
function projectFileList() { return Proj.parseFileList(settings.projectFiles); }
function projectInfo() {
  const dir = settings.projectDir;
  let exists = false;
  try { exists = fs.statSync(dir).isDirectory(); } catch (e) { /* không có thư mục */ }
  const files = projectFileList().map(p => {
    if (!exists) return { path: p, ok: false, error: 'Không thấy thư mục dự án' };
    const r = Proj.safeRead(dir, p);
    if (r.error) return { path: p, ok: false, error: r.error };
    const chunks = Proj.chunkText(r.text, Proj.CHUNK_CHARS);
    return { path: p, ok: true, bytes: r.bytes, lines: r.text.split('\n').length, chunks: chunks.map(c => ({ start: c.start, end: c.end })) };
  });
  return { dir, name: path.basename(dir || ''), exists, files };
}
// Một đoạn code đã che bí mật. Chỉ đọc file có trong danh sách của Cài đặt.
function projectExcerpt(file, chunk) {
  const rel = Proj.normRel(file);
  if (!projectFileList().includes(rel)) throw new Error('File "' + rel + '" không có trong danh sách file của Cài đặt');
  const r = Proj.safeRead(settings.projectDir, rel);
  if (r.error) throw new Error(rel + ': ' + r.error);
  const chunks = Proj.chunkText(Proj.redactSecrets(r.text), Proj.CHUNK_CHARS);
  const i = Math.max(0, Math.min(chunks.length - 1, Number(chunk) || 0));
  return { file: rel, index: i, total: chunks.length, start: chunks[i].start, end: chunks[i].end, totalLines: r.text.split('\n').length, text: chunks[i].text };
}
function projectReadme() {
  const r = Proj.safeRead(settings.projectDir, 'README.md');
  return r.error ? '' : Proj.redactSecrets(r.text).slice(0, 1500);
}
// Gắn code vào input của các việc phỏng vấn dự án, ngay trên server.
function enrichProject(taskName, input) {
  if (taskName === 'interview_summary') {
    // Chia ngân sách code cho các câu về dự án để cả prompt tổng kết vẫn dưới giới hạn dòng lệnh.
    const nProj = (input.items || []).filter(it => it.card && it.card.track === 'project').length;
    const budget = Math.max(800, Math.min(2500, Math.floor(10000 / Math.max(1, nProj))));
    const items = (input.items || []).map(it => {
      if (!it.card || it.card.track !== 'project') return it;
      let code = '';
      try { code = projectExcerpt(it.card.file, it.card.chunk).text.slice(0, budget); } catch (e) { code = '(không đọc được file: ' + e.message + ')'; }
      return Object.assign({}, it, { code });
    });
    return Object.assign({}, input, { items });
  }
  const ex = projectExcerpt(input.file, input.chunk);
  return Object.assign({}, input, { project: { name: path.basename(settings.projectDir || ''), readme: projectReadme() }, excerpt: ex });
}

let modelsCache = null;
function listModels() {
  return new Promise(resolve => {
    if (modelsCache) return resolve(modelsCache);
    const exe = settings.agyPath;
    if (!exe || !fs.existsSync(exe) || /\.(c?js|mjs)$/i.test(exe)) return resolve([]);
    execFile(exe, ['models'], { timeout: 60000, windowsHide: true }, (e, stdout) => {
      const list = String(stdout || '').split(/\r?\n/).map(l => l.split('\t')).filter(p => p[0] && /^[a-z0-9.-]+$/.test(p[0].trim()))
        .map(p => ({ id: p[0].trim(), name: (p[1] || p[0]).trim() })).filter(m => !/^claude-/i.test(m.id));
      if (list.length) modelsCache = list;
      resolve(list);
    });
  });
}

// ---------------- HTTP ----------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8' };

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 5e6) { reject(new Error('Dữ liệu quá lớn')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new Error('JSON không hợp lệ')); } });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  const relFromRoot = path.relative(ROOT, file).split(path.sep).join('/');
  if (relFromRoot.startsWith('..') || /^(data\/user|server|node_modules|\.git|\.claude)(\/|$)/.test(relFromRoot)) return send(res, 403, 'Không được phép', 'text/plain; charset=utf-8');
  fs.readFile(file, (e, buf) => {
    if (e) return send(res, 404, 'Không tìm thấy', 'text/plain; charset=utf-8');
    send(res, 200, buf, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

async function api(req, res, pathname, query) {
  const m = req.method;
  if (pathname === '/api/state' && m === 'GET') return send(res, 200, { state: readJson('state.json', null), vocab, settings, today: Core.dayKey() });
  if (pathname === '/api/state' && m === 'PUT') { const b = await readBody(req); writeJson('state.json', b.state || {}); return send(res, 200, { ok: true }); }
  if (pathname === '/api/vocab' && m === 'PUT') {
    const b = await readBody(req);
    if (!Array.isArray(b.vocab)) return send(res, 400, { error: 'Thiếu danh sách từ' });
    vocab = b.vocab; writeJson('vocab.json', vocab); return send(res, 200, { ok: true });
  }
  if (pathname === '/api/settings' && m === 'PUT') {
    const b = await readBody(req);
    const next = Object.assign({}, settings);
    Object.keys(DEFAULT_SETTINGS).forEach(k => { if (b[k] !== undefined) next[k] = typeof DEFAULT_SETTINGS[k] === 'number' ? Number(b[k]) : String(b[k]); });
    if (/^claude-/i.test(next.modelFast) || /^claude-/i.test(next.modelStrong)) return send(res, 400, { error: 'Không dùng model Claude qua agy' });
    if (next.agyPath !== settings.agyPath) modelsCache = null;
    settings = next; writeJson('settings.json', settings);
    if (ai.state === 'missing') ai.retry();
    return send(res, 200, { settings });
  }
  if (pathname === '/api/models' && m === 'GET') return send(res, 200, { models: await listModels() });
  if (pathname === '/api/ai/status' && m === 'GET') return send(res, 200, { ai: ai.status(), buffer: bufferStatus() });
  if (pathname === '/api/ai/retry' && m === 'POST') { ai.retry(); return send(res, 200, { ai: ai.status() }); }
  if (pathname === '/api/ai/run' && m === 'POST') {
    const b = await readBody(req);
    const task = TASKS[b.task];
    if (!task) return send(res, 400, { error: 'Không có việc ' + b.task });
    let input = b.input || {};
    if (task.project) {
      try { input = enrichProject(b.task, input); } catch (e) { return send(res, 400, { error: e.message }); }
    }
    try {
      const result = await ai.enqueue({ kind: b.task, tier: task.tier, priority: 'high', prompt: task.prompt(input), validate: out => task.validate(out, input) });
      return send(res, 200, { result });
    } catch (e) { return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' }); }
  }
  if (pathname === '/api/buffer/status' && m === 'GET') return send(res, 200, bufferStatus());
  if (pathname === '/api/buffer/warm' && m === 'POST') { const b = await readBody(req); (b.kinds || []).forEach(refill); return send(res, 200, bufferStatus()); }
  if (pathname === '/api/buffer/take' && m === 'GET') {
    const kind = query.get('kind'); const n = Math.max(1, Math.min(50, Number(query.get('n')) || 1));
    if (!BUFFER[kind]) return send(res, 400, { error: 'Không có loại ' + kind });
    let items = take(kind, n);
    if (!items.length && query.get('wait') === '1') {
      try { await produce(kind, 'high'); items = take(kind, n); }
      catch (e) { return send(res, e.code === 'het_luot' ? 429 : 502, { error: e.message, code: e.code || 'error' }); }
    }
    return send(res, 200, { items, status: bufferStatus()[kind] });
  }
  if (pathname === '/api/recording' && m === 'POST') {
    const b = await readBody(req);
    const file = Rec.recordingPath(REC_DIR, b.attemptId, b.i);
    if (!file) return send(res, 400, { error: 'Tên bài hoặc số phần không hợp lệ' });
    const d = Rec.decodeAudio(b.data);
    if (d.error) return send(res, 400, { error: d.error });
    fs.mkdirSync(REC_DIR, { recursive: true });
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, d.buf);
    fs.renameSync(tmp, file);
    pruneRecordings();
    return send(res, 200, { ok: true, bytes: d.buf.length });
  }
  if (pathname === '/api/recording' && m === 'GET') {
    const file = Rec.recordingPath(REC_DIR, query.get('attemptId'), query.get('i'));
    if (!file) return send(res, 400, { error: 'Tên bài hoặc số phần không hợp lệ' });
    let st;
    try { st = fs.statSync(file); } catch (e) { return send(res, 404, { error: 'Không có bản ghi' }); }
    res.writeHead(200, { 'Content-Type': 'audio/webm', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
    return fs.createReadStream(file).pipe(res);
  }
  if (pathname === '/api/project/files' && m === 'GET') return send(res, 200, projectInfo());
  if (pathname === '/api/project/excerpt' && m === 'GET') {
    try { return send(res, 200, projectExcerpt(query.get('file'), query.get('chunk'))); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (pathname === '/api/report' && m === 'POST') {
    const b = await readBody(req);
    const list = readJson('reports.json', []);
    list.push(Object.assign({ t: new Date().toISOString() }, b));
    writeJson('reports.json', list);
    return send(res, 200, { ok: true, count: list.length });
  }
  return send(res, 404, { error: 'Không có API ' + pathname });
}

// Chặn trang web lạ gọi server trên máy: Host phải là localhost (chống DNS rebinding), và yêu cầu có Origin
// thì Origin cũng phải là localhost (chống trang khác POST chéo, ví dụ /api/ai/run hay /api/settings đổi agyPath).
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
function fromLocal(req) {
  if (!LOCAL_HOST.test(req.headers.host || '')) return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  try { return LOCAL_HOST.test(new URL(origin).host); } catch (e) { return false; } // "null" (iframe sandbox, file://) bị chặn
}

const server = http.createServer((req, res) => {
  if (!fromLocal(req)) return send(res, 403, 'Chỉ nhận yêu cầu từ localhost', 'text/plain; charset=utf-8');
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url.pathname, url.searchParams).catch(e => send(res, 500, { error: e.message }));
  } else if (req.method === 'GET') serveStatic(req, res, url.pathname);
  else send(res, 405, 'Method not allowed', 'text/plain; charset=utf-8');
});

function openBrowser() {
  const u = 'http://localhost:' + PORT;
  if (process.platform === 'win32') exec('start "" "' + u + '"');
  else exec((process.platform === 'darwin' ? 'open ' : 'xdg-open ') + u);
}

server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.log('Cổng ' + PORT + ' đang được dùng (có thể Trạm học đã chạy rồi). Mở trình duyệt thôi.');
    if (argv.includes('--open')) openBrowser();
    setTimeout(() => process.exit(0), 500);
  } else { console.error(e); process.exit(1); }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Trạm học đang chạy: http://localhost:' + PORT + '  (Ctrl+C để tắt)');
  if (argv.includes('--open')) openBrowser();
});

module.exports = { server };
