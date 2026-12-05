/* Kiểm tra chấm bài C++17 thật (server/cpp-algo-runner.js). Tự bỏ qua phần g++ nếu máy chưa cài g++. */
'use strict';
const assert = require('assert');
const CppRunner = require('../server/cpp-runner.js');
const R = require('../server/cpp-algo-runner.js');

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.stack || e)); }
}

(async () => {
  await t('buildHarness, parseHarnessOutput và parseCppDiagnostics (không cần g++)', async () => {
    const tests = [
      { name: 'tổng 2 số', expr: 'twoSum({2, 7, 11}, 9)', expect: '{0, 1}' },
      { name: 'tập không thứ tự', expr: 'groupAnagrams({"a", "b"})', expect: '{{"a"}, {"b"}}', compare: 'unordered-2d' },
      { name: 'test3', expr: 'f(1)', expect: '2' },
    ];
    const h = R.buildHarness('int f(int x) { return x + 1; }', tests, { usePch: true });
    assert.ok(h.includes('#line 1 "Solution.cpp"'));
    assert.ok(h.includes('twoSum({2, 7, 11}, 9)'));
    assert.ok(h.includes('_ca::eq(__a, __e, 2)'));

    const parsed = R.parseHarnessOutput(
      '__T__\t0\tPASS\t{0, 1}\t{0, 1}\tlog\\nline\t1.2\n__T__\t1\tERR\tException: bad\t0\t\t0.4\n',
      tests
    );
    assert.strictEqual(parsed[0].status, 'OK');
    assert.strictEqual(parsed[0].stdout, 'log\nline');
    assert.strictEqual(parsed[1].status, 'RE');
    assert.ok(parsed[1].error.includes('bad'));
    assert.strictEqual(parsed[2].status, 'NR');

    const diags = R.parseCppDiagnostics(
      'C:\\tmp\\Solution.cpp:4:12: error: expected \';\' before \'return\'\nC:\\tmp\\Harness.cpp:8:5: error: \'twoSum\' was not declared in this scope',
      ['Solution.cpp', 'Harness.cpp']
    );
    assert.strictEqual(diags.length, 2);
    assert.strictEqual(diags[0].file, 'Solution.cpp');
    assert.strictEqual(diags[0].line, 4);
    assert.strictEqual(diags[0].col, 12);
    assert.strictEqual(diags[1].file, 'Harness.cpp');
  });

  const gpp = CppRunner.findGpp('');
  if (!gpp.found) {
    console.log('  (bỏ qua phần chạy g++ thật: không tìm thấy g++)');
  } else {
    await t('Accepted với vector, unordered, unordered-2d, ListNode* và TreeNode*', async () => {
      const code = `
vector<int> twoSum(const vector<int>& a, int t) {
    cout << "dbg" << endl;
    return {1, 0};
}
vector<vector<int>> sets2d() {
    return {{3, 4}, {1, 2}};
}
ListNode* revList(ListNode* h) {
    ListNode* p = nullptr;
    while (h) { auto nx = h->next; h->next = p; p = h; h = nx; }
    return p;
}
int sumTree(TreeNode* r) {
    return r ? r->val + sumTree(r->left) + sumTree(r->right) : 0;
}
`;
      const tests = [
        { name: 'unordered vec', expr: 'twoSum({2, 7}, 9)', expect: '{0, 1}', compare: 'unordered' },
        { name: 'unordered 2d', expr: 'sets2d()', expect: '{{2, 1}, {4, 3}}', compare: 'unordered-2d' },
        { name: 'linked list', expr: 'listToVec(revList(makeList({1, 2, 3})))', expect: '{3, 2, 1}' },
        { name: 'binary tree', expr: 'sumTree(makeTree({1, 2, nullopt, 3}))', expect: '6' },
      ];
      const r = await R.runExercise({ code, tests });
      assert.strictEqual(r.verdict, 'Accepted', JSON.stringify(r).slice(0, 600));
      assert.strictEqual(r.passed, 4);
      assert.ok(r.results[0].stdout.includes('dbg'));
    });

    await t('Wrong Answer hiển thị actual vs expected', async () => {
      const r = await R.runExercise({
        code: 'int add(int a, int b) { return a - b; }',
        tests: [{ name: 'cộng', expr: 'add(2, 3)', expect: '5' }],
      });
      assert.strictEqual(r.verdict, 'Wrong Answer');
      assert.strictEqual(r.passed, 0);
      assert.strictEqual(r.results[0].actual, '-1');
      assert.strictEqual(r.results[0].expected, '5');
    });

    await t('Compile Error map đúng số dòng Solution.cpp', async () => {
      const code = [
        'int ok(int x) { return x; }',
        'int broken(int x) {',
        '    int y = "abc";',
        '    return y;',
        '}',
      ].join('\n');
      const r = await R.runExercise({
        code,
        tests: [{ name: 't', expr: 'broken(1)', expect: '1' }],
      });
      assert.strictEqual(r.verdict, 'Compile Error');
      assert.ok(r.diagnostics.some(d => d.file === 'Solution.cpp' && d.line === 3), JSON.stringify(r.diagnostics));
    });

    await t('Runtime Error khi throw exception trong harness', async () => {
      const r = await R.runExercise({
        code: 'int boom(int x) { if (x < 0) throw runtime_error("am"); return x; }',
        tests: [
          { name: 'dương', expr: 'boom(2)', expect: '2' },
          { name: 'âm', expr: 'boom(-1)', expect: '0' },
        ],
      });
      assert.strictEqual(r.verdict, 'Runtime Error');
      assert.strictEqual(r.results[0].status, 'OK');
      assert.strictEqual(r.results[1].status, 'RE');
      assert.ok(r.results[1].error.includes('am'));
    });

    await t('Time Limit Exceeded khi lặp vô hạn', async () => {
      const r = await R.runExercise(
        { code: 'int hang() { while (true) {} return 0; }', tests: [{ name: 'tle', expr: 'hang()', expect: '0' }] },
        { runTimeoutMs: 700 }
      );
      assert.strictEqual(r.verdict, 'Time Limit Exceeded');
      assert.strictEqual(r.results[0].status, 'TLE');
    });

    await t('runProgram chạy chương trình main() có stdin và phát hiện No Main', async () => {
      const noMain = await R.runProgram('int foo() { return 1; }');
      assert.strictEqual(noMain.verdict, 'No Main');

      const prog = await R.runProgram('#include <iostream>\nusing namespace std;\nint main() { int a; cin >> a; cout << a * 3; return 0; }', { stdin: '14\n' });
      assert.strictEqual(prog.verdict, 'OK');
      assert.strictEqual(prog.stdout.trim(), '42');
    });
  }

  console.log(pass + ' pass, ' + fail + ' fail');
  if (fail) process.exit(1);
})();
