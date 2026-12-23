// node tests/viet-noi-tung-phan.test.js — 23/12: bộ đề chỉ có vài phần (Task 2, Part 1...), lời đề và hình khai sẵn trong de*.json,
// đề dự đoán có nhãn và không vào kế hoạch
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const C = require('../js/core.js');
const Cambridge = require('../server/cambridge.js');
const H = require('../server/hinh-sach.js');
const { TASKS } = require('../server/prompts.js');

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e)); } };

const W2 = { prompt: 'Some people think that museums should be free for everyone. To what extent do you agree or disagree?', type: 'opinion' };
const W1 = { prompt: 'The chart below shows visitors to three museums. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', type: 'line', visual: 'Line graph', data: '' };
const S1 = { topic: 'Weekends', questions: ['How do you spend your weekends?', 'Are they long enough?'] };
const S2 = { title: 'Describe a museum you visited.', points: ['where it is', 'when you went'], explain: 'and explain how you felt.' };
const S3 = { topics: ['Museums'], questions: ['Should museums be free?', 'Why do people visit museums?'] };
const books = () => [
  { name: 'Cambridge 14 Academic', pdfs: [{ rel: 'Cambridge 14 Academic/Test 1 - Writing va Speaking.pdf' }], audios: [] },
  { name: 'Vol', pdfs: [{ rel: 'Vol/viet.pdf' }, { rel: 'Vol/noi.pdf' }, { rel: 'Vol/du-doan.pdf' }], audios: [], manifest: { src: 'cong-dong', ws: [
    { ref: 'v-w2', name: 'Vol Task 2 số 20', book: 'Vol Writing', testNum: 20, pdf: 'Vol/viet.pdf', page: 3, read: { w2: W2 } },
    { ref: 'v-w1', name: 'Vol Task 1 số 3', book: 'Vol Writing', testNum: 3, pdf: 'Vol/viet.pdf', page: 9, read: { w1: W1 }, fig: [[9, 10, 20, 90, 60]] },
    { ref: 'v-s1', name: 'Vol Part 1 số 1', book: 'Vol Speaking', testNum: 1, pdf: 'Vol/noi.pdf', page: 2, has: ['s1'] },
    { ref: 'v-s23', name: 'Vol Part 2 số 1', book: 'Vol Speaking', testNum: 2, pdf: 'Vol/noi.pdf', page: 5, read: { s2: S2, s3: S3 } },
    { ref: 'd-q1', name: 'Dự đoán A', book: 'Dự đoán Q1/2026', duDoan: 'Q1/2026', pdf: 'Vol/du-doan.pdf', page: 1, read: { w2: W2, s1: S1 } },
    { ref: 'd-q3', name: 'Dự đoán B', book: 'Dự đoán Q3/2026', duDoan: 'Q3/2026', pdf: 'Vol/du-doan.pdf', page: 2, read: { w2: W2, s1: S1 } },
    { ref: 'v-rong', name: 'Sai', pdf: 'Vol/noi.pdf', has: ['w9'] },
  ] } },
];
const base = () => C.ieltsSaveLibraryItem(C.normalizeIelts({}), 'reading:a', { skill: 'reading', name: 'Cambridge 14 Test 1', book: 'Cambridge 14 Academic', testNum: 1, pdf: 'x.pdf', wsPdf: 'Cambridge 14 Academic/Test 1 - Writing va Speaking.pdf' });
const refs = l => l.map(x => x.ref);

t('ieltsWsHas: theo "has", theo lời đề khai sẵn, không khai thì đủ năm phần', () => {
  assert.deepStrictEqual(C.ieltsWsHas({}), ['w1', 'w2', 's1', 's2', 's3']);
  assert.deepStrictEqual(C.ieltsWsHas({ has: ['S3', 's2', 'x'] }), ['s2', 's3']);
  assert.deepStrictEqual(C.ieltsWsHas({ read: { w2: W2, w1: null } }), ['w2']);
  assert.deepStrictEqual(C.ieltsWsHas({ has: [] }), []);
  assert.deepStrictEqual(C.ieltsWsUnits({ has: ['w2', 's1', 's3'] }, 'speaking'), [1, 3]);
  assert.deepStrictEqual(C.ieltsWsUnits({ has: ['w2'] }, 'writing'), [2]);
});
t('de*.json: đề vài phần vào danh sách đúng kỹ năng; "has" không có phần nào thì báo lỗi; số thứ tự quá 12 vẫn giữ', () => {
  const m = C.ieltsManifestTests(books());
  assert.strictEqual(m.ws.length, 6);
  assert.strictEqual(m.errors.length, 1, m.errors.join('\n'));
  assert.strictEqual(m.ws[0].testNum, 20);
  assert.ok(m.ws.every(x => !('read' in x) && !('fig' in x)), 'lời đề và khung hình không đi theo vào Thư viện');
  assert.deepStrictEqual(refs(C.ieltsBookWSList(base(), 'writing', books())), ['cam14-t1', 'v-w1', 'v-w2', 'd-q3', 'd-q1'], 'Cambridge, rồi đề cộng đồng, rồi dự đoán kỳ mới trước');
  const S = C.ieltsBookWSList(base(), 'speaking', books());
  assert.deepStrictEqual(refs(S), ['cam14-t1', 'v-s1', 'v-s23', 'd-q3', 'd-q1']);
  assert.deepStrictEqual(S.map(x => x.units), [[1, 2, 3], [1], [2, 3], [1], [1]]);
});
t('đề kế tiếp chỉ lấy đề có đúng Task hoặc Part đang cần', () => {
  const ie = Object.assign({}, base(), { writing: [{ id: 'a', t: 1, task: 1, bookRef: 'cam14-t1' }, { id: 'b', t: 1, task: 2, bookRef: 'cam14-t1' }], speaking: [1, 2, 3].map(p => ({ id: 's' + p, t: 1, part: p, bookRef: 'cam14-t1' })) });
  assert.strictEqual(C.ieltsBookWSNext(ie, 'writing', 1, books()).ref, 'v-w1');
  assert.strictEqual(C.ieltsBookWSNext(ie, 'writing', 2, books()).ref, 'v-w2');
  assert.deepStrictEqual(C.ieltsBookWPlan(ie, 2, books(), {}), { ref: 'v-w2' });
  assert.strictEqual(C.ieltsBookWSNext(ie, 'speaking', 3, books()).ref, 'v-s23');
  assert.strictEqual(C.ieltsBookWSPick(ie, 'speaking', 1, books(), 'tiep').ref, 'v-s1');
  // hết đề trong sách thì tới đề dự đoán, bài đầu vào thì không lấy đề dự đoán
  const het = Object.assign({}, ie, { writing: ie.writing.concat({ id: 'c', t: 2, task: 2, bookRef: 'v-w2' }) });
  assert.strictEqual(C.ieltsBookWSNext(het, 'writing', 2, books()).ref, 'd-q3');
  assert.strictEqual(C.ieltsBookWSPick(het, 'writing', 2, books(), 'dau-vao'), null);
});
t('"guide" gắn tài liệu vào trang chủ đề từ vựng (v-<chủ đề>), kèm album từ', () => {
  const m = C.ieltsManifestTests([{ name: 'X', pdfs: [{ rel: 'X/tu.pdf' }], audios: [], manifest: { ws: [], guide: [{ sid: 'v-health', title: 'Danh sách từ', pdf: 'X/tu.pdf', page: 1, album: 'Sách · X · Health' }, { sid: 'v-', title: 'sai', pdf: 'X/tu.pdf' }] } }]);
  assert.deepStrictEqual(m.guide.map(g => [g.sid, g.album, g.page]), [['v-health', 'Sách · X · Health', 1]]);
  assert.strictEqual(m.errors.length, 1);
});
t('"hang": đề cộng đồng xếp theo hạng, số nhỏ giao trước; vẫn đứng sau đề chính thức', () => {
  const b = books(), ws = b[1].manifest.ws;
  ws.push({ ref: 'cu-w2', name: 'Đề cũ', book: 'A cũ', src: 'cong-dong', hang: 4, testNum: 1, pdf: 'Vol/viet.pdf', page: 1, has: ['w2'] });
  assert.deepStrictEqual(refs(C.ieltsBookWSList(base(), 'writing', b)), ['cam14-t1', 'v-w1', 'v-w2', 'cu-w2', 'd-q3', 'd-q1']);
  ws.find(x => x.ref === 'v-w2').hang = 5;
  assert.deepStrictEqual(refs(C.ieltsBookWSList(base(), 'writing', b)).slice(0, 4), ['cam14-t1', 'v-w1', 'cu-w2', 'v-w2']);
  assert.strictEqual('hang' in C.ieltsManifestTests(books()).ws[0], false);
});
t('khối lượng: đếm theo phần đề có, đề dự đoán để riêng và không vào lịch', () => {
  const w = C.ieltsBankWorkload(base(), { today: '2027-01-04', books: books() }), r = id => w.find(x => x.id === id);
  assert.deepStrictEqual([r('sach-viet-1').total, r('sach-viet-2').total, r('sach-noi').total], [2, 2, 2]);
  assert.deepStrictEqual([r('du-doan-viet').total, r('du-doan-noi').total, r('du-doan-noi').extra], [2, 2, true]);
  const p = C.coveragePlan([{ kind: 'bank', merge: true, id: 'noi', label: 'Đề Nói', unit: 'bộ', rate: 6 / 7, rows: w.filter(x => /-noi$/.test(x.id)) }], '2027-01-04', {});
  assert.strictEqual(p.rows[0].total, 2);
  assert.deepStrictEqual(p.extra.map(x => x.id), ['du-doan-noi']);
  const s = C.ieltsBankSummary(base(), 'speaking', { today: '2027-01-04', books: books() });
  assert.deepStrictEqual([s.total, s.extra.total, s.extra.duDoan, s.extra.cong, s.rows.length], [2, 2, 2, 0, 1]);
  // Một buổi nói đủ ba Part, nên đề chỉ có Part 1 ghép với đề chỉ có Part 2 và 3: còn bao nhiêu buổi là theo Part còn nhiều đề nhất
  const noi = parts => C.ieltsBankWorkload(Object.assign({}, base(), { speaking: parts.map(([p, ref], i) => ({ id: 'x' + i, t: 1, part: p, bookRef: ref })) }), { today: '2027-01-04', books: books() }).find(x => x.id === 'sach-noi').done;
  assert.deepStrictEqual([noi([[1, 'v-s1']]), noi([[1, 'v-s1'], [2, 'v-s23'], [3, 'v-s23']])], [0, 1]);
});
t('khối lượng: kho nhiều hơn số ngày còn lại thì đề cộng đồng dư ra để làm thêm, lịch không báo trễ', () => {
  const b = books(), today = '2027-09-17';   // còn 14 ngày tới mốc 30/09/2027, tức 12 bài viết, 12 buổi nói
  for (let i = 0; i < 30; i++) b[1].manifest.ws.push({ ref: 'm-w' + i, name: 'Đề ' + i, book: 'Vol Writing', testNum: 100 + i, pdf: 'Vol/viet.pdf', page: 1, has: i % 3 ? ['w2', 's1'] : ['w1'] });
  const w = C.ieltsBankWorkload(base(), { today, books: b }), r = id => w.find(x => x.id === id);
  assert.deepStrictEqual([r('sach-viet-1').total + r('sach-viet-2').total, r('sach-noi').total], [12, 12]);
  assert.deepStrictEqual([r('them-viet').total, r('them-noi').total, r('them-viet').extra], [34 - 12, 22 - 12, true]);
  const p = id => C.coveragePlan([{ kind: 'bank', merge: true, id, rate: C.IELTS_WS_PACE, rows: w.filter(x => (id === 'noi' ? /-noi$/ : /-viet(-\d)?$/).test(x.id)) }], today, {});
  assert.deepStrictEqual([p('viet').late, p('noi').late], [[], []]);
  // đề chính thức thì không bao giờ bị đẩy ra ngoài lịch, thiếu ngày vẫn báo trễ
  b[1].manifest.src = '';
  const c = C.ieltsBankWorkload(base(), { today, books: b });
  assert.strictEqual(c.some(x => /^them-/.test(x.id)), false);
  assert.strictEqual(c.find(x => x.id === 'sach-noi').total, 22);
});
t('Kho đề: mỗi đề chỉ có nút của phần nó có, mang nhãn nguồn', () => {
  const cache = Cambridge.manifestReads ? C.ieltsManifestReads([books()[1].manifest]).ws : {};
  const rows = C.ieltsBankWSRows(base(), 'speaking', books(), cache, null), at = ref => rows.find(x => x.ref === ref);
  assert.deepStrictEqual(at('v-s23').units.map(u => u.label), ['Part 2', 'Part 3']);
  assert.strictEqual(at('v-s23').units[0].note, S2.title);
  assert.deepStrictEqual([at('v-s1').cong, at('v-s1').duDoan, at('d-q3').duDoan], [true, '', 'Q3/2026']);
  const w = C.ieltsBankWSRows(base(), 'writing', books(), cache, null);
  assert.strictEqual(w.find(x => x.ref === 'v-w1').units[0].type, 'line', 'dạng Task 1 lấy từ lời đề khai sẵn');
});
t('đề dự đoán không ghi vào state.json, đề khác thì có', () => {
  const r = C.ieltsAutoLibrary(base(), books());
  assert.deepStrictEqual(refs(r.ielts.wsExt), ['v-w2', 'v-w1', 'v-s1', 'v-s23']);
  assert.strictEqual(C.ieltsAutoLibrary(r.ielts, books()).wsChanged, false, 'quét lại không báo đổi');
});
t('gộp nhiều file khai đề: "duDoan" ở đầu file áp cho đề của file đó', () => {
  const m = C.ieltsMergeManifests([{ file: 'de-viet-noi.json', data: { book: 'A', ws: [{ ref: 'a-1' }] } }, { file: 'de-x.json', data: { duDoan: 'Q3/2026', ws: [{ ref: 'b-1' }] } }]);
  assert.deepStrictEqual(m.ws.map(x => x.duDoan || ''), ['', 'Q3/2026']);
});
t('ieltsManifestReads: lời đề đủ phần thì server trả luôn, thiếu phần đã khai thì vẫn để AI đọc; khung hình đi riêng', () => {
  const r = C.ieltsManifestReads([{ ws: [
    { ref: 'A-1', pdf: 'x.pdf', page: 4, read: { w1: W1 }, fig: [[4, 1, 2, 50, 60]] },
    { ref: 'a-2', pdf: 'x.pdf', has: ['w1', 'w2'], read: { w2: W2 } },
  ] }]);
  assert.deepStrictEqual(Object.keys(r.ws), ['a-1']);
  assert.deepStrictEqual(r.ws['a-1'].has, ['w1']);
  assert.deepStrictEqual(r.figs.w1['a-1'], { type: 'line', pdf: 'x.pdf', fig: [[4, 1, 2, 50, 60]] });
});
t('manifestReads đọc lời đề từ file de-viet-noi.json thật trên đĩa', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'viet-noi-'));
  try {
    fs.mkdirSync(path.join(dir, 'Vol'));
    fs.writeFileSync(path.join(dir, 'Vol', 'de-viet-noi.json'), JSON.stringify(books()[1].manifest));
    const r = Cambridge.manifestReads(dir);
    assert.strictEqual(r.ws['v-w2'].w2.prompt, W2.prompt);
    assert.strictEqual(r.ws['v-s1'], undefined);
    assert.ok(r.figs.w1['v-w1']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
t('hình khai trong de*.json: cắt đúng khung, không cần cỡ file; mã đã có trong hinh-sach.json thì giữ bản đó', () => {
  const idx = { files: { 'A.pdf': 10 }, w1: { 'cam10-t1': { type: 'bar', fig: [[1, 0, 0, 100, 50]] } }, rieng: {} };
  const dec = { w1: { 'v-w1': { type: 'line', pdf: 'Vol/viet.pdf', fig: [[9, 10, 20, 90, 60]] }, 'cam10-t1': { pdf: 'gia.pdf', fig: [[2, 0, 0, 100, 50]] }, hong: { pdf: 'Vol/viet.pdf', fig: [[0, 1, 2, 3, 4]] } } };
  assert.deepStrictEqual(H.figureFor(H.withDeclared(idx, 'v-w1', dec), 'v-w1', { pdf: 'khac.pdf' }), { pdf: 'Vol/viet.pdf', parts: [[9, 10, 20, 90, 60]], whole: false });
  assert.deepStrictEqual(H.figureFor(H.withDeclared(idx, 'cam10-t1', dec), 'cam10-t1', { pdf: 'A.pdf', sizeOf: () => 10 }).parts, [[1, 0, 0, 100, 50]]);
  assert.strictEqual(H.figureFor(H.withDeclared(idx, 'hong', dec), 'hong', { page: 7 }).whole, true, 'khung sai thì trả cả trang');
  assert.strictEqual(H.withDeclared(idx, '__proto__', dec), idx);
});
t('đề ghép Task 1 + Task 2: Task 2 gọi tên theo lời đề Task 2, Task 1 và đề Cambridge giữ tên cũ', () => {
  const x = { name: 'Vol 1 · Test 9: Snow depth at a ski resort', ext: true, units: [1, 2] }, p = 'All natural resources are limited. It is therefore important that all companies agree.';
  assert.strictEqual(C.ieltsWSTaskName(x, 2, p), 'Vol 1 · Test 9: All natural resources are limited. It is therefore…');
  assert.strictEqual(C.ieltsWSTaskName(x, 1, p), x.name);
  assert.strictEqual(C.ieltsWSTaskName(x, 2, ''), x.name, 'chưa đọc đề thì giữ tên cũ');
  assert.strictEqual(C.ieltsWSTaskName(Object.assign({}, x, { units: [2] }), 2, p), x.name, 'bộ chỉ có Task 2 đã đặt tên đúng');
  assert.strictEqual(C.ieltsWSTaskName({ name: 'Cambridge 10 Test 1', units: [1, 2] }, 2, p), 'Cambridge 10 Test 1');
});
t('ielts_book_ws: chỉ hỏi và chỉ kiểm phần đề có; đủ năm phần thì như cũ', () => {
  const T = TASKS.ielts_book_ws, p = T.prompt({ file: 'sach-abc123.pdf', page: 3, has: ['w2'] });
  assert.ok(p.includes('- w2:') && !p.includes('- w1:') && !p.includes('Speaking Part'));
  assert.ok(p.includes('page 3'));
  assert.deepStrictEqual(Object.keys(T.validate({ read: true, w2: W2 }, { has: ['w2'] })), ['w2']);
  assert.throws(() => T.validate({ read: true, w2: W2 }), /Task 1/);
  assert.throws(() => T.validate({ read: true, w2: W2 }, { has: ['s2'] }), /cue card/);
  assert.deepStrictEqual(Object.keys(T.validate({ w1: W1, w2: W2, s1: S1, s2: S2, s3: S3 }, {})), ['w1', 'w2', 's1', 's2', 's3']);
});

console.log(`\n${pass} đạt, ${fail} lỗi`);
process.exitCode = fail ? 1 : 0;
