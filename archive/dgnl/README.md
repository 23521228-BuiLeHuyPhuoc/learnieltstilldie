# Ôn thi ĐGNL · AI Thực Chiến (Vingroup × VinUni)

Website tĩnh để ôn bài Đánh giá năng lực đầu vào của Chương trình Đào tạo Nhân tài AI Thực chiến.
Cấu trúc theo đề các khóa trước: 90 phút, 100 điểm, 4 module (A Toán, B Lập trình & dữ liệu,
C AI & sản phẩm AI, D Logic, đạo đức & hành vi), trắc nghiệm + tự luận ngắn + code viết tay.

> Câu hỏi do tự soạn để luyện tập, **không phải đề thi thật**.

## Mở website

Cách 1 — mở thẳng file: nhấp đúp `index.html` (chạy offline, không cần cài gì).

Cách 2 — chạy server nội bộ (để dùng trên điện thoại cùng mạng Wi-Fi thì bỏ `--bind`):

```bash
python -m http.server 8765 --bind 127.0.0.1
```

rồi mở http://localhost:8765

Tiến độ (câu đã làm, câu sai, bài viết, lịch sử thi thử) lưu trong trình duyệt bằng localStorage.

## Có gì bên trong

| Mục | Nội dung |
|---|---|
| Tổng quan đề thi | Những gì tìm được về đề các khóa trước, lịch thi, chiến lược 90 phút, lộ trình 2 tuần, nguồn |
| Kiến thức | Lý thuyết cô đọng 4 module: công thức, ví dụ, bẫy hay gặp |
| Trắc nghiệm | 258 câu (226 chọn đáp án + 32 điền đáp số), lọc theo module/chủ đề, có lời giải |
| Tự luận & code | 28 bài (12 code viết tay, 16 tình huống), đáp án mẫu + rubric tự chấm |
| Thi thử 90 phút | 40 câu khách quan × 2đ + 2 bài viết × 10đ = 100đ, đếm giờ, lưu lịch sử |
| Ôn câu sai | Gom các câu làm sai gần nhất để luyện lại |

## Cấu trúc thư mục

```
index.html          giao diện chính
css/style.css       giao diện phong cách shadcn/ui, có chế độ sáng/tối
js/core.js          logic thuần: chấm điểm, xáo trộn, dựng đề, markdown
js/icons.js         bộ icon Lucide (nhúng sẵn, chạy offline)
vendor/fonts/       font Inter + JetBrains Mono (bản latin + tiếng Việt)
js/app.js           các màn hình, router, lưu tiến độ
data/overview.js    tổng quan đề thi + mốc thi
data/notes.js       kiến thức 4 module
data/mcq-*.js       ngân hàng trắc nghiệm theo module
data/essays.js      bài tự luận & code
tests/              node tests/core.test.js · node tests/validate.js
```

## Thêm câu hỏi

Trong `data/mcq-a.js` (tương tự b, c, d):

```js
M('A70', 'Chủ đề', 2, 'Nội dung câu hỏi', ['Phương án 1', 'Phương án 2', 'Phương án 3', 'Phương án 4'], 1, 'Giải thích');
N('A71', 'Chủ đề', 2, 'Câu điền số', 0.25, 0.001, 'Giải thích', '0,25');
```

`answer` là chỉ số phương án đúng (bắt đầu từ 0); phương án được xáo trộn khi hiển thị.
Sau khi sửa, chạy `node tests/validate.js` để kiểm tra, rồi tăng số `?v=` trong `index.html` để trình duyệt tải bản mới.

## Ghi công

- Phong cách giao diện lấy cảm hứng từ [shadcn/ui](https://github.com/shadcn-ui/ui) (MIT).
- Icon: [Lucide](https://github.com/lucide-icons/lucide) (ISC).
- Font: [Inter](https://github.com/rsms/inter) và [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) (SIL Open Font License), lấy qua Fontsource.
