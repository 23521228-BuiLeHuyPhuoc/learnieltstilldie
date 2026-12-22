# Chia việc: hình trong đề lấy thẳng từ PDF (chiều 22/12/2026)

File tạm, phiên giữ gói THỬ xóa khi gộp xong. Người dùng bảo phiên điều phối dừng hẳn vì sắp hết usage, nên từ đây ba phiên tự làm với nhau, phiên giữ gói THỬ lo phần gộp.

## Người dùng muốn gì
Lời của họ: "các hình ảnh, các tranh ảnh, các cái mà khó vẽ thì kêu nó chèn pdf vô ko sao hết, đừng vẽ lại map như này ko trực quan + không thực tế", "không chỉ đề nghe mà mọi đề trong writing listening, read,...", "không hẳn là tranh ảnh mà các biểu đồ, số liệu, cột, chart,..... luôn nhé".
Nghĩa là: mọi hình trong đề (bản đồ, sơ đồ, biểu đồ, bảng) là hình cắt từ PDF sách, web không vẽ lại. Chữ vẫn là chữ trên web.

## Đã xong (nhánh `viec/ke-hoach`, commit d12a58a trở đi)
- Route `GET /api/ielts/hinh?ma=&pdf=&p=` cắt hình: `server/hinh-sach.js`, `server/pdf_hinh.py`; vị trí hình ở `data/ielts/hinh-sach.json` (`w1`: 77 đề Task 1, `rieng`: `cam9-cong-vien`, `mau-thu-vien`).
- `js/app.js`: `ieFigHtml` (hiện hình), `ieFigZoom` (phóng to), `ieFigFallback` (chưa cắt được thì mở trang PDF), `ieltsWPromptHtml`, `ieltsWritingBookForm`. `js/luyen.js`: `figOf`, `groupHtml` (nhóm câu có `g.fig`), `guideFromBook`, `runGuide`. CSS `.hs*` trong `css/app.css`.
- `js/core.js`: `ieltsFigEntry`, `ieltsBookWType`, `ieltsBookWPlan`, `ieltsGuideFrames`, `ieltsGuideFresh`, `validateOwnTest(test, {voices, figs})`, `validateOwnWS(d, figs)`.
- Đã bỏ: `IELTS_W1_AI_TYPES`, `ieltsChartOk`, kho `ielts_w1`, dạng `diagram` do AI soạn, `mapSvg`, `diaSvg`, `rdDiagramHtml`.
- `viet-noi.json`: 7 bài Task 1 có hướng dẫn đi theo đề trong sách (`book`, `bookName`), không còn số liệu tự nghĩ.

## Ai làm gói nào
- NGHE: phiên "Phân công công việc cho hai Claude", worktree `kho-de`, nhánh `viec/kho-de`.
- TEST: phiên "New session", worktree `phu`, nhánh `viec/phu`.
- THỬ và gộp: phiên "Công việc còn dở", worktree `tu-vung`, nhánh `viec/tu-vung`.

## Quy tắc chung
- Làm trong worktree và nhánh sẵn có của bạn; trước hết `git merge viec/ke-hoach` (tua nhanh được). Commit trên nhánh của bạn, không push, không gộp vào `tram-hoc-mvp`.
- Chỉ dùng Opus. Không đụng cổng 8777, không ghi vào `E:\ai-thucchien\data\user`. Chạy thử thì đặt `TRAM_USER_DIR` là bản sao trong thư mục tạm, `TRAM_PHONE_HOST=127.0.0.1`, cổng riêng, tắt tiếng.
- Không chép câu hỏi, đáp án, lời thoại của sách vào repo. Hình chỉ được trỏ tới, không lưu vào repo.
- Chỉ sửa file trong gói của mình. `data/ielts/tu-soan/muc-luc.json`: dựng lại để thử (`node scripts/build-tu-soan.js`) nhưng đừng commit, phiên giữ gói THỬ dựng khi gộp.
- Commit kết bằng dòng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Gói NGHE và gói TEST xong thì nhắn phiên "Công việc còn dở" (giữ gói THỬ, worktree `tu-vung`): mã commit, đã thử gì, còn gì chưa thử. Usage của tài khoản bạn quá 85% thì commit phần đang có và nhắn luôn.

## Gói NGHE: `nghe-1.json` Part 2 và `nghe-3.json` Part 2
File giữ: hai file đó trong `data/ielts/tu-soan/`. Giữ nguyên `id`, số câu, giọng đọc.
Xem hình trước khi viết:
`python -P server/pdf_hinh.py "E:/ai-thucchien/data/user/ielts/<pdf trong hinh-sach.json>" <file tạm>.jpg 1300 28:9.5:22.4:94:52.6` (công viên), `1:14.8:23:60.3:67.6` (thư viện).
Hình in sẵn chữ cái hoặc số nên câu hỏi phải khớp đúng vị trí trên hình.

1. `nghe-1.json` Part 2 (`ts-n1-p2`, Colin, câu 11–15 mcq, 16–20 map). Bỏ `g.map`, thay bằng `"fig": {"ma": "cam9-cong-vien", "alt": "<mô tả tiếng Việt>"}`, `letters` A–I. Vị trí tui đọc được: hồ nằm dọc phía trên; A góc trên trái, cuối đường đi về hướng tây bắc từ vòng tròn; B cạnh đường đó, dưới đầu tây của hồ; C bờ nam hồ, phía trên vòng tròn; D mũi đông của hồ, ngay phía bắc đường tới cổng Đông; E bãi cỏ phía tây vòng tròn, giữa đường từ cổng Tây và đường tới A; F trong vòng tròn; G khu lớn phía đông nằm giữa các đường; H góc dưới trái, nam cổng Tây; I phía nam con đường phía nam, đông chỗ Refreshments.
   Đề nghị: tool shed E (bẫy H), warden's office I, picnic area G (bẫy F: trước đây nằm giữa vòng tròn), bird hide D, toilets A. Đổi suối thành hồ, bãi xe thành cổng Tây ở những dòng liên quan (dòng 1, 4, 6 và câu 14), tên nơi chốn cho hợp một công viên lớn. Câu hỏi in trong sách (dog-walking area, flower garden, wooded area, tên "Hinchingbrooke Park") không được dùng lại; "bird hide" cũng có trong sách nên đổi sang thứ khác nếu được.
2. `nghe-3.json` Part 2 (`ts-n3-p2`, đang là bảo tàng tàu hỏa, câu 11–16 map, 17–20 sentence). Viết bài nói mới giới thiệu một thư viện thành phố: `"fig": {"ma": "mau-thu-vien", "alt": …}`; câu 11–15 dạng `map` với `box` 9 lựa chọn A–I, chữ câu hỏi kiểu "Number 11 on the plan"; câu 16–20 `sentence`. Sơ đồ: cửa vào ở dưới; 11 là phòng đầu tiên bên trái; bàn thủ thư bên phải ngay cửa; 12 là phòng kế tiếp bên phải; khu sách có Fiction ở tường trái, Non-fiction ở tường phải, 13 ở phần trong cùng; Seminar room góc trên trái; 14 là phòng cạnh nó; 15 là phòng lớn bên phải, vào từ cạnh Non-fiction; Library office góc dưới phải. Đáp án của mình phải khác bản gốc (gốc: 11 reference books, 12 periodicals, 13 local history, 14 children's books, 15 multimedia).
Mỗi câu cần `ev` (chỉ số dòng), `pair`, `trap`, `why` như các Part khác; mỗi dòng thoại tối đa 600 ký tự, ít nhất 8 dòng, độ dài gần bằng bản cũ. `node -e` gọi `validateOwnTest(test, { figs: require('./data/ielts/hinh-sach.json') })` phải trả `[]`.

## Gói TEST: `doc-3.json` câu 1–5, bộ test, `check-content`
File giữ: `data/ielts/tu-soan/doc-3.json`, `tests/**`, `scripts/check-content.js`.
1. `doc-3.json` Passage 1 (`ts-d3-p1`, tổ mối, câu 1–5 đang là `diagram` có `dia` tự vẽ): đổi sang `type: "summary"` dạng ghi chú (`title`, `words`, `body` gồm dòng `## tiêu đề` và dòng có `{n}` theo đúng thứ tự). Giữ số câu, đáp án (central chimney, flutes, surface conduit, pores, fungus), `ev`, `pair`, `why`. Sửa `note` của đề vì đang nhắc "điền sơ đồ".
2. `scripts/check-content.js` (khoảng dòng 173 và 192–194): truyền `figs` là `data/ielts/hinh-sach.json` cho `validateOwnTest`, `validateOwnWS`; thêm phần kiểm `hinh-sach.json` (dạng hợp lệ theo `ieltsWType(1, …)`, khung `[trang, trái, trên, phải, dưới]` hợp lệ, `rieng[*].pdf` có trong `files`, có `src`).
3. `tests/hinh-sach.test.js` mới cho `server/hinh-sach.js`: `figureFor` (mã có và file đúng cỡ, sai cỡ thì trả cả trang, mã lạ có pdf thì cả trang, không có gì thì null), `boxOk`, `cacheName` đổi khi file hoặc khung đổi, `createCutter` với hàm chạy giả (gộp hai lần xin cùng lúc, giới hạn số tiến trình, lấy từ cache, báo lỗi), và một lần cắt thật bằng PDF nhỏ tự tạo khi máy có PyMuPDF.
4. Test cho `ieltsBookWType`, `ieltsBookWPlan` (đúng dạng, hết dạng thì `other`, hết đề thì `redo` bài band thấp nhất, Task 2 trả null, `dau-vao`), `ieltsGuideFrames`, `ieltsGuideFresh`, hai hàm kiểm nội dung ở trên, `ieltsBankWSRows` có `figs`.
5. Sửa test cũ còn dựa vào phần đã bỏ: `tests/luyen.test.js` (khoảng dòng 41–62, 264–266, 305–314), `tests/diem-yeu.test.js` (361–365). Chạy mọi file trong `tests/`, đọc từng dòng `✗`. `grammar.test.js` và `wordlists.test.js` cần 5 file trong `data/user/import` (chép tạm vào worktree, xong thì xóa).
Test nào hỏng vì nghe-1, nghe-3 chưa viết xong thì ghi lại, đừng sửa file của gói NGHE.

## Gói THỬ: chạy web trên bản sao dữ liệu và sửa lỗi
File giữ: `js/app.js`, `js/luyen.js`, `js/core.js`, `css/*`, `server/*`.
Dùng bản sao dữ liệu thật (dữ liệu trống che lỗi): chép state, vocab, settings, buffer, grammar-cache, `ielts-book-*.json`, revs, reports, wordlists, import vào thư mục tạm; trong `settings.json` của bản sao đặt `agyPath` thành đường dẫn không có thật, `thesisSheetId` rỗng, `ttsDir` = `E:/ai-thucchien-tts`, `cambridgeDir` = `E:/ai-thucchien/data/user/ielts`. AI tắt nên muốn mở đề chưa đọc thì thêm tay lời đề giả vào `ielts-book-ws.json` của bản sao (`{"og-t6": {"w1": {"type","prompt","visual","data"}}}`).
Thử từng cái, máy tính và khung 375px, giao diện sáng và tối, xem console:
1. `#/ielts/writing/lam?task=1&nguon=sach&de=tiep`, `&type=map&nguon=sach&de=tiep`, link cũ `?task=1&nguon=ai`: mở đề trong sách, hình đúng đề, đủ nét, không bị cắt mép; phóng to, Esc, bấm nền để đóng; "Xem cả trang trong sách".
2. Viết có hướng dẫn cả 7 bài Task 1: `#/ielts/viet/huong-dan/tsv-w1-1` tới `-7`. Đổi bước hình không tải lại; nộp bài thì lưu `bookRef`, trang kết quả có hình; máy không có sách, AI đọc hỏng thì báo rõ. Đối chiếu `ask`, `trap`, `key` với hình.
3. Kho đề Viết, tab Luyện dạng đề, trang Writing, "Viết lại", "Đề mới cùng dạng", chấm thi thử (`viewFMGrade`) có hình Task 1.
4. Đề nghe có `fig`: gói NGHE đang viết, tạm sửa bản sao một nhóm để thử `figOf` trong làm bài, kết quả, chữa từng bước.
5. Chưa có route (server cũ trên 8777) và file PDF không có: phải hiện trang PDF hoặc báo lỗi rõ, không để trống. Giả bằng cách chặn route.
6. `#/ielts/doc`: chip "Diagram label completion · trong sách" mở đúng tab dạng câu.
7. Nháp cũ: `wDraft` đang là Cambridge 10 Test 2 Task 1, `ownDraft` đang ở nghe-1 Part 2; mở lại không lỗi.
Lỗi thì sửa luôn, thấy gì chưa đẹp ở khung hình thì chỉnh. Ghi lại những gì đã thử.

## Gộp lại (phiên giữ gói THỬ làm, sau khi hai gói kia nhắn xong)
1. Trên `viec/tu-vung`: gộp `viec/kho-de` (gói NGHE) và `viec/phu` (gói TEST), chạy `node scripts/build-tu-soan.js`, xóa file này.
2. Mở lại hai Part nghe mới trên bản thử: hình hiện đúng, chữ cái và số trên hình khớp câu hỏi, nghe thử vài dòng.
3. `node --check` mọi file js đã sửa, chạy hết `tests/` và đọc từng dòng `✗`, `node scripts/check-content.js`.
4. Ghi vào `docs/BAN-GIAO-tram-hoc.md`; sửa `docs/viec-lam-tiep.md` nếu có dòng lỗi thời.
5. Gộp vào nhánh làm việc: `git -C E:/ai-thucchien merge --ff-only viec/tu-vung` (nhánh `tram-hoc-mvp`). Không push, không đụng `main`. Cổng 8777 đọc file tĩnh thẳng từ thư mục gốc nên gộp xong là người dùng F5 thấy ngay: chỉ gộp khi bước 1–3 sạch.
6. Lưu memory: hình, bản đồ, sơ đồ, biểu đồ, bảng trong đề phải chèn từ PDF, không vẽ lại, áp dụng cho cả bốn kỹ năng.
7. Báo người dùng bằng tiếng Việt, gồm cả những gì chưa thử, rồi hỏi hai việc còn chờ họ đồng ý từ trưa: bật lại web cổng 8777 (cần để route cắt hình, nhịp giọng đọc và đáp án trong `de.json` chạy; chưa bật lại thì web mở cả trang PDF thay cho hình cắt), và chép 17 đề mới vào thư mục sách (`node E:/ai-thucchien/scripts/dat-de-json.js --ghi`). Chưa được đồng ý thì đừng tự làm.
