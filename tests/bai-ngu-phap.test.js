// node tests/bai-ngu-phap.test.js
// 22/12: bài học ngữ pháp tự soạn: chấm bài, kiểm định dạng, mục lục
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const GL = require('../server/grammar-lessons.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const gap = (q, ...answer) => ({ type: 'gap', q, answer, why: 'x' });
const fix = (q, ...answer) => ({ type: 'fix', q, answer, why: 'x' });

t('gap: hoa thường, dấu câu, dạng rút gọn đều được', () => {
  const q = gap('They ___ (not go) there.', "don't go");
  ['do not go', "Don't go", 'don’t go.', "They don't go there."].forEach(u => assert.ok(C.grammarLessonOk(q, u), u));
  ['not go', 'doesn’t go', '', '   '].forEach(u => assert.ok(!C.grammarLessonOk(q, u), u));
});

t('nhãn độ khó: sai khoảng, thiếu căn cứ hoặc A2 kèm band đều báo lỗi', () => {
  const ok = [undefined, null, { cefr: 'B2', why: 'EGP' }, { cefr: 'C1', band: [7, 7], why: 'x' }, { cefr: 'A2', why: 'EGP' }];
  ok.forEach(lv => assert.deepStrictEqual(GL.levelProblems(lv), [], JSON.stringify(lv)));
  ['B2', { cefr: 'B2' }, { cefr: 'B2', why: ' ' }, { cefr: 'B2', band: [7, 8], why: 'x' }, { cefr: 'A2', band: [3, 4], why: 'x' }, { cefr: 'D1', why: 'x' }]
    .forEach(lv => assert.ok(GL.levelProblems(lv).length, JSON.stringify(lv)));
});

t('mục lục mang theo nhãn độ khó, bài chưa có nhãn thì không thêm khóa', () => {
  const r = GL.buildIndex([{ file: 'a.json', lessons: [{ id: 'x', title: 'X', topics: ['t1'], practice: [], level: { cefr: 'B1', why: 'EGP' } }, { id: 'y', title: 'Y', topics: ['t2'], practice: [] }] }]);
  assert.strictEqual(r.index.lessons[0].level.cefr, 'B1');
  assert.ok(!('level' in r.index.lessons[1]));
});

t("gap: 's là is hoặc has, 'd là had hoặc would", () => {
  assert.ok(C.grammarLessonOk(gap('x ___', 'she has gone'), "she's gone"));
  assert.ok(C.grammarLessonOk(gap('x ___', 'she is going'), "she's going"));
  assert.ok(C.grammarLessonOk(gap('x ___', 'he had left'), "he'd left"));
  assert.ok(C.grammarLessonOk(gap('x ___', "he'd leave"), 'he would leave'));
  assert.ok(!C.grammarLessonOk(gap('x ___', 'its'), "it's"));
});

t('gap: gõ dạng rút gọn dính với chữ đứng trước chỗ trống', () => {
  const q = gap('I ___ (carry) that for you.', 'will carry');
  ["'ll carry", '’ll carry', "I'll carry", 'I’ll carry that for you.', 'will carry', 'I will carry'].forEach(u => assert.ok(C.grammarLessonOk(q, u), u));
  ["'d carry", "I'm carry", 'carry', 'I carry', "'ll carried", "you'll carry"].forEach(u => assert.ok(!C.grammarLessonOk(q, u), u));
  const s = gap('It ___ (snow) now.', 'is snowing');
  ["'s snowing", "It's snowing", 'it is snowing now'].forEach(u => assert.ok(C.grammarLessonOk(s, u), u));
  ["'s snow", "it's", 'snowing', "'re snowing"].forEach(u => assert.ok(!C.grammarLessonOk(s, u), u));
  assert.ok(C.grammarLessonOk(gap('Prices ___ (rise) if you had waited.', 'would have risen'), "would've risen"));
  assert.ok(C.grammarLessonOk(gap('It ___ (rain).', 'will rain'), "it'll rain"));
});

t('gap: phần dẫn tiếng Việt và lời gốc không phải gõ lại', () => {
  const a = gap('Lùi thì: “I am hungry.” → He said that he ___ hungry.', 'was');
  assert.ok(C.grammarLessonOk(a, 'He said that he was hungry.'));
  assert.ok(!C.grammarLessonOk(a, 'He said that he is hungry.'));
  const b = gap('Dùng đảo ngữ: “___ you need time, tell us.”', 'Should');
  assert.ok(C.grammarLessonOk(b, 'Should you need time, tell us.'));
  assert.ok(!C.grammarLessonOk(b, 'If you need time, tell us.'));
});

t('fix: phải khác câu sai, chỉ khác dấu câu thì so cả dấu câu', () => {
  const q = fix('Cars are useful, however, they pollute.', 'Cars are useful; however, they pollute.', 'Cars are useful, but they pollute.');
  assert.ok(C.grammarPunctMatters(q));
  assert.ok(!C.grammarLessonOk(q, q.q));
  assert.ok(C.grammarLessonOk(q, 'cars are useful; however, they pollute'));
  assert.ok(C.grammarLessonOk(q, 'Cars are useful but they pollute.'));
  const q2 = fix('He go home.', 'He goes home.');
  assert.ok(!C.grammarPunctMatters(q2));
  assert.ok(C.grammarLessonOk(q2, 'he goes home'));
});

t('mcq: phải chọn đúng một phương án y hệt', () => {
  const q = { type: 'mcq', q: 'She ___ late.', options: ['is', 'are'], answer: ['is'], why: 'x' };
  assert.ok(C.grammarLessonOk(q, 'is'));
  assert.ok(!C.grammarLessonOk(q, 'are') && !C.grammarLessonOk(q, ''));
});

t('chấm cả bài: đếm đúng, đếm câu trống, ra kết quả hộp và ghi được vào lịch sử', () => {
  const lesson = { practice: [gap('A ___ (go).', 'goes'), fix('He go.', 'He goes.'), { type: 'mcq', q: 'x ___', options: ['a', 'b'], answer: ['b'], why: 'vì b' }] };
  const g = C.grammarLessonGrade(lesson, ['goes', 'He goes', '']);
  assert.strictEqual(g.ok, 2);
  assert.strictEqual(g.blank, 1);
  assert.strictEqual(g.result.outcome, 'up');
  assert.strictEqual(C.grammarLessonGrade(lesson, []).result.outcome, 'down');
  const rec = C.grammarBuildSessionRecord({ id: 't', title: 'T' }, g.log, { day: '2026-12-22', ok: g.ok, total: 3, passed: true, outcome: 'up', prevBox: 1, nextBox: 2 });
  assert.deepStrictEqual(rec.items.map(x => x.answerText), ['goes', 'He goes.', 'b']);
  assert.deepStrictEqual(rec.items.map(x => x.ok), [true, true, false]);
});

t('kiểm định dạng bắt được lỗi hay gặp', () => {
  const ids = new Set(['a']);
  const ok = { id: 'bai', topics: ['a'], title: 'T', lead: 'L', sections: [{ h: 'H', blocks: [{ p: 'x **đậm**' }] }], practice: [1, 2, 3, 4, 5, 6].map(i => gap('Câu ' + i + ' ___.', 'x')) };
  assert.deepStrictEqual(GL.lessonProblems(ok, ids), []);
  const bad = (patch, re) => { const p = GL.lessonProblems(Object.assign({}, ok, patch), ids); assert.ok(p.some(x => re.test(x)), re + ' không có trong: ' + p.join(' / ')); };
  bad({ topics: ['b'] }, /không có chủ điểm/);
  bad({ lead: 'x <b>y</b>' }, /HTML/);
  bad({ lead: 'x **y' }, /bị lẻ/);
  bad({ sections: [{ h: 'H', blocks: [{ table: { head: ['a', 'b'], rows: [['1']] } }] }] }, /số cột/);
  bad({ practice: ok.practice.slice(0, 5) }, /ít nhất 6/);
  bad({ practice: ok.practice.slice(0, 5).concat(gap('Bỏ **that** ___.', 'x')) }, /không dùng \*\*/);
  bad({ practice: ok.practice.slice(0, 5).concat(fix('He goes.', 'he goes')) }, /trùng câu sai/);
  bad({ practice: ok.practice.slice(0, 5).concat({ type: 'mcq', q: 'x ___', options: ['a', 'b'], answer: ['c'], why: 'x' }) }, /chép y một option/);
});

t('mục lục: một chủ điểm chỉ thuộc một bài', () => {
  const r = GL.buildIndex([{ file: 'x.json', lessons: [{ id: 'm', title: 'M', topics: ['a'], practice: [1] }, { id: 'n', title: 'N', topics: ['a'], practice: [] }] }]);
  assert.strictEqual(r.index.topics.a, 'm');
  assert.strictEqual(r.problems.length, 1);
});

t('bài thật: đáp án nào ghi trong file cũng được chấm đúng, câu sai để nguyên thì không', () => {
  const dir = path.join(__dirname, '..', 'data', 'grammar', 'bai-hoc');
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'muc-luc.json').forEach(f => {
    JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).lessons.forEach(l => l.practice.forEach((q, i) => {
      q.answer.forEach(a => assert.ok(C.grammarLessonOk(q, a), f + ' ' + l.id + ' câu ' + (i + 1) + ': "' + a + '"'));
      (q.options || []).filter(o => !q.answer.includes(o)).forEach(o => assert.ok(!C.grammarLessonOk(q, o), f + ' ' + l.id + ' câu ' + (i + 1)));
      if (q.type === 'fix') assert.ok(!C.grammarLessonOk(q, q.q), f + ' ' + l.id + ' câu ' + (i + 1) + ': chép lại câu sai mà vẫn đúng');
    }));
  });
});

console.log(pass + ' test đạt (bài học ngữ pháp).');
