/* Web Worker chạy code JavaScript cho mục 6 (DSA nộp code).
   Dùng chung logic chuyển đổi ListNode/TreeNode và so sánh sâu từ js/core.js. */
'use strict';

importScripts('core.js');

const C = self.Core;
self.ListNode = C.ListNode;
self.TreeNode = C.TreeNode;
self.arrayToList = C.arrayToList;
self.listToArray = C.listToArray;
self.arrayToTree = C.arrayToTree;
self.treeToArray = C.treeToArray;

const MAX_LOG_CHARS = 1500;

function formatLogArg(x) {
  if (typeof x === 'string') return x;
  return C.dsaFormatValue(x, 300);
}

function makeCloneSafe(val, seen, depth) {
  if (val === null || val === undefined) return val;
  const tp = typeof val;
  if (tp === 'boolean' || tp === 'number' || tp === 'string') return val;
  if (tp === 'bigint') return val.toString() + 'n';
  if (tp === 'function') return '[Function' + (val.name ? ' ' + val.name : '') + ']';
  if (tp === 'symbol') return String(val);
  if (depth > 32) return '[MaxDepth]';
  const s = seen || new Set();
  if (s.has(val)) return '[Circular]';
  s.add(val);
  try {
    if (Array.isArray(val)) return val.map(x => makeCloneSafe(x, s, depth + 1));
    const out = {};
    Object.keys(val).forEach(k => { out[k] = makeCloneSafe(val[k], s, depth + 1); });
    return out;
  } finally {
    s.delete(val);
  }
}

// Thông báo lỗi kèm dòng trong code người dùng. Code chạy qua new Function: thân hàm bắt đầu ở dòng 3 của
// "<anonymous>", dòng 3 là '"use strict";', nên dòng 1 của người dùng là dòng 4.
const USER_LINE_OFFSET = 3;
function describeErr(err) {
  const base = (err && err.name ? err.name + ': ' : '') + (err && err.message ? err.message : String(err));
  const m = String(err && err.stack || '').match(/<anonymous>:(\d+):(\d+)/);
  const line = m ? Number(m[1]) - USER_LINE_OFFSET : 0;
  return line >= 1 ? base.replace(/^(\w+)(: )/, '$1 (dòng ' + line + ')$2') : base;
}

self.onmessage = function (ev) {
  const msg = ev.data || {};
  const problem = msg.problem;
  const code = String(msg.code || '');
  const tests = Array.isArray(msg.tests) ? msg.tests : [];
  const tStart = performance.now();

  if (!problem || !problem.fn || !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(problem.fn)) {
    const out = C.dsaEvaluateRun({ error: 'Tên hàm của bài toán không hợp lệ.', totalMs: 0, results: [] }, tests, problem);
    self.postMessage(out);
    return;
  }

  let logBuf = '';
  const pushLog = function () {
    if (logBuf.length >= MAX_LOG_CHARS) return;
    const line = Array.prototype.map.call(arguments, formatLogArg).join(' ');
    const next = (logBuf ? '\n' : '') + line;
    logBuf = (logBuf + next).slice(0, MAX_LOG_CHARS);
  };
  const fakeConsole = { log: pushLog, info: pushLog, warn: pushLog, error: pushLog };

  let userFn = null;
  try {
    const factory = new Function(
      'ListNode', 'TreeNode', 'arrayToList', 'listToArray', 'arrayToTree', 'treeToArray', 'console',
      '"use strict";\n' + code + '\n;return (typeof ' + problem.fn + ' === "function") ? ' + problem.fn + ' : ' +
      // Kiểu LeetCode: class Solution { twoSum(nums, target) { … } }
      '((typeof Solution === "function" && typeof Solution.prototype.' + problem.fn + ' === "function") ? (function (s) { return s.' + problem.fn + '.bind(s); })(new Solution()) : null);'
    );
    userFn = factory(C.ListNode, C.TreeNode, C.arrayToList, C.listToArray, C.arrayToTree, C.treeToArray, fakeConsole);
  } catch (err) {
    const totalMs = Math.round((performance.now() - tStart) * 100) / 100;
    const errMsg = describeErr(err);
    const out = C.dsaEvaluateRun({ error: errMsg, totalMs, results: [] }, tests, problem);
    self.postMessage(out);
    return;
  }

  if (typeof userFn !== 'function') {
    const totalMs = Math.round((performance.now() - tStart) * 100) / 100;
    const out = C.dsaEvaluateRun({
      error: 'Không tìm thấy hàm "' + problem.fn + '" trong code của bạn. Giữ đúng tên hàm nhé!',
      totalMs,
      results: [],
    }, tests, problem);
    self.postMessage(out);
    return;
  }

  const rawResults = [];
  for (let i = 0; i < tests.length; i++) {
    const tc = tests[i];
    logBuf = '';
    const t0 = performance.now();
    try {
      const args = C.dsaPrepArgs(tc.args, problem);
      const rawOut = userFn.apply(null, args);
      const actual = C.dsaConvertOutput(rawOut, problem);
      const ms = Math.round((performance.now() - t0) * 100) / 100;
      rawResults.push({ index: i, ok_run: true, actual, ms, stdout: logBuf });
    } catch (err) {
      const ms = Math.round((performance.now() - t0) * 100) / 100;
      const errMsg = describeErr(err);
      rawResults.push({ index: i, ok_run: false, error: errMsg, ms, stdout: logBuf });
    }
  }

  const totalMs = Math.round((performance.now() - tStart) * 100) / 100;
  const out = C.dsaEvaluateRun({ totalMs, results: rawResults }, tests, problem);
  out.results = (out.results || []).map(r => Object.assign({}, r, { actual: makeCloneSafe(r.actual, null, 0) }));
  self.postMessage(out);
};
