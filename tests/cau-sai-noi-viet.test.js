// node tests/cau-sai-noi-viet.test.js — 23/12: bài Nói nghe lại đúng câu mình nói sai; Sổ lỗi, ôn câu viết lại và phát âm
// chỉ ra khác câu đúng ở chữ nào và vì sao.
'use strict';
const assert = require('assert');
const C = require('../js/core.js');
const loi = require('../data/ielts/error-lessons.json');
const am = require('../data/ielts/pron-drills.json');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

// Bản ghi giả: mỗi chữ 400 ms, giữa hai câu lặng 2 giây (dấu | là chỗ lặng)
const noi = (text, t0) => { let at = t0 || 0; const out = []; text.split(' ').forEach(w => { if (w === '|') { at += 2000; return; } out.push({ w, start: at, end: at + 400 }); at += 400; }); return out; };
const CAU = 'I live in a small town near the sea. | My father go to work by bus every day. | We usually eats dinner together at seven.';
const bai = extra => Object.assign({ id: 's1', part: 1, t: 1, rec: [true, true], parts: [{ question: 'a', transcript: CAU.replace(/ \|/g, '') }, { question: 'b', transcript: 'I like music because it help me relax.' }] }, extra);

t('ieltsSpokenWhere: tìm câu trả lời chứa đoạn trích, lấy cả câu', () => {
  assert.deepStrictEqual(C.ieltsSpokenWhere(bai(), 'father go to'), { i: 0, sentence: 'My father go to work by bus every day.' });
  assert.deepStrictEqual(C.ieltsSpokenWhere(bai(), 'It help me'), { i: 1, sentence: 'I like music because it help me relax.' });
  assert.strictEqual(C.ieltsSpokenWhere(bai(), 'help me', 0).i, 1, 'AI ghi nhầm số câu thì dò lại');
  assert.strictEqual(C.ieltsSpokenWhere(bai(), 'not said at all'), null);
  assert.strictEqual(C.ieltsSpokenWhere(bai(), ''), null);
  assert.strictEqual(C.ieltsSpokenWhere(null, 'x'), null);
  const p2 = { id: 'x', part: 2, parts: [{ transcript: 'One long talk.' }] };
  assert.deepStrictEqual(C.ieltsSpokenWhere(p2, 'câu AI trích lệch'), { i: 0, sentence: 'câu AI trích lệch' });
});
const CHU = CAU.replace(/ \|/g, '');
t('ieltsSpokenClip: ra đúng đoạn của câu, máy nghe lệch vài chữ vẫn ra', () => {
  const clip = (nghe, sent, q) => C.ieltsSpokenClip(C.ieltsSpokenSegs(noi(nghe)), CHU, sent, q);
  // câu 1: 9 chữ (0–3,6 giây), lặng 2 giây, câu 2: 9 chữ (5,6–9,2 giây), lặng 2 giây, câu 3: 8 chữ (11,2–14,4)
  assert.deepStrictEqual(clip(CAU, 'My father go to work by bus every day.', 'father go to'), [5.2, 9.6]);
  assert.deepStrictEqual(clip(CAU.replace('father go to', 'further goes two'), 'My father go to work by bus every day.', 'father go to'), [5.2, 9.6]);
  assert.strictEqual(clip(CAU, 'I live in a small town near the sea.', 'a small town')[0], 0, 'không lùi quá đầu bản ghi');
  assert.deepStrictEqual(clip(CAU, '… father go to work by bus …', 'go'), [5.6, 8.8], 'câu bị cắt có dấu …, đoạn trích một chữ');
});
t('ieltsSpokenClip: máy nghe hỏng cả câu vẫn lấy được chỗ nhờ hai câu bên cạnh', () => {
  const hong = CAU.replace('My father go to work by bus every day.', 'Mai farther gotta walk buys bust avery they.');
  const r = C.ieltsSpokenClip(C.ieltsSpokenSegs(noi(hong)), CHU, 'My father go to work by bus every day.', 'father go to');
  assert.ok(r && r[0] >= 5 && r[0] <= 6 && r[1] >= 8.4 && r[1] <= 9.6, JSON.stringify(r));
});
t('ieltsSpokenClip: cụm nói hai lần thì theo đúng câu, không nhảy sang chỗ kia', () => {
  const hai = 'I think it is good. | My sister is a nurse. | I think it is good for health too.';
  const segs = C.ieltsSpokenSegs(noi(hai)), chu = hai.replace(/ \|/g, '');
  assert.deepStrictEqual(C.ieltsSpokenClip(segs, chu, 'I think it is good.', 'it is good'), [0, 2.4]);
  assert.deepStrictEqual(C.ieltsSpokenClip(segs, chu, 'I think it is good for health too.', 'good for health'), [7.6, 11.6]);
});
t('ieltsSpokenClip: không chắc thì null, không phát bừa', () => {
  const segs = C.ieltsSpokenSegs(noi(CAU));
  assert.strictEqual(C.ieltsSpokenClip(segs, 'Technology has changed education in many countries around the world.', 'Technology has changed education in many countries around the world.', 'has changed'), null, 'bản chữ không phải của bản ghi này');
  assert.strictEqual(C.ieltsSpokenClip([], CHU, 'My father go to work.', 'father go to'), null);
  assert.strictEqual(C.ieltsSpokenClip(segs, CHU, 'goes', 'goes'), null, 'một chữ không có trong bản chữ');
  assert.deepStrictEqual(C.ieltsSpokenClip(segs, CHU, 'eat dinner together at', 'eat dinner together at'), [12, 14], 'AI chép lệch một chữ vẫn dò được');
  const lau = noi('My father | | | | | | | | | | go to work.');
  assert.ok(C.ieltsSpokenClip(C.ieltsSpokenSegs(lau), 'My father go to work.', 'My father go to work.', 'go to work')[0] > 15, 'câu kéo dài bất thường thì chỉ lấy đoạn trích');
});
t('ieltsSpokenSegs: đổi mili giây sang giây, bỏ dòng hỏng', () => {
  assert.deepStrictEqual(C.ieltsSpokenSegs([{ w: 'Hi', start: 100, end: 500 }, null, { w: '', start: 1, end: 2 }, { w: 'x', start: 9, end: 3 }]), [[0.1, 0.5, 'Hi']]);
  assert.deepStrictEqual(C.ieltsSpokenSegs(null), []);
});
t('ieltsSpokenClips + ieltsSpokenSave: dò một lượt mọi câu của câu trả lời đó rồi nhớ vào bài', () => {
  const a = bai({ result: {
    must_fix: [{ i: 0, quote: 'father go to', fix: 'father goes to' }, { i: 1, quote: 'it help me', fix: 'it helps me' }],
    issues: [{ quote: 'usually eats dinner', fix: 'usually eat dinner' }, { quote: 'không có trong bài', fix: 'x' }],
    upgrade: { i: 0, from: 'I live in a small town near the sea.', to: 'x' }, upgrades: [{ from: 'near the sea', to: 'by the coast' }],
  } });
  const clips = C.ieltsSpokenClips(a, 0, C.ieltsSpokenSegs(noi(CAU)));
  assert.deepStrictEqual(Object.keys(clips).sort(), ['0|father go to', '0|i live in a small town near the sea', '0|near the sea', '0|usually eats dinner']);
  assert.deepStrictEqual(clips[C.ieltsSpokenKey(0, 'Father go to')], [5.2, 9.6]);
  let ie = C.ieltsSpokenSave({ speaking: [a] }, 's1', clips);
  ie = C.ieltsSpokenSave(ie, 's1', { '1|it help me': 0 });
  const saved = C.ieltsWSFind(ie, 'speaking', 's1');
  assert.strictEqual(saved.selfClips['1|it help me'], 0, '0 là đã dò mà không ra');
  assert.deepStrictEqual(saved.selfClips['0|father go to'], [5.2, 9.6]);
  assert.strictEqual(saved.result.must_fix.length, 2);
  assert.strictEqual(C.ieltsSpokenSave(ie, 'khong-co', clips).speaking.length, 1);
  assert.deepStrictEqual(C.ieltsSpokenClips({ parts: [] }, 0, []), {});
});
const danh = ws => ws.filter(x => x.x).map(x => x.w);
t('ieltsFixDiff: chỉ đánh dấu chữ khác, chọn câu đúng gần nhất', () => {
  const d = C.ieltsFixDiff('She is engineer at a large company.', ['She works as an engineer.', 'She is an engineer at a large company.']);
  assert.strictEqual(d.right, 'She is an engineer at a large company.');
  assert.deepStrictEqual([danh(d.mine), danh(d.fix)], [[], ['an']]);
  const e = C.ieltsFixDiff('the number of cars increase every year', 'The number of cars increases every year.');
  assert.deepStrictEqual([danh(e.mine), danh(e.fix)], [['increase'], ['increases']]);
});
t('ieltsFixDiff: dấu câu và phẩy trên là khác, chữ hoa và dấu chấm cuối thì không', () => {
  const d = C.ieltsFixDiff('Online courses are flexible, students can study.', ['Online courses are flexible. Students can study.']);
  assert.deepStrictEqual([danh(d.mine), danh(d.fix)], [['flexible,'], ['flexible.']]);
  const e = C.ieltsFixDiff('The city lost its’ parks', 'The city lost its parks.');
  assert.deepStrictEqual(danh(e.mine), ["its'"]);
  assert.strictEqual(C.ieltsFixDiff('x', []), null);
  assert.deepStrictEqual(danh(C.ieltsFixDiff('', 'Two words').fix), ['Two', 'words']);
});
t('ieltsPronWhy: câu nào trong kho phát âm cũng có lý do', () => {
  am.items.forEach(it => { const w = C.ieltsPronWhy(it, am.items); assert.ok(w.length > 15 && !/undefined|\/\/|\s\.$/.test(w), it.id + ': ' + w); });
  const f = id => am.items.find(x => x.id === id);
  assert.strictEqual(C.ieltsPronWhy(f('s-stops'), am.items), 'Âm cuối của từ gốc là /p/ nên đuôi đọc /s/.');
  const rec = am.items.filter(x => x.kind === 'stress' && x.w === 'record').map(x => C.ieltsPronWhy(x, am.items));
  assert.strictEqual(rec.length, 2);
  rec.forEach(w => assert.ok(/danh từ đọc REC·ord, động từ đọc re·CORD\.$/.test(w), w));
});
t('Kho phát âm: dấu ˈ trong phiên âm đứng ở đúng âm tiết web chấm', () => {
  // đếm nguyên âm đứng trước dấu ˈ: bằng số âm tiết trước âm tiết được nhấn
  const nguyen = /(aɪə|eɪ|aɪ|ɔɪ|əʊ|aʊ|ɪə|eə|ʊə|juː?|iː|uː|ɑː|ɔː|ɜː|[iɪeæʌɒʊəu])/g;
  am.items.filter(x => x.kind === 'stress').forEach(x => {
    const truoc = x.ipa.split('ˈ')[0].replace(/[/ˌ]/g, '');
    assert.strictEqual((truoc.match(nguyen) || []).length, x.st, x.id + ' ' + x.ipa);
  });
});
t('Sổ lỗi: 50 câu luyện đều có lý do, không chép lại gợi ý', () => {
  loi.lessons.forEach(l => l.practice.forEach((p, i) => {
    const o = l.id + ' câu ' + (i + 1);
    assert.ok(typeof p.why_vi === 'string' && p.why_vi.length > 25, o + ' thiếu why_vi');
    assert.notStrictEqual(p.why_vi, p.hint_vi, o);
    assert.ok(danh(C.ieltsFixDiff(p.wrong, p.right).fix).length || danh(C.ieltsFixDiff(p.wrong, p.right).mine).length, o + ' không thấy chỗ khác');
  }));
});

console.log((process.exitCode ? '✗ ' : '✓ ') + pass + ' test câu sai: Viết, Nói, Sổ lỗi, phát âm');
