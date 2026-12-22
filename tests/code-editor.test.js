/* Bộ soạn code: lớp tô màu phải giữ nguyên từng ký tự của code (nếu lệch, chữ tô màu sẽ không trùng chữ gõ). */
'use strict';
const assert = require('assert');
const CE = require('../js/code-editor.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}
const plain = html => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const SAMPLES = {
  cpp: '#include <vector>\n// tìm cặp\nclass Solution {\npublic:\n  vector<int> twoSum(vector<int>& a, int t) {\n    unordered_map<int,int> m; /* map */\n    for (int i = 0; i < (int)a.size(); i++) { if (m.count(t - a[i])) return {m[t-a[i]], i}; m[a[i]] = i; }\n    string s = "a\\"b"; char c = \'x\';\n    return {};\n  }\n};',
  js: 'function twoSum(nums, target) {\n  const m = new Map(); // ghi nhớ\n  const s = `x ${nums.length}`;\n  for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); }\n  return 0.5 / 2;\n}',
  python: '@staticmethod\ndef two_sum(nums, target):\n    """Tìm cặp."""\n    seen = {}  # dict\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\n',
  kotlin: '@JvmStatic\nfun describe(u: User?): String = u?.let { "${it.name} (${it.age ?: "?"})" } ?: "Khách"\n/* nhiều\n dòng */\nval xs = listOf(1, 2, 0x1F, 3.5e2)\nval raw = """a\n"b"\n"""\n',
};

t('tô màu giữ nguyên từng ký tự với cả 4 ngôn ngữ, kể cả khi có gạch lỗi', () => {
  Object.keys(SAMPLES).forEach(lang => {
    const code = SAMPLES[lang];
    assert.strictEqual(plain(CE.highlightHtml(code, lang, [])), code + '\n', lang);
    const diags = [{ line: 2, col: 3, severity: 'error' }, { line: 5, col: 1, severity: 'warning' }, { line: 99, col: 1, severity: 'error' }];
    assert.strictEqual(plain(CE.highlightHtml(code, lang, diags)), code + '\n', lang + ' (có lỗi)');
  });
});

t('nhận đúng từ khóa, kiểu, chuỗi, chú thích, số', () => {
  const toks = CE.tokenize('int x = 42; // hi\nreturn "s";', 'cpp');
  const kinds = toks.filter(([k]) => k !== 'txt').map(([k, s]) => k + ':' + s);
  assert.deepStrictEqual(kinds, ['kw:int', 'num:42', 'com:// hi', 'kw:return', 'str:"s"']);
  const py = CE.tokenize('def f(x):  # c\n    return None', 'python').filter(([k]) => k !== 'txt').map(([k, s]) => k + ':' + s);
  assert.deepStrictEqual(py, ['kw:def', 'fn:f', 'txt:x'.replace('txt:x', 'txt:x')].filter(s => !s.startsWith('txt')).concat(['com:# c', 'kw:return', 'kw:None']));
});

t('gạch đỏ đúng từ ở vị trí lỗi', () => {
  const code = 'int main() {\n    retun 0;\n}';
  const html = CE.highlightHtml(code, 'cpp', [{ line: 2, col: 5, severity: 'error' }]);
  assert.ok(/<span class="ce-err">(<span class="ce-[a-z]+">)?retun/.test(html), html);
});

t('chuỗi chưa đóng không nuốt cả phần code còn lại', () => {
  const code = 'string s = "abc;\nint x = 1;';
  const toks = CE.tokenize(code, 'cpp');
  assert.ok(toks.some(([k, s]) => k === 'kw' && s === 'int'));
});

t('hỗ trợ ts/tsx/jsx và fallback an toàn cho tên ngôn ngữ lạ (không crash tokenize)', () => {
  const tsCode = 'interface User { id: string; }\ntype R = Partial<User>;\nconst s = `hi`;';
  assert.strictEqual(plain(CE.highlightHtml(tsCode, 'ts', [])), tsCode + '\n');
  assert.strictEqual(plain(CE.highlightHtml(tsCode, 'tsx', [])), tsCode + '\n');
  assert.strictEqual(plain(CE.highlightHtml(tsCode, 'jsx', [])), tsCode + '\n');
  assert.strictEqual(plain(CE.highlightHtml(tsCode, 'unknown-lang', [])), tsCode + '\n');
  const toks = CE.tokenize(tsCode, 'tsx');
  assert.ok(toks.some(([k, s]) => k === 'kw' && s === 'interface'));
  assert.ok(toks.some(([k, s]) => k === 'ty' && s === 'Partial'));
  assert.ok(toks.some(([k, s]) => k === 'str' && s === '`hi`'));
});

console.log(fail ? `${pass} đạt, ${fail} lỗi` : `${pass} test bộ soạn code đạt`);
process.exitCode = fail ? 1 : 0;
