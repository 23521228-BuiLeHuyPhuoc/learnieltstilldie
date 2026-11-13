// node tests/core.test.js
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('ngày', () => {
  assert.strictEqual(C.addDays('2026-11-30', 1), '2026-12-01');
  assert.strictEqual(C.diffDays('2026-11-27', '2026-12-25'), 28);
  assert.strictEqual(C.weekKey('2026-11-29'), '2026-11-23'); // CN thuộc tuần bắt đầu thứ Hai 23/11
  assert.strictEqual(C.weekKey('2026-11-30'), '2026-11-30');
});

t('tách từ trong sheet', () => {
  assert.deepStrictEqual(C.parseSheetWord('Perseverance /ˌpɜː.sɪˈvɪə.rəns/ (n)'), { word: 'Perseverance', ipa: '/ˌpɜː.sɪˈvɪə.rəns/', pos: 'n' });
  assert.deepStrictEqual(C.parseSheetWord('depot /ˈdiː.poʊ/ hoặc /ˈdep.oʊ/ (noun)'), { word: 'depot', ipa: '/ˈdiː.poʊ/ hoặc /ˈdep.oʊ/', pos: 'noun' });
  assert.deepStrictEqual(C.parseSheetWord("pay one's way /peɪ wʌnz weɪ/ (verb)").word, "pay one's way");
  assert.strictEqual(C.wordId('Go into effect', 'verb'), 'go-into-effect_verb');
  assert.strictEqual(C.wordId('Perseverance', 'n'), 'perseverance_noun');
});

t('nhập sheet: bỏ trùng, đổi mức nhớ sang hộp, rải ngày ôn', () => {
  const rows = [['venue /v/ (noun)', 'Địa điểm'], ['fleet /f/ (noun)', 'Đội tàu'], ['venue /v/ (noun)', 'Địa điểm'], ['shift /s/ (verb)', 'Chuyển']];
  const lv = [['Mới học hôm bữa'], ['Thuộc luôn'], ['Mới học hôm bữa'], ['Nhớ sương sương']];
  const v = C.importSheet(rows, lv, '2026-11-27');
  assert.strictEqual(v.length, 3);
  assert.strictEqual(v[0].box, 1); assert.strictEqual(v[1].box, 4); assert.strictEqual(v[2].box, 2);
  v.forEach(w => { assert.ok(w.due >= '2026-11-27' && w.due <= '2026-12-04', w.due); });
});

t('Leitner: đúng lên hộp, sai về hộp 1', () => {
  let w = { id: 'a', word: 'a', box: 1, due: '2026-11-27' };
  w = C.review(w, true, '2026-11-27'); assert.strictEqual(w.box, 2); assert.strictEqual(w.due, '2026-11-29');
  w = C.review(w, true, '2026-11-29'); assert.strictEqual(w.box, 3); assert.strictEqual(w.due, '2026-12-03');
  w = C.review(w, false, '2026-12-03'); assert.strictEqual(w.box, 1); assert.strictEqual(w.due, '2026-12-04'); assert.strictEqual(w.lapses, 1);
  const top = C.review({ id: 'b', box: 5, due: '2026-11-27' }, true, '2026-11-27'); assert.strictEqual(top.box, 5);
});

t('đến hạn và chọn từ', () => {
  const v = [{ id: 'a', word: 'a', box: 3, due: '2026-11-27' }, { id: 'b', word: 'b', box: 1, due: '2026-11-26' }, { id: 'c', word: 'c', box: 2, due: '2026-12-01' }];
  assert.deepStrictEqual(C.dueList(v, '2026-11-27').map(w => w.id), ['b', 'a']);
  assert.strictEqual(C.pickWords(v, '2026-11-27', 3, C.rng(1)).length, 3);
  assert.strictEqual(C.vocabStats(v, '2026-11-27').due, 2);
});

t('trắc nghiệm tạo trên máy có 4 phương án, đúng 1 đáp án', () => {
  const v = ['alpha', 'beta', 'gamma', 'delta', 'eps'].map((x, i) => ({ id: x, word: x, pos: i % 2 ? 'noun' : 'verb', meaning: 'nghĩa ' + x }));
  const q = C.localMcq(v, v[0], C.rng(7));
  assert.strictEqual(q.options.length, 4);
  assert.strictEqual(new Set(q.options).size, 4);
  assert.strictEqual(q.options[q.answer], 'alpha');
});

t('so khớp câu gõ', () => {
  assert.strictEqual(C.normalizeText(' Go  into effect! '), 'go into effect');
  assert.strictEqual(C.normalizeText('pay one’s way'), "pay one's way");
});

t('cấp độ', () => {
  assert.deepStrictEqual(C.levelInfo(0), { level: 1, into: 0, need: 100, pct: 0 });
  assert.strictEqual(C.levelInfo(100).level, 2);
  assert.strictEqual(C.levelInfo(299).level, 2);
  assert.strictEqual(C.levelInfo(300).level, 3);
});

t('chuỗi ngày và khiên', () => {
  let s = C.touchStreak(null, '2026-11-23'); assert.strictEqual(s.count, 1);
  s = C.touchStreak(s, '2026-11-23'); assert.strictEqual(s.count, 1);
  s = C.touchStreak(s, '2026-11-24'); assert.strictEqual(s.count, 2);
  s = C.touchStreak(s, '2026-11-26'); assert.strictEqual(s.count, 3); assert.strictEqual(s.shields, 0); // lỡ 25/11, dùng khiên
  s = C.touchStreak(s, '2026-11-28'); assert.strictEqual(s.count, 1); // lỡ tiếp, hết khiên trong tuần
  s = C.touchStreak(s, '2026-11-29');
  s = C.touchStreak(s, '2026-12-01'); assert.strictEqual(s.count, 3); // tuần mới có lại khiên
  assert.strictEqual(C.streakNow(s, '2026-12-05').count, 0);
  assert.strictEqual(C.streakNow(s, '2026-12-02').atRisk, true);
});

t('nhiệm vụ: tiến độ, hoàn thành, ngày trọn vẹn, đổi việc', () => {
  let day = { quests: C.makeQuests('2026-11-27', { dueCount: 80 }), rerolled: false, full: false };
  assert.strictEqual(day.quests.length, 4);
  assert.strictEqual(day.quests[0].target, 20);
  assert.strictEqual(day.quests[1].kind, 'speaking'); // ngày lẻ
  let r = C.applyEvent(day, 'vocab', 25); day = r.day;
  assert.strictEqual(r.completed.length, 1); assert.strictEqual(day.quests[0].progress, 20);
  r = C.applyEvent(day, 'vocab', 5); assert.strictEqual(r.completed.length, 0);
  day = C.rerollQuest(day, 'interview');
  assert.strictEqual(day.quests[3].kind, 'speaking'); assert.ok(day.rerolled);
  assert.strictEqual(C.rerollQuest(day, 'thesis').quests[2].kind, 'thesis'); // chỉ đổi 1 lần/ngày
  day = C.applyEvent(day, 'speaking', 1).day; // xong cả quest toeic lẫn quest đã đổi
  r = C.applyEvent(day, 'speaking', 1); day = r.day;
  r = C.applyEvent(day, 'thesis', 2);
  assert.ok(r.fullDay); assert.ok(r.day.full);
  assert.ok(!C.applyEvent(r.day, 'thesis', 1).fullDay);
});

t('độ sẵn sàng TOEIC', () => {
  const v = [{ box: 3 }, { box: 1 }];
  const r = C.toeicReadiness(v, [{ kind: 's_q11' }, { kind: 'w_email' }]);
  assert.strictEqual(r.pct, Math.round(100 * (0.4 * 0.5 + 0.3 / 30 + 0.3 / 20)));
});

t('đọc JSON từ AI', () => {
  assert.deepStrictEqual(C.extractJson('[1,2]'), [1, 2]);
  assert.deepStrictEqual(C.extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepStrictEqual(C.extractJson('Here you go: {"a":[1]} thanks'), { a: [1] });
  assert.throws(() => C.extractJson('không có json'));
  assert.strictEqual(C.countWords("I don't think so, really."), 5);
});

t('boss từ khó: chọn từ sai nhiều nhất, bỏ từ không có nghĩa, bù cho đủ trận', () => {
  const v = [
    { id: 'a', word: 'a', meaning: 'A', box: 3, lapses: 1, due: '2026-11-28' },
    { id: 'b', word: 'b', meaning: 'B', box: 1, lapses: 4, due: '2026-11-28' },
    { id: 'c', word: 'c', meaning: '', box: 1, lapses: 9, due: '2026-11-27' },
    { id: 'd', word: 'd', meaning: 'D', box: 1, lapses: 0, due: '2026-11-27' },
    { id: 'e', word: 'e', meaning: 'E', box: 5, lapses: 0, due: '2026-12-20' },
    { id: 'f', word: 'f', meaning: 'F', box: 2, lapses: 0, due: '2026-11-30' },
  ];
  assert.deepStrictEqual(C.hardWords(v, 8, 0).map(w => w.id), ['b', 'a', 'd']);
  assert.deepStrictEqual(C.hardWords(v, 2).map(w => w.id), ['b', 'a']);
  assert.deepStrictEqual(C.hardWords(v, 8, 4).map(w => w.id), ['b', 'a', 'd', 'f']); // bù từ hộp thấp nhất
  assert.strictEqual(C.hardWords(v, 8).length, 4);
});

t('boss từ khó: trừ máu, hồi máu, thắng và thua', () => {
  let b = { hp: 2, max: 4, miss: 0 };
  b = C.bossHit(b, false); assert.deepStrictEqual([b.hp, b.miss, b.won, b.lost], [3, 1, false, false]);
  b = C.bossHit(b, true); assert.deepStrictEqual([b.hp, b.miss], [2, 0]);
  b = C.bossHit(b, true); b = C.bossHit(b, true); assert.ok(b.won && !b.lost && b.hp === 0);
  let c = { hp: 4, max: 4, miss: 0 };
  c = C.bossHit(c, false); assert.strictEqual(c.hp, 4); // không hồi quá máu tối đa
  c = C.bossHit(c, false); c = C.bossHit(c, false); assert.ok(c.lost && !c.won);
});

t('Speaking Q1–2: đối chiếu đoạn đọc với bản máy nghe', () => {
  const r = C.readingDiff('Welcome to the Riverside Museum. Doors open at 9:30 A.M., and tickets cost $12.', 'welcome to riverside museum doors open at 9 30 am and ticket cost 12');
  const miss = r.words.filter(w => !w.ok).map(w => w.w);
  assert.deepStrictEqual(miss, ['the', 'A.M.,', 'tickets']); // "A.M." -> "a","m" không khớp "am"; tickets -> ticket
  assert.strictEqual(r.total, 14);
  assert.strictEqual(r.matched, 11);
  assert.strictEqual(r.pct, 79);
  const none = C.readingDiff('Hello there.', '');
  assert.deepStrictEqual([none.matched, none.total, none.pct], [0, 2, 0]);
  assert.strictEqual(C.readingDiff("Don’t miss it - it's great!", "don't miss it its great").pct, 100); // "-" không tính
});

console.log(pass + ' test đạt');
