# Thiết kế: "Trạm học" — web học có game và AI đối thoại, chạy trên máy

Ngày: 2026-11-27 · Trạng thái: bản nháp, chờ người dùng duyệt

## 1. Vì sao làm

Người dùng là sinh viên năm cuối, cần có việc thực tập Android/React Native sớm vì hoàn cảnh gia đình.
Trong 5 tuần tới họ phải làm cùng lúc nhiều việc:

- **TOEIC Speaking & Writing: thi 25/12/2026** (hạn chót cứng).
- **Khóa luận tốt nghiệp: nộp trước 31/12/2026** (hạn chót cứng). Repo riêng `E:\baitap\KLTN\KLTN`, đang ở khoảng Bước 22–27.
- Ôn OOP, DSA, lý thuyết phỏng vấn React Native; sau đó học Kotlin và làm 2 project Kotlin.
- Project React Native 1 (`xom-lay`) đã xong code; project 2 chưa bắt đầu.

Họ đang ngợp và mất hứng học. Những thứ đã thử đều bị bỏ:
- Sheet từ vựng "HỌC tiếng anhhh" (250 từ) bỏ nhiều ngày vì chán.
- App đếm ngược/lịch học cũ (Vercel + Electron) không còn khớp kế hoạch.
- Học bằng tài liệu do AI soạn thì "giống đọc tài liệu trên mạng", phải tự giác nên càng lười.
- Hỏi đáp với AI trong khung chat thì không có cảm giác học thật.

Điều họ muốn, theo lời họ:
- Học qua **web**, có **trò chơi** khơi hứng thú.
- Có **người đối thoại thật**: AI hỏi, họ trả lời, AI hỏi vặn lại, chứ không phải tự đọc.
- **Nội dung không cũ, không lỗi thời, không lặp lại.** Đây là điều họ nhấn mạnh nhất: "có 1 loạt câu hỏi mà học đi học lại thể nào cũng chán".
- Dùng lại giao diện web `E:\ai-thucchien`. Nội dung đề ĐGNL cũ bỏ cũng được.

## 2. Mục tiêu

1. Một chỗ duy nhất mỗi ngày mở ra là biết hôm nay làm gì, thay cho app lịch học cũ.
2. Luyện TOEIC Speaking & Writing đúng format, có bấm giờ, có AI chấm và chữa.
3. Từ vựng thành game, lặp lại ngắt quãng, dùng 250 từ sẵn có trong sheet.
4. Phòng phỏng vấn: AI đóng vai người phỏng vấn React Native / JS-TS / OOP / DSA / "dự án của bạn", hỏi vặn theo câu trả lời.
5. Nội dung luôn mới: AI ra câu mới mỗi lần, dựa trên thẻ kiến thức có nguồn chính thức, đồ của chính người dùng và lỗi họ hay sai.

**Thành công nghĩa là:** người dùng mở web ít nhất 5/7 ngày mỗi tuần và làm xong nhiệm vụ trong ngày; tới 25/12 đã làm đủ nhiều bài Speaking/Writing có chấm; tự thấy học "vui và thật".

## 3. Không làm (non-goals)

- Không đưa lên mạng. Chỉ chạy `localhost` trên laptop của người dùng (người dùng đã chốt).
- Không đăng nhập, không nhiều người dùng.
- Không đồng bộ hai chiều với Google Sheet. Chỉ nhập từ vựng một lần, sau đó web là nơi lưu chính.
- Không chạy code Kotlin/JS của người dùng trong web ở giai đoạn này.
- Không quản lý công việc khóa luận chi tiết (đã có Sheet kế hoạch khóa luận riêng). Web chỉ đếm ngược và ghi nhận thời gian làm khóa luận.
- Giai đoạn 3 (Kotlin/Android) chỉ phác thảo ở đây, sẽ thiết kế riêng sau 25/12.

## 4. Những điều làm dự án thất bại dù chạy được (anti-goals)

- **Web ăn vào giờ học.** Người dùng không phải tự sửa hay cấu hình nhiều. Mở lên là học.
- **Lặp lại một bộ câu cố định.** Không có ngân hàng câu hỏi tĩnh cho phần học chính.
- **Ngợp thêm.** Màn hôm nay không quá 4 nhiệm vụ. Lỡ một ngày không bị phạt nặng (có "khiên" giữ chuỗi).
- **AI nói sai mà trông như đúng.** Câu hỏi kiến thức phải gắn với thẻ có nguồn; luôn có nút "Báo sai".
- **Chờ AI giữa lúc chơi.** Game không bao giờ phải đứng chờ AI trả lời.
- **Tự động xoay vòng nhiều tài khoản để né giới hạn.** Không làm; người dùng tự đổi tài khoản trong Antigravity.

## 5. Ràng buộc

- Windows 11, Node 24, trình duyệt Chrome hoặc Edge (cần Web Speech API cho nhận giọng nói).
- Không có Mac, không cần chạy trên iOS.
- AI chạy qua Antigravity CLI: `C:\Users\HP\.gemini\bin\agy.exe` (không có trong PATH). Người dùng có 4 tài khoản Pro, tự đổi tài khoản khi một tài khoản hết lượt.
- Đo thực tế ngày 27/11, mỗi lượt gọi:
  - Ra 5 câu trắc nghiệm dạng JSON: `gemini-4-hydrogen-low` 12,4 giây, `gemini-3.8-flash-low` 12,2 giây, `gemini-4-argon-low` 19,3 giây.
  - Một lượt hỏi vặn phỏng vấn: `gemini-4-hydrogen-low` 10,5 giây, `gemini-4-neon-low` 15,3 giây.
  - Phần lớn thời gian là chi phí cố định của agent (~8,8k token hướng dẫn riêng), nên một lần gọi nên ra nhiều câu.
- Cách gọi agy đã kiểm: `agy.exe -p "<prompt>" --model <id> --print-timeout 180s --output-format json`. Kết quả là JSON có trường `response` chứa câu trả lời.
- Lưu ý về agy (từ các phiên trước):
  - Không dùng `--sandbox` (treo trên máy này). Không có `--mode auto`.
  - Công cụ nào cần xin phép đều bị từ chối và **cả lượt bị hủy**, nên prompt phải dặn "không dùng công cụ" và cho agy chạy trong một thư mục trống.
  - Không dùng `-c` (nó nối vào cuộc trò chuyện gần nhất, sẽ lẫn giữa các việc chạy song song).
  - Hết lượt hiện lỗi 429 "AI credits balance is too low".
  - **Không bao giờ gọi model `claude-*` qua agy.**
- Cổng 8765 thường bị công cụ gán nhãn của khóa luận dùng, nên Trạm học dùng cổng khác (đề xuất 8777).
- Repo `ai-thucchien` có remote GitHub. Mọi dữ liệu cá nhân (tiến độ, từ vựng, bài làm, ghi âm, trích code) phải nằm trong thư mục bị `.gitignore`.
- Giao diện tiếng Việt; nội dung TOEIC bằng tiếng Anh, giải thích bằng tiếng Việt.

## 6. Các cách đã cân nhắc

### 6.1 Nguồn AI

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| Key Gemini API miễn phí (AI Studio), gọi thẳng từ trình duyệt | Nhanh, không cần server | Giới hạn lượt riêng, gói Pro không cộng thêm lượt cho key | Người dùng không chọn |
| Trang chạy trong Claude (artifact gọi Claude) | Có sẵn giọng nói, đọc Sheet, không cần key | Dùng chung hạn mức Claude đang cần cho khóa luận; gói Claude sắp hết | Không chọn |
| **agy qua server nhỏ trên máy** | Dùng 4 gói Pro sẵn có, chọn model rẻ/mạnh tùy việc | Chậm 10–19 giây/lượt; chỉ chạy trên máy | **Người dùng chọn.** Độ chậm xử lý bằng cách soạn sẵn câu (mục 8.3) |
| Không có AI lúc chạy, mỗi tuần soạn gói câu mới | Rẻ, câu được kiểm trước | Không có người đối thoại; vẫn lặp; phải nhờ mỗi tuần | Loại |

### 6.2 Nền tảng

- **Dùng lại web tĩnh hiện có** (HTML/CSS/JS thuần, router theo hash, CSS kiểu shadcn có sáng/tối, font và icon chạy offline) và thêm một server Node **không cần cài thư viện** (chỉ dùng `http`, `fs`, `child_process`). Chọn cách này vì người dùng muốn giữ giao diện và không muốn tốn công cài đặt.
- Viết lại bằng React/Vite: đã cân nhắc và bỏ, vì nặng hơn mà không thêm giá trị cho một công cụ cá nhân.

## 7. Những gì người dùng đã quyết

- Dùng giao diện `ai-thucchien`; nội dung ĐGNL cũ có thể bỏ.
- AI chạy qua agy với 4 tài khoản Pro. Model rẻ (Hydrogen, Argon, Flash) cho việc dễ; Neon cho việc khó.
- Chạy `localhost`, không deploy.
- Thứ tự ưu tiên: TOEIC trước (hạn 25/12), rồi phỏng vấn, Kotlin sau 25/12.

## 8. Thiết kế

### 8.1 Tổng thể

```
start.bat ──► node server/server.js (cổng 8777) ──► mở trình duyệt http://localhost:8777
                 │
                 ├─ phục vụ file tĩnh (index.html, css, js, assets)
                 ├─ /api/...      đọc/ghi dữ liệu cá nhân trong data/user/*.json
                 └─ hàng đợi AI ──► agy.exe -p ... (mỗi lúc chỉ 1 tiến trình)
```

Cấu trúc thư mục đề xuất (người xây được đổi chi tiết):

```
index.html, css/, js/            giao diện (giữ phong cách hiện có)
js/core.js                       logic thuần, test được bằng Node (SRS, XP, chuỗi, nhiệm vụ, chấm trắc nghiệm)
server/server.js                 server tĩnh + API
server/ai.js                     gọi agy, hàng đợi, kiểm JSON, thử lại
server/prompts/*.js              mẫu prompt cho từng loại việc
data/cards/*.json                thẻ kiến thức (có trong git)
data/toeic/                      format đề, chủ đề tình huống, bộ ảnh + mô tả (có trong git)
data/user/                       dữ liệu cá nhân (.gitignore): progress, vocab, buffer, attempts, reports, settings
archive/dgnl/                    toàn bộ web ĐGNL cũ, giữ nguyên, mở được từ menu "Lưu trữ"
tests/                           test Node như hiện có
start.bat                        nhấp đúp để chạy
```

- Web ĐGNL cũ được chuyển nguyên vẹn vào `archive/dgnl/` (Claude quyết, vì người dùng có thể còn thi ĐGNL 28–29/11 và việc giữ lại gần như không tốn công).
- `render.yaml` bỏ đi vì không deploy nữa, nhưng chỉ sau 30/11 (xem mục 9, phần Git).

### 8.2 Lưu dữ liệu

- Tiến độ lưu **trong file JSON trên máy** (`data/user/`) qua API, không lưu trong localStorage. Lý do: không mất khi xóa dữ liệu trình duyệt, và Claude đọc được tiến độ khi cần chỉnh thẻ kiến thức. (Claude quyết.)
- Ghi file theo kiểu ghi ra file tạm rồi đổi tên, để không hỏng dữ liệu khi tắt ngang.
- Có nút "Xuất bản sao lưu" tải về một file JSON gộp.

### 8.3 Lớp AI (server/ai.js)

**Hàng đợi một luồng.** Mỗi lúc chỉ chạy một tiến trình agy. Việc có người đang chờ (lượt phỏng vấn, chấm bài) được chạy trước việc soạn sẵn chạy nền.

**Hai loại model, đổi được trong Cài đặt:**
- `nhanh`: mặc định `gemini-4-hydrogen-low`. Dùng để soạn câu hỏi, đề, lượt hỏi đáp phỏng vấn, tự điền thông tin từ mới.
- `manh`: mặc định `gemini-4-neon-medium`. Dùng để chấm Writing/Speaking và tổng kết buổi phỏng vấn.
- Danh sách model lấy từ `agy models`, lọc bỏ mọi model `claude-*`.

**Kho câu soạn sẵn (buffer).** Với mỗi loại nội dung có giữ sẵn một số mục chưa dùng; còn dưới một nửa thì tự xếp việc soạn bù. Khi server mở, kho được nạp lại từ `data/user/buffer.json`. Mức đề xuất (người xây chỉnh):

| Loại | Giữ sẵn | Mỗi lần soạn |
|---|---|---|
| Trắc nghiệm từ vựng (theo các từ đến hạn) | 30 | 15 |
| Câu điền từ / nghe-gõ dùng ví dụ mới | 20 | 10 |
| Speaking Q1–2 (đoạn đọc to) | 4 | 4 |
| Speaking Q5–7 (một bộ 3 câu cùng chủ đề) | 3 | 3 |
| Speaking Q8–10 (một bảng thông tin + 3 câu) | 2 | 2 |
| Speaking Q11 (đề nêu ý kiến) | 4 | 4 |
| Writing Q6–7 (email) | 3 | 3 |
| Writing Q8 (đề nêu ý kiến) | 3 | 3 |

Mỗi dạng câu có kho riêng, để nhiệm vụ "luyện 1 câu" bắt đầu ngay. Bài thi thử đầy đủ được **ghép từ các kho từng dạng**, không soạn nguyên bộ một lần (Claude quyết, sau vòng đọc thử).

**Chống lặp.** Mỗi mục sinh ra có `topic`/`hash`. Prompt luôn kèm danh sách chủ đề đã dùng gần đây để AI tránh. Bỏ mục trùng `hash`.

**Kiểm kết quả.** Mỗi loại việc có schema. Lấy trường `response`, bỏ rào ```` ``` ```` nếu có, `JSON.parse`, kiểm schema; mục nào sai thì bỏ, cả lượt sai thì thử lại một lần với lời nhắc chặt hơn.

**Prompt luôn bắt đầu bằng:** không dùng công cụ, chỉ trả JSON đúng schema. agy chạy với thư mục làm việc là `data/user/agy-cwd/` (thư mục trống).

**Lỗi:**
- 429 / "AI credits balance is too low" → trạng thái `het_luot`. Web hiện băng "Tài khoản Antigravity này hết lượt. Đổi tài khoản trong Antigravity rồi bấm Thử lại." Hàng đợi tạm dừng tới khi bấm Thử lại. Câu đã soạn sẵn vẫn chơi bình thường.
- Quá thời gian, lượt bị hủy vì đòi công cụ, JSON hỏng → thử lại một lần rồi báo lỗi rõ ràng.
- Không tìm thấy `agy.exe` → web vẫn chạy phần không cần AI (lật thẻ, ôn từ, xem lịch sử) và hiện hướng dẫn.

**Trạng thái AI** hiện ở góc trên: đang rảnh / đang soạn (còn N việc) / hết lượt / lỗi.

### 8.4 Thẻ kiến thức và chống lỗi thời

- Mỗi thẻ: `{ id, track, concept, summary, key_points[], pitfalls[], applies_to (ví dụ "Expo SDK 58, React Native 0.8x"), sources[] (link tài liệu chính thức), verified (ngày) }`.
- Câu hỏi kiến thức (phỏng vấn, sau này Kotlin) **phải dựa trên một thẻ**; prompt gửi kèm nội dung thẻ và yêu cầu không nói vượt ra ngoài thẻ khi chấm. Mỗi câu hiển thị link nguồn của thẻ.
- Nút **"Báo sai"** ở mọi câu do AI sinh, ghi `{ thời điểm, loại, nội dung câu, id thẻ, ghi chú }` vào `data/user/reports.json`.
- Thẻ có `verified` cũ hơn 45 ngày hiện nhãn "cần kiểm lại". Việc kiểm lại làm bằng tay theo hướng dẫn trong `docs/cap-nhat-the-kien-thuc.md` (Claude hoặc agy Carbon đọc nguồn chính thức, sửa thẻ, xử lý `reports.json`). Không tự động hóa ở giai đoạn này.
- Bộ thẻ ban đầu do Claude soạn khi xây, đọc từ tài liệu chính thức. Phạm vi xem mục 8.8.
- TOEIC không cần thẻ: format đề do ETS quy định và ổn định; độ mới đến từ việc AI sinh đề theo chủ đề.

### 8.5 Màn "Hôm nay" (trang chủ)

```
┌──────────────────────────────────────────────────────────┐
│ Chào buổi tối · Cấp 7 · 1.240 XP · 🔥 chuỗi 5 ngày 🛡️1     │
├──────────────────────────────────────────────────────────┤
│ Boss TOEIC S&W   còn 28 ngày   ███████░░░░░ sẵn sàng 58% │
│ Boss Khóa luận   còn 34 ngày   ████░░░░░░░░ 12/40 giờ    │
├──────────────────────────────────────────────────────────┤
│ Nhiệm vụ hôm nay (2/4)                       [Đổi 1 việc] │
│ ☑ Ôn 20 từ đến hạn                               +40 XP  │
│ ☑ Speaking: 1 câu nêu ý kiến (Q11)               +30 XP  │
│ ☐ Writing: trả lời 1 email (Q6–7)                +50 XP  │
│ ☐ Khóa luận: ghi 2 phiên tập trung               +40 XP  │
└──────────────────────────────────────────────────────────┘
```

- **Nhiệm vụ:** mỗi sáng tự tạo tối đa 4 việc, dựa trên số ngày còn lại tới từng hạn, số từ đến hạn và chỗ yếu. Mỗi ngày được đổi 1 việc. Xong cả 4 là "ngày trọn vẹn" (thưởng thêm XP).
- **Chuỗi ngày:** ngày có ít nhất 1 nhiệm vụ xong thì giữ chuỗi. Mỗi tuần được 1 "khiên" tự đỡ một ngày lỡ.
- **XP và cấp:** mọi hoạt động có XP (bảng điểm cụ thể người xây đặt, giữ trong `core.js` để test được).
- **Boss TOEIC:** thanh "sẵn sàng" tính từ: tỉ lệ từ đã thuộc, số câu Speaking/Writing đã làm so với mục tiêu, điểm AI chấm trung bình gần đây. Công thức để người xây đặt, phải nằm trong `core.js` và có test.
- **Boss Khóa luận:** người dùng bấm "Bắt đầu phiên khóa luận" (đồng hồ 50 phút) hoặc tự ghi số giờ. Mục tiêu giờ đặt trong Cài đặt.
- Ngày thi và hạn chót sửa được trong Cài đặt.

### 8.6 Từ vựng

**Nhập dữ liệu:** khi xây, Claude đọc tab "Từ vựng" của Google Sheet qua connector Google Sheets (đã đọc thử được ngày 27/11; lúc đó có 250 từ: 133 mới học, 57 nhớ sương sương, 60 thuộc) (ID `1_8VmkWHwQkgnLeW84H8r-rHyLRHTDiW13AkcvPpMVW8`; cột Ngày, English/IPA/từ loại, Nghĩa, Ví dụ, Mức độ nhớ) và ghi ra `data/user/vocab.json`. Mức độ nhớ đổi sang hộp lặp lại: "Mới học hôm bữa" → hộp 1, "Nhớ sương sương" → hộp 2, "Thuộc luôn" → hộp 4. Có nút "Nhập CSV" để nhập thêm sau này.

**Thêm từ mới:** gõ từ (và nghĩa nếu muốn) → AI tự điền IPA, từ loại, nghĩa, 2 ví dụ ngữ cảnh công sở (chạy nền, không bắt chờ). Người dùng sửa được.

**Lặp lại ngắt quãng:** kiểu hộp Leitner, khoảng cách 1, 2, 4, 8, 16 ngày. Trả lời đúng lên một hộp, sai về hộp 1. Thuật toán nằm trong `core.js`, có test. (Claude chọn Leitner vì đơn giản, dễ giải thích, đủ cho 4 tuần.)

**Các game** (cùng một từ được luyện bằng nhiều kiểu chơi, để không nhàm):
1. **Lật thẻ:** xem từ, tự nhớ nghĩa, lật, tự chấm Nhớ/Quên. Không cần AI.
2. **Đấu nhanh 60 giây:** trắc nghiệm lấy từ kho soạn sẵn; trả lời đúng liên tiếp thì nhân điểm combo.
3. **Nghe rồi gõ:** trình duyệt đọc từ hoặc câu ví dụ (speechSynthesis, giọng en-US), người dùng gõ lại.
4. **Ghép cặp:** 6 từ và 6 nghĩa, ghép đúng càng nhanh càng nhiều điểm. Không cần AI.
5. **Boss từ khó:** các từ sai nhiều nhất tạo thành con boss có thanh máu; mỗi câu đúng trừ máu, sai thì boss hồi máu.
6. **Đặt câu:** viết một câu dùng từ đó → AI chấm đúng ngữ pháp và đúng nghĩa. Đây cũng là luyện Writing Q1–5.

Trắc nghiệm và câu điền từ do AI soạn mới mỗi lần, dựa trên các từ đang đến hạn, nên câu không lặp lại dù từ lặp lại.

### 8.7 Phòng thi TOEIC Speaking & Writing

Format theo ETS (người xây đối chiếu lại với tài liệu chính thức của ETS/IIG trước khi khóa thông số):

**Speaking, 11 câu:**

| Câu | Dạng | Chuẩn bị | Nói |
|---|---|---|---|
| 1–2 | Đọc to đoạn văn | 45 giây | 45 giây |
| 3–4 | Mô tả tranh | 45 giây | 30 giây |
| 5–7 | Trả lời câu hỏi | 3 giây | 15, 15, 30 giây |
| 8–10 | Trả lời dựa trên thông tin cho sẵn | đọc 45 giây, mỗi câu 3 giây | 15, 15, 30 giây |
| 11 | Nêu ý kiến | 45 giây | 60 giây |

**Writing, 8 câu:**

| Câu | Dạng | Thời gian |
|---|---|---|
| 1–5 | Viết câu theo tranh với 2 từ cho sẵn | 8 phút cho cả 5 câu |
| 6–7 | Trả lời yêu cầu bằng email | 10 phút mỗi câu |
| 8 | Viết bài nêu ý kiến | 30 phút |

**Hai chế độ:**
- **Luyện từng câu:** chọn một dạng, làm ngay, chấm ngay. Đây là chế độ dùng cho nhiệm vụ hằng ngày.
- **Thi thử đầy đủ:** đúng thứ tự và thời gian như thi thật; đây là "trận đánh boss" hằng tuần, có ước lượng điểm 0–200 (ghi rõ là ước lượng của AI).

**Speaking hoạt động thế nào:**
- Câu hỏi nghe (Q5–10) được đọc bằng speechSynthesis; Q10 đọc hai lần như đề thật.
- Đồng hồ chuẩn bị rồi đồng hồ nói chạy tự động.
- Khi nói: ghi âm bằng MediaRecorder (để nghe lại) và đồng thời chuyển thành chữ bằng Web Speech API (en-US).
- Chấm bằng model `manh`: dựa trên bản chữ, chấm nội dung, độ đầy đủ, ngữ pháp, từ vựng, mạch lạc theo tiêu chí ETS; đưa bản sửa và một câu trả lời mẫu. Phát âm chỉ góp ý gián tiếp qua những từ bị máy nghe nhầm; giao diện nói rõ giới hạn này.
- File ghi âm lưu trong `data/user/recordings/` (người xây quyết có giới hạn dung lượng/xóa bản cũ hay không).

**Writing hoạt động thế nào:** ô gõ có đếm từ và đồng hồ; hết giờ thì khóa; chấm bằng `manh` theo tiêu chí ETS; hiện lỗi ngay trong bài (gạch chân và gợi ý sửa) cùng bài mẫu.

**Tranh cho Q3–4 Speaking và Q1–5 Writing:**
- Dùng một bộ khoảng 40 ảnh có giấy phép dùng tự do (ví dụ giấy phép Unsplash hoặc Pexels), lưu trong `data/toeic/photos/` kèm file ghi nguồn và giấy phép.
- Mỗi ảnh có sẵn mô tả bằng chữ và vài cặp từ khóa gợi ý, viết một lần lúc xây (bởi model nhìn được ảnh). Lúc chạy, AI chỉ cần đọc mô tả này để ra đề và chấm, không cần nhìn ảnh.
- Việc tải bộ ảnh phải hỏi người dùng trước (tên, nguồn, dung lượng).
- Bộ ảnh **không chặn** phần còn lại: hai dạng có tranh (Speaking Q3–4, Writing Q1–5) làm sau cùng trong giai đoạn 1 và tạm ẩn cho tới khi có ảnh. Thi thử đầy đủ chỉ mở khi đủ mọi dạng. (Claude quyết.)

**Lịch sử:** mọi lần làm được lưu (đề, bài làm, bản chữ, điểm, nhận xét). Trang lịch sử có biểu đồ điểm theo thời gian và danh sách lỗi lặp lại (ví dụ thì của động từ, mạo từ). Lỗi lặp lại được đưa vào prompt chấm lần sau để AI theo dõi.

### 8.8 Phòng phỏng vấn (giai đoạn 2)

**Chọn trước khi vào:** chủ đề (React Native, JavaScript/TypeScript, OOP, DSA, Dự án của bạn), số câu (3 / 5 / 8), ngôn ngữ (tiếng Việt hoặc tiếng Anh; tiếng Anh cũng là luyện nói), cách trả lời (gõ hoặc nói qua Web Speech API).

**Một buổi diễn ra thế nào:**
1. Web chọn khái niệm từ thẻ kiến thức, ưu tiên khái niệm còn yếu hoặc chưa hỏi.
2. AI (model `nhanh`) hỏi một câu dựa trên thẻ.
3. Người dùng trả lời. AI quyết định hỏi vặn tiếp (tối đa 2 lần mỗi câu) hay chuyển câu. Hiện "người phỏng vấn đang suy nghĩ…" trong lúc chờ.
4. Mỗi lượt gọi agy đều gửi lại toàn bộ hội thoại của buổi đó cùng thẻ liên quan (không dùng `agy -c`).
5. Hết buổi, model `manh` tổng kết: điểm 1–5 từng câu, điều đã nói tốt, điều còn thiếu, câu trả lời mẫu ngắn, link nguồn. Điểm từng khái niệm được cập nhật để lần sau hỏi lại khái niệm yếu.

**"Dự án của bạn":** người dùng chọn thư mục dự án (mặc định `E:\baitap\xom-lay`) và một danh sách file quan trọng (ví dụ `server/src/room.ts`, `server/src/roomManager.ts`). Server đọc các file đó và chèn phần liên quan vào prompt, để AI hỏi đúng những gì người phỏng vấn sẽ hỏi về project này. Không cho agy tự đọc file.

**Bộ thẻ ban đầu** (Claude soạn khi xây giai đoạn 2, từ tài liệu chính thức): React Native khoảng 30 thẻ (component, state, hooks, navigation, FlatList, hiệu năng, kiến trúc mới, native module, offline, notification, testing...), JS/TS khoảng 20, OOP khoảng 15, DSA khoảng 25 (độ phức tạp, mảng/chuỗi, hai con trỏ, hash map, stack/queue, cây, đồ thị, quy hoạch động cơ bản...). Danh sách cụ thể người xây chốt, bám theo những gì người dùng đã học trong khóa React Native (xem các thư mục `E:\ReactNative`).

**DSA trong phòng phỏng vấn:** chỉ ở mức trình bày hướng giải và độ phức tạp, có gợi ý từng nấc. Luyện viết code DSA thật để giai đoạn 3.

### 8.9 Giai đoạn 3 (sau 25/12, thiết kế riêng)

Phác thảo để kiến trúc không chặn đường: thêm track Kotlin và Android (thẻ kiến thức mới); "học Kotlin bằng đối thoại" (AI dạy bằng cách hỏi, so sánh với TypeScript mà người dùng đã biết); bài đoán kết quả code; có thể nhúng Kotlin Playground. Không làm gì cho giai đoạn này lúc này ngoài việc để lớp thẻ và phòng phỏng vấn nhận thêm track mới mà không phải sửa lõi.

### 8.10 Cài đặt

Ngày thi TOEIC, hạn khóa luận, mục tiêu giờ khóa luận, model `nhanh`/`manh`, đường dẫn `agy.exe`, thư mục và danh sách file cho "Dự án của bạn", giọng đọc speechSynthesis, nút sao lưu.

### 8.11 Kiểm thử

- Logic thuần trong `core.js` có test Node như hiện có: lặp lại ngắt quãng, XP/cấp, chuỗi và khiên, tạo nhiệm vụ trong ngày, độ sẵn sàng của boss, chấm trắc nghiệm, kiểm schema kết quả AI.
- Lớp AI test bằng một agy giả (script trả JSON mẫu, lỗi 429, JSON hỏng, quá giờ) để không tốn lượt thật.
- Chạy thử thật trên trình duyệt trước khi giao: một ván mỗi game, một câu Speaking có ghi âm và chuyển chữ, một bài Writing có chấm.

## 9. Thứ tự làm

1. **Giai đoạn 1 (làm ngay).** Làm theo thứ tự dưới đây. Mỗi phần xong là dùng được ngay, nên nếu trễ thì cắt từ cuối danh sách lên (Claude quyết, vì TOEIC là hạn gần nhất):
   1. Server, lớp AI, hàng đợi, kho soạn sẵn, Cài đặt; chuyển web cũ vào `archive/dgnl/`.
   2. Luyện từng câu TOEIC có chấm: Writing Q6–7, Q8; Speaking Q1–2, Q5–7, Q8–10, Q11. Kèm lịch sử bài làm và nút Báo sai.
   3. Từ vựng cốt lõi: nhập từ sheet, lặp lại ngắt quãng, Lật thẻ, Đấu nhanh 60 giây, Thêm từ có AI điền.
   4. Màn Hôm nay: nhiệm vụ, XP, chuỗi và khiên, 2 boss.
   5. Các game từ vựng còn lại: Nghe rồi gõ, Ghép cặp, Boss từ khó, Đặt câu.
   6. Bộ ảnh (hỏi người dùng trước khi tải), Speaking Q3–4, Writing Q1–5, rồi Thi thử đầy đủ.
2. **Giai đoạn 2 (tuần 2 tháng 12):** thẻ kiến thức + Phòng phỏng vấn. Kế hoạch triển khai lần này chỉ chi tiết giai đoạn 1; giai đoạn 2 lập kế hoạch riêng khi tới lượt.
3. **Giai đoạn 3 (sau 25/12):** Kotlin/Android, thiết kế riêng.

**Git:** làm trên một nhánh riêng. Không đưa lên `main` trước 30/11, và giữ nguyên `render.yaml` cùng các file ở gốc tới lúc đó, để không ảnh hưởng bản web ĐGNL nếu nó đang chạy trên Render trong kỳ thi 28–29/11. Sau 30/11 mới gộp vào `main` và bỏ `render.yaml`. (Claude quyết.)

## 10. Để người xây quyết

- Bảng XP, công thức cấp và độ sẵn sàng của boss (phải nằm trong `core.js` và có test).
- Bố cục và hiệu ứng cụ thể của từng game, miễn giữ phong cách giao diện hiện có.
- Mức kho soạn sẵn và kích thước mỗi lần soạn.
- Nội dung prompt cụ thể và schema JSON từng loại việc.
- Cách lưu/xóa bớt file ghi âm.
- Danh sách thẻ kiến thức cụ thể (theo phạm vi mục 8.8).
- Nguồn ảnh cụ thể (miễn giấy phép cho phép dùng và có ghi nguồn).
