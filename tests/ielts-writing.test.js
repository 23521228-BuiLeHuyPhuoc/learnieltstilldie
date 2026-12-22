// node tests/ielts-writing.test.js — Đợt 2: viết câu với cụm mới, sổ lỗi, chấm Writing theo tầng, hộp ôn câu viết lại
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const { TASKS } = require('../server/prompts.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const ROOT = path.join(__dirname, '..');

const SENT = 'Nowadays, a significant proportion of student in Vietnam choose study abroad for better education.';
const sentResult = () => ({
  sentences: [
    {
      must_fix: [
        { quote: 'student', fix: 'students', cat: 'plural', why_vi: 'sau a proportion of là số nhiều' },
        { quote: 'choose study', fix: 'choose to study', cat: 'verb_form', why_vi: 'choose + to V' },
      ],
      broken: false,
      corrected: 'Nowadays, a significant proportion of students in Vietnam choose to study abroad for better education.',
      phrase_ok: true,
      upgrade: { sentence: 'A significant proportion of Vietnamese students now choose to study abroad.', changes: [{ from: 'students in Vietnam', to: 'Vietnamese students', why_vi: 'gọn hơn' }] },
      minor: [{ quote: 'Nowadays', fix: '', why_vi: 'không sai' }],
    },
    { must_fix: [], broken: false, corrected: 'Education is important.', phrase_ok: false, upgrade: { sentence: 'Education is important.', changes: [] }, minor: [] },
  ],
  summary_vi: 'Nhớ số nhiều sau a proportion of.',
});

t('ieltsErrCat: đổi nhãn tự do của bài chấm cũ về nhóm sổ lỗi', () => {
  assert.strictEqual(C.ieltsErrCat('Articles'), 'article');
  assert.strictEqual(C.ieltsErrCat('subject-verb agreement'), 'agreement');   // 22/12: tách khỏi Chia động từ, có bài học riêng
  assert.strictEqual(C.ieltsErrCat('singular/plural agreement'), 'agreement');
  assert.strictEqual(C.ieltsErrCat('verb tense'), 'verb_form');
  assert.strictEqual(C.ieltsErrCat('apostrophe'), 'punctuation');
  assert.strictEqual(C.ieltsErrCat('spelling'), 'spelling');
  assert.strictEqual(C.ieltsErrCat('adverb vs adjective'), 'word_form');   // "adverb" chứa "verb" nhưng là dạng từ
  assert.strictEqual(C.ieltsErrCat('comma splice'), 'comma_splice');
  assert.strictEqual(C.ieltsErrCat('run-on sentence'), 'comma_splice');
  assert.strictEqual(C.ieltsErrCat('countable nouns'), 'plural');
  assert.strictEqual(C.ieltsErrCat('vocabulary'), 'word_choice');
  assert.strictEqual(C.ieltsErrCat('preposition'), 'preposition');
  assert.strictEqual(C.ieltsErrCat('plural'), 'plural');
  assert.strictEqual(C.ieltsErrCat(''), 'other');
  assert.strictEqual(C.ieltsErrCat('cohesion'), 'other');
});

t('normalizeIelts giữ lượt viết câu, hộp ôn câu và lần luyện sổ lỗi; bỏ lượt hỏng', () => {
  const ie = C.normalizeIelts({ sentences: [{ id: 'a', phrase: { text: 'x' }, texts: ['y'] }, { id: 'b' }, null], sentReview: { 'c:a:0': { box: 1 } }, errPractice: { article: { day: '2027-01-04' } } });
  assert.strictEqual(ie.sentences.length, 1);
  assert.deepStrictEqual(Object.keys(ie.sentReview), ['c:a:0']);
  assert.ok(ie.errPractice.article);
  const empty = C.normalizeIelts(null);
  assert.deepStrictEqual([empty.sentences, empty.sentReview, empty.errPractice], [[], {}, {}]);
});

t('ieltsNormSent và ieltsSentCheckFix: giữ dấu câu (lỗi dấu phẩy), bỏ chấm cuối; nhận cách sửa từng lỗi', () => {
  assert.notStrictEqual(C.ieltsNormSent('Fast food is convenient, it is not healthy.'), C.ieltsNormSent('Fast food is convenient. It is not healthy.'));
  assert.strictEqual(C.ieltsNormSent('It’s  “fine”.'), C.ieltsNormSent("it's fine"));
  const mf = sentResult().sentences[0].must_fix;
  const corrected = sentResult().sentences[0].corrected;
  assert.deepStrictEqual(C.ieltsSentCheckFix(corrected, mf, corrected), { exact: true, fixed: [true, true], allFixed: true });
  const half = C.ieltsSentCheckFix('Nowadays, a significant proportion of students in Vietnam choose study abroad.', mf, corrected);
  assert.deepStrictEqual(half.fixed, [true, false]);
  assert.strictEqual(half.allFixed, false);
  // sửa theo cách khác câu đúng của AI vẫn được tính cho từng lỗi
  const other = C.ieltsSentCheckFix('Today a significant proportion of students choose to study overseas', mf, corrected);
  assert.strictEqual(other.exact, false);
  assert.strictEqual(other.allFixed, true);
  // sửa bằng cách bỏ chữ: chỉ cần hết đoạn sai
  assert.ok(C.ieltsSentCheckFix('He discussed the problem.', [{ quote: 'discussed about', fix: '' }], '').allFixed);
  assert.ok(!C.ieltsSentCheckFix('He discussed about the problem.', [{ quote: 'discussed about', fix: '' }], '').allFixed);
  assert.ok(C.ieltsHasPhrase('Many students go', 'students'));
  assert.ok(!C.ieltsHasPhrase('Many students go', 'student'));
});

t('ieltsSentenceOf và ieltsApplyFix: tìm câu chứa lỗi trong bài, thay đúng chỗ', () => {
  const essay = 'Technology is everywhere. Many student use phones in class! This is bad.';
  assert.strictEqual(C.ieltsSentenceOf(essay, 'student use'), 'Many student use phones in class!');
  assert.strictEqual(C.ieltsSentenceOf(essay, 'not here'), 'not here');
  assert.strictEqual(C.ieltsApplyFix('Many student use phones.', 'student use', 'students use'), 'Many students use phones.');
  assert.strictEqual(C.ieltsApplyFix('He discussed about it.', 'about ', ''), 'He discussed it.');
  assert.strictEqual(C.ieltsApplyFix('abc', 'zzz', 'fixed'), 'fixed');
});

t('Chủ đề Writing của tuần xoay vòng 20 chủ đề từ 04/01/2027; cụm lấy từ hộp (không lấy từ IT) và collocation chủ đề', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/wordlists/ielts-topics.json'), 'utf8'));
  assert.strictEqual(C.ieltsWeekTopic(data.topics, '2027-01-04').id, data.topics[0].id);
  assert.strictEqual(C.ieltsWeekTopic(data.topics, '2027-01-10').id, data.topics[0].id);
  assert.strictEqual(C.ieltsWeekTopic(data.topics, '2027-01-11').id, data.topics[1].id);
  assert.strictEqual(C.ieltsWeekTopic(data.topics, '2026-12-28').id, data.topics[data.topics.length - 1].id);
  assert.strictEqual(C.ieltsWeekTopic([], '2027-01-04'), null);
  const vocab = [
    { id: 'm', word: 'mitigate', status: 'learning', src: 'NAWL 1.2', meaning: 'giảm nhẹ', examples: [{ en: 'We must mitigate risks.' }] },
    { id: 'api', word: 'API', status: 'learning', src: 'Trạm học (phỏng vấn IT)' },
    { id: 'n', word: 'novel', status: 'new', src: 'NGSL 1.2' },
  ];
  const cands = C.ieltsSentCandidates(data, vocab, 'education');
  assert.deepStrictEqual(cands[0], { text: 'mitigate', meaning_vi: 'giảm nhẹ', example: 'We must mitigate risks.', src: 'vocab', vocabId: 'm' });
  assert.ok(!cands.some(c => c.text === 'API' || c.text === 'novel'));
  assert.ok(cands.filter(c => c.src === 'topic').length >= 20);
  const broaden = cands.find(c => c.text === 'broaden the curriculum');
  assert.ok(broaden && broaden.example.includes('broaden the curriculum'));
});

t('ieltsSentPick: bỏ cụm đã viết trong 30 ngày, xen kẽ nguồn theo ngày, "Đổi cụm khác" đi tiếp', () => {
  const cands = [
    { text: 'mitigate', src: 'vocab' }, { text: 'curb', src: 'vocab' },
    { text: 'broaden the curriculum', src: 'topic' }, { text: 'tuition fees', src: 'topic' },
  ];
  const days = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
  const srcs = new Set(days.map(d => C.ieltsSentPick(cands, {}, d).src));
  assert.strictEqual(srcs.size, 2, 'các ngày khác nhau phải có cả hai nguồn');
  const a = C.ieltsSentPick(cands, {}, '2027-01-04', 0), b = C.ieltsSentPick(cands, {}, '2027-01-04', 1);
  assert.notStrictEqual(a.text, b.text);
  let ie = C.ieltsSentAdd({}, { id: 's1', t: Date.parse('2027-01-04T09:00:00'), day: '2027-01-04', phrase: { text: a.text }, texts: ['x'] });
  assert.notStrictEqual(C.ieltsSentPick(cands, ie, '2027-01-04', 0).text, a.text);
  assert.strictEqual(C.ieltsSentPick([], ie, '2027-01-04'), null);
  // viết hết thì quay lại toàn bộ danh sách
  cands.forEach((c, i) => { ie = C.ieltsSentAdd(ie, { id: 'x' + i, day: '2027-01-05', phrase: { text: c.text }, texts: ['x'] }); });
  assert.ok(C.ieltsSentPick(cands, ie, '2027-01-06'));
});

t('Lượt viết câu: lưu kết quả, câu có lỗi phải sửa vào hộp ôn (hộp 1), chấm lại không ghi đè hộp; bản vá server', () => {
  let ie = C.ieltsSentAdd({}, { id: 's1', t: 1, day: '2027-01-04', phrase: { text: 'a significant proportion of' }, texts: [SENT, 'Education is important.'] });
  const st = { ielts: ie };
  const p = C.applyStatePatch(st, { kind: 'ielts_sent_result', setId: 's1', result: sentResult(), today: '2027-01-04' });
  assert.ok(p.applied);
  ie = p.state.ielts;
  assert.ok(C.ieltsSentFind(ie, 's1').result);
  assert.deepStrictEqual(Object.keys(ie.sentReview), ['c:s1:0']);   // câu 2 đúng nên không vào hộp
  assert.strictEqual(ie.sentReview['c:s1:0'].box, 1);
  assert.strictEqual(ie.sentReview['c:s1:0'].due, '2027-01-05');
  const again = C.ieltsSentSetResult(ie, 's1', sentResult(), '2027-01-06');
  assert.deepStrictEqual(again.sentReview, ie.sentReview);
  assert.ok(!C.applyStatePatch(st, { kind: 'ielts_sent_result', setId: 'khong-co', result: sentResult() }).applied);
  assert.ok(!C.applyStatePatch(st, { kind: 'ielts_sent_result', setId: 's1', result: {} }).applied);
  ie = C.ieltsSentUpdate(ie, 's1', { revealed: true, fixes: ['abc', ''] });
  assert.strictEqual(C.ieltsSentFind(ie, 's1').revealed, true);
});

t('Hộp ôn câu viết lại: tới hạn thì hiện, ôn xong lên hộp, ôn hôm nay rồi thì ẩn; tính vào bước Ôn tập', () => {
  let ie = C.ieltsSentAdd({}, { id: 's1', t: 1, day: '2027-01-04', phrase: { text: 'a significant proportion of' }, texts: [SENT, 'Education is important.'] });
  ie = C.ieltsSentSetResult(ie, 's1', sentResult(), '2027-01-04');
  assert.strictEqual(C.ieltsSentReviewList(ie, '2027-01-04').length, 0);   // vừa vào hộp hôm nay
  const due = C.ieltsSentReviewList(ie, '2027-01-05');
  assert.strictEqual(due.length, 1);
  assert.strictEqual(due[0].href, '#/ielts/viet-cau/on/' + encodeURIComponent('c:s1:0'));
  assert.ok(due[0].sub.includes('Số nhiều') && due[0].sub.includes('Chia động từ'));
  assert.strictEqual(due[0].corrected, sentResult().sentences[0].corrected);
  const ctx = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan(), ielts: ie }, settings: {} };
  assert.strictEqual(C.planReviewCounts(ctx, '2027-01-05').ielts, 1);
  ie = C.ieltsSentReviewRecord(ie, 'c:s1:0', 5, '2027-01-05');
  assert.strictEqual(ie.sentReview['c:s1:0'].box, 2);
  assert.strictEqual(C.ieltsSentReviewList(ie, '2027-01-05').length, 0);
  assert.deepStrictEqual(C.ieltsSentReviewBoxes(ie), [0, 0, 1, 0, 0, 0]);
});

t('Chấm Writing theo tầng: Phải sửa tối đa 5, xếp theo mức nặng rồi số lần lặp; bài cũ lấy từ issues', () => {
  const answer = 'Many student use phones. The goverment should act. People who lives here are happy. Cars is useful, they save time. In conclusion it good.';
  const r = {
    must_fix: [
      { sentence: 'The goverment should act.', quote: 'goverment', fix: 'government', cat: 'spelling', severity: 1, why_vi: '' },
      { sentence: 'Many student use phones.', quote: 'student', fix: 'students', cat: 'plural', severity: 2 },
      { sentence: 'People who lives here are happy.', quote: 'who lives', fix: 'who live', cat: 'verb_form', severity: 2 },
      { sentence: 'In conclusion it good.', quote: 'it good', fix: 'it is good', cat: 'verb_form', severity: 3 },
      { sentence: 'Cars is useful, they save time.', quote: 'useful, they', fix: 'useful because they', cat: 'comma_splice', severity: 2 },
      { sentence: 'x', quote: 'Cars is', fix: 'Cars are', cat: 'verb_form', severity: 2 },
    ],
  };
  const log = [{ cat: 'comma_splice', recent: 3, n: 4 }, { cat: 'plural', recent: 1, n: 1 }];
  const mf = C.ieltsMustFix(r, answer, log);
  assert.strictEqual(mf.length, 5);
  assert.deepStrictEqual(mf.map(m => m.quote), ['it good', 'useful, they', 'student', 'who lives', 'Cars is']);
  assert.strictEqual(mf[4].sentence, 'Cars is useful, they save time.');   // câu AI ghi sai thì tìm lại trong bài
  const old = { issues: [
    { quote: 'goverment', fix: 'government', type: 'spelling' },
    { quote: 'Cars is', fix: 'Cars are', type: 'grammar', grammar_topic: 'subject-verb agreement' },
    { quote: 'Overall', fix: 'Overall,', type: 'cohesion' },
  ] };
  const mfOld = C.ieltsMustFix(old, answer, []);
  assert.deepStrictEqual(mfOld.map(m => [m.quote, m.cat, m.sentence]), [['Cars is', 'agreement', 'Cars is useful, they save time.'], ['goverment', 'spelling', 'The goverment should act.']]);
  assert.deepStrictEqual(C.ieltsMustFix(null, '', []), []);
});

t('Viết lại câu Phải sửa của bài Writing: lưu lượt viết lại, câu vào hộp ôn (đúng hộp 2, sai hộp 1)', () => {
  let ie = C.ieltsWSAdd({}, 'writing', { id: 'w1', t: 1, task: 2, type: 'opinion', answer: 'Many student use phones.' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'w1', { band: 6 }, '2027-01-04');
  const items = [
    { sentence: 'Many student use phones.', quote: 'student', fix: 'students', cat: 'plural', rewrite: 'Many students use phones.', ok: true, note_vi: '' },
    { sentence: 'It good.', quote: 'It good', fix: 'It is good', cat: 'verb_form', rewrite: 'It good.', ok: false, note_vi: 'thiếu is', better: 'It is good.' },
  ];
  ie = C.ieltsWRewriteSave(ie, 'w1', { items }, '2027-01-04');
  assert.strictEqual(C.ieltsWSFind(ie, 'writing', 'w1').rewrite.items.length, 2);
  assert.strictEqual(ie.sentReview['e:w1:0'].box, 2);
  assert.strictEqual(ie.sentReview['e:w1:1'].box, 1);
  const rv = C.ieltsSentReviewList(ie, '2027-01-05');
  assert.deepStrictEqual(rv.map(x => x.id), ['e:w1:1']);   // câu đúng ở hộp 2 chưa tới hạn
  assert.strictEqual(rv[0].corrected, 'It is good.');
  assert.ok(rv[0].sub.includes('từ bài Writing'));
  assert.strictEqual(C.ieltsWRewriteSave(ie, 'khong-co', { items }, '2027-01-04').writing.length, 1);
});

t('Sổ lỗi: gom từ Writing, Speaking, viết câu; mỗi nhóm một lần mỗi bài; trạng thái theo 5 bài gần nhất', () => {
  let ie = C.normalizeIelts({});
  // 1 bài Writing cũ có 2 lỗi mạo từ + 1 lỗi bố cục (không tính)
  ie = C.ieltsWSAdd(ie, 'writing', { id: 'w1', t: 10, task: 2, type: 'opinion' });
  ie = C.ieltsWSSetResult(ie, 'writing', 'w1', { band: 6, issues: [
    { quote: 'the society', fix: 'society', type: 'grammar', grammar_topic: 'articles' },
    { quote: 'a advice', fix: 'advice', type: 'grammar', grammar_topic: 'articles' },
    { quote: 'Firstly', fix: 'First', type: 'cohesion' },
  ] }, '2027-01-04');
  ie = C.ieltsWSAdd(ie, 'speaking', { id: 's1', t: 20, part: 1 });
  ie = C.ieltsWSSetResult(ie, 'speaking', 's1', { band: 6, issues: [{ quote: 'I go yesterday', fix: 'I went yesterday', type: 'grammar', grammar_topic: 'past tense' }] }, '2027-01-04');
  ie = C.ieltsSentAdd(ie, { id: 'c1', t: 30, day: '2027-01-04', phrase: { text: 'a significant proportion of' }, texts: [SENT, 'Education is important.'] });
  ie = C.ieltsSentSetResult(ie, 'c1', sentResult(), '2027-01-04');
  let log = C.ieltsErrorLog(ie);
  const by = Object.fromEntries(log.map(e => [e.cat, e]));
  assert.strictEqual(by.article.n, 1);   // 2 lỗi mạo từ trong 1 bài chỉ tính 1
  assert.strictEqual(by.verb_form.n, 2);   // Speaking + viết câu
  assert.strictEqual(by.verb_form.status, 'lap');
  assert.strictEqual(by.article.status, 'theo-doi');
  assert.ok(!by.other);   // lỗi bố cục không vào sổ lỗi
  assert.strictEqual(log[0].cat, 'verb_form');
  assert.strictEqual(by.verb_form.examples[0].src, 'sentence');   // ví dụ mới nhất lên đầu
  assert.deepStrictEqual(C.ieltsErrRecurring(ie).slice(0, 1), ['verb_form']);
  // thêm 5 lượt viết câu không lỗi → mạo từ và chia động từ hết lặp
  for (let i = 0; i < 5; i++) {
    ie = C.ieltsSentAdd(ie, { id: 'ok' + i, t: 100 + i, day: '2027-01-05', phrase: { text: 'p' + i }, texts: ['Fine sentence here today.'] });
    ie = C.ieltsSentSetResult(ie, 'ok' + i, { sentences: [{ must_fix: [], corrected: 'Fine sentence here today.', phrase_ok: true, upgrade: { sentence: '', changes: [] }, minor: [] }], summary_vi: '' }, '2027-01-05');
  }
  log = C.ieltsErrorLog(ie);
  assert.ok(log.every(e => e.status === 'het-lap'));
  assert.deepStrictEqual(C.ieltsErrRecurring(ie), []);
  ie = C.ieltsErrPracticeRecord(ie, 'article', 4, 5, '2027-01-05');
  ie = C.ieltsErrPracticeRecord(ie, 'article', 3, 5, '2027-01-06');
  assert.deepStrictEqual(ie.errPractice.article, { day: '2027-01-06', last: 60, best: 80, n: 2 });
});

t('Kế hoạch ngày: bước viết câu 6 câu từ 01/01/2027 (khổ luyện 20/12), không có trong hai tuần khởi động', () => {
  const ctx = { vocab: [], state: { attempts: [], thesis: [], grammar: {}, studyPlan: C.blankStudyPlan(), ielts: {} }, settings: { ieltsDate: '2027-12-31' } };
  const jan = C.dailyPlan('2027-01-04', ctx);
  const st = jan.find(s => s.id === 'ielts_sent');
  assert.ok(st, 'thiếu bước viết câu');
  assert.deepStrictEqual([st.kind, st.group, st.target, st.unit, st.minutes, st.href], ['ielts_sent', 'ielts', 6, 'câu', 20, '#/ielts/viet-cau']);
  assert.strictEqual(C.planStepSpace(st), 'ielts');
  assert.ok(!C.dailyPlan('2026-12-20', ctx).some(s => s.id === 'ielts_sent'));
  // tính tiến độ theo số câu
  let day = { quests: jan.map(q => Object.assign({}, q)), planV: 6 };
  day = C.applyEvent(day, 'ielts_sent', 3).day;
  assert.ok(!day.quests.find(q => q.id === 'ielts_sent').done, 'một lượt 3 câu mới được nửa');
  day = C.applyEvent(day, 'ielts_sent', 3).day;
  assert.strictEqual(day.quests.find(q => q.id === 'ielts_sent').done, true);
});

t('Prompt chấm câu: bỏ lỗi AI bịa (không có trong câu), tối đa 2 lỗi mỗi câu (câu hỏng nghĩa thì tới 6), lọc phần nâng band', () => {
  const T = TASKS.grade_ielts_sentences;
  assert.strictEqual(T.tier, 'strong');
  const p = T.prompt({ phrase: { text: 'a significant proportion of', meaning_vi: 'một phần đáng kể' }, topic: 'Education', sentences: [SENT], recurring: ['plural'] });
  assert.ok(p.includes('a significant proportion of') && p.includes('"comma_splice"') && p.includes('["plural"]'));
  assert.ok(!p.includes('${'));
  const out = T.validate({ sentences: [{
    i: 0,
    must_fix: [
      { quote: 'Student', fix: 'students', cat: 'plurals', why_vi: 'a' },
      { quote: 'not in the sentence', fix: 'x', cat: 'other' },
      { quote: 'choose study', fix: 'choose to study', cat: 'verb pattern' },
      { quote: 'for better', fix: 'for a better', cat: 'article' },
    ],
    corrected: 'C', phrase_ok: true,
    upgrade: { sentence: 'Vietnamese students now choose to study abroad.', changes: [{ from: 'a', to: 'Vietnamese students' }, { from: 'b', to: 'missing words' }, { from: 'c', to: 'now' }] },
    minor: [{ quote: 'Nowadays', fix: '' }, {}, { quote: 'a' }, { quote: 'b' }, { quote: 'c' }, { quote: 'd' }],
  }], summary_vi: 'ok' }, { sentences: [SENT] });
  const s = out.sentences[0];
  assert.deepStrictEqual(s.must_fix.map(m => [m.quote, m.cat]), [['Student', 'plural'], ['choose study', 'verb_form']]);
  assert.deepStrictEqual(s.upgrade.changes.map(c => c.to), ['Vietnamese students', 'now']);
  assert.strictEqual(s.minor.length, 4);
  const broken = T.validate({ sentences: [{ i: 0, broken: true, must_fix: [
    { quote: 'student', fix: 'students' }, { quote: 'choose study', fix: 'choose to study' }, { quote: 'for better', fix: 'for a better' },
  ] }] }, { sentences: [SENT] });
  assert.strictEqual(broken.sentences[0].must_fix.length, 3);
  assert.strictEqual(broken.sentences[0].corrected, 'Nowadays, a significant proportion of students in Vietnam choose to study abroad for a better education.');   // thiếu corrected thì tự áp các lỗi
  assert.strictEqual(broken.sentences[0].upgrade.sentence, broken.sentences[0].corrected);
  assert.throws(() => T.validate({ sentences: [] }, { sentences: [SENT] }));
});

t('Prompt chấm câu viết lại và phần Phải sửa trong chấm bài Writing', () => {
  const R = TASKS.grade_ielts_rewrite;
  assert.strictEqual(R.tier, 'fast');
  const items = [{ sentence: 'Many student go.', quote: 'student', cat: 'plural', rewrite: 'Many students go.' }, { sentence: 'It good.', quote: 'It good', cat: 'verb_form', rewrite: 'It good.' }];
  assert.ok(R.prompt({ items }).includes('Many students go.'));
  const v = R.validate({ items: [{ i: 0, ok: true, note_vi: 'Đúng', better: 'x' }, { i: 1, ok: false, note_vi: 'Thiếu is', better: 'It is good.' }] }, { items });
  assert.deepStrictEqual(v.items, [{ ok: true, note_vi: 'Đúng', better: '' }, { ok: false, note_vi: 'Thiếu is', better: 'It is good.' }]);
  assert.throws(() => R.validate({ items: [{ ok: true }] }, { items }));
  assert.throws(() => R.validate({ items: [{ ok: 'yes' }, { ok: true }] }, { items }));
  const W = TASKS.grade_ielts_writing;
  const wp = W.prompt({ task: 2, type: 'opinion', prompt: 'Discuss.', answer: 'Many student go.', recurring: [] });
  assert.ok(wp.includes('"must_fix"') && wp.includes('"next_band"') && wp.includes('"comma_splice"') && wp.includes('"agreement"'));
  const bands = { ta: 6, cc: 6, lr: 6, gra: 6 };
  const wr = W.validate({ bands, summary_vi: 'ok', must_fix: [
    { sentence: 'Many student go.', quote: 'student', fix: 'students', cat: 'Plural', severity: 3 },
    { quote: 'x', fix: 'y', severity: 9 }, { quote: 'a', fix: 'b' }, { quote: 'c', fix: 'd' }, { quote: 'e', fix: 'f' }, { quote: 'g', fix: 'h' },
  ], next_band: { ta: 'Thêm ví dụ ở đoạn 2', cc: 7 } }, { answer: 'Many student go.' });
  assert.strictEqual(wr.must_fix.length, 5);
  assert.deepStrictEqual([wr.must_fix[0].cat, wr.must_fix[0].severity, wr.must_fix[1].severity, wr.must_fix[1].sentence], ['plural', 3, 2, '']);
  assert.deepStrictEqual(wr.next_band, { ta: 'Thêm ví dụ ở đoạn 2', cc: '', lr: '', gra: '' });
  // bài chấm thiếu hai trường mới vẫn hợp lệ
  const plain = W.validate({ bands, summary_vi: 'ok' }, { answer: 'x' });
  assert.deepStrictEqual(plain.must_fix, []);
});

t('Bài học sổ lỗi: đủ 10 nhóm, mỗi nhóm 5 câu luyện, cách sửa khác câu sai', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ielts/error-lessons.json'), 'utf8'));
  assert.deepStrictEqual(doc.lessons.map(l => l.id).sort(), C.IELTS_ERR_LESSONS.slice().sort());
  assert.deepStrictEqual(['agreement', 'collocation', 'spelling', 'punctuation'].filter(x => !C.IELTS_ERR_LESSONS.includes(x)), []);
  doc.lessons.forEach(l => {
    assert.ok(C.IELTS_ERR_CATS[l.id], l.id);
    assert.strictEqual(l.practice.length, 5, l.id);
    l.practice.forEach(p => assert.ok(p.right.every(r => C.ieltsNormSent(r) !== C.ieltsNormSent(p.wrong)), l.id + ': ' + p.wrong));
  });
});

console.log(pass + ' test Writing Đợt 2 đạt');
