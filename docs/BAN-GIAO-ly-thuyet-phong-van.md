# Bàn giao: Lý thuyết phỏng vấn C++ (#/ly-thuyet), đang làm dở (5/12/2026)

Claude hết lượt dùng nên giao phần còn lại cho Antigravity. Đọc `AGENTS.md` trước. Làm trên nhánh `tram-hoc-mvp`, **chưa commit gì**.

## Người dùng yêu cầu
1. Mỗi câu hỏi phỏng vấn C++ (track `cpp`) phải có **bài lý thuyết** giống tab Thuật toán C++ (#/thuat-toan): lý thuyết, ví dụ code chạy được, hỏi AI ngay trong bài, câu kiểm tra ở cuối. Có cả phần **giải quyết vấn đề / tình huống debug** (Endava hỏi nhiều).
2. Sửa cách **chấm câu trả lời C++**: đang cứng nhắc, khó đọc. Chấm theo ý (đúng ý là được, không bắt đúng chữ), giải thích tự nhiên, thêm `fixed_answer` = chính câu của người học đã sửa đúng (cùng ngôn ngữ họ dùng); giao diện: chip "ý đã đúng", một danh sách "Cần sửa / bổ sung", câu mẫu và sửa tiếng Anh thu gọn, nút "Học lại lý thuyết" dẫn về bài.
3. Bổ sung kiến thức còn thiếu (danh sách dài của người dùng: bộ nhớ, con trỏ, cast, build, OOP, modern C++, STL, DSA, Linux, Git, đa luồng, mạng, Docker, tự giới thiệu, dự án…).

## Đã xong (chưa commit)
- `js/core.js`: thêm khối `lt*` (sau `cvDrillNote`): `normalizeLyThuyet`, `ltMarkOpened`, `ltMarkRead`, `ltRecordQuiz` (SRS qua `srsRecord`), `ltLessonStatus`, `ltStats`, `ltReviewList`, `ltDrillPick`, `ltNextLesson`, `ltLessonOfCard`, `ltChatAppend/Clear`, hằng `LT_DRILL_NEW='bai:'`, `LT_DRILL_ON='on-bai:'`; `cvDrillTrack` nhận topic `bai:<id>`/`on-bai:<id>` là track cpp. Đã export. **Chưa có test.**
- `server/ly-thuyet.js`: kiểm định dạng bài (10 loại phần: text, tip, warn, compare, example, diagram, table, say, cmd, steps — xem chú thích đầu file), `validateAll` (kể cả độ phủ: mọi thẻ track cpp phải có bài dạy), `buildIndex`.
- `scripts/build-ly-thuyet.js`: đọc `data/ly-thuyet/src/outline.js` + `p*.js`, đổi `¦` thành dấu backtick, kiểm, **chạy thật mọi ví dụ bằng g++** (qua `server/cpp-algo-runner.js`) và so `output`, ghi `data/ly-thuyet/index.json` + `data/ly-thuyet/bai/<id>.json`. Cờ: `--no-run`, `--force`, `--no-cover` (bỏ kiểm độ phủ khi đang viết dở).
- `data/ly-thuyet/src/outline.js`: 5 phần, 33 bài theo thứ tự.
- `data/ly-thuyet/src/p1-core.js`: **xong 8 bài Phần 1** (bo-nho, con-tro, cap-phat, const-static, tu-khoa, ep-kieu, bien-dich, ngon-ngu-c). Chưa chạy build để kiểm output g++.
- `data/ly-thuyet/the-moi-chua-chen.js`: **31 thẻ mới đã soạn, chưa chèn** vào `data/cards/cards.json` (16 `cpp-*`, 15 `jd-*` gồm 5 thẻ `jd-ps-*` mới). Chưa kiểm link nguồn.

## Việc còn lại (theo thứ tự)
1. **Chèn 31 thẻ** từ `the-moi-chua-chen.js` vào `cards.json` (ghi lại bằng `JSON.stringify(doc, null, 2) + '\n'`), mỗi thẻ đặt sau thẻ cuối cùng cùng tiền tố (`jd-ps-*` đặt sau nhóm `jd-hr-*`). Kiểm từng link nguồn còn sống (curl), link chết thì thay bằng trang chính thức khác hoặc bỏ. Xong thì xóa file `the-moi-chua-chen.js`.
2. `js/core.js`: thêm chủ đề `{ id: 'jd-ps', prefix: 'jd-ps-', title: 'Giải quyết vấn đề & tình huống debug', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' }` ngay sau `jd-hr` trong `CV_TOPICS_ALL`; đổi tên `jd-net` thành "Mạng cơ bản: TCP/IP, socket, DNS, HTTP" và `cpp-tools` thành "Lệnh build & debug (g++, Make/CMake, GDB, Valgrind)"; `mockPartOfCard`: `jd-ps-` → `'hr'`; thêm các id `jd-ps-*` vào khối `hr` của `MOCK_PARTS`.
3. Sửa số cứng trong `tests/cv-interview.test.js`: 168 → 199 thẻ cpp (dòng ~282, ~331), `cpp-` 119 → 135, `jd-` 49 → 64, danh sách topic jd (dòng 217) thêm `jd-ps` sau `jd-hr`, giới hạn số thẻ `jd-net` (dòng ~481) nới lên ≤ 10.
4. Viết nội dung **p2-oop.js** (oop, da-hinh, virtual-dtor, vong-doi, copy-rule, raii, move, modern, template, ngoai-le), **p3-stl.js** (vector-list, map-hash, adapter-iterator, big-o-sort, mang-chuoi, linked-list, stack-cay-do-thi), **p4-sys.js** (linux, build-debug, git, da-luong, mang, vien-thong), **p5-ps.js** (giai-quyet, trinh-bay) theo đúng khuôn `p1-core.js`: hook, goals, ≥ 3 phần, ví dụ C++17 có `int main` và `output` đúng y kết quả thật (ví dụ nhiều file hoặc shell thì `run: false`, không có output), phần `say` (câu nói mẫu tiếng Anh + Việt), 5–6 câu trắc nghiệm 4 phương án, `cards` = các thẻ bài đó dạy, `sources` https. **Mọi thẻ track cpp phải được ít nhất một bài dạy** (build báo "độ phủ" nếu thiếu). Ví dụ không dùng tên người dùng; dùng chữ không dấu trong output (std::cout trên Windows).
5. Chạy `node scripts/build-ly-thuyet.js` tới khi `✓` (g++ có sẵn trên máy).
6. `tests/ly-thuyet.test.js`: test các hàm `lt*` trong core + test dữ liệu (index khớp file bài, thẻ tồn tại, đủ độ phủ). `scripts/check-content.js`: gọi `validateAll` của `server/ly-thuyet.js` (không chạy g++).
7. `server/prompts.js`: prompt mới `theory_ask` (tier `fast`; vào: tên bài, mục tiêu, đoạn đang hỏi, lịch sử chat, câu hỏi; ra `{ reply, follow_hint }`; có `validate`); sửa `grade_cv_answer` như yêu cầu 2 (giữ `fixed_answer` trong validate); thêm test trong `tests/prompts.test.js`; thêm `theory_ask` vào `KIND_VI` trong `js/app.js`.
8. `js/app.js` + `css/app.css`: mục sidebar "Lý thuyết phỏng vấn" (#/ly-thuyet) trên "Phỏng vấn theo CV"; trang tổng (các phần, tiến độ, bài tiếp theo, mục Ôn tập dùng `reviewSectionHtml`); trang bài `#/ly-thuyet/bai/<id>` (mục lục chip, vẽ đủ 10 loại phần, nút Chạy/Sửa thử ví dụ qua `POST /api/cpp-algo/run` + `renderCppAlgoRunResultHtml` như `viewCppAlgoLesson`, nút "Hỏi AI" từng đoạn + khung chat lưu trong `S.lyThuyet`, quiz xáo phương án + ghi SRS, danh sách câu hỏi phỏng vấn có nút Luyện `bai:<id>` / Ôn `on-bai:<id>`, bài trước/sau); nạp `data/ly-thuyet/index.json` lúc boot, bài nạp khi mở; `normalizeLyThuyet` trong `applyLoadedState`; màn kết quả chấm mới (yêu cầu 2) cho cả luyện và phỏng vấn thử; link từ tab CV và trang Đọc sang bài lý thuyết. Kiểm màn 375px không tràn.
9. Kiểm: `node --check` mọi file js đã sửa, chạy mọi file `tests/` (đọc từng dòng ✗), `node scripts/check-content.js`, thử trên server tạm (`TRAM_USER_DIR` thư mục tạm, cổng 8786, `TRAM_PHONE_HOST=127.0.0.1`), console sạch.
10. Ghi mục mới vào `docs/BAN-GIAO-tram-hoc.md`, commit trên `tram-hoc-mvp`. **Hỏi người dùng trước khi restart cổng 8777** (8777 chạy từ worktree `E:\ai-thucchien-hoc`; sửa `server/` phải restart; kiểm `/api/ai/status` rảnh trước).

## Lưu ý
- Không ghi đè `data/user/`, không đụng `archive/`, không thêm thư viện npm, AI chỉ Gemini.
- Nội dung phải đúng theo nguồn chính thức (cppreference, man7, git-scm, RFC…); không chắc thì bỏ, đừng đoán.
- Câu hỏi giữ mức intern (xem `docs/ban-giao-module-cpp-endava.md`): lệnh thì hỏi lệnh, thuật toán thì giải thích cách làm + độ phức tạp, mạng/viễn thông sơ sơ.
