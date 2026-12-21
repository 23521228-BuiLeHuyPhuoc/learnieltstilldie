// node tests/vocab-path.test.js — Đợt 3: lộ trình từ vựng 4 tầng, Học bài tiếp, Hỏi nhanh tầng 1, tầng 4 cụm chức năng
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const WL = require('../server/wordlists.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const ROOT = path.join(__dirname, '..');

const PATH = { ngsl: ['hunger', 'river', 'basic'], nawl: ['hypothesis', 'empirical', 'cohort'], ielts: ['curriculum', 'tuition', 'emission'], func: ['rise sharply', 'whereas'] };
const SETS = C.vocabPathSets(PATH);
let seq = 0;
const w = (word, extra) => Object.assign({ id: 'w' + (++seq), word, status: 'new', box: 1, due: '2027-01-04' }, extra || {});

t('vocabTierOf: IT → -1, album cụm chức năng → 4, album IELTS → 3, rồi NGSL, NAWL, IELTS, chức năng theo chữ; còn lại Kho', () => {
  assert.strictEqual(C.vocabTierOf(w('pointer', { kind: 'tech' }), SETS), C.VOCAB_TIER_IT);
  assert.strictEqual(C.vocabTierOf(w('river', { kind: 'tech' }), SETS), C.VOCAB_TIER_IT);   // IT thắng mọi tầng
  assert.strictEqual(C.vocabTierOf(w('level off', { album: C.VOCAB_FUNC_PREFIX + 'Tả xu hướng', kind: 'phrase' }), SETS), 4);
  assert.strictEqual(C.vocabTierOf(w('curriculum', { album: C.VOCAB_IELTS_PREFIX + 'Giáo dục' }), SETS), 3);
  // Từ chuyên đề trong album IELTS nhưng ngoài Oxford 5000/OPAL: xếp theo chữ, không khớp tầng nào thì về Kho mở rộng.
  assert.strictEqual(C.vocabTierOf(w('literacy', { album: C.VOCAB_IELTS_PREFIX + 'Giáo dục' }), SETS), C.VOCAB_TIER_KHO);
  assert.strictEqual(C.vocabTierOf(w('cohort', { album: C.VOCAB_IELTS_PREFIX + 'Giáo dục' }), SETS), 2);
  assert.strictEqual(C.vocabTierOf(w('literacy', { album: C.VOCAB_IELTS_PREFIX + 'Giáo dục' }), C.vocabPathSets({})), 3);
  assert.strictEqual(C.vocabTierOf(w('Hunger', { album: 'B1 · Sức khỏe & y tế · phần 1/2' }), SETS), 1);   // theo chữ, không theo album
  assert.strictEqual(C.vocabTierOf(w('empirical', { album: 'IELTS học thuật (NAWL) · nhóm 2' }), SETS), 2);
  assert.strictEqual(C.vocabTierOf(w('tuition'), SETS), 3);
  assert.strictEqual(C.vocabTierOf(w('whereas'), SETS), 4);
  assert.strictEqual(C.vocabTierOf(w('invoice', { album: 'Công sở (BSL) · nhóm 1' }), SETS), C.VOCAB_TIER_KHO);
  assert.strictEqual(C.vocabTierOf(null, SETS), C.VOCAB_TIER_KHO);
});

t('vocabPathStats: đếm chờ học, chưa hỏi nhanh, đang ôn, đã biết, chưa nhập; tầng mở là tầng thấp nhất còn việc', () => {
  const V = [
    w('hunger'), w('river', { qc: '2026-12-20' }), w('basic', { status: 'known', box: 4 }),
    w('hypothesis'), w('empirical', { status: 'learning' }),
    w('curriculum', { album: C.VOCAB_IELTS_PREFIX + 'Giáo dục' }),
    w('pointer', { kind: 'tech' }), w('stack', { kind: 'tech', notNeeded: true }),
    w('invoice'),
  ];
  const st = C.vocabPathStats(V, SETS);
  const r = n => st.tiers.find(x => x.tier === n);
  assert.deepStrictEqual([r(1).pending, r(1).unchecked, r(1).known, r(1).notImported], [2, 1, 1, 0]);
  assert.deepStrictEqual([r(2).pending, r(2).learning, r(2).notImported], [1, 1, 1]);   // cohort chưa có trong sổ
  assert.deepStrictEqual([r(3).pending, r(3).notImported], [1, 2]);
  assert.deepStrictEqual([r(4).pending, r(4).notImported], [0, 2]);
  assert.strictEqual(st.open, 1);
  assert.strictEqual(st.quickCheck, 1);
  assert.strictEqual(st.it.pending, 1);   // từ "không cần học" không tính chờ học
  assert.strictEqual(st.kho.pending, 1);
  // Hết tầng 1 thì mở tầng 2; đi hết thì open = 0
  const st2 = C.vocabPathStats(V.filter(x => C.vocabTierOf(x, SETS) !== 1), SETS);
  assert.strictEqual(st2.open, 2);
  assert.strictEqual(C.vocabPathStats([], C.vocabPathSets({ ngsl: ['a1'] })).open, 0);
});

t('vocabPathPick: 70% tầng đang mở + 30% album tuần, tầng 1 chỉ lấy từ đã hỏi nhanh, thiếu thì bù, bỏ từ đã loại', () => {
  const week = { ielts: C.VOCAB_IELTS_PREFIX + 'Giáo dục', func: C.VOCAB_FUNC_PREFIX + 'Tả xu hướng' };
  const sets = C.vocabPathSets({ ngsl: Array.from({ length: 20 }, (_, i) => 'core' + i), nawl: ['n1', 'n2'], ielts: [], func: [] });
  const V = [];
  for (let i = 0; i < 20; i++) V.push(w('core' + i, i < 15 ? { qc: '2026-12-20' } : {}));   // 15 đã hỏi nhanh, 5 chưa
  for (let i = 0; i < 4; i++) V.push(w('edu' + i, { album: week.ielts }));
  for (let i = 0; i < 4; i++) V.push(w('fn' + i, { album: week.func, kind: 'phrase' }));
  V.push(w('n1'), w('n2'));
  V.push(w('done', { album: week.ielts, status: 'learning' }));
  const pick = C.vocabPathPick(V, { sets, week }, 10);
  assert.strictEqual(pick.length, 10);
  const tiers = pick.map(x => C.vocabTierOf(x, sets));
  assert.strictEqual(tiers.filter(x => x === 1).length, 7);
  assert.strictEqual(pick.filter(x => x.album === week.ielts || x.album === week.func).length, 3);
  assert.ok(pick.some(x => x.album === week.ielts) && pick.some(x => x.album === week.func), 'từ tuần xen kẽ chủ đề và cụm chức năng');
  assert.ok(pick.every(x => C.isPendingNewWord(x)), 'chỉ lấy từ chờ học');
  assert.ok(pick.filter(x => C.vocabTierOf(x, sets) === 1).every(x => x.qc), 'tầng 1 phải qua hỏi nhanh');
  // Loại trừ id đã có trong lượt, và lấy bù khi tầng mở thiếu
  const excl = new Set(pick.map(x => x.id));
  const more = C.vocabPathPick(V, { sets, week }, 12, excl);
  assert.ok(more.every(x => !excl.has(x.id)));
  assert.strictEqual(more.length, 12);   // 8 tầng 1 còn lại + bù từ album tuần và tầng 2
  // Chọn học (wantLearn) đi trước
  const V2 = [w('core0', { qc: 'x' }), w('core1', { qc: 'x', wantLearn: true })];
  assert.strictEqual(C.vocabPathPick(V2, { sets, week }, 1)[0].word, 'core1');
  assert.deepStrictEqual(C.vocabPathPick(V2, { sets, week }, 0), []);
});

t('vocabPathImports: nhập album tuần chưa đủ, và album kế của tầng mở khi tầng đó thiếu từ', () => {
  const albums = [
    { album: C.VOCAB_IELTS_PREFIX + 'Giáo dục', kind: 'ielts', topic: 'education', count: 12, inVocab: 3 },
    { album: C.VOCAB_IELTS_PREFIX + 'Môi trường', kind: 'ielts', topic: 'environment', count: 12, inVocab: 0 },
    { album: C.VOCAB_FUNC_PREFIX + 'Tả xu hướng', kind: 'func', count: 10, inVocab: 10 },
    { album: 'IELTS học thuật (NAWL) · nhóm 1', group: 'Học thuật (IELTS)', count: 100, inVocab: 100 },
    { album: 'IELTS học thuật (NAWL) · nhóm 2', group: 'Học thuật (IELTS)', count: 100, inVocab: 12 },
  ];
  const week = { ielts: albums[0].album, func: albums[2].album };
  const st = { open: 2, tiers: [{ tier: 1, pending: 0, notImported: 0 }, { tier: 2, pending: 4, notImported: 88 }] };
  assert.deepStrictEqual(C.vocabPathImports(albums, st, week, 10), [albums[0].album, 'IELTS học thuật (NAWL) · nhóm 2']);
  // Tầng mở còn đủ từ thì chỉ nhập album tuần
  const st2 = { open: 2, tiers: [{ tier: 2, pending: 40, notImported: 88 }] };
  assert.deepStrictEqual(C.vocabPathImports(albums, st2, week, 10), [albums[0].album]);
  // Tầng 1 không bao giờ nhập thêm
  const st3 = { open: 1, tiers: [{ tier: 1, pending: 2, notImported: 0 }] };
  assert.deepStrictEqual(C.vocabPathImports(albums, st3, {}, 10), []);
});

t('vocabPathWeek: album IELTS theo chủ đề tuần, cụm chức năng xoay vòng theo tuần', () => {
  const albums = [
    { album: 'IELTS · Giáo dục', kind: 'ielts', topic: 'education', topicVi: 'Giáo dục' },
    { album: 'Cụm chức năng · Tả xu hướng', kind: 'func', funcVi: 'Tả xu hướng' },
    { album: 'Cụm chức năng · So sánh', kind: 'func', funcVi: 'So sánh' },
  ];
  const a = C.vocabPathWeek(albums, 'education', '2027-01-04');
  assert.deepStrictEqual(a, { ielts: 'IELTS · Giáo dục', ieltsVi: 'Giáo dục', func: 'Cụm chức năng · Tả xu hướng', funcVi: 'Tả xu hướng' });
  assert.strictEqual(C.vocabPathWeek(albums, 'education', '2027-01-11').func, 'Cụm chức năng · So sánh');
  assert.strictEqual(C.vocabPathWeek(albums, 'nope', '2027-01-04').ielts, '');
});

t('Hỏi nhanh: chỉ từ tầng 1 chờ học chưa hỏi; Chưa biết ghi qc, Biết rồi vào hộp 4', () => {
  const V = [w('hunger'), w('river', { qc: '2026-12-19' }), w('basic', { notNeeded: true }), w('hypothesis'), w('pointer', { kind: 'tech' })];
  assert.deepStrictEqual(C.vocabQuickList(V, SETS).map(x => x.word), ['hunger']);
  const u = C.markQuickUnknown(V[0], '2026-12-20');
  assert.strictEqual(u.qc, '2026-12-20');
  assert.ok(C.isPendingNewWord(u));
  assert.strictEqual(V[0].qc, undefined, 'không sửa từ gốc');
  const k = C.markWordKnown(V[0], '2026-12-20');
  assert.strictEqual(k.status, 'known');
  assert.strictEqual(k.box, 4);
  assert.deepStrictEqual(C.vocabQuickList([u, k], SETS), []);
});

t('Kế hoạch ngày: bước học từ mới IELTS mở thẳng lộ trình', () => {
  const steps = C.dailyPlan('2027-01-04', { vocab: [w('hunger', { qc: 'x' })], state: {}, settings: {} });
  const st = (steps || []).find(s => s.kind === 'vocab_new');
  assert.ok(st, 'có bước học từ mới');
  assert.ok(st.href.indexOf('album=' + encodeURIComponent(C.VOCAB_PATH_KEY)) > 0, st.href);
});

t('routeSpace: trang và game từ IT thuộc Sự nghiệp, lộ trình thuộc IELTS', () => {
  assert.strictEqual(C.routeSpace('#/tu-vung?scope=tech&tab=moi'), 'career');
  assert.strictEqual(C.routeSpace('#/tu-vung/hoc-moi?album=__tech__'), 'career');
  assert.strictEqual(C.routeSpace('#/tu-vung/luot-nhanh?album=' + encodeURIComponent('Phỏng vấn IT · DSA: cấu trúc dữ liệu')), 'career');
  assert.strictEqual(C.routeSpace('#/tu-vung/hoc-moi?album=' + C.VOCAB_PATH_KEY), 'ielts');
  assert.strictEqual(C.routeSpace('#/tu-vung/hoi-nhanh'), 'ielts');
  assert.strictEqual(C.routeSpace('#/tu-vung/lat-the?scope=all'), 'ielts');
});

t('server: album cụm chức năng, nhóm riêng, nhập vào sổ mang sẵn nghĩa và ví dụ; path gửi kèm danh sách tầng', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/wordlists/function-phrases.json'), 'utf8'));
  const built = WL.buildFuncAlbums(doc);
  assert.strictEqual(built.length, doc.functions.length);
  assert.strictEqual(built.reduce((s, a) => s + a.words.length, 0), doc.items.length);
  const fnAlb = WL.normalizeAlbums(built)[0];
  assert.strictEqual(fnAlb.group, WL.FUNC_GROUP);
  assert.strictEqual(fnAlb.kind, 'func');
  assert.ok(fnAlb.album.startsWith(C.VOCAB_FUNC_PREFIX));
  const items = WL.albumImportItems(fnAlb);
  assert.strictEqual(items[0].kind, 'phrase');
  assert.ok(items[0].meaning && items[0].pattern && items[0].examples[0].en);
  const r = WL.importWordsIntoVocab([], items, { album: fnAlb.album, today: '2027-01-04' });
  assert.strictEqual(r.added, items.length);
  assert.strictEqual(C.vocabTierOf(r.vocab[0], C.vocabPathSets({})), 4);
  assert.ok(r.vocab[0].use_vi, 'lưu ý cách dùng vào sổ');
  // path: NGSL / NAWL theo nhóm kho cũ, IELTS và chức năng theo kind
  const cat = { albums: [
    { album: 'Cốt lõi (NGSL) · nhóm 1', group: 'Nền tảng (dễ)', words: ['River', 'hunger'] },
    { album: 'IELTS học thuật (NAWL) · nhóm 1', group: 'Học thuật (IELTS)', words: ['cohort'] },
    { album: 'IELTS · Giáo dục', group: 'IELTS 20 chủ đề', kind: 'ielts', words: ['curriculum', 'pedagogy'], pathWords: ['curriculum'] },
    fnAlb,
    { album: 'Công sở (BSL) · nhóm 1', group: 'Kinh doanh & công sở', words: ['invoice'] },
  ] };
  const p = WL.pathWordSets(cat);
  assert.deepStrictEqual(p.ngsl.sort(), ['hunger', 'river']);
  assert.deepStrictEqual(p.nawl, ['cohort']);
  assert.deepStrictEqual(p.ielts, ['curriculum']);
  assert.strictEqual(p.func.length, fnAlb.words.length);
  const sum = WL.summarizeCatalog(cat, []);
  assert.ok(sum.path && Array.isArray(sum.path.ngsl));
});

t('newWordNeedsPrecheck: từ chờ học chưa hỏi biết/chưa biết thì hỏi trước; đã hỏi, đã chọn học, từ IT, từ đã học thì không', () => {
  assert.strictEqual(C.newWordNeedsPrecheck(w('existence', { de: { skill: 'reading' } })), true);   // từ trong đề chưa qua Hỏi nhanh
  assert.strictEqual(C.newWordNeedsPrecheck(w('habitat', { album: C.VOCAB_IELTS_PREFIX + 'Động vật' })), true);
  assert.strictEqual(C.newWordNeedsPrecheck(w('wound', { qc: '2026-12-21' })), false);   // đã bấm Chưa biết
  assert.strictEqual(C.newWordNeedsPrecheck(w('rival', { wantLearn: true })), false);    // đã chọn học ở Lướt nhanh
  assert.strictEqual(C.newWordNeedsPrecheck(w('pointer', { kind: 'tech' })), false);
  assert.strictEqual(C.newWordNeedsPrecheck(w('tribe', { status: 'known', box: 4 })), false);
  assert.strictEqual(C.newWordNeedsPrecheck(w('era', { status: 'learning' })), false);
  assert.strictEqual(C.newWordNeedsPrecheck(w('dub', { notNeeded: true })), false);
  assert.strictEqual(C.newWordNeedsPrecheck(null), false);
});

t('newWordReadyForCard: kho soạn sẵn chỉ soạn từ chờ học đã biết là cần học', () => {
  assert.strictEqual(C.newWordReadyForCard(w('wound', { qc: '2026-12-21' })), true);
  assert.strictEqual(C.newWordReadyForCard(w('rival', { wantLearn: true })), true);
  assert.strictEqual(C.newWordReadyForCard(w('pointer', { kind: 'tech' })), true);
  assert.strictEqual(C.newWordReadyForCard(w('existence', { de: { skill: 'reading' } })), false);
  assert.strictEqual(C.newWordReadyForCard(w('era', { status: 'learning', qc: '2026-12-21' })), false);
  assert.strictEqual(C.newWordReadyForCard(w('dub', { qc: '2026-12-21', notNeeded: true })), false);
});

t('newWordPrecheckIndex: tìm từ cần hỏi từ vị trí from, đọc bản mới nhất trong sổ', () => {
  const a = w('alien'), b = w('crawl', { qc: '2026-12-21' }), c = w('isolate');
  const q = [a, b, c];
  assert.strictEqual(C.newWordPrecheckIndex(q, 0), 0);
  assert.strictEqual(C.newWordPrecheckIndex(q, 1), 2);
  assert.strictEqual(C.newWordPrecheckIndex(q, 3), -1);
  // Hàng đợi còn bản cũ của alien, trong sổ alien đã bấm Chưa biết (qc) và isolate đã học xong
  const live = new Map([[a.id, C.markQuickUnknown(a, '2026-12-21')], [c.id, Object.assign({}, c, { status: 'learning' })]]);
  assert.strictEqual(C.newWordPrecheckIndex(q, 0, x => live.get(x.id) || x), -1);
  assert.strictEqual(C.newWordPrecheckIndex([], 0), -1);
  assert.strictEqual(C.newWordPrecheckIndex(null, 0), -1);
});

t('Kho thật: có 4 album cụm chức năng trong nhóm riêng', () => {
  const cat = WL.loadWordlistCatalog(ROOT, null);
  const fa = cat.albums.filter(a => a.kind === 'func');
  assert.strictEqual(fa.length, 4);
  assert.ok(fa.every(a => a.group === WL.FUNC_GROUP && a.words.length >= 8));
  assert.ok(WL.WORDLIST_GROUPS.includes(WL.FUNC_GROUP));
});

console.log(pass + ' test lộ trình từ vựng Đợt 3 đạt');
