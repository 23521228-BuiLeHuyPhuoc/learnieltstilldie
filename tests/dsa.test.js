// node tests/dsa.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const C = require('../js/core.js');
const Dsa = require('../server/dsa.js');
const { runJsSolution } = require('../scripts/check-dsa.js');

const ROOT = path.join(__dirname, '..');
const tests = [];
function t(name, fn) { tests.push({ name, fn }); }

t('so sánh sâu: dsaDeepEqual và dsaCompare (exact, unordered, unordered-2d, float)', () => {
  assert.strictEqual(C.dsaDeepEqual(1, 1), true);
  assert.strictEqual(C.dsaDeepEqual(-0, 0), true);
  assert.strictEqual(C.dsaDeepEqual(0, false), false);
  assert.strictEqual(C.dsaDeepEqual(null, undefined), false);
  assert.strictEqual(C.dsaDeepEqual([1, [2, 3]], [1, [2, 3]]), true);
  assert.strictEqual(C.dsaDeepEqual([1, [2, 3]], [1, [3, 2]]), false);
  assert.strictEqual(C.dsaDeepEqual({ a: 1, b: [2] }, { b: [2], a: 1 }), true);
  assert.strictEqual(C.dsaDeepEqual({ a: 1 }, { a: 1, b: undefined }), false);

  assert.strictEqual(C.dsaCompare([1, 0], [0, 1], 'exact'), false);
  assert.strictEqual(C.dsaCompare([1, 0], [0, 1], 'unordered'), true);
  assert.strictEqual(C.dsaCompare([1, '1'], ['1', 1], 'unordered'), true);
  assert.strictEqual(C.dsaCompare([1, 1], [1, '1'], 'unordered'), false);

  assert.strictEqual(
    C.dsaCompare([['bat'], ['nat', 'tan'], ['ate', 'tea', 'eat']], [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']], 'unordered-2d'),
    true
  );
  assert.strictEqual(C.dsaCompare([['a', 'b']], [['a', 'c']], 'unordered-2d'), false);
  assert.strictEqual(C.dsaCompare(0.1 + 0.2, 0.3, 'float'), true);
  assert.strictEqual(C.dsaCompare(0.1, 0.2, 'float'), false);
});

t('danh sách liên kết và cây nhị phân: chuyển đổi mảng <-> node và phát hiện chu trình', () => {
  assert.strictEqual(C.arrayToList([]), null);
  assert.deepStrictEqual(C.listToArray(null), []);
  const head = C.arrayToList([1, 2, 3, 4]);
  assert.strictEqual(head.val, 1);
  assert.strictEqual(head.next.next.val, 3);
  assert.deepStrictEqual(C.listToArray(head), [1, 2, 3, 4]);

  // Chu trình danh sách liên kết -> phải ném lỗi thay vì lặp vô hạn
  const c1 = new C.ListNode(1);
  const c2 = new C.ListNode(2);
  c1.next = c2;
  c2.next = c1;
  assert.throws(() => C.listToArray(c1));
  assert.throws(() => C.listToArray([1, 2])); // không phải ListNode

  assert.strictEqual(C.arrayToTree([]), null);
  assert.deepStrictEqual(C.treeToArray(null), []);
  const cases = [
    [3, 9, 20, null, null, 15, 7],
    [1, null, 2, null, 3],
    [1, 2, null, 3],
    [4, 2, 7, 1, 3, 6, 9],
    [5],
  ];
  cases.forEach(arr => {
    const root = C.arrayToTree(arr);
    assert.deepStrictEqual(C.treeToArray(root), arr);
  });

  // Chu trình cây -> phải ném lỗi
  const t1 = new C.TreeNode(1);
  const t2 = new C.TreeNode(2);
  t1.left = t2;
  t2.left = t1;
  assert.throws(() => C.treeToArray(t1));
});

t('đánh giá kết quả, phán quyết, kích hoạt review và code mẫu', () => {
  const prob = { id: 'two-sum', fn: 'twoSum', params: ['nums', 'target'], types: { params: ['raw', 'raw'], return: 'raw' }, compare: 'unordered' };
  const tcs = [
    { args: [[2, 7], 9], expected: [0, 1], sample: true },
    { args: [[3, 2, 4], 6], expected: [1, 2] },
  ];

  const acc = C.dsaEvaluateRun({ totalMs: 3, results: [{ index: 0, ok_run: true, actual: [1, 0], ms: 1 }, { index: 1, ok_run: true, actual: [1, 2], ms: 2 }] }, tcs, prob);
  assert.strictEqual(acc.verdict, 'Accepted');
  assert.strictEqual(acc.passed, 2);

  const wa = C.dsaEvaluateRun({ totalMs: 2, results: [{ index: 0, ok_run: true, actual: [0, 1], ms: 1 }, { index: 1, ok_run: true, actual: [0, 2], ms: 1 }] }, tcs, prob);
  assert.strictEqual(wa.verdict, 'Wrong Answer');
  assert.strictEqual(wa.passed, 1);

  const re = C.dsaEvaluateRun({ totalMs: 1, results: [{ index: 0, ok_run: false, error: 'TypeError: x', ms: 1 }, { index: 1, ok_run: true, actual: [1, 2], ms: 0 }] }, tcs, prob);
  assert.strictEqual(re.verdict, 'Runtime Error');

  const ce = C.dsaEvaluateRun({ compileError: true, error: 'syntax error', totalMs: 50, results: [] }, tcs, prob);
  assert.strictEqual(ce.verdict, 'Compile Error');

  const tle = C.dsaEvaluateRun({ timedOut: true, totalMs: 2000, results: [] }, tcs, prob);
  assert.strictEqual(tle.verdict, 'Time Limit');

  assert.deepStrictEqual(C.dsaShouldTriggerReview('Accepted', 0), { trigger: true, reason: 'accepted' });
  assert.deepStrictEqual(C.dsaShouldTriggerReview('Wrong Answer', 1), { trigger: false, reason: '' });
  assert.deepStrictEqual(C.dsaShouldTriggerReview('Wrong Answer', 2), { trigger: false, reason: '' });
  assert.deepStrictEqual(C.dsaShouldTriggerReview('Wrong Answer', 3), { trigger: true, reason: 'wrong_3' });
  assert.deepStrictEqual(C.dsaShouldTriggerReview('Wrong Answer', 6), { trigger: true, reason: 'wrong_3' });

  assert.strictEqual(C.dsaCamelToSnake('twoSum'), 'two_sum');
  assert.strictEqual(C.dsaCamelToSnake('evalRPN'), 'eval_rpn');
  assert.strictEqual(C.dsaCamelToSnake('isValidBST'), 'is_valid_bst');

  const jsStart = C.dsaStarterCode(prob, 'js');
  const pyStart = C.dsaStarterCode(prob, 'python');
  const cppStart = C.dsaStarterCode(Object.assign({}, prob, { cpp: { params: ['vector<int>', 'int'], return: 'vector<int>' } }), 'cpp');
  assert.ok(jsStart.includes('function twoSum(nums, target)'));
  assert.ok(pyStart.includes('def twoSum(nums, target):'));
  assert.ok(cppStart.includes('class Solution') && cppStart.includes('vector<int> twoSum(vector<int>& nums, int target)'));
});

t('lọc danh sách bài và thống kê theo tag / trạng thái', () => {
  const probs = [
    { id: 'p1', title: 'Tìm cặp số', difficulty: 'easy', tags: ['array-hash'], fn: 'f1', statement: 'tổng hai số' },
    { id: 'p2', title: 'Đảo ngược danh sách', difficulty: 'easy', tags: ['linked-list'], fn: 'f2', statement: 'ListNode' },
    { id: 'p3', title: 'Kiểm tra cây BST', difficulty: 'medium', tags: ['tree'], fn: 'f3', statement: 'TreeNode' },
  ];
  const dsaMap = {
    p1: { solved: true, attempts: 2 },
    p2: { solved: false, attempts: 3 },
  };
  const st = C.dsaStats(probs, dsaMap);
  assert.strictEqual(st.total, 3);
  assert.strictEqual(st.solved, 1);
  assert.strictEqual(st.attempted, 1);
  assert.strictEqual(st.todo, 1);
  assert.strictEqual(st.submissions, 5);
  assert.strictEqual(st.easySolved, 1);
  assert.strictEqual(st.easyTotal, 2);
  assert.strictEqual(st.mediumTotal, 1);

  assert.deepStrictEqual(C.filterDsaProblems(probs, { difficulty: 'medium', dsaMap }).map(p => p.id), ['p3']);
  assert.deepStrictEqual(C.filterDsaProblems(probs, { tag: 'linked-list', dsaMap }).map(p => p.id), ['p2']);
  assert.deepStrictEqual(C.filterDsaProblems(probs, { status: 'solved', dsaMap }).map(p => p.id), ['p1']);
  assert.deepStrictEqual(C.filterDsaProblems(probs, { status: 'attempted', dsaMap }).map(p => p.id), ['p2']);
  assert.deepStrictEqual(C.filterDsaProblems(probs, { status: 'todo', dsaMap }).map(p => p.id), ['p3']);
  assert.deepStrictEqual(C.filterDsaProblems(probs, { query: 'dao nguoc', dsaMap }).map(p => p.id), ['p2']);
  // Tên tiếng Anh quen thuộc: mã bài viết liền gạch, tên hàm viết liền chữ hoa, người học gõ cách ra
  const anh = [{ id: 'two-sum', title: 'Tìm cặp số', fn: 'twoSum', tags: ['array-hash'] }, { id: 'x2', title: 'Tổng hai số trên mảng', fn: 'validParentheses', tags: ['linked-list'] }];
  const tim = query => C.filterDsaProblems(anh, { query }).map(p => p.id);
  assert.deepStrictEqual(['two sum', 'Two-Sum', 'twoSum', 'valid parentheses', 'linked list', 'tổng  hai', 'zzzz'].map(tim), [['two-sum'], ['two-sum'], ['two-sum'], ['x2'], ['x2'], ['x2'], []]);
});

t('bộ đề data/dsa/problems.json đủ ~60 bài, mọi tag trong DSA_TAGS đều có bài, mỗi bài 10–15 test và solution_js đạt 100%', () => {
  const cat = Dsa.loadDsaProblems(ROOT);
  // 40 bài gốc + 20 bài thêm cho ôn phỏng vấn (chuỗi, prefix sum, ma trận, backtracking, bit, sắp xếp) ngày 2026-12-02
  assert.ok(cat.problems.length >= 58 && cat.problems.length <= 70, 'số bài: ' + cat.problems.length);
  const tagSet = new Set();
  cat.problems.forEach(p => {
    assert.ok(p.difficulty === 'easy' || p.difficulty === 'medium', p.id);
    assert.strictEqual(p.hints.length, 3, p.id + ' cần 3 gợi ý');
    assert.ok(p.tests.length >= 10 && p.tests.length <= 15, p.id + ' có ' + p.tests.length + ' test');
    p.tags.forEach(tg => tagSet.add(tg));
    const res = runJsSolution(p);
    assert.strictEqual(res.verdict, 'Accepted', p.id + ' thất bại: ' + res.verdict + ' (' + res.passed + '/' + res.total + ')');
    assert.strictEqual(res.passed, res.total, p.id);
  });
  C.DSA_TAGS.forEach(tg => {
    assert.ok(tagSet.has(tg.id), 'thiếu tag: ' + tg.id);
  });
});

t('runner Python thật: Accepted (kèm print và snake_case), Wrong Answer, Runtime Error, Time Limit', async () => {
  const cat = Dsa.loadDsaProblems(ROOT);
  const twoSum = Dsa.findDsaProblem(cat, 'two-sum');
  assert.ok(twoSum);

  // 1. Lời giải đúng (dùng snake_case + có print debug) -> Accepted toàn bộ test
  const okCode = [
    'def two_sum(nums, target):',
    '  print("debug", target)',
    '  seen = {}',
    '  for i, x in enumerate(nums):',
    '    need = target - x',
    '    if need in seen:',
    '      return [seen[need], i]',
    '    seen[x] = i',
    '  return []',
  ].join('\n');
  const rOk = await Dsa.runPythonDsa({ problem: twoSum, code: okCode, mode: 'submit' });
  assert.strictEqual(rOk.verdict, 'Accepted', rOk.error || JSON.stringify(rOk.results[0]));
  assert.strictEqual(rOk.passed, twoSum.tests.length);
  assert.strictEqual(rOk.lang, 'python');
  assert.ok(rOk.results[0].stdout.includes('debug'));

  // 2. Sai kết quả -> Wrong Answer
  const rWa = await Dsa.runPythonDsa({ problem: twoSum, code: 'def twoSum(nums, target):\n  return [0, 0]\n', mode: 'sample' });
  assert.strictEqual(rWa.verdict, 'Wrong Answer');
  assert.strictEqual(rWa.passed, 0);

  // 3. Lỗi runtime -> Runtime Error
  const rRe = await Dsa.runPythonDsa({ problem: twoSum, code: 'def twoSum(nums, target):\n  return 1 / 0\n', mode: 'sample' });
  assert.strictEqual(rRe.verdict, 'Runtime Error');
  assert.ok(rRe.results[0].error.includes('ZeroDivisionError'));

  // 4. Vòng lặp vô hạn -> Time Limit
  const rTle = await Dsa.runPythonDsa({ problem: twoSum, code: 'def twoSum(nums, target):\n  while True:\n    pass\n', mode: 'sample', timeoutMs: 600 });
  assert.strictEqual(rTle.verdict, 'Time Limit');
});

t('runner Python thật: hỗ trợ ListNode và TreeNode chuyển đổi mảng tự động', async () => {
  const cat = Dsa.loadDsaProblems(ROOT);
  const revList = Dsa.findDsaProblem(cat, 'reverse-linked-list');
  const invTree = Dsa.findDsaProblem(cat, 'invert-binary-tree');

  const rList = await Dsa.runPythonDsa({
    problem: revList,
    mode: 'submit',
    code: [
      'def reverseList(head):',
      '  prev = None',
      '  cur = head',
      '  while cur:',
      '    nxt = cur.next',
      '    cur.next = prev',
      '    prev = cur',
      '    cur = nxt',
      '  return prev',
    ].join('\n'),
  });
  assert.strictEqual(rList.verdict, 'Accepted', rList.error || JSON.stringify(rList.results[0]));
  assert.strictEqual(rList.passed, revList.tests.length);

  const rTree = await Dsa.runPythonDsa({
    problem: invTree,
    mode: 'submit',
    code: [
      'def invertTree(root):',
      '  if not root:',
      '    return None',
      '  root.left, root.right = invertTree(root.right), invertTree(root.left)',
      '  return root',
    ].join('\n'),
  });
  assert.strictEqual(rTree.verdict, 'Accepted', rTree.error || JSON.stringify(rTree.results[0]));
  assert.strictEqual(rTree.passed, invTree.tests.length);
});

(async () => {
  let pass = 0;
  for (const item of tests) {
    try {
      await item.fn();
      pass++;
    } catch (e) {
      console.error('✗', item.name, '\n ', e && e.message ? e.message : e);
      process.exitCode = 1;
    }
  }
  console.log(pass + '/' + tests.length + ' test dsa đạt');
})();
