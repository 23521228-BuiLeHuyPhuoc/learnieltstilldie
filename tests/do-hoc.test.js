// node tests/do-hoc.test.js — 23/12: đo giờ học thật, bài tự tính xong, việc lộ trình tự đánh dấu (nhóm study*, lessonRun*, ieltsRoadmapSync trong js/core.js)
'use strict';
const assert = require('assert');
const C = require('../js/core.js');
let ok = 0, bad = 0;
const t = (name, f) => { try { f(); ok++; console.log('✓ ' + name); } catch (e) { bad++; console.log('✗ ' + name + '\n  ' + (e.stack || e.message)); } };
const D = '2026-12-23', T = Date.parse('2026-12-23T03:00:00Z');

t('Đồng hồ: ngừng sau 1 phút không thao tác, tab bị che không tính, đang nghe thì vẫn tính, khung PDF chờ 5 phút', () => {
  const now = 1000000000;
  assert.strictEqual(C.studyActive({ now, act: now - 59000 }), true);
  assert.strictEqual(C.studyActive({ now, act: now - 61000 }), false);
  assert.strictEqual(C.studyActive({ now, act: 0 }), false);
  assert.strictEqual(C.studyActive({ now, act: now - 1000, hidden: true }), false);
  assert.strictEqual(C.studyActive({ now, act: 0, hidden: true, sound: true }), true);
  assert.strictEqual(C.studyActive({ now, act: now - 200000, pdf: true }), true);
  assert.strictEqual(C.studyActive({ now, act: now - 301000, pdf: true }), false);
});

t('Trang nào tính vào kỹ năng nào: trang làm bài mới tính, trang danh sách thì không', () => {
  const p = (h, l) => C.studySkillOf(h.replace(/^#\//, '').split('/'), l);
  assert.strictEqual(p('#/ielts/lam/listening', { running: 'listening' }), 'listening');
  assert.strictEqual(p('#/ielts/lam/listening', { running: '' }), '');            // đang chọn đề
  assert.strictEqual(p('#/ielts/chien-thuat/r-summary'), 'reading');
  assert.strictEqual(p('#/ielts/chien-thuat/l-mcq'), 'listening');
  assert.strictEqual(p('#/ielts/chien-thuat'), '');
  assert.strictEqual(p('#/ielts/writing/bai-hoc/w1-bar'), 'writing');
  assert.strictEqual(p('#/ielts/writing'), '');
  assert.strictEqual(p('#/ielts/speaking/lam'), 'speaking');
  assert.strictEqual(p('#/ielts/phat-am/luyen'), 'speaking');
  assert.strictEqual(p('#/ielts/bai-hoc/x', { lesson: () => 'phat-am' }), 'speaking');
  assert.strictEqual(p('#/ielts/bai-hoc/x', { lesson: () => 'tu-vung' }), 'nen');
  assert.strictEqual(p('#/ielts/bai/a1', { attempt: id => (id === 'a1' ? 'reading' : '') }), 'reading');
  assert.strictEqual(p('#/ielts/de/lam/x', { own: () => 'listening' }), 'listening');
  assert.strictEqual(p('#/ielts/thi-thu/lam', { mock: 'writing' }), 'writing');
  assert.strictEqual(p('#/ngu-phap/articles'), 'nen');
  assert.strictEqual(p('#/tu-vung'), '');
  assert.strictEqual(p('#/kotlin/bai/x'), '');
  assert.strictEqual(p(''), '');
});

t('Cộng giờ theo ngày và kỹ năng; tuần này gồm cả số câu, số bài đã chấm', () => {
  let ie = C.studyTimeAdd(null, 'reading', 90, D);
  ie = C.studyTimeAdd(ie, 'reading', 30, D);
  ie = C.studyTimeAdd(ie, 'listening', 60, '2026-12-22');
  ie = C.studyTimeAdd(ie, 'reading', 500, '2026-12-20');   // tuần trước
  assert.deepStrictEqual(ie.studyTime[D], { reading: 120 });
  assert.deepStrictEqual(C.studyTimeAdd(ie, 'xyz', 50, D).studyTime, ie.studyTime);
  assert.deepStrictEqual(C.studyTimeAdd(ie, 'reading', 0, D).studyTime, ie.studyTime);
  ie.attempts = [{ id: 'a', skill: 'reading', day: D, t: T, total: 13, raw: 9, wrong: [] }, { id: 'b', skill: 'reading', day: '2026-12-20', t: 1, total: 40, raw: 9, wrong: [] }];
  ie.writing = [{ id: 'w', task: 2, day: D, t: T, result: { band: 5 } }, { id: 'w2', task: 2, day: D, t: T, result: null }];
  ie.exRuns = { 'cl:1': { 5: { done: 1, n: 8, ok: 6, day: D, sk: 'listening' }, 6: { ans: {}, day: D } } };
  ie = C.ieltsReviewRecord(ie, C.ieltsReviewId('b', 7), true, D);   // câu sai của bài tuần trước, tuần này làm lại
  const w = C.studyWeek(ie, D);
  assert.strictEqual(w.week, '2026-12-21');
  assert.strictEqual(w.skills.reading.sec, 120);
  assert.strictEqual(w.skills.reading.n, 14);
  assert.strictEqual(w.skills.listening.sec, 60);
  assert.strictEqual(w.skills.listening.n, 8);
  assert.strictEqual(w.skills.writing.n, 1);
  assert.strictEqual(w.sec, 180);
  assert.strictEqual(w.today, 120);
  assert.strictEqual(C.studyTimeText(0), '0 phút');
  assert.strictEqual(C.studyTimeText(20), 'dưới 1 phút');
  assert.strictEqual(C.studyTimeText(600), '10 phút');
  assert.strictEqual(C.studyTimeText(3600), '1 giờ');
  assert.strictEqual(C.studyTimeText(5400), '1 giờ 30 phút');
});

const L = { id: 'r-summary', skill: 'reading', type: 'summary' };
const info = { n: 5, need: 100, x: ['cr:3', 'mau:123'] };
const attempt = (id, day, types, wrong, more) => Object.assign({ id, t: Date.parse(day + 'T05:00:00Z'), day, skill: 'reading', testId: 'reading:x', name: 'Cambridge 10 Test 1', section: 0, types, wrong: wrong || [], raw: 1, total: 13 }, more);

t('Bài tự tính xong: phải xem hết, đọc đủ lâu và chấm ít nhất một bài tập', () => {
  assert.strictEqual(C.lessonNeedSec(50), 60);
  assert.strictEqual(C.lessonNeedSec(500), 120);
  assert.strictEqual(C.lessonNeedSec(9000), 300);
  const ix = { strategies: [L], ws: [] };
  let ie = C.lessonRunOpen(null, L.id, info, D);
  assert.strictEqual(C.lessonRunState(ie, L).begun, false);                        // mới mở trang thì chưa tính là học dở
  ie = C.lessonRunAdd(ie, L.id, { s: 100, p: [0, 1, 2, 3] });
  assert.strictEqual(C.lessonsReady(ie, ix).length, 0);
  ie = C.lessonRunAdd(ie, L.id, { p: [4, 4, 9] });
  let s = C.lessonRunState(ie, L);
  assert.deepStrictEqual([s.seen.have, s.seen.ok, s.time.ok, s.read, s.ready, s.done], [5, true, true, true, false, false]);
  // Bài làm trước khi mở bài học không tính
  const old = Object.assign({}, ie, { attempts: [attempt('cu', '2026-12-22', { 1: 'summary' })] });
  assert.strictEqual(C.lessonsReady(old, ix).length, 0);
  // Đề thi thử không tính, đề khác dạng không tính
  const mock = Object.assign({}, ie, { attempts: [attempt('m', D, { 1: 'summary' })], fullMocks: [{ id: 'fm', day: D, t: T, r: 'm' }] });
  assert.strictEqual(C.lessonsReady(mock, ix).length, 0);
  assert.strictEqual(C.lessonsReady(Object.assign({}, ie, { attempts: [attempt('k', D, { 1: 'tfng' })] }), ix).length, 0);
  // Đề đúng dạng, bài tập trong sách, đề mẫu, bài luyện đọc: cái nào cũng được
  const a = C.lessonRunState(Object.assign({}, ie, { attempts: [attempt('d', D, { 1: 'summary', 2: 'summary', 3: 'tfng' }, [{ n: 2 }, { n: 3 }])] }), L);
  assert.strictEqual(a.ready, true);
  assert.deepStrictEqual([a.works[0].kind, a.works[0].ok, a.works[0].n, a.works[0].href], ['de', 1, 2, '#/ielts/bai/d']);
  const b = C.btSave(C.btSave(ie, 'cr:3', 20, { ans: {}, g: [], day: D, t: T, done: 1, ok: 6, n: 8 }), 'cr:3', 21, { ans: { '0.0': 'x' }, g: [], t: T });
  assert.deepStrictEqual(C.btRunSum(b, 'cr:3'), { pages: 1, ok: 6, n: 8, day: D, t: T, few: false });
  assert.deepStrictEqual(C.lessonsReady(b, ix).map(l => l.id), ['r-summary']);
  // Trang mới gõ dở, chưa chấm thì chưa tính
  assert.strictEqual(C.lessonsReady(C.btSave(ie, 'cr:3', 21, { ans: { '0.0': 'x' }, g: [], t: T }), ix).length, 0);
  // Bỏ trống quá nửa: vẫn hiện trong danh sách đã làm nhưng chưa tính là xong. Gọn bớt câu trả lời cũ vẫn giữ dấu này.
  const few = C.btSave(ie, 'cr:3', 21, { ans: { '0.0': 'x' }, day: D, t: T, done: 1, ok: 1, n: 8, few: 1 });
  s = C.lessonRunState(few, L);
  assert.deepStrictEqual([s.works.length, s.works[0].few, s.graded, s.ready], [1, 1, false, false]);
  assert.strictEqual(C.lessonRunState(C.btSave(few, 'cr:3', 20, { ans: {}, g: [], day: D, t: T, done: 1, ok: 6, n: 8 }), L).graded, true);
  const blank = Object.assign({}, ie, { attempts: [Object.assign(attempt('b', D, { 1: 'summary', 2: 'summary', 3: 'summary' }, [{ n: 2 }, { n: 3 }]), { answers: { 1: 'a', 2: ' ', 3: '' } })] });
  assert.strictEqual(C.lessonsReady(blank, ix).length, 0);
  // Unit không thuộc bài này thì không tính
  assert.strictEqual(C.lessonsReady(C.btSave(ie, 'cr:9', 20, { ans: {}, day: D, t: T, done: 1, ok: 6, n: 8 }), ix).length, 0);
  // Xong
  const z = C.lessonMark(b, L.id, D, 'web');
  s = C.lessonRunState(z, L);
  assert.deepStrictEqual([s.done, s.day, s.how, s.works.length], [true, D, 'web', 1]);
  assert.strictEqual(z.readStrategies['r-summary'], D);
  assert.strictEqual(C.lessonsReady(z, ix).length, 0);
  // Mở lại bài đã xong không bắt học lại từ đầu, và không cộng dồn
  assert.strictEqual(C.lessonRunState(C.lessonRunOpen(z, L.id, info, '2026-12-25'), L).done, true);
  assert.deepStrictEqual(C.lessonRunAdd(z, L.id, { s: 50 }).lessonRun, z.lessonRun);
});

t('Bài đánh dấu tay từ trước vẫn là đã học; lộ trình mới giao đọc lại thì mở lượt học mới; bỏ dấu thì về chưa học', () => {
  const ie = C.normalizeIelts({ readStrategies: { 'r-summary': '2026-12-10' } });
  const s = C.lessonRunState(ie, L);
  assert.deepStrictEqual([s.done, s.how, s.day], [true, 'tay', '2026-12-10']);
  assert.strictEqual(C.lessonRunOpen(ie, L.id, info, D).lessonRun[L.id], undefined);
  const re = C.lessonRunOpen(ie, L.id, info, D, '2026-12-20');
  const q = C.lessonRunState(re, L);
  assert.deepStrictEqual([q.done, q.again, re.lessonRun[L.id].d], [false, true, D]);
  const off = C.lessonMark(C.lessonMark(ie, L.id, D, 'tay'), L.id, '');
  assert.strictEqual(off.readStrategies['r-summary'], undefined);
  assert.strictEqual(C.lessonRunState(off, L).done, false);
});

t('Bài Viết, Nói: tính bài đã chấm đúng Task và dạng, đúng Part', () => {
  const W = { id: 'w2-two-part', skill: 'writing', task: 2, type: 'two-part' };
  const w = (id, type, result) => ({ id, task: 2, type, day: D, t: T, prompt: 'p', answer: 'a', result });
  const ie = C.normalizeIelts({ writing: [w('a', 'two-part', null), w('b', 'opinion', { band: 5 }), w('c', 'two-part', { band: 5.5 })] });
  assert.deepStrictEqual(C.lessonWork(ie, W, D).map(x => [x.id, x.band]), [['c', 5.5]]);
  const sp = C.normalizeIelts({ speaking: [{ id: 's', part: 2, day: D, t: T, parts: [], result: { band: 5 } }] });
  assert.strictEqual(C.lessonWork(sp, { id: 's-p2', skill: 'speaking', part: 2 }, D).length, 1);
  assert.strictEqual(C.lessonWork(sp, { id: 's-p1', skill: 'speaking', part: 1 }, D).length, 0);
});

// ---------- Lộ trình ----------
const rmOf = tasks => ({ id: 'rm', fmId: 'fm', fmDay: '2026-12-20', t: Date.parse('2026-12-20T05:00:00Z'), since: Date.parse('2026-12-20T05:00:00Z'), day: '2026-12-20', start: '2026-12-20', weeks: 4,
  items: [{ id: 'reading:summary', skill: 'reading', kind: 'type', key: 'summary' }, { id: 'writing:gra', skill: 'writing', kind: 'crit', key: 'gra' }], tasks: tasks.map(x => Object.assign({ minutes: 15, title: x.id, detail: '', doneDay: '' }, x)) });
const base = (tasks, more) => C.normalizeIelts(Object.assign({ fullMocks: [{ id: 'fm', day: '2026-12-20', t: 1, r: 'mock' }], roadmaps: [rmOf(tasks)],
  attempts: [attempt('mock', '2026-12-19', { 1: 'summary', 2: 'summary', 3: 'tfng' }, [{ n: 1, type: 'summary', key: 'a' }, { n: 2, type: 'summary', key: 'b' }, { n: 3, type: 'tfng', key: 'T' }])] }, more));
const IX = { strategies: [L], ws: [] };
const task = (ie, id) => ie.roadmaps[0].tasks.find(x => x.id === id);

t('Lộ trình: đọc bài, sổ lỗi, làm lại câu sai tự xong khi đủ; mở trang thôi thì không', () => {
  const ie = base([{ id: 'doc', wid: 'reading:summary', week: 1, href: '#/ielts/chien-thuat/r-summary' }, { id: 'lai', wid: 'reading:summary', week: 1, href: '#/ielts/on' }, { id: 'loi', wid: 'writing:gra', week: 1, href: '#/ielts/so-loi/verb_form' }]);
  assert.strictEqual(C.ieltsRoadmapSync(ie, IX, D).done.length, 0);
  let r = C.ieltsRoadmapSync(C.lessonMark(ie, L.id, D, 'web'), IX, D);
  assert.deepStrictEqual(r.done.map(x => x.id), ['doc']);
  assert.deepStrictEqual(task(r.ielts, 'doc').by, { k: 'bai', id: 'r-summary' });
  assert.ok(C.ieltsRoadmapTaskState(r.ielts, r.ielts.roadmaps[0], task(r.ielts, 'doc'), IX, D).lesson.done);   // việc đã xong vẫn đọc được điểm bài tập
  // Làm lại 1/2 câu thì chưa xong, câu dạng khác không tính
  let one = C.ieltsReviewRecord(C.ieltsReviewRecord(ie, 'mock#1', true, D), 'mock#3', true, D);
  let s = C.ieltsRoadmapTaskState(one, one.roadmaps[0], task(one, 'lai'), IX, D);
  assert.deepStrictEqual([s.have, s.need, s.met], [1, 2, false]);
  r = C.ieltsRoadmapSync(C.ieltsReviewRecord(one, 'mock#2', false, D), IX, D);
  assert.deepStrictEqual(r.done.map(x => x.id), ['lai']);
  assert.strictEqual(C.ieltsRoadmapDoneInfo(r.ielts, r.ielts.roadmaps[0], task(r.ielts, 'lai')).text, 'đúng 1/2 câu');
  r = C.ieltsRoadmapSync(C.ieltsErrPracticeRecord(ie, 'verb_form', 4, 5, D, [{ a: 'x', ok: true }]), IX, D);
  assert.deepStrictEqual(r.done.map(x => x.id), ['loi']);
  assert.strictEqual(C.ieltsRoadmapDoneInfo(r.ielts, r.ielts.roadmaps[0], task(r.ielts, 'loi')).text, 'đúng 4/5 câu');
});

t('Lộ trình: bài học đánh dấu từ trước khi có lộ trình không tự tính; bỏ dấu bài học thì việc mở lại', () => {
  const ie = base([{ id: 'doc', wid: 'reading:summary', week: 1, href: '#/ielts/chien-thuat/r-summary' }], { readStrategies: { 'r-summary': '2026-12-18' } });
  assert.strictEqual(C.ieltsRoadmapSync(ie, IX, D).done.length, 0);
  const r = C.ieltsRoadmapSync(C.lessonMark(ie, L.id, D, 'tay'), IX, D).ielts;
  assert.strictEqual(task(r, 'doc').doneDay, D);
  assert.strictEqual(C.ieltsRoadmapDoneInfo(r, r.roadmaps[0], task(r, 'doc')).how, 'tay');
  const off = C.lessonMark(r, L.id, '');
  assert.strictEqual(task(off, 'doc').doneDay, '');
  assert.strictEqual(task(off, 'doc').by, undefined);
});

t('Lộ trình: mỗi bài viết chỉ tính cho một việc, làm từ tuần của việc đó; bài viết lại và bài thi thử không tính vào việc viết bài mới', () => {
  const href = '#/ielts/writing/lam?task=2&type=two-part&nguon=sach&de=tiep';
  const w = (id, day, more) => Object.assign({ id, task: 2, type: 'two-part', day, t: Date.parse(day + 'T06:00:00Z'), prompt: 'p', answer: 'a', result: null }, more);
  const tasks = [{ id: 'w1', week: 1, href, replacesW: true }, { id: 'w2a', week: 2, href, replacesW: true }, { id: 'w2b', week: 2, href, replacesW: true }];
  const ie = base(tasks, { writing: [w('lai', D, { redoOf: 'x' }), w('a', D)] });
  let r = C.ieltsRoadmapSync(ie, IX, D);
  assert.deepStrictEqual(r.done.map(x => x.id), ['w1']);
  assert.deepStrictEqual(task(r.ielts, 'w1').by, { k: 'w', id: 'a' });
  // Tuần 2: bài của tuần 1 không dùng lại
  assert.strictEqual(C.ieltsRoadmapSync(r.ielts, IX, '2026-12-28').done.length, 0);
  const two = Object.assign({}, r.ielts, { writing: r.ielts.writing.concat(w('b', '2026-12-28', { result: { band: 5.5 } })) });
  r = C.ieltsRoadmapSync(two, IX, '2026-12-28');
  assert.deepStrictEqual(r.done.map(x => x.id), ['w2a']);
  const inf = C.ieltsRoadmapDoneInfo(r.ielts, r.ielts.roadmaps[0], task(r.ielts, 'w2a'));
  assert.deepStrictEqual([inf.how, inf.text, inf.href], ['web', 'band 5.5', '#/ielts/writing/bai/b']);
});

t('Lộ trình: việc Speaking tính theo Part, giám khảo thử tính buổi thử ngoài lần thi thử', () => {
  const sp = (id, part, more) => Object.assign({ id, part, day: D, t: T, parts: [], result: null }, more);
  const ie = base([{ id: 's2', week: 1, href: C.ieltsWSPlanHref('speaking', 2) }, { id: 'lai', week: 1, href: '#/ielts/speaking/lai/s0' }, { id: 'thu', week: 1, href: '#/ielts/speaking/thi-thu/lam' }], { speaking: [sp('p1', 1)] });
  assert.strictEqual(C.ieltsRoadmapSync(ie, IX, D).done.length, 0);
  const two = Object.assign({}, ie, { speaking: ie.speaking.concat(sp('p2', 2), sp('r', 2, { redoOf: 's0' })), sMocks: [{ id: 'm1', kind: 'mock', t: T, day: D, ids: [] }] });
  assert.deepStrictEqual(C.ieltsRoadmapSync(two, IX, D).done.map(x => x.id), ['s2', 'lai', 'thu']);
  const p = C.ieltsRoadmapFinish(base([{ id: 'pa', week: 1, href: '#/ielts/phat-am' }]), 'pron', { k: 'pron', ok: 9, n: 12 }, D);
  assert.strictEqual(p.task.id, 'pa');
  assert.strictEqual(C.ieltsRoadmapDoneInfo(p.ielts, p.ielts.roadmaps[0], p.ielts.roadmaps[0].tasks[0]).text, 'đúng 9/12 câu');
  assert.strictEqual(C.ieltsRoadmapFinish(ie, 'pron', {}, D), null);
});

t('Lộ trình: tuần 3 ôn câu sai mới từ bài luyện; áp dụng lại lộ trình giữ bằng chứng; việc xong từ trước dò được bài đã làm', () => {
  const ie = base([{ id: 'on3', wid: 'reading:summary', week: 3, href: '#/ielts/on' }], {});
  ie.attempts.push(attempt('moi', '2026-12-24', { 5: 'summary' }, [{ n: 5, type: 'summary', key: 'z' }]));
  const pool = C.ieltsRoadmapOnPool(ie, ie.roadmaps[0], task(ie, 'on3'), '2027-01-04');
  assert.deepStrictEqual(pool.map(x => x.id), ['moi#5']);
  assert.strictEqual(C.ieltsRoadmapSync(C.ieltsReviewRecord(ie, 'moi#5', true, D), IX, D).done.length, 0);   // tuần 1 chưa giao việc này
  assert.strictEqual(C.ieltsRoadmapSync(C.ieltsReviewRecord(ie, 'moi#5', true, '2027-01-04'), IX, '2027-01-04').done.length, 1);
  const lr = base([{ id: 'a', wid: 'reading:summary', week: 1, href: '#/ielts/lam/reading?dang=summary', lrType: 'summary', lrSec: null, doneDay: '2026-12-22' }]);
  lr.attempts.push(attempt('x', '2026-12-22', { 1: 'summary', 2: 'summary' }, [{ n: 1 }]));
  const inf = C.ieltsRoadmapDoneInfo(lr, lr.roadmaps[0], task(lr, 'a'));
  assert.deepStrictEqual([inf.text, inf.href], ['đúng 1/2 câu dạng này', '#/ielts/bai/x']);
  const by = C.ieltsRoadmapToggle(ie, 'rm', 'on3', D, { k: 'tay' });
  assert.deepStrictEqual(task(by, 'on3').by, { k: 'tay' });
  const re = C.ieltsRoadmapApply(by, Object.assign({}, by.roadmaps[0], { tasks: by.roadmaps[0].tasks }), D, T);
  assert.deepStrictEqual([task(re, 'on3').doneDay, task(re, 'on3').by.k], [D, 'tay']);
  assert.strictEqual(task(C.ieltsRoadmapToggle(re, 'rm', 'on3', D), 'on3').by, undefined);
});

t('Lộ trình: "Làm trên giấy" rồi "Bỏ" thì việc mở lại thật, không tự xong lại', () => {
  const ie = base([{ id: 'doc', wid: 'reading:summary', week: 1, href: '#/ielts/chien-thuat/r-summary' }, { id: 'lai', wid: 'reading:summary', week: 1, href: '#/ielts/on' }]), rid = ie.roadmaps[0].id;
  let x = C.ieltsRoadmapHand(ie, rid, 'doc', D);
  assert.strictEqual(task(x, 'doc').doneDay, D);
  assert.strictEqual(C.lessonRunState(x, L).how, 'tay');                            // trang bài học cũng ghi đã học
  assert.strictEqual(C.ieltsRoadmapDoneInfo(x, x.roadmaps[0], task(x, 'doc')).how, 'tay');
  x = C.ieltsRoadmapHand(x, rid, 'doc', D);
  assert.ok(!task(x, 'doc').doneDay);
  assert.strictEqual(C.ieltsRoadmapSync(x, IX, D).done.length, 0);
  // Dữ liệu cũ: việc tick tay không có bằng chứng, bài cũng tick tay
  const old = C.ieltsRoadmapToggle(Object.assign({}, ie, { readStrategies: { 'r-summary': D } }), rid, 'doc', D);
  x = C.ieltsRoadmapHand(old, rid, 'doc', D);
  assert.ok(!task(x, 'doc').doneDay);
  assert.strictEqual(C.ieltsRoadmapSync(x, IX, D).done.length, 0);
  // Việc khác: chỉ đổi dấu của việc đó
  x = C.ieltsRoadmapHand(ie, rid, 'lai', D);
  assert.deepStrictEqual([task(x, 'lai').doneDay, task(x, 'lai').by.k], [D, 'tay']);
  assert.ok(!task(C.ieltsRoadmapHand(x, rid, 'lai', D), 'lai').doneDay);
});

t('Lộ trình: mở việc tuần sau làm trước thì tính, không mở thì không', () => {
  const ie = Object.assign(base([{ id: 'sau', wid: 'reading:summary', week: 3, href: '#/ielts/chien-thuat/r-summary' }]));
  const read = x => C.lessonMark(x, L.id, D, 'web');
  assert.strictEqual(C.ieltsRoadmapSync(read(ie), IX, D).done.length, 0);
  const mo = C.ieltsRoadmapOpen(ie, ie.roadmaps[0].id, 'sau', D);
  assert.strictEqual(task(mo, 'sau').open, D);
  assert.deepStrictEqual(C.ieltsRoadmapSync(read(mo), IX, D).done.map(x => x.id), ['sau']);
});

t('Bài kỹ năng và sổ lỗi nhớ bài làm lần trước', () => {
  const x = C.skillLessonRecord(null, 'bw1', 5, 6, D, ['a', 'b', '']);
  assert.deepStrictEqual(x.ielts.baiHoc.bw1.a, ['a', 'b', '']);
  const y = C.ieltsErrPracticeRecord(null, 'article', 1, 2, D, [{ a: 'one', ok: true }, { a: 'two', ok: false }]);
  assert.deepStrictEqual(y.errPractice.article.log, [{ a: 'one', ok: 1 }, { a: 'two', ok: 0 }]);
  assert.strictEqual(y.errPractice.article.last, 50);
});

console.log(`\n${ok} đạt, ${bad} lỗi`);
process.exit(bad ? 1 : 0);
