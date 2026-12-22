# Sơ đồ bấm được (Travel): kế hoạch làm

Thiết kế: `docs/superpowers/specs/2026-12-08-so-do-bam-duoc-design.md`. Người học đã duyệt bản nháp và bảo làm Travel trước.

## Ràng buộc chung
- Không thêm thư viện. Web chạy offline. Chữ hiển thị đều escape.
- Logic thuần đặt trong `js/core.js` và có test trong `tests/ly-thuyet.test.js`.
- Thẻ mới thuộc track `cv`, tiền tố `cv-p1-`, có ≥ 3 `key_points` tiếng Anh, nguồn https, `verified: "2026-12-08"`. Mỗi câu một ý.
- Giữ id các thẻ và bài cũ.

## Việc 1: Định dạng (`server/ly-thuyet.js`)
- `validateSodo`:
  - Kiểm `node.id`: tất cả ô có id hoặc không ô nào có, id không trùng, đúng mẫu `^[a-z0-9][a-z0-9-]{0,30}$`.
  - Có id thì cần đủ `chip` (≤ 40 ký tự), `what`, `here`, `link` và `cards` ≥ 1.
  - Kiểm `edge.id`: tùy chọn, không trùng.
- `validateSection` của `flow`: kiểm `at` có `nodes`/`edges` là mảng id; kiểm `card` là chuỗi.
- `validateLesson`: kiểm chéo
  - `cards` của ô và `card` của luồng phải nằm trong `l.cards`;
  - `at.nodes` và `at.edges` phải có trong sơ đồ của bài;
  - bài có `at` thì sơ đồ phải có id ô.
- Test: ô thiếu id lẫn có id, id trùng, thiếu `what`, `cards` rỗng, thẻ ngoài bài, `at` trỏ id lạ.

## Việc 2: Lõi (`js/core.js`)
- `ltSodoSvg`:
  - Ô có id thì thêm `data-sd-node`, `tabindex="0"`, `role="button"`, class `sd-click`, và `aria-label` lấy theo tiêu đề.
  - Mũi tên có id thì thêm `data-sd-edge`.
- `ltSodoNode(sec, id)` trả về ô theo id.
- `ltSodoFlows(lesson)` trả `[{ secIdx, title, card, steps: [{ h, md, who, nodes, edges }] }]`, chỉ lấy luồng có `at`.
- `ltSodoAnswerOpts(state, k)` trả `{ noPromote }`: câu đã luyện mà chưa đến hạn thì không lên hộp.
- `ltSodoPlainText` thêm `chip` và `here` của ô để Hỏi AI hiểu sâu hơn.
- Test cho từng hàm.

## Việc 3: Giao diện (`js/app.js`, `css/app.css`)
- Thẻ sơ đồ có:
  - dòng hướng dẫn "Bấm vào ô để xem nó làm gì và câu hỏi của nó";
  - hàng nút "Chạy luồng";
  - danh sách `<details>` "Từng phần trong sơ đồ", mỗi phần có nút "Mở câu hỏi".
- Khung `#ltSdPanel`:
  - Chi tiết ô: 4 phần, danh sách câu (trạng thái, Trả lời → ô nhập, Chấm, kết quả `cvGradeBodyHtml`, "Câu tiếp của phần này"). Chấm bằng `runAI('grade_cv_answer')` rồi ghi bằng `cvDrillRecord`.
  - Chế độ luồng: bước i/n, Trước/Tiếp, làm sáng ô và mũi tên, làm mờ ô khác. Bước cuối mở câu "kể lại cả luồng".
- Luồng trong bài có nút "Chạy trên sơ đồ".
- Esc đóng khung. Đổi trang thì dọn khung.
- CSS:
  - Khung bên phải rộng 420px. Trên điện thoại (≤ 760px) là khung trượt từ dưới lên, cao 80vh.
  - `.sd-click` có con trỏ tay và viền đổi màu khi rê chuột.
  - `.sd-hl` (sáng) và `.sd-dim` (mờ) theo `--accent`.

## Việc 4: Nội dung Travel (`data/ly-thuyet/src/p6-du-an.js`, `data/cards/cards.json`)
- Đặt id, `chip`, `what`, `here`, `link`, `cards` cho 15 ô. Đặt id cho các mũi tên luồng dùng.
- Các luồng có `at`:
  - giữ 4 luồng cũ;
  - thêm VNPay, ZaloPay, upload ảnh, quên mật khẩu OTP.
- Thẻ mới đối chiếu repo Project-Backend. Sửa chỗ ghi "Tailwind + DaisyUI" thành CSS tự viết, gồm nhãn sơ đồ, bảng công nghệ và thẻ `cv-p1-mvc-routing`.
- Chạy `node scripts/build-ly-thuyet.js`.

## Việc 5: Kiểm tra và commit
- Chạy `node --check` các file js đã sửa, mọi `tests/*.js` (đọc từng dòng `✗`) và `node scripts/check-content.js`.
- Thử trên server tạm 8792 với bản sao `data/user`:
  - bấm ô, trả lời một câu thật để AI chấm;
  - chạy luồng VNPay;
  - kiểm giao diện tối, màn 375px và console.
- Ghi vào `docs/BAN-GIAO-tram-hoc.md`. Commit trên `tram-hoc-mvp`.
