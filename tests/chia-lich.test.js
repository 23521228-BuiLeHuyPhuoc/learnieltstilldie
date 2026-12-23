// Chia lịch học hết kho (22/12/2026): coverShare, coveragePlan, hàng ngữ pháp, bước Học bài trong dailyPlan.
// Chạy: node tests/chia-lich.test.js
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); } catch (e) { fail++; console.log('✗ ' + name + '\n   ' + e.message); }
}
// bộ sinh số giả ngẫu nhiên cố định hạt giống, để lỗi nào cũng chạy lại được
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SET = {};
const START = '2026-12-22';
const topicsOf = n => Array.from({ length: n }, (_, i) => ({ id: 't' + i, title: 'Chủ điểm ' + i, group: 'g', level: null, rule: '' }));
const lessonsOf = (n, kinds = ['chien-thuat', 'viet', 'noi']) => Array.from({ length: n }, (_, i) => ({ id: 'b' + i, kind: kinds[i % kinds.length], title: 'Bài ' + i, href: '#/bai/' + i, min: 15 }));

test('hạn xong từng phần lùi từ mốc sẵn sàng thi, đổi mốc thì hạn đổi theo', () => {
  assert.strictEqual(C.coverBy('bai', SET, START), '2027-02-28');
  assert.strictEqual(C.coverBy('grammar', SET, START), '2027-04-30');
  assert.strictEqual(C.coverBy('vocab', SET, START), '2027-08-31');
  assert.strictEqual(C.coverBy('bank', SET, START), '2027-09-30');
  assert.strictEqual(C.coverBy('vocab', { ieltsReadyDate: '2027-10-31' }, START), '2027-09-30');
});
test('hạn đã qua mà còn bài thì rải trong 14 ngày, sát ngày thi không vượt mốc sẵn sàng', () => {
  assert.strictEqual(C.coverBy('bai', SET, '2027-05-10'), '2027-05-23');
  assert.strictEqual(C.coverBy('bai', SET, '2027-09-25'), '2027-09-30');
  assert.strictEqual(C.coverBy('bai', SET, '2027-10-05'), '2027-10-18');
});
test('kho rỗng: không giao gì, không có ngày xong', () => {
  const s = C.coverShare(0, START, '2027-02-28', 3);
  assert.deepStrictEqual([s.n, s.rate, s.finish, s.late], [0, 0, '', false]);
  assert.strictEqual(C.coverShare(-5, START, '2027-02-28', 3).n, 0);
  assert.strictEqual(C.coverShare(NaN, START, '2027-02-28', 3).n, 0);
});
test('kho nhỏ vẫn mỗi ngày một bài cho tới khi hết', () => {
  const s = C.coverShare(10, START, '2027-02-28', 3);
  assert.strictEqual(s.n, 1);
  assert.strictEqual(s.finish, '2026-12-31');
  assert.strictEqual(s.late, false);
});
test('làm đủ phần mỗi ngày thì hết đúng hạn, không ngày nào quá trần, không ngày nào bỏ trống (300 kho ngẫu nhiên)', () => {
  const r = rng(22122026);
  for (let i = 0; i < 300; i++) {
    const kind = ['bai', 'grammar', 'vocab', 'bank'][Math.floor(r() * 4)];
    const max = C.COVER_RULES[kind].max;
    const by = C.coverBy(kind, SET, START);
    const days = C.diffDays(START, by) + 1;
    let left = 1 + Math.floor(r() * days * max);   // luôn vừa sức với trần
    const total = left;
    let k = START, used = 0;
    while (left > 0) {
      const s = C.coverShare(left, k, C.coverBy(kind, SET, k), max);
      assert.ok(s.n >= 1 && s.n <= max && s.n <= left, kind + ' kho ' + total + ' ngày ' + k + ': n=' + s.n);
      left -= s.n; used++; k = C.addDays(k, 1);
      assert.ok(used <= days + 1, kind + ' kho ' + total + ' chưa hết sau ' + used + ' ngày');
    }
  }
});
test('ngày xong báo trước khớp ngày xong thật (lệch tối đa 2 ngày vì làm tròn)', () => {
  const r = rng(7);
  for (let i = 0; i < 200; i++) {
    const total = 1 + Math.floor(r() * 250);
    const by = '2027-04-30';
    const first = C.coverShare(total, START, by, 3);
    let left = total, k = START, last = k;
    while (left > 0) { left -= C.coverShare(left, k, by, 3).n; last = k; k = C.addDays(k, 1); }
    assert.ok(Math.abs(C.diffDays(first.finish, last)) <= 2, 'kho ' + total + ': báo ' + first.finish + ', thật ' + last);
  }
});
test('bỏ lỡ ngày thì phần mỗi ngày tăng, vẫn hết trước hạn', () => {
  const r = rng(99);
  let left = 60, k = START, skipped = 0;
  const by = '2027-02-28';
  const rate0 = C.coverShare(left, k, by, 3).rate;
  while (left > 0 && k <= '2027-03-31') {
    const s = C.coverShare(left, k, C.coverBy('bai', SET, k), 3);
    if (r() < 0.35) skipped++; else left -= s.n;
    k = C.addDays(k, 1);
  }
  assert.ok(skipped > 10);
  assert.strictEqual(left, 0);
  assert.ok(k <= '2027-03-14', 'hết ngày ' + k);
  assert.ok(C.coverShare(60, '2027-01-30', by, 3).rate > rate0);
});
test('kho tăng thì phần mỗi ngày tăng theo; vượt trần thì báo trễ chứ không bỏ bài', () => {
  const by = '2027-02-28';
  const a = C.coverShare(69, START, by, 3), b = C.coverShare(138, START, by, 3), c = C.coverShare(500, START, by, 3);
  assert.strictEqual(a.rate, 1);
  assert.strictEqual(b.rate, 2);
  assert.strictEqual(b.n, 2);
  assert.strictEqual(c.rate, 3);
  assert.strictEqual(c.late, true);
  assert.strictEqual(c.finish, C.addDays(START, Math.ceil(500 / 3) - 1));
});
test('lessonMix: xen kẽ loại bài, giữ thứ tự trong từng loại, bỏ mục hỏng', () => {
  const q = [{ id: 'a1', kind: 'a', href: '#1' }, { id: 'a2', kind: 'a', href: '#2' }, { id: 'a3', kind: 'a', href: '#3' }, { id: 'b1', kind: 'b', href: '#4' }, null, { id: 'x' }];
  assert.deepStrictEqual(C.lessonMix(q).map(x => x.id), ['a1', 'b1', 'a2', 'a3']);
  assert.deepStrictEqual(C.lessonMix(null), []);
});
test('coveragePlan: nhóm bài học gộp một dòng, từ vựng giữ số riêng, dòng rỗng bị bỏ', () => {
  const p = C.coveragePlan([
    { kind: 'bai', rows: [{ id: 'cl', label: 'Chiến thuật', unit: 'bài', total: 19, done: 0, minPer: 15 }, { id: 'viet', label: 'Viết', unit: 'bài', total: 11, done: 2, minPer: 20 }] },
    { kind: 'grammar', rows: [{ id: 'np', label: 'Ngữ pháp', unit: 'chủ điểm', total: 133, done: 7, minPer: 20 }] },
    { kind: 'vocab', rows: [{ id: 'tv', label: 'Từ vựng', unit: 'từ', total: 5000, done: 1300, minPer: 1.2, perDay: 20 }] },
    { kind: 'bank', rows: [{ id: 'rong', total: 0, done: 0 }] },
    { kind: 'la', rows: [{ id: 'x', total: 3 }] },
  ], START, SET);
  assert.deepStrictEqual(p.rows.map(r => r.id), ['bai', 'np', 'tv']);
  const [bai, np, tv] = p.rows;
  assert.deepStrictEqual([bai.total, bai.done, bai.left, bai.parts.length], [30, 2, 28, 2]);
  assert.ok(Math.abs(bai.minPer - (19 * 15 + 9 * 20) / 28) < 1e-9);
  assert.strictEqual(np.left, 126);
  assert.strictEqual(np.late, false);
  assert.strictEqual(tv.perDay, 20);
  assert.strictEqual(tv.finish, C.addDays(START, 185 - 1));
  assert.strictEqual(tv.late, false);
  assert.ok(p.minPerDay > 0);
  assert.strictEqual(p.finish, tv.finish);
});
test('coveragePlan: đã học quá tổng (kho bị bớt) không ra số âm', () => {
  const p = C.coveragePlan([{ kind: 'grammar', rows: [{ id: 'np', total: 5, done: 9, minPer: 20 }] }], START, SET);
  assert.deepStrictEqual([p.rows[0].done, p.rows[0].left, p.rows[0].perDay, p.rows[0].finish], [5, 0, 0, '']);
  assert.strictEqual(p.finish, '');
});
test('coveragePlan: sát mốc mà còn cả kho thì báo over, không chia ra 40 giờ mỗi ngày như thật', () => {
  // nhịp Nghe, Đọc do ieltsBankWorkload tính sẵn (perDay): còn 211 Part trong 4 ngày
  const g = perDay => [{ kind: 'bank', merge: true, id: 'nghe', label: 'Đề Nghe', unit: 'Part', rows: [{ id: 'sach-nghe', total: 212, done: 1, minPer: 20, perDay }] }];
  const gan = C.coveragePlan(g(211 / 4), '2027-09-27', SET), xa = C.coveragePlan(g(2), START, SET);
  assert.ok(gan.minPerDay > 16 * 60, 'mỗi ngày ' + gan.minPerDay + ' phút');
  assert.deepStrictEqual([gan.over, xa.over], [true, false]);
  assert.strictEqual(C.coveragePlan([], START, SET).over, false);
});
test('grammarQueue: bài mới tách khỏi bài ôn; ưu tiên vì lỗi đứng trước, rồi theo cấp', () => {
  const topics = topicsOf(6);
  topics[0].lv = { cefr: 'C1' }; topics[1].lv = { cefr: 'B1' }; topics[2].lv = { cefr: 'A2' };
  const map = { t4: { box: 2, due: '2026-12-20', n: 1, ok: 1, last: '2026-12-17' }, t5: { box: 3, due: '2027-01-05', n: 2, ok: 2, last: '2026-12-15' } };
  const q = C.grammarQueue(topics, map, { grammarPriority: [{ id: 't3' }] }, START);
  assert.deepStrictEqual(q.fresh.map(x => x.topic.id), ['t3', 't2', 't1', 't0']);
  assert.deepStrictEqual(q.review.map(x => x.topic.id), ['t4']);
  assert.strictEqual(q.newToday, 0);
});
test('chủ điểm chưa học có ngày hạn ở tương lai (chia sẵn lúc đầu) vẫn nằm trong hàng bài mới', () => {
  const topics = topicsOf(3);
  const map = { t0: { box: 3, due: '2027-06-01', n: 0, ok: 0 }, t1: { box: 1, due: '2026-12-01', n: 0, ok: 0 } };
  assert.strictEqual(C.grammarQueue(topics, map, null, START).fresh.length, 3);
});
test('nextGrammarTopic theo suất: bài mới trước, đủ suất thì ôn, hết ôn thì học thêm', () => {
  const topics = topicsOf(3);
  let map = { t2: { box: 1, due: START, n: 3, ok: 1, last: '2026-12-20' } };
  assert.strictEqual(C.nextGrammarTopic(topics, map, null, START, 1).id, 't0');
  map.t0 = C.reviewGrammar(C.grammarEntry(topics[0], map, START), 'up', START);
  assert.strictEqual(map.t0.first, START);
  assert.strictEqual(C.nextGrammarTopic(topics, map, null, START, 1).id, 't2');
  map.t2 = C.reviewGrammar(map.t2, 'up', START);
  assert.strictEqual(map.t2.first, undefined);   // bài cũ không bị tính là bài mới
  assert.strictEqual(C.nextGrammarTopic(topics, map, null, START, 1).id, 't1');
  map.t1 = C.reviewGrammar(C.grammarEntry(topics[1], map, START), false, START);
  assert.strictEqual(C.nextGrammarTopic(topics, map, null, START, 1), null);
});
const baseCtx = extra => Object.assign({ vocab: [], state: { days: {}, ielts: {} }, settings: {}, grammarTopics: topicsOf(133), lessonQueue: lessonsOf(47), today: START }, extra || {});
test('kế hoạch hôm nay (tuần khởi động) đã có bài ngữ pháp mới và bài học', () => {
  const steps = C.dailyPlan(START, baseCtx());
  const g = steps.find(s => s.kind === 'grammar'), b = steps.find(s => s.kind === 'ielts_bai');
  assert.ok(g && b);
  assert.strictEqual(g.newN, 1);
  assert.strictEqual(g.target, 1);
  assert.ok(/học 1 bài mới/.test(g.label));
  assert.strictEqual(b.target, 1);
  assert.strictEqual(b.href, '#/bai/0');
  assert.ok(/còn 47 bài/.test(b.detail), b.detail);
  assert.ok(b.minutes === 15);
});
test('từ 01/01/2027: ngữ pháp vừa học mới vừa ôn, bài học theo kho', () => {
  const map = {}; for (let i = 0; i < 5; i++) map['t' + i] = { box: 2, due: '2027-01-02', n: 1, ok: 1, last: '2026-12-30', first: '2026-12-30' };
  const ctx = baseCtx({ lessonQueue: lessonsOf(120), today: '2027-01-04' });
  ctx.state.grammar = map;
  const steps = C.dailyPlan('2027-01-04', ctx);
  const g = steps.find(s => s.kind === 'grammar'), b = steps.find(s => s.kind === 'ielts_bai');
  assert.ok(g.newN >= 1 && g.target === g.newN + 3, JSON.stringify([g.newN, g.target]));
  assert.ok(b.target >= 2, 'kho 120 bài phải hơn 1 bài một ngày: ' + b.target);
});
test('tắt mục Ngữ pháp hoặc IELTS thì không có bước tương ứng; kho trống thì không có bước Học bài', () => {
  const off = C.dailyPlan(START, baseCtx({ settings: { enabledTracks: { grammar: false, ielts: false } } }));
  assert.ok(!off.some(s => s.kind === 'grammar' || s.kind === 'ielts_bai'));
  assert.ok(!C.dailyPlan(START, baseCtx({ lessonQueue: [] })).some(s => s.kind === 'ielts_bai'));
  assert.ok(!C.dailyPlan(START, baseCtx({ lessonQueue: undefined })).some(s => s.kind === 'ielts_bai'));
});
test('ngày thi thử 4 kỹ năng không giao bài học', () => {
  let k = '2027-01-03', seen = false;
  for (let i = 0; i < 12; i++, k = C.addDays(k, 7)) {
    const steps = C.dailyPlan(k, baseCtx({ today: k }));
    if (steps.some(s => s.kind === 'ielts_tt')) { seen = true; assert.ok(!steps.some(s => s.kind === 'ielts_bai')); }
  }
  assert.ok(seen, 'không gặp ngày thi thử nào');
});
test('soạn lại giữa ngày: số bài không đổi dù đã học xong một bài', () => {
  const ctx = baseCtx({ today: '2027-01-05', lessonQueue: lessonsOf(150) });
  const day = { planV: C.PLAN_V, quests: C.dailyPlan('2027-01-05', ctx) };
  const b0 = day.quests.find(q => q.kind === 'ielts_bai');
  assert.ok(b0.target >= 2);
  const after = C.applyEvent(day, 'ielts_bai', 1).day;
  const ctx2 = Object.assign({}, ctx, { lessonQueue: ctx.lessonQueue.slice(1), lessonsToday: 1 });
  const again = C.upgradeDayPlan(after, C.dailyPlan('2027-01-05', ctx2));
  const b1 = again.quests.find(q => q.kind === 'ielts_bai');
  assert.deepStrictEqual([b1.target, b1.progress, !!b1.done], [b0.target, 1, false]);
});
test('lên bản kế hoạch mới giữa ngày: bước ôn từ đang dở giữ chỉ tiêu cũ', () => {
  const day = { planV: 9, quests: [{ id: 'review', kind: 'vocab', group: 'ielts', label: 'Ôn 274 từ đến hạn', target: 274, progress: 100, xp: 60, unit: 'từ', minutes: 46 }] };
  const fresh = [{ id: 'review', kind: 'vocab', group: 'ielts', label: 'Ôn 174 từ đến hạn', target: 174, progress: 0, xp: 60, unit: 'từ', minutes: 29, href: '#/x' }, { id: 'ielts_bai', kind: 'ielts_bai', group: 'ielts', label: 'Học 1 bài mới', target: 1, progress: 0, xp: 30, unit: 'bài', minutes: 15 }];
  const up = C.upgradeDayPlan(day, fresh);
  assert.deepStrictEqual(up.quests.map(q => [q.id, q.progress, q.target]), [['review', 100, 274], ['ielts_bai', 0, 1]]);
  assert.strictEqual(up.planV, C.PLAN_V);
});
test('bấm Đi ở bước Học bài: ra bài chưa học đầu tiên lúc bấm; chi tiết đổi theo', () => {
  const step = { kind: 'ielts_bai', href: '#/bai/0', detail: '' };
  assert.strictEqual(C.planStepHref(step, START, { lessonQueue: lessonsOf(5).slice(2) }), '#/bai/2');
  assert.strictEqual(C.planStepHref(step, START, { lessonQueue: [] }), '#/bai/0');
  assert.ok(/Tiếp theo: Bài 2/.test(C.planStepDetail(step, START, { lessonQueue: lessonsOf(5).slice(2) })));
});
test('học đều theo kế hoạch: 133 chủ điểm ngữ pháp học hết trước 30/04/2027 dù bài ôn dồn lên', () => {
  const topics = topicsOf(133);
  let map = {}, k = START, days = {};
  const r = rng(5);
  let maxTarget = 0;
  while (k <= '2027-05-15') {
    const ctx = { vocab: [], state: { days, grammar: map, ielts: {} }, settings: {}, grammarTopics: topics, lessonQueue: [], today: k };
    const g = C.dailyPlan(k, ctx).find(s => s.kind === 'grammar');
    if (g) {
      maxTarget = Math.max(maxTarget, g.target);
      for (let i = 0; i < g.target; i++) {
        const t = C.nextGrammarTopic(topics, map, null, k, g.newN);
        if (!t) break;
        map[t.id] = C.reviewGrammar(C.grammarEntry(t, map, k), r() < 0.75 ? 'up' : false, k);
      }
    }
    if (C.grammarQueue(topics, map, null, k).fresh.length === 0) break;
    k = C.addDays(k, 1);
  }
  assert.ok(k <= '2027-04-30', 'xong ngày ' + k);
  assert.ok(maxTarget <= 6, 'ngày nhiều nhất ' + maxTarget + ' chủ điểm');
});

// ----- Hộp 1 có bước riêng mỗi ngày -----
const vocabOf = (b1, b2, moi) => [].concat(
  Array.from({ length: b1 }, (_, i) => ({ id: 'a' + i, word: 'a' + i, meaning: 'x', status: 'learning', box: 1, due: START })),
  Array.from({ length: b2 }, (_, i) => ({ id: 'b' + i, word: 'b' + i, meaning: 'x', status: 'learning', box: 3, due: START })),
  Array.from({ length: moi || 0 }, (_, i) => ({ id: 'c' + i, word: 'c' + i, meaning: 'x', status: 'new', box: 0, due: '' })));
const vocabPlan = (b1, b2, moi, set) => C.dailyPlan(START, { state: {}, settings: Object.assign({ vocabMinutes: 60, dailyNewWords: 20 }, set || {}), vocab: vocabOf(b1, b2, moi), today: START });
test('hộp 1 thành bước riêng, tổng số từ và số phút vẫn bằng ngân sách từ vựng', () => {
  const p = vocabPlan(90, 120, 30), h = p.find(s => s.id === 'hop1'), r = p.find(s => s.id === 'review');
  const vb = C.vocabPlanFor({ vocab: vocabOf(90, 120, 30), state: {}, settings: { vocabMinutes: 60, dailyNewWords: 20 } }, START);
  assert.strictEqual(h.kind, 'vocab_b1'); assert.strictEqual(h.target, vb.box1Target); assert.strictEqual(h.href, '#/tu-vung/hop-1');
  assert.ok(h.target >= 40, 'hộp 1 ngày này ' + h.target);
  assert.strictEqual(h.target + r.target, vb.reviewTarget + vb.knownTarget);
  assert.ok(Math.abs(h.minutes + r.minutes - vb.reviewMinutes) <= 1.5, h.minutes + '+' + r.minutes + ' so với ' + vb.reviewMinutes);
  assert.ok(p.indexOf(h) < p.indexOf(r));
  assert.strictEqual(C.planSectionOf(h), 'tu-vung');
});
test('không có từ hộp 1 thì không có bước Dọn hộp 1; chỉ có hộp 1 thì không có bước ôn rỗng', () => {
  assert.ok(!vocabPlan(0, 50, 10).some(s => s.id === 'hop1'));
  const p = vocabPlan(12, 0, 0);
  assert.strictEqual(p.find(s => s.id === 'hop1').target, 12);
  assert.ok(!p.some(s => s.id === 'review'));
  assert.ok(/xong là hết hộp 1/.test(p.find(s => s.id === 'hop1').detail));
});
test('ôn hết giờ từ vựng nên không có từ mới: lý do hiện ở bước từ vựng cuối', () => {
  const p = vocabPlan(300, 900, 50, { vocabMinutes: 20 });
  assert.ok(!p.some(s => s.kind === 'vocab_new'));
  const last = p.filter(s => s.kind.startsWith('vocab')).pop();
  assert.ok(/chưa học từ mới/.test(last.detail), last.detail);
});
test('làm từ hộp 1 chỉ cộng vào bước hộp 1; soạn lại giữa ngày giữ chỉ tiêu; đổi bản nhẹ được; không làm trước ngày mai', () => {
  const steps = vocabPlan(90, 120, 30), t0 = steps.find(s => s.id === 'hop1').target;
  let day = { planV: C.PLAN_V, quests: steps };
  day = C.applyEvent(day, 'vocab_b1', 10).day;
  assert.strictEqual(day.quests.find(s => s.id === 'hop1').progress, 10);
  assert.strictEqual(day.quests.find(s => s.id === 'review').progress, 0);
  const again = C.upgradeDayPlan(day, vocabPlan(80, 120, 30));
  assert.deepStrictEqual([again.quests.find(s => s.id === 'hop1').target, again.quests.find(s => s.id === 'hop1').progress], [t0, 10]);
  const light = C.rerollQuest({ planV: C.PLAN_V, quests: vocabPlan(90, 120, 30) }, 'hop1', { settings: SET }).quests.find(s => s.id === 'hop1');
  assert.ok(light.target < t0 && /bản nhẹ/.test(light.label), light.label);
  assert.strictEqual(C.canWorkAhead({ kind: 'vocab_b1', done: true }), false);
});
// ----- Trang Hôm nay: gom bước theo loại việc -----
test('planSections: mỗi bước vào đúng một nhóm, không mất bước, giữ thứ tự trong nhóm', () => {
  const st = (id, kind, group, minutes, more) => Object.assign({ id, kind, group, minutes, target: 1, progress: 0, done: false }, more || {});
  const steps = [st('review', 'vocab', 'ielts', 46, { target: 200, progress: 100 }), st('grammar', 'grammar', 'ielts', 28), st('new', 'vocab_new', 'ielts', 13), st('ielts_bai', 'ielts_bai', 'ielts', 15),
    st('ielts_nghe', 'ielts_nghe', 'ielts', 45, { done: true, progress: 1 }), st('ielts_va', 'ielts_va', 'ielts', 20), st('on_tap', 'on_tap', 'review', 36), st('thesis', 'thesis', 'thesis', 200), st('job', 'dsa', 'job', 60), null];
  const g = C.planSections(steps);
  assert.deepStrictEqual(g.map(x => [x.id, x.steps.map(q => q.id)]), [
    ['tu-vung', ['review', 'new']], ['bai-moi', ['grammar', 'ielts_bai']], ['ky-nang', ['ielts_nghe']], ['sua-on', ['ielts_va', 'on_tap']], ['khoa-luan', ['thesis']], ['di-lam', ['job']]]);
  assert.strictEqual(g[0].minutes, 59);
  assert.strictEqual(g[0].minutesLeft, 23 + 13);
  assert.strictEqual(g[2].minutesLeft, 0);
  assert.strictEqual(g[2].done, 1);
  g.forEach(x => assert.ok(x.label));
  assert.deepStrictEqual(C.planSections(null), []);
});
test('planSections: kế hoạch thật mọi ngày từ 22/12/2026 tới 30/09/2027 đều gom đủ bước, không nhóm trống', () => {
  const topics = topicsOf(133), queue = lessonsOf(60);
  for (let k = START; k <= '2027-09-30'; k = C.addDays(k, 9)) {
    const steps = C.dailyPlan(k, { state: { grammar: {} }, settings: SET, grammarTopics: topics, lessonQueue: queue, vocab: [], today: k });
    const g = C.planSections(steps);
    assert.strictEqual(g.reduce((a, x) => a + x.steps.length, 0), steps.length, k);
    assert.ok(g.every(x => x.steps.length && x.minutes >= 0 && C.PLAN_SECTION_LABEL[x.id]), k);
    assert.strictEqual(new Set(g.map(x => x.id)).size, g.length, k);
  }
});
// ----- Bảng học hết kho với số liệu của từ vựng và kho đề -----
test('coveragePlan: việc ôn trong ngày để riêng, đề không đáp án để riêng, không lẫn vào kho phải học', () => {
  const p = C.coveragePlan([
    { kind: 'vocab', rows: [{ id: 'tu-moi', label: 'Từ mới', unit: 'từ', total: 4000, done: 1000, minPer: 1.2, perDay: 15, finish: '2027-07-09' }, { id: 'hop-1', label: 'Hộp 1', unit: 'từ', total: 60, done: 20, minPer: 0.5, daily: true, perDay: 60 }, { id: 'kiem', total: 0, done: 0, daily: true }] },
    { kind: 'bank', merge: true, id: 'nghe', label: 'Đề Nghe', unit: 'Part', rows: [{ id: 'sach-nghe', total: 100, done: 10, minPer: 12, perDay: 0.7, finish: '2027-09-30' }, { id: 'tu-soan-nghe', total: 8, done: 0, minPer: 12 }, { id: 'khong-dap-an-nghe', total: 24, done: 0, minPer: 12, noKey: true }] },
  ], START, SET);
  assert.deepStrictEqual(p.rows.map(r => r.id), ['tu-moi', 'nghe']);
  assert.deepStrictEqual(p.daily.map(r => [r.id, r.minutes]), [['hop-1', 20]]);
  assert.strictEqual(p.dailyMinutes, 20);
  assert.deepStrictEqual(p.extra.map(r => r.id), ['khong-dap-an-nghe']);
  const n = p.rows[1];
  assert.strictEqual(n.total, 108); assert.strictEqual(n.left, 98); assert.strictEqual(n.finish, '2027-09-30'); assert.strictEqual(n.late, false);
  assert.ok(n.perDay > 0.7 && n.perDay < 2, 'nhịp ' + n.perDay);
  assert.ok(Math.abs(n.minPerDay - n.parts.reduce((a, r) => a + r.minPerDay, 0)) < 1e-9);
});
test('coveragePlan: kho báo không kịp mốc (finish null) thì ghi trễ, cả dòng gộp cũng trễ', () => {
  const rows = [{ id: 'sach-doc', total: 900, done: 0, minPer: 25, perDay: 2, finish: null }];
  assert.strictEqual(C.coveragePlan([{ kind: 'bank', rows }], START, SET).rows[0].late, true);
  const m = C.coveragePlan([{ kind: 'bank', merge: true, id: 'doc', label: 'Đề Đọc', rows: rows.concat([{ id: 'x', total: 1, done: 0, minPer: 5 }]) }], START, SET);
  assert.strictEqual(m.rows[0].late, true);
  assert.deepStrictEqual(m.late, ['doc']);
});
test('coveragePlan: nhóm có nhịp chung (Viết, Nói) tính từ ngày bắt đầu, mỗi ngày một bài trừ ngày thi thử', () => {
  const g = { kind: 'bank', merge: true, id: 'viet', label: 'Đề Viết', unit: 'bài', rate: 6 / 7, from: '2027-01-01', rows: [{ id: 'sach-viet-1', total: 30, done: 0, minPer: 30 }, { id: 'sach-viet-2', total: 30, done: 0, minPer: 50 }] };
  const r = C.coveragePlan([g], START, SET).rows[0];
  assert.strictEqual(r.perWeek, 6);
  assert.strictEqual(r.finish, C.addDays('2027-01-01', 69));
  assert.ok(Math.abs(r.minPerDay - (6 / 7) * 40) < 1e-9);
  assert.ok(r.parts.every(x => x.finish === '' && !x.late), 'từng phần không có ngày xong riêng');
  // qua ngày bắt đầu thì tính từ hôm nay
  assert.strictEqual(C.coveragePlan([g], '2027-03-01', SET).rows[0].finish, C.addDays('2027-03-01', 69));
});
test('coveragePlan: số lạ, nhóm lạ, dòng thiếu trường đều không làm hỏng bảng', () => {
  const p = C.coveragePlan([null, { kind: 'la' }, { kind: 'bank' }, { kind: 'bank', rows: [null, { id: 'a' }, { id: 'b', total: 'x' }, { id: 'c', total: 3, done: -4, minPer: 'k' }] }], START, SET);
  assert.deepStrictEqual(p.rows.map(r => [r.id, r.done, r.left, r.minPerDay]), [['c', 0, 3, 0]]);
});
// ----- Hàng bài học chờ học -----
const IX = {
  ws: [{ id: 'w1', skill: 'writing', title: 'Opinion' }, { id: 's1', skill: 'speaking', title: 'Part 2' }],
  strategies: [{ id: 'l-map', title: 'Map' }, { id: 'r-tfng', title: 'TFNG' }],
  skill: { lessons: [{ id: 'bw1', skill: 'writing', title: 'Câu chủ đề', min: 14, level: { cefr: 'C1', band: [7.5, 8], why: 'x' } }, { id: 'pa1', skill: 'phat-am', title: 'Trọng âm', min: 9 }] },
  errors: [{ id: 'mao-tu', label: 'Mạo từ' }], pron: [{ id: 'p' }],
};
test('lessonQueue: mỗi bài một link đúng trang, bài đã học thì ra khỏi hàng', () => {
  const q = C.lessonQueue({ ielts: {} }, IX);
  assert.deepStrictEqual(q.map(x => [x.id, x.href]), [['w1', '#/ielts/writing/bai-hoc/w1'], ['s1', '#/ielts/speaking/bai-hoc/s1'], ['l-map', '#/ielts/chien-thuat/l-map'], ['r-tfng', '#/ielts/chien-thuat/r-tfng'], ['bw1', '#/ielts/bai-hoc/bw1'], ['pa1', '#/ielts/bai-hoc/pa1'], ['mao-tu', '#/ielts/so-loi/mao-tu']]);
  assert.strictEqual(q.find(x => x.id === 'bw1').min, 14);
  assert.strictEqual(q.find(x => x.id === 'mao-tu').title, 'Mạo từ');
  const ielts = C.skillLessonRecord({ readStrategies: { w1: START, 'r-tfng': START }, errPractice: { 'mao-tu': { day: START, last: 80 } } }, 'bw1', 5, 6, START).ielts;
  assert.deepStrictEqual(C.lessonQueue({ ielts }, IX).map(x => x.id), ['s1', 'l-map', 'pa1']);
  assert.deepStrictEqual(C.lessonQueue(null, null), []);
});
test('lessonQueue khớp lessonWorkload: số bài còn lại hai bên bằng nhau', () => {
  const st = { ielts: { readStrategies: { w1: START } } };
  const left = C.lessonWorkload(st, IX).filter(r => !['ngu-phap', 'phat-am-cau', 'unit-sach'].includes(r.id)).reduce((a, r) => a + r.total - r.done, 0);
  assert.strictEqual(C.lessonQueue(st, IX).length, left);
});
test('bài kỹ năng làm sai: hôm sau vào bước Ôn tập, làm lại trong ngày thì hết đếm', () => {
  const wrong = C.skillLessonRecord({}, 'bw1', 1, 6, START).ielts, k = C.addDays(START, 1);
  assert.deepStrictEqual(C.skillLessonDue(wrong, START), []);
  assert.deepStrictEqual(C.skillLessonDue(wrong, k), ['bw1']);
  const n = C.planReviewCounts({ state: { ielts: wrong }, settings: {} }, k).ielts;
  assert.strictEqual(n, 1);
  assert.deepStrictEqual(C.skillLessonDue(C.skillLessonRecord(wrong, 'bw1', 6, 6, k).ielts, k), []);
});
// ----- Học hết kho: làm đủ kế hoạch mỗi ngày thì mọi chủ điểm và bài học xong trước mốc sẵn sàng -----
test('giả lập 283 ngày: ngữ pháp và bài học học hết trước 30/09/2027, không ngày nào trống', () => {
  const R = f => JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'));
  const idx = R('data/grammar/bai-hoc/muc-luc.json'), topics = C.grammarTagLevels(R('data/grammar/topics.json').topics || R('data/grammar/topics.json'), idx);
  const ix = { grammar: idx, skill: R('data/ielts/bai-hoc/muc-luc.json'), ws: R('data/ielts/lessons.json').lessons, strategies: R('data/ielts/lr-strategies.json').strategies, errors: R('data/ielts/error-lessons.json').lessons };
  const S = { grammar: {}, days: {}, ielts: C.normalizeIelts({}) }, settings = { ieltsReadyDate: '2027-09-30', vocabMinutes: 30 };
  const first = [];
  let doneG = '', doneL = '', worst = 0;
  for (let k = '2026-12-22'; k <= '2027-09-30'; k = C.addDays(k, 1)) {
    const queue = C.lessonQueue(S, ix);
    const p = C.dailyPlan(k, { vocab: [], state: S, grammarTopics: topics, settings, lessonQueue: queue, lessonsToday: 0, today: k });
    const steps = p.quests || p.steps || p;
    assert.ok(steps.length > 0, k + ' không có bước nào');
    worst = Math.max(worst, C.planSections(steps).filter(s => s.id === 'bai-moi').reduce((a, s) => a + s.minutes, 0));
    steps.forEach(s => {
      if (s.kind === 'ielts_bai') queue.slice(0, s.target).forEach(l => {
        if (/^ky-nang/.test(l.kind)) S.ielts = C.skillLessonRecord(S.ielts, l.id, 5, 6, k).ielts;
        else if (l.kind === 'so-loi') S.ielts = C.ieltsErrPracticeRecord(S.ielts, l.id, 5, 5, k);
        else S.ielts.readStrategies[l.id] = k;
      });
      if (s.kind === 'grammar') C.grammarQueue(topics, S.grammar, null, k).fresh.slice(0, s.newN).forEach(x => { first.push(x.topic); S.grammar[x.topic.id] = { n: 1, box: 2, due: C.addDays(k, 3), last: k, first: k }; });
    });
    if (!doneG && !C.grammarQueue(topics, S.grammar, null, k).fresh.length) doneG = k;
    if (!doneL && !C.lessonQueue(S, ix).length) doneL = k;
  }
  assert.ok(doneG && doneG <= '2027-08-31', 'ngữ pháp xong: ' + doneG);
  assert.ok(doneL && doneL <= '2027-08-31', 'bài học xong: ' + doneL);
  assert.ok(worst <= 100, 'phần kiến thức mới có ngày ' + worst + ' phút');
  const rank = t => ({ A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 })[t.lv && t.lv.cefr] || 4.5;
  first.forEach((t, i) => assert.ok(!i || rank(first[i - 1]) <= rank(t), 'thứ tự dễ tới khó sai ở ' + t.id));
});
test('hôm đổi sang kế hoạch có bước Dọn hộp 1: việc đã làm giữ nguyên, từ hộp 1 không bị giao hai lần', () => {
  const day = { planV: 9, quests: [
    { id: 'review', kind: 'vocab', label: 'Ôn 274 từ đến hạn', target: 274, progress: 120, minutes: 46 },
    { id: 'ielts_nghe', kind: 'ielts_nghe', label: 'Nghe chép 30 câu', target: 30, progress: 30, done: true },
    { id: 'ielts_va', kind: 'ielts_va', label: 'Vá lỗi', target: 2, progress: 0 }] };
  const fresh = [
    { id: 'hop1', kind: 'vocab_b1', label: 'Dọn hộp 1: 50 từ hay quên', target: 50, progress: 0, minutes: 22 },
    { id: 'review', kind: 'vocab', label: 'Ôn 104 từ đến hạn', target: 104, progress: 0, minutes: 17 },
    { id: 'ielts_nghe', kind: 'ielts_nghe', label: 'Nghe chép 30 câu', target: 30, progress: 0 },
    { id: 'ielts_va', kind: 'ielts_va', label: 'Vá lỗi', target: 2, progress: 0 }];
  const up = C.upgradeDayPlan(day, fresh), q = id => up.quests.find(x => x.id === id);
  assert.deepStrictEqual([q('hop1').target, q('hop1').progress], [50, 0]);
  assert.deepStrictEqual([q('review').target, q('review').progress, q('review').label], [224, 120, 'Ôn 224 từ đến hạn']);
  assert.strictEqual(q('ielts_nghe').done, true);
  // soạn lại lần nữa trong ngày: bước hộp 1 đã có sẵn nên chỉ tiêu ôn đứng yên
  const again = C.upgradeDayPlan(up, fresh.map(x => (x.id === 'review' ? Object.assign({}, x, { target: 60 }) : x)));
  assert.strictEqual(again.quests.find(x => x.id === 'review').target, 224);
  // đã ôn xong hết ở bản cũ thì vẫn là xong
  const full = C.upgradeDayPlan({ planV: 9, quests: [{ id: 'review', kind: 'vocab', label: 'Ôn 274 từ đến hạn', target: 274, progress: 274, done: true }] }, fresh);
  assert.strictEqual(full.quests.find(x => x.id === 'review').done, true);
});
test('Giảm một nửa: nhãn ghi đúng số việc mới, bước 1 việc không mất lượt đổi', () => {
  const step = (id, target, label, more) => Object.assign({ id, kind: id, target, progress: 0, minutes: 20, xp: 40, label }, more);
  const day = q => ({ planV: 10, rerolled: false, quests: [q] });
  const light = q => C.rerollQuest(day(q), q.id).quests[0];
  assert.deepStrictEqual([light(step('ielts_nghe', 30, 'Nghe chép hoặc nhại theo: 30 câu')).label, light(step('ielts_nghe', 30, 'Nghe chép hoặc nhại theo: 30 câu')).minutes], ['Nghe chép hoặc nhại theo: 15 câu (bản nhẹ)', 10]);
  assert.strictEqual(light(step('ielts_yeu', 2, 'Sửa điểm yếu: 2 việc của lộ trình')).label, 'Sửa điểm yếu: 1 việc của lộ trình (bản nhẹ)');
  assert.strictEqual(light(step('ielts_va', 2, 'Vá lỗi: Chia động từ và 1 kiểu nữa')).label, 'Vá lỗi: Chia động từ (bản nhẹ)');
  assert.strictEqual(light(step('ielts_s', 3, 'Nói hằng ngày: Part 1, 2 và 3 có ghi âm', { suggestedKind: 'daily3' })).label, 'Nói hằng ngày: 1 Part có ghi âm (bản nhẹ)');
  assert.strictEqual(light(step('on_tap_ie', 9, 'Ôn tập IELTS: làm lại 9 mục tới hạn')).label, 'Ôn tập IELTS: làm lại 4 mục tới hạn (bản nhẹ)');
  assert.strictEqual(light(step('grammar', 2, 'Ngữ pháp: học 1 bài mới, ôn 1 chủ điểm', { minutes: 28 })).minutes, 14);
  const one = day(step('ielts_doc', 1, 'Luyện đọc'));
  assert.strictEqual(C.rerollQuest(one, 'ielts_doc'), one, 'bước 1 việc: giữ nguyên ngày, không tốn lượt đổi');
  assert.strictEqual(C.canLighten(step('ielts_doc', 1, 'x')), false);
  assert.strictEqual(C.canLighten(step('job', 1, 'x')), true);
});
console.log('\n' + pass + ' đạt, ' + fail + ' lỗi');
if (fail) process.exit(1);
