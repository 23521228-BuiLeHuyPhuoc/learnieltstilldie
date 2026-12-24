# Bàn giao Trạm học

## IELTS Academic đợt B · 16/12/2026

- **Từ vựng 20 chủ đề IELTS (`data/wordlists/ielts-topics.json`, `server/ielts-vocab.js`, `#/ielts/tu-vung`):** 240 từ học thuật band 6.5–8.5 (12 từ × 20 chủ đề khớp `Core.IELTS_TOPICS`) kèm IPA, word family, collocations, câu ví dụ IELTS Anh–Việt và 40 idiom riêng cho Speaking (gắn nhãn mức trang trọng và cảnh báo không dùng trong Writing). Nạp thành nhóm `IELTS 20 chủ đề` trong Kho album (`server/wordlists.js`), khi nhập vào `vocab.json` giữ sẵn `band`, `ieltsTopic`, `word_family`, `collocations` để hiện ngay trên mặt sau Flashcard (`gameFlash`) kể cả offline. Có test ở `tests/ielts-vocab.test.js` và kiểm tự động trong `scripts/check-content.js`.
- **Thư viện đề Cambridge cục bộ (`server/cambridge.js`, `#/ielts/thu-vien`):** quét file PDF và audio (`.pdf`, `.mp3`, `.m4a`, `.wav`, `.ogg`, `.aac`, `.flac`) trong `data/user/ielts/` hoặc thư mục tự chọn qua cài đặt `cambridgeDir`, chặn tuyệt đối path traversal và symlink thoát root. API `GET /api/ielts/library` và `GET`/`HEAD /api/ielts/file?path=...` hỗ trợ HTTP Range (`206 Partial Content`) để tua audio và mở PDF theo trang (`#page=`). Giao diện làm đề `#/ielts/lam/<skill>` hiển thị 2 cột (PDF + trình nghe có đổi tốc độ 0.85x/1x/1.15x và nhảy ±5s bên trái, phiếu đáp án + nút lưu từ mới gặp trong đề bên phải), hỗ trợ làm cả đề 40 câu hoặc từng Part (8 phút) / Passage (20 phút). Cấu hình đề lưu trong `state.ielts.library`. Có test ở `tests/cambridge.test.js`.
- **Chiến thuật 19 dạng câu Listening & Reading (`data/ielts/lr-strategies.json`, `#/ielts/chien-thuat`):** 7 bài Listening (tổng quan + 6 dạng) và 12 bài Reading (tổng quan + 11 dạng), mỗi bài gồm các bước làm, bẫy hay gặp, từ tín hiệu, ví dụ minh họa tự viết và checklist. Gắn liên kết trực tiếp từ bảng "Dạng câu hay sai" trên `#/ielts`, màn kết quả `#/ielts/bai/<id>` và màn ôn câu sai `#/ielts/on`; lưu trạng thái đã đọc ở `state.ielts.readStrategies`. Kiểm tự động đủ 17 dạng trong `scripts/check-content.js`.
- **Đợt C dự kiến:** thi thử 4 kỹ năng, giám khảo Speaking AI hỏi đáp theo lượt, shadowing phát âm (dùng `readingDiff`), và dictation nghe chép đoạn sai.

## IELTS Academic đợt A · 16/12/2026

- `#/ielts` hiển thị band bốn kỹ năng và overall ước tính. Kế hoạch ngày phiên bản 6 có một đề Cambridge Listening hoặc Reading, một bài Writing và một phần Speaking. Tắt track IELTS trong Cài đặt sẽ tắt cả ba bước.
- `#/ielts/writing` và `#/ielts/speaking` có 17 bài học tự soạn trong `data/ielts/lessons.json`. Mỗi kỹ năng có đường dẫn `/bai-hoc/<id>`, `/lam`, `/bai/<id>`, `/lai/<id>` và `/tiep-theo`. Các kho `ielts_w1`, `ielts_w2`, `ielts_s_set` cấp đề luyện mới. Task 1 dạng bản đồ và quy trình dùng sách của người học.
- `state.ielts` có thêm `writing`, `speaking`, `wsReview`, `wDraft` và `sSet`. Gemini chấm nền qua `grade_ielts_writing` và `grade_ielts_speaking`. Bản vá `ielts_result` lưu điểm và cập nhật hộp ôn cho đề gốc. Test đồng bộ kiểm tra trường hợp tab khác lưu tiến độ trong lúc chấm.
- Paraphrase chuyển sang `#/ielts/paraphrase`. Hai mã kỹ thuật cũ và khóa album TSL tiếp tục dùng cho tiến độ. Giải thích ngữ pháp mới dùng `ielts_usage_vi`, giao diện vẫn đọc được cache cũ. Album OPAL giữ các cụm học thuật thuộc nhóm chức năng được hỗ trợ.
- Đã gỡ phòng thi, ngân hàng đề và ảnh TOEIC. Bản web ngày thi nằm ở `toeic-sw-ky-niem`. Lịch sử `attempts`, `mocks` ở cấp gốc vẫn nằm trong dữ liệu cá nhân.
- Khi thử, dùng bản sao dữ liệu trong thư mục tạm, đặt `TRAM_USER_DIR` và `TRAM_PHONE_HOST=127.0.0.1`, chạy `node server/server.js --port 8796`. Hỏi người dùng trước khi khởi động lại 8777 để nạp mã server mới.
- Đợt B dự kiến có 20 chủ đề từ vựng, thư viện Cambridge và chiến thuật Listening/Reading. Đợt C gồm thi thử, giám khảo Speaking AI, shadowing và dictation.

## Nhật ký các đợt trước

### Tình trạng ngày 28/11/2026
- Mọi việc đến hết đợt N và nội dung Xưởng Kotlin Phần 1 **đã commit** trên `tram-hoc-mvp` (commit mới nhất `55337b0`). Các tiêu đề "chưa commit" bên dưới là nhật ký cũ, giữ lại để tra.
- Chưa gộp vào `main`, chưa push.
- Tình trạng từng phần và cách thêm nội dung Kotlin xem mục **"Claude kiểm tra đợt L, M, N và viết nội dung Xưởng Kotlin"** ở cuối file.

## Người dùng và cách làm việc
- Trả lời bằng **tiếng Việt**, giọng thân mật ("tui"/"bạn"). Viết giao diện và nội dung bằng tiếng Việt.
- Khi người dùng nói "tui muốn…" là **đang bàn**, chưa phải lệnh. Đưa kế hoạch ra và hỏi trước khi sửa hoặc xóa file.
- Chỉ commit hoặc push khi người dùng bảo. Mọi việc làm trên nhánh `tram-hoc-mvp`. Không đưa lên `main` trước 30/11, vì bản web ĐGNL cũ có thể đang dùng cho kỳ thi 28–29/11.
- Người dùng là sinh viên năm cuối, cần việc thực tập Android/React Native sớm. Hạn cứng:
  - TOEIC Speaking & Writing thi **25/12/2026**.
  - Khóa luận nộp **31/12/2026** (repo riêng `E:\baitap\KLTN\KLTN`).
- Họ đang ngợp. Web này phải giúp họ học vui và có cảm giác học thật, chứ không phải thêm việc.

## Trạm học là gì
Web học chạy trên máy (localhost), giữ giao diện cũ của ai-thucchien. AI chạy qua Antigravity CLI `agy`, vì người dùng có 4 tài khoản Pro. Thiết kế đầy đủ nằm ở `docs/superpowers/specs/2026-11-27-tram-hoc-design.md`.

Chạy: nhấp đúp `start.bat`, hoặc `node server/server.js --open`, rồi mở http://localhost:8777. Không dùng cổng 8765, vì công cụ gán nhãn của khóa luận hay chiếm cổng đó.

## Đã làm (chưa commit)
**Phần lõi**
- `js/core.js`: logic thuần, có 15 test (`node tests/core.test.js`). Gồm hộp Leitner (khoảng cách 1, 2, 4, 8, 16 ngày), XP và cấp, chuỗi ngày (mỗi tuần 1 khiên), 4 nhiệm vụ trong ngày (được đổi 1 việc), độ sẵn sàng của boss TOEIC, hàm đọc JSON từ câu trả lời của AI, chọn từ khó (`hardWords`) và tính một đòn trong trận boss từ vựng (`bossHit`), đối chiếu đoạn đọc to với bản máy nghe được (`readingDiff`, so LCS theo từ, dùng cho Speaking Q1–2), thẻ kiến thức cần kiểm lại (`cardStale`, ngưỡng `CARD_STALE_DAYS` = 45 ngày, test nằm trong `tests/project.test.js`).

**Server**
- `server/server.js`: phục vụ file tĩnh và API. Dữ liệu cá nhân lưu ở `data/user/` (đã gitignore). Biến môi trường `TRAM_USER_DIR` dùng để chạy thử với thư mục dữ liệu khác.
- `server/ai.js`: hàng đợi agy, mỗi lúc chỉ chạy một tiến trình. Việc có người chờ (high) được chạy trước việc soạn sẵn (low). `promote(kind)` đẩy một việc soạn nền lên ưu tiên cao khi có người đang chờ đúng loại đó. Prompt dài quá `MAX_PROMPT_CHARS` (26.000 ký tự) bị từ chối với mã `too_long`, vì prompt đi qua dòng lệnh mà Windows giới hạn khoảng 32.767 ký tự. Nhận biết lỗi 429 hết lượt, khi đó người dùng tự đổi tài khoản trong Antigravity rồi bấm Thử lại. Không bao giờ gọi model `claude-*` qua agy.
- `server/prompts.js`: mẫu prompt và hàm kiểm tra kết quả. Gồm các kho soạn sẵn (`vocab_quiz`, `s_q12`, `s_q57`, `s_q810`, `s_q11`, `w_email`, `w_essay`) và các việc chạy ngay (`word_fill`, `grade_sentence`, `grade_writing`, `grade_speaking`, `interview_ask`, `interview_reply`, `interview_ask_project`, `interview_reply_project`, `interview_summary`). Task có cờ `project: true` được server gắn code vào input trước khi dựng prompt (`enrichProject` trong `server.js`).
- `server/project.js`: hàm cho "Dự án của bạn", gồm đọc danh sách file (tối đa 12), chặn đường dẫn tuyệt đối hoặc `..`, chặn `.git`/`node_modules`/`.expo`, chặn file bí mật (`.env*`, `.npmrc`, tên chứa secret/credential, `google-services.json`, khóa `.pem/.key/.keystore`...), chỉ đọc đuôi code hoặc văn bản. `safeRead` kiểm cả sau khi giải symlink, tối đa 400 KB. `chunkText` cắt theo dòng thành đoạn khoảng 9.000 ký tự; `redactSecrets` che chuỗi trông như khóa (api key, password, token, URI có user:pass, sk-…, AIza…). Test ở `node tests/project.test.js` (6 test).
- API dự án: `GET /api/project/files` (trạng thái từng file, số dòng, các đoạn) và `GET /api/project/excerpt?file=&chunk=`. Chỉ đọc file **có trong danh sách của Cài đặt** và nằm trong thư mục dự án. Khi tổng kết, mỗi câu dự án kèm tối đa 2.500 ký tự code; ngân sách 10.000 ký tự chia đều cho số câu dự án.
- `grade_speaking` chấm cả 4 dạng; mô tả và thang điểm từng dạng nằm trong `SPEAK_KIND` (Q1–2 0–3, Q5–7 0–3 mỗi câu, Q8–10 0–3 mỗi câu, Q11 0–5). Với Q1–2, AI nhận đoạn văn gốc và trả thêm `reading_check` (từ đọc sai hoặc bỏ sót) và `intonation_vi` (góp ý chung về ngắt hơi và ngữ điệu). Với Q8–10, AI nhận bảng thông tin để chấm độ chính xác.
- `server/recordings.js`: hàm thuần cho file ghi âm, gồm kiểm tên `<attemptId>-<i>.webm` (attemptId chỉ có chữ thường và số, i từ 0 đến 9), giữ đường dẫn trong thư mục ghi âm, giải mã base64 và kiểm đầu file WebM, chọn bản cũ để xóa. Test ở `node tests/recordings.test.js` (4 test).
- API ghi âm: `POST /api/recording` `{attemptId, i, data: base64 hoặc data URL}` lưu vào `<thư mục user>/recordings/`, tối đa 3 MB mỗi file. Tổng thư mục vượt 300 MB thì xóa bản cũ nhất. `GET /api/recording?attemptId=…&i=…` trả về `audio/webm`.
- Kho soạn sẵn: mỗi loại chỉ có một lượt soạn chạy cùng lúc (`inflight` trong `server.js`). Mục trùng chủ đề (hoặc trùng `wordId` với `vocab_quiz`) bị bỏ khi thêm vào kho và khi nạp `buffer.json` lúc khởi động.

**Giao diện** (`js/app.js`, `index.html` và `css/app.css` do Neon viết)
- Hôm nay: nhiệm vụ, boss TOEIC, boss Khóa luận có đồng hồ phiên 50 phút.
- Từ vựng: 6 game (Lật thẻ, Đấu nhanh 60 giây, Ghép cặp, Nghe rồi gõ, Boss từ khó, Đặt câu) và chức năng thêm từ, AI tự điền thông tin.
  - Boss từ khó (`gameBoss`): tối đa 8 từ có `lapses` cao nhất hoặc đang ở hộp 1 (thiếu thì bù từ hộp thấp cho đủ 4). Máu boss bằng số từ × 2. Đúng thì trừ 1 máu, sai thì boss hồi 1 máu, sai 3 câu liên tiếp là thua. Câu hỏi dùng `C.localMcq`, không cần AI.
  - Đặt câu (`gameSentence`): 5 từ đến hạn, người dùng viết một câu, AI chấm bằng `grade_sentence` (model nhanh, khoảng 9 giây). Chỉ lần chấm đầu tiên của mỗi từ mới tính Leitner; bấm "Viết lại" thì không tính lại.
- TOEIC: Speaking Q1–2, Q5–7, Q8–10, Q11, Writing email, Writing Q8. Có AI chấm.
  - Q1–2 (`s_q12`): đoạn văn chỉ hiện khi bắt đầu chuẩn bị (45 giây), rồi đọc to 45 giây; máy không đọc mẫu. Kết quả có mục "Đối chiếu với đoạn văn", tô đỏ từ máy không nghe ra (`readingDiff`), kèm "Từ cần luyện đọc" và "Ngữ điệu và chỗ ngắt hơi".
  - Q8–10 (`s_q810`): bảng thông tin (dòng có ` | ` được gộp thành bảng, xem `infoHtml`) hiện 45 giây, rồi máy đọc lời người gọi và 3 câu hỏi. Câu hỏi **không hiện chữ**; trình duyệt không có giọng đọc thì đành hiện chữ. Q10 đọc 2 lần. Bảng vẫn hiện trong lúc trả lời. Chữ câu hỏi chỉ hiện ở màn xem lại.
  - `runSpeaking` dùng `speakSteps(kind)` để mô tả từng bước (số lần đọc, chuẩn bị, thời gian nói, ẩn chữ).
  - Ghi âm: khi bấm Chấm bài, giao diện gửi file ghi âm lên server ở chế độ nền (`uploadRecordings`) và đánh dấu `attempt.rec[i] = true`. Trang xem bài phát lại từ `/api/recording`.
- Phòng phỏng vấn: dựa trên thẻ kiến thức trong `data/cards/cards.json`, gồm 61 thẻ (React Native 30, JavaScript/TypeScript 20 với track `js`, OOP 5, DSA 6). Mọi thẻ đều có nguồn chính thức và `verified` 2026-11-27.
  - Thẻ quá 45 ngày hiện nhãn vàng "cần kiểm lại", tiêu đề danh sách ghi số thẻ cần kiểm. Cách kiểm lại ở `docs/cap-nhat-the-kien-thuc.md`.
  - Chủ đề "Dự án của bạn" (track `project`, không có trong `cards.json`): mỗi câu hỏi dựa trên một đoạn của một file trong danh sách Cài đặt. Đoạn được chọn theo thứ tự: chưa hỏi hoặc điểm thấp trước, mỗi câu một file khác nhau. Id dạng `project:<file>#<đoạn>`, điểm lưu trong `state.concepts` như thẻ thường. Có khung "Xem đoạn code đang được hỏi". Tổng kết dùng chung `interview_summary`.
- Lịch sử, Cài đặt. Cài đặt có thêm "Thư mục dự án" (mặc định `E:\baitap\xom-lay`) và "File quan trọng" (mặc định 6 file: `server/src/room.ts`, `server/src/roomManager.ts`, `server/src/games/engine.ts`, `server/src/games/wordchain.ts`, `app/src/useGame.ts`, `app/src/screens/WordChainScreen.tsx`), kèm nút "Lưu và kiểm tra file dự án".

**Dữ liệu và bản cũ**
- 250 dòng từ vựng lấy từ Google Sheet nằm ở `data/user/import/`. Lần chạy đầu sinh ra `data/user/vocab.json` gồm 246 từ (đã bỏ từ trùng).
- Web ĐGNL cũ chuyển nguyên vẹn vào `archive/dgnl/`.

## Đã kiểm thử API với agy thật (27/11, cổng 8779, thư mục dữ liệu tạm)
| Gọi | Thời gian | Kết quả |
|---|---|---|
| `buffer/take vocab_quiz n=5 wait=1` (kho rỗng) | 35 s | 5 câu đúng schema |
| `word_fill` "reimburse" | 8 s | đủ ipa, pos, meaning, 2 ví dụ |
| `interview_ask` (thẻ rn-flatlist, vi) | 10 s | đúng schema |
| `interview_reply` | 9,5 s | `action: followup` kèm câu hỏi vặn |
| `interview_summary` | 27 s | điểm 3/5, good/missing/model_answer, overall |
| `grade_speaking` s_q11 | 31 s | đủ parts, score_max, issues, tips |
| `buffer/take s_q57` / `w_essay` (kho rỗng) | 19 s / 18 s | đúng schema |
| `buffer/take s_q11` (kho rỗng, sau khi sửa lỗi soạn đôi) | 10 s | đúng schema, chỉ chạy một lượt soạn |
| `grade_sentence` câu đúng / câu sai | 9 s / 9 s | ok true / ok false, có fixed, why_vi, better |
| `buffer/take s_q12` (kho rỗng) | 13,5 s | đoạn thông báo 55 từ, có danh sách 3 mục, câu hỏi, giờ, tên riêng |
| `grade_speaking` s_q12 (transcript giả bỏ và đọc sai vài từ) | 39,6 s | 1,5/3, bắt đúng các từ bị bỏ (severe, coffee, choosing) và bị nghe thành "the"; better_answer có dấu / ngắt hơi |
| `buffer/take s_q810` (kho rỗng) | 11,4 s | lịch hội thảo 10 dòng; Q9 chứa thông tin sai (phiên đã hủy); Q10 hỏi mọi phiên buổi sáng |
| `grade_speaking` s_q810 (trả lời sai cố ý) | 34,0 s | 0/3 mỗi câu, chỉ đúng chỗ sai theo bảng; câu mẫu chính xác |
| `/api/recording`: POST hợp lệ, GET, GET không có, đường dẫn `../`, không phải WebM, 3,5 MB, i=10 | < 0,2 s | 200, 200 audio/webm, 404, 400, 400, 400, 400 |
| `GET /api/project/files` (6 file mặc định của xom-lay) | 0,1 s | đọc được cả 6; `room.ts` 759 dòng chia 4 đoạn |
| `/api/project/excerpt`, `interview_ask_project` với file ngoài danh sách, `.env`, `../` | < 0,1 s | 400 "không có trong danh sách file của Cài đặt" |
| Cài đặt chứa `.env`, `../../secret.ts`, `.png`, file không có; thư mục sai | < 0,1 s | từng file báo đúng lý do từ chối; `exists: false` |
| `interview_ask_project` (room.ts đoạn 1) | 10,3 s | hỏi đúng `scheduleBots()` và `botTimer` có thật trong code |
| `interview_reply_project` | 9,2 s | chỉ ra câu trả lời lạc đề, hỏi vặn đúng chỗ |
| `interview_summary` (1 câu dự án + 1 thẻ `js-event-loop`) | 33,1 s | chấm cả hai loại; câu mẫu dự án bám code |
| `interview_ask` thẻ `ts-narrowing` (en) | 9,1 s | đúng schema |

## Đã kiểm thử trên trình duyệt
Thử bằng Edge headless điều khiển qua CDP. Script thử nằm ngoài repo, ở `C:\Users\HP\AppData\Local\Temp\tram-hoc-test\` (`run-server.js` chạy server cổng 8779 với thư mục `user` tạm; `ui-speak.js` chạy hai bài Speaking với micro giả `--use-fake-device-for-media-stream`; `ui-interview.js` chạy Cài đặt dự án và một buổi phỏng vấn dự án; `ui-stale.js` giả ngày để xem nhãn "cần kiểm lại"). Thư mục tạm có thể bị dọn. Cách làm: `msedge --headless=new --remote-debugging-port=...`, rồi dùng WebSocket có sẵn trong Node để gọi `Runtime.evaluate`.
- Đấu nhanh dùng câu AI soạn sẵn, Ghép cặp đủ 3 ván, Nghe rồi gõ (Enter khi ô trống không bị tính sai), Boss từ khó (cả thắng lẫn thua), Đặt câu với AI thật. Không có lỗi console. Tiến độ nhiệm vụ, XP và Leitner đều được lưu.
- Màn hẹp (khoảng 474 px): trang Từ vựng, Boss, Đặt câu không bị tràn ngang.
- Speaking Q1–2 và Q8–10 trọn vòng với micro giả và AI chấm thật (chấm mất 48 s và 32 s). Đã kiểm: màn chuẩn bị không lộ đoạn văn hay bảng; câu hỏi Q8–10 không hiện chữ ở bất kỳ bước nào trước màn xem lại; Q10 đọc 2 lần; bảng hiện trong lúc trả lời; file ghi âm (1 và 3 file, khoảng 50 KB mỗi file) được lưu, mở lại từ Lịch sử thì phát được; mục đối chiếu tô đỏ đúng. Không có lỗi console.
- Phòng phỏng vấn "Dự án của bạn" trọn buổi 3 câu với AI thật (171 s, 9 lượt trả lời). Mỗi câu một file khác nhau, câu hỏi bám đúng tên hàm trong code; khung xem đoạn code hiện; tổng kết, Lịch sử và mở lại buổi đều đúng. Nút "Lưu và kiểm tra file dự án" trong Cài đặt liệt kê đúng 6 file. Màn hẹp không tràn ngang. Không có lỗi console.
- Nhãn "cần kiểm lại": giả ngày 01/02/2027 thì hiện trên cả 30 + 20 + 5 thẻ; ở ngày thật thì không hiện.

## Đã kiểm thử trên trình duyệt thật (phiên trước, cổng 8778, thư mục dữ liệu tạm)
- Trang Hôm nay và Từ vựng hiện đúng, không có lỗi console.
- Lật thẻ: lật thẻ, chấm Nhớ, chuỗi ngày tăng.
- Writing email chạy trọn vòng với agy thật: AI soạn đề trong khoảng 40 giây, Neon chấm ra 3/4 điểm kèm nhận xét tiếng Việt và phần kiểm tra yêu cầu.

## Chưa kiểm thử
- Speaking với micro thật và Web Speech (nhận giọng nói). Edge headless không có nhận giọng nói nên bản chữ được gõ tay khi thử. Luồng, đồng hồ, ghi âm, lưu file và chấm đã thử.
- Phòng phỏng vấn trả lời bằng giọng nói (Web Speech tiếng Việt). Phần gõ phím đã thử trọn buổi.
- Phòng phỏng vấn với thẻ kiến thức (không phải dự án) trọn buổi trên giao diện. Dùng chung code với buổi dự án; các API đã thử thật.
- Thêm từ có AI điền trên giao diện. API `word_fill` đã thử thật.
- Màn hình hẹp cho trang TOEIC.

## Việc còn lại (cập nhật 28/11 tối)
Đã xong từ danh sách cũ: bộ ảnh CC0 (32 ảnh, `data/toeic-images/`), thi thử đầy đủ (`#/thi-thu`), commit, Xưởng Kotlin.

**Cần người dùng quyết:**
1. Cài Android Studio (tải lớn, phải hỏi trước). Cần cho Phần 2 Xưởng Kotlin (chương c09–c17 Android, hiện chỉ có dàn bài trong `data/kotlin/src/outline.js`) và các tính năng nối điện thoại qua adb (chụp màn hình, đọc logcat để giải thích crash, chạy test gradle).
2. Khi nào gộp `tram-hoc-mvp` vào `main` (theo spec thì không trước 30/11; sau đó bỏ `render.yaml`).

**Người dùng phải tự thử (công cụ của Claude không làm được):**
3. Đồng hồ nổi PiP: cần cú bấm thật trong Chrome hoặc Edge. Trong khung trình duyệt của Claude chỉ thấy được thông báo lỗi.
4. Speaking cả 4 dạng với micro thật (Web Speech nhận chữ, nhất là Q1–2) và phỏng vấn trả lời bằng giọng nói.

**Làm tiếp được ngay:**
5. Viết nội dung Phần 2 (Android) và hai project p01/p02 theo dàn bài, cùng định dạng Phần 1 (xem cách làm ở mục cuối file).
6. Kiểm lại thẻ theo `docs/cap-nhat-the-kien-thuc.md` trước 11/01/2027 (45 ngày sau 27/11/2026), và xử lý `reports.json` khi có Báo sai hoặc Báo lỗi thời.

## Gọi agy (Neon) để giao việc code
- `C:\Users\HP\.gemini\bin\agy.exe -p "<brief>" --model gemini-4-neon-xhigh --settings <file.json>`
- Nối tiếp hội thoại: `agy -c -p "..."`. Không chạy hai vòng `-c` cùng lúc.
- File quyền: `{"permissions":{"allow":["read_file(E:\\ai-thucchien)","write_file(E:\\ai-thucchien)","command(node)"]}}`.
  - Viết file này bằng công cụ ghi file, không dùng heredoc của Git Bash vì nó nuốt mất dấu `\`.
  - Lệnh có `|`, `&&`, `;`, `>` sẽ bị từ chối.
- Neon xong thì Claude phải tự xem diff và chạy kiểm tra.

## Server học chạy từ bản đã commit (worktree riêng)
- Để người dùng học được trong lúc Neon hay Claude đang sửa code, server học ở cổng 8777 chạy code từ worktree `E:\ai-thucchien-hoc`. Worktree này đứng yên ở một commit (detached HEAD), còn dữ liệu vẫn là `E:\ai-thucchien\data\user`.
- Chạy lại server học sau khi có commit mới:
  1. `git -C E:\ai-thucchien-hoc checkout -q --detach tram-hoc-mvp`
  2. Dừng tiến trình `node.exe` có dòng lệnh chứa `ai-thucchien-hoc` và `8777`.
  3. Trong PowerShell: `$env:TRAM_USER_DIR='E:\ai-thucchien\data\user'; Start-Process node.exe -ArgumentList 'E:\ai-thucchien-hoc\server\server.js','--port','8777' -WindowStyle Minimized`
  4. Nhắc người dùng bấm F5 ở tab web. Tab cũ còn giữ số phiên bản cũ nên sẽ hiện thanh "Tải lại" chứ không ghi đè.
- `start.bat` vẫn chạy code ở `E:\ai-thucchien`. Cả hai cách đều dùng chung `data/user`, nên đừng chạy cả hai cùng lúc ở cổng 8777.
- Server thử của Claude: `.claude/launch.json` có `tram-hoc-test` (cổng 8780) và `tram-hoc-stable` (cổng 8781), dùng thư mục dữ liệu tạm. Không bao giờ chỉ người dùng vào hai cổng này.

## Cập nhật v2 — Đợt A (2026-11-28, chưa commit)
**Đã làm:**
- **Dữ liệu ngữ pháp:** viết `scripts/build-grammar.js` (parse CSV chuẩn RFC 4180, bỏ dòng tiêu đề gộp, tạo slug ổn định, phân đúng 15 nhóm theo spec mục 2, parse `%` sang `0–100` hoặc `null`) và tạo `data/grammar/topics.json` dạng `{ groups: [...15 nhóm], topics: [...133 chủ điểm] }` gồm 121 chủ điểm `source: "sheet"` và 12 chủ điểm `source: "bo-sung"` cho TOEIC S&W. Có test ở `tests/grammar.test.js`.
- **Mục 5 (Nhiệm vụ hôm nay):**
  - Nguyên nhân lỗi: (1) phỏng vấn chỉ gọi `progress('interview', 1)` ở cuối `summarize()` nên rời giữa chừng hoặc tổng kết lỗi là mất; (2) `save()` debounce 300 ms không flush khi đóng/tải lại trang; (3) không xử lý qua ngày khi trang đang mở và `viewToday()` giữ biến `k` cũ khi đổi việc; (4) `progress()` không vẽ lại màn Hôm nay khi đang mở trang Hôm nay.
  - Đã sửa: tính `progress('interview', 1)` ngay khi xong câu phỏng vấn đầu tiên (`it.state === 'next'`), thêm `flushSaves()` khi ẩn/rời trang, thêm `checkDayRollover()` (30 giây + `visibilitychange` + `focus`), vẽ lại Hôm nay trong `progress()` và khi đổi việc, rà toàn bộ game từ vựng / TOEIC / khóa luận / phỏng vấn.
  - Đổi `makeQuests` sang 4 ô mới: ô 1 `vocab` (hỗ trợ cả `vocab_new`), ô 2 `speaking`/`writing`, ô 3 `thesis`, ô 4 `id: 'focus'` xoay vòng theo ngày giữa `grammar`, `interview`, `dsa` (ưu tiên phần có nhiều mục lỗi nhất từ `S.studyPlan`). Cập nhật `QUEST_ALT` và bổ sung test ở `tests/core.test.js`.
- **Mục 1 (Bôi đen để thêm từ):** thêm hàm thuần `parseSelectionWord`, `extractContextSentence`, `findInVocab` trong `js/core.js`. Gắn popup nổi `#selPop` trên toàn trang (trừ ô nhập liệu, topbar, toast) với 3 nút **Thêm vào sổ từ** (hoặc báo "Đã có, hộp n"), **Nghe**, **Tra nhanh**; đóng khi bấm ngoài, nhấn Esc hoặc đổi trang. `word_fill` trong `server/prompts.js` nhận thêm `context`; từ thêm từ popup lưu `src` là hash trang đang mở và tái sử dụng kết quả nếu đã Tra nhanh.
- **Mục 8 (Vòng điều chỉnh tự động):** thêm task `update_study_plan` (`tier: 'strong'`, validate chặt danh sách id ngữ pháp và thẻ kiến thức) trong `server/prompts.js` và test ở `tests/prompts.test.js`. Gọi nền ngay sau khi chấm Writing/Speaking và sau tổng kết phỏng vấn. Thêm hàm thuần `blankStudyPlan`, `applyStudyPlan`, `pickInterviewCards` trong `js/core.js`: lưu vào `S.studyPlan` (`grammarPriority`, `conceptBoost`, `dsaPriority`, `note_vi`, `history`), tự thêm từ mới chưa có vào sổ (kèm `context`, `status: 'new'`, chạy `word_fill` nền), ưu tiên `conceptBoost` trong `pickCards` (và `pickProjectCards`), gỡ boost khi trả lời phỏng vấn >= 4/5, hiển thị mục **Ôn theo lỗi gần đây** kèm lịch sử điều chỉnh trên màn Hôm nay, và hiện toast `"Đã cập nhật danh sách ôn theo lỗi vừa rồi"`.

**Chưa làm (các đợt sau & kiểm tra cần chạy ngoài phiên):**
- Trang Ngữ pháp `#/ngu-phap` và Phỏng vấn kiểu mới (đợt B); hiện `#/ngu-phap` và `#/dsa` có trang chờ tạm hiển thị danh sách chủ điểm ngữ pháp đã đánh dấu ưu tiên.
- Học từ mới và kho IELTS (đợt C), DSA nộp code (đợt D), Lộ trình và dự án React Native / Kotlin (đợt E).
- **Lưu ý kiểm tra:** phiên chạy không có quyền thực thi lệnh `node` (`run_command` bị từ chối quyền), nên cần Claude chạy lại để xác nhận: `node scripts/build-grammar.js`, `node --check` cho các file JS đã sửa/tạo, và chạy toàn bộ test (`node tests/core.test.js`, `node tests/grammar.test.js`, `node tests/prompts.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`), sau đó thử giao diện và gọi `update_study_plan` / `word_fill` với agy thật.

## Cập nhật v2 — Đợt B (2026-11-28, chưa commit)
**Đã làm:**
- **Mục 2 (Ngữ pháp, `#/ngu-phap`):**
  - Thêm logic thuần trong `js/core.js`: hộp Leitner cho ngữ pháp (`grammarInitBox` đổi 100% → hộp 3, 50%/trống → hộp 1; `grammarEntry`, `initGrammarState`, `reviewGrammar`), danh sách ưu tiên cần ôn (`grammarDueList` ưu tiên `S.studyPlan.grammarPriority` từ mục 8 trước rồi mới tới chủ điểm đến hạn Leitner), thống kê 5 hộp (`grammarStats`), tìm kiếm không dấu tiếng Việt và lọc nhóm/trạng thái (`stripDiacritics`, `filterGrammarTopics`), so khớp viết lại câu (`normalizeGrammarSentence`, `matchGrammarRewrite`), và kho dự phòng offline 16 câu `LOCAL_GRAMMAR_SPOT` gắn đúng `topicId` từ `data/grammar/topics.json`.
  - Thêm module thuần `server/grammar-cache.js` và API `GET/PUT /api/grammar/cache` trong `server/server.js` để đọc/ghi `data/user/grammar-cache.json` theo từng khóa chủ điểm (mỗi chủ điểm một khóa, kiểm tra slug chặt).
  - Thêm prompt + validator trong `server/prompts.js`: buffer `grammar_spot` (có kho soạn sẵn, ưu tiên chủ điểm từ `studyPlan.grammarPriority`), task `grammar_explain` (`tier: 'fast'`), `grammar_practice` (`tier: 'fast'`, 5 câu trộn đủ 4 dạng `mcq`, `fix_error`, `rewrite`, `write`), `grammar_check` (`tier: 'fast'`, chấm câu tự viết và dự phòng cho viết lại câu).
  - Giao diện `js/app.js` + `css/app.css`: thêm mục **Ngữ pháp** vào sidebar (kèm số chủ điểm cần ôn); liên kết mục ngữ pháp ưu tiên ở Hôm nay sang thẳng `#/ngu-phap/<id>`; trang danh sách theo 15 nhóm có tìm kiếm, bộ lọc và mục **Chủ điểm cần ôn** ở đầu; trang chủ điểm hiển thị thẻ quy tắc từ sheet, nút **Giải thích dễ hiểu** (lưu cache), bài luyện 5 câu trộn 4 dạng cập nhật Leitner và gỡ ưu tiên khi đạt ≥ 4/5; game **Sửa lỗi 60 giây** (`#/ngu-phap/sua-loi`) 2 bước (chọn chỗ sai → chọn cách sửa, combo, phím 1–4); gọi `progress('grammar', 1)`.
- **Mục 3 (Phỏng vấn kiểu mới):**
  - Thêm cấu hình mức độ (`INTERVIEW_LEVELS`: Dễ/Vừa/Khó, mặc định Dễ) và thang 4 bậc (`INTERVIEW_STEPS`: Định nghĩa → Vì sao → Ví dụ → Tình huống, `nextInterviewStep` chặn mức Dễ ở bậc 2–3) trong `js/core.js`.
  - Sửa prompt + validator `interview_ask`, `interview_reply`, `interview_ask_project`, `interview_reply_project` theo mức độ và thang bậc: mức Dễ ép câu ngắn tối đa 2 câu, một ý duy nhất; khi kết thúc câu (`action: 'done'`) bắt buộc trả kèm thẻ nhận xét `review` (`score`, `good`, `missing`, `rewrite`, `model_answer`).
  - Thêm task `interview_discuss` (`tier: 'fast'`, hỗ trợ cả thẻ kiến thức lẫn đoạn code dự án qua `enrichProject`) cho khung **Bàn luận thêm** chat tự do ngay dưới thẻ nhận xét (có chip gợi ý nhanh, `follow_hint` bấm được, nút **Câu tiếp theo** quay lại buổi phỏng vấn).
  - Lưu mức độ (`level`), thẻ nhận xét từng câu (`review`), bậc (`step`) và nội dung bàn luận (`discuss`) vào `S.interviews` và hiển thị đầy đủ trong màn tổng kết & Lịch sử.
- **Test mới/cập nhật:** bổ sung test ngữ pháp & phỏng vấn vào `tests/core.test.js`, test prompt/validate vào `tests/prompts.test.js`, và tạo mới `tests/grammar-cache.test.js`.

**Chưa làm (các đợt sau & kiểm tra cần chạy ngoài phiên):**
- Học từ mới và kho IELTS (đợt C), DSA nộp code (đợt D), Lộ trình & dự án React Native / Kotlin + thẻ track Kotlin/Android (đợt E).
- **Lưu ý kiểm tra:** phiên chạy này tiếp tục bị từ chối quyền thực thi `run_command` (`node`), nên cần Claude chạy lại kiểm tra cú pháp (`node --check` cho `js/core.js`, `js/app.js`, `server/grammar-cache.js`, `server/prompts.js`, `server/server.js`, `tests/core.test.js`, `tests/prompts.test.js`, `tests/grammar-cache.test.js`), chạy toàn bộ test (`node tests/core.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/prompts.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`), và kiểm thử giao diện + gọi agy thật cho các task mới (`grammar_explain`, `grammar_practice`, `grammar_check`, `grammar_spot`, `interview_ask`/`interview_reply` mức Dễ, `interview_discuss`).

## Cập nhật v2 — Đợt C (2026-11-28, chưa commit)
**Đã làm:**
- **Dữ liệu từ mới, kho album TOEIC/IELTS & gốc từ (`server/wordlists.js`, `data/samples/new-words-sample.json`, `server/server.js`):**
  - Tạo file mẫu `data/samples/new-words-sample.json` (2 album nhỏ TOEIC và IELTS học thuật) làm dự phòng khi chưa có `data/user/import/new-words.json`.
  - Viết module thuần `server/wordlists.js`: nạp danh sách album từ `data/user/import/new-words.json` (hoặc file mẫu), phân 5 nhóm (`TOEIC`, `Công sở`, `IELTS học thuật`, `Cốt lõi`, `Mở rộng`), thống kê tiến độ từng album theo sổ từ, nhập album vào sổ với `status: 'new'` và trường `album` (tự bỏ qua từ đã có), đọc file người dùng tải lên (JSON nhiều định dạng và CSV chuẩn RFC 4180 có/không tiêu đề), và đọc `data/user/import/etymology.csv` (50 dòng, 10 họ gốc từ) để chọn gợi ý gốc từ khớp theo từ / họ từ / gốc từ.
  - Thêm API trong `server/server.js`: `GET /api/wordlists`, `GET /api/wordlists/album`, `POST /api/vocab/import-album`, `POST /api/vocab/import-file`, và cài đặt `dailyNewWords` (mặc định 10, kẹp 1–50).
- **Prompt & kho soạn sẵn (`server/prompts.js`, `server/server.js`):**
  - Thêm task `word_learn` (`tier: 'fast'`, lô 5 từ, tự gắn gợi ý gốc từ từ `etymology.csv` trên server) và kho soạn sẵn `BUFFER.new_word_cards` (`batch: 5`, `target: 15`, hỗ trợ làm ấm và lấy theo `album` / `wordIds`). Đảm bảo `vocab_quiz` không lấy từ có `status: 'new'`.
- **Logic thuần (`js/core.js`):**
  - Thêm `isNewWord`, `isLearnedWord`, `learnedWords`, `newWordsList`; cập nhật `isDue`, `dueList`, `pickWords`, `hardWords`, `localMcq`, `vocabStats`, `toeicReadiness` để loại trừ từ `status === 'new'` khỏi toàn bộ phần ôn tập.
  - Thêm `dailyNewQuota`, `newVocabStats`, `pickNewWordsForSession` (ưu tiên từ `wantLearn` từ Lướt nhanh), `completeNewWord` (chuyển vào hộp 1, hẹn ôn ngày mai, lưu nghĩa/phiên âm/từ loại/mẹo nhớ/họ từ/collocation/ví dụ/đồng-trái nghĩa), `markWordKnown` (chuyển thẳng hộp 4 +8 ngày, không tính hạn mức ngày), `markWordWantLearn`, `unmarkWordSkim`, `buildGuessOptions`, `matchNewWordGuess`, `splitHighlight`, `buildNewWordMixQuestions`, cùng XP `new_word` / `new_word_session`.
- **Giao diện (`js/app.js`, `css/app.css`, `README.md`):**
  - Trang Từ vựng (`#/tu-vung`) tách 2 tab **Đang ôn** và **Từ mới (TOEIC/IELTS)** với số liệu riêng; trình duyệt kho album theo 5 nhóm + `Đã nhập`, tìm kiếm album, nút **Nhập file từ mới (JSON/CSV)**; cả 6 game ôn tập chỉ lấy từ đã học (`status !== 'new'`).
  - Luồng `#/tu-vung/hoc-moi` đúng 4 bước: (1) Gặp từ (phiên âm, nghe phát âm, từ loại, nút **Đã biết rồi** chuyển thẳng hộp 4 không tốn hạn mức ngày và tự bù từ mới), (2) Đoán nghĩa trước trong câu (gõ hoặc chọn 4 phương án), (3) Lật thẻ đầy đủ nghĩa, định nghĩa Anh, mẹo nhớ, gốc từ, họ từ, collocation, 2 ví dụ, đồng/trái nghĩa, (4) Kiểm tra ngay 2 câu (chọn nghĩa + điền từ vào câu), rồi **Ôn trộn lẫn cuối lượt** → vào hộp 1 hẹn ôn ngày mai và gọi `progress('vocab', ...)`. Tự lấy từ kho `new_word_cards` và soạn trước lô 5 từ tiếp theo ở chế độ nền.
  - Chế độ **Lướt nhanh album** (`#/tu-vung/luot-nhanh`): hiện lần lượt từng từ với 2 nút **Đã biết** (hộp 4) / **Học từ này** (`wantLearn`), hỗ trợ Hoàn tác (`Z`) và phím tắt (`1`/`2`/`←`/`→`/`Space`), sau đó bấm vào học ngay các từ đã chọn.
  - Thêm chỉnh **Số từ mới mỗi ngày** trong Cài đặt (`#/cai-dat`). Ghi nguồn NGSL/TSL/BSL/NAWL và giấy phép **CC BY-SA 4.0** trong `README.md`, trang Từ mới, Học từ mới và Lướt nhanh album.
- **Test mới/cập nhật:** tạo `tests/wordlists.test.js`, bổ sung test vào `tests/core.test.js` và `tests/prompts.test.js`.

**Chưa làm (các đợt sau & kiểm tra cần chạy ngoài phiên):**
- DSA nộp code (đợt D), Lộ trình & dự án React Native / Kotlin + thẻ track Kotlin/Android (đợt E).
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` (cả `node` và `python`), nên cần Claude chạy kiểm tra cú pháp (`node --check` cho `js/core.js`, `js/app.js`, `server/wordlists.js`, `server/prompts.js`, `server/server.js`, `tests/core.test.js`, `tests/prompts.test.js`, `tests/wordlists.test.js`), chạy toàn bộ test (`node tests/core.test.js`, `node tests/wordlists.test.js`, `node tests/prompts.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`), và thử giao diện + gọi agy thật cho `word_learn` / `new_word_cards`.

## Cập nhật v2 — Đợt D (2026-11-28, chưa commit)
**Đã làm:**
- **Bộ đề DSA (`data/dsa/problems.json`, `scripts/check-dsa.js`):**
  - Tạo 40 bài Easy/Medium (19 Easy, 21 Medium) tự viết lời bằng tiếng Việt, phủ đủ cả 11 tag trong spec (`array-hash`, `two-pointers`, `sliding-window`, `stack`, `binary-search`, `linked-list`, `tree`, `graph`, `dp`, `interval`, `heap`), mỗi tag đều có cả bài Easy lẫn Medium.
  - Mỗi bài có đủ `id`, `title`, `difficulty`, `tags`, `statement`, `fn`, `params`, `types`, `compare`, `examples`, `constraints`, 11 test (có test ví dụ `sample: true` và test biên), `solution_js`, và `hints` 3 nấc. Các bài danh sách liên kết và cây biểu diễn bằng mảng và tự chuyển đổi qua `ListNode`/`TreeNode`.
  - Viết `scripts/check-dsa.js` kiểm cấu trúc bộ đề và chạy `solution_js` của toàn bộ 40 bài qua tất cả 440 test bằng `vm` để đảm bảo đạt 100%.
- **Logic thuần & Runner (`js/core.js`, `js/dsa-worker.js`, `server/dsa.js`, `server/server.js`):**
  - Thêm vào `js/core.js`: cấu trúc `ListNode`, `TreeNode`, helper chuyển đổi có chống chu trình (`arrayToList`, `listToArray`, `arrayToTree`, `treeToArray`), so sánh sâu (`dsaDeepEqual`, `dsaCompare` hỗ trợ `exact`, `unordered`, `unordered-2d`, `float`), phán quyết & đánh giá kết quả (`dsaVerdict`, `dsaEvaluateRun`), sinh code mẫu (`dsaStarterCode`, `dsaCamelToSnake`), lọc & thống kê (`dsaProblemStatus`, `filterDsaProblems`, `dsaStats`), điều kiện kích hoạt review (`dsaShouldTriggerReview`), XP `dsa_easy`/`dsa_medium`, và cập nhật `applyStudyPlan` hỗ trợ `dsaPriority`.
  - Runner JS (`js/dsa-worker.js`): chạy trong Web Worker trình duyệt, tự nạp `core.js`, bắt `console.log`, bắt lỗi cú pháp/runtime, so sánh sâu và bị hủy sau giới hạn 2 giây (Time Limit) ở phía client.
  - Runner Python (`server/dsa.js`, `POST /api/dsa/run` trong `server/server.js`): ghi `solution.py`, `tests.json`, `harness.py` vào thư mục tạm (`os.tmpdir()`), chạy `python -I -B -X utf8 harness.py` với timeout 5 giây và giới hạn output 256 KB, hỗ trợ sẵn `ListNode`/`TreeNode` và cả tên hàm `camelCase` lẫn `snake_case`, đối chiếu kết quả bằng `Core.dsaEvaluateRun`, luôn dọn thư mục tạm trong `finally`.
- **AI Review & Vòng điều chỉnh (`server/prompts.js`, `js/app.js`):**
  - Thêm task `dsa_review` (`tier: 'strong'`) trong `server/prompts.js` kèm validate chặt: độ phức tạp thời gian/bộ nhớ, chất lượng code, cách tốt hơn, và ít nhất 2 câu hỏi vặn kiểu phỏng vấn.
  - Sau khi review (tự kích hoạt khi nộp đạt Accepted hoặc sai liên tiếp 3 lần), lưu review vào `S.dsa[id]`, cập nhật `S.studyPlan.dsaPriority` và gọi ngay `update_study_plan` ở chế độ nền (mục 8).
- **Giao diện (`js/app.js`, `css/app.css`):**
  - Thêm **DSA nộp code** vào sidebar (kèm bộ đếm `đã giải/tổng`).
  - Trang danh sách `#/dsa`: 3 thẻ thống kê, lưới chip thống kê theo 11 tag bấm lọc được, mục bài cần củng cố (nếu có), bộ lọc tìm kiếm không dấu / độ khó / trạng thái / tag.
  - Trang làm bài `#/dsa/<id>`: bố cục 2 cột (đề bài bên trái, ô code bên phải), ghi chú rõ Kotlin chưa hỗ trợ vì chưa có compiler, ô code font mono có Tab chèn 2 dấu cách, Shift+Tab bỏ thụt, tự thụt dòng khi Enter, `Ctrl+Enter` Chạy / `Ctrl+Shift+Enter` Nộp, tự lưu code riêng từng bài theo ngôn ngữ, gợi ý 3 nấc mở dần, kết quả từng test kèm phán quyết & thời gian, thẻ AI review, gọi `progress('dsa', 1)` khi Accepted. Hiển thị mục DSA trong Lịch sử và "Ôn theo lỗi gần đây" ở màn Hôm nay.
- **Test mới/cập nhật:** tạo `tests/dsa.test.js` (test logic thuần, kiểm toàn bộ 40 bài `solution_js`, và chạy thử runner Python thật cho Accepted/WA/RE/TLE + ListNode + TreeNode), bổ sung test vào `tests/core.test.js` và `tests/prompts.test.js`.

**Chưa làm (đợt sau & kiểm tra cần chạy ngoài phiên):**
- Mục 7: Lộ trình và dự án React Native / Kotlin + thẻ kiến thức track Kotlin/Android (đợt E).
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` (`node`), nên cần Claude chạy kiểm tra cú pháp (`node --check` cho `js/core.js`, `js/dsa-worker.js`, `js/app.js`, `server/dsa.js`, `server/prompts.js`, `server/server.js`, `scripts/check-dsa.js`, `tests/dsa.test.js`, `tests/core.test.js`, `tests/prompts.test.js`), chạy `node scripts/check-dsa.js`, chạy toàn bộ test (`node tests/dsa.test.js`, `node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/wordlists.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`), và thử giao diện `#/dsa` + gọi `dsa_review` với agy thật.

## Cập nhật v2 — Đợt E (2026-11-28, chưa commit)
**Đã làm:**
- **Thẻ kiến thức Kotlin & Android (`data/cards/cards.json`):**
  - Thêm 2 track mới vào `tracks`: `kotlin` ("Kotlin") và `android` ("Android") để Phòng phỏng vấn dùng được ngay.
  - Bổ sung 40 thẻ kiến thức mới đúng schema (25 thẻ `kotlin`: `kt-val-var` → `kt-stateflow-sharedflow`; 15 thẻ `android`: `and-activity-lifecycle` → `and-testing`), đều có nguồn chính thức (`kotlinlang.org`, `developer.android.com`, `square.github.io/retrofit`) và `verified: "2026-11-28"`. Tổng cộng 101 thẻ.
- **Dữ liệu lộ trình 6 track (`data/roadmap.json`):**
  - Tạo kế hoạch tĩnh gồm 6 track từ 28/11/2026 tới 31/03/2027 kèm ngày bắt đầu/kết thúc gợi ý: TOEIC S&W (6 mốc), Khóa luận (6 mốc), Project React Native 2 — app học từ vựng offline-first (8 mốc), Kotlin cơ bản & Android (12 module kèm mục tiêu học và bài tập viết code thực tế), Project Kotlin 1 — app ghi chú/chi tiêu Compose + Room + ViewModel (8 mốc), Project Kotlin 2 — app gọi mạng offline-first Retrofit + Room SSOT + Hilt + test (8 mốc).
  - Mọi mốc/module đều có tiêu chí `doneWhen` ("xong khi") và `cardIds` khớp chính xác với `data/cards/cards.json`.
- **Logic thuần (`js/core.js`):**
  - Bật/tắt track nhiệm vụ hằng ngày: `DAILY_TRACKS`, `DEFAULT_ENABLED_TRACKS`, `normalizeEnabledTracks`, `enabledFocusKinds`, `syncTodayQuests`. Mở rộng `FOCUS_ORDER` và `FOCUS_QUESTS` đủ 6 loại xoay vòng ở ô nhiệm vụ 4 (`grammar`, `interview`, `dsa`, `kotlin`, `project_rn`, `project_kt`), cập nhật `pickFocusKind`, `makeQuests`, `QUEST_ALT`, `rerollQuest` để chỉ xoay vòng và ưu tiên lỗi mục 8 trong các loại đang bật (mặc định bật hết).
  - Logic lộ trình không bao giờ khóa theo ngày (`unlocked: true` luôn luôn): `roadmapTrackItems`, `roadmapTrackProgress`, `roadmapTrackStatus` (làm nổi track đang tới hạn/quá hạn gợi ý), `roadmapOverview`, `toggleRoadmapItem`, `kotlinModuleProgress`, kho dự phòng offline 14 câu `LOCAL_KOTLIN_QUIZ` và XP mới (`kotlin_lesson`, `kotlin_quiz_ok`, `kotlin_review`, `roadmap_milestone`, `project_mentor`).
- **Server & Prompt AI (`server/project.js`, `server/prompts.js`, `server/server.js`):**
  - Mở rộng `server/project.js` với `scanProjectFiles` và `buildMentorBundle`: tự quét tối đa 12 file code chính trong thư mục dự án (hoặc dùng danh sách chỉ định), chặn tuyệt đối `.env`/file bí mật/symlink thoát root/thư mục build (`.git`, `node_modules`, `.gradle`, `build`...), che bí mật bằng `redactSecrets` và giới hạn ngân sách ký tự an toàn dưới 26.000 ký tự.
  - Thêm prompt + validator trong `server/prompts.js`: `kotlin_lesson` (`tier: 'fast'`), `kotlin_quiz` (vừa có kho soạn sẵn `BUFFER.kotlin_quiz` vừa có `TASKS.kotlin_quiz` `tier: 'fast'`), `kotlin_review` (`tier: 'strong'`), `project_mentor` (`tier: 'strong'`, `mentor: true`).
  - Cập nhật `server/server.js`: lưu/sanitize `enabledTracks` và `roadmapProjects` trong `settings.json`, thêm `PUT /api/roadmap/project` và `GET /api/roadmap/project/files`, hỗ trợ `moduleId` cho kho soạn sẵn `kotlin_quiz`, và gắn `enrichMentor` cho `project_mentor`.
- **Giao diện (`js/app.js`, `css/app.css`):**
  - Thêm mục **Lộ trình & Dự án** (`#/lo-trinh`) vào sidebar (kèm tiến độ `x/y` mốc) và dải tóm tắt trên màn Hôm nay.
  - Trang dòng thời gian `#/lo-trinh`: thanh timeline 11/2026–03/2027 có vạch "Hôm nay", làm nổi track đang tới hạn, tick nhanh mốc đã xong, mở toàn bộ 6 track ngay không khóa theo ngày.
  - Trang chi tiết track `#/lo-trinh/<trackId>`: với 3 project có mục chọn thư mục dự án riêng cho từng project, nút **Lưu & kiểm tra thư mục**, nút **Nhờ mentor xem tổng thể** và nút **Nhờ mentor xem** trên từng mốc, kèm popup xem nhanh thẻ kiến thức (`cardIds`) nối sang Phòng phỏng vấn (`#/phong-van?track=...`).
  - Trang module Kotlin `#/lo-trinh/kotlin/<moduleId>`: đủ 3 phần **Bài học đối thoại** (`kotlin_lesson`), **Đoán kết quả code** (`kotlin_quiz` kho soạn sẵn + chế độ offline), **Bài tập viết code** (`kotlin_review` tier strong, ô editor có Tab/auto-indent, nút mở `https://play.kotlinlang.org` trong tab mới và nút sao chép code), kèm hướng dẫn cài **JDK 17** và **kotlinc** trên Windows.
  - Cài đặt (`#/cai-dat`): thêm mục **Track đưa vào nhiệm vụ hằng ngày** (8 checkbox, mặc định bật hết) tự đồng bộ ngay nhiệm vụ hôm nay khi lưu.
- **Test mới/cập nhật:** tạo mới `tests/roadmap.test.js`, cập nhật `tests/core.test.js`, `tests/prompts.test.js`, `tests/project.test.js`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- Chạy Kotlin trực tiếp trên máy (chỉ thêm sau khi người dùng cài JDK 17 và `kotlinc` theo hướng dẫn trên trang).
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` (`node`), nên cần Claude chạy kiểm tra cú pháp (`node --check` cho `js/core.js`, `js/app.js`, `server/project.js`, `server/prompts.js`, `server/server.js`, `tests/core.test.js`, `tests/prompts.test.js`, `tests/project.test.js`, `tests/roadmap.test.js`), chạy toàn bộ test (`node tests/roadmap.test.js`, `node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/project.test.js`, `node tests/dsa.test.js`, `node tests/wordlists.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/recordings.test.js`), và thử giao diện `#/lo-trinh`, `#/lo-trinh/kotlin/kt-m01-basics`, Cài đặt bật/tắt track + gọi agy thật cho `kotlin_lesson`, `kotlin_quiz`, `kotlin_review`, `project_mentor`.

## Cập nhật v2 — Đợt F (2026-11-28, chưa commit)
**Đã làm:**
- **Logic thuần (`js/core.js`, `tests/core.test.js`):**
  - Phỏng vấn bền vững: `ivCreateSession` (chỉ lưu `cardId`, không chép nội dung thẻ vào state; riêng track `project` giữ thêm `concept` ngắn, không lưu code), `ivNormalizeActive`, `hasActiveInterview`, `ivRestoreSession`, `ivSetPending`, `ivSetDraft`, `ivApplyAsk`, `ivApplyCandidateAnswer`, `ivApplyReply`, `ivMarkQuestCounted`, `ivSetDiscussing`, `ivAddDiscussUser`, `ivSetDiscussPending`, `ivApplyDiscussReply`, `ivAdvanceQuestion`, `ivDetectPending` (phân biệt `waiting` trong tab hiện tại, `error`, và `interrupted` sau khi tải lại trang kèm fallback theo cấu trúc lượt), `ivItemsForSummary`, `ivProgressInfo`, `ivToCompletedRecord`, `ivToAbandonedRecord`.
  - Lưu nháp Writing: `WRITE_DRAFT_MINUTES`, `writeDraftCreate`, `writeDraftUpdate`, `writeDraftStatus` (tính thời gian còn lại theo giờ thật, phát hiện hết giờ và kẹp `elapsedSec` tối đa theo thời lượng bài thi), `writeDraftSet`, `writeDraftClear`, `writeDraftList`.
  - Bổ sung 2 bộ test chi tiết cho phỏng vấn bền vững và nháp Writing vào `tests/core.test.js`.
- **Phòng phỏng vấn không mất hội thoại (`js/app.js`, `css/app.css`):**
  - Lưu bền buổi phỏng vấn đang dở vào `S.ivActive` (gọi `save()` sau mọi thay đổi: câu hỏi mới, trả lời, hỏi vặn, nhận xét, mở/đóng & nhắn trong khung Bàn luận thêm, chuyển câu, cấu hình mức độ/chủ đề, và bản nháp ô nhập `#msg` / `#dMsg` kèm `onBeforeFlush` khi đóng/ẩn trang).
  - Tách bộ điều phối `ivLive` và các hàm gọi AI (`ivCallAsk`, `ivCallReply`, `ivCallDiscuss`, `ivCallSummary`) ra ngoài `viewInterview`: rời trang khi đang chờ AI thì kết quả về sau vẫn ghi thẳng vào `S.ivActive` (hoặc chốt vào `S.interviews` khi tổng kết xong) và báo toast, không vứt bỏ. Nếu tải lại trang giữa lúc chờ AI, `ivDetectPending` phát hiện đúng lượt bị ngắt và hiện nút **Hỏi lại AI** để gửi lại đúng lượt đó mà không nhân đôi tin nhắn.
  - Khi vào `#/phong-van` mà `S.ivActive` còn: hiện khung **Buổi phỏng vấn đang dở** (chủ đề, mức độ, câu `x/y`, giờ bắt đầu) với 3 nút **Tiếp tục**, **Kết thúc và tổng kết**, **Bỏ buổi này**. Bấm **Tiếp tục** dựng lại nguyên giao diện chat, bubble, thẻ nhận xét, khung Bàn luận thêm và bản nháp ô nhập.
  - Buổi hoàn tất chuyển từ `S.ivActive` sang `S.interviews` (`status: 'completed'`, kèm `review` từng câu và `discuss`), giữ nguyên tính nhiệm vụ phỏng vấn ngay sau câu đầu tiên và gọi nền `update_study_plan` sau tổng kết. Buổi bị bỏ lưu vào `S.interviews` với `status: 'abandoned'` để xem lại toàn bộ hội thoại (kèm `renderAbandonedInterview`).
  - Trang **Lịch sử** (`#/lich-su`) và danh sách **Buổi gần đây** (`#/phong-van`) hiển thị cả buổi **Đang dở** (bấm vào tiếp tục ngay qua `#/phong-van?resume=1`) lẫn buổi **Bỏ dở** (bấm vào xem lại hội thoại).
  - **Sidebar**: mục Phòng phỏng vấn hiện chấm báo `.nav-dot` khi có `S.ivActive`.
- **Lưu nháp TOEIC Writing (`js/app.js`, `css/app.css`):**
  - Trong `runWriting`, lưu đề bài, nội dung bài và thời điểm bắt đầu vào `S.writeDraft[kind]` khi bắt đầu và mỗi khi gõ (debounce 1 giây + tự flush khi rời trang/đóng tab).
  - Quay lại `#/toeic/w_email` hoặc `#/toeic/w_essay` khi còn nháp còn hạn thì hiện thẻ hỏi **"Làm tiếp bài đang viết?"** (kèm đồng hồ chạy theo giờ thật, số từ và nút Bỏ nháp); nếu đã hết giờ thì nộp ngay bản nháp để AI chấm và xóa nháp. Nộp thủ công xong cũng xóa nháp ngay.
  - Trang **TOEIC** (`#/toeic`) hiển thị mục **Bài Writing đang viết dở** (đếm ngược theo giờ thật, nút Làm tiếp / Nộp chấm ngay / Bỏ nháp) và gắn nhãn ngay trên thẻ bài tương ứng.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này tiếp tục bị từ chối quyền `run_command` (`node`), nên cần Claude chạy kiểm tra cú pháp (`node --check js/core.js`, `node --check js/app.js`, `node --check tests/core.test.js`), chạy toàn bộ test trong `tests/` (`node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/dsa.test.js`, `node tests/roadmap.test.js`), và thử trên trình duyệt các kịch bản rời trang/tải lại trang giữa buổi phỏng vấn và lưu nháp Writing.

## Bàn giao 2026-11-28 08:45 (phiên Claude trước sắp hết token, người dùng chuyển tài khoản)

**Đọc trước:**
- Spec v2: `docs/superpowers/specs/2026-11-28-tram-hoc-v2-design.md`.
- Các brief Neon và nhật ký: `.claude/jobs/neon/`. Gồm `common.md`, `dot-A..G.md`, `log.txt`, và các báo cáo `bao-cao-*.md`.

**Đã xong và đã kiểm (sáng 28/11):**
- Các đợt A–E của spec v2: popup bôi đen, `update_study_plan`, ngữ pháp 133 chủ điểm, phỏng vấn có mức độ, nhận xét từng câu và Bàn luận thêm, học từ mới 15.055 từ (NGSL, CC BY-SA), DSA 40 bài (JS, Python), lộ trình kèm thẻ Kotlin và Android.
- 9 file test đều đạt, `scripts/check-dsa.js` đạt 100%, chạy thử từng trang trên trình duyệt đều ổn.

**Đang chạy nền** (tiến trình Windows độc lập, `.claude/jobs/neon/run-FG.sh`):
- Đợt F: buổi phỏng vấn mất khi chuyển trang. Sửa bằng cách lưu bền `S.ivActive` và cho tiếp tục buổi dở; thêm lưu nháp bài Writing.
- Đợt G: DSA nộp code bằng C++. Người dùng code bằng C++.
- Xem `log.txt`: dòng `FG_DONE` nghĩa là xong. Khi xong phải kiểm lại:
  - `node --check` các file đã sửa và chạy mọi test trong `tests/`.
  - Thử trên trình duyệt: phỏng vấn vài câu, chuyển sang mục khác, quay lại xem hội thoại còn và tiếp tục được.

**Việc chờ người dùng quyết:**
1. **Trình biên dịch C++:** máy chưa có g++. Người dùng tự chạy `winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT`, rồi mở lại terminal và Trạm học. Không tự cài.
2. **Sao lưu:** đề xuất giữ file JSON trên máy, thêm sao lưu tự động (mỗi lần mở server và mỗi ngày, giữ 14 bản), cho chọn thêm thư mục Google Drive hoặc OneDrive, và có nút khôi phục. Phương án khác là MongoDB. Người dùng chưa trả lời.
3. **Commit:** toàn bộ vẫn chưa commit, đang ở nhánh `tram-hoc-mvp`. Chỉ commit khi người dùng bảo.

**Dữ liệu thật:**
- Chỉ ở cổng 8777 (`start.bat`), thư mục `data/user/`.
- Tối 27/11 người dùng lỡ học trên server thử cổng 8779, dữ liệu nằm trong thư mục tạm. Sáng 28/11 đã gộp về `data/user`. Bản sao lưu trước khi gộp ở `data/user/backup-2026-11-28T01-29-28`.
- Muốn chạy thử thì luôn dùng `TRAM_USER_DIR` trỏ vào thư mục tạm và cổng khác, và nói rõ với người dùng rằng dữ liệu ở đó là dữ liệu thử.
- Trước khi sửa file trong `data/user`, tắt server và nhắc người dùng bấm F5 ở tab web, vì tab cũ có thể ghi đè.

**Cách làm việc người dùng muốn:**
- Giao phần lớn việc code cho Neon (agy, `gemini-4-neon-xhigh`). Claude viết brief, điều phối và kiểm tra lại.
- Không khóa tính năng theo mốc TOEIC 25/12 hay khóa luận 31/12; làm hết mọi thứ có thể.
- Trả lời bằng tiếng Việt.

## Cập nhật v2 — Đợt G (2026-11-28, chưa commit)
**Đã làm:**
- **Ngôn ngữ mặc định C++17 & giao diện DSA (`js/app.js`, `css/app.css`, `server/prompts.js`):**
  - Đặt C++ làm ngôn ngữ mặc định ở trang làm bài DSA (`#/dsa/<id>`), vẫn giữ JavaScript và Python (nếu bài đã có code/lịch sử nộp JS hoặc Python trước đó thì tự mở ngôn ngữ đã dùng).
  - Cập nhật nhãn ngôn ngữ, chữ ký hàm, ghi chú `ListNode`/`TreeNode`, Lịch sử (`#/lich-su`), kết quả `"Compile Error"` (hiển thị thông báo lỗi `g++` đã cắt gọn + thời gian biên dịch), và prompt `dsa_review` (`server/prompts.js`) cho C++17.
  - Khi máy chưa có `g++`, giao diện hiển thị hướng dẫn cài đặt kèm lệnh `winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT` (có nút sao chép), nhắc mở lại terminal và Trạm học, nút **Kiểm tra lại g++** và **Mở Cài đặt**; không tự cài gì và không cộng lần nộp sai khi thiếu compiler.
  - Thêm mục **Đường dẫn g++** cùng nút **Lưu và kiểm tra g++** trong Cài đặt (`#/cai-dat`).
- **Dữ liệu C++ trong `data/dsa/problems.json`:**
  - Bổ sung trường `cpp` (`params`, `return`, `starter` theo chuẩn thống nhất `class Solution { public: ... };`, dùng `ListNode*`/`TreeNode*` cho danh sách liên kết và cây trong khi input/output JSON vẫn là mảng) cho toàn bộ 40 bài.
  - Bổ sung `solution_cpp` cho 15 bài đại diện phủ đủ 11 tag và mọi kiểu dữ liệu C++ (`two-sum`, `valid-anagram`, `group-anagrams`, `valid-palindrome`, `longest-unique-substring`, `decode-string`, `binary-search`, `reverse-linked-list`, `invert-binary-tree`, `level-order-tree`, `validate-bst`, `num-islands`, `coin-change`, `merge-intervals`, `last-stone-weight`).
- **Logic thuần & Runner C++ (`js/core.js`, `server/cpp-runner.js`, `server/server.js`):**
  - `js/core.js`: thêm phán quyết `'Compile Error'` trong `dsaVerdict` / `dsaEvaluateRun`, các hàm thuần xử lý/kiểm tra kiểu C++ (`dsaNormalizeCppType`, `dsaIsValidCppType`, `dsaCppParamDecl`, `dsaCppDefaultReturn`), và mở rộng `dsaStarterCode` cho `lang === 'cpp'`.
  - `server/cpp-runner.js`: tìm `g++` theo đúng 5 thứ tự ưu tiên (Cài đặt `gppPath` → `PATH` → `C:\msys64\ucrt64\bin\g++.exe` → `C:\msys64\mingw64\bin\g++.exe` → thư mục WinLibs trong `%LOCALAPPDATA%\Microsoft\WinGet\Packages`); sinh harness C++17 gồm parser JSON viết tay (số nguyên 64-bit/thực, bool, chuỗi có escape/UTF-8, mảng lồng nhau, null), `struct ListNode`/`TreeNode` kèm hàm dựng & đọc lại từ mảng (có chặn vòng lặp/quá số node), bắt `cout` có giới hạn dung lượng, và `main()` đọc toàn bộ test dạng mảng JSON từ `stdin`, bọc `try/catch` + đo thời gian cho từng test rồi in JSON kết quả; biên dịch MỘT lần bằng `g++ -std=c++17 -O2` trong thư mục tạm (timeout 20 giây), chạy MỘT lần cho mọi test (timeout 5 giây, giới hạn output 256 KB, tự thêm thư mục `g++` vào `PATH` để tìm DLL MinGW/WinLibs), cắt gọn lỗi biên dịch thành `"Compile Error"`, và dùng lại `Core.dsaEvaluateRun` để so sánh kết quả.
  - `server/server.js`: thêm `gppPath` vào `DEFAULT_SETTINGS` và `PUT /api/settings`, thêm `GET /api/dsa/cpp-status`, và định tuyến `lang === 'cpp'` trong `POST /api/dsa/run` sang `CppRunner.runCppDsa`.
- **Kiểm thử (`tests/cpp-runner.test.js`, `tests/dsa.test.js`, `tests/prompts.test.js`, `scripts/check-dsa.js`):**
  - Tạo `tests/cpp-runner.test.js`: kiểm tra helper C++ + `Compile Error`, thứ tự tìm `g++` (đủ 5 mức), sinh harness cho 3 bài (mảng `two-sum`, chuỗi `decode-string`, cây `invert-binary-tree`) kiểm đúng chữ ký hàm, kiểm schema C++ 40 bài + số lượng `solution_cpp`, và tự động biên dịch/chạy thật khi có `g++` (bỏ qua có in lý do nếu không có `g++`).
  - Cập nhật `tests/dsa.test.js` (`Compile Error` và `dsaStarterCode` C++), `tests/prompts.test.js` (`dsa_review` với `lang: 'cpp'`), và `scripts/check-dsa.js` (kiểm schema + sinh harness C++ cả 40 bài và chạy kiểm toàn bộ `solution_cpp` khi có `g++`).

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- Máy hiện chưa cài `g++` (người dùng tự chạy `winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT` rồi mở lại terminal và Trạm học; không tự cài).
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` (`node`), nên chưa thể chạy trực tiếp lệnh kiểm tra trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `js/core.js`, `js/app.js`, `server/cpp-runner.js`, `server/server.js`, `server/prompts.js`, `scripts/check-dsa.js`, `tests/cpp-runner.test.js`, `tests/dsa.test.js`, `tests/prompts.test.js`.
  - Chạy toàn bộ test trong `tests/`: `node tests/cpp-runner.test.js`, `node tests/dsa.test.js`, `node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/wordlists.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`, `node tests/roadmap.test.js`.
  - Chạy `node scripts/check-dsa.js` (kiểm cả JS và C++ nếu đã cài `g++`).
  - Thử trên trình duyệt trang `#/dsa/two-sum` (mặc định tab C++, hướng dẫn cài `g++` hoặc chạy thật nếu đã có `g++`, đổi sang JS/Python) và `#/cai-dat` (mục Đường dẫn `g++`).

## Cập nhật v2 — Đợt H (2026-11-28, chưa commit)
**Đã làm:**
- **Kế hoạch hằng ngày theo khối lượng kiến thức còn lại (`js/core.js`):**
  - Thêm `dailyPlan(today, ctx)` trả về mảng bước theo đúng thứ tự nên làm (`review`, `new`, `grammar`, `speaking`, `writing`, `thesis`, `job`), có đầy đủ `{ id, kind, label, target, progress, xp, href, group, detail, unit, minutes }`.
    - Từ đến hạn: `min(due, 60)` (0 từ thì bỏ bước); từ mới: `dailyNewWords` (mặc định 10), giảm một nửa làm tròn lên khi tồn > 100, tạm ngưng (bỏ bước + ghi lý do ở bước 1) khi tồn > 200.
    - Ngữ pháp: `clamp(ceil(số chủ điểm cần ôn / ngày còn tới toeicDate), 1, 3)`, qua hạn hoặc hết tồn là 1.
    - Speaking (`clamp(ceil(max(0, 30 - đã làm)/ngày còn), 1, 3)`, gợi ý dạng ít nhất theo thứ tự `s_q12, s_q57, s_q810, s_q11`) và Writing (`clamp(ceil(max(0, 20 - đã làm)/ngày còn), 1, 2)`, gợi ý `w_email` hoặc `w_essay` ít hơn); chỉ có khi track `toeic` bật và chưa qua `toeicDate`.
    - Khóa luận: `clamp(ceil(phút thiếu / (50 * ngày còn)), 1, 4)`, trỏ `#/khoa-luan`, bỏ khi đủ giờ / qua hạn / tắt track; phút tính riêng không cộng vào tổng phút học.
    - Bước `job`: `interview` và `dsa` luôn được chọn; `kotlin`, `project_rn`, `project_kt` chỉ vào kế hoạch khi `today >= ngày bắt đầu gợi ý` trong `data/roadmap.json` trừ khi bật `settings.earlyTracks`; ưu tiên loại nhiều lỗi trong `S.studyPlan`, không có lỗi thì xoay vòng theo ngày.
  - Thêm `planSummary(steps)`, `eligibleJobKinds`, `upgradeDayPlan(day, fresh)`, `albumStatusInfo(a)`; nối `makeQuests` → `dailyPlan` và đánh dấu `day.planV = 2`.
  - Cập nhật `applyEvent`: tách riêng `vocab` và `vocab_new` ở kế hoạch mới; ngày cũ chưa có `planV` và chưa có bước `vocab_new` vẫn gộp như trước. Luồng `#/tu-vung/hoc-moi` trong `js/app.js` gọi `progress('vocab_new', n)` (Lướt nhanh "Đã biết" không tính), 6 game ôn tập vẫn gọi `'vocab'`.
  - Cập nhật `rerollQuest` (1 lần/ngày): bước `job` đổi sang loại Đi làm hợp lệ kế tiếp; `speaking`/`writing` đổi dạng bài gợi ý; các bước khác thành `(bản nhẹ)` (giảm target một nửa, tối thiểu 1).
- **Sidebar chia theo mục tiêu & Route/trang mới (`js/app.js`, `css/app.css`):**
  - Nhóm sidebar thành: **Hôm nay** (`Kế hoạch hôm nay` kèm `x/y` bước), **TOEIC S&W · còn N ngày** (`Từ vựng`, `Ngữ pháp`, `Speaking`, `Writing`), **Khóa luận · còn N ngày** (`Phiên tập trung` `#/khoa-luan` kèm `x/y giờ`), **Đi làm Android / React Native** (`Phỏng vấn` giữ chấm báo buổi dở đợt F, `DSA`, `Kotlin & Android` `#/kotlin`, `Dự án` `#/du-an`), **Khác** (`Lộ trình`, `Lịch sử`, `Cài đặt`, `Lưu trữ ĐGNL`). Hàm `activeNavKey()` làm sáng đúng mục cả ở mọi trang con.
  - Thêm route `#/speaking`, `#/writing` (tái sử dụng `viewToeic` lọc đúng loại, Boss TOEIC thu nhỏ, lịch sử đúng loại; `#/toeic` vẫn hoạt động đủ hai loại), `#/khoa-luan` (chuyển Boss Khóa luận & đồng hồ 50 phút sang đây kèm tốc độ phiên/ngày, phiên hôm nay, ghi tay, danh sách phiên gần đây), `#/kotlin` (`viewRoadmapTrack('kotlin-android')`), và `#/du-an` (liệt kê 3 dự án, làm nổi dự án đang trong kế hoạch hôm nay).
- **Trang Hôm nay dựng lại & Thẻ "Hôm nay ở đây" (`js/app.js`, `css/app.css`):**
  - `viewToday` có lời chào, dòng tóm tắt số bước / tổng phút học + phiên khóa luận, MỘT nút chính **"Làm bước tiếp theo"** (xong hết hiện lời khen + gợi ý học thêm), danh sách bước đánh số kèm detail, tiến độ, phút ước tính, nhãn nhóm, nút Đi / Đổi việc; phía dưới thu gọn hàng chỉ số, khối mở/đóng "Ôn theo lỗi gần đây", Boss TOEIC nhỏ và Lộ trình nhỏ (không còn Boss Khóa luận).
  - Thêm hàm dùng chung `renderTodayHereCard` ở đầu các trang Từ vựng, Ngữ pháp, Speaking, Writing, Khóa luận, và có điều kiện cho Phỏng vấn / DSA / Kotlin / Dự án (chỉ hiện khi bước `job` hôm nay đúng loại đó).
  - Trang Từ vựng: tab **Đang ôn** là mặc định đứng trước với 6 game ôn tập ngay dưới; kho 153 album đặt trong khối thu gọn **Kho album** ở cuối tab Từ mới; sửa lỗi nhãn album nhập một phần (hiển thị `"đã học hết phần đã nhập (x/y)"` kèm nút **Nhập tiếp** thay vì `"đã học hết"`).
- **Cài đặt (`server/server.js`, `js/app.js`):**
  - Thêm `earlyTracks: false` vào `DEFAULT_SETTINGS` và xử lý kiểu boolean trong `PUT /api/settings`. Thêm checkbox **"Đưa vào kế hoạch ngay, không chờ ngày gợi ý"** cùng ghi chú trong Cài đặt; lưu cài đặt cập nhật kế hoạch hôm nay qua `upgradeDayPlan` vẫn giữ tiến độ.
- **Sửa 2 test hỏng từ trước & bổ sung test (`server/wordlists.js`, `server/prompts.js`, `tests/core.test.js`, `tests/wordlists.test.js`):**
  - `server/wordlists.js`: sửa `parseEtymologyCsv` kiểm đúng cột 0 (`Gốc từ`) và cột 2 (`Từ vựng`) thay vì gộp cả hàng, tránh khớp nhầm dòng tóm tắt `"⚡ GỐC TỪ = CHÌA KHÓA TỪ VỰNG"` khiến đọc thừa dòng tiêu đề cột thành 51 thay vì 50.
  - `server/prompts.js`: sửa `wordLearnPrompt` chỉ nhắc `Etymology Notebook` trong dòng hướng dẫn `mnemonic_vi` khi thực sự có gợi ý gốc từ (`etymology` không rỗng).
  - Cập nhật test nhiệm vụ cũ trong `tests/core.test.js` theo kế hoạch mới (thay test 4 ô cũ / ô `focus` bằng bộ test đầy đủ cho `dailyPlan`, `planSummary`, `applyEvent`, `upgradeDayPlan`, `rerollQuest`, `albumStatusInfo`) và thêm test CSV mẫu trong `tests/wordlists.test.js`.

**Chưa làm / Lưu ý kiểm tra:**
- Các đợt kiểm thử trình duyệt và chạy `node --check` / toàn bộ test trong `tests/` (xem kết quả kiểm tra bên dưới nếu lệnh `node` bị chặn quyền).

## Claude kiểm tra đợt F, G, H (2026-11-28 khoảng 10:00)
- Đợt H bị ngắt sau lượt đầu (20 phút) vì lúc đổi tài khoản Antigravity, `gemini-4-neon-xhigh` tạm báo "not recognized"; vòng lặp `run-H.sh` đã được dừng tay. Lượt đầu đã làm xong gần hết brief `.claude/jobs/neon/dot-H.md`.
- `node --check` mọi file đạt; 10 file test đều đạt, không còn dòng ✗ (đã sửa 2 test hỏng `wordlists` và `prompts`).
- Thử trên trình duyệt (cổng 8780, bản sao dữ liệu tạm):
  - Đợt F: phỏng vấn, chuyển trang rồi quay lại thì hiện "Buổi phỏng vấn đang dở"; Tiếp tục thì về đúng câu, giữ chữ đang gõ.
  - Đợt H: sidebar chia nhóm và sáng đúng mục ở trang con; mọi route mới chạy; không có lỗi JS; ở 375 px không trang nào tràn ngang. Ngày cũ chuyển sang kế hoạch mới giữ tiến độ. Chơi 3 thẻ Lật thẻ thì bước "Ôn từ" lên 3/60, bước "Từ mới" không đổi.
- Claude sửa thêm trong `js/core.js`: bước ôn từ trỏ thẳng `#/tu-vung/lat-the`, bước ngữ pháp trỏ thẳng chủ điểm đầu tiên; `upgradeDayPlan` giữ việc Đi làm đã xong của ngày cũ (ví dụ phỏng vấn) thay vì đổi sang loại mới; thêm test.
- Chưa thử: DSA bằng C++ (máy chưa có g++), Speaking với micro thật, đổi Cài đặt "Đưa vào kế hoạch ngay" trên giao diện.

## Cập nhật v2 — Đợt I (2026-11-28, chưa commit)
**Đã làm:**
- **Bộ ảnh TOEIC CC0 (`data/toeic-images/images.json`, `js/core.js`, `js/app.js`, `css/app.css`):**
  - Nạp `data/toeic-images/images.json` (32 ảnh CC0 StockSnap sẵn trên máy, không tải thêm từ mạng) khi khởi động; hiển thị dòng nguồn `"Ảnh: <creator> · StockSnap (CC0)"` link tới `source.page` dưới mỗi ảnh (có làm sạch tên tác giả mã hóa `%20`/`%u0103`).
  - Hàm thuần trong `js/core.js`: `recordRecentImages` (lưu tối đa 20 id vào `S.imgRecent`), `pickToeicImages` (ưu tiên ảnh chưa dùng gần đây, có `speakOnly`, `requirePairs`, `excludeIds`), `buildSpeakingQ34Item`, `buildWritingQ15Item`.
- **Speaking Q3–4 — Mô tả tranh (`s_q34`, `js/app.js`, `server/prompts.js`):**
  - Chọn 2 ảnh `speak = true` trên máy, không cần AI soạn đề; mỗi ảnh chuẩn bị 45 giây rồi nói 30 giây, ảnh hiện suốt cả hai giai đoạn và ở màn xem lại / lịch sử.
  - Ghi âm WebM + nhận giọng nói như các dạng Speaking khác; chấm bằng `grade_speaking` (thêm `s_q34` vào `SPEAK_KIND`, thang 0–3 mỗi câu, chấm theo tiêu chí ETS dựa trên `desc_en`, `better_answer` là bài mẫu 30 giây viết từ `desc_en`).
- **Writing Q1–5 — Viết câu theo tranh (`w_q15`, `js/core.js`, `js/app.js`, `server/prompts.js`):**
  - Chọn 5 ảnh trên máy, mỗi ảnh 1 cặp từ ngẫu nhiên từ `word_pairs`; tổng thời gian 8 phút theo giờ thật, lưu nháp bền vào `S.writeDraft.w_q15` (mảng 5 câu) hỗ trợ khôi phục/tự nộp khi hết giờ như `w_email`/`w_essay`.
  - Kiểm tra trên máy trước khi nộp (`tokenizeEnWords`, `expandWordForms`, `matchRequiredWord`, `checkWordPair`, `checkWritingQ15`): hỗ trợ đổi dạng từ (quy tắc + bất quy tắc) và cụm nhiều chữ liên tiếp (`next to`, `look at`, `shake hands`, ...); hiện trạng thái từng từ khi gõ và cảnh báo trước khi nộp nếu thiếu nhưng vẫn cho nộp.
  - Chấm bằng `grade_writing` (`kind: 'w_q15'`, mỗi câu 0–3 theo tiêu chí ETS dựa trên `desc_en`), trả kết quả từng câu: điểm, lỗi, câu đã sửa và câu mẫu kèm nút nghe.
- **Gắn vào web & kế hoạch hằng ngày (`js/core.js`, `js/app.js`):**
  - Gắn `s_q34` và `w_q15` vào `TASK_INFO`, `#/speaking`, `#/writing`, `#/toeic`, `scoreOf`/`attemptRawScore`, `renderResult`, `showAttempt` (hiện lại ảnh), `toeicReadiness` và Boss TOEIC. Bỏ hoàn toàn dòng "Sắp có" trên các trang TOEIC.
  - Cập nhật `dailyPlan` và `rerollQuest` gợi ý cả `s_q34` (Speaking) và `w_q15` (Writing, 8 phút).
- **Thi thử TOEIC S&W đầy đủ (`#/thi-thu`, `js/core.js`, `js/app.js`, `server/server.js`, `css/app.css`):**
  - Thêm mục **Thi thử** vào nhóm TOEIC S&W trên sidebar (hiện chấm báo `.nav-dot` khi có `S.mockActive`).
  - Cho chọn 3 chế độ: Cả bài (Speaking rồi Writing), Chỉ Speaking (~20p, Q1 → Q2 → Q3–4 → Q5–7 → Q8–10 → Q11), Chỉ Writing (~60p, Q1–5 8p → Q6 10p → Q7 10p → Q8 30p). Chuẩn bị trước toàn bộ đề thiếu từ kho AI (`GET /api/buffer/take?wait=1` đã bổ sung soạn bù khi kho thiếu số lượng `n`) kèm tiến độ `"Đang chuẩn bị đề"`, tránh chờ AI giữa chừng.
  - Không chấm và không hiện kết quả trong lúc thi; tự chuyển phần khi hết giờ Writing; lưu tiến độ bền vào `S.mockActive` sau mỗi câu (`mockCreateActive`, `mockNormalizeActive`, `mockCompleteSpeakingPart`, `mockStartWritingSection`, `mockUpdateWritingAnswer`, `mockWritingSectionStatus`, `mockCompleteWritingSection`) để rời trang/tải lại vẫn làm tiếp đúng câu đang dở (câu Speaking đang ghi âm dở làm lại câu đó).
  - Nộp xong chấm tuần tự từng phần kèm tiến độ `"Đang chấm x/y"`, lưu bản thi thử vào `S.mocks` (hiển thị trong Lịch sử) và lưu từng phần con thành bài làm thường trong `S.attempts` (tính đủ vào Boss TOEIC và nhiệm vụ ngày).
  - Quy đổi điểm ước lượng 0–200 (nội suy tuyến tính tỉ lệ điểm thô, làm tròn bội số 10 qua `toeicEstimateScale`, ghi rõ **"ước lượng, không phải điểm ETS chính thức"**), kèm cài đặt `toeicTarget` (mặc định 130 Speaking / 130 Writing trong `server/server.js` & `#/cai-dat`) và hiển thị khoảng cách tới mục tiêu (`toeicTargetGap`, `latestMockEstimates`) ở kết quả thi thử và Boss TOEIC.
  - Giữ nguyên cơ chế lưu có số phiên bản (`SYNC`, `putRes`, `markStale`, `revs`): mọi thao tác ghi `S` đều đi qua `save()`.
- **Chỉnh lộ trình Kotlin theo hướng học kiến thức intern/fresher (`js/app.js`, `css/app.css`, `data/roadmap.json`, `data/cards/cards.json`):**
  - Bỏ hẳn `renderJdkInstallGuide()` ("Hướng dẫn cài JDK 17 và kotlinc trên Windows") cùng mọi gợi ý cài JDK/kotlinc; giữ bài tập viết code cho `kotlin_review` và giữ link `play.kotlinlang.org` kèm ghi chú rõ không bắt buộc.
  - Trang DSA (`#/dsa/<id>`): bỏ nút bị khóa `"Kotlin (chưa có compiler)"`.
  - Bổ sung 4 module vào `kotlin-android` trong `data/roadmap.json` (giữ nguyên toàn bộ 12 `id` cũ, đánh lại số thứ tự 1–16): `#6 kt-m13-android-fundamentals` (ngay sau Coroutines), `#7 kt-m14-views-recyclerview` (ngay trước Compose), `#13 kt-m15-background-system` (sau Retrofit), `#16 kt-m16-interview-prep` (cuối cùng).
  - Thêm 15 thẻ `track: "android"` mới vào `data/cards/cards.json` (`verified: "2026-11-28"`, nguồn chính thức `developer.android.com` và `git-scm.com`), gắn đầy đủ vào `cardIds` của 4 module mới.
- **Test mới/cập nhật (`tests/core.test.js`, `tests/prompts.test.js`, `tests/roadmap.test.js`):**
  - Bổ sung test cho chọn ảnh/tránh lặp, so khớp 2 từ `w_q15`, nháp 8 phút `w_q15`, quy đổi điểm 0–200 & mục tiêu, trạng thái thi thử dở & tổng hợp điểm, `dailyPlan`/`rerollQuest` có `s_q34`/`w_q15`, prompt `grade_speaking` (`s_q34`) & `grade_writing` (`w_q15`), và cấu trúc 16 module + 15 thẻ Android mới trong `roadmap.test.js`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` khi gọi `node` (`permission check failed for unsandboxed "node --check js/core.js"`), nên chưa chạy được lệnh trực tiếp trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `js/core.js`, `js/app.js`, `server/prompts.js`, `server/server.js`, `tests/core.test.js`, `tests/prompts.test.js`, `tests/roadmap.test.js`.
  - Chạy toàn bộ test trong `tests/`: `node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/roadmap.test.js`, `node tests/sync.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/dsa.test.js`, `node tests/cpp-runner.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`, và `node scripts/check-content.js`.
  - Thử trên trình duyệt (dùng `TRAM_USER_DIR` tạm và cổng khác 8777): Speaking Q3–4, Writing Q1–5 (nháp 8 phút + cảnh báo 2 từ), Thi thử `#/thi-thu` (chuẩn bị đề, tạm dừng/tải lại làm tiếp, chấm lần lượt, điểm ước lượng & mục tiêu), Cài đặt `toeicTarget`, và trang Kotlin 16 module / DSA.

## Cập nhật v2 — Đợt J (2026-11-28, chưa commit)
**Đã làm:**
- **Module thuần `server/content.js` & dùng chung kiểm schema (`scripts/check-content.js`, `scripts/build-grammar.js`, `js/core.js`):**
  - Tạo `server/content.js` quản lý 5 loại nội dung tĩnh với đường dẫn cố định trong code (không bao giờ nhận đường dẫn từ client): `card` (`data/cards/cards.json`), `milestone` (`data/roadmap.json`), `grammar` (`data/grammar/topics.json`), `image` (`data/toeic-images/images.json`, chỉ cho sửa `desc_en`, `word_pairs`), `dsa` (`data/dsa/problems.json`, chỉ cho sửa `title`, `statement`, `constraints`, `hints`; chặn tuyệt đối sửa `tests`, `solution_*`, `fn`, `params`, `types`, `compare`, `cpp`).
  - `validateItem` / `validateDocument` dùng chung giữa `server/content.js` và `scripts/check-content.js` (script CLI giữ nguyên cách chạy và `--stale`).
  - `getItem`, `applyItem`, `undoLogEntry`, `readContentLog`: giữ nguyên `id`, thứ tự phần tử và thụt lề gốc (1 dấu cách với `images.json`, 2 dấu cách với các file khác), ghi nguyên tử (file tạm rồi `renameSync`), kiểm hash chống ghi đè (`409`), tự đặt `verified = hôm nay` cho `card` và `edited = hôm nay` cho `grammar`, sao lưu bản cũ vào `<userDir>/content-history/<thời-điểm>-<kind>-<id>.json` và ghi nhật ký `<userDir>/content-log.json`.
  - Cập nhật `scripts/build-grammar.js` (`preserveEditedTopics`, tham số `existingDoc` cho `buildFromCsv`): khi chạy lại sẽ tự giữ các chủ điểm có trường `edited` (ngày `YYYY-MM-DD`) thay vì ghi đè từ CSV.
  - Thêm `contentValuesEqual` và `contentDiffFields` vào `js/core.js` để so sánh từng trường khi hiển thị diff.
- **Task AI `content_fix` (`server/prompts.js`) & API (`server/server.js`):**
  - Thêm `TASKS.content_fix` (`tier: 'strong'`) nhận `kind`, `item` (với DSA tự lược `tests`/`solution_*` khỏi prompt để gọn dưới 26.000 ký tự), `note` (tối đa 4.000 ký tự), `today`; trả `{ verdict: 'update' | 'no_change' | 'need_info', item, changes_vi, sources, reason_vi }` và validate chặt qua `Content.mergeAndCheckUpdate` + kiểm `id` không đổi và link nguồn `https://`.
  - Thêm 5 endpoint trong `server/server.js`: `POST /api/content/propose`, `POST /api/content/apply`, `POST /api/content/undo`, `GET /api/content/log`, `POST /api/buffer/drop` (xóa mục trong kho buffer, đưa `topic` vào `recent`, gọi `refill`, và ghi dòng `type: 'dropped'` vào `data/user/reports.json`). Tự làm mới cache `grammarTopics` và `dsaCatalogCache` trên server sau mỗi lần apply/undo; giữ nguyên hoàn toàn cơ chế đồng bộ có số phiên bản (`revs`/`SYNC`).
- **Giao diện (`js/app.js`, `css/app.css`):**
  - Khung dùng chung **Báo lỗi thời** (`openOutdatedModal` + ủy quyền sự kiện `initOutdatedDelegate`): ô ghi chú 4.000 ký tự, nút **Nhờ AI sửa**, hiển thị bản hiện tại và bản mới cạnh nhau có tô màu từng trường thay đổi kèm `changes_vi` và nguồn chính thức, nút **Áp dụng** / **Sửa lại ghi chú** / **Hủy**; hỗ trợ luồng `need_info` / `no_change` (hiện `reason_vi` và cho bổ sung ghi chú gửi lại). Áp dụng xong tự tải lại dữ liệu tương ứng trong bộ nhớ, vẽ lại trang, bỏ nhãn "cần kiểm lại" ở thẻ vừa sửa, và hiện toast nhắc nhờ chatbot commit.
  - Gắn nút **Báo lỗi thời** ở: từng thẻ trong danh sách thẻ ở Phòng phỏng vấn, popup xem nhanh thẻ ở Lộ trình, thẻ nhận xét sau mỗi câu phỏng vấn và tổng kết buổi phỏng vấn, trang module Kotlin và từng mốc dự án / mục tiêu trong Lộ trình, trang chủ điểm ngữ pháp (kèm badge `đã sửa`), trang làm bài DSA, và dòng nguồn ảnh ở Speaking Q3–4 & Writing Q1–5.
  - Gắn nút **Bỏ câu này** (`/api/buffer/drop` + ghi `reports.json` loại `dropped`) ở: đề TOEIC AI trước khi bấm bắt đầu (`w_email`, `w_essay`, `s_q12`, `s_q57`, `s_q810`, `s_q11`), câu Đấu nhanh AI, câu Sửa lỗi 60 giây AI, và câu đoán kết quả code Kotlin AI. Giữ nguyên mọi nút **Báo sai** hiện có.
  - Trang Cài đặt (`#/cai-dat`): thêm mục **Nội dung đã sửa** liệt kê `content-log` kèm nút **Hoàn tác** từng dòng.
- **Tài liệu & Test:**
  - Cập nhật mục **Sửa trong web** trong `docs/sua-noi-dung-loi-thoi.md`.
  - Tạo `tests/content.test.js` (dùng thư mục tạm, không đụng `data/` thật) và bổ sung test trong `tests/prompts.test.js`, `tests/grammar.test.js`, `tests/core.test.js`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` khi gọi `node` (`permission check failed for unsandboxed "node scripts/check-content.js"`), nên chưa thể chạy trực tiếp lệnh kiểm tra trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `server/content.js`, `server/prompts.js`, `server/server.js`, `scripts/check-content.js`, `scripts/build-grammar.js`, `js/core.js`, `js/app.js`, `tests/content.test.js`, `tests/prompts.test.js`, `tests/grammar.test.js`, `tests/core.test.js`.
  - Chạy toàn bộ test trong `tests/` (xem từng dòng `✗`): `node tests/content.test.js`, `node tests/prompts.test.js`, `node tests/grammar.test.js`, `node tests/core.test.js`, `node tests/roadmap.test.js`, `node tests/sync.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/dsa.test.js`, `node tests/cpp-runner.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`.
  - Chạy `node scripts/check-content.js` (và `node scripts/check-content.js --stale`).
  - Thử trên trình duyệt (dùng `TRAM_USER_DIR` tạm và cổng khác 8777): bấm **Báo lỗi thời** trên thẻ/mốc/ngữ pháp/ảnh/DSA, kiểm tra diff 2 cột + chế độ tối + di động 375px, bấm **Áp dụng** → kiểm tra toast, `content-history/`, `content-log.json`, và **Hoàn tác** trong Cài đặt; bấm **Bỏ câu này** trên đề TOEIC / Đấu nhanh / Sửa lỗi 60 giây / Đoán code Kotlin và kiểm tra `reports.json` có dòng `type: "dropped"`.

## Cập nhật v2 — Đợt K (2026-11-28, chưa commit)
**Đã làm:**
- **Logic thuần đồng hồ tập trung & giờ nghỉ (`js/core.js`, `tests/core.test.js`):**
  - Mở rộng `S.thesisRun = { start, min, pausedAt|null, pausedMs }` và thêm `S.breakRun = { start, min }` (mặc định nghỉ 10 phút sau phiên 50 phút).
  - Thêm các hàm thuần không đột biến đầu vào: `FOCUS_MIN_CREDIT` (25), `FOCUS_DEFAULT_MIN` (50), `BREAK_DEFAULT_MIN` (10), `focusIsPaused`, `focusElapsedMs`, `focusElapsedMin`, `focusLeft`, `focusPause`, `focusResume`, `focusAddMinutes`, `breakLeft`. Phiên cũ thiếu `pausedAt`/`pausedMs` vẫn chạy đúng; ngưỡng 25 phút chỉ tính thời gian thực sự tập trung, không tính lúc tạm dừng.
  - Bổ sung bộ test Đợt K trong `tests/core.test.js` kiểm tra tạm dừng nhiều lần, cộng phút (+5p cả khi chạy và khi tạm dừng), phiên cũ thiếu `pausedMs`, ngưỡng 25 phút loại thời gian tạm dừng, và `breakLeft`.
- **Cài đặt tự mở đồng hồ nổi (`server/server.js`, `js/app.js`):**
  - Thêm `autoPipFocus: true` vào `DEFAULT_SETTINGS` trong `server/server.js` (mặc định bật, xử lý boolean trong `PUT /api/settings`).
  - Thêm checkbox **"Tự mở đồng hồ nổi khi bắt đầu phiên"** trong Cài đặt (`#/cai-dat`); bấm **Bắt đầu phiên 50 phút** sẽ mở luôn cửa sổ nổi PiP trong cùng thao tác bấm (trừ khi tắt tùy chọn này).
- **Cửa sổ nổi Document Picture-in-Picture & đồng bộ giao diện (`js/app.js`, `css/app.css`, `js/icons.js`):**
  - Thêm icon Lucide `pause`, `picture-in-picture-2`, `coffee` vào `js/icons.js`.
  - Gắn nút **Đồng hồ nổi** (`data-pip-toggle`, bấm để bật/tắt) ở 3 chỗ: trang `#/khoa-luan` (cạnh đồng hồ và thẻ Hôm nay ở đây), pill đồng hồ trên topbar khi có phiên tập trung hoặc giờ nghỉ đang chạy, và bước Khóa luận ở trang Hôm nay khi đang chạy phiên / đang nghỉ.
  - Mở cửa sổ PiP bằng `window.documentPictureInPicture.requestWindow({ width: 340, height: 240 })`, chép `meta viewport` và `<link>` trỏ tới URL tuyệt đối của `vendor/fonts/fonts.css`, `css/style.css`, `css/app.css`, đặt `data-theme` khớp trang chính (đổi theme ở trang chính tự đồng bộ sang PiP), tiêu đề `"Trạm học — Đồng hồ nổi"`. Có toast giải thích rõ khi không phải kết nối bảo mật hoặc trình duyệt không hỗ trợ (nhắc dùng Chrome/Edge 116 trở lên).
  - Hàm vẽ dùng chung `renderPip` + `updatePipTick` cập nhật mỗi giây từ vòng `setInterval` sẵn có (không tạo vòng mới trong PiP): nhãn `"Khóa luận · phiên X phút"`, bộ đếm phiên hôm nay `x/y` lấy từ kế hoạch hôm nay, thời gian `mm:ss` cỡ lớn kèm vòng tròn tiến độ SVG theo màu nhấn (`--accent` khi tập trung, `--warn` khi tạm dừng, `--ok` khi nghỉ), các nút **Tạm dừng / Tiếp tục**, **+5 phút**, **Dừng sớm** (xác nhận ngay trong PiP nếu dưới 25 phút thực tập trung), nút nhỏ mở lại tab Trạm học (`window.opener.focus()` / `window.focus()`), làm mờ số và ghi `"Đang tạm dừng"` khi tạm dừng.
  - Khi hết phiên: phát bíp và thông báo như cũ, PiP chuyển sang màn **"Xong phiên! +XP"** với 2 nút **Nghỉ 10 phút** (chạy `S.breakRun`, đếm ngược giờ nghỉ rồi bíp và hiện **"Hết giờ nghỉ"** + **Bắt đầu phiên tiếp**) và **Để sau** (đóng PiP).
  - Bố cục PiP co giãn: chiều cao dưới 160 px tự thu gọn thành một hàng (giờ + nút tạm dừng + nút mở tab chính); cao hơn hiện đầy đủ.
  - Trang `#/khoa-luan`: cập nhật hiện nút **Tạm dừng / Tiếp tục**, **+5 phút**, **Đồng hồ nổi**, **Dừng sớm**, số phút thực tập trung, và đếm ngược giờ nghỉ giữa phiên khi `S.breakRun` đang chạy. Giữ nguyên cơ chế lưu có số phiên bản (`SYNC`/`putRes`); mọi thay đổi `S` đều đi qua `save()`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` khi gọi `node` (`permission check failed for unsandboxed "node --check js/core.js"`), nên chưa chạy được lệnh kiểm tra trực tiếp trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `js/core.js`, `js/icons.js`, `js/app.js`, `server/server.js`, `tests/core.test.js`.
  - Chạy toàn bộ test trong `tests/` (xem từng dòng `✗`): `node tests/core.test.js`, `node tests/sync.test.js`, `node tests/content.test.js`, `node tests/prompts.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/dsa.test.js`, `node tests/cpp-runner.test.js`, `node tests/project.test.js`, `node tests/roadmap.test.js`, `node tests/recordings.test.js`.
  - Chạy `node scripts/check-content.js`.
  - Thử trên Chrome/Edge 116+ (dùng `TRAM_USER_DIR` tạm và cổng khác 8777): bắt đầu phiên 50 phút tự mở PiP, kiểm tra Tạm dừng / Tiếp tục / +5 phút / Dừng sớm (< 25p và ≥ 25p), kéo nhỏ cửa sổ PiP dưới 160 px, đổi sáng/tối, bấm nút quay lại tab chính, luồng hết phiên → Nghỉ 10 phút → Hết giờ nghỉ → Bắt đầu phiên tiếp, tắt ô "Tự mở đồng hồ nổi khi bắt đầu phiên" trong Cài đặt và tải lại trang khi phiên đang chạy/tạm dừng.

## Cập nhật v2 — Đợt L (2026-11-28, chưa commit)
**Đã làm:**
- **Bàn luận thêm & chấm lại câu sau khi AI chấm ngữ pháp (`server/prompts.js`, `js/core.js`, `js/app.js`, `css/app.css`):**
  - Thêm task `grammar_discuss` (`tier: 'fast'`, có `validate` trả `{ reply, follow_hint }`) trong `server/prompts.js`, theo mẫu `interview_discuss`: nhận chủ điểm ngữ pháp (`topic`) hoặc từ vựng Đặt câu (`word`), thông tin câu hỏi, câu người dùng viết, kết quả chấm (`ok`, `used_structure`, `fixed`, `why_vi`, `better`) và lịch sử bàn luận trước đó; trả lời tiếng Việt ngắn gọn có ví dụ tiếng Anh, phân biệt rõ lỗi ngữ pháp / độ tự nhiên / lệch ý đề, và thừa nhận thẳng nếu người dùng phản biện có lý.
  - Thêm các hàm thuần trong `js/core.js`: `grammarVerdictInfo` (tách rõ trạng thái `used_structure === true && ok === false` thành `"Đúng cấu trúc · chưa khớp ý đề"` màu cảnh báo `.explain.warn` thay vì chỉ `"Chưa đúng rồi"`), `grammarSanitizeDiscuss` và `grammarBuildSessionRecord`.
  - Cập nhật trang chủ điểm Ngữ pháp (`viewGrammarTopic` trong `js/app.js`): dưới thẻ kết quả của mọi câu có AI chấm (`write` và `rewrite` chấm bằng `grammar_check`) hiện nút **Chấm lại câu đã sửa** (gửi `grammar_check` ngay trong khung, không đổi điểm câu đầu và không tính lại Leitner, ghi rõ `"Chấm lại lần N · không đổi điểm"`) và khung **Bàn luận thêm** (`renderSentenceDiscussBox`) có chip hỏi nhanh (`"Vì sao câu mình sai?"`, `"Cho thêm 2 ví dụ"`, `"Viết lại câu của mình cho đúng ý đề"`, thêm `"Chỗ này sai hẳn hay chỉ kém tự nhiên?"` khi đúng cấu trúc nhưng lệch ý đề), ô nhập tự do (`Ctrl+Enter`), gợi ý `follow_hint` bấm được, giữ hội thoại khi báo lỗi để bấm **Hỏi lại AI** không bị trùng tin.
  - Lưu kết quả các lượt luyện ngữ pháp kèm các lần chấm lại và hội thoại bàn luận vào `S.grammarSessions` (giữ tối đa 50 phiên gần nhất, đi qua `save()` giữ nguyên `SYNC`/`putRes`), hiển thị lại ở màn tổng kết 5 câu, mục **Lần luyện gần đây** ngay trên trang chủ điểm, và mục **Ngữ pháp** trong Lịch sử (`#/lich-su`).
  - Gắn thêm khung **Bàn luận thêm** gọn tương tự (dùng `grammar_discuss` với `word`) dưới thẻ kết quả ở game **Đặt câu** phần Từ vựng (`gameSentence`), không đổi điểm/Leitner, xem lại được hội thoại ở màn tổng kết lượt.
- **Route động "việc tiếp theo" cho kế hoạch hôm nay (`js/core.js`, `js/app.js`):**
  - Thêm các hàm thuần trong `js/core.js`: `countToeicAttempts`, `nextSpeakingKind`, `nextWritingKind`, `nextGrammarDueList` (lọc `grammarDueList` bỏ các chủ điểm có `state.last === today`), `nextGrammarTopic`, `resolveNextRoute`, `planStepDetail` (tính lại dòng mô tả chi tiết mỗi lần vẽ), và `migrateDayPlanRoutes` (tự chuyển `href` cố định của kế hoạch `planV: 2` đã lưu sang route động mà không đổi tiến độ, vẫn tôn trọng bước Speaking/Writing đã đổi dạng).
  - Thêm 3 route trung gian trong `route()` (`js/app.js`): `#/ngu-phap/tiep-theo`, `#/speaking/tiep-theo`, `#/writing/tiep-theo`, tính mục kế tiếp ngay lúc bấm và điều hướng bằng `location.replace(...)` để nút Back không quay lại route trung gian; hết chủ điểm ngữ pháp cần ôn hôm nay thì về `#/ngu-phap`.
  - Cập nhật `dailyPlan`, `upgradeDayPlan`, `rerollQuest`, `ensureDay`, `viewToday` (tính lại `liveDetail` bằng `planStepDetail`), thẻ **Hôm nay ở đây** ở Ngữ pháp / Speaking / Writing (`renderTodayHereCard` dùng `nextGrammarDueList` bỏ chủ điểm đã luyện hôm nay), `viewToeic` (gợi ý dạng làm ít nhất theo thời điểm hiện tại), và thêm nút **Chủ điểm tiếp theo** trên màn tổng kết luyện ngữ pháp.
- **Test (`tests/core.test.js`, `tests/prompts.test.js`):**
  - Cập nhật test `dailyPlan` theo 3 route động mới; bổ sung bộ test Đợt L trong `tests/core.test.js` (luyện xong chủ điểm A → bước tiếp theo là B kể cả khi sai chủ điểm ưu tiên, hết chủ điểm hôm nay về `#/ngu-phap`, sang ngày mới quay lại; `nextSpeakingKind`/`nextWritingKind`; `planStepDetail` động; `migrateDayPlanRoutes` giữ tiến độ và tôn trọng bước đã đổi dạng; `grammarVerdictInfo`; `grammarBuildSessionRecord`) và test `grammar_discuss` trong `tests/prompts.test.js`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này tiếp tục bị từ chối quyền `run_command` khi gọi `node` (`permission check failed for unsandboxed "node tests/core.test.js"`), nên chưa thể chạy trực tiếp lệnh kiểm tra trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `server/prompts.js`, `js/core.js`, `js/app.js`, `tests/core.test.js`, `tests/prompts.test.js`.
  - Chạy toàn bộ test trong `tests/` (xem từng dòng `✗`): `node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/grammar.test.js`, `node tests/sync.test.js`, `node tests/content.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/dsa.test.js`, `node tests/cpp-runner.test.js`, `node tests/project.test.js`, `node tests/roadmap.test.js`, `node tests/recordings.test.js`.
  - Chạy `node scripts/check-content.js`.
  - Thử trên trình duyệt (dùng `TRAM_USER_DIR` tạm và cổng khác 8777):
    1. Luyện 5 câu ở một chủ điểm Ngữ pháp: ở câu tự viết (hoặc viết lại AI chấm), kiểm tra trạng thái `"Đúng cấu trúc · chưa khớp ý đề"`, thử bấm chip / nhập tự do / bấm `follow_hint` trong **Bàn luận thêm**, thử **Chấm lại câu đã sửa** (xác nhận điểm câu và Leitner không đổi), hoàn thành 5 câu → xác nhận hội thoại được lưu ở màn tổng kết, mục **Lần luyện gần đây** và trang `#/lich-su`.
    2. Sau khi luyện xong chủ điểm A (khi kế hoạch yêu cầu 2 chủ điểm ngữ pháp), quay lại trang Hôm nay: dòng detail đổi sang `tiếp theo: <chủ điểm B>`, bấm bước Ngữ pháp (`#/ngu-phap/tiep-theo`) mở thẳng chủ điểm B, bấm nút Back không bị kẹt ở route trung gian; mở `#/ngu-phap` kiểm tra thẻ **Hôm nay ở đây** đã bỏ chủ điểm A; kiểm tra tương tự với Speaking/Writing và kế hoạch cũ `planV: 2` có `href` cố định.
    3. Thử game **Đặt câu** ở Từ vựng: chấm 1 câu bằng AI, hỏi thêm trong **Bàn luận thêm**, kiểm tra tổng kết lượt có xem lại được hội thoại.

## Cập nhật v2 — Đợt M (2026-11-28, chưa commit)
**Đã làm:**
- **Ô code DSA tô màu, kiểm lỗi khi gõ & chẩn đoán kết quả (`index.html`, `js/core.js`, `js/app.js`, `css/app.css`):**
  - Nạp `js/code-editor.js` trước `js/app.js` trong `index.html`; gắn `CodeEditor.mount(textarea, { lang, lint })` (gọi `POST /api/lint`) vào trang làm bài `#/dsa/<id>`, gọi `setLang` khi đổi ngôn ngữ, `refresh()` sau các thao tác sửa `textarea.value` bằng code (Tab, Shift+Tab, Enter tự thụt dòng, Code mẫu), `destroy()` khi rời trang/trước khi gắn lại; giữ nguyên toàn bộ phím tắt sẵn có (`Tab`, `Shift+Tab`, tự thụt dòng `Enter`, `Ctrl+Enter`, `Ctrl+Shift+Enter`) không gắn trùng.
  - Thêm hàm thuần `dsaErrorDiagnostics(result, lang)` trong `js/core.js`: trích đúng dòng/cột lỗi từ C++ Compile Error (`solution.cpp:<dòng>:<cột>: error|warning: ...`, bỏ `note:` và `harness_main.cpp`), Python và JavaScript (`<Loại lỗi> (dòng N): ...` từ cả `result.error` và `results[i].error`), rồi gọi `editor.setDiagnostics(...)` sau khi Chạy/Nộp để gạch đỏ đúng dòng lỗi.
  - Thêm hàm thuần `dsaDiffDetail(expected, actual)` & `dsaDiffHint(expected, actual)` trong `js/core.js`: chỉ ra chỗ lệch đầu tiên cho mảng khác độ dài, khác ở `[i]`, mảng 2 chiều `[i][j]`, chuỗi (ký tự lệch đầu tiên / thiếu / thừa / rỗng), `true`/`false`, `null`/`undefined`/khác kiểu; hiển thị dòng gọi ý nổi bật trên khung Mong đợi / Nhận được và tô màu phần tử/ký tự lệch trong cả hai khung.
  - Tab test đổi màu rõ theo kết quả (xanh đạt, đỏ sai, vàng quá giờ), tự mở sẵn test sai đầu tiên; các lỗi chung & lỗi từng test hiện trong khung đỏ/vàng có tiêu đề tiếng Việt rõ ràng (`"Lỗi biên dịch"`, `"Lỗi khi chạy test #N"`, `"Quá thời gian"`, `"Chương trình gặp sự cố khi chạy (Crash)"`).
- **Trang Khóa luận `#/khoa-luan` đọc từ Google Sheet kế hoạch & repo KLTN (`js/core.js`, `js/app.js`, `css/app.css`):**
  - Giữ nguyên đồng hồ phiên tập trung 50 phút và cửa sổ nổi PiP của đợt K; gắn thêm `{ step, stepTitle }` vào `S.thesisRun` (và lưu `step`/`stepTitle` vào `S.thesis` khi xong phiên), hiển thị tên bước đang làm ngay trên trang và trong cửa sổ PiP (tự ẩn khi PiP thu gọn dưới 160 px), giữ bước xuyên qua giờ nghỉ giữa phiên.
  - Đọc `GET /api/thesis` (`?refresh=1` khi bấm **Đọc lại sheet**) ở chế độ chỉ đọc; dựng đủ các phần: đầu trang tiến độ `"X/Y việc (Z%)"`, thanh tiến độ theo tháng (`summary.byMonth`), dòng ước tính `"còn ~X giờ / Y ngày ≈ Z giờ/ngày"` (ghi rõ là ước tính theo việc con còn lại), nút **Đọc lại sheet**, **Mở sheet**, giờ đọc gần nhất và banner vàng khi có `warning`; mục **Làm tiếp** (`next`, ưu tiên bước trễ hạn gắn nhãn `"Trễ hạn"` kèm nút **Bắt đầu phiên 50 phút cho bước này**); mục **Trễ hạn** (`summary.overdue` có hạn kết thúc & việc con còn lại); mục **Bước đang làm** (`summary.inProgress` có mục đích, Bàn giao, Xong khi, danh sách việc con kèm dấu tích/ngày xong/ghi chú, tổng phút thực tế cạnh giờ dự kiến và link **Mở trong VS Code** `vscode://file/...:<dòng>`); **Mốc với CBHD** (dòng thời gian 7 mốc, nổi bật `summary.nextMilestone`, tô đỏ mốc trễ); **Repo KLTN** (8 commit gần nhất & số chữ + ngày sửa từng chương trong `luan_van/`); **Toàn bộ bước theo tháng** (khối thu gọn `<details>`).
  - Thêm các hàm thuần trong `js/core.js`: `thesisIsDoneStatus`, `thesisMinutesByStep`, `thesisVscodeUrl`, `thesisNormalizeSummary`.
- **Kế hoạch hôm nay theo sheet & Cài đặt mới (`server/server.js`, `js/core.js`, `js/app.js`):**
  - Cập nhật `dailyPlan` và `planStepDetail` nhận `ctx.thesisSummary` (lưu gọn trong `S.thesisSummary` mỗi lần đọc sheet): tính số phiên = `kẹp(ceil(hoursPerDay * 60 / 50), 1, settings.thesisMaxSessions)`, quay về `thesisTargetHours` khi chưa có dữ liệu sheet; `detail` ghi `"Sheet: còn ~X giờ / Y ngày ≈ Z giờ/ngày · mức trần N phiên"` kèm việc làm tiếp đầu tiên (`next[0]`), `href: '#/khoa-luan'`.
  - Thêm `thesisMaxSessions` (mặc định 4, kẹp 1–8) vào `DEFAULT_SETTINGS` và `PUT /api/settings` trong `server/server.js` (cùng xử lý làm sạch `thesisSheetId` hỗ trợ dán link đầy đủ, `thesisRepoDir`, `kotlinHome`), và thêm đủ 4 ô cài đặt này vào trang `#/cai-dat`; giữ nguyên cơ chế đồng bộ `SYNC`/`putRes`.
- **Kiểm thử (`tests/core.test.js`):**
  - Bổ sung bộ test Đợt M cho `dsaErrorDiagnostics` (C++, Python, JS), `dsaDiffHint` / `dsaDiffDetail` (mảng, 2D, chuỗi, bool, null/undefined/rỗng), `thesisMinutesByStep`, `thesisVscodeUrl`, `thesisIsDoneStatus`, `thesisNormalizeSummary`, giữ `step`/`stepTitle` qua `focusPause`/`focusResume`/`focusAddMinutes`, và `dailyPlan` / `planStepDetail` với `thesisSummary` và `thesisMaxSessions`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` khi gọi `node` (`permission check failed for unsandboxed "node tests/core.test.js"`), nên chưa chạy trực tiếp lệnh kiểm tra trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `js/core.js`, `js/app.js`, `server/server.js`, `tests/core.test.js`.
  - Chạy toàn bộ test trong `tests/` (xem từng dòng `✗`): `node tests/core.test.js`, `node tests/dsa.test.js`, `node tests/lint.test.js`, `node tests/thesis.test.js`, `node tests/cpp-runner.test.js`, `node tests/prompts.test.js`, `node tests/sync.test.js`, `node tests/content.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/project.test.js`, `node tests/roadmap.test.js`, `node tests/recordings.test.js`.
  - Chạy `node scripts/check-content.js`.
  - Thử trên trình duyệt (dùng `TRAM_USER_DIR` tạm và cổng khác 8777):
    1. Trang `#/dsa/two-sum`: kiểm tra tô màu cú pháp & kiểm lỗi khi đang gõ cho C++, JS, Python; bấm Tab / Shift+Tab / Enter tự thụt dòng / Ctrl+Enter / Ctrl+Shift+Enter / Code mẫu / đổi ngôn ngữ; cố tình tạo lỗi biên dịch/runtime kiểm tra gạch đỏ đúng dòng + khung đỏ có tiêu đề rõ; tạo Wrong Answer kiểm tra dòng gợi ý lệch đầu tiên + tô màu phần tử lệch + tab test sai màu đỏ mở sẵn.
    2. Trang `#/khoa-luan`: kiểm tra tiến độ tổng & theo tháng, nút Đọc lại sheet / Mở sheet, mục Làm tiếp / Trễ hạn / Bước đang làm (link VS Code mở đúng dòng) / Mốc với CBHD / Repo KLTN / Toàn bộ bước theo tháng; bấm "Bắt đầu phiên 50 phút cho bước này" kiểm tra hiển thị bước trên trang + PiP (cả khi thu nhỏ < 160 px) và cộng phút thực tế vào bước sau khi xong phiên.
    3. Trang Hôm nay (`#/`) & Cài đặt (`#/cai-dat`): kiểm tra bước Khóa luận hiển thị số phiên theo sheet + detail đúng định dạng + việc làm tiếp đầu tiên; thử đổi `thesisMaxSessions`, `thesisSheetId`, `thesisRepoDir`, `kotlinHome` và kiểm tra chế độ tối + di động 375 px.

## Cập nhật v2 — Đợt N (2026-11-28, chưa commit)
**Đã làm:**
- **Logic thuần & Markdown rút gọn an toàn (`js/core.js`):**
  - Thêm `renderSimpleInlineMarkdown` và `renderSimpleMarkdown` (escape HTML trước rồi mới định dạng `**đậm**`, `` `code` ``, đoạn văn và danh sách `- `, xử lý đúng cả `` **\`main\`** `` và không làm hỏng `**` bên trong code).
  - Thêm hệ hàm thuần quản lý tiến độ `S.kotlinLab = { lessons, exercises, quiz, drafts, reviews, days }`: `blankKotlinLab`, `normalizeKotlinLab`, `kotlinIsExerciseDone`, `kotlinHasMain`, `kotlinReadyLessons`, `kotlinFindLesson`, `kotlinLessonExercisesCount`, `kotlinCheckLessonDone`, `kotlinLessonStatus`, `kotlinNextLesson`, `kotlinNextAfterLesson`, `kotlinUnmetPrereqs`, `kotlinChapterStats`, `kotlinLearnedConcepts`, `kotlinConceptsForReview`, `kotlinLabStreak`, `kotlinLabStats`, `kotlinRecordExerciseResult`, `kotlinRecordQuizResult`, `kotlinSyncLessonStatus`, `kotlinQuizShuffledOptions` (xáo đáp án quiz cố định theo seed để tránh đáp án đúng luôn đứng đầu trong JSON).
  - Cập nhật `dailyPlan`, `planStepDetail`, `resolveNextRoute`, `migrateDayPlanRoutes`, `rerollQuest`, `upgradeDayPlan`: tách bước riêng `id: 'kotlin'` (`kind: 'kotlin'`, `group: 'job'`, `label: 'Kotlin: học 1 bài'`, `detail: 'Tiếp theo: <tên bài>'`, `href: '#/kotlin/tiep-theo'`, `minutes: 20`, `target: 1`), luôn xuất hiện không chờ ngày gợi ý trừ khi tắt track Kotlin trong Cài đặt; loại `'kotlin'` khỏi vòng xoay `JOB_ORDER` của bước `'job'` để khỏi trùng, và chống nhân đôi khi nâng cấp ngày cũ có `job.kind === 'kotlin'`.
- **Prompt AI nhận xét cách viết theo phạm vi đã học (`server/prompts.js`):**
  - Thêm `TASKS.kotlin_lab_review` (`tier: 'strong'`) nhận đề bài, code đã Accepted và danh sách `learnedConcepts` (gồm các khái niệm đã học + bài/chương hiện tại) để AI chỉ góp ý viết gọn/chuẩn idiom trong đúng phạm vi kiến thức người học đã học, không gợi ý cú pháp vượt trước và không bịa lỗi biên dịch; `validate` trả `{ praise_vi, tips_vi, improved_code, ts_note_vi }`.
- **Giao diện Xưởng Kotlin (`js/app.js`, `css/app.css`):**
  - **Trang `#/kotlin` (`viewKotlinLab`)**: thay trang Kotlin cũ (trang module cũ `#/lo-trinh/kotlin/<module>` giữ nguyên để không mất dữ liệu; trang Lộ trình & track `kotlin-android` thêm nút nổi bật **"Học trong Xưởng Kotlin"**). Mở trang gọi `GET /api/kotlin/status?warm=1`, hiển thị dòng trạng thái Kotlin hoặc hướng dẫn cài IntelliJ IDEA Community / cấu hình `kotlinHome` trong Cài đặt (kèm nút **"Lưu và kiểm tra Kotlin"** ở `#/cai-dat`). Có nút lớn **"Học tiếp: <bài kế tiếp>"**, thẻ **Hôm nay ở đây**, 4 thống kê nhỏ (bài xong, bài tập đạt, chuỗi ngày học Kotlin, khái niệm đã học bấm mở danh sách), khối câu hỏi nhanh cần ôn, và bản đồ 3 phần → các chương → các bài (trạng thái chưa học / đang học / xong, số bài tập `x/y`, chương `ready: false` hiện **"Sắp có"** kèm tên bài; không khóa bài, chỉ ghi nhẹ `"Nên học <bài> trước"`).
  - **Trang bài học (`#/kotlin/bai/<lessonId>`, `viewKotlinLesson`)**: hiển thị tiêu đề, số phút, mục tiêu, các section theo thứ tự (`text`, `tip` nền xanh nhạt, `warn` nền vàng, `compare` 2 cột TypeScript | Kotlin xếp dọc trên màn hẹp, `example` tô màu sẵn với nút **Chạy** qua `POST /api/kotlin/run` và **Sửa thử** gắn `CodeEditor`, không lộ `output` trước khi chạy).
  - **Khối bài tập thực hành & Project cuối chương (`mountKotlinExerciseWidget`, `#/kotlin/project/<chapterId>`, `viewKotlinProject`)**: từng bài theo `level`, ô code `CodeEditor` lang `'kotlin'` có lint khi gõ (`lintDelay: 1200`), tự lưu nháp debounce 1 giây vào `S.kotlinLab.drafts[exerciseId]` (kèm hủy đăng ký `onBeforeFlush` sạch khi chuyển tab bài tập), nút **Chấm** (`Ctrl+Enter` → `POST /api/kotlin/check`) báo `"Đang khởi động trình biên dịch Kotlin…"` lần đầu, hiện kết quả từng test (`Đạt`/`Sai`/`Lỗi`, `Nhận được`/`Mong đợi`, che giá trị với `hidden`), gạch đỏ lỗi bằng `editor.setDiagnostics`, tự hiện nút **Chạy thử** (`/api/kotlin/run`) khi code có `fun main`, gợi ý 3 nấc mở dần, lời giải mẫu mở khi đủ 3 gợi ý hoặc đã đạt, Accepted có hiệu ứng mừng + XP + nút **"Nhờ AI nhận xét cách viết"** (`kotlin_lab_review`).
  - **Câu hỏi nhanh & hoàn thành bài**: chọn đáp án, hiện giải thích đầy đủ (giữ thẻ mở sau câu cuối để đọc giải thích trước khi thu gọn/làm lại), lưu câu sai vào danh sách cần ôn và hỗ trợ chế độ ôn lại câu sai; xong hết bài tập + quiz thì đánh dấu hoàn thành bài, cộng XP, gọi `progress('kotlin', 1)` và hiện nút **Bài tiếp theo** (hoặc tới Project cuối chương).
  - **Sidebar & kế hoạch hôm nay**: mục **Kotlin & Android** trỏ `#/kotlin` với số đếm `bài xong/tổng bài có nội dung`, thêm route trung gian `#/kotlin/tiep-theo`, tự nâng cấp ngày `planV: 2` nếu thiếu bước `kotlin`, giữ nguyên toàn bộ cơ chế đồng bộ `SYNC`/`putRes`.
- **Kiểm thử (`tests/core.test.js`, `tests/prompts.test.js`):**
  - Cập nhật test `dailyPlan` theo bước `kotlin` tách riêng và bổ sung bộ test Đợt N cho `renderSimpleMarkdown`, toàn bộ hàm thuần Xưởng Kotlin trên `data/kotlin/curriculum.json` + `data/kotlin/lessons/c01.json`, và `TASKS.kotlin_lab_review`.

**Chưa làm (và kiểm tra cần chạy ngoài phiên):**
- **Lưu ý kiểm tra:** phiên chạy này bị từ chối quyền `run_command` khi gọi `node` (`permission check failed for unsandboxed "node --check js/core.js"`), nên chưa chạy trực tiếp lệnh kiểm tra trong phiên. Cần chạy ngoài phiên:
  - `node --check` cho: `js/core.js`, `js/app.js`, `server/prompts.js`, `tests/core.test.js`, `tests/prompts.test.js`.
  - Chạy toàn bộ test trong `tests/` (xem từng dòng `✗`): `node tests/core.test.js`, `node tests/prompts.test.js`, `node tests/kotlin-runner.test.js`, `node tests/lint.test.js`, `node tests/roadmap.test.js`, `node tests/sync.test.js`, `node tests/content.test.js`, `node tests/thesis.test.js`, `node tests/dsa.test.js`, `node tests/cpp-runner.test.js`, `node tests/grammar.test.js`, `node tests/grammar-cache.test.js`, `node tests/wordlists.test.js`, `node tests/project.test.js`, `node tests/recordings.test.js`.
  - Chạy `node scripts/check-content.js` và `node scripts/build-kotlin.js --no-run`.
  - Thử trên trình duyệt (dùng `TRAM_USER_DIR` tạm và cổng khác 8777):
    1. Mở `#/kotlin`: kiểm tra dòng trạng thái Kotlin (`/api/kotlin/status?warm=1`), nút lớn **Học tiếp**, 4 thống kê (bấm xem Khái niệm đã học), bản đồ 3 phần (chương `ready: false` hiện **Sắp có**, bài chưa xong prereq mở được và hiện nhắc nhẹ), và sidebar hiện `x/y` bài.
    2. Mở `#/kotlin/bai/c01-l01`: kiểm tra `text`/`tip` (nền xanh nhạt)/`warn` (nền vàng)/`compare` (2 cột, thu hẹp 375 px xếp dọc)/`example` (bấm **Chạy** và **Sửa thử**); làm bài tập (tự lưu nháp, **Chấm** `Ctrl+Enter` kiểm test Đạt/Sai/Compile Error gạch đỏ, nút **Chạy thử** hiện khi có `fun main`, mở 3 gợi ý → mở lời giải mẫu, đạt Accepted → bấm **Nhờ AI nhận xét cách viết**); làm câu hỏi nhanh (đọc giải thích câu cuối, thử trả lời sai để kiểm danh sách cần ôn) → hoàn thành bài kiểm tra `progress('kotlin', 1)` trên trang Hôm nay (`#/`) và route `#/kotlin/tiep-theo`.
    3. Mở `#/kotlin/project/c01`, `#/lo-trinh/kotlin-android` (nút **Học trong Xưởng Kotlin** + giữ nguyên module cũ `#/lo-trinh/kotlin/...`), `#/cai-dat` (ô `kotlinHome` + nút **Lưu và kiểm tra Kotlin** + tắt/bật track Kotlin trong kế hoạch ngày), và kiểm tra chế độ tối + di động 375 px.

## Claude kiểm tra đợt L, M, N và viết nội dung Xưởng Kotlin (2026-11-28 tối, đã commit ở `55337b0`)
**Claude tự viết (không qua Neon):**
- `server/lint.js`: kiểm lỗi khi đang gõ.
  - C++ dùng `g++ -fsyntax-only` với header biên dịch sẵn trong `%TEMP%\tram-hoc-lint`, mất khoảng 0,5 giây.
  - Python dùng `ast.parse` (chạy `python -I`). JS dùng `vm.Script`.
  - Lỗi trả về dạng `{line, col, severity, message, hint}`. Gợi ý tiếng Việt nằm trong `HINTS`.
- `js/code-editor.js`: ô code tô màu bằng lớp `<pre>` đè dưới textarea.
  - Có số dòng, chấm đỏ ở dòng lỗi, gạch sóng, danh sách lỗi bấm được và tự đóng ngoặc.
  - Hỗ trợ cpp, js, python, kotlin.
  - Gọi `CodeEditor.mount(textarea, {lang, lint})`.
- `server/kotlin-runner.js`: biên dịch và chạy Kotlin thật.
  - Dùng kotlinc 2.4.10 và JBR có sẵn trong IntelliJ IDEA, tự tìm. Cài đặt `kotlinHome` để trỏ chỗ khác.
  - Một JVM chạy lâu gọi `K2JVMCompiler`: lần đầu khoảng 5 giây, sau đó khoảng 0,5 giây.
  - Có sẵn coroutines. Bài tập chấm bằng `Harness.kt` (test dạng `{expr, expect}` hoặc `{stdin, stdout}`).
  - API: `/api/kotlin/status|run|check`. Test bài tập server tự đọc từ `data/kotlin/lessons/`, không nhận từ trình duyệt.
- `server/thesis.js`: đọc Google Sheet kế hoạch khóa luận và repo `E:\baitap\KLTN\KLTN`.
  - Sheet đọc qua CSV công khai, các trang Tháng 10/11/12. Repo đọc git log, số chữ từng chương và dòng của từng bước trong file kế hoạch.
  - API `/api/thesis`, lưu đệm 10 phút.
  - Không đọc `.env` của KLTN.
- DSA: Python và JS nhận cả `class Solution`; lỗi JS có số dòng.
- Revision chống tab cũ ghi đè: PUT gửi `baseRev`, nếu cũ thì nhận 409 và giao diện hiện thanh "Tải lại".

**Nội dung Xưởng Kotlin Phần 1** (Claude viết, `data/kotlin/src/c01.js` … `c08.js`):
- 8 chương, 46 bài, 117 bài tập, mỗi chương có project.
- Các chương: Khởi động, Null safety, Collection và lambda, OOP, Lỗi và generic, Coroutines, Flow, Project app chi tiêu.
- `outline.js` có 19 chương. Phần 2 Android (c09–c17) và p01/p02 mới có dàn bài.

**Cách thêm hoặc sửa bài Kotlin:**
1. Sửa file nguồn `data/kotlin/src/cNN.js`. Không sửa `data/kotlin/lessons/*.json`, vì file đó được dựng ra từ nguồn.
2. Chạy `node scripts/build-kotlin.js`. Script kiểm định dạng, rồi biên dịch và chạy thật:
   - Ví dụ có `output` phải in đúng.
   - Lời giải phải Accepted.
   - Code khởi đầu không được Accepted.
3. Chương không đổi thì được bỏ qua nhờ `build-cache.json`. Dùng `--force` để chạy lại hết, `--no-run` để chỉ kiểm định dạng.
4. Ghi chú định dạng:
   - Mỗi bài tập cần đúng 3 gợi ý.
   - Quiz cần 4 phương án, `answer` đặt 0 cũng được vì giao diện tự xáo.
   - Bài tập dùng `runBlocking` thì để lời gọi trong code của người học, vì Harness không tự import.

**Kết quả kiểm tra các đợt L, M, N** (trên trình duyệt, cổng 8780, dữ liệu tạm):
- Kotlin:
  - Chạy ví dụ được.
  - Compile Error chỉ đúng dòng và cột.
  - Wrong Answer hiện "Nhận được / Mong đợi" theo từng test, test ẩn chỉ ghi "Đạt".
  - Accepted đạt đủ số test.
- DSA:
  - C++ báo lỗi ngay khi gõ, kèm gợi ý thiếu `;`.
  - Wrong Answer chỉ ra vị trí khác đầu tiên.
- Khóa luận: hiện 118/194 việc, nút "Làm tiếp", link `vscode://` mở đúng dòng trong file kế hoạch.
- Ngữ pháp: bước trong kế hoạch ngày trỏ tới chủ điểm tiếp theo; bàn luận sau khi chấm chạy thật qua agy.
- Claude sửa thêm:
  - Bỏ dãy mã khái niệm thô ở đầu bài Kotlin.
  - Sửa tràn ngang ở 375 px trên trang Khóa luận và Xưởng Kotlin. Hiện mọi trang chính đều vừa 375 px.
- Mọi file trong `tests/` đạt, không có dòng ✗. `scripts/check-content.js` đạt.

## Môi trường Android (cài ngày 2026-11-28, người dùng đồng ý)
- **Android Studio** 2026.2.2 (Rabbit 2 patch 2), cài bằng winget vào `C:\Program Files\Android\Android Studio`. Trình cài bỏ qua tùy chọn đặt vào ổ E:.
  - JBR đi kèm là Java 25: `C:\Program Files\Android\Android Studio\jbr`.
- **SDK** nằm ở `E:\Android\Sdk`. Biến môi trường người dùng `ANDROID_HOME` đã trỏ vào đây.
  - Các gói: platform-tools 37.0.3, `platforms;android-36`, `platforms;android-37.0`, build-tools 36.0.0, cmdline-tools 23.
  - `sdkmanager` đã cũ, nay chuyển qua `android.exe` (Android CLI) trong `cmdline-tools\latest\bin`. Gọi `sdkmanager.bat` thì dấu `;` trong tên gói bị cắt, nên dùng `android sdk install platforms/android-37.0` hoặc `--package_file`.
- **Bộ nhớ đệm Gradle** ở `E:\Android\.gradle` (biến `GRADLE_USER_HOME`). Lý do: ổ C: chỉ còn khoảng 12 GB trống.
  - Gradle đã tự tải JDK 17 (Temurin) vào `E:\Android\.gradle\jdks` cho `jvmToolchain(17)`. Lần tải đầu báo lỗi khi đổi tên thư mục, chạy lại thì được.
- **Project thử** ở `E:\Android\tram-hoc-lab\mau`, tạo bằng `android create empty-activity` (AGP 9.0.1, Kotlin 2.3.20, Compose, Navigation 3, compileSdk 37).
  - Build và test lần đầu (tải thư viện): khoảng 2 đến 3 phút.
  - Sửa code rồi chấm lại với `gradlew --offline :app:testDebugUnitTest --tests <lớp>` khi daemon đang chạy: **khoảng 7 giây**.
  - Kết quả đọc từ `app/build/test-results/testDebugUnitTest/*.xml`, ví dụ `expected:<0> but was:<1>`.
  - `android preview render '.?:app' --fqn=<gói>.<File>Kt.<TênPreview> --output=<thư mục>` render `@Preview` của Compose ra PNG mà không cần điện thoại. Lần đầu mất khoảng 100 giây vì phải giải nén renderer (một lần báo lỗi "closed", chạy lại thì được). Có `--daemon` để các lần sau nhanh hơn.
  - AGP 9.0.1 chỉ được thử tới compileSdk 36.1 nên có cảnh báo. Project chấm bài nên dùng AGP mới hơn (9.5.x) hoặc compileSdk 36.
- **adb**: máy có hai bản, `C:\platform-tools` (37.0.1, đang nằm trong PATH) và bản của SDK (37.0.3). Nên dùng một bản cố định để server adb không bị khởi động lại. Ngày 28/11 chưa có điện thoại nào cắm vào.
- Android CLI còn có `android layout` (cây giao diện của app đang chạy), `android input` (chạm, gõ phím), `android device` (chiếu màn hình) và `android install`. Các lệnh này dùng được cho phần "cắm điện thoại để Trạm học xem".

## Cập nhật v2 — Đợt O: Xưởng Kotlin Phần 2 (Android), giao diện
- **Logic thuần & test (`js/core.js`, `tests/core.test.js`):**
  - Cập nhật `blankKotlinLab`, `normalizeKotlinLab`, `kotlinLessonStatus`: giữ thêm `steps` (`{ [key]: boolean[] }`) và chấp nhận `drafts` dạng cả chuỗi (nháp cũ Phần 1 không mất) lẫn object `{ [path]: code }` (nhiều file Phần 2).
  - Thêm `androidForegroundOk(pkg, packagePrefix)` và `androidCheckSummary(res)` gom các nhánh phán quyết (`Accepted`, `Wrong Answer`, `Runtime Error`, `Compile Error`, `Time Limit Exceeded`, `Error`, `needPrepare`, `needSetup`).
  - Viết 3 bộ test mới trong `tests/core.test.js`.
- **Tô màu XML & icon (`js/code-editor.js`, `js/icons.js`):**
  - Thêm tô màu nhẹ cho `.xml` trong `CodeEditor`, ẩn thanh trạng thái lint khi editor không có hàm lint (`lint: null`) và không có lỗi.
  - Thêm icon Lucide `bug`, `camera`, `copy`, `download`, `smartphone`.
- **Giao diện Android (`js/app.js`, `css/app.css`):**
  - Trang bài học (`#/kotlin/bai/<id>`): hỗ trợ section `steps` (danh sách đánh số có ô tick lưu vào `S.kotlinLab.steps`), `compare` dùng `tsLabel`/`ktLabel` (mặc định `'React Native'` / `'Android (Kotlin)'` ở Phần 2), `example` trong chương `part === 'android'` chỉ tô màu + nút Sao chép.
  - Ô làm bài `kind: 'android'` (`mountAndroidExerciseWidget`): tab nhiều file sửa được + tab `support` chỉ đọc ("Cho sẵn") cuộn ngang được, lint `.kt` qua `/api/lint { lang: 'kotlin-android' }`, `.xml` tô màu không lint, tự lưu nháp theo từng file, Khôi phục code ban đầu, Chấm (`Ctrl+Enter`) kèm bộ đếm giây & ghi chú lần đầu, hiển thị kết quả Đạt/Sai/Lỗi khi chạy + Mong đợi/Nhận được + lỗi biên dịch gạch đỏ đúng tab và bấm nhảy tới dòng, thẻ chuẩn bị phòng lab ngay trong ô bài khi `needPrepare`, hướng dẫn Cài đặt khi `needSetup`, Xem code test (hiện sau lần chấm đầu hoặc đủ 3 gợi ý), Xem giao diện `@Preview` cạnh ảnh mẫu `data/kotlin/previews/<exId>.png` nếu có, 3 gợi ý + lời giải mẫu theo tab, XP/chúc mừng & nhận xét AI (`kotlin_lab_review` nối file với `// File: ...`).
  - Ô bài `kind: 'task'` (`mountTaskExerciseWidget`): prompt, danh sách bước tick được, nút "Tui làm xong rồi", gợi ý, và kiểm tra `verify` cho cả 3 loại `foreground`, `crash` (dùng chung khối Đọc crash + AI `android_crash_explain`) và `project-test`.
  - Thẻ trạng thái phòng lab Android (`mountAndroidLabStatusCard`): đặt đầu Phần 2 trên `#/kotlin` và nhúng trong ô bài khi `needPrepare`, hỏi `/api/android/status` mỗi 3 giây khi đang `prepare`. Thêm 3 ô `androidStudioDir`, `androidSdkDir`, `androidLabDir` và nút "Kiểm tra phòng lab Android" trong `#/cai-dat`.
  - Trang Điện thoại & Logcat (`#/kotlin/dien-thoai`, `viewAndroidPhone`): hướng dẫn bật gỡ lỗi USB gập/mở được, danh sách máy + Làm mới + nhắc `unauthorized`, Chụp màn hình kèm link tải PNG, App đang mở, và khối Đọc crash dùng chung (nhớ tên gói qua `localStorage` bọc `try/catch`).
  - Trang `#/kotlin` Phần 2–3 và trang dự án (`#/lo-trinh/kotlin-project-1`, `kotlin-project-2`): Phần 3 (`p01`, `p02`) nối thẳng tới 2 trang dự án kèm tiến độ mốc từ `S.roadmap.done`; trang dự án thêm khối "Chạy test project Android" (`/api/android/project-test`), link "Điện thoại & Logcat", và hiện danh sách bước tick được cho các mốc có `steps`.
  - Bổ sung CSS dùng biến chủ đề (tương thích chế độ tối) và responsive cho màn hẹp 375 px trong `css/app.css`.
- **Chưa làm / cần kiểm lại:**
  - Chưa chạy được `node --check`, các file test trong `tests/` và `node scripts/check-content.js` trong phiên này vì quyền chạy lệnh shell bị từ chối; cần chạy lại trên máy (và Claude kiểm tra trên trình duyệt với Gradle + điện thoại thật).

## Claude: phòng lab Android và nội dung Phần 2 Xưởng Kotlin (2026-11-28 chiều tối)
**Chấm bài Android bằng code thật** (`server/android-lab.js`, test ở `tests/android-lab.test.js`):
- Project mẫu dùng để chấm nằm trong repo ở `data/android/lab-template/`: AGP 9.5.3, Gradle 9.9.3, Kotlin 2.4.10, Compose BOM 2026.03.01, Navigation 2.10.2, Room 2.8.4 + KSP 2.3.14, DataStore 1.2.1, WorkManager 2.11.2, Retrofit 3.0.0 + OkHttp 4.12.0, Hilt 2.60.1, Robolectric 4.18, Turbine.
  - Bản chạy thật được chép ra `E:\Android\tram-hoc-lab\lab`, có file đánh dấu `.tram-hoc-ready` (mã băm của template).
  - Đổi template thì phòng lab tự chuẩn bị lại (`/api/android/prepare`).
- Mỗi lần chấm:
  1. Xóa rồi ghi code bài vào gói `vn.tramhoc.lab.bai` (`app/src/main`; file có `dir: 'test'` thì vào `app/src/test`). Layout ghi thành `res/layout/bai_*.xml`.
  2. Ghi test chấm vào `BaiTest.kt`.
  3. Chạy `gradlew --offline :app:testDebugUnitTest --tests vn.tramhoc.lab.bai.*`.
  4. Đọc kết quả JUnit XML và lỗi biên dịch (`e: file:///…`, `[ksp]`, `AAPT`).
  - Mỗi lần chấm chạy một bài, xếp hàng chờ nhau.
  - Mất khoảng 6–60 giây (Compose UI test và Robolectric lâu nhất).
- Những điều đã gặp:
  - Robolectric giả lập Android 16 (API 36) đòi Java 21, nên `robolectric.properties` để `sdk=35`.
  - DataStore ghi file trên Windows lỗi khi đổi tên file tạm. Bài DataStore chấm bằng kho giả trong bộ nhớ.
  - Tên test trong dấu backtick không được chứa `. ; [ ] / < > : \` (lỗi "Name contains illegal characters"); `scripts/build-kotlin.js` đã kiểm sẵn.
  - Môi trường có `NoDefaultCurrentDirectoryInExePath`, nên gọi `gradlew.bat` bằng đường dẫn đầy đủ.
- API (trong `server/server.js`):
  - Phòng lab: `/api/android/status`, `prepare`, `check`, `preview`.
  - Điện thoại: `devices`, `screenshot`, `crashes`, `foreground`.
  - Project của người học: `project-test` (thư mục lấy từ `roadmapProjects`).
  - Lint: `/api/lint` với `lang: 'kotlin-android'` (chỉ giữ lỗi cú pháp).
  - Prompt `android_crash_explain`.

**Nội dung Phần 2:** `data/kotlin/src/c09.js` … `c17.js`, gồm 36 bài, chủ yếu bài kind `android` (chấm bằng test), cùng một số việc thực hành kind `task` (làm trên Android Studio hoặc điện thoại, kiểm bằng adb).
- c09 Nền tảng Android, c10 Compose cơ bản, c11 ViewModel/UDF, c12 Điều hướng, c13 Room/DataStore/Migration, c14 Retrofit/offline-first, c15 DI/Hilt/UseCase, c16 XML/RecyclerView/WorkManager/Notification, c17 Kiểm thử + phỏng vấn.
- Chương 17 có bài **tự viết test** chấm kiểu mutation testing:
  - `BaiTest` chạy test của người học bằng `JUnitCore`, với bản đúng (phải đạt) và các bản cố tình có lỗi (phải bị bắt).
  - Đối tượng cần test được tạo qua biến `taoGioHang`, `taoDemNguoc`, để khi chấm thay được bằng bản lỗi.
  - Riêng bài Compose UI test, Robolectric nạp lớp trong classloader riêng nên biến toàn cục không truyền vào được. Màn hình dựng qua `ManHinhCanTest`, hàm này đọc thuộc tính hệ thống `tramhoc.thay_the` (tên lớp `object` cài `ManHinhThayThe`), và `BaiTest` đặt thuộc tính đó để chọn bản lỗi.
- Phần 3: hai project ở `data/roadmap.json` (`kotlin-project-1`, `kotlin-project-2`), mỗi mốc có thêm `steps` hướng dẫn kèm bài cần ôn.
- Cách sửa nội dung và nâng phiên bản thư viện: `docs/sua-noi-dung-loi-thoi.md`.

## Claude: Speaking nghe bằng Whisper chạy trên máy (2026-11-28 tối, người dùng chọn phương án B)
- **Vì sao:** nhận dạng giọng nói của trình duyệt (Web Speech) nghe giọng Việt kém, hay mất chữ khi tự khởi động lại phiên nghe, và hay "sửa giùm" từ đọc sai. AI chấm lại chỉ có bản chữ.
- **Đã cài** (người dùng đồng ý, đã kiểm SHA-256):
  - `E:\Whisper\bin\Release\whisper-cli.exe` (whisper.cpp bản b5454, `whisper-bin-x64.zip` từ GitHub ggml-org)
  - `E:\Whisper\models\ggml-small.en.bin` (466 MB, Hugging Face ggerganov/whisper.cpp)
  - Chạy offline. Cài đặt `whisperExe` và `whisperModel` để trống thì tự tìm ở `E:\Whisper`.
- **Luồng hoạt động:**
  - Khi đang nói, trình duyệt vẫn hiện chữ trực tiếp.
  - Nói xong, bản ghi webm được giải mã trong trình duyệt, đổi sang WAV 16 kHz mono (`C.encodeWav16`), rồi gửi `POST /api/speech/transcribe`.
  - `server/whisper.js` chạy `whisper-cli -ojf` (1 việc một lúc), gom token thành từ (có thời điểm và độ tin cậy), rồi tính số liệu nói: từ/phút, khoảng lặng ≥ 1 giây, từ đệm, từ nghe chưa rõ.
  - Có prompt chứa từ đệm để Whisper giữ lại "um, uh". **Không bao giờ** đưa đoạn văn gốc vào prompt, vì sẽ che lỗi đọc.
  - Đo trên máy này (Xeon E3-1505M, 8 luồng): khoảng 12 giây cho 15 giây âm thanh.
- **Giao diện:**
  - Màn xem lại có dòng trạng thái Whisper. Bản chữ được thay khi Whisper xong, trừ khi người dùng đã sửa tay. Nút Chấm chờ Whisper tối đa 90 giây.
  - Thi thử chạy Whisper nền cho từng phần (`C.mockApplyWhisper`); nộp bài thì chờ các phần cuối.
- **Đối chiếu Q1–2** (`C.readingDiff`):
  - Quy số, giờ, %, $, viết tắt, từ đồng âm về dạng đọc (`C.spokenTokens`).
  - Ba mức: đúng, gần đúng (sai 1 chữ cái, thường đuôi -s/-ed), không nghe ra.
  - Thêm "nghe chưa rõ" theo độ tin cậy của Whisper. Bỏ qua số và viết tắt kiểu a.m., vì Whisper chỉ lưỡng lự cách viết chứ không phải phát âm.
- **Chấm:** `grade_speaking` nhận `asr: 'whisper'` và `speech` (số liệu), trả thêm `fluency_vi`. Trang kết quả có mục "Tốc độ và độ trôi chảy".
- **Đã thử:**
  - Giọng đọc Windows (TTS) chạy qua đúng đường trình duyệt: MediaRecorder webm/opus → giải mã → WAV → Whisper.
  - Đọc đúng ra 100%. Đọc sai cố tình bị bắt đủ 4 chỗ.
  - AI chấm thật dùng đúng số liệu.
- **Chưa thử:** micro thật của người dùng (công cụ của Claude không dùng micro được).

## Claude: track OOP chỉ C++, và giải thích phỏng vấn dễ hiểu hơn (2026-11-28 tối)
- **OOP chỉ C++** (theo yêu cầu người dùng, commit `0ba3b54`):
  - 10 thẻ track `oop` đều về C++17/20. Prompt phỏng vấn có `oopCppRule` cấm nhắc Kotlin/Java/TS…
  - Các mốc lộ trình React Native và Kotlin/Android không còn trỏ tới thẻ `oop-*`, mà thay bằng thẻ cùng lộ trình.
  - `tests/roadmap.test.js` kiểm thẻ OOP không nhắc ngôn ngữ khác.
- **Người dùng báo:** "giải thích đáp án chẳng hiểu gì, càng giải thích càng không hiểu".
- **Nguyên nhân:**
  - Web in thô dấu `` ` `` và `**`, code bị nhét vào giữa câu.
  - Có 4 khối nhận xét trùng ý nhau (câu viết lại ≈ đáp án mẫu), đáp án mẫu lại thêm ý nâng cao.
  - AI không bám vào đúng chỗ người học hiểu sai.
  - Khi bị hỏi "chưa hiểu", AI vẫn giải thích kiểu cũ và còn thêm khái niệm mới.
- **Đã sửa:**
  - `explainRules()` trong `server/prompts.js`, dùng chung cho nhận xét và bàn luận:
    - tiếng Việt đời thường, câu ngắn
    - mở đầu bằng chính ý của người học ("Bạn nghĩ X, thật ra là Y")
    - giải nghĩa thuật ngữ ở lần đầu xuất hiện
    - không thêm ý ngoài câu hỏi (mức Dễ cấm chi tiết nâng cao)
    - code chỉ nằm trong khối ```` ``` ````
  - Nhận xét mới gồm `good`, `missing`, `example` (ví dụ đời thường), `model_answer` (câu nên nói khi phỏng vấn) và `code` (tùy chọn). Không còn bắt `rewrite`; bản cũ có `rewrite` vẫn hiện được.
  - `interview_discuss` chuyển sang tier `strong`. Khi người học nói chưa hiểu: đổi hẳn cách giải thích (ví dụ đời thường, tối đa 4 bước, code chỉ khi được hỏi), và `follow_hint` là một câu hỏi nhỏ để kiểm tra đã hiểu chưa.
  - `C.renderSimpleMarkdown(md, { highlight })` hỗ trợ khối ```` ``` ```` (tô màu bằng `CodeEditor`) và danh sách đánh số. Trang phỏng vấn dùng `mdHtml()` cho câu hỏi, nhận xét, bàn luận và tổng kết.
  - Thêm nút nhanh: "Cho ví dụ đời thường", "Cho ví dụ code ngắn", "Tóm lại một câu".
- Sửa thêm lỗi có từ trước trong `C.extractJson`: hàm cũ lấy khối ```` ``` ```` đầu tiên trong câu trả lời làm JSON, nên khi AI đặt khối code bên trong chuỗi JSON thì đọc hỏng. Giờ hàm chỉ bỏ cặp ```` ``` ```` khi nó bọc toàn bộ câu trả lời, và tự escape ký tự xuống dòng thật nằm trong chuỗi.
- Đã thử bằng agy thật trên server thử (cổng 8780):
  - Nhận xét câu interceptor: mở đầu bằng đúng chỗ người học hiểu sai, có ví dụ đời thường.
  - Bàn luận "ví dụ lại đi, code ấy": có ví dụ đời thường, 4 bước, khối code chú thích tiếng Việt, câu hỏi kiểm tra; mất khoảng 37 giây với model mạnh.
  - Buổi phỏng vấn OOP chạy thật: câu hỏi và nhận xét chỉ nói về C++.

## Claude: phỏng vấn ôn ngắt quãng, dùng lỗi cũ; sửa cuộn khung code (2026-11-28 khuya)
- **Người dùng báo:**
  - Câu phỏng vấn cứ lặp lại, học đi học lại một chủ đề.
  - Lỗi lộ ra trong nhận xét và bàn luận phải được dùng để chỉnh câu hỏi và bài học.
- **Nguyên nhân** (xem từ dữ liệu thật):
  - 7 buổi OOP, trong đó 4 buổi bỏ dở, chỉ hỏi đi hỏi lại 4 thẻ; 7/10 thẻ chưa từng được hỏi.
  - `conceptBoost` đè lên mọi thứ (ưu tiên −50) và chỉ gỡ khi đạt ≥ 4.
  - Buổi bỏ dở không ghi gì.
  - Không có ngày ôn, nên điểm thấp bị hỏi lại ngay trong ngày.
  - Mỗi buổi bắt đầu lại từ bậc 1 (định nghĩa).
  - Lỗi của từng thẻ không được lưu.
- **Lịch ôn trong `js/core.js`:**
  - `IV_BOX_DAYS` chia hộp 1–5, ôn lại sau 1/3/7/14/30 ngày.
  - `ivCardState` đọc được dữ liệu cũ `{n,sum,last,day}`.
  - `ivRecordAnswer`:
    - ≥ 4 điểm: lên hộp, chỉ giữ chỗ nhận xét vừa chỉ ra (5 điểm thì xóa hết).
    - 3 điểm: giữ nguyên hộp.
    - ≤ 2 điểm: về hộp 1.
    - Lưu tối đa 3 lỗi (`misses`).
  - `ivNoteAsked`: thẻ hỏi rồi mà bỏ dở được đánh dấu đã hỏi hôm nay.
  - `ivNoteQuestion`: lưu câu người học hỏi lại trong phần Bàn luận (`hoiLai`). Bấm nút nhanh được ghi là "Chưa hiểu lời giải thích…"; bấm câu hỏi kiểm tra của AI thì không ghi.
  - `ivStartStep`: thẻ đã nắm thì bắt đầu ở bậc cao hơn, không hỏi lại định nghĩa.
  - `ivTrackSchedule` đếm số thẻ theo lịch ôn.
  - `ivMarkRecorded`: cờ `recorded` trên từng câu.
- **`pickInterviewCards` viết lại (giữ nguyên chữ ký):**
  - Thẻ đến hạn đi trước, theo thứ tự boost, hộp thấp, quá hạn lâu.
  - Luôn chừa ít nhất ⌊n/3⌋ chỗ (tối thiểu 1) cho thẻ mới.
  - Tiếp theo là thẻ chưa đến hạn, cuối cùng là thẻ đã hỏi hôm nay.
  - `conceptBoost` chỉ xếp lại thứ tự trong cùng nhóm. Đoạn code dự án cũng chọn theo cách này, rồi cố gắng mỗi câu một file khác nhau.
- **Trong `js/app.js`:**
  - Điểm được ghi ngay khi AI nhận xét xong từng câu. Tổng kết chỉ ghi câu chưa ghi, nên không bị đếm hai lần.
  - Bỏ dở buổi: giữ điểm các câu đã xong và đánh dấu thẻ đã hỏi.
  - `startSession` truyền `startSteps` cho từng thẻ.
  - Danh sách thẻ hiện: lịch ôn ("ôn lại sau N ngày", "đến hạn ôn"), dòng "Lần trước còn thiếu", và dòng tóm tắt lịch ôn.
- **Prompt (`historyForAsk`, `historyForReply`):**
  - App gửi `history { n, last, misses, hoiLai }` cho `interview_ask`, `interview_reply` và hai bản cho dự án.
  - Câu hỏi: kiểm lại đúng chỗ còn thiếu bằng cách hỏi mới hoặc một tình huống nhỏ; nếu lần trước làm tốt thì hỏi góc mới.
  - Nhận xét: nói rõ "Lần trước bạn còn thiếu…, lần này đã đúng". Nếu lặp lỗi cũ thì giải thích theo cách khác và luôn có ví dụ đời thường.
- **Sửa thêm:** `ivSanitizeReview` trước đây làm rơi mất `example` và `code` khi lưu hoặc khôi phục buổi; nay đã giữ lại.
- **Khung gõ code** (`js/code-editor.js`, dùng cho DSA, Kotlin và Android), người dùng báo "scroll bị lỗi, khuất code":
  - Lỗi: cột số dòng cao theo số dòng, kéo cả khung dài ra trong khi ô gõ thật chỉ cao bằng `min-height`. Phần dưới không bấm được, và khi cuộn thì code trượt còn số dòng đứng yên.
  - Đã sửa: `fitGutter()` đặt chiều cao cột số dòng bằng ô gõ, thêm đệm đáy bằng thanh cuộn ngang. Lăn chuột trên cột số dòng cũng cuộn code.
- **Đã thử trên server thử 8780** (bản sao dữ liệu, có gọi agy thật):
  - Buổi mới chọn 3 thẻ OOP chưa học, không lặp 3 thẻ vừa hỏi.
  - Trả lời xong một câu thì ghi ngay: hộp 2, ôn lại 01/12.
  - Bấm nút nhanh trong Bàn luận thì `hoiLai` được lưu.
  - Khung DSA 60 dòng cuộn tới cuối vẫn khớp số dòng.

## Claude: bổ sung Xưởng Kotlin và thẻ phỏng vấn (2026-11-28 tối)
Người dùng hỏi kho câu hỏi, từ vựng, thẻ phỏng vấn và khóa Kotlin đã đủ chưa, nhất là Kotlin ("câu hỏi cứ cố định, thêm nhiều bài, nhiều bài tập hơn").
- **Kết quả rà soát:**
  - Từ vựng: kho từ mở có khoảng 15.000 từ (TSL, BSL, NAWL, NGSL), đủ dùng nên không thêm.
  - Ngữ pháp có 133 chủ điểm, không đổi.
  - Chỗ thiếu rõ nhất:
    - Mỗi bài Kotlin chỉ có 2–3 bài tập.
    - Thẻ DSA mới có 6 thẻ, OOP C++ có 10 thẻ.
    - Phần 3 "Project thật" (p01, p02) chưa có nội dung.
- **Bài tập "Luyện thêm" (`extra: true`):**
  - Ý nghĩa: bài không bắt buộc. `kotlinCheckLessonDone` chỉ xét bài bắt buộc, nên các bài đã xong vẫn giữ trạng thái xong.
  - `kotlinLessonExercisesCount` trả thêm `extraSolved` và `extraTotal`.
  - Trong giao diện:
    - Tab "Luyện thêm" có viền đứt, đánh dấu "+", nằm sau các bài bắt buộc.
    - Thanh hoàn thành hiện thêm "Luyện thêm a/b".
    - Xong phần bắt buộc thì nút chính là "Sang câu hỏi nhanh", còn "Luyện thêm" là nút phụ.
- **Nội dung mới, chương 1–7:**
  - 60 bài "Luyện thêm" gắn vào các bài học sẵn có, gồm những bài phỏng vấn kinh điển: FizzBuzz, số nguyên tố, nén chuỗi, Two Sum, trộn hai danh sách đã sắp xếp, đảo chữ, top k từ…
  - 4 bài học mới, mỗi bài có giải thích, ví dụ chạy thật, 3–5 bài tập và 4 câu hỏi:
    - `c03-l09`: mảng và lưới 2 chiều, có bài đếm đảo.
    - `c04-l09`: nạp chồng toán tử, Comparable, `infix`, `compareBy` và `thenBy`.
    - `c05-l05`: `out`, `in` và `reified`.
    - `c05-l06`: lambda có receiver, `inline`, DSL.
  - Tổng: 87 bài học, 268 bài tập (trước là 83 và 191). `build-kotlin.js` đã biên dịch và chạy thật mọi lời giải; mọi code khởi đầu đều không qua được test.
- **Ghi chú khi soạn bài tập có test dạng `expr`:** file `Harness.kt` **không có import**. Test không gọi thẳng được `runBlocking` hay `flowOf`. Muốn dùng thì viết hàm phụ (ví dụ `loadNow`, `pricesNow`) trong cả starter và solution, hoặc ghi tên kiểu đầy đủ (`kotlinx.coroutines.flow.MutableSharedFlow<*>`).
- **Thẻ phỏng vấn:** thêm 21 thẻ, nâng tổng từ 121 lên 142.
  - DSA (+8): danh sách liên kết, cây và BST, heap, sắp xếp, đệ quy và quay lui, quy hoạch động, tổng tiền tố, đường đi ngắn nhất.
  - OOP C++ (+3): template, mẫu khởi tạo, mẫu hành vi.
  - Kotlin (+3): xử lý lỗi và Result, toán tử Flow (`stateIn`), interop với Java.
  - Android (+4): bốn thành phần, luồng chính và Looper, hiệu năng Compose, bản release (R8, AAB, ký app).
  - React Native (+2): kiểm thử, animation.
  - JS (+1): debounce và throttle.
  - Nguồn: các nhận định dễ đổi theo phiên bản đã đối chiếu trang chính thức ngày 28/11. Trang RNTL cũ chuyển hướng nên dùng link repo GitHub.

## Claude: chatbot "Sửa app" (2026-11-29)
Người dùng muốn "một chatbot ở mức neon xhigh, nhắn gì là nó sửa luôn, sửa code luôn" và chọn cách **xem trước rồi áp dụng**.
- **Cách dùng:** nút tròn "Sửa app" ở góc phải mọi trang.
  - Nên bôi đen chỗ sai trước khi bấm. Khung chat tự gửi kèm route, tiêu đề, đoạn bôi đen và chữ trên trang (có ô để tắt).
  - Mỗi lượt hiện từng bước chatbot làm, câu trả lời, các file đã đổi kèm diff, rồi kết quả kiểm tra.
  - Các nút: **Áp dụng**, **Nhờ chatbot sửa lỗi kiểm tra**, **Vẫn áp dụng**, **Hoàn tác lượt cuối**, **Bỏ hết**, **Mới** (cuộc trò chuyện mới), **Kiểm tra lại**.
- **`server/fixbot.js` (logic thuần có test trong `tests/fixbot.test.js`):**
  - agy chạy bằng `--mode accept-edits --output-format stream-json`, nhớ hội thoại qua `--conversation`. Model lấy từ cài đặt `modelFix`, mặc định `gemini-4-neon-xhigh`; model `claude-*` bị chặn.
  - agy **không chạy được lệnh**: đã thử, ở chế độ chạy nền mọi lệnh đều bị từ chối và cả lượt dừng ngay, thêm quy tắc allow trong `--settings` cũng không qua. Vì vậy prompt cấm chạy lệnh, còn Trạm học tự kiểm tra sau mỗi lượt.
  - agy sửa trong một **worktree riêng**, mặc định `<repo>-chatbot`, ví dụ `E:\ai-thucchien-chatbot`; có thể đổi bằng `fixDir`. Nó không đụng thư mục server đang chạy, và dữ liệu học thật không có trong worktree.
  - Trước khi kiểm, các file nhập liệu `data/user/import/*.csv|json` được chép sang worktree, vì test ngữ pháp và test wordlists cần chúng. Thư mục này nằm trong `.gitignore` nên không vào diff.
  - **Chụp trạng thái mỗi lượt:** dùng một index tạm rồi `git write-tree`, lấy cây trước và sau. Từ đó có diff từng lượt, diff toàn bộ (so với HEAD), và hoàn tác lượt cuối (`git restore --source=<cây trước>`, xóa file mới).
  - **Kiểm tra** (`checkPlan`):
    - `node --check` cho mọi file js đã đổi.
    - Nếu đổi `data/kotlin/src`: chương c01–c08 dựng và chạy thật, chương Android chỉ chạy `--no-run`.
    - `check-dsa` nếu đổi `data/dsa`.
    - `check-content` và mọi file trong `tests/`.
    - Chụp lại trạng thái **sau** khi kiểm, vì bước dựng Kotlin tự ghi file JSON.
  - **Canh dữ liệu thật:** chụp `state.json` và `vocab.json` lúc bắt đầu lượt; `writeJson` của server báo lại mỗi lần chính nó ghi (`noteWrite`). Cuối lượt, file nào khác cả hai bản này thì được khôi phục và lượt đó ghi cảnh báo.
  - **Áp dụng:**
    1. Commit trong worktree chatbot. Nếu nhánh đã có commit mới thì rebase lên trên; đụng chỗ thì báo lỗi, không làm hỏng gì.
    2. Ở thư mục dự án đang checkout nhánh đó thì `merge --ff-only` (từ chối nếu file trùng đang có thay đổi chưa commit); nếu không thì `update-ref`.
    3. Thư mục server là worktree riêng (`E:\ai-thucchien-hoc`) thì `checkout --detach` sang bản mới.
    4. `server/restart.js` chờ server cũ thoát rồi chạy lại cùng cổng trong cửa sổ thu nhỏ; trang tự tải lại.
  - Cài đặt mới: `modelFix`, `fixBranch` (mặc định `tram-hoc-mvp`), `fixDir`.
- **Đã thử:**
  - `tests/fixbot.test.js` chạy trọn vòng với repo tạm và agy giả: gửi, hoàn tác, kiểm tra lỗi, sửa tiếp, canh dữ liệu, áp dụng (kể cả khi phải rebase), bỏ hết.
  - **agy thật** trên server thử 8780 (nhánh tạm `chatbot-thu`, model flash): sửa đúng một ý trong `cards.json` mất 1 phút 19 giây; 19/19 kiểm tra đạt; diff đúng; Áp dụng tạo commit trên nhánh tạm và `tram-hoc-mvp` không bị đụng. Nhánh và worktree thử đã xóa.
  - `restart.js` thử riêng ở cổng 8782: server mới lên lại cùng cổng.
  - Giao diện vừa ở 375 px.
- **Chưa thử:** một lượt thật bằng `gemini-4-neon-xhigh` (chậm, tốn lượt), và Áp dụng thật vào `tram-hoc-mvp` kèm tự khởi động lại 8777. Lần dùng đầu của người dùng sẽ là lần chạy thật đầu tiên.

## Claude: hộp và Ôn tập cho mọi mục; phỏng vấn trộn chủ đề (2026-11-29)
Người dùng muốn mục nào cũng đánh giá mức hiểu theo hộp như Ngữ pháp, và câu trả lời sai hoặc thiếu phải được hỏi lại ở một phần **Ôn tập** riêng (trừ Khóa luận). Ngoài ra thêm chế độ trộn câu hỏi phỏng vấn nhiều chủ đề.
- **Đã có từ trước, không đổi:** Từ vựng (Leitner) và Ngữ pháp (hộp, "Chủ điểm cần ôn"). Dự án và Khóa luận là làm việc thật nên không có ôn tập.
- **Phỏng vấn:**
  - `ivReviewList` lấy thẻ đến hạn và thẻ còn yếu: hộp 1, điểm lần trước ≤ 2, hoặc còn lỗi cũ ở hộp ≤ 2. Danh sách có cả thẻ vừa sai hôm nay.
  - Phần **Ôn tập** hiện các thẻ đó, đếm số thẻ theo hộp, và có nút "Ôn tập ngay" bắt đầu buổi chỉ gồm các thẻ này. Phiên và bản ghi có cờ `review`; đầu buổi hiện nhãn "Ôn tập".
  - Mỗi thẻ trong danh sách hiện "Hộp n/5".
  - Chủ đề **Trộn** (`IV_MIX = 'mix'`) lấy thẻ mọi track trừ dự án. Trong mỗi nhóm (đến hạn, mới, chờ, hôm nay) ưu tiên chủ đề chưa có trong buổi, rồi xáo thứ tự câu. Prompt vẫn đúng phạm vi vì dựa vào track của từng thẻ (OOP vẫn chỉ C++).
- **Hộp dùng chung** (`srsRecord`, cùng khoảng 1/3/7/14/30 ngày như phỏng vấn): lần đầu chất lượng 5 vào hộp 3, chất lượng 4 vào hộp 2, còn lại hộp 1; các lần sau ≥ 4 lên một hộp, 3 giữ hộp, ≤ 2 về hộp 1. `srsReviewReason` trả về "đến hạn" hoặc "còn yếu". Giao diện dùng chung qua `reviewSectionHtml` trong `app.js`.
  - **DSA:** khi Accepted thì ghi hộp theo `srsFails` (số lần nộp sai) và `srsHints` (số gợi ý đã mở), mỗi bài tối đa một lần mỗi ngày. Bài giải trước khi có hộp được suy từ số lượt nộp. Ôn tập gồm bài đến hạn, bài còn yếu, và bài nộp sai rồi bỏ dở từ hôm trước. Link `?on=1` cất code cũ vào `codeTruocOn` để người học viết lại từ đầu.
  - **Kotlin:** `kotlinRecordExerciseResult` ghi `srs` khi đạt, theo `tries` (số lần chấm từ lần đạt trước), gợi ý, và `sawSolution` (được đặt khi bấm xem lời giải mẫu). Bài cũ được suy từ `solvedAt`. Ôn tập gồm bài tập đến hạn hoặc còn yếu, kể cả bài "Luyện thêm", và bài học có câu hỏi nhanh làm sai. Link `?ex=<id>&on=1` mở đúng bài tập và cất bản cũ vào `drafts[id + '@truoc-on']`.
  - **Speaking/Writing:** hộp của từng dạng đề được tính lại từ lịch sử các lượt đã chấm (`toeicKindBoxes`), không lưu thêm gì. Ôn tập gồm đề làm kém (dưới 55%) trong 30 ngày chưa làm lại đạt, kể cả đề trong thi thử, cộng các dạng đề đến hạn hoặc còn yếu. Link `#/toeic/<kind>?lam-lai=<id>` làm lại đúng đề cũ.
- **Đã thử trên server thử 8781** (bản sao dữ liệu thật; cổng 8780 lúc đó do session Phần 3 dùng):
  - Phỏng vấn OOP: 3 thẻ bạn trả lời 2/5 nằm ở hộp 1 trong phần Ôn tập. Buổi Trộn lấy 3 câu từ dsa, rn, oop và AI hỏi câu đầu bình thường. Buổi Ôn tập có `review: true`.
  - DSA có 1 bài đến hạn; mở `?on=1` thì code về khởi đầu.
  - Kotlin có 3 bài chật vật; link mở đúng bài tập 3 với code khởi đầu.
  - Writing và Speaking liệt kê đúng các đề điểm thấp; link làm lại mở đúng đề "Corporate Wellness Program" (đề trong bài thi thử).
- **Test:** thêm 2 test trong `tests/core.test.js`, tổng 49 test đạt.
## Claude: Xưởng Kotlin Phần 3 "Project thật" có nội dung (2026-11-29)
Trước đây `p01`, `p02` trong `outline.js` có `lessons: []` nên Phần 3 chỉ là thẻ nối sang trang dự án.
- **Nội dung mới** (`data/kotlin/src/p01.js`, `p02.js`): 15 bài, mỗi bài là một mốc của project, có phần giải thích, bài chấm trên phòng lab (kind `android`), việc thực hành trong project thật (kind `task`) và 3–4 câu hỏi nhanh.
  - **Project 1 "Ghi chú chi tiêu"** (7 bài, 14 bài chấm, 7 việc thực hành): mô hình domain và định dạng tiền; Scaffold/TopAppBar; DAO Room trả Flow và tổng tháng; ánh xạ Entity ↔ domain; tìm **không dấu** (`boDau` dùng `java.text.Normalizer`); ViewModel `combine` + `SavedStateHandle`; nhóm theo ngày; LazyColumn có trạng thái rỗng; xóa có **Hoàn tác**; ViewModel Thêm/Sửa có kiểm tra; NavHost với route `SuaChiTieu(val id: Long? = null)`; UseCase thống kê tháng; DataStore chế độ màu + ngân sách; tự viết test kiểu mutation.
  - **Project 2 "App đọc tin offline-first"** (8 bài, 12 bài chấm, 9 việc thực hành): dùng **HN Search API của Algolia** (`https://hn.algolia.com/api/v1/search?query=…&tags=story&page=…`, không cần khóa, 10.000 lượt/giờ mỗi IP; đã đọc trang tài liệu chính thức ngày 29/11). Khung Hilt (@Binds, @HiltViewModel); DTO có `@SerialName("objectID")`; mapper làm sạch dữ liệu + `goiAnToan` phân loại IOException/HTTP 429/HTTP khác/SerializationException; Room hai bảng (cache `bai_viet` thay mới trong @Transaction, `da_luu` giữ bản sao đầy đủ); `OfflineFirstRepository`; ViewModel tìm kiếm debounce + distinctUntilChanged + flatMapLatest, thử lại bằng `YeuCau(tuKhoa, lan)`; màn Khám phá bốn trạng thái; ViewModel Chi tiết; ba tab ẩn thanh tab ở màn chi tiết; Worker lấy phụ thuộc qua `Application` cài interface `CoTheDongBo` (test bằng `@Config(application = AppThu::class)`); lịch định kỳ `ExistingPeriodicWorkPolicy.UPDATE`; tự viết test cho mapper.
  - Bài chấm không gọi mạng thật: test dùng MockWebServer trả JSON giống API.
  - Mảnh nhỏ chưa có ở c01–c17 được giải thích ngay trong bài: Snackbar + `LaunchedEffect` (p01-l04), constructor phụ `@Inject` khi ViewModel có tham số Hilt không tiêm được (p01-l05), `roundToInt` (p01-l06), Application làm nơi cung cấp phụ thuộc cho Worker và chính sách `UPDATE` (p02-l06).
- **Trường `milestone`** trên mỗi bài Phần 3 trỏ vào mốc ở `data/roadmap.json` (`kt1-m1`…`kt1-m7`, `kt2-m1`…`kt2-m8`; mốc `kt1-m8` gộp vào bài p01-l07). `build-kotlin.js` báo lỗi nếu mốc không tồn tại và ghi trường này vào `curriculum.json`.
- **Code:**
  - `js/core.js`: `kotlinIsChapterId`, `kotlinChapterIdOf`, `kotlinIsExerciseId`, `kotlinChapterLabel` ("Chương 13", "Project 1"), `kotlinIsAndroidPart` (Phần 2 và 3 cùng chấm trên phòng lab), `kotlinLessonForMilestone`. Test trong `tests/core.test.js` (có test đọc `curriculum.json` kiểm 5–8 mốc và milestone khớp roadmap).
  - `scripts/build-kotlin.js`: nhận `pNN.js` (sắp sau `cNN.js` để prereq trỏ về chương trước), kiểm `milestone`.
  - `server/server.js` `findKotlinExercise`: nhận id bài tập `pNN-lNN-eN` (dùng `Core.kotlinIsExerciseId`).
  - `js/app.js`: `loadKotlinChapter`, `viewKotlinLesson`, `viewKotlinProject` hết giả định `/^cd{2}$/`; bài Phần 3 hiện như Phần 2 (ví dụ chỉ tô màu + Sao chép), đầu bài có nút **Trang dự án** và banner "Bài này là mốc …"; trang `#/kotlin` vẽ Phần 3 như chương thường kèm dòng "Trang dự án: …" (chương project chưa có bài thì vẫn là thẻ cũ); trang dự án có link "Bài hướng dẫn: …" ở từng mốc; nhãn chương dùng "Chương N / Project N".
  - `css/app.css`: nhãn chương dài xuống dòng ở màn hẹp, kiểu `.rm-ms-lesson`.
- **Đã kiểm:** `node scripts/build-kotlin.js --only=p01,p02`: 26/26 lời giải Accepted, 26/26 code khởi đầu không đạt. Mọi file trong `tests/` đạt (`grammar.test.js`, `wordlists.test.js` cần `data/user/import`, không có trong worktree). `check-content.js` đạt. Xem trên trình duyệt ở server thử cổng 8780 (dữ liệu thử): Phần 3, trang bài, chấm một bài p01 qua giao diện, link hai chiều bài ↔ mốc, vừa 375 px.
- **Chưa làm:** chưa có ảnh mẫu `@Preview` cho bài Phần 3; chưa thử các việc thực hành trên điện thoại thật.

## Claude: phục dựng lượt chatbot neon xhigh bị bỏ; chatbot không còn làm mất công khi xung đột (2026-11-29)
- **Chuyện gì xảy ra:**
  - Người dùng nhờ chatbot "Sửa app" (`gemini-4-neon-xhigh`), từ trang ngữ pháp, hai việc: (1) ôn từ vựng phải có giải thích và mẹo nhớ, ưu tiên phiên âm và gốc Latin; (2) ngữ pháp lên hộp quá khó vì AI chấm phải chính xác mới tính, và cần thêm dạng bài mức Vừa–Khó.
  - Lượt đó chạy đúng 40 phút thì bị cắt (giới hạn cũ), CSS và test chưa kịp làm.
  - Lúc bấm Áp dụng thì nhánh vừa có commit mới của Claude (Ôn tập, gộp Phần 3), rebase đụng `js/core.js`. Thông báo cũ bảo "Bỏ hết", người dùng làm theo. Sau đó bấm "Mới" xóa mất các lượt đó khỏi `fixbot.json`.
- **Phục dựng:**
  - Code lấy từ reflog của worktree chatbot: commit `b343ca4`, giữ ở nhánh `chatbot-khoi-phuc`.
  - Nội dung chat lấy từ hội thoại agy `93f7b79d-…` (SQLite trong `~/.gemini/antigravity-cli/conversations`, chỉ đọc bản sao).
  - Gộp lên `tram-hoc-mvp`; xung đột duy nhất là danh sách export trong `core.js`, giữ cả hai phía.
  - CSS lấy đúng đoạn chatbot định ghi ở bước cuối (bước 154 của hội thoại). Test do Claude viết cho các hàm mới.
- **Nội dung của lượt đó (agy viết):**
  - **Từ vựng:** `word_explain` / `word_explain_batch` trả `phonetic_vi` (đọc bằng chữ Latin, viết HOA âm nhấn), `explain_vi`, mẹo nhớ theo gốc Latin; có nút "Giải thích & cách nhớ (Latin)" trên thẻ lật và soạn sẵn theo lô. Hàm thuần: `applyWordMemoryGuide`, `hasWordMemoryGuide`.
  - **Ngữ pháp:** `grammar_practice` tạo 6 câu mức Vừa–Khó với 7 dạng (trắc nghiệm bẫy, điền từ, sửa lỗi, viết lại, ghép câu, dịch Việt → Anh, tự viết), có chế độ Khó không trắc nghiệm. `grammar_check` chấm 1 / 0,5 / 0 (đúng cấu trúc mà còn lỗi phụ vẫn được 0,5). Lên hộp khi đạt ≥ 2/3 điểm, giữ hộp khi ≥ 1/2. Hàm thuần: `grammarItemScore`, `grammarSessionOutcome`, `matchGrammarCloze`, `reviewGrammar(…, 'hold')`.
- **Đã thử trên server thử 8780:** giải thích từ "venture" (`VEN-chơ`, gốc *venire*) và bài 6 câu đều chạy thật.
- **Sửa chatbot để không mất công nữa** (`server/fixbot.js`):
  - Áp dụng gặp xung đột: commit được cất vào `refs/fixbot/xung-dot-…`, worktree đặt lên đỉnh nhánh, rồi `cherry-pick --no-commit` để lại dấu xung đột trong file. Giao diện hiện banner và nút "Nhờ chatbot gộp xung đột" (`fixConflicts`).
  - "Bỏ hết" cất bản sao vào `refs/fixbot/bo-het-…` (`st.discards`); có nút "Lấy lại thay đổi đó" (`restoreDiscard`).
  - "Mới" không xóa lịch sử nữa: các lượt cũ gập trong mục "lượt của cuộc trò chuyện trước".
  - Giới hạn một lượt nâng từ 40 lên 90 phút.
  - Thêm test xung đột thật trong `tests/fixbot.test.js`.

## Claude: AI chấm theo mức hiểu, sát thang ETS (2026-11-29)
Người dùng báo AI chấm phỏng vấn "gò bó, không chấm theo ý hiểu của tui", và nhờ xem lại cách chấm ở mọi trang.
- **Nguyên nhân:** prompt phỏng vấn chỉ ghi `"score": integer 1-5`, không có thang điểm. Thẻ kiến thức lại được gọi là "reference truth" kèm mọi ý chính, nên AI trừ điểm vì thiếu những ý mà câu hỏi không hỏi và đòi đúng thuật ngữ.
- **Phỏng vấn:** thêm `interviewGrading(ref)` vào `interview_reply`, `interview_reply_project` và `interview_summary`.
  - Chỉ chấm điều đã hỏi trong đoạn trao đổi; ý ngoài câu hỏi không bao giờ bị trừ.
  - Chấm ý, không chấm chữ: chấp nhận lời tự nói, trộn Việt–Anh, ví dụ đời thường, lỗi gõ và lỗi nhận giọng nói. Đọc theo hướng có lợi; mơ hồ thì hỏi lại.
  - Lấy hiểu biết tốt nhất của cả đoạn trao đổi, không lấy lần trả lời đầu.
  - Thang 5/4/3/2/1 có mô tả rõ. "missing" chỉ ghi chỗ hiểu sai thật.
  - Thẻ là "nguồn để kiểm sự thật, không phải danh sách phải nói đủ".
  - `validateInterviewReply` nâng điểm 1–3 lên 4 khi chính nhận xét ghi "Không có thiếu sót lớn".
  - **Đã thử với AI thật:**

    | Câu trả lời | Điểm |
    |---|---|
    | Đúng ý, nói kiểu đời thường | 5 |
    | Sai rồi tự sửa đúng ở câu sau | 5 |
    | Sai hẳn | 1, kèm giải thích đúng chỗ nhầm |
- **TOEIC Writing và Speaking:** thêm `ETS_LEVELS` mô tả từng mức điểm (diễn giải ngắn từ hướng dẫn chấm của ETS) cho Q1–5, email, bài luận, đọc to, Q3–10 và Q11. Thêm `FAIR_RATING`: không trừ hai lần cho cùng một lỗi; chấp nhận cách diễn đạt khác; phân vân giữa hai mức mà nghĩa rõ thì chọn mức cao, nghĩa không rõ thì chọn mức thấp.
- **Đặt câu từ vựng** (`grade_sentence`): chấm theo nghĩa; câu hiểu được, dùng đúng nghĩa của từ thì đạt dù người bản xứ có thể viết khác.
- **Ngữ pháp:** đã được chatbot sửa ở lượt phục dựng (có nửa điểm, giữ hộp).
- **Test:** thêm một test vào `tests/prompts.test.js`, tổng 17 test đạt.

## Claude: mở web từ thư mục nào cũng đúng dữ liệu (2026-11-29)
- Có ba thư mục:
  - `E:\ai-thucchien`: dự án chính. Claude sửa code ở đây; dữ liệu thật nằm trong `data/user`.
  - `E:\ai-thucchien-hoc`: bản học ổn định, server 8777 chạy từ đây.
  - `E:\ai-thucchien-chatbot`: chỗ chatbot "Sửa app" làm việc.
- Trước đây, bấm `start.bat` trong một bản sao phụ sẽ mở ra dữ liệu rỗng, vì `data/user` chỉ có ở thư mục chính.
- `server/user-dir.js` (có test `tests/user-dir.test.js`): khi chạy từ git worktree phụ, server tự dùng `data/user` của thư mục chính. `TRAM_USER_DIR` vẫn được ưu tiên.
- **Cách mở hằng ngày:** bấm đúp `E:\ai-thucchien-hoc\start.bat`. Nếu server đang chạy rồi thì nó chỉ mở trình duyệt. Tắt server bằng cách đóng cửa sổ đen.

## Claude: ôn bằng câu/bài MỚI; kế hoạch ngày có Ôn tập, nặng hơn, làm trước được việc ngày mai (2026-11-29)
Người dùng hỏi vì sao ôn từ cũ, bài Kotlin cũ lại làm đúng câu/bài cũ. Câu trả lời là trước đây link Ôn tập mở lại chính mục đó. Ngoài ra họ muốn kế hoạch mỗi ngày có phần ôn tập, nhiều việc hơn, và cho phép làm luôn việc của ngày mai.

### Ôn tập bằng câu/bài khác, cùng kiến thức
- **Từ vựng (lật thẻ):** mỗi từ có 4 kiểu hỏi, gồm thấy từ đoán nghĩa, thấy nghĩa nhớ từ, điền từ vào câu ví dụ, và nghe đoán từ. Kiểu hỏi đổi theo số lần đã ôn: `vocabPromptKind(w, extra)`, với điểm bắt đầu theo `rng(hashStr(id))` để các kiểu được chia đều. `vocabCloze` tìm câu ví dụ có từ đó, nhận cả dạng chia s/es/d/ed/ing.
- **Kotlin:** route mới `#/kotlin/on/<id>` (`viewKotlinReview`), chọn bài ôn theo thứ tự:
  1. Một bài chưa làm cùng bài học, độ khó gần nhất (`kotlinReviewSibling`).
  2. Nếu hết bài, AI soạn bài mới cùng khái niệm qua task `kotlin_variant` (tier strong) trong `server/kotlin-variants.js`.
     - Server chạy thật lời giải của AI và chỉ nhận bài khi lời giải đạt, còn code khởi đầu phải chưa đạt. Sai thì soạn lại một lần, kèm lỗi.
     - Bài lưu ở `data/user/kotlin-variants.json` với id `<gốc>-btN`, chấm theo id này.
     - Chỉ chương 1–8. Chặn code đụng file, mạng hay tiến trình (`kotlinUnsafe`).
  3. Nếu vẫn không được, làm lại bài gốc từ code khởi đầu.

  Làm bài ôn đạt thì bài gốc được ghi hộp (`kotlinRecordReview`). Nút "Đổi bài khác" xin AI một bài mới.
- **DSA:** bài đã giải được ôn bằng bài khác cùng chủ đề, ưu tiên bài chưa làm (`dsaReviewPick`), link `#/dsa/<bài khác>?on-cho=<bài gốc>`. Giải đạt thì bài gốc được ghi hộp (`dsaRecordReviewFor`).
- **TOEIC:** đề làm kém được ôn bằng một đề mới cùng dạng (`?on=<id lượt cũ>`). Trên đầu đề nhắc lại tối đa 4 lỗi lần trước. Đề mới đạt từ 55% trở lên thì lượt cũ rời khỏi danh sách Ôn tập.
- **Phỏng vấn và Ngữ pháp** vốn đã hỏi câu mới mỗi lần nên không đổi.

### Kế hoạch ngày (`PLAN_V = 3`)
Ngày đã lưu ở bản cũ tự nâng cấp và giữ tiến độ.
- **Bước Ôn tập mới** (`kind: 'on_tap'`, nhóm "Ôn tập"):
  - Đếm mục cũ đến hạn hoặc còn yếu ở Phỏng vấn, DSA, Kotlin và TOEIC (`planReviewCounts`). Mục đã ôn hôm nay không tính lại.
  - Chỉ tiêu tối đa 6 (`ON_TAP_CAP`). Chip trên bước dẫn tới phần Ôn tập của từng mục.
  - Từ vựng và Ngữ pháp đã có bước riêng nên không đếm ở đây.
  - Nút "Đi" mở `#/on-tap/tiep-theo` (`resolveReviewNext`), vào thẳng mục ôn kế tiếp theo thứ tự Kotlin → TOEIC → Phỏng vấn → DSA.
- **Cách đếm:**
  - Phỏng vấn: thẻ đến hạn hoặc còn yếu tính vào Ôn tập (`ivCountsAsReview`), thẻ mới tính vào bước Phỏng vấn. Mỗi câu xong lượt hỏi đáp được tính ngay, không đợi cả buổi.
  - DSA: bài ôn tính vào Ôn tập (`dsaCountsAsReview`); nếu là bài chưa giải lần nào thì tính cả vào bước DSA.
  - Kotlin: làm đạt bài ở `#/kotlin/on/...` thì tính vào Ôn tập, mỗi bài gốc một lần mỗi ngày.
  - TOEIC: lượt mở từ Ôn tập, hoặc lượt thuộc dạng đề đang đến hạn hay còn yếu (`toeicCountsAsReview`), tính cả vào Speaking/Writing lẫn Ôn tập.
- **Nặng hơn:**
  - Ôn từ đến hạn tối đa 80 từ (trước là 60).
  - Ngữ pháp ít nhất 2 chủ điểm trước ngày thi.
  - Speaking ít nhất 2 bài.
  - Kotlin 2 bài.
  - Phỏng vấn (3 câu mới, id `job-iv`) và DSA (1 bài, id `job-dsa`) thành bước riêng mỗi ngày.
  - Bước `job` giờ chỉ xoay giữa các project, khi tới ngày gợi ý của lộ trình hoặc bật mở sớm (`rotatingJobKinds`).
  - Với dữ liệu thật ngày 29/11, kế hoạch có 10 bước, khoảng 215 phút học cộng 4 phiên khóa luận.
- **Làm trước việc ngày mai:**
  - Bước đã xong (trừ ôn từ đến hạn và Ôn tập) có nút "Làm luôn phần ngày mai" (`armWorkAhead`, đặt `ahead: true`).
  - Bấm nút thì kế hoạch ngày mai được soạn sẵn (`preplanned: true`) và trang mở bước đó. Từ đó phần làm thêm cùng loại ghi vào ngày mai (`applyEventAhead`).
  - Bước ngày mai làm xong trước được đánh dấu `doneAhead`. Sáng hôm sau `ensureDay` tính lại kế hoạch, nhưng `upgradeDayPlan` giữ bước đó ở trạng thái đã xong. Nếu cả ngày đã làm trước xong thì chuỗi ngày vẫn được giữ.
  - Trang Hôm nay có khối "Ngày mai đã làm trước".
- **Đã thử trên server thử 8780** (bản sao dữ liệu thật):
  - Kế hoạch bản cũ nâng lên 10 bước và giữ tiến độ.
  - Bấm "Làm luôn phần ngày mai" ở bước Kotlin thì ngày 30/11 được soạn sẵn và trang mở bài Kotlin kế tiếp; tải lại trang vẫn giữ lựa chọn.
  - "Đi" ở bước Ôn tập mở bài ôn Kotlin cùng bài học. Giải đạt thì Ôn tập lên 1/6 và bài gốc lên hộp 2.
  - Bài ôn do AI soạn ("Đổi thời gian sang giây", cho bài c01-l03-e2): lời giải chạy đạt trên kotlinc.
- **Test:**
  - `tests/core.test.js` 55 test, trong đó có test mới cho kiểu hỏi từ vựng, bài ôn khác, bước Ôn tập và làm trước ngày mai.
  - `tests/kotlin-variants.test.js` 5 test.
  - `tests/prompts.test.js` 18 test.

## Claude: Speaking chỉ dùng Whisper; sửa nút Chấm bài không bấm được (2026-11-29)
- **Người dùng báo:** nói xong, đợi Whisper nghe xong thì bấm Chấm bài không được.
- **Nguyên nhân:** commit Whisper `f135bf3` đổi nhầm `$$('[data-tr]')` thành `$('[data-tr]')` trong `grade()` của `runSpeaking`. `$` trả một phần tử nên `.forEach` văng lỗi ngầm, bấm Chấm bài không có gì xảy ra. Đã sửa lại `$$`.
- **Người dùng muốn bỏ chữ của trình duyệt (Web Speech), chỉ giữ Whisper:**
  - Luyện Speaking và phần nói của Thi thử không gọi `makeRecognizer` nữa. Lúc đang nói chỉ hiện thanh mức micro (`micMeterHtml`, `startMicMeter`, `recorder.level()` trong `makeRecorder`). 4 giây gần như im lặng thì nhắc kiểm tra micro.
  - Màn xem lại: ô chữ khóa trong lúc Whisper đang nghe. Whisper lỗi thì có nút "Thử lại" (blob vẫn giữ). Whisper không ra chữ, máy chưa có Whisper, hoặc không ghi được âm thì có dòng báo và người dùng gõ tay.
  - Sửa tay bản chữ thì đặt `userEdited` (trước đây cờ này không bao giờ được đặt). "Làm lại đề này" tăng `gen` để kết quả Whisper của lượt cũ về muộn không ghi vào lượt mới.
  - Thi thử: có Whisper thì sang câu tiếp ngay, Whisper điền chữ sau; Whisper lỗi thì thử lại một lần. Máy chưa có Whisper hoặc không ghi được âm thì hiện màn gõ lại (trước đây chỉ khi trình duyệt không có Web Speech). `C.mockCompleteSpeakingPart` không ghi đè bản chữ Whisper đã về bằng chuỗi rỗng.
  - Banner cảnh báo ở trang TOEIC và Thi thử giờ dựa trên `MediaRecorder` (ghi âm được không), không còn dựa trên Web Speech.
  - Phỏng vấn vẫn dùng nhận dạng của trình duyệt, vì cần cả tiếng Việt mà mô hình `small.en` chỉ nghe tiếng Anh.
- **Đã thử trên server thử 8780** (bản sao dữ liệu, micro giả phát `tra-loi.wav`):
  - Q5–7: thanh mức micro chạy. Câu 5–6 đã có chữ Whisper từ lúc đang làm câu sau.
  - Bấm Chấm bài lúc câu 7 còn chờ: nút đổi thành "Đang chờ Whisper nghe lại…", xong thì gửi `grade_speaking` đủ 3 câu `asr: 'whisper'`. Lệnh AI bị chặn trong lúc thử để khỏi tốn lượt.
  - Giả lỗi Whisper: hiện nút Thử lại, bấm vào thì câu đó có chữ.
  - Chưa thử trên trình duyệt: phần nói của Thi thử (có test cho `mockCompleteSpeakingPart`).
- **Realtime:** chưa làm. `small.en` trên máy này mất khoảng 12 giây cho 15 giây âm thanh, và mỗi lần chạy `whisper-cli` phải nạp lại mô hình 466 MB. Hướng khả thi là dùng `whisper-server.exe` (đã có sẵn trong `E:\Whisper\bin\Release`, giữ mô hình trong RAM) và gửi từng đoạn 4–8 giây, cắt ở chỗ im lặng, trong lúc nói.

## Claude: vì sao Whisper "không nghe ra giọng" — prompt từ đệm và micro kiểu điện thoại (2026-11-29)
- **Người dùng báo:** Whisper không nhận ra giọng họ nói.
- **Bằng chứng** (bản sao bản ghi thật `mx1bctnlfuhv9-0.webm`, Q1–2 đọc to lúc 11:02, và `mx07ljde7i0gi-0.webm` ngày 28/11; không ghi gì vào `data/user`):
  - Bản ghi có tiếng liên tục 36 giây, âm lượng ổn, gần như không bị vỡ tiếng (0,001% mẫu chạm trần).
  - **Lỗi 1, prompt từ đệm:** có `--prompt` từ đệm thì Whisper chỉ ra 12 từ đầu rồi bỏ qua 7–36 giây ("(inaudible)"); app còn tính đó là ngừng nói 23 giây. Bỏ prompt thì Whisper nghe hết.
  - **Lỗi 2, micro băng hẹp:** chỉ 0,03–0,11% năng lượng nằm trên 3,5 kHz, trong khi giọng đọc TTS thu qua đúng đường trình duyệt có 3,1–3,4%. Đây là dải tần cuộc gọi điện thoại (300–3.400 Hz), thường do micro tai nghe Bluetooth ở chế độ Hands-Free.
    - Âm s, sh, t, f mất hết. Với 15 giây đầu, `small.en` trả "(background noise drowns out other sounds)" / "[INAUDIBLE]".
    - Kết quả đổi hẳn giữa các lần chạy (số điện thoại bịa, lặp một câu 25 lần).
- **Đã sửa trong `server/whisper.js`:**
  - Không đưa prompt nào cho Whisper (bỏ `FILLER_PROMPT`); thêm `-mc 0` (không dựa vào chữ đoạn trước); tham số nằm trong `whisperArgs` (có test).
  - `energyProfile` / `voicedFrac` / `missedSpans` đo độ to từng 100 ms:
    - Ngưỡng là 3 lần tiếng ồn nền, nhưng không quá 30% độ to giọng nói.
    - Khoảng trống giữa các từ mà bản ghi vẫn có tiếng thì là `boSot`, không tính vào `khoangLang`; từ/phút chỉ tính phần nghe được.
    - Sót từ 3 giây trở lên hoặc lặp câu thì chạy lại một lần với `-bs 1 -bo 1` và lấy bản sót ít hơn (`chayLai`).
  - `parseWhisperJson` bỏ nhãn "(inaudible)", "[ Inaudible ]", "*laughs*" và đoạn lặp y hệt đoạn trước (`lap`).
  - `highBandRatio` / `isNarrowband` (FFT 512 điểm, tối đa khoảng 400 khung đang nói): tỉ lệ âm trên 3,5 kHz dưới 0,3% thì `metrics.bangHep = true`.
- **Giao diện:**
  - Lúc ghi âm hiện tên micro (`recorder.label`). Tên giống tai nghe Bluetooth (`micLooksBluetooth`: hands-free, bluetooth, airpods, buds…) thì cảnh báo ngay.
  - Màn xem lại báo đoạn bị sót (`boSotText`). Q1–2 không bảo gõ bổ sung, để khỏi che lỗi đọc.
  - Có dòng `data-wsh` khi `bangHep`.
  - `.wsp-line` chuyển sang `display: block` để biểu tượng không rớt dòng.
- **AI chấm** (`grade_speaking`):
  - Không còn nói Whisper "giữ từ đệm, chính xác với giọng non-native"; nhắc là nó có thể nghe nhầm hoặc bịa.
  - `boSot`: không coi là ngừng nói hay bỏ đọc.
  - `bangHep`: bản chữ không đáng tin, không chấm phát âm hay đuôi từ dựa vào nó.
- **Đã thử trên 8780:**
  - Micro giả phát bản sao giọng thật, nhãn giả "Headset (Galaxy Buds2 Pro Hands-Free AG Audio)".
  - Lúc ghi hiện tên micro và cảnh báo Bluetooth. Màn xem lại báo "không nghe ra chữ nào" kèm cảnh báo micro kiểu điện thoại cho cả 3 câu Q5–7.
- **Antigravity hiện chữ realtime khi nói:** đó là tính năng đọc micro dựng sẵn trong app Antigravity/`agy` (chế độ tương tác). `agy mic-serve` chỉ chuyển tiếng micro sang một phiên `agy` ở máy khác. Không có lệnh nào để app khác gửi âm thanh vào và nhận chữ trực tiếp.
- **Đã thử Gemini nghe file qua `agy -p`** (file WAV đặt trong thư mục làm việc của agy, model `gemini-4-hydrogen-medium`, chỉ dùng file giọng TTS mẫu):
  - Nghe được: 11 giây cho 13 giây âm thanh, chép nguyên văn, giữ cả "um", "uh".
  - Với bản đọc sai cố ý, Gemini giữ "Our hours have change", còn Whisper tự sửa thành "changed".
  - Đây là ứng viên thay Whisper để ra bản chữ (không realtime, mỗi phần nói tốn 1 lượt agy, giọng được gửi lên Google). Chưa làm, chờ người dùng quyết.
- **Hạn chế còn lại:**
  - Mất từ đệm (um/uh) trong số liệu, vì không còn prompt.
  - Mô hình `small.en` vẫn yếu với giọng Việt. Nếu micro tốt mà vẫn kém thì cân nhắc mô hình lớn hơn, nhưng sẽ chậm hơn nhiều trên CPU này.

## Claude: Speaking cho Gemini nghe bản ghi, lỗi thì Whisper (2026-11-29, người dùng "Ừ, làm đi")
- **Vì sao:** Whisper `small.en` nghe giọng người dùng qua micro kiểu điện thoại rất kém. Gemini qua `agy -p` nghe được file WAV đặt trong thư mục làm việc của agy.
- **So sánh trên bản sao bản ghi thật** (đọc to 36 giây, micro băng hẹp):
  - Whisper: "waiting for a call to call to 619-814-2480…"
  - Gemini: "Attention, passengers waiting for the a quarter, a quarter to five express train to station. This train will now pass on platform 7 instead of platform 3…", giữ cả lỗi thật như "29 dollar", "certificate certified".
  - Gemini mất 17–20 giây cho 36 giây âm thanh.
- **Server:**
  - `server/nghe-gemini.js`:
    - `transcribeGemini`: ghi WAV vào thư mục của hàng đợi, gọi task `transcribe_audio`, xóa file trong `finally`.
    - Bản ghi có tiếng dưới 0,5 giây thì không gửi Gemini, vì dễ bị bịa chữ.
    - `transcribeBest`: Gemini lỗi thì dùng Whisper và ghi `fallback`.
    - `pickEngine`: chọn công cụ nghe theo cài đặt và việc có agy hay không.
  - Hàng đợi agy riêng `aiNghe` (thư mục `data/user/agy-cwd-nghe`), để việc nghe không phải chờ sau các việc soạn sẵn.
  - Hàng đợi này "hết lượt" thì dùng Whisper ngay. Gemini được thử lại khi bấm Thử lại AI (`/api/ai/retry` gỡ cả hai hàng đợi) hoặc tự thử lại sau 10 phút.
  - `server/ai.js`: job `toolsOk` khi thử lại không bị dặn "Do not use any tools".
  - `/api/speech/transcribe` nhận `{ wav, kind }`, trả thêm `engine` và `fallback`.
  - `/api/speech/status` trả `engine`, `model`, `whisperOk`.
- **Task `transcribe_audio`** (`server/prompts.js`, tier `fast`):
  - `serverOnly`: `/api/ai/run` từ chối gọi.
  - Tên file phải khớp `ghi-<hex>.wav`.
  - Không bao giờ đưa đoạn văn hay câu hỏi vào prompt; dặn giữ nguyên lỗi và từ đệm.
  - Trả `{ text, unclear }`; `heard: false` thì báo lỗi để lùi về Whisper.
- **Số liệu nói khi dùng Gemini** (`whisper.js: metricsFromText`, `textWords`):
  - Thời gian nói và chỗ ngừng (`khoangLang` có `luc`) lấy từ độ to bản ghi.
  - Số từ và từ đệm lấy từ bản chữ.
  - Từ Gemini báo nghe chưa chắc thành `tuChuaRo` (p = 0,3, đánh dấu trong đối chiếu Q1–2).
  - `bangHep` vẫn đo như trước.
- **App:**
  - `asr` có thể là `'gemini'`. `C.daNgheLai(p)` nhận cả hai giá trị, và mọi chỗ trước đây kiểm `asr === 'whisper'` đã đổi sang hàm này.
  - Chữ trên màn hình ghi đúng tên công cụ đang nghe (`asrTen`). Nếu đã lùi về Whisper thì ghi rõ "(Gemini lỗi: …, đã dùng Whisper)".
  - Cài đặt có ô "Máy nghe lại bản ghi Speaking" (`asrEngine`: `gemini` mặc định hoặc `whisper`).
- **Chấm:** `grade_speaking` có đoạn mô tả riêng cho bản chữ của Gemini; `fluency_vi` bật cho cả Gemini.
- **Test:**
  - `tests/nghe-gemini.test.js` (6 test, hàng đợi agy giả).
  - `whisper.test.js` có thêm test `metricsFromText`.
  - `core.test.js` có thêm test Thi thử với Gemini.
- **Đã thử trên 8780** (micro giả phát giọng TTS):
  - Màn đầu và lúc ghi đều ghi "Gemini".
  - Câu 5–6 có chữ Gemini trong lúc làm câu sau, kèm số liệu và từ đệm.
  - Chấm bài gửi 3 câu `asr: 'gemini'` (lệnh AI chấm bị chặn trong lúc thử).
  - Ô Cài đặt hiện đúng.
- **Chưa thử:** phần nói của Thi thử chạy với Gemini trên trình duyệt (có test core), và trường hợp agy hết lượt trên máy thật (có test với hàng đợi giả).

## Claude: demo thử micro; chặn bản chữ "không nghe ra" ở bài đọc to; cảnh báo micro nhẹ hơn khi Gemini nghe; làm lại đúng đề (2026-11-29)
- **Demo** (chỉ có ở server thử, không nằm trong repo):
  - `scratchpad/demo-micro.html`, phục vụ ở `http://localhost:8780/demo` (đường thêm trong `scratchpad/test-server.js`; `/__test/whisper` cho Whisper nghe để so sánh).
  - Chọn micro, chọn kiểu thu (Chrome lọc hay thu thô), ghi rồi nghe lại, đo dải tần, cho Gemini và Whisper cùng nghe.
  - Kết quả người dùng (micro "External Microphone (Conexant ISST Audio)", Chrome lọc): âm cao 0,13%, vùng giữa 5,4%. Gemini khớp đoạn văn 99%, Whisper 83%.
  - Lỗi đầu tiên: người dùng mở tab `file://` mà khung trình duyệt tự mở khi tạo file, nên không có `core.js`. Trang giờ báo và chỉ sang `localhost:8780/demo`.
- **Vì sao "trong app Gemini không nghe được còn demo thì được":** không phải do đường đi trong app.
  - Từ lúc chuyển sang Gemini (11:50) tới 12:11, server 8777 không nhận lần nghe nào. Bài 11:02 và 11:07 là Whisper nghe.
  - Bản ghi 11:07 cho Gemini nghe 3 lần (2 lần `hydrogen-medium`, 1 lần `neon-high`) đều chỉ khớp 4–8%, vì bản thân bản ghi không nghe ra (micro lúc đó).
  - Bài 12:11 trong app: Gemini khớp 95%, micro không còn kiểu điện thoại.
  - Khác biệt duy nhất giữa app và demo là demo cho chọn micro, còn app dùng micro mặc định của Chrome (lúc ghi có hiện tên).
- **Chặn bản chữ không nghe ra** (`C.readingUnheard`, `readingDiff` trả thêm `heardTotal` và `heardMatched`):
  - Bài đọc to có độ khớp dưới 25% **và** dưới một nửa số chữ nghe được có trong bài thì coi là máy không nghe ra hoặc tự bịa.
  - Đọc dở dang (chữ nghe được đều có trong bài) không bị bắt nhầm. Có test với các bản chữ thật ngày 29/11.
  - Màn xem lại hiện dòng đỏ. Bấm "Chấm bài" lần đầu chỉ hiện thông báo và đổi nút thành "Vẫn chấm"; bấm lần nữa mới chấm.
  - Trang kết quả có banner trong mục "Đối chiếu với đoạn văn".
  - `grade_speaking` (`khongNgheRa`) dặn AI không chấm như đọc sai bài: phần đó cho 0, `reading_check` rỗng, và nói rõ cần ghi âm lại.
- **Micro kiểu điện thoại khi Gemini nghe:**
  - Màn xem lại chỉ nhắc nhẹ (không tô đỏ). Cảnh báo micro Bluetooth lúc ghi cũng nhẹ hơn.
  - Prompt chỉ dặn đừng bắt lỗi riêng đuôi -s/-ed/-t và âm s/sh/f/th; với Whisper vẫn giữ lời dặn "UNRELIABLE".
- **Làm lại đúng đề:** trang kết quả (mở từ Lịch sử cũng vậy) có nút "Làm lại đúng đề này" (`#/toeic/<dạng>?lam-lai=<id>`), dùng lại đúng đề của lượt đó. Màn xem lại trước khi chấm vẫn có "Làm lại đề này".
- **Đã thử trên 8780:**
  - Nút làm lại mở đúng bài cũ.
  - Với kết quả nghe giả kiểu Gemini bịa chữ: dòng đỏ hiện, lần bấm đầu không gửi chấm, lần hai gửi đúng đoạn văn cũ.
  - Cảnh báo micro hiện ở dạng nhẹ.

## Claude: chấm Speaking có NGHE GIỌNG theo tiêu chí TOEIC (2026-11-29, người dùng "Ừ, làm đi")
- **Vì sao:** trước đây `grade_speaking` chỉ đọc bản chữ, nên phát âm và ngữ điệu chỉ được đoán từ chữ nghe sai (prompt còn ghi "Intonation cannot be heard from a transcript"). Q1–2 cũng chỉ có một điểm. Người dùng muốn chấm đúng tiêu chí TOEIC, có ngữ điệu.
- **Thử trước:** Gemini `neon-high` mở được file `.webm` app đang lưu. Với bài 12:11 nó chấm Phát âm 2/3 và Ngữ điệu & trọng âm 2/3, có dẫn chứng theo giây khớp các lỗi đã biết. Mất khoảng 60 giây.
- **Server:**
  - Task có `audio: true` (`grade_speaking`) thì `/api/ai/run` gọi `NgheGemini.ganBanGhi`: chép `recordings/<attemptId>-<i>.webm` vào thư mục của hàng đợi `ai` với tên `cham-<hex>-<i>.webm`. Job được dùng công cụ đọc file (`toolsOk`), và file bị xóa trong `finally`.
  - Phần không có bản ghi thì `null`, phần đó chấm theo chữ.
- **Prompt** (`server/prompts.js`, chỉ khi có bản ghi):
  - `AUDIO_HEAD` thay `HEAD` (chỉ được mở các file âm thanh có tên trong prompt; tên file kiểm bằng `safeAudioFile`). `NGHE_GIONG` dặn nghe hết file, chấm phát âm, ngữ điệu, trọng âm và trôi chảy chỉ từ tai nghe.
  - Q1–2 dùng `READ_AUDIO_RATE` cộng `ETS_READ_AUDIO`: hai thang 0–3, `pronunciation` và `intonation_stress`. Các dạng khác thêm `DELIVERY_RULE` (giọng nói tính vào điểm như ETS).
  - Mỗi phần có `delivery: [{ t, type, note_vi }]`, trong đó `type` là pronunciation, intonation, stress hoặc fluency; thêm `heard` ở mức trên cùng.
  - `validate`:
    - `ngheGiong = có bản ghi && heard !== false`.
    - Q1–2: điểm câu là trung bình hai điểm con (làm tròn 0,5). Nhờ vậy `attemptRawScore`, quy đổi 0–200 và Thi thử không phải đổi.
    - Dẫn chứng được làm sạch (mốc giây 0–600, tối đa 12 mục).
- **App:**
  - `buildGradeInput` gửi thêm `attemptId`.
  - Luyện tập: bấm Chấm bài thì đợi `uploadRecordings` xong ("Đang lưu bản ghi…") rồi mới chấm. Thi thử đã lưu bản ghi trong lúc thi.
  - Màn chờ ghi "AI đang nghe giọng và chấm bài… thường 1–2 phút".
  - Trang kết quả:
    - Badge "AI đã nghe giọng của bạn" hoặc "Chấm theo bản chữ, chưa nghe giọng"; bài cũ có bản ghi thì có thêm nút "Chấm lại có nghe giọng".
    - Q1–2 hiện hai điểm con. Mục mới "Phát âm, ngữ điệu, trọng âm (AI nghe giọng của bạn)" có trình phát và nút mốc giây.
    - Bấm mốc thì `ngheTuMoc` tải bản ghi về dạng blob (webm của MediaRecorder không có độ dài, nên ép tính bằng `currentTime = 1e101`) rồi phát từ trước mốc 1 giây.
  - Điểm hiển thị dùng `fmtScore` (có nửa điểm).
- **Test:**
  - `tests/prompts.test.js`: prompt và validate ở chế độ nghe giọng, tên file lạ bị bỏ.
  - `tests/nghe-gemini.test.js`: `ganBanGhi` chép, trả null cho phần thiếu, dọn file, chặn mã bài lạ.
- **Đã thử trên 8780** (bản sao bài 12:11 trong dữ liệu thử):
  - Bấm "Chấm ngay": server chép bản ghi cho agy; `neon-high` chấm xong trong khoảng 1 phút. Kết quả: Phát âm 2/3, Ngữ điệu 2/3, 10 dẫn chứng có mốc giây; bấm mốc 0:27 thì phát từ giây 26.
  - Luyện Q5–7 (micro giả, chặn lệnh AI): 3 bản ghi lưu xong rồi mới gửi chấm kèm `attemptId`.
- **Chưa thử trên trình duyệt:** phần Thi thử chấm có nghe giọng (dùng chung `buildGradeInput` và server).

## Claude: thi lại đúng đề thi thử, bảng Q8–10 có tiêu đề cột, giọng đọc tự nhiên hơn, kho đề lớn và chống trùng, khởi động lại không mất bài (2026-11-29)
- **Khởi động lại server không làm hỏng tab đang mở** (`server/revs.js`, `tests/revs.test.js`):
  - Trước đây `revs` là `Date.now()` lúc server bật, nên mỗi lần khởi động lại (cập nhật, Áp dụng ở "Sửa app", `start.bat`) tab đang mở bị báo "stale". Ngày 29/11 người dùng mất bài Q5–7 lúc 12:22.
  - Giờ `bumpRev` ghi `data/user/revs.json` (số phiên bản kèm mtime của `state.json`/`vocab.json`). Lúc khởi động, file không bị sửa từ bên ngoài thì dùng lại số cũ, bị sửa thì cấp số mới.
  - Đã thử trên 8780: lưu, khởi động lại, lưu bằng số cũ → 200.
- **Thi lại đúng đề thi thử:**
  - `C.mockRedoSections` dựng lại các phần thi từ đề đã lưu trong bài làm (phần thi thử không lưu đề riêng).
  - Trang kết quả thi thử có nút "Thi lại đúng đề này", tạo bài thi mới với mã mới; bài cũ giữ nguyên. Đang có bài thi dở thì báo, không ghi đè.
  - Làm lại một phần: mở phần đó rồi bấm "Làm lại đúng đề này". Writing trong thi thử cũng vậy.
- **Bảng Q8–10:**
  - `BUFFER.s_q810` giờ đòi `details`, `columns` (2–4 tiêu đề cột), `rows` (mỗi dòng đủ ô) và `notes`.
  - `q810Normalize` ghép thành `lines` (dòng tiêu đề cột đứng đầu bảng) cộng `cols`. `infoHtml` vẽ dòng trùng `cols` thành `<thead>`.
  - Đề cũ trong kho (không có `cols`) vẫn hiện như trước.
  - Đã thử Gemini soạn thật: "Time | Activity | Presenter | Room", câu 9 cài đúng bẫy.
- **Giọng đọc:**
  - Trước đây app chỉ nhận ra giọng "Natural/Online" (chỉ có ở Edge). Trong Chrome nó rơi về giọng SAPI đầu tiên (Microsoft David), nghe như máy.
  - `C.voiceScore`, `rankVoices`, `pickVoices` xếp thứ tự Natural > Online > Google > giọng mạng khác > giọng tự nhiên của Windows > SAPI, giọng Mỹ trước.
  - `speak()` đọc từng câu (`C.splitSpeech`, tránh lỗi giọng Google tự ngắt sau khoảng 15 giây) và có mã lượt `speakGen` để lời đọc cũ không chen vào.
  - `role: 'caller'` dùng giọng thứ hai cho người gọi và câu hỏi ở Q8–10 (cả luyện lẫn thi thử).
  - Cài đặt có khối "Giọng đọc": chọn giọng và tốc độ, lưu bằng localStorage `tram.giong`/`tram.tocdo` theo từng trình duyệt; có nút Nghe thử, và báo khi trình duyệt chỉ có giọng máy.
- **Kho đề** (`server/kho-de.js`, `tests/kho-de.test.js`):
  - Danh sách tình huống tự viết cho từng dạng (Q1–2: 54, Q5–7: 54, Q8–10: 32, Q11: 34, Email: 30, Luận: 26). Mỗi lượt soạn bốc tình huống chưa dùng gần đây (`buffer.recentSeeds`) và đưa vào prompt (`seedLine`).
  - Chặn trùng theo nội dung (Jaccard từ nội dung ≥ 0,5) so với kho và 200 đề gần đây (`buffer.recentFp`).
  - `recent` giữ 150 chủ đề; prompt tránh 40 chủ đề gần nhất.
  - Kho lớn hơn: Q1–2 có 8, Q5–7 có 6, Q8–10 có 5, Q11 có 8, Email 6, Luận 6.
  - Không chép đề thật của ETS/IIG trên mạng (có bản quyền).
- **Chưa làm:** ảnh Q3–4 và Writing Q1–5 vẫn chỉ có 32 ảnh CC0. Muốn nhiều ảnh hơn thì cần tải thêm ảnh CC0 (phải xin phép tải).

## Chấm Speaking/Thi thử chạy nền & đồng bộ giữa các tab (2026-11-29)
- **Nguyên nhân lỗi ghi đè (409) khi đợi chấm Speaking:** vòng chấm Thi thử (`viewMockResult`) trước đây nằm trong view cục bộ và có `if (dead) break`, nên rời trang trong cùng 1 tab sẽ dừng chấm. Người học phải mở tab thứ 2 để làm việc khác; hai tab cùng lưu `PUT /api/state` với `baseRev` chung nên liên tục đẩy lệch số phiên bản và bắt F5.
- **Chấm nền trong cùng 1 tab (`js/app.js`, `css/app.css`):**
  - Đưa trạng thái chấm Thi thử (`MOCK_GRADES`, `startMockGrading`) và bài lẻ (`ATTEMPT_GRADES`, `gradeAttempt`) ra cấp ứng dụng, bỏ `if (dead) break`.
  - Thanh trên cùng hiện `.grade-pill` (`Đang chấm x/6` hoặc `Đang chấm Speaking…`), bấm vào nhảy về màn tiến độ; mở lại bài/thi thử đang chấm sẽ nối lại bộ đếm thay vì chấm trùng.
- **Lưu bản vá riêng + tự gộp trên server (`js/core.js`, `server/revs.js`, `server/server.js`):**
  - Hàm thuần `applyAttemptGradeResult`, `applyStudyPlanPatch`, `applyStatePatch`, `applyStatePatches` trong `js/core.js`; nhật ký bản vá `recordPatch`, `findRebasePatches` trong `server/revs.js`.
  - API `POST /api/state/patch` cập nhật kết quả chấm bài và kế hoạch ôn trực tiếp vào `state.json` trên đĩa mà không ghi đè tiến độ mục khác.
  - `PUT /api/state`: nếu giữa `baseRev` và `revs.state` chỉ có các bản vá chấm bài / kế hoạch ôn (không có tab khác ghi cả state), server tự gộp các bản vá đó vào dữ liệu gửi lên và trả `200` kèm `mergedPatches`; nếu có tab khác ghi cả state thì vẫn trả `409` như cũ.
- **Đồng bộ êm giữa các tab (`js/app.js`):** dùng `BroadcastChannel('tram-hoc-sync')` để tab khác áp dụng bản vá chấm bài ngay trong bộ nhớ và tự kéo bản mới khi đang rảnh (`pullLatest`), tránh báo ghi đè oan. Sửa `flushVocabNow` / thêm `flushStateNow` chờ trọn chuỗi lưu đang xếp hàng.
- **Kiểm tra:** `node --check` mọi file đã sửa đạt; `node scripts/check-content.js` hợp lệ; 24/24 file test trong `tests/` đạt (0 dòng `✗`), có thêm test mới trong `tests/core.test.js`, `tests/revs.test.js`, `tests/sync.test.js`.
- **Sửa tạm dừng & đặt lại giờ phần Writing trong Thi thử (`js/core.js`, `js/app.js`, `tests/core.test.js`):**
  - Sửa 2 lỗi: (1) nút "Tạm dừng (lưu tiến độ)" gán `location.hash = '#/thi-thu'` trùng URL đang mở nên không kích hoạt `hashchange` để thoát bài thi; (2) `mockWritingSectionStatus` tính theo đồng hồ tường nên không đứng giờ khi tạm dừng.
  - Thêm `pausedAt`/`pausedMs`, `mockPauseWritingSection`, `mockResetWritingSection` (và nối lại trong `mockStartWritingSection`); rời trang khi đang viết cũng tự đóng băng đồng hồ. Thẻ "Bài thi thử đang làm dở" hiện trạng thái đồng hồ và nút **"Làm lại từ đầu Q… (đủ X phút)"** để làm lại riêng phần đang dở mà giữ nguyên các phần trước đã xong.

## Claude: album từ vựng theo đề tài, mức B1–B2; đặt lại tên album dễ chọn (2026-11-30, người dùng "Duyệt, làm đi")
Người dùng than kho từ "chỉ có mỗi công sở", tên album khó chọn, muốn từ B1–B2 (đã TOEIC 915), nhiều đề tài, nguồn uy tín.
- **Vì sao trước đây toàn công sở:** kho cũ 153 album / 15.055 từ chia theo *danh sách nguồn* (TSL 13, BSL 12, NAWL 4, NGSL 29, NGSL 31K 95), không album nào theo đề tài hay ghi trình độ. Album đang học dở là TOEIC nhóm 1 và Công sở nhóm 1, đều về công sở. Theo CEFR-J, tỉ lệ B1–B2 của từng nhóm: TOEIC 47%, Công sở 35%, Học thuật 31%, Cốt lõi 43% (55% là A1–A2), Mở rộng 17% (80% ngoài A1–B2).
- **Nguồn mới:** CEFR-J Wordlist 1.5 (Yukio Tono, TUFS; dùng miễn phí cả thương mại, phải ghi nguồn). Tải 1 file 233.214 byte từ `openlanguageprofiles/olp-en-cefrj` (người dùng đồng ý), lưu ở `data/user/import/wordlists/cefrj/` kèm `NGUON.md` (thư mục mới, không đụng file cũ). Không chép Oxford 3000/5000 hay EVP.
- **Album đề tài:** `data/wordlists/topic-albums.json` (trong git), dựng bằng `node scripts/build-topic-albums.js` từ `data/wordlists/topic-assign.json`.
  - 94 album, 4.508 từ (B1 2.132, B2 2.376), mỗi album 23–60 từ, một đề tài × một mức, phần 1 là từ hay gặp nhất (xếp theo hạng tần suất NGSL 31K).
  - 19 đề tài: Sức khỏe & y tế, Thể thao, Du lịch & đi lại, Môi trường & thiên nhiên, Khoa học & công nghệ, Giáo dục, Tiền bạc & tài chính cá nhân, Truyền thông & tin tức, Mua sắm & dịch vụ, Nhà cửa & đời sống, Ẩm thực, Giải trí & nghệ thuật, Tính cách & cảm xúc, Gia đình & quan hệ, Thành phố & cộng đồng, Xã hội & pháp luật, Công việc, Kinh doanh & kinh tế, Lập luận & nêu ý kiến (Writing/Speaking). Thêm 3 nhóm "Từ đa dụng" (động từ / tính từ & trạng từ / danh từ) cho 1.685 từ không thuộc đề tài nào.
  - Cách phân: Trạm học phân 2.675 từ, nhãn CEFR-J 148 từ, theo từ loại 1.685 từ. Loại 49 từ lóng/thô/tiền tố (`exclude`).
  - Tên album là khóa: `B2 · Sức khỏe & y tế · phần 1/2`.
- **Đổi tên album cũ, giữ tiến độ:** khóa `album` trong `vocab.json` giữ nguyên, chỉ đổi chữ hiện ra (`C.albumTitle`, `ALBUM_TITLE_RULES`): "TOEIC · Từ hay gặp trong đề · phần 1/13", "Kinh doanh & công sở · phần 1/12", "Học thuật (IELTS) · phần 2/4", "Nền tảng A1–B1 (dễ, nên Lướt nhanh) · phần 1/29", "Tần suất tới hạng 15.000 (lẫn lộn đề tài) · phần 41/95". Thẻ album cũ có dòng tỉ lệ trình độ (`C.levelMixLabel`), ví dụ "B1 24% · B2 23% · A1–A2 30% · ngoài A1–B2 23%".
- **Server (`server/topic-albums.js` mới, `server/wordlists.js`):** `loadWordlistCatalog` ghép album đề tài (đứng đầu) với kho cũ; `loadLevelMap` đọc CSV CEFR-J nếu có (đủ A1–B2), không có thì chỉ biết B1/B2. `summarizeCatalog` trả `title`, `level`, `topic`, `mix`, `ownCount` (từ nhập đúng từ album này), `elsewhereCount` (từ đang chờ học ở album khác), `topics`, `topicGroup`. Nhóm đổi tên: Đề tài B1–B2, TOEIC, Kinh doanh & công sở, Học thuật (IELTS), Nền tảng (dễ), Tần suất (lẫn lộn).
- **Core:** `albumStatusInfo` có thêm `ownCount`/`elsewhereCount`: album chưa nhập mà sổ có sẵn vài từ từ nguồn khác giờ ghi "chưa nhập" (trước ghi nhầm "đã học hết phần đã nhập (2/42)").
- **Giao diện (`js/app.js`):** Kho album mở sẵn, mặc định nhóm "Đề tài B1–B2", có lọc mức (Cả B1 và B2 / B1 / B2) và chọn đề tài; nút nhóm ghi số album. Tên mới hiện ở thẻ album, ô chọn album (Học từ mới, Lướt nhanh; chia optgroup theo nhóm, đủ mọi album thay vì 60 album đầu), nhãn từ trong sổ, thông báo. Dòng nguồn ghi CEFR-J.
- **Prompt:** `word_learn`/`new_word_cards` soạn giải thích và câu đoán nghĩa theo đề tài của album.
- **Test:** `tests/topic-albums.test.js` (mới), thêm test trong `tests/wordlists.test.js`, `tests/core.test.js`. `wordlists.test.js` cần chép `data/user/import` vào worktree.
- **Đã thử trên 8780 (dữ liệu thử ở scratchpad, AI tắt bằng agyPath giả):** lọc B2 + Môi trường ra đúng 2 album; Nhập sổ "B2 · Môi trường & thiên nhiên · phần 1/2" thêm 54 từ; TOEIC/Nền tảng/Tần suất hiện tên mới và tỉ lệ trình độ; ô chọn ở Học từ mới và Lướt nhanh đúng; màn 375 px không tràn ngang. Chưa thử học một lượt có AI soạn thẻ cho album đề tài.

## Claude: học trên điện thoại cùng Wi-Fi, có mã PIN (2026-11-30, người dùng "Làm đi")
Người dùng muốn nằm học trên điện thoại. Không deploy lên Render được: AI qua `agy` đăng nhập trên máy, dữ liệu `data/user` không có trong git và gói miễn phí của Render xóa file khi khởi động lại, Whisper/g++/kotlinc/phòng lab Android/"Sửa app" đều cần máy tính. Người dùng chọn "cùng Wi-Fi + mã PIN" (không chọn Tailscale).
- **Server (`server/server.js`, `server/phone.js` mới):**
  - Cổng 8777 giữ nguyên chỉ nhận localhost. Bật trong Cài đặt thì mở thêm cổng `PORT + 10` (8787; `--phone-port` hoặc `PHONE_PORT` để đổi) ở `0.0.0.0` (`TRAM_PHONE_HOST` để đổi khi thử).
  - Cấu hình ở `data/user/phone.json` (`on`, `pin` 6 số, `secret` ký cookie). Bật rồi thì khởi động lại server sẽ tự mở cổng.
  - Cổng điện thoại: Host phải là IP mạng nội bộ (chống DNS rebinding), Origin phải cùng nguồn. Chưa có cookie thì chuyển sang `/dang-nhap` (API trả 401 `phone_login`).
  - Sai PIN quá 8 lần trong 10 phút thì khóa theo IP (429). Cookie `tram_phone` HttpOnly, SameSite=Strict, 30 ngày; đổi PIN thì cookie cũ hết hiệu lực.
  - Chặn ở cổng điện thoại: `/api/fixbot*`, `/api/phone*`, ghi `/api/settings`, ghi `/api/roadmap/project`.
  - API máy tính: `GET/POST /api/phone` (`{on}`, `{newPin:true}`).
- **Giao diện:**
  - Cài đặt có khối "Học trên điện thoại": nút bật/tắt, mã PIN, địa chỉ (`Phone.lanUrls`, bỏ card ảo VMware/WSL, Wi-Fi đứng đầu), ghi chú tường lửa kèm lệnh `New-NetFirewallRule` cho cổng, cách dùng điểm phát Wi-Fi, máy không được ngủ.
  - Mở từ điện thoại (`REMOTE`): không có nút "Sửa app"; Cài đặt chỉ còn giọng đọc; Speaking báo trình duyệt chặn micro vì không có https.
- **Đã kiểm:**
  - `tests/phone.test.js` (8 test). Mọi file trong `tests/` đạt, `check-content.js` đạt.
  - Server thử 8780 + cổng điện thoại 8790 ở 127.0.0.1 (dữ liệu thử): chưa PIN → 302; sai PIN → 401; đúng PIN → 303 + cookie; đổi PIN → cookie cũ 401; `/api/fixbot`, `/api/phone`, PUT settings → 403; Host lạ, Origin lạ → 403; quá số lần sai → 429; tắt → cổng đóng.
  - Trang PIN và app trên màn 375 px. "Sửa app" không gắn khi hostname không phải localhost (chạy `fixbot-ui.js` trong vm).
- **Chưa kiểm:** điện thoại thật qua Wi-Fi. Máy này chỉ có quy tắc tường lửa cho node.exe ở profile Public, còn Wi-Fi đang là Private, nên có thể phải chạy lệnh `New-NetFirewallRule` (quyền admin) ghi trong Cài đặt.

## Claude: Nghe rồi gõ hỏi thêm có nhớ nghĩa không (2026-12-01)
Người dùng: nghe ra từ không có nghĩa là nhớ nghĩa, quên nghĩa cũng phải về hộp 1.
- `C.dictationOutcome(typed, word, recall)`: gõ sai hoặc bỏ qua thì xong luôn (sai). Gõ đúng thì trả `needRecall`; người học bấm **Quên nghĩa (1)** hoặc **Nhớ nghĩa (2)** (giống Lật thẻ). Nghĩa che cho tới khi bấm. Quên nghĩa thì `review(false)`: hộp 1, ôn lại ngày mai.
- `gameDictation` có 3 bước: `type` → `recall` → `result`. Màn tổng kết tách "Nghe đúng" và "Nhớ nghĩa"; danh sách "Từ về hộp 1" có nhãn "quên nghĩa" / "nghe sai". XP chỉ tính từ nghe đúng và nhớ nghĩa.
- Đã thử trên 8780 (dữ liệu thử): Quên → hộp 1, hẹn ngày mai; Nhớ → hộp 1 lên 2; gõ sai → hộp 1. Test mới trong `tests/core.test.js`.

## Claude: sổ từ có phân trang, lọc theo hộp và tự chuyển hộp (2026-12-01, người dùng "Làm đi")
Người dùng: không xem được hết từ (danh sách chỉ hiện 60 từ đầu); muốn tự gán hộp vì thấy một số từ nằm sai hộp.
- **Core:**
  - `C.setWordBox(w, box, today)`: hộp 1 ôn ngay hôm nay; hộp 2–5 ôn lại sau 2/4/8/16 ngày. Giữ `n`/`ok`/`lapses`, ghi `boxSetAt`.
  - Từ `known` chuyển xuống dưới hộp 4 thành `learning`; từ `new` không đổi.
  - `C.wordBoxFilter(w, '' | 'due' | '1'..'5', today)`, `C.pageList(list, page, perPage)`.
- **Trang Từ vựng:**
  - "Sổ từ đang ôn" và "Từ mới đang chờ học" chia trang 50 từ (‹ Trước / Sau ›, "Trang x/y · từ a–b / tổng", ở cả đầu và cuối danh sách).
  - Thêm ô lọc theo hộp (Mọi hộp / Đến hạn hôm nay / Hộp 1–5, kèm số từ).
  - Nhãn "Hộp N" thành ô chọn `.box-sel`; đổi thì lưu, báo ngày ôn mới, vẽ lại số từng hộp và giữ bộ lọc, trang.
  - `addWord` vẽ lại sổ bằng hàm của trang (`wordListRefresh`) để giữ bộ lọc và trang.
- **Đã thử trên 8780 (dữ liệu thử):** 632 từ thành 13 trang; lọc Hộp 4 còn 403 từ; chuyển "payroll" sang hộp 1 thì server lưu box 1, ôn hôm nay, số hộp 4 còn 402. Tab Từ mới 339 từ thành 7 trang. Màn 375 px không tràn ngang.
- **Thêm (2026-12-01):** Nghe rồi gõ dùng được không cần chuột. `C.dictationKeyAction(phase, key, typed, shift)`:
  - Khi gõ: Enter lúc ô trống thì nghe lại; Shift+Enter thì nghe chậm, không chấm; Enter lúc có chữ thì chấm.
  - Khi tự đánh giá: 1/2 như trước; Enter thì nghe lại.
  - Có dòng nhắc phím dưới ô gõ. Đã thử phím thật trên 8780.

## Claude: album từ vựng B1–C2 từ 3 nguồn (2026-12-01, người dùng "giữ lại B1 đi, còn lại làm như kế hoạch")
Người dùng muốn thêm nhiều từ B2, C1 có nguồn uy tín (ban đầu muốn bỏ B1 dễ, sau đổi ý giữ B1). Collocation, idiom, paraphrasing là các đợt sau, chưa làm.
Spec: `docs/superpowers/specs/2026-12-01-tu-vung-b2-c1-design.md`, kế hoạch: `docs/superpowers/plans/2026-12-01-tu-vung-b2-c1.md`.
- **Đã rà nguồn:**
  - Dùng: CEFR-J 1.5 (A1–B2), Oxford 3000/5000 (B2 1.298, C1 1.276 từ; OUP, chỉ lưu trong máy), Octanove C1/C2 (C1 1.009, C2 946 từ; CC BY-SA 4.0).
  - Không dùng: EFLLex (xếp mức theo lần xuất hiện đầu trong sách đọc, nhiễu), Kelly (chỉ theo tần suất, máy chủ Leeds hỏng, NC), EVP (không có bản tải), Academic Collocation List của Pearson ("All rights reserved").
  - File gốc ở `data/user/import/wordlists/{oxford,octanove}/` (có NGUON.md). Oxford lưu từ trang danh sách mở trong trình duyệt, dạng `B2: … / C1: …` (mức thấp nhất của từ = nghĩa chính).
- **Luật mức (`TA.effectiveLevel`):** cao hơn giữa CEFR-J và Oxford. Từ hai nguồn đó không có thì lấy Octanove.
  - Octanove ghi mức theo nghĩa hiếm (behind A1, firm B1 đều có nghĩa C1). Để nó nâng thì 204 từ quen bị đẩy lên C1/C2, nên nó chỉ hiện ở nhãn.
- **Kết quả:** 163 album, 7.072 từ: B1 1.279 · B2 2.886 · C1 2.063 · C2 844 (trước: 94 album, 4.508 từ B1–B2). 1.484 từ CEFR-J được nâng mức theo Oxford.
  - Đề tài dưới 10 từ ở một mức thì dồn về nhóm đa dụng (`minSize`).
  - Album dựng ra ở `data/user/wordlists/topic-albums.json` (gitignored vì có mức Oxford). Không có file này thì server dùng bản B1–B2 trong git như cũ.
- **Phân đề tài 2.352 từ mới:** Neon (đợt P, `.claude/jobs/neon/run-P.sh`, `dot-P.md`, 4 phần, khoảng 8 phút/phần). Kiểm bằng `check-de-tai.js` (đủ từ, không trùng, id hợp lệ, đa dụng 16–18%), Claude đọc mẫu 60 từ. Đã gộp vào `assign` trong `data/wordlists/topic-assign.json`.
- **Code:**
  - `server/topic-albums.js`: `parseOctanoveRows`, `parseOxfordLevels`, `mergeLevels`, `effectiveLevel`, `packLevels`/`levelLabel`, `maxLevelMap`; `levelMix(words, map, upToC)` đếm thêm C1/C2.
  - `scripts/build-topic-albums.js`: thêm `--oxford`, `--octanove`, `--out`, `--todo` (xuất từ mới chưa có đề tài).
  - `server/wordlists.js`: `loadTopicAlbums(root, userDir)` ưu tiên file người dùng. `/api/wordlists` trả thêm `levels`, `topicSources`, `wordLevels` (`{từ: "cj,ox,oc"}`).
  - `js/core.js`: `wordLevelLabel`; `levelMixLabel` có C1/C2 khi `scale: 'C2'`.
  - `js/app.js`: nhóm "Đề tài B1–C2", lọc Mọi mức/B1/B2/C1/C2, dòng nguồn ghi đủ 3 nguồn, nhãn "CEFR-J B1 · Oxford C1" trên thẻ Học từ mới và Lướt nhanh. `WORDLIST_META` giữ mức/nguồn vì `WORDLISTS` bị xóa sau mỗi lần nhập album.
- **Album cũ:** tên album là khóa trong sổ. Album đề tài cũ đổi tên (ví dụ "B1 · Sức khỏe & y tế · phần 1/2") thì từ chờ học của nó hiện ở nhóm "Đã nhập", nhãn "Album đề tài bản cũ", vẫn Học ngay / Lướt nhanh được. Không sửa `vocab.json`.
- **Đã kiểm:**
  - Mọi file trong `tests/` đạt (`topic-albums` 12, `wordlists` 11, `core` 70), `check-content.js` đạt.
  - Server thử 8782 (bản sao dữ liệu ở scratchpad, AI tắt bằng agyPath giả): lọc C1 + Kinh doanh ra 2 album (shareholder, yield, acquisition, dividend…); nhập album C1 rồi Lướt nhanh thì thẻ "summit" hiện "CEFR-J B1 · Oxford C1"; không lỗi console.
- **Chưa kiểm:** nhãn trên thẻ Học từ mới (cần AI soạn thẻ). 8777 chưa cập nhật (cần khởi động lại server vì sửa server/).
- **Thấy khi thử, chưa sửa (có từ trước):** ở khung rộng khoảng 620 px, thanh trên cùng (đồng hồ khóa luận, chuỗi ngày) làm trang tràn ngang.

## Neon: đợt Q — game Bẫy collocation (2026-12-01)
Spec: `docs/superpowers/specs/2026-12-01-cum-tu-paraphrase-idiom-design.md` (phần 1).
- **Đã làm:**
  - `data/wordlists/collocations.json` (mới, 140 mục tự soạn, kèm `check` để tra Oxford / Cambridge): 80 mục `type: "verb"` (`make-do`: 20, `take-have-give`: 20, `pay-catch-keep`: 16, `cong-so`: 24) và 60 mục `type: "fix"` (`loi-nguoi-viet`: 60, nhiều mục hỗ trợ đáp án thay thế bằng `|`).
  - `scripts/check-collocations.js` (mới): kiểm schema theo `type`, đúng một `"____"`, 4 `options` khác nhau chứa `answer`, `id` duy nhất dạng chữ thường-gạch-nối, không trùng `phrase`/`wrong`, lựa chọn đầu của `right` xuất hiện trong `fixed` và `fixed !== wrong`; in tổng theo `type` và `group`, thoát mã 1 nếu có lỗi. Đã nối `validateCollocations` vào `scripts/check-content.js`.
  - `js/core.js`: thêm `XP.colloc_ok` (3) / `XP.colloc_hint` (2) và các hàm thuần `collocNormalize`, `collocCheck`, `collocHint`, `collocReviewList`, `collocPick` (ưu tiên mục đến hạn / còn yếu theo `srsReviewReason`, sau đó mục chưa làm trộn xen kẽ `verb` và `fix`, không lặp; hỗ trợ `reviewOnly` và `focusId`).
  - `tests/core.test.js`: thêm test cho `collocNormalize`, `collocCheck` (`verb`, `fix` một/nhiều đáp án `|` và nguyên câu `fixed`), `collocHint`, `collocReviewList`, `collocPick`, `srsRecord` (quality 5/3/1) + `srsBoxCounts`, và kiểm toàn bộ dữ liệu thật `data/wordlists/collocations.json`.
  - `js/app.js` & `css/app.css`:
    - Tải `data/wordlists/collocations.json` khi khởi động, thêm `S.colloc` lưu trạng thái SRS theo từng `id` bằng `srsRecord` (đúng ngay → 5, đúng sau gợi ý → 3, sai → 1).
    - Thêm thẻ game "Bẫy collocation" cạnh 6 game ở trang Từ vựng (kèm badge số mục cần ôn nếu có) và route `#/tu-vung/collocation` đặt trước dòng kiểm `C.learnedWords(V).length`.
    - Màn hình game (`gameCollocation`): lọc Trộn / Chọn động từ / Sửa lỗi, khối **Ôn tập** dùng `reviewSectionHtml` + `srsBoxCounts` + nút **Ôn các mục này** (hỗ trợ mở trực tiếp mục qua `?on=1&item=<id>`), lượt 10 câu (`verb` 4 nút phím `1`–`4`, `fix` gõ cụm đúng + `Enter` chấm + nút **Gợi ý** tính quality 3), phản hồi kèm cụm đúng, câu đúng, `explain_vi`, nút nghe câu đúng (`speak`), màn tổng kết + danh sách câu sai, cộng XP + `progress('vocab', 1)` + `save()`, dùng biến CSS sẵn có (chế độ tối + responsive 375 px).
- **Chưa làm / Cần kiểm tra tiếp:**
  - Phiên này bị từ chối quyền `run_command` nên chưa chạy lệnh trực tiếp trong terminal. Cần chạy xác nhận:
    - `node scripts/check-collocations.js`
    - `node scripts/check-content.js`
    - `node --check scripts/check-collocations.js`, `scripts/check-content.js`, `js/core.js`, `js/app.js`, `tests/core.test.js`
    - Chạy từng file test trong `tests/` (đặc biệt `node tests/core.test.js`)
    - Kiểm thử giao diện `#/tu-vung/collocation` trên server thử (chơi cả `verb` và `fix`, gợi ý, khối Ôn tập, 375 px, chế độ tối).

## Neon: đợt R — Paraphrase (2026-12-01)
Spec: `docs/superpowers/specs/2026-12-01-cum-tu-paraphrase-idiom-design.md` (phần 2).
- **Đã làm:**
  - `js/core.js`:
    - Thêm `XP.paraphrase_ok` (12), `XP.paraphrase_try` (5) và hằng số nguồn `PARAPHRASE_SOURCE` (Purdue OWL — Paraphrasing).
    - Thêm `PARAPHRASE_TECHNIQUES` gồm đúng 7 kỹ thuật (`dong-nghia`, `doi-tu-loai`, `chu-dong-bi-dong`, `lien-tu-gioi-tu`, `gop-tach-cau`, `q8-mo-bai`, `q11-nhac-lai`), mỗi mục có `{ id, vi, rule_vi, example: { from, to } }`.
    - Thêm các hàm thuần: `paraphraseTechnique`, `paraphraseReviewList(state, today)` (dùng `srsReviewReason`), `paraphrasePickTechnique(state, today, opts)` (ưu tiên kỹ thuật đến hạn / còn yếu → chưa làm → xoay vòng, hỗ trợ `excludeId`), `paraphraseRecordResult` (ghi SRS qua `srsRecord` vào `S.paraphrase[techId]` + lưu lịch sử tối đa 20 lần gần nhất vào `S.paraphraseLog`), và `paraphraseWordDiff` (LCS theo từ để tô điểm khác biệt giữa câu người học viết và bản `fixed`).
  - `server/prompts.js` & `server/server.js`:
    - Thêm kho soạn sẵn `BUFFER.paraphrase_items` (`target: 10`, `batch: 5`, `tier: 'fast'`): nhận `tech` và `avoid`, soạn câu gốc tự nhiên 12–28 từ (Q8 là đề bài luận, Q11 là câu hỏi Speaking; tự soạn mới, không chép ETS), kèm `hint_vi` và đúng 2 `samples`, chống trùng theo `source`.
    - Thêm việc chạy ngay `TASKS.grade_paraphrase` (`tier: 'strong'`): chấm công bằng theo 4 tiêu chí (`meaning_ok`, `grammar_ok`, `changed_enough`, `natural`), `score` 0–5, `ok = (score >= 4 && meaning_ok)`, `feedback_vi`, `fixed`, `better` (2 cách viết hay hơn).
    - Nối luồng kho soạn sẵn `paraphrase_items` trong `server/server.js`: lọc/soạn bổ sung theo từng `tech`, chống trùng theo `source` với kho và lịch sử `recent`, khóa `inflight` riêng theo kỹ thuật, kiểm tra `tech` hợp lệ ở `/api/buffer/take`, hỗ trợ `noRefill` khi `wait=1` để lượt soạn gấp chạy ở độ ưu tiên `high`, và xử lý `tech` ở `/api/buffer/warm` và `/api/buffer/drop`.
  - `js/app.js` & `css/app.css`:
    - Bổ sung `S.paraphrase` và `S.paraphraseLog` vào trạng thái khởi tạo/nạp/đồng bộ, thêm `paraphrase_items` và `grade_paraphrase` vào `KIND_VI`, hỗ trợ chuyển `tech` trong `dropBufferItem`.
    - Thêm thẻ **"Paraphrase (viết lại câu)"** trên trang Writing (`viewToeic('writing')`) dẫn tới route `#/writing/paraphrase` (hỗ trợ `?tech=...&on=1` và `#/writing/paraphrase/<tech>`).
    - Xây màn `viewParaphrase`:
      - Màn chính: nút **Luyện tiếp** (`paraphrasePickTechnique`), khối **Ôn tập** (`reviewSectionHtml` + `srsBoxCounts`, bấm vào mở câu MỚI của kỹ thuật đó), danh sách 7 kỹ thuật kèm `rule_vi`, ví dụ mẫu, hộp SRS hiện tại và nút luyện từng kỹ thuật, nguồn Purdue OWL, và lịch sử 20 lần gần nhất.
      - Màn luyện: lấy câu từ `/api/buffer/take?kind=paraphrase_items&n=1&wait=1&tech=...` (báo đang soạn và tự đợi khi kho rỗng, lỗi AI có nút Thử lại), hiện câu nguồn, quy tắc, nút bật/ẩn gợi ý `hint_vi`, ô viết (hỗ trợ `Ctrl+Enter`), nút **Chấm** → kết quả gồm đạt/chưa, điểm, 4 tiêu chí, `feedback_vi`, `fixed` có tô phần khác bằng `paraphraseWordDiff`, 2 cách viết hay hơn, 2 câu mẫu, khung **Bàn luận thêm** dùng lại `grammar_discuss` (truyền `topic` chứa tên kỹ thuật + câu nguồn), nút **Câu khác cùng kỹ thuật** và **Kỹ thuật tiếp theo**.
      - Cộng XP qua `gain()` như các bài Writing khác; KHÔNG gọi `progress('writing')` để không lẫn với tiến độ đề TOEIC.
      - CSS `.para-*` dùng biến CSS sẵn có (chế độ tối + responsive 375 px không tràn ngang).
  - `tests/core.test.js` & `tests/prompts.test.js`:
    - Thêm test cho `PARAPHRASE_TECHNIQUES`, `PARAPHRASE_SOURCE`, `paraphraseReviewList`, `paraphrasePickTechnique`, `paraphraseRecordResult` (SRS + giới hạn 20 mục + trường hợp `score=4` nhưng `meaning_ok=false`), `paraphraseWordDiff`.
    - Thêm test `validate` cho `BUFFER.paraphrase_items` và `TASKS.grade_paraphrase` (mục hợp lệ qua; thiếu trường, sai kỹ thuật, trùng `source`/`avoid`, `score` ngoài 0–5 hoặc không nguyên bị loại).
- **Chưa làm / Cần kiểm tra tiếp:**
  - Phiên này bị từ chối quyền `run_command` nên chưa chạy được lệnh trực tiếp trong terminal (đã rà soát cú pháp và logic từng file bằng tay). Cần chạy xác nhận:
    - `node --check js/core.js`
    - `node --check js/app.js`
    - `node --check server/prompts.js`
    - `node --check server/server.js`
    - `node --check tests/core.test.js`
    - `node --check tests/prompts.test.js`
    - Chạy mọi file trong `tests/` (`node tests/core.test.js`, `node tests/prompts.test.js`, và các file test khác) và kiểm từng dòng `✗`
    - `node scripts/check-content.js`
    - Khởi động lại server thử (`TRAM_USER_DIR` riêng, cổng khác) để kiểm tra trực tiếp luồng `#/writing/paraphrase` (lấy câu từ kho, chấm bài, Bàn luận thêm, khối Ôn tập, 375 px, chế độ tối).

## Neon: đợt S — Idiom (2026-12-01)
Spec: `docs/superpowers/specs/2026-12-01-cum-tu-paraphrase-idiom-design.md` (phần 3).
- **Đã làm:**
  - `data/wordlists/idioms.json` (mới, trong git): 149 idiom tiếng Anh phổ biến trong công việc và đời sống chia theo 9 đề tài (`cong-viec` 18, `tien-bac` 16, `thoi-gian` 16, `thanh-cong-that-bai` 17, `kho-khan-giai-quyet` 17, `quyet-dinh-rui-ro` 16, `giao-tiep-quan-he` 18, `cam-xuc-thai-do` 16, `hoc-tap-ky-nang` 16). Mỗi mục đủ 11 trường (`id`, `idiom`, `topic`, `meaning_vi`, `vn_equivalent` chỉ điền khi có thành ngữ/tục ngữ Việt thật sự tương đương, còn lại `""`, `literal_vi`, `register`, `use_vi` nêu rõ dùng cho nói / email / bài luận Writing, `example_en`, `example_vi`, `cambridge` dẫn thẳng tới mục từ Cambridge Dictionary).
  - `scripts/check-idioms.js` (mới) & `scripts/check-content.js`: kiểm schema, `id`/`idiom` không trùng, `topic` và `register` hợp lệ, URL bắt đầu bằng `https://dictionary.cambridge.org/`, in thống kê theo đề tài và mức trang trọng, thoát mã 1 nếu có lỗi; đã nối `validateIdioms` vào `scripts/check-content.js`.
  - `server/phrase-albums.js` & `server/wordlists.js`:
    - Thêm `IDIOM_GROUP = 'Idiom'`, `IDIOM_SOURCE`, hàm thuần `buildIdiomAlbums(data, opts)` dựng album theo đề tài (`album: "Idiom · <topic vi>"`, chia đều nhiều phần nếu quá 40, `kind: "idiom"`, `info` chứa `{ meaning_vi, vn_equivalent, register, use_vi, literal_vi, cambridge }`).
    - Thêm `"Idiom"` vào `WORDLIST_GROUPS` ngay sau `"Cụm từ & collocation"`, nhận diện nguồn idiom trong `classifyAlbumGroup`, nạp trực tiếp `data/wordlists/idioms.json` từ git trong `loadIdiomAlbums(rootDir)` (không cần thư mục người dùng), giữ `info` trong `normalizeAlbums`, tách lọc `topics` của nhóm `Đề tài B1–C2` (`!a.kind && a.topic`) để đề tài idiom không trộn vào ô lọc của nhóm đề tài.
    - Cập nhật `albumImportItems` cho `kind: "idiom"` gửi kèm `meaning` (`= meaning_vi`), `vn_equivalent`, `register`, `use_vi`, `literal_vi`, `cambridge`; `importWordsIntoVocab` lưu các trường này vào mục từ trong sổ khi không rỗng.
  - `server/prompts.js`: cập nhật `wordLearnPrompt` truyền thêm `vn_equivalent`, `register`, `literal_vi` và tách nhánh hướng dẫn riêng cho `kind: "idiom"` (nghĩa bóng khớp `meaning_hint`, giải thích nghĩa đen → nghĩa bóng, mẹo nhớ bằng hình ảnh + thành ngữ Việt tương đương nếu có, ví dụ công việc/đời sống, nêu rõ mức trang trọng và độ phù hợp Speaking/email/Writing, không bịa gốc Latin; cho phép `etymology_vi: ""` và `word_family: []`).
  - `js/app.js` & `css/app.css`:
    - Cập nhật `viewLearnNew` (`requestBatch` truyền `kind`, `pattern`, `vn_equivalent`, `register`, `literal_vi` lên `word_learn`); thẻ Học từ mới (bước 1 & mặt sau bước 3) và Lướt nhanh (`viewSkimAlbum`) hiển thị thêm cho idiom: nhãn `idiom` + nhãn mức trang trọng (`thân mật` / `trung tính` / `trang trọng`), dòng `≈ <vn_equivalent>` (nếu có), `use_vi` và nút link `Tra Cambridge` mở tab mới; đồng bộ hiển thị trên mặt sau Lật thẻ, modal Cách nhớ và danh sách sổ từ.
    - Bổ sung câu nguồn về bộ idiom (Trạm học soạn, kiểm bằng Cambridge Dictionary) trong `renderWordlistAttribution` trên trang Từ vựng.
    - Thêm style `.idiom-meta`, `.idiom-eq`, `.idiom-use`, `.idiom-links`, `.idiom-cam-link` theo biến CSS sẵn có (tương thích chế độ tối).
  - `tests/phrase-albums.test.js`, `tests/wordlists.test.js`, `tests/prompts.test.js`: bổ sung test cho `buildIdiomAlbums` (cả mẫu lẫn dữ liệu thật `data/wordlists/idioms.json` + `validateIdioms`), `classifyAlbumGroup`/`WORDLIST_GROUPS`, nạp kho idiom từ git không cần thư mục người dùng, `albumImportItems` & `importWordsIntoVocab` giữ các trường idiom, và `TASKS.word_learn` với `kind: "idiom"`.
- **Chưa làm / Cần kiểm tra tiếp:**
  - Phiên này bị từ chối quyền `run_command` nên chưa chạy được lệnh trực tiếp trong terminal (đã đọc và rà soát toàn bộ JSON, cú pháp JS, đường dữ liệu và test bằng tay). Cần chạy xác nhận:
    - `node scripts/check-idioms.js`
    - `node scripts/check-content.js`
    - `node --check` cho từng file: `scripts/check-idioms.js`, `scripts/check-content.js`, `server/phrase-albums.js`, `server/wordlists.js`, `server/prompts.js`, `js/app.js`, `tests/phrase-albums.test.js`, `tests/wordlists.test.js`, `tests/prompts.test.js`
    - Chạy mọi file trong `tests/` (đặc biệt `node tests/phrase-albums.test.js`, `node tests/wordlists.test.js`, `node tests/prompts.test.js`) và xem từng dòng `✗`
    - Chạy server thử (`TRAM_USER_DIR` riêng, cổng khác) để kiểm trực tiếp nhóm album **Idiom** trên trang Từ vựng, Lướt nhanh, Học từ mới (bước 1 & mặt sau thẻ), dòng nguồn, link Tra Cambridge, chế độ tối và khung 375 px.

## Claude review đợt Q, R, S (2026-12-01)
Neon không chạy được lệnh trong terminal, nên các mục "Cần kiểm tra tiếp" ở trên đã được Claude chạy lại: `node --check`, đủ 27 file test, `check-content.js`, `check-collocations.js`, `check-idioms.js` đều đạt. Đã commit ở `a862a3e` và commit sau đó.
- **Nội dung đã sửa:**
  - Collocation: 10 câu chọn động từ có phương án nhiễu mà vẫn đúng (take a decision kiểu Anh-Anh, do a presentation, gave their best, do a monthly report, grow awareness…) đã thay phương án nhiễu; sửa lời giải thích cho khớp.
  - Idiom: sửa 4 thành ngữ Việt chép lệch (lắm thầy thối ma, tiền đâu phải lá mít, nước đổ khó hốt, đến đâu hay đến đó). Tra Cambridge qua tìm kiếm web (trang Cambridge chặn trình duyệt tự động bằng xác minh chống bot): sửa 10 link sai đường dẫn, bỏ "slow and steady wins the race" vì Cambridge không có mục riêng (còn 149 idiom). Khoảng 130 link còn lại theo đúng mẫu tên mục của Cambridge nhưng chưa tra từng cái; link sai thì Cambridge chỉ hiện trang gợi ý.
  - Paraphrase: câu ví dụ của kỹ thuật đồng nghĩa đổi "overhead expenses" (đổi nghĩa) thành "running costs".
- **Giao diện đã sửa:** bỏ nút "Ôn các mục này" bị lặp ở Bẫy collocation; đổi chữ "quality 3" sang lời dễ hiểu; thẻ idiom có câu ví dụ soạn sẵn (`example_en`/`example_vi` đi qua `info` → `examples`); mặt trước thẻ (Lướt nhanh, bước 1 Học từ mới) ẩn dòng thành ngữ Việt tương đương để không lộ nghĩa trước khi đoán (`idiomMetaHtml(w, { hideEq: true })`), mặt sau và modal Cách nhớ vẫn hiện.
- **Đã thử trên server thử 8782 (dữ liệu bản sao, agy giả):** chơi hết một lượt Bẫy collocation (chọn sai, gợi ý, sửa lỗi, tổng kết, Ôn tập, bấm mục ôn mở đúng câu); màn Paraphrase (trang chính, lấy câu từ kho đã nạp sẵn một câu thử, gợi ý, đếm từ); nhập album Idiom và Lướt nhanh (nhãn, mức trang trọng, link Cambridge mở tab mới).
- **Chưa thử được (cần AI thật):** chấm Paraphrase, Bàn luận thêm, AI soạn câu paraphrase, thẻ Học từ mới cho cụm/idiom.
- **Có sẵn từ trước, chưa sửa:** khi đường dẫn agy sai, `ai.enqueue` xếp việc chờ mãi (trạng thái `missing` chỉ gỡ khi gọi `ai.retry()`), nên `buffer/take?wait=1` quay vòng "Đang lấy câu…" thay vì báo lỗi; thanh trên cùng tràn ngang ở khung khoảng 620 px.

## Đợt T (Neon): trang React Native
Spec: `docs/superpowers/specs/2026-12-01-trac-nghiem-react-native-design.md`, kế hoạch Task 3 (`docs/superpowers/plans/2026-12-01-trac-nghiem-react-native.md`).
- **Đã làm:**
  - `js/core.js`:
    - Thêm `XP.rn_ok = 3` và mục `rn_quiz` trong `DAILY_TRACKS` ngay sau `kotlin`.
    - Cập nhật `planReviewCounts` thêm khóa `rn` (dùng `rnQuizDueCount`, bằng `0` khi `enabledTracks.rn_quiz === false`, cộng vào `total`) và `planReviewParts` thêm `['React Native', r.rn]`.
    - Thêm và export các hàm thuần: `rnQuizModuleOf`, `rnQuizPickQuestion` (tránh `lastQ` khi có từ 2 câu), `rnQuizRecord` (`srsRecord` quality 5/1 + `lastQ`), `rnQuizReviewList`, `rnQuizDueCount` (không đếm mục vừa làm hôm nay), `rnQuizModuleStats` (`{ items, practiced, solid, due }`), `rnQuizSession` (phạm vi `lesson` / `module` / `review` / `items`, ưu tiên đến hạn & còn yếu → chưa làm theo thứ tự bài → đã làm hạn sớm nhất, không lặp mục, bỏ qua id không có trong `docs`), `rnQuizShuffleOptions`.
  - `tests/rn-quiz.test.js` (mới) & `tests/core.test.js`:
    - Viết đủ bộ test cho các hàm RN quiz (dùng `tests/fixtures/rn-quiz-mau.json` và dữ liệu dựng sẵn cho M7): `rnQuizModuleOf`, `rnQuizPickQuestion` (`lastQ`), `rnQuizRecord`, `rnQuizReviewList`/`rnQuizDueCount`, `rnQuizModuleStats`, `rnQuizSession` (`review` nhiều module + bỏ qua id bị xóa, `module` không lặp & đúng thứ tự ưu tiên, `lesson`), `rnQuizShuffleOptions` (50 lần trộn), `XP.rn_ok`, `DAILY_TRACKS.rn_quiz`, `planReviewCounts`/`planReviewParts`.
    - Cập nhật assertion `planReviewCounts` trong `tests/core.test.js` bổ sung khóa `rn: 0`.
  - `js/app.js` & `css/app.css`:
    - Thêm `rnQuiz: {}` vào `blankState`, chuẩn hóa trong `applyLoadedState` và `boot`, chặn silent-pull khi đang ở `#/react-native/lam`.
    - Gắn mục **React Native** (icon `smartphone`, huy hiệu `C.rnQuizDueCount`) vào sidebar giữa "Kotlin & Android" và "Dự án"; thêm `REVIEW_HOME.rn` và nhánh `rc.rn > 0` trong `resolveReviewNext` (đặt sau DSA); không gọi `progress()` cho trang này.
    - Thêm route `#/react-native`, `#/react-native/mNN`, `#/react-native/mNN/lXX`, `#/react-native/lam` (`?bai=`, `?module=`, `?on=1`, kèm `&item=` khi bấm từ Ôn tập), route sai tự về trang chính.
    - Nạp `data/rn-quiz/muc-luc.json` và `data/rn-quiz/mNN.json` có cache và xử lý 404/JSON lỗi không treo (module thiếu file hiện `"Module này chưa có câu hỏi"`, lượt Ôn tập báo banner cảnh báo module lỗi nhưng vẫn chạy các module tải được).
    - Dựng 4 màn: trang chính (tên khóa, link Unicode, nút "Ôn tập (n)", danh sách M1–17 có thanh tiến độ đã luyện/vững/cần ôn, M18 mờ ghi "chưa học", khối Ôn tập dùng `reviewSectionHtml`), trang module (danh sách bài đúng mục lục, nút "Làm cả module", "Đọc lý thuyết", "Làm trắc nghiệm"), trang lý thuyết bài (`intro_vi`, các mục lý thuyết `id="rn-s-<id>"` hiển thị qua `mdHtml()` có tô màu code, khung "Nhớ nhanh", bảng mục kiến thức, nguồn `http` mở tab mới / `code:` dạng `<code>`, nút "Làm trắc nghiệm bài này"), và lượt làm 10 câu (code TSX/JSX tô màu + escape HTML an toàn, trộn 4 phương án, phím `1`–`4` chọn khi chưa trả lời & `Enter` sang câu tiếp, `explain_vi`, thẻ mục kiến thức có nút bật/tắt "Xem lại lý thuyết" ngay trong lượt, tổng kết + danh sách câu sai + nút "Ôn các mục sai").
    - Thêm style tiền tố `.rn-*` trong `css/app.css` theo biến CSS sẵn có, tương thích chế độ tối và khung 375 px (khối code cuộn ngang riêng, bảng mục kiến thức tự xếp thẻ trên di động).
- **Chưa làm / Chưa thử:**
  - Phiên này bị từ chối quyền `run_command` (`permission check failed for unsandboxed "node --check js/core.js"`) nên chưa chạy lệnh trực tiếp trong terminal (đã rà soát cú pháp, tên icon, escape HTML và logic bằng tay). Cần chạy xác nhận:
    - `node --check js/core.js`
    - `node --check js/app.js`
    - `node --check tests/rn-quiz.test.js`
    - `node --check tests/core.test.js`
    - `node tests/rn-quiz.test.js`, `node tests/core.test.js`, và toàn bộ các file test còn lại trong `tests/` (kiểm từng dòng `✗`)
    - `node scripts/check-content.js`
  - Chưa thử trực tiếp trên trình duyệt (server thử với `TRAM_USER_DIR` riêng, cổng khác 8777): trang chính (có/thiếu file `mNN.json`), trang module, trang lý thuyết có code JSX (`<View>`), lượt làm 10 câu bằng phím `1`–`4` và `Enter`, bật/tắt "Xem lại lý thuyết", tổng kết & "Ôn các mục sai", lượt Ôn tập nhiều module (kể cả khi 1 module lỗi hoặc `S.rnQuiz` có id đã xóa), huy hiệu sidebar, chip Ôn tập ở Hôm nay, công tắc `rn_quiz` trong Cài đặt, chế độ tối và khung 375 px.


### Claude kiểm đợt T (2026-12-02)
- **Lệnh kiểm:** `node --check` cho `js/core.js` và `js/app.js` đạt. Chạy 29 file trong `tests/`, không có dòng `✗` (`rn-quiz.test.js` 9 test, `rn-quiz-check.test.js` 18 test). `check-content.js` đạt.
- **Thử trên server thử 8782** (dữ liệu thử trong scratchpad, có sẵn vài module nội dung đang soạn), đều chạy đúng:
  - trang chính, module chưa có file thì hiện "Chưa có câu hỏi";
  - trang Module 7;
  - trang lý thuyết Bài 36: có neo `rn-s-*`, code JSX hiện đúng chữ và có tô màu;
  - lượt 10 câu: phím 1–4 và Enter, +3 XP, lên hộp, "Xem lại lý thuyết" bật/tắt ngay trong lượt, tổng kết có danh sách câu sai;
  - lượt Ôn tập (sau khi chỉnh ngày hạn trong dữ liệu thử): huy hiệu sidebar 7, chip "React Native 7" ở Hôm nay, lượt có đúng 7 mục, câu được xoay sang câu khác;
  - khung 375 px không tràn;
  - công tắc trong Cài đặt có hiện.
- **Ghi chú:**
  - Console báo 404 khi tải các file `mNN.json` chưa có. Đúng như thiết kế, sẽ hết khi đủ 17 module.
  - Thanh trên cùng tràn ngang ở cửa sổ hẹp: lỗi cũ, không do đợt này.

## Kho lý thuyết + trắc nghiệm React Native (2026-12-02)
Spec: `docs/superpowers/specs/2026-12-01-trac-nghiem-react-native-design.md`. Kế hoạch: `docs/superpowers/plans/2026-12-01-trac-nghiem-react-native.md`. Giao diện đã có từ đợt T.

### Đã làm
- Soạn `data/rn-quiz/m01.json` … `m17.json`: **114 bài, 1.004 mục kiến thức, 2.212 câu**.
  - Mỗi bài đi theo thứ tự: soạn lý thuyết theo tên bài và tài liệu chính thức đúng phiên bản, rút mục kiến thức, rồi ra câu hỏi chỉ từ lý thuyết đó.
  - Bài 1, 49, 95 do Sonnet soạn, còn lại do Neon (agy). Lượt chạy Neon tốn 3 tài khoản Antigravity, hai tài khoản đầu hết credit giữa chừng.
- `scripts/check-content.js` đã kiểm cả kho này.
- `check-rn-quiz.js` có thêm cảnh báo khi đáp án đúng hiếm khi là câu ngắn nhất (dưới 15%), để chống mẹo loại câu dài nhất và câu ngắn nhất. Mọi module hiện ở mức 16–26%.
- `verify-rn-quiz-apis.js` tìm thêm kiểu trong `@types/<gói>`.

### Claude đã kiểm
- `check-rn-quiz.js`: cả kho hợp lệ, không còn cảnh báo.
- `verify-rn-quiz-apis.js`: mọi tên có gói trong `E:\ReactNative` đều tìm thấy, gồm cả `popTo`, `jumpTo`… nằm ở `@react-navigation/routers`.
- Đối chiếu tay với tài liệu chính thức các tên không có gói để quét: expo-sqlite, google-signin trong firebase-auth, apple-authentication.
- Đọc lý thuyết ít nhất 1 bài mỗi module (M7 và M14 đọc 2 bài).
- Soát khoảng 200 câu mẫu, tức 5–15% mỗi module, cộng **toàn bộ 66 câu sắp xếp thứ tự**.
- Mọi khẳng định riêng của phiên bản đều đã kiểm trong `node_modules` của người học. Ví dụ:
  - `router.navigate` (Expo Router 57);
  - `saveToLibraryAsync` ném lỗi lúc chạy (media-library 58);
  - mặc định hiển thị của `setNotificationHandler` (notifications 58.1.5);
  - `CameraView` không nhận children;
  - `useURL` đã @deprecated;
  - `getReactNativePersistence` cùng `paths` trong tsconfig (firebase 13.4);
  - phản hồi `type: 'cancelled'` (google-signin 16.1.5);
  - `onSuccess` và `isRestoring` (react-query-persist-client 5.106).

### Đã sửa sau khi soát
- **Bài 36:** `router.navigate` bị viết là quay về màn hình đã có. Đúng ra nó chỉ cập nhật khi đích là màn hình đang hiển thị, còn lại thì push; muốn quay về thì dùng `dismissTo`.
- **Bài 84 q15, Bài 60 q10:** câu sắp xếp có hai thứ tự cùng hợp lý, đã thay phương án nhiễu.
- **Bài 31 q17:** phần giải thích ghi nhầm tên hàm.
- **M1, M2, M7, M14:** cân lại độ dài đáp án (Neon). Các câu đã sửa được xem thử, kiến thức giữ nguyên.

### Chưa làm / lưu ý
- Khoảng 90% số câu chưa được người đọc tay. Thấy câu sai thì sửa thẳng file `mNN.json` (xem `docs/sua-noi-dung-loi-thoi.md`).
- M14 mỗi mục chỉ có 2 câu, các module khác thường 2–3 câu.
- Đã thử trên server thử 8782 với đủ dữ liệu:
  - trang chính báo 17/17 module, 1.004 mục;
  - lý thuyết Bài 88 hiện đủ 5 mục và 4 khối code, không lộ markdown;
  - lượt làm Module 14 chạy đúng.
- App giữ cache file module trong lúc trang đang mở. Kho đổi thì phải F5.

## Làm lại kho React Native theo hướng "cốt lõi + code, mức intern/fresher" (2026-12-02 chiều)
Người dùng xem bản đầu và nhận xét: câu hỏi khó so với mức intern, thuần lý thuyết, ít code. Họ cần học thuộc phần cốt lõi của từng tên bài, tức "viết gì để làm gì". Luật mới ghi ở mục cuối của spec (`104db99`), và `check-rn-quiz.js` chặn tự động.

### Đã làm
- Neon làm lại cả 114 bài trong khoảng 1,5 giờ, 3 luồng `run-lam-lai.sh`.
- **Mỗi bài mở đầu bằng mục "Code cốt lõi"** (`sections[0].id = "cot-loi"`): một đoạn code có chú thích "để làm gì" cho từng dòng, cộng 1–3 lưu ý.
- Mỗi bài chỉ giữ tối đa 8 mục cốt lõi. Lý thuyết cũ vẫn giữ phía sau để đọc thêm.
- Kho mới có **712 mục, 1.526 câu, 83% là câu code** (bản trước có 1.004 mục và 2.212 câu). Đáp án đúng là câu ngắn nhất ở khoảng 25% số câu mỗi module.

### Claude đã kiểm
- `check-rn-quiz.js` (có luật mới) và `check-content.js`: đạt. Mọi file trong `tests/` đều qua.
- `verify-rn-quiz-apis.js`: mọi tên có gói đều tìm thấy. Riêng `jumpTo` và `toggleDrawer` nằm ở `@react-navigation/routers`, đã xác nhận từ trước.
- Xem mẫu "Code cốt lõi" và câu hỏi ở M1, 2, 7, 13, 14, 16, 17. Các chỗ từng sai đều đúng:
  - `navigate` ở M6 và M7;
  - `Asset.create` ở M14;
  - `getReactNativePersistence` cùng `paths` trong tsconfig ở M17.
- Thử trên server thử 8782: trang lý thuyết hiện "Code cốt lõi" đầu tiên, code có tô màu, console không lỗi.

### Lưu ý
- Lượt soát mẫu lần này ít hơn bản đầu, vì luật tự động đã chặn phần lớn lỗi hình thức. Gặp câu sai thì sửa thẳng `data/rn-quiz/mNN.json`.
- Nháp nằm ở `.claude/jobs/rn-quiz/nhap/` (thư mục này gitignore). File chuẩn là `data/rn-quiz/`.
- **Dọn bản ghi mồ côi (`00053f3`).**
  - Lý do: bản làm lại đã bỏ một số mục, nhưng `S.rnQuiz` của người dùng vẫn còn 5 bản ghi của các mục đó (bridge cũ, TurboModules, Codegen, kiến trúc mới mặc định, `onLayout`). Số "cần ôn" vẫn đếm chúng, mà lượt ôn không có câu nào cho chúng.
  - Người dùng đã chọn cách dọn tự động. `rnQuizPruneOrphans(state, docs)` (core, có test) chỉ bỏ id thuộc module **đã tải** mà không còn trong module đó; module chưa tải và id lạ thì giữ nguyên.
  - `app.js` gọi hàm này khi mở trang React Native và trước lượt Ôn tập.
  - Đã thử trên dữ liệu thử 8782: bỏ 4 bản ghi mồ côi, giữ 7. 8777 đã chạy `00053f3`; dữ liệu thật được dọn lần đầu khi người dùng F5 rồi mở trang React Native.

## Đợt U1 (Neon): Luồng dự án
Spec: `docs/superpowers/specs/2026-12-02-on-phong-van-motorola-design.md` (mục C).

- **Đã làm:**
  - **Dữ liệu `data/project-flows.json` (mới):** soạn đủ 3 dự án trong CV với `pitch_en`, `retell_en` (60–120 giây) và 5–9 bước/luồng:
    - **Travel Booking** (`E:\baitap\backendnodejs\project1`): 7 luồng đối chiếu trực tiếp từng file thật (`request-mvc`, `auth-jwt-rbac`, `search-view-tour`, `cart-to-order`, `payment-vnpay-zalopay`, `behavior-tracking`, `hybrid-recommendation` gồm `feature-extractor`, `content-based`, `matrix-builder`, `collaborative-filtering` dùng ALS, `hybrid-engine`, `cache-manager`, `recommendation.controller.js` và `recommendation-engine.js` TF.js/JS fallback phía trình duyệt).
    - **CopyPro** (`E:\THUCTAP\NT114.Q21-Web-Copy-Writing`): 4 luồng đối chiếu trực tiếp mã nguồn thật (`architecture-nextjs-express`, `ai-content-generate`, `plagiarism-check`, `fine-tuning-pipeline`).
    - **AIPOWER Demand Planning** (`"source": "cv"`): 2 luồng ở mức CV (`scenario-forecast-overlay`, `forecast-allocation-audit`), không bịa chi tiết mã nguồn.
  - **Logic thuần (`js/core.js`) & test (`tests/project-flows.test.js`, `tests/core.test.js`):**
    - Thêm `flowKey`, `flowShuffleSteps` (bảo đảm không trả đúng thứ tự gốc khi `>= 2` bước), `flowCheckOrder`, `flowRecord` (dùng `srsRecord`, đúng quality 5, sai quality 2), `flowReviewList`, `flowDueCount`, cùng `XP.flow_order` / `XP.flow_retell`.
    - Cập nhật `planReviewCounts` thêm khóa `flows` và `planReviewParts` thêm `"Luồng dự án n"`; cập nhật assertion so object trong `tests/core.test.js`.
    - Tạo `tests/project-flows.test.js` kiểm tra mọi hàm thuần, tích hợp `planReviewCounts`/`planReviewParts`, và kiểm tra schema `data/project-flows.json`.
  - **Prompt AI & đường ghi âm (`server/prompts.js`, `server/nghe-gemini.js`, `tests/prompts.test.js`, `tests/nghe-gemini.test.js`):**
    - Thêm `TASKS.grade_flow_retell` (`tier: 'strong'`, `audio: true`) có `prompt` (hỗ trợ cả Gemini nghe file ghi âm và chấm từ transcript) và `validate` chặt (`missing_steps`, `wrong_order`, `covered_steps`, `english_fixes`, `score` 1–5, `model_en`, `comment_vi`, `ngheGiong`).
    - Mở rộng nhẹ `NgheGemini.ganBanGhi` để hỗ trợ task 1 bản ghi không có mảng `parts` (dùng đúng đường `/api/recording` + `/api/speech/transcribe` Gemini → Whisper sẵn có, không tạo đường song song).
    - Kiểm tra `server/phone.js`: các API học, ghi âm, chuyển âm và chấm bài cho trang này đã được phép giống Speaking; UI trên điện thoại (không HTTPS) vẫn cho gõ/dán bản kể để chấm.
    - Thêm test vào `tests/prompts.test.js` và `tests/nghe-gemini.test.js`.
  - **Giao diện (`js/app.js`, `css/app.css`):**
    - Đổi tên nhóm sidebar `"Đi làm Android / React Native"` → `"Đi làm / Phỏng vấn"`, thêm mục `"Luồng dự án"` (`#/luong-du-an`) kèm huy hiệu số luồng cần ôn; nối `S.flows` vào `blankState`, `applyLoadedState`, `boot`, `REVIEW_HOME`, `resolveReviewNext`, `canSilentlyPull`, `KIND_VI`.
    - Trang chính `#/luong-du-an`: thống kê gọn, phần Ôn tập dùng `reviewSectionHtml` + hộp Leitner, danh sách 3 dự án (tên, `pitch_en` có nút nghe đọc, danh sách luồng kèm hộp và hạn).
    - Trang luồng `#/luong-du-an/<projectId>/<flowId>`: (a) Sơ đồ các bước xếp dọc nối mũi tên bằng HTML/CSS thuần (`en` đậm, `vi` nhỏ có nút ẩn/hiện, `<code>`, tô đỏ bước bị sót sau khi chấm AI), (b) Sắp xếp các bước đã trộn bằng `flowShuffleSteps`, chấm `flowCheckOrder` và lưu `flowRecord`, (c) Kể lại bằng tiếng Anh dùng lại ghi âm + thanh mức micro + `whisperTranscribe` (Gemini→Whisper) + tải bản ghi lên `/api/recording` + chấm `grade_flow_retell`, hiện bước bị sót, câu sửa tiếng Anh và `model_en` có nút nghe.
    - Thêm style `.pf-*` trong `css/app.css` theo biến CSS sẵn có, hỗ trợ chế độ tối và màn hình 375 px; thoát mọi chuỗi qua `esc()`.
- **Chưa làm / Chưa thử:**
  - Phiên này bị từ chối quyền `run_command` (`permission check failed for unsandboxed`) nên chưa chạy lệnh trực tiếp trong terminal (đã rà soát thủ công toàn bộ cú pháp JS, JSON, đường dẫn code thật của 2 dự án, tên icon trong `js/icons.js`, escape HTML và logic). Cần chạy xác nhận:
    - `node --check js/core.js`, `node --check js/app.js`, `node --check server/prompts.js`, `node --check server/nghe-gemini.js`, `node --check tests/project-flows.test.js`, `node --check tests/prompts.test.js`, `node --check tests/core.test.js`, `node --check tests/nghe-gemini.test.js`
    - `node tests/project-flows.test.js`, `node tests/prompts.test.js`, `node tests/core.test.js`, `node tests/nghe-gemini.test.js`, và các file test khác trong `tests/` (trừ lỗi tag `string` đã biết ở `tests/dsa.test.js` nếu luồng khác chưa hoàn tất)
    - `node scripts/check-content.js`
  - Chưa thử trực tiếp trên trình duyệt (server thử với `TRAM_USER_DIR` riêng, cổng khác 8777): kiểm trang chính `#/luong-du-an`, đọc `pitch_en`, sơ đồ + nút ẩn/hiện tiếng Việt, sắp xếp các bước + lưu hộp SRS + cập nhật huy hiệu sidebar & chip Ôn tập trang Hôm nay, ghi âm + chuyển chữ + chấm AI `grade_flow_retell` + tô đỏ bước sót trên sơ đồ, chế độ tối, khung 375 px và chế độ điện thoại.

## Đợt U2 (Neon): bước Motorola
Spec: `docs/superpowers/specs/2026-12-02-on-phong-van-motorola-design.md` (mục E) và kế hoạch chi tiết trong `docs/ke-hoach-motorola-2-tuan.md`.

- **Đã làm:**
  - **Dữ liệu `data/motorola-plan.json` (mới):** lịch 14 ngày từ `"2026-12-02"` đến `"2026-12-15"` bám sát bảng Tuần 1 và Tuần 2 của `docs/ke-hoach-motorola-2-tuan.md`, mỗi ngày có đủ `day`, `dsa` (tra đúng 44 `id` thật trong `data/dsa/problems.json`, riêng Ngày 13 là `[]` để ôn bài đã sai), `dsaText`, `project`, `cv`, `speak` và `links` (`#/dsa/<id>`, `#/luong-du-an/<project>/<flow>` đối chiếu thật với `data/project-flows.json`, `#/phong-van?track=cv&lang=en`, `#/phong-van?track=net&lang=en`).
  - **Logic thuần (`js/core.js`):**
    - Thêm track `{ key: 'motorola', label: 'Ôn phỏng vấn Motorola (14 ngày)', slot: 'Đi làm · 2/12–15/12', roadmapIds: [] }` vào `DAILY_TRACKS` (đặt sau `rn_quiz` để giữ nguyên vị trí `rn_quiz` ngay sau `kotlin` theo kiểm định của `tests/rn-quiz.test.js`).
    - Thêm `motorolaDayIndex(plan, today)` (trả `0..13` trong khoảng 2/12–15/12, ngoài khoảng trả `-1`), `motorolaDayStatus(plan, today, state)` (đếm bài `dsa` Accepted trong ngày từ `state.dsa`, xác nhận `practiced` khi trong ngày có lượt Phòng phỏng vấn track `cv`/`net` hoặc có ghi `state.flows[...].day` / `retellDay`, `done = dsaDone.length === dsaTotal && practiced`), `motorolaNextHref`, `syncMotorolaStep`.
    - Tích hợp vào `dailyPlan`: khi track `motorola` bật và ngày nằm trong 14 ngày (có `ctx.motorolaPlan`), thêm 1 bước nhóm `'job'` ("Đi làm"), tiêu đề `"Motorola – Ngày N"`, 4 dòng việc, các link, tiến độ sống, ước 240 phút, `+80 XP`, không phá các bước sẵn có (khi không truyền `motorolaPlan`, kết quả `dailyPlan` giữ nguyên).
    - Cập nhật `planStepDetail`, `upgradeDayPlan` (cập nhật trạng thái sống, giữ `rewarded`, gỡ gọn khi tắt track trong Cài đặt), `rerollQuest` (bỏ qua bước `motorola`) và `AHEAD_SKIP_KINDS` (không cho làm trước bước theo ngày cố định).
  - **Giao diện (`js/app.js`, `css/app.css`):**
    - `boot()` tải `data/motorola-plan.json` (có kiểm tra `r.ok` trong `try/catch`; thiếu file thì bỏ qua, không lỗi) và truyền `motorolaPlan` qua `buildPlanCtx`.
    - `ensureDay()` tự bổ sung bước Motorola cho kế hoạch ngày đã tạo sẵn trước khi cập nhật, gọi `C.syncMotorolaStep` để cập nhật tiến độ/link `href`/`done` và cộng XP + thông báo 1 lần khi chuyển xong (tránh đệ quy `addXp`).
    - `viewToday()` hiển thị bước Motorola cùng kiểu các bước khác: 4 dòng việc (`DSA`, `Dự án`, `CV & nền tảng`, `Luyện nói`), chip link vào từng bài DSA (bài đã giải trong ngày hiện dấu tích xanh), link Luồng dự án và Phòng phỏng vấn, nút "Đi" trỏ tới việc đầu tiên chưa xong, ẩn nút đổi bài.
    - Trang Cài đặt tự hiện công tắc `"Ôn phỏng vấn Motorola (14 ngày)"` từ `DAILY_TRACKS`.
    - `viewInterview()` đọc thêm query `?lang=en`/`vi` cạnh `?track=` có sẵn; `viewFlowDetail()` ghi `retellDay: today()` khi chấm `grade_flow_retell` xong và gọi `ensureDay()` sau lượt kiểm tra sắp xếp bước để đồng bộ ngay trạng thái `practiced`.
    - Thêm style `.moto-*` trong `css/app.css` theo biến CSS sẵn có, hỗ trợ chế độ tối và màn hình nhỏ.
  - **Test (`tests/motorola-plan.test.js`, mới):** 7 nhóm kiểm tra bao gồm `DAILY_TRACKS` / `normalizeEnabledTracks`, biên `motorolaDayIndex` (`1/12`, `2/12`, `15/12`, `16/12`), `motorolaDayStatus` với `state` giả (DSA Accepted hôm nay/hôm qua/WA, phỏng vấn `cv`/`net`/`rn`/bỏ dở/đang dở, `flows.day`/`retellDay`, Ngày 13 `dsa: []`), `motorolaNextHref`, `dailyPlan`/`planSummary`/`canWorkAhead` khi bật/tắt/ngoài khoảng ngày, `syncMotorolaStep`/`upgradeDayPlan`/`rerollQuest`, và kiểm tra tính hợp lệ của `data/motorola-plan.json` đối chiếu `data/dsa/problems.json` và `data/project-flows.json`.
- **Chưa làm / Chưa thử:**
  - Phiên này bị từ chối quyền `run_command` (`permission check failed for unsandboxed`) nên chưa chạy lệnh trực tiếp trong terminal (đã rà soát thủ công cú pháp JS, JSON, 44 id bài DSA, 12 link luồng dự án, icon trong `js/icons.js`, escape HTML và logic). Cần chạy xác nhận:
    - `node --check js/core.js`, `node --check js/app.js`, `node --check tests/motorola-plan.test.js`
    - `node tests/motorola-plan.test.js`, `node tests/core.test.js`, `node tests/rn-quiz.test.js`, `node tests/project-flows.test.js`, cùng toàn bộ các file còn lại trong `tests/` (trừ lỗi thiếu tag của `tests/dsa.test.js` nếu luồng DSA chưa xong)
    - `node scripts/check-content.js`
  - Chưa thử trực tiếp trên trình duyệt (server thử với `TRAM_USER_DIR` riêng, cổng khác 8777): kiểm bước `"Motorola – Ngày N"` trên trang Hôm nay (4 dòng việc, chip link, nút "Đi" trỏ việc đầu tiên chưa xong), nộp Accepted DSA + 1 lượt phỏng vấn `cv`/`net` hoặc Luồng dự án để kiểm tự đánh dấu `done` và cộng XP một lần, bật/tắt công tắc `motorola` trong Cài đặt, chế độ tối, khung 375 px, và trường hợp xóa/thiếu `data/motorola-plan.json`.

## Đợt U3 (Neon): Phỏng vấn theo code nhiều dự án & tab Phỏng vấn theo CV
Spec: `docs/superpowers/specs/2026-12-02-on-phong-van-motorola-design.md` (mục B và phần bổ sung 2026-12-02: tab "Phỏng vấn theo CV").

- **Đã làm:**
  - **Server đa dự án (`server/project.js`, `server/server.js`):**
    - Thêm `DEFAULT_LEGACY_PROJECT_DIR`, `DEFAULT_LEGACY_PROJECT_FILES`, `DEFAULT_PROJECT_DIRS` (`travel-booking`, `copypro`, `xom-lay`), `slugifyProjectId`, `normalizeProjectDirs`, `findProjectDir`, `parseProjectCardId`, `pickInterviewFiles`, `inspectProject`, `readProjectExcerpt`, `readProjectReadme` trong `server/project.js`.
    - Giữ tương thích ngược: khi `data/user/settings.json` cũ chỉ có `projectDir` (chưa có `projectDirs`), server tự chuẩn hóa khi đọc trong bộ nhớ (không ghi `data/user/settings.json`) thành danh sách 3 dự án mặc định (gồm `travel-booking`, `copypro` và `xom-lay` kế thừa `projectDir`/`projectFiles` cũ).
    - `PUT /api/settings` chuẩn hóa `projectDirs` và đồng bộ ngược `projectDir`/`projectFiles` cũ. `server/phone.js` vẫn chặn `PUT /api/settings` ở chế độ điện thoại.
    - Mở rộng `GET /api/project/files` (hỗ trợ `?projectId=<id>` và `?all=1` để Cài đặt kiểm tra tồn tại mọi thư mục dự án), `GET /api/project/excerpt?projectId=<id>&file=...&chunk=...`, và `enrichProject` cho các task `interview_ask_project`, `interview_reply_project`, `interview_discuss`, `interview_summary` nhận đúng `projectId`.
    - Mọi đường đọc vẫn đi qua `Proj.checkRel` + `Proj.safeRead(project.dir, rel)` (chặn `..`, đường dẫn tuyệt đối, symlink thoát thư mục, `.env`, file bí mật và che khóa bí mật bằng `redactSecrets`). Khi dự án không ghim danh sách file riêng, server tự quét tối đa 12 file mã nguồn tiêu biểu bằng `pickInterviewFiles` (bỏ `node_modules`, `.git`, lockfile).
  - **Logic thuần (`js/core.js`):**
    - Cập nhật `ivCreateSession`, `ivNormalizeActive`, `ivToCompletedRecord`, `ivToAbandonedRecord` giữ trường `projectId` cho track `project` (không gắn thêm trường vào các track khác để giữ tương thích toàn bộ test sẵn có).
    - Thêm `CV_DSA_TAGS`, `CV_DSA_EXTRA_IDS`, `cvPickProjectId`, `cvInterviewCounts` (đếm tổng thẻ cần ôn track `cv` + `net` + số luồng dự án cần ôn), và `cvDsaNewProblems` (gom và nhóm 20 bài DSA mới thêm ngày 2/12 theo 5 tag `string`, `prefix-sum`, `matrix`, `backtracking`, `bit` cùng 2 bài `sort-colors`, `merge-sorted-arrays`, không trùng bài đa tag như `generate-parentheses`).
  - **Giao diện Phòng phỏng vấn & Cài đặt (`js/app.js`, `css/app.css`):**
    - Phòng phỏng vấn (`#/phong-van`): đọc query `?track=`, `?lang=`, `?projectId=`/`?project=` (và `?auto=1`) rồi lưu vào `S.ivCfg`; khi chọn track "Dự án của bạn", hiển thị hàng chọn dự án từ `SET.projectDirs`, xem trước danh sách file của đúng dự án đó, gửi `projectId` trong mọi lệnh hỏi/trả lời/bàn luận/tổng kết, và hiển thị tên dự án trong tiêu đề buổi đang dở / lịch sử / tổng kết. Giữ nguyên tùy chọn ngôn ngữ English sẵn có.
    - Trang Cài đặt (`#/cai-dat`): thay ô đơn bằng trình quản lý danh sách `projectDirs` cho phép thêm, sửa, xóa từng dự án (tên, thư mục, danh sách file tùy chọn gập gọn), tự hiện trạng thái tồn tại thư mục và nút "Lưu và kiểm tra các thư mục dự án". Chế độ điện thoại (`REMOTE`) vẫn ẩn/thay form bằng thông báo chỉ chỉnh trên máy tính.
  - **Tab "Phỏng vấn theo CV" trên sidebar (`js/app.js`, `css/app.css`):**
    - Trong nhóm sidebar "Đi làm / Phỏng vấn", thêm mục **"Phỏng vấn theo CV"** (`#/phong-van-cv`, icon `file-text`) ngay sau "Phỏng vấn" với huy hiệu `cvInterviewCounts(...).total`; bỏ mục sidebar riêng "Luồng dự án" (route `#/luong-du-an...` vẫn giữ nguyên, `activeNavKey` tô sáng `phong-van-cv` và cả hai trang Luồng dự án đều có nút quay về `#/phong-van-cv`).
    - Trang `#/phong-van-cv` gồm đủ 6 khối đúng thứ tự: (1) Tiêu đề kèm `Ngày N/14` nếu đang trong kế hoạch, (2) Hôm nay (Ngày N/14) lấy việc từ `data/motorola-plan.json` và tiến độ từ `motorolaDayStatus` (ẩn khi ngoài 14 ngày), (3) Luyện nói theo CV (English) với 2 nút `Phỏng vấn CV & dự án` (`#/phong-van?track=cv&lang=en`) và `Phỏng vấn Mạng máy tính` (`#/phong-van?track=net&lang=en`) kèm số thẻ cần ôn từ `ivTrackSchedule`, (4) Luồng dự án dùng chung helper với `#/luong-du-an` (gồm phần Ôn tập, hộp SRS, hạn ôn và link từng luồng), (5) Phỏng vấn theo code dự án chọn dự án + kiểm thư mục + nút bắt đầu ngay track `project`, (6) DSA cho phỏng vấn gồm bài DSA hôm nay và danh sách 20 bài thêm 2/12 có bộ lọc theo tag, trạng thái đã giải/đang làm/chưa giải và link `#/dsa/<id>`.
    - Bổ sung CSS `.proj-cfg-*`, `.proj-check-*`, `.cv-*`, `.badge.accent` trong `css/app.css` theo biến CSS sẵn có, hỗ trợ chế độ tối và màn hình 375 px.
  - **Test (`tests/project.test.js`, `tests/cv-interview.test.js` mới):**
    - Mở rộng `tests/project.test.js`: kiểm `normalizeProjectDirs` (mặc định + tương thích ngược `projectDir` cũ + thêm/sửa/xóa/slug/trùng id), `findProjectDir`, `parseProjectCardId`, `inspectProject` & `readProjectExcerpt` trên nhiều thư mục dự án và chặn đường dẫn `..`, đường dẫn tuyệt đối, `.env`, symlink thoát thư mục.
    - Tạo `tests/cv-interview.test.js`: kiểm giữ `projectId` qua vòng đời phiên phỏng vấn, `cvPickProjectId`, `cvInterviewCounts`, `cvDsaNewProblems` đối chiếu đúng 20 bài mới trong `data/dsa/problems.json`, kiểm track `cv`/`net` trong `data/cards/cards.json` và `Phone.blockedApi` chặn đổi cài đặt.
- **Chưa làm / Chưa thử:**
  - Phiên này bị từ chối quyền `run_command` (`permission check failed for unsandboxed`) nên chưa chạy lệnh trực tiếp trong terminal (đã rà soát thủ công cú pháp JS, đường dẫn, icon trong `js/icons.js`, escape HTML, chế độ tối và responsive 375 px; không sửa `data/dsa/`, `data/cards/`, `archive/`, `data/user/`). Cần chạy xác nhận:
    - `node --check server/project.js`, `node --check server/server.js`, `node --check js/core.js`, `node --check js/app.js`, `node --check tests/project.test.js`, `node --check tests/cv-interview.test.js`
    - `node tests/project.test.js`, `node tests/cv-interview.test.js`, `node tests/phone.test.js`, `node tests/core.test.js`, `node tests/motorola-plan.test.js`, `node tests/project-flows.test.js`, cùng toàn bộ các file test còn lại trong `tests/`
    - `node scripts/check-content.js`
  - Chưa thử trực tiếp trên trình duyệt (server thử với `TRAM_USER_DIR` riêng, cổng khác 8777): kiểm tab `#/phong-van-cv` (6 khối, huy hiệu sidebar, lọc tag DSA, nút quay về từ `#/luong-du-an/...`), chọn dự án trong `#/phong-van` và `#/phong-van-cv`, thêm/sửa/xóa/kiểm thư mục dự án trong `#/cai-dat`, tương thích settings cũ chỉ có `projectDir`, chế độ tối, khung 375 px và chế độ điện thoại chặn `PUT /api/settings`.




### Claude soát đợt U1–U3 (2026-12-02 tối)
- **Đã kiểm:**
  - mọi file trong `tests/` qua, có thêm `project-flows`, `motorola-plan`, `cv-interview`, `project`; `check-content.js` đạt;
  - `data/project-flows.json`: 13 luồng, 46 đường dẫn code đều có thật, luồng recommendation khớp `services/recommendation/` của `E:\baitap\backendnodejs\project1`;
  - server chọn dự án theo `projectId` chỉ trong `settings.projectDirs`, đọc file vẫn qua `Proj.safeRead` có kiểm `realpath`.
- **Thử trên 8782** (dữ liệu thử):
  - sidebar nhóm "Đi làm / Phỏng vấn" có mục "Phỏng vấn theo CV", mục "Luồng dự án" riêng đã bỏ;
  - tab `#/phong-van-cv` hiện đủ 5 khối;
  - nút "Mở Phòng phỏng vấn" đặt sẵn track `cv` và English;
  - bài sắp xếp 6 bước được chấm "Đúng" và cộng XP;
  - bước "Motorola – Ngày 1" có trong Kế hoạch hôm nay;
  - Cài đặt hiện 3 dự án;
  - khung 375 px không tràn, console không lỗi.
- **Claude sửa thêm:**
  - đổi tiêu đề nhóm cũ "Đi làm Android / React Native" ở 8 trang thành "Đi làm / Phỏng vấn";
  - trang DSA ghi đúng "Bộ 60 bài";
  - ở khối "Bài DSA hôm nay", bài giải từ trước ghi "Giải trước đây · nộp lại hôm nay", vì bước Motorola chỉ tính Accepted trong ngày.
- **Chưa thử:**
  - ghi âm "Kể lại bằng tiếng Anh" rồi để Gemini chấm (cần micro và agy thật);
  - một buổi phỏng vấn theo code có dùng AI thật.

## Phỏng vấn theo CV làm lại: thẻ theo công nghệ trong CV + màn Luyện (2026-12-03, Claude làm trực tiếp)
Người dùng phản hồi: không muốn phần Mạng máy tính; muốn câu hỏi bám đúng công nghệ trong CV và trong code dự án (ví dụ có TanStack Query thì phải có câu về TanStack Query), "đầy đủ và bao trọn"; giao diện tab cũ quá rối, không biết luyện thế nào.
### Đã làm
- **Bỏ track `net`** (15 thẻ) khỏi `data/cards/cards.json`, khỏi `core.js` (`isMotorolaPracticeTrack`, `cvInterviewCounts` giờ trả `{ cv, flows, total }`), khỏi `data/motorola-plan.json` (ngày 6 đổi sang TypeScript + Next.js, ngày 13 bỏ link net) và `docs/ke-hoach-motorola-2-tuan.md`.
- **172 thẻ mới `cvt-<chủ đề>-<slug>`** (track `cv`, tổng kho 362 thẻ): đối chiếu code CopyPro (`frontend/src`, `backend/src`) và Travel Booking (`E:aitapackendnodejsproject1`). `key_points` là ý trả lời mẫu bằng tiếng Anh có câu "In my project…" khớp code thật (ví dụ queryClient staleTime 60s/gcTime 5 phút, `contentKeys`, `useGenerateContent` invalidate, authStore `create<AuthState>`, axios `withCredentials` + interceptor 401, rate limit 20/15 phút và 10/10 phút, bcrypt 12 và 10, `findOneAndUpdate` + `$inc` giữ chỗ, Vercel `api/index.js`). `summary` và `pitfalls` tiếng Việt, nguồn là tài liệu chính thức (đã kiểm từng link trả 200, trừ npm chặn bot).
  - Trung thực: thẻ AI nói rõ `gpt4o`/`llama3` ở luồng Gemini được ánh xạ sang `gemini-2.5-flash`, OpenAI chỉ gọi khi có key; thẻ Tailwind dặn không nhận đã dùng MUI (có trong package.json nhưng không dùng); thẻ RHF dặn không nhận đã dùng zod.
  - Script soạn: `.claude/jobs/motorola/gen-fe.js`, `gen-be.js` (gitignore), gộp bằng `ghep-the.js <file>`.
- **`CV_TOPICS` trong `core.js`**: 29 chủ đề (Giới thiệu, STAR, AIPOWER, Travel Booking, CopyPro, JS, TS, React, Next.js, TanStack Query, Zustand, RHF, axios, HTML/CSS, Tailwind/UI, Node, Express, Auth, Joi, MongoDB, Upload, Mail, Pug, Cache, Deploy, Thanh toán, AI, Gợi ý, Git), mỗi chủ đề là một prefix id. Hàm mới: `cvTopicById`, `cvTopicOfCard`, `cvTopicCards`, `cvTopicStats`, `cvDrillPick`, `cvDrillNote`, `studyPlanCardPool`.
- **Tab `#/phong-van-cv` làm lại**: nút "Luyện ngay 5 câu", 4 bước hướng dẫn, dòng kế hoạch Ngày N/14, bảng chủ đề (Đã luyện / Điểm TB / Cần ôn / Luyện), cuối trang 4 link nhỏ (Phỏng vấn hội thoại, Luồng dự án, Phỏng vấn theo code, DSA). Khối DSA 20 bài, chọn dự án, luyện nói cv/net cũ đã bỏ.
- **Màn Luyện `#/phong-van-cv/luyen?topic=<id|all>[&new=1]`**: vào thẳng câu hỏi (đọc to), gõ hoặc bấm micro (Web Speech) → Chấm (prompt mới `grade_cv_answer`, tier fast) → điểm 1–5, ý đã có, ý thiếu, chỗ sai, sửa tiếng Anh, câu trả lời mẫu, ý chính của thẻ → Câu tiếp; "Không biết · xem đáp án" ghi 1 điểm. Điểm ghi vào `S.concepts` bằng `ivRecordAnswer` (chung lịch ôn với Phòng phỏng vấn), đếm `S.cvDrill.days` để bước Motorola tính "đã luyện", cộng `progress('interview'|'on_tap')` và XP. Lượt đang dở giữ trong RAM (`cvDrillLive`), không lưu qua F5.
- Prompt `update_study_plan`: app chỉ gửi thẻ của track liên quan (`cardTracks`), prompt quá 150 thẻ thì chỉ gửi id.
### Claude đã kiểm
- `node --check`, mọi file trong `tests/` không còn ✗ (thêm test chủ đề, thống kê, chọn câu, nhật ký luyện, `grade_cv_answer`, kế hoạch không còn link net), `check-content.js` đạt.
- Thử trên 8782 (dữ liệu thử): bảng chủ đề, màn luyện, một lượt chấm thật bằng agy (4/5, đủ các phần), nút Không biết, Câu tiếp, badge sidebar, bước Motorola đổi sang "Đã luyện", khung 375 px.
### Lưu ý
- Thanh cuộn ngang ở khung ~1000 px là do `.topbar-right` (có từ trước), không phải trang mới.
- Phòng phỏng vấn hội thoại với track `cv` vẫn giới thiệu vai trò "mobile developer internship" trong prompt `interview_ask`/`interview_reply`; màn Luyện dùng prompt riêng đúng vai trò Software Engineer Intern.

## Trang thử giọng đọc `#/giong` (2026-12-03, Claude làm trực tiếp)
Người dùng chê giọng đọc tiếng Anh trong web, muốn một trang để nghe thử các giọng rồi tự chọn giọng ưng ý.
### Đã làm
- **Lỗi Edge tự chọn giọng trẻ em:** mọi giọng Natural en-US đều 105 điểm nên hàm xếp theo tên, và "Microsoft Ana Online (Natural)" (giọng bé gái) đứng đầu.
  - `voiceScore` trừ 45 điểm cho giọng trẻ em (`VOICE_CHILD`: Ana, Maisie).
  - Cộng điểm theo danh sách `VOICE_PREFERRED` (Ava, Andrew, Emma, Brian, Jenny, Aria, Guy… 20 tên). Edge sẽ tự chọn Ava làm giọng chính, Andrew làm người gọi.
  - Khi tự chọn giọng người gọi cũng bỏ qua giọng trẻ em.
- **`pickVoices(voices, mainName, callerName)`:** giọng người gọi chọn tay, lưu ở localStorage `tram.giong2`. Nếu trùng giọng chính hoặc giọng đó không còn thì tự chọn như cũ.
  - Hàm mới: `voiceIsChild`, `voiceRegion` (us/gb/au/ca/other), `voiceGroup` (natural/google/may), `voiceShortName`.
- **`speak()`:**
  - thêm `opts.voice` (đọc bằng một giọng cụ thể) và truyền `tram.giong2`;
  - thêm `stopSpeak()` (tăng `speakGen` rồi `cancel()`). Trước đây `route()` chỉ `cancel()`, nên đoạn dài vẫn đọc tiếp câu kế sau khi rời trang.
- **Trang `#/giong` (`viewVoices`):**
  - khối "đang dùng": giọng chính, người gọi, nút "Nghe thử như đề Q8–10", Dừng, Về tự chọn;
  - câu mẫu: Read aloud, người gọi hỏi, từ hay đọc sai, câu hỏi phỏng vấn, tự gõ;
  - tốc độ dùng chung `tram.tocdo`, lọc giọng vùng Mỹ/Anh/Úc/Canada/Khác;
  - danh sách chia 3 nhóm (Natural/Online, Google, giọng máy), mỗi dòng có Nghe, Giọng chính, Người gọi;
  - trình duyệt Windows không phải Edge và không có giọng Natural thì hiện gợi ý kèm link `microsoft-edge:<origin>/#/giong`;
  - giọng nạp trễ: gắn `voiceListeners`, gỡ trong `onCleanup`.
- **Cài đặt:** thêm nút "Thử các giọng" và dòng giọng người gọi.
### Claude đã kiểm
- `node --check`, mọi file trong `tests/` không có ✗ (thêm test giọng Edge), `check-content.js` đạt.
- Thử trên 8782 (dữ liệu thử):
  - khung trình duyệt của Claude chỉ có David/Zira/Mark nên trang hiện gợi ý mở bằng Edge;
  - giả lập danh sách giọng kiểu Edge ngay trong trang: Ava là giọng chính, Andrew là người gọi, Ana/Maisie xếp sau, bộ lọc vùng đếm đúng;
  - chọn giọng chính và người gọi ghi đúng localStorage, "Về tự chọn" xóa cả hai;
  - khung 375 px không tràn, console không lỗi.
- **Chưa kiểm:** danh sách giọng Natural thật trong Edge trên máy người dùng.
### Chờ người dùng quyết
- Có muốn `start.bat` mở bằng Edge không (`server/server.js:1324`, `start "" url`)?
- Có muốn đặt giọng đã chọn làm mặc định trong code (`voiceScore`) để trình duyệt mới cũng dùng giọng đó không?
- TTS offline (Piper, Kokoro) phải tải binary và model, đi ngược quy tắc không tải gì từ mạng. Chỉ làm khi người dùng đồng ý.

## Module C++ cho C++ Intern Endava trong tab Phỏng vấn theo CV (2026-12-03, Claude làm trực tiếp)
Người dùng muốn ứng tuyển C++ Software Developer Intern ở Endava (TP.HCM), mới có nền DSA và OOP bằng C++, cần thêm nhiều câu hỏi và kiến thức C++ để học. Bàn giao chi tiết lúc làm dở: `docs/ban-giao-module-cpp-endava.md` (không commit).
### Đã làm
- **119 thẻ track `cpp`** trong `data/cards/cards.json` (tổng kho 481 thẻ), `tracks.cpp = "C++ (English)"`.
  - Câu hỏi và `key_points` tiếng Anh, `summary` và `pitfalls` tiếng Việt, nguồn chính thức (cppreference, isocpp, gcc, cmake, googletest, gdb, valgrind).
  - Trường mới `example` (đoạn code C++ ngắn) có ở 84 thẻ.
  - Chỉ C++, không so sánh với ngôn ngữ khác.
  - Script soạn: `.claude/jobs/motorola/gen-cpp.js` (gitignore), gộp bằng `ghep-the.js the-cpp.json`.
- **`core.js`:**
  - 12 chủ đề mới trong `CV_TOPICS` (`track: 'cpp'`, nhóm "C++ (Endava)"): `cpp-core`, `cpp-ptr`, `cpp-mem`, `cpp-class`, `cpp-oop`, `cpp-move`, `cpp-tmpl`, `cpp-stl`, `cpp-algo`, `cpp-err`, `cpp-conc`, `cpp-tools`. Chủ đề cũ ngầm là track `cv`.
  - Id trộn mới `CV_DRILL_CPP = 'cpp'`; `'all'` vẫn chỉ là các chủ đề CV (kế hoạch Motorola dùng `topic=all`).
  - Hàm mới `cvDrillTrack(topicId)`. `cvTopicCards` lọc theo track của chủ đề. `cvDrillPick` truyền đúng track cho `ivReviewList` (trước đây cố định `'cv'` nên pool C++ sẽ ra rỗng) và xoay vòng chủ đề cho cả lượt trộn C++.
  - `cvTopicStats` trả thêm `track` từng chủ đề và `bySet: { cv, cpp }`. `cvInterviewCounts` trả `{ cv, cpp, flows, total }`, badge sidebar tính cả câu C++ cần ôn.
- **Tab `#/phong-van-cv`:**
  - câu mô tả có thêm vị trí Endava;
  - hero có hai dòng: "Luyện ngay 5 câu theo CV" và "Luyện 5 câu C++ (Endava)", mỗi dòng có số cần ôn và đã luyện riêng;
  - bảng chủ đề có nhóm "C++ (Endava)", mỗi dòng có thêm nút "Đọc";
  - "Luyện thêm" có link "Phỏng vấn hội thoại C++" (`#/phong-van?track=cpp&lang=en`).
- **Trang đọc lý thuyết `#/phong-van-cv/doc?topic=<id|all|cpp>` (`viewCvRead`):**
  - nút Luyện chủ đề này, mục lục bấm để nhảy tới câu;
  - mỗi câu có câu hỏi (có loa), badge điểm lần gần nhất hoặc "cần ôn", giải thích tiếng Việt, ý chính tiếng Anh (có loa), ví dụ code, lỗi hay gặp, nguồn.
- **Màn Luyện:**
  - đáp án hiện thêm `example`;
  - nhãn "Luyện C++ (Endava)", badge tên chủ đề khi trộn C++;
  - nút "Đọc lý thuyết" ở thanh trên khi luyện một chủ đề.
- **`server/prompts.js`:**
  - `grade_cv_answer` với thẻ `cpp`: vai C++ Software Developer Intern ở Endava, luật chỉ C++ (C++17/20), chấm mức intern, công nhận kiến thức C++ đúng chuẩn ngoài thẻ, câu mẫu không bịa dự án, gửi kèm `example`;
  - Phòng phỏng vấn hiểu track `cpp` (`isCppTrack`, `isCppRole`): vai Endava ở `interview_ask` và `interview_reply`, mentor C++ ở `interview_discuss`, tổng kết, `codeLangFor` trả `cpp`;
  - `content_fix` giữ phạm vi C++ cho thẻ `cpp`. Trường `example` không sửa được qua "Báo lỗi thời" (không nằm trong `ALLOWED_FIELDS`).
### Claude đã kiểm
- `node --check`, mọi file trong `tests/` không có ✗, `check-content.js` đạt.
  - Test mới: 12 chủ đề cpp, mọi thẻ cpp thuộc đúng 1 chủ đề, `'cpp'` đủ 119 thẻ, `'all'` không lẫn thẻ cpp;
  - `cvDrillPick` với C++ (đến hạn trước, thẻ mới xoay vòng chủ đề), `bySet`, `cvInterviewCounts`;
  - prompt chấm và Phòng phỏng vấn với thẻ cpp.
- Thử trên 8782 (dữ liệu thử):
  - hero hai dòng, bảng có nhóm C++ và nút Đọc;
  - trang Đọc: mục lục nhảy đúng, đủ phần, có ví dụ code;
  - màn Luyện trộn C++: nút "Không biết" hiện ví dụ code, badge sidebar tăng;
  - một lượt chấm thật bằng agy (câu pointer vs reference, 4/5, câu mẫu không bịa dự án), xong đã đổi `agyPath` của dữ liệu thử về đường dẫn giả;
  - khung 375 px không tràn (đã sửa lưới `.cvd-row` trên điện thoại cho hai nút Đọc + Luyện), console không lỗi.
- **Chưa thử:** một buổi Phòng phỏng vấn hội thoại track `cpp` với AI thật.
### Chờ người dùng quyết
- Có thêm chủ đề nhỏ theo tin tuyển Endava không: Linux & Bash cơ bản, socket/TCP, telecom/5G cơ bản? Người dùng mới chỉ yêu cầu C++, nên chưa làm.
- Có đưa 13 thẻ OOP (C++) tiếng Việt và thẻ DSA sẵn có vào nhóm C++ của tab không?

## Giọng đọc Kokoro chạy trên máy (2026-12-03, Claude làm trực tiếp)
Người dùng thấy mọi giọng của trình duyệt đều dở, chọn cách chạy giọng AI Kokoro trên máy và đồng ý tải 3 file (khoảng 370 MB) vào `E:\ai-thucchien-tts` (ngoài repo).
### Cài ngoài repo (`E:\ai-thucchien-tts`)
- `venv\` (Python 3.14 của máy) có `sherpa-onnx==2.0.3` (wheel `sherpa_onnx` 2,5 MB + `sherpa_onnx_core` 17,2 MB từ PyPI).
- `models\kokoro-multi-lang-v1_0\` giải nén từ `kokoro-multi-lang-v1_0.tar.bz2` (release `tts-models` của k2-fsa/sherpa-onnx): Kokoro-82M v1.0, 54 giọng, dùng 28 giọng tiếng Anh.
- Server tìm thư mục `ai-thucchien-tts` cạnh repo (nên worktree `E:\ai-thucchien-hoc` cũng thấy), hoặc Cài đặt `ttsDir`, hoặc biến `TRAM_TTS_DIR`.
### Đã làm
- **Vì sao phải tự chuyển chữ → âm vị (`server/tts-g2p.js`):** sherpa-onnx 2.0.3 đọc theo từ điển `lexicon-us-en.txt`/`lexicon-gb-en.txt` và **bỏ qua** mọi từ không có trong từ điển (log "OOV word skipped"), mà từ điển thiếu cả dạng số nhiều/quá khứ thường gặp (programs, wanted, dogs, companies, websites). Bỏ từ điển thì model không đọc gì.
  - Chuẩn hóa: số, giờ (9:30), a.m./p.m., tiền ($25.50, $2.5 million), %, số thứ tự, năm, thập niên, số điện thoại, khoảng số (Q8–10), e.g./Mr./etc., C++, C#, .NET, `*.js`.
  - Tra từ điển → ghép đuôi từ gốc có trong từ điển (-s/-es/-ies theo âm cuối, -ed, -ing, -er, -ly, -ness…, 's, n't, tiền tố re-/un-…) → tách camelCase (useState), gạch nối, từ ghép (frontend) → viết tắt chữ hoa đánh vần (API, CV; REST, CRUD đọc như từ) → từ không có nguyên âm đánh vần (html, npm) → tên lạ đọc theo quy tắc chữ → âm. Bảng `RESPELL` cho tên công nghệ hay gặp (JSON, Endava, Motorola, Zustand, tuple, deque…).
  - "the" đọc ðə/ði theo âm sau, "a" là ɐ. Câu dài cắt ở dấu phẩy (tối đa 300 ký hiệu), câu ngắn gộp tới 200.
  - Đo trên 1.527 câu tiếng Anh trong `data/`: chỉ 0,73% từ phải đoán bằng quy tắc (chủ yếu tên riêng, tên thư viện).
- **`server/tts_kokoro.py`:** tiến trình nạp model một lần (khoảng 3 giây, khoảng 570 MB RAM), nhận âm vị qua stdin (JSON mỗi dòng, `GenerationConfig.tokens`), ghi WAV 24 kHz. Chạy bằng `python -I` (không nạp code từ thư mục hiện tại).
- **`server/tts.js` (`Kokoro`):** tìm chỗ cài, danh sách giọng kèm hạng chất lượng theo VOICES.md của tác giả (Heart A, Bella A-, Nicole/Emma B-…), hàng đợi một tiến trình, gộp yêu cầu trùng, đệm WAV ở `<USER>/tts-cache` (tên băm `G2P_VERSION` + giọng + tốc độ + chữ, quá 500 MB thì xóa file dùng lâu nhất), tự tắt Python sau 10 phút không dùng. **Sửa cách đọc trong `tts-g2p.js` thì tăng `G2P_VERSION`** để không phát lại file cũ.
- **API:** `GET /api/tts/status[?warm=1]` (danh sách giọng; `warm` nạp sẵn model), `GET /api/tts?voice=af_heart&speed=0.95&text=…` trả `audio/wav` (tối đa 600 ký tự). Cổng điện thoại 8787 dùng được (không nằm trong `Phone.blockedApi`).
- **`js/core.js`:** giọng Kokoro mang tên `kokoro:<id>`; `isKokoroVoice`, `kokoroId`, `kokoroPartner` (người gọi mặc định: giọng Kokoro khác giới cùng vùng), `kokoroVoiceObjs`, `speechVoiceFor(role, chính, người gọi)`, `kokoroSpeed`, `kokoroChunks` (đoạn đầu dài cắt ở dấu phẩy để nghe sớm). `voiceScore` cho Kokoro 1 điểm: **không bao giờ tự chọn**, chỉ dùng khi người học chọn ở trang Thử giọng. `pickVoices` lấy giọng Kokoro khác giới làm người gọi khi giọng chính là Kokoro.
- **`speak()` trong `js/app.js`:** giọng được chọn là Kokoro thì tải WAV từng câu và phát bằng `Audio` (soạn trước hai câu sau trong lúc đọc), `stopSpeak()` dừng cả Kokoro; Kokoro lỗi (chưa cài, server cũ, 4xx/5xx) thì phần còn lại đọc bằng giọng trình duyệt. Thêm `opts.onPlay`. Giữ 40 file gần nhất dạng objectURL để bấm nghe lại không phải tải lại. Đã chọn Kokoro thì mở app là gọi `warm`.
- **Trang `#/giong`:** nhóm "Kokoro (đọc trên máy)" đứng đầu, xếp theo hạng, mỗi dòng ghi vùng, nam/nữ, hạng; đang chờ soạn câu đầu thì dòng nhấp nháy và ghi "đang soạn giọng…"; chưa dùng được thì ghi lý do. **Cài đặt:** ô chọn giọng có nhóm Kokoro.
### Claude đã kiểm
- `node --check`, mọi file trong `tests/` không có ✗ (thêm `tests/tts.test.js`: 22 test, dùng từ điển nhỏ viết tay, không chạy model), `check-content.js` đạt.
- Đo trên máy này (Xeon E3-1505M, 4 luồng): soạn mất khoảng 0,7 thời lượng câu (khoảng 0,9 khi trình duyệt đang phát), lần đầu kể cả nạp model khoảng 5,6 giây, câu đã đệm trả trong khoảng 10 ms.
- Thử trên 8782 (dữ liệu thử): nhóm Kokoro hiện đủ 28 giọng; Nghe Heart đọc hết 5 câu bằng Kokoro; chọn Heart làm giọng chính thì người gọi tự là Michael và "Nghe thử như đề Q8–10" đọc đúng hai giọng; giọng sai (400) thì tự đọc bằng giọng trình duyệt; Cài đặt hiện "Kokoro Heart · hạng A"; khung 375 px ổn, console không lỗi.
- **Chưa kiểm:** tai người nghe (Claude không nghe được), học trên điện thoại với Kokoro.
### Chờ người dùng quyết
- ~~Chọn giọng Kokoro nào làm giọng chính/người gọi~~: người dùng chọn **Heart** (3/12, "thay bằng Heart"), xem mục dưới.
- Nếu thấy chậm: bản model int8 (khoảng 130 MB) nhanh hơn nhưng phải tải thêm, hỏi trước khi tải.

### Giọng mặc định là Kokoro Heart (2026-12-03, Claude làm trực tiếp)
- Người dùng nghe thử rồi bảo "thay bằng Heart". Giờ chưa chọn gì thì giọng chính là **Kokoro Heart**, người gọi Q8–10 là Kokoro Michael (`kokoroPartner`).
- **`js/core.js`:** `DEFAULT_VOICE = 'kokoro:af_heart'`; `mainVoiceName(lưu, kokoroOk)` ra giọng thật sự dùng (`''` đã lưu = Heart; `VOICE_BROWSER_AUTO = 'trinh-duyet'` = trình duyệt tự chọn như trước; server báo Kokoro không dùng được thì trả `''` để khỏi gửi yêu cầu hỏng). `voiceChoiceMigrate` đổi **một lần** trên mỗi trình duyệt (dấu `tram.giongDoi = heart-1`): bỏ giọng chính đã lưu để về Heart, bỏ giọng người gọi của trình duyệt, giữ giọng người gọi Kokoro. Chọn giọng khác sau đó thì giữ nguyên.
- **`js/app.js`:** mọi chỗ đọc `tram.giong` đi qua `giongChinh()`; mở app là gọi `warm` (vì mặc định là Kokoro, worker Python chạy khoảng 570 MB RAM, tự tắt sau 10 phút rảnh). Trang `#/giong` ghi "mặc định", nút "Về mặc định (Heart)". Cài đặt có hai mục đầu: "Mặc định: Kokoro Heart" và "Tự chọn giọng tự nhiên nhất của trình duyệt".
- **Đã kiểm:** `tests/tts.test.js` 24 test, mọi file test không có ✗, `check-content.js` đạt; thử trên 8782 (dữ liệu thử): trình duyệt từng lưu giọng David + người gọi Google thì F5 xong thành Heart (mặc định) + Michael; chọn Bella rồi F5 vẫn là Bella; "Về mặc định" về Heart; "Nghe thử như đề" gửi `voice=af_heart`; Cài đặt chọn "trình duyệt tự chọn" thì lưu `trinh-duyet` và đọc bằng giọng trình duyệt.

## Ôn sát JD Endava, chữa lỗi chi tiết, trả lời tiếng Anh hay tiếng Việt, phỏng vấn thử như thật (2026-12-03, Claude làm trực tiếp)
Người dùng gửi JD C++ Software Developer Intern của Endava (nhóm CSCF/IMS, TP.HCM, https://jobs.smartrecruiters.com/Endava/744000164255094). Họ muốn:
- giải thích chi tiết từng lỗi sai;
- phỏng vấn "như thật";
- câu trả lời tiếng Việt đầy đủ như tiếng Anh;
- tập trung 2 tuần vào phỏng vấn theo CV và kiến thức. Họ chọn "Phỏng vấn là chính, giữ tối thiểu TOEIC + khóa luận".

Sau đó họ nói rõ: mỗi câu được trả lời bằng tiếng Anh **hoặc** tiếng Việt, và AI nói lại, giải thích, chữa bằng đúng tiếng đó.

### Đã làm
- **Thẻ (`data/cards/cards.json`, tổng 550 thẻ):**
  - 119 thẻ `cpp-*` có thêm `answer_vi`: câu trả lời mẫu tiếng Việt đầy đủ như `key_points`, thuật ngữ tiếng Anh giữ nguyên.
  - 69 thẻ JD mới, cũng track `cpp`, mỗi thẻ 4 ý chính, có `answer_vi`, nguồn https (RFC và 3GPP TS):
    - `jd-hr` (10: giới thiệu, Why Endava, Why C++, hành vi, "bạn có câu hỏi gì"; không bịa kinh nghiệm);
    - `jd-c` (9);
    - `jd-linux` (11: Linux, shell, Git, GDB);
    - `jd-net` (10);
    - `jd-sip` (12);
    - `jd-ims` (9);
    - `jd-dia` (8).
  - `tracks.cpp` = "C++ & JD Endava (English)".
  - Script soạn trong `.claude/jobs/motorola/` (gitignore): `jd-1..3.js`, `gen-jd.js`, `answer-vi-cpp-1..3.js`, `ghep-answer-vi.js`. **Chạy lại `gen-cpp.js` + `ghep-the.js` sẽ mất `answer_vi`, phải chạy lại `ghep-answer-vi.js`.**
- **`server/content.js`:** `answer_vi` và `example` sửa được qua "Báo lỗi thời" khi thẻ có trường đó; nếu có thì không được rỗng.
- **`js/core.js`:**
  - 7 chủ đề JD trong `CV_TOPICS`, nhóm riêng (`jd-linux` tên "Linux, shell, Git & GDB").
  - `answerLang(text, fallback)`: câu trả lời là tiếng Việt khi ≥25% số từ có dấu tiếng Việt hoặc là từ tiếng Việt không dấu hay gặp.
  - `ivSanitizeReview` giữ `mistakes`, `model_answer_alt`, `lang`. Trước đây nó bỏ mất, nên Phòng phỏng vấn không hiện chữa lỗi.
  - Phỏng vấn thử: `MOCK_PARTS`, `mockAgenda(cards, concepts, today)`, `mockStats(items)`.
  - `mockDoneOn` tính cả `state.cvMocks`.
- **Kế hoạch 15 ngày (`data/motorola-plan.json`, `PLAN_V = 5`):** "Ôn phỏng vấn Motorola + Endava (3/12–17/12)".
  - Mỗi ngày: 5 câu CV (`cvTopic`/`cvN`), 5–10 câu kiến thức C++/JD (`kt`/`ktN`) và DSA.
  - Phỏng vấn thử vào ngày 5, 8, 11, 14. Bước tiếp theo trỏ `#/phong-van-cv/thu`.
  - `plan.focus` (`planFocus`, 3/12–17/12):
    - bước phỏng vấn đứng đầu;
    - tạm ngưng từ mới, ngữ pháp, Kotlin, Phòng phỏng vấn lẻ, DSA lẻ, dự án;
    - TOEIC 1 bài/ngày, Speaking và Writing xen kẽ;
    - khóa luận tối đa 2 phiên;
    - Ôn tập bỏ Kotlin/RN.
  - Kế hoạch cũ giữ ở `tests/fixtures/motorola-plan-cu.json` để test kiểu cũ.
- **`server/prompts.js`:**
  - `MISTAKES_SPEC`: chữa từng lỗi gồm câu bạn nói, loại (sai/thiếu/mơ hồ), vì sao, đúng là, câu tiếng Anh nên nói, ví dụ.
  - `grade_cv_answer` nhận `lang`:
    - mọi phần giải thích viết bằng tiếng người học dùng;
    - không trừ điểm vì chọn tiếng;
    - luôn có cả `better_answer_en` và `better_answer_vi`.
  - Phòng phỏng vấn đáp theo tiếng của câu trả lời gần nhất.
  - Prompt mới `mock_reply` (fast): người phỏng vấn trung lập, không chữa bài, không gợi ý. Hỏi vặn chỉ khi câu trả lời mơ hồ hoặc sai và còn lượt (câu hành vi thì hỏi chi tiết kiểu STAR). Câu chốt không bịa thông tin về Endava. Câu kế tiếp được hỏi lại bằng tiếng ứng viên đang dùng.
  - Prompt mới `mock_summary` (fast): tổng kết tiếng Việt gồm nhận định, điểm mạnh, sửa trước tiên, cách trả lời và ngôn ngữ, mấy ngày tới ôn gì.
- **Màn Luyện `#/phong-van-cv/luyen`:**
  - Trả lời tiếng Anh hay tiếng Việt đều được. Nút "Tiếng Anh/Tiếng Việt" chỉ chọn tiếng cho mic (`tram.cvLang`); tiếng chấm do `answerLang` tự nhận.
  - Kết quả gồm: "Ý bạn đã đúng", "Chữa từng lỗi", "Sửa tiếng Anh", câu mẫu hai tiếng (tiếng đã trả lời đứng trước, có nút Nghe).
  - Ô "Hỏi lại về lỗi này" có các nút "Tại sao câu của tui sai?", "Giải thích lại dễ hiểu hơn", "Cho ví dụ code", "Người phỏng vấn sẽ hỏi tiếp gì?", dùng `interview_discuss`.
  - Chữ AI viết hiện **đậm** và `code` (hàm `mdInline`/`mdHtml`). Nút Nghe bỏ ký hiệu markdown (`boMd`).
- **Trang Đọc:** mỗi câu có "Trả lời mẫu tiếng Việt" và nút Nghe giọng vi-VN.
- **Phòng phỏng vấn `#/phong-van`:**
  - có nút EN/VI cho mic (`tram.ivMic`);
  - người phỏng vấn đáp theo tiếng của câu trả lời gần nhất, câu hỏi vặn tiếng Anh mới đọc to.
- **Phỏng vấn thử như thật `#/phong-van-cv/thu` (`viewCvMock`):**
  - Buổi 10 câu, khoảng 30–40 phút: giới thiệu → Why Endava/Why C++ (đổi theo ngày) → 3 câu C++ → C/Linux → mạng/SIP → SIP/IMS/Diameter → 1 câu hành vi → "Do you have any questions for us?".
  - Chọn câu: câu yếu (lần cuối < 4) trước, rồi câu chưa hỏi (C++ ưu tiên con trỏ, bộ nhớ, lớp, OOP, move, STL, đa luồng), câu đã ổn để cuối. Xoay theo ngày, một khối không trùng chủ đề.
  - Mỗi câu kỹ thuật hỏi vặn tối đa 2 lần, mở đầu và hành vi 1 lần.
  - Giữa buổi không có điểm. Câu vừa xong được chấm ở nền (`grade_cv_answer`) trong lúc người học đọc câu sau.
  - Nút "Em không biết câu này": 1 điểm, vào Ôn tập. Người phỏng vấn đáp đúng tiếng của câu đang hỏi.
  - Lời chuyển và câu hỏi được đọc lần lượt, mỗi đoạn bằng giọng đúng tiếng (`mockSpeakSeq`). Khi lời chuyển tiếng Việt mà câu hỏi tiếng Anh thì tách hai bong bóng.
  - "Câu hỏi gốc" (tiếng Anh) hiện dưới chat khi câu hỏi đã được nói lại.
  - Kết thúc (hết câu hoặc "Kết thúc buổi"): trang kết quả hiện ngay, địa chỉ đổi sang `?xem=<id>`. Trang gồm:
    - điểm trung bình chung và theo phần;
    - lời chào kết;
    - tổng kết;
    - từng câu: điểm, xem lại hỏi đáp, nhận xét, ý đúng, chữa từng lỗi, câu mẫu Anh và Việt, link Đọc và Luyện chủ đề. Câu dưới 4 điểm mở sẵn.
  - Lưu ở `S.cvMock` (buổi đang làm) và `S.cvMocks` (5 buổi gần nhất).
  - F5 giữa chừng không mất bài: đang chờ AI thì hỏi lại; câu thiếu điểm hoặc tổng kết thiếu thì tự chạy lại; lỗi thì có nút "Gửi lại", "Chấm lại", "Viết lại tổng kết".
  - Trang Phỏng vấn theo CV có lối vào "Phỏng vấn thử Endava (như thật)".

### Claude đã kiểm
- `node --check` các file đã sửa. Mọi file trong `tests/` không có ✗ (33 file). `check-content.js` đạt (550 thẻ).
- Test mới:
  - `answerLang`, `ivSanitizeReview`;
  - module cpp: 19 chủ đề, `answer_vi` ≥200 ký tự, thẻ JD 4 ý chính + nguồn https;
  - `mockAgenda`: 10 câu đúng thứ tự phần, không trùng, 3 câu C++ khác chủ đề, câu yếu trước, câu đã ổn không chen, xoay theo ngày;
  - `mockStats`;
  - `motorolaDayStatus` xong ngày nhờ `cvMocks`;
  - prompt `mock_reply`, `mock_summary`, `grade_cv_answer` (tiếng giải thích theo tiếng trả lời).
- Thử trên 8782 (dữ liệu thử). Tạm trỏ `agyPath` của dữ liệu thử sang agy thật, xong đã trả về đường dẫn giả:
  - Phỏng vấn thử: câu 1 trả lời tiếng Việt → người phỏng vấn cảm ơn và hỏi câu 2 bằng tiếng Việt (có "Câu hỏi gốc").
  - Câu 2 trả lời tiếng Anh, sơ sài → hỏi vặn bằng tiếng Anh. Trả lời câu vặn tiếng Việt → câu 3 hỏi tiếng Việt.
  - "Em không biết" → qua câu 4. Trả lời tốt → sang câu 5, không hỏi vặn.
  - "Kết thúc buổi" → trang kết quả: 4/10 câu, điểm 3, 3, 1, 4; tổng kết tiếng Việt cụ thể theo câu.
  - F5 giữa chừng giữ nguyên bài. Màn Luyện chấm câu tiếng Việt → nhận xét và chữa lỗi tiếng Việt, câu mẫu tiếng Việt đứng trước.
  - Khung 375 px không tràn. Console không lỗi.
- Đã sửa trong lúc thử:
  - khung trả lời từng che bong bóng cuối (bỏ `sticky` ở màn này);
  - icon `user`/`clipboard-check`/`message-circle` không có trong `js/icons.js`;
  - dấu `**`/backtick hiện thô;
  - nút "Đọc <chủ đề dài>" tràn trên điện thoại;
  - lời đáp khi bỏ qua câu sai tiếng.
- **Chưa kiểm:**
  - tai người nghe (giọng Heart/Michael đọc lời chuyển tiếng Việt bằng giọng vi-VN của trình duyệt);
  - buổi đủ 10 câu;
  - học trên điện thoại.
- Có sẵn từ trước, không thuộc đợt này: thanh trên cùng tràn ngang khi cửa sổ hẹp khoảng 1000 px và AI đang chạy.

### Chờ người dùng quyết
- Có muốn mic tự đổi theo tiếng người phỏng vấn vừa dùng không? Hiện nút EN/VI giữ lựa chọn của người học.

## Câu hỏi đầy đủ cho 188 thẻ C++ và JD (2026-12-03 tối, Claude làm trực tiếp)

Người dùng phàn nàn: các câu hỏi "chẳng có đầu đuôi gì". Nguyên nhân là `concept` của thẻ chỉ là tiêu đề chủ đề, ví dụ "Stack vs heap memory" hay "std::atomic". Màn Luyện lại hiện nguyên tiêu đề đó làm câu hỏi, còn Phỏng vấn thử bảo AI hỏi đúng nghĩa tiêu đề. Đề không nói phải trả lời tới đâu, nhưng lúc chấm AI lại đòi đủ các ý trong `key_points`. Có 266/360 thẻ của tab Phỏng vấn theo CV bị như vậy: 162/172 thẻ CV, 90/119 thẻ C++, 14/69 thẻ JD. Người dùng chọn làm C++ và JD trước.

### Đã làm
- **Dữ liệu:** 188 thẻ track `cpp` (119 thẻ C++ và 69 thẻ JD) có thêm hai trường, đặt ngay sau `concept`:
  - `question`: câu hỏi phỏng vấn tiếng Anh.
  - `question_vi`: bản tiếng Việt.
  - Claude tự viết từng câu, bám đúng `key_points` để hỏi gì chấm nấy.
  - Thẻ hành vi hỏi rõ phạm vi, ví dụ "Tell me about yourself: your studies, what you have built, and why you are applying for this C++ internship."
- **Logic:** `C.cardQuestion(card, lang)` trong `js/core.js`. `vi` thì lấy `question_vi`, thiếu thì lùi về `question` rồi `concept`.
- **Màn Luyện:**
  - Hiện câu hỏi tiếng Anh, bên dưới là bản tiếng Việt.
  - `concept` lùi thành nhãn nhỏ phía trên.
  - Nút Nghe đọc câu hỏi thật.
  - Phần "Bàn luận thêm" gửi câu hỏi thật cho AI.
- **Trang Đọc lý thuyết:** mỗi thẻ có ô "Câu hỏi phỏng vấn" (Anh và Việt). Nút loa đọc câu hỏi.
- **Phỏng vấn thử:**
  - Câu mở đầu và câu kế đều dùng câu hỏi thật. Khi người học đang nói tiếng Việt thì gửi `question_vi` cho `mock_reply`.
  - Bấm bỏ qua câu thì dùng câu soạn sẵn đúng tiếng.
  - "Câu hỏi gốc" là `question` tiếng Anh.
  - Tổng kết gửi câu hỏi thật.
- **Prompt `grade_cv_answer`:**
  - Dùng `question` làm "Interview question".
  - Thẻ có `question` thì thêm luật: ý nào trong thẻ mà câu hỏi không hỏi thì chỉ là điểm cộng, không tính là thiếu.
- **Kiểm nội dung (`server/content.js`):**
  - `question`/`question_vi` phải là câu hoàn chỉnh, kết thúc bằng "?" hoặc ".", và phải đi cùng nhau.
  - Báo lỗi thời được sửa luôn hai trường này.
  - `docs/cap-nhat-the-kien-thuc.md` có thêm dòng mô tả hai trường.

### Claude đã kiểm
- `node --check` các file đã sửa. Mọi file trong `tests/` không có ✗. `check-content.js` đạt (550 thẻ).
- Test mới:
  - `cardQuestion`.
  - Đủ 188 thẻ có câu hỏi Anh và Việt, không trùng, không còn là nhãn.
  - `validateItem` với `question`.
  - `grade_cv_answer` có câu hỏi thật và luật chấm theo câu hỏi.
- Thử trên 8782 (dữ liệu thử, AI giả), console không lỗi:
  - Màn Luyện chủ đề Bộ nhớ hiện đủ câu hỏi Anh và Việt.
  - Trang Đọc SIP hiện ô câu hỏi.
  - Phỏng vấn thử mới: câu 1 là câu giới thiệu đầy đủ. Bỏ qua thì câu 2 là câu hỏi thật, không hiện "Câu hỏi gốc".
- Chấm bằng AI thật trên 8782. agy của dữ liệu thử được trỏ tạm sang agy thật, xong đã trả về đường dẫn giả. Câu "memory layout" trả lời tiếng Việt, chỉ nói stack và heap → 3/5. AI chữa đúng các vùng mà câu hỏi đã nêu (text, data, BSS), giải thích bằng tiếng Việt và có câu mẫu Anh, Việt.

### Còn lại
- 162 thẻ CV web (track `cv`) vẫn chỉ có tiêu đề. Đợt sau viết `question`/`question_vi` cho chúng theo cùng cách (thẻ dự án nêu rõ bối cảnh trong code CopyPro/Travel Booking).

## Hộp 1–5 và Ôn tập cho tab Phỏng vấn theo CV (2026-12-03 tối, Claude làm trực tiếp)
Người học yêu cầu tab này có hộp như các mục ôn khác (DSA, Kotlin, Luồng dự án, Phòng phỏng vấn).

### Đã làm
- **Khối "Ôn tập" trên `#/phong-van-cv`** (giữa phần kế hoạch ngày và bảng chủ đề):
  - Mỗi bộ một dòng: "CV (Motorola)" và "C++ & JD Endava". Mỗi dòng có số câu đã luyện, số câu vững (hộp 4–5), dải Hộp 1–5, số câu chưa luyện và nút "Ôn N câu".
  - Danh sách gộp các câu đến hạn hoặc còn yếu của cả hai bộ, đến hạn trước. Mỗi dòng ghi câu hỏi (tiếng Việt nếu thẻ có `question_vi`), chủ đề, điểm lần trước, hạn ôn, nhãn "đến hạn ôn"/"còn yếu" và "Hộp n/5".
  - Bấm một dòng thì mở lượt Ôn tập bắt đầu bằng đúng câu đó.
  - Dùng chung `reviewSectionHtml`; hàm này có thêm tùy chọn `extra` (HTML thay cho dải hộp đơn) và hàm `boxStripHtml`.
- **Lượt Ôn tập** `#/phong-van-cv/luyen?topic=on-cv` và `topic=on-cpp`:
  - Chỉ hỏi câu trong danh sách Ôn tập: câu chưa làm hôm nay trước, rồi câu hôm nay vừa sai. Không thêm câu mới.
  - Mỗi lượt tối đa 5 câu. Hết câu cần ôn thì báo "Không còn câu nào cần ôn".
  - Màn "Xong 5 câu" có nút "Ôn tiếp (còn N câu cần ôn)".
- **Sau khi chấm hoặc bấm xem đáp án:** hiện "Hộp n/5 · hỏi lại …" ngay dưới điểm.
  - Màn "Xong 5 câu" có nhãn Hộp ở từng câu.
  - Trang Đọc lý thuyết có nhãn Hộp cạnh điểm.
  - Sửa luôn lỗi cũ: các dòng ở màn "Xong 5 câu" (là nút) bị lệch độ rộng.
- **Luật hộp:** giữ nguyên `ivRecordAnswer` dùng chung với Phòng phỏng vấn.
  - 4–5 điểm lên một hộp (lần đầu vào Hộp 2).
  - 1–2 điểm, hoặc bấm xem đáp án, về Hộp 1.
  - 3 điểm giữ nguyên hộp.
  - Hạn ôn theo `IV_BOX_DAYS`: Hộp 1 là 1 ngày, rồi 3, 7, 14 ngày, Hộp 5 là 30 ngày.
- **`js/core.js`:**
  - `CV_REVIEW_CV`, `CV_REVIEW_CPP`, `cvIsReview`.
  - `cvTopicStats` trả thêm `solid` theo chủ đề, và `bySet.*.solid`, `bySet.*.hop[1..5]`.
  - `cvReviewList(cards, concepts, set, today)`.
  - `cvDrillPick` nhận tham số `firstId` và xử lý lượt Ôn tập.
  - `cvDrillTrack`/`cvTopicCards` hiểu hai id Ôn tập.
- Màn hẹp (điện thoại): câu hỏi Ôn tập chiếm cả dòng, nhãn xuống dòng dưới.

### Claude đã kiểm
- `node --check` các file js đã sửa. Mọi file trong `tests/` không có ✗. `check-content.js` đạt.
- `tests/cv-interview.test.js` lên 21 test. Test mới:
  - Đếm hộp và số câu vững theo bộ, kể cả dữ liệu cũ không có `box`.
  - `cvReviewList`: đúng bộ, đúng thứ tự, khớp số "cần ôn".
  - `cvDrillPick` lượt Ôn tập: chỉ câu cần ôn, `firstId` đứng đầu, lượt rỗng khi không có gì để ôn.
- Thử trên 8782 (dữ liệu thử), cả màn rộng và màn điện thoại 375px:
  - Dải hộp của hai bộ hiện đúng.
  - Bấm câu "C++ build" thì lượt Ôn tập mở đúng câu đó.
  - Xem đáp án thì hiện "Hộp 1/5 · hỏi lại ngày mai".
  - Xong 5 câu thì hiện "Ôn tiếp (còn 7 câu cần ôn)".
  - Trang Đọc C++ nền tảng có nhãn Hộp.

## Bỏ câu giới thiệu bản thân và câu hành vi khỏi bộ CV (2026-12-04, Claude làm trực tiếp)

Người dùng muốn bộ CV (Motorola) chỉ hỏi kiến thức, kinh nghiệm, keyword và dự án trong CV, không hỏi về bản thân hay kỹ năng mềm.

### Đã làm
- **`data/cards/cards.json`:** xóa 12 thẻ. Bộ CV còn 208 thẻ, tổng 538.
  - 6 thẻ `cv-intro-*`: Tell me about yourself, Why Motorola, Why internship, điểm mạnh/yếu, học Mạng mà ứng tuyển SWE, câu hỏi cho người phỏng vấn.
  - 6 thẻ `cv-star-*`: làm việc nhóm, mắc lỗi, deadline gấp, học công nghệ mới, nhận góp ý, ưu tiên việc.
- **`js/core.js`:** bỏ hai chủ đề `intro` và `star` (nhóm "Giới thiệu & hành vi") khỏi `CV_TOPICS`. Link cũ `?topic=intro` hay `?topic=star` giờ mở lượt trộn CV.
- **`data/motorola-plan.json`:**
  - Ngày 1 và ngày 15 chuyển sang `all` (trộn CV).
  - Ngày 6 chuyển sang `pay` (Thanh toán), việc nói đổi thành kể luồng VNPay trong Travel Booking.
- **Chưa đụng:** bộ C++ & JD Endava (`jd-hr-*`, 10 thẻ) vẫn giữ. Phỏng vấn thử Endava dùng chúng để mở đầu, hỏi hành vi và kết thúc.
- `state.concepts` của người dùng còn điểm của 12 thẻ đã xóa. Code chỉ duyệt thẻ đang có nên chúng không hiện và không tính vào số cần ôn.

### Claude đã kiểm
- `node --check`. Mọi file trong `tests/` không có ✗. `check-content.js` đạt (538 thẻ).
- `tests/cv-interview.test.js`:
  - Test `CV_TOPICS` kiểm thêm: không còn thẻ `cv-intro-`/`cv-star-` và không còn chủ đề `intro`/`star`.
  - Test xoay vòng chủ đề dùng `cv-p1-*` thay `cv-intro-*`.
- `tests/fixtures/motorola-plan-cu.json` và `tests/motorola-plan.test.js` đổi link `intro`/`star` sang `node`/`pay`.
- Thử trên 8782 (dữ liệu thử):
  - Bảng chủ đề bắt đầu từ "Dự án & thực tập", bộ CV ghi 208 câu.
  - `?topic=intro` mở lượt trộn CV, `?topic=pay` chạy bình thường.

## Câu hỏi đầy đủ cho 208 thẻ CV (2026-12-04, Claude làm trực tiếp)

Người dùng thấy câu hỏi CV "chưa là câu hỏi": màn Luyện chỉ hiện `concept`, ví dụ "TanStack Query: QueryClient defaults in CopyPro". Họ muốn sửa giống đợt 8698671 cho C++/JD.

### Đã làm
- **`data/cards/cards.json`:** cả 208 thẻ track `cv` có thêm `question` (tiếng Anh) và `question_vi`, đặt ngay sau `concept`.
  - Mỗi câu hỏi đúng các ý trong `key_points`, nhắc tên dự án hoặc chi tiết code khi ý chấm có nhắc.
  - Áp dụng cho thẻ dự án (AIPOWER, Travel Booking, CopyPro) lẫn thẻ kiến thức `cvt-*`.
  - Câu tiếng Anh dài 12–40 từ, trung bình khoảng 25. Không có hai thẻ nào trùng câu.
- **Không sửa code:**
  - Màn Luyện, Đọc lý thuyết, danh sách Ôn tập và Nghe dùng `C.cardQuestion`. Hàm này lấy `question` nếu thẻ có, cho mọi track.
  - `grade_cv_answer` tự thêm luật "chấm theo đúng câu hỏi" khi thẻ có `question`.
  - Server đọc `cards.json` mỗi lần gọi nên 8777 không cần restart.
- `docs/cap-nhat-the-kien-thuc.md`: ghi thẻ CV cũng có `question`/`question_vi`.

### Claude đã kiểm
- Mọi file trong `tests/` không có ✗. `check-content.js` đạt.
- Test dữ liệu thật trong `cv-interview.test.js` giờ kiểm cả 188 thẻ cpp và 208 thẻ cv: câu đầy đủ, đủ dài, bản Việt có dấu, mỗi thẻ một câu riêng.
- Thử trên 8782 (dữ liệu thử):
  - `luyen?topic=tq`: concept lùi thành nhãn nhỏ, phía dưới là câu hỏi tiếng Anh rồi bản Việt.
  - `doc?topic=travel`: 18 ô "Câu hỏi phỏng vấn".
  - Danh sách Ôn tập ở `#/phong-van-cv` hiện câu hỏi tiếng Việt của thẻ CV.

## Tạm ẩn câu kiến thức của bộ CV, chỉ hỏi về dự án (2026-12-04, Claude làm trực tiếp)

Người dùng muốn bộ CV tạm thời chỉ giữ câu hỏi về dự án của họ, các câu khác ẩn đi. Chỉ áp dụng cho bộ CV, bộ C++ & JD Endava giữ nguyên.

### Đã làm
- **`js/core.js`:**
  - Cờ `CV_ONLY_PROJECTS = true`.
  - Danh sách đầy đủ đổi tên thành `CV_TOPICS_ALL`. Ba chủ đề dự án (`aipower`, `travel`, `copypro`) có `project: true`.
  - `CV_TOPICS` giờ chỉ gồm các chủ đề đang hiện: 3 chủ đề dự án và toàn bộ chủ đề C++/JD.
  - Hàm mới:
    - `cvCardHidden`, `cvVisibleCards`, `cvTopicIsHidden`.
    - `motorolaCvTopic`: ngày có chủ đề CV đang ẩn thì luyện trộn `all`.
    - `motorolaPlanLinks`: link Luyện tới chủ đề ẩn đổi thành "Luyện CV: Trộn các dự án", link Đọc tới chủ đề ẩn bị bỏ.
  - `cvInterviewCounts` bỏ thẻ ẩn khi đếm số câu cần ôn.
  - `buildMotorolaStep` và `motorolaNextHref` (kế hoạch kiểu mới) dùng hai hàm trên.
- **`js/app.js`:**
  - Lọc `CARDS.cards` bằng `C.cvVisibleCards` ngay khi nạp `cards.json`, nên tab CV, Phòng phỏng vấn (track CV còn 36 thẻ), "Trộn chủ đề" và huy hiệu sidebar đều không thấy thẻ ẩn.
  - Lượt trộn bộ CV có nhãn "Trộn các dự án trong CV".
  - Đoạn giới thiệu đầu trang ghi rõ đang tạm ẩn câu kiến thức.
- **Bộ CV hiện còn 36 câu:** 6 AIPOWER, 18 Travel Booking, 12 CopyPro.
- **Không đụng tới:**
  - `cards.json`: 172 thẻ `cvt-*` vẫn còn đủ câu hỏi.
  - `motorola-plan.json`: kế hoạch gốc giữ nguyên. Các ngày 5–13 có chủ đề kiến thức, khi chạy thành luyện trộn dự án.
  - Điểm cũ trong `state.concepts`.
- **Mở lại:** đặt `CV_ONLY_PROJECTS = false` trong `js/core.js`, rồi sửa các test có điều kiện theo cờ này (test `CV_ONLY_PROJECTS` trong `cv-interview.test.js`).

### Claude đã kiểm
- `node --check`. Mọi file trong `tests/` không có ✗. `check-content.js` đạt.
- **`tests/cv-interview.test.js` (22 test):**
  - Test mới `CV_ONLY_PROJECTS`: chủ đề đang hiện, 36/188 thẻ, thẻ track khác giữ nguyên, `motorolaCvTopic`, `motorolaPlanLinks`.
  - Các test logic dùng thẻ giả `cv-aipower-*`/`cv-cp-*` thay `cvt-js-*`/`cvt-tq-*`.
  - `cvInterviewCounts` kiểm thẻ kiến thức đến hạn không bị đếm.
- **`tests/motorola-plan.test.js`:**
  - Chủ đề trong kế hoạch được kiểm theo `CV_TOPICS_ALL`.
  - Khi chạy, mọi ngày chỉ trỏ tới chủ đề đang hiện.
  - Ngày 5 chưa luyện thì việc đầu là `topic=all`.
- **Thử trên 8782 (dữ liệu thử):**
  - Bảng chủ đề chỉ còn "Dự án & thực tập", C++ (Endava) và JD Endava. Bộ CV ghi 0/36. Huy hiệu sidebar giảm vì không đếm thẻ ẩn.
  - `luyen?topic=all` có tiêu đề "Trộn các dự án trong CV". `doc?topic=js` báo chủ đề chưa có câu hỏi.
  - Phòng phỏng vấn track CV: 36 thẻ. Console không lỗi.

## Nút Luyện chỉ hỏi câu chưa luyện, nút Ôn mới hỏi câu trong hộp (2026-12-04, Claude làm trực tiếp)

Người dùng báo: bấm "Luyện 5 câu C++" mà vẫn bị hỏi lại câu đã luyện. Họ muốn Luyện chỉ ra câu chưa luyện bao giờ, còn câu trong hộp chỉ hỏi khi bấm Ôn.

### Đã sửa
- **`js/core.js`:**
  - `cvDrillPick` cho lượt Luyện (`all`, `cpp`, từng chủ đề) chỉ lấy thẻ chưa luyện (`!st || !st.n`). Không còn lấy thẻ đến hạn hay thẻ yếu để bù cho đủ 5.
    - Lượt trộn vẫn xoay vòng theo chủ đề.
    - Hết câu mới thì trả về ít hơn 5, hoặc mảng rỗng.
  - Lượt Ôn (`on-cv`, `on-cpp`) giữ như cũ: chỉ lấy câu trong `ivReviewList` (đến hạn hoặc còn yếu).
  - `firstId` (bấm một câu cụ thể) vẫn đứng đầu như trước.
  - Hàm mới `cvFreshCount(cards, concepts, topicId, today)` đếm số câu chưa luyện của một chủ đề; trả 0 cho chủ đề Ôn.
- **`js/app.js`:**
  - Nút lớn đầu trang ghi "Luyện n câu mới theo CV" / "Luyện n câu mới C++ & JD Endava". Hết câu mới thì nút mờ "Đã luyện hết câu mới".
  - Bảng chủ đề: chủ đề đã luyện hết (`practiced >= total`) hiện nút mờ "Hết câu mới" thay cho link Luyện.
  - Màn Luyện trống vì hết câu mới thì báo "Bạn đã luyện hết câu mới của …", kèm nút "Ôn n câu trong hộp (m câu cần ôn)" và nút về tab. Hàm mới: `cvOnLink`, `cvNoFreshHtml`.
  - Màn Xong: "Luyện tiếp n câu mới (còn N câu chưa luyện)" hoặc nhãn "Đã luyện hết câu mới", kèm nút Ôn nếu có câu cần ôn.
  - Đoạn hướng dẫn các bước: "Nút Luyện chỉ hỏi câu chưa luyện bao giờ; câu đã luyện vào hộp, bấm Ôn để hỏi lại".

### Claude đã kiểm
- `node --check`. Mọi file trong `tests/` không có ✗. `check-content.js` đạt.
- **`tests/cv-interview.test.js`:** các test chọn câu nay chờ đúng câu mới. Lượt Ôn chỉ chờ câu đã luyện. Có thêm assert cho `cvFreshCount`.
- **Thử trên 8784 (dữ liệu thử, bản sao của 8782, toàn bộ 8 câu `jd-dia-*` đã đánh dấu luyện):**
  - Hàng Diameter hiện 8/8 và nút mờ "Hết câu mới".
  - `luyen?topic=jd-dia` báo đã luyện hết câu mới, có nút "Ôn 5 câu trong hộp (11 câu cần ôn)" trỏ tới `on-cpp`.
  - Luyện `cpp`: 5 câu đều n=0 (cpp-core-headers, cpp-ptr-params…).
  - Ôn `on-cpp`: chỉ câu đã luyện.
  - Console không lỗi.

## Thêm bài DSA Quick Sort (2026-12-04, Claude làm trực tiếp)

Người dùng báo phần DSA chưa có bài sắp xếp Quick Sort và nhờ thêm vào.

### Đã làm
- **`data/dsa/problems.json`:** thêm bài #61 `quick-sort` ("Sắp xếp mảng bằng Quick Sort", Medium, hàm `quickSort(nums)` trả về mảng đã sắp xếp không giảm).
  - Tag `two-pointers`, cùng nhóm với hai bài sắp xếp có sẵn `sort-colors` và `merge-sorted-arrays`. Không gắn `backtracking`, vì `cvDsaNewProblems` đếm đúng 20 bài theo 5 tag CV, gắn vào thì test `cv-interview` sai.
  - Đề bài giải thích phân hoạch và đệ quy, cấm dùng hàm sắp xếp có sẵn (web không chặn được, chỉ ghi trong đề).
  - 3 gợi ý theo nấc: khung đệ quy → phân hoạch Lomuto → chọn chốt giữa và chia 3 vùng khi có nhiều phần tử trùng (nối với bài "Sắp xếp mảng 3 màu").
  - 13 test, 3 test ví dụ: mảng rỗng, 1 phần tử, đã sắp xếp, ngược, toàn phần tử bằng nhau, số âm, ±10^5, 40 số giả ngẫu nhiên và 30 số chỉ gồm -1/0/1.
  - `solution_js` và `solution_cpp` dùng chốt giữa và phân hoạch 3 vùng.
- **`js/app.js`:** hai chỗ ghi cứng "60 bài" giờ đếm theo số bài thật: đầu trang `#/dsa` và dòng DSA trong khối "Luyện thêm" của tab Phỏng vấn theo CV. Dòng sau cũng sửa "kế hoạch 14 ngày" thành lấy số ngày của `MOTOROLA_PLAN` (hiện là 15).

### Claude đã kiểm
- `check-dsa.js`: JS 61/61 bài, 683/683 test; C++ 36/36 bài, 408/408 test (có `quick-sort`). `check-content.js` đạt. Mọi file trong `tests/` không có ✗.
- Nộp thử: Lomuto chốt giữa và Lomuto chốt cuối đều Accepted 13/13. Ba lời giải sai đều bị Wrong Answer: làm mất phần tử trùng (7/13), dùng `sort()` mặc định so theo chuỗi (10/13), lệch chỉ số khi đệ quy (9/13).
- Server thử cổng 8785 (dữ liệu tạm): trang `#/dsa/quick-sort` hiển thị đủ đề, ví dụ, ràng buộc. Nộp C++ Lomuto trong web được Accepted 13/13. Đầu trang DSA ghi "Bộ 61 bài", tab CV ghi "61 bài, gồm các bài trong kế hoạch 15 ngày".
- Cổng 8777 cache danh sách bài DSA khi khởi động (`dsaCatalogCache`), nên muốn thấy bài mới phải checkout commit mới ở `E:\ai-thucchien-hoc` rồi khởi động lại server.

## Hạ bộ "C++ & JD Endava" về mức intern, bám JD (2026-12-04, Claude làm trực tiếp)

Người dùng báo nhiều câu C++ vượt mức intern/fresher và chưa sát JD C++ Intern của Endava (CSCF/IMS), nhờ đối chiếu nhiều nguồn rồi sửa lại.

### Nguồn đã đối chiếu
- JD Endava "C++ Intern" (SmartRecruiters 744000164255094). Phần bắt buộc: C/C++, OOP, cấu trúc dữ liệu, Linux, Git. Viễn thông (SIP, IMS, Diameter) và failover testing chỉ là điểm cộng.
- roadmap.sh/questions/cpp (mức beginner/intermediate) và bộ câu hỏi C++ cho fresher của GeeksforGeeks.
- Glassdoor, phỏng vấn C++ intern Endava (Iași): hỏi heap/stack, con trỏ, class, virtual, đa hình, override.
- Trang thực tập của Endava Việt Nam; các danh sách câu hỏi SIP/IMS cho fresher.
- RFC 3261 (SIP), RFC 6733 (Diameter), 3GPP TS 23.228 (IMS), cppreference, man7 để kiểm lại từng ý.

### Thước đo mức intern
- **C++:** hỏi khái niệm và cách dùng, không hỏi chi tiết kiểu luật sư ngôn ngữ. Đã bỏ khỏi câu hỏi và ý chấm: ODR, xvalue/prvalue, perfect forwarding, variadic template, partial specialization, SFINAE, memory_order, exception guarantee, copy-and-swap, CRTP, jthread, std::async/promise.
- **Viễn thông:** chỉ hỏi ở mức cơ bản. Không hỏi số byte, mã lệnh Diameter, giá trị timer, số hiệu 3GPP TS, AKA/IPsec, NAPTR (chỉ nhắc tên), icid, PCRF/BGCF/SLF.
- **Linux, Git, GDB:** lệnh dùng hằng ngày.

### Đã làm (chỉ sửa `data/cards/cards.json`)
- Sửa tại chỗ 67 thẻ `cpp-*` và 42 thẻ `jd-*`. Giữ nguyên `id`, nên câu đã luyện (36 thẻ cpp trong dữ liệu thật) vẫn giữ hộp. Trong đó 52 + 27 thẻ đổi câu hỏi; mọi thẻ được sửa đều viết lại `key_points`, `answer_vi`, `summary` theo câu mới, có khi đổi cả `pitfalls`, `example`, `sources` và tiêu đề `concept`. `verified` = 2026-12-04.
- Thay 4 thẻ vượt mức bằng thẻ mới cùng nhóm, để số thẻ vẫn là 119 `cpp-*` và 69 `jd-*`. Cả 4 thẻ cũ chưa từng được luyện.

  | Thẻ cũ | Thẻ mới |
  | --- | --- |
  | `cpp-move-forward` (perfect forwarding) | `cpp-move-multi-return`: trả nhiều giá trị bằng struct, pair/tuple, tham chiếu ra |
  | `cpp-tmpl-specialization` | `cpp-tmpl-vs-overload`: template vs overload, macro, void* |
  | `cpp-tmpl-variadic` | `cpp-tmpl-print-container`: hàm in mọi container |
  | `cpp-conc-async` (std::async/future) | `cpp-conc-semaphore`: mutex vs semaphore |
- Ví dụ thẻ hạ mức:
  - `cpp-class-rule-of-five` → rule of three + rule of zero.
  - `cpp-move-cpp17` → chỉ std::optional.
  - `cpp-conc-mutex` → lock_guard.
  - `jd-dia-header` → các trường chính, cờ R, ghép answer bằng Hop-by-Hop (bỏ số byte).
  - `jd-ims-interfaces` → chỉ Gm, Mw, ISC, Cx.
  - `jd-sip-transport` → bỏ giá trị Timer A/B và ngưỡng 1300 byte.
  - `jd-net-sip-dns` → SRV + A, thử server kế tiếp.
- Không đụng `jd-hr-*` và các thẻ đã vừa mức: 48 thẻ cpp (build-steps, ptr-vs-ref, stack-heap, raii, slicing…) và 27 thẻ jd (sip-what, sip-responses, sip-call-flow, ims-what, net-layers, linux-basic-cmds…).
- **Lưu ý:** `.claude/jobs/motorola/gen-cpp.js`, `the-cpp.json` và `answer-vi-cpp-*.js` (gitignore) giờ đã cũ. Đừng sinh lại thẻ cpp từ đó, vì sẽ ghi đè bản intern. Từ nay sửa thẳng `cards.json`.

### Claude đã kiểm
- Mọi file trong `tests/` không có ✗ (33 file). `check-content.js` đạt. `tests/cv-interview.test.js` vẫn kiểm 119 + 69 thẻ, đủ câu hỏi Anh/Việt, thẻ JD đúng 4 ý chấm, nguồn https.
- Quét câu hỏi và ý chấm của bộ cpp: không còn các từ vượt mức kể trên, trừ "NAPTR" (cố ý giữ ở mức biết tên trong `jd-net-dns`).
- Server thử cổng 8784 (dữ liệu tạm): trang Đọc của Đa luồng có "Mutex vs semaphore", trang Diameter hiện tiêu đề mới.

## Chấm từng ý chính của thẻ và phỏng vấn thử tự chọn chủ đề (2026-12-04 tối, Claude làm trực tiếp, commit `626d326`)

Người học thấy phần chữa đáp án ở màn Luyện còn hời hợt, chấm chưa đúng nên không học được hết các ý. Họ cũng muốn phỏng vấn thử theo chủ đề tự chọn: dự án trong CV, C++ và JD Endava. Phiên trước commit xong nhưng chưa kịp ghi mục này, phiên sau ghi bù và kiểm lại.

### Đã làm
- **`server/prompts.js`, `grade_cv_answer`:**
  - Chấm theo từng `key_point` của thẻ. AI trả về `ideas`, mỗi ý gồm `point`, `status` (`ok`, `partial`, `missing`, `wrong`, `extra`), `said` (câu người học đã nói), `explain_vi` (dạy lại ý đó, có ví dụ) và `say_en` (một câu tiếng Anh nên nói).
  - Chấm chặt hơn: chỉ nhắc tên thuật ngữ thì là `partial`. Ý mà câu hỏi không hỏi thì là `extra` và không tính.
  - `capScoreByIdeas`: điểm phải khớp bảng từng ý. Còn ý chưa `ok` thì tối đa 4; quá nửa số ý `missing`/`wrong` thì tối đa 3.
  - `mistakes` chỉ còn những câu người học nói sai, không lặp lại ý thiếu. Câu mẫu `better_answer_en` (80–140 từ) phải đủ mọi ý.
  - `covered` lấy các ý `ok`, `missing` lấy ý chưa đạt cộng lỗi. Kết quả kiểu cũ (`covered_vi`) vẫn đọc được.
  - Đã thử model mạnh: chất lượng ngang model nhanh nhưng mất 61 giây so với 19 giây, nên giữ `tier: 'fast'`.
  - `mock_reply`: câu thuộc dự án trong CV thì người phỏng vấn chỉ hỏi vặn về đúng dự án đó, không bịa chi tiết.
- **`js/app.js`:**
  - Khối "Chấm từng ý" (`ideasHtml`) ở màn Luyện và kết quả phỏng vấn thử. Ý chưa đạt mở sẵn, ý đúng gập lại, có nút loa cho `say_en`. Khi có bảng từng ý, khối lỗi đổi tên thành "Chỗ bạn nói sai".
  - Kết quả cũ không có `ideas` vẫn hiện "Ý bạn đã đúng" và "Chữa từng lỗi" như trước.
- **Phỏng vấn thử `#/phong-van-cv/thu`, nút chọn "Chương trình Endava" hoặc "Tự chọn chủ đề":**
  - Tick chủ đề theo 3 nhóm: Dự án trong CV (AIPOWER, Travel Booking, CopyPro), C++ (Endava) với 12 chủ đề, JD Endava với 7 chủ đề. Mỗi nhóm có nút "Chọn cả nhóm" và "Bỏ cả nhóm".
  - Chọn số câu: 5, 8, 10, 12 hoặc 15.
  - Lựa chọn lưu ở localStorage: `tram.mockMode`, `tram.mockTopics`, `tram.mockN`.
  - Lời mở đầu nêu đúng các phần đã chọn (`mockOpeningFor`). Buổi đang chạy lưu `custom: { topics, n }` trong `S.cvMock`.
- **`js/core.js`:** thêm `MOCK_PICK_SIZES`, `MOCK_PICK_DEFAULT` (8), `mockPickTopics`, `mockPartOfCard` và `mockCustomAgenda`.
  - `mockCustomAgenda` chia câu theo vòng cho các chủ đề đã chọn; chủ đề nào được lấy trước thì xoay theo ngày.
  - Trong mỗi chủ đề, câu còn yếu (lần cuối dưới 4) hỏi trước, rồi tới câu chưa hỏi, cuối cùng là câu đã ổn. Bỏ câu kết `jd-hr-questions`.
  - Buổi phỏng vấn xếp theo khối: dự án → C++ → JD → hành vi.
  - `mockStats` có thêm phần `cv`.
- **`css/app.css`:** thêm style cho `.idea-*` và `.mock-pick*`.
  - Phiên ghi bù sửa thêm: trên khung hẹp, tên nhóm ở bảng chọn chủ đề bị bóp còn 1–2 chữ mỗi dòng. Giờ `.mock-pick-group-h` được xuống dòng; ở khung ≤ 600 px, tên nhóm nằm một dòng, hai nút chung dòng dưới.

### Claude đã kiểm
- `node --check` cho `js/app.js`, `js/core.js` và `server/prompts.js`. Mọi file trong `tests/` (33 file) không có ✗. `check-content.js` đạt.
  - Có test `mockCustomAgenda`: chia đều, câu yếu trước, xếp theo khối, xoay theo ngày, chủ đề lạ ra rỗng.
  - `tests/prompts.test.js` kiểm `ideas` và `capScoreByIdeas`.
- Thử trên server cổng 8786 (dữ liệu thử, `agyPath` giả):
  - Bảng chọn có 3 nhóm (3 + 12 + 7 chủ đề). Tick một ô, "Chọn cả nhóm" và nút số câu đều ghi đúng localStorage; dòng cuối đếm "13 chủ đề (131 câu có sẵn)".
  - Bắt đầu với 13 chủ đề và 5 câu: được 5 câu C++ thuộc 5 chủ đề khác nhau, lời mở đầu "5 questions … about C++".
  - Kết thúc sớm thì hiện màn kết quả.
  - Khung 375 px không tràn ngang, khung máy tính vẫn để tên nhóm và hai nút trên một dòng. Console không lỗi.
- **Chưa kiểm ở phiên ghi bù:** khối "Chấm từng ý" với kết quả chấm thật trên giao diện, vì không gọi AI.

### Lưu ý
- Chọn số câu ít hơn số chủ đề thì mỗi ngày chỉ một số chủ đề được hỏi, xoay theo ngày. Đây là cách chia theo vòng, không phải lỗi.
- 8777 vẫn chạy `f831339`. Commit này có sửa `server/prompts.js` nên phải khởi động lại server. Hỏi người dùng trước, và kiểm không có lượt chấm nào đang chạy.
- Hai file bàn giao tạm `docs/BAN-GIAO-giong-doc.md` và `docs/ban-giao-module-cpp-endava.md` (untracked) đã cũ: việc trong đó xong ở `f9995a3` và `bd2d57c`. Không commit, chờ người dùng quyết có xóa không.

## Từ vựng phỏng vấn IT bằng tiếng Anh (2026-12-04 tối, Claude + Neon)

Người dùng cần học từ tiếng Anh chuyên ngành để phỏng vấn Endava hoàn toàn bằng tiếng Anh (tên dấu ngoặc, phép chia, C++, DSA, OOP, dự án…). Việc bắt đầu ở phiên `103f9a86` (bị ngắt khi tài khoản hết gói), phiên này làm tiếp.

### Đã làm
- **`data/wordlists/it-interview.json`:** 637 từ, 15 chủ đề: `ky-hieu` (38), `phep-toan` (47), `cpp-nen-tang` (55), `con-tro-bo-nho` (42), `oop` (45), `stl-template` (34), `da-luong-loi` (33), `dsa-cau-truc` (56), `dsa-giai-thuat` (50), `cong-cu` (50), `mang` (47), `vien-thong` (40), `du-an` (53), `ai-du-lieu` (18), `cau-hoi` (29).
  - Mỗi mục gồm `word`, `topic`, `pos`, `ipa` (rỗng nếu không chắc), `meaning_vi` (nghĩa kỹ thuật), `example_en` (câu kiểu phỏng vấn, chứa đúng từ theo luật tô sáng `splitHighlight`).
  - Nguồn soạn: 400 từ đầu (9 chủ đề) từ nháp phiên `103f9a86`, Claude sửa 12 chỗ và tự soạn 2 chủ đề DSA; 237 từ (6 chủ đề cuối) do Neon (`gemini-4-neon-xhigh`, 2 luồng chạy song song) soạn, Claude đọc từng dòng và sửa 9 chỗ (IPA `endianness` và `process ID`, nghĩa `kill` và `build system`, câu `little-endian`, câu Diameter nói rõ I-CSCF/S-CSCF hỏi HSS, "486 Busy Here", nghĩa `asynchronous`, câu `forecast` không bịa dự án).
  - Script dựng: `.claude/jobs/itvocab/build.js` (thư mục job bị gitignore, không có trong git).
- **`server/it-vocab.js` (mới, thuần):** `validateItVocab`, `buildItAlbums` (album theo chủ đề, tối đa 60 từ, `kind` `'tech'`, tên `"Phỏng vấn IT · <chủ đề>"`), `itImportItems` (mang sẵn nghĩa, IPA, từ loại, câu ví dụ, `context`), `exampleHasWord`.
- **`server/wordlists.js`:**
  - Nhóm "Phỏng vấn IT" đứng thứ hai trong Kho album; thêm `loadItAlbums`, `itGroup`, `itCount`, `itSource`.
  - Album IT không chấm mức CEFR.
  - Chống trùng tách riêng mục IT và mục thường (từ như `operator`, `stack` trong sổ đang mang nghĩa đời thường vẫn nhập được thành mục IT riêng); `summarizeCatalog` cũng đếm tách riêng.
- **`server/prompts.js`:**
  - `wordLearnPrompt` thêm khối `TECHNICAL TERMS` cho `kind` `'tech'`: giữ nghĩa kỹ thuật theo `meaning_hint`, hiện ký hiệu, câu ví dụ/câu đoán/điền từ theo ngữ cảnh phỏng vấn kỹ thuật thay vì TOEIC/IELTS, không bịa chi tiết dự án, không bịa gốc Latin.
  - Cụm nhiều chữ `kind` `'tech'` không dùng khối cụm TOEIC.
- **`js/app.js` và `css/app.css`:**
  - Album IT ghi "từ chuyên ngành"; tiêu đề mẹo nhớ là "phiên âm & công dụng"; ẩn nhãn mức CEFR cho từ IT.
  - Màn Lướt nhanh hiện câu ví dụ có tô sáng và nút nghe (`.skim-ex`).
  - Dòng nguồn "Phỏng vấn IT" ở cuối trang.
- **`scripts/check-content.js` và test:** `scripts/check-content.js` kiểm thêm `it-interview.json`; thêm `tests/it-vocab.test.js` (mới) và 1 test trong `tests/prompts.test.js`.
- **Cách học:** Từ vựng → tab Từ mới → Kho album → nhóm "Phỏng vấn IT" → Học ngay (AI soạn thẻ) hoặc Lướt nhanh (không cần AI vì nghĩa có sẵn).

### Claude đã kiểm
- `node --check` đạt cho `server/it-vocab.js`, `server/wordlists.js`, `server/prompts.js`, `js/app.js`, `scripts/check-content.js`, `tests/it-vocab.test.js`, `tests/prompts.test.js`.
- Chạy cả 34 file trong `tests/`:
  - Lần đầu `tests/wordlists.test.js` có 1 ✗ vì test cũ đòi mọi album có tỉ lệ trình độ (`mix`), còn album IT cố ý không có; Claude sửa test cho album `kind` `'tech'` phải không có `mix`.
  - Chạy lại: không file nào có ✗ (`tests/it-vocab.test.js` 9 test, `tests/prompts.test.js` 37 test, `tests/wordlists.test.js` 13 test).
- `check-content.js`: `✓ Nội dung hợp lệ: 538 thẻ, …, 149 idiom, 637 từ phỏng vấn IT.`
- Thử trên server thử cổng 8786 (dữ liệu tạm, `agy` giả, lúc đó mới có 14 album / 597 từ):
  - Thấy nhóm "Phỏng vấn IT (14)".
  - Nhập album Ký hiệu được 38 từ có nghĩa.
  - Lướt nhanh hiện nghĩa và câu ví dụ; dòng nguồn hiện đúng.
- **Chưa kiểm ở đợt này:** khung 375 px và giao diện đủ 15 album (đã kiểm ở mục sau), thẻ học do AI thật soạn (cần `agy` thật).

### Lưu ý
- Đã đưa lên 8777: worktree `E:ai-thucchien-hoc` checkout `8f78a5a` và khởi động lại (`start.bat`) lúc AI rảnh, 4/12 khuya; API trả đủ 15 album nhóm "Phỏng vấn IT".
- Hai file bàn giao tạm cũ (`docs/BAN-GIAO-giong-doc.md`, `docs/ban-giao-module-cpp-endava.md`) vẫn chờ người dùng quyết.

## Luyện riêng bộ Phỏng vấn IT trong game ôn tập (2026-12-04 khuya, Neon làm theo yêu cầu người dùng, Claude duyệt 2026-12-05)
Người dùng nhờ Neon làm tiếp phần "tích hợp vô web cho tui luyện" sau commit `8f78a5a`. Neon sửa trong thư mục chính, chưa commit; Claude đọc diff, thử và commit.

### Đã làm (Neon)
- **`js/core.js`:** `TECH_ALBUM_KEY` (`'__tech__'`, album ảo "Tất cả Phỏng vấn IT"), `wordMatchesAlbum`, phạm vi ôn `VOCAB_SCOPES`: `all` (cả sổ), `tech` (chỉ từ IT đã học), `tech_all` (cả bộ IT, gồm từ chưa qua 4 bước Học từ mới); `vocabPool`, `vocabStatsForScope`, `pickWordsForScope`, `dictationQueueForScope`, `hardWordsForScope`; `localMcq` có `opts.includeNew`; bộ lọc hộp có thêm `'new'`.
- **`server/wordlists.js`:** `importGroupIntoVocab` nhập cả nhóm album một lượt, mỗi từ giữ tên album chủ đề của nó.
- **`server/server.js`:** `POST /api/vocab/import-group`; buffer `vocab_quiz` soạn riêng theo phạm vi IT; `/api/buffer/status` nhận phạm vi.
- **`server/prompts.js`:** `word_explain`, soạn thẻ ôn hàng loạt, `vocab_quiz` (Đấu nhanh) và chấm câu tự đặt có nhánh riêng cho `kind: 'tech'`: giữ nghĩa kỹ thuật, câu theo ngữ cảnh phỏng vấn kỹ thuật thay vì TOEIC.
- **`js/app.js`, `css/app.css`:** thanh "Phạm vi ôn tập" (Tất cả sổ / Chỉ IT · đã học / Cả bộ IT) ở trang Từ vựng, lưu lựa chọn; chọn "Cả bộ IT" thì tự nhập đủ 15 chủ đề; nút "Học mới IT (full)" và "Lướt nhanh IT" (album `__tech__`); cả 6 game (Lật thẻ, Đấu nhanh, Ghép cặp, Nghe rồi gõ, Boss, Bẫy/AI chấm câu) lấy từ theo phạm vi và đổi lời mô tả cho từ IT. Từ ôn đúng/sai vẫn lưu hộp như thường; từ thường trong sổ giữ nguyên hộp.
- **Test:** `tests/core.test.js` thêm test phạm vi `all/tech/tech_all`; `tests/it-vocab.test.js` thêm test `importGroupIntoVocab`; `tests/prompts.test.js` thêm test nhánh tech.

### Claude đã kiểm và sửa
- `node --check` cho `js/` và `server/`; cả 34 file `tests/` không có ✗; `check-content.js` đạt.
- Server thử 8786 (dữ liệu tạm, `agy` giả): chọn "Cả bộ IT" tự nhập 637 từ; Lật thẻ, Ghép cặp, Đấu nhanh (câu tạo trên máy khi chưa có câu AI), Nghe rồi gõ, Boss đều chỉ ra từ IT; Lướt nhanh IT chạy từ 1/637, hiện chủ đề, nghĩa và câu ví dụ. Console không lỗi.
- Khung 375 px: nhãn tên album dài trong danh sách từ bị tràn ngang; Claude thêm `.word-row .title .badge { max-width: 100%; white-space: normal; }`, sau đó trang không còn tràn. Thanh tab trên cùng cuộn ngang được nên không tính là tràn.
- **Chưa kiểm:** thẻ và câu do AI thật soạn cho từ IT, nút "Học mới IT (full)" với AI thật.

### Lưu ý
- Đợt này sửa `server/` nên 8777 phải khởi động lại mới có phần này; hỏi người dùng trước và kiểm không có lượt AI đang chạy.
- "Cả bộ IT" cho game lấy cả từ chưa học qua 4 bước, nên từ mới IT có thể vào hộp ôn ngay từ game. Đây là ý của chế độ này (luyện nhanh trước phỏng vấn).

## Bỏ chế độ "Cả bộ IT": game ôn chỉ lấy từ đã vào hộp (2026-12-05, Claude)
Người dùng nói rõ: học từ mới là học từ chưa từng vào hộp, ôn tập là ôn từ đã vào hộp, logic hộp phải giữ. Ưu tiên từ IT (C++, Endava) chỉ là ưu tiên thứ tự học, không phải lối tắt cho từ chưa học vào game ôn.
- **Bỏ phạm vi `tech_all`:** `Core.VOCAB_SCOPES` chỉ còn `['all', 'tech']`; `normVocabScope('tech_all')` quy về `'tech'` nên state cũ đang lưu `tech_all` tự chuyển sang "Chỉ từ IT". `vocabPool`, `vocabStatsForScope`, `pickWordsForScope`, `dictationQueueForScope`, `hardWordsForScope` với phạm vi IT chỉ lọc `isTechWord` rồi đi qua hàm gốc (`learnedWords`), nên không bao giờ lấy từ `status: 'new'`.
- **Server:** buffer `vocab_quiz` và `/api/buffer/status?scope=` bỏ nhánh `tech_all`, chỉ lấy từ IT đã học.
- **Giao diện:** thanh "Phạm vi ôn tập" còn hai nút "Tất cả sổ" và "Chỉ từ IT (n)" với n là số từ IT đã vào hộp; bỏ việc tự nhập cả bộ khi bấm phạm vi; nút "Học mới IT (full)" đổi tên thành "Học từ mới IT" (vào `#/tu-vung/hoc-moi?album=__tech__`, chỉ dạy từ IT chưa học, qua đủ 4 bước rồi vào hộp 1). Khi chưa có từ IT nào trong hộp, game báo và chỉ có nút Học từ mới IT. Bỏ lựa chọn lọc "Chưa luyện" của chế độ cũ.
- **Giữ:** `POST /api/vocab/import-group` và `importItGroup` (Học từ mới IT vẫn nhập từ còn thiếu vào sổ ở trạng thái 'new'); `localMcq(..., { includeNew })` chỉ dùng từ mới làm phương án nhiễu, không đưa từ mới thành câu hỏi.
- **Dữ liệu thật:** đã kiểm `data/user/vocab.json` (chỉ đọc): từ IT đang học đều có `learnedAt`, không có từ 'new' nào đã được chấm, nên chế độ cũ chưa làm lệch hộp.
- **Kiểm:** `node --check`; 35 file `tests/` không có ✗ (test phạm vi IT viết lại: `tech_all` chạy y như `tech`, mọi game IT chỉ ra từ đã học); `check-content.js` đạt. Server thử 8786 (dữ liệu tạm, 637 từ IT mới + 6 từ IT cho vào hộp, state lưu `tech_all`): thanh phạm vi tự chọn "Chỉ từ IT (6)", Lật thẻ 1/6 chỉ ra 6 từ đó, Học từ mới IT báo 631 chờ học, khung 375 px không tràn, console sạch.
- Sửa `server/` nên 8777 phải khởi động lại; hỏi người dùng trước và kiểm không có lượt AI đang chạy.

## Nút "Không cần học" và bộ Phỏng vấn IT bám JD Endava (2026-12-05 chiều, Claude)
Người dùng thấy bộ 637 từ IT hơi lan man, và nút "Đã biết" ở Lướt nhanh bị dùng cho từ thấy không hợp (203 từ IT vào hộp 4, sẽ bị game ôn hỏi lại từ 12–13/12). Đối chiếu bộ từ với JD CSCF Software Intern, 208 thẻ CV, 119 thẻ C++ và 69 thẻ JD: 460/637 từ có xuất hiện; lan man nhất là DSA (106 từ, JD và CV không nhắc); thiếu chính từ của JD (CSCF, HSS, INVITE/BYE, SCTP, parse, session tracing, service triggering, VNF, shell script, DevOps, Agile…).
- **"Không cần học" (core):** từ giữ `status: 'new'` và gắn `notNeeded: true` (+ `notNeededAt`), nên không bao giờ vào hộp hay game ôn (mọi game dùng `learnedWords`); `isPendingNewWord` (new và không notNeeded) thay `isNewWord` ở `newWordsList`, `newVocabStats` (đếm riêng `notNeeded`, theo album), `vocabBudgetPlan`, `wordBoxFilter('new')`. Hàm mới: `isNotNeededWord`, `notNeededList`, `markWordNotNeeded`, `unmarkWordNotNeeded`; `markWordWantLearn` và `unmarkWordSkim` bỏ cờ. Chọn cờ thay vì status mới vì lỡ sót chỗ nào thì từ chỉ hiện lại ở danh sách học, không lọt vào game ôn.
- **Chuyển một lần:** `techKnownToNotNeeded` chạy lúc `boot()`: từ IT `status: 'known'` chưa ôn lần nào (`n` = 0) thành "Không cần học", có toast báo số từ. Từ thường và từ IT đã ôn giữ nguyên. Từ IT không còn nút "Đã biết" ở đâu nên việc này chỉ xảy ra một lần.
- **Giao diện:** Lướt nhanh: từ IT có "Không cần học" (phím 1) và "Học từ này" (phím 2); từ thường giữ "Đã biết" (1), "Học từ này" (2), thêm "Không cần học" (3); hoàn tác (Z) trả lại như cũ. Bước 1 Học từ mới: từ IT chỉ có "Không cần học" (phím X), từ thường có cả "Đã biết rồi" (K) và "Không cần học" (X); màn kết thúc liệt kê từ đã bỏ. Tab Từ mới: dòng từ IT chỉ có nút "Không cần học", từ thường thêm nút này cạnh "Đã biết"; bộ lọc "Không cần học (n)" liệt kê từ đã bỏ, nút "Học lại" (`unmarkWordNotNeeded`). Thẻ tóm tắt bộ IT ghi "x đang ôn · y không cần học · z chờ học · DSA để riêng n từ".
- **Bộ từ (data/wordlists/it-interview.json, 661 từ, 16 chủ đề):** thêm chủ đề `jd-endava` 24 từ lấy đúng trong JD (CSCF, P-/I-/S-CSCF, HSS, initial filter criteria, service triggering, INVITE, BYE, SCTP, protocol stack, virtualized network function, network virtualization, parse, message parsing, session tracing, simulator, emulate, diagnostic tool, shell script, DevOps, Agile, component-based architecture, AI coding assistant). Nghĩa viễn thông kiểm theo RFC 3261 (§13.1 INVITE, §15 BYE), RFC 6733 §2.1, RFC 9260, 3GPP TS 23.228 bản ETSI TS 123 228 V18.10.0 §4.6 (P-CSCF là điểm liên lạc đầu tiên, I-CSCF hỏi HSS rồi chuyển tới S-CSCF, S-CSCF gọi AS theo filter criteria lưu ở HSS) và ETSI GS NFV 003 (VNF). Câu "S-CSCF là registrar" không trích được từ bản gốc nên không ghi. REGISTER đã có ở chủ đề viễn thông nên không thêm.
- **Thứ tự học:** `build.js` (thư mục `.claude/jobs/itvocab/`, gitignore; file nguồn chủ đề mới là `nhap/t00-jd-endava.js`) xếp chủ đề: JD → viễn thông → Linux/Git → mạng → C++ (nền tảng, con trỏ, OOP, STL, đa luồng) → ký hiệu → phép toán → dự án → AI → cách hỏi → DSA. Hai chủ đề DSA có `optional: true`; `buildItAlbums` → `normalizeAlbums` → `summarizeCatalog` mang cờ `optional` ra giao diện. `Core.techOrderFromAlbums` + tham số `techOrder` của `newWordsList`/`pickNewWordsForSession`: với cả bộ IT thì xếp theo thứ tự chủ đề và bỏ album optional, trừ từ đã bấm "Học từ này"; chọn riêng album DSA vẫn học được. Server (`techOrder()` trong server.js) soạn sẵn thẻ học theo cùng thứ tự; giao diện dùng `techOrderNow()` (đợi tải kho album trước khi lấy lượt học IT).
- **Server:** buffer `new_word_cards` dùng `isPendingNewWord` nên bỏ thẻ soạn sẵn của từ đã bấm "Không cần học"; `summarizeCatalog` thêm `notNeededCount`.
- **Kiểm:** `node --check`; 34 file `tests/` không có ✗ (core.test.js thêm test "Không cần học" + chuyển một lần + thứ tự bộ IT; it-vocab.test.js thêm test optional/notNeededCount và kiểm dữ liệu thật: JD đứng đầu, DSA optional ở cuối, đủ từ JD); `check-content.js` đạt (661 từ IT). Server thử 8786 (dữ liệu tạm; 10 từ IT "Đã biết" n = 0 và 1 từ "Đã biết" đã ôn 3 lần): mở trang thì 10 từ thành "Không cần học", từ đã ôn giữ nguyên; tab Từ mới có bộ lọc "Không cần học (10)", "Học lại" và nút "Không cần học" chạy đúng; Lướt nhanh IT tự nhập 24 từ JD, bắt đầu từ CSCF, không có DSA, phím 1 bỏ từ, Z hoàn tác; lượt Học từ mới IT lấy CSCF, P-CSCF, I-CSCF… trước; khung 375 px không tràn, console sạch.
- **Chưa kiểm trên giao diện:** bước 1 Học từ mới với nút "Không cần học" (server thử không có AI soạn thẻ); đã kiểm bằng đọc code và `node --check`.
- Sửa `server/` nên 8777 phải khởi động lại; mở trang lần đầu sau đó sẽ chuyển các từ IT "Đã biết" chưa ôn (203 từ lúc 5/12) sang "Không cần học".

## Viết lại câu hỏi Endava: Linux/Git/GDB hỏi lệnh, DSA hỏi thuật toán, mạng và viễn thông chỉ sơ sơ (2026-12-05 tối, Claude)
Người dùng chê bộ "C++ & JD Endava" chán:
- Câu Git, Linux và debug không hỏi lệnh.
- Không có câu nào bắt giải thích thuật toán.
- Nhiều câu vượt mức intern.
- Họ nói thêm: JD ghi IMS/SIP/Diameter/mạng là "a plus", nên chỉ cần lý thuyết sơ sơ.

Lúc đánh giá: 114/188 câu hỏi dồn 2–3 ý. Người dùng chưa luyện thẻ nào trong các nhóm sửa (đã kiểm `data/user/state.json`, `buffer.json`, `reports.json`, `revs.json`, chỉ đọc), nên xóa thẻ không mất hộp.

### Thay đổi bộ thẻ (`data/cards/cards.json`)
Track cpp từ 188 còn 168 thẻ; 44 thẻ viết lại hoặc thêm mới, 39 thẻ bỏ. Mỗi câu chỉ hỏi một việc. Script soạn nằm ở scratchpad phiên này (`the-endava.js`), không lưu trong repo.
- **`jd-linux-` (16 thẻ, "Lệnh Linux & Git"):**
  - Linux: `tail -n/-f` và `less`; `grep -rn/-i/-w/-A/-B/-c/-v`; `find -name/-type/-mtime/-size`; `ps aux`/`pgrep -a`/`kill`/`kill -9`/`top`; `ss -tulpn`; `df -h`/`du -sh`/`free -h`; `chmod +x`/755; `>`, `>>`, `2>&1`, `|`, `wc -l`; `$1 $# $? && || set -e`; `ssh`/`scp` (cổng của scp là `-P`).
  - Git: `switch -c`/`add`/`commit`/`push -u`; `status`/`diff`/`diff --staged`/`log --oneline`; `reset --soft HEAD~1`/`reset --hard`/`revert`/`commit --amend`; `fetch` + `merge`/`rebase`, dấu xung đột, `merge --abort`, `rebase --continue`; `stash`/`stash pop`/`stash list`; `blame`/`log -p --`/`show`.
  - Giữ id: grep-logs, process, permissions, pipes, script, git-flow.
  - Bỏ: basic-cmds, net-cmds, core-dump, gdb-threads, git-debug (bisect).
- **`cpp-tools-` (4 thẻ, "Lệnh build & debug (g++, GDB)"):**
  - Nội dung: `g++ -std=c++17 -Wall -Wextra -g -o`, `-O2`, `-O0` mặc định; biên dịch nhiều file, `-c`, lỗi "undefined reference", `-l` đặt sau file .o; GDB `break file:line`/`run`/`next`/`step`/`continue`/`print`/`info locals`/`bt`; segfault → `run`, `bt`, `frame N`, `print`.
  - Bỏ: libraries, cmake, sanitizers (Valgrind/ASan), gtest.
- **`cpp-algo-` (10 thẻ, "Thuật toán (DSA): giải thích cách làm"):**
  - Nội dung: Big-O, tìm kiếm nhị phân, merge sort và quicksort (std::sort không ổn định), Two Sum bằng unordered_map, tìm và xóa phần tử trùng (hash set; sort + unique + erase), đảo danh sách liên kết, phát hiện vòng (con trỏ nhanh/chậm), kiểm tra ngoặc bằng stack, BFS/DFS, palindrome bằng hai con trỏ.
  - Mỗi thẻ có độ phức tạp và code C++ mẫu.
  - Bỏ 4 thẻ STL vặt: erase-remove, numeric, comparators, why-stl.
- **Mạng và viễn thông (14 thẻ, đều "… cơ bản"):**
  - `jd-sip-` 4 thẻ: what, methods, responses, call-flow.
  - `jd-ims-` 3 thẻ: what, cscf-roles, và `jd-ims-hss` (thay hss-identities, bỏ IMPI/IMPU).
  - `jd-dia-` 3 thẻ: what, avp (bỏ cờ M, Grouped, Vendor-ID), result-codes (bỏ Experimental-Result).
  - `jd-net-` 4 thẻ: tcp-udp, tcp-handshake, sctp, dns.
  - Bỏ 26 thẻ sâu: header/dialog/register/sdp/transport/parsing/cancel-ack/proxy của SIP; registration/call-routing/ifc-as/interfaces/failover/tracing của IMS; header/base-cmds/cx/routing/failover của Diameter; sip-dns/socket-api/framing/epoll/layers/capture của mạng.
  - Thẻ jd-* vẫn đúng 4 ý chấm, theo quy tắc ngày 4/12.

### Nguồn đã kiểm
- man7.org: tail, head, less, grep, find, pgrep, ps, kill, signal(7), ss, ping, df, du, free, top, chmod, ls, wc, ssh, scp.
- GNU Bash manual.
- git-scm.com/docs: switch, add, commit, push, status, diff, log, reset, revert, fetch, merge, rebase, stash, blame, show.
- Manual GDB: Starting, Linespec-Locations, Continuing-and-Stepping, Signals, Backtrace, Selection, Frame-Info.
- Manual GCC: Warning, Debugging, Overall, C-Dialect, Optimize, Link options.
- cppreference: sort, stable_sort, binary_search, lower_bound, unique, unordered_map::find, unordered_set::insert, stack, queue.
- Thẻ mạng và viễn thông: lấy lại ý từ thẻ cũ đã kiểm theo RFC 3261/6733/9260/9293/1035/2782 và 3GPP TS 23.228/29.228.
- Hai chỗ sửa theo nguồn:
  - `git pull` không mặc định là merge (bản tài liệu hiện tại mặc định chỉ fast-forward), nên thẻ dạy `git fetch` rồi `git merge`/`git rebase`.
  - Cổng của scp là `-P` viết hoa.

### Code
- **`js/core.js`:**
  - Đổi tên 7 nhóm trong `CV_TOPICS`.
  - Phỏng vấn thử `MOCK_PARTS` gồm: mở đầu, 3 câu C++ lý thuyết (`exclude` cpp-tools-/cpp-algo-), 1 câu `dsa` (cpp-algo-), 1 câu `cmd` (jd-linux-, cpp-tools-), 1 câu `jd` (C, mạng, viễn thông), hành vi, câu kết.
  - `mockPartOfCard` trả thêm `'dsa'` và `'cmd'`; `MOCK_PART_ORDER` là cv, cpp, dsa, cmd, jd, hr; `mockStats.byPart` thêm dsa và cmd.
- **`js/app.js`:**
  - Nhãn phần mới "Thuật toán", "Lệnh Linux, Git & GDB", "C, mạng & viễn thông".
  - Số lần hỏi vặn: dsa 2, cmd 1, jd 1.
  - Cập nhật lời mở đầu tiếng Anh, mô tả buổi phỏng vấn thử và mô tả tab.
- **`server/prompts.js`:**
  - `codeLangFor` cho cpp-tools- là bash.
  - `JD_AREAS` cho jd-linux là "COMMAND question"; jd-net/sip/ims/dia là "basic theory only… the JD lists it as a plus".
  - Hàm mới `cppFocusRule`: cpp-tools là "COMMAND question", cpp-algo là "ALGORITHM question… time and space complexity". Hàm này đi vào `oopCppRule` và phần mở đầu của `grade_cv_answer`.
  - `mock_reply`: câu lệnh hỏi vặn về lệnh hay tùy chọn cụ thể, câu thuật toán hỏi vặn về độ phức tạp, câu mạng/viễn thông chỉ hỏi vặn ở mức cơ bản.
- **`data/motorola-plan.json`:** 22 nhãn link "Đọc/Luyện: …" đổi theo tên nhóm mới.
- **Bộ từ IT:** `build.js` xếp mạng và viễn thông ra sau các chủ đề C++. Thứ tự mới: JD → Linux/Git → C++ → mạng → viễn thông → ký hiệu → … → DSA. `it-interview.json` đã dựng lại, vẫn 661 từ.

### Kiểm tra
- `node --check` các file js đã sửa; 34 file `tests/` không có dòng ✗; `check-content.js` đạt (518 thẻ).
- Test mới hoặc đã sửa:
  - Nội dung thẻ Endava: mỗi câu tối đa một dấu "?"; thẻ lệnh có ví dụ và không còn CMake/GoogleTest/Valgrind/tcpdump/ulimit; thẻ thuật toán có O(…) và code; mỗi nhóm mạng/viễn thông tối đa 4 thẻ.
  - `mockAgenda` theo phần mới; `mockPartOfCard` và `mockCustomAgenda` xếp cpp → dsa → cmd → jd; `mockStats.byPart`.
  - Prompt: thẻ lệnh và thẻ thuật toán; `mock_reply`.
  - Thứ tự chủ đề từ IT; số thẻ (168 track cpp, 49 thẻ jd).
- Server thử 8786 (dữ liệu tạm):
  - Bảng chủ đề hiện đúng tên và số thẻ (Lệnh Linux & Git 16, Thuật toán 10, Lệnh build & debug 4, SIP 4, IMS 3, Diameter 3, Mạng 4).
  - Trang Đọc của Linux và DSA hiện đủ câu hỏi, ý chính, trả lời mẫu và ví dụ.
  - Phỏng vấn thử "Chương trình Endava" có 10 câu, đúng thứ tự Mở đầu ×2, C++ ×3, Thuật toán, Lệnh Linux/Git/GDB, C/mạng/viễn thông, hành vi, kết thúc.
  - Console không có lỗi mới.
- **Chưa kiểm với AI thật:** chấm điểm và hỏi vặn cho thẻ lệnh/thuật toán; chỉ mới kiểm nội dung prompt bằng test.
- Sửa `server/prompts.js` nên 8777 phải khởi động lại mới có prompt mới. Các phần `js/` và `data/` có ngay khi F5. Hỏi người dùng trước khi khởi động lại, và kiểm không có lượt AI đang chạy.

## Xưởng Thuật toán C++ (#/thuat-toan): 10 chương học & ôn C++17 từ Easy tới Medium (2026-12-05)
Bổ sung chuyên mục học và ôn lại thuật toán bằng C++17 theo lộ trình tương tự Xưởng Kotlin, chấm thật trên máy bằng `g++ -std=c++17 -O2`:

### Nội dung (`data/cpp-algo/`)
- **`src/outline.js` + `src/c01.js..c10.js` → `curriculum.json` + `lessons/c01..c10.json`:** 3 phần, 10 chương (`c01..c10`), 33 bài học, 130 bài tập/thử thách (38 Easy, 92 Medium — gồm 10 thử thách Medium cuối chương `c01-project..c10-project`), 99 câu hỏi nhanh.
- Bao phủ: C++17 & Big-O, STL, Hash Map/Set & Prefix Sum, Two Pointers & Sliding Window, Binary Search & Sorting, Stack/Queue & Monotonic Stack, Linked List, Binary Tree/BST/Heap, Graph (BFS/DFS/Topo/DSU/Dijkstra), Backtracking & Greedy, Quy hoạch động (1D, Knapsack, 2D, LCS, LIS).
- Mọi bài học đều có giải thích tiếng Việt (Unicode thuần, không dùng cú pháp LaTeX thô), thẻ so sánh Brute-force vs Tối ưu (`compare`), ví dụ `example` bấm **Chạy** thử trực tiếp, 3–4 bài code (kèm bài Luyện thêm) có 3 gợi ý và lời giải mẫu, cùng 3 câu hỏi nhanh.
- **`scripts/build-cpp-algo.js` & `scripts/check-content.js`:** kiểm tra schema và biên dịch/chạy thật mọi ví dụ, lời giải mẫu (Accepted) và starter (không Accepted) bằng `g++` trước khi xuất JSON; `check-content.js` kiểm tra thêm dữ liệu `data/cpp-algo/`.

### Backend & Logic
- **`server/cpp-algo-runner.js`:** biên dịch và chấm C++17 dùng PCH (`cpp_algo_pch.h.gch`) tự làm ấm, sẵn `ListNode`/`TreeNode`/`makeList`/`makeTree`, hỗ trợ so sánh `exact`, `unordered`, `unordered-2d`, kiểm `No Main`, tách lỗi biên dịch `Solution.cpp`/`Harness.cpp` kèm gợi ý tiếng Việt từ `server/lint.js` (đã thêm `'optional'` vào `CPP_INCLUDES`).
- **`server/cpp-algo-variants.js`:** `CppAlgoVariants` sinh bài ôn mới (`<gốc>-btN`, tối đa 10/bài) qua `cpp_algo_variant` và tự kiểm bằng `g++` (solution Accepted, starter không Accepted), lưu ở `<userDir>/cpp-algo-variants.json`.
- **`server/prompts.js`:** thêm `CPP_ALGO_UNSAFE` / `cppAlgoUnsafe`, `cpp_algo_variant` (`tier: 'strong'`), `cpp_algo_lab_review` (`tier: 'strong'`, chấm Big-O Time/Space và gợi ý tối ưu trong phạm vi đã học).
- **`server/server.js`:** thêm `GET /api/cpp-algo/status`, `POST /api/cpp-algo/run`, `GET /api/cpp-algo/variant`, `POST /api/cpp-algo/check`.
- **`js/core.js`:** thêm `XP` (`cpp_algo_exercise`, `cpp_algo_project`, `cpp_algo_lesson_done`), `resolveNextRoute('thuat-toan')`, đếm ôn tập `cppAlgo` trong `planReviewCounts` / `planReviewParts` (theo cờ `enabledTracks.dsa`), `rerollQuest`, và bộ hàm thuần `cppAlgo*` + SRS 5 hộp (`blankCppAlgoLab`, `cppAlgoLabStats`, `cppAlgoReviewList`, `cppAlgoRecordReview`, ...).

### Giao diện (`js/app.js`, `css/app.css`)
- Sidebar thêm **Thuật toán C++** (`#/thuat-toan`, icon `sigma`) ngay dưới **DSA**, kèm badge `đã xong/33` và banner liên kết chéo trong `#/dsa`.
- Các màn `#/thuat-toan`, `#/thuat-toan/bai/<id>`, `#/thuat-toan/on/<id>`, `#/thuat-toan/project/<ch>`: trạng thái `g++`/PCH, ôn tập SRS + biến thể, `CodeEditor` C++ có sửa thử ví dụ, chấm `Ctrl+Enter`, chạy thử `int main()` có `stdin`, nhãn Easy/Medium, nút nhận xét Big-O & cách viết bằng AI.

### Kiểm tra
- `node --check` toàn bộ 57 file JS; `node scripts/build-cpp-algo.js` 10/10 chương đạt với `g++`; `node scripts/check-content.js` đạt.
- Toàn bộ `tests/*.js` chạy đạt (0 `✗`): `tests/core.test.js` (78 test), `tests/prompts.test.js` (41 test), `tests/cpp-algo-runner.test.js` (7 test, chạy `g++` thật), `tests/cpp-algo-variants.test.js` (4 test), `tests/cpp-algo-lab.test.js` (5 test) và các test hiện có.
- Kiểm thử trình duyệt thật (Edge headless CDP) trên server tạm cổng 8785 (`TRAM_USER_DIR` tạm): sidebar `0/33`, 10 chương / 33 bài / 10 thử thách, chạy ví dụ ra stdout, lỗi biên dịch báo dòng + gợi ý, nộp mẫu đạt `4/4` test + `Đã đạt`, trả lời quiz, `#/dsa` có banner sang `#/thuat-toan`, màn hẹp `375px` không tràn ngang, 0 console error / HTTP error.
- **Chưa kiểm trực tiếp với AI thật (`agy`):** sinh biến thể `cpp_algo_variant` và nhận xét `cpp_algo_lab_review` (đã kiểm bằng unit test mock + validate prompt).

## Mở rộng đồng loạt 10 chương Xưởng Thuật toán C++ (34 bài / 250 bài tập, 2026-12-05)
- **Tách & thêm bài chuyên sâu `std::set` / `std::multiset` / `std::map` (`c01-l04`):** tách `c01-l03` về bảng băm `unordered_map` / `unordered_set` (`O(1)`), bổ sung bài `c01-l04` gồm 9 bài tập (`c01-l04-e1..e9`): khử trùng & sắp tăng dần (`std::set`), top 3 phân biệt bằng `*begin()`/`*rbegin()`, Ceiling động (`set::lower_bound`), Floor động (`set::upper_bound` + `prev`), `multiset::erase(ms.find(x))` & `Max - Min`, phần tử nhỏ nhất đứng trước nhưng `> nums[i]`, đặt lịch không chồng lấn bằng `std::set` (`My Calendar I`), cửa sổ `multiset` (`Contains Duplicate III`), và Sweep Line bằng `std::map`.
- **Mở rộng đồng loạt `c01..c10` (`data/cpp-algo/src/outline.js`, `c01.js..c10.js`):** nâng tổng quy mô từ 33 bài / 130 bài tập / 99 quiz lên **34 bài học / 250 bài tập-thử thách** (gồm **99 Easy bắt buộc**, **72 Medium bắt buộc** sẵn có/chốt chương và **79 Medium luyện thêm**) + **102 câu hỏi nhanh**.
- **Quy tắc bắt buộc vs luyện thêm:** bỏ `extra: true` ở mọi bài `easy` (`c04-l01-e4`, `c05-l01-e4`, `c06-l01-e4`, `c08-l01-e4` và toàn bộ bài Easy mới) để mọi bài `easy` đều bắt buộc cho tiến độ hoàn thành bài; toàn bộ bài `medium` mới bổ sung gắn `extra: true` (Luyện thêm).
- **Kiểm tra (`tests/cpp-algo-lab.test.js` & hệ thống):**
  - `node --check` các file `data/cpp-algo/src/*.js` và `tests/cpp-algo-lab.test.js` đạt; `node scripts/build-cpp-algo.js` 10/10 chương (34 bài / 250 bài / 102 quiz) chạy `g++` thật đạt 0 lỗi.
  - Toàn bộ `tests/*.js` chạy đạt (0 dòng `✗`), `tests/cpp-algo-lab.test.js` đạt `6 pass, 0 fail` (đã thêm khẳng định `34` bài, `250` bài tập, `102` quiz, không bài Easy nào `extra`, và `c01-l04` có 5 Easy bắt buộc + 4 Medium luyện thêm); `node scripts/check-content.js` đạt.
  - Kiểm thử trình duyệt thật (Edge headless CDP) trên server tạm cổng `8785` (`TRAM_USER_DIR` tạm): sidebar hiện `0/34`, 34 dòng bài + 10 thử thách, `c01-l04` đủ 9 tab đúng nhãn bắt buộc/`Thêm`, chạy ví dụ `set`/`multiset` ra stdout đúng, nộp lời giải `c01-l04-e3` (`dynamicCeiling`) qua `g++` đạt `3/3` test + hiện `Test case mẫu (2)` + `+1 test ẩn`, màn hẹp 375px `scrollWidth === innerWidth`, 0 console/HTTP error.

## Lý thuyết phỏng vấn C++ (#/ly-thuyet) & nâng cấp chấm phỏng vấn theo ý hiểu (2026-12-05)
Hoàn thiện chuyên mục học lý thuyết gắn trực tiếp với toàn bộ 199 thẻ phỏng vấn C++/Endava, nâng cấp cách AI chấm câu trả lời theo ý hiểu và làm gọn màn kết quả:

### Dữ liệu thẻ & kiến thức (`data/cards/cards.json`, `data/ly-thuyet/`, `js/core.js`, `server/ly-thuyet.js`, `scripts/`)
- **Thẻ kiến thức (`data/cards/cards.json`):** chèn 31 thẻ mới vào đúng từng nhóm tiền tố (xóa `data/ly-thuyet/the-moi-chua-chen.js`), nâng tổng số lên **549 thẻ** (trong đó **199 thẻ** track `cpp`: `135` thẻ `cpp-*` và `64` thẻ `jd-*`, gồm `5` thẻ tình huống `jd-ps-*` mới).
- **`js/core.js`:** thêm chủ đề `jd-ps` (*Giải quyết vấn đề & tình huống debug*) ngay sau `jd-hr` trong `CV_TOPICS_ALL`, cập nhật tên `cpp-tools` và `jd-net`, đưa các thẻ `jd-ps-*` vào khối `hr` của `MOCK_PARTS` và `mockPartOfCard`; bổ sung bộ hàm `lt*` (`normalizeLyThuyet`, SRS 5 hộp, theo dõi tiến độ, chip `bai:<id>` / `on-bai:<id>` trong `cvDrillTrack`).
- **Nội dung `#/ly-thuyet` (`data/ly-thuyet/`):** biên soạn đủ 5 phần (`p1-core.js`..`p5-ps.js` → `index.json` + `bai/*.json`), gồm **33 bài học**, **168 câu kiểm tra nhanh**, **40 ví dụ C++17 chạy được** qua `g++ -std=c++17`, phủ **199/199** thẻ track `cpp` (100%).
- **Script & Kiểm tra:** `scripts/build-ly-thuyet.js` dùng `server/ly-thuyet.js` và `g++` kiểm tra toàn bộ ví dụ/độ phủ khi dựng; `scripts/check-content.js` tích hợp `validateAll` của `server/ly-thuyet.js`.

### Prompt AI & Giao diện (`server/prompts.js`, `js/app.js`, `css/app.css`)
- **`server/prompts.js`:** cập nhật `JD_AREAS` (`jd-ps-`, mở rộng `jd-net-`) và `cppFocusRule` (`cpp-tools-`); nâng cấp `grade_cv_answer` chấm theo ý hiểu thay vì bắt bẻ từng chữ và trả thêm `fixed_answer` (chính câu của người học sửa lại nhẹ cùng ngôn ngữ); thêm `theory_ask` (`tier: 'fast'`) cho khung Hỏi AI ngay trong bài.
- **Giao diện (`js/app.js`, `css/app.css`):**
  - Sidebar thêm **Lý thuyết phỏng vấn** (`#/ly-thuyet`, kèm tiến độ `x/33`) ngay trên **Phỏng vấn theo CV**; cập nhật `KIND_VI` với `theory_ask`.
  - Trang `viewLyThuyetHome` (tiến độ, bài tiếp theo, mục ôn tập SRS, 5 phần / 33 bài) và `viewLyThuyetLesson` (mục lục chip, đủ 10 loại phần, chạy/sửa ví dụ C++ qua `/api/cpp-algo/run`, nút Hỏi AI theo từng đoạn có lưu lịch sử, quiz xáo đáp án + SRS 5 hộp, danh sách câu phỏng vấn kèm nút Luyện `bai:<id>` / Ôn `on-bai:<id>`, bài trước/sau).
  - Giao diện kết quả chấm gọn dùng chung cho Drill và Mock (`cvGradeBodyHtml`): chip xanh "Ý bạn đã đúng", danh sách thống nhất "Cần sửa / bổ sung", khung câu của bạn sửa lại cho đúng (`fixed_answer`), thẻ thu gọn cho câu mẫu & `english_fixes`, nút "Học lại lý thuyết". Thêm liên kết chéo từ `#/phong-van-cv` và `#/phong-van-cv/doc`.

### Kiểm tra
- `node --check` 15 file JS liên quan; toàn bộ **38 file `tests/*.js`** chạy đạt (`failed=0`, 0 dòng `✗`), gồm `tests/ly-thuyet.test.js` (`6 pass, 0 fail`), `tests/cv-interview.test.js` (`24 test`), `tests/prompts.test.js` (`42 test`), `tests/core.test.js` (`78 test`).
- `node scripts/build-ly-thuyet.js` và `node scripts/check-content.js` đạt (549 thẻ, Lý thuyết C++ 33 bài / 199 câu).
- Kiểm thử trình duyệt thật (Edge headless CDP) trên server tạm cổng `8786` (`TRAM_USER_DIR` tạm): sidebar `0/33`, 5 phần / 33 bài, bài `bo-nho` (Hỏi AI theo đoạn, chạy ví dụ `g++`, chế độ sửa code, hoàn thành 5 câu quiz cập nhật `1/33` + `Đã xong` + `Hộp`), chuyển sang Drill `bai:bo-nho` (4 thẻ + nút về bài lý thuyết), bài `giai-quyet` (`steps`, `cmd`, chạy ví dụ), liên kết chéo `#/phong-van-cv` & `#/phong-van-cv/doc`, màn hẹp `375px` (`sw === iw === 375`) không tràn ngang ở mọi trang kiểm tra, 0 console/HTTP error.
- **Chưa kiểm trực tiếp với AI thật (`agy`):** gọi `theory_ask` và `grade_cv_answer` mới (đã kiểm cấu trúc prompt & hàm `validate` qua `tests/prompts.test.js`).
- **Lưu ý vận hành:** vì có sửa `server/prompts.js` và thêm `server/ly-thuyet.js`, server học ở cổng `8777` (worktree `E:\ai-thucchien-hoc`) cần được cập nhật checkout và khởi động lại sau khi hỏi người dùng.

## Gộp Lý thuyết C++ vào Phỏng vấn theo CV (Kiểu A) & sửa hàng loạt lỗi hiển thị/logic (2026-12-05)
- **Tích hợp vào `#/phong-van-cv` (`js/app.js`, `css/app.css`):**
  - Bỏ mục riêng `Lý thuyết phỏng vấn` trên sidebar; `activeNavKey()` gộp cả `#/ly-thuyet` về mục **Phỏng vấn theo CV**.
  - Thêm thanh tab con dùng chung (`cvSubTabsHtml`) gồm **Luyện & Ôn tập** (`#/phong-van-cv`), **Lý thuyết C++ (`x/33`)** (`#/phong-van-cv/ly-thuyet`) và **Phỏng vấn thử** (`#/phong-van-cv/thu`); giữ tương thích ngược link cũ `#/ly-thuyet` và `#/ly-thuyet/bai/<id>`.
  - Trang Đọc (`viewCvRead`) của các chủ đề C++/JD hiển thị thêm dải chip **Bài lý thuyết đầy đủ liên quan** ngay dưới mục lục; mọi nút quay lại và liên kết chéo dẫn nhất quán về `#/phong-van-cv/ly-thuyet/<id>`.
- **Sửa lỗi đã phát hiện (`js/app.js`, `js/code-editor.js`, `css/app.css`):**
  - Bảng `.lt-table`: ghi đè `table { display: block }` từ `css/style.css` sang `display: table; width: 100%` và `th { white-space: normal }` để bảng không còn co cột/viền đôi trên 24+ bài.
  - Backtick thô trên 18/33 bài: đổi `esc(...)` sang `mdInline(...)` cho `hook` (ở cả tab Lý thuyết và đầu bài) và khối `say` (giữ `boMd` trong `data-say`).
  - Ô nhập chat `#ltChatIn` và `#cvdDiscIn`: gắn class `input` và căn chiều cao khớp nút `btn sm`.
  - Hỏi AI trên khối sơ đồ (`diagram`): sửa `secPlainText` kiểm `sec.art` trước `sec.md` để không rơi mất sơ đồ ASCII.
  - Quiz ôn câu sai (`quizReviewWrong`): chỉ gọi `C.ltRecordQuiz` đúng 1 lần khi làm xong lượt ôn thay vì cộng dồn hộp SRS trên từng câu bấm lẻ.
  - Tô màu khối `compare`: thêm alias `'c': 'cpp'` trong `js/code-editor.js`, với `bash`/`sh` hiển thị thuần `esc(...)` thay vì tô sai theo JS.
  - Giao diện chấm `cvGradeBodyHtml`: tách các ý `extra` ra khối `<details>` riêng ("Gợi ý mở rộng thêm · không trừ điểm") để câu 5/5 không bị hiện mục đỏ `Cần sửa / bổ sung`; dùng `mdInline` cho chip ý đúng, tiêu đề lỗi và câu `Nói tiếng Anh`.
- **Kiểm tra:** `node --check` cho `js/app.js` và `js/code-editor.js`; toàn bộ **38/38 file `tests/*.js`** đạt (`failed=0`, 0 dòng `✗`); `node scripts/check-content.js` đạt; quét trình duyệt Edge headless CDP toàn bộ 33 bài lý thuyết + các màn `#/phong-van-cv*` trên cả desktop `1280px` và mobile `375px` đạt `Total crawl findings: 0` (0 bảng `display: block`, 0 input mất style, 0 backtick thô, 0 tràn ngang, 0 lỗi console/HTTP).

## Xưởng Thuật toán C++: 8 bài Khởi động đầu chương Linked List (2026-12-06)
- **Lý do:** người dùng quên cú pháp con trỏ, kẹt ở bài 1 của bài 6.1 (`c06-l01-e1` Gộp hai danh sách) nên cần bậc thang bài dễ trước đó.
- **`data/cpp-algo/src/c06.js` (bài `c06-l01`):**
  - Thêm 2 phần đầu bài: ví dụ chạy được "Ôn nhanh cú pháp" (`new ListNode`, `->`, vòng duyệt tới `nullptr`, Dummy + tail) và mẹo dấu chấm hay mũi tên.
  - Thêm 8 bài **Khởi động** `c06-l01-e9`…`e16` (easy, M1, bắt buộc), đặt ĐẦU mảng `exercises` nên hiện thành bài 1–8, bài Gộp hai danh sách thành bài 9. Id cũ giữ nguyên (tiến độ cũ không mất). Thứ tự: đọc nút đầu (`->` + kiểm `nullptr`) → đếm nút → có chứa x → nút thứ k → thêm đầu (`new ListNode(x, head)`) → thêm cuối → dựng danh sách bằng Dummy + tail → xen kẽ hai danh sách (cầu nối sang bài Gộp).
- **`tests/cpp-algo-lab.test.js`:** tổng bài 250 → **258**; thêm khẳng định 8 bài Khởi động đứng đầu `c06-l01` và `c06-l01-e1` đứng ngay sau.
- **Kiểm tra:** `node scripts/build-cpp-algo.js --only=c06` chạy g++ thật đạt (mọi lời giải Accepted, code khởi đầu không đạt, ví dụ in đúng); 38/38 file `tests/*.js` 0 dòng `✗`; `node scripts/check-content.js` đạt (258 bài tập). Thử trên server tạm cổng 8790 (`TRAM_USER_DIR` tạm): tab hiện đúng thứ tự, nộp lời giải Khởi động 1 đạt 4/4.
- **Vận hành:** chỉ đổi dữ liệu tĩnh `data/cpp-algo/lessons/c06.json`, server 8777 đọc lại mỗi lần nên chỉ cần F5, không phải restart.

## Câu trả lời mẫu phỏng vấn tiếng Anh viết lại theo mức B1–B2 (2026-12-06)
- **Lý do:** người dùng muốn câu trả lời mẫu đúng ý, đủ ý nhưng dùng từ vựng B1–B2, câu ngắn, dễ nói.
- **Quy tắc chung:** giữ nguyên `id` và **số ý** của mọi thẻ (vì `key_points` cũng là thang chấm của `grade_cv_answer`), mỗi ý một câu ngắn, từ thông dụng, giữ thuật ngữ kỹ thuật chuẩn; không thêm hay bớt sự thật.
- **`data/cards/cards.json`:**
  - `cpp-*` 135 thẻ + `jd-*` 53 thẻ (trừ 11 thẻ `jd-hr-*` đang chờ người dùng quyết): viết lại `key_points`, đồng bộ `answer_vi` (187 thẻ). Trung bình 76–77 → 69–70 từ (lệnh và code cũng tính là từ).
  - `cvt-*` 172 thẻ công nghệ CV: viết lại `key_points`, trung bình 60 → 58 từ (chủ yếu đổi sang từ dễ, câu ngắn).
  - 36 thẻ dự án (`cv-aipower-*` 6, `cv-p1-*` 18, `cv-cp-*` 12): bỏ đường dẫn file và tên hàm khi nói, giữ quyết định thiết kế và số liệu; trung bình 151 → 102 từ. Giữ chỗ `[your detail: …]` của thẻ AIPOWER để người dùng điền chuyện thật.
- **`data/ly-thuyet/src/p1–p5*.js`:** viết lại 33 đoạn `say` ("Nói khi phỏng vấn"), `en` trung bình 81 → 71 từ, `vi` dịch lại theo bản mới; dựng lại `bai/*.json` + `index.json` bằng `node scripts/build-ly-thuyet.js`.
- **`server/prompts.js`:** thêm hằng `EASY_EN` (B1–B2, câu ≤ ~15 từ, thể chủ động, không thành ngữ, giữ thuật ngữ). Áp vào `better_answer_en` (cpp/cv 50–90 từ thay 80–140; hr 60–100), `say_en`, `fix_en`, `english_fixes.better`, `model_answer`/`model_answer_alt` của Phòng phỏng vấn, `model_answer` khi chấm cả loạt, và luật viết `key_points` khi AI cập nhật thẻ. `tests/prompts.test.js` thêm khẳng định cho các luật này.
- **Kiểm tra:** `node --check` các file js đã sửa; toàn bộ `tests/*.js` 0 dòng `✗`; `node scripts/check-content.js` đạt (549 thẻ, Lý thuyết C++ 33 bài / 199 câu).
- **Vận hành:** đổi dữ liệu thẻ và Lý thuyết chỉ cần F5. Prompt mới chỉ có hiệu lực sau khi **restart server 8777** (hỏi người dùng trước, kiểm không có lượt chấm đang chạy).
- **Chưa làm:** `model_en` của luồng kể dự án (`server/prompts.js`, 60–110 từ) và 11 thẻ `jd-hr-*` giữ nguyên.

## Xưởng Thuật toán C++: 18 bài Khởi động cho duyệt cây NLR/LNR/LRN, BFS và DFS (2026-12-06)
- **Lý do:** người dùng muốn bậc thang bài dễ giống Linked List (`80d736d`) cho DFS/BFS và duyệt cây. Tiến độ thật cho thấy họ kẹt ở `c08-l01-e1` (Kiểm tra có đường đi: mở hết 3 gợi ý và xem lời giải, bản nháp trống). Bài 7.1 tên là Pre/In/Postorder nhưng trước đó chưa có bài nào duyệt NLR/LNR/LRN.
- **Cách làm chung (như Linked List):** mỗi bài học có thêm 2 phần đầu bài: ví dụ chạy được "Ôn nhanh cú pháp …" và một mẹo. Bài **Khởi động** là easy, M1, bắt buộc, đặt ĐẦU mảng `exercises` nên hiện thành bài 1..n. Id cũ giữ nguyên (tiến độ cũ không mất), id mới đánh tiếp số cuối.
- **`data/cpp-algo/src/c07.js`:**
  - `c07-l01` (8 bài `c07-l01-e8`…`e15`, đứng trước "Chiều sâu tối đa"). Ví dụ ôn: `TreeNode`, `->`, ba hàm `nlr`/`lnr`/`lrn` trên cùng một cây; mẹo "chữ N đứng đâu thì tên theo đó". Thứ tự: đọc giá trị gốc → nút lá? → đếm số nút (đệ quy đầu tiên) → NLR (hàm phụ có sẵn) → LNR (BST ra dãy tăng) → LRN (tự viết hàm phụ) → NLR bằng `stack` → giá trị lớn nhất (khuôn `max(L, R)`, cầu nối sang `1 + max(L, R)`).
  - `c07-l02` (4 bài `c07-l02-e7`…`e10`, đứng trước "Duyệt cây theo tầng"). Ví dụ ôn: `queue` (`push`/`front`/`pop`) và BFS cây. Thứ tự: xoay hàng đợi k lần → BFS cây ra một dãy → số nút mỗi tầng (lần đầu dùng `int sz = q.size()`) → tổng mỗi tầng (cầu nối sang gom `vector<int> level`).
- **`data/cpp-algo/src/c08.js` — `c08-l01`** (6 bài `c08-l01-e8`…`e13`, đứng trước "Kiểm tra có đường đi"). Ví dụ ôn: dựng `adj` hai chiều, `visited`, DFS đệ quy, BFS đánh dấu lúc push, lưới `dr/dc` + kiểm biên. Thứ tự: dựng danh sách kề → DFS in thứ tự thăm → BFS in thứ tự thăm (test hình vuông bắt lỗi đẩy trùng) → đếm số đỉnh đi tới được (cầu nối sang "Có đường đi") → lưới: đếm ô đất kề 4 hướng → lưới: loang DFS đếm ô một vùng (cầu nối sang "Đếm số hòn đảo").
- **`tests/cpp-algo-lab.test.js`:** tổng bài 258 → **276**; khẳng định thứ tự bài Khởi động của 3 bài học, tiêu đề đánh số "Khởi động 1..n", bài cũ đầu tiên đứng ngay sau, và phần đầu bài là ví dụ "Ôn nhanh cú pháp" có `output`.
- **Kiểm tra:** `node scripts/build-cpp-algo.js --only=c07` rồi `--only=c08` chạy g++ 16.2 thật đều đạt (mọi lời giải Accepted, code khởi đầu không đạt, ví dụ in đúng); 38/38 file `tests/*.js` 0 dòng `✗`; `node scripts/check-content.js` đạt (276 bài tập). Thử server tạm cổng 8790 (`TRAM_USER_DIR` tạm): ba bài học hiện đúng thứ tự, nộp lời giải Khởi động 4 (NLR) đạt 4/4, không lỗi console.
- **Vận hành:** chỉ đổi dữ liệu tĩnh `data/cpp-algo/lessons/c07.json`, `c08.json`; 8777 chỉ cần F5, không phải restart.

## Kế hoạch 4 ngày ôn phỏng vấn Endava C++ Intern (7/12–10/12) gắn vào Kế hoạch hôm nay (2026-12-06)
- **Lý do:** người dùng phỏng vấn Endava C++ Intern ngay sau 10/12, muốn mỗi ngày có hạn chót rõ ràng và bỏ hết việc không liên quan (khóa luận, TOEIC, Kotlin, React Native…). Họ duyệt kế hoạch 4 ngày và chọn **có 11 câu HR** (`jd-hr`).
- **`data/motorola-plan.json` (viết lại):** `label` "Endava C++", `start` 7/12, 4 ngày. Kế hoạch 15 ngày cũ (3/12–17/12) chuyển sang `tests/fixtures/motorola-plan-15ngay.json` để test định dạng cũ.
  - `focus` 6/12–10/12. Bắt đầu từ tối 6/12 để kế hoạch tối nay không bung ra 10 bước có khóa luận và TOEIC (ngày 6/12 thiếu bước Kotlin nên `ensureDay` dựng lại). Tối 6/12 chỉ có ôn từ IT đến hạn và Ôn tập.
  - Cờ mới: `toeicOff`, `thesisOff`, `vocabTech`, `itSkipAlbums` ["Phỏng vấn IT · DSA"]. `pause` không còn `new`; `onTapSkip` có thêm `toeic`.
  - Mỗi ngày dạng mới gồm:
    - `cards` [{topic, n}]: mọi thẻ của chủ đề; `n` phải khớp `cards.json`.
    - `lt`: id bài Lý thuyết C++.
    - `algo` [{id, lesson, title}]: 4 bài Xưởng Thuật toán mỗi ngày.
    - `mock`: ngày 2 và ngày 4.
    - Cộng thêm `title` và `note`.
  - Phân bổ cả đợt: đủ 20 chủ đề C++ và JD Endava (kể cả `jd-hr`), 2 dự án CopyPro và Travel Booking, đủ 33 bài Lý thuyết.
- **`js/core.js`:**
  - **Ngày theo chủ đề.** Các hàm `ivPlanIsTopics`, `ivPlanTopicPrefix`, `motorolaTopicItems`, `motorolaTopicStatus`, `motorolaTopicNextHref` tính trạng thái ngày; `motorolaDayStatus`, `motorolaNextHref`, `motorolaProgressText`, `buildMotorolaStep` rẽ nhánh khi ngày có `cards`.
    - Câu phỏng vấn: đếm mọi concept có tiền tố chủ đề và `n > 0`, tính cả câu đã luyện từ trước.
    - Lý thuyết: một bài xong khi `quiz.total > 0`.
    - Thuật toán: một bài xong khi `cppAlgoIsExerciseDone`.
  - **Dồn việc.** Phần chưa xong của các ngày trước dồn sang hôm nay (`carry`). Phần dồn sang mà làm xong trong hôm nay vẫn hiện, nên tổng số phần không tụt.
  - **Bước Endava trên trang Hôm nay.** Mỗi chủ đề, mỗi bài Lý thuyết, mỗi bài Thuật toán và buổi phỏng vấn thử tính là 1 "phần". Việc kế tiếp đi theo thứ tự Lý thuyết → câu phỏng vấn → Thuật toán → phỏng vấn thử.
  - **`planFocus` và `dailyPlan`:**
    - `toeicOff` bỏ Speaking/Writing; `thesisOff` bỏ khóa luận.
    - `vocabTech`: bước ôn chỉ đếm từ IT, link `#/tu-vung/lat-the?scope=tech`. Bước "Học N từ IT mới" bằng số từ IT chờ học (`focusTechPending`, bỏ album DSA trừ từ đã chọn học riêng) chia số ngày còn lại tới `focus.end`. Bước này chỉ có từ ngày 1 của kế hoạch.
    - `planReviewCounts` bỏ TOEIC khi `onTapSkip` có `toeic`.
  - **Khác.** `dailyNewQuota` nâng trần 50 → 150 để màn Học từ mới khớp chỉ tiêu ngày (Cài đặt vẫn tối đa 50). Nhãn track `motorola` thành "Ôn phỏng vấn Endava C++ (4 ngày)".
- **`js/app.js`, `css/app.css`:**
  - Bước Endava hiện "Hôm nay: …" và ba nhóm chip có dấu xong: Lý thuyết, Câu phỏng vấn (x/y từng chủ đề), Thuật toán. Có thêm chip Phỏng vấn thử và Ghi chú; chip phần dồn từ hôm trước viền nét đứt.
  - `viewGame` đọc `?scope=tech|all` để đổi phạm vi ôn.
  - Thẻ "Kế hoạch Ngày N/4" ở tab Phỏng vấn theo CV hiện tiêu đề ngày.
  - Dòng DSA ở tab CV bỏ câu "gồm các bài trong kế hoạch" khi kế hoạch không có bài DSA.
- **Tests:**
  - `tests/motorola-plan.test.js` chuyển các test 15 ngày sang fixture và thêm 4 test Endava: dữ liệu khớp thẻ/bài thật; đếm và việc kế tiếp; dồn việc; tắt TOEIC, khóa luận, Kotlin; từ IT; tối 6/12; về kế hoạch thường từ 11/12.
  - `tests/core.test.js` thêm 2 dòng cho trần 150.
- **Kiểm tra:**
  - 38/38 file `tests/*.js` 0 dòng `✗`; `node scripts/check-content.js` đạt.
  - Thử server tạm cổng 8790, dùng bản sao state/vocab/settings thật trong thư mục tạm:
    - 6/12 còn 2 bước;
    - giả lập 7/12 ra 4 bước (Endava 19 phần, ôn 35 từ IT, học 57 từ IT, Ôn tập);
    - giả lập 8/12 hiện đúng 19 phần dồn;
    - `?scope=tech` đổi sang "Chỉ IT", màn Học từ mới hiện 0/57;
    - không lỗi console.
- **Vận hành:** chỉ đổi `js/`, `css/` và dữ liệu tĩnh; 8777 chỉ cần F5. Từ 11/12 app tự về kế hoạch thường.

## Sửa trang bài Lý thuyết C++ không bấm được: quiz, Hỏi AI, mục lục (2026-12-07)
- **Triệu chứng (người dùng báo nhiều lần):** ở `#/phong-van-cv/ly-thuyet/<id>` không chọn được đáp án quiz, không hỏi được AI, chip mục lục không nhảy. Link thường vẫn bấm được.
- **Nguyên nhân gốc:** `renderCardsBox` trong `viewLyThuyetLesson` gọi `C.ivStateReviewReason`, nhưng `js/core.js` không export hàm này.
  - Hàm chỉ chạy khi một câu phỏng vấn của bài đã được luyện (`st.n > 0`), lúc đó ném `TypeError`.
  - Lỗi xảy ra trước `renderChatBox()` và trước `view.onclick = …`, nên khung chat không hiện và cả trang không có handler.
  - Lần quét 5/12 dùng dữ liệu trống (chưa luyện câu nào) nên không gặp. Với dữ liệu thật (đã luyện 51 câu) thì bài nào có câu đã luyện cũng hỏng.
- **Sửa:**
  - `js/core.js`: export `ivStateReviewReason`.
  - `js/app.js`: gắn `view.onclick` trước khi vẽ các khung con; mỗi khung (`renderHeaderBadge`, `renderQuizBox`, `renderCardsBox`, `renderChatBox`) vẽ trong `try/catch` riêng và ghi lỗi ra console. Một khung hỏng không còn làm chết cả trang.
- **Test:** `tests/core.test.js` thêm 2 test:
  - quét mọi `C.xxx` trong `js/app.js` phải có trong export của core (chặn cả loại lỗi này về sau);
  - hành vi của `ivStateReviewReason`.
- **Kiểm tra:**
  - `node --check`; 38/38 file `tests/*.js` 0 dòng `✗`; `node scripts/check-content.js` đạt.
  - Server thử cổng 8791 dùng bản sao state/vocab/settings thật trong thư mục tạm:
    - trước khi sửa, console báo `C.ivStateReviewReason is not a function`;
    - sau khi sửa: chọn đáp án hiện "Đúng · Chính xác!"; nút Hỏi AI gắn ngữ cảnh đoạn; AI trả lời thật kèm gợi ý; cả 33 bài đều vẽ khung chat và gắn handler; console sạch.
- **Vận hành:** chỉ đổi `js/`, 8777 phục vụ `no-store` nên chỉ cần F5.

## Nút "Ôn chủ đề" và "Ôn lại cả bài": tự chọn phần muốn ôn, kể cả câu chưa đến hạn (2026-12-07)
- **Lý do:** người dùng hỏi có tự chọn bài để ôn trong phần phỏng vấn C++ được không. Trước đây chỉ ôn được câu đến hạn hoặc còn yếu (Ôn tập, `on-bai:<id>`), hoặc bấm từng câu ở trang bài. Người dùng duyệt "Thêm 2 nút".
- **`js/core.js`:**
  - Topic mới `'on-cd:<id chủ đề>'` (`CV_TOPIC_REVIEW`) và `'on-ca-bai:<id bài>'` (`LT_DRILL_ALL`, `ltParseTopic` trả `mode: 'all'`).
  - `cvTopicReviewBase` trả id chủ đề gốc; `cvIsFullReview` nhận cả hai topic mới; `cvDrillTrack`, `cvTopicCards` và `cvFreshCount` (luôn 0) hiểu `on-cd:`.
  - `ivFullReviewOrder` chỉ lấy câu đã luyện, xếp: chưa làm hôm nay trước, rồi điểm lần trước thấp, hộp thấp, hạn gần. `cvDrillPick` (on-cd) và `ltDrillPick` (mode `'all'`) dùng thứ tự này. `firstId` vẫn đứng đầu. Câu chưa luyện không vào lượt.
  - `ivFullReviewStats` trả `{ practiced, leftToday }` cho nút "Ôn tiếp".
  - `ivRecordAnswer` thêm cờ `noPromote`: câu **chưa đến hạn** trả lời 3–5 điểm thì giữ nguyên hộp và hạn ôn (ôn sớm không đẩy hộp lên; ôn 2 lần trong ngày không lên 2 bậc). Trả lời 1–2 điểm vẫn về Hộp 1. Câu đã đến hạn tính như thường.
- **`js/app.js`, `css/app.css`:**
  - Bảng "Luyện theo chủ đề" (cả bộ CV lẫn C++ & JD): mỗi dòng thêm nút **Ôn**, khóa khi chủ đề chưa luyện câu nào. Cột nút 128 → 200px; ở ≤ 560px hàng nút xuống dòng riêng (trước đó 3 nút đè lên số "Ôn: n").
  - Trang bài Lý thuyết: thêm nút **Ôn lại cả bài (n câu)** cạnh "Ôn n câu cần ôn".
  - Màn Luyện: tiêu đề "Ôn chủ đề: …" / "Ôn lại cả bài: …"; link Đọc lý thuyết của chủ đề gốc; màn rỗng mời Luyện câu mới; màn xong lượt có nút "Ôn tiếp (còn n câu chưa ôn hôm nay)" và ghi chú lượt ôn tự chọn giữ hộp.
  - `cvDrillRecord(…, opts)` truyền `noPromote` khi lượt là ôn tự chọn.
- **Test:**
  - `tests/cv-interview.test.js`: 2 test (thứ tự và lọc của `on-cd`; `noPromote`).
  - `tests/ly-thuyet.test.js`: `ltDrillPick` mode `'all'`, `ltParseTopic` `on-ca-bai:`.
- **Kiểm tra:**
  - 38/38 file `tests/*.js` 0 dòng `✗`; `check-content` đạt.
  - Server thử 8791 với bản sao dữ liệu thật:
    - nút Ôn bật/khóa đúng theo số câu đã luyện;
    - Ôn chủ đề Con trỏ ra 5 câu đúng thứ tự điểm thấp trước;
    - Ôn lại cả bài con-tro ra 5 câu;
    - bài hoặc chủ đề chưa luyện hiện màn mời Luyện;
    - 375px không đè chữ, không tràn;
    - console sạch.
  - Chưa chấm thật bằng AI trong lượt ôn tự chọn: phần giữ hộp mới kiểm bằng unit test.
- **Vận hành:** chỉ đổi `js/`, `css/`; 8777 chỉ cần F5.

## Phần 6 · Dự án trong CV: 3 bài Travel Booking, CopyPro, thực tập AIPOWER có sơ đồ kiến trúc (2026-12-08)
- **Lý do:** người dùng thấy Lý thuyết phỏng vấn thiếu 3 bài về project 1, project 2 và kỳ thực tập; muốn sơ đồ "core của toàn bộ project" (công nghệ, frontend, backend, framework), hiểu mục đích dự án, câu hỏi hay gặp và câu trả lời dễ hiểu. Đã duyệt thiết kế ở `docs/superpowers/specs/2026-12-08-bai-du-an-cv-design.md`, kế hoạch ở `docs/superpowers/plans/2026-12-08-bai-du-an-cv.md`.
- **Nguồn đối chiếu:**
  - Travel Booking: mã nguồn `E:\baitap\backendnodejs\project1`.
  - CopyPro: nhánh `origin/main` của repo NT114.Q21-Web-Copy-Writing (code mới nhất, kể cả commit 31/10/2026 gỡ model).
  - AIPOWER: báo cáo thực tập (Google Doc của người học). Không chép chỉ tiêu, mã sản phẩm thử nghiệm, tên đồng nghiệp, hệ thống nội bộ, tên bảng/nhánh của khách hàng.
- **Định dạng bài (`server/ly-thuyet.js`):**
  - 2 loại phần mới: `arch` (tầng `layers[]`: `name`, `role?`, `tech?[]`, `boxes?[]` gồm `name`, `md?`, `tech?[]`, `mine?`; `down?` là nhãn mũi tên) và `flow` (`nodes[]`: `h`, `md`, `who?`).
  - `example.lang` khác cpp phải có `run: false`.
  - Part `du-an` ⇔ id bắt đầu `du-an-`; bài dự án cần ít nhất 1 `arch`, thẻ phải thuộc track `cv`; độ phủ vẫn chỉ tính thẻ `cpp`.
- **Nội dung (`data/ly-thuyet/src/p6-du-an.js`, `outline.js` thêm Phần 6):** 36 bài (thêm `du-an-travel`, `du-an-copypro`, `du-an-aipower`), mỗi bài có: dự án để làm gì, câu giới thiệu 30 giây (Anh + Việt), sơ đồ kiến trúc toàn hệ thống, bảng công nghệ, 4 luồng, 6–8 câu hỏi hay gặp kèm câu trả lời B1–B2, mục bẫy, 6 câu kiểm tra nhanh, gắn đủ 36 thẻ `cv-p1-*`, `cv-cp-*`, `cv-aipower-*`.
  - Bài AIPOWER tô viền xanh "Phần bạn làm" và ghi rõ chỗ CV ghi rộng hơn việc thật: trang Scenario Forecast và Dashboard do mentor làm; báo cáo không có "Sell-in/Sell-out validation rules"; lịch sử điều chỉnh theo tháng của Adjustment còn đang làm; CV chưa ghi phần backend Go/PostgreSQL.
  - Bài CopyPro kể thật chuyện 31/10/2026: Groq gỡ Llama 3.3 70B, endpoint GPT-4 Free bị chặn IP, nên gỡ khỏi trang Generate và thêm GPT-OSS, Qwen qua Groq (Llama 3.3 70B chỉ còn ở fine-tune Vertex).
- **Giao diện (`js/app.js`, `css/app.css`):**
  - Vẽ `arch` (các tầng xếp dọc, chip công nghệ, lưới khối tự xuống hàng trên điện thoại, mũi tên có nhãn) và `flow` (bước đánh số, chip "ai làm").
  - Hỏi AI trong bài dự án gửi `kind: 'project'`. Ví dụ code tô màu theo `lang`. Link "Học bài" từ thẻ CV mở cả bài dự án.
  - Đổi nhãn "Lý thuyết C++" → "Lý thuyết phỏng vấn" ở tab, thanh quay lại, XP. Nhóm "Lý thuyết C++" trong kế hoạch Endava giữ nguyên.
- **`js/core.js`:** `LT_PROJECT_PREFIX`, `ltLessonTrack(id)`; `cvDrillTrack` cho topic `bai:`/`on-bai:`/`on-ca-bai:` của bài dự án chấm theo bộ CV. Chủ đề `aipower` đổi tên "Thực tập AIPOWER (React, TypeScript, Go)".
- **`server/prompts.js` `theory_ask`:** nhận `kind`; với `project` dùng vai "senior full-stack engineer", cấm bịa tính năng/số liệu/thư viện ngoài đoạn bài, code mẫu js/ts/go.
- **Thẻ và luồng:**
  - 6 thẻ `cv-aipower-*` viết lại theo báo cáo (giữ id, bỏ hết `[your detail: …]`).
  - 4 thẻ CopyPro lỗi thời sửa theo code mới: `cv-cp-plagiarism-scoring` (thêm embedding, `hybrid-ngram-embedding-v1`), `cv-cp-plagiarism-web-files` (tìm nguồn hai thứ tiếng), `cv-cp-multi-provider-fallback` (thứ tự auto Gemini → Groq → FreeGPT4, danh sách model mới, 502 khi model đã chọn lỗi), `cv-cp-challenges-improvements` (bỏ "sẽ thêm embedding", thêm chuyện gỡ model, phân quyền admin ở backend).
  - 2 luồng AIPOWER trong `data/project-flows.json` viết lại theo báo cáo (giữ id và `source: 'cv'`).
- **Test:**
  - `tests/ly-thuyet.test.js`: test `arch`/`flow`, luật Phần 6, `ltLessonTrack`; dữ liệu 36 bài.
  - `tests/prompts.test.js`: `theory_ask` kind project.
  - `tests/motorola-plan.test.js`: kế hoạch Endava so với 33 bài C++ (Phần 1–5), không đòi 3 bài dự án.
  - `scripts/check-content.js`: nhãn "Lý thuyết phỏng vấn".
- **Kiểm tra:**
  - `node --check` các file js đã sửa; 38/38 file `tests/*.js` 0 dòng `✗`; `node scripts/build-ly-thuyet.js` và `check-content` đạt.
  - Server thử cổng 8792 với bản sao `data/user` thật: 3 bài vẽ đủ 1 `arch` + 4 `flow`; 375px không tràn trong bài (bảng rộng cuộn trong khung); nút Ôn lại cả bài vào "Luyện thẻ CV"; Hỏi AI trả lời thật đúng ngữ cảnh CopyPro; console và server sạch.
  - Thanh trên cùng (`topbar-right`) vẫn tràn ngang ở 375px như các trang cũ, không do đợt này.
- **Vận hành:** đổi `server/prompts.js` nên 8777 cần restart để Hỏi AI trong bài dự án dùng vai full-stack; phần còn lại chỉ cần F5.

## Sơ đồ kiến trúc 3 bài dự án vẽ lại thành sơ đồ hộp + mũi tên `sodo` (2026-12-08)
- **Lý do:** người dùng không chấp nhận phần `arch` cũ (các thẻ chữ xếp chồng, "nó còn chả phải diagram"). Họ duyệt qua 4 bản nháp:
  - Mỗi ô phải nói nó làm gì (ví dụ Zustand đứng đó để làm gì).
  - Ô nào cũng phải có mũi tên, kể cả dịch vụ bên ngoài và fineTuneService.
  - Chỉ giữ phần quan trọng: framework, vòng MVC, thư viện chính, nhà cung cấp (bỏ contentQuality…).
  - Bản 4 gọn được duyệt rồi áp cho cả 3 bài.
- **Định dạng (`server/ly-thuyet.js`):**
  - Loại phần `sodo` thay hẳn `arch`. Các trường: `w` (300–1200) × `h` (200–3000), `groups[]` (`x,y,w,h,tone` thuộc `fe|be|ext|data`), `nodes[]` (`x,y,w,h,title`, `lines?` tối đa 5, `tone?` là `data|ext`, `mine?`, `dashed?`), `edges[]` (`pts` ≥ 2 điểm, `arrow?` là `end|both|none`, `dashed?`) và `texts[]` (`x,y,t`, `anchor?`, `bold?`).
  - Mọi khung phải nằm trong khung vẽ. Ô nào không có đầu mũi tên chạm vào (sai số 4px) thì báo lỗi `ô "X" chưa có mũi tên nào chạm vào`, để lỗi "ô không có mũi tên" không quay lại.
  - Bài dự án bắt buộc có ít nhất 1 `sodo`.
- **`js/core.js`:**
  - `ltSodoTextLayout` căn khối chữ giữa ô. Ô cao từ 80 trở lên dùng khoảng tiêu đề 22 và khoảng dòng 16; ô thấp hơn dùng 20 và 15.
  - `ltSodoSvg(sec, uid)` vẽ SVG thuần, offline. Đầu mũi tên dùng `currentColor`, id marker riêng cho từng sơ đồ, chữ đều được escape.
  - `ltSodoPlainText` liệt kê các ô và nhãn mũi tên dạng chữ để gửi cho Hỏi AI.
- **Giao diện (`js/app.js`, `css/app.css`):**
  - Thẻ `.lt-sodo` có chú thích khi cần ("Ô viền xanh: phần bạn làm", "Ô nét đứt: người khác làm hoặc có sẵn").
  - Màu nhóm: frontend theo `--accent`, backend xanh ngọc (`--sd-teal`), dịch vụ ngoài nét đứt. Theo được giao diện tối.
  - Trên điện thoại, SVG rộng tối thiểu 600px trong khung kéo ngang và có dòng "Kéo ngang để xem hết sơ đồ".
- **Nội dung (`data/ly-thuyet/src/p6-du-an.js`, thêm helper `box/grp/ar/lbl/hd`):**
  - **Travel:**
    - Vòng MVC: request đi xuống bên phải (Middleware chung → Route + kiểm tra → Controller), HTML đi lên bên trái (Controller → View Pug → trình duyệt).
    - Route → Cloudinary qua Multer.
    - Controller → helper đơn/voucher, Model Mongoose → MongoDB, hệ gợi ý lai, VNPay·ZaloPay (ký HMAC, nhận kết quả), mail.helper → Nodemailer.
  - **CopyPro:**
    - Frontend: Zustand authStore, Trang .tsx, Tailwind + shadcn/ui, TanStack Query, axios.
    - Backend: Middleware → Route → Controller, rồi tới các service: billing ↔ cổng thanh toán; content → aiService → nhà cung cấp AI; plagiarism → AI + nguồn web; fineTune → Google Cloud; mail + cloudinary.
    - Mọi service → Model → MongoDB.
  - **AIPOWER:**
    - 3 cột: React | Go (handler → use case → repo) | PostgreSQL.
    - 6 hàng tính năng. Ô viền xanh là phần người học làm; Scenario·Dashboard và API có sẵn vẽ nét đứt.
    - File Excel/CSV → Tồn kho (import theo file mẫu).
- **Test:**
  - `tests/ly-thuyet.test.js`: các lỗi `sodo` (khung, số ô, số mũi tên, ô ra ngoài khung, tone, `mine`, `pts`, `arrow`, `anchor`, ô không mũi tên, sai số 4px).
  - Cũng trong file đó: `ltSodoSvg` (class, escape, marker, uid), số căn chữ, `ltSodoPlainText`.
- **Kiểm tra:**
  - `node --check` 5 file js đã sửa; 38/38 file `tests/*.js` 0 dòng `✗`; `build-ly-thuyet` (36 bài) và `check-content` đạt.
  - Server thử 8792 với bản sao `data/user`:
    - 3 sơ đồ (15/15/22 ô, 19/21/26 mũi tên) không có chữ tràn ô, không có nhãn đè lên ô (đo bằng `getBBox`).
    - Giao diện tối đọc rõ. Ở 375px sơ đồ kéo ngang trong khung, trang không tràn.
    - Console sạch.
- **Vận hành:** server không nạp `server/ly-thuyet.js` (chỉ script build/kiểm tra dùng) nên 8777 chỉ cần F5.

## Kéo dài kế hoạch Endava thêm 3 ngày (11/12–13/12) và chia lại cho vừa sức (2026-12-11)
- **Lý do:** người dùng nhờ kéo dài đợt ôn phỏng vấn Endava thêm 3 ngày và hiện kế hoạch ngày cho hợp với họ. Hết 10/12 còn 147 câu phỏng vấn, 16 bài Lý thuyết, 7 bài Thuật toán, chưa làm buổi phỏng vấn thử nào, 224 từ IT chưa học từ nào (kế hoạch cũ giao tới 224 từ một ngày).
- **`data/motorola-plan.json`:** kế hoạch mới bắt đầu 11/12, 3 ngày, chỉ gồm việc còn lại. Từ 14/12 app về kế hoạch thường.
  - 11/12: move, template, ngoại lệ, C, build & debug + CopyPro (32 câu còn lại, 4 bài Lý thuyết, 2 bài Thuật toán).
  - 12/12: STL, thuật toán, đa luồng + Travel Booking (38 câu, 8 bài, 1 bài Thuật toán, phỏng vấn thử).
  - 13/12: HR, Linux, mạng, SIP/IMS/Diameter (41 câu, 4 bài, 1 bài Thuật toán, phỏng vấn thử).
  - Số câu `n` của một số chủ đề nhỏ hơn tổng số thẻ (template 5/7, thuật toán 10/16, đa luồng 7/10, Linux 12/20, giải quyết vấn đề 3/5, CopyPro 7/12, Travel 8/18). Nút Luyện hỏi theo thứ tự thẻ nên câu ngoài phần này vẫn luyện thêm được. Bỏ 3 bài Thuật toán (nút giữa danh sách, dồn số 0, đoạn con tổng >= target).
- **`js/core.js`:** cờ `focus.techNewMax` (đang đặt 20) là trần từ IT mới mỗi ngày; không đặt thì chia đều như cũ. Nhãn track trong Cài đặt đổi thành "Ôn phỏng vấn Endava C++ (tới 13/12)".
- **Test (`tests/motorola-plan.test.js`):** kế hoạch 4 ngày cũ chuyển sang `tests/fixtures/endava-plan-4ngay.json` để kiểm logic; thêm 3 test cho kế hoạch thật 3 ngày và `techNewMax`.
- **Vận hành:** chỉ cần F5, không restart 8777. Mở app ngày 11/12, kế hoạch thường đã lưu hôm đó tự nâng cấp (bước Endava lên đầu, giữ việc đã làm).

## Phần 6 · Thêm 2 bài "Lý thuyết xoáy" cho 2 dự án trong CV (2026-12-11)
- **Lý do:** người dùng cần lý thuyết để trả lời khi bị hỏi sâu: đạo văn so cái gì, so thế nào, chấm điểm bài viết, SerpApi, Common Crawl (CopyPro); hệ gợi ý, ALS, JWT, phân quyền, thanh toán (Travel). Yêu cầu ghi rõ thứ nào có trong CV.
- **Nội dung (`data/ly-thuyet/src/p6-ly-thuyet-du-an.js`, 2 bài mới, tổng 38 bài):**
  - `du-an-travel-ly-thuyet`: bảng từng chữ trong CV, sơ đồ hệ gợi ý, content-based, collaborative, ALS, hybrid, TensorFlow.js, đo chất lượng, SSR, JWT, RBAC, HMAC; 9 câu "Hỏi xoáy" Anh + Việt; 6 câu kiểm tra.
  - `du-an-copypro-ly-thuyet`: bảng từng chữ trong CV, sơ đồ 5 bước kiểm đạo văn, n-gram, Jaccard, embedding + cosine, SerpApi, Common Crawl, Việt–Anh, chấm điểm chất lượng; 12 câu "Hỏi xoáy"; 7 câu kiểm tra.
  - Tên phần có `[CV]` là thứ ghi trong CV, `[Ngoài CV]` là có trong code nhưng CV không ghi (trùng từ, trùng nguyên văn, điểm chất lượng CL, đo RMSE).
  - Các con số (57, 3,6, 79 điểm…) là kết quả chạy thật hàm `scoreTexts`, `getEmbeddingPlagiarismScore`, `contentQuality.ts` (CopyPro) và ALS (Travel).
- **Sửa sai nội dung cũ:** bài `du-an-copypro` và thẻ `cv-cp-plagiarism-scoring` ghi "embedding chỉ được tính khi có từ ngữ trùng hỗ trợ". Code thật: chỉ cần cosine từ 0,82; từ trùng ít thì điểm bị nhân thấp hơn (0,7 đến 1). Cũng ghi rõ: đọc trang web thật trước, Common Crawl là dự phòng.
- **Không thêm thẻ luyện mới** (dùng lại thẻ `cv-p1-*`, `cv-cp-*` sẵn có).
- **Lưu ý khi soạn bài:** `mdHtml` không có chữ nghiêng (`*chữ*` hiện nguyên dấu sao); ký tự `✔` hiện ra hình loa; ô tiêu đề bảng không được rỗng; `steps` tự đánh số nên `h` đừng ghi số.
- **Vận hành:** chỉ cần F5, không restart 8777.

## Chuyển từ TOEIC S&W sang IELTS Academic, giai đoạn 1: phiếu đáp án Listening & Reading (2026-12-16)
- **Lý do:** người dùng đã thi TOEIC Speaking & Writing sáng 16/12/2026. Mục tiêu mới là IELTS Academic overall 7.5 (đích L/R 8.0–8.5, W/S 6.5–7.0), thi khoảng cuối 12/2027. Kế hoạch các giai đoạn nằm trong Claude Doc "brainstorm IELTS" của người dùng. Đã chốt: giữ mọi môn khác, làm tiếp trên `tram-hoc-mvp`.
- **Nhánh kỷ niệm:** `toeic-sw-ky-niem` (commit 2bbb45c, tag `toeic-sw-2026-12-16`) giữ nguyên web lúc thi TOEIC; README trên nhánh đó ghi cách chạy và cách xem dữ liệu cũ bằng bản sao (`TRAM_USER_DIR`, cổng 8780). Không sửa nhánh này.
- **`js/core.js` (khối "IELTS Academic", trước "Kế hoạch hằng ngày"):**
  - Band: `IELTS_BAND_ANCHORS` theo mốc trung bình ielts.org (Listening 16/23/30/35 câu ≈ band 5/6/7/8, Reading Academic 15/23/30/35). Trang ielts.org không cho mốc nửa band nên `ieltsBandFromRaw` chỉ trả band nguyên đã chạm mốc; người học có thể nhập `bookBand` theo bảng in trong sách, band này được ưu tiên (`ieltsAttemptBand`). `ieltsOverall` làm tròn trung bình theo luật ielts.org (.25 lên nửa band, .75 lên band nguyên).
  - Chấm: `ieltsParseKey` đọc đáp án dán từ sách (mỗi dòng "1 A", "2. NOT GIVEN", "3) (the) river/stream"); `ieltsAnswerOk` bỏ qua hoa thường, dấu câu cuối, nhận "/" là các đáp án đều đúng, chữ trong ngoặc không bắt buộc, gõ tắt T/F/NG/Y/N chỉ khi đáp án là chữ đầy đủ.
  - Dạng câu `IELTS_TYPES` (Listening 6, Reading 11) và nguyên nhân sai `IELTS_CAUSES`; `ieltsStats` cho tỉ lệ sai theo dạng và số lần theo nguyên nhân.
  - `state.ielts = { tests, attempts, review, active }` (`normalizeIelts`). `ieltsRecordAttempt` lưu lượt làm, câu sai, và nhớ đáp án + dạng câu của đề để lần sau khỏi nhập.
  - Ôn tập: mỗi câu sai là một mục (`ieltsReviewList`, id `<attemptId>#<câu>`), làm lại đúng/sai thì `srsRecord` 5/1. Bước "Ôn tập" của kế hoạch ngày đếm cả câu sai IELTS (`planReviewCounts().ielts`).
  - Kế hoạch ngày: track mới `ielts` đứng đầu `DAILY_TRACKS`; bước `ielts` (1 đề/ngày, gợi ý kỹ năng bằng `ieltsNextSkill`: chưa đo thì đo, Reading trước; rồi kỹ năng xa đích hơn) tới ngày thi `ieltsExamDate` (Cài đặt `ieltsDate`, mặc định 31/12/2027).
  - TOEIC: `toeicExamDate(set, c, today)` coi ngày thi là 16/12/2026 kể từ hôm đó (ngày trong Cài đặt vẫn là 25/12). Từ 16/12 không giao Speaking/Writing TOEIC nữa; trang TOEIC vẫn mở để xem lại.
- **`js/app.js`:** trang `#/ielts` (2 thẻ kỹ năng, Boss IELTS, Ôn tập, bảng dạng câu hay sai, lịch sử), `#/ielts/lam/<listening|reading>` (nhập tên đề → đếm giờ + phiếu 40 ô tự lưu vào `S.ielts.active` → nộp → dán đáp án, dạng câu theo đoạn, band trong sách → chấm), `#/ielts/bai/<id>` (kết quả, chọn nguyên nhân từng câu sai), `#/ielts/on` (làm lại câu sai), `#/ielts/tiep-theo` (chuyển tới kỹ năng gợi ý). Thanh bên có nhóm "IELTS · còn N ngày"; nhóm TOEIC thành "TOEIC S&W (đã thi)". Trang Hôm nay thay Boss TOEIC bằng Boss IELTS. Cài đặt thay ô ngày thi TOEIC bằng ngày thi IELTS. Không kéo bản state mới từ server khi đang làm đề (`canSilentlyPull`).
- **`server/server.js`:** thêm `ieltsDate` vào `DEFAULT_SETTINGS` (kiểm bằng `Core.ieltsExamDate`), mặc định `toeicDate` thành 16/12/2026.
- **Bản quyền:** đề, đáp án, transcript Cambridge không có trong repo. Web chỉ lưu đáp án người học tự gõ trong `data/user/state.json`.
- **Test:** `tests/ielts.test.js` (16 test); `tests/core.test.js` thêm bước `ielts` vào thứ tự kế hoạch và trường `ielts` của `planReviewCounts`.
- **Vận hành:** sửa `server/server.js` nên cần restart 8777 để Cài đặt lưu được `ieltsDate` (trước khi restart, web dùng ngày mặc định 31/12/2027). Phần còn lại F5 là thấy.
- **Còn lại theo kế hoạch:** giai đoạn sau là Writing (Task 1/Task 2, chấm theo 4 tiêu chí), Speaking (Part 1–3), đổi game Đấu nhanh khỏi câu TOEIC Part 5, Từ vựng ưu tiên AWL/NAWL.

## Ôn phỏng vấn Endava vòng 2 (17/12–21/12) và màn "Nói liên tục" (2026-12-16)
- **Lý do:** người dùng qua vòng CV Endava C++ Intern, phỏng vấn sau 4–5 ngày (tạm tính 21/12, chưa chốt giờ). Họ muốn trả lời phỏng vấn liên tục bằng tiếng Anh, không phải chờ AI chấm xong từng câu. Họ cũng muốn phần sửa lỗi gọn hơn: màn Luyện cũ bày ra quá nhiều thứ một lúc nên không biết sửa chỗ nào trước. Họ duyệt kế hoạch và thiết kế ("Làm đi"). Chưa trả lời có tạm dừng khóa luận không, nên kế hoạch giữ khóa luận như mặc định.
- **`server/prompts.js`, prompt mới `grade_cv_quick` (tier `fast`):** chấm 1–3 câu trong một lượt agy. Mỗi câu trả về:
  - `score` 1–5 và `verdict_vi`: 1 câu nhận xét;
  - `fix_kind` + `fix_vi`: 1 chỗ sửa quan trọng nhất;
  - `say_en`: câu nên nói, 35–70 từ B1–B2, dựng từ câu của người học;
  - `english`: tối đa 2 lỗi tiếng Anh, có mã loại.

  `validate` khớp kết quả theo id (AI quên id mà đủ số câu thì khớp theo thứ tự), đổi mã lạ về `thieu-y` / `cau-truc`, và dưới 5 điểm thì bắt buộc có `fix_vi`. Chấm chi tiết từng ý vẫn dùng `grade_cv_answer`, chỉ chạy khi người học bấm "Chấm chi tiết".
- **`js/core.js`:**
  - Khối "Luyện nói liên tục": `CVQ_MAX_BATCH` (3), `CVQ_ROUND_N` (10), `CVQ_FIX_KINDS`, `CVQ_EN_KINDS`, `CVQ_MODES` (`new` câu chưa luyện, `weak` câu ≤ 2 điểm hoặc đến hạn, `worst` câu điểm thấp nhất), `cvqTopicList`, `cvqPickCards` (bỏ câu đã nói hôm nay; `from` ưu tiên câu chưa nói lại từ ngày của mục kế hoạch), `cvqAvailable`, `cvqPickBatch`, `cvqRoundSummary`, `cvqCountsFor`, `cvqHref`.
  - `cvqRoundSummary`: điểm TB tính lần nói đầu. Câu yếu gồm câu ≤ 2 điểm và câu bấm "Không biết", trừ câu đã nói lại được từ 3 điểm. "3 việc sửa trước" là 3 loại lỗi gặp nhiều nhất; khi bằng số lần, lỗi nội dung xếp trước lỗi tiếng Anh.
  - `ivRecordAnswer` lưu thêm `first` (ngày luyện lần đầu) để kế hoạch phân biệt câu mới với câu nói lại.
  - Kế hoạch theo chủ đề nhận mục `say: [{ topic | topics, mode, n }]`. Mục này tính 3 phút một câu và mở màn Nói liên tục. Cờ `noCarry` cho ngày không nhận việc dồn (ngày phỏng vấn).
  - `focus.pause` có `ielts` thì tắt 3 bước IELTS. `focus.onTapSkip` nhận thêm `interview`, `ielts`, `flows`.
  - Nhãn track `motorola`: "Ôn phỏng vấn Endava C++ vòng 2 (17/12–21/12)".
- **`js/app.js`, trang `#/phong-van-cv/noi?topic=a,b&mode=new|weak|worst&from=YYYY-MM-DD` (`viewCvNoi`):**
  - Space bật/tắt mic, Enter gửi và sang câu tiếp ngay. AI chấm ở nền theo hàng đợi, mỗi lô tối đa 3 câu.
  - Màn rộng chia 2 cột: câu hỏi bên trái, kết quả câu vừa chấm bên phải.
  - "Nói lại câu này" là lượt nói riêng, chỉ để luyện, không ghi vào hộp. "Chấm chi tiết" gọi `grade_cv_answer`.
  - Hết lượt 10 câu có màn tổng kết: "3 việc sửa trước", nút "Nói lại N câu yếu" và "Lượt tiếp".
  - Lần nói đầu ghi vào hộp như màn Luyện (`cvDrillRecord`; chế độ weak/worst thì `noPromote`). "Không biết" tính 1 điểm.
  - Lượt đang làm lưu ở localStorage `tram.cvNoi`; tùy chọn tự bật mic sau khi đọc câu hỏi lưu ở `tram.cvNoiAuto`.
  - Trang `#/phong-van-cv` có nút "Nói" ở từng chủ đề. Bước Endava trên trang Hôm nay có thêm nhóm chip "Nói liên tục (tiếng Anh)".
  - `makeRecognizer` nhận thêm `onFail`, để tắt trạng thái "đang nghe" khi trình duyệt chặn micro.
- **`css/app.css`:** thêm style cho các class `cvn-*`.
- **`data/motorola-plan.json` (kế hoạch thật, 17/12–21/12):**
  - Ngày 1: giới thiệu bản thân (11 câu `jd-hr`), nói lại câu yếu C++ nền tảng, con trỏ, bộ nhớ.
  - Ngày 2: câu yếu lớp, OOP, move, template; câu mới move và STL; phỏng vấn thử ngắn.
  - Ngày 3: giải thích thuật toán, 2 bài code (đảo danh sách liên kết, hai con trỏ), Linux/Git, build/GDB, tình huống debug, C.
  - Ngày 4: dự án CopyPro, Travel, AIPOWER; đa luồng, ngoại lệ; mạng, SIP/IMS/Diameter mức sơ sơ; phỏng vấn thử đầy đủ.
  - Ngày 5 (`noCarry`): chỉ nói lại câu hay sai nhất.
  - `focus` tạm tắt ngữ pháp, Kotlin, IELTS, từ mới thường, dự án; chỉ học và ôn từ IT. Bước Ôn tập bỏ câu phỏng vấn, IELTS, Kotlin, RN, luồng dự án trong đợt.
  - Kế hoạch 3 ngày cũ (11/12–13/12) chuyển sang `tests/fixtures/endava-plan-3ngay.json`.
- **Test:**
  - `tests/cv-noi.test.js` (10 test);
  - `tests/motorola-plan.test.js`: thêm 3 test kế hoạch vòng 2, sửa test nhãn track;
  - `tests/prompts.test.js`: thêm test `grade_cv_quick`.
- **Đã thử trên server tạm cổng 8798, dữ liệu là bản sao `data/user`:**
  - Câu 1 được chấm nền trong lúc đang trả lời câu 2; câu 2 và 3 chấm chung một lô.
  - Nói lại câu 1 từ 3 lên 4 điểm, hộp vẫn giữ n = 1.
  - "Không biết" ghi 1 điểm.
  - Màn tổng kết gom đúng lỗi lặp lại. "Nói lại 8 câu yếu" tính cả câu bấm "Không biết".
  - Giao diện điện thoại 375px hiển thị đúng.
  - Micro bị chặn trong Browser pane nên chưa thử nhận giọng nói thật.
- **Vận hành:** có sửa `server/prompts.js` nên phải restart 8777 thì `grade_cv_quick` mới chạy. Nếu ngày phỏng vấn không phải 21/12, sửa `data/motorola-plan.json` (phỏng vấn 20/12 thì gộp ngày 3 và 4) và test vòng 2 trong `tests/motorola-plan.test.js`.

## Thiết kế lại IELTS, Đợt 1: giao diện mới, tách khu Sự nghiệp, đích W/S 7.0 và bài đầu vào (2026-12-18)
- **Lý do:** người dùng muốn web đủ sức đưa họ tới IELTS 7.5 với mọi kỹ năng ≥ 7.0, giao diện chuyên nghiệp theo luật Impeccable, tách phần phỏng vấn/sự nghiệp ra riêng. Đề xuất đã duyệt cả 5 quyết định ngày 18/12 (artifact "Đề xuất Trạm học IELTS"). Không cài bộ dò npm của Impeccable, chỉ theo luật của nó.
- **1a `b548865` (giao diện):**
  - `css/style.css`: bộ biến OKLCH mới (nền trắng, mực, đỏ son `--bad`, xanh Phổ `--primary`), màu riêng 4 kỹ năng `--sk-l/r/w/s`, thang chữ `--fs-*` (chữ thân 16px), khoảng cách `--sp-*`, bo góc 14px, chuyển động 150–240ms ease-out. Giảm chuyển động thì vẫn mờ dần 120ms.
  - Font Be Vietnam Pro (chữ thân) và Lora (đề bài, câu mẫu) tự host ở `vendor/fonts/*.woff`, bỏ Inter. Server thêm MIME `.woff`.
  - Bỏ 12 viền sọc một bên và gradient, dòng `.eyebrow` chuyển xuống dưới tiêu đề.
- **1b `3d297de` (hai khu):**
  - `index.html` là khu IELTS, `su-nghiep.html` là khu Sự nghiệp (bản sao, chỉ khác `data-space`, tiêu đề; sửa một file thì sửa cả hai). Hai tab chung dữ liệu, chống ghi đè bằng `baseRev` và BroadcastChannel sẵn có.
  - `js/core.js`: `SPACES`, `SPACE_LABEL`, `SPACE_PAGE`, `CAREER_ROUTES`, `IELTS_ROUTES`, `normSpace`, `routeSpace`, `planStepSpace`, `filterPlanBySpace`.
  - Mỗi khu có thanh bên và kế hoạch ngày riêng. Mở trang của khu kia thì hiện dòng báo `#spaceNote` kèm link mở đúng tab.
  - Test: `tests/space.test.js`.
- **1c `31554d3` (đích và mốc):**
  - `IELTS_TARGET` thành 8 · 8 · 7 · 7. Mốc nội bộ `IELTS_READY_DEFAULT = '2027-09-30'` (cài đặt `ieltsReadyDate` đổi được), thi thật 10–11/2027.
  - Thanh trên khu IELTS: "còn N ngày tới mốc", bấm mở `#/tien-do`. Chuỗi ngày và cấp độ bỏ khỏi thanh trên, chuyển vào trang Tiến độ.
  - Hai tuần khởi động `IELTS_WARMUP` 19–31/12/2026: kế hoạch IELTS chỉ còn từ vựng và bước `ielts_diag` (kind `ielts_diag_w/s/l/r`) theo thứ tự Writing Task 2 → Speaking → Listening → Reading, chạy cả khi đang tập trung Endava. Không ngữ pháp, không 3 bước IELTS hằng ngày. Bước này không đổi được, không làm trước được.
  - `ieltsDiagnostic` lấy band đầu tiên đo được của từng kỹ năng (Writing chỉ tính Task 2); đã nộp mà chờ chấm thì vào `pending`. `ieltsMilestones` tính Q1 31/03, Q2 30/06 đi 1/3 và 2/3 quãng, Q3 là đích, làm tròn 0.5, `far` khi cần tăng từ 2 band. Chưa có bài đầu vào thì để trống, không đoán.
  - Trang `#/tien-do` (`viewProgress`): bài đầu vào còn thiếu, bảng đầu vào / gần nhất / mốc quý / đích, chuỗi ngày, cấp độ, 7 ngày gần nhất của hai khu.
  - Đích trong prompt lập kế hoạch ôn (`server/prompts.js`) và AGENTS.md cập nhật theo.
- **Đã thử trên server tạm cổng 8801, dữ liệu là bản sao `data/user`:** hai tab, dòng báo khác khu, trang Tiến độ, chế độ tối, không lỗi console. Kế hoạch khởi động chỉ thử bằng test (19/12 chưa tới).
- **Còn lại:** Đợt 2 phòng viết câu (Writing), Đợt 4 chép chính tả; bước Ôn tập vẫn trộn câu IELTS và câu phỏng vấn. Có sửa `server/` nên lần chạy 8777 tới cần bản mới (font `.woff` và prompt).

## Thiết kế lại IELTS, Đợt 2: viết câu với cụm mới, chấm Writing theo tầng, viết lại, sổ lỗi (2026-12-18)
- **Lý do:** người dùng muốn web dạy Writing bằng cách cho viết câu với cụm mới rồi chỉ cách nâng band, và chỉ bắt sửa lỗi thật sự cần sửa ("đừng sửa câu sai trong web dạng tràn lan"). Theo đề xuất đã duyệt 18/12.
- **`e63eded`:**
  - **Viết câu `#/ielts/viet-cau`** (`viewIeltsSentLab`, `viewIeltsSentSet`):
    - Mỗi ngày một cụm. `ieltsSentCandidates` lấy từ đang học trong hộp (bỏ từ phỏng vấn IT) và collocation của chủ đề Writing tuần (`ieltsWeekTopic`, xoay vòng từ 04/01/2027).
    - `ieltsSentPick` bỏ cụm đã dùng trong 30 ngày. Có nút "Đổi cụm khác" và "Tự nhập cụm".
    - Viết 1–3 câu, mỗi câu ít nhất 5 chữ.
  - **Prompt `grade_ielts_sentences` (strong):**
    - Tối đa 2 lỗi `must_fix` mỗi câu, chỉ lỗi làm sai nghĩa, dùng sai cụm, hoặc lỗi lặp trong sổ lỗi. Câu hỏng (`broken`) thì sửa hết.
    - Trả thêm `corrected`, `upgrade` (giữ ý, 1–2 thay đổi kèm lý do) và `minor` (≤ 4).
    - `validate` bỏ lỗi có trích dẫn không nằm trong câu, chuẩn hóa nhóm lỗi bằng `ieltsErrCat`, tự dựng `corrected` nếu thiếu.
  - **Cách hiện kết quả:**
    - Chưa xem đáp án: web chỉ gạch chân, ghi tên lỗi và cho ô tự sửa.
    - Bấm "Xem đáp án": hiện cách sửa, số lỗi đã tự sửa được (`ieltsSentCheckFix`), câu đúng và câu nâng band 7–8. Điểm nhỏ thu vào ô bấm mở.
  - **Ôn câu:** câu có lỗi phải sửa vào hộp `sentReview` với khóa `c:<lượt>:<câu>`, ôn tại `#/ielts/viet-cau/on/<khóa>`. Viết đúng y câu sửa thì q5, sửa đủ lỗi thì q4, còn lại tự chấm. Câu ôn được tính vào bước Ôn tập (`planReviewCounts`).
  - **Chấm Writing theo tầng** (`ieWritingTieredHtml`, `ieWritingRewrite`):
    - `grade_ielts_writing` trả thêm `must_fix` (≤ 5, có severity 1–3) và `next_band` (mỗi tiêu chí một việc).
    - `ieltsMustFix` xếp theo mức nặng, rồi theo số lần lặp trong sổ lỗi. Bài chấm cũ không có `must_fix` thì lấy từ `issues`.
    - Người học viết lại, `grade_ielts_rewrite` (fast) chấm lại riêng các câu đó. `ieltsWRewriteSave` lưu `a.rewrite` và đưa câu vào hộp ôn với khóa `e:<bài>:<j>`.
    - Bài tham khảo chỉ mở sau khi viết lại, ghi rõ "viết từ ý của bạn, không phải bài của bạn đã sửa".
    - "Các lỗi khác" bỏ những lỗi đã nằm trong Phải sửa, so theo đoạn trích chứa nhau.
  - **Sổ lỗi `#/ielts/so-loi`:**
    - `ieltsErrorLog` gom lỗi Writing, Speaking và Viết câu vào 12 nhóm (`IELTS_ERR_CATS`). Mỗi bài chỉ tính một lần cho mỗi nhóm.
    - Trạng thái theo 5 bài gần nhất: Đang lặp (≥ 2), Theo dõi (1), Hết lặp (0).
    - 6 bài học tự soạn `data/ielts/error-lessons.json`: mạo từ, số nhiều, chia động từ, dạng từ, nối câu bằng dấu phẩy, giới từ. Mỗi bài có quy tắc, ví dụ và 5 câu luyện (`ieltsErrPracticeRecord`).
    - Chấm Writing đưa `ieltsErrRecurring` vào `recurring` cho AI.
  - **Kế hoạch ngày:** bước `ielts_sent` "Viết câu với cụm mới" (3 câu, 10 phút) từ 01/01/2027, không có trong hai tuần khởi động.
  - **Dữ liệu và server:**
    - `normalizeIelts` giữ `sentences`, `sentReview`, `errPractice`.
    - Bản vá `ielts_sent_result` qua `applyStatePatch`; server thêm kind này vào danh sách nhận.
    - `check-content` kiểm bài học sổ lỗi: đúng nhóm, đủ 5 câu luyện, câu sửa không trùng câu sai.
  - **Test:** `tests/ielts-writing.test.js` (15 test). Các test cũ trong `core`, `ielts`, `motorola-plan` cập nhật theo bước và trường mới.
- **Đã thử trên server tạm cổng 8801 (dữ liệu là bản sao `data/user`), chấm bằng AI thật:**
  - Viết câu: gạch chân, tự sửa, xem đáp án, nâng band.
  - Chấm Writing theo tầng một bài Task 2 thử: 5 lỗi phải sửa, viết lại đúng 4/5, mở bài tham khảo.
  - Sổ lỗi, bài học nối câu, trang ôn câu, khung điện thoại 375px.
  - Có một lần tab báo 409 "đã lưu ở tab khác" ngay sau khi chấm. Dựng lại đúng luồng (lỗi rồi Thử lại) thì không lặp; nghi do trang thử mở lâu và đã bị chỉnh dữ liệu bằng tay.
- **Lưu ý:**
  - Có sửa `server/` (prompt và danh sách bản vá), nên 8777 phải chạy bản mới thì Viết câu mới lưu được kết quả chấm.
  - Model mạnh là `gemini-4-neon-high`. Tài khoản agy bản miễn phí không có Neon, khi đó agy báo "invalid model selection".

## Thiết kế lại IELTS, Đợt 3: lộ trình từ vựng 4 tầng, Học bài tiếp, Kho mở rộng (2026-12-18)
- **Lý do:** sổ có 1.483 từ chờ học trải trên nhiều album, người học không biết học gì trước. Đề xuất đã duyệt 18/12: một nút "Học bài tiếp", web tự chọn bài; giữ luật hộp cũ (học mới chỉ lấy từ chưa vào hộp, game ôn chỉ lấy từ đã vào hộp); không xóa gì.
- **`b3b5e07`:**
  - **Bốn tầng** (`VOCAB_TIERS`, `vocabTierOf`, `vocabPathStats` trong `js/core.js`):
    - 1 Nền (NGSL), 2 Học thuật (NAWL), 3 20 chủ đề IELTS, 4 Cụm theo chức năng.
    - Xếp theo danh sách từ, không theo album. Server gửi `path` = `{ngsl, nawl, ielts, func}` trong `/api/wordlists` (`pathWordSets`).
    - Từ IT luôn là tầng -1 (khu Sự nghiệp). Từ không thuộc tầng nào là Kho (0).
    - Tầng đang mở là tầng thấp nhất còn từ chờ học hoặc còn album chưa nhập.
    - Số đo trên dữ liệu thật lúc làm: tầng 1 có 89 từ chờ hỏi nhanh và 490 đã biết; tầng 2 có 118 chờ học và 249 chưa nhập; IT có 330 chờ học; Kho có 631.
  - **Học bài tiếp** (`#/tu-vung/hoc-moi?album=__lo_trinh__`, khóa `C.VOCAB_PATH_KEY`):
    - `vocabPathPick`: khoảng 70% từ tầng đang mở, 30% từ của tuần (xen kẽ album `IELTS · <chủ đề tuần>` và `Cụm chức năng · <chức năng tuần>`), thiếu thì bù từ của tuần rồi tới tầng sau. Từ "Chọn học" đi trước.
    - Tầng 1 chỉ lấy từ đã qua Hỏi nhanh (có `qc`).
    - Chủ đề tuần theo `ieltsWeekTopic`; cụm chức năng xoay vòng theo tuần (`vocabPathWeek`).
    - `preparePathLesson` nhập trước album tuần chưa đủ và album kế của tầng mở khi tầng đó thiếu từ (`vocabPathImports`).
    - Mỗi bài 10 từ, hoặc tới 12 nếu hạn mức hôm nay còn (`pathLessonSize`, dùng chung cho thẻ lộ trình, màn chuẩn bị và lúc bắt đầu).
    - Luồng 4 bước cũ giữ nguyên. Xong bài có nút "Học bài tiếp" và link "Đặt câu với cụm vừa học" sang `#/ielts/viet-cau?cum=<cụm>` (nguồn `lo-trinh`).
    - Bước học từ mới trong kế hoạch ngày IELTS và thẻ "Hôm nay ở đây" mở thẳng lộ trình.
  - **Hỏi nhanh tầng 1** (`#/tu-vung/hoi-nhanh`, `viewVocabQuick`): mỗi lần một từ, phím 1 "Chưa biết" (`markQuickUnknown` ghi `qc`), phím 2 "Biết rồi" (`markWordKnown`, hộp 4). Đang hỏi dở mà đã có từ "Chưa biết" thì có thể vào học ngay.
  - **Tầng 4 tự soạn** `data/wordlists/function-phrases.json`:
    - 40 cụm, 10 cụm cho mỗi chức năng: tả xu hướng, so sánh, nêu quan điểm, nguyên nhân và kết quả.
    - Mỗi cụm có nghĩa, dạng dùng, lưu ý, ví dụ Anh/Việt viết mới và nơi dùng (T1, T2, S).
    - Server dựng album `Cụm chức năng · …` (nhóm `Cụm theo chức năng`, `buildFuncAlbums`); nhập vào sổ là `kind: 'phrase'` mang sẵn nghĩa, dạng dùng và ví dụ.
    - `check-content` kiểm đủ trường, đúng chức năng, không trùng cụm, câu ví dụ chứa cụm.
  - **Trang Từ vựng khu IELTS:** tab "Học từ mới" là thẻ lộ trình; album cũ nằm trong ô gập "Kho mở rộng" (giao diện cũ, học lúc nào cũng được, không tính vào lộ trình). Game ôn vẫn dùng phạm vi `all`.
  - **Từ vựng IT sang khu Sự nghiệp:**
    - Mục "Từ vựng IT" mở `#/tu-vung?scope=tech`, có badge số từ IT đến hạn.
    - `routeSpace` đưa `scope=tech`, `album=__tech__` và album `Phỏng vấn IT…` về khu Sự nghiệp.
    - Các link quay lại dùng `vocabHome()` theo khu đang mở.
  - **Test:** `tests/vocab-path.test.js` (10 test).
- **Đã thử trên server tạm cổng 8802 (dữ liệu là bản sao `data/user`), AI thật:**
  - Thẻ lộ trình và Kho mở rộng.
  - Hỏi nhanh: 5 "Chưa biết", 1 "Biết rồi", lưu đúng `qc` và hộp 4.
  - Học bài tiếp: nhập album tuần `IELTS · Nghệ thuật` và `Cụm chức năng · So sánh`, học trọn 4 bước cụm "considerably higher than", ôn trộn lẫn, rồi tới màn xong.
  - Link sang Viết câu với đúng cụm.
  - Trang Từ vựng IT ở khu Sự nghiệp, nút "Ôn ngay" giữ `scope=tech`.
  - Khung điện thoại 375px, không tràn ngang.
- **Còn lại / lưu ý:**
  - Có sửa `server/wordlists.js`, nên 8777 phải chạy bản mới thì mới có lộ trình. Bản cũ chỉ báo "Server đang chạy bản cũ…".
  - Game ôn ở khu IELTS (phạm vi `all`) vẫn lấy cả từ IT đã học. Chưa tách phạm vi `ielts` riêng vì đụng bộ đệm câu AI và kế hoạch ngày.
  - Câu hỏi "điền cụm vào câu" do AI soạn cho cụm so sánh đôi khi có nhiều đáp án hợp ngữ pháp (lỗi có từ trước, ở prompt `word_learn`).
  - Đợt 4 (Nói, Nghe) chưa làm.

## Thiết kế lại IELTS, Đợt 4: Nói hằng ngày, giám khảo thử, chấm Speaking theo tầng, nghe chép và nhại theo, phát âm (2026-12-18)
- **Lý do:** đề xuất đã duyệt 18/12 đặt sàn mỗi ngày từ 01/01/2027: 15 phút nói có ghi âm (Part 1 + một Part 2) và 15 phút nghe chép hoặc nhại theo. Trước đợt này Speaking chỉ luyện từng Part lẻ, chấm trả về cả rổ nhận xét, còn Listening chỉ có đề Cambridge làm cả bài.
- **`0b59e9a`:**
  - **Buổi nói nhiều Part** (`ieltsSpeakingSession` nhận `blocks` và `kind`):
    - "Nói hằng ngày" (`#/ielts/speaking/hang-ngay`): Part 1 rồi Part 2.
    - "Giám khảo thử" (`#/ielts/speaking/thi-thu/lam`): Part 1–3, mỗi tuần một lần.
    - Mỗi Part có màn giám khảo dẫn vào ("Vào Part N", "Nghe lại giám khảo"). Soát lời cả buổi trên một màn.
    - Mỗi Part lưu thành một bài riêng có `sess`. Buổi lưu ở `S.ielts.sMocks` (`ieltsSMockAdd`).
    - Trang buổi `#/ielts/speaking/buoi/<id>` chấm lần lượt từng Part (`IE_S_QUEUE`, `ieGradeSeq`) và tự cập nhật khi chấm xong.
    - Khi đủ Part thì hiện band cả buổi: mỗi tiêu chí lấy trung bình các Part rồi làm tròn (`ieltsSMockResult`).
    - Buổi hằng ngày có nút "Nói thêm Part 3 cùng chủ đề".
  - **Chấm Speaking theo tầng** (prompt `grade_ielts_speaking` thêm `must_fix` và `upgrade`):
    - Tối đa 3 lỗi phải sửa, trích đúng câu đã nói; `validate` bỏ trích dẫn không có trong bản chép. Không tính phát âm, từ đệm hay tự sửa.
    - 1 câu nâng cấp lên band 7.5–8.
    - Tốc độ, số lần ngập ngừng và từ đệm đo từ bản ghi (`ieltsSpeechTotals`), so với 5 bài trước (`ieltsSpeechTrend`).
    - Phần còn lại thu gọn. Nói lại câu sửa dùng chung `ieMustFixSecHtml`, `ieWSRewrite` với Writing (khóa `sp:`) và vào hộp ôn câu viết lại.
    - Bài chấm trước đợt này vẫn hiện kiểu cũ.
  - **Nghe chép, nhại theo** (`#/ielts/nghe-chep`, mục bên trái "Nghe chép, nhại"):
    - Lấy file audio trong thư viện Cambridge/thư mục IELTS. File không chép vào repo; chỉ mốc câu và chữ lưu trong `S.ielts.nghe`.
    - "Chia câu tự động": giải mã ở trình duyệt về 16 kHz, cắt đoạn tối đa 110 giây ở chỗ lặng (`ieltsPickCuts`), Whisper chép kèm mốc từng từ, rồi gom thành câu (`ieltsSegmentWords`).
    - "Tự bấm mốc": nghe một lượt, bấm Enter ở cuối mỗi câu.
    - Bộ soát câu (`ngheEditor`): nghe, chỉnh đầu/cuối, gộp, xóa, Whisper chép lại câu.
    - Nghe chép: mỗi buổi 10 câu, Esc nghe lại, có tốc độ chậm 0,75. So từng từ (`ieltsDictDiff`): số viết chữ bằng số, chính tả Anh–Mỹ coi như nhau, sai chính tả vẫn tính sai.
    - Nhại theo: ghi âm, Whisper chép, so lời và độ dài với câu gốc; nút "Gốc rồi bạn".
    - Câu sai vào hộp ôn (`ngheReview`, `#/ielts/nghe-chep/on`); nhật ký ở `ngheLog`.
  - **Phát âm theo lỗi người Việt** (`#/ielts/phat-am`, link từ trang Speaking):
    - 83 câu tự soạn trong `data/ielts/pron-drills.json`: âm cuối, đuôi -s/-es, đuôi -ed, trọng âm, cặp âm dễ nhầm. Phiên âm IPA kiểu Anh.
    - Máy đọc rồi người học chọn: chọn từ, chọn cách đọc đuôi, hoặc chọn âm tiết nhấn. Sau đó hiện quy tắc và ví dụ.
    - "Nói thử": Whisper chép để gợi ý, không chấm phát âm.
    - Hộp ôn ở `pronReview`.
    - `check-content` kiểm đuôi -s/-ed đúng quy tắc, âm tiết ghép đúng từ, IPA có dấu nhấn.
  - **Kế hoạch ngày (từ 01/01/2027):**
    - `ielts_s` là "Nói hằng ngày" (2 phần, 15 phút). Thứ Bảy chưa thi thử tuần đó thì thành "Giám khảo thử" (3 phần, 20 phút).
    - Thêm `ielts_nghe` "Nghe chép hoặc nhại theo: 10 câu" (15 phút).
    - Số câu ôn nghe chép và phát âm tính vào bước ôn IELTS.
  - **Server:** `/api/speech/transcribe` nhận `engine: 'whisper'` để buộc Whisper, vì cần mốc thời gian từng từ.
  - **Test:** `tests/speaking-4a.test.js` (10 test) và `tests/nghe-phat-am.test.js` (8 test). Sửa theo hành vi mới ở `core`, `ielts` và `motorola-plan`.
- **Đã thử trên server tạm cổng 8803 (dữ liệu là bản sao `data/user`), AI thật:**
  - Nói hằng ngày Part 1 + 2, gõ lời ở bước soát vì micro bị chặn: chấm lần lượt 2 Part, band cả buổi 6.0, 3 lỗi phải sửa trích đúng câu, câu nâng cấp. Nộp 3 câu sửa: AI chấm 1/3 đúng và câu vào hộp ôn.
  - Chia câu tự động file thử 45 giây (tự tạo bằng giọng máy): ra 9 câu đúng mốc. Lưu rồi nghe chép: so từng từ đúng, "centre/center" tính đúng, "comunity" báo sai chính tả.
  - Tự bấm mốc 2 câu, Whisper chép 3 câu chưa có chữ.
  - Phát âm: luyện 12 câu trộn đủ 5 nhóm, luyện riêng nhóm trọng âm. Câu sai vào hộp 1.
  - Màn giám khảo thử có đủ Part 1–3.
  - Kế hoạch 04/01/2027 và 09/01/2027 (thứ Bảy) tính trên dữ liệu thật ra đúng các bước.
  - Không có lỗi console.
  - Lỗi tìm được và đã sửa: nút chọn phát âm cao cố định làm IPA tràn; hai câu chia tự động chồng mốc 0,1 giây; Nhại theo khóa nút ghi âm khi micro hỏng; mã nhóm lạ trong `?nhom=` báo nhầm "đã luyện hết".
- **Còn lại / lưu ý:**
  - Khung trình duyệt của Claude chặn micro, nên chưa thử ghi âm thật: nói, nhại theo, nói thử phát âm. Chỉ thử nhánh micro hỏng; Whisper đã thử qua đường chia câu.
  - Có sửa `server/server.js` và `server/prompts.js`, nên 8777 phải chạy bản mới thì mới chấm theo tầng và chia câu bằng Whisper được.
  - Nhại theo chỉ so từ và độ dài, không chấm ngữ điệu.
  - Bỏ hai mục không bắt buộc trong đề xuất: Kho ý Part 2 và luyện số, tên riêng, đánh vần.
  - Đợt 5 (Đọc, Thi thử) chưa làm.

## Thiết kế lại IELTS, Đợt 5: Luyện đọc, Thi thử 4 kỹ năng, band theo thời gian và báo cáo tuần (2026-12-18)
- **Lý do:** đề xuất đã duyệt 18/12 có Đợt 5 "Đọc, Thi thử": săn paraphrase, luyện tốc độ đọc, thi thử đủ 4 kỹ năng mỗi tháng (từ Q3 mỗi tuần), biểu đồ band kèm đường mốc quý, báo cáo tuần và tự chỉnh kế hoạch theo kỹ năng chậm mốc. Phiên đầu (tài khoản khác) làm xong phần logic và test rồi hết hạn mức; phiên sau làm giao diện, thử và commit.
- **Logic thuần (`js/core.js`, test ở `tests/doc-thi-thu.test.js`, 12 test):**
  - **Luyện đọc (5a):** `ieltsRSplit` tách câu (không cắt sau chữ viết tắt, chữ cái đầu tên), `ieltsRFromAI` kiểm bài AI soạn: tìm lại từng câu chứng cứ trong bài (`ieltsRFindSents`, chứa trọn hoặc trùng ≥ 75% số từ), câu "đoạn nào" phải có chứng cứ nằm đúng đoạn, cặp paraphrase phải có thật ở cả hai phía; câu hỏng thì bỏ, bài thiếu câu thì loại cả bài. `ieltsRHuntCheck` chấm vị trí (bấm đúng câu chứng cứ) và đáp án; `ieltsRRecordRun` lưu lượt, câu sai hoặc đúng mà sai chỗ vào hộp `rReview` (khóa `g:<bộ>:<câu>`, `h:<bộ>:<câu>`), dọn bộ cũ (giữ 12 bộ gần nhất, bộ còn câu ôn hộp ≤ 3, 3 bộ mới chưa làm). `ieltsRStats`: từ/phút, % ý chính, % đúng chỗ, % đáp án, giây mỗi câu, riêng Not Given chọn nhầm True/False.
  - **Thi thử (5b):** `fullMocks` `{ id, t, day, l, r, w1, w2, s }` ghép bài làm thật (đề L/R cả đề, Writing Task 1/2, buổi Giám khảo thử). `ieltsFMResult` tính band từng kỹ năng (Writing theo `ieltsWritingBand`) và overall; mở 7 ngày kể từ hôm bắt đầu; `ieltsFMDue` trước Q3 mỗi tháng một lần, sau mốc Q2 mỗi tuần.
  - **Band theo thời gian (5c):** `ieltsBandHistory` (Writing lấy Task 2, Speaking theo buổi), `ieltsExpectedBand` nối thẳng bài đầu vào → Q1 → Q2 → Q3, `ieltsSkillTrack` (band hiện tại = trung bình 3 bài gần nhất, làm tròn 0.5; chậm quá 0.5 band thì cảnh báo). `ieltsWeekReport` tính phút theo bước kế hoạch IELTS đã làm và số ngày đủ phần sàn (đích 960, tối thiểu 630 phút/tuần, chỉ từ tuần 04/01/2027); `ieltsWeekMoveHint` hụt hai tuần liền thì đề nghị dời mốc. `ieltsWeekFocus` chọn kỹ năng chậm mốc nhiều nhất (không có thì xa đích nhất), tính từ dữ liệu tới hết Chủ nhật tuần trước nên cả tuần không đổi.
  - **Kế hoạch ngày (từ 04/01/2027):** Chủ nhật đến lượt thi thử thì bước `ielts_tt` (4 kỹ năng, 175 phút) thay đề Cambridge, bài Writing và bài nói; viết câu và nghe chép vẫn giữ. Ngày làm đề Listening (hoặc cả tuần tập trung Reading) có thêm `ielts_doc` 20 phút. Tuần tập trung Listening/Reading thì đề chính là kỹ năng đó; Writing thì viết Task 2; Speaking thì nói đủ Part 1–3 (`#/ielts/speaking/hang-ngay?p3=1`).
- **Server:** prompt `ielts_r_set` (bài 550–700 từ, 5–7 đoạn, 4 câu ý chính, 5 câu True/False/Not Given, 3 câu "đoạn nào", mỗi câu có câu chứng cứ chép nguyên văn và cặp paraphrase), soạn sẵn trong kho với `tier: 'strong'` (kho trước đây luôn dùng model nhanh; giờ `produce` theo `spec.tier`). Cài đặt có thêm `ieltsReadyDate` (mốc nội bộ, mặc định 30/09/2027) để dời mốc khi hụt giờ.
- **Giao diện (`js/app.js`, `css/app.css`):**
  - **Luyện đọc `#/ielts/doc`** (mục bên trái "Luyện đọc"): số đo 5 lượt gần nhất, hộp ôn, lượt gần đây. Làm bài `#/ielts/doc/lam` ba chặng: đọc lướt có đồng hồ → bài gập lại, trả lời 4 câu ý chính → săn paraphrase: khung câu hỏi bên trái (dính khi cuộn, tự cuộn nếu dài), bài đọc bên phải bấm được từng câu; kiểm tra xong tô xanh câu chứng cứ, tô vàng cụm paraphrase, bảng "Câu hỏi nói / Bài viết" và lý do tiếng Việt. Kết quả `#/ielts/doc/ket-qua/<id>`, ôn `#/ielts/doc/on`. Câu ôn đọc tính vào bước Ôn tập IELTS.
  - **Thi thử `#/ielts/thi-thu`** (mục "Thi thử 4 kỹ năng"): bắt đầu lần thi, 5 ô (Listening, Reading, Writing Task 1, Task 2, Speaking Part 1–3) với band từng kỹ năng và overall. Bấm "Làm" ở ô nào thì ghi ý định vào `sessionStorage` (6 giờ); bài nộp xong ở luồng cũ tự gắn vào (`fmHook` ở chỗ lưu đề L/R cả đề, nộp Writing, nộp buổi Giám khảo thử). Bài làm ở chỗ khác sau lúc bắt đầu thì hiện thành nút gắn tay. Có lịch sử các lần thi.
  - **Tiến độ `#/tien-do`:** thêm "Band theo thời gian" (4 biểu đồ SVG tự vẽ: chấm band, nét đứt đường mốc, đường đích, vạch hôm nay; cảnh báo kỹ năng chậm mốc) và "Báo cáo tuần" (tuần trước và tuần này: phút từng ngày, ngày đủ sàn, kỹ năng tập trung, đề nghị dời mốc kèm link Cài đặt).
  - Trang Tổng quan IELTS có thêm thẻ Luyện đọc và Thi thử. `#/ielts/tiep-theo` dùng `ieltsMainSkill` để khớp kỹ năng tập trung của tuần.
- **Đã thử trên server tạm cổng 8804 (dữ liệu là bản sao `data/user`), AI thật:**
  - AI soạn một bài đọc thật bằng model mạnh ("Living Rafts of Moss…", 609 từ, 6 đoạn, đủ 4 câu ý chính và 8 câu săn). Câu chứng cứ và cặp paraphrase khớp bài.
  - Làm trọn một lượt: đọc lướt, ý chính, 8 câu săn (cố ý sai vài câu), kết quả lưu đúng, 8 câu vào hộp ôn. Lùi hạn trong bản sao rồi ôn đủ 8 câu.
  - Thi thử: bắt đầu lần thi, bấm "Làm" Writing Task 1 → AI soạn đề → nộp → bài tự gắn vào ô Task 1. Gắn tay một đề Listening cả đề (dữ liệu giả trong bản sao) → band L 7.0.
  - Tiến độ với dữ liệu giả trong bản sao: biểu đồ vẽ đúng, Reading chậm mốc 1.1 band hiện cảnh báo đỏ; báo cáo tuần tính đúng phút.
  - Không có lỗi console.
  - Lỗi tìm được và đã sửa: khung câu hỏi dính cao hơn màn hình làm nút "Xem kết quả" khuất không bấm được; band mốc lẻ (6.1) hiện thành "—"; nhãn "còn 6 ngày" ở hôm bắt đầu dễ hiểu nhầm, đổi thành "hạn dd/mm".
- **Còn lại / lưu ý:**
  - Có sửa `server/server.js` (kho theo `tier`, cài đặt `ieltsReadyDate`) và `server/prompts.js`, nên 8777 phải chạy bản mới thì mới có bài luyện đọc.
  - Bài đọc dùng model mạnh nên kho trống thì chờ khoảng 1–2 phút; kho giữ sẵn 2 bài.
  - Luyện đọc không lưu lượt đang làm dở: rời trang giữa chừng thì bài vẫn còn (chưa tính là đã làm) nhưng phải làm lại từ đầu.
  - Ô Speaking của thi thử chỉ nhận buổi "Giám khảo thử" (Part 1–3), không nhận Nói hằng ngày.

## Thiết kế lại IELTS, Đợt 6.0: rà nguồn mọi tài liệu học (2026-12-18)
- **Lý do:** người dùng chốt đề xuất Đợt 6 "Lộ trình sau thi thử" (7 điểm, theo phương án đề xuất) và yêu cầu mọi tài liệu học phải lấy từ nguồn uy tín, ý kiến cộng đồng nhiều nơi đồng ý, lọc seeding; thi thử phải giống thi thật. Đợt 6.0 làm trước: rà lại nội dung đã có.
- **Nguồn đã đối chiếu:** trang định dạng 4 kỹ năng của ielts.org, Writing band descriptors bản 05/2023 và Speaking band descriptors (PDF ielts.org), Cambridge English IELTS Academic FAQs, British Council (Reading, Matching headings, Matching features, overview Task 1, Speaking, idiom), IDP (dạng câu Reading, overview Task 1, chuẩn bị Speaking, điều nên tránh), Cambridge Grammar, Oxford Learner's Dictionaries, danh sách Oxford 3000/5000 và OPAL, Disney & Le (2024).
- **Nội dung (`data/ielts/*.json`, giữ mọi id):**
  - 17 bài học W/S, 19 chiến thuật L/R, 6 bài sổ lỗi, 5 nhóm phát âm có mảng `sources`. Khối "Nguồn đối chiếu" hiện ở cuối mỗi bài.
  - Sửa câu sai so với nguồn chính thức: Task 2 không bị trừ điểm vì ngắn mà là thiếu bằng chứng cho band cao; bỏ "260–300 chữ, dài hơn không được cộng"; band 7 TR theo bản 2023 ("main parts of the prompt"); Advantages/disadvantages vẫn cần quan điểm rõ; Speaking Part 2 có giấy bút ghi chú, giám khảo dừng ở 2 phút; Listening có khoảng 30 giây xem câu trước mỗi Part, 20–30 giây giữa Part 1–3, thi trên máy có 2 phút soát cuối; viết quá số từ mất điểm, từ có gạch nối tính một từ.
  - Bỏ câu không kiểm được: "dạng phổ biến nhất", "thường gặp ở Part/Passage X", "dễ lấy trọn điểm", chia giờ Reading 15–17/20/23 phút (đổi thành khoảng 20 phút mỗi bài), "đôi khi 1–2 câu đổi chỗ", "Không nói quá 30 giây", "idiom nhẹ".
- **Từ vựng (`data/wordlists/ielts-topics.json`):** bỏ trường `band` tự đặt. 86 từ có trong Oxford 5000 ghi `wordlist: "Oxford 5000"` và `cefr`, 1 từ trong OPAL, 153 từ chuyên đề để trống và xếp vào Kho mở rộng (album IELTS mang `pathWords`, `vocabTierOf` chỉ đưa từ có nguồn vào tầng 3, từ khác xếp theo chữ như mọi từ). 38 idiom có link mục từ Oxford, bỏ `use_vi`; bỏ "think outside the box" và "a feast for the eyes" vì không tra thấy trong Oxford. Giao diện ghi "Nhận ra khi nghe, đọc", không còn nhắc dùng idiom khi nói.
- **Chấm AI (`server/prompts.js`):** phần band descriptors của `grade_ielts_writing` và `grade_ielts_speaking` viết lại theo bản chính thức (band 5–8, "phải khớp đủ đặc điểm của band", không trừ TR chỉ vì ngắn, chữ chép từ đề không tính, cụm học thuộc dùng sai bị trừ LR). Speaking không gợi ý idiom trong `vocab` và `upgrades`.
- **Thư viện Cambridge (`js/core.js` `ieltsBookNum`, `ieltsBookUse`, `IELTS_FM_MIN_BOOK = 15`, `IELTS_PLAN_MIN_BOOK = 10`):** đọc số sách từ tên thư mục hoặc tên đề, gắn nhãn "Dùng thi thử / Luyện theo dạng / Sách cũ". Lần thi thử không nhận đề L/R từ sách dưới 15 (cả gắn tự động lẫn gợi ý gắn tay); đang thi thử thì nút làm đề sách cũ bị khóa.
- **Kiểm tra:** `scripts/check-content.js` báo lỗi khi bài thiếu `sources` hoặc nguồn ngoài `SOURCE_HOSTS`. Test mới trong `tests/ielts-vocab.test.js`, `tests/vocab-path.test.js`, `tests/ielts.test.js`.
- **Còn lại:** Đợt 6a (thi thử như thi thật trên máy: L → R → W liền nhau, audio nghe một lần, 2 phút soát, Writing một màn 60 phút), 6b (điểm yếu và lộ trình 4 tuần), 6c (theo band). Nội dung Sự nghiệp áp cùng luật nguồn sau IELTS. Có sửa `server/prompts.js`, `server/ielts-vocab.js`, `server/wordlists.js` nên 8777 phải chạy bản mới.

## Thiết kế lại IELTS, Đợt 6a: thi thử như thi trên máy (2026-12-18)
- **Lý do:** người dùng chốt Đợt 6 và yêu cầu thi thử "giống y lúc thi thật". IELTS giờ chỉ còn thi trên máy (hoặc máy + viết giấy), nên buổi thi làm theo cách thi trên máy. Nguồn: British Council, "IELTS on Paper vs Computer" (takeielts.britishcouncil.org): thi trên máy chỉ có 2 phút soát sau Listening, gõ đáp án trong lúc nghe, hết giờ tự đóng; Reading, Writing cùng thời lượng như thi giấy; có đồng hồ trên màn hình, đếm chữ Writing, tự kiểm chính tả.
- **Luồng (`js/app.js`, `#/ielts/thi-thu/...`):**
  - `kiem-tra`: chọn đề Cambridge 15 trở lên chưa làm (Listening có file nghe, Reading có PDF, ưu tiên cùng Test), mở thử từng file nghe để lấy độ dài, kiểm PDF, nút Thử loa, luật buổi thi kèm link nguồn. Đang dở đề luyện thì chặn, vì bước chấm dùng chung chỗ lưu `active`.
  - `lam`: Listening → Reading → Writing liền nhau, không nút tạm dừng. Đồng hồ theo giờ thật: rời trang hay tải lại vẫn chạy, mở lại thì audio phát tiếp đúng chỗ, phần nào quá giờ thì tự nộp đúng lúc hết giờ. Listening chỉ nộp được sau khi hết audio (file lỗi thì có nút kết thúc phần nghe), rồi 2 phút soát. Reading 60 phút. Writing một màn 60 phút cho cả hai Task, chuyển Task bằng hai nút, đếm chữ, tắt kiểm chính tả, tính giờ riêng từng Task. Sang Writing thì PDF mở tiếp từ trang Reading đang xem (đề Writing in ngay sau Passage 3).
  - `cham`: sau buổi thi, nhập đáp án in trong sách cho Listening, Reading (dùng lại màn chấm đề, bài tự gắn vào lần thi) và chép đề Writing trong sách, chọn dạng đề, ghi số liệu Task 1, rồi gửi AI chấm như bài Writing thường (vào Sổ lỗi, hộp ôn).
  - `ket-qua/<id>`: band từng kỹ năng so với lần trước, mốc lúc thi, mốc quý, đích (dòng đỏ khi chậm mốc quá 0.5 band); câu sai theo dạng và nguyên nhân; lỗi phải sửa và "Để lên band kế" của Writing; số đo Speaking. Danh sách các lần thi thử bấm vào được trang này.
  - Giám khảo thử Speaking: thử micro 3 giây trước khi vào; Part 2 hết 1 phút ghi chú thì tự ghi âm, nói tối đa 2 phút rồi tự dừng.
- **Lõi (`js/core.js`):** `state.ielts.fmRun` (buổi thi đang chạy hoặc chờ chấm), `IELTS_RT`, `ieltsRTPick`, `ieltsRTStart`, `ieltsRTDeadline`, `ieltsRTAudioPos`, `ieltsRTWTab`, `ieltsRTSubmit`, `ieltsRTAdvance`, `ieltsRTToGrade`, `ieltsRTWritingAtts`, `ieltsFMReport`. `ieltsFMResult.pending` giờ chỉ gồm Writing, Speaking (chờ AI); Listening, Reading dưới mốc band 5 (16 và 15 câu) hiện "— dưới mốc band 5", không còn kẹt ở "đang chấm".
- **Kiểm tra:** `tests/thi-that.test.js` (9 test), thêm test trong `tests/doc-thi-thu.test.js` và `tests/ielts.test.js`. Thử trên server tạm cổng 8806 với bản sao `data/user` và một "sách" giả (2 file nghe 20 giây, PDF 4 trang) trong thư mục tạm: đi hết chuẩn bị → Listening (tải lại giữa chừng nghe tiếp đúng chỗ, hết 2 phút soát tự nộp) → Reading → Writing (chuyển Task, tải lại vẫn giữ bài) → chấm L/R/W (AI thật) → kết quả.
  - Lỗi tìm được khi thử và đã sửa: `$()` chỉ trả một phần tử nên `inputs.forEach` lỗi làm phòng thi không có đồng hồ và nút nộp Listening bấm được sớm; chuyển Task Writing không lưu (gán `S.ielts.fmRun = C.ieltsRTWTab(fmRunNow(), ...)` rơi vào bản `S.ielts` cũ vì `fmRunNow()` gọi `ieltsState()` thay `S.ielts`, nên tính trước rồi mới gán), làm bài Task 2 ghi đè Task 1; chữ đồng hồ quá dài; thêm CSS cho các khối mới (`fm-*`).
- **Còn lại / lưu ý:**
  - Không sửa `server/`, nên 8777 chỉ cần F5 cho Đợt 6a (nhưng vẫn phải chạy bản mới vì Đợt 6.0 có sửa server).
  - Dữ liệu thật chưa có đề nào trong Thư viện Cambridge: phải đặt sách vào `data/user/ielts/` (hoặc chỉ `cambridgeDir`) và cấu hình đề Cambridge 15 trở lên thì mới bắt đầu được buổi thi.
  - Chưa thử ghi âm thật cho bước thử micro (micro bị chặn trong khung trình duyệt của Claude) và chưa thử với file nghe Cambridge thật dài 30 phút.
  - Tiếp theo: Đợt 6b (3 điểm yếu bằng luật, lộ trình 4 tuần, bước "Sửa điểm yếu"), 6c (gửi band hiện tại vào prompt chấm, luyện đọc theo dạng yếu).

## Thiết kế lại IELTS, Đợt 6b: điểm yếu và lộ trình sau thi thử (2026-12-18)
- **Lý do:** phần thứ hai của đề xuất Đợt 6 đã chốt 18/12 (điểm 1, 2, 3 theo phương án đề xuất). Thi thử xong web chỉ ra tối đa 3 điểm yếu bằng luật cố định, không dùng AI, soạn lộ trình tới lần thi sau và đổi kế hoạch ngày theo lộ trình khi người học bấm "Áp dụng lộ trình".
- **Điểm xuất phát của mốc quý (điểm 1, `ieltsBaseline`):** lần thi thử đủ 4 kỹ năng đầu tiên. Chưa có lần nào đủ 4 thì mỗi kỹ năng lấy band của lần thi thử đầu tiên có kỹ năng đó; kỹ năng chưa thi thử lần nào thì lấy bài có band đầu tiên (bài đầu vào như cũ). `ieltsFMReport`, `ieltsSkillTrack` và bảng ở trang Tiến độ (cột "Xuất phát") dùng điểm này. `ieltsDiagnostic` giữ nguyên cho các bước bài đầu vào.
- **Luật chọn điểm yếu (`ieltsWeaknesses`, hằng `IELTS_WK`):**
  - Thứ tự kỹ năng: chậm mốc nhiều nhất trước; không kỹ năng nào chậm thì còn xa đích nhất (Listening, Reading dưới mốc band 5 xếp xa nhất). Kỹ năng đã tới đích, chưa làm hoặc còn chờ chấm thì không xét, có ghi chú.
  - Listening, Reading: dạng câu có tỉ lệ sai cao nhất, tính đề thi thử cộng các bài luyện 4 tuần trước, chỉ xét dạng có từ 4 câu trở lên. Đề chưa ghi dạng câu thì báo là chưa tìm được.
  - Writing: tiêu chí thấp nhất (Task 2 tính gấp đôi Task 1); Speaking: tiêu chí thấp nhất của buổi Giám khảo thử. Bằng nhau thì tiêu chí có nhóm lỗi lặp nhiều hơn trong Sổ lỗi (bảng nhóm lỗi → LR/GRA `IELTS_ERR_CRIT` theo band descriptors 05/2023).
  - Lấy xoay vòng theo thứ tự kỹ năng, tối đa 3 mục, một kỹ năng tối đa 2. Mỗi mục có lý do bằng số (câu sai trong đề và khi luyện, nguyên nhân ghi nhiều nhất, band từng Task, nhóm lỗi đang lặp, ngập ngừng mỗi phút so với 5 bài trước, thời gian nói Part 2) và link bài có sẵn: chiến thuật L/R, bài học W/S, bài Sổ lỗi, Luyện đọc, Nghe chép, Phát âm, Từ vựng. Không có bài phù hợp thì nói thẳng.
- **Lộ trình (`ieltsRoadmapDraft`, `ieltsRoadmapApply`, `ieltsRoadmapToggle`, `ieltsRoadmapNow`, `ieltsRoadmapProgress`):**
  - Trước 30/06/2027 (thi thử mỗi tháng) dài 4 tuần: học lại (đọc bài, làm lại câu sai, viết/nói lại bài thi thử) → luyện đúng dạng → có giờ (cộng ôn câu sai mới) → kiểm tra mỗi điểm yếu một bài. Từ sau đó (thi mỗi tuần) chỉ 1 tuần luyện đúng dạng có giờ.
  - Mỗi tuần khoảng 6 việc chia đều cho các điểm yếu, xoay vòng. Việc Reading/Listening gợi ý Passage/Part có dạng đó trong đề đã chấm (`ieltsTypePlaces`, mở thẳng nếu đề có trong Thư viện) và nhắc dùng Cambridge 10–14 để luyện theo dạng.
  - `state.ielts.roadmaps` lưu bản đã áp dụng (mới nhất ở cuối). Áp dụng lại cho cùng lần thi thử thay bản cũ, giữ việc đã xong, ngày bắt đầu và mốc tính tiến bộ (`since`). Tiến bộ chỉ đếm bài làm sau lúc áp dụng.
- **Kế hoạch ngày (`dailyPlan`, điểm 3):** có lộ trình đang chạy và còn việc tới hạn (tuần hiện tại hoặc trước đó) thì có bước `ielts_yeu` "Sửa điểm yếu" (15–30 phút, một việc mỗi ngày) và bỏ phần kỹ năng tập trung của tuần (đề chính theo luân phiên, không thêm luyện đọc vì tập trung Reading, không ép Task 2, không thêm Part 3). Việc là bài Writing (`replacesW`) thì thay luôn bước Writing của ngày. Phần sàn giữ nguyên. Hết việc tới hạn, xong hết, quá 4 tuần hoặc chưa thi thử thì về kỹ năng tập trung như Đợt 5. Ngày thi thử không có bước này.
- **Giao diện (`js/app.js`, `css/app.css` khối "Đợt 6b"):**
  - Trang kết quả thi thử: mục "N việc ưu tiên tới lần thi sau" (ô "Giữ" để bỏ mục, bản xem trước lộ trình theo tuần, nút "Áp dụng lộ trình"; đã áp dụng thì hiện ngày và nút "Áp dụng lại" khi đổi lựa chọn). Áp dụng xong tính lại kế hoạch hôm nay (`upgradeDayPlan`, giữ tiến độ).
  - `#/ielts/lo-trinh` (`viewIeltsRoadmap`; tên `viewRoadmap` đã dùng cho trang lộ trình 6 track `#/lo-trinh`): việc hôm nay với nút "Làm ngay", "Xong việc này", điểm yếu với số lúc thi thử và từ khi áp dụng, danh sách việc từng tuần đánh dấu được. Đánh dấu một việc bất kỳ tính cho bước "Sửa điểm yếu" hôm nay. Nộp bài Writing đúng việc lộ trình giao (`ieltsRoadmapWritingMatch`) thì tự đánh dấu xong.
  - Menu bên có mục "Lộ trình sau thi thử" khi đã áp dụng; trang Tiến độ có thẻ lộ trình ngay dưới biểu đồ band.
- **Kiểm tra:** `tests/diem-yeu.test.js` (8 test), `tests/ielts.test.js` thêm `roadmaps: []`. Thử trên server tạm cổng 8806 với bản sao `data/user` (lần thi thử giả: Listening 6.0, Reading 6.0, Writing 5.5, Speaking 5.5): ra 3 điểm yếu (Listening Multiple choice, Reading Matching headings, Writing CC), bỏ chọn một mục, áp dụng, đánh dấu việc, áp dụng lại giữ việc đã xong, trang Tiến độ hiện thẻ, không lỗi console.
  - Lỗi tìm được khi thử và đã sửa: trùng tên hàm `viewRoadmap` với trang lộ trình 6 track (khai báo sau thắng nên `#/ielts/lo-trinh` mở nhầm trang); "từ khi áp dụng" đếm luôn bài của chính lần thi thử khi áp dụng cùng ngày; Writing "Lúc thi thử —" vì band tiêu chí là trung bình có trọng số, đổi sang ghi band từng Task.
- **Còn lại / lưu ý:**
  - Không sửa `server/`, nên 8777 chỉ cần F5 cho Đợt 6b (vẫn phải chạy bản mới vì Đợt 6.0 có sửa server).
  - Bước "Sửa điểm yếu" chưa thấy được trên dữ liệu thật hôm nay vì kế hoạch IELTS đang tạm dừng cho đợt Endava và chưa có lần thi thử; phần này kiểm bằng test.
  - Tiếp theo: Đợt 6c (gửi band hiện tại vào prompt chấm Writing, Speaking; luyện đọc theo dạng yếu: Matching headings, Summary completion, Multiple choice).

## Thiết kế lại IELTS, Đợt 6c: theo band (2026-12-18)
- **Lý do:** phần cuối của đề xuất Đợt 6 đã chốt 18/12 ("Lời khuyên nhắm band kế tiếp của bạn, không nhắm thẳng 7.5" và điểm 5 "Luyện đọc theo dạng yếu", chọn phương án có).
- **Chấm Writing, Speaking nhắm band kế tiếp:**
  - `ieltsCoachLevel(ielts, skill, beforeT)` lấy band gần nhất của kỹ năng giống cột "Gần nhất" ở trang Tiến độ (trung bình 3 band gần nhất trước bài đang chấm, làm tròn 0.5; Writing chỉ tính Task 2). `ieltsAim(level)` kiểm và tính mức nhắm: band + 0.5 đến band + 1, tối đa 9. Chưa có band nào thì không gửi, AI chấm như trước (nhắm 7.5–8).
  - `ieltsGrade` (js/app.js) gửi `level` vào `grade_ielts_writing` và `grade_ielts_speaking` (server/prompts.js). Yêu cầu chấm ghi band gần nhất, dặn AI cho band theo descriptors như không biết band đó (phần mô tả band không đổi, test so từng chữ). Chỉ đổi mức của "Để lên band kế", gợi ý nâng cấp, bài viết lại Writing, câu trả lời mẫu và câu nâng cấp Speaking.
  - Kết quả chấm lưu `aim` (`{band, lo, hi, n}`). Trang kết quả ghi "Lời khuyên nhắm band X, bước kế tiếp từ band gần nhất của bạn (Y)", nhãn "Bài tham khảo band X", "Câu trả lời band X từ ý của bạn", "Người nói band X sẽ nói". Bài chấm trước Đợt 6c không có `aim` thì vẫn ghi 7.5–8.
  - Viết câu với cụm mới (`grade_ielts_sentences`) chưa đổi, câu nâng cấp vẫn ở band 7–8.
- **Luyện đọc theo dạng yếu:**
  - Bài AI soạn có thêm 3 loại bài riêng một dạng câu (`IELTS_R_FOCUS`, mã trùng mã dạng Reading trong `IELTS_TYPES`): Matching headings (mỗi đoạn một câu, danh sách tiêu đề có 2–3 tiêu đề nhiễu, xáo theo băm chữ và đánh số La Mã, câu chứng cứ là câu mang ý chính phải nằm đúng đoạn), Summary completion (đoạn tóm tắt 5 chỗ trống, gõ không quá hai từ lấy trong bài, đáp án phải nằm trong câu chứng cứ, quá số từ là sai như phòng thi), Multiple choice (4 câu chi tiết, 4 phương án). Vẫn có 4 câu ý chính ở chặng 2. Câu nào không kiểm được thì bỏ; dưới 4 câu (Multiple choice dưới 3) thì bỏ cả bài.
  - `ieltsRFromAI(raw, focus)`, `ieltsRHuntCheck` chấm theo dạng, `ieltsRGapOk`, lượt luyện ghi `focus`, số đo và nhãn câu ôn theo dạng.
  - Kho `ielts_r_set` trên server lấy và soạn theo `type` (như đề Writing theo dạng); bài thường không lấy nhầm bài theo dạng.
  - Dạng mặc định: `ieltsRFocusPlan` lấy điểm yếu Reading của lộ trình đang chạy (dạng nào ít lượt hơn từ lúc áp dụng thì ra trước). Trang `#/ielts/doc` có hàng chọn dạng (đánh dấu "điểm yếu"), đường dẫn `#/ielts/doc/lam?dang=headings|summary|mcq` (để trống là bài thường).
  - Lộ trình: điểm yếu Reading thuộc 3 dạng thì tuần 1–2 xen việc "Luyện đọc dạng X: 1 bài AI soạn" (20 phút, `docFocus`) với đề Cambridge; làm xong bài đúng dạng thì web tự đánh dấu việc đó (`rmAutoDoc`). Link điểm yếu trỏ thẳng bài đúng dạng. Bước kế hoạch `ielts_doc` (ngày làm đề Listening) cũng ra bài đúng dạng.
  - Lộ trình áp dụng trước Đợt 6c không tự có việc luyện đọc mới: bấm "Áp dụng lại" ở trang kết quả thi thử thì có (việc đã xong vẫn giữ).
- **Kiểm tra:** `tests/doc-theo-dang.test.js` (6 test), thêm 1 test trong `tests/diem-yeu.test.js`. Thử trên server tạm cổng 8806 với bản sao `data/user`, AI thật: soạn được cả 3 dạng (Matching headings 6 câu 9 tiêu đề, Summary 5 chỗ trống, Multiple choice 4 câu); làm trọn bài Matching headings và Summary tới trang kết quả, thử Multiple choice; gõ đáp án Summary rồi Enter, gõ quá hai từ bị tính sai; chấm 1 bài Writing Task 2 với band gần nhất 5.5 thì kết quả nhắm 6.0–6.5, lời khuyên chỉ vào chỗ cụ thể trong bài. Không có lỗi JS.
  - Lỗi tìm được khi thử và đã sửa: câu hỏi Summary lặp lại ngay dưới đoạn tóm tắt; khi gõ quá số từ chưa nói rõ vì sao sai.
- **Còn lại / lưu ý:**
  - Có sửa `server/prompts.js` và `server/server.js`, nên 8777 phải chạy bản mới mới có chấm theo band và bài đọc theo dạng.
  - Mỗi dạng bài đọc là một lượt AI model mạnh (khoảng 1–3 phút); kho giữ sẵn 1 bài cho mỗi dạng đã từng mở.
  - Chưa thử màn Ôn câu sai cho 3 dạng mới trên trình duyệt (câu sai chỉ tới hạn từ hôm sau); màn ôn dùng chung khung câu với lượt làm bài.

## Khởi động IELTS bắt đầu sớm một ngày (2026-12-18 tối)
- **Lý do:** tối 18/12 trang Kế hoạch IELTS trống, vì đợt Endava vòng 2 (17–21/12, `data/motorola-plan.json`) tạm ngưng IELTS và hai tuần khởi động lúc đó mới bắt đầu từ 19/12. Người học xin có kế hoạch IELTS ngay tối nay.
- **Đã sửa:** `IELTS_WARMUP.start` đổi từ `2026-12-19` thành `2026-12-18` (js/core.js), câu "hai tuần khởi động (18–31/12)" ở trang Tiến độ. Ngày khởi động có bước "Bài đầu vào" kể cả khi đợt tập trung phỏng vấn đang tạm ngưng IELTS, nên tối 18/12 có "Bài đầu vào: Writing Task 2" (50 phút). Các bước Endava, ôn từ IT, Ôn tập, khóa luận giữ nguyên. Kế hoạch đã lưu của hôm nay tự thêm bước khi tải lại trang (`ensureDay` thấy thiếu bước IELTS).
- **Test:** thêm test ngày 18/12 có đợt tập trung tạm ngưng IELTS trong `tests/ielts.test.js`; test "giai đoạn tập trung" trong `tests/motorola-plan.test.js` nay chờ 18/12 không có Ngữ pháp mà có bài đầu vào. Thử trên server tạm cổng 8807 với bản sao `data/user`: trang Kế hoạch IELTS hiện 1 bước, khoảng 50 phút.
- Chỉ sửa js/, 8777 chỉ cần F5.

## Sửa 2 lỗi phiên "Codex IELTS review" tái hiện được (2026-12-18 tối)
- **Lọc trùng đề AI theo nội dung**: trước đây kho đề IELTS (`ielts_w1`, `ielts_w2`, `ielts_s_set`, `ielts_r_set`) lọc trùng theo nhãn `topic`. Cùng một đề Task 2 mà đổi nhãn thì lọt qua, còn hai đề khác nhau cùng nhãn thì bị loại mất một.
  - Giờ `Core.ieltsBufKey` lấy khóa từ nội dung đã chuẩn hóa: câu hỏi Task 2, đề Task 1, thẻ Part 2, đoạn đầu bài đọc (`paras` đã lưu, hoặc `paragraphs` thô).
  - `Core.dedupeByKey` lọc lúc nạp kho và lúc thêm đề mới.
  - `buffer.recentKeys[kind]` nhớ khóa của 300 đề gần nhất, kể cả đề đã lấy ra khỏi kho.
  - Làm lại đề cũ từ lịch sử không bị ảnh hưởng.
  - Test ở `tests/ielts-buf.test.js`.
- **Giải thích ngữ pháp chỉ hiện bản IELTS**:
  - Bản lưu cũ chỉ có `toeic_usage_vi`, ví dụ theo ngữ cảnh công sở. Cả 5 bản trong cache của người học là loại này.
  - Giờ khu IELTS không hiện các bản đó. Thay vào là thẻ "Bản giải thích đã lưu là bản soạn thời ôn TOEIC" kèm nút "Soạn bản IELTS".
  - `grammar_explain` và `grammar-cache.js` chỉ nhận `ielts_usage_vi`.
  - Khi ghi bản IELTS, bản TOEIC cũ được giữ trong `toeic_legacy`, soạn lại nhiều lần vẫn còn.
  - Nhãn "Ví dụ ngữ cảnh công sở" đổi thành "Ví dụ IELTS Academic".
- Phiên review đã rút lại hai mục khác vì chưa chứng minh là lỗi, nên không sửa: S2 (cách ước tính band từ bài luyện) và S4 (thống kê Thư viện).
- Có sửa `server/`, nên server cổng 8777 phải khởi động lại (tắt rồi bấm `start.bat`) mới áp dụng; riêng giao diện thì F5.

## Đợt 7: học được tài liệu đã tải về `data/user/ielts`, không làm trùng (2026-12-18 đêm → 19/12)

**Lý do.** Người học bảo "vận dụng những cái mà con codex tải về … để lấy các thứ đó ra học được, tránh trùng". Codex đã tải vào `data/user/ielts`:
- Cambridge 10–21 Academic, mỗi Test có `Test N - Listening|Reading|Writing va Speaking.pdf`;
- mỗi quyển có `Dap an - Listening va Reading.pdf`, `Transcript.pdf`, `Bai mau Writing.pdf`, audio `Test N Part K.mp3` (Cam 20/21 chỉ có `Test N Full.mp3`) và `Nguon va huong dan.txt` ghi trang đáp án;
- sách học C1, tài liệu ielts.org, bài mẫu chính thức của Cambridge English/IDP, các nguồn nghe.

Commit: `6bd4d27`, `c1c6c94`, `3940be7` và các commit sau.

**Thư viện tự nhận đề.**
- Quét thư mục: `server/cambridge.js` nâng `MAX_FILES` từ 600 lên 5000 (trước đó cắt mất nhiều file) và đọc `Nguon*.txt` ở gốc mỗi quyển.
- `ieltsAutoLibrary` tạo mục "Cambridge NN Test N" (`auto: true`) gồm: PDF đề, audio từng Part, `keyPdf` + `keyPage`, `printTest` (Cam 12 file Test 1–4 là Test 5–8 bản in), `wsPdf`, `transcriptPdf`, `samplePdf`.
- Mục người học tự cấu hình không bị ghi đè, chỉ được điền thêm file còn thiếu. Bấm "Sửa" một mục tự nhận thì nó thành mục tự cấu hình.
- Trang gọi `ieltsScan()` (nhớ 1 phút), không quét mỗi lần chuyển trang.
- So đề theo `ieltsCanonTest` ("reading:cam14-t1"), nên tên khác nhau của cùng một Test vẫn tính là một.

**Làm đề Listening/Reading (`#/ielts/lam/<kỹ năng>`).**
- Thứ tự trên trang:
  - "Bài đầu vào": một đề trọn ở quyển mới nhất của sách luyện (`ieltsBaselinePick`), chỉ hiện khi chưa có lượt nào.
  - "Luyện Part/Passage tiếp theo" (`ieltsPracticeQueue`): đi từ Cambridge 10, mỗi phần chỉ đưa một lần.
  - Từng quyển, từng Test, chip phần đã làm.
  - "Để dành thi thử" (Cambridge 15+, hỏi lại trước khi dùng để luyện).
  - "Đề khác".
- Lượt làm lưu `section` (Part/Passage nào). Tiêu đề và lịch sử ghi "· Passage 1".

**Màn chấm.**
- "Mở trang đáp án" mở đúng trang. Nút "AI đọc đáp án" gọi `POST /api/ielts/book-read`: server chép PDF vào `agy-cwd` dưới tên `sach-<hex>.pdf`, chạy prompt `ielts_book_key` (Gemini qua agy, `serverOnly`), xóa file tạm.
- Kết quả lưu `data/user/ielts-book-keys.json`. Chỉ điền câu của phần đang chấm, kèm lời dặn soát lại với trang sách.
- Thử Cam 10 Test 1 Reading: khớp 40/40 với ảnh trang đáp án.
- Trang kết quả mở transcript và đề trong sách.

**Chấm đáp án.** `ieltsKeyAlts`: "/" thay một từ như cách ghi của Cambridge, nên "4/four sides" nhận cả "4 sides" lẫn "four sides". Vẫn nhận cách tách cả cụm ("south east/SE").

**Nghe chép.**
- Audio đề Cambridge chưa làm như đề thì phải bấm "Vẫn chép" và xác nhận. Đề 15+ ghi "để dành thi thử".
- Audio đề mẫu chính thức có link về bài chiến thuật.
- Nguồn nghe tự do lên đầu danh sách.

**Đề trong sách cho Writing/Speaking.**
- Danh sách lấy từ `ieltsBookWSList`. Writing 15+ giữ cho thi thử tới khi Reading cùng Test đã làm; Test đã dùng trong thi thử tính là đã viết.
- AI đọc đề và câu hỏi từ bản scan (prompt `ielts_book_ws`, cache `data/user/ielts-book-ws.json`). Thử Cam 10 Test 1 đúng cả W1 (số liệu biểu đồ), W2, S1–S3.
- Bài lưu `bookRef`. Hình Task 1 mở cạnh khung viết. Bài đã chấm có link "Bài mẫu Cambridge của đề này".
- Thi thử: nút "AI đọc đề trong sách" ở màn chấm Writing. Phần Writing của buổi thi mở `wsPdf` nếu có. Trang kiểm tra trước giờ thi quét thư mục trước.

**Bài mẫu chính thức.**
- `ieltsOfficialSamples` khớp file trong `Tai lieu chinh chu/<Cambridge|IDP|British Council|ielts>` và `Tai lieu ielts.org` theo tên file:
  - vào 19 bài chiến thuật L/R (thứ tự: đề, audio, transcript, đáp án);
  - vào trang Writing: bài mẫu có nhận xét giám khảo, band descriptors, đề mẫu;
  - vào trang Speaking: Part 1–3 có ghi âm và transcript.
- Đánh dấu đã làm đề mẫu: `state.ielts.offDone`. Danh sách chiến thuật ghi "đề mẫu x/y".

**Tủ sách (`#/ielts/sach`, menu "Tủ sách").**
- `ieltsShelf` xếp sách theo mảng, mỗi cuốn có vai trò: Học chính / Chọn một / Học sau / Khi cần / Tra cứu, để khỏi học trùng.
- Mở PDF trong trang. "Đang đọc tới trang" lưu ở `state.ielts.shelf`.
- PDF Collins Listening trên máy là ấn bản 1 (2011), audio Collins tải được là ấn bản 2: bài nghe của sách chưa làm được.

**Script làm tiếp.**
- `scripts/lam-tiep.ps1` cho Claude (Opus) hoặc Codex làm lần lượt hàng việc `docs/viec-lam-tiep.md` / `docs/viec-codex.md`.
- Hết lượt dùng thì tự chờ tới giờ reset. Dừng khi hết việc, có file `data/user/lam-tiep/STOP`, hoặc 3 vòng không tiến.
- Script không tự nới quyền: dùng `-PermissionMode` và `-CodexSandbox`.

**Kiểm tra.**
- `tests/ielts-kho-de.test.js` (12 test), thêm test ở `tests/ielts.test.js`, `tests/prompts.test.js`, `tests/thi-that.test.js`.
- Thử trên server tạm cổng 8808, bản sao `data/user`, thư mục sách thật: làm Passage 1 tới trang kết quả, AI đọc đáp án và đề Writing thật, Tủ sách, bài chiến thuật, Nghe chép, Speaking.
- 8777 đã khởi động lại bằng mã mới hai lần ngày 19/12 (lần cuối PID 31684), cả hai lần AI không có việc chạy.

**Đề ngoài bộ Cambridge đánh số (`de.json`)** (commit `625798a`, `18ba7f1`).
- `de.json` đặt ở gốc thư mục sách. Server đọc ở `server/cambridge.js`, tối đa 128 KB; file hỏng thì trang Thư viện báo lỗi.
- Core xử lý:
  - `ieltsManifestTests(books)` chỉ nhận file có thật trong lần quét, không nhận tên giống bộ Cambridge đánh số.
  - Trả về `tests` (Listening/Reading) và `ws` (Writing/Speaking, mã riêng như `og-t1`).
  - Đề có `secPages` để mở đúng trang Passage, `skipSecs` cho phần sách thiếu, `transcriptPage`.
- Đã khai trong `data/user/ielts/Sach hoc IELTS va C1/de.json`:
  - The Official Cambridge Guide to IELTS, Practice Test 1–8:
    - Listening: audio DVD `Cam39`–`Cam70`, Test t Section s là track 38 + 4(t−1) + s. Track 1–38 nhỏ hơn 1 MB vì là bài kỹ năng.
    - Reading: PDF thiếu trang in 255–258 nên Test 6 Passage 2 ghi "thiếu".
    - Writing/Speaking.
  - IELTS Trainer 2 Academic, Practice Test 3–6: Reading và Writing/Speaking. Máy chưa có audio Trainer 2.
- Kho luyện hiện có 95 Passage Reading và 112 Part Listening. Writing/Speaking có 32 đề trong sách để luyện.
- Trang trong `de.json` dò bằng lớp chữ và ảnh trang của bản scan.

**PDF quá lớn cho AI.** File hơn 20 MB thì `server/pdf-trang.js` gọi `server/pdf_trang.py` (Python + PyMuPDF có sẵn trên máy) để cắt 4 trang quanh trang đã khai rồi mới đưa AI đọc. Không cắt được mà file hơn 45 MB thì báo rõ. Kết quả thử:
- Official Guide Test 6 Passage 3: AI đọc đáp án khớp 14/14 câu.
- Official Guide Test 1 Writing/Speaking: AI đọc khớp đề.

**Bài mẫu trùng.**
- Server gắn `fp` cho file giống nhau từng byte (chỉ băm file trùng kích thước, có nhớ).
- Bài chiến thuật chỉ đưa một bản: ưu tiên chỗ khớp đúng dạng câu, rồi tới Cambridge English. Đánh dấu đã làm ở bản nào cũng tính chung.
- Nghe chép ẩn audio trùng. Có 17 cặp trùng giữa Cambridge English và IDP; C1 Advanced giảm từ 24 xuống 12 audio.

**Lỗi bản đáp án.**
- Màn chấm liệt kê những câu AI chưa đọc được.
- Màn chấm hiện các dòng "Lưu ý đáp án Test N Reading: ..." ghi trong file ghi chú nguồn của quyển (`ieltsKeyNotes`).
- Đã ghi lỗi của Cam 20 Test 3 Reading: bản gõ lại thiếu câu 27, câu 28 ghi hai lần.

**Bài hướng dẫn trong sách** (commit `95d4dc7`, `e7af386`).
- `de.json` có thêm `guide` (`sid`, tên bài, file, trang) và `guideAudio`.
- Đã khai 30 mục bài kỹ năng của Official Guide, theo mục "In this unit you will practise" của từng unit:
  - 18 mục Listening/Reading, gắn vào 16 bài chiến thuật;
  - 12 mục Writing/Speaking, gắn vào 12 bài học.
- Trang bài chiến thuật và bài học có khối "Bài hướng dẫn trong sách" (`ieGuideHtml`).
  - Bài Listening chọn được track DVD 1–38 theo số in cạnh ký hiệu ▶ trong sách.
  - Bài Speaking ghi rõ sách dùng video trên DVD, máy chưa có video.
- Tủ sách:
  - bỏ chương mẫu miễn phí khi máy đã có cả cuốn (Complete IELTS);
  - sách khai `de.json` ghi số đề đã vào kho luyện (commit `d07c3b7`).

**Dạng câu theo đoạn do AI đọc từ trang đề** (commit `3865ba6`, `2ade474`).
- Task `ielts_book_types` chỉ nhận mã dạng của `IELTS_TYPES`. `/api/ielts/book-read` có thêm kind `types`, cache ở `data/user/ielts-book-types.json` theo mã chuẩn của đề. Sách lớn thì cắt các trang đề (`ieltsTypesPages`).
- Màn chấm điền sẵn dạng câu, nên bảng "Dạng câu hay sai" và mục Ôn tập có dạng mà người học không phải gõ.
  - Bấm "AI đọc đáp án" thì AI đọc luôn dạng câu.
  - Không ghi đè dạng người học đã chọn.
- Trang bài chiến thuật có khối "Luyện dạng này bằng đề trong sách" (`ieltsTypeQueue`). Khối liệt kê Part/Passage của kho luyện có câu dạng đó, phần chưa làm đứng trước. Có nút cho AI đọc dạng câu của các đề còn thiếu.
- Đã đối chiếu kết quả AI với trang sách và khớp hết:
  - Official Guide Test 6 Reading (theo lớp chữ PDF);
  - Cambridge 10 Test 1 Reading câu 22–26 (xem ảnh trang);
  - Cambridge 15 Test 2 Listening câu 15–20 (xem ảnh trang).
- Trang kết quả L/R có bảng "Theo dạng câu" (`ieltsAttemptTypeStats`): số câu đúng trên tổng của từng dạng, dạng sai nhiều đứng trước, kèm link sang bài chiến thuật.
- 19/12 sáng: đã cho AI đọc dạng câu của 60 đề trong kho luyện trên 8777 (32 Reading, 28 Listening).
- Lúc đọc, AI báo Cam 10 Test 3 Reading chỉ có 36/40 câu. Tui soát ranh giới mọi file Cambridge 10–21 bằng ảnh trang và tìm ra hai chỗ cắt file sai trong bản tải về. Đã chuyển trang về đúng file, bản gốc giữ ở `data/user/ielts-phoi-hop/ban-goc-truoc-sua/`:
  - Cam 10 Test 3: trang Reading câu 1–4 nằm cuối file Listening.
  - Cam 19 Test 2: trang Listening Part 4 nằm đầu file Reading.

**Còn lại** (xem `docs/viec-lam-tiep.md`):
- Chưa chạy trọn một buổi thi thử với audio phát thật trên trình duyệt.
- Cần người học quyết:
  - ~~Liều lượng "1 đề mỗi ngày" hay "3 Passage mỗi tuần".~~ **Đã chốt 19/12:** người dùng giao Claude tự quyết. Kết quả là hạn mức tuần chia đều theo kho luyện, ghi ở mục "Liều Listening/Reading theo tuần" ngay dưới.
  - ~~Có cho Cambridge 15–17 vào kho luyện, chỉ giữ 18–21 cho thi thử, không.~~ **Đã chốt 19/12: giữ nguyên.**
    - Cam 10–14, Official Guide và Trainer 2 để luyện. Cam 15–21 (28 đề) để thi thử.
    - Lý do: kế hoạch cần 20 buổi thi thử tới 30/09/2027 (6 buổi mỗi tháng một lần + 14 buổi mỗi tuần một lần), thêm khoảng 6–8 buổi tới ngày thi thật. 28 đề vừa đủ, không dư.

## Liều Listening/Reading theo tuần (19/12/2026)
Người dùng giao Claude tự quyết nhịp Listening/Reading cho năm 2027.

**Lý do đổi:** kế hoạch cũ giao mỗi ngày một đề trọn. Kho luyện có 112 Part Listening và 95 Passage Reading, tức khoảng 28 đề mỗi kỹ năng, nên chỉ đủ khoảng 9 tuần (hết vào tháng 3/2027). Sau đó trang làm bài chỉ còn đề để dành thi thử.

**Cách chia mới (`C.ieltsLRDose`, `C.ieltsLRDoseText` trong `js/core.js`):**
- Số Part/Passage còn lại lúc đầu tuần được chia đều cho các tuần tới mốc nội bộ 30/09/2027. Qua mốc này thì chia tới ngày thi.
- Tuần sau mốc Q2 (từ 01/07) tính nửa phần, vì thi thử mỗi tuần đã có một đề trọn mỗi kỹ năng.
- Tuần đầu bắt đầu thứ Sáu 01/01/2027 nên chỉ tính 3/7.
- Hạn mức làm tròn lên, tối đa 6 phần một tuần. Kỹ năng tập trung của tuần được thêm 1 phần.
- Chỉ tính phần làm lần đầu của đề luyện. Làm lại phần cũ hay làm đề thi thử không trừ hạn mức.
- Hạn mức tính lại mỗi thứ Hai. Tuần nào bỏ lỡ, hoặc có thêm sách (ví dụ Collins), thì tuần sau tự chia lại, không dồn nợ.
- Với kho hiện tại, tuần đầu ra 4 Part Listening và 3 Passage Reading, mỗi ngày một phần.

**Mỗi ngày:**
- Một Part (20 phút: nghe một lần, rồi nghe lại chỗ sai, dò audioscript) hoặc một Passage (30 phút). Phần còn lại của tuần chia đều cho các ngày còn lại, làm tròn, nên ngày bỏ lỡ thì phần dư dồn về cuối tuần.
- Khi hai kỹ năng còn số phần bằng nhau thì chúng xen kẽ.
- Ngày đã đủ hạn mức thì không có phần sách, chỉ có Luyện đọc AI. Ngày Listening cũng có Luyện đọc.
- Thư viện chưa có đề luyện nào thì giữ bước cũ "làm 1 đề Listening hoặc Reading".

**Giao diện:**
- Làm trọn một đề thì bước kế hoạch được tính đủ số phần của đề đó.
- Từ 01/01/2027, trang `#/ielts/lam/<kỹ năng>` hiện dòng hạn mức tuần dưới "Luyện Part/Passage tiếp theo".

**Kiểm tra:** test ở `tests/ielts-kho-de.test.js`. Thử trên cổng 8808 bằng bản sao dữ liệu, giả ngày 05/01/2027: bước kế hoạch ra "IELTS Listening: làm … Part trong sách", kèm phần tiếp theo và hạn mức tuần.

## Đưa tài liệu Codex tải 19/12 vào web (2026-12-19 trưa)
Codex tải thêm sách luyện, audio và vài file bổ sung vào `data/user/ielts`. Mọi cấu hình nằm trong `data/user/ielts/Sach hoc IELTS va C1/de.json` (gitignore). Bản trước khi sửa lưu ở scratchpad phiên này.

**Đề vào kho luyện (không đụng Cambridge 15–21 để dành thi thử):**
- IELTS Trainer 2, Listening Practice Test 3–6:
  - Trang đề 105/124/143/162, mỗi Part một trang riêng.
  - Track 18–33 trong `Tai lieu bo sung/IELTS Trainer 2 Academic - Audio`.
  - Đáp án trang 211/216/222/227.
- Collins Listening for IELTS (ấn bản 1, 2011), đề thực hành Unit 12:
  - Audio đúng ấn bản. Mỗi Section ghép từ track CD2 (33+34, 35+36, 37+38, 39) bằng ffmpeg chép luồng, không mã hóa lại, để vào thư mục `Practice test - ghep theo Section`.
  - Đáp án trang 144, audioscript từ trang 131.
- Official Guide Test 6 Reading:
  - File sách thiếu trang in 255–258. Passage 2 giờ mở bản dàn trang lại `Tai lieu bo sung/Bo sung 19-12/Official Guide - Test 6 Reading Passage 2 - Australias Lost Giants.pdf`.
  - Đáp án vẫn theo trang 390 của sách.
  - Đề này không có nút "Cả đề" vì hai file khác nhau.
- Kho luyện bây giờ có 132 Part Listening và 96 Passage Reading. Tuần 04/01/2027 (tuần tập trung Listening) ra hạn mức 6 Part Listening và 3 Passage Reading.

**Bài hướng dẫn trong sách (bài chiến thuật L/R, bài học W/S, trang Phát âm):**
- Collins Listening for IELTS: 11 unit, 29 dòng. Audio CD1, CD2.
- Complete IELTS Bands 6.5–7.5: 8 unit, 54 dòng.
  - Có audio Student Book CD1, CD2.
  - Bản trên máy không có đáp án, nên đề thực hành cuối sách không đưa vào kho.
- Mindset for IELTS Level 3: 8 unit, 49 dòng.
  - Gắn theo khung "In this unit you will learn how to" ở trang đầu mỗi phần (trang PDF = trang in + 2).
  - Audio nằm rải ở ba thư mục `Mindset 3 - ...`, tên file hai kiểu (`MindsetIELTS_L3_07`, `track-09`). Web hiện chung là "Track 07".
- English Pronunciation in Use Advanced: 19 dòng, gắn vào các nhóm của trang `#/ielts/phat-am`:
  - âm cuối, -s, -ed: unit 8, 9, 26, 29, E2;
  - trọng âm: unit 10–14, 16, 23, E3;
  - cặp âm: E1 và unit 5.
  - Mã track in trong sách (A26…) trùng tên file CD-A…CD-E. Mỗi dòng chọn sẵn track đầu unit, đọc từ ảnh trang.
- Trang bài chiến thuật nhóm các dòng theo sách, mỗi sách một mục gập lại, mở sẵn sách đầu. Complete và Mindset cùng trình độ, Tủ sách ghi "chọn một cuốn".

**Định dạng `de.json` mới (`C.ieltsManifestTests`, có test trong `tests/ielts-kho-de.test.js`):**
- `tests[].secPdfs`: mảng theo từng phần; phần nào có file riêng thì mở file đó.
  - Bắt buộc có `secPages`. Trang mặc định là 1.
  - Phần này không tính vào trang AI đọc dạng câu (`ieltsTypesPages`).
- `guide[].audioDir`: thư mục hoặc mảng thư mục; chỉ lấy file nằm ngay trong đó, xếp theo số track.
- `guide[].track`: track chọn sẵn, ví dụ `"A26"` hoặc `"Track 07"`. Không khớp file nào thì báo lỗi.
- Mã `p-<nhóm>` gắn vào nhóm của trang Phát âm, ví dụ `p-cuoi`, `p-nhan`.
- `C.ieltsTrackLabel` đổi tên file thành nhãn track.

**Tủ sách và ghi chú:**
- Tủ sách ghi rõ:
  - bài mẫu Writing Cam 20 của Mike Wattie và bài nói mẫu IELTSMaterial chỉ để tham khảo;
  - giải thích Cam 20 Test 3 Passage 3 chỉ mở sau khi đã thi thử đề đó;
  - thư mục Cambridge 1–9 không vào kế hoạch.
- Ghi chú nguồn Cam 20 ghi câu 27 A, 28 C theo giải thích cộng đồng IELTSLogic, vẫn dặn đối chiếu sách in.

**Lỗi sửa trong lúc rà:**
- Ở màn chấm một phần nằm trong file bổ sung, nút "AI đọc dạng câu" gửi nhầm file bổ sung với trang của sách gốc. Giờ nút luôn đọc file sách.
- Trên trang Phát âm, id các dòng sách bị trùng giữa các nhóm. Đã thêm mã nhóm vào id.

**Còn lại:**
- Dạng câu 14–26 của Official Guide Test 6 (Passage 2 nằm ở file bổ sung) chưa có trong cache. Khi chấm phần này thì chọn dạng bằng tay.
- Dạng câu (Helium XHigh, 19/12 09:41–10:02):
  - Đọc được 48 đề, đề nào cũng 40/40 trừ OG Test 6 Reading. Gồm cả Trainer 2 Listening và Reading Test 3–6.
  - Sau đó tài khoản hết lượt. Còn OG Listening Test 5–8 và đề Collins.
  - Chạy lại `node scripts/doc-dang-cau.js` khi AI còn lượt.

**Máy và tiến trình:**
- Tiến trình mở từ Claude nằm trong job object của Claude, nên Claude tắt thì chúng có thể chết theo (có lẽ là vụ 8777 tắt lúc 07:15).
- 8777 bây giờ được bật qua WMI (`Invoke-CimMethod Win32_Process Create`), chạy ngoài job đó.
- `scripts/canh-tat-may.ps1` canh phiên Claude:
  - Kích hoạt khi transcript đứng yên quá `-IdleMinutes` phút, hoặc có file `data/user/lam-tiep/XONG`, và người dùng không đụng máy 10 phút.
  - Khi đó script tắt Claude rồi cho máy ngủ.
  - Muốn hủy thì tạo file `data/user/lam-tiep/STOP-CANH`. Log ở `data/user/lam-tiep/canh-tat-may.log`.

## Đề Writing/Speaking lấy trong sách trước, từ vựng không còn bị gác (2026-12-19 tối)

Người dùng hỏi sao bấm bước Writing trong kế hoạch lại phải chờ AI soạn đề, và sao sổ có cả nghìn từ mà mở ra thấy rất ít.

**Đề W/S trong sách trước** (`b3c0340`):
- Bước kế hoạch (bài đầu vào, bài hằng ngày, lộ trình sau thi thử, nút luyện ở trang bài học) trước đây gắn cứng `nguon=ai`. Giờ dùng `C.ieltsWSPlanHref(kind, unit, { de, type })`, ra `…&nguon=sach&de=tiep` hoặc `de=dau-vao`.
- Trang đề trong sách (`ieltsWritingBookForm` / `ieltsSpeakingBookForm`) thấy `de=` thì tự mở đề:
  - `dau-vao` qua `C.ieltsBookWSPick`: quyển Cambridge luyện mới nhất, tức 14 Test 1, giống bài đầu vào L/R;
  - `tiep`: đề kế tiếp như cũ (Cambridge 10 lên, rồi Trainer, Official Guide; Writing có lọc theo dạng bài).
- Hết đề phù hợp thì báo và chuyển sang `nguon=ai`.
- Nháp Writing do AI soạn mà chưa bấm tính giờ, chưa viết chữ nào (`ieltsWDraftDisposable`) thì nhường cho đề sách.
- Trang Speaking ghi tên sách ở dòng đầu (`bookName`).
- AI đọc mỗi đề trong sách một lần (20–90 giây) rồi lưu ở `data/user/ielts-book-ws.json`. Đã chép sẵn 3 đề đọc trên bản thử vào file này ở dữ liệu thật: Cambridge 10 Test 1, Official Guide Test 1, Cambridge 14 Test 1.

**Từ vựng** (`5cf109b`):
- Đợt tập trung Endava (`motorola-plan.json`, `focus.vocabTech`, 17–21/12) làm bước ôn của kế hoạch chỉ đếm từ Phỏng vấn IT. Trang Từ vựng khu IELTS vì thế chỉ giao "ôn 36 từ", trong khi 1.258 từ phổ thông đến hạn.
- Giờ bước `review` (kind `vocab`, khu IELTS) đếm từ không phải IT. Từ IT có bước riêng `review-it` (kind `vocab_it`, nhóm job, khu Sự nghiệp).
- Ôn trong bộ IT (`vocabScope` tech) thì `progress(vocabProgressKind())` cộng vào bước IT, còn lại cộng vào bước chung.
- `viewGame` mở link không ghi `scope` thì theo khu đang mở: khu IELTS dùng `all`, khu Sự nghiệp dùng `tech`. Trước đây phạm vi lưu từ lần ôn IT làm Lật thẻ ở khu IELTS vẫn chỉ ra từ IT.

**Mở lại học từ IELTS mới trước 21/12** (người dùng chốt "Mở lại ngay" tối 19/12):
- `data/motorola-plan.json`, `focus.pause`: đổi `new` thành `new-it`.
  - `new` vẫn nghĩa là dừng mọi từ mới.
  - `new-it` chỉ dừng bước học từ Phỏng vấn IT mới.
- Trong đợt tập trung, nếu không có bước từ IT mới thì có bước "Học N từ mới" của khu IELTS. Bước này tính trên từ không phải IT, theo lộ trình 4 tầng.
- Tối trước ngày 1 của đợt vẫn chỉ ôn.
- `PLAN_V` 6 → 7, để kế hoạch đã lưu của ngày 19/12 tự tính lại khi mở web và vẫn giữ tiến độ. Việc này cũng đổi bước "Bài đầu vào Writing" đã lưu từ sáng: trước trỏ tới đề AI (`nguon=ai`), giờ trỏ tới đề sách.
- Trên dữ liệu thật ngày 19/12, khu IELTS có "Ôn 334 từ đến hạn" và "Học 7 từ mới", khu Sự nghiệp có "Ôn 36 từ IT đến hạn". Ôn chiếm 51 trong 60 phút dành cho từ vựng nên chỉ còn chỗ cho 7 từ mới.

## Lộ trình từ vựng thêm tầng 5 (phrasal verb) và tầng 6 (từ B2–C1) (2026-12-19 tối)

Người dùng hỏi sao không đưa khoảng 15.000 từ chưa nhập vào kế hoạch, rồi chốt thêm tầng mới và hỏi phrasal verb ở đâu.

**Vì sao không nhập hết:**
- 60 phút từ vựng mỗi ngày chỉ đủ khoảng 24 từ mới; 15.000 từ thì cần khoảng 53 từ mỗi ngày.
- Khoảng 9.200 từ không có nhãn CEFR (album tần suất tới hạng 15.000). TSL và BSL là danh sách cho TOEIC và công sở. C2 nằm ngoài đích 7.5.

**Tầng 5 · Phrasal verb:**
- Nguồn:
  - PHaVE List (Garnier & Schmitt 2015): 150 phrasal verb, 288 nghĩa có tỉ lệ và câu ví dụ.
  - EVP B2–C1 (mục `phrasal verb`): 307 phrasal verb gộp theo dạng. 230 cái chưa có trong PHaVE được thêm sau 150 cái của PHaVE.
- Bản chữ `phave-list.txt` rút từ PDF bằng PyMuPDF.
- `scripts/build-phrasal-verbs.js` dùng `server/phrasal-verbs.js` để dựng `data/user/wordlists/phrasal-verb-albums.json`. File này không lên git, vì bản quyền thuộc nguồn.
- Có 16 album `Phrasal verb · …` (nhóm `Phrasal verb`, `kind: 'pv'`).
- Mục nhập sổ mang `senses` (`{ def, pct }`), `pattern`, `cefr` và câu ví dụ PHaVE.
- `server/prompts.js` (`word_learn`) có khối PHRASAL VERBS: `meaning_vi` lấy 1–2 nghĩa đầu của `senses`, ghi rõ có tách được hay không, và từ đơn trang trọng tương đương.
- Thẻ lật hiện "Nghĩa hay gặp (PHaVE List)" (`pvSensesHtml`).

**Tầng 6 · Từ B2–C1:**
- Nguồn là album đề tài (CEFR-J, Oxford 5000, Octanove; mức của album là mức cao nhất giữa các nguồn). `path.cefr` = `{ từ: B1 | B2 | C1 }`, bỏ C2.
- Từ B1 phải qua Hỏi nhanh (`vocabNeedsQuick`), và chỉ được hỏi khi đã tới tầng 6.
- Thứ tự trong bài: B1 đã hỏi nhanh, rồi B2, rồi C1.
- `vocabPathImports`:
  - nhập album B2 trước, C1 sau (`vocabCefrAlbums`);
  - hết từ B1 chờ hỏi thì nhập thêm một album B1;
  - Hỏi nhanh tầng 6 tự nhập album B1 khi trong sổ đã hết từ B1.
- Số "chưa nhập" của tầng 5–6 không tính từ thuộc tầng thấp hơn. Tầng 2–4 giữ cách đếm cũ.

**Số trên dữ liệu thật 19/12:**
- Tầng 5 còn 374 phrasal verb.
- Tầng 6 còn 3.483 từ B2–C1: 1.705 B2 và 1.432 C1 chưa nhập, 346 từ đã có trong sổ. Thêm 715 từ B1 chờ hỏi nhanh.
- Kho mở rộng còn 157 từ chờ học.
- Cả lộ trình khoảng 5.100 mục, tức khoảng 18 mục mỗi ngày tới mốc 30/09/2027.

**Cần khởi động lại 8777** vì có sửa `server/wordlists.js` và `server/prompts.js`.

**Chưa thử được:** AI soạn thẻ phrasal verb, vì tài khoản Antigravity hết lượt lúc thử (19/12 tối). Prompt đã có test.

## Đưa sách trong Tủ sách vào chỗ học theo unit (2026-12-19 đêm)

Người dùng hỏi: "các cuốn sách ở mục tủ sách đưa vào học hết chưa hay đang để chưng". Trước đợt này, 10 cuốn dưới đây chỉ mở PDF ra đọc được.

**Đã gắn (10 cuốn, 472 unit):**

| Sách | Unit | Hiện ở đâu |
|---|---|---|
| Cambridge Grammar for IELTS | 25 | chủ điểm ngữ pháp |
| Advanced Grammar in Use | 105 | chủ điểm ngữ pháp (18 unit không có chủ điểm tương ứng, chỉ ở Tủ sách) |
| Cambridge Vocabulary for IELTS Advanced | 25 | chủ đề IELTS, bài chiến thuật và bài học |
| English Vocabulary in Use Advanced | 101 | chủ đề IELTS, bài học; có album từ |
| English Collocations in Use Advanced | 60 | chủ đề IELTS, bài học; có album từ |
| English Idioms in Use Advanced | 60 | chủ đề IELTS; có album idiom |
| English Phrasal Verbs in Use Advanced | 60 | chủ đề IELTS; có album, nhập vào tầng 5 |
| Collins Reading, Speaking, Writing | 12 mỗi cuốn | bài chiến thuật Reading, bài học Speaking/Writing, chủ đề IELTS |

110/133 chủ điểm ngữ pháp có ít nhất một unit.

**Cách làm:**
- `server/book-units.js`: bảng unit (tên, số trang in, độ lệch trang PDF, mã chỗ học `sid`). Không có nội dung sách.
- `/api/ielts/library` trả thêm `bookUnits`: server ghép bảng unit với PDF có trên máy. Không ghi gì vào `de.json`.
- `ieGuideHtml` (khối "Bài hướng dẫn trong sách") gộp mục `guide` của `de.json` với unit sách. Mã mới: `g-<chủ điểm ngữ pháp>`, `v-<chủ đề IELTS>`, `v-pv` (tầng phrasal verb).
- Tủ sách: mở một cuốn thì có danh sách unit, `?f=<pdf>&u=<n>` mở đúng unit, kèm đường sang chỗ học tương ứng.
- Hộp ôn: làm bài tập trong sách, chấm bằng đáp án cuối sách, chọn "Đúng gần hết / Sai vài câu / Sai nhiều". Lưu ở `state.ielts.units['<sách>:<unit>']` theo `srsRecord`; chọn lại trong ngày là sửa, không lên hộp hai lần. Phần Ôn tập ở đầu Tủ sách.
- `scripts/build-book-units.js`: tách mục từ theo unit từ chỉ mục cuối bốn cuốn "in Use", ghi `data/user/wordlists/book-unit-albums.json` (281 album, nhóm `Sách từ vựng (in Use)`). Cần Python và PyMuPDF ở lần chạy đầu; chữ rút ra lưu ở `data/user/import/book-index/`. Không lên git.
- Mục có "/" trong sách ("catch up on/with sth") vào sổ ở một dạng duy nhất, dạng đầy đủ giữ ở `pattern`, để game không chấm sai.
- Thẻ phrasal verb lấy từ sách ghi nguồn nghĩa là sách, không ghi EVP.

**Album sách không tự vào lộ trình từ vựng.** Người học bấm "Học từ của unit" thì mới nhập; từ đã có trong sổ thì bỏ qua.

**Vẫn chỉ để tra cứu hoặc để dành:** Practical English Usage, Oxford Collocations Dictionary (sách tra cứu), đề mẫu C1 Advanced.

**Cần khởi động lại 8777**: có sửa `server/server.js`, `server/wordlists.js`, `server/prompts.js` (và cả đợt tầng 5–6 ở trên).

**Chưa thử được:** AI soạn thẻ cho từ lấy từ sách. Server thử không gọi AI để khỏi tốn lượt Gemini.

## Thi thử riêng từng kỹ năng (2026-12-19 đêm)

Người dùng làm xong 40 câu Listening mà chưa nộp được (nút khóa tới khi audio hết), và phải thi liền cả Reading, Writing mới tới bước chấm. Chốt sửa bốn ý:

- **Chọn phần thi:** trang chuẩn bị có "Cả buổi / Chỉ Listening / Chỉ Reading / Chỉ Writing" (`#/ielts/thi-thu/kiem-tra?phan=l|r|w`), trang Thi thử có nút "Thi riêng" ở từng kỹ năng. Giờ và luật như buổi đầy đủ, kết quả gộp vào cùng lần thi thử (hạn 7 ngày).
- **Dừng giữa chừng:** nút "Nộp rồi dừng" (phần đang làm đã có câu trả lời) hoặc "Dừng, chấm Listening" (phần đang làm còn trống). Phần sau để hôm khác (`ieltsRTStop`).
- **Nộp Listening sớm:** nút nộp luôn mở; audio chưa hết thì hỏi lại và báo còn bao nhiêu phút chưa phát.
- **Phần để trống không thành 0 điểm:** hết giờ tự nộp mà chưa điền gì thì phần đó bị bỏ khỏi buổi thi, lần thi thử vẫn ghi là chưa làm (`ieltsRTTrim`, gọi ở trang Thi thử, trang chuẩn bị và trang chấm).

**Chọn đề:** lần thi thử đã có bài của Test nào thì phần làm sau mặc định lấy đúng Test đó (`ieltsRTPick(ielts, fm)`, `ieltsRTPickW`). Đề Writing của Test đã thi Reading mà chưa thi Writing vẫn để dành cho thi thử; trước đây bị tính là đã viết.

**Đã thử** trên bản sao dữ liệu thật (cổng 8809): dừng ở Reading trống rồi chấm Listening, thi riêng Listening, Reading, Writing, nộp Listening sớm, bỏ đi 5 giờ để hết giờ, khổ 375 px. Chưa thử AI đọc đề và chấm Writing (server thử không gọi AI); phần đó không đổi.

Chỉ sửa `js/`, bấm F5 là có, không cần khởi động lại 8777.

## Tự chấm khi nộp Listening, Reading (2026-12-19 đêm)

Người dùng nộp Listening xong mà không thấy điểm, vì web còn chờ họ tự chép đáp án trong sách. Giờ nộp là có điểm:

- **Tự đọc, tự chấm:** web gọi `POST /api/ielts/book-read` (kind `key`) cho trang đáp án của đề rồi chấm. Mỗi đề tốn một lượt AI, lần sau dùng bản đã lưu ở `data/user/ielts-book-keys.json`. Đề đã chấm trước đây thì dùng đáp án đã nhớ, không gọi AI. Áp dụng cho buổi thi thử (`fmAutoGrade` ở trang chấm) và đề làm lẻ, cả đề hoặc một Part (`ieltsRenderKey`).
- **Chỉ chấm khi đủ đáp án** của mọi câu trong phần đó (`ieltsKeyPart`). Thiếu câu, hết lượt AI hoặc đề không có file đáp án thì hiện lý do và form nhập tay như cũ. Đang chờ mà gõ vào ô đáp án thì web thôi tự chấm.
- **Soát lại:** lượt chấm bằng đáp án AI đọc có `keyBy: 'ai'`, trang điểm nhắc so với trang sách. Mọi lượt đều có mục "Sửa đáp án rồi chấm lại" (`ieltsRegrade`): giữ nguyên nhân của câu vẫn sai, câu thành đúng thì rời hộp ôn, đáp án đã sửa được nhớ cho lần sau.
- **Hai câu "in either order"** cùng ghi B/D: mỗi chữ tính một lần, ghi B cả hai câu chỉ được một điểm (sửa trong `ieltsGrade`).
- **Thi cả buổi:** nộp phần nào chấm ngay phần đó (xem mục 20/12 bên dưới).
- **Dạng câu:** trang điểm có nút "AI đọc dạng câu" khi bài chưa ghi dạng; điểm giữ nguyên, chỉ thêm thống kê.
- `server/ai.js`: không thấy `agy` thì việc người học đang chờ báo lỗi ngay. Trước đây từ lần thứ hai trở đi nó nằm chờ mãi.

**Đã thử** trên bản sao dữ liệu thật (cổng 8809) với đáp án có sẵn trong bộ nhớ: thi thử một phần và nhiều phần, đề lẻ, một Part, đáp án thiếu câu, AI hỏng, tự gõ lúc đang chờ, sửa đáp án rồi chấm lại, khổ điện thoại 375 px.

**Chưa thử được:** AI đọc trang đáp án thật. Gọi thử một lượt lúc 22:50 thì Antigravity báo hết lượt.

Phần giao diện chỉ cần F5. Riêng sửa trong `server/ai.js` có sau lần khởi động lại 8777 kế tiếp.

## Nộp phần nào vào Lịch sử ngay phần đó (2026-12-20 sáng)

Người dùng hỏi "ko lưu lịch sử à?": Listening đã nộp có lưu trong buổi thi đang chạy (`fmRun`), nhưng trang Lịch sử chỉ hiện bài đã chấm, mà chấm thì phải đợi hết buổi.

- **Chấm nền từng phần:** nộp Listening là web chấm và ghi Lịch sử ngay trong lúc làm Reading (`fmCatchUp`, `ieltsRTSubmitted`). Tắt web giữa chừng thì lần mở sau web tự nộp phần quá giờ, bỏ phần để trống, rồi chấm phần đã nộp.
- **Bài chưa có điểm vẫn hiện trong Lịch sử** (`iePendingRows`): giờ nộp, số câu đã điền, lý do chưa chấm. Gồm cả đề lẻ đang làm và bài Writing của buổi thi còn chờ điền đề.
- **Lịch sử có thêm mục "Thi thử 4 kỹ năng".**
- **Ngày của bài là ngày nộp,** không phải ngày chấm.
- Nút và câu hỏi trong phòng thi nói đúng tình trạng: phần đã chấm thì dừng hay bỏ buổi thi cũng không mất.

**Đã thử** trên bản sao dữ liệu thật (cổng 8809): mở web sau khi bỏ buổi thi qua đêm, AI không đọc được đáp án, chấm nền trong lúc đang gõ Reading (không mất chữ, không mất con trỏ), khổ 375 px.

Chỉ sửa `js/`, F5 là đủ.

## Lộ trình sau thi thử chạy ngay, luyện đúng Part yếu (2026-12-20 sáng)

Người dùng hỏi "bạn có dựa vào điểm thi thử của tôi mà soạn kế hoạch học chưa": chưa. Bài Listening 26/40 không có dạng câu nên web không tìm được điểm yếu, và kế hoạch ngày chỉ nhận lộ trình từ 01/01/2027. Họ chốt "Đưa vào luôn".

- **Chấm xong tự đọc dạng câu** (`ieReadTypes`, `ieAutoTypes`): mỗi đề tốn thêm một lượt AI rồi nhớ ở `data/user/ielts-book-types.json`. Chạy nền, điểm không đổi. Đọc hỏng thì trang điểm ghi lý do và có nút Thử lại; trong lần mở web đó không tự đọc lại. Mở trang điểm hay trang kết quả thi thử của bài cũ chưa có dạng câu cũng tự đọc.
- **Lộ trình vào kế hoạch ngày ngay khi bấm Áp dụng**, kể cả trong hai tuần khởi động và đợt phỏng vấn đang gác IELTS: mỗi ngày một việc 15–20 phút, thêm bên cạnh bài đầu vào. Chưa bấm Áp dụng thì kế hoạch như cũ.
- **Luyện đúng Part/Passage sai nhiều nhất** (`ieltsTypeWeakSecs`): phần có từ 4 câu dạng đó và tỉ lệ sai từ mức chung của dạng trở lên, xoay vòng giữa các phần. Dạng chỉ nằm trong một phần thì không chỉ định.
- **"Làm ngay" mở thẳng phần chưa làm** có dạng đó trong kho luyện: `#/ielts/lam/<kỹ năng>?dang=<dạng>&phan=<số>` (`ieltsTypePick`). Thay cho `ieltsTypePlaces` (chỉ liệt kê đề đã chấm).
- **Chấm xong một Part đúng dạng thì việc đó tự xong** (`ieltsRoadmapLrTask`, `rmAutoLr`). Đề của lần thi thử không tính là bài luyện.
- **Làm thêm kỹ năng khác của lần thi thử** thì điểm yếu mới tìm ra mặc định được giữ, trang kết quả nhắc bấm Áp dụng lại; việc đã xong không mất.

**Đã thử** trên bản sao dữ liệu thật (cổng 8809, AI tắt): AI đọc hỏng, có dạng câu thì ra hai điểm yếu (điền từ sai 12/26, trắc nghiệm sai 2/8), áp dụng, bước "Sửa điểm yếu" trong kế hoạch 20/12, mở Part 2 chưa làm, chấm rồi tự đánh dấu.

Chỉ sửa `js/`, F5 là đủ.

## Luyện 4 kỹ năng theo kiểu YouPass (2026-12-20, commit f68443b)

Người dùng gửi file `IELTS-7.5-8.0-Claude.md` và nhờ "nghiên cứu, lên kế hoạch và trực tiếp triển khai" một web tự học IELTS 7.5–8.0, lấy YouPass làm mẫu. Họ muốn biến lỗi hay lặp thành bài luyện mới, dùng thử được ngay với nội dung tự soạn, và mọi điểm ước lượng phải ghi rõ. Kế hoạch ở `docs/ke-hoach-luyen-4-ky-nang.md`, bản mẫu giao diện ở `docs/mau-giao-dien-4-ky-nang.html`. Phiên đầu dừng vì hết lượt dùng lúc đang viết giao diện; phiên sau làm nốt.

**Cấu trúc code**
- Logic thuần trong `js/core.js` (khối "Đề tự soạn", "Vá lỗi hay lặp", "Trang kỹ năng", "Làm gì tiếp"), test ở `tests/luyen.test.js`.
- Giao diện trong `js/luyen.js`: `window.TramLuyen(K)` nhận các hàm dùng chung từ `app.js` qua cầu `LY()` (state, put, runAI, reviewSection, submitWriting…). Khối gắn vào trang khác đi qua `lyHtml(tên)`, có try/catch để lỗi trong khối không làm hỏng trang. CSS ở `css/luyen.css`, chỉ dùng biến màu trong `style.css` nên chế độ tối tự theo.
- Trạng thái mới trong `state.ielts`: `ownRuns`, `ownDraft`, `ownReview`, `fix`, `wGuide`, `sOne`. Bài Writing làm từ đề tự soạn có `own: <mã đề>`.

**Đường dẫn mới**
- `#/ielts/ky-nang/nghe|doc|viet|noi?tab=khoa|dang|nen|kho|chua`: 5 tab mỗi kỹ năng. Đầu trang có band gần nhất, mức tuần (gợi ý, không bắt buộc) và nút "Làm gì tiếp" (`ieltsSkillNext`).
- `#/ielts/de/lam/<đề>[?part=n]`, `#/ielts/de/ket-qua/<lượt>`, `#/ielts/de/sua/<lượt>?cau=n`: làm đề tự soạn, kết quả, chữa từng câu 4 bước.
- `#/ielts/va-loi[/<mẫu lỗi>]`: bảng mẫu lỗi và vòng vá.
- `#/ielts/viet/huong-dan/<đề>`, `#/ielts/viet/so-sanh/<bài>`, `#/ielts/noi/cau/<bộ>?part=&cau=`, `#/ielts/on-tap`.
- Viết có giờ nhận `#/ielts/writing/lam?tu-soan=<đề>`, nói như phòng thi nhận `#/ielts/speaking/lam?part=n&bo=<bộ>`.

**Nội dung tự soạn** (`data/ielts/tu-soan/`, mục lục dựng bằng `node scripts/build-tu-soan.js`)
- 2 đề Nghe, 2 đề Đọc, 40 câu mỗi đề. Mỗi câu trỏ đúng câu chứa đáp án, có cặp paraphrase và lý do; bài dựa trên sự kiện thật ghi nơi đối chiếu (`facts`, host trong `FACT_HOSTS`). Điểm cả đề quy đổi theo mốc ielts.org nên cao nhất là band 8 và luôn ghi là ước lượng.
- `viet-noi.json`: 6 đề Task 2, 4 đề Task 1 (số liệu giả định), 4 bộ Speaking Part 1–3 có gợi ý ý tưởng.
- `data/ielts/khoa-hoc.json`: module của 4 khóa, gắn vào bài giảng sẵn có (`lessons.json`, `lr-strategies.json`).
- `data/ielts/bai-va.json`: 14 ngân hàng câu vá lỗi, mỗi ngân hàng có `sources` và `rules`.
- `check-content.js` kiểm cả bốn loại file này.

**Vá lỗi hay lặp:** câu sai L/R được xếp nhóm bằng `ieltsDiagnose` (số nhiều, quá số từ, chính tả hay dạng từ, số, bẫy, NOT GIVEN, từ giới hạn, bỏ trống, bản đồ). Lỗi W/S lấy từ `must_fix`/`issues` của bài AI chấm. Một mẫu thành "đang lặp" khi có từ 3 câu hoặc gặp ở 2 trong 6 bài gần nhất cùng kỹ năng. Mỗi vòng có 5 câu chưa gặp, đúng 4/5 là đạt, 3 ngày sau kiểm lại bằng câu mới. Đạt lần kiểm lại là đã vá; bài thật sai lại đúng kiểu đó thì thành tái phát.

**Đã thử** trên bản sao các file JSON của `data/user` (cổng 8811, AI tắt bằng agyPath giả, không chép sách hay audio):
- làm Part 1 Nghe, nộp, chữa câu 4 qua đủ 4 bước;
- làm Passage 1 Đọc, chữa câu 3 bằng bấm câu trong bài;
- một vòng vá NOT GIVEN;
- Viết có hướng dẫn 5 bước rồi nộp: bài được lưu kèm mã đề, AI tắt thì báo "chấm lại sau";
- viết có giờ Task 1 tự soạn (biểu đồ hiện đúng), nói Part 2–3 bằng bộ tự soạn, nói từng câu;
- khổ 1280 px, 375 px và chế độ tối: không tràn ngang, không có chữ undefined hay NaN.

Sửa lỗi tìm ra khi thử:
- tab "Luyện dạng câu" in "undefined" sau khi có lượt làm;
- thanh dính khi làm bài cao 137 px trên điện thoại, giờ còn một dòng;
- mở trang Viết có hướng dẫn là đã lưu nháp (giờ chỉ lưu khi gõ chữ hoặc chuyển bước, xem `ieltsGuideStarted`);
- `build-tu-soan.js` vấp `viet-noi.json`.

**Chưa làm hoặc chưa thử**
- AI soạn thêm câu vá lỗi khi hết câu mới: chưa có, hết câu thì vòng sau lấy lại câu từng sai.
- Chưa chạy AI chấm thật cho bài Viết có hướng dẫn hay cho Nói từng câu (bản thử tắt AI). Nói từng câu dùng lại prompt `grade_ielts_speaking` và chấm theo lời nói đã chép, không có audio.
- Chưa nghe audio Kokoro của đề tự soạn trên bản thử, để không bật thêm một bộ đọc chạy song song với 8777.

Chỉ sửa `js/`, `css/`, HTML và dữ liệu tĩnh nên 8777 chỉ cần F5 (Ctrl+F5 nếu trình duyệt giữ CSS cũ), không phải khởi động lại.

## Khổ luyện: Nghe khoảng 1 giờ mỗi ngày (2026-12-20, commit 2a094c6)

Người dùng thấy trang Nghe ghi "Tuần này x/3 Part" và hỏi lượng đó có ít quá không. Biết từ 01/01 kế hoạch có khoảng 3 giờ Nghe mỗi tuần, họ bảo "làm cho việc học nó khổ luyện hơn đi". Mô phỏng trên dữ liệu thật cho thấy từ 01/01 kế hoạch có khoảng 3,5–4,5 giờ IELTS mỗi ngày, nhưng Nghe chỉ được khoảng 35 phút: một Part sách vào ngày đến lượt Nghe, cộng 10 câu nghe chép. Số Part sách thì không tăng được vì kho có hạn (khoảng 112 Part để luyện, đề Cambridge 15 trở lên để dành thi thử). Vì vậy lượng nghe thêm lấy từ nghe chép trên audio người học tự có, không giới hạn.

- `IELTS_NGHE_DAILY` 10 → 30 câu (khoảng 45 phút, `IELTS_NGHE_MIN_PER` = 1,5 phút/câu). Trang nghe chép làm theo lượt `IELTS_NGHE_BATCH` = 10 câu.
- Bước nghe chép có cả trong hai tuần khởi động, trừ ngày đợt phỏng vấn gác IELTS (`paused('ielts')`).
- Bước mới `ielts_va` (Vá lỗi): ngày nào `ieltsFixTodo` còn kiểu lỗi thì có 1–2 vòng, 10 phút mỗi vòng. Bước này chạy như lộ trình sau thi thử: có trong hai tuần khởi động và không bị đợt phỏng vấn gác. Xong một vòng là `progress('ielts_va')`, đạt hay chưa đạt đều tính.
- `ieltsWeekLine` thay `IELTS_WEEK_TARGET`/`IELTS_WEEK_UNIT`. Part/Passage có hạn mức theo `ieltsLRDose` từ 01/01; câu nghe chép, bài luyện đọc, bài viết và phần nói ghi mức mỗi ngày của kế hoạch.
- `IELTS_WEEK_MIN.target` 960 → 1.380 phút (180 ngày thường, 240 cuối tuần). Mức tối thiểu 630 giữ nguyên vì nó quyết định gợi ý dời mốc.
- `PLAN_V` 8: kế hoạch đã lưu của hôm nay và ngày mai tự tính lại, giữ tiến độ.
- Bỏ chung: `p code` được xuống dòng, vì đường dẫn thư mục dài làm tràn trang Nghe chép ở khổ 375 px.

Ước lượng Nghe từ 01/01: Part sách trung bình khoảng 12–20 phút/ngày, nghe chép 45 phút, cộng Vá lỗi và thi thử Chủ nhật, tức khoảng 7 giờ/tuần (trước đó khoảng 3–4 giờ).

**Đã thử** trên bản sao (cổng 8811, AI tắt): bước Vá lỗi hiện trong kế hoạch 20/12; làm một vòng thì bước lên 1/2; dòng "Tuần này" ở 4 trang kỹ năng và đích 1.380 ở Tiến độ hiện đúng; khổ 375 px không tràn.

Chỉ sửa `js/` và `css/`, 8777 chỉ cần F5.

## Khổ luyện Đọc, Viết, Nói (2026-12-20, commit fd32627)

Sau đợt Nghe, người dùng chọn "Tăng thêm" cho ba kỹ năng còn lại. Nguyên tắc vẫn như đợt Nghe: không tiêu thêm đề sách. Phần tăng thêm lấy từ bài đọc AI soạn, từ việc viết hoặc nói lại bài đã chấm, và từ câu luyện.

- **Đọc:** `docStep(n)` mỗi ngày. Ngày không làm Passage sách, hoặc tuần tập trung Reading, thì 2 bài (40 phút); ngày có Passage thì 1 bài. Có cả trong hai tuần khởi động (1 bài/ngày, trừ ngày gác IELTS). Bỏ mốc `IELTS_SENT_EPOCH` cho bước này.
- **Viết:** `IELTS_SENT_DAILY` = 6 câu (2 lượt, 20 phút), trước đó 3 câu. Bước mới `ielts_wre` "Viết lại … theo góp ý" mở `#/ielts/writing/lai/<id>`, mất 25 phút với Task 2 và 20 phút với Task 1.
- **Nói:** mỗi ngày đủ Part 1–3 (`daily3`, 20 phút). Bước mới `ielts_sre` "Nói lại … theo góp ý" (10 phút) mở `#/ielts/speaking/lai/<id>`. Tuần tập trung Speaking thì giao 2 lượt.
- `ieltsRedoPick(ielts, skill, today)` chọn bài gốc (không có `redoOf`) đã có band, nằm trong 7 ngày gần nhất và chưa có bài làm lại nào. Bài mới nhất được chọn trước.
- Bài nộp lại tính vào `ielts_wre`/`ielts_sre` nếu hôm nay có bước đó chưa xong (`questOpen` trong app.js). Không có bước đó thì tính như bài mới, giống trước đây.
- `IELTS_WEEK_MIN.target` 2.010 phút (270 ngày thường, 330 cuối tuần); tối thiểu giữ 630. `PLAN_V` 9.
- Đã sửa test của 7 file đang kiểm luật cũ: không luyện đọc ngày Reading, 3 câu, Part 1 + 2.

Mô phỏng trên dữ liệu thật: từ 01/01, mỗi ngày IELTS khoảng 5–6 giờ, gồm cả hơn 1 tiếng ôn từ. Các khu khác (Kotlin, phỏng vấn, DSA, React Native, ôn tập) thêm khoảng 2,5–3 giờ.

**Đã thử** trên bản sao (cổng 8811, AI tắt): kế hoạch hôm nay lên planV 9 mà vẫn giữ tiến độ; dòng "Tuần này" và trang Viết câu hiện đúng; khổ 375 px không tràn. Chưa thử trên web việc nộp bài làm lại rồi đánh dấu bước, vì bản thử không có bài đã chấm. Phần chọn bài và bước kế hoạch có test trong `tests/luyen.test.js`.

Chỉ sửa `js/`, 8777 chỉ cần F5.

## Thi thử xong có lộ trình ngay, từ B2–C1 trong đề vào sổ (2026-12-20 chiều, commit 1a3afd8)

Người dùng thi Reading Cam 15 Test 1 (19/40) rồi hỏi sao không thấy lộ trình, và sao từ B2–C1 trong bài Reading, Listening, Writing, Speaking "vứt đó". Nguyên nhân: lộ trình `rmmxv2yv9l` được áp dụng sáng 20/12, chỉ từ phần Listening, và không tự cập nhật khi nộp thêm Reading. Nộp riêng một kỹ năng thì web chuyển sang `#/ielts/bai/<id>`, trang này không có mục điểm yếu hay lộ trình. Từ vựng thì chưa có chỗ nào lấy từ trong đề. Người dùng duyệt cả kế hoạch ("Làm hết").

**Lộ trình**
- `IELTS_WK.perSkill` = 2: mỗi kỹ năng đã làm có tối đa 2 điểm yếu, tối đa 8 cho cả lần thi. Trước đó là 3 điểm yếu cho cả lần.
- `ieltsWeaknesses` trả thêm `skills`, gồm các kỹ năng đã xét được. Đề L/R chưa có dạng câu thì chưa tính.
- `ieltsRoadmapApply` lưu `skills`. `ieltsRoadmapAutoKeep(ielts, wk)` quyết định có tự áp dụng hay không:
  - chưa có lộ trình thì áp dụng;
  - có kỹ năng mới được xét thì áp dụng lại, giữ ngày bắt đầu, việc đã xong và mục người học đã bỏ chọn;
  - không có gì mới thì không làm gì;
  - đã có lộ trình của lần thi thử mới hơn thì không đụng lần cũ;
  - lộ trình cũ chưa có `skills` thì lấy kỹ năng theo các mục đang có.
- App gọi `rmAutoSync()` khi nộp phần thi thử, khi AI đọc xong dạng câu, khi chấm xong Writing/Speaking, và một lần lúc mở web.
- Mỗi điểm yếu ít nhất 2 việc mỗi tuần (`IELTS_RM_MIN_PER`). `ieltsRoadmapPerDay` giao `ceil(việc của tuần / 7)` việc mỗi ngày, tối đa 2. Khi giao 2 việc, bước kế hoạch ghi "Sửa điểm yếu: 2 việc của lộ trình" và có `taskIds`; xong việc nào cũng tính.
- Trang điểm bài L/R có thẻ "Lộ trình sau thi thử", ghi điểm yếu của bài và có nút "Xem lộ trình".

**Từ B2–C1 trong đề**
- Cấp từ do web tra trên máy, theo bảng tầng 6 gồm CEFR-J, Oxford 5000 và Octanove (`vocabPathSets`). Chỉ lấy B2 và C1, không theo cấp AI đoán.
  - `vocabDeLevel` đưa chữ về dạng gốc (`vocabLemmaCands`, `VOCAB_IRREG`). Nếu dạng gốc là từ lõi NGSL thì bỏ, nên "found" và "times" không bị nhận nhầm.
  - `vocabDeScan` bỏ chữ viết hoa giữa câu (tên riêng). Chữ nằm trong câu chứa đáp án của câu làm sai được gắn `wrong`.
- Đề sách L/R: AI đọc từng Passage hoặc từng Part đã làm, mỗi lượt một phần.
  - Book-read có `kind: 'words'`, prompt `ielts_book_words` tier `fast`, cache `ielts-book-words.json` theo khóa `w#<đề>#<phần>`.
  - Đo trên Cam 15 Test 1:
    - cả 3 passage trong một lượt: Neon High quá 3 phút, Hydrogen High mất 168 giây;
    - một passage, Hydrogen Medium: khoảng 55 giây, ra 60–70 từ;
    - một Part transcript: khoảng 2 phút, vì file transcript chứa cả cuốn.
  - Server báo `bookWords: true` ở `/api/wordlists`. Server chưa khởi động lại thì web dừng và báo, không ghi là đã xong.
- Đề tự soạn (`K.deOwn`) và bài luyện đọc AI: lọc ngay trên máy, không gọi AI.
- Writing/Speaking: từ B2–C1 trong cụm từ và từ vựng AI góp ý, phần nâng cấp và bài tham khảo, tối đa 15 từ, bỏ chữ người học đã dùng. Album "Từ trong bài · Writing/Speaking".
- Gộp vào sổ (`vocabDeMerge`):
  - từ mới vào sổ ở trạng thái chờ học, album "Từ trong đề · <đề> <kỹ năng>", kèm câu gốc (`context`) và `de`;
  - từ đang chờ học thì gắn `de`;
  - từ đã học thì bỏ qua.
  - Câu gốc chỉ nằm trong `data/user`.
- Học từ mới mỗi ngày (`vocabPathPick`): khoảng 70% số từ (`VOCAB_DE_SHARE`) lấy từ trong đề, theo thứ tự câu sai trước, đề mới trước. Lộ trình 6 tầng hết từ thì lấy thêm từ trong đề.
- `state.ielts.deWords` ghi việc đã xong theo khóa `a:<bài>:<phần>`, `o:<lượt>`, `r:<lượt>`, `w:` và `s:`. Mở web là chạy bù những bài chưa có. Thẻ "Từ B2–C1 trong bài" trên trang điểm hiện tiến độ, lỗi và nút Thử lại.

Test: `tests/tu-trong-de.test.js` (mới) và 2 test mới trong `tests/diem-yeu.test.js`.

**Đã thử** trên bản sao dữ liệu thật (cổng 8812, AI thật):
- Mở web: lộ trình `rmmxv2yv9l` tự thêm Matching features và Summary completion của Reading, có 28 việc (8/8/8/4 mỗi tuần).
- Chạy bù 7 phần của Cam 15 Test 1:
  - Listening: 71 từ mới, 8 từ đã có được xếp học trước;
  - Reading: 124 từ mới, 17 từ đã có được xếp học trước.
- Bài 8 từ mới lấy 6 từ trong đề, đều nằm trong câu chứa đáp án câu sai, và 2 từ của lộ trình.
- Thẻ trên trang điểm hiện đúng, khổ 375 px không tràn.
- Kết quả AI của 7 phần đã chép vào `data/user/ielts-book-words.json` (file mới). Nhờ vậy 8777 chạy bù từ cache, không gọi AI lại.

Sửa `server/` (thêm loại `words`, cờ `bookWords`), nên 8777 phải khởi động lại bằng start.bat. Chưa khởi động lại thì thẻ từ báo cần khởi động lại, lộ trình vẫn chạy.

## Gọn giao diện: nhìn vào biết làm gì (2026-12-21)

Người dùng hỏi giao diện còn chỗ nào khó học, khó biết nên làm gì, và bảo có thì sửa luôn. Soi trên bản sao dữ liệu thật thì thấy:
- Ba chỗ ghi ba số "từ đến hạn" khác nhau: kế hoạch 334, thanh bên 370 (tính cả từ IT), thẻ trang chủ 1258/1259 (tính cả 918 từ đã biết, mỗi ngày chỉ kiểm 30).
- Khối "Hôm nay cần sửa gì" chen giữa nút chính và kế hoạch, có 3 nút màu chính. Trên điện thoại, nó đẩy kế hoạch xuống khỏi màn đầu.
- Mục "Hôm nay" của thanh bên có 3 dòng (Học hôm nay, Vá lỗi, Lộ trình), trông như 3 việc riêng.
- Số cạnh Ngữ pháp là 133 (mọi chủ điểm tới hạn Leitner), dù kế hoạch không giao ngữ pháp.
- Thẻ "Ôn theo lỗi gần đây" vẫn lấy từ lần thi thử TOEIC 15/12.
- Mỗi bước kế hoạch gắn nhãn "IELTS", mô tả dài 4–5 dòng.
- Trang Lộ trình chỉ hiện 1 việc hôm nay, trong khi kế hoạch giao 2.

Đã sửa:
- **Trang chủ:**
  - Kế hoạch nằm ngay dưới nút "Làm bước tiếp theo".
  - Khối sửa lỗi chuyển xuống dưới kế hoạch, đổi tên "Điểm yếu đang có", dùng nút phụ, ghi rõ kế hoạch đã giao việc sửa các lỗi này.
- **Bước kế hoạch:**
  - Nhãn nhóm chỉ hiện khi kế hoạch trộn nhiều nhóm.
  - Mô tả hiện 2 dòng, bấm vào mới mở đủ (`.qdetail[data-qd]`).
  - Bước "Sửa điểm yếu" giao 2 việc thì mỗi việc thành một dòng bấm được (`.plan-tasks`), mở đúng việc trong lộ trình, xong thì có dấu tích.
- **Một con số từ cần ôn:** `vocabLeftToday()` lấy phần còn lại của bước "Ôn … từ đến hạn" hôm nay. Chưa có bước đó thì tính như kế hoạch: từ đang học đến hạn cộng tối đa 30 từ đã biết, không tính từ IT. Thanh bên và thẻ "Từ cần ôn hôm nay" dùng chung số này.
- **Thanh bên:**
  - "Hôm nay" chỉ còn "Học hôm nay".
  - "Lộ trình sau thi thử" và "Vá lỗi" chuyển xuống nhóm "Thi và kết quả", không còn chấm hay số.
  - Bỏ số ôn tập cạnh từng kỹ năng (đã có tổng ở "Ôn tập"), giữ chấm "đang làm dở".
  - Nhóm kỹ năng chỉ ghi "Bốn kỹ năng", vì đầu trang đã có số ngày tới mốc.
  - Ngữ pháp chỉ có số khi kế hoạch hôm nay có bước ngữ pháp.
- Khu IELTS không hiện thẻ "Ôn theo lỗi gần đây" khi nó còn lấy từ thi thử TOEIC. Dữ liệu vẫn giữ.
- Boss ghi "còn N ngày tới ngày thi", kèm chú thích phân biệt với mốc nội bộ.
- **Trang Lộ trình:** "Việc hôm nay" hiện đủ các việc của bước "Sửa điểm yếu" (1/2, 2/2). Lời giới thiệu khi chưa có lộ trình cập nhật theo luật mới (tự áp dụng, mỗi kỹ năng tối đa 2 điểm yếu).

**Đã thử** trên bản sao (cổng 8813, AI tắt):
- Thanh bên và thẻ trang chủ đều 334, khớp bước 1.
- Bước 4 có 2 dòng việc. Bấm mô tả thì mở ra và thu lại được.
- Trang Lộ trình có 2 việc hôm nay.
- Khổ 375 px: kế hoạch nằm ngay màn đầu, không tràn.
- Khu Sự nghiệp vẫn hiện nhãn nhóm (vì trộn nhiều nhóm) và số Từ vựng IT.
- Không có lỗi console.

Chỉ sửa `js/` và `css/`, 8777 chỉ cần F5.

## Học từ mới: tính từng từ, lướt trước khi AI soạn thẻ (2026-12-21)

Người dùng báo hai việc: học từ mới mà kế hoạch hôm nay không tính, và "đã lướt coi từ đã biết rồi còn đem cho AI soạn".

Soi dữ liệu thật thì thấy:
- Hôm nay chưa có từ nào `learnedAt`, `newLearned` trống, bước "Học 11 từ mới" đứng 0/11. Nguyên nhân: `finishSession` là chỗ duy nhất gọi `completeNewWord` và `progress('vocab_new')`, mà nó chỉ chạy sau phần ôn trộn lẫn cuối lượt. Rời trang giữa chừng thì cả lượt không được tính. Thẻ AI vẫn còn trong `learnCard`.
- Hỏi nhanh chỉ hỏi từ NGSL và từ B1 tầng 6. Từ trong đề (70% mỗi bài), từ chủ đề IELTS và cụm chức năng đi thẳng vào bài. Bước 1 "Gặp từ" phải chờ AI soạn thẻ xong mới hiện, nên 12 từ bấm "Đã biết rồi" hôm nay đều đã tốn một lượt AI soạn.
- Kho `new_word_cards` của server soạn trước cho mọi từ chờ học, kể cả từ chưa hỏi.

Đã sửa:
- **Tính từng từ** (`commitLearned`): qua câu 2 của bước 4 là từ vào hộp 1, `newLearned` +1, `progress('vocab_new', 1)`, +XP từng từ, lưu ngay. `finishSession` chỉ cộng thưởng cả lượt (`new_word_session`), không đếm lại.
- **Màn lướt trước** (phase `precheck` trong `viewLearnNew`): từ chưa hỏi biết / chưa biết thì hỏi trước, không gọi AI (phím 1 Chưa biết, 2 Biết rồi, Space nghe; từ trong đề hiện câu gốc).
  - Biết rồi: `markWordKnown` (hộp 4), bài lấy từ khác bù vào.
  - Chưa biết: `markQuickUnknown` (ghi `qc`).
  - Có nút "Dừng hỏi, học luôn N từ đã chọn".
  - Bấm "Đã biết rồi" hay "Không cần học" giữa bài mà từ bù vào chưa hỏi thì cũng qua màn lướt trước.
  - Đủ 5 từ chưa biết mà chưa có thẻ thì lấy kho soạn sẵn, thiếu mới cho AI soạn trước một lô trong lúc người học còn lướt.
  - `prefetchAhead` và lô AI trong `ensureWordCardReady` bỏ qua từ chưa hỏi.
- **Hàm thuần** (`js/core.js`, test ở `tests/vocab-path.test.js`):
  - `newWordNeedsPrecheck`: từ chờ học, không phải từ IT, chưa có `qc` và chưa `wantLearn`.
  - `newWordReadyForCard`: phần còn lại của từ chờ học.
  - `newWordPrecheckIndex`: tìm từ cần hỏi trong hàng đợi, đọc bản mới nhất trong sổ.
  - Từ IT không qua màn lướt vì bộ IT không có nút Đã biết.
- **Server:** `bufferInput('new_word_cards')` và điều kiện `refill` chỉ tính từ `newWordReadyForCard`. Dữ liệu thật lúc sửa có 767 từ được soạn trước (472 đã chọn học, 330 từ IT, 11 đã hỏi), 637 từ phải lướt trước.

**Đã thử** trên bản sao (cổng 8814, AI tắt):
- Bài 11 từ mở ra màn lướt với 10 từ chưa hỏi. Bấm 3 Biết rồi, 5 Chưa biết: số đếm đúng, không có lời gọi AI hay `/buffer/take` khi chưa đủ 5 từ thiếu thẻ.
- 5 từ chưa biết đều đã có thẻ từ lượt học dở sáng nay nên không gọi AI.
- Học xong 1 từ: `newLearned` 1, bước kế hoạch 1/11, từ vào hộp 1 hẹn mai, lưu ngay xuống đĩa.
- "Đã biết rồi" ở bước 1: từ bù vào qua màn lướt trước. Dừng hỏi thì quay lại đúng từ đang học dở.
- Ôn trộn lẫn xong vẫn 1/11, không đếm 2 lần. Không có lỗi console của app.

Sửa `js/` và `server/server.js`. Phần `js/` chỉ cần F5; phần kho soạn sẵn cần khởi động lại 8777.

## Trang chiến thuật theo bước, giọng đọc đều nhau, Vá lỗi bằng bàn phím (2026-12-21 tối, xong 22/12)

**Trang bài chiến thuật L/R** (`#/ielts/chien-thuat/<id>`) xếp thành chuỗi bước, đánh số theo khối nào có trên máy:
- **Bước 1 · Học một bài trong sách** (`ieGuideHtml`).
  - Bài nên học đứng đầu, có nhãn "Nên học trước" hoặc "Tới hạn ôn lại". Sách khác gập lại.
  - Thứ tự (`C.ieltsGuidePick`): unit tới hạn ôn, unit chưa làm, bài sách không theo dõi unit, unit đã làm.
  - Tên bài có tên sách gọn đứng đầu (`C.ieltsBookShort`, `C.ieltsGuideName`), ví dụ "Collins Reading · Unit 8: ...".
  - Nút "Mở sách ở trang N" mở tab riêng, PDF vừa bề ngang, ẩn cột trang nhỏ (`ieltsFileUrl(..., fit)` thêm `#view=FitH&navpanes=0`).
- **Bước 2 · Làm đề mẫu chính thức** (`ieOfficialHtml`).
  - File bài mẫu của Cambridge English, IDP, ielts.org được gom thành từng bộ: một đề kèm audio, transcript, đáp án cùng nguồn, cùng tên dạng (`C.ieltsOfficialSets`, tên dạng lấy từ tên file bằng `C.ieltsOfficialTopic`).
  - Bộ nên làm đứng đầu theo thứ tự: chưa làm, (Listening) có audio, có đáp án để tự chấm, rồi theo nguồn.
  - Đáp án và transcript khóa tới khi bấm "Đã làm xong đề này" (vẫn lưu ở `state.ielts.offDone`). Đề đã làm xuống cuối.
  - File không khớp đề nào nằm ở mục gập "Tài liệu chính thức khác".
- **Bước 3 · Luyện dạng này bằng đề Cambridge**: khối cũ, chỉ thêm số bước.
- Test: `tests/ielts-sach-de-mau.test.js` (tên file giả theo kiểu tên file tải về, không chép nội dung đề).

**Giọng Kokoro đều nhau** khi đọc hội thoại (máy đọc lời thoại `makePlayer` trong `js/luyen.js`):
- **Nhịp:** mỗi giọng đọc ở tốc độ `C.kokoroPace(voice)`, xin qua `C.listenTtsUrl` (có `pause=1`). Bảng và cách ngắt sửa lại chiều 22/12, xem mục "Giọng đề nghe sát nhịp thi thật" ở cuối file.
- **Âm lượng:** server cân mỗi file vừa soạn (`levelWav` trong `server/tts.js`). Phần có tiếng về -20 dBFS, đỉnh không quá -1 dBFS. Đo trên 320 file thật: -21,1 tới -19,7 dBFS.
- **Chữ "A":** "A" viết hoa giữa câu hoặc đứng ngay trước dấu câu đọc là chữ cái (Plan A, mã bưu điện), đầu câu vẫn là mạo từ (`server/tts-g2p.js`).
- Khóa đệm đổi (`g2p-2`, `level-1`), nên câu nào cũng soạn lại một lần ở lượt đọc đầu. File đệm cũ tự bị xóa dần khi thư mục quá 500 MB.
- Giọng trong đề tự soạn (`nghe-1.json`, `nghe-2.json`): hai người trong một đoạn hội thoại giờ cùng giọng Anh hoặc cùng giọng Mỹ, một nam một nữ. Người nói trong Vá lỗi: A Emma, B George, C Isabella, cùng giọng Anh.
- Kokoro hỏng thì giọng trình duyệt thay. Người nói thứ hai dùng giọng phụ (`role: 'caller'`).
- Test: `tests/tts.test.js` (chữ A, cân âm lượng trên WAV giả, `kokoroPace`).

**Vá lỗi** (`viewFix` trong `js/luyen.js`):
- Câu có lời nói tự đọc một lần khi mở. Nút đổi thành "Nghe lại".
- Phím tắt:
  - Enter: chưa trả lời thì nghe lại, đã chọn hoặc gõ thì kiểm tra, đã kiểm tra thì sang câu tiếp.
  - 1–4 hoặc A–D: chọn đáp án trắc nghiệm.
  - Shift+Enter: xuống dòng trong ô sửa câu.
- Gợi ý phím hiện cạnh nút. Bấm "Làm vòng mới" thì gỡ phím của vòng trước.

**Đã thử** trên bản sao dữ liệu thật (cổng 8815, sách đọc từ thư mục thật, AI tắt):
- `l-short` và `r-tfng` hiện đủ 3 bước. Bấm "Đã làm xong đề này" thì bộ đó xuống cuối và hiện nút đáp án, transcript.
- Vá lỗi `number` (gõ đáp án) và `trap` (trắc nghiệm): câu tự đọc, `speed` gửi lên đúng bảng (Emma 1, George 1,2). Phím 2 chọn B, Enter kiểm tra rồi sang câu. Không có lỗi console.

**Vận hành:** có sửa `server/tts.js`, `server/tts-g2p.js` nên 8777 phải khởi động lại thì phần cân âm lượng và chữ "A" mới chạy. Phần `js/`, `css/`, `data/` chỉ cần F5.

## Rà soát toàn bộ web: kế hoạch ngày, hai tab cùng mở, sắp xếp khu IELTS (2026-12-22)

**Kế hoạch ngày bị soạn lại mỗi lần mở trang** (lỗi lớn nhất). `ensureDay()` coi ngày nào không có đủ ba bước `ielts`, `ielts_w`, `ielts_s` là thiếu, mà kế hoạch theo lộ trình gần như không bao giờ có đủ ba bước đó. Vì vậy mỗi lần mở trang nó soạn lại kế hoạch và lưu cả file 1,4 MB. Hậu quả:
- Hai tab liên tục báo "Dữ liệu đã được lưu ở tab khác" rồi ngừng lưu.
- Chỉ tiêu ôn từ co lại giữa ngày (21/12 báo xong 174/174 khi mới ôn được một nửa).
- Bước "Bài đầu vào" không được tính: làm Writing, Listening, Reading ngày 19–20/12 mà bước vẫn 0/1.

Cách sửa:
- Mỗi ngày mang một dấu `sig` (`C.dayPlanSig`: phiên bản kế hoạch, các mục đang bật). Chỉ soạn lại khi dấu đổi (`C.dayPlanStale`).
- Soạn lại giữa ngày thì bước đã làm dở giữ nguyên chỉ tiêu (`keepStartedStep` trong `C.upgradeDayPlan`). Đổi số phút từ vựng trong Cài đặt thì chỉ tiêu = phần đã làm + phần còn lại theo cài đặt mới.
- Làm phần nào của bài đầu vào lần đầu cũng tính cho bước hôm nay (`C.ieltsDiagStepHit`, `progressDiag`).
- Nút Đi của "Sửa điểm yếu" mở việc chưa xong (`C.planStepHref`).

**Hai tab cùng mở** (IELTS và Sự nghiệp chung dữ liệu):
- Server từ chối lưu (409) thì web lấy bản trên server, gộp ba bản (gốc, tab này, server) bằng `C.mergeData3` rồi lưu lại. XP và tiến độ cộng dồn, danh sách có `id` gộp theo `id`.
- Hai tab sửa khác nhau đúng một chỗ thì không đoán: vẫn hiện dải đỏ và ngừng lưu như trước.
- Chuyển trang mà tab khác vừa lưu thì lấy bản mới trước rồi mới mở trang (`pullBeforeRoute`). Trang IELTS chỉ để xem tự cập nhật. Trang đang làm bài thì không (`ieltsBusyRoute`).

**Số liệu sai hoặc gây hiểu lầm:**
- Ngữ pháp báo 133 chủ điểm cần ôn dù mới luyện 7. Giờ tách "cần ôn" (đã luyện và tới hạn, hoặc ưu tiên vì lỗi gần đây) với "chưa luyện" (`C.grammarIsReview`, `grammarStats().review/fresh`, thêm bộ lọc "Chưa luyện").
- Lộ trình sau thi thử đếm chính bài thi thử là bài luyện "từ khi áp dụng". `C.ieltsRoadmapProgress` giờ loại các bài của lần thi đó theo id.
- Lộ trình giao hai lần cùng một bài viết lại (cho hai tiêu chí). Giờ chỉ giao một lần. Lộ trình đã lưu được vá khi mở web (`C.ieltsRoadmapFixRedo`).
- Trang "Tổng quan và band" liệt kê riêng câu sai Nghe/Đọc nên lệch số với trang Ôn tập. Giờ là một dòng dẫn sang Ôn tập, cùng con số.
- Bước Nghe chép ghi "chưa có bài nghe nào" dù máy có sẵn audio: đổi thành chưa chia câu bài nào và cách chia.

**Sắp xếp:** thanh bên IELTS tách nhóm "Sửa lỗi và ôn" (Lộ trình sau thi thử, Vá lỗi, Ôn tập) khỏi "Thi và kết quả" (Thi thử, Tổng quan và band, Tiến độ, Lịch sử). Trang Lịch sử ở khu Sự nghiệp để phỏng vấn và DSA lên trước. Trang Giọng đọc sáng mục Cài đặt.

**Tràn ngang:** trang Tiến độ (máy tính) và các trang có nút, nhãn, đường dẫn dài trên điện thoại.

**Test:** `tests/hai-tab.test.js` (gộp dữ liệu, dấu kế hoạch, giữ chỉ tiêu, bài đầu vào), thêm ca vào `tests/diem-yeu.test.js`, sửa chữ trong `tests/nghe-phat-am.test.js`.

**Đã thử** trên bản sao dữ liệu thật (cổng 8815, AI tắt):
- Mở 17 trang liên tiếp không có lượt lưu nào (trước đây mỗi trang một lượt).
- Ép hai tab lưu chồng nhau: 409, tự gộp, lưu lại được, còn đủ phần của cả hai tab. Sổ từ cũng vậy. Hai tab sửa cùng một chỗ thì hiện dải đỏ, bản trên server còn nguyên.
- Bộ quét tự mở 1.650 lượt trang ở cả hai khu: IELTS ở bề ngang 375, 800, 1200 và Sự nghiệp ở 375, 800, tính cả trang làm bài. Không có lỗi JavaScript. Bản quét ở 375 lộ thêm vài chỗ tràn ngang (nút, nhãn, đường dẫn dài), đã sửa và đo lại đúng các trang đó.

**Chưa thử:** phần gọi AI (server thử tắt AI), và hai thiết bị thật cùng lưu qua Wi-Fi.

**Vận hành:** chỉ sửa `js/` và `css/`, F5 là đủ. Tab đang mở từ trước phải F5 mới có phần gộp.

## Bài học ngữ pháp ngay trên web · 22/12/2026

**Vì sao:** người dùng phải mở PDF rồi cuộn để đọc ngữ pháp. Giờ mở một chủ điểm là học được luôn trên trang: giải thích, ví dụ có nút nghe, bảng, lỗi cần tránh, bài tập web tự chấm. Nội dung tự soạn mới, không chép từ sách.

**Dữ liệu:** `data/grammar/bai-hoc/<nhóm>.json` = `{ lessons: [...] }`. Mỗi bài có `id, topics, title, lead, sections[{h, blocks}], practice, sources`.
- Khối nội dung: `p`, `ex` (en, vi), `list`, `table` (phần sau ` | ` trong ô là chữ nhỏ), `wrong` (wrong, right, why). Chữ đậm viết `**…**`, không dùng HTML.
- Câu hỏi: `mcq` (chọn), `gap` (một chỗ `___`), `fix` (viết lại cả câu). `answer` là mảng mọi cách viết đúng.
- Câu hỏi và lựa chọn hiện chữ thường, không dùng `**` (script báo lỗi).
- Một chủ điểm chỉ thuộc một bài. Một bài có thể gộp vài chủ điểm gần nhau.
- `node scripts/build-bai-ngu-phap.js` kiểm định dạng, báo chủ điểm chưa có bài và dựng `muc-luc.json`. `scripts/check-content.js` kiểm lại cả nguồn và báo khi mục lục cũ.

**Trang chủ điểm** (`viewGrammarTopic`, `grammarLessonMount` trong `js/app.js`):
- Có bài thì bài đứng đầu. Phần luyện 6 câu AI soạn, giải thích của AI và unit trong sách gập vào mục "Luyện thêm". Chưa có bài thì trang như trước.
- Chấm bằng `C.grammarLessonGrade`: coi hoa thường, dấu cuối câu, dạng rút gọn là một ('s là is hoặc has, 'd là had hoặc would). Câu điền nhận cả dạng dính với chữ đứng trước: “I ___ (carry)” thì gõ `'ll carry`, `I'll carry`, `will carry` hay nguyên câu đều được. Câu `fix` mà đáp án chỉ khác ở dấu câu thì so cả dấu phẩy, chấm phẩy, chấm giữa câu, và đề ghi rõ "tính cả dấu câu".
- Kết quả đi vào đúng hộp ôn và lịch sử cũ (`reviewGrammarTopic`, `S.grammarSessions`). Mỗi chủ điểm tính điểm một lần mỗi ngày, làm lại chỉ để nhớ thêm. Bài gộp nhiều chủ điểm thì các chủ điểm đó cùng lên lịch, XP tính một lần.
- Bài làm dở giữ trong `sessionStorage` của tab nên F5 không mất, đóng tab thì mất.

**Nguồn:** trang British Council LearnEnglish và LearnEnglish Teens (đọc trực tiếp), ielts.org, Cambridge Grammar. Trang Cambridge, Oxford và IDP từ chối công cụ đọc web (403), nên luật dẫn từ Cambridge được đối chiếu qua trích đoạn trong kết quả tìm kiếm, không phải đọc cả trang.

**Nội dung:** 121 bài, 979 câu, đủ 133 chủ điểm. Ba phiên Claude chia nhau viết. Phiên phân công soát chéo 12 file của hai phiên kia; ba file của phiên đó (`phan-biet`, `menh-de`, `bi-dong`) thì phiên làm web đọc lại. Đã so tự động với các sách có chữ trong máy: không câu nào trùng 8 từ liên tiếp. Ba cuốn ngữ pháp là bản scan nên không so tự động được.

**Đã thử** trên bản sao dữ liệu (cổng 8815): mở cả 133 chủ điểm ở bề ngang 375, không lỗi JavaScript, không tràn ngang. Chưa thử: chế độ tối và phần AI trong "Luyện thêm".

**Test:** `tests/bai-ngu-phap.test.js`. Vận hành: chỉ là `js/`, `css/` và dữ liệu tĩnh nên F5 là đủ.


## Học hết kho trước 30/09/2027, kho đề và bài học tăng, giao diện một việc chính (2026-12-22)

**Vì sao:** người dùng thấy mỗi ngày học ít (11 từ mới), ngữ pháp và bài học không vào kế hoạch, hộp 1 đầy mãi, bài tập từ mới lặp và đoán được, bốn kỹ năng ít đề, trang dài tràn lan. Năm phiên Claude chia việc theo `docs/chia-viec-22-12.md`, mỗi phiên một nhánh `viec/<gói>`, phiên điều phối gộp.

**Chia lịch (`js/core.js`):**
- Phần mỗi ngày tính ngược từ kho còn lại và hạn xong: `coverBy` (bài học 28/02, ngữ pháp 30/04, từ vựng 31/08, đề 30/09/2027; đổi mốc sẵn sàng thi trong Cài đặt thì hạn đổi theo), `coverShare`, `coveragePlan`. Thêm nội dung vào kho thì phần mỗi ngày tự tăng, không phải sửa gì.
- `planV` 10. Bước mới: `hop1` (Dọn hộp 1), `ielts_bai` (bài chưa học, lấy từ `lessonQueue` xen kẽ bằng `lessonMix`), `on_tap_ie` (ôn mục IELTS, `ieltsReviewTarget` 8–15 mục theo số tồn). `on_tap` chỉ còn phần Sự nghiệp.
- Ngữ pháp tách suất bài mới khỏi suất ôn, đi từ dễ tới khó theo CEFR (`grammarQueue`, `grammarTagLevels`).
- Trang Tiến độ và cột phải trang Học hôm nay cho xem từng kho đã học bao nhiêu, ngày dự kiến xong.
- `tests/chia-lich.test.js` có phép thử 283 ngày: ngữ pháp và bài học hết trước mốc, không ngày nào trống.

**Từ vựng:** số từ mới tính ngược từ lộ trình, 60 ngày cuối chỉ ôn. Từ đến hạn dồn lại thì mỗi ngày dọn thêm một phần ba chỗ dồn, hết từ mới thì dọn hết, tổng không quá 120 phút (`vocabBudgetPlan`). Lộ trình thêm từ B2–C1 của English Vocabulary Profile và 40 động từ Writing (`server/evp-albums.js`). Học từ mới luyện trộn nhiều từ, mỗi lần gặp một dạng và một câu khác (bộ câu `vt*` trong `js/core.js`). Đáp án không lộ qua chữ hoa, a/an, từ gốc hay số chữ (`tests/tu-vung-bai-tap.test.js`). Màn Hộp 1 (`#/tu-vung/hop-1`) hỏi tới khi đạt trong ngày; đúng ngay là lên hộp 2, đã sai thì phải đúng hai câu liền.

**Kho đề:** `de.json` của từng cuốn khai được trang, đáp án, dạng câu, đoạn audio từng Part, đề không có đáp án. Bản nháp do phiên kho đề soạn nằm ở `data/user/ielts-de-nhap/`; `node scripts/dat-de-json.js` xem trước, thêm `--ghi` để chép vào thư mục sách (không đè file nào). Đề Cambridge 15 trở lên vẫn chỉ để thi thử. Trang Kho đề của mỗi kỹ năng ghi ngay có bao nhiêu, đã làm bao nhiêu. Thêm Đề đọc 3 và Đề nghe 3 tự soạn (40 câu mỗi đề, chữa từng câu), có dạng điền sơ đồ.

**Bài học:** bài kỹ năng tự soạn ở `data/ielts/bai-hoc/*.json` (trang `#/ielts/bai-hoc`), cùng định dạng với bài ngữ pháp, dựng mục lục bằng `node scripts/build-bai-ngu-phap.js`. `docs/kiem-ke-pdf.md` ghi từng PDF và unit đã thành bài nào, `docs/viec-lam-tiep.md` ghi phần chưa tách.

**Nhãn độ khó:** trường `level` `{ cefr, band, why }`, vẽ bằng `lvHtml`. `why` ghi căn cứ (English Grammar Profile, English Vocabulary Profile, band descriptors). Không tìm được căn cứ thì ghi `noLevel`, không đoán. Từ vựng lẻ chỉ có cấp CEFR. Bài chiến thuật theo dạng câu không có nhãn vì IELTS không xếp độ khó theo dạng câu. Quy đổi CEFR sang band theo ielts.org.

**Giao diện:** theo các luật của Impeccable (github.com/pbakaus/impeccable), không cài gói nào. Mỗi trang một nút chính, việc kế tiếp đứng đầu (khối `.ly-next`), phần tra cứu gập lại (`foldSections`, `.pg-fold`, `snMore`), danh sách một dòng thay cho thẻ to. Tiêu đề có số đếm thì đặt `data-fold` để nhớ trạng thái mở. Khung 1280 px: Từ vựng 5.177 → 995, Ngữ pháp 13.626 → 2.607, Phỏng vấn 25.193 → 1.820, Bài học 4.138 → 762.

**Lỗi ẩn đã sửa trong đợt này:**
- Quét thư mục sách mất 2,5–5,5 giây mỗi lần làm Kho đề trắng trang; nay 0,6 giây.
- Câu sai của đề tự soạn và bài học tới hạn không vào bước Ôn tập.
- Nút "Giảm một nửa": nhãn vẫn ghi số cũ, và hiện cả ở bước chỉ có 1 việc nên mất lượt đổi mà không bớt gì.
- Đang viết dở mà mở đề khác trong Kho đề thì web mở lại bài dở, không báo.
- AI đọc từ vựng trong sách nhận nguyên cuốn 200 trang nên báo không thấy bài.
- F5 hoặc đóng trang ngay sau khi gõ thì mất đoạn vừa gõ: dữ liệu khoảng 3 MB không gửi kịp lúc trang đóng. Giờ web ghi phần khác bản đã lưu vào `localStorage`, lần mở sau áp lại, không đè chỗ server hoặc tab khác vừa đổi (`C.unsavedDiff`, `C.unsavedApply`, `stashUnsaved`, `restoreUnsaved`).
- Chữ đang gõ ở Viết câu, tự sửa câu, Sổ lỗi, câu sai Nghe/Đọc, Paraphrase, Phỏng vấn theo CV, Luồng dự án và Xưởng Thuật toán giữ được qua F5 (`keepTyping`, `nhap`).
- Bấm đúp hay giữ Enter làm trôi mất phần giải thích: cú bấm thứ hai rơi vào nút vừa thế chỗ thì bỏ (`C.strayPress`, chặn chung cho cả web).
- Học xong một lượt từ mới rồi bấm "Học bài tiếp" thì nút Bắt đầu bị khóa tới khi F5. Mỗi lượt tối đa 12 từ nên ngày 16 từ là dính.
- Địa chỉ có dấu `%` hỏng làm trang đứng yên. Trang Tiến độ tràn ngang ở cửa sổ 1000 px.
- Dò kho sách mỗi lần mở trang IELTS xếp lại cùng một thư mục nghe cho từng bài, nay chỉ xếp một lần (`ieltsManifestTests`: 1.006 ms còn 42 ms lúc máy bận, kết quả giống hệt).
- 30 bài ngữ pháp mức A1–A2 không hiện nhãn; nay ghi "Cơ bản · dưới band 4.0" vì bảng của ielts.org bắt đầu từ B1 = 4.0.

**Số liệu sau đợt này:**
- Lộ trình từ vựng 7.661 từ và cụm, còn 6.592. Trong đó khoảng 3.500 là từ chưa biết, nên mỗi ngày 16 từ mới, xong đầu tháng 8/2027.
- 148 chủ điểm và 136 bài ngữ pháp (1.106 câu), 64 bài kỹ năng (535 câu), 19 bài chiến thuật, 17 bài Writing/Speaking.
- Kho đề đang mở: Nghe 144 Part, Đọc 105 Passage, Viết 74 bài, Nói 36 bộ. Đặt thêm 17 đề nháp thì thành 212 / 156 / 108 / 53.
- Giả lập từ 22/12/2026 tới 30/09/2027 trên bản sao dữ liệu: ngữ pháp, bài học, đề Nghe và Đọc đều hết trước mốc. Từ đến hạn bị dồn cao nhất cuối tháng 7: nhớ 85% thì 57 từ, 70% thì 302, 62% (mức đo được lúc này) thì 1.102; tới cuối tháng 9 còn 0, 0 và 42. Nhớ 60% thì còn 451 cuối tháng 9, lúc đó phải bớt từ mới hoặc tăng phút.

**Đã thử:**
- Đủ 72 file trong `tests/` trên bản gộp cuối (e0ae71f), không dòng `✗` nào; `check-content` hợp lệ.
- Trên bản sao dữ liệu thật (cổng 8824, 8825, tắt AI): 45 trang chính ở bề ngang 1280, 768, 375, sáng và tối; hơn 1.100 lượt trang chi tiết; bấm ngẫu nhiên trên 86 trang. Không lỗi JavaScript.
- Giao diện mới chạy với server cũ (F5 trước khi khởi động lại): 44 trang, không lỗi. Chỉ thiếu câu Hộp 1 do AI soạn và đáp án khai trong `de.json`.
- Gõ xong F5 ngay ở bài Writing, Viết câu, Paraphrase: chữ còn nguyên.

**AI thật (Gemini):** thẻ từ mới, câu luyện Hộp 1 (`word_drills`, đọc khoảng 48 câu, thấy 1 câu sai) và Luyện đọc đủ sáu dạng mới. Đóng tab lúc AI đang soạn thì bài nằm lại trong kho cho lần sau.

**Chưa thử:**
- Mở PDF và nghe audio từ Tủ sách, ghi âm thật, điện thoại thật.
- Hai đề tự soạn mới chưa ai làm trọn ngoài một Passage. (Giọng Kokoro đã đọc được đủ 70 câu của Đề nghe 3.)
- 17 đề nháp: đã đối chiếu trang, đáp án, đoạn nghe, nhưng chưa đặt vào thư mục sách thật.

**Để đợt sau:**
- Cambridge 1–9 (đã đọc chữ bằng OCR, chưa khai trang).
- Nhãn độ khó cho từng đề luyện. Hiện chỉ bài học có nhãn.
- Khoảng một nửa câu từ mới chưa có phương án nhiễu gần nghĩa hay gần mặt chữ, vì sổ mới có khoảng 400 từ có nghĩa. Số này tự tăng khi học thêm từ.

**Vận hành:** `server/` có đổi nên phải khởi động lại 8777 mới đủ tính năng. Đặt 17 đề mới: `node scripts/dat-de-json.js` xem trước, đúng rồi thêm `--ghi`.

## Giọng đề nghe sát nhịp thi thật (chiều 22/12/2026)

Đo lại thì đề nghe tự soạn nói nhanh hơn thi thật nhiều: 3,1–3,6 từ/giây, trong khi audio thật khoảng 2,3–2,8.

| Audio (22/12/2026) | Từ/giây | Chữ cái/giây | Thời gian ngắt |
|---|---|---|---|
| Cambridge 11, Part 2–4 của bốn test | 2,3–2,6 | 10,6–10,9 | 18–25% |
| Tám đoạn mẫu của ielts.org | 2,8 | 12,0 | 18–20% |
| Đề nghe 3 trước khi sửa | 3,1–3,6 | 11,9–14,2 | 5–17% |

- **Gốc lỗi:** sherpa-onnx đặt sẵn `silence_scale = 0.2`, tức là co mọi khoảng lặng dài còn một phần năm. Trong một lượt nói không còn chỗ ngắt nào dài tới 0,4 giây.
- **Sửa:** `/api/tts` nhận thêm `pause=1` (giữ 0,6 lần khoảng lặng gốc, `NATURAL_SILENCE` trong `server/tts.js`). Chỉ máy phát đề nghe (`makePlayer`) xin cách này. Chỗ đọc khác giữ nguyên tên file đệm nên không phải soạn lại; đoạn nhiều câu thì nghỉ thêm 0,3 giây sau mỗi câu trọn.
- **Bảng `KOKORO_PACE`:** đo 16 giọng trên cùng ba lượt nói (98 từ) của đề tự soạn, chia để mọi giọng về khoảng 11,5 chữ cái/giây. Mốc này nằm giữa Cambridge 11 và mẫu ielts.org.
- **Phần soạn trước dùng nhầm tốc độ 1** nên hai câu đầu luôn phải soạn lại. Giờ mọi chỗ gọi chung `C.listenTtsUrl`.
- **Báo oan "Kokoro soạn quá lâu":** hạn giờ tính từ lúc xếp hàng, mà Python soạn lần lượt từng câu. Lúc máy bận, câu xin trước bị báo lỗi khi chưa tới lượt và giữa bài nghe đổi sang giọng trình duyệt. Giờ chỉ tính giờ cho câu đứng đầu hàng (`watchFirst`).
- Test: `tests/tts.test.js` (tên file đệm cũ không đổi, hai cách ngắt không dùng chung file, hàng đợi 14 câu, Python treo).
- **Soạn trước cả Part:** mở bài nghe là trang xin sẵn tới 25 câu phía trước, lần lượt từng câu (`warm` trong `makePlayer`). Lúc máy bận 100%, soạn câu 15 giây mất 16–20 giây nên chỉ xin trước ba câu là dễ khựng. Một câu hỏng thì soạn tiếp câu sau, và dòng báo giọng trình duyệt tắt khi Kokoro đọc lại được.
- **Kết quả đo:** Đề nghe 3 Part 2 còn 2,9 từ/giây, 11,3 chữ cái/giây, ngắt 25% thời gian, chỗ ngắt dài trung bình 0,6 giây.
- **Đã thử trên bản sao dữ liệu:** phát thật bảy lượt nói liền không khựng. Bằng tiếng giả: nhảy Part, dừng, lùi, một câu hỏng, rời trang, và cách "Như thi thật" từ 30 giây đọc câu hỏi tới lúc soát bài.
- **Vận hành:** cần khởi động lại 8777. Trước lúc đó trang mới vẫn chạy với server cũ, chỉ chưa có chỗ ngắt tự nhiên.

## Hình trong đề lấy thẳng từ PDF sách (chiều 22/12/2026)

Người dùng không muốn web tự vẽ bản đồ, biểu đồ hay sơ đồ vì nhìn không giống đề thật. Từ đây mọi hình trong đề (bản đồ, sơ đồ, quy trình, biểu đồ, bảng số liệu) là hình cắt từ PDF sách trên máy, ở cả bốn kỹ năng. Chữ (đề bài, câu hỏi) vẫn là chữ trên web.

**Cách chạy**
- `GET /api/ielts/hinh?ma=&pdf=&p=` cắt đúng khung hình (`server/hinh-sach.js` gọi `server/pdf_hinh.py`, dùng PyMuPDF có sẵn), lưu ảnh ở `data/user/ielts-hinh/`. Repo chỉ giữ vị trí hình trong `data/ielts/hinh-sach.json`: 77 đề Task 1 và 2 khung riêng cho đề nghe. Không lưu ảnh sách vào repo.
- Thêm hình mới: ghi `[trang, trái, trên, phải, dưới]` theo phần trăm trang, rồi chạy `node scripts/check-content.js`.
- Server cũ chưa có route, hoặc cỡ file PDF không khớp: trang tự mở cả trang sách và ghi hình nằm ở trang mấy. Thiếu file PDF thì báo tên file đang thiếu.
- Đề Task 1 luôn lấy trong sách, chọn theo dạng biết trước từ `hinh-sach.json` (`C.ieltsBookWPlan`). Đã bỏ phần AI soạn biểu đồ (kho `ielts_w1`), dạng điền sơ đồ do AI soạn và các hàm tự vẽ.
- Bảy bài Task 1 "Viết có hướng dẫn" đi theo đề thật trong sách, không còn số liệu tự nghĩ.
- Đề nghe 1 Part 2 dùng bản đồ công viên của Cambridge 9, Đề nghe 3 Part 2 dùng sơ đồ thư viện trong đề mẫu chính thức của Cambridge. Lời thoại, câu hỏi, đáp án là bài soạn mới. Đề đọc 3 câu 1–5 đổi từ sơ đồ tự vẽ sang điền ghi chú.

**Sửa thêm lúc thử**
- Bản nháp Writing chưa viết chữ nào thì nhường cho đề hoặc dạng vừa chọn. Đã viết thì giữ và báo.
- Phóng to hình: bấm chỗ nào phóng đúng chỗ đó, đổi trang thì hộp tự đóng, mô tả dài gọn còn hai dòng.
- Viết có hướng dẫn đổi bước không tải lại trang PDF. Lọc dạng Task 1 áp dụng cho mọi nhóm đề.
- Đề nghe có bản đồ: màn hình rộng thì hình bên trái, ô trả lời bên phải.
- `writeJson` (`server/server.js`): trên Windows, chương trình khác đang mở `state.json` đúng lúc web lưu thì lần lưu đó báo lỗi 500 và không xuống đĩa. Giờ chờ rồi ghi lại, tối đa khoảng 1 giây. Test: `tests/ghi-khi-file-ban.test.js`.

**Đã thử** (bản sao dữ liệu thật, cổng 8821):
- Xem đủ 80 ảnh cắt (77 đề Task 1, 2 hình đề nghe): đúng đề, không mất nội dung. Vài hình dính dấu mờ hoặc chữ viết tay có sẵn trong bản scan.
- Trang viết, bảy bài hướng dẫn, kho đề, viết lại, chấm thi thử, hai Part nghe mới (làm, nộp, chữa từng bước, nghe thử một đoạn), ở 1280px và 375px. Xem giao diện tối ở trang viết và trang làm bài nghe.
- Giả server cũ, giả thiếu file PDF. AI thật đọc đề Trainer 2 Test 6: lời đề đúng.

**Chưa thử:** điện thoại thật; nghe trọn hai Part mới bằng tai; Task 1 của 17 đề nháp (có vị trí hình nhưng đề chưa đặt vào thư mục sách).

**Vận hành:** cần khởi động lại 8777 để có hình cắt. Trước lúc đó web mở cả trang PDF.

## Chọn kiểu bài trước khi học từ mới và luyện Hộp 1 (chiều 22/12/2026)

Trước đây hai màn này luôn trộn đủ 11 dạng câu. Người dùng muốn chọn kiểu bài trước khi học, nên có thêm hàng "Kiểu bài": Trộn (mặc định), Chọn nghĩa chọn từ, Điền vào câu, Gõ từ, Nghe. Chọn được nhiều kiểu, web nhớ cho lần sau.

- **Chỗ hiện:** trang bắt đầu của Học từ mới; Hộp 1 không có trang bắt đầu nên hàng này mở sẵn ở câu đầu, sang câu hai thì gọn còn một dòng. Bấm vào dòng đó để đổi giữa lượt: câu chưa trả lời mà khác kiểu vừa chọn thì thay ngay.
- **Luật chọn câu** (`vtPick`, `vtNext` trong `js/core.js`): từ còn câu thuộc kiểu đã chọn thì hỏi trước. Từ không có câu kiểu đó, hoặc câu duy nhất vừa hỏi xong, thì hỏi bằng kiểu khác, không lặp y chang một câu hai lần liền.
- **Không đổi:** cách lên hộp, số câu cần đạt, số từ mỗi ngày. Các game ôn hộp 2–5 ở mục "Game ôn tập" vẫn chọn riêng như cũ.
- **Dữ liệu:** `state.vtKinds`, chuỗi như `go,nghe`; rỗng là trộn. Hai tab chọn khác nhau thì giữ lựa chọn của tab đang dùng.
- Kiểu bài khai ở `VT_GROUPS`. Thêm dạng câu mới vào `VT_KINDS` thì phải xếp vào một kiểu, test `tests/tu-vung-bai-tap.test.js` báo nếu quên.

## Đề sách không kèm đáp án: chấm theo bản tự giải (chiều 22/12/2026)

Bảy đề Practice Tests Plus 3 trên máy là bản không có đáp án, trước đây làm xong web không chấm được. Người dùng nhờ tự giải để chấm. Đáp án nằm trong `de.json` cạnh sách (`data/user/`), không đưa vào repo.

**Trong `de.json`**
- `"selfKey": true` cùng `"key"` đủ 40 câu: đáp án do người (hoặc AI) tự giải. Thiếu câu nào thì web báo lỗi và coi như chưa có đáp án.
- `"selfDoubt": [29]`: các câu người giải còn phân vân. Bỏ `noKey` khi đã có `selfKey`.
- Sửa đáp án trong `de.json` rồi F5: lượt làm sau dùng bản mới. Câu người học đã tự sửa trên web thì giữ theo người học.

**Trên web**
- Kho đề, màn chấm và trang kết quả đều ghi "đáp án tự giải", không gọi là đáp án của sách. Câu còn phân vân có nhãn riêng.
- Trang kết quả có nút "Sửa đáp án, chấm lại" cho lúc người học thấy bản tự giải sai.
- Bài làm từ trước, hồi đề chưa có đáp án, có nút "Chấm bài này".
- Dữ liệu: lượt chấm ghi `keyBy: 'self'`, `state.ielts.tests[id].selfQ` là các câu đang theo bản tự giải. Hàm: `ieltsSelfKeyPart`, `ieltsManifestKey` trong `js/core.js`, test ở `tests/ielts-kho-de.test.js`.
- Số viết tách nhóm khác sách vẫn tính đúng (`0208685114` với `0208 685 114`, `1200` với `1,200`).

**Cách giải:** phần Đọc giải hai lần từ trang sách rồi so. Phần Nghe chép lời bằng Whisper tại chỗ, chỗ có số, tên đánh vần thì nghe lại đoạn ngắn, rồi giải và soát lại lần hai.

## Bài đang luyện: đọc xong vẫn hiện tới khi đạt đích (chiều 22/12/2026)

Trước đây bấm "Đánh dấu đã đọc" là bài biến mất hẳn, bỏ dấu thì kế hoạch lại giao như bài mới. Người dùng muốn bài rời kế hoạch ngày nhưng còn hiện tới khi điểm luyện tới đích.

- **Kế hoạch ngày không đổi:** đọc xong là bước "Học bài mới" tính xong, `lessonQueue` và `lessonWorkload` vẫn coi bài đã học.
- **Khối "Bài đang luyện"** (`trainBlockHtml` trong `js/app.js`) có ở Học hôm nay (dưới các bước, tối đa 3 bài rồi "Xem thêm"), trang Bài học, trang Viết, Nói, Nghe, Đọc, và hai trang Writing, Speaking cũ. Không có bài nào thì khối không hiện.
- **Trang từng bài** ghi rõ bài rời khối khi nào và điểm hiện tại. Danh sách bài hiện "đang luyện" hoặc "đạt 7.0" thay cho "đã đọc".

**Khi nào đạt** (`ieltsLessonAim`, đích lấy từ `IELTS_TARGET`, đổi đích ở đó là mọi chỗ đổi theo)

| Bài | Luật |
|---|---|
| Viết, Nói theo dạng | `IELTS_PASS_RUN` (2) đề mới gần nhất đúng dạng hoặc đúng Part đều từ đích |
| Viết tổng quan | 2 đề Task 1 (hoặc Task 2) mới gần nhất, dạng nào cũng được |
| Nghe, Đọc theo dạng câu | đúng từ 88% trong ít nhất 20 câu gần nhất; 88% tính từ mốc band của đích (35/40 cho band 8) bằng `ieltsPassRate` |
| Nghe, Đọc tổng quan | 2 đề đủ 40 câu gần nhất đều từ đích |

- **"Đề mới"** là lần đầu làm một đề, tự làm. Viết lại, nói lại, làm lại đề cũ và bài "Có hướng dẫn" không tính vì đã thấy bản sửa hoặc gợi ý (`ieltsFreshBands`). Huy hiệu "Đạt" ở trang Viết, Nói dùng chung luật này.
- Chọn 2 đề thay vì 1 vì một lần tới đích có thể do đề dễ hoặc AI chấm rộng tay.
- Trạng thái tính lại từ bài làm mỗi lần mở trang, không lưu riêng. Điểm tụt dưới đích thì bài quay lại khối.
- Bài kỹ năng có bài tập tự chấm (`baiHoc`) không nằm ở đây vì đã có hộp ôn riêng. Test: `tests/bai-dang-luyen.test.js`.

## Ôn từ cũ: chọn game trước khi ôn (tối 22/12/2026)

Học từ mới và Hộp 1 đã chọn được kiểu bài từ chiều. Phần ôn từ hộp 2–5 thì nút "Ôn ngay" và bước ôn của kế hoạch ngày vẫn vào thẳng Lật thẻ, mà Lật thẻ trộn bốn kiểu thẻ. Người dùng muốn chọn game trước.

- **Màn chọn game** (`#/tu-vung/on`, `viewReviewPick` trong `js/app.js`): số từ còn đến hạn, sáu game ôn, nút "Chơi tiếp" game lần trước (`state.reviewGame`). Bẫy collocation không lấy từ đến hạn nên chỉ nằm ở trang Từ vựng. Khu Sự nghiệp dùng `?scope=tech`.
- **Link:** nút ôn ở trang Từ vựng, bước `review`, `review-it` của kế hoạch và màn hết lượt Hộp 1 đều mở màn này (`REVIEW_PICK_HREF`). Kế hoạch đã lưu trong ngày tự đổi link qua `migrateDayPlanRoutes`, giữ tiến độ. Hết lượt game nào cũng có nút "Đổi game".
- **Lật thẻ có hàng "Kiểu thẻ":** Trộn (mặc định), Từ → nghĩa, Nghĩa → từ tiếng Anh, Điền từ vào câu, Nghe → nghĩa. Mở sẵn ở thẻ đầu, sang thẻ sau gọn một dòng. Nhớ ở `state.flashKinds` (chuỗi như `word,listen`, rỗng là trộn). Từ thiếu nghĩa hoặc câu ví dụ thì hỏi kiểu khác, không bỏ qua từ.
- **Không đổi:** cách chọn từ, cách lên hộp, số từ mỗi ngày. Từ hộp 1 vẫn có màn riêng.
- Hàng nút chọn kiểu dùng chung `mixChips` (giao diện) và `mixPick`, `mixToggle` (`js/core.js`). Test: `tests/tu-vung-bai-tap.test.js`, `tests/motorola-plan.test.js`.

## Chấm câu tự đặt: sửa theo ý người học; model AI từ mức high (tối 22/12/2026)

Người dùng đặt câu với "a noticeable exception", viết sai "resisted from assign" (ý là được miễn thi). AI đoán thành "restricted" (bị cấm) và sửa ngược nghĩa mà không báo là đang đoán.

- **Mất nghĩa ở màn "Từ này hay sai, đổi cách học":** từ mới chưa đạt thì trong sổ còn trống nghĩa, phiên âm, ví dụ, mẹo nhớ (nằm ở `learnCard`), mà màn này đọc từ sổ. Giờ đọc qua `C.vtLive`: lấy bản trong lượt, sổ lấp chỗ trống, riêng phần "Cách nhớ" theo sổ. AI chấm câu cũng nhận đủ nghĩa.
- **Ô "Ý bạn muốn nói, ghi tiếng Việt"** (không bắt buộc) ở màn đổi cách học và game Đặt câu. Prompt `grade_sentence` nhận `intent`: có ý thì `fixed` phải nói đúng ý đó và `why_vi` chỉ ra từ làm lệch nghĩa. Câu dùng đúng từ nhưng lệch ý vẫn được tính đúng.
- **Không ghi ý:** AI trả thêm `understood_vi`, web hiện "AI đang hiểu câu của bạn là: …" khi câu bị sửa. Game Đặt câu có nút "Không đúng ý tui, ghi ý rồi chấm lại". Chấm lại không tính thêm vào hộp ôn.
- **Model:** người dùng chốt mọi model từ mức high trở lên. Model nhanh đổi từ `gemini-4-hydrogen-medium` sang `gemini-helium-high`. `modelTooLow` (`server/ai.js`) ẩn low/medium khỏi Cài đặt, chặn khi lưu, và thay bằng mặc định nếu file cài đặt cũ còn giữ. Đo ngày 22/12: chấm một câu 16 giây, chép 6 giây ghi âm 16 giây.
- Phần `server/` có đổi nên 8777 phải bật lại mới nhận ô ý. Test: `tests/tu-vung-bai-tap.test.js`, `tests/prompts.test.js`, `tests/ai-queue.test.js`.

## Bài tập trong sách làm ngay tại bước học (tối 22/12/2026)

Người dùng báo: bài học IELTS có các bước, nhưng bài tập của bước đó không hiện đề, không có ô nhập đáp án và không chấm tại chỗ, phải mở PDF rồi tự dò đáp án cuối sách. Giờ bài tập in trong unit sách và đề mẫu chính thức hiện ngay trong bước học: ảnh trang sách bên trái, ô trả lời bên phải, bấm Chấm là có kết quả từng câu.

**Chỗ hiện**
- Mục "Học trong sách" (`ieGuideHtml`) của trang chiến thuật L/R, bài học Writing/Speaking, chủ điểm ngữ pháp, chủ đề từ vựng, bài kỹ năng và phát âm. Unit nên học (dòng đầu) mở sẵn. Các unit khác và phần phát âm có nút "Làm bài tại đây".
- Trang một unit trong Tủ sách (`viewIeltsShelf`), mở sẵn.
- Mục "Làm đề mẫu chính thức" (`ieOfficialHtml`): đề nên làm mở sẵn. Đề nào dùng khối này thì nút "Mở đề" và audio rời của đề ẩn đi, audio nằm ở thanh nghe trên cùng của khối (`drawNghe`, không vẽ lại cùng phần trả lời nên đang nghe không bị ngắt).
- Chỉ unit đã khai trang bài tập trong `UNIT_PAGES` (có `to`) mới có khối này. Unit chưa khai vẫn như cũ: mở sách, ba nút tự ghi mức.

**Cách chạy**
- `js/bai-tap.js` (`window.TramBaiTap(K)`; `app.js` gọi qua `btHtml`, `btUnitHtml`) dựng thẻ `<bt-bai>`. Trang vẽ lại thì thẻ tự dựng lại. Trang đang làm, câu đã gõ và trang đang xem nằm trong bộ nhớ (`VIEW`, `WORK`), lưu vào state sau 0,9 giây; còn câu chưa lưu thì đăng ký `onBeforeFlush`, nên đóng hoặc ẩn tab ngay vẫn không mất. Vẽ lại qua `swap()` để giữ con trỏ và nút đang chọn. CSS ở `css/bai-tap.css`: chia hai cột theo bề rộng của khối (container query), nút Mở rộng phủ cả màn hình, Esc để thu lại.
- Ảnh trang đề lấy từ `/api/ielts/hinh` (cả trang). AI đọc mỗi lượt tối đa 3 trang đề (`BT_PART`), ghép cùng trang đáp án của unit thành một PDF nhỏ (`pdf_trang.py --ghep`, `PdfTrang.joinPages`), task `ielts_book_ex` (strong, chờ tối đa 420 giây). AI chỉ được gọi khi người học bấm "Làm bài tại đây", hoặc khi khối mở sẵn chiếm từ 40% màn hình và đã dừng lại 2 giây. Trang kế được đọc trước ở nền. Server gộp các yêu cầu cùng mã (`exReading`) nên không gọi AI hai lần cho một lượt.
- Đáp án lấy từ trang đáp án của sách (`src: 'key'`). Sách không in đáp án thì AI tự giải (`src: 'ai'`), web ghi rõ "AI tự giải". Câu nghe không có cả đáp án lẫn lời thoại thì không tính điểm.
- Ba kiểu ô:
  - chọn (nút hoặc danh sách);
  - gõ (`btTextOk`): so như đáp án IELTS, bỏ qua dấu câu và dạng viết tắt, số viết chữ hay chữ số đều được, ngày 3/5 là một đáp án, đáp án là danh sách thì thứ tự nào cũng được, chỗ "–" để trống là đúng;
  - câu tự viết (cả câu có đáp án dài từ 6 chữ): AI chấm theo ý (`ielts_ex_open`, fast). AI chấm không được thì người học tự chấm.
  
  Câu nào cũng có "Tính đúng" để sửa khi AI đọc nhầm đáp án.
- Đề mẫu chính thức:
  - `GET /api/ielts/pdf-info` (`pdf_trang.py --xem`) trả số trang và trang đầu in đáp án hoặc lời thoại. Nó tìm dòng "Answers", "Answer key", "Transcript", để khối chỉ cho xem các trang đề.
  - AI đọc trang đáp án trong cùng file, cộng file đáp án hoặc transcript riêng (tối đa 3 đoạn, 6 trang mỗi đoạn).
  - Link đáp án gốc và lời thoại chỉ hiện khi đã chấm hết các trang.
- Số track in cạnh bài (`btTrack`) được dò ra file audio: trong thư mục audio của sách (`aud` trong `UNIT_PAGES`), hoặc trong danh sách audio khai ở `de.json`. Nhiều file trùng số thì người học tự chọn.

**Hộp ôn và XP**
- Chấm đủ mọi trang có bài tập của unit (bài bỏ qua không tính) thì unit vào hộp ôn qua `ieltsUnitRecord`. Mức tính theo tỉ lệ câu đúng (`btQuality`): từ 85% là 5, từ 60% là 3, dưới 60% là 1. Ba nút tự ghi mức được gập vào "Làm trên giấy? Tự ghi mức".
- Unit đã vào hộp từ hôm trước thì phải làm lại đủ các trang mới tính là một lượt ôn. Làm lại trước hạn thì giữ nguyên hộp. Bấm "Tính đúng" hay "Bỏ qua" trên bài cũ không tính là làm lại.
- Unit tới hạn thì đáp án lần trước được giấu, chỉ còn nút "Làm lại từ đầu" và "Xem bài lần trước".
- Đề mẫu chấm xong mọi trang thì tự đánh dấu đã làm (`ieltsToggleOfficialDone`).
- XP: 3 điểm mỗi câu đúng, mỗi trang chỉ tính một lần.

**Dữ liệu**
- `data/user/ielts-book-ex.json` giữ kết quả AI đọc. Chỉ nằm trên máy, không lên git.
  - Mã: `ex#<unit>#<từ>-<đến>`. Unit dạng `og:9`, đề mẫu dạng `mau:<hash đường dẫn>`.
  - Giá trị: `{ t, pdf, page, pageTo, key, count, blocks }`.
  - `GET /api/ielts/book-read?kind=ex&dau=<tiền tố>` chỉ trả các mục của một unit.
  - Bấm "Ô trả lời không khớp đề? Cho AI đọc lại" thì mục đó bị ghi đè (`fresh`).
- `state.ielts.exRuns` giữ bài làm: `{ <unit>: { <trang>: { t, v, day, ans, over, open, g, skip, ok, n, done, xp } } }`.
  - `v` là lúc AI đọc trang đó. AI đọc lại thì câu đã gõ ở trang đó bị bỏ, điểm cũ vẫn giữ.
  - Câu đã gõ chỉ giữ cho 60 trang gần nhất (`BT_KEEP_ANS`). Trang cũ hơn chỉ giữ điểm.
- `server/book-units.js`:
  - `UNIT_PAGES` khai cho từng sách: trang cuối unit (`end`, `ends`, `len`), trang bắt đầu đáp án (`key`), trang lời thoại (`loi`), thư mục audio (`aud`), số đĩa (`cd`), trang đáp án phụ nằm chỗ khác (`them`).
  - `unitSpan` tính ra `to`, `key`, `loi`, `cd`, `them` cho từng unit.
  - Thêm bốn cuốn chỉ để làm bài tập: Official Guide, Complete IELTS 6.5–7.5, Mindset 3, Collins Listening. `map` để trống vì bốn cuốn này đã gắn vào bài học qua `de.json`.
- Logic thuần nằm trong nhóm `bt*` của `js/core.js`. Test: `tests/bai-tap.test.js`.

**Giới hạn còn lại**
- Câu "điền theo thứ tự nào cũng được": gõ cùng một chữ ở hai ô chỉ đúng một, nhưng hai chữ cùng nghĩa thì vẫn được tính cả hai.
- **Chưa kiểm hết mọi unit.** Số trang trong `UNIT_PAGES` đã đối chiếu ảnh trang của từng sách. Nhưng chưa mở bài tập của từng unit để xem ô AI dựng có khớp đề không. Gặp unit lệch trang thì sửa `UNIT_PAGES` theo ảnh trang PDF.
- Lần đầu mở một trang phải chờ AI đọc khoảng 1–3 phút. AI đọc sai thì người học bấm đọc lại hoặc "Tính đúng".
- Cần Python và PyMuPDF, như phần hình trong đề. Máy thiếu thì không ghép được trang cho AI đọc.
- Đề mẫu là bản scan không có lớp chữ thì không tìm được trang đáp án nằm trong cùng file.
- Bài Speaking của Official Guide cần video trên DVD, máy chưa có.
- Khi chấm câu tự viết, AI so với gợi ý của sách và không thấy trang sách.

**Vận hành:** có đổi `server/` (route mới, prompt mới) nên 8777 phải bật lại.

## Câu làm sai: lời thoại, giải thích, nghe lại đúng đoạn (23/12/2026)

Người dùng báo: ở Ôn câu sai (`#/ielts/on`), nghe rồi ghi sai thì web chỉ nêu đáp án, không cho biết người nói nói gì. Giờ câu sai hiện: câu hỏi in trong sách, nút "Nghe lại đoạn này" và "Chỉ câu có đáp án" (có nút chậm 0,75×), lời thoại có tô chỗ chứa đáp án, bản dịch, vì sao đáp án đúng, vì sao chữ mình ghi sai. Bài đọc thì hiện câu trong bài và số đoạn.

**Chỗ hiện**
- Ôn câu sai (`viewIeltsReview`): trả lời sai thì mở sẵn, trả lời đúng thì gập lại.
- Trang kết quả một đề Nghe/Đọc (`viewIeltsAttempt`): dưới từng câu sai, cuộn tới đâu hỏi AI phần đó.

**Cách chạy**
- `js/cau-sai.js` (`window.TramCauSai(K)`; `app.js` gọi qua `whyHtml(spec)`, `csMod().prefetch`) dựng thẻ `<cau-sai>`. Thẻ tự tải, tự chờ, tự báo lỗi, có nút Thử lại. `ieWhySpec(lần làm, số câu)` gom mọi câu sai cùng Part để chỉ tốn một lượt AI.
- `POST /api/ielts/cau-sai`: ghép trang đề với trang lời thoại thành một PDF nhỏ, gọi task `ielts_book_why` (strong, chờ tối đa 300 giây). Chỉ hỏi câu chưa có lời giải; đáp án của đề bị sửa thì hỏi lại câu đó. File lời thoại gộp cả cuốn thì đưa khoảng trang của đề trước (`transcriptWindow`), không thấy mới đưa cả file.
- `POST /api/ielts/nghe-moc`: whisper-cli nghe file audio ở nền (4 luồng, ưu tiên thấp, mỗi lúc một file), có chữ tới đâu trả tới đó. Trang hỏi lại 2,5 giây một lần. `C.ieltsQuoteAt` dò câu in trong sách với chữ máy nghe (chịu được chữ nghe nhầm, số viết chữ hay chữ số), `C.ieltsWhyClip` ra đoạn cần phát. Không dò được thì báo rõ và để người học nghe cả phần.
- Đề không kèm lời thoại (Trainer 2, Plus 3): AI đọc chữ Whisper nghe được, web ghi rõ là chữ do máy nghe.
- Mở trang kết quả hoặc Ôn câu sai thì web tìm sẵn ở nền cho các câu kế.
- Server cũ chưa có hai địa chỉ này thì khối báo cần mở lại `start.bat`, không gọi nhầm việc AI khác. `/api/ielts/book-read` cũng từ chối `kind` lạ.

**Dữ liệu:** `data/user/ielts-book-why.json` (`why#<đề>#<Part>` → `{ t, items: { <câu>: { q, opts, para, lines, hit, vi, why, you, key, user } } }`), `data/user/ielts-nghe-moc.json` (`<file>|<cỡ>` → `{ t, segs: [[giây đầu, giây cuối, chữ]] }`). Chỉ nằm trên máy, không lên git.

**Đo thật (Cambridge 15 Test 1):** một Part mất 60–100 giây AI; Whisper nghe một Part 6–8 phút mất khoảng 2,5–4 phút, câu nằm đầu băng có đoạn nghe sớm hơn.

**Ôn câu nghe: phát từ đầu nhóm câu, nút hiện lời thoại (thêm cùng ngày)**
- Người dùng yêu cầu: ôn câu 26 trong nhóm 20–26 thì băng phải bắt đầu từ lúc câu 20 bắt đầu, và mọi chỗ ôn câu sai phần nghe phải có nút hiện lời thoại.
- `C.ieltsSetAt(segs, câu)` tìm lời dẫn "answer questions 21 to 26" trong chữ máy nghe, trả `{ a, b, from, to }`: bắt đầu ngay sau lời dẫn, dừng trước lời dẫn của nhóm kế hoặc câu "That is the end of part…". Băng không có lời dẫn thì phát từ đầu phần và báo rõ.
- `csMod().listen({ k, n, audio, loi })` dựng `<nghe-nhom>` ở `viewIeltsReview`: tua sẵn tới đầu nhóm, nút "Nghe từ đầu nhóm câu", nút "Hiện lời thoại" (chữ máy nghe, bấm giờ để nghe từ câu đó, tô câu đang đọc, link mở bản in trong sách), hết nhóm thì dừng. `csMod().question(spec)` hiện câu hỏi in trong sách ngay lúc ôn, cả Nghe lẫn Đọc; lời giải mới có thêm `set`, `todo`, `page` nên "Mở đề" vào đúng trang. Lời giải lưu từ trước chưa có ba trường này thì chỉ hiện câu hỏi.
- Đề tự soạn (`viewRedo` trong `js/luyen.js`): bước Nghe lại phát từ đầu nhóm câu (`C.ieltsOwnGroupFrom`), sau lần nghe đầu có thêm nút "Chỉ đoạn có đáp án"; bước 2, 3, 4 đều có nút lời thoại. Trang kết quả có nút "Từ đầu nhóm câu" cạnh "Nghe đoạn này".
- Đề không in lời thoại: trang chờ máy nghe hết băng (hỏi `/api/ielts/nghe-moc` từng nhịp) rồi mới hỏi AI, vì một yêu cầu chờ quá 5 phút là trình duyệt ngắt.
- Câu AI bỏ sót được ghi vào `miss`: trong 24 giờ chỉ hỏi lại khi bấm Thử lại.

**Bài tập trong sách (`js/bai-tap.js`):** chấm xong, câu sai mở khối `<cau-sai>` ngay dưới ô trả lời (quy tắc in trong unit, hoặc lời thoại và nút nghe lại nếu là bài nghe), câu đúng có nút "Vì sao đúng?". `TramBaiTap.why` gom câu sai của cả trang thành một lượt AI, tối đa 12 câu. Trang lời thoại (`loi`), thư mục audio (`aud`) và số đĩa (`cd`) của từng unit nằm trong `UNIT_PAGES`; Grammar for IELTS và Vocabulary for IELTS Advanced không có audio nên chỉ hiện lời thoại.

**Viết, Nói, Sổ lỗi, phát âm (`css/cau-sai-noi-viet.css`, `tests/cau-sai-noi-viet.test.js`):**
- Kết quả bài Nói: mỗi lỗi có "Nghe bạn nói" (đúng câu mình đã nói) và "Nghe câu đúng". Lần bấm đầu Whisper dò mốc rồi nhớ vào `selfClips` của bài; dò không ra thì phát cả câu trả lời.
- Sổ lỗi: ví dụ có lý do, link mở bài gốc; 50 câu luyện trong `data/ielts/error-lessons.json` có `why_vi`. Ôn câu viết lại và Viết câu tô chữ khác câu đúng (`C.ieltsFixDiff`).
- Phát âm: hiện mình đã chọn gì, vì sao, nghe lại từ, nghe lại giọng vừa nói thử, danh sách câu sai cuối lượt.
- Chưa thử với bài Nói do Gemini chấm thật (dữ liệu chưa có bài nào). Mục "Từ và cụm nên dùng" có lý do (`why_vi` trong `upgrades`) từ bài chấm sau 23/12.

Test: `tests/cau-sai.test.js`.

**Vận hành:** có đổi `server/` nên 8777 phải bật lại.

## Band gần nhất: lần thi cả đề đã xong (23/12/2026)
- Lỗi: "Band gần nhất" lấy theo bài làm sau cùng, kể cả bài lẻ một Part/Passage (không ra band). Tối 22/12 làm Cambridge 10 Test 1 Part 1 và Test 2 Passage 1 xong thì band Nghe 6.0 và Đọc 5.0 thành "chưa đo". Dữ liệu các lần thi không mất.
- Luật người học chốt: band là của lần thi gần nhất có kết quả cuối cùng, bỏ ngang không tính. Nằm ở `C.ieltsBandNow(ielts, skill)` → `{ attempt, band, low }`. Bài lẻ, đề đang làm dở, đề không có đáp án và đề bỏ ngang (`C.ieltsQuit`: còn trống nguyên một Part/Passage mà chưa dùng 90% giờ) không thay band cũ. `low` là làm hết đề mà chưa tới mốc band 5, trang hiện "dưới 5.0".
- Dùng chung cho trang chủ, Hồ sơ band, Tiến độ, trang Nghe/Đọc và `ieltsNextSkill`. Trang nào cần band hiện tại thì gọi hàm này, đừng lấy `ieltsStats().latest`.
- Trang Thi thử khi mở lần mới có dòng nhắc band gần nhất vẫn giữ (`fmKeptHtml`).

## "Đã làm" ở mọi bước, web tự tính xong thay cho tick tay, đo giờ học thật (23/12/2026)
Người dùng yêu cầu: bài tập ở các bước làm xong phải ghi đã làm và lần sau vào vẫn biết; học xong bài thì web tự tính, không phải tick; giờ học chỉ tính khi có tương tác, mở trang rồi để đó không tính.

**Luật (đều nằm ở `js/core.js`, nhóm "Đo học thật"):**
- Đồng hồ (`studyActive`): quá 1 phút không cuộn, gõ, bấm, nghe hay nói thì ngừng đếm. Tab bị che thì ngừng, trừ khi đang phát băng hoặc đang thu âm. Đang bấm vào khung PDF thì chờ 5 phút, vì web không thấy được thao tác bên trong PDF. Lưu ở `state.ielts.studyTime[ngày][kỹ năng]` (giây). Trang nào tính vào kỹ năng nào: `studySkillOf`; trang danh sách không tính.
- Bài chiến thuật và bài theo dạng đề (`lessonRunState`): xong khi xem hết các phần, đọc đủ lâu (250 chữ/phút, từ 1 tới 5 phút) và chấm ít nhất một bài tập của bài đó (unit sách, đề mẫu, đề đúng dạng, bài viết hoặc bài nói đúng Task, Part). Đề thi thử không tính. Bài bỏ trống quá nửa số câu có dấu `few`: vẫn hiện nhưng không tính. Lưu ở `state.ielts.lessonRun`, ngày xong vẫn ở `readStrategies`.
- Điểm thấp vẫn tính là xong; bài ở lại "Bài đang luyện" như cũ (`C.lessonsInTraining`).
- Lộ trình (`ieltsRoadmapSync`): đọc bài, Sổ lỗi, làm lại câu sai, viết, nói, thi thử nói tự xong khi có bằng chứng; phát âm qua `ieltsRoadmapFinish`; Listening/Reading và Luyện đọc đánh dấu lúc nộp bài như trước. Mỗi việc nhớ bằng chứng ở `task.by` để hiện điểm và nút Xem lại. Việc tuần sau chỉ tính khi người học đã mở nó (`task.open`).
- "Làm trên giấy" và "Bỏ" đi qua `ieltsRoadmapHand`: việc đọc bài đổi cùng dấu "đã học" của bài, nếu không lần xét sau việc lại tự xong.
- Bài kỹ năng và bài ngữ pháp: trả lời dưới một nửa số câu thì không tính là đã học.

**Giao diện:**
- `js/do-hoc.js` (`TramDoHoc(K)`, dựng trong `boot()`, biến `DH`) và `css/do-hoc.css`: đồng hồ, khối tiến độ đầu bài học (`DH.track`), phần đọc và bước đã làm gập lại (`DH.doc`, `DH.step`) nên mở lại là thấy ngay bước chưa xong, bảng giờ học tuần (`DH.weekHtml`).
- `studySync()` trong `js/app.js` chạy mỗi 5 giây khi dữ liệu vừa đổi và ngay sau khi chấm bài.
- Lộ trình: hết ô tick, mỗi việc ghi "Đã làm 23/12, đúng 9/13" hoặc còn thiếu gì. Link "Làm lại N câu" mở `#/ielts/on?viec=<id việc>`, chỉ hỏi các câu của việc đó.
- Bài kỹ năng, bài ngữ pháp, Sổ lỗi: dòng "Đã làm <ngày>, đúng x/y" và xem lại đúng bài mình đã làm (từ lần làm sau 23/12, lần cũ chưa lưu câu trả lời).
- Giờ học thật hiện ở Lộ trình, Tiến độ và đầu trang từng kỹ năng, kèm số câu, số bài đã chấm.

**Lỗi cũ sửa kèm:** nút "Câu tiếp theo" ở Ôn câu sai không ăn khi đang ở đúng địa chỉ đó.

Test: `tests/do-hoc.test.js`. Không đổi `server/`, tải lại trang là dùng được.

## Đưa các bộ Vol, Forecast và đề Codex tải vào web (23/12/2026)
Người dùng yêu cầu: chờ Codex tải xong thì đưa hết đề vào đúng chỗ trong web, học được như các đề khác, bốn cửa sổ Claude cùng làm, rồi test kỹ.

**Đã có trong kho** (file khai nằm cạnh PDF trong `data/user/ielts/`, không lên git)

| Thư mục | Nghe (Part) | Đọc (Passage) | Viết (bộ) | Nói (bộ) | Bài hướng dẫn |
|---|---|---|---|---|---|
| `IELTS VOL - Original Exams 01-09` | 46 | 99 | 81 | 157 | 3 |
| `IELTS VOL - Recent Actual Tests` | 162 | 112 | 138 | 62 | – |
| `IELTS VOL - Forecast 2026` | – | – | 139 | 287 | – |
| `IELTS Academic - Free practice 23-12` | 8 | 14 | 34 | 3 | 17 |
| `IELTS Vocabulary - C1 va chu de 23-12` | – | – | – | 12 | 24 |
| `IELTS VOL - MOTA 01-10` | 185 | 143 | – | – | – |
| `IELTS VOL - IZONE 09-10` | 17 | 25 | – | – | – |
| `IELTS VOL - Engnovate` | 49 | 1 | – | – | – |
| **Cộng** | **467** | **394** | **392** | **521** | **44** |

**Luật mới của kho đề**
- Đề không có nguồn chính thức mang `"src": "cong-dong"`: có nhãn "đề cộng đồng", xếp sau sách, không lấy điểm làm band. Đề tự soạn và đề sách vẫn học trước.
- Lịch Nghe, Đọc tối đa 14 phần mỗi kỹ năng mỗi tuần (`IELTS_LR_DOSE.max`). `ieltsLRDose` đi hết từng tuần tới mốc; đề cộng đồng nào không kịp thì thành "làm thêm" (`skills[sk].over`, hàng `them-nghe`, `them-doc` trong `ieltsBankWorkload`), đề sách và đề tự soạn không bao giờ bị bỏ. Viết, Nói cũng vậy (`them-viet`, `them-noi`).
- Phần trùng với đề đã có thì khai `dupOf`, `secPages` 0, không hiện hai lần. Đề có phần in thiếu câu khai `missQ`; hai bộ đáp án ghi khác nhau thì nhận cả hai kiểu "A / B" và ghi `keyNotes`.
- Chấm nhận các cách viết khác của cùng một đáp án (số viết chữ, Anh hay Mỹ, gạch nối, tiền, phần trăm, ngày); bài tập ngữ pháp vẫn chấm chặt.
- Phân số trong đáp án ("2 1/2 hours", "¼") được giữ nguyên cụm, không tách ở dấu gạch chéo (`ieltsFrac`). Thử bộ chấm trên cả 11.573 đáp án của kho: nhận mọi đáp án của chính nó, không nhận đáp án câu khác, không nhận sai chính tả hay thiếu chữ.

**Bản đề đã dọn:** PDF của MOTA in sẵn đáp án và số câu lệch, nên web mở bản `… - co so cau.pdf` (147 file) nằm cạnh bản gốc: đã che đáp án, đánh lại số câu, in bù chỗ mất chữ. IZONE có bản `… - Questions - sach.pdf`. File Codex tải giữ nguyên, không sửa, không xóa.

**Đề Đọc Original Exams Vol 8** (Test 3, 6, 7, 8, 9, 10, 12) in ô vuông không kèm chữ cái ở câu trắc nghiệm, trong khi đáp án là chữ cái. Web mở bản `Test N - co chu cai.pdf` nằm cạnh bản gốc, đã in thêm A, B, C, D cạnh từng ô; đáp án các câu này đã đối chiếu với bài đọc.

**Đề Nghe Recent Actual Tests Vol 6 và Vol 2** in sai vài số câu và chữ cái. Nặng nhất là Vol 6 Test 5 câu 27–30: hộp chọn in "D" trong khi đáp án là "P", người học làm theo đề thì bị chấm sai. Web mở bản `Listening Vol 6 - sua so.pdf`, `Listening Vol 2 - sua nhan.pdf` nằm cạnh bản gốc, chỉ sáu trang khác bản gốc.

**Hai đề Original Exams in sai số câu:** Vol 9 Test 1 Đọc (ô câu 7 in số 6) và Vol 5 Test 10 Nghe (câu 9 không in số). Web mở bản `… - sua so.pdf`, `… - them so 9.pdf` cạnh bản gốc, mỗi file chỉ khác một con số.

**Viết, Nói:** 913 bộ (1.287 phần) đã đối chiếu với ảnh trang đề, sửa 53 bộ, thêm 3 thẻ Forecast bị sót. Sau đó mở từng phần trên web: đề đúng chữ đã khai, hình hiện đủ, link mở đúng trang, gõ bài hoặc bấm nói rồi nộp đều chạy, không phần nào lỗi.

**Đáp án chấm khác bản in:** danh sách và lý do nằm ở `data/user/ielts-de-nhap/ghi-chu-dap-an.md` (không lên git vì là đáp án của sách); trong web hiện ở trang chấm và trang xem lại bài. Phần không có đáp án in thì Claude giải từ bài đọc hoặc lời thoại (`selfKey`), web ghi rõ điều này ở trang làm bài. Câu chứng minh của từng đáp án tự giải nằm ở `cauChungMinh` trong `ielts-de-nhap/sua-dot2/vol-chung.json`.

**Băng của đề đợt hai:** mỗi test một file, mốc từng Part (`audioAt`) dò bằng khoảng lặng rồi nghe kiểm bằng Whisper. Mốc của 251 Part ở ba thư mục MOTA, IZONE, Engnovate nằm trong `ielts-de-nhap/cong-cu/moc2.json`, `khai2.py` đưa vào `de-nghe.json`.

**Không đưa vào được**
- Nghe: ba test chỉ có băng mà không có trang đề: Vol 1 Test 5 (Part 3, 4), Vol 3 Test 3, Vol 5 Test 8. Các test khác thiếu ở đợt một (file .docx, thiếu băng hoặc thiếu đề) đều đã được MOTA, IZONE hoặc Engnovate bù cùng số Vol, số Test.
- Nghe: 12 Part của IZONE Vol 10 không có băng (Test 1 Part 2; Test 3 cả bốn Part; Test 4 Part 2–4; Test 5 Part 1; Test 8 Part 2, 4; Test 10 Part 2). Năm Part trong đó có lời thoại in.
- MOTA Vol 3 Test 7 Part 1: file băng đi kèm là của Vol 2 Test 7 nên không khai.
- Part trùng với đề đã có (cùng đề, khác bộ) khai `dupOf`, không hiện hai lần.
- Original Exams Vol 1 Test 9 Nghe: hộp chọn của câu 27–30 in chữ C hai lần, nên Part 3 mở bản MOTA của cùng bài (`secPdfs`), hộp in đủ A–F.
- Vài trang in hỏng nhẹ nhưng vẫn làm được: MOTA Vol 6 Test 1 Đọc câu 1–8 (dòng chọn ghi A–H, danh sách chỉ tới F), IZONE Vol 10 Test 3 Đọc câu 20–23 (danh sách thiếu mục E), IZONE Vol 9 Test 1 Nghe câu 18–20 (danh sách bỏ qua chữ F).

**Công cụ** ở `data/user/ielts-de-nhap/cong-cu/`: `khai2.py R|L [--ghi]` dựng lại `de-doc.json`, `de-nghe.json` của ba thư mục MOTA, IZONE, Engnovate từ `ielts-de-nhap/sua-dot2/*.json` (sửa đáp án thì sửa ở đó, đừng sửa thẳng file khai); `ds_nghe.py` lập danh sách Part và mốc; `kiem_moc.py`, `so_moc.py` nghe kiểm mốc; `chep2.py` chép băng cả Part; `node scripts/kiem-de-json.js` kiểm file khai.

## Bài học chỉ mở đúng phần của unit sách (23/12/2026)
Người dùng báo: bài Writing "Task 1: bố cục 4 đoạn" (`w1-tong-quan`) lại bắt học bài nghe. Nguyên nhân: web gắn nguyên unit sách vào bài học, mà unit nào của "Cambridge Grammar for IELTS" cũng mở đầu bằng bài nghe; máy lại không có băng của cuốn này. Rà hết 206 chỗ học không phải Listening: 82 chỗ có unit mở ra gặp trang nghe trước.

- `server/book-parts.js`: bảng loại phần (nghe, đọc, viết, nói, ngữ pháp, từ vựng, phát âm, khởi động) của từng trang và từng bài trong 15 cuốn, đã đối chiếu ảnh trang. Chỉ có số trang, số bài, loại; không chép nội dung sách. Server gửi kèm mỗi unit ở trường `phan`.
- Bài học chỉ mở, chỉ chấm điểm và chỉ tính "đã làm" các phần đúng với nó (`btNeed`, `btKinds`, `btPageIn`, `btSettle` trong `js/core.js`; mã bài ghi dạng `gfi:11|viet,np`). Phần nghe và phần khác gập ở cuối khối hoặc cuối trang, ghi "không bắt buộc". Sách không có băng thì nói thẳng và cho mở lời thoại.
- Bài đã làm trước đó giữ nguyên, chỉ thêm điểm từng phần vào trường `k` (`btSplit`, `btSplitPages`).
- Server cũ chạy với giao diện mới: trang vẫn mở, nhắc mở lại `start.bat`; bài làm vẫn lưu nhưng chưa tính cho bài học.
- Sửa kèm: bản scan "Vocabulary for IELTS Advanced" thiếu trang in 72, 73 nên unit 13–25 từng mở lệch hai trang.
- Thêm sách hoặc gắn unit mới thì ghi loại phần vào bảng rồi chạy `tests/phan-unit.test.js`.

## Máy tắt ba lần trong ngày (23/12/2026)
Xem trong nhật ký Windows và báo cáo pin (`powercfg /batteryreport`):
- 18:20: hết pin. Máy chạy bằng pin từ 16:07 tới cạn, bật lại lúc 18:22 khi đã cắm sạc.
- 15:30: rút sạc rồi gập máy (máy ngủ), mở lại lúc 15:55, tới 16:07 thì khởi động lại đột ngột, không rõ vì sao.
- 12:48: đang cắm sạc, pin đầy, không rõ vì sao. Không có lỗi phần cứng hay file lỗi nào được ghi lại.

Dữ liệu học và git không hỏng sau cả ba lần (đã kiểm: mọi file JSON trong `data/user/` đọc được, `git fsck` sạch).

Máy có 16 GB RAM mà nhiều cửa sổ cùng làm, nên việc nặng (trình duyệt thử, Whisper, chạy cả bộ `tests/`) xếp hàng, mỗi lúc một việc; máy chạy bằng pin dưới 35% thì hàng đợi chờ cắm sạc:
`node data/user/ielts-de-nhap/cong-cu/xep-hang.js "tên phiên" -- node tests/abc.test.js`
Khóa thứ hai (`may-ban-kem.lock`) cho việc nhẹ như OCR của Windows chạy kèm một việc nặng. Người dùng mở lại web bằng `start.bat` sau khi máy tắt.

## Lỗi tìm ra khi thử lại cả web (23/12/2026, chiều)
- **Phòng Nói mở bằng link thì mọi nút đều liệt** (kho đề, kế hoạch ngày `de=tiep`, bài đầu vào `de=dau-vao`). Câu hỏi đã có sẵn thì phòng nói hiện ngay trong lệnh mở, rồi trang danh sách gắn nút của nó đè lên. Có từ b3c0340, trước giờ ít gặp vì bộ mới phải chờ AI đọc; 521 bộ mới đều có sẵn câu hỏi nên bộ nào cũng dính. Lệnh mở thẳng giờ đứng cuối `ieltsSpeakingBookForm`; `tests/phong-noi-mo-thang.test.js` giữ thứ tự này.
- **Đề khai lại cách chia câu** (`secQ`, `missQ`) mà người học đã làm trước đó: phiếu theo cách chia mới, đáp án và điểm theo cách chia cũ (phiếu 14 ô, chấm 14/15). `ieltsSplitOf` trong `js/core.js` quyết định một cách chia cho cả phiếu, đáp án và điểm.
- **Đáp án có phân số** ("2 1/2 hours") bị tách ở dấu gạch chéo nên nhận nhầm "2 hours", báo sai "2 1/2 hours".
- **Lịch học hết kho khi sát mốc:** còn vài ngày mà còn cả kho thì trang Tiến độ từng ghi "40 giờ mỗi ngày". Giờ `coveragePlan` có cờ `over` (phần mới chia đều mà quá 16 giờ mỗi ngày) và trang nói thẳng là không kịp, chỉ ghi còn bao nhiêu.

**Đã thử trên bản sao dữ liệu thật:**
- 93/93 file trong `tests/` đạt, `check-content.js` và `kiem-de-json.js` 0 lỗi.
- Từng Passage, từng Part mới của cả hai đợt: mở, điền đáp án đúng, nộp, điểm web chấm khớp. 1.287 phần Viết, Nói mở và nộp được.
- 268 trang bài học, ngữ pháp, từ vựng và 183 trang còn lại, ở cỡ máy tính (1200 px) và điện thoại (375 px): không lỗi JS, không tràn ngang.
- Kế hoạch ngày ở năm ngày giả: 24/12/2026, 04/01, 15/03, 21/06 và 27/09/2027.
- AI thật (Gemini) giải thích ba câu sai: đúng. Chưa thử: micro và giọng thật, điện thoại thật, AI đọc hết mọi unit sách.

## Điện thoại (23/12/2026, chiều)
Chỉ đổi giao diện, tải lại trang là dùng được.
- Trang làm đề Nghe, Đọc trên màn hẹp có thanh dính `.ie-nhanh`: giờ còn lại, số câu đã điền, nút nhảy giữa đề và phiếu. Trước đó thanh giờ dính ở mép 0 nên bị thanh đầu trang che mất.
- Trang sách nằm ngang (hai trang một tờ, đề mẫu chụp từ bài thi máy) phóng to 3,6 lần, trang đứng 1,7 hoặc 2,2 lần (`C.btZoom`).
- Phòng thi có nút nộp ở cuối phiếu. Dòng gập có mũi tên để biết là bấm được. Danh sách bài đã làm: điểm dưới 60% không còn tô xanh.
- Luyện đọc: đồng hồ dính đúng dưới thanh đầu trang, cả trên máy tính.
- Đã thử ở 375 px trên trình duyệt: 168 trang và 7 phần đề làm trọn. Chưa thử trên điện thoại thật có bàn phím ảo.

## Mỗi ngày học bao nhiêu sau khi thêm đề (đo 23/12/2026)
Từ 04/01/2027 lịch giao 14 Part Nghe và 14 Passage mỗi tuần. Nếu từ nay không học gì thêm thì ngày thứ Hai 04/01 có 14 bước, khoảng 8 giờ 18 phút, trong đó Nghe hoặc Đọc 80 tới 120 phút. Đề tự soạn và đề sách đứng trước, đề cộng đồng sau cùng; khoảng 120 Part Nghe cộng đồng không kịp mốc nên là "làm thêm". Nếu bỏ hết đề cộng đồng khỏi lịch thì còn 7 Part và 5 Passage mỗi tuần. **Người dùng chốt 23/12/2026: giữ đề cộng đồng trong lịch.**

## Học từ trước khi làm bài, định mức mỗi ngày, dồn việc, Tủ sách vào lịch (24/12/2026)
Người dùng nêu bốn việc:
1. Vào bài Writing, Listening không hiểu từ nên không làm được. Web phải quét hết từ B2–C1 của các bài trong ngày, bắt học trước, học xong mới cho làm.
2. Chưa phải cuốn sách nào cũng được dùng hết.
3. Chưa thấy một ngày cần học mấy bài. Trong một bài Writing có cả bài tập hướng dẫn lẫn luyện đề, không biết làm cái nào.
4. Việc hôm nay chưa xong thì dồn qua ngày mai.

Làm ở nhánh `viec/hoc-tu-truoc`. Có đổi `server/` nên phải mở lại `start.bat`. Mới bấm F5 mà server còn bản cũ thì web không khóa bài nào, chỉ nhắc mở lại (dấu nhận biết: server mới luôn trả `settings.preVocab` là true hoặc false, server cũ thì không có).

### 1. Học từ trước khi làm bài
- Bước đầu ngày là "Học trước N từ B2–C1 của bài hôm nay" (`vocab_pre`). Trang riêng `#/tu-vung/truoc-bai`, cũng là một tab trong mục Từ vựng, liệt kê từng bài hôm nay còn mấy từ.
- **Quét:** `C.preJobs` lấy mọi bài biết trước của các bước hôm nay (`C.stepItems`): bài học, ngữ pháp, unit sách, đề tự soạn, đề trong sách kèm lời thoại, bài đọc, đề Viết, đề Nói, Vá lỗi, Nghe chép. Kết quả nằm ở `state.ielts.pre`, chỉ giữ của hôm nay.
- **Chữ của trang sách:** `POST /api/ielts/chu-trang` (`server/chu-trang.js`). PDF có lớp chữ thì PyMuPDF lấy thẳng; trang scan thì bộ nhận chữ có sẵn trong Windows đọc (`server/ocr_win.ps1`), khoảng 2 giây một trang, không cần mạng, không tốn lượt AI. Đọc một lần rồi nhớ ở `data/user/chu-trang/`.
- **Chọn từ:** cùng bảng cấp của kho từ (CEFR-J, Oxford 5000, Octanove, English Vocabulary Profile), lấy từ B2 hoặc C1 chưa học, gồm từ ghép như climate change (`preScan`, `prePairs`). Chính tả Anh và động từ bất quy tắc đưa về dạng gốc.
- **Học:** lướt 20 từ một màn để bỏ từ đã biết, AI soạn nghĩa cho từ còn lại (`word_pre_batch`, 20 từ một lượt, thường 25–40 giây), xem từng nhóm 8 từ, rồi chọn nghĩa và đặt vào câu. Đúng cả hai lượt là xong từ đó.
- **Vào sổ từ:** từ vừa học vẫn là từ mới, đứng đầu hàng "Học từ mới" những ngày sau rồi mới vào hộp ôn. Từ bấm biết rồi thì 30–90 ngày sau web hỏi lại.
- **Khóa:** `tt().gate` (cả trang) và `tt().gateHtml` (phần bài tập trong trang). Phần lý thuyết vẫn đọc được. Câu của đề Nghe, Đọc, Nói không hiện trước (`an: true`).
- **Không khóa:** bài đang làm dở, phần đã làm rồi, ôn tập, thi thử, giám khảo thử, bài đầu vào, làm cả đề để đo điểm (trừ đề nằm trong kế hoạch hôm nay). Bài web không đọc được chữ thì cũng không khóa và nói lý do.
- Tắt được trong Cài đặt: "Bắt học từ trước khi làm bài", mặc định bật.
- Cụm động từ (carry out, give up) làm ngay sau đó, xem mục 5. **Chưa làm:** các loại cụm khác (in terms of, as a result).

### 2. Tủ sách vào lịch
- Nguyên nhân: 15 cuốn có bảng unit nhưng unit chỉ là phần đọc thêm cạnh bài học, nên trong 608 unit (khoảng 222 giờ) chưa unit nào được học xong.
- Bước mới `ielts_sach` "Làm N unit trong sách" (`C.bookStep`, `COVER_RULES.sach`): số phút còn lại của mọi cuốn chia đều tới 31/08/2027, trung bình 53 phút một ngày, tối đa 4 unit; hai tuần khởi động mỗi ngày 1 unit. Unit gắn với bài học và chủ điểm hôm nay đi trước, rồi unit làm dở, rồi cuốn đang đi chậm nhất.
- Unit tính xong khi đã làm đủ phần làm được (`C.bookUnitList`). Unit chỉ có bài nghe mà máy không có băng thì để làm thêm.
- Trang Tủ sách có bảng từng cuốn học tới đâu và bảng sách đề; Tiến độ có dòng Tủ sách.
- Không chia vào lịch: Practical English Usage và Oxford Collocations Dictionary (tra cứu), Cambridge 1–9 (đề cũ), C1 Advanced (kỳ thi khác).

### 3. Định mức hôm nay, kế hoạch của từng bài
- Trang Hôm nay có khối "Định mức hôm nay" (`C.dayNorm`, `normHtml`): mỗi loại việc cần mấy, xong mấy, tên từng bài, bấm vào tên là mở.
- Trong mỗi bài học có danh sách đánh số (`C.lessonTasks`, `planHtml` trong `js/do-hoc.js`): học từ, đọc bài, bài tập hướng dẫn, đề mẫu, luyện đề. Việc chưa cần làm hôm nay tách riêng bên dưới.
- **Đề mà nút của bước mở ra phải đúng là đề đã quét từ.** Bước Viết và Nói từng lệch: nút lấy đề kế tiếp bất kỳ hoặc mở lại đề Task khác, còn phần quét lấy theo dạng của bài học đang luyện. Giờ cả hai dùng chung `C.ieltsWStepRefs` và `C.ieltsWDraftKeep`.

### 4. Dồn việc
- Phần chưa xong của ngày trước cộng vào ngày sau (`C.planDebt`, `C.carrySteps`), chỉ với bước có định mức cố định (`CARRY_KINDS`). Từ đến hạn, mục ôn, việc lộ trình đếm theo phần còn lại nên vốn đã tự dồn.
- Mỗi ngày trả thêm nhiều nhất bằng một định mức, tổng nợ tối đa 7 ngày, tính từ 24/12/2026. Ngày thi thử không trả nợ.
- Bỏ được từng bước ("Bỏ phần dồn") hoặc cả ngày ("Bỏ hết phần dồn" dưới khối Định mức). Đã "Giảm một nửa" thì phần giảm không thành nợ.
- Áp dụng cho cả khu Sự nghiệp (Kotlin, phỏng vấn, DSA).

### 5. Cụm động từ trong bài cũng phải học trước
Người dùng bấm "Quét cụm động từ" ngay sau bốn việc trên. Có đổi `server/` nên phải mở lại `start.bat`. Server còn bản cũ thì web vẫn chạy, chỉ chưa nhận cụm.
- **Lấy cụm nào:** `server/cum-dong-tu.js` dựng bảng 297 cụm, gửi xuống trang ở `path.pvs`. Lấy cụm có nghĩa mức B2 hoặc C1 theo English Vocabulary Profile và Oxford Phrase List, thêm cụm chỉ có mức B1 nhưng nằm trong 150 cụm hay gặp nhất của PHaVE List (carry out).
- **Bỏ cụm nào:** cụm chỉ có mức C2; cụm có nghĩa A1–A2 (trừ pick up, take off); động từ B2–C1 đi với giới từ (rely on, vì web dạy sẵn rely); danh sách `BO` trong file đó (go back, focus on).
- **Nguồn:** `data/user/import/wordlists/evp/EVP-phrasal-verbs.json`, 728 dòng đủ mọi mức, không đưa lên git. Thiếu file thì tạm dùng phần phrasal verb trong `EVP-B2-C1.json`.
- **Nhận ra trong câu:** `C.prePvFind` nhận mọi dạng chia và cụm có tân ngữ chen giữa (carry the plan out). Đo trên 141 bài sách và đề: trung bình 2,9 cụm một bài, nhiều nhất 17 (unit 6 của English Phrasal Verbs in Use); đọc từng câu thì khoảng 94% đúng là cụm động từ.
- **AI xem lại câu:** lúc soạn nghĩa (`word_pre_batch`), gặp chỗ không phải cụm động từ (went through the gate) thì AI trả `real: false`. Bài còn câu khác có cụm đó thì AI xét tiếp câu ấy (`prePvNext`, mỗi cụm giữ tối đa ba câu), hết câu thì cụm rời khỏi bài (`prePvDrop`). Câu đã xét được nhớ ở `pvKo` (`prePvLoose`) để không hỏi lại. Câu có nhiều tên riêng hoặc chữ máy nhận sai thì chỉ đưa AI đọc, không hiện cho người học.
- **Lúc học:** màn lướt có nhóm "Cụm động từ" riêng, cụm nhiều nghĩa ghi các nghĩa ở dưới. Thẻ học có mẫu dùng (carry out sth / carry sth out). Khi kiểm, cả bốn lựa chọn đều là cụm.
- Bài đã quét bằng bản cũ trong ngày thì tự quét lại (`pv: 1` là đã quét có cụm).
- **Sửa thêm về câu mẫu:** câu lấy từ bài tự soạn không còn dính dấu `**` (`preJsonText`); câu bài tập có chỗ trống dạng "(3)" không đem ra cho xem nữa (`preSentOk`).
- Mô phỏng mỗi ngày 10 bài ngẫu nhiên trong 141 bài đó: ngày đầu khoảng 24 cụm chưa gặp, sau hai tuần còn 5.

### Mỗi ngày dài thêm bao nhiêu
Đo trên bản sao dữ liệu thật, khu IELTS, phút mỗi ngày, chưa gồm học từ trước:

| Ngày | Trước | Sau |
|---|---|---|
| 25/12/2026 | 310 | 379 |
| 05/01/2027 | 536 | 605 |
| 07/01/2027 | 577 | 646 |
| 10/02/2027 | 616 | 685 |

Ngày 24/12 không làm gì thì 25/12 thành 483 phút vì có phần dồn. Học từ trước: ngày giả 05/01 có 281 từ phải lướt trong 18 bài, 236 từ trong đó nằm ở hai bài đọc; web ước 30–60 phút tùy số từ đã biết, giảm dần khi sổ từ dày lên.

### Đã thử
- 94/94 file trong `tests/` đạt; phép thử mới: `tests/tu-truoc.test.js`, `tests/dinh-muc.test.js`, thêm ở `hai-tab`, `hinh-trong-de`, `phong-noi-mo-thang`, `prompts`, `ielts`.
- Trình duyệt, trên bản sao dữ liệu thật, cỡ máy tính và 375 px, nền sáng và tối: học hết từ của một unit rồi vào làm; khóa và mở từng loại bài; tắt rồi bật trong Cài đặt; server cũ với giao diện mới; các ngày giả 25/12, 05/01 và 17/01 (ngày thi thử).
- Cụm động từ (`tests/cum-dong-tu.test.js`, 95/95 file đạt): học hết từ và cụm của một bài đọc và một unit sách rồi vào làm; máy nhận nhầm thì AI bỏ đúng, bài khác dùng cụm đó thật thì vẫn dạy; AI thật xét 100 câu lấy từ sách và đề.
- Chưa thử: điện thoại thật; độ đủ của chữ nhận từ sách scan mờ. "Cambridge Grammar for IELTS" scan mờ nhất nên có thể sót từ.
