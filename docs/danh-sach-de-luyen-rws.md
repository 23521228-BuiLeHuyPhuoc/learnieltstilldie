# Đề luyện Reading, Writing, Speaking: đã có gì, đang tải gì, còn thiếu gì (18/12/2026, tối)

Đích: IELTS Academic 7.5. Mốc sẵn sàng 30/09/2027, tức còn khoảng 41 tuần.

> **Tình trạng 21/12/2026.** Phần dưới là ảnh chụp tối 18/12, giữ để biết vì sao chọn như vậy. Những chỗ đã khác:
> - **Mục 1:** thư viện tự nhận đề từ Đợt 7 (commit `6bd4d27`), không cần đặt tay từng quyển nữa. Trên dữ liệu thật ngày 21/12, `state.ielts.library` có 121 mục.
> - **Mục 2:** Codex đã tải xong. Ngày 19/12 web nhận Cambridge 10–14, Official Guide, IELTS Trainer 2, Collins, Complete IELTS, Mindset 3, Pronunciation in Use Advanced (Đợt 7, commit `6bd4d27`, `625798a`, `8e658e2`). Theo bàn giao ngày 19/12, kho luyện có 96 Passage Reading và 132 Part Listening.
> - **Mục 4:** đã chốt 19/12. Giữ cả Cambridge 15–21 cho thi thử; Cambridge 10–14 và sách luyện dùng để luyện. Liều lượng chia đều kho luyện theo tuần tới 30/09/2027 (`C.ieltsLRDose`, commit `7f2cf1f`).
> - **Mục 5:** Codex đã làm, kết quả ở `data/user/ielts-phoi-hop/BAO-CAO.md`:
>   - Write & Improve có 10 bài IELTS Academic miễn phí; gói không giới hạn £4,50/tháng.
>   - Chưa tìm được bài Speaking Part 1 band 7–8 có giám khảo chấm chính thức.
>   - Số đề IELTS Ready miễn phí chưa xác minh độc lập.

## 1. Đã có trên máy (`data/user/ielts/`)

| Bộ | Reading | Writing | Speaking | Ghi chú |
|---|---|---|---|---|
| Cambridge 15–21 Academic (7 quyển × 4 đề) | 28 đề = 84 bài đọc | 56 đề (28 Task 1, 28 Task 2) | 28 bộ Part 1–3 | Bản cộng đồng chia sẻ (GitHub, vocabularyforielts.com), tải 21:36 ngày 18/12. Có bài mẫu Writing ở 6 quyển, quyển 20 không có. Theo luật hiện tại, 15+ chỉ để thi thử. |
| ielts.org, bài mẫu theo dạng câu | 10 file đáp án, phần đề chỉ làm trên web | 1 PDF bài viết mẫu có band | 1 PDF đề mẫu Part 1–3 | Nguồn chính thức |
| **Mới lưu tối nay:** ielts.org, 12 bài nói mẫu band 5–9 | | | Bản chép lời và nhận xét giám khảo từng bài; video xem trên YouTube theo link | `Tai lieu ielts.org/speaking/bai-noi-mau-band-5-9-nhan-xet-giam-khao.txt`. Có band 7, 7.5, 8. |
| Cambridge C1 Advanced mẫu | 2 bộ (dạng đề C1 Advanced, không phải IELTS) | có | có | Nguồn chính thức |
| The Conversation | 63 bài thật, không có câu hỏi | | | Để đọc rộng |
| Kho AI của web | 2 bài đọc | 0 đề | 0 bộ | AI soạn khi bấm, không giới hạn số lượng |

Web chưa nhận các bộ Cambridge: `state.ielts.library` vẫn trống. Phải vào Thư viện, đặt số Test và bấm "Tự đoán file nghe" cho từng quyển.

## 2. Đang tải

Trong phiên Codex mở lúc 19:46, bạn đã bảo Codex "tải từ các nguồn trên hội nhóm, share free". Tới 21:59, Codex đang:
- xử lý PDF **Cambridge 10–14** (cắt trang từng đề);
- tải thêm IELTS Trainer 2, Complete IELTS, Mindset, Swan, Hewings, mẫu C1 Advanced.

Chưa có file nào trong `data/user/ielts/`. Phiên này không đụng vào việc đó, cũng không tải trùng.

## 3. Cộng đồng khuyên gì (đã đọc Facebook và Voz, đã lọc seeding)

Đã đọc:
- **Facebook:** bài và bình luận trong các nhóm Học IELTS, The Forum IELTS Community, Chia sẻ kinh nghiệm và tài liệu tự học IELTS 8.0+, IELTS Fighter, IELTS NGOC BACH, Tự học IELTS 8.0. Bài đọc kỹ nhất là [bài xin lời khuyên tự học lên 8.0](https://www.facebook.com/groups/hocielts247/permalink/2678686839231890/) (88 bình luận, người hỏi ghi rõ "xin đừng seeding").
- **Voz:** [lộ trình 7.5–8.0 (2025)](https://voz.vn/t/lo-trinh-tu-700-800-toeic-len-7-5-8-0-tu-hoc-ielts-bang-chat-gpt.1081937/) và các thread tự học IELTS khác.

**Đã bỏ** quảng cáo trung tâm, bài "comment để nhận link", và các bài có dấu hiệu seeding: "CTV REAL IELTS" (cộng tác viên), hai tài khoản khen "The IELTS Dictionary" y hệt nhau, bài "nhả vía cảm ơn study4", bài "DOL miễn phí, join group".

**Nhiều người tự nói ra, ở nhiều nơi khác nhau:**

| Nguồn | Ai nhắc | Đạt chuẩn nguồn của web? |
|---|---|---|
| Bộ Cambridge IELTS | Gần như mọi bài, cả Voz lẫn Facebook | Có (Cambridge) |
| The Official Cambridge Guide to IELTS (8 đề) | Voz, bình luận Facebook | Có |
| IELTS Trainer 1–2 | Voz | Có |
| Mindset for IELTS hoặc Complete IELTS | Voz, bình luận Facebook | Có |
| Q Skills (Oxford) hoặc Unlock (Cambridge) để xây nền học thuật trước | Bình luận Facebook | Có |
| Writing: tài liệu của Pauline Cullen (cựu giám khảo, tác giả sách Cambridge) | Bình luận Facebook | Có |
| Writing: bài mẫu của Simon (cựu giám khảo) | Voz | Chỉ để đọc ngoài web, không chép vào web |
| Writing: chấm thử bằng Cambridge Write & Improve | Voz | Có (Cambridge); cần kiểm phần IELTS có miễn phí không |
| Speaking: tự ghi âm rồi nghe lại, đừng dựa vào điểm AI | Bình luận Facebook | Web đã có |
| Đọc báo khoa học (NatGeo, BBC) | Bình luận Facebook, Voz | The Conversation đã có |

**Phổ biến nhưng không đạt chuẩn nguồn, không đưa vào web:**
- Recent Actual Tests, "101 đề Reading thật", forecast hoặc "vol" Speaking: đề do người thi nhớ lại, không ai kiểm được đúng sai.
- ieltsonlinetests, ieltstrainingonline, Study4: cùng loại đề nhớ lại. Theo một người trên Voz, Study4 đã bị gỡ tài liệu vì vi phạm bản quyền.

## 4. Còn thiếu gì, cần lấy gì

### Reading
- **Để luyện theo dạng câu**, nếu học 3 bài đọc mỗi tuần thì 41 tuần cần khoảng 120 bài.
  - Cambridge 10–14 có 60 bài (Codex đang xử lý).
  - Thêm Official Guide 8 đề (24 bài) và IELTS Trainer 2 có 6 đề (18 bài). Cả hai đều có trong danh sách mua.
  - Phần còn lại AI soạn (đã có sẵn trong web).
- **Đề xuất, cần bạn quyết:** 28 đề Cambridge 15–21 nhiều hơn số đề thi thử thật sự cần (khoảng 15 đề nếu từ giữa 2027 thi thử 2 tuần một lần). Có thể cho Cambridge 15–17 vào luyện theo dạng, giữ 18–21 (16 đề) cho thi thử.

### Writing
- **Đề:** Cambridge 10–21 có 96 đề. Viết 2 bài mỗi tuần thì đủ.
- **Còn thiếu bài mẫu band 7–8 có nhận xét giám khảo.** Hiện có:
  - bài mẫu Cambridge 15–19 và 21;
  - PDF ielts.org.
- **Cần thêm:**
  - Official Guide, IELTS Trainer 2 (mua);
  - Cambridge Write & Improve để chấm thử (Codex kiểm xem có miễn phí không).

### Speaking
- **Đề:** Cambridge có 28 bộ, thêm 20 bộ nếu 10–14 xong, cộng với đề AI soạn. Đủ.
- **Còn thiếu bài mẫu band 7–8 thật.** Tối nay đã lưu 12 bài của ielts.org, nhưng chỉ có Part 2 và Part 3.
- **Bài Part 1 có nhận xét giám khảo:** cần tìm thêm, việc này giao Codex.

## 5. Lệnh cho Codex (chỉ nguồn chính thức miễn phí)

> Tui không viết lệnh bảo Codex đi tìm bản "free" của sách có bản quyền (bản chia sẻ trên GitHub, Drive, libgen, hội nhóm). Lệnh dưới đây chỉ nhờ Codex tìm và tải những gì chính chủ cho tải miễn phí.

```
Đọc AGENTS.md trước. Không sửa code, không commit.

Việc: tìm và tải TÀI LIỆU LUYỆN IELTS ACADEMIC MIỄN PHÍ DO CHÍNH CHỦ PHÁT HÀNH cho Reading, Writing, Speaking.

Chỉ lấy file nằm trên tên miền chính chủ VÀ được chính chủ cho tải miễn phí:
ielts.org, takeielts.britishcouncil.org, britishcouncil.org/.vn, learnenglish.britishcouncil.org,
ielts.idp.com, cambridge.org, cambridgeenglish.org, writeandimprove.com.
KHÔNG lấy bản chia sẻ lại trên GitHub, Google Drive, libgen, Scribd, blog, hội nhóm,
kể cả khi đó là sách thật.

Cần tìm:
1. IDP: các bài luyện Academic Reading, Writing, Speaking có PDF tải được
   (đề, đáp án, transcript, bài mẫu có band). Ghi rõ trang nào chỉ làm online.
2. British Council IELTS Ready: bản miễn phí cho bao nhiêu đề Academic, có cần tài khoản không,
   có cần đăng ký thi không.
3. Cambridge Write & Improve: phần IELTS Writing có miễn phí không, giới hạn ra sao.
4. Cambridge University Press: các đề mẫu hoặc chương mẫu miễn phí của Official Cambridge Guide,
   IELTS Trainer 2, Mindset, Complete IELTS (file "sample", "sample unit" trên cambridge.org).
5. Bài nói mẫu Speaking Part 1 có band và nhận xét giám khảo, do ielts.org, British Council
   hoặc IDP đăng. (Đã có 12 bài Part 2–3 của ielts.org, đừng tải lại.)

Đặt file vào data/user/ielts/Tai lieu chinh chu/<nguon>/, kèm Nguon.txt ghi link gốc và ngày tải.
Trả về bảng: tên, link, loại (PDF hay online), số đề hoặc số bài, kỹ năng, đã tải chưa.
Không chắc là chính chủ thì đừng tải, ghi vào mục "chưa kiểm được".
```

## 6. Mua (đã có giá trong `docs/codex-nguon-mua-tai-lieu.md`)

| Thứ tự | Sách | Vì sao | Giá |
|---|---|---|---|
| 1 | IELTS Trainer 2 Academic | 6 đề, có hướng dẫn, bài mẫu Writing; cộng đồng nhắc | 190.000đ |
| 2 | The Official Cambridge Guide to IELTS | 8 đề, cộng đồng nhắc nhiều nhất sau Cambridge | xem file Codex |
| 3 | Mindset for IELTS 3 hoặc Complete IELTS 6.5–7.5 | Học chiến thuật trước khi luyện đề | xem file Codex |
| 4 | IELTS Vocabulary / Grammar for Bands 6.5+ (Pauline Cullen) | Cựu giám khảo, cộng đồng nhắc | xem file Codex |
