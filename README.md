# Trạm học

Ứng dụng web chạy trên máy cá nhân để luyện TOEIC Speaking & Writing, học từ vựng có game theo phương pháp lặp lại ngắt quãng, luyện phỏng vấn kỹ thuật với AI và bấm giờ tập trung làm khóa luận.

## Yêu cầu

- Node.js (phiên bản 18 trở lên)
- Antigravity CLI (`agy`) cài tại `%USERPROFILE%\.gemini\bin\agy.exe` (có thể đổi đường dẫn trong mục Cài đặt)
- Nên dùng Chrome hoặc Edge để dùng micro nhận giọng nói ở mục TOEIC Speaking và Phòng phỏng vấn

## Cách chạy

- Cách 1: Nhấp đúp tệp `start.bat` (server tự chạy và mở trình duyệt).
- Cách 2: Chạy lệnh trong thư mục dự án rồi mở `http://localhost:8777`:

```
node server/server.js
```

## Các mục chính

- **Hôm nay**: Nhiệm vụ hằng ngày, cấp độ/XP, chuỗi ngày học kèm khiên bảo vệ, tiến độ Boss TOEIC S&W và Boss Khóa luận (bấm giờ phiên tập trung 50 phút).
- **Từ vựng**: Quản lý sổ từ theo 5 hộp Leitner, thêm từ mới nhờ AI điền phiên âm/từ loại/nghĩa/ví dụ, và 4 game ôn từ:
  1. Lật thẻ
  2. Đấu nhanh 60 giây (AI soạn câu điền từ kiểu TOEIC Part 5)
  3. Ghép cặp
  4. Nghe rồi gõ
- **TOEIC S&W**: Luyện Speaking Q11, Speaking Q5–7, Writing Q6–7 (trả lời email) và Writing Q8 (bài luận). AI soạn đề mới mỗi lượt và chấm bài theo tiêu chí ETS kèm danh sách lỗi cần sửa và câu mẫu.
- **Phòng phỏng vấn**: AI đóng vai người phỏng vấn dựa trên bộ thẻ kiến thức trong `data/cards/cards.json`, hỏi vặn theo câu trả lời của bạn (hỗ trợ gõ phím hoặc giọng nói), cuối buổi tổng kết điểm từng câu và gợi ý câu trả lời mẫu.
- **Lịch sử**: Xem lại toàn bộ bài làm TOEIC, các buổi phỏng vấn đã thực hiện và nhóm lỗi thường lặp lại.
- **Cài đặt**: Chỉnh ngày thi TOEIC, hạn và mục tiêu giờ khóa luận, chọn model nhanh/mạnh, đường dẫn `agy.exe`, thử gọi AI và tải bản sao lưu JSON.

## Dữ liệu và lưu trữ

- Dữ liệu cá nhân (tiến độ, sổ từ, cài đặt, kho câu hỏi AI soạn sẵn, báo cáo câu sai) được lưu tại `data/user/` trên máy của bạn và không đưa lên git.
- Phiên bản web ôn ĐGNL cũ được giữ lại ở `archive/dgnl/` (có thể mở trực tiếp từ thanh điều hướng bên trái).

## Kiểm thử

Chạy bộ test logic thuần:

```
node tests/core.test.js
```
