// node tests/motorola-plan.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

const ROOT = path.join(__dirname, '..');
// Kế hoạch Motorola 14 ngày bản cũ (2/12–15/12) giữ làm dữ liệu mẫu để kiểm định dạng cũ; kế hoạch thật giờ là NEW_PLAN.
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'motorola-plan-cu.json'), 'utf8'));
const NEW_PLAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'motorola-plan.json'), 'utf8'));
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
  assert.strictEqual(moto.label, 'Ôn phỏng vấn Motorola + Endava (15 ngày)');
  assert.ok(moto.slot.includes('3/12–17/12'));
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
    toeicDate: '2026-12-25',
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
    toeicDate: '2026-12-25',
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
t('kế hoạch phỏng vấn thật: 15 ngày từ 3/12, chủ đề và bài DSA đều tồn tại, có phỏng vấn thử', () => {
  assert.strictEqual(NEW_PLAN.start, '2026-12-03');
  assert.strictEqual(NEW_PLAN.days.length, 15);
  assert.deepStrictEqual([NEW_PLAN.focus.start, NEW_PLAN.focus.end], ['2026-12-03', '2026-12-17']);
  const dsaIds = new Set((DSA_DATA.problems || []).map(p => p.id));
  // Chủ đề trong danh sách đầy đủ (kể cả chủ đề CV đang ẩn tạm: kế hoạch gốc giữ nguyên, khi chạy tự đổi sang trộn dự án)
  const okTopic = id => id === C.CV_DRILL_ALL || id === C.CV_DRILL_CPP || C.CV_TOPICS_ALL.some(tp => tp.id === id);
  let mocks = 0;
  NEW_PLAN.days.forEach((d, i) => {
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
  NEW_PLAN.days.forEach(d => {
    assert.ok(shown(C.motorolaCvTopic(d)), 'ngày ' + d.day + ' chủ đề CV đang ẩn: ' + C.motorolaCvTopic(d));
    C.motorolaPlanLinks(d.links).forEach(l => {
      const m = l.href.match(/^#\/phong-van-cv\/(?:luyen|doc)\?topic=([a-z-]+)$/);
      if (m) assert.ok(shown(m[1]), 'ngày ' + d.day + ' còn link tới chủ đề ẩn: ' + l.href);
    });
  });
  // Ngày 5 (chủ đề gốc js, đang ẩn): chưa luyện CV thì việc đầu là luyện trộn dự án
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, '2026-12-07', { concepts: {}, dsa: {} }), C.CV_ONLY_PROJECTS ? '#/phong-van-cv/luyen?topic=all' : '#/phong-van-cv/luyen?topic=js');
});

t('trạng thái ngày kiểu mới: đếm câu CV và kiến thức đã chấm trong ngày, DSA, phỏng vấn thử', () => {
  const k = '2026-12-07';   // ngày 5: js + cpp-oop/jd-linux, 2 DSA, có phỏng vấn thử
  const d5 = NEW_PLAN.days[4];
  assert.strictEqual(d5.mock, true);
  const concepts = {};
  for (let i = 0; i < 5; i++) concepts['cvt-js-q' + i] = { n: 1, day: k, asked: k };
  for (let i = 0; i < 4; i++) concepts['cpp-oop-q' + i] = { n: 2, day: k, asked: k };
  concepts['jd-linux-q0'] = { n: 1, day: '2026-12-06', asked: '2026-12-06' };   // hôm qua: không tính
  const st = C.motorolaDayStatus(NEW_PLAN, k, { concepts, dsa: {} });
  assert.deepStrictEqual([st.cvCount, st.cvN, st.ktCount, st.ktN, st.mock, st.mockDone, st.done], [5, 5, 4, 10, true, false, false]);
  assert.strictEqual(C.motorolaProgressText(st), 'CV 5/5 câu · Kiến thức 4/10 câu · DSA 0/2 bài · Phỏng vấn thử: chưa làm');
  // CV đủ -> việc tiếp là luyện kiến thức chủ đề đầu (4 < 5 câu nửa đầu)
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, { concepts, dsa: {} }), '#/phong-van-cv/luyen?topic=cpp-oop');
  for (let i = 4; i < 7; i++) concepts['cpp-oop-q' + i] = { n: 1, day: k, asked: k };
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, { concepts, dsa: {} }), '#/phong-van-cv/luyen?topic=jd-linux');
  for (let i = 0; i < 3; i++) concepts['jd-linux-q' + i] = { n: 1, day: k, asked: k };
  const dsa = { [d5.dsa[0]]: { solved: true, srs: { day: k } } };
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, { concepts, dsa }), '#/dsa/' + d5.dsa[1]);
  dsa[d5.dsa[1]] = { solved: true, srs: { day: k } };
  assert.strictEqual(C.motorolaNextHref(NEW_PLAN, k, { concepts, dsa }), '#/phong-van-cv/thu');
  const step0 = C.dailyPlan(k, { vocab: [], state: { concepts, dsa }, settings: {}, motorolaPlan: NEW_PLAN })[0];
  assert.strictEqual(step0.id, 'motorola');
  assert.strictEqual(step0.label, 'Phỏng vấn – Ngày 5/15');
  assert.deepStrictEqual([step0.progress, step0.target, step0.done], [4, 5, false]);
  // Phỏng vấn thử xong (có câu trả lời, đánh dấu mock) -> xong ngày
  const iv = { mock: true, day: k, status: 'completed', items: [{ review: { score: 3 }, turns: [{ role: 'candidate', text: 'hi' }] }] };
  const stDone = C.motorolaDayStatus(NEW_PLAN, k, { concepts, dsa, interviews: [iv] });
  assert.strictEqual(stDone.done, true);
  // Buổi phỏng vấn thử Endava (#/phong-van-cv/thu) đã xong trong ngày, có câu đã trả lời -> xong ngày
  const viaMock = C.motorolaDayStatus(NEW_PLAN, k, { concepts, dsa, cvMocks: [{ id: 'mock-1', day: k, answered: 3, phase: 'done' }] });
  assert.deepStrictEqual([viaMock.mockDone, viaMock.done], [true, true]);
  // Buổi hôm khác hoặc không trả lời câu nào thì chưa tính
  const other = C.motorolaDayStatus(NEW_PLAN, k, { concepts, dsa, cvMocks: [{ id: 'mock-0', day: '2026-12-06', answered: 5 }, { id: 'mock-2', day: k, answered: 0 }] });
  assert.deepStrictEqual([other.mockDone, other.done], [false, false]);
});

t('giai đoạn tập trung: bước phỏng vấn đứng đầu, tạm ngưng từ mới/ngữ pháp/Kotlin/Phòng phỏng vấn/DSA lẻ, TOEIC 1 bài xen kẽ, khóa luận tối đa 2 phiên', () => {
  const settings = { toeicDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, thesisMaxSessions: 4, dailyNewWords: 20, vocabMinutes: 60, enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const ctx = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() }, grammarTopics: [{ id: 'g1', title: 'x', group: 'y' }], settings, motorolaPlan: NEW_PLAN };
  assert.strictEqual(C.planFocus(NEW_PLAN, '2026-12-02'), null);
  assert.ok(C.planFocus(NEW_PLAN, '2026-12-03') && C.planFocus(NEW_PLAN, '2026-12-17'));
  assert.strictEqual(C.planFocus(NEW_PLAN, '2026-12-18'), null);
  const d1 = C.dailyPlan('2026-12-04', ctx);
  const ids = d1.map(s => s.id);
  assert.strictEqual(ids[0], 'motorola', 'bước phỏng vấn phải đứng đầu: ' + ids.join(','));
  ['new', 'grammar', 'kotlin', 'job-iv', 'job-dsa'].forEach(x => assert.ok(!ids.includes(x), 'không được có bước ' + x));
  assert.ok(ids.includes('thesis'));
  assert.ok(d1.find(s => s.id === 'thesis').target <= 2);
  // 4/12 lệch 1 ngày so với 3/12 -> Writing 1 bài; 5/12 -> Speaking 1 bài
  assert.deepStrictEqual(d1.filter(s => s.kind === 'speaking' || s.kind === 'writing').map(s => [s.kind, s.target]), [['writing', 1]]);
  const d2 = C.dailyPlan('2026-12-05', ctx);
  assert.deepStrictEqual(d2.filter(s => s.kind === 'speaking' || s.kind === 'writing').map(s => [s.kind, s.target]), [['speaking', 1]]);
  // Tắt track phỏng vấn theo kế hoạch -> không tập trung, kế hoạch như cũ
  const off = C.dailyPlan('2026-12-04', Object.assign({}, ctx, { settings: Object.assign({}, settings, { enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { motorola: false }) }) }));
  assert.ok(off.some(s => s.id === 'grammar') && off.some(s => s.id === 'kotlin') && !off.some(s => s.id === 'motorola'));
  // Sau 17/12: hết tập trung, có lại ngữ pháp và Kotlin
  const after = C.dailyPlan('2026-12-18', ctx);
  assert.ok(after.some(s => s.id === 'grammar') && after.some(s => s.id === 'kotlin') && !after.some(s => s.id === 'motorola'));
});

t('giai đoạn tập trung: bước Ôn tập không tính Kotlin và React Native', () => {
  const rnQuiz = {};
  const ctx = { state: { concepts: {}, dsa: {}, kotlinLab: {}, rnQuiz }, settings: { enabledTracks: C.DEFAULT_ENABLED_TRACKS }, motorolaPlan: NEW_PLAN };
  const a = C.planReviewCounts(ctx, '2026-12-04');
  const b = C.planReviewCounts(Object.assign({}, ctx, { motorolaPlan: null }), '2026-12-04');
  assert.strictEqual(a.kotlin, 0);
  assert.strictEqual(a.rn, 0);
  assert.strictEqual(a.interview, b.interview);
});

console.log(pass + ' test motorola-plan đạt');
