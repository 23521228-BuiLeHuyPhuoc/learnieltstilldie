// node tests/it-vocab.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ITV = require('../server/it-vocab.js');
const WL = require('../server/wordlists.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

function sampleDoc() {
  return {
    _note: 'Bộ thử',
    source_vi: 'Trạm học soạn',
    topics: [{ id: 'ky-hieu', vi: 'Ký hiệu & dấu' }, { id: 'dsa', vi: 'DSA' }],
    items: [
      { word: 'curly brace', topic: 'ky-hieu', pos: 'noun', ipa: '/ˈkɜːrli breɪs/', meaning_vi: 'dấu ngoặc nhọn { }', example_en: 'The function body goes inside a pair of curly brace symbols.' },
      { word: 'stack', topic: 'dsa', pos: 'noun', ipa: '/stæk/', meaning_vi: 'ngăn xếp (vào sau ra trước, LIFO)', example_en: 'I used a stack to check whether the brackets are balanced.' },
      { word: 'divide', topic: 'ky-hieu', pos: 'verb', ipa: '', meaning_vi: 'chia (phép chia, dấu /)', example_en: 'If you divided by zero here, the program would crash.' },
    ],
  };
}

t('validateItVocab: bộ hợp lệ thì ok, đếm theo chủ đề', () => {
  const r = ITV.validateItVocab(sampleDoc());
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.total, 3);
  assert.deepStrictEqual(r.byTopic, { 'ky-hieu': 2, dsa: 1 });
});

t('validateItVocab: bắt câu ví dụ thiếu từ, cụm bị đổi số nhiều, nghĩa không dấu, IPA sai, trùng từ, chủ đề lạ, pos lạ', () => {
  const d = sampleDoc();
  d.items[0].example_en = 'Put the body inside curly braces.'; // cụm nhiều chữ phải giữ nguyên
  d.items[1].meaning_vi = 'ngan xep';
  d.items[1].ipa = 'stæk';
  d.items[2].pos = 'verbal';
  d.items.push({ word: 'Stack', topic: 'dsa', pos: 'noun', ipa: '', meaning_vi: 'ngăn xếp', example_en: 'Push it onto the stack first.' });
  d.items.push({ word: 'queue', topic: 'khong-co', pos: 'noun', ipa: '', meaning_vi: 'hàng đợi', example_en: 'A queue is first in, first out.' });
  d.items.push({ word: 'heap', topic: 'dsa', pos: 'noun', ipa: '', meaning_vi: 'vùng nhớ heap', example_en: 'Objects created with new live there.' });
  const r = ITV.validateItVocab(d);
  assert.strictEqual(r.ok, false);
  const has = re => assert.ok(r.errors.some(e => re.test(e)), 'thiếu lỗi ' + re + ' trong ' + JSON.stringify(r.errors));
  has(/curly brace: example_en không chứa đúng/);
  has(/stack: meaning_vi phải là tiếng Việt có dấu/);
  has(/stack: ipa phải dạng/);
  has(/divide: pos phải là/);
  has(/Stack: trùng từ/);
  has(/queue: topic "khong-co"/);
  has(/heap: example_en không chứa đúng "heap"/);
});

t('exampleHasWord: từ đơn ≥ 4 chữ được thêm đuôi, cụm phải nguyên, từ ngắn phải khớp đúng', () => {
  assert.ok(ITV.exampleHasWord('We divided the array into halves.', 'divide'));
  assert.ok(ITV.exampleHasWord('Two threads accessed it.', 'thread'));
  assert.ok(!ITV.exampleHasWord('Use curly braces here.', 'curly brace'));
  assert.ok(ITV.exampleHasWord('A TCP connection is reliable.', 'TCP'));
  assert.ok(!ITV.exampleHasWord('Two maps are merged.', 'map'));
});

t('buildItAlbums: một album mỗi chủ đề theo thứ tự file, kind tech, nhóm Phỏng vấn IT, info đủ trường', () => {
  const albums = ITV.buildItAlbums(sampleDoc());
  assert.strictEqual(albums.length, 2);
  assert.strictEqual(albums[0].album, 'Phỏng vấn IT · Ký hiệu & dấu');
  assert.deepStrictEqual(albums[0].words, ['curly brace', 'divide']);
  assert.strictEqual(albums[1].album, 'Phỏng vấn IT · DSA');
  albums.forEach(a => {
    assert.strictEqual(a.kind, 'tech');
    assert.strictEqual(a.group, ITV.IT_GROUP);
    assert.strictEqual(a.source, ITV.IT_SOURCE);
    assert.strictEqual(a.parts, 1);
  });
  assert.deepStrictEqual(albums[1].info.stack, { pos: 'noun', ipa: '/stæk/', meaning_vi: 'ngăn xếp (vào sau ra trước, LIFO)', example_en: 'I used a stack to check whether the brackets are balanced.' });
});

t('buildItAlbums: chủ đề quá maxSize thì chia đều thành nhiều phần, tên có "phần i/n", bỏ từ trùng', () => {
  const d = { topics: [{ id: 'dsa', vi: 'DSA' }], items: [] };
  for (let i = 0; i < 25; i++) d.items.push({ word: 'term ' + i, topic: 'dsa', pos: 'noun', ipa: '', meaning_vi: 'thuật ngữ', example_en: 'This is term ' + i + '.' });
  d.items.push({ word: 'Term 3', topic: 'dsa', pos: 'noun', ipa: '', meaning_vi: 'trùng', example_en: 'Dup.' });
  const albums = ITV.buildItAlbums(d, { maxSize: 10 });
  assert.strictEqual(albums.length, 3);
  assert.deepStrictEqual(albums.map(a => a.album), ['Phỏng vấn IT · DSA · phần 1/3', 'Phỏng vấn IT · DSA · phần 2/3', 'Phỏng vấn IT · DSA · phần 3/3']);
  assert.deepStrictEqual(albums.map(a => a.words.length), [8, 9, 8]);
  assert.strictEqual(albums.reduce((s, a) => s + a.words.length, 0), 25);
  assert.deepStrictEqual(ITV.buildItAlbums({ topics: [], items: [] }), []);
});

t('classifyAlbumGroup: album "Phỏng vấn IT · …" vào nhóm Phỏng vấn IT; nhóm đứng sau Đề tài B1–C2', () => {
  assert.strictEqual(WL.classifyAlbumGroup('Phỏng vấn IT · Con trỏ & bộ nhớ', ITV.IT_SOURCE), ITV.IT_GROUP);
  assert.strictEqual(WL.WORDLIST_GROUPS[1], ITV.IT_GROUP);
});

t('albumImportItems + importWordsIntoVocab: mục IT mang nghĩa, IPA, ví dụ, context; chống trùng tách riêng từ IT và từ thường', () => {
  const [kyHieu, dsa] = WL.normalizeAlbums(ITV.buildItAlbums(sampleDoc()));
  const items = WL.albumImportItems(dsa);
  assert.deepStrictEqual(items[0], {
    word: 'stack', kind: 'tech', pos: 'noun', ipa: '/stæk/', meaning: 'ngăn xếp (vào sau ra trước, LIFO)',
    examples: [{ en: 'I used a stack to check whether the brackets are balanced.', vi: '' }],
    context: 'I used a stack to check whether the brackets are balanced.',
  });
  // Sổ đã có "stack" nghĩa đời thường: từ IT vẫn nhập được thành mục riêng, không đè mục cũ.
  const vocab = [{ id: 'stack_noun', word: 'stack', meaning: 'chồng, đống', status: 'learning', box: 3, album: 'Cốt lõi' }];
  const r = WL.importWordsIntoVocab(vocab, items, { album: dsa.album, source: dsa.source, today: '2026-12-04' });
  assert.strictEqual(r.added, 1);
  const e = r.addedEntries[0];
  assert.strictEqual(e.kind, 'tech');
  assert.strictEqual(e.meaning, 'ngăn xếp (vào sau ra trước, LIFO)');
  assert.strictEqual(e.ipa, '/stæk/');
  assert.strictEqual(e.status, 'new');
  assert.strictEqual(e.album, 'Phỏng vấn IT · DSA');
  assert.strictEqual(e.examples.length, 1);
  assert.ok(e.context.includes('stack'));
  assert.notStrictEqual(e.id, 'stack_noun', 'id không đụng mục cũ');
  assert.strictEqual(r.vocab[0].meaning, 'chồng, đống', 'mục cũ giữ nguyên');
  // Nhập lại album IT: bỏ qua vì đã có mục IT; nhập "stack" thường: bỏ qua vì đã có mục thường.
  assert.strictEqual(WL.importWordsIntoVocab(r.vocab, items, { album: dsa.album }).added, 0);
  assert.strictEqual(WL.importWordsIntoVocab(r.vocab, ['stack'], { album: 'Khác' }).added, 0);
  // Nhập "divide" thường khi sổ chỉ có "divide" IT: vẫn nhập được.
  const r2 = WL.importWordsIntoVocab([], WL.albumImportItems(kyHieu), { album: kyHieu.album });
  assert.strictEqual(r2.added, 2);
  assert.strictEqual(WL.importWordsIntoVocab(r2.vocab, ['divide'], { album: 'Khác' }).added, 1);
});

t('summarizeCatalog: album IT chỉ đếm mục IT trong sổ, album thường không đếm mục IT', () => {
  const albums = WL.normalizeAlbums(ITV.buildItAlbums(sampleDoc())).concat(WL.normalizeAlbums([{ album: 'Cốt lõi · phần 1', source: 'NGSL 1.2', words: ['stack', 'divide'] }]));
  const vocab = [
    { id: 'stack_noun', word: 'stack', meaning: 'chồng, đống', status: 'learning', box: 3, album: 'Cốt lõi · phần 1' },
    { id: 'divide_verb', word: 'divide', kind: 'tech', meaning: 'chia', status: 'new', box: 1, album: 'Phỏng vấn IT · Ký hiệu & dấu' },
  ];
  const sum = WL.summarizeCatalog({ albums }, vocab);
  const dsa = sum.albums.find(a => a.album === 'Phỏng vấn IT · DSA');
  const kh = sum.albums.find(a => a.album === 'Phỏng vấn IT · Ký hiệu & dấu');
  const core = sum.albums.find(a => a.album === 'Cốt lõi · phần 1');
  assert.strictEqual(dsa.inVocab, 0, '"stack" thường không tính vào album IT');
  assert.strictEqual(kh.inVocab, 1);
  assert.strictEqual(kh.ownCount, 1);
  assert.strictEqual(kh.newCount, 1);
  assert.strictEqual(core.inVocab, 1, '"divide" IT không tính vào album thường');
  assert.strictEqual(dsa.kind, 'tech');
  assert.ok(sum.groups.includes(ITV.IT_GROUP));
  assert.strictEqual(sum.itGroup, ITV.IT_GROUP);
  assert.ok(!sum.topics.some(x => x.id === 'dsa' || x.id === 'ky-hieu'), 'chủ đề IT không trộn vào bộ lọc đề tài');
});

t('buildItAlbums + summarizeCatalog: chủ đề optional thành album optional; từ "Không cần học" đếm riêng, không tính chờ học', () => {
  const doc = sampleDoc();
  doc.topics[1].optional = true;
  const albums = WL.normalizeAlbums(ITV.buildItAlbums(doc));
  assert.strictEqual(albums.find(a => a.topic === 'dsa').optional, true);
  assert.strictEqual(albums.find(a => a.topic === 'ky-hieu').optional, undefined);
  const vocab = [
    { id: 'divide_verb', word: 'divide', kind: 'tech', status: 'new', box: 1, notNeeded: true, album: 'Phỏng vấn IT · Ký hiệu & dấu' },
    { id: 'curly', word: 'curly brace', kind: 'tech', status: 'new', box: 1, album: 'Phỏng vấn IT · Ký hiệu & dấu' },
  ];
  const sum = WL.summarizeCatalog({ albums }, vocab);
  const kh = sum.albums.find(a => a.topic === 'ky-hieu');
  assert.strictEqual(kh.inVocab, 2);
  assert.strictEqual(kh.newCount, 1, 'từ Không cần học không tính chờ học');
  assert.strictEqual(kh.notNeededCount, 1);
  assert.strictEqual(sum.albums.find(a => a.topic === 'dsa').optional, true);
});

t('Dữ liệu thật data/wordlists/it-interview.json: hợp lệ, đủ chủ đề, nạp vào kho không chấm mức CEFR', () => {
  const root = path.join(__dirname, '..');
  const doc = JSON.parse(fs.readFileSync(path.join(root, ITV.IT_VOCAB_FILE), 'utf8'));
  const v = ITV.validateItVocab(doc);
  assert.strictEqual(v.ok, true, 'it-interview.json có lỗi: ' + v.errors.slice(0, 10).join('; '));
  assert.ok(v.total >= 600, 'phải có khoảng 630 từ, hiện có ' + v.total);
  ['jd-endava', 'ky-hieu', 'phep-toan', 'cpp-nen-tang', 'con-tro-bo-nho', 'oop', 'stl-template', 'da-luong-loi', 'dsa-cau-truc', 'dsa-giai-thuat', 'cong-cu', 'mang', 'vien-thong', 'du-an', 'ai-du-lieu', 'cau-hoi']
    .forEach(id => assert.ok(v.byTopic[id] > 0, 'thiếu chủ đề ' + id));
  // Thứ tự học: từ trong JD Endava trước, DSA cuối và để riêng (optional)
  assert.strictEqual(doc.topics[0].id, 'jd-endava');
  // Mạng và viễn thông là "a plus" trong JD (5/12/2026): học sau Linux/Git và các chủ đề C++
  const pos = id => doc.topics.findIndex(tp => tp.id === id);
  ['mang', 'vien-thong'].forEach(id => assert.ok(pos(id) > pos('da-luong-loi') && pos(id) > pos('cong-cu'), id + ' phải đứng sau C++'));
  assert.deepStrictEqual(doc.topics.filter(tp => tp.optional).map(tp => tp.id), ['dsa-cau-truc', 'dsa-giai-thuat']);
  assert.deepStrictEqual(doc.topics.slice(-2).map(tp => tp.id), ['dsa-cau-truc', 'dsa-giai-thuat']);
  ['CSCF', 'P-CSCF', 'I-CSCF', 'S-CSCF', 'HSS', 'INVITE', 'BYE', 'SCTP', 'shell script', 'message parsing', 'session tracing']
    .forEach(w => assert.ok(doc.items.some(x => x.word === w && x.topic === 'jd-endava'), 'thiếu từ JD ' + w));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-itv-'));
  try {
    const cat = WL.loadWordlistCatalog(root, tmp);
    const it = cat.albums.filter(a => a.kind === 'tech');
    assert.strictEqual(cat.itCount, it.length);
    assert.ok(it.length >= 15);
    assert.strictEqual(it.reduce((s, a) => s + a.words.length, 0), v.total);
    it.forEach(a => {
      assert.strictEqual(a.group, ITV.IT_GROUP);
      assert.ok(a.album.startsWith(ITV.IT_ALBUM_PREFIX));
      assert.ok(a.words.length <= 60);
      assert.strictEqual(a.mix, undefined, 'album IT không chấm mức CEFR');
      a.words.forEach(w => assert.ok(a.info[w] && a.info[w].meaning_vi && a.info[w].example_en, w));
    });
    const sum = WL.summarizeCatalog(cat, []);
    assert.ok(sum.groups.includes(ITV.IT_GROUP));
    assert.strictEqual(sum.groupCounts[ITV.IT_GROUP], it.length);
    const sumIt = sum.albums.filter(a => a.kind === 'tech');
    assert.ok(sumIt[0].album.includes('JD Endava'), 'album JD đứng đầu bộ IT');
    assert.deepStrictEqual(sumIt.filter(a => a.optional).map(a => a.topic), ['dsa-cau-truc', 'dsa-giai-thuat'], 'kho gửi cờ optional cho giao diện');

    // Nhập trọn cả nhóm Phỏng vấn IT trong một lần: đủ hết mọi chủ đề, giữ tên album từng chủ đề, không đụng từ thường
    const preVocab = [
      { id: 'stack_noun', word: 'stack', meaning: 'chồng, đống', status: 'learning', box: 3, album: 'Cốt lõi' },
    ];
    const firstOne = WL.importWordsIntoVocab(preVocab, WL.albumImportItems(it[0]), { album: it[0].album, source: it[0].source, today: '2026-12-04' });
    const bulk = WL.importGroupIntoVocab(cat, firstOne.vocab, ITV.IT_GROUP, { today: '2026-12-04' });
    assert.strictEqual(bulk.error, undefined);
    assert.strictEqual(bulk.albums.length, it.length);
    assert.strictEqual(bulk.added, v.total - it[0].words.length, 'chỉ thêm phần chủ đề chưa nhập');
    assert.strictEqual(bulk.skipped, it[0].words.length, 'bỏ qua đúng số từ IT đã nhập trước đó');
    assert.strictEqual(bulk.vocab.filter(w => w.kind === 'tech').length, v.total);
    assert.strictEqual(bulk.vocab[0].meaning, 'chồng, đống', 'từ thường cũ giữ nguyên');
    assert.ok(bulk.vocab.some(w => w.kind === 'tech' && w.album === it[it.length - 1].album), 'giữ đúng tên album của từng chủ đề');
    assert.strictEqual(WL.importGroupIntoVocab(cat, bulk.vocab, ITV.IT_GROUP, { today: '2026-12-04' }).added, 0, 'nhập lại lần 2 không thêm trùng');
    assert.ok(WL.importGroupIntoVocab(cat, [], 'Nhóm không tồn tại').error);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log(pass + ' test it-vocab đạt');
