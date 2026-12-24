# Trạm học: hướng dẫn cho chatbot làm việc trong repo này

## Người dùng
- Trả lời bằng **tiếng Việt**, giọng thân mật ("tui"/"bạn"). Giao diện và nội dung cũng viết bằng tiếng Việt.
- Họ là sinh viên năm cuối, đang làm khóa luận (nộp 31/12/2026) và chuẩn bị thực tập Android / React Native.
- Đã thi TOEIC Speaking & Writing ngày 16/12/2026. Mục tiêu tiếng Anh giờ là **IELTS Academic overall 7.5** (Listening/Reading 8.0, Writing/Speaking 7.0, không kỹ năng nào dưới 7.0; chốt 18/12/2026). Mốc nội bộ sẵn sàng thi 30/09/2027, thi thật tháng 10–11/2027. Khu IELTS ở `index.html`, khu Sự nghiệp (phỏng vấn, DSA, Kotlin, RN, dự án, khóa luận) ở `su-nghiep.html`, chung dữ liệu. Bản web lúc thi TOEIC giữ ở nhánh `toeic-sw-ky-niem` (tag `toeic-sw-2026-12-16`), không sửa nhánh đó.
- Listening và Reading dùng sách Cambridge người dùng tự có (đặt PDF/audio vào `data/user/ielts/` hoặc chỉ thư mục trong Cài đặt → `cambridgeDir`). Không chép đề, đáp án hay transcript của sách vào repo. Dữ liệu người học tự nhập nằm trong `data/user/`.
- **Mọi tài liệu học phải có nguồn uy tín** (ielts.org, Cambridge, British Council, IDP, từ điển Cambridge/Oxford, nghiên cứu đã duyệt). Bài học, chiến thuật, sổ lỗi, nhóm phát âm mang mảng `sources` `{ label, url }`; `scripts/check-content.js` báo lỗi khi thiếu hoặc khi nguồn ngoài danh sách `SOURCE_HOSTS`. Câu nào không kiểm được thì bỏ, không thêm số liệu "thường gặp" hay mẹo tự nghĩ. Thi thử dùng Cambridge 15 trở lên, 10–14 luyện theo dạng, dưới 10 không đưa vào kế hoạch.
- Writing và Speaking có 17 bài học tự soạn trong `data/ielts/lessons.json`. Listening và Reading có 19 bài chiến thuật tự soạn trong `data/ielts/lr-strategies.json`. Luyện đọc (`#/ielts/doc`) dùng bài học thuật AI soạn mới (kho `ielts_r_set`), không chép sách. Từ vựng 20 chủ đề IELTS (240 từ + 38 idiom chỉ để nhận ra khi nghe, đọc) nằm ở `data/wordlists/ielts-topics.json`: cấp CEFR theo Oxford 5000 (`wordlist`, `cefr`), từ ngoài Oxford 5000/OPAL là từ chuyên đề thuộc Kho mở rộng, không gắn nhãn band cho từng từ. Đề luyện Writing/Speaking lấy trong sách người học tự có trước (Cambridge 10–14, Trainer 2, Official Guide; AI đọc đề từ bản scan một lần rồi lưu ở `data/user/ielts-book-ws.json`), hết đề phù hợp mới để AI soạn mới, hoặc người học tự nhập. Task 1 dạng bản đồ và quy trình dùng hình trong sách.
- Bài học ngữ pháp tự soạn cho các chủ điểm trong `data/grammar/topics.json` nằm ở `data/grammar/bai-hoc/<nhóm>.json`, hiện ngay trong trang chủ điểm (giải thích, ví dụ, bài tập web tự chấm). Sửa xong chạy `node scripts/build-bai-ngu-phap.js` để kiểm và dựng mục lục.
- Bài kỹ năng tự soạn (Viết, Nói, Đọc, Nghe, phát âm, cách dùng từ) nằm ở `data/ielts/bai-hoc/<nhóm>.json`, trang `#/ielts/bai-hoc`, cùng định dạng và cùng lệnh dựng mục lục với bài ngữ pháp. Bài mới nên lấy từ danh sách trong `docs/viec-lam-tiep.md`; `docs/kiem-ke-pdf.md` ghi PDF hoặc unit nào đã thành bài nào.
- **Nhãn độ khó:** trường `level` `{ cefr, band, why }` của bài học, `why` ghi căn cứ (English Grammar Profile, English Vocabulary Profile, band descriptors). Không tìm được căn cứ thì ghi `noLevel`, không đoán.
- **Kế hoạch ngày tự chia theo kho:** phần mỗi ngày tính ngược từ số còn lại và hạn xong (`C.coveragePlan`, mốc 30/09/2027). Thêm bài, đề hay từ vào kho thì phần mỗi ngày tự tăng, không phải sửa kế hoạch. Đổi hàm chia lịch thì chạy `tests/chia-lich.test.js` (phép thử đi hết 283 ngày).
- Đề luyện trong sách khai bằng `de.json` cạnh PDF (trang, đáp án, dạng câu, đoạn audio từng Part). `node scripts/dat-de-json.js` xem trước việc chép `de.json` từ `data/user/ielts-de-nhap/` vào thư mục sách, thêm `--ghi` mới chép, không đè file có sẵn.
- Một thư mục sách khai đề ở nhiều file được: `de.json` và `de-<tên>.json` ở gốc thư mục, mỗi file tối đa 256 KB. Các khóa ghi ở chú thích trên `ieltsManifestTests` trong `js/core.js`. Sửa hay thêm file khai xong phải chạy bộ kiểm, 0 lỗi mới dùng: `TRAM_USER_DIR='E:\ai-thucchien\data\user' node scripts/kiem-de-json.js`.
- Đề không có nguồn chính thức (bộ Vol, Forecast, IELTS Buddy) phải ghi `"src": "cong-dong"`: web gắn nhãn "đề cộng đồng", xếp sau sách có nguồn, không lấy điểm làm band gần nhất. Đề dự đoán ghi thêm `"duDoan": "Q3/2026"`, chỉ để làm thêm, không chia vào lịch. Bài trùng với đề khác khai `dupOf` để không giao hai lần. Sửa đáp án khác bản in thì ghi lý do vào `keyNotes`, mở đầu bằng "Câu N".
- Lịch Nghe, Đọc tối đa 14 phần mỗi kỹ năng mỗi tuần (`IELTS_LR_DOSE.max` trong `js/core.js`): đề tự soạn trước, rồi đề sách, đề cộng đồng sau cùng. Đề cộng đồng không kịp mốc thì tự thành "làm thêm", web không báo trễ; đề sách và đề tự soạn không bao giờ bị bỏ khỏi lịch.
- Ba thư mục `IELTS VOL - MOTA 01-10`, `IELTS VOL - IZONE 09-10`, `IELTS VOL - Engnovate`: `de-doc.json` và `de-nghe.json` do công cụ dựng ra. Sửa đáp án, dạng câu, mốc băng thì sửa trong `data/user/ielts-de-nhap/sua-dot2/*.json` rồi chạy `data/user/ielts-de-nhap/cong-cu/khai2.py R|L --ghi`, đừng sửa thẳng file khai. File `… - co so cau.pdf`, `… - sach.pdf` là bản web dùng (đã che đáp án in sẵn, đánh lại số câu); bản gốc nằm cạnh, giữ nguyên.
- Sách ngữ pháp, từ vựng và Collins trong Tủ sách được gắn theo unit vào chủ điểm ngữ pháp, chủ đề từ vựng và bài học (`server/book-units.js`, chỉ lưu tên unit và số trang). Album từ của unit dựng bằng `scripts/build-book-units.js` vào `data/user/wordlists/`, không đưa lên git.
- Bài tập in trong unit sách và đề mẫu chính thức được làm, chấm ngay tại bước học (`js/bai-tap.js`, `css/bai-tap.css`, nhóm `bt*` trong `js/core.js`). Trang đề là ảnh cắt từ PDF. AI đọc câu hỏi và đáp án một lần (`ielts_book_ex`), lưu ở `data/user/ielts-book-ex.json`; bài làm lưu ở `state.ielts.exRuns`. Trang bài tập, trang đáp án, lời thoại và thư mục audio của từng unit khai trong `UNIT_PAGES` (`server/book-units.js`). Chưa soát hết mọi unit, nên khi sửa số trang phải đối chiếu ảnh trang sách.
- Unit sách hay trộn nhiều kỹ năng, nên `server/book-parts.js` ghi loại phần của từng trang, từng bài (nghe, đọc, viết, nói, ngữ pháp, từ vựng, phát âm). Bài học chỉ mở và chỉ tính phần đúng với nó (`btNeed`, `btKinds` trong `js/core.js`), phần còn lại gập ở cuối, không bắt buộc. Thêm sách hoặc gắn unit mới thì ghi loại phần rồi chạy `node tests/phan-unit.test.js`.
- Câu Nghe/Đọc làm sai hiện câu chứa đáp án, bản dịch, lý do và nút phát lại đúng đoạn audio (khối `<cau-sai>`: `js/cau-sai.js`, `css/cau-sai.css`, `server/cau-sai.js`, nhóm `ieltsWhy*` trong `js/core.js`). Trang nào báo sai cũng gọi `whyHtml(spec)`, không chỉ nêu đáp án. Chỗ ôn câu nghe nào cũng phát từ đầu nhóm câu chứa câu đó (`C.ieltsSetAt`, `<nghe-nhom>`) và có nút hiện lời thoại. Lời giải (`ielts_book_why`) và mốc giờ audio (Whisper chạy ở nền) lưu ở `data/user/ielts-book-why.json`, `ielts-nghe-moc.json`, không đưa lên git.
- Web tự tính xong bài học và việc lộ trình từ bài đã chấm, không có ô tick (`js/do-hoc.js`, `css/do-hoc.css`, nhóm "Đo học thật" trong `js/core.js`: `lessonRunState`, `ieltsRoadmapSync`, `studyActive`). Nút tay duy nhất là "Làm trên giấy". Loại bài tập mới phải ghi được điểm và ngày để `lessonWork` đọc, và hiện "đã làm" kèm nút xem lại. Giờ học chỉ đếm khi có thao tác, nghe hoặc nói.
- **Học từ trước khi làm bài** (24/12/2026): web quét từ B2–C1 chưa học trong mọi bài hôm nay, học xong mới mở bài tập (`js/tu-truoc.js`, `css/tu-truoc.css`, nhóm `pre*` trong `js/core.js`, chữ trang sách từ `server/chu-trang.js`; tắt bằng `settings.preVocab`). Thêm loại bài mới thì cho `C.stepItems` trả bài đó và gọi `gate`/`gateHtml` với cùng mã bài. Câu của đề Nghe, Đọc, Nói không cho xem trước (`an: true`). Không khóa thi thử, bài đầu vào, ôn tập, bài đang làm dở.
- **Định mức và phần dồn:** khối "Định mức hôm nay" (`C.dayNorm`), kế hoạch trong từng bài (`C.lessonTasks`), việc chưa xong cộng sang ngày sau (`C.planDebt`, `C.carrySteps`). Bước có định mức cố định mỗi ngày thì ghi vào `CARRY_KINDS`; bước đếm theo phần còn lại thì không, vì vốn tự dồn. Đề mà nút của bước mở ra phải đúng là đề `C.stepItems` trả về (bước Viết dùng chung `C.ieltsWStepRefs`, `C.ieltsWDraftKeep`).
- **Tủ sách vào lịch:** bước `ielts_sach` (`C.bookStep`) giao dần mọi unit của các cuốn có bảng unit, xong trước 31/08/2027 (`COVER_RULES.sach`). Sách tra cứu, Cambridge 1–9 và đề C1 Advanced không vào lịch.
- Tiến độ bốn kỹ năng nằm trong `state.ielts`. Giữ nguyên `attempts` và `mocks` ở cấp gốc của dữ liệu cũ. Giữ mã Paraphrase `q8-mo-bai`, `q11-nhac-lai` và khóa album TSL để đọc được lịch sử học.

## Repo này là gì
Trạm học là web học chạy trên máy:
- Server Node thuần nằm ở `server/`, giao diện HTML/CSS/JS thuần (`index.html`, `js/app.js`, `js/core.js`, `css/`).
- Mỗi trang một nút chính, việc kế tiếp đứng đầu, phần tra cứu gập lại (`foldSections`, `snMore`); CSS riêng của từng khu ở `css/tu-vung.css`, `css/bai-hoc.css`, `css/su-nghiep.css`.
- Trang luyện bốn kỹ năng (`#/ielts/ky-nang/...`, đề tự soạn, Vá lỗi, Viết có hướng dẫn, Nói từng câu, Ôn tập) nằm ở `js/luyen.js` và `css/luyen.css`; `app.js` nối vào qua `LY()`. Đề tự soạn ở `data/ielts/tu-soan/` (dựng mục lục bằng `node scripts/build-tu-soan.js`), ngân hàng câu vá lỗi ở `data/ielts/bai-va.json`, khóa học ở `data/ielts/khoa-hoc.json`.
- Trang gọi server qua `api()` trong `js/app.js`. Việc chờ AI lâu thì server trả mã rồi trang hỏi lại (`server/viec-lau.js`), vì trình duyệt chỉ cho 6 kết nối tới một địa chỉ: vài yêu cầu chờ AI là file nghe không nạp, bài không lưu được. Đừng gọi `fetch` thẳng cho việc AI.
- AI được gọi qua Antigravity CLI `agy`, chỉ dùng model Gemini, không bao giờ dùng model `claude-*`. Mọi model phải từ mức **high** trở lên, không dùng low hay medium (người dùng chốt 22/12/2026; `modelTooLow` trong `server/ai.js` chặn). Mặc định: nhanh `gemini-helium-high`, mạnh `gemini-4-neon-high`, chatbot sửa app `gemini-4-neon-xhigh`.
- Hiện trạng chi tiết và lịch sử từng đợt ghi trong `docs/BAN-GIAO-tram-hoc.md`.
- Nút "Sửa app" trong web là chatbot sửa code (`server/fixbot.js`, `js/fixbot-ui.js`). Nó cho agy sửa trong worktree riêng `<repo>-chatbot` (nếu bạn là agy đang chạy trong thư mục đó thì đúng là nó), Trạm học tự chạy kiểm tra, người dùng xem diff rồi bấm Áp dụng.

Chạy server:
- Bấm đúp `start.bat`, hoặc chạy `node server/server.js --open`, rồi mở http://localhost:8777.
- **Dữ liệu học thật chỉ nằm ở cổng 8777, thư mục `data/user/`** (đã gitignore). Không bao giờ ghi đè `data/user/state.json` hay `data/user/vocab.json`.
- Muốn chạy thử: đặt `TRAM_USER_DIR` trỏ vào thư mục tạm, dùng cổng khác (ví dụ 8780), và nói rõ với người dùng đó là dữ liệu thử.
- Học trên điện thoại cùng Wi-Fi: bật trong Cài đặt → "Học trên điện thoại". Server mở thêm cổng `PORT + 10` (8787) cho mạng nội bộ, phải nhập mã PIN, và chặn "Sửa app", đổi cài đặt (`server/phone.js`). Cổng 8777 vẫn chỉ nhận localhost. Khi thử, đặt `TRAM_PHONE_HOST=127.0.0.1` để không bật hộp hỏi tường lửa.

## Khi người dùng báo nội dung lỗi thời hoặc sai
Làm theo **`docs/sua-noi-dung-loi-thoi.md`**. File đó ghi nội dung nằm ở đâu, các bước sửa, lệnh kiểm tra và cách commit. Tóm tắt:
1. Tìm đúng mục, giữ nguyên `id`.
2. Kiểm bằng nguồn chính thức trước khi sửa. Không chắc thì bỏ câu đó, đừng đoán.
3. Chạy `node scripts/check-content.js`, cộng thêm `node scripts/check-dsa.js` nếu có sửa đề DSA.
4. Commit trên nhánh `tram-hoc-mvp`, rồi báo lại người dùng đã sửa gì, theo nguồn nào.

## Quy tắc chung
- Làm trên nhánh `tram-hoc-mvp`. Không gộp vào `main` hay push khi người dùng chưa bảo.
- Không sửa hoặc xóa gì trong `archive/` (web ôn ĐGNL cũ).
- Logic thuần đặt trong `js/core.js` (hoặc module thuần trong `server/`) và phải có test trong `tests/`. Prompt AI viết trong `server/prompts.js`, mỗi prompt có hàm `validate` và `tier` (`fast` hoặc `strong`).
- Trước khi báo xong:
  - Chạy `node --check` cho mọi file js đã sửa.
  - Chạy mọi file trong `tests/` và xem từng dòng `✗`, không chỉ đọc dòng tổng cuối.
  - Chạy `node scripts/check-content.js`.
- Không thêm thư viện npm, không tải gì từ mạng vào web; web phải chạy offline, trừ phần gọi AI.
- Khi người dùng nói "tui muốn…" là họ đang bàn, chưa phải lệnh. Đưa kế hoạch ra và hỏi trước khi sửa lớn hoặc xóa.
