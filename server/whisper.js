/* Nhận dạng giọng nói bằng Whisper chạy trên máy (whisper.cpp, offline), dùng cho Speaking TOEIC.
   - Trình duyệt ghi âm, đổi sang WAV 16 kHz mono rồi gửi lên. Server chạy whisper-cli, đọc JSON đầy đủ (từng token có thời gian và độ tin cậy).
   - Gom token thành từ, tính số liệu nói: tốc độ (từ/phút), khoảng lặng dài, từ đệm (um, uh…), từ nghe chưa rõ (độ tin cậy thấp).
   - Không bao giờ đưa đoạn văn gốc vào prompt khi chấm đọc to: Whisper sẽ "nghe theo" văn bản và che mất lỗi đọc.
   Hàm thuần (parse…, speechMetrics, wavInfo) có test trong tests/whisper.test.js. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const TIMEOUT_MS = 180000;
const MAX_WAV_BYTES = 8 * 1024 * 1024;   // khoảng 4 phút WAV 16 kHz mono 16-bit
// Prompt khởi đầu có từ đệm để Whisper giữ lại "um, uh" thay vì tự lọc bỏ (cần cho đánh giá độ trôi chảy).
const FILLER_PROMPT = 'Umm, let me think, uh... like, hmm. Okay, so, I mean, er, here is what I think.';
const FILLERS = new Set(['um', 'umm', 'uh', 'uhh', 'er', 'erm', 'ah', 'ahh', 'hmm', 'hm', 'mm', 'eh']);

function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }

function findWhisper(settings) {
  const s = settings || {};
  const exeCands = [s.whisperExe, 'E:\\Whisper\\bin\\Release\\whisper-cli.exe', 'E:\\Whisper\\bin\\whisper-cli.exe', path.join(os.homedir(), 'Whisper', 'bin', 'Release', 'whisper-cli.exe')].filter(Boolean);
  const modelCands = [s.whisperModel, 'E:\\Whisper\\models\\ggml-small.en.bin', 'E:\\Whisper\\models\\ggml-base.en.bin', path.join(os.homedir(), 'Whisper', 'models', 'ggml-small.en.bin')].filter(Boolean);
  const exe = exeCands.find(isFile) || '';
  const model = modelCands.find(p => isFile(p) && fs.statSync(p).size > 10 * 1024 * 1024) || '';
  const missing = [];
  if (!exe) missing.push('whisper-cli.exe');
  if (!model) missing.push('mô hình ggml-*.bin');
  return { ok: !missing.length, exe, model, modelName: model ? path.basename(model) : '', error: missing.length ? 'Chưa tìm thấy ' + missing.join(' và ') + ' (mặc định ở E:\\Whisper)' : '' };
}

// ---------- WAV ----------
// Đọc header WAV PCM: trả { sampleRate, channels, bits, seconds } hoặc null nếu không phải WAV PCM.
function wavInfo(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 44) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let off = 12, fmt = null, dataLen = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const len = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), sampleRate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (id === 'data') { dataLen = Math.min(len, buf.length - off - 8); break; }
    off += 8 + len + (len % 2);
  }
  if (!fmt || fmt.format !== 1 || !dataLen) return null;
  return { sampleRate: fmt.sampleRate, channels: fmt.channels, bits: fmt.bits, seconds: dataLen / (fmt.sampleRate * fmt.channels * (fmt.bits / 8)) };
}

// ---------- Đọc JSON của whisper-cli (-ojf) ----------
// Gom token thành từ: token bắt đầu bằng dấu cách mở một từ mới; dấu câu dính vào từ trước. Bỏ token đặc biệt [_BEG_], [_TT_…], [BLANK_AUDIO].
function parseWhisperJson(json) {
  const segs = Array.isArray(json && json.transcription) ? json.transcription : [];
  const words = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const clean = cur.raw.trim();
    const bare = clean.toLowerCase().replace(/^[^a-z0-9$%']+|[^a-z0-9%']+$/g, '');
    if (bare) words.push({ w: clean, bare, start: cur.start, end: cur.end, p: Math.round(cur.minP * 1000) / 1000 });
    cur = null;
  };
  segs.forEach(seg => {
    (seg.tokens || []).forEach(t => {
      const text = String(t.text || '');
      if (/^\s*\[_?[A-Z_0-9]+.*\]\s*$/.test(text) || /^\[_/.test(text.trim())) return;
      const off = t.offsets || {};
      const p = typeof t.p === 'number' ? t.p : 1;
      const startsWord = /^\s/.test(text) || !cur;
      const onlyPunct = /^[\s]*[.,!?;:"')\]]+[\s]*$/.test(text);
      if (startsWord && !onlyPunct) { flush(); cur = { raw: text, start: off.from || 0, end: off.to || 0, minP: p }; }
      else if (cur) { cur.raw += text; cur.end = off.to || cur.end; if (!onlyPunct) cur.minP = Math.min(cur.minP, p); }
    });
    flush();
  });
  const text = segs.map(s => String(s.text || '')).join('').replace(/\[[A-Z_ ]+\]/g, '').replace(/\s+/g, ' ').trim();
  return { text, words };
}

// ---------- Số liệu nói ----------
function speechMetrics(words, opts) {
  const o = opts || {};
  const pauseMs = o.pauseMs || 1000;
  const lowP = o.lowP === undefined ? 0.5 : o.lowP;
  const ws = Array.isArray(words) ? words : [];
  const thucTu = ws.filter(w => !FILLERS.has(w.bare));
  const giayNoi = ws.length ? Math.max(0, (ws[ws.length - 1].end - ws[0].start) / 1000) : 0;
  const khoangLang = [];
  for (let i = 1; i < ws.length; i++) {
    const gap = ws[i].start - ws[i - 1].end;
    if (gap >= pauseMs) khoangLang.push({ sau: ws[i - 1].w, giay: Math.round(gap / 100) / 10 });
  }
  const tuDem = ws.filter(w => FILLERS.has(w.bare)).map(w => w.bare);
  // Bỏ qua từ mà Whisper chỉ lưỡng lự cách VIẾT (a.m./am, số/chữ, $, %), không phải do phát âm
  const chiLaCachViet = w => /\d|[$%]|^[a-z]\.[a-z]\.?$/i.test(w.w.replace(/[,!?;:]+$/, ''));
  const tuChuaRo = thucTu.filter(w => w.p < lowP && !chiLaCachViet(w)).map(w => ({ w: w.w, p: w.p }));
  return {
    soTu: thucTu.length,
    giayNoi: Math.round(giayNoi * 10) / 10,
    tuMoiPhut: giayNoi >= 3 ? Math.round(thucTu.length / (giayNoi / 60)) : 0,
    khoangLang,
    tuDem,
    tuChuaRo,
  };
}

// ---------- Chạy whisper-cli ----------
let queue = Promise.resolve();
function run(cmd, args, timeoutMs) {
  return new Promise(resolve => {
    let child;
    try { child = spawn(cmd, args, { windowsHide: true }); } catch (e) { return resolve({ code: -1, out: '', err: e.message }); }
    let out = '', err = '', done = false;
    const t = setTimeout(() => { try { child.kill(); } catch (e) { /* đã thoát */ } finish(null, true); }, timeoutMs);
    function finish(code, timedOut) { if (done) return; done = true; clearTimeout(t); resolve({ code, out, err, timedOut: Boolean(timedOut) }); }
    child.stdout.on('data', d => { if (out.length < 200000) out += d.toString('utf8'); });
    child.stderr.on('data', d => { if (err.length < 200000) err += d.toString('utf8'); });
    child.on('error', e => { err += e.message; finish(-1); });
    child.on('close', code => finish(code));
  });
}

// wav: Buffer WAV 16 kHz mono PCM16. Trả { ok, text, words, metrics, seconds, ms, model }.
function transcribe(wav, settings, opts) {
  const job = queue.then(() => doTranscribe(wav, settings, opts || {}));
  queue = job.catch(() => {});
  return job;
}
async function doTranscribe(wav, settings, o) {
  const w = findWhisper(settings);
  if (!w.ok) return { ok: false, error: w.error, needSetup: true };
  if (!Buffer.isBuffer(wav) || wav.length > MAX_WAV_BYTES) return { ok: false, error: 'Bản ghi quá dài hoặc không hợp lệ' };
  const info = wavInfo(wav);
  if (!info) return { ok: false, error: 'Không phải file WAV PCM' };
  if (info.sampleRate !== 16000 || info.channels !== 1 || info.bits !== 16) return { ok: false, error: 'WAV phải là 16 kHz, mono, 16-bit' };
  if (info.seconds < 0.3) return { ok: true, text: '', words: [], metrics: speechMetrics([]), seconds: info.seconds, ms: 0, model: w.modelName };
  const dir = path.join(os.tmpdir(), 'tram-hoc-whisper');
  fs.mkdirSync(dir, { recursive: true });
  const base = path.join(dir, 'ghi-' + crypto.randomBytes(6).toString('hex'));
  fs.writeFileSync(base + '.wav', wav);
  const t0 = Date.now();
  try {
    const threads = Math.max(2, Math.min(8, (os.cpus() || []).length));
    const args = ['-m', w.model, '-f', base + '.wav', '-l', 'en', '-t', String(threads), '-ojf', '-of', base, '-np'];
    if (o.prompt !== false) args.push('--prompt', FILLER_PROMPT);
    const r = await run(w.exe, args, TIMEOUT_MS);
    if (r.timedOut) return { ok: false, error: 'Whisper chạy quá ' + (TIMEOUT_MS / 1000) + ' giây' };
    let json;
    try { json = JSON.parse(fs.readFileSync(base + '.json', 'utf8')); }
    catch (e) { return { ok: false, error: 'Whisper không trả kết quả: ' + (r.err || r.out).trim().split(/\r?\n/).slice(-3).join(' ') }; }
    const p = parseWhisperJson(json);
    return { ok: true, text: p.text, words: p.words, metrics: speechMetrics(p.words), seconds: Math.round(info.seconds * 10) / 10, ms: Date.now() - t0, model: w.modelName };
  } finally {
    [base + '.wav', base + '.json'].forEach(f => { try { fs.unlinkSync(f); } catch (e) { /* đã xóa */ } });
  }
}

module.exports = { findWhisper, transcribe, parseWhisperJson, speechMetrics, wavInfo, FILLERS, FILLER_PROMPT };
