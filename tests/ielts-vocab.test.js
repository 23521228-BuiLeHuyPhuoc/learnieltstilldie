// node tests/ielts-vocab.test.js — kiểm tra bộ từ vựng 20 chủ đề IELTS Academic (đợt B)
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../js/core.js');
const IV = require('../server/ielts-vocab.js');
const WL = require('../server/wordlists.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const ROOT = path.join(__dirname, '..');
const DOC = JSON.parse(fs.readFileSync(path.join(ROOT, IV.IELTS_VOCAB_FILE), 'utf8'));

t('ielts-topics.json: hợp lệ toàn bộ schema, đủ 20 chủ đề IELTS, 240 từ và 40 idiom Speaking', () => {
  const r = IV.validateIeltsVocab(DOC);
  assert.strictEqual(r.ok, true, 'Lỗi schema: ' + r.errors.slice(0, 5).join('; '));
  assert.strictEqual(r.topics.length, 20);
  assert.strictEqual(r.total, 240);
  assert.strictEqual(r.idiomCount, 40);
  Core.IELTS_TOPICS.forEach(tp => {
    assert.strictEqual(r.byTopic[tp.id], 12, 'Chủ đề ' + tp.id + ' phải có 12 từ');
  });
});

t('validateIeltsVocab: bắt lỗi thiếu chủ đề, trùng từ, ví dụ không chứa từ, thiếu collocation', () => {
  const bad = {
    _note: 'test',
    source_vi: 'test',
    topics: [{ id: 'education', en: 'Education', vi: 'Giáo dục', summary_vi: 'Mô tả giáo dục', idioms: [] }],
    items: [
      { word: 'curriculum', topic: 'education', pos: 'noun', ipa: '/kəˈrɪkjələm/', band: '7.0', meaning_vi: 'chương trình học', word_family: [], collocations: [{ en: 'only one', vi: 'chỉ một' }], example_en: 'Schools teach many things.', example_vi: 'Trường dạy nhiều thứ.' },
      { word: 'curriculum', topic: 'education', pos: 'noun', ipa: 'BAD', band: '9.9', meaning_vi: 'no accent', word_family: [{ pos: 'adj', word: 'curricular', meaning_vi: 'thuộc chương trình' }], collocations: [{ en: 'a b', vi: 'có dấu' }, { en: 'c d', vi: 'có dấu' }], example_en: 'The curriculum is broad.', example_vi: 'Chương trình rộng.' },
    ],
  };
  const r = IV.validateIeltsVocab(bad);
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.some(e => /trùng từ/.test(e)));
  assert.ok(r.errors.some(e => /không chứa đúng/.test(e)));
  assert.ok(r.errors.some(e => /collocations/.test(e)));
  assert.ok(r.errors.some(e => /idiom Speaking/.test(e)));
  assert.ok(r.errors.some(e => /thiếu chủ đề chuẩn IELTS/.test(e)));
});

t('buildIeltsAlbums & Wordlists: nạp 20 album IELTS, giữ collocations + word_family + band khi nhập vào sổ', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-iv-'));
  try {
    const cat = WL.loadWordlistCatalog(ROOT, tmp);
    assert.strictEqual(cat.ieltsCount, 20);
    const edu = cat.albums.find(a => a.album === 'IELTS · Giáo dục');
    assert.ok(edu, 'thiếu album IELTS · Giáo dục');
    assert.strictEqual(edu.group, IV.IELTS_GROUP);
    assert.strictEqual(edu.kind, 'ielts');
    assert.strictEqual(edu.topic, 'education');
    assert.strictEqual(edu.words.length, 12);

    const items = WL.albumImportItems(edu);
    const cur = items.find(x => x.word === 'curriculum');
    assert.ok(cur);
    assert.strictEqual(cur.kind, undefined, 'từ đơn học thuật không gán kind để tránh nhận nhầm là cụm từ');
    assert.strictEqual(cur.band, '7.0');
    assert.strictEqual(cur.ieltsTopic, 'education');
    assert.ok(cur.collocations.length >= 2);
    assert.ok(cur.word_family.length >= 1);
    assert.strictEqual(cur.examples.length, 1);

    const imp = WL.importWordsIntoVocab([], items, { album: edu.album, source: edu.source, today: '2026-12-16' });
    assert.strictEqual(imp.added, 12);
    const eCur = imp.addedEntries.find(e => e.word === 'curriculum');
    assert.strictEqual(eCur.status, 'new');
    assert.strictEqual(eCur.band, '7.0');
    assert.strictEqual(eCur.ieltsTopic, 'education');
    assert.strictEqual(eCur.collocations.length, 3);
    assert.strictEqual(eCur.word_family.length, 2);
    assert.ok(eCur.examples[0].en.includes('curriculum'));
    assert.ok(eCur.examples[0].vi.length > 0);

    // completeNewWord không xóa collocations/word_family sẵn có nếu thẻ AI không trả
    const learned = Core.completeNewWord(eCur, { meaning_vi: 'chương trình giảng dạy', word_family: [], collocations: [] }, '2026-12-16');
    assert.strictEqual(learned.collocations.length, 3);
    assert.strictEqual(learned.word_family.length, 2);

    const sum = WL.summarizeCatalog(cat, imp.vocab);
    assert.ok(sum.groups.includes(IV.IELTS_GROUP));
    assert.strictEqual(sum.ieltsGroup, IV.IELTS_GROUP);
    assert.strictEqual(sum.ieltsCount, 20);
    assert.ok(!sum.topics.some(tp => tp.id === 'education'), 'chủ đề IELTS không lẫn vào bộ lọc Đề tài B1–C2');
    const eduSum = sum.albums.find(a => a.album === 'IELTS · Giáo dục');
    assert.strictEqual(eduSum.inVocab, 12);
    assert.strictEqual(eduSum.newCount, 12);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log(pass + ' test IELTS vocab đạt');
