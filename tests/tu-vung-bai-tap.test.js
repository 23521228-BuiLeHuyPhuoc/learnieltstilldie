// node tests/tu-vung-bai-tap.test.js — 22/12: bài tập từ vựng nhiều dạng, xen kẽ từ, không lộ đáp án (Học từ mới và Hộp 1 dùng chung)
const assert = require('assert');
const C = require('../js/core.js');
let pass = 0;
const t = (name, fn) => { try { fn(); pass++; } catch (e) { console.log('✗ ' + name + '\n   ' + (e && e.stack || e)); process.exitCode = 1; } };

// Sổ mẫu: 40 từ đã học, đủ loại dữ liệu (câu ví dụ, collocation, họ từ, đồng nghĩa); vài từ chỉ có nghĩa.
const RAW = [
  ['adapt', 'verb', 'thích nghi'], ['adopt', 'verb', 'áp dụng, thông qua'], ['adept', 'adj', 'thành thạo'], ['access', 'noun', 'quyền tiếp cận'],
  ['excess', 'noun', 'lượng dư thừa'], ['assess', 'verb', 'đánh giá'], ['affect', 'verb', 'ảnh hưởng tới'], ['effect', 'noun', 'hệ quả'],
  ['persist', 'verb', 'kiên trì'], ['resist', 'verb', 'chống lại'], ['insist', 'verb', 'khăng khăng'], ['consist', 'verb', 'bao gồm'],
  ['decline', 'verb', 'giảm sút'], ['incline', 'noun', 'con dốc'], ['refine', 'verb', 'tinh chỉnh'], ['confine', 'verb', 'giam giữ'],
  ['transform', 'verb', 'biến đổi'], ['transmit', 'verb', 'truyền phát'], ['transit', 'noun', 'sự quá cảnh'], ['transfer', 'verb', 'chuyển giao'],
  ['policy', 'noun', 'chính sách'], ['polity', 'noun', 'thể chế'], ['scarce', 'adj', 'khan hiếm'], ['severe', 'adj', 'nghiêm trọng'],
  ['sincere', 'adj', 'chân thành'], ['scheme', 'noun', 'kế hoạch lớn'], ['theme', 'noun', 'chủ đề'], ['urban', 'adj', 'thuộc đô thị'],
  ['rural', 'adj', 'thuộc nông thôn'], ['mural', 'noun', 'tranh tường'], ['revenue', 'noun', 'doanh thu'], ['avenue', 'noun', 'đại lộ'],
  ['venue', 'noun', 'địa điểm tổ chức'], ['account for', 'phrase', 'chiếm tỉ lệ'], ['carry out', 'phrase', 'tiến hành'], ['bring about', 'phrase', 'gây ra'],
  ['point out', 'phrase', 'chỉ ra'], ['rely on', 'phrase', 'phụ thuộc vào'], ['set up', 'phrase', 'thành lập'], ['give rise to', 'phrase', 'dẫn đến'],
];
const mk = (r, i) => {
  const w = { id: 'w' + i, word: r[0], pos: r[1], meaning: r[2], box: 1, due: '2026-12-22', status: 'learning', n: 1, ok: 1, lapses: i % 5 === 0 ? 3 : 0, examples: [], definition_en: 'a short plain definition number ' + i };
  if (i % 3 !== 2) w.examples = [{ en: 'Officials say they will ' + r[0] + ' something in case ' + i + '.', vi: 'câu ' + i }, { en: 'Few experts ' + r[0] + ' as planned in year ' + (2000 + i) + '.', vi: 'câu hai ' + i }];
  if (i % 4 === 0) w.collocations = [{ en: r[0] + ' a new plan', vi: 'cụm mẫu ' + i }];
  if (i % 6 === 0) w.synonyms = ['syn' + String.fromCharCode(97 + (i % 26)) + 'word'];
  if (i % 7 === 0 && !/ /.test(r[0])) w.word_family = [{ word: r[0] + 'ness', pos: r[1] === 'noun' ? 'verb' : 'noun', meaning_vi: 'dạng khác của ' + r[0] }, { word: r[0] + 'ly', pos: 'adv', meaning_vi: 'một cách ' + r[0] }];
  if (i % 5 === 1) w.drills = C.vtCleanDrills([
    { k: 'gap', s: 'The report asks schools to ____ the idea number ' + i + '.', o: [r[0], 'zeta', 'yotta', 'kappa'], a: 0, v: 'giải thích ' + i },
    { k: 'fix', s: 'They ' + r[0] + ' about it number ' + i + ' every year.', b: 'about it', o: ['it', 'on it', 'for it'], a: 0, v: 'không dùng about' },
  ]);
  return w;
};
const BOOK = RAW.map(mk);
const clone = () => JSON.parse(JSON.stringify(BOOK));

// Chạy một lượt luyện tới hết; người học trả lời đúng với xác suất p.
function run(words, vocab, seed, p, need, opts) {
  const r = C.rng(seed * 7 + 3);
  const st = C.vtSession(words, Object.assign({ vocab, need, rand: C.rng(seed) }, opts || {}));
  const log = [];
  for (let i = 0; i < 400; i++) {
    const q = C.vtNext(st);
    if (!q) return { st, log };
    const ok = r() < p;
    const picked = q.options ? (ok ? q.answer : (q.answer + 1 + Math.floor(r() * (q.options.length - 1))) % q.options.length) : undefined;
    const before = st.prev;
    const res = C.vtAnswer(st, q, ok, picked);
    log.push({ q, ok, res, before, after: st.prev });
    if (res.rescue) C.vtShown(st, [q.word, q.meaning]);
  }
  throw new Error('lượt luyện không dừng (seed ' + seed + ')');
}

t('400 hạt giống: không hai câu liền nhau cùng từ, không lặp dạng hai lần liên tiếp, câu khác câu lần trước, đáp án không lộ ở màn trước', () => {
  let asked = 0;
  const kinds = {};
  for (let seed = 1; seed <= 400; seed++) {
    const vocab = clone();
    const n = 2 + (seed % 9);
    const words = C.shuffle(vocab, C.rng(seed + 900)).slice(0, n);
    const p = [0.5, 0.7, 0.9, 1][seed % 4];
    const { st, log } = run(words, vocab, seed, p, 2, { fillers: vocab.filter(w => !words.includes(w)).slice(0, 5) });
    const lastKind = {}, lastSid = {};
    log.forEach((x, i) => {
      const q = x.q, id = q.wordId, tag = 'seed ' + seed + ' câu ' + (i + 1) + ' ' + q.kind + ' ' + q.word;
      kinds[q.kind] = (kinds[q.kind] || 0) + 1; asked++;
      if (i) assert.notStrictEqual(log[i - 1].q.wordId, id, 'hai câu liền nhau cùng từ: ' + tag);
      assert.notStrictEqual(q.kind, lastKind[id], 'lặp dạng: ' + tag);
      if (q.sid) assert.notStrictEqual(q.sid, lastSid[id], 'lặp câu: ' + tag);
      lastKind[id] = q.kind; lastSid[id] = q.sid || lastSid[id];
      assert.ok(C.vtLeak(q, x.before) < 2, 'lộ đáp án ở màn trước: ' + tag);
      if (q.type === 'mcq') {
        assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length, 'phương án: ' + tag);
        assert.strictEqual(new Set(q.options.map(o => o.toLowerCase())).size, q.options.length, 'phương án trùng: ' + tag);
      } else assert.ok(C.vtCheck(q, q.answerText).ok, 'gõ đúng đáp án phải được: ' + tag);
      // Câu hỏi không tự ghi đáp án ra đề
      if (['tu', 'cau', 'cum', 'go', 'gocau'].includes(q.kind)) assert.ok(!(' ' + C.normalizeText(q.text + ' ' + q.sub) + ' ').includes(' ' + C.normalizeText(q.answerText || q.options[q.answer]) + ' '), 'đề ghi sẵn đáp án: ' + tag);
      if (q.audio || q.kind === 'nghe' || q.kind === 'nghego') assert.ok(!q.text, 'câu nghe không hiện chữ: ' + tag);
    });
    assert.ok(st.items.every(x => x.done), 'mọi từ phải kết thúc, seed ' + seed);
  }
  assert.ok(asked > 5000, 'đã thử ' + asked + ' câu');
  assert.deepStrictEqual(Object.keys(C.VT_KINDS).filter(k => !kinds[k]), [], 'dạng chưa bao giờ ra: ' + JSON.stringify(kinds));
});

t('lịch sử dạng bài đi theo từ qua nhiều ngày: lượt hôm sau không mở đầu bằng dạng và câu của lần cuối hôm trước', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let vocab = clone();
    let words = vocab.slice(seed % 20, (seed % 20) + 6);
    const last = {};
    for (let day = 0; day < 6; day++) {
      const { st, log } = run(words, vocab, seed * 31 + day, 0.7, 2);
      const first = {};
      log.forEach(x => { if (!first[x.q.wordId]) first[x.q.wordId] = x.q; });
      Object.keys(first).forEach(id => {
        if (last[id]) {
          assert.notStrictEqual(first[id].kind, last[id].kind, 'seed ' + seed + ' ngày ' + day + ' ' + first[id].word);
          const recent = last[id].hist.slice(-C.VT_HIST).filter(Boolean);
          if (first[id].sid) assert.notStrictEqual(first[id].sid, recent[recent.length - 1]);
        }
      });
      log.forEach(x => { last[x.q.wordId] = { kind: x.q.kind, hist: ((last[x.q.wordId] || {}).hist || []).concat([x.q.sid]) }; });
      vocab = vocab.map(w => (st.words.get(w.id) ? Object.assign({}, w, { bt: st.words.get(w.id).bt, mx: st.words.get(w.id).mx }) : w));
      words = words.map(w => vocab.find(v => v.id === w.id));
      assert.ok(words.every(w => w.bt.length <= C.VT_HIST));
    }
  }
});

t('từ đạt khi đúng 2 dạng liên tiếp, câu chốt là tự gõ / dạng từ / sửa lỗi; sai thì làm lại từ đầu; sai 2 lần thì đổi cách học một lần', () => {
  const vocab = clone();
  const { st, log } = run(vocab.slice(0, 5), vocab, 11, 1, 2);
  assert.strictEqual(log.filter(x => !x.q.filler).length, 10);
  st.items.forEach(it => {
    assert.strictEqual(it.got.length, 2);
    assert.notStrictEqual(it.got[0], it.got[1]);
    assert.ok(C.VT_KINDS[it.got[1]].deep, it.id + ' chốt bằng ' + it.got[1]);
    assert.ok(!C.VT_KINDS[it.got[0]].deep, it.id + ' mở bằng ' + it.got[0]);
  });
  const one = C.vtSession([Object.assign({}, vocab[1], { lapses: 0 }), Object.assign({}, vocab[2], { lapses: 0 }), Object.assign({}, vocab[3], { lapses: 0 })], { vocab, rand: C.rng(4) });
  let rescues = 0, wrongs = 0;
  for (let i = 0; i < 60; i++) {
    const q = C.vtNext(one);
    if (!q) break;
    const mine = q.wordId === 'w1' && !q.filler;
    const res = C.vtAnswer(one, q, !mine, mine && q.options ? (q.answer + 1) % q.options.length : q.answer);
    if (mine) { wrongs++; if (res.rescue) { rescues++; assert.strictEqual(wrongs, 2); } }
  }
  assert.strictEqual(rescues, 1);
  assert.strictEqual(wrongs, C.VT_MAX_WRONG);
  assert.strictEqual(one.items[0].failed, true);
  // Từ khó (sai từ 3 lần trước đây) đổi cách học ngay lần sai đầu
  const leech = C.vtSession([Object.assign({}, vocab[1], { lapses: 3 }), vocab[2], vocab[3]], { vocab, rand: C.rng(8) });
  let q = C.vtNext(leech);
  while (q.wordId !== 'w1') { C.vtAnswer(leech, q, true, q.answer); q = C.vtNext(leech); }
  assert.strictEqual(C.vtAnswer(leech, q, false, q.options ? (q.answer + 1) % q.options.length : undefined).rescue, true);
});

t('phương án nhiễu: gần mặt chữ, cùng từ loại, không cùng nghĩa hay cùng họ; từ từng chọn nhầm được đưa lại; từ chưa học không lọt vào', () => {
  const vocab = clone();
  const adapt = vocab[0];
  const top = C.vtConfusers(adapt, vocab, { n: 4 }).map(x => x.word);
  assert.ok(top.includes('adopt'), top.join());
  const mixed = Object.assign({}, adapt, { mx: [{ w: 'mural', m: 'tranh tường', n: 3 }] });
  assert.ok(C.vtConfusers(mixed, vocab, { n: 3 }).some(x => x.word === 'mural'));
  const same = vocab.concat([{ id: 's', word: 'adjust', pos: 'verb', meaning: 'điều chỉnh, thích nghi', status: 'learning', box: 2 }, { id: 'f', word: 'adaptation', pos: 'noun', meaning: 'bản chuyển thể', status: 'learning', box: 2 }, { id: 'n', word: 'adage', pos: 'verb', meaning: 'ngạn ngữ', status: 'new', box: 1 }]);
  const all = C.vtConfusers(adapt, same, { n: 99 }).map(x => x.word);
  assert.ok(!all.includes('adjust') && !all.includes('adaptation') && !all.includes('adage'), all.join());
  assert.ok(C.vtSameMeaning('tăng', 'tăng trưởng, phát triển') && !C.vtSameMeaning('mở rộng', 'thu hẹp'));
  // Chữ hoa đầu nghĩa không chỉ ra đáp án
  const caps = vocab.map((w, i) => (i ? Object.assign({}, w, { meaning: w.meaning[0].toUpperCase() + w.meaning.slice(1) }) : w));
  const st = C.vtSession([caps[0]], { vocab: caps, rand: C.rng(2) });
  const q = C.vtBuild('nghe', caps[0], C.vtCtx(st, 'w0'));
  assert.ok(q.options.every(o => o[0] === o[0].toLowerCase()), q.options.join(' | '));
});

t('câu đục lỗ: nhận dạng chia, bỏ câu có từ lặp hai lần; chấm câu gõ nhận dạng chia, sai một chữ vẫn tính sai', () => {
  assert.deepStrictEqual(C.vtCloze('reduce', 'They reduced costs.'), { s: 'They ____ costs.', ans: 'reduced' });
  assert.deepStrictEqual(C.vtCloze('account for', 'Cars accounted for half of it.'), { s: 'Cars ____ half of it.', ans: 'accounted for' });
  assert.strictEqual(C.vtCloze('plan', 'A plan is a plan.'), null);
  assert.strictEqual(C.vtCloze('art', 'He started early.'), null);
  const q = { kind: 'gocau', word: 'reduce', answerText: 'reduced' };
  assert.strictEqual(C.vtCheck(q, ' Reduced ').ok, true);
  assert.deepStrictEqual(C.vtCheck(q, 'reduce'), { ok: true, variant: true });
  assert.deepStrictEqual(C.vtCheck(q, 'reducet'), { ok: false, near: true });
  assert.strictEqual(C.vtCheck(q, '').ok, false);
  assert.strictEqual(C.vtCheck({ kind: 'dang', word: 'persist', answerText: 'persistence' }, 'persist').ok, false);
});

t('thẻ AI: check_fill và drills thành câu luyện, mục hỏng bị bỏ; học xong lưu vào từ; thẻ chừa lại câu để luyện', () => {
  const card = {
    word: 'mitigate', meaning_vi: 'giảm nhẹ', pos: 'verb', definition_en: 'to make less severe', guess_sentence: 'Trees mitigate heat.',
    examples: [{ en: 'Cities mitigate floods.', vi: '1' }, { en: 'Laws mitigate harm.', vi: '2' }], collocations: [{ en: 'mitigate risk', vi: 'a' }, { en: 'mitigate the impact', vi: 'b' }, { en: 'mitigate damage', vi: 'c' }],
    check_fill: { sentence: 'New walls ____ the noise.', options: ['mitigate', 'litigate', 'migrate', 'militate'], answer: 0, explain_vi: 'x' },
    drills: [
      { k: 'fix', s: 'We must mitigate from the risk.', b: 'mitigate from', o: ['mitigate', 'mitigate of', 'mitigate to'], a: 0, v: 'tân ngữ trực tiếp' },
      { k: 'form', s: 'The ____ of risk is vital.', b: 'mitigate', r: 'mitigation', v: 'danh từ' },
      { k: 'gap', s: 'Hai chỗ ____ và ____ trống.', o: ['a', 'b', 'c'], a: 0 },
      { k: 'fix', s: 'Đoạn sai không có trong câu.', b: 'khong co', o: ['a', 'b', 'c'], a: 0 },
    ],
  };
  const w = C.completeNewWord({ id: 'm', word: 'mitigate', status: 'new', learnCard: card }, card, '2026-12-22');
  assert.deepStrictEqual(w.drills.map(d => d.k), ['gap', 'fix', 'form']);
  assert.strictEqual(w.box, 1);
  const h = C.vtHoldout(card, w);
  assert.strictEqual(h.examples.length, 1);
  assert.strictEqual(h.collocations.length, 2);
  // Luyện ngay sau thẻ: không câu nào trùng câu đã hiện trên thẻ
  const seenOnCard = new Set(h.shown.map(C.normalizeText));
  for (let seed = 1; seed <= 80; seed++) {
    const vocab = clone();
    const words = [C.vtMerge({ id: 'm', word: 'mitigate', status: 'new' }, card), vocab[3], vocab[9]];
    const { log } = run(words, vocab, seed, 0.6, 2, { shown: { m: h.shown } });
    log.filter(x => x.q.wordId === 'm').forEach(x => {
      assert.ok(!seenOnCard.has(C.normalizeText(x.q.full || '')), 'trùng câu trên thẻ: ' + x.q.full);
    });
  }
  // Nạp thêm câu luyện: câu chưa hỏi được giữ, có trần
  const used = C.vtMark(w, { kind: 'cau', sid: C.vtDrillSid(w.drills[0]) });
  const more = C.vtAddDrills(used, Array.from({ length: 9 }, (_, i) => ({ k: 'gap', s: 'Câu mới số ' + i + ' có ____ nhé.', o: ['mitigate', 'b', 'c', 'd'], a: 0, v: '' })));
  assert.ok(more.drills.length <= 8 && more.drills.some(d => /số 8/.test(d.s)));
  assert.deepStrictEqual(C.vtNeedDrills([w, vocab0()], 5).map(x => x.id), ['w0']);
  function vocab0() { return clone()[0]; }
});

t('còn câu mới thì không hỏi lại câu vừa làm trong cùng buổi (vòng gọi lại cuối lượt)', () => {
  const vocab = clone();
  const w = vocab.find(x => x.word === 'adopt');   // có một câu đục lỗ và một câu sửa lỗi do AI soạn
  assert.strictEqual((w.drills || []).length, 2);
  w.examples = [];
  const fix = w.drills.find(d => d.k === 'fix'), gap = w.drills.find(d => d.k === 'gap');
  let seen = 0;
  for (let seed = 1; seed <= 300; seed++) {
    // Câu sửa lỗi đã hỏi đầu cụm, sau đó tới năm dạng khác (đúng vụ "latter" thấy trên web 22/12); câu đục lỗ chưa hỏi lần nào
    const st = C.vtSession([Object.assign({}, w, { bt: ['sua|' + C.vtDrillSid(fix), 'cum|s1', 'nghe|', 'nghego|', 'nghia|s2', 'go|'] })], { vocab, need: 1, rand: C.rng(seed) });
    const q = C.vtNext(st);
    assert.notStrictEqual(q.sid, C.vtDrillSid(fix), 'hạt ' + seed + ' hỏi lại câu cũ');
    if (q.sid === C.vtDrillSid(gap)) seen++;
  }
  assert.ok(seen > 60, 'câu mới được dùng: ' + seen);
});

t('đổi cách học: đối chiếu với từ từng chọn nhầm trước, kèm mẹo nhớ', () => {
  const vocab = clone();
  const w = Object.assign({}, vocab[0], { mx: [{ w: 'mural', m: 'tranh tường', n: 2 }], mnemonic_vi: 'mẹo' });
  const x = C.vtRescue(w, vocab);
  assert.strictEqual(x.rivals.length, 2);
  assert.strictEqual(x.rivals[0].word, 'mural');
  assert.strictEqual(x.mnemonic, 'mẹo');
});

t('đổi cách học ở từ mới: sổ còn trống nghĩa thì lấy từ thẻ học, mẹo nhớ mới lưu trong sổ được ưu tiên', () => {
  const card = { word: 'a noticeable exception', ipa: '/x/', pos: 'phrase', meaning_vi: 'một ngoại lệ đáng chú ý', mnemonic_vi: 'mẹo trên thẻ', examples: [{ en: 'Germany remained a noticeable exception.', vi: 'Đức vẫn là ngoại lệ.' }] };
  const book = { id: 'nx', word: 'a noticeable exception', ipa: '', pos: '', meaning: '', examples: [], box: 1, status: 'new', learnCard: card };
  const round = C.vtMerge(book, card);
  const x = C.vtRescue(C.vtLive(book, round), clone());
  assert.strictEqual(x.meaning, 'một ngoại lệ đáng chú ý');
  assert.strictEqual(x.ipa, '/x/');
  assert.strictEqual(x.mnemonic, 'mẹo trên thẻ');
  assert.strictEqual(x.example.en, card.examples[0].en);
  assert.strictEqual(C.vtLive(Object.assign({}, book, { mnemonic_vi: 'mẹo mới' }), round).mnemonic_vi, 'mẹo mới');
  assert.strictEqual(C.vtLive(book, undefined), book);
  assert.strictEqual(C.vtLive(undefined, round), round);
  assert.strictEqual(C.vtLive(undefined, undefined), null);
  assert.strictEqual(book.meaning, '', 'không sửa thẳng vào từ trong sổ');
});

// ---------------- 22/12 chiều: đáp án không lộ qua mặt chữ, dạng "cùng họ" chỉ hỏi trong họ ----------------
const EXTRA = [
  ['go into effect', 'phrase', 'có hiệu lực'], ['settle on', 'phrase', 'quyết định chọn'], ['as a result', 'phrase', 'kết quả là'], ['in the foreground', 'phrase', 'ở tiền cảnh'],
  ['on balance', 'phrase', 'xét cho cùng'], ['at dawn', 'phrase', 'lúc rạng đông'], ['back order', 'phrase', 'đơn hàng chờ giao'], ['light fixture', 'phrase', 'bộ đèn'],
  ['press conference', 'phrase', 'cuộc họp báo'], ['cover letter', 'phrase', 'thư xin việc'], ['Proficiency', 'noun', 'sự thành thạo'], ['Congress', 'noun', 'quốc hội'],
  ['raving', 'adj', 'cuồng nhiệt'], ['competing', 'adj', 'cạnh tranh nhau'], ['pressing', 'adj', 'cấp bách'], ['ongoing', 'adj', 'đang diễn ra'], ['annuity', 'noun', 'niên kim'],
];
const BIG = () => clone().concat(EXTRA.map((r, i) => ({ id: 'x' + i, word: r[0], pos: r[1], meaning: r[2], box: 2, due: '2026-12-22', status: 'learning', n: 2, ok: 2, examples: [] })));
const ctxOf = (V, w, seed) => ({ rand: C.rng(seed), shown: null, meaningOf: () => '', confusers: (x, byGram) => C.vtConfusers(x, V, { mates: new Set([w.id]), rand: C.rng(seed + 5), byGram: !!byGram }) });
const isCap = s => /^[A-Z]/.test(s);

t('phương án tiếng Anh cùng kiểu viết hoa: từ trong sổ viết hoa đầu, và chỗ trống ở đầu câu', () => {
  const V = BIG();
  for (let s = 1; s <= 40; s++) V.filter(w => !/^I\b/.test(w.word)).forEach(w => {
    const q = C.vtBuild('tu', w, ctxOf(V, w, s));
    if (q && q.options) assert.ok(new Set(q.options.map(isCap)).size === 1, w.word + ': ' + q.options.join(' / '));
  });
  const w = Object.assign(V.find(x => x.word === 'as a result'), { examples: [{ en: 'Rain fell for days. As a result, the match was cancelled.', vi: 'x' }] });
  const q = C.vtBuild('gocau', w, ctxOf(V, w, 3));
  assert.ok(q && q.type === 'type');
  const p = Object.assign(V.find(x => x.word === 'policy'), { drills: C.vtCleanDrills([{ k: 'gap', s: 'The rules changed last year. ____ makers were surprised.', o: ['Policy', 'polity', 'scheme', 'theme'], a: 0, v: 'x' }]), examples: [] });
  for (let s = 1; s <= 20; s++) { const c = C.vtBuild('cau', p, ctxOf(V, p, s)); if (c) assert.ok(c.options.every(isCap), c.options.join(' / ')); }
});

t('câu chọn không để lộ qua mạo từ a hay an; câu gõ giữ nguyên câu gốc', () => {
  const V = BIG();
  const w = Object.assign(V.find(x => x.word === 'annuity'), { examples: [{ en: 'They bought an annuity after the sale.', vi: 'x' }], collocations: [{ en: 'purchase an annuity', vi: 'mua niên kim' }] });
  let n = 0;
  for (let s = 1; s <= 20; s++) for (const k of ['cau', 'cum']) {
    const q = C.vtBuild(k, w, ctxOf(V, w, s));
    if (!q) continue;
    n++;
    assert.ok(/a\/an ____/.test(q.text), q.text);
    assert.ok(!/a\/an/.test(q.full), 'câu đầy đủ khi giải thích phải còn nguyên: ' + q.full);
  }
  assert.ok(n >= 20);
  assert.ok(/ an ____/.test(C.vtBuild('gocau', w, ctxOf(V, w, 2)).text));
});

t('dạng "cùng họ": phương án chỉ gồm từ trong họ, không có từ gốc; họ ít từ thì cho tự gõ', () => {
  const V = BIG();
  const big = Object.assign(V.find(x => x.word === 'adapt'), { drills: [], word_family: [{ word: 'adaptation', pos: 'noun', meaning_vi: 'sự thích nghi' }, { word: 'adaptable', pos: 'adj', meaning_vi: 'dễ thích nghi' }, { word: 'adaptably', pos: 'adv', meaning_vi: 'một cách dễ thích nghi' }] });
  const small = Object.assign(V.find(x => x.word === 'scarce'), { drills: [], word_family: [{ word: 'scarcity', pos: 'noun', meaning_vi: 'sự khan hiếm (scarcity)' }] });
  const fam = big.word_family.map(f => f.word);
  for (let s = 1; s <= 30; s++) {
    const q = C.vtBuild('dang', big, ctxOf(V, big, s));
    assert.ok(q.type === 'mcq' && q.options.every(o => fam.includes(o)) && new Set(q.options).size === 3, q.options.join(' / '));
    const g = C.vtBuild('dang', small, ctxOf(V, small, s));
    assert.ok(g.type === 'type' && g.answerText === 'scarcity' && !g.options, 'họ một từ phải là câu gõ');
    assert.ok(!/scarcity/.test(g.text), 'nghĩa không được chứa chính đáp án');
    assert.ok(C.vtCheck(g, 'scarcity').ok && !C.vtCheck(g, 'scarce').ok);
  }
});

t('gần nghĩa: bỏ từ đồng nghĩa dùng lại chữ của đề, bỏ cụm giải thích khi đề là một từ', () => {
  const V = BIG();
  const w = Object.assign(V.find(x => x.word === 'policy'), { synonyms: ['policymaking', 'plan of action'] });
  const p = Object.assign(V.find(x => x.word === 'press conference'), { synonyms: ['conference for reporters', 'media briefing'] });
  for (let s = 1; s <= 20; s++) {
    assert.strictEqual(C.vtBuild('dongnghia', w, ctxOf(V, w, s)), null);
    const q = C.vtBuild('dongnghia', p, ctxOf(V, p, s));
    assert.ok(q && q.options[q.answer] === 'media briefing', q && q.options.join(' / '));
  }
});

t('phương án điền câu hợp ngữ pháp trước: cùng loại từ, cùng đuôi, cụm đi với cụm cùng kiểu', () => {
  const V = BIG();
  const w = V.find(x => x.word === 'competing');
  w.examples = [{ en: 'The minister had to balance two competing priorities.', vi: 'x' }];
  const n = V.find(x => x.word === 'light fixture');
  for (let s = 1; s <= 30; s++) {
    const q = C.vtBuild('cau', w, ctxOf(V, w, s));
    assert.ok(q.options.filter(o => /ing$/.test(o)).length >= 3, q.options.join(' / '));
    const c = C.vtBuild('tu', n, ctxOf(V, n, s));
    assert.deepStrictEqual(c.options.slice().sort(), ['back order', 'cover letter', 'light fixture', 'press conference']);
  }
});

t('chấm câu gõ: đổi chỗ hai chữ là gần đúng, chính tả Anh và Mỹ đều đúng, từ khác nghĩa vẫn sai', () => {
  const q = (w, k) => ({ kind: k || 'go', word: w, answerText: w });
  assert.deepStrictEqual(C.vtCheck(q('receive'), 'recieve'), { ok: false, near: true, swap: true });
  assert.ok(C.vtCheck(q('colour'), 'color').ok && C.vtCheck(q('organise'), 'organize').ok);
  assert.ok(!C.vtCheck(q('adapt'), 'adopt').ok && !C.vtCheck(q('merchant'), 'mechrant').near);
});

t('chọn kiểu bài: bật tắt từng kiểu, chọn đủ bốn hoặc bỏ hết là trộn', () => {
  assert.deepStrictEqual(C.vtGroups(undefined), []);
  assert.deepStrictEqual(C.vtGroups('nghe, la,go'), ['go', 'nghe']);
  assert.strictEqual(C.vtGroupToggle('', 'nghe'), 'nghe');
  assert.strictEqual(C.vtGroupToggle('nghe', 'go'), 'go,nghe');
  assert.strictEqual(C.vtGroupToggle('go,nghe', 'nghe'), 'go');
  assert.strictEqual(C.vtGroupToggle('go', 'go'), '');
  assert.strictEqual(C.vtGroupToggle('go,nghe', ''), '');
  assert.strictEqual(C.vtGroupToggle('chon,cau,go', 'nghe'), '');
  assert.strictEqual(C.vtGroupsText('nghe,go'), 'Gõ từ + Nghe');
  assert.strictEqual(C.vtGroupsText(''), 'Trộn');
  const all = [].concat(...C.VT_GROUPS.map(g => g.kinds));
  assert.deepStrictEqual(all.slice().sort(), Object.keys(C.VT_KINDS).sort());   // dạng nào cũng thuộc đúng một kiểu
});

t('chọn kiểu bài: lượt nào cũng chạy hết, từ có câu thuộc kiểu đã chọn thì chỉ hỏi kiểu đó, từ thiếu câu mới dùng kiểu khác', () => {
  const rate = {};
  ['chon', 'cau', 'go', 'nghe', 'go,nghe', 'chon,cau'].forEach(groups => {
    const inG = new Set([].concat(...C.VT_GROUPS.filter(g => C.vtGroups(groups).includes(g.id)).map(g => g.kinds)));
    let asked = 0, hit = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const vocab = clone();
      const words = C.shuffle(vocab, C.rng(seed + 50)).slice(0, 2 + (seed % 9));
      const { st, log } = run(words, vocab, seed, [0.5, 0.7, 0.9, 1][seed % 4], 1 + (seed % 2), { groups, again: 2 });
      assert.ok(st.items.every(x => x.done));
      log.forEach(({ q }, i) => {
        asked++;
        if (inG.has(q.kind)) hit++;
        if (i && words.length > 1) assert.notStrictEqual(q.wordId, log[i - 1].q.wordId, groups + ' hạt ' + seed + ': hai câu liền cùng từ');
        // cùng từ, cùng dạng, cùng câu hai lần liên tiếp trong một lượt là lặp y chang
        const prev = log.slice(0, i).reverse().find(x => x.q.wordId === q.wordId);
        if (prev) assert.notStrictEqual(q.kind + '|' + q.sid + '|' + q.text, prev.q.kind + '|' + prev.q.sid + '|' + prev.q.text, groups + ' hạt ' + seed + ': lặp y chang');
      });
    }
    rate[groups] = hit / asked;
  });
  // Sổ mẫu cố ý có nhiều từ chỉ có nghĩa, nên kiểu "Điền vào câu" thiếu câu nhiều hơn các kiểu kia
  ['chon', 'go', 'nghe', 'go,nghe', 'chon,cau'].forEach(g => assert.ok(rate[g] > 0.6, g + ' chỉ đạt ' + rate[g].toFixed(2)));
  assert.ok(rate.cau > 0.4, 'cau chỉ đạt ' + rate.cau.toFixed(2));
  if (process.env.XEM) console.log(rate);
});

t('chọn kiểu bài: từ đủ dữ liệu thì mọi câu đều thuộc kiểu đã chọn; đổi kiểu giữa lượt có hiệu lực ngay câu sau', () => {
  const vocab = clone();
  const full = vocab.slice(0, 6).map((w, i) => Object.assign(w, { bt: undefined,
    examples: ['one', 'two', 'three', 'four'].map(x => ({ en: 'In case ' + x + i + ' they ' + w.word + ' it at once.', vi: 'câu ' + x })) }));
  for (let seed = 1; seed <= 60; seed++) {
    const { log } = run(full.map(w => Object.assign({}, w)), vocab, seed, 1, 2, { groups: 'go' });
    log.forEach(({ q }) => assert.ok(['go', 'gocau'].includes(q.kind), 'hạt ' + seed + ': ' + q.kind));
  }
  const st = C.vtSession(full, { vocab, need: 2, rand: C.rng(5), groups: 'go' });
  const q1 = C.vtNext(st);
  assert.ok(['go', 'gocau'].includes(q1.kind));
  C.vtUseGroups(st, 'nghe');
  assert.ok(['nghe', 'nghego'].includes(C.vtNext(st).kind));
  C.vtUseGroups(st, '');
  assert.strictEqual(st.only, null);
});

t('Lật thẻ: chọn kiểu thẻ thì chỉ hỏi kiểu đó, từ thiếu dữ liệu vẫn được hỏi; không chọn thì y như trộn cũ', () => {
  assert.deepStrictEqual(C.flashKinds('listen, la,word'), ['word', 'listen']);
  assert.strictEqual(C.flashKindToggle('', 'listen'), 'listen');
  assert.strictEqual(C.flashKindToggle('listen', 'word'), 'word,listen');
  assert.strictEqual(C.flashKindToggle('word,meaning,cloze', 'listen'), '');   // đủ bốn là trộn
  assert.strictEqual(C.flashKindToggle('word,listen', ''), '');
  const full = { id: 'w1', word: 'reimburse', meaning: 'hoàn tiền', examples: [{ en: 'They reimbursed my travel costs.' }] };
  const bare = { id: 'w2', word: 'go', meaning: '', examples: [] };
  for (let n = 0; n < 8; n++) {
    const w = Object.assign({ n }, full), b = Object.assign({ n }, bare);
    C.VOCAB_PROMPT_KINDS.forEach(x => assert.strictEqual(C.vocabPromptKind(w, 0, x), x));
    assert.ok(['word', 'cloze'].includes(C.vocabPromptKind(w, 0, 'word,cloze')));
    assert.ok(['word', 'listen'].includes(C.vocabPromptKind(b, 0, 'meaning,cloze')));   // không có nghĩa, không có câu
    assert.strictEqual(C.vocabPromptKind(w, 1, ''), C.vocabPromptKind(w, 1));
  }
  assert.strictEqual(new Set([0, 1].map(n => C.vocabPromptKind(Object.assign({ n }, full), 0, 'word,cloze'))).size, 2);   // hai kiểu thì xen kẽ
});

t('ôn từ cũ: kế hoạch đã lưu với link vào thẳng Lật thẻ đổi sang màn chọn game, giữ tiến độ', () => {
  const day = { planV: 10, quests: [
    { id: 'hop1', kind: 'vocab_b1', href: '#/tu-vung/hop-1', progress: 1, target: 92 },
    { id: 'review', kind: 'vocab', href: '#/tu-vung/lat-the', progress: 6, target: 163 },
    { id: 'review-it', kind: 'vocab_it', href: '#/tu-vung/lat-the?scope=tech', progress: 2, target: 5 },
  ] };
  const r = C.migrateDayPlanRoutes(day);
  assert.ok(r.changed);
  assert.deepStrictEqual(r.day.quests.map(q => [q.href, q.progress, q.target]), [['#/tu-vung/hop-1', 1, 92], ['#/tu-vung/on', 6, 163], ['#/tu-vung/on?scope=tech', 2, 5]]);
  assert.strictEqual(C.migrateDayPlanRoutes(r.day).changed, false);
  assert.strictEqual(C.routeSpace('#/tu-vung/on'), 'ielts');
  assert.strictEqual(C.routeSpace('#/tu-vung/on?scope=tech'), 'career');
});

console.log(pass + ' test bài tập từ vựng đạt');
