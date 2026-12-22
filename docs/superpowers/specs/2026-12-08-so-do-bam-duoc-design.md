# Sơ đồ dự án bấm được: vai trò từng ô, câu hỏi theo ô, luồng chạy trên sơ đồ (8/12/2026)

## Vì sao
Người học thấy bài dự án "sơ sài": sơ đồ chỉ có vài chữ trong ô, không nói từng framework, thư viện làm gì.
Khi phỏng vấn, họ phải nhớ được các khối trong sơ đồ và kể được luồng (ví dụ "luồng VNPay ra sao").
Yêu cầu: bấm vào phần nào của sơ đồ thì ra giải thích và câu hỏi của phần đó để tự trả lời.
Bản nháp bấm thử trên sơ đồ Travel đã được duyệt ("Duyệt, làm Travel").

## Mục tiêu
- Bấm một ô trong sơ đồ thì mở khung với 4 phần:
  - Nó là gì: framework hoặc thư viện nói chung.
  - Trong dự án làm gì: kèm file thật.
  - Nối với ai.
  - Câu hỏi của phần này.
- Trả lời ngay trong khung. AI chấm như thẻ CV và câu vào hộp ôn. Có nút luyện lần lượt các câu của phần.
- Luồng chạy từng bước trên sơ đồ: ô và mũi tên của bước sáng lên, bước cuối mời "tự kể lại cả luồng" để AI chấm.
- Phần "Từng phần trong sơ đồ" liệt kê đủ các ô để đọc từ trên xuống. Trên điện thoại đây cũng là chỗ bấm dễ hơn.
- Làm Travel trước. CopyPro và AIPOWER làm ở đợt sau, cùng định dạng.

## Không làm
- Không thêm chủ đề ngoài CV và code thật.
- Không đổi màn Luyện thẻ CV hay logic hộp.
- Không thêm thư viện. Sơ đồ vẫn là SVG vẽ offline.

## Cách làm (đã chọn)
Mở rộng loại phần `sodo` và `flow` có sẵn, không tạo loại phần mới:
- Ô (`nodes[]`) thêm `id`, `chip` (nhãn ngắn, ví dụ "Express middleware"), `what`, `here`, `link` (markdown) và `cards[]` (id thẻ CV).
  - Một sơ đồ hoặc có `id` ở mọi ô, hoặc không có ô nào. Nhờ vậy CopyPro và AIPOWER chưa làm vẫn hợp lệ.
  - Khi có `id`, ô nào cũng phải có đủ các trường trên và ít nhất 1 thẻ. Thẻ phải nằm trong `cards` của bài.
- Mũi tên (`edges[]`) thêm `id` (tùy chọn) để luồng trỏ tới.
- Bước của luồng (`flow.nodes[]`) thêm `at: { nodes: [id ô], edges: [id mũi tên] }`. Luồng có thể có `card`: câu "kể lại cả luồng", phải nằm trong `cards` của bài.
- Câu hỏi theo ô là thẻ CV (track `cv`, tiền tố `cv-p1-`), chấm bằng `grade_cv_answer` như màn Luyện.
  - Ghi vào hộp bằng `cvDrillRecord`.
  - Câu đã luyện mà chưa đến hạn thì trả lời tốt cũng không lên hộp (`noPromote`), giống Ôn chủ đề.
- Khung chi tiết:
  - Máy tính: khung cố định bên phải.
  - Điện thoại (≤ 760px): khung trượt từ dưới lên.
  - Esc hoặc nút X để đóng.

Các cách đã cân nhắc:
1. Chỉ thêm một bài viết dài dưới sơ đồ, không bấm được. Rẻ nhưng không đúng ý "bấm vào phần nào ra câu hỏi phần đó".
2. Bấm ô thì nhảy sang màn Luyện thẻ CV. Dùng lại hết code nhưng rời khỏi sơ đồ, khó nhớ vị trí ô.
3. (Chọn) Khung chi tiết ngay trên trang bài, trả lời và chấm tại chỗ, luồng sáng trên sơ đồ.

## Nội dung Travel
- Mỗi ô trong 15 ô có giải thích theo code thật (repo Project-Backend, nhánh main) và 1–4 câu hỏi.
- Giữ 18 thẻ cũ, gắn vào đúng ô. Thêm thẻ mới cho các ô còn thiếu: Pug, middleware, Mongoose, Multer, Nodemailer, OTP, voucher, giữ chỗ…
  - Mỗi câu một ý, có ≥ 3 ý chính tiếng Anh và nguồn https.
- Các luồng có `at`:
  - Request MVC
  - Đăng nhập và phân quyền admin
  - Giỏ → đơn
  - Thanh toán VNPay
  - Thanh toán ZaloPay
  - Upload ảnh Cloudinary
  - Quên mật khẩu bằng OTP
  - Hệ gợi ý
- Sửa lỗi nội dung phát hiện khi đối chiếu: giao diện Travel dùng CSS tự viết. Tailwind và DaisyUI chỉ nằm trong `devDependencies`, không có file nào dùng.

## Để người làm tự quyết
- Bố cục khung, câu chữ nút, cách làm sáng ô và mũi tên (màu `--accent`).
- Thứ tự câu trong ô.
