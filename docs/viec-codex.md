# Hàng việc cho Codex (`scripts/lam-tiep.ps1 -Agent codex`)

Codex chỉ lo **tài liệu**: tải bản miễn phí do chính nhà phát hành đăng (ielts.org, Cambridge English, British Council, IDP, trang tài nguyên của nhà xuất bản) và kiểm file đã tải. Không sửa code, `state.json`, `vocab.json` hay cài đặt.

## Đặt file ở đâu

- Mọi file đặt trong `data/user/ielts/Tai lieu chinh chu/<Nguồn>/<Listening|Reading|Writing|Speaking>/`.
- Mỗi thư mục có `Nguon.txt` ghi URL gốc và ngày tải.

## Đặt tên file để web tự nhận

- Tên file giữ **tên dạng câu**, ví dụ `Matching headings`, `Form completion`, `Plan map diagram labelling`, `Short answer`, `Summary completion`.
- Thêm **loại file**: `answer key`, `transcript`, `answer sheet`. Với Speaking thì ghi `Part 1`, `Part 2`, `Part 3`.

## Báo cáo

Ghi kết quả vào `data/user/ielts-phoi-hop/BAO-CAO.md`.

## Cách đánh dấu việc

- Làm xong: đánh `- [x]` kèm một dòng "Kết quả".
- Không làm được: đánh `- [!]` kèm lý do.

## Việc

- [x] **Bổ sung đề cho phần Listening theo dạng câu của ielts.org.**
  - Kết quả ngày 18/12. Đã ghép 8 PDF đề tĩnh từ Inspera và 8 MP3 với đáp án và transcript. Xem Nguon-de-Codex.txt trong thư mục bài nghe.
  - `data/user/ielts/Tai lieu ielts.org/listening-dang-cau/` có 8 cặp answer key + transcript nhưng thiếu đề (question paper) và audio.
  - Tải hai thứ đó từ đúng trang ielts.org chứa các file này, đặt cùng thư mục, cùng tiền tố tên (ví dụ `note-completion-question.pdf`, `note-completion-audio.mp3`).
- [x] **Bổ sung đề cho phần Reading theo dạng câu của ielts.org.**
  - Kết quả ngày 18/12. Đã ghép 10 PDF đề tĩnh từ Inspera với 10 đáp án. Nguồn nằm trong Nguon-de-Codex.txt cùng thư mục.
  - `Tai lieu ielts.org/reading-dang-cau/` có 10 answer key nhưng thiếu đề.
  - Tải đề từ đúng trang ielts.org và đặt tên như trên.
- [x] **Kiểm trang đáp án của Cambridge 10–21.**
  - Kết quả ngày 18/12. Đúng vị trí 96 trang. Cam 12 Test 1–4 trên web tương ứng Test 5–8 trong sách. Riêng Cam 20 Test 3 Reading, trang PDF 6 ghi hai số 28 và thiếu số 27, cần đối chiếu bản chuẩn trước khi chấm.
  - Mỗi quyển: mở `Dap an - Listening va Reading.pdf` và đối chiếu dòng "Test N • Đáp án Listening trang X, Reading trang Y" trong `Nguon va huong dan.txt`. Ghi lại chỗ lệch.
  - Cambridge 12: ghi rõ Test 1–4 của file ứng với Test 5–8 bản in.
  - Không sửa file sách.
- [x] **Kiểm file nghe của Cambridge 20 và 21.**
  - Kết quả ngày 18/12, 23:55. FFmpeg giải mã trọn 8 MP3, không báo lỗi. Whisper chạy trên máy lấy mẫu 22 giây trong từng Part rồi so với transcript: khớp 32/32 Part, đúng Test, đủ 4 Part mỗi file. Chi tiết trong `data/user/ielts-phoi-hop/KIEM-AUDIO.md`. Đây là kiểm theo mẫu, không bảo đảm không có đoạn cắt giữa các mẫu.
  - Không thấy bộ audio tách Part công khai của Cambridge. Audio chính thức chỉ có qua Cambridge One khi có mã của Digital Pack (ghi trong `BAO-CAO.md`).
  - Hai quyển chỉ có `Test N Full.mp3`. Xác nhận mỗi file đủ 4 Part và đúng Test.
  - Nếu trang tài nguyên chính thức của Cambridge có audio tách từng Part cho người mua sách, ghi URL vào báo cáo. Không tải bản không chính thức.
- [x] **Ghi những thứ còn thiếu mà không có bản miễn phí chính thức.**
  - Kết quả ngày 18/12. Bảng 8 mục kèm ISBN, nơi bán và giá tham khảo ở `data/user/ielts-phoi-hop/BAO-CAO.md`. Đã phân biệt tài liệu chưa xác minh với tài nguyên chính thức.
  - Ví dụ: `Bai mau Writing.pdf` của Cambridge 20, audio của The Official Cambridge Guide, IELTS Trainer 2 và Pronunciation in Use Advanced.
  - Ghi tên sách, ISBN, nơi mua chính hãng và giá. Không tải bản lậu.
