# Trắc nghiệm ôn React Native theo mục lục khóa Unicode

Ngày: 2026-12-01 · Trạng thái: người dùng đã duyệt (2026-12-01)

## Ý định và lý do
Người dùng đã học khóa **"Lập trình App Mobile với React Native + TypeScript"** của Unicode Academy (giảng viên Hoàng An, https://unicode.vn/khoa-hoc/lap-trinh-app-mobile-voi-react-native-typescript) tới hết Module 17, nhưng giờ **quên gần hết các hàm và luồng kiến thức**. Họ cần ôn lại theo đúng thứ tự chương của khóa, bằng **trắc nghiệm**, để **nhớ mỗi hàm / component / hook dùng để làm gì**. Phải **cực đầy đủ**, phủ hết kiến thức trong khóa. Mục đích xa hơn là chuẩn bị thực tập Android / React Native (xem `AGENTS.md`).

Cách soạn do người dùng chọn: **dựa vào tên bài trên mục lục, tự soạn lý thuyết cho từng bài, rồi dựa vào lý thuyết đó ra câu hỏi.** Lý thuyết là chuẩn, câu hỏi chỉ hỏi những gì lý thuyết của bài (hoặc bài trước) đã viết. Người dùng đọc lại được lý thuyết ngay trong Trạm học.

## Mục tiêu
- Trang mới trong Trạm học: trắc nghiệm React Native chia theo **Module 1–17** (114 bài, Bài 01 → Bài 114). Trong mỗi module chia theo **từng bài**, đúng tên bài trên Unicode.
- Mỗi bài có **phần lý thuyết** viết bằng tiếng Việt, chia thành các mục nhỏ. Mỗi mục nói công dụng, cách viết ngắn gọn, ví dụ code ngắn, chỗ hay nhầm. Cuối bài có phần "Nhớ nhanh".
- Từ lý thuyết rút ra **danh sách kiến thức cần nhớ** của bài: hàm, component, hook, prop, lệnh CLI, khái niệm, luồng. Mỗi mục kiến thức trỏ về đúng mục lý thuyết giải thích nó, và có **ít nhất 2 câu hỏi khác kiểu**. Danh sách này là chuẩn để kiểm "đủ", tức là không mục nào thiếu câu hỏi.
- Kho câu hỏi **soạn sẵn**, lưu trong git, chạy offline, bấm là có câu ngay. Ước 700–1.000 câu.
- **Đáp án đúng không được là phương án dài nhất.** Người dùng nhắc trước điều này. Script kiểm tự động, câu vi phạm không vào kho.
- Có hộp Leitner và phần **Ôn tập** như mọi mục khác (`srsRecord`, `reviewSectionHtml`, quy tắc "mục nào cũng có Ôn tập"). Ôn lại một mục kiến thức thì hỏi bằng **câu khác** về cùng mục đó (quy tắc "ôn bằng câu mới").

## Không làm
- Module 18 (dự án Cook, 54 bài): người dùng chưa học. Mục lục vẫn lưu đủ để làm sau, nhưng không soạn câu hỏi.
- Không gọi AI để soạn câu lúc học (người dùng chọn cách 1). Không có AI biến thể.
- Không đổi phần ôn React Native kiểu phỏng vấn hiện có (32 thẻ `track: 'rn'` trong `data/cards/cards.json`). Phần đó phục vụ luyện phỏng vấn thực tập, vẫn giữ nguyên.

## Điều không được xảy ra (dù chạy được vẫn coi là hỏng)
- Lý thuyết hay câu hỏi nói sai tên hàm, sai tham số, sai phiên bản so với tài liệu chính thức của đúng phiên bản khóa dùng. Học thuộc kiến thức sai còn tệ hơn không ôn.
- Câu hỏi hỏi điều mà lý thuyết của bài không viết. Người dùng đọc lý thuyết xong mà vẫn không trả lời được là hỏng.
- Đoán được đáp án nhờ mẹo hình thức, không cần biết kiến thức: đáp án đúng luôn dài nhất, luôn ở vị trí A, hay một phương án nhiễu rõ ràng vô lý.
- Hỏi chi tiết vụn không phục vụ mục tiêu "nhớ hàm dùng để làm gì", ví dụ số phút của video hay tên biến tùy ý trong code mẫu.

## Ràng buộc
- Từ `AGENTS.md`: không thêm thư viện npm, web chạy offline, logic thuần nằm trong `js/core.js` và có test trong `tests/`, nội dung có script kiểm và được nối vào `scripts/check-content.js`. Làm trên nhánh `tram-hoc-mvp`. Không ghi đè `data/user/state.json` hay `data/user/vocab.json`.
- **Nguồn sự thật:** tên bài trên mục lục, cộng tài liệu chính thức của thư viện đúng phiên bản khóa dùng. Người dùng xác nhận ngày 2026-12-01: soạn lý thuyết theo tên bài rồi ra câu hỏi từ lý thuyết. Code của người dùng trong `E:\ReactNative` (không nằm trong repo này) chỉ là **tài liệu tham khảo**: để biết phiên bản thư viện, để lấy ví dụ quen mắt, và để kiểm chữ ký hàm trong `node_modules`. Chỗ nào code trong thư mục khác cách làm chuẩn theo tên bài và tài liệu chính thức, lý thuyết theo cách chuẩn. Điều này quan trọng nhất với Module 14–17: code ở đó soạn theo file chuẩn bị, mà file chuẩn bị ghi là người viết không xem được video. **Không hỏi về hàm tự viết hay cấu trúc thư mục riêng của project.** Bản đồ thư mục lấy từ `E:\ReactNative\Oauth\PROMPT-BAN-GIAO.md`:
  - `Project-1`: Module 2–6, React Native 0.86, `@react-navigation/native` 7
  - `Project-01`: Module 7–9 (Expo Router, deep linking, Context + useReducer)
  - `Project-02`: Redux Toolkit 2
  - `project-03`: Zustand 5
  - `project-04`, `axios`: Module 10
  - `Passcode/secure-notes`: Module 11
  - `biometric`: Module 12
  - `Oauth`: Module 13
  - `device-apis`: Module 14, Expo SDK 58
  - `offline-first`: Module 15 (TanStack Query 5)
  - `realtime-chat`: Module 16 (socket.io-client 4)
  - `firebase-auth`: Module 17 (firebase 13)

  Module 2–13 chạy Expo SDK 57, Module 14–17 chạy SDK 58. Câu hỏi theo đúng phiên bản trong thư mục của module đó. Có thể kiểm chữ ký hàm trong `node_modules/**/*.d.ts` của chính thư mục đó.
- **Ghi chú học kèm** trong `E:\ReactNative`: `PROMPT-MODULE-14-DEVICE-APIS.md`, `PROMPT-MODULE-15-OFFLINE-FIRST.md`, `CHUAN-BI-MODULE-16-WEBSOCKET.md`, `CHUAN-BI-MODULE-17-FIREBASE.md`, `Oauth/ON-TAP-OAUTH.md`, `Oauth/CHUAN-BI-BAI-75-77.md`, `device-apis/GIAI-THICH-DEVICE-APIS.md`. Các file này ghi rõ những gì người dùng đã làm hoặc bỏ qua, ví dụ Bài 72–73 dùng `expo-auth-session/providers/google` đã `@deprecated` ở SDK 57.
- **Tài liệu chính thức dùng để soạn lý thuyết:** reactnative.dev, docs.expo.dev, reactnavigation.org, redux-toolkit.js.org, zustand, axios-http.com, tanstack.com, socket.io, firebase.google.com. Bài không có code (lý thuyết, chỉ xem trên iPhone, bài cài đặt) cũng soạn như vậy. Mỗi bài ghi nguồn đã dùng.
- **Mục lục đầy đủ 168 bài** (gồm Module 18) đã chép từ trang Unicode ngày 2026-12-01, lưu ở `docs/superpowers/specs/2026-12-01-muc-luc-unicode-rn.json`.

## Các cách đã cân nhắc
1. **Soạn sẵn cả kho câu hỏi, lưu trong máy.** Người dùng chọn cách này. Có danh sách kiến thức làm chuẩn nên kiểm được độ đủ, kiểm được tự động, offline, không tốn lượt agy. Ôn câu mới bằng cách xoay giữa 2–3 câu của cùng mục kiến thức.
2. **AI soạn câu lúc học.** Bị loại: mỗi lần chờ 10–20 giây, dễ bịa tên hàm hay sai phiên bản, không có gì bảo đảm đủ.
3. **Kho soạn sẵn cộng AI biến thể khi ôn.** Bị loại cho lần này: phức tạp hơn mà 2–3 câu mỗi mục đã đủ để ôn xoay vòng.

## Thiết kế

### Dữ liệu (trong git)
- `data/rn-quiz/muc-luc.json`: chép từ file mục lục ở trên, thêm cờ `quiz: true` cho Module 1–17.
- `data/rn-quiz/m01.json` … `m17.json`: mỗi module một file, gồm `module`, `title`, và `lessons[]`. Mỗi bài có:
  - `lesson`: số bài, trùng mục lục.
  - `title`: tên bài, trùng mục lục.
  - `watchOnly`: `true` nếu người dùng chỉ xem không code, ví dụ bài iOS hay Bài 72–73. Thông tin này lấy từ ghi chú học.
  - `theory`: phần lý thuyết của bài, gồm:
    - `intro_vi`: 1–3 câu, bài này học gì và để làm gì trong app.
    - `sections[]`: mỗi mục có `id` (ngắn, duy nhất trong bài, ví dụ `s1`), `title` và `md`. `md` viết theo kiểu markdown mà `renderSimpleMarkdown` trong `js/core.js` đã hiển thị được: đoạn văn, danh sách `-` hay `1.`, `**đậm**`, `` `code` ``, khối ```` ```tsx ````. Không dùng tiêu đề `#`, vì tiêu đề đã là `title`.
    - `recap_vi[]`: 3–8 dòng "Nhớ nhanh", mỗi dòng một ý.
    - `sources[]`: URL tài liệu chính thức đã dùng, cộng đường dẫn file trong `E:\ReactNative` nếu có tham khảo.
    - Độ dài tùy bài: bài nặng (FlatList, Expo Router, axios interceptor, TanStack Query) dài hơn bài tổng quan. Viết đủ để trả lời mọi câu hỏi của bài mà không cần mở video.
  - `items[]`: các mục kiến thức rút từ lý thuyết. Mỗi mục có:
    - `id`: ổn định, dạng `m07-l37-use-local-search-params`.
    - `section`: id của mục lý thuyết giải thích nó.
    - `name`: tên đúng như trong code, ví dụ `useLocalSearchParams`.
    - `kind`: một trong `component` | `hook` | `function` | `prop` | `cli` | `config` | `concept` | `flow`.
    - `pkg`: gói chứa nó, ví dụ `expo-router`.
    - `purpose_vi`: một câu nói nó dùng để làm gì.
    - `source`: `"docs:<URL>"`, hoặc `"code:<đường dẫn trong E:\ReactNative>"` khi mục đó lấy ví dụ từ code của người dùng.
    - `note_vi` (không bắt buộc): ví dụ "đã cũ ở SDK 57".
  - `questions[]`: mỗi câu có:
    - `id`
    - `item`: id của mục kiến thức.
    - `type`: một trong
      - `ten-ra-cong-dung`: cho tên, hỏi công dụng
      - `cong-dung-ra-ten`: cho công dụng, hỏi tên
      - `code-lam-gi`: cho đoạn code, hỏi nó làm gì
      - `code-dien-cho-trong`: đoạn code có `____`, chọn hàm hay prop đúng
      - `luong-thu-tu`: chọn đúng thứ tự các bước
      - `phan-biet`: phân biệt hai thứ dễ nhầm, ví dụ `push` và `replace`, `ScrollView` và `FlatList`
    - `q`: câu hỏi bằng tiếng Việt. Tên hàm và code giữ tiếng Anh.
    - `code` (không bắt buộc): đoạn code ngắn, tối đa khoảng 12 dòng.
    - `options`: đúng 4 phương án, khác nhau.
    - `answer`: chỉ số 0–3 trong `options`.
    - `explain_vi`: giải thích ngắn vì sao đúng, vì sao các phương án nhiễu sai.
  - **Luật "câu hỏi dựa vào lý thuyết":** mỗi câu chỉ hỏi điều mà mục lý thuyết của mục kiến thức đó (hoặc lý thuyết bài trước) đã viết rõ. Phương án nhiễu được phép là tên hàm có thật ở chỗ khác, nhưng đáp án đúng phải đọc ra được từ lý thuyết.

### Luật kiểm nội dung (`scripts/check-rn-quiz.js`, nối vào `check-content.js`)
- Đủ 17 file, số bài và tên bài khớp `muc-luc.json`. Mỗi bài có ít nhất 1 mục kiến thức. Bài lý thuyết hay cài đặt cũng phải có, ví dụ lệnh CLI hay khái niệm.
- `id` không trùng trên toàn kho. Mỗi `question.item` trỏ tới mục có thật. **Mỗi mục kiến thức có ít nhất 2 câu, thuộc ít nhất 2 `type` khác nhau.**
- 4 phương án khác nhau (so sau khi chuẩn hóa khoảng trắng và chữ hoa), `answer` hợp lệ.
- **Đáp án đúng không được dài nhất:** phải có ít nhất một phương án sai dài hơn đáp án đúng, tính theo số ký tự.
- Chống mẹo ngược lại, tức là "phương án dài nhất luôn sai": các phương án nên dài gần bằng nhau. Câu có phương án dài hơn 2,5 lần phương án ngắn nhất thì script cảnh báo, không chặn. Trên toàn kho, đáp án đúng là phương án ngắn nhất ở không quá 40% số câu. Script in thống kê này.
- `explain_vi`, `purpose_vi` không rỗng. `source` bắt đầu bằng `code:` hoặc `docs:http`.
- **Lý thuyết:** mỗi bài có `theory.intro_vi`, ít nhất 1 mục trong `sections`, `recap_vi` có 3–8 dòng, `sources` có ít nhất một URL `http`. `id` mục lý thuyết không trùng trong bài, `md` không rỗng và không chứa dòng tiêu đề `#`.
- Mỗi mục kiến thức có `section` trỏ tới mục lý thuyết có thật trong cùng bài. Với `kind` là `component`, `hook`, `function`, `prop`, `cli`, `config`, chữ `name` phải xuất hiện trong `md` của mục lý thuyết đó. Đây là cách kiểm máy cho luật "câu hỏi dựa vào lý thuyết". Phần còn lại của luật này do Claude soát mẫu.
- In thống kê theo module: số bài, số mục kiến thức, số câu, tỉ lệ theo `type`, số chữ lý thuyết trung bình mỗi bài.

### Kiểm tên hàm có thật (`scripts/verify-rn-quiz-apis.js`, chạy tay, không nằm trong test)
- Nhận `--rn E:\ReactNative`. Với mỗi mục `kind` là `component`, `hook`, `function` hoặc `prop` có `pkg`, tìm `name` trong `node_modules/<pkg>/**/*.d.ts` của thư mục module tương ứng. In ra các tên không tìm thấy để người soát xem lại.
- Chỉ chạy được trên máy người dùng, nên không đưa vào `tests/`.

### Logic thuần (`js/core.js`, có test)
- Trạng thái lưu ở `S.rnQuiz = { [itemId]: srsEntry }`. Lịch hộp tính **theo mục kiến thức**, không theo từng câu. Mỗi entry lưu thêm `lastQ`, là id câu hỏi vừa dùng.
- Các hàm cần viết:
  - `rnQuizPickQuestion(item, questions, entry, rand)`: chọn một câu của mục, tránh `lastQ` khi mục còn câu khác. Đây là cách "ôn bằng câu mới".
  - `rnQuizRecord(entry, ok, qId, today)`: dùng `srsRecord`, đúng thì quality 5, sai thì 1, rồi ghi `lastQ`.
  - `rnQuizReviewList(items, state, today)`: dùng `srsReviewReason`.
  - `rnQuizModuleStats(moduleData, state)`: trả về số mục đã luyện, số mục vững (hộp 4–5), số mục cần ôn.
  - `rnQuizSession(scope, data, state, n, today, rand)`: lấy câu cho một lượt.
    - Phạm vi là một bài, một module, hoặc "ôn tập" tức là các mục đến hạn ở mọi module.
    - Thứ tự: mục đến hạn hay còn yếu trước, rồi mục chưa làm theo thứ tự bài, rồi mục đã làm có hạn sớm nhất. Không lặp mục trong một lượt.
  - Trộn thứ tự phương án lúc hiển thị, dùng `shuffle`, và giữ đúng chỉ số đáp án sau khi trộn.

### Giao diện (`js/app.js`, `css/app.css`)
- Thêm mục **"React Native"** vào sidebar, nhóm "Đi làm Android / React Native", giữa "Kotlin & Android" và "Dự án". Route `#/react-native`. Huy hiệu bên cạnh là số mục cần ôn.
- **Trang chính:**
  - Tên khóa và nguồn (link Unicode).
  - Nút "Ôn tập (n)".
  - Danh sách Module 1–17, mỗi dòng có thanh tiến độ: đã luyện, vững, cần ôn.
  - Module 18 hiện mờ, ghi "chưa học".
  - Phần Ôn tập dùng `reviewSectionHtml`.
- **Trang module** `#/react-native/m07`: danh sách bài theo đúng tên Unicode, mỗi bài có số mục và tiến độ. Có nút "Làm cả module", và mỗi bài có hai nút "Đọc lý thuyết" và "Làm trắc nghiệm".
- **Trang lý thuyết bài** `#/react-native/m07/l37`: `intro_vi`, các mục lý thuyết (tiêu đề rồi nội dung qua `renderSimpleMarkdown`, code tô màu như phần Phỏng vấn), khung "Nhớ nhanh", bảng các mục kiến thức (`name` – `purpose_vi`), nguồn, và nút "Làm trắc nghiệm bài này". Mỗi mục lý thuyết có neo để nhảy tới.
- **Lượt làm** mỗi lượt 10 câu:
  - Hiện câu hỏi, có code nếu câu có, cùng 4 phương án. Phím `1`–`4` để chọn.
  - Trả lời xong hiện đáp án, `explain_vi`, và thẻ mục kiến thức: `name`, `pkg`, `purpose_vi`, nguồn. Thẻ có nút "Xem lại lý thuyết" mở mục lý thuyết tương ứng (hiện ngay bên dưới, không rời lượt làm). Nguồn code ghi rõ đường dẫn để người dùng mở lại file của chính mình. `Enter` sang câu tiếp.
  - Cuối lượt có tổng kết, danh sách câu sai, và nút "Ôn các mục sai".
- Cộng XP như Bẫy collocation. Gọi `progress('interview', 1)` hay nhiệm vụ "Đi làm" nào: **không**. Xem mục kế hoạch ngày bên dưới.
- Dùng biến CSS sẵn có, hợp chế độ tối và khung 375 px.

### Kế hoạch ngày
- Số mục React Native đến hạn được cộng vào bước **Ôn tập** (`planReviewCounts` thêm khóa `rn`, `planReviewParts` thêm "React Native n").
- Thêm một mục vào `DAILY_TRACKS`: `{ key: 'rn_quiz', label: 'Ôn React Native (trắc nghiệm)', slot: 'Đi làm · vào bước Ôn tập khi có mục đến hạn' }`. Người dùng tắt được trong Cài đặt như các mục khác.
- Không thêm bước "học mới mỗi ngày". Người dùng tự mở trang khi muốn học lại chương nào. Đây là quyết định của Claude, xem cuối file.

## Chia việc
- **Soạn nội dung:** 6 agent Sonnet (mức extra high, người dùng cho phép). Mỗi agent một nhóm module, ghi file `data/rn-quiz/mNN.json`. Với từng bài, agent làm theo đúng thứ tự: (1) đọc tên bài và tài liệu chính thức, xem code trong `E:\ReactNative` để biết phiên bản và chữ ký hàm; (2) viết lý thuyết; (3) rút mục kiến thức từ lý thuyết; (4) ra câu hỏi chỉ từ lý thuyết đã viết. Các nhóm:
  - Nhóm 1: Module 1–5
  - Nhóm 2: Module 6–8
  - Nhóm 3: Module 9–10
  - Nhóm 4: Module 11–13
  - Nhóm 5: Module 14
  - Nhóm 6: Module 15–17
- **Giao diện và logic:** Neon xhigh (agy) làm theo brief, như các đợt Q/R/S.
- **Claude:** viết brief, chạy `check-rn-quiz.js` và `verify-rn-quiz-apis.js`, đọc lý thuyết của ít nhất 2 bài mỗi module, soát mẫu ít nhất 10% số câu mỗi module (ưu tiên câu `code-*` và `luong-thu-tu`), đối chiếu câu với lý thuyết, sửa, thử trên server thử (dữ liệu bản sao), commit. Thấy lý thuyết sai thì sửa lý thuyết trước, rồi sửa mọi câu của mục đó.

## Để người làm tự quyết
- Cách trình bày cụ thể, màu, icon.
- Số câu cụ thể mỗi bài. Bài nặng như FlatList, Expo Router hay axios interceptor sẽ có nhiều mục hơn bài tổng quan.
- Tên hàm phụ trong `core.js`, miễn có test.

## Bài chỉ xem và phần ghi chú đánh dấu "bỏ qua" (quyết định của Claude)
- Bài `watchOnly` (iOS: 69, 76, 77, 81, 87, 89, 114; Bài 72–73 dùng provider Google đã cũ) **vẫn có câu hỏi**, vì người dùng muốn phủ đủ kiến thức trên Unicode. Các câu chỉ hỏi công dụng và khái niệm (`ten-ra-cong-dung`, `cong-dung-ra-ten`, `phan-biet`), không hỏi điền code. Mục kiến thức đã cũ ghi `note_vi`, ví dụ "đã cũ ở SDK 57, nay dùng @react-native-google-signin/google-signin". Các mục này vào hộp Leitner và Ôn tập như bình thường.
- Mục mà ghi chú học chỉ nhắc như phần nâng cao hoặc "bỏ qua", không có trong code người dùng và không thuộc tên bài (ví dụ Redis adapter, SQLite transaction nâng cao, background location): **không soạn**. Kho bám theo nội dung khóa, không bám theo phần mở rộng của ghi chú.

## Quyết định của Claude (người dùng chưa bàn, có thể sửa)
- Lịch hộp tính theo mục kiến thức chứ không theo từng câu, để xoay câu khác khi ôn.
- Luật "không dài nhất" cộng thêm luật "các phương án dài gần bằng nhau", để không sinh ra mẹo ngược "dài nhất thì sai".
- Ôn React Native vào bước Ôn tập của kế hoạch ngày và có mục bật/tắt trong Cài đặt, nhưng không có bước học mới bắt buộc mỗi ngày.
- Đặt trang thành mục riêng trên sidebar thay vì nhét vào trang Phỏng vấn.
- Lý thuyết hiện được trong app (trang lý thuyết từng bài, nút "Xem lại lý thuyết" sau mỗi câu), không chỉ nằm trong file.
- Lý thuyết viết bằng kiểu markdown mà `renderSimpleMarkdown` đã có, không thêm bộ hiển thị mới.
- Code trong `E:\ReactNative` chỉ để tham khảo phiên bản và ví dụ. Chỗ khác cách chuẩn thì theo cách chuẩn, không hỏi hàm tự viết của project.

## Điều chỉnh 2026-12-02 theo phản hồi người dùng (sau khi xem bản đầu)
Người dùng nhận xét: nhiều kiến thức hơi khó so với mức intern/fresher; câu hỏi thuần lý thuyết, ít code, không gọn quanh bài học. Mục đích của họ là **học thuộc phần cốt lõi của từng đề tài (tên bài)**, vì họ đã quên code và cú pháp: cái gì dùng để làm gì. Vì vậy:

- **Mục "Code cốt lõi" đứng đầu mỗi bài** (`theory.sections[0]`, `id: "cot-loi"`, `title: "Code cốt lõi"`):
  - một đoạn code ngắn (khoảng 10–25 dòng), mỗi dòng hay nhóm dòng có chú thích "để làm gì";
  - đủ các cú pháp cốt lõi mà tên bài hứa hẹn;
  - sau khối code có 1–3 gạch đầu dòng "nhớ".

  Các mục lý thuyết cũ vẫn giữ phía sau để đọc thêm.
- **Mục kiến thức: 3–8 mục cốt lõi mỗi bài.** Đó là những hàm, component, prop, cú pháp mà người làm theo bài học chắc chắn đã dùng. Phần nâng cao, phần chạy bên trong, trường hợp hiếm thì để trong lý thuyết đọc thêm, không hỏi.
- **Câu hỏi thiên về code:**
  - Với bài không phải "chỉ xem", ít nhất **60%** số câu là câu code, nhắm khoảng 70–80%. Câu code là câu có `code`, hoặc 4 phương án đều là code hay tên hàm.
  - Kiểu nên dùng: `code-dien-cho-trong`, `code-lam-gi`, và `cong-dung-ra-ten` với tình huống "muốn làm X thì viết gì" cùng phương án là code.
  - Câu ngắn, code tối đa khoảng 8 dòng.
  - Độ khó: người đã làm theo bài học trả lời được. Không hỏi nội tình thư viện, mã lỗi, cờ hiếm.
- Các luật cũ vẫn giữ:
  - đáp án đúng không dài nhất;
  - đáp án đúng là câu ngắn nhất ở khoảng 20–30% số câu;
  - mỗi mục có ít nhất 2 câu khác `type`;
  - tên hàm có thật đúng phiên bản.
- Bài "chỉ xem" giữ nguyên luật cũ (không có câu `code-*`), mỗi bài 2–4 mục.
- **Kiểm tự động** (`check-rn-quiz.js`): báo lỗi khi thiếu `cot-loi` đứng đầu hoặc `cot-loi` không có khối code, khi có quá 8 mục, khi câu code dưới 60% (bài không phải chỉ xem). Câu hỏi dài quá 260 ký tự thì cảnh báo.
- **Làm lại:** Neon viết lại `items`, `questions` và thêm `cot-loi` cho cả 114 bài, giữ `id` của các mục còn dùng. Claude soát mẫu. Lúc này người dùng chưa có tiến độ nào trong `S.rnQuiz`.
