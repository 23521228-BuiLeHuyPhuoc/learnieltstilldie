// node tests/dinh-muc.test.js: unit sách vào lịch, bài cụ thể của từng bước, định mức hôm nay, dồn việc sang ngày sau (24/12)
const assert = require('assert');
const C = require('../js/core.js');
const BU = require('../server/book-units.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const K = '2027-01-05';
const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
// Mọi sách trong bảng unit như đang có trên máy (tên file là phần tên mà bảng nhận ra)
const NAMES = ['Cambridge Grammar for IELTS - Hopkins and Cullen', 'Advanced Grammar in Use - 4th edition - Martin Hewings', 'Cambridge Vocabulary for IELTS Advanced - Pauline Cullen', 'English Vocabulary in Use Advanced - 3rd edition',
  'English Collocations in Use Advanced - 2nd edition', 'English Idioms in Use Advanced - 2nd edition', 'English Phrasal Verbs in Use Advanced - 2nd edition', 'English Pronunciation in Use Advanced - Martin Hewings', 'Reading for IELTS', 'Speaking for IELTS',
  'Writing for IELTS', 'The Official Cambridge Guide to IELTS', 'Complete IELTS Bands 6.5-7.5 - Student Book', 'Mindset for IELTS Level 3 - Student Book', 'Listening for IELTS'];
const BOOKS = BU.bookUnitsFor([{ name: 'S', pdfs: NAMES.map(n => ({ rel: 'x/' + n + '.pdf' })) }], null);
const small = [{ key: 'aa', short: 'Sách A', pdf: 'a.pdf', units: [{ n: 1, title: 'Một', page: 10, to: 11 }, { n: 2, title: 'Hai', page: 12, to: 19 }] }, { key: 'bb', short: 'Sách B', pdf: 'b.pdf', units: [{ n: 1, title: 'Ba', page: 5, to: 6, sids: ['g-np1'] }, { n: 2, title: 'Nghe', page: 7, to: 7, phan: { mac: 'nghe', bang: 0 } }] }];
const unit = (day, phan, prev) => Object.assign({ box: 2, due: '2027-03-01', n: 1, day }, phan ? { phan } : {}, prev ? { prev } : {});

// ----- Tủ sách -----
t('mọi cuốn có trong bảng đều ra unit có số trang, số phút và đường mở', () => {
  assert.ok(BOOKS.length >= 11, 'chỉ nhận ra ' + BOOKS.length + ' cuốn');
  const xs = C.bookUnitList({}, BOOKS);
  assert.ok(xs.length > 500, String(xs.length));
  xs.forEach(x => assert.ok(x.min >= 5 && x.min <= 80 && /^#\/ielts\/sach\?f=/.test(x.href) && x.name, JSON.stringify(x)));
});
t('unit làm một phần thì chưa xong, đủ phần thì xong; unit chỉ có bài nghe mà không có băng để làm thêm', () => {
  const bk = [{ key: 'aa', short: 'A', pdf: 'a.pdf', units: [{ n: 1, title: 'x', page: 1, to: 2, phan: { mac: 'doc', trang: { 2: 'viet' } } }] }];
  const need = C.btNeedAll(bk[0].units[0].phan, 1, 2);
  assert.ok(need.length === 2, JSON.stringify(need));
  const one = C.bookUnitList({ units: { 'aa:1': unit(K, [need[0]]) } }, bk)[0], all = C.bookUnitList({ units: { 'aa:1': unit(K, need) } }, bk)[0];
  assert.deepStrictEqual([one.done, one.part, one.fresh], [false, true, '']);
  assert.deepStrictEqual([all.done, all.part, all.fresh], [true, false, K]);
  // Hôm qua làm một phần, hôm nay làm nốt: tính là xong hôm nay. Ôn lại unit đã xong từ trước: không tính thêm
  assert.strictEqual(C.bookUnitList({ units: { 'aa:1': unit(K, need, unit('2027-01-04', [need[0]])) } }, bk)[0].fresh, K);
  assert.strictEqual(C.bookUnitList({ units: { 'aa:1': unit(K, need, unit('2027-01-04', need)) } }, bk)[0].fresh, '');
  assert.deepStrictEqual(C.bookUnitList({}, small).map(x => x.extra), [false, false, false, true]);
});
t('thứ tự: unit của bài hôm nay trước, rồi unit làm dở, rồi mọi cuốn tiến đều', () => {
  const xs = C.bookUnitList({}, BOOKS), order = C.bookOrder(xs, ['evu:50']);
  assert.strictEqual(order[0].id, 'evu:50');
  // Đi được một nửa hàng thì cuốn nào cũng xong khoảng một nửa
  const half = new Set(order.slice(1, Math.round(order.length / 2)).map(x => x.id));
  C.bookProgress(xs).filter(b => b.total > 8).forEach(b => {
    const r = xs.filter(x => x.key === b.key && half.has(x.id)).length / b.total;
    assert.ok(r > 0.42 && r < 0.58, b.key + ' ' + r.toFixed(2));
  });
});
t('làm đủ phần mỗi ngày thì mọi unit của mọi cuốn xong trước 31/08/2027, ngày nào cũng vừa sức', () => {
  const units = {};
  let k = '2027-01-01', days = 0;
  const mins = [], total = C.bookUnitList({}, BOOKS).filter(x => !x.extra).length;
  for (;;) {
    const xs = C.bookUnitList({ units }, BOOKS), s = C.bookStep(xs, k, {}, {});
    if (!s) break;
    assert.ok(s.target >= 1 && s.target <= C.COVER_RULES.sach.max && s.units.length === s.target, k + ' ' + s.target);
    mins.push(s.minutes);
    s.units.forEach(id => { units[id] = unit(k); });
    k = C.addDays(k, 1);
    assert.ok(++days < 400, 'không hết');
  }
  assert.ok(Object.keys(units).length === total && k <= '2027-09-01', 'xong ngày ' + k + ', ' + Object.keys(units).length + '/' + total);
  const avg = sum(mins, x => x) / mins.length;
  assert.ok(Math.max(...mins) <= avg * 2, 'ngày nặng nhất ' + Math.max(...mins) + ' phút, trung bình ' + Math.round(avg));
});
t('bỏ lỡ ba tháng thì mỗi ngày nhiều hơn, chạm trần thì báo ngày xong thật', () => {
  const xs = C.bookUnitList({}, BOOKS), a = C.bookStep(xs, '2027-01-01', {}, {}), b = C.bookStep(xs, '2027-04-01', {}, {}), c = C.bookStep(xs, '2027-08-20', {}, {});
  assert.ok(b.minutes > a.minutes, a.minutes + ' ' + b.minutes);
  assert.strictEqual(c.target, C.COVER_RULES.sach.max);
  assert.ok(/31\/08\/2027/.test(a.detail) && /xong khoảng \d\d\/\d\d\/202\d/.test(c.detail) && !/31\/08\/2027/.test(c.detail), c.detail);
});
t('khởi động mỗi ngày một unit, trừ khi bài học hôm nay cần nhiều hơn; unit của bài học luôn có mặt', () => {
  const xs = C.bookUnitList({}, small);
  assert.strictEqual(C.bookStep(xs, '2026-12-25', {}, { warm: true }).target, 1);
  const s = C.bookStep(xs, '2026-12-25', {}, { warm: true, must: ['aa:2', 'bb:1'], first: ['aa:2', 'bb:1'] });
  assert.deepStrictEqual([s.target, s.units], [2, ['aa:2', 'bb:1']]);
  assert.strictEqual(C.bookStep(C.bookUnitList({ units: { 'aa:1': unit(K), 'aa:2': unit(K), 'bb:1': unit(K) } }, small), K, {}, {}), null, 'hết sách thì không còn bước');
});
t('soạn lại giữa ngày: unit làm xong hôm nay vẫn nằm trong phần của hôm nay', () => {
  const xs = C.bookUnitList({}, BOOKS), a = C.bookStep(xs, K, {}, {}), done = { [a.units[0]]: unit(K) };
  const b = C.bookStep(C.bookUnitList({ units: done }, BOOKS), K, {}, {});
  assert.strictEqual(b.target, a.target);
  assert.ok(!b.units.includes(a.units[0]));
});
t('bước sách tự tính theo unit đã làm, xong thì đánh dấu một lần', () => {
  const xs = C.bookUnitList({}, small), day = { quests: [Object.assign(C.bookStep(xs, K, {}, { must: ['aa:2', 'bb:1'], first: ['aa:2', 'bb:1'] })), { id: 'x', done: true }] };
  assert.strictEqual(C.syncBookStep(day, xs, K).changed, false);
  const r1 = C.syncBookStep(day, C.bookUnitList({ units: { 'bb:1': unit(K) } }, small), K);
  assert.deepStrictEqual([r1.day.quests[0].progress, r1.completedStep], [1, null]);
  const r2 = C.syncBookStep(r1.day, C.bookUnitList({ units: { 'bb:1': unit(K), 'aa:2': unit(K) } }, small), K);
  assert.ok(r2.completedStep && r2.fullDay && r2.day.full);
  assert.strictEqual(C.syncBookStep(r2.day, xs, K).changed, false, 'xong rồi thì thôi');
});

// ----- Bài cụ thể của từng bước -----
const lessons = [{ id: 'l1', kind: 'chien-thuat', title: 'Bài 1', href: '#/1', min: 15 }, { id: 'l2', kind: 'dang-de', title: 'Bài 2', href: '#/2', min: 12 }, { id: 'l3', kind: 'chien-thuat', title: 'Bài 3', href: '#/3' }];
const topics = ['np1', 'np2', 'np3'].map(id => ({ id, title: 'Chủ điểm ' + id, group: 'g', level: null, rule: '' }));
const ctx = o => Object.assign({ state: {}, settings: {}, vocab: [], grammarTopics: topics, lessonQueue: lessons, lessonsToday: 0, bookUnits: small, pre: null }, o);
t('bài học, ngữ pháp, unit: ra đúng bài đang tới lượt, bớt phần đã xong', () => {
  const c = ctx();
  assert.deepStrictEqual(C.stepItems({ kind: 'ielts_bai', target: 2, progress: 0 }, K, c).map(x => x.key), ['bai:l1', 'bai:l2']);
  assert.deepStrictEqual(C.stepItems({ kind: 'ielts_bai', target: 2, progress: 1 }, K, c).length, 1);
  assert.deepStrictEqual(C.stepItems({ kind: 'ielts_bai', target: 2, progress: 2, done: true }, K, c), []);
  assert.deepStrictEqual(C.stepItems({ kind: 'grammar', target: 2, newN: 2, progress: 0 }, K, c).map(x => x.key), ['np:np1', 'np:np2']);
  assert.deepStrictEqual(C.stepItems({ kind: 'ielts_sach', target: 2, progress: 0, units: ['aa:2', 'bb:1'] }, K, c).map(x => x.name), ['Sách A, Unit 2', 'Sách B, Unit 1']);
  const c2 = ctx({ state: { ielts: { units: { 'aa:2': unit(K) } } } });
  assert.deepStrictEqual(C.stepItems({ kind: 'ielts_sach', target: 2, progress: 1, units: ['aa:2', 'bb:1'] }, K, c2).map(x => x.key), ['unit:bb:1']);
});
t('luyện đọc: bài có sẵn chưa làm; hết thì ghi là bài AI soạn mới, chưa có mã để quét', () => {
  const set = (id, t) => ({ id, title: 'Bài ' + id, t, paras: [], hunt: [], gist: [] });
  const st = { ielts: { rSets: { a: set('a', 2), b: set('b', 1) }, rRuns: [{ id: 'r1', set: 'b', t: 5, day: '2027-01-02', gist: {}, hunt: {}, ok: 1, n: 1 }] } };
  const xs = C.stepItems({ kind: 'ielts_doc', target: 2, progress: 0, href: '#/ielts/doc' }, K, ctx({ state: st }));
  assert.deepStrictEqual(xs.map(x => x.key), ['doc:a', '']);
});
t('danh sách bài cần quét từ: mỗi bài một lần, bỏ bài chưa có mã', () => {
  const qs = [{ kind: 'ielts_bai', target: 2 }, { kind: 'ielts_bai', target: 1 }, { kind: 'ielts_doc', target: 1 }, { kind: 'kotlin', target: 2 }];
  assert.deepStrictEqual(C.preJobs(qs, K, ctx()).map(x => x.key), ['bai:l1', 'bai:l2']);
});
t('soạn lại danh sách: giữ kết quả đã quét, bỏ bài không còn trong kế hoạch, giữ bài mở ngoài kế hoạch', () => {
  const pre = { day: K, jobs: [{ key: 'bai:l1', plan: 1, words: [['steady', 'B2']] }, { key: 'bai:cu', plan: 1, words: [] }, { key: 'lr:x#0', words: [['ban', 'B2']] }] };
  const r = C.preKeep(pre, [{ key: 'bai:l1', kind: 'bai', name: 'Bài 1', href: '#/1' }, { key: 'bai:l2', kind: 'bai', name: 'Bài 2', href: '#/2' }], K);
  assert.deepStrictEqual(r.jobs.map(j => [j.key, !!j.words]), [['bai:l1', true], ['bai:l2', false], ['lr:x#0', true]]);
  assert.deepStrictEqual(C.preKeep(pre, [], '2027-01-06').jobs, [], 'sang ngày mới thì quét lại từ đầu');
});

// ----- Định mức -----
t('định mức: mỗi loại việc cần mấy, xong mấy, tên bài; việc Sự nghiệp không lẫn vào', () => {
  const qs = [{ id: 'vocab_b1', kind: 'vocab_b1', target: 40, progress: 10, minutes: 40 }, { id: 'ielts_bai', kind: 'ielts_bai', target: 2, progress: 1, minutes: 30, href: '#/ielts/bai-hoc' }, { id: 'ielts_w', kind: 'ielts_w', target: 1, progress: 0, minutes: 50 }, { id: 'ielts_doc', kind: 'ielts_doc', target: 1, done: true }, { id: 'kotlin', kind: 'kotlin', target: 2 }];
  const r = C.dayNorm(qs, q => C.stepItems(q, K, ctx()));
  assert.deepStrictEqual(r.map(x => x.id), ['tu', 'bai', 'de']);
  assert.deepStrictEqual([r[0].parts[0].done, r[0].parts[0].need, r[0].minutes], [10, 40, 30]);
  assert.deepStrictEqual([r[1].names.map(x => x.name), r[1].minutes, r[1].finished], [['Bài 1'], 15, false]);
  assert.deepStrictEqual(r[2].parts.map(x => [x.unit, x.done, x.need]), [['bài viết', 0, 1], ['bài đọc', 1, 1]]);
  // Mỗi loại bài giữ tên bài riêng, để dòng Luyện đề không cắt mất bài viết, bài nói; đã giảm một nửa thì không kể phần dồn nữa
  const many = C.dayNorm([{ id: 'a', kind: 'ielts', target: 6, carry: 3 }, { id: 'b', kind: 'ielts_w', target: 1, carry: 1, light: true }], q => (q.kind === 'ielts' ? [1, 2, 3, 4, 5, 6] : ['viết']).map(n => ({ name: 'Bài ' + n })))[0];
  assert.deepStrictEqual(many.parts.map(x => [x.names.length, x.carry]), [[6, 3], [1, 0]]);
  assert.strictEqual(many.names.length, 7);
});
t('trong một bài học: việc nào hôm nay, việc nào để sau, việc nào làm thêm', () => {
  const l = { id: 'w1-line', skill: 'writing', task: 1, type: 'line', title: 'Line graph' };
  const guide = [{ unit: 'collinsW:2', book: 'Collins', title: 'Unit 2', pickWhy: 'chua-lam' }, { unit: 'evu:9', book: 'EVU', title: 'Unit 9', pickWhy: 'chua-lam' }, { unit: 'evu:10', book: 'EVU', title: 'Unit 10', pickWhy: 'chua-lam' }];
  const by = xs => Object.fromEntries(xs.map(x => [x.id, x.when]));
  // Trong khởi động chưa có bước viết bài mỗi ngày
  const a = C.lessonTasks(l, { today: '2026-12-25', quests: [{ kind: 'ielts_sach', units: ['collinsW:2'] }], guide, preLeft: 9, preTotal: 12, run: {} });
  assert.deepStrictEqual(by(a), { tu: 'hom-nay', doc: 'hom-nay', bt: 'hom-nay', bt3: 'sau', de: 'them' });
  assert.ok(/9 từ/.test(a[0].label) && /01\/01\/2027/.test(a.find(x => x.id === 'de').sub), JSON.stringify(a));
  const b = C.lessonTasks(l, { today: K, quests: [{ kind: 'ielts_sach', units: ['collinsW:2', 'evu:9'] }, { kind: 'ielts_w', suggestedKind: 'task1', label: 'IELTS Writing: viết 1 bài Task 1' }], guide, run: { read: true } });
  assert.deepStrictEqual(by(b), { doc: 'hom-nay', bt: 'hom-nay', bt2: 'hom-nay', bt3: 'sau', de: 'hom-nay' });
  assert.ok(b[0].done && /IELTS Writing/.test(b.find(x => x.id === 'de').sub));
  // Bước viết hôm nay là Task 2 thì bài Task 1 để ngày khác
  assert.strictEqual(by(C.lessonTasks(l, { today: K, quests: [{ kind: 'ielts_w', suggestedKind: 'task2' }], guide: guide.slice(0, 1), run: {} })).de, 'sau');
  // Không có unit sách lẫn đề mẫu thì chấm một bài luyện đề là cách duy nhất để xong bài học, nên nó là việc hôm nay
  const only = C.lessonTasks(l, { today: K, quests: [{ kind: 'ielts_w', suggestedKind: 'task2' }], guide: [], run: {} }).find(x => x.id === 'de');
  assert.ok(only.when === 'hom-nay' && /web tính xong bài học/.test(only.sub), JSON.stringify(only));
});
t('bài kỹ năng, ngữ pháp có bài tập ngay cuối bài: đọc, làm bài tập là đủ, unit sách cùng bài để web giao dần', () => {
  const l = { id: 'np-1', skill: 'grammar', title: 'Bare infinitive' }, guide = [{ unit: 'evu:9', book: 'EVU', title: 'Unit 9', pickWhy: 'chua-lam' }, { unit: 'evu:10', book: 'EVU', title: 'Unit 10', pickWhy: 'chua-lam' }];
  const xs = C.lessonTasks(l, { today: K, quests: [{ kind: 'ielts_sach', units: ['evu:9'] }], guide, quiz: { n: 8, done: false }, run: {} });
  assert.deepStrictEqual(xs.map(x => [x.id, x.when, x.done]), [['doc', 'hom-nay', false], ['bt', 'hom-nay', false], ['bt2', 'hom-nay', false], ['bt3', 'sau', false]]);
  assert.ok(/8 câu/.test(xs[1].label));
  assert.deepStrictEqual(C.lessonTasks(l, { today: K, quests: [], guide: [], quiz: { n: 8, done: true }, run: {} }).map(x => x.done), [true, true]);
});
t('có đề mẫu chính thức: không có unit sách thì làm đề mẫu, có unit sách thì đề mẫu là phần làm thêm', () => {
  const l = { id: 'r-tfng', skill: 'reading', type: 'tfng', title: 'TFNG' }, mau = { n: 3, done: false };
  const when = (g, id) => (C.lessonTasks(l, { today: K, quests: [], guide: g, mau, run: {} }).find(x => x.id === id) || {}).when;
  assert.strictEqual(when([], 'mau'), 'hom-nay');
  assert.strictEqual(when([{ unit: 'collinsR:2', book: 'Collins', title: 'Unit 2', pickWhy: 'chua-lam' }], 'mau'), 'them');
});

// ----- Dồn việc -----
const D = (quests, o) => Object.assign({ quests }, o);
t('phần chưa làm hôm qua cộng vào hôm nay, tối đa gấp đôi, phần dư chờ ngày kế', () => {
  const days = { '2027-01-03': D([{ kind: 'ielts_nghe', target: 30, progress: 0 }]), '2027-01-04': D([{ kind: 'ielts_nghe', target: 60, carry: 30, progress: 10 }]) };
  const debt = C.planDebt(days, K);
  assert.deepStrictEqual(debt.ielts_nghe, { n: 50, day: '2027-01-04', skill: '' });
  const [q] = C.carrySteps([{ id: 'ielts_nghe', kind: 'ielts_nghe', target: 30, progress: 0, minutes: 45, label: 'Nghe chép hoặc nhại theo: 30 câu', xp: 30 }], debt, {});
  assert.deepStrictEqual([q.target, q.carry, q.owe, q.minutes, q.label], [60, 30, 20, 90, 'Nghe chép hoặc nhại theo: 60 câu']);
});
t('làm bù xong thì hết nợ; làm dư không thành số âm', () => {
  const days = { '2027-01-03': D([{ kind: 'ielts_doc', target: 1, progress: 0 }]), '2027-01-04': D([{ kind: 'ielts_doc', target: 2, carry: 1, progress: 2, done: true }]) };
  assert.deepStrictEqual(C.planDebt(days, K), {});
  assert.deepStrictEqual(C.planDebt({ '2027-01-04': D([{ kind: 'kotlin', target: 2, progress: 0 }]) }, K).kotlin.n, 2);
});
t('ngày không mở web không có kế hoạch nên không đẻ thêm nợ; nợ tối đa 7 ngày; ngày trước 24/12 không tính', () => {
  const days = { '2026-12-20': D([{ kind: 'ielts_doc', target: 1, progress: 0 }]) };
  assert.deepStrictEqual(C.planDebt(days, '2026-12-25'), {});
  for (let i = 0; i < 12; i++) days[C.addDays('2026-12-24', i)] = D([{ kind: 'ielts_doc', target: i ? 2 : 1, carry: i ? 1 : 0, progress: 0 }]);
  assert.strictEqual(C.planDebt(days, K).ielts_doc.n, 7);
});
t('từ mới dồn không vượt số từ trong Cài đặt; ngữ pháp chỉ dồn bài mới', () => {
  const days = { '2027-01-04': D([{ kind: 'vocab_new', target: 15, progress: 4 }, { kind: 'grammar', target: 4, newN: 2, progress: 1, label: '' }]) };
  const debt = C.planDebt(days, K);
  assert.deepStrictEqual([debt.vocab_new.n, debt.grammar.n], [11, 1]);
  const r = C.carrySteps([{ kind: 'vocab_new', target: 16, label: 'Học 16 từ mới', minutes: 20 }, { kind: 'grammar', target: 3, newN: 1, label: 'Ngữ pháp: học 1 bài mới, ôn 2 chủ điểm', minutes: 36 }], debt, { vocabCap: 20, topicsLeft: 50 });
  assert.deepStrictEqual([r[0].target, r[0].carry, r[0].label], [20, 4, 'Học 20 từ mới']);
  assert.deepStrictEqual([r[1].target, r[1].newN, r[1].label, r[1].minutes], [4, 2, 'Ngữ pháp: học 2 bài mới, ôn 2 chủ điểm', 56]);
});
t('đề Nghe chưa làm không cộng vào ngày Đọc; không vượt phần còn lại của tuần', () => {
  const debt = C.planDebt({ '2027-01-04': D([{ kind: 'ielts', suggestedKind: 'listening', target: 4, unit: 'Part', progress: 1 }]) }, K);
  const st = sk => ({ kind: 'ielts', suggestedKind: sk, target: 4, unit: sk === 'reading' ? 'Passage' : 'Part', minutes: 80, label: 'IELTS: làm 4 Part tự soạn' });
  assert.strictEqual(C.carrySteps([st('reading')], debt, { lrRest: 9 })[0].carry, undefined);
  assert.strictEqual(C.carrySteps([st('listening')], debt, { lrRest: 9 })[0].target, 7);
  assert.strictEqual(C.carrySteps([st('listening')], debt, { lrRest: 5 })[0].target, 5);
});
t('"Bỏ phần dồn": về định mức của ngày, soạn lại kế hoạch không cộng lại, mai không đòi nữa', () => {
  const day = D([{ id: 'ielts_nghe', kind: 'ielts_nghe', target: 60, carry: 30, carryDay: '2027-01-04', owe: 20, progress: 5, minutes: 90, label: 'Nghe chép: 60 câu' }]);
  const d2 = C.dropCarry(day, 'ielts_nghe'), q = d2.quests[0];
  assert.deepStrictEqual([q.target, q.progress, q.carry, q.owe, q.label, q.minutes], [30, 5, undefined, undefined, 'Nghe chép: 30 câu', 45]);
  const days = { '2027-01-04': D([{ kind: 'ielts_nghe', target: 30, progress: 0 }]), [K]: d2 };
  assert.deepStrictEqual(C.planDebt(days, K), {});
  assert.strictEqual(C.planDebt(Object.assign({}, days), '2027-01-06').ielts_nghe.n, 25, 'chỉ còn phần chưa làm của ngày 05/01');
});
t('giảm một nửa: phần đã giảm không thành nợ', () => {
  const day = C.rerollQuest(D([{ id: 'ielts_nghe', kind: 'ielts_nghe', target: 30, progress: 0, minutes: 45, label: 'Nghe chép: 30 câu' }]), 'ielts_nghe');
  assert.strictEqual(C.planDebt({ '2027-01-04': day }, K).ielts_nghe.n, 15);
});
t('kế hoạch thật: bước mới có mặt, nợ được cộng, soạn lại giữa ngày giữ nguyên', () => {
  const days = { '2027-01-04': D([{ kind: 'ielts_bai', target: 1, progress: 0 }, { kind: 'ielts_sach', target: 1, progress: 0 }]) };
  const c = ctx({ state: { days }, lessonQueue: Array.from({ length: 40 }, (_, i) => ({ id: 'b' + i, kind: 'ky-nang-viet', title: 'B' + i, href: '#/b' + i, min: 10 })), bookUnits: BOOKS });
  const a = C.dailyPlan(K, c), q = kd => a.find(x => x.kind === kd);
  assert.strictEqual(a[0].kind, 'vocab_pre');
  assert.ok(q('ielts_bai').carry === 1 && q('ielts_bai').label.includes(q('ielts_bai').target + ' bài'), JSON.stringify(q('ielts_bai')));
  assert.ok(q('ielts_sach').carry === 1 && q('ielts_sach').units.length === q('ielts_sach').target && q('ielts_sach').carryDay === '2027-01-04', JSON.stringify(q('ielts_sach')));
  const day = { planV: C.PLAN_V, quests: a.map(x => (x.kind === 'ielts_bai' ? Object.assign({}, x, { progress: 1 }) : x)) };
  c.state.days[K] = day; c.lessonsToday = 1; c.lessonQueue = c.lessonQueue.slice(1);
  const b = C.upgradeDayPlan(day, C.dailyPlan(K, c));
  assert.deepStrictEqual(b.quests.map(x => [x.kind, x.target, x.progress || 0, x.carry || 0]), day.quests.map(x => [x.kind, x.target, x.progress || 0, x.carry || 0]));
});
t('tắt trong Cài đặt hoặc trang không truyền kết quả quét thì không có bước học từ trước', () => {
  assert.ok(!C.dailyPlan(K, ctx({ settings: { preVocab: false } })).some(q => q.kind === 'vocab_pre'));
  // Tắt giữa ngày: bước đang dở rời kế hoạch, bước đã xong thì còn
  const off = C.dailyPlan(K, ctx({ settings: { preVocab: false } })), was = done => ({ planV: C.PLAN_V, quests: [{ id: 'vocab_pre', kind: 'vocab_pre', label: 'Học trước 9 từ', target: 9, progress: done ? 9 : 4, done }] });
  assert.ok(!C.upgradeDayPlan(was(false), off).quests.some(q => q.kind === 'vocab_pre'));
  assert.ok(C.upgradeDayPlan(was(true), off).quests.some(q => q.kind === 'vocab_pre' && q.done));
  // Bật lại giữa ngày: bước vào kế hoạch với đúng số từ đã học, không về 0; học hết rồi thì xong luôn
  const pre = { day: K, jobs: [{ key: 'a', words: [['steady', 'B2'], ['ban', 'B2']] }] }, noStep = { planV: C.PLAN_V, quests: off };
  const back = voc => C.upgradeDayPlan(noStep, C.dailyPlan(K, ctx({ pre, vocab: voc }))).quests.find(q => q.kind === 'vocab_pre');
  const half = back([{ id: 'steady', word: 'steady', status: 'new', box: 1, pre: K }]), all = back(['steady', 'ban'].map(w => ({ id: w, word: w, status: 'new', box: 1, pre: K })));
  assert.deepStrictEqual([half.progress, half.target, !!half.done, all.progress, !!all.done], [1, 2, false, 2, true]);
  assert.ok(!C.dailyPlan(K, ctx({ pre: undefined })).some(q => q.kind === 'vocab_pre'));
});

// ----- Bước học từ trước -----
const W = (word, o) => Object.assign({ id: word, word, status: 'new', box: 1 }, o);
t('bước học từ trước: đang quét thì chờ, quét xong đếm từ, hết từ thì xong', () => {
  assert.ok(C.preStep(null, [], K).cho);
  const pre = { day: K, jobs: [{ key: 'a', words: [['steady', 'B2'], ['ban', 'B2']] }, { key: 'b' }] };
  assert.ok(C.preStep(pre, [], K).cho && C.preStep(pre, [], K).target === 2);
  pre.jobs[1].words = [['ban', 'B2']];
  const a = C.preStep(pre, [], K);
  assert.deepStrictEqual([a.cho, a.target, a.progress, a.done], [undefined, 2, 0, undefined]);
  const b = C.preStep(pre, [W('steady', { pre: K }), W('ban', { status: 'known', pre: K })], K);
  assert.deepStrictEqual([b.target, b.progress, b.done], [2, 2, true]);
  const c = C.preStep({ day: K, jobs: [{ key: 'a', words: [] }] }, [], K);
  assert.ok(c.done && c.xp === 0, 'không có từ nào thì tự xong, không cộng điểm');
});
t('bước học từ trước cập nhật sống, xong rồi thì không mở lại khi mở thêm bài', () => {
  const pre = { day: K, jobs: [{ key: 'a', words: [['steady', 'B2']] }] }, day = { quests: [C.preStep(null, [], K), { id: 'x', done: true }] };
  const r = C.syncPreStep(day, pre, [], K);
  assert.ok(r.changed && r.day.quests[0].target === 1 && !r.completedStep);
  assert.strictEqual(C.syncPreStep(r.day, pre, [], K).changed, false);
  const r2 = C.syncPreStep(r.day, pre, [W('steady', { pre: K })], K);
  assert.ok(r2.completedStep && r2.fullDay);
  pre.jobs.push({ key: 'moi', words: [['ban', 'B2']] });
  assert.strictEqual(C.syncPreStep(r2.day, pre, [W('steady', { pre: K })], K).changed, false);
});
t('bước học từ trước nằm ở khu Từ vựng, không giảm một nửa được, không tính làm trước ngày mai', () => {
  assert.strictEqual(C.planSectionOf({ kind: 'vocab_pre' }), 'tu-vung');
  assert.strictEqual(C.planSectionOf({ kind: 'ielts_sach' }), 'bai-moi');
  assert.ok(!C.canLighten({ kind: 'vocab_pre', target: 40 }));
});
// ----- Bổ sung 24/12: phần unit, bảng rút gọn, bài của từng bước, Tủ sách -----
t('làm thêm phần của unit đã học: ghi phần mới và ngày làm đủ, không đổi hộp và ngày học', () => {
  const st = { units: { 'aa:1': unit('2027-01-01', ['doc']), 'aa:2': unit('2027-01-01') } }, a = C.ieltsUnitAddPhan(st, 'aa:1', ['viet'], K), e = a.units['aa:1'];
  assert.deepStrictEqual([e.phan.slice().sort(), e.phanDay, e.day, e.box, e.due], [['doc', 'viet'], K, '2027-01-01', 2, '2027-03-01']);
  assert.strictEqual(C.ieltsUnitAddPhan(a, 'aa:1', ['viet'], '2027-01-06').units['aa:1'].phanDay, K, 'phần cũ làm lại thì không đổi ngày');
  assert.strictEqual(C.ieltsUnitAddPhan(st, 'aa:2', ['viet'], K).units['aa:2'].phan, undefined, 'unit đã xong cả bài thì thôi');
  assert.strictEqual(C.ieltsUnitAddPhan(st, 'zz:9', ['viet'], K).units['zz:9'], undefined);
  const bk = [{ key: 'aa', short: 'A', pdf: 'a.pdf', units: [{ n: 1, title: 'x', page: 1, to: 2, phan: { mac: 'doc', trang: { 2: 'viet' } } }] }];
  assert.strictEqual(C.bookUnitList(a, bk)[0].fresh, K, 'hôm nay làm nốt phần còn lại: tính vào phần sách của hôm nay');
});
t('bảng sách rút gọn để nhớ trên máy cho ra cùng unit hướng dẫn như bản quét đầy đủ', () => {
  // File khai (de.json) gắn unit Collins vào bài Line graph, bảng unit gắn sách ngữ pháp vào chủ điểm: cả hai đường đều phải còn sau khi rút gọn
  const pdfs = NAMES.concat('Collins/Writing for IELTS').map(n => ({ rel: 'x/' + n + '.pdf' })), all = BU.bookUnitsFor([{ name: 'S', pdfs }], null), cw = all.find(b => b.key === 'collinsW');
  const books = [{ name: 'S', pdfs, audios: [], manifest: { guide: [{ sid: 'w1-line', title: 'Writing Unit 2', pdf: cw.pdf, page: cw.units[1].page }] } }];
  const slim = JSON.parse(JSON.stringify(C.bookSlim(books, all)));
  assert.ok(JSON.stringify(slim).length < 400000, String(JSON.stringify(slim).length));
  const f = xs => xs.map(g => [g.unit, g.pdf, g.page, !!g.phu, g.pickWhy]);
  const full = C.lessonGuide({}, 'w1-line', books, all, K);
  assert.ok(full.some(g => g.unit === 'collinsW:2' && g.title === 'Writing Unit 2') && full.length > 2, JSON.stringify(full));
  ['w1-line', 'g-hien-tai-don-present-simple', 'v-education', 'bh-pa-noi-am'].forEach(sid => {
    const a = f(C.lessonGuide({}, sid, books, all, K));
    assert.ok(a.length, sid);
    assert.deepStrictEqual(f(C.lessonGuide({}, sid, { guide: slim.guide }, slim.units, K)), a, sid);
  });
});
t('mã bài Vá lỗi đổi sau mỗi vòng, vì vòng sau là câu khác', () => {
  assert.strictEqual(C.ieltsFixKey({}, 'plural'), 'va:plural#0');
  assert.strictEqual(C.ieltsFixKey({ fix: { plural: { seen: { a: 1, b: 0 } } } }, 'plural'), 'va:plural#2');
});
t('đề Viết đang mở: quét từ khi chưa viết; đã bấm giờ, đã viết hay là bài đầu vào thì không khóa', () => {
  const d = { task: 2, topic: 'Housing', prompt: 'Some people think…', dataNote: '' };
  const own = C.ieltsWDraftJob(Object.assign({ own: 'tsv-1' }, d)), bk = C.ieltsWDraftJob(Object.assign({ bookRef: 'cam-11-1' }, d));
  assert.deepStrictEqual([own.key, own.kind, own.texts[0].t], ['viet:tsv-1', 'ws', 'Some people think…']);
  assert.deepStrictEqual([bk.key, bk.ref, bk.unit], ['ws:cam-11-1#2', 'cam-11-1', 2]);
  [{ startedAt: 5 }, { answer: 'I think' }, { redoOf: 'x' }, { dauVao: true }].forEach(x => assert.strictEqual(C.ieltsWDraftJob(Object.assign({}, d, x)), null, JSON.stringify(x)));
  assert.strictEqual(C.ieltsWDraftJob(null), null);
  const it = C.stepItems({ id: 'ielts_w', kind: 'ielts_w', target: 1, progress: 0, suggestedKind: 'task2', href: '#/ielts/writing' }, K, { state: { ielts: { wDraft: Object.assign({ own: 'tsv-1' }, d) } } });
  assert.deepStrictEqual(it.map(x => x.key), ['viet:tsv-1']);
});
const SETN = { id: 's1', topic: 'Skills', part1: { theme: 'cooking', questions: ['Do you cook?'] }, part2: { title: 'Describe a skill', points: ['what'] }, part3: ['Why learn?'] };
t('bộ câu hỏi Nói: chỉ lấy chữ của Part được giao, luôn giấu câu hỏi', () => {
  const a = C.ieltsSSetJob(SETN, [1], '#/x'), b = C.ieltsSSetJob(SETN, [1, 2, 3]);
  assert.deepStrictEqual([a.key, a.name, a.texts[0].an, a.texts[0].t], ['noi:s1#1', 'Nói: cooking', true, 'Do you cook?']);
  assert.ok(/Describe a skill/.test(b.texts[0].t) && /Why learn/.test(b.texts[0].t) && b.name === 'Nói: Skills');
});
t('bộ câu hỏi lấy sẵn cho buổi nói hôm nay: giữ khi đủ ba Part, thiếu thì bỏ; bước Nói lấy đúng bộ đó', () => {
  assert.strictEqual(C.normalizeIelts({ sCho: SETN }).sCho.id, 's1');
  assert.strictEqual(C.normalizeIelts({ sCho: { id: 's1', part1: {} } }).sCho, null);
  const q = { id: 'ielts_s', kind: 'ielts_s', target: 1, progress: 0, suggestedKind: 'daily3', href: '#/ielts/speaking/hang-ngay' };
  assert.deepStrictEqual(C.stepItems(q, K, { state: { ielts: { sCho: SETN } } }).map(x => x.key), ['noi:s1#123']);
  assert.deepStrictEqual(C.stepItems(q, K, { state: { ielts: {} } }), [], 'chưa có bộ câu hỏi thì chưa có gì để quét');
});
t('"Bỏ phần dồn" không đụng bước đã giảm một nửa', () => {
  const q = { id: 'ielts_nghe', kind: 'ielts_nghe', target: 15, progress: 0, carry: 30, light: true };
  assert.strictEqual(C.dropCarry({ quests: [q] }, 'ielts_nghe').quests[0].target, 15);
});
t('lịch theo kho: Tủ sách đi một nhịp chung, cuốn nào xong trước thì cuốn khác không chậm lại', () => {
  const rows = [{ id: 'a', label: 'A', total: 100, done: 0, minPer: 20 }, { id: 'b', label: 'B', total: 20, done: 20, minPer: 20 }];
  const p = C.coveragePlan([{ kind: 'sach', rows }], K, {}), r = p.rows.filter(x => x.kind === 'sach');
  assert.strictEqual(r.length, 1);
  assert.deepStrictEqual([r[0].total, r[0].done, r[0].left, r[0].unit], [120, 20, 100, 'unit']);
  assert.ok(r[0].perDay > 0 && r[0].finish && !r[0].late, JSON.stringify([r[0].perDay, r[0].finish]));
});
t('sách đề: đếm Part, Passage đã làm của từng cuốn, không kể Cambridge 1–9, gộp đề cộng đồng theo tên bộ', () => {
  const lib = {}, add = (id, skill, name, o) => { lib[id] = Object.assign({ id, skill, name, book: name.replace(/ Test.*/, ''), testNum: 1, pdf: id + '.pdf', audio: skill === 'listening' ? ['a', 'b', 'c', 'd'] : [] }, o); };
  add('l1', 'listening', 'Cambridge 10 Test 1'); add('l2', 'listening', 'Cambridge 10 Test 2'); add('r1', 'reading', 'Cambridge 10 Test 1'); add('m1', 'reading', 'Cambridge 15 Test 1'); add('c5', 'reading', 'Cambridge 5 Test 1');
  add('v1', 'reading', 'MOTA Vol 3 Test 1', { cong: true });
  const xs = C.bookTestProgress({ library: lib, attempts: [{ id: 'x', skill: 'listening', name: 'Cambridge 10 Test 1', section: 1, raw: 8, total: 10, day: K, t: 1 }] });
  assert.deepStrictEqual(xs.map(x => x.name), ['Cambridge 10', 'Cambridge 15', 'MOTA'], JSON.stringify(xs));
  assert.deepStrictEqual([xs[0].listening, xs[0].reading, xs[1].mock, xs[2].cong], [[1, 8], [0, 3], true, true]);
});
if (!process.exitCode) console.log('✓ ' + pass + ' test định mức, sách và dồn việc');
