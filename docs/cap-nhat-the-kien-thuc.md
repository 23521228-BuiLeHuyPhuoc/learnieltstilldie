# Kiểm lại thẻ kiến thức

Hướng dẫn cho Claude, agy, hoặc chính bạn khi cần kiểm và sửa thẻ trong `data/cards/cards.json`. Việc này làm bằng tay, không tự động.

## Khi nào cần kiểm lại
- **Thẻ có `verified` quá 45 ngày.** Phòng phỏng vấn hiện nhãn vàng "cần kiểm lại" cạnh thẻ đó, và tiêu đề danh sách ghi số thẻ cần kiểm. Ngưỡng 45 ngày nằm ở `CARD_STALE_DAYS` trong `js/core.js`, có test.
- **Có báo cáo "Báo sai"** liên quan tới thẻ, nằm trong `<thư mục user>/reports.json`. Mặc định là `data/user/reports.json`; khi chạy thử thì là thư mục trong `TRAM_USER_DIR`.
- **Thư viện ra bản lớn mới** (React Native, Expo SDK, React Navigation, Redux Toolkit, TanStack Query, TypeScript...). Lúc đó kiểm mọi thẻ có `applies_to` nhắc tới thư viện đó.

Lệnh liệt kê thẻ quá 45 ngày (chạy ở thư mục gốc dự án):

```
node -e "const C=require('./js/core.js');const d=require('./data/cards/cards.json');const t=C.dayKey();d.cards.filter(c=>C.cardStale(c,t)).forEach(c=>console.log(c.verified,c.id,c.concept))"
```

## Thẻ trông thế nào
Mỗi thẻ có đúng các trường sau, theo thứ tự này:

| Trường | Ý nghĩa |
|---|---|
| `id` | Không đổi sau khi tạo, vì điểm từng khái niệm (`state.concepts`) và câu đã hỏi (`state.askedQs`) gắn theo id. Tiền tố theo track: `rn-`, `js-` hoặc `ts-`, `oop-`, `dsa-`. |
| `track` | Một khóa trong `tracks`: `rn`, `js`, `oop`, `dsa`. `project` dành riêng cho "Dự án của bạn", không dùng cho thẻ. |
| `concept` | Tên khái niệm, tiếng Việt, ngắn. Chỉ là tiêu đề, không phải câu hỏi. |
| `question`, `question_vi` | (Có ở 188 thẻ C++ và JD, track `cpp`, và 208 thẻ CV, track `cv`.) Câu hỏi phỏng vấn đầy đủ bằng tiếng Anh và bản tiếng Việt, kết thúc bằng "?" hoặc ".". Câu hỏi phải hỏi đúng những gì `key_points` chấm: sửa `key_points` thì xem lại câu hỏi cho khớp. Màn Luyện, Phỏng vấn thử và prompt chấm `grade_cv_answer` dùng câu này thay cho `concept`. |
| `summary` | 2–3 câu, đúng và đủ để AI hỏi. |
| `key_points` | 3–5 ý chính. AI chấm theo các ý này, nên mỗi ý phải kiểm chứng được trong nguồn. |
| `pitfalls` | 2–3 lỗi hay gặp. AI dùng chúng để hỏi vặn. |
| `applies_to` | Phiên bản áp dụng, ví dụ "Expo SDK 52–54", "TypeScript 5.x". |
| `sources` | Link tài liệu **chính thức**: reactnative.dev, react.dev, docs.expo.dev, reactnavigation.org, redux-toolkit.js.org, tanstack.com, developer.mozilla.org, typescriptlang.org, nodejs.org, firebase.google.com, socket.io, RFC trên datatracker.ietf.org. Không dùng blog hay bài Medium. |
| `verified` | Ngày kiểm gần nhất, dạng `YYYY-MM-DD`. |

AI chỉ được hỏi và chấm trong phạm vi thẻ (xem `interview_ask`, `interview_reply`, `interview_summary` trong `server/prompts.js`). Vì vậy một ý sai trong thẻ sẽ làm AI chấm sai, và đó là lý do phải kiểm.

## Các bước kiểm một thẻ
1. **Mở từng link trong `sources`** và đọc phần liên quan. Link chết hoặc chuyển trang thì tìm trang chính thức mới rồi thay.
2. **Đối chiếu từng câu** trong `summary`, `key_points`, `pitfalls` với nguồn:
   - Đúng: giữ nguyên.
   - Đã đổi theo phiên bản mới: sửa câu và sửa `applies_to`.
   - Không tìm được trong nguồn chính thức: **bỏ câu đó**. Thẻ chỉ ghi điều chắc chắn đúng.
3. **Giữ nguyên `id`.** Nếu khái niệm đổi hẳn thì tạo thẻ mới với id mới, rồi xóa thẻ cũ.
4. **Đặt `verified`** thành ngày hôm nay, kể cả khi không phải sửa gì.
5. **Kiểm cú pháp và schema:**

```
node -e "const d=require('./data/cards/cards.json');const K='id,track,concept,summary,key_points,pitfalls,applies_to,sources,verified';const ids=new Set();d.cards.forEach(c=>{if(Object.keys(c).join()!==K)console.log('sai khóa',c.id);if(ids.has(c.id))console.log('trùng id',c.id);ids.add(c.id);if(!d.tracks[c.track])console.log('track lạ',c.id)});console.log(d.cards.length,'thẻ')"
```

6. Mở Phòng phỏng vấn, chọn đúng chủ đề, xem nhãn "cần kiểm lại" đã mất.

## Xử lý `reports.json`
Mỗi lần bấm "Báo sai" thêm một mục vào mảng: `{ "t": thời điểm ISO, "item": ..., "note": ghi chú của người dùng, "page": hash trang }`. Trường `item` tùy nơi báo:

| `item.kind` | Báo từ đâu | Cần xem |
|---|---|---|
| `interview` | Tổng kết phỏng vấn | `item.items[].cardId` (thẻ liên quan), `turns` (hỏi đáp), `summary` (điểm và câu mẫu). Bản đã lưu có `item.saved` (id buổi). |
| `vocab_quiz` | Câu sai ở Đấu nhanh | Câu, các lựa chọn, đáp án AI soạn. |
| `grade_sentence` | Đặt câu | Từ, câu người dùng viết, kết quả AI chấm. |
| `s_q12`, `s_q57`, `s_q810`, `s_q11`, `w_email`, `w_essay` | Kết quả TOEIC | Đề (`item.item`) và kết quả chấm (`item.result`). |

Cách xử lý từng mục:
1. **Đọc `note`** và phần nội dung liên quan.
2. **Phân loại:**
   - **Thẻ sai hoặc thiếu** (thường là `interview` với `cardId` không bắt đầu bằng `project:`): sửa thẻ theo các bước ở trên.
   - **AI soạn hoặc chấm sai, còn thẻ đúng:** ghi lại kiểu lỗi. Nếu lặp lại nhiều lần thì sửa prompt hoặc hàm kiểm trong `server/prompts.js`.
   - **Câu về "Dự án của bạn"** (`cardId` dạng `project:<file>#<đoạn>`): không có thẻ để sửa. Xem câu hỏi có bám đúng code không, rồi chỉnh `interview_ask_project` hoặc `interview_reply_project` nếu cần.
   - **Người dùng hiểu nhầm:** không sửa gì. Có thể thêm ý vào `pitfalls` nếu đó là chỗ dễ nhầm.
3. **Xử lý xong thì xóa mục đó khỏi mảng**, hoặc chuyển sang `reports-done.json` cùng thư mục nếu muốn giữ lịch sử. Không xóa cả file khi chưa xem hết.
4. `data/user/` nằm trong `.gitignore` nên báo cáo không lên GitHub. Còn sửa thẻ (`data/cards/cards.json`) thì có trong git, commit khi người dùng đồng ý.

## Thêm thẻ mới
- Theo đúng schema ở trên, mỗi thẻ có ít nhất một nguồn chính thức, `verified` là ngày viết.
- Bám theo những gì người dùng đã học. Các thư mục học nằm trong `E:\ReactNative`: navigation, Context/useReducer, Redux Toolkit, Zustand, axios refresh token, SecureStore, biometric, OAuth, camera/vị trí/notification, offline-first, WebSocket, Firebase.
- Track mới (ví dụ `kotlin` ở giai đoạn 3) chỉ cần thêm khóa vào `tracks` và thêm thẻ; giao diện tự hiện chủ đề mới.
