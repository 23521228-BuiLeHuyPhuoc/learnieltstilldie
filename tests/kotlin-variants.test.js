/* server/kotlin-variants.js: bài ôn Kotlin là bài MỚI cùng kiến thức. AI giả + bộ chấm giả, không gọi agy hay kotlinc thật. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { KotlinVariants, learnedUpTo } = require('../server/kotlin-variants.js');

let pass = 0, fail = 0;
const tests = [];
const t = (name, fn) => tests.push({ name, fn });

const lesson = { id: 'c01-l04', title: 'if và when', concepts: ['when', 'if-expression'], goals: ['g'], exercises: [
  { id: 'c01-l04-e1', level: 1, title: 'Xếp loại', prompt: 'p', starter: 's', tests: [{ name: 'a', expr: 'grade(9)', expect: '"Giỏi"' }], solution: 'fun grade(x: Int) = "Giỏi"' },
  { id: 'c01-l04-e9', kind: 'android', title: 'Android', files: [] },
] };
const curriculum = { chapters: [{ id: 'c01', lessons: [{ id: 'c01-l01', concepts: ['main', 'println'] }, { id: 'c01-l04', concepts: ['when'] }, { id: 'c01-l05', concepts: ['for-range'] }] }] };
function make(opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-test-'));
  const calls = { gen: [], run: [] };
  const kv = new KotlinVariants({
    userDir: dir,
    readLesson: id => (id === 'c01-l04' ? { lesson } : null),
    curriculum: () => curriculum,
    generate: async input => { calls.gen.push(input); return opts.gen(calls.gen.length, input); },
    run: async x => { calls.run.push(x); return opts.run(x, calls); },
  });
  return { kv, dir, calls };
}
const goodEx = n => ({ title: 'Bài ôn ' + n, prompt: 'Viết f', starter: 'fun f() = 0', solution: 'fun f() = 1', tests: [{ name: 't', expr: 'f()', expect: '1' }, { name: 'u', expr: 'f()', expect: '1' }], hints: ['a', 'b', 'c'] });
const judge = x => ({ verdict: x.code === 'fun f() = 1' ? 'Accepted' : 'Wrong Answer', results: [{ name: 't', status: x.code === 'fun f() = 1' ? 'OK' : 'WA', actual: '0', expected: '1' }] });

t('khái niệm đã học tính tới đúng bài học', () => {
  assert.deepStrictEqual(learnedUpTo(curriculum, 'c01-l04'), ['main', 'println', 'when']);
});

t('soạn bài mới, chạy thật lời giải, lưu với id <gốc>-btN; lần sau dùng lại bài chưa làm', async () => {
  const { kv, dir, calls } = make({ gen: n => goodEx(n), run: judge });
  try {
    const r1 = await kv.variantFor('c01-l04-e1', {});
    assert.strictEqual(r1.ex.id, 'c01-l04-e1-bt1');
    assert.strictEqual(r1.ex.variantOf, 'c01-l04-e1');
    assert.strictEqual(calls.run.length, 2);                                 // lời giải + code khởi đầu
    assert.deepStrictEqual(calls.gen[0].learned, ['main', 'println', 'when']);
    assert.strictEqual(calls.gen[0].base.id, 'c01-l04-e1');
    assert.deepStrictEqual(kv.get('c01-l04-e1-bt1').title, 'Bài ôn 1');      // server chấm theo id
    const r2 = await kv.variantFor('c01-l04-e1', {});                          // chưa làm → dùng lại
    assert.strictEqual(r2.ex.id, 'c01-l04-e1-bt1'); assert.strictEqual(r2.reused, true);
    const r3 = await kv.variantFor('c01-l04-e1', { solvedIds: ['c01-l04-e1-bt1'] });   // đã làm → soạn bài mới
    assert.strictEqual(r3.ex.id, 'c01-l04-e1-bt2');
    assert.deepStrictEqual(calls.gen[1].avoid, ['Bài ôn 1']);                  // dặn AI tránh bài cũ
    const r4 = await kv.variantFor('c01-l04-e1', { fresh: true });             // "Đổi bài khác"
    assert.strictEqual(r4.ex.id, 'c01-l04-e1-bt3');
    assert.strictEqual(kv.get('c01-l04-e1-bt9'), null);
    assert.strictEqual(kv.get('../x'), null);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

t('lời giải AI không chạy đúng thì soạn lại kèm lỗi; hỏng hai lần thì báo lỗi, không lưu', async () => {
  const bad = { gen: n => (n === 1 ? Object.assign(goodEx(n), { solution: 'fun f() = 2' }) : goodEx(n)), run: judge };
  const a = make(bad);
  try {
    const r = await a.kv.variantFor('c01-l04-e1', {});
    assert.strictEqual(r.ex.id, 'c01-l04-e1-bt1');
    assert.ok(a.calls.gen[1].retryNote.includes('not accepted'));
  } finally { fs.rmSync(a.dir, { recursive: true, force: true }); }
  // code khởi đầu đã đạt hết test → soạn lại
  const b = make({ gen: n => (n === 1 ? Object.assign(goodEx(n), { starter: 'fun f() = 1' }) : goodEx(n)), run: judge });
  try {
    await b.kv.variantFor('c01-l04-e1', {});
    assert.ok(b.calls.gen[1].retryNote.includes('starter'));
  } finally { fs.rmSync(b.dir, { recursive: true, force: true }); }
  const c = make({ gen: n => Object.assign(goodEx(n), { solution: 'fun f() = 2' }), run: judge });
  try {
    await assert.rejects(() => c.kv.variantFor('c01-l04-e1', {}), /chưa soạn được/);
    assert.deepStrictEqual(c.kv.list('c01-l04-e1'), []);
  } finally { fs.rmSync(c.dir, { recursive: true, force: true }); }
});

t('bài Android, bài ngoài chương 1–8 hay id lạ: không soạn bài ôn bằng AI', async () => {
  const { kv, dir } = make({ gen: n => goodEx(n), run: judge });
  try {
    await assert.rejects(() => kv.variantFor('c01-l04-e9', {}), /không soạn bài ôn được/);
    await assert.rejects(() => kv.variantFor('c12-l01-e1', {}), /chỉ chương 1–8/);
    await assert.rejects(() => kv.variantFor('../../etc', {}), /chỉ chương 1–8/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

t('hai yêu cầu cùng lúc cho một bài chỉ soạn một lần', async () => {
  const { kv, dir, calls } = make({ gen: n => goodEx(n), run: judge });
  try {
    const [a, b] = await Promise.all([kv.variantFor('c01-l04-e1', {}), kv.variantFor('c01-l04-e1', {})]);
    assert.strictEqual(a.ex.id, b.ex.id);
    assert.strictEqual(calls.gen.length, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

(async () => {
  for (const x of tests) {
    try { await x.fn(); pass++; console.log('✓ ' + x.name); }
    catch (e) { fail++; console.log('✗ ' + x.name + '\n  ' + (e && e.message)); }
  }
  console.log(pass + ' test bài ôn Kotlin đạt, ' + fail + ' test lỗi');
  if (fail) process.exitCode = 1;
})();
