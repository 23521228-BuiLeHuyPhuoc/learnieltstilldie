// node tests/phan-unit.test.js — 23/12: bài học chỉ mở và chỉ tính phần của unit sách đúng với bài đó.
// Unit của Grammar for IELTS, Complete IELTS… trộn nhiều kỹ năng, nên bài Writing từng mở ra gặp bài nghe. Bảng loại phần ở server/book-parts.js,
// hàm lọc ở nhóm bt* trong js/core.js. Bài trong test là bịa, chỉ số trang và số unit là của sách.
const assert = require('assert');
const C = require('../js/core.js');
const BU = require('../server/book-units.js');
const { PHAN, unitPhan } = require('../server/book-parts.js');

let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { fail++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const D1 = '2026-12-22', D2 = '2026-12-23', D3 = '2026-12-24';
const def = key => BU.BOOKS.find(b => b.key === key);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// Mọi unit của mọi sách: { key, n, page, to, phan, sids }
const UNITS = [].concat(...BU.BOOKS.map(d => d.titles.map((_, i) => {
  const page = BU.unitPage(d, i + 1), to = BU.unitSpan(d, i + 1).to;
  return { key: d.key, n: i + 1, id: d.key + ':' + (i + 1), page, to, phan: unitPhan(d.key, i + 1, page, to), sids: [].concat(d.all || [], (d.map && d.map[i + 1]) || []) };
})));
const U = id => UNITS.find(u => u.id === id);
const main = (u, need) => range(u.page, u.to).filter(p => C.btPageIn(u.phan, need, p, null));
const need = (sid, u) => C.btNeed(sid, u.phan, u.page, u.to);
const bl = (no, x) => Object.assign({ page: 1, no: String(no), do_vi: '', track: '', kind: 'text', options: [], items: [{ n: '1', q: 'q', a: ['yes'], src: 'key' }] }, x);
const kinds = (spec, nos) => C.btKinds({ mac: 'tv', trang: { 5: spec } }, 5, nos.map(x => (typeof x === 'object' ? bl(x.no, x) : bl(x))));

// ---------- Bảng loại phần ----------
t('Mọi sách có bảng loại phần, loại nào cũng có tên, trang nào cũng nằm trong một unit', () => {
  assert.deepStrictEqual(Object.keys(PHAN).sort(), BU.BOOKS.map(b => b.key).sort());
  Object.keys(PHAN).forEach(key => {
    const b = PHAN[key], us = UNITS.filter(u => u.key === key), ok = k => assert.ok(C.BT_LOAI[k], key + ': loại lạ ' + k);
    if (b.mac) ok(b.mac);
    Object.values(b.don || {}).forEach(ok);
    Object.keys(b.trang || {}).forEach(p => {
      assert.ok(us.some(u => u.page <= p && p <= u.to), key + ' trang ' + p + ' không thuộc unit nào');
      b.trang[p].split(';').forEach(s => { assert.ok(/^\s*[a-z]+(\s+(cuoi|\d+(-\d+)?(,\d+(-\d+)?)*))?\s*$/.test(s), key + ' trang ' + p + ': ' + s); ok(s.trim().split(' ')[0]); });
    });
    Object.keys(b.bai || {}).forEach(n => { assert.ok(us[n - 1], key + ' unit ' + n); b.bai[n].split(';').forEach(s => { assert.ok(/^\s*[a-z]+ \d+(\.\d+|-\d+)?(,\d+(\.\d+|-\d+)?)*\s*$/.test(s), key + ' unit ' + n + ': ' + s); ok(s.trim().split(' ')[0]); }); });
  });
  // Complete IELTS không có loại chung nên trang nào cũng phải ghi
  UNITS.filter(u => u.key === 'cplt').forEach(u => range(u.page, u.to).forEach(p => assert.ok(C.btPageKinds(u.phan, p).length, 'cplt trang ' + p + ' chưa ghi loại')));
});
t('Grammar for IELTS: unit nào cũng có trang nghe mở đầu, và sau khi lọc còn đủ trang ngữ pháp', () => {
  UNITS.filter(u => u.key === 'gfi').forEach(u => {
    assert.ok(range(u.page, u.page + 1).some(p => C.btPageKinds(u.phan, p).join() === 'nghe'), u.id + ' thiếu trang nghe mở đầu');
    const ps = main(u, ['np']);
    assert.ok(ps.length >= 4, u.id + ' còn ' + ps.length + ' trang ngữ pháp');
    assert.ok(C.btPageKinds(u.phan, u.to).includes('np'), u.id + ': trang cuối unit có ô Grammar focus task');
    assert.strictEqual(u.phan.bang, 0);
  });
});
t('Vocabulary for IELTS: bản scan thiếu trang in 72, 73 nên từ unit 13 trang PDF chỉ hơn trang in 2; bài kiểm tra giữa sách không lẫn vào unit', () => {
  const at = n => [U('vfi:' + n).page, U('vfi:' + n).to];
  assert.deepStrictEqual([at(1), at(5), at(6), at(12), at(13), at(14), at(16), at(20), at(21), at(25)], [[12, 15], [32, 35], [38, 43], [70, 75], [76, 77], [78, 81], [88, 91], [106, 111], [114, 117], [130, 133]]);
  assert.ok(BU.bookUnitsFor([{ pdfs: [{ rel: 'x/Vocabulary for IELTS Advanced.pdf' }] }], null)[0].units[12].ghi, 'unit 13 phải nói là thiếu trang');
});
t('Bài học không phải Listening: unit nào gắn vào cũng không mở ra trang nghe, và phần phải làm không có bài nghe', () => {
  let n = 0;
  UNITS.forEach(u => u.sids.forEach(sid => {
    const xs = need(sid, u);
    assert.ok(Array.isArray(xs), sid + ' × ' + u.id + ': chưa biết bài cần phần nào');
    if (/^(l-|p-|bh-pa-)/.test(sid) || !xs.length) return;
    n++;
    assert.ok(!xs.includes('nghe'), sid + ' × ' + u.id);
    const ps = main(u, xs);
    assert.ok(ps.length, sid + ' × ' + u.id + ': không còn trang nào');
    assert.ok(C.btPageKinds(u.phan, ps[0]).join() !== 'nghe', sid + ' × ' + u.id + ' mở trang ' + ps[0]);
  }));
  assert.ok(n > 500, 'chỉ kiểm được ' + n + ' chỗ gắn');
});
t('Unit không có phần nào của bài thì chỉ là bài làm thêm', () => {
  const xs = [].concat(...UNITS.map(u => u.sids.filter(s => need(s, u) && !need(s, u).length).map(s => s + ' ' + u.id))).sort();
  assert.deepStrictEqual(xs, ['g-bo-sung-tinh-luoc epu:28', 'l-tong-quan vfi:24', 's-p1 collinsS:12', 's-p2 collinsS:12', 's-p3 collinsS:12']);
});
t('btNeed: bài nào lấy phần nấy của unit trộn', () => {
  assert.deepStrictEqual(need('w1-tong-quan', U('gfi:11')), ['viet', 'np']);
  assert.deepStrictEqual(main(U('gfi:11'), ['viet', 'np']), [104, 105, 106, 107, 108, 109, 110]);
  assert.deepStrictEqual(need('g-so-sanh-cang-thi-cang', U('gfi:11')), ['np']);
  assert.deepStrictEqual(main(U('gfi:11'), ['np']), [104, 105, 106, 107, 108, 109, 110]);
  assert.deepStrictEqual(C.btKinds(U('gfi:11').phan, 110, [bl('Academic Writing Task 1'), bl('Grammar focus task')]), ['viet', 'np']);
  const c1 = U('cplt:1'), pages = s => [need(s, c1).join(), main(c1, need(s, c1)).join()];
  assert.deepStrictEqual(pages('r-tfng'), ['doc', '11,12,13,14']);
  assert.deepStrictEqual(pages('l-form'), ['nghe', '10,15,16']);
  assert.deepStrictEqual(pages('s-p1'), ['noi', '15']);
  assert.deepStrictEqual(pages('w1-tong-quan'), ['viet', '16,17,18']);
  // Sách dạy riêng một kỹ năng: từ vựng, ngữ pháp trong đó là chất liệu của bài, phần nghe thì không
  assert.deepStrictEqual(need('s-p1', U('collinsS:1')), ['noi', 'np', 'tv', 'pa']);
  assert.deepStrictEqual(need('w2-opinion', U('collinsW:1')), ['viet', 'tv']);
  assert.deepStrictEqual(need('v-health', U('collinsR:2')), ['tv'], 'chủ đề từ vựng chỉ lấy phần từ vựng của sách Reading');
  assert.deepStrictEqual(need('w2-problem', U('vfi:14')), ['viet', 'tv'], 'phần Writing của sách từ vựng là chất liệu của bài viết');
  assert.deepStrictEqual(need('v-city', U('vfi:13')), ['tv']);
  assert.deepStrictEqual(need('l-form', U('collinsL:1')), ['nghe']);
  assert.deepStrictEqual(need('p-nhan', U('epu:10')), ['pa']);
  assert.strictEqual(C.btNeed('w1-line', null, 1, 4), null, 'server bản cũ không gửi bảng: coi cả unit là của bài');
  assert.strictEqual(C.btNeed('', c1.phan, 9, 18), null);
});
t('btNeedAll: mở trong Tủ sách thì học cả unit, trừ phần nghe khi máy không có băng', () => {
  const all = id => C.btNeedAll(U(id).phan, U(id).page, U(id).to);
  assert.deepStrictEqual(all('gfi:11'), ['viet', 'np']);
  assert.ok(all('cplt:1').includes('nghe'), 'Complete IELTS có băng');
  assert.deepStrictEqual(all('vfi:24'), ['nghe'], 'unit toàn bài nghe thì để nguyên');
  assert.strictEqual(C.btNeedAll(null, 1, 2), null);
});
t('btKem, ieltsGuidePick: sách dạy đúng kỹ năng đứng trước sách ngữ pháp gắn thêm, unit làm thêm đứng cuối', () => {
  assert.strictEqual(C.btKem('w1-tong-quan', U('gfi:11').phan), true);
  assert.strictEqual(C.btKem('w1-tong-quan', U('collinsW:1').phan), false);
  assert.strictEqual(C.btKem('w1-tong-quan', U('cplt:1').phan), false);
  assert.strictEqual(C.btKem('g-x', U('gfi:11').phan), false);
  const xs = [{ unitId: 'a:9', phu: true, need: [] }, { unitId: 'a:1', kem: true, need: ['np'] }, { title: 'bài trong de.json' }, { unitId: 'a:2', need: ['viet'] }, { unitId: 'a:3', need: ['viet'] }];
  const ids = us => C.ieltsGuidePick(xs, us, D2).map(x => (x.unitId || 'json') + (x.pickWhy ? ' ' + x.pickWhy : ''));
  assert.deepStrictEqual(ids({}), ['a:2 chua-lam', 'a:3 chua-lam', 'json', 'a:1 chua-lam', 'a:9']);
  // Unit 2 mới làm phần đọc thì với bài Writing vẫn là chưa làm; làm phần viết rồi thì xuống dưới
  assert.deepStrictEqual(ids({ 'a:2': { box: 2, due: D3, day: D1, phan: ['doc'] } })[0], 'a:2 chua-lam');
  assert.deepStrictEqual(ids({ 'a:2': { box: 2, due: D3, day: D1, phan: ['doc', 'viet'] } })[0], 'a:3 chua-lam');
  assert.deepStrictEqual(ids({ 'a:2': { box: 2, due: D3, day: D1 } })[0], 'a:3 chua-lam', 'làm trên giấy là làm cả unit');
});

// ---------- Loại của từng bài ----------
t('btKinds: trang một loại, bài lẻ theo số bài, số bài có chữ kèm theo', () => {
  assert.deepStrictEqual(kinds('nghe', [1, 'Questions 1-6', '']), ['nghe', 'nghe', 'nghe']);
  const p = { mac: 'tv', bai: 'nghe 1.2,1.3,4; noi 6' }, k = nos => C.btKinds(p, 9, nos.map(x => bl(x)));
  assert.deepStrictEqual(k(['1.1', '1.2', '1.3', '1.10', '4', '4.1', '14', 'Exercise 6', '2.1']), ['tv', 'nghe', 'nghe', 'tv', 'nghe', 'nghe', 'tv', 'noi', 'tv']);
  const m = { mac: 'noi', bai: 'nghe 4,6-9' };
  assert.deepStrictEqual(C.btKinds(m, 9, ['04', 'Exercise 05', '07', '10'].map(x => bl(x))), ['nghe', 'noi', 'nghe', 'noi'], 'Mindset in "04"');
  assert.deepStrictEqual(C.btKinds(null, 9, [bl(1)]), [''], 'chưa có bảng thì không biết loại');
});
t('btKinds: trang nhiều phần đi theo thứ tự in, số bài lặp lại là đã sang phần khác', () => {
  assert.deepStrictEqual(kinds('nghe 1-3; viet 1-2', [1, 2, 3, 'Writing 1', 'Writing 2']), ['nghe', 'nghe', 'nghe', 'viet', 'viet']);
  assert.deepStrictEqual(kinds('nghe 1-3; viet 1-2', [2, 3, 1, 2]), ['nghe', 'nghe', 'viet', 'viet'], 'số nhỏ lại');
  assert.deepStrictEqual(kinds('noi 1; nghe 2-3; noi 4-5', [1, 2, 4, 5]), ['noi', 'nghe', 'noi', 'noi']);
  assert.deepStrictEqual(kinds('tv 2-5; nghe 6-7', ['Part 1: 2', 'Part 1: 5', 'Part 1: 6']), ['tv', 'tv', 'nghe'], 'số Part không phải số bài');
  assert.deepStrictEqual(kinds('nghe 3; noi 1-3', ['Questions 1–6', 3, 1, 2]), ['nghe', 'nghe', 'noi', 'noi'], 'Questions 1–6 là số câu');
  assert.deepStrictEqual(kinds('nghe 1-3; viet 1-2', [{ no: 'Writing 2' }]), ['viet'], 'AI bỏ các bài trước vẫn nhận ra nhờ tên phần');
  assert.deepStrictEqual(kinds('tv 1-3; nghe 1-2', [{ no: '2', track: 'CD2 5' }]), ['nghe'], 'có track thì là bài nghe');
});
t('btKinds: ô Grammar focus task cuối trang là ngữ pháp, dù AI ghi số bài thế nào', () => {
  assert.deepStrictEqual(kinds('doc; np cuoi', ['Questions 6-12', 'Grammar focus task']), ['doc', 'np']);
  assert.deepStrictEqual(kinds('nghe; np cuoi', ['Questions 1-3', 'Questions 4-10', '']), ['nghe', 'nghe', 'np']);
  assert.deepStrictEqual(kinds('doc; np cuoi', ['Grammar focus task']), ['np']);
  assert.deepStrictEqual(kinds('doc; np cuoi', ['Questions 1-3']), ['doc']);
});
t('btPageIn: chưa đọc thì theo bảng, đọc rồi thì theo bài thật có trên trang', () => {
  const ph = { mac: 'tv', trang: { 7: 'doc; np cuoi' }, bai: 'nghe 1.2' };
  assert.strictEqual(C.btPageIn(ph, ['np'], 7, null), true);
  assert.strictEqual(C.btPageIn(ph, ['np'], 7, [bl('Questions 1-3')]), false, 'AI không thấy ô ngữ pháp thì trang này không phải làm');
  assert.strictEqual(C.btPageIn(ph, ['tv'], 3, []), true, 'trang chỉ để đọc vẫn thuộc bài');
  assert.strictEqual(C.btPageIn(ph, ['tv'], 3, [bl('1.2')]), false);
  assert.strictEqual(C.btPageIn(null, ['tv'], 3, null), true);
});

// ---------- Điểm theo phần ----------
const bs = [bl(1), bl(2), bl(1, { items: [{ n: '1', q: 'q', a: ['yes'] }, { n: '2', q: 'q', a: ['no'] }] })], ks = ['nghe', 'nghe', 'viet'];
const settle = (r, o) => C.btSettle(r, bs, ks, Object.assign({ need: ['viet'], day: D2, sk: 'writing' }, o));
t('btScore với danh sách bài được tính: bài khác vẫn có kết quả nhưng không vào điểm', () => {
  const s = C.btScore(bs, { ans: { '0.0': 'yes', '2.0': 'yes' }, g: [0, 2] }, [2]);
  assert.deepStrictEqual([s.ok, s.n, s.done, s.per['0.0']], [1, 2, true, true]);
  assert.deepStrictEqual(C.btScore(bs, { ans: {}, g: [0, 1] }, [2]).left, [2]);
});
t('btSettle: chấm bài nghe không làm trang thành đã làm của bài Writing', () => {
  const r = settle({ ans: { '0.0': 'yes', '1.0': 'x' }, g: [0, 1] }, { touch: [0, 1] });
  assert.deepStrictEqual([r.done, r.n, r.k.nghe.done, r.k.nghe.ok, r.k.nghe.can], [undefined, undefined, 1, 1, undefined]);
  assert.strictEqual(C.btPageRes(r, ['viet']).done, false);
  assert.strictEqual(C.btPageRes(r, ['nghe']).done, true, 'bài Listening dùng chung trang thì thấy đã làm');
  const w = settle(Object.assign(r, { ans: Object.assign(r.ans, { '2.0': 'yes', '2.1': 'yes' }), g: [0, 1, 2] }), { touch: [2], day: D3 });
  assert.deepStrictEqual([w.done, w.ok, w.n, w.day, w.sk], [1, 1, 2, D3, 'writing'], 'tổng ở ngoài chỉ có phần viết');
  assert.strictEqual(w.k.nghe.day, D2, 'phần không vừa chấm giữ ngày cũ');
  assert.deepStrictEqual(C.btPageRes(w, ['viet']), { done: true, ok: 1, n: 2, day: D3, few: false });
});
t('btSettle: đang làm lại dở thì giữ điểm cũ, sửa kết quả thì giữ ngày cũ, bỏ trống quá nửa thì ghi few', () => {
  const a = settle({ ans: { '2.0': 'yes', '2.1': 'no' }, g: [2] }, { day: D1 });
  assert.deepStrictEqual(settle(Object.assign({}, a, { g: [], ans: {} }), { touch: [] }).ok, 2, 'mới bấm làm lại');
  const e = settle(Object.assign({}, a, { over: { '2.0': 0 } }), { edit: true, touch: [2] });
  assert.deepStrictEqual([e.ok, e.day], [1, D1]);
  assert.strictEqual(settle({ ans: {}, g: [2] }, {}).few, 1);
  assert.strictEqual(settle({ ans: { '2.0': 'yes', '2.1': 'no' }, g: [2] }, {}).few, undefined);
});
t('btSettle: unit chưa có bảng loại phần và đề mẫu vẫn tính cả trang như cũ', () => {
  const r = C.btSettle({ ans: { '0.0': 'yes' }, g: [0, 1, 2] }, bs, null, { day: D2, sk: 'reading' });
  assert.deepStrictEqual([r.done, r.ok, r.n, r.day, r.sk, r.few, r.k], [1, 1, 4, D2, 'reading', 1, undefined]);
  assert.strictEqual(C.btSettle({ g: [0] }, bs, null, { day: D2 }).done, undefined);
  const cu = C.btSettle({ done: 1, ok: 3, n: 4, day: D1, g: [0], ans: {} }, bs, null, { day: D2 });
  assert.deepStrictEqual([cu.done, cu.ok, cu.day], [1, 3, D1], 'làm lại dở dang thì điểm lần trước còn nguyên');
});
t('btPageRes: trang chấm từ trước khi có bảng loại phần giữ nguyên điểm', () => {
  assert.deepStrictEqual(C.btPageRes({ done: 1, ok: 3, n: 12, day: D1 }, ['viet']), { done: true, ok: 3, n: 12, day: D1, few: false });
  assert.strictEqual(C.btPageRes(undefined, ['viet']).done, false);
});
t('btClear: làm lại phần của bài học, câu trả lời và điểm của phần khác giữ nguyên', () => {
  const r = settle({ ans: { '0.0': 'yes', '1.0': 'yes', '2.0': 'yes' }, over: { '2.1': 1 }, open: {}, g: [0, 1, 2], skip: [] }, {}), before = JSON.stringify(r);
  const a = C.btClear(r, [2]);
  assert.deepStrictEqual([a.ans, a.over, a.g, a.done], [{ '0.0': 'yes', '1.0': 'yes' }, {}, [0, 1], 1], 'làm lại một trang: điểm lần trước còn');
  const b = C.btClear(r, [2], ['viet']);
  assert.deepStrictEqual([b.done, b.k.viet.done, b.k.nghe.done], [undefined, 0, 1], 'làm lại cả unit: xóa điểm phần viết');
  assert.strictEqual(JSON.stringify(r), before, 'không sửa dữ liệu vào');
});
t('btUnitSum, btRunSum, btSave: cộng theo phần, cắt câu cũ không mất điểm từng phần', () => {
  const run = { 5: settle({ ans: { '2.0': 'yes', '2.1': 'no' }, g: [2] }, {}), 6: settle({ ans: { '0.0': 'yes' }, g: [0, 1] }, {}) };
  assert.deepStrictEqual(C.btUnitSum(run, [5], ['viet']), { pages: 1, done: 1, all: true, ok: 2, n: 2 });
  assert.strictEqual(C.btUnitSum(run, [5, 6], ['viet']).all, false);
  let ie = C.btSave(C.btSave({}, 'cplt:1', 5, Object.assign({ t: 1 }, run[5])), 'cplt:1', 6, Object.assign({ t: 2 }, run[6]));
  assert.deepStrictEqual([C.btRunSum(ie, 'cplt:1', ['viet']).n, C.btRunSum(ie, 'cplt:1', ['nghe']).n, C.btRunSum(ie, 'cplt:1', ['doc']).pages], [2, 2, 0]);
  for (let i = 0; i < C.BT_KEEP_ANS; i++) ie = C.btSave(ie, 'evu:' + (i + 1), 10, { t: 100 + i, ans: { '0.0': 'x' }, g: [] });
  assert.deepStrictEqual([ie.exRuns['cplt:1'][5].ans, C.btRunSum(ie, 'cplt:1', ['viet']).ok, C.btRunSum(ie, 'cplt:1', ['nghe']).ok], [undefined, 2, 1]);
});

// ---------- Bài đã làm từ trước, và server bản cũ ----------
const cuData = () => ({ t: 77, v: 5, day: D1, ans: { '0.0': 'yes', '1.0': 'x', '2.0': 'yes', '2.1': 'sai' }, over: {}, open: {}, g: [0, 1, 2], skip: [], done: 1, ok: 2, n: 4, xp: 1, sk: 'reading' });
const bo = r => { const x = Object.assign({}, r); delete x.k; return x; };
t('btSplit: bản ghi cũ chỉ được thêm điểm từng phần, câu trả lời, điểm, ngày, mốc giờ giữ nguyên', () => {
  const r = cuData(), before = JSON.stringify(r), tron = C.btSplit(r, bs, ks), mot = C.btSplit(r, bs, ['nghe', 'nghe', 'nghe']);
  assert.deepStrictEqual(bo(tron), r); assert.deepStrictEqual(bo(mot), r); assert.strictEqual(JSON.stringify(r), before);
  assert.deepStrictEqual([tron.k.nghe.ok, tron.k.nghe.n, tron.k.viet.ok, tron.k.viet.n, tron.k.viet.day], [1, 2, 1, 2, D1]);
  assert.deepStrictEqual([mot.k.nghe.ok, mot.k.nghe.n, mot.k.nghe.day], [2, 4, D1]);
  // Phần nghe thành tùy chọn: bài cũ vẫn xem lại được và vẫn là đã làm ở phần nghe, chỉ không còn tính cho bài Writing
  assert.strictEqual(C.btPageRes(mot, ['nghe']).done, true); assert.strictEqual(C.btPageRes(mot, ['viet']).done, false);
  assert.deepStrictEqual(C.btPageRes(tron, ['viet']), { done: true, ok: 1, n: 2, day: D1, few: false });
  assert.strictEqual(C.btSplit(tron, bs, ks), null, 'đã tách rồi thì thôi');
});
t('btSplit: chấm lại ra điểm khác, chưa chấm xong hay không còn câu trả lời thì để yên bản ghi trộn', () => {
  assert.strictEqual(C.btSplit(Object.assign(cuData(), { ok: 3 }), bs, ks), null, 'luật chấm đã đổi');
  assert.strictEqual(C.btSplit(Object.assign(cuData(), { g: [0] }), bs, ks), null);
  assert.strictEqual(C.btSplit({ t: 1, day: D1, ok: 2, n: 4, done: 1 }, bs, ks), null, 'bản đã cắt câu trả lời');
  assert.strictEqual(C.btSplit({ ans: {}, g: [0] }, bs, ks), null);
  const mot = C.btSplit({ t: 1, day: D1, ok: 3, n: 4, done: 1, few: 1 }, bs, ['tv', 'tv', 'tv']);
  assert.deepStrictEqual([C.btPageRes(mot, ['tv']).ok, C.btPageRes(mot, ['tv']).few], [3, true], 'trang một loại thì dùng điểm đã lưu');
});
t('btSplitPages: trang nghe chấm từ trước không còn tính cho bài Writing, dữ liệu cũ không đổi; trang trộn và sách lạ để yên', () => {
  const units = BU.bookUnitsFor([{ pdfs: [{ rel: 'x/Cambridge Grammar for IELTS.pdf' }, { rel: 'x/Vocabulary for IELTS Advanced.pdf' }] }], null);
  const runs = { 'gfi:11': { 103: cuData(), 107: cuData(), 110: cuData() }, 'vfi:1': { 12: cuData() }, 'mau:9': { 1: cuData() } }, ie = { exRuns: runs }, before = JSON.stringify(ie);
  const w1 = { id: 'w1-tong-quan', skill: 'writing', task: 1 }, ex = ['gfi:11|viet,np'];
  assert.ok(units.some(b => b.key === 'gfi') && units.some(b => b.key === 'vfi'));
  const out = C.btSplitPages(ie, units);
  assert.strictEqual(JSON.stringify(ie), before, 'không sửa dữ liệu vào');
  Object.keys(runs).forEach(id => Object.keys(runs[id]).forEach(p => assert.deepStrictEqual(bo(out.exRuns[id][p]), runs[id][p], id + ' ' + p)));
  assert.deepStrictEqual(['gfi:11#103', 'gfi:11#107', 'gfi:11#110', 'vfi:1#12', 'mau:9#1'].map(x => Object.keys(out.exRuns[x.split('#')[0]][x.split('#')[1]].k || {}).join()), ['nghe', 'np', '', '', '']);
  assert.strictEqual(C.btSplitPages(out, units), null, 'lần sau không ghi lại nữa');
  assert.strictEqual(C.btSplitPages(ie, units.map(b => Object.assign({}, b, { units: b.units.map(u => { const y = Object.assign({}, u); delete y.phan; return y; }) }))), null, 'server cũ');
  const chi = C.btSplitPages({ exRuns: { 'gfi:11': { 103: cuData() } } }, units);
  assert.deepStrictEqual(C.lessonWork(chi, w1, D1, ex), []);
  assert.strictEqual(C.btRunSum(chi, 'gfi:11', ['nghe']).ok, 2);
});
t('btChuaTach: server cũ thì sách trộn bài nghe chưa tính cho bài không phải Listening', () => {
  assert.deepStrictEqual([['w1-tong-quan', 'gfi:11'], ['v-city', 'vfi:13'], ['r-tfng', 'cplt:1'], ['l-form', 'cplt:1'], ['r-summary', 'collinsR:2'], ['', 'gfi:11']].map(x => C.btChuaTach(x[0], x[1], undefined)), [true, true, true, false, false, false]);
  assert.strictEqual(C.btChuaTach('w1-tong-quan', 'gfi:11', { mac: 'np' }), false);
});
t('Lưu bài mới không làm mất hay đổi bài cũ của unit khác, trang khác', () => {
  const cu = { 'collinsR:2': { 16: cuData(), 17: cuData() }, 'mau:12': { 1: cuData() } }, before = JSON.stringify(C.normalizeIelts({ exRuns: cu }).exRuns);
  const ie = C.btSave({ exRuns: cu }, 'gfi:11', 107, settle({ t: 99, ans: { '2.0': 'yes' }, g: [2] }, {}));
  const sau = Object.assign({}, ie.exRuns); delete sau['gfi:11'];
  assert.strictEqual(JSON.stringify(sau), before);
});
t('Server bản cũ không gửi bảng loại phần: chạy như trước, không lọc, không ghi trường mới', () => {
  // Trong app.js: u.phan là undefined thì need là null, và lời nhắc mở lại start.bat hiện ở đầu khối
  ['w1-tong-quan', 'g-x', 'v-city', 's-p1', 'l-form'].forEach(sid => assert.strictEqual(C.btNeed(sid, undefined, 103, 110), null, sid));
  assert.strictEqual(C.btNeedAll(undefined, 103, 110), null);
  assert.strictEqual(C.btExId('gfi:11', null), 'gfi:11');
  assert.strictEqual(C.btKem('w1-tong-quan', undefined), false);
  range(103, 110).forEach(p => assert.strictEqual(C.btPageIn(undefined, null, p, bs), true));
  assert.strictEqual(C.btSplit(cuData(), bs, C.btKinds(undefined, 5, bs)), null);
  const r = C.btSettle({ ans: { '0.0': 'yes' }, g: [0, 1, 2] }, bs, null, { need: null, day: D2, sk: 'writing', touch: [0, 1, 2] });
  assert.deepStrictEqual([r.done, r.ok, r.n, 'k' in r], [1, 1, 4, false]);
  const ie = C.btSave({}, 'gfi:11', 103, r);
  assert.deepStrictEqual(C.btRunSum(ie, 'gfi:11', null).n, 4);
  assert.deepStrictEqual(C.lessonWork(ie, { id: 'w1-tong-quan', skill: 'writing' }, D1, ['gfi:11']).map(w => w.n), [4]);
  assert.strictEqual(C.ieltsUnitRecord({}, 'gfi:11', 4, D2, null).units['gfi:11'].phan, undefined);
  assert.deepStrictEqual(C.ieltsGuidePick([{ unitId: 'a:1' }, { unitId: 'a:2' }], {}, D2).map(x => x.unitId), ['a:1', 'a:2']);
});

// ---------- Tiến độ bài học ----------
t('Bài học: làm phần nghe của unit thì bài Writing chưa có bài tập; làm phần viết thì có', () => {
  const w1 = { id: 'w1-tong-quan', skill: 'writing', task: 1 }, ex = [C.btExId('cplt:1', ['viet'])];
  assert.deepStrictEqual(ex, ['cplt:1|viet']); assert.deepStrictEqual(C.btExOf(ex[0]), { id: 'cplt:1', need: ['viet'] }); assert.deepStrictEqual(C.btExOf('mau:12'), { id: 'mau:12', need: null });
  const nghe = C.btSave({}, 'cplt:1', 16, settle({ ans: { '0.0': 'yes' }, g: [0, 1] }, { need: ['nghe'], sk: 'listening' }));
  assert.deepStrictEqual(C.lessonWork(nghe, w1, D1, ex), []);
  assert.strictEqual(C.lessonWork(nghe, { id: 'l-form', skill: 'listening' }, D1, ['cplt:1|nghe']).length, 1);
  const ca = C.btSave(nghe, 'cplt:1', 16, settle(Object.assign({}, nghe.exRuns['cplt:1'][16], { ans: { '0.0': 'yes', '2.0': 'yes' }, g: [0, 1, 2] }), { touch: [2] }));
  assert.deepStrictEqual(C.lessonWork(ca, w1, D1, ex).map(w => [w.id, w.kind, w.ok, w.n]), [['cplt:1', 'sach', 1, 2]]);
  assert.strictEqual(C.studyWeek(ca, D2).skills.listening.n, 2, 'câu nghe vẫn vào số câu nghe đã chấm trong tuần');
});
t('Hộp ôn của unit: ghi phần đã làm, làm thêm phần khác không đổi hạn ôn; làm trên giấy là cả unit', () => {
  let ie = C.ieltsUnitRecord({}, 'cplt:1', 5, D1, ['doc']);
  const e = ie.units['cplt:1'];
  assert.deepStrictEqual(e.phan, ['doc']);
  assert.ok(C.ieltsUnitCovers(e, ['doc']) && !C.ieltsUnitCovers(e, ['viet']) && !C.ieltsUnitCovers(null, ['doc']));
  assert.deepStrictEqual(C.lessonWork(ie, { id: 'w1-tong-quan', skill: 'writing' }, D1, ['cplt:1|viet']), [], 'hộp ghi phần đọc thì không phải bài viết làm trên giấy');
  ie = C.ieltsUnitAddPhan(ie, 'cplt:1', ['viet']);
  assert.deepStrictEqual([ie.units['cplt:1'].phan, ie.units['cplt:1'].box, ie.units['cplt:1'].due], [['doc', 'viet'], e.box, e.due]);
  assert.deepStrictEqual(C.ieltsUnitRecord(ie, 'cplt:1', 3, e.due, ['doc']).units['cplt:1'].phan, ['doc', 'viet'], 'ôn lại một phần không quên phần kia');
  const giay = C.ieltsUnitRecord(ie, 'cplt:1', 3, D2);
  assert.strictEqual(giay.units['cplt:1'].phan, undefined);
  assert.strictEqual(C.lessonWork(giay, { id: 'w1-tong-quan', skill: 'writing' }, D1, ['cplt:1|viet'])[0].giay, 1);
  assert.strictEqual(C.ieltsUnitRecord(giay, 'cplt:1', 3, D3, ['doc']).units['cplt:1'].phan, undefined, 'đã làm cả unit thì vẫn là cả unit');
  assert.deepStrictEqual(C.ieltsUnitAddPhan({}, 'cplt:9', ['doc']).units, {});
});

console.log((fail ? '✗ ' + fail + ' lỗi, ' : '✓ ') + pass + '/' + (pass + fail) + ' test phần của unit đạt');
