// node tests/cambridge.test.js — kiểm tra thư viện đề Cambridge cục bộ và Range streaming (đợt B)
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../js/core.js');
const Cambridge = require('../server/cambridge.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('parseRangeHeader: các kiểu dải hợp lệ, không hợp lệ và khi không có Range', () => {
  assert.strictEqual(Cambridge.parseRangeHeader(undefined, 1000), null);
  assert.strictEqual(Cambridge.parseRangeHeader('items=0-5', 1000), null);
  assert.deepStrictEqual(Cambridge.parseRangeHeader('bytes=0-99', 1000), { start: 0, end: 99 });
  assert.deepStrictEqual(Cambridge.parseRangeHeader('bytes=500-', 1000), { start: 500, end: 999 });
  assert.deepStrictEqual(Cambridge.parseRangeHeader('bytes=-200', 1000), { start: 800, end: 999 });
  assert.deepStrictEqual(Cambridge.parseRangeHeader('bytes=-5000', 1000), { start: 0, end: 999 });
  assert.deepStrictEqual(Cambridge.parseRangeHeader('bytes=0-5000', 1000), { start: 0, end: 999 });
  assert.strictEqual(Cambridge.parseRangeHeader('bytes=1000-1200', 1000).invalid, true);
  assert.strictEqual(Cambridge.parseRangeHeader('bytes=500-200', 1000).invalid, true);
  assert.strictEqual(Cambridge.parseRangeHeader('bytes=-0', 1000).invalid, true);
  assert.strictEqual(Cambridge.parseRangeHeader('bytes=0-10', 0).invalid, true);
});

t('safeResolveFile: đọc đúng PDF/audio, chặn .., đường dẫn tuyệt đối, đuôi lạ và file ngoài thư mục', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-'));
  try {
    const book = path.join(tmp, 'Cambridge 19');
    fs.mkdirSync(book, { recursive: true });
    fs.writeFileSync(path.join(book, 'book.pdf'), Buffer.from('%PDF-1.4\n'));
    fs.writeFileSync(path.join(book, 'Test 1 Part 1.mp3'), Buffer.from('ID3test'));
    fs.writeFileSync(path.join(book, 'secret.txt'), 'nope');
    fs.writeFileSync(path.join(tmp, 'outside.pdf'), Buffer.from('%PDF'));

    const okPdf = Cambridge.safeResolveFile(book, 'book.pdf');
    assert.strictEqual(okPdf.ok, true);
    assert.strictEqual(okPdf.mime, 'application/pdf');
    assert.strictEqual(okPdf.size, 9);

    const okMp3 = Cambridge.safeResolveFile(tmp, 'Cambridge 19/Test 1 Part 1.mp3');
    assert.strictEqual(okMp3.ok, true);
    assert.strictEqual(okMp3.mime, 'audio/mpeg');

    assert.strictEqual(Cambridge.safeResolveFile(book, '../outside.pdf').ok, false);
    assert.strictEqual(Cambridge.safeResolveFile(book, '../outside.pdf').status, 400);
    assert.strictEqual(Cambridge.safeResolveFile(tmp, 'C:\\Windows\\win.ini').ok, false);
    assert.strictEqual(Cambridge.safeResolveFile(tmp, '/etc/passwd').ok, false);
    assert.strictEqual(Cambridge.safeResolveFile(tmp, 'Cambridge 19/secret.txt').ok, false);
    assert.strictEqual(Cambridge.safeResolveFile(tmp, 'Cambridge 19/secret.txt').status, 403);
    assert.strictEqual(Cambridge.safeResolveFile(tmp, 'Cambridge 19/missing.pdf').status, 404);
    assert.strictEqual(Cambridge.safeResolveFile(path.join(tmp, 'khong-ton-tai'), 'a.pdf').status, 404);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('scanLibrary: liên kết trỏ ra ngoài thư mục sách bị bỏ, trỏ vào trong thì vẫn đọc', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-link-'));
  try {
    const root = path.join(tmp, 'sach'), ngoai = path.join(tmp, 'ngoai');
    fs.mkdirSync(path.join(root, 'Cambridge 11'), { recursive: true });
    fs.mkdirSync(ngoai);
    fs.writeFileSync(path.join(root, 'Cambridge 11', 'de.pdf'), 'a');
    fs.writeFileSync(path.join(ngoai, 'rieng-tu.pdf'), 'bb');
    fs.symlinkSync(ngoai, path.join(root, 'Lien ket ngoai'), 'junction');
    fs.symlinkSync(path.join(root, 'Cambridge 11'), path.join(root, 'Lien ket trong'), 'junction');
    const names = Cambridge.scanLibrary(root).books.map(b => b.name + ':' + b.pdfs.map(p => p.name).join(','));
    assert.ok(!names.some(x => /ngoai|rieng-tu/.test(x)), names.join(' | '));
    assert.ok(names.includes('Cambridge 11:de.pdf') && names.includes('Lien ket trong:de.pdf'), names.join(' | '));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

t('scanLibrary: gom sách theo thư mục con, sắp xếp tự nhiên, bỏ file đuôi lạ và thư mục ẩn', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-scan-'));
  try {
    assert.strictEqual(Cambridge.scanLibrary(path.join(tmp, 'missing')).exists, false);

    fs.mkdirSync(path.join(tmp, 'Cambridge 2'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'Cambridge 19', 'Audio'), { recursive: true });
    fs.mkdirSync(path.join(tmp, '.hidden'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'Cambridge 2', 'cam2.pdf'), '%PDF');
    fs.writeFileSync(path.join(tmp, 'Cambridge 19', 'cam19.pdf'), '%PDF');
    fs.writeFileSync(path.join(tmp, 'Cambridge 19', 'Audio', 'Test 1 Part 2.mp3'), 'a');
    fs.writeFileSync(path.join(tmp, 'Cambridge 19', 'Audio', 'Test 1 Part 1.mp3'), 'a');
    fs.writeFileSync(path.join(tmp, 'Cambridge 19', 'Audio', 'notes.txt'), 'ignore');
    fs.writeFileSync(path.join(tmp, '.hidden', 'secret.pdf'), '%PDF');
    fs.writeFileSync(path.join(tmp, 'loose.pdf'), '%PDF');

    const res = Cambridge.scanLibrary(tmp);
    assert.strictEqual(res.exists, true);
    assert.deepStrictEqual(res.books.map(b => b.name), ['Cambridge 2', 'Cambridge 19', 'Thư mục gốc']);
    const c19 = res.books[1];
    assert.strictEqual(c19.pdfs.length, 1);
    assert.deepStrictEqual(c19.audios.map(a => a.name), ['Test 1 Part 1.mp3', 'Test 1 Part 2.mp3']);
    assert.strictEqual(res.books[2].pdfs[0].rel, 'loose.pdf');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('guessTestAudio: tự đoán 4 Part theo tên Test/Part, dạng 1-1, file trọn đề và bộ 16 track', () => {
  const files1 = [
    { rel: 'Cam19/Test 1 Part 1.mp3', name: 'Test 1 Part 1.mp3' },
    { rel: 'Cam19/Test 1 Part 2.mp3', name: 'Test 1 Part 2.mp3' },
    { rel: 'Cam19/Test 1 Part 3.mp3', name: 'Test 1 Part 3.mp3' },
    { rel: 'Cam19/Test 1 Part 4.mp3', name: 'Test 1 Part 4.mp3' },
    { rel: 'Cam19/Test 2 Section 1.mp3', name: 'Test 2 Section 1.mp3' },
    { rel: 'Cam19/Test 2 Section 4.mp3', name: 'Test 2 Section 4.mp3' },
  ];
  const g1 = Cambridge.guessTestAudio(files1, 1);
  assert.deepStrictEqual(g1.parts, [
    'Cam19/Test 1 Part 1.mp3',
    'Cam19/Test 1 Part 2.mp3',
    'Cam19/Test 1 Part 3.mp3',
    'Cam19/Test 1 Part 4.mp3',
  ]);
  const g2 = Cambridge.guessTestAudio(files1, 2);
  assert.strictEqual(g2.parts[0], 'Cam19/Test 2 Section 1.mp3');
  assert.strictEqual(g2.parts[3], 'Cam19/Test 2 Section 4.mp3');

  const fullFiles = [{ rel: 'Cam18/Test 3.mp3', name: 'Test 3.mp3' }];
  const g3 = Cambridge.guessTestAudio(fullFiles, 3);
  assert.strictEqual(g3.full, 'Cam18/Test 3.mp3');
  assert.strictEqual(g3.parts[0], 'Cam18/Test 3.mp3');

  const tracks16 = Array.from({ length: 16 }, (_, i) => ({
    rel: 'Cam17/' + String(i + 1).padStart(2, '0') + '.mp3',
    name: String(i + 1).padStart(2, '0') + '.mp3',
  }));
  const g4 = Cambridge.guessTestAudio(tracks16, 2);
  assert.deepStrictEqual(g4.parts, ['Cam17/05.mp3', 'Cam17/06.mp3', 'Cam17/07.mp3', 'Cam17/08.mp3']);
});

t('scanLibrary Đợt 7: file trùng từng byte mang cùng fp, file khác nội dung cùng cỡ thì không; đọc de.json ở gốc thư mục sách', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-dup-'));
  try {
    fs.mkdirSync(path.join(tmp, 'Chinh chu', 'Cambridge'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'Chinh chu', 'IDP'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'Sach'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'Hong'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'Chinh chu', 'Cambridge', 'a.pdf'), '%PDF-1 cung noi dung');
    fs.writeFileSync(path.join(tmp, 'Chinh chu', 'IDP', 'b.pdf'), '%PDF-1 cung noi dung');
    fs.writeFileSync(path.join(tmp, 'Chinh chu', 'IDP', 'c.pdf'), '%PDF-1 khac noi dun');   // cùng cỡ, khác nội dung
    fs.writeFileSync(path.join(tmp, 'Sach', 'og.pdf'), '%PDF');
    fs.writeFileSync(path.join(tmp, 'Sach', 'de.json'), JSON.stringify({ tests: [{ skill: 'reading', name: 'Official Guide Test 1', pdf: 'Sach/og.pdf' }] }));
    fs.writeFileSync(path.join(tmp, 'Hong', 'de.json'), '{ hỏng');
    const res = Cambridge.scanLibrary(tmp);
    const files = {};
    res.books.forEach(b => b.pdfs.forEach(f => { files[f.name] = f; }));
    assert.ok(files['a.pdf'].fp && files['a.pdf'].fp === files['b.pdf'].fp);
    assert.ok(!files['c.pdf'].fp);
    const sach = res.books.find(b => b.name === 'Sach');
    assert.strictEqual(sach.manifest.tests[0].name, 'Official Guide Test 1');
    assert.ok(!sach.pdfs.some(f => f.name === 'de.json'));
    assert.ok(/Hong\/de\.json/.test(res.books.find(b => b.name === 'Hong').manifestError));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('manifestReads: đọc đáp án và dạng câu khai trong de.json, sửa file thì đọc lại, file hỏng thì bỏ qua', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-key-'));
  try {
    assert.deepStrictEqual(Cambridge.manifestReads(path.join(tmp, 'khong-co')), { key: {}, types: {}, ws: {}, figs: { w1: {} } });
    fs.mkdirSync(path.join(tmp, 'Sach'));
    fs.mkdirSync(path.join(tmp, 'Hong'));
    fs.writeFileSync(path.join(tmp, 'Hong', 'de.json'), '{ hỏng');
    const f = path.join(tmp, 'Sach', 'de.json');
    fs.writeFileSync(f, JSON.stringify({ tests: [{ skill: 'reading', name: 'Bộ Đề Test 1', key: ['A', 'B'], types: [[1, 2, 'mcq']] }] }));
    const id = Core.ieltsCanonTest('reading', 'Bộ Đề Test 1');
    assert.strictEqual(Cambridge.manifestReads(tmp).key[id].key[2], 'B');
    assert.strictEqual(Cambridge.manifestReads(tmp).types[id].types[1], 'mcq');
    fs.writeFileSync(f, JSON.stringify({ tests: [{ skill: 'reading', name: 'Bộ Đề Test 1', key: ['A', 'CC'] }] }));
    assert.strictEqual(Cambridge.manifestReads(tmp).key[id].key[2], 'CC');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('23/12: một thư mục khai đề ở nhiều file de-*.json: gộp đủ đề, tên sách và nguồn chỉ áp cho file của nó, file hỏng không kéo theo file khác', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-nhieu-'));
  try {
    const d = path.join(tmp, 'Vol');
    fs.mkdirSync(d);
    ['a.pdf', 'b.pdf', '1.mp3'].forEach(f => fs.writeFileSync(path.join(d, f), f));
    const put = (f, o) => fs.writeFileSync(path.join(d, f), typeof o === 'string' ? o : JSON.stringify(o));
    put('de-nghe.json', { book: 'Bộ Vol Nghe', src: 'cong-dong', tests: [{ skill: 'listening', name: 'Vol 1 Test 1', pdf: 'Vol/a.pdf', audio: ['Vol/1.mp3'], key: ['A'], types: [[1, 1, 'mcq']] }] });
    put('de-doc.json', { book: 'Bộ Vol Đọc', tests: [{ skill: 'reading', name: 'Vol 1 Test 1', pdf: 'Vol/b.pdf', key: ['B'] }, { skill: 'reading', name: 'Vol 1 Test 2', pdf: 'Vol/thieu.pdf' }] });
    put('de-hong.json', '{ hỏng');
    put('ghi-de.json', { tests: [{ skill: 'reading', name: 'không phải file khai đề', pdf: 'Vol/a.pdf' }] });
    const b = Cambridge.scanLibrary(tmp).books[0];
    assert.strictEqual(b._mans, undefined);
    assert.ok(/Vol\/de-hong\.json/.test(b.manifestError));
    const m = Core.ieltsManifestTests([b]);
    assert.deepStrictEqual(m.tests.map(x => [x.skill, x.name, x.book, !!x.cong]), [['reading', 'Vol 1 Test 1', 'Bộ Vol Đọc', false], ['listening', 'Vol 1 Test 1', 'Bộ Vol Nghe', true]]);
    assert.ok(m.errors.some(e => /Vol\/de-doc\.json, đề thứ 2: không thấy file/.test(e)), m.errors.join('\n'));
    const r = Cambridge.manifestReads(tmp);
    assert.strictEqual(r.key[Core.ieltsCanonTest('listening', 'Vol 1 Test 1')].key[1], 'A');
    assert.strictEqual(r.key[Core.ieltsCanonTest('reading', 'Vol 1 Test 1')].key[1], 'B');
    put('de-doc.json', { tests: [{ skill: 'reading', name: 'Vol 1 Test 1', pdf: 'Vol/b.pdf', key: ['CC'] }] });
    assert.strictEqual(Cambridge.manifestReads(tmp).key[Core.ieltsCanonTest('reading', 'Vol 1 Test 1')].key[1], 'CC');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('scanLibrary: file lớn cùng cỡ chỉ khác nhau ở giữa thì không coi là trùng', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-lon-'));
  try {
    fs.mkdirSync(path.join(tmp, 'Sach'));
    const buf = Buffer.alloc(3 * 1048576, 7);
    fs.writeFileSync(path.join(tmp, 'Sach', 'a.mp3'), buf);
    fs.writeFileSync(path.join(tmp, 'Sach', 'b.mp3'), buf);
    buf[Math.floor(buf.length / 2)] = 9;
    fs.writeFileSync(path.join(tmp, 'Sach', 'c.mp3'), buf);
    const au = Object.fromEntries(Cambridge.scanLibrary(tmp).books[0].audios.map(f => [f.name, f.fp]));
    assert.ok(au['a.mp3'] && au['a.mp3'] === au['b.mp3']);
    assert.strictEqual(au['c.mp3'], undefined);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// Quét ở luồng riêng: cùng kết quả với bản đồng bộ, hai nơi hỏi cùng lúc thì chung một lượt, thư mục không có vẫn trả lời được
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-cam-luong-'));
  try {
    fs.mkdirSync(path.join(tmp, 'Sach'));
    fs.writeFileSync(path.join(tmp, 'Sach', 'a.pdf'), '%PDF-1 cung noi dung');
    fs.writeFileSync(path.join(tmp, 'Sach', 'b.pdf'), '%PDF-1 cung noi dung');
    fs.writeFileSync(path.join(tmp, 'Sach', 'de.json'), JSON.stringify({ tests: [{ skill: 'reading', name: 'Sach Test 1', pdf: 'Sach/a.pdf' }] }));
    const [x, y] = await Promise.all([Cambridge.scanLibraryAsync(tmp), Cambridge.scanLibraryAsync(tmp)]);
    const none = await Cambridge.scanLibraryAsync(path.join(tmp, 'khong-co'));
    t('scanLibraryAsync: quét ở luồng riêng cho kết quả y như bản đồng bộ, hỏi trùng lúc thì chung một lượt', () => {
      assert.strictEqual(x, y);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(x)), JSON.parse(JSON.stringify(Cambridge.scanLibrary(tmp))));
      assert.ok(x.books[0].pdfs[0].fp);
      assert.strictEqual(none.exists, false);
    });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(pass + ' test Cambridge đạt');
})().catch(e => { console.error('✗ scanLibraryAsync', e); process.exitCode = 1; });
