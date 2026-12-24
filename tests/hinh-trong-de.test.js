// node tests/hinh-trong-de.test.js — 22/12: hình trong đề là hình cắt từ PDF sách, web không vẽ lại và AI không soạn đề Task 1.
// Kiểm phần chọn đề Writing trong sách theo dạng, bài viết có hướng dẫn đi theo đề sách, và hai hàm kiểm nội dung.
'use strict';
const assert = require('assert');
const C = require('../js/core.js');
const FIGS = require('../data/ielts/hinh-sach.json');
const doc3 = require('../data/ielts/tu-soan/doc-3.json');
const nghe2 = require('../data/ielts/tu-soan/nghe-2.json');
const vietNoi = require('../data/ielts/tu-soan/viet-noi.json');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const copy = x => JSON.parse(JSON.stringify(x));

// Kho sách giả: Cambridge 13, 14 (luyện), 16 (để dành thi thử), 5 (đề cũ) và một bộ khai bằng de.json
const cam = (n, tests) => ({ name: 'Cambridge ' + n + ' Academic', audios: [], pdfs: tests.flatMap(k => ['Reading', 'Writing va Speaking'].map(f => {
  const name = 'Test ' + k + ' - ' + f + '.pdf'; return { rel: 'Cambridge ' + n + ' Academic/' + name, name }; })) });
const BO = { name: 'Bo moi', pdfs: [{ rel: 'Bo moi/a.pdf' }, { rel: 'Bo moi/cu.pdf' }], audios: [], manifest: { book: 'Bộ mới',
  tests: [{ skill: 'reading', name: 'Cambridge 5 Test 2', book: 'Cambridge 5', pdf: 'Bo moi/cu.pdf', secPages: [40, 44, 48] }],
  ws: [1, 2].map(k => ({ ref: 'bm-t' + k, name: 'Bộ mới Test ' + k, pdf: 'Bo moi/a.pdf', page: 20 * k })).concat([{ ref: 'cu5-t2', name: 'Cambridge 5 Test 2', pdf: 'Bo moi/cu.pdf', page: 52 }]) } };
const BOOKS = [cam(13, [1, 2]), cam(14, [1]), cam(16, [1]), BO];
const lib = C.ieltsAutoLibrary(C.normalizeIelts({}), BOOKS).ielts;
const fig = [[1, 10, 10, 90, 60]];
const F = { files: {}, rieng: { 'cong-vien': { pdf: 'x.pdf', src: 'x', fig } }, w1: {
  'cam13-t1': { type: 'bar', fig }, 'cam13-t2': { type: 'map', fig }, 'cam14-t1': { type: 'line', fig }, 'cam16-t1': { type: 'process', fig }, 'bm-t1': { type: 'map', fig }, 'cu5-t2': { type: 'pie', fig } } };
let n = 0;
const bai = (o) => Object.assign({ id: 'w' + (++n), t: n, day: '2026-12-22', task: 1, type: 'bar', source: 'book', topic: 'x', prompt: 'p', answer: 'a b c' }, o);
const cham = band => ({ band, bands: {} });
const voi = list => C.normalizeIelts(Object.assign({}, lib, { writing: list }));
const plan = (list, task, o) => C.ieltsBookWPlan(voi(list), task, BOOKS, Object.assign({ figs: F }, o));

t('ieltsFigEntry: tìm trong hình riêng rồi tới đề Task 1, mã lạ thì null', () => {
  assert.strictEqual(C.ieltsFigEntry(F, 'cong-vien'), F.rieng['cong-vien']);
  assert.strictEqual(C.ieltsFigEntry(F, 'cam13-t2'), F.w1['cam13-t2']);
  [undefined, '', 'khong-co', 'constructor', '__proto__'].forEach(k => assert.strictEqual(C.ieltsFigEntry(F, k), null, String(k)));
  assert.strictEqual(C.ieltsFigEntry(null, 'cam13-t2'), null);
});
t('ieltsBookWType: Task 1 theo hình đã xem, chưa có thì theo lần AI đọc đề; Task 2 không nhìn vào hình', () => {
  const cache = { 'cam13-t1': { w1: { type: 'pie' }, w2: { type: 'opinion' } }, 'bm-t2': { w1: { type: 'table' }, w2: { type: 'la' } } };
  assert.strictEqual(C.ieltsBookWType('cam13-t1', 1, F, cache), 'bar', 'hình người đã xem đúng hơn AI đọc');
  assert.strictEqual(C.ieltsBookWType('bm-t2', 1, F, cache), 'table');
  assert.strictEqual(C.ieltsBookWType('cam13-t1', 2, F, cache), 'opinion');
  assert.strictEqual(C.ieltsBookWType('bm-t2', 2, F, cache), '', 'dạng lạ thì coi như chưa biết');
  assert.strictEqual(C.ieltsBookWType('cong-vien', 1, F, {}), '', 'hình của bài Nghe không phải đề Task 1');
  assert.strictEqual(C.ieltsBookWType('cam13-t1', 1, null, null), '');
  assert.strictEqual(C.ieltsBookWType('x', 1, { w1: { x: { type: 'opinion', fig } } }, {}), '', 'dạng Task 2 không nhận cho Task 1');
});
t('ieltsBookWPlan: lấy đề đúng dạng kế tiếp, không đụng đề để dành thi thử và đề cũ', () => {
  assert.deepStrictEqual(plan([], 1, {}), { ref: 'cam13-t1' });
  assert.deepStrictEqual(plan([], 1, { type: 'map' }), { ref: 'cam13-t2' });
  assert.deepStrictEqual(plan([bai({ bookRef: 'cam13-t2', type: 'map' })], 1, { type: 'map' }), { ref: 'bm-t1' });
  assert.deepStrictEqual(plan([bai({ bookRef: 'cam13-t2', task: 2, type: 'opinion' })], 1, { type: 'map' }), { ref: 'cam13-t2' }, 'mới viết Task 2 thì Task 1 vẫn còn');
  assert.deepStrictEqual(plan([], 1, { type: 'process' }), { ref: 'cam13-t1', other: true }, 'đề quy trình duy nhất đang để dành thi thử');
  assert.deepStrictEqual(plan([], 1, { type: 'pie' }), { ref: 'cam13-t1', other: true }, 'đề biểu đồ tròn duy nhất là đề cũ');
});
t('ieltsBookWPlan: hết đề mới thì viết lại bài Task 1 band thấp nhất, lâu chưa viết nhất', () => {
  const het = ['cam13-t1', 'cam13-t2', 'cam14-t1', 'bm-t1', 'bm-t2'];
  const list = [bai({ id: 'a', bookRef: het[0], type: 'bar', result: cham(6) }), bai({ id: 'b', bookRef: het[1], type: 'map', result: cham(5.5) }), bai({ id: 'c', bookRef: het[2], type: 'line', result: cham(5) }),
    bai({ id: 'd', bookRef: het[3], type: 'map', result: cham(5.5) }), bai({ id: 'e', bookRef: het[4], type: 'table', result: cham(6.5) })];
  assert.deepStrictEqual(plan(list, 1, {}), { redo: 'c' });
  assert.deepStrictEqual(plan(list, 1, { type: 'map' }), { redo: 'b' }, 'bằng band thì bài viết trước');
  assert.deepStrictEqual(plan(list, 1, { type: 'process' }), { redo: 'c' }, 'chưa viết dạng này bao giờ thì lấy bài yếu nhất');
  const sau = list.concat([bai({ id: 'c2', bookRef: het[2], type: 'line', redoOf: 'c', result: cham(7) })]);
  assert.deepStrictEqual(plan(sau, 1, {}), { redo: 'b' }, 'viết lại đã lên band thì tính theo bản mới, và trả mã bài gốc');
  const cho = sau.concat([bai({ id: 'b2', bookRef: het[1], type: 'map', redoOf: 'b' })]);
  assert.deepStrictEqual(plan(cho, 1, {}), { redo: 'd' }, 'bài vừa viết lại, còn chờ chấm, thì xếp sau bài cùng band');
});
// 24/12: bước Viết của kế hoạch ngày, đề được quét từ trước và đề mà nút mở ra phải là một
const WS = [{ id: 'w1-map', skill: 'writing', task: 1, type: 'map', title: 'Task 1: Map' }];
const DANG_LUYEN = { readStrategies: { 'w1-map': '2027-01-04' } };   // vừa học bài bản đồ, chưa có bài nào đạt đích
const ctxW = o => ({ state: { ielts: Object.assign({}, lib, o) }, lessonIx: { ws: WS }, books: BOOKS, figs: F, wsCache: {} });
const buocW = o => Object.assign({ id: 'ielts_w', kind: 'ielts_w', target: 1, progress: 0, suggestedKind: 'task1', href: '#/ielts/writing/tiep-theo' }, o);
const maW = (q, o) => C.stepItems(buocW(q), '2027-01-05', ctxW(o)).map(x => x.key);
t('ieltsWStepRefs: đúng dạng của bài học đang luyện đi trước, hết dạng thì theo thứ tự kho; không đụng đề thi thử, đề cũ', () => {
  assert.deepStrictEqual(C.ieltsWStepRefs(1, ctxW({}), 2).map(x => [x.ref, x.label]), [['cam13-t1', ''], ['cam13-t2', '']]);
  const r = C.ieltsWStepRefs(1, ctxW(DANG_LUYEN), 9);
  assert.deepStrictEqual(r.map(x => x.ref), ['cam13-t2', 'bm-t1', 'cam13-t1', 'cam14-t1', 'bm-t2']);
  assert.deepStrictEqual(r.map(x => !!x.label), [true, true, false, false, false]);
  assert.deepStrictEqual(C.ieltsWStepRefs(1, { state: {}, books: [] }, 3), []);
});
t('ieltsWDraftKeep: đang viết dở, viết lại thì luôn mở lại; đề chưa viết chỉ giữ khi đúng Task và không phải đề AI soạn', () => {
  const g = (d, task) => C.ieltsWDraftKeep({ wDraft: Object.assign({ task: 1, source: 'book', prompt: 'p' }, d) }, task);
  assert.deepStrictEqual([g({}, 1), g({}, 2), g({ source: 'ai' }, 1), g({ startedAt: 5 }, 2), g({ answer: 'The map' }, 2), g({ source: 'ai', answer: 'x' }, 2), g({ redoOf: 'w1' }, 2), g({ source: 'tu-soan' }, 1)], [true, false, false, true, true, true, true, true]);
  assert.deepStrictEqual([C.ieltsWDraftKeep({}, 1), C.ieltsWDraftKeep(null, 1)], [false, false]);
});
t('bước Viết: quét từ đúng đề sẽ mở, đủ số bài hôm nay, không tính hai lần đề đang mở', () => {
  assert.deepStrictEqual(maW({}, DANG_LUYEN), ['ws:cam13-t2#1']);
  assert.deepStrictEqual(maW({ target: 2 }, DANG_LUYEN), ['ws:cam13-t2#1', 'ws:bm-t1#1']);
  const nhap = o => Object.assign({}, DANG_LUYEN, { wDraft: Object.assign({ task: 1, type: 'map', source: 'book', topic: 'Bản đồ', prompt: 'The maps below', bookRef: 'cam13-t2', startedAt: 0, answer: '' }, o) });
  assert.deepStrictEqual(maW({ target: 2 }, nhap()), ['ws:cam13-t2#1', 'ws:bm-t1#1']);
  assert.deepStrictEqual(maW({ target: 2 }, nhap({ startedAt: 9, answer: 'The maps' })), ['ws:bm-t1#1'], 'đang viết dở thì không học từ của đề đó nữa');
  // Bước hôm nay là Task 2 mà đang mở một đề Task 1 chưa viết: nút mở đề Task 2 nên phải quét đề Task 2
  assert.deepStrictEqual(maW({ suggestedKind: 'task2' }, nhap()), ['ws:cam13-t1#2']);
  assert.deepStrictEqual(maW({}, nhap({ source: 'ai', bookRef: '' })), ['ws:cam13-t2#1'], 'đề AI soạn chưa viết thì nhường cho đề trong sách');
  const it = C.stepItems(buocW({}), '2027-01-05', ctxW(DANG_LUYEN))[0];
  assert.ok(/Cambridge 13 Test 2/.test(it.name) && /, dạng /.test(it.name), it.name);
});
t('bước Nói theo Part: đủ số phần hôm nay, mỗi phần một đề', () => {
  const q = { id: 'ielts_s', kind: 'ielts_s', target: 2, progress: 0, suggestedKind: 'part2', href: '#/ielts/speaking/tiep-theo' };
  assert.deepStrictEqual(C.stepItems(q, '2026-12-30', ctxW({})).map(x => x.key), ['noi:cam13-t1#2', 'noi:cam13-t2#2']);
});
t('ieltsBookWPlan: Task 2 hết đề đúng dạng thì trả null để bên gọi dùng đề AI soạn', () => {
  const cache = { 'bm-t1': { w2: { type: 'discussion' } } };
  assert.deepStrictEqual(plan([], 2, { type: 'discussion', cache }), { ref: 'bm-t1' });
  assert.strictEqual(plan([], 2, { type: 'opinion', cache }), null);
  assert.deepStrictEqual(plan([], 2, {}), { ref: 'cam13-t1' });
  assert.strictEqual(plan(['cam13-t1', 'cam13-t2', 'cam14-t1', 'bm-t1', 'bm-t2'].map(bookRef => bai({ bookRef, task: 2, type: 'opinion', result: cham(5) })), 2, {}), null);
});
t('ieltsBookWPlan: bài đầu vào lấy quyển luyện mới nhất; máy không có sách thì null', () => {
  assert.deepStrictEqual(plan([], 2, { mode: 'dau-vao' }), { ref: 'cam14-t1' });
  assert.deepStrictEqual(plan([bai({ bookRef: 'cam14-t1', task: 2, type: 'opinion' })], 2, { mode: 'dau-vao' }), { ref: 'cam13-t1' });
  assert.strictEqual(C.ieltsBookWPlan({}, 2, [], { mode: 'dau-vao' }), null);
  assert.strictEqual(C.ieltsBookWPlan({}, 1, [], { figs: F, type: 'map' }), null);
  assert.strictEqual(C.ieltsBookWPlan({}, 1, []), null);
});

t('ieltsGuideFrames: bản đồ và quy trình có khung riêng, dạng khác của Task 1 dùng khung chung', () => {
  const f = { 1: ['chung'], '1-map': ['bản đồ'], opinion: ['ý kiến'] };
  assert.deepStrictEqual(C.ieltsGuideFrames(f, { task: 1, type: 'map' }), ['bản đồ']);
  assert.deepStrictEqual(C.ieltsGuideFrames(f, { task: '1', type: 'bar' }), ['chung']);
  assert.deepStrictEqual(C.ieltsGuideFrames(f, { task: 2, type: 'opinion' }), ['ý kiến']);
  assert.deepStrictEqual(C.ieltsGuideFrames(f, { task: 2, type: 'map' }), []);
  assert.deepStrictEqual(C.ieltsGuideFrames(null, { task: 1, type: 'map' }), []);
  vietNoi.writing.forEach(w => assert.ok(C.ieltsGuideFrames(vietNoi.frames, w).length, w.id));
});
t('ieltsGuideFresh: bỏ bài đã làm, bài có đề trong sách đã viết và bài mà máy không có sách', () => {
  const list = [{ id: 'g1', task: 1, book: 'cam13-t1' }, { id: 'g2', task: 1, book: 'cam14-t1' }, { id: 'g3', task: 1, book: 'og-t6' }, { id: 'g4', task: 2 }, { id: 'g5', task: 2 }];
  const ids = (st, books) => C.ieltsGuideFresh(st, list, books).map(x => x.id);
  assert.deepStrictEqual(ids(voi([]), BOOKS), ['g1', 'g2', 'g4', 'g5'], 'g3 cần sách không có trên máy');
  assert.deepStrictEqual(ids(voi([bai({ bookRef: 'cam13-t1' }), bai({ bookRef: 'cam14-t1', task: 2, type: 'opinion' }), bai({ own: 'g5', source: 'tu-soan', task: 2, type: 'opinion' })]), BOOKS), ['g2', 'g4']);
  assert.deepStrictEqual(ids({}, []), ['g4', 'g5'], 'không có sách thì còn các bài Task 2');
  assert.deepStrictEqual(C.ieltsGuideFresh({}, null, []), []);
});
t('ieltsBankWSRows: ghi dạng Task 1 theo hình, kể cả đề AI chưa đọc', () => {
  const rows = C.ieltsBankWSRows(lib, 'writing', BOOKS, { 'cam13-t2': { w1: { type: 'pie' }, w2: { type: 'opinion' } } }, F);
  const r = Object.fromEntries(rows.map(x => [x.ref, x.units]));
  assert.deepStrictEqual([r['cam13-t1'][0].type, r['cam13-t1'][0].note], ['bar', C.ieltsWType(1, 'bar').label]);
  assert.strictEqual(r['cam13-t2'][0].type, 'map');
  assert.deepStrictEqual([r['cam13-t2'][1].type, r['cam13-t2'][1].note], ['opinion', C.ieltsWType(2, 'opinion').label]);
  assert.deepStrictEqual([r['bm-t2'][0].type, r['bm-t2'][0].note], ['', '']);
  assert.strictEqual(C.ieltsBankWSRows(lib, 'writing', BOOKS, {}).find(x => x.ref === 'cam13-t1').units[0].type, '', 'không đưa figs thì chưa biết dạng');
});

// ---------- Kiểm nội dung ----------
const soDo = f => {   // nhóm đầu của doc-3 đổi thành điền sơ đồ có hình trong sách
  const x = copy(doc3), g = x.parts[0].groups[0];
  g.type = 'diagram'; delete g.body; g.fig = { ma: 'mau-thu-vien', alt: 'Sơ đồ thư viện' };
  if (f) f(g);
  return C.validateOwnTest(x, { figs: FIGS });
};
t('validateOwnTest: nhóm câu có hình phải trỏ tới hình trong sách, không nhận hình tự vẽ', () => {
  assert.deepStrictEqual(soDo(), []);
  const co = (f, re) => { const e = soDo(f); assert.ok(e.some(m => re.test(m)), re + ' không có trong: ' + e.join(' | ')); };
  co(g => { delete g.fig; }, /thiếu hình trong sách/);
  co(g => { g.fig.alt = ' '; }, /thiếu hình trong sách/);
  co(g => { g.fig.ma = 'khong-co'; }, /khong-co không có trong hinh-sach\.json/);
  co(g => { g.dia = { shapes: [] }; }, /hình tự vẽ/);
  co(g => { g.map = { viewBox: '0 0 1 1' }; }, /hình tự vẽ/);
  const x = copy(doc3); x.parts[0].groups[0].fig = { ma: 'khong-co', alt: 'x' };
  assert.ok(C.validateOwnTest(x, { figs: FIGS }).some(m => /khong-co/.test(m)), 'nhóm ghi chú kèm hình cũng phải đúng mã');
  assert.deepStrictEqual(C.validateOwnTest(x, {}), [], 'không đưa figs thì không kiểm mã');
});
t('validateOwnTest: bản đồ phải có chữ cái để chọn', () => {
  const x = copy(nghe2), g = x.parts[0].groups[0];
  g.type = 'map'; g.fig = { ma: 'cam9-cong-vien', alt: 'Bản đồ công viên' }; delete g.letters; delete g.box;
  assert.ok(C.validateOwnTest(x, { figs: FIGS }).some(m => /thiếu các chữ cái để chọn/.test(m)));
  g.letters = ['A', 'B', 'C'];
  assert.ok(!C.validateOwnTest(x, { figs: FIGS }).some(m => /thiếu các chữ cái để chọn/.test(m)));
});
t('doc-3 câu 1–5: ghi chú, đủ năm đáp án cũ', () => {
  const g = doc3.parts[0].groups[0];
  assert.deepStrictEqual([g.type, g.from, g.to, g.words], ['summary', 1, 5, 2]);
  assert.deepStrictEqual(g.qs.map(q => q.a.split('/')[0]), ['central chimney', 'flutes', 'surface conduit', 'pores', 'fungus']);
  g.qs.forEach(q => assert.ok(g.body.join('\n').includes(q.pair[0]), 'câu ' + q.n + ': cụm "' + q.pair[0] + '" phải có trong ghi chú'));
  assert.ok(!/sơ đồ/.test(doc3.note));
});
t('validateOwnWS: Task 1 đi theo đề trong sách, không số liệu tự nghĩ, đúng dạng với hình', () => {
  assert.deepStrictEqual(C.validateOwnWS(vietNoi, FIGS), []);
  const co = (f, re) => { const x = copy(vietNoi); f(x.writing.filter(w => w.task === 1), x); const e = C.validateOwnWS(x, FIGS); assert.ok(e.some(m => re.test(m)), re + ' không có trong: ' + e.join(' | ')); };
  co(w => { w[0].charts = [{ kind: 'pie' }]; }, /không tự soạn số liệu/);
  co(w => { w[0].prompt = 'The chart below shows…'; }, /hay chép đề/);
  co(w => { delete w[0].book; }, /thiếu hoặc trùng đề trong sách/);
  co(w => { w[1].book = w[0].book; }, /thiếu hoặc trùng đề trong sách/);
  co(w => { w[0].book = 'khong-co-t1'; }, /chưa có hình hoặc khác dạng/);
  co(w => { w[0].type = w[0].type === 'bar' ? 'line' : 'bar'; }, /chưa có hình hoặc khác dạng/);
  co(w => { w[0].key = ['một ý']; }, /thiếu đặc điểm chính/);
  co((w, x) => { delete x.frames['1']; delete x.frames['1-map']; }, /thiếu khung đoạn/);
  co((w, x) => { delete x.writing.find(y => y.task === 2).prompt; }, /thiếu đề/);
});

console.log((process.exitCode ? '✗ ' : '✓ ') + pass + ' test hình trong đề');
