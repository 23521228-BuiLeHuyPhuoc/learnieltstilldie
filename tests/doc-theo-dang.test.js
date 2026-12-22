// node tests/doc-theo-dang.test.js — Đợt 6c: lời khuyên chấm Writing/Speaking nhắm band kế tiếp; bài luyện đọc theo dạng câu
// (Matching headings, Summary completion, Multiple choice)
const assert = require('assert');
const C = require('../js/core.js');
const P = require('../server/prompts.js');
const T = P.TASKS || P;
const B = P.BUFFER || P;

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const at = (d, h) => new Date(d + 'T' + String(h || 9).padStart(2, '0') + ':00:00').getTime();

// Bài đọc giả: 5 đoạn, mỗi đoạn 5 câu khác nhau (đủ 350 từ)
const TOPIC = ['bees', 'rivers', 'markets', 'bridges', 'forests'];
const sent = (p, i) => `In paragraph ${'ABCDE'[p]} the ${TOPIC[p]} study reports finding number ${i + 1} about local ${TOPIC[p]} and the people who manage them every single day.`;
const PARAS = TOPIC.map((_, p) => [0, 1, 2, 3, 4].map(i => sent(p, i)).join(' '));
const GIST = [0, 1, 2, 3].map(i => ({ q: 'Gist question ' + (i + 1) + '?', options: ['one ' + i, 'two ' + i, 'three ' + i, 'four ' + i], answer: i % 4, why_vi: 'Vì ý chính.' }));
const base = extra => Object.assign({ title: 'Local studies', topic: 'Local studies', paragraphs: PARAS, gist: GIST }, extra);

t('Mức nhắm khi chấm: band gần nhất trước bài đang chấm (trung bình 3 bài, làm tròn 0.5), nhắm +0.5 đến +1; chưa có band thì không đoán', () => {
  let st = C.normalizeIelts({});
  assert.strictEqual(C.ieltsCoachLevel(st, 'writing'), null);
  const w2 = (id, d, band) => { st = C.ieltsWSAdd(st, 'writing', { id, t: at(d), task: 2, type: 'opinion', answer: 'x', result: { band, bands: { ta: band, cc: band, lr: band, gra: band } } }); };
  w2('a', '2027-01-05', 5); w2('b', '2027-01-12', 5.5); w2('c', '2027-01-19', 6); w2('d', '2027-01-26', 6);
  // Task 1 không tính vào band Writing (như trang Tiến độ)
  st = C.ieltsWSAdd(st, 'writing', { id: 'e', t: at('2027-01-27'), task: 1, type: 'bar', answer: 'x', result: { band: 8, bands: { ta: 8, cc: 8, lr: 8, gra: 8 } } });
  assert.deepStrictEqual(C.ieltsCoachLevel(st, 'writing'), { band: 6, lo: 6.5, hi: 7, n: 3 }, '(5.5 + 6 + 6) / 3 = 5.83 → 6.0');
  assert.deepStrictEqual(C.ieltsCoachLevel(st, 'writing', at('2027-01-19')), { band: 5.5, lo: 6, hi: 6.5, n: 2 }, 'chỉ tính bài trước bài đang chấm: (5 + 5.5) / 2 = 5.25 → 5.5 (.25 lên nửa band như overall)');
  assert.strictEqual(C.ieltsCoachLevel(st, 'writing', at('2027-01-05')), null);
  assert.strictEqual(C.ieltsCoachLevel(st, 'reading'), null, 'chỉ Writing, Speaking');
  assert.deepStrictEqual(C.ieltsAim({ band: 8.5 }), { band: 8.5, lo: 9, hi: 9, n: 1 });
  assert.strictEqual(C.ieltsAim({ band: 9 }), null);
  assert.strictEqual(C.ieltsAim({ band: 6.3 }), null, 'band không đúng bước 0.5 thì bỏ');
  assert.strictEqual(C.ieltsAim('6'), null);
});

t('Yêu cầu chấm: có band thì lời khuyên nhắm band kế, cách cho band giữ nguyên; không có band thì như trước', () => {
  const g = T.grade_ielts_writing;
  const w = g.prompt({ task: 2, type: 'opinion', prompt: 'Some people think', answer: 'I agree with this.', minutes: 40, recurring: [], level: { band: 5.5 } });
  assert.ok(w.includes('recent Writing band is about 5.5'));
  assert.ok(w.includes('next step: band 6.0-6.5'));
  assert.ok(w.includes('Rate the four bands strictly from the descriptors as if you did not know it'));
  assert.ok(w.includes('rewritten at band 6.5'));
  assert.ok(!w.includes('rewritten at band 7.5-8'));
  const w0 = g.prompt({ task: 2, type: 'opinion', prompt: 'x', answer: 'y', minutes: 40 });
  assert.ok(w0.includes('aiming for band 7.0 or higher') && w0.includes('rewritten at band 7.5-8') && !w0.includes('recent Writing band'));
  // Mô tả band giữ nguyên dù có hay không có level
  const desc = s => s.slice(s.indexOf('Rate each criterion'), s.indexOf('Band 9 is fully natural'));
  assert.strictEqual(desc(w), desc(w0));
  const out = { bands: { ta: 6, cc: 5, lr: 6, gra: 6 }, summary_vi: 'Ổn.' };
  assert.deepStrictEqual(g.validate(out, { answer: 'a b c', level: { band: 5.5, n: 3 } }).aim, { band: 5.5, lo: 6, hi: 6.5, n: 3 });
  assert.strictEqual(g.validate(out, { answer: 'a b c' }).aim, null);
  const sp = T.grade_ielts_speaking;
  const s1 = sp.prompt({ part: 1, parts: [{ question: 'Do you like music?', transcript: 'yes I like', seconds: 30 }], level: { band: 6 } });
  assert.ok(s1.includes('recent Speaking band is about 6.0'));
  assert.ok(s1.includes('a natural band 7.0 spoken answer') && s1.includes('a band 7.0 speaker would say it'));
  const s0 = sp.prompt({ part: 1, parts: [{ question: 'Q', transcript: 'a', seconds: 30 }] });
  assert.ok(s0.includes('band 7.5-8 spoken answer') && !s0.includes('recent Speaking band'));
});

t('Matching headings: mỗi đoạn một câu, tiêu đề xáo và đánh số La Mã, chứng cứ phải nằm đúng đoạn', () => {
  const heads = [
    { text: 'How people look after bees', paragraph: 'A', evidence: sent(0, 4), pairs: [['look after', 'manage']], why_vi: 'Ý chính đoạn A.' },
    { text: 'Rivers and their keepers', paragraph: 'B', evidence: sent(1, 0) },
    { text: 'Trading places in towns', paragraph: 'C', evidence: sent(2, 1) },
    { text: 'Crossing the water', paragraph: 'D', evidence: sent(3, 2) },
    { text: 'Woodland findings', paragraph: 'E', evidence: sent(4, 3) },
    { text: 'A history of farming', paragraph: '' },
    { text: 'Why cities grow', paragraph: '' },
  ];
  const set = C.ieltsRFromAI(base({ headings: heads }), 'headings');
  assert.ok(set, 'bài hợp lệ');
  assert.strictEqual(set.focus, 'headings');
  assert.deepStrictEqual(set.headings.map(x => x.id), ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii']);
  assert.deepStrictEqual(set.headings.map(x => x.text).sort(), heads.map(x => x.text).sort());
  assert.notDeepStrictEqual(set.headings.map(x => x.text), heads.map(x => x.text), 'không giữ thứ tự đoạn');
  assert.deepStrictEqual(set.hunt.map(h => [h.type, h.para, h.q]), [['heading', 'A', 'Đoạn A'], ['heading', 'B', 'Đoạn B'], ['heading', 'C', 'Đoạn C'], ['heading', 'D', 'Đoạn D'], ['heading', 'E', 'Đoạn E']]);
  const hA = set.hunt[0];
  assert.strictEqual(set.headings.find(x => x.id === hA.ans).text, 'How people look after bees');
  assert.deepStrictEqual(hA.ev, [4]);
  assert.deepStrictEqual(hA.pairs, [['look after', 'manage']]);
  // Chấm: đúng tiêu đề + bấm đúng câu ý chính
  assert.deepStrictEqual(C.ieltsRHuntCheck(set, hA.id, 4, hA.ans.toUpperCase()), { loc: true, ok: true, given: hA.ans });
  assert.strictEqual(C.ieltsRHuntCheck(set, hA.id, 0, 'vii' === hA.ans ? 'vi' : 'vii').ok, false);
  // Chứng cứ ở đoạn khác thì bỏ câu đó (tiêu đề vẫn ở danh sách, thành tiêu đề nhiễu)
  const bad = heads.map((h, i) => (i === 1 ? Object.assign({}, h, { evidence: sent(0, 1) }) : h));
  const s2 = C.ieltsRFromAI(base({ headings: bad }), 'headings');
  assert.deepStrictEqual(s2.hunt.map(h => h.para), ['A', 'C', 'D', 'E']);
  assert.strictEqual(s2.headings.length, 7);
  // Dưới 4 câu, hoặc không đủ 2 tiêu đề nhiễu, thì bỏ cả bài
  assert.strictEqual(C.ieltsRFromAI(base({ headings: heads.slice(0, 3).concat(heads.slice(5)) }), 'headings'), null);
  assert.strictEqual(C.ieltsRFromAI(base({ headings: heads.slice(0, 5).concat(heads.slice(5, 6)) }), 'headings'), null);
  // Bài thường không nhận khối headings
  assert.strictEqual(C.ieltsRFromAI(base({ headings: heads })), null);
});

t('Summary completion: đáp án chép trong câu chứng cứ, không quá số từ; chỗ trống hỏng thì điền sẵn, chấm theo chữ trong bài', () => {
  const text = 'The study looked at [1] in towns. Researchers met the [2] who care for them. They also counted [3] near the coast. Results were [4]. Later work examined [5].';
  const gaps = [
    { n: 1, answer: 'local bees', evidence: sent(0, 0), pairs: [['in towns', 'local']] },
    { n: 2, answer: 'people', alts: ['the people'], evidence: sent(1, 1) },
    { n: 3, answer: 'markets', evidence: sent(2, 2) },
    { n: 4, answer: 'every single day', evidence: sent(3, 3) },   // 3 từ > 2: bỏ, điền sẵn
    { n: 5, answer: 'forests', evidence: sent(4, 4) },
  ];
  const set = C.ieltsRFromAI(base({ summary: { title: 'Local studies', text, limit: 2, gaps } }), 'summary');
  assert.ok(set);
  assert.deepStrictEqual(set.hunt.map(h => h.n), [1, 2, 3, 5]);
  assert.ok(set.summary.text.includes('Results were every single day.'), set.summary.text);
  assert.strictEqual(set.hunt[0].q, 'The study looked at ____ in towns.');
  assert.deepStrictEqual(set.hunt[1].alts, ['the people'], 'đáp án khác có trong câu chứng cứ, 2 từ: nhận');
  // Chấm: không phân biệt hoa thường, dấu câu; quá số từ là sai
  const h1 = set.hunt[0];
  assert.strictEqual(C.ieltsRHuntCheck(set, h1.id, h1.ev[0], ' Local Bees. ').ok, true);
  assert.strictEqual(C.ieltsRHuntCheck(set, h1.id, null, 'bees').ok, false);
  assert.strictEqual(C.ieltsRGapOk('the local bees', h1), false, 'quá 2 từ');
  assert.strictEqual(C.ieltsRGapOk('the people', { ans: 'people', alts: ['the people'], limit: 2 }), true);
  // Còn dưới 4 chỗ trống hợp lệ thì bỏ cả bài; còn đánh dấu [n] không có trong gaps cũng bỏ
  assert.strictEqual(C.ieltsRFromAI(base({ summary: { text, limit: 2, gaps: gaps.slice(0, 3) } }), 'summary'), null);
  assert.strictEqual(C.ieltsRFromAI(base({ summary: { text: text + ' See [6].', limit: 2, gaps } }), 'summary'), null);
});

t('Multiple choice: 4 phương án, đáp án A–D có câu chứng cứ; lưu lượt luyện có dạng bài, số đo và câu ôn theo dạng', () => {
  const mcq = [0, 1, 2, 3].map(i => ({ q: 'What does paragraph ' + 'ABCD'[i] + ' say?', options: ['w ' + i, 'x ' + i, 'y ' + i, 'z ' + i], answer: (i + 1) % 4, evidence: sent(i, 2), why_vi: 'Vì câu chứng cứ.' }));
  mcq.push({ q: 'Broken?', options: ['a', 'b', 'c'], answer: 0, evidence: sent(4, 0) });
  const set = C.ieltsRFromAI(base({ mcq }), 'mcq');
  assert.ok(set);
  assert.deepStrictEqual(set.hunt.map(h => [h.id, h.ans]), [['c1', 'B'], ['c2', 'C'], ['c3', 'D'], ['c4', 'A']]);
  assert.deepStrictEqual(C.ieltsRHuntCheck(set, 'c1', set.hunt[0].ev[0], 'b'), { loc: true, ok: true, given: 'B' });
  // Lưu lượt: ghi dạng bài; câu sai vào hộp ôn, nhãn theo dạng
  let ie = C.ieltsRSaveSet(C.normalizeIelts({}), Object.assign({ id: 'set1' }, set));
  const items = [{ kind: 'h', id: 'c1', ok: true, loc: true, given: 'B' }, { kind: 'h', id: 'c2', ok: false, loc: false, given: 'A' }];
  const r = C.ieltsRRecordRun(ie, { set: 'set1', readSec: 120, items }, '2027-02-11');
  assert.strictEqual(r.run.focus, 'mcq');
  assert.deepStrictEqual(C.ieltsRStats(r.ielts, '2027-02-11').byType.mcq, { n: 2, ok: 1, loc: 1 });
  const rv = C.ieltsRReviewList(r.ielts, '2027-02-12');
  assert.deepStrictEqual(rv.map(x => x.title), ['Multiple choice · Local studies']);
  // Dưới 3 câu hợp lệ thì bỏ bài; dạng lạ thì đọc như bài thường
  assert.strictEqual(C.ieltsRFromAI(base({ mcq: mcq.slice(0, 2) }), 'mcq'), null);
  assert.strictEqual(C.ieltsRFocusOk('bogus'), '');
  assert.strictEqual(C.ieltsRFromAI(base({ mcq }), 'bogus'), null);
});

t('Kho bài đọc: soạn theo dạng thì bài mang "type" để server lấy đúng dạng; yêu cầu soạn chỉ hỏi khối của dạng đó', () => {
  const R = B.ielts_r_set;
  const p = R.prompt({ n: 1, avoid: [], topics: ['Urban farming'], type: 'headings' });
  assert.ok(p.includes('Matching headings') && p.includes('"headings"') && !p.includes('"tfng"') && p.includes('Urban farming'));
  assert.ok(R.prompt({ n: 1, type: 'summary' }).includes('NO MORE THAN TWO WORDS'));
  assert.ok(R.prompt({ n: 1, type: 'mcq' }).includes('"mcq"'));
  assert.ok(R.prompt({ n: 1 }).includes('"tfng"'));
  const mcq = [0, 1, 2].map(i => ({ q: 'Q' + i + '?', options: ['a' + i, 'b' + i, 'c' + i, 'd' + i], answer: 0, evidence: sent(i, 1) }));
  // 22/12: bài mới soạn phải dài như bài đề thật (IELTS_R_WORDS), bài giả nối thêm một đoạn cho đủ
  const dai = PARAS.concat([0, 1, 2, 3, 4].map(i => sent(4, i + 5)).join(' '));
  assert.throws(() => R.validate([base({ mcq })], { type: 'mcq' }), /ngắn hơn đề thật/);
  const got = R.validate([base({ mcq, paragraphs: dai })], { type: 'mcq' });
  assert.deepStrictEqual([got.length, got[0].type, got[0].focus], [1, 'mcq', 'mcq']);
  assert.throws(() => R.validate([base({ mcq, paragraphs: dai })], {}), /Không có bài đọc hợp lệ/);
});

console.log(process.exitCode ? '' : '✓ ' + pass + ' test Đợt 6c đều qua');
