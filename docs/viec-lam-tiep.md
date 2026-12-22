# Hàng việc cho `scripts/lam-tiep.ps1` (Claude, sửa web)

Mỗi vòng script cho Claude làm **một** mục `- [ ]` đầu tiên.
- Làm xong: đánh `- [x]` và thêm dòng "Kết quả" ngay dưới.
- Không làm được: đánh `- [!]` kèm lý do.

Thêm việc thì viết thêm dòng `- [ ]`. Muốn dừng thì tạo file `data/user/lam-tiep/STOP`.

Mọi mục đều theo `AGENTS.md`:
- nguồn uy tín;
- không chép đề, đáp án hay transcript sách vào repo;
- có test cho logic mới;
- commit trên `tram-hoc-mvp`, không push.

## Việc

- [x] **Kế hoạch hằng ngày dùng hàng luyện Part/Passage.**
  - Bước Listening/Reading của kế hoạch hôm nay và của lộ trình sau thi thử phải trỏ thẳng tới Part/Passage kế tiếp, lấy từ `C.ieltsPracticeQueue` (link `#/ielts/lam/<kỹ năng>?lib=...&sec=...`), không trỏ về trang chọn đề.
  - Bài đầu vào Listening/Reading (`IELTS_DIAG_STEP`) trỏ tới `C.ieltsBaselinePick`.
  - Có test trong `tests/`.
  - Kết quả (19/12, Claude): giữ bước kế hoạch trỏ về `#/ielts/lam/<kỹ năng>`. Lý do: link `?lib=&sec=` mở là bắt đầu tính giờ ngay, nên không nhảy thẳng. Trang đó từ commit `6bd4d27` đặt "Bài đầu vào" (`ieltsBaselinePick`) và "Luyện Part/Passage tiếp theo" (`ieltsPracticeQueue`) lên đầu, bấm một lần là làm. Còn một quyết định của người dùng: liều lượng "1 đề mỗi ngày" so với "3 Passage mỗi tuần" (xem `docs/danh-sach-de-luyen-rws.md`). Đã chốt 19/12: người dùng giao Claude tự quyết, ra hạn mức tuần chia đều kho luyện (`C.ieltsLRDose`, commit `7f2cf1f`).
- [x] **Danh sách 19 bài chiến thuật (`#/ielts/chien-thuat`).**
  - Mỗi bài hiện số bài mẫu chính thức trên máy (dùng `C.ieltsOfficialSamples`).
  - Ghi rõ bài nào đã làm bài mẫu. Thêm một trường lưu trong `state.ielts`, giữ nguyên dữ liệu cũ, có test.
  - Kết quả (19/12, Claude): mỗi bài có nhãn "đề mẫu x/y". Đề mẫu có nút "Đánh dấu đã làm", lưu ở `state.ielts.offDone`. Thêm `ieltsToggleOfficialDone`, `ieltsOfficialProgress` và test trong `tests/ielts-kho-de.test.js`.
- [x] **Đề luyện ngoài bộ Cambridge đánh số.**
  - Cho đăng ký đề của *The Official Cambridge Guide to IELTS* và *IELTS Trainer 2 Academic* (chỉ Reading, vì máy không có audio).
  - Mỗi đề gồm: file PDF, trang bắt đầu từng Passage, trang đáp án.
  - Đề vào hàng luyện Passage sau Cambridge 10–14, không trùng đề đã làm.
  - Có thể đọc file `de.json` đặt trong thư mục sách, hoặc dùng form trong Thư viện.
  - Không chép đề vào repo.
  - Kết quả (19/12, Claude):
    - `de.json` ở gốc thư mục sách. Server đọc ở `server/cambridge.js`; `ieltsManifestTests` chỉ nhận file có thật, không nhận tên giống bộ Cambridge đánh số. Đề có `secPages` (mở đúng trang Passage), `skipSecs` (phần sách thiếu), `transcriptPage`.
    - Đã khai trong `data/user/ielts/Sach hoc IELTS va C1/de.json`:
      - Official Guide Test 1–8, cả Listening (audio DVD track 39–70) lẫn Reading.
      - Trainer 2 Test 3–6, chỉ Reading.
    - Kho luyện: Reading 95 Passage, Listening 112 Part.
    - PDF Official Guide thiếu trang in 255–258 (Test 6 Reading Passage 2), nên phần đó ghi "thiếu".
    - File quá lớn để AI đọc (75 và 119 MB): server cắt 4 trang quanh trang đáp án bằng Python + PyMuPDF (`server/pdf-trang.js`). Thử Official Guide Test 6 Passage 3: AI đọc khớp 14/14 với trang đáp án.
    - Form Thư viện có thêm ô file và trang đáp án.
- [x] **Writing/Speaking của Official Guide và Trainer 2.**
  - `ieltsBookWSList` mới chỉ nhận đề Cambridge có `wsPdf`.
  - Cho `de.json` khai trang Writing/Speaking: Official Guide Test t ở trang W 172/189/206/225/245/261/280/314 và S 173/190/207/226/246/262/281/315; Trainer 2 Test 3–6 ở trang W 122/141/160/178 và S 123/142/161/179. Số trang tính trong file PDF; riêng Trainer 2 trang in trùng trang file.
  - AI đọc đề qua bước cắt trang như đáp án.
  - Đề tự nhận dùng mã riêng (ví dụ `og-t1`, `tr2-t3`) để khỏi trùng mã `cam<sách>-t<test>`.
  - Kết quả (19/12, Claude):
    - Mảng `ws` trong `de.json`, có 12 đề. Thứ tự danh sách: sau Cambridge 10–14, trước các đề giữ cho thi thử.
    - Thử Official Guide Test 1: AI đọc khớp W1, W2, S1–S3 với lớp chữ trang 172–173.
    - Link "Bài mẫu trong sách" mở trang bài mẫu của phần đáp án.
    - Bản lưu cũ được chuẩn hóa lại mỗi lần trả về (Cam 10 Test 1 hết dính tên hình ở cuối đề).
- [x] **Bài mẫu trùng giữa Cambridge English và IDP, lỗi bản đáp án Cam 20.**
  - Kết quả (19/12, Claude):
    - Server đánh dấu file trùng từng byte (`fp`, chỉ băm file trùng kích thước). Bài chiến thuật chỉ đưa một bản; đã làm ở bản nào cũng tính. Nghe chép ẩn audio trùng (C1 Advanced 24 → 12 file).
    - Màn chấm liệt kê câu AI chưa đọc được.
    - Màn chấm hiện "Lưu ý đáp án Test N Reading: ..." từ file ghi chú nguồn. Đã ghi lỗi Cam 20 Test 3 Reading: bản gõ lại thiếu câu 27, câu 28 ghi hai lần.
- [x] **Thi thử với kho đề tự nhận.**
  - Rà luồng `#/ielts/thi-thu`: kiểm tra (`viewFMCheck`), chọn đề Cambridge 15+, làm, chấm (AI đọc đáp án ở màn chấm), kết quả.
  - Chạy trên bản sao dữ liệu thật ở cổng thử, sửa lỗi tìm thấy, thêm test.
  - Kết quả (19/12, Claude), thử ở cổng 8808:
    - Trang kiểm tra trước giờ thi giờ quét thư mục trước khi hiện. Có 28 đề Listening và 28 đề Reading (Cambridge 15–21). File nghe 4 Part dài 30:54. PDF mở được.
    - Phần Writing mở file đề Writing riêng của Test (`wsPdf`), có test trong `tests/thi-that.test.js`.
    - Màn chấm nhận `libId` của đề, nên "Mở trang đáp án" và "AI đọc đáp án" dùng đúng file và trang đáp án.
    - Chưa chạy trọn một buổi 2 giờ 32 phút trên trình duyệt (audio phát thật). Luồng giờ thi và nộp tự động đã có 11 test trong `tests/thi-that.test.js`.
- [x] **Nghe chép với audio bài mẫu chính thức.**
  - Audio đề mẫu của IDP/Cambridge English trong `Tai lieu chinh chu` cũng là đề. Gợi ý làm bài mẫu ở bài chiến thuật trước khi chép, giống cách khóa audio Cambridge (`C.ieltsAudioUse`).
  - Có test.
  - Kết quả (19/12, Claude): audio đề mẫu gắn nhãn "audio đề mẫu: làm ở bài chiến thuật trước", có link sang bài đó. Làm xong mọi đề mẫu của bài thì nhãn đổi thành "đã làm đề mẫu". Gợi ý, không khóa. Thêm `ieltsOfficialAudioSid`, có test.
- [x] **Cập nhật `docs/BAN-GIAO-tram-hoc.md`.**
  - Thêm mục Đợt 7 (commit `6bd4d27` và các commit sau), gồm: kho đề tự nhận, AI đọc đáp án và đề từ bản scan (cache `data/user/ielts-book-*.json`), Tủ sách, bài mẫu chính thức, script `scripts/lam-tiep.ps1`.
  - Kết quả (19/12, Claude): đã thêm mục "Đợt 7" ở cuối file.
- [ ] **Đọc nốt dạng câu của kho luyện.** Cần AI còn lượt.
  - Chạy `node scripts/doc-dang-cau.js` (đọc qua 8777, chỉ ghi cache `data/user/ielts-book-types.json`). Script dừng khi AI hết lượt; chạy lại thì đọc tiếp.
  - 19/12 07:13 còn 21 đề Reading và 28 đề Listening, trong đó có Cam 10 Test 3 Reading, phải đọc lại vì file vừa sửa.
  - 19/12 10:02 (Claude): đã đọc thêm 48 đề, mỗi đề 40/40. Riêng OG Test 6 Reading 27/40 vì Passage 2 nằm ở file bổ sung. Còn OG Listening Test 5–8 và đề Collins Listening.
  - Đề nào AI báo dưới 40/40 thì soát ảnh trang đầu, trang cuối của file, như vụ Cam 10 Test 3 (`docs/BAN-GIAO-tram-hoc.md`, phần dạng câu).

## Sách đã tách thành bài học tới đâu (22/12/2026)

Bảng đầy đủ nằm ở `docs/kiem-ke-pdf.md`. Mọi unit từ vựng, kết hợp từ và phrasal verb nay đã có bài hoặc trang chủ đề, trừ các unit thành ngữ. Bài chỉ dạy từ hay dùng nhất của unit; các từ còn lại học bằng album từ.

**Không làm, vì chỉ cần nhận ra khi nghe, đọc** (quy định về thành ngữ trong `AGENTS.md`): 47 unit, gồm Idioms 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 20, 21, 22, 27, 31, 34, 35, 36, 37, 38, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60; Vocabulary 94; Phrasal Verbs 8. Vẫn học được bằng thẻ từ.

**Còn thiếu:**

- **Tủ sách chưa dẫn từ unit sang bài mới.** Cần thêm bảng dưới đây vào `map` của từng cuốn trong `server/book-units.js`, rồi khởi động lại 8777.
- **Nhãn A1, A2 không hiện trên web.** `lessonLevel` trong `js/core.js` chỉ nhận từ B1, nên 32 bài cấp A1, A2 mở ra không thấy nhãn. Hàm `lessonLevelRank` cạnh đó cũng cho các bài này hạng cuối, nhưng hiện chưa chỗ nào gọi.
- *Common Mistakes at IELTS Advanced* unit 3 (viết hoa): web chấm không phân biệt hoa thường nên chưa làm được bài tập.
- 31 bài chưa có nhãn độ khó. Đã tra English Grammar Profile, English Vocabulary Profile và British Council LearnEnglish mà không thấy mục khớp, nên để trống. `node scripts/check-content.js` in tên từng bài.

Bảng ghép unit với bài mới:

```json
{
  "evu": {"13":["bh-tv-cam-xuc"],"14":["bh-tv-cam-xuc"],"19":["bh-tv-tinh-cach"],"38":["bh-tv-dong-tu-dan-loi"],"59":["bh-tv-ta-noi-chon"],"60":["bh-tv-ky-uc-thoi-gian"],"61":["bh-tv-ta-noi-chon"],"62":["bh-tv-phep-lich-su"],"63":["bh-tv-giong-noi"],"64":["bh-tv-dac-loang-mau"],"65":["bh-tv-ta-noi-chon","bh-tv-dac-loang-mau"],"66":["bh-tv-ta-noi-chon"],"72":["bh-tv-cho-phep-phan-nan"],"73":["bh-tv-cho-phep-phan-nan"],"74":["bh-tv-cho-phep-phan-nan"],"75":["bh-tv-cho-phep-phan-nan"],"76":["bh-tv-cho-phep-phan-nan"],"77":["bh-tv-ky-uc-thoi-gian"],"84":["bh-tv-dong-tu-dan-loi"],"85":["bh-tv-anh-my"],"91":["bh-tv-nhieu-nghia"],"93":["bh-tv-nhieu-nghia"],"98":["bh-tv-anh-my"],"99":["bh-tv-anh-my"],"101":["bh-tv-tu-hanh-chinh"]},
  "coll": {"4":["bh-tv-nhieu-nghia"],"6":["bh-tv-nhieu-nghia"],"9":["bh-tv-dong-tu-dan-loi"],"19":["bh-tv-tinh-cach"],"20":["bh-tv-dong-tu-dan-loi"],"28":["bh-tv-ke-hoach"],"43":["bh-tv-tinh-cach"],"44":["bh-tv-tinh-cach"],"46":["bh-tv-ky-uc-thoi-gian"],"47":["bh-tv-giong-noi"],"52":["bh-tv-ke-hoach"],"59":["bh-tv-cam-xuc"],"60":["bh-tv-cam-xuc"]},
  "pviu": {"1":["bh-tv-danh-tu-phrasal"],"3":["bh-tv-danh-tu-phrasal"],"4":["bh-tv-danh-tu-phrasal"],"5":["bh-tv-danh-tu-phrasal"],"7":["bh-tv-tieu-tu"],"9":["bh-tv-tieu-tu"],"10":["bh-tv-tieu-tu"],"11":["bh-tv-tieu-tu"],"12":["bh-tv-tieu-tu"],"13":["bh-tv-tieu-tu"],"14":["bh-tv-tieu-tu"],"15":["bh-tv-tieu-tu"],"16":["bh-tv-ky-uc-thoi-gian"],"18":["bh-tv-ky-uc-thoi-gian"],"19":["bh-tv-thanh-cong"],"20":["bh-tv-doi-thuong"],"21":["bh-tv-giong-noi"],"24":["bh-tv-nay-ra-y"],"25":["bh-tv-ke-hoach"],"27":["bh-tv-thanh-cong"],"29":["bh-tv-ke-hoach"],"30":["bh-tv-cau-ngan"],"37":["bh-tv-doi-thuong"],"40":["bh-tv-tinh-cach"],"41":["bh-tv-cam-xuc"],"42":["bh-tv-tinh-cach"],"44":["bh-tv-doi-thuong"],"45":["bh-tv-dong-tu-dan-loi"],"46":["bh-tv-cau-ngan"],"52":["bh-tv-doi-thuong"],"56":["bh-tv-come-get-go-take"],"57":["bh-tv-come-get-go-take"],"58":["bh-tv-come-get-go-take"],"59":["bh-tv-come-get-go-take"],"60":["bh-tv-come-get-go-take"]}
}
```
