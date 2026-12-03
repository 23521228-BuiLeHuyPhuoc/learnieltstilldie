/* Giọng đọc Kokoro chạy trên máy (offline) cho mọi chỗ đọc tiếng Anh, chọn ở trang Thử giọng (#/giong).
   - Cài ngoài repo, ở thư mục ai-thucchien-tts cạnh repo (E:\ai-thucchien-tts; hoặc Cài đặt ttsDir / biến TRAM_TTS_DIR):
       venv\Scripts\python.exe có sherpa-onnx, models\kokoro-multi-lang-v1_0 (Kokoro-82M v1.0, 54 giọng, 28 giọng tiếng Anh).
   - server/tts-g2p.js đổi chữ → âm vị; server/tts_kokoro.py nạp model một lần rồi nhận âm vị qua stdin, ghi WAV 24 kHz.
   - WAV lưu đệm ở <USER>/tts-cache (tên = băm phiên bản + giọng + tốc độ + chữ), quá MAX_CACHE thì xóa file dùng lâu nhất.
   - Tiến trình Python tự tắt khi không dùng IDLE_MS để trả RAM; lần đọc sau tự bật lại (mất khoảng 3 giây nạp model).
   Hàm thuần (findKokoro, voiceList, cacheKey, normalizeSpeed, pruneList) có test trong tests/tts.test.js. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const G2P = require('./tts-g2p.js');

const MODEL_NAME = 'kokoro-multi-lang-v1_0';
// Đổi khi sửa cách chuyển chữ → âm vị để không dùng lại file đệm cũ
const G2P_VERSION = 'g2p-1';
const MAX_TEXT = 600;
const MAX_CACHE = 500 * 1024 * 1024;
const IDLE_MS = 10 * 60 * 1000;
const READY_MS = 90 * 1000;

// Giọng tiếng Anh của Kokoro v1.0: [tên, số giọng trong voices.bin, hạng chất lượng theo VOICES.md của hexgrad/Kokoro-82M]
const VOICES = [
  ['af_heart', 3, 'A'], ['af_bella', 2, 'A-'], ['af_nicole', 6, 'B-'], ['bf_emma', 21, 'B-'],
  ['af_aoede', 1, 'C+'], ['af_kore', 5, 'C+'], ['af_sarah', 9, 'C+'], ['am_fenrir', 14, 'C+'], ['am_michael', 16, 'C+'], ['am_puck', 18, 'C+'],
  ['af_alloy', 0, 'C'], ['af_nova', 7, 'C'], ['bf_isabella', 22, 'C'], ['bm_fable', 25, 'C'], ['bm_george', 26, 'C'], ['af_sky', 10, 'C-'],
  ['bm_lewis', 27, 'D+'], ['af_jessica', 4, 'D'], ['af_river', 8, 'D'], ['am_echo', 12, 'D'], ['am_eric', 13, 'D'], ['am_liam', 15, 'D'],
  ['am_onyx', 17, 'D'], ['bf_alice', 20, 'D'], ['bf_lily', 23, 'D'], ['bm_daniel', 24, 'D'], ['am_santa', 19, 'D-'], ['am_adam', 11, 'F+'],
];
const VOICE_SID = new Map(VOICES.map(([id, sid]) => [id, sid]));
function voiceList() {
  return VOICES.map(([id, , grade]) => ({ id, grade, region: id[0] === 'b' ? 'gb' : 'us', gender: id[1] === 'f' ? 'f' : 'm' }));
}

function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
// Tìm chỗ cài: thư mục có venv (python có sherpa-onnx) và models/kokoro-multi-lang-v1_0
function findKokoro(settings, root, env) {
  const s = settings || {};
  const e = env || process.env;
  const dirs = [s.ttsDir, e.TRAM_TTS_DIR, root ? path.resolve(root, '..', 'ai-thucchien-tts') : ''].filter(Boolean);
  const seen = new Set();
  for (const d of dirs) {
    const k = path.resolve(d).toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const python = [path.join(d, 'venv', 'Scripts', 'python.exe'), path.join(d, 'venv', 'bin', 'python')].find(isFile);
    const modelDir = path.join(d, 'models', MODEL_NAME);
    const need = ['model.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt', 'lexicon-gb-en.txt'];
    if (python && need.every(f => isFile(path.join(modelDir, f)))) return { ok: true, dir: d, python, modelDir };
  }
  return { ok: false, error: 'Chưa cài giọng Kokoro (cần thư mục ai-thucchien-tts có venv và models\\' + MODEL_NAME + ')' };
}
const normalizeSpeed = v => { const r = Number(v); return Math.round(Math.min(2, Math.max(0.5, Number.isFinite(r) && r > 0 ? r : 1)) * 20) / 20; };
const normalizeText = t => String(t || '').replace(/\s+/g, ' ').trim();
function cacheKey(voice, speed, text) {
  return crypto.createHash('sha1').update([MODEL_NAME, G2P_VERSION, voice, normalizeSpeed(speed).toFixed(2), normalizeText(text)].join('\n')).digest('hex');
}
// files: [{ name, size, mtimeMs }] → tên các file cần xóa (cũ nhất trước) để tổng còn dưới 80% maxBytes. Chưa quá maxBytes thì không xóa gì.
function pruneList(files, maxBytes) {
  const list = (files || []).slice();
  let total = list.reduce((t, f) => t + (f.size || 0), 0);
  if (total <= maxBytes) return [];
  list.sort((a, b) => a.mtimeMs - b.mtimeMs);
  const out = [];
  for (const f of list) {
    if (total <= maxBytes * 0.8) break;
    out.push(f.name);
    total -= f.size || 0;
  }
  return out;
}

class Kokoro {
  constructor(opts) {
    this.getSettings = opts.getSettings || (() => ({}));
    this.root = opts.root;
    this.cacheDir = opts.cacheDir;
    this.maxCache = opts.maxCache || MAX_CACHE;
    this.idleMs = opts.idleMs || IDLE_MS;
    this.threads = opts.threads || Math.max(2, Math.min(4, (os.cpus() || []).length));
    this.script = path.join(__dirname, 'tts_kokoro.py');
    this.proc = null;
    this.ready = null;        // Promise khi tiến trình đang nạp/đã nạp model
    this.pending = new Map(); // id → { resolve, reject, timer }
    this.nextId = 1;
    this.inflight = new Map();
    this.lex = {};
    this.tokens = null;
    this.lastError = '';
    this.idleTimer = null;
    this.writes = 0;
    this.stats = { made: 0, cached: 0, msTotal: 0, audioTotal: 0 };
  }
  find() { return findKokoro(this.getSettings(), this.root); }
  status() {
    const f = this.find();
    return {
      available: f.ok, error: f.ok ? '' : f.error, running: Boolean(this.proc), lastError: this.lastError,
      voices: f.ok ? voiceList() : [], stats: this.stats,
    };
  }
  // Nạp sẵn model (trang Thử giọng mở, hoặc giọng chính là Kokoro) để lần đọc đầu đỡ chờ
  warm() { const f = this.find(); if (f.ok) this.ensure(f).catch(() => {}); }
  lexFor(f, acc) {
    if (!this.lex[acc]) this.lex[acc] = G2P.parseLexicon(fs.readFileSync(path.join(f.modelDir, acc === 'gb' ? 'lexicon-gb-en.txt' : 'lexicon-us-en.txt'), 'utf8'));
    if (!this.tokens) this.tokens = G2P.parseTokens(fs.readFileSync(path.join(f.modelDir, 'tokens.txt'), 'utf8'));
    return this.lex[acc];
  }
  ensure(f) {
    if (this.proc && this.ready) return this.ready;
    fs.mkdirSync(this.cacheDir, { recursive: true });
    const child = spawn(f.python, ['-I', this.script, f.modelDir, String(this.threads)], { cwd: this.cacheDir, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc = child;
    let buf = '', errTail = '';
    let readyRes, readyRej;
    this.ready = new Promise((res, rej) => { readyRes = res; readyRej = rej; });
    this.ready.catch(() => {});
    const readyTimer = setTimeout(() => { readyRej(new Error('Nạp model Kokoro quá ' + READY_MS / 1000 + ' giây')); this.kill(); }, READY_MS);
    child.stdout.on('data', d => {
      buf += d.toString('utf8');
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch (e) { continue; }
        if ('ready' in msg) {
          clearTimeout(readyTimer);
          if (msg.ready) readyRes(msg); else { this.lastError = msg.error || 'Không nạp được model'; readyRej(new Error(this.lastError)); }
          continue;
        }
        const p = this.pending.get(msg.id);
        if (!p) continue;
        this.pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.ok) p.resolve(msg); else p.reject(new Error(msg.error || 'Kokoro lỗi'));
      }
    });
    child.stderr.on('data', d => { errTail = (errTail + d.toString('utf8')).slice(-2000); });
    child.stdin.on('error', () => {});
    const gone = why => {
      clearTimeout(readyTimer);
      if (this.proc !== child) return;
      this.proc = null; this.ready = null;
      const msg = why || ('Tiến trình Kokoro đã thoát' + (errTail.trim() ? ': ' + errTail.trim().split(/\r?\n/).slice(-2).join(' ') : ''));
      readyRej(new Error(msg));
      this.pending.forEach(p => { clearTimeout(p.timer); p.reject(new Error(msg)); });
      this.pending.clear();
    };
    child.on('error', e => { this.lastError = e.message; gone('Không chạy được Python của Kokoro: ' + e.message); });
    child.on('exit', () => gone(''));
    return this.ready;
  }
  kill() {
    const c = this.proc;
    this.proc = null; this.ready = null;
    if (c) { try { c.stdin.end(); } catch (e) { /* đã đóng */ } setTimeout(() => { try { c.kill(); } catch (e) { /* đã thoát */ } }, 3000).unref(); }
  }
  touchIdle() {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => { if (!this.pending.size) this.kill(); }, this.idleMs);
    if (this.idleTimer.unref) this.idleTimer.unref();
  }
  request(f, payload, timeoutMs) {
    return this.ensure(f).then(() => new Promise((resolve, reject) => {
      if (!this.proc) return reject(new Error('Tiến trình Kokoro chưa chạy'));
      const id = this.nextId++;
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Kokoro soạn quá lâu')); }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.proc.stdin.write(JSON.stringify(Object.assign({ id }, payload)) + '\n');
    }));
  }
  // Trả { file, cached, ms }. Lỗi có e.status (400 dữ liệu sai, 503 chưa cài).
  synth(voice, speed, text) {
    const f = this.find();
    if (!f.ok) return Promise.reject(Object.assign(new Error(f.error), { status: 503 }));
    const id = String(voice || '');
    if (!VOICE_SID.has(id)) return Promise.reject(Object.assign(new Error('Không có giọng Kokoro ' + id), { status: 400 }));
    const t = normalizeText(text);
    if (!t) return Promise.reject(Object.assign(new Error('Không có chữ để đọc'), { status: 400 }));
    if (t.length > MAX_TEXT) return Promise.reject(Object.assign(new Error('Câu dài quá ' + MAX_TEXT + ' ký tự'), { status: 400 }));
    const sp = normalizeSpeed(speed);
    const key = cacheKey(id, sp, t);
    const file = path.join(this.cacheDir, key + '.wav');
    if (isFile(file)) {
      this.stats.cached++;
      const now = new Date();
      fs.utimes(file, now, now, () => {});
      return Promise.resolve({ file, cached: true, ms: 0 });
    }
    if (this.inflight.has(key)) return this.inflight.get(key);
    const job = (async () => {
      const acc = id[0] === 'b' ? 'gb' : 'us';
      const sentences = G2P.textToPhonemes(t, { lex: this.lexFor(f, acc), acc, tokens: this.tokens });
      if (!sentences.length) throw Object.assign(new Error('Không có chữ tiếng Anh để đọc'), { status: 400 });
      const tmp = path.join(this.cacheDir, key + '.' + process.pid + '.tmp.wav');
      const t0 = Date.now();
      try {
        const r = await this.request(f, { sid: VOICE_SID.get(id), speed: sp, sentences, out: tmp }, 30000 + t.length * 200);
        fs.renameSync(tmp, file);
        this.stats.made++; this.stats.msTotal += r.ms || 0; this.stats.audioTotal += r.dur || 0;
        this.lastError = '';
        if (++this.writes % 25 === 1) this.prune();
        return { file, cached: false, ms: Date.now() - t0 };
      } catch (e) {
        try { fs.unlinkSync(tmp); } catch (er) { /* chưa ghi */ }
        this.lastError = e.message;
        throw e;
      } finally {
        this.touchIdle();
      }
    })();
    this.inflight.set(key, job);
    job.then(() => this.inflight.delete(key), () => this.inflight.delete(key));
    return job;
  }
  prune() {
    fs.readdir(this.cacheDir, (err, names) => {
      if (err) return;
      const files = [];
      // File tạm của lượt soạn bị ngắt giữa chừng (server tắt đột ngột)
      names.filter(n => /\.tmp\.wav$/.test(n)).forEach(n => {
        const p = path.join(this.cacheDir, n);
        try { if (Date.now() - fs.statSync(p).mtimeMs > 3600e3) fs.unlinkSync(p); } catch (e) { /* đang dùng hoặc đã xóa */ }
      });
      names.filter(n => /^[0-9a-f]{40}\.wav$/.test(n)).forEach(n => {
        try { const st = fs.statSync(path.join(this.cacheDir, n)); files.push({ name: n, size: st.size, mtimeMs: st.mtimeMs }); } catch (e) { /* vừa xóa */ }
      });
      pruneList(files, this.maxCache).forEach(n => fs.unlink(path.join(this.cacheDir, n), () => {}));
    });
  }
}

module.exports = { Kokoro, findKokoro, voiceList, cacheKey, normalizeSpeed, pruneList, VOICES, MAX_TEXT };
