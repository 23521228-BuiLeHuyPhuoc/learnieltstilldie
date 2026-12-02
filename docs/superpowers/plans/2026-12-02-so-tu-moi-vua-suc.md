# Số từ mới mỗi ngày vừa sức: kế hoạch làm

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kế hoạch ngày tự tính số từ mới từ thời gian dành cho từ vựng và tỉ lệ nhớ đúng thật. Từ "đã biết" chỉ kiểm lại 1 lần, còn hộp 5 thì khoảng ôn giãn dần ra.

**Architecture:** Hàm thuần nằm trong `js/core.js`, có test ở `tests/core.test.js`. `app.js` chỉ nối vào: cộng tỉ lệ nhớ khi ôn, lấy hạn mức từ bước kế hoạch, thêm ô Cài đặt. Server thêm khóa cài đặt `vocabMinutes`.

**Tech Stack:** Node thuần, HTML/CSS/JS thuần, test bằng `node tests/*.test.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-so-tu-moi-vua-suc-design.md`

## Global Constraints
- Không ghi tay vào `data/user/vocab.json` hay `state.json`. Chỉ thử bằng `TRAM_USER_DIR` tạm và cổng khác 8777.
- Không thêm thư viện npm. Giao diện và câu chữ viết bằng tiếng Việt.
- Các con số cố định:
  - `vocabMinutes` mặc định 30, kẹp trong 10–120;
  - 1,2 phút cho mỗi từ mới, 10 giây cho mỗi lượt ôn;
  - kiểm tối đa 30 từ "đã biết" mỗi ngày;
  - thang khoảng ôn 16 → 30 → 60 → 120 ngày; từ "đã biết" kiểm đúng thì hẹn 120 ngày;
  - tỉ lệ nhớ tính trên 14 ngày, cần tối thiểu 30 lượt, nếu chưa đủ thì tạm tính 0,8; kẹp trong 0,5–0,97.
- Nâng `PLAN_V` lên 4.

## Review Focus
- Sổ không có lượt ôn nào (người mới): tỉ lệ nhớ tạm tính 0,8 thì số từ mới phải ra 10 khi dùng 30 phút.
- Chỉ có từ "đã biết" đến hạn, không có từ đang học đến hạn: vẫn có bước ôn "kiểm lại", và từ mới không bị chặn.
- Từ "đã biết" bị trả lời sai: status phải thành `learning` và từ về hộp 1, không được nằm ở hộp 1 mà vẫn mang status known.
- Từ hộp 5 cũ chưa có `ivl`: trả lời đúng thì sang 30 ngày, không nhảy thẳng lên 120.
- Kế hoạch hôm nay không có từ mới: trang Học từ mới vẫn cho học thêm một lượt và ghi rõ lý do.

---

### Task 1: Hàm thuần tính số từ mới và khoảng ôn (core.js)

**Files:** sửa `js/core.js` (gần `review` dòng 132, `dueList` dòng 129, `pickWords` dòng 204, `setWordBox` dòng 143, `dailyPlan` dòng 893–960, `PLAN_V` dòng 555, danh sách export ở cuối file). Test ở `tests/core.test.js`.

**Produces:**
- `VOCAB_MIN_DEFAULT = 30`, `KNOWN_CHECK_CAP = 30`, `IVL_LADDER = [16, 30, 60, 120]`, `KNOWN_PASS_IVL = 120`.
- `addRecallTally(tally, ok) -> {n, ok}`.
- `recallRate(state, vocab, today) -> {p, n, src: 'days'|'vocab'|'default'}`.
- `expectedReviews(p) -> number`.
- `vocabBudgetPlan({minutes, cap, recall, learnDue, knownDue, pending}) -> {minutes, cap, p, expReviews, perWordMin, steady, reviewTarget, knownTarget, newTarget, reviewMinutes, limitedBy: 'steady'|'cap'|'room'|'full', pending, weeksToFinish}`.
- `vocabPlanFor(ctx, today) -> vocabBudgetPlan(...) & {learnDue, knownDue, recallSrc, recallN}`.
- `dueSplit(vocab, today) -> {learn, known}`.

- [ ] Viết test "số từ mới vừa sức". Các assert:
  - `expectedReviews(0.8)` nằm trong 10,1–10,3; `expectedReviews(0.62)` nằm trong 25–27.
  - `vocabBudgetPlan({minutes:30, cap:20, recall:0.8, learnDue:0, knownDue:0}).newTarget === 10`; với `recall:0.62` thì `5`; với `recall:0.9` thì `13`.
  - Ràng buộc trần: `cap:10, recall:0.9` thì `newTarget === 10`, `limitedBy === 'cap'`.
  - Hết chỗ: `learnDue:134, recall:0.8, cap:10` thì `reviewTarget === 134`, `newTarget === 6`, `limitedBy === 'room'`. `learnDue:250` thì `reviewTarget === 180`, `newTarget === 0`, `limitedBy === 'full'`.
  - `knownDue:887` thì `knownTarget === 30` và `newTarget` không đổi.
  - `recallRate`: dùng `days.rv` trong 14 ngày khi đủ 30 lượt; nếu không thì dùng `vocab ok/n` của từ không phải known; nếu không nữa thì 0,8.
  - `review` với từ known ở hộp 4: đúng thì hộp 5, `ivl` 120, due +120; sai thì status `learning`, hộp 1.
  - `review` ở hộp 5 không có `ivl`: đúng thì `ivl` 30, rồi 60, 120, 120. Hộp 4 trả lời đúng thì sang hộp 5 với `ivl` 16. Sai thì `ivl` bị xóa.
  - `dueList` xếp từ known sau từ đang học.
- [ ] Chạy `node tests/core.test.js`. Phải có ✗ vì hàm chưa có.
- [ ] Viết các hàm. `dailyPlan` dùng `vocabPlanFor`. Bỏ hai ngưỡng 100/200. Bước review có `target = reviewTarget + knownTarget`; bước new chỉ có khi `newTarget > 0`. Dòng lý do viết theo spec.
- [ ] Sửa các test `dailyPlan` cũ cho khớp cách tính mới:
  - plan1: review 134 trong 22 phút, new 6 trong 7 phút;
  - plan250: review 180, không có bước new, detail ghi "chiếm hết 30 phút";
  - plan0: new 10.
- [ ] Chạy mọi file trong `tests/`. Kết quả phải là 0 ✗.

### Task 2: Nối vào app, server, Cài đặt

**Files:** sửa `js/app.js` (`reviewWord` dòng 460, `renderSidebar` dòng 878, `viewLearnNew` dòng 5269 và 5590–5620, các dòng `newVocabStats(... SET.dailyNewWords)` 3079/3461/3547/6072, form Cài đặt dòng 18982) và `server/server.js` (dòng 66 và 690).

**Consumes:** `addRecallTally`, `vocabPlanFor`, `dueSplit`, `KNOWN_CHECK_CAP` từ Task 1.

- [ ] Trong `reviewWord`: nếu từ trước khi ôn không phải known thì `d.rv = C.addRecallTally(d.rv, ok)`, sau đó gọi `save()`.
- [ ] Thêm hàm `todayNewLimit() -> {limit, planned, vb}`. Lấy `target` của bước `vocab_new` hôm nay. Nếu không có bước đó thì `planned: false`, `limit` lấy từ `vb.steady`. Thay các chỗ đang dùng `SET.dailyNewWords` bằng hàm này. Trang Học từ mới thêm banner lý do khi `!planned`.
- [ ] Thanh bên: số đến hạn = `learn + min(known, KNOWN_CHECK_CAP)`.
- [ ] Cài đặt:
  - thêm ô `vocabMinutes` (min 10, max 120);
  - ô cũ đổi nhãn thành "Tối đa từ mới mỗi ngày";
  - server thêm `vocabMinutes: 30` và kẹp 10–120.
- [ ] Chạy `node --check` cho các file đã sửa, chạy mọi test và `node scripts/check-content.js`.
- [ ] Thử trên server thử (cổng 8783, bản sao dữ liệu thật):
  - kế hoạch hôm nay hiện ôn 180 và lý do;
  - trang Học từ mới có banner;
  - đổi phút ở Cài đặt thì số từ thay đổi;
  - console không có lỗi.
- [ ] Commit trên `tram-hoc-mvp`.
