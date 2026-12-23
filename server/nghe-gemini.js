/* Nghe bản ghi Speaking: mặc định Gemini (qua agy, dùng công cụ đọc file) nghe và chép nguyên văn; lỗi thì lùi về Whisper trên máy.
   - Vì sao Gemini: Whisper small.en chạy trên CPU nghe giọng Việt và micro kiểu điện thoại (tai nghe Bluetooth) rất kém;
     thử ngày 29/11 Gemini chép đúng nguyên văn và còn giữ lỗi đọc mà Whisper tự sửa.
   - Gemini không cho mốc thời gian từng từ: thời gian nói, chỗ ngừng lấy từ độ to bản ghi (whisper.js: energyProfile, metricsFromText).
   - File WAV đặt tạm trong thư mục làm việc riêng của hàng đợi agy, xóa ngay khi xong.
   - Không bao giờ đưa đoạn văn gốc hay câu hỏi vào prompt (prompts.js: transcribe_audio). */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const W = require('./whisper.js');
const { TASKS } = require('./prompts.js');

const MAX_WAV_BYTES = 8 * 1024 * 1024;
// Có tiếng nói dưới mức này (mili giây) thì không gửi Gemini: gần như im lặng dễ làm nó bịa chữ
const MIN_VOICED_MS = 500;

async function transcribeGemini(wav, o) {
  const { queue, model } = o;
  if (!Buffer.isBuffer(wav) || wav.length > MAX_WAV_BYTES) throw new Error('Bản ghi quá dài hoặc không hợp lệ');
  const info = W.wavInfo(wav);
  if (!info) throw new Error('Không phải file WAV PCM');
  if (info.sampleRate !== 16000 || info.channels !== 1 || info.bits !== 16) throw new Error('WAV phải là 16 kHz, mono, 16-bit');
  const t0 = Date.now();
  const prof = W.energyProfile(wav, 100);
  const coTieng = prof ? prof.rms.filter(v => v >= prof.nguong).length * prof.frameMs : 0;
  let out = { text: '', unclear: [] };
  if (coTieng >= MIN_VOICED_MS) {
    const file = 'ghi-' + crypto.randomBytes(6).toString('hex') + '.wav';
    const full = path.join(queue.cwd, file);
    fs.mkdirSync(queue.cwd, { recursive: true });
    fs.writeFileSync(full, wav);
    try {
      const spec = TASKS.transcribe_audio;
      const input = { file };
      out = await queue.enqueue({ kind: 'transcribe_audio', tier: spec.tier, priority: 'high', toolsOk: true, prompt: spec.prompt(input), validate: x => spec.validate(x, input) });
    } finally {
      try { fs.unlinkSync(full); } catch (e) { /* đã xóa */ }
    }
  }
  const metrics = W.metricsFromText(out.text, prof, out.unclear);
  if (W.isNarrowband(W.highBandRatio(wav))) metrics.bangHep = true;
  return { ok: true, engine: 'gemini', text: out.text, words: W.textWords(out.text, out.unclear), metrics, seconds: Math.round(info.seconds * 10) / 10, ms: Date.now() - t0, model: model || '' };
}

// engine: 'gemini' | 'whisper'. Gemini lỗi (hết lượt, không mở được file…) thì dùng Whisper và ghi lý do vào fallback.
async function transcribeBest(wav, o) {
  const opts = o || {};
  const whisper = opts.whisper || W;
  let fallback = '';
  // Hàng đợi nghe đang báo hết lượt: thử lại Gemini sau 10 phút (người dùng có thể đã đổi tài khoản Antigravity)
  const q = opts.queue;
  if (q && q.state === 'het_luot' && typeof q.retry === 'function' && Date.now() - (q.hetLuotLuc || (q.hetLuotLuc = Date.now())) > 10 * 60000) { q.hetLuotLuc = 0; q.retry(); }
  if (q && q.state !== 'het_luot') q.hetLuotLuc = 0;
  if (opts.engine === 'gemini' && opts.queue) {
    try { return await transcribeGemini(wav, opts); } catch (e) { fallback = e.message || String(e); }
  }
  const r = await whisper.transcribe(wav, opts.settings || {}, { nhanh: Boolean(opts.nhanh) });
  r.engine = 'whisper';
  if (fallback) {
    r.fallback = fallback;
    if (!r.ok) r.error = 'Gemini: ' + fallback + ' · Whisper: ' + (r.error || 'lỗi');
  }
  return r;
}

// Chấm Speaking có nghe giọng: chép bản ghi đã lưu của từng phần (recordings/<attemptId>-<i>.webm) vào thư mục làm việc
// của agy với tên tạm, trả input kèm audioFiles (tên file hoặc null theo từng phần) và hàm dọn file.
// Phần nào không có bản ghi thì null: phần đó chấm theo chữ như cũ.
function ganBanGhi(input, o) {
  const parts = Array.isArray(input && input.parts)
    ? input.parts
    : (input && input.attemptId ? [{}] : []);
  const tag = crypto.randomBytes(5).toString('hex');
  const made = [];
  const audioFiles = parts.map((p, i) => {
    const src = o.recordingPath(o.recDir, input && input.attemptId, i);
    if (!src || !fs.existsSync(src)) return null;
    const name = 'cham-' + tag + '-' + i + '.webm';
    const dst = path.join(o.cwd, name);
    fs.mkdirSync(o.cwd, { recursive: true });
    fs.copyFileSync(src, dst);
    made.push(dst);
    return name;
  });
  return {
    input: Object.assign({}, input, { audioFiles }),
    count: made.length,
    cleanup() { made.forEach(f => { try { fs.unlinkSync(f); } catch (e) { /* đã xóa */ } }); },
  };
}

// Dọn file ghi âm tạm còn sót (server bị tắt giữa lúc Gemini đang nghe hoặc đang chấm thì finally không kịp chạy).
// Chỉ xóa file đúng mẫu tên tạm (ghi-<hex>.wav, cham-<hex>-<i>.webm) và đã cũ hơn maxAgeMs. Trả số file đã xóa.
function donFileTam(dir, maxAgeMs, now) {
  let n = 0;
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return 0; }
  const t = now || Date.now();
  names.filter(f => /^ghi-[a-f0-9]{6,32}\.wav$/.test(f) || /^cham-[a-f0-9]{6,32}-\d{1,2}\.webm$/.test(f) || /^sach-[a-f0-9]{6,32}\.pdf$/.test(f)).forEach(f => {
    const full = path.join(dir, f);
    try { if (t - fs.statSync(full).mtimeMs > maxAgeMs) { fs.unlinkSync(full); n++; } } catch (e) { /* bỏ qua */ }
  });
  return n;
}

// Công cụ nghe đang dùng: Gemini khi chọn Gemini và có agy, còn lại Whisper
function pickEngine(settings, agyOk) {
  return settings && settings.asrEngine === 'whisper' ? 'whisper' : (agyOk ? 'gemini' : 'whisper');
}

module.exports = { transcribeGemini, transcribeBest, pickEngine, ganBanGhi, donFileTam, MIN_VOICED_MS };
