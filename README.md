LEARN IELTS TILL DIEEEEEEEEEEEEEEEE

# Trạm học

Trạm học chạy trên máy cá nhân, giúp bạn luyện bốn kỹ năng IELTS Academic, ôn từ vựng theo lịch lặp lại ngắt quãng, luyện phỏng vấn kỹ thuật và bấm giờ làm khóa luận. Mục tiêu IELTS là overall 7.5 vào cuối tháng 12/2027.

## Yêu cầu

- Node.js (phiên bản 18 trở lên)
- Antigravity CLI (`agy`) cài tại `%USERPROFILE%\.gemini\bin\agy.exe` (có thể đổi đường dẫn trong mục Cài đặt)
- Nên dùng Chrome hoặc Edge để dùng micro nhận giọng nói ở mục IELTS Speaking và Phòng phỏng vấn

## Cách chạy

- Cách 1: Nhấp đúp tệp `start.bat` (server tự chạy và mở trình duyệt).
- Cách 2: Chạy lệnh trong thư mục dự án rồi mở `http://localhost:8777`:

```
node server/server.js
```

## Các mục chính

- **Hôm nay**: Nhiệm vụ hằng ngày, cấp độ/XP, chuỗi ngày học kèm khiên bảo vệ, tiến độ Boss IELTS và Boss Khóa luận (bấm giờ phiên tập trung 50 phút).
- **Từ vựng**: Tách rõ **Đang ôn** (lặp lại ngắt quãng 5 hộp Leitner với 6 game: Lật thẻ, Đấu nhanh 60 giây, Ghép cặp, Nghe rồi gõ, Boss từ khó, Đặt câu) và **Từ mới**:
  - Kho album phân nhóm Đề tài B1–C2, **IELTS 20 chủ đề** (240 từ band 6.5–8.5 kèm word family, collocations, ví dụ IELTS và 40 idiom Speaking), Phỏng vấn IT, Cụm từ & collocation (gồm OPAL), Idiom, TSL, Công sở, IELTS học thuật, Cốt lõi, Mở rộng; hỗ trợ **Nhập file từ mới (JSON/CSV)** và **Lướt nhanh album** (đánh dấu nhanh *Đã biết* vào hộp 4 / *Học từ này*).
  - Luồng **Học từ mới** 4 bước (Gặp từ + nút *Đã biết rồi* → Đoán nghĩa trước trong câu → Lật thẻ kèm mẹo nhớ, gốc từ, họ từ, collocation, 2 ví dụ, đồng/trái nghĩa → Kiểm tra ngay 2 câu) và phần ôn trộn lẫn cuối lượt; xong từ vào hộp 1 hẹn ôn ngày mai.
- **Ngữ pháp** có bài luyện sáu câu, giải thích theo chủ điểm và trò chơi Sửa lỗi 60 giây.
- **IELTS Listening & Reading** (từ 16/12/2026): Làm đề trong sách Cambridge theo giờ (cả đề 40 câu: Listening 30 phút, Reading 60 phút; hoặc luyện nhanh riêng 1 Part 8 phút / 1 Passage 20 phút), gõ đáp án tự lưu, dán đáp án trong sách để chấm, quy đổi band theo mốc trung bình của ielts.org (hoặc nhập band theo bảng trong sách), thống kê tỉ lệ sai theo dạng câu và nguyên nhân sai, câu sai vào mục Ôn tập theo hộp.
  - **Thư viện đề Cambridge** (`#/ielts/thu-vien`): đặt file PDF và audio Cambridge bạn tự có vào `data/user/ielts/<Tên sách>/` (hoặc chọn thư mục sẵn có trên máy trong Cài đặt) để đọc PDF và nghe audio có tua ngay cạnh phiếu đáp án.
  - **Chiến thuật Listening & Reading** (`#/ielts/chien-thuat`): 19 bài hướng dẫn cách làm toàn bộ 6 dạng Listening và 11 dạng Reading (kèm 2 bài tổng quan, bẫy hay gặp và ví dụ minh họa tự viết), nối trực tiếp từ bảng dạng câu hay sai.
  - **Từ vựng 20 chủ đề IELTS** (`#/ielts/tu-vung`): 240 từ học thuật band 6.5–8.5 kèm họ từ (word family), collocations, ví dụ IELTS và 40 idiom dùng cho Speaking (kèm cảnh báo không dùng trong Writing). Đáp án và sách Cambridge chỉ lưu trên máy ở `data/user/`, không đưa lên git.
- **IELTS Writing** có bài học cho bảy dạng Task 1 và năm dạng Task 2. Chọn đề tự nhập hoặc đề AI soạn. Web vẽ biểu đồ, bấm giờ 20 hoặc 40 phút, đếm từ và lưu nháp. Với bản đồ và quy trình, bạn xem hình trong sách.
- **IELTS Speaking** có ba bài học cho Part 1, 2 và 3. Bạn nghe câu hỏi, ghi âm, soát bản chép lời và nộp bài. Part 2 có một phút chuẩn bị và hai phút nói.
- **Chấm bài và ôn lại** dùng Gemini để ước tính band theo bốn tiêu chí, chỉ lỗi và gợi ý cách diễn đạt. Bạn có thể mở lại đề để viết hoặc nói lần nữa. Trang tổng quan hiển thị overall khi có band cả bốn kỹ năng.
- **Paraphrase** có bảy kỹ thuật, gồm viết mở bài Task 2 và diễn đạt lại câu hỏi Speaking.
- **Phòng phỏng vấn**: AI đóng vai người phỏng vấn dựa trên bộ thẻ kiến thức trong `data/cards/cards.json` hoặc mã nguồn dự án của bạn, có 3 mức độ Dễ/Vừa/Khó, thẻ nhận xét ngay sau từng câu và khung Bàn luận thêm.
- **Lịch sử** cho phép xem lại bài IELTS, ngữ pháp, phỏng vấn và DSA.
- **Cài đặt**: Chỉnh ngày thi IELTS, hạn và mục tiêu giờ khóa luận, số từ mới mỗi ngày (mặc định 10), chọn model nhanh/mạnh, đường dẫn `agy.exe`, thử gọi AI và tải bản sao lưu JSON.

## Nguồn từ vựng và giấy phép

**Album theo đề tài, mức B1–C2**: mỗi từ lấy **mức cao hơn** giữa CEFR-J và Oxford; từ hai nguồn đó không có thì lấy mức Octanove (Octanove ghi mức theo nghĩa hiếm nên không nâng từ đã có). Thẻ từ ghi mức theo từng nguồn. (1) **CEFR-J Wordlist 1.5** (A1–B2), xem trích dẫn bên dưới. (2) **The Oxford 3000 and Oxford 5000** (B2–C1, Oxford University Press, <https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000>): bản quyền OUP nên chỉ lưu trong máy (`data/user/import/wordlists/oxford/`), không đưa lên git. (3) **Octanove Vocabulary Profile C1/C2 1.0** (Octanove Labs, giấy phép CC BY-SA 4.0, <https://github.com/openlanguageprofiles/olp-en-cefrj>). Có Oxford thì file album dựng ra nằm ở `data/user/wordlists/topic-albums.json` (không đưa lên git); không có thì dùng bản B1–B2 theo CEFR-J trong git (`data/wordlists/topic-albums.json`). Đã cân nhắc và không dùng: EFLLex (mức theo lần xuất hiện đầu trong sách đọc, nhiễu), Kelly list (chỉ theo tần suất), English Vocabulary Profile (không có bản tải). Về CEFR-J: Trích dẫn: *The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from <http://www.cefr-j.org/download.html>* (bản đăng lại: <https://github.com/openlanguageprofiles/olp-en-cefrj>). Dữ liệu được dùng miễn phí cho nghiên cứu và thương mại khi ghi nguồn; bản quyền thuộc Tono Laboratory (TUFS). Đề tài của mỗi từ một phần theo nhãn CoreInventory/Threshold có trong CEFR-J, phần lớn do Trạm học tự phân (`data/wordlists/topic-assign.json`). Dựng lại bằng `node scripts/build-topic-albums.js` (tự tìm 3 nguồn trong `data/user/import/wordlists/`, thêm `--check` để chỉ xem số liệu).

Kho từ (TSL, Kinh doanh & công sở, Học thuật, Nền tảng, Tần suất) sử dụng danh sách từ mở từ dự án **New General Service List (Browne, Culligan, Phillips)** — <https://www.newgeneralservicelist.com>, phát hành theo giấy phép **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**:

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

Trong PowerShell, chạy toàn bộ test và kiểm tra nội dung bằng hai lệnh sau.

```powershell
Get-ChildItem tests/*.test.js | ForEach-Object { node $_.FullName }
node scripts/check-content.js
```
