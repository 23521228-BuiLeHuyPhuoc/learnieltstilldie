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

t('ieltsAnswerOk 23/12: một ô chứa nhiều đáp án ngăn bằng dấu phẩy ("C, E, F"; "drugs, crops") thì thứ tự nào cũng được, thiếu hay thừa là sai', () => {
  ['C, E, F', 'F, C, E', 'c e f', 'CEF', 'E and F and C', 'C/E/F'].forEach(g => assert.ok(C.ieltsAnswerOk(g, 'C, E, F'), g));
  ['C, E', 'C, E, F, A', 'C, E, E', 'C, E, G', 'CE'].forEach(g => assert.ok(!C.ieltsAnswerOk(g, 'C, E, F'), g));
  ['drugs, crops', 'crops, drugs', 'drugs and crops', 'crops or drugs', 'Crops & Drugs'].forEach(g => assert.ok(C.ieltsAnswerOk(g, 'drugs, crops'), g));
  ['drugs', 'crops', 'drugs, crops, food', 'drugs crops'].forEach(g => assert.ok(!C.ieltsAnswerOk(g, 'drugs, crops'), g));
  assert.ok(C.ieltsAnswerOk('1995 and 1976', '1976, 1995'));
  assert.ok(C.ieltsAnswerOk('guiding principles and rules', '(guiding) principles, rules'));
  // dấu phẩy trong con số không phải dấu ngăn; đáp án thường có "and" thì vẫn phải đúng thứ tự
  assert.ok(!C.ieltsAnswerOk('200, 1', '1,200'));
  assert.ok(!C.ieltsAnswerOk('practical and aesthetic', 'aesthetic and practical'));
  assert.ok(!C.ieltsAnswerOk('CE', 'C / E'));
});
t('ieltsAnswerOk 23/12: khác cách viết mà cùng đáp án thì đúng (số bằng chữ, Anh/Mỹ, gạch nối, tiền, phần trăm, ngày, giờ tròn)', () => {
  const ok = (key, gs) => gs.forEach(g => assert.ok(C.ieltsAnswerOk(g, key), g + ' phải được nhận khi sách ghi ' + key));
  ok('14', ['fourteen', 'Fourteen']); ok('fourteen', ['14']); ok('3 months', ['three months']); ok('three months', ['3 months']);
  ok('21', ['twenty-one', 'twenty one']); ok('150', ['one hundred and fifty', 'a hundred and fifty', 'one hundred fifty']);
  ok('1,800', ['1800', 'one thousand eight hundred']); ok('2 million', ['2,000,000', 'two million', '2000000']); ok('1.5 million', ['1,500,000']);
  ok('510,000', ['five hundred and ten thousand']); ok('1st', ['first']); ok('third floor', ['3rd floor']); ok('21st', ['twenty-first', 'twenty first']);
  ok('theatre', ['theater']); ok('colour', ['color']); ok('neighbourhood', ['neighborhood']); ok('organisation', ['organization']); ok('recognize', ['recognise']);
  ok('analyse', ['analyze']); ok('programme', ['program']); ok('driving licence', ['driving license']); ok('grey', ['gray']); ok('sports centre', ['sports center']);
  ok('travelling', ['traveling']); ok('labelled folder', ['labeled folder']); ok('jewellery', ['jewelry']); ok('cheque', ['check']); ok('100 metres', ['100 meters']); ok('100 meters', ['100 metres', 'one hundred metres']);
  ok('catalogue', ['catalog']); ok('defence', ['defense']); ok('two-storey', ['two-story', '2-storey']);
  ok('cost-effective', ['cost effective']); ok('cost effective', ['cost-effective']); ok('co-operative', ['cooperative']); ok('cooperative', ['co-operative']); ok('e-mail', ['email']); ok('pre-school', ['preschool', 'pre school']);
  ok('one-year', ['one year', '1-year', '1 year']); ok('well-being', ['wellbeing']);
  ok('$400', ['400 dollars', 'four hundred dollars', '$400.00']); ok('£45', ['45 pounds']); ok('400', ['$400', '£400']); ok('£1.50', ['1.50 pounds']);
  ok('50%', ['50 percent', '50 per cent', 'fifty percent', '50 %']); ok('50 percent', ['50%']);
  ok('5 May', ['5th May', 'May 5', 'May 5th', '5th of May', 'the 5th of May', 'fifth of May', '5 may']); ok('June 1st', ['1 June', '1st of June']); ok('30 March 1988', ['March 30, 1988', '30th March 1988']); ok('18th July', ['18 July', 'July 18']);
  ok('8 am', ['8.00 am', '8:00 a.m.', '8am', 'eight am']); ok('8:00', ['8', '8.00', "8 o'clock"]);
  ok('internet café', ['internet cafe']); ok('thirty, forty-five', ['45, 30']);
});
t('ieltsAnswerOk 23/12: nới cách viết không nới nghĩa, đáp án sai gần giống vẫn là sai', () => {
  const no = (key, gs) => gs.forEach(g => assert.ok(!C.ieltsAnswerOk(g, key), g + ' không được nhận khi sách ghi ' + key));
  no('15', ['50', 'fifty', '5', '15th', '115']); no('50', ['15', 'fifteen']); no('fifteen', ['50', 'fifty']); no('7.15', ['7.50', '7:50', '17.15', '7.5']); no('7.50', ['7.15']); no('4.30', ['4.30 pm', '4.3', '430', '4.03']); no('8.00', ['80', '800', '8.10']);
  no('ticket', ['tickets']); no('tickets', ['ticket']); no('3 months', ['3 month', 'three month']); no('three months', ['30 months', 'thirteen months']); no('15-year', ['15 years', '50-year']);
  no('A / C', ['B', 'AC', 'A C', 'one']); no('A', ['an', 'one', '1']); no('B', ['8', 'bee']); no('TRUE', ['yes', '1']);
  no('river', ['a river', 'the river']); no('sports centre', ['centre', 'sport centre']);
  no('exercise', ['exercize']); no('advertise', ['advertize']); no('prize', ['prise']); no('size', ['sise']); no('surprise', ['surprize']); no('licensed', ['licenced']);
  no('check', ['cheque']); no('story', ['storey']); no('practice', ['practise']); no('parking meter', ['parking metre']); no('four', ['for', 'flour']); no('hour', ['hor']); no('flour', ['flor']);
  no('$400', ['400', '£400', '$40', '$4000', '40 dollars']); no('400', ['$40', '€4000']); no('£45', ['45', '$45', '£54']); no('50%', ['50', '15%', '5%']); no('50', ['50%']);
  no('5 May', ['5 March', '6 May', '15 May', '5', 'May', 'May 1985']); no('30 March', ['30 March 1988', '13 March']); no('30 March 1988', ['30 March 1989', '30 March']); no('1st', ['1', 'one']); no('first', ['one']);
  no('part-time', ['parttime', 'part']); no('4 5', ['45', 'forty five', 'forty-five']); no('45', ['4 5', 'four five']); no('two thousand and five', ['2500', '205']); no('1990-1995', ['1990-1996', '1990', '1995']);
  no('thirty, forty', ['30', '30, 14', '30, 40, 50']);
});
t('ieltsAnswerOk: hoa thường, khoảng trắng, đáp án thay thế "/", chữ trong ngoặc không bắt buộc, gõ tắt T/F/NG', () => {
  assert.ok(C.ieltsAnswerOk(' a ', 'A'));
  assert.ok(C.ieltsAnswerOk('river', '(the) river/stream'));
  // Đợt 7: "/" thay một từ như cách ghi của Cambridge ("4/four sides" là "4 sides" hoặc "four sides")
  assert.ok(C.ieltsAnswerOk('4 sides', '4/four sides'));
  assert.ok(C.ieltsAnswerOk('four sides', '4/four sides'));
  assert.ok(!C.ieltsAnswerOk('five sides', '4/four sides'));
  assert.ok(C.ieltsAnswerOk('the stream', '(the) river/stream'));
  // 23/12: "/" nằm trong ngoặc là các chữ thêm vào được, bỏ hết cũng đúng
  ['good shoes', 'get good shoes', 'Wear good shoes', 'buy good shoes'].forEach(g => assert.ok(C.ieltsAnswerOk(g, '(get / wear / buy) good shoes'), g));
  ['get', 'get wear good shoes', 'new good shoes', 'shoes'].forEach(g => assert.ok(!C.ieltsAnswerOk(g, '(get / wear / buy) good shoes'), g));
  ['time', 'a lack of time', 'short of time'].forEach(g => assert.ok(C.ieltsAnswerOk(g, '(a lack of / short of) time'), g));
  ['medication', 'medications', 'any medication', 'your medications'].forEach(g => assert.ok(C.ieltsAnswerOk(g, '(any/your) medication(s)'), g));
  ['spine', 'the spine', 'his back', 'back'].forEach(g => assert.ok(C.ieltsAnswerOk(g, '(his / the) back / (the) spine'), g));
  assert.ok(C.ieltsAnswerOk('SE', 'south east/SE'));
  assert.ok(C.ieltsAnswerOk('The  River', '(the) river/stream'));
  assert.ok(C.ieltsAnswerOk('stream', '(the) river/stream'));
  assert.ok(!C.ieltsAnswerOk('rivers', '(the) river/stream'));
  assert.ok(C.ieltsAnswerOk('0208685114', '0208 685 114'));   // số điện thoại viết liền hay tách nhóm đều được
  assert.ok(!C.ieltsAnswerOk('0208685115', '0208 685 114'));
  assert.ok(C.ieltsAnswerOk('1200', '1,200'));
  assert.ok(!C.ieltsAnswerOk('4 5', '45'));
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
  assert.deepStrictEqual(C.normalizeIelts(null), { tests: {}, attempts: [], review: {}, active: null, writing: [], speaking: [], wsReview: {}, wDraft: null, sSet: null, library: {}, wsExt: [], readStrategies: {}, sentences: [], sentReview: {}, errPractice: {}, baiHoc: {}, sCho: null, sMocks: [], nghe: {}, ngheReview: {}, ngheLog: [], pre: null, pronReview: {}, rSets: {}, rRuns: [], rReview: {}, fullMocks: [], fmRun: null, roadmaps: [], shelf: {}, units: {}, offDone: {}, ownRuns: [], ownDraft: null, ownReview: {}, fix: {}, wGuide: null, sOne: [], deWords: {}, exRuns: {}, studyTime: {}, lessonRun: {} });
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
  assert.deepStrictEqual(C.ieltsReadiness(null), { pct: 0, bands: { listening: null, reading: null, writing: null, speaking: null }, low: { listening: false, reading: false }, count: { listening: 0, reading: 0, writing: 0, speaking: 0 }, overall: null });
  let ie = C.ieltsRecordAttempt(null, { skill: 'listening', name: 'L1', answers: ans(24), key: key40, id: 'l1', t: 1 }).ielts;
  assert.strictEqual(C.ieltsNextSkill(ie), 'reading');
  ie = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'R1', answers: ans(30), key: key40, id: 'r1', t: 2 }).ielts;
  assert.strictEqual(C.ieltsNextSkill(ie), 'listening');                  // L 6.0 xa đích 8.0 hơn R 7.0
  const rd = C.ieltsReadiness(ie);
  assert.deepStrictEqual(rd.bands, { listening: 6, reading: 7, writing: null, speaking: null });
  assert.strictEqual(rd.pct, 31);                                         // (2/4 + 3/4) / 4 kỹ năng
  ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'L2', answers: ans(30), key: key40, id: 'l2', t: 3 }).ielts;
  assert.strictEqual(C.ieltsNextSkill(ie), 'reading');                    // hòa 7.0 và 7.0 → kỹ năng làm lâu hơn
  ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'L3', answers: ans(40), key: key40, id: 'l3', t: 4 }).ielts;
  assert.strictEqual(C.ieltsReadiness(ie).pct, 44);                       // L 8.0 chạm đích, R 7.0, chưa có W/S
});

t('ieltsBandNow: band lấy từ lần thi cả đề gần nhất đã xong; bài lẻ, đang làm dở, bỏ ngang không làm mất band cũ', () => {
  const rec = (ie, o) => C.ieltsRecordAttempt(ie, Object.assign({ skill: 'listening', key: key40 }, o)).ielts;
  const part = (from, to) => Object.fromEntries(Object.entries(ans(40)).filter(([n]) => n >= from && n <= to));
  const now = (ie, sk) => { const x = C.ieltsBandNow(ie, sk || 'listening'); return [x.attempt && x.attempt.id, x.band, x.low]; };
  assert.deepStrictEqual(now(null), [null, null, false]);
  let ie = rec(null, { name: 'L1', answers: ans(26), id: 'l1', t: 1, seconds: 1943 });
  assert.deepStrictEqual(now(ie), ['l1', 6, false]);
  // Bài lẻ một Part làm sau: không ra band, band cũ giữ nguyên (lỗi 22/12)
  ie = rec(ie, { name: 'L2', section: 0, key: part(1, 10), answers: part(1, 10), id: 'p', t: 2, seconds: 412 });
  assert.strictEqual(C.ieltsStats(ie).latest.listening.id, 'p');
  assert.deepStrictEqual(now(ie), ['l1', 6, false]);
  assert.strictEqual(C.ieltsReadiness(ie).bands.listening, 6);
  // Đang làm dở, và đề sách không kèm đáp án
  ie = rec(ie, { name: 'L3', key: {}, noKey: true, answers: ans(40), id: 'nk', t: 3, seconds: 1900 });
  assert.deepStrictEqual(now(Object.assign({}, ie, { active: { skill: 'listening', name: 'L4', answers: { 1: 'a' } } })), ['l1', 6, false]);
  // Nộp giữa chừng khi còn trống nguyên Part 3, 4: bỏ ngang, dù số câu đúng đủ ra band 5
  ie = rec(ie, { name: 'L4', answers: part(1, 20), id: 'quit', t: 4, seconds: 900 });
  assert.strictEqual(C.ieltsQuit(ie.attempts.find(a => a.id === 'quit')), true);
  assert.deepStrictEqual(now(ie), ['l1', 6, false]);
  assert.deepStrictEqual(C.ieltsBandHistory(ie).listening.map(p => p.band), [6]);
  // Cũng chừng đó câu mà đã hết giờ thì là kết quả thật
  assert.deepStrictEqual(now(rec(ie, { name: 'L4', answers: part(1, 20), id: 'het-gio', t: 5, seconds: 1800 })), ['het-gio', 5, false]);
  // Thi lại xong: lấy lần mới nhất, kể cả khi thấp hơn hay chưa tới band 5
  assert.deepStrictEqual(now(rec(ie, { name: 'L1', answers: ans(18), id: 'l5', t: 6, seconds: 1900 })), ['l5', 5, false]);
  const low = rec(ie, { name: 'L1', answers: ans(9), id: 'l6', t: 7, seconds: 1900 });
  assert.deepStrictEqual(now(low), ['l6', null, true]);
  assert.deepStrictEqual(C.ieltsReadiness(low).low, { listening: true, reading: false });
  // Nhập band theo bảng trong sách thì luôn tính
  assert.deepStrictEqual(now(rec(ie, { name: 'L7', answers: part(1, 20), bookBand: 5.5, id: 'l7', t: 8, seconds: 900 })), ['l7', 5.5, false]);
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

t('Kế hoạch ngày: bước IELTS L/R khi track bật và chưa qua ngày thi; không còn bước TOEIC', () => {
  const base = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, ielts: null }, grammarTopics: [], settings: { ieltsDate: '2027-12-31', enabledTracks: C.DEFAULT_ENABLED_TRACKS } };
  const plan17 = C.dailyPlan('2026-12-17', base);
  const ie = plan17.find(s => s.id === 'ielts');
  assert.ok(ie, 'thiếu bước IELTS');
  assert.strictEqual(ie.target, 1);
  assert.ok(!plan17.some(s => s.id === 'speaking' || s.id === 'writing'), 'không còn bước TOEIC');
  const off = Object.assign({}, base, { settings: Object.assign({}, base.settings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { ielts: false }) }) });
  assert.ok(!C.dailyPlan('2026-12-17', off).some(s => /^ielts/.test(s.id)));
  assert.ok(!C.dailyPlan('2028-01-02', base).some(s => /^ielts/.test(s.id)), 'qua ngày thi IELTS thì thôi giao');
  assert.strictEqual(C.ieltsExamDate({}), '2027-12-31');
  assert.strictEqual(C.ieltsExamDate({ ieltsDate: '2027-11-20' }), '2027-11-20');
  assert.strictEqual(C.ieltsExamDate({ ieltsDate: 'sai' }), '2027-12-31');
  assert.strictEqual(C.DAILY_TRACKS[0].key, 'ielts');
  assert.strictEqual(C.normalizeEnabledTracks({}).ielts, true);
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

// ---------- Writing & Speaking (đợt A) ----------
t('ieltsCriteriaBand: trung bình 4 tiêu chí làm tròn xuống 0.5; thiếu tiêu chí thì null', () => {
  assert.strictEqual(C.ieltsCriteriaBand({ ta: 6, cc: 6, lr: 7, gra: 7 }), 6.5);
  assert.strictEqual(C.ieltsCriteriaBand({ ta: 6, cc: 6, lr: 6, gra: 7 }), 6);       // 6.25 → 6.0
  assert.strictEqual(C.ieltsCriteriaBand({ ta: 7, cc: 7, lr: 7, gra: 6.5 }), 6.5);   // 6.875 → 6.5
  assert.strictEqual(C.ieltsCriteriaBand({ ta: 7, cc: 7, lr: 7, gra: 7 }), 7);
  assert.strictEqual(C.ieltsCriteriaBand({ ta: 7, cc: 7, lr: 7 }), null);
  assert.strictEqual(C.ieltsCriteriaBand({ fc: 6, lr: 6.5, gra: 6, p: 6.5 }, C.IELTS_S_CRITERIA), 6);
});

t('ieltsWritingBand: Task 2 nặng gấp đôi, làm tròn 0.5 gần nhất', () => {
  assert.strictEqual(C.ieltsWritingBand(6, 7), 6.5);    // 6.67 → 6.5
  assert.strictEqual(C.ieltsWritingBand(7, 7), 7);
  assert.strictEqual(C.ieltsWritingBand(5, 7), 6.5);    // 6.33 → 6.5
  assert.strictEqual(C.ieltsWritingBand(6, null), null);
});

t('ieltsWordCheck: Task 1 tối thiểu 150 chữ, Task 2 tối thiểu 250', () => {
  const w = n => Array.from({ length: n }, () => 'word').join(' ');
  assert.deepStrictEqual(C.ieltsWordCheck(w(149), 1), { words: 149, min: 150, ok: false, short: 1 });
  assert.strictEqual(C.ieltsWordCheck(w(150), 1).ok, true);
  assert.strictEqual(C.ieltsWordCheck(w(260), 2).ok, true);
  assert.strictEqual(C.ieltsWordCheck(w(200), 2).short, 50);
});

t('normalizeIelts: giữ bài Writing/Speaking hợp lệ, bỏ bài sai task/part', () => {
  const st = C.normalizeIelts({ writing: [{ id: 'a', task: 2 }, { id: 'b', task: 3 }, null], speaking: [{ id: 's', part: 2 }, { id: 'x', part: 5 }], wsReview: [] });
  assert.deepStrictEqual(st.writing.map(x => x.id), ['a']);
  assert.deepStrictEqual(st.speaking.map(x => x.id), ['s']);
  assert.deepStrictEqual(st.wsReview, {});
  const keep = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'R', answers: {}, key: { 1: 'a' } }).ielts;
  assert.strictEqual(keep.writing.length, 1, 'lưu đề L/R không làm mất bài Writing');
});

t('Ôn Writing: dưới đích vào hộp 1, viết lại đạt đích thì lên hộp và hết hỏi trong ngày', () => {
  let ie = C.ieltsWSAdd(null, 'writing', { id: 'w1', t: Date.parse('2026-12-17T08:00:00'), task: 2, type: 'opinion', prompt: 'P', answer: 'A' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'w1', { band: 5.5, bands: { ta: 5, cc: 6, lr: 5.5, gra: 5.5 } }, '2026-12-17');
  assert.strictEqual(ie.wsReview['w:w1'].box, 1);
  assert.strictEqual(C.ieltsWSReviewList(ie, '2026-12-17').length, 0, 'vừa chấm hôm nay thì chưa hỏi lại');
  const list = C.ieltsWSReviewList(ie, '2026-12-18');
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].href, '#/ielts/writing/lai/w1');
  assert.ok(/5\.5/.test(list[0].sub));
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'w2', t: Date.parse('2026-12-18T08:00:00'), task: 2, type: 'opinion', prompt: 'P', answer: 'B', redoOf: 'w1' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'w2', { band: 6.5 }, '2026-12-18');
  assert.strictEqual(ie.wsReview['w:w1'].box, 2, 'kết quả bài viết lại ghi vào hộp của bài gốc');
  assert.strictEqual(ie.wsReview['w:w2'], undefined);
  assert.strictEqual(C.ieltsWSReviewList(ie, '2026-12-18').length, 0);
  assert.strictEqual(C.ieltsWSQuality(7, 6.5), 5);
  assert.strictEqual(C.ieltsWSQuality(6, 6.5), 4);
  assert.strictEqual(C.ieltsWSQuality(5.5, 6.5), 3);
  assert.strictEqual(C.ieltsWSQuality(5, 6.5), 1);
});

t('ieltsWSStats + ieltsReadiness: Writing gộp Task 1 và Task 2, readiness đủ 4 kỹ năng', () => {
  let ie = null;
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'a', t: 1, task: 1, type: 'line' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'a', { band: 6, bands: { ta: 6, cc: 6, lr: 6, gra: 6 }, recurring: ['articles'] }, '2026-12-17');
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'b', t: 2, task: 2, type: 'opinion' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'b', { band: 7, bands: { ta: 7, cc: 7, lr: 7, gra: 7 }, recurring: ['Articles', 'comma splice'] }, '2026-12-17');
  const ws = C.ieltsWSStats(ie, 'writing');
  assert.strictEqual(ws.band, 6.5);
  assert.strictEqual(ws.graded, 2);
  assert.strictEqual(ws.criteria[0].avg, 6.5);
  assert.deepStrictEqual(ws.recurring[0], { label: 'articles', n: 2 });
  ie = C.ieltsWSAdd(ie, 'speaking', { id: 's', t: 3, part: 1 });
  ie = C.ieltsWSSetResult(ie, 'speaking', 's', { band: 6.5 }, '2026-12-17');
  const rd = C.ieltsReadiness(ie);
  assert.strictEqual(rd.bands.writing, 6.5);
  assert.strictEqual(rd.bands.speaking, 6.5);
  assert.strictEqual(rd.pct, 42);   // đích W, S là 7.0 (chốt 18/12): band 6.5 mới đi được 5/6 quãng từ band 4; chưa có L, R
  assert.strictEqual(rd.overall, null);
});

t('ieltsNextWritingTask / ieltsNextSpeakingPart', () => {
  assert.strictEqual(C.ieltsNextWritingTask(null), 2);
  let ie = C.ieltsWSAdd(null, 'writing', { id: 'a', task: 2 });
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'b', task: 2 });
  assert.strictEqual(C.ieltsNextWritingTask(ie), 1);
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'c', task: 1 });
  assert.strictEqual(C.ieltsNextWritingTask(ie), 2);
  assert.strictEqual(C.ieltsNextSpeakingPart(null), 1);
  let sp = C.ieltsWSAdd(null, 'speaking', { id: 's', part: 1 });
  assert.strictEqual(C.ieltsNextSpeakingPart(sp), 2);
  sp = C.ieltsWSAdd(sp, 'speaking', { id: 't', part: 3 });
  assert.strictEqual(C.ieltsNextSpeakingPart(sp), 1);
});


t('Kế hoạch ngày có bước IELTS Writing và Speaking; Ôn tập đếm cả bài W/S cần làm lại', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const plan = C.dailyPlan('2026-12-17', { state: {}, settings });
  const w = plan.find(q => q.id === 'ielts_w');
  const s = plan.find(q => q.id === 'ielts_s');
  assert.ok(w && s);
  assert.strictEqual(w.href, '#/ielts/writing/tiep-theo');
  assert.strictEqual(w.minutes, 50);
  assert.strictEqual(s.href, '#/ielts/speaking/hang-ngay?p3=1');   // khổ luyện 20/12: Part 1–3 mỗi ngày
  assert.ok(!plan.some(q => q.id === 'speaking' || q.id === 'writing'), 'không còn bước TOEIC');
  let ie = C.ieltsWSAdd(null, 'speaking', { id: 's1', t: 1, part: 2 });
  ie = C.ieltsWSSetResult(ie, 'speaking', 's1', { band: 5 }, '2026-12-16');
  const rc = C.planReviewCounts({ state: { ielts: ie }, settings }, '2026-12-17');
  assert.strictEqual(rc.ielts, 1);
});

t('Đợt B: ieltsSectionSpec, lưu cấu hình thư viện Cambridge và đánh dấu chiến thuật đã đọc', () => {
  const fullL = C.ieltsSectionSpec('listening', null);
  assert.strictEqual(fullL.isPart, false);
  assert.strictEqual(fullL.questions, 40);
  assert.strictEqual(fullL.minutes, 30);

  const part2L = C.ieltsSectionSpec('listening', 1);
  assert.strictEqual(part2L.isPart, true);
  assert.strictEqual(part2L.label, 'Part 2');
  assert.strictEqual(part2L.from, 11);
  assert.strictEqual(part2L.to, 20);
  assert.strictEqual(part2L.questions, 10);
  assert.strictEqual(part2L.minutes, 8);

  const pass3R = C.ieltsSectionSpec('reading', 2);
  assert.strictEqual(pass3R.isPart, true);
  assert.strictEqual(pass3R.label, 'Passage 3');
  assert.strictEqual(pass3R.from, 27);
  assert.strictEqual(pass3R.to, 40);
  assert.strictEqual(pass3R.questions, 14);
  assert.strictEqual(pass3R.minutes, 20);

  let ie = C.ieltsSaveLibraryItem(null, 'listening:cam-19-test-1', {
    skill: 'listening', name: 'Cambridge 19 Test 1', book: 'Cambridge 19', testNum: 1,
    pdf: 'Cambridge 19/cam19.pdf', page: 12, audio: ['a1.mp3', 'a2.mp3'], updatedAt: 100,
  });
  assert.strictEqual(ie.library['listening:cam-19-test-1'].page, 12);
  assert.deepStrictEqual(ie.library['listening:cam-19-test-1'].audio, ['a1.mp3', 'a2.mp3', '', '']);
  ie = C.ieltsDeleteLibraryItem(ie, 'listening:cam-19-test-1');
  assert.deepStrictEqual(ie.library, {});

  ie = C.ieltsToggleStrategyRead(ie, 'r-tfng', '2026-12-16');
  assert.strictEqual(ie.readStrategies['r-tfng'], '2026-12-16');
  ie = C.ieltsToggleStrategyRead(ie, 'r-tfng', '2026-12-16');
  assert.strictEqual(ie.readStrategies['r-tfng'], undefined);
});

t('Đích mới 18/12: mọi kỹ năng ≥ 7.0, 8 + 8 + 7 + 7 → overall 7.5', () => {
  assert.deepStrictEqual(C.IELTS_TARGET, { listening: 8, reading: 8, writing: 7, speaking: 7, overall: 7.5 });
  assert.strictEqual(C.ieltsOverall([8, 8, 7, 7]), 7.5);
  ['listening', 'reading', 'writing', 'speaking'].forEach(sk => assert.ok(C.IELTS_TARGET[sk] >= 7, sk));
});

t('Mốc nội bộ và hai tuần khởi động', () => {
  assert.strictEqual(C.ieltsReadyDate({}), '2027-09-30');
  assert.strictEqual(C.ieltsReadyDate({ ieltsReadyDate: '2027-12-31' }), '2027-12-31');
  assert.strictEqual(C.ieltsReadyDate({ ieltsReadyDate: 'sai' }), '2027-09-30');
  assert.ok(!C.ieltsInWarmup('2026-12-17'));
  assert.ok(C.ieltsInWarmup('2026-12-18') && C.ieltsInWarmup('2026-12-31'));
  assert.ok(!C.ieltsInWarmup('2027-01-01'));
  assert.strictEqual(C.monthEndBefore('2027-09-30', 6), '2027-03-31');
  assert.strictEqual(C.monthEndBefore('2027-09-30', 3), '2027-06-30');
  assert.strictEqual(C.monthEndBefore('2027-03-31', 3), '2026-12-31');
});

t('Bài đầu vào: band đầu tiên của từng kỹ năng, chưa làm thì null (không đoán)', () => {
  const empty = C.ieltsDiagnostic({});
  assert.strictEqual(empty.done, 0);
  assert.strictEqual(empty.complete, false);
  assert.strictEqual(empty.next, 'writing');
  ['listening', 'reading', 'writing', 'speaking'].forEach(sk => assert.strictEqual(empty[sk], null));
  let ie = C.normalizeIelts({});
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'w1', t: 10, task: 1, type: 'line' });   // Task 1 không tính là bài đầu vào
  ie = C.ieltsWSSetResult(ie, 'writing', 'w1', { band: 6 }, '2026-12-19');
  assert.strictEqual(C.ieltsDiagnostic(ie).writing, null);
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'w2', t: 20, task: 2, type: 'opinion' });
  let dg = C.ieltsDiagnostic(ie);
  assert.strictEqual(dg.writing, null);   // đã nộp, đang chờ chấm
  assert.deepStrictEqual(dg.pending, ['writing']);
  assert.strictEqual(dg.next, 'speaking');   // không bắt viết lại
  ie = C.ieltsWSSetResult(ie, 'writing', 'w2', { band: 5.5 }, '2026-12-19');
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'w3', t: 30, task: 2, type: 'opinion' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'w3', { band: 6.5 }, '2026-12-25');
  dg = C.ieltsDiagnostic(ie);
  assert.strictEqual(dg.writing.band, 5.5);   // bài sau tốt hơn cũng không đổi điểm xuất phát
  assert.strictEqual(dg.writing.id, 'w2');
  assert.strictEqual(dg.done, 1);
});

t('Mốc quý tính từ bài đầu vào: đi 1/3, 2/3 quãng, làm tròn 0.5; quãng từ 2 band trở lên thì báo xa', () => {
  const ms = C.ieltsMilestones({ writing: { band: 5.5 }, speaking: { band: 6 }, reading: { band: 8.5 }, listening: { band: 5.5 } }, {});
  assert.deepStrictEqual(ms.writing.quarters.map(q => q.band), [6, 6.5, 7]);   // ví dụ trong đề xuất
  assert.deepStrictEqual(ms.writing.quarters.map(q => q.date), ['2027-03-31', '2027-06-30', '2027-09-30']);
  assert.deepStrictEqual(ms.speaking.quarters.map(q => q.band), [6.5, 6.5, 7]);
  assert.deepStrictEqual(ms.reading.quarters.map(q => q.band), [8, 8, 8]);   // đã vượt đích thì giữ đích
  assert.strictEqual(ms.writing.far, false);
  assert.strictEqual(ms.listening.far, true);   // 5.5 → 8 cần 2.5 band
  const none = C.ieltsMilestones({}, {});
  assert.deepStrictEqual(none.writing.quarters.map(q => q.band), [null, null, 7]);   // chưa có bài đầu vào: chỉ biết đích
  assert.strictEqual(C.ieltsCurrentQuarter(ms.writing.quarters, '2027-04-01').id, 'q2');
  assert.strictEqual(C.ieltsCurrentQuarter(ms.writing.quarters, '2027-12-01').id, 'q3');
});

t('Kế hoạch khởi động 18–31/12: mỗi ngày một phần bài đầu vào, không ngữ pháp, không 3 bước IELTS hằng ngày', () => {
  const ctx = ie => ({ vocab: [], state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan(), ielts: ie }, settings: { ieltsDate: '2027-12-31' } });
  const d1 = C.dailyPlan('2026-12-19', ctx({}));
  const diag = d1.find(s => s.id === 'ielts_diag');
  assert.ok(diag, 'thiếu bước bài đầu vào');
  assert.strictEqual(diag.kind, 'ielts_diag_w');
  assert.strictEqual(diag.group, 'ielts');
  assert.ok(!d1.some(s => s.id === 'grammar' || s.id === 'ielts' || s.id === 'ielts_w'));
  let ie = C.normalizeIelts({});
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'w', t: 1, task: 2, type: 'opinion' });
  assert.strictEqual(C.dailyPlan('2026-12-20', ctx(ie)).find(s => s.id === 'ielts_diag').kind, 'ielts_diag_s');
  // Từ 01/01/2027 trở lại kế hoạch thường: có đề L/R, Writing, Speaking
  const jan = C.dailyPlan('2027-01-04', ctx(ie));
  assert.ok(!jan.some(s => s.id === 'ielts_diag'));
  assert.ok(jan.some(s => s.id === 'ielts') && jan.some(s => s.id === 'ielts_w') && jan.some(s => s.id === 'ielts_s'));
});

t('18/12 tối: đợt Endava tạm ngưng IELTS vẫn có bài đầu vào vì khởi động bắt đầu từ 18/12', () => {
  const plan = { label: 'Thử', start: '2026-12-17', focus: { start: '2026-12-17', end: '2026-12-21', pause: ['ielts', 'grammar', 'new'] }, days: [] };
  const ctx = { vocab: [], motorolaPlan: plan, state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan(), ielts: {} }, settings: { ieltsDate: '2027-12-31' } };
  const d18 = C.dailyPlan('2026-12-18', ctx);
  const diag = d18.find(s => s.id === 'ielts_diag');
  assert.ok(diag, 'thiếu bài đầu vào tối 18/12');
  assert.strictEqual(diag.kind, 'ielts_diag_w');
  assert.ok(!d18.some(s => s.id === 'ielts' || s.id === 'ielts_w' || s.id === 'grammar'));
  assert.ok(!C.dailyPlan('2026-12-17', ctx).some(s => s.id === 'ielts_diag'), '17/12 chưa khởi động');
});

t('ieltsBookNum/ieltsBookUse (Đợt 6.0): đọc số sách Cambridge, thi thử chỉ dùng sách 15 trở lên', () => {
  assert.strictEqual(C.ieltsBookNum('Cambridge IELTS 18'), 18);
  assert.strictEqual(C.ieltsBookNum('Cam18'), 18);
  assert.strictEqual(C.ieltsBookNum('Cambridge_IELTS_17'), 17);
  assert.strictEqual(C.ieltsBookNum('IELTS 2026'), null, 'năm không phải số sách');
  assert.strictEqual(C.ieltsBookNum('Test 3'), null);
  assert.strictEqual(C.ieltsBookNum('', 'Sách lạ', 'Cambridge 9 Test 1'), 9, 'thử lần lượt từng chuỗi');
  assert.strictEqual(C.ieltsBookUse(15), 'mock');
  assert.strictEqual(C.ieltsBookUse(21), 'mock');
  assert.strictEqual(C.ieltsBookUse(14), 'practice');
  assert.strictEqual(C.ieltsBookUse(10), 'practice');
  assert.strictEqual(C.ieltsBookUse(9), 'old');
  assert.strictEqual(C.ieltsBookUse(null), 'unknown');
  assert.strictEqual(C.IELTS_FM_MIN_BOOK, 15);
  assert.strictEqual(C.IELTS_PLAN_MIN_BOOK, 10);
});
// 23/12: trang làm bài cầm `active` suốt lượt làm, còn web chuẩn hóa dữ liệu liên tục (quét sách xong, vẽ lại thanh bên...)
t('normalizeIelts: giữ nguyên đối tượng bài đang làm, giờ nộp và trang PDF ghi vào đó không mất', () => {
  const a = C.normalizeIelts({ active: { skill: 'reading', name: 'Cambridge 10 Test 1', startedAt: 1, answers: { 1: 'A' } } });
  const run = a.active, later = C.normalizeIelts(C.normalizeIelts(a));
  run.submittedAt = 76000; run.seconds = 75; run.page = 12; run.answers[2] = 'B';
  assert.strictEqual(later.active.seconds, 75);
  assert.strictEqual(later.active.submittedAt, 76000);
  assert.strictEqual(later.active.page, 12);
  assert.deepStrictEqual(later.active.answers, { 1: 'A', 2: 'B' });
  [null, undefined, [], 'x'].forEach(x => assert.deepStrictEqual(C.normalizeIelts({ active: { skill: 'reading', name: 'X', answers: x } }).active.answers, {}, String(x)));
  assert.strictEqual(C.normalizeIelts({ active: { skill: 'la', answers: {} } }).active, null);
});
console.log(pass + ' test IELTS đạt');
