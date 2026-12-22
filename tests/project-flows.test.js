'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

let pass = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name, '\n   ', e.message); process.exitCode = 1; }
}

const SAMPLE_STEPS = [
  { id: 's1', vi: 'Bước 1', en: 'Step 1', code: 'index.js' },
  { id: 's2', vi: 'Bước 2', en: 'Step 2', code: 'routes/index.js' },
  { id: 's3', vi: 'Bước 3', en: 'Step 3', code: 'controllers/a.js' },
  { id: 's4', vi: 'Bước 4', en: 'Step 4', code: 'models/a.js' },
  { id: 's5', vi: 'Bước 5', en: 'Step 5', code: 'views/a.pug' },
];

test('flowShuffleSteps: giữ nguyên mảng 0 hoặc 1 phần tử và không sửa mảng gốc', () => {
  assert.deepStrictEqual(C.flowShuffleSteps([]), []);
  assert.deepStrictEqual(C.flowShuffleSteps(null), []);
  const one = [{ id: 's1', en: 'Only' }];
  const outOne = C.flowShuffleSteps(one, C.rng(1));
  assert.deepStrictEqual(outOne, one);
  assert.notStrictEqual(outOne, one);

  const origIds = SAMPLE_STEPS.map(s => s.id);
  const shuffled = C.flowShuffleSteps(SAMPLE_STEPS, C.rng(42));
  assert.deepStrictEqual(SAMPLE_STEPS.map(s => s.id), origIds, 'không được mutate mảng gốc');
  assert.strictEqual(shuffled.length, SAMPLE_STEPS.length);
  assert.deepStrictEqual(shuffled.map(s => s.id).slice().sort(), origIds.slice().sort());
});

test('flowShuffleSteps: không bao giờ trả đúng thứ tự gốc khi có >= 2 bước', () => {
  const two = [{ id: 's1' }, { id: 's2' }];
  // Kể cả bộ sinh ngẫu nhiên cố định luôn trả về biên 0 hoặc 0.999999
  assert.deepStrictEqual(C.flowShuffleSteps(two, () => 0).map(x => x.id), ['s2', 's1']);
  assert.deepStrictEqual(C.flowShuffleSteps(two, () => 0.999999).map(x => x.id), ['s2', 's1']);

  for (let seed = 1; seed <= 50; seed++) {
    const out2 = C.flowShuffleSteps(two, C.rng(seed));
    assert.notDeepStrictEqual(out2.map(x => x.id), ['s1', 's2'], 'seed ' + seed + ' (2 bước)');

    const out5 = C.flowShuffleSteps(SAMPLE_STEPS, C.rng(seed));
    assert.notDeepStrictEqual(
      out5.map(x => x.id),
      SAMPLE_STEPS.map(x => x.id),
      'seed ' + seed + ' (5 bước)'
    );
  }
});

test('flowCheckOrder: chấm đúng, sai vị trí đầu, sai giữa, thiếu và thừa bước', () => {
  assert.deepStrictEqual(
    C.flowCheckOrder(SAMPLE_STEPS, ['s1', 's2', 's3', 's4', 's5']),
    { ok: true, firstWrongIndex: -1, correctCount: 5 }
  );

  assert.deepStrictEqual(
    C.flowCheckOrder(SAMPLE_STEPS, ['s2', 's1', 's3', 's4', 's5']),
    { ok: false, firstWrongIndex: 0, correctCount: 3 }
  );

  assert.deepStrictEqual(
    C.flowCheckOrder(SAMPLE_STEPS, ['s1', 's2', 's4', 's3', 's5']),
    { ok: false, firstWrongIndex: 2, correctCount: 3 }
  );

  assert.deepStrictEqual(
    C.flowCheckOrder(SAMPLE_STEPS, ['s1', 's2']),
    { ok: false, firstWrongIndex: 2, correctCount: 2 }
  );

  assert.deepStrictEqual(
    C.flowCheckOrder(SAMPLE_STEPS, ['s1', 's2', 's3', 's4', 's5', 's6']),
    { ok: false, firstWrongIndex: 5, correctCount: 5 }
  );

  assert.deepStrictEqual(
    C.flowCheckOrder([], []),
    { ok: true, firstWrongIndex: -1, correctCount: 0 }
  );
});

test('flowRecord: đúng hết quality 5 (hộp 3 lần đầu), sai quality 2 (về hộp 1)', () => {
  const firstOk = C.flowRecord(null, true, '2026-12-01');
  assert.strictEqual(firstOk.box, 3);
  assert.strictEqual(firstOk.last, 5);
  assert.strictEqual(firstOk.day, '2026-12-01');
  assert.strictEqual(firstOk.due, '2026-12-08');
  assert.strictEqual(firstOk.n, 1);
  assert.strictEqual(firstOk.lapses, 0);

  const nextOk = C.flowRecord(firstOk, true, '2026-12-08');
  assert.strictEqual(nextOk.box, 4);
  assert.strictEqual(nextOk.due, '2026-12-22');
  assert.strictEqual(nextOk.n, 2);

  const failAfter = C.flowRecord(nextOk, false, '2026-12-22');
  assert.strictEqual(failAfter.box, 1);
  assert.strictEqual(failAfter.last, 2);
  assert.strictEqual(failAfter.due, '2026-12-23');
  assert.strictEqual(failAfter.lapses, 1);

  const firstFail = C.flowRecord(undefined, false, '2026-12-01');
  assert.strictEqual(firstFail.box, 1);
  assert.strictEqual(firstFail.last, 2);
  assert.strictEqual(firstFail.due, '2026-12-02');
  assert.strictEqual(firstFail.lapses, 0);
});

test('flowReviewList & flowDueCount: sắp xếp đến hạn trước còn yếu, chấp nhận cả S và S.flows', () => {
  const projects = [
    {
      id: 'p1',
      name: 'Project 1',
      flows: [
        { id: 'f-due', title: 'Flow đến hạn', steps: SAMPLE_STEPS },
        { id: 'f-weak', title: 'Flow còn yếu', steps: SAMPLE_STEPS },
        { id: 'f-ok', title: 'Flow ổn', steps: SAMPLE_STEPS },
        { id: 'f-new', title: 'Flow chưa học', steps: SAMPLE_STEPS },
      ],
    },
  ];
  const today = '2026-12-02';
  const flows = {
    'p1/f-due': { box: 2, last: 5, day: '2026-11-28', due: '2026-12-01', n: 2, lapses: 0 },
    'p1/f-weak': { box: 1, last: 2, day: '2026-12-02', due: '2026-12-03', n: 1, lapses: 0 },
    'p1/f-ok': { box: 4, last: 5, day: '2026-11-29', due: '2026-12-13', n: 3, lapses: 0 },
  };

  const list1 = C.flowReviewList(projects, flows, today);
  const list2 = C.flowReviewList({ projects }, { flows }, today);
  assert.deepStrictEqual(list1.map(x => x.key), ['p1/f-due', 'p1/f-weak']);
  assert.deepStrictEqual(list2.map(x => x.key), ['p1/f-due', 'p1/f-weak']);
  assert.strictEqual(list1[0].reason, 'den-han');
  assert.strictEqual(list1[1].reason, 'con-yeu');
  assert.strictEqual(list1[0].projectId, 'p1');
  assert.strictEqual(list1[0].flowId, 'f-due');

  // flowDueCount bỏ qua mục đã làm hôm nay (p1/f-weak có day === today)
  assert.strictEqual(C.flowDueCount(flows, today), 1);
  assert.strictEqual(C.flowDueCount({ flows }, today), 1);
});

test('planReviewCounts & planReviewParts: tính khóa flows và hiển thị Luồng dự án n', () => {
  const k = '2026-12-02';
  const flows = {
    'travel-booking/request-mvc': { box: 2, last: 4, day: '2026-11-25', due: '2026-11-28', n: 1 },
    'copypro/ai-content-generate': { box: 1, last: 2, day: '2026-11-30', due: '2026-12-01', n: 1 },
    'copypro/plagiarism-check': { box: 1, last: 2, day: k, due: '2026-12-03', n: 1 }, // mới làm hôm nay -> không đếm
    'aipower-demand-planning/scenario-forecast-overlay': { box: 4, last: 5, day: '2026-11-29', due: '2026-12-13', n: 3 },
  };
  const ctx = {
    vocab: [],
    state: { attempts: [], concepts: {}, dsa: {}, flows },
    settings: { toeicDate: '2026-12-25', enabledTracks: C.DEFAULT_ENABLED_TRACKS },
    today: k,
  };
  const rc = C.planReviewCounts(ctx, k);
  assert.strictEqual(rc.flows, 2);
  assert.strictEqual(rc.total, 2);
  assert.deepStrictEqual(C.planReviewParts(rc), ['Luồng dự án 2']);
});

test('data/project-flows.json: hợp lệ cấu trúc, đủ 3 dự án, 5-9 bước mỗi luồng, ID duy nhất', () => {
  const filePath = path.join(__dirname, '..', 'data', 'project-flows.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(raw);

  assert.ok(typeof data._note === 'string' && data._note.length > 0, 'thiếu _note');
  assert.ok(Array.isArray(data.projects) && data.projects.length === 3, 'phải có đúng 3 dự án');

  const ids = data.projects.map(p => p.id);
  assert.deepStrictEqual(ids, ['travel-booking', 'copypro', 'aipower-demand-planning']);

  const tb = data.projects[0];
  const cp = data.projects[1];
  const ai = data.projects[2];
  assert.ok(tb.flows.length >= 7, 'Travel Booking cần ít nhất 7 luồng');
  assert.ok(cp.flows.length >= 4, 'CopyPro cần ít nhất 4 luồng');
  assert.strictEqual(ai.flows.length, 2, 'AIPOWER cần 2 luồng ở mức CV');
  assert.strictEqual(ai.source, 'cv', 'AIPOWER phải ghi source: "cv"');

  const projIds = new Set();
  data.projects.forEach(p => {
    assert.ok(!projIds.has(p.id), 'trùng project id ' + p.id);
    projIds.add(p.id);
    assert.ok(typeof p.name === 'string' && p.name.trim().length > 0);
    assert.ok(typeof p.pitch_en === 'string' && p.pitch_en.trim().length >= 80, p.id + ' thiếu pitch_en');

    const flowIds = new Set();
    p.flows.forEach(f => {
      assert.ok(!flowIds.has(f.id), 'trùng flow id ' + p.id + '/' + f.id);
      flowIds.add(f.id);
      assert.ok(typeof f.title === 'string' && f.title.trim().length > 0);
      assert.ok(typeof f.title_en === 'string' && f.title_en.trim().length > 0);
      assert.ok(typeof f.goal_vi === 'string' && f.goal_vi.trim().length > 0);
      assert.ok(typeof f.retell_en === 'string' && f.retell_en.trim().length >= 200, f.id + ' retell_en quá ngắn');
      assert.ok(Array.isArray(f.steps) && f.steps.length >= 5 && f.steps.length <= 9, f.id + ' phải có 5-9 bước');

      const stepIds = new Set();
      f.steps.forEach(s => {
        assert.ok(typeof s.id === 'string' && s.id.trim().length > 0);
        assert.ok(!stepIds.has(s.id), 'trùng step id ' + f.id + '/' + s.id);
        stepIds.add(s.id);
        assert.ok(typeof s.vi === 'string' && s.vi.trim().length > 0);
        assert.ok(typeof s.en === 'string' && s.en.trim().length > 0);
        if (p.source !== 'cv') {
          assert.ok(typeof s.code === 'string' && s.code.trim().length > 0, f.id + '/' + s.id + ' thiếu code');
        }
      });
    });
  });
});

console.log(pass + ' test project-flows đạt');
