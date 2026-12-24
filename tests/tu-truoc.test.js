// node tests/tu-truoc.test.js: học từ B2–C1 trước khi làm bài (24/12)
const assert = require('assert');
const C = require('../js/core.js');
const { createReader, khoang } = require('../server/chu-trang.js');
const fs = require('fs'), os = require('os'), path = require('path');

let pass = 0;
const jobs = [];
function t(name, fn) { jobs.push(Promise.resolve().then(fn).then(() => { pass++; }, e => { console.error('✗', name, '\n ', e.message); process.exitCode = 1; })); }
const cefr = new Map([['increase', 'B1'], ['sharply', 'C1'], ['fluctuate', 'C1'], ['proportion', 'B2'], ['decline', 'B2'], ['ban', 'B2'], ['hang', 'B1'], ['harbour', 'C1'], ['steady', 'B2'], ['household', 'B2'], ['approximately', 'B2'], ['gradual', 'C1'], ['find', 'A1'], ['found', 'C1']]);
const sets = { cefr, ngsl: new Set(['time']) };
const W = (word, o) => Object.assign({ id: word + '_x', word, pos: '', meaning: '', status: 'new', box: 1, n: 0, ok: 0, lapses: 0 }, o);
const K = '2026-12-24';
const words = xs => xs.map(x => x.word);

t('chữ trang sách: nối dòng của cùng đoạn, gỡ gạch nối cuối dòng, tiêu đề đứng riêng', () => {
  const p = C.preParas('UNIT 2 Graphs\nThe proportion of house-\nholds with a car rose steadily between 1990\nand 2000. It then fell.\n\nExercise 1');
  assert.deepStrictEqual(p, ['UNIT 2 Graphs', 'The proportion of households with a car rose steadily between 1990 and 2000. It then fell.', 'Exercise 1']);
});
t('nhận ra câu tiếng Việt, không nhầm câu tiếng Anh có một chữ có dấu', () => {
  assert.ok(C.preIsVi('Dùng khi số liệu tăng'));
  assert.ok(C.preIsVi('có thì là'));
  assert.ok(!C.preIsVi('They met in a café near the harbour.'));
});
t('bài học trộn tiếng Việt: lấy từ trong ngoặc, không nhận nhầm "ban", "hang"', () => {
  const x = C.preScan(['Ban đầu dùng "decline sharply" khi số liệu giảm mạnh trong hang động. Câu có fluctuate thì khác.'], sets);
  assert.deepStrictEqual(words(x), ['decline', 'sharply', 'fluctuate']);
  assert.strictEqual(x[2].ctx, '', 'câu trộn tiếng Việt không dùng làm câu gốc');
});
t('câu tiếng Anh thuần vẫn nhận "ban" và giữ câu gốc', () => {
  const x = C.preScan(['The city introduced a ban on cars in the old harbour.'], sets);
  assert.deepStrictEqual(words(x), ['ban', 'harbour']);
  assert.strictEqual(x[0].ctx, 'The city introduced a ban on cars in the old harbour.');
});
t('mỗi từ một lần dù chia nhiều dạng; từ dạng quá khứ của động từ cơ bản thì bỏ', () => {
  const x = C.preScan(['Prices declined slowly. They found that prices decline every year. The decline was gradual and quite steady.'], sets);
  assert.deepStrictEqual(words(x), ['decline', 'gradual', 'steady']);
});
t('gộp từ của một bài: câu của đề và lời thoại phải giấu, có câu xem được thì dùng câu đó', () => {
  const x = C.preMerge([{ t: 'The boat left the harbour at nine. A steady wind blew all day.', an: true }, { t: 'The old harbour is now a busy market.' }, { t: '' }], sets);
  assert.deepStrictEqual(x, [['harbour', 'C1', 'The old harbour is now a busy market.'], ['steady', 'B2', 'A steady wind blew all day.', 1]]);
});
t('câu quá dài: cắt một đoạn quanh từ đó, không cắt mất từ', () => {
  const long = 'This is a very long sentence about nothing in particular that keeps going '.repeat(5) + 'and then the harbour appears near the end of it all.';
  const x = C.preScan([long], sets);
  assert.ok(x[0].ctx.includes('harbour') && x[0].ctx.length <= 245 && x[0].ctx.startsWith('…'), x[0].ctx);
});
t('tiêu đề ngắn không dùng làm câu gốc', () => { assert.strictEqual(C.preScan(['Household proportion'], sets)[0].ctx, ''); });
t('lời thoại cả đề: chỉ lấy đúng Part, không thấy tiêu đề thì giữ nguyên', () => {
  const all = 'SECTION 1\nalpha\nSECTION 2\nbeta harbour\nSECTION 3\ngamma';
  assert.strictEqual(C.preCutPart(all, 2).trim(), 'SECTION 2\nbeta harbour');
  assert.strictEqual(C.preCutPart(all, 3), 'SECTION 3\ngamma');
  assert.strictEqual(C.preCutPart('không có tiêu đề', 2), 'không có tiêu đề');
  assert.strictEqual(C.preCutPart(all, 0), all);
  assert.strictEqual(C.preCutPart('PART 2\nmột\nPART 2 (tiếp)\nhai\nPART 3\nba', 2), 'PART 2\nmột\nPART 2 (tiếp)\nhai\n');
});
t('đọc chữ trong JSON của bài: bỏ mã, nguồn, đáp án và lời giải', () => {
  const s = C.preJsonText({ id: 'harbour', title: 'Steady growth', sources: [{ label: 'decline' }], qs: [{ q: 'A household budget', a: 'proportion', why: 'gradual' }], lines: [['A', 'Hello there']] });
  assert.strictEqual(s, 'Steady growth\n\nA household budget\n\nHello there');
});
t('từ còn phải học: chưa có trong sổ hoặc chờ học; đã biết, đang học, không cần học, đã học nhanh thì thôi', () => {
  const V = [W('decline', { status: 'known' }), W('steady', { status: 'learning' }), W('ban', { notNeeded: true }), W('harbour', { pre: '2026-12-20' }), W('gradual'), W('sharply', { qc: K }), W('household', { kind: 'tech' })];
  const pre = { day: K, jobs: [{ key: 'a', words: [['decline', 'B2'], ['steady', 'B2'], ['ban', 'B2'], ['harbour', 'C1'], ['gradual', 'C1']] }, { key: 'b', words: [['gradual', 'C1'], ['sharply', 'C1'], ['household', 'B2']] }, { key: 'c' }] };
  const s = C.preStats(pre, V, K);
  assert.deepStrictEqual(s.jobs.map(j => j.left.map(x => x[0])), [['gradual'], ['gradual', 'sharply', 'household'], []]);
  assert.deepStrictEqual([s.left, s.ask, s.done, s.total, s.ready], [3, 2, 0, 3, false], 'mỗi từ đếm một lần; từ đã hỏi biết hay chưa thì không hỏi lại');
  assert.deepStrictEqual(C.preStats(pre, V, '2026-12-25').jobs, [], 'danh sách của hôm qua không tính cho hôm nay');
});
t('ghi kết quả lướt: biết rồi vào hộp 4 hẹn xa, chưa biết vào sổ kèm câu gốc và không hỏi lại', () => {
  const V = C.preTake([W('gradual')], [{ word: 'gradual', level: 'C1', ctx: 'A gradual change took place here.' }, { word: 'decline', level: 'B2', known: true }, { word: 'steady', level: 'B2', ctx: 'A steady rise was seen in May.' }], { album: 'Từ trong đề · Thử', today: K, t: 5 });
  const by = Object.fromEntries(V.map(w => [w.word, w]));
  assert.strictEqual(V.length, 3);
  assert.deepStrictEqual([by.gradual.qc, by.gradual.context, by.gradual.status, !!by.gradual.de], [K, 'A gradual change took place here.', 'new', true]);
  assert.deepStrictEqual([by.decline.status, by.decline.box, by.decline.pre], ['known', 4, K]);
  const d = C.diffDays(K, by.decline.due);
  assert.ok(d >= 30 && d <= 90, 'hẹn kiểm lại sau ' + d + ' ngày');
  assert.deepStrictEqual([by.steady.status, by.steady.qc, by.steady.cefr, by.steady.pre], ['new', K, 'B2', undefined]);
  assert.strictEqual(C.preStats({ day: K, jobs: [{ key: 'x', words: [['decline'], ['steady'], ['gradual']] }] }, V, K).ask, 0);
});
t('từ đã qua học nhanh vẫn là từ chờ học và đứng đầu bài Học từ mới', () => {
  let V = C.preTake([W('ban')], [{ word: 'steady', level: 'B2', ctx: '' }], { album: 'x', today: K, t: 9 });
  const i = V.findIndex(w => w.word === 'steady');
  V[i] = C.preDone(V[i], K);
  assert.ok(C.isPendingNewWord(V[i]) && !C.isLearnedWord(V[i]));
  assert.strictEqual(C.vocabPathPick(V, { sets: C.vocabPathSets(null) }, 1)[0].word, 'steady');
  assert.strictEqual(C.preStats({ day: K, jobs: [{ key: 'x', words: [['steady']] }] }, V, K).left, 0);
});
t('nghĩa AI soạn: chỉ điền chỗ trống, không đè nghĩa có sẵn', () => {
  const a = C.preGloss(W('steady'), { meaning: 'đều đặn', pos: 'adj', ipa: '/ˈstedi/', ex: 'We made steady progress.', ex_vi: 'Chúng tôi tiến bộ đều.' });
  assert.deepStrictEqual([a.meaning, a.pos, a.ipa, a.examples], ['đều đặn', 'adj', '/ˈstedi/', [{ en: 'We made steady progress.', vi: 'Chúng tôi tiến bộ đều.' }]]);
  assert.strictEqual(C.preGloss(W('steady', { meaning: 'ổn định' }), { meaning: 'đều đặn' }).meaning, 'ổn định');
});
t('câu điền từ: che cả dạng chia, ưu tiên câu của bài; không có câu thì hỏi từ nghĩa', () => {
  const b = C.preBlank(W('decline', { context: 'The number of visitors declined sharply in May.' }));
  assert.deepStrictEqual([b.before, b.hit, b.after], ['The number of visitors ', 'declined', ' sharply in May.']);
  assert.strictEqual(C.preBlank(W('decline', { examples: [{ en: 'No such word here at all.' }] })), null);
  assert.deepStrictEqual(C.preKinds(W('decline')), ['nghia', 'tu']);
  assert.deepStrictEqual(C.preFind('They ruled out the plan', 'rule out'), { i: 5, hit: 'ruled out' });
});
t('lựa chọn: bốn ý khác nhau, không có từ cùng gốc hay trùng nghĩa với đáp án', () => {
  const pool = [W('decline', { meaning: 'giảm, sụt giảm', pos: 'verb' }), W('declining', { meaning: 'đang đi xuống', pos: 'adj' }), W('drop', { meaning: 'giảm', pos: 'verb' }), W('ban', { meaning: 'cấm', pos: 'verb' }), W('steady', { meaning: 'đều đặn', pos: 'adj' }), W('household', { meaning: 'hộ gia đình', pos: 'noun' }), W('harbour', { meaning: 'bến cảng', pos: 'noun' })];
  for (let i = 0; i < 20; i++) {
    const a = C.preChoices(pool[0], pool, 'nghia');
    assert.strictEqual(new Set(a).size, 4);
    assert.ok(a.includes('giảm, sụt giảm') && !a.includes('giảm') && !a.includes('đang đi xuống') && a.includes('cấm'), a.join(' | '));
    const b = C.preChoices(pool[0], pool, 'cau');
    assert.ok(b.includes('decline') && !b.includes('declining') && !b.includes('drop'), b.join(' | '));
  }
});
t('số phút: từ chưa hỏi thì chỉ tính phần chưa biết', () => {
  assert.strictEqual(C.preMinutes(0, 0), 0);
  assert.strictEqual(C.preMinutes(100, 0, 0.5), 30);
  assert.strictEqual(C.preMinutes(100, 100, 0.5), 20);
  assert.strictEqual(C.preMinutes(1, 1, 0.5), 1);
});

// ----- server: chữ từng trang sách -----
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tram-thu-chu-'));
const F = { file: 'x.pdf', rel: 'a/x.pdf', size: 10, mtime: 1 };
const fakePy = (log, o) => async ([file, a, b, dir]) => {
  log.push(a + '-' + b);
  const trang = {};
  for (let i = Number(a); i <= Math.min(o.n, Number(b)); i++) {
    const scan = (o.scan || []).includes(i);
    if (scan) fs.writeFileSync(path.join(dir, 'p' + i + '.png'), 'x');
    trang[i] = { t: scan ? '' : 'chữ ' + i, a: scan ? 'p' + i + '.png' : '' };
  }
  return { ok: true, out: JSON.stringify({ n: o.n, trang }) };
};
const fakeOcr = log => async dir => { log.push('ocr'); fs.readdirSync(dir).filter(f => f.endsWith('.png')).forEach(f => fs.writeFileSync(path.join(dir, f.replace('.png', '.txt')), 'nhận ' + f)); return { ok: true }; };
t('đọc chữ: trang scan nhờ nhận chữ, đọc rồi thì nhớ, chỉ đọc trang còn thiếu, không vượt số trang của file', async () => {
  const dir = tmpDir(), log = [];
  const R = createReader({ dir, py: fakePy(log, { n: 12, scan: [3] }), ocr: fakeOcr(log) });
  const a = await R.read(F, 2, 4);
  assert.deepStrictEqual(a, { n: 12, from: 2, to: 4, trang: { 2: 'chữ 2', 3: 'nhận p3.png', 4: 'chữ 4' } });
  await R.read(F, 2, 4);
  assert.deepStrictEqual(log, ['2-4', 'ocr']);
  const b = await R.read(F, 3, 20);
  assert.strictEqual(b.to, 12);
  assert.deepStrictEqual(Object.keys(b.trang).map(Number), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  // Mở lại server: đọc từ file đã nhớ; sách đổi giờ sửa thì đọc lại
  const log2 = [], R2 = createReader({ dir, py: fakePy(log2, { n: 12 }), ocr: fakeOcr(log2) });
  await R2.read(F, 2, 12);
  assert.deepStrictEqual(log2, []);
  await R2.read(Object.assign({}, F, { mtime: 2 }), 2, 3);
  assert.deepStrictEqual(log2, ['2-3']);
  fs.rmSync(dir, { recursive: true });
});
t('đọc chữ: máy không nhận được chữ trang scan thì trả phần đọc được kèm lý do, lần sau thử lại', async () => {
  const dir = tmpDir(), log = [];
  const R = createReader({ dir, py: fakePy(log, { n: 9, scan: [2] }), ocr: async () => ({ ok: false, missing: true, reason: 'không có bộ nhận chữ' }) });
  const a = await R.read(F, 1, 3);
  assert.deepStrictEqual(Object.keys(a.trang), ['1', '3']);
  assert.ok(/không có bộ nhận chữ/.test(a.loi) && a.thieu);
  const n = log.length;
  await R.read(F, 1, 3);
  assert.strictEqual(log.length, n + 1);
  fs.rmSync(dir, { recursive: true });
});
t('đọc chữ: máy không có Python thì báo lý do, không ném lỗi; hỏi cùng lúc thì đọc lần lượt', async () => {
  const dir = tmpDir();
  const R = createReader({ dir, python: 'khong-co-python-tram-hoc' });
  const a = await R.read(F, 1, 2);
  assert.ok(a.thieu && /python/i.test(a.loi), a.loi);
  let cung = 0, max = 0;
  const log = [], py = fakePy(log, { n: 50 });
  const R2 = createReader({ dir, py: async x => { cung++; max = Math.max(max, cung); await new Promise(r => setTimeout(r, 5)); cung--; return py(x); }, ocr: fakeOcr(log) });
  await Promise.all([R2.read(F, 1, 3), R2.read(F, 1, 3), R2.read(F, 2, 5)]);
  assert.strictEqual(max, 1);
  assert.deepStrictEqual(log, ['1-3', '4-5'], 'trang vừa đọc xong thì việc xếp sau dùng luôn');
  fs.rmSync(dir, { recursive: true });
});
t('khoảng trang hỏi sai vẫn ra khoảng hợp lệ', () => {
  assert.deepStrictEqual(khoang(0, 0), [1, 1]);
  assert.deepStrictEqual(khoang(5, 2), [5, 5]);
  assert.deepStrictEqual(khoang(1, 999), [1, 40]);
});

// ----- Bổ sung 24/12: chữ PDF, từ ghép, từ riêng, câu mẫu, nhiễu -----
const cefr2 = new Map([['project', 'B2'], ['cinema', 'C1'], ['housing', 'B2'], ['misleading', 'C1'], ['rat', 'B2'], ['rating', 'B2'], ['premise', 'C1'], ['premises', 'C1'], ['long term', 'B2'], ['climate', 'B2'], ['climate change', 'B2'],
  ['set up', 'C1'], ['long time', 'C1'], ['native speaker', 'B2'], ['criticize', 'B2'], ['household', 'B2'], ['harbour', 'C1'], ['ban', 'B2'], ['steady', 'B2']]);
const ngsl2 = 'the was and people were happy there this they are time difficult offer help house rate near about plan for old from with city near market busy very that have'.split(' ');
const sets2 = { cefr: cefr2, ngsl: new Set(ngsl2) };
t('chữ PDF bị tách ở ff, fi, Th thì nối lại; hai từ rời có thật thì không nối', () => {
  assert.strictEqual(C.preJoin('Th is is diff icult, they off er help.', sets2), 'This is difficult, they offer help.');
  assert.strictEqual(C.preJoin('They cut off old trees.', sets2), 'They cut off old trees.');
});
t('mục đánh số, gạch đầu dòng và nhãn a, b là đoạn riêng, bỏ nhãn', () => {
  assert.deepStrictEqual(C.preParas('1 a steady job\n2 a household budget\n• the old harbour.\na The graph shows a ban\nin a small city.\nIt was in\na Canadian city.'), ['a steady job', 'a household budget', 'the old harbour.', 'The graph shows a ban in a small city.', 'It was in a Canadian city.']);
});
t('trang scan mờ: câu đọc rõ thì lấy hết, câu hỏng chỉ nhận chữ dài', () => {
  const rac = 'xqz wrt plk ban mnb vcx lkj hgf dsa poi uyt household rew qwe asd zxc vbn mko nji bhu vgy cft xdr zse';
  const x = C.preScan([(rac + '. ').replace(/^x/, 'X').repeat(3) + '\n\nThe old harbour was near the city and the people were happy there.'], sets2, { scan: true });
  assert.deepStrictEqual(words(x).sort(), ['harbour', 'household']);
  assert.strictEqual(x.find(w => w.word === 'household').ctx, '');
});
t('từ dễ mà bảng ghi B2–C1 thì bỏ; "housing", "rating", "premises" là từ riêng, không đưa về house, rat, premise', () => {
  assert.deepStrictEqual(words(C.preScan(['The project is about housing near the cinema, and the rating was misleading. They left the premises.'], sets2)), ['housing', 'rating', 'misleading', 'premises']);
});
t('từ ghép lấy cả cụm; cụm kết bằng giới từ chỉ nhận khi có gạch nối', () => {
  assert.deepStrictEqual(words(C.preScan(['We need a long-term plan for climate change. The climate is steady.'], sets2)), ['long-term', 'climate change', 'climate', 'steady']);
  assert.deepStrictEqual(words(C.preScan(['They set up a market for a long time. The set-up was busy, and native speakers were happy.'], sets2)), ['set-up', 'native speaker']);
  assert.strictEqual(C.preFind('It is a long-term plan.', 'long-term').hit, 'long-term');
  assert.strictEqual(C.preFind('Two native speakers met.', 'native speaker').hit, 'native speakers');
});
t('chính tả Anh trong bài khớp chính tả Mỹ trong bảng', () => {
  assert.deepStrictEqual(words(C.preScan(['They criticised the plan very much there.'], sets2)), ['criticize']);
  assert.strictEqual(C.preFind('They criticised the plan.', 'criticize').hit, 'criticised');
});
t('câu mẫu: danh sách từ, chỗ trống, khung từ dính vào câu và đề mục dính vào câu thì không hiện', () => {
  ['Prices rose sharply in the second year.', '…and then the harbour appears near the end of it all.', 'Intensive farming produces more food quickly, but it often harms the soil.', '(3) The shop looked into the problem at once.'].forEach(s => assert.ok(C.preSentOk(s), s));
  assert.strictEqual(C.preMerge([{ t: '(3) The city was steady and the people were happy.' }], sets2)[0][2], 'The city was steady and the people were happy.');
  ['sharply / dramatically / significantly / a lot', '1 2 3 organic food market', 'There was a gradual decline in ... over the period.', 'There was a fall in ___ that year.', 'Too short here.', 'I want the shop to look into this and (3) my complaint today.', 'The work was put [5] because of the heavy snow.',
    'Write an essay proposing solutions You should spend about 40 minutes on this task.', 'oil spills intensive farming strip mining logging acid rain overgrazing has led to the loss of grasslands.'].forEach(s => assert.ok(!C.preSentOk(s), s));
});
t('chỉ có câu không đọc ra câu thì đưa AI hiểu nghĩa, không hiện; có câu đọc được ở chỗ khác thì dùng câu đó', () => {
  const list = 'steady / ban / harbour / household / market';
  const a = C.preScan([list], sets2)[0];
  assert.deepStrictEqual([a.word, a.raw, !!a.ctx], ['steady', true, true]);
  assert.strictEqual(C.preMerge([{ t: list }], sets2)[0][3], 1);
  const b = C.preScan([list + '\n\nThe city was steady and the people were happy.'], sets2)[0];
  assert.deepStrictEqual([b.raw, b.ctx], [undefined, 'The city was steady and the people were happy.']);
  // Trang scan: câu có chữ máy nhận sai cũng không hiện
  assert.strictEqual(C.preScan(['The harbour was near the qxcity and the people were happy there.'], sets2, { scan: true })[0].raw, true);
});
t('cắt đúng Test, đúng Part; đề Đọc và Viết theo dòng tiêu đề riêng', () => {
  const all = 'TEST 1\nPART 1\nmột\nPART 2\nhai\nTEST 2\nPART 1\nba\nPART 2\nbốn';
  assert.strictEqual(C.preCutPart(all, 2, { skill: 'listening', test: 2 }), 'PART 2\nbốn');
  assert.strictEqual(C.preCutPart('READING PASSAGE 1\nalpha\nREADING PASSAGE 2 below is long\nREADING PASSAGE 2\nbeta', 2, { skill: 'reading' }), 'READING PASSAGE 2\nbeta');
  assert.strictEqual(C.preCutPart('WRITING TASK 1\nchart\nWRITING TASK 2\nessay', 1, { skill: 'writing' }), 'WRITING TASK 1\nchart\n');
});
t('lời thoại của một unit: trang chung hai unit thì cắt tại dòng "Unit n"', () => {
  const p = { 100: 'mục lục\nUnit 1\nalpha', 101: 'còn của một\nUnit 2\nbeta', 102: 'Unit 3\ngamma' };
  const a = C.preUnitScript(p, 1, 100, 101), b = C.preUnitScript(p, 2, 101, 102);
  assert.ok(/alpha/.test(a) && /còn của một/.test(a) && !/beta|mục lục/.test(a), a);
  assert.ok(/beta/.test(b) && !/còn của một|gamma/.test(b), b);
});
t('từ còn lại của vài bài gộp: mỗi từ một lần, bài chưa quét thì chờ, bài lỗi thì ghi lý do', () => {
  const pre = { day: K, jobs: [{ key: 'a', words: [['ban', 'B2', ''], ['steady', 'B2', '']] }, { key: 'b', words: [['ban', 'B2', '']], err: 'x' }, { key: 'c' }] };
  const r = C.preLeft(pre, [], ['a', 'b', 'c', 'd'], K);
  assert.deepStrictEqual([words(r.left.map(x => ({ word: x[0] }))), r.total, r.wait, r.err], [['ban', 'steady'], 3, ['c', 'd'], [{ key: 'b', err: 'x' }]]);
  assert.strictEqual(C.preLeft(pre, [], ['a'], '2026-12-25').wait.length, 1, 'kết quả quét hôm qua không dùng cho hôm nay');
});
t('nghĩa soạn theo bài này mà câu cũ của đề khác: ghi câu đi với nghĩa, hỏi bằng câu đó', () => {
  const w = W('ban', { context: 'The old ban ended after the war was over.' }), g = { meaning: 'lệnh cấm', ex: 'There is a ban on smoking in this building.', ex_vi: 'Có lệnh cấm hút thuốc.' };
  assert.deepStrictEqual(C.preGloss(w, g, 'The new ban on cars starts on Monday.').cau, { en: 'The new ban on cars starts on Monday.', vi: '' });
  const an = C.preGloss(w, g, '');
  assert.deepStrictEqual(an.cau, { en: g.ex, vi: g.ex_vi }, 'câu của đề phải giấu thì dùng câu AI soạn');
  assert.ok(C.preBlank(an).before.startsWith('There is a'));
  assert.strictEqual(C.preGloss(w, g, w.context).cau, undefined, 'cùng một câu thì thôi');
  assert.strictEqual(C.preGloss(W('ban', { context: w.context, meaning: 'cấm' }), g, '').cau, undefined, 'nghĩa có sẵn thì giữ câu cũ');
  assert.strictEqual(C.preMeaning(W('ban', { meaning: 'Lệnh cấm' })), 'lệnh cấm');
});
t('nhiễu: cùng từ loại, không gần nghĩa, không phải cụm từ, từ học cùng nhóm đứng trước', () => {
  const v = (word, meaning, pos) => W(word, { meaning, pos: pos || 'verb' });
  const w = v('decline', 'giảm xuống'), mate = v('spread', 'lan rộng'), pool = [w, mate, v('dwindle', 'suy giảm'), v('postpone', 'trì hoãn'), v('hire', 'thuê'), v('look after', 'chăm sóc'), v('harbour', 'bến cảng', 'noun'), v('boost', 'thúc đẩy')];
  for (let i = 0; i < 12; i++) {
    const cau = C.preChoices(w, pool, 'cau', undefined, [w, mate]), nghia = C.preChoices(w, pool, 'nghia', undefined, [w, mate]);
    assert.ok(cau.length === 4 && cau.includes('decline') && cau.includes('spread') && !cau.some(x => ['dwindle', 'look after', 'harbour'].includes(x)), cau.join());
    assert.ok(nghia.length === 4 && nghia.includes('giảm xuống') && !nghia.includes('suy giảm') && !nghia.includes('bến cảng'), nghia.join());
  }
});
t('từ lấy thêm trong sổ làm nhiễu: đúng từ loại của nhóm, có nghĩa, không lấy từ IT', () => {
  const g = [W('decline', { pos: 'verb', meaning: 'giảm' })];
  const p = C.prePool([W('hire', { pos: 'verb', meaning: 'thuê' }), W('boost', { pos: 'v', meaning: 'thúc đẩy' }), W('harbour', { pos: 'noun', meaning: 'cảng' }), W('trống', { pos: 'verb' }), W('fork', { pos: 'verb', meaning: 'rẽ nhánh', kind: 'tech' })], g, 25);
  assert.deepStrictEqual(words(p).sort(), ['boost', 'decline', 'hire']);
  assert.strictEqual(C.prePool(Array.from({ length: 40 }, (_, i) => W('w' + i, { pos: 'verb', meaning: 'n' + i })), g, 5).length, 6);
});

Promise.all(jobs).then(() => { if (!process.exitCode) console.log('✓ ' + pass + ' test học từ trước khi làm bài'); });
