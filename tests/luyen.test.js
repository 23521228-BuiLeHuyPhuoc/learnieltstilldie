// Kiểm logic luyện bốn kỹ năng (20/12): chẩn đoán câu sai, đề tự soạn, vá lỗi hay lặp, trang kỹ năng, so hai bản, nói từng câu.
const assert = require('assert');
const C = require('../js/core.js');
let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const nghe1 = require('../data/ielts/tu-soan/nghe-1.json');
const nghe2 = require('../data/ielts/tu-soan/nghe-2.json');
const nghe3 = require('../data/ielts/tu-soan/nghe-3.json');
const doc1 = require('../data/ielts/tu-soan/doc-1.json');
const doc2 = require('../data/ielts/tu-soan/doc-2.json');
const doc3 = require('../data/ielts/tu-soan/doc-3.json');
const index = require('../data/ielts/tu-soan/muc-luc.json');
const vietNoi = require('../data/ielts/tu-soan/viet-noi.json');
const baiVa = require('../data/ielts/bai-va.json');
const khoaHoc = require('../data/ielts/khoa-hoc.json');
const lessons = require('../data/ielts/lessons.json');
const lrStrat = require('../data/ielts/lr-strategies.json');
const hinhSach = require('../data/ielts/hinh-sach.json');

const keyAnswers = test => { const a = {}; C.ieltsOwnQs(test, null).forEach(q => { a[q.n] = String(q.a).split('/')[0]; }); return a; };
const D = o => C.ieltsDiagnose(o);

// ---------- Chẩn đoán câu sai ----------
t('bỏ trống', () => assert.strictEqual(D({ given: '  ', key: 'bridge' }), 'blank'));
t('thiếu -s là số ít số nhiều', () => assert.strictEqual(D({ given: 'bridge', key: 'bridges' }), 'plural'));
t('thừa -s cũng là số ít số nhiều', () => assert.strictEqual(D({ given: 'aprons', key: 'apron' }), 'plural'));
t('quá số từ', () => assert.strictEqual(D({ given: 'the museum', key: 'museum', words: 1 }), 'limit'));
t('viết sai một chữ cùng đuôi là chính tả', () => assert.strictEqual(D({ given: 'goverment', key: 'government' }), 'spelling'));
t('đúng gốc khác đuôi là dạng từ', () => assert.strictEqual(D({ given: 'economy', key: 'economic' }), 'wordform'));
t('sai số là lỗi số', () => assert.strictEqual(D({ given: '6.15', key: '6.45' }), 'number'));
t('chọn đúng từ bẫy khi nghe', () => assert.strictEqual(D({ given: 'Thursday', key: 'Tuesday', trap: { thursday: 'người nói sửa lại' } }), 'trap'));
t('từ bẫy khi đọc là không nhận ra cách nói khác', () => assert.strictEqual(D({ skill: 'reading', given: 'Thursday', key: 'Tuesday', trap: { thursday: 'x' } }), 'para'));
t('trắc nghiệm sai: nghe là bẫy, đọc là cách nói khác', () => {
  assert.strictEqual(D({ given: 'C', key: 'B' }), 'trap');
  assert.strictEqual(D({ skill: 'reading', given: 'C', key: 'B' }), 'para');
});
t('TFNG: đáp án NOT GIVEN mà chọn FALSE là nhầm NOT GIVEN', () => assert.strictEqual(D({ skill: 'reading', type: 'tfng', given: 'FALSE', key: 'NOT GIVEN' }), 'ng'));
t('TFNG: FALSE mà chọn NOT GIVEN cũng là nhầm NOT GIVEN', () => assert.strictEqual(D({ skill: 'reading', type: 'tfng', given: 'NOT GIVEN', key: 'FALSE' }), 'ng'));
t('TFNG: TRUE mà chọn NOT GIVEN là không nhận ra cách nói khác', () => assert.strictEqual(D({ skill: 'reading', type: 'tfng', given: 'NOT GIVEN', key: 'TRUE' }), 'para'));
t('TFNG: TRUE và FALSE lẫn nhau là bỏ sót từ giới hạn', () => assert.strictEqual(D({ skill: 'reading', type: 'tfng', given: 'FALSE', key: 'TRUE' }), 'scope'));
t('bản đồ có nhóm riêng', () => assert.strictEqual(D({ type: 'map', given: 'D', key: 'E' }), 'map'));
t('mọi mẫu lỗi đều có định nghĩa', () => C.IELTS_FIX_IDS.forEach(id => assert.ok(C.ieltsFixDef(id) && C.ieltsFixDef(id).tip, id)));

// ---------- Đề tự soạn ----------
t('sáu đề tự soạn hợp lệ', () => [nghe1, nghe2, nghe3, doc1, doc2, doc3].forEach(x => assert.deepStrictEqual(C.validateOwnTest(x, { figs: hinhSach }), [], x.id + ': ' + C.validateOwnTest(x, { figs: hinhSach }).join(' | '))));
t('mục lục liệt kê đủ sáu đề', () => assert.deepStrictEqual(index.tests.map(x => x.id).sort(), ['ts-doc-1', 'ts-doc-2', 'ts-doc-3', 'ts-nghe-1', 'ts-nghe-2', 'ts-nghe-3']));
t('trả đúng đáp án được 40/40', () => [nghe1, nghe2, nghe3, doc1, doc2, doc3].forEach(x => {
  const g = C.ieltsOwnGrade(x, keyAnswers(x), null);
  assert.strictEqual(g.raw, 40, x.id);
  assert.strictEqual(g.total, 40, x.id);
  assert.strictEqual(g.band, 8, x.id);   // mốc cao nhất ielts.org công bố
}));
t('ghi chú: chỗ trống trong bài phải khớp số câu', () => {   // nhóm câu có hình kiểm ở tests/hinh-trong-de.test.js
  const x = JSON.parse(JSON.stringify(doc3)), g = x.parts[0].groups[0];
  g.body = g.body.map(b => b.replace('{3}', 'surface conduit'));
  assert.ok(C.validateOwnTest(x, {}).some(m => /chỗ trống trong bài tóm tắt không khớp câu 1–5/.test(m)));
});
t('đáp án bẫy của hai đề mới: nhập vào thì sai và được giải thích', () => [nghe3, doc3].forEach(x => C.ieltsOwnQs(x, null).forEach(q => Object.keys(q.trap || {}).forEach(k => {
  assert.ok(!C.ieltsAnswerOk(k, q.a), x.id + ' câu ' + q.n + ': ' + k);
  if (x === nghe3) assert.ok(['trap', 'map', 'number'].includes(D({ type: q.type, given: k, key: q.a, trap: q.trap })), x.id + ' câu ' + q.n + ': bẫy ' + k + ' → ' + D({ type: q.type, given: k, key: q.a, trap: q.trap }));
}))));
t('chấm một Part: 10 câu và không quy đổi band', () => {
  const g = C.ieltsOwnGrade(nghe1, keyAnswers(nghe1), 1);
  assert.strictEqual(g.total, 10);
  assert.strictEqual(g.band, null);
  assert.ok(g.items.every(x => x.part === 1));
});
t('đáp án có nhiều cách viết đều được chấm đúng', () => {
  const a = keyAnswers(nghe1);
  a[2] = '6:45';   // đáp án 6.45/6:45
  assert.ok(C.ieltsOwnGrade(nghe1, a, 0).items.find(x => x.n === 2).ok);
});

const DAY = '2026-12-21';   // thứ Hai
function runWith(test, edits, opt) {
  const a = Object.assign(keyAnswers(test), edits);
  return C.ieltsOwnRecord(C.normalizeIelts({}), test, Object.assign({ answers: a, part: null, t: Date.parse(DAY + 'T09:00:00'), day: DAY, seconds: 1800 }, opt));
}
t('ghi lượt làm: câu sai kèm mẫu lỗi, tỉ lệ theo dạng', () => {
  const { ielts, run } = runWith(nghe1, { 10: 'bridges', 1: '' });
  assert.strictEqual(ielts.ownRuns.length, 1);
  assert.strictEqual(run.raw, 38);
  assert.strictEqual(run.wrong.find(w => w.n === 10).pat, 'plural');
  assert.strictEqual(run.wrong.find(w => w.n === 1).pat, 'blank');
  const formQs = C.ieltsOwnQs(nghe1, null).filter(q => q.type === 'form').length;
  assert.deepStrictEqual(run.types.form, [formQs - 2, formQs]);
  assert.strictEqual(C.ieltsOwnFind(ielts, run.id).id, run.id);
  assert.strictEqual(ielts.ownDraft, null);
});
t('câu sai chưa chữa: hiện trong Ôn tập và Làm gì tiếp', () => {
  const { ielts, run } = runWith(nghe1, { 10: 'bridges', 4: '150' });
  const rv = C.ieltsOwnReviewList(ielts, DAY);
  assert.deepStrictEqual(rv.map(x => x.n).sort((a, b) => a - b), [4, 10]);
  assert.ok(rv.every(x => x.reason === 'cau-sai' && x.href.includes(run.id)));
  assert.strictEqual(C.ieltsOwnPending(ielts, 'listening')[0].left, 2);
  assert.strictEqual(C.ieltsSkillNext(ielts, 'listening', { today: DAY, index }).kind, 'chua');
});
t('làm lại đúng: ghi vào lượt làm, lên hộp ôn, hôm đó không hỏi lại', () => {
  const r = runWith(nghe1, { 10: 'bridges' });
  const ie = C.ieltsOwnRedo(r.ielts, r.run.id, 10, true, DAY);
  assert.strictEqual(C.ieltsOwnFind(ie, r.run.id).redo[10].ok, true);
  assert.strictEqual(C.ieltsOwnReviewList(ie, DAY).length, 0);
  assert.strictEqual(C.ieltsOwnPending(ie, 'listening').length, 0);
  const boxes = C.ieltsOwnBoxes(ie);
  assert.strictEqual(boxes.reduce((a, b) => a + b, 0), 1);
  // vài ngày sau tới hạn thì quay lại
  assert.ok(C.ieltsOwnReviewList(ie, '2027-01-15').some(x => x.n === 10 && x.reason === 'den-han'));
});
t('làm lại sai về hộp 1, ngày mai hỏi lại', () => {
  const r = runWith(doc1, { 3: 'FALSE' });
  const ie = C.ieltsOwnRedo(r.ielts, r.run.id, 3, false, DAY);
  assert.strictEqual(C.ieltsOwnFind(ie, r.run.id).redo[3].ok, false);
  assert.ok(C.ieltsOwnReviewList(ie, '2026-12-22').some(x => x.n === 3));
});
t('cùng một câu sai ở hai lượt chỉ hỏi theo lượt mới nhất', () => {
  const r1 = runWith(nghe1, { 10: 'bridges' });
  const r2 = C.ieltsOwnRecord(r1.ielts, nghe1, { answers: Object.assign(keyAnswers(nghe1), { 10: 'bridgez' }), part: null, t: Date.parse('2026-12-22T09:00:00'), day: '2026-12-22' });
  const rv = C.ieltsOwnReviewList(r2.ielts, '2026-12-22').filter(x => x.n === 10);
  assert.strictEqual(rv.length, 1);
  assert.strictEqual(rv[0].runId, r2.run.id);
});
t('tên lượt làm theo Part', () => {
  const r = runWith(nghe1, {}, { part: 2 });
  assert.strictEqual(C.ieltsRunName(r.run), nghe1.name + ' · ' + C.IELTS_SKILLS.listening.sections[2][0]);
});

// ---------- Ngân hàng câu vá lỗi ----------
t('ngân hàng vá lỗi hợp lệ, đủ 14 mẫu', () => {
  assert.deepStrictEqual(C.validateFixBank(baiVa), []);
  assert.deepStrictEqual(baiVa.banks.map(b => b.id).sort(), C.IELTS_FIX_IDS.slice().sort());
});
t('kiểm câu vá: điền, trắc nghiệm, sửa câu', () => {
  assert.strictEqual(C.validateFixItem({ k: 'gap', q: 'two ___', a: 'bridges', why: 'x' }), '');
  assert.ok(C.validateFixItem({ k: 'gap', q: 'no gap', a: 'x', why: 'x' }));
  assert.ok(C.validateFixItem({ k: 'mcq', q: 'q', opts: ['a', 'b', 'c'], a: 3, why: 'x' }));
  assert.ok(C.validateFixItem({ k: 'fix', q: 'He go home.', right: ['He go home.'], why: 'x' }));
  assert.ok(C.validateFixItem({ k: 'gap', q: '___', a: 'cat', ctx: 'a dog', why: 'x' }));
  assert.ok(C.ieltsFixAnswerOk({ k: 'mcq', a: 1 }, '1'));
  assert.ok(C.ieltsFixAnswerOk({ k: 'fix', right: ['He goes home.'] }, 'he goes home'));
  assert.ok(C.ieltsFixAnswerOk({ k: 'gap', a: 'bridges/bridge' }, 'Bridge'));
  assert.ok(!C.ieltsFixAnswerOk({ k: 'gap', a: 'bridges' }, 'bridge'));
});

// ---------- Vá lỗi hay lặp: nhận ra → luyện → kiểm lại → theo dõi ----------
const T0 = Date.parse(DAY + 'T09:00:00');
function pluralState() {
  // ba câu sai số nhiều trong một bài là "đang lặp"
  return runWith(nghe1, { 10: 'bridges', 5: 'aprons', 9: 'gardens' }).ielts;
}
const planks = baiVa.banks.find(b => b.id === 'plural').items;
const okAll = items => items.map(x => ({ id: x.id, ok: true }));
t('câu vá lỗi có lời đọc: đáp án điền nghe được trong lời, hỏi về the man hay the woman thì giọng đọc khớp', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'luyen.js'), 'utf8');
  const giong = JSON.parse(src.match(/const SAY_VOICE = (\{[^}]*\})/)[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"'));
  const trap = baiVa.banks.find(b => b.id === 'trap').items;
  assert.ok(trap.length >= 36);
  trap.filter(x => x.k === 'gap').forEach(x => {
    const loi = x.say.map(l => l[1]).join(' ').toLowerCase();
    assert.ok(String(x.a).split('/').some(v => loi.includes(v.toLowerCase())), x.id);
  });
  // giọng Kokoro: chữ thứ hai của mã là f (nữ) hoặc m (nam); người trả lời là người nói cuối
  trap.forEach(x => {
    const m = x.q.match(/\bthe (man|woman)\b/i);
    if (m) assert.strictEqual(giong[x.say[x.say.length - 1][0]][1], m[1].toLowerCase() === 'man' ? 'm' : 'f', x.id);
  });
});
t('ba câu sai cùng mẫu là đang lặp', () => {
  const b = C.ieltsFixBoard(pluralState(), DAY).find(x => x.id === 'plural');
  assert.strictEqual(b.status, 'lap');
  assert.strictEqual(b.total, 3);
  assert.strictEqual(b.examples.length, 3);
  assert.ok(C.ieltsFixTodo(pluralState(), DAY, 'listening').some(x => x.id === 'plural'));
});
t('một câu sai là theo dõi, chưa phải đang lặp', () => {
  const b = C.ieltsFixBoard(runWith(nghe1, { 10: 'bridges' }).ielts, DAY).find(x => x.id === 'plural');
  assert.strictEqual(b.status, 'theo-doi');
});
t('vòng vá lấy câu chưa gặp, vòng sau không lặp câu cũ', () => {
  const ie = pluralState();
  const p1 = C.ieltsFixPick(ie, 'plural', planks, 5, 'listening');
  assert.strictEqual(p1.items.length, 5);
  assert.ok(p1.fresh);
  const r = C.ieltsFixRecord(ie, 'plural', okAll(p1.items), DAY, T0 + 1000);
  const p2 = C.ieltsFixPick(r.ielts, 'plural', planks, 5, 'listening');
  assert.ok(p2.items.every(x => !p1.items.some(y => y.id === x.id)));
});
t('vòng chưa đạt thì vẫn đang vá', () => {
  const ie = pluralState();
  const items = C.ieltsFixPick(ie, 'plural', planks, 5).items;
  const res = items.map((x, i) => ({ id: x.id, ok: i < 3 }));
  const r = C.ieltsFixRecord(ie, 'plural', res, DAY, T0 + 1000);
  assert.strictEqual(r.pass, false);
  assert.strictEqual(r.stage, 'dang-va');
  assert.strictEqual(C.ieltsFixBoard(r.ielts, DAY).find(x => x.id === 'plural').status, 'dang-va');
});
t('đạt 4/5 thì chờ kiểm lại sau 3 ngày, tới hạn thì nhắc', () => {
  const ie = pluralState();
  const items = C.ieltsFixPick(ie, 'plural', planks, 5).items;
  const r = C.ieltsFixRecord(ie, 'plural', items.map((x, i) => ({ id: x.id, ok: i > 0 })), DAY, T0 + 1000);
  assert.ok(r.pass);
  assert.strictEqual(r.stage, 'cho-kiem');
  assert.strictEqual(r.due, '2026-12-24');
  assert.strictEqual(C.ieltsFixBoard(r.ielts, '2026-12-22').find(x => x.id === 'plural').status, 'cho-kiem');
  assert.strictEqual(C.ieltsFixBoard(r.ielts, '2026-12-24').find(x => x.id === 'plural').status, 'den-han');
  assert.strictEqual(C.ieltsSkillNext(r.ielts, 'listening', { today: '2026-12-24', index }).kind, 'va');
});
t('đạt lần kiểm lại là đã vá; bài mới sai lại là tái phát', () => {
  let ie = pluralState();
  const p1 = C.ieltsFixPick(ie, 'plural', planks, 5).items;
  ie = C.ieltsFixRecord(ie, 'plural', okAll(p1), DAY, T0 + 1000).ielts;
  const p2 = C.ieltsFixPick(ie, 'plural', planks, 5).items;
  const r = C.ieltsFixRecord(ie, 'plural', okAll(p2), '2026-12-24', T0 + 3 * 86400000);
  assert.strictEqual(r.stage, 'da-va');
  assert.strictEqual(C.ieltsFixBoard(r.ielts, '2026-12-24').find(x => x.id === 'plural').status, 'da-va');
  const again = C.ieltsOwnRecord(r.ielts, nghe2, { answers: Object.assign(keyAnswers(nghe2), { 1: String(C.ieltsOwnQs(nghe2, null)[0].a).split('/')[0] + 's' }), part: null, t: T0 + 5 * 86400000, day: '2026-12-26' });
  const st = C.ieltsFixBoard(again.ielts, '2026-12-26').find(x => x.id === 'plural');
  assert.strictEqual(st && st.status, 'tai-phat');
});
t('Hôm nay cần sửa gì: lỗi lặp và câu chưa chữa, tối đa 3 việc', () => {
  const xs = C.ieltsTodayFix(pluralState(), DAY, 3);
  assert.ok(xs.length <= 3);
  assert.strictEqual(xs[0].kind, 'va');
  assert.strictEqual(xs[0].id, 'plural');
  assert.ok(xs.some(x => x.kind === 'chua'));
});
t('chưa có bài nào thì nói rõ kỹ năng nào chưa đo', () => {
  const xs = C.ieltsTodayFix(C.normalizeIelts({}), DAY, 3);
  assert.strictEqual(xs.length, 1);
  assert.strictEqual(xs[0].kind, 'chua-do');
  assert.ok(/Nghe, Đọc, Viết, Nói/.test(xs[0].title));
});

// ---------- Trang kỹ năng ----------
t('tỉ lệ đúng theo dạng câu lấy cả đề tự soạn', () => {
  const ie = runWith(doc1, { 3: 'FALSE', 5: 'TRUE' }).ielts;
  const tf = C.ieltsTypeRows(ie, 'reading').find(r => r.id === 'tfng');
  assert.ok(tf.n > 0);
  assert.strictEqual(tf.n - tf.ok, 2);
  assert.strictEqual(tf.times, 1);
  assert.strictEqual(tf.first, null);   // một lượt thì chưa so đầu và cuối
});
t('đạt dạng câu cần đủ 20 câu và từ 88%', () => {
  const fake = { ownRuns: [] };
  for (let i = 0; i < 3; i++) fake.ownRuns.push({ id: 'r' + i, t: T0 + i, day: DAY, skill: 'listening', set: 'x', name: 'x', part: 0, wrong: [], redo: {}, answers: {}, types: { form: [9, 10] } });
  const row = C.ieltsTypeRows(fake, 'listening').find(r => r.id === 'form');
  assert.strictEqual(row.n, 20);   // lấy câu gần nhất tới khi đủ 20
  assert.strictEqual(row.ok, 18);
  assert.ok(row.pass);
  const st = C.ieltsModuleState({ types: ['form'], lessons: [] }, C.ieltsTypeRows(fake, 'listening'), {});
  assert.strictEqual(st.state, 'dat');
});
t('trạng thái module: mới, đang học, yếu', () => {
  const rows = C.ieltsTypeRows({}, 'listening');
  assert.strictEqual(C.ieltsModuleState({ types: ['form'], lessons: ['l1'] }, rows, {}).state, 'moi');
  assert.strictEqual(C.ieltsModuleState({ types: ['form'], lessons: ['l1'] }, rows, { l1: 1 }).state, 'dang-hoc');
  const weak = rows.map(r => (r.id === 'form' ? Object.assign({}, r, { ok: 2, n: 10 }) : r));
  assert.strictEqual(C.ieltsModuleState({ types: ['form'], lessons: [] }, weak, {}).state, 'yeu');
});
t('mức tuần: cả đề Nghe tính 4 Part, sang tuần mới về 0', () => {
  const ie = runWith(nghe1, {}).ielts;
  assert.strictEqual(C.ieltsWeekDone(ie, 'listening', '2026-12-23'), 4);
  assert.strictEqual(C.ieltsWeekDone(ie, 'listening', '2026-12-28'), 0);
  assert.strictEqual(C.ieltsWeekDone(ie, 'reading', '2026-12-23'), 0);
});
t('module Writing đạt khi hai đề mới gần nhất tới đích', () => {
  const tgt = C.IELTS_TARGET.writing;
  const w = (id, t, band) => ({ id, t, day: DAY, task: 2, type: 'opinion', source: 'ai', topic: 'x', prompt: 'đề ' + id, answer: 'x', result: { band, bands: {} } });
  const m = { task: 2, wtypes: ['opinion'] };
  assert.strictEqual(C.ieltsWSModuleState(m, { writing: [] }, 'writing').state, 'moi');
  assert.strictEqual(C.ieltsWSModuleState(m, { writing: [w('a', 1, tgt), w('b', 2, tgt)] }, 'writing').state, 'dat');
  assert.strictEqual(C.ieltsWSModuleState(m, { writing: [w('a', 1, tgt - 1.5)] }, 'writing').state, 'yeu');
});
t('kho đề: đủ Part tự soạn, lọc theo Part và dạng, bỏ phần đã làm', () => {
  const rows = C.ieltsBankRows({}, 'listening', index, {});
  assert.strictEqual(rows.length, 12);
  assert.strictEqual(C.ieltsBankFilter(rows, { part: 0 }).length, 3);
  const withMap = C.ieltsBankFilter(rows, { type: 'map' });
  assert.ok(withMap.length >= 1 && withMap.every(r => r.types.includes('map')));
  assert.strictEqual(C.ieltsBankPick(rows, 'map').types.includes('map'), true);
  const done = C.ieltsBankRows(runWith(nghe1, {}, { part: 0 }).ielts, 'listening', index, {});
  assert.strictEqual(C.ieltsBankFilter(done, {}).length, 11);
  assert.strictEqual(C.ieltsBankFilter(done, { all: true }).length, 12);
  assert.strictEqual(C.ieltsBankRows({}, 'reading', index, {}).length, 9);
});
t('Làm gì tiếp: bài dở trước, rồi tới module', () => {
  const ie0 = C.normalizeIelts({});
  const n0 = C.ieltsSkillNext(ie0, 'listening', { today: DAY, index, course: khoaHoc.courses.listening });
  assert.strictEqual(n0.kind, 'hoc');
  assert.ok(n0.href.startsWith('#/ielts/de/lam/'));
  const draft = Object.assign({}, ie0, { ownDraft: { set: 'ts-nghe-1', skill: 'listening', part: 1, name: 'x', answers: {} } });
  const n1 = C.ieltsSkillNext(draft, 'listening', { today: DAY, index });
  assert.strictEqual(n1.kind, 'do');
  assert.strictEqual(n1.href, '#/ielts/de/lam/ts-nghe-1?part=1');
  const w = C.ieltsSkillNext(ie0, 'writing', { today: DAY, ws: vietNoi });
  assert.ok(w.href.startsWith('#/ielts/viet/huong-dan/'));
  const s = C.ieltsSkillNext(ie0, 'speaking', { today: DAY, ws: vietNoi });
  assert.ok(s.href.startsWith('#/ielts/noi/cau/'));
});
t('bài có hướng dẫn mới mở xem thì chưa nhắc viết tiếp', () => {
  const g = { id: 'tsv-w2-1', topic: 'Free museums', prompt: 'x', step: 1, mine: '', own: '', outline: {}, paras: {} };
  assert.strictEqual(C.ieltsGuideStarted(g), false);
  assert.notStrictEqual(C.ieltsSkillNext(C.normalizeIelts({ wGuide: g }), 'writing', { today: DAY, ws: vietNoi }).kind, 'do');
  const g2 = Object.assign({}, g, { paras: { 0: 'Some people think museums should be free.' } });
  assert.strictEqual(C.ieltsGuideStarted(g2), true);
  assert.strictEqual(C.ieltsSkillNext(C.normalizeIelts({ wGuide: g2 }), 'writing', { today: DAY, ws: vietNoi }).kind, 'do');
});
t('lỗi ở bài Nghe không đẩy sang trang Nói', () => {
  const n = C.ieltsSkillNext(pluralState(), 'speaking', { today: DAY, ws: vietNoi });
  assert.notStrictEqual(n.kind, 'va');
});

// ---------- Khóa học và đề Viết/Nói tự soạn ----------
t('khóa học: bài giảng có thật, mọi dạng câu có module dạy', () => {
  const ids = new Set([...lessons.lessons.map(x => x.id), ...lrStrat.strategies.map(x => x.id)]);
  assert.deepStrictEqual(C.validateCourse(khoaHoc, ids), []);
  assert.ok(C.validateCourse(khoaHoc, new Set()).some(m => /không có thật/.test(m)));
});
t('đề Viết/Nói tự soạn hợp lệ', () => {
  assert.deepStrictEqual(C.validateOwnWS(vietNoi, hinhSach), []);
  const bad = JSON.parse(JSON.stringify(vietNoi));
  bad.writing.find(x => x.task === 2).ideas.length = 2;
  bad.speaking[0].part3.pop();
  const errs = C.validateOwnWS(bad);
  assert.ok(errs.some(m => /thiếu gợi ý ý tưởng/.test(m)));
  assert.ok(errs.some(m => /Part 3 cần 4 câu/.test(m)));
});
t('mỗi dạng Task 2 có khung đoạn', () => vietNoi.writing.filter(x => x.task === 2).forEach(x => assert.ok(Array.isArray(vietNoi.frames[x.type]), x.type)));

// ---------- So hai bản, nói từng câu, lưu trạng thái ----------
t('so hai bản Writing: tiêu chí và lỗi đã hết, còn, mới', () => {
  const res = (band, bands, fix) => ({ band, bands, must_fix: fix });
  const ie = C.normalizeIelts({ writing: [
    { id: 'w1', t: 1, day: DAY, task: 2, type: 'opinion', source: 'tu-soan', own: 'tsv-w2-1', topic: 'x', prompt: 'x', answer: 'a b c', result: res(6, { ta: 6, cc: 6, lr: 6, gra: 5.5 }, [{ cat: 'article', quote: 'in city', fix: 'in the city' }, { cat: 'verb_form', quote: 'he go', fix: 'he goes' }]) },
    { id: 'w2', t: 2, day: '2026-12-22', task: 2, type: 'opinion', source: 'tu-soan', own: 'tsv-w2-1', topic: 'x', prompt: 'x', answer: 'a b c d', redoOf: 'w1', result: res(6.5, { ta: 6.5, cc: 6, lr: 6.5, gra: 6.5 }, [{ cat: 'verb_form', quote: 'they was', fix: 'they were' }, { cat: 'plural', quote: 'two car', fix: 'two cars' }]) },
  ] });
  const c = C.ieltsWSCompare(ie, 'writing', 'w2');
  assert.strictEqual(c.graded.length, 2);
  assert.deepStrictEqual(c.crit.map(x => [x.key, x.a, x.b]), [['ta', 6, 6.5], ['cc', 6, 6], ['lr', 6, 6.5], ['gra', 5.5, 6.5]]);
  assert.deepStrictEqual(c.errs.fixed.map(x => x.cat), ['article']);
  assert.deepStrictEqual(c.errs.still.map(x => x.cat), ['verb_form']);
  assert.deepStrictEqual(c.errs.fresh.map(x => x.cat), ['plural']);
  assert.strictEqual(C.ieltsWSCompare(ie, 'writing', 'w1').b.id, 'w2');   // mở từ bản gốc cũng ra cùng cặp
  assert.strictEqual(ie.writing[0].own, 'tsv-w2-1');                      // giữ mã đề tự soạn
});
t('so hai bản: một bản đã chấm thì chưa so', () => {
  const ie = C.normalizeIelts({ writing: [{ id: 'w1', t: 1, day: DAY, task: 2, type: 'opinion', source: 'ai', topic: 'x', prompt: 'x', answer: 'x', result: { band: 6, bands: {} } }] });
  const c = C.ieltsWSCompare(ie, 'writing', 'w1');
  assert.strictEqual(c.errs, null);
  assert.strictEqual(C.ieltsWSCompare(ie, 'writing', 'khong-co'), null);
});
t('nói từng câu: giữ 6 lượt gần nhất của một câu', () => {
  let ie = C.normalizeIelts({});
  for (let i = 0; i < 8; i++) ie = C.ieltsSayAdd(ie, { id: 'tsn-1:1:0', q: 'Do you like music?', part: 1, text: 'lượt ' + i, seconds: 20, t: i + 1, day: DAY });
  const x = ie.sOne.find(y => y.id === 'tsn-1:1:0');
  assert.strictEqual(x.tries.length, 6);
  assert.strictEqual(x.tries[5].text, 'lượt 7');
  assert.strictEqual(C.normalizeIelts(JSON.parse(JSON.stringify(ie))).sOne.length, 1);
});
t('trạng thái mới đi qua normalizeIelts không mất', () => {
  const r = runWith(nghe1, { 10: 'bridges' });
  let ie = C.ieltsOwnRedo(r.ielts, r.run.id, 10, true, DAY);
  ie = C.ieltsFixRecord(ie, 'plural', [{ id: planks[0].id, ok: true }], DAY, T0 + 1).ielts;
  ie = Object.assign({}, ie, { wGuide: { id: 'tsv-w2-1', prompt: 'x', step: 2, paras: {} }, ownDraft: { set: 'ts-doc-1', skill: 'reading', part: null, answers: { 1: 'TRUE' } } });
  const back = C.normalizeIelts(JSON.parse(JSON.stringify(ie)));
  assert.strictEqual(back.ownRuns.length, 1);
  assert.ok(back.ownReview[r.run.id + '#10']);
  assert.ok(back.fix.plural && back.fix.plural.rounds.length === 1);
  assert.strictEqual(back.wGuide.step, 2);
  assert.strictEqual(back.ownDraft.answers[1], 'TRUE');
  // bản nháp thiếu đề thì bỏ, không làm hỏng trang
  assert.strictEqual(C.normalizeIelts({ wGuide: { id: 'x' } }).wGuide, null);
});
t('bước Ôn tập trong kế hoạch ngày có đếm câu sai đề tự soạn', () => {
  const r = runWith(nghe1, { 10: 'bridges', 4: '150' });
  const before = C.planReviewCounts({ state: { ielts: C.normalizeIelts({}) }, settings: {} }, DAY).ielts;
  const after = C.planReviewCounts({ state: { ielts: r.ielts }, settings: {} }, DAY).ielts;
  assert.strictEqual(after - before, 2);
});

// ---------- Khổ luyện 20/12: bước Vá lỗi trong kế hoạch ngày, dòng "Tuần này" theo kế hoạch ----------
t('kế hoạch ngày có bước Vá lỗi khi có kiểu lỗi đang lặp, cả trong hai tuần khởi động', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ie = pluralState();
  ['2026-12-23', '2027-01-05'].forEach(k => {
    const va = C.dailyPlan(k, { state: { ielts: ie }, settings }).find(s => s.id === 'ielts_va');
    assert.ok(va, 'thiếu bước Vá lỗi ngày ' + k);
    assert.strictEqual(va.kind, 'ielts_va');
    assert.ok(va.href.startsWith('#/ielts/va-loi/'), va.href);
    assert.ok(va.target >= 1 && va.target <= 2);
    assert.strictEqual(va.minutes, 10 * va.target);
  });
  assert.ok(!C.dailyPlan('2027-01-05', { state: { ielts: C.normalizeIelts({}) }, settings }).some(s => s.id === 'ielts_va'), 'không có lỗi thì không có bước');
  // Vòng vá đạt thì sang chờ kiểm lại, hôm đó hết việc vá kiểu này
  const r = C.ieltsFixRecord(ie, 'plural', okAll(planks.slice(0, 5)), '2027-01-05', Date.parse('2027-01-05T10:00:00'));
  const after = C.dailyPlan('2027-01-05', { state: { ielts: r.ielts }, settings }).find(s => s.id === 'ielts_va');
  assert.ok(!after || !after.href.endsWith('/plural'), 'kiểu đã đạt vòng thì không giao lại ngay');
});
t('dòng Tuần này: Nghe đếm Part đề và câu nghe chép, có hạn mức Part từ 01/01', () => {
  const ie = runWith(nghe1, {}).ielts;
  const w = C.ieltsWeekLine(ie, {}, 'listening', '2026-12-23');
  assert.strictEqual(w[0].done, 4);
  assert.strictEqual(w[0].target, null, 'hai tuần khởi động chưa có hạn mức Part');
  assert.strictEqual(w[1].per, C.IELTS_NGHE_DAILY + ' câu/ngày');
  const logged = C.normalizeIelts(Object.assign({}, ie, { ngheLog: [{ t: 1, day: '2026-12-22', clip: 'c', seg: 's', mode: 'd' }, { t: 2, day: '2026-12-14', clip: 'c', seg: 's2', mode: 'sh' }] }));
  assert.strictEqual(C.ieltsWeekLine(logged, {}, 'listening', '2026-12-23')[1].done, 1, 'chỉ đếm câu trong tuần');
  assert.strictEqual(C.ieltsWeekLine(C.normalizeIelts({}), {}, 'writing', '2027-01-05')[0].per, '1 bài mới/ngày, cộng viết lại bài đã chấm');
  assert.strictEqual(C.ieltsWeekLine(C.normalizeIelts({}), {}, 'writing', '2027-01-05')[1].per, C.IELTS_SENT_DAILY + ' câu/ngày');
  assert.strictEqual(C.ieltsWeekLine(C.normalizeIelts({}), {}, 'speaking', '2026-12-23')[0].per, '');
});
t('báo cáo tuần: đích khổ luyện 2.010 phút, mức tối thiểu vẫn 630', () => {
  assert.strictEqual(C.IELTS_WEEK_MIN.target, 2010);
  assert.strictEqual(C.IELTS_WEEK_MIN.min, 630);
});

t('làm lại theo góp ý: chỉ bài gốc đã chấm trong 7 ngày, chưa làm lại, lấy bài mới nhất', () => {
  let ie = C.normalizeIelts({});
  const W = (id, day, t, band, extra) => { ie = C.ieltsWSAdd(ie, 'writing', Object.assign({ id, t, day, task: 2, prompt: 'p', answer: 'a' }, extra)); if (band !== null) ie = C.ieltsWSSetResult(ie, 'writing', id, { band }, day); };
  W('cu', '2026-12-20', 1, 6);            // quá 7 ngày so với 2027-01-05
  W('chua-cham', '2027-01-04', 3, null);  // chưa chấm
  W('a', '2027-01-02', 2, 6);
  W('b', '2027-01-03', 4, 6.5);
  assert.strictEqual(C.ieltsRedoPick(ie, 'writing', '2027-01-05').id, 'b');
  W('b2', '2027-01-04', 5, 7, { redoOf: 'b' });   // đã viết lại b (b2 là bài làm lại nên không tính)
  assert.strictEqual(C.ieltsRedoPick(ie, 'writing', '2027-01-05').id, 'a');
  W('a2', '2027-01-05', 6, 6.5, { redoOf: 'a' });
  assert.strictEqual(C.ieltsRedoPick(ie, 'writing', '2027-01-05'), null);
  assert.strictEqual(C.ieltsRedoPick(ie, 'speaking', '2027-01-05'), null);
});
t('kế hoạch ngày: bước Viết lại và Nói lại theo góp ý, luyện đọc mỗi ngày kể cả khởi động', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  let ie = C.ieltsWSAdd(null, 'writing', { id: 'w1', t: 1, day: '2027-01-04', task: 2, prompt: 'p', answer: 'a' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'w1', { band: 6 }, '2027-01-04');
  ie = C.ieltsWSAdd(ie, 'speaking', { id: 's1', t: 2, day: '2027-01-04', part: 2, parts: [] });
  ie = C.ieltsWSSetResult(ie, 'speaking', 's1', { band: 6 }, '2027-01-04');
  const plan = C.dailyPlan('2027-01-05', { state: { ielts: ie }, settings });
  const wre = plan.find(s => s.id === 'ielts_wre'), sre = plan.find(s => s.id === 'ielts_sre');
  assert.ok(wre && sre, 'thiếu bước làm lại');
  assert.strictEqual(wre.href, '#/ielts/writing/lai/w1');
  assert.strictEqual(wre.minutes, 25);
  assert.strictEqual(sre.href, '#/ielts/speaking/lai/s1');
  assert.strictEqual(sre.minutes, 10);
  assert.ok(wre.label.startsWith('Viết lại') && sre.label.startsWith('Nói lại'));
  // Hai tuần khởi động (không gác IELTS): có luyện đọc 1 bài
  const warm = C.dailyPlan('2026-12-23', { state: {}, settings }).find(s => s.id === 'ielts_doc');
  assert.ok(warm && warm.target === 1 && warm.minutes === 20);
  const focusPlan = { focus: { start: '2026-12-17', end: '2026-12-21', pause: ['ielts'] }, days: [] };
  assert.ok(!C.dailyPlan('2026-12-20', { state: {}, settings, motorolaPlan: focusPlan }).some(s => s.id === 'ielts_doc'), 'ngày gác IELTS thì không có');
});

console.log(process.exitCode ? 'luyen: có lỗi' : '✓ luyen: ' + pass + ' kiểm tra đạt');
