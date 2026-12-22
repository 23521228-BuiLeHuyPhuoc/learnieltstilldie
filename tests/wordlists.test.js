// node tests/wordlists.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const WL = require('../server/wordlists.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('classifyAlbumGroup: phân đúng nhóm đề tài, 5 nhóm kho cũ và Khác', () => {
  assert.strictEqual(WL.classifyAlbumGroup('B2 · Sức khỏe & y tế · phần 1/2', 'CEFR-J 1.5'), 'Đề tài B1–C2');
  assert.strictEqual(WL.classifyAlbumGroup('Idiom · Công việc & hợp tác', 'Trạm học (idiom)'), 'Idiom');
  assert.strictEqual(WL.classifyAlbumGroup('Bộ tự đặt', 'Trạm học (idiom)'), 'Idiom');
  assert.strictEqual(WL.classifyAlbumGroup('TOEIC (TSL) · nhóm 1', 'TSL 1.2'), 'Từ vựng công việc (TSL)');
  assert.strictEqual(WL.classifyAlbumGroup('Công sở (BSL) · nhóm 3', 'BSL 1.20'), 'Kinh doanh & công sở');
  assert.strictEqual(WL.classifyAlbumGroup('IELTS học thuật (NAWL) · nhóm 2', 'NAWL 1.2'), 'Học thuật (IELTS)');
  assert.strictEqual(WL.classifyAlbumGroup('Cốt lõi (NGSL) · nhóm 1', 'NGSL 1.2'), 'Nền tảng (dễ)');
  assert.strictEqual(WL.classifyAlbumGroup('Mở rộng (tần suất tới hạng 15.000) · nhóm 77', 'NGSL 31K frequency list'), 'Tần suất (lẫn lộn)');
  assert.strictEqual(WL.classifyAlbumGroup('Từ tự sưu tầm', 'custom'), 'Khác');
  assert.strictEqual(WL.WORDLIST_GROUPS[0], 'Đề tài B1–C2');
  assert.strictEqual(WL.WORDLIST_GROUPS.indexOf('Idiom'), WL.WORDLIST_GROUPS.indexOf('Cụm từ & collocation') + 1);
});

t('loadWordlistCatalog: album đề tài đứng đầu, sau đó kho thật data/user/import/new-words.json, có fallback file mẫu', () => {
  const root = path.join(__dirname, '..');
  const realCat = WL.loadWordlistCatalog(root, path.join(root, 'data', 'user'));
  assert.strictEqual(realCat.usingSample, false);
  assert.ok(realCat.albums.length > 200, 'phải có hơn 200 album (đề tài + kho cũ), hiện có ' + realCat.albums.length);
  assert.ok(realCat.topicCount >= 80, 'phải có ít nhất 80 album đề tài, hiện có ' + realCat.topicCount);
  assert.strictEqual(realCat.albums[0].group, 'Đề tài B1–C2');
  assert.ok(/^B1 · /.test(realCat.albums[0].album));
  const groups = new Set(realCat.albums.map(a => a.group));
  ['Đề tài B1–C2', 'Từ vựng công việc (TSL)', 'Kinh doanh & công sở', 'Học thuật (IELTS)', 'Nền tảng (dễ)', 'Tần suất (lẫn lộn)'].forEach(g => {
    assert.ok(groups.has(g), 'thiếu nhóm ' + g);
  });
  // Album đề tài mang mức, đề tài; mọi album có tỉ lệ trình độ (mix).
  // Có bản B1–C2 dựng trong máy (data/user/wordlists/topic-albums.json) thì dùng nó, không thì bản B1–B2 trong git.
  const fromUser = realCat.topicFrom === 'user';
  realCat.albums.slice(0, realCat.topicCount).forEach(a => {
    assert.ok(['B1', 'B2', 'C1', 'C2'].includes(a.level) && (fromUser || a.level === 'B1' || a.level === 'B2'), a.album);
    assert.ok(a.topic && a.topicVi, a.album);
    const minWords = fromUser ? (/^da-dung/.test(a.topic) ? 1 : 10) : 20;
    assert.ok(a.words.length >= minWords && a.words.length <= 60, a.album + ' có ' + a.words.length + ' từ');
    // Gần như 100% đúng mức; lệch tối đa 1–2 từ trùng chữ khác nghĩa (march B1 / March A1).
    assert.ok(a.mix[a.level] >= a.words.length - 2, 'album ' + a.album + ' phải gần 100% mức ' + a.level);
    assert.strictEqual(a.mix.other, 0, a.album);
  });
  // Album Phỏng vấn IT (kind 'tech') là từ chuyên ngành nên không chấm mức CEFR.
  assert.ok(realCat.albums.every(a => a.kind === 'tech' ? a.mix === undefined : (a.mix && a.mix.total === a.words.length)));

  // Không có thư mục người dùng: vẫn có album đề tài (nằm trong git), mức chỉ biết B1/B2.
  const onlyTopic = WL.loadWordlistCatalog(root, path.join(root, 'data', 'samples'));
  assert.ok(onlyTopic.topicCount >= 80);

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
      { album: 'TOEIC · 1', group: 'Từ vựng công việc (TSL)', source: 'TSL 1.2', words: ['alpha', 'beta', 'gamma', 'delta'] },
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

t('summarizeCatalog: tên hiển thị mới cho album cũ (khóa giữ nguyên), từ chờ học ở album khác tính riêng, danh sách đề tài', () => {
  const cat = {
    albums: [
      { album: 'B2 · Sức khỏe & y tế · phần 1/2', group: 'Đề tài B1–C2', source: 'CEFR-J 1.5', level: 'B2', topic: 'suc-khoe', topicVi: 'Sức khỏe & y tế', part: 1, parts: 2, words: ['symptom', 'dose', 'vaccine'], mix: { A: 0, B1: 0, B2: 3, other: 0, total: 3 } },
      { album: 'TOEIC (TSL) · nhóm 1', group: 'Từ vựng công việc (TSL)', source: 'TSL 1.2', words: ['refund', 'symptom'] },
      { album: 'TOEIC (TSL) · nhóm 2', group: 'Từ vựng công việc (TSL)', source: 'TSL 1.2', words: ['invoice'] },
    ],
  };
  const vocab = [
    { id: 'symptom', word: 'symptom', status: 'new', album: 'TOEIC (TSL) · nhóm 1' },
    { id: 'dose', word: 'dose', status: 'new', album: 'B2 · Sức khỏe & y tế · phần 1/2' },
  ];
  const sum = WL.summarizeCatalog(cat, vocab);
  const topic = sum.albums[0];
  assert.strictEqual(topic.title, 'B2 · Sức khỏe & y tế · phần 1/2');
  assert.strictEqual(topic.level, 'B2');
  assert.strictEqual(topic.topic, 'suc-khoe');
  assert.strictEqual(topic.newCount, 1); // dose
  assert.strictEqual(topic.elsewhereCount, 1); // symptom chờ học ở album TOEIC
  assert.strictEqual(topic.inVocab, 2);
  assert.strictEqual(topic.ownCount, 1); // chỉ dose được nhập từ album này
  assert.deepStrictEqual(topic.mix, { A: 0, B1: 0, B2: 3, other: 0, total: 3 });
  const toeic = sum.albums[1];
  assert.strictEqual(toeic.album, 'TOEIC (TSL) · nhóm 1'); // khóa không đổi → tiến độ giữ nguyên
  assert.strictEqual(toeic.title, 'Từ vựng công việc (TSL) · phần 1/2');
  assert.strictEqual(toeic.newCount, 1);
  assert.strictEqual(toeic.elsewhereCount, 0);
  assert.deepStrictEqual(sum.topics, [{ id: 'suc-khoe', vi: 'Sức khỏe & y tế' }]);
  assert.strictEqual(sum.topicGroup, 'Đề tài B1–C2');
});

t('Album cụm từ: nạp từ thư mục người dùng, nhóm riêng, nhập vào sổ kèm kind và dạng đầy đủ', () => {
  const os = require('os');
  const root = path.join(__dirname, '..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-pa-'));
  try {
    assert.strictEqual(WL.loadPhraseAlbums(tmp).albums.length, 0);
    fs.mkdirSync(path.join(tmp, 'wordlists'));
    fs.writeFileSync(path.join(tmp, 'wordlists', 'phrase-albums.json'), JSON.stringify({
      sources: [{ short: 'Oxford Phrase List' }, { short: 'OPAL' }],
      albums: [{ album: 'Cụm B2 · Oxford Phrase List', source: 'Oxford Phrase List', kind: 'phrase', level: 'B2', part: 1, parts: 1, words: ['account for', 'at once'], patterns: { 'account for': 'account for sth' } }],
    }));
    const cat = WL.loadWordlistCatalog(root, tmp);
    const al = cat.albums.find(a => a.album === 'Cụm B2 · Oxford Phrase List');
    assert.ok(al, 'album cụm phải có trong kho');
    assert.strictEqual(al.group, 'Cụm từ & collocation');
    assert.strictEqual(al.kind, 'phrase');
    const items = WL.albumImportItems(al);
    assert.deepStrictEqual(items[0], { word: 'account for', kind: 'phrase', pos: 'phrase', pattern: 'account for sth' });
    assert.deepStrictEqual(WL.albumImportItems({ words: ['symptom'] }), ['symptom'], 'album từ đơn vẫn là chuỗi');
    const r = WL.importWordsIntoVocab([], items, { album: al.album, source: al.source, today: '2026-12-01' });
    assert.strictEqual(r.added, 2);
    assert.strictEqual(r.addedEntries[0].kind, 'phrase');
    assert.strictEqual(r.addedEntries[0].pattern, 'account for sth');
    assert.strictEqual(r.addedEntries[1].pattern, undefined, 'dạng đầy đủ trùng khóa thì không lưu');
    const sum = WL.summarizeCatalog(cat, []);
    assert.ok(sum.groups.includes('Cụm từ & collocation'));
    assert.strictEqual(sum.phraseSources.length, 2);
    assert.strictEqual(sum.albums.find(a => a.album === al.album).kind, 'phrase');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('Album idiom: nạp từ git (không cần thư mục người dùng), giữ info, nhập vào sổ giữ các trường idiom', () => {
  const os = require('os');
  const root = path.join(__dirname, '..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-idiom-'));
  try {
    const cat = WL.loadWordlistCatalog(root, tmp);
    assert.ok(cat.idiomCount >= 8, 'phải nạp được album idiom từ data/wordlists/idioms.json, hiện có ' + cat.idiomCount);
    const al = cat.albums.find(a => a.album === 'Idiom · Công việc & hợp tác');
    assert.ok(al, 'thiếu album Idiom · Công việc & hợp tác');
    assert.strictEqual(al.group, 'Idiom');
    assert.strictEqual(al.source, 'Trạm học (idiom)');
    assert.strictEqual(al.kind, 'idiom');
    assert.ok(al.info && al.info['kill two birds with one stone'], 'normalizeAlbums phải giữ info');

    const items = WL.albumImportItems(al);
    const ktb = items.find(x => x.word === 'kill two birds with one stone');
    assert.ok(ktb);
    assert.strictEqual(ktb.kind, 'idiom');
    assert.strictEqual(ktb.pos, 'phrase');
    assert.strictEqual(ktb.meaning, 'làm một việc mà đạt được hai mục đích');
    assert.strictEqual(ktb.vn_equivalent, 'một công đôi việc');
    assert.strictEqual(ktb.register, 'trung-tinh');
    assert.ok(ktb.use_vi && ktb.use_vi.length > 0);
    assert.strictEqual(ktb.cambridge, 'https://dictionary.cambridge.org/dictionary/english/kill-two-birds-with-one-stone');

    const pyw = items.find(x => x.word === 'pull your weight');
    assert.ok(pyw && pyw.vn_equivalent === '');

    const r = WL.importWordsIntoVocab([], items, { album: al.album, source: al.source, today: '2026-12-01' });
    assert.strictEqual(r.added, al.words.length);
    const eKtb = r.addedEntries.find(e => e.word === 'kill two birds with one stone');
    assert.strictEqual(eKtb.kind, 'idiom');
    assert.strictEqual(eKtb.status, 'new');
    assert.strictEqual(eKtb.meaning, 'làm một việc mà đạt được hai mục đích');
    assert.strictEqual(eKtb.vn_equivalent, 'một công đôi việc');
    assert.strictEqual(eKtb.register, 'trung-tinh');
    assert.strictEqual(eKtb.use_vi, ktb.use_vi);
    assert.strictEqual(eKtb.cambridge, ktb.cambridge);
    assert.strictEqual(eKtb.examples.length, 1, 'câu ví dụ soạn sẵn đi theo thẻ idiom');
    assert.ok(/two birds with one stone/i.test(eKtb.examples[0].en));
    assert.ok(eKtb.examples[0].vi.length > 0);

    const ePyw = r.addedEntries.find(e => e.word === 'pull your weight');
    assert.strictEqual(ePyw.kind, 'idiom');
    assert.strictEqual(ePyw.vn_equivalent, undefined, 'vn_equivalent rỗng không lưu chuỗi trống');
    assert.strictEqual(ePyw.register, 'trung-tinh');
    assert.ok(ePyw.cambridge.startsWith('https://dictionary.cambridge.org/'));

    const sum = WL.summarizeCatalog(cat, []);
    assert.ok(sum.groups.includes('Idiom'));
    assert.strictEqual(sum.albums.find(a => a.album === al.album).kind, 'idiom');
    // Đề tài của idiom không trộn vào danh sách lọc đề tài của nhóm Đề tài B1–C2
    assert.ok(!sum.topics.some(t => t.id === 'thanh-cong-that-bai'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('loadTopicAlbums: ưu tiên bản B1–C2 trong thư mục người dùng, có wordLevels; không có thì dùng bản git', () => {
  const os = require('os');
  const root = path.join(__dirname, '..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-wl-'));
  try {
    const none = WL.loadTopicAlbums(root, tmp);
    assert.strictEqual(none.from, 'git');
    assert.deepStrictEqual(none.levels, ['B1', 'B2']);
    fs.mkdirSync(path.join(tmp, 'wordlists'));
    fs.writeFileSync(path.join(tmp, 'wordlists', 'topic-albums.json'), JSON.stringify({
      source: { short: 'CEFR-J 1.5' },
      sources: [{ short: 'CEFR-J 1.5' }, { short: 'Oxford 5000' }, { short: 'Octanove C1/C2' }],
      levels: ['B1', 'B2', 'C1', 'C2'],
      wordLevels: { abolish: ',C1,', abandon: 'B1,B2,' },
      albums: [
        { album: 'C1 · Xã hội, pháp luật & chính trị', source: 'CEFR-J · Oxford 5000 · Octanove', level: 'C1', topic: 'xa-hoi', topicVi: 'Xã hội, pháp luật & chính trị', part: 1, parts: 1, words: ['abolish'] },
        { album: 'B2 · Từ đa dụng · động từ', source: 'CEFR-J · Oxford 5000 · Octanove', level: 'B2', topic: 'da-dung-dong-tu', topicVi: 'Từ đa dụng · động từ', part: 1, parts: 1, words: ['abandon'] },
      ],
    }));
    const u = WL.loadTopicAlbums(root, tmp);
    assert.strictEqual(u.from, 'user');
    assert.strictEqual(u.albums.length, 2);
    assert.strictEqual(u.albums[0].group, 'Đề tài B1–C2');
    assert.deepStrictEqual(u.levels, ['B1', 'B2', 'C1', 'C2']);
    assert.strictEqual(u.wordLevels.abolish, ',C1,');
    assert.strictEqual(u.sources.length, 3);
    const sum = WL.summarizeCatalog(WL.loadWordlistCatalog(root, tmp), []);
    assert.deepStrictEqual(sum.levels, ['B1', 'B2', 'C1', 'C2']);
    assert.strictEqual(sum.wordLevels.abandon, 'B1,B2,');
    assert.strictEqual(sum.topicSources.length, 3);
    assert.strictEqual(sum.albums[0].mix.scale, 'C2');
    assert.strictEqual(sum.albums[0].mix.C1, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t('importWordsIntoVocab: nhập album đề tài giữ nguyên tên album làm khóa', () => {
  const r = WL.importWordsIntoVocab([], ['symptom', 'dose'], { album: 'B2 · Sức khỏe & y tế · phần 1/2', source: 'CEFR-J 1.5', today: '2026-11-30' });
  assert.strictEqual(r.added, 2);
  r.addedEntries.forEach(e => {
    assert.strictEqual(e.album, 'B2 · Sức khỏe & y tế · phần 1/2');
    assert.strictEqual(e.status, 'new');
  });
});

t('loadLevelMap: không có file CEFR-J gốc thì lấy mức B1/B2 từ album đề tài', () => {
  const lv = WL.loadLevelMap('', '', [{ level: 'B1', words: ['Abandon', 'symptom'] }, { level: 'B2', words: ['dose'] }]);
  assert.strictEqual(lv.from, 'topic-albums');
  assert.strictEqual(lv.map.get('abandon'), 'B1');
  assert.strictEqual(lv.map.get('dose'), 'B2');
  assert.strictEqual(WL.loadLevelMap('', '', []).from, '');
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
