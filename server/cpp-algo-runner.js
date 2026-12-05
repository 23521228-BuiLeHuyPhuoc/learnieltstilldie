/* Runner C++17 cho Xưởng Thuật toán C++ (#/thuat-toan):
   - Biên dịch và chạy code C++17 trực tiếp bằng g++ trên máy (tái sử dụng findGpp/checkGpp/describeCrash từ cpp-runner.js).
   - Dùng Precompiled Header (PCH .gch) trong thư mục tạm để mỗi lần chấm/chạy thử chỉ mất ~0,3–0,6 giây thay vì 2+ giây.
   - Hỗ trợ:
     + runProgram(code, { stdin, gppPath }): chạy chương trình có int main() (ví dụ sửa thử & nút Chạy thử).
     + runExercise({ code, tests }, { gppPath }): chấm bài tập dạng biểu thức ({ name, expr, expect, compare?, hidden? })
       và/hoặc dạng stdin/stdout ({ name, stdin, stdout, hidden? }).
     + Hỗ trợ sẵn ListNode, TreeNode, makeList, listToVec, makeTree, treeToVec. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const CppRunner = require('./cpp-runner.js');
const Lint = require('./lint.js');

const COMPILE_TIMEOUT_MS = 20000;
const PCH_TIMEOUT_MS = 60000;
const RUN_TIMEOUT_MS = 5000;
const MAX_CODE_CHARS = 50000;
const MAX_OUT = 256 * 1024;
const MAX_COMPILE_OUT = 512 * 1024;
const MAX_STDOUT_PER_TEST = 800;
const WORK_ROOT = path.join(os.tmpdir(), 'tram-hoc-cpp-algo');

const CPP_ALGO_INCLUDES = [
  'algorithm', 'array', 'bitset', 'cctype', 'chrono', 'climits', 'cmath', 'cstdint',
  'cstdio', 'cstdlib', 'cstring', 'deque', 'exception', 'functional', 'iomanip',
  'iostream', 'limits', 'list', 'map', 'memory', 'numeric', 'optional', 'queue',
  'set', 'sstream', 'stack', 'stdexcept', 'string', 'tuple', 'unordered_map',
  'unordered_set', 'utility', 'vector',
];

const COMPARE_MODE = { exact: 0, unordered: 1, 'unordered-2d': 2 };

function buildPchHeader(opts) {
  const o = opts || {};
  const lines = CPP_ALGO_INCLUDES.map(h => '#include <' + h + '>');
  lines.push('using namespace std;', '');
  if (!o.skipListNode) {
    lines.push(
      'struct ListNode {',
      '  int val;',
      '  ListNode* next;',
      '  ListNode() : val(0), next(nullptr) {}',
      '  ListNode(int x) : val(x), next(nullptr) {}',
      '  ListNode(int x, ListNode* n) : val(x), next(n) {}',
      '};'
    );
  }
  if (!o.skipTreeNode) {
    lines.push(
      'struct TreeNode {',
      '  int val;',
      '  TreeNode* left;',
      '  TreeNode* right;',
      '  TreeNode() : val(0), left(nullptr), right(nullptr) {}',
      '  TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}',
      '  TreeNode(int x, TreeNode* l, TreeNode* r) : val(x), left(l), right(r) {}',
      '};'
    );
  }
  lines.push(
    '',
    'namespace _ca {',
    'static constexpr size_t MAX_STDOUT = ' + String(MAX_STDOUT_PER_TEST) + ';',
    'static constexpr size_t MAX_NODES = 20000;',
    '',
    'class CappedBuf : public streambuf {',
    'public:',
    '  string data;',
    '  size_t lim;',
    '  explicit CappedBuf(size_t m) : lim(m) {}',
    'protected:',
    '  int_type overflow(int_type ch) override {',
    '    if (ch != traits_type::eof() && data.size() < lim) data.push_back(static_cast<char>(ch));',
    '    return ch;',
    '  }',
    '  streamsize xsputn(const char* s, streamsize n) override {',
    '    if (data.size() < lim && n > 0) {',
    '      size_t take = min(static_cast<size_t>(n), lim - data.size());',
    '      data.append(s, take);',
    '    }',
    '    return n;',
    '  }',
    '};',
    '',
    'inline string q(const string& s) {',
    '  string out;',
    '  out.reserve(s.size());',
    '  for (char c : s) {',
    '    if (c == \'\\\\\') out += "\\\\\\\\";',
    '    else if (c == \'\\t\') out += "\\\\t";',
    '    else if (c == \'\\n\') out += "\\\\n";',
    '    else if (c == \'\\r\') out += "\\\\r";',
    '    else out.push_back(c);',
    '  }',
    '  return out;',
    '}',
    '',
    'inline ListNode* makeList(const vector<int>& vals) {',
    '  ListNode dummy(0);',
    '  ListNode* cur = &dummy;',
    '  for (int v : vals) { cur->next = new ListNode(v); cur = cur->next; }',
    '  return dummy.next;',
    '}',
    '',
    'inline vector<int> listToVec(ListNode* head) {',
    '  vector<int> out;',
    '  unordered_set<const ListNode*> seen;',
    '  for (ListNode* cur = head; cur != nullptr; cur = cur->next) {',
    '    if (seen.count(cur)) throw runtime_error("Phat hien chu trinh trong danh sach lien ket");',
    '    if (out.size() >= MAX_NODES) throw runtime_error("Danh sach lien ket qua dai");',
    '    seen.insert(cur);',
    '    out.push_back(cur->val);',
    '  }',
    '  return out;',
    '}',
    '',
    'inline TreeNode* makeTree(const vector<optional<int>>& vals) {',
    '  if (vals.empty() || !vals[0].has_value()) return nullptr;',
    '  TreeNode* root = new TreeNode(*vals[0]);',
    '  queue<TreeNode*> q;',
    '  q.push(root);',
    '  size_t i = 1, n = vals.size();',
    '  while (!q.empty() && i < n) {',
    '    TreeNode* node = q.front(); q.pop();',
    '    if (i < n && vals[i].has_value()) { node->left = new TreeNode(*vals[i]); q.push(node->left); }',
    '    i++;',
    '    if (i < n && vals[i].has_value()) { node->right = new TreeNode(*vals[i]); q.push(node->right); }',
    '    i++;',
    '  }',
    '  return root;',
    '}',
    '',
    'inline vector<optional<int>> treeToVec(TreeNode* root) {',
    '  vector<optional<int>> out;',
    '  if (!root) return out;',
    '  unordered_set<const TreeNode*> seen;',
    '  queue<TreeNode*> q;',
    '  q.push(root);',
    '  size_t cnt = 0;',
    '  while (!q.empty()) {',
    '    TreeNode* node = q.front(); q.pop();',
    '    if (!node) { out.push_back(nullopt); continue; }',
    '    if (seen.count(node)) throw runtime_error("Phat hien chu trinh trong cay");',
    '    if (++cnt > MAX_NODES) throw runtime_error("Cay tra ve qua lon");',
    '    seen.insert(node);',
    '    out.push_back(node->val);',
    '    q.push(node->left);',
    '    q.push(node->right);',
    '  }',
    '  while (!out.empty() && !out.back().has_value()) out.pop_back();',
    '  return out;',
    '}',
    '',
    'template <typename T> struct is_vec : false_type {};',
    'template <typename T, typename A> struct is_vec<vector<T, A>> : true_type {};',
    'template <typename T> struct is_pair : false_type {};',
    'template <typename A, typename B> struct is_pair<pair<A, B>> : true_type {};',
    'template <typename T> struct is_opt : false_type {};',
    'template <typename T> struct is_opt<optional<T>> : true_type {};',
    '',
    'template <typename T>',
    'inline string show(const T& v) {',
    '  using D = decay_t<T>;',
    '  if constexpr (is_same_v<D, bool>) {',
    '    return v ? "true" : "false";',
    '  } else if constexpr (is_same_v<D, char>) {',
    '    return string("\'") + v + "\'";',
    '  } else if constexpr (is_same_v<D, string>) {',
    '    return "\\"" + v + "\\"";',
    '  } else if constexpr (is_same_v<D, const char*> || is_same_v<D, char*>) {',
    '    return v ? ("\\"" + string(v) + "\\"") : "null";',
    '  } else if constexpr (is_same_v<D, ListNode*> || is_same_v<D, const ListNode*>) {',
    '    return show(listToVec(const_cast<ListNode*>(v)));',
    '  } else if constexpr (is_same_v<D, TreeNode*> || is_same_v<D, const TreeNode*>) {',
    '    return show(treeToVec(const_cast<TreeNode*>(v)));',
    '  } else if constexpr (is_same_v<D, nullopt_t> || is_same_v<D, nullptr_t>) {',
    '    return "null";',
    '  } else if constexpr (is_opt<D>::value) {',
    '    return v.has_value() ? show(*v) : string("null");',
    '  } else if constexpr (is_same_v<D, double> || is_same_v<D, float>) {',
    '    ostringstream os;',
    '    double dv = static_cast<double>(v);',
    '    if (dv == 0.0) dv = 0.0;',
    '    os << setprecision(10) << dv;',
    '    return os.str();',
    '  } else if constexpr (is_arithmetic_v<D>) {',
    '    return to_string(v);',
    '  } else if constexpr (is_pair<D>::value) {',
    '    return "(" + show(v.first) + ", " + show(v.second) + ")";',
    '  } else if constexpr (is_vec<D>::value) {',
    '    string out = "[";',
    '    for (size_t i = 0; i < v.size(); ++i) {',
    '      if (i > 0) out += ", ";',
    '      if constexpr (is_same_v<typename D::value_type, bool>) {',
    '        bool b = v[i];',
    '        out += show(b);',
    '      } else {',
    '        out += show(v[i]);',
    '      }',
    '    }',
    '    out += "]";',
    '    return out;',
    '  } else {',
    '    return "<obj>";',
    '  }',
    '}',
    '',
    'template <typename A, typename B>',
    'inline bool eqExact(const A& a, const B& b) {',
    '  using DA = decay_t<A>;',
    '  using DB = decay_t<B>;',
    '  if constexpr ((is_same_v<DA, ListNode*> || is_same_v<DA, const ListNode*>) && (is_same_v<DB, ListNode*> || is_same_v<DB, const ListNode*>)) {',
    '    return listToVec(const_cast<ListNode*>(a)) == listToVec(const_cast<ListNode*>(b));',
    '  } else if constexpr ((is_same_v<DA, TreeNode*> || is_same_v<DA, const TreeNode*>) && (is_same_v<DB, TreeNode*> || is_same_v<DB, const TreeNode*>)) {',
    '    return treeToVec(const_cast<TreeNode*>(a)) == treeToVec(const_cast<TreeNode*>(b));',
    '  } else if constexpr (is_floating_point_v<DA> || is_floating_point_v<DB>) {',
    '    return fabs(static_cast<double>(a) - static_cast<double>(b)) < 1e-6;',
    '  } else if constexpr (is_vec<DA>::value && is_vec<DB>::value) {',
    '    if (a.size() != b.size()) return false;',
    '    for (size_t i = 0; i < a.size(); ++i) {',
    '      if constexpr (is_same_v<typename DA::value_type, bool>) {',
    '        if (static_cast<bool>(a[i]) != static_cast<bool>(b[i])) return false;',
    '      } else {',
    '        if (!eqExact(a[i], b[i])) return false;',
    '      }',
    '    }',
    '    return true;',
    '  } else if constexpr (is_pair<DA>::value && is_pair<DB>::value) {',
    '    return eqExact(a.first, b.first) && eqExact(a.second, b.second);',
    '  } else if constexpr (is_opt<DA>::value && is_opt<DB>::value) {',
    '    if (a.has_value() != b.has_value()) return false;',
    '    return !a.has_value() || eqExact(*a, *b);',
    '  } else {',
    '    return a == b;',
    '  }',
    '}',
    '',
    'template <typename A, typename B>',
    'inline bool eqUnordered(const A& a, const B& b) {',
    '  using DA = decay_t<A>;',
    '  using DB = decay_t<B>;',
    '  if constexpr (is_vec<DA>::value && is_vec<DB>::value) {',
    '    if (a.size() != b.size()) return false;',
    '    auto ca = a; auto cb = b;',
    '    sort(ca.begin(), ca.end());',
    '    sort(cb.begin(), cb.end());',
    '    return eqExact(ca, cb);',
    '  } else {',
    '    return eqExact(a, b);',
    '  }',
    '}',
    '',
    'template <typename A, typename B>',
    'inline bool eqUnordered2D(const A& a, const B& b) {',
    '  using DA = decay_t<A>;',
    '  using DB = decay_t<B>;',
    '  if constexpr (is_vec<DA>::value && is_vec<DB>::value) {',
    '    if constexpr (is_vec<typename DA::value_type>::value && is_vec<typename DB::value_type>::value) {',
    '      if (a.size() != b.size()) return false;',
    '      auto ca = a; auto cb = b;',
    '      for (auto& r : ca) sort(r.begin(), r.end());',
    '      for (auto& r : cb) sort(r.begin(), r.end());',
    '      sort(ca.begin(), ca.end());',
    '      sort(cb.begin(), cb.end());',
    '      return eqExact(ca, cb);',
    '    } else {',
    '      return eqUnordered(a, b);',
    '    }',
    '  } else {',
    '    return eqExact(a, b);',
    '  }',
    '}',
    '',
    'template <typename A, typename B>',
    'inline bool eq(const A& a, const B& b, int mode) {',
    '  if (mode == 1) return eqUnordered(a, b);',
    '  if (mode == 2) return eqUnordered2D(a, b);',
    '  return eqExact(a, b);',
    '}',
    '} // namespace _ca',
    '',
    'using _ca::makeList;',
    'using _ca::listToVec;',
    'using _ca::makeTree;',
    'using _ca::treeToVec;',
    ''
  );
  return lines.join('\n');
}

function buildSpawnEnv(gppPath) {
  const env = Object.assign({}, process.env);
  if (gppPath) {
    const dir = path.dirname(gppPath);
    if (dir && dir !== '.') {
      const key = Object.keys(env).find(k => k.toLowerCase() === 'path') || 'PATH';
      const cur = env[key] || '';
      env[key] = cur ? (dir + path.delimiter + cur) : dir;
    }
  }
  return env;
}

function runProcess(cmd, args, opts) {
  const o = opts || {};
  const timeoutMs = Math.max(200, Number(o.timeoutMs) || RUN_TIMEOUT_MS);
  const maxOutputBytes = Math.max(4096, Number(o.maxOutputBytes) || MAX_OUT);
  return new Promise(resolve => {
    let child;
    try {
      child = spawn(cmd, args, {
        cwd: o.cwd || undefined,
        env: o.env || process.env,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (e) {
      return resolve({ enoent: e && e.code === 'ENOENT', spawnError: e.message });
    }
    const outChunks = [];
    const errChunks = [];
    let outBytes = 0;
    let errBytes = 0;
    let done = false;
    let timedOut = false;
    let outputExceeded = false;

    const killChild = () => {
      try { child.kill('SIGKILL'); } catch (e) { try { child.kill(); } catch (e2) { /* bỏ qua */ } }
    };
    const finish = payload => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(payload);
    };
    const timer = setTimeout(() => { timedOut = true; killChild(); }, timeoutMs);

    child.stdout.on('data', chunk => {
      outBytes += chunk.length;
      if (outBytes <= maxOutputBytes) outChunks.push(chunk);
      else if (!outputExceeded) { outputExceeded = true; killChild(); }
    });
    child.stderr.on('data', chunk => {
      errBytes += chunk.length;
      if (errBytes <= maxOutputBytes) errChunks.push(chunk);
      else if (o.killOnStderrOverflow && !outputExceeded) { outputExceeded = true; killChild(); }
    });
    child.on('error', e => finish({ enoent: e && e.code === 'ENOENT', spawnError: e.message }));
    child.on('close', (code, signal) => finish({
      code, signal, timedOut, outputExceeded,
      stdout: Buffer.concat(outChunks).toString('utf8'),
      stderr: Buffer.concat(errChunks).toString('utf8'),
    }));
    child.stdin.on('error', () => { /* tiến trình có thể đóng sớm */ });
    try { child.stdin.end(o.stdin || '', 'utf8'); } catch (e) { /* bỏ qua */ }
  });
}

let pchState = null; // { gpp, header, ready: Promise<boolean> }
function ensurePch(gppPath) {
  if (!gppPath) return Promise.resolve(false);
  if (pchState && pchState.gpp === gppPath) return pchState.ready;
  const hdrSrc = buildPchHeader();
  const tag = crypto.createHash('sha1').update(gppPath + '|' + hdrSrc).digest('hex').slice(0, 12);
  const dir = path.join(WORK_ROOT, 'pch-' + tag);
  const header = path.join(dir, 'cpp_algo_pch.h');
  const gch = header + '.gch';
  const curState = { gpp: gppPath, header, ready: null };
  pchState = curState;
  curState.ready = (async () => {
    try {
      if (fs.existsSync(header) && fs.existsSync(gch)) return true;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(header, hdrSrc, 'utf8');
      const r = await runProcess(gppPath, ['-std=c++17', '-O2', '-x', 'c++-header', header, '-o', gch], {
        cwd: dir,
        env: buildSpawnEnv(gppPath),
        timeoutMs: PCH_TIMEOUT_MS,
        maxOutputBytes: MAX_COMPILE_OUT,
      });
      return !r.enoent && !r.spawnError && !r.timedOut && r.code === 0 && fs.existsSync(gch);
    } catch (e) {
      return false;
    }
  })();
  return curState.ready;
}

// Parse "<file>:LINE:COL: error: msg" từ g++ (hỗ trợ đường dẫn Windows có ổ đĩa như C:\...\Solution.cpp:3:5:).
function parseCppDiagnostics(log, allowedFiles) {
  const out = [];
  const allow = Array.isArray(allowedFiles) ? new Set(allowedFiles) : null;
  String(log || '').replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/).forEach(line => {
    const m = line.match(/(?:^|[\\/])(Solution\.cpp|Harness\.cpp):(\d+):(\d+):\s+(fatal error|error|warning):\s+(.*)$/);
    if (!m) return;
    if (allow && !allow.has(m[1])) return;
    const msg = m[5].trim();
    out.push({
      file: m[1],
      line: Math.max(1, Number(m[2]) || 1),
      col: Math.max(1, Number(m[3]) || 1),
      severity: m[4] === 'warning' ? 'warning' : 'error',
      message: msg,
      hint: Lint.hintFor(msg),
    });
  });
  return out;
}

function buildHarness(userCode, tests, opts) {
  const o = opts || {};
  const clean = String(userCode || '').replace(/\r\n/g, '\n');
  const lines = [];
  if (!o.usePch) {
    lines.push(buildPchHeader({
      skipListNode: /\bstruct\s+ListNode\b/.test(clean),
      skipTreeNode: /\bstruct\s+TreeNode\b/.test(clean),
    }));
  }
  lines.push(
    '#line 1 "Solution.cpp"',
    clean,
    '',
    '#line 1 "Harness.cpp"',
    'int main() {',
    '  ios::sync_with_stdio(false);',
    '  cin.tie(nullptr);',
    '  streambuf* __orig = cout.rdbuf();'
  );
  (tests || []).forEach((t, i) => {
    const modeInt = COMPARE_MODE[t && t.compare] || 0;
    lines.push(
      '  {',
      '    _ca::CappedBuf __buf(_ca::MAX_STDOUT);',
      '    cout.rdbuf(&__buf);',
      '    auto __t0 = chrono::steady_clock::now();',
      '    string __line;',
      '    try {',
      '      auto __a = (' + t.expr + ');',
      '      using __RetT = decay_t<decltype(__a)>;',
      '      __RetT __e = ' + t.expect + ';',
      '      bool __ok = _ca::eq(__a, __e, ' + modeInt + ');',
      '      __line = string("__T__\\t' + i + '\\t") + (__ok ? "PASS" : "FAIL") + "\\t" + _ca::q(_ca::show(__a)) + "\\t" + _ca::q(_ca::show(__e));',
      '    } catch (const exception& __ex) {',
      '      __line = "__T__\\t' + i + '\\tERR\\t" + _ca::q(string("Exception: ") + __ex.what()) + "\\t0";',
      '    } catch (...) {',
      '      __line = "__T__\\t' + i + '\\tERR\\t" + _ca::q("Loi ngoai le C++ khong xac dinh") + "\\t0";',
      '    }',
      '    auto __t1 = chrono::steady_clock::now();',
      '    double __ms = chrono::duration<double, milli>(__t1 - __t0).count();',
      '    cout.rdbuf(__orig);',
      '    ostringstream __msOut; __msOut << fixed << setprecision(1) << __ms;',
      '    cout << __line << "\\t" << _ca::q(__buf.data) << "\\t" << __msOut.str() << "\\n" << flush;',
      '  }'
    );
  });
  lines.push('  return 0;', '}', '');
  return lines.join('\n');
}

const unq = s => String(s || '').replace(/\\(\\|t|n|r)/g, (m, c) => (c === 't' ? '\t' : c === 'n' ? '\n' : c === 'r' ? '\r' : '\\'));

function parseHarnessOutput(out, tests) {
  const byIdx = {};
  String(out || '').split(/\r?\n/).forEach(l => {
    if (!l.startsWith('__T__\t')) return;
    const p = l.split('\t');
    const i = Number(p[1]);
    if (p[2] === 'ERR') {
      byIdx[i] = { status: 'RE', error: unq(p[3]), line: Number(p[4]) || 0, stdout: unq(p[5]), ms: Number(p[6]) || 0 };
    } else {
      byIdx[i] = { status: p[2] === 'PASS' ? 'OK' : 'WA', actual: unq(p[3]), expected: unq(p[4]), stdout: unq(p[5]), ms: Number(p[6]) || 0 };
    }
  });
  return (tests || []).map((t, i) => Object.assign(
    { index: i, name: (t && t.name) || ('Test ' + (i + 1)), expr: (t && t.expr) || '', hidden: Boolean(t && t.hidden) },
    byIdx[i] || { status: 'NR', error: 'Không chạy tới test này (chương trình dừng sớm hoặc quá giờ).' }
  ));
}

function newWorkDir() {
  const d = path.join(WORK_ROOT, 'job-' + Date.now().toString(36) + '-' + crypto.randomBytes(3).toString('hex'));
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function cleanup(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* bỏ qua */ } }
function guard(code) {
  const c = String(code || '').replace(/\r\n/g, '\n');
  if (c.length > MAX_CODE_CHARS) throw new Error('Code quá dài (tối đa ' + MAX_CODE_CHARS + ' ký tự).');
  return c;
}

// Chạy chương trình C++17 độc lập (có int main()).
async function runProgram(code, opts) {
  const o = opts || {};
  const clean = guard(code);
  const gpp = CppRunner.findGpp(o.gppPath, o.gppSearchOpts);
  if (!gpp.found) {
    return { ok: false, compilerMissing: true, error: CppRunner.INSTALL_GUIDE, installCommand: CppRunner.INSTALL_COMMAND };
  }
  if (!/\bint\s+main\s*\(/.test(clean)) {
    return { ok: true, verdict: 'No Main', diagnostics: [], error: 'Code chưa có hàm int main() để chạy. Thêm int main() { … } nhé.' };
  }
  const dir = newWorkDir();
  const srcPath = path.join(dir, 'program.cpp');
  const exePath = path.join(dir, process.platform === 'win32' ? 'program.exe' : 'program');
  const env = buildSpawnEnv(gpp.path);
  try {
    fs.writeFileSync(srcPath, '#line 1 "Solution.cpp"\n' + clean + '\n', 'utf8');
    const t0 = Date.now();
    const comp = await runProcess(gpp.path, ['-std=c++17', '-O2', '-o', exePath, srcPath], {
      cwd: dir, env, timeoutMs: COMPILE_TIMEOUT_MS, maxOutputBytes: MAX_COMPILE_OUT,
    });
    const compileMs = Date.now() - t0;
    const rawLog = (comp.stderr || '') + '\n' + (comp.stdout || '');
    const diagnostics = parseCppDiagnostics(rawLog, ['Solution.cpp']);
    if (comp.enoent || comp.spawnError) {
      return { ok: false, error: 'Không khởi chạy được g++: ' + (comp.spawnError || 'ENOENT'), diagnostics };
    }
    if (comp.timedOut) {
      return { ok: true, verdict: 'Compile Error', diagnostics, compileMs, error: 'Quá thời gian biên dịch ' + Math.round(COMPILE_TIMEOUT_MS / 1000) + ' giây.' };
    }
    if (comp.code !== 0 || !fs.existsSync(exePath)) {
      return {
        ok: true,
        verdict: 'Compile Error',
        diagnostics,
        compileMs,
        error: diagnostics.length ? '' : CppRunner.formatCompileError(rawLog, dir),
      };
    }
    const r0 = Date.now();
    const run = await runProcess(exePath, [], {
      cwd: dir, env, stdin: String(o.stdin || ''), timeoutMs: Number(o.runTimeoutMs) || RUN_TIMEOUT_MS, maxOutputBytes: MAX_OUT, killOnStderrOverflow: true,
    });
    const runMs = Date.now() - r0;
    const verdict = run.timedOut ? 'Time Limit Exceeded' : (run.code === 0 ? 'OK' : 'Runtime Error');
    return {
      ok: true,
      verdict,
      diagnostics,
      stdout: run.stdout,
      stderr: verdict === 'Runtime Error' ? CppRunner.describeCrash(run.code, run.signal, run.stderr) : String(run.stderr || '').trim().slice(0, 4000),
      compileMs,
      runMs,
    };
  } finally {
    cleanup(dir);
  }
}

// Chấm bài tập C++17: exprTests ({ name, expr, expect, compare?, hidden? }) và/hoặc ioTests ({ name, stdin, stdout, hidden? }).
async function runExercise(input, opts) {
  const o = opts || {};
  const code = guard(input && input.code);
  if (!code.trim()) return { ok: false, error: 'Chưa có code C++ để chấm bài.' };
  const tests = Array.isArray(input && input.tests) ? input.tests : [];
  if (!tests.length) return { ok: false, error: 'Bài tập chưa có test nào.' };
  const gpp = CppRunner.findGpp(o.gppPath, o.gppSearchOpts);
  if (!gpp.found) {
    return { ok: false, compilerMissing: true, error: CppRunner.INSTALL_GUIDE, installCommand: CppRunner.INSTALL_COMMAND };
  }

  const exprTests = tests.filter(t => t && typeof t.expr === 'string');
  const ioTests = tests.filter(t => t && typeof t.stdout === 'string');
  const env = buildSpawnEnv(gpp.path);
  const dir = newWorkDir();
  const results = [];
  const diagnostics = [];
  let totalCompileMs = 0;
  let totalRunMs = 0;

  try {
    if (exprTests.length) {
      const customStructs = /\bstruct\s+(ListNode|TreeNode)\b/.test(code);
      const usePch = !customStructs && (await ensurePch(gpp.path));
      const harnessSrc = buildHarness(code, exprTests, { usePch });
      const srcPath = path.join(dir, 'main.cpp');
      const exePath = path.join(dir, process.platform === 'win32' ? 'test_expr.exe' : 'test_expr');
      fs.writeFileSync(srcPath, harnessSrc, 'utf8');

      const args = ['-std=c++17', '-O2'];
      if (usePch && pchState && pchState.header) args.push('-include', pchState.header);
      args.push('-o', exePath, srcPath);

      const t0 = Date.now();
      const comp = await runProcess(gpp.path, args, {
        cwd: dir, env, timeoutMs: COMPILE_TIMEOUT_MS, maxOutputBytes: MAX_COMPILE_OUT,
      });
      totalCompileMs += Date.now() - t0;
      const rawLog = (comp.stderr || '') + '\n' + (comp.stdout || '');
      const allDiags = parseCppDiagnostics(rawLog, ['Solution.cpp', 'Harness.cpp']);
      const solDiags = allDiags.filter(d => d.file === 'Solution.cpp');
      diagnostics.push.apply(diagnostics, solDiags);

      if (comp.enoent || comp.spawnError) {
        return { ok: false, error: 'Không khởi chạy được g++: ' + (comp.spawnError || 'ENOENT'), diagnostics };
      }
      if (comp.timedOut) {
        return { ok: true, verdict: 'Compile Error', diagnostics, compileMs: totalCompileMs, error: 'Quá thời gian biên dịch.' };
      }
      if (comp.code !== 0 || !fs.existsSync(exePath)) {
        const harnessErr = allDiags.filter(d => d.file === 'Harness.cpp' && d.severity === 'error').slice(0, 3).map(d => d.message);
        const errMsg = solDiags.some(d => d.severity === 'error')
          ? ''
          : (harnessErr.length
            ? 'Hàm chưa đúng tên, tham số hoặc kiểu trả về như đề yêu cầu: ' + harnessErr.join(' · ')
            : CppRunner.formatCompileError(rawLog, dir));
        return { ok: true, verdict: 'Compile Error', diagnostics, compileMs: totalCompileMs, error: errMsg };
      }

      const r0 = Date.now();
      const run = await runProcess(exePath, [], {
        cwd: dir, env, stdin: '', timeoutMs: Number(o.runTimeoutMs) || RUN_TIMEOUT_MS, maxOutputBytes: MAX_OUT, killOnStderrOverflow: true,
      });
      totalRunMs += Date.now() - r0;
      const parsed = parseHarnessOutput(run.stdout, exprTests);
      if (run.timedOut) {
        parsed.forEach(p => {
          if (p.status === 'NR') {
            p.status = 'TLE';
            p.error = 'Quá ' + Math.round((Number(o.runTimeoutMs) || RUN_TIMEOUT_MS) / 1000) + ' giây (có thể vòng lặp vô hạn hoặc chưa tối ưu độ phức tạp).';
          }
        });
      } else if (run.code !== 0 || run.signal) {
        const crash = CppRunner.describeCrash(run.code, run.signal, run.stderr);
        const nr = parsed.find(p => p.status === 'NR');
        if (nr) {
          nr.status = 'RE';
          nr.error = crash;
        }
      }
      results.push.apply(results, parsed);
    }

    if (ioTests.length) {
      if (!/\bint\s+main\s*\(/.test(code)) {
        return { ok: true, verdict: 'Compile Error', diagnostics, compileMs: totalCompileMs, error: 'Bài tập yêu cầu viết hàm int main() đọc từ cin và in ra cout.' };
      }
      const ioSrc = path.join(dir, 'io_main.cpp');
      const ioExe = path.join(dir, process.platform === 'win32' ? 'test_io.exe' : 'test_io');
      fs.writeFileSync(ioSrc, '#line 1 "Solution.cpp"\n' + code + '\n', 'utf8');
      const t0 = Date.now();
      const comp = await runProcess(gpp.path, ['-std=c++17', '-O2', '-o', ioExe, ioSrc], {
        cwd: dir, env, timeoutMs: COMPILE_TIMEOUT_MS, maxOutputBytes: MAX_COMPILE_OUT,
      });
      totalCompileMs += Date.now() - t0;
      const rawLog = (comp.stderr || '') + '\n' + (comp.stdout || '');
      const solDiags = parseCppDiagnostics(rawLog, ['Solution.cpp']);
      diagnostics.push.apply(diagnostics, solDiags);
      if (comp.code !== 0 || !fs.existsSync(ioExe)) {
        return { ok: true, verdict: 'Compile Error', diagnostics, compileMs: totalCompileMs, error: solDiags.length ? '' : CppRunner.formatCompileError(rawLog, dir) };
      }
      const norm = s => String(s || '').replace(/\r\n/g, '\n').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').trim();
      for (let i = 0; i < ioTests.length; i++) {
        const t = ioTests[i];
        const r0 = Date.now();
        const run = await runProcess(ioExe, [], {
          cwd: dir, env, stdin: t.stdin || '', timeoutMs: Number(o.runTimeoutMs) || RUN_TIMEOUT_MS, maxOutputBytes: MAX_OUT, killOnStderrOverflow: true,
        });
        const ms = Date.now() - r0;
        totalRunMs += ms;
        const st = run.timedOut ? 'TLE' : (run.code !== 0 || run.signal) ? 'RE' : (norm(run.stdout) === norm(t.stdout) ? 'OK' : 'WA');
        results.push({
          index: exprTests.length + i,
          name: t.name || ('Test ' + (exprTests.length + i + 1)),
          hidden: Boolean(t.hidden),
          stdin: t.stdin || '',
          status: st,
          actual: String(run.stdout || '').slice(0, 4000),
          expected: t.stdout,
          error: st === 'TLE' ? 'Quá thời gian chạy' : (st === 'RE' ? CppRunner.describeCrash(run.code, run.signal, run.stderr) : ''),
          ms,
        });
      }
    }

    const passed = results.filter(r => r.status === 'OK').length;
    const verdict = passed === results.length
      ? 'Accepted'
      : results.some(r => r.status === 'TLE')
        ? 'Time Limit Exceeded'
        : results.some(r => r.status === 'RE' || r.status === 'NR')
          ? 'Runtime Error'
          : 'Wrong Answer';
    return {
      ok: true,
      verdict,
      passed,
      total: results.length,
      results,
      diagnostics,
      compileMs: totalCompileMs,
      runMs: totalRunMs,
    };
  } finally {
    cleanup(dir);
  }
}

async function status(opts) {
  const o = opts || {};
  const st = await CppRunner.checkGpp(o.gppPath, o.gppSearchOpts);
  let pchWarm = false;
  if (st.found && pchState && pchState.gpp === st.path && fs.existsSync(pchState.header + '.gch')) {
    pchWarm = true;
  }
  return {
    ok: st.found,
    path: st.path,
    source: st.source,
    version: st.version,
    warm: pchWarm,
    error: st.found ? '' : CppRunner.INSTALL_GUIDE,
    installCommand: CppRunner.INSTALL_COMMAND,
  };
}

function warmUp(opts) {
  const o = opts || {};
  const gpp = CppRunner.findGpp(o.gppPath, o.gppSearchOpts);
  if (!gpp.found) return Promise.resolve(false);
  return ensurePch(gpp.path);
}

module.exports = {
  CPP_ALGO_INCLUDES,
  buildPchHeader,
  buildHarness,
  parseCppDiagnostics,
  parseHarnessOutput,
  runProgram,
  runExercise,
  status,
  warmUp,
  ensurePch,
  RUN_TIMEOUT_MS,
};
