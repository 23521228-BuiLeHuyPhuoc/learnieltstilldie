# Sửa nội dung lỗi thời

Dành cho chatbot (Claude Code, Antigravity, agy…) hoặc chính người dùng. Khi người dùng nhắn kiểu "thẻ FlatList lỗi thời", "câu này sai rồi" hay "Expo SDK mới đổi cách làm X", làm theo file này để sửa ngay, đúng chỗ và không làm hỏng dữ liệu.

Có hai cách sửa:
- **Trong web:** nút "Báo lỗi thời" cho AI soạn bản sửa; người dùng xem trước rồi bấm Áp dụng. Xem mục cuối.
- **Sửa thẳng file:** làm theo các bước dưới đây.

## Nội dung nằm ở đâu

| Loại nội dung | File | Ghi chú |
|---|---|---|
| Thẻ kiến thức (phỏng vấn React Native, JS/TS, OOP, DSA, Kotlin, Android) | `data/cards/cards.json` | Schema và cách kiểm từng thẻ: `docs/cap-nhat-the-kien-thuc.md`. AI chỉ hỏi và chấm trong phạm vi thẻ, nên thẻ sai thì chấm sai. |
| Lộ trình, module Kotlin/Android, mốc dự án | `data/roadmap.json` | Mỗi mốc có `id`, `title`, `doneWhen`, `cardIds`. Module Kotlin có thêm `objectives`, `exercise`. |
| Chủ điểm ngữ pháp | `data/grammar/topics.json` | Sinh từ `data/user/import/grammar.csv` bằng `node scripts/build-grammar.js`. Sửa thẳng `topics.json` thì nhớ sửa cả dòng tương ứng trong CSV, nếu không lần chạy build sau sẽ ghi đè. |
| Bộ đề DSA | `data/dsa/problems.json` | Mỗi bài có test và lời giải mẫu (`solution_js`, có bài thêm `solution_cpp`). |
| Ảnh TOEIC Speaking Q3–4, Writing Q1–5 | `data/toeic-images/images.json` | AI không nhìn được ảnh, chỉ đọc `desc_en`. Mô tả sai thì AI chấm sai. |
| Định dạng đề TOEIC (số câu, thời gian, thang điểm) | `TASK_INFO` và `speakSteps` trong `js/app.js`; `SPEAK_KIND`, `BUFFER`, `TASKS` trong `server/prompts.js`; `dailyPlan`, `toeicReadiness` trong `js/core.js` | Chỉ phải sửa khi ETS đổi format đề. |
| Câu hỏi và đề AI đã soạn sẵn (đề TOEIC, câu từ vựng, câu sửa lỗi ngữ pháp, câu đoán code Kotlin) | `data/user/buffer.json` | Không có trong git. **Tắt server trước khi sửa**, vì server giữ kho trong bộ nhớ và sẽ ghi đè file. Xóa mục lỗi thời, AI sẽ tự soạn mục mới. Nếu câu sai vì prompt thì sửa prompt trong `server/prompts.js`. |
| Lời giải thích ngữ pháp đã lưu | `data/user/grammar-cache.json` | Xóa khóa của chủ điểm thì lần sau bấm "Giải thích dễ hiểu" AI sẽ soạn lại. |
| Báo cáo "Báo sai" / "Báo lỗi thời" | `data/user/reports.json` | Cách xử lý từng loại: `docs/cap-nhat-the-kien-thuc.md`. |

`data/user/` là dữ liệu học thật của người dùng. Ngoài `buffer.json` và `grammar-cache.json` ở trên, **không sửa gì trong đó**. Riêng `state.json` và `vocab.json`, tuyệt đối không ghi đè.

## Các bước sửa
1. **Tìm đúng mục.** Dùng `id` nếu người dùng đưa, còn không thì tìm theo chữ, ví dụ `grep -n "FlatList" data/cards/cards.json`.
2. **Kiểm bằng nguồn chính thức** trước khi sửa: developer.android.com, kotlinlang.org, reactnative.dev, react.dev, docs.expo.dev, reactnavigation.org, MDN, typescriptlang.org… Không dùng blog. Không chắc thì bỏ câu đó, đừng đoán.
3. **Sửa đúng phần lỗi thời** và giữ nguyên `id`, vì tiến độ học được lưu theo id.
   - Với thẻ: cập nhật cả `applies_to` (phiên bản áp dụng) và đặt `verified` thành ngày hôm nay.
   - Khái niệm đổi hẳn: tạo thẻ mới với id mới, sửa các `cardIds` trong `data/roadmap.json` trỏ sang thẻ mới, rồi mới xóa thẻ cũ.
4. **Kiểm tra:**
   - Mọi nội dung: `node scripts/check-content.js`. Thêm `--stale` để liệt kê thẻ quá 45 ngày chưa kiểm.
   - Có sửa DSA: `node scripts/check-dsa.js`.
   - Có sửa code: `node --check <file>` và chạy mọi file trong `tests/` (`node tests/<tên>.js`). Phải không còn dòng `✗` nào.
5. **Cho web nhận bản mới:**
   - Sửa file trong `data/` (trừ `data/user`): bấm F5 ở tab Trạm học là đủ.
   - Sửa `server/*.js`: tắt cửa sổ `start.bat` rồi mở lại.
6. **Commit** trên nhánh `tram-hoc-mvp`, ghi rõ sửa gì và vì sao, ví dụ `Cập nhật thẻ rn-navigation theo React Navigation 7`. Không đẩy lên `main` khi người dùng chưa bảo.
7. **Báo lại bằng tiếng Việt:** sửa mục nào, theo nguồn nào, còn chỗ nào chưa chắc.

## Sửa trong web
- Ở thẻ kiến thức, câu hỏi hay đề bài, bấm **Báo lỗi thời**, rồi ghi chỗ nào sai hoặc đã đổi.
- AI đọc nội dung gốc cùng ghi chú của bạn, soạn bản sửa kèm giải thích và nguồn.
- Web hiện bản cũ và bản mới cạnh nhau. Bấm **Áp dụng** thì server kiểm định dạng, lưu bản cũ vào `data/user/content-history/`, rồi mới ghi file.
- Câu do AI soạn sẵn (đề TOEIC, câu từ vựng…) thì không cần sửa: bấm **Bỏ câu này**, AI sẽ soạn câu khác.
