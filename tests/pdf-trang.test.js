// node tests/pdf-trang.test.js — Đợt 7: cắt trang PDF lớn trước khi đưa AI đọc
const assert = require('assert');
const P = require('../server/pdf-trang');

let pass = 0;
const jobs = [];
function t(name, fn) { jobs.push(Promise.resolve().then(fn).then(() => { pass++; }, e => { console.error('✗', name, '\n ', e.message); process.exitCode = 1; })); }

t('cửa sổ trang: lùi 1, tới thêm N trang, vị trí trang đích trong file cắt', () => {
  assert.deepStrictEqual(P.pageWindow(390, 2), { from: 389, to: 392, rel: 2 });
  assert.deepStrictEqual(P.pageWindow(1, 2), { from: 1, to: 3, rel: 1 });
  assert.deepStrictEqual(P.pageWindow(0, 0), { from: 1, to: 1, rel: 1 });
});
t('máy không có Python thì trả lý do, không ném lỗi', async () => {
  const r = await P.extractPages('a.pdf', 'b.pdf', 1, 2, { python: 'khong-co-python-tram-hoc' });
  assert.strictEqual(r.ok, false);
  assert.ok(/Python/.test(r.reason), r.reason);
});

Promise.all(jobs).then(() => { if (!process.exitCode) console.log('✓ ' + pass + ' test cắt trang PDF'); });
