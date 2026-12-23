// node tests/nghe-phat-am.test.js — Đợt 4b: Nghe chép theo câu, Nhại theo; Đợt 4c: Phát âm theo lỗi người Việt
const assert = require('assert');
const path = require('path');
const C = require('../js/core.js');
const PRON = require(path.join(__dirname, '..', 'data', 'ielts', 'pron-drills.json'));

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const W = (list) => list.map(([w, s, e]) => ({ w, start: s, end: e }));

t('ieltsSegmentWords: hết câu ở dấu chấm, ở khoảng lặng dài, mốc nới nhưng không lấn câu kề', () => {
  const segs = C.ieltsSegmentWords(W([
    ['Good', 0, 300], ['morning', 320, 600], ['everyone.', 620, 1000],
    ['Today', 1600, 1900], ['we', 1920, 2000], ['will', 2020, 2150], ['visit', 2170, 2400], ['the', 2420, 2500], ['museum', 2520, 3000],
    ['After', 4200, 4400], ['that', 4420, 4600], ['we', 4620, 4700], ['have', 4720, 4900], ['lunch.', 4920, 5300],
  ]));
  assert.deepStrictEqual(segs.map(s => s.text), ['Good morning everyone.', 'Today we will visit the museum', 'After that we have lunch.']);
  assert.strictEqual(segs[0].s, 0);
  assert.strictEqual(segs[0].e, 1.35);             // 1.0 + 0.35
  assert.strictEqual(segs[1].s, 1.45);             // 1.6 - 0.15
  assert.ok(segs[1].e <= 4.2 && segs[1].e === 3.35);
  assert.strictEqual(segs[2].s, 4.05);
  assert.deepStrictEqual(C.ieltsSegmentWords([]), []);
  // Lặng giữa hai câu chỉ 0,4 giây: cắt ở giữa khoảng lặng, câu sau không chồng câu trước
  const close = C.ieltsSegmentWords(W([
    ['Please', 25600, 25900], ['bring', 25920, 26200], ['a', 26220, 26300], ['racket.', 26320, 29750],
    ['To', 30150, 30300], ['book', 30320, 30600], ['a', 30620, 30700], ['place.', 30720, 31000],
  ]));
  assert.strictEqual(close.length, 2);
  assert.strictEqual(close[0].e, 29.95);
  assert.strictEqual(close[1].s, 29.95);
});

t('ieltsSegmentWords: câu quá dài thì cắt ở chỗ nghỉ dài nhất nửa sau; mẩu 1–2 từ gộp vào câu kề', () => {
  const ws = [];
  for (let i = 0; i < 30; i++) ws.push(['w' + i + (i === 21 ? ',' : ''), i * 300, i * 300 + 250]);
  const segs = C.ieltsSegmentWords(W(ws));
  assert.strictEqual(segs.length, 2);
  assert.ok(segs[0].text.endsWith('w21,'), segs[0].text);   // ưu tiên sau dấu phẩy
  const short = C.ieltsSegmentWords(W([['Yes.', 0, 300], ['I', 800, 900], ['think', 920, 1100], ['so', 1120, 1300], ['too.', 1320, 1600]]));
  assert.deepStrictEqual(short.map(s => s.text), ['Yes. I think so too.']);
});

t('ieltsPickCuts: cắt file dài ở chỗ lặng, mỗi đoạn không quá độ dài tối đa', () => {
  const lv = Array.from({ length: 6000 }, (_, i) => (i % 500 >= 490 ? 0.001 : 0.3));   // 300 giây, lặng ở mỗi 25 giây
  const cuts = C.ieltsPickCuts(lv, 0.05, 110);
  assert.ok(cuts.length >= 2);
  const bounds = [0].concat(cuts, [300]);
  for (let i = 1; i < bounds.length; i++) assert.ok(bounds[i] - bounds[i - 1] <= 110 + 1e-9, 'đoạn ' + i + ' dài quá');
  cuts.forEach(c => assert.ok(Math.round(c / 0.05) % 500 >= 488, 'cắt ở chỗ lặng: ' + c));
  assert.deepStrictEqual(C.ieltsPickCuts(new Float32Array(100), 0.05, 110), []);
});

t('ieltsDictTokens và ieltsDictDiff: so từng từ, số viết chữ = số, chính tả Anh–Mỹ coi như nhau', () => {
  assert.deepStrictEqual(C.ieltsDictTokens('Twenty-five percent of 1,200 people, it’s 3.5!'), ['25', 'percent', 'of', '1200', 'people', "it's", '3.5']);
  assert.strictEqual(C.ieltsDictDiff('The colour of the centre is grey.', 'the color of the center is grey').score, 1);
  assert.strictEqual(C.ieltsDictDiff('I realised it in 2019.', 'I realized it in 2019').score, 1);
  assert.notStrictEqual(C.ieltsSpellKey('four'), C.ieltsSpellKey('for'), 'four và for vẫn khác nhau');
  assert.notStrictEqual(C.ieltsSpellKey('filled'), C.ieltsSpellKey('filed'));
  const d = C.ieltsDictDiff('The museum opens at nine on Sundays.', 'the musium open at 9 on sunday today');
  const kinds = d.ops.map(x => x.t + ':' + (x.w || x.typed));
  assert.deepStrictEqual(kinds, ['ok:the', 'sai:museum', 'sai:opens', 'ok:at', 'ok:9', 'ok:on', 'sai:sundays', 'thua:today']);
  assert.strictEqual(d.ops[1].ct, true, 'musium là sai chính tả');
  assert.strictEqual(d.ok, 4);
  assert.strictEqual(d.total, 7);
  assert.strictEqual(d.score, Math.round((4 / 8) * 1000) / 1000);
  const miss = C.ieltsDictDiff('She left early', 'she early');
  assert.deepStrictEqual(miss.ops.map(x => x.t), ['ok', 'thieu', 'ok']);
  assert.strictEqual(C.ieltsDictDiff('', 'x').score, 0);
});

t('ô tìm file nghe: "vol 5" không dính "Vol 01 / test 5", không cần dấu, gõ tắt tên sách cũng ra', () => {
  const k = (q, x) => C.ieltsTimFile(q)(x);
  assert.ok(k('vol 5 test 01', 'Recent Actual Tests / Vol 5 / Test 01 Part 2.mp3') && k('vol 5 test 1', 'Vol 05 / Listening / Test 1 / P2.mp3'));
  assert.ok(!k('vol 5 test 01', 'Vol 01 / test 5 / Part 3.mp3') && !k('part 2', 'Vol 2 / Part 1.mp3') && !k('vol 1', 'Vol 10 / Part 1.mp3'));
  assert.ok(k('cam 16 test 2', 'Cambridge 16 Academic / Test 2 Part 1.mp3') && !k('cam 1', 'Cambridge 16 Academic / Test 1 Part 1.mp3'));
  assert.ok(k('MOON', 'Nghe VOA / total-lunar-eclipse-to-turn-moon-red.mp3') && k('giọng úc', 'Nghe ABC (giong Uc) / a.mp3'));
  assert.ok(!k('vol 3 moon', 'Vol 3 / Test 01 Part 1.mp3') && k('', 'gì cũng được'));
});
t('chia câu dở: đúng file, đúng số đoạn thì nghe tiếp; file đổi hoặc bản hỏng thì nghe lại từ đầu', () => {
  const d = { rel: 'A/b.mp3', name: 'Bài b', n: 3, next: 2, words: [['Hello', 0, 400], ['there.', 400, 900], null] };
  const r = C.ieltsNgheNhapTiep(d, 'A/b.mp3', 3);
  assert.deepStrictEqual([r.next, r.words.length, r.words[1]], [2, 2, { w: 'there.', start: 400, end: 900 }]);
  assert.strictEqual(C.ieltsNgheNhapTiep(d, 'A/b.mp3', 4).next, 0);
  assert.strictEqual(C.ieltsNgheNhapTiep(d, 'A/c.mp3', 3).next, 0);
  [null, [], 'x', {}, { rel: 'A/b.mp3' }, { rel: 'A/b.mp3', n: 3, next: 0 }].forEach(x => assert.strictEqual(C.ieltsNgheNhap(x), null));
  const s = C.ieltsNgheNhap({ rel: 'A/b.mp3', segs: [{ id: 's1', s: 0, e: 2, text: 'Hello.' }, { id: 's2', s: 3, e: 3 }] });
  assert.deepStrictEqual(s.segs, [{ id: 's1', s: 0, e: 2, text: 'Hello.' }]);
  assert.strictEqual(C.ieltsNgheNhapTiep(s, 'A/b.mp3', 0).next, 0, 'đã sang bước soát thì không nghe tiếp nữa');
});
t('Bài nghe: lưu, chuẩn hóa, ghi lượt, hộp ôn chỉ nhận câu chưa tốt, xóa bài xóa luôn hộp', () => {
  const clip = { id: 'c1', rel: 'Cam18/test1-part1.mp3', name: 'Cam 18 T1 P1', segs: [{ id: 'a', s: 0, e: 2.5, text: 'Hello there.' }, { id: 'b', s: 2.5, e: 5, text: 'How can I help?' }, { id: 'x', s: 4, e: 3 }] };
  let ie = C.ieltsNgheSaveClip(null, clip);
  assert.deepStrictEqual(ie.nghe.c1.segs.map(s => s.id), ['a', 'b'], 'câu hỏng (e <= s) bị bỏ');
  assert.strictEqual(ie.nghe.c1.pos, 0);
  ie = C.ieltsNgheRecord(ie, 'c1', 'a', 'd', 1, '2027-01-04');
  assert.ok(!ie.ngheReview['d:c1:a'], 'nghe chép đúng hết lần đầu thì không vào hộp');
  ie = C.ieltsNgheRecord(ie, 'c1', 'b', 'd', 0.6, '2027-01-04');
  assert.strictEqual(ie.ngheReview['d:c1:b'].box, 1);
  ie = C.ieltsNgheRecord(ie, 'c1', 'b', 'sh', 0.8, '2027-01-04');
  assert.ok(!ie.ngheReview['sh:c1:b'], 'nhại từ 75% không vào hộp');
  ie = C.ieltsNgheRecord(ie, 'c1', 'a', 'sh', 0.4, '2027-01-04');
  assert.ok(ie.ngheReview['sh:c1:a']);
  assert.strictEqual(ie.ngheLog.length, 4);
  assert.strictEqual(C.ieltsNgheStats(ie, '2027-01-04').today, 4);
  assert.strictEqual(C.ieltsNgheStats(ie, '2027-01-04').dictAvg, 80);
  assert.deepStrictEqual(C.ieltsNgheReviewList(ie, '2027-01-04'), [], 'ôn hôm nay rồi thì thôi');
  const due = C.ieltsNgheReviewList(ie, '2027-01-05');
  assert.deepStrictEqual(due.map(x => x.id).sort(), ['d:c1:b', 'sh:c1:a']);
  assert.ok(due.find(x => x.id === 'd:c1:b').title.includes('câu 2'));
  // lên hộp khi làm lại đúng ở ngày sau
  const up = C.ieltsNgheRecord(ie, 'c1', 'b', 'd', 1, '2027-01-05');
  assert.ok(up.ngheReview['d:c1:b'].box > 1);
  // chia lại bài làm mất câu b: mục ôn của câu đó bị bỏ qua
  const re = C.ieltsNgheSaveClip(ie, Object.assign({}, ie.nghe.c1, { segs: [ie.nghe.c1.segs[0]] }));
  assert.deepStrictEqual(C.ieltsNgheReviewList(re, '2027-01-05').map(x => x.id), ['sh:c1:a']);
  const rm = C.ieltsNgheRemoveClip(ie, 'c1');
  assert.deepStrictEqual(rm.nghe, {});
  assert.deepStrictEqual(rm.ngheReview, {});
  // Ôn tập chung đếm cả câu nghe tới hạn
  assert.strictEqual(C.planReviewCounts({ state: { ielts: ie }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS } }, '2027-01-05').ielts, 2);
});

t('Kế hoạch ngày có bước Nghe chép hoặc nhại theo 30 câu (khổ luyện 20/12)', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const st = C.dailyPlan('2027-01-04', { state: {}, settings }).find(s => s.id === 'ielts_nghe');
  assert.ok(st);
  assert.strictEqual(st.target, 30);
  assert.strictEqual(st.minutes, 45);
  assert.strictEqual(C.IELTS_NGHE_BATCH, 10, 'trang nghe chép làm từng lượt 10 câu');
  assert.strictEqual(st.href, '#/ielts/nghe-chep');
  assert.ok(st.detail.includes('Chưa có bài nào được chia câu'), st.detail);
  const ie = C.ieltsNgheSaveClip(null, { id: 'c1', rel: 'a.mp3', name: 'A', segs: [{ id: 'a', s: 0, e: 2, text: 'Hi.' }] });
  assert.ok(C.dailyPlan('2027-01-04', { state: { ielts: ie }, settings }).find(s => s.id === 'ielts_nghe').detail.includes('1 bài nghe đã chia 1 câu'));
  // Hai tuần khởi động cũng có (khổ luyện), trừ ngày đợt phỏng vấn gác IELTS
  assert.ok(C.dailyPlan('2026-12-23', { state: {}, settings }).some(s => s.id === 'ielts_nghe'), 'hai tuần khởi động có nghe chép');
  const focusPlan = { focus: { start: '2026-12-17', end: '2026-12-21', pause: ['ielts'] }, days: [] };
  assert.ok(!C.dailyPlan('2026-12-20', { state: {}, settings, motorolaPlan: focusPlan }).some(s => s.id === 'ielts_nghe'), 'ngày gác IELTS thì không có');
});

t('Phát âm: quy tắc đuôi -s/-ed theo âm cuối', () => {
  assert.strictEqual(C.ieltsPronEndingRule('s', 'tʃ'), 'iz');
  assert.strictEqual(C.ieltsPronEndingRule('s', 'θ'), 's');
  assert.strictEqual(C.ieltsPronEndingRule('s', 'n'), 'z');
  assert.strictEqual(C.ieltsPronEndingRule('ed', 'd'), 'id');
  assert.strictEqual(C.ieltsPronEndingRule('ed', 'ʃ'), 't');
  assert.strictEqual(C.ieltsPronEndingRule('ed', 'eɪ'), 'd');
  PRON.items.filter(x => x.kind === 's' || x.kind === 'ed').forEach(x => assert.strictEqual(x.ans, C.ieltsPronEndingRule(x.kind, x.last), x.id));
});

t('Phát âm: chọn câu (tới hạn trước, câu mới xen kẽ nhóm), ghi hộp, ôn tập', () => {
  const items = PRON.items;
  const first = C.ieltsPronPick(null, items, '2027-01-04', 10);
  assert.strictEqual(first.length, 10);
  assert.ok(new Set(first.slice(0, 5).map(x => x.group)).size === 5, 'năm câu đầu thuộc năm nhóm khác nhau');
  assert.ok(C.ieltsPronPick(null, items, '2027-01-04', 50, 'ed').every(x => x.group === 'ed'));
  let ie = C.ieltsPronRecord(null, 'ed-worked', false, '2027-01-04');
  ie = C.ieltsPronRecord(ie, 'nhan-economy', true, '2027-01-04');
  const again = C.ieltsPronRecord(ie, 'ed-worked', true, '2027-01-04');
  assert.strictEqual(again.pronReview['p:ed-worked'].box, 1, 'làm lại trong ngày không đẩy hộp');
  assert.deepStrictEqual(C.ieltsPronReviewList(ie, items, '2027-01-05').map(x => x.itemId), ['ed-worked']);
  const next = C.ieltsPronPick(ie, items, '2027-01-05', 3);
  assert.strictEqual(next[0].id, 'ed-worked', 'câu tới hạn đứng đầu');
  assert.ok(!next.some(x => x.id === 'nhan-economy'), 'câu đã luyện chưa tới hạn không hỏi lại');
  const stats = C.ieltsPronStats(ie, items);
  assert.strictEqual(stats.ed.seen, 1);
  assert.strictEqual(stats.ed.total, items.filter(x => x.group === 'ed').length);
  assert.strictEqual(C.planReviewCounts({ state: { ielts: ie }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS } }, '2027-01-05').ielts, 1);
  assert.deepStrictEqual(C.normalizeIelts({ pronReview: [1] }).pronReview, {});
});

console.log(pass + ' test Đợt 4b, 4c đạt');
