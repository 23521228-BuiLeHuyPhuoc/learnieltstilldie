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
  // planV 3: Phỏng vấn và DSA là bước riêng mỗi ngày; chưa tới ngày project nên không có bước 'job'; chưa có mục cũ nên chưa có Ôn tập
  assert.deepStrictEqual(plan1.map(s => s.id), ['review', 'new', 'grammar', 'ielts', 'speaking', 'writing', 'thesis', 'kotlin', 'job-iv', 'job-dsa']);
  const byId = Object.fromEntries(plan1.map(s => [s.id, s]));
  // planV 4: ôn được dùng tới 30 phút (180 lượt), còn lại dành cho từ mới
  assert.strictEqual(byId.review.target, 134);
  assert.strictEqual(byId.review.kind, 'vocab');
  assert.strictEqual(byId.review.group, 'toeic');
  assert.ok(byId.review.detail.includes('Ôn hết 134 từ đang học'), byId.review.detail);
  assert.strictEqual(byId.review.minutes, 22);

  assert.strictEqual(byId.new.target, 6); // chưa đo được tỉ lệ nhớ → 80% → 10 từ/30 phút, nhưng ôn chiếm 22 phút nên còn chỗ cho 6
  assert.strictEqual(byId.new.kind, 'vocab_new');
  assert.strictEqual(byId.new.minutes, 7);
  assert.ok(byId.new.detail.includes('còn chỗ cho 6 từ'), byId.new.detail);

  assert.strictEqual(byId.grammar.target, 2); // ceil(48 / 27) = 2
  assert.strictEqual(byId.grammar.href, '#/ngu-phap/tiep-theo');
  assert.strictEqual(byId.grammar.minutes, 16);

  assert.strictEqual(byId.speaking.target, 2); // ceil(30 / 27) = 2
  assert.strictEqual(byId.speaking.href, '#/speaking/tiep-theo');
  assert.strictEqual(byId.speaking.suggestedKind, 's_q12'); // hòa 0 hết -> ưu tiên s_q12
  assert.strictEqual(byId.speaking.minutes, 16);

  assert.strictEqual(byId.writing.target, 1); // ceil(19 / 27) = 1
  assert.strictEqual(byId.writing.href, '#/writing/tiep-theo');
  assert.strictEqual(byId.writing.suggestedKind, 'w_q15'); // đã làm 1 w_email, 0 w_q15 -> gợi ý w_q15 (8 phút)
  assert.strictEqual(byId.writing.minutes, 8);

  assert.strictEqual(byId.thesis.target, 2); // (40*60 - 50) / (50 * 33) = 1.424 -> 2 phiên
  assert.strictEqual(byId.thesis.href, '#/khoa-luan');
  assert.strictEqual(byId.thesis.group, 'thesis');
  assert.strictEqual(byId.thesis.minutes, 100);

  assert.strictEqual(byId.kotlin.kind, 'kotlin');
  assert.strictEqual(byId.kotlin.group, 'job');
  assert.strictEqual(byId.kotlin.label, 'Kotlin: học 2 bài');
  assert.strictEqual(byId.kotlin.href, '#/kotlin/tiep-theo');
  assert.strictEqual(byId.kotlin.minutes, 40);
  assert.strictEqual(byId.kotlin.target, 2);

  assert.strictEqual(byId['job-iv'].kind, 'interview');
  assert.strictEqual(byId['job-iv'].target, 3);
  assert.strictEqual(byId['job-iv'].group, 'job');
  assert.strictEqual(byId['job-dsa'].kind, 'dsa');
  assert.strictEqual(byId['job-dsa'].target, 1);

  // planSummary: tổng phút học không tính khóa luận
  const sum1 = C.planSummary(plan1);
  assert.strictEqual(sum1.totalSteps, 10);
  // Bước IELTS (16/12/2026): 1 đề, chưa có điểm Reading nên gợi ý Reading, 60 + 10 phút
  assert.strictEqual(byId.ielts.kind, 'ielts');
  assert.strictEqual(byId.ielts.href, '#/ielts/tiep-theo');
  assert.strictEqual(byId.ielts.suggestedKind, 'reading');
  assert.strictEqual(byId.ielts.minutes, 70);
  assert.ok(byId.ielts.detail.includes('chưa có điểm Reading'), byId.ielts.detail);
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
  assert.strictEqual(rev250.target, 180);   // planV 4: ôn hết 30 phút
  assert.ok(rev250.detail.includes('180 của 250'), rev250.detail);
  assert.ok(rev250.detail.includes('chiếm hết 30 phút'), rev250.detail);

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

  // 4. Dạng Speaking gợi ý = dạng làm ít nhất (theo thứ tự s_q12, s_q34, s_q57, s_q810, s_q11 khi hòa)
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
  assert.strictEqual(planSp.find(s => s.id === 'speaking').href, '#/speaking/tiep-theo');
  assert.strictEqual(planSp.find(s => s.id === 'speaking').suggestedKind, 's_q34');
  assert.ok(!planSp.some(s => s.id === 'thesis')); // đã đủ giờ khóa luận
  const planSp2 = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: {
      attempts: [{ kind: 's_q12' }, { kind: 's_q34' }, { kind: 's_q57' }, { kind: 's_q11' }, { kind: 'w_q15' }, { kind: 'w_email' }],
      thesis: [{ t: 1, min: 2400 }],
      grammar: {},
      studyPlan: C.blankStudyPlan(),
    },
    grammarTopics: [],
    roadmap,
    settings: baseSettings,
  });
  assert.strictEqual(planSp2.find(s => s.id === 'speaking').href, '#/speaking/tiep-theo');
  assert.strictEqual(planSp2.find(s => s.id === 'speaking').suggestedKind, 's_q810');
  assert.strictEqual(planSp2.find(s => s.id === 'writing').href, '#/writing/tiep-theo');
  assert.strictEqual(planSp2.find(s => s.id === 'writing').suggestedKind, 'w_essay');
  assert.strictEqual(planSp2.find(s => s.id === 'writing').minutes, 30);

  // 5. Phỏng vấn + DSA có mỗi ngày; bước job chỉ xoay project theo ngày gợi ý / earlyTracks; tắt track và lỗi mục 8
  for (let d = 0; d < 14; d++) {
    const dayStr = C.addDays('2026-11-28', d);
    const p = C.dailyPlan(dayStr, { vocab: [], state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() }, roadmap, settings: baseSettings });
    assert.ok(p.some(s => s.id === 'job-iv') && p.some(s => s.id === 'job-dsa'), 'Ngày ' + dayStr + ' thiếu Phỏng vấn/DSA');
    const job = p.find(s => s.id === 'job');
    assert.ok(!job || job.kind === 'project_rn' || job.kind === 'project_kt', 'Ngày ' + dayStr + ' bước job không được ra ' + (job && job.kind));
    if (dayStr < '2026-12-26') assert.ok(!job, 'Chưa tới ngày project ' + dayStr);
  }
  const dec26 = C.dailyPlan('2026-12-26', { vocab: [], state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() }, roadmap, settings: baseSettings });
  assert.strictEqual(dec26.find(s => s.id === 'job').kind, 'project_rn');

  // earlyTracks = true -> ngày 28/11 bước job có thể ra project_rn / project_kt, KHÔNG chọn kotlin (kotlin là bước riêng)
  const earlySeen = new Set();
  for (let d = 0; d < 10; d++) {
    const dayStr = C.addDays('2026-11-28', d);
    const p = C.dailyPlan(dayStr, { vocab: [], state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() }, roadmap, settings: Object.assign({}, baseSettings, { earlyTracks: true }) });
    assert.ok(p.some(s => s.id === 'kotlin'));
    earlySeen.add(p.find(s => s.id === 'job').kind);
  }
  assert.ok(!earlySeen.has('kotlin') && earlySeen.has('project_rn') && earlySeen.has('project_kt'));

  // Ngày 05/01/2027 (trước project_kt 01/02/2027): bước job có project_rn, không có kotlin (vì đã tách bước riêng) và chưa có project_kt
  const janPool = C.eligibleJobKinds('2027-01-05', { roadmap, settings: baseSettings });
  assert.ok(!janPool.includes('kotlin') && janPool.includes('project_rn') && !janPool.includes('project_kt'));
  const ktOff = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: { attempts: [], thesis: [], studyPlan: C.blankStudyPlan() },
    roadmap,
    settings: Object.assign({}, baseSettings, { enabledTracks: { kotlin: false } }),
  });
  assert.ok(!ktOff.some(s => s.id === 'kotlin'));

  // Track tắt thì không ra; ưu tiên mục có nhiều lỗi trong studyPlan
  const noDsa = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: { attempts: [], thesis: [], studyPlan: { dsaPriority: [{ id: 'two-sum' }, { id: 'a' }], conceptBoost: [] } },
    roadmap,
    settings: Object.assign({}, baseSettings, { enabledTracks: { dsa: false } }),
  });
  assert.ok(!noDsa.some(s => s.kind === 'dsa'));
  assert.strictEqual(noDsa.find(s => s.id === 'job-iv').kind, 'interview');

  const dsaErr = C.dailyPlan('2026-11-28', {
    vocab: [],
    state: { attempts: [], thesis: [], studyPlan: { dsaPriority: [{ id: 'two-sum' }], conceptBoost: [] } },
    roadmap,
    settings: baseSettings,
  });
  assert.ok(dsaErr.find(s => s.id === 'job-dsa').detail.includes('1 bài cần củng cố'));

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
  dayV2 = C.applyEvent(dayV2, 'vocab_new', 6).day;   // planV 4: 134 từ đến hạn → còn chỗ cho 6 từ mới
  assert.strictEqual(dayV2.quests.find(q => q.id === 'review').progress, 10);
  assert.strictEqual(dayV2.quests.find(q => q.id === 'new').progress, 6);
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
  assert.strictEqual(upgraded.planV, C.PLAN_V);
  assert.strictEqual(upgraded.quests.find(q => q.id === 'review').progress, 10);
  assert.ok(!upgraded.quests.find(q => q.id === 'review').done);
  assert.strictEqual(upgraded.quests.find(q => q.id === 'speaking').progress, 1);
  assert.ok(!upgraded.quests.find(q => q.id === 'speaking').done); // target mới là 2
  assert.strictEqual(upgraded.quests.find(q => q.id === 'thesis').progress, 1);
  // Phỏng vấn đã trả lời 1 câu ở ngày cũ: giữ sang bước Phỏng vấn riêng (chỉ tiêu mới 3 câu)
  assert.strictEqual(upgraded.quests.find(q => q.id === 'job-iv').progress, 1);
  assert.ok(!upgraded.quests.find(q => q.id === 'job-iv').done);
  assert.ok(!upgraded.quests.some(q => q.id === 'job'));

  // Ngày cũ đã xong một project mà bước job mới là project khác: giữ project cũ, không mất dấu "đã xong"
  const freshProj = C.dailyPlan('2026-11-28', { vocab: [], state: { attempts: [], thesis: [] }, roadmap, settings: Object.assign({}, baseSettings, { earlyTracks: true }) });
  const newProjKind = freshProj.find(q => q.id === 'job').kind;
  const otherProj = newProjKind === 'project_rn' ? 'project_kt' : 'project_rn';
  const upKeepJob = C.upgradeDayPlan(
    { quests: [{ id: 'focus', kind: otherProj, label: 'Project cũ', target: 1, progress: 1, done: true, href: '#/lo-trinh/x' }] },
    freshProj
  );
  const keptJob = upKeepJob.quests.find(q => q.id === 'job');
  assert.strictEqual(keptJob.kind, otherProj);
  assert.strictEqual(keptJob.done, true);
  assert.strictEqual(keptJob.href, '#/lo-trinh/x');

  // Kẹp theo target khi target mới nhỏ hơn progress cũ
  const upClamped = C.upgradeDayPlan(
    { quests: [{ id: 'vocab', kind: 'vocab', target: 20, progress: 15 }] },
    [{ id: 'review', kind: 'vocab', target: 8, progress: 0, xp: 25, href: '#/tu-vung' }]
  );
  assert.strictEqual(upClamped.quests[0].progress, 8);
  assert.strictEqual(upClamped.quests[0].done, true);

  // 4. rerollQuest: job, speaking, writing, và bước bản nhẹ (chỉ 1 lần/ngày)
  const ctx28 = { vocab: makeVocab(134), state: { attempts: [], thesis: [] }, roadmap, settings: baseSettings, today: '2026-11-28' };
  // Bước job (project) chỉ đổi sang project khác, không trùng bước Phỏng vấn/DSA riêng
  const ctxEarly = Object.assign({}, ctx28, { settings: Object.assign({}, baseSettings, { earlyTracks: true }) });
  const dJob = { planV: C.PLAN_V, quests: C.dailyPlan('2026-11-28', ctxEarly), rerolled: false, full: false };
  const oldJobKind = dJob.quests.find(q => q.id === 'job').kind;
  const rJob = C.rerollQuest(dJob, 'job', ctxEarly);
  const newJobKind = rJob.quests.find(q => q.id === 'job').kind;
  assert.ok(rJob.rerolled);
  assert.notStrictEqual(newJobKind, oldJobKind);
  assert.ok(newJobKind === 'project_rn' || newJobKind === 'project_kt');
  assert.strictEqual(rJob.quests.filter(q => q.kind === 'interview').length, 1);
  // Lần đổi thứ 2 trong ngày bị bỏ qua
  assert.strictEqual(C.rerollQuest(rJob, 'review', ctx28).quests.find(q => q.id === 'review').target, 134);   // planV 4: 134 từ vừa trong 30 phút

  // Đổi Speaking -> sang dạng kế tiếp (s_q12 -> s_q34)
  const dSp = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  const rSp = C.rerollQuest(dSp, 'speaking', ctx28);
  assert.strictEqual(rSp.quests.find(q => q.id === 'speaking').suggestedKind, 's_q34');
  assert.strictEqual(rSp.quests.find(q => q.id === 'speaking').href, '#/toeic/s_q34');

  // Đổi Writing -> w_q15 (8p) -> w_email (12p) -> w_essay (30p)
  const dWr = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  assert.strictEqual(dWr.quests.find(q => q.id === 'writing').suggestedKind, 'w_q15');
  assert.strictEqual(dWr.quests.find(q => q.id === 'writing').minutes, 8);
  const rWr = C.rerollQuest(dWr, 'writing', ctx28);
  assert.strictEqual(rWr.quests.find(q => q.id === 'writing').suggestedKind, 'w_email');
  assert.strictEqual(rWr.quests.find(q => q.id === 'writing').minutes, 12);
  const rWr2 = C.rerollQuest(Object.assign({}, rWr, { rerolled: false }), 'writing', ctx28);
  assert.strictEqual(rWr2.quests.find(q => q.id === 'writing').suggestedKind, 'w_essay');
  assert.strictEqual(rWr2.quests.find(q => q.id === 'writing').minutes, 30);

  // Bước khác -> "bản nhẹ" (target giảm một nửa, tối thiểu 1, label thêm "(bản nhẹ)")
  const dLight = { planV: 2, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false };
  const rLight = C.rerollQuest(dLight, 'review', ctx28);
  const revL = rLight.quests.find(q => q.id === 'review');
  assert.strictEqual(revL.target, 67);   // planV 4: 134 → 67
  assert.ok(revL.label.includes('(bản nhẹ)'));
  assert.strictEqual(revL.minutes, 11);
  // Kotlin 2 bài -> bản nhẹ 1 bài, nhãn đúng số mới
  const rKt = C.rerollQuest({ planV: C.PLAN_V, quests: C.dailyPlan('2026-11-28', ctx28), rerolled: false, full: false }, 'kotlin', ctx28);
  assert.strictEqual(rKt.quests.find(q => q.id === 'kotlin').target, 1);
  assert.strictEqual(rKt.quests.find(q => q.id === 'kotlin').label, 'Kotlin: học 1 bài (bản nhẹ)');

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

t('setWordBox: tự chuyển hộp, đặt lại ngày ôn, giữ số lần ôn; từ đã biết xuống hộp thấp thành đang học', () => {
  const w = { id: 'a', word: 'abandon', box: 4, due: '2026-12-09', n: 7, ok: 5, lapses: 2, status: 'learning' };
  const b1 = C.setWordBox(w, 1, '2026-12-01');
  assert.strictEqual(b1.box, 1);
  assert.strictEqual(b1.due, '2026-12-01'); // hộp 1: ôn ngay hôm nay
  assert.strictEqual(b1.boxSetAt, '2026-12-01');
  assert.deepStrictEqual([b1.n, b1.ok, b1.lapses], [7, 5, 2]);
  assert.strictEqual(w.box, 4); // không sửa đối tượng gốc
  assert.strictEqual(C.setWordBox(w, 3, '2026-12-01').due, '2026-12-05'); // hộp 3: 4 ngày
  assert.strictEqual(C.setWordBox(w, 5, '2026-12-01').due, '2026-12-17'); // hộp 5: 16 ngày
  assert.strictEqual(C.setWordBox(w, 9, '2026-12-01').box, 5);
  assert.strictEqual(C.setWordBox(w, 0, '2026-12-01').box, 1);
  const known = { id: 'k', word: 'the', box: 4, due: '2026-12-06', status: 'known' };
  assert.strictEqual(C.setWordBox(known, 2, '2026-12-01').status, 'learning');
  assert.strictEqual(C.setWordBox(known, 5, '2026-12-01').status, 'known');
  const fresh = { id: 'n', word: 'symptom', status: 'new', box: 1 };
  assert.strictEqual(C.setWordBox(fresh, 3, '2026-12-01'), fresh); // từ mới chưa học: không đổi
});

t('wordBoxFilter + pageList: lọc theo hộp / đến hạn, chia trang và kẹp số trang', () => {
  const k = '2026-12-01';
  const words = [
    { id: '1', box: 1, due: '2026-12-01' },
    { id: '2', box: 2, due: '2026-12-03' },
    { id: '3', box: 2, due: '2026-11-30' },
    { id: '4', box: 5, due: '2026-12-20' },
    { id: '5', status: 'new', box: 1, due: '2026-12-01' },
  ];
  assert.strictEqual(words.filter(w => C.wordBoxFilter(w, '', k)).length, 5);
  assert.deepStrictEqual(words.filter(w => C.wordBoxFilter(w, '2', k)).map(w => w.id), ['2', '3']);
  assert.deepStrictEqual(words.filter(w => C.wordBoxFilter(w, 'due', k)).map(w => w.id), ['1', '3']); // từ mới không tính đến hạn
  const list = Array.from({ length: 123 }, (_, i) => i + 1);
  const p1 = C.pageList(list, 1, 50);
  assert.deepStrictEqual([p1.page, p1.pages, p1.total, p1.from, p1.to, p1.items.length], [1, 3, 123, 1, 50, 50]);
  const p3 = C.pageList(list, 3, 50);
  assert.deepStrictEqual([p3.from, p3.to, p3.items[0]], [101, 123, 101]);
  assert.strictEqual(C.pageList(list, 99, 50).page, 3);
  assert.strictEqual(C.pageList(list, -2, 50).page, 1);
  const empty = C.pageList([], 4, 50);
  assert.deepStrictEqual([empty.page, empty.pages, empty.from, empty.to], [1, 1, 0, 0]);
});

t('dictationKeyAction: Enter ô trống nghe lại, Shift+Enter nghe chậm, có chữ thì chấm; 1 = nhớ sai, Enter/2 = khớp khi đã hiện nghĩa', () => {
  assert.strictEqual(C.dictationKeyAction('type', 'Enter', '', false), 'replay');
  assert.strictEqual(C.dictationKeyAction('type', 'Enter', '   ', false), 'replay');
  assert.strictEqual(C.dictationKeyAction('type', 'Enter', 'recei', false), 'check');
  assert.strictEqual(C.dictationKeyAction('type', 'Enter', 'recei', true), 'replay-slow'); // Shift+Enter không chấm
  assert.strictEqual(C.dictationKeyAction('type', 'Enter', '', true), 'replay-slow');
  assert.strictEqual(C.dictationKeyAction('type', 'a', '', false), ''); // gõ chữ bình thường
  assert.strictEqual(C.dictationKeyAction('type', '1', '', false), '');
  assert.strictEqual(C.dictationKeyAction('recall', '1', 'receive', false), 'quen');
  assert.strictEqual(C.dictationKeyAction('recall', '2', 'receive', false), 'nho');
  assert.strictEqual(C.dictationKeyAction('recall', 'Enter', 'receive', false), 'nho'); // nghĩa đã hiện, khớp thì Enter qua từ
  assert.strictEqual(C.dictationKeyAction('recall', 'a', 'receive', false), '');
  assert.strictEqual(C.dictationKeyAction('result', 'Enter', 'receive', false), 'next');
  assert.strictEqual(C.dictationKeyAction('result', '2', 'receive', false), '');
});

t('dictationQueue: lấy hết từ đến hạn; không còn thì luyện thêm, từ đã gặp hôm nay xếp cuối', () => {
  const day = '2026-12-02';
  const mk = (id, o) => Object.assign({ id, word: id, status: 'learning', box: 2, due: day }, o);
  const many = Array.from({ length: 25 }, (_, k) => mk('w' + k));
  const v = many.concat([mk('known1', { status: 'known' }), mk('later', { due: '2026-12-09' }), mk('moi', { status: 'new' })]);
  const q = C.dictationQueue(v, day, 10);
  assert.strictEqual(q.length, 26);                       // đủ 26 từ đến hạn, không cắt ở 10
  assert.strictEqual(q[q.length - 1].id, 'known1');       // từ "đã biết" chờ kiểm để cuối
  assert.ok(!q.some(w => w.id === 'later' || w.id === 'moi'));
  // Không còn từ đến hạn: luyện n từ, từ vừa sai hôm nay (hộp 1, last = hôm nay) không chen lên đầu
  const rest = [mk('sai', { box: 1, last: day, due: '2026-12-03' }), mk('a', { box: 3, due: '2026-12-08', last: '2026-11-30' }), mk('b', { box: 4, due: '2026-12-10', last: '2026-11-25' })];
  const p = C.dictationQueue(rest, day, 2);
  assert.deepStrictEqual(p.map(w => w.id), ['a', 'b']);
  assert.deepStrictEqual(C.dictationQueue([], day, 10), []);
});

t('dictationOutcome: nghe đúng chưa đủ, phải tự đánh giá nhớ nghĩa; quên nghĩa hay nghe sai đều về hộp 1', () => {
  // Gõ sai hoặc bỏ qua: xong luôn, sai
  assert.deepStrictEqual(C.dictationOutcome('recieve', 'receive', null), { spelled: false, needRecall: false, done: true, ok: false, reason: 'nghe-sai' });
  assert.strictEqual(C.dictationOutcome('', 'receive', 'nho').ok, false); // bỏ qua thì không được chọn "nhớ"
  // Gõ đúng (không phân biệt hoa thường, khoảng trắng): chờ tự đánh giá
  const wait = C.dictationOutcome('  Receive ', 'receive', null);
  assert.strictEqual(wait.spelled, true);
  assert.strictEqual(wait.needRecall, true);
  assert.strictEqual(wait.done, false);
  assert.strictEqual(wait.ok, null);
  assert.strictEqual(C.dictationOutcome('receive', 'receive', 'khac').needRecall, true);
  // Gõ dạng chia đều đặn của từ (hoặc ngược lại) vẫn tính đúng, có đánh dấu variant
  const ok = (typed, word) => C.dictationOutcome(typed, word, null).spelled;
  assert.strictEqual(C.dictationOutcome('reassured', 'reassure', null).variant, true);
  assert.strictEqual(C.dictationOutcome('receive', 'receive', null).variant, undefined);
  ['reassures', 'reassuring', 'Reassured'].forEach(x => assert.ok(ok(x, 'reassure'), x));
  assert.ok(ok('reassure', 'reassured'));
  assert.ok(ok('studied', 'study') && ok('studies', 'study') && ok('stopped', 'stop') && ok('watches', 'watch') && ok('boxes', 'box'));
  assert.ok(ok('gives up', 'give up'));
  assert.ok(ok('gave up', 'give up') === false); // bất quy tắc thì không đoán
  assert.ok(ok('reassureds', 'reassure') === false && ok('reasure', 'reassure') === false && ok('perserverance', 'perseverance') === false);
  assert.ok(ok('gives ups', 'give up') === false); // chỉ một từ trong cụm được khác
  assert.ok(ok('is', 'i') === false); // từ gốc quá ngắn thì không nới
  // Nhớ nghĩa: đúng, lên hộp; quên nghĩa: sai, về hộp 1
  assert.deepStrictEqual(C.dictationOutcome('receive', 'receive', 'nho'), { spelled: true, needRecall: false, done: true, ok: true, reason: 'nho' });
  const quen = C.dictationOutcome('receive', 'receive', 'quen');
  assert.strictEqual(quen.ok, false);
  assert.strictEqual(quen.reason, 'quen-nghia');
  // Nối với Leitner: quên nghĩa → hộp 1, ôn lại ngày mai
  const w = { id: 'receive', word: 'receive', box: 3, due: '2026-12-01' };
  const after = C.review(w, quen.ok, '2026-12-01');
  assert.strictEqual(after.box, 1);
  assert.strictEqual(after.due, '2026-12-02');
  assert.strictEqual(C.review(w, true, '2026-12-01').box, 4);
});

t('albumTitle: tên album cũ dễ chọn, khóa không đổi; album đề tài và album tự nhập giữ nguyên tên', () => {
  assert.strictEqual(C.albumTitle('TOEIC (TSL) · nhóm 3'), 'TOEIC · Từ hay gặp trong đề · phần 3');
  assert.strictEqual(C.albumTitle('TOEIC (TSL) · nhóm 3', 13), 'TOEIC · Từ hay gặp trong đề · phần 3/13');
  assert.strictEqual(C.albumTitle('Công sở (BSL) · nhóm 1', 12), 'Kinh doanh & công sở · phần 1/12');
  assert.strictEqual(C.albumTitle('IELTS học thuật (NAWL) · nhóm 2'), 'Học thuật (IELTS) · phần 2');
  assert.strictEqual(C.albumTitle('Cốt lõi (NGSL) · nhóm 29', 29), 'Nền tảng A1–B1 (dễ, nên Lướt nhanh) · phần 29/29');
  assert.strictEqual(C.albumTitle('Mở rộng (tần suất tới hạng 15.000) · nhóm 41'), 'Tần suất tới hạng 15.000 (lẫn lộn đề tài) · phần 41');
  assert.strictEqual(C.albumTitle('B2 · Sức khỏe & y tế · phần 1/2', 94), 'B2 · Sức khỏe & y tế · phần 1/2');
  assert.strictEqual(C.albumTitle('Từ khóa luận'), 'Từ khóa luận');
  assert.strictEqual(C.albumTitle(''), '');
  assert.strictEqual(C.albumTitle(null), '');
});

t('levelMixLabel: tỉ lệ trình độ theo CEFR-J, bỏ phần 0%', () => {
  assert.strictEqual(C.levelMixLabel({ A: 30, B1: 24, B2: 23, other: 23, total: 100 }), 'B1 24% · B2 23% · A1–A2 30% · ngoài A1–B2 23%');
  assert.strictEqual(C.levelMixLabel({ A: 0, B1: 0, B2: 42, other: 0, total: 42 }), 'B2 100%');
  assert.strictEqual(C.levelMixLabel({ total: 0 }), '');
  assert.strictEqual(C.levelMixLabel(null), '');
  // Đã gộp Oxford/Octanove: có C1, C2, phần còn lại là "ngoài A1–C2".
  assert.strictEqual(C.levelMixLabel({ A: 10, B1: 20, B2: 30, C1: 25, C2: 5, other: 10, total: 100, scale: 'C2' }), 'B1 20% · B2 30% · C1 25% · C2 5% · A1–A2 10% · ngoài A1–C2 10%');
});

t('wordLevelLabel: nhãn nguồn từ chuỗi gọn "cj,ox,oc"', () => {
  assert.strictEqual(C.wordLevelLabel('B1,B2,'), 'CEFR-J B1 · Oxford B2');
  assert.strictEqual(C.wordLevelLabel(',,C2'), 'Octanove C2');
  assert.strictEqual(C.wordLevelLabel('B2,C1,C1'), 'CEFR-J B2 · Oxford C1 · Octanove C1');
  assert.strictEqual(C.wordLevelLabel(''), '');
  assert.strictEqual(C.wordLevelLabel(undefined), '');
});

t('albumStatusInfo: từ của album đang chờ học ở album khác không bị tính "đã học hết"', () => {
  const st = C.albumStatusInfo({ count: 40, inVocab: 40, newCount: 0, elsewhereCount: 3, learnedCount: 30, knownCount: 7 });
  assert.strictEqual(st.fullyDone, false);
  assert.strictEqual(st.needsImport, false);
  assert.strictEqual(st.badge, '3 từ đang chờ ở album khác');
  assert.strictEqual(st.done, 37);
  const own = C.albumStatusInfo({ count: 40, inVocab: 12, newCount: 5, elsewhereCount: 3, learnedCount: 4, knownCount: 0 });
  assert.strictEqual(own.badge, '5 chờ học');
  assert.strictEqual(own.needsImport, true);
  // Chưa nhập album nhưng sổ đã có 2 từ từ nguồn khác: vẫn là "chưa nhập", không phải "đã học hết phần đã nhập".
  const fresh = C.albumStatusInfo({ count: 42, inVocab: 2, ownCount: 0, newCount: 0, elsewhereCount: 1, learnedCount: 1, knownCount: 0 });
  assert.strictEqual(fresh.badge, 'chưa nhập');
  assert.strictEqual(fresh.needsImport, true);
  assert.strictEqual(fresh.importLabel, 'Nhập sổ');
  assert.strictEqual(fresh.done, 1);
  // Đã nhập một phần (ownCount > 0) thì giữ cách ghi cũ.
  const part = C.albumStatusInfo({ count: 100, inVocab: 8, ownCount: 8, newCount: 0, learnedCount: 8, knownCount: 0 });
  assert.strictEqual(part.badge, 'đã học hết phần đã nhập (8/100)');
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

  // pickInterviewCards: trong nhóm thẻ đến hạn, thẻ có conceptBoost đứng trước (kể cả khi từng điểm cao); luôn chừa chỗ cho thẻ mới
  const cards = [
    { id: 'rn-a', track: 'rn', concept: 'A' },
    { id: 'rn-useeffect', track: 'rn', concept: 'useEffect' },
    { id: 'rn-b', track: 'rn', concept: 'B' },
    { id: 'js-a', track: 'js', concept: 'JS' },
  ];
  const concepts = { 'rn-useeffect': { last: 4, day: '2026-11-20' }, 'rn-a': { last: 2, day: '2026-11-20' } };
  const picked = C.pickInterviewCards(cards, concepts, r2.studyPlan, 'rn', 2, '2026-11-28', C.rng(1));
  assert.strictEqual(picked.length, 2);
  assert.strictEqual(picked[0].id, 'rn-useeffect');
  assert.strictEqual(picked[1].id, 'rn-b'); // chỗ dành cho thẻ chưa hỏi
});

t('ngữ pháp chấm công bằng: nửa điểm, giữ hộp; từ vựng có giải thích và phiên âm Latin (phục dựng lượt chatbot)', () => {
  // Điền chỗ trống: chấp nhận gõ đúng cụm còn thiếu hoặc gõ cả câu đã điền
  assert.strictEqual(C.matchGrammarCloze('to finish', ['to finish'], 'She decided ____ the report early.'), true);
  assert.strictEqual(C.matchGrammarCloze('She decided to finish the report early.', ['to finish'], 'She decided ____ the report early.'), true);
  assert.strictEqual(C.matchGrammarCloze('finishing', ['to finish'], 'She decided ____ the report early.'), false);
  assert.strictEqual(C.matchGrammarCloze('x', [], 's'), false);
  // Điểm từng câu: đúng 1, đúng cấu trúc còn lỗi phụ 0,5, sai 0
  assert.deepStrictEqual([C.grammarItemScore({ ok: true }), C.grammarItemScore({ ok: false, score: 0.5 }), C.grammarItemScore({ ok: false, used_structure: true }), C.grammarItemScore({ ok: false }), C.grammarItemScore(null)], [1, 0.5, 0.5, 0, 0]);
  // Lên hộp từ 2/3 điểm, giữ hộp từ 1/2, dưới nữa về hộp 1
  assert.deepStrictEqual([C.grammarPassTarget(6), C.grammarPassTarget(5)], [4, 3.5]);
  assert.strictEqual(C.grammarSessionOutcome(4, 6).outcome, 'up');
  assert.strictEqual(C.grammarSessionOutcome(3.5, 6).outcome, 'hold');
  assert.strictEqual(C.grammarSessionOutcome(3, 6).outcome, 'hold');
  assert.strictEqual(C.grammarSessionOutcome(2.5, 6).outcome, 'down');
  const g = { box: 3, due: '2026-11-29', n: 2, ok: 2, lapses: 0 };
  assert.deepStrictEqual([C.reviewGrammar(g, 'hold', '2026-11-29').box, C.reviewGrammar(g, 'hold', '2026-11-29').due, C.reviewGrammar(g, 'hold', '2026-11-29').lapses], [3, '2026-11-30', 0]);
  assert.strictEqual(C.reviewGrammar(g, 'up', '2026-11-29').box, 4);
  assert.strictEqual(C.reviewGrammar(g, false, '2026-11-29').box, 1);
  // Từ vựng: gộp giải thích + phiên âm Latin mà không đụng hộp Leitner hay nghĩa đã có
  const w = { id: 'w1', word: 'reimburse', meaning: 'hoàn tiền', box: 3, due: '2026-12-01', lapses: 1 };
  assert.strictEqual(C.hasWordMemoryGuide(w), false);
  const w2 = C.applyWordMemoryGuide(w, { phonetic_vi: 'ri-im-BƠS', explain_vi: 'Trả lại tiền đã chi', meaning_vi: 'bồi hoàn', mnemonic_vi: 're (lại) + im + burse (túi tiền)', examples: [{ en: 'a', vi: 'b' }] });
  assert.strictEqual(C.hasWordMemoryGuide(w2), true);
  assert.deepStrictEqual([w2.box, w2.due, w2.lapses, w2.meaning, w2.phonetic_vi], [3, '2026-12-01', 1, 'hoàn tiền', 'ri-im-BƠS']);
  assert.strictEqual(w.phonetic_vi, undefined);   // không sửa bản gốc
});

t('ôn tập bằng câu/bài KHÁC: từ vựng đổi kiểu hỏi, DSA bài khác cùng chủ đề, Kotlin bài khác cùng bài học', () => {
  // Từ vựng: câu đục lỗ từ câu ví dụ (cả dạng chia), xoay kiểu hỏi theo số lần ôn, bỏ kiểu thiếu dữ liệu
  const w = { id: 'w1', word: 'reimburse', meaning: 'hoàn tiền', n: 0, examples: [{ en: 'The company reimbursed my travel costs.', vi: 'Công ty đã hoàn tiền đi lại.' }] };
  assert.deepStrictEqual(C.vocabCloze(w), { text: 'The company ____ my travel costs.', answer: 'reimbursed', vi: 'Công ty đã hoàn tiền đi lại.' });
  assert.strictEqual(C.vocabCloze({ word: 'apply', examples: [{ en: 'She is applying for the job.' }] }).answer, 'applying');
  assert.strictEqual(C.vocabCloze({ word: 'study', examples: [{ en: 'He studied all night.' }] }), null);   // studied (đổi y → i): không khớp thì bỏ, không đoán bừa
  assert.strictEqual(C.vocabCloze({ word: 'take', examples: [{ en: 'He is taking notes.' }] }).answer, 'taking');
  assert.strictEqual(C.vocabCloze({ word: 'reimburse', examples: [] }), null);
  const kinds = [0, 1, 2, 3].map(n => C.vocabPromptKind(Object.assign({}, w, { n })));
  assert.strictEqual(new Set(kinds).size, 4);                                       // 4 lần ôn liên tiếp: 4 kiểu khác nhau
  assert.ok(kinds.every(k => C.VOCAB_PROMPT_KINDS.includes(k)));
  const bare = { id: 'x', word: 'go', meaning: '', n: 0, examples: [] };
  assert.ok([0, 1, 2, 3].every(n => ['word', 'listen'].includes(C.vocabPromptKind(Object.assign({}, bare, { n })))));   // không có nghĩa, không có câu
  // DSA: bài khác cùng chủ đề, ưu tiên chưa giải, cùng độ khó; không có bài cùng chủ đề thì null
  const P = [{ id: 'a', tags: ['hash'], difficulty: 'easy' }, { id: 'b', tags: ['hash'], difficulty: 'medium' }, { id: 'c', tags: ['hash', 'two'], difficulty: 'easy' }, { id: 'd', tags: ['tree'], difficulty: 'easy' }];
  assert.strictEqual(C.dsaReviewPick(P, {}, 'a').id, 'c');
  assert.strictEqual(C.dsaReviewPick(P, { c: { solved: true, lastAt: 5 } }, 'a').id, 'b');
  assert.strictEqual(C.dsaReviewPick(P, { b: { solved: true, lastAt: 9 }, c: { solved: true, lastAt: 5 } }, 'a').id, 'c');
  assert.strictEqual(C.dsaReviewPick(P, {}, 'd'), null);
  const pe = C.dsaRecordReviewFor({ solved: true, attempts: 1, lastAt: Date.parse('2026-11-20T08:00:00') }, 5, '2026-11-29');
  assert.deepStrictEqual([pe.srs.box, pe.srs.day], [4, '2026-11-29']);               // hộp 3 (suy từ lần giải đầu) → 4
  assert.strictEqual(C.dsaRecordReviewFor(pe, 1, '2026-11-29').srs.box, 4);          // cùng ngày không ghi lại
  // Kotlin: bài cùng bài học chưa làm, gần độ khó; ghi kết quả ôn vào bài gốc; bài AI soạn không tính vào thống kê
  const exs = [{ id: 'c01-l04-e1', level: 1 }, { id: 'c01-l04-e2', level: 1 }, { id: 'c01-l04-e3', level: 3 }, { id: 'c01-l04-e4', kind: 'task', level: 1 }];
  let lab = C.kotlinRecordExerciseResult({}, 'c01-l04-e1', { accepted: true, today: '2026-11-20', now: Date.parse('2026-11-20T08:00:00') }).kotlinLab;
  assert.strictEqual(C.kotlinReviewSibling(exs, lab, 'c01-l04-e1').id, 'c01-l04-e2');
  lab = C.kotlinRecordExerciseResult(lab, 'c01-l04-e2', { accepted: true, today: '2026-11-21', now: 2 }).kotlinLab;
  assert.strictEqual(C.kotlinReviewSibling(exs, lab, 'c01-l04-e1').id, 'c01-l04-e3');
  lab = C.kotlinRecordExerciseResult(lab, 'c01-l04-e3', { accepted: true, today: '2026-11-21', now: 3 }).kotlinLab;
  assert.strictEqual(C.kotlinReviewSibling(exs, lab, 'c01-l04-e1'), null);            // hết bài khác (bài "task" không tính)
  const before = lab.exercises['c01-l04-e1'].srs.box;
  lab = C.kotlinRecordReview(lab, 'c01-l04-e1', 5, '2026-11-29');
  assert.strictEqual(lab.exercises['c01-l04-e1'].srs.box, before + 1);
  assert.strictEqual(C.kotlinRecordReview(lab, 'c01-l04-e1', 1, '2026-11-29').exercises['c01-l04-e1'].srs.box, before + 1);   // cùng ngày
  assert.ok(C.kotlinIsVariantId('c01-l04-e1-bt3') && !C.kotlinIsVariantId('c01-l04-e1') && !C.kotlinIsExerciseId('c01-l04-e1-bt3'));
  assert.strictEqual(C.kotlinVariantBaseId('c01-l04-e1-bt3'), 'c01-l04-e1');
  const labV = C.kotlinRecordExerciseResult(lab, 'c01-l04-e1-bt1', { accepted: true, today: '2026-11-29', now: 9 }).kotlinLab;
  assert.ok(!C.kotlinReviewList(labV, {}, '2026-12-31').some(x => x.id === 'c01-l04-e1-bt1'));   // bài ôn không thành mục ôn tập
});

t('ôn tập theo hộp dùng chung: DSA, Kotlin, TOEIC Speaking/Writing', () => {
  // srsRecord: lần đầu theo chất lượng, sau đó lên/giữ/về hộp 1
  let e = C.srsRecord(null, 5, '2026-11-29');
  assert.deepStrictEqual([e.box, e.due, e.n], [3, '2026-12-06', 1]);
  assert.strictEqual(C.srsRecord(null, 4, '2026-11-29').box, 2);
  assert.strictEqual(C.srsRecord(null, 3, '2026-11-29').box, 1);
  e = C.srsRecord(e, 4, '2026-12-06'); assert.strictEqual(e.box, 4);
  e = C.srsRecord(e, 3, '2026-12-20'); assert.strictEqual(e.box, 4);
  e = C.srsRecord(e, 2, '2026-12-21'); assert.deepStrictEqual([e.box, e.due, e.lapses], [1, '2026-12-22', 1]);
  assert.strictEqual(C.srsReviewReason(e, '2026-12-21'), 'con-yeu');
  assert.strictEqual(C.srsReviewReason(e, '2026-12-22'), 'den-han');
  assert.strictEqual(C.srsReviewReason(C.srsRecord(null, 5, '2026-11-29'), '2026-11-30'), '');
  assert.deepStrictEqual(C.srsBoxCounts([{ box: 1 }, { box: 1 }, { box: 5 }, null]), [0, 2, 0, 0, 0, 1]);

  // DSA: chất lượng theo lần sai và gợi ý; mỗi ngày ghi một lần; bài làm dở từ hôm trước vào Ôn tập
  assert.deepStrictEqual([C.dsaSolveQuality(0, 0), C.dsaSolveQuality(1, 0), C.dsaSolveQuality(3, 1), C.dsaSolveQuality(5, 0)], [5, 4, 3, 2]);
  let d = C.dsaRecordSolve({ solved: true, srsFails: 4, srsHints: 2 }, '2026-11-29');
  assert.deepStrictEqual([d.srs.box, d.srsFails, d.srsHints], [1, 0, 0]);
  assert.strictEqual(C.dsaRecordSolve(Object.assign({}, d, { srsFails: 0 }), '2026-11-29').srs.box, 1);   // cùng ngày không ghi lại
  assert.strictEqual(C.dsaRecordSolve(Object.assign({}, d, { srsFails: 0 }), '2026-11-30').srs.box, 2);
  assert.strictEqual(C.dsaSrsOf({ solved: true, attempts: 1, lastAt: Date.parse('2026-11-20T08:00:00') }).box, 3);   // bài cũ chưa có hộp
  assert.strictEqual(C.dsaSrsOf({ solved: false, attempts: 2 }), null);
  const probs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const dm = {
    a: { solved: true, attempts: 1, lastAt: Date.parse('2026-11-20T08:00:00') },      // hộp 3, đến hạn 27/11
    b: { solved: false, attempts: 2, lastAt: Date.parse('2026-11-28T08:00:00') },     // làm dở từ hôm qua
    c: { solved: false, attempts: 1, lastAt: Date.parse('2026-11-29T08:00:00') },     // làm dở hôm nay: chưa vào
    d: d,                                                                               // còn yếu
  };
  assert.deepStrictEqual(C.dsaReviewList(probs, dm, '2026-11-29').map(x => x.problem.id + ':' + x.reason), ['a:den-han', 'd:con-yeu', 'b:chua-xong']);

  // Kotlin: hộp ghi khi đạt, tính theo số lần chấm, gợi ý, xem lời giải; bài cũ suy từ solvedAt
  assert.deepStrictEqual([C.kotlinSolveQuality(1, 0, false), C.kotlinSolveQuality(2, 0, false), C.kotlinSolveQuality(3, 1, false), C.kotlinSolveQuality(1, 0, true)], [5, 4, 3, 1]);
  let lab = C.kotlinRecordExerciseResult({}, 'c01-l04-e1', { accepted: true, today: '2026-11-29', now: 1 }).kotlinLab;
  assert.deepStrictEqual([lab.exercises['c01-l04-e1'].srs.box, lab.exercises['c01-l04-e1'].tries], [3, 0]);
  lab = C.kotlinRecordExerciseResult(lab, 'c01-l05-e1', { accepted: false, today: '2026-11-29', now: 2 }).kotlinLab;
  lab.exercises['c01-l05-e1'].sawSolution = true;
  lab = C.kotlinRecordExerciseResult(lab, 'c01-l05-e1', { accepted: true, today: '2026-11-29', now: 3 }).kotlinLab;
  assert.deepStrictEqual([lab.exercises['c01-l05-e1'].srs.box, lab.exercises['c01-l05-e1'].srs.last, lab.exercises['c01-l05-e1'].sawSolution], [1, 1, false]);
  assert.ok(C.kotlinReviewList(lab, {}, '2026-11-29').some(x => x.id === 'c01-l05-e1' && x.reason === 'con-yeu'));
  // làm lại sau đó (ngày khác) tự làm được ngay → lên hộp và rời Ôn tập
  lab = C.kotlinRecordExerciseResult(lab, 'c01-l05-e1', { accepted: true, today: '2026-11-30', now: 4 }).kotlinLab;
  assert.strictEqual(lab.exercises['c01-l05-e1'].srs.box, 2);
  lab.exercises['c01-l01-e1'] = { status: 'done', attempts: 1, solvedAt: Date.parse('2026-11-27T08:00:00'), hintsShown: 0 };   // bài làm trước khi có hộp
  lab.quiz['c01-l02'] = { total: 3, correct: 2, wrong: [1] };
  const rl = C.kotlinReviewList(lab, { 'c01-l05': { title: 'Vòng lặp' } }, '2026-11-30');
  assert.deepStrictEqual(rl.map(x => x.id + ':' + x.reason), ['c01-l02#quiz:cau-sai']);
  assert.strictEqual(C.kotlinReviewList(lab, { 'c01-l02': { title: 'Biến' } }, '2026-11-30')[0].lesson.title, 'Biến');
  assert.ok(C.kotlinReviewList(lab, {}, '2026-12-04').some(x => x.id === 'c01-l01-e1' && x.reason === 'den-han'));   // 27/11 hộp 3 → 04/12
  // Bài của Project thật (pNN) cũng vào Ôn tập
  const labP = C.kotlinRecordExerciseResult({}, 'p01-l02-e1', { accepted: false, today: '2026-11-29', now: 1 }).kotlinLab;
  labP.exercises['p01-l02-e1'].sawSolution = true;
  const labP2 = C.kotlinRecordExerciseResult(labP, 'p01-l02-e1', { accepted: true, today: '2026-11-29', now: 2 }).kotlinLab;
  assert.deepStrictEqual(C.kotlinReviewList(labP2, {}, '2026-11-29').map(x => x.lessonId + ':' + x.reason), ['p01-l02:con-yeu']);

  // TOEIC: hộp theo dạng đề tính từ lịch sử; đề làm kém chưa làm lại đạt thì vào Ôn tập, làm lại đạt thì ra
  const at = (id, kind, day, score, max, item) => ({ id, kind, t: Date.parse(day + 'T09:00:00'), item: item || { topic: id }, topic: id, result: { score, score_max: max } });
  const A = [at('e1', 'w_essay', '2026-11-25', 2, 5, { q: 'x' }), at('m1', 'w_email', '2026-11-26', 4, 4), at('e2', 'w_essay', '2026-11-27', 1, 5, { q: 'y' })];
  const kb = C.toeicKindBoxes(A);
  assert.deepStrictEqual([kb.w_essay.box, kb.w_email.box], [1, 3]);
  let tr = C.toeicReviewList(A, null, '2026-11-29');
  assert.deepStrictEqual(tr.map(x => x.type + ':' + x.kind + ':' + (x.att ? x.att.id : x.reason)), ['redo:w_essay:e2', 'redo:w_essay:e1', 'kind:w_essay:den-han']);
  // Ôn bằng một đề MỚI cùng dạng mà đạt → các đề làm kém trước đó của dạng này coi như đã ôn
  const A2 = A.concat([at('e3', 'w_essay', '2026-11-29', 4, 5, { q: 'z-moi' })]);
  tr = C.toeicReviewList(A2, null, '2026-11-29');
  assert.ok(!tr.some(x => x.type === 'redo' && x.kind === 'w_essay'));
  // đề mới cùng dạng mà vẫn kém thì đề kém vẫn còn trong Ôn tập
  const A3 = A.concat([at('e4', 'w_essay', '2026-11-29', 1, 5, { q: 'z-moi' })]);
  assert.ok(C.toeicReviewList(A3, null, '2026-11-29').some(x => x.type === 'redo' && x.kind === 'w_essay'));
  assert.strictEqual(C.toeicReviewList(A, ['s_q11'], '2026-11-29').length, 0);
  assert.strictEqual(C.toeicAttemptQuality({ kind: 'w_essay' }), null);   // chưa chấm
});

t('phỏng vấn: lịch ôn ngắt quãng, không lặp trong ngày, lưu lỗi cũ', () => {
  const today = '2026-11-28';
  // Dữ liệu cũ chỉ có { n, sum, last, day } vẫn đọc được
  const old = C.ivCardState({ n: 2, sum: 4, last: 2, day: '2026-11-28' }, today);
  assert.strictEqual(old.box, 1);
  assert.strictEqual(old.due, '2026-11-29');
  assert.strictEqual(old.asked, '2026-11-28');
  assert.strictEqual(C.ivCardState({ n: 1, sum: 4, last: 4, day: '2026-11-20' }, today).due, '2026-11-23');
  assert.strictEqual(C.ivCardState(null, today), null);

  // Lần đầu trả lời kém: hộp 1, ôn lại ngày mai, giữ chỗ còn thiếu
  let e = C.ivRecordAnswer(null, { score: 2, step: 1, missing: 'Nhầm interface với lớp trừu tượng có dữ liệu.' }, today);
  assert.strictEqual(e.box, 1);
  assert.strictEqual(e.due, '2026-11-29');
  assert.strictEqual(e.n, 1);
  assert.strictEqual(e.topStep, 0);
  assert.deepStrictEqual(e.misses, ['Nhầm interface với lớp trừu tượng có dữ liệu.']);
  // Câu "không thiếu gì" không bị lưu thành lỗi
  e = C.ivRecordAnswer(e, { score: 3, step: 2, missing: 'Không có thiếu sót lớn.' }, '2026-11-29');
  assert.strictEqual(e.box, 1);
  assert.strictEqual(e.misses.length, 1);
  assert.strictEqual(e.topStep, 2);
  // Trả lời tốt: lên hộp, lỗi cũ coi như xong (chỉ giữ chỗ vừa chỉ ra), giãn lịch 1 → 3 → 7 → 14 → 30 ngày
  e = C.ivRecordAnswer(e, { score: 4, step: 2, missing: 'Nói thêm ví dụ.' }, '2026-11-30');
  assert.strictEqual(e.box, 2);
  assert.strictEqual(e.due, '2026-12-03');
  assert.deepStrictEqual(e.misses, ['Nói thêm ví dụ.']);
  assert.deepStrictEqual(C.ivRecordAnswer(e, { score: 4, missing: 'Không có thiếu sót lớn.' }, '2026-12-03').misses, []);
  e = C.ivRecordAnswer(e, { score: 5, step: 3, missing: 'Có thể nói thêm về vtable.' }, '2026-12-03');
  assert.deepStrictEqual(e.misses, []);
  assert.strictEqual(e.box, 3);
  assert.strictEqual(e.due, '2026-12-10');
  assert.strictEqual(e.topStep, 3);
  e = C.ivRecordAnswer(C.ivRecordAnswer(C.ivRecordAnswer(e, { score: 5, step: 3 }, '2026-12-10'), { score: 5, step: 3 }, '2026-12-24'), { score: 5, step: 3 }, '2027-01-23');
  assert.strictEqual(e.box, 5);
  assert.strictEqual(e.due, '2027-02-22');
  // Quên lại: về hộp 1
  e = C.ivRecordAnswer(e, { score: 1, step: 3, missing: 'Quên mất khi nào dùng virtual destructor.' }, '2027-02-22');
  assert.strictEqual(e.box, 1);
  assert.strictEqual(e.due, '2027-02-23');
  assert.strictEqual(e.misses.length, 1);
  // Chỉ giữ 3 lỗi gần nhất
  let m = null;
  ['a', 'b', 'c', 'd'].forEach(x => { m = C.ivRecordAnswer(m, { score: 2, missing: 'thiếu ' + x }, today); });
  assert.deepStrictEqual(m.misses, ['thiếu d', 'thiếu c', 'thiếu b']);

  // Câu hỏi lại trong phần bàn luận
  let q = C.ivNoteQuestion(m, 'Vì sao cần virtual destructor?', today);
  q = C.ivNoteQuestion(q, 'Vì sao cần virtual destructor?', today);
  assert.deepStrictEqual(q.hoiLai, ['Vì sao cần virtual destructor?']);
  assert.deepStrictEqual(C.ivNoteQuestion(null, 'Hỏi gì đó', today).hoiLai, ['Hỏi gì đó']);
  // Bỏ dở: chỉ đánh dấu đã hỏi hôm nay, không đổi hộp
  const ab = C.ivNoteAsked({ n: 1, sum: 4, last: 4, day: '2026-11-20', box: 2, due: '2026-11-23' }, today);
  assert.strictEqual(ab.asked, today);
  assert.strictEqual(ab.box, 2);
  assert.strictEqual(ab.n, 1);
  assert.strictEqual(C.ivNoteAsked(null, today).n, 0);

  // Bậc bắt đầu: nắm rồi thì lên bậc kế, kém thì từ đầu, luôn trong khoảng của mức độ
  assert.strictEqual(C.ivStartStep(null, 'easy', today), 1);
  assert.strictEqual(C.ivStartStep({ n: 1, last: 4, topStep: 1, day: today }, 'easy', today), 2);
  assert.strictEqual(C.ivStartStep({ n: 1, last: 5, topStep: 3, day: today }, 'easy', today), 3);
  assert.strictEqual(C.ivStartStep({ n: 1, last: 3, topStep: 2, day: today }, 'easy', today), 2);
  assert.strictEqual(C.ivStartStep({ n: 1, last: 2, topStep: 3, day: today }, 'easy', today), 1);
  assert.strictEqual(C.ivStartStep({ n: 1, last: 4, topStep: 1, day: today }, 'medium', today), 2);
  assert.strictEqual(C.ivStartStep({ n: 1, last: 4, topStep: 0, day: today }, 'hard', today), 4);

  // Chọn thẻ: đã hỏi hôm nay (kể cả bỏ dở) xếp cuối; thẻ mới luôn có chỗ; thẻ đến hạn trước thẻ chưa đến hạn
  const cards = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(x => ({ id: 'oop-' + x, track: 'oop' }));
  const concepts = {
    'oop-a': { n: 2, sum: 4, last: 2, day: today },
    'oop-b': { n: 1, sum: 2, last: 2, day: '2026-11-27' },
    'oop-c': { n: 1, sum: 5, last: 5, day: '2026-11-27', box: 3, due: '2026-12-04' },
    'oop-d': { n: 0, sum: 0, last: 0, day: '', asked: today },
  };
  const plan = { conceptBoost: [{ cardId: 'oop-a', boost: 3 }] };
  const p3 = C.pickInterviewCards(cards, concepts, plan, 'oop', 3, today, C.rng(2)).map(c => c.id);
  assert.strictEqual(p3.length, 3);
  assert.strictEqual(p3[0], 'oop-b');
  assert.ok(!p3.includes('oop-a'), 'không hỏi lại thẻ vừa hỏi hôm nay dù có conceptBoost');
  assert.ok(!p3.includes('oop-d'));
  assert.ok(!p3.includes('oop-c'));
  assert.strictEqual(p3.filter(x => ['oop-e', 'oop-f', 'oop-g'].includes(x)).length, 2);
  // Hết thẻ khác mới quay lại thẻ chưa đến hạn rồi tới thẻ đã hỏi hôm nay
  const all = C.pickInterviewCards(cards, concepts, plan, 'oop', 7, today, C.rng(2)).map(c => c.id);
  assert.strictEqual(all.length, 7);
  assert.strictEqual(all[4], 'oop-c');
  assert.ok(['oop-a', 'oop-d'].includes(all[5]) && ['oop-a', 'oop-d'].includes(all[6]));
  // Toàn thẻ đến hạn: hộp thấp trước, không có thẻ mới thì không chừa chỗ
  const dueOnly = { 'oop-a': { n: 1, last: 5, day: '2026-11-01', box: 4, due: '2026-11-15' }, 'oop-b': { n: 1, last: 2, day: '2026-11-26' } };
  const p2 = C.pickInterviewCards(cards.slice(0, 2), dueOnly, null, 'oop', 2, today, C.rng(3)).map(c => c.id);
  assert.deepStrictEqual(p2, ['oop-b', 'oop-a']);

  // Tóm tắt lịch ôn của chủ đề
  assert.deepStrictEqual(C.ivTrackSchedule(cards, concepts, 'oop', today), { denHan: 1, moi: 3, dangCho: 1, homNay: 2, hop: [0, 2, 0, 1, 0, 0], canOn: 2 });

  // Ôn tập: thẻ đến hạn và thẻ còn yếu (kể cả vừa sai hôm nay), đến hạn đứng trước
  const rl = C.ivReviewList(cards, concepts, 'oop', today);
  assert.strictEqual(rl.length, 2);
  assert.strictEqual(rl[0].reason, 'den-han');
  assert.ok(rl.every(x => x.card.track === 'oop' && x.state.n > 0));
  // Thẻ chưa học không vào ôn tập; thẻ nắm chắc (hộp cao, chưa đến hạn, không lỗi) cũng không
  const good = C.ivRecordAnswer(C.ivRecordAnswer(null, { score: 5, step: 2 }, '2026-11-01'), { score: 5, step: 3 }, '2026-11-04');
  assert.deepStrictEqual(C.ivReviewList([{ id: 'g', track: 'oop' }], { g: good }, 'oop', '2026-11-05'), []);
  const weakToday = C.ivRecordAnswer(null, { score: 2, step: 1, missing: 'Nhầm X' }, today);
  const rw = C.ivReviewList([{ id: 'w', track: 'oop' }], { w: weakToday }, 'oop', today);
  assert.deepStrictEqual(rw.map(x => [x.card.id, x.reason, x.state.box]), [['w', 'con-yeu', 1]]);

  // Trộn chủ đề: lấy từ mọi track trừ dự án, mỗi câu một chủ đề khác khi có thể, thứ tự được xáo
  const mixCards = ['rn', 'rn', 'js', 'js', 'dsa', 'project'].map((t, i) => ({ id: t + i, track: t }));
  let seed = 7; const rr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const picked = C.pickInterviewCards(mixCards, {}, null, C.IV_MIX, 3, today, rr);
  assert.deepStrictEqual(picked.map(c => c.track).sort(), ['dsa', 'js', 'rn']);
  assert.ok(C.pickInterviewCards(mixCards, {}, null, 'mix', 6, today, rr).every(c => c.track !== 'project'));
  assert.strictEqual(C.ivTrackSchedule(mixCards, {}, 'mix', today).moi, 5);
  // Cờ ôn tập đi theo phiên và bản ghi
  const rs = C.ivCreateSession({ track: 'mix', level: 'easy', review: true }, [mixCards[0]], { id: 'r1', now: 1 });
  assert.strictEqual(rs.review, true);
  assert.strictEqual(C.ivNormalizeActive(JSON.parse(JSON.stringify(rs))).review, true);
  assert.strictEqual(C.ivCreateSession({ track: 'rn', level: 'easy' }, [mixCards[0]], { id: 'r2', now: 1 }).review, false);

  // Buổi mới nhận bậc bắt đầu riêng từng thẻ, ngoài khoảng mức độ thì về mặc định
  const sess = C.ivCreateSession({ track: 'oop', level: 'easy', lang: 'vi', mode: 'type' }, ['oop-a', 'oop-b', 'oop-c'], { now: 1, startSteps: { 'oop-a': 3, 'oop-b': 4 } });
  assert.deepStrictEqual(sess.items.map(x => x.step), [3, 1, 1]);
  // Nhận xét giữ cả ví dụ đời thường và ví dụ code
  const rv = C.ivSanitizeReview({ score: 3, good: 'g', missing: 'm', example: 'giống cái remote', model_answer: 'x', code: '```cpp\nint a;\n```' });
  assert.strictEqual(rv.example, 'giống cái remote');
  assert.ok(rv.code.includes('int a;'));

  // Câu đã ghi vào lịch ôn được đánh dấu, giữ qua lưu/khôi phục; câu chưa có nhận xét thì không đánh dấu được
  const ap = C.ivApplyReply(sess, 0, { action: 'done', feedback: 'Ổn', review: { score: 4, good: 'g', missing: 'm', model_answer: 'x' } }, true, 2);
  assert.ok(ap.finishedQuestion);
  let marked = C.ivMarkRecorded(ap.active, 0, 3);
  assert.strictEqual(marked.items[0].recorded, true);
  marked = C.ivNormalizeActive(JSON.parse(JSON.stringify(marked)));
  assert.strictEqual(marked.items[0].recorded, true);
  assert.strictEqual(C.ivMarkRecorded(marked, 1, 4).items[1].recorded, undefined);
  assert.strictEqual(C.ivMarkRecorded(null, 0, 4), null);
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
  // Khối ``` nằm TRONG chuỗi JSON (AI trả ví dụ code) không được hiểu nhầm là JSON
  const coCode = '{"reply": "Ví dụ:\\n```ts\\nconst a = {b: 1}\\n```\\nXong.", "follow_hint": ""}';
  assert.strictEqual(C.extractJson(coCode).reply.includes('```ts'), true);
  assert.strictEqual(C.extractJson('```json\n' + coCode + '\n```').follow_hint, '');
  // AI xuống dòng thật bên trong chuỗi JSON
  assert.strictEqual(C.extractJson('{"reply": "dòng 1\ndòng 2\t- tab"}').reply, 'dòng 1\ndòng 2\t- tab');
  assert.strictEqual(C.extractJson('Đây: {"code": "```kotlin\nval a = 1\n```"} hết').code, '```kotlin\nval a = 1\n```');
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

t('Speaking Q1–2: đối chiếu đoạn đọc với bản máy nghe (đúng / gần đúng / bỏ sót)', () => {
  const r = C.readingDiff('Welcome to the Riverside Museum. Doors open at 9:30 A.M., and tickets cost $12.', 'welcome to riverside museum doors open at 9 30 am and ticket cost twelve dollars');
  const theo = st => r.words.filter(w => w.state === st).map(w => w.w);
  assert.deepStrictEqual(theo('miss'), ['the']);             // bỏ sót thật
  assert.deepStrictEqual(theo('near'), ['tickets']);         // ticket: thiếu đuôi -s, báo vàng chứ không đỏ
  assert.strictEqual(r.words.find(w => w.w === 'tickets').heard, 'ticket');
  assert.strictEqual(r.words.find(w => w.w === 'A.M.,').ok, true);   // "am" = "A.M." không còn bị báo oan
  assert.deepStrictEqual([r.total, r.matched, r.near, r.pct], [14, 12, 1, 89]);
  const none = C.readingDiff('Hello there.', '');
  assert.deepStrictEqual([none.matched, none.total, none.pct], [0, 2, 0]);
  assert.strictEqual(C.readingDiff("Don’t miss it - it's great!", "don't miss it its great").pct, 100); // "-" không tính
});

t('Speaking Q1–2: số, giờ, phần trăm, tiền, viết tắt, đồng âm đều quy về cách đọc', () => {
  const goc = 'Dr. Lee arrives at 7 p.m. on the 21st. Members get 20% off and pay $15, too.';
  // Máy (Whisper hay trình duyệt) có thể ghi bằng chữ hoặc bằng số: đều phải khớp hết
  assert.strictEqual(C.readingDiff(goc, 'Doctor Lee arrives at seven pm on the twenty first. Members get twenty percent off and pay fifteen dollars two.').pct, 100);
  assert.strictEqual(C.readingDiff(goc, 'Dr. Lee arrives at 7 p.m. on the 21st. Members get 20% off and pay $15, too.').pct, 100);
  assert.deepStrictEqual(C.spokenTokens('9:05 a.m.'), ['nine', 'oh', 'five', 'am']);
  assert.deepStrictEqual(C.spokenTokens('1,250'), ['one', 'thousand', 'two', 'hundred', 'fifty']);
  assert.strictEqual(C.numberWords(115), 'one hundred fifteen');
});

t('Speaking Q1–2: từ Whisper nghe chưa chắc thì đánh dấu, đọc sai số thì vẫn báo sai', () => {
  const r = C.readingDiff('We are open on Saturday.', '', { heardWords: [{ w: 'We', p: 0.98 }, { w: 'are', p: 0.95 }, { w: 'open', p: 0.31 }, { w: 'on', p: 0.9 }, { w: 'Sunday.', p: 0.9 }] });
  assert.strictEqual(r.words.find(w => w.w === 'open').unclear, true);
  assert.strictEqual(r.words.find(w => w.w === 'Saturday.').state, 'miss');
  const so = C.readingDiff('borrow up to 15 books', 'borrow up to 50 books');
  assert.strictEqual(so.words.find(w => w.w === '15').state, 'miss');
});

t('WAV 16-bit mono: header đúng, mẫu được kẹp trong [-1, 1]', () => {
  const wav = C.encodeWav16(new Float32Array([0, 1, -1, 2]), 16000);
  const v = new DataView(wav.buffer);
  const chu = (o, n) => String.fromCharCode(...wav.slice(o, o + n));
  assert.deepStrictEqual([chu(0, 4), chu(8, 4), chu(12, 4), chu(36, 4)], ['RIFF', 'WAVE', 'fmt ', 'data']);
  assert.deepStrictEqual([v.getUint16(20, true), v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true), v.getUint32(40, true)], [1, 1, 16000, 16, 8]);
  assert.deepStrictEqual([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true), v.getInt16(50, true)], [0, 32767, -32768, 32767]);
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
  // Bấm Đã biết lúc từ có thẻ học soạn sẵn: bỏ thẻ nhưng giữ nghĩa để còn vào được trò ôn
  const knownCard = C.markWordKnown({ id: 'kc', word: 'invoice', pos: '', meaning: '', status: 'new', learnCard: { meaning_vi: 'hóa đơn', pos: 'n' } }, '2026-11-28');
  assert.strictEqual(knownCard.learnCard, undefined);
  assert.strictEqual(knownCard.meaning, 'hóa đơn');
  assert.strictEqual(knownCard.pos, 'noun');
  assert.strictEqual(C.markWordKnown({ id: 'kd', word: 'x', meaning: 'có sẵn', status: 'new', learnCard: { meaning_vi: 'khác' } }, '2026-11-28').meaning, 'có sẵn');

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
  assert.deepStrictEqual(C.dailyNewQuota({ newLearned: 20 }, 57), { limit: 57, learned: 20, remaining: 37 });   // đợt từ IT giao hơn 50 từ/ngày
  assert.strictEqual(C.dailyNewQuota({}, 999).limit, 150);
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

t('Đợt I — Chọn ảnh TOEIC, tránh lặp gần đây, xây đề s_q34 và w_q15', () => {
  const fs = require('fs');
  const path = require('path');
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'toeic-images', 'images.json'), 'utf8'));
  assert.strictEqual(data.images.length, 32);
  const speakPool = data.images.filter(x => x.speak);
  assert.ok(speakPool.length >= 10);

  // recordRecentImages: loại trùng, đẩy mới xuống cuối, giới hạn 20 id
  let rec = C.recordRecentImages(['a', 'b', 'c'], ['b', 'd'], 20);
  assert.deepStrictEqual(rec, ['a', 'c', 'b', 'd']);
  const many = Array.from({ length: 25 }, (_, i) => 'img' + i);
  const capped = C.recordRecentImages([], many);
  assert.strictEqual(capped.length, 20);
  assert.strictEqual(capped[0], 'img5');
  assert.strictEqual(capped[19], 'img24');

  // pickToeicImages ưu tiên ảnh chưa nằm trong recentIds, rồi mới lấy ảnh cũ nhất (LRU)
  const rng = C.rng(42);
  const allSpeakIds = speakPool.map(x => x.id);
  const almostAll = allSpeakIds.slice(0, allSpeakIds.length - 1); // chừa đúng 1 ảnh tươi
  const freshId = allSpeakIds[allSpeakIds.length - 1];
  const picked = C.pickToeicImages(data.images, 2, { speakOnly: true, recentIds: almostAll, rand: rng });
  assert.strictEqual(picked.length, 2);
  assert.strictEqual(picked[0].id, freshId); // ảnh chưa dùng lên trước
  assert.strictEqual(picked[1].id, almostAll[0]); // kế đến là ảnh cũ nhất trong recentIds
  assert.ok(picked.every(x => x.speak === true));

  // buildSpeakingQ34Item và buildWritingQ15Item không trùng ảnh khi truyền excludeIds
  const sp = C.buildSpeakingQ34Item(data.images, [], { rand: C.rng(7) });
  assert.strictEqual(sp.item.images.length, 2);
  assert.strictEqual(sp.recentIds.length, 2);
  assert.ok(sp.item.images.every(im => im.file && im.desc_en && im.source && im.source.page));

  const wr = C.buildWritingQ15Item(data.images, sp.recentIds, { excludeIds: sp.item.images.map(x => x.id), rand: C.rng(9) });
  assert.strictEqual(wr.item.questions.length, 5);
  const spIds = new Set(sp.item.images.map(x => x.id));
  assert.ok(wr.item.questions.every(q => !spIds.has(q.id)));
  assert.ok(wr.item.questions.every(q => Array.isArray(q.words) && q.words.length === 2 && q.words[0] && q.words[1]));
  assert.strictEqual(wr.recentIds.length, 7);

  // toeicImageUseCounts: đếm ảnh theo lượt làm (Q3–4 + Q1–5), cộng bài thi thử đang dở, không đếm đôi
  const im = id => ({ id, file: id + '.jpg' });
  const uc = C.toeicImageUseCounts([
    { id: 'a1', kind: 's_q34', item: { images: [im('img01'), im('img02')] } },
    { id: 'a2', kind: 'w_q15', item: { questions: [im('img02'), im('img03'), im('img04'), im('img05'), im('img06')] } },
    { id: 'a3', kind: 's_q11', item: { images: [im('img09')] } }, // dạng khác: bỏ qua
    { id: 'm_s2', kind: 's_q34', item: { images: [im('img07'), im('img01')] } },
  ], { sections: [
    { kind: 's_q34', attemptId: 'm_s2', item: { images: [im('img07'), im('img01')] } }, // đã có trong attempts
    { kind: 'w_q15', attemptId: 'm_s6', item: { questions: [im('img08'), im('img02')] } },
    { kind: 's_q12', attemptId: 'm_s0', item: { text: 'x' } },
  ] });
  assert.deepStrictEqual(uc, { img01: 2, img02: 3, img03: 1, img04: 1, img05: 1, img06: 1, img07: 1, img08: 1 });
  assert.deepStrictEqual(C.toeicImageUseCounts(null, null), {});

  // pickToeicImages + useCounts: ảnh chưa từng gặp lên trước, kể cả khi ảnh đã gặp đã rơi khỏi recentIds
  const counts = {};
  allSpeakIds.forEach(id => { counts[id] = 2; });
  const never = allSpeakIds.slice(-2);
  never.forEach(id => { delete counts[id]; });
  const once = allSpeakIds[0];
  counts[once] = 1;
  const recentNever = [never[1]]; // ảnh chưa làm nhưng vừa hiện trong bài thi bị hủy
  const byUse = C.pickToeicImages(data.images, 3, { speakOnly: true, recentIds: recentNever, useCounts: counts, rand: C.rng(3) });
  assert.deepStrictEqual(byUse.map(x => x.id), [never[0], never[1], once]);
  // không truyền useCounts thì giữ cách chọn cũ
  const noUse = C.pickToeicImages(data.images, 2, { speakOnly: true, recentIds: almostAll, rand: C.rng(42) });
  assert.deepStrictEqual(noUse.map(x => x.id), [freshId, almostAll[0]]);
  // build* truyền useCounts xuống
  const spU = C.buildSpeakingQ34Item(data.images, [], { useCounts: counts, rand: C.rng(5) });
  assert.deepStrictEqual(spU.item.images.map(x => x.id).sort(), never.slice().sort());
  const wrCounts = {};
  data.images.forEach(x => { wrCounts[x.id] = 5; });
  const wrNever = data.images.filter(x => x.word_pairs && x.word_pairs.length).slice(0, 5).map(x => x.id);
  wrNever.forEach(id => { wrCounts[id] = 0; });
  const wrU = C.buildWritingQ15Item(data.images, [], { useCounts: wrCounts, rand: C.rng(6) });
  assert.deepStrictEqual(wrU.item.questions.map(x => x.id).sort(), wrNever.slice().sort());

  // w_q15 draft 8 phút với mảng 5 câu trả lời
  const t0 = 1764300000000;
  let d15 = C.writeDraftCreate('w_q15', wr.item, { startedAt: t0, now: t0 });
  assert.strictEqual(d15.minutes, 8);
  assert.deepStrictEqual(d15.answer, ['', '', '', '', '']);
  d15 = C.writeDraftUpdate(d15, ['A man is walking.', '', 'Two women are sitting.', '', ''], t0 + 60000);
  const st15 = C.writeDraftStatus(d15, t0 + 60000);
  assert.strictEqual(st15.answeredCount, 2);
  assert.strictEqual(st15.words, 8);
  assert.strictEqual(st15.leftMs, 7 * 60000);
  assert.strictEqual(st15.expired, false);
  assert.strictEqual(C.writeDraftStatus(d15, t0 + 8 * 60000).expired, true);

  // toeicReadiness đếm đúng s_q34 và w_q15
  const rdy = C.toeicReadiness([], [{ kind: 's_q34' }, { kind: 's_q12' }, { kind: 'w_q15' }]);
  assert.strictEqual(rdy.sp, 2);
  assert.strictEqual(rdy.wr, 1);
});

t('Đợt I — So khớp 2 từ bắt buộc cho Writing Q1–5 (gốc từ, bất quy tắc, cụm nhiều chữ)', () => {
  // Đổi dạng động từ bất quy tắc & quy tắc
  assert.strictEqual(C.matchRequiredWord('The woman wrote a long letter.', 'write'), true);
  assert.strictEqual(C.matchRequiredWord('She is writing notes on the table.', 'write'), true);
  assert.strictEqual(C.matchRequiredWord('Two women are sitting by the window.', 'woman'), true);
  assert.strictEqual(C.matchRequiredWord('They sat on the bench.', 'sit'), true);
  assert.strictEqual(C.matchRequiredWord('A couple is jogging along the path.', 'jog'), true);
  assert.strictEqual(C.matchRequiredWord('The man is lying on the grass.', 'lie'), true);
  assert.strictEqual(C.matchRequiredWord('Many leaves fell on the road.', 'leaf'), true);
  assert.strictEqual(C.matchRequiredWord('She carried a heavy backpack.', 'carry'), true);

  // Cụm nhiều chữ: phải đủ cụm liên tiếp, đổi dạng động từ trong cụm vẫn nhận
  assert.strictEqual(C.matchRequiredWord('A cup sits next to the laptop.', 'next to'), true);
  assert.strictEqual(C.matchRequiredWord('The next person went to the store.', 'next to'), false);
  assert.strictEqual(C.matchRequiredWord('The girl is looking at the screen.', 'look at'), true);
  assert.strictEqual(C.matchRequiredWord('Two colleagues shook hands after the meeting.', 'shake hands'), true);
  assert.strictEqual(C.matchRequiredWord('People are walking past the shop.', 'walk past'), true);
  assert.strictEqual(C.matchRequiredWord('They stood in front of the building.', 'in front of'), true);

  // Không nhận nhầm giới từ/mạo từ ngắn với từ khác
  assert.strictEqual(C.matchRequiredWord('One man stood alone.', 'on'), false);
  assert.strictEqual(C.matchRequiredWord('The book is on the desk.', 'on'), true);

  // checkWordPair & checkWritingQ15
  const okPair = C.checkWordPair('The woman is wearing headphones while looking at her phone.', ['wear', 'look at']);
  assert.strictEqual(okPair.ok, true);
  assert.deepStrictEqual(okPair.missing, []);

  const missPair = C.checkWordPair('The woman is smiling.', ['wear', 'next to']);
  assert.strictEqual(missPair.ok, false);
  assert.deepStrictEqual(missPair.missing, ['wear', 'next to']);

  const chkAll = C.checkWritingQ15(
    ['She wrote a note on paper.', '', 'He sat next to his friend.'],
    [{ words: ['write', 'paper'] }, { words: ['man', 'coffee'] }, { words: ['sit', 'next to'] }]
  );
  assert.strictEqual(chkAll.allOk, false);
  assert.strictEqual(chkAll.emptyCount, 1);
  assert.strictEqual(chkAll.warnings.length, 1);
  assert.strictEqual(chkAll.warnings[0].index, 1);
  assert.strictEqual(chkAll.warnings[0].empty, true);
});

t('Đợt I — Quy đổi điểm ước lượng 0–200 (nội suy tuyến tính, bội số 10) và mục tiêu', () => {
  assert.strictEqual(C.toeicEstimateScale(0, 35, 'speaking'), 0);
  assert.strictEqual(C.toeicEstimateScale(-2, 35, 'speaking'), 0);
  assert.strictEqual(C.toeicEstimateScale(35, 35, 'speaking'), 200);
  assert.strictEqual(C.toeicEstimateScale(28, 28, 'writing'), 200);
  assert.strictEqual(C.toeicEstimateScale(21, 35, 'speaking'), 120); // 0.60 -> 120
  assert.strictEqual(C.toeicEstimateScale(14, 28, 'writing'), 100);  // 0.50 -> 100

  // Đơn điệu tăng và luôn chia hết cho 10, nằm trong [0, 200]
  let prev = -1;
  for (let raw = 0; raw <= 35; raw++) {
    const est = C.toeicEstimateScale(raw, 35, 'speaking');
    assert.ok(est >= 0 && est <= 200 && est % 10 === 0, 'sai bội số 10 tại raw=' + raw + ': ' + est);
    assert.ok(est >= prev, 'không đơn điệu tại raw=' + raw);
    prev = est;
  }

  // Mục tiêu mặc định 130/130, làm tròn bội số 10, khoảng cách tới mục tiêu
  assert.deepStrictEqual(C.normalizeToeicTarget(null), { speaking: 130, writing: 130 });
  assert.deepStrictEqual(C.normalizeToeicTarget({ speaking: 146, writing: 250 }), { speaking: 150, writing: 200 });
  const gapShort = C.toeicTargetGap(110, 130);
  assert.strictEqual(gapShort.reached, false);
  assert.strictEqual(gapShort.shortBy, 20);
  assert.strictEqual(gapShort.overBy, 0);
  const gapOk = C.toeicTargetGap(150, 130);
  assert.strictEqual(gapOk.reached, true);
  assert.strictEqual(gapOk.shortBy, 0);
  assert.strictEqual(gapOk.overBy, 20);
  assert.strictEqual(C.toeicTargetGap(null, 130).score, null);
});

t('Đợt I — Trạng thái thi thử TOEIC bền (resume, tự chuyển phần, tổng hợp kết quả)', () => {
  assert.strictEqual(C.mockPlanSpecs('speaking').length, 6);
  assert.strictEqual(C.mockPlanSpecs('writing').length, 4);
  assert.strictEqual(C.mockPlanSpecs('both').length, 10);
  assert.deepStrictEqual(C.mockPlanSpecs('speaking').map(s => s.kind), ['s_q12', 's_q12', 's_q34', 's_q57', 's_q810', 's_q11']);
  assert.deepStrictEqual(C.mockPlanSpecs('writing').map(s => s.kind), ['w_q15', 'w_email', 'w_email', 'w_essay']);

  // Tạo phiên thi thử thu gọn (1 Speaking s_q34 2 câu + 1 Writing w_q15 8 phút + 1 Writing w_email 10 phút)
  const t0 = 1764300000000;
  const prepared = [
    { key: 'sp_q34', kind: 's_q34', qRange: 'Q3–4', label: 'Speaking Q3–4', rawMax: 6, attemptId: 'att_sp1', item: { images: [{ id: 'img01', desc_en: 'Pic 1' }, { id: 'img02', desc_en: 'Pic 2' }] } },
    { key: 'wr_q15', kind: 'w_q15', qRange: 'Q1–5', label: 'Writing Q1–5', minutes: 8, rawMax: 15, attemptId: 'att_wr1', item: { questions: [{ id: 'img03', words: ['a', 'b'] }, { id: 'img04', words: ['c', 'd'] }] } },
    { key: 'wr_q6', kind: 'w_email', qRange: 'Q6', label: 'Writing Q6', minutes: 10, rawMax: 4, attemptId: 'att_wr2', item: { email: { body: 'Hi' } } },
  ];
  let act = C.mockCreateActive('both', prepared, { id: 'mock_1', now: t0 });
  assert.strictEqual(act.sectionIdx, 0);
  assert.strictEqual(act.partIdx, 0);

  // Xong Q3, bỏ dở Q4 -> normalize vẫn đứng đúng sectionIdx=0, partIdx=1 (làm lại Q4)
  let r1 = C.mockCompleteSpeakingPart(act, 0, 0, 'There is a man working.', { hasRec: true, now: t0 + 60000 });
  assert.strictEqual(r1.finishedSection, false);
  assert.strictEqual(r1.active.sectionIdx, 0);
  assert.strictEqual(r1.active.partIdx, 1);
  assert.strictEqual(r1.active.sections[0].rec[0], true);

  // Xong Q4 -> chuyển sang phần Writing Q1–5 (sectionIdx=1)
  let r2 = C.mockCompleteSpeakingPart(r1.active, 0, 1, 'Two people are talking.', { now: t0 + 120000 });
  assert.strictEqual(r2.finishedSection, true);
  assert.strictEqual(r2.finishedExam, false);
  assert.strictEqual(r2.active.sectionIdx, 1);

  // Bắt đầu phần Writing Q1–5, lưu nháp, kiểm tra đồng hồ theo giờ thật và hoàn tất
  act = C.mockStartWritingSection(r2.active, 1, t0 + 130000);
  act = C.mockUpdateWritingAnswer(act, 1, ['Sentence one.', 'Sentence two.'], t0 + 200000);
  assert.strictEqual(C.mockWritingSectionStatus(act.sections[1], t0 + 130000 + 8 * 60000).expired, true);
  let r3 = C.mockCompleteWritingSection(act, 1, t0 + 130000 + 8 * 60000);
  assert.strictEqual(r3.active.sectionIdx, 2);
  assert.strictEqual(r3.finishedExam, false);

  act = C.mockStartWritingSection(r3.active, 2, t0 + 700000);
  act = C.mockUpdateWritingAnswer(act, 2, 'Dear John, thanks for your email.', t0 + 750000);
  let r4 = C.mockCompleteWritingSection(act, 2, t0 + 800000);
  assert.strictEqual(r4.finishedExam, true);
  assert.strictEqual(C.mockProgress(r4.active).allDone, true);

  // Tổng hợp kết quả thi thử & latestMockEstimates
  const attempts = [
    { id: 'att_sp1', kind: 's_q34', result: { parts: [{ score: 2, score_max: 3 }, { score: 3, score_max: 3 }] } },
    { id: 'att_wr1', kind: 'w_q15', result: { score: 12, score_max: 15, parts: [{ score: 3, score_max: 3 }, { score: 3, score_max: 3 }, { score: 2, score_max: 3 }, { score: 2, score_max: 3 }, { score: 2, score_max: 3 }] } },
    { id: 'att_wr2', kind: 'w_email', result: { score: 3, score_max: 4 } },
  ];
  const byId = new Map(attempts.map(a => [a.id, a]));
  const sum = C.summarizeMockResult(prepared, byId, { speaking: 130, writing: 140 });
  assert.strictEqual(sum.allGraded, true);
  assert.strictEqual(sum.speaking.raw, 5);
  assert.strictEqual(sum.speaking.max, 6);
  assert.strictEqual(sum.speaking.estimated, C.toeicEstimateScale(5, 6, 'speaking'));
  assert.strictEqual(sum.writing.raw, 15);
  assert.strictEqual(sum.writing.max, 19);
  assert.strictEqual(sum.writing.estimated, C.toeicEstimateScale(15, 19, 'writing'));

  const latest = C.latestMockEstimates([{ id: 'mock_1', finishedAt: t0 + 900000, sections: prepared }], attempts);
  assert.strictEqual(latest.speaking.score, sum.speaking.estimated);
  assert.strictEqual(latest.writing.score, sum.writing.estimated);
});

t('Trắc nghiệm nghĩa từ mới: đáp án đúng không được là phương án dài nhất', () => {
  // Ca người dùng báo: AI viết nghĩa đúng dài, đủ ý; 3 phương án nhiễu ngắn.
  const card = { wordId: 'retain_v', word: 'retain', pos: 'verb', meaning_vi: 'giữ lại, duy trì, tiếp tục nắm giữ (nhân sự, khách hàng)', distractors_vi: ['hủy bỏ hợp đồng', 'phân phối hàng hóa', 'đề xuất ý tưởng'] };
  const g = C.buildGuessOptions(card, 'step2');
  assert.strictEqual(g.options.length, 4);
  const right = g.options[g.answer];
  assert.ok(!right.includes('('), 'bỏ phần trong ngoặc: ' + right);
  const others = g.options.filter((_, i) => i !== g.answer);
  assert.ok(right.length <= Math.max(...others.map(o => o.length)) * 1.3, 'đáp án đúng vẫn dài hẳn: ' + JSON.stringify(g.options));

  // Có pool nghĩa từ khác: phương án nhiễu được chọn gần độ dài đáp án đúng; không lấy nghĩa trùng hoặc chứa đáp án đúng.
  const b = C.balancedMeaningOptions('giấy bảo hành', ['du lịch'], ['giấy bảo hành sản phẩm', 'hóa đơn bán hàng', 'hợp đồng thuê', 'sự chậm trễ kéo dài trong giao hàng']);
  assert.strictEqual(b.correct, 'giấy bảo hành');
  assert.strictEqual(b.distractors.length, 3);
  assert.ok(!b.distractors.includes('giấy bảo hành sản phẩm'));
  assert.ok(!b.distractors.includes('sự chậm trễ kéo dài trong giao hàng'), 'không lấy phương án dài hẳn khi có lựa chọn gần độ dài hơn');

  // Thống kê trên nhiều thẻ kiểu "nghĩa đúng dài": đáp án đúng là dài nhất ở ít hơn một nửa số câu.
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  let longest = 0;
  for (let i = 0; i < 60; i++) {
    const c = { wordId: 'w' + i, word: 'w' + i, meaning_vi: 'nghĩa chính ' + i + ', nghĩa phụ thứ hai, nghĩa thứ ba dài', distractors_vi: ['sai một ' + i, 'sai hai nhé ' + i, 'sai ba ' + i] };
    const o = C.buildGuessOptions(c, 's', rnd);
    const lens = o.options.map(x => x.length);
    if (lens[o.answer] === Math.max(...lens) && lens.filter(l => l === lens[o.answer]).length === 1) longest++;
  }
  assert.ok(longest < 30, 'đáp án đúng dài nhất ở ' + longest + '/60 câu');

  assert.strictEqual(C.shortSense('rút ngắn; giảm bớt'), 'rút ngắn');
  assert.ok(C.meaningPool([{ word: 'a', pos: 'verb', meaning: 'x' }, { word: 'b', pos: 'noun', meaning: 'y' }], { word: 'z', pos: 'noun' })[0] === 'y');
});

t('Đợt J — contentValuesEqual & contentDiffFields so sánh từng trường để tô diff', () => {
  assert.strictEqual(C.contentValuesEqual('a', 'a'), true);
  assert.strictEqual(C.contentValuesEqual(['a', 'b'], ['a', 'b']), true);
  assert.strictEqual(C.contentValuesEqual(['a', 'b'], ['a', 'c']), false);
  assert.strictEqual(C.contentValuesEqual({ x: 1, y: [2] }, { y: [2], x: 1 }), true);
  const diff = C.contentDiffFields(
    { id: 'c1', concept: 'Hooks', summary: 'Cũ', key_points: ['1', '2'], verified: '2026-01-01' },
    { id: 'c1', concept: 'Hooks', summary: 'Mới', key_points: ['1', '2'], verified: '2026-11-28' },
    ['concept', 'summary', 'key_points', 'verified']
  );
  assert.strictEqual(diff.length, 4);
  assert.strictEqual(diff[0].changed, false);
  assert.strictEqual(diff[1].changed, true);
  assert.strictEqual(diff[2].changed, false);
  assert.strictEqual(diff[3].changed, true);
});

t('Đợt K — Đồng hồ tập trung: tạm dừng nhiều lần, +phút, phiên cũ không có pausedMs, ngưỡng 25 phút và giờ nghỉ', () => {
  const M = 60000;
  const t0 = 1764300000000;

  // 1. Phiên cũ chỉ có { start, min }, không có pausedAt / pausedMs vẫn chạy đúng
  const legacy = { start: t0, min: 50 };
  assert.strictEqual(C.focusIsPaused(legacy), false);
  assert.strictEqual(C.focusLeft(legacy, t0 + 10 * M), 40 * M);
  assert.strictEqual(C.focusElapsedMin(legacy, t0 + 25 * M), 25);
  assert.strictEqual(C.focusLeft(legacy, t0 + 55 * M), 0);

  // 2. Tạm dừng nhiều lần (không đột biến object cũ) & ngưỡng 25 phút KHÔNG tính lúc tạm dừng
  let run = { start: t0, min: 50, pausedAt: null, pausedMs: 0 };
  // Tập trung 10 phút -> tạm dừng tại t0 + 10p
  const p1 = C.focusPause(run, t0 + 10 * M);
  assert.strictEqual(run.pausedAt, null); // hàm thuần không sửa run cũ
  assert.strictEqual(C.focusIsPaused(p1), true);
  assert.strictEqual(C.focusLeft(p1, t0 + 10 * M), 40 * M);
  // Đứng yên suốt 7 phút tạm dừng
  assert.strictEqual(C.focusLeft(p1, t0 + 17 * M), 40 * M);
  assert.strictEqual(C.focusElapsedMin(p1, t0 + 17 * M), 10);
  // Gọi pause lần nữa khi đang tạm dừng không đẩy pausedAt lên
  assert.strictEqual(C.focusPause(p1, t0 + 15 * M).pausedAt, t0 + 10 * M);

  // Tiếp tục tại t0 + 17p (đã nghỉ tạm 7 phút)
  const r1 = C.focusResume(p1, t0 + 17 * M);
  assert.strictEqual(C.focusIsPaused(r1), false);
  assert.strictEqual(r1.pausedMs, 7 * M);
  assert.strictEqual(C.focusLeft(r1, t0 + 17 * M), 40 * M);
  // Gọi resume khi đang chạy không làm đổi pausedMs
  assert.strictEqual(C.focusResume(r1, t0 + 20 * M).pausedMs, 7 * M);

  // Tập trung thêm 8 phút (tổng tập trung 18p, giờ tường 25p) -> tạm dừng lần 2 tại t0 + 25p trong 12 phút
  const p2 = C.focusPause(r1, t0 + 25 * M);
  const r2 = C.focusResume(p2, t0 + 37 * M);
  assert.strictEqual(r2.pausedMs, 19 * M);
  // Tại t0 + 40p: đồng hồ tường đã qua 40 phút nhưng thực tập trung chỉ 21 phút (< 25 phút!)
  assert.strictEqual(C.focusElapsedMin(r2, t0 + 40 * M), 21);
  assert.ok(C.focusElapsedMin(r2, t0 + 40 * M) < C.FOCUS_MIN_CREDIT);
  assert.strictEqual(C.focusLeft(r2, t0 + 40 * M), 29 * M);
  // Tập trung thêm 4 phút nữa (t0 + 44p): đạt đúng 25 phút thực tập trung
  assert.strictEqual(C.focusElapsedMin(r2, t0 + 44 * M), 25);
  assert.ok(C.focusElapsedMin(r2, t0 + 44 * M) >= C.FOCUS_MIN_CREDIT);

  // 3. Cộng phút (+5 phút) cả lúc đang chạy lẫn lúc đang tạm dừng
  const plus5 = C.focusAddMinutes(r2, 5);
  assert.strictEqual(plus5.min, 55);
  assert.strictEqual(r2.min, 50); // không đột biến r2
  assert.strictEqual(C.focusLeft(plus5, t0 + 44 * M), 30 * M);
  assert.strictEqual(C.focusElapsedMin(plus5, t0 + 44 * M), 25);

  const p2Plus5 = C.focusAddMinutes(p2, 5);
  assert.strictEqual(C.focusIsPaused(p2Plus5), true);
  assert.strictEqual(p2Plus5.min, 55);
  assert.strictEqual(C.focusLeft(p2Plus5, t0 + 30 * M), 37 * M); // 55 - 18 = 37

  // Phiên cũ không có pausedMs cộng phút vẫn giữ đúng
  const legPlus = C.focusAddMinutes(legacy, 5);
  assert.strictEqual(legPlus.min, 55);
  assert.strictEqual(legPlus.pausedMs, 0);
  assert.strictEqual(C.focusLeft(legPlus, t0 + 10 * M), 45 * M);

  // 4. Giờ nghỉ giữa phiên (breakLeft)
  assert.strictEqual(C.breakLeft(null, t0), 0);
  const brk = { start: t0, min: 10 };
  assert.strictEqual(C.breakLeft(brk, t0), 10 * M);
  assert.strictEqual(C.breakLeft(brk, t0 + 3 * M), 7 * M);
  assert.strictEqual(C.breakLeft(brk, t0 + 10 * M), 0);
  assert.strictEqual(C.breakLeft(brk, t0 + 15 * M), 0);
  // Thiếu min -> mặc định 10 phút
  assert.strictEqual(C.breakLeft({ start: t0 }, t0 + 4 * M), 6 * M);
});

t('Đợt L — Việc tiếp theo (ngữ pháp bỏ chủ điểm đã luyện hôm nay, Speaking/Writing động), detail động, migrate planV 2 & thẻ ngữ pháp', () => {
  const k = '2026-11-28';
  const topics = [
    { id: 'topic-a', title: 'Đảo ngữ Not only', group: 'Đảo ngữ / nhấn mạnh', rule: 'Not only + Aux + S + V', example: 'Not only did...', note: 'n', level: 50 },
    { id: 'topic-b', title: 'Mạo từ a/an/the', group: 'TOEIC S&W', rule: 'a/an/the', example: 'An apple', note: 'n', level: 50 },
    { id: 'topic-c', title: 'Câu điều kiện loại 2', group: 'Điều kiện', rule: 'If + V2', example: 'If I were...', note: 'n', level: 100 },
  ];
  const gMap0 = {
    'topic-a': { box: 1, due: k, n: 0, ok: 0, lapses: 0, priority: true },
    'topic-b': { box: 1, due: k, n: 0, ok: 0, lapses: 0, priority: false },
    'topic-c': { box: 4, due: '2026-12-10', n: 3, ok: 3, lapses: 0, priority: false },
  };
  const sp0 = { grammarPriority: [{ id: 'topic-a', why_vi: 'Sai đảo ngữ trong Writing' }] };
  const baseSettings = { toeicDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, dailyNewWords: 10, enabledTracks: C.DEFAULT_ENABLED_TRACKS, earlyTracks: false };

  // 1. Trước khi luyện: bước tiếp theo là A
  assert.strictEqual(C.nextGrammarTopic(topics, gMap0, sp0, k).id, 'topic-a');
  assert.strictEqual(C.resolveNextRoute('#/ngu-phap/tiep-theo', { today: k, grammarTopics: topics, state: { grammar: gMap0, studyPlan: sp0 } }), '#/ngu-phap/topic-a');

  // 2. Luyện xong A đạt (lên hộp, xóa khỏi priority) -> bước tiếp theo là B
  const gMapAfterOk = Object.assign({}, gMap0, { 'topic-a': C.reviewGrammar(gMap0['topic-a'], true, k) });
  const spAfterOk = { grammarPriority: [] };
  assert.strictEqual(C.nextGrammarTopic(topics, gMapAfterOk, spAfterOk, k).id, 'topic-b');
  assert.strictEqual(C.resolveNextRoute('ngu-phap', { today: k, grammarTopics: topics, state: { grammar: gMapAfterOk, studyPlan: spAfterOk } }), '#/ngu-phap/topic-b');

  // 3. Luyện xong A KHÔNG đạt (A vẫn nằm trong studyPlan.grammarPriority, nhưng last === k) -> VẪN bỏ qua A và chuyển sang B
  const gMapAfterFail = Object.assign({}, gMap0, { 'topic-a': C.reviewGrammar(gMap0['topic-a'], false, k) });
  assert.strictEqual(gMapAfterFail['topic-a'].last, k);
  assert.strictEqual(C.grammarDueList(topics, gMapAfterFail, sp0, k)[0].topic.id, 'topic-a');
  assert.strictEqual(C.nextGrammarDueList(topics, gMapAfterFail, sp0, k).map(x => x.topic.id).join(','), 'topic-b');
  assert.strictEqual(C.nextGrammarTopic(topics, gMapAfterFail, sp0, k).id, 'topic-b');

  // 4. Luyện xong cả A và B trong hôm nay -> hết chủ điểm, về '#/ngu-phap'
  const gMapAllDoneToday = Object.assign({}, gMapAfterOk, { 'topic-b': C.reviewGrammar(gMap0['topic-b'], true, k) });
  assert.strictEqual(C.nextGrammarTopic(topics, gMapAllDoneToday, spAfterOk, k), null);
  assert.strictEqual(C.resolveNextRoute('ngu-phap', { today: k, grammarTopics: topics, state: { grammar: gMapAllDoneToday, studyPlan: spAfterOk } }), '#/ngu-phap');

  // Qua ngày hôm sau: A bị fail hôm qua (due = 2026-11-29) lại quay về đầu danh sách
  assert.strictEqual(C.nextGrammarTopic(topics, gMapAfterFail, sp0, '2026-11-29').id, 'topic-a');

  // 5. Speaking & Writing tiếp theo: luôn chọn dạng làm ít nhất tính tới lúc bấm
  assert.strictEqual(C.nextSpeakingKind([]), 's_q12');
  assert.strictEqual(C.resolveNextRoute('speaking', { state: { attempts: [] } }), '#/toeic/s_q12');
  assert.strictEqual(C.nextSpeakingKind([{ kind: 's_q12' }]), 's_q34');
  assert.strictEqual(C.resolveNextRoute('#/speaking/tiep-theo', { state: { attempts: [{ kind: 's_q12' }, { kind: 's_q34' }] } }), '#/toeic/s_q57');
  assert.strictEqual(C.nextWritingKind([]), 'w_q15');
  assert.strictEqual(C.resolveNextRoute('writing', { state: { attempts: [{ kind: 'w_q15' }] } }), '#/toeic/w_email');
  assert.strictEqual(C.resolveNextRoute('writing', { state: { attempts: [{ kind: 'w_q15' }, { kind: 'w_email' }] } }), '#/toeic/w_essay');

  // 6. planStepDetail tính động mỗi lần vẽ Hôm nay
  const gStep0 = { id: 'grammar', kind: 'grammar', progress: 0, target: 2, detail: 'chữ cũ lúc sáng' };
  const detG0 = C.planStepDetail(gStep0, k, { grammarTopics: topics, state: { grammar: gMap0, studyPlan: sp0 }, settings: baseSettings });
  assert.ok(detG0.includes('bắt đầu: Đảo ngữ Not only'), detG0);

  const gStep1 = { id: 'grammar', kind: 'grammar', progress: 1, target: 2, detail: 'chữ cũ lúc sáng' };
  const detG1 = C.planStepDetail(gStep1, k, { grammarTopics: topics, state: { grammar: gMapAfterOk, studyPlan: spAfterOk }, settings: baseSettings });
  assert.ok(detG1.includes('tiếp theo: Mạo từ a/an/the'), detG1);
  assert.ok(!detG1.includes('Đảo ngữ Not only'), detG1);

  const spStep = { id: 'speaking', kind: 'speaking', progress: 1, target: 2, detail: 'Gợi ý: Speaking Q1–2 (lúc sáng)' };
  const detSp = C.planStepDetail(spStep, k, { state: { attempts: [{ kind: 's_q12' }] }, settings: baseSettings });
  assert.ok(detSp.includes('Speaking Q3–4') && detSp.includes('1/30 bài'), detSp);

  const spRerolled = { id: 'speaking', kind: 'speaking', progress: 0, target: 2, rerolled: true, suggestedKind: 's_q11', href: '#/toeic/s_q11' };
  const detSpR = C.planStepDetail(spRerolled, k, { state: { attempts: [{ kind: 's_q12' }] }, settings: baseSettings });
  assert.ok(detSpR.includes('Speaking Q11') && detSpR.includes('1/30 bài'), detSpR);

  // 7. migrateDayPlanRoutes: kế hoạch planV 2 cũ tự đổi href sang route động và giữ nguyên tiến độ
  const oldV2 = {
    planV: 2,
    rerolled: false,
    full: false,
    xp: 45,
    quests: [
      { id: 'grammar', kind: 'grammar', label: 'Ngữ pháp: luyện 2 chủ điểm', target: 2, progress: 1, xp: 45, href: '#/ngu-phap/topic-a' },
      { id: 'speaking', kind: 'speaking', label: 'Speaking: làm 2 bài', target: 2, progress: 1, xp: 45, href: '#/toeic/s_q12', suggestedKind: 's_q12' },
      { id: 'writing', kind: 'writing', label: 'Writing: làm 1 bài', target: 1, progress: 0, xp: 40, href: '#/toeic/w_q15', suggestedKind: 'w_q15' },
      { id: 'thesis', kind: 'thesis', label: 'Khóa luận', target: 2, progress: 1, xp: 50, href: '#/khoa-luan' },
    ],
  };
  const mig1 = C.migrateDayPlanRoutes(oldV2);
  assert.strictEqual(mig1.changed, true);
  assert.strictEqual(oldV2.quests[0].href, '#/ngu-phap/topic-a'); // không đột biến bản gốc
  assert.strictEqual(mig1.day.quests[0].href, '#/ngu-phap/tiep-theo');
  assert.strictEqual(mig1.day.quests[0].progress, 1);
  assert.strictEqual(mig1.day.quests[1].href, '#/speaking/tiep-theo');
  assert.strictEqual(mig1.day.quests[1].progress, 1);
  assert.strictEqual(mig1.day.quests[2].href, '#/writing/tiep-theo');
  assert.strictEqual(mig1.day.quests[3].href, '#/khoa-luan');
  assert.strictEqual(mig1.day.xp, 45);
  // Chạy lần 2 không báo changed nữa
  assert.strictEqual(C.migrateDayPlanRoutes(mig1.day).changed, false);
  // Bước speaking đã rerolled giữ nguyên dạng đã đổi, còn grammar bản nhẹ vẫn đổi sang tiep-theo
  const rerolledV2 = {
    planV: 2,
    rerolled: true,
    quests: [
      { id: 'grammar', kind: 'grammar', target: 1, progress: 0, rerolled: true, light: true, href: '#/ngu-phap/topic-a' },
      { id: 'speaking', kind: 'speaking', target: 2, progress: 0, rerolled: true, suggestedKind: 's_q810', href: '#/toeic/s_q810' },
    ],
  };
  const migR = C.migrateDayPlanRoutes(rerolledV2);
  assert.strictEqual(migR.changed, true);
  assert.strictEqual(migR.day.quests[0].href, '#/ngu-phap/tiep-theo');
  assert.strictEqual(migR.day.quests[1].href, '#/toeic/s_q810');

  // 8. grammarVerdictInfo & grammarBuildSessionRecord
  const vOk = C.grammarVerdictInfo({ ok: true, used_structure: true });
  assert.strictEqual(vOk.cls, 'ok');
  assert.strictEqual(vOk.title, 'Chính xác!');
  assert.strictEqual(vOk.badgeText, 'Đúng cấu trúc');

  const vPartial = C.grammarVerdictInfo({ ok: false, used_structure: true });
  assert.strictEqual(vPartial.cls, 'warn');
  assert.strictEqual(vPartial.title, 'Đúng cấu trúc · chưa khớp ý đề');
  assert.strictEqual(vPartial.badgeText, '');

  const vBadStruct = C.grammarVerdictInfo({ ok: false, used_structure: false });
  assert.strictEqual(vBadStruct.cls, 'bad');
  assert.strictEqual(vBadStruct.title, 'Chưa đúng rồi');
  assert.strictEqual(vBadStruct.badgeText, 'Chưa dùng đúng cấu trúc');

  const sess = C.grammarBuildSessionRecord(topics[0], [
    {
      q: { type: 'write', prompt_vi: 'Viết 1 câu về đồng nghiệp dùng Not only...', sample: 'Not only did Minh finish on time, but he also helped new hires.' },
      ok: false,
      used_structure: true,
      user: 'Not only did Phuc complete the project in time, but he also helped me a lot with my course-work',
      fixed: 'Not only did Phuc complete the project on time, but he also helped new members.',
      why: 'Đúng cấu trúc nhưng in time lệch sắc thái và chưa đúng ý đề đồng nghiệp.',
      better: 'Not only did Minh complete the project on time, but he also mentored new hires.',
      rechecks: [{ sentence: 'Not only did Phuc complete the project on time, but he also supported new teammates.', ok: true, used_structure: true, fixed: 'Not only did Phuc complete the project on time, but he also supported new teammates.', why_vi: 'Rất tốt!', t: 2000 }],
      discuss: [
        { role: 'user', text: 'in time sai hẳn hay chỉ kém tự nhiên?' },
        { role: 'assistant', text: 'Không sai ngữ pháp, nhưng on time hợp với đúng hạn deadline hơn.', follow_hint: 'Xem thêm ví dụ on time vs in time?' },
        { role: 'user', text: '   ' }, // bị lọc bỏ
      ],
    },
  ], { id: 'gp_1', t: 3000, day: k, ok: 0, total: 1, passed: false, prevBox: 1, nextBox: 1 });
  assert.strictEqual(sess.topicId, 'topic-a');
  assert.strictEqual(sess.ok, 0); // chấm lại và bàn luận KHÔNG đổi điểm lần đầu
  assert.strictEqual(sess.items[0].used_structure, true);
  assert.strictEqual(sess.items[0].rechecks.length, 1);
  assert.strictEqual(sess.items[0].rechecks[0].ok, true);
  assert.strictEqual(sess.items[0].discuss.length, 2);
  assert.strictEqual(sess.items[0].discuss[1].follow_hint, 'Xem thêm ví dụ on time vs in time?');
});

t('Đợt M — dsaErrorDiagnostics trích lỗi đúng dòng/cột từ chuỗi lỗi thật của C++, Python, JavaScript', () => {
  // 1. C++ Compile Error thật từ g++ (gồm error, warning, bỏ note: và bỏ harness_main.cpp)
  const cppErr = [
    'In file included from harness_main.cpp:42:',
    'solution.cpp: In member function \'std::vector<int> Solution::twoSum(std::vector<int>&, int)\':',
    'solution.cpp:5:12: error: expected \';\' before \'return\'',
    '    5 |     return {};',
    '      |            ^',
    'solution.cpp:4:9: warning: unused variable \'tmp\' [-Wunused-variable]',
    'solution.cpp:4:9: note: suggested alternative: \'tm\'',
    'harness_main.cpp:210:5: error: unrelated harness line',
    'C:\\Users\\HP\\AppData\\Local\\Temp\\dsa\\solution.cpp:9:3: fatal error: bad.h: No such file or directory',
  ].join('\n');
  const cppDiags = C.dsaErrorDiagnostics({ verdict: 'Compile Error', error: cppErr, results: [] }, 'cpp');
  assert.strictEqual(cppDiags.length, 3);
  assert.deepStrictEqual(cppDiags[0], { line: 4, col: 9, severity: 'warning', message: "unused variable 'tmp' [-Wunused-variable]" });
  assert.deepStrictEqual(cppDiags[1], { line: 5, col: 12, severity: 'error', message: "expected ';' before 'return'" });
  assert.deepStrictEqual(cppDiags[2], { line: 9, col: 3, severity: 'error', message: 'bad.h: No such file or directory' });

  // 2. Python SyntaxError (trong result.error) và Runtime Error lặp trên nhiều test (trong results[i].error -> tự loại trùng)
  const pySyn = C.dsaErrorDiagnostics({ verdict: 'Runtime Error', error: "SyntaxError (dòng 3): expected ':'", results: [] }, 'python');
  assert.deepStrictEqual(pySyn, [{ line: 3, col: 1, severity: 'error', message: "SyntaxError: expected ':'" }]);

  const pyRe = C.dsaErrorDiagnostics({
    verdict: 'Runtime Error',
    error: '',
    results: [
      { index: 0, passed: false, error: 'ZeroDivisionError (dòng 6): division by zero' },
      { index: 1, passed: false, error: 'ZeroDivisionError (dòng 6): division by zero' },
      { index: 2, passed: false, error: 'IndexError (dòng 8): list index out of range' },
    ],
  }, 'python');
  assert.strictEqual(pyRe.length, 2);
  assert.strictEqual(pyRe[0].line, 6);
  assert.ok(pyRe[0].message.includes('ZeroDivisionError'));
  assert.strictEqual(pyRe[1].line, 8);
  assert.ok(pyRe[1].message.includes('IndexError'));

  // 3. JavaScript (Web Worker) lỗi biên dịch và runtime
  const jsSyn = C.dsaErrorDiagnostics({ verdict: 'Runtime Error', error: "SyntaxError (dòng 2): Unexpected token ';'", results: [] }, 'js');
  assert.deepStrictEqual(jsSyn, [{ line: 2, col: 1, severity: 'error', message: "SyntaxError: Unexpected token ';'" }]);

  const jsRe = C.dsaErrorDiagnostics({
    verdict: 'Runtime Error',
    results: [{ index: 0, passed: false, error: 'ReferenceError (dòng 4): ans is not defined' }],
  }, 'js');
  assert.deepStrictEqual(jsRe, [{ line: 4, col: 1, severity: 'error', message: 'ReferenceError: ans is not defined' }]);

  // 4. Accepted hoặc Time Limit không có dòng cụ thể -> mảng rỗng
  assert.deepStrictEqual(C.dsaErrorDiagnostics({ verdict: 'Accepted', results: [] }, 'cpp'), []);
  assert.deepStrictEqual(C.dsaErrorDiagnostics({ verdict: 'Time Limit', error: 'Quá giới hạn 2 giây', results: [] }, 'js'), []);
});

t('Đợt M — dsaDiffHint & dsaDiffDetail chỉ ra chỗ lệch đầu tiên (mảng, 2D, chuỗi, bool, null/rỗng)', () => {
  // Bằng nhau -> rỗng
  assert.strictEqual(C.dsaDiffHint([1, 2], [1, 2]), '');
  assert.strictEqual(C.dsaDiffDetail([1, 2], [1, 2]).kind, 'equal');

  // Mảng khác độ dài
  assert.strictEqual(C.dsaDiffHint([1, 2, 3], [1, 2]), 'Mong đợi 3 phần tử, nhận 2');
  assert.strictEqual(C.dsaDiffDetail([1, 2, 3], [1, 2]).kind, 'array-len');
  assert.ok(C.dsaDiffHint([1, 2], []).includes('mảng rỗng'));

  // Mảng khác ở vị trí [2]
  assert.strictEqual(C.dsaDiffHint([1, 2, 4], [1, 2, 5]), 'Khác ở vị trí [2]: mong đợi 4, nhận 5');
  const dArr = C.dsaDiffDetail([1, 2, 4], [1, 2, 5]);
  assert.strictEqual(dArr.kind, 'array-elem');
  assert.deepStrictEqual(dArr.path, [2]);

  // Mảng 2 chiều khác ở [1][0] và khác độ dài hàng con
  const h2d = C.dsaDiffHint([[1, 2], [3, 4]], [[1, 2], [9, 4]]);
  assert.strictEqual(h2d, 'Khác ở vị trí [1][0]: mong đợi 3, nhận 9');
  assert.deepStrictEqual(C.dsaDiffDetail([[1, 2], [3, 4]], [[1, 2], [9, 4]]).path, [1, 0]);
  assert.strictEqual(C.dsaDiffHint([[1, 2], [3, 4]], [[1, 2], [3]]), 'Khác ở vị trí [1]: mong đợi 2 phần tử, nhận 1');

  // Chuỗi: khác ký tự đầu tiên, thiếu ký tự, chuỗi rỗng
  const dStr = C.dsaDiffDetail('hello', 'hxllo');
  assert.strictEqual(dStr.kind, 'string');
  assert.strictEqual(dStr.charIndex, 1);
  assert.ok(dStr.hint.includes('[1]') && dStr.hint.includes('"e"') && dStr.hint.includes('"x"'), dStr.hint);

  const dStrShort = C.dsaDiffDetail('hello', 'hel');
  assert.strictEqual(dStrShort.charIndex, 3);
  assert.ok(dStrShort.hint.includes('độ dài 5') && dStrShort.hint.includes('nhận 3'), dStrShort.hint);

  assert.ok(C.dsaDiffHint('abc', '').includes('chuỗi rỗng'));

  // true/false
  assert.strictEqual(C.dsaDiffHint(true, false), 'Mong đợi true, nhưng nhận false');

  // null / undefined / khác kiểu
  assert.ok(C.dsaDiffHint([1, 2], null).includes('null'));
  assert.ok(C.dsaDiffHint(5, undefined).includes('undefined'));
  assert.ok(C.dsaDiffHint([1], 1).includes('Khác kiểu dữ liệu'));
});

t('Đợt M — Khóa luận: cộng phút theo bước, link VS Code, chuẩn hóa summary, giữ step khi tạm dừng/+phút', () => {
  // Cộng phút theo bước
  const byStep = C.thesisMinutesByStep([
    { t: 1000, min: 50, step: 'b28', stepTitle: 'Bước 28 · Thu thập' },
    { t: 2000, min: 35, step: 'b28' },
    { t: 3000, min: 50, step: 'b34' },
    { t: 4000, min: 50 }, // phiên chung không gắn bước
    { t: 5000, min: 0, step: 'b34' },
  ]);
  assert.deepStrictEqual(byStep, { b28: 85, b34: 50 });

  // Trạng thái xong / bỏ qua
  assert.strictEqual(C.thesisIsDoneStatus('Xong'), true);
  assert.strictEqual(C.thesisIsDoneStatus('Bỏ qua'), true);
  assert.strictEqual(C.thesisIsDoneStatus('Đang làm'), false);
  assert.strictEqual(C.thesisIsDoneStatus('Chưa làm'), false);

  // Link VS Code: đổi \ sang /, encodeURI, gắn :dòng
  assert.strictEqual(
    C.thesisVscodeUrl('E:\\baitap\\KLTN\\KLTN\\ke_hoach\\KE_HOACH.md', 412),
    'vscode://file/E:/baitap/KLTN/KLTN/ke_hoach/KE_HOACH.md:412'
  );
  assert.strictEqual(
    C.thesisVscodeUrl('E:\\my folder\\kế hoạch.md', 15),
    'vscode://file/E:/my%20folder/k%E1%BA%BF%20ho%E1%BA%A1ch.md:15'
  );
  assert.strictEqual(C.thesisVscodeUrl('', 10), '');

  // Các hàm đồng hồ tập trung giữ nguyên step và stepTitle
  const t0 = 1764300000000;
  const run0 = { start: t0, min: 50, pausedAt: null, pausedMs: 0, step: 'b28', stepTitle: 'Bước 28 · API' };
  const p = C.focusPause(run0, t0 + 600000);
  assert.strictEqual(p.step, 'b28');
  assert.strictEqual(p.stepTitle, 'Bước 28 · API');
  const r = C.focusResume(p, t0 + 900000);
  assert.strictEqual(r.step, 'b28');
  assert.strictEqual(r.stepTitle, 'Bước 28 · API');
  const a = C.focusAddMinutes(r, 5);
  assert.strictEqual(a.step, 'b28');
  assert.strictEqual(a.stepTitle, 'Bước 28 · API');

  // thesisNormalizeSummary rút gọn gọn để lưu trong S.thesisSummary
  const norm = C.thesisNormalizeSummary({
    fetchedAt: '2026-11-28T09:00:00Z',
    summary: { tasks: 194, tasksDone: 118, pct: 61, hoursLeft: 86.5, daysLeft: 33, hoursPerDay: 2.6 },
    next: [{ step: 'b33', stepLabel: 'Bước 33', stepTitle: 'Khóa cấu hình', overdue: true, task: { id: '33.1', text: 'Chọn cấu hình cuối' } }],
  });
  assert.strictEqual(norm.hoursLeft, 86.5);
  assert.strictEqual(norm.daysLeft, 33);
  assert.strictEqual(norm.hoursPerDay, 2.6);
  assert.strictEqual(norm.tasksDone, 118);
  assert.strictEqual(norm.tasks, 194);
  assert.strictEqual(norm.nextTask.step, 'b33');
  assert.strictEqual(norm.nextTask.taskText, 'Chọn cấu hình cuối');
  assert.strictEqual(C.thesisNormalizeSummary(null), null);
});

t('Đợt M — dailyPlan & planStepDetail tính số phiên khóa luận theo thesisSummary và mức trần thesisMaxSessions', () => {
  const k = '2026-11-28';
  const baseSet = {
    toeicDate: '2026-12-25',
    thesisDate: '2026-12-31',
    thesisTargetHours: 40,
    thesisMaxSessions: 4,
    dailyNewWords: 10,
    enabledTracks: C.DEFAULT_ENABLED_TRACKS,
    earlyTracks: false,
  };

  // 1. Có thesisSummary: hoursPerDay = 2.6 -> ceil(2.6 * 60 / 50) = ceil(3.12) = 4 phiên (đúng mức trần 4)
  const ts1 = { hoursLeft: 86, daysLeft: 33, hoursPerDay: 2.6, fetchedAt: '2026-11-28T08:00:00Z' };
  const next1 = [{ step: 'b33', stepLabel: 'Bước 33', stepTitle: 'Khóa cấu hình', task: { id: '33.1', text: 'Tạo tag khóa' } }];
  const plan1 = C.dailyPlan(k, { settings: baseSet, thesisSummary: ts1, thesisNext: next1, state: { thesis: [] } });
  const th1 = plan1.find(s => s.id === 'thesis');
  assert.ok(th1);
  assert.strictEqual(th1.target, 4);
  assert.strictEqual(th1.href, '#/khoa-luan');
  assert.ok(th1.detail.includes('Sheet: còn ~86 giờ / 33 ngày ≈ 2.6 giờ/ngày · mức trần 4 phiên'), th1.detail);
  assert.ok(th1.detail.includes('Bước 33 · Khóa cấu hình: Tạo tag khóa'), th1.detail);

  // 2. Đổi thesisMaxSessions = 6 và hoursPerDay = 5 -> ceil(300 / 50) = 6 phiên; với max = 2 thì kẹp ở 2
  const tsHeavy = { hoursLeft: 165, daysLeft: 33, hoursPerDay: 5, fetchedAt: '2026-11-28T08:00:00Z' };
  const planMax6 = C.dailyPlan(k, { settings: Object.assign({}, baseSet, { thesisMaxSessions: 6 }), thesisSummary: tsHeavy, state: { thesis: [] } });
  assert.strictEqual(planMax6.find(s => s.id === 'thesis').target, 6);
  const planMax2 = C.dailyPlan(k, { settings: Object.assign({}, baseSet, { thesisMaxSessions: 2 }), thesisSummary: tsHeavy, state: { thesis: [] } });
  assert.strictEqual(planMax2.find(s => s.id === 'thesis').target, 2);

  // 3. hoursPerDay rất nhỏ (0.2h/ngày) -> kẹp tối thiểu 1 phiên; hoursLeft = 0 -> bỏ bước khóa luận
  const tsLight = { hoursLeft: 5, daysLeft: 33, hoursPerDay: 0.2, fetchedAt: '2026-11-28T08:00:00Z' };
  assert.strictEqual(C.dailyPlan(k, { settings: baseSet, thesisSummary: tsLight, state: { thesis: [] } }).find(s => s.id === 'thesis').target, 1);

  const tsDone = { hoursLeft: 0, daysLeft: 33, hoursPerDay: 0, fetchedAt: '2026-11-28T08:00:00Z' };
  assert.strictEqual(C.dailyPlan(k, { settings: baseSet, thesisSummary: tsDone, state: { thesis: [] } }).find(s => s.id === 'thesis'), undefined);

  // 4. Không có dữ liệu sheet -> quay về cách cũ dùng thesisTargetHours (40h / 33 ngày -> 2 phiên)
  const planFallback = C.dailyPlan(k, { settings: baseSet, thesisSummary: null, state: { thesis: [] } });
  const thFb = planFallback.find(s => s.id === 'thesis');
  assert.ok(thFb);
  assert.strictEqual(thFb.target, 2);
  assert.ok(thFb.detail.includes('Đã làm 0/40 giờ'), thFb.detail);
});

t('Đợt N — renderSimpleMarkdown an toàn (escape HTML, **đậm**, `code`, danh sách "- ")', () => {
  // 1. Escape XSS trước khi định dạng
  const xss = C.renderSimpleMarkdown('<script>alert(1)</script> **đậm** `<img onerror=x>` & "quote"');
  assert.ok(!xss.includes('<script>') && !xss.includes('<img'));
  assert.ok(xss.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(xss.includes('<strong>đậm</strong>'));
  assert.ok(xss.includes('<code>&lt;img onerror=x&gt;</code>'));
  assert.ok(xss.includes('&amp; &quot;quote&quot;'));

  // 2. **`main`** (đậm bọc code) và ** bên trong `code` không bị đổi thành <strong>
  const mixed = C.renderSimpleInlineMarkdown('Hàm **`main`** và `2 ** 3` là **rất quan trọng**');
  assert.strictEqual(mixed, 'Hàm <strong><code>main</code></strong> và <code>2 ** 3</code> là <strong>rất quan trọng</strong>');

  // 3. Đoạn văn và danh sách gạch đầu dòng (kể cả không có dòng trống ngăn cách)
  const md = 'Đoạn mở đầu:\n- Mục **một** dùng `val`\n- Mục hai\n\nĐoạn kết.';
  const html = C.renderSimpleMarkdown(md);
  assert.strictEqual(html, '<p>Đoạn mở đầu:</p><ul><li>Mục <strong>một</strong> dùng <code>val</code></li><li>Mục hai</li></ul><p>Đoạn kết.</p>');
  assert.strictEqual(C.renderSimpleMarkdown(''), '');
});

t('renderSimpleMarkdown: khối code ``` có tô màu, danh sách đánh số, quên đóng ``` vẫn hiện', () => {
  const md = 'Gắn token:\n```ts\nconfig.headers.Authorization = `Bearer ${t}`; // <gắn>\n```\n1. Lấy token\n2. Gắn vào header';
  const thuong = C.renderSimpleMarkdown(md);
  assert.ok(thuong.includes('<pre class="md-code" data-lang="ts"><code>config.headers.Authorization = `Bearer ${t}`; // &lt;gắn&gt;</code></pre>'));
  assert.ok(thuong.endsWith('<ol><li>Lấy token</li><li>Gắn vào header</li></ol>'));
  const toMau = C.renderSimpleMarkdown('```kotlin\nval a = 1\n```', { highlight: (code, lang) => '<i>' + lang + ':' + code + '</i>' });
  assert.strictEqual(toMau, '<pre class="md-code" data-lang="kotlin"><code><i>kotlin:val a = 1</i></code></pre>');
  assert.ok(C.renderSimpleMarkdown('```\nfun x()').includes('<pre class="md-code"><code>fun x()</code></pre>'));
});

t('Đợt N — Xưởng Kotlin: tiến độ bài, prereq, thống kê chương, khái niệm, chuỗi ngày, xáo quiz và dailyPlan', () => {
  const fs = require('fs');
  const path = require('path');
  const cur = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'kotlin', 'curriculum.json'), 'utf8'));
  const c01 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'kotlin', 'lessons', 'c01.json'), 'utf8'));
  const roadmap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'roadmap.json'), 'utf8'));

  // 1. Helpers cơ bản
  assert.strictEqual(C.kotlinHasMain('fun main() { println(1) }'), true);
  assert.strictEqual(C.kotlinHasMain('fun main(args: Array<String>) {}'), true);
  assert.strictEqual(C.kotlinHasMain('fun add(a: Int, b: Int) = a + b'), false);

  const ready = C.kotlinReadyLessons(cur);
  assert.ok(ready.length >= 6);
  assert.strictEqual(ready[0].id, 'c01-l01');
  assert.strictEqual(C.kotlinFindLesson(cur, 'c01-l01').chapterId, 'c01');
  assert.strictEqual(C.kotlinFindLesson(cur, 'khong-ton-tai'), null);

  // 2. Bắt đầu trắng: bài kế tiếp là c01-l01, trạng thái todo, prereq c01-l02 chưa xong
  let lab = C.blankKotlinLab();
  assert.strictEqual(C.kotlinNextLesson(cur, lab).id, 'c01-l01');
  assert.strictEqual(C.kotlinLessonStatus('c01-l01', lab, c01.lessons[0]), 'todo');
  const unmet02 = C.kotlinUnmetPrereqs(cur.chapters[0].lessons[1], cur, lab);
  assert.strictEqual(unmet02.length, 1);
  assert.strictEqual(unmet02[0].id, 'c01-l01');

  // 3. Mở bài c01-l01 -> in_progress; làm từng bài tập và quiz -> chỉ xong khi ĐỦ mọi bài tập + đã làm quiz
  const t27 = Date.parse('2026-11-27T10:00:00Z');
  const t28 = Date.parse('2026-11-28T10:00:00Z');
  const l1 = c01.lessons[0];
  let sync = C.kotlinSyncLessonStatus(lab, l1, { markStarted: true, today: '2026-11-27', now: t27 });
  lab = sync.kotlinLab;
  assert.strictEqual(sync.status, 'in_progress');
  assert.strictEqual(sync.justDone, false);

  // Thử sai rồi đúng cho bài tập đầu tiên
  const ex1 = l1.exercises[0];
  let rFail = C.kotlinRecordExerciseResult(lab, ex1.id, { accepted: false, hintsShown: 2, today: '2026-11-27', now: t27 + 1000 });
  lab = rFail.kotlinLab;
  assert.strictEqual(rFail.firstSolve, false);
  assert.strictEqual(lab.exercises[ex1.id].attempts, 1);
  assert.strictEqual(lab.exercises[ex1.id].hintsShown, 2);
  assert.strictEqual(C.kotlinIsExerciseDone(lab.exercises[ex1.id]), false);

  let rOk = C.kotlinRecordExerciseResult(lab, ex1.id, { accepted: true, today: '2026-11-27', now: t27 + 2000 });
  lab = rOk.kotlinLab;
  assert.strictEqual(rOk.firstSolve, true);
  assert.strictEqual(lab.exercises[ex1.id].attempts, 2);
  assert.strictEqual(lab.exercises[ex1.id].hintsShown, 2); // giữ hintsShown cũ

  // Giải lại lần 2 không tính firstSolve
  let rOk2 = C.kotlinRecordExerciseResult(lab, ex1.id, { accepted: true, today: '2026-11-27', now: t27 + 3000 });
  assert.strictEqual(rOk2.firstSolve, false);

  // Giải hết các bài tập BẮT BUỘC còn lại của bài 1 (bỏ qua bài "Luyện thêm"), nhưng CHƯA làm quiz -> bài chưa xong
  const core1 = l1.exercises.filter(e => !e.extra);
  assert.strictEqual(core1[0].id, ex1.id);
  for (let i = 1; i < core1.length; i++) {
    lab = C.kotlinRecordExerciseResult(lab, core1[i].id, { accepted: true, today: '2026-11-27', now: t27 + 4000 + i * 1000 }).kotlinLab;
  }
  const exCnt1 = C.kotlinLessonExercisesCount(l1.id, lab, l1);
  assert.strictEqual(exCnt1.solved, core1.length);
  assert.strictEqual(exCnt1.total, core1.length);
  assert.strictEqual(exCnt1.extraSolved, 0);
  assert.strictEqual(exCnt1.extraTotal, l1.exercises.length - core1.length);
  assert.strictEqual(C.kotlinCheckLessonDone(l1, lab), false);

  // Làm quiz với 1 câu sai (index 1) -> vẫn hoàn thành bài và ghi câu sai vào danh sách ôn
  const qRes = C.kotlinRecordQuizResult(lab, l1.id, [1, 1, 99], l1.quiz.length, { today: '2026-11-28', now: t28 });
  lab = qRes.kotlinLab;
  assert.deepStrictEqual(qRes.quiz.wrong, [1]);
  assert.strictEqual(qRes.quiz.correct, l1.quiz.length - 1);
  assert.strictEqual(C.kotlinCheckLessonDone(l1, lab), true);

  sync = C.kotlinSyncLessonStatus(lab, l1, { today: '2026-11-28', now: t28 + 1000 });
  lab = sync.kotlinLab;
  assert.strictEqual(sync.status, 'done');
  assert.strictEqual(sync.justDone, true);
  // Bài "Luyện thêm" chưa làm vẫn không chặn việc xong bài; làm xong thì được đếm riêng
  const extra1 = l1.exercises.filter(e => e.extra);
  if (extra1.length) {
    const lab2 = C.kotlinRecordExerciseResult(lab, extra1[0].id, { accepted: true, today: '2026-11-28', now: t28 + 1500 }).kotlinLab;
    const cnt2 = C.kotlinLessonExercisesCount(l1.id, lab2, l1);
    assert.strictEqual(cnt2.extraSolved, 1);
    assert.strictEqual(cnt2.solved, core1.length);
    assert.strictEqual(C.kotlinCheckLessonDone(l1, lab2), true);
  }
  // Bài tổng hợp: chỉ bài bắt buộc quyết định "xong bài"
  const fake = { id: 'x-l01', exercises: [{ id: 'x-l01-e1' }, { id: 'x-l01-e2', extra: true }], quiz: [] };
  let labF = C.kotlinRecordExerciseResult({}, 'x-l01-e2', { accepted: true, today: '2026-11-28', now: t28 }).kotlinLab;
  assert.strictEqual(C.kotlinCheckLessonDone(fake, labF), false);
  labF = C.kotlinRecordExerciseResult(labF, 'x-l01-e1', { accepted: true, today: '2026-11-28', now: t28 + 1 }).kotlinLab;
  assert.strictEqual(C.kotlinCheckLessonDone(fake, labF), true);
  assert.deepStrictEqual(C.kotlinLessonExercisesCount('x-l01', labF, fake), { solved: 1, total: 1, extraSolved: 1, extraTotal: 1 });
  // Đồng bộ lần 2 không báo justDone nữa
  assert.strictEqual(C.kotlinSyncLessonStatus(lab, l1, { today: '2026-11-28', now: t28 + 2000 }).justDone, false);

  // 4. Sau khi xong c01-l01: bài kế tiếp là c01-l02, prereq c01-l02 đã thỏa, concepts đã học gồm concepts bài 1
  assert.strictEqual(C.kotlinNextLesson(cur, lab).id, 'c01-l02');
  assert.deepStrictEqual(C.kotlinUnmetPrereqs(cur.chapters[0].lessons[1], cur, lab), []);
  const learned = C.kotlinLearnedConcepts(cur, lab);
  l1.concepts.forEach(c => assert.ok(learned.includes(c), 'thiếu concept đã học ' + c));

  // kotlinConceptsForReview cho c01-l02 gồm concepts bài 1 + bài 2, không chứa concepts chương 2
  const forRev = C.kotlinConceptsForReview(cur, lab, 'c01-l02');
  cur.chapters[0].lessons[1].concepts.forEach(c => assert.ok(forRev.includes(c)));
  assert.ok(!forRev.includes('coroutines'));

  // 5. Thống kê chương 1, chuỗi ngày học (27/11 và 28/11 -> 2 ngày) và tổng quan Xưởng Kotlin
  const ch1Stats = C.kotlinChapterStats(cur.chapters[0], lab, c01);
  assert.strictEqual(ch1Stats.doneLessons, 1);
  assert.strictEqual(ch1Stats.totalLessons, c01.lessons.length);
  assert.strictEqual(ch1Stats.exercisesSolved, core1.length);
  assert.strictEqual(ch1Stats.projectDone, false);

  const labStats = C.kotlinLabStats(cur, lab, '2026-11-28', { c01 });
  assert.strictEqual(labStats.doneLessons, 1);
  assert.strictEqual(labStats.exercisesSolved, core1.length);
  assert.strictEqual(labStats.streak.count, 2);
  assert.strictEqual(labStats.streak.activeToday, true);
  assert.strictEqual(labStats.wrongQuizCount, 1);
  assert.strictEqual(labStats.wrongQuizLessons[0].lessonId, 'c01-l01');

  // Chuỗi ngày bị đứt khi bỏ qua 2 ngày
  assert.strictEqual(C.kotlinLabStreak(lab, '2026-11-30').count, 0);
  // Hôm qua học, hôm nay chưa học -> vẫn giữ chuỗi 2 ngày
  const stYest = C.kotlinLabStreak(lab, '2026-11-29');
  assert.strictEqual(stYest.count, 2);
  assert.strictEqual(stYest.activeToday, false);

  // 6. kotlinNextAfterLesson: bài giữa -> bài kế tiếp; bài cuối chương 1 -> project c01
  assert.strictEqual(C.kotlinNextAfterLesson(cur, 'c01-l01').href, '#/kotlin/bai/c01-l02');
  const lastC01 = cur.chapters[0].lessons[cur.chapters[0].lessons.length - 1];
  const afterLast = C.kotlinNextAfterLesson(cur, lastC01.id);
  assert.strictEqual(afterLast.kind, 'project');
  assert.strictEqual(afterLast.href, '#/kotlin/project/c01');

  // 7. Xáo đáp án quiz cố định theo seed, giữ đúng đáp án thật
  const q0 = l1.quiz[0];
  const shA = C.kotlinQuizShuffledOptions(q0, 'c01-l01#0');
  const shB = C.kotlinQuizShuffledOptions(q0, 'c01-l01#0');
  assert.deepStrictEqual(shA, shB);
  assert.strictEqual(shA.options.length, q0.options.length);
  assert.strictEqual(shA.options[shA.answer], q0.options[q0.answer]);

  // 8. Tích hợp dailyPlan, resolveNextRoute, planStepDetail, applyEvent, rerollQuest và upgradeDayPlan
  const ctx = {
    vocab: [],
    state: { attempts: [], thesis: [], grammar: {}, kotlinLab: lab, studyPlan: C.blankStudyPlan() },
    roadmap,
    kotlinCurriculum: cur,
    today: '2026-11-28',
    settings: { toeicDate: '2026-12-25', thesisDate: '2026-12-31', thesisTargetHours: 40, dailyNewWords: 10, enabledTracks: C.DEFAULT_ENABLED_TRACKS, earlyTracks: false },
  };
  const plan = C.dailyPlan('2026-11-28', ctx);
  const ktStep = plan.find(s => s.id === 'kotlin');
  assert.ok(ktStep);
  assert.strictEqual(ktStep.href, '#/kotlin/tiep-theo');
  assert.strictEqual(ktStep.detail, 'Tiếp theo: ' + cur.chapters[0].lessons[1].title);
  assert.strictEqual(C.resolveNextRoute('kotlin', ctx), '#/kotlin/bai/c01-l02');

  let day = { planV: 2, quests: plan, rerolled: false, full: false };
  // Đổi việc bước kotlin -> bản nhẹ (không biến thành interview/dsa gây trùng bước job)
  const rerolledKt = C.rerollQuest(day, 'kotlin', ctx);
  assert.strictEqual(rerolledKt.quests.find(q => q.id === 'kotlin').kind, 'kotlin');
  assert.ok(rerolledKt.quests.find(q => q.id === 'kotlin').label.includes('(bản nhẹ)'));

  // Xong 2 bài Kotlin (chỉ tiêu planV 3) -> đánh dấu xong bước kotlin
  day = C.applyEvent(day, 'kotlin', 1).day;
  assert.strictEqual(day.quests.find(q => q.id === 'kotlin').progress, 1);
  assert.ok(!day.quests.find(q => q.id === 'kotlin').done);
  day = C.applyEvent(day, 'kotlin', 1).day;
  assert.strictEqual(day.quests.find(q => q.id === 'kotlin').done, true);

  // upgradeDayPlan từ ngày cũ có job.kind === 'kotlin' -> giữ tiến độ ở bước 'kotlin' mới, KHÔNG nhân đôi sang bước 'job'
  const legacyKtJob = {
    planV: 2,
    quests: [{ id: 'job', kind: 'kotlin', group: 'job', label: 'Kotlin cũ', target: 1, progress: 1, done: true, href: '#/kotlin' }],
  };
  const upKt = C.upgradeDayPlan(legacyKtJob, plan);
  assert.strictEqual(upKt.quests.find(q => q.id === 'kotlin').progress, 1);
  assert.strictEqual(upKt.quests.filter(q => q.kind === 'kotlin').length, 1);
});

t('Đợt O: normalizeKotlinLab giữ steps và drafts cả chuỗi (Phần 1) lẫn object (Phần 2)', () => {
  const blank = C.blankKotlinLab();
  assert.deepStrictEqual(blank.steps, {});

  const legacy = {
    lessons: { 'c01-l01': { status: 'done', startedAt: 1, doneAt: 2 } },
    exercises: { 'c01-l01-e1': { status: 'done', attempts: 1, solvedAt: 2, hintsShown: 0 } },
    drafts: {
      'c01-l01-e1': 'fun main() { println("hi") }', // nháp cũ Phần 1 (chuỗi)
      'c09-l03-e1': { 'DieuHuongIntent.kt': 'package vn.tramhoc.lab.bai', 'ChiTietActivity.kt': 'class ChiTietActivity', bad: 123 },
      invalidArr: ['a'],
      invalidNum: 42,
    },
    steps: {
      'c09-l01:3': [true, 1, false, 0],
      'c09-l01-e1': [true, true],
      badNotArr: { a: true },
    },
    days: ['2026-11-28'],
  };
  const norm = C.normalizeKotlinLab(legacy);
  // Nháp chuỗi cũ của Phần 1 giữ nguyên không mất
  assert.strictEqual(norm.drafts['c01-l01-e1'], 'fun main() { println("hi") }');
  // Nháp nhiều file của Phần 2 giữ các key string và loại bỏ giá trị không phải chuỗi
  assert.deepStrictEqual(norm.drafts['c09-l03-e1'], {
    'DieuHuongIntent.kt': 'package vn.tramhoc.lab.bai',
    'ChiTietActivity.kt': 'class ChiTietActivity',
  });
  assert.strictEqual(norm.drafts.invalidArr, undefined);
  assert.strictEqual(norm.drafts.invalidNum, undefined);
  // Steps chỉ giữ mảng boolean
  assert.deepStrictEqual(norm.steps['c09-l01:3'], [true, true, false, false]);
  assert.deepStrictEqual(norm.steps['c09-l01-e1'], [true, true]);
  assert.strictEqual(norm.steps.badNotArr, undefined);
  // Không giữ tham chiếu trực tiếp tới object cũ
  norm.drafts['c09-l03-e1']['DieuHuongIntent.kt'] = 'changed';
  assert.strictEqual(legacy.drafts['c09-l03-e1']['DieuHuongIntent.kt'], 'package vn.tramhoc.lab.bai');

  // kotlinLessonStatus nhận biết cả nháp dạng object và bước đã tick
  assert.strictEqual(C.kotlinLessonStatus('c09-l03', { drafts: { 'c09-l03-e1': { 'A.kt': 'fun a() {}' } } }), 'in_progress');
  assert.strictEqual(C.kotlinLessonStatus('c09-l02', { drafts: { 'c09-l02-e1': { 'A.kt': '   ' } } }), 'todo');
  assert.strictEqual(C.kotlinLessonStatus('c09-l01', { steps: { 'c09-l01:3': [false, true] } }), 'in_progress');
  assert.strictEqual(C.kotlinLessonStatus('c09-l04', { steps: { 'c09-l04:1': [false, false] } }), 'todo');
});

t('Đợt O: androidForegroundOk kiểm tra app đang mở trên điện thoại', () => {
  // Đạt không có prefix
  const ok1 = C.androidForegroundOk('vn.sinhvien.xinchao');
  assert.strictEqual(ok1.ok, true);
  assert.ok(ok1.reason.includes('vn.sinhvien.xinchao'));

  // Đạt có prefix
  const ok2 = C.androidForegroundOk('com.example.xinchao', 'com.example');
  assert.strictEqual(ok2.ok, true);

  // Thiếu package
  const empty = C.androidForegroundOk('');
  assert.strictEqual(empty.ok, false);

  // Màn hình chính / launcher / home / systemui (không phân biệt hoa thường)
  ['com.sec.android.app.launcher', 'com.google.android.apps.nexuslauncher', 'com.miui.HOME', 'com.android.SystemUI'].forEach(p => {
    const r = C.androidForegroundOk(p, '');
    assert.strictEqual(r.ok, false, 'phải từ chối ' + p);
    assert.ok(r.reason.length > 0);
  });

  // Sai prefix
  const wrongPref = C.androidForegroundOk('com.other.app', 'com.example');
  assert.strictEqual(wrongPref.ok, false);
  assert.ok(wrongPref.reason.includes('com.example'));
});

t('Đợt O: androidCheckSummary gom đủ các nhánh verdict và needPrepare/needSetup', () => {
  // needSetup & needPrepare & lỗi kết nối
  const setup = C.androidCheckSummary({ ok: false, needSetup: true, error: 'Chưa tìm thấy Android SDK' });
  assert.strictEqual(setup.tone, 'warn');
  assert.ok(setup.lines[0].includes('Android SDK'));

  const prep = C.androidCheckSummary({ ok: false, needPrepare: true, error: 'Phòng lab chưa chuẩn bị' });
  assert.strictEqual(prep.tone, 'warn');
  assert.ok(prep.label.includes('chưa chuẩn bị'));

  const netErr = C.androidCheckSummary({ ok: false, error: 'Mất kết nối' });
  assert.strictEqual(netErr.tone, 'bad');
  assert.strictEqual(netErr.lines[0], 'Mất kết nối');

  // Accepted
  const ac = C.androidCheckSummary({ ok: true, verdict: 'Accepted', passed: 4, total: 4, results: [] });
  assert.strictEqual(ac.tone, 'ok');
  assert.ok(ac.label.includes('4/4'));
  assert.deepStrictEqual(ac.lines, []);

  // Wrong Answer
  const wa = C.androidCheckSummary({
    ok: true,
    verdict: 'Wrong Answer',
    passed: 2,
    total: 3,
    results: [
      { name: 'test 1', status: 'OK' },
      { name: 'test 2', status: 'OK' },
      { name: 'bấm Home: thêm onPause, onStop', status: 'WA', expected: '[a, b]', actual: '[a]' },
    ],
  });
  assert.strictEqual(wa.tone, 'bad');
  assert.ok(wa.label.includes('2/3'));
  assert.ok(wa.lines[0].includes('bấm Home'));
  assert.ok(wa.lines[0].includes('[a, b]'));

  // Runtime Error
  const re = C.androidCheckSummary({
    ok: true,
    verdict: 'Runtime Error',
    passed: 1,
    total: 2,
    results: [
      { name: 'ok', status: 'OK' },
      { name: 'tên null', status: 'RE', file: 'ChuaCrash.kt', line: 10, message: 'NullPointerException' },
    ],
  });
  assert.strictEqual(re.tone, 'bad');
  assert.ok(re.label.includes('Lỗi khi chạy'));
  assert.ok(re.lines[0].includes('ChuaCrash.kt dòng 10'));

  // Compile Error (diagnostics + error)
  const ce = C.androidCheckSummary({
    ok: true,
    verdict: 'Compile Error',
    diagnostics: [{ file: 'LoiChao.kt', line: 5, col: 10, severity: 'error', message: 'Unresolved reference', hint: 'Kiểm tra chính tả' }],
    error: '',
  });
  assert.strictEqual(ce.tone, 'bad');
  assert.strictEqual(ce.label, 'Lỗi biên dịch');
  assert.ok(ce.lines[0].includes('LoiChao.kt dòng 5'));
  assert.ok(ce.lines[0].includes('Kiểm tra chính tả'));

  const ceSig = C.androidCheckSummary({
    ok: true,
    verdict: 'Compile Error',
    diagnostics: [],
    error: 'Code biên dịch được nhưng chưa khớp tên hàm',
  });
  assert.strictEqual(ceSig.tone, 'bad');
  assert.ok(ceSig.lines[0].includes('chưa khớp tên hàm'));

  // Time Limit Exceeded
  const tle = C.androidCheckSummary({ ok: true, verdict: 'Time Limit Exceeded', error: 'Quá 240 giây' });
  assert.strictEqual(tle.tone, 'warn');
  assert.ok(tle.label.includes('Quá thời gian'));

  // Error
  const er = C.androidCheckSummary({ ok: true, verdict: 'Error', error: 'Không đọc được XML' });
  assert.strictEqual(er.tone, 'bad');
  assert.strictEqual(er.lines[0], 'Không đọc được XML');
});

t('Xưởng Kotlin Phần 3: id chương p01/p02 được nhận như c01–c17', () => {
  assert.strictEqual(C.kotlinIsChapterId('c13'), true);
  assert.strictEqual(C.kotlinIsChapterId('p01'), true);
  assert.strictEqual(C.kotlinIsChapterId(' p02 '), true);
  assert.strictEqual(C.kotlinIsChapterId('p1'), false);
  assert.strictEqual(C.kotlinIsChapterId('x01'), false);
  assert.strictEqual(C.kotlinIsChapterId('c013'), false);
  assert.strictEqual(C.kotlinIsChapterId(''), false);

  assert.strictEqual(C.kotlinChapterIdOf('p01-l03'), 'p01');
  assert.strictEqual(C.kotlinChapterIdOf('p02-l07-e1'), 'p02');
  assert.strictEqual(C.kotlinChapterIdOf('c08-project'), 'c08');
  assert.strictEqual(C.kotlinChapterIdOf('c13'), 'c13');
  assert.strictEqual(C.kotlinChapterIdOf('p01x'), '');
  assert.strictEqual(C.kotlinChapterIdOf('../c01'), '');
  assert.strictEqual(C.kotlinChapterIdOf(null), '');

  assert.strictEqual(C.kotlinIsExerciseId('p01-l02-e1'), true);
  assert.strictEqual(C.kotlinIsExerciseId('c13-l01-e2'), true);
  assert.strictEqual(C.kotlinIsExerciseId('c08-project'), true);
  assert.strictEqual(C.kotlinIsExerciseId('p01-l02'), false);
  assert.strictEqual(C.kotlinIsExerciseId('p01-l02-e1/../x'), false);
  assert.strictEqual(C.kotlinIsExerciseId('q01-l01-e1'), false);

  assert.strictEqual(C.kotlinChapterLabel('c09'), 'Chương 9');
  assert.strictEqual(C.kotlinChapterLabel('p01'), 'Project 1');
  assert.strictEqual(C.kotlinChapterLabel('p02'), 'Project 2');
  assert.strictEqual(C.kotlinChapterLabel('khac'), 'KHAC');

  assert.strictEqual(C.kotlinIsAndroidPart('android'), true);
  assert.strictEqual(C.kotlinIsAndroidPart('project'), true);
  assert.strictEqual(C.kotlinIsAndroidPart('kotlin'), false);
  assert.strictEqual(C.kotlinIsAndroidPart(undefined), false);

  // Chương project đã có nội dung: bài học tìm được, bài kế tiếp nối từ c17 sang p01, và hết p01 thì sang p02
  const cur = { chapters: [
    { id: 'c17', part: 'android', ready: true, title: 'Kiểm thử', lessons: [{ id: 'c17-l01', title: 'A' }] },
    { id: 'p01', part: 'project', ready: true, title: 'Project 1', lessons: [{ id: 'p01-l01', title: 'Khởi tạo' }, { id: 'p01-l02', title: 'Room' }] },
    { id: 'p02', part: 'project', ready: true, title: 'Project 2', lessons: [{ id: 'p02-l01', title: 'Hilt' }] },
  ] };
  const f = C.kotlinFindLesson(cur, 'p01-l02');
  assert.strictEqual(f.chapterId, 'p01');
  assert.strictEqual(f.part, 'project');
  assert.strictEqual(C.kotlinNextAfterLesson(cur, 'c17-l01').href, '#/kotlin/bai/p01-l01');
  assert.strictEqual(C.kotlinNextAfterLesson(cur, 'p01-l02').href, '#/kotlin/bai/p02-l01');
  assert.strictEqual(C.kotlinNextAfterLesson(cur, 'p02-l01'), null);
  assert.deepStrictEqual(C.kotlinReadyLessons(cur).map(l => l.id), ['c17-l01', 'p01-l01', 'p01-l02', 'p02-l01']);

  // Mốc trên trang dự án → bài hướng dẫn trong Xưởng Kotlin (chỉ chương đã có nội dung)
  const cur2 = { chapters: [
    { id: 'p01', ready: true, lessons: [{ id: 'p01-l01', title: 'Khởi tạo', milestone: 'kt1-m1' }, { id: 'p01-l02', title: 'Room', milestone: 'kt1-m2' }] },
    { id: 'p02', ready: false, lessons: [{ id: 'p02-l01', title: 'Hilt', milestone: 'kt2-m1' }] },
  ] };
  assert.deepStrictEqual(C.kotlinLessonForMilestone(cur2, 'kt1-m2'), { id: 'p01-l02', title: 'Room', chapterId: 'p01' });
  assert.strictEqual(C.kotlinLessonForMilestone(cur2, 'kt2-m1'), null);
  assert.strictEqual(C.kotlinLessonForMilestone(cur2, 'kt1-m9'), null);
  assert.strictEqual(C.kotlinLessonForMilestone(cur2, ''), null);
  assert.strictEqual(C.kotlinLessonForMilestone(null, 'kt1-m1'), null);
});

t('Xưởng Kotlin Phần 3: curriculum.json có p01, p02 và mỗi bài trỏ đúng mốc trên trang dự án', () => {
  const fs = require('fs');
  const path = require('path');
  const cur = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'kotlin', 'curriculum.json'), 'utf8'));
  const roadmap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'roadmap.json'), 'utf8'));
  const tracks = { p01: 'kotlin-project-1', p02: 'kotlin-project-2' };
  Object.entries(tracks).forEach(([chId, trackId]) => {
    const ch = cur.chapters.find(c => c.id === chId);
    assert.ok(ch && ch.ready, chId + ' phải có nội dung');
    assert.ok(ch.lessons.length >= 5 && ch.lessons.length <= 8, chId + ' cần 5–8 mốc, đang có ' + ch.lessons.length);
    const msIds = new Set(roadmap.tracks.find(t => t.id === trackId).milestones.map(m => m.id));
    ch.lessons.forEach(l => {
      assert.ok(msIds.has(l.milestone), l.id + ' trỏ tới mốc không có trong ' + trackId + ': ' + l.milestone);
      assert.strictEqual(C.kotlinChapterIdOf(l.id), chId);
    });
    assert.strictEqual(C.kotlinLessonForMilestone(cur, ch.lessons[0].milestone).id, ch.lessons[0].id);
  });
});

t('kế hoạch ngày planV 3: bước Ôn tập đếm mục cũ đến hạn/còn yếu (không tính mục vừa làm hôm nay)', () => {
  const k = '2026-11-29';
  const state = {
    attempts: [],
    concepts: {
      a: { n: 1, sum: 4, last: 4, day: '2026-11-20', box: 2, due: '2026-11-21' },   // đến hạn
      b: { n: 1, sum: 2, last: 2, day: '2026-11-28', box: 1, due: '2026-11-29' },   // đến hạn
      c: { n: 1, sum: 2, last: 2, day: k, box: 1, due: '2026-11-30' },              // vừa trả lời hôm nay
      d: { n: 2, sum: 10, last: 5, day: '2026-11-28', box: 4, due: '2026-12-12' }, // còn lâu
    },
    dsa: {
      x: { solved: true, attempts: 1, lastAt: Date.parse('2026-11-01T10:00:00'), srs: { box: 1, last: 2, day: '2026-11-20', due: '2026-11-21', n: 1 } },
      y: { solved: false, attempts: 2, lastAt: Date.parse('2026-11-27T10:00:00') },                  // làm dở từ hôm trước
      z: { solved: true, attempts: 1, srs: { box: 2, last: 4, day: k, due: '2026-12-02', n: 1 } },   // vừa ôn hôm nay
    },
    kotlinLab: { exercises: { 'c01-l02-e1': { status: 'solved', attempts: 3, solvedAt: Date.parse('2026-11-20T10:00:00'), srs: { box: 1, last: 2, day: '2026-11-20', due: '2026-11-21', n: 1 } } } },
  };
  const ctx = { vocab: [], state, settings: { toeicDate: '2026-12-25', enabledTracks: C.DEFAULT_ENABLED_TRACKS }, today: k };
  const rc = C.planReviewCounts(ctx, k);
  assert.deepStrictEqual(rc, { interview: 2, dsa: 2, kotlin: 1, cppAlgo: 0, toeic: 0, rn: 0, flows: 0, ielts: 0, total: 5 });
  const plan = C.dailyPlan(k, ctx);
  const ot = plan.find(s => s.id === 'on_tap');
  assert.ok(ot, 'phải có bước Ôn tập');
  assert.strictEqual(ot.kind, 'on_tap');
  assert.strictEqual(ot.group, 'review');
  assert.strictEqual(ot.target, 5);
  assert.strictEqual(ot.href, '#/on-tap/tiep-theo');
  assert.ok(ot.detail.includes('Phỏng vấn 2') && ot.detail.includes('DSA 2') && ot.detail.includes('Kotlin 1'));
  // Tắt track thì không đếm; không có mục nào thì không có bước Ôn tập
  const off = C.planReviewCounts(Object.assign({}, ctx, { settings: { enabledTracks: { interview: false, dsa: false } } }), k);
  assert.strictEqual(off.total, 1);
  assert.ok(!C.dailyPlan(k, { vocab: [], state: { attempts: [] }, today: k }).some(s => s.id === 'on_tap'));
  // Chỉ tiêu tối đa ON_TAP_CAP
  const many = {};
  for (let i = 0; i < 20; i++) many['m' + i] = { n: 1, last: 2, day: '2026-11-20', box: 1, due: '2026-11-21' };
  assert.strictEqual(C.dailyPlan(k, { vocab: [], state: { attempts: [], concepts: many }, today: k }).find(s => s.id === 'on_tap').target, C.ON_TAP_CAP);

  // Câu/bài nào tính là mục Ôn tập
  assert.strictEqual(C.ivCountsAsReview(state.concepts.a, k), true);
  assert.strictEqual(C.ivCountsAsReview(state.concepts.c, k), false);
  assert.strictEqual(C.ivCountsAsReview(state.concepts.d, k), false);
  assert.strictEqual(C.ivCountsAsReview(undefined, k), false);         // thẻ mới là câu mới
  assert.strictEqual(C.dsaCountsAsReview(state.dsa.x, k), true);
  assert.strictEqual(C.dsaCountsAsReview(state.dsa.y, k), true);
  assert.strictEqual(C.dsaCountsAsReview(state.dsa.z, k), false);
  assert.strictEqual(C.dsaReviewReason(state.dsa.y, k), 'chua-xong');

  // TOEIC: mở từ Ôn tập, hoặc dạng đề đang yếu trước lượt này
  const weak = { id: 'w1', kind: 'w_email', t: Date.parse('2026-11-25T10:00:00'), item: { topic: 'a' }, result: { score: 1, max: 4 } };
  const now = { id: 'w2', kind: 'w_email', t: Date.parse('2026-11-29T10:00:00'), item: { topic: 'b' }, result: null };
  assert.strictEqual(C.toeicCountsAsReview([weak, now], now, k, false), true);
  assert.strictEqual(C.toeicCountsAsReview([now], now, k, false), false);
  assert.strictEqual(C.toeicCountsAsReview([now], now, k, true), true);
});

t('làm trước phần ngày mai: chỉ bước đã xong, phần dư ghi vào ngày mai, tới mai giữ nguyên đã xong', () => {
  const today = {
    planV: C.PLAN_V, full: false, quests: [
      { id: 'review', kind: 'vocab', target: 10, progress: 10, done: true, xp: 30, label: 'Ôn 10 từ' },
      { id: 'grammar', kind: 'grammar', target: 2, progress: 1, xp: 45, label: 'Ngữ pháp: luyện 2 chủ điểm' },
      { id: 'kotlin', kind: 'kotlin', target: 2, progress: 2, done: true, xp: 60, label: 'Kotlin: học 2 bài' },
      { id: 'on_tap', kind: 'on_tap', target: 3, progress: 3, done: true, xp: 38, label: 'Ôn tập' },
    ],
  };
  const tomorrow = { planV: C.PLAN_V, full: false, preplanned: true, quests: [
    { id: 'grammar', kind: 'grammar', target: 2, progress: 0, xp: 45, label: 'Ngữ pháp: luyện 2 chủ điểm' },
    { id: 'kotlin', kind: 'kotlin', target: 2, progress: 0, xp: 60, label: 'Kotlin: học 2 bài' },
    { id: 'job-dsa', kind: 'dsa', target: 1, progress: 0, xp: 40, label: 'DSA: giải 1 bài' },
  ] };
  // Không bật được cho bước chưa xong, ôn từ đến hạn và Ôn tập
  assert.strictEqual(C.armWorkAhead(today, 'grammar'), today);
  assert.strictEqual(C.armWorkAhead(today, 'review'), today);
  assert.strictEqual(C.armWorkAhead(today, 'on_tap'), today);
  assert.strictEqual(C.canWorkAhead(today.quests[2]), true);
  const armed = C.armWorkAhead(today, 'kotlin');
  assert.strictEqual(armed.quests.find(q => q.id === 'kotlin').ahead, true);
  // Kế hoạch hôm nay được tính lại (đồng bộ khóa luận, đổi Cài đặt) vẫn giữ lựa chọn làm trước
  const reArmed = C.upgradeDayPlan(armed, armed.quests.map(q => Object.assign({}, q, { progress: 0, done: undefined, ahead: undefined })));
  assert.strictEqual(reArmed.quests.find(q => q.id === 'kotlin').ahead, true);
  assert.strictEqual(reArmed.quests.find(q => q.id === 'kotlin').done, true);

  // Chưa bật thì phần làm thêm không sang ngày mai
  const r0 = C.applyEventAhead(today, tomorrow, 'kotlin', 1);
  assert.strictEqual(r0.aheadUsed, 0);
  assert.strictEqual(r0.nextDay.quests.find(q => q.id === 'kotlin').progress, 0);
  // Bật rồi: 1 bài -> ngày mai 1/2; thêm 1 -> ngày mai xong sẵn (doneAhead)
  const r1 = C.applyEventAhead(armed, tomorrow, 'kotlin', 1);
  assert.strictEqual(r1.aheadUsed, 1);
  assert.strictEqual(r1.nextDay.quests.find(q => q.id === 'kotlin').progress, 1);
  assert.strictEqual(r1.aheadCompleted.length, 0);
  const r2 = C.applyEventAhead(r1.day, r1.nextDay, 'kotlin', 1);
  const nk = r2.nextDay.quests.find(q => q.id === 'kotlin');
  assert.strictEqual(nk.done, true);
  assert.strictEqual(nk.doneAhead, true);
  assert.strictEqual(r2.aheadCompleted.length, 1);
  // Ngày mai đã xong thì không cộng nữa
  assert.strictEqual(C.applyEventAhead(r2.day, r2.nextDay, 'kotlin', 1).aheadUsed, 0);
  // Bước hôm nay chưa xong (chỉ tiêu tăng sau khi bật): phần còn thiếu tính cho hôm nay trước, phần dư mới sang mai
  const g = C.armWorkAhead(Object.assign({}, today, { quests: today.quests.map(q => (q.id === 'grammar' ? Object.assign({}, q, { progress: 2, done: true }) : q)) }), 'grammar');
  const gHalf = Object.assign({}, g, { quests: g.quests.map(q => (q.id === 'grammar' ? Object.assign({}, q, { progress: 1, done: false }) : q)) });
  const rg = C.applyEventAhead(gHalf, tomorrow, 'grammar', 2);
  assert.strictEqual(rg.day.quests.find(q => q.id === 'grammar').done, true);
  assert.strictEqual(rg.nextDay.quests.find(q => q.id === 'grammar').progress, 1);
  assert.deepStrictEqual(C.aheadProgressList(r2.nextDay).map(x => x.id + ':' + x.progress + '/' + x.target + (x.done ? ' xong' : '')), ['kotlin:2/2 xong']);

  // Tới mai kế hoạch tính lại (chỉ tiêu có thể khác) nhưng bước đã làm trước vẫn xong
  const freshTomorrow = [
    { id: 'review', kind: 'vocab', target: 20, progress: 0 },
    { id: 'kotlin', kind: 'kotlin', target: 3, progress: 0, label: 'Kotlin: học 3 bài' },
    { id: 'job-dsa', kind: 'dsa', target: 1, progress: 0 },
  ];
  const up = C.upgradeDayPlan(r2.nextDay, freshTomorrow);
  const upKt = up.quests.find(q => q.kind === 'kotlin');
  assert.strictEqual(upKt.done, true);
  assert.strictEqual(upKt.doneAhead, true);
  assert.strictEqual(upKt.target, 2);
  assert.ok(!up.quests.find(q => q.id === 'review').done);
});

t('thi thử: phần nói chỉ lấy chữ từ Whisper, xong phần với chuỗi rỗng không xóa bản Whisper đã về', () => {
  const t0 = 1764300000000;
  const prepared = [
    { key: 'sp_q34', kind: 's_q34', qRange: 'Q3–4', label: 'Speaking Q3–4', rawMax: 6, attemptId: 'att_sp1', item: { images: [{ id: 'img01', desc_en: 'Pic 1' }, { id: 'img02', desc_en: 'Pic 2' }] } },
  ];
  let act = C.mockCreateActive('speaking', prepared, { id: 'mock_w', now: t0 });
  // Whisper về trước khi phần được đánh dấu xong
  act = C.mockApplyWhisper(act, 0, 0, { text: 'A man is fixing a bike.', speech: { soTu: 6 } });
  const r = C.mockCompleteSpeakingPart(act, 0, 0, '', { now: t0 + 60000 });
  assert.strictEqual(r.active.sections[0].parts[0].transcript, 'A man is fixing a bike.');
  assert.strictEqual(r.active.sections[0].parts[0].done, true);
  // Whisper về sau (thường gặp): chuỗi rỗng trước, bản Whisper điền vào sau
  const r2 = C.mockCompleteSpeakingPart(r.active, 0, 1, '', { now: t0 + 120000 });
  assert.strictEqual(r2.active.sections[0].parts[1].transcript, '');
  const a2 = C.mockApplyWhisper(r2.active, 0, 1, { text: 'Two people are talking.' });
  assert.strictEqual(a2.sections[0].parts[1].transcript, 'Two people are talking.');
  assert.strictEqual(a2.sections[0].parts[1].asr, 'whisper');
  // Gõ tay (máy chưa có Whisper) vẫn ghi như cũ
  const act3 = C.mockCreateActive('speaking', prepared, { id: 'mock_x', now: t0 });
  assert.strictEqual(C.mockCompleteSpeakingPart(act3, 0, 0, '  I typed this. ', { now: t0 }).active.sections[0].parts[0].transcript, 'I typed this.');
});

t('thi thử: bản chữ do Gemini nghe được giữ asr gemini, không bị chuỗi rỗng ghi đè; daNgheLai nhận cả Gemini lẫn Whisper', () => {
  const t0 = 1764300000000;
  const prepared = [
    { key: 'sp_q34', kind: 's_q34', qRange: 'Q3–4', label: 'Speaking Q3–4', rawMax: 6, attemptId: 'att_g1', item: { images: [{ id: 'img01', desc_en: 'Pic 1' }, { id: 'img02', desc_en: 'Pic 2' }] } },
  ];
  let act = C.mockCreateActive('speaking', prepared, { id: 'mock_g', now: t0 });
  act = C.mockApplyWhisper(act, 0, 0, { text: 'A man is fixing a bike.', speech: { soTu: 6 }, engine: 'gemini' });
  assert.strictEqual(act.sections[0].parts[0].asr, 'gemini');
  const r = C.mockCompleteSpeakingPart(act, 0, 0, '', { now: t0 + 60000 });
  assert.strictEqual(r.active.sections[0].parts[0].transcript, 'A man is fixing a bike.');
  // Lưu lại rồi nạp lại (normalize) vẫn giữ asr gemini
  assert.strictEqual(C.mockNormalizeActive(JSON.parse(JSON.stringify(r.active))).sections[0].parts[0].asr, 'gemini');
  // Không ghi engine (bản cũ) thì là Whisper
  assert.strictEqual(C.mockApplyWhisper(r.active, 0, 1, { text: 'Two people.' }).sections[0].parts[1].asr, 'whisper');
  assert.strictEqual(C.daNgheLai({ asr: 'gemini' }), true);
  assert.strictEqual(C.daNgheLai({ asr: 'whisper' }), true);
  assert.strictEqual(C.daNgheLai({ asr: 'trinh-duyet' }), false);
  assert.strictEqual(C.daNgheLai(null), false);
});

t('đọc to: bản chữ máy bịa / không nghe ra bị nhận ra, còn đọc sai vài chỗ hay đọc dở thì không', () => {
  const p = "Looking to upgrade your home office? Visit Horizon Electronics on Oak Street this Saturday for our annual spring clearance! Enjoy up to thirty percent off laptops, monitors, and wireless keyboards. Our doors open at nine a.m., and the first fifty customers receive a free USB hub. Don't miss these incredible savings at Horizon Electronics!";
  // Các bản chữ thật lấy từ lần thử ngày 29/11 (Gemini nghe bản ghi micro kém)
  const bia = C.readingUnheard(p, 'If your office is like most, you are probably tired of sitting at a desk all day. One way to get out and enjoy fresh air is to join a jogging club. We meet every Monday and Thursday at 5 in front of the building. Everyone is welcome to join us.');
  assert.strictEqual(bia.unheard, true);
  assert.ok(bia.pct < 25 && bia.dungChuNghe < 50);
  assert.strictEqual(C.readingUnheard(p, "I'm joining on Saturday enjoying").unheard, true);
  // Đọc đúng gần hết (Gemini 99%) và Whisper nghe nhầm vài chữ (83%): bình thường
  assert.strictEqual(C.readingUnheard(p, "Looking to upgrade your home office? Visit Horizon Electronics on Oak Street this Saturday for our annual spring clearance. Enjoys up to 30% off laptops, monitors, and wireless keyboards. Our doors open at 9 a.m., and the first 50 customers receive a free USB hub. Don't miss this these incredible savings at Horizon Electronics.").unheard, false);
  assert.strictEqual(C.readingUnheard(p, 'Looking to operate your home office? Visit Horizon Electronics on off street this Saturday for our annual spring clearance.').unheard, false);
  // Đọc dở hai câu đầu: khớp ít nhưng chữ nghe được đều có trong bài, là đọc thiếu chứ không phải máy không nghe ra
  const docDo = C.readingUnheard(p, 'Looking to upgrade your home office? Visit Horizon Electronics on Oak Street.');
  assert.deepStrictEqual([docDo.unheard, docDo.dungChuNghe], [false, 100]);
  // Không có đoạn văn hoặc không có chữ: không kết luận ở đây (chỗ khác đã báo "không nghe ra chữ nào")
  assert.strictEqual(C.readingUnheard('', 'hello').unheard, false);
  assert.strictEqual(C.readingUnheard(p, '  ').unheard, false);
  // readingDiff báo thêm phía chữ máy nghe
  const d = C.readingDiff('We are open today.', 'we are open now');
  assert.deepStrictEqual([d.heardTotal, d.heardMatched], [4, 3]);
});

t('thi lại đúng đề thi thử: lấy đề từng phần từ bài đã làm, tạo bài thi mới với mã mới', () => {
  const mockRec = { id: 'mock_a', mode: 'both', sections: [
    { key: 'sp_q1', kind: 's_q12', skill: 'speaking', qRange: 'Q1', label: 'Speaking Q1 · Đọc to đoạn 1', rawMax: 3, attemptId: 'mock_a_s0' },
    { key: 'wr_q6', kind: 'w_email', skill: 'writing', qRange: 'Q6', label: 'Writing Q6 · Trả lời email 1', rawMax: 4, attemptId: 'mock_a_s1' },
  ] };
  const attempts = [
    { id: 'mock_a_s0', kind: 's_q12', item: { topic: 'museum', text: 'Welcome to the museum.' }, result: { parts: [{ score: 2 }] } },
    { id: 'mock_a_s1', kind: 'w_email', item: { topic: 'refund', email: { body: 'Hi' }, directions: 'Reply.' }, answer: 'Dear...' },
  ];
  const prep = C.mockRedoSections(mockRec, attempts);
  assert.deepStrictEqual(prep.map(p => [p.key, p.kind, p.minutes]), [['sp_q1', 's_q12', undefined], ['wr_q6', 'w_email', 10]]);
  assert.strictEqual(prep[0].item.text, 'Welcome to the museum.');
  prep[0].item.text = 'đã đổi';
  assert.strictEqual(attempts[0].item.text, 'Welcome to the museum.', 'đề mới là bản sao, không đụng bài cũ');
  // Tạo bài thi mới từ danh sách này: phần chưa làm, mã bài mới
  const withIds = prep.map((p, i) => Object.assign({}, p, { attemptId: 'mock_b_s' + i }));
  const act = C.mockCreateActive('both', withIds, { id: 'mock_b', now: 1 });
  assert.deepStrictEqual([act.id, act.sections.length, act.sections[0].attemptId, act.sections[0].done, act.sections[1].minutes], ['mock_b', 2, 'mock_b_s0', false, 10]);
  // Thiếu đề của một phần: không dựng được
  assert.strictEqual(C.mockRedoSections(mockRec, attempts.slice(0, 1)), null);
  assert.strictEqual(C.mockRedoSections(null, attempts), null);
});

t('giọng đọc: ưu tiên giọng tự nhiên (Edge Natural > Google > giọng máy Windows), giọng thứ hai cho người gọi, tách câu', () => {
  const chrome = [
    { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true },
    { name: 'Google US English', lang: 'en-US', localService: false },
    { name: 'Google UK English Male', lang: 'en-GB', localService: false },
    { name: 'Google Deutsch', lang: 'de-DE', localService: false },
  ];
  const p = C.pickVoices(chrome, '');
  assert.strictEqual(p.main.name, 'Google US English');
  assert.strictEqual(p.alt.name, 'Google UK English Male');
  assert.ok(!p.ranked.some(v => v.lang === 'de-DE'), 'chỉ giọng tiếng Anh');
  assert.ok(p.ranked.indexOf(chrome[0]) > p.ranked.indexOf(chrome[3]), 'giọng máy Windows xếp sau');
  // Edge: giọng Natural đứng đầu
  const edge = chrome.concat([{ name: 'Microsoft Ava Online (Natural) - English (United States)', lang: 'en-US', localService: false }]);
  assert.ok(/Natural/.test(C.pickVoices(edge, '').main.name));
  // Người dùng chọn giọng: dùng giọng đó nếu còn, không còn thì về giọng tốt nhất
  assert.strictEqual(C.pickVoices(chrome, 'Microsoft Zira - English (United States)').main.name, 'Microsoft Zira - English (United States)');
  assert.strictEqual(C.pickVoices(chrome, 'Giọng đã gỡ').main.name, 'Google US English');
  // Chỉ có giọng máy: vẫn chọn được, người gọi là giọng máy khác
  const sapi = chrome.slice(0, 2);
  const q = C.pickVoices(sapi, '');
  assert.ok(q.main && q.alt && q.main.name !== q.alt.name);
  assert.deepStrictEqual(C.pickVoices([], ''), { main: null, alt: null, ranked: [] });
  // Tách câu; câu quá dài thì tách tiếp ở dấu phẩy
  assert.deepStrictEqual(C.splitSpeech('Hi, this is Mark.  I have a question. Is lunch provided?'), ['Hi, this is Mark.', 'I have a question.', 'Is lunch provided?']);
  const dai = C.splitSpeech('Our modern facility offers yoga classes, strength training, personal coaching, a swimming pool, a sauna, a juice bar, free parking, and a kids club for members of all ages and levels.', 60);
  assert.ok(dai.length > 1 && dai.every(x => x.length <= 80));
  assert.strictEqual(dai.join(' '), 'Our modern facility offers yoga classes, strength training, personal coaching, a swimming pool, a sauna, a juice bar, free parking, and a kids club for members of all ages and levels.');
  // Số thập phân, giờ, a.m. không bị cắt giữa chừng
  assert.deepStrictEqual(C.splitSpeech('Doors open at 9 a.m. on Saturday. Tickets cost $12.50 each.'), ['Doors open at 9 a.m. on Saturday.', 'Tickets cost $12.50 each.']);
});

t('giọng đọc Edge: không tự chọn giọng trẻ em (Ana), ưu tiên Ava/Andrew…, chọn tay được giọng người gọi, nhóm và vùng giọng', () => {
  const nat = (who, region, country) => ({ name: `Microsoft ${who} Online (Natural) - English (${country})`, lang: 'en-' + region, localService: false });
  const edge = [
    nat('Ana', 'US', 'United States'), nat('Aria', 'US', 'United States'), nat('Andrew', 'US', 'United States'),
    nat('Ava', 'US', 'United States'), nat('Christopher', 'US', 'United States'), nat('Maisie', 'GB', 'United Kingdom'),
    nat('Sonia', 'GB', 'United Kingdom'), nat('Natasha', 'AU', 'Australia'), nat('Clara', 'CA', 'Canada'),
    { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
  ];
  const p = C.pickVoices(edge, '');
  assert.strictEqual(C.voiceShortName(p.main), 'Ava', 'Ava đứng đầu, không phải Ana (xếp theo chữ cái)');
  assert.strictEqual(C.voiceShortName(p.alt), 'Andrew', 'người gọi là giọng tốt kế tiếp');
  const order = p.ranked.map(C.voiceShortName);
  assert.ok(order.indexOf('Ana') > order.indexOf('Clara') && order.indexOf('Maisie') > order.indexOf('Clara'), 'giọng trẻ em xếp sau mọi giọng Natural người lớn');
  assert.ok(C.voiceIsChild(edge[0]) && C.voiceIsChild(edge[5]) && !C.voiceIsChild(edge[3]));
  // Vẫn chọn tay được giọng trẻ em nếu muốn
  assert.strictEqual(C.voiceShortName(C.pickVoices(edge, edge[0].name).main), 'Ana');
  // Tự chọn người gọi thì bỏ qua giọng trẻ em
  assert.notStrictEqual(C.voiceShortName(C.pickVoices(edge, edge[2].name).alt), 'Ana');
  // Giọng người gọi chọn tay
  assert.strictEqual(C.voiceShortName(C.pickVoices(edge, '', edge[6].name).alt), 'Sonia');
  assert.strictEqual(C.voiceShortName(C.pickVoices(edge, edge[6].name, edge[6].name).alt), 'Ava', 'trùng giọng chính thì tự chọn giọng khác');
  assert.strictEqual(C.voiceShortName(C.pickVoices(edge, '', 'Giọng đã gỡ').alt), 'Andrew', 'giọng không còn thì tự chọn');
  // Vùng và nhóm giọng
  assert.deepStrictEqual(edge.map(C.voiceRegion).slice(5, 9), ['gb', 'gb', 'au', 'ca']);
  assert.strictEqual(C.voiceRegion({ name: 'x', lang: 'en_IN' }), 'other');
  assert.deepStrictEqual([C.voiceGroup(edge[0]), C.voiceGroup({ name: 'Google US English' }), C.voiceGroup(edge[9])], ['natural', 'google', 'may']);
  assert.strictEqual(C.voiceShortName(edge[9]), 'David');
  assert.strictEqual(C.voiceShortName({ name: 'Google UK English Female' }), 'Google UK English Female');
});

t('applyStatePatch: gộp kết quả chấm bài, tự chốt thi thử done, gộp studyPlan mà không đột biến hay mất tiến độ khác', () => {
  const base = {
    xp: 42,
    recurring: { 'missing -s': 1 },
    attempts: [
      { id: 'm1_s0', kind: 's_q12', mockId: 'm1', parts: [{ transcript: 'hi' }], result: null },
      { id: 'm1_s1', kind: 's_q11', mockId: 'm1', parts: [{ transcript: 'ok' }], result: null },
    ],
    mocks: [
      {
        id: 'm1',
        mode: 'speaking',
        status: 'grading',
        sections: [
          { key: 'sp_q1', kind: 's_q12', skill: 'speaking', rawMax: 3, attemptId: 'm1_s0' },
          { key: 'sp_q11', kind: 's_q11', skill: 'speaking', rawMax: 5, attemptId: 'm1_s1' },
        ],
      },
    ],
    grammar: {
      'g-tense': { box: 3, due: '2026-12-05', n: 4, ok: 3, lapses: 1, priority: false },
    },
    studyPlan: C.blankStudyPlan(),
  };

  // Chấm phần 1: gắn kết quả, cộng recurring, thi thử vẫn đang chấm
  const r1 = C.applyStatePatch(base, {
    kind: 'attempt_result',
    attemptId: 'm1_s0',
    mockId: 'm1',
    result: { parts: [{ score: 2.5, score_max: 3 }], recurring: ['Missing -s', 'flat intonation'] },
  });
  assert.strictEqual(r1.applied, true);
  assert.strictEqual(r1.mockDone, false);
  assert.strictEqual(base.attempts[0].result, null, 'không đột biến state cũ');
  assert.strictEqual(r1.state.attempts[0].result.parts[0].score, 2.5);
  assert.strictEqual(r1.state.recurring['missing -s'], 2);
  assert.strictEqual(r1.state.recurring['flat intonation'], 1);
  assert.strictEqual(r1.state.mocks[0].status, 'grading');
  assert.strictEqual(r1.state.xp, 42);

  // Chấm lại phần 1 (đã có result): cập nhật result nhưng không đếm trùng recurring
  const r1Again = C.applyStatePatch(r1.state, {
    kind: 'attempt_result',
    attemptId: 'm1_s0',
    mockId: 'm1',
    result: { parts: [{ score: 3, score_max: 3 }], recurring: ['Missing -s'] },
  });
  assert.strictEqual(r1Again.applied, true);
  assert.strictEqual(r1Again.state.attempts[0].result.parts[0].score, 3);
  assert.strictEqual(r1Again.state.recurring['missing -s'], 2, 'chấm lại không cộng lặp lỗi');

  // Chấm phần 2 (phần cuối): tự chuyển mock.status sang done
  const r2 = C.applyStatePatch(r1.state, {
    kind: 'attempt_result',
    attemptId: 'm1_s1',
    mockId: 'm1',
    result: { parts: [{ score: 4, score_max: 5 }], recurring: [] },
  });
  assert.strictEqual(r2.applied, true);
  assert.strictEqual(r2.mockDone, true);
  assert.strictEqual(r2.state.mocks[0].status, 'done');

  // study_plan patch: giữ nguyên hộp và số lần luyện cũ của chủ điểm ngữ pháp, chỉ đặt due + priority
  const spNext = Object.assign(C.blankStudyPlan(), { grammarPriority: [{ id: 'g-tense', why_vi: 'Sai thì' }] });
  const r3 = C.applyStatePatch(r2.state, {
    kind: 'study_plan',
    studyPlan: spNext,
    grammarDue: [{ id: 'g-tense', level: 50 }, { id: 'g-new', level: 100 }],
    today: '2026-11-29',
  });
  assert.strictEqual(r3.applied, true);
  assert.strictEqual(r3.state.grammar['g-tense'].box, 3);
  assert.strictEqual(r3.state.grammar['g-tense'].n, 4);
  assert.strictEqual(r3.state.grammar['g-tense'].due, '2026-11-29');
  assert.strictEqual(r3.state.grammar['g-tense'].priority, true);
  assert.strictEqual(r3.state.grammar['g-new'].due, '2026-11-29');
  assert.strictEqual(r3.state.grammar['g-new'].priority, true);

  // applyStatePatches: chuỗi hợp lệ thành công, chuỗi có 1 bản vá không tìm thấy attempt thì thất bại toàn bộ
  const batchOk = C.applyStatePatches(base, [
    { kind: 'attempt_result', attemptId: 'm1_s0', mockId: 'm1', result: { parts: [{ score: 2, score_max: 3 }] } },
    { kind: 'attempt_result', attemptId: 'm1_s1', mockId: 'm1', result: { parts: [{ score: 4, score_max: 5 }] } },
    { kind: 'study_plan', studyPlan: spNext, grammarDue: ['g-tense'], today: '2026-11-29' },
  ]);
  assert.strictEqual(batchOk.ok, true);
  assert.strictEqual(batchOk.state.mocks[0].status, 'done');
  assert.strictEqual(batchOk.state.grammar['g-tense'].priority, true);

  const batchBad = C.applyStatePatches(base, [
    { kind: 'attempt_result', attemptId: 'm1_s0', result: { parts: [{ score: 2, score_max: 3 }] } },
    { kind: 'attempt_result', attemptId: 'khong-ton-tai', result: { parts: [{ score: 1, score_max: 3 }] } },
  ]);
  assert.strictEqual(batchBad.ok, false);
});

t('thi thử Writing: tạm dừng đóng băng đồng hồ, tiếp tục cộng pausedMs và đặt lại giờ 1 phần không mất phần đã xong', () => {
  const t0 = 1_700_000_000_000;
  const M = 60000;
  let act = C.mockCreateActive('writing', [
    { key: 'wr_q15', kind: 'w_q15', qRange: 'Q1–5', label: 'Q1–5', rawMax: 15, minutes: 8, attemptId: 'm_s0', item: { questions: [{ words: ['a', 'b'] }] } },
    { key: 'wr_q6', kind: 'w_email', qRange: 'Q6', label: 'Q6', rawMax: 4, minutes: 10, attemptId: 'm_s1', item: { topic: 'E1' } },
    { key: 'wr_q7', kind: 'w_email', qRange: 'Q7', label: 'Q7', rawMax: 4, minutes: 10, attemptId: 'm_s2', item: { topic: 'E2' } },
  ], { id: 'm_w', now: t0 });

  // Làm xong phần 0 và phần 1
  act = C.mockStartWritingSection(act, 0, t0);
  act = C.mockUpdateWritingAnswer(act, 0, ['Sentence 1'], t0 + M);
  act = C.mockCompleteWritingSection(act, 0, t0 + 2 * M).active;
  act = C.mockStartWritingSection(act, 1, t0 + 2 * M);
  act = C.mockUpdateWritingAnswer(act, 1, 'Dear Sir, my full email.', t0 + 4 * M);
  act = C.mockCompleteWritingSection(act, 1, t0 + 5 * M).active;

  // Bắt đầu phần 2 (Q7, 10 phút) tại t0 + 5p, viết 3 phút rồi tạm dừng tại t0 + 8p (còn 7 phút)
  act = C.mockStartWritingSection(act, 2, t0 + 5 * M);
  act = C.mockPauseWritingSection(act, 2, t0 + 8 * M);
  // Qua 40 phút sau (t0 + 48p) đồng hồ vẫn đứng yên ở đúng 7 phút và KHÔNG hết giờ
  const stPaused = C.mockWritingSectionStatus(act.sections[2], t0 + 48 * M);
  assert.strictEqual(stPaused.paused, true);
  assert.strictEqual(stPaused.expired, false);
  assert.strictEqual(stPaused.leftMs, 7 * M);
  assert.strictEqual(stPaused.elapsedSec, 180);

  // Tiếp tục tại t0 + 48p: đồng hồ chạy tiếp từ đúng 7 phút
  act = C.mockStartWritingSection(act, 2, t0 + 48 * M);
  assert.strictEqual(act.sections[2].pausedAt, null);
  assert.strictEqual(act.sections[2].pausedMs, 40 * M);
  const stResumed = C.mockWritingSectionStatus(act.sections[2], t0 + 50 * M);
  assert.strictEqual(stResumed.paused, false);
  assert.strictEqual(stResumed.leftMs, 5 * M);
  assert.strictEqual(stResumed.elapsedSec, 300);

  // Đặt lại giờ phần 2 (Làm lại từ đầu Q7): phần 0 & 1 vẫn done và nguyên bài viết, phần 2 về đủ 10 phút
  act = C.mockUpdateWritingAnswer(act, 2, 'nhap do', t0 + 50 * M);
  const resetKeep = C.mockResetWritingSection(act, 2, { clearAnswer: false, now: t0 + 51 * M });
  assert.strictEqual(resetKeep.sections[0].done, true);
  assert.strictEqual(resetKeep.sections[1].done, true);
  assert.strictEqual(resetKeep.sections[1].answer, 'Dear Sir, my full email.');
  assert.strictEqual(resetKeep.sections[2].startedAt, 0);
  assert.strictEqual(resetKeep.sections[2].pausedAt, null);
  assert.strictEqual(resetKeep.sections[2].pausedMs, 0);
  assert.strictEqual(resetKeep.sections[2].answer, 'nhap do');
  assert.strictEqual(C.mockWritingSectionStatus(resetKeep.sections[2], t0 + 51 * M).leftMs, 10 * M);

  const resetClear = C.mockResetWritingSection(act, 2, { clearAnswer: true, now: t0 + 51 * M });
  assert.strictEqual(resetClear.sections[2].answer, '');
  // Không cho đặt lại phần đã done
  const noResetDone = C.mockResetWritingSection(resetClear, 1, { clearAnswer: true, now: t0 + 51 * M });
  assert.strictEqual(noResetDone.sections[1].answer, 'Dear Sir, my full email.');
});

t('Đợt Q — Bẫy collocation: collocNormalize, collocCheck, collocHint, collocPick, collocReviewList và dữ liệu thật', () => {
  // 1. collocNormalize: chữ thường, bỏ dấu câu hai đầu, gộp khoảng trắng
  assert.strictEqual(C.collocNormalize('  Make   a   Decision!  '), 'make a decision');
  assert.strictEqual(C.collocNormalize('"gain knowledge."'), 'gain knowledge');
  assert.strictEqual(C.collocNormalize('... (don’t worry)? '), "don't worry");
  assert.strictEqual(C.collocNormalize('   '), '');
  assert.strictEqual(C.collocNormalize(null), '');

  // 2. collocCheck: type verb & type fix (nhiều đáp án | và nguyên câu fixed)
  const vItem = {
    id: 'make-a-decision', type: 'verb', group: 'make-do',
    sentence: 'We need to ____ a decision by Friday.', answer: 'make',
    options: ['make', 'do', 'take', 'have'], phrase: 'make a decision', vi: 'đưa ra quyết định',
  };
  assert.deepStrictEqual(C.collocCheck(vItem, 'make'), { ok: true, expected: 'make' });
  assert.deepStrictEqual(C.collocCheck(vItem, '  MAKE. '), { ok: true, expected: 'make' });
  assert.deepStrictEqual(C.collocCheck(vItem, 'do'), { ok: false, expected: 'make' });
  assert.deepStrictEqual(C.collocCheck(vItem, ''), { ok: false, expected: 'make' });

  const fSingle = {
    id: 'fix-do-a-mistake', type: 'fix', group: 'loi-nguoi-viet',
    wrong: 'I did a mistake in the sales report.',
    right: 'made a mistake',
    fixed: 'I made a mistake in the sales report.',
  };
  assert.deepStrictEqual(C.collocCheck(fSingle, 'made a mistake'), { ok: true, expected: 'made a mistake' });
  assert.deepStrictEqual(C.collocCheck(fSingle, '  Made   a mistake! '), { ok: true, expected: 'made a mistake' });
  assert.deepStrictEqual(C.collocCheck(fSingle, 'I made a mistake in the sales report'), { ok: true, expected: 'made a mistake' });
  assert.deepStrictEqual(C.collocCheck(fSingle, 'did a mistake'), { ok: false, expected: 'made a mistake' });

  const fMulti = {
    id: 'fix-learn-knowledge', type: 'fix', group: 'loi-nguoi-viet',
    wrong: 'This workshop helps interns learn knowledge.',
    right: 'gain knowledge|acquire knowledge',
    fixed: 'This workshop helps interns gain knowledge.',
  };
  assert.strictEqual(C.collocCheck(fMulti, 'gain knowledge').ok, true);
  assert.strictEqual(C.collocCheck(fMulti, 'Acquire knowledge!').ok, true);
  assert.strictEqual(C.collocCheck(fMulti, 'this workshop helps interns gain knowledge').ok, true);
  assert.strictEqual(C.collocCheck(fMulti, 'learn knowledge').ok, false);
  assert.strictEqual(C.collocCheck(fMulti, '').ok, false);
  assert.strictEqual(C.collocCheck(fMulti, 'gain knowledge').expected, 'gain knowledge / acquire knowledge');

  // 3. collocHint: chữ cái đầu mỗi từ của lựa chọn đầu tiên
  assert.strictEqual(C.collocHint(fSingle), 'm___ a m______');
  assert.strictEqual(C.collocHint(fMulti), 'g___ k________');
  assert.strictEqual(C.collocHint('turn on the light|switch on the light'), 't___ o_ t__ l____');

  // 4. collocPick & collocReviewList kết hợp srsRecord (quality 5, 3, 1)
  const k = '2026-12-01';
  const pool = [
    { id: 'v1', type: 'verb' }, { id: 'v2', type: 'verb' }, { id: 'v3', type: 'verb' }, { id: 'v4', type: 'verb' },
    { id: 'f1', type: 'fix' }, { id: 'f2', type: 'fix' }, { id: 'f3', type: 'fix' }, { id: 'f4', type: 'fix' },
  ];
  const st = {};
  // v1: làm đúng từ 2026-11-20 (hộp 3, due 2026-11-27 <= k) -> đến hạn
  st.v1 = C.srsRecord(null, 5, '2026-11-20');
  assert.strictEqual(st.v1.box, 3);
  assert.strictEqual(C.srsReviewReason(st.v1, k), 'den-han');
  // f1: làm sai hôm nay (quality 1 -> hộp 1, due 2026-12-02 > k nhưng hộp 1/last<=2) -> còn yếu
  st.f1 = C.srsRecord(null, 1, k);
  assert.strictEqual(st.f1.box, 1);
  assert.strictEqual(C.srsReviewReason(st.f1, k), 'con-yeu');
  // v2: làm đúng sau gợi ý hôm nay (quality 3 -> lần đầu hộp 1) -> còn yếu
  st.v2 = C.srsRecord(null, 3, k);
  assert.strictEqual(st.v2.box, 1);
  assert.strictEqual(C.srsReviewReason(st.v2, k), 'con-yeu');
  // f2: làm đúng ngay hôm nay (quality 5 -> hộp 3, due 2026-12-08) -> không nằm trong Ôn tập
  st.f2 = C.srsRecord(null, 5, k);
  assert.strictEqual(st.f2.box, 3);
  assert.strictEqual(C.srsReviewReason(st.f2, k), '');

  const rev = C.collocReviewList(pool, st, k);
  assert.strictEqual(rev.length, 3);
  assert.strictEqual(rev[0].item.id, 'v1');
  assert.strictEqual(rev[0].reason, 'den-han');
  assert.deepStrictEqual(C.srsBoxCounts(pool.map(x => st[x.id])), [0, 2, 0, 2, 0, 0]);

  // Chọn 6 mục: 3 mục review đứng trước, sau đó 3 mục chưa làm trộn cả verb và fix, không lặp, chưa lấy f2 (đã vững)
  const picked6 = C.collocPick(pool, st, 6, k, { rand: C.rng(42) });
  assert.strictEqual(picked6.length, 6);
  assert.strictEqual(new Set(picked6.map(x => x.id)).size, 6);
  assert.deepStrictEqual(picked6.slice(0, 3).map(x => x.id), rev.map(x => x.item.id));
  const newTail = picked6.slice(3);
  assert.ok(newTail.every(x => x.id !== 'f2'), 'chưa lấy mục đã vững khi còn mục chưa làm');
  assert.ok(newTail.some(x => x.type === 'verb') && newTail.some(x => x.type === 'fix'), 'mục chưa làm phải trộn verb và fix');

  // Chế độ reviewOnly chỉ trả đúng các mục cần ôn; focusId đẩy lên đầu
  const onlyRev = C.collocPick(pool, st, 10, k, { reviewOnly: true, focusId: 'f1' });
  assert.strictEqual(onlyRev.length, 3);
  assert.strictEqual(onlyRev[0].id, 'f1');

  // Khi yêu cầu n lớn hơn review + chưa làm thì mới bù thêm mục đã làm chưa đến hạn (f2)
  const pickedAll = C.collocPick(pool, st, 8, k, { rand: C.rng(7) });
  assert.strictEqual(pickedAll.length, 8);
  assert.strictEqual(pickedAll[7].id, 'f2');

  // 5. Kiểm bộ dữ liệu thật data/wordlists/collocations.json
  const fs = require('fs');
  const path = require('path');
  const { validateCollocations } = require(path.join(__dirname, '..', 'scripts', 'check-collocations.js'));
  const doc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'wordlists', 'collocations.json'), 'utf8'));
  const v = validateCollocations(doc);
  assert.strictEqual(v.ok, true, 'collocations.json có lỗi: ' + v.errors.join('; '));
  assert.ok(v.byType.verb >= 70 && v.byType.fix >= 50);
  doc.items.forEach(it => {
    const sample = it.type === 'verb' ? it.answer : it.right.split('|')[0];
    assert.strictEqual(C.collocCheck(it, sample).ok, true, 'mục ' + it.id + ' không tự khớp đáp án mẫu');
    if (it.type === 'fix') {
      assert.strictEqual(C.collocCheck(it, it.fixed).ok, true, 'mục ' + it.id + ' không khớp câu fixed');
      assert.strictEqual(C.collocCheck(it, it.wrong).ok, false, 'mục ' + it.id + ' không được chấm wrong là đúng');
    }
  });
});

t('Đợt R — Paraphrase: 7 kỹ thuật, paraphrasePickTechnique, paraphraseReviewList, paraphraseRecordResult và paraphraseWordDiff', () => {
  // 1. Đúng 7 kỹ thuật và nguồn Purdue OWL
  const expectedIds = ['dong-nghia', 'doi-tu-loai', 'chu-dong-bi-dong', 'lien-tu-gioi-tu', 'gop-tach-cau', 'q8-mo-bai', 'q11-nhac-lai'];
  assert.strictEqual(C.PARAPHRASE_TECHNIQUES.length, 7);
  assert.deepStrictEqual(C.PARAPHRASE_TECHNIQUES.map(x => x.id), expectedIds);
  C.PARAPHRASE_TECHNIQUES.forEach(tech => {
    assert.ok(typeof tech.vi === 'string' && tech.vi.trim().length > 0, tech.id + ' thiếu vi');
    assert.ok(typeof tech.rule_vi === 'string' && tech.rule_vi.trim().length > 0, tech.id + ' thiếu rule_vi');
    assert.ok(tech.example && typeof tech.example.from === 'string' && tech.example.from.trim().length > 0, tech.id + ' thiếu example.from');
    assert.ok(tech.example && typeof tech.example.to === 'string' && tech.example.to.trim().length > 0, tech.id + ' thiếu example.to');
    assert.notStrictEqual(C.normalizeText(tech.example.from), C.normalizeText(tech.example.to));
    assert.strictEqual(C.paraphraseTechnique(tech.id), tech);
  });
  assert.strictEqual(C.paraphraseTechnique('khong-ton-tai'), null);
  assert.ok(C.PARAPHRASE_SOURCE && C.PARAPHRASE_SOURCE.url.includes('owl.purdue.edu'));

  const k = '2026-12-01';

  // 2. State trắng: chưa có mục ôn, pick trả kỹ thuật chưa làm đầu tiên
  assert.deepStrictEqual(C.paraphraseReviewList({}, k), []);
  assert.strictEqual(C.paraphrasePickTechnique({}, k).id, 'dong-nghia');

  // 3. Ưu tiên: đến hạn ('den-han') -> còn yếu ('con-yeu') -> chưa làm -> xoay vòng
  const st = {
    paraphrase: {
      // dong-nghia: mới làm tốt hôm nay (hộp 3, due +7) -> không cần ôn
      'dong-nghia': C.srsRecord(null, 5, k),
      // chu-dong-bi-dong: làm yếu hôm nay (hộp 1, due +1) -> 'con-yeu'
      'chu-dong-bi-dong': C.srsRecord(null, 2, k),
      // lien-tu-gioi-tu: làm từ 2026-11-20 (hộp 3, due 2026-11-27 <= k) -> 'den-han'
      'lien-tu-gioi-tu': C.srsRecord(null, 5, '2026-11-20'),
    },
    paraphraseLog: [],
  };
  const rev = C.paraphraseReviewList(st, k);
  assert.strictEqual(rev.length, 2);
  assert.strictEqual(rev[0].tech.id, 'lien-tu-gioi-tu');
  assert.strictEqual(rev[0].reason, 'den-han');
  assert.strictEqual(rev[1].tech.id, 'chu-dong-bi-dong');
  assert.strictEqual(rev[1].reason, 'con-yeu');
  // Truyền thẳng map S.paraphrase cũng hoạt động như truyền cả S
  assert.deepStrictEqual(C.paraphraseReviewList(st.paraphrase, k).map(x => x.tech.id), ['lien-tu-gioi-tu', 'chu-dong-bi-dong']);

  assert.strictEqual(C.paraphrasePickTechnique(st, k).id, 'lien-tu-gioi-tu');
  assert.strictEqual(C.paraphrasePickTechnique(st, k, { excludeId: 'lien-tu-gioi-tu' }).id, 'chu-dong-bi-dong');

  // Không có mục đến hạn/yếu -> chọn kỹ thuật chưa làm đầu tiên ('doi-tu-loai')
  const stUnseen = { paraphrase: { 'dong-nghia': C.srsRecord(null, 5, k) }, paraphraseLog: [] };
  assert.strictEqual(C.paraphrasePickTechnique(stUnseen, k).id, 'doi-tu-loai');

  // Cả 7 kỹ thuật đã vững (không đến hạn, không yếu) -> xoay vòng
  const allStrong = { paraphrase: {}, paraphraseLog: [] };
  expectedIds.forEach(id => { allStrong.paraphrase[id] = C.srsRecord(null, 5, k); });
  assert.deepStrictEqual(C.paraphraseReviewList(allStrong, k), []);
  // Nếu vừa làm 'dong-nghia' gần nhất trong log -> xoay sang 'doi-tu-loai'
  allStrong.paraphraseLog = [{ day: k, tech: 'dong-nghia', source: 's', answer: 'a', ok: true, score: 5 }];
  assert.strictEqual(C.paraphrasePickTechnique(allStrong, k).id, 'doi-tu-loai');
  assert.strictEqual(C.paraphrasePickTechnique(allStrong, k, { excludeId: 'doi-tu-loai' }).id, 'chu-dong-bi-dong');
  // Nếu một kỹ thuật có due sớm hơn -> ưu tiên kỹ thuật đến hạn sớm nhất
  allStrong.paraphrase['q8-mo-bai'] = C.srsRecord(null, 4, k); // hộp 2, due +3 (sớm hơn +7)
  assert.strictEqual(C.paraphrasePickTechnique(allStrong, k).id, 'q8-mo-bai');

  // 4. paraphraseRecordResult: lưu srsRecord + giới hạn lịch sử 20 lần gần nhất, không đột biến đầu vào
  let pMap = {};
  let pLog = [];
  for (let i = 0; i < 25; i++) {
    const tid = expectedIds[i % expectedIds.length];
    const r = C.paraphraseRecordResult(pMap, pLog, {
      tech: tid,
      source: 'Source sentence number ' + i,
      answer: 'Paraphrased sentence number ' + i,
      ok: i % 2 === 0,
      score: i % 2 === 0 ? 5 : 2,
    }, k);
    pMap = r.paraphrase;
    pLog = r.paraphraseLog;
  }
  assert.strictEqual(pLog.length, 20);
  assert.strictEqual(pLog[0].source, 'Source sentence number 5');
  assert.strictEqual(pLog[19].source, 'Source sentence number 24');
  assert.deepStrictEqual(Object.keys(pLog[19]).sort(), ['answer', 'day', 'ok', 'score', 'source', 'tech']);
  // ok = false dù score = 4 (do meaning_ok = false) phải về hộp 1, không lên hộp
  const badMeaning = C.paraphraseRecordResult({}, [], { tech: 'dong-nghia', source: 'S', answer: 'A', ok: false, score: 4 }, k);
  assert.strictEqual(badMeaning.srs.box, 1);

  // 5. paraphraseWordDiff: so khớp và tô khác biệt
  const same = C.paraphraseWordDiff('The team approved the plan.', 'The team approved the plan.');
  assert.strictEqual(same.hasDiff, false);
  assert.strictEqual(same.similarity, 1);

  const edit = C.paraphraseWordDiff('He go to office yesterday.', 'He went to the office yesterday.');
  assert.strictEqual(edit.hasDiff, true);
  assert.ok(edit.ops.some(o => o.type === 'del' && o.text === 'go'));
  assert.ok(edit.ops.some(o => o.type === 'add' && o.text === 'went'));
  assert.ok(edit.ops.some(o => o.type === 'add' && o.text === 'the'));
  assert.strictEqual(edit.fixedParts.filter(p => p.changed).map(p => p.text).join(' '), 'went the');
});

t('lướt nhanh album: hiện nghĩa, chọn lô cần AI soạn nghĩa, ghi nghĩa vào sổ', () => {
  // Nghĩa: ưu tiên nghĩa trong sổ, rồi tới thẻ học soạn sẵn
  assert.strictEqual(C.wordSkimMeaning({ word: 'a', meaning: ' giá ' }), 'giá');
  assert.strictEqual(C.wordSkimMeaning({ word: 'a', meaning: '', learnCard: { meaning_vi: 'hóa đơn ' } }), 'hóa đơn');
  assert.strictEqual(C.wordSkimMeaning({ word: 'a' }), '');
  assert.strictEqual(C.wordSkimMeaning(null), '');

  // Lô: từ vị trí đang xem trở đi, bỏ từ đã có nghĩa và từ trong skip
  const list = [
    { id: 'w0', word: 'zero' },
    { id: 'w1', word: 'one', meaning: 'một' },
    { id: 'w2', word: 'two' },
    { id: 'w3', word: 'three', learnCard: { meaning_vi: 'ba' } },
    { id: 'w4', word: 'four' },
    { id: 'w5', word: 'five' },
  ];
  assert.deepStrictEqual(C.pickGlossBatch(list, 0, 10).map(w => w.id), ['w0', 'w2', 'w4', 'w5']);
  assert.deepStrictEqual(C.pickGlossBatch(list, 1, 2).map(w => w.id), ['w2', 'w4']);
  assert.deepStrictEqual(C.pickGlossBatch(list, 0, 10, new Set(['w2'])).map(w => w.id), ['w0', 'w4', 'w5']);
  assert.deepStrictEqual(C.pickGlossBatch(list, 0, 10, ['w0', 'w4']).map(w => w.id), ['w2', 'w5']);
  assert.deepStrictEqual(C.pickGlossBatch(list, 9, 10), []);
  assert.deepStrictEqual(C.pickGlossBatch(null, 0, 10), []);

  // Ghi nghĩa: chỉ điền ô trống
  const g = C.applyWordGloss({ id: 'w0', word: 'charge', pos: '', meaning: '' }, { meaning: ' tính  phí, phụ trách ', pos: 'v' });
  assert.strictEqual(g.meaning, 'tính phí, phụ trách');
  assert.strictEqual(g.pos, 'verb');
  const keep = { id: 'w1', word: 'one', pos: 'noun', meaning: 'một' };
  assert.strictEqual(C.applyWordGloss(keep, { meaning: 'khác', pos: 'adj' }), keep);
  const hasPos = C.applyWordGloss({ id: 'p', word: 'look into', pos: 'phrase', meaning: '' }, { meaning: 'xem xét', pos: 'verb' });
  assert.strictEqual(hasPos.pos, 'phrase');
  const blank = { id: 'b', word: 'b', meaning: '' };
  assert.strictEqual(C.applyWordGloss(blank, { meaning: '  ' }), blank);

  // Hoàn tác: trả về như cũ nhưng giữ nghĩa AI soạn tới sau
  const prev = { id: 'w2', word: 'two', status: 'new', pos: '', meaning: '' };
  const now = { id: 'w2', word: 'two', status: 'known', box: 4, pos: 'num', meaning: 'hai' };
  const back = C.unmarkWordSkim(now, prev);
  assert.strictEqual(back.status, 'new');
  assert.strictEqual(back.box, undefined);
  assert.strictEqual(back.meaning, 'hai');
  assert.strictEqual(back.pos, 'num');
  assert.strictEqual(C.unmarkWordSkim(now, { id: 'w2', word: 'two', status: 'new', meaning: 'cũ' }).meaning, 'cũ');
});

t('số từ mới vừa sức: tính theo thời gian dành cho từ vựng và tỉ lệ nhớ đúng thật', () => {
  // Số lượt ôn kỳ vọng để đúng 5 lần liên tiếp (sai thì về hộp 1)
  const e80 = C.expectedReviews(0.8);
  assert.ok(e80 > 10.1 && e80 < 10.3, 'E(0.8) ≈ 10.26, được ' + e80);
  const e62 = C.expectedReviews(0.62);
  assert.ok(e62 > 25 && e62 < 27, 'E(0.62) ≈ 26.1, được ' + e62);
  assert.strictEqual(C.expectedReviews(0.2), C.expectedReviews(0.5));   // kẹp 0,5–0,97
  assert.strictEqual(C.expectedReviews(1), C.expectedReviews(0.97));

  const base = { minutes: 30, cap: 20, learnDue: 0, knownDue: 0 };
  assert.strictEqual(C.vocabBudgetPlan(Object.assign({}, base, { recall: 0.8 })).newTarget, 10);
  assert.strictEqual(C.vocabBudgetPlan(Object.assign({}, base, { recall: 0.62 })).newTarget, 5);
  assert.strictEqual(C.vocabBudgetPlan(Object.assign({}, base, { recall: 0.9 })).newTarget, 13);
  assert.strictEqual(C.vocabBudgetPlan(Object.assign({}, base, { recall: 0.8, minutes: 60 })).newTarget, 20);   // gấp đôi phút
  const capped = C.vocabBudgetPlan(Object.assign({}, base, { recall: 0.9, cap: 10 }));
  assert.strictEqual(capped.newTarget, 10);
  assert.strictEqual(capped.limitedBy, 'cap');
  assert.strictEqual(capped.steady, 13);
  // Phút kẹp 10–120, thiếu thì mặc định 30
  assert.strictEqual(C.vocabBudgetPlan({ recall: 0.8, cap: 50 }).minutes, 30);
  assert.strictEqual(C.vocabBudgetPlan({ recall: 0.8, cap: 50, minutes: 2 }).minutes, 10);
  assert.strictEqual(C.vocabBudgetPlan({ recall: 0.8, cap: 50, minutes: 999 }).minutes, 120);

  // Ôn đến hạn chiếm bớt thời gian: còn chỗ cho ít từ hơn
  const room = C.vocabBudgetPlan({ minutes: 30, cap: 10, recall: 0.8, learnDue: 134, knownDue: 0 });
  assert.strictEqual(room.reviewTarget, 134);
  assert.strictEqual(room.newTarget, 6);
  assert.strictEqual(room.limitedBy, 'room');
  // Ôn chiếm hết 30 phút: ôn tối đa 180 lượt, không học từ mới
  const full = C.vocabBudgetPlan({ minutes: 30, cap: 10, recall: 0.8, learnDue: 250, knownDue: 0 });
  assert.strictEqual(full.reviewTarget, 180);
  assert.strictEqual(full.newTarget, 0);
  assert.strictEqual(full.limitedBy, 'full');
  // Từ "đã biết" chờ kiểm: tối đa 30/ngày và không chặn từ mới
  const kn = C.vocabBudgetPlan({ minutes: 30, cap: 20, recall: 0.8, learnDue: 0, knownDue: 887, pending: 856 });
  assert.strictEqual(kn.knownTarget, 30);
  assert.strictEqual(kn.newTarget, 10);
  assert.strictEqual(kn.weeksToFinish, Math.ceil(856 / 10 / 7));

  // Tỉ lệ nhớ: 14 ngày gần nhất (đủ 30 lượt) → sổ từ (đủ 30 lượt, bỏ từ đã biết) → tạm 0,8
  const days = { '2026-12-01': { rv: { n: 20, ok: 18 } }, '2026-11-25': { rv: { n: 20, ok: 14 } }, '2026-11-01': { rv: { n: 100, ok: 0 } } };
  const r1 = C.recallRate({ days }, [], '2026-12-02');
  assert.strictEqual(r1.src, 'days');
  assert.strictEqual(r1.n, 40);
  assert.ok(Math.abs(r1.p - 0.8) < 1e-9);
  const vocab = [
    { id: 'a', status: 'learning', box: 2, n: 30, ok: 18 },
    { id: 'k', status: 'known', box: 5, n: 50, ok: 50 },
    { id: 'u', box: 2, n: 10, ok: 6 },
  ];
  const r2 = C.recallRate({ days: { '2026-12-02': { rv: { n: 5, ok: 5 } } } }, vocab, '2026-12-02');
  assert.strictEqual(r2.src, 'vocab');
  assert.strictEqual(r2.n, 40);
  assert.ok(Math.abs(r2.p - 0.6) < 1e-9);
  const r3 = C.recallRate({}, [{ id: 'a', status: 'learning', box: 1, n: 3, ok: 1 }], '2026-12-02');
  assert.strictEqual(r3.src, 'default');
  assert.strictEqual(r3.p, 0.8);
  assert.deepStrictEqual(C.addRecallTally(undefined, true), { n: 1, ok: 1 });
  assert.deepStrictEqual(C.addRecallTally({ n: 1, ok: 1 }, false), { n: 2, ok: 1 });

  // Ôn từ "đã biết": đúng → hộp 5, 4 tháng sau mới hỏi lại; sai → thành từ đang học, về hộp 1
  const known = { id: 'k1', word: 'x', status: 'known', box: 4, due: '2026-12-08' };
  const kOk = C.review(known, true, '2026-12-08');
  assert.strictEqual(kOk.box, 5);
  assert.strictEqual(kOk.ivl, 120);
  assert.strictEqual(kOk.due, C.addDays('2026-12-08', 120));
  assert.strictEqual(kOk.status, 'known');
  const kBad = C.review(known, false, '2026-12-08');
  assert.strictEqual(kBad.status, 'learning');
  assert.strictEqual(kBad.box, 1);
  assert.strictEqual(kBad.due, '2026-12-09');

  // Hộp 5 giãn tiếp 16 → 30 → 60 → 120 rồi giữ 120; sai thì về hộp 1 và bỏ khoảng ôn
  let w = { id: 'l1', word: 'y', status: 'learning', box: 4, due: '2026-12-02' };
  w = C.review(w, true, '2026-12-02');
  assert.strictEqual(w.box, 5); assert.strictEqual(w.ivl, 16); assert.strictEqual(w.due, C.addDays('2026-12-02', 16));
  const old5 = C.review({ id: 'o', word: 'o', status: 'learning', box: 5, due: '2026-12-02' }, true, '2026-12-02');
  assert.strictEqual(old5.ivl, 30);   // hộp 5 cũ chưa có ivl → 30, không nhảy thẳng 120
  w = C.review(w, true, '2026-12-18'); assert.strictEqual(w.ivl, 30);
  w = C.review(w, true, '2027-01-17'); assert.strictEqual(w.ivl, 60);
  w = C.review(w, true, '2027-03-18'); assert.strictEqual(w.ivl, 120);
  w = C.review(w, true, '2027-07-16'); assert.strictEqual(w.ivl, 120); assert.strictEqual(w.due, C.addDays('2027-07-16', 120));
  w = C.review(w, false, '2027-11-13');
  assert.strictEqual(w.box, 1); assert.strictEqual(w.ivl, undefined);
  assert.strictEqual(C.setWordBox(Object.assign({}, kOk), 5, '2026-12-10').ivl, undefined);

  // Thứ tự ôn: từ đang học trước, từ đã biết chờ kiểm sau; đếm tách riêng
  const mix = [
    { id: 'k', word: 'k', status: 'known', box: 4, due: '2026-12-01' },
    { id: 'l', word: 'l', status: 'learning', box: 4, due: '2026-12-02' },
    { id: 'm', word: 'm', box: 5, due: '2026-12-01' },
  ];
  assert.deepStrictEqual(C.dueList(mix, '2026-12-02').map(x => x.id), ['l', 'm', 'k']);
  assert.deepStrictEqual(C.pickWords(mix, '2026-12-02', 3, C.rng(3)).map(x => x.id).slice(-1), ['k']);
  assert.deepStrictEqual(C.dueSplit(mix, '2026-12-02'), { learn: 2, known: 1 });

  // Kế hoạch ngày: chỉ có từ "đã biết" đến hạn → bước ôn "kiểm lại", từ mới không bị chặn
  const vocabKnown = Array.from({ length: 50 }, (_, i) => ({ id: 'k' + i, word: 'k' + i, status: 'known', box: 4, due: '2026-12-08', meaning: 'm' }))
    .concat(Array.from({ length: 40 }, (_, i) => ({ id: 'n' + i, word: 'n' + i, status: 'new' })));
  const planK = C.dailyPlan('2026-12-08', { vocab: vocabKnown, state: {}, settings: { dailyNewWords: 20, vocabMinutes: 30 } });
  const revK = planK.find(s => s.id === 'review');
  assert.strictEqual(revK.target, 30);
  assert.ok(revK.detail.includes('kiểm lại 30 từ đã biết'), revK.detail);
  const newK = planK.find(s => s.id === 'new');
  assert.strictEqual(newK.target, 10);
  assert.ok(newK.detail.includes('80%') && newK.detail.includes('40 từ chờ học'), newK.detail);
  const vp = C.vocabPlanFor({ vocab: vocabKnown, state: {}, settings: { dailyNewWords: 20, vocabMinutes: 30 } }, '2026-12-08');
  assert.strictEqual(vp.knownDue, 50);
  assert.strictEqual(vp.learnDue, 0);
  assert.strictEqual(vp.recallSrc, 'default');
});

t('Phỏng vấn IT full bộ (__tech__) và phạm vi ôn tập: all / tech, giữ logic hộp (từ chưa học không vào game ôn)', () => {
  const k = '2026-12-04';
  const vocab = [
    // Từ thường đã ở sẵn trong hộp (đến hạn hôm nay) — KHÔNG được lọt vào phạm vi IT
    { id: 'gen_due', word: 'reimburse', pos: 'verb', meaning: 'hoàn tiền', status: 'learning', box: 1, due: k, lapses: 4, album: 'TOEIC · phần 1' },
    { id: 'gen_new', word: 'invoice', pos: 'noun', meaning: 'hóa đơn', status: 'new', box: 1, due: k, album: 'TOEIC · phần 1' },
    // Từ Phỏng vấn IT ở nhiều chủ đề khác nhau
    { id: 'it_due', word: 'pointer', kind: 'tech', pos: 'noun', meaning: 'con trỏ', status: 'learning', box: 1, due: k, lapses: 2, album: 'Phỏng vấn IT · Con trỏ & bộ nhớ' },
    { id: 'it_b1', word: 'mutex', kind: 'tech', pos: 'noun', meaning: 'khóa loại trừ tương hỗ', status: 'learning', box: 1, due: '2026-12-05', lapses: 1, album: 'Phỏng vấn IT · Đa luồng & xử lý lỗi' },
    { id: 'it_b2', word: 'vtable', kind: 'tech', pos: 'noun', meaning: 'bảng hàm ảo', status: 'learning', box: 2, due: '2026-12-06', last: k, album: 'Phỏng vấn IT · Lập trình hướng đối tượng (OOP)' },
    { id: 'it_known', word: 'parentheses', kind: 'tech', pos: 'noun', meaning: 'dấu ngoặc tròn', status: 'known', box: 4, due: '2026-12-12', album: 'Phỏng vấn IT · Ký hiệu & dấu trong code' },
    { id: 'it_want', word: 'deadlock', kind: 'tech', pos: 'noun', meaning: 'tình trạng khóa chết', status: 'new', wantLearn: true, box: 1, due: k, album: 'Phỏng vấn IT · Đa luồng & xử lý lỗi' },
    { id: 'it_new1', word: 'dereference', kind: 'tech', pos: 'verb', meaning: 'lấy giá trị tại địa chỉ con trỏ', status: 'new', box: 1, due: k, album: 'Phỏng vấn IT · Con trỏ & bộ nhớ' },
    { id: 'it_new2', word: 'symlink', kind: 'tech', pos: 'noun', meaning: 'liên kết tượng trưng', status: 'new', box: 1, due: k, album: 'Phỏng vấn IT · Linux, Git, debug & build' },
  ];

  // 1. Chọn full bộ IT (__tech__) cho Học từ mới / Lướt nhanh: gom tất cả từ IT mới across mọi chủ đề, bỏ qua gen_new
  assert.strictEqual(C.TECH_ALBUM_KEY, '__tech__');
  const techNew = C.newWordsList(vocab, C.TECH_ALBUM_KEY);
  assert.deepStrictEqual(techNew.map(w => w.id), ['it_want', 'it_new1', 'it_new2']);
  const pickedNew = C.pickNewWordsForSession(vocab, C.TECH_ALBUM_KEY, 2);
  assert.deepStrictEqual(pickedNew.map(w => w.id), ['it_want', 'it_new1'], 'ưu tiên wantLearn trước rồi tới các từ IT mới');

  // 2. Phạm vi ôn tập: all / tech; 'tech_all' cũ (lưu trong state) quy về 'tech'
  assert.strictEqual(C.normVocabScope('tech'), 'tech');
  assert.strictEqual(C.normVocabScope('tech_all'), 'tech');
  assert.deepStrictEqual(C.VOCAB_SCOPES, ['all', 'tech']);
  assert.strictEqual(C.normVocabScope('lạ'), 'all');
  assert.strictEqual(C.isTechScope('all'), false);
  assert.strictEqual(C.isTechScope('tech'), true);
  assert.strictEqual(C.isTechScope('tech_all'), true);

  assert.strictEqual(C.vocabPool(vocab, 'all').length, 5);
  assert.deepStrictEqual(C.vocabPool(vocab, 'tech').map(w => w.id), ['it_due', 'it_b1', 'it_b2', 'it_known']);
  assert.deepStrictEqual(C.vocabPool(vocab, 'tech_all').map(w => w.id), ['it_due', 'it_b1', 'it_b2', 'it_known'], 'không lấy từ IT chưa học');

  // 3. Thống kê theo phạm vi
  const stTech = C.vocabStatsForScope(vocab, k, 'tech');
  assert.strictEqual(stTech.total, 4);
  assert.strictEqual(stTech.due, 1);
  assert.strictEqual(stTech.newCount, 3);
  assert.strictEqual(stTech.mastered, 1);
  assert.strictEqual(C.vocabStatsForScope(vocab, k, 'tech_all').total, 4, 'tech_all cũ đếm như tech');

  // 4. Lọc hộp phân biệt 'new' và '1'..'5'
  assert.strictEqual(C.wordBoxFilter(vocab[6], 'new', k), true);
  assert.strictEqual(C.wordBoxFilter(vocab[6], '1', k), false, 'từ chưa luyện không lọt vào lọc Hộp 1');
  assert.strictEqual(C.wordBoxFilter(vocab[2], '1', k), true);

  // 5. pickWordsForScope / dictationQueueForScope / hardWordsForScope: không bao giờ lấy từ thường trong hộp sẵn
  const pTech = C.pickWordsForScope(vocab, k, 10, 'tech', C.rng(1));
  assert.strictEqual(pTech.length, 4);
  assert.ok(pTech.every(w => C.isTechWord(w) && !C.isNewWord(w)));
  assert.strictEqual(pTech[0].id, 'it_due');

  const pOld = C.pickWordsForScope(vocab, k, 10, 'tech_all', C.rng(1));
  assert.strictEqual(pOld.length, 4);
  assert.ok(pOld.every(w => C.isTechWord(w) && !C.isNewWord(w)), 'từ chưa học không bao giờ vào game ôn');
  assert.deepStrictEqual(pOld.map(w => w.id).sort(), pTech.map(w => w.id).sort(), "'tech_all' cũ chạy y như 'tech'");

  const dqTech = C.dictationQueueForScope(vocab, k, 5, 'tech', C.rng(2));
  assert.deepStrictEqual(dqTech.map(w => w.id), ['it_due']);
  const noDueVocab = vocab.filter(w => w.id !== 'it_due');
  const dqNoDue = C.dictationQueueForScope(noDueVocab, k, 4, 'tech', C.rng(2));
  assert.strictEqual(dqNoDue.length, 3, 'hết từ đến hạn thì ôn lại từ IT đã vào hộp');
  assert.ok(dqNoDue.every(w => C.isTechWord(w) && !C.isNewWord(w)));

  const hwTech = C.hardWordsForScope(vocab, 6, 4, 'tech');
  assert.ok(hwTech.length > 0 && hwTech.every(w => C.isTechWord(w) && !C.isNewWord(w)));
  assert.ok(!hwTech.some(w => w.id === 'it_want'), 'từ chọn học ở Lướt nhanh vẫn phải học trước');

  // 6. localMcq hỗ trợ includeNew để tạo đủ 4 lựa chọn IT khi mới có ít từ IT đã học
  const onlyNewTech = vocab.filter(w => C.isTechWord(w) && C.isNewWord(w)).concat([vocab[2]]);
  const mcq = C.localMcq(onlyNewTech, vocab[2], C.rng(5), { includeNew: true });
  assert.strictEqual(mcq.options.length, 4);
  assert.strictEqual(mcq.options[mcq.answer], 'pointer');
});

t('Không cần học (notNeeded): không vào hộp, không vào game ôn, không hiện ở Học từ mới; thứ tự bộ IT (JD trước, DSA chọn riêng)', () => {
  const k = '2026-12-05';
  const A = 'Phỏng vấn IT · Từ trong JD Endava';
  const B = 'Phỏng vấn IT · C++: nền tảng & biên dịch';
  const D = 'Phỏng vấn IT · DSA: cấu trúc dữ liệu';
  const mk = (id, album, extra) => Object.assign({ id, word: id, kind: 'tech', album, status: 'new', box: 1, due: k, n: 0 }, extra || {});
  const vocab = [
    mk('dsa1', D), mk('cpp1', B), mk('jd1', A), mk('dsa_want', D, { wantLearn: true }),
    mk('tilde', B, { status: 'known', box: 4, due: '2026-12-12', knownAt: k }),
    mk('ptr', B, { status: 'known', box: 4, due: '2026-12-12', n: 2, ok: 2 }),
    { id: 'apple', word: 'apple', status: 'known', box: 4, due: '2026-12-12', n: 0 },
  ];
  // 1. Chuyển một lần: chỉ từ IT "Đã biết" chưa ôn lần nào
  const mig = C.techKnownToNotNeeded(vocab, k);
  assert.strictEqual(mig.changed, 1);
  const tilde = mig.vocab.find(w => w.id === 'tilde');
  assert.ok(C.isNotNeededWord(tilde) && C.isNewWord(tilde) && !C.isPendingNewWord(tilde));
  assert.strictEqual(tilde.knownAt, undefined);
  assert.strictEqual(tilde.box, 1);
  assert.strictEqual(mig.vocab.find(w => w.id === 'ptr').status, 'known', 'từ IT đã ôn giữ nguyên');
  assert.strictEqual(mig.vocab.find(w => w.id === 'apple').status, 'known', 'từ thường giữ nguyên');
  assert.strictEqual(C.techKnownToNotNeeded(mig.vocab, k).changed, 0, 'chạy lại không đổi gì');
  const V2 = mig.vocab;

  // 2. Không vào hộp, không vào game ôn
  assert.ok(!C.vocabPool(V2, 'tech').some(w => w.id === 'tilde'));
  assert.ok(!C.vocabPool(V2, 'all').some(w => w.id === 'tilde'));
  assert.ok(!C.pickWordsForScope(V2, k, 10, 'tech', C.rng(1)).some(w => w.id === 'tilde'));
  assert.ok(!C.dueList(V2, '2026-12-31').some(w => w.id === 'tilde'));

  // 3. Không hiện ở Học từ mới / Lướt nhanh / danh sách chờ học, nhưng tìm lại được
  assert.ok(!C.newWordsList(V2, C.TECH_ALBUM_KEY).some(w => w.id === 'tilde'));
  assert.ok(!C.pickNewWordsForSession(V2, B, 10).some(w => w.id === 'tilde'));
  assert.deepStrictEqual(C.notNeededList(V2).map(w => w.id), ['tilde']);
  assert.deepStrictEqual(C.notNeededList(V2, D).map(w => w.id), []);
  const ns = C.newVocabStats(V2, { newLearned: 0 }, 10);
  assert.strictEqual(ns.notNeeded, 1);
  assert.strictEqual(ns.pending, 4);
  assert.strictEqual(ns.albums.find(a => a.key === B).notNeeded, 1);
  assert.strictEqual(ns.albums.find(a => a.key === B).pending, 1);
  assert.strictEqual(C.wordBoxFilter(tilde, 'new', k), false);

  // 4. Lấy lại: bỏ cờ, bấm Học từ này, hoặc hoàn tác ở Lướt nhanh
  assert.ok(C.isPendingNewWord(C.unmarkWordNotNeeded(tilde)));
  assert.ok(C.isPendingNewWord(C.markWordWantLearn(tilde)));
  const nn = C.markWordNotNeeded(mk('x', B, { wantLearn: true }), k);
  assert.ok(nn.notNeeded && !nn.wantLearn && nn.status === 'new' && nn.notNeededAt === k);
  assert.ok(!C.unmarkWordSkim(nn).notNeeded);

  // 5. Thứ tự bộ IT theo kho album; album optional (DSA) chỉ lấy từ đã bấm Học từ này, trừ khi chọn riêng album đó
  const order = C.techOrderFromAlbums([{ album: A, kind: 'tech' }, { album: B, kind: 'tech' }, { album: D, kind: 'tech', optional: true }, { album: 'B1 · Travel', words: [] }]);
  assert.deepStrictEqual(order.optional, [D]);
  assert.deepStrictEqual(order.rank, { [A]: 0, [B]: 1, [D]: 2 });
  assert.deepStrictEqual(C.newWordsList(V2, C.TECH_ALBUM_KEY, order).map(w => w.id), ['jd1', 'cpp1', 'dsa_want']);
  assert.deepStrictEqual(C.newWordsList(V2, C.TECH_ALBUM_KEY).map(w => w.id), ['dsa1', 'cpp1', 'jd1', 'dsa_want'], 'không có thứ tự thì giữ thứ tự sổ');
  assert.deepStrictEqual(C.newWordsList(V2, D, order).map(w => w.id), ['dsa1', 'dsa_want'], 'chọn riêng album DSA vẫn học được');
  assert.deepStrictEqual(C.pickNewWordsForSession(V2, C.TECH_ALBUM_KEY, 2, null, order).map(w => w.id), ['dsa_want', 'jd1']);
});

// 7/12: trang bài Lý thuyết gọi C.ivStateReviewReason nhưng core không export → TypeError trước khi gắn view.onclick,
// cả trang không bấm được (quiz, Hỏi AI, mục lục). Mọi C.xxx app.js dùng phải có trong export của core.
t('mọi hàm C.xxx mà js/app.js gọi đều được core export', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const used = new Set([...src.matchAll(/\bC\.([A-Za-z_$][\w$]*)/g)].map(m => m[1]));
  const missing = [...used].filter(n => !(n in C)).sort();
  assert.deepStrictEqual(missing, [], 'app.js gọi hàm core chưa export: ' + missing.join(', '));
});

t('ivStateReviewReason: thẻ chưa học, đến hạn, còn yếu, đã vững', () => {
  const k = '2026-12-07';
  assert.strictEqual(C.ivStateReviewReason(null, k), '');
  assert.strictEqual(C.ivStateReviewReason({ n: 0 }, k), '');
  assert.strictEqual(C.ivStateReviewReason({ n: 2, due: '2026-12-07', box: 3, last: 4, misses: [] }, k), 'den-han');
  assert.strictEqual(C.ivStateReviewReason({ n: 1, due: '2026-12-08', box: 1, last: 4, misses: [] }, k), 'con-yeu');
  assert.strictEqual(C.ivStateReviewReason({ n: 3, due: '2026-12-20', box: 4, last: 5, misses: [] }, k), '');
});

console.log(pass + ' test đạt');
