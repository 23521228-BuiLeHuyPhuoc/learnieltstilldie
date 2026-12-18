// node tests/ielts-buf.test.js — lọc trùng kho đề IELTS do AI soạn theo nội dung, không theo nhãn topic (18/12/2026)
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const Q = 'Some people think that governments should spend more money on public transport than on roads. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience.';
const Q2 = 'In many countries, people are living longer than ever before. Do the advantages of this outweigh the disadvantages? Give reasons for your answer and include any relevant examples from your own knowledge or experience.';
const keyW2 = it => C.ieltsBufKey('ielts_w2', it);

t('Task 2: cùng câu hỏi, khác nhãn topic → trùng', () => {
  const a = { topic: 'Transport', type: 'opinion', question: Q };
  const b = { topic: 'Government spending', type: 'opinion', question: Q };
  assert.strictEqual(keyW2(a), keyW2(b));
  assert.deepStrictEqual(C.dedupeByKey([a, b], keyW2), [a]);
});

t('Task 2: khác câu hỏi, cùng nhãn topic → không trùng', () => {
  const a = { topic: 'Society', type: 'opinion', question: Q };
  const b = { topic: 'Society', type: 'advdis', question: Q2 };
  assert.notStrictEqual(keyW2(a), keyW2(b));
  assert.strictEqual(C.dedupeByKey([a, b], keyW2).length, 2);
});

t('Task 2: khác hoa thường, dấu câu, khoảng trắng vẫn là cùng đề', () => {
  const a = { topic: 'x', question: Q };
  const b = { topic: 'y', question: '  ' + Q.toUpperCase().replace(/\./g, ' . ').replace(/ /g, '   ') };
  assert.strictEqual(keyW2(a), keyW2(b));
});

t('Task 1, Speaking, Reading: khóa theo đề bài, thẻ Part 2, nội dung bài đọc', () => {
  const p = 'The graph below shows the percentage of households with internet access in three countries between 2000 and 2020.';
  assert.strictEqual(C.ieltsBufKey('ielts_w1', { topic: 'Internet', prompt: p }), C.ieltsBufKey('ielts_w1', { topic: 'Households', prompt: p }));
  assert.notStrictEqual(C.ieltsBufKey('ielts_w1', { topic: 'Internet', prompt: p }), C.ieltsBufKey('ielts_w1', { topic: 'Internet', prompt: p.replace('three', 'four') }));
  const s1 = { topic: 'Books', part1: { theme: 'music' }, part2: { title: 'Describe a book you enjoyed reading' } };
  const s2 = { topic: 'Reading', part1: { theme: 'weather' }, part2: { title: 'Describe a book you enjoyed reading.' } };
  const s3 = { topic: 'Books', part1: { theme: 'music' }, part2: { title: 'Describe a library you have visited' } };
  assert.strictEqual(C.ieltsBufKey('ielts_s_set', s1), C.ieltsBufKey('ielts_s_set', s2));
  assert.notStrictEqual(C.ieltsBufKey('ielts_s_set', s1), C.ieltsBufKey('ielts_s_set', s3));
  const paras = ['Bees are declining across Europe.', 'Scientists in Spain have tracked hives since 2004.'];
  assert.strictEqual(C.ieltsBufKey('ielts_r_set', { title: 'A', topic: 'Bees', paragraphs: paras }), C.ieltsBufKey('ielts_r_set', { title: 'B', topic: 'Insects', paragraphs: paras }));
  assert.notStrictEqual(C.ieltsBufKey('ielts_r_set', { paragraphs: paras }), C.ieltsBufKey('ielts_r_set', { paragraphs: ['Coral reefs are bleaching.'] }));
  // Dạng lưu trong kho sau ieltsRFromAI: paras [{ l, s: [câu] }]
  const stored = { title: 'A', paras: [{ l: 'A', s: ['Bees are declining across Europe.'] }, { l: 'B', s: ['Scientists in Spain have tracked hives since 2004.'] }] };
  assert.ok(C.ieltsBufKey('ielts_r_set', stored));
  assert.strictEqual(C.ieltsBufKey('ielts_r_set', stored), C.ieltsBufKey('ielts_r_set', { paragraphs: paras }));
  assert.notStrictEqual(C.ieltsBufKey('ielts_r_set', stored), C.ieltsBufKey('ielts_r_set', { paras: [{ l: 'A', s: ['Coral reefs are bleaching.'] }] }));
});

t('Thiếu nội dung → khóa rỗng, không lọc; loại khác không dùng khóa này', () => {
  assert.strictEqual(C.ieltsBufKey('ielts_w2', { topic: 'x' }), '');
  assert.strictEqual(C.ieltsBufKey('ielts_s_set', { topic: 'x' }), '');
  assert.strictEqual(C.ieltsBufKey('ielts_w2', null), '');
  assert.strictEqual(C.ieltsBufKey('grammar_spot', { question: Q }), '');
  const a = { topic: 'x' }, b = { topic: 'x' };
  assert.strictEqual(C.dedupeByKey([a, b], keyW2).length, 2);
});

t('dedupeByKey: lọc theo khóa đã có (kho, lịch sử) và thêm khóa mới vào', () => {
  const old = { question: Q };
  const seen = new Set([keyW2(old)]);
  const got = [{ topic: 'new label', question: Q }, { topic: 'b', question: Q2 }, null];
  const out = C.dedupeByKey(got, keyW2, seen);
  assert.deepStrictEqual(out.map(x => x.question), [Q2]);
  assert.ok(seen.has(keyW2({ question: Q2 })));
  assert.deepStrictEqual(C.dedupeByKey(null, keyW2), []);
});

console.log(pass + ' test kho đề IELTS đạt');
