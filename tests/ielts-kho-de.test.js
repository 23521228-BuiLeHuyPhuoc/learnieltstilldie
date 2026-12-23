// node tests/ielts-kho-de.test.js — Đợt 7: tự nhận đề Cambridge trên máy, hàng luyện theo Part/Passage không trùng,
// giữ kho thi thử, khóa Nghe chép đề chưa làm, đề Writing/Speaking trong sách, kệ sách (18/12/2026)
const assert = require('assert');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

// Thư mục giống bản thật: tên file "Test N - Listening.pdf", audio từng Part hoặc trọn đề, ghi chú trang đáp án
function camBook(num, opts) {
  const o = opts || {};
  const name = 'Cambridge ' + num + ' Academic';
  const pdfs = [{ rel: name + '/Dap an - Listening va Reading.pdf', name: 'Dap an - Listening va Reading.pdf' },
    { rel: name + '/Transcript.pdf', name: 'Transcript.pdf' }];
  if (!o.noSample) pdfs.push({ rel: name + '/Bai mau Writing.pdf', name: 'Bai mau Writing.pdf' });
  const audios = [];
  const lines = [];
  [1, 2, 3, 4].forEach(n => {
    ['Listening', 'Reading', 'Writing va Speaking'].forEach(k => pdfs.push({ rel: name + '/Test ' + n + ' - ' + k + '.pdf', name: 'Test ' + n + ' - ' + k + '.pdf' }));
    if (o.full) audios.push({ rel: name + '/Test ' + n + ' Full.mp3', name: 'Test ' + n + ' Full.mp3' });
    else [1, 2, 3, 4].forEach(p => audios.push({ rel: name + '/Test ' + n + ' Part ' + p + '.mp3', name: 'Test ' + n + ' Part ' + p + '.mp3' }));
    lines.push('Test ' + n + ' • Đáp án Listening trang ' + (2 * n - 1) + ', Reading trang ' + (2 * n) + '.');
  });
  if (o.print) lines.unshift('Trong bản in Test 5–8 tương ứng Test 1–4 trong thư viện và file audio.');
  return { id: name.toLowerCase().replace(/ /g, '-'), name, pdfs, audios, note: lines.join('\n') };
}
const BOOKS = [camBook(10), camBook(12, { print: true }), camBook(14), camBook(18), camBook(20, { full: true, noSample: true }),
  { name: 'Nghe TED', pdfs: [], audios: [{ rel: 'Nghe TED/a.mp3', name: 'a.mp3' }] },
  { name: 'Cambridge C1 Advanced mau', pdfs: [{ rel: 'Cambridge C1 Advanced mau/de-mau/bo-de-1/listening.pdf', name: 'listening.pdf' }], audios: [] }];
const lib0 = () => C.ieltsAutoLibrary({}, BOOKS).ielts;

t('ieltsTestNumOf / ieltsCanonTest: cùng quyển, cùng Test là một đề dù tên khác', () => {
  assert.strictEqual(C.ieltsTestNumOf('Cambridge 14 Academic Test 2'), 2);
  assert.strictEqual(C.ieltsTestNumOf('Cam14 T3'), 3);
  assert.strictEqual(C.ieltsTestNumOf('Cambridge 14 Academic'), null);
  assert.strictEqual(C.ieltsCanonTest('reading', 'Cambridge 14 Test 1'), 'reading:cam14-t1');
  assert.strictEqual(C.ieltsCanonTest('reading', 'Cambridge 14 Academic Test 1'), 'reading:cam14-t1');
  assert.strictEqual(C.ieltsCanonTest('listening', 'Cam14 T1'), 'listening:cam14-t1');
  assert.strictEqual(C.ieltsCanonTest('reading', 'Official Guide Test 1'), C.ieltsTestId('reading', 'Official Guide Test 1'));
});

t('ieltsKeyPages, ieltsPrintOffset: đọc ghi chú nguồn của thư mục', () => {
  const p = C.ieltsKeyPages('Test 1 • Đáp án Listening trang 1, Reading trang 2.\nTest 3 • Đáp án Listening trang 5, Reading trang 6.');
  assert.deepStrictEqual(p[1], { listening: 1, reading: 2 });
  assert.deepStrictEqual(p[3], { listening: 5, reading: 6 });
  assert.strictEqual(p[2], undefined);
  assert.strictEqual(C.ieltsPrintOffset('Trong bản in Test 5–8 tương ứng Test 1–4 trong thư viện'), 4);
  assert.strictEqual(C.ieltsPrintOffset(''), 0);
});

t('ieltsAutoLibrary: 4 Test × L/R mỗi quyển, kèm đáp án đúng trang, đề W/S, transcript; bỏ thư mục không phải Cambridge đánh số', () => {
  const r = C.ieltsAutoLibrary({}, BOOKS);
  assert.strictEqual(r.added, 40);
  const L = r.ielts.library['listening:cambridge-14-test-3'];
  assert.strictEqual(L.pdf, 'Cambridge 14 Academic/Test 3 - Listening.pdf');
  assert.deepStrictEqual(L.audio, [1, 2, 3, 4].map(p => 'Cambridge 14 Academic/Test 3 Part ' + p + '.mp3'));
  assert.strictEqual(L.keyPdf, 'Cambridge 14 Academic/Dap an - Listening va Reading.pdf');
  assert.strictEqual(L.keyPage, 5);
  assert.strictEqual(r.ielts.library['reading:cambridge-14-test-3'].keyPage, 6);
  assert.strictEqual(L.wsPdf, 'Cambridge 14 Academic/Test 3 - Writing va Speaking.pdf');
  assert.strictEqual(L.auto, true);
  assert.strictEqual(r.ielts.library['reading:cambridge-12-test-1'].printTest, 5);
  assert.deepStrictEqual(r.ielts.library['listening:cambridge-20-test-2'].audio, ['Cambridge 20 Academic/Test 2 Full.mp3', '', '', '']);
  assert.strictEqual(r.ielts.library['reading:cambridge-20-test-2'].samplePdf, undefined);
  assert.ok(!Object.values(r.ielts.library).some(x => /C1|TED/.test(x.book)));
});

t('ieltsAutoLibrary: chạy lại không thêm trùng; cấu hình người học tự lưu (tên khác) giữ nguyên, chỉ điền file còn thiếu', () => {
  let st = C.ieltsSaveLibraryItem({}, 'reading:cambridge-14-academic-test-1', { skill: 'reading', name: 'Cambridge 14 Academic Test 1', book: 'Cambridge 14 Academic', testNum: 1, pdf: 'khac.pdf', page: 7 });
  const r = C.ieltsAutoLibrary(st, BOOKS);
  assert.strictEqual(r.ielts.library['reading:cambridge-14-test-1'], undefined);
  const mine = r.ielts.library['reading:cambridge-14-academic-test-1'];
  assert.strictEqual(mine.pdf, 'khac.pdf');
  assert.strictEqual(mine.page, 7);
  assert.strictEqual(mine.keyPage, 2);
  assert.strictEqual(r.added, 39);
  const again = C.ieltsAutoLibrary(r.ielts, BOOKS);
  assert.strictEqual(again.added, 0);
  assert.strictEqual(again.updated, 0);
  // Người học sửa rồi lưu lại: giữ file đáp án, bỏ cờ tự tạo
  st = C.ieltsSaveLibraryItem(r.ielts, 'listening:cambridge-10-test-1', Object.assign({}, r.ielts.library['listening:cambridge-10-test-1'], { auto: false, page: 2 }));
  assert.strictEqual(st.library['listening:cambridge-10-test-1'].keyPdf, 'Cambridge 10 Academic/Dap an - Listening va Reading.pdf');
  assert.strictEqual(st.library['listening:cambridge-10-test-1'].auto, undefined);
});

t('ieltsRecordAttempt ghi section; ieltsAttemptSections suy được lượt cũ', () => {
  const r = C.ieltsRecordAttempt({}, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 1, answers: { 11: 'a' }, key: { 11: 'a' } });
  assert.strictEqual(r.attempt.section, 1);
  assert.deepStrictEqual(C.ieltsAttemptSections(r.attempt), [1]);
  const full = C.ieltsRecordAttempt({}, { skill: 'reading', name: 'X', answers: {}, key: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 'a'])) });
  assert.strictEqual(full.attempt.section, null);
  assert.deepStrictEqual(C.ieltsAttemptSections(full.attempt), [0, 1, 2]);
  assert.deepStrictEqual(C.ieltsAttemptSections({ skill: 'reading', total: 13, answers: { 2: 'x', 13: 'y' }, wrong: [] }), [0]);
  assert.deepStrictEqual(C.ieltsAttemptSections({ skill: 'listening', total: 0, answers: {}, wrong: [] }), [0, 1, 2, 3]);
  assert.deepStrictEqual(C.ieltsAttemptSections({ skill: 'listening', section: 7, total: 10, answers: { 21: 'x' } }), [2]);
});

t('ieltsPracticeQueue: chỉ Cambridge 10–14, theo quyển rồi Test rồi Part, bỏ phần đã làm (kể cả lưu tên khác)', () => {
  let st = lib0();
  let q = C.ieltsPracticeQueue(st, 'listening');
  assert.strictEqual(q.length, 3 * 4 * 4);
  assert.strictEqual(q[0].label, 'Cambridge 10 Test 1 · Part 1');
  assert.strictEqual(q[0].href, '#/ielts/lam/listening?lib=' + encodeURIComponent('listening:cambridge-10-test-1') + '&sec=0');
  assert.ok(q.every(x => x.bookNum >= 10 && x.bookNum <= 14));
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'a' }, key: { 1: 'a' } }).ielts;
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 10 Academic Test 1', section: 1, answers: { 11: 'a' }, key: { 11: 'a' } }).ielts;
  q = C.ieltsPracticeQueue(st, 'listening');
  assert.strictEqual(q[0].label, 'Cambridge 10 Test 1 · Part 3');
  assert.strictEqual(q[0].fresh, false);
  assert.strictEqual(C.ieltsPracticeQueue(st, 'reading').length, 3 * 4 * 3);
});

t('ieltsBaselinePick: Test trọn chưa đụng, quyển mới nhất trong sách luyện; không lấy Cambridge 15+', () => {
  let st = lib0();
  assert.strictEqual(C.ieltsBaselinePick(st, 'reading').name, 'Cambridge 14 Test 1');
  st = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'Cambridge 14 Test 1', section: 2, answers: { 30: 'a' }, key: { 30: 'a' } }).ielts;
  assert.strictEqual(C.ieltsBaselinePick(st, 'reading').name, 'Cambridge 14 Test 2');
  assert.strictEqual(C.ieltsBaselinePick({}, 'reading'), null);
});

t('ieltsRTCandidates: đề đã làm dưới tên khác vẫn bị loại khỏi thi thử; ieltsPoolStats đếm kho', () => {
  let st = lib0();
  assert.strictEqual(C.ieltsRTCandidates(st, 'reading').length, 8);
  st = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'Cambridge 18 Academic Test 2', section: 0, answers: { 1: 'a' }, key: { 1: 'a' } }).ielts;
  const c = C.ieltsRTCandidates(st, 'reading');
  assert.strictEqual(c.length, 7);
  assert.ok(!c.some(x => x.name === 'Cambridge 18 Test 2'));
  const ps = C.ieltsPoolStats(st);
  assert.strictEqual(ps.reading.mockLeft, 7);
  assert.strictEqual(ps.listening.practiceTotal, 48);
  assert.strictEqual(ps.reading.practiceLeft, 36);
});

t('ieltsAudioUse: Nghe chép đề Cambridge chỉ sau khi đã làm Part đó; 15+ giữ thi thử; podcast tự do', () => {
  let st = lib0();
  const p2 = 'Cambridge 10 Academic/Test 1 Part 2.mp3';
  let u = C.ieltsAudioUse(st, p2);
  assert.strictEqual(u.use, 'test-first');
  assert.strictEqual(u.href, '#/ielts/lam/listening?lib=' + encodeURIComponent('listening:cambridge-10-test-1') + '&sec=1');
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 1, answers: { 11: 'a' }, key: { 11: 'a' } }).ielts;
  assert.strictEqual(C.ieltsAudioUse(st, p2).use, 'done');
  assert.strictEqual(C.ieltsAudioUse(st, 'Cambridge 18 Academic/Test 1 Part 1.mp3').use, 'mock');
  assert.strictEqual(C.ieltsAudioUse(st, 'Nghe TED/a.mp3').use, 'free');
  assert.strictEqual(C.ieltsAudioUse(st, 'Cambridge 20 Academic/Test 1 Full.mp3').use, 'mock');
});

t('ieltsBookWSList / Next: Writing giữ đề 15+ cho thi thử tới khi Reading cùng Test đã làm; đánh dấu Task đã viết', () => {
  let st = lib0();
  let w = C.ieltsBookWSList(st, 'writing');
  assert.strictEqual(w.length, 20);
  assert.strictEqual(w.filter(x => x.reserved).length, 8);
  assert.strictEqual(C.ieltsBookWSNext(st, 'writing', 2).ref, 'cam10-t1');
  st = C.ieltsWSAdd(st, 'writing', { id: 'w1', task: 2, bookRef: 'cam10-t1', prompt: 'x' });
  assert.strictEqual(C.ieltsBookWSNext(st, 'writing', 2).ref, 'cam10-t2');
  assert.strictEqual(C.ieltsBookWSNext(st, 'writing', 1).ref, 'cam10-t1');
  // Speaking không giữ đề cho thi thử
  assert.strictEqual(C.ieltsBookWSList(st, 'speaking').filter(x => x.reserved).length, 0);
  st = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'Cambridge 18 Test 3', answers: { 1: 'a' }, key: { 1: 'a' } }).ielts;
  w = C.ieltsBookWSList(st, 'writing');
  assert.strictEqual(w.find(x => x.ref === 'cam18-t3').reserved, false);
  // Test đã dùng trong buổi thi thử: coi như đã viết cả hai Task
  const rid = st.attempts[st.attempts.length - 1].id;
  const withFm = f => Object.assign({}, st, { fullMocks: [Object.assign({ id: 'fm1', t: 1, day: '2027-01-02', l: null, r: rid, w1: null, w2: null, s: null }, f)] });
  const find = s => C.ieltsBookWSList(s, 'writing').find(y => y.ref === 'cam18-t3');
  const x = find(withFm({ w1: 'a', w2: 'b' }));
  assert.ok(x.done[1] && x.done[2] && x.inMock);
  // Thi riêng Reading, chưa tới Writing: đề Writing cùng Test vẫn để dành, chưa tính là đã viết
  const wait = find(withFm({}));
  assert.ok(wait.reserved && !wait.done[1] && !wait.done[2] && !wait.inMock);
  // Writing của lần đó lấy đề Test khác: Test này không bị tính là đã viết
  const other = withFm({ w1: 'a', w2: 'b' });
  other.writing = [{ id: 'a', task: 1, bookRef: 'cam19-t1', prompt: 'x' }, { id: 'b', task: 2, bookRef: 'cam19-t1', prompt: 'x' }];
  assert.ok(!find(other).done[1] && !find(other).inMock && !find(other).reserved);
});

t('ieltsBookWSPick 19/12: bài đầu vào lấy quyển Cambridge mới nhất của kho luyện, bước thường lấy đề kế tiếp; hết đề trả null', () => {
  let st = lib0();
  const free = C.ieltsBookWSList(st, 'writing').filter(x => !x.reserved);
  const top = 14;
  const base = C.ieltsBookWSPick(st, 'writing', 2, null, 'dau-vao');
  assert.strictEqual(base.ref, 'cam' + top + '-t1', 'quyển mới nhất, Test 1');
  assert.strictEqual(C.ieltsBookWSPick(st, 'writing', 2, null, 'tiep').ref, 'cam10-t1', 'luyện đi từ Cambridge 10 lên');
  assert.strictEqual(C.ieltsBookWSPick(st, 'speaking', 2, null, 'dau-vao').ref, 'cam14-t1', 'Speaking: không lấy Cambridge 15+ làm bài đầu vào');
  st = C.ieltsWSAdd(st, 'writing', { id: 'wb', task: 2, bookRef: base.ref, prompt: 'x' });
  assert.strictEqual(C.ieltsBookWSPick(st, 'writing', 2, null, 'dau-vao').ref, 'cam' + top + '-t2', 'đã viết thì lấy Test kế');
  free.forEach((x, i) => { st = C.ieltsWSAdd(st, 'writing', { id: 'w' + i, task: 1, bookRef: x.ref, prompt: 'x' }); });
  assert.strictEqual(C.ieltsBookWSPick(st, 'writing', 1, null, 'tiep'), null, 'hết đề luyện (đề 15+ để dành không tính)');
  assert.strictEqual(C.ieltsWSPlanHref('writing', 2, { type: 'opinion' }), '#/ielts/writing/lam?task=2&type=opinion&nguon=sach&de=tiep');
  assert.strictEqual(C.ieltsWSPlanHref('speaking', 3), '#/ielts/speaking/lam?part=3&nguon=sach&de=tiep');
  assert.strictEqual(C.ieltsWSPlanHref('writing', 2, { de: 'dau-vao' }), '#/ielts/writing/lam?task=2&nguon=sach&de=dau-vao');
});

t('ieltsShelf: xếp sách theo mảng và vai trò, bỏ bộ Cambridge đánh số và nguồn nghe; nhớ trang đang đọc', () => {
  const books = [
    { name: 'Sach hoc IELTS va C1', pdfs: [
      { rel: 'Sach hoc IELTS va C1/Ngu phap/Practical English Usage - Michael Swan.pdf', name: 'Practical English Usage - Michael Swan.pdf' },
      { rel: 'Sach hoc IELTS va C1/Ngu phap/Cambridge Grammar for IELTS - Hopkins and Cullen.pdf', name: 'Cambridge Grammar for IELTS - Hopkins and Cullen.pdf' },
      { rel: 'Sach hoc IELTS va C1/Collins/Reading for IELTS.pdf', name: 'Reading for IELTS.pdf' },
      { rel: 'Sach hoc IELTS va C1/Khoa hoc/Mindset for IELTS Level 3 - Student Book.pdf', name: 'Mindset for IELTS Level 3 - Student Book.pdf' },
    ], audios: [] },
    camBook(14), { name: 'Nghe TED', pdfs: [{ rel: 'Nghe TED/x.pdf', name: 'x.pdf' }], audios: [] },
    { name: 'Tai lieu ielts.org', pdfs: [{ rel: 'Tai lieu ielts.org/writing/a.pdf', name: 'a.pdf' }], audios: [] },
  ];
  let st = C.ieltsShelfSetPage({}, 'Sach hoc IELTS va C1/Ngu phap/Practical English Usage - Michael Swan.pdf', 120, '2026-12-19');
  st = C.ieltsShelfSetPage(st, 'x.pdf', 0, '2026-12-19');
  const sh = C.ieltsShelf(books, st.shelf);
  assert.deepStrictEqual(sh.map(a => a.id), ['course', 'skills', 'grammar', 'official']);
  const g = sh.find(a => a.id === 'grammar');
  assert.deepStrictEqual(g.items.map(i => i.role), ['main', 'ref']);
  assert.strictEqual(g.items[1].page, 120);
  assert.strictEqual(sh.find(a => a.id === 'skills').items[0].folder, 'Collins');
  assert.strictEqual(sh.find(a => a.id === 'course').items[0].role, 'pick');
  assert.strictEqual(Object.keys(st.shelf).length, 1);
});

// 23/12: hơn 600 file của các bộ đề cộng đồng (có cả file đáp án) tràn vào "Tài liệu khác"
t('Tủ sách: bộ đề cộng đồng không bày ở đây, từ vựng theo chủ đề vào mảng từ vựng, bài đọc bổ sung không thay sách chính', () => {
  const p = (dir, ...files) => ({ name: dir, pdfs: files.map(x => ({ rel: dir + '/' + x, name: x.split('/').pop() })), audios: [] });
  const sh = C.ieltsShelf([
    p('IELTS VOL - Recent Actual Tests', 'Reading/Vol 1/Test 1.pdf', 'Listening/Vol 1/Vol 1 Test 1 key.pdf'),
    p('IELTS VOL - Original Exams 01-09', 'Vol 05/De.pdf'),
    p('IELTS Academic - Free practice 23-12', 'IDP/Reading 1.pdf'),
    p('IELTS Vocabulary - C1 va chu de 23-12', '60-tu-C1.pdf', 'IELTS Jacky/Education.pdf'),
    p('Tai lieu bo sung', 'Bo sung 19-12/Official Guide - Test 6 Reading Passage 2 - Australias Lost Giants.pdf'),
    p('Sach hoc IELTS va C1', 'Khoa hoc/The Official Cambridge Guide to IELTS.pdf'),
    p('De luyen them - Pearson va Macmillan', 'IELTS Practice Tests Plus 3/Plus 3 Test 1.pdf'),
  ]);
  assert.deepStrictEqual(sh.map(a => [a.id, a.items.length]), [['test', 3], ['vocab', 2]]);
  assert.deepStrictEqual(sh[0].items.map(x => [x.title.slice(0, 18), x.roleLabel]), [['The Official Cambr', 'Học chính'], ['Official Guide - T', 'Khi cần'], ['Plus 3 Test 1', '']]);
});

t('Bài mẫu chính thức: khớp dạng câu theo tên file, bỏ audio sách trong thư mục chính thức, đánh dấu đã làm', () => {
  const books = [
    { name: 'Tai lieu chinh chu', pdfs: [
      { rel: 'Tai lieu chinh chu/Cambridge/Academic Reading/115016_Academic_Reading_sample_task_-_Matching_headings__2_.pdf' },
      { rel: 'Tai lieu chinh chu/IDP/Reading/04 Academic Reading Sample Task Identifying Information True False.pdf' },
      { rel: 'Tai lieu chinh chu/IDP/Reading/05 ac reading identifying writers views.pdf' },
      { rel: 'Tai lieu chinh chu/IDP/Listening/07 Listening Sample Task Plan Map Diagram Labelling.pdf' },
      { rel: 'Tai lieu chinh chu/IDP/Speaking/03 speakingsamplepart1transcript.pdf' },
      { rel: 'Tai lieu chinh chu/IDP/Writing/01 academic-writing-sampletask1.pdf' },
    ], audios: [
      { rel: 'Tai lieu chinh chu/IDP/Listening/08 Audio - Free practice test - Listening - Plan map diagram labell.mp3' },
      { rel: 'Tai lieu chinh chu/Collins/Listening for IELTS 2nd edition/HC IELTS_Listening_Track 01.wav' },
    ] },
    { name: 'Tai lieu ielts.org', pdfs: [
      { rel: 'Tai lieu ielts.org/reading-dang-cau/identifying-information-true-flase-not-given-answer-key.pdf' },
      { rel: 'Tai lieu ielts.org/tieu-chi-cham/ielts-writing-band-descriptors.pdf' },
      { rel: 'Tai lieu ielts.org/writing/ielts-academic-writing-example-responses.pdf' },
    ], audios: [] },
    { name: 'Sach hoc IELTS va C1', pdfs: [{ rel: 'Sach hoc IELTS va C1/Collins/Reading for IELTS.pdf' }], audios: [] },
  ];
  const o = C.ieltsOfficialSamples(books);
  assert.deepStrictEqual(o.strategy['r-headings'].map(x => [x.kind, x.src]), [['task', 'Cambridge English']]);
  assert.deepStrictEqual(o.strategy['r-tfng'].map(x => [x.kind, x.src]), [['task', 'IDP'], ['key', 'IELTS.org']], 'đề trước, đáp án sau');
  assert.strictEqual(o.strategy['r-ynng'].length, 1);
  assert.deepStrictEqual(o.strategy['l-map'].map(x => x.kind), ['task', 'audio']);
  assert.ok(!o.strategy['l-tong-quan'], 'audio sách Collins không bị coi là bài mẫu chính thức');
  assert.deepStrictEqual(o.speaking.s1.map(x => x.kind), ['transcript']);
  assert.strictEqual(o.writing.w1.length, 1);
  assert.strictEqual(o.writing.criteria.length, 1);
  assert.strictEqual(o.writing.samples.length, 1);
  let ie = C.normalizeIelts({});
  const rel = o.strategy['r-tfng'][0].rel;
  assert.deepStrictEqual(C.ieltsOfficialProgress(ie, o.strategy['r-tfng']), { total: 1, done: 0 }, 'chỉ đếm file đề');
  ie = C.ieltsToggleOfficialDone(ie, rel, '2026-12-19');
  assert.deepStrictEqual(C.ieltsOfficialProgress(ie, o.strategy['r-tfng']), { total: 1, done: 1 });
  assert.strictEqual(C.normalizeIelts(JSON.parse(JSON.stringify(ie))).offDone[rel], '2026-12-19', 'lưu và nạp lại được');
  ie = C.ieltsToggleOfficialDone(ie, rel, '2026-12-19');
  assert.deepStrictEqual(ie.offDone, {}, 'bấm lại thì bỏ');
  assert.strictEqual(C.ieltsOfficialAudioSid(o, books[0].audios[0].rel), 'l-map', 'audio đề mẫu thuộc bài chiến thuật Map');
  assert.strictEqual(C.ieltsOfficialAudioSid(o, books[0].audios[1].rel), '', 'audio sách Collins không phải đề mẫu');
});

t('Thư viện: tự gắn file và trang đáp án cho đề ngoài bộ Cambridge (Official Guide, Trainer), bỏ chọn thì xóa', () => {
  let st = C.normalizeIelts({});
  const id = C.ieltsTestId('reading', 'Official Guide Test 1');
  st = C.ieltsSaveLibraryItem(st, id, { skill: 'reading', name: 'Official Guide Test 1', book: 'Official Cambridge Guide', testNum: 1, pdf: 'og/book.pdf', page: 240, keyPdf: 'og/book.pdf', keyPage: 520 });
  assert.strictEqual(st.library[id].keyPdf, 'og/book.pdf');
  assert.strictEqual(st.library[id].keyPage, 520);
  // Sửa trang đề nhưng không đụng ô đáp án: giữ nguyên
  st = C.ieltsSaveLibraryItem(st, id, { skill: 'reading', name: 'Official Guide Test 1', pdf: 'og/book.pdf', page: 241 });
  assert.strictEqual(st.library[id].keyPage, 520);
  // Bỏ chọn file đáp án trong form
  st = C.ieltsSaveLibraryItem(st, id, { skill: 'reading', name: 'Official Guide Test 1', pdf: 'og/book.pdf', page: 241, keyPdf: '', keyClear: true });
  assert.ok(!st.library[id].keyPdf && !st.library[id].keyPage);
});

t('de.json: đề sách ngoài bộ Cambridge vào kho luyện sau Cambridge 10–14, bỏ Passage sách thiếu, kiểm file có thật', () => {
  const books = [
    { name: 'Cambridge 14 Academic', pdfs: [{ rel: 'Cambridge 14 Academic/Test 1 - Reading.pdf' }], audios: [] },
    { name: 'Sach hoc', pdfs: [{ rel: 'Sach hoc/og.pdf' }], audios: [1, 2, 3, 4].map(k => ({ rel: 'Bo sung/Cam' + (38 + k) + '.mp3' })),
      manifest: { book: 'Sách luyện', tests: [
        { skill: 'reading', name: 'Official Guide Test 6', book: 'The Official Cambridge Guide to IELTS', testNum: 6, pdf: 'Sach hoc/og.pdf', secPages: [253, 0, 256], keyPdf: 'Sach hoc/og.pdf', keyPage: 390 },
        { skill: 'listening', name: 'Official Guide Test 1', testNum: 1, pdf: 'Sach hoc/og.pdf', page: 155, audio: [1, 2, 3, 4].map(k => 'Bo sung/Cam' + (38 + k) + '.mp3'), transcriptPdf: 'Sach hoc/og.pdf', transcriptPage: 338 },
        { skill: 'reading', name: 'Official Guide Test 2', pdf: 'Sach hoc/khong-co.pdf' },
        { skill: 'reading', name: 'Cambridge 12 Test 1', pdf: 'Sach hoc/og.pdf' },
        { skill: 'listening', name: 'Official Guide Test 3', audio: ['../../ngoai.mp3'] },
        { name: 'thiếu skill' },
      ] } },
    { name: 'Hong', pdfs: [], audios: [], manifestError: 'Không đọc được Hong/de.json: Unexpected token' },
  ];
  const m = C.ieltsManifestTests(books);
  assert.strictEqual(m.tests.length, 2);
  assert.strictEqual(m.errors.length, 5, m.errors.join('\n'));
  const r6 = m.tests.find(x => x.skill === 'reading');
  assert.deepStrictEqual(r6.skipSecs, [1]);
  assert.strictEqual(r6.page, 253);
  assert.strictEqual(r6.book, 'The Official Cambridge Guide to IELTS');
  const l1 = m.tests.find(x => x.skill === 'listening');
  assert.strictEqual(l1.book, 'Sách luyện');
  assert.strictEqual(l1.transcriptPage, 338);
  assert.strictEqual(l1.transcriptPages, undefined);
  // 23/12: trang lời thoại từng Part vào Thư viện; khai lùi trang thì báo lỗi mà đề vẫn dùng được
  const ts = v => C.ieltsManifestTests([Object.assign({}, books[1], { manifest: { tests: [Object.assign({}, books[1].manifest.tests[1], { transcriptPage: undefined, transcriptPages: v })] } })]);
  assert.deepStrictEqual(ts([338, 341, 344, 348]).tests[0].transcriptPages, [338, 341, 344, 348]);
  assert.strictEqual(ts([338, 341, 344, 348]).tests[0].transcriptPage, 338);
  assert.strictEqual(ts([338, 341, 340, 348]).tests[0].transcriptPages, undefined);
  assert.strictEqual(ts([338, 341, 340, 348]).errors.length, 1);
  // Vào Thư viện; hàng luyện bỏ Passage 2 của Test 6, đề Cambridge vẫn đứng trước
  let ie = C.normalizeIelts({});
  ie = C.ieltsSaveLibraryItem(ie, 'reading:c14', { skill: 'reading', name: 'Cambridge 14 Test 1', book: 'Cambridge 14 Academic', testNum: 1, pdf: 'Cambridge 14 Academic/Test 1 - Reading.pdf' });
  const res = C.ieltsAutoLibrary(ie, books);
  assert.strictEqual(res.added, 2);
  const q = C.ieltsPracticeQueue(res.ielts, 'reading');
  assert.deepStrictEqual(q.map(x => x.label), ['Cambridge 14 Test 1 · Passage 1', 'Cambridge 14 Test 1 · Passage 2', 'Cambridge 14 Test 1 · Passage 3', 'Official Guide Test 6 · Passage 1', 'Official Guide Test 6 · Passage 3']);
  assert.strictEqual(C.ieltsPoolStats(res.ielts).reading.practiceTotal, 5);
  // Không phải đề Cambridge 15+ nên không vào kho thi thử
  assert.strictEqual(C.ieltsRTCandidates(res.ielts, 'reading').length, 0);
  // Quét lại không thêm trùng; người học sửa tay thì giữ bản của họ, chỉ điền chỗ trống
  assert.strictEqual(C.ieltsAutoLibrary(res.ielts, books).added, 0);
  let mine = C.ieltsSaveLibraryItem(res.ielts, r6.id, { skill: 'reading', name: 'Official Guide Test 6', pdf: 'Sach hoc/og.pdf', page: 250 });
  mine = C.ieltsAutoLibrary(mine, books).ielts;
  assert.strictEqual(mine.library[r6.id].page, 250);
  assert.ok(!mine.library[r6.id].auto);
  assert.deepStrictEqual(mine.library[r6.id].secPages, [253, 0, 256]);
});

t('de.json: đề Writing/Speaking của sách ngoài bộ Cambridge xếp sau Cambridge 10–14, trước đề giữ cho thi thử', () => {
  const books = [
    { name: 'Cambridge 14 Academic', pdfs: [{ rel: 'Cambridge 14 Academic/Test 1 - Writing va Speaking.pdf' }], audios: [] },
    { name: 'Cambridge 18 Academic', pdfs: [{ rel: 'Cambridge 18 Academic/Test 1 - Writing va Speaking.pdf' }], audios: [] },
    { name: 'Sach', pdfs: [{ rel: 'Sach/og.pdf' }], audios: [], manifest: { ws: [
      { ref: 'og-t1', name: 'Official Guide Test 1', book: 'The Official Cambridge Guide to IELTS', testNum: 1, pdf: 'Sach/og.pdf', page: 172, samplePdf: 'Sach/og.pdf', samplePage: 385 },
      { ref: 'cam9-t1', name: 'X', pdf: 'Sach/og.pdf' },
      { ref: 'og-t1', name: 'Official Guide Test 1 bản 2', pdf: 'Sach/og.pdf' },
      { ref: 'og-t2', name: 'Official Guide Test 2', pdf: 'Sach/khong-co.pdf' },
    ] } },
  ];
  const m = C.ieltsManifestTests(books);
  assert.strictEqual(m.ws.length, 1);
  assert.strictEqual(m.errors.length, 3, m.errors.join('\n'));
  let ie = C.normalizeIelts({});
  ie = C.ieltsSaveLibraryItem(ie, 'reading:a', { skill: 'reading', name: 'Cambridge 14 Test 1', book: 'Cambridge 14 Academic', testNum: 1, pdf: 'x.pdf', wsPdf: 'Cambridge 14 Academic/Test 1 - Writing va Speaking.pdf' });
  ie = C.ieltsSaveLibraryItem(ie, 'reading:b', { skill: 'reading', name: 'Cambridge 18 Test 1', book: 'Cambridge 18 Academic', testNum: 1, pdf: 'y.pdf', wsPdf: 'Cambridge 18 Academic/Test 1 - Writing va Speaking.pdf' });
  const L = C.ieltsBookWSList(ie, 'writing', books);
  assert.deepStrictEqual(L.map(x => x.ref), ['cam14-t1', 'og-t1', 'cam18-t1']);
  assert.strictEqual(L[1].wsPage, 172);
  assert.strictEqual(L[1].samplePage, 385);
  assert.strictEqual(L[1].reserved, false);
  assert.strictEqual(C.ieltsBookWSNext(ie, 'speaking', 1, books).ref, 'cam14-t1');
  // Không truyền lần quét thì như cũ
  assert.deepStrictEqual(C.ieltsBookWSList(ie, 'writing').map(x => x.ref), ['cam14-t1', 'cam18-t1']);
  // Đã viết Task 2 đề og-t1 thì đề kế tiếp Task 2 bỏ qua nó
  ie = Object.assign({}, ie, { writing: [{ id: 'w1', t: 1, task: 2, bookRef: 'cam14-t1' }, { id: 'w2', t: 2, task: 2, bookRef: 'og-t1' }] });
  assert.strictEqual(C.ieltsBookWSNext(ie, 'writing', 2, books), null);
});

t('Lưu ý đáp án trong file ghi chú nguồn: đúng Test, đúng kỹ năng', () => {
  const note = 'Test 3 • Đáp án Listening trang 5, Reading trang 6.\nLưu ý đáp án Test 3 Reading: bản gõ ghi "28, A 28, C", thiếu câu 27.\nLuu y dap an Test 1 Listening: câu 5 in mờ.';
  assert.deepStrictEqual(C.ieltsKeyNotes(note, 3, 'reading'), ['bản gõ ghi "28, A 28, C", thiếu câu 27.']);
  assert.deepStrictEqual(C.ieltsKeyNotes(note, 3, 'listening'), []);
  assert.deepStrictEqual(C.ieltsKeyNotes(note, 1, 'listening'), ['câu 5 in mờ.']);
  assert.deepStrictEqual(C.ieltsKeyNotes('', 1, 'reading'), []);
  // Dòng trang đáp án vẫn đọc như cũ
  assert.deepStrictEqual(C.ieltsKeyPages(note)[3], { listening: 5, reading: 6 });
});

t('Bài mẫu trùng từng byte (Cambridge English và IDP) chỉ đưa một lần, đánh dấu đã làm dùng chung', () => {
  const books = [{ name: 'Tai lieu chinh chu', pdfs: [
    { rel: 'Tai lieu chinh chu/Cambridge/Academic Reading/115015_Academic_Reading_sample_task_-_Matching_features.pdf', fp: 'aa' },
    { rel: 'Tai lieu chinh chu/IDP/Reading/07 ac reading matching features.pdf', fp: 'aa' },
  ], audios: [
    { rel: 'Tai lieu chinh chu/Cambridge/Listening/113200_Sample_Task_Type_1_Recording.mp3', fp: 'bb' },
    { rel: 'Tai lieu chinh chu/IDP/Listening/10 Audio - Free practice test - Listening - Form completion.mp3', fp: 'bb' },
  ] }];
  const o = C.ieltsOfficialSamples(books);
  assert.strictEqual(o.strategy['r-match-features'].length, 1);
  const keep = o.strategy['r-match-features'][0];
  assert.strictEqual(keep.src, 'Cambridge English');
  assert.deepStrictEqual(keep.dupSrc, ['IDP']);
  // Audio: giữ bản khớp đúng dạng (Form completion của IDP), bỏ bản ở bài tổng quan
  assert.ok(!o.strategy['l-tong-quan']);
  assert.strictEqual(o.strategy['l-form'][0].src, 'IDP');
  assert.strictEqual(C.ieltsOfficialAudioSid(o, books[0].audios[0].rel), 'l-form');
  // Đánh dấu ở bản IDP (cũ) vẫn tính là đã làm; bấm lại thì bỏ cả hai
  let ie = C.normalizeIelts({ offDone: { [books[0].pdfs[1].rel]: '2026-12-18' } });
  assert.deepStrictEqual(C.ieltsOfficialProgress(ie, o.strategy['r-match-features']), { total: 1, done: 1 });
  ie = C.ieltsToggleOfficialDone(ie, keep.rel, '2026-12-19', keep.dupRels);
  assert.deepStrictEqual(ie.offDone, {});
  ie = C.ieltsToggleOfficialDone(ie, keep.rel, '2026-12-19', keep.dupRels);
  assert.deepStrictEqual(ie.offDone, { [keep.rel]: '2026-12-19' });
  // Danh sách nghe: bản gặp sau là bản trùng
  assert.deepStrictEqual([...C.ieltsDupRels(books)], [books[0].pdfs[1].rel, books[0].audios[1].rel]);
});

t('Nghe chép: m4a đã có bản mp3 bên cạnh thì ẩn; tên file trùng nhau thì ghi kèm thư mục con', () => {
  const f = r => ({ rel: 'Bo Vol/Listening/' + r, name: r.split('/').pop(), size: 1 });
  const audios = [f('Vol 1/Test 01 Part 1.mp3'), f('Vol 3/Test 01 Part 1.m4a'), f('Vol 3/Test 01 Part 1.mp3'), f('Vol 4/Le.m4a'), f('Vol 7/Test 1/Part 1.mp3')];
  assert.deepStrictEqual([...C.ieltsDupRels([{ name: 'Bo Vol', pdfs: [], audios }])], ['Bo Vol/Listening/Vol 3/Test 01 Part 1.m4a']);
  assert.deepStrictEqual(C.ieltsAudioLabels(audios.filter(a => !/Vol 3.*m4a/.test(a.rel))), ['Vol 1 / Test 01 Part 1.mp3', 'Vol 3 / Test 01 Part 1.mp3', 'Le.m4a', 'Part 1.mp3']);
  assert.deepStrictEqual(C.ieltsAudioLabels([{ rel: 'Nghe TED/Bai noi.mp3', name: 'Bai noi.mp3' }]), ['Bai noi.mp3']);
  assert.deepStrictEqual(C.ieltsAudioLabels(), []);
});

t('Tủ sách: bỏ chương mẫu khi đã có cả cuốn; sách khai de.json ghi số đề đã vào kho luyện', () => {
  const books = [
    { name: 'Tai lieu chinh chu', pdfs: [{ rel: 'Tai lieu chinh chu/Cambridge/Chuong mau/Complete IELTS.pdf' }, { rel: 'Tai lieu chinh chu/Cambridge/Chuong mau/Mindset 3 2017.pdf' }], audios: [] },
    { name: 'Sach hoc IELTS va C1', pdfs: [{ rel: 'Sach hoc IELTS va C1/Khoa hoc/Complete IELTS Bands 6.5-7.5 - Student Book.pdf' }, { rel: 'Sach hoc IELTS va C1/Khoa hoc/IELTS Trainer 2 Academic.pdf' }], audios: [],
      manifest: { tests: [{ skill: 'reading', name: 'Trainer 2 Practice Test 3', pdf: 'Sach hoc IELTS va C1/Khoa hoc/IELTS Trainer 2 Academic.pdf' }] } },
  ];
  const sh = C.ieltsShelf(books);
  const all = [].concat(...sh.map(a => a.items));
  assert.ok(!all.some(x => x.title === 'Complete IELTS'), 'chương mẫu Complete bị bỏ vì đã có cả cuốn');
  const ms = all.find(x => x.title === 'Mindset 3 2017');
  assert.ok(ms && /chương mẫu/.test(ms.note), 'chương mẫu Mindset vẫn giữ vì chưa có cả cuốn, có ghi rõ');
  const tr = all.find(x => /Trainer 2/.test(x.title));
  assert.deepStrictEqual(tr.inPool, { listening: 0, reading: 1, ws: 0 });
  assert.ok(/1 đề Reading/.test(tr.note) && /Chưa có audio/.test(tr.note));
});

t('de.json: bài hướng dẫn trong sách gắn vào bài chiến thuật, audio chỉ nhận file có thật', () => {
  const books = [{ name: 'Sach', pdfs: [{ rel: 'Sach/og.pdf' }], audios: [{ rel: 'Bo sung/Cam01.mp3' }], manifest: {
    guide: [{ sid: 'l-map', title: 'Listening Unit 4', pdf: 'Sach/og.pdf', page: 26 }, { sid: 'L MAP', pdf: 'Sach/og.pdf' }, { sid: 'r-tfng', pdf: 'Sach/khong.pdf' },
      { sid: 'w1-map', pdf: 'Sach/og.pdf', page: 111 }, { sid: 's-p1', pdf: 'Sach/og.pdf', page: 137 }],
    guideAudio: ['Bo sung/Cam01.mp3', 'Bo sung/Cam02.mp3', 'Bo sung/Cam01.mp3'],
  } }];
  const m = C.ieltsManifestTests(books);
  assert.deepStrictEqual(m.guide.map(g => [g.sid, g.page]), [['l-map', 26], ['w1-map', 111], ['s-p1', 137]]);
  assert.deepStrictEqual(m.guideAudio, ['Bo sung/Cam01.mp3']);
  assert.strictEqual(m.errors.length, 2);
});

t('de.json 19/12: audio riêng từng bài hướng dẫn (audioDir), mã p- cho trang Phát âm, tên track thống nhất', () => {
  const books = [{ name: 'Sach', pdfs: [{ rel: 'Sach/col.pdf' }, { rel: 'Sach/epu.pdf' }], audios: [
    { rel: 'Bo sung/Col/CD1/CD1 Track 10.mp3' }, { rel: 'Bo sung/Col/CD1/CD1 Track 2.mp3' }, { rel: 'Bo sung/Col/CD1/con/x.mp3' },
    { rel: 'Bo sung/Mind/a/track-09.mp3' }, { rel: 'Bo sung/Mind/b/MindsetIELTS_L3_01.mp3' }, { rel: 'Bo sung/Col/CD2/CD2 Track 01.mp3' }], manifest: {
    guide: [{ sid: 'l-form', title: 'Collins Unit 1', pdf: 'Sach/col.pdf', page: 8, audioDir: 'Bo sung/Col/CD1/' },
      { sid: 'l-mcq', title: 'Mindset', pdf: 'Sach/col.pdf', page: 9, audioDir: ['Bo sung/Mind/a', 'Bo sung/Mind/b'], track: 'Track 9' },
      { sid: 'l-map', title: 'Sai track', pdf: 'Sach/col.pdf', page: 10, audioDir: 'Bo sung/Mind/a', track: 'A99' },
      { sid: 'p-s', title: 'EPU Unit 8', pdf: 'Sach/epu.pdf', page: 21 }, { sid: 'p-', pdf: 'Sach/epu.pdf' }, { sid: 'x-ab', pdf: 'Sach/epu.pdf' }],
  } }];
  const m = C.ieltsManifestTests(books);
  assert.deepStrictEqual(m.guide.map(g => g.sid), ['l-form', 'l-mcq', 'l-map', 'p-s']);
  assert.strictEqual(m.guide[1].track, 'Bo sung/Mind/a/track-09.mp3', 'track chọn sẵn khớp theo nhãn, bỏ số 0 đầu');
  assert.strictEqual(m.guide[2].track, undefined);
  assert.deepStrictEqual(m.guide[0].audio, ['Bo sung/Col/CD1/CD1 Track 2.mp3', 'Bo sung/Col/CD1/CD1 Track 10.mp3'], 'chỉ file nằm ngay trong thư mục, xếp theo số');
  assert.deepStrictEqual(m.guide[1].audio.map(C.ieltsTrackLabel), ['Track 01', 'Track 09'], 'hai kiểu tên thành một, xếp theo số');
  assert.strictEqual(m.guide[3].audio, undefined, 'không khai audioDir thì không có audio riêng');
  assert.strictEqual(m.errors.length, 3, 'sid sai hai dòng, một track không có');
  assert.deepStrictEqual(['a/CD1 Track 01.mp3', 'a/A26.mp3', 'a/Cam05.mp3'].map(C.ieltsTrackLabel), ['CD1 Track 01', 'A26', 'Cam05']);
});

t('de.json 19/12: Passage ở file bổ sung (secPdfs) mở đúng file, không tính vào trang AI đọc dạng câu', () => {
  const books = [{ name: 'Sach', pdfs: [{ rel: 'Sach/og.pdf' }, { rel: 'Bo sung/p2.pdf' }], audios: [], manifest: { tests: [
    { skill: 'reading', name: 'Official Guide Test 6', testNum: 6, pdf: 'Sach/og.pdf', page: 253, secPages: [253, 0, 256], secPdfs: ['', 'Bo sung/p2.pdf', ''] },
    { skill: 'reading', name: 'Official Guide Test 7', testNum: 7, pdf: 'Sach/og.pdf', page: 269, secPdfs: ['', 'Bo sung/p2.pdf', ''] },
    { skill: 'reading', name: 'Official Guide Test 8', testNum: 8, pdf: 'Sach/og.pdf', page: 303, secPages: [303, 306, 310], secPdfs: ['', 'Bo sung/khong.pdf', ''] }] } }];
  const m = C.ieltsManifestTests(books);
  assert.strictEqual(m.tests.length, 1);
  assert.strictEqual(m.errors.length, 2, 'thiếu secPages, file không có');
  const e = m.tests[0];
  assert.deepStrictEqual(e.secPages, [253, 1, 256], 'phần ở file bổ sung mặc định trang 1');
  assert.strictEqual(e.skipSecs, undefined, 'không còn bỏ Passage 2');
  assert.deepStrictEqual(e.secPdfs, ['', 'Bo sung/p2.pdf', '']);
  assert.deepStrictEqual(C.ieltsTypesPages(e, 'reading'), { page: 253, pageTo: 261 });
  const lib = C.ieltsAutoLibrary({}, books).ielts;
  assert.strictEqual(C.ieltsPracticeQueue(lib, 'reading').length, 3);
});

t('ieltsTypeQueue: Part/Passage của kho luyện có dạng câu đã đọc, phần chưa làm trước; ieltsTypesPages lấy trang đề', () => {
  let st = lib0();
  const canon = C.ieltsCanonTest('reading', 'Cambridge 10 Test 1');
  const types = {};
  for (let q = 1; q <= 6; q++) types[q] = 'tfng';
  for (let q = 27; q <= 30; q++) types[q] = 'tfng';
  for (let q = 14; q <= 20; q++) types[q] = 'headings';
  const cache = { [canon]: { types } };
  let r = C.ieltsTypeQueue(st, 'reading', 'tfng', cache);
  assert.deepStrictEqual(r.items.map(x => [x.label, x.count, x.done]), [['Cambridge 10 Test 1 · Passage 1', 6, false], ['Cambridge 10 Test 1 · Passage 3', 4, false]]);
  assert.strictEqual(r.left, 2);
  assert.strictEqual(r.need.length, r.tests - 1, 'các đề luyện khác chưa có bảng dạng');
  assert.ok(r.items[0].href.endsWith('&sec=0'));
  st = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'x' }, key: { 1: 'TRUE' } }).ielts;
  r = C.ieltsTypeQueue(st, 'reading', 'tfng', cache);
  assert.deepStrictEqual(r.items.map(x => [x.section, x.done]), [[2, false], [0, true]], 'phần đã làm xuống cuối');
  assert.strictEqual(C.ieltsTypeQueue(st, 'reading', 'mcq', cache).items.length, 0);
  // ieltsTypePick: phần chưa làm đúng Passage trước, hết thì phần chưa làm khác, hết nữa thì phần đã làm
  assert.strictEqual(C.ieltsTypePick(st, 'reading', 'tfng', 0, cache).section, 2, 'Passage 1 đã làm nên lấy Passage 3');
  assert.strictEqual(C.ieltsTypePick(st, 'reading', 'tfng', null, cache).section, 2);
  assert.strictEqual(C.ieltsTypePick(lib0(), 'reading', 'tfng', 2, cache).section, 2);
  assert.strictEqual(C.ieltsTypePick(lib0(), 'reading', 'tfng', null, cache).section, 0);
  assert.strictEqual(C.ieltsTypePick(st, 'reading', 'mcq', 1, cache), null);
  const st2 = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'Cambridge 10 Test 1', section: 2, answers: { 27: 'x' }, key: { 27: 'TRUE' } }).ielts;
  assert.strictEqual(C.ieltsTypePick(st2, 'reading', 'tfng', 2, cache).done, true);
  assert.deepStrictEqual(C.ieltsTypesPages({ secPages: [253, 0, 256] }, 'reading'), { page: 253, pageTo: 261 });
  assert.deepStrictEqual(C.ieltsTypesPages({ page: 155 }, 'listening'), { page: 155, pageTo: 161 });
  assert.deepStrictEqual(C.ieltsTypesPages({}, 'reading'), { page: 0, pageTo: 0 });
});

t('ieltsAttemptTypeStats: gom câu đã chấm của phần đã làm theo dạng, dạng sai nhiều trước, bỏ câu không có dạng', () => {
  const key = {}; const types = {};
  for (let q = 1; q <= 13; q++) key[q] = 'TRUE';
  for (let q = 1; q <= 6; q++) types[q] = 'tfng';
  for (let q = 7; q <= 10; q++) types[q] = 'summary';
  types[20] = 'headings';
  const answers = { 1: 'TRUE', 2: 'TRUE', 3: 'FALSE', 7: 'x', 8: 'x', 9: 'TRUE', 10: 'TRUE', 11: 'TRUE' };
  const r = C.ieltsRecordAttempt({}, { skill: 'reading', name: 'Cambridge 10 Test 1', section: 0, answers, key, types });
  const st = C.ieltsAttemptTypeStats(r.ielts, r.attempt);
  assert.deepStrictEqual(st.map(x => [x.type, x.right, x.total]), [['tfng', 2, 6], ['summary', 2, 4]]);
  assert.strictEqual(st[0].label, 'True/False/Not Given');
  assert.deepStrictEqual(C.ieltsAttemptTypeStats(r.ielts, Object.assign({}, r.attempt, { types: {} })).length, 2, 'lấy dạng đã nhớ của đề');
});

t('ieltsLRDose: chia đều kho luyện theo tuần tới mốc, tuần Q3 nửa phần, Listening và Reading xen kẽ', () => {
  const ie = lib0();   // kho luyện: Cambridge 10, 12, 14 → 48 Part, 36 Passage; Cambridge 18, 20 để thi thử
  const d = C.ieltsLRDose(ie, {}, '2027-01-04');
  assert.strictEqual(d.none, false);
  // 39 tuần tới 30/09/2027, 13 tuần Q3 tính nửa: 26 + 6.5 = 32.5 → 48/32.5 và 36/32.5 làm tròn lên
  assert.deepStrictEqual([d.skills.listening.quota, d.skills.reading.quota], [2, 2]);
  assert.deepStrictEqual(d.today, { skill: 'listening', n: 1, nOwn: 0, unit: 'Part', minutes: 20 });
  assert.strictEqual(C.ieltsLRDose(ie, {}, '2027-01-04', 'reading').skills.reading.quota, 3, 'kỹ năng tập trung thêm 1 phần');
  const fri = C.ieltsLRDose(ie, {}, '2027-01-01');   // kế hoạch nghiêm bắt đầu thứ Sáu: tuần đầu chỉ tính 3/7
  assert.deepStrictEqual([fri.skills.listening.quota, fri.skills.reading.quota, fri.today.n], [1, 1, 1]);
  const q3 = C.ieltsLRDose(ie, {}, '2027-07-05');
  assert.deepStrictEqual([q3.skills.listening.quota, q3.skills.reading.quota], [4, 3], 'tuần Q3: 48 × 0.5 / 6.5 và 36 × 0.5 / 6.5');
  // Thứ Hai làm Part 1 của Cambridge 10 Test 1 → thứ Ba tới lượt Reading, hạn mức tuần không đổi
  let st = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'a' }, key: { 1: 'a' }, t: 1, day: '2027-01-04' }).ielts;
  const tue = C.ieltsLRDose(st, {}, '2027-01-05');
  assert.strictEqual(tue.skills.listening.quota, 2);
  assert.strictEqual(tue.skills.listening.before, 1);
  assert.strictEqual(tue.skills.listening.left, 47);
  assert.strictEqual(tue.today.skill, 'reading');
  // Làm lại phần đã làm và làm đề thi thử không trừ hạn mức
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'a' }, key: { 1: 'a' }, t: 2, day: '2027-01-05' }).ielts;
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 18 Test 1', answers: { 1: 'a' }, key: { 1: 'a' }, t: 3, day: '2027-01-05' }).ielts;
  assert.strictEqual(C.ieltsLRDose(st, {}, '2027-01-06').skills.listening.before, 1);
  // Làm trọn một đề Reading trong tuần: đủ hạn mức Reading (2) nên các ngày còn lại chỉ còn Listening
  const k40 = {}; for (let q = 1; q <= 40; q++) k40[q] = 'a';
  st = C.ieltsRecordAttempt(st, { skill: 'reading', name: 'Cambridge 10 Test 1', answers: k40, key: k40, t: 4, day: '2027-01-05' }).ielts;
  const wed = C.ieltsLRDose(st, {}, '2027-01-06');
  assert.strictEqual(wed.skills.reading.before, 3, 'trọn đề tính đủ 3 Passage');
  assert.strictEqual(wed.skills.reading.rest, 0);
  assert.strictEqual(wed.today.skill, 'listening');
  assert.ok(C.ieltsLRDoseText(wed).startsWith('Tuần này 1/2 Part Listening, 3/2 Passage Reading · kho luyện còn 47 Part, 33 Passage'), C.ieltsLRDoseText(wed));
  // Qua mốc nội bộ thì chia tới ngày thi
  const late = C.ieltsLRDose(ie, { ieltsDate: '2027-11-22' }, '2027-10-04');
  assert.strictEqual(late.end, '2027-11-22');
  // Thư viện trống: không có hạn mức, kế hoạch giữ bước một đề cũ
  assert.strictEqual(C.ieltsLRDose({}, {}, '2027-01-04').none, true);
});

t('Kế hoạch ngày dùng hạn mức tuần: một Part hoặc Passage mỗi ngày, đủ hạn mức thì không có phần sách mà có Luyện đọc', () => {
  const settings = { enabledTracks: C.DEFAULT_ENABLED_TRACKS };
  const mon = C.dailyPlan('2027-01-04', { state: { ielts: lib0() }, settings });
  const s = mon.find(x => x.id === 'ielts');
  assert.strictEqual(s.unit, 'Part');
  assert.strictEqual(s.target, 1);
  assert.strictEqual(s.minutes, 20);
  assert.strictEqual(s.suggestedKind, 'listening');
  assert.ok(s.label.includes('Listening') && s.label.includes('Part'), s.label);
  assert.ok(s.detail.includes('Tiếp theo: Cambridge 10') && s.detail.includes('Tuần này 0/2 Part Listening'), s.detail);
  assert.ok(mon.some(x => x.id === 'ielts_doc'), 'ngày Listening có Luyện đọc');
  assert.strictEqual(C.ieltsMainSkill({ ielts: lib0() }, settings, '2027-01-04'), 'listening');
  // 23/12: nút Làm theo đúng kỹ năng đã ghi ở bước, dù tính lại giữa ngày ra kỹ năng khác; kỹ năng đó hết đề thì mới tính lại
  const withStep = (kind, ielts, unit) => ({ ielts, days: { '2027-01-04': { quests: [Object.assign({}, s, { suggestedKind: kind, unit: unit || 'Part' })] } } });
  assert.strictEqual(C.ieltsTodaySkill(withStep('reading', lib0()), settings, '2027-01-04'), 'reading');
  assert.strictEqual(C.ieltsTodaySkill(withStep('listening', lib0()), settings, '2027-01-04'), 'listening');
  assert.strictEqual(C.ieltsTodaySkill({ ielts: lib0() }, settings, '2027-01-04'), 'listening', 'chưa có kế hoạch thì tính như cũ');
  assert.strictEqual(C.ieltsTodaySkill(withStep('reading', lib0()), settings, '2027-01-05'), C.ieltsMainSkill({ ielts: lib0() }, settings, '2027-01-05'), 'bước của hôm qua không tính');
  const onlyL = Object.assign({}, lib0(), { library: Object.fromEntries(Object.entries(lib0().library).filter(([, x]) => x.skill === 'listening')) });
  assert.strictEqual(C.ieltsTodaySkill(withStep('reading', onlyL), settings, '2027-01-04'), 'listening', 'hết Passage thì sang Listening');
  // Đã đủ cả hai hạn mức (2 Part + 2 Passage) trước thứ Tư: không có bước sách, vẫn có Luyện đọc
  let st = lib0();
  [[0, 'listening'], [1, 'listening'], [0, 'reading'], [1, 'reading']].forEach(([sec, sk], i) => {
    st = C.ieltsRecordAttempt(st, { skill: sk, name: 'Cambridge 10 Test 1', section: sec, answers: { 1: 'a' }, key: { 1: 'a' }, t: i + 1, day: '2027-01-05' }).ielts;
  });
  const wed = C.dailyPlan('2027-01-06', { state: { ielts: st }, settings });
  assert.ok(!wed.some(x => x.id === 'ielts'), 'đủ hạn mức tuần');
  assert.ok(wed.some(x => x.id === 'ielts_doc'));
  const rd = C.dailyPlan('2027-01-05', { state: { ielts: C.ieltsRecordAttempt(lib0(), { skill: 'listening', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'a' }, key: { 1: 'a' }, t: 1, day: '2027-01-04' }).ielts }, settings });
  const rs = rd.find(x => x.id === 'ielts');
  assert.deepStrictEqual([rs.suggestedKind, rs.unit, rs.minutes], ['reading', 'Passage', 30]);
  assert.strictEqual(rd.find(x => x.id === 'ielts_doc').target, 1, 'khổ luyện 20/12: ngày Reading bằng sách vẫn luyện đọc 1 bài');
  assert.strictEqual(wed.find(x => x.id === 'ielts_doc').target, 2, 'ngày không có Passage sách thì 2 bài');
});

t('ieltsLRDose: kho lớn thì hạn mức tăng theo, có ngày dự kiến hết kho, đề không có đáp án không tính', () => {
  const big = n => { const library = {}; for (let i = 1; i <= n; i++) { const id = 'listening:sach-lon-test-' + i; library[id] = { id, skill: 'listening', name: 'Sách lớn Test ' + i, book: 'Sách lớn', testNum: i, audio: ['a', 'b', 'c', 'd'].map(x => i + x + '.mp3') }; } return { library }; };
  const d = C.ieltsLRDose(big(50), {}, '2027-01-04').skills.listening;
  assert.deepStrictEqual([d.total, d.quota, d.capped], [200, 7, false], '200 Part / 32,5 tuần = 6,15, làm tròn lên 7, không bị trần 6 cũ chặn');
  assert.ok(d.finish && d.finish <= '2027-09-30', 'học kịp trước mốc: ' + d.finish);
  // Làm đúng hạn mức từng tuần tới khi hết kho: ngày xong thật khớp ngày dự kiến
  let ie = big(50), last = '', n = 0;
  const k10 = {}; for (let q = 1; q <= 10; q++) k10[q] = 'a';
  for (let w = '2027-01-04'; w <= '2027-09-27'; w = C.addDays(w, 7)) {
    const s = C.ieltsLRDose(ie, {}, w).skills.listening;
    const q = C.ieltsPracticeQueue(ie, 'listening').slice(0, s.quota);
    q.forEach(x => { n++; ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name: x.name, section: x.section, answers: { [x.section * 10 + 1]: 'a' }, key: { [x.section * 10 + 1]: 'a' }, t: n, day: w }).ielts; });
    if (q.length) last = C.addDays(w, 6);
  }
  assert.strictEqual(C.ieltsPracticeQueue(ie, 'listening').length, 0, 'hết kho trước mốc');
  assert.strictEqual(last < '2027-09-30' ? last : '2027-09-30', d.finish);
  const huge = C.ieltsLRDose(big(200), {}, '2027-01-04').skills.listening;
  assert.deepStrictEqual([huge.quota, huge.capped, huge.finish], [14, true, null], 'vượt trần thì báo, không im lặng bỏ phần dư');
  const mix = big(2);
  mix.library['listening:sach-lon-test-2'].noKey = true;
  assert.strictEqual(C.ieltsLRDose(mix, {}, '2027-01-04').skills.listening.total, 4);
  assert.strictEqual(C.ieltsPracticeQueue(mix, 'listening').length, 8, 'vẫn nằm trong kho để tự làm');
});

t('ieltsLRDose: đề cộng đồng nhiều quá mức lịch chứa nổi thì phần dư là làm thêm, không báo trễ; đề sách thì không bao giờ bị bỏ', () => {
  const lib = (n, m, one) => { const library = {}; for (let i = 1; i <= n + m; i++) { const cong = i > n, id = 'listening:bo-' + i; library[id] = Object.assign({ id, skill: 'listening', name: (cong ? 'Cộng đồng Test ' : 'Sách Test ') + i, book: cong ? 'Bộ cộng đồng' : 'Sách', testNum: i, audio: (one && cong ? ['a'] : ['a', 'b', 'c', 'd']).map(x => i + x + '.mp3') }, cong ? { cong: true } : {}); } return C.normalizeIelts({ library }); };
  const k = '2027-01-04', L = (ie, day) => C.ieltsLRDose(ie, {}, day || k).skills.listening;
  // 39 tuần tới 30/09/2027, mỗi tuần tối đa 14 Part: lịch chứa 546 Part
  const a = L(lib(100, 60));
  assert.deepStrictEqual([a.total, a.left, a.over, a.quota], [640, 546, 94, 14]);
  assert.ok(a.finish && a.finish <= '2027-09-30', 'phần trong lịch xong trước mốc: ' + a.finish);
  const w = C.ieltsBankWorkload(lib(100, 60), { today: k }), r = id => w.find(x => x.id === id);
  assert.deepStrictEqual([r('sach-nghe').total, r('them-nghe').total, r('them-nghe').extra], [546, 94, true]);
  const p = C.coveragePlan([{ kind: 'bank', merge: true, id: 'nghe', label: 'Đề Nghe', unit: 'Part', rows: w.filter(x => /-nghe$/.test(x.id)) }], k, {});
  assert.deepStrictEqual([p.late, p.rows[0].total, p.extra.map(x => x.id)], [[], 546, ['them-nghe']]);
  assert.ok(/thêm 94 Part cộng đồng để làm thêm, ngoài lịch/.test(C.ieltsLRDoseText(C.ieltsLRDose(lib(100, 60), {}, k))));
  // Vừa sức thì không có phần dư, chữ cũng không nhắc
  assert.deepStrictEqual([L(lib(50, 20)).over, L(lib(50, 20)).left], [0, 280]);
  assert.ok(!/làm thêm/.test(C.ieltsLRDoseText(C.ieltsLRDose(lib(50, 20), {}, k))));
  // Riêng đề sách đã quá sức: vẫn báo không kịp, chỉ đề cộng đồng ra ngoài lịch
  const b = L(lib(200, 10));
  assert.deepStrictEqual([b.over, b.left, b.finish], [40, 800, null]);
  // Đề cộng đồng chỉ có một file nghe tính là một phần của hạn mức nhưng gồm bốn Part
  const c = L(lib(135, 10, true));
  assert.deepStrictEqual([c.total, c.left, c.over], [550, 546, 16]);
  // Lỡ nhiều tuần thì phần dư tăng dần, tuần đã làm quá trần vẫn tính đủ
  assert.ok(L(lib(100, 60), '2027-06-07').over > a.over);
  let st = lib(1, 5); for (let i = 0; i < 20; i++) { const x = C.ieltsPracticeQueue(st, 'listening')[0]; st = C.ieltsRecordAttempt(st, { skill: 'listening', name: x.name, section: x.section, answers: { [x.section * 10 + 1]: 'a' }, key: { [x.section * 10 + 1]: 'a' }, t: i + 1, day: '2027-09-27' }).ielts; }
  assert.deepStrictEqual([L(st, '2027-09-28').left, L(st, '2027-09-28').over], [0, 4]);
  // Bắt đầu giữa tuần trước 01/01/2027: tuần đầu ít ngày học nên chứa được ít hơn, phần dư vẫn không thành trễ
  const d = L(lib(100, 60), '2026-12-23');
  assert.ok(d.finish && d.finish <= '2027-09-30', 'xong ' + d.finish);
  assert.strictEqual(d.left + d.over, 640);
});

t('ieltsBankWorkload: khối lượng bốn kỹ năng, đếm phần đã làm, đề thi thử và đề không đáp án để riêng', () => {
  const ie = lib0();
  const index = { tests: [{ id: 'x1', skill: 'reading', parts: [{ from: 1, to: 13 }, { from: 14, to: 26 }] }] };
  const row = (list, id) => list.find(x => x.id === id);
  const w0 = C.ieltsBankWorkload(ie, { today: '2027-01-04', index });
  assert.deepStrictEqual([row(w0, 'sach-nghe').total, row(w0, 'sach-doc').total, row(w0, 'tu-soan-doc').total], [48, 36, 2], 'Cambridge 18, 20 để thi thử nên không tính');
  assert.ok(!row(w0, 'khong-dap-an-nghe'));
  w0.forEach(x => ['id', 'label', 'unit', 'total', 'done', 'minPer', 'href'].forEach(f => assert.ok(x[f] !== undefined && x[f] !== '', x.id + ' thiếu ' + f)));
  assert.ok(row(w0, 'sach-nghe').finish <= '2027-09-30' && row(w0, 'sach-nghe').perDay > 0);
  let st = C.ieltsRecordAttempt(ie, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'a' }, key: { 1: 'a' }, t: 1, day: '2027-01-04' }).ielts;
  st = C.ieltsRecordAttempt(st, { skill: 'listening', name: 'Cambridge 10 Test 1', section: 0, answers: { 1: 'a' }, key: { 1: 'a' }, t: 2, day: '2027-01-05' }).ielts;
  assert.strictEqual(row(C.ieltsBankWorkload(st, { today: '2027-01-05' }), 'sach-nghe').done, 1, 'làm lại không đếm hai lần');
  const lib = Object.assign({}, st.library);
  Object.keys(lib).filter(id => lib[id].name === 'Cambridge 10 Test 1').forEach(id => { lib[id] = Object.assign({}, lib[id], { noKey: true }); });
  const nk = C.ieltsBankWorkload(Object.assign({}, st, { library: lib }), { today: '2027-01-05' });
  assert.deepStrictEqual([row(nk, 'sach-nghe').total, row(nk, 'khong-dap-an-nghe').total, row(nk, 'khong-dap-an-nghe').noKey], [44, 4, true]);
  assert.deepStrictEqual(C.ieltsBankWorkload({}, {}), []);
});

t('Đề tự soạn: nằm trong hạn mức tuần, đi trước đề sách, hết mới tới sách', () => {
  const own = { tests: [{ id: 'ts-nghe-9', skill: 'listening', name: 'Đề nghe 9', parts: [{ title: 'A', from: 1, to: 10 }, { title: 'B', from: 11, to: 20 }] }] };
  const ie = lib0(), k = '2027-01-04', bare = C.ieltsLRDose(ie, {}, k).skills.listening;
  assert.deepStrictEqual(bare.own, { total: 0, left: 0, finish: k });
  const run = (st, part, day) => C.normalizeIelts(Object.assign({}, st, { ownRuns: (st.ownRuns || []).concat([{ id: 'r' + part + day, t: Date.parse(day), day, set: 'ts-nghe-9', skill: 'listening', name: 'Đề nghe 9', part, wrong: [], total: 10, raw: 10 }]) }));
  const D = (st, day) => C.ieltsLRDose(st, {}, day || k, '', own);
  const d = D(ie);
  assert.deepStrictEqual([d.skills.listening.total, d.skills.listening.left, d.skills.listening.own.left], [bare.total + 2, bare.left + 2, 2]);
  assert.ok(d.skills.listening.own.finish <= '2027-01-17' && d.skills.listening.own.finish <= d.skills.listening.finish, 'xong trước đề sách: ' + d.skills.listening.own.finish);
  assert.strictEqual(d.skills.reading.total, C.ieltsLRDose(ie, {}, k).skills.reading.total, 'đề nghe không lẫn sang Đọc');
  assert.deepStrictEqual([d.today.skill, d.today.nOwn], ['listening', 1]);
  assert.strictEqual(C.ieltsLRStepLabel(d), 'IELTS Listening: làm 1 Part tự soạn');
  assert.strictEqual(C.ieltsLRStepLabel({ today: { skill: 'reading', n: 2, nOwn: 1, unit: 'Passage' } }), 'IELTS Reading: làm 2 Passage (1 tự soạn, 1 trong sách)');
  assert.strictEqual(C.ieltsLRStepLabel(C.ieltsLRDose(ie, {}, k)), 'IELTS Listening: làm 1 Part trong sách');
  // làm một phần: tính vào tuần đang chạy; làm lại không tính lần hai; lượt cả đề tính đủ các phần
  const one = run(ie, 0, '2027-01-04');
  const a = D(one, '2027-01-05').skills.listening, b = D(run(one, 0, '2027-01-05'), '2027-01-06').skills.listening;
  assert.deepStrictEqual([a.before, a.own.left, a.quota], [1, 1, d.skills.listening.quota]);
  assert.deepStrictEqual([b.before, b.own.left], [1, 1]);
  assert.strictEqual(D(run(ie, null, '2027-01-04'), '2027-01-05').skills.listening.own.left, 0);
  // hai hàng của bảng cộng lại đúng nhịp chung
  const w = C.ieltsBankWorkload(ie, { today: k, index: own }), r = id => w.find(x => x.id === id), L = d.skills.listening;
  assert.deepStrictEqual([r('tu-soan-nghe').total, r('tu-soan-nghe').done, r('tu-soan-nghe').finish, r('sach-nghe').finish], [2, 0, L.own.finish, L.finish]);
  assert.ok(Math.abs(r('tu-soan-nghe').perDay + r('sach-nghe').perDay - L.left / (C.diffDays(k, L.finish) + 1)) < 0.002);
  // nút Làm: bài dở trước, rồi bài tự soạn, rồi đề sách
  C.ieltsSetOwnIndex(own);
  try {
    assert.strictEqual(C.ieltsLRNextHref(ie, 'listening'), '#/ielts/de/lam/ts-nghe-9?part=0');
    assert.strictEqual(C.ieltsLRNextHref(one, 'listening'), '#/ielts/de/lam/ts-nghe-9?part=1');
    assert.strictEqual(C.ieltsLRNextHref(one, 'reading'), '#/ielts/lam/reading');
    const all = run(one, 1, '2027-01-05');
    assert.strictEqual(C.ieltsLRNextHref(all, 'listening'), '#/ielts/lam/listening');
    assert.strictEqual(C.ieltsLRNext(all, 'listening').section, 0);
    assert.strictEqual(C.ieltsLRNextHref(Object.assign({}, one, { ownDraft: { set: 'ts-nghe-9', skill: 'listening', part: null, answers: {} } }), 'reading'), '#/ielts/de/lam/ts-nghe-9');
    const step = C.dailyPlan(k, { state: { ielts: ie }, settings: {} }).find(x => x.id === 'ielts');
    assert.ok(/Đề nghe 9 · Part 1/.test(step.detail) && /chữa từng câu/.test(step.detail), step.detail);
    assert.deepStrictEqual(C.ieltsOwnParts(one, 'listening').map(x => x.day), ['2027-01-04', '']);
    // 23/12: nút mở bài đang dở thì chữ mô tả cũng phải nói bài đó, không nói phần đầu hàng
    const say = more => { const st = Object.assign({}, ie, more); return [C.ieltsLROpenName(st), C.planStepDetail(step, k, { state: { ielts: st }, settings: {} })]; };
    const [n1, t1] = say({ ownDraft: { set: 'ts-nghe-9', skill: 'listening', name: 'Đề nghe 9 · Part 2', part: 1, answers: {} } });
    assert.strictEqual(n1, 'Đề nghe 9 · Part 2');
    assert.ok(/^Đang làm dở: Đề nghe 9 · Part 2, /.test(t1) && !/Tiếp theo/.test(t1) && /Tuần này/.test(t1), t1);
    const [n2, t2] = say({ active: { skill: 'reading', name: 'Cambridge 10 Test 1', section: 1, answers: {} }, ownDraft: { set: 'ts-nghe-9', skill: 'listening', name: 'Đề nghe 9 · Part 2', part: 1, answers: {} } });
    assert.strictEqual(n2, 'Cambridge 10 Test 1 · Passage 2');
    assert.ok(/^Đang làm dở: Cambridge 10 Test 1 · Passage 2, /.test(t2), t2);
    assert.strictEqual(say({ active: { skill: 'listening', name: 'Cambridge 15 Test 1', section: null, answers: {} } })[0], 'Cambridge 15 Test 1');
    assert.strictEqual(say({})[0], '');
  } finally { C.ieltsSetOwnIndex(null); }
  assert.deepStrictEqual(C.ieltsOwnParts(ie, 'listening'), []);
});

// ---------- 22/12: đề chia câu khác thường, một file nghe nhiều Part, sách không có đáp án ----------
const SECQ = [[1, 13], [14, 27], [28, 40]];
function plusBooks(more) {
  const f = 'Bo de/Plus/full.mp3', p = 'Bo de/Plus/p.pdf';
  return [{ name: 'Bo de', pdfs: [{ rel: p }], audios: [{ rel: f }], manifest: { book: 'Bộ đề', tests: [
    { skill: 'listening', name: 'Plus Hai Test 1', testNum: 1, pdf: p, secPages: [8, 10, 12, 14], audio: [f, f, f, f], audioAt: [[10, 400], [410, 800], [810, 1200], [1210, 1700]], key: Array.from({ length: 40 }, (_, i) => 'k' + (i + 1)), types: [[1, 10, 'form'], [11, 40, 'mcq']] },
    { skill: 'listening', name: 'Plus Hai Test 2', testNum: 2, pdf: p, secPages: [38, 40, 42, 44], audio: [f, f, f, f], audioAt: [[1800, 2100], [2110, 2400], [2410, 2700], [2710, 3000]] },
    { skill: 'reading', name: 'Plus Hai Test 1', testNum: 1, pdf: p, secPages: [16, 22, 27], secQ: SECQ, key: { 1: 'A', 27: 'B', 28: ' TRUE ', 41: 'x' }, types: [[1, 13, 'tfng'], [14, 27, 'headings'], [28, 40, 'mcq']], level: [null, { cefr: 'C1' }, null] },
    { skill: 'reading', name: 'Plus Ba Test 1', testNum: 1, pdf: p, secPages: [1, 5, 9], noKey: true, key: ['A'], types: [[1, 40, 'mcq']] },
  ].concat(more || []), ws: [{ ref: 'pt2-t1', name: 'Plus Hai Test 1', pdf: p, page: 33, t2Page: 35, spPage: 36, pageTo: 37 }] } }];
}
const plusLib = () => C.ieltsAutoLibrary(C.normalizeIelts({}), plusBooks()).ielts;

t('ieltsLimitMin: đồng hồ không hết trước khi băng hết', () => {
  const at = [[3346, 3871], [3871, 4335], [4335, 4801], [4801, 5220]];
  assert.strictEqual(C.ieltsLimitMin('listening', 0, at), 9.5, 'Part 8 phút 45 cộng 30 giây, tròn lên nửa phút');
  assert.strictEqual(C.ieltsLimitMin('listening', 3, at), 8);
  assert.strictEqual(C.ieltsLimitMin('listening', null, at), 33.5, 'cả đề: 31 phút 14 giây băng cộng 2 phút soát');
  // Mỗi Part một file: trang đo độ dài băng rồi truyền vào
  assert.strictEqual(C.ieltsLimitMin('listening', null, null, 31.4 * 60), 33.5);
  assert.strictEqual(C.ieltsLimitMin('listening', null, null, 26 * 60), 30, 'băng ngắn thì vẫn 30 phút');
  assert.deepStrictEqual([C.ieltsLimitMin('listening', 3, null, 522), C.ieltsLimitMin('listening', 0, null, NaN), C.ieltsLimitMin('reading', null, null, 9999)], [9.5, 8, 60]);
  assert.strictEqual(C.ieltsLimitMin('listening', 0, null, 1800), 8, 'làm một Part mà file là cả đề thì theo chuẩn');
  const r = C.ieltsRecordAttempt(C.normalizeIelts({}), { skill: 'listening', name: 'Đề X', key: { 1: 'a' }, answers: {}, audioSec: 1884.4 });
  assert.strictEqual(r.attempt.audioSec, 1884);
  assert.strictEqual('audioSec' in C.ieltsRecordAttempt(C.normalizeIelts({}), { skill: 'listening', name: 'Đề X', key: { 1: 'a' } }).attempt, false);
  assert.strictEqual(C.ieltsLimitMin('listening', null, null), 30);
  assert.strictEqual(C.ieltsLimitMin('listening', 1, [at[0], null, null, null]), 8, 'thiếu đoạn thì theo chuẩn');
  assert.deepStrictEqual([C.ieltsLimitMin('reading', 1, at), C.ieltsLimitMin('reading', null)], [20, 60]);
});

t('ieltsSecQ: chỉ nhận cách chia câu đủ, nối nhau 1–40 và khác chuẩn', () => {
  assert.deepStrictEqual(C.ieltsSecQ('reading', SECQ), SECQ);
  assert.strictEqual(C.ieltsSecQ('reading', [[1, 13], [14, 26], [27, 40]]), null, 'trùng chuẩn thì không cần ghi');
  [[[1, 13], [14, 27]], [[1, 13], [15, 27], [28, 40]], [[1, 13], [14, 27], [28, 39]], null, 'x', [[1, 14], [14, 27], [28, 40]]].forEach(x => assert.strictEqual(C.ieltsSecQ('reading', x), null, JSON.stringify(x)));
  assert.deepStrictEqual(C.ieltsSecs('reading', SECQ)[2], ['Passage 3', 28, 40]);
  assert.strictEqual(C.ieltsSecs('reading'), C.IELTS_SKILLS.reading.sections);
  const sp = C.ieltsSectionSpec('reading', 1, SECQ);
  assert.deepStrictEqual([sp.from, sp.to, sp.questions], [14, 27, 14]);
  assert.deepStrictEqual([C.ieltsSectionSpec('reading', 1).from, C.ieltsSectionSpec('reading', 1).to], [14, 26]);
});

t('de.json mới: secQ, audioAt, noKey, level vào Thư viện; đáp án và dạng câu thì không; khai sai thì báo', () => {
  const m = C.ieltsManifestTests(plusBooks([
    { skill: 'reading', name: 'Sai Mot', pdf: 'Bo de/Plus/p.pdf', secQ: [[1, 13], [14, 26], [28, 40]] },
    { skill: 'listening', name: 'Sai Hai', audio: ['Bo de/Plus/full.mp3'], audioAt: [[50, 20]] },
  ]));
  assert.strictEqual(m.errors.length, 2, m.errors.join('\n'));
  const by = (sk, n) => m.tests.find(x => x.skill === sk && x.name === n);
  assert.deepStrictEqual(by('reading', 'Plus Hai Test 1').secQ, SECQ);
  assert.deepStrictEqual(by('listening', 'Plus Hai Test 2').audioAt[0], [1800, 2100]);
  assert.strictEqual(by('reading', 'Plus Ba Test 1').noKey, true);
  assert.ok(!by('reading', 'Plus Hai Test 1').noKey);
  assert.strictEqual(by('reading', 'Plus Hai Test 1').level[1].cefr, 'C1');
  m.tests.forEach(x => assert.ok(x.key === undefined && x.types === undefined, 'đáp án không được vào state.json'));
  assert.deepStrictEqual([m.ws[0].t2Page, m.ws[0].spPage, m.ws[0].pageTo], [35, 36, 37]);
  // Bảng đáp án, dạng câu cho server: theo mã chuẩn; đề ghi noKey thì không có đáp án dù lỡ khai
  const rd = C.ieltsManifestReads([plusBooks()[0].manifest, null, {}]);
  assert.strictEqual(rd.key[C.ieltsCanonTest('listening', 'Plus Hai Test 1')].count, 40);
  assert.deepStrictEqual(rd.key[C.ieltsCanonTest('reading', 'Plus Hai Test 1')].key, { 1: 'A', 27: 'B', 28: 'TRUE' });
  assert.ok(!rd.key[C.ieltsCanonTest('reading', 'Plus Ba Test 1')]);
  const ty = rd.types[C.ieltsCanonTest('reading', 'Plus Hai Test 1')];
  assert.deepStrictEqual([ty.count, ty.types[27], ty.types[28], ty.ranges.length], [40, 'headings', 'mcq', 3]);
});

t('Đề khai lại cách chia câu: chấm đúng theo phiếu đã hiện, không lấy cách chia cũ trong bài đã làm', () => {
  const name = 'Plus Hai Test 1', run = (section, x) => Object.assign({ skill: 'reading', name, section }, x);
  // Passage 1 làm lúc đề còn chia lệch, sau đó đề khai lại về cách chia chuẩn
  const ie = C.ieltsRecordAttempt(plusLib(), run(0, { answers: { 1: 'a' }, key: { 1: 'a' }, secQ: SECQ, missQ: [3], t: 5, day: '2027-01-04' })).ielts;
  assert.deepStrictEqual(C.ieltsSecQOf(ie, 'reading', name), SECQ);
  const id = Object.keys(ie.library).find(k => ie.library[k].skill === 'reading' && ie.library[k].name === name);
  const item = Object.assign({}, ie.library[id]);
  delete item.secQ;
  const std = Object.assign({}, ie, { library: Object.assign({}, ie.library, { [id]: item }) });
  assert.strictEqual(C.ieltsSecQOf(std, 'reading', name), null);
  assert.deepStrictEqual(C.ieltsMissQOf(std, 'reading', name), []);
  assert.deepStrictEqual(C.ieltsSplitOf(std, run(2)), { secQ: null, missQ: [] });
  // Phiếu mở trước khi đề khai lại thì chấm theo đúng phiếu đó, cả hai chiều
  assert.deepStrictEqual(C.ieltsSplitOf(std, run(1, { secQ: SECQ, missQ: [20] })), { secQ: SECQ, missQ: [20] });
  assert.deepStrictEqual(C.ieltsSplitOf(ie, run(1)), { secQ: null, missQ: [] });
  assert.deepStrictEqual(C.ieltsSplitOf(ie, run(null)).secQ, SECQ);
  // Đề đã gỡ khỏi Thư viện thì mới theo bài đã làm
  const gone = Object.assign({}, ie, { library: {} });
  assert.deepStrictEqual([C.ieltsSecQOf(gone, 'reading', name), C.ieltsMissQOf(gone, 'reading', name)], [SECQ, [3]]);
});

t('Đề chia câu lệch: làm Passage 2 có câu 27, kho đếm đúng, làm lại không đụng Passage 3', () => {
  const ie = plusLib();
  const name = 'Plus Hai Test 1';
  assert.deepStrictEqual(C.ieltsSecQOf(ie, 'reading', name), SECQ);
  assert.strictEqual(C.ieltsSecQOf(ie, 'listening', name), null);
  const key = {}; for (let n = 1; n <= 40; n++) key[n] = 'a';
  const part = C.ieltsKeyPart('reading', 1, key, SECQ);
  assert.deepStrictEqual([part.count, !!part.key[27], !!part.key[28]], [14, true, false]);
  const ans = {}; for (let n = 14; n <= 26; n++) ans[n] = 'a';
  const types = {}; for (let n = 14; n <= 27; n++) types[n] = 'headings';
  const r = C.ieltsRecordAttempt(ie, { skill: 'reading', name, section: 1, answers: ans, key: part.key, types, secQ: SECQ, t: 5, day: '2027-01-04' });
  assert.deepStrictEqual([r.attempt.raw, r.attempt.total, r.attempt.secQ], [13, 14, SECQ]);
  assert.deepStrictEqual(C.ieltsAttemptTypeStats(r.ielts, r.attempt).map(x => [x.right, x.total]), [[13, 14]]);
  assert.deepStrictEqual(Object.keys(C.ieltsAttemptKey(r.ielts, r.attempt.id)).length, 14);
  // Lượt làm cả đề nhưng chỉ có đáp án câu 27: thuộc Passage 2, không phải Passage 3
  assert.deepStrictEqual(C.ieltsAttemptSections({ skill: 'reading', total: 1, answers: { 27: 'x' }, wrong: [], secQ: SECQ }), [1]);
  assert.deepStrictEqual(C.ieltsAttemptSections({ skill: 'reading', total: 1, answers: { 27: 'x' }, wrong: [] }), [2]);
  const tc = { [C.ieltsCanonTest('reading', name)]: { types: C.ieltsManifestReads([plusBooks()[0].manifest]).types[C.ieltsCanonTest('reading', name)].types } };
  const rows = C.ieltsBankRows(r.ielts, 'reading', null, tc).filter(x => x.name === name);
  assert.deepStrictEqual(rows.map(x => [x.from, x.to, x.types.join(), x.done]), [[1, 13, 'tfng', false], [14, 27, 'headings', true], [28, 40, 'mcq', false]]);
  assert.deepStrictEqual([rows[1].score.raw, rows[1].score.total, rows[1].level.cefr], [13, 14, 'C1']);
  const q = C.ieltsTypeQueue(r.ielts, 'reading', 'headings', tc).items.find(x => x.name === name);
  assert.deepStrictEqual([q.section, q.count, q.done], [1, 14, true]);
});

t('Một file nghe nhiều Part: tách đủ Part trong kho, đoạn nghe tính đúng, chưa làm hết thì chưa cho chép chính tả', () => {
  let ie = plusLib();
  const f = 'Bo de/Plus/full.mp3';
  const q = C.ieltsPracticeQueue(ie, 'listening');
  assert.deepStrictEqual(q.map(x => x.section), [0, 1, 2, 3, 0, 1, 2, 3]);
  assert.deepStrictEqual(C.ieltsSegPos([410, 800], 500), { pos: 90, len: 390, over: false, before: false });
  assert.strictEqual(C.ieltsSegPos([410, 800], 800).over, true);
  assert.strictEqual(C.ieltsSegPos([410, 800], 10).before, true);
  assert.strictEqual(C.ieltsSegPos(null, 10), null);
  assert.strictEqual(C.ieltsAudioAt([[5, 2], null, 'x']), null);
  assert.deepStrictEqual(C.ieltsAudioAt([[0, 12.34], null, [20, 30]]), [[0, 12.3], null, [20, 30], null]);
  const doSec = (name, s) => { ie = C.ieltsRecordAttempt(ie, { skill: 'listening', name, section: s, answers: {}, key: { [s * 10 + 1]: 'a' }, t: s + 1, day: '2027-01-04' }).ielts; };
  assert.strictEqual(C.ieltsAudioUse(ie, f).use, 'test-first');
  [0, 1, 2, 3].forEach(s => doSec('Plus Hai Test 1', s));
  const u = C.ieltsAudioUse(ie, f);
  assert.strictEqual(u.use, 'test-first', 'Test 2 dùng chung file mà chưa làm');
  assert.ok(u.name.includes('Plus Hai Test 2') && u.href.endsWith('&sec=0'), u.name + ' ' + u.href);
  [0, 1, 2, 3].forEach(s => doSec('Plus Hai Test 2', s));
  assert.strictEqual(C.ieltsAudioUse(ie, f).use, 'done');
  assert.strictEqual(C.ieltsAudioUse(ie, 'podcast.mp3').use, 'free');
});

// ---------- 22/12: sách không kèm đáp án, đáp án tự giải (selfKey) ----------
const SELF_NAME = 'Plus Ba Test 1', SELF_CANON = C.ieltsCanonTest('reading', SELF_NAME);
const selfBooks = more => {
  const b = plusBooks();
  const e = b[0].manifest.tests.find(x => x.name === SELF_NAME);
  delete e.noKey;
  Object.assign(e, { selfKey: true, key: Array.from({ length: 40 }, () => 'A'), selfDoubt: [29, 3, 3, 99, 'x'] }, more || {});
  return b;
};
t('Đáp án tự giải: đủ 40 câu mới nhận, Thư viện ghi rõ là tự giải và câu còn phân vân, server có đáp án', () => {
  const m = C.ieltsManifestTests(selfBooks());
  const e = m.tests.find(x => x.name === SELF_NAME);
  assert.deepStrictEqual([m.errors.length, e.selfKey, e.selfDoubt, e.noKey, e.key], [0, true, [3, 29], undefined, undefined]);
  assert.strictEqual(C.ieltsManifestReads([selfBooks()[0].manifest]).key[SELF_CANON].count, 40);
  const lack = C.ieltsManifestTests(selfBooks({ key: ['A', '', 'C'] }));
  const l = lack.tests.find(x => x.name === SELF_NAME);
  assert.deepStrictEqual([l.selfKey, l.noKey, lack.errors.length], [undefined, true, 1]);
  assert.ok(lack.errors[0].includes('còn thiếu câu 2, 4'), lack.errors[0]);
});
t('Đáp án tự giải thêm sau: mục Thư viện cũ hết "chưa có đáp án", kể cả mục người học sửa tay; đề vào hạn mức luyện', () => {
  const old = plusLib();
  const id = Object.keys(old.library).find(k => old.library[k].name === SELF_NAME);
  assert.strictEqual(old.library[id].noKey, true);
  const a = C.ieltsAutoLibrary(old, selfBooks()).ielts.library[id];
  assert.deepStrictEqual([a.noKey, a.selfKey, a.selfDoubt], [undefined, true, [3, 29]]);
  // Mục sửa tay (không còn cờ auto)
  const hand = C.normalizeIelts(JSON.parse(JSON.stringify(old)));
  delete hand.library[id].auto;
  const h = C.ieltsAutoLibrary(hand, selfBooks()).ielts;
  assert.deepStrictEqual([h.library[id].noKey, h.library[id].selfKey], [undefined, true]);
  // Bỏ đáp án tự giải đi thì về lại như cũ; tự gắn file đáp án thì theo file
  const back = C.ieltsAutoLibrary(h, plusBooks()).ielts.library[id];
  assert.deepStrictEqual([back.noKey, back.selfKey, back.selfDoubt], [true, undefined, undefined]);
  const own = C.normalizeIelts(JSON.parse(JSON.stringify(hand)));
  own.library[id].keyPdf = 'x.pdf'; delete own.library[id].noKey;
  assert.strictEqual(C.ieltsAutoLibrary(own, selfBooks()).ielts.library[id].selfKey, undefined);
  const row = C.ieltsBankRows(h, 'reading', null, {}).filter(x => x.name === SELF_NAME);
  assert.deepStrictEqual(row.map(x => [x.noKey, x.self]), [[false, true], [false, true], [false, true]]);
  assert.ok(C.ieltsTypeQueue(h, 'reading', 'mcq', { [SELF_CANON]: { types: { 1: 'mcq' } } }).items.length, 'chấm được thì đưa vào luyện theo dạng');
});
t('Chấm theo đáp án tự giải: lượt làm ghi keyBy self, bản tự giải sửa sau thì dùng bản mới, câu người học sửa thì giữ', () => {
  const ie = C.ieltsAutoLibrary(C.normalizeIelts({}), selfBooks()).ielts;
  const dec = {}; for (let n = 1; n <= 40; n++) dec[n] = 'A';
  const ans = {}; for (let n = 1; n <= 13; n++) ans[n] = n === 5 ? 'B' : 'A';
  const p0 = C.ieltsSelfKeyPart('reading', 0, null, dec);
  assert.deepStrictEqual([p0.count, p0.ready, p0.self], [13, true, true]);
  const r = C.ieltsRecordAttempt(ie, { skill: 'reading', name: SELF_NAME, section: 0, answers: ans, key: p0.key, keyBy: 'self', t: 9, day: '2027-01-04' });
  const tid = r.attempt.testId;
  assert.deepStrictEqual([r.attempt.keyBy, r.attempt.raw, r.ielts.tests[tid].selfQ.length], ['self', 12, 13]);
  // Người học thấy câu 5 phải là B: sửa rồi chấm lại
  const g = C.ieltsRegrade(r.ielts, r.attempt.id, { key: Object.assign({}, p0.key, { 5: 'B' }), ok: true });
  assert.deepStrictEqual([g.attempt.raw, g.attempt.keyBy, g.ielts.tests[tid].selfQ.includes(5), g.ielts.tests[tid].selfQ.length], [13, 'self', false, 12]);
  // Bản tự giải sửa câu 6 thành C: lượt sau câu 6 theo bản mới, câu 5 theo người học
  const p1 = C.ieltsSelfKeyPart('reading', 0, g.ielts.tests[tid], Object.assign({}, dec, { 6: 'C' }));
  assert.deepStrictEqual([p1.key[5], p1.key[6], p1.self], ['B', 'C', true]);
  const again = C.ieltsRecordAttempt(g.ielts, { skill: 'reading', name: SELF_NAME, section: 0, answers: ans, key: p1.key, keyBy: 'self', t: 10, day: '2027-01-05' });
  assert.deepStrictEqual([again.attempt.raw, again.ielts.tests[tid].selfQ.includes(5)], [12, false]);
  // Người học nhập cả phần bằng đáp án của sách thì hết là đáp án tự giải
  const real = {}; for (let n = 1; n <= 13; n++) real[n] = 'D';
  const mine = C.ieltsRecordAttempt(again.ielts, { skill: 'reading', name: SELF_NAME, section: 0, answers: ans, key: real, t: 11, day: '2027-01-06' });
  assert.deepStrictEqual([mine.attempt.keyBy, mine.ielts.tests[tid].selfQ, C.ieltsSelfKeyPart('reading', 0, mine.ielts.tests[tid], dec).self], [undefined, undefined, false]);
  // Bài làm lúc đề chưa có đáp án, nay chấm theo bản tự giải
  const nk = C.ieltsRecordAttempt(ie, { skill: 'reading', name: SELF_NAME, section: 0, answers: ans, key: {}, noKey: true, t: 12, day: '2027-01-07' });
  const late = C.ieltsRegrade(nk.ielts, nk.attempt.id, { key: p0.key, keyBy: 'self' });
  assert.deepStrictEqual([late.attempt.noKey, late.attempt.keyBy, late.attempt.raw, late.ielts.tests[tid].selfQ.length], [undefined, 'self', 12, 13]);
});

t('Đề không có đáp án: ghi đã làm, không tính điểm, không đè đáp án đã nhớ, có đáp án thì chấm lại được', () => {
  let ie = plusLib();
  const name = 'Plus Ba Test 1';
  const r = C.ieltsRecordAttempt(ie, { skill: 'reading', name, section: 0, answers: { 1: 'b', 2: 'a' }, key: {}, noKey: true, t: 9, day: '2027-01-04' });
  assert.deepStrictEqual([r.attempt.noKey, r.attempt.total, r.attempt.wrong.length, r.ielts.active], [true, 0, 0, null]);
  assert.strictEqual(C.ieltsScoreText(r.attempt), 'đã làm, chưa chấm');
  assert.deepStrictEqual(C.ieltsDoneSections(r.ielts, 'reading')[C.ieltsCanonTest('reading', name)], [0]);
  const s = C.ieltsStats(r.ielts);
  assert.deepStrictEqual([s.count.reading, s.latest.reading, s.byType.length], [1, undefined, 0]);
  const row = C.ieltsBankRows(r.ielts, 'reading', null, {}).filter(x => x.name === name);
  assert.deepStrictEqual(row.map(x => [x.noKey, x.done, x.score]), [[true, true, null], [true, false, null], [true, false, null]]);
  assert.ok(!C.ieltsTypeQueue(ie, 'reading', 'mcq', { [C.ieltsCanonTest('reading', name)]: { types: { 1: 'mcq' } } }).items.length, 'không chấm được thì không đưa vào luyện theo dạng');
  const g = C.ieltsRegrade(r.ielts, r.attempt.id, { key: { 1: 'a', 2: 'a' } });
  assert.deepStrictEqual([g.attempt.noKey, g.attempt.raw, g.attempt.total], [undefined, 1, 2]);
  assert.strictEqual(C.ieltsScoreText(g.attempt), '1/2 câu đúng');
  const again = C.ieltsRecordAttempt(g.ielts, { skill: 'reading', name, section: 0, answers: {}, key: {}, noKey: true, t: 10, day: '2027-01-05' });
  assert.deepStrictEqual(again.ielts.tests[r.attempt.testId].key, { 1: 'a', 2: 'a' });
});

t('ieltsGrade: các câu đổi chỗ được mà đáp án là chữ thì mỗi đáp án tính một lần', () => {
  const k = { 15: 'schools / (local) councils / companies', 16: 'schools / (local) councils / companies', 17: 'schools / (local) councils / companies' };
  const raw = a => C.ieltsGrade('listening', a, k).raw;
  assert.strictEqual(raw({ 15: 'companies', 16: 'Schools', 17: 'councils' }), 3);
  assert.strictEqual(raw({ 15: 'councils', 16: 'local councils', 17: 'schools' }), 2);
  assert.strictEqual(C.ieltsGrade('reading', { 1: 'b', 2: 'B' }, { 1: 'B/D', 2: 'B/D' }).raw, 1);
  assert.strictEqual(C.ieltsGrade('listening', { 1: '2', 2: '2' }, { 1: '2/two', 2: '2/two' }).raw, 2, 'hai cách ghi một số, không phải hai đáp án');
});

t('Sửa cấu hình Thư viện vẫn giữ trang từng phần, cách chia câu, đoạn nghe; đổi file thì bỏ đoạn nghe cũ', () => {
  const ie = plusLib();
  const id = C.ieltsTestId('listening', 'Plus Hai Test 1'), f = 'Bo de/Plus/full.mp3';
  const x = ie.library[id];
  const a = C.ieltsSaveLibraryItem(ie, id, { skill: 'listening', name: x.name, pdf: x.pdf, page: 9, audio: [f, f, f, f] }).library[id];
  assert.deepStrictEqual([a.audioAt, a.secPages], [x.audioAt, x.secPages]);
  const b = C.ieltsAutoLibrary(C.ieltsSaveLibraryItem(ie, id, { skill: 'listening', name: x.name, pdf: x.pdf, audio: ['khac.mp3', '', '', ''] }), plusBooks()).ielts.library[id];
  assert.ok(!b.audioAt, 'file khác thì đoạn nghe cũ không còn đúng');
  const rid = C.ieltsTestId('reading', 'Plus Hai Test 1');
  assert.deepStrictEqual(C.ieltsSaveLibraryItem(ie, rid, { skill: 'reading', name: 'Plus Hai Test 1', pdf: ie.library[rid].pdf, page: 16 }).library[rid].secQ, SECQ);
});

// 22/12: trang Kho đề bốn kỹ năng
const khoSach = () => [
  { name: 'Cambridge 14 Academic', pdfs: ['Test 1 - Reading.pdf', 'Test 1 - Listening.pdf', 'Test 1 - Writing va Speaking.pdf'].map(f => ({ rel: 'Cambridge 14 Academic/' + f, name: f })), audios: [1, 2, 3, 4].map(k => ({ rel: 'Cambridge 14 Academic/Test 1 Part ' + k + '.mp3', name: 'Test 1 Part ' + k + '.mp3' })) },
  { name: 'Cambridge 16 Academic', pdfs: ['Test 1 - Reading.pdf', 'Test 1 - Writing va Speaking.pdf'].map(f => ({ rel: 'Cambridge 16 Academic/' + f, name: f })), audios: [] },
  { name: 'Bo moi', pdfs: [{ rel: 'Bo moi/a.pdf' }, { rel: 'Bo moi/cu.pdf' }], audios: [], manifest: { book: 'Bộ mới', tests: [
    { skill: 'reading', name: 'Practice Tests Plus 3 Test 1', pdf: 'Bo moi/a.pdf', secPages: [5, 9, 13], noKey: true, level: [{ cefr: 'B2', why: 'x' }, null, { cefr: 'C1', why: 'y' }] },
    { skill: 'reading', name: 'Cambridge 5 Test 2', book: 'Cambridge 5', pdf: 'Bo moi/cu.pdf', secPages: [40, 44, 48] },
  ], ws: [
    { ref: 'pt3-t1', name: 'Practice Tests Plus 3 Test 1', pdf: 'Bo moi/a.pdf', page: 20 },
    { ref: 'cu5-t2', name: 'Cambridge 5 Test 2', pdf: 'Bo moi/cu.pdf', page: 52 },
  ] } },
];
t('Kho đề: đếm riêng đề luyện, đề chưa có đáp án, đề để dành thi thử và đề cũ; đề cũ không vào hàng luyện', () => {
  const books = khoSach();
  const m = C.ieltsManifestTests(books);
  assert.deepStrictEqual(m.errors, []);
  const ie = C.ieltsAutoLibrary(C.normalizeIelts({}), books).ielts;
  assert.strictEqual(ie.wsExt.length, 2);
  const s = C.ieltsBankSummary(ie, 'reading', { today: '2026-12-22', settings: {}, books });
  assert.strictEqual(s.total, 6, 'Cambridge 14 Test 1 và Plus 3 Test 1, mỗi đề 3 Passage');
  assert.deepStrictEqual(s.old, { total: 3, done: 0 });
  assert.strictEqual(s.mock.total, 1);
  assert.ok(!C.ieltsPracticeQueue(ie, 'reading').some(x => /Cambridge 5/.test(x.label)));
  const rows = C.ieltsBankRows(ie, 'reading', null, {});
  assert.strictEqual(C.ieltsBankFilter(rows, {}).filter(r => r.old).length, 0);
  assert.strictEqual(C.ieltsBankFilter(rows, { book: 'Cambridge 5' }).length, 3);
  assert.strictEqual(C.ieltsBankFilter(rows, { cefr: 'C1' }).length, 1);
  assert.deepStrictEqual(C.ieltsBankBooks(rows).map(b => [b.book, b.total, b.noKey, b.old]), [['Cambridge 14', 3, false, false], ['Bộ mới', 3, true, false], ['Cambridge 5', 3, false, true]]);
});
t('Kho đề Viết, Nói: mỗi Test một dòng, đề cũ và Cambridge 15+ không vào đề kế tiếp, đếm giống nhau khi chưa quét sách', () => {
  const books = khoSach();
  const ie = C.ieltsAutoLibrary(C.normalizeIelts({}), books).ielts;
  const rows = C.ieltsBankWSRows(ie, 'writing', books, { 'pt3-t1': { w1: { type: 'bar' } } });
  assert.deepStrictEqual(rows.map(r => [r.name, r.use]), [['Cambridge 14 Test 1', 'practice'], ['Practice Tests Plus 3 Test 1', 'practice'], ['Cambridge 16 Test 1', 'mock'], ['Cambridge 5 Test 2', 'old']]);
  assert.strictEqual(rows[1].units[0].note, C.ieltsWType(1, 'bar').label);
  assert.strictEqual(rows[1].units[1].href, '#/ielts/writing/lam?task=2&nguon=sach&de=pt3-t1');
  const s1 = C.ieltsBankSummary(ie, 'writing', { today: '2026-12-22', settings: {}, books });
  const s2 = C.ieltsBankSummary(ie, 'writing', { today: '2026-12-22', settings: {} });
  assert.strictEqual(s1.total, 4);
  assert.strictEqual(s2.total, s1.total);
  assert.strictEqual(s1.old.total, 2);
  const taken = [];
  let st = ie;
  for (let i = 0; i < 5; i++) { const n = C.ieltsBookWSNext(st, 'writing', 2, books); if (!n) break; taken.push(n.name); st = Object.assign({}, st, { writing: st.writing.concat([{ id: 'w' + i, t: i + 1, day: '2026-12-22', task: 2, source: 'book', bookRef: n.ref, prompt: 'p', answer: 'a' }]) }); }
  assert.ok(!taken.some(x => /Cambridge 5|Cambridge 16/.test(x)), taken.join(', '));
  assert.strictEqual(taken.length, 2);
});
t('Mở đề chọn trong Kho đề: nháp trống thì nhường, nháp đã viết hoặc đề tự chép thì giữ', () => {
  const d = (o) => Object.assign({ task: 1, source: 'book', bookRef: 'pt2-t1', answer: '', startedAt: 0, redoOf: null }, o);
  assert.strictEqual(C.ieltsWDraftFor(null, 'cam10-t1', 1), 'tiep');
  assert.strictEqual(C.ieltsWDraftFor(d(), 'pt2-t1', 1), 'tiep');
  assert.strictEqual(C.ieltsWDraftFor(d(), 'pt2-t1', 2), 'doi');
  assert.strictEqual(C.ieltsWDraftFor(d(), 'cam10-t1', 1), 'doi');
  assert.strictEqual(C.ieltsWDraftFor(d({ answer: 'The graph' }), 'cam10-t1', 1), 'giu');
  assert.strictEqual(C.ieltsWDraftFor(d({ startedAt: 5 }), 'cam10-t1', 1), 'giu');
  assert.strictEqual(C.ieltsWDraftFor(d({ bookRef: undefined }), 'cam10-t1', 1), 'giu');
});
t('ieltsPartPages: đúng trang của một Passage, không khai thì lấy cả đề', () => {
  const lib = { secPages: [73, 78, 81] };
  assert.deepStrictEqual(C.ieltsPartPages(lib, 'reading', 1), { page: 73, pageTo: 78 });
  assert.deepStrictEqual(C.ieltsPartPages(lib, 'reading', 2), { page: 78, pageTo: 81 });
  assert.deepStrictEqual(C.ieltsPartPages(lib, 'reading', 3), { page: 81, pageTo: 86 });
  assert.deepStrictEqual(C.ieltsPartPages({ page: 1 }, 'reading', 2), C.ieltsTypesPages({ page: 1 }, 'reading'));
});

// 23/12/2026: đề cộng đồng (các bộ Vol) và phần trùng với đề khác
const volBooks = () => [{ name: 'Vol', pdfs: ['a.pdf', 'b.pdf', 'c.pdf'].map(f => ({ rel: 'Vol/' + f })), audios: [1, 2, 3, 4].map(k => ({ rel: 'Vol/' + k + '.mp3' })),
  manifest: C.ieltsMergeManifests([
    { file: 'de-doc.json', data: { book: 'A Vol cộng đồng', src: 'cong-dong', tests: [
      { skill: 'reading', name: 'A Vol 1 Test 1', testNum: 1, pdf: 'Vol/a.pdf', secPages: [1, 4, 7], dupOf: ['', 'Z Sách Test 1 Passage 2', ''], key: Array(40).fill('A') },
      { skill: 'reading', name: 'A Vol 1 Test 2', testNum: 2, pdf: 'Vol/b.pdf', secPages: [1, 4, 7], dupOf: ['x', 'y', 'z'] }] } },
    { file: 'de.json', data: { book: 'Z Sách có nguồn', tests: [{ skill: 'reading', name: 'Z Sách Test 1', testNum: 1, pdf: 'Vol/c.pdf', secPages: [1, 4, 7] }], ws: [{ ref: 'z-t1', name: 'Z Sách Test 1', pdf: 'Vol/c.pdf', page: 9 }] } },
    { file: 'de-viet.json', data: { book: 'A Vol cộng đồng', src: 'cong-dong', ws: [{ ref: 'a-t1', name: 'A Vol 1 Test 1', pdf: 'Vol/a.pdf', page: 9 }] } },
  ]) }];
t('đề cộng đồng xếp sau sách có nguồn dù tên đứng trước; phần trùng không giao, trùng cả ba thì bỏ đề', () => {
  const ie = C.ieltsAutoLibrary(C.normalizeIelts({}), volBooks()).ielts;
  assert.deepStrictEqual(C.ieltsPracticeTests(ie, 'reading').map(x => [x.name, !!x.cong]), [['Z Sách Test 1', false], ['A Vol 1 Test 1', true]]);
  assert.deepStrictEqual(C.ieltsPracticeQueue(ie, 'reading').map(x => x.label), ['Z Sách Test 1 · Passage 1', 'Z Sách Test 1 · Passage 2', 'Z Sách Test 1 · Passage 3', 'A Vol 1 Test 1 · Passage 1', 'A Vol 1 Test 1 · Passage 3']);
  const rows = C.ieltsBankRows(ie, 'reading', null, {});
  assert.deepStrictEqual(rows.map(r => r.cong), [false, false, false, true, true]);
  assert.deepStrictEqual(C.ieltsBankBooks(rows).map(b => [b.book, b.cong]), [['Z Sách có nguồn', false], ['A Vol cộng đồng', true]]);
  assert.deepStrictEqual(C.ieltsBookWSList(ie, 'writing', volBooks()).map(x => x.ref), ['z-t1', 'a-t1']);
  assert.strictEqual(C.ieltsAutoLibrary(ie, volBooks()).updated, 0, 'quét lại không đổi gì');
});
t('đề đã nạp vào kho rồi mới khai trùng cả ba bài: chưa làm thì bỏ khỏi kho, đã làm thì giữ để xem lại bài', () => {
  const truoc = volBooks();
  truoc[0].manifest.tests.forEach(x => { delete x.dupOf; });
  const ie = C.ieltsAutoLibrary(C.normalizeIelts({}), truoc).ielts, id = C.ieltsTestId('reading', 'A Vol 1 Test 2');
  assert.ok(ie.library[id]);
  const r = C.ieltsAutoLibrary(ie, volBooks());
  assert.ok(!r.ielts.library[id]);
  assert.ok(r.updated > 0, 'có đổi thì web mới lưu');
  assert.strictEqual(C.ieltsAutoLibrary(r.ielts, volBooks()).updated, 0);
  const lam = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'A Vol 1 Test 2', section: 0, answers: { 1: 'A' }, key: { 1: 'A' }, t: 1000 }).ielts;
  assert.ok(C.ieltsAutoLibrary(lam, volBooks()).ielts.library[id]);
  assert.ok(C.ieltsAutoLibrary(Object.assign({}, ie, { active: { skill: 'reading', name: 'A Vol 1 Test 2', answers: {} } }), volBooks()).ielts.library[id]);
  const sua = Object.assign({}, ie, { library: Object.assign({}, ie.library, { [id]: Object.assign({}, ie.library[id], { auto: false }) }) });
  assert.ok(C.ieltsAutoLibrary(sua, volBooks()).ielts.library[id]);
});
t('keyNotes trong de.json: lấy ghi chú của đúng đề, đúng kỹ năng; bỏ dòng trống, mỗi câu tối đa 400 ký tự', () => {
  const books = [{ name: 'Không khai đề' }, { name: 'Bộ A', manifest: { tests: [
    { skill: 'reading', name: 'Bộ A Vol 2 Test 1', keyNotes: [' Câu 23–24: file đáp án ghi C và D, web chấm B và C. ', '', 5, 'x'.repeat(500)] },
    { skill: 'listening', name: 'Bộ A Vol 2 Test 1', keyNotes: ['ghi chú bài nghe'] },
    { skill: 'reading', name: 'Bộ A Vol 2 Test 2' }, null, { skill: 'reading', name: 'Bộ A Vol 2 Test 3', keyNotes: 'không phải mảng' }] } }];
  assert.deepStrictEqual(C.ieltsManifestKeyNotes(books, 'reading', 'bộ a vol 2 test 1'), ['Câu 23–24: file đáp án ghi C và D, web chấm B và C.', 'x'.repeat(400)]);
  assert.deepStrictEqual(C.ieltsManifestKeyNotes(books, 'listening', 'Bộ A Vol 2 Test 1'), ['ghi chú bài nghe']);
  assert.deepStrictEqual(C.ieltsManifestKeyNotes(books, 'reading', 'Bộ A Vol 2 Test 2'), []);
  assert.deepStrictEqual(C.ieltsManifestKeyNotes(books, 'reading', 'Bộ A Vol 2 Test 3'), []);
  assert.deepStrictEqual(C.ieltsManifestKeyNotes(null, 'reading', 'Bộ A Vol 2 Test 1'), []);
});
t('đề cộng đồng: trang kết quả nhắc band chỉ để tham khảo, danh sách bài đã làm ghi rõ', () => {
  const a = { skill: 'reading', raw: 30, total: 40, band: 7, bookBand: null, cong: true };
  assert.ok(/tham khảo, không tính vào band gần nhất/.test(C.ieltsCongNote(a)));
  assert.ok(C.ieltsCongNote(Object.assign({}, a, { raw: 3, band: null })), 'dưới mốc band 5 trang vẫn ghi "< 5.0" nên vẫn phải nhắc');
  assert.strictEqual(C.ieltsCongNote(Object.assign({}, a, { cong: undefined })), '');
  assert.strictEqual(C.ieltsCongNote(Object.assign({}, a, { raw: 10, total: 13, band: null })), '', 'luyện một phần thì chưa có band để nhắc');
  assert.strictEqual(C.ieltsCongNote(Object.assign({}, a, { noKey: true })), '');
  assert.strictEqual(C.ieltsScoreText(a), '30/40 câu đúng · band tham khảo');
  assert.strictEqual(C.ieltsScoreText(Object.assign({}, a, { cong: undefined })), '30/40 câu đúng');
  assert.strictEqual(C.ieltsScoreText(Object.assign({}, a, { raw: 10, total: 13, band: null })), '10/13 câu đúng');
});
t('làm trọn đề cộng đồng: có điểm, có band tham khảo, nhưng không thành band gần nhất hay bài đầu vào', () => {
  const all = n => Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, i < n ? 'A' : 'B']));
  const key = all(40);
  let ie = C.ieltsRecordAttempt(C.normalizeIelts({}), { skill: 'reading', name: 'Z Sách Test 1', answers: all(30), key, t: 1000 }).ielts;
  const was = C.ieltsBandNow(ie, 'reading').band;
  const r = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'A Vol 1 Test 1', answers: all(39), key, t: 2000, cong: true });
  ie = r.ielts;
  assert.ok(C.ieltsAttemptBand(r.attempt) > was);
  assert.strictEqual(C.ieltsBandNow(ie, 'reading').band, was);
  assert.strictEqual(C.ieltsBandHistory(ie).reading.length, 1);
  assert.strictEqual(C.ieltsDiagnostic({ attempts: [r.attempt] }).reading, null);
  assert.strictEqual(C.normalizeIelts(ie).attempts[1].cong, true);
});
t('Đáp án có phân số: "2 1/2 hours" là hai tiếng rưỡi, dấu / của phân số không tách thành hai đáp án (23/12)', () => {
  const k = '2½ hours / 2.5 hours / two and a half hours / 2 1/2 hours';
  ['2 1/2 hours', '2½ hours', '2 ½ hours', '2.5 hours', 'two and a half hours'].forEach(g => assert.ok(C.ieltsAnswerOk(g, k), g));
  ['2 hours', '2 1', '2 2 hours', '1/2 hours', '1/2'].forEach(g => assert.ok(!C.ieltsAnswerOk(g, k), 'nhận nhầm ' + g));
  assert.ok(C.ieltsAnswerOk('1/4', 'a quarter / ¼') && C.ieltsAnswerOk('¼', '1/4') && !C.ieltsAnswerOk('4', '1/4') && !C.ieltsAnswerOk('1', '1/4'));
  assert.ok(C.ieltsAnswerOk('24/7', '24/7') && !C.ieltsAnswerOk('24', '24/7'));
  // dấu / ngăn các đáp án vẫn như cũ
  assert.ok(C.ieltsAnswerOk('9:30', '9.30/9:30') && C.ieltsAnswerOk('4 sides', '4/four sides') && C.ieltsAnswerOk('four sides', '4/four sides') && C.ieltsAnswerOk('B', 'B/D'));
});
t('giờ, đơn vị, số nghìn viết khác kiểu sách vẫn đúng; số khác thì vẫn sai', () => {
  const ok = (g, k) => assert.ok(C.ieltsAnswerOk(g, k), g + ' với ' + k), no = (g, k) => assert.ok(!C.ieltsAnswerOk(g, k), g + ' với ' + k);
  [['9:30', '9.30'], ['9.30', '9:30'], ['9.30pm', '9.30 pm'], ['9:30 p.m.', '9.30 (pm)'], ['29cm', '29 cm'], ['29 cm', '29cm'], ['50 %', '50%'], ['800 km', '800km'],
    ['60000 people', '60,000 people'], ['1200', '1,200'], ['3 30', '3 30']].forEach(x => ok(x[0], x[1]));
  [['9:30', '9.13'], ['9.30 am', '9.30 pm'], ['29 mm', '29 cm'], ['2 people', '2'], ['1,20', '120'], ['3 metres', '3 m'], ['30', '9.30']].forEach(x => no(x[0], x[1]));
});
// 23/12: vài đề cộng đồng có bản in bị mất câu (missQ), hoặc chỉ dùng một phần của đề (dupOf, trang 0)
const matBooks = more => [{ name: 'Bộ A', pdfs: [{ rel: 'Bộ A/1.pdf' }], audios: [], manifest: { src: 'cong-dong', tests: [Object.assign({ skill: 'reading', name: 'A Vol 6 Test 5', testNum: 5, pdf: 'Bộ A/1.pdf',
  secPages: [1, 5, 9], selfKey: true, key: Array.from({ length: 40 }, (_, i) => ([24, 25, 26].includes(i + 1) ? '' : 'A')), types: [[1, 23, 'mcq'], [27, 40, 'mcq']], missQ: [24, 25, 26] }, more)] } }];
t('missQ: đề vẫn chấm được bằng đáp án tự giải, phần có câu mất chỉ tính các câu còn lại', () => {
  const m = C.ieltsManifestTests(matBooks());
  assert.deepStrictEqual(m.errors, []);
  assert.deepStrictEqual([m.tests[0].selfKey, m.tests[0].noKey, m.tests[0].missQ], [true, undefined, [24, 25, 26]]);
  assert.deepStrictEqual(C.ieltsManifestTests(matBooks({ missQ: [24, 25] })).errors.length, 1, 'còn câu trống không khai mất thì vẫn báo');
  const s = C.ieltsSectionSpec('reading', 1, null, [24, 25, 26]), all = C.ieltsSectionSpec('reading', null, null, [24, 25, 26]);
  assert.deepStrictEqual([s.from, s.to, s.questions, s.miss], [14, 26, 10, [24, 25, 26]]);
  assert.deepStrictEqual([all.questions, C.ieltsSectionSpec('reading', 0, null, [24]).questions, C.ieltsSectionSpec('reading', 1).miss], [37, 13, []]);
  const key = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 14, 'A']));
  assert.strictEqual(C.ieltsKeyPart('reading', 1, key).ready, false);
  assert.deepStrictEqual(C.ieltsKeyPart('reading', 1, key, null, [24, 25, 26]), { key, miss: [], ready: true, count: 10 });
  assert.strictEqual(C.ieltsSelfKeyPart('reading', 1, null, key, null, [24, 25, 26]).ready, true);
});
t('missQ: lưu theo bài làm, kho đề hiện đúng số câu, làm trọn đề không quy ra band', () => {
  let ie = C.ieltsAutoLibrary(C.normalizeIelts({}), matBooks()).ielts;
  assert.deepStrictEqual(C.ieltsMissQOf(ie, 'reading', 'a vol 6 test 5'), [24, 25, 26]);
  assert.deepStrictEqual(C.ieltsMissQOf(ie, 'reading', 'Đề khác'), []);
  const key = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 'A']).filter(x => ![24, 25, 26].includes(x[0])));
  const p2 = Object.fromEntries(Object.entries(key).filter(([n]) => n >= 14 && n <= 26));
  const r = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'A Vol 6 Test 5', section: 1, answers: Object.assign({}, p2, { 14: 'B' }), key: p2, t: 1000, missQ: [24, 25, 26], cong: true });
  assert.deepStrictEqual([r.attempt.raw, r.attempt.total, r.attempt.missQ], [9, 10, [24, 25, 26]]);
  const row = C.ieltsBankRows(r.ielts, 'reading', null, {}).find(x => x.name === 'A Vol 6 Test 5' && x.part === 1);
  assert.deepStrictEqual([row.score.raw, row.score.total], [9, 10]);
  assert.deepStrictEqual(Object.keys(C.ieltsAttemptKey(r.ielts, r.attempt.id)).map(Number), [14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  const full = C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'A Vol 6 Test 5', answers: key, key, t: 2000, missQ: [24, 25, 26] }).attempt;
  assert.deepStrictEqual([full.raw, full.total, full.band, C.ieltsRecordAttempt(ie, { skill: 'reading', name: 'B', answers: {}, key: { 1: 'A' }, t: 3000 }).attempt.missQ], [37, 37, null, undefined]);
});
t('đáp án tự giải: phần trùng đề hay sách thiếu trang thì không đòi đáp án phần đó', () => {
  const key = Array.from({ length: 40 }, (_, i) => (i < 13 ? 'A' : ''));
  assert.deepStrictEqual(C.ieltsManifestTests(matBooks({ key, missQ: undefined, secPages: [1, 0, 0] })).errors, []);
  assert.deepStrictEqual(C.ieltsManifestTests(matBooks({ key, missQ: undefined, dupOf: ['', 'B Test 1', 'B Test 2'] })).tests[0].selfKey, true);
  assert.strictEqual(C.ieltsManifestTests(matBooks({ key, missQ: undefined, dupOf: ['', 'B Test 1', ''] })).tests[0].noKey, true);
});

t('ghi chú đáp án: làm riêng một Part thì chỉ hiện ghi chú của câu trong Part đó', () => {
  const n = ['Câu 4: a', 'Câu 19–21: b', 'Câu 33, 38: c', 'File đáp án thiếu trang 2'];
  const f = (sec, sk, q) => C.ieltsNotesOfPart(n, sk || 'listening', sec, q).map(x => n.indexOf(x));
  assert.deepStrictEqual([f(0), f(1), f(2), f(3)], [[0, 3], [1, 3], [1, 3], [2, 3]]);
  assert.deepStrictEqual([f(null), f(undefined), f('')], [[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3]]);
  assert.deepStrictEqual(f(1, 'reading', [[1, 13], [14, 20], [21, 40]]), [1, 3]);
  assert.deepStrictEqual(C.ieltsNotesOfPart(null, 'listening', 1), []);
});

console.log((process.exitCode ? '✗ ' : '✓ ') + pass + ' test kho đề IELTS');
