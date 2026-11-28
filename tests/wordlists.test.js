// node tests/wordlists.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const WL = require('../server/wordlists.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('classifyAlbumGroup: phân đúng 5 nhóm chính và Khác', () => {
  assert.strictEqual(WL.classifyAlbumGroup('TOEIC (TSL) · nhóm 1', 'TSL 1.2'), 'TOEIC');
  assert.strictEqual(WL.classifyAlbumGroup('Công sở (BSL) · nhóm 3', 'BSL 1.20'), 'Công sở');
  assert.strictEqual(WL.classifyAlbumGroup('IELTS học thuật (NAWL) · nhóm 2', 'NAWL 1.2'), 'IELTS học thuật');
  assert.strictEqual(WL.classifyAlbumGroup('Cốt lõi (NGSL) · nhóm 1', 'NGSL 1.2'), 'Cốt lõi');
  assert.strictEqual(WL.classifyAlbumGroup('Mở rộng (tần suất tới hạng 15.000) · nhóm 77', 'NGSL 31K frequency list'), 'Mở rộng');
  assert.strictEqual(WL.classifyAlbumGroup('Từ tự sưu tầm', 'custom'), 'Khác');
});

t('loadWordlistCatalog: đọc file thật data/user/import/new-words.json và có fallback file mẫu', () => {
  const root = path.join(__dirname, '..');
  const realCat = WL.loadWordlistCatalog(root, path.join(root, 'data', 'user'));
  assert.strictEqual(realCat.usingSample, false);
  assert.ok(realCat.albums.length > 120, 'phải có hơn 120 album, hiện có ' + realCat.albums.length);
  const groups = new Set(realCat.albums.map(a => a.group));
  ['TOEIC', 'Công sở', 'IELTS học thuật', 'Cốt lõi', 'Mở rộng'].forEach(g => {
    assert.ok(groups.has(g), 'thiếu nhóm ' + g);
  });

  // Kiểm tra file mẫu data/samples/new-words-sample.json độc lập
  const samplePath = path.join(root, 'data', 'samples', 'new-words-sample.json');
  const sampleRaw = JSON.parse(fs.readFileSync(samplePath, 'utf8'));
  const sampleNorm = WL.normalizeAlbums(sampleRaw);
  assert.strictEqual(sampleNorm.length, 2);
  assert.ok(sampleNorm[0].words.length >= 5);
  assert.ok(sampleNorm[1].words.length >= 5);

  // Fallback sang file mẫu khi thư mục không có data/user/import/new-words.json
  const fakeRoot = path.join(root, 'data', 'samples'); // không có data/user/import/new-words.json
  assert.strictEqual(WL.loadWordlistCatalog(fakeRoot, fakeRoot).albums.length, 0);
});

t('importWordsIntoVocab: nhập status new + album, bỏ qua từ đã có và chống trùng id', () => {
  const existing = [
    { id: 'retain_verb', word: 'Retain', box: 3, due: '2026-12-01' },
    { id: 'obtain', word: 'obtain', box: 2, due: '2026-11-30', status: 'learning' },
  ];
  const r = WL.importWordsIntoVocab(existing, ['retain', 'obtain', 'invoice', 'INVOICE', 'warranty', 'e-book'], {
    album: 'TOEIC (TSL) · nhóm 1',
    source: 'TSL 1.2',
    today: '2026-11-28',
  });
  assert.strictEqual(r.added, 3);
  assert.strictEqual(r.skipped, 3); // retain, obtain, INVOICE trùng
  assert.strictEqual(r.vocab.length, 5);
  assert.strictEqual(existing.length, 2); // không mutate mảng gốc
  r.addedEntries.forEach(e => {
    assert.strictEqual(e.status, 'new');
    assert.strictEqual(e.album, 'TOEIC (TSL) · nhóm 1');
    assert.strictEqual(e.src, 'TSL 1.2');
    assert.strictEqual(e.box, 1);
    assert.strictEqual(e.due, '2026-11-28');
  });
});

t('summarizeCatalog: thống kê chính xác số từ trong sổ, chờ học, chọn học, đã học và đã biết', () => {
  const cat = {
    usingSample: true,
    albums: [
      { album: 'TOEIC · 1', group: 'TOEIC', source: 'TSL 1.2', words: ['alpha', 'beta', 'gamma', 'delta'] },
    ],
  };
  const vocab = [
    { id: '1', word: 'alpha', status: 'new', album: 'TOEIC · 1', wantLearn: true },
    { id: '2', word: 'beta', status: 'learning', album: 'TOEIC · 1', box: 2 },
    { id: '3', word: 'gamma', status: 'known', album: 'TOEIC · 1', box: 4 },
  ];
  const sum = WL.summarizeCatalog(cat, vocab);
  assert.strictEqual(sum.totalAlbums, 1);
  assert.strictEqual(sum.albums[0].inVocab, 3);
  assert.strictEqual(sum.albums[0].newCount, 1);
  assert.strictEqual(sum.albums[0].wantLearnCount, 1);
  assert.strictEqual(sum.albums[0].learnedCount, 1);
  assert.strictEqual(sum.albums[0].knownCount, 1);
});

t('parseUploadedWordFile: hỗ trợ JSON nhiều dạng và CSV có/không có tiêu đề', () => {
  // 1. JSON mảng album
  const j1 = WL.parseUploadedWordFile(JSON.stringify([
    { album: 'IELTS A', source: 'NAWL', words: ['paradigm', 'coherent'] },
  ]), { filename: 'ielts.json' });
  assert.ok(!j1.error);
  assert.strictEqual(j1.items.length, 2);
  assert.strictEqual(j1.items[0].album, 'IELTS A');

  // 2. JSON mảng từ đơn giản
  const j2 = WL.parseUploadedWordFile(JSON.stringify(['mitigate', 'trajectory']), { filename: 'my-deck.json' });
  assert.ok(!j2.error);
  assert.strictEqual(j2.items[0].album, 'my-deck');

  // 3. JSON mảng object từ
  const j3 = WL.parseUploadedWordFile(JSON.stringify([{ word: 'reimburse', meaning: 'hoàn tiền', pos: 'v' }]), { filename: 'x.json', album: 'Custom' });
  assert.ok(!j3.error);
  assert.strictEqual(j3.items[0].meaning, 'hoàn tiền');
  assert.strictEqual(j3.items[0].album, 'Custom');

  // 4. CSV có tiêu đề tiếng Việt/Anh & ngoặc kép
  const csv1 = 'Word,Meaning,POS,Album\n"comply","tuân thủ, làm theo",v,"Công sở 1"\n"invoice","hóa đơn",n,"TOEIC 1"';
  const c1 = WL.parseUploadedWordFile(csv1, { filename: 'words.csv' });
  assert.ok(!c1.error);
  assert.strictEqual(c1.items.length, 2);
  assert.strictEqual(c1.items[0].meaning, 'tuân thủ, làm theo');
  assert.strictEqual(c1.items[1].album, 'TOEIC 1');

  // 5. CSV không có tiêu đề (1 cột hoặc kiểu sheet)
  const csv2 = 'Perseverance /ˌpɜː.sɪˈvɪə.rəns/ (n),Sự kiên trì\nvacation,Kỳ nghỉ';
  const c2 = WL.parseUploadedWordFile(csv2, { filename: 'sheet-extra.csv' });
  assert.ok(!c2.error);
  assert.strictEqual(c2.items[0].word, 'Perseverance');
  assert.strictEqual(c2.items[0].pos, 'n');
  assert.strictEqual(c2.items[1].word, 'vacation');

  // 6. Lỗi khi trống hoặc JSON hỏng
  assert.ok(WL.parseUploadedWordFile('   ').error);
  assert.ok(WL.parseUploadedWordFile('{bad json', { filename: 'a.json' }).error);
});

t('parseEtymologyCsv: bỏ qua dòng tiêu đề phụ chứa "GỐC TỪ = CHÌA KHÓA TỪ VỰNG" và không đếm thừa dòng tiêu đề cột', () => {
  const sampleCsv = [
    '"🌿 SỔ TAY GỐC TỪ TIẾNG ANH","","","","","","",""',
    '"Quote","","","","","","",""',
    '"🌿 Số họ: 1","📚 Tổng từ: 2","","","","","⚡ GỐC TỪ = CHÌA KHÓA TỪ VỰNG",""',
    '"Gốc từ (Root)","Cấu tạo từ","Từ vựng (Word)","Loại từ & Phiên âm","Nghĩa tiếng Việt","Logic","",""',
    '"TAIN / TEN (Giữ)","re- + tain","retain","(v)","Giữ lại","giữ lại ở phía sau","",""',
    '"TAIN / TEN (Giữ)","con- + tain","contain","(v)","Chứa đựng","gói gọn cùng nhau","",""',
  ].join('\n');
  const entries = WL.parseEtymologyCsv(sampleCsv);
  assert.strictEqual(entries.length, 2);
  assert.deepStrictEqual(entries.map(e => e.word), ['retain', 'contain']);
});

t('etymology.csv: đọc đủ 50 dòng gốc từ và khớp đúng từ / họ từ / gốc từ', () => {
  const root = path.join(__dirname, '..');
  const entries = WL.loadEtymology(root, path.join(root, 'data', 'user'));
  assert.strictEqual(entries.length, 50);

  // Khớp đúng từ (retain), họ từ (compliance -> compliant), gốc từ (sustain -> TAIN/TEN, compensation -> PEND/PENS)
  const hints = WL.matchEtymology(entries, [
    { word: 'retain' },
    { word: 'sustain' },
    { word: 'compensation' },
    { word: 'the' },
    { word: 'and' },
  ]);
  const byTarget = new Map(hints.map(h => [h.target, h]));
  assert.ok(byTarget.has('retain'));
  assert.strictEqual(byTarget.get('retain').match, 'exact');
  assert.ok(byTarget.get('retain').root.includes('TAIN'));

  assert.ok(byTarget.has('sustain'));
  assert.strictEqual(byTarget.get('sustain').match, 'root');
  assert.ok(byTarget.get('sustain').root.includes('TAIN'));

  assert.ok(byTarget.has('compensation'));
  assert.ok(byTarget.get('compensation').root.includes('PEND'));

  // Từ cơ bản ngắn không được khớp bừa
  assert.ok(!byTarget.has('the'));
  assert.ok(!byTarget.has('and'));
});

console.log(pass + ' test wordlists đạt');
