// Bài đang luyện (22/12): bài đã đọc rời kế hoạch ngày ngay, nhưng còn nằm ở khu "Bài đang luyện" tới khi điểm luyện đúng dạng tới đích.
const assert = require('assert');
const C = require('../js/core.js');
let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const ws = require('../data/ielts/lessons.json').lessons;
const strategies = require('../data/ielts/lr-strategies.json').strategies;
const ix = { ws, strategies };
const DAY = '2026-12-22';
const TW = C.IELTS_TARGET.writing, TS = C.IELTS_TARGET.speaking;
const lesson = id => ws.concat(strategies).find(l => l.id === id);
let seq = 0;
const w = (task, type, band, extra) => { const n = ++seq; return Object.assign({ id: 'w' + n, t: n, day: DAY, task, type, source: 'book', topic: 'x', prompt: 'Đề số ' + n, answer: 'x', redoOf: null, result: band === null ? null : { band, bands: {} } }, extra); };
const s = (part, band, extra) => { const n = ++seq; return Object.assign({ id: 's' + n, t: n, day: DAY, part, source: 'book', topic: 'x', redoOf: null, parts: [{ question: 'Câu hỏi ' + n, transcript: 'x', seconds: 30 }], result: { band, bands: {} } }, extra); };
const st = (read, more) => ({ ielts: Object.assign({ readStrategies: read }, more) });
const ids = state => C.lessonsInTraining(state, ix).map(x => x.id);

t('chưa đọc bài nào thì khu này trống', () => {
  assert.deepStrictEqual(C.lessonsInTraining({}, ix), []);
  assert.deepStrictEqual(C.lessonsInTraining(st({}), ix), []);
  assert.deepStrictEqual(C.lessonsInTraining(st({ 'w2-opinion': DAY }), {}), []);
});
t('đọc xong: rời hàng bài mới của kế hoạch, vào khu Bài đang luyện', () => {
  const before = C.lessonQueue(st({}), ix).map(x => x.id), state = st({ 'w1-tong-quan': DAY });
  assert.ok(before.includes('w1-tong-quan'));
  assert.ok(!C.lessonQueue(state, ix).some(x => x.id === 'w1-tong-quan'), 'kế hoạch không giao lại');
  assert.deepStrictEqual(ids(state), ['w1-tong-quan']);
  const row = C.lessonWorkload(state, ix).find(x => x.id === 'dang-de');
  assert.strictEqual(row.done, 1, 'lịch học hết kho vẫn tính bài này đã xong');
});
t('mọi bài theo dạng đề và bài chiến thuật đều có đích và link luyện', () => {
  const all = {};
  ws.concat(strategies).forEach(l => { all[l.id] = DAY; });
  const xs = C.lessonsInTraining(st(all), ix);
  assert.strictEqual(xs.length, ws.length + strategies.length);
  xs.forEach(x => {
    assert.strictEqual(x.aim.target, C.IELTS_TARGET[x.skill], x.id);
    assert.ok(/^#\/ielts\//.test(x.href) && /^#\/ielts\//.test(x.practice), x.id);
    const tx = C.ieltsAimText(x.aim);
    assert.ok(tx.badge && tx.sub && tx.rule && tx.now, x.id);
    assert.ok(!/undefined|null|NaN/.test(Object.values(tx).join(' ')), x.id);
  });
  assert.strictEqual(xs.find(x => x.id === 'w2-opinion').practice, C.ieltsWSPlanHref('writing', 2, { type: 'opinion' }));
  assert.strictEqual(xs.find(x => x.id === 's-p3').practice, C.ieltsWSPlanHref('speaking', 3));
  assert.strictEqual(xs.find(x => x.id === 'r-tfng').practice, '#/ielts/lam/reading?dang=tfng');
});
t('Viết: cần hai đề mới gần nhất tới đích, một đề chưa đủ', () => {
  const read = { 'w2-opinion': DAY };
  assert.deepStrictEqual(ids(st(read, { writing: [w(2, 'opinion', TW)] })), ['w2-opinion']);
  assert.strictEqual(C.ieltsLessonAim(lesson('w2-opinion'), st(read, { writing: [w(2, 'opinion', TW)] }).ielts).hit, 1);
  assert.deepStrictEqual(ids(st(read, { writing: [w(2, 'opinion', TW), w(2, 'opinion', TW + 0.5)] })), []);
  assert.deepStrictEqual(ids(st(read, { writing: [w(2, 'opinion', TW - 0.5), w(2, 'opinion', TW), w(2, 'opinion', TW)] })), []);
});
t('Viết: tụt dưới đích thì bài quay lại', () => {
  const read = { 'w2-opinion': DAY }, ok = [w(2, 'opinion', TW), w(2, 'opinion', TW)];
  assert.deepStrictEqual(ids(st(read, { writing: ok })), []);
  const aim = C.ieltsLessonAim(lesson('w2-opinion'), { writing: ok.concat(w(2, 'opinion', TW - 1)) });
  assert.strictEqual(aim.hit, 0);
  assert.strictEqual(aim.best, TW);
  assert.strictEqual(C.ieltsAimText(aim).sub, '2 đề gần nhất: ' + C.ieltsBandText(TW) + ', ' + C.ieltsBandText(TW - 1));
});
t('Viết: đúng dạng mới tính; bài tổng quan nhìn cả Task', () => {
  const writing = [w(1, 'bar', TW), w(1, 'table', TW), w(2, 'discussion', TW), w(2, 'discussion', TW)];
  const read = { 'w1-bar': DAY, 'w1-tong-quan': DAY, 'w2-opinion': DAY, 'w2-discussion': DAY, 'w2-tong-quan': DAY };
  assert.deepStrictEqual(ids(st(read, { writing })).sort(), ['w1-bar', 'w2-opinion']);
});
t('Viết: viết lại, làm lại đề cũ, bài có hướng dẫn và bài chưa chấm không tính', () => {
  const first = w(2, 'opinion', TW - 1.5, { bookRef: 'cam12-t1' });
  const fake = [first, w(2, 'opinion', TW, { redoOf: first.id }), w(2, 'opinion', TW, { bookRef: 'cam12-t1' }), w(2, 'opinion', TW, { own: 'v2-1', guided: true }), w(2, 'opinion', TW, { own: 'v2-1' }), w(2, 'opinion', null)];
  const aim = C.ieltsLessonAim(lesson('w2-opinion'), { writing: fake });
  assert.deepStrictEqual(aim.bands, [TW - 1.5]);
  assert.strictEqual(aim.pass, false);
  assert.strictEqual(C.ieltsAimText(aim).sub, 'Mới có 1 đề được chấm: ' + C.ieltsBandText(TW - 1.5));
  assert.strictEqual(C.ieltsAimText(aim).rule, '2 đề mới dạng này gần nhất đều từ band ' + C.ieltsBandText(TW));
  assert.strictEqual(C.ieltsAimText(aim).now, 'hiện là ' + C.ieltsBandText(TW - 1.5));
});
t('Viết: cùng luật với huy hiệu "Đạt" ở trang Viết', () => {
  const m = { task: 2, wtypes: ['opinion'] }, first = w(2, 'opinion', TW);
  assert.notStrictEqual(C.ieltsWSModuleState(m, { writing: [first, w(2, 'opinion', TW, { redoOf: first.id })] }, 'writing').state, 'dat');
  assert.strictEqual(C.ieltsWSModuleState(m, { writing: [first, w(2, 'opinion', TW)] }, 'writing').state, 'dat');
});
t('Nói: tính theo từng Part', () => {
  const read = { 's-p1': DAY, 's-p2': DAY };
  assert.deepStrictEqual(ids(st(read, { speaking: [s(1, TS), s(1, TS), s(2, TS)] })), ['s-p2']);
  const a = s(2, TS);
  assert.deepStrictEqual(ids(st({ 's-p2': DAY }, { speaking: [a, s(2, TS, { redoOf: a.id })] })), ['s-p2'], 'nói lại đúng câu cũ không tính');
});
t('Nghe, Đọc: dùng luật dạng câu, mức % tính từ đích', () => {
  const run = (ok, total) => ({ id: 'o' + (++seq), t: seq, day: DAY, skill: 'reading', set: 'doc-1', part: 0, wrong: [], types: { tfng: [ok, total] } });
  assert.strictEqual(C.ieltsPassRate('reading'), 0.88);   // đích 8.0: 35/40 câu
  assert.strictEqual(C.IELTS_MODULE_PASS.rate, 0.88);
  const read = { 'r-tfng': DAY };
  assert.deepStrictEqual(ids(st(read, { ownRuns: [run(10, 10)] })), ['r-tfng'], '10 câu chưa đủ để kết luận');
  assert.deepStrictEqual(ids(st(read, { ownRuns: [run(10, 10), run(6, 10)] })), ['r-tfng']);
  assert.deepStrictEqual(ids(st(read, { ownRuns: [run(10, 10), run(9, 10)] })), []);
  const tx = C.ieltsAimText(C.ieltsLessonAim(lesson('r-tfng'), st(read, { ownRuns: [run(6, 10)] }).ielts));
  assert.strictEqual(tx.badge, '60% / 88%');
  assert.strictEqual(tx.sub, 'Đúng 6/10 câu gần nhất, cần ít nhất 20 câu');
});
t('Nghe, Đọc tổng quan: hai đề đủ 40 câu gần nhất tới đích, làm lại đề cũ không tính', () => {
  const T = C.IELTS_TARGET.listening;
  const a = (testId, band, section) => ({ id: 'a' + (++seq), t: seq, day: DAY, skill: 'listening', testId, name: testId, section: section === undefined ? null : section, answers: {}, types: {}, wrong: [], raw: 35, total: 40, band });
  const read = { 'l-tong-quan': DAY };
  assert.deepStrictEqual(ids(st(read, { attempts: [a('x', T), a('x', T)] })), ['l-tong-quan']);
  assert.deepStrictEqual(ids(st(read, { attempts: [a('x', T), a('y', T, 0)] })), ['l-tong-quan'], 'làm riêng một Part không tính');
  assert.deepStrictEqual(ids(st(read, { attempts: [a('x', T), a('y', T)] })), []);
});
t('bài mới đọc nằm trên, cùng ngày thì theo thứ tự khóa học', () => {
  assert.deepStrictEqual(ids(st({ 'w1-line': '2026-12-20', 'w2-opinion': '2026-12-22', 'w1-bar': '2026-12-22', 'r-tfng': '2026-12-21' })), ['w1-bar', 'w2-opinion', 'r-tfng', 'w1-line']);
});
t('bài không có đích hoặc dữ liệu lạ thì bỏ qua', () => {
  assert.strictEqual(C.ieltsLessonAim(null, {}), null);
  assert.strictEqual(C.ieltsLessonAim({ id: 'x', skill: 'phat-am' }, {}), null);
  assert.strictEqual(C.ieltsLessonAim({ id: 'x', skill: 'overall' }, {}), null);
  assert.deepStrictEqual(C.ieltsAimText(null), { badge: '', sub: '', rule: '', now: '' });
});

console.log(process.exitCode ? 'bai-dang-luyen: có lỗi' : '✓ bai-dang-luyen: ' + pass + ' kiểm tra đạt');
