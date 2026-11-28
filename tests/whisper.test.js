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

t('không bao giờ đưa đoạn văn gốc vào prompt (chỉ có prompt giữ từ đệm)', () => {
  assert.ok(/um/i.test(W.FILLER_PROMPT) && !/library|welcome/i.test(W.FILLER_PROMPT));
});

console.log(pass + ' test Whisper đạt, ' + fail + ' test lỗi');
if (fail) process.exitCode = 1;
