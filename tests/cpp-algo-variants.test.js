/* server/cpp-algo-variants.js: bài ôn Thuật toán C++ là bài MỚI cùng mẫu thuật toán. AI giả + runner giả, không gọi agy hay g++ thật. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { CppAlgoVariants, learnedUpTo } = require('../server/cpp-algo-variants.js');

let pass = 0, fail = 0;
const tests = [];
const t = (name, fn) => tests.push({ name, fn });

const lesson = {
  id: 'c02-l01',
  title: 'Hash Map & Đếm tần suất',
  concepts: ['unordered_map', 'frequency-count'],
  goals: ['Tra cứu O(1)'],
  exercises: [
    {
      id: 'c02-l01-e1',
      difficulty: 'easy',
      level: 1,
      title: 'Two Sum',
      prompt: 'Tìm 2 chỉ số có tổng bằng target.',
      starter: 'vector<int> twoSum(const vector<int>& a, int t) { return {}; }',
      tests: [{ name: 'basic', expr: 'twoSum({2, 7, 11}, 9)', expect: '{0, 1}' }],
      solution: 'vector<int> twoSum(const vector<int>& a, int t) { return {0, 1}; }',
    },
  ],
};

const curriculum = {
  chapters: [
    {
      id: 'c01',
      lessons: [{ id: 'c01-l01', concepts: ['complexity', 'vector'] }],
    },
    {
      id: 'c02',
      lessons: [
        { id: 'c02-l01', concepts: ['unordered_map', 'frequency-count'] },
        { id: 'c02-l02', concepts: ['prefix-sum'] },
      ],
    },
  ],
};

function make(opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cav-test-'));
  const calls = { gen: [], run: [] };
  const cv = new CppAlgoVariants({
    userDir: dir,
    readLesson: id => (id === 'c02-l01' ? { lesson } : null),
    curriculum: () => curriculum,
    generate: async input => { calls.gen.push(input); return opts.gen(calls.gen.length, input); },
    run: async x => { calls.run.push(x); return opts.run(x, calls); },
  });
  return { cv, dir, calls };
}

const goodEx = n => ({
  title: 'Bài ôn C++ ' + n,
  difficulty: 'easy',
  prompt: 'Viết hàm int solve(const vector<int>& a)',
  starter: 'int solve(const vector<int>& a) { return 0; }',
  solution: 'int solve(const vector<int>& a) { return 42; }',
  tests: [
    { name: 't1', expr: 'solve({1, 2})', expect: '42' },
    { name: 't2', expr: 'solve({})', expect: '42' },
  ],
  hints: ['gợi ý 1', 'gợi ý 2', 'gợi ý 3'],
});

const judge = x => ({
  verdict: String(x.code || '').includes('return 42') ? 'Accepted' : 'Wrong Answer',
  results: [{ name: 't1', status: String(x.code || '').includes('return 42') ? 'OK' : 'WA', actual: '0', expected: '42' }],
});

t('learnedUpTo gom đúng các khái niệm đã học tới bài hiện tại', () => {
  assert.deepStrictEqual(learnedUpTo(curriculum, 'c02-l01'), ['complexity', 'vector', 'unordered_map', 'frequency-count']);
});

t('soạn bài mới, kiểm bằng g++, lưu id "<gốc>-btN"; lần sau tái sử dụng bài chưa làm', async () => {
  const { cv, dir, calls } = make({ gen: n => goodEx(n), run: judge });
  try {
    const r1 = await cv.variantFor('c02-l01-e1', {});
    assert.strictEqual(r1.ex.id, 'c02-l01-e1-bt1');
    assert.strictEqual(r1.ex.variantOf, 'c02-l01-e1');
    assert.strictEqual(r1.reused, false);
    assert.strictEqual(calls.run.length, 2); // solution pass + starter fail
    assert.deepStrictEqual(calls.gen[0].learned, ['complexity', 'vector', 'unordered_map', 'frequency-count']);
    assert.deepStrictEqual(cv.get('c02-l01-e1-bt1').title, 'Bài ôn C++ 1');

    const r2 = await cv.variantFor('c02-l01-e1', {});
    assert.strictEqual(r2.ex.id, 'c02-l01-e1-bt1');
    assert.strictEqual(r2.reused, true);

    const r3 = await cv.variantFor('c02-l01-e1', { solvedIds: ['c02-l01-e1-bt1'] });
    assert.strictEqual(r3.ex.id, 'c02-l01-e1-bt2');
    assert.deepStrictEqual(calls.gen[1].avoid, ['Bài ôn C++ 1']);

    const r4 = await cv.variantFor('c02-l01-e1', { fresh: true });
    assert.strictEqual(r4.ex.id, 'c02-l01-e1-bt3');
    assert.strictEqual(cv.get('c02-l01-e1-bt99'), null);
    assert.strictEqual(cv.get('../hack'), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

t('lời giải sai hoặc starter pass thì thử lại lần 2; hỏng 2 lần thì báo lỗi không lưu', async () => {
  const a = make({ gen: n => (n === 1 ? Object.assign(goodEx(n), { solution: 'int solve(const vector<int>& a) { return 0; }' }) : goodEx(n)), run: judge });
  try {
    const r = await a.cv.variantFor('c02-l01-e1', {});
    assert.strictEqual(r.ex.id, 'c02-l01-e1-bt1');
    assert.ok(a.calls.gen[1].retryNote.includes('not accepted'));
  } finally {
    fs.rmSync(a.dir, { recursive: true, force: true });
  }

  const b = make({ gen: n => (n === 1 ? Object.assign(goodEx(n), { starter: 'int solve(const vector<int>& a) { return 42; }' }) : goodEx(n)), run: judge });
  try {
    await b.cv.variantFor('c02-l01-e1', {});
    assert.ok(b.calls.gen[1].retryNote.includes('starter'));
  } finally {
    fs.rmSync(b.dir, { recursive: true, force: true });
  }

  const c = make({ gen: n => Object.assign(goodEx(n), { solution: 'int solve(const vector<int>& a) { return -1; }' }), run: judge });
  try {
    await assert.rejects(() => c.cv.variantFor('c02-l01-e1', {}), /AI chưa soạn được/);
    assert.deepStrictEqual(c.cv.list('c02-l01-e1'), []);
  } finally {
    fs.rmSync(c.dir, { recursive: true, force: true });
  }
});

t('mã bài không hợp lệ hoặc 2 request đồng thời chỉ gọi AI 1 lần; giới hạn tối đa 10 biến thể', async () => {
  const { cv, dir, calls } = make({ gen: n => goodEx(n), run: judge });
  try {
    await assert.rejects(() => cv.variantFor('c02-project', {}), /Mã bài tập không hợp lệ/);
    await assert.rejects(() => cv.variantFor('../etc/passwd', {}), /Mã bài tập không hợp lệ/);
    const [a, b] = await Promise.all([cv.variantFor('c02-l01-e1', {}), cv.variantFor('c02-l01-e1', {})]);
    assert.strictEqual(a.ex.id, b.ex.id);
    assert.strictEqual(calls.gen.length, 1);

    for (let i = 0; i < 12; i++) {
      await cv.variantFor('c02-l01-e1', { fresh: true });
    }
    assert.strictEqual(cv.list('c02-l01-e1').length, 10);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

(async () => {
  for (const x of tests) {
    try { await x.fn(); pass++; console.log('✓ ' + x.name); }
    catch (e) { fail++; console.log('✗ ' + x.name + '\n  ' + (e && e.stack || e)); }
  }
  console.log(pass + ' pass, ' + fail + ' fail');
  if (fail) process.exit(1);
})();
