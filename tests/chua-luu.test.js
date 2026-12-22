// Phần chưa kịp lưu lúc đóng trang: ghi lại chỗ khác, lần mở sau áp đúng chỗ, không đè dữ liệu nơi khác vừa đổi
const C = require('../js/core.js');
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('✓ ' + name); } catch (e) { fail++; console.log('✗ ' + name + ': ' + e.message); } };
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' ' + x + ' ≠ ' + y); };
const copy = x => JSON.parse(JSON.stringify(x));
const base = { xp: 100, days: { '2026-12-22': { quests: [{ id: 'new', progress: 1 }, { id: 'review', progress: 5 }] } }, ielts: { wDraft: { text: 'The chart' }, attempts: [{ id: 'a1', score: 20 }, { id: 'a2', score: 30 }] }, tags: ['x', 'y'], cu: 1 };
const edit = () => { const s = copy(base); s.xp = 110; s.days['2026-12-22'].quests[0].progress = 2; s.ielts.wDraft.text = 'The chart shows how'; s.ielts.attempts.push({ id: 'a3', score: 10 }); s.tags = ['x', 'z']; delete s.cu; s.moi = { a: 1 }; return s; };

t('áp lại đủ mọi chỗ đã đổi vào bản cũ trên server', () => {
  const mine = edit(), r = C.unsavedApply(copy(base), C.unsavedDiff(base, mine));
  eq(r.data, Object.assign(copy(base), mine, {}) && (() => { const x = copy(mine); return x; })(), 'dữ liệu');
  eq(r.skipped, 0);
});
t('chỉ ghi chỗ khác, không ghi cả file', () => {
  const list = C.unsavedDiff(base, edit());
  eq(list.map(d => d.p.join('.')).sort(), ['cu', 'days.2026-12-22.quests.#new.progress', 'ielts.attempts.#a3', 'ielts.wDraft.text', 'moi', 'tags', 'xp']);
});
t('server đã nhận kịp thì không áp thêm lần nữa', () => {
  const mine = edit(), r = C.unsavedApply(copy(mine), C.unsavedDiff(base, mine));
  eq([r.applied, r.skipped], [0, 0]); eq(r.data, mine);
});
t('tab khác vừa đổi đúng chỗ đó thì giữ bản của tab khác, chỗ còn lại vẫn áp', () => {
  const server = copy(base); server.xp = 150; server.ielts.attempts[0].score = 25;
  const r = C.unsavedApply(server, C.unsavedDiff(base, edit()));
  eq(r.data.xp, 150); eq(r.data.ielts.attempts.map(x => x.id + x.score), ['a125', 'a230', 'a310']); eq(r.data.ielts.wDraft.text, 'The chart shows how'); eq(r.skipped, 1);
});
t('sổ từ: sửa, thêm, xóa theo id; mục khác giữ nguyên thứ tự', () => {
  const v = [{ id: 1, word: 'a', box: 1 }, { id: 2, word: 'b', box: 1 }, { id: 3, word: 'c', box: 4 }];
  const mine = [{ id: 1, word: 'a', box: 2 }, { id: 3, word: 'c', box: 4 }, { id: 9, word: 'n', box: 1 }];
  const r = C.unsavedApply(copy(v), C.unsavedDiff(v, mine));
  eq(r.data, mine);
});
t('không đổi gì thì không ghi gì; dữ liệu lạ không làm hỏng', () => {
  eq(C.unsavedDiff(base, copy(base)), []);
  const r = C.unsavedApply(copy(base), [null, { p: [] }, { p: ['khong', 'co'], h: 'x', v: 1 }, { p: ['xp'], h: 'sai', v: 5 }]);
  eq(r.data, base); eq(r.applied, 0);
});
t('ngẫu nhiên 300 lượt: áp vào bản gốc luôn ra đúng bản mới', () => {
  let seed = 5; const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let i = 0; i < 300; i++) {
    const a = { l: Array.from({ length: rnd(5) }, (_, j) => ({ id: 'k' + j, v: rnd(3), sub: { x: rnd(3) } })), o: { p: rnd(3), q: [rnd(3), rnd(3)] }, s: 'chữ' + rnd(3) };
    const b = copy(a);
    for (let j = 0; j < 4; j++) {
      const k = rnd(6);
      if (k === 0 && b.l.length) b.l[rnd(b.l.length)].sub.x = rnd(9);
      if (k === 1) b.l.push({ id: 'n' + i + j, v: 1, sub: { x: 0 } });
      if (k === 2 && b.l.length > 1) b.l.splice(rnd(b.l.length), 1);
      if (k === 3) b.o.q = [rnd(9)];
      if (k === 4) delete b.o.p;
      if (k === 5) b.s = 'mới' + rnd(9);
    }
    const r = C.unsavedApply(copy(a), C.unsavedDiff(a, b));
    const norm = x => Object.assign({}, x, { l: x.l.slice().sort((p, q) => (p.id < q.id ? -1 : 1)) });
    eq(norm(r.data), norm(b), 'lượt ' + i); eq(r.skipped, 0);
  }
});
console.log('chưa lưu: ' + pass + ' đạt, ' + fail + ' lỗi');
process.exit(fail ? 1 : 0);
