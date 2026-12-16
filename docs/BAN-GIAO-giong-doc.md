# Bàn giao: trang thử giọng đọc tiếng Anh (3/12/2026)

Đợt này **chưa sửa dòng code nào**, mới tìm hiểu xong. Đọc `AGENTS.md` trước, rồi làm theo kế hoạch bên dưới.

## Người dùng muốn gì
Nguyên văn: "cái voice ở trong web tui thấy nó ko hay, tui muốn thử các voice khác hay hơn, bạn tạo web để cho lựa thử giọng nào hay rồi đổi giọng đọc tiếng anh đi".

Tức là cần làm hai việc:
1. Một trang để nghe thử từng giọng và chọn giọng ưng ý.
2. Sau khi chọn, mọi chỗ đọc tiếng Anh trong web dùng giọng đó.

Họ đã bảo làm nên không cần hỏi lại chuyện có làm hay không. Giọng nào thì để **họ tự chọn** trên trang, đừng chọn hộ.

## Web đang đọc tiếng Anh thế nào
- Chỉ dùng Web Speech của trình duyệt (`speechSynthesis`). Server không có TTS.
- `js/app.js:604-645`: hàm `speak(text, opts)`, mảng `voices`, `voiceListeners` (trình duyệt nạp giọng trễ nên phải điền lại khi có).
  - Giọng lưu ở localStorage `tram.giong`, tốc độ ở `tram.tocdo`, đọc/ghi bằng `docLS`/`ghiLS`.
  - `opts.role === 'caller'` lấy giọng thứ hai cho người gọi ở Q8–10.
  - `opts.rate` (0.6 khi đọc chậm). Đọc từng câu bằng `C.splitSpeech`.
- `js/core.js:5185-5205`: `voiceScore`, `rankVoices`, `pickVoices(voices, preferredName)`.
  - Thứ tự: Natural 100 > Online 90 > Google 80 > giọng mạng khác 60 > tên Aria/Jenny/… 50 > giọng SAPI 10, rồi cộng 5 cho en-US, 3 cho GB/CA/AU/IE/NZ.
  - Giọng người gọi (`alt`) là giọng kế tiếp có điểm ≥ điểm giọng chính − 25. Hiện **chưa chọn tay được** giọng người gọi.
- Cài đặt (`#/cai-dat`, `viewSettings`) đã có khối "Giọng đọc":
  - HTML ở `js/app.js:19297-19299`: `#voiceSel`, `#rateSel` (0.8–1.15), nút `data-act="voice-test"`.
  - Logic ở `js/app.js:19464-19490` và `19501-19504`.
- Test: `tests/core.test.js:2802` ("giọng đọc: ưu tiên giọng tự nhiên…").
- Định tuyến: `route()` ở `js/app.js:1051`, mỗi trang là một `case` (ví dụ `case 'cai-dat': return viewSettings();` ở dòng 1108). `route()` tự gọi `speechSynthesis.cancel()` và chạy `cleanups`. Trong view dùng `onCleanup(fn)`, `view.onclick`, `$`, `$$`, `esc`, `I('icon')`, `toast`.

## Vì sao nghe "không hay"
- Máy có Chrome 158 (trình duyệt mặc định, `start.bat` mở bằng nó), Edge 158 và Firefox.
- Windows chỉ cài giọng SAPI cũ: Microsoft David, Zira, Mark (cả bản Desktop lẫn OneCore). Nghe rõ chất máy.
- **Chrome** chỉ có Google US English, Google UK English Female/Male và 3 giọng máy kể trên. Web đang tự chọn "Google US English", và đó là giọng người dùng chê.
- **Edge** có thêm vài chục giọng thần kinh online tên dạng `Microsoft Ava Online (Natural) - English (United States)`. Theo hiểu biết chung (**chưa kiểm trên máy này**), có các giọng sau:
  - Mỹ: Ava, Andrew, Emma, Brian, Jenny, Aria, Guy, Christopher, Eric, Michelle, Roger, Steffan, cùng bản Multilingual.
  - Anh: Sonia, Ryan, Libby, Maisie, Thomas.
  - Úc: Natasha, William. Canada: Clara, Liam. Ngoài ra có giọng Ấn, Ireland, NZ…

  Tui thử chạy Edge headless để lấy danh sách thì không ra gì, nên trang thử giọng phải đọc danh sách thật từ `getVoices()`.
- Firefox chỉ có giọng SAPI, không giúp được gì.
- Đề TOEIC thật dùng giọng Mỹ, Anh, Canada và Úc, nên trang nên cho lọc theo giọng vùng.

## Lỗi tìm thấy (sửa luôn trong đợt này)
Trong Edge, mọi giọng Natural en-US đều được 105 điểm, nên hàm xếp theo tên. "Microsoft **Ana** Online (Natural)" đứng đầu, mà Ana là **giọng trẻ con**. Kết quả: mở web bằng Edge thì tự chọn giọng bé gái.

Cách sửa: hạ điểm Ana (và giọng trẻ con khác nếu có), và cộng thêm điểm cho một danh sách giọng nghe tự nhiên, theo thứ tự Ava, Andrew, Emma, Brian, Jenny, Aria, Guy… Nhớ thêm test.

## Kế hoạch đề xuất
1. **Trang "Thử giọng" ở `#/giong`** (thêm `case 'giong'` trong `route()`). Trang có:
   - Danh sách mọi giọng tiếng Anh của trình duyệt, chia nhóm "Tự nhiên (Natural/Online)", "Google", "Giọng máy Windows". Lọc được theo Mỹ, Anh, Úc, Canada, khác.
   - Ô chọn câu mẫu: đoạn Read aloud Q1–2, câu hỏi người gọi Q8–10, vài từ lẻ (ví dụ schedule, colleague, comfortable), và ô tự gõ.
   - Mỗi dòng giọng có các nút: ▶ Nghe, "Dùng làm giọng chính", "Dùng cho người gọi". Đánh dấu giọng đang dùng.
   - Thanh tốc độ dùng chung `tram.tocdo`.
   - Ghi rõ lựa chọn chỉ lưu trên trình duyệt này.
   - Gắn `voiceListeners` để điền lại khi giọng nạp trễ, và gỡ ra trong `onCleanup`.
2. **Gợi ý mở bằng Edge.** Khi trình duyệt không có giọng điểm ≥ 90, hiện thông báo kèm link `microsoft-edge:http://localhost:8777/#/giong` (giao thức này mở thẳng Edge trên Windows, không cần sửa server). Dữ liệu học nằm ở server nên mở bằng Edge vẫn thấy đủ bài.
3. **Core** (`js/core.js` + test):
   - Sửa lỗi Ana như trên.
   - Thêm tham số thứ ba `pickVoices(voices, mainName, callerName)`, đọc từ localStorage mới `tram.giong2`. Giọng người gọi trùng giọng chính hoặc không còn thì về cách tự chọn như cũ.
   - Sửa `speak()` (`js/app.js:625`) để truyền thêm `docLS('tram.giong2')`.
4. **Cài đặt:** thêm nút "Thử các giọng →" dẫn tới `#/giong`. Có thể giữ ô chọn cũ, hoặc thay bằng dòng "Đang dùng: … / Người gọi: …".
5. **Hỏi người dùng sau khi họ thử xong (không tự làm):**
   - Có muốn `start.bat` mở bằng Edge không? Dòng cần đổi ở `server/server.js:1324` (`start "" url`).
   - Có muốn đặt giọng họ chọn làm mặc định trong code (`voiceScore`) để trình duyệt mới cũng dùng giọng đó không?
6. **Nếu giọng Edge vẫn chưa ưng:** có thể dùng TTS thần kinh chạy offline (Piper, Kokoro). Cách này phải tải binary và model (vài chục đến vài trăm MB) và thêm endpoint ở server, đi ngược quy tắc "không tải gì từ mạng". Chỉ nêu ra để người dùng quyết, đừng tự làm.

## Lưu ý
- localStorage tính riêng theo origin và theo trình duyệt:
  - Cổng 8777 và cổng điện thoại 8787 là hai origin khác nhau.
  - Chrome và Edge lưu riêng.
  - Điện thoại (Android) dùng giọng của điện thoại.
- Chỉ sửa `js/` thì cổng 8777 không cần restart, F5 là đủ.
  - Theo ghi chú cũ, server 8777 chạy từ worktree `E:\ai-thucchien-hoc`, không phải thư mục này. Kiểm lại xem nó đang ở commit nào.
  - Đưa bản mới lên đó thì phải hỏi người dùng trước, và nhớ không ghi đè `data/user/`.
- Chạy thử thì dùng cổng 8780 với `TRAM_USER_DIR` trỏ vào thư mục tạm, và nói rõ với người dùng đó là dữ liệu thử.
- `data/cards/cards.json` đang có thay đổi chưa commit (+2.597 dòng) **không thuộc đợt này**. Đừng commit chung, đừng hoàn tác.
- Trước khi báo xong:
  - Chạy `node --check` cho các file js đã sửa.
  - Chạy mọi file trong `tests/` và xem từng dòng `✗`.
  - Chạy `node scripts/check-content.js`.
  - Commit trên nhánh `tram-hoc-mvp`, không push.
- Ghi thêm một mục ngắn vào `docs/BAN-GIAO-tram-hoc.md`. Phần giọng đọc cũ nằm quanh dòng 1128.
