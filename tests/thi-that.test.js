// node tests/thi-that.test.js — Đợt 6a: buổi thi thử như thi trên máy (Listening → Reading → Writing liền một mạch)
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const MIN = 60000;
const T0 = Date.UTC(2027, 2, 7, 1, 0, 0);
const lib = (skill, book, testNum, extra) => {
  const name = 'Cambridge ' + book + ' Test ' + testNum + ' ' + (skill === 'listening' ? 'Listening' : 'Reading');
  return Object.assign({ skill, name, book: 'Cambridge IELTS ' + book, testNum, pdf: 'Cambridge ' + book + '/book.pdf', page: 10, audio: skill === 'listening' ? ['Cambridge ' + book + '/T' + testNum + 'P1.mp3', 'Cambridge ' + book + '/T' + testNum + 'P2.mp3', '', ''] : ['', '', '', ''] }, extra || {});
};
function withLib(items, extra) {
  let st = C.normalizeIelts(extra || {});
  items.forEach(it => { st = C.ieltsSaveLibraryItem(st, C.ieltsTestId(it.skill, it.name), it); });
  return st;
}
function started(phasesFm) {
  let st = withLib([lib('listening', 17, 2), lib('reading', 17, 2)]);
  const s = C.ieltsFMStart(st, '2027-03-07', T0);
  st = s.ielts;
  if (phasesFm) st.fullMocks = st.fullMocks.map(m => Object.assign({}, m, phasesFm));
  const pick = C.ieltsRTPick(st);
  return C.ieltsRTStart(st, { fmId: s.fm.id, l: pick.l, r: pick.r, dur: [600, 900], now: T0 });
}

t('chọn đề: chỉ Cambridge 15 trở lên, chưa làm, Listening có audio, Reading có PDF; ưu tiên cùng Test', () => {
  let st = withLib([
    lib('listening', 12, 1), lib('listening', 18, 1), lib('listening', 16, 3), lib('listening', 15, 1, { audio: ['', '', '', ''] }),
    lib('reading', 16, 3), lib('reading', 15, 2), lib('reading', 19, 1, { pdf: '' }),
  ]);
  const p = C.ieltsRTPick(st);
  assert.strictEqual(p.l.name, 'Cambridge 16 Test 3 Listening');
  assert.strictEqual(p.r.name, 'Cambridge 16 Test 3 Reading');
  assert.ok(p.same);
  assert.strictEqual(p.nL, 2);   // 16/3, 18/1 (12 là sách luyện dạng, 15/1 không có audio)
  assert.strictEqual(p.nR, 2);   // 15/2, 16/3 (19/1 không có PDF)
  // Làm rồi (kể cả lẻ một Part) thì không dùng cho thi thử nữa
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 16 Test 3 Listening', answers: { 1: 'a' }, key: { 1: 'a' } }).ielts;
  const p2 = C.ieltsRTPick(st);
  assert.strictEqual(p2.l.name, 'Cambridge 18 Test 1 Listening');
  assert.strictEqual(p2.r.name, 'Cambridge 15 Test 2 Reading');
  assert.strictEqual(p2.same, false);
  assert.deepStrictEqual(C.ieltsRTPick(C.normalizeIelts({})), { l: null, r: null, same: false, nL: 0, nR: 0 });
});

t('bắt đầu: phần đầu tính giờ ngay, Listening phát audio ngay; thiếu độ dài file nghe thì không bắt đầu', () => {
  const st = started();
  const run = st.fmRun;
  assert.deepStrictEqual(run.phases, ['l', 'r', 'w']);
  assert.strictEqual(run.phase, 'l');
  assert.strictEqual(run.l.playAt, T0);
  assert.strictEqual(run.l.startAt, T0);
  assert.deepStrictEqual(run.l.audio, ['Cambridge 17/T2P1.mp3', 'Cambridge 17/T2P2.mp3']);
  assert.strictEqual(run.r.startAt, null);
  assert.strictEqual(run.w.name, 'Cambridge 17 Test 2');
  assert.strictEqual(run.w.pdf, 'Cambridge 17/book.pdf');
  assert.ok(C.normalizeIelts(st).fmRun, 'normalizeIelts giữ buổi thi');
  // Không có độ dài file nghe: không bắt đầu được
  let s0 = withLib([lib('listening', 17, 2), lib('reading', 17, 2)]);
  const fm = C.ieltsFMStart(s0, '2027-03-07', T0);
  const pick = C.ieltsRTPick(fm.ielts);
  assert.strictEqual(C.ieltsRTStart(fm.ielts, { fmId: fm.fm.id, l: pick.l, r: pick.r, dur: [600], now: T0 }).fmRun, null);
  // Đang có buổi thi thì không mở buổi thứ hai
  assert.strictEqual(C.ieltsRTStart(st, { fmId: run.fmId, l: pick.l, r: pick.r, dur: [1, 1], now: T0 + 5 }).fmRun.t, T0);
});

t('Listening: hết audio + 2 phút soát mới hết giờ; nộp trước khi audio hết thì không nhận (trừ file lỗi)', () => {
  const run = started().fmRun;
  assert.strictEqual(C.ieltsRTAudioEnd(run.l), T0 + 1500 * 1000);
  assert.strictEqual(C.ieltsRTDeadline(run), T0 + 1500 * 1000 + 2 * MIN);
  assert.strictEqual(C.ieltsRTSubmit(run, T0 + 10 * MIN).phase, 'l');
  const forced = C.ieltsRTSubmit(run, T0 + 10 * MIN, { force: true });
  assert.strictEqual(forced.phase, 'r');
  assert.strictEqual(forced.r.startAt, T0 + 10 * MIN);
  // Sự kiện hết file thật (trễ hơn tính toán) thì lấy lúc đó
  const late = Object.assign({}, run, { l: Object.assign({}, run.l, { endAt: T0 + 1503 * 1000 }) });
  assert.strictEqual(C.ieltsRTDeadline(late), T0 + 1503 * 1000 + 2 * MIN);
  // Trong 2 phút soát thì nộp sớm được, Reading bắt đầu ngay lúc nộp (không nghỉ)
  const s = C.ieltsRTSubmit(run, T0 + 1501 * 1000);
  assert.strictEqual(s.phase, 'r');
  assert.strictEqual(s.l.doneAt, T0 + 1501 * 1000);
  assert.strictEqual(s.l.auto, false);
  assert.strictEqual(s.r.startAt, T0 + 1501 * 1000);
});

t('vị trí audio sau một khoảng thời gian (mở lại trang giữa chừng thì nghe tiếp đúng chỗ, không nghe lại)', () => {
  assert.deepStrictEqual(C.ieltsRTAudioPos([600, 900], 0), { idx: 0, pos: 0, ended: false });
  assert.deepStrictEqual(C.ieltsRTAudioPos([600, 900], 650), { idx: 1, pos: 50, ended: false });
  assert.deepStrictEqual(C.ieltsRTAudioPos([600, 900], 1500), { idx: 1, pos: 900, ended: true });
  assert.deepStrictEqual(C.ieltsRTAudioPos([], 10), { idx: 0, pos: 0, ended: true });
});

t('rời trang không dừng giờ: mở lại sau 3 giờ thì cả ba phần đã tự nộp đúng lúc hết giờ', () => {
  const run = started().fmRun;
  const now = T0 + 180 * MIN;
  const r = C.ieltsRTAdvance(run, now);
  assert.deepStrictEqual(r.auto, ['l', 'r', 'w']);
  const lEnd = T0 + 1500 * 1000 + 2 * MIN;
  assert.strictEqual(r.run.l.doneAt, lEnd);
  assert.strictEqual(r.run.r.startAt, lEnd);
  assert.strictEqual(r.run.r.doneAt, lEnd + 60 * MIN);
  assert.strictEqual(r.run.w.startAt, lEnd + 60 * MIN);
  assert.strictEqual(r.run.w.doneAt, lEnd + 120 * MIN);
  assert.ok(r.run.l.auto && r.run.r.auto && r.run.w.auto);
  assert.strictEqual(r.run.phase, 'done');
  // Còn giờ thì không đổi gì; audio đang phát trên trang thì chờ hết file thật
  assert.deepStrictEqual(C.ieltsRTAdvance(run, T0 + 5 * MIN).auto, []);
  assert.deepStrictEqual(C.ieltsRTAdvance(run, lEnd + 1000, { playing: true }).auto, []);
});

t('Reading 60 phút rồi tự nộp; Writing 60 phút chung hai Task, đếm giờ từng Task theo tab', () => {
  let run = C.ieltsRTSubmit(started().fmRun, T0 + 1600 * 1000);
  const rStart = T0 + 1600 * 1000;
  assert.strictEqual(C.ieltsRTDeadline(run), rStart + 60 * MIN);
  run = C.ieltsRTAdvance(run, rStart + 61 * MIN).run;
  assert.strictEqual(run.phase, 'w');
  const wStart = rStart + 60 * MIN;
  assert.strictEqual(run.w.since, wStart);
  run = C.ieltsRTWTab(run, 2, wStart + 22 * MIN);
  assert.strictEqual(run.w.tab, 2);
  assert.strictEqual(run.w.sec[1], 22 * 60);
  assert.strictEqual(C.ieltsRTWTab(run, 2, wStart + 30 * MIN), run, 'bấm lại tab đang mở thì không đổi');
  run.w.t1 = 'The chart shows ...';
  run.w.t2 = 'Some people believe ...';
  run = C.ieltsRTSubmit(run, wStart + 59 * MIN);
  assert.strictEqual(run.phase, 'done');
  assert.strictEqual(run.w.sec[2], 37 * 60);
  assert.strictEqual(run.w.auto, false);
  const atts = C.ieltsRTWritingAtts(run, { ids: ['a1', 'a2'], t: wStart + 70 * MIN, day: '2027-03-07', task1: { type: 'line', prompt: ' The graph below shows ... ', dataNote: 'x rose' }, task2: { type: 'nope', prompt: 'Discuss both views.' } });
  assert.strictEqual(atts.length, 2);
  assert.deepStrictEqual(atts.map(a => [a.id, a.task, a.source, a.seconds, a.fm]), [['a1', 1, 'book', 1320, run.fmId], ['a2', 2, 'book', 2220, run.fmId]]);
  assert.strictEqual(atts[0].prompt, 'The graph below shows ...');
  assert.strictEqual(atts[0].type, C.ieltsWType(1, 'line') ? 'line' : '');
  assert.strictEqual(atts[1].type, '');
  assert.strictEqual(atts[1].dataNote, '');
  assert.strictEqual(atts[0].answer, 'The chart shows ...');
  assert.strictEqual(atts[0].topic, 'Cambridge 17 Test 2');
});

t('sang Writing thì PDF mở tiếp từ trang Reading đang xem (đề Writing in sau Passage 3), khác file thì giữ trang cũ', () => {
  let run = C.ieltsRTSubmit(started().fmRun, T0 + 1600 * 1000);
  assert.strictEqual(run.w.page, 10);
  const at = T0 + 1700 * 1000;
  const moved = Object.assign({}, run, { r: Object.assign({}, run.r, { page: 24 }) });
  assert.strictEqual(C.ieltsRTSubmit(moved, at).w.page, 24);
  assert.strictEqual(moved.w.page, 10, 'không sửa bản cũ');
  const back = Object.assign({}, run, { r: Object.assign({}, run.r, { page: 4 }) });
  assert.strictEqual(C.ieltsRTSubmit(back, at).w.page, 10, 'lật ngược về trước thì giữ trang Writing');
  const other = Object.assign({}, run, { r: Object.assign({}, run.r, { page: 24, pdf: 'Cambridge 17/other.pdf' }) });
  assert.strictEqual(C.ieltsRTSubmit(other, at).w.page, 10);
  // Hết giờ tự nộp cũng mở tiếp đúng trang
  assert.strictEqual(C.ieltsRTAdvance(moved, T0 + 1600 * 1000 + 61 * MIN).run.w.page, 24);
});

t('phần đã có bài trong lần thi thử thì buổi thi bỏ qua; còn phải chấm phần nào', () => {
  const st = started({ l: 'old-l' });
  assert.deepStrictEqual(st.fmRun.phases, ['r', 'w']);
  assert.strictEqual(st.fmRun.r.startAt, T0);
  assert.strictEqual(st.fmRun.l, undefined);
  const done = Object.assign({}, st, { fmRun: C.ieltsRTAdvance(st.fmRun, T0 + 200 * MIN).run });
  assert.deepStrictEqual(C.ieltsRTToGrade(done), ['r', 'w']);
  const fmId = done.fmRun.fmId;
  let s2 = C.ieltsFMAttach(done, fmId, 'r', 'att-r');
  s2 = C.ieltsFMAttach(s2, fmId, 'w1', 'att-w1');
  assert.deepStrictEqual(C.ieltsRTToGrade(s2), ['w']);
  s2 = C.ieltsFMAttach(s2, fmId, 'w2', 'att-w2');
  assert.deepStrictEqual(C.ieltsRTToGrade(s2), []);
  assert.deepStrictEqual(C.ieltsRTToGrade(st), [], 'chưa thi xong thì chưa chấm');
});

t('trang kết quả: band so với lần trước, mốc và đích; câu sai theo dạng và nguyên nhân', () => {
  let st = C.normalizeIelts({});
  // Lần thi trước: Listening 6.0
  let a = C.ieltsFMStart(st, '2027-02-07', T0 - 28 * 24 * 60 * MIN);
  st = a.ielts;
  const key = {}; const types = {}; const ans = {};
  for (let n = 1; n <= 40; n++) { key[n] = 'x' + n; types[n] = n <= 10 ? 'form' : n <= 30 ? 'mcq' : 'map'; ans[n] = n <= 24 ? 'x' + n : 'no'; }
  let r1 = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 15 Test 1', answers: ans, key, types, t: T0 - 28 * 24 * 60 * MIN, day: '2027-02-07' });
  st = C.ieltsFMAttach(r1.ielts, a.fm.id, 'l', r1.attempt.id);
  // Lần này: 31 câu đúng
  const b = C.ieltsFMStart(st, '2027-03-07', T0);
  st = b.ielts;
  const ans2 = {}; for (let n = 1; n <= 40; n++) ans2[n] = n <= 31 ? 'x' + n : 'no';
  const r2 = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 16 Test 1', answers: ans2, key, types, t: T0, day: '2027-03-07' });
  st = C.ieltsSetCause(r2.ielts, r2.attempt.id, 32, 'spelling');
  st = C.ieltsFMAttach(st, b.fm.id, 'l', r2.attempt.id);
  const rep = C.ieltsFMReport(st, C.ieltsFMFind(st, b.fm.id), {});
  assert.strictEqual(rep.skills.listening.band, 7);
  assert.strictEqual(rep.skills.listening.prev, 6);
  assert.strictEqual(rep.skills.listening.prevDay, '2027-02-07');
  assert.strictEqual(rep.skills.listening.target, 8);
  assert.ok(rep.skills.listening.expected !== null, 'có mốc vì đã có bài đầu vào');
  assert.strictEqual(rep.skills.reading.band, null);
  assert.strictEqual(rep.lr.listening.wrong, 9);
  assert.deepStrictEqual(rep.lr.listening.byType.map(x => [x.type, x.wrong, x.total]), [['map', 9, 10], ['form', 0, 10], ['mcq', 0, 20]]);
  assert.deepStrictEqual(rep.lr.listening.causes, [{ id: 'spelling', label: 'Sai chính tả', n: 1 }]);
  assert.strictEqual(rep.lr.listening.noCause, 8);
  assert.strictEqual(rep.lr.reading, null);
  assert.deepStrictEqual(rep.writing, [null, null]);
  assert.strictEqual(rep.speaking, null);
  assert.ok(rep.skills.listening.behind < 0 && !rep.skills.listening.warn, 'vượt mốc thì không cảnh báo');
  // Chậm mốc quá 0.5 band thì cảnh báo: lần sau chỉ 16 câu (band 5) trong khi mốc đã trên 6
  const c = C.ieltsFMStart(st, '2027-04-04', T0 + 28 * 24 * 60 * MIN);
  const ans3 = {}; for (let n = 1; n <= 40; n++) ans3[n] = n <= 16 ? 'x' + n : 'no';
  const r3 = C.ieltsRecordAttempt(c.ielts, { skill: 'listening', name: 'Cambridge 16 Test 2', answers: ans3, key, types, t: T0 + 28 * 24 * 60 * MIN, day: '2027-04-04' });
  const st3 = C.ieltsFMAttach(r3.ielts, c.fm.id, 'l', r3.attempt.id);
  const rep3 = C.ieltsFMReport(st3, C.ieltsFMFind(st3, c.fm.id), {});
  assert.strictEqual(rep3.skills.listening.band, 5);
  assert.strictEqual(rep3.skills.listening.prev, 7, 'lần trước là lần thi gần nhất có band');
  assert.ok(rep3.skills.listening.expected > 6 && rep3.skills.listening.warn);
});

t('Đợt 7: phần Writing mở file đề Writing riêng của quyển nếu có, không thì lật tiếp PDF Reading', () => {
  let st = withLib([lib('listening', 17, 2), lib('reading', 17, 2, { wsPdf: 'Cambridge 17/Test 2 - Writing va Speaking.pdf' })]);
  const s = C.ieltsFMStart(st, '2027-03-07', T0);
  const pick = C.ieltsRTPick(s.ielts);
  const run = C.ieltsRTStart(s.ielts, { fmId: s.fm.id, l: pick.l, r: pick.r, dur: [600, 900], now: T0 }).fmRun;
  if (run.w) {
    assert.strictEqual(run.w.pdf, 'Cambridge 17/Test 2 - Writing va Speaking.pdf');
    assert.strictEqual(run.w.page, 1);
  }
  const old = started();
  if (old.fmRun.w) assert.strictEqual(old.fmRun.w.pdf, 'Cambridge 17/book.pdf');
});

// 19/12: thi riêng từng kỹ năng, dừng giữa chừng, nộp Listening sớm
const fill = (run, p, v) => Object.assign({}, run, { [p]: Object.assign({}, run[p], p === 'w' ? { t1: v } : { answers: { 1: v } }) });

t('thi riêng một kỹ năng: chỉ phần được chọn, xong là sang chấm, phần khác của lần thi thử vẫn trống', () => {
  const st = withLib([lib('listening', 17, 2), lib('reading', 17, 2, { wsPdf: 'Cambridge 17/Test 2 - Writing va Speaking.pdf' })]);
  const s = C.ieltsFMStart(st, '2027-03-07', T0);
  const pick = C.ieltsRTPick(s.ielts, s.fm);
  const only = (phases, o) => C.ieltsRTStart(s.ielts, Object.assign({ fmId: s.fm.id, phases, now: T0 }, o)).fmRun;
  const r = only(['r'], { r: pick.r });
  assert.deepStrictEqual(r.phases, ['r']);
  assert.strictEqual(r.l, undefined);
  assert.strictEqual(r.w, undefined);
  assert.strictEqual(r.r.startAt, T0);
  assert.strictEqual(C.ieltsRTSubmit(r, T0 + 40 * MIN).phase, 'done');
  // Chỉ Listening: không cần đề Reading; chỉ Writing: lấy đề Writing của Test được chọn
  assert.deepStrictEqual(only(['l'], { l: pick.l, dur: [600, 900] }).phases, ['l']);
  const w = only(['w'], { w: C.ieltsRTPickW(s.ielts, s.fm) });
  assert.deepStrictEqual(w.phases, ['w']);
  assert.strictEqual(w.w.name, 'Cambridge 17 Test 2');
  assert.strictEqual(w.w.pdf, 'Cambridge 17/Test 2 - Writing va Speaking.pdf');
  assert.strictEqual(w.w.since, T0);
  // Phần đã có bài thì không thi lại được trong lần thi này
  const st2 = C.ieltsFMAttach(s.ielts, s.fm.id, 'r', 'x');
  assert.strictEqual(C.ieltsRTStart(st2, { fmId: s.fm.id, phases: ['r'], r: pick.r, now: T0 }).fmRun, null);
});

t('chọn đề: đã có Listening của Test nào thì Reading, Writing của lần thi thử đó lấy đúng Test đó', () => {
  let st = withLib([lib('listening', 15, 1), lib('listening', 17, 2), lib('reading', 15, 1), lib('reading', 17, 2)]);
  const s = C.ieltsFMStart(st, '2027-03-07', T0);
  const r1 = C.ieltsRecordAttempt(s.ielts, { skill: 'listening', name: 'Cambridge 17 Test 2 Listening', answers: { 1: 'a' }, key: { 1: 'a' } });
  st = C.ieltsFMAttach(r1.ielts, s.fm.id, 'l', r1.attempt.id);
  const fm = C.ieltsFMFind(st, s.fm.id);
  assert.strictEqual(C.ieltsRTPick(st, fm).r.name, 'Cambridge 17 Test 2 Reading');
  assert.strictEqual(C.ieltsRTPick(st).r.name, 'Cambridge 15 Test 1 Reading', 'không truyền lần thi thì chọn như cũ');
  assert.strictEqual(C.ieltsRTPickW(st, fm).testNum, 2);
  // Đề Writing đã viết thì không đưa ra nữa, kể cả bài chép tay chỉ ghi tên Test
  const st2 = C.ieltsWSAdd(st, 'writing', { id: 'w9', task: 1, source: 'book', topic: 'Cambridge 17 Test 2', prompt: 'x' });
  assert.strictEqual(C.ieltsRTPickW(st2, fm).name, 'Cambridge 15 Test 1 Reading');
});

t('dừng ở phần đang làm: phần có câu trả lời được nộp, phần trống và phần sau trả về chưa làm', () => {
  const run0 = fill(started().fmRun, 'l', 'taxi');
  // Đang Listening, audio chưa hết: nộp sớm và dừng
  const a = C.ieltsRTStop(run0, T0 + 10 * MIN);
  assert.strictEqual(a.run.phase, 'done');
  assert.deepStrictEqual(a.run.phases, ['l']);
  assert.deepStrictEqual(a.dropped, ['r', 'w']);
  assert.strictEqual(a.run.l.doneAt, T0 + 10 * MIN);
  assert.strictEqual(a.run.r, undefined);
  assert.strictEqual(run0.phase, 'l', 'không sửa bản cũ');
  assert.ok(C.ieltsRTValid(a.run));
  // Đã sang Reading mà chưa điền câu nào: chỉ còn Listening để chấm
  const inR = C.ieltsRTSubmit(run0, T0 + 1501 * 1000);
  const b = C.ieltsRTStop(inR, T0 + 30 * MIN);
  assert.deepStrictEqual(b.run.phases, ['l']);
  assert.strictEqual(b.run.l.doneAt, T0 + 1501 * 1000);
  // Đang làm Reading: nộp Reading, Writing để hôm khác
  const c = C.ieltsRTStop(fill(inR, 'r', 'TRUE'), T0 + 45 * MIN);
  assert.deepStrictEqual(c.run.phases, ['l', 'r']);
  assert.strictEqual(c.run.r.doneAt, T0 + 45 * MIN);
  assert.deepStrictEqual(c.dropped, ['w']);
  // Chưa làm gì cả: bỏ buổi thi
  assert.strictEqual(C.ieltsRTStop(started().fmRun, T0 + MIN).run, null);
});

t('bỏ đi giữa chừng để hết giờ tự nộp: phần trống không thành 0 điểm, chấm được phần đã làm', () => {
  const st = started();
  const run = C.ieltsRTAdvance(fill(st.fmRun, 'l', 'taxi'), T0 + 300 * MIN).run;
  assert.strictEqual(run.phase, 'done');
  const x = C.ieltsRTTrim(run);
  assert.deepStrictEqual(x.dropped, ['r', 'w']);
  const st2 = Object.assign({}, st, { fmRun: x.run });
  assert.deepStrictEqual(C.ieltsRTToGrade(st2), ['l']);
  assert.ok(C.normalizeIelts(st2).fmRun);
  const st3 = C.ieltsFMAttach(st2, run.fmId, 'l', 'att-l');
  assert.deepStrictEqual(C.ieltsRTToGrade(st3), [], 'chấm xong Listening là đóng được buổi thi');
  assert.deepStrictEqual(C.ieltsRTPhases(C.ieltsFMFind(st3, run.fmId)), ['r', 'w'], 'Reading, Writing thi hôm khác');
  // Đủ câu trả lời hoặc chưa xong thì giữ nguyên
  assert.strictEqual(C.ieltsRTTrim(st.fmRun).run, st.fmRun);
  const full = fill(fill(run, 'r', 'A'), 'w', 'The chart shows');
  assert.strictEqual(C.ieltsRTTrim(full).run, full);
  assert.strictEqual(C.ieltsRTTrim(C.ieltsRTAdvance(started().fmRun, T0 + 300 * MIN).run).run, null);
});

// 19/12: tự chấm khi nộp, soát và sửa đáp án AI đọc
const fullKey = () => { const k = {}; for (let n = 1; n <= 40; n++) k[n] = 'x' + n; return k; };

t('ieltsKeyPart: lấy đúng câu của cả đề hoặc một Part, báo câu thiếu', () => {
  const k = fullKey();
  assert.ok(C.ieltsKeyPart('listening', null, k).ready);
  const p2 = C.ieltsKeyPart('listening', 1, k);
  assert.ok(p2.ready);
  assert.deepStrictEqual(Object.keys(p2.key).map(Number), [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  delete k[14]; k[20] = ' ';
  const lack = C.ieltsKeyPart('listening', 1, k);
  assert.ok(!lack.ready);
  assert.deepStrictEqual(lack.miss, [14, 20]);
  assert.strictEqual(C.ieltsKeyPart('reading', null, null).count, 0);
});

t('hai câu "in either order" cùng ghi B/D: mỗi chữ tính một lần; B/D của câu lẻ vẫn là hai đáp án đều đúng', () => {
  const raw = (a, key) => C.ieltsGrade('listening', a, key, {}).raw;
  const key = { 28: 'A', 29: 'B/D', 30: 'B/D' };
  assert.strictEqual(raw({ 28: 'C', 29: 'D', 30: 'B' }, key), 2);
  assert.strictEqual(raw({ 28: 'A', 29: 'B', 30: 'b' }, key), 2, 'ghi B hai lần chỉ được một câu');
  assert.strictEqual(raw({ 29: 'B', 30: 'A' }, key), 1);
  assert.strictEqual(raw({ 21: 'E', 22: 'A', 23: 'C' }, { 21: 'A/C/E', 22: 'A/C/E', 23: 'A/C/E' }), 3);
  assert.strictEqual(raw({ 5: 'ten', 6: 'ten' }, { 5: '10/ten', 6: '10/ten' }), 2, 'đáp án chữ thì không đụng tới');
  assert.strictEqual(raw({ 5: 'B', 9: 'B' }, { 5: 'B/D', 9: 'B/D' }), 2, 'không liền nhau thì là hai câu riêng');
  // 23/12: câu 27–28 và 29–30 là hai nhóm "chọn hai" liền nhau, tình cờ cùng đáp án D, E
  const two = { 27: 'D / E', 28: 'D / E', 29: 'D / E', 30: 'D / E' };
  assert.strictEqual(raw({ 27: 'D', 28: 'E', 29: 'E', 30: 'D' }, two), 4);
  assert.strictEqual(raw({ 27: 'D', 28: 'D', 29: 'E', 30: 'E' }, two), 2, 'mỗi nhóm ghi một chữ hai lần thì chỉ được một câu');
  assert.strictEqual(raw({ 27: 'D', 28: 'E', 29: 'D', 30: 'A' }, two), 3);
});

t('chấm lại sau khi sửa đáp án AI đọc nhầm: điểm, câu sai, hộp ôn cập nhật; giữ nguyên nhân câu vẫn sai', () => {
  const ans = {}; for (let n = 1; n <= 40; n++) ans[n] = n <= 28 ? 'x' + n : 'sai';
  ans[5] = 'ten';
  const r = C.ieltsRecordAttempt(C.normalizeIelts({}), { skill: 'listening', name: 'Cambridge 15 Test 1', answers: ans, key: Object.assign(fullKey(), { 5: 'tan' }), keyBy: 'ai', t: T0, day: '2027-03-07' });
  const id = r.attempt.id;
  assert.strictEqual(r.attempt.keyBy, 'ai');
  assert.strictEqual(r.attempt.raw, 27);
  let st = C.ieltsSetCause(r.ielts, id, 30, 'spelling');
  st = C.ieltsReviewRecord(st, id + '#5', false, '2027-03-07');
  st = C.ieltsReviewRecord(st, id + '#30', false, '2027-03-07');
  assert.strictEqual(C.ieltsAttemptKey(st, id)[5], 'tan');
  const g = C.ieltsRegrade(st, id, { key: Object.assign(C.ieltsAttemptKey(st, id), { 5: '10/ten' }), ok: true });
  assert.strictEqual(g.attempt.raw, 28);
  assert.ok(g.attempt.keyOk);
  assert.ok(!g.attempt.wrong.some(w => w.n === 5));
  assert.strictEqual(g.attempt.wrong.find(w => w.n === 30).cause, 'spelling');
  assert.deepStrictEqual(Object.keys(g.ielts.review), [id + '#30'], 'câu 5 thành đúng thì rời hộp ôn');
  assert.strictEqual(g.ielts.tests[r.attempt.testId].key[5], '10/ten', 'lần sau dùng đáp án đã sửa');
  assert.strictEqual(g.ielts.attempts.length, 1);
  assert.strictEqual(st.attempts[0].raw, 27, 'không sửa bản cũ');
  // Thêm dạng câu sau: điểm giữ nguyên, có thống kê theo dạng
  const types = {}; for (let n = 21; n <= 30; n++) types[n] = 'mcq';
  const h = C.ieltsRegrade(g.ielts, id, { types });
  assert.strictEqual(h.attempt.raw, 28);
  assert.deepStrictEqual(C.ieltsAttemptTypeStats(h.ielts, h.attempt).map(x => [x.type, x.right, x.total]), [['mcq', 8, 10]]);
  assert.strictEqual(C.ieltsRegrade(st, 'khong-co', {}).attempt, null);
  // Bài một Part: chấm lại không đụng đáp án các Part khác của đề
  const p = C.ieltsRecordAttempt(h.ielts, { skill: 'listening', name: 'Cambridge 15 Test 1', section: 0, answers: { 1: 'x1' }, key: C.ieltsKeyPart('listening', 0, fullKey()).key, t: T0 + 9, day: '2027-03-08' });
  p.ielts.tests[p.attempt.testId].key = fullKey();
  const q = C.ieltsRegrade(p.ielts, p.attempt.id, { key: Object.assign(C.ieltsAttemptKey(p.ielts, p.attempt.id), { 2: 'hai' }) });
  assert.strictEqual(q.attempt.total, 10);
  assert.strictEqual(q.ielts.tests[p.attempt.testId].key[2], 'hai');
  assert.strictEqual(q.ielts.tests[p.attempt.testId].key[40], 'x40');
});

t('phần đã nộp, chưa chấm: có ngay khi buổi thi còn chạy; phần trống, phần đang làm, phần đã chấm không tính', () => {
  const fm = { id: 'fmx', t: T0, day: '2027-03-07', l: null, r: null, w1: null, w2: null, s: null };
  const run = { fmId: 'fmx', t: T0, phases: ['l', 'r', 'w'], phase: 'l', l: { name: 'Cambridge 15 Test 1', answers: { 1: 'a' } }, r: { name: 'Cambridge 15 Test 1', answers: { 1: 'b' } }, w: { name: 'Cambridge 15 Test 1', t1: 'x', t2: '' } };
  const at = (r, f) => C.ieltsRTSubmitted(Object.assign(C.normalizeIelts({}), { fullMocks: [Object.assign({}, fm, f)], fmRun: Object.assign({}, run, r) }));
  assert.deepStrictEqual(at({}), [], 'đang nghe thì chưa nộp gì');
  assert.deepStrictEqual(at({ phase: 'r' }), ['l']);
  assert.deepStrictEqual(at({ phase: 'w' }), ['l', 'r']);
  assert.deepStrictEqual(at({ phase: 'w' }, { l: 'ie1' }), ['r'], 'Listening đã chấm giữa buổi thì thôi');
  assert.deepStrictEqual(at({ phase: 'done' }), ['l', 'r', 'w']);
  assert.deepStrictEqual(at({ phase: 'done', r: { name: 'x', answers: { 1: ' ' } } }), ['l', 'w']);
  assert.deepStrictEqual(C.ieltsRTSubmitted(C.normalizeIelts({})), []);
});

t('Buổi thi bỏ trống một Task: web tự ghi band 0, không chờ AI, band Writing tính được (23/12)', () => {
  const run = { fmId: 'fm1', w: { name: 'Cambridge 17 Test 2', t1: 'The chart shows sales.', t2: '  ', sec: { 1: 900, 2: 0 } } };
  const [a1, a2] = C.ieltsRTWritingAtts(run, { ids: ['x1', 'x2'], t: 1000, day: '2027-02-07', task1: { type: 'bar', prompt: 'p' }, task2: { type: 'opinion', prompt: 'q' } });
  assert.strictEqual(a1.result, null);
  assert.ok(a2.result && a2.result.blank && a2.result.band === 0);
  assert.deepStrictEqual(C.IELTS_W_CRITERIA.map(c => a2.result.bands[c.key]), [0, 0, 0, 0]);
  let ie = C.normalizeIelts({ fullMocks: [{ id: 'fm1', t: 900, day: '2027-02-07' }] });
  [a1, a2].forEach(a => { ie = C.ieltsWSAdd(ie, 'writing', a); ie = C.ieltsFMAttach(ie, 'fm1', 'w' + a.task, a.id); });
  assert.deepStrictEqual(C.ieltsFMResult(ie, ie.fullMocks[0]).pending, ['writing']);
  ie = C.ieltsWSUpdate(ie, 'writing', 'x1', { result: { band: 6, bands: { ta: 6, cc: 6, lr: 6, gra: 6 } } });
  const r = C.ieltsFMResult(ie, ie.fullMocks[0]);
  assert.deepStrictEqual([r.pending.length, r.bands.writing], [0, 2]);
  // Task để trống không có đề để viết lại: lộ trình giao bài Task 2 mới, không giao viết lại
  const fm = ie.fullMocks[0], d = C.ieltsRoadmapDraft(ie, fm, {}, null, null, '2027-02-08');
  assert.ok(d.tasks.length && d.tasks.every(x => !/\/lai\/x2/.test(x.href || '')), d.tasks.map(x => x.href).join(' '));
});

t('Buổi nói dở dang: tìm đúng câu kế tiếp chưa nói (23/12)', () => {
  const A = secs => secs.map(([blk, seconds]) => ({ blk, seconds }));
  assert.deepStrictEqual(C.ieltsSNextAt(A([[0, 5], [0, 0], [1, 0]])), { bi: 0, qi: 1, said: 1, total: 3, done: false });
  assert.deepStrictEqual(C.ieltsSNextAt(A([[0, 5], [0, 7], [1, 0], [2, 0]])), { bi: 1, qi: 0, said: 2, total: 4, done: false });
  assert.deepStrictEqual(C.ieltsSNextAt(A([[0, 5], [1, 60], [2, 9]])), { bi: 2, qi: 0, said: 3, total: 3, done: true });
  assert.strictEqual(C.ieltsSNextAt([]).done, false);
});

console.log(pass + ' test thi thử như thật đạt');
