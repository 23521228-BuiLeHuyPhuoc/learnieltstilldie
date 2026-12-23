// Công cụ kiểm file khai đề: bắt lỗi web sẽ chấm sai, không báo oan đề khai đúng
const assert = require('assert');
const { checkTest, rangeText } = require('../scripts/kiem-de-json.js');
let ok = 0;
const t = (name, f) => { try { f(); ok++; } catch (e) { console.log('✗ ' + name + ' \n  ' + e.message); process.exitCode = 1; } };
const rKey = () => [].concat(Array(5).fill('TRUE'), ['NOT GIVEN'], Array(7).fill('(the) river / stream'), ['iv', 'ix', 'x', 'v', 'i'], ['A', 'B', 'C', 'D'], ['B / E', 'B / E', 'YES', 'NO'], Array(10).fill('C'), ['1,200', '20%', 'lab / laboratory', 'the 11(th) (of) June']);
const rTypes = [[1, 6, 'tfng'], [7, 13, 'summary'], [14, 18, 'headings'], [19, 22, 'match-info'], [23, 24, 'mcq'], [25, 26, 'ynng'], [27, 36, 'match-features'], [37, 40, 'short']];
const r = more => Object.assign({ skill: 'reading', name: 'Vol 1 Test 1', secPages: [1, 5, 9], keyPdf: 'x.pdf', key: rKey(), types: rTypes }, more);
t('đề khai đúng thì không lỗi, không nhắc', () => {
  const c = checkTest(r());
  assert.deepStrictEqual([c.errors, c.warns, c.units, c.keyed], [[], [], 3, 40]);
});
t('keyNotes phải là mảng chữ, mỗi câu không trống và tối đa 400 ký tự', () => {
  const e = x => checkTest(r({ key: rKey(), keyNotes: x })).errors.filter(s => /keyNotes/.test(s)).length;
  assert.strictEqual(e(['Câu 23–24: web chấm B và C.']), 0);
  assert.strictEqual(e(undefined), 0);
  ['Câu 3', [''], [5], ['x'.repeat(401)], {}].forEach(x => assert.strictEqual(e(x), 1, JSON.stringify(x).slice(0, 40)));
});
t('đáp án sai kiểu so với dạng câu', () => {
  const k = rKey(); k[0] = 'T'; k[13] = 'A river'; k[18] = 'bridge'; k[24] = 'TRUE';
  const e = checkTest(r({ key: k })).errors.join('\n');
  [/câu 1 \(tfng\)/, /câu 14 \(headings\)/, /câu 19 \(match-info\)/, /câu 25 \(ynng\)/].forEach(re => assert.ok(re.test(e), e));
});
t('hai bộ đáp án ghi khác nhau thì được khai "FALSE / NOT GIVEN", ba khả năng hoặc chữ lạ thì không', () => {
  const k = rKey(); k[0] = 'FALSE / NOT GIVEN'; k[24] = 'YES / NOT GIVEN';
  const r1 = checkTest(r({ key: k }));
  assert.deepStrictEqual(r1.errors, []);
  k[0] = 'TRUE / FALSE / NOT GIVEN'; k[1] = 'TRUE / YES'; k[24] = 'YES / FALSE';
  const e = checkTest(r({ key: k })).errors.join('\n');
  [/câu 1 \(tfng\)/, /câu 2 \(tfng\)/, /câu 25 \(ynng\)/].forEach(re => assert.ok(re.test(e), e));
});
t('thiếu đáp án, thiếu dạng câu, dạng lạ, trang lùi, ngoặc hở', () => {
  const k = rKey(); k[4] = ''; k[5] = ''; k[7] = '(the river';
  const e = checkTest(r({ key: k, types: rTypes.slice(0, 7).concat([[37, 39, 'form']]), secPages: [9, 5, 12] })).errors.join('\n');
  [/thiếu đáp án câu 5–6/, /thiếu dạng câu 37–40/, /"form" không có trong reading/, /không tăng dần/, /ngoặc không khép/].forEach(re => assert.ok(re.test(e), e));
});
t('chọn 2 trong 5: số chữ phải bằng số câu', () => {
  const k = rKey(); k[23] = 'C';
  assert.ok(/câu 23 \(mcq\): "B \/ E" có 2 chữ cho 1 câu/.test(checkTest(r({ key: k })).warns.join('\n')));
});
t('phần sách thiếu hoặc trùng đề khác thì không đòi đáp án của phần đó', () => {
  const k = rKey().map((v, i) => (i >= 13 && i < 26 ? '' : v));
  assert.deepStrictEqual(checkTest(r({ key: k, secPages: [1, 0, 9] })).errors, []);
  assert.deepStrictEqual(checkTest(r({ key: k, dupOf: ['', 'Vol 2 Test 1', ''] })).errors, []);
  assert.strictEqual(checkTest(r({ key: k, dupOf: ['', 'Vol 2 Test 1', ''] })).units, 2);
});
t('câu bản in bị mất (missQ) thì không đòi đáp án; khai mất mà vẫn có đáp án là lỗi', () => {
  const k = rKey(); [24, 25, 26].forEach(n => { k[n - 1] = ''; });
  const ty = rTypes.map(x => x.slice()).map(x => (x[0] <= 26 && x[1] >= 24 ? (x[0] < 24 ? [x[0], 23, x[2]] : null) : x)).filter(Boolean);
  const c = checkTest(r({ key: k, types: ty, missQ: [24, 25, 26] }));
  assert.deepStrictEqual([c.errors, c.need], [[], 37]);
  assert.ok(/câu 1 khai là bản in bị mất/.test(checkTest(r({ missQ: [1] })).errors.join()));
  assert.ok(/"missQ" phải là mảng/.test(checkTest(r({ missQ: 'câu 3' })).errors.join()));
});
t('đề Nghe: một file cả đề mà chưa tách Part thì nhắc, đoạn nghe quá ngắn cũng nhắc', () => {
  const L = more => Object.assign({ skill: 'listening', name: 'Vol 1 Test 1', secPages: [1, 2, 3, 4], keyPdf: 'x.pdf', audio: ['a.mp3', '', '', ''], key: Array(40).fill('word'), types: [[1, 40, 'form']] }, more);
  assert.ok(/chưa khai "audioAt"/.test(checkTest(L()).warns.join()));
  assert.ok(/Part 2: đoạn nghe/.test(checkTest(L({ audio: Array(4).fill('a.mp3'), audioAt: [[0, 400], [400, 420], [420, 900], [900, 1500]] })).warns.join()));
});
t('đề để AI đọc trang đáp án thì chỉ nhắc một dòng; khai nửa chừng là lỗi', () => {
  const c = checkTest(r({ key: undefined, types: undefined }));
  assert.deepStrictEqual([c.errors, c.warns], [[], ['chưa khai sẵn đáp án, web nhờ AI đọc trang đáp án']]);
  assert.ok(/thiếu đáp án câu 2–40/.test(checkTest(r({ key: ['TRUE'] })).errors.join()));
});
t('rangeText gom số liền nhau', () => assert.strictEqual(rangeText([1, 2, 3, 7, 9, 10]), '1–3, 7, 9–10'));
console.log(ok + ' test kiểm file khai đề đạt');
