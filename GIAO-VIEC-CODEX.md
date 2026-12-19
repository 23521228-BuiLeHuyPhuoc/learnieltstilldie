# Giao việc cho Codex: IELTS đợt A (16/12/2026)

Đọc `AGENTS.md` trước. Làm trên nhánh `tram-hoc-mvp`. Không đụng `data/user/`, `archive/`, nhánh `toeic-sw-ky-niem`. Không push, không merge `main`.

## Người dùng muốn gì
- Web học IELTS Academic đủ 4 kỹ năng, đích overall 7.5 (thi cuối 12/2027). Không chỉ làm đề: phải dạy từ vựng theo chủ đề, collocation, idiom, word family, paraphrase, ngữ pháp, cách viết Task 1/Task 2, cách nói Part 1/2/3.
- **Bỏ hết TOEIC khỏi nhánh này** (bản TOEIC giữ ở nhánh `toeic-sw-ky-niem`). Dữ liệu cũ trong `state.json` (`attempts`, `mocks`) để nguyên, không xóa.
- Paraphrase giữ lại, chuyển sang IELTS. Đề L/R chỉ dùng sách Cambridge người dùng tự có (không chép đề vào repo).
- Kế hoạch chi tiết: Claude Doc "brainstorm IELTS" (bảng Đợt A/B/C).

## Đã làm (chưa commit)
- `js/core.js`: hằng số và hàm IELTS Writing/Speaking (`IELTS_TOPICS`, `IELTS_W_TASKS`, `IELTS_W_CRITERIA`, `IELTS_S_CRITERIA`, `IELTS_S_PARTS`, `ieltsCriteriaBand`, `ieltsWritingBand`, `ieltsWordCheck`, `ieltsWSAdd/Update/SetResult/ReviewList/Stats`, `ieltsNextWritingTask`, `ieltsNextSpeakingPart`, `ieltsChartOk`); `normalizeIelts` có thêm `writing`, `speaking`, `wsReview`, `wDraft`, `sSet`; `ieltsReadiness` tính 4 kỹ năng; `dailyPlan` thay bước TOEIC bằng `ielts_w`, `ielts_s`; `PLAN_V` = 6.
- `server/prompts.js`: kho `ielts_w1`, `ielts_w2`, `ielts_s_set`; task `grade_ielts_writing`, `grade_ielts_speaking` (audio).
- `server/server.js`: kho IELTS có lọc `type`, gửi chủ đề chưa dùng gần đây.
- `data/ielts/lessons.json`: 17 bài học (Task 1 bảy dạng, Task 2 năm dạng, Speaking Part 1/2/3).
- `js/app.js`:
  - Trang mới: `#/ielts/writing`, `#/ielts/speaking`, bài học `/bai-hoc/<id>`, làm bài `/lam`, xem kết quả `/bai/<id>`, làm lại `/lai/<id>`, `/tiep-theo`. Có vẽ biểu đồ SVG cho Task 1 và chấm nền.
  - Đã xóa khối view TOEIC (Speaking, Writing, Thi thử).
  - Menu IELTS gồm L&R, Writing, Speaking, Từ vựng, Ngữ pháp, Paraphrase (`#/ielts/paraphrase`). Đường cũ `#/writing`, `#/speaking`, `#/thi-thu`, `#/toeic` chuyển sang IELTS.
  - Lịch sử viết lại không còn TOEIC. Thẻ "Hôm nay ở đây" có `ielts_w`, `ielts_s`.
- `tests/ielts.test.js`: 25 test đạt.

## Còn lại (theo thứ tự)
1. `js/app.js` còn sót TOEIC:
   - Content editor kind `image`: các dòng `IMAGES`, `data/toeic-images`, `renderImageRef`.
   - Cài đặt mục tiêu TOEIC: `toeicTarget`, `normalizeToeicTarget`, `TOEIC_EXAM_DAY`.
   - `REVIEW_HOME.toeic` và các chữ TOEIC ở Từ vựng, Collocation, Ngữ pháp.
   - Trong `viewParaphrase` đổi `#/writing/paraphrase` thành `#/ielts/paraphrase`, đổi nút "Writing" về `#/ielts/writing`, đổi chữ Q8/Q11 thành mở bài Task 2 / nhắc câu hỏi Speaking (giữ id `q8-mo-bai`, `q11-nhac-lai`).
   - `KIND_VI`: bỏ kind TOEIC, thêm `ielts_w1`, `ielts_w2`, `ielts_s_set`, `grade_ielts_writing`, `grade_ielts_speaking`.
   - Gọi `renderTodayHereCard('ielts_w'/'ielts_s')` trong `viewIeltsWriting`, `viewIeltsSpeaking`.
   - Sửa `ieltsBossHtml` và `viewIelts` cho 4 kỹ năng, kèm thẻ Writing/Speaking.
2. `css/app.css`: thêm style cho các class mới: `ie-chart`, `ie-svg`, `ie-grid`, `ie-ax`, `ie-axis`, `ie-pie(s)`, `ie-legend`, `ie-prompt`, `ie-cue`, `ie-q-big`, `ie-ans-part`, `ie-better`, `ie-crit`, `ie-ul`, `ie-check`, `ie-examples`, `ie-ex`, `ie-phr`, `ie-last`, `ie-lv`, `ie-notes`, `ie-data`, `ie-table-wrap`. Thêm biến màu `--ie-c1..6`.
3. `js/core.js`:
   - Bỏ hàm TOEIC không còn dùng: mock, toeicReview, scale, kho ảnh, `nextSpeakingKind`, `nextWritingKind`, `toeicReadiness`...
   - Bỏ track `toeic` trong danh sách track; bỏ chữ TOEIC ở `planStepDetail` và ôn tập.
   - Bật OPAL (bỏ lọc `OPAL_SKIP`).
4. `server/`:
   - Bỏ prompt và kho TOEIC (`s_q*`, `w_email`, `w_essay`, `grade_writing`, `grade_speaking`), `kho-de.js`, `toeicTarget`/`toeicDate` trong settings, kind `image` trong `content.js`.
   - Đổi ngữ cảnh TOEIC thành IELTS Academic trong prompt từ vựng, ngữ pháp, paraphrase, planner (đổi `toeic_usage_vi` thành cách dùng trong IELTS, giữ tương thích cache).
5. Xóa `data/toeic-images/` và phần ảnh trong `scripts/check-content.js`. Xóa test TOEIC/kho-de.
6. Sửa test đang đỏ:
   - `tests/core.test.js`: 2 ✗ ("Đợt H — dailyPlan…", "Đợt H — applyEvent…").
   - `tests/motorola-plan.test.js`: 2 ✗.
   - Cả 4 đều do bước TOEIC Speaking/Writing đã bỏ khỏi `dailyPlan`.
7. Kiểm tra:
   - `node --check` mọi file js đã sửa.
   - Chạy mọi file trong `tests/`, xem từng dòng ✗.
   - `node scripts/check-content.js`.
   - Thử trên server tạm: `TRAM_USER_DIR` trỏ vào bản sao `data/user`, cổng 8796, `TRAM_PHONE_HOST=127.0.0.1`.
8. Cập nhật `AGENTS.md`, `README`, `docs/BAN-GIAO-tram-hoc.md`, rồi commit trên `tram-hoc-mvp`. Hỏi người dùng trước khi restart cổng 8777 (server/ có đổi).

Sau đợt A còn đợt B/C:
- **Đợt B:** từ vựng 20 chủ đề kèm collocation/idiom/word family, thư viện Cambridge xem trong trang, chiến thuật từng dạng câu L/R.
- **Đợt C:** thi thử 4 kỹ năng, giám khảo Speaking AI, shadowing, dictation.
