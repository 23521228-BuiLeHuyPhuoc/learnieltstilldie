// node tests/phrase-albums.test.js
const assert = require('assert');
const PA = require('../server/phrase-albums.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('phraseKey: bỏ sb/sth, …, (…), lấy lựa chọn đầu của a/b, i → I', () => {
  assert.strictEqual(PA.phraseKey('account for sth'), 'account for');
  assert.strictEqual(PA.phraseKey('bear sb/sth in mind'), 'bear in mind');
  assert.strictEqual(PA.phraseKey('sort sb/sth/yourself out'), 'sort out');
  assert.strictEqual(PA.phraseKey('by the time (that)…'), 'by the time');
  assert.strictEqual(PA.phraseKey('a kind of...'), 'a kind of');
  assert.strictEqual(PA.phraseKey('(as) a consequence of'), 'a consequence of');
  assert.strictEqual(PA.phraseKey('has/have been shown to (be)'), 'has been shown to');
  assert.strictEqual(PA.phraseKey('argue(s) that'), 'argue that');
  assert.strictEqual(PA.phraseKey('compared with/to'), 'compared with');
  assert.strictEqual(PA.phraseKey('as far as i am concerned'), 'as far as I am concerned');
  assert.strictEqual(PA.phraseKey('i think (that)'), 'I think');
  assert.strictEqual(PA.phraseKey('it is important to recognize/be aware of/bear in mind'), 'it is important to bear in mind');
  assert.strictEqual(PA.phraseKey('(to/should/need to) be taken into account'), 'be taken into account');
  assert.strictEqual(PA.phraseKey(''), '');
});

t('parsePhraseList: theo mức, bỏ trùng và cụm một từ', () => {
  const list = PA.parsePhraseList('B2: account for sth | at once | at once | sth\nC1: bear sb/sth in mind | above all\nghi chú');
  assert.deepStrictEqual(list.map(p => p.word), ['account for', 'at once', 'bear in mind', 'above all']);
  assert.strictEqual(list[0].pattern, 'account for sth');
  assert.strictEqual(list[2].level, 'C1');
});

t('parseOpal: chỉ nhóm chức năng hợp Writing/Speaking, giữ cả cụm dùng trong bài học', () => {
  const tsv = [
    'W:hedging\tappears to be',
    'S:hedging_and_certainty\ti think (that)',
    'S:vague_language\tor whatever',
    'W:expressing_quantity\ta large number of',
    'S:ordering_content\tin this course',
    'W:specifying_topics\tbeyond the scope of (this book/article/chapter)',
    'W:expressing_contrasts\ton the other hand',
    'W:giving_examples\tfor example',
  ].join('\n');
  const list = PA.parseOpal(tsv);
  assert.deepStrictEqual(list.map(p => p.word), ['appears to be', 'I think', 'beyond the scope of', 'on the other hand', 'for example']);
  assert.strictEqual(list[0].func, 'ro-don');
  assert.strictEqual(list[1].func, 'ro-don');
  assert.strictEqual(list[3].func, 'tuong-phan');
  assert.strictEqual(list[1].mode, 'S');
});

t('buildPhraseAlbums: album theo mức + theo chức năng, bỏ cụm OPAL đã có ở Oxford Phrase List, có patterns', () => {
  const pl = PA.parsePhraseList('B2: account for sth | on the one hand\nC1: bear sb/sth in mind');
  const opal = PA.parseOpal('W:expressing_contrasts\ton the one hand\nW:expressing_contrasts\ton the other hand\nW:hedging\tappears to be');
  const r = PA.buildPhraseAlbums(pl, opal, { maxSize: 40 });
  const names = r.albums.map(a => a.album);
  assert.deepStrictEqual(names, ['Cụm B2 · Oxford Phrase List', 'Cụm C1 · Oxford Phrase List', 'Cụm viết & nói · Rào đón, nêu mức chắc chắn', 'Cụm viết & nói · So sánh, tương phản']);
  const b2 = r.albums[0];
  assert.strictEqual(b2.kind, 'phrase');
  assert.strictEqual(b2.group, PA.PHRASE_GROUP);
  assert.strictEqual(b2.level, 'B2');
  assert.deepStrictEqual(b2.patterns, { 'account for': 'account for sth' });
  const contrast = r.albums[3];
  assert.deepStrictEqual(contrast.words, ['on the other hand'], 'on the one hand đã ở Oxford Phrase List');
  assert.strictEqual(r.stats.opalDup, 1);
  assert.strictEqual(contrast.func, 'tuong-phan');
});

t('buildPhraseAlbums: chia phần đều khi quá maxSize', () => {
  const words = Array.from({ length: 25 }, (_, i) => 'phrase number' + i).join(' | ');
  const r = PA.buildPhraseAlbums(PA.parsePhraseList('B1: ' + words), [], { maxSize: 10 });
  assert.deepStrictEqual(r.albums.map(a => a.words.length), [9, 8, 8]);
  assert.strictEqual(r.albums[0].album, 'Cụm B1 · Oxford Phrase List · phần 1/3');
});

t('buildIdiomAlbums: dựng album theo đề tài, giữ info đầy đủ, bỏ trùng và chia phần khi quá 40', () => {
  const sample = {
    topics: [
      { id: 'cong-viec', vi: 'Công việc & hợp tác' },
      { id: 'rong', vi: 'Đề tài trống' },
      { id: 'tien-bac', vi: 'Tiền bạc' },
    ],
    items: [
      {
        id: 'kill-two-birds-with-one-stone',
        idiom: 'kill two birds with one stone',
        topic: 'cong-viec',
        meaning_vi: 'làm một việc mà đạt được hai mục đích',
        vn_equivalent: 'một công đôi việc',
        literal_vi: 'ném một hòn đá trúng hai con chim',
        register: 'trung-tinh',
        use_vi: 'Dùng được khi nói và trong email thân mật; hạn chế trong bài luận Writing.',
        cambridge: 'https://dictionary.cambridge.org/dictionary/english/kill-two-birds-with-one-stone',
      },
      {
        id: 'dup',
        idiom: 'Kill two birds with one stone',
        topic: 'cong-viec',
        meaning_vi: 'trùng',
        vn_equivalent: '',
        literal_vi: 'trùng',
        register: 'trung-tinh',
        use_vi: 'trùng',
        cambridge: 'https://dictionary.cambridge.org/dictionary/english/kill-two-birds-with-one-stone',
      },
      {
        id: 'break-the-bank',
        idiom: 'break the bank',
        topic: 'tien-bac',
        meaning_vi: 'tốn quá nhiều tiền',
        vn_equivalent: '',
        literal_vi: 'làm vỡ ngân hàng',
        register: 'than-mat',
        use_vi: 'Dùng khi nói.',
        cambridge: 'https://dictionary.cambridge.org/dictionary/english/break-the-bank',
      },
    ],
  };
  const albums = PA.buildIdiomAlbums(sample);
  assert.strictEqual(albums.length, 2, 'bỏ đề tài trống');
  assert.strictEqual(albums[0].album, 'Idiom · Công việc & hợp tác');
  assert.strictEqual(albums[0].group, 'Idiom');
  assert.strictEqual(albums[0].source, 'Trạm học (idiom)');
  assert.strictEqual(albums[0].kind, 'idiom');
  assert.deepStrictEqual(albums[0].words, ['kill two birds with one stone']);
  assert.deepStrictEqual(albums[0].info['kill two birds with one stone'], {
    meaning_vi: 'làm một việc mà đạt được hai mục đích',
    vn_equivalent: 'một công đôi việc',
    register: 'trung-tinh',
    use_vi: 'Dùng được khi nói và trong email thân mật; hạn chế trong bài luận Writing.',
    literal_vi: 'ném một hòn đá trúng hai con chim',
    cambridge: 'https://dictionary.cambridge.org/dictionary/english/kill-two-birds-with-one-stone',
  });
  assert.strictEqual(albums[1].album, 'Idiom · Tiền bạc');
  assert.strictEqual(albums[1].info['break the bank'].vn_equivalent, '');

  // Quá 40 idiom trong một đề tài → tự chia đều thành nhiều phần
  const big = {
    topics: [{ id: 'nhieu', vi: 'Đề tài dài' }],
    items: Array.from({ length: 45 }, (_, i) => ({
      id: 'id-' + i,
      idiom: 'idiom sample ' + i,
      topic: 'nhieu',
      meaning_vi: 'nghĩa ' + i,
      vn_equivalent: '',
      literal_vi: 'đen ' + i,
      register: 'trung-tinh',
      use_vi: 'dùng khi nói',
      cambridge: 'https://dictionary.cambridge.org/dictionary/english/test-' + i,
    })),
  };
  const split = PA.buildIdiomAlbums(big);
  assert.strictEqual(split.length, 2);
  assert.deepStrictEqual(split.map(a => a.words.length), [23, 22]);
  assert.strictEqual(split[0].album, 'Idiom · Đề tài dài · phần 1/2');
  assert.strictEqual(split[1].album, 'Idiom · Đề tài dài · phần 2/2');
  assert.strictEqual(Object.keys(split[0].info).length, 23);
  assert.strictEqual(Object.keys(split[1].info).length, 22);
});

t('buildIdiomAlbums + validateIdioms trên dữ liệu thật data/wordlists/idioms.json', () => {
  const fs = require('fs');
  const path = require('path');
  const { validateIdioms } = require('../scripts/check-idioms.js');
  const doc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'wordlists', 'idioms.json'), 'utf8'));
  const check = validateIdioms(doc);
  assert.strictEqual(check.ok, true, 'idioms.json có lỗi: ' + check.errors.join('; '));
  assert.ok(check.total >= 140, 'phải có khoảng 150 idiom, hiện có ' + check.total);
  const albums = PA.buildIdiomAlbums(doc);
  assert.strictEqual(albums.length, doc.topics.length);
  const totalWords = albums.reduce((sum, a) => sum + a.words.length, 0);
  assert.strictEqual(totalWords, doc.items.length);
  albums.forEach(a => {
    assert.strictEqual(a.group, PA.IDIOM_GROUP);
    assert.strictEqual(a.source, 'Trạm học (idiom)');
    assert.strictEqual(a.kind, 'idiom');
    assert.ok(a.album.startsWith('Idiom · '));
    assert.ok(a.words.length > 0 && a.words.length <= 40);
    a.words.forEach(w => {
      assert.ok(a.info && a.info[w] && a.info[w].meaning_vi && a.info[w].cambridge.startsWith('https://dictionary.cambridge.org/'), w);
    });
  });
});

console.log(pass + ' test phrase-albums đạt');
