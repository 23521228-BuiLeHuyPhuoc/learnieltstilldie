// node tests/cv-noi.test.js
// Luyện nói liên tục (#/phong-van-cv/noi, 16/12/2026): chọn câu theo chế độ, lô chấm nền, tổng kết lượt, đếm câu cho kế hoạch ngày.
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const K = '2026-12-17';
const cards = [
  { id: 'cpp-core-a', concept: 'A', key_points: ['a'], track: 'cpp' },
  { id: 'cpp-core-b', concept: 'B', key_points: ['b'], track: 'cpp' },
  { id: 'cpp-core-c', concept: 'C', key_points: ['c'], track: 'cpp' },
  { id: 'cpp-core-d', concept: 'D', key_points: ['d'], track: 'cpp' },
  { id: 'cpp-core-e', concept: 'E', key_points: ['e'], track: 'cpp' },
  { id: 'cpp-ptr-a', concept: 'PA', key_points: ['pa'], track: 'cpp' },
  { id: 'jd-hr-intro', concept: 'Intro', key_points: ['i'], track: 'cpp' },
];
const st = (last, day, extra) => Object.assign({ n: 2, sum: last * 2, last, day, box: last >= 4 ? 3 : 1, due: C.addDays(day, last >= 4 ? 7 : 1) }, extra || {});

t('cvqTopicList: nhận mảng hoặc chuỗi "a,b", bỏ chủ đề không có và trùng', () => {
  assert.deepStrictEqual(C.cvqTopicList('cpp-core, cpp-ptr,khong-co,cpp-core'), ['cpp-core', 'cpp-ptr']);
  assert.deepStrictEqual(C.cvqTopicList(['jd-hr', '', null]), ['jd-hr']);
  assert.deepStrictEqual(C.cvqTopicList(undefined), []);
});

t('cvqPickCards new: chỉ câu chưa luyện, giữ thứ tự thẻ, bỏ câu trong exclude', () => {
  const concepts = { 'cpp-core-a': st(2, '2026-12-10') };
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'new', 10, K), ['cpp-core-b', 'cpp-core-c', 'cpp-core-d', 'cpp-core-e']);
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'new', 2, K, ['cpp-core-b']), ['cpp-core-c', 'cpp-core-d']);
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, 'cpp-core,cpp-ptr', 'new', 10, K).slice(-1), ['cpp-ptr-a']);
});

t('cvqPickCards weak: câu ≤2 điểm hoặc đến hạn, điểm thấp trước; bỏ câu đã nói hôm nay; không lấy câu mới bù', () => {
  const concepts = {
    'cpp-core-a': st(2, '2026-12-12'),
    'cpp-core-b': st(1, '2026-12-14'),
    'cpp-core-c': st(4, '2026-12-01'),             // 4 điểm nhưng đã đến hạn (1/12 + 7 ngày)
    'cpp-core-d': st(5, '2026-12-16', { due: '2026-12-30' }),   // tốt, chưa đến hạn: không chọn
    'cpp-core-e': st(1, K),                        // đã nói hôm nay: không chọn lại
  };
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'weak', 10, K), ['cpp-core-b', 'cpp-core-a', 'cpp-core-c']);
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'weak', 1, K), ['cpp-core-b']);
  assert.strictEqual(C.cvqAvailable(cards, concepts, ['cpp-core'], 'weak', K, ['cpp-core-b']), 2);
  // Chưa luyện câu nào thì không có câu yếu
  assert.deepStrictEqual(C.cvqPickCards(cards, {}, ['cpp-core'], 'weak', 10, K), []);
});

t('cvqPickCards from: câu chưa nói lại từ ngày của mục kế hoạch được chọn trước (việc dồn không lặp câu đã tính)', () => {
  const concepts = {
    'cpp-core-a': st(1, '2026-12-17'),   // đã nói lại hôm 17/12 (đã tính cho mục ngày 17), vẫn yếu
    'cpp-core-b': st(2, '2026-12-12'),   // chưa nói lại từ 17/12
  };
  const k = '2026-12-18';
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'weak', 10, k), ['cpp-core-a', 'cpp-core-b']);
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'weak', 10, k, [], '2026-12-17'), ['cpp-core-b', 'cpp-core-a']);
});

t('cvqPickCards worst: mọi câu đã luyện, điểm lần cuối thấp trước rồi điểm trung bình thấp trước', () => {
  const concepts = {
    'cpp-core-a': { n: 3, sum: 12, last: 3, day: '2026-12-15', box: 2, due: '2026-12-25' },
    'cpp-core-b': { n: 3, sum: 6, last: 3, day: '2026-12-15', box: 1, due: '2026-12-25' },
    'cpp-core-c': { n: 1, sum: 5, last: 5, day: '2026-12-15', box: 2, due: '2026-12-25' },
    'cpp-core-d': { n: 2, sum: 2, last: 1, day: '2026-12-14', box: 1, due: '2026-12-15' },
  };
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'worst', 3, K), ['cpp-core-d', 'cpp-core-b', 'cpp-core-a']);
  assert.deepStrictEqual(C.cvqPickCards(cards, concepts, ['cpp-core'], 'chế-độ-lạ', 10, K), ['cpp-core-e'], 'chế độ lạ coi như new');
});

t('cvqPickBatch: lấy các câu đang chờ chấm theo thứ tự, tối đa 3', () => {
  const items = [{ status: 'done' }, { status: 'wait' }, { status: 'grading' }, { status: 'wait' }, { status: 'ask' }, { status: 'wait' }, { status: 'wait' }];
  assert.deepStrictEqual(C.cvqPickBatch(items), [1, 3, 5]);
  assert.deepStrictEqual(C.cvqPickBatch(items, 1), [1]);
  assert.deepStrictEqual(C.cvqPickBatch(items, 99), [1, 3, 5]);
  assert.deepStrictEqual(C.cvqPickBatch([]), []);
  assert.strictEqual(C.CVQ_MAX_BATCH, 3);
});

t('cvqRoundSummary: điểm TB tính lần nói đầu, câu yếu xét cả lượt nói lại (kể cả câu gốc số 0), gom lỗi lặp lại', () => {
  const res = (score, fix_kind, english) => ({ score, verdict_vi: 'x', fix_kind, fix_vi: fix_kind === 'none' ? '' : 'Sửa ' + fix_kind, say_en: 'y', english: english || [] });
  const en = kind => ({ said: 'he go', better: 'he goes', kind });
  const items = [
    { cardId: 'a', status: 'done', result: res(2, 'thieu-y', [en('dong-tu')]) },
    { cardId: 'b', status: 'done', result: res(2, 'thieu-y', [en('dong-tu'), en('mao-tu')]) },
    { cardId: 'c', status: 'done', result: res(5, 'none') },
    { cardId: 'd', status: 'skip' },
    { cardId: 'e', status: 'wait' },
    { cardId: 'f', status: 'ask' },
    { cardId: 'a', status: 'done', retryOf: 0, result: res(4, 'thieu-vi-du') },   // nói lại câu 1 được 4 điểm: không còn yếu
    { cardId: 'b', status: 'grading', retryOf: 1 },
  ];
  const s = C.cvqRoundSummary(items);
  assert.strictEqual(s.graded, 3);
  assert.strictEqual(s.avg, 3);
  assert.strictEqual(s.low, 2);
  assert.deepStrictEqual(s.weakIds, ['b', 'd'], 'câu bấm "Không biết" cũng là câu yếu cần nói lại');
  assert.strictEqual(s.answered, 5, 'đã nói 5 câu (kể cả bỏ qua và đang chờ), câu chưa hỏi không tính');
  assert.strictEqual(s.pending, 2);
  // Hai loại lỗi cùng 2 lần: nội dung đứng trước tiếng Anh; lượt nói lại không tính vào lỗi
  assert.deepStrictEqual(s.top.map(x => [x.group, x.kind, x.count, x.qs.join(',')]), [['content', 'thieu-y', 2, '1,2'], ['en', 'dong-tu', 2, '1,2'], ['en', 'mao-tu', 1, '2']]);
  assert.ok(s.top[0].repeated && !s.top[2].repeated);
  assert.strictEqual(s.top[0].label, C.CVQ_FIX_KINDS['thieu-y']);
  assert.deepStrictEqual(s.top[1].example, { said: 'he go', better: 'he goes' });
  const empty = C.cvqRoundSummary([]);
  assert.deepStrictEqual([empty.avg, empty.top, empty.weakIds], [null, [], []]);
  assert.ok(C.cvqIsRetry({ retryOf: 0 }) && !C.cvqIsRetry({}) && !C.cvqIsRetry({ retryOf: -1 }));
});

t('ivRecordAnswer lưu ngày luyện lần đầu (first), lần sau giữ nguyên; dữ liệu cũ không có first', () => {
  const a = C.ivRecordAnswer(null, { score: 2 }, '2026-12-17');
  assert.strictEqual(a.first, '2026-12-17');
  const b = C.ivRecordAnswer(a, { score: 4 }, '2026-12-19');
  assert.deepStrictEqual([b.first, b.n, b.day], ['2026-12-17', 2, '2026-12-19']);
  const old = C.ivRecordAnswer({ n: 3, sum: 6, last: 2, day: '2026-12-01', box: 1, due: '2026-12-02' }, { score: 3 }, '2026-12-17');
  assert.strictEqual(old.first, '');
});

t('cvqCountsFor: mục "new" đếm câu luyện lần đầu từ ngày của mục (ôn lại sau vẫn đếm), mục "weak" đếm câu đã có từ trước', () => {
  const from = '2026-12-17';
  const moi = C.ivRecordAnswer(null, { score: 3 }, '2026-12-17');
  const moiOnLai = C.ivRecordAnswer(moi, { score: 4 }, '2026-12-20');
  const cu = C.ivRecordAnswer({ n: 2, sum: 3, last: 1, day: '2026-12-08', box: 1, due: '2026-12-09' }, { score: 2 }, '2026-12-17');
  assert.ok(C.cvqCountsFor(moi, 'new', from) && !C.cvqCountsFor(moi, 'weak', from));
  assert.ok(C.cvqCountsFor(moiOnLai, 'new', from) && !C.cvqCountsFor(moiOnLai, 'weak', from), 'ôn lại câu mới không làm tụt số câu mới');
  assert.ok(C.cvqCountsFor(cu, 'weak', from) && C.cvqCountsFor(cu, 'worst', from) && !C.cvqCountsFor(cu, 'new', from));
  assert.ok(!C.cvqCountsFor({ n: 2, sum: 3, last: 1, day: '2026-12-08' }, 'weak', from), 'chưa nói lại từ ngày của mục');
  assert.ok(C.cvqCountsFor({ n: 1, sum: 3, last: 3, day: '2026-12-17' }, 'new', from), 'dữ liệu không có first: n = 1 là câu mới');
  assert.ok(!C.cvqCountsFor({ n: 0 }, 'new', from) && !C.cvqCountsFor(null, 'new', from));
});

t('cvqHref: địa chỉ màn Nói liên tục kèm chủ đề, chế độ và ngày của mục', () => {
  assert.strictEqual(C.cvqHref(['cpp-core', 'cpp-ptr'], 'weak', '2026-12-17'), '#/phong-van-cv/noi?topic=cpp-core%2Ccpp-ptr&mode=weak&from=2026-12-17');
  assert.strictEqual(C.cvqHref(['jd-hr'], 'xyz'), '#/phong-van-cv/noi?topic=jd-hr&mode=new');
});

console.log(pass + ' test nói liên tục đạt');
