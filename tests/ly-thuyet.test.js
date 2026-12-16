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

// Sơ đồ nhỏ hợp lệ: 3 ô, mũi tên nối A→B, B→C (dùng chung cho các test sodo bên dưới)
const SODO_OK = {
  type: 'sodo', title: 'Kiến trúc', w: 400, h: 300,
  groups: [{ x: 10, y: 10, w: 380, h: 120, tone: 'fe' }],
  nodes: [
    { x: 20, y: 40, w: 100, h: 60, title: 'Trang <A>', lines: ['Hiện dữ liệu'] },
    { x: 200, y: 40, w: 100, h: 60, title: 'API', lines: ['Nhận request', 'gọi service'], mine: true },
    { x: 200, y: 200, w: 100, h: 60, title: 'MongoDB', tone: 'data', dashed: true },
  ],
  edges: [
    { pts: [[120, 70], [198, 70]] },
    { pts: [[250, 100], [250, 150], [250, 198]], arrow: 'both', dashed: true },
  ],
  texts: [{ x: 160, y: 60, t: 'REST', anchor: 'middle' }, { x: 20, y: 20, t: 'Frontend', bold: true }],
  md: 'Đọc từ trái sang phải.',
};
const sodoWith = over => Object.assign(JSON.parse(JSON.stringify(SODO_OK)), over);

t('server/ly-thuyet.js: sơ đồ sodo và flow (bài dự án, 8/12)', () => {
  const check = s => { const e = []; LT.validateSection(s, 'test', (w, m) => e.push(m)); return e; };
  assert.deepStrictEqual(check(SODO_OK), []);
  assert.ok(check(sodoWith({ w: 100 })).length, 'w quá nhỏ');
  assert.ok(check(sodoWith({ nodes: SODO_OK.nodes.slice(0, 2) })).length, 'cần ≥ 3 ô');
  assert.ok(check(sodoWith({ edges: SODO_OK.edges.slice(0, 1) })).length, 'cần ≥ 2 mũi tên');
  const outside = sodoWith({}); outside.nodes[2].x = 350;
  assert.ok(check(outside).some(m => m.includes('nằm trong sơ đồ')), 'ô tràn ra ngoài khung');
  const noTitle = sodoWith({}); noTitle.nodes[0].title = ' ';
  assert.ok(check(noTitle).some(m => m.includes('title')), 'ô cần title');
  const badTone = sodoWith({}); badTone.groups[0].tone = 'tím';
  assert.ok(check(badTone).some(m => m.includes('tone')), 'tone khung lạ');
  const badMine = sodoWith({}); badMine.nodes[1].mine = 'yes';
  assert.ok(check(badMine).some(m => m.includes('mine')), 'mine phải boolean');
  const badPts = sodoWith({}); badPts.edges[0].pts = [[120, 70]];
  assert.ok(check(badPts).some(m => m.includes('pts')), 'mũi tên cần ≥ 2 điểm');
  const badArrow = sodoWith({}); badArrow.edges[0].arrow = 'hai';
  assert.ok(check(badArrow).some(m => m.includes('arrow')), 'arrow lạ');
  const badAnchor = sodoWith({}); badAnchor.texts[0].anchor = 'left';
  assert.ok(check(badAnchor).some(m => m.includes('anchor')), 'anchor lạ');
  // Ô không có mũi tên nào chạm vào thì báo lỗi, nêu tên ô
  const lonely = sodoWith({}); lonely.nodes.push({ x: 20, y: 200, w: 100, h: 60, title: 'Ô lẻ' });
  assert.ok(check(lonely).some(m => m.includes('Ô lẻ') && m.includes('mũi tên')), 'ô đứng một mình phải bị bắt');
  // Đầu mũi tên cách mép ô ≤ 4px vẫn tính là chạm
  const near = sodoWith({}); near.edges[0].pts = [[123, 70], [196, 70]];
  assert.deepStrictEqual(check(near), []);
  assert.deepStrictEqual(check({ type: 'flow', nodes: [{ h: 'Bấm mua', md: 'Gửi request', who: 'Frontend' }, { h: 'Lưu đơn', md: 'Ghi MongoDB' }] }), []);
  assert.ok(check({ type: 'flow', nodes: [{ h: 'Một bước', md: 'x' }] }).length, 'flow cần ≥ 2 node');
  assert.ok(check({ type: 'flow', nodes: [{ h: 'A', md: 'x', who: 3 }, { h: 'B', md: 'y' }] }).length, 'who phải là chuỗi');
  assert.ok(check({ type: 'example', title: 'JS', code: 'const a = 1;', lang: 'js' }).some(m => m.includes('run: false')), 'lang khác cpp phải run: false');
  assert.deepStrictEqual(check({ type: 'example', title: 'JS', code: 'const a = 1;', lang: 'js', run: false }), []);
});

t('server/ly-thuyet.js: luật riêng của Phần 6 · Dự án trong CV', () => {
  const quiz = [0, 1, 2].map(i => ({ q: 'Q' + i, options: ['a', 'b', 'c', 'd'], answer: i, explain: 'E' }));
  const arch = SODO_OK;
  const lesson = (over) => Object.assign({
    id: 'du-an-x', part: 'du-an', title: 'Dự án X', minutes: 30, hook: 'H', goals: ['G1', 'G2'],
    sections: [{ type: 'text', md: 'T' }, arch, { type: 'say', en: 'Hi', vi: 'Chào' }],
    quiz, cards: ['cv-1'], sources: ['https://example.com/'],
  }, over);
  const cards = [{ id: 'cv-1', track: 'cv' }, { id: 'cpp-1', track: 'cpp' }];
  const parts = [{ id: 'core', title: 'P1', desc: 'D' }, { id: 'du-an', title: 'P6', desc: 'D' }];
  const run = l => { const e = []; LT.validateLesson(l, { parts: new Set(parts.map(p => p.id)), cardById: new Map(cards.map(c => [c.id, c])) }, (w, m) => e.push(m)); return e; };
  assert.deepStrictEqual(run(lesson({})), [], 'bài dự án không cần ví dụ code, thẻ track cv');
  assert.ok(run(lesson({ id: 'travel' })).some(m => m.includes('du-an-')), 'id bài dự án phải bắt đầu bằng du-an-');
  assert.ok(run(lesson({ cards: ['cpp-1'] })).some(m => m.includes('track cv')), 'bài dự án chỉ dùng thẻ cv');
  assert.ok(run(lesson({ sections: [{ type: 'text', md: 'T' }, { type: 'tip', md: 'x' }, { type: 'say', en: 'a', vi: 'b' }] })).some(m => m.includes('sodo')), 'bài dự án cần sơ đồ sodo');
  assert.ok(run(lesson({ id: 'b1', part: 'core', sections: [{ type: 'text', md: 'T' }, { type: 'cmd', code: 'ls' }, arch] })).some(m => m.includes('track cpp')), 'bài C++ không được dùng thẻ cv');
  assert.ok(run(lesson({ id: 'du-an-y', part: 'core', cards: ['cpp-1'], sections: [{ type: 'text', md: 'T' }, { type: 'cmd', code: 'ls' }, arch] })).some(m => m.includes('du-an-')), 'id du-an- chỉ dành cho Phần 6');
});

t('ltSodoSvg: vẽ sơ đồ SVG an toàn, căn chữ trong ô', () => {
  const svg = C.ltSodoSvg(SODO_OK, 'l3');
  assert.ok(svg.startsWith('<svg class="lt-sodo-svg" viewBox="0 0 400 300"'), 'viewBox theo w×h');
  assert.ok(svg.includes('aria-label="Kiến trúc"'));
  assert.strictEqual((svg.match(/<g class="sd-n/g) || []).length, 3, 'mỗi ô một nhóm');
  assert.ok(svg.includes('class="sd-n sd-mine"'), 'ô mine có lớp sd-mine');
  assert.ok(svg.includes('class="sd-n sd-n-data sd-dash"'), 'tone data + nét đứt');
  assert.ok(svg.includes('class="sd-g sd-g-fe"'), 'khung frontend');
  assert.ok(svg.includes('Trang &lt;A&gt;') && !svg.includes('Trang <A>'), 'chữ được thoát HTML');
  assert.ok(svg.includes('<marker id="sdA-l3"'), 'marker có id riêng theo uid');
  assert.ok(svg.includes('d="M120 70 L198 70" marker-end="url(#sdA-l3)"'), 'mũi tên mặc định có đầu ở cuối');
  assert.ok(svg.includes('class="sd-e sd-dash" d="M250 100 L250 150 L250 198" marker-end="url(#sdA-l3)" marker-start="url(#sdA-l3)"'), 'mũi tên hai chiều, nét đứt');
  assert.ok(svg.includes('class="sd-th" x="20" y="20" text-anchor="start"'), 'nhãn đậm');
  assert.ok(svg.includes('class="sd-lbl" x="160" y="60" text-anchor="middle"'), 'nhãn thường');
  const none = C.ltSodoSvg({ w: 300, h: 200, nodes: [], edges: [{ pts: [[0, 0], [10, 10]], arrow: 'none' }] }, 'x');
  assert.ok(none.includes('d="M0 0 L10 10"/>'), 'arrow none thì không có marker');
  assert.ok(!C.ltSodoSvg(SODO_OK, 'a"b').includes('a"b'), 'uid lạ bị lọc');
  // Chữ căn giữa theo chiều dọc: ô cao 60, 1 dòng → tiêu đề y = 40 + 30 - 10 = 60, dòng y = 80
  assert.deepStrictEqual(C.ltSodoTextLayout({ y: 40, h: 60, lines: ['x'] }), { titleY: 60, lineYs: [80] });
  // Ô cao ≥ 80: khoảng cách 22/16; 3 dòng trong ô 88 → tiêu đề y + 17
  assert.deepStrictEqual(C.ltSodoTextLayout({ y: 0, h: 88, lines: ['a', 'b', 'c'] }), { titleY: 17, lineYs: [39, 55, 71] });
  assert.deepStrictEqual(C.ltSodoTextLayout({ y: 0, h: 50, title: 'T' }), { titleY: 25, lineYs: [] });
  const plain = C.ltSodoPlainText(SODO_OK);
  assert.ok(plain.includes('- API [phần người học tự làm]: Nhận request gọi service'));
  assert.ok(plain.includes('Nhãn mũi tên: REST') && !plain.includes('Frontend;'), 'chỉ lấy nhãn thường, bỏ tiêu đề khung');
  assert.ok(plain.endsWith('Đọc từ trái sang phải.'));
});

// Sơ đồ bấm được (8/12): ô có id, chip, what, here, link, cards; mũi tên có id; luồng có at và card
const clickable = () => {
  const s = sodoWith({});
  s.nodes.forEach((n, i) => Object.assign(n, { id: ['trang', 'api', 'db'][i], chip: 'Nhãn ' + i, what: 'Là gì ' + i, here: 'Trong dự án ' + i, link: 'Nối ' + i, cards: ['cv-1'] }));
  s.edges[0].id = 'goi-api';
  s.edges[1].id = 'doc-ghi';
  return s;
};
t('server/ly-thuyet.js: sơ đồ bấm được (id ô, câu hỏi theo ô, luồng có at)', () => {
  const check = s => { const e = []; LT.validateSection(s, 'test', (w, m) => e.push(m)); return e; };
  assert.deepStrictEqual(check(clickable()), []);
  const half = clickable(); delete half.nodes[2].id;
  assert.ok(check(half).some(m => m.includes('mọi ô')), 'có id thì mọi ô phải có id');
  const dup = clickable(); dup.nodes[1].id = 'trang';
  assert.ok(check(dup).some(m => m.includes('trùng')), 'id ô trùng');
  const badId = clickable(); badId.nodes[0].id = 'Trang A';
  assert.ok(check(badId).some(m => m.includes('id ô')), 'id ô sai mẫu');
  const noWhat = clickable(); noWhat.nodes[0].what = '';
  assert.ok(check(noWhat).some(m => m.includes('what')), 'thiếu what');
  const longChip = clickable(); longChip.nodes[0].chip = 'x'.repeat(41);
  assert.ok(check(longChip).some(m => m.includes('chip')), 'chip quá dài');
  const noCards = clickable(); noCards.nodes[1].cards = [];
  assert.ok(check(noCards).some(m => m.includes('cards')), 'ô cần ít nhất 1 câu');
  const stray = sodoWith({}); stray.nodes[0].what = 'Là gì';
  assert.ok(check(stray).some(m => m.includes('cần id')), 'có what mà không có id');
  const dupEdge = clickable(); dupEdge.edges[1].id = 'goi-api';
  assert.ok(check(dupEdge).some(m => m.includes('mũi tên bị trùng')), 'id mũi tên trùng');
  const flowAt = { type: 'flow', title: 'Mua', card: 'cv-1', nodes: [{ h: 'Bấm', md: 'x', at: { nodes: ['trang'], edges: ['goi-api'] } }, { h: 'Lưu', md: 'y', at: { nodes: ['db'] } }] };
  assert.deepStrictEqual(check(flowAt), []);
  assert.ok(check({ type: 'flow', nodes: [{ h: 'A', md: 'x', at: {} }, { h: 'B', md: 'y' }] }).some(m => m.includes('at')), 'at rỗng');
  assert.ok(check({ type: 'flow', card: '', nodes: [{ h: 'A', md: 'x' }, { h: 'B', md: 'y' }] }).some(m => m.includes('card')), 'card rỗng');

  // Kiểm chéo trong bài: câu của ô/luồng phải thuộc cards của bài, at trỏ đúng id
  const quiz = [0, 1, 2].map(i => ({ q: 'Q' + i, options: ['a', 'b', 'c', 'd'], answer: i, explain: 'E' }));
  const cards = [{ id: 'cv-1', track: 'cv' }, { id: 'cv-2', track: 'cv' }];
  const lesson = (sodo, flow, over) => Object.assign({
    id: 'du-an-x', part: 'du-an', title: 'X', minutes: 30, hook: 'H', goals: ['G1', 'G2'],
    sections: [{ type: 'text', md: 'T' }, sodo, flow], quiz, cards: ['cv-1'], sources: ['https://example.com/'],
  }, over || {});
  const run = l => { const e = []; LT.validateLesson(l, { parts: new Set(['du-an']), cardById: new Map(cards.map(c => [c.id, c])) }, (w, m) => e.push(m)); return e; };
  assert.deepStrictEqual(run(lesson(clickable(), flowAt)), []);
  const outCard = clickable(); outCard.nodes[0].cards = ['cv-2'];
  assert.ok(run(lesson(outCard, flowAt)).some(m => m.includes('cv-2') && m.includes('cards của bài')), 'câu của ô ngoài bài');
  assert.ok(run(lesson(clickable(), Object.assign({}, flowAt, { card: 'cv-2' }))).some(m => m.includes('cv-2')), 'card luồng ngoài bài');
  const badAt = JSON.parse(JSON.stringify(flowAt)); badAt.nodes[0].at = { nodes: ['khong-co'], edges: ['cung-khong'] };
  const errs = run(lesson(clickable(), badAt));
  assert.ok(errs.some(m => m.includes('ô lạ: khong-co')) && errs.some(m => m.includes('mũi tên lạ: cung-khong')), 'at trỏ id lạ');
  assert.ok(run(lesson(sodoWith({}), flowAt)).some(m => m.includes('chưa có id ô')), 'luồng có at nhưng sơ đồ chưa bấm được');
});

t('ltSodoSvg/ltSodoNode/ltSodoFlows/ltSodoAnswerOpts: sơ đồ bấm được', () => {
  const s = clickable();
  s.nodes[0].title = 'Trang "A"';
  const svg = C.ltSodoSvg(s, 'x');
  assert.ok(svg.includes('class="sd-n sd-click" data-sd-node="trang" tabindex="0" role="button" aria-label="Trang &quot;A&quot;: xem vai trò và câu hỏi"'), 'ô có id bấm được, aria-label escape');
  assert.ok(svg.includes('data-sd-edge="goi-api"') && svg.includes('data-sd-edge="doc-ghi"'), 'mũi tên có id');
  assert.ok(!C.ltSodoSvg(SODO_OK, 'x').includes('data-sd-node') && !C.ltSodoSvg(SODO_OK, 'x').includes('sd-click'), 'sơ đồ không id thì không bấm được');
  assert.strictEqual(C.ltSodoNode(s, 'api').title, 'API');
  assert.strictEqual(C.ltSodoNode(s, 'khong-co'), null);
  assert.strictEqual(C.ltSodoNode(null, 'api'), null);
  assert.ok(C.ltSodoPlainText(s).includes('- API (Nhãn 1) [phần người học tự làm]: Nhận request gọi service | Trong dự án: Trong dự án 1'), 'chữ thuần có chip và here');
  const lesson = { sections: [
    { type: 'text', md: 'x' },
    { type: 'flow', title: 'Cũ', nodes: [{ h: 'A', md: 'a' }, { h: 'B', md: 'b' }] },
    { type: 'flow', title: 'Mua', card: 'cv-1', nodes: [{ h: 'Bấm', md: 'x', who: 'Trang', at: { nodes: ['trang'], edges: ['goi-api'] } }, { h: 'Lưu', md: 'y' }] },
  ] };
  assert.deepStrictEqual(C.ltSodoFlows(lesson), [{ secIdx: 2, title: 'Mua', card: 'cv-1', steps: [
    { h: 'Bấm', md: 'x', who: 'Trang', nodes: ['trang'], edges: ['goi-api'] },
    { h: 'Lưu', md: 'y', who: '', nodes: [], edges: [] },
  ] }], 'chỉ luồng có at, bước không at vẫn giữ để đọc');
  assert.deepStrictEqual(C.ltSodoFlows(null), []);
  const k = '2026-12-08';
  assert.deepStrictEqual(C.ltSodoAnswerOpts(undefined, k), { noPromote: false }, 'câu mới tính như thường');
  assert.deepStrictEqual(C.ltSodoAnswerOpts({ n: 1, last: 5, box: 3, day: '2026-12-07', due: '2026-12-15', misses: [] }, k), { noPromote: true }, 'chưa đến hạn: ôn sớm không lên hộp');
  assert.deepStrictEqual(C.ltSodoAnswerOpts({ n: 1, last: 4, box: 2, day: '2026-12-01', due: '2026-12-05', misses: [] }, k), { noPromote: false }, 'đến hạn: tính như thường');
  assert.deepStrictEqual(C.ltSodoAnswerOpts({ n: 1, last: 2, box: 1, day: '2026-12-07', due: '2026-12-09', misses: [] }, k), { noPromote: false }, 'còn yếu: tính như thường');
});

t('ltLessonTrack và cvDrillTrack: bài dự án (du-an-) và bài công nghệ CV (cv-) luyện theo bộ CV', () => {
  assert.strictEqual(C.LT_PROJECT_PREFIX, 'du-an-');
  assert.strictEqual(C.LT_CV_PREFIX, 'cv-');
  assert.strictEqual(C.ltLessonTrack('du-an-travel'), 'cv');
  assert.strictEqual(C.ltLessonTrack('cv-auth'), 'cv');
  assert.strictEqual(C.ltLessonTrack('con-tro'), 'cpp');
  assert.strictEqual(C.ltLessonTrack(''), 'cpp');
  assert.strictEqual(C.cvDrillTrack('bai:du-an-aipower'), 'cv');
  assert.strictEqual(C.cvDrillTrack('bai:cv-auth'), 'cv');
  assert.strictEqual(C.cvDrillTrack('on-bai:du-an-travel'), 'cv');
  assert.strictEqual(C.cvDrillTrack('on-ca-bai:du-an-copypro'), 'cv');
  assert.strictEqual(C.cvDrillTrack('on-ca-bai:cv-mongo'), 'cv');
  assert.strictEqual(C.cvDrillTrack('bai:con-tro'), 'cpp');
  const norm = C.normalizeLyThuyet({ lessons: { 'du-an-travel': { opened: '2026-12-08' }, 'cv-auth': { opened: '2026-12-12' } } });
  assert.strictEqual(norm.lessons['du-an-travel'].opened, '2026-12-08');
  assert.strictEqual(norm.lessons['cv-auth'].opened, '2026-12-12');
});

t('server/ly-thuyet.js: luật riêng của Phần 7–8 (cv-be / cv-fe, tiền tố cv-, thẻ track cv, ví dụ JS run: false)', () => {
  const quiz = [0, 1, 2].map(i => ({ q: 'Q' + i, options: ['a', 'b', 'c', 'd'], answer: i, explain: 'E' }));
  const cards = [{ id: 'cvt-auth-jwt', track: 'cv' }, { id: 'cpp-1', track: 'cpp' }];
  const parts = [{ id: 'core', title: 'P1', desc: 'D' }, { id: 'cv-be', title: 'P7', desc: 'D' }, { id: 'cv-fe', title: 'P8', desc: 'D' }];
  const mk = over => Object.assign({
    id: 'cv-demo', part: 'cv-be', title: 'Demo', minutes: 20, hook: 'H', goals: ['G1', 'G2'],
    sections: [{ type: 'text', md: 'T' }, { type: 'example', title: 'JS', lang: 'js', run: false, code: 'const x = 1;' }, { type: 'say', en: 'Hi', vi: 'Chào' }],
    quiz, cards: ['cvt-auth-jwt'], sources: ['https://example.com/'],
  }, over || {});
  const run = l => { const e = []; LT.validateLesson(l, { parts: new Set(parts.map(p => p.id)), cardById: new Map(cards.map(c => [c.id, c])) }, (w, m) => e.push(m)); return e; };
  assert.deepStrictEqual(run(mk()), [], 'bài Phần 7 hợp lệ với ví dụ JS và thẻ cv');
  assert.deepStrictEqual(run(mk({ part: 'cv-fe' })), [], 'bài Phần 8 hợp lệ');
  assert.ok(run(mk({ id: 'auth' })).some(m => m.includes('cv-')), 'id Phần 7–8 phải bắt đầu bằng cv-');
  assert.ok(run(mk({ cards: ['cpp-1'] })).some(m => m.includes('track cv')), 'Phần 7–8 chỉ dùng thẻ cv');
  assert.ok(run(mk({ part: 'core', cards: ['cpp-1'], sections: [{ type: 'text', md: 'T' }, { type: 'cmd', code: 'ls' }, { type: 'say', en: 'a', vi: 'b' }] })).some(m => m.includes('cv-')), 'tiền tố cv- chỉ dành cho Phần 7–8');
});

t('Dữ liệu đã build (data/ly-thuyet/index.json + 53 bài): hợp lệ 100%, phủ đủ 199 thẻ cpp và 208 thẻ cv', () => {
  const dir = path.join(__dirname, '..', 'data', 'ly-thuyet');
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const cards = JSON.parse(fs.readFileSync(path.join(dir, '..', 'cards', 'cards.json'), 'utf8')).cards;
  assert.strictEqual(index.parts.length, 8);
  assert.strictEqual(index.lessons.length, 53);
  assert.deepStrictEqual(index.lessons.filter(l => l.part === 'du-an').map(l => l.id), ['du-an-travel', 'du-an-travel-ly-thuyet', 'du-an-copypro', 'du-an-copypro-ly-thuyet', 'du-an-aipower']);
  assert.deepStrictEqual(index.lessons.filter(l => l.part === 'cv-be').map(l => l.id), ['cv-node', 'cv-express', 'cv-joi', 'cv-auth', 'cv-mongo', 'cv-file-mail', 'cv-ssr-cache-deploy', 'cv-pay-ai']);
  assert.deepStrictEqual(index.lessons.filter(l => l.part === 'cv-fe').map(l => l.id), ['cv-js', 'cv-ts', 'cv-ui-css', 'cv-react', 'cv-nextjs', 'cv-axios-rhf', 'cv-tq-zustand']);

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
  const cppIds = new Set(cards.filter(c => c.track === 'cpp').map(c => c.id));
  const covered = new Set(lessons.flatMap(l => l.cards).filter(id => cppIds.has(id)));
  assert.strictEqual(covered.size, 199, 'Phải phủ đủ 199 thẻ cpp');
  // Phần 6–8 dạy đủ toàn bộ 208 thẻ track cv (36 thẻ dự án + 172 thẻ công nghệ cvt-*)
  const cvIds = new Set(cards.filter(c => c.track === 'cv').map(c => c.id));
  assert.strictEqual(cvIds.size, 208);
  const cvCovered = new Set(lessons.filter(l => C.ltLessonTrack(l.id) === 'cv').flatMap(l => l.cards).filter(id => cvIds.has(id)));
  assert.strictEqual(cvCovered.size, 208, 'Phải phủ đủ 208 thẻ cv');

  // Kiểm không còn lệnh LaTeX thô trong text/quiz và mọi đoạn code/sơ đồ đều render sạch không crash
  const rawJson = JSON.stringify(lessons);
  assert.ok(!/\\(frac|sqrt|times|cdot|leq|geq|neq|infty|sum|prod|binom|bmod|equiv)\b/.test(rawJson), 'Vẫn còn lệnh LaTeX thô');
  const CE = require('../js/code-editor.js');
  lessons.forEach(l => {
    if (l.part === 'cv-be' || l.part === 'cv-fe') {
      assert.strictEqual(l.sections[0].type, 'table', l.id + ' phải mở đầu bằng bảng Từ điển đầu bài');
    }
    (l.sections || []).forEach((s, i) => {
      if (s.type === 'example') assert.ok(CE.highlightHtml(s.code, s.run !== false ? 'cpp' : (s.lang || 'cpp'), []).length > 0, l.id);
      if (s.type === 'compare') {
        const lg = String(s.lang || 'cpp').toLowerCase();
        assert.ok(CE.highlightHtml(s.left, lg, []).length > 0 && CE.highlightHtml(s.right, lg, []).length > 0, l.id);
      }
      if (s.type === 'sodo') assert.ok(C.ltSodoSvg(s, 't' + i).startsWith('<svg'), l.id);
    });
  });
});

console.log(pass + ' pass, ' + fail + ' fail');
if (fail) process.exit(1);
