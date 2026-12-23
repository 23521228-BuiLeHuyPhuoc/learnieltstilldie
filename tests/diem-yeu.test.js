// node tests/diem-yeu.test.js — Đợt 6b: điểm xuất phát, điểm yếu sau thi thử, lộ trình tới lần thi thử sau, bước "Sửa điểm yếu"
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const at = (d, h) => new Date(d + 'T' + String(h || 9).padStart(2, '0') + ':00:00').getTime();
const key40 = () => { const k = {}; for (let i = 1; i <= 40; i++) k[i] = 'a'; return k; };
const typesOf = ranges => { const o = {}; ranges.forEach(([a, b, ty]) => { for (let i = a; i <= b; i++) o[i] = ty; }); return o; };
const answers = wrong => { const a = {}; for (let i = 1; i <= 40; i++) a[i] = wrong.includes(i) ? 'b' : 'a'; return a; };
function rec(st, skill, name, d, h, wrong, ranges, causes) {
  const r = C.ieltsRecordAttempt(st, { skill, name, answers: answers(wrong), key: key40(), types: typesOf(ranges), t: at(d, h), day: d });
  let s = r.ielts;
  (causes || []).forEach(([n, c]) => { s = C.ieltsSetCause(s, r.attempt.id, n, c); });
  return { st: s, id: r.attempt.id };
}
const R_TYPES = [[1, 7, 'tfng'], [8, 13, 'summary'], [14, 20, 'headings'], [21, 26, 'mcq'], [27, 33, 'ynng'], [34, 40, 'sentence']];
const sp = (sec, pauses, wpm) => ({ question: 'q', transcript: 'I think that is right', seconds: sec, speech: { giayNoi: sec, tuMoiPhut: wpm || 105, soTu: Math.round(sec * 1.8), khoangLang: Array.from({ length: pauses }, () => ({ s: 1 })), tuDem: [] } });

// Lần thi thử đầu tiên 07/02/2027 đủ 4 kỹ năng: Listening 8.0 (đã tới đích), Reading 7.0, Writing 5.5, Speaking 5.5
function scenarioA() {
  let st = C.normalizeIelts({});
  // Luyện Reading 20/01 (trong 4 tuần trước): Matching headings sai 4/6, Diagram chỉ có 3 câu
  st = rec(st, 'reading', 'Cambridge 12 Test 1 Reading', '2027-01-20', 9, [14, 15, 16, 17, 20, 21, 22],
    [[1, 7, 'tfng'], [8, 13, 'summary'], [14, 19, 'headings'], [20, 22, 'diagram'], [23, 40, 'mcq']], [[14, 'paraphrase'], [15, 'paraphrase']]).st;
  // 5 bài nói trước buổi thi: 2 lần ngập ngừng/phút
  for (let i = 0; i < 5; i++) st = C.ieltsWSAdd(st, 'speaking', { id: 'ps' + i, t: at('2027-01-2' + (5 + i)), part: 2, parts: [sp(60, 2)] });
  const s = C.ieltsFMStart(st, '2027-02-07', at('2027-02-07', 8));
  st = s.ielts;
  const fm = s.fm;
  const l = rec(st, 'listening', 'Cambridge 17 Test 2 Listening', '2027-02-07', 10, [11, 12, 13, 14, 15],
    [[1, 10, 'form'], [11, 20, 'mcq'], [21, 30, 'matching'], [31, 40, 'form']]);
  st = l.st;
  const r = rec(st, 'reading', 'Cambridge 17 Test 2 Reading', '2027-02-07', 11, [14, 15, 16, 17, 18, 2, 3, 9], R_TYPES, [[16, 'paraphrase'], [17, 'paraphrase']]);
  st = r.st;
  st = C.ieltsWSAdd(st, 'writing', { id: 'mw1', t: at('2027-02-07', 12), task: 1, type: 'bar', answer: 'x', result: { band: 6, bands: { ta: 6, cc: 6, lr: 6.5, gra: 6 } } });
  st = C.ieltsWSAdd(st, 'writing', { id: 'mw2', t: at('2027-02-07', 13), task: 2, type: 'opinion', answer: 'x', result: { band: 5.5, bands: { ta: 6, cc: 5.5, lr: 6, gra: 6 }, must_fix: [{ cat: 'verb_form', quote: 'he go', fix: 'he goes' }] } });
  const res = (band, b, mf) => ({ band, bands: b, must_fix: mf || [] });
  st = C.ieltsWSAdd(st, 'speaking', { id: 'sp1', t: at('2027-02-09', 9), part: 1, parts: [sp(40, 3)], result: res(5.5, { fc: 5, lr: 6, gra: 6, p: 6 }) });
  st = C.ieltsWSAdd(st, 'speaking', { id: 'sp2', t: at('2027-02-09', 10), part: 2, parts: [sp(70, 5)], result: res(5.5, { fc: 5, lr: 6, gra: 6, p: 6.5 }, [{ cat: 'verb_form', quote: 'she like', fix: 'she likes' }]) });
  st = C.ieltsWSAdd(st, 'speaking', { id: 'sp3', t: at('2027-02-09', 11), part: 3, parts: [sp(50, 2)], result: res(6, { fc: 6, lr: 6, gra: 6, p: 6 }) });
  st.sMocks = st.sMocks.concat([{ id: 'sm1', t: at('2027-02-09', 8), day: '2027-02-09', kind: 'mock', ids: ['sp1', 'sp2', 'sp3'] }]);
  [['l', l.id], ['r', r.id], ['w1', 'mw1'], ['w2', 'mw2'], ['s', 'sm1']].forEach(([slot, id]) => { st = C.ieltsFMAttach(st, fm.id, slot, id); });
  return { st: C.normalizeIelts(st), fm: C.normalizeIelts(st).fullMocks.find(m => m.id === fm.id), lId: l.id, rId: r.id };
}

t('Điểm xuất phát: chưa thi thử thì là bài có band đầu tiên; có lần thi thử đủ 4 kỹ năng thì lấy lần đó cho cả 4', () => {
  const pre = rec(C.normalizeIelts({}), 'reading', 'Cambridge 12 Test 1 Reading', '2027-01-20', 9, [1, 2, 3], R_TYPES).st;
  const b0 = C.ieltsBaseline(pre);
  assert.strictEqual(b0.reading.src, 'diag');
  assert.strictEqual(b0.reading.day, '2027-01-20');
  assert.strictEqual(b0.listening, null);
  assert.strictEqual(b0.fullMock, null);
  const { st, fm } = scenarioA();
  const b = C.ieltsBaseline(st);
  assert.strictEqual(b.fullMock, fm.id);
  ['listening', 'reading', 'writing', 'speaking'].forEach(sk => { assert.strictEqual(b[sk].src, 'mock', sk); assert.strictEqual(b[sk].day, '2027-02-07', sk); });
  assert.deepStrictEqual([b.listening.band, b.reading.band, b.writing.band, b.speaking.band], [8, 7, 5.5, 5.5]);
  // Mốc quý và đường tiến độ tính từ đó: ngay lúc thi thử không kỹ năng nào chậm mốc
  const rep = C.ieltsFMReport(st, fm, {});
  ['listening', 'reading', 'writing', 'speaking'].forEach(sk => assert.strictEqual(rep.skills[sk].behind, 0, sk));
  assert.strictEqual(C.ieltsSkillTrack(st, {}, '2027-02-08').reading.startDay, '2027-02-07');
  // Lần thi thử thiếu Speaking: kỹ năng đã thi lấy band lần thi đó, Speaking vẫn lấy bài có band đầu tiên
  const part = C.normalizeIelts(Object.assign({}, st, { fullMocks: st.fullMocks.map(m => Object.assign({}, m, { s: null })) }));
  const bp = C.ieltsBaseline(part);
  assert.strictEqual(bp.fullMock, null);
  assert.strictEqual(bp.reading.src, 'mock');
  assert.strictEqual(bp.speaking.src, 'diag');
});

t('Chọn điểm yếu: xoay vòng theo thứ tự kỹ năng, lý do bằng số, nối với bài có sẵn; kỹ năng đã tới đích không xét', () => {
  const { st, fm } = scenarioA();
  const wk = C.ieltsWeaknesses(st, fm, {});
  // Không kỹ năng nào chậm mốc (vừa là điểm xuất phát): xếp theo khoảng cách tới đích, Writing và Speaking cách 1.5, Reading 1
  assert.deepStrictEqual(wk.order, ['writing', 'speaking', 'reading']);
  assert.ok(wk.notes.some(n => n.includes('Listening đã tới đích')), wk.notes.join(' | '));
  // Khổ luyện 20/12: mỗi kỹ năng tối đa 2 mục (bỏ trần 3 mục cả buổi), lấy xoay vòng: vòng một rồi vòng hai
  assert.deepStrictEqual(wk.items.map(w => w.id), ['writing:cc', 'speaking:fc', 'reading:headings', 'writing:gra', 'speaking:gra', 'reading:tfng']);
  assert.deepStrictEqual(wk.skills, ['listening', 'reading', 'writing', 'speaking'], 'cả 4 kỹ năng đã đủ số liệu để xét');
  const [w, s, r] = wk.items;
  assert.strictEqual(w.task, 2, 'CC thấp hơn ở Task 2');
  assert.strictEqual(w.wtype, 'opinion');
  assert.strictEqual(w.reason, 'CC thấp nhất trong 4 tiêu chí (Task 1: 6.0, Task 2: 5.5).');
  assert.strictEqual(w.why, 'còn cách đích 1.5 band');
  assert.deepStrictEqual(w.links.map(x => x.href), ['#/ielts/writing/bai-hoc/w2-opinion', '#/ielts/writing/bai-hoc/w2-tong-quan']);
  assert.strictEqual(s.part, 1, 'FC bằng nhau ở Part 1 và 2 thì lấy Part đầu');
  assert.ok(s.reason.startsWith('FC 5.0 thấp nhất trong 4 tiêu chí (cả buổi nói, Part 1 thấp nhất).'), s.reason);
  assert.ok(s.reason.includes('Ngập ngừng 3.8 lần/phút, 5 bài trước trung bình 2.'), s.reason);
  assert.ok(s.reason.includes('Part 2 nói 1:10 trên tối đa 2 phút.'), s.reason);
  assert.deepStrictEqual(s.links.map(x => x.href), ['#/ielts/speaking/bai-hoc/s-p1']);
  // Reading: Matching headings sai 5/7 trong đề, 4/6 khi luyện; Diagram 3/3 nhưng chưa đủ 4 câu nên không tính
  assert.deepStrictEqual(r.mock, { total: 7, wrong: 5, nums: [14, 15, 16, 17, 18] });
  assert.deepStrictEqual(r.prac, { total: 6, wrong: 4 });
  assert.strictEqual(r.reason, 'Sai 5/7 câu trong đề thi thử, 4/6 câu khi luyện 4 tuần trước. Nguyên nhân bạn ghi nhiều nhất: "Không nhận ra paraphrase" (4 lần).');
  assert.deepStrictEqual(r.links.map(x => x.href), ['#/ielts/chien-thuat/r-headings', '#/ielts/doc/lam?dang=headings']);
  // Có danh sách bài thật thì chỉ nối bài có trong danh sách
  const wk2 = C.ieltsWeaknesses(st, fm, {}, { lessons: [{ id: 'w2-tong-quan', title: 'Task 2: bố cục' }], strategies: [], errLessons: [] });
  assert.deepStrictEqual(wk2.items[0].links, [{ label: 'Bài học: Task 2: bố cục', href: '#/ielts/writing/bai-hoc/w2-tong-quan' }]);
  assert.deepStrictEqual(wk2.items[2].links.map(x => x.href), ['#/ielts/doc/lam?dang=headings']);
});

t('Chọn điểm yếu: kỹ năng chậm mốc xét trước, một kỹ năng tối đa 2 mục; tiêu chí bằng nhau thì xét sổ lỗi', () => {
  const A = scenarioA();
  let st = A.st;
  // Lần 2 ngày 07/03 chỉ làm Listening, Reading: Reading 6.0 trong khi mốc lúc đó khoảng 7.3
  const s2 = C.ieltsFMStart(st, '2027-03-07', at('2027-03-07', 8));
  st = s2.ielts;
  const l2 = rec(st, 'listening', 'Cambridge 18 Test 1 Listening', '2027-03-07', 10, [1, 2, 3, 4, 5], [[1, 40, 'form']]);
  st = l2.st;
  const r2 = rec(st, 'reading', 'Cambridge 18 Test 1 Reading', '2027-03-07', 11, [1, 2, 3, 4, 5, 14, 15, 16, 17, 8, 9, 10], R_TYPES);
  st = C.ieltsFMAttach(C.ieltsFMAttach(r2.st, s2.fm.id, 'l', l2.id), s2.fm.id, 'r', r2.id);
  const fm2 = C.normalizeIelts(st).fullMocks.find(m => m.id === s2.fm.id);
  const wk = C.ieltsWeaknesses(st, fm2, {});
  assert.deepStrictEqual(wk.order, ['reading']);
  assert.ok(wk.items[0].why.startsWith('chậm mốc'), wk.items[0].why);
  // Cộng cả đề thi thử lần 1 (trong 4 tuần trước): headings 9/14, tfng 7/14, summary 4/12
  assert.deepStrictEqual(wk.items.map(w => w.id), ['reading:headings', 'reading:tfng']);
  assert.ok(wk.notes.some(n => n.includes('Writing chưa làm')), wk.notes.join(' | '));
  assert.ok(!wk.notes.some(n => n.includes('Chỉ tìm được')), 'Reading đã đủ 2 mục của kỹ năng');
  // Writing: TA và GRA cùng 6.0 sau CC; GRA có nhóm lỗi "Chia động từ" lặp trong sổ lỗi nên đứng trước TA
  const wkA = C.ieltsWeaknesses(A.st, A.fm, {});
  assert.strictEqual(wkA.items.length, 6);
  const onlyW = C.normalizeIelts(Object.assign({}, A.st, { fullMocks: A.st.fullMocks.map(m => Object.assign({}, m, { l: null, r: null, s: null })) }));
  const wkW = C.ieltsWeaknesses(onlyW, onlyW.fullMocks[0], {});
  assert.deepStrictEqual(wkW.items.map(w => w.id), ['writing:cc', 'writing:gra']);
  assert.ok(wkW.items[1].reason.startsWith('GRA thấp thứ hai'), wkW.items[1].reason);
  assert.ok(wkW.items[1].reason.includes('Sổ lỗi: "Chia động từ" lặp 2 lần trong 5 bài gần nhất.'), wkW.items[1].reason);
  assert.deepStrictEqual(wkW.items[1].links.map(x => x.href), ['#/ielts/so-loi/verb_form']);
  // Đề chưa ghi dạng câu: nói rõ là chưa tìm được dạng yếu
  const noType = C.normalizeIelts(Object.assign({}, A.st));
  noType.attempts = noType.attempts.map(a => (a.id === A.rId ? Object.assign({}, a, { types: {} }) : a));
  const wkN = C.ieltsWeaknesses(noType, A.fm, {});
  assert.ok(!wkN.items.some(w => w.skill === 'reading'));
  assert.ok(wkN.notes.some(n => n.includes('chưa ghi dạng câu')));
  assert.ok(!wkN.skills.includes('reading'), 'đề chưa có dạng câu thì kỹ năng đó chưa tính là đã xét (có dạng câu là lộ trình tự cập nhật)');
});

const KEEP3 = ['writing:cc', 'speaking:fc', 'reading:headings'];
t('Lộ trình 4 tuần: mỗi tuần 6 việc chia đều, xoay vòng giữa các điểm yếu; tuần 4 mỗi điểm yếu một bài kiểm tra', () => {
  const { st, fm } = scenarioA();
  // Khổ luyện 20/12: mỗi điểm yếu ít nhất 2 việc một tuần, nên đủ 6 điểm yếu là 12 việc một tuần
  const all = C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-10');
  assert.deepStrictEqual([1, 2, 3, 4].map(n => all.tasks.filter(x => x.week === n).length), [12, 12, 12, 6]);
  assert.deepStrictEqual(all.skills, ['listening', 'reading', 'writing', 'speaking']);
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, KEEP3, '2027-02-10');
  assert.strictEqual(d.weeks, 4);
  assert.strictEqual(d.weekly, false);
  assert.deepStrictEqual([1, 2, 3, 4].map(n => d.tasks.filter(x => x.week === n).length), [6, 6, 6, 3]);
  const w1 = d.tasks.filter(x => x.week === 1);
  assert.deepStrictEqual(w1.map(x => x.wid), ['writing:cc', 'speaking:fc', 'reading:headings', 'writing:cc', 'speaking:fc', 'reading:headings']);
  assert.ok(w1[0].title.startsWith('Đọc bài học'), w1[0].title);
  assert.strictEqual(w1[3].href, '#/ielts/writing/lai/mw2');
  assert.strictEqual(w1[3].replacesW, true);
  assert.strictEqual(w1[4].href, '#/ielts/speaking/lai/sp1');
  assert.strictEqual(w1[2].title, 'Đọc bài chiến thuật Matching headings');
  assert.strictEqual(w1[5].title, 'Làm lại 5 câu Matching headings đã sai trong đề thi thử');
  assert.ok(w1[5].detail.startsWith('Câu 14, 15, 16, 17, 18.'));
  const w2 = d.tasks.filter(x => x.week === 2);
  assert.strictEqual(w2[0].href, '#/ielts/writing/lam?task=2&type=opinion&nguon=sach&de=tiep');
  assert.ok(w2.every(x => x.minutes <= 50));
  // Reading tuần 2: mở phần chưa làm có dạng này; dạng chỉ nằm ở một Passage trong đề thi thử nên không chỉ định Passage
  const rw2 = w2.find(x => x.wid === 'reading:headings');
  assert.deepStrictEqual([rw2.title, rw2.href, rw2.lrType, rw2.lrSec], ['Làm 1 Passage có câu Matching headings', '#/ielts/lam/reading?dang=headings', 'headings', null]);
  const w3 = d.tasks.filter(x => x.week === 3);
  assert.ok(w3.find(x => x.wid === 'reading:headings').title.includes('bấm 20 phút'));
  assert.ok(w3.some(x => x.title === 'Ôn câu sai mới phát sinh'));
  const w4 = d.tasks.filter(x => x.week === 4);
  assert.ok(w4.every(x => x.title.startsWith('Kiểm tra')), w4.map(x => x.title).join(' | '));
  assert.strictEqual(w4.find(x => x.wid === 'speaking:fc').href, '#/ielts/speaking/thi-thu/lam');
  assert.ok(w4.find(x => x.wid === 'reading:headings').detail.startsWith('So với lúc thi thử: sai 5/7'));
  assert.strictEqual(new Set(d.tasks.map(x => x.id)).size, d.tasks.length, 'mã việc không trùng');
  // Bỏ một điểm yếu: 2 điểm yếu còn lại mỗi tuần 3 việc
  const d2 = C.ieltsRoadmapDraft(st, fm, {}, null, ['writing:cc', 'reading:headings'], '2027-02-10');
  assert.deepStrictEqual(d2.items.map(x => x.id), ['writing:cc', 'reading:headings']);
  assert.deepStrictEqual(d2.dropped, ['speaking:fc', 'writing:gra', 'speaking:gra', 'reading:tfng']);
  assert.deepStrictEqual([1, 2, 3, 4].map(n => d2.tasks.filter(x => x.week === n).length), [6, 6, 6, 2]);
  // Từ sau 30/06/2027 thi thử mỗi tuần: lộ trình 1 tuần, chỉ luyện đúng dạng có giờ
  const d3 = C.ieltsRoadmapDraft(st, fm, {}, null, KEEP3, '2027-07-05');
  assert.strictEqual(d3.weeks, 1);
  assert.strictEqual(d3.tasks.length, 6);
  assert.ok(d3.tasks.filter(x => x.wid === 'reading:headings').every(x => x.title.includes('bấm 20 phút')));
  assert.ok(d3.tasks.filter(x => x.wid === 'writing:cc').every(x => x.title.includes('trong 40 phút')));
  // Không giữ điểm yếu nào thì không có việc
  assert.strictEqual(C.ieltsRoadmapDraft(st, fm, {}, null, [], '2027-02-10').tasks.length, 0);
});

t('Áp dụng lộ trình, đánh dấu xong, việc của hôm nay theo tuần; áp dụng lại giữ việc đã xong; hết 4 tuần thì thôi', () => {
  const { st, fm } = scenarioA();
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, KEEP3, '2027-02-10');
  let ie = C.ieltsRoadmapApply(st, d, '2027-02-10', at('2027-02-10'));
  assert.strictEqual(ie.roadmaps.length, 1);
  const rm = ie.roadmaps[0];
  assert.strictEqual(rm.start, '2027-02-10');
  assert.ok(C.normalizeIelts(JSON.parse(JSON.stringify(ie))).roadmaps.length === 1, 'lưu được qua JSON');
  let now = C.ieltsRoadmapNow(ie, '2027-02-10');
  assert.strictEqual(now.week, 1);
  assert.strictEqual(now.next.id, d.tasks[0].id);
  ie = C.ieltsRoadmapToggle(ie, rm.id, d.tasks[0].id, '2027-02-10');
  now = C.ieltsRoadmapNow(ie, '2027-02-11');
  assert.strictEqual(now.next.id, d.tasks[1].id);
  assert.strictEqual(now.done, 1);
  // Bấm lại thì bỏ đánh dấu
  assert.strictEqual(C.ieltsRoadmapNow(C.ieltsRoadmapToggle(ie, rm.id, d.tasks[0].id), '2027-02-11').done, 0);
  // Xong hết việc tuần 1: kế hoạch ngày chưa giao việc tuần 2 trước hạn
  d.tasks.filter(x => x.week === 1).forEach(x => { if (x.id !== d.tasks[0].id) ie = C.ieltsRoadmapToggle(ie, rm.id, x.id, '2027-02-12'); });
  now = C.ieltsRoadmapNow(ie, '2027-02-13');
  assert.strictEqual(now.next, null);
  assert.strictEqual(now.active, true);
  assert.strictEqual(C.ieltsRoadmapNow(ie, '2027-02-17').next.week, 2);
  // Áp dụng lại (bỏ Speaking): giữ việc đã xong của các điểm yếu còn lại
  const d2 = C.ieltsRoadmapDraft(st, fm, {}, null, ['writing:cc', 'reading:headings'], '2027-02-13');
  ie = C.ieltsRoadmapApply(ie, d2, '2027-02-13', at('2027-02-13'));
  assert.strictEqual(ie.roadmaps.length, 1);
  assert.strictEqual(ie.roadmaps[0].start, '2027-02-10', 'giữ ngày bắt đầu');
  assert.strictEqual(ie.roadmaps[0].since, at('2027-02-10'), 'giữ mốc tính tiến bộ');
  const kept = ie.roadmaps[0].tasks.filter(x => x.doneDay).map(x => x.id);
  assert.ok(kept.includes('writing:cc:1:1') && kept.includes('reading:headings:1:2'), kept.join(','));
  // Qua 4 tuần: hết hạn
  const exp = C.ieltsRoadmapNow(ie, '2027-03-10');
  assert.strictEqual(exp.expired, true);
  assert.strictEqual(exp.next, null);
  assert.strictEqual(C.ieltsRoadmapNow(C.normalizeIelts({}), '2027-02-10'), null);
});

t('Tiến bộ từng điểm yếu từ ngày áp dụng: tỉ lệ sai dạng câu, band tiêu chí', () => {
  const { st, fm } = scenarioA();
  let ie = C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-10'), '2027-02-10', at('2027-02-10'));
  ie = rec(ie, 'reading', 'Cambridge 11 Test 1 Reading', '2027-02-20', 9, [14, 15], R_TYPES).st;
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'nw', t: at('2027-02-21'), task: 2, type: 'opinion', answer: 'x', result: { band: 6, bands: { ta: 6, cc: 6, lr: 6, gra: 6 } } });
  const pg = C.ieltsRoadmapProgress(ie, ie.roadmaps[0]);
  assert.deepStrictEqual(pg['reading:headings'], { total: 7, wrong: 2 });
  assert.deepStrictEqual(pg['writing:cc'], { n: 1, last: 6, avg: 6 });
  assert.deepStrictEqual(pg['speaking:fc'], { n: 0, last: null, avg: null });
  // Áp dụng ngay sau buổi thi: bài của chính lần thi thử không tính là tiến bộ
  const same = C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-09'), '2027-02-09', at('2027-02-09', 20));
  const pg0 = C.ieltsRoadmapProgress(same, same.roadmaps[0]);
  assert.deepStrictEqual(pg0['reading:headings'], { total: 0, wrong: 0 });
  assert.strictEqual(pg0['writing:cc'].n, 0);
  assert.strictEqual(pg0['speaking:fc'].n, 0);
  // 22/12: lộ trình tự áp dụng từ kỹ năng thi đầu tiên, các kỹ năng còn lại của cùng lần thi nộp sau mốc: vẫn không phải bài luyện
  const early = Object.assign({}, same, { roadmaps: [Object.assign({}, same.roadmaps[0], { since: 1, t: 1 })] });
  const pg1 = C.ieltsRoadmapProgress(Object.assign({}, early, {
    attempts: early.attempts.filter(a => a.id === fm.l || a.id === fm.r), writing: early.writing.filter(a => a.id === fm.w1 || a.id === fm.w2),
  }), early.roadmaps[0]);
  assert.deepStrictEqual(pg1['reading:headings'], { total: 0, wrong: 0 });
  assert.strictEqual(pg1['writing:cc'].n, 0);
});

t('Kế hoạch ngày: bước "Sửa điểm yếu" thay kỹ năng tập trung của tuần; bài viết lại thay bài Writing của ngày', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const { st, fm } = scenarioA();
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, KEEP3, '2027-02-10');
  let ie = C.ieltsRoadmapApply(st, d, '2027-02-10', at('2027-02-10'));
  const plan = C.dailyPlan('2027-02-11', { state: { ielts: ie }, settings });
  const yeu = plan.find(s => s.id === 'ielts_yeu');
  assert.ok(yeu, plan.map(s => s.id).join(','));
  assert.strictEqual(yeu.kind, 'ielts_yeu');
  assert.strictEqual(yeu.taskId, d.tasks[0].id);
  assert.strictEqual(yeu.href, '#/ielts/lo-trinh?viec=' + encodeURIComponent(d.tasks[0].id));
  assert.ok(yeu.label.startsWith('Sửa điểm yếu: Đọc bài học'), yeu.label);
  assert.ok(yeu.detail.startsWith('Tuần 1/4 · Writing · Coherence and Cohesion'), yeu.detail);
  assert.ok(yeu.minutes >= 15 && yeu.minutes <= 30);
  assert.ok(!plan.find(s => s.id === 'ielts').detail.includes('Tuần này tập trung'), 'không còn ghi kỹ năng tập trung');
  assert.ok(plan.some(s => s.id === 'ielts_w'), 'việc đọc bài học không thay bài Writing');
  ['ielts_sent', 'ielts_s', 'ielts_nghe'].forEach(x => assert.ok(plan.some(s => s.id === x), x + ' là phần sàn, vẫn giữ'));
  // Xong 3 việc đầu: việc kế là viết lại bài Task 2 của buổi thi thử, thay bài Writing của ngày
  d.tasks.slice(0, 3).forEach(x => { ie = C.ieltsRoadmapToggle(ie, ie.roadmaps[0].id, x.id, '2027-02-11'); });
  const plan2 = C.dailyPlan('2027-02-12', { state: { ielts: ie }, settings });
  assert.strictEqual(plan2.find(s => s.id === 'ielts_yeu').taskId, 'writing:cc:1:2');
  assert.ok(!plan2.some(s => s.id === 'ielts_w'));
  // Hết việc tới hạn trong tuần: không có bước, kế hoạch quay về như cũ
  d.tasks.filter(x => x.week === 1).forEach(x => { if (!ie.roadmaps[0].tasks.find(y => y.id === x.id).doneDay) ie = C.ieltsRoadmapToggle(ie, ie.roadmaps[0].id, x.id, '2027-02-12'); });
  const plan3 = C.dailyPlan('2027-02-13', { state: { ielts: ie }, settings });
  assert.ok(!plan3.some(s => s.id === 'ielts_yeu'));
  assert.ok(plan3.some(s => s.id === 'ielts_w'));
  // Chưa thi thử: không có bước Sửa điểm yếu
  assert.ok(!C.dailyPlan('2027-02-11', { state: {}, settings }).some(s => s.id === 'ielts_yeu'));
});

// Lần thi thử mới làm riêng Listening (giống bài thật 19/12/2026): điền từ sai 12/26, dồn ở Part 2 và Part 4; trắc nghiệm sai 2/8 ở Part 3
function scenarioL() {
  const s = C.ieltsFMStart(C.normalizeIelts({}), '2026-12-18', at('2026-12-18', 20));
  const l = rec(s.ielts, 'listening', 'Cambridge 15 Test 1 Listening', '2026-12-19', 21, [4, 15, 16, 17, 18, 20, 28, 30, 31, 33, 34, 35, 38, 39],
    [[1, 10, 'form'], [11, 14, 'mcq'], [15, 20, 'form'], [21, 26, 'matching'], [27, 30, 'mcq'], [31, 40, 'form']]);
  const st = C.ieltsFMAttach(l.st, s.fm.id, 'l', l.id);
  return { st, fm: st.fullMocks[0], lId: l.id };
}

t('20/12: lộ trình Listening luyện đúng Part sai nhiều nhất, xoay vòng, mở phần chưa làm trong kho', () => {
  const { st, fm, lId } = scenarioL();
  const att = st.attempts.find(x => x.id === lId);
  assert.deepStrictEqual(C.ieltsTypeWeakSecs(att, 'form'), [1, 3], 'Part 2 sai 5/6, Part 4 sai 6/10; Part 1 sai 1/10 dưới mức chung');
  assert.deepStrictEqual(C.ieltsTypeWeakSecs(att, 'mcq'), [2]);
  assert.deepStrictEqual(C.ieltsTypeWeakSecs(att, 'matching'), [], 'dạng không sai câu nào');
  assert.deepStrictEqual(C.ieltsTypeWeakSecs(null, 'form'), []);
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, null, '2026-12-20');
  assert.deepStrictEqual(d.items.map(x => x.id), ['listening:form', 'listening:mcq']);
  assert.deepStrictEqual([1, 2, 3, 4].map(n => d.tasks.filter(x => x.week === n).length), [6, 6, 6, 2]);
  const form = d.tasks.filter(x => x.lrType === 'form');
  assert.deepStrictEqual(form.map(x => [x.week, x.lrSec]), [[1, 1], [2, 3], [2, 1], [2, 3], [3, 1], [3, 3], [4, 3]]);
  assert.strictEqual(form[0].href, '#/ielts/lam/listening?dang=form&phan=1');
  assert.ok(form[0].title.startsWith('Làm 1 đề Part 2 có câu '), form[0].title);
  assert.ok(form[0].detail.includes('nhiều nhất ở Part 2, Part 4.'), form[0].detail);
  assert.ok(form[0].detail.includes('transcript') && !form[4].detail.includes('transcript'), 'chỉ bài chưa bấm giờ mới nhắc mở transcript');
  assert.ok(d.tasks.filter(x => x.lrType === 'mcq').every(x => x.lrSec === 2));
});

t('20/12: hai tuần khởi động vẫn có bước "Sửa điểm yếu" ngay khi áp dụng, kể cả trong đợt phỏng vấn; bài đầu vào giữ nguyên', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const { st, fm } = scenarioL();
  assert.ok(!C.dailyPlan('2026-12-20', { state: { ielts: st }, settings }).some(x => x.id === 'ielts_yeu'), 'chưa áp dụng thì chưa có');
  let ie = C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, null, null, '2026-12-20'), '2026-12-20', at('2026-12-20', 8));
  const focusPlan = { focus: { start: '2026-12-17', end: '2026-12-21', pause: ['ielts', 'grammar'] }, days: [] };
  assert.ok(C.planFocus(focusPlan, '2026-12-20').pause.includes('ielts'), 'dữ liệu thử đúng là đang gác IELTS');
  [{}, { motorolaPlan: focusPlan }].forEach(x => {
    const p = C.dailyPlan('2026-12-20', Object.assign({ state: { ielts: ie }, settings }, x));
    const yeu = p.filter(q => q.id === 'ielts_yeu');
    assert.strictEqual(yeu.length, 1, p.map(q => q.id).join());
    assert.ok(yeu[0].detail.startsWith('Tuần 1/4 · Listening'), yeu[0].detail);
    assert.ok(p.some(q => q.id === 'ielts_diag'), 'bài đầu vào vẫn còn');
    assert.ok(!p.some(q => q.id === 'ielts'), 'hai tuần khởi động chưa có phần sách theo tuần');
  });
  // Tắt track IELTS thì thôi; qua 01/01 mỗi ngày vẫn chỉ có một bước
  assert.ok(!C.dailyPlan('2026-12-20', { state: { ielts: ie }, settings: { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { ielts: false }) } }).some(x => x.id === 'ielts_yeu'));
  assert.strictEqual(C.dailyPlan('2027-01-02', { state: { ielts: ie }, settings }).filter(x => x.id === 'ielts_yeu').length, 1);
});

t('20/12: chấm xong một Part đúng dạng thì biết đó là việc nào của lộ trình', () => {
  const { st, fm, lId } = scenarioL();
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, null, '2026-12-20');
  let ie = C.ieltsRoadmapApply(st, d, '2026-12-20', at('2026-12-20', 8));
  const k = '2026-12-21';
  const part = (sec, ty, h) => {
    const [, a, b] = C.IELTS_SKILLS.listening.sections[sec];
    const ans = {}, key = {}, types = {};
    for (let n = a; n <= b; n++) { ans[n] = 'a'; key[n] = 'a'; types[n] = ty; }
    return C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'Cambridge 10 Test 1 Listening', section: sec, answers: ans, key, types, t: at(k, h), day: k }).attempt;
  };
  const w1 = ty => d.tasks.find(x => x.week === 1 && x.lrType === ty);
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, part(1, 'form', 9), '', k).id, w1('form').id, 'đúng dạng, đúng Part');
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, part(2, 'mcq', 9), d.tasks[0].id, k).id, w1('mcq').id);
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, part(0, 'form', 9), '', k), null, 'đúng dạng nhưng khác Part, không phải việc hôm nay');
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, part(0, 'form', 9), w1('form').id, k).id, w1('form').id, 'việc hôm nay: làm Part khác cùng dạng vẫn tính');
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, part(1, 'matching', 9), w1('form').id, k), null);
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, st.attempts.find(x => x.id === lId), '', k), null, 'bài thi thử trước lúc áp dụng không tính');
  // Đề Listening của lần thi thử sau không tính là bài luyện
  const s2 = C.ieltsFMStart(ie, '2026-12-28', at('2026-12-28', 8));
  const l2 = rec(s2.ielts, 'listening', 'Cambridge 16 Test 1 Listening', '2026-12-28', 9, [1], [[1, 40, 'form']]);
  const a2 = l2.st.attempts.find(x => x.id === l2.id);
  assert.ok(C.ieltsRoadmapLrTask(l2.st, a2, '', '2026-12-28'), 'làm ngoài buổi thi thì tính');
  assert.strictEqual(C.ieltsRoadmapLrTask(C.ieltsFMAttach(l2.st, s2.fm.id, 'l', l2.id), a2, '', '2026-12-28'), null);
  ie = C.ieltsRoadmapToggle(ie, ie.roadmaps[0].id, w1('form').id, k);
  assert.strictEqual(C.ieltsRoadmapLrTask(ie, part(1, 'form', 10), '', k), null, 'việc tuần sau chưa tới hạn');
});

t('Nộp đúng bài Writing của việc lộ trình thì tính là xong: viết lại đúng bài thi thử, hoặc đúng Task và dạng', () => {
  const redo = { replacesW: true, href: '#/ielts/writing/lai/mw2' };
  assert.strictEqual(C.ieltsRoadmapWritingMatch(redo, { task: 2, redoOf: 'mw2' }), true);
  assert.strictEqual(C.ieltsRoadmapWritingMatch(redo, { task: 2, redoOf: null }), false);
  const essay = { replacesW: true, href: '#/ielts/writing/lam?task=2&type=opinion&nguon=ai' };
  assert.strictEqual(C.ieltsRoadmapWritingMatch(essay, { task: 2, type: 'opinion' }), true);
  assert.strictEqual(C.ieltsRoadmapWritingMatch(essay, { task: 2, type: 'discussion' }), false);
  assert.strictEqual(C.ieltsRoadmapWritingMatch(essay, { task: 1, type: 'opinion' }), false);
  const chart = { replacesW: true, href: C.ieltsWSPlanHref('writing', 1, { type: 'map' }) };
  assert.strictEqual(C.ieltsRoadmapWritingMatch(chart, { task: 1, type: 'map', bookRef: 'cam13-t2' }), true, 'Task 1 mở đề trong sách');
  assert.strictEqual(C.ieltsRoadmapWritingMatch(chart, { task: 1, type: 'bar' }), false);
  assert.strictEqual(C.ieltsRoadmapWritingMatch({ replacesW: true, href: '#/ielts/writing/lam?task=1&nguon=ai' }, { task: 1, type: 'bar' }), true, 'lộ trình lưu từ trước còn link cũ');
  assert.strictEqual(C.ieltsRoadmapWritingMatch({ href: '#/ielts/writing/lam?task=2' }, { task: 2 }), false, 'việc không thay bài Writing');
});

t('Đợt 6c: điểm yếu Matching headings thì lộ trình xen bài luyện đọc đúng dạng, kế hoạch ngày ra bài dạng đó', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const { st, fm } = scenarioA();
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-10');
  // 3 điểm yếu, mỗi tuần 2 việc Reading: tuần 1 là chiến thuật + làm lại câu sai, tuần 2 là 1 đề Cambridge + 1 bài luyện đọc đúng dạng
  const docs = d.tasks.filter(x => x.docFocus);
  assert.deepStrictEqual(docs.map(x => [x.week, x.href, x.minutes]), [[2, '#/ielts/doc/lam?dang=headings', 20]]);
  assert.ok(docs[0].title.startsWith('Luyện đọc dạng Matching headings'), docs[0].title);
  // 2 điểm yếu (3 việc Reading mỗi tuần): tuần 1 thêm 1 bài luyện đọc sau 2 việc học lại, tuần 2 xen giữa 2 đề Cambridge
  const d2 = C.ieltsRoadmapDraft(st, fm, {}, null, ['writing:cc', 'reading:headings'], '2027-02-10');
  const rw = n => d2.tasks.filter(x => x.week === n && x.wid === 'reading:headings').map(x => (x.docFocus ? 'doc' : x.href.indexOf('#/ielts/doc') === 0 ? '?' : 'khac'));
  assert.deepStrictEqual(rw(1), ['khac', 'khac', 'doc']);
  assert.deepStrictEqual(rw(2), ['khac', 'doc', 'khac']);
  assert.ok(d2.tasks.filter(x => x.week >= 3).every(x => !x.docFocus), 'tuần 3–4 luyện có giờ bằng đề thật');
  // Chưa áp dụng lộ trình: chưa có dạng nào được đẩy
  assert.strictEqual(C.ieltsRFocusPlan(st, '2027-02-11'), null);
  let ie = C.ieltsRoadmapApply(st, d, '2027-02-10', at('2027-02-10'));
  const fp = C.ieltsRFocusPlan(ie, '2027-02-11');
  assert.deepStrictEqual([fp.focus, fp.label, fp.types], ['headings', 'Matching headings', ['headings']]);
  // Bước luyện đọc có ở ngày làm đề Listening (bài Listening gần nhất thấp nên đề kế là Listening); bước đó ra bài Matching headings
  ie = rec(ie, 'listening', 'Cambridge 16 Test 1 Listening', '2027-02-10', 15, Array.from({ length: 20 }, (_, i) => i + 1), [[1, 40, 'form']]).st;
  assert.strictEqual(C.ieltsNextSkill(ie), 'listening');
  let doc = null;
  for (let i = 11; i <= 17 && !doc; i++) doc = C.dailyPlan('2027-02-' + i, { state: { ielts: ie }, settings }).find(x => x.id === 'ielts_doc') || null;
  assert.ok(doc, 'có ngày có bước luyện đọc');
  assert.strictEqual(doc.href, '#/ielts/doc/lam?dang=headings');
  assert.ok(doc.label.startsWith('Luyện đọc dạng Matching headings'), doc.label);
  // Hết hạn lộ trình thì thôi
  assert.strictEqual(C.ieltsRFocusPlan(ie, '2027-04-30'), null);
});

// Khổ luyện 20/12: người học thi Listening, áp dụng lộ trình, rồi thi Reading của cùng lần thi thử mà lộ trình không có Reading
const R15 = [[1, 4, 'summary'], [5, 7, 'tfng'], [8, 13, 'summary'], [14, 18, 'match-info'], [19, 22, 'summary'], [23, 32, 'mcq'], [33, 37, 'match-features'], [38, 40, 'summary']];
const R15_WRONG = [3, 4, 8, 13, 19, 20, 38, 39, 5, 7, 14, 15, 23, 24, 25, 26, 33, 34, 35, 36, 37];
function addReading(st, fmId, ranges) {
  const r = rec(st, 'reading', 'Cambridge 15 Test 1 Reading', '2026-12-20', 15, R15_WRONG, ranges || R15);
  return C.normalizeIelts(C.ieltsFMAttach(r.st, fmId, 'r', r.id));
}

t('20/12 tối: lộ trình tự áp dụng sau kỹ năng đầu tiên, tự cập nhật khi thi thêm kỹ năng, giữ mục đã bỏ chọn và việc đã xong', () => {
  const { st, fm } = scenarioL();
  const F = x => x.fullMocks.find(m => m.id === fm.id);   // lần thi thử sau khi gắn thêm Reading
  // Chưa có lộ trình: tự áp dụng luôn
  const wk0 = C.ieltsWeaknesses(st, fm, {});
  const k0 = C.ieltsRoadmapAutoKeep(st, wk0);
  assert.deepStrictEqual(k0, { keep: ['listening:form', 'listening:mcq'], fresh: true, added: ['listening:form', 'listening:mcq'] });
  let ie = C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, wk0, k0.keep, '2026-12-20'), '2026-12-20', at('2026-12-20', 7));
  assert.deepStrictEqual(ie.roadmaps[0].skills, ['listening']);
  assert.strictEqual(C.ieltsRoadmapAutoKeep(ie, C.ieltsWeaknesses(ie, F(ie), {})), null, 'không có gì mới thì không áp dụng lại');
  ie = C.ieltsRoadmapToggle(ie, ie.roadmaps[0].id, 'listening:form:1:1', '2026-12-20');
  // Thi Reading (19/40) cùng lần thi thử: Matching features sai 5/5, Summary completion sai 8/17 vào lộ trình
  ie = addReading(ie, fm.id);
  const wk1 = C.ieltsWeaknesses(ie, F(ie), {});
  assert.deepStrictEqual(wk1.items.filter(w => w.skill === 'reading').map(w => w.id), ['reading:match-features', 'reading:summary']);
  const k1 = C.ieltsRoadmapAutoKeep(ie, wk1);
  assert.strictEqual(k1.fresh, false);
  assert.deepStrictEqual(k1.skills, ['reading']);
  assert.deepStrictEqual(k1.added.sort(), ['reading:match-features', 'reading:summary']);
  ie = C.ieltsRoadmapApply(ie, C.ieltsRoadmapDraft(ie, F(ie), {}, wk1, k1.keep, '2026-12-20'), '2026-12-20', at('2026-12-20', 16));
  const rm = ie.roadmaps[0];
  assert.strictEqual(ie.roadmaps.length, 1);
  assert.strictEqual(rm.start, '2026-12-20');
  assert.deepStrictEqual(rm.items.map(x => x.skill).sort(), ['listening', 'listening', 'reading', 'reading']);
  assert.strictEqual(rm.tasks.find(x => x.id === 'listening:form:1:1').doneDay, '2026-12-20', 'việc đã xong vẫn giữ');
  assert.deepStrictEqual([1, 2, 3, 4].map(n => rm.tasks.filter(x => x.week === n).length), [8, 8, 8, 4], '4 điểm yếu, mỗi điểm yếu 2 việc một tuần');
  assert.strictEqual(C.ieltsRoadmapAutoKeep(ie, C.ieltsWeaknesses(ie, F(ie), {})), null);
  // Mục người học bỏ chọn "Giữ" trước đó không tự quay lại
  let ie2 = C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, wk0, ['listening:form'], '2026-12-20'), '2026-12-20', at('2026-12-20', 7));
  ie2 = addReading(ie2, fm.id);
  const k2 = C.ieltsRoadmapAutoKeep(ie2, C.ieltsWeaknesses(ie2, F(ie2), {}));
  assert.ok(!k2.keep.includes('listening:mcq') && k2.keep.includes('reading:summary'), k2.keep.join(','));
  // Lộ trình áp dụng trước bản này chưa ghi skills: coi kỹ năng có trong danh sách điểm yếu là đã xét
  const old = C.normalizeIelts(JSON.parse(JSON.stringify(C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, wk0, null, '2026-12-20'), '2026-12-20', at('2026-12-20', 7)))));
  delete old.roadmaps[0].skills;
  const ie3 = addReading(old, fm.id);
  assert.deepStrictEqual(C.ieltsRoadmapAutoKeep(ie3, C.ieltsWeaknesses(ie3, F(ie3), {})).skills, ['reading']);
  // Đề Reading chưa có dạng câu: chưa tính là đã xét, có dạng câu rồi mới cập nhật
  const ie4 = addReading(C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, wk0, null, '2026-12-20'), '2026-12-20', at('2026-12-20', 7)), fm.id, []);
  const wk4 = C.ieltsWeaknesses(ie4, F(ie4), {});
  assert.ok(!wk4.skills.includes('reading'));
  assert.strictEqual(C.ieltsRoadmapAutoKeep(ie4, wk4), null);
  // Đã có lộ trình của lần thi thử sau thì lần cũ không tự áp dụng nữa
  const s5 = C.ieltsFMStart(ie, '2027-01-20', at('2027-01-20', 8));
  const l5 = rec(s5.ielts, 'listening', 'Cambridge 16 Test 1 Listening', '2027-01-20', 9, [1, 2, 3, 4, 5, 6], [[1, 40, 'form']]);
  let ie5 = C.normalizeIelts(C.ieltsFMAttach(l5.st, s5.fm.id, 'l', l5.id));
  const fm5 = ie5.fullMocks.find(m => m.id === s5.fm.id);
  ie5 = C.ieltsRoadmapApply(ie5, C.ieltsRoadmapDraft(ie5, fm5, {}, null, null, '2027-01-20'), '2027-01-20', at('2027-01-20', 10));
  const back = C.normalizeIelts(Object.assign({}, ie5, { roadmaps: ie5.roadmaps.filter(r => r.fmId !== fm.id) }));
  assert.strictEqual(C.ieltsRoadmapAutoKeep(back, C.ieltsWeaknesses(back, F(back), {})), null);
  assert.strictEqual(C.ieltsRoadmapAutoKeep(st, null), null);
});

t('20/12 tối: lộ trình nhiều điểm yếu thì bước "Sửa điểm yếu" giao 2 việc một ngày, việc nào xong cũng tính', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const { st, fm } = scenarioA();
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-10');
  const ie = C.ieltsRoadmapApply(st, d, '2027-02-10', at('2027-02-10'));
  const now = C.ieltsRoadmapNow(ie, '2027-02-11');
  assert.strictEqual(C.ieltsRoadmapPerDay(now), 2, '12 việc một tuần');
  assert.strictEqual(C.ieltsRoadmapPerDay(null), 1);
  const yeu = C.dailyPlan('2027-02-11', { state: { ielts: ie }, settings }).find(s => s.id === 'ielts_yeu');
  assert.strictEqual(yeu.target, 2);
  assert.deepStrictEqual(yeu.taskIds, [d.tasks[0].id, d.tasks[1].id]);
  assert.strictEqual(yeu.taskId, d.tasks[0].id);
  assert.strictEqual(yeu.label, 'Sửa điểm yếu: 2 việc của lộ trình');
  assert.ok(yeu.detail.includes('1) ' + d.tasks[0].title) && yeu.detail.includes('2) ' + d.tasks[1].title), yeu.detail);
  assert.strictEqual(yeu.minutes, d.tasks[0].minutes + d.tasks[1].minutes);
  // Còn đúng một việc tới hạn thì giao một việc
  let one = ie;
  d.tasks.filter(x => x.week === 1).slice(0, -1).forEach(x => { one = C.ieltsRoadmapToggle(one, one.roadmaps[0].id, x.id, '2027-02-11'); });
  const y1 = C.dailyPlan('2027-02-12', { state: { ielts: one }, settings }).find(s => s.id === 'ielts_yeu');
  assert.strictEqual(y1.target, 1);
  assert.ok(!y1.label.includes('2 việc'));
});

t('22/12: hai tiêu chí yếu cùng rút từ một bài thì chỉ giao viết lại, nói lại bài đó một lần', () => {
  const { st, fm } = scenarioA();
  const d = C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-10');
  const redo = d.tasks.filter(x => /\/lai\//.test(x.href)).map(x => x.href);
  assert.ok(redo.length >= 1);
  assert.strictEqual(new Set(redo).size, redo.length, redo.join(' '));
  assert.strictEqual(new Set(d.tasks.map(x => x.id)).size, d.tasks.length, 'mã việc không trùng');
  // Lộ trình đã lưu từ trước có hai việc trùng: làm một lần là xong cả hai, dữ liệu cũ cũng được vá
  const old = { roadmaps: [{ id: 'r', tasks: [{ id: 'a', href: '#/ielts/writing/lai/x', doneDay: '2026-12-21' }, { id: 'b', href: '#/ielts/writing/lai/x', doneDay: '' }, { id: 'c', href: '#/ielts/on', doneDay: '' }] }] };
  const fixed = C.ieltsRoadmapFixRedo(old);
  assert.deepStrictEqual(fixed.roadmaps[0].tasks.map(x => x.doneDay), ['2026-12-21', '2026-12-21', '']);
  assert.strictEqual(C.ieltsRoadmapFixRedo(fixed), fixed, 'không có gì để vá thì trả nguyên');
});

t('Thi lại riêng một kỹ năng: việc còn dở của ba kỹ năng kia vẫn giữ, thi tới đâu thay tới đó (23/12)', () => {
  const { st, fm } = scenarioA();
  let ie = C.ieltsRoadmapApply(st, C.ieltsRoadmapDraft(st, fm, {}, null, null, '2027-02-10'), '2027-02-10', at('2027-02-10', 8));
  const src = ie.roadmaps[0];
  const firstW = src.tasks.find(x => x.wid.startsWith('writing:'));
  ie = C.ieltsRoadmapToggle(ie, src.id, firstW.id, '2027-02-11');
  // Sang tuần 2 của lộ trình cũ thì mở lần thi mới, mới thi Reading
  const s2 = C.ieltsFMStart(ie, '2027-02-18', at('2027-02-18', 8));
  const r2 = rec(s2.ielts, 'reading', 'Cambridge 18 Test 1 Reading', '2027-02-18', 9, [1, 2, 3, 4, 21, 22, 23, 24, 27, 28, 29], R_TYPES);
  ie = C.normalizeIelts(C.ieltsFMAttach(r2.st, s2.fm.id, 'r', r2.id));
  const F2 = x => x.fullMocks.find(m => m.id === s2.fm.id);
  const wk = C.ieltsWeaknesses(ie, F2(ie), {});
  assert.deepStrictEqual(wk.skills, ['reading']);
  const k = C.ieltsRoadmapAutoKeep(ie, wk);
  ie = C.normalizeIelts(C.ieltsRoadmapApply(ie, C.ieltsRoadmapDraft(ie, F2(ie), {}, wk, k.keep, '2027-02-18'), '2027-02-18', at('2027-02-18', 10)));
  const now = C.ieltsRoadmapNow(ie, '2027-02-18');
  assert.strictEqual(now.rm.fmId, s2.fm.id);
  const by = sk => now.rm.items.filter(i => i.skill === sk);
  assert.ok(by('reading').length && by('reading').every(i => !i.carry), 'Reading là điểm yếu mới');
  assert.ok(by('writing').length && by('speaking').length, now.rm.items.map(i => i.id).join(','));
  assert.ok(by('writing').concat(by('speaking')).every(i => i.carry && i.carry.fmId === fm.id && i.carry.day === '2027-02-07'));
  // Việc đã xong không mang theo; việc trễ dồn về tuần 1, việc tuần 3 cũ thành tuần 2
  assert.ok(!now.rm.tasks.some(x => x.id === firstW.id));
  const w3 = src.tasks.find(x => x.week === 3 && x.wid.startsWith('speaking:'));
  assert.strictEqual(now.rm.tasks.find(x => x.id === w3.id).week, 2);
  assert.ok(now.rm.tasks.every(x => x.week >= 1 && x.week <= 4) && now.done === 0);
  assert.strictEqual(new Set(now.rm.tasks.map(x => x.id)).size, now.rm.tasks.length);
  // Tiến bộ của mục mang sang vẫn đo từ lần thi cũ
  let more = C.ieltsWSAdd(ie, 'writing', { id: 'giua', t: at('2027-02-15', 9), task: 2, type: 'opinion', answer: 'x', result: { band: 6.5, bands: { ta: 6, cc: 6.5, lr: 6.5, gra: 6.5 } } });
  const wi = by('writing')[0];
  assert.strictEqual(C.ieltsRoadmapProgress(more, now.rm)[wi.id].n, 1);
  // Làm xong một việc Writing mang sang, rồi thi Writing của lần mới: điểm yếu Writing mới thay chỗ, không thừa hưởng dấu xong; Speaking vẫn giữ
  const cw = now.rm.tasks.find(x => x.wid === wi.id);
  more = C.ieltsRoadmapToggle(ie, now.rm.id, cw.id, '2027-02-19');
  more = C.ieltsWSAdd(more, 'writing', { id: 'n1', t: at('2027-02-20', 9), task: 1, type: 'bar', answer: 'x', result: { band: 6, bands: { ta: 6, cc: 6, lr: 6, gra: 5 } } });
  more = C.ieltsWSAdd(more, 'writing', { id: 'n2', t: at('2027-02-20', 10), task: 2, type: 'opinion', answer: 'x', result: { band: 5.5, bands: { ta: 6, cc: 6, lr: 6, gra: 5 } } });
  more = C.normalizeIelts(C.ieltsFMAttach(C.ieltsFMAttach(more, s2.fm.id, 'w1', 'n1'), s2.fm.id, 'w2', 'n2'));
  const wk2 = C.ieltsWeaknesses(more, F2(more), {}), k2 = C.ieltsRoadmapAutoKeep(more, wk2);
  assert.deepStrictEqual(k2.skills, ['writing']);
  more = C.normalizeIelts(C.ieltsRoadmapApply(more, C.ieltsRoadmapDraft(more, F2(more), {}, wk2, k2.keep, '2027-02-20'), '2027-02-20', at('2027-02-20', 11)));
  const rm = C.ieltsRoadmapNow(more, '2027-02-20').rm;
  assert.ok(rm.items.filter(i => i.skill === 'writing').every(i => !i.carry) && rm.tasks.filter(x => x.wid.startsWith('writing:')).every(x => !x.doneDay));
  assert.ok(rm.items.some(i => i.skill === 'speaking' && i.carry));
  // Áp dụng lại lộ trình của lần thi cũ thì không kéo việc của lần mới sang
  const back = C.ieltsRoadmapApply(more, C.ieltsRoadmapDraft(more, fm, {}, null, null, '2027-02-21'), '2027-02-21', at('2027-02-21', 9));
  assert.ok(back.roadmaps.find(r => r.fmId === fm.id).items.every(i => !i.carry));
});

t('Đề mới nhập một phần đáp án: không bị coi là dưới band 5, chưa xét điểm yếu (23/12)', () => {
  const s = C.ieltsFMStart(C.normalizeIelts({}), '2027-02-07', at('2027-02-07', 8));
  const r = C.ieltsRecordAttempt(s.ielts, { skill: 'listening', name: 'Cambridge 17 Test 2', answers: { 1: 'a', 2: 'a' }, key: { 1: 'a', 2: 'a' }, types: { 1: 'form', 2: 'form' }, t: at('2027-02-07', 9), day: '2027-02-07' });
  const ie = C.normalizeIelts(C.ieltsFMAttach(r.ielts, s.fm.id, 'l', r.attempt.id));
  const fm = ie.fullMocks[0];
  assert.deepStrictEqual(C.ieltsFMResult(ie, fm).partial, { listening: 2, reading: 0 });
  const wk = C.ieltsWeaknesses(ie, fm, {});
  assert.deepStrictEqual([wk.items.length, wk.skills.length], [0, 0]);
  assert.ok(wk.notes.some(n => n.includes('mới chấm 2 câu')) && !wk.notes.some(n => n.includes('tới đích')), wk.notes.join(' | '));
  // Chấm đủ 40 câu mà điểm thấp thì vẫn là dưới band 5
  const low = rec(C.normalizeIelts({}), 'listening', 'Cambridge 17 Test 3', '2027-02-07', 9, Array.from({ length: 35 }, (_, i) => i + 1), [[1, 40, 'form']]);
  const s2 = C.ieltsFMStart(low.st, '2027-02-07', at('2027-02-07', 8));
  const ie2 = C.normalizeIelts(C.ieltsFMAttach(s2.ielts, s2.fm.id, 'l', low.id));
  assert.strictEqual(C.ieltsFMResult(ie2, ie2.fullMocks[0]).partial.listening, 0);
  assert.deepStrictEqual(C.ieltsWeaknesses(ie2, ie2.fullMocks[0], {}).skills, ['listening']);
});

console.log(process.exitCode ? '' : '✓ ' + pass + ' test điểm yếu và lộ trình đều qua');
