// node tests/grammar-cache.test.js
const assert = require('assert');
const GC = require('../server/grammar-cache.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('isValidTopicId: chấp nhận slug chuẩn, chặn đường dẫn và ký tự lạ', () => {
  assert.strictEqual(GC.isValidTopicId('inversion-dao-ngu'), true);
  assert.strictEqual(GC.isValidTopicId('bo-sung-mao-tu-a-an-the'), true);
  assert.strictEqual(GC.isValidTopicId('a1'), true);
  ['', '../etc', 'Inversion', 'a_b', 'a b', '-abc', 'abc-', 'a--b', 'a'.repeat(121), null, undefined, 123].forEach(id => {
    assert.strictEqual(GC.isValidTopicId(id), false, 'phải chặn: ' + String(id));
  });
});

t('sanitizeCacheEntry: chuẩn hóa trường hợp lệ và báo lỗi khi thiếu summary_vi', () => {
  const ok = GC.sanitizeCacheEntry({
    summary_vi: '  Giải thích ngắn gọn.  ',
    examples: [
      { en: ' An email was sent. ', vi: ' Một email đã được gửi. ', highlight: ' An email ' },
      { en: '', vi: 'Thiếu en -> bỏ' },
    ],
    vietnamese_mistakes: [
      { wrong: 'I am agree.', right: 'I agree.', why_vi: 'Không ghép be với agree.' },
      { wrong: 'Only wrong' },
    ],
    ielts_usage_vi: '  Dùng trong Writing Task 2. ',
  }, 1700000000000);
  assert.ok(!ok.error);
  assert.strictEqual(ok.item.summary_vi, 'Giải thích ngắn gọn.');
  assert.strictEqual(ok.item.examples.length, 1);
  assert.strictEqual(ok.item.examples[0].highlight, 'An email');
  assert.strictEqual(ok.item.vietnamese_mistakes.length, 1);
  assert.strictEqual(ok.item.ielts_usage_vi, 'Dùng trong Writing Task 2.');
  assert.strictEqual(ok.item.updatedAt, 1700000000000);

  assert.ok(GC.sanitizeCacheEntry(null).error);
  assert.ok(GC.sanitizeCacheEntry([]).error);
  assert.ok(GC.sanitizeCacheEntry({ summary_vi: '   ' }).error);
});

t('setCacheEntry và getCacheEntry: mỗi chủ điểm một khóa, không sửa đổi object gốc', () => {
  const initial = { 'bo-sung-mao-tu-a-an-the': { summary_vi: 'Cũ', examples: [], vietnamese_mistakes: [], toeic_usage_vi: '', updatedAt: 1 } };
  const r = GC.setCacheEntry(initial, 'inversion-dao-ngu', { summary_vi: 'Đảo ngữ', examples: [{ en: 'Not only...', vi: 'Không chỉ...' }], vietnamese_mistakes: [], toeic_usage_vi: 'Writing Q8' }, 2000);
  assert.ok(!r.error);
  assert.strictEqual(Object.keys(initial).length, 1); // không mutate object cũ
  assert.strictEqual(Object.keys(r.cache).length, 2);
  assert.strictEqual(GC.getCacheEntry(r.cache, 'inversion-dao-ngu').summary_vi, 'Đảo ngữ');
  assert.strictEqual(GC.getCacheEntry(r.cache, 'bo-sung-mao-tu-a-an-the').summary_vi, 'Cũ');
  assert.strictEqual(GC.getCacheEntry(r.cache, 'chua-co'), null);
  assert.strictEqual(GC.getCacheEntry(r.cache, '../bad'), null);
  assert.ok(GC.setCacheEntry(initial, '../bad', { summary_vi: 'x' }).error);
  assert.ok(GC.setCacheEntry(initial, 'inversion-dao-ngu', {}).error);
});

console.log(pass + ' test grammar-cache đạt');
