/* Kiểm tra logic thuần Lý thuyết phỏng vấn C++ (js/core.js), validator server/ly-thuyet.js và dữ liệu data/ly-thuyet/. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const LT = require('../server/ly-thuyet.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.stack || e)); }
}

t('ltParseTopic và cvDrillTrack nhận đúng topic bai:<id> và on-bai:<id>', () => {
  assert.deepStrictEqual(C.ltParseTopic('bai:con-tro'), { mode: 'new', lessonId: 'con-tro' });
  assert.deepStrictEqual(C.ltParseTopic('on-bai:virtual-dtor'), { mode: 'on', lessonId: 'virtual-dtor' });
  assert.strictEqual(C.ltParseTopic('bai:../hack'), null);
  assert.strictEqual(C.ltParseTopic('cpp-ptr'), null);
  assert.strictEqual(C.ltParseTopic(''), null);
  assert.strictEqual(C.cvDrillTrack('bai:con-tro'), 'cpp');
  assert.strictEqual(C.cvDrillTrack('on-bai:con-tro'), 'cpp');
});

t('normalizeLyThuyet, ltMarkOpened, ltMarkRead và chat giữ đúng cấu trúc sạch', () => {
  assert.deepStrictEqual(C.blankLyThuyet(), { lessons: {}, chat: {} });
  const dirty = {
    lessons: {
      'bo-nho': { opened: '2026-12-01', read: 'bad-day', quiz: { correct: 99, total: 4, wrong: [1, 1, -1, 9], day: '2026-12-02' }, srs: { box: 2, due: '2026-12-05' } },
      '../x': { opened: '2026-12-01' },
    },
    chat: {
      'bo-nho': Array.from({ length: 25 }, (_, i) => ({ role: i % 2 ? 'ai' : 'user', text: 'Tin ' + i, sec: 'Phan ' + i })),
      'xau': [{ role: 'system', text: 'bo' }, { role: 'user', text: '   ' }],
    },
  };
  const norm = C.normalizeLyThuyet(dirty);
  assert.ok(!norm.lessons['../x']);
  assert.strictEqual(norm.lessons['bo-nho'].read, undefined);
  assert.deepStrictEqual(norm.lessons['bo-nho'].quiz, { correct: 4, total: 4, wrong: [1], day: '2026-12-02' });
  assert.strictEqual(norm.chat['bo-nho'].length, C.LT_CHAT_MAX);
  assert.strictEqual(norm.chat['bo-nho'][0].text, 'Tin 5');
  assert.strictEqual(norm.chat.xau, undefined);

  let st = C.ltMarkOpened(null, 'bo-nho', '2026-12-05');
  assert.strictEqual(st.lessons['bo-nho'].opened, '2026-12-05');
  st = C.ltMarkOpened(st, 'bo-nho', '2026-12-06'); // không ghi đè ngày mở đầu tiên
  assert.strictEqual(st.lessons['bo-nho'].opened, '2026-12-05');
  st = C.ltMarkRead(st, 'con-tro', '2026-12-06');
  assert.deepStrictEqual(st.lessons['con-tro'], { opened: '2026-12-06', read: '2026-12-06' });

  st = C.ltChatAppend(st, 'con-tro', [{ role: 'user', text: 'Hỏi' }, { role: 'ai', text: 'Đáp', sec: 'vptr' }]);
  assert.strictEqual(st.chat['con-tro'].length, 2);
  st = C.ltChatClear(st, 'con-tro');
  assert.strictEqual(st.chat['con-tro'], undefined);
});

t('ltQuizQuality, ltRecordQuiz, ltLessonStatus, ltStats và ltReviewList hoạt động đúng với SRS', () => {
  assert.strictEqual(C.ltQuizQuality(5, 5), 5);
  assert.strictEqual(C.ltQuizQuality(4, 5), 4);
  assert.strictEqual(C.ltQuizQuality(3, 5), 3);
  assert.strictEqual(C.ltQuizQuality(1, 5), 2);
  assert.strictEqual(C.ltQuizQuality(0, 0), 0);

  const index = {
    parts: [
      { id: 'core', title: 'Phần 1' },
      { id: 'oop', title: 'Phần 2' },
    ],
    lessons: [
      { id: 'bo-nho', part: 'core', title: 'Bộ nhớ', quiz: 4, cards: ['c1', 'c2'] },
      { id: 'con-tro', part: 'core', title: 'Con trỏ', quiz: 4, cards: ['c3'] },
      { id: 'oop', part: 'oop', title: 'OOP', quiz: 0, cards: ['c4'] },
    ],
  };
  const cards = [
    { id: 'c1', track: 'cpp' }, { id: 'c2', track: 'cpp' },
    { id: 'c3', track: 'cpp' }, { id: 'c4', track: 'cpp' },
  ];

  let lt = C.ltMarkOpened(null, 'con-tro', '2026-12-04');
  lt = C.ltRecordQuiz(lt, 'bo-nho', [1, 3], 4, '2026-12-04'); // 2/4 -> quality 3 -> box 1
  assert.strictEqual(C.ltLessonStatus(lt, index.lessons[0]), 'done');
  assert.strictEqual(C.ltLessonStatus(lt, index.lessons[1]), 'doing');
  assert.strictEqual(C.ltLessonStatus(lt, index.lessons[2]), 'new');

  // Bài đang doing được ưu tiên gợi ý làm tiếp trước bài new
  assert.strictEqual(C.ltNextLesson(index, lt).id, 'con-tro');
  lt = C.ltMarkRead(lt, 'oop', '2026-12-05'); // quiz=0 nhưng đã đọc -> done
  assert.strictEqual(C.ltLessonStatus(lt, index.lessons[2]), 'done');

  const st = C.ltStats(index, lt, '2026-12-05');
  assert.strictEqual(st.total, 3);
  assert.strictEqual(st.done, 2);
  assert.strictEqual(st.doing, 1);
  assert.deepStrictEqual(st.parts, [
    { id: 'core', title: 'Phần 1', total: 2, done: 1 },
    { id: 'oop', title: 'Phần 2', total: 1, done: 1 },
  ]);

  const concepts = {
    c3: { n: 1, last: 2, box: 1, day: '2026-12-04', due: '2026-12-05' }, // đến hạn
  };
  const rev = C.ltReviewList(index, lt, cards, concepts, '2026-12-05');
  assert.strictEqual(rev.length, 2);
  assert.strictEqual(rev[0].lesson.id, 'bo-nho'); // srs box thấp + đến hạn
  assert.strictEqual(rev[1].cardsDue, 1);
  assert.strictEqual(C.ltLessonOfCard(index, 'c3').id, 'con-tro');
  assert.strictEqual(C.ltLessonOfCard(index, 'khong-co'), null);
});

t('ltCardStats và ltDrillPick chọn đúng thẻ mới / thẻ đến hạn và đặt firstId lên đầu', () => {
  const k = '2026-12-05';
  const cards = [
    { id: 'c1', track: 'cpp' }, { id: 'c2', track: 'cpp' },
    { id: 'c3', track: 'cpp' }, { id: 'c4', track: 'cpp' },
  ];
  const concepts = {
    c1: { n: 2, last: 5, box: 4, day: '2026-12-01', due: '2026-12-15' }, // vững
    c2: { n: 1, last: 2, box: 1, day: k, due: '2026-12-06' },            // vừa sai hôm nay (còn yếu)
    c3: { n: 1, last: 4, box: 2, day: '2026-12-02', due: '2026-12-05' }, // đến hạn từ hôm trước
  };
  const cs = C.ltCardStats(['c1', 'c2', 'c3', 'c4', 'khong-co'], cards, concepts, k);
  assert.deepStrictEqual(cs, { total: 4, practiced: 3, fresh: 1, due: 2, avg: 3.7 });
  assert.deepStrictEqual(C.ltDrillPick(cards, concepts, ['c1', 'c2', 'c3', 'c4'], 'new', 5, k), ['c4']);
  assert.deepStrictEqual(C.ltDrillPick(cards, concepts, ['c1', 'c2', 'c3', 'c4'], 'on', 5, k), ['c3', 'c2']);
  assert.deepStrictEqual(C.ltDrillPick(cards, concepts, ['c1', 'c2', 'c3', 'c4'], 'on', 5, k, 'c2'), ['c2', 'c3']);
  // Ôn lại cả bài (7/12): mọi câu đã luyện kể cả câu vững chưa đến hạn; điểm thấp trước, câu làm hôm nay cuối, không lấy câu mới
  assert.deepStrictEqual(C.ltDrillPick(cards, concepts, ['c1', 'c2', 'c3', 'c4'], 'all', 5, k), ['c3', 'c1', 'c2']);
  assert.deepStrictEqual(C.ltDrillPick(cards, concepts, ['c1', 'c2', 'c3', 'c4'], 'all', 5, k, 'c1'), ['c1', 'c3', 'c2']);
  assert.deepStrictEqual(C.ltDrillPick(cards, {}, ['c1', 'c2'], 'all', 5, k), []);
});

t('ltParseTopic nhận on-ca-bai:<id> là Ôn lại cả bài (track cpp)', () => {
  assert.strictEqual(C.LT_DRILL_ALL, 'on-ca-bai:');
  assert.deepStrictEqual(C.ltParseTopic('on-ca-bai:con-tro'), { mode: 'all', lessonId: 'con-tro' });
  assert.strictEqual(C.ltParseTopic('on-ca-bai:../x'), null);
  assert.strictEqual(C.cvDrillTrack('on-ca-bai:con-tro'), 'cpp');
  assert.ok(C.cvIsFullReview('on-ca-bai:con-tro'));
});

t('server/ly-thuyet.js: bắt đúng các lỗi schema và lỗi độ phủ', () => {
  const errs = [];
  LT.validateSection({ type: 'example', title: 'Thiếu main', code: 'int f(){return 1;}' }, 'test', (w, m) => errs.push(w + ': ' + m));
  assert.ok(errs.some(e => e.includes('int main()')));

  const errs2 = [];
  LT.validateSection({ type: 'example', title: 'Run false nhưng có output', code: 'int x;', run: false, output: 'abc' }, 'test', (w, m) => errs2.push(m));
  assert.ok(errs2.some(e => e.includes('run: false')));

  const badAll = LT.validateAll(
    { parts: [{ id: 'core', title: 'P1', desc: 'D' }], order: ['b1'] },
    [{
      id: 'b1', part: 'core', title: 'B1', minutes: 15, hook: 'H', goals: ['G1', 'G2'],
      sections: [{ type: 'text', md: 'T1' }, { type: 'tip', md: 'T2' }, { type: 'cmd', code: 'ls' }],
      quiz: [
        { q: 'Q1', options: ['a', 'b', 'c', 'd'], answer: 0, explain: 'E' },
        { q: 'Q2', options: ['a', 'b', 'c', 'd'], answer: 1, explain: 'E' },
        { q: 'Q3', options: ['a', 'b', 'c', 'd'], answer: 2, explain: 'E' },
      ],
      cards: ['cpp-1'], sources: ['https://en.cppreference.com/'],
    }],
    [{ id: 'cpp-1', track: 'cpp' }, { id: 'cpp-missing', track: 'cpp' }, { id: 'cv-1', track: 'cv' }]
  );
  assert.ok(badAll.some(e => e.includes('cpp-missing')), 'Phải phát hiện thẻ cpp chưa có bài dạy');
});

t('Dữ liệu đã build (data/ly-thuyet/index.json + 33 bài): hợp lệ 100% và đủ độ phủ 199 thẻ cpp', () => {
  const dir = path.join(__dirname, '..', 'data', 'ly-thuyet');
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'cards', 'cards.json'), 'utf8')).cards;
  assert.strictEqual(index.parts.length, 5);
  assert.strictEqual(index.lessons.length, 33);

  const lessons = index.lessons.map(meta => {
    const lp = path.join(dir, 'bai', meta.id + '.json');
    assert.ok(fs.existsSync(lp), 'Thiếu file bài ' + meta.id + '.json');
    return JSON.parse(fs.readFileSync(lp, 'utf8'));
  });
  const outline = { parts: index.parts, order: index.lessons.map(l => l.id) };
  const errs = LT.validateAll(outline, lessons, cards);
  assert.deepStrictEqual(errs, [], 'Lỗi validate dữ liệu build:\n' + errs.join('\n'));

  const cppCount = cards.filter(c => c.track === 'cpp').length;
  assert.strictEqual(cppCount, 199);
  const covered = new Set(lessons.flatMap(l => l.cards));
  assert.strictEqual(covered.size, 199, 'Phải phủ đủ 199 thẻ cpp');

  // Kiểm không còn lệnh LaTeX thô trong text/quiz
  const rawJson = JSON.stringify(lessons);
  assert.ok(!/\\(frac|sqrt|times|cdot|leq|geq|neq|infty|sum|prod|binom|bmod|equiv)\b/.test(rawJson), 'Vẫn còn lệnh LaTeX thô');
});

console.log(pass + ' pass, ' + fail + ' fail');
if (fail) process.exit(1);
