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
  const r = GC.setCacheEntry(initial, 'inversion-dao-ngu', { summary_vi: 'Đảo ngữ', examples: [{ en: 'Not only...', vi: 'Không chỉ...' }], vietnamese_mistakes: [], ielts_usage_vi: 'Writing Task 2' }, 2000);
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

t('Bản TOEIC cũ: không ghi mới, khu IELTS không hiện, báo legacy', () => {
  const toeicOnly = { summary_vi: 'Đảo ngữ', examples: [], vietnamese_mistakes: [], toeic_usage_vi: 'Dùng trong TOEIC Writing Q8' };
  assert.ok(GC.sanitizeCacheEntry(toeicOnly).error);
  assert.ok(GC.setCacheEntry({}, 'inversion-dao-ngu', toeicOnly).error);
  const cache = { 'inversion-dao-ngu': Object.assign({ updatedAt: 1 }, toeicOnly) };
  assert.strictEqual(GC.isIeltsEntry(cache['inversion-dao-ngu']), false);
  assert.deepStrictEqual(GC.getIeltsView(cache, 'inversion-dao-ngu'), { item: null, legacy: true });
  assert.deepStrictEqual(GC.getIeltsView(cache, 'chua-co'), { item: null, legacy: false });
  assert.deepStrictEqual(GC.getIeltsView(cache, '../bad'), { item: null, legacy: false });
  // Bản cũ có cả toeic lẫn ielts rỗng vẫn là bản cũ
  assert.strictEqual(GC.isIeltsEntry({ summary_vi: 'x', ielts_usage_vi: '  ', toeic_usage_vi: 'y' }), false);
});

t('Soạn bản IELTS đè bản TOEIC: hiện bản IELTS, bản cũ vẫn giữ trong toeic_legacy, soạn lại vẫn giữ', () => {
  const old = { summary_vi: 'Cũ', examples: [{ en: 'The invoice was sent.', vi: 'Hóa đơn đã gửi.' }], vietnamese_mistakes: [], toeic_usage_vi: 'TOEIC Part 5', updatedAt: 1 };
  const cache = { 'cau-bi-dong-co-ban-passive-voice': old };
  const ielts = { summary_vi: 'Bị động', examples: [{ en: 'Data were collected in 2020.', vi: 'Dữ liệu được thu năm 2020.' }], vietnamese_mistakes: [], ielts_usage_vi: 'Task 1 quy trình' };
  const r = GC.setCacheEntry(cache, 'cau-bi-dong-co-ban-passive-voice', ielts, 5);
  assert.ok(!r.error);
  assert.strictEqual(r.item.ielts_usage_vi, 'Task 1 quy trình');
  assert.strictEqual(r.item.toeic_legacy, undefined);
  const saved = r.cache['cau-bi-dong-co-ban-passive-voice'];
  assert.deepStrictEqual(saved.toeic_legacy, old);
  const v = GC.getIeltsView(r.cache, 'cau-bi-dong-co-ban-passive-voice');
  assert.strictEqual(v.legacy, false);
  assert.strictEqual(v.item.summary_vi, 'Bị động');
  assert.strictEqual(cache['cau-bi-dong-co-ban-passive-voice'], old); // không sửa object gốc
  const r2 = GC.setCacheEntry(r.cache, 'cau-bi-dong-co-ban-passive-voice', Object.assign({}, ielts, { summary_vi: 'Bị động 2' }), 6);
  assert.deepStrictEqual(r2.cache['cau-bi-dong-co-ban-passive-voice'].toeic_legacy, old);
  // Chủ điểm chưa từng có bản cũ thì không có toeic_legacy
  const r3 = GC.setCacheEntry({}, 'inversion-dao-ngu', ielts, 7);
  assert.strictEqual('toeic_legacy' in r3.cache['inversion-dao-ngu'], false);
});

console.log(pass + ' test grammar-cache đạt');
