// node tests/doc-sau-dang.test.js — 22/12/2026: sáu dạng thêm của Luyện đọc (Yes/No/Not Given, Matching features, Matching sentence
// endings, Sentence completion, Diagram label, Short answer). Bài mẫu là bài Gemini soạn thật; mỗi phép thử làm hỏng một chỗ rồi xem
// bộ lọc có bỏ đúng câu đó không.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const R = require('../server/prompts.js').BUFFER.ielts_r_set;
const AI = require('../server/ai.js');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'doc-sau-dang.json'), 'utf8'));

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const TYPES = ['ynng', 'match-features', 'endings', 'sentence', 'diagram', 'short'];
const LIST = { ynng: r => r.ynng, 'match-features': r => r.features.items, endings: r => r.endings.items, sentence: r => r.sentences, diagram: r => r.diagram.gaps, short: r => r.short };
// Bản sao của bài mẫu sau khi sửa một chỗ
const mut = (type, fn) => { const r = JSON.parse(JSON.stringify(FX[type])); if (fn) fn(r, LIST[type](r)); return C.ieltsRFromAI(r, type); };
const N = {}; TYPES.forEach(k => { N[k] = LIST[k](FX[k]).length; });
const has = (set, q) => set.hunt.some(h => h.q === q);

t('Bài soạn thật: đủ câu, dài như một bài đề thật, mỗi câu chứng cứ có trong bài', () => {
  TYPES.forEach(k => {
    const s = mut(k);
    assert.ok(s, k);
    assert.strictEqual(s.focus, k);
    assert.strictEqual(s.hunt.length, N[k], k);
    assert.ok(s.words >= C.IELTS_R_WORDS.min && s.words <= 1000, k + ': ' + s.words + ' từ');
    const sents = C.ieltsRSents(s);
    s.hunt.forEach(h => { assert.ok(h.ev.length && h.ev.every(i => sents[i]), k + ' ' + h.id); assert.ok(h.pairs.length, k + ' ' + h.id + ' thiếu cặp diễn đạt'); });
    assert.strictEqual(new Set(s.hunt.map(h => h.id)).size, s.hunt.length, k + ' trùng mã câu');
  });
});

t('Thiếu câu chứng cứ, hoặc câu chứng cứ không có trong bài: bỏ câu đó; còn dưới 4 câu thì bỏ cả bài', () => {
  TYPES.forEach(k => {
    [undefined, '', 'The mayor opened a new swimming pool next to the old cinema last summer.'].forEach(ev => {
      const s = mut(k, (r, l) => { l[l.length - 1].evidence = ev; });
      // Hình có chỗ trống không kiểm được thì bỏ cả bài; ynng: câu cuối là Not Given, bài vẫn còn một câu Not Given khác
      if (k === 'diagram') return assert.strictEqual(s, null, 'hình có nhãn không chứng cứ');
      assert.ok(s, k); assert.strictEqual(s.hunt.length, N[k] - 1, k + ' với chứng cứ ' + JSON.stringify(ev));
    });
    assert.strictEqual(mut(k, (r, l) => { l.forEach((x, i) => { if (i >= 3) x.evidence = ''; }); }), null, k + ': còn 3 câu');
  });
});

t('Hai đáp án cùng đúng: AI tự ghi đáp án khác ở "also" thì bỏ câu', () => {
  TYPES.forEach(k => {
    const s = mut(k, (r, l) => { l[l.length - 1].also = ['another answer']; });
    assert.strictEqual(s.hunt.length, N[k] - 1, k);
    assert.strictEqual(mut(k, (r, l) => { l[0].also = ['', ' ']; }).hunt.length, N[k], k + ': also rỗng vẫn nhận');
  });
});

t('Ba dạng gõ từ: đáp án phải nằm trong câu chứng cứ, đủ ngắn, không lộ trong câu hỏi', () => {
  ['sentence', 'diagram', 'short'].forEach(k => {
    // Dạng hình: đáp án sai mà vẫn in lên hình thì người học đọc nhãn sai, nên bỏ cả bài
    const drop = (why, fn) => { const s = mut(k, fn); assert.strictEqual(k === 'diagram' ? s : s.hunt.length, k === 'diagram' ? null : N[k] - 1, k + ': ' + why); };
    drop('đáp án không có trong bài', (r, l) => { l[0].answer = 'purple balloons'; });
    drop('đáp án có trong bài nhưng ở câu khác', (r, l) => { l[0].answer = l[1].answer; });
    assert.strictEqual(mut(k, (r, l) => { l[0].answer = l[0].evidence.split(' ').slice(0, 5).join(' '); }).hunt.length, N[k] - 1, k + ': quá số từ');
    drop('không có đáp án', (r, l) => { l[0].answer = ''; });
  });
  assert.strictEqual(mut('short', (r, l) => { l[0].q = 'What happens in late summer?'; }).hunt.length, N.short - 1, 'câu hỏi chứa đáp án');
  assert.strictEqual(mut('short', (r, l) => { l[0].q = 'Name the season'; }).hunt.length, N.short - 1, 'không phải câu hỏi');
  assert.strictEqual(mut('sentence', (r, l) => { l[1].text = 'Workers often cut the roots.'; }).hunt.length, N.sentence - 1, 'không có chỗ trống');
  assert.strictEqual(mut('sentence', (r, l) => { l[1].text = 'Workers often cut ____ and ____.'; }).hunt.length, N.sentence - 1, 'hai chỗ trống');
  // Chép nguyên văn câu trong bài: chỉ cần dò chữ, không còn là câu hỏi đọc hiểu
  assert.strictEqual(mut('sentence', (r, l) => { l[2].text = l[2].evidence.replace('biochar', '____'); }).hunt.length, N.sentence - 1);
});

t('Đáp án đứng cặp "A and B": điền A hay B đều đúng nên bỏ, trừ khi câu hỏi đã nhắc từ kia', () => {
  const extra = 'Local crews filled every trench with sharp sand and washed gravel before the planting began.';
  const make = text => mut('sentence', (r, l) => { r.paragraphs[2] += ' ' + extra; l.push({ text, answer: 'washed gravel', alts: [], evidence: extra, pairs: [], also: [], why_vi: '' }); });
  assert.strictEqual(make('Before trees went in, workers put ____ into the holes.').hunt.length, N.sentence);
  assert.strictEqual(make('Before trees went in, workers put sand mixed with ____ into the holes.').hunt.length, N.sentence + 1);
});

t('Yes/No/Not Given: phải có đủ ba loại đáp án, đáp án lạ thì bỏ, cùng một câu mà hai đáp án thì bỏ cả hai', () => {
  const s = mut('ynng');
  assert.deepStrictEqual(Array.from(new Set(s.hunt.map(h => h.ans))).sort(), ['N', 'NG', 'Y']);
  assert.ok(s.hunt.every((h, i) => !i || h.ev[0] >= s.hunt[i - 1].ev[0]), 'theo thứ tự trong bài');
  assert.strictEqual(mut('ynng', (r, l) => { l.forEach(x => { if (x.answer === 'NO') x.answer = 'YES'; }); }), null, 'không còn câu No');
  assert.strictEqual(mut('ynng', (r, l) => { l[0].answer = 'MAYBE'; }).hunt.length, N.ynng - 1);
  const q = FX.ynng.ynng[0].statement;
  const twice = mut('ynng', (r, l) => { l.push(Object.assign({}, l[0], { answer: 'NO' })); });
  assert.ok(!has(twice, q)); assert.strictEqual(twice.hunt.length, N.ynng - 1);
  assert.strictEqual(mut('ynng', (r, l) => { l.push(Object.assign({}, l[0])); }).hunt.length, N.ynng, 'lặp y hệt thì giữ một');
  const h = s.hunt.find(x => x.ans === 'NG');
  assert.deepStrictEqual(C.ieltsRHuntCheck(s, h.id, h.ev[0], 'NG'), { loc: true, ok: true, given: 'NG' });
  assert.deepStrictEqual(C.ieltsRHuntCheck(s, h.id, null, 'n'), { loc: false, ok: false, given: 'N' });
});

t('Matching features: câu chứng cứ phải nói về đúng một người trong danh sách, câu hỏi không nhắc tên', () => {
  const s = mut('match-features');
  assert.deepStrictEqual(s.features.options.map(x => x.text), FX['match-features'].features.options.slice().sort());
  assert.deepStrictEqual(s.features.options.map(x => x.id), ['A', 'B', 'C', 'D', 'E']);
  s.hunt.forEach(h => { const it = FX['match-features'].features.items.find(x => x.statement === h.q); assert.strictEqual(s.features.options.find(x => x.id === h.ans).text, it.feature); });
  const less = fn => mut('match-features', fn).hunt.length;
  const M = N['match-features'];
  assert.strictEqual(less((r, l) => { l[1].feature = l[2].feature; }), M - 1, 'chứng cứ nói về người khác');
  assert.strictEqual(less((r, l) => { l[1].feature = 'John Nobody'; }), M - 1, 'tên không có trong danh sách');
  assert.strictEqual(less((r, l) => { l[1].statement = 'Lindqvist worked with recorded voices.'; }), M - 1, 'câu hỏi lộ tên');
  // Câu chứng cứ nhắc hai người: không chắc ai nói
  assert.strictEqual(less((r, l) => { const ev = l[2].evidence, two = ev.replace('Okafor', 'Okafor and Takahashi'); r.paragraphs = r.paragraphs.map(p => p.replace(ev, two)); l[2].evidence = two; }), M - 1);
  assert.strictEqual(mut('match-features', r => { r.features.options.push('Someone Unmentioned'); }), null, 'danh sách có người không hề có trong bài');
  assert.strictEqual(mut('match-features', r => { r.features.options.push(r.features.options[0]); }), null, 'hai mục trùng nhau');
  const h = s.hunt[0];
  assert.strictEqual(C.ieltsRHuntCheck(s, h.id, h.ev[0], h.ans.toLowerCase()).ok, true);
  s.features.options.filter(x => x.id !== h.ans).forEach(x => assert.strictEqual(C.ieltsRHuntCheck(s, h.id, h.ev[0], x.id).ok, false));
});

t('Matching sentence endings: vế sau xáo, dư ít nhất hai vế, hai vế gần như một thì bỏ', () => {
  const s = mut('endings');
  assert.strictEqual(s.endings.length, 8);
  s.hunt.forEach(h => { const it = FX.endings.endings.items.find(x => h.q === x.start + ' …'); assert.strictEqual(s.endings.find(x => x.id === h.ans).text, it.ending.replace(/\.$/, '')); });
  assert.notDeepStrictEqual(s.hunt.map(h => h.ans), ['A', 'B', 'C', 'D', 'E'], 'thứ tự vế sau không lộ đáp án');
  assert.strictEqual(mut('endings', r => { r.endings.extra = r.endings.extra.slice(0, 1); }), null, 'chỉ dư một vế');
  const near = mut('endings', r => { r.endings.extra.push(r.endings.items[0].ending.replace('early', 'old')); });
  assert.strictEqual(near.hunt.length, N.endings - 1); assert.ok(!has(near, FX.endings.endings.items[0].start + ' …'));
  assert.strictEqual(mut('endings', (r, l) => { l[1].ending = l[0].ending; }), null, 'hai câu chung một vế: còn 3 câu nên bỏ cả bài');
});

t('Diagram: chỗ trống hỏng thì hiện đáp án trên hình; số chỗ trống không khớp thì bỏ cả bài', () => {
  const s = mut('diagram');
  assert.strictEqual(s.diagram.parts.length, FX.diagram.diagram.parts.length);
  s.hunt.forEach(h => { assert.strictEqual(s.diagram.parts.filter(p => p.includes('[' + h.n + ']')).length, 1); assert.ok(h.q.includes('____')); });
  const b = mut('diagram', (r, l) => { l[4].also = ['foam']; });
  assert.strictEqual(b.hunt.length, 4);
  assert.ok(b.diagram.parts.some(p => p.includes(FX.diagram.diagram.gaps[4].answer)) && !b.diagram.parts.some(p => p.includes('[5]')));
  assert.strictEqual(mut('diagram', r => { r.diagram.parts.push('hidden part made of [6]'); }), null, 'hình có số không ai hỏi');
  assert.strictEqual(mut('diagram', r => { r.diagram.parts = r.diagram.parts.slice(0, 3); }), null);
  assert.strictEqual(mut('diagram', r => { r.diagram.kind = 'whatever'; }).diagram.kind, 'layers');
});

t('Chấm câu gõ từ: số viết bằng chữ hay bằng số, gạch nối, chính tả Anh hay Mỹ, a/an/the, quá số từ', () => {
  const h = (ans, limit, o) => Object.assign({ type: 'short', q: 'What?', ans, alts: [], limit, num: true, ev: [0] }, o);
  const ok = (g, x) => C.ieltsRGapOk(g, x);
  assert.ok(ok('14', h('fourteen', 2)) && ok('Fourteen', h('14', 2)) && ok('twenty-five', h('25', 2)));
  assert.ok(ok('2,000 metres', h('2000 metres', 2)) && ok('30 per cent', h('30%', 2)));
  assert.ok(ok('solar powered pumps', h('solar-powered pumps', 3)) && ok('solar-powered pumps', h('solar-powered pumps', 2)), 'gạch nối tính một từ');
  assert.ok(!ok('solar powered pumps', h('solar-powered pumps', 2)), 'viết rời thành ba từ, quá hai từ');
  assert.ok(ok('grey colour', h('gray color', 2)) || ok('colour', h('color', 2)));
  assert.ok(ok('25 square metres', h('25 square metres', 2)), 'con số không tính vào số từ');
  assert.ok(!ok('about 25 square metres', h('25 square metres', 2)));
  assert.ok(!ok('metre', h('metres', 2)) && !ok('', h('x', 2)) && !ok(undefined, h('x', 2)));
  // Mạo từ: được khi còn trong số từ và trước chỗ trống chưa có từ hạn định
  const gap = (q, ans) => h(ans, 2, { type: 'sentence', q });
  assert.ok(ok('the river', gap('Water flows into ____.', 'river')));
  assert.ok(!ok('the river', gap('Water flows into the ____.', 'river')) && !ok('a river', gap("Near the city's ____ there is a park.", 'river')));
  assert.ok(!ok('the deep river', gap('Water flows into ____.', 'deep river')), 'ba từ');
  assert.strictEqual(C.ieltsRWordCount('well-known 1990s 25% twelve', true), 1);
  assert.strictEqual(C.ieltsRWordCount('well-known 25', false), 2);
});

t('Làm một lượt: câu sai vào hộp ôn đúng dạng, số đo có đủ dạng mới', () => {
  TYPES.forEach(k => {
    const set = Object.assign({ id: 'set-' + k }, mut(k));
    const ie = C.ieltsRSaveSet(C.normalizeIelts({}), set);
    const items = set.hunt.map((h, i) => { const r = C.ieltsRHuntCheck(set, h.id, i === 0 ? null : h.ev[0], i === 0 ? 'zzz' : h.ans); return { kind: 'h', id: h.id, ok: r.ok, loc: r.loc, given: r.given, pick: i === 0 ? null : h.ev[0] }; });
    assert.deepStrictEqual(items.map(x => x.ok), set.hunt.map((_, i) => i !== 0), k);
    const out = C.ieltsRRecordRun(ie, { set: set.id, readSec: 200, items }, '2027-02-11');
    assert.strictEqual(out.run.focus, k);
    const type = set.hunt[0].type;
    assert.deepStrictEqual(C.ieltsRStats(out.ielts, '2027-02-11').byType[type], { n: N[k], ok: N[k] - 1, loc: N[k] - 1 });
    const rv = C.ieltsRReviewList(out.ielts, '2027-02-12');
    assert.deepStrictEqual(rv.map(x => x.qid), [set.hunt[0].id]);
    assert.ok(rv[0].title.startsWith(C.IELTS_R_FOCUS[k].label), rv[0].title);
    // Lưu rồi đọc lại (như F5) vẫn còn đủ hình, danh sách
    const back = C.normalizeIelts(JSON.parse(JSON.stringify(out.ielts))).rSets[set.id];
    assert.deepStrictEqual(back, JSON.parse(JSON.stringify(out.ielts.rSets[set.id])));
  });
});

t('Yêu cầu soạn: mỗi dạng hỏi đúng khối của mình, có "also", không vượt giới hạn lệnh; bài quá ngắn thì báo để soạn lại', () => {
  const key = { ynng: '"ynng"', 'match-features': '"features"', endings: '"endings"', sentence: '"sentences"', diagram: '"diagram"', short: '"short"' };
  TYPES.forEach(k => {
    assert.strictEqual(C.ieltsRFocusOk(k), k);
    assert.ok(C.ieltsTypeLabel('reading', k) !== k, k + ' phải là dạng có trong bảng dạng câu Reading');
    const p = R.prompt({ n: 1, type: k, topics: ['Water'], avoid: ['bees'] });
    assert.ok(p.includes(key[k]) && p.includes('"also"') && p.includes('750-900 words') && p.includes('Water') && !/undefined|\$\{/.test(p), k);
    Object.keys(key).filter(x => x !== k).forEach(x => assert.ok(!p.includes(key[x] + ':'), k + ' lẫn khối ' + x));
    assert.ok(p.length < 8000, k);
    const got = R.validate([FX[k]], { type: k });
    assert.deepStrictEqual([got.length, got[0].type], [1, k]);
    assert.throws(() => R.validate([FX[k]], { type: 'mcq' }), /Không có bài đọc hợp lệ/);
  });
  const cut = JSON.parse(JSON.stringify(FX.short)); cut.paragraphs = cut.paragraphs.slice(0, 5); cut.short = cut.short.slice(0, 5);
  assert.throws(() => R.validate([cut], { type: 'short' }), /ngắn hơn đề thật|Không có bài đọc hợp lệ/);
  assert.strictEqual(AI.printTimeoutSec('ielts_r_set'), 300); assert.strictEqual(AI.printTimeoutSec('vocab_quiz'), 180);
});

console.log(process.exitCode ? '' : '✓ ' + pass + ' test sáu dạng đọc đều qua');
