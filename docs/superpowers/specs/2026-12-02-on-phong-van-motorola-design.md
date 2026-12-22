# Ôn phỏng vấn Motorola Solutions trong Trạm học: thiết kế kỹ thuật

Ngày: 2026-12-02 · Trạng thái: người dùng đã duyệt kế hoạch và thứ tự A → C → E → B → D (`docs/ke-hoach-motorola-2-tuan.md`).

## Ý định
Người dùng nộp vào vị trí Software Engineer Intern ở Motorola Solutions và có khoảng 2 tuần, giả định từ 2/12 tới 15/12. Họ cần ôn ngay trong Trạm học:
- DSA;
- mọi dòng trong CV (`C:\Users\HP\Downloads\BuiLeHuyPhuoc_CV_UIT.pdf`);
- **vẽ và giải thích luồng dự án bằng tiếng Anh**.

Dự án trên máy:
- `E:\baitap\backendnodejs\project1`: Travel Booking. Remote `https://github.com/23521228-BuiLeHuyPhuoc/Project-Backend`.
- `E:\THUCTAP\NT114.Q21-Web-Copy-Writing`: CopyPro AI Copywriting. Remote `https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing`.
- AIPOWER (Demand Planning): không có code, chỉ có lời kể trong CV.

## Ràng buộc
Theo `AGENTS.md`:
- không thêm thư viện npm, web chạy offline, trừ phần gọi AI;
- AI chỉ chạy qua agy với model Gemini;
- logic thuần đặt trong `js/core.js` và có test;
- prompt viết trong `server/prompts.js`, có `validate` và `tier`;
- không ghi `data/user/` khi làm, server thử dùng `TRAM_USER_DIR` riêng;
- làm trên nhánh `tram-hoc-mvp`.

**Nội dung về dự án phải khớp code thật** trong hai thư mục trên. Không được bịa tính năng mà code không có. Chỗ nào CV ghi mà code không thấy, ví dụ recommendation ALS và TensorFlow.js của project1, thì hỏi người dùng trước khi soạn.

## A. Track "CV & dự án (English)" và track "Mạng máy tính" trong Phòng phỏng vấn
- `data/cards/cards.json`: thêm `tracks.cv = "CV & dự án (English)"` và `tracks.net = "Mạng máy tính"`. Giữ đúng schema thẻ hiện có: `id`, `track`, `concept`, `summary`, `key_points`, `pitfalls`, `applies_to`, `sources` (link https), `verified`.
- **Track `cv`, khoảng 45 thẻ:**
  - Giới thiệu bản thân, Why Motorola Solutions, điểm mạnh và điểm yếu, câu hỏi hỏi lại người phỏng vấn.
  - AIPOWER: 3 câu chuyện STAR theo 3 dòng CV, cộng React/TS dùng ở đó.
  - project1: kiến trúc MVC và route, đăng nhập JWT bằng cookie, phân quyền theo vai trò, validation, giỏ hàng tới đơn hàng, VNPay, ZaloPay, upload Cloudinary, admin, recommendation (chỉ soạn nếu có code hoặc người dùng xác nhận).
  - CopyPro: kiến trúc, luồng Generate, quota và usage log, chọn model, Plagiarism, Fine-tuning.
  - Hành vi theo STAR.

  Với thẻ về dự án, `summary`, `key_points`, `pitfalls` mô tả **đúng code**, có tên file. `key_points` viết bằng tiếng Anh để làm câu mẫu. `sources` gồm link repo của dự án cộng tài liệu chính thức của công nghệ.
- **Track `net`, khoảng 15 thẻ:** OSI và TCP/IP, TCP và UDP, bắt tay 3 bước, DNS, HTTP và HTTPS/TLS, REST và mã trạng thái, cookie/session và JWT, CORS, WebSocket, IP/subnet/NAT, load balancer và CDN. Nguồn là RFC, MDN, Cloudflare Learning.
- Giao diện Phòng phỏng vấn đọc `CARDS.tracks` động, nên 2 track tự hiện. Người dùng chọn ngôn ngữ English sẵn có.
- Kiểm: `node scripts/check-content.js`.

## C. Trang "Luồng dự án" (`#/luong-du-an`)
- **Dữ liệu** `data/project-flows.json`:
  ```json
  { "projects": [ { "id", "name", "repo", "pitch_en",
      "flows": [ { "id", "title", "title_en", "goal_vi",
          "steps": [ { "id", "vi", "en", "code": "đường dẫn file:hàm (không bắt buộc)" } ],
          "retell_en": "bản kể mẫu 60–120 giây" } ] } ] }
  ```
  Gồm 3 dự án: project1, CopyPro, AIPOWER. AIPOWER chỉ ghi luồng ở mức CV.
- **Mỗi luồng có 3 phần:**
  1. Sơ đồ các bước dạng khung nối mũi tên, viết bằng HTML/CSS, chạy offline.
  2. Bài "Sắp xếp các bước": trộn thứ tự, người học bấm theo thứ tự đúng.
  3. "Kể lại bằng tiếng Anh": ghi âm. Server cho Gemini qua agy nghe bản ghi, giống phần Speaking TOEIC; lỗi thì dùng Whisper như pipeline sẵn có. Prompt mới là `grade_flow_retell`, có `validate` và `tier: 'strong'`. Kết quả gồm bước bị sót hay sai thứ tự, câu tiếng Anh cần sửa, bản kể mẫu ngắn.
- Có hộp Leitner theo luồng (`S.flows`) và phần Ôn tập dùng `reviewSectionHtml`. Bài sắp xếp đúng hết thì lên hộp, sai thì về hộp 1.
- Sidebar thêm mục "Luồng dự án" trong nhóm "Đi làm Android / React Native". Nên đổi tên nhóm thành "Đi làm / Phỏng vấn".

## E. Bước "Motorola" trong kế hoạch ngày
- **Dữ liệu** `data/motorola-plan.json`: `{ start: "2026-12-02", days: [14 × { dsa: [id bài], project, cv, speak }] }`, lấy từ bảng trong `docs/ke-hoach-motorola-2-tuan.md`.
- `DAILY_TRACKS` thêm `{ key: 'motorola', label: 'Ôn phỏng vấn Motorola (14 ngày)', slot: 'Đi làm · 2/12–15/12' }`.
- Trong 14 ngày, kế hoạch ngày có một bước gồm việc của ngày đó, kèm link tới bài DSA, `#/luong-du-an` và Phòng phỏng vấn track `cv` hay `net`.
- Bước tính là xong khi hai điều kiện xảy ra trong ngày:
  - đã nộp Accepted đủ các bài DSA của ngày;
  - có ít nhất một lượt Phỏng vấn track `cv` hay `net`, hoặc một lượt Luồng dự án.

  Logic này đặt trong `core.js` và có test.
- Tắt được trong Cài đặt như các track khác.

## B. Phỏng vấn theo code: chọn được nhiều dự án
- Settings mới là `projectDirs: [{ name, dir }]`, mặc định có project1, CopyPro và `xom-lay` cũ.
- Khi bắt đầu buổi phỏng vấn chế độ "Dự án của bạn", người học chọn dự án ngay tại đó.
- Server nhận id dự án. Đường đọc file vẫn qua `Proj.safeRead`, không cho đi ra ngoài thư mục dự án.
- Chế độ điện thoại vẫn chặn đổi cài đặt.

## D. Thêm khoảng 20 bài DSA
- Lấp các dạng còn thiếu: chuỗi (chuỗi đối xứng dài nhất, so khớp), prefix sum (mảng con tổng bằng k), ma trận (xoay, xoắn ốc), đệ quy và backtracking (tập con, hoán vị, tổ hợp tổng), bit (đếm bit, số xuất hiện một lần), sắp xếp và tìm kiếm (sắp màu, khoảng gộp đã có), hash (ký tự đầu tiên không lặp).
- Đúng schema trong `data/dsa/problems.json`, có `tests` và `solution_js`, nên có thêm `solution_cpp`. Kiểm bằng `node scripts/check-dsa.js`, lời giải phải qua hết test.

## Chia việc
- **Neon (agy):**
  - Nội dung A và D chạy song song, chỉ ghi file dữ liệu.
  - Code C, E, B làm lần lượt trong một luồng, vì cùng sửa `app.js`.
- **Claude:**
  - soát mọi thẻ dự án so với code;
  - soát luồng dự án so với code;
  - chạy check và test;
  - thử trên server thử 8782;
  - commit;
  - hỏi người dùng trước khi cập nhật 8777.

## Bổ sung 2026-12-02: tab "Phỏng vấn theo CV"
Người dùng muốn gom mọi phần ôn theo CV vào một tab trên sidebar. Tab là `#/phong-van-cv`, đặt sau "Phỏng vấn", huy hiệu là số mục cần ôn của track `cv` cộng `net` cộng luồng dự án. Trang gồm:
1. việc hôm nay theo kế hoạch 14 ngày;
2. hai nút phỏng vấn track `cv` và `net`, ngôn ngữ English đặt sẵn;
3. danh sách Luồng dự án;
4. phỏng vấn theo code với dự án tự chọn;
5. DSA của hôm nay và 20 bài mới.

Mục sidebar riêng "Luồng dự án" bỏ đi, route vẫn giữ. Hai track `cv` và `net` vẫn có trong Phòng phỏng vấn chung. Neon làm trong đợt U3, sau B.
