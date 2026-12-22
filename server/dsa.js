/* Runner Python và hàm thuần cho mục 6 (DSA nộp code).
   Ghi code và harness vào thư mục tạm, chạy bằng python với timeout 5 giây và giới hạn output,
   rồi đối chiếu kết quả bằng logic so sánh thuần trong js/core.js. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const Core = require('../js/core.js');

const PYTHON_TIMEOUT_MS = 5000;
const MAX_CODE_CHARS = 50000;
const MAX_OUTPUT_BYTES = 256 * 1024;
const MAX_STDOUT_PER_TEST = 1500;

function loadDsaProblems(rootDir) {
  const file = path.join(rootDir || path.join(__dirname, '..'), 'data', 'dsa', 'problems.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const tags = Array.isArray(raw && raw.tags) ? raw.tags : Core.DSA_TAGS;
  const problems = Array.isArray(raw && raw.problems) ? raw.problems : [];
  return { tags, problems };
}

function findDsaProblem(catalog, id) {
  const clean = String(id || '').trim();
  if (!clean || !catalog || !Array.isArray(catalog.problems)) return null;
  return catalog.problems.find(p => p && p.id === clean) || null;
}

function selectTests(problem, mode) {
  const all = (problem && Array.isArray(problem.tests)) ? problem.tests : [];
  if (mode === 'sample') {
    const samples = all.filter(tc => tc && tc.sample);
    return samples.length ? samples : all.slice(0, 3);
  }
  return all;
}

// Dựng script Python chạy solution.py qua tests.json, trả kết quả JSON vào result.json.
function buildPythonHarness(problem) {
  const fnName = String((problem && problem.fn) || '').trim();
  const snakeName = Core.dsaCamelToSnake(fnName);
  const pTypes = (problem && problem.types && Array.isArray(problem.types.params)) ? problem.types.params : [];
  const retType = (problem && problem.types && problem.types.return) || 'raw';

  return [
    'import json, sys, time, traceback, math',
    'from collections import deque',
    'from typing import Any, Dict, List, Optional, Set, Tuple',
    '',
    'FN_NAME = ' + JSON.stringify(fnName),
    'SNAKE_NAME = ' + JSON.stringify(snakeName),
    'PARAM_TYPES = ' + JSON.stringify(pTypes),
    'RET_TYPE = ' + JSON.stringify(retType),
    'MAX_STDOUT = ' + String(MAX_STDOUT_PER_TEST),
    'MAX_RESULT_BYTES = ' + String(MAX_OUTPUT_BYTES),
    '',
    'class ListNode:',
    '  def __init__(self, val=0, next=None):',
    '    self.val = val',
    '    self.next = next',
    '',
    'class TreeNode:',
    '  def __init__(self, val=0, left=None, right=None):',
    '    self.val = val',
    '    self.left = left',
    '    self.right = right',
    '',
    'def array_to_list(arr):',
    '  if not arr:',
    '    return None',
    '  dummy = ListNode(0)',
    '  cur = dummy',
    '  for x in arr:',
    '    cur.next = ListNode(x)',
    '    cur = cur.next',
    '  return dummy.next',
    '',
    'def list_to_array(head, max_len=10000):',
    '  if head is None:',
    '    return []',
    '  out = []',
    '  seen = set()',
    '  cur = head',
    '  while cur is not None:',
    '    if not (hasattr(cur, "val") and hasattr(cur, "next")):',
    '      raise TypeError("Giá trị trả về không phải ListNode hợp lệ")',
    '    oid = id(cur)',
    '    if oid in seen:',
    '      raise ValueError("Phát hiện chu trình trong danh sách liên kết trả về")',
    '    if len(out) >= max_len:',
    '      raise ValueError("Danh sách liên kết trả về quá dài")',
    '    seen.add(oid)',
    '    out.append(cur.val)',
    '    cur = cur.next',
    '  return out',
    '',
    'def array_to_tree(arr):',
    '  if not arr or arr[0] is None:',
    '    return None',
    '  root = TreeNode(arr[0])',
    '  q = deque([root])',
    '  i = 1',
    '  n = len(arr)',
    '  while q and i < n:',
    '    node = q.popleft()',
    '    if i < n and arr[i] is not None:',
    '      node.left = TreeNode(arr[i])',
    '      q.append(node.left)',
    '    i += 1',
    '    if i < n and arr[i] is not None:',
    '      node.right = TreeNode(arr[i])',
    '      q.append(node.right)',
    '    i += 1',
    '  return root',
    '',
    'def tree_to_array(root, max_nodes=10000):',
    '  if root is None:',
    '    return []',
    '  if not (hasattr(root, "val") and hasattr(root, "left") and hasattr(root, "right")):',
    '    raise TypeError("Giá trị trả về không phải TreeNode hợp lệ")',
    '  out = []',
    '  seen = set()',
    '  q = deque([root])',
    '  count = 0',
    '  while q:',
    '    node = q.popleft()',
    '    if node is None:',
    '      out.append(None)',
    '      continue',
    '    if not (hasattr(node, "val") and hasattr(node, "left") and hasattr(node, "right")):',
    '      raise TypeError("Nút con trong cây trả về không phải TreeNode hợp lệ")',
    '    oid = id(node)',
    '    if oid in seen:',
    '      raise ValueError("Phát hiện chu trình trong cây trả về")',
    '    count += 1',
    '    if count > max_nodes:',
    '      raise ValueError("Cây trả về quá lớn")',
    '    seen.add(oid)',
    '    out.append(node.val)',
    '    q.append(node.left)',
    '    q.append(node.right)',
    '  while out and out[-1] is None:',
    '    out.pop()',
    '  return out',
    '',
    'class _CappedStream:',
    '  def __init__(self, lim):',
    '    self._lim = lim',
    '    self._parts = []',
    '    self._len = 0',
    '  def write(self, s):',
    '    if not isinstance(s, str):',
    '      s = str(s)',
    '    if self._len < self._lim:',
    '      take = s[:self._lim - self._len]',
    '      self._parts.append(take)',
    '      self._len += len(take)',
    '    return len(s)',
    '  def flush(self):',
    '    pass',
    '  def getvalue(self):',
    '    return "".join(self._parts)',
    '',
    'def _sanitize_json(val, depth=0):',
    '  if depth > 64:',
    '    raise ValueError("Cấu trúc trả về lồng nhau quá sâu")',
    '  if val is None or isinstance(val, (bool, int, str)):',
    '    return val',
    '  if isinstance(val, float):',
    '    if math.isnan(val) or math.isinf(val):',
    '      raise ValueError("Giá trị số trả về không hợp lệ (NaN/Infinity)")',
    '    return val',
    '  if isinstance(val, (list, tuple)):',
    '    return [_sanitize_json(x, depth + 1) for x in val]',
    '  if isinstance(val, dict):',
    '    return {str(k): _sanitize_json(v, depth + 1) for k, v in val.items()}',
    '  raise TypeError("Kiểu trả về không hỗ trợ chuyển sang JSON: " + type(val).__name__)',
    '',
    'def _write_result(payload):',
    '  text = json.dumps(payload, ensure_ascii=False, allow_nan=False)',
    '  if len(text.encode("utf-8")) > MAX_RESULT_BYTES:',
    '    fallback = {"error": "Kết quả trả về vượt giới hạn kích thước cho phép", "results": []}',
    '    text = json.dumps(fallback, ensure_ascii=False)',
    '  with open("result.json", "w", encoding="utf-8") as f:',
    '    f.write(text)',
    '',
    'def _format_exc(exc):',
    '  tb = traceback.extract_tb(exc.__traceback__)',
    '  loc = ""',
    '  for frame in reversed(tb):',
    '    if frame.filename == "solution.py":',
    '      loc = f" (dòng {frame.lineno})"',
    '      break',
    '  return f"{type(exc).__name__}{loc}: {exc}"',
    '',
    'def main():',
    '  t_all = time.perf_counter()',
    '  with open("tests.json", "r", encoding="utf-8") as f:',
    '    tests_raw = f.read()',
    '  tests = json.loads(tests_raw)',
    '  with open("solution.py", "r", encoding="utf-8") as f:',
    '    src = f.read()',
    '  ns = {',
    '    "__name__": "__main__",',
    '    "ListNode": ListNode,',
    '    "TreeNode": TreeNode,',
    '    "array_to_list": array_to_list,',
    '    "list_to_array": list_to_array,',
    '    "array_to_tree": array_to_tree,',
    '    "tree_to_array": tree_to_array,',
    '    "arrayToList": array_to_list,',
    '    "listToArray": list_to_array,',
    '    "arrayToTree": array_to_tree,',
    '    "treeToArray": tree_to_array,',
    '    "Any": Any, "Dict": Dict, "List": List, "Optional": Optional, "Set": Set, "Tuple": Tuple,',
    '  }',
    '  try:',
    '    compiled = compile(src, "solution.py", "exec")',
    '    exec(compiled, ns)',
    '  except SyntaxError as e:',
    '    line = f" (dòng {e.lineno})" if e.lineno else ""',
    '    _write_result({"error": f"SyntaxError{line}: {e.msg}", "totalMs": round((time.perf_counter() - t_all) * 1000, 2), "results": []})',
    '    return',
    '  except Exception as e:',
    '    _write_result({"error": _format_exc(e), "totalMs": round((time.perf_counter() - t_all) * 1000, 2), "results": []})',
    '    return',
    '',
    '  user_fn = ns.get(FN_NAME)',
    '  if not callable(user_fn) and SNAKE_NAME != FN_NAME:',
    '    user_fn = ns.get(SNAKE_NAME)',
    '  # Kiểu LeetCode: class Solution với phương thức twoSum(self, ...) / two_sum(self, ...)',
    '  if not callable(user_fn) and isinstance(ns.get("Solution"), type):',
    '    try:',
    '      _sol = ns["Solution"]()',
    '      user_fn = getattr(_sol, FN_NAME, None) or getattr(_sol, SNAKE_NAME, None)',
    '    except Exception as e:',
    '      _write_result({"error": "Không tạo được đối tượng Solution(): " + _format_exc(e), "totalMs": round((time.perf_counter() - t_all) * 1000, 2), "results": []})',
    '      return',
    '  if not callable(user_fn):',
    '    hint = f" hoặc {SNAKE_NAME}" if SNAKE_NAME != FN_NAME else ""',
    '    _write_result({"error": f"Không tìm thấy hàm {FN_NAME}{hint} trong code Python của bạn.", "totalMs": round((time.perf_counter() - t_all) * 1000, 2), "results": []})',
    '    return',
    '',
    '  results = []',
    '  real_stdout = sys.stdout',
    '  for idx, tc in enumerate(tests):',
    '    raw_args = json.loads(json.dumps(tc.get("args", [])))',
    '    prep_args = []',
    '    for i, a in enumerate(raw_args):',
    '      tp = PARAM_TYPES[i] if i < len(PARAM_TYPES) else "raw"',
    '      if tp == "list":',
    '        prep_args.append(array_to_list(a))',
    '      elif tp == "tree":',
    '        prep_args.append(array_to_tree(a))',
    '      else:',
    '        prep_args.append(a)',
    '    cap = _CappedStream(MAX_STDOUT)',
    '    sys.stdout = cap',
    '    t0 = time.perf_counter()',
    '    try:',
    '      raw_out = user_fn(*prep_args)',
    '      if RET_TYPE == "list":',
    '        actual = list_to_array(raw_out)',
    '      elif RET_TYPE == "tree":',
    '        actual = tree_to_array(raw_out)',
    '      else:',
    '        actual = raw_out',
    '      actual = _sanitize_json(actual)',
    '      ms = round((time.perf_counter() - t0) * 1000, 2)',
    '      results.append({"index": idx, "ok_run": True, "actual": actual, "ms": ms, "stdout": cap.getvalue()})',
    '    except Exception as e:',
    '      ms = round((time.perf_counter() - t0) * 1000, 2)',
    '      results.append({"index": idx, "ok_run": False, "error": _format_exc(e), "ms": ms, "stdout": cap.getvalue()})',
    '    finally:',
    '      sys.stdout = real_stdout',
    '',
    '  _write_result({"totalMs": round((time.perf_counter() - t_all) * 1000, 2), "results": results})',
    '',
    'if __name__ == "__main__":',
    '  main()',
    '',
  ].join('\n');
}

function spawnPythonOnce(cmd, args, cwd, timeoutMs, maxOutputBytes) {
  return new Promise(resolve => {
    let stdoutBytes = 0;
    let stderrBytes = 0;
    const errChunks = [];
    let settled = false;
    let timedOut = false;
    let outputExceeded = false;

    let child;
    try {
      child = spawn(cmd, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      return resolve({ enoent: e && e.code === 'ENOENT', spawnError: e.message });
    }

    const done = payload => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(payload);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGKILL'); } catch (e) { try { child.kill(); } catch (e2) { /* bỏ qua */ } }
    }, timeoutMs);

    child.stdout.on('data', chunk => {
      stdoutBytes += chunk.length;
      if (stdoutBytes + stderrBytes > maxOutputBytes && !outputExceeded) {
        outputExceeded = true;
        try { child.kill('SIGKILL'); } catch (e) { try { child.kill(); } catch (e2) { /* bỏ qua */ } }
      }
    });

    child.stderr.on('data', chunk => {
      stderrBytes += chunk.length;
      if (errChunks.length < 16) errChunks.push(chunk);
      if (stdoutBytes + stderrBytes > maxOutputBytes && !outputExceeded) {
        outputExceeded = true;
        try { child.kill('SIGKILL'); } catch (e) { try { child.kill(); } catch (e2) { /* bỏ qua */ } }
      }
    });

    child.on('error', e => {
      done({ enoent: e && e.code === 'ENOENT', spawnError: e.message });
    });

    child.on('close', code => {
      const stderr = Buffer.concat(errChunks).toString('utf8').slice(0, 2000).trim();
      done({ code, timedOut, outputExceeded, stderr });
    });
  });
}

async function runPythonDsa(opts) {
  const o = opts || {};
  const problem = o.problem;
  const code = typeof o.code === 'string' ? o.code : '';
  const mode = o.mode === 'sample' ? 'sample' : 'submit';
  const timeoutMs = Math.max(200, Math.min(15000, Number(o.timeoutMs) || PYTHON_TIMEOUT_MS));
  const maxOutputBytes = Math.max(4096, Math.min(1024 * 1024, Number(o.maxOutputBytes) || MAX_OUTPUT_BYTES));

  if (!problem || !problem.id || !problem.fn) {
    return { error: 'Thiếu thông tin bài toán DSA' };
  }
  if (!code.trim()) {
    return Object.assign(
      Core.dsaEvaluateRun({ error: 'Chưa có code Python để chạy.', results: [] }, selectTests(problem, mode), problem),
      { mode, lang: 'python' }
    );
  }
  if (code.length > MAX_CODE_CHARS) {
    return Object.assign(
      Core.dsaEvaluateRun({ error: 'Code quá dài (tối đa ' + MAX_CODE_CHARS + ' ký tự).', results: [] }, selectTests(problem, mode), problem),
      { mode, lang: 'python' }
    );
  }

  const tests = selectTests(problem, mode);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-dsa-'));
  const t0 = Date.now();
  try {
    fs.writeFileSync(path.join(tmpDir, 'solution.py'), code, 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'tests.json'), JSON.stringify(tests.map(tc => ({ args: tc.args }))), 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'harness.py'), buildPythonHarness(problem), 'utf8');

    const candidates = o.pythonCmd ? [o.pythonCmd] : ['python', 'python3', 'py'];
    const pyArgs = ['-I', '-B', '-X', 'utf8', 'harness.py'];
    let proc = null;
    for (let i = 0; i < candidates.length; i++) {
      const cmd = candidates[i];
      const args = cmd === 'py' ? ['-3'].concat(pyArgs) : pyArgs;
      proc = await spawnPythonOnce(cmd, args, tmpDir, timeoutMs, maxOutputBytes);
      if (!proc.enoent) break;
    }

    const wallMs = Date.now() - t0;
    if (!proc || proc.enoent) {
      return Object.assign(
        Core.dsaEvaluateRun({ error: 'Không tìm thấy lệnh python trên máy.', totalMs: wallMs, results: [] }, tests, problem),
        { mode, lang: 'python' }
      );
    }
    if (proc.spawnError) {
      return Object.assign(
        Core.dsaEvaluateRun({ error: 'Không khởi chạy được Python: ' + proc.spawnError, totalMs: wallMs, results: [] }, tests, problem),
        { mode, lang: 'python' }
      );
    }
    if (proc.timedOut) {
      return Object.assign(
        Core.dsaEvaluateRun({
          timedOut: true,
          totalMs: wallMs,
          error: 'Quá thời gian ' + Math.round(timeoutMs / 1000) + ' giây (Time Limit Exceeded).',
          results: [],
        }, tests, problem),
        { mode, lang: 'python' }
      );
    }
    if (proc.outputExceeded) {
      return Object.assign(
        Core.dsaEvaluateRun({
          error: 'Output vượt giới hạn cho phép (' + Math.round(maxOutputBytes / 1024) + ' KB).',
          totalMs: wallMs,
          results: [],
        }, tests, problem),
        { mode, lang: 'python' }
      );
    }

    const resFile = path.join(tmpDir, 'result.json');
    if (!fs.existsSync(resFile)) {
      const detail = proc.stderr || ('Python thoát với mã lỗi ' + proc.code);
      return Object.assign(
        Core.dsaEvaluateRun({ error: detail, totalMs: wallMs, results: [] }, tests, problem),
        { mode, lang: 'python' }
      );
    }
    const stat = fs.statSync(resFile);
    if (stat.size > maxOutputBytes) {
      return Object.assign(
        Core.dsaEvaluateRun({ error: 'Kết quả trả về vượt giới hạn kích thước cho phép.', totalMs: wallMs, results: [] }, tests, problem),
        { mode, lang: 'python' }
      );
    }

    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(resFile, 'utf8'));
    } catch (e) {
      return Object.assign(
        Core.dsaEvaluateRun({ error: 'Không đọc được kết quả chạy Python: ' + e.message, totalMs: wallMs, results: [] }, tests, problem),
        { mode, lang: 'python' }
      );
    }

    const evaluated = Core.dsaEvaluateRun(parsed, tests, problem);
    return Object.assign(evaluated, { mode, lang: 'python' });
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) { /* bỏ qua lỗi dọn thư mục tạm */ }
  }
}

module.exports = {
  PYTHON_TIMEOUT_MS,
  MAX_CODE_CHARS,
  MAX_OUTPUT_BYTES,
  MAX_STDOUT_PER_TEST,
  loadDsaProblems,
  findDsaProblem,
  selectTests,
  buildPythonHarness,
  runPythonDsa,
};
