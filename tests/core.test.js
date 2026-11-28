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

t('Đợt H — dailyPlan: từ đến hạn (134 / 250 / 0), ngữ pháp, Speaking, Writing, Khóa luận, Đi làm và qua ngày thi', () => {
  const fs = require('fs');
  const path = require('path');
  const roadmap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'roadmap.json'), 'utf8'));

  const makeVocab = (dueN, futureN) => {
    const out = [];
    for (let i = 0; i < dueN; i++) out.push({ id: 'd' + i, word: 'due' + i, box: 1, due: '2026-11-28', meaning: 'nghĩa' });
    for (let i = 0; i < (futureN || 0); i++) out.push({ id: 'f' + i, word: 'fut' + i, box: 3, due: '2026-12-10', meaning: 'nghĩa' });
    return out;
  };
  const makeGrammar = n => Array.from({ length: n }, (_, i) => ({
    id: 'g' + i, title: 'Chủ điểm ' + i, group: 'Thì', rule: 'r', example: 'e', note: 'n', level: 50,
  }));
  const dueGrammarMap = topics => Object.fromEntries(topics.map(t => [t.id, { box: 1, due: '2026-11-28', n: 0, ok: 0, lapses: 0 }]));

  const gTopics48 = makeGrammar(48);
  const gMap48 = dueGrammarMap(gTopics48);
  const baseSettings = {
    toeicDate: '2026-12-25',
    thesisDate: '2026-12-31',
    thesisTargetHours: 40,
    dailyNewWords: 10,
    enabledTracks: C.DEFAULT_ENABLED_TRACKS,
    earlyTracks: false,
  };

  // 1. 134 từ đến hạn, 48 ngữ pháp, Speaking 0/30, Writing 1/20 (w_email), Khóa luận 50 phút / 40 giờ (28/11 -> 27 ngày TOEIC, 33 ngày Khóa luận)
  const plan1 = C.dailyPlan('2026-11-28', {
    vocab: makeVocab(134, 20),
    state: {
      attempts: [{ kind: 'w_email' }],
      thesis: [{ t: 1, min: 50 }],
      grammar: gMap48,
      studyPlan: C.blankStudyPlan(),
      roadmap: { done: {} },
    },
    grammarTopics: gTopics48,
    roadmap,
    settings: baseSettings,
  });
  assert.deepStrictEqual(plan1.map(s => s.id), ['review', 'new', 'grammar', 'speaking', 'writing', 'thesis', 'job']);
  const byId = Object.fromEntries(plan1.map(s => [s.id, s]));
  assert.strictEqual(byId.review.target, 60);
  assert.strictEqual(byId.review.kind, 'vocab');
  assert.strictEqual(byId.review.group, 'toeic');
  assert.ok(byId.review.detail.includes('60') && byId.review.detail.includes('134'));
  assert.strictEqual(byId.review.minutes, 10);

  assert.strictEqual(byId.new.target, 5); // > 100 giảm một nửa (làm tròn lên)
  assert.strictEqual(byId.new.kind, 'vocab_new');
  assert.strictEqual(byId.new.minutes, 6);

  assert.strictEqual(byId.grammar.target, 2); // ceil(48 / 27) = 2
  assert.strictEqual(byId.grammar.minutes, 16);

  assert.strictEqual(byId.speaking.target, 2); // ceil(30 / 27) = 2
  assert.strictEqual(byId.speaking.href, '#/toeic/s_q12'); // hòa 0 hết -> ưu tiên s_q12
  assert.strictEqual(byId.speaking.minutes, 16);

  assert.strictEqual(byId.writing.target, 1); // ceil(19 / 27) = 1
  assert.strictEqual(byId.writing.href, '#/toeic/w_essay'); // đã làm 1 w_email, 0 w_essay -> gợi ý w_essay
  assert.strictEqual(byId.writing.minutes, 30);

  assert.strictEqual(byId.thesis.target, 2); // (40*60 - 50) / (50 * 33) = 1.424 -> 2 phiên
  assert.strictEqual(byId.thesis.href, '#/khoa-luan');
  assert.strictEqual(byId.thesis.group, 'thesis');
  assert.strictEqual(byId.thesis.minutes, 100);

  assert.strictEqual(byId.job.group, 'job');
  assert.ok(byId.job.kind === 'interview' || byId.job.kind === 'dsa');

  // planSummary: tổng phút học không tính khóa luận
  const sum1 = C.planSummary(plan1);
  assert.strictEqual(sum1.totalSteps, 7);
  assert.strictEqual(sum1.doneSteps, 0);
  assert.strictEqual(sum1.thesisSessions, 2);
  assert.strictEqual(sum1.studyMinutes, plan1.filter(s => s.group !== 'thesis').reduce((a, s) => a + s.minutes, 0));
  assert.strictEqual(sum1.nextStep.id, 'review');

  // 2. 250 từ đến hạn -> bỏ bước new và ghi lý do ở bước review
  const plan250 = C.dailyPlan('2026-11-28', {
    vocab: makeVocab(250, 0),
    state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() },
    grammarTopics: [],
    roadmap,
    settings: baseSettings,
  });
  assert.ok(!plan250.some(s => s.id === 'new'));
  const rev250 = plan250.find(s => s.id === 'review');
  assert.strictEqual(rev250.target, 60);
  assert.ok(rev250.detail.includes('tạm ngưng từ mới cho tới khi bớt tồn'));

  // 3. 0 từ đến hạn -> không có bước review, vẫn có bước new target 10
  const plan0 = C.dailyPlan('2026-11-28', {
    vocab: makeVocab(0, 10),
    state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan() },
    grammarTopics: [],
    roadmap,
    settings: baseSettings,
  });
  assert.ok(!plan0.some(s => s.id === 'review'));
  assert.strictEqual(plan0.find(s => s.id === 'new').target, 10);
  assert.strictEqual(plan0.find(s => s.id === 'grammar').target, 1); // hết chủ điểm vẫn target 1

  // 4. Dạng Speaking gợi ý = dạng làm ít nhất (theo thứ tự s_q12, s_q57, s_q810, s_q11 khi hòa)
  const planSp = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: {
      attempts: [{ kind: 's_q12' }, { kind: 's_q12' }, { kind: 's_q57' }, { kind: 's_q11' }],
      thesis: [{ t: 1, min: 2400 }], // đủ 40 giờ -> bỏ bước thesis
      grammar: {},
      studyPlan: C.blankStudyPlan(),
    },
    grammarTopics: [],
    roadmap,
    settings: baseSettings,
  });
  assert.strictEqual(planSp.find(s => s.id === 'speaking').href, '#/toeic/s_q810');
  assert.ok(!planSp.some(s => s.id === 'thesis')); // đã đủ giờ khóa luận

  // 5. Bước job theo ngày gợi ý, earlyTracks, tắt track và ưu tiên lỗi mục 8
  for (let d = 0; d < 14; d++) {
    const dayStr = C.addDays('2026-11-28', d);
    const p = C.dailyPlan(dayStr, { vocab: [], state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() }, roadmap, settings: baseSettings });
    const jk = p.find(s => s.id === 'job').kind;
    assert.ok(jk === 'interview' || jk === 'dsa', 'Ngày ' + dayStr + ' không được ra ' + jk);
  }

  // earlyTracks = true -> ngày 28/11 có thể ra kotlin / project_rn / project_kt
  const earlySeen = new Set();
  for (let d = 0; d < 10; d++) {
    const dayStr = C.addDays('2026-11-28', d);
    const p = C.dailyPlan(dayStr, { vocab: [], state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() }, roadmap, settings: Object.assign({}, baseSettings, { earlyTracks: true }) });
    earlySeen.add(p.find(s => s.id === 'job').kind);
  }
  assert.ok(earlySeen.has('kotlin') && earlySeen.has('project_rn') && earlySeen.has('project_kt'));

  // Ngày 05/01/2027 (sau start kotlin-android 01/01/2027, trước project_kt 01/02/2027): có thể ra kotlin, chưa ra project_kt
  const janPool = C.eligibleJobKinds('2027-01-05', { roadmap, settings: baseSettings });
  assert.ok(janPool.includes('kotlin') && janPool.includes('project_rn') && !janPool.includes('project_kt'));
  const janKotlin = C.dailyPlan('2027-01-05', {
    vocab: [],
    state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() },
    roadmap,
    settings: Object.assign({}, baseSettings, { enabledTracks: { interview: false, dsa: false, project_rn: false, kotlin: true, project_kt: true } }),
  });
  assert.strictEqual(janKotlin.find(s => s.id === 'job').kind, 'kotlin');
  assert.strictEqual(janKotlin.find(s => s.id === 'job').href, '#/kotlin');

  // Track tắt thì không ra; ưu tiên mục có nhiều lỗi trong studyPlan
  const noDsa = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: { attempts: [], thesis: [], studyPlan: { dsaPriority: [{ id: 'two-sum' }, { id: 'a' }], conceptBoost: [] } },
    roadmap,
    settings: Object.assign({}, baseSettings, { enabledTracks: { dsa: false } }),
  });
  assert.strictEqual(noDsa.find(s => s.id === 'job').kind, 'interview');

  const dsaErr = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: { attempts: [], thesis: [], studyPlan: { dsaPriority: [{ id: 'two-sum' }], conceptBoost: [] } },
    roadmap,
    settings: baseSettings,
  });
  assert.strictEqual(dsaErr.find(s => s.id === 'job').kind, 'dsa');

  // 6. Qua ngày thi toeicDate (26/12/2026): không còn speaking/writing, ngữ pháp target 1 dù có 48 chủ điểm
  const afterToeic = C.dailyPlan('2026-12-26', {
    vocab: [],
    state: { attempts: [], thesis: [], grammar: gMap48, studyPlan: C.blankStudyPlan() },
    grammarTopics: gTopics48,
    roadmap,
    settings: baseSettings,
  });
  assert.ok(!afterToeic.some(s => s.id === 'speaking'));
  assert.ok(!afterToeic.some(s => s.id === 'writing'));
  assert.strictEqual(afterToeic.find(s => s.id === 'grammar').target, 1);

  // Giữ tương thích export cũ makeQuests / enabledFocusKinds / normalizeEnabledTracks
  assert.deepStrictEqual(C.makeQuests('2026-12-26', { vocab: [], state: { attempts: [], thesis: [], grammar: gMap48 }, grammarTopics: gTopics48, roadmap, settings: baseSettings }), afterToeic);
  const byAlias = C.normalizeEnabledTracks({ 'rn-project-2': false, 'kotlin-android': false });
  assert.strictEqual(byAlias.project_rn, false);
  assert.strictEqual(byAlias.kotlin, false);
  assert.strictEqual(byAlias.project_kt, true);
});

t('Đợt H — applyEvent tách vocab/vocab_new, ngày cũ vẫn gộp; upgradeDayPlan giữ tiến độ; rerollQuest & albumStatusInfo', () => {
  const fs = require('fs');
  const path = require('path');
  const roadmap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'roadmap.json'), 'utf8'));
  const baseSettings = { toeicDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, dailyNewWords: 10, enabledTracks: C.DEFAULT_ENABLED_TRACKS, earlyTracks: false };
  const makeVocab = n => Array.from({ length: n }, (_, i) => ({ id: 'v' + i, word: 'w' + i, box: 1, due: '2026-11-28', meaning: 'm' }));

  // 1. Kế hoạch mới (planV: 2): tách riêng vocab và vocab_new
  let dayV2 = {
    planV: 2,
    quests: C.dailyPlan('2026-11-28', { vocab: makeVocab(134), state: { attempts: [], thesis: [], grammar: {} }, grammarTopics: [], roadmap, settings: baseSettings }),
    rerolled: false,
    full: false,
  };
  dayV2 = C.applyEvent(dayV2, 'vocab', 10).day;
  assert.strictEqual(dayV2.quests.find(q => q.id === 'review').progress, 10);
  assert.strictEqual(dayV2.quests.find(q => q.id === 'new').progress, 0);
  dayV2 = C.applyEvent(dayV2, 'vocab_new', 5).day;
  assert.strictEqual(dayV2.quests.find(q => q.id === 'review').progress, 10);
  assert.strictEqual(dayV2.quests.find(q => q.id === 'new').progress, 5);
  assert.strictEqual(dayV2.quests.find(q => q.id === 'new').done, true);
  // Biên số lượng <= 0 không đổi tiến độ
  assert.strictEqual(C.applyEvent(dayV2, 'vocab', 0).day.quests.find(q => q.id === 'review').progress, 10);
  assert.strictEqual(C.applyEvent(dayV2, 'vocab', -3).day.quests.find(q => q.id === 'review').progress, 10);

  // Ngày mới (planV: 2) không có bước new (>200 tồn): vocab_new KHÔNG cộng vào review
  let day250 = {
    planV: 2,
    quests: C.dailyPlan('2026-11-28', { vocab: makeVocab(250), state: { attempts: [], thesis: [] }, roadmap, settings: baseSettings }),
    rerolled: false,
    full: false,
  };
  day250 = C.applyEvent(day250, 'vocab_new', 5).day;
  assert.strictEqual(day250.quests.find(q => q.id === 'review').progress, 0);

  // 2. Ngày cũ (không có planV và không có bước vocab_new): bước vocab nhận cả vocab lẫn vocab_new như trước
  let legacyDay = {
    quests: [
      { id: 'vocab', kind: 'vocab', label: 'Ôn 20 từ', target: 20, progress: 0, xp: 40, href: '#/tu-vung' },
      { id: 'toeic', kind: 'speaking', label: 'Speaking', target: 1, progress: 1, done: true, xp: 30, href: '#/toeic' },
      { id: 'thesis', kind: 'thesis', label: 'Khóa luận', target: 2, progress: 1, xp: 40, href: '#/' },
      { id: 'focus', kind: 'interview', label: 'Phỏng vấn', target: 1, progress: 1, done: true, xp: 40, href: '#/phong-van' },
    ],
    rerolled: false,
    full: false,
  };
  legacyDay = C.applyEvent(legacyDay, 'vocab', 6).day;
  legacyDay = C.applyEvent(legacyDay, 'vocab_new', 4).day;
  assert.strictEqual(legacyDay.quests[0].progress, 10);

  // 3. upgradeDayPlan: chuyển ngày cũ sang kế hoạch mới, giữ tiến độ theo kind (kẹp target, đủ thì done)
  const fresh = C.dailyPlan('2026-11-28', {
    vocab: makeVocab(134),
    state: { attempts: [], thesis: [{ t: 1, min: 50 }], grammar: {}, studyPlan: { conceptBoost: [{ cardId: 'rn-flatlist' }] } },
    grammarTopics: [],
    roadmap,
    settings: baseSettings,
  });
  const upgraded = C.upgradeDayPlan(legacyDay, fresh);
  assert.strictEqual(upgraded.planV, 2);
  assert.strictEqual(upgraded.quests.find(q => q.id === 'review').progress, 10);
  assert.ok(!upgraded.quests.find(q => q.id === 'review').done);
  assert.strictEqual(upgraded.quests.find(q => q.id === 'speaking').progress, 1);
  assert.ok(!upgraded.quests.find(q => q.id === 'speaking').done); // target mới là 2
  assert.strictEqual(upgraded.quests.find(q => q.id === 'thesis').progress, 1);
  assert.strictEqual(upgraded.quests.find(q => q.id === 'job').kind, 'interview');
  assert.strictEqual(upgraded.quests.find(q => q.id === 'job').progress, 1);
  assert.strictEqual(upgraded.quests.find(q => q.id === 'job').done, true);

  // Ngày cũ đã xong phỏng vấn mà bước job mới là DSA: giữ phỏng vấn, không mất dấu "đã xong"
  const freshDsa = fresh.map(q => (q.id === 'job' ? Object.assign({}, q, { kind: 'dsa', label: 'DSA: giải 1 bài', href: '#/dsa' }) : q));
  const upKeepJob = C.upgradeDayPlan(
    { quests: [{ id: 'focus', kind: 'interview', label: 'Phỏng vấn: hoàn thành ít nhất 1 câu', target: 1, progress: 1, done: true, href: '#/phong-van' }] },
    freshDsa
  );
  const keptJob = upKeepJob.quests.find(q => q.id === 'job');
  assert.strictEqual(keptJob.kind, 'interview');
  assert.strictEqual(keptJob.done, true);
  assert.strictEqual(keptJob.href, '#/phong-van');

  // Kẹp theo target khi target mới nhỏ hơn progress cũ
  const upClamped = C.upgradeDayPlan(
    { quests: [{ id: 'vocab', kind: 'vocab', target: 20, progress: 15 }] },
    [{ id: 'review', kind: 'vocab', target: 8, progress: 0, xp: 25, href: '#/tu-vung' }]
  );
  assert.strictEqual(upClamped.quests[0].progress, 8);
  assert.strictEqual(upClamped.quests[0].done, true);

  // 4. rerollQuest: job, speaking, writing, và bước bản nhẹ (chỉ 1 lần/ngày)
  const ctx28 = { vocab: makeVocab(134), state: { attempts: [], thesis: [] }, roadmap, settings: baseSettings, today: '2026-11-28' };
  const dJob = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  const oldJobKind = dJob.quests.find(q => q.id === 'job').kind;
  const rJob = C.rerollQuest(dJob, 'job', ctx28);
  const newJobKind = rJob.quests.find(q => q.id === 'job').kind;
  assert.ok(rJob.rerolled);
  assert.notStrictEqual(newJobKind, oldJobKind);
  assert.ok(newJobKind === 'interview' || newJobKind === 'dsa');
  // Lần đổi thứ 2 trong ngày bị bỏ qua
  assert.strictEqual(C.rerollQuest(rJob, 'review', ctx28).quests.find(q => q.id === 'review').target, 60);

  // Đổi Speaking -> sang dạng kế tiếp (s_q12 -> s_q57)
  const dSp = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  const rSp = C.rerollQuest(dSp, 'speaking', ctx28);
  assert.strictEqual(rSp.quests.find(q => q.id === 'speaking').suggestedKind, 's_q57');
  assert.strictEqual(rSp.quests.find(q => q.id === 'speaking').href, '#/toeic/s_q57');

  // Đổi Writing -> w_email <-> w_essay (và cập nhật phút)
  const dWr = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  const rWr = C.rerollQuest(dWr, 'writing', ctx28);
  assert.strictEqual(rWr.quests.find(q => q.id === 'writing').suggestedKind, 'w_essay');
  assert.strictEqual(rWr.quests.find(q => q.id === 'writing').minutes, 30);

  // Bước khác -> "bản nhẹ" (target giảm một nửa, tối thiểu 1, label thêm "(bản nhẹ)")
  const dLight = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  const rLight = C.rerollQuest(dLight, 'review', ctx28);
  const revL = rLight.quests.find(q => q.id === 'review');
  assert.strictEqual(revL.target, 30);
  assert.ok(revL.label.includes('(bản nhẹ)'));
  assert.strictEqual(revL.minutes, 5);

  const dMin1 = { planV: 2, quests: [{ id: 'grammar', kind: 'grammar', group: 'toeic', label: 'Ngữ pháp: luyện 1 chủ điểm', target: 1, progress: 0, xp: 35, href: '#/ngu-phap', minutes: 8 }], rerolled: false, full: false };
  const rMin1 = C.rerollQuest(dMin1, 'grammar');
  assert.strictEqual(rMin1.quests[0].target, 1);
  assert.ok(rMin1.quests[0].label.includes('(bản nhẹ)'));

  // 5. albumStatusInfo (mục 7 đợt H): album nhập một phần không được ghi "đã học hết"
  const partial = C.albumStatusInfo({ count: 100, inVocab: 8, newCount: 0, learnedCount: 8, knownCount: 0 });
  assert.strictEqual(partial.fullyDone, false);
  assert.strictEqual(partial.needsImport, true);
  assert.strictEqual(partial.badge, 'đã học hết phần đã nhập (8/100)');
  assert.strictEqual(partial.importLabel, 'Nhập tiếp');

  const fullDone = C.albumStatusInfo({ count: 100, inVocab: 100, newCount: 0, learnedCount: 80, knownCount: 20 });
  assert.strictEqual(fullDone.fullyDone, true);
  assert.strictEqual(fullDone.needsImport, false);
  assert.strictEqual(fullDone.badge, 'đã học hết');
  assert.strictEqual(fullDone.cls, 'ok');
});

t('bôi đen thêm từ: parseSelectionWord, extractContextSentence, findInVocab', () => {
  assert.strictEqual(C.parseSelectionWord('reimburse'), 'reimburse');
  assert.strictEqual(C.parseSelectionWord('  take into account. '), 'take into account');
  assert.strictEqual(C.parseSelectionWord("pay one’s way,"), "pay one's way");
  assert.strictEqual(C.parseSelectionWord('well-known company'), 'well-known company');
  assert.strictEqual(C.parseSelectionWord('one two three four five six'), 'one two three four five six');
  assert.strictEqual(C.parseSelectionWord('one two three four five six seven'), null);
  assert.strictEqual(C.parseSelectionWord('tiếng Anh'), null);
  assert.strictEqual(C.parseSelectionWord('hello 123'), null);
  assert.strictEqual(C.parseSelectionWord('foo_bar'), null);
  assert.strictEqual(C.parseSelectionWord('a'), null);
  assert.strictEqual(C.parseSelectionWord('hello - world'), null);

  const block = 'First note at 9.5 hours. Please reimburse the travel expenses by Friday. Thanks!';
  assert.strictEqual(C.extractContextSentence(block, 'reimburse'), 'Please reimburse the travel expenses by Friday.');
  assert.strictEqual(C.extractContextSentence('Line one\nWe met at 9.5 sharp.\nLine three', 'sharp'), 'We met at 9.5 sharp.');

  const vocab = [{ id: '1', word: 'Perseverance', box: 3 }, { id: '2', word: "pay one's way", box: 1 }];
  assert.strictEqual(C.findInVocab(vocab, 'perseverance').box, 3);
  assert.strictEqual(C.findInVocab(vocab, 'pay one’s way').box, 1);
  assert.strictEqual(C.findInVocab(vocab, 'reimburse'), null);
});

t('mục 8: applyStudyPlan và pickInterviewCards ưu tiên conceptBoost', () => {
  const vocab = [{ id: 'v1', word: 'existing', box: 2 }];
  const plan1 = {
    grammar: [{ id: 'bo-sung-mao-tu-a-an-the', why_vi: 'Thiếu mạo từ' }],
    words: [{ word: 'existing', context: 'Already here.' }, { word: 'reimburse', context: 'We will reimburse your trip.' }],
    concepts: [{ cardId: 'rn-useeffect', why_vi: 'Quên cleanup' }],
    note_vi: 'Ôn lại mạo từ và cleanup trong useEffect.',
  };
  const r1 = C.applyStudyPlan(null, plan1, { today: '2026-11-28', now: 1000, source: 'Writing email', vocab });
  assert.strictEqual(r1.studyPlan.grammarPriority.length, 1);
  assert.strictEqual(r1.studyPlan.grammarPriority[0].due, '2026-11-28');
  assert.strictEqual(r1.studyPlan.grammarPriority[0].priority, true);
  assert.strictEqual(r1.studyPlan.conceptBoost[0].cardId, 'rn-useeffect');
  assert.strictEqual(r1.studyPlan.conceptBoost[0].boost, 1);
  assert.strictEqual(r1.newWords.length, 1);
  assert.strictEqual(r1.newWords[0].word, 'reimburse');
  assert.strictEqual(r1.studyPlan.history.length, 1);

  // Lặp lại cùng chủ điểm và thẻ -> tăng count và boost
  const r2 = C.applyStudyPlan(r1.studyPlan, { grammar: [{ id: 'bo-sung-mao-tu-a-an-the', why_vi: 'Vẫn thiếu a/an' }], concepts: [{ cardId: 'rn-useeffect', why_vi: 'Chưa rõ deps' }], note_vi: 'Tiếp tục ôn.' }, { today: '2026-11-29', now: 2000, source: 'Phỏng vấn', vocab });
  assert.strictEqual(r2.studyPlan.grammarPriority[0].count, 2);
  assert.strictEqual(r2.studyPlan.conceptBoost[0].boost, 2);
  assert.strictEqual(r2.studyPlan.history.length, 2);

  // pickInterviewCards ưu tiên thẻ có conceptBoost kể cả khi đã từng điểm cao
  const cards = [
    { id: 'rn-a', track: 'rn', concept: 'A' },
    { id: 'rn-useeffect', track: 'rn', concept: 'useEffect' },
    { id: 'rn-b', track: 'rn', concept: 'B' },
    { id: 'js-a', track: 'js', concept: 'JS' },
  ];
  const concepts = { 'rn-useeffect': { last: 4, day: '2026-11-28' }, 'rn-a': { last: 2, day: '2026-11-28' } };
  const picked = C.pickInterviewCards(cards, concepts, r2.studyPlan, 'rn', 2, '2026-11-28', C.rng(1));
  assert.strictEqual(picked.length, 2);
  assert.strictEqual(picked[0].id, 'rn-useeffect');
  assert.strictEqual(picked[1].id, 'rn-b'); // chưa hỏi đứng trước thẻ điểm 2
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

t('ngữ pháp: hộp Leitner ban đầu, cập nhật hộp và danh sách cần ôn ưu tiên mục 8', () => {
  assert.strictEqual(C.grammarInitBox(100), 3);
  assert.strictEqual(C.grammarInitBox(50), 1);
  assert.strictEqual(C.grammarInitBox(null), 1);
  assert.strictEqual(C.grammarInitBox(75), 2);
  assert.strictEqual(C.stripDiacritics('Đảo ngữ & Mạo từ'), 'dao ngu & mao tu');

  const topics = [
    { id: 't1', group: 'Cấu trúc câu', title: 'Mạo từ', rule: 'a/an/the', example: 'An apple.', note: 'Note', level: 50, source: 'sheet' },
    { id: 't2', group: 'Đảo ngữ / nhấn mạnh', title: 'Đảo ngữ', rule: 'Not only + Aux', example: 'Not only is she smart.', note: 'Note', level: 100, source: 'sheet' },
    { id: 't3', group: 'TOEIC S&W', title: 'Email lịch sự', rule: 'Could you please', example: 'Could you please send it?', note: 'Note', level: null, source: 'bo-sung' },
  ];
  const sp = { grammarPriority: [{ id: 't2', why_vi: 'Sai đảo ngữ trong essay' }] };
  const gMap = C.initGrammarState(topics, { t1: { box: 2, due: '2026-11-28', n: 1, ok: 1, lapses: 0 }, t3: { box: 4, due: '2026-12-05', n: 3, ok: 3, lapses: 0 } }, sp, '2026-11-28');
  assert.strictEqual(gMap.t1.box, 2);
  assert.strictEqual(gMap.t2.box, 3);
  assert.strictEqual(gMap.t2.due, '2026-11-28');
  assert.strictEqual(gMap.t2.priority, true);

  // grammarDueList: ưu tiên mục 8 (t2) đứng trước t1 đến hạn thường, không trùng, không gồm t3 chưa đến hạn
  const due = C.grammarDueList(topics, gMap, sp, '2026-11-28');
  assert.deepStrictEqual(due.map(x => x.topic.id), ['t2', 't1']);
  assert.strictEqual(due[0].priority, true);
  assert.strictEqual(due[0].why_vi, 'Sai đảo ngữ trong essay');

  const stats = C.grammarStats(topics, gMap, sp, '2026-11-28');
  assert.strictEqual(stats.total, 3);
  assert.strictEqual(stats.due, 2);
  assert.strictEqual(stats.priorityCount, 1);
  assert.strictEqual(stats.mastered, 1);

  // reviewGrammar: đạt lên hộp + gỡ priority, trượt về hộp 1
  const up = C.reviewGrammar(gMap.t2, true, '2026-11-28');
  assert.strictEqual(up.box, 4);
  assert.strictEqual(up.due, '2026-12-06');
  assert.strictEqual(up.priority, false);
  const down = C.reviewGrammar(up, false, '2026-12-06');
  assert.strictEqual(down.box, 1);
  assert.strictEqual(down.due, '2026-12-07');
  assert.strictEqual(down.lapses, 1);

  // filterGrammarTopics: tìm không dấu, lọc nhóm và chế độ
  assert.deepStrictEqual(C.filterGrammarTopics(topics, { query: 'dao ngu', grammarMap: gMap, studyPlan: sp, today: '2026-11-28' }).map(t => t.id), ['t2']);
  assert.deepStrictEqual(C.filterGrammarTopics(topics, { mode: 'bo-sung', grammarMap: gMap, studyPlan: sp, today: '2026-11-28' }).map(t => t.id), ['t3']);
  assert.deepStrictEqual(C.filterGrammarTopics(topics, { mode: 'mastered', grammarMap: gMap, studyPlan: sp, today: '2026-11-28' }).map(t => t.id), ['t3']);
  assert.deepStrictEqual(C.filterGrammarTopics(topics, { mode: 'due', group: 'Cấu trúc câu', grammarMap: gMap, studyPlan: sp, today: '2026-11-28' }).map(t => t.id), ['t1']);
});

t('ngữ pháp: so khớp viết lại câu và kiểm kho LOCAL_GRAMMAR_SPOT', () => {
  assert.strictEqual(C.matchGrammarRewrite("We don't have enough time.", 'We do not have enough time!'), true);
  assert.strictEqual(C.matchGrammarRewrite("It's not only fast, it's reliable.", ['It is not only fast it is reliable']), true);
  assert.strictEqual(C.matchGrammarRewrite("She can't attend.", 'She cannot attend.'), true);
  assert.strictEqual(C.matchGrammarRewrite('Wrong answer', 'Right answer'), false);

  const fs = require('fs');
  const path = require('path');
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'grammar', 'topics.json'), 'utf8'));
  const validIds = new Set(raw.topics.map(t => t.id));
  assert.ok(C.LOCAL_GRAMMAR_SPOT.length >= 12);
  C.LOCAL_GRAMMAR_SPOT.forEach((it, idx) => {
    assert.ok(validIds.has(it.topicId), 'topicId không tồn tại: ' + it.topicId);
    assert.strictEqual(it.segments.length, 4, 'item ' + idx);
    assert.strictEqual(it.fixes.length, 4, 'item ' + idx);
    assert.strictEqual(new Set(it.fixes.map(x => x.toLowerCase())).size, 4, 'trùng fixes ở item ' + idx);
    assert.ok(it.error_index >= 0 && it.error_index <= 3);
    assert.ok(it.fix_answer >= 0 && it.fix_answer <= 3);
    assert.notStrictEqual(it.fixes[it.fix_answer].toLowerCase(), it.segments[it.error_index].toLowerCase());
  });
});

t('phỏng vấn kiểu mới: mức độ và thang hỏi từng bậc', () => {
  assert.strictEqual(C.interviewLevelConfig().id, 'easy');
  assert.strictEqual(C.interviewLevelConfig('unknown').id, 'easy');
  assert.strictEqual(C.interviewLevelConfig('easy').startStep, 1);
  assert.strictEqual(C.interviewLevelConfig('easy').maxStep, 3);
  assert.strictEqual(C.interviewLevelConfig('medium').startStep, 2);
  assert.strictEqual(C.interviewLevelConfig('hard').startStep, 3);
  assert.strictEqual(C.interviewStepInfo(1).label, 'Định nghĩa');
  assert.strictEqual(C.interviewStepInfo(4).label, 'Tình huống');

  // Mức Dễ đi bậc 1 -> 2 -> 3 và không bao giờ lên bậc 4
  assert.deepStrictEqual(C.nextInterviewStep('easy', 1, 2), { canFollowup: true, nextStep: 2, nextFollowupsLeft: 1 });
  assert.deepStrictEqual(C.nextInterviewStep('easy', 2, 1), { canFollowup: true, nextStep: 3, nextFollowupsLeft: 0 });
  assert.deepStrictEqual(C.nextInterviewStep('easy', 3, 1), { canFollowup: false, nextStep: 3, nextFollowupsLeft: 0 });
  assert.deepStrictEqual(C.nextInterviewStep('easy', 2, 0), { canFollowup: false, nextStep: 2, nextFollowupsLeft: 0 });

  // Mức Vừa và Khó đi tới bậc 4
  assert.deepStrictEqual(C.nextInterviewStep('medium', 2, 2), { canFollowup: true, nextStep: 3, nextFollowupsLeft: 1 });
  assert.deepStrictEqual(C.nextInterviewStep('medium', 3, 1), { canFollowup: true, nextStep: 4, nextFollowupsLeft: 0 });
  assert.deepStrictEqual(C.nextInterviewStep('hard', 3, 2), { canFollowup: true, nextStep: 4, nextFollowupsLeft: 1 });
  assert.deepStrictEqual(C.nextInterviewStep('hard', 4, 1), { canFollowup: true, nextStep: 4, nextFollowupsLeft: 0 });
  assert.deepStrictEqual(C.nextInterviewStep('hard', 4, 0), { canFollowup: false, nextStep: 4, nextFollowupsLeft: 0 });
});

t('tách từ mới (status new) khỏi game ôn tập, hạn mức ngày, đã biết hộp 4 và hoàn tất vào hộp 1', () => {
  const vocab = [
    { id: 'a', word: 'alpha', meaning: 'nghĩa A', pos: 'noun', box: 2, due: '2026-11-28', lapses: 1 },
    { id: 'b', word: 'beta', meaning: 'nghĩa B', pos: 'noun', box: 1, due: '2026-11-27', lapses: 2 },
    { id: 'c', word: 'gamma', meaning: 'nghĩa C', pos: 'noun', box: 4, due: '2026-12-05', lapses: 0 },
    { id: 'd', word: 'delta', meaning: 'nghĩa D', pos: 'noun', box: 3, due: '2026-12-02', lapses: 0 },
    { id: 'n1', word: 'invoice', meaning: '', box: 1, due: '2026-11-28', status: 'new', album: 'TOEIC · 1' },
    { id: 'n2', word: 'warranty', meaning: '', box: 1, due: '2026-11-28', status: 'new', album: 'TOEIC · 1', wantLearn: true },
    { id: 'n3', word: 'the', meaning: '', box: 1, due: '2026-11-28', status: 'new', album: 'Cốt lõi · 1' },
  ];

  assert.strictEqual(C.isNewWord(vocab[4]), true);
  assert.strictEqual(C.isLearnedWord(vocab[0]), true);
  assert.strictEqual(C.isDue(vocab[4], '2026-11-28'), false);
  assert.strictEqual(C.learnedWords(vocab).length, 4);
  assert.strictEqual(C.newWordsList(vocab, 'TOEIC · 1').length, 2);

  // Các hàm ôn tập không bao giờ lấy từ status === 'new'
  assert.deepStrictEqual(C.dueList(vocab, '2026-11-28').map(w => w.id), ['b', 'a']);
  assert.ok(C.pickWords(vocab, '2026-11-28', 10, C.rng(1)).every(w => w.status !== 'new'));
  assert.ok(C.hardWords(vocab, 8).every(w => w.status !== 'new'));
  const mcq = C.localMcq(vocab, vocab[0], C.rng(3));
  assert.ok(!mcq.options.includes('invoice') && !mcq.options.includes('warranty'));

  const vs = C.vocabStats(vocab, '2026-11-28');
  assert.strictEqual(vs.total, 4);
  assert.strictEqual(vs.due, 2);
  assert.strictEqual(vs.newCount, 3);

  // toeicReadiness chỉ tính trên từ đã học (2/4 từ ở hộp >= 3)
  const tr = C.toeicReadiness(vocab, []);
  assert.strictEqual(tr.parts.vocab, 0.5);

  // pickNewWordsForSession ưu tiên từ đã đánh dấu wantLearn (Lướt nhanh album) trước
  const picked = C.pickNewWordsForSession(vocab, 'TOEIC · 1', 2);
  assert.deepStrictEqual(picked.map(w => w.id), ['n2', 'n1']);
  assert.deepStrictEqual(C.pickNewWordsForSession(vocab, 'TOEIC · 1', 2, ['n2']).map(w => w.id), ['n1']);

  // Đã biết rồi -> chuyển thẳng hộp 4 (+8 ngày), không ảnh hưởng hạn mức ngày
  const known = C.markWordKnown(vocab[6], '2026-11-28');
  assert.strictEqual(known.status, 'known');
  assert.strictEqual(known.box, 4);
  assert.strictEqual(known.due, '2026-12-06');
  assert.strictEqual(C.isNewWord(known), false);

  // Hoàn tất học từ mới -> vào hộp 1, hẹn ôn ngày mai, lưu thông tin thẻ học
  const card = {
    wordId: 'n2', word: 'warranty', ipa: '/ˈwɔːr.ən.ti/', pos: 'noun',
    meaning_vi: 'giấy bảo hành', definition_en: 'a written guarantee',
    mnemonic_vi: 'Nghe như "bảo đảm hàng hóa"', etymology_vi: '',
    word_family: [{ pos: 'verb', word: 'warrant', meaning_vi: 'bảo đảm' }],
    collocations: [{ en: 'extended warranty', vi: 'bảo hành mở rộng' }],
    examples: [{ en: 'This laptop has a two-year warranty.', vi: 'Laptop này bảo hành 2 năm.' }],
    synonyms: ['guarantee'], antonyms: [],
    distractors_vi: ['hóa đơn', 'tiền đặt cọc', 'biên lai'],
    check_fill: { sentence: 'The phone is still under ____.', options: ['warranty', 'invoice', 'refund', 'receipt'], answer: 0, explain_vi: 'under warranty = còn bảo hành.' },
  };
  const doneW = C.completeNewWord(vocab[5], card, '2026-11-28');
  assert.strictEqual(doneW.status, 'learning');
  assert.strictEqual(doneW.box, 1);
  assert.strictEqual(doneW.due, '2026-11-29');
  assert.strictEqual(doneW.meaning, 'giấy bảo hành');
  assert.strictEqual(doneW.wantLearn, undefined);

  // Hạn mức từ mới mỗi ngày
  assert.deepStrictEqual(C.dailyNewQuota({ newLearned: 3 }, 10), { limit: 10, learned: 3, remaining: 7 });
  assert.deepStrictEqual(C.dailyNewQuota({ newLearned: 12 }, 10), { limit: 10, learned: 12, remaining: 0 });
  const ns = C.newVocabStats(vocab, { newLearned: 4 }, 10);
  assert.strictEqual(ns.pending, 3);
  assert.strictEqual(ns.wantLearn, 1);
  assert.strictEqual(ns.quota.remaining, 6);

  // Đoán nghĩa, tô sáng từ và ôn trộn lẫn cuối lượt
  const gOpts = C.buildGuessOptions(card, 'step2');
  assert.strictEqual(gOpts.options.length, 4);
  assert.strictEqual(gOpts.options[gOpts.answer], 'giấy bảo hành');
  assert.strictEqual(C.matchNewWordGuess('bao hanh', 'giấy bảo hành'), true);
  assert.strictEqual(C.matchNewWordGuess('du lịch', 'giấy bảo hành'), false);

  const hl = C.splitHighlight('We retained our best clients.', 'retain');
  assert.ok(hl.some(s => s.hit && s.text.toLowerCase() === 'retained'));

  const mix = C.buildNewWordMixQuestions([{ wordObj: vocab[5], card }], vocab, C.rng(5));
  assert.ok(mix.length >= 1);
  mix.forEach(q => {
    assert.strictEqual(q.options.length, 4);
    assert.ok(q.answer >= 0 && q.answer <= 3);
  });
});

t('DSA nộp code: so sánh sâu, ListNode/TreeNode, phán quyết, lọc và thống kê', () => {
  assert.strictEqual(C.dsaDeepEqual([1, [2, 3]], [1, [2, 3]]), true);
  assert.strictEqual(C.dsaCompare([1, 0], [0, 1], 'unordered'), true);
  assert.strictEqual(C.dsaCompare([['b', 'a'], ['c']], [['c'], ['a', 'b']], 'unordered-2d'), true);
  assert.deepStrictEqual(C.listToArray(C.arrayToList([10, 20, 30])), [10, 20, 30]);
  assert.deepStrictEqual(C.treeToArray(C.arrayToTree([3, 9, 20, null, null, 15, 7])), [3, 9, 20, null, null, 15, 7]);
  assert.strictEqual(C.dsaVerdict([{ passed: true }, { passed: true }], false, ''), 'Accepted');
  assert.strictEqual(C.dsaVerdict([{ passed: true }, { passed: false, status: 'WA' }], false, ''), 'Wrong Answer');
  assert.strictEqual(C.dsaVerdict([{ passed: false, status: 'RE' }], false, ''), 'Runtime Error');
  assert.strictEqual(C.dsaVerdict([], true, ''), 'Time Limit');
  assert.strictEqual(C.dsaShouldTriggerReview('Accepted', 0).trigger, true);
  assert.strictEqual(C.dsaShouldTriggerReview('Wrong Answer', 2).trigger, false);
  assert.strictEqual(C.dsaShouldTriggerReview('Wrong Answer', 3).trigger, true);

  const sp = C.applyStudyPlan(null, { dsa: [{ id: 'two-sum', title: 'Two Sum', why_vi: 'Chưa tối ưu O(n)' }], note_vi: 'Ôn Hash Map.' }, { today: '2026-11-28', now: 100, source: 'DSA' });
  assert.strictEqual(sp.studyPlan.dsaPriority.length, 1);
  assert.strictEqual(sp.studyPlan.dsaPriority[0].id, 'two-sum');
});

t('Lộ trình & Kotlin (mục 7): không khóa track theo ngày, tính tiến độ, làm nổi tới hạn, tick mốc và 3 phần module', () => {
  const rm = {
    tracks: [
      { id: 't1', start: '2026-11-28', end: '2026-12-25', milestones: [{ id: 'm1', title: 'M1' }, { id: 'm2', title: 'M2' }] },
      { id: 't2', start: '2027-02-01', end: '2027-02-28', milestones: [{ id: 'm3', title: 'M3' }] },
      { id: 't3', start: '2026-11-01', end: '2026-11-20', milestones: [{ id: 'm4', title: 'M4' }] },
    ],
  };
  let doneMap = {};
  const ov0 = C.roadmapOverview(rm, doneMap, '2026-11-28');
  assert.strictEqual(ov0.totalMilestones, 4);
  assert.strictEqual(ov0.doneMilestones, 0);
  // Mọi track đều unlocked = true kể cả track tháng 2/2027
  ov0.tracks.forEach(x => assert.strictEqual(x.status.unlocked, true));
  assert.strictEqual(ov0.tracks[0].status.state, 'due_soon');
  assert.strictEqual(ov0.tracks[0].status.highlight, true);
  assert.strictEqual(ov0.tracks[1].status.state, 'open');
  assert.strictEqual(ov0.tracks[1].status.highlight, false);
  assert.strictEqual(ov0.tracks[2].status.state, 'overdue');
  assert.strictEqual(ov0.tracks[2].status.highlight, true);

  // Toggle tick mốc và bỏ tick
  const tgl1 = C.toggleRoadmapItem(doneMap, 'm1', '2026-11-28');
  assert.strictEqual(tgl1.done, true);
  assert.strictEqual(tgl1.doneMap.m1, '2026-11-28');
  const tgl2 = C.toggleRoadmapItem(tgl1.doneMap, 'm2', '2026-11-28');
  const st1 = C.roadmapTrackStatus(rm.tracks[0], tgl2.doneMap, '2026-11-28');
  assert.strictEqual(st1.state, 'completed');
  assert.strictEqual(st1.highlight, false);
  const untgl = C.toggleRoadmapItem(tgl2.doneMap, 'm1', '2026-11-28');
  assert.strictEqual(untgl.done, false);
  assert.strictEqual(untgl.doneMap.m1, undefined);

  // Tiến độ 3 phần của module Kotlin
  assert.deepStrictEqual(C.kotlinModuleProgress('kt-m01-basics', {}), { lesson: false, quiz: false, code: false, count: 0, complete: false });
  assert.deepStrictEqual(
    C.kotlinModuleProgress('kt-m01-basics', { 'kt-m01-basics': { lessonDone: true, quizDone: true, codeDone: true } }),
    { lesson: true, quiz: true, code: true, count: 3, complete: true }
  );
  assert.ok(C.LOCAL_KOTLIN_QUIZ.length >= 12);
});

t('Đợt F — Phỏng vấn bền vững: tạo chỉ lưu cardId, cập nhật từng bước, khôi phục, phát hiện lượt AI bị ngắt', () => {
  const fullCards = [
    { id: 'rn-flatlist', track: 'rn', concept: 'FlatList', summary: 'Danh sách ảo', key_points: ['windowSize'], pitfalls: ['index key'], sources: ['https://reactnative.dev'] },
    { id: 'rn-useeffect', track: 'rn', concept: 'useEffect', summary: 'Side effects', key_points: ['cleanup'], pitfalls: ['stale closure'], sources: ['https://react.dev'] },
  ];
  assert.strictEqual(C.hasActiveInterview(null), false);
  assert.strictEqual(C.hasActiveInterview({ items: [] }), false);

  let s = C.ivCreateSession({ track: 'rn', level: 'easy', lang: 'vi', mode: 'type' }, fullCards, { id: 'iv1', now: 1000 });
  assert.strictEqual(C.hasActiveInterview(s), true);
  assert.strictEqual(s.items.length, 2);
  // Chỉ lưu cardId, không chép cả thẻ kiến thức
  assert.strictEqual(s.items[0].cardId, 'rn-flatlist');
  assert.strictEqual(s.items[0].card, undefined);
  assert.strictEqual(s.items[0].summary, undefined);
  assert.strictEqual(s.items[0].key_points, undefined);
  assert.strictEqual(s.items[0].concept, undefined);

  // Dự án của bạn: giữ concept ngắn (tên file + dòng), không lưu code hay object card
  const projSess = C.ivCreateSession({ track: 'project', level: 'medium', lang: 'vi', mode: 'type' }, [
    { id: 'project:room.ts#0', track: 'project', concept: 'room.ts · dòng 1–200', code: 'SECRET_CODE' },
  ], { id: 'ivp', now: 1000 });
  assert.strictEqual(projSess.items[0].cardId, 'project:room.ts#0');
  assert.strictEqual(projSess.items[0].concept, 'room.ts · dòng 1–200');
  assert.strictEqual(projSess.items[0].code, undefined);

  // Đang chờ ask nhưng tải lại trang (live.main = false) -> phát hiện interrupted ask
  s = C.ivSetPending(s, { type: 'ask', qIndex: 0, startedAt: 1100 }, 1100);
  assert.strictEqual(C.ivDetectPending(s, { main: true }).main.status, 'waiting');
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.status, 'interrupted');
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.pending.type, 'ask');

  // Nhận câu hỏi + gõ nháp ô nhập
  s = C.ivApplyAsk(s, 0, 'FlatList khác ScrollView ở điểm nào?', 1200);
  assert.strictEqual(s.pending, null);
  assert.strictEqual(s.items[0].state, 'answer');
  assert.strictEqual(s.items[0].turns.length, 1);
  s = C.ivSetDraft(s, 'draft', 'FlatList chỉ render các phần tử đang thấy', 1300);
  assert.strictEqual(s.draft, 'FlatList chỉ render các phần tử đang thấy');

  // Gửi câu trả lời -> xóa draft, đặt pending reply, phát hiện interrupted nếu reload giữa chừng
  s = C.ivApplyCandidateAnswer(s, 0, 'FlatList ảo hóa danh sách nên đỡ tốn RAM.', { forceDone: false }, 1400);
  assert.strictEqual(s.draft, '');
  assert.strictEqual(s.items[0].state, 'wait');
  assert.strictEqual(s.pending.type, 'reply');
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.status, 'interrupted');
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.pending.forceDone, false);

  // AI hỏi vặn (bậc 1 -> bậc 2, followupsLeft 2 -> 1)
  const rFollow = C.ivApplyReply(s, 0, { feedback: 'Đúng ý chính!', action: 'followup', followup: 'Vì sao không nên dùng index làm keyExtractor?' }, false, 1500);
  s = rFollow.active;
  assert.strictEqual(rFollow.finishedQuestion, false);
  assert.strictEqual(rFollow.shouldCountQuest, false);
  assert.strictEqual(s.items[0].step, 2);
  assert.strictEqual(s.items[0].followupsLeft, 1);
  assert.strictEqual(s.items[0].state, 'answer');

  // Gửi câu trả lời thứ 2 (chốt câu sớm forceDone = true) -> nhận review, kích hoạt tính nhiệm vụ câu đầu tiên
  s = C.ivApplyCandidateAnswer(s, 0, 'Khi thêm/xóa phần tử đầu danh sách, index đổi làm sai state.', { forceDone: true }, 1600);
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.pending.forceDone, true);
  const rDone = C.ivApplyReply(s, 0, {
    feedback: 'Chuẩn rồi!',
    action: 'done',
    review: { score: 4, good: 'Hiểu đúng bản chất tái sử dụng cell.', missing: 'Nêu thêm ổn định ID.', rewrite: 'Dùng id duy nhất thay vì index.', model_answer: 'Key ổn định giúp React đối chiếu đúng item.' },
  }, true, 1700);
  s = rDone.active;
  assert.strictEqual(rDone.finishedQuestion, true);
  assert.strictEqual(rDone.shouldCountQuest, true);
  assert.strictEqual(s.items[0].state, 'next');
  assert.strictEqual(s.items[0].review.score, 4);
  s = C.ivMarkQuestCounted(s, 1700);

  // Mở khung Bàn luận thêm, gõ nháp, gửi câu hỏi, bị ngắt reload, rồi nhận câu trả lời
  s = C.ivSetDiscussing(s, 0, true, false, 1800);
  s = C.ivSetDraft(s, 'discussDraft', 'getItemLayout dùng khi nào?', 1850);
  assert.strictEqual(s.items[0].discussing, true);
  assert.strictEqual(s.discussDraft, 'getItemLayout dùng khi nào?');
  s = C.ivAddDiscussUser(s, 0, 'getItemLayout dùng khi nào?', 1900);
  assert.strictEqual(s.discussDraft, '');
  assert.strictEqual(C.ivDetectPending(s, { main: false, discuss: true }).discuss.status, 'waiting');
  assert.strictEqual(C.ivDetectPending(s, { main: false, discuss: false }).discuss.status, 'interrupted');
  s = C.ivSetDiscussPending(s, 0, { startedAt: 1900, error: 'Hết lượt', errorCode: 'het_luot' }, 1950);
  assert.strictEqual(C.ivDetectPending(s, { main: false, discuss: false }).discuss.status, 'error');
  assert.strictEqual(C.ivDetectPending(s, { main: false, discuss: false }).discuss.errorCode, 'het_luot');
  s = C.ivApplyDiscussReply(s, 0, { reply: 'Dùng khi mọi item có chiều cao cố định.', follow_hint: 'Xem thêm windowSize?' }, 2000);
  assert.strictEqual(C.ivDetectPending(s, { main: false, discuss: false }).discuss, null);
  assert.strictEqual(s.items[0].discuss.length, 2);

  // Khôi phục lại từ JSON đã lưu (mô phỏng tải lại trang)
  const rawFromDisk = JSON.parse(JSON.stringify(s));
  const restored = C.ivRestoreSession(rawFromDisk, id => fullCards.find(c => c.id === id));
  assert.strictEqual(restored.active.items[0].discussing, true);
  assert.strictEqual(restored.active.items[0].discuss.length, 2);
  assert.strictEqual(restored.cards[0].concept, 'FlatList');

  // Chuyển sang câu 2 rồi chuyển tiếp sang tổng kết
  const adv1 = C.ivAdvanceQuestion(s, 2100);
  s = adv1.active;
  assert.strictEqual(adv1.readyToSummarize, false);
  assert.strictEqual(s.i, 1);
  assert.strictEqual(s.items[0].discussing, false);
  assert.strictEqual(s.items[1].state, 'asking');
  // Câu 2 chưa có turns và pending null -> structural check vẫn biết cần hỏi lại AI cho ask
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.status, 'interrupted');
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.pending.type, 'ask');
  assert.strictEqual(C.ivDetectPending(s, { main: false }).main.pending.qIndex, 1);

  // Tiến độ & kết thúc sớm (chỉ mới trả lời 1/2 câu)
  const prog = C.ivProgressInfo(s);
  assert.strictEqual(prog.current, 2);
  assert.strictEqual(prog.total, 2);
  assert.strictEqual(prog.answeredCount, 1);
  assert.strictEqual(prog.canSummarize, true);
  assert.strictEqual(C.ivItemsForSummary(s).length, 1);

  // Bỏ buổi -> lưu lịch sử với status 'abandoned' kèm hội thoại & bàn luận
  const abandoned = C.ivToAbandonedRecord(s, 2200);
  assert.strictEqual(abandoned.status, 'abandoned');
  assert.strictEqual(abandoned.avg, null);
  assert.strictEqual(abandoned.summary, null);
  assert.strictEqual(abandoned.answeredCount, 1);
  assert.strictEqual(abandoned.items[0].review.score, 4);
  assert.strictEqual(abandoned.items[0].discuss.length, 2);

  // Hoàn tất tổng kết (1 câu đã trả lời) -> lưu completed kèm review & discuss
  const completed = C.ivToCompletedRecord(s, {
    overall: 'Bạn nắm tốt FlatList.',
    items: [{ cardId: 'rn-flatlist', score: 4, good: 'Tốt', missing: 'Thêm windowSize', model_answer: 'Mẫu' }],
  }, 2300);
  assert.strictEqual(completed.avg, 4);
  assert.strictEqual(completed.record.status, 'completed');
  assert.strictEqual(completed.record.items.length, 1);
  assert.strictEqual(completed.record.items[0].cardId, 'rn-flatlist');
  assert.strictEqual(completed.record.items[0].discuss.length, 2);
});

t('Đợt F — Lưu nháp Writing: còn hạn, hết giờ theo giờ thật, kẹp thời gian và xóa nháp', () => {
  const emailItem = { topic: 'Reschedule meeting', directions: 'Ask two questions', email: { from: 'A', to: 'B', subject: 'Hi', sent: 'Mon', body: 'Hello' } };
  const essayItem = { topic: 'Remote work', question: 'Do you agree?' };
  const t0 = 1764300000000;

  assert.strictEqual(C.writeDraftStatus(null, t0).exists, false);

  let dEmail = C.writeDraftCreate('w_email', emailItem, { startedAt: t0, now: t0 });
  assert.strictEqual(dEmail.minutes, 10);
  dEmail = C.writeDraftUpdate(dEmail, 'Dear Mr. Smith, I would like to reschedule our meeting.', t0 + 180000);

  // Sau 3 phút: còn 7 phút, chưa hết giờ
  const st3 = C.writeDraftStatus(dEmail, t0 + 180000);
  assert.strictEqual(st3.exists, true);
  assert.strictEqual(st3.expired, false);
  assert.strictEqual(st3.leftMs, 7 * 60000);
  assert.strictEqual(st3.elapsedSec, 180);
  assert.strictEqual(st3.words, 10);

  // Đúng 10 phút: đã hết giờ
  const st10 = C.writeDraftStatus(dEmail, t0 + 10 * 60000);
  assert.strictEqual(st10.expired, true);
  assert.strictEqual(st10.leftMs, 0);
  assert.strictEqual(st10.elapsedSec, 600);

  // Qua 2 tiếng mới quay lại: vẫn hết giờ và elapsedSec kẹp tối đa bằng thời lượng thi (600s)
  const stLate = C.writeDraftStatus(dEmail, t0 + 120 * 60000);
  assert.strictEqual(stLate.expired, true);
  assert.strictEqual(stLate.leftMs, 0);
  assert.strictEqual(stLate.elapsedSec, 600);

  // Quản lý map nhiều nháp (w_email & w_essay) và xóa riêng từng kind khi nộp xong
  let map = C.writeDraftSet({}, 'w_email', dEmail);
  const dEssay = C.writeDraftCreate('w_essay', essayItem, { startedAt: t0 + 60000, now: t0 + 240000, answer: 'In my opinion remote work improves productivity.' });
  map = C.writeDraftSet(map, 'w_essay', dEssay);
  const list = C.writeDraftList(map, t0 + 300000);
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[0].kind, 'w_essay'); // updatedAt mới hơn đứng trước
  assert.strictEqual(list[0].status.expired, false);
  assert.strictEqual(list[0].status.minutes, 30);

  map = C.writeDraftClear(map, 'w_email');
  assert.strictEqual(map.w_email, undefined);
  assert.ok(map.w_essay);
});

console.log(pass + ' test đạt');
