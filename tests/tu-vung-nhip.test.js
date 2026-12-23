// node tests/tu-vung-nhip.test.js: số từ mới mỗi ngày tính ngược từ kho, và hộp 1 cạn mỗi ngày (22/12)
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('wordSearchHit: gõ không dấu vẫn ra, gõ có dấu thì đúng dấu; tìm trong từ, nghĩa, album', () => {
  const w = { word: 'habitat', meaning: 'môi trường sống', album: 'Environment' };
  const hit = q => C.wordSearchHit(w, q, 'Động vật · Animals');
  ['', '  ', 'HABI', 'môi trường', 'moi truong', 'environ', 'dong vat', 'động vật'].forEach(q => assert.strictEqual(hit(q), true, 'phải ra: ' + q));
  ['mỗi trường', 'zzz', 'a*b(', '<b>'].forEach(q => assert.strictEqual(hit(q), false, 'không được ra: ' + q));
  assert.strictEqual(C.wordSearchHit({ word: 'x' }, 'moi', undefined), false, 'từ thiếu nghĩa và album không làm hỏng ô tìm');
});
t('tỉ lệ nhớ: một ngày ôn dồn không kéo sập, lượt quá hạn lâu đếm riêng', () => {
  // Đúng số liệu thật 14–21/12: 21/12 ôn dồn 176 lượt, đúng 108
  const days = { '2026-12-14': { rv: { n: 3, ok: 2 } }, '2026-12-19': { rv: { n: 11, ok: 7 } }, '2026-12-21': { rv: { n: 176, ok: 108 } } };
  const r = C.recallRate({ days }, [], '2026-12-22');
  assert.ok(r.p > 0.68 && r.p < 0.72, 'trước đây ra 0,62; được ' + r.p);
  assert.strictEqual(r.n, 190);
  let rv;
  rv = C.addRecallTally(rv, true);
  assert.deepStrictEqual(rv, { n: 1, ok: 1 }, 'không có lượt quá hạn thì giữ dạng cũ');
  rv = C.addRecallTally(rv, false, true);
  rv = C.addRecallTally(rv, true, true);
  assert.deepStrictEqual(rv, { n: 1, ok: 1, ln: 2, lok: 1 });
  assert.deepStrictEqual(C.addRecallTally(rv, false), { n: 2, ok: 1, ln: 2, lok: 1 });
  assert.strictEqual(C.reviewIsLate({ due: '2026-12-19' }, '2026-12-22'), false);
  assert.strictEqual(C.reviewIsLate({ due: '2026-12-18' }, '2026-12-22'), true);
  assert.strictEqual(C.reviewIsLate({}, '2026-12-22'), false);
});

t('kho từ: đếm cả từ chưa nhập, không đếm trùng, không tính từ IT; ước từ chưa biết theo số đo', () => {
  const sets = C.vocabPathSets({ ngsl: ['one', 'two', 'three'], nawl: ['alpha', 'beta', 'gamma'], cefr: { delta: 'B2', epsilon: 'C1', alpha: 'B2' } });
  const vocab = [
    { id: '1', word: 'one', status: 'new', box: 1 },
    { id: '2', word: 'two', status: 'new', box: 1, qc: '2026-12-21' },
    { id: '3', word: 'three', status: 'known', box: 4, knownAt: '2026-12-01' },
    { id: '4', word: 'alpha', status: 'learning', box: 2, learnedAt: '2026-12-21' },
    { id: '5', word: 'zeta', status: 'new', box: 1, de: { t: 1 } },
    { id: '6', word: 'mutex', status: 'new', box: 1, kind: 'tech' },
    { id: '7', word: 'eta', status: 'new', box: 1 },
  ];
  const kho = C.vocabKho(vocab, sets, '2026-12-22');
  // còn: one, two (tầng 1); beta, gamma (tầng 2); delta, epsilon (tầng 6); zeta (từ trong đề). Không có mutex (IT) và eta (kho mở rộng)
  assert.strictEqual(kho.left, 7);
  assert.strictEqual(kho.learned, 1);
  assert.strictEqual(kho.known, 1);
  assert.strictEqual(kho.total, 9);
  assert.strictEqual(kho.sure, 1);
  assert.ok(kho.learnLeft >= 4 && kho.learnLeft <= 6, 'ước ' + kho.learnLeft);
  const u = C.vocabUnkRate(vocab, '2026-12-22', sets);
  assert.strictEqual(u.n, 2, 'từ đánh dấu Đã biết hàng loạt trước 20/12 không tính vào số đo');
});

t('nhịp học: cần bao nhiêu từ mỗi ngày để hết kho trước mốc, chừa 60 ngày cuối', () => {
  const kho = { total: 7700, learned: 198, known: 858, left: 6600, learnLeft: 3700, u: 0.56 };
  const p = C.vocabPace(kho, '2026-12-22', { ready: '2027-09-30' });
  assert.strictEqual(p.last, '2027-08-01');
  assert.strictEqual(p.days, 223);
  assert.strictEqual(p.need, Math.ceil(3700 / 223));
  assert.strictEqual(p.pass, Math.ceil(6600 / 223));
  assert.ok(p.finish <= p.last && !p.late);
  const slow = C.vocabPace(kho, '2026-12-22', { ready: '2027-09-30', perDay: 11 });
  assert.ok(slow.late && slow.finish > '2027-11-20', 'học 11 từ/ngày thì xong ' + slow.finish);
  // Sau mốc vẫn ra số dương, không chia cho 0
  assert.ok(C.vocabPace(kho, '2027-10-05', { ready: '2027-09-30' }).need === 3700);
  assert.strictEqual(C.vocabPace({ left: 0, learnLeft: 0 }, '2026-12-22', {}).need, 0);
});

t('ngân sách: biết số cần thì giao đủ số đó, số phút tính theo nhịp ấy; ôn dồn quá ba ngày thì dừng', () => {
  const base = { minutes: 60, cap: 20, recall: 0.7, knownDue: 900 };
  const free = C.vocabBudgetPlan(Object.assign({}, base, { need: 15 }));
  assert.strictEqual(free.newTarget, 15);
  assert.strictEqual(free.limitedBy, 'need');
  assert.ok(free.needMinutes > 60, 'báo thật là nhịp này cần hơn 60 phút: ' + free.needMinutes);
  const busy = C.vocabBudgetPlan(Object.assign({}, base, { need: 15, learnDue: 244, box1Due: 111 }));
  assert.strictEqual(busy.box1Target, 80);
  assert.strictEqual(busy.newTarget, 15);
  assert.ok(busy.planMinutes > 60 && busy.planMinutes === busy.needMinutes, 'ghi rõ cần hơn 60 phút: ' + busy.planMinutes);
  assert.ok(busy.reviewMinutes + busy.newTarget * C.NEW_WORD_MIN <= busy.planMinutes + 0.01, 'tổng không quá số phút của kế hoạch');
  // "Tối đa từ mới mỗi ngày" trong Cài đặt là trần thật, số phút giảm theo
  const cut = C.vocabBudgetPlan(Object.assign({}, base, { cap: 11, need: 15, learnDue: 244, box1Due: 111 }));
  assert.ok(cut.newTarget === 11 && cut.planMinutes === 60, cut.newTarget + ' từ, ' + cut.planMinutes + ' phút');
  // Chưa đếm được kho (mới mở web lần đầu): không tụt dưới nhịp bền vững cũ
  const old = C.vocabBudgetPlan(Object.assign({}, base, { learnDue: 244, box1Due: 111 }));
  assert.ok(old.newTarget >= old.steady && old.planMinutes === 60, 'chưa có ảnh chụp kho: ' + old.newTarget);
  // Phiên điều phối nhờ khóa: 111 từ hộp 1, 1.000 từ đến hạn, 60 phút/ngày, kho còn 2.846 từ thì không dưới nhịp cần
  const pace = C.vocabPace({ left: 5213, learnLeft: 2846 }, '2026-12-22', { ready: '2027-09-30' });
  const nang = C.vocabBudgetPlan({ minutes: 60, cap: 20, recall: 0.7, need: pace.need, left: pace.left, learnDue: 1000, box1Due: 111, knownDue: 0 });
  assert.ok(nang.newTarget >= pace.need, nang.newTarget + ' < ' + pace.need);
  assert.ok(C.vocabBudgetPlan({ minutes: 60, cap: 20, recall: 0.7, need: pace.need, learnDue: 244, box1Due: 111, knownDue: 918 }).newTarget >= pace.need);
  assert.strictEqual(C.vocabBudgetPlan(Object.assign({}, base, { need: 15, learnDue: 2000 })).newTarget, 0);
  assert.strictEqual(C.vocabBudgetPlan(Object.assign({}, base, { need: 40 })).limitedBy, 'cap');
});

t('ngân sách: học hết kho và không còn từ chờ thì không giao từ mới', () => {
  const o = { minutes: 60, cap: 15, recall: 0.8, learnDue: 20, knownDue: 0 };
  const done = C.vocabBudgetPlan(Object.assign({ left: 0, pending: 0 }, o));
  assert.strictEqual(done.newTarget, 0);
  assert.strictEqual(done.limitedBy, 'done');
  assert.ok(C.vocabBudgetPlan(Object.assign({ left: 0, pending: 3 }, o)).newTarget > 0, 'còn từ chờ học thì vẫn học');
  assert.ok(C.vocabBudgetPlan(Object.assign({ left: null, pending: 0 }, o)).newTarget > 0, 'chưa đếm kho thì giữ cách cũ');
});
t('vocabPlanFor và vocabWorkload: đọc ảnh chụp kho, trả hàng cho kế hoạch', () => {
  const sets = C.vocabPathSets({ nawl: Array.from({ length: 5000 }, (_, i) => 'tu' + i) });
  const vocab = Array.from({ length: 30 }, (_, i) => ({ id: 'a' + i, word: 'tu' + i, status: 'learning', box: i < 10 ? 1 : 3, due: '2026-12-22', meaning: 'nghĩa ' + i, n: 1, ok: 1 }))
    .concat([{ id: 'n', word: 'tu99', status: 'new', box: 1, meaning: 'x' }, { id: 'it', word: 'heap', kind: 'tech', status: 'learning', box: 1, due: '2026-12-22', meaning: 'y' }]);
  const set = { vocabMinutes: 60, dailyNewWords: 20, ieltsReadyDate: '2027-09-30' };
  const rows = C.vocabWorkload(vocab, sets, '2026-12-22', { settings: set });
  const by = Object.fromEntries(rows.map(r => [r.id, r]));
  assert.deepStrictEqual(rows.map(r => r.id), ['tu-moi', 'hop-1', 'on-tu', 'kiem-tu']);
  rows.forEach(r => { ['label', 'unit', 'href'].forEach(f => assert.ok(typeof r[f] === 'string' && r[f])); ['total', 'done', 'minPer', 'perDay'].forEach(f => assert.ok(Number.isFinite(r[f]), r.id + '.' + f)); });
  assert.strictEqual(by['tu-moi'].done, 30);
  assert.strictEqual(by['tu-moi'].total, 30 + by['tu-moi'].kho.learnLeft);
  assert.strictEqual(by['tu-moi'].need, Math.ceil(by['tu-moi'].kho.learnLeft / 223));
  assert.ok(by['tu-moi'].finish <= '2027-08-01', by['tu-moi'].finish);
  assert.strictEqual(by['hop-1'].total, 10, 'không tính từ IT và từ chưa học');
  assert.strictEqual(by['on-tu'].total, 20);
  // Chưa tải kho: vẫn trả hàng của hôm nay, dùng ảnh chụp cũ nếu có
  assert.deepStrictEqual(C.vocabWorkload(vocab, null, '2026-12-22', { settings: set }).map(r => r.id), ['hop-1', 'on-tu', 'kiem-tu']);
  assert.strictEqual(C.vocabWorkload(vocab, null, '2026-12-22', { settings: set, state: { vocabKho: by['tu-moi'].kho } })[0].id, 'tu-moi');
  const vb = C.vocabPlanFor({ vocab, state: { vocabKho: by['tu-moi'].kho }, settings: set }, '2026-12-22');
  assert.ok(vb.newTarget >= vb.pace.need);
  assert.ok(/từ\/ngày/.test(C.newWordsDetail(vb)) && /Kho còn/.test(C.newWordsDetail(vb)), C.newWordsDetail(vb));
});

t('khối hôm nay của trang Từ vựng: đúng thứ tự Hộp 1, ôn, từ mới; việc đầu tiên còn dở là nút chính', () => {
  const steps = [{ kind: 'vocab_b1', group: 'ielts', target: 80, progress: 12 }, { kind: 'vocab', group: 'ielts', target: 164, progress: 164, done: true }, { kind: 'vocab_new', group: 'ielts', target: 16, progress: 4 }, { kind: 'grammar', target: 1 }];
  const b1 = { due: 87, done: 12, target: 92, left: 80 };
  const t1 = C.vocabTodayRows(steps, b1);
  assert.deepStrictEqual(t1.rows.map(r => [r.id, r.left, r.finished]), [['hop1', 80, false], ['on', 0, true], ['moi', 12, false]]);
  assert.strictEqual(t1.first.id, 'hop1');
  assert.strictEqual(t1.rows[0].more, 7, 'phần hộp 1 để mai');
  // Hộp 1 xong thì tới từ mới (ôn đã xong), xong hết thì không còn nút chính
  assert.strictEqual(C.vocabTodayRows(steps, { due: 7, done: 92, target: 92, left: 0 }).first.id, 'moi');
  assert.strictEqual(C.vocabTodayRows(steps.slice(1, 2), { due: 0, done: 5, target: 5, left: 0 }).first, null);
  assert.deepStrictEqual(C.vocabTodayRows([], {}).rows, []);
  // Trang bộ IT không lấy bước của từ IELTS; có bước ôn IT (đếm cả hộp 1) thì không tách hàng Hộp 1
  assert.deepStrictEqual(C.vocabTodayRows(steps, { due: 3, done: 0, target: 3, left: 3 }, { it: true, restDue: 9 }).rows.map(r => [r.id, r.left]), [['hop1', 3], ['on', 9]]);
  const itSteps = steps.concat([{ kind: 'vocab_it', group: 'job', target: 30, progress: 10 }, { kind: 'vocab_new', group: 'job', target: 20, progress: 0 }]);
  assert.deepStrictEqual(C.vocabTodayRows(itSteps, b1, { it: true }).rows.map(r => [r.id, r.left]), [['on', 20], ['moi', 20]]);
});

t('hộp 1: không đếm từ chưa học, từ đã biết; đạt thì lên hộp 2, chưa đạt thì mai hỏi tiếp', () => {
  const k = '2026-12-22';
  const vocab = [
    { id: 'moi', word: 'a', status: 'new', box: 1, meaning: 'm' },
    { id: 'biet', word: 'b', status: 'known', box: 4, due: k, meaning: 'm' },
    { id: 'h1', word: 'c', status: 'learning', box: 1, due: k, meaning: 'm', n: 2, ok: 1, lapses: 1 },
    { id: 'cu', word: 'd', box: 1, due: '2026-12-10', meaning: 'm' },
    { id: 'mai', word: 'e', status: 'learning', box: 1, due: '2026-12-23', meaning: 'm' },
    { id: 'thieu', word: 'f', status: 'learning', box: 1, due: k, meaning: '' },
  ];
  const st = C.vocabBox1Stats(vocab, k);
  assert.deepStrictEqual([st.total, st.due, st.later, st.noMeaning, st.target, st.left], [4, 2, 1, 1, 2, 2]);
  assert.deepStrictEqual(C.vocabBox1Queue(vocab, k, 12, C.rng(1)).map(w => w.id).sort(), ['cu', 'h1']);
  const up = C.vocabBox1Done(vocab[2], true, true, k);
  assert.deepStrictEqual([up.box, up.due, up.ok, up.lapses, up.b1d], [2, '2026-12-24', 2, 1, k]);
  const slow = C.vocabBox1Done(vocab[2], true, false, k);
  assert.deepStrictEqual([slow.box, slow.due, slow.ok, slow.lapses], [2, '2026-12-23', 1, 2]);
  const no = C.vocabBox1Done(vocab[2], false, false, k);
  assert.deepStrictEqual([no.box, no.due], [1, '2026-12-23']);
  const after = C.vocabBox1Stats([up, vocab[3]], k);
  assert.deepStrictEqual([after.done, after.due, after.target, after.left], [1, 1, 2, 1]);
  assert.deepStrictEqual([0, 5, 80, 100, 111, 300].map(C.vocabBox1Target), [0, 5, 80, 80, 80, 200]);
  // Chỉ tiêu theo bước của kế hoạch, nhưng không quá số từ đang có
  assert.strictEqual(C.vocabBox1Stats([up, vocab[3]], k, 1).left, 0);
  assert.strictEqual(C.vocabBox1Stats([up, vocab[3]], k, 90).target, 2);
  // Còn thời gian thì dọn luôn phần hộp 1 dư
  assert.strictEqual(C.vocabBudgetPlan({ minutes: 60, cap: 20, recall: 0.8, need: 5, learnDue: 100, box1Due: 100 }).box1Target, 100);
});

// Mô phỏng 30 ngày bằng đúng các hàm web dùng: ngân sách → hộp 1 → lật thẻ hộp 2–5 → kiểm từ đã biết → học từ mới.
function simulate(seed, p, mode, days) {
  const rand = C.rng(seed);
  let k = '2026-12-22', nid = 0;
  const vocab = [];
  const add = (n, o) => { for (let i = 0; i < n; i++) vocab.push(Object.assign({ id: 'w' + (nid++), word: 'w' + nid, meaning: 'nghĩa', status: 'learning', n: 1, ok: 1, lapses: 0, due: k }, o(i))); };
  // Sổ thật 22/12: hộp 1 có 111 từ, hộp 2 có 36, hộp 3 có 97, từ đã biết chờ kiểm 918
  add(111, () => ({ box: 1 }));
  add(36, () => ({ box: 2 }));
  add(97, () => ({ box: 3 }));
  add(918, () => ({ box: 4, status: 'known' }));
  const kho = { total: 7700, learned: 244, known: 918, left: 6600, learnLeft: 3700, u: 0.56 };
  const state = { days: {} };
  let learned = 0;
  const hist = [];
  for (let d = 0; d < (days || 30); d++, k = C.addDays(k, 1)) {
    state.vocabKho = Object.assign({}, kho, { learnLeft: kho.learnLeft - learned, left: kho.left - learned });
    const vb = C.vocabPlanFor({ vocab, state, settings: { vocabMinutes: 60, dailyNewWords: 20 } }, k);
    learned += vb.newTarget;
    let rv;
    const put = (w, n) => { vocab[Number(w.id.slice(1))] = n; };   // id 'w<số>' trùng vị trí trong sổ
    if (mode !== 'cu') {
      C.vocabBox1Queue(vocab, k, vb.box1Target, rand).forEach(w => {
        const first = rand() < p;
        const passed = first || rand() < 0.95;   // đo bằng bộ câu thật ở test bài tập: 6 lần sai mới để sang mai
        rv = C.addRecallTally(rv, first);
        put(w, C.vocabBox1Done(w, passed, first, k));
      });
    } else {
      C.vocabBox1Queue(vocab, k, vb.box1Target, rand).forEach(w => { const ok = rand() < p; rv = C.addRecallTally(rv, ok); put(w, C.review(w, ok, k)); });
    }
    const due = C.dueList(vocab, k);
    due.filter(w => w.status !== 'known' && w.box > 1).slice(0, vb.reviewTarget - vb.box1Target).forEach(w => { const ok = rand() < p; rv = C.addRecallTally(rv, ok); put(w, C.review(w, ok, k)); });
    due.filter(w => w.status === 'known').slice(0, vb.knownTarget).forEach(w => put(w, C.review(w, rand() < 0.88, k)));
    for (let i = 0; i < vb.newTarget; i++) { const w = { id: 'w' + (nid++), word: 'w' + nid, meaning: 'nghĩa', status: 'new' }; vocab.push(C.completeNewWord(w, null, k)); }
    if (rv) state.days[k] = { rv };
    const st = C.vocabBox1Stats(vocab, k);
    hist.push({ k, left: st.due, total: st.total, fresh: vb.newTarget, need: vb.need, plan: vb.planMinutes, rev: vb.reviewTarget, min: vb.reviewMinutes + vb.newTarget * C.NEW_WORD_MIN });
  }
  return hist;
}
const span = (h, a, b, f) => h.slice(a, b).reduce((s, x) => s + x[f || 'total'], 0) / (b - a);
t('mô phỏng 30 ngày: hộp 1 trả hết nợ và không phình ra, ngày nào cũng còn chỗ cho từ mới', () => {
  [0.62, 0.7, 0.8].forEach(p => {
    const all = [];
    for (let seed = 1; seed <= 12; seed++) {
      const h = simulate(seed, p);
      all.push(h);
      const tag = 'p=' + p + ' hạt ' + seed + ': ' + h.map(x => x.total + '/' + x.left).join(' ');
      const tail = h.slice(5).map(x => x.left);   // từ hộp 1 đến hạn mà tới cuối ngày chưa hỏi xong
      assert.ok(Math.max(...tail) <= 25 && span(h, 5, 30, 'left') <= 6 && tail.slice(-10).includes(0), 'nợ hộp 1 phải trả hết, ' + tag);
      assert.ok(Math.max(...h.slice(3).map(x => x.total)) < 111 && span(h, 20, 30) < 90, 'hộp 1 thấp hơn lúc đầu (111), ' + tag);
      assert.ok(h.every(x => x.fresh >= x.need), 'từ mới mỗi ngày, ' + h.map(x => x.fresh).join(' '));
      assert.ok(h.every(x => x.min <= x.plan + 0.01 && x.plan <= 120), 'không quá số phút của kế hoạch');
    }
    // 17 từ mới một ngày thì số từ đang xoay vòng tăng dần nên hộp 1 nhích lên theo, nhưng không nhanh hơn 2 từ mỗi ngày
    const mean = (a, b) => all.reduce((s, h) => s + span(h, a, b), 0) / all.length;
    assert.ok(mean(20, 30) <= mean(8, 18) + 24, 'hộp 1 không tăng dần, p=' + p + ': ' + mean(8, 18).toFixed(1) + ' → ' + mean(20, 30).toFixed(1));
  });
});
// Tỉ lệ nhớ đo được 22/12 là 70%. Dưới 65% thì 17 từ/ngày vượt quá 120 phút, hộp 1 sẽ dồn; trang Từ vựng báo trường hợp đó.
t('mô phỏng 90 ngày: hộp 1 vẫn thấp hơn hẳn lúc đầu và ngày nào cũng hỏi hết từ đến hạn', () => {
  [0.7, 0.8].forEach(p => {
    const all = [1, 2, 3].map(seed => simulate(seed, p, '', 90));
    const mean = (a, b) => all.reduce((s, h) => s + span(h, a, b), 0) / all.length;
    assert.ok(mean(60, 90) < 80 && mean(60, 90) <= mean(20, 40) + 15, 'p=' + p + ': ' + mean(20, 40).toFixed(1) + ' → ' + mean(60, 90).toFixed(1));
    assert.ok(all.every(h => span(h, 60, 90, 'left') < 3), 'còn sót từ đến hạn, p=' + p);
  });
});

t('từ dồn: còn dồn thì mỗi ngày dọn thêm một phần, không lấn từ mới, không quá 120 phút; bước Ôn nói thật số còn dồn', () => {
  const base = { minutes: 60, cap: 50, recall: 0.7, need: 16, left: 3000, learnDue: 700, box1Due: 80, knownDue: 0, pending: 1000 };
  const a = C.vocabBudgetPlan(base), none = C.vocabBudgetPlan(Object.assign({}, base, { left: null }));
  assert.ok(a.catchUp > 0 && none.catchUp === 0, 'chỉ dọn thêm khi đã đếm được kho');
  assert.strictEqual(a.newTarget, 16);
  assert.strictEqual(a.reviewTarget - none.reviewTarget, a.catchUp);
  assert.strictEqual(a.restLeft, 620 - (a.reviewTarget - a.box1Target));
  assert.ok(a.restLeft > 0 && a.planMinutes > none.planMinutes && a.planMinutes <= 120);
  const huge = C.vocabBudgetPlan(Object.assign({}, base, { learnDue: 1100, box1Due: 300 }));
  assert.ok(huge.planMinutes === 120 && huge.reviewMinutes <= 120, 'chạm trần: ' + huge.planMinutes);
  const small = C.vocabBudgetPlan(Object.assign({}, base, { learnDue: 60, box1Due: 40 }));
  assert.strictEqual(small.catchUp, 0);
  const rest = C.vocabBudgetPlan({ minutes: 60, cap: 50, recall: 0.7, need: 0, left: 0, learnDue: 700, box1Due: 80, knownDue: 0, pending: 0 });
  assert.ok(rest.newTarget === 0 && rest.limitedBy === 'done' && rest.planMinutes > 90, 'hết từ mới thì thời gian dư dùng để ôn: ' + rest.planMinutes);

  const vocab = Array.from({ length: 700 }, (_, i) => ({ id: 'd' + i, word: 'word' + i, meaning: 'x', status: 'learning', box: i < 80 ? 1 : 2 + (i % 3), due: '2027-04-20', learnedAt: '2027-03-01', n: 3, ok: 2 }));
  const state = { days: { '2027-05-01': { rv: { n: 200, ok: 140 } } }, vocabKho: { total: 7600, left: 3000, learnLeft: 1400, learned: 700, known: 0, u: 0.5 } };
  const q = C.dailyPlan('2027-05-02', { vocab, state, settings: { ieltsReadyDate: '2027-09-30' }, today: '2027-05-02' });
  const step = (q.quests || q).find(x => x.kind === 'vocab');
  assert.ok(/còn dồn \d+ từ, mỗi ngày dọn thêm một ít \(hôm nay thêm \d+ từ\)/.test(step.detail), step.detail);
});

// Học hết kế hoạch từng ngày tới mốc sẵn sàng thi với tỉ lệ nhớ p. Trả số từ quá hạn cuối mỗi ngày.
function yearSim(p) {
  const r = C.rng(11), end = '2027-09-30';
  let vocab = Array.from({ length: 450 }, (_, i) => ({ id: 'a' + i, word: 'old' + i, meaning: 'x', status: 'learning', box: 1 + (i % 5), due: C.addDays('2026-12-22', i % 12), learnedAt: '2026-12-01', n: 2, ok: 1 }));
  const state = { days: {}, vocabKho: { total: 7661, left: 6592, learnLeft: 3547, learned: 450, known: 600, u: 0.54 } };
  const out = [];
  let id = 0;
  for (let k = '2026-12-22'; k <= end; k = C.addDays(k, 1)) {
    const pend = Array.from({ length: state.vocabKho.left ? 50 : 0 }, (_, i) => ({ id: 'p' + i, word: 'pend' + i, status: 'new', box: 1 }));
    const vb = C.vocabPlanFor({ vocab: vocab.concat(pend), state, settings: { dailyNewWords: 50 } }, k);
    let b1 = vb.box1Target, rest = vb.reviewTarget - vb.box1Target, rv;
    vocab.map((w, i) => [w.due, i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).forEach(([due, i]) => {
      const w = vocab[i];
      if (due > k) return;
      const ok = r() < p;
      if (w.box === 1) { if (b1-- > 0) vocab[i] = C.vocabBox1Done(w, true, ok, k); }
      else if (rest-- > 0) { rv = C.addRecallTally(rv, ok, C.reviewIsLate(w, k)); vocab[i] = C.review(w, ok, k); }
    });
    if (rv) state.days[k] = { rv };
    const kho = state.vocabKho, fresh = Math.min(vb.newTarget, kho.learnLeft);
    for (let i = 0; i < fresh; i++) vocab.push({ id: 'n' + (++id), word: 'new' + id, meaning: 'x', status: 'learning', box: 1, due: C.addDays(k, 1), learnedAt: k, n: 0, ok: 0 });
    const learnLeft = kho.learnLeft - fresh;
    state.vocabKho = Object.assign({}, kho, { learnLeft, left: Math.round(learnLeft / 0.54), learned: kho.learned + fresh });
    out.push({ k, late: vocab.filter(w => w.due <= k).length, min: vb.planMinutes, fresh, learnLeft });
  }
  return out;
}
t('giả lập tới 30/09/2027, nhớ 70%: học hết kho trước tháng 8, từ quá hạn không dồn quá ba ngày ôn và dưới 100 trước 15/09', () => {
  const h = yearSim(0.7), at = k => h.find(x => x.k === k);
  assert.strictEqual(at('2027-08-02').learnLeft, 0);
  const max = Math.max(...h.map(x => x.late));
  assert.ok(max < 800, 'cao nhất ' + max);
  assert.ok(h.filter(x => x.k >= '2027-09-15').every(x => x.late < 100), 'từ 15/09: ' + Math.max(...h.filter(x => x.k >= '2027-09-15').map(x => x.late)));
  assert.ok(h.every(x => x.min <= 120));
  if (process.argv.includes('--nam')) console.log(h.filter(x => x.k.endsWith('-28')).map(x => x.k + ' tồn ' + x.late + ' · ' + x.min + ' phút · mới ' + x.fresh).join('\n'));
});

console.log(pass + ' test nhịp từ vựng đạt');
if (process.argv.includes('--90')) [0.62, 0.7, 0.8].forEach(p => { const h = simulate(1, p, '', 200); console.log(p, 'hộp 1 cuối ngày, trung bình từng 20 ngày:', Array.from({ length: 10 }, (_, i) => span(h, i * 20, i * 20 + 20).toFixed(0)).join(' '), '| chưa xong:', Array.from({ length: 10 }, (_, i) => span(h, i * 20, i * 20 + 20, 'left').toFixed(1)).join(' '), '| từ mới:', Array.from({ length: 10 }, (_, i) => span(h, i * 20, i * 20 + 20, 'fresh').toFixed(1)).join(' '), '| phút:', Array.from({ length: 10 }, (_, i) => span(h, i * 20, i * 20 + 20, 'min').toFixed(0)).join(' ')); });
if (process.argv.includes('--in')) [['cu', 0.7], ['moi', 0.7], ['moi', 0.62], ['moi', 0.8]].forEach(([m, p]) => { const h = simulate(3, p, m); console.log(m, p, 'hộp 1 cuối ngày (tổng/đến hạn chưa xong):', h.map(x => x.total + '/' + x.left).join(' '), '| từ mới:', h.map(x => x.fresh).join(' '), '| phút:', h.map(x => Math.round(x.min)).join(' ')); });
