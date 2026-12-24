/* Hai tab cùng mở (khu IELTS và khu Sự nghiệp): C.mergeData3 gộp ba bản; kế hoạch ngày không tự soạn lại mỗi lần mở trang. */
'use strict';
const assert = require('assert');
const C = require('../js/core.js');
let n = 0, failed = 0;
const t = (name, f) => { n++; try { f(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + (e && e.stack || e)); } };
const copy = x => JSON.parse(JSON.stringify(x));
const k = '2026-12-22';

const base = {
  v: 1, xp: 100, streak: { count: 3, last: '2026-12-21' },
  days: { [k]: { planV: 9, sig: 'a', xp: 10, full: false, quests: [
    { id: 'review', kind: 'vocab', target: 20, progress: 5, label: 'Ôn 20 từ' },
    { id: 'job-dsa', kind: 'dsa', target: 1, progress: 0, label: 'DSA' },
  ] } },
  dsa: { a: { solved: true } },
  thesis: [{ t: 1, min: 50 }],
  ielts: { writing: [{ id: 'w1', answer: 'x' }], wDraft: { answer: 'mở bài' }, fix: {} },
};

t('hai tab làm hai việc khác nhau: gộp đủ cả hai, XP và tiến độ cộng dồn', () => {
  const mine = copy(base), theirs = copy(base);
  mine.ielts.wDraft.answer = 'mở bài, thân bài';
  mine.xp += 30; mine.days[k].xp += 30; mine.days[k].quests[0].progress += 4;
  theirs.dsa.b = { solved: true }; theirs.thesis.push({ t: 2, min: 25 });
  theirs.xp += 40; theirs.days[k].xp += 40; theirs.days[k].quests[1].progress = 1; theirs.days[k].quests[1].done = true;
  theirs.days[k].quests[0].progress += 6;
  const m = C.mergeData3(base, mine, theirs);
  assert.ok(m.ok);
  assert.strictEqual(m.data.xp, 170);
  assert.strictEqual(m.data.days[k].xp, 80);
  assert.strictEqual(m.data.days[k].quests[0].progress, 15);
  assert.ok(!m.data.days[k].quests[0].done);
  assert.strictEqual(m.data.days[k].quests[1].done, true);
  assert.strictEqual(m.data.ielts.wDraft.answer, 'mở bài, thân bài');
  assert.deepStrictEqual(Object.keys(m.data.dsa), ['a', 'b']);
  assert.strictEqual(m.data.thesis.length, 2);
  assert.deepStrictEqual(m.remoteKeys.sort(), ['days', 'dsa', 'thesis', 'xp']);
  assert.strictEqual(m.data.ielts, mine.ielts, 'phần bên kia không đụng thì giữ nguyên tham chiếu cho trang đang mở');
});

t('danh sách có id: hai bên cùng thêm thì giữ cả hai, bên kia xóa thì xóa, thứ tự mới trước vẫn giữ', () => {
  const b = { list: [{ id: 1, v: 1 }, { id: 2, v: 1 }] };
  const mine = { list: [{ id: 'm' }, { id: 1, v: 1 }, { id: 2, v: 2 }] };
  const theirs = { list: [{ id: 't' }, { id: 2, v: 1 }] };
  const m = C.mergeData3(b, mine, theirs);
  assert.ok(m.ok);
  assert.deepStrictEqual(m.data.list, [{ id: 't' }, { id: 'm' }, { id: 2, v: 2 }]);
  const v = C.mergeData3([{ id: 'a', box: 1 }, { id: 'b', box: 1 }], [{ id: 'a', box: 2 }, { id: 'b', box: 1 }], [{ id: 'a', box: 1 }, { id: 'b', box: 3 }, { id: 'c', box: 1 }]);
  assert.deepStrictEqual(v.data, [{ id: 'a', box: 2 }, { id: 'b', box: 3 }, { id: 'c', box: 1 }], 'sổ từ: mỗi tab ôn từ khác nhau');
});

t('hai tab sửa khác nhau đúng một chỗ: không đoán, báo chỗ vướng', () => {
  const mine = copy(base), theirs = copy(base);
  mine.ielts.wDraft.answer = 'bản A'; theirs.ielts.wDraft.answer = 'bản B';
  const m = C.mergeData3(base, mine, theirs);
  assert.strictEqual(m.ok, false);
  assert.strictEqual(m.at, 'ielts/wDraft/answer');
  assert.strictEqual(C.mergeData3([{ id: 'a', box: 1 }], [{ id: 'a', box: 2 }], [{ id: 'a', box: 3 }]).ok, false);
});

t('một bên nộp xong (xóa nháp), bên kia không đụng nháp: nháp vẫn mất; tiến độ không vượt chỉ tiêu', () => {
  const mine = copy(base), theirs = copy(base);
  mine.ielts.wDraft = null; mine.ielts.writing.push({ id: 'w2', answer: 'y' });
  mine.days[k].quests[0].progress = 18; theirs.days[k].quests[0].progress = 19;
  const m = C.mergeData3(base, mine, theirs);
  assert.ok(m.ok);
  assert.strictEqual(m.data.ielts.wDraft, null);
  assert.strictEqual(m.data.ielts.writing.length, 2);
  assert.strictEqual(m.data.days[k].quests[0].progress, 20);
  assert.strictEqual(m.data.days[k].quests[0].done, true);
});

t('mục mà bản trên server chưa có không bị xóa khỏi tab này', () => {
  const m = C.mergeData3({ a: 1, moi: {} }, { a: 1, moi: {} }, { a: 2 });
  assert.deepStrictEqual(m.data, { a: 2, moi: {} });
});

// ----- Kế hoạch ngày -----
const vocab = (due, done) => Array.from({ length: due }, (_, i) => ({ id: 'v' + i, word: 'w' + i, meaning: 'm', box: 2, n: 1, due: i < done ? '2026-12-25' : k }));
const set = { ieltsDate: '2027-12-31', thesisDate: '2026-12-31', dailyNewWords: 10, vocabMinutes: 60, enabledTracks: C.DEFAULT_ENABLED_TRACKS };
const ctx = (done, ielts) => ({ vocab: vocab(120, done), state: { ielts: ielts || {}, thesis: [], attempts: [] }, settings: set, today: k, grammarTopics: [], roadmap: { tracks: [] } });

t('trùng dấu thì không soạn lại, dù ngày đó không có bước đề sách, bài viết hay bài nói', () => {
  const sig = C.dayPlanSig(set, '');
  const day = { planV: C.PLAN_V, sig, quests: [{ id: 'review', kind: 'vocab', target: 5, progress: 0 }] };
  assert.strictEqual(C.dayPlanStale(day, sig), false);
  assert.strictEqual(C.dayPlanStale(Object.assign({}, day, { sig: undefined }), sig), true, 'kế hoạch soạn trước bản sửa này: soạn lại một lần');
  assert.strictEqual(C.dayPlanStale(Object.assign({}, day, { preplanned: true }), sig), true);
  assert.strictEqual(C.dayPlanStale(Object.assign({}, day, { planV: C.PLAN_V - 1 }), sig), true);
  const off = Object.assign({}, set, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { kotlin: false }) });
  assert.notStrictEqual(C.dayPlanSig(off, ''), sig, 'tắt một mục thì dấu đổi');
  assert.notStrictEqual(C.dayPlanSig(set, 'pv'), sig);
});

t('ôn được nửa số từ rồi kế hoạch được soạn lại: chỉ tiêu giữ nguyên, chưa báo xong', () => {
  let day = { planV: C.PLAN_V, sig: 's', full: false, quests: C.dailyPlan(k, ctx(0)) };
  const target = day.quests.find(q => q.id === 'review').target;
  assert.strictEqual(target, 120);
  day = C.applyEvent(day, 'vocab', 60).day;
  const up = C.upgradeDayPlan(day, C.dailyPlan(k, ctx(60)));
  const q = up.quests.find(x => x.id === 'review');
  assert.strictEqual(q.target, 120);
  assert.strictEqual(q.progress, 60);
  assert.ok(!q.done);
  assert.strictEqual(q.label, 'Ôn 120 từ đến hạn');
  assert.deepStrictEqual(C.upgradeDayPlan(up, C.dailyPlan(k, ctx(60))), up, 'soạn lại lần nữa không đổi gì');
  // Đổi số phút từ vựng trong Cài đặt: phần đã làm cộng phần còn lại theo cài đặt mới
  const cut = C.dailyPlan(k, Object.assign(ctx(60), { settings: Object.assign({}, set, { vocabMinutes: 5 }) }));
  const q2 = C.upgradeDayPlan(up, cut, { vocab: true }).quests.find(x => x.id === 'review');
  assert.strictEqual(q2.target, 60 + cut.find(x => x.id === 'review').target);
  assert.strictEqual(q2.label, 'Ôn ' + q2.target + ' từ đến hạn');
});

t('bước đã xong không bị mở lại khi chỉ tiêu mới cao hơn', () => {
  const day = { planV: C.PLAN_V, sig: 's', full: false, quests: [{ id: 'new', kind: 'vocab_new', target: 8, progress: 8, done: true, label: 'Học 8 từ mới' }] };
  const up = C.upgradeDayPlan(day, [{ id: 'new', kind: 'vocab_new', target: 12, progress: 0, label: 'Học 12 từ mới' }]);
  assert.strictEqual(up.quests[0].done, true);
  assert.strictEqual(up.quests[0].target, 8);
});

t('bước Sửa điểm yếu: xong một việc rồi soạn lại thì vẫn là hai việc đó, nút Đi mở việc chưa xong', () => {
  const day = { planV: C.PLAN_V, sig: 's', full: false, quests: [{ id: 'ielts_yeu', kind: 'ielts_yeu', target: 2, progress: 1, label: 'Sửa điểm yếu: 2 việc của lộ trình', rmId: 'rm1', taskId: 'a', taskIds: ['a', 'b'], href: '#/ielts/lo-trinh?viec=a' }] };
  const fresh = [{ id: 'ielts_yeu', kind: 'ielts_yeu', target: 2, progress: 0, label: 'Sửa điểm yếu: 2 việc của lộ trình', rmId: 'rm1', taskId: 'b', taskIds: ['b', 'c'], href: '#/ielts/lo-trinh?viec=b' }];
  const q = C.upgradeDayPlan(day, fresh).quests[0];
  assert.deepStrictEqual(q.taskIds, ['a', 'b']);
  assert.strictEqual(q.progress, 1);
  assert.strictEqual(q.taskId, 'b');
  const other = C.upgradeDayPlan(day, [Object.assign({}, fresh[0], { rmId: 'rm2' })]).quests[0];
  assert.deepStrictEqual(other.taskIds, ['b', 'c'], 'lộ trình mới thì theo việc mới');
  const ie = { roadmaps: [{ id: 'rm1', tasks: [{ id: 'a', doneDay: k }, { id: 'b', doneDay: '' }] }] };
  assert.strictEqual(C.planStepHref(day.quests[0], k, { state: { ielts: ie } }), '#/ielts/lo-trinh?viec=b');
  assert.strictEqual(C.planStepHref({ kind: 'dsa', href: '#/dsa' }, k, {}), '#/dsa');
});

t('bài đầu vào: làm phần nào lần đầu cũng tính cho bước hôm nay', () => {
  const step = { id: 'ielts_diag', kind: 'ielts_diag_w', suggestedKind: 'writing', target: 1, progress: 0 };
  const ie = { attempts: [{ id: 'l1', skill: 'listening', t: 1, day: k, raw: 26, total: 40, band: 6 }, { id: 'l2', skill: 'listening', t: 2, day: k, raw: 30, total: 40, band: 7 }], speaking: [{ id: 's1', t: 3, day: k, part: 2 }] };
  assert.strictEqual(C.ieltsDiagStepHit(step, ie, 'listening', 'l1'), true);
  assert.strictEqual(C.ieltsDiagStepHit(step, ie, 'listening', 'l2'), false, 'đề thứ hai không phải bài đầu vào');
  assert.strictEqual(C.ieltsDiagStepHit(step, ie, 'speaking', 's1'), true, 'còn chờ chấm vẫn tính');
  assert.strictEqual(C.ieltsDiagStepHit(step, ie, 'writing', 'w1'), true, 'đúng phần web gợi ý');
  assert.strictEqual(C.ieltsDiagStepHit(Object.assign({}, step, { done: true }), ie, 'writing', 'w1'), false);
  assert.strictEqual(C.ieltsDiagStepHit(undefined, ie, 'writing', 'w1'), false);
});

t('hai tab cùng quét từ của bài hôm nay: gộp theo mã bài, không lặp, không báo vướng', () => {
  const b = copy(base), mine = copy(base), theirs = copy(base), w = x => [[x, 'B2', '']];
  mine.ielts.pre = { day: k, jobs: [{ key: 'bai:a', words: w('ban') }, { key: 'bai:b' }] };
  theirs.ielts.pre = { day: k, jobs: [{ key: 'bai:a', words: w('ban') }, { key: 'bai:b', words: w('steady') }, { key: 'bai:c', words: [] }] };
  const m = C.mergeData3(b, mine, theirs);
  assert.ok(m.ok, m.at);
  assert.deepStrictEqual(m.data.ielts.pre.jobs, [{ key: 'bai:a', words: w('ban') }, { key: 'bai:b', words: w('steady') }, { key: 'bai:c', words: [] }]);
  theirs.ielts.pre = { day: '2020-01-01', jobs: [] };
  assert.strictEqual(C.mergeData3(b, mine, theirs).data.ielts.pre.day, k, 'khác ngày thì lấy ngày mới hơn');
});

console.log(failed ? '✗ ' + failed + '/' + n + ' test hỏng' : '✓ hai-tab: ' + n + ' test đạt');
process.exit(failed ? 1 : 0);
