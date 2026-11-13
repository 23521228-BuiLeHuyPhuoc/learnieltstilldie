# Thiết kế: Website ôn tập ĐGNL "AI Thực Chiến" (Vingroup × VinUni)

Ngày: 2026-11-13 · Trạng thái: đã được duyệt

## Mục đích
Người dùng chuẩn bị thi Đánh giá năng lực (ĐGNL) đầu vào chương trình AI Thực Chiến (AI20K)
— Khóa VI thi 28–29/11/2026. Cần một chỗ ôn tập theo đúng cấu trúc đề các khóa trước:
90 phút, 100 điểm, 4 module (A Toán & định lượng, B Lập trình & dữ liệu, C AI & sản phẩm AI,
D Logic, đạo đức & hành vi), trắc nghiệm + tình huống/tự luận ngắn + code viết tay.

## Mục tiêu
- Tổng hợp những gì đã tìm được về đề (format, dạng bài, chiến lược thời gian, nguồn).
- Kiến thức cô đọng theo 4 module: công thức, ví dụ, bẫy.
- Luyện trắc nghiệm theo module/chủ đề, có giải thích ngay.
- Tự luận & code: viết trả lời, xem đáp án mẫu, tự chấm theo rubric.
- Thi thử 90 phút có đếm giờ, chấm /100, ôn câu sai.
- Lưu tiến độ trong trình duyệt.

## Không làm
- Không backend, không đăng nhập, không chép đề của các repo cộng đồng.
- Không tuyên bố là đề thật.

## Cách tiếp cận
- Đã cân nhắc: (1) web tĩnh HTML/CSS/JS thuần — chọn; (2) React/Vite — nặng, cần npm, không thêm giá trị;
  (3) chỉ publish artifact — người dùng muốn website trong thư mục dự án.
- Web tĩnh mở trực tiếp bằng file:// được: dữ liệu nạp qua `<script>` (không dùng fetch).

## Thiết kế
- `index.html`, `css/style.css`, `js/app.js` (router theo hash, render, chấm điểm, localStorage),
  `js/md.js` (markdown rút gọn: tiêu đề, danh sách, bảng, code, in đậm).
- Dữ liệu: `data/overview.js`, `data/notes.js`, `data/mcq-a.js`… `data/mcq-d.js`, `data/essays.js`.
- Câu khách quan: `{id, module, topic, level, type:'mcq'|'numeric', q, options, answer, tol, explain}`.
  Phương án được xáo trộn khi hiển thị (tránh lệch vị trí đáp án).
- Câu viết: `{id, module, topic, type:'essay'|'code', points, q, rubric:[{c,p}], model}`.
- Thi thử (quyết định của Claude): 40 câu khách quan × 2đ (10 câu/module) + 2 câu viết × 10đ
  (1 code + 1 tình huống) = 100đ, 90 phút; phần viết tự chấm theo rubric.
- Công thức viết bằng Unicode để chạy offline.

## Để người xây quyết
- Số lượng câu chính xác (mục tiêu 200+ trắc nghiệm, ~25 câu viết), giao diện cụ thể.
