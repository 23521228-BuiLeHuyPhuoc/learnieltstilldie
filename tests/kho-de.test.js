/* Kho đề TOEIC S&W (server/kho-de.js): tình huống gợi ý và chặn đề trùng theo nội dung. */
'use strict';
const assert = require('assert');
const K = require('../server/kho-de.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}
// Số ngẫu nhiên cố định để test lặp lại được
function rngCoDinh(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }

t('mỗi dạng có đủ tình huống, không trùng nhau', () => {
  for (const [k, list] of Object.entries(K.TINH_HUONG)) {
    assert.ok(list.length >= 25, k + ' quá ít tình huống: ' + list.length);
    assert.strictEqual(new Set(list.map(x => x.toLowerCase())).size, list.length, k + ' có tình huống lặp');
  }
});

t('bốc tình huống: ưu tiên cái chưa dùng gần đây, đủ số lượng, không lặp trong một lượt', () => {
  const list = K.TINH_HUONG.s_q57;
  const recent = list.slice(0, list.length - 3);
  const pick = K.chonTinhHuong('s_q57', 5, recent, rngCoDinh(7));
  assert.strictEqual(pick.length, 5);
  assert.strictEqual(new Set(pick).size, 5);
  assert.deepStrictEqual(pick.slice(0, 3).sort(), list.slice(-3).sort(), '3 cái chưa dùng phải được chọn trước');
  assert.deepStrictEqual(K.chonTinhHuong('vocab_quiz', 3, [], Math.random), []);
});

t('chặn đề trùng nội dung dù tên chủ đề khác; đề khác thì giữ', () => {
  const a = { topic: 'Gym ad', text: 'Are you ready to transform your daily routine? Join Peak Fitness Studio in downtown Seattle before Friday and enjoy your first month for only $29! Our modern facility offers yoga classes, strength training, and personal coaching.' };
  const b = { topic: 'Fitness studio promotion', text: 'Ready to transform your daily routine? Join Peak Fitness Studio downtown before Friday and enjoy the first month for only $29. Our modern facility offers yoga classes, strength training and personal coaching.' };
  const c = { topic: 'Train delay', text: 'Attention, passengers waiting for the 4:15 express train to Chicago. Due to track maintenance near Oakwood Station, this train will now depart from Platform 7 instead of Platform 3.' };
  const daCo = [K.vanTay('s_q12', a)];
  assert.strictEqual(K.biTrung('s_q12', b, daCo), true);
  assert.strictEqual(K.biTrung('s_q12', c, daCo), false);
  // Q11: cùng ý kiến hỏi lại kiểu khác vẫn bị chặn; đề khác thì không
  const q1 = { question: 'Do you agree or disagree with the following statement? Working from home is better than working in an office. Give specific reasons and examples to support your opinion.' };
  const q2 = { question: 'Some people think working from home is better than working in an office. Do you agree or disagree? Give specific reasons and examples to support your opinion.' };
  const q3 = { question: 'What is the most important quality of a good manager? Give specific reasons and examples to support your opinion.' };
  assert.strictEqual(K.biTrung('s_q11', q2, [K.vanTay('s_q11', q1)]), true);
  assert.strictEqual(K.biTrung('s_q11', q3, [K.vanTay('s_q11', q1)]), false);
  // Q8–10 và email lấy đúng phần nội dung
  assert.ok(K.noiDung('s_q810', { title: 'Workshop', lines: ['9:00 | Opening'], questions: ['When?'] }).includes('Opening'));
  assert.ok(K.noiDung('w_email', { email: { subject: 'Refund', body: 'I would like a refund.' } }).includes('refund'));
  assert.strictEqual(K.biTrung('s_q12', { text: '' }, daCo), false);
});

console.log(pass + ' test kho đề đạt, ' + fail + ' test lỗi');
if (fail) process.exitCode = 1;
