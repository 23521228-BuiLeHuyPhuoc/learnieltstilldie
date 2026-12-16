# Trạm học

> **Nhánh kỷ niệm TOEIC S&W.** Đây là Trạm học đúng như lúc thi TOEIC Speaking & Writing ngày 16/12/2026 (tag `toeic-sw-2026-12-16`).
> Nhánh này không sửa nữa; web IELTS làm tiếp trên nhánh `tram-hoc-mvp`.
> Chạy lại: bấm đúp `start.bat` hoặc chạy `node server/server.js --open`, rồi mở http://localhost:8777.
> Dữ liệu học (tiến độ, từ vựng, bài làm) nằm trong `data/user/`, không có trên git. Muốn xem lại bài cũ mà không đụng dữ liệu thật: chép `data/user/` ra thư mục khác, đặt biến `TRAM_USER_DIR` trỏ vào bản chép rồi chạy `node server/server.js --port 8780`.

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
- **Từ vựng**: Tách rõ **Đang ôn** (lặp lại ngắt quãng 5 hộp Leitner với 6 game: Lật thẻ, Đấu nhanh 60 giây, Ghép cặp, Nghe rồi gõ, Boss từ khó, Đặt câu) và **Từ mới (TOEIC/IELTS)**:
  - Kho album phân nhóm TOEIC, Công sở, IELTS học thuật, Cốt lõi, Mở rộng; hỗ trợ **Nhập file từ mới (JSON/CSV)** và **Lướt nhanh album** (đánh dấu nhanh *Đã biết* vào hộp 4 / *Học từ này*).
  - Luồng **Học từ mới** 4 bước (Gặp từ + nút *Đã biết rồi* → Đoán nghĩa trước trong câu → Lật thẻ kèm mẹo nhớ, gốc từ, họ từ, collocation, 2 ví dụ, đồng/trái nghĩa → Kiểm tra ngay 2 câu) và phần ôn trộn lẫn cuối lượt; xong từ vào hộp 1 hẹn ôn ngày mai.
- **Ngữ pháp**: Hệ thống chủ điểm theo 15 nhóm có hộp Leitner riêng, AI giải thích dễ hiểu (lưu cache), bài luyện 5 câu trộn 4 dạng và game Sửa lỗi 60 giây.
- **TOEIC S&W**: Luyện Speaking Q1–2, Q5–7, Q8–10, Q11, Writing Q6–7 (trả lời email) và Writing Q8 (bài luận). AI soạn đề mới mỗi lượt và chấm bài theo tiêu chí ETS kèm danh sách lỗi cần sửa và câu mẫu.
- **Phòng phỏng vấn**: AI đóng vai người phỏng vấn dựa trên bộ thẻ kiến thức trong `data/cards/cards.json` hoặc mã nguồn dự án của bạn, có 3 mức độ Dễ/Vừa/Khó, thẻ nhận xét ngay sau từng câu và khung Bàn luận thêm.
- **Lịch sử**: Xem lại toàn bộ bài làm TOEIC, các buổi phỏng vấn đã thực hiện và nhóm lỗi thường lặp lại.
- **Cài đặt**: Chỉnh ngày thi TOEIC, hạn và mục tiêu giờ khóa luận, số từ mới mỗi ngày (mặc định 10), chọn model nhanh/mạnh, đường dẫn `agy.exe`, thử gọi AI và tải bản sao lưu JSON.

## Nguồn từ vựng và giấy phép

**Album theo đề tài, mức B1–C2**: mỗi từ lấy **mức cao hơn** giữa CEFR-J và Oxford; từ hai nguồn đó không có thì lấy mức Octanove (Octanove ghi mức theo nghĩa hiếm nên không nâng từ đã có). Thẻ từ ghi mức theo từng nguồn. (1) **CEFR-J Wordlist 1.5** (A1–B2), xem trích dẫn bên dưới. (2) **The Oxford 3000 and Oxford 5000** (B2–C1, Oxford University Press, <https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000>): bản quyền OUP nên chỉ lưu trong máy (`data/user/import/wordlists/oxford/`), không đưa lên git. (3) **Octanove Vocabulary Profile C1/C2 1.0** (Octanove Labs, giấy phép CC BY-SA 4.0, <https://github.com/openlanguageprofiles/olp-en-cefrj>). Có Oxford thì file album dựng ra nằm ở `data/user/wordlists/topic-albums.json` (không đưa lên git); không có thì dùng bản B1–B2 theo CEFR-J trong git (`data/wordlists/topic-albums.json`). Đã cân nhắc và không dùng: EFLLex (mức theo lần xuất hiện đầu trong sách đọc, nhiễu), Kelly list (chỉ theo tần suất), English Vocabulary Profile (không có bản tải). Về CEFR-J: Trích dẫn: *The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from <http://www.cefr-j.org/download.html>* (bản đăng lại: <https://github.com/openlanguageprofiles/olp-en-cefrj>). Dữ liệu được dùng miễn phí cho nghiên cứu và thương mại khi ghi nguồn; bản quyền thuộc Tono Laboratory (TUFS). Đề tài của mỗi từ một phần theo nhãn CoreInventory/Threshold có trong CEFR-J, phần lớn do Trạm học tự phân (`data/wordlists/topic-assign.json`). Dựng lại bằng `node scripts/build-topic-albums.js` (tự tìm 3 nguồn trong `data/user/import/wordlists/`, thêm `--check` để chỉ xem số liệu).

Kho từ mới cũ (TOEIC, Kinh doanh & công sở, Học thuật, Nền tảng, Tần suất) sử dụng danh sách từ mở từ dự án **New General Service List (Browne, Culligan, Phillips)** — <https://www.newgeneralservicelist.com>, phát hành theo giấy phép **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**:

- TOEIC Service List (TSL) 1.2
- Business Service List (BSL) 1.20
- New Academic Word List (NAWL) 1.2
- New General Service List (NGSL) 1.2
- Danh sách tần suất NGSL 31K (`NGSLwithSFI-31K.xlsx`, lọc hạng tần suất tới 15.000)

Trạm học chỉ sử dụng danh sách từ (phân chia thành các album theo nhóm, không trùng từ giữa các album). Toàn bộ nghĩa tiếng Việt, định nghĩa, ví dụ, collocation và mẹo nhớ do AI soạn riêng cho người học. Khi chưa có tệp `data/user/import/new-words.json`, ứng dụng dùng tệp mẫu `data/samples/new-words-sample.json`.

## Dữ liệu và lưu trữ

- Dữ liệu cá nhân (tiến độ, sổ từ, cài đặt, kho câu hỏi AI soạn sẵn, báo cáo câu sai) được lưu tại `data/user/` trên máy của bạn và không đưa lên git.
- Phiên bản web ôn ĐGNL cũ được giữ lại ở `archive/dgnl/` (có thể mở trực tiếp từ thanh điều hướng bên trái).

## Kiểm thử

Chạy các bộ test logic thuần:

```
node tests/core.test.js
node tests/wordlists.test.js
node tests/prompts.test.js
node tests/grammar.test.js
node tests/grammar-cache.test.js
node tests/project.test.js
node tests/recordings.test.js
```
