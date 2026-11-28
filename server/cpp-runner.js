/* Runner C++17 cho mục 6 (DSA nộp code - Đợt G).
   - Tìm g++ theo thứ tự: Cài đặt ("Đường dẫn g++"), PATH, C:\msys64\ucrt64\bin\g++.exe,
     C:\msys64\mingw64\bin\g++.exe, và thư mục WinLibs trong %LOCALAPPDATA%\Microsoft\WinGet\Packages.
   - Sinh file harness C++17 tự chứa (parser JSON tối giản viết tay, ListNode/TreeNode, dựng & đọc lại mảng,
     code người dùng, hàm main đọc toàn bộ test từ stdin, try/catch + đo thời gian từng test, in JSON).
   - Biên dịch MỘT lần bằng g++ -std=c++17 -O2 (timeout 20s), chạy MỘT lần cho mọi test (timeout 5s, giới hạn output),
     rồi đối chiếu kết quả bằng Core.dsaEvaluateRun. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const Core = require('../js/core.js');
const Dsa = require('./dsa.js');

const COMPILE_TIMEOUT_MS = 20000;
const RUN_TIMEOUT_MS = 5000;
const VERSION_TIMEOUT_MS = 5000;
const MAX_CODE_CHARS = 50000;
const MAX_OUTPUT_BYTES = 256 * 1024;
const MAX_COMPILE_OUTPUT_BYTES = 512 * 1024;
const MAX_COMPILE_ERR_CHARS = 2500;
const MAX_STDOUT_PER_TEST = 1500;

const INSTALL_COMMAND = 'winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT';
const INSTALL_GUIDE =
  'Chưa tìm thấy trình biên dịch C++ (g++) trên máy. Hãy mở PowerShell/Terminal và chạy:\n' +
  INSTALL_COMMAND + '\n' +
  'Sau khi cài xong, đóng và mở lại terminal cùng Trạm học (hoặc nhập đường dẫn g++.exe trong mục Cài đặt).';

function cleanPathInput(raw) {
  let s = String(raw || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function isFileSafe(fsImpl, p) {
  if (!p) return false;
  try {
    return fsImpl.statSync(p).isFile();
  } catch (e) {
    return false;
  }
}

function isDirSafe(fsImpl, p) {
  if (!p) return false;
  try {
    return fsImpl.statSync(p).isDirectory();
  } catch (e) {
    return false;
  }
}

function findExeInDirTree(fsImpl, rootDir, exeName, maxDepth) {
  const queue = [{ dir: rootDir, depth: 0 }];
  let visited = 0;
  const maxDirs = 200;
  while (queue.length && visited < maxDirs) {
    const cur = queue.shift();
    visited++;
    const direct = path.join(cur.dir, exeName);
    if (isFileSafe(fsImpl, direct)) return direct;
    if (cur.depth >= maxDepth) continue;
    let entries;
    try {
      entries = fsImpl.readdirSync(cur.dir, { withFileTypes: true });
    } catch (e) {
      continue;
    }
    for (let i = 0; i < entries.length; i++) {
      const ent = entries[i];
      if (!ent || !ent.isDirectory || !ent.isDirectory()) continue;
      queue.push({ dir: path.join(cur.dir, ent.name), depth: cur.depth + 1 });
    }
  }
  return '';
}

function findWinLibsGpp(fsImpl, localAppData, exeName) {
  if (!localAppData) return '';
  const pkgRoot = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  if (!isDirSafe(fsImpl, pkgRoot)) return '';
  let entries;
  try {
    entries = fsImpl.readdirSync(pkgRoot, { withFileTypes: true });
  } catch (e) {
    return '';
  }
  const winLibsDirs = entries
    .filter(ent => ent && ent.isDirectory && ent.isDirectory() && /winlibs/i.test(ent.name))
    .map(ent => ent.name)
    .sort()
    .reverse();

  for (let i = 0; i < winLibsDirs.length; i++) {
    const base = path.join(pkgRoot, winLibsDirs[i]);
    const quick = [
      path.join(base, 'mingw64', 'bin', exeName),
      path.join(base, 'ucrt64', 'bin', exeName),
      path.join(base, 'mingw32', 'bin', exeName),
      path.join(base, 'bin', exeName),
    ];
    for (let q = 0; q < quick.length; q++) {
      if (isFileSafe(fsImpl, quick[q])) return quick[q];
    }
    const deep = findExeInDirTree(fsImpl, base, exeName, 4);
    if (deep) return deep;
  }
  return '';
}

// Tìm g++ theo đúng thứ tự yêu cầu:
// 1) Đường dẫn trong Cài đặt (customPath)
// 2) PATH
// 3) C:\msys64\ucrt64\bin\g++.exe
// 4) C:\msys64\mingw64\bin\g++.exe
// 5) Thư mục WinLibs trong %LOCALAPPDATA%\Microsoft\WinGet\Packages
function findGpp(customPath, opts) {
  const o = opts || {};
  const fsImpl = o.fsImpl || fs;
  const platform = o.platform || process.platform;
  const isWin = platform === 'win32';
  const exeName = isWin ? 'g++.exe' : 'g++';
  const checked = [];

  // 1. Đường dẫn trong Cài đặt
  const cfg = cleanPathInput(customPath);
  if (cfg) {
    const cands = isDirSafe(fsImpl, cfg) ? [path.join(cfg, exeName)] : [cfg, path.join(cfg, exeName)];
    for (let i = 0; i < cands.length; i++) {
      checked.push(cands[i]);
      if (isFileSafe(fsImpl, cands[i])) {
        return { found: true, path: cands[i], source: 'settings', checked, installCommand: INSTALL_COMMAND };
      }
    }
  }

  // 2. PATH
  const envPath = o.envPath !== undefined ? String(o.envPath || '') : String(process.env.PATH || process.env.Path || '');
  const delim = o.pathDelimiter || (isWin ? ';' : ':');
  const seenDirs = new Set();
  const pathDirs = envPath.split(delim).map(cleanPathInput).filter(Boolean);
  for (let i = 0; i < pathDirs.length; i++) {
    const dir = pathDirs[i];
    const key = isWin ? dir.toLowerCase() : dir;
    if (seenDirs.has(key)) continue;
    seenDirs.add(key);
    const cand = path.join(dir, exeName);
    checked.push(cand);
    if (isFileSafe(fsImpl, cand)) {
      return { found: true, path: cand, source: 'path', checked, installCommand: INSTALL_COMMAND };
    }
  }

  // 3 & 4. MSYS2 UCRT64 và MinGW64
  if (isWin || Array.isArray(o.msysPaths)) {
    const msys = Array.isArray(o.msysPaths)
      ? o.msysPaths
      : [
          { path: 'C:\\msys64\\ucrt64\\bin\\g++.exe', source: 'msys64-ucrt64' },
          { path: 'C:\\msys64\\mingw64\\bin\\g++.exe', source: 'msys64-mingw64' },
        ];
    for (let i = 0; i < msys.length; i++) {
      const item = typeof msys[i] === 'string' ? { path: msys[i], source: 'msys64' } : msys[i];
      if (!item || !item.path) continue;
      checked.push(item.path);
      if (isFileSafe(fsImpl, item.path)) {
        return { found: true, path: item.path, source: item.source || 'msys64', checked, installCommand: INSTALL_COMMAND };
      }
    }
  }

  // 5. WinLibs trong %LOCALAPPDATA%\Microsoft\WinGet\Packages
  if (isWin || o.localAppData) {
    const localAppData = o.localAppData !== undefined
      ? String(o.localAppData || '')
      : String(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'));
    if (localAppData) {
      checked.push(path.join(localAppData, 'Microsoft', 'WinGet', 'Packages', '*WinLibs*'));
      const winLibs = findWinLibsGpp(fsImpl, localAppData, exeName);
      if (winLibs) {
        return { found: true, path: winLibs, source: 'winget-winlibs', checked, installCommand: INSTALL_COMMAND };
      }
    }
  }

  return {
    found: false,
    path: '',
    source: '',
    checked,
    installCommand: INSTALL_COMMAND,
    installGuide: INSTALL_GUIDE,
  };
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

function spawnProcess(cmd, args, opts) {
  const o = opts || {};
  const timeoutMs = Math.max(200, Number(o.timeoutMs) || RUN_TIMEOUT_MS);
  const maxOutputBytes = Math.max(4096, Number(o.maxOutputBytes) || MAX_OUTPUT_BYTES);
  const cwd = o.cwd || undefined;
  const env = o.env || process.env;
  const stdinText = typeof o.stdinText === 'string' ? o.stdinText : null;

  return new Promise(resolve => {
    const outChunks = [];
    const errChunks = [];
    let outBytes = 0;
    let errBytes = 0;
    let settled = false;
    let timedOut = false;
    let outputExceeded = false;

    let child;
    try {
      child = spawn(cmd, args, {
        cwd,
        env,
        windowsHide: true,
        stdio: [stdinText !== null ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      return resolve({ enoent: e && e.code === 'ENOENT', spawnError: e.message });
    }

    const killChild = () => {
      try { child.kill('SIGKILL'); } catch (e) { try { child.kill(); } catch (e2) { /* bỏ qua */ } }
    };

    const done = payload => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(payload);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killChild();
    }, timeoutMs);

    child.stdout.on('data', chunk => {
      outBytes += chunk.length;
      if (outBytes <= maxOutputBytes) {
        outChunks.push(chunk);
      } else if (!outputExceeded) {
        outputExceeded = true;
        killChild();
      }
    });

    child.stderr.on('data', chunk => {
      errBytes += chunk.length;
      if (errBytes <= maxOutputBytes) {
        errChunks.push(chunk);
      } else if (o.killOnStderrOverflow && !outputExceeded) {
        outputExceeded = true;
        killChild();
      }
    });

    child.on('error', e => {
      done({ enoent: e && e.code === 'ENOENT', spawnError: e.message });
    });

    child.on('close', (code, signal) => {
      done({
        code,
        signal,
        timedOut,
        outputExceeded,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
      });
    });

    if (stdinText !== null && child.stdin) {
      child.stdin.on('error', () => { /* tiến trình có thể thoát sớm */ });
      try {
        child.stdin.end(stdinText, 'utf8');
      } catch (e) { /* bỏ qua */ }
    }
  });
}

async function checkGpp(customPath, opts) {
  const configuredPath = cleanPathInput(customPath);
  const found = findGpp(configuredPath, opts);
  if (!found.found) {
    return {
      found: false,
      path: '',
      source: '',
      version: '',
      configuredPath,
      installCommand: INSTALL_COMMAND,
      installGuide: INSTALL_GUIDE,
    };
  }
  const proc = await spawnProcess(found.path, ['--version'], {
    timeoutMs: VERSION_TIMEOUT_MS,
    maxOutputBytes: 16384,
    env: buildSpawnEnv(found.path),
  });
  const firstLine = String(proc.stdout || proc.stderr || '').split(/\r?\n/).map(s => s.trim()).find(Boolean) || '';
  return {
    found: true,
    path: found.path,
    source: found.source,
    version: firstLine,
    configuredPath,
    installCommand: INSTALL_COMMAND,
  };
}

function formatCompileError(rawErr, tmpDir, maxChars) {
  const lim = Math.max(200, Number(maxChars) || MAX_COMPILE_ERR_CHARS);
  let text = String(rawErr || '').replace(/\x1b\[[0-9;]*m/g, '').replace(/\r\n/g, '\n');
  if (tmpDir) {
    const slash = tmpDir.replace(/\\/g, '/');
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(escRe(tmpDir) + '[\\\\/]?', 'gi'), '');
    text = text.replace(new RegExp(escRe(slash) + '/?', 'gi'), '');
  }
  const lines = text.trim().split('\n');
  let truncated = false;
  const maxLines = 32;
  let joined = lines.length > maxLines ? (truncated = true, lines.slice(0, maxLines).join('\n')) : lines.join('\n');
  if (joined.length > lim) {
    joined = joined.slice(0, lim).trimEnd();
    truncated = true;
  }
  if (!joined) return 'Biên dịch C++ thất bại (không có thông báo chi tiết từ g++).';
  return truncated ? joined + '\n… (đã cắt gọn thông báo lỗi biên dịch)' : joined;
}

function describeCrash(code, signal, stderr) {
  const errTail = String(stderr || '').trim().slice(0, 1200);
  const unsigned = typeof code === 'number' ? (code >>> 0) : null;
  let base = '';
  if (signal === 'SIGSEGV' || unsigned === 0xC0000005) {
    base = 'Truy cập bộ nhớ không hợp lệ (Segmentation Fault — kiểm tra con trỏ null hoặc vượt chỉ số mảng).';
  } else if (signal === 'SIGFPE' || unsigned === 0xC0000094) {
    base = 'Lỗi phép tính số học (chia cho 0 hoặc tràn số).';
  } else if (unsigned === 0xC00000FD) {
    base = 'Tràn ngăn xếp (Stack Overflow — kiểm tra điều kiện dừng đệ quy).';
  } else if (signal === 'SIGABRT' || unsigned === 0xC0000409) {
    base = 'Chương trình bị dừng đột ngột (Aborted / lỗi bộ nhớ hoặc assertion).';
  } else if (unsigned === 0xC0000135) {
    base = 'Thiếu thư viện DLL của MinGW/WinLibs (mã 0xC0000135). Kiểm tra lại PATH hoặc Đường dẫn g++ trong Cài đặt.';
  } else if (signal) {
    base = 'Chương trình dừng do tín hiệu ' + signal + '.';
  } else {
    base = 'Chương trình C++ thoát với mã lỗi ' + String(code) + '.';
  }
  return errTail ? (base + '\n' + errTail) : base;
}

// Sinh file harness C++17 tự chứa cho một bài DSA + code của người dùng.
function buildCppHarness(problem, userCode) {
  if (!problem || typeof problem !== 'object') {
    throw new Error('Thiếu thông tin bài toán DSA');
  }
  const fnName = String(problem.fn || '').trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(fnName)) {
    throw new Error('Tên hàm C++ không hợp lệ: ' + fnName);
  }
  const cpp = problem.cpp;
  if (!cpp || !Array.isArray(cpp.params) || typeof cpp.return !== 'string') {
    throw new Error('Bài "' + (problem.id || fnName) + '" thiếu cấu hình kiểu C++ (cpp.params / cpp.return)');
  }
  const expectedParamCount = Array.isArray(problem.params) ? problem.params.length : cpp.params.length;
  if (cpp.params.length !== expectedParamCount) {
    throw new Error('Số lượng kiểu tham số C++ không khớp với params của bài "' + (problem.id || fnName) + '"');
  }
  const paramTypes = cpp.params.map(t => {
    const norm = Core.dsaNormalizeCppType(t);
    if (!Core.dsaIsValidCppType(norm)) throw new Error('Kiểu tham số C++ không được hỗ trợ: ' + t);
    return norm;
  });
  const retType = Core.dsaNormalizeCppType(cpp.return);
  if (!Core.dsaIsValidCppType(retType)) {
    throw new Error('Kiểu trả về C++ không được hỗ trợ: ' + cpp.return);
  }

  const argDeclLines = paramTypes.map((tp, i) =>
    '      ' + tp + ' arg' + i + '; _tram::fromJson(args[' + i + '], arg' + i + ');'
  );
  const callArgs = paramTypes.map((_, i) => 'arg' + i).join(', ');
  const cleanUserCode = String(userCode || '').replace(/\r\n/g, '\n');

  return [
    '// Harness C++17 tu dong sinh boi Tram hoc',
    '#include <algorithm>',
    '#include <array>',
    '#include <bitset>',
    '#include <cctype>',
    '#include <chrono>',
    '#include <climits>',
    '#include <cmath>',
    '#include <cstdint>',
    '#include <cstdio>',
    '#include <cstdlib>',
    '#include <cstring>',
    '#include <deque>',
    '#include <exception>',
    '#include <functional>',
    '#include <iomanip>',
    '#include <iostream>',
    '#include <limits>',
    '#include <list>',
    '#include <map>',
    '#include <memory>',
    '#include <numeric>',
    '#include <queue>',
    '#include <set>',
    '#include <sstream>',
    '#include <stack>',
    '#include <stdexcept>',
    '#include <string>',
    '#include <tuple>',
    '#include <unordered_map>',
    '#include <unordered_set>',
    '#include <utility>',
    '#include <vector>',
    'using namespace std;',
    '',
    'struct ListNode {',
    '  int val;',
    '  ListNode* next;',
    '  ListNode() : val(0), next(nullptr) {}',
    '  ListNode(int x) : val(x), next(nullptr) {}',
    '  ListNode(int x, ListNode* n) : val(x), next(n) {}',
    '};',
    '',
    'struct TreeNode {',
    '  int val;',
    '  TreeNode* left;',
    '  TreeNode* right;',
    '  TreeNode() : val(0), left(nullptr), right(nullptr) {}',
    '  TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}',
    '  TreeNode(int x, TreeNode* l, TreeNode* r) : val(x), left(l), right(r) {}',
    '};',
    '',
    'namespace _tram {',
    'static constexpr size_t MAX_STDOUT = ' + String(MAX_STDOUT_PER_TEST) + ';',
    'static constexpr size_t MAX_RESULT_BYTES = ' + String(MAX_OUTPUT_BYTES) + ';',
    'static constexpr size_t MAX_NODES = 10000;',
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
    'struct JVal {',
    '  enum Type { Null, Bool, Int, Double, String, Array, Object } type = Null;',
    '  bool bVal = false;',
    '  long long iVal = 0;',
    '  double dVal = 0.0;',
    '  string sVal;',
    '  vector<JVal> arr;',
    '  vector<pair<string, JVal>> obj;',
    '  const JVal* findKey(const string& k) const {',
    '    for (const auto& kv : obj) if (kv.first == k) return &kv.second;',
    '    return nullptr;',
    '  }',
    '};',
    '',
    'class JParser {',
    '  const string& s;',
    '  size_t p = 0;',
    '  void skipWs() {',
    '    while (p < s.size() && (s[p] == \' \' || s[p] == \'\\t\' || s[p] == \'\\r\' || s[p] == \'\\n\')) p++;',
    '  }',
    '  static void appendUtf8(string& out, uint32_t cp) {',
    '    if (cp <= 0x7F) { out.push_back(static_cast<char>(cp)); }',
    '    else if (cp <= 0x7FF) {',
    '      out.push_back(static_cast<char>(0xC0 | (cp >> 6)));',
    '      out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));',
    '    } else if (cp <= 0xFFFF) {',
    '      out.push_back(static_cast<char>(0xE0 | (cp >> 12)));',
    '      out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));',
    '      out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));',
    '    } else {',
    '      out.push_back(static_cast<char>(0xF0 | (cp >> 18)));',
    '      out.push_back(static_cast<char>(0x80 | ((cp >> 12) & 0x3F)));',
    '      out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));',
    '      out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));',
    '    }',
    '  }',
    '  uint32_t parseHex4() {',
    '    if (p + 4 > s.size()) throw runtime_error("JSON escape \\\\u khong hop le");',
    '    uint32_t v = 0;',
    '    for (int i = 0; i < 4; ++i) {',
    '      char c = s[p++];',
    '      v <<= 4;',
    '      if (c >= \'0\' && c <= \'9\') v |= static_cast<uint32_t>(c - \'0\');',
    '      else if (c >= \'a\' && c <= \'f\') v |= static_cast<uint32_t>(c - \'a\' + 10);',
    '      else if (c >= \'A\' && c <= \'F\') v |= static_cast<uint32_t>(c - \'A\' + 10);',
    '      else throw runtime_error("JSON hex khong hop le");',
    '    }',
    '    return v;',
    '  }',
    '  string parseString() {',
    '    if (p >= s.size() || s[p] != \'"\') throw runtime_error("JSON ky vong chuoi");',
    '    p++;',
    '    string out;',
    '    while (p < s.size()) {',
    '      char c = s[p++];',
    '      if (c == \'"\') return out;',
    '      if (c == \'\\\\\') {',
    '        if (p >= s.size()) throw runtime_error("JSON escape bi cat");',
    '        char e = s[p++];',
    '        switch (e) {',
    '          case \'"\': out.push_back(\'"\'); break;',
    '          case \'\\\\\': out.push_back(\'\\\\\'); break;',
    '          case \'/\': out.push_back(\'/\'); break;',
    '          case \'b\': out.push_back(\'\\b\'); break;',
    '          case \'f\': out.push_back(\'\\f\'); break;',
    '          case \'n\': out.push_back(\'\\n\'); break;',
    '          case \'r\': out.push_back(\'\\r\'); break;',
    '          case \'t\': out.push_back(\'\\t\'); break;',
    '          case \'u\': {',
    '            uint32_t cp = parseHex4();',
    '            if (cp >= 0xD800 && cp <= 0xDBFF && p + 6 <= s.size() && s[p] == \'\\\\\' && s[p + 1] == \'u\') {',
    '              p += 2;',
    '              uint32_t lo = parseHex4();',
    '              if (lo >= 0xDC00 && lo <= 0xDFFF) cp = 0x10000 + (((cp - 0xD800) << 10) | (lo - 0xDC00));',
    '            }',
    '            appendUtf8(out, cp);',
    '            break;',
    '          }',
    '          default: throw runtime_error("JSON escape khong hop le");',
    '        }',
    '      } else {',
    '        out.push_back(c);',
    '      }',
    '    }',
    '    throw runtime_error("JSON chuoi khong dong ngoac");',
    '  }',
    '  JVal parseNumber() {',
    '    size_t start = p;',
    '    bool isFlt = false;',
    '    if (p < s.size() && s[p] == \'-\') p++;',
    '    if (p >= s.size() || !isdigit(static_cast<unsigned char>(s[p]))) throw runtime_error("JSON so khong hop le");',
    '    while (p < s.size() && isdigit(static_cast<unsigned char>(s[p]))) p++;',
    '    if (p < s.size() && s[p] == \'.\') {',
    '      isFlt = true; p++;',
    '      while (p < s.size() && isdigit(static_cast<unsigned char>(s[p]))) p++;',
    '    }',
    '    if (p < s.size() && (s[p] == \'e\' || s[p] == \'E\')) {',
    '      isFlt = true; p++;',
    '      if (p < s.size() && (s[p] == \'+\' || s[p] == \'-\')) p++;',
    '      while (p < s.size() && isdigit(static_cast<unsigned char>(s[p]))) p++;',
    '    }',
    '    string tok = s.substr(start, p - start);',
    '    JVal v;',
    '    if (!isFlt) {',
    '      try { v.type = JVal::Int; v.iVal = stoll(tok); v.dVal = static_cast<double>(v.iVal); return v; }',
    '      catch (...) {}',
    '    }',
    '    v.type = JVal::Double;',
    '    v.dVal = stod(tok);',
    '    v.iVal = static_cast<long long>(v.dVal);',
    '    return v;',
    '  }',
    '  JVal parseValue(int depth) {',
    '    if (depth > 64) throw runtime_error("JSON long nhau qua sau");',
    '    skipWs();',
    '    if (p >= s.size()) throw runtime_error("JSON ket thuc dot ngot");',
    '    char c = s[p];',
    '    if (c == \'n\') {',
    '      if (s.compare(p, 4, "null") != 0) throw runtime_error("JSON token null khong hop le");',
    '      p += 4; JVal v; v.type = JVal::Null; return v;',
    '    }',
    '    if (c == \'t\') {',
    '      if (s.compare(p, 4, "true") != 0) throw runtime_error("JSON token true khong hop le");',
    '      p += 4; JVal v; v.type = JVal::Bool; v.bVal = true; return v;',
    '    }',
    '    if (c == \'f\') {',
    '      if (s.compare(p, 5, "false") != 0) throw runtime_error("JSON token false khong hop le");',
    '      p += 5; JVal v; v.type = JVal::Bool; v.bVal = false; return v;',
    '    }',
    '    if (c == \'"\') { JVal v; v.type = JVal::String; v.sVal = parseString(); return v; }',
    '    if (c == \'[\') {',
    '      p++; JVal v; v.type = JVal::Array;',
    '      skipWs();',
    '      if (p < s.size() && s[p] == \']\') { p++; return v; }',
    '      while (true) {',
    '        v.arr.push_back(parseValue(depth + 1));',
    '        skipWs();',
    '        if (p < s.size() && s[p] == \',\') { p++; continue; }',
    '        if (p < s.size() && s[p] == \']\') { p++; break; }',
    '        throw runtime_error("JSON mang thieu dau phay hoac ]");',
    '      }',
    '      return v;',
    '    }',
    '    if (c == \'{\') {',
    '      p++; JVal v; v.type = JVal::Object;',
    '      skipWs();',
    '      if (p < s.size() && s[p] == \'}\') { p++; return v; }',
    '      while (true) {',
    '        skipWs();',
    '        string key = parseString();',
    '        skipWs();',
    '        if (p >= s.size() || s[p] != \':\') throw runtime_error("JSON object thieu dau :");',
    '        p++;',
    '        JVal val = parseValue(depth + 1);',
    '        v.obj.push_back({move(key), move(val)});',
    '        skipWs();',
    '        if (p < s.size() && s[p] == \',\') { p++; continue; }',
    '        if (p < s.size() && s[p] == \'}\') { p++; break; }',
    '        throw runtime_error("JSON object thieu dau phay hoac }");',
    '      }',
    '      return v;',
    '    }',
    '    if (c == \'-\' || isdigit(static_cast<unsigned char>(c))) return parseNumber();',
    '    throw runtime_error("JSON ky tu khong hop le");',
    '  }',
    'public:',
    '  explicit JParser(const string& str) : s(str) {',
    '    if (s.size() >= 3 && static_cast<unsigned char>(s[0]) == 0xEF && static_cast<unsigned char>(s[1]) == 0xBB && static_cast<unsigned char>(s[2]) == 0xBF) p = 3;',
    '  }',
    '  JVal parse() { JVal r = parseValue(0); skipWs(); return r; }',
    '};',
    '',
    'static JVal parseJson(const string& str) { return JParser(str).parse(); }',
    '',
    'static void fromJson(const JVal& j, int& out) {',
    '  if (j.type == JVal::Int) { out = static_cast<int>(j.iVal); return; }',
    '  if (j.type == JVal::Double) { out = static_cast<int>(j.dVal); return; }',
    '  throw runtime_error("Du lieu test khong phai kieu int");',
    '}',
    'static void fromJson(const JVal& j, long long& out) {',
    '  if (j.type == JVal::Int) { out = j.iVal; return; }',
    '  if (j.type == JVal::Double) { out = static_cast<long long>(j.dVal); return; }',
    '  throw runtime_error("Du lieu test khong phai kieu long long");',
    '}',
    'static void fromJson(const JVal& j, double& out) {',
    '  if (j.type == JVal::Double) { out = j.dVal; return; }',
    '  if (j.type == JVal::Int) { out = static_cast<double>(j.iVal); return; }',
    '  throw runtime_error("Du lieu test khong phai kieu double");',
    '}',
    'static void fromJson(const JVal& j, bool& out) {',
    '  if (j.type == JVal::Bool) { out = j.bVal; return; }',
    '  throw runtime_error("Du lieu test khong phai kieu bool");',
    '}',
    'static void fromJson(const JVal& j, char& out) {',
    '  if (j.type == JVal::String && !j.sVal.empty()) { out = j.sVal[0]; return; }',
    '  if (j.type == JVal::Int) { out = static_cast<char>(j.iVal); return; }',
    '  throw runtime_error("Du lieu test khong phai kieu char");',
    '}',
    'static void fromJson(const JVal& j, string& out) {',
    '  if (j.type == JVal::String) { out = j.sVal; return; }',
    '  throw runtime_error("Du lieu test khong phai kieu string");',
    '}',
    'static ListNode* arrayToList(const JVal& j) {',
    '  if (j.type == JVal::Null) return nullptr;',
    '  if (j.type != JVal::Array) throw runtime_error("Du lieu ListNode phai la mang");',
    '  ListNode dummy(0);',
    '  ListNode* cur = &dummy;',
    '  for (const auto& elem : j.arr) {',
    '    int v = 0; fromJson(elem, v);',
    '    cur->next = new ListNode(v);',
    '    cur = cur->next;',
    '  }',
    '  return dummy.next;',
    '}',
    'static void fromJson(const JVal& j, ListNode*& out) { out = arrayToList(j); }',
    'static TreeNode* arrayToTree(const JVal& j) {',
    '  if (j.type == JVal::Null) return nullptr;',
    '  if (j.type != JVal::Array) throw runtime_error("Du lieu TreeNode phai la mang");',
    '  if (j.arr.empty() || j.arr[0].type == JVal::Null) return nullptr;',
    '  int rv = 0; fromJson(j.arr[0], rv);',
    '  TreeNode* root = new TreeNode(rv);',
    '  queue<TreeNode*> q;',
    '  q.push(root);',
    '  size_t i = 1, n = j.arr.size();',
    '  while (!q.empty() && i < n) {',
    '    TreeNode* node = q.front(); q.pop();',
    '    if (i < n && j.arr[i].type != JVal::Null) {',
    '      int lv = 0; fromJson(j.arr[i], lv);',
    '      node->left = new TreeNode(lv);',
    '      q.push(node->left);',
    '    }',
    '    i++;',
    '    if (i < n && j.arr[i].type != JVal::Null) {',
    '      int rval = 0; fromJson(j.arr[i], rval);',
    '      node->right = new TreeNode(rval);',
    '      q.push(node->right);',
    '    }',
    '    i++;',
    '  }',
    '  return root;',
    '}',
    'static void fromJson(const JVal& j, TreeNode*& out) { out = arrayToTree(j); }',
    'template <typename T>',
    'static void fromJson(const JVal& j, vector<T>& out) {',
    '  if (j.type != JVal::Array) throw runtime_error("Du lieu test khong phai mang");',
    '  out.clear();',
    '  out.reserve(j.arr.size());',
    '  for (const auto& elem : j.arr) {',
    '    T item{};',
    '    fromJson(elem, item);',
    '    out.push_back(move(item));',
    '  }',
    '}',
    '',
    'static void writeJsonStr(ostringstream& os, const string& s) {',
    '  os << \'"\';',
    '  for (unsigned char c : s) {',
    '    switch (c) {',
    '      case \'"\': os << "\\\\\\""; break;',
    '      case \'\\\\\': os << "\\\\\\\\"; break;',
    '      case \'\\b\': os << "\\\\b"; break;',
    '      case \'\\f\': os << "\\\\f"; break;',
    '      case \'\\n\': os << "\\\\n"; break;',
    '      case \'\\r\': os << "\\\\r"; break;',
    '      case \'\\t\': os << "\\\\t"; break;',
    '      default:',
    '        if (c < 0x20) {',
    '          static const char hex[] = "0123456789abcdef";',
    '          os << "\\\\u00" << hex[(c >> 4) & 0xF] << hex[c & 0xF];',
    '        } else {',
    '          os << static_cast<char>(c);',
    '        }',
    '    }',
    '  }',
    '  os << \'"\';',
    '}',
    '',
    'static void toJson(ostringstream& os, int v) { os << v; }',
    'static void toJson(ostringstream& os, long long v) { os << v; }',
    'static void toJson(ostringstream& os, double v) {',
    '  if (!isfinite(v)) throw runtime_error("Gia tri so thuc tra ve khong hop le (NaN/Infinity)");',
    '  if (v == 0.0) v = 0.0;',
    '  os << setprecision(15) << v;',
    '}',
    'static void toJson(ostringstream& os, bool v) { os << (v ? "true" : "false"); }',
    'static void toJson(ostringstream& os, char v) { string s(1, v); writeJsonStr(os, s); }',
    'static void toJson(ostringstream& os, const string& v) { writeJsonStr(os, v); }',
    'static void listToJson(ostringstream& os, ListNode* head) {',
    '  os << \'[\';',
    '  unordered_set<const ListNode*> seen;',
    '  ListNode* cur = head;',
    '  size_t cnt = 0;',
    '  while (cur != nullptr) {',
    '    if (seen.count(cur)) throw runtime_error("Phat hien chu trinh trong danh sach lien ket tra ve");',
    '    if (cnt >= MAX_NODES) throw runtime_error("Danh sach lien ket tra ve qua dai");',
    '    seen.insert(cur);',
    '    if (cnt > 0) os << \',\';',
    '    os << cur->val;',
    '    cnt++;',
    '    cur = cur->next;',
    '  }',
    '  os << \']\';',
    '}',
    'static void toJson(ostringstream& os, ListNode* head) { listToJson(os, head); }',
    'static void treeToJson(ostringstream& os, TreeNode* root) {',
    '  if (root == nullptr) { os << "[]"; return; }',
    '  vector<pair<bool, int>> out;',
    '  unordered_set<const TreeNode*> seen;',
    '  queue<TreeNode*> q;',
    '  q.push(root);',
    '  size_t cnt = 0;',
    '  while (!q.empty()) {',
    '    TreeNode* node = q.front(); q.pop();',
    '    if (node == nullptr) { out.push_back({false, 0}); continue; }',
    '    if (seen.count(node)) throw runtime_error("Phat hien chu trinh trong cay tra ve");',
    '    cnt++;',
    '    if (cnt > MAX_NODES) throw runtime_error("Cay tra ve qua lon");',
    '    seen.insert(node);',
    '    out.push_back({true, node->val});',
    '    q.push(node->left);',
    '    q.push(node->right);',
    '  }',
    '  while (!out.empty() && !out.back().first) out.pop_back();',
    '  os << \'[\';',
    '  for (size_t i = 0; i < out.size(); ++i) {',
    '    if (i > 0) os << \',\';',
    '    if (out[i].first) os << out[i].second;',
    '    else os << "null";',
    '  }',
    '  os << \']\';',
    '}',
    'static void toJson(ostringstream& os, TreeNode* root) { treeToJson(os, root); }',
    'static void toJson(ostringstream& os, const vector<bool>& v) {',
    '  os << \'[\';',
    '  for (size_t i = 0; i < v.size(); ++i) {',
    '    if (i > 0) os << \',\';',
    '    os << (v[i] ? "true" : "false");',
    '  }',
    '  os << \']\';',
    '}',
    'template <typename T>',
    'static void toJson(ostringstream& os, const vector<T>& v) {',
    '  os << \'[\';',
    '  for (size_t i = 0; i < v.size(); ++i) {',
    '    if (i > 0) os << \',\';',
    '    toJson(os, v[i]);',
    '  }',
    '  os << \']\';',
    '}',
    '',
    'static string fmtMs(double ms) {',
    '  ostringstream s;',
    '  s << fixed << setprecision(2) << ms;',
    '  return s.str();',
    '}',
    '} // namespace _tram',
    '',
    '#line 1 "solution.cpp"',
    cleanUserCode,
    '',
    '#line 1 "harness_main.cpp"',
    'int main() {',
    '  ios::sync_with_stdio(false);',
    '  cin.tie(nullptr);',
    '  auto tAllStart = chrono::steady_clock::now();',
    '  string input((istreambuf_iterator<char>(cin)), istreambuf_iterator<char>());',
    '  _tram::JVal root;',
    '  try {',
    '    root = _tram::parseJson(input);',
    '    if (root.type != _tram::JVal::Array) throw runtime_error("Du lieu dau vao phai la mang JSON");',
    '  } catch (const exception& e) {',
    '    ostringstream errOut;',
    '    errOut << "{\\"error\\":";',
    '    _tram::writeJsonStr(errOut, string("Loi doc test JSON: ") + e.what());',
    '    errOut << ",\\"totalMs\\":0,\\"results\\":[]}\\n";',
    '    cout << errOut.str();',
    '    return 0;',
    '  }',
    '',
    '  ostringstream resArr;',
    '  resArr << \'[\';',
    '  for (size_t idx = 0; idx < root.arr.size(); ++idx) {',
    '    if (idx > 0) resArr << \',\';',
    '    const _tram::JVal& tc = root.arr[idx];',
    '    const _tram::JVal* argsNode = &tc;',
    '    if (tc.type == _tram::JVal::Object) {',
    '      const _tram::JVal* found = tc.findKey("args");',
    '      if (found) argsNode = found;',
    '    }',
    '    _tram::CappedBuf cap(_tram::MAX_STDOUT);',
    '    streambuf* origBuf = cout.rdbuf(&cap);',
    '    auto t0 = chrono::steady_clock::now();',
    '    bool okRun = false;',
    '    string actualJson;',
    '    string errMsg;',
    '    try {',
    '      if (argsNode->type != _tram::JVal::Array || argsNode->arr.size() != ' + String(paramTypes.length) + ') {',
    '        throw runtime_error("Sai so luong tham so trong test");',
    '      }',
    '      const auto& args = argsNode->arr;',
    ...argDeclLines,
    '      Solution sol;',
    '      ' + retType + ' ret = sol.' + fnName + '(' + callArgs + ');',
    '      ostringstream vos;',
    '      _tram::toJson(vos, ret);',
    '      actualJson = vos.str();',
    '      okRun = true;',
    '    } catch (const exception& e) {',
    '      errMsg = string("Exception: ") + e.what();',
    '    } catch (...) {',
    '      errMsg = "Loi ngoai le C++ khong xac dinh";',
    '    }',
    '    auto t1 = chrono::steady_clock::now();',
    '    cout.rdbuf(origBuf);',
    '    double ms = chrono::duration<double, milli>(t1 - t0).count();',
    '    resArr << "{\\"index\\":" << idx << ",\\"ok_run\\":" << (okRun ? "true" : "false");',
    '    if (okRun) {',
    '      resArr << ",\\"actual\\":" << actualJson;',
    '    } else {',
    '      resArr << ",\\"error\\":";',
    '      _tram::writeJsonStr(resArr, errMsg);',
    '    }',
    '    resArr << ",\\"ms\\":" << _tram::fmtMs(ms) << ",\\"stdout\\":";',
    '    _tram::writeJsonStr(resArr, cap.data);',
    '    resArr << \'}\';',
    '  }',
    '  resArr << \']\';',
    '  auto tAllEnd = chrono::steady_clock::now();',
    '  double totalMs = chrono::duration<double, milli>(tAllEnd - tAllStart).count();',
    '  string payload = "{\\"totalMs\\":" + _tram::fmtMs(totalMs) + ",\\"results\\":" + resArr.str() + "}\\n";',
    '  if (payload.size() > _tram::MAX_RESULT_BYTES) {',
    '    cout << "{\\"error\\":\\"Ket qua tra ve vuot gioi han kich thuoc cho phep\\",\\"totalMs\\":" << _tram::fmtMs(totalMs) << ",\\"results\\":[]}\\n";',
    '  } else {',
    '    cout << payload;',
    '  }',
    '  return 0;',
    '}',
    '',
  ].join('\n');
}

async function runCppDsa(opts) {
  const o = opts || {};
  const problem = o.problem;
  const code = typeof o.code === 'string' ? o.code : '';
  const mode = o.mode === 'sample' ? 'sample' : 'submit';
  const compileTimeoutMs = Math.max(1000, Math.min(60000, Number(o.compileTimeoutMs) || COMPILE_TIMEOUT_MS));
  const runTimeoutMs = Math.max(200, Math.min(15000, Number(o.runTimeoutMs) || RUN_TIMEOUT_MS));
  const maxOutputBytes = Math.max(4096, Math.min(1024 * 1024, Number(o.maxOutputBytes) || MAX_OUTPUT_BYTES));

  if (!problem || !problem.id || !problem.fn) {
    return { error: 'Thiếu thông tin bài toán DSA' };
  }
  const tests = Dsa.selectTests(problem, mode);
  if (!problem.cpp || !Array.isArray(problem.cpp.params) || !problem.cpp.return) {
    return Object.assign(
      Core.dsaEvaluateRun({ compileError: true, error: 'Bài toán này chưa có thông tin kiểu C++.', totalMs: 0, results: [] }, tests, problem),
      { mode, lang: 'cpp' }
    );
  }
  if (!code.trim()) {
    return Object.assign(
      Core.dsaEvaluateRun({ compileError: true, error: 'Chưa có code C++ để biên dịch và chạy.', totalMs: 0, results: [] }, tests, problem),
      { mode, lang: 'cpp' }
    );
  }
  if (code.length > MAX_CODE_CHARS) {
    return Object.assign(
      Core.dsaEvaluateRun({ compileError: true, error: 'Code quá dài (tối đa ' + MAX_CODE_CHARS + ' ký tự).', totalMs: 0, results: [] }, tests, problem),
      { mode, lang: 'cpp' }
    );
  }

  const gpp = findGpp(o.gppPath, o.gppSearchOpts);
  if (!gpp.found) {
    return Object.assign(
      Core.dsaEvaluateRun({ compileError: true, error: INSTALL_GUIDE, totalMs: 0, results: [] }, tests, problem),
      {
        mode,
        lang: 'cpp',
        compilerMissing: true,
        installCommand: INSTALL_COMMAND,
        installGuide: INSTALL_GUIDE,
      }
    );
  }

  let harnessSrc;
  try {
    harnessSrc = buildCppHarness(problem, code);
  } catch (e) {
    return Object.assign(
      Core.dsaEvaluateRun({ compileError: true, error: e.message, totalMs: 0, results: [] }, tests, problem),
      { mode, lang: 'cpp' }
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-dsa-cpp-'));
  const srcPath = path.join(tmpDir, 'main.cpp');
  const exePath = path.join(tmpDir, process.platform === 'win32' ? 'solution.exe' : 'solution');
  const env = buildSpawnEnv(gpp.path);

  try {
    fs.writeFileSync(srcPath, harnessSrc, 'utf8');

    // 1. Biên dịch MỘT lần bằng g++ -std=c++17 -O2 (timeout 20 giây)
    const tComp0 = Date.now();
    const comp = await spawnProcess(gpp.path, ['-std=c++17', '-O2', '-o', exePath, srcPath], {
      cwd: tmpDir,
      env,
      timeoutMs: compileTimeoutMs,
      maxOutputBytes: MAX_COMPILE_OUTPUT_BYTES,
      killOnStderrOverflow: false,
    });
    const compileMs = Date.now() - tComp0;

    if (comp.enoent || comp.spawnError) {
      return Object.assign(
        Core.dsaEvaluateRun({
          compileError: true,
          error: 'Không khởi chạy được g++ (' + gpp.path + '): ' + (comp.spawnError || 'ENOENT'),
          totalMs: compileMs,
          results: [],
        }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }
    if (comp.timedOut) {
      return Object.assign(
        Core.dsaEvaluateRun({
          compileError: true,
          error: 'Quá thời gian biên dịch ' + Math.round(compileTimeoutMs / 1000) + ' giây.',
          totalMs: compileMs,
          results: [],
        }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }
    if (comp.code !== 0 || !fs.existsSync(exePath)) {
      const cleaned = formatCompileError(comp.stderr || comp.stdout, tmpDir);
      return Object.assign(
        Core.dsaEvaluateRun({
          compileError: true,
          error: cleaned,
          totalMs: compileMs,
          results: [],
        }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }

    // 2. Chạy MỘT lần cho toàn bộ test qua stdin (timeout 5 giây, giới hạn độ dài output)
    const stdinPayload = JSON.stringify(tests.map(tc => tc.args));
    const tRun0 = Date.now();
    const run = await spawnProcess(exePath, [], {
      cwd: tmpDir,
      env,
      stdinText: stdinPayload,
      timeoutMs: runTimeoutMs,
      maxOutputBytes,
      killOnStderrOverflow: true,
    });
    const runMs = Date.now() - tRun0;

    if (run.spawnError) {
      return Object.assign(
        Core.dsaEvaluateRun({ error: 'Không chạy được file thực thi C++: ' + run.spawnError, totalMs: runMs, results: [] }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }
    if (run.timedOut) {
      return Object.assign(
        Core.dsaEvaluateRun({
          timedOut: true,
          totalMs: runMs,
          error: 'Quá thời gian ' + Math.round(runTimeoutMs / 1000) + ' giây (Time Limit Exceeded).',
          results: [],
        }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }
    if (run.outputExceeded) {
      return Object.assign(
        Core.dsaEvaluateRun({
          error: 'Output vượt giới hạn cho phép (' + Math.round(maxOutputBytes / 1024) + ' KB).',
          totalMs: runMs,
          results: [],
        }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }

    let parsed = null;
    const rawOut = String(run.stdout || '').trim();
    if (rawOut) {
      try { parsed = JSON.parse(rawOut); } catch (e) { parsed = null; }
    }
    if (!parsed || typeof parsed !== 'object') {
      const detail = (run.code !== 0 || run.signal)
        ? describeCrash(run.code, run.signal, run.stderr)
        : ('Không đọc được kết quả JSON từ chương trình C++.' + (run.stderr ? '\n' + run.stderr.slice(0, 1000) : ''));
      return Object.assign(
        Core.dsaEvaluateRun({ error: detail, totalMs: runMs, results: [] }, tests, problem),
        { mode, lang: 'cpp', compileMs, compilerPath: gpp.path }
      );
    }

    const evaluated = Core.dsaEvaluateRun(parsed, tests, problem);
    return Object.assign(evaluated, { mode, lang: 'cpp', compileMs, compilerPath: gpp.path });
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) { /* bỏ qua lỗi dọn thư mục tạm */ }
  }
}

module.exports = {
  COMPILE_TIMEOUT_MS,
  RUN_TIMEOUT_MS,
  MAX_CODE_CHARS,
  MAX_OUTPUT_BYTES,
  MAX_COMPILE_ERR_CHARS,
  MAX_STDOUT_PER_TEST,
  INSTALL_COMMAND,
  INSTALL_GUIDE,
  findGpp,
  checkGpp,
  formatCompileError,
  describeCrash,
  buildCppHarness,
  runCppDsa,
};
