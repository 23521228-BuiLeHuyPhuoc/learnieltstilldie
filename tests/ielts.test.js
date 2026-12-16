// node tests/ielts.test.js — IELTS Academic Listening & Reading (giai đoạn 1 của web IELTS, 16/12/2026)
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('ieltsBandFromRaw: theo mốc trung bình ielts.org, dưới mốc band 5 thì null', () => {
  assert.strictEqual(C.ieltsBandFromRaw('listening', 24), 6);   // 24/40 Cambridge 20 Test 1 của người học
  assert.strictEqual(C.ieltsBandFromRaw('listening', 23), 6);
  assert.strictEqual(C.ieltsBandFromRaw('listening', 22), 5);
  assert.strictEqual(C.ieltsBandFromRaw('listening', 30), 7);
  assert.strictEqual(C.ieltsBandFromRaw('listening', 34), 7);
  assert.strictEqual(C.ieltsBandFromRaw('listening', 35), 8);
  assert.strictEqual(C.ieltsBandFromRaw('listening', 40), 8);
  assert.strictEqual(C.ieltsBandFromRaw('listening', 15), null);
  assert.strictEqual(C.ieltsBandFromRaw('reading', 15), 5);      // Reading Academic: band 5 từ 15 câu
  assert.strictEqual(C.ieltsBandFromRaw('reading', 14), null);
  assert.strictEqual(C.ieltsBandFromRaw('reading', 'abc'), null);
});

t('ieltsOverall: làm tròn .25 lên nửa band, .75 lên band nguyên, .125 xuống', () => {
  assert.strictEqual(C.ieltsOverall([8, 8, 6.5, 6.5]), 7.5);        // 7.25 → 7.5: đủ đích 7.5
  assert.strictEqual(C.ieltsOverall([6.5, 6.5, 5.5, 6.5]), 6.5);    // ví dụ ielts.org: 6.25 → 6.5
  assert.strictEqual(C.ieltsOverall([4, 3.5, 4, 4]), 4);            // 3.875 → 4.0
  assert.strictEqual(C.ieltsOverall([6.5, 6, 6, 6]), 6);            // 6.125 → 6.0
  assert.strictEqual(C.ieltsOverall([7, 7, 6.5, 6.5]), 7);          // 6.75 → 7.0
  assert.strictEqual(C.ieltsOverall([8, 8, 6.5]), null);
  assert.strictEqual(C.ieltsOverall([8, 8, 6.5, null]), null);
  assert.strictEqual(C.ieltsOverall([8, 8, 6.5, 6.3]), null);
});

t('ieltsIsBand / ieltsBandText', () => {
  assert.ok(C.ieltsIsBand(0) && C.ieltsIsBand(7.5) && C.ieltsIsBand('6.5') && C.ieltsIsBand(9));
  assert.ok(!C.ieltsIsBand(null) && !C.ieltsIsBand('') && !C.ieltsIsBand(6.3) && !C.ieltsIsBand(9.5) && !C.ieltsIsBand('x'));
  assert.strictEqual(C.ieltsBandText(7), '7.0');
  assert.strictEqual(C.ieltsBandText(null), '—');
});

t('ieltsAnswerOk: hoa thường, khoảng trắng, đáp án thay thế "/", chữ trong ngoặc không bắt buộc, gõ tắt T/F/NG', () => {
  assert.ok(C.ieltsAnswerOk(' a ', 'A'));
  assert.ok(C.ieltsAnswerOk('river', '(the) river/stream'));
  assert.ok(C.ieltsAnswerOk('The  River', '(the) river/stream'));
  assert.ok(C.ieltsAnswerOk('stream', '(the) river/stream'));
  assert.ok(!C.ieltsAnswerOk('rivers', '(the) river/stream'));
  assert.ok(C.ieltsAnswerOk('ng', 'NOT GIVEN'));
  assert.ok(C.ieltsAnswerOk('Not given.', 'NOT GIVEN'));
  assert.ok(C.ieltsAnswerOk('f', 'FALSE'));
  assert.ok(C.ieltsAnswerOk('n', 'NO'));
  assert.ok(C.ieltsAnswerOk('F', 'F'));             // đáp án chữ cái F của câu Matching vẫn đúng
  assert.ok(!C.ieltsAnswerOk('false', 'F'));        // không biến chữ cái F thành FALSE
  assert.ok(!C.ieltsAnswerOk('n', 'NOT GIVEN'));
  assert.ok(C.ieltsAnswerOk('9.30', '9.30/half past nine'));
  assert.ok(!C.ieltsAnswerOk('', 'A'));
  assert.ok(C.ieltsAnswerOk('car park', '(car) park(ing)'));
  assert.ok(C.ieltsAnswerOk('parking', '(car) park(ing)'));
});

t('ieltsParseKey: mỗi dòng một câu, nhiều kiểu dấu, báo dòng không đọc được', () => {
  const r = C.ieltsParseKey('1 A\n2. NOT GIVEN\n3) (the) river/stream\n\n4.B\n41 C\nabc\n10 – 9.30');
  assert.deepStrictEqual(r.key, { 1: 'A', 2: 'NOT GIVEN', 3: '(the) river/stream', 4: 'B', 10: '9.30' });
  assert.strictEqual(r.count, 5);
  assert.deepStrictEqual(r.bad, ['41 C', 'abc']);
  assert.strictEqual(C.ieltsKeyText(r.key), '1 A\n2 NOT GIVEN\n3 (the) river/stream\n4 B\n10 9.30');
});

t('ieltsTypesFromRanges / ieltsRangesFromTypes: đổi qua lại, bỏ đoạn sai và dạng lạ', () => {
  const ty = C.ieltsTypesFromRanges([
    { from: 1, to: 3, type: 'tfng' }, { from: '4', to: '5', type: 'headings' },
    { from: 7, to: 6, type: 'mcq' }, { from: 8, to: 8, type: 'không-có' }, { from: 39, to: 41, type: 'mcq' },
  ], 'reading');
  assert.deepStrictEqual(ty, { 1: 'tfng', 2: 'tfng', 3: 'tfng', 4: 'headings', 5: 'headings' });
  assert.deepStrictEqual(C.ieltsRangesFromTypes(ty), [{ from: 1, to: 3, type: 'tfng' }, { from: 4, to: 5, type: 'headings' }]);
  assert.deepStrictEqual(C.ieltsTypesFromRanges([{ from: 1, to: 2, type: 'tfng' }], 'listening'), {});   // tfng không có ở Listening
});

const key40 = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 'A']));
const ans = n => Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, i < n ? 'a' : 'b']));

t('ieltsGrade: đếm câu đúng, band chỉ khi đủ 40 câu đáp án', () => {
  const g = C.ieltsGrade('listening', ans(24), key40, { 1: 'form', 30: 'mcq' });
  assert.strictEqual(g.raw, 24);
  assert.strictEqual(g.total, 40);
  assert.strictEqual(g.band, 6);
  assert.strictEqual(g.items.filter(x => !x.ok).length, 16);
  assert.strictEqual(g.items[29].type, 'mcq');
  const half = C.ieltsGrade('reading', { 1: 'A' }, { 1: 'A', 2: 'B' }, {});
  assert.strictEqual(half.raw, 1);
  assert.strictEqual(half.band, null);
});

t('ieltsTestId: bỏ dấu, gộp ký tự lạ, tách theo kỹ năng', () => {
  assert.strictEqual(C.ieltsTestId('listening', 'Cambridge 20 Test 2'), 'listening:cambridge-20-test-2');
  assert.strictEqual(C.ieltsTestId('reading', ' Đề  thử! '), 'reading:de-thu');
  assert.strictEqual(C.ieltsTestId('x', ''), 'listening:de');
});

t('normalizeIelts: dữ liệu hỏng thành khung rỗng, bỏ lượt lỗi, giữ lượt đang làm hợp lệ', () => {
  assert.deepStrictEqual(C.normalizeIelts(null), { tests: {}, attempts: [], review: {}, active: null });
  const n = C.normalizeIelts({ tests: [], attempts: [null, { id: 'a', skill: 'reading' }, { id: 'b', skill: 'writing' }], review: 'x', active: { skill: 'listening', answers: 3 } });
  assert.deepStrictEqual(n.tests, {});
  assert.deepStrictEqual(n.attempts.map(a => a.id), ['a']);
  assert.deepStrictEqual(n.review, {});
  assert.deepStrictEqual(n.active, { skill: 'listening', answers: {} });
  assert.strictEqual(C.normalizeIelts({ active: { skill: 'writing' } }).active, null);
});

t('ieltsRecordAttempt: chấm, ghi câu sai, nhớ đáp án của đề, xóa lượt đang làm, không sửa bản cũ', () => {
  const before = C.normalizeIelts({ active: { skill: 'listening', answers: { 1: 'a' } } });
  const r = C.ieltsRecordAttempt(before, {
    skill: 'listening', name: 'Cambridge 20 Test 2', answers: ans(30), key: key40, types: { 31: 'mcq', 40: 'mcq' },
    seconds: 1795, t: Date.UTC(2026, 11, 16, 8), day: '2026-12-16', id: 'ie1',
  });
  assert.strictEqual(before.attempts.length, 0);
  assert.ok(before.active);
  assert.strictEqual(r.ielts.active, null);
  assert.strictEqual(r.attempt.raw, 30);
  assert.strictEqual(r.attempt.band, 7);
  assert.strictEqual(r.attempt.bookBand, null);
  assert.strictEqual(r.attempt.wrong.length, 10);
  assert.deepStrictEqual(r.attempt.wrong[0], { n: 31, given: 'b', key: 'A', type: 'mcq', cause: '' });
  assert.strictEqual(r.attempt.testId, 'listening:cambridge-20-test-2');
  assert.deepStrictEqual(r.ielts.tests['listening:cambridge-20-test-2'].key, key40);
  const withBook = C.ieltsRecordAttempt(r.ielts, { skill: 'listening', name: 'x', answers: ans(32), key: key40, bookBand: '7.5', id: 'ie2' });
  assert.strictEqual(withBook.attempt.band, 7);
  assert.strictEqual(withBook.attempt.bookBand, 7.5);
  assert.strictEqual(C.ieltsAttemptBand(withBook.attempt), 7.5);    // band theo bảng trong sách được ưu tiên
  assert.strictEqual(C.ieltsAttemptBand(r.attempt), 7);
});

t('ieltsSetCause: chọn, chọn lại thì bỏ, không đụng lượt khác', () => {
  const r = C.ieltsRecordAttempt(null, { skill: 'reading', name: 'R1', answers: ans(38), key: key40, id: 'r1' });
  let ie = C.ieltsSetCause(r.ielts, 'r1', 39, 'paraphrase');
  assert.strictEqual(ie.attempts[0].wrong.find(w => w.n === 39).cause, 'paraphrase');
  assert.strictEqual(r.ielts.attempts[0].wrong.find(w => w.n === 39).cause, '');
  ie = C.ieltsSetCause(ie, 'r1', 39, 'paraphrase');
  assert.strictEqual(ie.attempts[0].wrong.find(w => w.n === 39).cause, '');
  assert.deepStrictEqual(C.ieltsSetCause(ie, 'khong-co', 39, 'vocab').attempts, ie.attempts);
});

t('ieltsStats: lượt mới nhất mỗi kỹ năng, tỉ lệ sai theo dạng câu cao trước, đếm nguyên nhân', () => {
  const types = Object.assign(C.ieltsTypesFromRanges([{ from: 1, to: 20, type: 'tfng' }, { from: 21, to: 40, type: 'headings' }], 'reading'));
  let ie = C.ieltsRecordAttempt(null, { skill: 'reading', name: 'R1', answers: ans(30), key: key40, types, id: 'r1', t: 1 }).ielts;
  ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'L1', answers: ans(24), key: key40, id: 'l1', t: 2 }).ielts;
  ie = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'R2', answers: ans(35), key: key40, types, id: 'r2', t: 3 }).ielts;
  ie = C.ieltsSetCause(ie, 'r1', 31, 'paraphrase');
  ie = C.ieltsSetCause(ie, 'r2', 36, 'paraphrase');
  ie = C.ieltsSetCause(ie, 'l1', 25, 'missed');
  const s = C.ieltsStats(ie);
  assert.strictEqual(s.latest.reading.id, 'r2');
  assert.strictEqual(s.latest.listening.id, 'l1');
  assert.deepStrictEqual(s.count, { listening: 1, reading: 2 });
  assert.strictEqual(s.byType[0].type, 'headings');
  assert.strictEqual(s.byType[0].wrong, 15);     // 10 câu sai ở R1 + 5 câu ở R2, đều thuộc 21–40
  assert.strictEqual(s.byType[0].total, 40);
  assert.strictEqual(s.byType[1].type, 'tfng');
  assert.strictEqual(s.byType[1].wrong, 0);
  assert.deepStrictEqual(s.byCause.map(x => [x.id, x.n]), [['paraphrase', 2], ['missed', 1]]);
});

t('ieltsReadiness & ieltsNextSkill: chưa đo Reading thì làm Reading trước; đều có thì kỹ năng xa đích hơn', () => {
  assert.strictEqual(C.ieltsNextSkill(null), 'reading');
  assert.deepStrictEqual(C.ieltsReadiness(null), { pct: 0, bands: { listening: null, reading: null }, count: { listening: 0, reading: 0 } });
  let ie = C.ieltsRecordAttempt(null, { skill: 'listening', name: 'L1', answers: ans(24), key: key40, id: 'l1', t: 1 }).ielts;
  assert.strictEqual(C.ieltsNextSkill(ie), 'reading');
  ie = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'R1', answers: ans(30), key: key40, id: 'r1', t: 2 }).ielts;
  assert.strictEqual(C.ieltsNextSkill(ie), 'listening');                  // L 6.0 xa đích 8.0 hơn R 7.0
  const rd = C.ieltsReadiness(ie);
  assert.deepStrictEqual(rd.bands, { listening: 6, reading: 7 });
  assert.strictEqual(rd.pct, 63);                                         // (2/4 + 3/4) / 2
  ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'L2', answers: ans(30), key: key40, id: 'l2', t: 3 }).ielts;
  assert.strictEqual(C.ieltsNextSkill(ie), 'reading');                    // hòa 7.0 và 7.0 → kỹ năng làm lâu hơn
  ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'L3', answers: ans(40), key: key40, id: 'l3', t: 4 }).ielts;
  assert.strictEqual(C.ieltsReadiness(ie).pct, 88);                       // L 8.0 chạm đích, R 7.0
});

t('Ôn tập IELTS: câu sai vào danh sách, làm lại đúng lên hộp, ôn hôm nay không hiện lại, tới hạn thì hiện lại', () => {
  const ie0 = C.ieltsRecordAttempt(null, { skill: 'reading', name: 'R1', answers: ans(38), key: key40, types: { 39: 'tfng' }, id: 'r1' }).ielts;
  const k = '2026-12-16';
  const list = C.ieltsReviewList(ie0, k);
  assert.deepStrictEqual(list.map(x => x.id), ['r1#39', 'r1#40']);
  assert.strictEqual(list[0].reason, 'cau-sai');
  assert.strictEqual(list[0].sub, 'Reading · True/False/Not Given');
  assert.strictEqual(list[0].href, '#/ielts/on?id=' + encodeURIComponent('r1#39'));
  let ie = C.ieltsReviewRecord(ie0, 'r1#39', true, k);
  assert.strictEqual(ie.review['r1#39'].box, 3);
  ie = C.ieltsReviewRecord(ie, 'r1#40', false, k);
  assert.strictEqual(ie.review['r1#40'].box, 1);
  assert.deepStrictEqual(C.ieltsReviewList(ie, k), []);                   // vừa ôn hôm nay
  const next = C.ieltsReviewList(ie, C.addDays(k, 1));
  assert.deepStrictEqual(next.map(x => [x.id, x.reason]), [['r1#40', 'den-han']]);
  assert.deepStrictEqual(C.ieltsReviewList(ie, C.addDays(k, 7)).map(x => x.id), ['r1#40', 'r1#39']);
  assert.deepStrictEqual(C.ieltsReviewBoxes(ie), [0, 1, 0, 1, 0, 0]);
});

t('Kế hoạch ngày: bước IELTS khi track bật và chưa qua ngày thi; TOEIC Speaking/Writing dừng sau 16/12', () => {
  const base = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, ielts: null }, grammarTopics: [], settings: { toeicDate: '2026-12-25', ieltsDate: '2027-12-31', enabledTracks: C.DEFAULT_ENABLED_TRACKS } };
  const plan17 = C.dailyPlan('2026-12-17', base);
  const ie = plan17.find(s => s.id === 'ielts');
  assert.ok(ie, 'thiếu bước IELTS');
  assert.strictEqual(ie.target, 1);
  assert.ok(!plan17.some(s => s.id === 'speaking' || s.id === 'writing'), 'sau 16/12 không còn bước TOEIC');
  assert.ok(C.dailyPlan('2026-12-15', base).some(s => s.id === 'speaking'), 'trước ngày thi TOEIC vẫn còn bước Speaking');
  const off = Object.assign({}, base, { settings: Object.assign({}, base.settings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { ielts: false }) }) });
  assert.ok(!C.dailyPlan('2026-12-17', off).some(s => s.id === 'ielts'));
  assert.ok(!C.dailyPlan('2028-01-02', base).some(s => s.id === 'ielts'), 'qua ngày thi IELTS thì thôi giao');
  assert.strictEqual(C.ieltsExamDate({}), '2027-12-31');
  assert.strictEqual(C.ieltsExamDate({ ieltsDate: '2027-11-20' }), '2027-11-20');
  assert.strictEqual(C.ieltsExamDate({ ieltsDate: 'sai' }), '2027-12-31');
  assert.strictEqual(C.DAILY_TRACKS[0].key, 'ielts');
  assert.strictEqual(C.normalizeEnabledTracks({}).ielts, true);
  // Ngày thi TOEIC 16/12: không giao Speaking/Writing nữa; trước đó vẫn theo ngày trong Cài đặt
  assert.ok(!C.dailyPlan('2026-12-16', base).some(s => s.id === 'speaking'));
  assert.strictEqual(C.toeicExamDate({ toeicDate: '2026-12-25' }, null, '2026-12-10'), '2026-12-25');
  assert.strictEqual(C.toeicExamDate({ toeicDate: '2026-12-25' }, null, '2026-12-16'), '2026-12-16');
  assert.strictEqual(C.toeicExamDate({ toeicDate: '2026-12-12' }, null, '2026-12-20'), '2026-12-12');
  assert.strictEqual(C.toeicExamDate({}, null, '2026-12-20'), '2026-12-16');
});

t('Bước Ôn tập trong kế hoạch đếm cả câu sai IELTS', () => {
  const ie = C.ieltsRecordAttempt(null, { skill: 'reading', name: 'R1', answers: ans(37), key: key40, id: 'r1' }).ielts;
  const ctx = { state: { ielts: ie }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS } };
  const rc = C.planReviewCounts(ctx, '2026-12-17');
  assert.strictEqual(rc.ielts, 3);
  assert.ok(rc.total >= 3);
  assert.strictEqual(C.planReviewParts(rc)[0], 'IELTS 3');
  const off = C.planReviewCounts(Object.assign({}, ctx, { settings: { enabledTracks: { ielts: false } } }), '2026-12-17');
  assert.strictEqual(off.ielts, 0);
});

console.log(pass + ' test IELTS đạt');
