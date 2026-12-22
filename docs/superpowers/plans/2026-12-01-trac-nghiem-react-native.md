# Trắc nghiệm React Native theo mục lục Unicode: kế hoạch làm

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mục tiêu:** Trang "React Native" trong Trạm học. Mỗi bài Module 1–17 có lý thuyết, danh sách hàm cần nhớ và kho trắc nghiệm soạn sẵn, ôn theo hộp Leitner.

**Kiến trúc:**
- Nội dung tĩnh nằm ở `data/rn-quiz/` (mục lục, cộng một file cho mỗi module), kiểm bằng `scripts/check-rn-quiz.js`.
- Logic thuần nằm trong `js/core.js`. Lịch hộp tính theo mục kiến thức, lưu ở `S.rnQuiz`.
- Giao diện nằm trong `js/app.js`: route `#/react-native`. File module chỉ tải khi cần.
- Đếm mục đến hạn chỉ cần `S.rnQuiz`, không cần tải file module.

**Công nghệ:** JS thuần, Node thuần, không thêm thư viện.

**Bản thiết kế:** `docs/superpowers/specs/2026-12-01-trac-nghiem-react-native-design.md`. Người làm đọc cả hai file.

## Ràng buộc chung
- Nhánh `tram-hoc-mvp`. Không gộp `main`, không push.
- Không sửa `archive/`, không ghi `data/user/`.
- Không thêm thư viện npm. Web chạy offline.
- Logic thuần đặt trong `js/core.js` và phải có test trong `tests/`.
- Đáp án đúng không được là phương án dài nhất: phải có ít nhất một phương án sai dài hơn, tính theo số ký tự.
- Nguồn sự thật là tên bài cộng tài liệu chính thức đúng phiên bản: Expo SDK 57 cho Module 2–13, SDK 58 cho Module 14–17, RN 0.86/0.88, React Navigation 7, Redux Toolkit 2, Zustand 5, axios 1, TanStack Query 5, socket.io-client 4, firebase 13.
- Code trong `E:\ReactNative` chỉ để tham khảo. Không hỏi về hàm tự viết của project.
- Câu hỏi chỉ hỏi điều mà lý thuyết của bài (hoặc bài trước) đã viết.
- Module 18 không soạn.

## Những chỗ cần soi kỹ
1. Câu có `code` dài hoặc chứa ký tự `<`, `>`, `&` (JSX) phải hiển thị đúng. Escape HTML, không vỡ khung 375 px.
2. Ôn tập trải nhiều module: lượt "Ôn tập" phải tải đủ các file module chứa mục đến hạn. File module tải lỗi thì báo, không treo.
3. `S.rnQuiz` có id của mục đã bị xóa khỏi kho (sau khi sửa nội dung): bỏ qua khi lập lượt, không vỡ trang.
4. Trộn phương án: chỉ số đáp án sau khi trộn phải đúng. Phím `1`–`4` chỉ nhận khi chưa trả lời.
5. Mục kiến thức chỉ có 2 câu và vừa trả lời câu A: lượt ôn sau phải ra câu B (`lastQ`).

---

### Task 1: Mục lục, script kiểm và mẫu nội dung (Claude)

**Files:**
- Tạo: `data/rn-quiz/muc-luc.json`. Chép từ `docs/superpowers/specs/2026-12-01-muc-luc-unicode-rn.json`, thêm `quiz: true` cho Module 1–17 và `quiz: false` cho Module 18.
- Tạo: `scripts/check-rn-quiz.js`, export `validateRnModule(doc, tocModule)` và `validateRnQuiz(docs, toc)`. CLI là `node scripts/check-rn-quiz.js [--module N]`.
- Tạo: `scripts/verify-rn-quiz-apis.js`. CLI là `--rn E:\ReactNative [--module N]`. Script chỉ đọc, chạy tay, không đưa vào test.
- Tạo: `tests/fixtures/rn-quiz-mau.json`. Đây là một module mẫu có 1 bài đầy đủ lý thuyết, mục kiến thức và câu hỏi đạt chuẩn. Brief cho agent soạn nội dung cũng dùng file này làm mẫu.
- Tạo: `tests/rn-quiz-check.test.js`.

- [ ] Viết test: mẫu hợp lệ thì qua. Mỗi lỗi sau phải báo đúng một lỗi:
  - đáp án đúng là phương án dài nhất;
  - 2 phương án trùng nhau;
  - mục kiến thức chỉ có 1 câu, hoặc 2 câu cùng `type`;
  - `section` trỏ tới mục lý thuyết không có;
  - `name` không có trong `md` của mục lý thuyết;
  - tên bài lệch mục lục;
  - `id` trùng.
- [ ] Viết `check-rn-quiz.js` cho test qua. Thống kê theo module và cảnh báo phương án lệch độ dài quá 2,5 lần làm theo đúng mục "Luật kiểm nội dung" trong bản thiết kế.
- [ ] Với `verify-rn-quiz-apis.js`, mỗi module tìm `name` trong `node_modules/<pkg>/**/*.d.ts` ở các thư mục sau:
  - M1–6: `Project-1`
  - M7–8: `Project-01`
  - M9: `Project-01`, `Project-02`, `project-03`
  - M10: `project-04`, `axios`
  - M11: `Passcode/secure-notes`
  - M12: `biometric`
  - M13: `Oauth`
  - M14: `device-apis`
  - M15: `offline-first`
  - M16: `realtime-chat`
  - M17: `firebase-auth`

  Ngoài ra luôn tìm thêm ở `E:\ReactNative\node_modules`. Gói không có trong thư mục nào thì in "không có gói để kiểm", không coi là lỗi.
- [ ] Chạy `node tests/rn-quiz-check.test.js`. Kết quả phải không có dòng `✗`.
- [ ] Commit.

### Task 2: Soạn nội dung (6 agent Sonnet, mức xhigh, chạy song song)

**Files:** mỗi agent chỉ ghi các file `data/rn-quiz/mNN.json` của nhóm mình:
- Nhóm 1: M1–5
- Nhóm 2: M6–8
- Nhóm 3: M9–10
- Nhóm 4: M11–13
- Nhóm 5: M14
- Nhóm 6: M15–17

**Đầu vào:** bản thiết kế, `data/rn-quiz/muc-luc.json`, `tests/fixtures/rn-quiz-mau.json`, code và ghi chú trong `E:\ReactNative`, tài liệu chính thức trên web.

- [ ] Với từng bài, làm theo thứ tự: lý thuyết, rồi mục kiến thức, rồi câu hỏi (xem mục "Chia việc" trong bản thiết kế).
- [ ] Sau mỗi module, chạy `node scripts/check-rn-quiz.js --module N` và sửa tới khi không còn `✗`.
- [ ] Chạy `node scripts/verify-rn-quiz-apis.js --rn E:\ReactNative --module N`. Tên nào không tìm thấy thì kiểm lại bằng tài liệu chính thức, sửa hoặc ghi lý do trong báo cáo.
- [ ] Báo cáo cho mỗi module: số bài, số mục, số câu, và những chỗ không chắc.
- [ ] Không commit. Claude commit sau khi soát.

### Task 3: Logic và giao diện (Neon xhigh, chạy song song với Task 2)

**Files:**
- Sửa `js/core.js`: thêm các hàm và export.
- Sửa `js/app.js`:
  - thêm `rnQuiz: {}` vào `blankState`, cùng dòng chuẩn hóa trong `applyState`;
  - thêm route, sidebar, các trang;
  - thêm `REVIEW_HOME.rn`;
  - nối `resolveReviewNext`.
- Sửa `css/app.css`.
- Tạo `tests/rn-quiz.test.js`.
- Ghi thêm vào `docs/BAN-GIAO-tram-hoc.md`.

**Interfaces (Neon tạo ra):**
- `rnQuizPickQuestion(item, questions, entry, rand) -> question`. Chọn trong `questions` có `q.item === item.id`. Tránh `entry.lastQ` khi còn câu khác.
- `rnQuizRecord(entry, ok, qId, today) -> entry`. Gọi `srsRecord(entry, ok ? 5 : 1, today)` rồi gán thêm `lastQ: qId`.
- `rnQuizReviewList(state, today) -> [{ id, srs, reason }]`. Chỉ đọc `state`, sắp bằng `srsSort`.
- `rnQuizDueCount(state, today) -> number`. Không đếm mục vừa làm hôm nay (`srs.day === today`), giống `planReviewCounts`.
- `rnQuizModuleOf(itemId) -> 'm07'`. Lấy tiền tố `mNN` của id.
- `rnQuizModuleStats(moduleDoc, state) -> { items, practiced, solid, due }`. `solid` là mục ở hộp 4–5.
- `rnQuizSession(scope, docs, state, n, today, rand) -> [{ item, question, lesson }]`. Tham số:
  - `scope` là `{ kind: 'lesson', module, lesson }`, `{ kind: 'module', module }` hoặc `{ kind: 'review' }`;
  - `docs` là object `{ m07: moduleDoc }`.

  Lượt sắp theo thứ tự: mục đến hạn hay còn yếu, rồi mục chưa làm theo thứ tự bài, rồi mục đã làm có hạn sớm nhất. Không lặp mục trong một lượt. Bỏ qua id không còn trong `docs`.
- `rnQuizShuffleOptions(question, rand) -> { options, answer }`.
- `planReviewCounts` thêm khóa `rn`, tính bằng `rnQuizDueCount(state.rnQuiz, k)` và bằng 0 khi `en.rn_quiz === false`. Cộng `rn` vào `total`.
- `planReviewParts` thêm `['React Native', r.rn]`.
- `DAILY_TRACKS` thêm `{ key: 'rn_quiz', label: 'Ôn React Native (trắc nghiệm)', slot: 'Đi làm · vào bước Ôn tập khi có mục đến hạn', roadmapIds: [] }`.
- XP: thêm `XP.rn_ok` bằng 3.

**Test bắt buộc trong `tests/rn-quiz.test.js`** (dùng `tests/fixtures/rn-quiz-mau.json` cộng dữ liệu tự dựng):
- `rnQuizPickQuestion` với 2 câu và `lastQ` là câu A phải trả câu B. Với 1 câu thì trả chính câu đó.
- `rnQuizRecord(undefined, true, 'q1', '2026-12-01')` cho `box` 3, `lastQ` là `'q1'`. Trả lời sai sau đó thì `box` về 1.
- Lượt `rnQuizSession` kiểu review chỉ chứa mục đến hạn và bỏ qua id không có trong `docs`. Lượt kiểu module không lặp mục, và có độ dài bằng `min(n, số mục)`.
- `rnQuizShuffleOptions` chạy 50 lần với các `rand` khác nhau: `options[answer]` luôn bằng đáp án gốc.
- `planReviewCounts` có `rn` đúng. Khi `enabledTracks.rn_quiz === false` thì `rn` bằng 0.

**Giao diện:** làm theo mục "Giao diện" trong bản thiết kế. Thêm 3 điểm:
- Tải `data/rn-quiz/muc-luc.json` lúc vào trang, tải `data/rn-quiz/mNN.json` khi cần, cache trong biến. Thiếu file thì hiện "Module này chưa có câu hỏi", không treo.
- Lý thuyết hiển thị qua `mdHtml()` có sẵn, nên code được tô màu. Mọi chuỗi khác đều qua `esc()`.
- Huy hiệu sidebar dùng `C.rnQuizDueCount(S.rnQuiz, k)`.

- [ ] Viết test trước, chạy cho thấy test hỏng, viết code cho qua.
- [ ] Chạy `node --check` cho các file js đã sửa, rồi chạy mọi file trong `tests/`.

### Task 4: Ghép, kiểm và soát (Claude)
- [ ] Nối `validateRnQuiz` vào `scripts/check-content.js`, in thêm số bài, số mục, số câu React Native.
- [ ] Chạy `node scripts/check-rn-quiz.js` (đủ 17 module) và `node scripts/check-content.js`. Kết quả phải không có `✗`.
- [ ] Chạy `verify-rn-quiz-apis.js` cho cả 17 module, xem từng tên không tìm thấy.
- [ ] Đọc lý thuyết ít nhất 2 bài mỗi module. Soát ít nhất 10% số câu mỗi module, ưu tiên `code-*` và `luong-thu-tu`, đối chiếu với lý thuyết và tài liệu chính thức. Sửa trực tiếp.
- [ ] Soát code của Neon: diff, test, 5 điểm trong "Những chỗ cần soi kỹ".

### Task 5: Thử thật và bàn giao (Claude)
- [ ] Server thử 8782 với dữ liệu bản sao trong scratchpad. Thử các luồng:
  - trang chính và trang module;
  - trang lý thuyết, với một bài có code JSX;
  - làm 10 câu bằng phím `1`–`4` và `Enter`;
  - "Xem lại lý thuyết";
  - tổng kết lượt;
  - lượt Ôn tập sau khi chỉnh ngày hạn trong dữ liệu thử;
  - huy hiệu sidebar;
  - chip Ôn tập ở Hôm nay;
  - tắt track trong Cài đặt;
  - khung 375 px và chế độ tối.
- [ ] Ghi `docs/BAN-GIAO-tram-hoc.md`: đã làm, đã thử, chưa thử.
- [ ] Chạy đủ bộ kiểm trong `AGENTS.md`, rồi commit trên `tram-hoc-mvp`.
- [ ] Hỏi người dùng trước khi cập nhật server 8777.
