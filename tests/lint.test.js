/* Kiểm lỗi khi đang gõ: JS (vm), Python (ast), C++ (g++ -fsyntax-only, bỏ qua nếu máy chưa có g++). */
'use strict';
const assert = require('assert');
const Lint = require('../server/lint.js');
const Cpp = require('../server/cpp-runner.js');

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}

(async () => {
  await t('JS: code đúng không có lỗi; thiếu ngoặc báo đúng dòng', async () => {
    const ok = await Lint.lintCode({ lang: 'js', code: 'function twoSum(nums, target) {\n  return [0, 1];\n}' });
    assert.strictEqual(ok.ok, true);
    assert.strictEqual(ok.diagnostics.length, 0);
    const bad = await Lint.lintCode({ lang: 'js', code: 'function f(a) {\n  const x = a +;\n  return x;\n}' });
    assert.strictEqual(bad.diagnostics.length, 1);
    assert.strictEqual(bad.diagnostics[0].line, 2);
    assert.strictEqual(bad.diagnostics[0].severity, 'error');
  });

  await t('Python: thụt lề sai báo đúng dòng, có gợi ý tiếng Việt', async () => {
    const r = await Lint.lintCode({ lang: 'python', code: 'def two_sum(nums, target):\n    seen = {}\n      return []\n' });
    if (!r.ok) { console.log('  (bỏ qua: ' + r.error + ')'); return; }
    assert.strictEqual(r.diagnostics.length, 1);
    assert.strictEqual(r.diagnostics[0].line, 3);
    assert.ok(r.diagnostics[0].hint.includes('Thụt lề'));
    const ok = await Lint.lintCode({ lang: 'python', code: 'def f(x):\n    return x * 2\n' });
    assert.strictEqual(ok.diagnostics.length, 0);
  });

  await t('C++: thiếu dấu ; và gõ sai tên báo đúng dòng của code người dùng', async () => {
    const gpp = Cpp.findGpp('');
    const gppPath = gpp && (gpp.path || gpp.gppPath || (typeof gpp === 'string' ? gpp : ''));
    if (!gppPath) { console.log('  (bỏ qua: máy chưa có g++)'); return; }
    const code = [
      'class Solution {',
      'public:',
      '  vector<int> twoSum(vector<int>& nums, int target) {',
      '    unordered_map<int,int> m',
      '    for (int i = 0; i < (int)nums.size(); i++) {',
      '      if (m.count(target - nums[i])) return {m[target - nums[i]], i};',
      '      m[nums[i]] = i;',
      '    }',
      '    retun {};',
      '  }',
      '};',
    ].join('\n');
    const r = await Lint.lintCode({ lang: 'cpp', code }, { gppPath });
    assert.strictEqual(r.ok, true, r.error);
    const errs = r.diagnostics.filter(d => d.severity === 'error');
    assert.ok(errs.some(d => d.line === 5 && /dấu ;/.test(d.hint)), JSON.stringify(errs));
    assert.ok(errs.some(d => d.line === 9 && /retun/.test(d.message)));
    const good = await Lint.lintCode({ lang: 'cpp', code: 'class Solution {\npublic:\n  int f(ListNode* h) { return h ? h->val : 0; }\n};' }, { gppPath });
    assert.strictEqual(good.diagnostics.filter(d => d.severity === 'error').length, 0, JSON.stringify(good.diagnostics));
  });

  await t('Đọc thông báo g++ và bỏ dòng thuộc phần đầu', async () => {
    const d = Lint.parseGccDiagnostics("<stdin>:3:2: error: boom\n<stdin>:40:5: warning: careful\n<stdin>:41:1: note: x", 38);
    assert.strictEqual(d.length, 1);
    assert.strictEqual(d[0].line, 2);
    assert.strictEqual(d[0].severity, 'warning');
  });

  console.log(fail ? `${pass} đạt, ${fail} lỗi` : `${pass} test kiểm lỗi đạt`);
  process.exitCode = fail ? 1 : 0;
})();
