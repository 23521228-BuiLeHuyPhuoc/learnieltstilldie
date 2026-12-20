// node tests/tu-trong-de.test.js — khổ luyện 20/12: từ B2–C1 trong đề và bài làm vào sổ từ, học trước trong bài từ mới mỗi ngày
const assert = require('assert');
const C = require('../js/core.js');
const P = require('../server/prompts.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

// Bảng cấp nhỏ theo đúng dạng server gửi (WORDLISTS.path): cefr chỉ có B1/B2/C1, ngsl là từ lõi
const SETS = C.vocabPathSets({
  ngsl: ['find', 'know', 'time', 'learn', 'ship', 'trade', 'farm'],
  cefr: { cultivate: 'B2', spice: 'C1', species: 'B2', harsh: 'B2', obtain: 'B2', commodity: 'C1', emerge: 'B2', reluctant: 'B2',
    explore: 'B1', found: 'B2', times: 'B2', shipping: 'C1', curve: 'B2', settle: 'B2', vessel: 'C1', tsunami: 'C1', staple: 'C1' },
});

t('Dạng gốc: bỏ -s/-es/-ies, -ed/-ied, -ing kể cả phụ âm đôi; chữ chia của từ lõi thì không lấy', () => {
  assert.deepStrictEqual(C.vocabLemmaCands('cultivated'), ['cultivated', 'cultivat', 'cultivate']);
  assert.ok(C.vocabLemmaCands('commodities').includes('commodity'));
  assert.ok(C.vocabLemmaCands('settling').includes('settle'));
  assert.ok(C.vocabLemmaCands('stopped').includes('stop'));
  assert.ok(C.vocabLemmaCands('Explorer’s').includes('explorer'));
  assert.deepStrictEqual(C.vocabDeLevel(SETS, 'cultivated'), { word: 'cultivate', level: 'B2' });
  assert.deepStrictEqual(C.vocabDeLevel(SETS, 'Commodities'), { word: 'commodity', level: 'C1' });
  assert.deepStrictEqual(C.vocabDeLevel(SETS, 'curved'), { word: 'curve', level: 'B2' }, 'gốc có trong bảng thì theo cấp gốc');
  assert.strictEqual(C.vocabDeLevel(SETS, 'explored'), null, 'B1 không lấy');
  assert.strictEqual(C.vocabDeLevel(SETS, 'found'), null, '"found" là quá khứ của find (từ lõi), không phải "thành lập"');
  assert.strictEqual(C.vocabDeLevel(SETS, 'times'), null, '"times" là số nhiều của time');
  assert.strictEqual(C.vocabDeLevel(SETS, 'shipping'), null, 'gốc "ship" là từ lõi');
  assert.deepStrictEqual(C.vocabDeLevel(SETS, 'species'), { word: 'species', level: 'B2' });
  assert.strictEqual(C.vocabDeLevel(SETS, 'banana'), null);
  assert.strictEqual(C.vocabDeLevel(null, 'harsh'), null);
  // Truyền thẳng Map cefr cũng được
  assert.deepStrictEqual(C.vocabDeLevel(SETS.cefr, 'harsh'), { word: 'harsh', level: 'B2' });
});

t('Quét câu: mỗi từ một lần, bỏ tên riêng giữa câu, câu chứa đáp án câu sai thì từ đó đánh dấu học trước', () => {
  const out = C.vocabDeScan([
    { s: 'Farmers in Banda cultivated spices in a harsh climate.', p: 1 },
    { s: 'Harsh rules made traders reluctant, and the Dutch obtained the commodities.', p: 2, wrong: true },
    'New species emerged; Vessel was the name of a ship.',
  ], SETS);
  assert.deepStrictEqual(out.map(x => x.word), ['cultivate', 'spice', 'harsh', 'reluctant', 'obtain', 'commodity', 'species', 'emerge']);
  const harsh = out.find(x => x.word === 'harsh');
  assert.strictEqual(harsh.wrong, true, 'gặp lại trong câu có câu sai thì lấy câu đó');
  assert.strictEqual(harsh.p, 2);
  assert.ok(harsh.ctx.startsWith('Harsh rules'));
  assert.strictEqual(out.find(x => x.word === 'cultivate').wrong, false);
  assert.ok(!out.some(x => x.word === 'vessel'), '"Vessel" viết hoa giữa câu là tên riêng');
  assert.deepStrictEqual(C.vocabDeScan(['They obtain it.'], SETS, { skip: ['obtain'] }), [], 'từ người học đã dùng thì bỏ');
  const long = C.vocabDeScan(['The harsh ' + 'x '.repeat(200) + 'end.'], SETS)[0];
  assert.ok(long.ctx.length <= 240 && long.ctx.endsWith('…'));
  assert.deepStrictEqual(C.vocabSentences('One harsh day. Two? "Three" now!'), ['One harsh day.', 'Two?', '"Three" now!']);
});

t('Danh sách AI đọc từ sách: chỉ lấy phần đã làm, cấp vẫn tra bảng, chữ ngoài bảng thì quét câu gốc', () => {
  const items = [
    { w: 'cultivate', s: 'Nutmeg was cultivated only on a few islands.', p: 1, q: [2] },
    { w: 'spice', s: 'The spice trade grew.', p: 1, q: [] },
    { w: 'explore', s: 'Sailors explored the seas.', p: 1, q: [] },
    { w: 'mace', s: 'Mace, a staple of the trade, came from the same tree.', p: 1, q: [4] },
    { w: 'tsunami', s: 'A tsunami destroyed the fort.', p: 2, q: [13] },
  ];
  const all = C.vocabDeFromBook(items, SETS, { wrongQs: [4, 13] });
  assert.deepStrictEqual(all.map(x => [x.word, x.level, x.wrong]), [['cultivate', 'B2', false], ['spice', 'C1', false], ['tsunami', 'C1', true], ['staple', 'C1', true]]);
  assert.strictEqual(all.find(x => x.word === 'staple').ctx, 'Mace, a staple of the trade, came from the same tree.');
  const p1 = C.vocabDeFromBook(items, SETS, { parts: [1], wrongQs: [2] });
  assert.ok(!p1.some(x => x.word === 'tsunami'), 'làm riêng Passage 1 thì không lấy từ Passage 2');
  assert.strictEqual(p1.find(x => x.word === 'cultivate').wrong, true);
  assert.deepStrictEqual(C.vocabDeFromBook(null, SETS), []);
});

t('Ghép vào sổ: từ mới vào album "Từ trong đề" chờ học, từ chờ học đã có thì gắn cờ học trước, từ đã học thì bỏ qua', () => {
  const vocab = [
    { id: 'harsh', word: 'harsh', status: 'new', album: 'Từ B2 · Thời tiết' },
    { id: 'obtain', word: 'obtain', status: 'learning', box: 3 },
    { id: 'cultivate', word: 'cultivate-x', status: 'new' },
    { id: 'it-x', word: 'spice', kind: 'tech', status: 'new' },
  ];
  const words = C.vocabDeScan([{ s: 'They cultivated spices in harsh land and obtained gold.', wrong: true }], SETS);
  const album = C.vocabDeAlbum('Cambridge 15 Test 1', 'reading');
  assert.strictEqual(album, 'Từ trong đề · Cambridge 15 Test 1 Reading');
  assert.strictEqual(C.vocabDeAlbum('Cambridge 15 Test 1 Listening', 'listening'), 'Từ trong đề · Cambridge 15 Test 1 Listening');
  const r = C.vocabDeMerge(vocab, words, { album, source: 'ielts-de', skill: 'reading', ref: 'ie1', today: '2026-12-20', t: 5 });
  assert.deepStrictEqual(r.added.map(e => e.word), ['cultivate', 'spice'], 'mục IT trùng chữ không chặn từ thường');
  const cu = r.added[0];
  assert.strictEqual(cu.status, 'new');
  assert.strictEqual(cu.album, album);
  assert.strictEqual(cu.cefr, 'B2');
  assert.strictEqual(cu.context, 'They cultivated spices in harsh land and obtained gold.');
  assert.deepStrictEqual(cu.de, { skill: 'reading', ref: 'ie1', wrong: true, t: 5, i: 0 });
  assert.notStrictEqual(cu.id, 'cultivate', 'trùng mã với mục khác thì đổi mã');
  assert.strictEqual(new Set(r.vocab.map(w => w.id)).size, r.vocab.length);
  assert.strictEqual(r.tagged, 1);
  const h = r.vocab.find(w => w.id === 'harsh');
  assert.strictEqual(h.album, 'Từ B2 · Thời tiết', 'giữ album cũ');
  assert.ok(h.de && h.context);
  assert.strictEqual(r.skipped, 1, '"obtain" đã học');
  assert.strictEqual(vocab.length, 4, 'không sửa mảng gốc');
  // Ghép lần nữa: không thêm trùng
  const r2 = C.vocabDeMerge(r.vocab, words, { album, t: 6 });
  assert.strictEqual(r2.added.length, 0);
  assert.strictEqual(r2.tagged, 0);
});

t('Bài học từ mới mỗi ngày: từ trong đề đi trước (tối đa 70%), câu sai trước, đề mới trước; lộ trình hết từ thì lấy thêm', () => {
  const sets = C.vocabPathSets({ nawl: ['apple', 'river', 'stone', 'cloud', 'grass'], cefr: {} });   // tầng 2, không cần Hỏi nhanh
  const base = ['apple', 'river', 'stone', 'cloud', 'grass'].map(w => ({ id: w, word: w, status: 'new' }));
  const de = (w, t, wrong, i) => ({ id: 'd-' + w, word: w, status: 'new', album: 'Từ trong đề · X', de: { t, wrong, i } });
  const vocab = base.concat([de('vessel', 1, false, 0), de('cargo', 1, true, 1), de('tariff', 2, false, 0), de('quota', 2, false, 1)]);
  const ctx = { sets, week: {} };
  const pick = C.vocabPathPick(vocab, ctx, 5, []);
  assert.deepStrictEqual(pick.map(w => w.word), ['cargo', 'tariff', 'quota', 'vessel', 'apple'], '70% của 5 là 4 từ trong đề');
  const pick10 = C.vocabPathPick(vocab, ctx, 10, []);
  assert.deepStrictEqual(pick10.map(w => w.word), ['cargo', 'tariff', 'quota', 'vessel', 'apple', 'river', 'stone', 'cloud', 'grass']);
  // Lộ trình chỉ còn một từ: 70% của 6 là 4 từ trong đề, một từ lộ trình, chỗ còn lại lấy nốt từ trong đề
  const few = [base[0]].concat(['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((w, i) => de(w, 1, false, i)));
  assert.deepStrictEqual(C.vocabPathPick(few, ctx, 6, []).map(w => w.word), ['a1', 'a2', 'a3', 'a4', 'apple', 'a5'], 'lộ trình hết từ thì lấy thêm từ trong đề');
  assert.deepStrictEqual(C.vocabPathPick(base, ctx, 3, []).map(w => w.word), ['apple', 'river', 'stone'], 'không có từ trong đề thì như cũ');
  assert.deepStrictEqual(C.vocabDeOrder([de('a', 1, false, 1), de('b', 1, false, 0), de('c', 3, false, 0), de('d', 1, true, 5)]).map(w => w.word), ['d', 'c', 'b', 'a']);
});

t('Prompt AI đọc từ trong đề sách: mỗi lượt một Passage/Part, chỉ đọc file đã cho, kiểm kết quả, bỏ chữ hỏng và chữ trùng', () => {
  const task = P.ielts_book_words || (P.TASKS && P.TASKS.ielts_book_words);
  assert.ok(task, 'có prompt ielts_book_words');
  assert.strictEqual(task.tier, 'fast', 'đo 20/12: cả đề một lượt quá 3 phút, một passage Hydrogen Medium khoảng 55 giây');
  assert.strictEqual(task.serverOnly, true);
  const pr = task.prompt({ file: 'sach-0123456789ab.pdf', skill: 'reading', testNum: 1, page: 3, name: 'Cambridge 15 Test 1', part: 2 });
  assert.ok(pr.includes('"sach-0123456789ab.pdf"') && pr.includes('Reading Passage 2 of Test 1') && pr.includes('page 3') && pr.includes('"part": 2'), pr.slice(0, 400));
  const pl = task.prompt({ file: 'sach-0123456789ab.pdf', skill: 'listening', testNum: 2, part: 4 });
  assert.ok(pl.includes('Part 4 of the Listening test, Test 2') && pl.includes('near the end of the book'));
  assert.ok(task.prompt({ file: 'sach-0123456789ab.pdf', skill: 'reading', part: 9 }).includes('Reading Passage 3'), 'Reading chỉ có 3 passage');
  const items = [{ w: 'Cultivate', s: 'It   was cultivated.', p: 3, q: [2, 99] }, { w: 'cultivate', s: 'x', q: [] }, { w: '<b>', s: 'x' }, { w: 'spice', s: 'y', q: 'x' },
    { w: 'harsh', s: 'z' }, { w: 'vessel', s: 'v' }, { w: 'carry out', s: 'c', q: [40] }];
  const out = task.validate({ found: true, test: 1, items }, { skill: 'reading', part: 2 });
  assert.deepStrictEqual(out.items.map(x => x.w), ['cultivate', 'spice', 'harsh', 'vessel', 'carry out']);
  assert.deepStrictEqual(out.items[0], { w: 'cultivate', s: 'It was cultivated.', p: 2, q: [2] }, 'phần lấy theo lượt gọi, không theo AI ghi');
  assert.strictEqual(out.part, 2);
  assert.throws(() => task.validate({ found: false }, { skill: 'listening', part: 1 }), /transcript/);
  assert.throws(() => task.validate({ found: true, items: items.slice(0, 2) }, { skill: 'reading', part: 1 }), /quá ít/);
});

console.log(process.exitCode ? '' : '✓ ' + pass + ' test từ trong đề đều qua');
