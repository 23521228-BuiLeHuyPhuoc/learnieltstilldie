# Sửa nội dung lỗi thời

Dành cho chatbot (Claude Code, Antigravity, agy…) hoặc chính người dùng. Khi người dùng nhắn kiểu "thẻ FlatList lỗi thời", "câu này sai rồi" hay "Expo SDK mới đổi cách làm X", làm theo file này để sửa ngay, đúng chỗ và không làm hỏng dữ liệu.

Có ba cách sửa:
- **Trong web:** nút "Báo lỗi thời" cho AI soạn bản sửa; người dùng xem trước rồi bấm Áp dụng. Xem mục cuối.
- **Chatbot "Sửa app"** (nút tròn góc phải mọi trang): nhắn điều cần sửa, kể cả sửa code. agy (mặc định `gemini-4-neon-xhigh`) sửa trong worktree riêng theo đúng các bước dưới đây, Trạm học tự chạy kiểm tra, người dùng xem diff rồi bấm Áp dụng (commit vào `tram-hoc-mvp` và khởi động lại server).
- **Sửa thẳng file:** làm theo các bước dưới đây.

## Nội dung nằm ở đâu

| Loại nội dung | File | Ghi chú |
|---|---|---|
| Thẻ kiến thức (phỏng vấn React Native, JS/TS, OOP, DSA, Kotlin, Android) | `data/cards/cards.json` | Schema và cách kiểm từng thẻ: `docs/cap-nhat-the-kien-thuc.md`. AI chỉ hỏi và chấm trong phạm vi thẻ, nên thẻ sai thì chấm sai. |
| Lộ trình, module Kotlin/Android, mốc dự án | `data/roadmap.json` | Mỗi mốc có `id`, `title`, `doneWhen`, `cardIds`. Module Kotlin có thêm `objectives`, `exercise`. |
| Xưởng Kotlin: bài học, bài tập, câu hỏi nhanh (Phần 1 c01–c08 Kotlin, Phần 2 c09–c17 Android, Phần 3 p01–p02 Project thật) | **Nguồn:** `data/kotlin/src/cNN.js` và `data/kotlin/src/pNN.js`. **Không** sửa `data/kotlin/lessons/*.json` và `curriculum.json` (file dựng ra). Bài Phần 3 có trường `milestone` trỏ vào mốc trên trang dự án (`data/roadmap.json`, `kotlin-project-1`/`kotlin-project-2`); `build-kotlin.js` báo lỗi nếu mốc không có. | Bài tập có `extra: true` là "Luyện thêm", không bắt buộc để xong bài. Test dạng `expr` chạy trong file không có import, nên gọi qua hàm phụ viết trong starter và solution. Sửa nguồn rồi chạy `node scripts/build-kotlin.js --only=cNN`. Script biên dịch và chạy thật: lời giải phải đạt mọi test, code khởi đầu không được đạt. Chương 9 trở đi chạy trên phòng lab Android (cần Android Studio và SDK, mỗi bài 10–60 giây). Giữ nguyên `id` bài và bài tập. Tên test Kotlin trong dấu backtick không được chứa `. ; [ ] / < > : \`. |
| Phiên bản thư viện Android dùng để chấm (AGP, Kotlin, Compose BOM, Room, Retrofit, Hilt…) | `data/android/lab-template/gradle/libs.versions.toml` (Gradle: `gradle/wrapper/gradle-wrapper.properties`) | Khi bài học nói tới phiên bản mới, nâng ở đây, rồi chạy `node scripts/build-kotlin.js --only=c09,c10,c11,c12,c13,c14,c15,c16,c17 --force` để chắc mọi lời giải vẫn đạt. Lần đầu sau khi đổi, phòng lab tự tải lại thư viện (cần mạng). |
| Album từ vựng theo đề tài, mức B1–C2 | **Nguồn:** `data/wordlists/topic-assign.json` (đề tài, danh sách từ Trạm học phân, từ bị loại). Mức lấy cao nhất giữa CEFR-J, Oxford 5000, Octanove C1/C2 (file gốc ở `data/user/import/wordlists/{cefrj,oxford,octanove}/`, có NGUON.md). **Không** sửa tay file album dựng ra (`data/user/wordlists/topic-albums.json`, hoặc `data/wordlists/topic-albums.json` khi không có Oxford). | Sửa `assign`/`exclude` rồi chạy `node scripts/build-topic-albums.js` (thêm `--check` để chỉ xem số liệu, `--todo=<file>` để xuất từ mới chưa có đề tài), sau đó khởi động lại server. Tên album là khóa lưu trong sổ từ (`album` của từng từ): đổi cách chia phần thì từ đã nhập vẫn giữ tên cũ. Tên hiển thị của album cũ (TSL/BSL/NAWL/NGSL) đặt ở `ALBUM_TITLE_RULES` trong `js/core.js`, không đổi khóa. |
| Lý thuyết + trắc nghiệm React Native theo mục lục khóa Unicode (Module 1–17) | `data/rn-quiz/m01.json` … `m17.json` (mục lục: `data/rn-quiz/muc-luc.json`) | Mỗi bài có `theory` (các mục `sections[].md`), `items` (hàm, khái niệm, mỗi mục trỏ về `section`) và `questions`. Sửa thẳng file `mNN.json`, giữ nguyên mọi `id`. Lý thuyết sai thì sửa lý thuyết trước, rồi sửa mọi câu của mục đó. Luật bắt buộc: đáp án đúng **không** được là phương án dài nhất; mỗi mục có ít nhất 2 câu khác `type`. Kiểm bằng `node scripts/check-rn-quiz.js --module N` (đã nối vào `check-content.js`), và kiểm tên hàm có thật bằng `node scripts/verify-rn-quiz-apis.js --rn E:\ReactNative --module N`. Phiên bản chuẩn: Expo SDK 57 cho M2–13, SDK 58 cho M14–17. |
| Chủ điểm ngữ pháp | `data/grammar/topics.json` | Sinh từ `data/user/import/grammar.csv` bằng `node scripts/build-grammar.js`. Chủ điểm sửa bằng nút **Báo lỗi thời** trong web được gắn trường `edited` (ngày sửa) và `build-grammar.js` sẽ **tự động giữ nguyên** thay vì ghi đè từ CSV. Nếu sửa tay trực tiếp trong `topics.json` mà không gắn `edited` thì nhớ sửa cả dòng tương ứng trong CSV. |
| Bài học ngữ pháp tự soạn (giải thích, ví dụ, bài tập hiện trong trang chủ điểm) | `data/grammar/bai-hoc/<nhóm>.json` | Sửa thẳng file nhóm, giữ nguyên `id` của bài. Câu gõ tay phải ghi đủ mọi cách viết đúng trong `answer` (web tự coi hoa thường, dấu cuối câu, dạng rút gọn là một). Sửa xong chạy `node scripts/build-bai-ngu-phap.js` để kiểm định dạng và dựng lại `muc-luc.json` (**không** sửa tay file này). Không chép câu trong sách. |
| Bài kỹ năng IELTS tự soạn (Viết, Nói, Đọc, Nghe, phát âm, cách dùng từ) | `data/ielts/bai-hoc/<nhóm>.json` | Cùng định dạng và cách sửa với bài học ngữ pháp ở dòng trên. |
| Bộ đề DSA | `data/dsa/problems.json` | Mỗi bài có test và lời giải mẫu (`solution_js`, có bài thêm `solution_cpp`). Sửa trong web chỉ được phép đổi `title`, `statement`, `constraints`, `hints` (không sửa `tests`, `solution_*`, `fn`, `params`, `types`). |
| IELTS Academic | `data/ielts/lessons.json`, `js/core.js`, `js/app.js`, `server/prompts.js` | Kiểm tra theo tài liệu chính thức của IELTS. |
| Câu hỏi và đề AI đã soạn sẵn (đề IELTS, câu từ vựng, câu sửa lỗi ngữ pháp, câu đoán code Kotlin) | `data/user/buffer.json` | Không có trong git. **Tắt server trước khi sửa**, vì server giữ kho trong bộ nhớ và sẽ ghi đè file. Xóa mục lỗi thời, AI sẽ tự soạn mục mới. Nếu câu sai vì prompt thì sửa prompt trong `server/prompts.js`. |
| Lời giải thích ngữ pháp đã lưu | `data/user/grammar-cache.json` | Xóa khóa của chủ điểm thì lần sau bấm "Giải thích dễ hiểu" AI sẽ soạn lại. |
| Báo cáo "Báo sai" / "Báo lỗi thời" | `data/user/reports.json` | Cách xử lý từng loại: `docs/cap-nhat-the-kien-thuc.md`. |

`data/user/` là dữ liệu học thật của người dùng. Ngoài `buffer.json` và `grammar-cache.json` ở trên, **không sửa gì trong đó**. Riêng `state.json` và `vocab.json`, tuyệt đối không ghi đè.

## Các bước sửa
1. **Tìm đúng mục.** Dùng `id` nếu người dùng đưa, còn không thì tìm theo chữ, ví dụ `grep -n "FlatList" data/cards/cards.json`.
2. **Kiểm bằng nguồn chính thức** trước khi sửa. Nội dung IELTS: ielts.org (trang định dạng bài thi, band descriptors), Cambridge English, British Council, IDP, Cambridge Dictionary/Grammar, Oxford Learner's Dictionaries; sửa xong cập nhật mảng `sources` của bài đó (check-content chỉ nhận các host trong `SOURCE_HOSTS`). Lập trình: developer.android.com, kotlinlang.org, reactnative.dev, react.dev, docs.expo.dev, reactnavigation.org, MDN, typescriptlang.org… Không dùng blog. Không chắc thì bỏ câu đó, đừng đoán.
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

### 1. Sửa nội dung tĩnh bằng nút **Báo lỗi thời**
Nút **Báo lỗi thời** mở khung sửa chung dùng AI (model mạnh, task `content_fix`), hiện có ở:
- **Thẻ kiến thức (`card` → `data/cards/cards.json`):** từng thẻ trong danh sách thẻ ở Phòng phỏng vấn, popup xem nhanh thẻ ở Lộ trình/Kotlin, thẻ nhận xét ngay sau mỗi câu phỏng vấn (thẻ đang hỏi), và tổng kết buổi phỏng vấn. Áp dụng xong tự đặt `verified` thành hôm nay để bỏ nhãn "cần kiểm lại".
- **Mốc lộ trình & module Kotlin (`milestone` → `data/roadmap.json`):** trên trang chi tiết từng module Kotlin và từng mốc dự án / mục tiêu trong Lộ trình.
- **Chủ điểm ngữ pháp (`grammar` → `data/grammar/topics.json`):** trên trang chi tiết chủ điểm ngữ pháp. Áp dụng xong tự gắn `edited` (ngày sửa) để `scripts/build-grammar.js` giữ nguyên thay vì ghi đè từ CSV.
- **Bài DSA (`dsa` → `data/dsa/problems.json`):** trên đầu trang làm bài DSA (chỉ sửa `title`, `statement`, `constraints`, `hints`; chặn tuyệt đối sửa `tests`, `solution_*`, `fn`, `params`, `types`).

Quy trình trong khung **Báo lỗi thời**:
1. Nhập ghi chú *"Chỗ nào lỗi thời hoặc sai? Có thể dán link hoặc đoạn tài liệu mới"* (tối đa 4.000 ký tự) rồi bấm **Nhờ AI sửa**.
2. AI đọc bản gốc + ghi chú và trả đề xuất:
   - Nếu cần cập nhật (`update`): web hiện **bản hiện tại** và **bản mới AI đề xuất** cạnh nhau, tô nổi những trường thay đổi cùng danh sách `changes_vi` và nguồn chính thức. Chọn **Áp dụng**, **Sửa lại ghi chú**, hoặc **Hủy**.
   - Nếu chưa chắc (`need_info`) hoặc thấy vẫn đúng (`no_change`): web hiện lý do của AI để bạn bổ sung ghi chú/tài liệu rồi bấm **Gửi lại cho AI**.
3. Khi bấm **Áp dụng**: server kiểm chống ghi đè bằng hash bản gốc (lệch trả `409`), kiểm schema qua `server/content.js`, lưu bản cũ vào `data/user/content-history/<thời-điểm>-<kind>-<id>.json`, ghi file nguyên tử (file tạm rồi đổi tên, giữ nguyên `id`, thứ tự và thụt lề), và thêm một dòng vào `data/user/content-log.json`. Web tự nạp lại dữ liệu mới vào bộ nhớ và vẽ lại trang.
4. **Hoàn tác:** vào **Cài đặt → Nội dung đã sửa** để xem danh sách mọi lần đã áp dụng (ngày, loại, mục, thay đổi, nguồn) và bấm **Hoàn tác** cho từng dòng để khôi phục bản cũ từ `data/user/content-history/` (có kiểm hash để không hoàn tác đè lên bản mới hơn).
5. Nhớ nhờ chatbot commit các thay đổi trong `data/` trên nhánh `tram-hoc-mvp` sau khi đã ưng ý.

### 2. Bỏ câu do AI soạn sẵn bằng nút **Bỏ câu này**
- Với các câu/đề nằm trong kho AI soạn sẵn — gồm câu **Đấu nhanh** (từ vựng AI), câu **Sửa lỗi 60 giây** (ngữ pháp AI), và câu **Đoán kết quả code Kotlin** (AI) — bấm **Bỏ câu này** để gọi `/api/buffer/drop`.
- Server xóa câu đó khỏi kho, soạn câu khác thay thế, và ghi một dòng `type: "dropped"` vào `data/user/reports.json` để theo dõi prompt nào hay ra câu lỗi thời.
- Nút **Báo sai** cũ vẫn giữ nguyên ở mọi màn hình để ghi báo cáo vào `data/user/reports.json`.
