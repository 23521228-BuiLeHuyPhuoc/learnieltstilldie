/* Kiểm tra bộ đề DSA (data/dsa/problems.json): validate cấu trúc (kể cả kiểu C++),
   chạy solution_js qua toàn bộ test, và chạy solution_cpp qua toàn bộ test khi máy có g++.
   Chạy: node scripts/check-dsa.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Core = require('../js/core.js');
const CppRunner = require('../server/cpp-runner.js');

const ROOT = path.join(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'dsa', 'problems.json');

function runJsSolution(problem) {
  const fnName = String(problem.fn || '').trim();
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(fnName)) {
    throw new Error('Tên hàm không hợp lệ: ' + fnName);
  }
  const sandbox = {
    ListNode: Core.ListNode,
    TreeNode: Core.TreeNode,
    arrayToList: Core.arrayToList,
    listToArray: Core.listToArray,
    arrayToTree: Core.arrayToTree,
    treeToArray: Core.treeToArray,
    console: { log() {}, warn() {}, error() {}, info() {} },
  };
  const ctx = vm.createContext(sandbox);
  const wrap = '"use strict";\n' + String(problem.solution_js || '') + '\n;globalThis.__solutionFn = (typeof ' + fnName + ' === "function") ? ' + fnName + ' : null;';
  vm.runInContext(wrap, ctx, { timeout: 2000 });
  const fn = ctx.__solutionFn;
  if (typeof fn !== 'function') {
    throw new Error('solution_js không định nghĩa hàm ' + fnName);
  }

  const rawResults = [];
  for (let i = 0; i < problem.tests.length; i++) {
    const tc = problem.tests[i];
    const t0 = Date.now();
    try {
      ctx.__args = Core.dsaPrepArgs(tc.args, problem);
      const rawOut = vm.runInContext('__solutionFn.apply(null, __args)', ctx, { timeout: 2000 });
      const actual = Core.dsaConvertOutput(rawOut, problem);
      rawResults.push({ index: i, ok_run: true, actual, ms: Date.now() - t0, stdout: '' });
    } catch (e) {
      rawResults.push({ index: i, ok_run: false, error: e && e.message ? e.message : String(e), ms: Date.now() - t0, stdout: '' });
    }
  }
  return Core.dsaEvaluateRun({ results: rawResults }, problem.tests, problem);
}

async function runCppSolution(problem, gppPath) {
  return CppRunner.runCppDsa({
    problem,
    code: String(problem.solution_cpp || ''),
    mode: 'submit',
    gppPath: gppPath || '',
  });
}

async function main() {
  const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const problems = Array.isArray(raw && raw.problems) ? raw.problems : [];
  if (!problems.length) {
    console.error('✗ Không tìm thấy bài nào trong data/dsa/problems.json');
    process.exit(1);
  }

  const validTagIds = new Set(Core.DSA_TAGS.map(t => t.id));
  const coveredTags = new Set();
  const seenIds = new Set();
  let totalProblems = 0;
  let passedProblems = 0;
  let totalTests = 0;
  let passedTests = 0;
  const cppSolProblems = [];
  const errors = [];

  for (const p of problems) {
    totalProblems++;
    const prefix = '[' + (p && p.id ? p.id : '#' + totalProblems) + ']';
    const schemaErrs = [];
    if (!p || typeof p !== 'object') schemaErrs.push('Không phải object');
    else {
      if (!p.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id)) schemaErrs.push('id không hợp lệ');
      else if (seenIds.has(p.id)) schemaErrs.push('id bị trùng');
      else seenIds.add(p.id);
      if (!p.title || typeof p.title !== 'string') schemaErrs.push('thiếu title');
      if (p.difficulty !== 'easy' && p.difficulty !== 'medium') schemaErrs.push('difficulty phải là easy hoặc medium');
      if (!Array.isArray(p.tags) || !p.tags.length) schemaErrs.push('thiếu tags');
      else p.tags.forEach(t => { if (!validTagIds.has(t)) schemaErrs.push('tag lạ: ' + t); else coveredTags.add(t); });
      if (!p.statement || typeof p.statement !== 'string') schemaErrs.push('thiếu statement');
      if (!p.fn || !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(p.fn)) schemaErrs.push('fn không hợp lệ');
      if (!Array.isArray(p.params) || !p.params.length) schemaErrs.push('thiếu params');
      if (!Array.isArray(p.examples) || p.examples.length < 2) schemaErrs.push('cần ít nhất 2 examples');
      if (!Array.isArray(p.constraints) || !p.constraints.length) schemaErrs.push('thiếu constraints');
      if (!Array.isArray(p.hints) || p.hints.length !== 3 || !p.hints.every(h => typeof h === 'string' && h.trim())) schemaErrs.push('cần đúng 3 hints');
      if (!Array.isArray(p.tests) || p.tests.length < 10 || p.tests.length > 15) schemaErrs.push('cần 10–15 tests (hiện có ' + (Array.isArray(p.tests) ? p.tests.length : 0) + ')');
      else {
        const sampleN = p.tests.filter(tc => tc && tc.sample).length;
        if (sampleN < 2) schemaErrs.push('cần ít nhất 2 sample tests');
        p.tests.forEach((tc, ti) => {
          if (!tc || !Array.isArray(tc.args) || tc.args.length !== p.params.length) {
            schemaErrs.push('test #' + (ti + 1) + ' sai số lượng args');
          }
        });
      }
      if (!p.solution_js || typeof p.solution_js !== 'string') schemaErrs.push('thiếu solution_js');

      // Kiểm cấu hình C++ (Đợt G)
      if (!p.cpp || typeof p.cpp !== 'object') {
        schemaErrs.push('thiếu cấu hình cpp');
      } else {
        if (!Array.isArray(p.cpp.params) || p.cpp.params.length !== (Array.isArray(p.params) ? p.params.length : -1)) {
          schemaErrs.push('cpp.params không khớp số lượng params');
        } else {
          p.cpp.params.forEach((tp, pi) => {
            if (!Core.dsaIsValidCppType(tp)) schemaErrs.push('cpp.params[' + pi + '] không hợp lệ: ' + tp);
          });
        }
        if (typeof p.cpp.return !== 'string' || !Core.dsaIsValidCppType(p.cpp.return)) {
          schemaErrs.push('cpp.return không hợp lệ: ' + p.cpp.return);
        }
        if (typeof p.cpp.starter !== 'string' || !p.cpp.starter.includes('class Solution') || !p.cpp.starter.includes(p.fn)) {
          schemaErrs.push('cpp.starter thiếu class Solution hoặc chữ ký ' + p.fn);
        }
        if (p.solution_cpp !== undefined) {
          if (typeof p.solution_cpp !== 'string' || !p.solution_cpp.includes('class Solution') || !p.solution_cpp.includes(p.fn)) {
            schemaErrs.push('solution_cpp không hợp lệ');
          } else {
            cppSolProblems.push(p);
          }
        }
        if (!schemaErrs.length) {
          try {
            CppRunner.buildCppHarness(p, p.solution_cpp || p.cpp.starter);
          } catch (he) {
            schemaErrs.push('sinh harness C++ lỗi: ' + he.message);
          }
        }
      }
    }

    if (schemaErrs.length) {
      errors.push(prefix + ' Lỗi cấu trúc: ' + schemaErrs.join('; '));
      continue;
    }

    totalTests += p.tests.length;
    try {
      const res = runJsSolution(p);
      passedTests += res.passed;
      if (res.verdict === 'Accepted' && res.passed === res.total) {
        passedProblems++;
      } else {
        const firstFail = res.results.find(r => !r.passed);
        const detail = firstFail
          ? 'test #' + (firstFail.index + 1) + ' input=' + Core.dsaFormatValue(firstFail.input) +
            ' expected=' + Core.dsaFormatValue(firstFail.expected) +
            ' actual=' + (firstFail.error ? 'ERROR: ' + firstFail.error : Core.dsaFormatValue(firstFail.actual))
          : (res.error || res.verdict);
        errors.push(prefix + ' [JS] ' + res.verdict + ' (' + res.passed + '/' + res.total + ') — ' + detail);
      }
    } catch (e) {
      errors.push(prefix + ' Lỗi chạy solution_js: ' + e.message);
    }
  }

  const missingTags = Core.DSA_TAGS.map(t => t.id).filter(t => !coveredTags.has(t));
  if (missingTags.length) {
    errors.push('Thiếu tag theo spec: ' + missingTags.join(', '));
  }
  if (cppSolProblems.length < 8) {
    errors.push('Cần ít nhất 8 bài có solution_cpp (hiện có ' + cppSolProblems.length + ')');
  }

  // Kiểm chạy thật C++ khi máy có g++
  const gpp = CppRunner.findGpp();
  let cppPassedProblems = 0;
  let cppPassedTests = 0;
  let cppTotalTests = 0;
  if (gpp.found) {
    for (const p of cppSolProblems) {
      const prefix = '[' + p.id + ']';
      cppTotalTests += p.tests.length;
      try {
        const res = await runCppSolution(p, gpp.path);
        cppPassedTests += res.passed;
        if (res.verdict === 'Accepted' && res.passed === res.total) {
          cppPassedProblems++;
        } else {
          const firstFail = (res.results || []).find(r => !r.passed);
          const detail = firstFail
            ? 'test #' + (firstFail.index + 1) + ' input=' + Core.dsaFormatValue(firstFail.input) +
              ' expected=' + Core.dsaFormatValue(firstFail.expected) +
              ' actual=' + (firstFail.error ? 'ERROR: ' + firstFail.error : Core.dsaFormatValue(firstFail.actual))
            : (res.error || res.verdict);
          errors.push(prefix + ' [C++] ' + res.verdict + ' (' + res.passed + '/' + res.total + ') — ' + detail);
        }
      } catch (e) {
        errors.push(prefix + ' Lỗi chạy solution_cpp: ' + e.message);
      }
    }
  }

  if (errors.length) {
    errors.forEach(msg => console.error('✗', msg));
    console.error(`Kết quả JS: ${passedProblems}/${totalProblems} bài đạt (${passedTests}/${totalTests} test).`);
    if (gpp.found) {
      console.error(`Kết quả C++: ${cppPassedProblems}/${cppSolProblems.length} bài đạt (${cppPassedTests}/${cppTotalTests} test).`);
    }
    process.exit(1);
  }

  console.log(`✓ DSA check JS đạt 100%: ${passedProblems}/${totalProblems} bài, ${passedTests}/${totalTests} test, đủ ${coveredTags.size}/${Core.DSA_TAGS.length} tag, đủ cấu hình C++ cho ${totalProblems}/${totalProblems} bài.`);
  if (gpp.found) {
    console.log(`✓ DSA check C++ đạt 100% (${gpp.path}): ${cppPassedProblems}/${cppSolProblems.length} bài, ${cppPassedTests}/${cppTotalTests} test.`);
  } else {
    console.log(`ℹ Bỏ qua bước biên dịch & chạy C++ cho ${cppSolProblems.length} bài có solution_cpp vì chưa tìm thấy g++ trên máy (cài bằng: ${CppRunner.INSTALL_COMMAND}).`);
  }
}

if (require.main === module) {
  main().catch(e => {
    console.error('✗ Lỗi check-dsa:', e && e.message ? e.message : e);
    process.exit(1);
  });
}
module.exports = { runJsSolution, runCppSolution };
