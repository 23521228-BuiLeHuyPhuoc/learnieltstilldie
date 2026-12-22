// node tests/evp-albums.test.js — 22/12: EVP B2–C1 (từ đơn vào tầng 6, cụm là tầng 7) và 40 động từ Writing (tầng 4)
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const C = require('../js/core.js');
const E = require('../server/evp-albums.js');
const WL = require('../server/wordlists.js');
let pass = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('✓ ' + name); } catch (e) { console.log('✗ ' + name + '\n  ' + e.message); process.exitCode = 1; } };
const row = (base_word, level, part_of_speech, guideword) => ({ base_word, level, part_of_speech, guideword: guideword || '', topic: '' });

t('evpPhraseForm: bỏ chỗ trống, lấy lựa chọn đầu, câu cụt đã sửa tay', () => {
  const cases = {
    'keep/break a promise': 'keep a promise',
    'direct sth against/at/towards, etc. sb/sth': 'direct against',
    'exchange looks, opinions, views, etc.': 'exchange looks',
    'the day/week/year, etc. before last': 'the day before last',
    '(at) any minute; any minute now': 'any minute',
    'to some extent/to a certain extent': 'to some extent',
    'make yourself at home': 'make yourself at home',
    'climb into/out of/through, etc.': 'climb into',
    'Good for you!': 'Good for you',
    'American/Italian, etc. by birth': 'American by birth',
  };
  Object.keys(cases).forEach(k => assert.strictEqual(E.evpPhraseForm(k), cases[k], k));
});

const ENTRIES = [
  row('notwithstanding', 'C1', 'adverb'), row('austere', 'C1', 'adjective', 'PLAIN'), row('austere', 'C1', 'adjective', 'STRICT'),
  row('analyse', 'B2', 'verb'), row('kettle', 'B2', 'noun'), row('whose', 'B2', 'pronoun'),
  row('keep/break a promise', 'B2', 'phrase'), row('at hand', 'C1', 'phrase'), row('at hand', 'B2', 'phrase', 'NEAR'),
  row('carry out sth or carry sth out', 'B2', 'phrasal verb'), row('turn up', 'B1', 'phrase'), row('gain/lose ground', 'C1', 'phrase', 'IDIOM'),
];
t('buildEvpAlbums: bỏ từ đã có và cách viết Anh/Mỹ của nó, bỏ phrasal verb và mức ngoài B2–C1, gộp dòng trùng chữ', () => {
  const al = E.buildEvpAlbums(ENTRIES, new Set(['kettle', 'analyze']));
  assert.deepStrictEqual(al.map(a => [a.album, a.kind, a.level, a.words]), [
    [C.VOCAB_EVP_PREFIX + 'Từ C1', 'evp', 'C1', ['austere', 'notwithstanding']],
    [C.VOCAB_EVPC_PREFIX + 'B2', 'evpc', 'B2', ['at hand', 'keep a promise']],   // at hand: mức thấp nhất
    [C.VOCAB_EVPC_PREFIX + 'C1', 'evpc', 'C1', ['gain ground']],
  ]);
  const albums = WL.normalizeAlbums(al);
  assert.ok(albums.every(a => a.group === E.EVP_GROUP));
  const w = WL.albumImportItems(albums[0])[0], c = WL.albumImportItems(albums[1])[1], g = WL.albumImportItems(albums[2])[0];
  assert.deepStrictEqual([w.pos, w.cefr, w.senses.map(s => s.def)], ['adj', 'C1', ['plain', 'strict']]);
  assert.deepStrictEqual([c.kind, c.pattern, c.cefr], ['phrase', 'keep/break a promise', 'B2']);
  assert.ok(!g.senses, 'nhãn IDIOM không phải nghĩa');
});

t('40 động từ: học theo cụm, mang nghĩa và câu ví dụ, thuộc tầng 4', () => {
  assert.deepStrictEqual(['climb from X to Y', 'replace X with Y', 'push someone to do something', 'cap rents at'].map(E.verbForm), ['climb to', 'replace with', 'push to do', 'cap rents at']);
  const al = WL.normalizeAlbums(E.buildVerbAlbum([{ word: 'climb', level: 'B2', guideword: 'MOVE HIGHER', meaning_vi: 'tăng lên', collocation: 'climb from X to Y', example: 'The share climbed from 55 to 80 per cent.' }]));
  const items = WL.albumImportItems(al[0]);
  assert.deepStrictEqual([items[0].word, items[0].meaning, items[0].pattern, items[0].cefr], ['climb to', 'tăng lên', 'climb from X to Y', 'B2']);
  const r = WL.importWordsIntoVocab([], items, { album: al[0].album, today: '2027-01-04' });
  assert.strictEqual(C.vocabTierOf(r.vocab[0], C.vocabPathSets({})), 4);
});

t('nạp kho: EVP nối vào tầng 6 và tầng 7, thống kê và nhập album đúng tầng; thiếu file thì tầng 7 trống', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evp-'));
  try {
    assert.deepStrictEqual(WL.pathWordSets(WL.loadWordlistCatalog(null, dir)).cum, []);
    fs.mkdirSync(path.join(dir, 'import', 'wordlists', 'evp'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'import', 'wordlists', 'evp', 'EVP-B2-C1.json'), JSON.stringify(ENTRIES));
    const cat = WL.loadWordlistCatalog(null, dir), p = WL.pathWordSets(cat), sets = C.vocabPathSets(p);
    assert.deepStrictEqual(p.cum.sort(), ['at hand', 'gain ground', 'keep a promise']);
    assert.strictEqual(p.cefr.austere, 'C1');
    assert.strictEqual(C.vocabTierOf({ word: 'at hand' }, sets), 7);
    assert.strictEqual(C.vocabTierOf({ word: 'austere' }, sets), 6);
    const all = Object.keys(p.cefr).map((x, i) => ({ id: 'k' + i, word: x, status: 'known', box: 4 }));
    const st = C.vocabPathStats(all, sets);
    assert.deepStrictEqual([st.open, st.tiers.find(r => r.tier === 7).notImported], [7, 3]);
    const sum = WL.summarizeCatalog(cat, all);
    assert.deepStrictEqual(C.vocabPathImports(sum.albums, st, {}, 10), [C.VOCAB_EVPC_PREFIX + 'B2']);
    assert.ok(C.vocabCefrAlbums(sum.albums, ['C1']).some(a => a.kind === 'evp'), 'tầng 6 nhập được album từ EVP');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

console.log(pass + ' test EVP đạt');
