# Thiết kế: 3 bài "Dự án trong CV" trong Lý thuyết phỏng vấn (8/12/2026)

## Ý định
Người học nhận ra mục Lý thuyết phỏng vấn (#/phong-van-cv/ly-thuyet) thiếu 3 bài về 3 thứ trong CV: **Travel Booking** (project 1), **CopyPro – AI Copywriting** (project 2) và **kỳ thực tập AIPOWER** (Demand Planning cho Thiên Long). Họ cần hiểu rõ từng dự án: mục đích, **sơ đồ kiến trúc toàn bộ dự án** (dùng công nghệ gì, frontend/backend có gì, framework, database, dịch vụ ngoài, chạy ở đâu), các luồng chính, câu hay bị hỏi với loại hệ thống đó và câu trả lời mẫu nói dễ hiểu.

## Mục tiêu
- Thêm "Phần 6 · Dự án trong CV" với 3 bài: `du-an-travel`, `du-an-copypro`, `du-an-aipower`.
- Mỗi bài theo thứ tự: (1) dự án giải quyết vấn đề gì, ai dùng, câu giới thiệu 30 giây; (2) **sơ đồ kiến trúc tổng thể**; (3) bảng công nghệ – dùng để làm gì – vì sao chọn; (4) mổ xẻ từng khối (lớp backend, bảng dữ liệu chính); (5) mỗi luồng chính một sơ đồ dọc; (6) câu hay bị hỏi + trả lời mẫu EN (B1–B2) và VI; (7) trắc nghiệm + nút Luyện các thẻ dự án sẵn có (`cv-p1-*`, `cv-cp-*`, `cv-aipower-*`).
- Sơ đồ vẽ bằng khung HTML (không phải ký tự), xếp dọc gọn trên điện thoại 375px, mỗi khung có một câu "làm gì", bấm Hỏi AI được. Bài AIPOWER tô riêng các khối người học tự làm (`mine`).
- Viết lại 6 thẻ `cv-aipower-*` theo báo cáo thực tập (giữ id); soát 12 thẻ `cv-cp-*` theo code CopyPro mới nhất trên GitHub và sửa chỗ lệch (giữ id).

## Không làm
- Không thêm thẻ luyện mới, không thêm chủ đề mới vào tab CV.
- Không đổi lộ trình 33 bài C++ hay luật độ phủ thẻ cpp.
- Không chép thông tin nội bộ của Thiên Long/AIPOWER (chỉ tiêu KPI kick-off, mã tài liệu, tên/email đồng nghiệp) vì repo có remote GitHub.

## Ràng buộc
- Nguồn sự thật: Travel Booking = code ở `E:\baitap\backendnodejs\project1` (đã khớp GitHub); CopyPro = `origin/main` mới nhất (bản trên máy chậm 41 commit, đọc qua `git archive` ra thư mục tạm, không đụng thư mục của người học); AIPOWER = báo cáo thực tập Google Docs (không có code). Không chắc thì bỏ, không đoán.
- Kể đúng phạm vi việc của người học ở AIPOWER: Scenario Forecast page và Dashboard do mentor làm; người học làm Consensus Forecast + Adjustment và nối kết quả Scenario vào hai trang đó; backend Go/PostgreSQL có làm (log phân bổ, MOI, kiểm thử Baseline).
- Web chạy offline, không thêm thư viện; logic thuần ở `js/core.js` có test; prompt ở `server/prompts.js` có `validate`/`tier`.

## Cách làm (đã chọn)
Đã cân nhắc: (A) dùng loại phần `diagram` sẵn có (khung chữ monospace) – không sửa giao diện nhưng sơ đồ rộng phải kéo ngang trên điện thoại; (B) thêm loại sơ đồ khung HTML xếp dọc. Người học chọn **B**, và nói rõ sơ đồ phải là kiến trúc toàn bộ dự án (công nghệ, backend có gì, framework…).

### Định dạng mới (server/ly-thuyet.js)
- `arch { title?, layers: [{ name, role?, tech?: [chuỗi], boxes?: [{ name, md?, tech?: [chuỗi], mine?: bool }], down? }], md? }` – mỗi layer là một dải ngang (Người dùng, Frontend, Backend, Lưu trữ & dịch vụ ngoài…); `boxes` là các khối con xếp lưới (tự xuống dòng trên điện thoại); `down` là nhãn mũi tên xuống layer kế (vd. "HTTP · REST JSON"). Cần ≥ 2 layer.
- `flow { title?, nodes: [{ h, md, who? }], md? }` – các bước nối bằng mũi tên; `who` là chip cho biết khối nào xử lý (Frontend, Express, MongoDB, VNPay…). Cần ≥ 2 node.
- `example` nhận thêm `lang` (mặc định cpp); `lang` khác cpp thì bắt buộc `run: false`.
- Part `du-an`: id bài phải bắt đầu bằng `du-an-`, thẻ phải track `cv`, phải có ≥ 1 `arch` (không bắt buộc ví dụ code). Part khác giữ luật cũ (thẻ track `cpp`, cần ví dụ code).

### Logic (js/core.js)
- `LT_PROJECT_PREFIX = 'du-an-'`, `ltLessonTrack(lessonId)` → `'cv'` cho bài dự án, còn lại `'cpp'`.
- `cvDrillTrack('bai:du-an-…' / 'on-bai:…' / 'on-ca-bai:…')` trả `'cv'` để màn Luyện chấm theo bộ CV.

### Giao diện (js/app.js, css/app.css)
- Vẽ `arch` và `flow`; `secPlainText` có nội dung cho hai loại này (để Hỏi AI hiểu ngữ cảnh); `example` tô màu theo `lang`.
- Link "Học bài" từ tab CV hiện cả cho thẻ track `cv` có bài.
- Chữ ở trang tổng không còn ghi cứng "C++" ở chỗ đếm câu phỏng vấn.
- `theory_ask` nhận `kind: 'project'`: AI đóng vai kỹ sư full-stack, chỉ nói theo nội dung bài, không bịa chi tiết dự án.

## Để người làm tự quyết
Màu sắc/khoảng cách của khung sơ đồ (theo biến CSS sẵn có), số câu FAQ mỗi bài (khoảng 6–10), số câu trắc nghiệm (5–6), chia luồng chính nào thành `flow`.
