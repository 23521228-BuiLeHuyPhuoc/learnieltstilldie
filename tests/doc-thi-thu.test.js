// node tests/doc-thi-thu.test.js — Đợt 5: Luyện đọc (đọc lướt + săn paraphrase), thi thử 4 kỹ năng, lệch mốc, báo cáo tuần
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

// Bài đọc giả: 5 đoạn, mỗi đoạn 1 câu chứng cứ + câu đệm cho đủ độ dài
const filler = (p, n) => Array.from({ length: n }, (_, i) => `Researchers in area ${p}${i} recorded further observations during season ${p}${i}, noting small changes in local conditions.`).join(' ');
const EV = {
  A: 'The first public library in the town opened in 1872 with only 300 books.',
  B: 'Visitor numbers fell sharply after the railway station closed in 1931.',
  C: 'Engineers later discovered that the original roof had been built without proper drainage.',
  D: 'Volunteers now run reading clubs for children every Saturday morning.',
  E: 'The council plans to digitise the old newspaper collection by 2030.',
};
const PARAS = ['A', 'B', 'C', 'D', 'E'].map(l => EV[l] + ' ' + filler(l, 4));
const AI = {
  title: 'A small-town library', topic: 'public libraries',
  paragraphs: PARAS,
  gist: [
    { q: 'What is the main purpose of the text?', options: ['to describe a history', 'to sell books', 'to criticise trains', 'to review a film'], answer: 0, why_vi: 'Bài kể lịch sử thư viện.' },
    { q: 'How is the text organised?', options: ['by date', 'by cost', 'by author', 'by colour'], answer: 0, why_vi: '' },
    { q: 'What does the writer suggest about the future?', options: ['it will close', 'it will go digital', 'it will move', 'nothing'], answer: 1, why_vi: '' },
    { q: 'Bad item with three options', options: ['a', 'b', 'c'], answer: 0 },
  ],
  tfng: [
    { statement: 'The library started with fewer than five hundred books.', answer: 'TRUE', evidence: EV.A, pairs: [['fewer than five hundred books', 'only 300 books'], ['nonexistent words', 'not there']], why_vi: '300 < 500' },
    { statement: 'More people visited after the station shut.', answer: 'FALSE', evidence: EV.B, pairs: [['station shut', 'station closed']], why_vi: '' },
    { statement: 'The roof was repaired by a famous architect.', answer: 'NOT GIVEN', evidence: EV.C, pairs: [], why_vi: 'Không nói ai sửa.' },
    { statement: 'Children can join clubs at the weekend.', answer: 'true', evidence: 'Volunteers now run reading clubs for children every Saturday morning.', pairs: [['at the weekend', 'every Saturday morning']] },
    { statement: 'This one quotes a sentence that is not in the passage.', answer: 'FALSE', evidence: 'The mayor opened a swimming pool next to the library last year.' },
  ],
  matching: [
    { statement: 'a reference to a building fault', paragraph: 'C', evidence: EV.C, pairs: [['building fault', 'without proper drainage']] },
    { statement: 'a plan for the future', paragraph: 'E', evidence: EV.E },
    { statement: 'evidence in the wrong paragraph', paragraph: 'A', evidence: EV.D },
  ],
};

t('ieltsRSplit: tách câu, không cắt sau chữ viết tắt hay chữ cái đầu tên', () => {
  assert.deepStrictEqual(C.ieltsRSplit('Dr. Smith moved to the U.S. in 1990. He met J. Brown there. It rained! Then 3.5 percent rose.'),
    ['Dr. Smith moved to the U.S. in 1990.', 'He met J. Brown there.', 'It rained!', 'Then 3.5 percent rose.']);
  assert.deepStrictEqual(C.ieltsRSplit('"Why?" she asked. Nobody knew.'), ['"Why?" she asked.', 'Nobody knew.']);
});

t('ieltsRFromAI: gắn nhãn đoạn, tìm câu chứng cứ, bỏ câu hỏng (chứng cứ không có trong bài, lệch đoạn, thiếu phương án)', () => {
  const s = C.ieltsRFromAI(AI);
  assert.ok(s, 'bài hợp lệ');
  assert.deepStrictEqual(s.paras.map(p => p.l), ['A', 'B', 'C', 'D', 'E']);
  assert.strictEqual(s.paras[0].s.length, 5);
  assert.ok(s.words >= 350);
  assert.deepStrictEqual(s.gist.map(g => g.id), ['g1', 'g2', 'g3']);
  assert.deepStrictEqual(s.hunt.map(h => h.id), ['t1', 't2', 't3', 't4', 'm1', 'm2']);
  const sents = C.ieltsRSents(s);
  const t1 = s.hunt.find(h => h.id === 't1');
  assert.strictEqual(t1.ans, 'T');
  assert.strictEqual(sents[t1.ev[0]].text, EV.A);
  assert.deepStrictEqual(t1.pairs, [['fewer than five hundred books', 'only 300 books']], 'cặp không có trong câu bị bỏ');
  assert.strictEqual(s.hunt.find(h => h.id === 't3').ans, 'NG');
  assert.strictEqual(s.hunt.find(h => h.id === 'm1').ans, 'C');
  assert.strictEqual(sents[s.hunt.find(h => h.id === 'm2').ev[0]].l, 'E');
  // Chứng cứ chép lệch vài chữ vẫn tìm ra (trùng ≥ 75% số từ)
  assert.deepStrictEqual(C.ieltsRFindSents(sents.map(x => x.text), 'Visitor numbers fell sharply after the railway station was closed in 1931.'), [sents.findIndex(x => x.text === EV.B)]);
  assert.strictEqual(C.ieltsRFromAI(Object.assign({}, AI, { paragraphs: PARAS.slice(0, 3) })), null, 'ít hơn 4 đoạn');
  assert.strictEqual(C.ieltsRFromAI(Object.assign({}, AI, { tfng: AI.tfng.slice(0, 2) })), null, 'thiếu câu True/False/Not Given');
});

t('ieltsRHuntCheck: đúng chỗ khi bấm câu chứng cứ; câu "đoạn nào" lấy đoạn của câu đã bấm', () => {
  const s = C.ieltsRFromAI(AI);
  const t1 = s.hunt.find(h => h.id === 't1');
  assert.deepStrictEqual(C.ieltsRHuntCheck(s, 't1', t1.ev[0], 'T'), { loc: true, ok: true, given: 'T' });
  assert.deepStrictEqual(C.ieltsRHuntCheck(s, 't1', 0 + 1, 't'), { loc: false, ok: true, given: 'T' });
  const m1 = s.hunt.find(h => h.id === 'm1');
  assert.deepStrictEqual(C.ieltsRHuntCheck(s, 'm1', m1.ev[0] + 1, ''), { loc: false, ok: true, given: 'C' }, 'câu khác cùng đoạn C: đáp án đúng, chỗ chưa đúng');
  assert.strictEqual(C.ieltsRHuntCheck(s, 'm1', 0, '').given, 'A');
  assert.strictEqual(C.ieltsRHuntCheck(s, 'x9', 0, ''), null);
  assert.strictEqual(C.ieltsRWpm(600, 180), 200);
  assert.strictEqual(C.ieltsRWpm(600, 5), null);
});

t('ieltsRRecordRun: câu sai hoặc đúng mà sai chỗ vào hộp ôn, số đo tốc độ và tỉ lệ, ôn lại, dọn bộ cũ', () => {
  const s = Object.assign({ id: 'set1' }, C.ieltsRFromAI(AI));
  let ie = C.ieltsRSaveSet({}, s);
  const ev = id => s.hunt.find(h => h.id === id).ev[0];
  const items = [
    { kind: 'g', id: 'g1', ok: true }, { kind: 'g', id: 'g2', ok: false, given: '1' },
    { kind: 'h', id: 't1', ok: true, loc: true, given: 'T', pick: ev('t1'), sec: 20 },
    { kind: 'h', id: 't2', ok: true, loc: false, given: 'F', pick: 0, sec: 40 },
    { kind: 'h', id: 't3', ok: false, loc: true, given: 'F', pick: ev('t3'), sec: 30 },
    { kind: 'h', id: 'm1', ok: false, loc: false, given: 'A', pick: 0, sec: 50 },
  ];
  const r = C.ieltsRRecordRun(ie, { set: 'set1', readSec: s.words * 60 / 200, items, t: new Date(2027, 0, 5, 9).getTime() }, '2027-01-05');
  ie = r.ielts;
  const wpm = Math.round(s.words * 60 / Math.round(s.words * 60 / 200));
  assert.strictEqual(r.run.wpm, wpm);
  assert.deepStrictEqual(r.run.gist, { ok: 1, total: 2 });
  assert.deepStrictEqual(r.run.hunt, { loc: 2, ok: 2, total: 4, sec: 35 });
  assert.deepStrictEqual(Object.keys(ie.rReview).sort(), ['g:set1:g2', 'h:set1:m1', 'h:set1:t2', 'h:set1:t3']);
  assert.strictEqual(C.ieltsRReviewList(ie, '2027-01-05').length, 0, 'vừa làm hôm nay thì chưa hỏi lại');
  const rv = C.ieltsRReviewList(ie, '2027-01-06');
  assert.strictEqual(rv.length, 4);
  assert.ok(rv.every(x => x.href === '#/ielts/doc/on' && x.item && x.title));
  assert.strictEqual(C.planReviewCounts({ state: { ielts: ie }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS } }, '2027-01-06').ielts, 4);
  ie = C.ieltsRReviewRecord(ie, 'h:set1:t2', 5, '2027-01-06');
  assert.strictEqual(ie.rReview['h:set1:t2'].box, 2);
  const st = C.ieltsRStats(ie, '2027-01-05');
  assert.strictEqual(st.runs, 1);
  assert.strictEqual(st.wpm, wpm);
  assert.strictEqual(st.gistPct, 50);
  assert.strictEqual(st.locPct, 50);
  assert.strictEqual(st.byType.tfng.n, 3);
  assert.deepStrictEqual(st.ng, { n: 1, wrong: 1, asF: 1, asT: 0 });
  // Làm thêm 13 bộ toàn đúng: bộ đầu còn câu ôn hộp ≤ 3 nên giữ; bộ đúng hết và cũ thì dọn
  for (let i = 2; i <= 14; i++) {
    const si = Object.assign({}, s, { id: 'set' + i });
    ie = C.ieltsRSaveSet(ie, si);
    ie = C.ieltsRRecordRun(ie, { set: si.id, readSec: 200, items: [{ kind: 'g', id: 'g1', ok: true }] }, '2027-01-07').ielts;
  }
  assert.ok(ie.rSets.set1, 'còn câu ôn chưa vững');
  assert.ok(!ie.rSets.set2, 'bộ cũ không còn câu ôn thì dọn');
  assert.ok(ie.rSets.set14);
  assert.strictEqual(Object.keys(ie.rSets).length, 13);
});

// Dữ liệu giả cho thi thử: đề L/R có band, 2 bài Writing, buổi Giám khảo thử 3 Part đã chấm
function graded(band) { return { band, bands: { fc: band, lr: band, gra: band, p: band } }; }
function mockState() {
  let ie = C.normalizeIelts({});
  ie.attempts = [
    { id: 'L1', skill: 'listening', t: 1, day: '2027-01-10', band: 7, raw: 30, total: 40, wrong: [] },
    { id: 'R1', skill: 'reading', t: 2, day: '2027-01-10', band: 6, raw: 25, total: 40, wrong: [] },
  ];
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'W1', t: 3, task: 1, answer: 'x', result: { band: 6 } });
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'W2', t: 4, task: 2, answer: 'x', result: { band: 6.5 } });
  ['S1', 'S2', 'S3'].forEach((id, i) => { ie = C.ieltsWSAdd(ie, 'speaking', { id, t: 5 + i, part: i + 1, parts: [], result: graded(6) }); });
  ie = C.ieltsSMockAdd(ie, { id: 'SM', kind: 'mock', t: 8, day: '2027-01-10', ids: ['S1', 'S2', 'S3'] });
  return ie;
}

t('Thi thử 4 kỹ năng: bắt đầu, gắn bài từng phần, band từng kỹ năng và overall, mở trong 7 ngày', () => {
  let ie = mockState();
  const st = C.ieltsFMStart(ie, '2027-01-10', new Date(2027, 0, 10, 8).getTime());
  ie = st.ielts;
  const id = st.fm.id;
  assert.strictEqual(C.ieltsFMStart(ie, '2027-01-12').fm.id, id, 'đang có lần dở thì không tạo lần mới');
  ie = C.ieltsFMAttach(ie, id, 'l', 'L1');
  ie = C.ieltsFMAttach(ie, id, 'l', 'L-khac');
  assert.strictEqual(C.ieltsFMFind(ie, id).l, 'L1', 'ô đã có bài thì giữ');
  let res = C.ieltsFMResult(ie, C.ieltsFMFind(ie, id));
  assert.strictEqual(res.parts, 1);
  assert.strictEqual(res.overall, null);
  ['r:R1', 'w1:W1', 'w2:W2', 's:SM'].forEach(x => { const [slot, v] = x.split(':'); ie = C.ieltsFMAttach(ie, id, slot, v); });
  res = C.ieltsFMResult(ie, C.ieltsFMFind(ie, id));
  assert.deepStrictEqual(res.bands, { listening: 7, reading: 6, writing: C.ieltsWritingBand(6, 6.5), speaking: 6 });
  assert.strictEqual(res.parts, 4);
  assert.strictEqual(res.overall, C.ieltsOverall([7, 6, C.ieltsWritingBand(6, 6.5), 6]));
  assert.ok(C.ieltsFMFilled(C.ieltsFMFind(ie, id)));
  assert.strictEqual(C.ieltsFMOpen(ie, '2027-01-11'), null, 'đủ 5 phần thì không còn mở');
  const half = C.ieltsFMStart(C.normalizeIelts({}), '2027-01-10').ielts;
  assert.ok(C.ieltsFMOpen(half, '2027-01-16'));
  assert.strictEqual(C.ieltsFMOpen(half, '2027-01-17'), null, 'quá 7 ngày thì thôi');
});

t('Thi thử: Listening, Reading dưới mốc band 5 không bị tính là đang chờ chấm; Writing chưa có band mới chờ', () => {
  let ie = C.normalizeIelts({});
  const st = C.ieltsFMStart(ie, '2027-01-10');
  ie = st.ielts;
  const key = {}; const ans = {};
  for (let n = 1; n <= 40; n++) { key[n] = 'k' + n; ans[n] = n <= 10 ? 'k' + n : 'no'; }
  const rl = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'Cambridge 17 Test 1', answers: ans, key, t: 1, day: '2027-01-10' });
  ie = C.ieltsFMAttach(rl.ielts, st.fm.id, 'l', rl.attempt.id);
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'Wa', t: 2, task: 1, answer: 'x' });
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'Wb', t: 3, task: 2, answer: 'x' });
  ie = C.ieltsFMAttach(C.ieltsFMAttach(ie, st.fm.id, 'w1', 'Wa'), st.fm.id, 'w2', 'Wb');
  const res = C.ieltsFMResult(ie, C.ieltsFMFind(ie, st.fm.id));
  assert.strictEqual(res.bands.listening, null, '10/40 chưa tới mốc 16 câu = band 5');
  assert.ok(res.done.listening);
  assert.deepStrictEqual(res.pending, ['writing']);
});

t('ieltsFMDue: trước Q3 mỗi tháng một lần, sau mốc Q2 mỗi tuần một lần', () => {
  const ie = C.ieltsFMStart(C.normalizeIelts({}), '2027-01-10').ielts;
  assert.strictEqual(C.ieltsFMDue(ie, {}, '2027-01-24').due, false);
  assert.strictEqual(C.ieltsFMDue(ie, {}, '2027-02-07').due, true);
  assert.strictEqual(C.ieltsFMDue(ie, {}, '2027-02-07').weekly, false);
  const jul = C.ieltsFMStart(C.normalizeIelts({}), '2027-07-04').ielts;
  assert.strictEqual(C.ieltsFMDue(jul, {}, '2027-07-04').weekly, true);
  assert.strictEqual(C.ieltsFMDue(jul, {}, '2027-07-04').due, false);
  assert.strictEqual(C.ieltsFMDue(jul, {}, '2027-07-11').due, true);
});

t('Kế hoạch Chủ nhật: thi thử thay đề, Writing, bài nói; giữ viết câu và nghe chép; đã thi trong tháng thì thôi', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ids = d => C.dailyPlan(d, { state: {}, settings }).map(s => s.id);
  const sun = ids('2027-01-10');
  assert.ok(sun.includes('ielts_tt'));
  ['ielts', 'ielts_w', 'ielts_s'].forEach(x => assert.ok(!sun.includes(x), x + ' nhường cho thi thử'));
  ['ielts_sent', 'ielts_nghe'].forEach(x => assert.ok(sun.includes(x), x + ' là phần sàn, vẫn giữ'));
  const tt = C.dailyPlan('2027-01-10', { state: {}, settings }).find(s => s.id === 'ielts_tt');
  assert.strictEqual(tt.href, '#/ielts/thi-thu');
  assert.strictEqual(tt.target, 4);
  const done = { ielts: C.ieltsFMStart(C.normalizeIelts({}), '2027-01-10').ielts };
  const fm = done.ielts.fullMocks[0];
  C.IELTS_FM_SLOTS.forEach(sl => { done.ielts = C.ieltsFMAttach(done.ielts, fm.id, sl, 'x'); });
  assert.ok(!C.dailyPlan('2027-01-17', { state: done, settings }).some(s => s.id === 'ielts_tt'), 'tháng này thi rồi');
  assert.ok(C.dailyPlan('2027-02-07', { state: done, settings }).some(s => s.id === 'ielts_tt'), 'sang tháng mới');
  assert.ok(!ids('2027-01-09').includes('ielts_tt'), 'chỉ Chủ nhật');
  assert.ok(!ids('2027-01-03').includes('ielts_tt'), 'trước tuần kế hoạch nghiêm đầu tiên thì chưa');
});

// Reading: bài đầu vào 6.0 ngày 02/01, rồi ba đề 5.0 cuối tháng 3
function readingState() {
  const ie = C.normalizeIelts({});
  ie.attempts = [['2027-01-02', 6], ['2027-03-20', 5], ['2027-03-25', 5], ['2027-03-28', 5]].map(([day, band], i) => ({
    id: 'R' + i, skill: 'reading', day, t: new Date(day + 'T09:00:00').getTime(), band, raw: 20, total: 40, wrong: [],
  }));
  return ie;
}

t('Band theo thời gian và lệch mốc: band mốc nối thẳng đầu vào → Q1 → Q2 → Q3, chậm quá 0.5 thì cảnh báo', () => {
  const ie = readingState();
  const h = C.ieltsBandHistory(ie);
  assert.deepStrictEqual(h.reading.map(p => p.band), [6, 5, 5, 5]);
  const ms = C.ieltsMilestones(C.ieltsDiagnostic(ie), {});
  assert.deepStrictEqual(ms.reading.quarters.map(q => q.band), [6.5, 7.5, 8]);
  assert.strictEqual(C.ieltsExpectedBand(ms.reading, '2027-01-02', '2027-01-02'), 6);
  assert.strictEqual(C.ieltsExpectedBand(ms.reading, '2027-01-02', '2027-03-31'), 6.5);
  assert.strictEqual(C.ieltsExpectedBand(ms.reading, '2027-01-02', '2027-02-14'), Math.round((6 + 0.5 * 43 / 88) * 10) / 10);
  assert.strictEqual(C.ieltsExpectedBand(ms.reading, '2027-01-02', '2027-12-01'), 8);
  const tr = C.ieltsSkillTrack(ie, {}, '2027-03-31');
  assert.strictEqual(tr.reading.current, 5);
  assert.strictEqual(tr.reading.expected, 6.5);
  assert.strictEqual(tr.reading.behind, 1.5);
  assert.strictEqual(tr.reading.warn, true);
  assert.strictEqual(tr.listening.current, null);
  assert.strictEqual(tr.listening.warn, false);
  assert.strictEqual(C.ieltsSkillTrack(ie, {}, '2027-01-05').reading.warn, false, 'mới đầu vào thì chưa lệch');
});

t('Kỹ năng tập trung của tuần chỉnh kế hoạch: Reading chậm mốc thì đề chính là Reading và có thêm luyện đọc', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const state = { ielts: readingState() };
  const fc = C.ieltsWeekFocus(state, settings, '2027-04-07');
  assert.strictEqual(fc.skill, 'reading');
  assert.strictEqual(fc.why, 'cham-moc');
  assert.deepStrictEqual(C.ieltsWeekFocus(state, settings, '2027-04-11'), fc, 'cả tuần không đổi');
  assert.strictEqual(C.ieltsWeekFocus(state, settings, '2026-12-28'), null, 'trước kế hoạch nghiêm thì chưa chỉnh');
  const plan = C.dailyPlan('2027-04-06', { state, settings });
  const main = plan.find(s => s.id === 'ielts');
  assert.strictEqual(main.suggestedKind, 'reading');
  assert.ok(main.detail.includes('Tuần này tập trung Reading'), main.detail);
  assert.strictEqual(plan.find(s => s.id === 'ielts_doc').target, 2, 'tập trung Reading thì luyện đọc 2 bài');
  assert.strictEqual(C.ieltsMainSkill(state, settings, '2027-04-06'), 'reading');
  // Khổ luyện 20/12: ngày đề Listening luyện đọc 2 bài (40 phút), ngày đề Reading 1 bài
  const onlyR = { ielts: C.normalizeIelts({ attempts: [{ id: 'x', skill: 'reading', day: '2027-01-02', t: 1, band: null, raw: 0, total: 40, wrong: [] }] }) };
  const mon = C.dailyPlan('2027-01-04', { state: onlyR, settings });
  assert.strictEqual(mon.find(s => s.id === 'ielts').suggestedKind, 'listening');
  assert.strictEqual(mon.find(s => s.id === 'ielts_doc').href, '#/ielts/doc/lam');
  assert.strictEqual(mon.find(s => s.id === 'ielts_doc').target, 2);
  assert.strictEqual(mon.find(s => s.id === 'ielts_doc').minutes, 40);
  const rDay = C.dailyPlan('2027-01-04', { state: {}, settings });
  assert.strictEqual(rDay.find(s => s.id === 'ielts').suggestedKind, 'reading');
  assert.strictEqual(rDay.find(s => s.id === 'ielts_doc').target, 1);
});

t('Kỹ năng tập trung Speaking: nói Part 1, 2, 3; Writing: viết Task 2', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  let ie = C.normalizeIelts({});
  ie = C.ieltsWSAdd(ie, 'speaking', { id: 's0', t: new Date('2027-01-02T09:00:00').getTime(), day: '2027-01-02', part: 2, parts: [], result: graded(6) });
  ['2027-03-20', '2027-03-25', '2027-03-28'].forEach((d, i) => { ie = C.ieltsWSAdd(ie, 'speaking', { id: 's' + (i + 1), t: new Date(d + 'T09:00:00').getTime(), day: d, part: 2, parts: [], result: graded(5) }); });
  const s = C.dailyPlan('2027-04-06', { state: { ielts: ie }, settings }).find(x => x.id === 'ielts_s');
  assert.strictEqual(s.suggestedKind, 'daily3');
  assert.strictEqual(s.target, 3);
  assert.strictEqual(s.href, '#/ielts/speaking/hang-ngay?p3=1');
  let iw = C.normalizeIelts({});
  iw = C.ieltsWSAdd(iw, 'writing', { id: 'w0', t: new Date('2027-01-02T09:00:00').getTime(), day: '2027-01-02', task: 2, answer: 'x', result: { band: 6 } });
  ['2027-03-20', '2027-03-25', '2027-03-28'].forEach((d, i) => { iw = C.ieltsWSAdd(iw, 'writing', { id: 'w' + (i + 1), t: new Date(d + 'T09:00:00').getTime(), day: d, task: 2, answer: 'x', result: { band: 5 } }); });
  iw = C.ieltsWSAdd(iw, 'writing', { id: 'w9', t: new Date('2027-03-29T09:00:00').getTime(), day: '2027-03-29', task: 2, answer: 'x', result: { band: 5 } });
  const w = C.dailyPlan('2027-04-06', { state: { ielts: iw }, settings }).find(x => x.id === 'ielts_w');
  assert.strictEqual(w.suggestedKind, 'task2');
  assert.ok(w.detail.includes('Tuần này tập trung Writing'));
});

t('Báo cáo tuần: phút đã làm, ngày đủ phần sàn; hụt giờ hai tuần liền thì đề nghị dời mốc', () => {
  const q = (id, minutes, done, extra) => Object.assign({ id, kind: id, group: 'ielts', minutes, target: 1, progress: done ? 1 : 0, done }, extra || {});
  const days = {};
  // Tuần 04/01: 5 ngày mỗi ngày 100 phút, đủ sàn 3 ngày → 500 phút (< 630)
  ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'].forEach((d, i) => {
    days[d] = { quests: [q('ielts_sent', 10, true), q('ielts_s', 15, i < 3), q('ielts_nghe', 15, true), q('ielts', 70, true), q('on_tap', 30, true, { group: 'review' })] };
  });
  days['2027-01-06'].quests.push(q('ielts_w', 50, false, { target: 2, progress: 1 }));
  const w1 = C.ieltsWeekReport({ days }, '2027-01-04', '2027-01-20');
  assert.strictEqual(w1.minutes, 3 * 110 + 2 * 95 + 25, 'bước Sự nghiệp (Ôn tập chung) không tính; làm 1/2 bài Writing tính nửa');
  assert.strictEqual(w1.floorDays, 3);
  assert.strictEqual(w1.planDays, 5);
  assert.strictEqual(w1.complete, true);
  assert.strictEqual(w1.short, true);
  assert.deepStrictEqual(w1.days.map(d => d.floor), ['du', 'du', 'du', 'thieu', 'thieu', '', '']);
  // Tuần 11/01 không mở app ngày nào: không học là hụt giờ; tuần 18/01 đang chạy thì chưa tính
  assert.strictEqual(C.ieltsWeekReport({ days }, '2027-01-11', '2027-01-20').short, true);
  assert.strictEqual(C.ieltsWeekReport({ days }, '2027-01-18', '2027-01-20').complete, false);
  assert.strictEqual(C.ieltsWeekMoveHint({ days }, '2027-01-20').suggest, true);
  assert.strictEqual(C.ieltsWeekMoveHint({ days }, '2027-01-13').suggest, false, 'mới một tuần hụt');
  assert.strictEqual(C.ieltsWeekReport({ days: { '2026-12-28': days['2027-01-04'] } }, '2026-12-28', '2027-01-20').counted, false, 'trước tuần kế hoạch nghiêm');
});

t('Prompt ielts_r_set: tier mạnh, validate giữ bài hợp lệ, bài hỏng thì báo lỗi để soạn lại', () => {
  const P = require('../server/prompts.js').BUFFER.ielts_r_set;
  assert.strictEqual(P.tier, 'strong');
  const p = P.prompt({ n: 1, avoid: ['old topic'], topics: ['Urbanisation'] });
  assert.ok(p.includes('Urbanisation') && p.includes('old topic') && p.includes('NOT GIVEN'));
  // 22/12: bài mới soạn phải dài như bài đề thật, bài giả nối thêm đoạn cho đủ
  assert.throws(() => P.validate([AI]), /ngắn hơn đề thật/);
  const out = P.validate([Object.assign({}, AI, { paragraphs: PARAS.concat(['F', 'G', 'H'].map(l => filler(l, 6))) }), { title: 'x', paragraphs: ['too short'] }]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].topic, 'public libraries');
  assert.throws(() => P.validate([{ title: 'x' }]));
});

console.log(pass + ' test Đợt 5 đạt');
