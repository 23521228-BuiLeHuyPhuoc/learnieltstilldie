// node tests/book-units.test.js — 19/12: sách trong Tủ sách gắn theo unit, album từ từ chỉ mục cuối sách.
// Chỉ mục trong test là bịa theo đúng kiểu dàn trang, không chép nội dung sách.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const BU = require('../server/book-units.js');
const WL = require('../server/wordlists.js');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const ROOT = path.join(__dirname, '..');
const words = (map, u) => (map.get(u) || []).map(x => x.word);
const book = key => BU.BOOKS.find(b => b.key === key);
const ids = file => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')); return (Array.isArray(j) ? j : j.topics && file.includes('wordlists') ? j.topics : Object.values(j).find(v => Array.isArray(v) && v[0] && v[0].id && v[0].title)).map(x => x.id); };

t('bảng unit: mọi chỗ học (sid) đều có thật trong web, số trang tăng dần', () => {
  const ok = new Set(['v-pv'].concat(
    JSON.parse(fs.readFileSync(path.join(ROOT, 'data/grammar/topics.json'), 'utf8')).topics.map(x => 'g-' + x.id),
    ids('data/wordlists/ielts-topics.json').map(x => 'v-' + x), ids('data/ielts/lessons.json'), ids('data/ielts/lr-strategies.json'),
    JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ielts/bai-hoc/muc-luc.json'), 'utf8')).lessons.map(x => 'bh-' + x.id),
    JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ielts/pron-drills.json'), 'utf8')).groups.map(x => 'p-' + x.id)));
  const keys = new Set();
  BU.BOOKS.forEach(def => {
    assert.ok(/^[a-zA-Z]+$/.test(def.key) && !keys.has(def.key), 'mã sách ' + def.key); keys.add(def.key);
    if (def.pages) assert.strictEqual(def.pages.length, def.titles.length, def.key + ': số trang và số unit lệch');
    let prev = 0;
    def.titles.forEach((title, i) => {
      assert.ok(String(title).trim(), def.key + ' unit ' + (i + 1) + ' thiếu tên');
      const p = BU.unitPage(def, i + 1);
      assert.ok(p > prev, def.key + ' unit ' + (i + 1) + ': trang ' + p + ' không lớn hơn unit trước'); prev = p;
    });
    Object.keys(def.map).forEach(n => {
      assert.ok(Number(n) >= 1 && Number(n) <= def.titles.length, def.key + ': không có unit ' + n);
      def.map[n].forEach(s => assert.ok(ok.has(s), def.key + ' unit ' + n + ': không có chỗ học ' + s));
    });
  });
});

t('bookUnitsFor: chỉ lấy sách có trên máy, bỏ chương mẫu, gắn album đã dựng', () => {
  const idi = book('idi');
  const name = BU.unitAlbumName(idi, 17);
  const r = BU.bookUnitsFor([{ name: 'Sach', pdfs: [
    { rel: 'Sach/Chuong mau/English Idioms in Use Advanced - sample.pdf' }, { rel: 'Sach/Tu vung/English Idioms in Use Advanced - 2nd edition.pdf' }, { rel: 'Sach/khac.pdf' }] }], new Set([name]));
  assert.deepStrictEqual(r.map(b => b.key), ['idi']);
  assert.strictEqual(r[0].pdf, 'Sach/Tu vung/English Idioms in Use Advanced - 2nd edition.pdf');
  assert.strictEqual(r[0].units.length, 60);
  const u = r[0].units[16];
  assert.deepStrictEqual([u.n, u.page, u.sids, u.album], [17, BU.unitPage(idi, 17), ['v-animals'], name]);
  assert.strictEqual(r[0].units[0].album, '', 'unit chưa có album thì để trống');
  assert.deepStrictEqual(BU.bookUnitsFor([], null), []);
  const pv = BU.bookUnitsFor([{ pdfs: [{ rel: 'a/English Phrasal Verbs in Use Advanced.pdf' }] }], null)[0];
  assert.ok(pv.units.every(x => x.sids[0] === 'v-pv'), 'cả cuốn phrasal verb vào tầng phrasal verb');
});

t('indexForm: một dạng học không có "/" hay ngoặc, dạng đầy đủ giữ ở pattern', () => {
  const f = BU.indexForm;
  assert.deepStrictEqual(f('paint / draw a picture'), { word: 'paint a picture', pattern: 'paint/draw a picture' });
  assert.deepStrictEqual(f('offer sb / sth a chair'), { word: 'offer someone a chair', pattern: 'offer sb/sth a chair' });
  assert.deepStrictEqual(f('put somebody/something on hold'), { word: 'put someone on hold', pattern: 'put sb/sth on hold' });
  assert.deepStrictEqual(f('climb (slowly) up'), { word: 'climb up', pattern: 'climb (slowly) up' });
  assert.deepStrictEqual(f('end of (tale)!'), { word: 'end of tale!', pattern: 'end of (tale)!' });
  assert.deepStrictEqual(f('garden (v.)'), { word: 'garden', pattern: '' });
  assert.deepStrictEqual(f('Every cup has a handle.'), { word: 'Every cup has a handle', pattern: '' });
});

t('chỉ mục có phiên âm: bỏ phiên âm (kể cả xuống dòng), số trang in, tên sách; một mục nhiều unit', () => {
  const m = BU.parseBookIndex('evu', ['English Vocabulary in Use Advanced\n277\nIndex\nThe numbers in the Index are Unit numbers, not page numbers.\nkettle  /ketl/  3, 5\nwooden spoon  /wudn \nspun/  3\ncup/mug holder 5\n-less  /ləs/  5\n', 'tea towel\n5\n278\n']);
  assert.deepStrictEqual(words(m, 3), ['kettle', 'wooden spoon']);
  assert.deepStrictEqual(words(m, 5), ['kettle', 'cup holder', 'tea towel'], 'phụ tố đứng một mình bị bỏ, số unit xuống dòng vẫn nhận');
  assert.strictEqual(m.get(5)[1].pattern, 'cup/mug holder');
});

t('chỉ mục idiom: số trang in ở chân trang không dính vào mục kế, dạng trùng chỉ khác khoảng trắng thì gộp', () => {
  const m = BU.parseBookIndex('idi', ['Index\nbe/ take the lead 4\n163\n', 'go round the houses 4\nbe / take the lead 4\n']);
  assert.deepStrictEqual(words(m, 4), ['be the lead', 'go round the houses']);
});

t('chỉ mục collocation: "~" thay từ khóa, bỏ nhãn từ loại, mục xuống dòng', () => {
  const m = BU.parseBookIndex('coll', [['lemon noun', 'squeeze a ~ 7', '~ presenting an 8', 'lemon verb', '~ the tea 7', 'orange', 'peel an ', '~ 7', 'spread the butter on ', 'your toast 9', 'plates are three times heavier ', 'than bowls 9', 'wash the dishes ', '9'].join('\n')]);
  assert.deepStrictEqual(words(m, 7), ['squeeze a lemon', 'lemon the tea', 'peel an orange']);
  assert.deepStrictEqual(words(m, 8), ['presenting an lemon'], 'cột chữ đảo chỗ thì "~" đứng cuối');
  assert.deepStrictEqual(words(m, 9), ['spread the butter on your toast', 'plates are three times heavier than bowls', 'wash the dishes']);
});

t('mini dictionary phrasal verb: dạng học, dạng đầy đủ, nghĩa; dạng xuống dòng và khoảng trắng lệch', () => {
  const m = BU.parseBookIndex('pviu', ['Mini dictionary\nstir up sth or stir sth up\u2002 to mix something \nvery well\u2002 4\nstir up sth\u2002 to cause trouble\u2002 4\nscrub down/off sth or scrub sth \ndown/off\u2002 to clean a surface\u2002 5\nchill down sth or chill sth\u2002 down to make cold\u2002 6\nlook forward to sth/doing sth\u2002 to wait happily\u2002 6\n']);
  assert.deepStrictEqual(m.get(4).map(x => [x.word, x.defs]), [['stir up', ['to mix something very well', 'to cause trouble']]]);
  assert.deepStrictEqual(m.get(5).map(x => [x.word, x.pattern, x.defs]), [['scrub down', 'scrub down/off sth or scrub sth down/off', ['to clean a surface']]]);
  assert.deepStrictEqual(m.get(6).map(x => [x.word, x.defs[0]]), [['chill down', 'to make cold'], ['look forward to', 'to wait happily']]);
});

t('album unit: nhóm riêng, nhập vào sổ đúng loại mục, không gắn mức; phrasal verb vào tầng 5', () => {
  const user = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-sach-'));
  try {
    const map = new Map([[17, [{ word: 'stir up', pattern: 'stir up sth', defs: ['to cause trouble'] }, { word: 'chill down', defs: ['to make cold'] }, { word: 'downturn', defs: ['a fall'] }]], [18, [{ word: 'ít quá' }]]]);
    const albums = BU.buildBookAlbums(book('pviu'), map);
    assert.strictEqual(albums.length, 1, 'unit dưới 3 mục không thành album');
    fs.mkdirSync(path.join(user, 'wordlists'));
    fs.writeFileSync(path.join(user, 'wordlists', 'book-unit-albums.json'), JSON.stringify({ albums }));
    const cat = WL.loadWordlistCatalog(ROOT, user);
    const a = cat.albums.find(x => x.kind === 'book');
    assert.strictEqual(a.group, BU.BOOK_GROUP);
    assert.ok(WL.WORDLIST_GROUPS.includes(BU.BOOK_GROUP));
    assert.strictEqual(WL.classifyAlbumGroup(BU.unitAlbumName(book('idi'), 17), ''), BU.BOOK_GROUP, 'tên sách có chữ Idioms vẫn vào nhóm sách');
    assert.strictEqual(a.level, undefined);
    const r = WL.importWordsIntoVocab([{ id: 'x', word: 'chill down', status: 'known' }], WL.albumImportItems(a), { album: a.album, source: a.source, today: '2026-12-19' });
    assert.deepStrictEqual([r.added, r.skipped], [2, 1], 'từ đã có trong sổ thì bỏ qua');
    const pv = r.addedEntries[0];
    assert.deepStrictEqual([pv.word, pv.kind, pv.pos, pv.pattern, pv.senses[0].def], ['stir up', 'pv', 'phrasal verb', 'stir up sth', 'to cause trouble']);
    assert.strictEqual(C.vocabTierOf(pv, C.vocabPathSets({})), 5);
    assert.strictEqual(r.addedEntries[1].kind, undefined, 'từ đơn vào sổ như từ thường');
    const path0 = WL.pathWordSets ? WL.pathWordSets(cat) : null;
    if (path0) assert.ok(!path0.pv.includes('stir up'), 'album sách không tự vào lộ trình');
  } finally { fs.rmSync(user, { recursive: true, force: true }); }
});

const UNITS = [{ key: 'gfi', book: 'Sách ngữ pháp', short: 'Ngữ pháp', pdf: 'Sach/gfi.pdf', units: [
  { n: 1, title: 'Một', page: 14, sids: ['g-a', 'w1-line'], album: '' }, { n: 2, title: 'Hai', page: 21, sids: ['g-a'], album: 'Sách · x' }, { n: 3, title: 'Ba', page: 31, sids: [], album: '' }] }];

t('ieltsUnitGuide: unit của một chỗ học, kèm mã unit và album', () => {
  const g = C.ieltsUnitGuide(UNITS, 'g-a');
  assert.deepStrictEqual(g.map(x => [x.unitId, x.page, x.album, x.title]), [['gfi:1', 14, '', 'Unit 1: Một'], ['gfi:2', 21, 'Sách · x', 'Unit 2: Hai']]);
  assert.deepStrictEqual(C.ieltsUnitGuide(undefined, 'g-a'), [], 'server bản cũ không gửi bookUnits');
});

t('ieltsUnitRecord: vào hộp theo mức, bấm lại trong ngày là sửa chứ không lên hộp hai lần', () => {
  let ie = C.ieltsUnitRecord({}, 'gfi:1', 5, '2026-12-20');
  assert.strictEqual(ie.units['gfi:1'].box, 3);
  ie = C.ieltsUnitRecord(ie, 'gfi:1', 1, '2026-12-20');
  assert.deepStrictEqual([ie.units['gfi:1'].box, ie.units['gfi:1'].n], [1, 1]);
  const due = ie.units['gfi:1'].due;
  ie = C.ieltsUnitRecord(ie, 'gfi:1', 5, due);
  ie = C.ieltsUnitRecord(ie, 'gfi:1', 5, due);
  assert.deepStrictEqual([ie.units['gfi:1'].box, ie.units['gfi:1'].n, ie.units['gfi:1'].prev.prev], [2, 2, undefined]);
  assert.deepStrictEqual(C.ieltsUnitRecord(ie, 'sai mã', 5, due).units, ie.units);
  assert.deepStrictEqual(C.ieltsUnitRecord(ie, 'gfi:1', NaN, due).units, ie.units);
});

t('ieltsUnitReviewList, ieltsUnitStats: unit đến hạn hoặc còn yếu, không nhắc trong ngày vừa làm, bỏ sách không còn trên máy', () => {
  let ie = C.ieltsUnitRecord({}, 'gfi:1', 1, '2026-12-20');
  ie = C.ieltsUnitRecord(ie, 'gfi:2', 5, '2026-12-20');
  ie = C.ieltsUnitRecord(ie, 'mat:4', 1, '2026-12-20');
  assert.deepStrictEqual(C.ieltsUnitReviewList(ie, UNITS, '2026-12-20'), []);
  const r = C.ieltsUnitReviewList(ie, UNITS, '2026-12-21');
  assert.deepStrictEqual(r.map(x => [x.id, x.href]), [['gfi:1', '#/ielts/sach?f=Sach%2Fgfi.pdf&u=1']]);
  assert.deepStrictEqual(C.ieltsUnitReviewList(ie, UNITS, '2027-03-01').map(x => x.id).sort(), ['gfi:1', 'gfi:2']);
  assert.deepStrictEqual(C.ieltsUnitStats(ie, UNITS[0]), { total: 3, done: 2, next: 3 });
});

console.log(pass + ' test đạt');
