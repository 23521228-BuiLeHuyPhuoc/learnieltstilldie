// node tests/vocab-tang-5-6.test.js — 19/12: lộ trình từ vựng thêm tầng 5 (phrasal verb: PHaVE + EVP) và tầng 6 (từ B2–C1)
const assert = require('assert');
const C = require('../js/core.js');
const WL = require('../server/wordlists.js');
const PV = require('../server/phrasal-verbs.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

// Văn bản mẫu tự viết theo đúng bố cục của phave-list.pdf (không chép nội dung danh sách)
const PHAVE_SAMPLE = [
  '1. TURN UP  ',
  '1. Arrive somewhere, often late (60%) ',
  'Two of the guests turned up after dinner. ',
  '2. Increase the level of a device, such as ',
  'the sound or the heat (25.5%) ',
  'Could you turn up the radio a little? ',
  ' ',
  '2. ',
  'SET OFF ',
  '1. Start a journey (81.5 %) ',
  'We set off before sunrise. ',
  '',
].join('\n');

const TOPIC = 'Đề tài B1–C2';

t('parsePhaveText: tên xuống dòng, nghĩa nhiều dòng, "81.5 %" có dấu cách, ví dụ dưới mỗi nghĩa', () => {
  const ph = PV.parsePhaveText(PHAVE_SAMPLE);
  assert.deepStrictEqual(ph.map(p => [p.rank, p.pv, p.senses.length]), [[1, 'turn up', 2], [2, 'set off', 1]]);
  assert.deepStrictEqual(ph[0].senses[1], { def: 'Increase the level of a device, such as the sound or the heat', pct: 25.5, example: 'Could you turn up the radio a little?' });
  assert.strictEqual(ph[1].senses[0].pct, 81.5);
  assert.strictEqual(ph[1].senses[0].example, 'We set off before sunrise.');
});

t('evpPvForm và evpPhrasalVerbs: bỏ sb/sth, lấy dạng trước "or", gộp nghĩa, giữ mức thấp nhất', () => {
  assert.strictEqual(PV.evpPvForm('back up sb or back sb up'), 'back up');
  assert.strictEqual(PV.evpPvForm('back up (sth) or back (sth) up'), 'back up');
  assert.strictEqual(PV.evpPvForm('come up with sth'), 'come up with');
  assert.strictEqual(PV.evpPvForm('be/get carried away'), 'be/get carried away');
  const m = PV.evpPhrasalVerbs([
    { base_word: 'back up sb or back sb up', guideword: 'SUPPORT', level: 'C1', part_of_speech: 'phrasal verb' },
    { base_word: 'back up (sth) or back (sth) up', guideword: '', level: 'B2', part_of_speech: 'phrasal verb' },
    { base_word: 'set off', guideword: 'START', level: 'B2', part_of_speech: 'phrasal verb' },
    { base_word: 'abandon', guideword: 'LEAVE', level: 'B2', part_of_speech: 'verb' },
    { base_word: 'get over sth', guideword: '', level: 'C2', part_of_speech: 'phrasal verb' },
  ]);
  assert.deepStrictEqual(Array.from(m.keys()).sort(), ['back up', 'set off']);
  assert.strictEqual(m.get('back up').level, 'B2');
  assert.deepStrictEqual(m.get('back up').guidewords, ['SUPPORT']);
  assert.strictEqual(m.get('back up').patterns[0], 'back up sb or back sb up');
});

t('buildPvAlbums: PHaVE theo tần suất, EVP chỉ thêm cái chưa có; nhập sổ mang kind pv, nghĩa PHaVE và ví dụ; vào tầng 5', () => {
  const ph = PV.parsePhaveText(PHAVE_SAMPLE);
  const evp = [
    { base_word: 'set off', guideword: 'START', level: 'B2', part_of_speech: 'phrasal verb' },
    { base_word: 'carry out sth or carry sth out', guideword: '', level: 'B2', part_of_speech: 'phrasal verb' },
    { base_word: 'rule out sth or rule sth out', guideword: '', level: 'C1', part_of_speech: 'phrasal verb' },
  ];
  const raw = PV.buildPvAlbums(ph, evp);
  assert.deepStrictEqual(raw.map(a => [a.album, a.words]), [
    [C.VOCAB_PV_PREFIX + 'PHaVE 1–2', ['turn up', 'set off']],
    [C.VOCAB_PV_PREFIX + 'EVP B2', ['carry out']],
    [C.VOCAB_PV_PREFIX + 'EVP C1', ['rule out']],
  ]);
  assert.strictEqual(raw[0].info['set off'].cefr, 'B2');
  const albums = WL.normalizeAlbums(raw);
  assert.ok(albums.every(a => a.group === PV.PV_GROUP && a.kind === 'pv'));
  const items = WL.albumImportItems(albums[0]);
  assert.deepStrictEqual(items[0].senses.map(s => s.pct), [60, 25.5]);
  assert.strictEqual(items[0].examples[0].en, 'Two of the guests turned up after dinner.');
  const items2 = WL.albumImportItems(albums[1]);
  assert.strictEqual(items2[0].pattern, 'carry out sth or carry sth out');
  const r = WL.importWordsIntoVocab([], items, { album: albums[0].album, today: '2027-01-04' });
  assert.strictEqual(r.added, 2);
  assert.strictEqual(r.vocab[0].kind, 'pv');
  assert.strictEqual(r.vocab[0].senses.length, 2);
  assert.strictEqual(C.vocabTierOf(r.vocab[0], C.vocabPathSets({})), 5);
  assert.ok(WL.WORDLIST_GROUPS.includes(PV.PV_GROUP));
});

t('pathWordSets: pv theo album phrasal verb, cefr theo album đề tài (mức thấp nhất), bỏ C2', () => {
  const cat = { albums: [
    { album: 'B1 · Nhà cửa', group: TOPIC, level: 'B1', topic: 'nha', words: ['kettle', 'rent'] },
    { album: 'B2 · Kinh tế', group: TOPIC, level: 'B2', topic: 'kinh-te', words: ['inflation', 'rent'] },
    { album: 'C1 · Kinh tế', group: TOPIC, level: 'C1', topic: 'kinh-te', words: ['austerity'] },
    { album: 'C2 · Kinh tế', group: TOPIC, level: 'C2', topic: 'kinh-te', words: ['fiscal drag'] },
    { album: C.VOCAB_PV_PREFIX + 'PHaVE 1–2', group: PV.PV_GROUP, kind: 'pv', words: ['turn up', 'set off'] },
  ] };
  const p = WL.pathWordSets(cat);
  assert.deepStrictEqual(p.pv.sort(), ['set off', 'turn up']);
  assert.deepStrictEqual(p.cefr, { kettle: 'B1', rent: 'B1', inflation: 'B2', austerity: 'C1' });
});

// Lộ trình có đủ 6 tầng
const PATH = { ngsl: ['river'], nawl: ['cohort'], ielts: ['tuition'], func: ['whereas'], pv: ['turn up', 'set off'], cefr: { river: 'B1', kettle: 'B1', rent: 'B1', inflation: 'B2', scarcity: 'B2', austerity: 'C1', cohort: 'C1' } };
const SETS = C.vocabPathSets(PATH);
let seq = 0;
const w = (word, extra) => Object.assign({ id: 'w' + (++seq), word, status: 'new', box: 1, due: '2027-01-04' }, extra || {});

t('vocabTierOf: phrasal verb → 5 (album, kind hoặc chữ), từ có mức B1–C1 → 6, tầng thấp hơn thắng; còn lại Kho', () => {
  assert.strictEqual(C.vocabTierOf(w('turn up'), SETS), 5);
  assert.strictEqual(C.vocabTierOf(w('look into', { kind: 'pv' }), SETS), 5);
  assert.strictEqual(C.vocabTierOf(w('carry out', { album: C.VOCAB_PV_PREFIX + 'EVP B2' }), SETS), 5);
  assert.strictEqual(C.vocabTierOf(w('inflation', { album: 'Công sở (BSL) · nhóm 1' }), SETS), 6);   // theo chữ, không theo album
  assert.strictEqual(C.vocabTierOf(w('austerity'), SETS), 6);
  assert.strictEqual(C.vocabTierOf(w('river'), SETS), 1);
  assert.strictEqual(C.vocabTierOf(w('cohort'), SETS), 2);
  assert.strictEqual(C.vocabTierOf(w('fiscal drag'), SETS), C.VOCAB_TIER_KHO);
  assert.ok(C.vocabNeedsQuick(w('kettle'), 6, SETS) && !C.vocabNeedsQuick(w('inflation'), 6, SETS));
});

t('vocabPathStats: tầng 5–6 đếm chưa nhập không tính từ của tầng thấp hơn; từ B1 tầng 6 chờ hỏi nhanh; Hỏi nhanh tầng 6 chỉ khi đã tới tầng 6', () => {
  const V = [w('kettle'), w('inflation'), w('turn up', { kind: 'pv' })];
  const st = C.vocabPathStats(V, SETS);
  const r5 = st.tiers.find(r => r.tier === 5), r6 = st.tiers.find(r => r.tier === 6);
  assert.deepStrictEqual([r5.pending, r5.notImported], [1, 1]);   // set off chưa nhập
  // tầng 6: kettle (B1, chưa hỏi) + inflation chờ học; chưa nhập: rent, scarcity, austerity (river, cohort thuộc tầng 1, 2)
  assert.deepStrictEqual([r6.pending, r6.unchecked, r6.notImported], [2, 1, 3]);
  assert.strictEqual(st.open, 2);   // tầng 2–4 còn chữ chưa nhập
  assert.strictEqual(st.quickTier, 0);
  // Đi hết tầng 1–5: Hỏi nhanh chuyển sang từ B1 của tầng 6
  const done = ['river', 'cohort', 'tuition', 'whereas', 'turn up', 'set off'].map(x => w(x, { status: 'known', box: 4 }));
  const st2 = C.vocabPathStats(done.concat([w('kettle'), w('inflation')]), SETS);
  assert.deepStrictEqual([st2.open, st2.quickTier, st2.quickCheck], [6, 6, 1]);
  assert.deepStrictEqual(C.vocabQuickList(done.concat([w('kettle'), w('inflation')]), SETS, 6).map(x => x.word), ['kettle']);
  assert.deepStrictEqual(C.vocabQuickList(done.concat([w('kettle')]), SETS, 1), []);
});

t('vocabPathPick tầng 6: B1 đã hỏi nhanh, rồi B2, rồi C1; B1 chưa hỏi không vào bài', () => {
  const done = ['river', 'cohort', 'tuition', 'whereas', 'turn up', 'set off'].map(x => w(x, { status: 'known', box: 4 }));
  const V = done.concat([w('austerity'), w('kettle'), w('rent', { qc: '2027-01-03' }), w('inflation')]);
  const out = C.vocabPathPick(V, { sets: SETS, week: {} }, 10);
  assert.deepStrictEqual(out.map(x => x.word), ['rent', 'inflation', 'austerity']);
  // Tầng 5 trước tầng 6, theo thứ tự trong sổ (thứ tự tần suất PHaVE)
  const V2 = [w('set off', { kind: 'pv' }), w('turn up', { kind: 'pv' }), w('inflation')];
  assert.deepStrictEqual(C.vocabPathPick(V2, { sets: SETS, week: {} }, 2).map(x => x.word), ['set off', 'turn up']);
});

t('vocabPathImports: tầng 5 nhập album phrasal verb kế tiếp; tầng 6 nhập album B2 trước C1, hết từ B1 chờ hỏi thì nhập album B1', () => {
  const albums = [
    { album: C.VOCAB_PV_PREFIX + 'PHaVE 1–25', kind: 'pv', count: 25, inVocab: 25 },
    { album: C.VOCAB_PV_PREFIX + 'PHaVE 26–50', kind: 'pv', count: 25, inVocab: 3 },
    { album: 'C1 · Kinh tế', level: 'C1', topic: 'kinh-te', count: 30, inVocab: 0 },
    { album: 'B2 · Kinh tế', level: 'B2', topic: 'kinh-te', count: 30, inVocab: 0 },
    { album: 'B1 · Nhà cửa', level: 'B1', topic: 'nha', count: 30, inVocab: 0 },
    { album: 'IELTS · Kinh tế', kind: 'ielts', level: 'B2', topic: 'kinh-te', count: 12, inVocab: 12 },
  ];
  const row = (tier, pending, notImported, unchecked) => ({ tier, pending, notImported, unchecked: unchecked || 0 });
  assert.deepStrictEqual(C.vocabPathImports(albums, { open: 5, tiers: [row(5, 2, 40)] }, {}, 10), [C.VOCAB_PV_PREFIX + 'PHaVE 26–50']);
  assert.deepStrictEqual(C.vocabPathImports(albums, { open: 6, tiers: [row(6, 4, 900, 0)] }, {}, 10), ['B2 · Kinh tế', 'B1 · Nhà cửa']);
  // Còn từ B1 chờ hỏi thì chưa nhập album B1; từ B1 chưa hỏi không tính là đủ bài
  assert.deepStrictEqual(C.vocabPathImports(albums, { open: 6, tiers: [row(6, 12, 900, 8)] }, {}, 10), ['B2 · Kinh tế']);
  assert.deepStrictEqual(C.vocabCefrAlbums(albums, ['B2', 'C1']).map(a => a.album), ['B2 · Kinh tế', 'C1 · Kinh tế']);
});

t('prompt học từ mới: phrasal verb có khối hướng dẫn riêng kèm các nghĩa PHaVE, không lẫn khối cụm từ', () => {
  const P = require('../server/prompts.js');
  const out = P.TASKS.word_learn.prompt({ words: [{ id: 'turn-up_phrasalverb', word: 'turn up', kind: 'pv', pos: 'phrasal verb', senses: [{ def: 'Arrive somewhere', pct: 60 }] }] });
  assert.ok(/PHRASAL VERBS/.test(out) && /Arrive somewhere \(60%\)/.test(out));
  assert.ok(!/MULTI-WORD PHRASES/.test(out));
  const out2 = P.TASKS.word_learn.prompt({ words: [{ id: 'x', word: 'account for', kind: 'phrase' }] });
  assert.ok(/MULTI-WORD PHRASES/.test(out2) && !/PHRASAL VERBS/.test(out2));
});

console.log(pass + ' test lộ trình từ vựng tầng 5–6 đạt');
