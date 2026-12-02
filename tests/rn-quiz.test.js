// node tests/rn-quiz.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

const FIXTURE_M06 = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'rn-quiz-mau.json'), 'utf8')
);

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}

function makeSyntheticM07() {
  return {
    module: 7,
    title: 'Expo Router cơ bản',
    lessons: [
      {
        lesson: 37,
        title: 'Đọc tham số với Expo Router',
        watchOnly: false,
        theory: {
          intro_vi: 'Giới thiệu cách đọc tham số route trong Expo Router.',
          sections: [{ id: 's1', title: 'Đọc params', md: 'Dùng `useLocalSearchParams` để đọc params hiện tại.' }],
          recap_vi: ['Dùng useLocalSearchParams.', 'Dùng useRouter để điều hướng.', 'Link cho liên kết khai báo.'],
          sources: ['https://docs.expo.dev/router/reference/hooks/'],
        },
        items: [
          {
            id: 'm07-l37-use-local-search-params',
            section: 's1',
            name: 'useLocalSearchParams',
            kind: 'hook',
            pkg: 'expo-router',
            purpose_vi: 'Đọc các tham số đường dẫn của màn hình đang mở.',
            source: 'docs:https://docs.expo.dev/router/reference/hooks/',
          },
          {
            id: 'm07-l37-use-router',
            section: 's1',
            name: 'useRouter',
            kind: 'hook',
            pkg: 'expo-router',
            purpose_vi: 'Lấy đối tượng router để gọi push, replace, back.',
            source: 'docs:https://docs.expo.dev/router/reference/hooks/',
          },
        ],
        questions: [
          {
            id: 'm07-l37-q01',
            item: 'm07-l37-use-local-search-params',
            type: 'ten-ra-cong-dung',
            q: 'useLocalSearchParams dùng để làm gì?',
            options: ['Đọc params của màn hình hiện tại', 'Lưu params vào bộ nhớ trong của máy', 'Đổi tiêu đề thanh điều hướng phía trên', 'Tạo màn hình mới trên đầu stack'],
            answer: 0,
            explain_vi: 'useLocalSearchParams trả về params của route đang hiển thị.',
          },
          {
            id: 'm07-l37-q02',
            item: 'm07-l37-use-local-search-params',
            type: 'cong-dung-ra-ten',
            q: 'Hook nào của expo-router trả về params của màn hình hiện tại?',
            options: ['useNavigation', 'useLocalSearchParams', 'useFocusEffect', 'useSegments'],
            answer: 1,
            explain_vi: 'useLocalSearchParams đọc params của màn hình hiện tại.',
          },
          {
            id: 'm07-l37-q03',
            item: 'm07-l37-use-router',
            type: 'ten-ra-cong-dung',
            q: 'useRouter() trả về đối tượng dùng để làm gì?',
            options: ['Chuyển trang bằng push, replace, back', 'Đọc kích thước màn hình thiết bị đang chạy', 'Quản lý state toàn cục thay Redux', 'Lưu token đăng nhập xuống máy'],
            answer: 0,
            explain_vi: 'useRouter trả về router để điều hướng bằng code.',
          },
          {
            id: 'm07-l37-q04',
            item: 'm07-l37-use-router',
            type: 'cong-dung-ra-ten',
            q: 'Hook nào trả về router có các hàm push, replace, back?',
            options: ['useLocalSearchParams', 'usePathname', 'useRouter', 'useRoute'],
            answer: 2,
            explain_vi: 'useRouter cung cấp push, replace, back.',
          },
        ],
      },
      {
        lesson: 38,
        title: 'Component Link',
        watchOnly: false,
        theory: {
          intro_vi: 'Điều hướng khai báo với Link.',
          sections: [{ id: 's1', title: 'Link', md: 'Dùng `<Link href="/details" />`.' }],
          recap_vi: ['Link nhận prop href.', 'asChild bọc nút tùy biến.', 'replace thay lịch sử.'],
          sources: ['https://docs.expo.dev/router/navigating-pages/'],
        },
        items: [
          {
            id: 'm07-l38-link',
            section: 's1',
            name: 'Link',
            kind: 'component',
            pkg: 'expo-router',
            purpose_vi: 'Tạo liên kết chuyển sang route khác theo prop href.',
            source: 'docs:https://docs.expo.dev/router/navigating-pages/',
          },
        ],
        questions: [
          {
            id: 'm07-l38-q01',
            item: 'm07-l38-link',
            type: 'ten-ra-cong-dung',
            q: 'Component Link trong expo-router dùng để làm gì?',
            options: ['Điều hướng sang route ghi ở href', 'Hiển thị danh sách dài có cuộn mượt', 'Tạo ảnh nền cho khung nội dung', 'Đọc cấu hình app từ app.json'],
            answer: 0,
            explain_vi: 'Link điều hướng khai báo tới route trong prop href.',
          },
        ],
      },
    ],
  };
}

t('rnQuizModuleOf: tách đúng tiền tố mNN từ id mục kiến thức', () => {
  assert.strictEqual(C.rnQuizModuleOf('m07-l37-use-local-search-params'), 'm07');
  assert.strictEqual(C.rnQuizModuleOf('m06-l30-navigate-params'), 'm06');
  assert.strictEqual(C.rnQuizModuleOf('M17-l114-firebase'), 'm17');
  assert.strictEqual(C.rnQuizModuleOf('m01'), 'm01');
  assert.strictEqual(C.rnQuizModuleOf('khong-hop-le'), '');
  assert.strictEqual(C.rnQuizModuleOf(''), '');
  assert.strictEqual(C.rnQuizModuleOf(null), '');
});

t('rnQuizPickQuestion: tránh lastQ khi có >= 2 câu, trả đúng câu duy nhất khi chỉ có 1 câu', () => {
  const lesson30 = FIXTURE_M06.lessons[0];
  const navItem = lesson30.items[0]; // m06-l30-navigate-params (có q01 và q02)

  // 2 câu và lastQ là câu A -> luôn phải trả câu B với mọi rand
  [() => 0, () => 0.49, () => 0.99, C.rng(1), C.rng(99)].forEach(r => {
    const picked = C.rnQuizPickQuestion(navItem, lesson30.questions, { lastQ: 'm06-l30-q01' }, r);
    assert.ok(picked, 'phải chọn được câu');
    assert.strictEqual(picked.id, 'm06-l30-q02');
  });
  [() => 0, () => 0.99].forEach(r => {
    const picked = C.rnQuizPickQuestion(navItem, lesson30.questions, { lastQ: 'm06-l30-q02' }, r);
    assert.strictEqual(picked.id, 'm06-l30-q01');
  });

  // Chỉ có 1 câu -> vẫn trả chính câu đó dù trùng lastQ
  const onlyOne = [{ id: 'qA', item: 'm07-l38-link', options: ['a', 'b', 'c', 'd'], answer: 0 }];
  const pickedOne = C.rnQuizPickQuestion({ id: 'm07-l38-link' }, onlyOne, { lastQ: 'qA' }, () => 0.5);
  assert.strictEqual(pickedOne.id, 'qA');

  // Không có câu nào khớp item -> null
  assert.strictEqual(C.rnQuizPickQuestion({ id: 'm06-l30-missing' }, lesson30.questions, null), null);
});

t('rnQuizRecord: đúng lần đầu vào hộp 3 + lưu lastQ; trả lời sai sau đó về hộp 1', () => {
  const r1 = C.rnQuizRecord(undefined, true, 'q1', '2026-12-01');
  assert.strictEqual(r1.box, 3);
  assert.strictEqual(r1.last, 5);
  assert.strictEqual(r1.day, '2026-12-01');
  assert.strictEqual(r1.due, '2026-12-08');
  assert.strictEqual(r1.n, 1);
  assert.strictEqual(r1.lapses, 0);
  assert.strictEqual(r1.lastQ, 'q1');

  // Trả lời sai sau đó -> hộp về 1, lapses tăng, lastQ cập nhật
  const r2 = C.rnQuizRecord(r1, false, 'q2', '2026-12-02');
  assert.strictEqual(r2.box, 1);
  assert.strictEqual(r2.last, 1);
  assert.strictEqual(r2.day, '2026-12-02');
  assert.strictEqual(r2.due, '2026-12-03');
  assert.strictEqual(r2.n, 2);
  assert.strictEqual(r2.lapses, 1);
  assert.strictEqual(r2.lastQ, 'q2');

  // Trả lời đúng các lần tiếp theo -> lên hộp dần tới tối đa 5
  const r3 = C.rnQuizRecord(r2, true, 'q1', '2026-12-03');
  assert.strictEqual(r3.box, 2);
  assert.strictEqual(r3.lastQ, 'q1');
  const r4 = C.rnQuizRecord(r3, true, 'q2', '2026-12-06');
  assert.strictEqual(r4.box, 3);
  const r5 = C.rnQuizRecord(r4, true, 'q1', '2026-12-13');
  assert.strictEqual(r5.box, 4);
  const r6 = C.rnQuizRecord(r5, true, 'q2', '2026-12-27');
  assert.strictEqual(r6.box, 5);
  const r7 = C.rnQuizRecord(r6, true, 'q1', '2027-01-26');
  assert.strictEqual(r7.box, 5);
});

t('rnQuizReviewList và rnQuizDueCount: xếp đến hạn trước còn yếu; DueCount bỏ mục vừa làm hôm nay', () => {
  const k = '2026-12-01';
  const state = {
    'm06-l30-navigate-params': { box: 2, last: 4, day: '2026-11-28', due: '2026-12-01', n: 2, lapses: 0, lastQ: 'm06-l30-q01' }, // đến hạn hôm nay
    'm06-l30-route-params': { box: 1, last: 1, day: '2026-11-29', due: '2026-11-30', n: 1, lapses: 1, lastQ: 'm06-l30-q03' },    // quá hạn + hộp 1
    'm06-l30-use-route': { box: 1, last: 1, day: k, due: '2026-12-02', n: 1, lapses: 0, lastQ: 'm06-l30-q05' },                 // mới sai hôm nay (còn yếu)
    'm06-l30-set-params': { box: 4, last: 5, day: '2026-11-28', due: '2026-12-12', n: 3, lapses: 0, lastQ: 'm06-l30-q07' },     // chưa đến hạn, vững
  };
  const rev = C.rnQuizReviewList(state, k);
  assert.deepStrictEqual(
    rev.map(x => x.id + ':' + x.reason),
    [
      'm06-l30-route-params:den-han',
      'm06-l30-navigate-params:den-han',
      'm06-l30-use-route:con-yeu',
    ]
  );
  // rnQuizDueCount không đếm mục có srs.day === today
  assert.strictEqual(C.rnQuizDueCount(state, k), 2);
  assert.strictEqual(C.rnQuizDueCount(null, k), 0);
});

t('rnQuizModuleStats: đếm đúng items, practiced, solid (hộp 4–5), due trên fixture mẫu', () => {
  const k = '2026-12-01';
  assert.deepStrictEqual(C.rnQuizModuleStats(FIXTURE_M06, {}, k), { items: 7, practiced: 0, solid: 0, due: 0 });
  assert.deepStrictEqual(C.rnQuizModuleStats(null, {}, k), { items: 0, practiced: 0, solid: 0, due: 0 });

  const state = {
    'm06-l30-navigate-params': { box: 4, last: 5, day: '2026-11-28', due: '2026-12-12', n: 2 }, // solid
    'm06-l30-route-params': { box: 5, last: 5, day: '2026-11-20', due: '2026-12-20', n: 3 },    // solid
    'm06-l30-use-route': { box: 3, last: 5, day: '2026-11-29', due: '2026-12-06', n: 1 },       // practiced, chưa solid, chưa due
    'm06-l30-set-params': { box: 2, last: 4, day: '2026-11-28', due: '2026-12-01', n: 2 },      // due (den-han)
    'm06-l30-initial-params': { box: 1, last: 1, day: k, due: '2026-12-02', n: 1 },             // due (con-yeu)
    'm07-l37-use-router': { box: 5, last: 5, day: '2026-11-20', due: '2026-12-20', n: 3 },      // module khác -> không đếm vào M6
  };
  assert.deepStrictEqual(C.rnQuizModuleStats(FIXTURE_M06, state, k), { items: 7, practiced: 5, solid: 2, due: 2 });
});

t('rnQuizSession kiểu review: chỉ lấy mục đến hạn/còn yếu, bỏ qua id không còn trong docs, đổi câu theo lastQ', () => {
  const k = '2026-12-01';
  const docs = { m06: FIXTURE_M06, m07: makeSyntheticM07() };
  const state = {
    'm06-l30-navigate-params': { box: 1, last: 1, day: '2026-11-28', due: '2026-11-29', n: 1, lastQ: 'm06-l30-q01' }, // đến hạn (M6)
    'm07-l37-use-local-search-params': { box: 2, last: 4, day: '2026-11-28', due: '2026-12-01', n: 2, lastQ: 'm07-l37-q01' }, // đến hạn (M7)
    'm06-l30-route-params': { box: 4, last: 5, day: '2026-11-28', due: '2026-12-12', n: 3, lastQ: 'm06-l30-q03' }, // chưa đến hạn -> không vào review
    'm06-l30-muc-da-bi-xoa': { box: 1, last: 1, day: '2026-11-20', due: '2026-11-21', n: 1, lastQ: 'q-old' },      // không còn trong m06 -> bỏ qua
    'm99-l01-module-khong-co': { box: 1, last: 1, day: '2026-11-20', due: '2026-11-21', n: 1, lastQ: 'q-old2' },   // module không có trong docs -> bỏ qua
  };

  const sess = C.rnQuizSession({ kind: 'review' }, docs, state, 10, k, C.rng(5));
  assert.strictEqual(sess.length, 2);
  assert.deepStrictEqual(sess.map(x => x.item.id), ['m06-l30-navigate-params', 'm07-l37-use-local-search-params']);
  assert.strictEqual(sess[0].question.id, 'm06-l30-q02', 'phải xoay sang câu khác lastQ');
  assert.strictEqual(sess[1].question.id, 'm07-l37-q02', 'phải xoay sang câu khác lastQ');
  assert.strictEqual(sess[0].lesson.lesson, 30);
  assert.strictEqual(sess[1].lesson.lesson, 37);
});

t('rnQuizSession kiểu module và lesson: đúng thứ tự ưu tiên, không lặp mục, độ dài min(n, số mục)', () => {
  const k = '2026-12-01';
  const m07 = makeSyntheticM07();
  const docs = { m06: FIXTURE_M06, m07 };

  // Fixture M6 có 7 mục: n = 4 -> 4; n = 10 -> 7; không lặp mục
  const s4 = C.rnQuizSession({ kind: 'module', module: 6 }, docs, {}, 4, k, C.rng(2));
  assert.strictEqual(s4.length, 4);
  assert.strictEqual(new Set(s4.map(x => x.item.id)).size, 4);

  const s10 = C.rnQuizSession({ kind: 'module', module: 'm06' }, docs, {}, 10, k, C.rng(3));
  assert.strictEqual(s10.length, 7);
  assert.strictEqual(new Set(s10.map(x => x.item.id)).size, 7);
  // Chưa làm mục nào -> giữ đúng thứ tự mục trong bài
  assert.deepStrictEqual(s10.map(x => x.item.id), FIXTURE_M06.lessons[0].items.map(it => it.id));

  // Kiểm thứ tự ưu tiên: đến hạn/yếu -> chưa làm theo thứ tự bài -> đã làm có hạn sớm nhất
  const state = {
    'm06-l30-native-stack-screen-props': { box: 1, last: 1, day: '2026-11-28', due: '2026-11-29', n: 1, lastQ: 'm06-l30-q13' }, // đến hạn (đứng cuối bài nhưng phải lên đầu)
    'm06-l30-navigate-params': { box: 4, last: 5, day: '2026-11-29', due: '2026-12-13', n: 3, lastQ: 'm06-l30-q01' },           // đã làm, hạn muộn hơn
    'm06-l30-route-params': { box: 3, last: 5, day: '2026-11-28', due: '2026-12-05', n: 1, lastQ: 'm06-l30-q03' },              // đã làm, hạn sớm hơn
  };
  const ordered = C.rnQuizSession({ kind: 'module', module: 6 }, docs, state, 10, k, C.rng(7));
  assert.deepStrictEqual(ordered.map(x => x.item.id), [
    'm06-l30-native-stack-screen-props', // 1. đến hạn
    'm06-l30-use-route',                 // 2. chưa làm (theo thứ tự bài)
    'm06-l30-set-params',
    'm06-l30-initial-params',
    'm06-l30-params-toi-thieu',
    'm06-l30-route-params',              // 3. đã làm, hạn sớm nhất (2026-12-05)
    'm06-l30-navigate-params',           // 4. đã làm, hạn muộn hơn (2026-12-13)
  ]);

  // Phạm vi lesson: chỉ lấy mục của đúng bài đó
  const l37 = C.rnQuizSession({ kind: 'lesson', module: 7, lesson: 37 }, docs, {}, 10, k, C.rng(1));
  assert.deepStrictEqual(l37.map(x => x.item.id), ['m07-l37-use-local-search-params', 'm07-l37-use-router']);
  const l38 = C.rnQuizSession({ kind: 'lesson', module: 'm07', lesson: 38 }, docs, {}, 10, k, C.rng(1));
  assert.deepStrictEqual(l38.map(x => x.item.id), ['m07-l38-link']);
});

t('rnQuizShuffleOptions: 50 lần trộn với các rand khác nhau luôn giữ đúng đáp án gốc', () => {
  const q = FIXTURE_M06.lessons[0].questions[0];
  const origOpts = q.options.slice();
  const origCorrect = origOpts[q.answer];
  const origSorted = origOpts.slice().sort();
  const seenAnswers = new Set();

  for (let i = 1; i <= 50; i++) {
    const mixed = C.rnQuizShuffleOptions(q, C.rng(i * 17 + 3));
    assert.strictEqual(mixed.options.length, 4);
    assert.ok(mixed.answer >= 0 && mixed.answer < 4);
    assert.strictEqual(mixed.options[mixed.answer], origCorrect, 'sai đáp án ở lần trộn #' + i);
    assert.deepStrictEqual(mixed.options.slice().sort(), origSorted, 'thiếu hoặc thừa phương án ở lần #' + i);
    seenAnswers.add(mixed.answer);
  }
  assert.deepStrictEqual(q.options, origOpts, 'không được sửa mảng options gốc');
  assert.ok(seenAnswers.size >= 2, 'sau 50 lần trộn, vị trí đáp án phải thay đổi');
});

t('rnQuizPruneOrphans: bỏ bản ghi của mục không còn trong module ĐÃ tải; giữ mục còn có và mục của module chưa tải', () => {
  const mau = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'rn-quiz-mau.json'), 'utf8'));
  const e = { box: 1, last: 1, day: '2026-12-01', due: '2026-12-02', n: 1, lapses: 0 };
  const state = {
    'm06-l30-use-route': Object.assign({}, e),          // còn trong m06 → giữ
    'm06-l30-bridge-cu': Object.assign({}, e),          // m06 đã tải nhưng không còn mục này → bỏ
    'm09-l49-use-state': Object.assign({}, e),          // m09 chưa tải → giữ (không đoán khi thiếu dữ liệu)
    'khong-dung-dang': Object.assign({}, e),            // id lạ, không suy ra module → giữ
  };
  const r = C.rnQuizPruneOrphans(state, { m06: mau, m07: null });
  assert.deepStrictEqual(r.removed, ['m06-l30-bridge-cu']);
  assert.deepStrictEqual(Object.keys(r.state).sort(), ['khong-dung-dang', 'm06-l30-use-route', 'm09-l49-use-state']);
  assert.ok(state['m06-l30-bridge-cu'], 'không sửa object đầu vào');
  // Không có gì để bỏ → removed rỗng; state rỗng/undefined không lỗi
  assert.deepStrictEqual(C.rnQuizPruneOrphans({ 'm06-l30-use-route': e }, { m06: mau }).removed, []);
  assert.deepStrictEqual(C.rnQuizPruneOrphans(undefined, { m06: mau }), { state: {}, removed: [] });
  // Sau khi dọn, số mục cần ôn không còn tính bản ghi mồ côi
  assert.strictEqual(C.rnQuizDueCount(state, '2026-12-03'), 4);
  assert.strictEqual(C.rnQuizDueCount(r.state, '2026-12-03'), 3);
});

t('XP.rn_ok, DAILY_TRACKS.rn_quiz, planReviewCounts và planReviewParts hoạt động đúng', () => {
  assert.strictEqual(C.XP.rn_ok, 3);

  const idxKt = C.DAILY_TRACKS.findIndex(x => x.key === 'kotlin');
  const idxRn = C.DAILY_TRACKS.findIndex(x => x.key === 'rn_quiz');
  assert.ok(idxKt >= 0 && idxRn === idxKt + 1, 'rn_quiz phải nằm ngay sau kotlin trong DAILY_TRACKS');
  assert.strictEqual(C.DEFAULT_ENABLED_TRACKS.rn_quiz, true);

  const k = '2026-12-01';
  const rnQuiz = {
    'm06-l30-navigate-params': { box: 2, last: 4, day: '2026-11-28', due: '2026-12-01', n: 1 }, // đến hạn
    'm07-l37-use-router': { box: 1, last: 1, day: '2026-11-29', due: '2026-11-30', n: 1 },      // quá hạn
    'm06-l30-route-params': { box: 1, last: 1, day: k, due: '2026-12-02', n: 1 },               // mới làm hôm nay -> không đếm
    'm06-l30-use-route': { box: 4, last: 5, day: '2026-11-28', due: '2026-12-12', n: 3 },       // chưa đến hạn -> không đếm
  };
  const ctx = {
    vocab: [],
    state: { attempts: [], concepts: {}, dsa: {}, rnQuiz },
    settings: { toeicDate: '2026-12-25', enabledTracks: C.DEFAULT_ENABLED_TRACKS },
    today: k,
  };
  const rc = C.planReviewCounts(ctx, k);
  assert.strictEqual(rc.rn, 2);
  assert.strictEqual(rc.total, 2);
  assert.deepStrictEqual(C.planReviewParts(rc), ['React Native 2']);

  // Khi tắt enabledTracks.rn_quiz -> rn bằng 0
  const rcOff = C.planReviewCounts(
    Object.assign({}, ctx, { settings: { toeicDate: '2026-12-25', enabledTracks: { rn_quiz: false } } }),
    k
  );
  assert.strictEqual(rcOff.rn, 0);
  assert.strictEqual(rcOff.total, 0);
  assert.deepStrictEqual(C.planReviewParts(rcOff), []);
});

console.log(pass + ' test rn-quiz đạt');
