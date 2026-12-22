// node tests/ielts-sach-de-mau.test.js — 21/12: khối "Học trong sách" và "Làm đề mẫu chính thức" của trang bài học.
// Tên file giả theo đúng kiểu tên file tải về từ Cambridge English, IDP, ielts.org; không chép nội dung đề.
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('tên sách gọn, tên bài có tên sách đứng đầu, ngoặc cắt dở thì bỏ', () => {
  assert.strictEqual(C.ieltsBookShort('The Official Cambridge Guide to IELTS'), 'Official Guide');
  assert.strictEqual(C.ieltsBookShort('Mindset for IELTS Level 3 (2018)'), 'Mindset 3');
  assert.strictEqual(C.ieltsBookShort('Collins Reading for IELTS'), 'Collins Reading');
  assert.strictEqual(C.ieltsBookShort('Advanced Grammar in Use (4th edition)'), 'Advanced Grammar in Use');
  assert.deepStrictEqual(C.ieltsGuideName({ book: 'Collins Reading for IELTS', title: 'Unit 11: Cultural differences' }),
    { name: 'Collins Reading · Unit 11: Cultural differences', detail: '', book: 'Collins Reading' });
  assert.strictEqual(C.ieltsGuideName({ book: 'The Official Cambridge Guide to IELTS', title: 'Official Guide · Reading Unit 5: Discursive passages' }).name,
    'Official Guide · Reading Unit 5: Discursive passages', 'tên đã có tên sách thì không lặp');
  const cut = C.ieltsGuideName({ book: "Complete IELTS Bands 6.5-7.5 (Student's Book)", title: 'Complete IELTS Unit 5: Stepping back in time (Reading Section 2: matching information, matching fea' });
  assert.deepStrictEqual([cut.name, cut.detail], ['Complete IELTS Unit 5: Stepping back in time', '']);
  const full = C.ieltsGuideName({ book: 'Mindset for IELTS Level 3 (2018)', title: 'Mindset 3 Unit 4 Reading: Finance and business (matching features, global multiple choice)' });
  assert.deepStrictEqual([full.name, full.detail], ['Mindset 3 Unit 4 Reading: Finance and business', 'matching features, global multiple choice']);
});

t('bài nên học: unit tới hạn ôn, rồi unit chưa làm, rồi bài sách không theo dõi được, unit đã làm xếp cuối', () => {
  const list = [
    { title: 'OG', book: 'B1' },
    { title: 'U3', unitId: 'collinsR:3' },
    { title: 'U4', unitId: 'collinsR:4' },
    { title: 'U5', unitId: 'collinsR:5' },
  ];
  const units = { 'collinsR:3': { box: 2, due: '2026-12-25', day: '2026-12-20' }, 'collinsR:5': { box: 1, due: '2026-12-21', day: '2026-12-20' } };
  const r = C.ieltsGuidePick(list, units, '2026-12-21');
  assert.deepStrictEqual(r.map(x => x.title), ['U5', 'U4', 'OG', 'U3']);
  assert.deepStrictEqual(r.map(x => x.pickWhy), ['den-han', 'chua-lam', '', 'da-lam']);
  assert.deepStrictEqual(C.ieltsGuidePick(list, {}, '2026-12-21').map(x => x.title), ['U3', 'U4', 'U5', 'OG'], 'chưa làm gì thì giữ thứ tự, unit trước');
  assert.deepStrictEqual(C.ieltsGuidePick(null, {}, '2026-12-21'), []);
});

t('tên dạng câu của file bài mẫu: bỏ tiền tố, hậu tố loại file, sửa lỗi chính tả trong tên file, nối chữ bị cắt', () => {
  const tp = (title, rel) => C.ieltsOfficialTopic({ title, rel: rel || 'x/' + title + '.pdf' });
  assert.strictEqual(tp('Academic Reading sample task - Matching features 2', 'a/115015_Academic_Reading_sample_task_-_Matching_features__2_.pdf'), 'matching features');
  assert.strictEqual(tp('matching-features-question'), 'matching features');
  assert.strictEqual(tp('matching-features-answer-key'), 'matching features');
  assert.strictEqual(tp('identifying-information-true-flase-not-given-question'), 'identifying information true false not given');
  assert.strictEqual(tp('Audio - Free practice test - Listening - Mutliple choice', 'a/Audio.mp3'), 'multiple choice');
  assert.strictEqual(tp('Free practice test - Academic Reading - Multiple Choice one answ'), 'multiple choice one answer');
  assert.strictEqual(tp('Academic Reading sample task - Identifying writer s views 2', 'a/Identifying_writer_s_views__2_.pdf'), "identifying writer's views");
  assert.strictEqual(tp('Listening sample task - Matching example 1'), 'matching example 1', 'số thật của đề giữ lại');
  assert.strictEqual(tp('Audio - Free practice test - Listening - Matching - Sample 2', 'a/Audio.mp3'), 'matching 2');
});

t('gom bộ đề mẫu: đề kèm audio, transcript, đáp án; bộ nên làm đứng đầu; đã làm thì xuống cuối', () => {
  const it = (rel, kind, src, title) => ({ rel, kind, src, title });
  const items = [
    it('cam/115011_Listening_sample_task_-_Short-answer_questions.pdf', 'task', 'Cambridge English', 'Listening sample task - Short-answer questions'),
    it('idp/16 Listening Sample Task Short Answer 1.pdf', 'task', 'IDP', 'Listening Sample Task Short Answer 1'),
    it('idp/18 Listening Sample Task Short Answer 2.pdf', 'task', 'IDP', 'Listening Sample Task Short Answer 2'),
    it('idp/17 Audio - Free practice test - Listening - Short answer questions.mp3', 'audio', 'IDP', 'Audio - Free practice test - Listening - Short answer questions'),
    it('idp/19 Audio - Free practice test - Listening - Short answer questions.mp3', 'audio', 'IDP', 'Audio - Free practice test - Listening - Short answer questions'),
    it('org/short-answer-question.pdf', 'task', 'IELTS.org', 'short-answer-question'),
    it('org/short-answer-audio.mp3', 'audio', 'IELTS.org', 'short-answer-audio'),
    it('org/short-answer-transcript.pdf', 'transcript', 'IELTS.org', 'short-answer-transcript'),
    it('org/short-answer-answer-key.pdf', 'key', 'IELTS.org', 'short-answer-answer-key'),
    it('idp/answers-listening-section2-sampleb.pdf', 'key', 'IDP', 'answers-listening-section2-sampleb'),
  ];
  const r = C.ieltsOfficialSets(items, {}, 'listening');
  assert.deepStrictEqual(r.sets.map(s => [s.name, s.srcLabel]), [
    ['Đề mẫu Short answer', 'ielts.org'], ['Đề mẫu Short answer 1', 'IDP'], ['Đề mẫu Short answer 2', 'IDP'], ['Đề mẫu Short answer questions', 'Cambridge English'],
  ], 'Listening: bộ có audio và đáp án trước, bộ không có audio cuối');
  assert.deepStrictEqual(r.sets[0].audio.map(x => x.rel), ['org/short-answer-audio.mp3']);
  assert.strictEqual(r.sets[0].key.length + r.sets[0].transcript.length, 2);
  assert.deepStrictEqual(r.sets[1].audio.map(x => x.rel.split('/').pop().slice(0, 2)), ['17'], 'file audio số 17 thuộc đề số 16');
  assert.deepStrictEqual(r.sets[2].audio.map(x => x.rel.split('/').pop().slice(0, 2)), ['19']);
  assert.ok(r.sets[3].noAudio);
  assert.deepStrictEqual(r.loose.map(x => x.kind), ['key'], 'đáp án không khớp đề nào để riêng');
  // Đã làm bộ ielts.org (đánh dấu ở bản trùng cũng tính) thì bộ đó xuống cuối
  const r2 = C.ieltsOfficialSets(items, { 'org/short-answer-question.pdf': '2026-12-21' }, 'listening');
  assert.strictEqual(r2.sets[0].srcLabel, 'IDP');
  assert.deepStrictEqual([r2.sets[3].srcLabel, r2.sets[3].done], ['ielts.org', '2026-12-21']);
  const dup = [Object.assign(it('cam/Matching_features__2_.pdf', 'task', 'Cambridge English', 'Academic Reading sample task - Matching features 2'), { dupRels: ['idp/07 ac reading matching features.pdf'] })];
  assert.strictEqual(C.ieltsOfficialSets(dup, { 'idp/07 ac reading matching features.pdf': '2026-12-18' }, 'reading').sets[0].done, '2026-12-18');
  // Reading: bộ có đáp án để tự chấm đứng trước
  const rd = C.ieltsOfficialSets([dup[0], it('org/matching-features-question.pdf', 'task', 'IELTS.org', 'matching-features-question'), it('org/matching-features-answer-key.pdf', 'key', 'IELTS.org', 'matching-features-answer-key')], {}, 'reading');
  assert.deepStrictEqual(rd.sets.map(s => s.srcLabel), ['ielts.org', 'Cambridge English']);
  assert.ok(!rd.sets[1].noAudio, 'Reading không cần audio');
  assert.deepStrictEqual(C.ieltsOfficialSets(null, null, ''), { sets: [], loose: [] });
});

console.log(pass + ' test sách và đề mẫu đạt' + (process.exitCode ? ', có lỗi' : ''));
