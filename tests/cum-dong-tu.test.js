// node tests/cum-dong-tu.test.js: nhận cụm động từ trong bài hôm nay (24/12). Câu mẫu trong file này tự viết.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const C = require('../js/core.js');
const P = require('../server/cum-dong-tu.js');
const WL = require('../server/wordlists.js');
const { TASKS } = require('../server/prompts.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

// Vài dòng cùng dạng với file nguồn: [mẫu, nghĩa, mức]
const EVP = [
  ['carry out sth or carry sth out', '', 'B1'], ['give up (sth) or give (sth) up', 'STOP DOING', 'B1'], ['give up', 'STOP TRYING', 'B2'],
  ['take on sth or take sth on', 'ACCEPT', 'B2'], ['take on sth or take sth on', 'BEGIN TO HAVE', 'C1'], ['take off', 'AIRCRAFT', 'A2'], ['take off (sth) or take (sth) off', 'HOLIDAY', 'B2'],
  ['turn down sth/sb or turn sth/sb down', 'REFUSE', 'B2'], ['account for sth', '', 'B2'], ['result in sth', '', 'B2'], ['lead to sth', '', 'B2'], ['go through sth', 'EXPERIENCE', 'B2'], ['go through sth', 'EXAMINE', 'B2'],
  ['look forward to sth/doing sth', '', 'B1'], ['look up sth or look sth up', '', 'B1'], ['look up to sb', '', 'B2'], ['look on sb/sth as sth', '', 'C1'], ['throw yourself into sth', '', 'C1'], ['give in', '', 'B2'], ['make out sth/sb or make sth/sb out', '', 'B2'],
  ['set up sth or set sth up', 'ESTABLISH', 'B2'], ['set off', '', 'B1'], ['take up sth or take sth up', 'SPACE', 'B2'], ['go on', 'CONTINUE', 'B1'], ['go on', 'TALK', 'B2'], ['go by', '', 'B2'], ['fall out', '', 'B2'], ['date from sth', '', 'B2'],
  ['rely on sb/sth', '', 'B2'], ['go back', '', 'B1'], ['focus on sth', '', 'B2'], ['wake up', '', 'A2'], ['hold forth', '', 'C2'], ['call for sb', '', 'B1'], ['sum up (sth) or sum (sth) up', '', 'B2'], ['cut down', '', 'B2'],
].map(([base_word, guideword, level]) => ({ base_word, guideword, level, part_of_speech: 'phrasal verb' }));
const OX = 'B1: work out | in terms of | benefit from\nC1: phase out | bring about | wipe out\nA2: get up';
const PHAVE = ['carry out', 'give up', 'set off', 'go on', 'look up', 'turn down'];
const T = P.pvTable(EVP, OX, PHAVE, { rely: 'B2' }), by = new Map(T.map(r => [r[0], r]));
const pvs = C.prePvTable(T);
const find = s => C.prePvFind(s, pvs).map(h => h.e.k + (h.split ? ' (tách)' : ''));

t('tách mẫu của từ điển: hai dạng, chữ trong ngoặc, hai tiểu từ', () => {
  assert.deepStrictEqual(P.parsePattern('back up sb or back sb up'), [['back', 'up', ['sb']], ['back', ['sb'], 'up']]);
  assert.deepStrictEqual(P.parsePattern('read over/through sth'), [['read', 'over', ['sth']], ['read', 'through', ['sth']]]);
  assert.deepStrictEqual(P.parsePattern('keep (sth) away').map(f => f.filter(x => typeof x === 'string').join(' ')), ['keep away', 'keep away']);
  assert.deepStrictEqual(P.parsePattern('be taken in'), [['taken', 'in']]);
});
t('chọn cụm: có nghĩa B2–C1, hoặc B1 mà nằm trong 150 cụm hay gặp; bỏ cụm dễ, cụm C2, cụm đoán được nghĩa', () => {
  ['carry out', 'give up', 'take on', 'account for', 'set off', 'look up to'].forEach(k => assert.ok(by.has(k), k));
  assert.ok(!by.has('look forward to'), 'chỉ B1 mà không nằm trong 150 cụm thì thôi');
  assert.ok(!by.has('call for') && !by.has('wake up') && !by.has('hold forth'), 'B1 lẻ, A2, C2');
  assert.ok(!by.has('go back') && !by.has('focus on'), 'đoán được nghĩa');
  assert.ok(!by.has('rely on'), 'động từ B2 cộng giới từ: web dạy sẵn rely');
  assert.ok(by.has('bring about') === false && !by.has('in terms of') && !by.has('benefit from'), 'danh sách Oxford chỉ lấy động từ có trong nguồn cụm động từ');
  assert.ok(by.has('take off'), 'take off có nghĩa dễ lẫn nghĩa B2 thì vẫn lấy');
});
t('một dòng trong bảng: mức, gợi ý nghĩa, nghĩa dễ và mẫu dùng', () => {
  assert.deepStrictEqual(by.get('carry out'), ['carry out', 7, ['B1'], [], [], 'carry out sth / carry sth out']);
  assert.deepStrictEqual(by.get('take on').slice(2, 4), [['B2', 'C1'], ['accept', 'begin to have']]);
  assert.deepStrictEqual(by.get('take off').slice(2, 5), [['B2'], ['holiday'], ['aircraft']]);
  assert.strictEqual(by.get('account for')[5], 'account for sth');
  assert.strictEqual(by.get('give up')[5], '', 'vừa có tân ngữ vừa không thì không ghi mẫu');
});
t('nhận cụm viết liền, dạng chia, dạng bất quy tắc, trạng từ chen giữa', () => {
  assert.deepStrictEqual(find('The team carried out a survey of 200 farmers.'), ['carry out']);
  assert.deepStrictEqual(find('She gave up smoking and took on a new role.'), ['give up', 'take on']);
  assert.deepStrictEqual(find('Tourism accounts for a third of the jobs here.'), ['account for']);
  assert.deepStrictEqual(find('Cheap flights have led to noisier towns.'), ['lead to']);
  assert.deepStrictEqual(find('The change resulted largely in higher prices.'), ['result in']);
  assert.deepStrictEqual(find('Research is being CARRIED OUT in two cities.'), ['carry out']);
});
t('nhận cụm bị tân ngữ tách; đại từ thì tiểu từ phải đứng ngay sau', () => {
  assert.deepStrictEqual(find('They turned the offer down after a week.'), ['turn down (tách)']);
  assert.deepStrictEqual(find('The staff could not carry it out in time.'), ['carry out (tách)']);
  assert.deepStrictEqual(find('He looks on his teacher as a friend.'), ['look on as (tách)']);
  assert.deepStrictEqual(find('She threw herself into the new project.'), ['throw into (tách)']);
  assert.deepStrictEqual(find('He threw the ball into the river.'), [], 'throw into chỉ nhận chữ đuôi -self');
  assert.deepStrictEqual(find('Give them the names of people up the road.'), []);
});
t('cụm dài xét trước cụm ngắn', () => {
  assert.deepStrictEqual(find('Children look up to older players.'), ['look up to']);
  assert.deepStrictEqual(find('You can look up a word in the index.'), ['look up']);
});
t('không nhận nhầm: danh từ, giới từ nghĩa thường, số đo, cụm cố định khác', () => {
  ['Answer with the words given in the text.', 'The machine takes up to five minutes to warm up.', 'The drink is best taken on arrival at the hotel.', 'The strongest leads to a new theory came later.',
    'You can go by bus or by train.', 'The box was made out of old wood.', 'We could go on a cruise next summer.', 'A quick set-up is important.', 'They got better results in the second test.', 'The result in the first match was a surprise.',
    'She will not take her health for granted.', 'The only lead to the missing boat was a photo.'].forEach(s => assert.deepStrictEqual(find(s), [], s));
});
t('danh từ số nhiều hay trợ động từ đứng trước thì vẫn là động từ', () => {
  assert.deepStrictEqual(find('Long hours can in turn lead to serious illness.'), ['lead to']);
  assert.deepStrictEqual(find('Coins in this room date from the fifth century.'), ['date from']);
});
t('"make his hair fall out" là fall out, không phải make out', () => { assert.deepStrictEqual(find('Stress may make his hair fall out.'), ['fall out']); });
t('bảng rỗng (server bản cũ, thiếu file nguồn) thì không nhận gì và không lỗi', () => {
  assert.deepStrictEqual(C.prePvFind('They carried out a test.', C.prePvTable(undefined)), []);
  assert.deepStrictEqual(C.prePvFind('They carried out a test.', null), []);
  assert.strictEqual(C.vocabPathSets(null).pvs.by.size, 0);
  assert.deepStrictEqual(P.pvTable([], '', [], {}), []);
  assert.deepStrictEqual(P.loadPvSources(path.join(os.tmpdir(), 'khong-co-thu-muc-nay')), { rows: [], oxford: '' });
});

const cefr = new Map([['survey', 'B2'], ['steady', 'B2'], ['sum', 'B2'], ['decline', 'B2']]), sets = { cefr, ngsl: new Set(['time']), pvs };
t('quét bài: cụm động từ xếp sau từ đơn, kèm câu gốc; động từ của cụm không tính thêm lần nữa', () => {
  const x = C.preMerge([{ t: 'To sum up, the steady decline is over. The team carried out a survey of every farm in the valley.' }], sets);
  assert.deepStrictEqual(x.map(r => r[0]), ['steady', 'decline', 'survey', 'sum up', 'carry out']);
  assert.deepStrictEqual(x[4], ['carry out', 'B1', 'The team carried out a survey of every farm in the valley.', 0, { m: 'carry out sth / carry sth out' }]);
});
t('trang sách: câu có nhiều tên riêng vẫn giữ cụm để AI xét, chỉ là không hiện câu đó', () => {
  const s = 'Zorvan Meek and Quillen Drax turned down the Brellin Cup.', x = C.preMerge([{ t: s, scan: true }], sets).filter(r => r[4]);
  assert.deepStrictEqual(x.map(r => r.slice(0, 4)), [['turn down', 'B2', s, 1]]);
});
t('câu của đề phải giấu; cụm nhiều nghĩa mang theo mức, gợi ý nghĩa và nghĩa dễ', () => {
  const x = C.preMerge([{ t: 'The young engineer took on a very different role in the spring.', an: true }, { t: 'Most of the staff decided to take a few days off in June.', an: true }], sets);
  assert.deepStrictEqual(x[0], ['take on', 'B2', 'The young engineer took on a very different role in the spring.', 1, { l: 'B2–C1', g: ['accept', 'begin to have'], m: 'take on sth / take sth on' }]);
  assert.strictEqual(x[1][0], 'take off');
  assert.deepStrictEqual(x[1][4].d, ['aircraft']);
});
t('bài tự soạn: bỏ dấu in đậm khi lấy chữ', () => {
  assert.strictEqual(C.preJsonText({ t: 'Critics **point out that** it is slow. **en**courage' }), 'Critics point out that it is slow. encourage');
});

const K = '2026-12-24', take = (V, rows) => C.preTake(V, rows, { album: 'A', ref: 'bai:1', today: K, t: 1 });
const ROW = { word: 'carry out', level: 'B1', ctx: 'The team carried out a survey of every farm.', pv: { m: 'carry out sth / carry sth out' } };
t('ghi sổ: cụm mới mang kind pv, từ loại và mẫu dùng; mục có sẵn không bị sửa tại chỗ', () => {
  const a = take([], [ROW])[0];
  assert.strictEqual(a.kind, 'pv'); assert.strictEqual(a.pos, 'phrasal verb'); assert.strictEqual(a.pattern, 'carry out sth / carry sth out'); assert.strictEqual(a.status, 'new'); assert.strictEqual(a.qc, K);
  assert.strictEqual(C.vocabTierOf(a, sets), 5, 'cụm thuộc tầng Phrasal verb');
  const old = Object.freeze({ id: 'x', word: 'carry out', pos: 'phrase', meaning: 'tiến hành', status: 'new', box: 1 }), b = take([old], [ROW])[0];
  assert.strictEqual(b.kind, 'pv'); assert.strictEqual(b.meaning, 'tiến hành'); assert.strictEqual(old.pos, 'phrase');
  const k = take([], [Object.assign({ known: true }, ROW)])[0];
  assert.strictEqual(k.status, 'known'); assert.strictEqual(k.kind, 'pv');
});
t('AI thấy câu không dùng cụm đó: bỏ khỏi các bài có đúng câu ấy, nhớ lại để lần sau không hỏi', () => {
  const s1 = 'We went through the gate at noon.', s2 = 'Many families go through hard times in winter.';
  const pre = { day: K, jobs: [{ key: 'a', words: [['steady', 'B2', 'x'], ['go through', 'B2', s1, 1, {}]] }, { key: 'b', words: [['go through', 'B2', s2, 0, {}]] }] };
  const w = C.prePvLoose({ id: 'g', word: 'go through', status: 'new', kind: 'pv', src: 'truoc-bai', qc: K, de: { ref: 'a' }, context: s1 }, s1), r = C.prePvDrop(pre, [w]);
  assert.deepStrictEqual(r.jobs.map(j => j.words.length), [1, 1]);
  assert.strictEqual(pre.jobs[0].words.length, 2, 'không sửa bản cũ');
  assert.strictEqual(r.jobs[1], pre.jobs[1]);
  assert.strictEqual(C.prePvDrop(pre, []), pre);
  assert.ok(!w.de && !w.context && w.qc === K && w.status === 'new');
  assert.strictEqual(C.preNeed(pre.jobs[0].words[1], w), false, 'câu đã xét rồi thì thôi');
  assert.strictEqual(C.preNeed(pre.jobs[1].words[0], w), true, 'câu khác thì vẫn phải xét');
  assert.strictEqual(C.preStats(pre, [w], K).jobs[0].left.length, 1);
  assert.strictEqual(C.preStats(pre, [w], K).jobs[1].left.length, 1);
  assert.strictEqual(C.prePvLoose({ word: 'go through', src: 'album', de: { ref: 'x' }, context: s2 }, s1).context, s2, 'câu và cờ của nguồn khác thì giữ');
});

t('một bài có cụm ở nhiều câu: câu đầu không phải thì xét tiếp câu sau, hết câu mới bỏ', () => {
  const s1 = 'We went through the gate at noon.', s2 = 'Many families go through hard times in winter.', s3 = 'The bus goes through the old town every hour.';
  const x = C.preMerge([{ t: [s1, s2, s3, 'They went through the wood on foot.'].join(' ') }], sets).find(r => r[0] === 'go through');
  assert.strictEqual(x[2], s1); assert.deepStrictEqual(x[4].c, [s2, s3], 'giữ thêm hai câu');
  assert.strictEqual(C.prePvNext(x, null), x); assert.strictEqual(C.prePvNext(x, { word: 'go through', pvKo: [] }), x, 'chưa xét câu nào thì giữ nguyên');
  const bo = (w, s) => C.prePvLoose(w || { word: 'go through', status: 'new', qc: K }, s), w1 = bo(null, s1), y = C.prePvNext(x, w1);
  assert.deepStrictEqual(y.slice(0, 4), ['go through', 'B2', s2, 1], 'câu sau không hiện cho người học');
  assert.deepStrictEqual(y[4].c, [s3]); assert.deepStrictEqual(x[4].c, [s2, s3], 'không sửa dòng cũ'); assert.ok(C.preNeed(y, w1));
  const w3 = bo(bo(w1, s2), s3);
  assert.strictEqual(C.prePvNext(x, w3), null); assert.strictEqual(C.prePvNext(x, bo(w1, s2))[2], s3);
  const pre = { day: K, jobs: [{ key: 'a', words: [x] }, { key: 'b' }] };
  assert.strictEqual(C.prePvDrop(pre, [w1]).jobs[0].words[0][2], s2); assert.deepStrictEqual(C.prePvDrop(pre, [w3]).jobs[0].words, []);
  // Bài ghép nhiều phần: câu của phần sau cũng giữ, câu được phép hiện thì đứng trước
  const z = C.preMerge([{ t: s1, an: true }, { t: s2 }, { t: s2 + ' ' + s3, an: true }], sets).find(r => r[0] === 'go through');
  assert.deepStrictEqual([z[2], z[3], z[4].c], [s2, 0, [s1, s3]]);
  assert.ok(!('c' in C.preMerge([{ t: s2 }], sets).find(r => r[0] === 'go through')[4]), 'chỉ có một câu thì không ghi thêm');
});

const w = (word, meaning, o) => Object.assign({ id: word, word, meaning, pos: 'phrasal verb', kind: 'pv', status: 'new' }, o);
t('câu điền chỗ trống: bỏ câu có cụm bị tách, dùng câu viết liền', () => {
  const b = C.preBlank(w('turn down', 'từ chối', { context: 'They turned the generous offer down after a week.', examples: [{ en: 'She turned down the job because the pay was low.', vi: 'Cô ấy từ chối.' }] }));
  assert.strictEqual(b.hit, 'turned down');
  assert.strictEqual(C.preBlank(w('turn down', 'từ chối', { context: 'They turned the generous offer down after a week.' })), null);
  assert.strictEqual(C.preFind('They turned the offer down.', 'turn down').split, true);
});
t('lựa chọn cho chỗ trống của cụm: cả bốn là cụm, không có cụm gần nghĩa, sổ chưa có cụm nào vẫn đủ bốn', () => {
  const g = [w('give up', 'từ bỏ')], pool = C.prePool([{ id: 'v1', word: 'reduce', meaning: 'giảm', pos: 'verb', status: 'known' }], g, 0, null, pvs);
  for (let i = 0; i < 40; i++) {
    const ch = C.preChoices(g[0], pool, 'cau', null, g);
    assert.strictEqual(new Set(ch).size, 4);
    assert.ok(ch.includes('give up') && ch.every(x => /\s/.test(x)), ch.join());
    assert.ok(!ch.includes('give in'), 'give in gần nghĩa give up');
  }
});
t('chọn nghĩa của cụm: nhiễu là nghĩa của động từ, không lấy cụm chưa có nghĩa', () => {
  const g = [w('carry out', 'tiến hành')], V = ['giảm mạnh', 'phân loại', 'cảnh báo', 'thuyết phục'].map((m, i) => ({ id: 'v' + i, word: 'verb' + i, meaning: m, pos: 'verb', status: 'known' }));
  const ch = C.preChoices(g[0], C.prePool(V, g, 0, null, pvs), 'nghia', null, g);
  assert.strictEqual(ch.length, 4); assert.ok(ch.includes('tiến hành'));
});
t('từ đơn không bị trộn cụm động từ vào lựa chọn', () => {
  const v = (word, meaning) => ({ id: word, word, meaning, pos: 'verb', status: 'new' }), g = [v('reduce', 'giảm bớt'), w('carry out', 'tiến hành')];
  const V = [v('persuade', 'thuyết phục'), v('classify', 'phân loại'), v('warn', 'cảnh báo')];
  for (let i = 0; i < 20; i++) assert.ok(C.preChoices(g[0], C.prePool(V, g, 0, null, pvs), 'tu', null, g).every(x => !/\s/.test(x)));
});

t('word_pre_batch: AI báo không phải cụm thì trả no; cụm thật phải có câu viết liền', () => {
  const spec = TASKS.word_pre_batch, input = { words: [{ id: 'a', word: 'go through', pv: true, easy: ['pass'], ctx: 'We went through the gate at noon.' }, { id: 'b', word: 'turn down', pv: true, ctx: 'They turned the offer down after a week.' }, { id: 'c', word: 'swift', ctx: 'A swift answer is best.' }] };
  const p = spec.prompt(input);
  assert.ok(p.includes('"pv":true') && p.includes('"easy":["pass"]') && p.includes('"real": false'));
  assert.ok(!spec.prompt({ words: [input.words[2]] }).includes('PHRASAL'), 'lô không có cụm thì không thêm luật');
  const out = spec.validate([
    { id: 'a', word: 'go through', real: false },
    { id: 'b', word: 'turn down', real: true, pos: 'verb', ipa: '/tɜːn daʊn/', meaning_vi: 'từ chối', ex: 'She turned the kind offer down because the pay was low.', ex_vi: 'x' },
    { id: 'c', word: 'swift', real: false, pos: 'adj', meaning_vi: 'nhanh' },
  ], input);
  assert.deepStrictEqual(out[0], { wordId: 'a', word: 'go through', no: true });
  assert.strictEqual(out[1].pos, 'phrasal verb'); assert.strictEqual(out[1].ex, undefined, 'câu có tân ngữ chen giữa thì bỏ');
  assert.strictEqual(out[2].meaning, 'nhanh', 'real chỉ có nghĩa với cụm động từ');
});

t('server gửi bảng cụm kèm các bảng từ; thiếu file nguồn thì bảng rỗng', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cum-')), put = (f, x) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof x === 'string' ? x : JSON.stringify(x)); };
  try {
    assert.deepStrictEqual(WL.summarizeCatalog(WL.loadWordlistCatalog(null, dir), []).path.pvs, []);
    put('import/wordlists/evp/EVP-B2-C1.json', EVP.filter(r => /B2|C1/.test(r.level)));
    const some = WL.summarizeCatalog(WL.loadWordlistCatalog(null, dir), []).path.pvs.map(r => r[0]);
    assert.ok(some.includes('take on') && !some.includes('carry out'), 'chưa có file đủ mức thì dùng tạm phần B2–C1');
    put(P.EVP_PV_FILE, EVP);
    put('wordlists/phrasal-verb-albums.json', { albums: [{ album: C.VOCAB_PV_PREFIX + 'PHaVE 1–6', kind: 'pv', words: PHAVE }] });
    const all = WL.summarizeCatalog(WL.loadWordlistCatalog(null, dir), []).path;
    assert.ok(all.pvs.some(r => r[0] === 'carry out'));
    assert.strictEqual(C.prePvFind('They carried out a test.', C.vocabPathSets(JSON.parse(JSON.stringify(all))).pvs).length, 1, 'qua JSON vẫn dùng được');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

console.log(pass + ' test cụm động từ đạt');
