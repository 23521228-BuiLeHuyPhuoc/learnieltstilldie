# Bàn giao: module C++ cho vị trí C++ Intern Endava (tab "Phỏng vấn theo CV")

Viết ngày 2026-12-03 bởi Claude (Opus 5.5), để phiên Claude khác làm tiếp. Đọc `AGENTS.md` trước, rồi đọc hết file này.

## Người dùng muốn gì
Người dùng nói nguyên văn:

> "cái phỏng vấn theo CV thêm một module bự về C++ nữa, tui muốn apply C++ intern endava ý, kiến thức tui có chỉ là DSA với OOP thôi, nhưng tui muốn thêm nhiều câu hỏi, kiến thức về C++ nữa. Thêm vào cho tôi để tôi học."

- Họ là sinh viên năm cuối, đã có nền DSA và OOP bằng C++. Họ muốn **học và luyện kiến thức C++** để phỏng vấn kỳ thực tập C++ ở Endava (TP.HCM).
- Module C++ nằm trong tab **Phỏng vấn theo CV** (`#/phong-van-cv`). Luyện bằng đúng cách đang có: trả lời bằng tiếng Anh → Chấm → điểm, ý thiếu, câu mẫu → Câu tiếp.
- Họ cần cả **lý thuyết để đọc** ("kiến thức… để tôi học"), không chỉ câu hỏi.
- Người dùng từng rất bực khi tui tự thêm chủ đề không được yêu cầu (track Mạng máy tính). **Không tự thêm** Linux, socket, 5G hay telecom. Muốn thêm thì hỏi họ trước (xem mục "Gợi ý hỏi người dùng").
- Trả lời người dùng bằng tiếng Việt, giọng "tui"/"bạn".

## Đã làm (chưa commit)
- **119 thẻ track `cpp`** đã gộp vào `data/cards/cards.json` (tổng kho 481 thẻ), thêm `tracks.cpp = "C++ (English)"`. File này **đang sửa, chưa commit**.
- Mỗi thẻ có các trường:
  - `id`: dạng `cpp-<chủ đề>-<slug>`;
  - `concept`: câu hỏi phỏng vấn bằng tiếng Anh;
  - `summary`: giải thích bằng tiếng Việt;
  - `key_points`: 4 ý trả lời mẫu bằng tiếng Anh;
  - `pitfalls`: lỗi hay gặp, viết tiếng Việt;
  - `applies_to`;
  - `sources`: link https, cả 172 link đã kiểm trả về 200;
  - `verified`: "2026-12-03";
  - **trường mới `example`**: chuỗi code C++ ngắn, có ở 84 thẻ. Validator chỉ báo thiếu khóa, nên khóa thêm vẫn qua.
- Phạm vi chỉ có C++. Không so sánh với Java, Kotlin hay JS (memory `user-oop-cpp-only`).
- Số thẻ theo prefix id:

| prefix | Chủ đề (tên hiển thị gợi ý) | Số thẻ |
|---|---|---|
| `cpp-core-` | C++ nền tảng (biên dịch, kiểu, const, static, ép kiểu) | 13 |
| `cpp-ptr-` | Con trỏ & tham chiếu | 9 |
| `cpp-mem-` | Bộ nhớ, RAII & smart pointer | 12 |
| `cpp-class-` | Lớp & vòng đời đối tượng | 12 |
| `cpp-oop-` | OOP trong C++ | 12 |
| `cpp-move-` | Move semantics & C++ hiện đại | 12 |
| `cpp-tmpl-` | Template | 7 |
| `cpp-stl-` | STL: container & iterator | 12 |
| `cpp-algo-` | STL: thuật toán & lambda | 7 |
| `cpp-err-` | Ngoại lệ & xử lý lỗi | 6 |
| `cpp-conc-` | Đa luồng | 10 |
| `cpp-tools-` | Build, debug & unit test (g++, CMake, GDB, Valgrind/ASan, GoogleTest) | 7 |

- Script soạn thẻ là `.claude/jobs/motorola/gen-cpp.js` (thư mục gitignore). Chạy `node gen-cpp.js` để ra `the-cpp.json`, rồi `node ghep-the.js the-cpp.json` để gộp vào `cards.json` có kiểm schema. Sửa hay thêm thẻ thì sửa script này rồi chạy lại hai lệnh; thẻ trùng id sẽ thay bản cũ.
- Track OOP cũ (`oop`, 13 thẻ tiếng Việt) và DSA (`dsa`) giữ nguyên, không đụng. Có vài chủ đề trùng ý với `cpp-oop-*` và `cpp-mem-*`, nhưng bản `cpp` viết tiếng Anh để phỏng vấn.
- Hiện trạng kiểm tra: `node scripts/check-content.js` đạt, mọi file trong `tests/` không có `✗`.
- Lưu ý:
  - Track `cpp` mới đã tự hiện trong Phòng phỏng vấn (`#/phong-van`), vì danh sách track đọc động từ `CARDS.tracks`. Nhưng prompt hỏi đáp ở đó chưa coi `cpp` là C++ (xem việc 6).
  - Trong tab Phỏng vấn theo CV, thẻ `cpp` **chưa hiện**, vì `CV_TOPICS` chỉ lọc track `cv`.

## Nghiên cứu Endava (để biết nên dạy gì)
- Trang chính thức <https://www.endava.com/careers/early-careers/internship-programmes/vietnam> (đợt hiện tại đã đóng đơn):
  - thực tập 10 tuần ở TP.HCM, full-time, làm tại văn phòng, nhận sinh viên năm 3–4 hoặc mới tốt nghiệp, cần làm việc được bằng tiếng Anh;
  - kỳ C++ Telecom: viết từ đầu ứng dụng C++ mô phỏng sóng 5G; học Agile/Scrum, telecom cơ bản, Linux, git, unit test, automation test, debug;
  - một kỳ C/C++ khác: chat service theo microservices (C++ phía server, Python/C++ phía client, Docker, Kubernetes).
- Tin tuyển trên job board (đã hết hạn, chỉ tham khảo): C/C++ cơ bản, Python, Bash, network/socket programming, Linux, Git, unit test, GDB, Valgrind.
- Vì vậy bộ thẻ có chủ đề "Build, debug & unit test" (GDB, Valgrind/ASan, GoogleTest, CMake) và "Đa luồng". Linux, socket, telecom **chưa làm**, chờ người dùng đồng ý.

## Việc còn lại
Logic thuần đặt trong `js/core.js` và phải có test. Prompt đặt trong `server/prompts.js`.

### 1. `js/core.js`: đưa C++ vào danh mục chủ đề
Các vị trí: `CV_TOPICS` ở khoảng dòng 7401, `cvTopicCards` 7441, `cvTopicStats` 7448, `cvDrillPick` 7467, `cvInterviewCounts` 7385.

- Thêm 12 mục vào `CV_TOPICS` với `track: 'cpp'` và `group: 'C++ (Endava)'`, id ngắn gọn như `cpp-core`, `cpp-ptr`… Tên lấy từ bảng trên. Các mục cũ có thể ngầm hiểu `track: 'cv'`.
- `cvTopicCards(cards, topicId)`:
  - lọc theo `c.track === (tp.track || 'cv')`, đừng cố định `'cv'` như hiện tại;
  - `'all'` giữ nghĩa cũ (mọi chủ đề track cv, kế hoạch Motorola đang dùng `topic=all`);
  - thêm id giả `'cpp'` = mọi chủ đề track cpp. Nên có hằng `CV_DRILL_CPP = 'cpp'`.
- **Cái bẫy trong `cvDrillPick`:**
  - đang gọi `ivReviewList(pool, cmap, 'cv', k)`. Hàm này lọc lại theo track, nên với pool C++ sẽ ra rỗng;
  - phải truyền đúng track (`'cpp'` khi topic là C++ hay `'cpp'`);
  - phần xoay vòng chủ đề cho thẻ mới (đang chỉ chạy khi `topicId === CV_DRILL_ALL`) cũng nên chạy cho `'cpp'`, duyệt các chủ đề track cpp.
- `cvTopicStats`:
  - thêm `track` vào từng chủ đề trả về;
  - app cần số tổng riêng của CV và của C++ cho hai nút ở hero. Có thể trả thêm `bySet: { cv: {total, practiced, due}, cpp: {...} }`.
- `cvInterviewCounts`:
  - thêm `cpp: ivTrackSchedule(cards, concepts, 'cpp', k).canOn` và cộng vào `total`, để badge sidebar tính cả câu C++ cần ôn;
  - sửa các `deepStrictEqual` trong `tests/cv-interview.test.js` theo shape mới.
- Export các hàm hay hằng mới ở cuối file. Danh sách export nằm ở dòng có `CV_TOPICS, CV_DRILL_ALL, cvTopicById, …`.

### 2. `js/app.js`: trang tab `#/phong-van-cv`
Hàm `viewCvInterview` ở khoảng dòng 19794.

- Hero thêm nút thứ hai "Luyện 5 câu C++ (Endava)" trỏ `#/phong-van-cv/luyen?topic=cpp&new=1`, cạnh nút "Luyện ngay 5 câu" (dòng 19823). Số "câu cần ôn" và "đã luyện" nên tách theo CV và C++, hoặc ghi rõ.
- Câu mô tả đầu trang thêm ý "và C++ Software Developer Intern – Endava".
- Bảng chủ đề tự hiện nhóm "C++ (Endava)" khi `cvTopicStats` có chủ đề cpp.
- Thêm link **"Đọc"** ở mỗi dòng, cạnh nút "Luyện", trỏ `#/phong-van-cv/doc?topic=<id>`. Kiểm khung 375 px: CSS bảng là `.cvd-row` trong `css/app.css`, trên điện thoại chia lưới 3 cột + nút.
- `cvTopicTitle` (dòng 19784): thêm `'cpp'` thành "Trộn các chủ đề C++".

### 3. Trang đọc lý thuyết mới `#/phong-van-cv/doc?topic=<id>`
- Router ở dòng 1094: `case 'phong-van-cv': return parts[1] === 'luyen' ? viewCvDrill() : parts[1] === 'doc' ? viewCvRead() : viewCvInterview();`.
- `viewCvRead()` liệt kê mọi thẻ của chủ đề theo thứ tự:
  - `concept` làm tiêu đề;
  - `summary` (tiếng Việt);
  - `key_points` (tiếng Anh, có nút loa `speak()`);
  - `example` trong `<pre class="kt-code-snip"><code>…</code></pre>` (class này đã có sẵn);
  - `pitfalls`;
  - badge điểm lần gần nhất, lấy từ `C.ivCardState(S.concepts[id], today())`.
- Đầu trang có nút quay về tab và nút "Luyện chủ đề này". Nên có mục lục nhảy nhanh tới từng câu.
- Luôn dùng `esc()` khi chèn chữ vào HTML.

### 4. Màn luyện `viewCvDrill` (dòng 19931)
- `answerKeyHtml(card)` (dòng 19958): hiện thêm `card.example` dạng code block.
- Badge tên chủ đề ở câu hỏi hiện khi `s.topic === C.CV_DRILL_ALL`; mở rộng cho `'cpp'`.

### 5. `server/prompts.js`: prompt chấm
- `grade_cv_answer` (dòng 1329) đang viết cứng vai "Software Engineer Intern role (Motorola Solutions)". Khi `card.track === 'cpp'`:
  - đổi vai thành "C++ Software Developer Intern at Endava (Ho Chi Minh City)", câu hỏi là kiến thức C++;
  - cho phép công nhận kiến thức C++ đúng chuẩn ngoài thẻ;
  - `better_answer_en` không được bịa dự án;
  - nhắc chấm theo mức intern.
- Thêm test trong `tests/prompts.test.js`: prompt với thẻ cpp phải chứa "Endava" và "C++".

### 6. `server/prompts.js`: Phòng phỏng vấn hiểu track `cpp`
- `codeLangFor` (dòng 95): thêm `'cpp'` để trả `'cpp'`.
- `isOopTrack` (dòng 114) đang chỉ nhận `'oop'`. Nó quyết định vai "C++ / software engineering internship" (khoảng dòng 1280, 1304), mentor (1435) và tổng kết (1813). Nên nhận cả `'cpp'`, hoặc tách hàm `isCppTrack`.
- `oopCppRule` (dòng 117) có chữ "OOP in C++ ONLY". Với track cpp đổi thành "C++ ONLY (C++17/20), do not compare with other languages".

### 7. Kiểm tra (bắt buộc theo AGENTS.md)
- `node --check` mọi file js đã sửa.
- Chạy **mọi** file trong `tests/` và đọc từng dòng `✗`.
- `node scripts/check-content.js`.
- Thêm test vào `tests/cv-interview.test.js`:
  - mọi thẻ track cpp thuộc đúng một chủ đề cpp;
  - `cvTopicCards(…,'cpp')` trả đủ 119 thẻ;
  - `cvDrillPick` với topic cpp: thẻ đến hạn trước, rồi thẻ mới xoay vòng chủ đề;
  - `'all'` không lẫn thẻ cpp.
- Thử giao diện trên **server thử cổng 8782**, nói rõ với người dùng đó là **dữ liệu thử**:
  - launch config `tram-hoc-thu-b2c1` trong `.claude/launch.json` trỏ tới `C:/Users/HP/AppData/Local/Temp/claude/f3c98b5fc56b8889/1363a9b6-c7fc-4dd3-8536-b79830a23b04/scratchpad/test-server.js`, file này đặt `TRAM_USER_DIR` vào thư mục `tram-thu` cạnh nó;
  - nếu thư mục tạm đó đã bị dọn, tạo wrapper mới trong scratchpad của phiên bạn (đặt `process.env.TRAM_USER_DIR` vào một thư mục tạm, `TRAM_PHONE_HOST=127.0.0.1`, rồi `require('E:/ai-thucchien/server/server.js')`) và thêm cấu hình mới vào `.claude/launch.json`;
  - settings của dữ liệu thử để `agyPath` giả (`C:/khong-co/agy.exe`) cho đỡ tốn lượt AI. Muốn thử chấm thật một lần thì tạm đổi sang `C:/Users/HP/.gemini/bin/agy.exe`, khởi động lại server thử, xong thì đổi lại.
- Kiểm cả khung 375 px và console không lỗi.

### 8. Commit và cập nhật 8777
- Commit trên nhánh `tram-hoc-mvp`, gồm `data/cards/cards.json`, các file js/css/prompts/tests và tài liệu. Cuối commit message ghi `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Không đụng** `docs/BAN-GIAO-giong-doc.md` (file untracked, không thuộc việc này).
- **Hỏi người dùng trước** khi cập nhật 8777. Lần này phải khởi động lại vì có sửa `server/prompts.js`. Quy trình:
  1. Kiểm `curl http://localhost:8777/api/ai/status` có `state` là `idle`, `running` là `null`, hàng đợi rỗng.
  2. `git -C E:/ai-thucchien-hoc checkout -q --detach <sha>`. Server học chạy từ worktree `E:\ai-thucchien-hoc`, dữ liệu thật ở `E:\ai-thucchien\data\user`.
  3. Tìm PID: PowerShell `Get-NetTCPConnection -LocalPort 8777 -State Listen`. Dừng tiến trình đó (kiểm nó không có tiến trình con đang chấm).
  4. Bật lại: `$env:TRAM_USER_DIR='E:\ai-thucchien\data\user'; Start-Process node.exe -ArgumentList 'E:\ai-thucchien-hoc\server\server.js','--port','8777' -WindowStyle Minimized`. Server mở cả 8777 (localhost) và 8787 (điện thoại).
  5. Mở `http://localhost:8777/#/phong-van-cv` kiểm tra. Chỉ xem, không bấm Chấm trên dữ liệu thật.
- **Không bao giờ** ghi đè `data/user/state.json` hay `data/user/vocab.json`.
- Thêm một mục vào `docs/BAN-GIAO-tram-hoc.md` mô tả đợt này, và cập nhật memory (`motorola-interview-prep`, hoặc tạo memory mới cho Endava).

## Gợi ý hỏi người dùng (sau khi xong)
- Có muốn thêm chủ đề nhỏ theo tin tuyển Endava không: Linux & Bash cơ bản, lập trình socket/TCP, telecom/5G cơ bản. Tin tuyển có nhắc các mục này, nhưng người dùng mới chỉ yêu cầu C++.
- Có muốn đưa 13 thẻ OOP (C++) tiếng Việt và thẻ DSA sẵn có vào nhóm C++ trong tab không, hay giữ riêng ở Phòng phỏng vấn.

## Chỗ đã biết, chưa sửa
- Prompt hỏi đáp của Phòng phỏng vấn với track `cv` vẫn giới thiệu vai "mobile developer internship". Màn Luyện dùng prompt riêng nên không bị.
- Thanh cuộn ngang ở khung khoảng 1000 px là do `.topbar-right`, có từ trước.
