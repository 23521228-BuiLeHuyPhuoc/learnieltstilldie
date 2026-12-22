# Chia việc 22/12/2026: 5 phiên Claude làm song song

**Trạng thái:** xong, đã gộp vào `tram-hoc-mvp`. Kết quả, số liệu và phần chưa thử ghi ở mục "Học hết kho trước 30/09/2027" trong `docs/BAN-GIAO-tram-hoc.md`. File này chỉ để tra lại cách chia việc.

Người dùng đã duyệt làm hết và cho toàn quyền trong phạm vi hợp lý. Trả lời họ bằng tiếng Việt, giọng "tui/bạn". Phiên điều phối là "Phân công ai-thucchien IELTS learning platform" (gói `ke-hoach`), phiên này gộp nhánh và kiểm thử cuối.

| Gói | Phiên | Nhánh, thư mục (`.claude/worktrees/…`) | Cổng thử |
|---|---|---|---|
| `tu-vung` | Công việc còn dở | `viec/tu-vung`, `tu-vung` | 8821 |
| `kho-de` | Phân công công việc cho hai Claude | `viec/kho-de`, `kho-de` | 8822 |
| `bai-hoc` | Trích xuất nội dung từ PDF | `viec/bai-hoc`, `bai-hoc` | 8823 |
| `ke-hoach` | Phiên điều phối | `viec/ke-hoach`, `ke-hoach` | 8824 |
| `phu` (thêm lúc 11 giờ) | New session | `viec/phu`, `phu` | 8825 |

Gói `phu` thử web như người dùng thật, độc lập với bốn gói kia, rồi vá lỗi tìm được; ngoài ra làm gọn các trang khu Sự nghiệp (`css/su-nghiep.css`).

## Số đo sáng 22/12 trên dữ liệu thật

- Sổ từ 2.990 mục: 1.306 đã vào hộp, 1.684 chờ học (624 là từ IT). Hộp 1: 111, hộp 2: 36, hộp 3: 97, hộp 4: 1.021 (923 đến hạn), hộp 5: 41.
- Hôm nay chỉ giao 11 từ mới. Lý do: `vocabBudgetPlan` lấy 60 phút, tỉ lệ nhớ 62%, ra 27 lượt ôn mỗi từ. Người dùng đã đặt `dailyNewWords` = 20.
- Kế hoạch 22/12 dài 520 phút, trong đó IELTS khoảng 210 phút, khóa luận 200 phút.
- Đề mới Codex tải 22/12, web chưa nhận: Practice Tests Plus 2 (6 đề), Practice Tests Plus 3 (7 đề, không kèm đáp án), IELTS Testbuilder 2 (4 đề). Tài liệu C1: 40 động từ, 7 bài lập luận.

## Quy tắc chung

1. Chỉ sửa trong worktree của gói mình. Thư mục gốc `E:\ai-thucchien` là nơi cổng 8777 đang phục vụ người học, chỉ phiên điều phối gộp vào đó.
2. **Commit nhỏ, thường xuyên** trên nhánh của mình, xong phần nào commit phần đó. Tài khoản có thể hết hạn mức bất cứ lúc nào, phần đã commit vẫn gộp được. Không push.
3. Không ghi `data/user/state.json`, `data/user/vocab.json`, không khởi động lại 8777. Thử bằng bản sao dữ liệu thật: chép `state.json`, `vocab.json`, `settings.json`, `revs.json` vào thư mục tạm, đặt `TRAM_USER_DIR`, `TRAM_PHONE_HOST=127.0.0.1` và cổng của gói.
4. Không chép đề, đáp án, transcript, đoạn văn của sách vào repo. Chữ trích từ sách chỉ nằm trong `data/user/` (không lên git). Bài học trong repo là bài tự soạn, có `sources` thuộc `SOURCE_HOSTS`. Câu nào không kiểm được thì bỏ.
5. Chỉ dùng Opus. AI trong web chỉ dùng Gemini qua `agy`.
6. Mỗi file chỉ một gói sửa (bảng dưới). Cần sửa file của gói khác thì nhắn gói đó.
7. Hàm mới trong `js/core.js`: thêm tên export ngay dưới dòng `// [tên-gói]` ở cuối file. CSS mới viết vào file CSS của gói.
8. Trước khi báo xong: `node --check` file đã sửa, chạy mọi file trong `tests/` và đọc từng dòng `✗`, chạy `node scripts/check-content.js`, mở trang trên trình duyệt ở 375 px và 1200 px, đọc console.
9. Xong thì nhắn phiên điều phối: commit cuối, việc đã xong, việc chưa kiểm được. Nói thật phần chưa thử.

## Ai giữ file nào

| Gói | File |
|---|---|
| `tu-vung` | phần từ vựng của `js/core.js` (hộp, `vocabBudgetPlan`, lộ trình tầng) và của `js/app.js` (các trang `#/tu-vung`), `server/wordlists.js`, `server/phrasal-verbs.js`, `server/ielts-vocab.js`, prompt từ vựng trong `server/prompts.js`, `data/wordlists/`, `css/tu-vung.css` |
| `kho-de` | `js/luyen.js`, `css/luyen.css`, phần kho đề của `js/core.js` (`ieltsBank*`, `ieltsPractice*`, `ieltsPool*`, `ieltsLRDose`, `ieltsBookWS*`), `server/cambridge.js`, `server/pdf-trang.js`, prompt `ielts_r_set`, `data/ielts/tu-soan/`, `scripts/doc-dang-cau.js`, các `de.json` trong `data/user/ielts/` |
| `bai-hoc` | `data/grammar/`, `data/ielts/*.json`, `server/grammar-lessons.js`, `server/book-units.js`, `scripts/build-bai-ngu-phap.js`, `scripts/build-book-units.js`, `scripts/check-content.js`, trang bài học trong `js/app.js` (ngữ pháp, chiến thuật, bài Writing/Speaking, phát âm, sổ lỗi, Tủ sách), `css/bai-hoc.css` |
| `ke-hoach` | `dailyPlan` và phần kế hoạch của `js/core.js`, trang Hôm nay, Tiến độ, thanh bên, khung trang trong `js/app.js`, `css/style.css`, `css/app.css`, hai file HTML, `docs/BAN-GIAO-tram-hoc.md`, `AGENTS.md` |

## Phần dùng chung

**Nhãn độ khó** (đã có sẵn trong nền): dữ liệu ghi `"level": { "cefr": "C1", "band": [7.5, 8], "why": "EGP C1" }`, bỏ `band` thì lấy cả khoảng của cấp. Vẽ bằng `lvHtml(level)`, ra chữ "Khó · band 7.5–8.0". Band quy từ CEFR theo ielts.org. `why` ghi căn cứ (EGP, EVP, band descriptors, nhãn sách). Không có căn cứ thì để trống, không đoán. Từ vựng lẻ chỉ ghi CEFR, không gắn band.

**Khối lượng để chia lịch:** mỗi gói xuất một hàm thuần trả về mảng `{ id, label, unit, total, done, minPer, href }` (`minPer` = số phút cho một đơn vị):
- `tu-vung`: `C.vocabWorkload(vocab, sets, today)`
- `kho-de`: `C.ieltsBankWorkload(ielts, ctx)` cho Part nghe, Passage, đề Writing, bộ Speaking
- `bai-hoc`: `C.lessonWorkload(state, indexes)` cho bài ngữ pháp, chiến thuật, Writing/Speaking, phát âm, sổ lỗi, unit sách

Gói `ke-hoach` lấy các số này chia cho số ngày còn lại tới mốc sẵn sàng thi (30/09/2027) và đưa vào kế hoạch ngày. Ba gói kia không sửa `dailyPlan`.

## Gói `tu-vung`: từ mới, bài tập, hộp 1

Trước tiên làm nốt việc dở: sửa 21 mục soát chéo ngữ pháp và commit bài học ngữ pháp lên `tram-hoc-mvp`.

1. **Số từ mới mỗi ngày tính ngược từ kho.** Đếm cả lộ trình còn phải học (tầng 1–6, từ B2–C1, thêm EVP B2–C1 đã tải ở `data/user/import/wordlists/evp/` và 40 động từ ở `ielts-verb-practice/`, đã khử trùng), chia cho số ngày tới 30/09/2027 trừ khoảng cuối chỉ để ôn. Màn hình ghi rõ: kho bao nhiêu, đã học, còn lại, mỗi ngày bao nhiêu, xong ngày nào. Kiểm lại cách đo tỉ lệ nhớ: 81% ngày 20/12 tụt còn 62% ngày 21/12, và công thức `expectedReviews` coi mọi lần sai đều về hộp 1.
2. **Bài tập từ mới không đoán được.** Hiện mỗi từ bị hỏi liền 4 câu nên biết trước đáp án. Yêu cầu: xen kẽ nhiều từ, không hai câu liền nhau cùng một từ, từ đúng không lộ ở màn trước, câu ví dụ trong bài tập khác câu trên thẻ, lựa chọn nhiễu cùng từ loại và gần nghĩa hoặc gần mặt chữ, đủ loại câu (nghĩa trong ngữ cảnh, collocation, sửa lỗi dùng từ, dạng từ, nghe rồi chọn, tự gõ).
3. **Hộp 1 phải cạn mỗi ngày.** Từ trong hộp 1 hỏi lại tới khi đạt trong ngày. Mỗi lần gặp lại là một loại bài khác lần trước và một câu khác (lưu lịch sử loại bài theo từ). Từ sai nhiều lần thì đổi cách học (đối chiếu với từ hay nhầm, mẹo nhớ, tự đặt câu), không lặp lại thẻ cũ.
4. Từ chưa học không vào game ôn, từ chưa hỏi biết/chưa biết thì lướt trước khi AI soạn. Giữ nguyên hai luật này.

Đạt khi: test ngẫu nhiên nhiều hạt giống không tìm ra hai câu liền nhau cùng từ, không từ nào lặp loại bài hai lần liên tiếp, và mô phỏng 30 ngày cho thấy hộp 1 không phình ra.

## Gói `kho-de`: nhiều đề hơn cho bốn kỹ năng

1. **Nhận ba bộ đề mới** bằng `de.json` (trang từng Part, Passage, Writing, Speaking, đáp án, transcript, audio). Plus 2 chỉ có một file nghe 2 giờ 54 phút: tìm mốc bắt đầu từng Part rồi lưu mốc, không cắt file gốc. Plus 3 không có đáp án: ghi rõ trên web là chưa tự chấm được, không tự bịa đáp án.
2. **Cho thấy hết kho.** Trang kỹ năng phải nói ngay có bao nhiêu Part, Passage, đề Writing, bộ Speaking, đã làm bao nhiêu. Đề Writing và Speaking trong sách cũng phải hiện thành danh sách như Nghe, Đọc. Cambridge 15–21 vẫn để dành cho thi thử. Cambridge 1–9 chỉ hiện trong kho với nhãn đề cũ, không vào kế hoạch.
3. Đọc nốt dạng câu cho mọi đề (`scripts/doc-dang-cau.js`), đề nào dưới 40/40 thì soát ảnh trang.
4. Nhãn độ khó cho từng phần trong kho, có căn cứ ghi trong `why`.
5. Luyện đọc bằng bài AI: thêm 6 dạng còn thiếu (Yes/No/Not Given, matching features, sentence endings, sentence completion, diagram, short answer), độ dài theo mức ielts.org.
6. Thêm đề tự soạn có chữa từng câu khi các mục trên đã xong.

Đạt khi: mở thử được từng phần của 17 đề mới đúng trang, đúng đoạn nghe, và số trên web khớp số đếm từ file.

## Gói `bai-hoc`: PDF thành bài học trên web, nhãn độ khó

1. **Kiểm kê cả 384 PDF** vào `docs/kiem-ke-pdf.md`: file nào là đề, đáp án, sách học; unit nào đã có bài trên web, unit nào chưa, vì sao.
2. **Biến sách học thành bài trên web** như đã làm với ngữ pháp: giải thích tự soạn, ví dụ, bài tập web tự chấm, sách để đọc thêm. Thứ tự: Writing và Speaking (kể cả 7 bài lập luận), Reading, Listening, phát âm (thêm chia cụm, nối âm và trọng âm câu, ngữ điệu), từ vựng theo unit.
3. **Nhãn độ khó cho mọi bài học**, gồm 121 bài ngữ pháp (đối chiếu `data/user/import/wordlists/egp/EGP.xlsx`). `check-content.js` báo lỗi khi bài thiếu nhãn hoặc nhãn sai khoảng.
4. Chủ điểm B2–C1 còn thiếu theo `docs/ra-soat-tung-muc-ielts-c1.md` (thay thế và tỉnh lược, bổ nghĩa danh từ, tương phản whereas/much as, trật tự phrasal verb), 4 nhóm Sổ lỗi còn thiếu (chính tả, dấu câu, collocation, hòa hợp chủ vị), thêm câu cho ngân hàng Vá lỗi.

Đạt khi: mỗi unit trong bảng kiểm kê có bài hoặc có lý do, mọi bài có nhãn và nguồn, mọi đáp án chạy qua bộ chấm đúng.

## Gói `ke-hoach`: chia lịch, giao diện, gộp, kiểm thử

1. Chia lịch để học hết kho trước 30/09/2027, kho tăng thì phần mỗi ngày tăng theo. Trang Tiến độ có bảng: kho, đã học, còn lại, mỗi ngày, ngày xong.
2. Làm lại giao diện cho dễ nhìn, bớt dàn trải.
3. Gộp bốn nhánh, chạy toàn bộ test, thử các ca khó trên bản sao dữ liệu, ghi bàn giao.
