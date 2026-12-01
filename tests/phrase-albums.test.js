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

t('parseOpal: chỉ nhóm chức năng hợp Writing/Speaking, bỏ cụm giảng bài', () => {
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
  assert.deepStrictEqual(list.map(p => p.word), ['appears to be', 'I think', 'on the other hand', 'for example']);
  assert.strictEqual(list[0].func, 'ro-don');
  assert.strictEqual(list[1].func, 'ro-don');
  assert.strictEqual(list[2].func, 'tuong-phan');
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

console.log(pass + ' test phrase-albums đạt');
