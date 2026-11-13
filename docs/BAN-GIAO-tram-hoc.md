# Bàn giao: Trạm học (cho phiên Claude Code tiếp theo)

Cập nhật 2026-11-27. Đọc hết file này trước khi làm gì.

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

## Việc còn lại
**Cần người dùng quyết:**
1. Tải bộ ảnh có giấy phép tự do (Unsplash hoặc Pexels, khoảng 40 ảnh) cho Speaking Q3–4 và Writing Q1–5. Phải hỏi người dùng trước khi tải (tên, nguồn, dung lượng).
2. Thi thử đầy đủ: chỉ làm được sau khi có Q3–4 và Writing Q1–5.
3. Commit, và khi nào gộp `tram-hoc-mvp` vào `main` (theo spec thì không trước 30/11; sau đó bỏ `render.yaml`).

**Làm tiếp được ngay:**
4. Thử trên Chrome hoặc Edge thật có micro: Speaking cả 4 dạng (Web Speech nhận chữ có ổn không, nhất là Q1–2) và phỏng vấn trả lời bằng giọng nói.
5. Kiểm lại thẻ theo `docs/cap-nhat-the-kien-thuc.md` trước 11/01/2027 (45 ngày sau 27/11/2026), và xử lý `reports.json` khi có Báo sai.
6. Giai đoạn 3 (sau 25/12): track Kotlin/Android. Chỉ cần thêm khóa vào `tracks` và thêm thẻ, giao diện tự hiện chủ đề mới.

## Gọi agy (Neon) để giao việc code
- `C:\Users\HP\.gemini\bin\agy.exe -p "<brief>" --model gemini-4-neon-xhigh --settings <file.json>`
- Nối tiếp hội thoại: `agy -c -p "..."`. Không chạy hai vòng `-c` cùng lúc.
- File quyền: `{"permissions":{"allow":["read_file(E:\\ai-thucchien)","write_file(E:\\ai-thucchien)","command(node)"]}}`.
  - Viết file này bằng công cụ ghi file, không dùng heredoc của Git Bash vì nó nuốt mất dấu `\`.
  - Lệnh có `|`, `&&`, `;`, `>` sẽ bị từ chối.
- Neon xong thì Claude phải tự xem diff và chạy kiểm tra.

## Chuỗi việc đang chạy nền (từ 2026-11-27 22:56)
- Claude tài khoản mới đang chạy ở chế độ không giao diện, như một tiến trình Windows độc lập với app. Kịch bản là `.claude/jobs/pipeline.sh`, chạy đợt 2 (`prompt-2c.md`) rồi đợt 3 (`prompt-3.md`).
- Tiến độ ghi ở `.claude/jobs/log.txt`. Xong mỗi đợt có báo cáo ở `.claude/jobs/bao-cao-<đợt>.md`; báo cáo đợt 1b nằm ở `bao-cao-1b.md`. Dòng `PIPELINE_DONE` trong log nghĩa là đã xong hết.
- Trong lúc chuỗi còn chạy, đừng mở thêm phiên nào sửa cùng file. Khi xong: đọc các báo cáo, xem `git diff`, chạy `node tests/core.test.js`, thử trên trình duyệt, rồi hỏi người dùng có commit không.
