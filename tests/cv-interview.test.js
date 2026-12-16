// node tests/cv-interview.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const Phone = require('../server/phone.js');

const ROOT = path.join(__dirname, '..');
const DSA_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'dsa', 'problems.json'), 'utf8'));
const FLOWS_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'project-flows.json'), 'utf8'));
const CARDS_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cards', 'cards.json'), 'utf8'));

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}

t('ivCreateSession / ivNormalizeActive / ivToCompletedRecord / ivToAbandonedRecord giữ projectId cho track project', () => {
  const card = { id: 'project:travel-booking:controllers/order.js#0', concept: 'controllers/order.js · dòng 1–80' };
  const sess = C.ivCreateSession(
    { track: 'project', projectId: 'travel-booking', level: 'easy', lang: 'en', mode: 'type' },
    [card],
    { id: 'iv_proj_1', now: 1000 }
  );
  assert.strictEqual(sess.projectId, 'travel-booking');

  const asked = C.ivApplyAsk(sess, 0, 'How does createOrder validate stock?', 1100);
  assert.strictEqual(asked.projectId, 'travel-booking');

  const norm = C.ivNormalizeActive(asked);
  assert.strictEqual(norm.projectId, 'travel-booking');

  const abandoned = C.ivToAbandonedRecord(norm, 1200);
  assert.strictEqual(abandoned.projectId, 'travel-booking');

  const completed = C.ivToCompletedRecord(
    norm,
    { overall: 'Tốt', items: [{ score: 4, good: 'Đúng luồng', missing: '', model_answer: 'Model' }] },
    1300
  );
  assert.strictEqual(completed.record.projectId, 'travel-booking');

  // Track không phải project không gán projectId (giữ nguyên cấu trúc cũ)
  const cvSess = C.ivCreateSession(
    { track: 'cv', projectId: 'travel-booking', level: 'easy', lang: 'en' },
    [{ id: 'cv-intro' }],
    { id: 'iv_cv_1', now: 1000 }
  );
  assert.strictEqual('projectId' in cvSess, false);
  assert.strictEqual('projectId' in C.ivNormalizeActive(cvSess), false);
});

t('cvPickProjectId: chọn đúng id nếu có, ngược lại lấy dự án đầu hoặc rỗng', () => {
  const dirs = [
    { id: 'travel-booking', name: 'Travel Booking', dir: 'E:\\p1' },
    { id: 'copypro', name: 'CopyPro', dir: 'E:\\p2' },
  ];
  assert.strictEqual(C.cvPickProjectId(dirs, 'copypro'), 'copypro');
  assert.strictEqual(C.cvPickProjectId(dirs, 'khong-co'), 'travel-booking');
  assert.strictEqual(C.cvPickProjectId(dirs, ''), 'travel-booking');
  assert.strictEqual(C.cvPickProjectId([], 'copypro'), '');
});

t('cvInterviewCounts: đếm tổng thẻ cần ôn của track cv + track cpp + số luồng dự án cần ôn (track khác bỏ qua)', () => {
  const today = '2026-12-02';
  const cards = [
    { id: 'cv-p1-1', track: 'cv' },
    { id: 'cv-p1-2', track: 'cv' },
    { id: 'cvt-js-an', track: 'cv' },
    { id: 'net-1', track: 'net' },
    { id: 'net-2', track: 'net' },
    { id: 'rn-1', track: 'rn' },
    { id: 'cpp-mem-a', track: 'cpp' },
    { id: 'cpp-mem-b', track: 'cpp' },
  ];
  const concepts = {
    'cv-p1-1': { box: 1, last: 2, n: 1, asked: '2026-12-01', due: '2026-12-02', misses: [] }, // đến hạn -> cần ôn
    'cvt-js-an': { box: 1, last: 1, n: 1, asked: '2026-11-30', due: '2026-12-01', misses: [] }, // chủ đề kiến thức đã mở lại -> cần ôn
    'cv-p1-2': { box: 3, last: 5, n: 2, asked: '2026-12-01', due: '2026-12-08', misses: [] }, // chờ -> không cần ôn
    'net-1': { box: 1, last: 2, n: 1, asked: '2026-12-02', due: '2026-12-03', misses: ['thiếu ACK'] }, // track net đã bỏ -> không đếm
    'rn-1': { box: 1, last: 1, n: 1, asked: '2026-11-30', due: '2026-12-01', misses: [] }, // khác track -> bỏ qua
    'cpp-mem-a': { box: 1, last: 2, n: 1, asked: '2026-11-30', due: '2026-12-01', misses: [] }, // C++ đến hạn -> cần ôn
  };
  const projects = [
    {
      id: 'travel-booking',
      name: 'Travel Booking',
      flows: [
        { id: 'request-mvc', title: 'Request MVC' },
        { id: 'auth-jwt-rbac', title: 'Auth JWT' },
      ],
    },
  ];
  const flows = {
    'travel-booking/request-mvc': { box: 1, due: '2026-12-02', day: '2026-12-01' }, // đến hạn
    'travel-booking/auth-jwt-rbac': { box: 4, due: '2026-12-16', day: '2026-12-01' }, // chưa đến hạn
  };

  const c1 = C.cvInterviewCounts({ cards, concepts, projects, flows }, today);
  assert.deepStrictEqual(c1, { cv: 2, cpp: 1, flows: 1, total: 4 });

  // Khi không truyền projects thì fallback về flowDueCount
  const c2 = C.cvInterviewCounts({ cards, concepts, flows }, today);
  assert.deepStrictEqual(c2, { cv: 2, cpp: 1, flows: 1, total: 4 });

  // Không có dữ liệu -> toàn 0
  assert.deepStrictEqual(C.cvInterviewCounts({}, today), { cv: 0, cpp: 0, flows: 0, total: 0 });
});

t('cvDsaNewProblems: lọc và nhóm đúng 20 bài DSA mới thêm ngày 2/12 theo trạng thái đã giải', () => {
  const dsaMap = {
    'first-unique-char': { solved: true, attempts: 1 },
    'subarray-sum-k': { solved: false, attempts: 2 },
    'sort-colors': { solved: true, attempts: 3 },
  };
  const res = C.cvDsaNewProblems(DSA_DATA.problems, dsaMap);
  assert.strictEqual(res.total, 20, 'phải gom đủ đúng 20 bài mới (hiện có ' + res.total + ')');
  assert.strictEqual(res.solved, 2);

  // Đủ 5 tag cốt lõi từ brief + nhóm sắp xếp/gộp hai con trỏ
  const groupTags = res.groups.map(g => g.tag);
  C.CV_DSA_TAGS.forEach(tg => {
    assert.ok(groupTags.includes(tg), 'thiếu nhóm tag ' + tg);
  });
  assert.ok(groupTags.includes('two-pointers'), 'thiếu nhóm 2 bài sắp xếp/gộp mới');

  // Tổng số bài trong các nhóm đúng bằng res.total (không lặp bài có nhiều tag như generate-parentheses)
  const sumGroups = res.groups.reduce((a, g) => a + g.items.length, 0);
  assert.strictEqual(sumGroups, 20);
  const gen = res.items.find(x => x.id === 'generate-parentheses');
  assert.ok(gen && gen.primaryTag === 'backtracking', 'generate-parentheses phải thuộc nhóm backtracking');

  // Không lẫn các bài cũ (40 bài gốc)
  assert.strictEqual(res.items.some(x => x.id === 'two-sum'), false);
  assert.strictEqual(res.items.some(x => x.id === 'valid-palindrome'), false);

  // Trạng thái từng bài
  assert.strictEqual(res.items.find(x => x.id === 'first-unique-char').status, 'solved');
  assert.strictEqual(res.items.find(x => x.id === 'subarray-sum-k').status, 'attempted');
  assert.strictEqual(res.items.find(x => x.id === 'single-number').status, 'todo');
});

t('dữ liệu thật: cards.json có track cv, không còn track net, project-flows.json tương thích cvInterviewCounts, phone.js chặn đổi settings', () => {
  assert.ok(CARDS_DATA.tracks && CARDS_DATA.tracks.cv, 'thiếu track cv trong cards.json');
  assert.ok(!CARDS_DATA.tracks.net && !CARDS_DATA.cards.some(c => c.track === 'net'), 'track Mạng máy tính (net) đã bỏ theo yêu cầu người dùng');
  const zero = C.cvInterviewCounts({ cards: CARDS_DATA.cards, concepts: {}, projects: FLOWS_DATA.projects, flows: {} }, '2026-12-02');
  assert.deepStrictEqual(zero, { cv: 0, cpp: 0, flows: 0, total: 0 });

  // Chế độ điện thoại vẫn chặn đổi cài đặt (bao gồm projectDirs), nhưng cho đọc file dự án khi phỏng vấn
  assert.strictEqual(Phone.blockedApi('/api/settings', 'PUT'), true);
  assert.strictEqual(Phone.blockedApi('/api/project/files', 'GET'), false);
  assert.strictEqual(Phone.blockedApi('/api/project/excerpt', 'GET'), false);
});

t('CV_TOPICS: mọi thẻ track cv thuộc đúng 1 chủ đề, chủ đề nào cũng có thẻ, có các công nghệ trong CV', () => {
  const cvCards = CARDS_DATA.cards.filter(c => c.track === 'cv');
  cvCards.forEach(c => {
    const hits = C.CV_TOPICS_ALL.filter(tp => c.id.startsWith(tp.prefix));
    assert.strictEqual(hits.length, 1, c.id + ' thuộc ' + hits.length + ' chủ đề');
    assert.strictEqual(hits[0].track || 'cv', 'cv', c.id + ' rơi vào chủ đề C++');
  });
  C.CV_TOPICS_ALL.forEach(tp => assert.ok(CARDS_DATA.cards.some(c => c.id.startsWith(tp.prefix)), 'chủ đề ' + tp.id + ' chưa có thẻ'));
  C.CV_TOPICS.forEach(tp => assert.ok(C.cvTopicCards(CARDS_DATA.cards, tp.id).length > 0, 'chủ đề ' + tp.id + ' chưa có thẻ'));
  assert.strictEqual(new Set(C.CV_TOPICS_ALL.map(tp => tp.id)).size, C.CV_TOPICS_ALL.length, 'trùng id chủ đề');
  ['js', 'ts', 'react', 'next', 'tq', 'zustand', 'rhf', 'axios', 'tw', 'node', 'express', 'auth', 'joi', 'mongo', 'pay', 'ai', 'git']
    .forEach(id => assert.ok(C.CV_TOPICS_ALL.some(tp => tp.id === id), 'thiếu chủ đề ' + id));
  assert.strictEqual(C.cvTopicCards(CARDS_DATA.cards, C.CV_DRILL_ALL).length, C.cvVisibleCards(cvCards).length);
  assert.deepStrictEqual(C.cvTopicCards(CARDS_DATA.cards, 'khong-co'), []);
  // Bộ CV chỉ hỏi kiến thức, kinh nghiệm, dự án: không còn câu giới thiệu bản thân hay hành vi STAR (bỏ 4/12)
  assert.deepStrictEqual(cvCards.filter(c => /^cv-(intro|star)-/.test(c.id)).map(c => c.id), []);
  assert.ok(!C.cvTopicById('intro') && !C.cvTopicById('star'), 'còn chủ đề giới thiệu/hành vi');
  // Thẻ cvt-* soạn ngày 2/12: đủ khóa, có câu mẫu tiếng Anh và nguồn https
  CARDS_DATA.cards.filter(c => c.id.startsWith('cvt-')).forEach(c => {
    assert.ok(Array.isArray(c.key_points) && c.key_points.length >= 3, c.id + ' thiếu ý chính');
    assert.ok(c.sources.every(u => /^https:\/\//.test(u)), c.id + ' có nguồn không phải https');
  });
});

t('cvTopicStats: đếm đã luyện, điểm TB (điểm lần gần nhất) và cần ôn theo chủ đề', () => {
  const cards = [
    { id: 'cv-cp-a', track: 'cv' }, { id: 'cv-cp-b', track: 'cv' }, { id: 'cv-cp-c', track: 'cv' },
    { id: 'cv-aipower-a', track: 'cv' },
    { id: 'rn-x', track: 'rn' },
  ];
  const k = '2026-12-03';
  const concepts = {
    'cv-cp-a': { n: 2, last: 4, box: 3, day: '2026-12-01', asked: '2026-12-01', due: '2026-12-08' },
    'cv-cp-b': { n: 1, last: 2, box: 1, day: '2026-12-01', asked: '2026-12-01', due: '2026-12-02' },
  };
  const st = C.cvTopicStats(cards, concepts, k);
  assert.deepStrictEqual(st.topics.map(t => t.id), ['aipower', 'copypro'], 'chỉ hiện chủ đề có thẻ, đúng thứ tự CV_TOPICS');
  const tq = st.topics.find(t => t.id === 'copypro');
  assert.deepStrictEqual([tq.total, tq.practiced, tq.avg, tq.due, tq.solid], [3, 2, 3, 1, 0]);
  const js = st.topics.find(t => t.id === 'aipower');
  assert.deepStrictEqual([js.practiced, js.avg, js.due], [0, null, 0]);
  assert.deepStrictEqual([st.total, st.practiced, st.due], [4, 2, 1]);
  // hop[b] = số thẻ đã luyện đang ở Hộp b (tq-a ở hộp 3, tq-b ở hộp 1)
  assert.deepStrictEqual(st.bySet, { cv: { total: 4, practiced: 2, due: 1, solid: 0, hop: [0, 1, 0, 1, 0, 0] }, cpp: { total: 0, practiced: 0, due: 0, solid: 0, hop: [0, 0, 0, 0, 0, 0] } });
  const zero = { total: 0, practiced: 0, due: 0, solid: 0, hop: [0, 0, 0, 0, 0, 0] };
  assert.deepStrictEqual(C.cvTopicStats([], {}, k), { topics: [], total: 0, practiced: 0, due: 0, bySet: { cv: zero, cpp: zero } });
  // Có thẻ C++: hiện nhóm C++ (Endava) sau các chủ đề CV, tách số theo bộ
  const withCpp = cards.concat([{ id: 'cpp-mem-a', track: 'cpp' }, { id: 'cpp-ptr-a', track: 'cpp' }]);
  const st2 = C.cvTopicStats(withCpp, Object.assign({ 'cpp-mem-a': { n: 1, last: 5, box: 2, day: '2026-12-01', asked: '2026-12-01', due: '2026-12-05' } }, concepts), k);
  assert.deepStrictEqual(st2.topics.map(t => t.id), ['aipower', 'copypro', 'cpp-ptr', 'cpp-mem']);
  assert.deepStrictEqual(st2.topics.filter(t => t.track === 'cpp').map(t => t.group), ['C++ (Endava)', 'C++ (Endava)']);
  assert.deepStrictEqual(st2.bySet.cpp, { total: 2, practiced: 1, due: 0, solid: 0, hop: [0, 0, 1, 0, 0, 0] });
  assert.deepStrictEqual(st2.bySet.cv, st.bySet.cv);
  assert.strictEqual(st2.total, 6);
});

t('module C++ (Endava): 12 chủ đề C++ + 8 chủ đề JD, mọi thẻ cpp thuộc đúng 1 chủ đề, lượt trộn C++ không lẫn thẻ CV và ngược lại', () => {
  const cppTopics = C.CV_TOPICS.filter(tp => tp.track === 'cpp');
  assert.strictEqual(cppTopics.length, 20);
  assert.strictEqual(cppTopics.filter(tp => tp.group === 'C++ (Endava)').length, 12);
  assert.deepStrictEqual(cppTopics.filter(tp => tp.id.startsWith('jd-')).map(tp => tp.id), ['jd-hr', 'jd-ps', 'jd-c', 'jd-linux', 'jd-net', 'jd-sip', 'jd-ims', 'jd-dia']);
  assert.ok(cppTopics.every(tp => (tp.group === 'C++ (Endava)' || tp.group.startsWith('JD Endava')) && tp.prefix === tp.id + '-'));
  const cppCards = CARDS_DATA.cards.filter(c => c.track === 'cpp');
  assert.ok(CARDS_DATA.tracks.cpp, 'thiếu track cpp trong cards.json');
  cppCards.forEach(c => {
    const hits = C.CV_TOPICS.filter(tp => c.id.startsWith(tp.prefix));
    assert.strictEqual(hits.length, 1, c.id + ' thuộc ' + hits.length + ' chủ đề');
    assert.strictEqual(hits[0].track, 'cpp');
    assert.ok(Array.isArray(c.key_points) && c.key_points.length >= 3, c.id + ' thiếu ý chính');
    assert.ok(c.summary && c.concept, c.id + ' thiếu câu hỏi/giải thích');
    assert.ok(c.example === undefined || (typeof c.example === 'string' && c.example.trim()), c.id + ' có example rỗng');
    // Trả lời mẫu tiếng Việt đầy đủ như bản tiếng Anh (người học yêu cầu 3/12/2026)
    assert.ok(typeof c.answer_vi === 'string' && c.answer_vi.length >= 200, c.id + ' thiếu answer_vi đầy đủ');
    if (c.id.startsWith('jd-')) assert.ok(c.sources.every(u => u.startsWith('https://')) && c.key_points.length === 4, c.id + ' thẻ JD cần 4 ý chính và nguồn https');
    if (c.id.startsWith('jd-hr-')) assert.ok(!/I worked at|my internship at/i.test(c.key_points.join(' ')), c.id + ' không được bịa kinh nghiệm');
  });
  cppTopics.forEach(tp => assert.ok(C.cvTopicCards(CARDS_DATA.cards, tp.id).length > 0, 'chủ đề ' + tp.id + ' chưa có thẻ'));
  assert.strictEqual(C.cvTopicCards(CARDS_DATA.cards, C.CV_DRILL_CPP).length, cppCards.length);
  assert.strictEqual(cppCards.filter(c => c.id.startsWith('cpp-')).length, 135);
  assert.strictEqual(cppCards.filter(c => c.id.startsWith('jd-')).length, 64);
  assert.ok(!C.cvTopicCards(CARDS_DATA.cards, C.CV_DRILL_ALL).some(c => c.track === 'cpp'), "'all' không lẫn thẻ C++");
  assert.ok(C.cvTopicCards(CARDS_DATA.cards, C.CV_DRILL_CPP).every(c => c.track === 'cpp'), "'cpp' chỉ có thẻ C++");
  // Track của lượt luyện
  assert.deepStrictEqual(['all', 'cpp', 'cpp-mem', 'react', 'khong-co', 'on-cv', 'on-cpp'].map(C.cvDrillTrack), ['cv', 'cpp', 'cpp', 'cv', 'cv', 'cv', 'cpp']);
  // Lượt Ôn tập dùng đúng bộ thẻ của lượt trộn cùng track
  assert.strictEqual(C.cvTopicCards(CARDS_DATA.cards, C.CV_REVIEW_CPP).length, cppCards.length);
  assert.deepStrictEqual(C.cvTopicCards(CARDS_DATA.cards, C.CV_REVIEW_CV), C.cvTopicCards(CARDS_DATA.cards, C.CV_DRILL_ALL));
  // Thẻ track khác mà id trùng prefix cpp- thì không tính
  assert.deepStrictEqual(C.cvTopicCards([{ id: 'cpp-mem-x', track: 'oop' }, { id: 'cpp-mem-y', track: 'cpp' }], 'cpp-mem').map(c => c.id), ['cpp-mem-y']);
});

t('cvDrillPick với C++: lượt Luyện chỉ lấy thẻ chưa luyện bao giờ (đúng track cpp), xoay vòng các chủ đề C++', () => {
  const k = '2026-12-03';
  const cards = [
    { id: 'cpp-core-a', track: 'cpp' }, { id: 'cpp-core-b', track: 'cpp' },
    { id: 'cpp-mem-a', track: 'cpp' }, { id: 'cpp-mem-b', track: 'cpp' },
    { id: 'cpp-conc-a', track: 'cpp' },
    { id: 'cv-aipower-a', track: 'cv' },
  ];
  const concepts = {
    'cpp-mem-b': { n: 1, last: 2, box: 1, day: '2026-12-01', asked: '2026-12-01', due: '2026-12-02' },   // đến hạn
    'cpp-core-b': { n: 1, last: 5, box: 2, day: k, asked: k, due: '2026-12-06' },                          // vừa chấm hôm nay
  };
  // Thẻ đến hạn (cpp-mem-b) và thẻ vừa chấm (cpp-core-b) nằm trong hộp: không hỏi ở lượt Luyện, chỉ hỏi khi bấm Ôn
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'cpp', 4, k), ['cpp-core-a', 'cpp-mem-a', 'cpp-conc-a']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'cpp', 6, k), ['cpp-core-a', 'cpp-mem-a', 'cpp-conc-a']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'cpp-mem', 5, k), ['cpp-mem-a']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cpp', 5, k), ['cpp-mem-b'], 'câu đến hạn chỉ vào lượt Ôn');
  // Hết câu mới thì lượt Luyện rỗng
  const allDone = Object.assign({}, concepts, { 'cpp-mem-a': { n: 1, last: 4, box: 2, day: '2026-12-01', due: '2026-12-04' } });
  assert.deepStrictEqual(C.cvDrillPick(cards, allDone, 'cpp-mem', 5, k), []);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'all', 5, k), ['cv-aipower-a']);
  const real = C.cvDrillPick(CARDS_DATA.cards, {}, 'cpp', 5, k);
  assert.strictEqual(real.length, 5);
  assert.strictEqual(new Set(real.map(id => C.cvTopicOfCard(id).id)).size, 5, 'thẻ mới xoay vòng 5 chủ đề C++ khác nhau');
});

t('CV_ONLY_PROJECTS = false: hiện đủ 3 dự án + 24 chủ đề công nghệ cvt-* (208 thẻ CV) cùng 199 thẻ C++', () => {
  assert.strictEqual(C.CV_ONLY_PROJECTS, false);
  const cvOnlyTopics = C.CV_TOPICS.filter(tp => !tp.track);
  assert.strictEqual(cvOnlyTopics.length, 27, '3 dự án + 24 chủ đề công nghệ = 27 chủ đề CV');
  assert.strictEqual(C.CV_TOPICS.filter(tp => tp.track === 'cpp').length, C.CV_TOPICS_ALL.filter(tp => tp.track === 'cpp').length, 'chủ đề C++ & JD không đổi');
  const cv = CARDS_DATA.cards.filter(c => c.track === 'cv');
  const shown = C.cvVisibleCards(CARDS_DATA.cards);
  assert.deepStrictEqual(shown.filter(c => c.track === 'cv').map(c => c.id), cv.map(c => c.id));
  assert.strictEqual(shown.filter(c => c.track === 'cv').length, 208);
  assert.strictEqual(shown.filter(c => c.track === 'cpp').length, 199);
  assert.strictEqual(shown.filter(c => c.track !== 'cv' && c.track !== 'cpp').length, CARDS_DATA.cards.filter(c => c.track !== 'cv' && c.track !== 'cpp').length, 'track khác giữ nguyên');
  assert.strictEqual(C.cvCardHidden({ id: 'cvt-js-closure', track: 'cv' }), false);
  assert.strictEqual(C.cvCardHidden({ id: 'cv-p1-vnpay-flow', track: 'cv' }), false);
  assert.deepStrictEqual(C.cvVisibleCards(null), []);
  assert.ok(C.cvTopicById('js') && !C.cvTopicIsHidden('js') && !C.cvTopicIsHidden('travel') && !C.cvTopicIsHidden('all') && !C.cvTopicIsHidden('cpp-mem'));
  assert.strictEqual(C.cvTopicCards(CARDS_DATA.cards, 'js').length, 12);
  // Kế hoạch ngày: chủ đề CV mở lại nên giữ nguyên chủ đề gốc và link Đọc/Luyện
  assert.strictEqual(C.motorolaCvTopic({ cvTopic: 'react' }), 'react');
  assert.strictEqual(C.motorolaCvTopic({ cvTopic: 'travel' }), 'travel');
  assert.strictEqual(C.motorolaCvTopic({ cvTopic: 'all' }), 'all');
  assert.strictEqual(C.motorolaCvTopic({}), '');
  assert.deepStrictEqual(C.motorolaPlanLinks([
    { label: 'Luyện CV: React', href: '#/phong-van-cv/luyen?topic=react' },
    { label: 'Đọc: React', href: '#/phong-van-cv/doc?topic=react' },
    { label: 'Luyện CV: Trộn', href: '#/phong-van-cv/luyen?topic=all' },
    { label: 'Đọc: Con trỏ', href: '#/phong-van-cv/doc?topic=cpp-ptr' },
    { label: 'Travel', href: '#/phong-van-cv/luyen?topic=travel' },
    { label: '', href: '#/x' },
  ]), [
    { label: 'Luyện CV: React', href: '#/phong-van-cv/luyen?topic=react' },
    { label: 'Đọc: React', href: '#/phong-van-cv/doc?topic=react' },
    { label: 'Luyện CV: Trộn', href: '#/phong-van-cv/luyen?topic=all' },
    { label: 'Đọc: Con trỏ', href: '#/phong-van-cv/doc?topic=cpp-ptr' },
    { label: 'Travel', href: '#/phong-van-cv/luyen?topic=travel' },
  ]);
});

t('cvDrillPick bộ CV: lượt Luyện chỉ lấy thẻ chưa luyện (xoay vòng chủ đề khi trộn), không lấy thẻ đến hạn hay vừa chấm; cvFreshCount', () => {
  const k = '2026-12-03';
  const cards = [
    { id: 'cv-p1-a', track: 'cv' }, { id: 'cv-p1-b', track: 'cv' },
    { id: 'cv-cp-a', track: 'cv' }, { id: 'cv-cp-b', track: 'cv' }, { id: 'cv-cp-c', track: 'cv' },
    { id: 'cv-aipower-a', track: 'cv' }, { id: 'cv-aipower-b', track: 'cv' },
  ];
  const concepts = {
    'cv-cp-b': { n: 1, last: 2, box: 1, day: '2026-12-01', asked: '2026-12-01', due: '2026-12-02' },   // đến hạn
    'cv-cp-c': { n: 1, last: 5, box: 2, day: k, asked: k, due: '2026-12-06' },                           // vừa chấm hôm nay
    'cv-aipower-b': { n: 1, last: 1, box: 1, day: k, asked: k, due: '2026-12-04' },                           // sai hôm nay: không hỏi lại ngay
  };
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'all', 4, k), ['cv-aipower-a', 'cv-p1-a', 'cv-cp-a', 'cv-p1-b']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'copypro', 5, k), ['cv-cp-a']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'aipower', 5, k), ['cv-aipower-a']);
  // Lượt Ôn mới hỏi câu trong hộp: đến hạn trước, câu vừa sai hôm nay sau
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cv', 5, k), ['cv-cp-b', 'cv-aipower-b']);
  // Số câu chưa luyện: theo chủ đề, theo lượt trộn; lượt Ôn và chủ đề lạ là 0
  assert.strictEqual(C.cvFreshCount(cards, concepts, 'all', k), 4);
  assert.strictEqual(C.cvFreshCount(cards, concepts, 'copypro', k), 1);
  assert.strictEqual(C.cvFreshCount(cards, concepts, 'on-cv', k), 0);
  assert.strictEqual(C.cvFreshCount(cards, concepts, 'khong-co', k), 0);
  assert.strictEqual(C.cvFreshCount(CARDS_DATA.cards, {}, 'cpp', k), 199);
  assert.strictEqual(C.cvFreshCount(cards, Object.assign({}, concepts, { 'cv-cp-a': { n: 1, last: 3, box: 1, day: '2026-12-02', due: '2026-12-03' } }), 'copypro', k), 0);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'khong-co', 5, k), []);
  assert.strictEqual(C.cvDrillPick(CARDS_DATA.cards, {}, 'all', 5, k).length, 5);
});

t('cvTopicStats: hộp của từng bộ đếm theo hộp hiện tại, vững = hộp 4–5, dữ liệu cũ không có box thì suy từ điểm', () => {
  const k = '2026-12-03';
  const cards = [
    { id: 'cpp-mem-a', track: 'cpp' }, { id: 'cpp-mem-b', track: 'cpp' }, { id: 'cpp-ptr-a', track: 'cpp' },
    { id: 'jd-sip-a', track: 'cpp' }, { id: 'cv-aipower-a', track: 'cv' },
  ];
  const concepts = {
    'cpp-mem-a': { n: 4, last: 5, box: 5, day: '2026-11-20', due: '2026-12-20' },
    'cpp-mem-b': { n: 3, last: 4, box: 4, day: '2026-11-30', due: '2026-12-14' },
    'cpp-ptr-a': { n: 1, last: 4, day: '2026-12-01' },          // dữ liệu cũ: không có box, điểm 4 → hộp 2
    'jd-sip-a': { n: 0 },                                        // chưa chấm lần nào: không vào hộp
  };
  const st = C.cvTopicStats(cards, concepts, k);
  assert.deepStrictEqual(st.bySet.cpp.hop, [0, 0, 1, 0, 1, 1]);
  assert.deepStrictEqual([st.bySet.cpp.practiced, st.bySet.cpp.solid], [3, 2]);
  assert.strictEqual(st.topics.find(t => t.id === 'cpp-mem').solid, 2);
  assert.deepStrictEqual(st.bySet.cv.hop, [0, 0, 0, 0, 0, 0]);
});

t('cvReviewList: chỉ thẻ đã luyện đến hạn hoặc còn yếu của đúng bộ, đến hạn trước, kèm chủ đề', () => {
  const k = '2026-12-03';
  const cards = [
    { id: 'cpp-mem-a', track: 'cpp' }, { id: 'cpp-mem-b', track: 'cpp' }, { id: 'cpp-ptr-a', track: 'cpp' },
    { id: 'jd-sip-a', track: 'cpp' }, { id: 'cpp-ptr-new', track: 'cpp' },
    { id: 'cv-aipower-a', track: 'cv' }, { id: 'rn-x', track: 'rn' },
  ];
  const concepts = {
    'cpp-mem-a': { n: 2, last: 4, box: 3, day: '2026-11-20', due: '2026-11-27' },                   // đến hạn (hộp 3)
    'cpp-mem-b': { n: 1, last: 2, box: 1, day: k, asked: k, due: '2026-12-04' },                     // sai hôm nay: còn yếu
    'cpp-ptr-a': { n: 2, last: 5, box: 4, day: '2026-12-01', due: '2026-12-15' },                   // vững, chưa đến hạn
    'jd-sip-a': { n: 1, last: 1, box: 1, day: '2026-12-01', due: '2026-12-02' },                     // đến hạn (hộp 1)
    'cv-aipower-a': { n: 1, last: 2, box: 1, day: '2026-12-01', due: '2026-12-02' },
    'rn-x': { n: 1, last: 1, box: 1, day: '2026-12-01', due: '2026-12-02' },
  };
  const cpp = C.cvReviewList(cards, concepts, 'cpp', k);
  assert.deepStrictEqual(cpp.map(x => [x.card.id, x.reason, x.topic.id, x.state.box]),
    [['jd-sip-a', 'den-han', 'jd-sip', 1], ['cpp-mem-a', 'den-han', 'cpp-mem', 3], ['cpp-mem-b', 'con-yeu', 'cpp-mem', 1]]);
  assert.deepStrictEqual(C.cvReviewList(cards, concepts, 'cv', k).map(x => x.card.id), ['cv-aipower-a'], 'bộ CV không lẫn C++ hay track khác');
  assert.deepStrictEqual(C.cvReviewList(cards, {}, 'cpp', k), []);
  assert.deepStrictEqual(C.cvReviewList(null, null, 'cpp', k), []);
  // Khớp số "cần ôn" của bảng chủ đề
  assert.strictEqual(C.cvTopicStats(cards, concepts, k).bySet.cpp.due, cpp.length);
});

t('cvDrillPick lượt Ôn tập: chỉ lấy thẻ cần ôn (chưa làm hôm nay trước, rồi thẻ vừa sai), không thêm thẻ mới; first đứng đầu', () => {
  const k = '2026-12-03';
  const cards = [
    { id: 'cpp-mem-a', track: 'cpp' }, { id: 'cpp-mem-b', track: 'cpp' }, { id: 'cpp-ptr-a', track: 'cpp' },
    { id: 'jd-sip-a', track: 'cpp' }, { id: 'cpp-ptr-new', track: 'cpp' }, { id: 'cv-aipower-a', track: 'cv' },
  ];
  const concepts = {
    'cpp-mem-a': { n: 2, last: 4, box: 3, day: '2026-11-20', due: '2026-11-27' },
    'cpp-mem-b': { n: 1, last: 2, box: 1, day: k, asked: k, due: '2026-12-04' },
    'cpp-ptr-a': { n: 2, last: 5, box: 4, day: '2026-12-01', due: '2026-12-15' },
    'jd-sip-a': { n: 1, last: 1, box: 1, day: '2026-12-01', due: '2026-12-02' },
  };
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cpp', 5, k), ['jd-sip-a', 'cpp-mem-a', 'cpp-mem-b']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cpp', 2, k), ['jd-sip-a', 'cpp-mem-a']);
  // Bấm một câu trong danh sách: câu đó hỏi trước, không lặp lại
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cpp', 5, k, 'cpp-mem-b'), ['cpp-mem-b', 'jd-sip-a', 'cpp-mem-a']);
  // first không thuộc bộ (thẻ CV trong lượt C++, id lạ) thì bỏ qua
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cpp', 5, k, 'cv-aipower-a'), ['jd-sip-a', 'cpp-mem-a', 'cpp-mem-b']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cpp', 5, k, 'khong-co'), ['jd-sip-a', 'cpp-mem-a', 'cpp-mem-b']);
  // Không có gì cần ôn: lượt rỗng (không lấy thẻ mới hay thẻ vững)
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cv', 5, k), []);
  assert.deepStrictEqual(C.cvDrillPick(CARDS_DATA.cards, {}, 'on-cpp', 5, k), []);
  // Lượt luyện thường cũng nhận first, sau đó chỉ thêm thẻ chưa luyện
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'cpp', 2, k, 'cpp-ptr-a'), ['cpp-ptr-a', 'cpp-ptr-new']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'cpp', 5, k), ['cpp-ptr-new'], 'lượt Luyện không lấy thẻ trong hộp');
  assert.ok(C.cvIsReview('on-cv') && C.cvIsReview('on-cpp') && !C.cvIsReview('cpp') && !C.cvIsReview('all'));
});

// 7/12: người học muốn tự chọn chủ đề / bài để ôn, kể cả câu chưa đến hạn (nút "Ôn chủ đề", "Ôn lại cả bài")
t('Ôn chủ đề (on-cd:<id>): mọi câu đã luyện của chủ đề kể cả chưa đến hạn, điểm thấp trước, câu làm hôm nay xếp cuối', () => {
  const k = '2026-12-07';
  const cards = [
    { id: 'cpp-ptr-a', track: 'cpp' }, { id: 'cpp-ptr-b', track: 'cpp' }, { id: 'cpp-ptr-c', track: 'cpp' },
    { id: 'cpp-ptr-d', track: 'cpp' }, { id: 'cpp-ptr-new', track: 'cpp' }, { id: 'cpp-mem-a', track: 'cpp' },
  ];
  const concepts = {
    'cpp-ptr-a': { n: 2, last: 5, box: 4, day: '2026-12-01', due: '2026-12-15' },   // vững, chưa đến hạn
    'cpp-ptr-b': { n: 1, last: 3, box: 2, day: '2026-12-05', due: '2026-12-08' },   // chưa đến hạn
    'cpp-ptr-c': { n: 1, last: 2, box: 1, day: k, asked: k, due: '2026-12-08' },     // vừa sai hôm nay
    'cpp-ptr-d': { n: 3, last: 3, box: 3, day: '2026-12-02', due: '2026-12-09' },
    'cpp-mem-a': { n: 1, last: 1, box: 1, day: '2026-12-01', due: '2026-12-02' },   // chủ đề khác
  };
  assert.strictEqual(C.CV_TOPIC_REVIEW, 'on-cd:');
  assert.strictEqual(C.cvTopicReviewBase('on-cd:cpp-ptr'), 'cpp-ptr');
  assert.strictEqual(C.cvTopicReviewBase('on-cd:khong-co'), '');
  assert.strictEqual(C.cvTopicReviewBase('cpp-ptr'), '');
  assert.ok(C.cvIsFullReview('on-cd:cpp-ptr') && C.cvIsFullReview('on-ca-bai:con-tro'));
  assert.ok(!C.cvIsFullReview('on-cpp') && !C.cvIsFullReview('cpp-ptr') && !C.cvIsFullReview('on-bai:con-tro'));
  assert.strictEqual(C.cvDrillTrack('on-cd:cpp-ptr'), 'cpp');
  assert.strictEqual(C.cvDrillTrack('on-cd:copypro'), 'cv');
  assert.deepStrictEqual(C.cvTopicCards(cards, 'on-cd:cpp-ptr').map(c => c.id), ['cpp-ptr-a', 'cpp-ptr-b', 'cpp-ptr-c', 'cpp-ptr-d', 'cpp-ptr-new']);
  assert.strictEqual(C.cvFreshCount(cards, concepts, 'on-cd:cpp-ptr', k), 0);
  // b và d cùng 3 điểm: hộp thấp trước; a (5 điểm) sau; c làm hôm nay nên cuối; câu chưa luyện không vào
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cd:cpp-ptr', 5, k), ['cpp-ptr-b', 'cpp-ptr-d', 'cpp-ptr-a', 'cpp-ptr-c']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cd:cpp-ptr', 2, k), ['cpp-ptr-b', 'cpp-ptr-d']);
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cd:cpp-ptr', 5, k, 'cpp-ptr-a'), ['cpp-ptr-a', 'cpp-ptr-b', 'cpp-ptr-d', 'cpp-ptr-c']);
  assert.deepStrictEqual(C.cvDrillPick(cards, {}, 'on-cd:cpp-ptr', 5, k), [], 'chưa luyện câu nào thì lượt rỗng');
  assert.deepStrictEqual(C.cvDrillPick(cards, concepts, 'on-cd:khong-co', 5, k), []);
  // Còn bao nhiêu câu đã luyện chưa ôn hôm nay (cho nút "Ôn tiếp")
  assert.deepStrictEqual(C.ivFullReviewStats(C.cvTopicCards(cards, 'on-cd:cpp-ptr'), concepts, k), { practiced: 4, leftToday: 3 });
  assert.deepStrictEqual(C.ivFullReviewStats([], concepts, k), { practiced: 0, leftToday: 0 });
});

t('ivRecordAnswer noPromote: ôn sớm câu chưa đến hạn không lên hộp, trả lời kém vẫn về Hộp 1, câu đến hạn tính như thường', () => {
  const k = '2026-12-07';
  const notDue = { n: 2, sum: 8, last: 4, box: 3, day: '2026-12-03', due: '2026-12-10' };
  const good = C.ivRecordAnswer(notDue, { score: 5, step: 1, noPromote: true }, k);
  assert.strictEqual(good.box, 3);
  assert.strictEqual(good.due, '2026-12-10');
  assert.strictEqual(good.n, 3);
  assert.strictEqual(good.last, 5);
  assert.strictEqual(good.day, k);
  const mid = C.ivRecordAnswer(notDue, { score: 3, step: 1, noPromote: true }, k);
  assert.strictEqual(mid.box, 3);
  assert.strictEqual(mid.due, '2026-12-10');
  const bad = C.ivRecordAnswer(notDue, { score: 2, step: 1, noPromote: true }, k);
  assert.strictEqual(bad.box, 1);
  assert.strictEqual(bad.due, '2026-12-08');
  // Ôn lại 2 lần trong ngày không đẩy hộp lên 2 bậc
  const twice = C.ivRecordAnswer(good, { score: 5, step: 1, noPromote: true }, k);
  assert.strictEqual(twice.box, 3);
  // Câu đến hạn: lên hộp như thường
  const dueCard = { n: 2, sum: 8, last: 4, box: 3, day: '2026-11-30', due: '2026-12-07' };
  assert.strictEqual(C.ivRecordAnswer(dueCard, { score: 5, step: 1, noPromote: true }, k).box, 4);
  // Không có cờ: giữ hành vi cũ
  assert.strictEqual(C.ivRecordAnswer(notDue, { score: 5, step: 1 }, k).box, 4);
});

t('cvDrillNote: đếm câu đã chấm theo ngày, giữ 60 ngày, bỏ khóa hỏng', () => {
  assert.deepStrictEqual(C.cvDrillNote(null, '2026-12-03'), { days: { '2026-12-03': 1 } });
  assert.deepStrictEqual(C.cvDrillNote({ days: { '2026-12-03': 2, rac: 9 } }, '2026-12-03'), { days: { '2026-12-03': 3 } });
  const many = { days: {} };
  for (let i = 1; i <= 70; i++) many.days[C.addDays('2026-09-01', i)] = 1;
  const r = C.cvDrillNote(many, '2026-12-03');
  assert.ok(Object.keys(r.days).length <= 60);
  assert.strictEqual(r.days['2026-12-03'], 1);
});

t('studyPlanCardPool: chỉ gửi thẻ của các track liên quan, không truyền track thì giữ nguyên', () => {
  const cards = [{ id: 'a', track: 'cv' }, { id: 'b', track: 'js' }, { id: 'c', track: 'dsa' }];
  assert.deepStrictEqual(C.studyPlanCardPool(cards, ['dsa', 'js']).map(c => c.id), ['b', 'c']);
  assert.deepStrictEqual(C.studyPlanCardPool(cards, []).map(c => c.id), ['a', 'b', 'c']);
  assert.deepStrictEqual(C.studyPlanCardPool(cards, ['project']), []);
});

t('answerLang: nhận câu trả lời tiếng Việt (có dấu, không dấu, chen thuật ngữ) hay tiếng Anh', () => {
  assert.strictEqual(C.answerLang('RAII means the resource is tied to the object lifetime, the destructor frees it.'), 'en');
  assert.strictEqual(C.answerLang('RAII là gắn tài nguyên với vòng đời object, destructor tự giải phóng'), 'vi');
  assert.strictEqual(C.answerLang('unique_ptr la con tro so huu duy nhat, khong copy duoc'), 'vi');
  assert.strictEqual(C.answerLang('The stack is small, cho nên recursion sâu quá sẽ bị stack overflow'), 'vi');
  assert.strictEqual(C.answerLang('I think a pointer can be null but a reference cannot, ví dụ int& r = x;'), 'en');
  assert.strictEqual(C.answerLang(''), 'en');
  assert.strictEqual(C.answerLang('  ', 'vi'), 'vi');
  assert.strictEqual(C.answerLang('int* p = nullptr;', 'vi'), 'en');
});

t('cardQuestion: lấy câu hỏi đầy đủ theo tiếng, thiếu thì lùi về câu tiếng Anh rồi concept', () => {
  const card = { id: 'x', concept: 'Stack vs heap memory', question: 'What is the difference between stack and heap?', question_vi: 'Stack và heap khác nhau thế nào?' };
  assert.strictEqual(C.cardQuestion(card), 'What is the difference between stack and heap?');
  assert.strictEqual(C.cardQuestion(card, 'en'), 'What is the difference between stack and heap?');
  assert.strictEqual(C.cardQuestion(card, 'vi'), 'Stack và heap khác nhau thế nào?');
  assert.strictEqual(C.cardQuestion({ concept: 'A', question: 'Q?' }, 'vi'), 'Q?');
  assert.strictEqual(C.cardQuestion({ concept: 'JavaScript: closures' }, 'vi'), 'JavaScript: closures');
  assert.strictEqual(C.cardQuestion({ id: 'y', question: '  ' }), 'y');
  assert.strictEqual(C.cardQuestion(null), '');
});

t('dữ liệu thật: 199 thẻ C++ và JD cùng 208 thẻ CV đều có câu hỏi đầy đủ Anh + Việt, không còn chỉ là tiêu đề', () => {
  const cpp = CARDS_DATA.cards.filter(c => c.track === 'cpp' || c.track === 'cv');
  assert.strictEqual(cpp.filter(c => c.track === 'cpp').length, 199);
  assert.strictEqual(cpp.filter(c => c.track === 'cv').length, 208);
  const bad = cpp.filter(c => {
    const q = String(c.question || '').trim(), v = String(c.question_vi || '').trim();
    // Câu hỏi thật: kết thúc bằng ? hoặc ., đủ dài, có chữ thường (không phải nhãn kiểu "std::atomic"), bản Việt có dấu
    return !/[?.]$/.test(q) || !/[?.]$/.test(v) || q.split(/\s+/).length < 6 || v.split(/\s+/).length < 6
      || !/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(v) || q === v;
  }).map(c => c.id);
  assert.deepStrictEqual(bad, []);
  // Mỗi câu hỏi là riêng của thẻ đó
  assert.strictEqual(new Set(cpp.map(c => c.question)).size, cpp.length);
  assert.strictEqual(new Set(cpp.map(c => c.question_vi)).size, cpp.length);
});

t('Thẻ Endava (đợt 5/12/2026): Linux/Git/GDB hỏi lệnh, DSA hỏi thuật toán, mạng và viễn thông chỉ sơ sơ', () => {
  const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'cards', 'cards.json'), 'utf8')).cards;
  const of = px => cards.filter(c => c.id.startsWith(px));
  // Mỗi câu chỉ hỏi ngắn gọn (tối đa hai dấu ? cho cặp câu hỏi liên quan)
  ['jd-linux-', 'cpp-tools-', 'cpp-algo-', 'jd-sip-', 'jd-ims-', 'jd-dia-', 'jd-net-'].forEach(px => {
    assert.ok(of(px).length >= 3, 'nhóm ' + px + ' phải có thẻ');
    of(px).forEach(c => assert.ok((c.question.match(/\?/g) || []).length <= 2, 'câu hỏi dồn nhiều ý: ' + c.id));
  });
  // Thẻ lệnh có ví dụ lệnh; không còn công cụ vượt mức intern (GoogleTest / thread apply)
  of('jd-linux-').concat(of('cpp-tools-')).forEach(c => assert.ok(c.example, 'thiếu ví dụ lệnh: ' + c.id));
  assert.ok(!of('jd-linux-').concat(of('cpp-tools-')).some(c => /GoogleTest|tcpdump|thread apply/.test(JSON.stringify(c))));
  // Thẻ thuật toán: ý chính có độ phức tạp, có code C++ mẫu
  of('cpp-algo-').forEach(c => {
    assert.ok(c.key_points.some(k => /O\(|exponential/i.test(k)), 'thiếu độ phức tạp: ' + c.id);
    assert.ok(c.example, 'thiếu code mẫu: ' + c.id);
  });
  // Viễn thông mỗi nhóm tối đa 4 thẻ, mạng cơ bản tối đa 10 thẻ, mỗi thẻ tối đa 4 ý
  ['jd-sip-', 'jd-ims-', 'jd-dia-'].forEach(px => {
    assert.ok(of(px).length <= 4, px + ' quá nhiều thẻ');
    of(px).forEach(c => assert.ok(c.key_points.length <= 4, c.id));
  });
  assert.ok(of('jd-net-').length <= 10, 'jd-net- quá nhiều thẻ');
  of('jd-net-').forEach(c => assert.ok(c.key_points.length <= 4, c.id));
});

t('ivSanitizeReview: giữ chữa từng lỗi, câu mẫu tiếng còn lại và tiếng đã trả lời; bỏ mục hỏng', () => {
  const r = C.ivSanitizeReview({ score: 2, good: 'a', missing: 'b', model_answer: 'm', model_answer_alt: 'alt', lang: 'vi',
    mistakes: [{ said: 'x', kind: 'la', why_vi: 'vì', fix_vi: 'đúng' }, { said: 'y' }, null] });
  assert.strictEqual(r.model_answer_alt, 'alt');
  assert.strictEqual(r.lang, 'vi');
  assert.deepStrictEqual(r.mistakes, [{ said: 'x', kind: 'wrong', why_vi: 'vì', fix_vi: 'đúng', fix_en: '', example: '' }]);
  const old = C.ivSanitizeReview({ score: 4, good: 'a', missing: 'b', lang: 'fr' });
  assert.ok(!('mistakes' in old) && !('model_answer_alt' in old) && !('lang' in old));
});

t('mockAgenda: 10 câu đúng thứ tự phần, không trùng, mỗi khối không trùng chủ đề, câu yếu trước, đổi theo ngày', () => {
  const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'cards', 'cards.json'), 'utf8')).cards;
  const k = '2026-12-05';
  const ag = C.mockAgenda(cards, {}, k);
  assert.strictEqual(ag.length, 10);
  assert.deepStrictEqual(ag.map(x => x.part), ['open', 'open', 'cpp', 'cpp', 'cpp', 'dsa', 'cmd', 'jd', 'hr', 'close']);
  assert.strictEqual(ag[0].cardId, 'jd-hr-intro');
  assert.ok(['jd-hr-why-endava', 'jd-hr-why-cpp'].includes(ag[1].cardId));
  assert.strictEqual(ag[9].cardId, 'jd-hr-questions');
  assert.strictEqual(new Set(ag.map(x => x.cardId)).size, 10, 'không được trùng câu');
  const byId = new Map(cards.map(c => [c.id, c]));
  ag.forEach(x => assert.ok(byId.has(x.cardId) && byId.get(x.cardId).track === 'cpp', 'thẻ phải có thật, track cpp: ' + x.cardId));
  const cppTopics = ag.filter(x => x.part === 'cpp').map(x => C.cvTopicOfCard(x.cardId).id);
  assert.strictEqual(new Set(cppTopics).size, 3, 'ba câu C++ phải khác chủ đề: ' + cppTopics.join(','));
  // 3 câu C++ là lý thuyết (không lấy thẻ lệnh cpp-tools-, thẻ thuật toán cpp-algo-); rồi 1 câu thuật toán, 1 câu lệnh, 1 câu C hoặc mạng/viễn thông
  ag.filter(x => x.part === 'cpp').forEach(x => assert.ok(!/^cpp-(tools|algo)-/.test(x.cardId), x.cardId));
  assert.ok(ag[5].cardId.startsWith('cpp-algo-'));
  assert.ok(/^(jd-linux|cpp-tools)-/.test(ag[6].cardId));
  assert.ok(/^jd-(c|net|sip|ims|dia)-/.test(ag[7].cardId));
  assert.ok(/^jd-(hr|ps)-/.test(ag[8].cardId));
  // Câu C++ yếu (lần cuối < 4) được hỏi lại trước; câu đã ổn xếp sau câu chưa hỏi
  const weak = cards.find(c => c.id.startsWith('cpp-tmpl-')).id;
  const fine = ag[2].cardId;
  const concepts = { [weak]: { n: 1, last: 2, day: '2026-12-04' }, [fine]: { n: 2, last: 5, day: '2026-12-04' } };
  const ag2 = C.mockAgenda(cards, concepts, k);
  assert.strictEqual(ag2[2].cardId, weak);
  assert.ok(!ag2.some(x => x.cardId === fine), 'câu đã ổn không được chen trước câu chưa hỏi');
  // Ngày khác thì đổi câu (không lặp y hệt mỗi ngày)
  const days = ['2026-12-06', '2026-12-07', '2026-12-08'].map(d => C.mockAgenda(cards, {}, d).filter(x => x.part === 'cpp').map(x => x.cardId).join(','));
  assert.ok(new Set(days.concat(ag.filter(x => x.part === 'cpp').map(x => x.cardId).join(','))).size >= 3, 'câu C++ phải xoay theo ngày');
  assert.deepStrictEqual(C.mockAgenda([], {}, k), []);
});

t('mockCustomAgenda: tự chọn chủ đề (dự án CV, C++, JD), đủ số câu, chia đều, câu yếu trước, xếp theo khối', () => {
  const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'cards', 'cards.json'), 'utf8')).cards;
  const k = '2026-12-05';
  // Danh sách chọn được: 3 dự án trong CV + 24 chủ đề công nghệ cvt-* + mọi chủ đề track cpp
  const pick = C.mockPickTopics().map(tp => tp.id);
  assert.ok(['aipower', 'travel', 'copypro', 'react', 'js', 'auth', 'mongo', 'cpp-ptr', 'cpp-conc', 'jd-sip', 'jd-hr'].every(id => pick.includes(id)));
  // Chọn 1 dự án + 2 chủ đề C++ + 1 JD, 8 câu: chia vòng nên mỗi chủ đề có 2 câu
  const ag = C.mockCustomAgenda(cards, {}, { topics: ['cpp-mem', 'copypro', 'jd-sip', 'cpp-ptr', 'khong-co'], n: 8 }, k);
  assert.strictEqual(ag.length, 8);
  assert.strictEqual(new Set(ag.map(x => x.cardId)).size, 8, 'không trùng câu');
  const tpOf = x => C.cvTopicOfCard(x.cardId).id;
  ['copypro', 'cpp-mem', 'cpp-ptr', 'jd-sip'].forEach(id => assert.strictEqual(ag.filter(x => tpOf(x) === id).length, 2, id));
  // Theo khối: dự án → C++ → JD, phần gắn đúng
  assert.deepStrictEqual(ag.map(x => x.part), ['cv', 'cv', 'cpp', 'cpp', 'cpp', 'cpp', 'jd', 'jd']);
  assert.deepStrictEqual([...new Set(ag.map(tpOf))], ['copypro', 'cpp-ptr', 'cpp-mem', 'jd-sip']);
  // Số câu lẻ: chủ đề được thêm câu xoay theo ngày, vẫn đủ số
  assert.strictEqual(C.mockCustomAgenda(cards, {}, { topics: ['cpp-mem', 'cpp-ptr', 'jd-sip'], n: 5 }, k).length, 5);
  // Câu yếu (lần cuối < 4) của chủ đề được hỏi trước, câu đã ổn xếp sau câu chưa hỏi
  const mem = cards.filter(c => c.id.startsWith('cpp-mem-')).map(c => c.id);
  const one = C.mockCustomAgenda(cards, {}, { topics: ['cpp-mem'], n: 1 }, k)[0].cardId;
  const weak = mem.find(id => id !== one);
  const concepts = { [weak]: { n: 1, last: 2, day: '2026-12-04' }, [one]: { n: 2, last: 5, day: '2026-12-04' } };
  const ag2 = C.mockCustomAgenda(cards, concepts, { topics: ['cpp-mem'], n: 3 }, k).map(x => x.cardId);
  assert.strictEqual(ag2[0], weak);
  assert.ok(!ag2.includes(one));
  // Hỏi nhiều hơn số thẻ có: lấy hết; câu kết "Bạn có câu hỏi gì" không bị lấy; câu hành vi xếp cuối
  const hr = C.mockCustomAgenda(cards, {}, { topics: ['jd-hr', 'cpp-tmpl'], n: 30 }, k);
  assert.ok(!hr.some(x => x.cardId === 'jd-hr-questions'));
  assert.strictEqual(hr.length, cards.filter(c => c.track === 'cpp' && (c.id.startsWith('jd-hr-') || c.id.startsWith('cpp-tmpl-'))).length - 1);
  assert.strictEqual(hr[0].part, 'cpp');
  assert.strictEqual(hr[hr.length - 1].part, 'hr');
  // Không chọn gì hoặc chủ đề lạ: rỗng; chọn chủ đề công nghệ CV ('react') ra câu cvt-react-* thuộc phần 'cv'
  assert.deepStrictEqual(C.mockCustomAgenda(cards, {}, { topics: [] }, k), []);
  assert.deepStrictEqual(C.mockCustomAgenda(cards, {}, { topics: ['khong-co'] }, k), []);
  const reactAg = C.mockCustomAgenda(cards, {}, { topics: ['react'], n: 4 }, k);
  assert.strictEqual(reactAg.length, 4);
  assert.ok(reactAg.every(x => x.part === 'cv' && x.cardId.startsWith('cvt-react-')));
  const days = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'].map(d => C.mockCustomAgenda(cards, {}, { topics: ['cpp-stl'], n: 3 }, d).map(x => x.cardId).join(','));
  assert.ok(new Set(days).size >= 2, 'câu phải xoay theo ngày');
  assert.strictEqual(C.mockPartOfCard('cv-cp-x'), 'cv');
  assert.strictEqual(C.mockPartOfCard('jd-hr-intro'), 'hr');
  assert.strictEqual(C.mockPartOfCard('jd-ps-crash'), 'hr');
  // Thẻ lệnh và thẻ thuật toán có phần riêng (5/12/2026)
  assert.strictEqual(C.mockPartOfCard('jd-linux-git-undo'), 'cmd');
  assert.strictEqual(C.mockPartOfCard('cpp-tools-gdb'), 'cmd');
  assert.strictEqual(C.mockPartOfCard('cpp-algo-two-sum'), 'dsa');
  assert.strictEqual(C.mockPartOfCard('cpp-ptr-vs-ref'), 'cpp');
  assert.strictEqual(C.mockPartOfCard('jd-sip-what'), 'jd');
  const mix = C.mockCustomAgenda(cards, {}, { topics: ['jd-sip', 'jd-linux', 'cpp-algo', 'cpp-ptr'], n: 4 }, k);
  assert.deepStrictEqual(mix.map(x => x.part), ['cpp', 'dsa', 'cmd', 'jd']);
});

t('mockStats: điểm trung bình chung, theo phần, câu yếu; câu chưa trả lời không tính', () => {
  const st = C.mockStats([
    { cardId: 'a', part: 'open', answered: true, score: 4 },
    { cardId: 'b', part: 'cpp', answered: true, score: 2 },
    { cardId: 'c', part: 'cpp', answered: true, score: 5 },
    { cardId: 'd', part: 'jd', answered: true, score: 1 },
    { cardId: 'e', part: 'hr', answered: false },
    { cardId: 'f', part: 'close', answered: true },
    null, { part: 'cpp', score: 5 },
  ]);
  assert.deepStrictEqual([st.n, st.answered, st.scored, st.avg], [6, 5, 4, 3]);
  assert.deepStrictEqual(st.byPart, { open: 4, cv: null, cpp: 3.5, dsa: null, cmd: null, jd: 1, hr: null, close: null });
  assert.deepStrictEqual(st.weak, ['b', 'd']);
  assert.strictEqual(C.mockStats(undefined).avg, null);
});

console.log(pass + ' test phỏng vấn theo CV đạt');
