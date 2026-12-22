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

// ---------- Bài kỹ năng IELTS (data/ielts/bai-hoc) ----------
const skillOk = () => ({ id: 'bai', skill: 'writing', title: 'T', lead: 'L', level: { cefr: 'C1', band: [7, 7], why: 'x' }, sections: [{ h: 'H', blocks: [{ read: ['Đoạn.'] }, { say: [{ en: 'Hello.' }] }] }], practice: [1, 2, 3, 4, 5, 6].map(i => gap('Câu ' + i + ' ___.', 'x')) });

t('bài kỹ năng: bắt thiếu nhãn, sai kỹ năng, khối nghe có dấu **, cho phép cùng câu hỏi khác đoạn', () => {
  assert.deepStrictEqual(GL.skillLessonProblems(skillOk()), []);
  const bad = (patch, re) => { const p = GL.skillLessonProblems(Object.assign(skillOk(), patch)); assert.ok(p.some(x => re.test(x)), re + ' không có trong: ' + p.join(' / ')); };
  bad({ level: undefined }, /thiếu level/);
  assert.deepStrictEqual(GL.skillLessonProblems(Object.assign(skillOk(), { level: undefined, noLevel: 'chưa có căn cứ' })), []);
  bad({ skill: 'x' }, /skill phải là/);
  bad({ sections: [{ h: 'H', blocks: [{ say: [{ en: '**a**' }] }] }] }, /say phải có en/);
  bad({ go: { label: 'x', href: 'http://a' } }, /go phải là/);
  bad({ go: { label: 'x', href: '#/ielts/speaking/lam?part=1' } }, /nguon=sach/);
  bad({ go: { label: 'x', href: '#/ielts/writing/lam?task=2' } }, /nguon=sach/);
  assert.deepStrictEqual(GL.skillLessonProblems(Object.assign(skillOk(), { go: { label: 'x', href: '#/ielts/speaking/lam?part=1&nguon=sach&de=tiep' } })), []);
  const same = skillOk();
  same.practice = same.practice.map((q, i) => Object.assign({}, q, { q: 'Ý chính là ___', text: 'Đoạn ' + i }));
  assert.deepStrictEqual(GL.skillLessonProblems(same), []);
});

t('mục lục bài kỹ năng giữ thứ tự và báo trùng mã', () => {
  const r = GL.buildSkillIndex([{ file: 'writing.json', lessons: [skillOk(), Object.assign(skillOk(), { id: 'hai' })] }, { file: 'speaking.json', lessons: [Object.assign(skillOk(), { skill: 'speaking' })] }]);
  assert.deepStrictEqual(r.index.lessons.map(l => l.id), ['bai', 'hai', 'bai']);
  assert.ok(r.index.lessons[0].min >= 5 && r.index.lessons[0].level.cefr === 'C1');
  assert.strictEqual(r.problems.length, 1);
});

t('hộp ôn bài kỹ năng: mỗi ngày tính một lần, từ 2/3 lên hộp, dưới 1/3 về hộp 1', () => {
  let r = C.skillLessonRecord({}, 'a', 8, 8, '2026-12-22');
  assert.ok(r.counted && r.entry.box > 1 && r.entry.due > '2026-12-22');
  const box = r.entry.box;
  const again = C.skillLessonRecord(r.ielts, 'a', 0, 8, '2026-12-22');
  assert.strictEqual(again.counted, false);
  assert.strictEqual(again.entry.box, box);
  const low = C.skillLessonRecord(r.ielts, 'a', 1, 8, '2026-12-30');
  assert.strictEqual(low.entry.box, 1);
  assert.strictEqual(low.entry.best, 100);
  assert.strictEqual(C.skillLessonState(null, '2026-12-22'), 'chua');
  assert.strictEqual(C.skillLessonState(r.entry, '2026-12-22'), 'nho');
  assert.strictEqual(C.skillLessonState(r.entry, r.entry.due), 'den-han');
  const due = C.skillLessonReview(r.ielts, [{ id: 'a' }, { id: 'b' }], r.entry.due);
  assert.deepStrictEqual(due.map(x => x.lesson.id), ['a']);
});

t('khối lượng bài học: đếm tổng, đã học, số phút, bỏ mục không có dữ liệu', () => {
  const done = C.skillLessonRecord({}, 'a', 6, 6, '2026-12-22').ielts;
  const st = { ielts: Object.assign({}, done, { readStrategies: { 'r-1': '2026-12-20' } }), grammar: { t1: { n: 1 } } };
  const w = C.lessonWorkload(st, {
    grammar: { lessons: [{ id: 'g1', min: 10 }, { id: 'g2', min: 20 }], topics: { t1: 'g1', t2: 'g2' } },
    skill: { lessons: [{ id: 'a', skill: 'writing', min: 8 }, { id: 'b', skill: 'writing', min: 12 }] },
    strategies: [{ id: 'r-1' }, { id: 'r-2' }],
  });
  assert.deepStrictEqual(w.map(x => [x.id, x.done, x.total, x.minPer]), [['ngu-phap', 1, 2, 15], ['ky-nang-writing', 1, 2, 10], ['chien-thuat', 1, 2, 10]]);
  w.forEach(x => assert.ok(x.label && x.unit && /^#\//.test(x.href)));
  assert.deepStrictEqual(C.lessonWorkload(null, null), []);
});

t('bài kỹ năng thật: đáp án nào ghi trong file cũng được chấm đúng', () => {
  const dir = path.join(__dirname, '..', 'data', 'ielts', 'bai-hoc');
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'muc-luc.json').forEach(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).lessons.forEach(l => l.practice.forEach((q, i) => {
    const at = f + ' ' + l.id + ' câu ' + (i + 1);
    q.answer.forEach(a => assert.ok(C.grammarLessonOk(q, a), at + ': "' + a + '"'));
    (q.options || []).filter(o => !q.answer.includes(o)).forEach(o => assert.ok(!C.grammarLessonOk(q, o), at));
    if (q.type === 'fix') assert.ok(!C.grammarLessonOk(q, q.q), at + ': chép lại câu sai mà vẫn đúng');
  })));
});

console.log(pass + ' test đạt (bài học ngữ pháp).');
