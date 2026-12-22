// Nhãn độ khó dùng chung (C.lessonLevel): band phải nằm trong khoảng CEFR của ielts.org
const assert = require('assert');
const C = require('../js/core.js');
let n = 0;
const t = (ten, f) => { try { f(); n++; } catch (e) { console.log('✗ ' + ten + ': ' + e.message); process.exitCode = 1; } };

t('chỉ ghi cấp thì lấy cả khoảng band của cấp', () => {
  assert.strictEqual(C.lessonLevel('C1').text, 'Khó · band 7.0–8.0');
  assert.strictEqual(C.lessonLevel('b2').text, 'Vừa · band 5.5–6.5');
  assert.strictEqual(C.lessonLevel({ cefr: 'C2' }).text, 'Rất khó · band 8.5–9.0');
  assert.strictEqual(C.lessonLevel('B1').text, 'Nền tảng · band 4.0–5.0');
});
t('ghi band hẹp hơn trong khoảng của cấp', () => {
  const l = C.lessonLevel({ cefr: 'C1', band: [7.5, 8], why: 'EGP C1' });
  assert.strictEqual(l.band, '7.5–8.0');
  assert.ok(l.title.includes('EGP C1') && l.title.includes('không phải điểm của bạn'));
  assert.strictEqual(C.lessonLevel({ cefr: 'C1', band: [7, 7] }).band, '7.0');
});
t('sai định dạng hoặc band ngoài khoảng thì trả null, không đoán', () => {
  [null, undefined, '', 'A1', 'C3', {}, { band: [7, 8] }, { cefr: 'B2', band: [7, 8] }, { cefr: 'C1', band: [8, 7] },
    { cefr: 'C1', band: [7.2, 8] }, { cefr: 'C1', band: 7 }, { cefr: 'C1', band: [7] }, { cefr: 'C1', band: ['x', 8] }, 7]
    .forEach(x => assert.strictEqual(C.lessonLevel(x), null, JSON.stringify(x)));
});
t('band ghi dạng chữ số vẫn nhận', () => assert.strictEqual(C.lessonLevel({ cefr: 'C1', band: ['7', '7.5'] }).band, '7.0–7.5'));
t('sắp dễ trước, khó sau, chưa có nhãn xếp cuối', () => {
  const ds = [null, 'C2', { cefr: 'C1', band: [7.5, 8] }, 'B2', 'C1', 'B1'];
  assert.deepStrictEqual(ds.slice().sort((a, b) => C.lessonLevelRank(a) - C.lessonLevelRank(b)).map(x => (x && x.band ? 'C1+' : x)), ['B1', 'B2', 'C1', 'C1+', 'C2', null]);
});
console.log((process.exitCode ? '✗ ' : '✓ ') + 'nhan-do-kho: ' + n + ' kiểm tra đạt');
