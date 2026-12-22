// node tests/bai-tap.test.js — 22/12: làm bài tập trong sách ngay tại bước học (nhóm bt* trong js/core.js, hai prompt
// ielts_book_ex và ielts_ex_open, bảng trang UNIT_PAGES, nối trang PDF).
// Câu hỏi, đáp án và file PDF trong test là bịa, không chép từ sách.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const C = require('../js/core.js');
const BU = require('../server/book-units.js');
const Pdf = require('../server/pdf-trang.js');
const Prompts = require('../server/prompts.js');
const TASKS = Prompts.TASKS || Prompts;

let pass = 0, fail = 0;
const jobs = [];
function t(name, fn) { jobs.push(Promise.resolve().then(fn).then(() => { pass++; }, e => { fail++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; })); }

const DAY = '2026-12-22';
const one = (b, pages) => C.btCleanBlocks([b], pages || 4)[0];
const ok = (given, key) => assert.strictEqual(C.btTextOk(given, key), true, `gõ "${given}" với đáp án "${key}" phải đúng`);
const no = (given, key) => assert.strictEqual(C.btTextOk(given, key), false, `gõ "${given}" với đáp án "${key}" phải sai`);

// ---------- btCleanBlocks ----------
t('btCleanBlocks: đầu vào hỏng không ném lỗi, bài không còn câu nào thì bỏ', () => {
  [null, undefined, 'x', 5, {}, [], [null, 'x', 3], [{ page: 1 }], [{ items: 'x' }], [{ items: [] }], [{ items: [null, 'x', 7] }]].forEach(x => assert.deepStrictEqual(C.btCleanBlocks(x, 3), [], JSON.stringify(x)));
  assert.strictEqual(C.btCleanBlocks([{ items: [{ a: ['x'] }] }], 'hỏng')[0].page, 1);
});
t('btCleanBlocks: trang sai hoặc thiếu thì theo bài ngay trước', () => {
  const b = p => ({ page: p, items: [{ a: ['x'] }] });
  assert.deepStrictEqual(C.btCleanBlocks([b('2'), b(null), b(9), b(3), b('hỏng'), b(0)], 4).map(x => x.page), [2, 2, 2, 3, 3, 3]);
});
t('btCleanBlocks: câu chọn đưa đáp án về đúng nhãn lựa chọn', () => {
  const a = (options, ans) => { const x = one({ kind: 'choice', options, items: [{ a: ans }] }).items[0]; assert.strictEqual(x.kind, undefined, JSON.stringify(ans)); return x.a; };
  assert.deepStrictEqual(a(['A', 'B', 'C'], ['b.']), ['B']);
  assert.deepStrictEqual(a(['A', 'B', 'C'], ['(c)']), ['C']);
  assert.deepStrictEqual(a(['A', 'B', 'C'], ['B hotels']), ['B']);
  assert.deepStrictEqual(a(['A', 'B', 'C'], 'C'), ['C'], 'đáp án là chuỗi, không phải mảng');
  assert.deepStrictEqual(a(['A', 'B', 'C'], ['A', 'C']), ['A', 'C']);
  assert.deepStrictEqual(a(['A', 'B', 'C'], ['A', 'a.']), ['A'], 'một lựa chọn ghi hai kiểu chỉ tính một');
  assert.deepStrictEqual(a(['i', 'ii', 'iv', 'v'], ['iv. Cats']), ['iv']);
  assert.deepStrictEqual(a(['TRUE', 'FALSE', 'NOT GIVEN'], ['ng']), ['NOT GIVEN']);
  assert.deepStrictEqual(a(['1', '2', '3'], [2]), ['2']);
});
t('btCleanBlocks: thiếu lựa chọn hoặc đáp án ngoài danh sách thì chuyển sang ô gõ', () => {
  const b = one({ kind: 'choice', options: ['A', 'B'], items: [{ a: ['Z'] }, { a: ['A'] }] });
  assert.strictEqual(C.btKindOf(b, b.items[0]), 'text'); assert.deepStrictEqual(b.items[0].a, ['Z']);
  assert.strictEqual(C.btKindOf(b, b.items[1]), 'choice');
  const c = one({ kind: 'choice', options: ['A'], items: [{ a: ['A'] }] });
  assert.strictEqual(C.btKindOf(c, c.items[0]), 'text');
});
t('btCleanBlocks: lựa chọn riêng của từng câu, một lựa chọn riêng thì dùng của bài', () => {
  const b = one({ kind: 'choice', options: ['A', 'B'], items: [{ options: ['go', 'goes', 'go'], a: ['goes'] }, { options: ['A'], a: ['B'] }] });
  assert.deepStrictEqual(b.items[0].options, ['go', 'goes']); assert.deepStrictEqual(b.items[0].a, ['goes']);
  assert.strictEqual(b.items[1].options, undefined); assert.deepStrictEqual(b.items[1].a, ['B']);
});
t('btCleanBlocks: câu gõ gộp đáp án thay thế, câu mở xuống dòng, kind lạ coi là gõ', () => {
  assert.deepStrictEqual(one({ kind: 'text', items: [{ a: ['tea', ' ', 'coffee'] }] }).items[0].a, ['tea / coffee']);
  assert.deepStrictEqual(one({ kind: 'open', items: [{ a: ['Yes.', 'Because…'] }] }).items[0].a, ['Yes.\nBecause…']);
  assert.strictEqual(one({ kind: 'vẽ', items: [{ a: ['x'] }] }).kind, 'text');
  assert.deepStrictEqual(one({ kind: 'text', items: [{ n: 0, a: 0 }] }).items[0].a, ['0'], 'đáp án là số 0 không được mất');
});
t('btCleanBlocks: src chỉ có khi có đáp án, số câu thiếu thì tự đánh', () => {
  const b = one({ kind: 'text', items: [{ a: ['x'], src: 'key' }, { a: ['x'], src: 'lạ' }, { a: [], src: 'key' }, { n: ' 7b ', a: ['x'] }] });
  assert.deepStrictEqual(b.items.map(x => x.src), ['key', 'ai', '', 'ai']);
  assert.deepStrictEqual(b.items.map(x => x.n), ['1', '2', '3', '7b']);
});
t('btCleanBlocks: chạy lại trên kết quả của chính nó không đổi gì, không sửa dữ liệu vào', () => {
  const raw = [{ page: 2, no: '1.1', do_vi: 'Chọn', track: '5', kind: 'choice', options: ['A', 'B'], items: [{ n: '1', q: 'q', a: ['a'], src: 'key' }, { n: '2', a: ['Z'] }, { n: '3', options: ['x', 'y'], a: ['y'] }] },
    { page: 3, kind: 'text', items: [{ a: ['m', 'n'] }] }, { page: 3, kind: 'open', items: [{ q: 'Why?', a: [] }] }];
  const before = JSON.stringify(raw), first = C.btCleanBlocks(raw, 4);
  assert.strictEqual(JSON.stringify(raw), before);
  assert.deepStrictEqual(C.btCleanBlocks(first, 4), first);
});
t('btCleanBlocks: AI gộp hai lựa chọn vào một chuỗi ("A and C") thì không được lặng lẽ bỏ bớt', () => {
  ['A and C', 'A / C', 'A or C'].forEach(s => {
    const a = one({ kind: 'choice', options: ['A', 'B', 'C', 'D'], items: [{ a: [s] }] }).items[0].a;
    assert.notDeepStrictEqual(a, ['A'], `"${s}" còn mỗi A, người chọn đúng C bị tính sai`);
  });
});
t('btCleanBlocks: lựa chọn là mạo từ, đáp án "a few" không phải lựa chọn "a"', () => {
  const x = one({ kind: 'choice', options: ['a', 'an', 'the'], items: [{ a: ['a few'] }] }).items[0];
  assert.deepStrictEqual(x.a, ['a few']); assert.strictEqual(x.kind, 'text');
});
t('btCleanBlocks: đáp án là object thì bỏ, không thành "[object Object]"', () => {
  const b = one({ kind: 'text', items: [{ a: [{ text: 'x' }] }] });
  assert.ok(!JSON.stringify(b || '').includes('[object Object]'), JSON.stringify(b));
});

// ---------- btFindUnit, btParts, mã lưu ----------
t('btFindUnit: đúng file, đúng khoảng trang, trang xen giữa hai unit thì không có', () => {
  const bus = [{ key: 'abc', pdf: 'x/a.pdf', units: [{ n: 1, page: 10, to: 13 }, { n: 2, page: 16, to: 19 }, { n: 3, page: 20, to: 0 }] }, { key: 'def', pdf: 'x/b.pdf', units: [{ n: 1, page: 10, to: 12 }] }];
  const id = (pdf, p) => { const h = C.btFindUnit(bus, pdf, p); return h && h.id; };
  assert.strictEqual(id('x/a.pdf', 10), 'abc:1'); assert.strictEqual(id('x/a.pdf', '13'), 'abc:1');
  assert.strictEqual(id('x/a.pdf', 14), null); assert.strictEqual(id('x/a.pdf', 16), 'abc:2');
  assert.strictEqual(id('x/a.pdf', 20), null, 'unit chưa biết trang cuối'); assert.strictEqual(id('x/b.pdf', 10), 'def:1');
  assert.strictEqual(id('x/c.pdf', 10), null); assert.strictEqual(C.btFindUnit(null, 'x/a.pdf', 10), null); assert.strictEqual(id('x/a.pdf', 'hỏng'), null);
  assert.strictEqual(C.btFindUnit([null, { key: 'k', pdf: 'x/a.pdf' }], 'x/a.pdf', 3), null);
});
t('btParts: phủ đủ, không chồng, mỗi lượt tối đa BT_PART trang và lệch nhau không quá 1', () => {
  assert.deepStrictEqual(C.btParts(45, 48), [[45, 46], [47, 48]]);
  assert.deepStrictEqual(C.btParts(10, 18), [[10, 12], [13, 15], [16, 18]]);
  assert.deepStrictEqual(C.btParts(7, 3), [[7, 7]]);
  for (let len = 1; len <= 40; len++) {
    const ps = C.btParts(5, 4 + len), size = ps.map(p => p[1] - p[0] + 1);
    let at = 5;
    ps.forEach(p => { assert.strictEqual(p[0], at); at = p[1] + 1; });
    assert.strictEqual(at, 5 + len, 'thiếu trang khi dài ' + len);
    assert.ok(Math.max(...size) <= C.BT_PART && Math.max(...size) - Math.min(...size) <= 1, len + ': ' + size);
  }
});
t('btCacheKey, btMauId: đúng dạng mã server nhận, đề mẫu lưu được bằng btSave', () => {
  const id = C.btMauId('Tài liệu/Đề mẫu (số 1).pdf');
  assert.ok(/^mau:\d+$/.test(id), id);
  assert.notStrictEqual(id, C.btMauId('Tài liệu/Đề mẫu (số 2).pdf'));
  assert.strictEqual(C.btCacheKey('gfi:3', [10, 12]), 'ex#gfi:3#10-12');
  [C.btCacheKey(id, [1, 4]), C.btCacheKey('collinsR:12', [102, 105])].forEach(k => assert.ok(/^[a-z0-9:#._-]{3,80}$/i.test(k), k));
  assert.ok(C.btSave({}, id, 1, { t: 1, ans: { '0.0': 'x' } }).exRuns[id]);
});

// ---------- btTrack ----------
const CDS = ['Bo/CD1/CD1 Track 05.mp3', 'Bo/CD2/CD2 Track 05.mp3', 'Bo/CD1/CD1 Track 15.mp3'];
t('btTrack: các kiểu ghi track thường gặp', () => {
  assert.strictEqual(C.btTrack('CD2 05', CDS), CDS[1]);
  assert.strictEqual(C.btTrack('cd 2 track 5', CDS), CDS[1]);
  assert.strictEqual(C.btTrack('5', CDS, 1), CDS[0]); assert.strictEqual(C.btTrack('Track 5', CDS, 2), CDS[1]);
  assert.strictEqual(C.btTrack('15', CDS), CDS[2]);
  assert.strictEqual(C.btTrack('CD1 5', CDS, 2), CDS[0], 'số đĩa in trong sách thắng số đĩa của unit');
  assert.strictEqual(C.btTrack('A26', ['CD-A/A26.mp3', 'CD-B/B26.mp3']), 'CD-A/A26.mp3');
});
t('btTrack: không chắc thì trả rỗng', () => {
  assert.strictEqual(C.btTrack('5', CDS), '', 'hai đĩa cùng có track 5');
  assert.strictEqual(C.btTrack('26', ['CD-A/A26.mp3', 'CD-B/B26.mp3']), '');
  assert.strictEqual(C.btTrack('CD3 05', CDS), ''); assert.strictEqual(C.btTrack('5', CDS, 3), '');
  ['', null, 'CD1', 'track', 'C26'].forEach(x => assert.strictEqual(C.btTrack(x, ['CD-A/A26.mp3']), '', String(x)));
  assert.strictEqual(C.btTrack('5', null), '');
});
t('btTrack: "2.13" là track 13 của đĩa hoặc phần 2, không được mở 1.13', () => {
  assert.strictEqual(C.btTrack('2.13', ['x/1.13.mp3']), '');
  assert.strictEqual(C.btTrack('2.13', ['x/1.13.mp3', 'x/2.13.mp3']), 'x/2.13.mp3');
});
t('btTrack: biết số đĩa nhưng tên file không ghi đĩa mà trùng số thì để người học chọn', () => {
  assert.strictEqual(C.btTrack('5', ['a/05.mp3', 'b/05.mp3'], 1), '');
});

// ---------- btTextOk ----------
t('btTextOk: hoa thường, dấu câu, gạch nối, dạng viết tắt, đáp án thay thế', () => {
  ok('DO NOT GO.', "don't go"); ok('don’t go', 'do not go'); ok("can't", 'cannot'); ok("won't", 'will not'); ok("I'm late", 'I am late'); ok("they've left", 'they have left');
  ok("it isn't", "it's not"); ok('well known', 'well-known'); ok('He said, “Go!”', 'he said "go"');
  ok('river', '(the) river/stream'); ok('the stream', '(the) stream/river'); ok('She lives here; she likes it', 'She lives here. She likes it.');
  ok('1200', '1,200'); ok('12:30', '12.30'); ok('AB 123', 'AB123'); ok('3.5m', '3.5 m');
});
t('btTextOk: câu sai, câu trống, đáp án trống không được tính đúng', () => {
  no('', 'x'); no('   ', 'x'); no('...', 'x'); no(null, 'x'); no('x', ''); no('x', null); no('', '');
  no('students', 'student'); no("John's car", 'John is car'); no('rivers', '(the) river/stream'); no('do go', "don't go"); no('its colour', "it's colour");
});
t('btTextOk: gõ y hệt đáp án có dấu "/" ("he/she", "24/7") phải đúng', () => {
  ['he/she', 'his/her book', 'open 24/7', '60 km/h'].forEach(x => ok(x, x));
});
t("btTextOk: 's cũng là has (thì hoàn thành), không chỉ là is", () => {
  ok("He's gone home", 'He has gone home'); ok('She has been working', "She's been working"); ok("it's raining", 'it is raining');
});
t("btTextOk: 'd là would hoặc had", () => {
  ok("I'd rather go", 'I would rather go'); ok("They'd left", 'They had left');
});
t('btTextOk: bài mạo từ, đáp án "–" (không điền gì) thì gõ gạch thường "-" phải đúng', () => {
  ok('-', '–'); ok('-', 'the / –');
});
t('btTextOk: đáp án thay thế nằm trong ngoặc "(the / a) river"', () => {
  ok('the river', '(the / a) river'); ok('a river', '(the / a) river'); ok('river', '(the / a) river');
});
t('btTextOk: mất dấu thập phân là số khác, "1.5" không phải "15"', () => {
  no('1.5', '15'); no('15', '1.5'); no('25 km', '2.5 km'); no('0.5', '05');
});
t('btTextOk: đáp án là danh sách thì thứ tự và dấu ngăn không quan trọng, thiếu hay thừa thì sai', () => {
  ok('jump, run', 'run, jump'); ok('jump and run', 'run, jump'); ok('c/a/b', 'a, b, c'); ok('b, c and a', 'a, b, and c');
  no('run', 'run, jump'); no('run, run', 'run, jump'); no('run, jump, swim', 'run, jump');
  no('Going home, she cried', 'She cried, going home alone in the rain'); ok('1200', '1,200');
});
t('btTextOk: khoảng số và số âm khác số thường ("3-5" với "3.5", "5" với "-5")', () => {
  no('3-5', '3.5'); no('5', '-5');
});

t('btTextOk: ngày và phân số có dấu "/" là một đáp án, không tách thành hai', () => {
  const k = '3rd May / 3/5 / 5/3';
  ok('3/5', k); ok('5/3', k); ok('3 May', k); ok('May 3', k); ok('3rd of May', k); no('5', k); no('3', k);
  ok('2 1/2', '2 1/2 / 2.5'); no('1', '1/2'); ok('9.30', '9.30/9:30'); ok('ten', '10/ten');
});
t('btTextOk: số viết bằng chữ hay bằng chữ số đều được', () => {
  ok('six weeks', '6 weeks'); ok('2 weeks', 'two weeks'); ok('twenty-one', '21'); ok('21 days', 'twenty one days'); no('six weeks', '16 weeks'); no('sixty', '16');
});
t('btTextOk, btItemOk: chỗ không phải điền hay sửa gì thì để trống cũng đúng', () => {
  const b = { kind: 'text' };
  assert.strictEqual(C.btItemOk(b, { a: ['–'] }, ''), true); assert.strictEqual(C.btItemOk(b, { a: ['(no correction needed)'] }, 'không sửa'), true);
  assert.strictEqual(C.btItemOk(b, { a: ['–'] }, 'the'), false); assert.strictEqual(C.btItemOk(b, { a: ['the'] }, ''), false); assert.strictEqual(C.btItemOk(b, { a: ['well-known'] }, ''), false);
});
t('btCleanBlocks: câu nhận một trong hai lựa chọn, và câu khác kiểu với cả bài', () => {
  const b = one({ kind: 'choice', options: ['a', 'b', 'c', 'g'], items: [{ a: ['c / g'] }, { a: ['a', 'b'] }] });
  assert.deepStrictEqual([b.items[0].a, b.items[0].alt, b.items[1].alt], [['c', 'g'], 1, undefined]);
  assert.strictEqual(C.btItemOk(b, b.items[0], 'g'), true); assert.strictEqual(C.btItemOk(b, b.items[0], 'a'), false); assert.strictEqual(C.btItemOk(b, b.items[1], ['a']), false);
  const m = one({ kind: 'text', items: [{ n: '1', kind: 'choice', options: ['True', 'False'], a: ['F'] }, { n: '1 (sửa)', kind: 'text', a: ['She has lived here for ten years now'] }, { n: '2', kind: 'choice', options: ['True', 'False'], a: ['True'] }, { n: '2 (sửa)', kind: 'text', a: ['–'] }, { n: '3 (sửa)', kind: 'text', a: ['He supports them'] }] });
  assert.deepStrictEqual(m.items.map(x => C.btKindOf(m, x)), ['choice', 'open', 'choice', 'open', 'open'], 'kiểu ô không được làm lộ câu nào sai');
  assert.strictEqual(C.btItemOk(m, m.items[3], ''), true); assert.strictEqual(C.btItemOk(m, m.items[1], ''), null);
  assert.deepStrictEqual(m.items[0].options, ['True', 'False']); assert.deepStrictEqual(m.items[0].a, ['False']);
  assert.deepStrictEqual(C.btCleanBlocks([b, m], 1), [b, m], 'chạy lại không đổi gì');
});

// ---------- btItemOk, btScore ----------
t('btItemOk: câu chọn phải đủ và không thừa; câu mở và câu không có đáp án trả null', () => {
  const b = { kind: 'choice' }, two = { a: ['A', 'C'] };
  assert.strictEqual(C.btItemOk(b, two, ['C', 'A']), true); assert.strictEqual(C.btItemOk(b, two, ['A']), false);
  assert.strictEqual(C.btItemOk(b, two, ['A', 'A']), false); assert.strictEqual(C.btItemOk(b, two, ['A', 'B', 'C']), false);
  assert.strictEqual(C.btItemOk(b, { a: ['A'] }, 'A'), true); assert.strictEqual(C.btItemOk(b, { a: ['2'] }, 2), true);
  [undefined, null, '', '  ', []].forEach(x => assert.strictEqual(C.btItemOk(b, two, x), false));
  assert.strictEqual(C.btItemOk({ kind: 'open' }, { a: ['x'] }, 'x'), null); assert.strictEqual(C.btItemOk({ kind: 'text' }, { a: [] }, 'x'), null);
  assert.strictEqual(C.btItemOk(b, { a: ['Z'], kind: 'text' }, 'z'), true, 'kiểu riêng của câu thắng kiểu của bài');
});
t('btItemOk: chọn dấu câu cũng chấm được', () => {
  const b = one({ kind: 'choice', options: ['.', ',', ';'], items: [{ a: [';'] }] });
  assert.strictEqual(C.btItemOk(b, b.items[0], ';'), true, 'đáp án ";" mà trả lời ";" bị tính sai');
});
const PAGE = C.btCleanBlocks([
  { page: 1, kind: 'text', items: [{ a: ['tea'] }, { a: ['milk'] }, { a: [] }] },
  { page: 1, kind: 'open', items: [{ q: 'a', a: [] }, { q: 'b', a: [] }, { q: 'c', a: [] }, { q: 'd', a: [] }] },
  { page: 1, kind: 'choice', options: ['A', 'B'], items: [{ a: ['A'] }] },
], 1);
t('btScore: chỉ tính bài đã chấm, câu không có đáp án không vào mẫu số', () => {
  const s = C.btScore(PAGE, { ans: { '0.0': 'Tea', '0.1': 'water', '0.2': 'gì đó', '2.0': 'A' }, g: [0] });
  assert.deepStrictEqual([s.ok, s.n, s.left, s.done], [1, 2, [1, 2], false]);
  assert.deepStrictEqual(s.per, { '0.0': true, '0.1': false, '0.2': null });
});
t('btScore: câu mở đúng ý 1, gần đúng 0,5, bỏ trống 0, AI chưa chấm thì không tính', () => {
  const s = C.btScore(PAGE, { ans: { '1.0': 'x', '1.1': 'x', '1.3': 'x' }, open: { '1.0': { v: 'dung' }, '1.1': { v: 'gan' }, '1.3': { v: '', err: 1 } }, g: [1], skip: [0, 2] });
  assert.deepStrictEqual([s.ok, s.n, s.done], [1.5, 3, true]);
  assert.deepStrictEqual(s.per, { '1.0': true, '1.1': 0.5, '1.2': false, '1.3': null });
});
t('btScore: người học tự sửa kết quả thắng mọi thứ, kể cả câu không có đáp án', () => {
  const s = C.btScore(PAGE, { ans: { '0.0': 'tea', '0.1': 'water', '0.2': 'x' }, over: { '0.0': 0, '0.1': 1, '0.2': 1 }, g: [0] });
  assert.deepStrictEqual([s.ok, s.n], [2, 3]);
});
t('btScore: bản ghi rỗng, bài đã chấm không còn trong trang', () => {
  assert.deepStrictEqual(C.btScore(PAGE, null), { per: {}, ok: 0, n: 0, left: [0, 1, 2], done: false });
  assert.deepStrictEqual(C.btScore(null, { g: [0] }), { per: {}, ok: 0, n: 0, left: [], done: true });
  assert.strictEqual(C.btScore(PAGE, { g: [7], ans: { '7.0': 'x' } }).n, 0);
});
t('btScore: hai ô điền theo thứ tự nào cũng được, gõ một từ ở cả hai ô chỉ đúng một (như ieltsGrade)', () => {
  const mk = any => C.btCleanBlocks([{ kind: 'text', items: [{ a: ['tea', 'coffee'], any }, { a: ['tea', 'coffee'], any }] }], 1), bl = mk('1');
  assert.strictEqual(C.btScore(bl, { g: [0], ans: { '0.0': 'coffee', '0.1': 'tea' } }).ok, 2);
  assert.strictEqual(C.ieltsGrade('reading', { 1: 'tea', 2: 'tea' }, { 1: 'tea / coffee', 2: 'tea / coffee' }).raw, 1);
  assert.strictEqual(C.btScore(bl, { g: [0], ans: { '0.0': 'tea', '0.1': 'tea' } }).ok, 1, 'gõ "tea" cả hai ô vẫn được 2/2');
  assert.strictEqual(C.btScore(mk(), { g: [0], ans: { '0.0': 'tea', '0.1': 'tea' } }).ok, 2, 'hai chỗ trống riêng cùng nhận "who/that" thì điền giống nhau vẫn đúng');
});
t('btQuality, btPct: đúng ngưỡng, không có câu nào tính được thì 0', () => {
  assert.deepStrictEqual([[17, 20], [84, 100], [3, 5], [59, 100], [0, 4], [0, 0], [3, 0]].map(x => C.btQuality(x[0], x[1])), [5, 3, 3, 1, 1, 0, 0]);
  assert.strictEqual(C.btQuality(2, NaN), 0);
  assert.deepStrictEqual([{ ok: 1.5, n: 3 }, { ok: 2, n: 3 }, { ok: 0, n: 0 }, null].map(C.btPct), [50, 67, 0, 0]);
});

// ---------- btSave, btUnitSum, normalizeIelts ----------
const rec = (time, done) => Object.assign({ t: time, v: 1, ans: { '0.0': 'x' }, g: [0], skip: [], over: {}, open: {} }, done ? { done: 1, day: DAY, ok: 3, n: 4, xp: 1 } : {});
t('normalizeIelts: giữ exRuns qua lượt lưu và đọc lại, dữ liệu hỏng thành rỗng', () => {
  const ie = C.btSave({}, 'gfi:3', 40, rec(5, true));
  assert.deepStrictEqual(C.normalizeIelts(JSON.parse(JSON.stringify(ie))).exRuns, { 'gfi:3': { 40: rec(5, true) } });
  [undefined, null, [], 'x', 3].forEach(x => assert.deepStrictEqual(C.normalizeIelts({ exRuns: x }).exRuns, {}, String(x)));
});
t('btSave: mã hoặc trang sai thì không lưu, không sửa dữ liệu vào', () => {
  const old = C.btSave({}, 'gfi:3', 40, rec(5)), before = JSON.stringify(old);
  [['gfi', 1], ['gfi:', 1], ['gfi:1:2', 1], ['', 1], [null, 1], ['__proto__', 1], ['gfi:3', 0], ['gfi:3', 'x'], ['gfi:3', -1]].forEach(x => assert.deepStrictEqual(C.btSave(old, x[0], x[1], rec(9)).exRuns, old.exRuns, JSON.stringify(x)));
  const next = C.btSave(old, 'gfi:3', '41', rec(6));
  assert.deepStrictEqual(Object.keys(next.exRuns['gfi:3']), ['40', '41']);
  assert.strictEqual(JSON.stringify(old), before);
});
t('btSave: rec null là xóa trang, hết trang thì xóa luôn bài', () => {
  let ie = C.btSave(C.btSave({}, 'og:9', 41, rec(1)), 'og:9', 42, rec(2));
  ie = C.btSave(ie, 'og:9', 41, null); assert.deepStrictEqual(Object.keys(ie.exRuns['og:9']), ['42']);
  ie = C.btSave(ie, 'og:9', '42', null); assert.deepStrictEqual(ie.exRuns, {});
  assert.deepStrictEqual(C.btSave(ie, 'og:9', 42, null).exRuns, {});
});
t('btSave: đủ BT_KEEP_ANS trang chưa bỏ gì; quá thì trang cũ nhất chỉ còn điểm', () => {
  const K = C.BT_KEEP_ANS;
  let ie = {};
  for (let i = 1; i <= K; i++) ie = C.btSave(ie, 'evu:' + Math.ceil(i / 2), i, rec(i, i === 1));
  const all = () => [].concat(...Object.values(ie.exRuns).map(Object.values));
  assert.strictEqual(all().filter(x => x.ans).length, K, 'đúng giới hạn thì chưa được bỏ câu nào');
  const full = ie, snap = JSON.stringify(full);
  ie = C.btSave(ie, 'evu:90', 500, rec(1000));
  assert.strictEqual(all().filter(x => x.ans).length, K);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ie.exRuns['evu:1'][1])), { t: 1, day: DAY, ok: 3, n: 4, done: 1, xp: 1 }, 'trang đã chấm phải giữ điểm');
  assert.strictEqual(JSON.stringify(full), snap, 'không được sửa dữ liệu vào');
  for (let i = 0; i < 5; i++) ie = C.btSave(ie, 'evu:91', 600 + i, rec(2000 + i));
  assert.strictEqual(ie.exRuns['evu:1'][1].ok, 3, 'lưu thêm nữa điểm cũ vẫn còn');
  assert.ok(ie.exRuns['evu:91'][604].ans, 'trang vừa lưu không được mất');
});
t('btSave: bỏ trang cũ làm dở mà bài hết trang thì không để lại bài rỗng', () => {
  let ie = {};
  for (let i = 1; i <= C.BT_KEEP_ANS + 1; i++) ie = C.btSave(ie, 'evu:' + i, i, rec(i));
  assert.deepStrictEqual(Object.keys(ie.exRuns).filter(k => !Object.keys(ie.exRuns[k]).length), []);
});
t('btUnitSum: cộng trang đã chấm, thiếu trang thì chưa xong', () => {
  const run = { 10: { done: 1, ok: 3, n: 4 }, 11: { ok: 9, n: 9 }, 12: { done: 1, ok: 1.5, n: 3 } };
  assert.deepStrictEqual(C.btUnitSum(run, [10, 11, 12]), { pages: 3, done: 2, all: false, ok: 4.5, n: 7 });
  assert.deepStrictEqual(C.btUnitSum(run, [10, 12]), { pages: 2, done: 2, all: true, ok: 4.5, n: 7 });
  assert.strictEqual(C.btUnitSum(run, []).all, false); assert.strictEqual(C.btUnitSum(null, null).all, false);
});

// ---------- btOpenBatches ----------
t('btOpenBatches: không mất câu, không đổi thứ tự, mẻ nào cũng vừa một lượt AI', () => {
  [[25, 10], [5, 4600], [2, 20000], [12, 750], [13, 750], [0, 1]].forEach(([n, len]) => {
    const items = Array.from({ length: n }, (_, i) => ({ q: 'q' + i, key: '', user: 'x'.repeat(len) })), lots = C.btOpenBatches(items);
    assert.deepStrictEqual([].concat(...lots), items);
    lots.forEach(l => { assert.ok(l.length >= 1 && l.length <= 12); assert.ok(TASKS.ielts_ex_open.prompt({ items: l }).length < 26000); });
  });
  assert.deepStrictEqual(C.btOpenBatches(null), []);
});

// ---------- prompt ielts_book_ex ----------
const FILE = 'sach-0123456789ab.pdf';
t('ielts_book_ex: prompt ghi đúng tên file, trang bài và trang đáp án', () => {
  const p = TASKS.ielts_book_ex.prompt({ file: FILE, name: 'Sách "Bịa"\nUnit 3', pages: 4, keyPages: 3 });
  assert.ok(p.includes('"' + FILE + '"')); assert.ok(p.includes('Pages 1-4 are lesson pages')); assert.ok(p.includes('Pages 5-7 are from the answer key'));
  assert.ok(!p.includes('"Bịa"') && !p.includes('Bịa\n'), 'tên sách không được phá câu lệnh');
  const q = TASKS.ielts_book_ex.prompt({ file: FILE, pages: 2, keyPages: 0 });
  assert.ok(q.includes('Pages 1-2 are lesson pages') && /no answer key/.test(q));
  assert.ok(!TASKS.ielts_book_ex.prompt({ file: '../../bi-mat.pdf', pages: 1 }).includes('bi-mat'));
});
t('ielts_book_ex: server ghép được tới 3 đoạn đáp án × 6 trang, prompt phải khai đủ 18 trang', () => {
  assert.ok(TASKS.ielts_book_ex.prompt({ file: FILE, pages: 4, keyPages: 18 }).includes('Pages 5-22 '), 'prompt chỉ khai tới trang 16, trang đáp án 17–22 bị coi như không có');
});
t('ielts_book_ex: kết quả hỏng thì ném lỗi để hỏi lại, không có bài nào thì hợp lệ', () => {
  const v = x => TASKS.ielts_book_ex.validate(x, { pages: 4 });
  [null, 'x', [], {}, { exercises: null }, { exercises: {} }, { exercises: 'x' }].forEach(x => assert.throws(() => v(x), undefined, JSON.stringify(x)));
  [[{ page: 1 }], [{ page: 1, items: [] }], [null], ['x']].forEach(x => assert.throws(() => v({ exercises: x }), /ô trả lời/, JSON.stringify(x)));
  assert.deepStrictEqual(v({ exercises: [] }), { blocks: [], count: 0 });
  assert.strictEqual(v({ exercises: [{ page: 2, items: [{ a: ['x'] }, { a: ['y'] }] }, { page: 4, items: [{ a: ['z'] }] }] }).count, 3);
  assert.doesNotThrow(() => TASKS.ielts_book_ex.validate({ exercises: [{ page: 1, items: [{ a: ['x'] }] }] }));
});
t('ielts_book_ex: AI ghi số trang in trong sách (45, 46, 47) thì không được dồn hết về trang 1', () => {
  let r = null;
  try { r = TASKS.ielts_book_ex.validate({ exercises: [45, 46, 47].map(page => ({ page, kind: 'text', items: [{ a: ['x'] }] })) }, { pages: 4 }); } catch (e) { return; }
  assert.notDeepStrictEqual(r.blocks.map(b => b.page), [1, 1, 1], 'cả ba bài hiện ở trang đầu, các trang sau báo "chỉ để đọc" và lưu luôn như vậy');
});

// ---------- prompt ielts_ex_open ----------
const open = n => ({ name: 'Unit bịa', no: '2.1', task: 'Trả lời', items: Array.from({ length: n }, (_, i) => ({ q: 'cau-hoi-' + (i + 1), key: 'goi-y-' + (i + 1), user: 'tra-loi-' + (i + 1) })) });
const mark = (i, v) => ({ i, v, fix: 'sửa ' + i, note_vi: 'nhận xét ' + i });
const marks = (list, n) => TASKS.ielts_ex_open.validate({ items: list }, open(n)).items.map(x => x.v);
t('ielts_ex_open: prompt có đủ câu hỏi, gợi ý, câu trả lời và số câu', () => {
  const p = TASKS.ielts_ex_open.prompt(open(3));
  [1, 2, 3].forEach(i => ['cau-hoi-', 'goi-y-', 'tra-loi-'].forEach(s => assert.ok(p.includes(s + i), s + i)));
  assert.ok(p.includes('exactly 3 items') && p.includes('Unit bịa') && p.includes('2.1'));
  assert.ok(/none printed/.test(TASKS.ielts_ex_open.prompt({ items: [{ q: 'q', user: 'u' }] })));
});
t('ielts_ex_open: xếp theo số câu, thiếu câu hoặc mức lạ thì ném lỗi', () => {
  assert.deepStrictEqual(marks([mark(2, 'sai'), mark(1, 'dung')], 2), ['dung', 'sai']);
  assert.deepStrictEqual(marks([{ v: 'dung', note_vi: 'a' }, { v: 'gan', note_vi: 'b' }], 2), ['dung', 'gan'], 'không đánh số thì theo thứ tự');
  assert.throws(() => marks([mark(1, 'dung')], 2), /câu 2/); assert.throws(() => marks([mark(1, 'dung'), mark(3, 'dung')], 3), /câu 2/);
  assert.throws(() => marks([mark(1, 'đúng')], 1)); assert.throws(() => marks([{ i: 1, v: 'dung', note_vi: ' ' }], 1));
  [null, {}, { items: {} }, 'x'].forEach(x => assert.throws(() => TASKS.ielts_ex_open.validate(x, open(1)), undefined, JSON.stringify(x)));
  const r = TASKS.ielts_ex_open.validate({ items: [{ i: 1, v: 'dung', note_vi: 'ổn' }] }, open(1));
  assert.strictEqual(r.items[0].fix, 'tra-loi-1', 'không có bản sửa thì giữ câu của người học');
});
t('ielts_ex_open: AI đánh số từ 0 thì không được gán kết quả sang câu khác', () => {
  let r;
  try { r = marks([mark(0, 'sai'), mark(1, 'dung'), mark(2, 'gan')], 3); } catch (e) { return; }
  assert.deepStrictEqual(r, ['sai', 'dung', 'gan']);
});
t('ielts_ex_open: bài viết 280 từ phải tới AI trọn vẹn', () => {
  const essay = Array.from({ length: 279 }, (_, i) => 'word' + (i % 10)).join(' ') + ' KETTHUC';
  assert.ok(TASKS.ielts_ex_open.prompt({ items: [{ q: 'Write an essay.', user: essay }] }).includes('KETTHUC'), `bài dài ${essay.length} ký tự bị cắt, AI chấm và "sửa lại" bản cụt`);
});

// ---------- UNIT_PAGES, unitSpan ----------
t('UNIT_PAGES: mỗi sách đủ số unit, trang đáp án và lời thoại không lùi', () => {
  assert.deepStrictEqual(Object.keys(BU.UNIT_PAGES).sort(), BU.BOOKS.map(b => b.key).sort());
  BU.BOOKS.forEach(def => {
    const p = BU.UNIT_PAGES[def.key], n = def.titles.length;
    assert.strictEqual(p.key.length, n + 1, def.key + ': đáp án cần ' + (n + 1) + ' mốc');
    p.key.forEach((x, i) => assert.ok(Number.isInteger(x) && x >= (i ? p.key[i - 1] : 1), def.key + ': đáp án lùi ở mốc ' + (i + 1)));
    if (p.loi) {
      assert.strictEqual(p.loi.length, n, def.key + ': lời thoại');
      p.loi.filter(Boolean).forEach((x, i, a) => assert.ok(x >= (i ? a[i - 1] : 1), def.key + ': lời thoại lùi'));
    }
    if (p.cd) assert.strictEqual(p.cd.length, n, def.key + ': số đĩa');
  });
});
t('unitSpan: trang không chồng unit sau, đáp án nằm sau bài, vừa giới hạn đọc của server', () => {
  BU.BOOKS.forEach(def => {
    const n = def.titles.length, last = BU.unitSpan(def, n);
    for (let i = 1; i <= n; i++) {
      const s = BU.unitSpan(def, i), page = BU.unitPage(def, i), at = def.key + ' unit ' + i;
      assert.ok(s && s.to >= page, at + ': trang cuối trước trang đầu');
      if (i < n) assert.ok(s.to < BU.unitPage(def, i + 1), at + ': chồng sang unit sau');
      assert.ok(s.key && s.key[0] <= s.key[1] && s.key[0] > last.to, at + ': đáp án ' + s.key);
      assert.ok(s.key[1] - s.key[0] <= 5, at + ': đáp án quá 6 trang, server sẽ cắt bớt');
      assert.ok(!s.loi || s.loi > last.to, at + ': lời thoại nằm trong phần bài học');
      const ps = C.btParts(page, s.to);
      assert.ok(ps[0][0] === page && ps[ps.length - 1][1] === s.to, at + ': chia lượt đọc');
    }
    const p = BU.UNIT_PAGES[def.key];
    if (p.end) assert.strictEqual(last.to, p.end, def.key + ': trang cuối của unit cuối');
    if (p.len) assert.ok(last.to - BU.unitPage(def, n) + 1 <= p.len, def.key + ': unit cuối dài quá len');
    Object.keys(p.ends || {}).forEach(i => assert.strictEqual(BU.unitSpan(def, Number(i)).to, p.ends[i], def.key + ' unit ' + i));
  });
});
t('unitSpan: chỉ Complete IELTS và Collins Listening cần số đĩa, unit nào cũng là 1 hoặc 2 (Test cuối sách thì không)', () => {
  BU.BOOKS.forEach(def => def.titles.forEach((_, i) => {
    const cd = BU.unitSpan(def, i + 1).cd;
    assert.ok(def.key === 'cplt' || (def.key === 'collinsL' && i < 12) ? cd === 1 || cd === 2 : cd === 0, def.key + ' unit ' + (i + 1) + ': đĩa ' + cd);
  }));
  assert.strictEqual(BU.unitSpan({ key: 'khong-co', titles: ['x'], pages: [5], offset: 0 }, 1), null);
});

// ---------- pdf-trang ----------
t('joinPages, pdfInfo: máy không có Python thì trả lý do, không ném lỗi', async () => {
  const opt = { python: 'khong-co-python-tram-hoc' };
  for (const r of [await Pdf.joinPages([{ file: 'a.pdf', from: 1, to: 2 }, { file: 'b.pdf', from: 3, to: 3 }], 'c.pdf', opt), await Pdf.pdfInfo('a.pdf', opt)]) {
    assert.strictEqual(r.ok, false); assert.strictEqual(r.missing, true); assert.ok(/Python/.test(r.reason), r.reason);
  }
});
// PDF tối thiểu tự dựng, mỗi chuỗi là một trang
function fakePdf(file, texts) {
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${texts.length}/Kids[${texts.map((_, i) => 4 + i * 2 + ' 0 R').join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  texts.forEach((s, i) => { const c = `BT /F1 12 Tf 50 700 Td (${s}) Tj ET`; objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 800]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${c.length}>>stream\n${c}\nendstream`); });
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const x = out.length; out += `${i + 1} 0 obj${o}endobj\n`; return x; }), xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  fs.writeFileSync(file, out, 'latin1');
}
t('joinPages, pdfInfo: cắt thật bằng Python (đường dẫn có dấu và khoảng trắng)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-bai-tap-'));
  try {
    const a = path.join(dir, 'Bài học số 1.pdf'), b = path.join(dir, 'Đáp án.pdf'), c = path.join(dir, 'ghép.pdf');
    fakePdf(a, ['Answer key', 'The answers will follow', 'Questions', 'Answer key', 'More']); fakePdf(b, ['One', 'Two']);
    const [info, none, cut] = await Promise.all([Pdf.pdfInfo(a), Pdf.pdfInfo(b), Pdf.joinPages([{ file: a, from: 2, to: 4 }, { file: b, from: 2, to: 9 }], c)]);
    if ([info, none, cut].some(r => r.missing)) return console.log('· bỏ qua phần cắt PDF thật: ' + [info, none, cut].find(r => r.missing).reason);
    assert.deepStrictEqual(info, { ok: true, pages: 5, keyFrom: 4 }, 'trang 1 không tính, chữ "answers" giữa câu không phải trang đáp án');
    assert.deepStrictEqual(none, { ok: true, pages: 2, keyFrom: 0 });
    assert.deepStrictEqual(cut, { ok: true, counts: [3, 1] }, 'trang quá cuối file thì cắt tới trang cuối');
    const [after, bad] = await Promise.all([Pdf.pdfInfo(c), Pdf.pdfInfo(path.join(dir, 'không có.pdf'))]);
    assert.strictEqual(after.pages, 4);
    assert.strictEqual(bad.ok, false); assert.ok(bad.reason && !bad.missing, JSON.stringify(bad));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

Promise.all(jobs).then(() => console.log((fail ? '' : '✓ ') + pass + '/' + (pass + fail) + ' test bài tập trong sách đạt'));
