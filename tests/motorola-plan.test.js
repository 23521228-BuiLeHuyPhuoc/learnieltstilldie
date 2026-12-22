// node tests/motorola-plan.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

const ROOT = path.join(__dirname, '..');
// Kế hoạch Motorola 14 ngày bản cũ (2/12–15/12) giữ làm dữ liệu mẫu để kiểm định dạng cũ.
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'motorola-plan-cu.json'), 'utf8'));
// Kế hoạch 15 ngày Motorola + Endava (3/12–17/12) giữ làm dữ liệu mẫu cho định dạng cvTopic/kt; kế hoạch thật giờ là PLAN3 (Endava thêm 3 ngày).
const PLAN15 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'motorola-plan-15ngay.json'), 'utf8'));
// Kế hoạch Endava 4 ngày (7/12–10/12) giữ làm dữ liệu mẫu cho định dạng theo chủ đề; kế hoạch thật giờ là PLAN3 (thêm 3 ngày 11/12–13/12).
const NEW_PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'endava-plan-4ngay.json'), 'utf8'));
const PLAN3 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'endava-plan-3ngay.json'), 'utf8'));
// Bản cũ không có focus: giữ nguyên hành vi cũ của kế hoạch ngày
const DSA_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'dsa', 'problems.json'), 'utf8'));
const FLOWS_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'project-flows.json'), 'utf8'));

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}

function localTs(y, m, d, h) {
  return new Date(y, m - 1, d, h === undefined ? 10 : h, 0, 0).getTime();
}

t('DAILY_TRACKS & normalizeEnabledTracks: có track motorola, mặc định bật, giữ vị trí rn_quiz ngay sau kotlin', () => {
  const moto = C.DAILY_TRACKS.find(x => x.key === 'motorola');
  assert.ok(moto, 'thiếu track motorola trong DAILY_TRACKS');
  assert.strictEqual(moto.label, 'Ôn phỏng vấn Endava C++ vòng 2 (17/12–21/12)');
  assert.ok(moto.slot.includes('17/12–21/12'));
  assert.deepStrictEqual(moto.roadmapIds, []);

  assert.strictEqual(C.DEFAULT_ENABLED_TRACKS.motorola, true);
  assert.strictEqual(C.normalizeEnabledTracks({}).motorola, true);
  assert.strictEqual(C.normalizeEnabledTracks({ motorola: false }).motorola, false);

  const idxKt = C.DAILY_TRACKS.findIndex(x => x.key === 'kotlin');
  const idxRn = C.DAILY_TRACKS.findIndex(x => x.key === 'rn_quiz');
  assert.ok(idxKt >= 0 && idxRn === idxKt + 1, 'không được làm lệch vị trí rn_quiz ngay sau kotlin');
});

t('motorolaDayIndex: đúng ở các mốc biên 1/12, 2/12, 15/12, 16/12 và dữ liệu thiếu/lỗi', () => {
  assert.strictEqual(C.motorolaDayIndex(PLAN, '2026-12-01'), -1);
  assert.strictEqual(C.motorolaDayIndex(PLAN, '2026-12-02'), 0);
  assert.strictEqual(C.motorolaDayIndex(PLAN, '2026-12-03'), 1);
  assert.strictEqual(C.motorolaDayIndex(PLAN, '2026-12-08'), 6);
  assert.strictEqual(C.motorolaDayIndex(PLAN, '2026-12-15'), 13);
  assert.strictEqual(C.motorolaDayIndex(PLAN, '2026-12-16'), -1);
  assert.strictEqual(C.motorolaDayIndex(null, '2026-12-02'), -1);
  assert.strictEqual(C.motorolaDayIndex({}, '2026-12-02'), -1);
  assert.strictEqual(C.motorolaDayIndex({ start: '2026-12-02', days: [] }, '2026-12-02'), -1);
  assert.strictEqual(C.motorolaDayIndex({ start: 'khong-hop-le', days: PLAN.days }, '2026-12-02'), -1);
  assert.strictEqual(C.motorolaDayIndex(PLAN, ''), -1);
});

t('motorolaDayStatus: kiểm tra đủ DSA Accepted trong ngày và luyện thẻ CV, Phỏng vấn cv hoặc Luồng dự án', () => {
  const day1 = '2026-12-02';
  const ts1 = localTs(2026, 12, 2, 10);
  const tsPrev = localTs(2026, 12, 1, 20);

  // Ngoài khoảng ngày -> rỗng
  assert.deepStrictEqual(C.motorolaDayStatus(PLAN, '2026-12-01', {}), {
    day: 0, dsaDone: [], dsaTotal: 0, practiced: false, done: false,
  });
  assert.deepStrictEqual(C.motorolaDayStatus(PLAN, '2026-12-16', {}), {
    day: 0, dsaDone: [], dsaTotal: 0, practiced: false, done: false,
  });

  // Trạng thái trống ngày 1
  assert.deepStrictEqual(C.motorolaDayStatus(PLAN, day1, {}), {
    day: 1, dsaDone: [], dsaTotal: 3, practiced: false, done: false,
  });

  // Phân biệt Accepted hôm nay với Accepted hôm qua và Wrong Answer hôm nay
  const stDsaMix = {
    dsa: {
      'two-sum': { solved: true, lastVerdict: 'Accepted', lastAt: ts1, srs: { box: 3, day: day1 } },
      'contains-duplicate': { solved: true, lastVerdict: 'Wrong Answer', lastAt: ts1, srs: { box: 2, day: '2026-12-01' } }, // giải hôm qua, hôm nay sai -> không tính
      'valid-anagram': { solved: false, lastVerdict: 'Wrong Answer', lastAt: ts1 }, // chưa Accepted -> không tính
    },
  };
  const rMix = C.motorolaDayStatus(PLAN, day1, stDsaMix);
  assert.deepStrictEqual(rMix.dsaDone, ['two-sum']);
  assert.strictEqual(rMix.dsaTotal, 3);
  assert.strictEqual(rMix.practiced, false);
  assert.strictEqual(rMix.done, false);

  // Accepted hôm nay rồi sau đó nộp lại bị WA vẫn giữ nhờ srs.day === today; và chỉ có lastVerdict+lastAt không có srs cũng nhận
  const stDsaAll = {
    dsa: {
      'two-sum': { solved: true, lastVerdict: 'Wrong Answer', lastAt: ts1, srs: { box: 3, day: day1 } },
      'contains-duplicate': { solved: true, lastVerdict: 'Accepted', lastAt: ts1 },
      'valid-anagram': { solved: true, srs: { box: 2, day: day1 } },
    },
  };
  const rDsaOnly = C.motorolaDayStatus(PLAN, day1, stDsaAll);
  assert.deepStrictEqual(rDsaOnly.dsaDone, ['two-sum', 'contains-duplicate', 'valid-anagram']);
  assert.strictEqual(rDsaOnly.practiced, false);
  assert.strictEqual(rDsaOnly.done, false, 'đủ DSA nhưng chưa luyện nói thì chưa xong');

  // Phỏng vấn track khác (rn) hoặc track cv ngày hôm qua -> practiced vẫn false
  assert.strictEqual(
    C.motorolaDayStatus(PLAN, day1, Object.assign({}, stDsaAll, {
      interviews: [
        { track: 'rn', t: ts1, finishedAt: ts1, status: 'completed' },
        { track: 'cv', t: tsPrev, finishedAt: tsPrev, status: 'completed' },
        { track: 'cv', t: ts1, abandonedAt: ts1, status: 'abandoned', answeredCount: 0, items: [] },
      ],
      flows: {
        'travel-booking/request-mvc': { box: 3, day: '2026-12-01' },
      },
    })).practiced,
    false
  );

  // Phỏng vấn track cv hôm nay -> practiced = true, done = true
  const rCv = C.motorolaDayStatus(PLAN, day1, Object.assign({}, stDsaAll, {
    interviews: [{ track: 'cv', t: ts1, finishedAt: ts1, status: 'completed' }],
  }));
  assert.strictEqual(rCv.practiced, true);
  assert.strictEqual(rCv.done, true);

  // Track net đã bỏ: buổi net cũ không còn tính là luyện
  const rNet = C.motorolaDayStatus(PLAN, day1, Object.assign({}, stDsaAll, {
    interviews: [{ track: 'net', t: ts1, status: 'completed' }],
  }));
  assert.strictEqual(rNet.practiced, false);

  // Luyện thẻ CV: có câu đã chấm hôm nay (cvDrill.days[hôm nay] > 0) -> practiced = true; hôm qua thì không
  const rDrill = C.motorolaDayStatus(PLAN, day1, Object.assign({}, stDsaAll, { cvDrill: { days: { [day1]: 2 } } }));
  assert.strictEqual(rDrill.practiced, true);
  assert.strictEqual(rDrill.done, true);
  assert.strictEqual(C.motorolaDayStatus(PLAN, day1, { cvDrill: { days: { '2026-12-01': 5 } } }).practiced, false);
  assert.strictEqual(C.motorolaDayStatus(PLAN, day1, { cvDrill: 'hong' }).practiced, false);

  // Phỏng vấn bỏ dở nhưng đã trả lời ít nhất 1 câu track cv hôm nay -> tính practiced
  assert.strictEqual(
    C.motorolaDayStatus(PLAN, day1, {
      interviews: [{ track: 'cv', t: ts1, abandonedAt: ts1, status: 'abandoned', answeredCount: 1 }],
    }).practiced,
    true
  );

  // Phiên phỏng vấn đang mở (ivActive) đã trả lời >= 1 câu track cv hôm nay -> tính practiced; chưa trả lời -> false
  assert.strictEqual(
    C.motorolaDayStatus(PLAN, day1, {
      ivActive: { track: 'cv', t: ts1, updatedAt: ts1, items: [{ cardId: 'cvt-js-closure', turns: [{ role: 'interviewer', text: 'Q' }] }] },
    }).practiced,
    false
  );
  assert.strictEqual(
    C.motorolaDayStatus(PLAN, day1, {
      ivActive: { track: 'cv', t: ts1, updatedAt: ts1, items: [{ cardId: 'cvt-js-closure', review: { score: 4 }, turns: [] }] },
    }).practiced,
    true
  );

  // Ghi S.flows[...].day hôm nay -> practiced = true, done = true
  const rFlow = C.motorolaDayStatus(PLAN, day1, Object.assign({}, stDsaAll, {
    flows: { 'travel-booking/request-mvc': { box: 3, last: 5, day: day1, due: '2026-12-09', n: 1 } },
  }));
  assert.strictEqual(rFlow.practiced, true);
  assert.strictEqual(rFlow.done, true);

  // Ghi S.flows[...].retellDay hôm nay (chấm Kể lại bằng tiếng Anh) -> practiced = true
  assert.strictEqual(
    C.motorolaDayStatus(PLAN, day1, {
      flows: { 'copypro/ai-content-generate': { retellDay: day1 } },
    }).practiced,
    true
  );

  // Ngày 13 (2026-12-14) không có danh sách DSA cố định (dsa: []) -> chỉ cần practiced trong ngày là xong
  const day13 = '2026-12-14';
  const r13a = C.motorolaDayStatus(PLAN, day13, {});
  assert.deepStrictEqual(r13a, { day: 13, dsaDone: [], dsaTotal: 0, practiced: false, done: false });
  const r13b = C.motorolaDayStatus(PLAN, day13, { flows: { 'travel-booking/auth-jwt-rbac': { day: day13 } } });
  assert.deepStrictEqual(r13b, { day: 13, dsaDone: [], dsaTotal: 0, practiced: true, done: true });
});

t('motorolaNextHref: trỏ đúng việc đầu tiên chưa xong', () => {
  const day1 = '2026-12-02';
  const ts1 = localTs(2026, 12, 2, 9);
  assert.strictEqual(C.motorolaNextHref(PLAN, day1, {}), '#/dsa/two-sum');
  assert.strictEqual(
    C.motorolaNextHref(PLAN, day1, { dsa: { 'two-sum': { solved: true, srs: { day: day1 } } } }),
    '#/dsa/contains-duplicate'
  );
  assert.strictEqual(
    C.motorolaNextHref(PLAN, day1, {
      dsa: {
        'two-sum': { solved: true, srs: { day: day1 } },
        'contains-duplicate': { solved: true, srs: { day: day1 } },
        'valid-anagram': { solved: true, srs: { day: day1 } },
      },
    }),
    '#/phong-van-cv/luyen?topic=node'
  );

  // Ngày 2: xong hết 3 bài DSA, chưa luyện -> trỏ sang luồng dự án của ngày 2
  const day2 = '2026-12-03';
  assert.strictEqual(
    C.motorolaNextHref(PLAN, day2, {
      dsa: {
        'group-anagrams': { solved: true, srs: { day: day2 } },
        'product-except-self': { solved: true, srs: { day: day2 } },
        'top-k-frequent': { solved: true, srs: { day: day2 } },
      },
    }),
    '#/luong-du-an/travel-booking/request-mvc'
  );

  // Ngày 10: xong hết 3 bài DSA, chưa luyện -> chọn link Luyện thẻ CV đầu tiên (chốt được bước)
  const day10 = '2026-12-11';
  assert.strictEqual(
    C.motorolaNextHref(PLAN, day10, {
      dsa: {
        'climb-stairs': { solved: true, srs: { day: day10 } },
        'house-robber': { solved: true, srs: { day: day10 } },
        'coin-change': { solved: true, srs: { day: day10 } },
      },
    }),
    '#/phong-van-cv/luyen?topic=pay'
  );

  // Trỏ sang link đầu tiên khi đã xong trọn bước
  assert.strictEqual(
    C.motorolaNextHref(PLAN, day1, {
      dsa: {
        'two-sum': { solved: true, srs: { day: day1 } },
        'contains-duplicate': { solved: true, srs: { day: day1 } },
        'valid-anagram': { solved: true, srs: { day: day1 } },
      },
      interviews: [{ track: 'cv', t: ts1, status: 'completed' }],
    }),
    '#/dsa/two-sum'
  );
});

t('dailyPlan: có bước Motorola khi track bật & trong 14 ngày, không có khi tắt hay ngoài khoảng, không phá bước khác', () => {
  const baseSettings = {
    ieltsDate: '2026-12-25',
    thesisDate: '2026-12-31',
    thesisTargetHours: 40,
    dailyNewWords: 10,
    enabledTracks: C.DEFAULT_ENABLED_TRACKS,
    earlyTracks: false,
  };
  const baseCtx = {
    vocab: [],
    state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() },
    grammarTopics: [],
    settings: baseSettings,
    motorolaPlan: PLAN,
  };

  // Không truyền motorolaPlan -> không có bước motorola
  const withoutPlan = C.dailyPlan('2026-12-02', Object.assign({}, baseCtx, { motorolaPlan: null }));
  assert.ok(!withoutPlan.some(s => s.id === 'motorola'));

  // Có motorolaPlan + bật track + trong 14 ngày (2/12 và 15/12) -> có đúng 1 bước nhóm job
  const onDay1 = C.dailyPlan('2026-12-02', baseCtx);
  const m1 = onDay1.find(s => s.id === 'motorola');
  assert.ok(m1, 'phải có bước motorola ở ngày 2/12');
  assert.strictEqual(m1.kind, 'motorola');
  assert.strictEqual(m1.group, 'job');
  assert.strictEqual(m1.label, 'Motorola – Ngày 1');
  assert.strictEqual(m1.minutes, 240);
  assert.strictEqual(m1.target, 4);
  assert.strictEqual(m1.progress, 0);
  assert.strictEqual(m1.done, false);
  assert.strictEqual(m1.href, '#/dsa/two-sum');
  assert.ok(m1.motorola && m1.motorola.project && m1.motorola.cv && m1.motorola.speak && m1.motorola.links.length >= 4);
  assert.ok(m1.detail.includes('0/3'), m1.detail);

  // Các bước hiện có, tổng phút và XP của bước khác giữ nguyên
  const othersWith = onDay1.filter(s => s.id !== 'motorola');
  assert.deepStrictEqual(othersWith, withoutPlan);
  const sumWithout = C.planSummary(withoutPlan);
  const sumWith = C.planSummary(onDay1);
  assert.strictEqual(sumWith.totalSteps, sumWithout.totalSteps + 1);
  assert.strictEqual(sumWith.studyMinutes, sumWithout.studyMinutes + 240);
  assert.strictEqual(sumWith.thesisSessions, sumWithout.thesisSessions);

  // Ngày 14 (15/12) vẫn có bước
  const onDay14 = C.dailyPlan('2026-12-15', baseCtx);
  const m14 = onDay14.find(s => s.id === 'motorola');
  assert.ok(m14 && m14.label === 'Motorola – Ngày 14');

  // Tắt track motorola -> không có bước
  const off = C.dailyPlan('2026-12-02', Object.assign({}, baseCtx, {
    settings: Object.assign({}, baseSettings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { motorola: false }) }),
  }));
  assert.ok(!off.some(s => s.id === 'motorola'));
  assert.deepStrictEqual(off, withoutPlan);

  // Ngoài khoảng (1/12 và 16/12) -> không có bước
  assert.ok(!C.dailyPlan('2026-12-01', baseCtx).some(s => s.id === 'motorola'));
  assert.ok(!C.dailyPlan('2026-12-16', baseCtx).some(s => s.id === 'motorola'));

  // Bước tự xong theo motorolaDayStatus
  const doneState = {
    attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan(),
    dsa: {
      'two-sum': { solved: true, srs: { day: '2026-12-02' } },
      'contains-duplicate': { solved: true, srs: { day: '2026-12-02' } },
      'valid-anagram': { solved: true, srs: { day: '2026-12-02' } },
    },
    interviews: [{ track: 'cv', t: localTs(2026, 12, 2, 14), status: 'completed' }],
  };
  const planDone = C.dailyPlan('2026-12-02', Object.assign({}, baseCtx, { state: doneState }));
  const mDone = planDone.find(s => s.id === 'motorola');
  assert.strictEqual(mDone.done, true);
  assert.strictEqual(mDone.progress, 4);
  assert.strictEqual(mDone.target, 4);
  assert.strictEqual(C.canWorkAhead(mDone), false, 'bước Motorola không bật làm trước ngày mai');
});

t('syncMotorolaStep, upgradeDayPlan và rerollQuest xử lý đúng bước Motorola', () => {
  const k = '2026-12-02';
  const baseSettings = {
    ieltsDate: '2026-12-25',
    thesisDate: '2026-12-31',
    thesisTargetHours: 40,
    dailyNewWords: 10,
    enabledTracks: C.DEFAULT_ENABLED_TRACKS,
    earlyTracks: false,
  };
  const ctx0 = { vocab: [], state: { attempts: [], thesis: [], dsa: {}, interviews: [], flows: {} }, settings: baseSettings, motorolaPlan: PLAN };
  let day = { planV: C.PLAN_V, quests: C.dailyPlan(k, ctx0), rerolled: false, full: false, xp: 0 };

  // Không đổi việc được bước Motorola
  const rr = C.rerollQuest(day, 'motorola', ctx0);
  assert.strictEqual(rr, day);

  // Chưa đổi state -> syncMotorolaStep báo changed = false
  assert.strictEqual(C.syncMotorolaStep(day, PLAN, k, ctx0.state).changed, false);

  // Giải 1 bài DSA -> cập nhật progress 1/4, đổi href sang bài 2, chưa xong
  const st1 = { dsa: { 'two-sum': { solved: true, srs: { day: k } } }, interviews: [], flows: {} };
  const s1 = C.syncMotorolaStep(day, PLAN, k, st1);
  assert.strictEqual(s1.changed, true);
  assert.strictEqual(s1.completedStep, null);
  const mq1 = s1.day.quests.find(q => q.id === 'motorola');
  assert.strictEqual(mq1.progress, 1);
  assert.strictEqual(mq1.done, false);
  assert.strictEqual(mq1.href, '#/dsa/contains-duplicate');
  day = s1.day;

  // Hoàn thành đủ 3 DSA + 1 luồng dự án -> done = true, completedStep chỉ trả đúng 1 lần
  const stDone = {
    dsa: {
      'two-sum': { solved: true, srs: { day: k } },
      'contains-duplicate': { solved: true, srs: { day: k } },
      'valid-anagram': { solved: true, srs: { day: k } },
    },
    interviews: [],
    flows: { 'travel-booking/request-mvc': { day: k, box: 3 } },
  };
  const s2 = C.syncMotorolaStep(day, PLAN, k, stDone);
  assert.strictEqual(s2.changed, true);
  assert.ok(s2.completedStep && s2.completedStep.id === 'motorola');
  assert.strictEqual(s2.day.quests.find(q => q.id === 'motorola').done, true);
  assert.strictEqual(s2.day.quests.find(q => q.id === 'motorola').rewarded, true);

  // Chạy lại sync lần nữa -> không báo changed và không thưởng lặp XP
  const s3 = C.syncMotorolaStep(s2.day, PLAN, k, stDone);
  assert.strictEqual(s3.changed, false);
  assert.strictEqual(s3.completedStep, null);

  // Tắt track motorola trong Cài đặt -> upgradeDayPlan bỏ hẳn bước motorola (dù đã có tiến độ)
  const freshOff = C.dailyPlan(k, Object.assign({}, ctx0, {
    state: stDone,
    settings: Object.assign({}, baseSettings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { motorola: false }) }),
  }));
  const upOff = C.upgradeDayPlan(s2.day, freshOff);
  assert.ok(!upOff.quests.some(q => q.id === 'motorola'));
});

t('dữ liệu mẫu kế hoạch Motorola cũ hợp lệ, khớp id trong problems.json và project-flows.json', () => {
  assert.strictEqual(PLAN.start, '2026-12-02');
  assert.ok(Array.isArray(PLAN.days) && PLAN.days.length === 14, 'cần đúng 14 ngày');

  const dsaIds = new Set((DSA_DATA.problems || []).map(p => p.id));
  const flowKeys = new Set();
  (FLOWS_DATA.projects || []).forEach(p => {
    (p.flows || []).forEach(f => flowKeys.add(p.id + '/' + f.id));
  });

  PLAN.days.forEach((d, idx) => {
    assert.strictEqual(d.day, idx + 1, 'thứ tự day sai ở chỉ số ' + idx);
    assert.ok(Array.isArray(d.dsa), 'ngày ' + d.day + ' thiếu mảng dsa');
    assert.strictEqual(new Set(d.dsa).size, d.dsa.length, 'ngày ' + d.day + ' có id DSA trùng');
    d.dsa.forEach(id => {
      assert.ok(dsaIds.has(id), 'ngày ' + d.day + ' có id DSA không tồn tại: ' + id);
    });
    assert.ok(typeof d.project === 'string' && d.project.trim().length > 0, 'ngày ' + d.day + ' thiếu project');
    assert.ok(typeof d.cv === 'string' && d.cv.trim().length > 0, 'ngày ' + d.day + ' thiếu cv');
    assert.ok(typeof d.speak === 'string' && d.speak.trim().length > 0, 'ngày ' + d.day + ' thiếu speak');
    assert.ok(Array.isArray(d.links) && d.links.length > 0, 'ngày ' + d.day + ' thiếu links');

    let hasPracticeLink = false;
    d.links.forEach(l => {
      assert.ok(l && typeof l.label === 'string' && l.label.trim().length > 0, 'ngày ' + d.day + ' link thiếu label');
      assert.ok(typeof l.href === 'string' && l.href.startsWith('#/'), 'ngày ' + d.day + ' link không bắt đầu bằng #/: ' + l.href);
      const dsaMatch = l.href.match(/^#\/dsa\/([^/?#]+)/);
      if (dsaMatch) {
        assert.ok(dsaIds.has(decodeURIComponent(dsaMatch[1])), 'ngày ' + d.day + ' link DSA không tồn tại: ' + l.href);
      }
      const flowMatch = l.href.match(/^#\/luong-du-an\/([^/?#]+)\/([^/?#]+)/);
      if (flowMatch) {
        const fk = decodeURIComponent(flowMatch[1]) + '/' + decodeURIComponent(flowMatch[2]);
        assert.ok(flowKeys.has(fk), 'ngày ' + d.day + ' link luồng dự án không tồn tại: ' + l.href);
      }
      const drillMatch = l.href.match(/^#\/phong-van-cv\/luyen\?topic=([a-z]+)$/);
      if (drillMatch) {
        assert.ok(drillMatch[1] === C.CV_DRILL_ALL || C.CV_TOPICS_ALL.some(tp => tp.id === drillMatch[1]), 'ngày ' + d.day + ' link Luyện thẻ CV sai chủ đề: ' + l.href);
      }
      assert.ok(!/track=net/.test(l.href), 'ngày ' + d.day + ' còn link Mạng máy tính');
      if (l.href.startsWith('#/luong-du-an') || drillMatch || /^#\/phong-van\?.*track=cv(?:&|$)/.test(l.href)) {
        hasPracticeLink = true;
      }
    });
    assert.ok(hasPracticeLink, 'ngày ' + d.day + ' cần ít nhất 1 link luồng dự án, luyện thẻ CV hoặc phỏng vấn cv');
  });
});


// ---------- Kế hoạch phỏng vấn 15 ngày (3/12–17/12) và giai đoạn tập trung ----------
t('kế hoạch mẫu 15 ngày từ 3/12, chủ đề và bài DSA đều tồn tại, có phỏng vấn thử', () => {
  assert.strictEqual(PLAN15.start, '2026-12-03');
  assert.strictEqual(PLAN15.days.length, 15);
  assert.deepStrictEqual([PLAN15.focus.start, PLAN15.focus.end], ['2026-12-03', '2026-12-17']);
  const dsaIds = new Set((DSA_DATA.problems || []).map(p => p.id));
  // Chủ đề trong danh sách đầy đủ (kể cả chủ đề CV đang ẩn tạm: kế hoạch gốc giữ nguyên, khi chạy tự đổi sang trộn dự án)
  const okTopic = id => id === C.CV_DRILL_ALL || id === C.CV_DRILL_CPP || C.CV_TOPICS_ALL.some(tp => tp.id === id);
  let mocks = 0;
  PLAN15.days.forEach((d, i) => {
    assert.strictEqual(d.day, i + 1);
    assert.ok(okTopic(d.cvTopic) && C.cvDrillTrack(d.cvTopic) === 'cv', 'ngày ' + d.day + ' chủ đề CV sai: ' + d.cvTopic);
    assert.ok(d.kt.length >= 1 && d.kt.every(x => okTopic(x) && C.cvDrillTrack(x) === 'cpp'), 'ngày ' + d.day + ' chủ đề kiến thức sai');
    assert.ok(d.cvN > 0 && d.ktN > 0);
    d.dsa.forEach(id => assert.ok(dsaIds.has(id), 'ngày ' + d.day + ' DSA không tồn tại: ' + id));
    d.links.forEach(l => {
      const m = l.href.match(/^#\/phong-van-cv\/(?:luyen|doc)\?topic=([a-z-]+)$/);
      if (m) assert.ok(okTopic(m[1]), 'ngày ' + d.day + ' link sai chủ đề: ' + l.href);
    });
    if (d.mock) mocks++;
  });
  assert.ok(mocks >= 3, 'cần ít nhất 3 buổi phỏng vấn thử');
  // Khi chạy: chủ đề CV và link Luyện/Đọc của mọi ngày chỉ trỏ tới chủ đề đang hiện (ẩn tạm thì về 'all')
  const shown = id => id === C.CV_DRILL_ALL || id === C.CV_DRILL_CPP || !!C.cvTopicById(id);
  PLAN15.days.forEach(d => {
    assert.ok(shown(C.motorolaCvTopic(d)), 'ngày ' + d.day + ' chủ đề CV đang ẩn: ' + C.motorolaCvTopic(d));
    C.motorolaPlanLinks(d.links).forEach(l => {
      const m = l.href.match(/^#\/phong-van-cv\/(?:luyen|doc)\?topic=([a-z-]+)$/);
      if (m) assert.ok(shown(m[1]), 'ngày ' + d.day + ' còn link tới chủ đề ẩn: ' + l.href);
    });
  });
  // Ngày 5 (chủ đề gốc js, đang ẩn): chưa luyện CV thì việc đầu là luyện trộn dự án
  assert.strictEqual(C.motorolaNextHref(PLAN15, '2026-12-07', { concepts: {}, dsa: {} }), C.CV_ONLY_PROJECTS ? '#/phong-van-cv/luyen?topic=all' : '#/phong-van-cv/luyen?topic=js');
});

t('trạng thái ngày kiểu mới: đếm câu CV và kiến thức đã chấm trong ngày, DSA, phỏng vấn thử', () => {
  const k = '2026-12-07';   // ngày 5: js + cpp-oop/jd-linux, 2 DSA, có phỏng vấn thử
  const d5 = PLAN15.days[4];
  assert.strictEqual(d5.mock, true);
  const concepts = {};
  for (let i = 0; i < 5; i++) concepts['cvt-js-q' + i] = { n: 1, day: k, asked: k };
  for (let i = 0; i < 4; i++) concepts['cpp-oop-q' + i] = { n: 2, day: k, asked: k };
  concepts['jd-linux-q0'] = { n: 1, day: '2026-12-06', asked: '2026-12-06' };   // hôm qua: không tính
  const st = C.motorolaDayStatus(PLAN15, k, { concepts, dsa: {} });
  assert.deepStrictEqual([st.cvCount, st.cvN, st.ktCount, st.ktN, st.mock, st.mockDone, st.done], [5, 5, 4, 10, true, false, false]);
  assert.strictEqual(C.motorolaProgressText(st), 'CV 5/5 câu · Kiến thức 4/10 câu · DSA 0/2 bài · Phỏng vấn thử: chưa làm');
  // CV đủ -> việc tiếp là luyện kiến thức chủ đề đầu (4 < 5 câu nửa đầu)
  assert.strictEqual(C.motorolaNextHref(PLAN15, k, { concepts, dsa: {} }), '#/phong-van-cv/luyen?topic=cpp-oop');
  for (let i = 4; i < 7; i++) concepts['cpp-oop-q' + i] = { n: 1, day: k, asked: k };
  assert.strictEqual(C.motorolaNextHref(PLAN15, k, { concepts, dsa: {} }), '#/phong-van-cv/luyen?topic=jd-linux');
  for (let i = 0; i < 3; i++) concepts['jd-linux-q' + i] = { n: 1, day: k, asked: k };
  const dsa = { [d5.dsa[0]]: { solved: true, srs: { day: k } } };
  assert.strictEqual(C.motorolaNextHref(PLAN15, k, { concepts, dsa }), '#/dsa/' + d5.dsa[1]);
  dsa[d5.dsa[1]] = { solved: true, srs: { day: k } };
  assert.strictEqual(C.motorolaNextHref(PLAN15, k, { concepts, dsa }), '#/phong-van-cv/thu');
  const step0 = C.dailyPlan(k, { vocab: [], state: { concepts, dsa }, settings: {}, motorolaPlan: PLAN15 })[0];
  assert.strictEqual(step0.id, 'motorola');
  assert.strictEqual(step0.label, 'Phỏng vấn – Ngày 5/15');
  assert.deepStrictEqual([step0.progress, step0.target, step0.done], [4, 5, false]);
  // Phỏng vấn thử xong (có câu trả lời, đánh dấu mock) -> xong ngày
  const iv = { mock: true, day: k, status: 'completed', items: [{ review: { score: 3 }, turns: [{ role: 'candidate', text: 'hi' }] }] };
  const stDone = C.motorolaDayStatus(PLAN15, k, { concepts, dsa, interviews: [iv] });
  assert.strictEqual(stDone.done, true);
  // Buổi phỏng vấn thử Endava (#/phong-van-cv/thu) đã xong trong ngày, có câu đã trả lời -> xong ngày
  const viaMock = C.motorolaDayStatus(PLAN15, k, { concepts, dsa, cvMocks: [{ id: 'mock-1', day: k, answered: 3, phase: 'done' }] });
  assert.deepStrictEqual([viaMock.mockDone, viaMock.done], [true, true]);
  // Buổi hôm khác hoặc không trả lời câu nào thì chưa tính
  const other = C.motorolaDayStatus(PLAN15, k, { concepts, dsa, cvMocks: [{ id: 'mock-0', day: '2026-12-06', answered: 5 }, { id: 'mock-2', day: k, answered: 0 }] });
  assert.deepStrictEqual([other.mockDone, other.done], [false, false]);
});

t('giai đoạn tập trung: bước phỏng vấn đứng đầu, tạm ngưng từ mới/ngữ pháp/Kotlin/Phòng phỏng vấn/DSA lẻ, vẫn học IELTS, khóa luận tối đa 2 phiên', () => {
  const settings = { ieltsDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, thesisMaxSessions: 4, dailyNewWords: 20, vocabMinutes: 60, enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ctx = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() }, grammarTopics: [{ id: 'g1', title: 'x', group: 'y' }], settings, motorolaPlan: PLAN15 };
  assert.strictEqual(C.planFocus(PLAN15, '2026-12-02'), null);
  assert.ok(C.planFocus(PLAN15, '2026-12-03') && C.planFocus(PLAN15, '2026-12-17'));
  assert.strictEqual(C.planFocus(PLAN15, '2026-12-18'), null);
  const d1 = C.dailyPlan('2026-12-04', ctx);
  const ids = d1.map(s => s.id);
  assert.strictEqual(ids[0], 'motorola', 'bước phỏng vấn phải đứng đầu: ' + ids.join(','));
  ['new', 'grammar', 'kotlin', 'job-iv', 'job-dsa'].forEach(x => assert.ok(!ids.includes(x), 'không được có bước ' + x));
  assert.ok(ids.includes('thesis'));
  assert.ok(d1.find(s => s.id === 'thesis').target <= 2);
  assert.deepStrictEqual(d1.filter(s => s.kind.startsWith('ielts')).map(s => s.kind), ['ielts', 'ielts_doc', 'ielts_sent', 'ielts_w', 'ielts_s', 'ielts_nghe']);
  const d2 = C.dailyPlan('2026-12-05', ctx);
  assert.ok(d2.some(s => s.kind === 'ielts_s'));
  // Tắt track phỏng vấn theo kế hoạch -> không tập trung, kế hoạch như cũ
  const off = C.dailyPlan('2026-12-04', Object.assign({}, ctx, { settings: Object.assign({}, settings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { motorola: false }) }) }));
  assert.ok(off.some(s => s.id === 'grammar') && off.some(s => s.id === 'kotlin') && !off.some(s => s.id === 'motorola'));
  // Sau 17/12: hết tập trung, có lại Kotlin; từ planV 10 (22/12) ngữ pháp học cả trong hai tuần khởi động IELTS
  const after = C.dailyPlan('2026-12-18', ctx);
  assert.ok(after.some(s => s.id === 'kotlin') && !after.some(s => s.id === 'motorola'));
  assert.ok(after.some(s => s.id === 'grammar') && after.some(s => s.id === 'ielts_diag'));
});

t('giai đoạn tập trung: bước Ôn tập không tính Kotlin và React Native', () => {
  const rnQuiz = {};
  const ctx = { state: { concepts: {}, dsa: {}, kotlinLab: {}, rnQuiz }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS }, motorolaPlan: PLAN15 };
  const a = C.planReviewCounts(ctx, '2026-12-04');
  const b = C.planReviewCounts(Object.assign({}, ctx, { motorolaPlan: null }), '2026-12-04');
  assert.strictEqual(a.kotlin, 0);
  assert.strictEqual(a.rn, 0);
  assert.strictEqual(a.interview, b.interview);
});

// ---------- Kế hoạch Endava C++ 4 ngày (7/12–10/12, dữ liệu mẫu): ngày theo chủ đề, tắt khóa luận, từ vựng chỉ từ IT ----------
const CARDS_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cards', 'cards.json'), 'utf8'));
const LT_INDEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'ly-thuyet', 'index.json'), 'utf8'));
const ALGO_EX = {};
fs.readdirSync(path.join(ROOT, 'data', 'cpp-algo', 'lessons')).filter(f => f.endsWith('.json')).forEach(f => {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cpp-algo', 'lessons', f), 'utf8'));
  (Array.isArray(j.lessons) ? j.lessons : []).forEach(l => (l.exercises || []).forEach(e => { ALGO_EX[e.id] = { lesson: l.id, title: e.title, extra: !!e.extra }; }));
});

t('kế hoạch Endava mẫu 4 ngày 7/12–10/12: đủ mọi thẻ C++ & JD (có HR) và 2 dự án, đủ 33 bài Lý thuyết C++, bài Thuật toán có thật', () => {
  assert.strictEqual(NEW_PLAN.start, '2026-12-07');
  assert.strictEqual(NEW_PLAN.days.length, 4);
  const f = NEW_PLAN.focus;
  assert.deepStrictEqual([f.start, f.end, f.thesisOff, f.vocabTech], ['2026-12-06', '2026-12-10', true, true]);   // tập trung từ tối 6/12, ngày 1 là 7/12
  assert.ok(!f.pause.includes('new'), 'không tạm ngưng bước từ mới: bước này thành học từ IT');
  ['grammar', 'kotlin', 'job-iv', 'job-dsa', 'project'].forEach(x => assert.ok(f.pause.includes(x), 'thiếu tạm ngưng ' + x));
  ['kotlin', 'rn'].forEach(x => assert.ok(f.onTapSkip.includes(x)));
  const cards = CARDS_DATA.cards || CARDS_DATA;
  const seenTopic = new Set(), seenLt = new Set(), seenAlgo = new Set();
  NEW_PLAN.days.forEach((d, i) => {
    assert.strictEqual(d.day, i + 1);
    assert.strictEqual(d.date, ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'][i]);
    assert.ok(C.ivPlanIsTopics(d) && d.title);
    d.cards.forEach(x => {
      const tp = C.CV_TOPICS_ALL.find(t => t.id === x.topic);
      assert.ok(tp, 'ngày ' + d.day + ' chủ đề không có: ' + x.topic);
      assert.ok(!seenTopic.has(x.topic), 'chủ đề lặp: ' + x.topic);
      seenTopic.add(x.topic);
      assert.strictEqual(x.n, cards.filter(c => c.id.startsWith(tp.prefix)).length, 'số thẻ chủ đề ' + x.topic + ' lệch cards.json');
    });
    d.lt.forEach(id => {
      assert.ok(LT_INDEX.lessons.some(l => l.id === id), 'bài Lý thuyết không có: ' + id);
      assert.ok(!seenLt.has(id), 'bài Lý thuyết lặp: ' + id);
      seenLt.add(id);
    });
    assert.strictEqual(d.algo.length, 4, 'mỗi ngày 4 bài Thuật toán');
    d.algo.forEach(a => {
      const ex = ALGO_EX[a.id];
      assert.ok(ex, 'bài Thuật toán không có: ' + a.id);
      assert.deepStrictEqual([ex.lesson, ex.title, ex.extra], [a.lesson, a.title, false], 'bài ' + a.id + ' sai bài học/tiêu đề');
      assert.ok(!seenAlgo.has(a.id));
      seenAlgo.add(a.id);
    });
  });
  // Mọi chủ đề C++ & JD Endava (kể cả jd-hr) và 2 dự án CopyPro, Travel Booking
  C.CV_TOPICS_ALL.filter(t => t.track === 'cpp').forEach(t => assert.ok(seenTopic.has(t.id), 'thiếu chủ đề ' + t.id));
  ['copypro', 'travel'].forEach(x => assert.ok(seenTopic.has(x), 'thiếu dự án ' + x));
  // Kế hoạch Endava chỉ gồm bài Lý thuyết C++ (Phần 1–5); các bài track CV (Phần 6–8) không thuộc kế hoạch này.
  const cppLessons = LT_INDEX.lessons.filter(l => C.ltLessonTrack(l.id) === 'cpp');
  assert.strictEqual(cppLessons.length, 33);
  assert.strictEqual(seenLt.size, cppLessons.length, 'phải đủ mọi bài Lý thuyết C++');
  assert.deepStrictEqual(NEW_PLAN.days.map(d => d.mock), [false, true, false, true]);
});

t('kế hoạch Endava: đếm câu cả hôm trước, Lý thuyết xong khi làm quiz, Thuật toán đã đạt, việc kế tiếp theo thứ tự', () => {
  const k = '2026-12-07';
  const d1 = NEW_PLAN.days[0];
  const concepts = { 'cpp-core-a': { n: 2, day: '2026-12-05' }, 'cpp-core-b': { n: 1, day: k }, 'cpp-core-c': { n: 0, asked: k }, 'cv-cp-a': { n: 1, day: '2026-12-01' } };
  const state = { concepts, lyThuyet: { lessons: { 'bo-nho': { opened: '2026-12-05' } } }, cppAlgoLab: { exercises: {} } };
  let st = C.motorolaDayStatus(NEW_PLAN, k, state);
  assert.strictEqual(st.topics, true);
  assert.strictEqual(st.cardsN, d1.cards.reduce((s, x) => s + x.n, 0));
  assert.strictEqual(st.cardsCount, 3);   // 2 câu cpp-core (kể cả hôm trước) + 1 câu CopyPro; câu chưa chấm (n 0) không tính
  assert.deepStrictEqual([st.ltDone, st.lt.length, st.algoDone, st.algo.length, st.mock, st.done], [0, 8, 0, 4, false, false]);
  assert.strictEqual(C.motorolaProgressText(st), 'Câu phỏng vấn 3/' + st.cardsN + ' · Lý thuyết 0/8 bài · Thuật toán 0/4 bài');
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, state), '#/phong-van-cv/ly-thuyet/bo-nho');
  // Đọc xong mà chưa làm quiz thì chưa xong; làm quiz rồi thì sang bài kế
  state.lyThuyet.lessons['bo-nho'] = { opened: '2026-12-05', read: k };
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, state), '#/phong-van-cv/ly-thuyet/bo-nho');
  d1.lt.forEach(id => { state.lyThuyet.lessons[id] = { read: k, quiz: { correct: 4, total: 5, wrong: [1], day: k } }; });
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, state), '#/phong-van-cv/luyen?topic=cpp-core');
  const prefix = id => C.CV_TOPICS_ALL.find(t => t.id === id).prefix;
  d1.cards.forEach(x => { for (let i = 0; i < x.n; i++) concepts[prefix(x.topic) + 'q' + i] = { n: 1, day: k }; });
  st = C.motorolaDayStatus(NEW_PLAN, k, state);
  assert.strictEqual(st.cardsCount, st.cardsN, 'đếm không vượt số thẻ của chủ đề');
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, state), '#/thuat-toan/bai/c06-l01?ex=c06-l01-e15');
  const step = C.dailyPlan(k, { vocab: [], state, settings: {}, motorolaPlan: NEW_PLAN })[0];
  assert.deepStrictEqual([step.id, step.label, step.unit, step.target, step.progress, step.done], ['motorola', 'Endava C++ – Ngày 1/4', 'phần', 19, 15, false]);
  assert.strictEqual(step.motorola.topics, true);
  assert.strictEqual(step.motorola.title, d1.title);
  d1.algo.forEach(a => { state.cppAlgoLab.exercises[a.id] = { status: 'done', solvedAt: localTs(2026, 12, 7) }; });
  st = C.motorolaDayStatus(NEW_PLAN, k, state);
  assert.strictEqual(st.done, true, 'ngày 1 không có phỏng vấn thử: đủ câu, Lý thuyết, Thuật toán là xong');
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, state), '#/on-tap/tiep-theo');
  // syncMotorolaStep: xong lần đầu thì có completedStep (cộng XP), lần sau không cộng lại
  const day = { quests: [Object.assign({}, step)], full: false };
  const r1 = C.syncMotorolaStep(day, NEW_PLAN, k, state);
  assert.ok(r1.changed && r1.completedStep && r1.day.quests[0].done && r1.day.quests[0].rewarded);
  const r2 = C.syncMotorolaStep(r1.day, NEW_PLAN, k, state);
  assert.ok(!r2.changed && !r2.completedStep);
});

t('kế hoạch Endava: việc ngày trước chưa xong dồn sang ngày sau, làm xong hôm nay vẫn hiện để tiến độ không tụt', () => {
  const k2 = '2026-12-08';
  const d1 = NEW_PLAN.days[0], d2 = NEW_PLAN.days[1];
  // Chưa làm gì: ngày 2 gồm cả việc ngày 1 (đánh dấu carry), phần ngày 1 đứng trước
  let st = C.motorolaDayStatus(NEW_PLAN, k2, {});
  assert.strictEqual(st.cards.length, d1.cards.length + d2.cards.length);
  assert.strictEqual(st.lt.length, d1.lt.length + d2.lt.length);
  assert.strictEqual(st.algo.length, 8);
  assert.ok(st.cards[0].carry && st.cards[0].topic === d1.cards[0].topic && !st.cards[st.cards.length - 1].carry);
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k2, {}), '#/phong-van-cv/ly-thuyet/' + d1.lt[0]);
  const step = C.dailyPlan(k2, { vocab: [], state: {}, settings: {}, motorolaPlan: NEW_PLAN })[0];
  assert.strictEqual(step.target, st.cards.length + st.lt.length + st.algo.length + 1);
  // Ngày 1 đã xong hết từ hôm 7/12: ngày 2 chỉ còn việc của ngày 2
  const prefix = id => C.CV_TOPICS_ALL.find(t => t.id === id).prefix;
  const doneDay1 = day => {
    const s = { concepts: {}, lyThuyet: { lessons: {} }, cppAlgoLab: { exercises: {} } };
    d1.cards.forEach(x => { for (let i = 0; i < x.n; i++) s.concepts[prefix(x.topic) + 'q' + i] = { n: 1, day }; });
    d1.lt.forEach(id => { s.lyThuyet.lessons[id] = { quiz: { correct: 5, total: 5, wrong: [], day } }; });
    d1.algo.forEach(a => { s.cppAlgoLab.exercises[a.id] = { status: 'done', solvedAt: localTs(2026, 12, Number(day.slice(8, 10))) }; });
    return s;
  };
  st = C.motorolaDayStatus(NEW_PLAN, k2, doneDay1('2026-12-07'));
  assert.deepStrictEqual([st.cards.length, st.lt.length, st.algo.length], [d2.cards.length, d2.lt.length, 4]);
  assert.ok(st.cards.every(x => !x.carry));
  // Việc ngày 1 làm bù trong hôm nay: vẫn hiện (đã xong) để tổng phần việc giữ nguyên
  st = C.motorolaDayStatus(NEW_PLAN, k2, doneDay1(k2));
  assert.deepStrictEqual([st.cards.length, st.lt.length, st.algo.length], [d1.cards.length + d2.cards.length, d1.lt.length + d2.lt.length, 8]);
  assert.ok(st.cards.filter(x => x.carry).every(x => x.count === x.n));
  assert.strictEqual(st.ltDone, d1.lt.length);
  // Ngày 2 có phỏng vấn thử: thiếu buổi thử thì chưa xong
  assert.strictEqual(st.mock, true);
  assert.strictEqual(st.mockDone, false);
});

t('đợt tập trung: pause new-it chỉ dừng từ IT mới, từ IELTS vẫn học; pause new dừng hết (19/12)', () => {
  const k = '2026-12-07';
  const vocab = [];
  const w = (id, o) => vocab.push(Object.assign({ id, word: id, meaning: 'x', status: 'new', box: 0, due: '' }, o));
  for (let i = 0; i < 8; i++) w('it' + i, { kind: 'tech', album: 'Phỏng vấn IT · C++ & OOP' });
  for (let i = 0; i < 3; i++) w('it-on' + i, { kind: 'tech', album: 'Phỏng vấn IT · Linux', status: 'learning', box: 1, due: '2026-12-06' });
  for (let i = 0; i < 5; i++) w('general-on' + i, { album: 'Học thuật', status: 'learning', box: 2, due: '2026-12-06' });
  for (let i = 0; i < 30; i++) w('general-moi' + i, { album: 'Học thuật' });
  const withPause = extra => Object.assign({}, NEW_PLAN, { focus: Object.assign({}, NEW_PLAN.focus, { pause: NEW_PLAN.focus.pause.concat(extra) }) });
  const settings = { ieltsDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, thesisMaxSessions: 4, dailyNewWords: 20, vocabMinutes: 60, enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ctx = plan => ({ vocab, state: { thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() }, grammarTopics: [{ id: 'g1', title: 'x', group: 'y' }], settings, motorolaPlan: plan });
  // new-it: không có bước từ IT mới, có bước học từ IELTS theo lộ trình 4 tầng ở khu IELTS
  const p1 = C.dailyPlan(k, ctx(withPause(['new-it'])));
  const news = p1.filter(s => s.kind === 'vocab_new');
  assert.strictEqual(news.length, 1, p1.map(s => s.id).join(','));
  assert.deepStrictEqual([news[0].id, news[0].group, news[0].href], ['new', 'ielts', '#/tu-vung/hoc-moi?album=' + encodeURIComponent(C.VOCAB_PATH_KEY)]);
  assert.ok(!/IT/.test(news[0].label), news[0].label);
  assert.ok(p1.some(s => s.id === 'review-it'), 'vẫn ôn từ IT đến hạn');
  // new: không có bước học từ mới nào, bước ôn ghi lý do
  const p2 = C.dailyPlan(k, ctx(withPause(['new'])));
  assert.ok(!p2.some(s => s.kind === 'vocab_new'));
  assert.ok(/tạm ngưng học từ mới tới 10\/12/.test(p2.find(s => s.id === 'review').detail));
  // Không dừng gì: chỉ một bước học từ mới (từ IT), không trùng id/kind với bước từ IELTS
  const p3 = C.dailyPlan(k, ctx(NEW_PLAN));
  assert.deepStrictEqual(p3.filter(s => s.kind === 'vocab_new').map(s => s.label), ['Học 2 từ IT mới']);   // 8 từ IT / 4 ngày
  // Tối 6/12 (trước ngày 1) vẫn chỉ ôn, kể cả khi chỉ dừng new-it
  assert.ok(!C.dailyPlan('2026-12-06', ctx(withPause(['new-it']))).some(s => s.kind === 'vocab_new'));
  // Kế hoạch đã lưu bản cũ (planV 6) tự tính lại khi mở web
  assert.ok(C.PLAN_V >= 7);
});

t('kế hoạch Endava: tắt khóa luận, ngữ pháp, Kotlin; học từ mới chỉ lấy từ IT, ôn từ IT tách riêng khỏi ôn từ phổ thông; 11/12 về kế hoạch thường', () => {
  const k = '2026-12-07';
  const vocab = [];
  const w = (id, o) => vocab.push(Object.assign({ id, word: id, meaning: 'x', status: 'new', box: 0, due: '' }, o));
  for (let i = 0; i < 8; i++) w('it' + i, { kind: 'tech', album: 'Phỏng vấn IT · C++ & OOP' });
  for (let i = 0; i < 4; i++) w('dsa' + i, { kind: 'tech', album: 'Phỏng vấn IT · DSA: cấu trúc dữ liệu' });
  w('dsa-chon', { kind: 'tech', album: 'Phỏng vấn IT · DSA: giải thuật & độ phức tạp', wantLearn: true });
  w('it-bo', { kind: 'tech', album: 'Phỏng vấn IT · Linux', notNeeded: true });
  for (let i = 0; i < 3; i++) w('it-on' + i, { kind: 'tech', album: 'Phỏng vấn IT · Linux', status: 'learning', box: 1, due: '2026-12-06' });
  for (let i = 0; i < 5; i++) w('general-on' + i, { album: 'Học thuật', status: 'learning', box: 2, due: '2026-12-06' });
  for (let i = 0; i < 3; i++) w('general-moi' + i, { album: 'Học thuật' });
  const fc = C.planFocus(NEW_PLAN, k);
  assert.strictEqual(C.focusTechPending(vocab, fc).length, 9, '8 từ IT + 1 từ DSA đã chọn học riêng; bỏ DSA chưa chọn và từ Không cần học');
  const settings = { ieltsDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, thesisMaxSessions: 4, dailyNewWords: 20, vocabMinutes: 60, enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ctx = { vocab, state: { thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() }, grammarTopics: [{ id: 'g1', title: 'x', group: 'y' }], settings, motorolaPlan: NEW_PLAN };
  const plan = C.dailyPlan(k, ctx);
  const ids = plan.map(s => s.id);
  assert.strictEqual(ids[0], 'motorola');
  ['grammar', 'thesis', 'kotlin', 'job-iv', 'job-dsa', 'job'].forEach(x => assert.ok(!ids.includes(x), 'không được có bước ' + x + ': ' + ids.join(',')));
  // 19/12: từ phổ thông không bị gác tới hết đợt; từ IT có bước riêng ở khu Sự nghiệp, đếm bằng kind vocab_it
  const rv = plan.find(s => s.id === 'review');
  assert.deepStrictEqual([rv.label, rv.target, rv.href, rv.group, rv.kind], ['Ôn 5 từ đến hạn', 5, '#/tu-vung/lat-the', 'ielts', 'vocab']);
  const rvIt = plan.find(s => s.id === 'review-it');
  assert.deepStrictEqual([rvIt.label, rvIt.target, rvIt.href, rvIt.group, rvIt.kind], ['Ôn 3 từ IT đến hạn', 3, '#/tu-vung/lat-the?scope=tech', 'job', 'vocab_it']);
  // Ôn một từ IT chỉ cộng vào bước IT
  const day = { planV: C.PLAN_V, quests: plan };
  const ev = C.applyEvent(day, 'vocab_it', 1).day.quests;
  assert.deepStrictEqual([ev.find(q => q.id === 'review').progress, ev.find(q => q.id === 'review-it').progress], [0, 1]);
  const nw = plan.find(s => s.id === 'new');
  assert.deepStrictEqual([nw.label, nw.target, nw.kind, nw.href], ['Học 3 từ IT mới', 3, 'vocab_new', '#/tu-vung/hoc-moi?album=__tech__']);   // 9 từ / 4 ngày
  assert.strictEqual(C.dailyPlan('2026-12-10', ctx).find(s => s.id === 'new').target, 9, 'ngày cuối học hết phần còn lại');
  assert.ok(ids.includes('ielts_s') && ids.includes('ielts_w'));
  // Tối 6/12 (trước ngày 1): đã tập trung nhưng chỉ ôn, chưa có bước Endava và chưa giao từ mới; 5/12 chưa tập trung; hết đợt (11/12) về kế hoạch thường
  const eve = C.dailyPlan('2026-12-06', ctx).map(s => s.id);
  assert.ok(eve.includes('review') && !eve.includes('motorola') && !eve.includes('new'), 'tối 6/12: ' + eve.join(','));
  ['grammar', 'thesis', 'kotlin'].forEach(x => assert.ok(!eve.includes(x), 'tối 6/12 không được có ' + x));
  assert.strictEqual(C.planFocus(NEW_PLAN, '2026-12-05'), null);
  const after = C.dailyPlan('2026-12-11', ctx);
  const aIds = after.map(s => s.id);
  ['grammar', 'thesis', 'kotlin'].forEach(x => assert.ok(aIds.includes(x), '11/12 phải có lại bước ' + x));
  assert.ok(!aIds.includes('motorola'));
  assert.strictEqual(after.find(s => s.id === 'review').label, 'Ôn 5 từ đến hạn');
  assert.strictEqual(after.find(s => s.id === 'hop1').label, 'Dọn hộp 1: 3 từ hay quên');   // 3 từ IT đang ở hộp 1, 22/12 tách thành bước riêng
  assert.strictEqual(after.find(s => s.id === 'review').href, '#/tu-vung/lat-the');
  // Tắt track phỏng vấn theo kế hoạch: không tập trung, IELTS và khóa luận như thường
  const off = C.dailyPlan(k, Object.assign({}, ctx, { settings: Object.assign({}, settings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { motorola: false }) }) }));
  assert.ok(off.some(s => s.id === 'thesis') && off.some(s => s.id === 'ielts_s') && !off.some(s => s.id === 'motorola'));
});

// ---------- Kế hoạch Endava thêm 3 ngày (11/12–13/12): chỉ việc còn lại, số câu vừa sức, từ IT mỗi ngày có trần ----------
t('kế hoạch Endava thật: thêm 3 ngày 11/12–13/12, chủ đề/bài có thật và không lặp, không giao lại bài đã xong trong đợt 4 ngày', () => {
  assert.deepStrictEqual([PLAN3.start, PLAN3.days.length], ['2026-12-11', 3]);
  const f = PLAN3.focus;
  assert.deepStrictEqual([f.start, f.end, f.thesisOff, f.vocabTech, f.techNewMax], ['2026-12-11', '2026-12-13', true, true, 20]);
  assert.deepStrictEqual([f.pause, f.onTapSkip, f.itSkipAlbums], [NEW_PLAN.focus.pause, NEW_PLAN.focus.onTapSkip, NEW_PLAN.focus.itSkipAlbums]);
  const cards = CARDS_DATA.cards || CARDS_DATA;
  const seenTopic = new Set(), seenLt = new Set(), seenAlgo = new Set();
  PLAN3.days.forEach((d, i) => {
    assert.deepStrictEqual([d.day, d.date], [i + 1, C.addDays(PLAN3.start, i)]);
    assert.ok(C.ivPlanIsTopics(d) && d.title && d.note);
    d.cards.forEach(x => {
      const tp = C.CV_TOPICS_ALL.find(tt => tt.id === x.topic);
      assert.ok(tp && !seenTopic.has(x.topic), 'chủ đề không có hoặc lặp: ' + x.topic);
      seenTopic.add(x.topic);
      const total = cards.filter(c => c.id.startsWith(tp.prefix)).length;
      assert.ok(x.n > 0 && x.n <= total, 'số câu ' + x.topic + ' phải từ 1 tới ' + total);
    });
    d.lt.forEach(id => {
      assert.ok(LT_INDEX.lessons.some(l => l.id === id) && !seenLt.has(id), 'bài Lý thuyết không có hoặc lặp: ' + id);
      seenLt.add(id);
    });
    d.algo.forEach(a => {
      const ex = ALGO_EX[a.id];
      assert.ok(ex && !seenAlgo.has(a.id), 'bài Thuật toán không có hoặc lặp: ' + a.id);
      assert.deepStrictEqual([ex.lesson, ex.title, ex.extra], [a.lesson, a.title, false]);
      seenAlgo.add(a.id);
    });
  });
  // Đủ mọi chủ đề chưa xong của đợt 4 ngày; 5 chủ đề C++ ngày 1 đã luyện hết tới 10/12 thì không giao lại
  const daXong = ['cpp-core', 'cpp-ptr', 'cpp-mem', 'cpp-class', 'cpp-oop'];
  const conLai = NEW_PLAN.days.flatMap(d => d.cards.map(x => x.topic)).filter(x => !daXong.includes(x));
  assert.deepStrictEqual([...seenTopic].sort(), conLai.sort());
  // Câu HR giữ đủ 11 câu
  assert.strictEqual(PLAN3.days.flatMap(d => d.cards).find(x => x.topic === 'jd-hr').n, 11);
  assert.strictEqual(seenLt.size, 16, '16 bài Lý thuyết còn lại');
  assert.deepStrictEqual(PLAN3.days.map(d => d.mock), [false, true, true]);
});

t('kế hoạch Endava thêm 3 ngày: đứng đầu kế hoạch ngày, nâng cấp được ngày đã lưu kiểu thường; hết 13/12 về kế hoạch thường', () => {
  const settings = { ieltsDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, thesisMaxSessions: 4, dailyNewWords: 20, vocabMinutes: 60, enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ctx = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() }, grammarTopics: [{ id: 'g1', title: 'x', group: 'y' }], settings, motorolaPlan: PLAN3 };
  const fresh = C.dailyPlan('2026-12-11', ctx);
  assert.strictEqual(fresh[0].id, 'motorola');
  assert.strictEqual(fresh[0].label, 'Endava C++ (thêm 3 ngày) – Ngày 1/3');
  const bo = ['grammar', 'thesis', 'kotlin', 'job-iv', 'job-dsa'];
  bo.forEach(x => assert.ok(!fresh.some(q => q.id === x), 'không được có bước ' + x));
  // Sáng 11/12 app đã lưu kế hoạch thường (chưa làm gì): nâng cấp thì bỏ hết, bước Endava lên đầu
  const cu = { planV: C.PLAN_V, quests: C.dailyPlan('2026-12-11', Object.assign({}, ctx, { motorolaPlan: null })), rerolled: false, full: false, xp: 0 };
  assert.ok(cu.quests.some(q => q.id === 'thesis'));
  const up = C.upgradeDayPlan(cu, fresh);
  assert.strictEqual(up.quests[0].id, 'motorola');
  bo.forEach(x => assert.ok(!up.quests.some(q => q.id === x), 'sau nâng cấp không được có bước ' + x));
  assert.strictEqual(C.dailyPlan('2026-12-13', ctx)[0].label, 'Endava C++ (thêm 3 ngày) – Ngày 3/3');
  const after = C.dailyPlan('2026-12-14', ctx).map(s => s.id);
  ['grammar', 'thesis', 'kotlin'].forEach(x => assert.ok(after.includes(x), '14/12 phải có lại bước ' + x));
  assert.ok(!after.includes('motorola'));
});

t('focus.techNewMax: trần từ IT mới mỗi ngày; không đặt thì chia đều như cũ', () => {
  const vocab = [];
  for (let i = 0; i < 224; i++) vocab.push({ id: 'it' + i, word: 'it' + i, meaning: 'x', status: 'new', box: 0, due: '', kind: 'tech', album: 'Phỏng vấn IT · Linux' });
  const mk = (n, max) => C.dailyPlan('2026-12-11', { vocab: vocab.slice(0, n), state: {}, settings: {}, motorolaPlan: Object.assign({}, PLAN3, { focus: Object.assign({}, PLAN3.focus, { techNewMax: max }) }) }).find(s => s.id === 'new');
  const a = mk(224, 20);
  assert.deepStrictEqual([a.label, a.target], ['Học 20 từ IT mới', 20]);
  assert.ok(a.detail.startsWith('224 từ Phỏng vấn IT chờ học') && a.detail.includes('mỗi ngày tối đa 20 từ'), a.detail);
  // Ít từ hơn trần: vẫn chia đều số ngày còn lại
  assert.strictEqual(mk(30, 20).target, 10);
  assert.ok(mk(30, 20).detail.includes('chia đều 3 ngày'));
  [undefined, 0, -5, 'x'].forEach(m => assert.strictEqual(mk(224, m).target, 75, 'techNewMax ' + m));
});

// ---------- Kế hoạch Endava vòng 2 (17/12–21/12, kế hoạch thật): lượt Nói liên tục theo chủ đề ----------
const PLAN_NOI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'motorola-plan.json'), 'utf8'));

t('kế hoạch Endava vòng 2: 5 ngày 17/12–21/12, mục nói có chủ đề/chế độ/số câu hợp lệ, bài Thuật toán có thật, ngày cuối không dồn việc', () => {
  assert.deepStrictEqual([PLAN_NOI.start, PLAN_NOI.days.length], ['2026-12-17', 5]);
  const f = PLAN_NOI.focus;
  assert.deepStrictEqual([f.start, f.end, f.vocabTech], ['2026-12-17', '2026-12-21', true]);
  ['grammar', 'kotlin', 'job-iv', 'job-dsa', 'project', 'ielts'].forEach(x => assert.ok(f.pause.includes(x), 'thiếu tạm ngưng ' + x));
  ['kotlin', 'rn', 'interview', 'ielts', 'flows'].forEach(x => assert.ok(f.onTapSkip.includes(x), 'Ôn tập phải bỏ ' + x));
  assert.ok(!f.thesisOff, 'người học chưa chốt tạm dừng khóa luận: giữ mặc định');
  const cards = CARDS_DATA.cards || CARDS_DATA;
  PLAN_NOI.days.forEach((d, i) => {
    assert.deepStrictEqual([d.day, d.date], [i + 1, C.addDays(PLAN_NOI.start, i)]);
    assert.ok(C.ivPlanIsTopics(d) && d.title && d.note && Array.isArray(d.say) && d.say.length);
    d.say.forEach(x => {
      const ts = x.topics || [x.topic];
      assert.deepStrictEqual(C.cvqTopicList(ts), ts, 'chủ đề không có: ' + ts.join(','));
      assert.ok(C.CVQ_MODES.includes(x.mode), 'chế độ lạ: ' + x.mode);
      const total = ts.reduce((a, tp) => a + C.cvTopicCards(cards, tp).length, 0);
      assert.ok(x.n > 0 && x.n <= total, 'số câu ' + ts.join(',') + ' phải từ 1 tới ' + total);
    });
    (d.algo || []).forEach(a => {
      const ex = ALGO_EX[a.id];
      assert.ok(ex, 'bài Thuật toán không có: ' + a.id);
      assert.deepStrictEqual([ex.lesson, ex.extra], [a.lesson, false]);
    });
  });
  // Đủ mọi chủ đề câu hỏi C++ & JD; câu mới không giao quá số câu của chủ đề (cộng dồn các ngày)
  const sayAll = PLAN_NOI.days.flatMap(d => d.say);
  const topicsSaid = new Set(sayAll.flatMap(x => x.topics || [x.topic]));
  C.CV_TOPICS_ALL.filter(tp => tp.track === 'cpp').forEach(tp => assert.ok(topicsSaid.has(tp.id), 'thiếu chủ đề ' + tp.id));
  const moi = {};
  sayAll.filter(x => x.mode === 'new').forEach(x => { moi[x.topic] = (moi[x.topic] || 0) + x.n; });
  Object.keys(moi).forEach(tp => assert.ok(moi[tp] <= C.cvTopicCards(cards, tp).length, 'giao quá số câu mới của ' + tp));
  assert.strictEqual(sayAll.find(x => x.topic === 'jd-hr' && x.mode === 'new').n, 11, 'đủ 11 câu giới thiệu & hành vi');
  assert.deepStrictEqual(PLAN_NOI.days.map(d => !!d.mock), [false, true, false, true, false]);
  assert.deepStrictEqual(PLAN_NOI.days.map(d => !!d.noCarry), [false, false, false, false, true]);
});

t('kế hoạch Endava vòng 2: đếm câu nói theo ngày, việc dồn sang hôm sau, việc kế tiếp mở màn Nói liên tục; ngày cuối không nhận việc dồn', () => {
  const card = (id) => ({ id, track: 'cpp', concept: id, key_points: ['x'] });
  const plan = {
    label: 'Thử', start: '2026-12-17', focus: { start: '2026-12-17', end: '2026-12-19', pause: ['ielts'] },
    days: [
      { day: 1, date: '2026-12-17', title: 'a', say: [{ topic: 'jd-hr', mode: 'new', n: 2 }, { topic: 'cpp-core', mode: 'weak', n: 2 }] },
      { day: 2, date: '2026-12-18', title: 'b', say: [{ topics: ['cpp-core', 'cpp-ptr'], mode: 'worst', n: 1 }], algo: [] },
      { day: 3, date: '2026-12-19', title: 'c', noCarry: true, say: [{ topic: 'cpp-ptr', mode: 'worst', n: 1 }] },
    ],
  };
  void card;
  const old = { n: 2, sum: 3, last: 1, day: '2026-12-10', box: 1, due: '2026-12-11' };
  const concepts = {
    'jd-hr-intro': C.ivRecordAnswer(null, { score: 3 }, '2026-12-17'),
    'cpp-core-x': C.ivRecordAnswer(old, { score: 2 }, '2026-12-17'),
    'cpp-core-y': Object.assign({}, old),
  };
  const s1 = C.motorolaDayStatus(plan, '2026-12-17', { concepts });
  assert.deepStrictEqual(s1.cards.map(x => [x.topic, x.mode, x.count, x.n, x.say]), [['jd-hr', 'new', 1, 2, true], ['cpp-core', 'weak', 1, 2, true]]);
  assert.strictEqual(C.motorolaNextHref(plan, '2026-12-17', { concepts }), '#/phong-van-cv/noi?topic=jd-hr&mode=new&from=2026-12-17');
  // Ngày 2: hai mục ngày 1 chưa xong dồn sang (giữ from của ngày 1), mục tổng hợp nhiều chủ đề
  const s2 = C.motorolaDayStatus(plan, '2026-12-18', { concepts });
  assert.deepStrictEqual(s2.cards.map(x => [x.topic, x.carry, x.from]), [['jd-hr', true, '2026-12-17'], ['cpp-core', true, '2026-12-17'], ['cpp-core', false, '2026-12-18']]);
  assert.deepStrictEqual(s2.cards[2].topics, ['cpp-core', 'cpp-ptr']);
  // Ngày 3 (noCarry): chỉ việc của ngày 3
  const s3 = C.motorolaDayStatus(plan, '2026-12-19', { concepts });
  assert.deepStrictEqual(s3.cards.map(x => x.topic), ['cpp-ptr']);
  assert.ok(!s3.done);
  // Bước kế hoạch ngày: phút tính 3 phút một câu nói, IELTS tạm ngưng trong đợt
  const ctx = { vocab: [], state: { concepts, studyPlan: C.blankStudyPlan() }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS, ieltsDate: '2027-12-20' }, motorolaPlan: plan };
  const steps = C.dailyPlan('2026-12-17', ctx);
  assert.strictEqual(steps[0].id, 'motorola');
  assert.strictEqual(steps[0].minutes, 3 * 2);
  assert.ok(steps[0].motorola.cards.every(x => x.say && Array.isArray(x.topics)));
  ['ielts', 'ielts_sent', 'ielts_w', 'ielts_s'].forEach(x => assert.ok(!steps.some(q => q.id === x), 'đang tập trung thì không có bước ' + x));
  // Hết đợt thì có lại IELTS: 20/12 nằm trong hai tuần khởi động nên là bước bài đầu vào; từ 01/01/2027 là đề L/R hằng ngày
  assert.ok(C.dailyPlan('2026-12-20', ctx).some(q => q.id === 'ielts_diag'), 'hết đợt thì có lại IELTS (bài đầu vào)');
  assert.ok(C.dailyPlan('2027-01-04', ctx).some(q => q.id === 'ielts'), 'từ 01/01/2027 có đề IELTS hằng ngày');
});

t('kế hoạch Endava vòng 2: bước Ôn tập không tính câu phỏng vấn, IELTS và luồng dự án trong đợt', () => {
  const concepts = { 'cpp-core-x': { n: 2, sum: 3, last: 1, day: '2026-12-10', box: 1, due: '2026-12-11' } };
  const base = { state: { concepts }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS } };
  assert.strictEqual(C.planReviewCounts(Object.assign({ motorolaPlan: null }, base), '2026-12-17').interview, 1);
  assert.strictEqual(C.planReviewCounts(Object.assign({ motorolaPlan: PLAN_NOI }, base), '2026-12-17').interview, 0);
  assert.strictEqual(C.planReviewCounts(Object.assign({ motorolaPlan: PLAN_NOI }, base), '2026-12-22').interview, 1);
});

console.log(pass + ' test motorola-plan đạt');
