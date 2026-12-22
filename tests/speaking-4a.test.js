// node tests/speaking-4a.test.js — Đợt 4a: Speaking theo tầng (≤3 lỗi phải sửa, 1 câu nâng cấp, số đo nói), Nói hằng ngày, Giám khảo thử
const assert = require('assert');
const C = require('../js/core.js');
const { TASKS } = require('../server/prompts.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const sp = (giayNoi, soTu, tuMoiPhut, lang, dem) => ({ giayNoi, soTu, tuMoiPhut, khoangLang: Array.from({ length: lang }, () => ({ giay: 1.2 })), tuDem: dem });

t('ieltsSpeechTotals: cộng số đo các câu trả lời, tốc độ là trung bình theo thời gian nói', () => {
  assert.strictEqual(C.ieltsSpeechTotals([]), null);
  assert.strictEqual(C.ieltsSpeechTotals([{ transcript: 'x' }]), null);
  const t1 = C.ieltsSpeechTotals([{ speech: sp(30, 60, 120, 1, ['um']) }, { speech: sp(90, 135, 90, 3, ['um', 'like']) }, { speech: null }]);
  assert.strictEqual(t1.seconds, 120);
  assert.strictEqual(t1.words, 195);
  assert.strictEqual(t1.wpm, Math.round((120 * 30 + 90 * 90) / 120));   // 98
  assert.strictEqual(t1.pauses, 4);
  assert.strictEqual(t1.pausesPerMin, 2);
  assert.strictEqual(t1.fillers, 3);
  assert.deepStrictEqual(t1.fillerWords, ['um', 'like']);
  assert.strictEqual(C.ieltsSpeechTotals([{ speech: sp(10, 20, 120, 1, []) }]).pausesPerMin, null, 'nói quá ngắn thì không tính ngập ngừng mỗi phút');
});

t('ieltsSpeechTrend: tốc độ trung bình 5 bài trước để so với chính mình', () => {
  let ie = null;
  [100, 110, 120].forEach((w, i) => { ie = C.ieltsWSAdd(ie, 'speaking', { id: 's' + i, t: 1000 + i, part: 1, parts: [{ transcript: 'x', speech: sp(30, 50, w, 0, []) }] }); });
  assert.deepStrictEqual(C.ieltsSpeechTrend(ie, 1002), { n: 2, wpm: 105 });
  assert.strictEqual(C.ieltsSpeechTrend(ie, 1000), null);
});

t('ieltsClipAround: câu nói dài không dấu chấm thì giữ đoạn quanh lỗi', () => {
  const long = 'so I think that in my hometown there are many many things to do and people they goes to the park every weekend because it is very relax and also the food is cheap';
  const c = C.ieltsClipAround(long, 'they goes', 14);
  assert.ok(c.includes('they goes'));
  assert.ok(c.startsWith('… ') && c.endsWith(' …'));
  assert.ok(c.replace(/…/g, '').trim().split(/\s+/).length <= 14);
  assert.strictEqual(C.ieltsClipAround('Short one here.', 'here', 14), 'Short one here.');
});

const att = {
  id: 'a1', part: 1,
  parts: [
    { question: 'Q1', transcript: 'I live in Hue. Yesterday my friend go to school with me.' },
    { question: 'Q2', transcript: 'I need a informations about it. It is very relax.' },
  ],
};

t('ieltsSpeakingMustFix: tối đa 3 lỗi, nặng trước, gắn đúng câu trả lời và câu chứa lỗi', () => {
  const r = { must_fix: [
    { i: 1, quote: 'very relax', fix: 'very relaxing', cat: 'word_form', severity: 1 },
    { i: 0, quote: 'my friend go', fix: 'my friend went', cat: 'verb_form', severity: 3 },
    { i: 1, quote: 'a informations', fix: 'some information', cat: 'plural', severity: 2 },
    { i: 0, quote: 'live in', fix: 'live in', cat: 'other', severity: 1 },
  ] };
  const mf = C.ieltsSpeakingMustFix(r, att, []);
  assert.strictEqual(mf.length, 3);
  assert.deepStrictEqual(mf.map(x => x.quote), ['my friend go', 'a informations', 'very relax']);
  assert.strictEqual(mf[0].i, 0);
  assert.strictEqual(mf[0].sentence, 'Yesterday my friend go to school with me.');
  assert.strictEqual(mf[1].i, 1);
  assert.strictEqual(mf[1].sentence, 'I need a informations about it.');
  // AI ghi sai số câu: tìm lại câu trả lời có chứa đoạn trích
  assert.strictEqual(C.ieltsSpeakingMustFix({ must_fix: [{ i: 0, quote: 'very relax', fix: 'x', cat: 'word_form' }] }, att, [])[0].i, 1);
});

t('ieltsSpeakingMustFix: bài chấm cũ lấy từ issues, bỏ lỗi phát âm; ieltsSpeakingUpgrade lấy 1 câu', () => {
  const old = { issues: [
    { quote: 'informations', fix: 'information', type: 'grammar', grammar_topic: 'countable nouns', why_vi: '' },
    { quote: 'Hue', fix: 'Hue', type: 'pronunciation', why_vi: '' },
  ], upgrades: [{ from: 'very relax', to: 'really relaxing' }] };
  const mf = C.ieltsSpeakingMustFix(old, att, []);
  assert.deepStrictEqual(mf.map(x => x.quote), ['informations']);
  assert.strictEqual(mf[0].cat, 'plural');
  assert.deepStrictEqual(C.ieltsSpeakingUpgrade(old), { i: null, from: 'very relax', to: 'really relaxing', why_vi: '' });
  assert.strictEqual(C.ieltsSpeakingUpgrade({ upgrade: { i: 1, from: 'a', to: 'b', why_vi: 'c' } }).i, 1);
  assert.strictEqual(C.ieltsSpeakingUpgrade({}), null);
  assert.deepStrictEqual(C.ieltsSpeakingMustFix(null, att, []), []);
});

t('ieltsWSRewriteSave cho Speaking: câu sửa lại vào hộp ôn câu với khóa sp:', () => {
  let ie = C.ieltsWSAdd(null, 'speaking', Object.assign({ t: 5 }, att));
  const items = [
    { sentence: 'Yesterday my friend go to school with me.', quote: 'my friend go', fix: 'my friend went', cat: 'verb_form', rewrite: 'Yesterday my friend went to school with me.', ok: true },
    { sentence: 'I need a informations about it.', quote: 'a informations', fix: 'some information', cat: 'plural', rewrite: 'I need a information.', ok: false },
  ];
  ie = C.ieltsWSRewriteSave(ie, 'speaking', 'a1', { items }, '2027-01-02');
  assert.ok(C.ieltsWSFind(ie, 'speaking', 'a1').rewrite);
  assert.strictEqual(ie.sentReview['sp:a1:0'].box, C.srsRecord(null, 4, '2027-01-02').box);
  assert.strictEqual(ie.sentReview['sp:a1:1'].box, 1);
  const its = C.ieltsSentReviewItems(ie).filter(x => x.src === 'speaking');
  assert.strictEqual(its.length, 2);
  assert.strictEqual(its[0].id, 'sp:a1:0');
  assert.strictEqual(its[0].corrected, 'Yesterday my friend went to school with me.');
  const due = C.ieltsSentReviewList(ie, '2027-01-03').filter(x => x.id.startsWith('sp:'));
  assert.ok(due.some(x => x.id === 'sp:a1:1' && x.sub.includes('từ bài Speaking')));
  // Writing vẫn dùng khóa e: như cũ
  let w = C.ieltsWSAdd(null, 'writing', { id: 'w1', t: 1, task: 2, answer: 'x' });
  w = C.ieltsWRewriteSave(w, 'w1', { items: [items[0]] }, '2027-01-02');
  assert.ok(w.sentReview['e:w1:0']);
});

t('Buổi nói nhiều Part: lưu, tìm, band cả buổi khi chấm xong hết', () => {
  let ie = null;
  const bands = [{ fc: 6, lr: 6, gra: 5, p: 6 }, { fc: 7, lr: 6, gra: 6, p: 6 }, { fc: 7, lr: 7, gra: 6, p: 6 }];
  ['p1', 'p2', 'p3'].forEach((id, i) => { ie = C.ieltsWSAdd(ie, 'speaking', { id, t: 100 + i, part: i + 1, sess: 'm1', parts: [{ question: 'q', transcript: 'x' }] }); });
  ie = C.ieltsSMockAdd(ie, { id: 'm1', kind: 'mock', t: new Date(2027, 0, 9, 9).getTime(), ids: ['p1', 'p2', 'p3'], topic: 'a gift' });
  assert.strictEqual(C.ieltsSMockAdd(ie, { id: 'x', kind: 'la', ids: [] }).sMocks.length, 1, 'loại buổi lạ bị bỏ');
  const m = C.ieltsSMockFind(ie, 'm1');
  assert.strictEqual(m.day, '2027-01-09');
  let r = C.ieltsSMockResult(ie, m);
  assert.strictEqual(r.graded, 0);
  assert.strictEqual(r.band, null);
  ie = C.ieltsWSSetResult(ie, 'speaking', 'p1', { band: C.ieltsCriteriaBand(bands[0], C.IELTS_S_CRITERIA), bands: bands[0] }, '2027-01-09');
  ie = C.ieltsWSSetResult(ie, 'speaking', 'p2', { band: C.ieltsCriteriaBand(bands[1], C.IELTS_S_CRITERIA), bands: bands[1] }, '2027-01-09');
  r = C.ieltsSMockResult(ie, m);
  assert.strictEqual(r.graded, 2);
  assert.strictEqual(r.band, null, 'chưa chấm đủ thì chưa có band cả buổi');
  ie = C.ieltsWSSetResult(ie, 'speaking', 'p3', { band: C.ieltsCriteriaBand(bands[2], C.IELTS_S_CRITERIA), bands: bands[2] }, '2027-01-09');
  r = C.ieltsSMockResult(ie, m);
  assert.deepStrictEqual(r.bands, { fc: 7, lr: 6, gra: 6, p: 6 });   // 6.67→7, 6.33→6, 5.67→6, 6
  assert.strictEqual(r.band, 6);   // (7+6+6+6)/4 = 6.25 → 6
  // dữ liệu hỏng bị bỏ khi chuẩn hóa
  const n = C.normalizeIelts({ sMocks: [null, { id: 'z' }, { id: 'y', kind: 'daily', ids: ['p1'] }] });
  assert.deepStrictEqual(n.sMocks.map(x => x.id), ['y']);
});

t('ieltsSMockThisWeek: tuần thứ Hai tới Chủ nhật', () => {
  let ie = C.ieltsSMockAdd(null, { id: 'm1', kind: 'mock', t: new Date(2027, 0, 6, 9).getTime(), ids: [] });   // thứ Tư 06/01
  ie = C.ieltsSMockAdd(ie, { id: 'd1', kind: 'daily', t: new Date(2027, 0, 12, 9).getTime(), ids: [] });
  assert.strictEqual(C.ieltsSMockThisWeek(ie, '2027-01-10').id, 'm1');   // Chủ nhật cùng tuần
  assert.strictEqual(C.ieltsSMockThisWeek(ie, '2027-01-11'), null);      // thứ Hai tuần sau, buổi hằng ngày không tính
});

t('Kế hoạch ngày từ 01/01/2027: Nói hằng ngày Part 1–3 (khổ luyện 20/12); thứ Bảy chưa thi thử thì là Giám khảo thử', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const fri = C.dailyPlan('2027-01-08', { state: {}, settings }).find(s => s.id === 'ielts_s');
  assert.strictEqual(fri.suggestedKind, 'daily3');
  assert.strictEqual(fri.target, 3);
  assert.strictEqual(fri.href, '#/ielts/speaking/hang-ngay?p3=1');
  assert.ok(fri.detail.includes('tối đa 3 lỗi'), fri.detail);
  const sat = C.dailyPlan('2027-01-09', { state: {}, settings }).find(s => s.id === 'ielts_s');
  assert.strictEqual(sat.suggestedKind, 'mock');
  assert.strictEqual(sat.target, 3);
  const done = C.ieltsSMockAdd(null, { id: 'm1', kind: 'mock', t: new Date(2027, 0, 6, 9).getTime(), ids: [] });
  assert.strictEqual(C.dailyPlan('2027-01-09', { state: { ielts: done }, settings }).find(s => s.id === 'ielts_s').suggestedKind, 'daily3', 'tuần này thi thử rồi thì thứ Bảy nói như thường');
});

t('grade_ielts_speaking: must_fix ≤3 phải nằm trong lời nói, upgrade một câu', () => {
  const s = TASKS.grade_ielts_speaking;
  const input = { parts: [{ transcript: 'I like it very much. I need a informations.' }, { transcript: 'Yesterday he go to school.' }] };
  const out = {
    bands: { fc: 6, lr: 6, gra: 5, p: 6 }, summary_vi: 'ok', parts: [{}, {}],
    must_fix: [
      { answer: 2, quote: 'he go', fix: 'he went', cat: 'verb_form', severity: 3 },
      { answer: 1, quote: 'not in transcript', fix: 'x' },
      { answer: 1, quote: 'a informations', fix: 'information', cat: 'countable nouns' },
      { answer: 1, quote: 'very much', fix: 'a lot' },
      { answer: 1, quote: 'I like', fix: 'I love' },
    ],
    upgrade: { answer: 1, from: 'I like it very much.', to: "I'm really into it.", why_vi: 'tự nhiên hơn' },
  };
  const r = s.validate(out, input);
  assert.strictEqual(r.must_fix.length, 3);
  assert.deepStrictEqual(r.must_fix.map(x => x.i), [1, 0, 0]);
  assert.strictEqual(r.must_fix[1].cat, 'plural');
  assert.deepStrictEqual(r.upgrade, { i: 0, from: 'I like it very much.', to: "I'm really into it.", why_vi: 'tự nhiên hơn' });
  assert.strictEqual(s.validate(Object.assign({}, out, { upgrade: { from: 'a', to: 'a' } }), input).upgrade, null);
  assert.ok(s.prompt(Object.assign({ intro: '' }, input, { part: 1 })).includes('"must_fix"'));
  // Mỗi gợi ý dùng từ kèm lý do; bài AI quên ghi thì để trống, trang tự ẩn
  assert.deepStrictEqual(s.validate(Object.assign({}, out, { upgrades: [{ from: 'very much', to: 'a great deal', why_vi: ' trang trọng hơn ' }, { from: 'need', to: 'require' }] }), input).upgrades,
    [{ from: 'very much', to: 'a great deal', why_vi: 'trang trọng hơn' }, { from: 'need', to: 'require', why_vi: '' }]);
});

console.log(pass + ' test Đợt 4a đạt');
