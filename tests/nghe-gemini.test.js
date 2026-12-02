/* Nghe bản ghi Speaking (server/nghe-gemini.js): Gemini qua hàng đợi agy, lỗi thì lùi về Whisper.
   Dùng hàng đợi agy giả và Whisper giả, không gọi AI thật. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const N = require('../server/nghe-gemini.js');
const { TASKS } = require('../server/prompts.js');
const C = require('../js/core.js');

let pass = 0, fail = 0;
const pending = [];
function t(name, fn) {
  pending.push(Promise.resolve().then(fn).then(() => { pass++; console.log('✓ ' + name); }, e => { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }));
}

function wavGia(giay, doanCoTieng) {
  const sr = 16000, x = new Float32Array(giay * sr);
  for (let i = 0; i < x.length; i++) {
    const tt = i / sr;
    const noi = doanCoTieng.some(([a, b]) => tt >= a && tt < b);
    x[i] = noi ? 0.2 * Math.sin(2 * Math.PI * 220 * tt) + 0.03 * Math.sin(2 * Math.PI * 5000 * tt) : 0.002 * Math.sin(2 * Math.PI * 50 * tt);
  }
  return Buffer.from(C.encodeWav16(x, sr));
}
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nghe-gemini-test-'));

// Hàng đợi agy giả: ghi lại việc được gửi, kiểm file ghi âm có thật trong thư mục làm việc, trả lời như Gemini
function hangDoiGia(cwd, traLoi) {
  const q = { cwd, jobs: [] };
  q.enqueue = async job => {
    const m = job.prompt.match(/"(ghi-[a-f0-9]+\.wav)"/);
    q.jobs.push({ job, file: m && m[1], fileExists: Boolean(m && fs.existsSync(path.join(cwd, m[1]))) });
    const raw = typeof traLoi === 'function' ? traLoi(job) : traLoi;
    return job.validate ? job.validate(raw) : raw;
  };
  return q;
}
const whisperGia = text => ({ calls: 0, transcribe(wav) { this.calls++; return Promise.resolve({ ok: true, text, words: [], metrics: { soTu: 1 }, seconds: 1, ms: 5, model: 'ggml-small.en.bin' }); } });

t('Gemini nghe: file WAV đặt tạm trong thư mục agy rồi xóa, prompt không chứa đoạn văn, số liệu từ độ to bản ghi', async () => {
  const cwd = tmpDir();
  const q = hangDoiGia(cwd, { heard: true, text: 'Attention, um, passengers waiting for the train.', unclear: ['passengers', 'không có trong bài'] });
  const r = await N.transcribeGemini(wavGia(6, [[0.5, 5.5]]), { queue: q, kind: 's_q12', model: 'gemini-4-hydrogen-medium' });
  assert.strictEqual(q.jobs.length, 1);
  const { job, file, fileExists } = q.jobs[0];
  assert.ok(fileExists, 'file ghi âm phải có trong thư mục agy lúc Gemini nghe');
  assert.ok(!fs.existsSync(path.join(cwd, file)), 'nghe xong phải xóa file');
  assert.strictEqual(job.kind, 'transcribe_audio');
  assert.strictEqual(job.priority, 'high');
  assert.strictEqual(job.toolsOk, true);
  assert.ok(job.prompt.includes('reading a short text aloud') && /never fix grammar/i.test(job.prompt));
  assert.deepStrictEqual([r.ok, r.engine, r.text, r.model], [true, 'gemini', 'Attention, um, passengers waiting for the train.', 'gemini-4-hydrogen-medium']);
  assert.strictEqual(r.metrics.soTu, 6);
  assert.deepStrictEqual(r.metrics.tuDem, ['um']);
  assert.strictEqual(r.metrics.giayNoi, 5);
  assert.deepStrictEqual(r.metrics.tuChuaRo.map(x => x.w), ['passengers']);
  assert.strictEqual(r.words.find(w => w.w === 'passengers').p, 0.3);
  assert.ok(!r.metrics.bangHep);
});

t('bản ghi gần như im lặng: không gửi Gemini (tránh bịa chữ), trả bản chữ rỗng', async () => {
  const q = hangDoiGia(tmpDir(), { heard: true, text: 'bịa' });
  const r = await N.transcribeGemini(wavGia(3, []), { queue: q, kind: 's_q11' });
  assert.strictEqual(q.jobs.length, 0);
  assert.deepStrictEqual([r.ok, r.engine, r.text], [true, 'gemini', '']);
});

t('Gemini lỗi (hết lượt, không mở được file) thì lùi về Whisper và ghi lý do; chọn Whisper thì không gọi Gemini', async () => {
  const cwd = tmpDir();
  const q = hangDoiGia(cwd, () => { throw new Error('Tài khoản Antigravity này hết lượt'); });
  const w = whisperGia('from whisper');
  const r = await N.transcribeBest(wavGia(4, [[0.5, 3.5]]), { engine: 'gemini', queue: q, kind: 's_q11', whisper: w });
  assert.deepStrictEqual([r.ok, r.engine, r.text, w.calls], [true, 'whisper', 'from whisper', 1]);
  assert.ok(/hết lượt/.test(r.fallback));
  assert.deepStrictEqual(fs.readdirSync(cwd), [], 'lỗi cũng phải xóa file ghi âm');
  // Gemini trả heard:false (không nghe được file) cũng lùi về Whisper
  const q2 = hangDoiGia(tmpDir(), { heard: false, text: '' });
  const r2 = await N.transcribeBest(wavGia(4, [[0.5, 3.5]]), { engine: 'gemini', queue: q2, whisper: whisperGia('w2') });
  assert.deepStrictEqual([r2.engine, r2.text], ['whisper', 'w2']);
  assert.ok(/không mở được file/.test(r2.fallback));
  // Cài đặt chọn Whisper
  const q3 = hangDoiGia(tmpDir(), { heard: true, text: 'x' });
  const r3 = await N.transcribeBest(wavGia(2, [[0, 2]]), { engine: 'whisper', queue: q3, whisper: whisperGia('w3') });
  assert.deepStrictEqual([q3.jobs.length, r3.engine, r3.text, r3.fallback], [0, 'whisper', 'w3', undefined]);
  // WAV hỏng: Gemini từ chối, Whisper nhận việc báo lỗi
  const r4 = await N.transcribeBest(Buffer.from('khong phai wav'), { engine: 'gemini', queue: hangDoiGia(tmpDir(), {}), whisper: { transcribe: () => Promise.resolve({ ok: false, error: 'Không phải file WAV PCM' }) } });
  assert.strictEqual(r4.ok, false);
  assert.ok(/Gemini: .*WAV.*Whisper: /.test(r4.error));
});

t('hàng đợi nghe báo hết lượt: dùng Whisper ngay, quá 10 phút thì cho Gemini thử lại', async () => {
  const q = hangDoiGia(tmpDir(), { heard: true, text: 'gemini lại được rồi' });
  q.state = 'het_luot';
  let retried = 0;
  q.retry = () => { retried++; q.state = 'idle'; };
  const goc = q.enqueue;
  q.enqueue = job => (q.state === 'het_luot' ? Promise.reject(new Error('hết lượt')) : goc(job));
  const r1 = await N.transcribeBest(wavGia(3, [[0.5, 2.5]]), { engine: 'gemini', queue: q, whisper: whisperGia('w') });
  assert.deepStrictEqual([r1.engine, retried], ['whisper', 0]);
  q.hetLuotLuc = Date.now() - 11 * 60000;
  const r2 = await N.transcribeBest(wavGia(3, [[0.5, 2.5]]), { engine: 'gemini', queue: q, whisper: whisperGia('w') });
  assert.deepStrictEqual([r2.engine, r2.text, retried], ['gemini', 'gemini lại được rồi', 1]);
});

t('chấm có nghe giọng: chép bản ghi đã lưu vào thư mục agy, phần thiếu bản ghi là null, dọn file sau khi chấm', () => {
  const Rec = require('../server/recordings.js');
  const recDir = tmpDir(), cwd = tmpDir();
  fs.writeFileSync(path.join(recDir, 'abc123-0.webm'), Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3]));
  fs.writeFileSync(path.join(recDir, 'abc123-2.webm'), Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 4]));
  const input = { kind: 's_q57', attemptId: 'abc123', parts: [{}, {}, {}] };
  const g = N.ganBanGhi(input, { recDir, cwd, recordingPath: Rec.recordingPath });
  assert.strictEqual(g.count, 2);
  assert.ok(/^cham-[a-f0-9]{10}-0\.webm$/.test(g.input.audioFiles[0]) && g.input.audioFiles[1] === null && /-2\.webm$/.test(g.input.audioFiles[2]));
  assert.deepStrictEqual(fs.readFileSync(path.join(cwd, g.input.audioFiles[2])), fs.readFileSync(path.join(recDir, 'abc123-2.webm')));
  assert.ok(!('audioFiles' in input), 'không sửa input gốc');
  // Prompt nhận đúng tên file vừa chép
  assert.ok(TASKS.grade_speaking.prompt(Object.assign({ intro: '' }, g.input, { parts: [{ question: 'a', seconds: 15, transcript: 'x' }, { question: 'b', seconds: 15, transcript: 'y' }, { question: 'c', seconds: 30, transcript: 'z' }] })).includes('"' + g.input.audioFiles[0] + '"'));
  g.cleanup();
  assert.deepStrictEqual(fs.readdirSync(cwd), []);
  // Mã bài lạ (thoát thư mục) hoặc thiếu: không chép gì
  const g2 = N.ganBanGhi({ attemptId: '../abc123', parts: [{}] }, { recDir, cwd, recordingPath: Rec.recordingPath });
  assert.deepStrictEqual([g2.count, g2.input.audioFiles], [0, [null]]);
  assert.strictEqual(N.ganBanGhi({ parts: [{}] }, { recDir, cwd, recordingPath: Rec.recordingPath }).count, 0);
  // Task 1 bản ghi không có mảng parts (như grade_flow_retell): vẫn gắn được bản ghi index 0
  const gSingle = N.ganBanGhi({ attemptId: 'abc123', transcript: 'hello' }, { recDir, cwd, recordingPath: Rec.recordingPath });
  assert.strictEqual(gSingle.count, 1);
  assert.ok(/^cham-[a-f0-9]{10}-0\.webm$/.test(gSingle.input.audioFiles[0]));
  gSingle.cleanup();
  assert.deepStrictEqual(fs.readdirSync(cwd), []);
});

t('dọn file ghi âm tạm còn sót: chỉ file đúng mẫu tên tạm và đã cũ', () => {
  const d = tmpDir();
  const cu = Date.now() - 20 * 60000;
  for (const f of ['ghi-0437590671dd.wav', 'cham-7e3da00e75-0.webm', 'ghi-abcdef.wav', 'notes.txt', 'ghi-ZZZ.wav']) fs.writeFileSync(path.join(d, f), 'x');
  for (const f of ['ghi-0437590671dd.wav', 'cham-7e3da00e75-0.webm', 'notes.txt', 'ghi-ZZZ.wav']) fs.utimesSync(path.join(d, f), cu / 1000, cu / 1000);
  assert.strictEqual(N.donFileTam(d, 10 * 60000), 2);
  assert.deepStrictEqual(fs.readdirSync(d).sort(), ['ghi-ZZZ.wav', 'ghi-abcdef.wav', 'notes.txt']);   // file mới (đang nghe) và file khác được giữ
  assert.strictEqual(N.donFileTam(path.join(d, 'khong-co'), 1), 0);
});

t('chọn máy nghe: mặc định Gemini nếu có agy, còn lại Whisper', () => {
  assert.strictEqual(N.pickEngine({}, true), 'gemini');
  assert.strictEqual(N.pickEngine({ asrEngine: 'gemini' }, false), 'whisper');
  assert.strictEqual(N.pickEngine({ asrEngine: 'whisper' }, true), 'whisper');
});

t('task transcribe_audio: chỉ server gọi, tên file an toàn, không đưa đoạn văn, validate chặt', () => {
  const spec = TASKS.transcribe_audio;
  assert.strictEqual(spec.tier, 'fast');
  assert.strictEqual(spec.serverOnly, true);
  const p = spec.prompt({ file: '../../.env', kind: 's_q12', passage: 'Attention passengers' });
  assert.ok(!p.includes('.env') && p.includes('ghi-khong-hop-le.wav'));
  assert.ok(!p.includes('Attention passengers'));
  assert.ok(spec.prompt({ file: 'ghi-0a1b2c3d4e5f.wav', kind: 's_q11' }).includes('"ghi-0a1b2c3d4e5f.wav"'));
  assert.deepStrictEqual(spec.validate({ heard: true, text: '  I   go  to school. ', unclear: ['school', 'xyz', '', 5] }), { text: 'I go to school.', unclear: ['school'] });
  assert.throws(() => spec.validate({ heard: false, text: '' }), /không mở được/);
  assert.throws(() => spec.validate({ heard: true }), /Thiếu bản chữ/);
  assert.throws(() => spec.validate(null));
});

Promise.all(pending).then(() => {
  console.log(pass + ' test nghe bản ghi đạt, ' + fail + ' test lỗi');
  if (fail) process.exitCode = 1;
});
