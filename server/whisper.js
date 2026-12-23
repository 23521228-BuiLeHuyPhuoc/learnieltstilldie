/* Nhận dạng giọng nói bằng Whisper chạy trên máy (whisper.cpp, offline), dùng cho IELTS Speaking.
   - Trình duyệt ghi âm, đổi sang WAV 16 kHz mono rồi gửi lên. Server chạy whisper-cli, đọc JSON đầy đủ (từng token có thời gian và độ tin cậy).
   - Gom token thành từ, tính số liệu nói: tốc độ (từ/phút), khoảng lặng dài, từ đệm (um, uh…), từ nghe chưa rõ (độ tin cậy thấp).
   - Đo độ to bản ghi: chỗ có tiếng nói mà Whisper không ra chữ là "bỏ sót" (chạy lại một lần nếu sót nhiều), không bị tính là ngập ngừng.
   - Không đưa prompt nào cho Whisper: đoạn văn gốc sẽ làm Whisper "nghe theo" và che lỗi đọc; prompt từ đệm (bản 28/11) làm nó bỏ qua cả đoạn dài.
   Hàm thuần (parse…, speechMetrics, wavInfo, energyProfile, missedSpans, whisperArgs) có test trong tests/whisper.test.js. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const TIMEOUT_MS = 180000;
// Máy đang bận (nhiều chương trình cùng chạy) thì đoạn 110 giây có khi nghe mất hơn 3 phút: đoạn càng dài hạn chờ càng dài
const hanChoMs = seconds => Math.max(TIMEOUT_MS, Math.round((Number(seconds) || 0) * 6000));
const MAX_WAV_BYTES = 8 * 1024 * 1024;   // khoảng 4 phút WAV 16 kHz mono 16-bit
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
// Tìm khối fmt và data của WAV PCM: trả { fmt, dataOff, dataLen } hoặc null.
function wavChunks(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 44) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let off = 12, fmt = null, dataLen = 0, dataOff = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const len = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), sampleRate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (id === 'data') { dataOff = off + 8; dataLen = Math.min(len, buf.length - off - 8); break; }
    off += 8 + len + (len % 2);
  }
  if (!fmt || fmt.format !== 1 || !dataLen) return null;
  return { fmt, dataOff, dataLen };
}
// Đọc header WAV PCM: trả { sampleRate, channels, bits, seconds } hoặc null nếu không phải WAV PCM.
function wavInfo(buf) {
  const c = wavChunks(buf);
  if (!c) return null;
  const f = c.fmt;
  return { sampleRate: f.sampleRate, channels: f.channels, bits: f.bits, seconds: c.dataLen / (f.sampleRate * f.channels * (f.bits / 8)) };
}

// ---------- Độ to của bản ghi (để biết chỗ nào có tiếng nói) ----------
// WAV 16-bit mono → độ to (RMS) từng khung frameMs. Ngưỡng "có tiếng" tự chỉnh theo tiếng ồn nền của bản ghi.
function energyProfile(wav, frameMs) {
  const c = wavChunks(wav);
  if (!c || c.fmt.bits !== 16 || c.fmt.channels !== 1) return null;
  const ms = frameMs || 100;
  const per = Math.max(1, Math.round(c.fmt.sampleRate * ms / 1000));
  const n = Math.floor(c.dataLen / 2);
  const rms = [];
  for (let s = 0; s < n; s += per) {
    let q = 0, k = 0;
    for (let i = s; i < Math.min(n, s + per); i++) { const v = wav.readInt16LE(c.dataOff + i * 2) / 32768; q += v * v; k++; }
    rms.push(Math.sqrt(q / Math.max(1, k)));
  }
  // Ngưỡng = 3 lần tiếng ồn nền (khung yên nhất 10%), nhưng không quá 30% độ to giọng nói (khung to 90%),
  // vì khi nói kín cả bản ghi thì "khung yên nhất" cũng đang là giọng nói.
  const sorted = rms.slice().sort((a, b) => a - b);
  const pick = q => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0);
  const nguong = Math.max(0.01, Math.min(pick(0.1) * 3, pick(0.9) * 0.3));
  return { frameMs: ms, rms, nguong };
}
// Tỉ lệ khung có tiếng trong đoạn [fromMs, toMs)
function voicedFrac(prof, fromMs, toMs) {
  if (!prof || !(toMs > fromMs)) return 0;
  const a = Math.max(0, Math.floor(fromMs / prof.frameMs)), b = Math.min(prof.rms.length, Math.ceil(toMs / prof.frameMs));
  if (b <= a) return 0;
  let v = 0;
  for (let i = a; i < b; i++) if (prof.rms[i] >= prof.nguong) v++;
  return v / (b - a);
}
// Đoạn có tiếng nói mà Whisper không ra chữ (khoảng trống giữa các từ, cả đầu và cuối bản ghi): [{ tu, den }] tính bằng giây.
function missedSpans(words, prof, opts) {
  const o = opts || {};
  if (!prof) return [];
  const minMs = o.minMs || 1500;
  const ws = Array.isArray(words) ? words : [];
  const totalMs = prof.rms.length * prof.frameMs;
  const gaps = [];
  if (!ws.length) gaps.push([0, totalMs]);
  else {
    gaps.push([0, ws[0].start]);
    for (let i = 1; i < ws.length; i++) gaps.push([ws[i - 1].end, ws[i].start]);
    gaps.push([ws[ws.length - 1].end, totalMs]);
  }
  const out = [];
  gaps.forEach(([a, b]) => {
    if (b - a < minMs) return;
    const f = voicedFrac(prof, a, b);
    if (f >= 0.5 && f * (b - a) >= 1000) out.push({ tu: Math.round(a / 100) / 10, den: Math.round(b / 100) / 10 });
  });
  return out;
}
const missedSeconds = spans => (spans || []).reduce((t, s) => t + (s.den - s.tu), 0);

// ---------- Micro "kiểu điện thoại" ----------
// Tỉ lệ năng lượng trên 3,5 kHz ở các khung đang nói. Giọng thu bằng micro thường có khoảng 1–5%; micro băng hẹp
// (tai nghe Bluetooth ở chế độ rảnh tay/Hands-Free, chất lượng cuộc gọi) gần như 0 → mất âm s, sh, t, f và Whisper nghe rất kém.
function fftPow(x) {
  const n = x.length, re = Float64Array.from(x), im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, h = len / 2;
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = i + k, b = a + h;
      const vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
    }
  }
  const p = new Float64Array(n / 2);
  for (let k = 0; k < n / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
  return p;
}
function highBandRatio(wav, cutHz) {
  const c = wavChunks(wav);
  if (!c || c.fmt.bits !== 16 || c.fmt.channels !== 1) return null;
  const sr = c.fmt.sampleRate, N = 512, cut = cutHz || 3500, n = Math.floor(c.dataLen / 2);
  let hi = 0, all = 0, frames = 0;
  const x = new Float64Array(N);
  // Lấy tối đa khoảng 400 khung đang nói, rải đều, cho nhanh
  const step = Math.max(N, Math.floor(n / 400 / N) * N);
  for (let s = 0; s + N <= n; s += step) {
    let e = 0;
    for (let i = 0; i < N; i++) { const v = wav.readInt16LE(c.dataOff + (s + i) * 2) / 32768; e += v * v; x[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); }
    if (Math.sqrt(e / N) < 0.02) continue;
    const p = fftPow(x);
    for (let k = 1; k < N / 2; k++) { all += p[k]; if (k * sr / N >= cut) hi += p[k]; }
    frames++;
  }
  return { frames, ratio: all > 0 ? hi / all : 0 };
}
// true khi đủ khung đang nói mà gần như không có âm cao
function isNarrowband(hb) { return Boolean(hb && hb.frames >= 20 && hb.ratio < 0.003); }

// ---------- Đọc JSON của whisper-cli (-ojf) ----------
// Gom token thành từ: token bắt đầu bằng dấu cách mở một từ mới; dấu câu dính vào từ trước. Bỏ token đặc biệt [_BEG_], [_TT_…], [BLANK_AUDIO].
// Bỏ nhãn không phải lời nói ("(inaudible)", "[ Inaudible ]", "*laughs*") và đoạn lặp y hệt đoạn ngay trước (Whisper hay lặp khi nghe không ra).
const NHAN_RE = /^\s*(\([^)]*\)|\[[^\]]*\]|\*[^*]*\*)\s*[.,!?]*\s*$/;
const segKey = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function parseWhisperJson(json) {
  const all = Array.isArray(json && json.transcription) ? json.transcription : [];
  let lap = 0, prevKey = '';
  const segs = all.filter(seg => {
    const t = String(seg && seg.text || '');
    if (NHAN_RE.test(t)) return false;
    const key = segKey(t);
    if (key && key === prevKey) { lap++; return false; }
    if (key) prevKey = key;
    return true;
  });
  const words = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const clean = cur.raw.trim();
    const bare = clean.toLowerCase().replace(/^[^a-z0-9$%']+|[^a-z0-9%']+$/g, '');
    if (bare && !NHAN_RE.test(clean)) words.push({ w: clean, bare, start: cur.start, end: cur.end, p: Math.round(cur.minP * 1000) / 1000 });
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
  const text = segs.map(s => String(s.text || '')).join('').replace(/\s*(\([^)]*\)|\[[^\]]*\]|\*[^*]*\*)/g, '').replace(/\s+/g, ' ').trim();
  return { text, words, lap };
}

// ---------- Số liệu nói ----------
// opts.prof (energyProfile): khoảng trống mà bản ghi vẫn có tiếng nói là chỗ Whisper bỏ sót (boSot), không phải ngập ngừng.
function speechMetrics(words, opts) {
  const o = opts || {};
  const pauseMs = o.pauseMs || 1000;
  const lowP = o.lowP === undefined ? 0.5 : o.lowP;
  const ws = Array.isArray(words) ? words : [];
  const thucTu = ws.filter(w => !FILLERS.has(w.bare));
  const giayNoi = ws.length ? Math.max(0, (ws[ws.length - 1].end - ws[0].start) / 1000) : 0;
  const boSot = o.prof ? missedSpans(ws, o.prof) : [];
  const khoangLang = [];
  for (let i = 1; i < ws.length; i++) {
    const a = ws[i - 1].end, b = ws[i].start, gap = b - a;
    if (gap < pauseMs) continue;
    if (o.prof && voicedFrac(o.prof, a, b) >= 0.5) continue;   // đang có tiếng nói: không phải ngập ngừng
    khoangLang.push({ sau: ws[i - 1].w, giay: Math.round(gap / 100) / 10 });
  }
  // Tốc độ chỉ tính trên phần Whisper nghe được
  const t0 = ws.length ? ws[0].start / 1000 : 0, t1 = ws.length ? ws[ws.length - 1].end / 1000 : 0;
  const sotTrong = boSot.reduce((t, s) => t + Math.max(0, Math.min(s.den, t1) - Math.max(s.tu, t0)), 0);
  const giayNghe = Math.max(0, giayNoi - sotTrong);
  const tuDem = ws.filter(w => FILLERS.has(w.bare)).map(w => w.bare);
  // Bỏ qua từ mà Whisper chỉ lưỡng lự cách VIẾT (a.m./am, số/chữ, $, %), không phải do phát âm
  const chiLaCachViet = w => /\d|[$%]|^[a-z]\.[a-z]\.?$/i.test(w.w.replace(/[,!?;:]+$/, ''));
  const tuChuaRo = thucTu.filter(w => w.p < lowP && !chiLaCachViet(w)).map(w => ({ w: w.w, p: w.p }));
  return {
    soTu: thucTu.length,
    giayNoi: Math.round(giayNoi * 10) / 10,
    tuMoiPhut: giayNghe >= 3 ? Math.round(thucTu.length / (giayNghe / 60)) : 0,
    khoangLang,
    tuDem,
    tuChuaRo,
    boSot,
  };
}

// ---------- Số liệu nói khi bản chữ không có mốc thời gian từng từ (Gemini nghe bản ghi) ----------
// Thời gian nói và chỗ ngừng lấy từ độ to bản ghi (energyProfile); số từ và từ đệm lấy từ bản chữ;
// unclear: các từ mà người nghe (Gemini) báo là nghe chưa chắc.
const tokBare = w => String(w || '').toLowerCase().replace(/^[^a-z0-9$%']+|[^a-z0-9%']+$/g, '');
function textWords(text, unclear) {
  const ro = new Set((unclear || []).map(tokBare).filter(Boolean));
  return String(text || '').split(/\s+/).filter(Boolean).map(w => ({ w, p: ro.has(tokBare(w)) ? 0.3 : 1 }));
}
function metricsFromText(text, prof, unclear, opts) {
  const o = opts || {};
  const pauseMs = o.pauseMs || 1000;
  const toks = String(text || '').split(/\s+/).filter(Boolean).map(w => ({ w, bare: tokBare(w) })).filter(t => t.bare);
  const thucTu = toks.filter(t => !FILLERS.has(t.bare));
  const tuDem = toks.filter(t => FILLERS.has(t.bare)).map(t => t.bare);
  let giayNoi = 0;
  const khoangLang = [];
  if (prof && prof.rms.length) {
    const on = prof.rms.map(v => v >= prof.nguong);
    const first = on.indexOf(true), last = on.lastIndexOf(true);
    if (first >= 0) {
      giayNoi = (last - first + 1) * prof.frameMs / 1000;
      // Chuỗi khung im lặng dài từ pauseMs trở lên nằm giữa lúc bắt đầu và lúc kết thúc nói
      let run = 0;
      for (let i = first; i <= last + 1; i++) {
        if (i <= last && !on[i]) { run++; continue; }
        if (run * prof.frameMs >= pauseMs) khoangLang.push({ luc: Math.round((i - run) * prof.frameMs / 100) / 10, giay: Math.round(run * prof.frameMs / 100) / 10 });
        run = 0;
      }
    }
  }
  const ro = new Set((unclear || []).map(tokBare).filter(Boolean));
  const daCo = new Set();
  const tuChuaRo = thucTu.filter(t => ro.has(t.bare) && !daCo.has(t.bare) && daCo.add(t.bare)).map(t => ({ w: t.w, p: 0.3 }));
  return {
    soTu: thucTu.length,
    giayNoi: Math.round(giayNoi * 10) / 10,
    tuMoiPhut: giayNoi >= 3 ? Math.round(thucTu.length / (giayNoi / 60)) : 0,
    khoangLang,
    tuDem,
    tuChuaRo,
    boSot: [],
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
  const threads = Math.max(2, Math.min(8, (os.cpus() || []).length));
  const prof = energyProfile(wav, 100), han = hanChoMs(info.seconds);
  async function chay(cach) {
    try { fs.unlinkSync(base + '.json'); } catch (e) { /* chưa có */ }
    const r = await run(w.exe, whisperArgs(w.model, base, threads, cach), han);
    if (r.timedOut) return { error: 'Whisper chạy quá ' + Math.round(han / 60000) + ' phút, có thể máy đang bận' };
    let json;
    try { json = JSON.parse(fs.readFileSync(base + '.json', 'utf8')); }
    catch (e) { return { error: 'Whisper không trả kết quả: ' + (r.err || r.out).trim().split(/\r?\n/).slice(-3).join(' ') }; }
    const p = parseWhisperJson(json);
    p.sot = missedSeconds(missedSpans(p.words, prof));
    return p;
  }
  try {
    // nhanh (chia câu cả bài nghe): giải mã một nhánh trước. Kiểu 5 nhánh gặp nhạc cuối bài thì thử đi thử lại, đoạn 94 giây mất hơn 7 phút
    let p = await chay(o.nhanh ? 'nhanh' : 'chinh');
    if (p.error) return { ok: false, error: p.error };
    let chayLai = false;
    // Bỏ sót từ 3 giây có tiếng nói trở lên, hoặc lặp câu: chạy lại một lần kiểu giải mã khác, lấy bản sót ít hơn
    if (o.retry !== false && (p.sot >= 3 || p.lap >= 2)) {
      chayLai = true;
      const p2 = await chay(o.nhanh ? 'chinh' : 'lai');
      if (!p2.error && (p2.sot < p.sot || (p2.sot === p.sot && p2.lap < p.lap))) p = p2;
    }
    const metrics = speechMetrics(p.words, { prof });
    const hb = highBandRatio(wav);
    if (isNarrowband(hb)) metrics.bangHep = true;   // micro kiểu điện thoại: báo người học, dặn AI chấm đừng tin bản chữ
    return { ok: true, text: p.text, words: p.words, metrics, seconds: Math.round(info.seconds * 10) / 10, ms: Date.now() - t0, model: w.modelName, chayLai };
  } finally {
    [base + '.wav', base + '.json'].forEach(f => { try { fs.unlinkSync(f); } catch (e) { /* đã xóa */ } });
  }
}
// Tham số whisper-cli. Không đưa prompt nào (kể cả prompt giữ từ đệm: nó làm Whisper bỏ qua cả đoạn dài),
// không dựa vào chữ của đoạn trước (-mc 0) để khỏi lặp câu khi nghe không ra. Lần chạy lại dùng giải mã tham lam (beam 1).
function whisperArgs(model, base, threads, cach) {
  const args = ['-m', model, '-f', base + '.wav', '-l', 'en', '-t', String(threads), '-ojf', '-of', base, '-np', '-mc', '0'];
  if (cach === 'lai' || cach === 'nhanh') args.push('-bs', '1', '-bo', '1');
  if (cach === 'nhanh') args.push('-nf');
  return args;
}

module.exports = { findWhisper, transcribe, hanChoMs, parseWhisperJson, speechMetrics, metricsFromText, textWords, wavInfo, energyProfile, voicedFrac, missedSpans, whisperArgs, highBandRatio, isNarrowband, FILLERS };
