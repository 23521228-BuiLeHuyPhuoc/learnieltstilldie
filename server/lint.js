/* Kiểm lỗi cú pháp khi đang gõ code (ô code DSA, Xưởng Kotlin).
   - JavaScript: vm.Script ngay trong Node, không chạy code.
   - Python: ast.parse trong một tiến trình python -I riêng, code đưa qua stdin, không chạy code.
   - C++: g++ -fsyntax-only, code qua stdin; phần đầu (các #include, ListNode, TreeNode giống harness chấm bài)
     được biên dịch sẵn thành precompiled header trong thư mục tạm nên mỗi lần kiểm chỉ khoảng 0,5 giây,
     và số dòng báo lỗi khớp đúng code người dùng.
   Trả về { ok, diagnostics: [{ line, col, severity: 'error'|'warning', message, hint }], tool, ms }. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');

const MAX_CODE_CHARS = 50000;
const MAX_DIAGS = 20;
const TIMEOUT_MS = 10000;

// Lời giải thích tiếng Việt cho các thông báo hay gặp (khớp theo regex trên thông báo gốc).
const HINTS = [
  [/expected ['‘]?;['’]? (before|at end)|expected initializer before/i, 'Có thể thiếu dấu ; ở cuối dòng trước.'],
  [/expected ['‘]?\)['’]?/i, 'Thiếu dấu ) đóng ngoặc.'],
  [/expected ['‘]?\}['’]?|expected declaration before ['‘]?\}|at end of input/i, 'Ngoặc { } chưa cân: thiếu hoặc thừa dấu }.'],
  [/was not declared in this scope|is not defined|undefined name|Unresolved reference/i, 'Tên này chưa được khai báo: kiểm tra chính tả hoặc khai báo biến/hàm trước khi dùng.'],
  [/no return statement|control reaches end of non-void/i, 'Hàm có kiểu trả về nhưng có nhánh không return.'],
  [/invalid syntax|Unexpected token|Unexpected identifier/i, 'Cú pháp không hợp lệ ở gần vị trí này.'],
  [/unexpected indent|unindent does not match|expected an indented block/i, 'Thụt lề Python chưa đúng: các dòng cùng khối phải thụt bằng nhau.'],
  [/cannot convert|no matching function|invalid conversion/i, 'Kiểu dữ liệu không khớp: xem lại kiểu tham số hoặc giá trị trả về.'],
  [/Unterminated string|missing terminating|EOL while scanning string|unterminated string/i, 'Chuỗi chưa đóng dấu nháy.'],
];
function hintFor(msg) {
  const h = HINTS.find(([re]) => re.test(msg));
  return h ? h[1] : '';
}
function diag(line, col, severity, message) {
  const m = String(message || '').trim();
  return { line: Math.max(1, Number(line) || 1), col: Math.max(1, Number(col) || 1), severity: severity === 'warning' ? 'warning' : 'error', message: m, hint: hintFor(m) };
}

// ---------- JavaScript ----------
function lintJs(code) {
  try {
    new vm.Script(code, { filename: 'solution.js' }); // eslint-disable-line no-new
    return [];
  } catch (e) {
    // stack dạng "solution.js:LINE\n<dòng code>\n   ^^^\n\nSyntaxError: ..."
    const m = String(e && e.stack || '').match(/solution\.js:(\d+)\n([^\n]*)\n(\s*)\^/);
    const line = m ? Number(m[1]) : 1;
    const col = m ? m[3].length + 1 : 1;
    return [diag(line, col, 'error', (e && e.name ? e.name + ': ' : '') + (e && e.message || 'Lỗi cú pháp'))];
  }
}

// ---------- Tiến trình con, đưa code qua stdin ----------
function runWithStdin(cmd, args, stdinText, timeoutMs, env) {
  return new Promise(resolve => {
    let child;
    try { child = spawn(cmd, args, { windowsHide: true, env: env || process.env, stdio: ['pipe', 'pipe', 'pipe'] }); }
    catch (e) { return resolve({ error: e }); }
    let out = '', err = '', done = false;
    const finish = r => { if (!done) { done = true; clearTimeout(t); resolve(r); } };
    const t = setTimeout(() => { try { child.kill(); } catch (e) { /* đã thoát */ } finish({ timeout: true, out, err }); }, timeoutMs || TIMEOUT_MS);
    child.stdout.on('data', d => { if (out.length < 200000) out += d; });
    child.stderr.on('data', d => { if (err.length < 200000) err += d; });
    child.on('error', e => finish({ error: e, out, err }));
    child.on('close', code => finish({ code, out, err }));
    child.stdin.on('error', () => { /* tiến trình đóng sớm */ });
    child.stdin.end(stdinText, 'utf8');
  });
}

// ---------- Python ----------
const PY_CHECK = [
  'import ast, json, sys',
  'src = sys.stdin.buffer.read().decode("utf-8", "replace")',
  'try:',
  '    ast.parse(src, filename="solution.py")',
  '    print(json.dumps([]))',
  'except SyntaxError as e:',
  '    print(json.dumps([{"line": e.lineno or 1, "col": e.offset or 1, "msg": type(e).__name__ + ": " + str(e.msg)}]))',
].join('\n');
async function lintPython(code, opts) {
  const py = (opts && opts.pythonCmd) || 'python';
  const r = await runWithStdin(py, ['-I', '-c', PY_CHECK], code, TIMEOUT_MS, Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }));
  if (r.error) return { unavailable: 'Không chạy được Python để kiểm lỗi' };
  if (r.timeout) return { unavailable: 'Kiểm lỗi Python quá lâu' };
  try { return JSON.parse(r.out.trim() || '[]').map(d => diag(d.line, d.col, 'error', d.msg)); }
  catch (e) { return { unavailable: 'Không đọc được kết quả kiểm lỗi Python' }; }
}

// ---------- C++ ----------
// Phần đầu giống harness chấm bài: người dùng viết class Solution, dùng được mọi header và ListNode/TreeNode.
const CPP_INCLUDES = ['algorithm', 'array', 'bitset', 'cctype', 'chrono', 'climits', 'cmath', 'cstdint', 'cstdio', 'cstdlib', 'cstring', 'deque', 'exception', 'functional', 'iomanip', 'iostream', 'limits', 'list', 'map', 'memory', 'numeric', 'optional', 'queue', 'set', 'sstream', 'stack', 'stdexcept', 'string', 'tuple', 'unordered_map', 'unordered_set', 'utility', 'vector'];
const CPP_PRELUDE = CPP_INCLUDES.map(h => '#include <' + h + '>').join('\n') + '\nusing namespace std;\n' +
  'struct ListNode { int val; ListNode* next; ListNode() : val(0), next(nullptr) {} ListNode(int x) : val(x), next(nullptr) {} ListNode(int x, ListNode* n) : val(x), next(n) {} };\n' +
  'struct TreeNode { int val; TreeNode* left; TreeNode* right; TreeNode() : val(0), left(nullptr), right(nullptr) {} TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode* l, TreeNode* r) : val(x), left(l), right(r) {} };\n';
const CPP_FLAGS = ['-std=c++17', '-Wreturn-type'];

let pchState = null; // { gpp, header, ready: Promise<boolean> }
function pchDir() { return path.join(os.tmpdir(), 'tram-hoc-lint'); }
function ensurePch(gpp) {
  if (pchState && pchState.gpp === gpp) return pchState.ready;
  const dir = pchDir();
  const header = path.join(dir, 'tram_lint.h');
  pchState = { gpp, header, ready: null };
  pchState.ready = (async () => {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(header, CPP_PRELUDE);
      const r = await runWithStdin(gpp, CPP_FLAGS.concat(['-x', 'c++-header', header, '-o', header + '.gch']), '', 60000);
      return !r.error && !r.timeout && r.code === 0 && fs.existsSync(header + '.gch');
    } catch (e) { return false; }
  })();
  return pchState.ready;
}
// Đọc "<stdin>:LINE:COL: error: msg" (bỏ dòng ghi chú "note:" và dòng trong phần đầu nếu không dùng pch).
function parseGccDiagnostics(text, lineOffset) {
  const out = [];
  String(text || '').split(/\r?\n/).forEach(l => {
    const m = l.match(/^<stdin>:(\d+):(\d+):\s+(fatal error|error|warning):\s+(.*)$/);
    if (!m) return;
    const line = Number(m[1]) - (lineOffset || 0);
    if (line < 1) return;
    out.push(diag(line, Number(m[2]), m[3] === 'warning' ? 'warning' : 'error', m[4]));
  });
  return out;
}
async function lintCpp(code, opts) {
  const gpp = opts && opts.gppPath;
  if (!gpp) return { unavailable: 'Chưa tìm thấy g++ để kiểm lỗi C++' };
  const usePch = await ensurePch(gpp);
  let args, input, offset = 0;
  if (usePch) {
    args = ['-fsyntax-only'].concat(CPP_FLAGS, ['-include', pchState.header, '-x', 'c++', '-']);
    input = code;
  } else {
    args = ['-fsyntax-only'].concat(CPP_FLAGS, ['-x', 'c++', '-']);
    input = CPP_PRELUDE + code;
    offset = CPP_PRELUDE.split('\n').length - 1;
  }
  const env = Object.assign({}, process.env);
  const key = Object.keys(env).find(k => k.toLowerCase() === 'path') || 'PATH';
  env[key] = path.dirname(gpp) + path.delimiter + (env[key] || '');
  const r = await runWithStdin(gpp, args, input, TIMEOUT_MS, env);
  if (r.error) return { unavailable: 'Không chạy được g++ để kiểm lỗi' };
  if (r.timeout) return { unavailable: 'Kiểm lỗi C++ quá lâu' };
  return parseGccDiagnostics(r.err, offset);
}

// ---------- Cổng chung ----------
async function lintCode(input, opts) {
  const t0 = Date.now();
  const lang = String(input && input.lang || '').toLowerCase();
  const code = String(input && input.code || '').replace(/\r\n/g, '\n');
  if (code.length > MAX_CODE_CHARS) return { ok: false, error: 'Code quá dài để kiểm lỗi', diagnostics: [] };
  let res;
  if (lang === 'js' || lang === 'javascript') res = lintJs(code);
  else if (lang === 'python' || lang === 'py') res = await lintPython(code, opts);
  else if (lang === 'cpp' || lang === 'c++') res = await lintCpp(code, opts);
  else return { ok: false, error: 'Chưa hỗ trợ kiểm lỗi cho ngôn ngữ ' + lang, diagnostics: [] };
  if (res && res.unavailable) return { ok: false, unavailable: true, error: res.unavailable, diagnostics: [], ms: Date.now() - t0 };
  const diagnostics = res.sort((a, b) => a.line - b.line || a.col - b.col).slice(0, MAX_DIAGS);
  return { ok: true, diagnostics, tool: lang, ms: Date.now() - t0 };
}

module.exports = { lintCode, lintJs, parseGccDiagnostics, hintFor, CPP_PRELUDE, MAX_CODE_CHARS };
