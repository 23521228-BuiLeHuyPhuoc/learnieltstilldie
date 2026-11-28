// node tests/cpp-runner.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const C = require('../js/core.js');
const Dsa = require('../server/dsa.js');
const CppRunner = require('../server/cpp-runner.js');

const ROOT = path.join(__dirname, '..');
const tests = [];
function t(name, fn) { tests.push({ name, fn }); }

t('kiểu C++ trong core.js: chuẩn hóa, validate, starter code và phán quyết Compile Error', () => {
  assert.strictEqual(C.dsaIsValidCppType('int'), true);
  assert.strictEqual(C.dsaIsValidCppType('long long'), true);
  assert.strictEqual(C.dsaIsValidCppType('double'), true);
  assert.strictEqual(C.dsaIsValidCppType('bool'), true);
  assert.strictEqual(C.dsaIsValidCppType('string'), true);
  assert.strictEqual(C.dsaIsValidCppType('vector<int>'), true);
  assert.strictEqual(C.dsaIsValidCppType('vector<string>'), true);
  assert.strictEqual(C.dsaIsValidCppType('vector<vector<int>>'), true);
  assert.strictEqual(C.dsaIsValidCppType('vector<vector<string>>'), true);
  assert.strictEqual(C.dsaIsValidCppType('ListNode*'), true);
  assert.strictEqual(C.dsaIsValidCppType('TreeNode*'), true);
  assert.strictEqual(C.dsaIsValidCppType('int; system("bad")'), false);
  assert.strictEqual(C.dsaIsValidCppType('void'), false);
  assert.strictEqual(C.dsaNormalizeCppType('std::vector< std::string >'), 'vector<string>');

  const mockProb = {
    id: 'demo',
    fn: 'solveDemo',
    params: ['nums', 'k'],
    types: { params: ['raw', 'raw'], return: 'raw' },
    cpp: { params: ['vector<int>', 'long long'], return: 'double' },
  };
  const starter = C.dsaStarterCode(mockProb, 'cpp');
  assert.ok(starter.includes('class Solution'));
  assert.ok(starter.includes('double solveDemo(vector<int>& nums, long long k)'));

  const ce = C.dsaEvaluateRun({ compileError: true, error: 'solution.cpp:3:5: error: expected ;', totalMs: 120, results: [] }, [{ args: [[1], 1], expected: 1 }], mockProb);
  assert.strictEqual(ce.verdict, 'Compile Error');
  assert.strictEqual(ce.passed, 0);
  assert.ok(ce.error.includes('expected ;'));
});

t('findGpp: đúng thứ tự ưu tiên Cài đặt -> PATH -> MSYS2 UCRT64 -> MSYS2 MinGW64 -> WinLibs', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-gpp-find-'));
  try {
    const mkExe = rel => {
      const full = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, 'stub', 'utf8');
      return full;
    };
    const cfgExe = mkExe('custom/g++.exe');
    const pathExe = mkExe('in-path/g++.exe');
    const ucrtExe = mkExe('msys64/ucrt64/bin/g++.exe');
    const mingwExe = mkExe('msys64/mingw64/bin/g++.exe');
    const winLibsExe = mkExe('localapp/Microsoft/WinGet/Packages/BrechtSanders.WinLibs.POSIX.UCRT_8wekyb3d8bbwe/mingw64/bin/g++.exe');

    const baseOpts = {
      platform: 'win32',
      envPath: path.dirname(pathExe),
      msysPaths: [
        { path: ucrtExe, source: 'msys64-ucrt64' },
        { path: mingwExe, source: 'msys64-mingw64' },
      ],
      localAppData: path.join(tmp, 'localapp'),
    };

    // 1. Đường dẫn trong Cài đặt ưu tiên cao nhất
    const r1 = CppRunner.findGpp(cfgExe, baseOpts);
    assert.strictEqual(r1.found, true);
    assert.strictEqual(r1.source, 'settings');
    assert.strictEqual(r1.path, cfgExe);

    // 2. Bỏ trống Cài đặt -> tìm trong PATH
    const r2 = CppRunner.findGpp('', baseOpts);
    assert.strictEqual(r2.found, true);
    assert.strictEqual(r2.source, 'path');
    assert.strictEqual(r2.path, pathExe);

    // 3. Không có trong PATH -> C:\msys64\ucrt64\bin\g++.exe
    const r3 = CppRunner.findGpp('', Object.assign({}, baseOpts, { envPath: path.join(tmp, 'empty-path') }));
    assert.strictEqual(r3.found, true);
    assert.strictEqual(r3.source, 'msys64-ucrt64');
    assert.strictEqual(r3.path, ucrtExe);

    // 4. Không có UCRT64 -> C:\msys64\mingw64\bin\g++.exe
    const r4 = CppRunner.findGpp('', Object.assign({}, baseOpts, {
      envPath: '',
      msysPaths: [
        { path: path.join(tmp, 'missing-ucrt/g++.exe'), source: 'msys64-ucrt64' },
        { path: mingwExe, source: 'msys64-mingw64' },
      ],
    }));
    assert.strictEqual(r4.found, true);
    assert.strictEqual(r4.source, 'msys64-mingw64');
    assert.strictEqual(r4.path, mingwExe);

    // 5. Không có MSYS2 -> WinLibs trong %LOCALAPPDATA%\Microsoft\WinGet\Packages
    const r5 = CppRunner.findGpp('', Object.assign({}, baseOpts, { envPath: '', msysPaths: [] }));
    assert.strictEqual(r5.found, true);
    assert.strictEqual(r5.source, 'winget-winlibs');
    assert.strictEqual(r5.path, winLibsExe);

    // 6. Không tìm thấy ở đâu -> trả hướng dẫn cài winget
    const r6 = CppRunner.findGpp('', { platform: 'win32', envPath: '', msysPaths: [], localAppData: path.join(tmp, 'no-winget') });
    assert.strictEqual(r6.found, false);
    assert.strictEqual(r6.installCommand, 'winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT');
    assert.ok(r6.installGuide.includes('winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('sinh harness C++ cho 3 bài (mảng, chuỗi, cây) chứa đúng chữ ký hàm, parser JSON và ListNode/TreeNode', () => {
  const cat = Dsa.loadDsaProblems(ROOT);
  const arrProb = Dsa.findDsaProblem(cat, 'two-sum');
  const strProb = Dsa.findDsaProblem(cat, 'decode-string');
  const treeProb = Dsa.findDsaProblem(cat, 'invert-binary-tree');
  assert.ok(arrProb && strProb && treeProb);

  // 1. Bài mảng: two-sum
  const hArr = CppRunner.buildCppHarness(arrProb, arrProb.solution_cpp || arrProb.cpp.starter);
  assert.ok(hArr.includes('vector<int> twoSum(vector<int>& nums, int target)'), 'harness mảng thiếu chữ ký twoSum');
  assert.ok(hArr.includes('vector<int> arg0; _tram::fromJson(args[0], arg0);'));
  assert.ok(hArr.includes('int arg1; _tram::fromJson(args[1], arg1);'));
  assert.ok(hArr.includes('vector<int> ret = sol.twoSum(arg0, arg1);'));
  assert.ok(hArr.includes('parseJson') && hArr.includes('try {') && hArr.includes('catch (const exception& e)'));
  assert.ok(hArr.includes('chrono::steady_clock'));

  // 2. Bài chuỗi: decode-string
  const hStr = CppRunner.buildCppHarness(strProb, strProb.solution_cpp || strProb.cpp.starter);
  assert.ok(hStr.includes('string decodeString(string s)'), 'harness chuỗi thiếu chữ ký decodeString');
  assert.ok(hStr.includes('string arg0; _tram::fromJson(args[0], arg0);'));
  assert.ok(hStr.includes('string ret = sol.decodeString(arg0);'));

  // 3. Bài cây: invert-binary-tree
  const hTree = CppRunner.buildCppHarness(treeProb, treeProb.solution_cpp || treeProb.cpp.starter);
  assert.ok(hTree.includes('TreeNode* invertTree(TreeNode* root)'), 'harness cây thiếu chữ ký invertTree');
  assert.ok(hTree.includes('struct ListNode {') && hTree.includes('struct TreeNode {'));
  assert.ok(hTree.includes('arrayToTree') && hTree.includes('treeToJson'));
  assert.ok(hTree.includes('TreeNode* arg0; _tram::fromJson(args[0], arg0);'));
  assert.ok(hTree.includes('TreeNode* ret = sol.invertTree(arg0);'));

  // Kiểm lỗi cấu trúc/bảo mật
  assert.throws(() => CppRunner.buildCppHarness({ id: 'bad', fn: '1bad', params: ['x'], cpp: { params: ['int'], return: 'int' } }, ''));
  assert.throws(() => CppRunner.buildCppHarness({ id: 'bad', fn: 'ok', params: ['x'], cpp: { params: ['int; evil()'], return: 'int' } }, ''));
});

t('formatCompileError cắt gọn lỗi g++ và xóa đường dẫn thư mục tạm', () => {
  const tmpDir = 'C:\\Temp\\tram-dsa-cpp-123';
  const raw = Array.from({ length: 45 }, (_, i) => tmpDir + '\\main.cpp:' + (i + 1) + ': error: sample compile error line ' + i).join('\n');
  const clean = CppRunner.formatCompileError(raw, tmpDir, 800);
  assert.ok(!clean.includes('tram-dsa-cpp-123'));
  assert.ok(clean.includes('đã cắt gọn'));
  assert.ok(clean.length <= 860);
});

t('toàn bộ 40 bài trong data/dsa/problems.json đủ thông tin kiểu C++, starter và có >= 8 bài solution_cpp', () => {
  const cat = Dsa.loadDsaProblems(ROOT);
  let cppSolCount = 0;
  cat.problems.forEach(p => {
    assert.ok(p.cpp && Array.isArray(p.cpp.params) && p.cpp.return && p.cpp.starter, p.id + ' thiếu cấu hình cpp');
    assert.strictEqual(p.cpp.params.length, p.params.length, p.id + ' sai số lượng cpp.params');
    p.cpp.params.forEach(tp => assert.strictEqual(C.dsaIsValidCppType(tp), true, p.id + ' sai kiểu: ' + tp));
    assert.strictEqual(C.dsaIsValidCppType(p.cpp.return), true, p.id + ' sai kiểu return: ' + p.cpp.return);
    assert.ok(p.cpp.starter.includes('class Solution') && p.cpp.starter.includes(p.fn), p.id + ' starter thiếu chữ ký');
    const harness = CppRunner.buildCppHarness(p, p.solution_cpp || p.cpp.starter);
    assert.ok(harness.includes('sol.' + p.fn + '('), p.id + ' harness thiếu lời gọi hàm');
    if (typeof p.solution_cpp === 'string' && p.solution_cpp.trim()) cppSolCount++;
  });
  assert.ok(cppSolCount >= 8, 'cần ít nhất 8 bài có solution_cpp, hiện có: ' + cppSolCount);
});

t('runCppDsa khi không tìm thấy g++ trả về compilerMissing + hướng dẫn cài winget', async () => {
  const cat = Dsa.loadDsaProblems(ROOT);
  const twoSum = Dsa.findDsaProblem(cat, 'two-sum');
  const res = await CppRunner.runCppDsa({
    problem: twoSum,
    code: twoSum.solution_cpp,
    mode: 'sample',
    gppPath: '',
    gppSearchOpts: { platform: 'win32', envPath: '', msysPaths: [], localAppData: path.join(os.tmpdir(), 'definitely-not-here-tram') },
  });
  assert.strictEqual(res.compilerMissing, true);
  assert.strictEqual(res.verdict, 'Compile Error');
  assert.strictEqual(res.installCommand, 'winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT');
  assert.ok(res.error.includes('winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT'));
});

t('biên dịch & chạy thật C++ cho 3 bài (mảng, chuỗi, cây) + CE/WA/RE/TLE khi máy có g++', async () => {
  const gpp = CppRunner.findGpp();
  if (!gpp.found) {
    console.log('  [bỏ qua chạy thật C++] Không tìm thấy g++ trên máy — cài bằng: ' + CppRunner.INSTALL_COMMAND);
    return;
  }

  const cat = Dsa.loadDsaProblems(ROOT);
  const arrProb = Dsa.findDsaProblem(cat, 'two-sum');
  const strProb = Dsa.findDsaProblem(cat, 'decode-string');
  const treeProb = Dsa.findDsaProblem(cat, 'invert-binary-tree');

  // 1. Bài mảng Accepted (kèm cout debug)
  const arrCodeWithLog = arrProb.solution_cpp.replace('unordered_map', 'cout << "dbg=" << target << endl;\n    unordered_map');
  const rArr = await CppRunner.runCppDsa({ problem: arrProb, code: arrCodeWithLog, mode: 'submit', gppPath: gpp.path });
  assert.strictEqual(rArr.verdict, 'Accepted', rArr.error || JSON.stringify(rArr.results[0]));
  assert.strictEqual(rArr.passed, arrProb.tests.length);
  assert.ok(rArr.results[0].stdout.includes('dbg=9'));

  // 2. Bài chuỗi Accepted
  const rStr = await CppRunner.runCppDsa({ problem: strProb, code: strProb.solution_cpp, mode: 'submit', gppPath: gpp.path });
  assert.strictEqual(rStr.verdict, 'Accepted', rStr.error || JSON.stringify(rStr.results[0]));
  assert.strictEqual(rStr.passed, strProb.tests.length);

  // 3. Bài cây Accepted
  const rTree = await CppRunner.runCppDsa({ problem: treeProb, code: treeProb.solution_cpp, mode: 'submit', gppPath: gpp.path });
  assert.strictEqual(rTree.verdict, 'Accepted', rTree.error || JSON.stringify(rTree.results[0]));
  assert.strictEqual(rTree.passed, treeProb.tests.length);

  // 4. Compile Error
  const rCe = await CppRunner.runCppDsa({
    problem: arrProb,
    code: 'class Solution { public: vector<int> twoSum(vector<int>& nums, int target) { return undefined_var } };',
    mode: 'sample',
    gppPath: gpp.path,
  });
  assert.strictEqual(rCe.verdict, 'Compile Error');
  assert.ok(rCe.error.length > 0);

  // 5. Wrong Answer
  const rWa = await CppRunner.runCppDsa({
    problem: arrProb,
    code: 'class Solution { public: vector<int> twoSum(vector<int>& nums, int target) { return {0, 0}; } };',
    mode: 'sample',
    gppPath: gpp.path,
  });
  assert.strictEqual(rWa.verdict, 'Wrong Answer');
  assert.strictEqual(rWa.passed, 0);

  // 6. Runtime Error (C++ exception)
  const rRe = await CppRunner.runCppDsa({
    problem: arrProb,
    code: 'class Solution { public: vector<int> twoSum(vector<int>& nums, int target) { throw runtime_error("boom"); } };',
    mode: 'sample',
    gppPath: gpp.path,
  });
  assert.strictEqual(rRe.verdict, 'Runtime Error');
  assert.ok(rRe.results[0].error.includes('boom'));

  // 7. Time Limit
  const rTle = await CppRunner.runCppDsa({
    problem: arrProb,
    code: 'class Solution { public: vector<int> twoSum(vector<int>& nums, int target) { while (true) {} return {}; } };',
    mode: 'sample',
    runTimeoutMs: 600,
    gppPath: gpp.path,
  });
  assert.strictEqual(rTle.verdict, 'Time Limit');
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
  console.log(pass + '/' + tests.length + ' test cpp-runner đạt');
})();
