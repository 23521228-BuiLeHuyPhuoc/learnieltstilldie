/* Whisper (server/whisper.js): đọc JSON đầy đủ của whisper-cli, gom token thành từ, số liệu nói, kiểm header WAV.
   Dữ liệu mẫu theo đúng dạng whisper-cli -ojf trả về (lấy từ một lần chạy thật), không chạy Whisper. */
'use strict';
const assert = require('assert');
const W = require('../server/whisper.js');
const C = require('../js/core.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}
const tok = (text, from, to, p) => ({ text, offsets: { from, to }, p, id: 1 });
const MAU = {
  transcription: [
    { text: ' Well, um, I usually go there.', tokens: [
      tok('[_BEG_]', 0, 0, 0.6), tok(' Well', 120, 390, 0.93), tok(',', 410, 430, 0.97), tok(' um', 840, 840, 0.94), tok(',', 870, 1050, 0.86),
      tok(' I', 1050, 1140, 0.99), tok(' us', 1150, 1500, 0.99), tok('ually', 1500, 1890, 0.42), tok(' go', 3400, 3600, 0.99), tok(' there', 3600, 3900, 0.98), tok('.', 3900, 3950, 0.99), tok('[_TT_195]', 3950, 3950, 0.5),
    ] },
    { text: ' [BLANK_AUDIO]', tokens: [tok(' [BLANK_AUDIO]', 4000, 5000, 0.9)] },
    { text: ' It opens at 9 a.m.', tokens: [tok(' It', 5100, 5300, 0.99), tok(' opens', 5300, 5700, 0.99), tok(' at', 5700, 5800, 0.99), tok(' 9', 5800, 6000, 0.97), tok(' a', 6000, 6100, 0.3), tok('.', 6100, 6150, 0.9), tok('m', 6150, 6200, 0.9), tok('.', 6200, 6250, 0.9)] },
  ],
};

t('gom token thành từ, dấu câu dính từ trước, bỏ token đặc biệt và [BLANK_AUDIO]', () => {
  const r = W.parseWhisperJson(MAU);
  assert.deepStrictEqual(r.words.map(w => w.w), ['Well,', 'um,', 'I', 'usually', 'go', 'there.', 'It', 'opens', 'at', '9', 'a.m.']);
  assert.strictEqual(r.text, 'Well, um, I usually go there. It opens at 9 a.m.');
  const usually = r.words.find(w => w.w === 'usually');
  assert.deepStrictEqual([usually.start, usually.end, usually.p], [1150, 1890, 0.42]);   // độ tin cậy = token kém nhất
  assert.strictEqual(r.words.find(w => w.w === 'a.m.').p, 0.3);
});

t('số liệu nói: từ/phút, khoảng lặng ≥ 1 giây, từ đệm, từ nghe chưa rõ', () => {
  const r = W.parseWhisperJson(MAU);
  const s = W.speechMetrics(r.words);
  assert.strictEqual(s.soTu, 10);                       // không tính "um"
  assert.strictEqual(s.giayNoi, 6.1);                   // 0,12 s → 6,25 s
  assert.strictEqual(s.tuMoiPhut, Math.round(10 / (6.1 / 60)));
  assert.deepStrictEqual(s.khoangLang, [{ sau: 'usually', giay: 1.5 }, { sau: 'there.', giay: 1.2 }]);
  assert.deepStrictEqual(s.tuDem, ['um']);
  assert.deepStrictEqual(s.tuChuaRo.map(x => x.w), ['usually']);   // "a.m." p thấp chỉ vì lưỡng lự cách viết, không tính
});

t('hạn chờ: bản ghi ngắn 3 phút, đoạn băng 110 giây lúc máy bận được chờ lâu hơn', () => {
  assert.deepStrictEqual([W.hanChoMs(5), W.hanChoMs(110), W.hanChoMs()], [180000, 660000, 180000]);
});
t('nói quá ngắn thì không tính tốc độ', () => {
  const s = W.speechMetrics([{ w: 'Hi', bare: 'hi', start: 0, end: 500, p: 1 }]);
  assert.strictEqual(s.tuMoiPhut, 0);
});

t('header WAV: nhận đúng WAV 16 kHz mono do trình duyệt tạo, từ chối file khác', () => {
  const wav = Buffer.from(C.encodeWav16(new Float32Array(16000), 16000));
  assert.deepStrictEqual(W.wavInfo(wav), { sampleRate: 16000, channels: 1, bits: 16, seconds: 1 });
  assert.strictEqual(W.wavInfo(Buffer.from('không phải wav, chỉ là chữ thôi nhé, đủ dài để qua 44 byte đầu tiên')), null);
  const webm = Buffer.alloc(64); webm.writeUInt32BE(0x1A45DFA3, 0);
  assert.strictEqual(W.wavInfo(webm), null);
});

t('không đưa prompt nào cho Whisper (prompt từ đệm làm nó bỏ qua cả đoạn), không dựa vào chữ đoạn trước', () => {
  const a = W.whisperArgs('m.bin', 'x', 8, 'chinh');
  assert.ok(!a.includes('--prompt'));
  assert.deepStrictEqual(a.slice(a.indexOf('-mc'), a.indexOf('-mc') + 2), ['-mc', '0']);
  assert.ok(!a.includes('-bs'));
  const b = W.whisperArgs('m.bin', 'x', 8, 'lai');
  assert.ok(!b.includes('--prompt') && b.includes('-bs') && b[b.indexOf('-bs') + 1] === '1');
  const n = W.whisperArgs('m.bin', 'x', 8, 'nhanh');
  assert.ok(n.includes('-nf') && n[n.indexOf('-bs') + 1] === '1' && !b.includes('-nf'), 'chia câu cả bài: không thử lại nhiều lần ở chỗ nhạc');
});

t('bỏ nhãn (inaudible) / [ Inaudible ] và đoạn lặp y hệt đoạn trước', () => {
  const r = W.parseWhisperJson({ transcription: [
    { text: ' Attention, passengers waiting.', tokens: [tok(' Attention', 0, 600, 0.9), tok(',', 600, 650, 0.9), tok(' passengers', 700, 1400, 0.9), tok(' waiting', 1400, 2000, 0.9), tok('.', 2000, 2050, 0.9)] },
    { text: ' (inaudible)', tokens: [tok(' (', 3000, 3100, 0.5), tok('in', 3100, 3200, 0.5), tok('aud', 3200, 3300, 0.5), tok('ible', 3300, 3400, 0.5), tok(')', 3400, 3500, 0.5)] },
    { text: ' We are at the station.', tokens: [tok(' We', 4000, 4200, 0.9), tok(' are', 4200, 4400, 0.9), tok(' at', 4400, 4500, 0.9), tok(' the', 4500, 4600, 0.9), tok(' station', 4600, 5000, 0.9), tok('.', 5000, 5050, 0.9)] },
    { text: ' We are at the station.', tokens: [tok(' We', 5100, 5200, 0.9), tok(' are', 5200, 5300, 0.9), tok(' at', 5300, 5400, 0.9), tok(' the', 5400, 5500, 0.9), tok(' station', 5500, 5900, 0.9), tok('.', 5900, 5950, 0.9)] },
    { text: ' [ Inaudible ]', tokens: [tok(' [', 6000, 6100, 0.5), tok(' In', 6100, 6200, 0.5), tok('aud', 6200, 6300, 0.5), tok('ible', 6300, 6400, 0.5), tok(' ]', 6400, 6500, 0.5)] },
    { text: ' Thanks (laughs).', tokens: [tok(' Thanks', 7000, 7400, 0.9), tok(' (', 7400, 7450, 0.5), tok('laughs', 7450, 7600, 0.5), tok(').', 7600, 7700, 0.5)] },
  ] });
  assert.strictEqual(r.text, 'Attention, passengers waiting. We are at the station. Thanks.');
  assert.deepStrictEqual(r.words.map(w => w.w), ['Attention,', 'passengers', 'waiting.', 'We', 'are', 'at', 'the', 'station.', 'Thanks']);
  assert.strictEqual(r.lap, 1);
});

// WAV giả: các đoạn [giây bắt đầu, giây kết thúc] có "tiếng nói" (sóng sin to), còn lại gần im lặng
function wavGia(giay, doanCoTieng) {
  const sr = 16000, x = new Float32Array(giay * sr);
  for (let i = 0; i < x.length; i++) {
    const t = i / sr;
    const noi = doanCoTieng.some(([a, b]) => t >= a && t < b);
    x[i] = noi ? 0.2 * Math.sin(2 * Math.PI * 220 * t) : 0.002 * Math.sin(2 * Math.PI * 50 * t);
  }
  return Buffer.from(C.encodeWav16(x, sr));
}
const tu = (w, s, e) => ({ w, bare: w.toLowerCase().replace(/[^a-z0-9']/g, ''), start: s * 1000, end: e * 1000, p: 0.9 });

t('đo độ to: biết chỗ có tiếng nói; Whisper bỏ sót chỗ có tiếng thì báo boSot, không tính là ngập ngừng', () => {
  // Nói liên tục 0–20 s, Whisper chỉ ra chữ 0–5 s và 18–20 s (giống bản ghi 29/11: sót 23 giây)
  const wav = wavGia(22, [[0, 20]]);
  const prof = W.energyProfile(wav, 100);
  assert.strictEqual(prof.rms.length, 220);
  assert.ok(W.voicedFrac(prof, 0, 20000) > 0.95);
  assert.ok(W.voicedFrac(prof, 20000, 22000) < 0.05);
  const words = [tu('Attention,', 0.2, 1), tu('passengers', 1.1, 2), tu('police.', 2.2, 5), tu('help', 18.2, 18.8), tu('you.', 18.9, 19.6)];
  const s = W.speechMetrics(words, { prof });
  assert.deepStrictEqual(s.boSot, [{ tu: 5, den: 18.2 }]);
  assert.deepStrictEqual(s.khoangLang, []);                       // 13 giây "im lặng" kia thật ra đang nói
  assert.strictEqual(s.tuMoiPhut, Math.round(5 / ((19.4 - 13.2) / 60)));   // tốc độ chỉ tính phần nghe được
  // Ngừng thật (bản ghi im lặng) thì vẫn là ngập ngừng
  const wav2 = wavGia(10, [[0, 3], [5.5, 9]]);
  const s2 = W.speechMetrics([tu('I', 0.2, 0.5), tu('think', 0.6, 2.8), tu('so.', 5.6, 8.8)], { prof: W.energyProfile(wav2, 100) });
  assert.deepStrictEqual(s2.khoangLang, [{ sau: 'think', giay: 2.8 }]);
  assert.deepStrictEqual(s2.boSot, []);
  // Không ra chữ nào mà có tiếng: cả bản ghi là bỏ sót; im lặng hoàn toàn thì không
  assert.deepStrictEqual(W.missedSpans([], W.energyProfile(wavGia(4, [[0.5, 3.5]]), 100)), [{ tu: 0, den: 4 }]);
  assert.deepStrictEqual(W.missedSpans([], W.energyProfile(wavGia(4, []), 100)), []);
  // Không có số đo độ to thì như cũ
  assert.deepStrictEqual(W.speechMetrics(words).boSot, []);
});

t('micro kiểu điện thoại (mất âm trên 3,5 kHz, như tai nghe Bluetooth rảnh tay) bị nhận ra', () => {
  const sr = 16000, giay = 3;
  const tao = (tanSo) => {
    const x = new Float32Array(giay * sr);
    for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = tanSo.reduce((a, [f, amp]) => a + amp * Math.sin(2 * Math.PI * f * t), 0); }
    return Buffer.from(C.encodeWav16(x, sr));
  };
  const rong = W.highBandRatio(tao([[200, 0.15], [800, 0.15], [2500, 0.05], [5000, 0.03]]));   // giọng thu bằng micro thường: có âm cao
  const hep = W.highBandRatio(tao([[200, 0.15], [800, 0.15], [2500, 0.05]]));                   // chỉ còn dải điện thoại
  assert.ok(rong.frames >= 20 && hep.frames >= 20);
  assert.ok(rong.ratio > 0.01, 'micro thường: ' + rong.ratio);
  assert.ok(hep.ratio < 0.003, 'băng hẹp: ' + hep.ratio);
  assert.strictEqual(W.isNarrowband(rong), false);
  assert.strictEqual(W.isNarrowband(hep), true);
  // Im lặng / quá ít tiếng nói thì không kết luận
  assert.strictEqual(W.isNarrowband(W.highBandRatio(tao([[100, 0.001]]))), false);
});

t('số liệu nói từ bản chữ không có mốc thời gian (Gemini): thời gian nói và chỗ ngừng lấy từ độ to bản ghi', () => {
  // Nói 0,5–4 s, ngừng 4–6 s, nói 6–9,5 s, im lặng tới 10 s
  const prof = W.energyProfile(wavGia(10, [[0.5, 4], [6, 9.5]]), 100);
  const s = W.metricsFromText('Well, um, I usually go to the library. Uh, it is quiet.', prof, ['libary', 'quiet']);
  assert.strictEqual(s.soTu, 10);                                   // không tính um, uh
  assert.deepStrictEqual(s.tuDem, ['um', 'uh']);
  assert.strictEqual(s.giayNoi, 9);                                 // 0,5 → 9,5 s
  assert.strictEqual(s.tuMoiPhut, Math.round(10 / (9 / 60)));
  assert.deepStrictEqual(s.khoangLang, [{ luc: 4, giay: 2 }]);
  assert.deepStrictEqual(s.tuChuaRo, [{ w: 'quiet.', p: 0.3 }]);    // chỉ từ có trong bản chữ
  assert.deepStrictEqual(s.boSot, []);
  // Không có tiếng nói: không có thời gian nói
  const im = W.metricsFromText('', W.energyProfile(wavGia(3, []), 100), []);
  assert.deepStrictEqual([im.soTu, im.giayNoi, im.tuMoiPhut, im.khoangLang.length], [0, 0, 0, 0]);
  // Từng từ kèm độ tin cậy cho đối chiếu Q1–2: từ nghe chưa chắc có p thấp
  assert.deepStrictEqual(W.textWords('It is quiet.', ['quiet']), [{ w: 'It', p: 1 }, { w: 'is', p: 1 }, { w: 'quiet.', p: 0.3 }]);
});

console.log(pass + ' test Whisper đạt, ' + fail + ' test lỗi');
if (fail) process.exitCode = 1;
