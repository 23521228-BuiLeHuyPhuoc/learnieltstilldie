/* Kiểm tra logic thuần Xưởng Thuật toán C++ (js/core.js) và cấu trúc curriculum/lessons đã build. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.stack || e)); }
}

const sampleCurriculum = {
  parts: [
    { id: 'core', title: 'Phần 1' },
    { id: 'ds', title: 'Phần 2' },
  ],
  chapters: [
    {
      id: 'c01',
      part: 'core',
      title: 'Chương 1',
      ready: true,
      project: { id: 'c01-project', title: 'Project 1' },
      lessons: [
        { id: 'c01-l01', title: 'Bài 1', minutes: 20, goals: ['G1'], concepts: ['big-o', 'vector'] },
        { id: 'c01-l02', title: 'Bài 2', minutes: 25, prereq: ['c01-l01'], concepts: ['two-pointers'] },
      ],
    },
    {
      id: 'c02',
      part: 'ds',
      title: 'Chương 2',
      ready: true,
      project: { id: 'c02-project', title: 'Project 2' },
      lessons: [
        { id: 'c02-l01', title: 'Bài 3', minutes: 25, prereq: ['c01-l02'], concepts: ['hash-map'] },
      ],
    },
  ],
};

const fullL1 = {
  id: 'c01-l01',
  title: 'Bài 1',
  concepts: ['big-o', 'vector'],
  exercises: [
    { id: 'c01-l01-e1', difficulty: 'easy', level: 1, title: 'Ex1' },
    { id: 'c01-l01-e2', difficulty: 'medium', level: 2, title: 'Ex2' },
    { id: 'c01-l01-e3', difficulty: 'medium', level: 3, extra: true, title: 'Extra' },
  ],
  quiz: [{ q: 'q1' }, { q: 'q2' }],
};

t('normalizeCppAlgoLab và kiểm tra mã id/hasMain', () => {
  const b = C.blankCppAlgoLab();
  assert.deepStrictEqual(Object.keys(b).sort(), ['days', 'drafts', 'exercises', 'lessons', 'quiz', 'reviews']);
  const norm = C.normalizeCppAlgoLab({
    lessons: { 'c01-l01': 'done' },
    exercises: { 'c01-l01-e1': { status: 'solved', attempts: 2, hintsShown: 1, sawSolution: false } },
    quiz: { 'c01-l01': { correct: 1, total: 2, wrong: [1] } },
    reviews: { 'c01-l01-e1': { praise_vi: 'Hay', time_complexity: 'O(n)' } },
    drafts: { 'c01-l01-e1': 'code', x: 123 },
    days: ['2026-12-05', 'invalid-date', '2026-12-01', '2026-12-05'],
  });
  assert.strictEqual(norm.lessons['c01-l01'], 'done');
  assert.strictEqual(norm.exercises['c01-l01-e1'].attempts, 2);
  assert.deepStrictEqual(norm.quiz['c01-l01'].wrong, [1]);
  assert.strictEqual(norm.reviews['c01-l01-e1'].praise_vi, 'Hay');
  assert.strictEqual(norm.drafts['c01-l01-e1'], 'code');
  assert.strictEqual(norm.drafts.x, undefined);
  assert.deepStrictEqual(norm.days, ['2026-12-01', '2026-12-05']);

  assert.ok(C.cppAlgoIsChapterId('c01') && C.cppAlgoIsChapterId('c10'));
  assert.ok(!C.cppAlgoIsChapterId('x01') && !C.cppAlgoIsChapterId('c1'));
  assert.strictEqual(C.cppAlgoChapterIdOf('c09-l03'), 'c09');
  assert.ok(C.cppAlgoIsExerciseId('c09-l03-e2') && C.cppAlgoIsExerciseId('c09-project') && !C.cppAlgoIsExerciseId('c09-l03'));
  assert.ok(C.cppAlgoIsVariantId('c09-l03-e2-bt1'));
  assert.strictEqual(C.cppAlgoVariantBaseId('c09-l03-e2-bt1'), 'c09-l03-e2');
  assert.strictEqual(C.cppAlgoChapterLabel('c10'), 'Chương 10');

  assert.ok(C.cppAlgoHasMain('int main() {\n return 0;\n}'));
  assert.ok(!C.cppAlgoHasMain('// int main() {}\nint mainHelper(int x) { return x; }'));
});

t('ghi nhận bài tập, quiz, hoàn thành bài (extra không chặn), SRS và thống kê', () => {
  let lab = C.blankCppAlgoLab();
  lab = C.cppAlgoSyncLessonStatus(lab, fullL1, { markStarted: true, today: '2026-12-01' }).cppAlgoLab;
  assert.strictEqual(C.cppAlgoLessonStatus('c01-l01', lab, fullL1), 'in_progress');

  // Lần đầu sai 2 lần ở e1, đạt sau khi tự sửa -> SRS chất lượng vừa
  lab = C.cppAlgoRecordExerciseResult(lab, 'c01-l01-e1', { accepted: false, now: 1000, today: '2026-12-01' }).cppAlgoLab;
  const r1 = C.cppAlgoRecordExerciseResult(lab, 'c01-l01-e1', { accepted: true, now: 2000, today: '2026-12-01' });
  lab = r1.cppAlgoLab;
  assert.strictEqual(r1.firstSolve, true);
  assert.strictEqual(C.cppAlgoIsExerciseDone(lab.exercises['c01-l01-e1']), true);
  assert.ok(C.cppAlgoSrsOf(lab.exercises['c01-l01-e1']).last >= 3);

  // Giải e2 (đủ 2/2 bài bắt buộc, chưa làm extra e3) và làm quiz sai câu 1
  lab = C.cppAlgoRecordExerciseResult(lab, 'c01-l01-e2', { accepted: true, now: 3000, today: '2026-12-01' }).cppAlgoLab;
  lab = C.cppAlgoRecordQuizResult(lab, 'c01-l01', [1], 2, { today: '2026-12-01' }).cppAlgoLab;
  const syncDone = C.cppAlgoSyncLessonStatus(lab, fullL1, { today: '2026-12-01' });
  lab = syncDone.cppAlgoLab;
  assert.strictEqual(syncDone.justDone, true);
  assert.strictEqual(C.cppAlgoLessonStatus('c01-l01', lab, fullL1), 'done');

  const stats = C.cppAlgoLabStats(sampleCurriculum, lab, '2026-12-01', { c01: { lessons: [fullL1] } });
  assert.strictEqual(stats.doneLessons, 1);
  assert.strictEqual(stats.readyLessons, 3);
  assert.strictEqual(stats.wrongQuizCount, 1);
  assert.strictEqual(stats.conceptsCount, 2);
  assert.strictEqual(stats.streak.count, 1);

  assert.strictEqual(C.cppAlgoNextLesson(sampleCurriculum, lab).id, 'c01-l02');
  assert.strictEqual(C.cppAlgoNextAfterLesson(sampleCurriculum, 'c01-l02').href, '#/thuat-toan/project/c01');
  assert.strictEqual(C.cppAlgoUnmetPrereqs({ id: 'c01-l02', prereq: ['c01-l01'] }, sampleCurriculum, lab).length, 0);
  assert.strictEqual(C.cppAlgoUnmetPrereqs({ id: 'c02-l01', prereq: ['c01-l02'] }, sampleCurriculum, lab).length, 1);
  assert.deepStrictEqual(C.cppAlgoConceptsForReview(sampleCurriculum, lab, 'c01-l02'), ['big-o', 'vector', 'two-pointers']);
});

t('danh sách ôn tập SRS, tìm bài anh em cùng bài và lên hộp khi ôn đạt', () => {
  let lab = C.blankCppAlgoLab();
  // Đã xem lời giải bài e1 rồi giải đạt -> vào hộp 1 (can-on-lai / đến hạn)
  lab.exercises['c01-l01-e1'] = { status: 'solved', attempts: 4, hintsShown: 3, sawSolution: true, solvedAt: 1000 };
  lab = C.cppAlgoRecordExerciseResult(lab, 'c01-l01-e1', { accepted: true, now: 2000, today: '2026-11-20' }).cppAlgoLab;
  lab = C.cppAlgoRecordQuizResult(lab, 'c01-l01', [0], 2, { today: '2026-11-20' }).cppAlgoLab;

  const rl = C.cppAlgoReviewList(lab, { 'c01-l01': { title: 'Bài 1', chapterId: 'c01' } }, '2026-12-05');
  assert.ok(rl.some(x => x.type === 'exercise' && x.id === 'c01-l01-e1'));
  assert.ok(rl.some(x => x.type === 'quiz' && x.lessonId === 'c01-l01'));

  const sib = C.cppAlgoReviewSibling(fullL1.exercises, lab, 'c01-l01-e1');
  assert.strictEqual(sib.id, 'c01-l01-e2');

  const beforeBox = C.cppAlgoSrsOf(lab.exercises['c01-l01-e1']).box;
  lab = C.cppAlgoRecordReview(lab, 'c01-l01-e1', 4, '2026-12-05');
  assert.ok(C.cppAlgoSrsOf(lab.exercises['c01-l01-e1']).box >= beforeBox + 1);
  assert.strictEqual(C.cppAlgoSrsOf(lab.exercises['c01-l01-e1']).day, '2026-12-05');
});

t('tích hợp điều hướng và kế hoạch ôn tập (planReviewCounts / planReviewParts)', () => {
  let lab = C.blankCppAlgoLab();
  lab.exercises['c01-l01-e1'] = {
    status: 'solved', attempts: 1, solvedAt: 1000,
    srs: { box: 1, due: '2026-12-01', last: 2, day: '2026-11-30' },
  };
  const state = {
    dsa: {}, kotlinLab: C.blankKotlinLab(), cppAlgoLab: lab, attempts: [], concepts: {}, flows: {}, rnQuiz: {},
    studyPlan: Object.assign(C.blankStudyPlan(), { dsa: '2026-11-01', toeic: '2026-11-01', kotlin: '2026-11-01' }),
  };
  const ctx = {
    vocab: [], state,
    settings: { toeicDate: '2026-12-25', enabledTracks: C.DEFAULT_ENABLED_TRACKS },
    cppAlgoCurriculum: sampleCurriculum,
    today: '2026-12-05',
  };
  const rc = C.planReviewCounts(ctx, '2026-12-05');
  assert.strictEqual(rc.cppAlgo, 1);
  assert.ok(rc.total >= 1);
  assert.ok(C.planReviewParts(rc).includes('Thuật toán C++ 1'));

  const ctxOff = {
    vocab: [], state,
    settings: { toeicDate: '2026-12-25', enabledTracks: Object.assign({}, C.DEFAULT_ENABLED_TRACKS, { dsa: false }) },
    cppAlgoCurriculum: sampleCurriculum,
    today: '2026-12-05',
  };
  assert.strictEqual(C.planReviewCounts(ctxOff, '2026-12-05').cppAlgo, 0);

  assert.strictEqual(C.resolveNextRoute('thuat-toan', { cppAlgoCurriculum: sampleCurriculum, cppAlgoLab: C.blankCppAlgoLab() }), '#/thuat-toan/bai/c01-l01');
});

t('dữ liệu build data/cpp-algo/curriculum.json & 10 file lessons đủ bài Easy -> Medium và không còn raw LaTeX', () => {
  const curPath = path.join(__dirname, '..', 'data', 'cpp-algo', 'curriculum.json');
  assert.ok(fs.existsSync(curPath), 'Thiếu data/cpp-algo/curriculum.json — hãy chạy node scripts/build-cpp-algo.js');
  const cur = JSON.parse(fs.readFileSync(curPath, 'utf8'));
  assert.strictEqual(cur.parts.length, 3);
  assert.strictEqual(cur.chapters.length, 10);
  let totalLessons = 0, easyCount = 0, medCount = 0, quizCount = 0;
  for (const ch of cur.chapters) {
    assert.strictEqual(ch.ready, true, ch.id + ' phải ready');
    totalLessons += (ch.lessons || []).length;
    const lp = path.join(__dirname, '..', 'data', 'cpp-algo', 'lessons', ch.id + '.json');
    assert.ok(fs.existsSync(lp), 'Thiếu ' + lp);
    const chData = JSON.parse(fs.readFileSync(lp, 'utf8'));
    assert.ok(chData.project && chData.project.id === ch.id + '-project');
    assert.strictEqual(chData.project.difficulty, 'medium');
    assert.notStrictEqual(chData.project.extra, true, chData.project.id + ' là bài chốt chương nên phải bắt buộc');
    medCount++;
    for (const l of chData.lessons || []) {
      assert.ok(Array.isArray(l.exercises) && l.exercises.length >= 5, l.id + ' phải có ít nhất 5 bài tập');
      assert.ok(Array.isArray(l.quiz) && l.quiz.length >= 3, l.id + ' phải có ít nhất 3 quiz');
      quizCount += l.quiz.length;
      for (const ex of l.exercises) {
        if (ex.difficulty === 'medium') medCount++;
        else if (ex.difficulty === 'easy') {
          assert.notStrictEqual(ex.extra, true, ex.id + ' là bài easy nên phải bắt buộc (không extra)');
          easyCount++;
        } else {
          assert.fail(ex.id + ' difficulty không hợp lệ: ' + ex.difficulty);
        }
      }
      if (l.id === 'c01-l04') {
        assert.strictEqual(l.exercises.length, 9, 'c01-l04 phải có đủ 9 bài set/multiset/map');
        const easyMandatory = l.exercises.filter(e => e.difficulty === 'easy' && !e.extra);
        const medExtra = l.exercises.filter(e => e.difficulty === 'medium' && e.extra === true);
        assert.strictEqual(easyMandatory.length, 5, 'c01-l04 phải có 5 bài easy bắt buộc');
        assert.strictEqual(medExtra.length, 4, 'c01-l04 phải có 4 bài medium luyện thêm');
      }
      if (l.id === 'c06-l01') {
        // 8 bài Khởi động (e9–e16) đứng đầu danh sách: easy, M1, bắt buộc, trước bài Gộp hai danh sách (e1)
        const warm = l.exercises.slice(0, 8);
        assert.deepStrictEqual(warm.map(e => e.id), ['c06-l01-e9', 'c06-l01-e10', 'c06-l01-e11', 'c06-l01-e12', 'c06-l01-e13', 'c06-l01-e14', 'c06-l01-e15', 'c06-l01-e16']);
        assert.ok(warm.every(e => e.difficulty === 'easy' && Number(e.level) === 1 && !e.extra), 'bài Khởi động phải easy, M1, bắt buộc');
        assert.strictEqual(l.exercises[8].id, 'c06-l01-e1', 'bài Gộp hai danh sách đứng ngay sau phần Khởi động');
      }
      // Bài Khởi động cây/BFS/DFS: easy, M1, bắt buộc, đứng đầu danh sách, bài cũ đầu tiên đứng ngay sau
      const warmups = {
        'c07-l01': { ids: ['c07-l01-e8', 'c07-l01-e9', 'c07-l01-e10', 'c07-l01-e11', 'c07-l01-e12', 'c07-l01-e13', 'c07-l01-e14', 'c07-l01-e15'], next: 'c07-l01-e1' },
        'c07-l02': { ids: ['c07-l02-e7', 'c07-l02-e8', 'c07-l02-e9', 'c07-l02-e10'], next: 'c07-l02-e1' },
        'c08-l01': { ids: ['c08-l01-e8', 'c08-l01-e9', 'c08-l01-e10', 'c08-l01-e11', 'c08-l01-e12', 'c08-l01-e13'], next: 'c08-l01-e1' },
      };
      if (warmups[l.id]) {
        const w = warmups[l.id];
        const warm = l.exercises.slice(0, w.ids.length);
        assert.deepStrictEqual(warm.map(e => e.id), w.ids, l.id + ': thứ tự bài Khởi động');
        assert.ok(warm.every(e => e.difficulty === 'easy' && Number(e.level) === 1 && !e.extra), l.id + ': bài Khởi động phải easy, M1, bắt buộc');
        assert.ok(warm.every((e, i) => e.title.startsWith('Khởi động ' + (i + 1) + ':')), l.id + ': tiêu đề Khởi động đánh số 1..n');
        assert.strictEqual(l.exercises[w.ids.length].id, w.next, l.id + ': bài cũ đầu tiên đứng ngay sau phần Khởi động');
        const s0 = l.sections[0];
        assert.ok(s0.type === 'example' && s0.title.startsWith('Ôn nhanh cú pháp') && typeof s0.output === 'string', l.id + ': phần đầu bài là ví dụ Ôn nhanh cú pháp có output');
      }
    }
    const rawJson = JSON.stringify(chData);
    assert.ok(!/\$[^$\n]+\$/.test(rawJson), ch.id + ' vẫn còn raw LaTeX $...$');
    const chAll = (chData.lessons || []).flatMap(l => l.exercises || []).concat([chData.project]);
    for (const ex of chAll) {
      const vt = C.cppAlgoVisibleTests(ex.tests);
      assert.ok(vt.visible.length >= 1, ex.id + ' phải có ít nhất 1 test case mẫu hiện cho người học');
    }
  }
  assert.strictEqual(totalLessons, 34);
  assert.strictEqual(quizCount, 102);
  assert.strictEqual(easyCount + medCount, 276, `Tổng số bài (${easyCount + medCount}) phải bằng 276`);
  assert.ok(easyCount >= 95 && medCount >= 145, `Cần cân bằng Easy (${easyCount}) và Medium (${medCount})`);
});

t('cppAlgoVisibleTests tách đúng test mẫu hiện/ẩn cho cả expr và io', () => {
  const sample = C.cppAlgoVisibleTests([
    { name: 'cơ bản', expr: 'twoSum({2, 7}, 9)', expect: '{0, 1}', compare: 'unordered' },
    { name: 'stdin mẫu', stdin: '3\n1 2 3\n', stdout: '6' },
    { name: 'test ẩn bí mật', expr: 'twoSum({}, 0)', expect: '{}', hidden: true },
  ]);
  assert.strictEqual(sample.hiddenCount, 1);
  assert.strictEqual(sample.visible.length, 2);
  assert.deepStrictEqual(sample.visible[0], {
    kind: 'expr',
    name: 'cơ bản',
    expr: 'twoSum({2, 7}, 9)',
    expect: '{0, 1}',
    compare: 'unordered',
  });
  assert.deepStrictEqual(sample.visible[1], {
    kind: 'io',
    name: 'stdin mẫu',
    stdin: '3\n1 2 3\n',
    stdout: '6',
    compare: 'exact',
  });
  assert.deepStrictEqual(C.cppAlgoVisibleTests(null), { visible: [], hiddenCount: 0 });
});

console.log(pass + ' pass, ' + fail + ' fail');
if (fail) process.exit(1);
