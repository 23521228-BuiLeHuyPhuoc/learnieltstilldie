// Chạy: node tests/core.test.js
const assert = require('assert');
const Core = require('../js/core.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; }
}

test('parseNumber chấp nhận dấu phẩy, phần trăm, khoảng trắng', () => {
  assert.strictEqual(Core.parseNumber('0,96'), 0.96);
  assert.strictEqual(Core.parseNumber('96%'), 0.96);
  assert.strictEqual(Core.parseNumber(' 3.5 '), 3.5);
  assert.strictEqual(Core.parseNumber('1 000'), 1000);
  assert.ok(Number.isNaN(Core.parseNumber('')));
  assert.ok(Number.isNaN(Core.parseNumber('abc')));
});

test('gradeObjective: mcq theo chỉ số gốc', () => {
  const q = { type: 'mcq', options: ['a', 'b', 'c', 'd'], answer: 2 };
  assert.strictEqual(Core.gradeObjective(q, 2), true);
  assert.strictEqual(Core.gradeObjective(q, 1), false);
  assert.strictEqual(Core.gradeObjective(q, null), false);
  assert.strictEqual(Core.gradeObjective(q, undefined), false);
});

test('gradeObjective: numeric trong sai số', () => {
  const q = { type: 'numeric', answer: 0.9602, tol: 0.005 };
  assert.strictEqual(Core.gradeObjective(q, '0,96'), true);
  assert.strictEqual(Core.gradeObjective(q, '96%'), true);
  assert.strictEqual(Core.gradeObjective(q, '0.95'), false);
  assert.strictEqual(Core.gradeObjective(q, ''), false);
  const q2 = { type: 'numeric', answer: 65536 };
  assert.strictEqual(Core.gradeObjective(q2, '65536'), true);
  assert.strictEqual(Core.gradeObjective(q2, '65 536'), true);
});

test('shuffle có seed thì ổn định và giữ đủ phần tử', () => {
  const a = Core.shuffle([1, 2, 3, 4, 5, 6], 42);
  const b = Core.shuffle([1, 2, 3, 4, 5, 6], 42);
  assert.deepStrictEqual(a, b);
  assert.deepStrictEqual(a.slice().sort(), [1, 2, 3, 4, 5, 6]);
});

function fakeBank() {
  const bank = [];
  for (const m of ['A', 'B', 'C', 'D'])
    for (let i = 0; i < 15; i++)
      bank.push({ id: m + i, module: m, type: 'mcq', options: ['x', 'y'], answer: 0 });
  const essays = [
    { id: 'E1', type: 'code', points: 10, rubric: [{ c: 'a', p: 10 }] },
    { id: 'E2', type: 'essay', points: 10, rubric: [{ c: 'b', p: 10 }] },
    { id: 'E3', type: 'essay', points: 10, rubric: [{ c: 'c', p: 10 }] },
  ];
  return { bank, essays };
}

test('buildMock: 10 câu/module + 1 code + 1 tự luận', () => {
  const { bank, essays } = fakeBank();
  const mock = Core.buildMock(bank, essays, 7);
  assert.strictEqual(mock.objective.length, 40);
  for (const m of ['A', 'B', 'C', 'D'])
    assert.strictEqual(mock.objective.filter(q => q.module === m).length, 10);
  assert.strictEqual(new Set(mock.objective).size, 40);
  assert.strictEqual(mock.written.length, 2);
  assert.strictEqual(mock.written.filter(e => e.type === 'code').length, 1);
  assert.strictEqual(mock.written.filter(e => e.type === 'essay').length, 1);
});

test('scoreMock: 2đ/câu khách quan, phần viết bị chặn ở points', () => {
  const { bank, essays } = fakeBank();
  const mock = Core.buildMock(bank, essays, 7);
  const answers = {};
  mock.objective.slice(0, 30).forEach(q => { answers[q.id] = 0; });   // 30 đúng
  mock.objective.slice(30, 35).forEach(q => { answers[q.id] = 1; });  // 5 sai, 5 bỏ trống
  const self = {};
  self[mock.written[0].id] = 7;
  self[mock.written[1].id] = 99; // vượt điểm tối đa
  const s = Core.scoreMock(mock, answers, self);
  assert.strictEqual(s.objective, 60);
  assert.strictEqual(s.written, 17);
  assert.strictEqual(s.total, 77);
  assert.strictEqual(s.correct, 30);
  assert.strictEqual(s.blank, 5);
});

test('md: escape HTML, code block, inline code, đậm, danh sách, bảng', () => {
  const html = Core.md('## Tiêu đề\n**đậm** và `x<y`\n- một\n- hai\n```\nprint("<b>")\n```\n| a | b |\n|---|---|\n| 1 | 2 |');
  assert.ok(html.includes('<h2>Tiêu đề</h2>'));
  assert.ok(html.includes('<strong>đậm</strong>'));
  assert.ok(html.includes('<code>x&lt;y</code>'));
  assert.ok(html.includes('<li>một</li>'));
  assert.ok(html.includes('<pre><code>print(&quot;&lt;b&gt;&quot;)</code></pre>'));
  assert.ok(html.includes('<table>'));
  assert.ok(html.includes('<td>2</td>'));
  assert.ok(!html.includes('<b>'));
});


test('md: danh sách số bắt đầu khác 1 giữ đúng số thứ tự', () => {
  const html = Core.md('1. a\n   - con\n2. b\n3. c\n   - con\n4. d');
  assert.ok(html.includes('<ol start="4">'));
});

console.log(`\n${passed} test đạt`);
