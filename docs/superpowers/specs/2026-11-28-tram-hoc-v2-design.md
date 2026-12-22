# Thiết kế bổ sung v2: Trạm học

Ngày: 2026-11-28 · Bổ sung cho `2026-11-27-tram-hoc-design.md`. Người dùng đã yêu cầu làm, nên đây là căn cứ để triển khai.

## Người dùng yêu cầu gì (tóm lời họ)
1. Bôi đen một đoạn tiếng Anh bất kỳ thì hiện popup để thêm vào sổ từ; AI tự biết nghĩa.
2. Học cả ngữ pháp. Tham khảo tab "Ngữ pháp" trong sheet (121 chủ điểm), nhưng tab đó chưa đủ.
3. Phỏng vấn đang khó quá: cần chia nhỏ câu hỏi và nhịp độ dễ chịu hơn. Hỏi xong phải biết mình sai chỗ nào, sửa thế nào, đáp án đúng là gì, và được bàn luận thêm về câu đó.
4. Lấy kho từ album IELTS (ban đầu định lấy từ Hapio; 28/11 người dùng đổi ý: tự tìm nguồn uy tín trên mạng). Từ trong sheet là những từ đã học sơ; giờ muốn học **từ mới**, với giao diện học và giải nghĩa giúp nhớ lâu.
5. Lỗi: nhiệm vụ hôm nay không ghi nhận đúng (ví dụ làm phỏng vấn mà không thấy tính).
6. DSA phải có giao diện nộp code như LeetCode, bài từ medium trở xuống.
7. Đừng quên yêu cầu ban đầu: project React Native thứ 2, học Kotlin, 2 project Kotlin. Phải thiết kế cho đủ.
8. Sau khi chấm Writing hay phỏng vấn, lỗi phải được gửi ngay cho AI (Neon) để điều chỉnh danh sách ôn, không để danh sách cũ mãi.

## Ràng buộc mới
- Máy có Node 24, Python 3.14, Java 8. Không có Kotlin compiler; Java 8 quá cũ cho Kotlin 2 và Android hiện đại.
- AI vẫn qua agy như trước. Model nhanh để soạn bài, model mạnh (Neon) để chấm và điều chỉnh kế hoạch.
- Không chép nội dung có bản quyền:
  - Kho từ mới: chỉ dùng danh sách từ có giấy phép mở (TSL, NAWL, CC BY-SA 4.0, ghi nguồn); nghĩa, ví dụ, mẹo nhớ do AI của mình soạn.
  - Đề DSA tự viết lời, không chép nguyên văn LeetCode.
- Màn Hôm nay vẫn tối đa 4 nhiệm vụ, để không làm người dùng ngợp thêm.

## 1. Bôi đen để thêm từ
- Bắt sự kiện chọn chữ trên toàn trang, trừ trong ô nhập liệu. Popup hiện khi vùng chọn có 1–6 từ tiếng Anh (chỉ chữ Latin, dấu cách, `-`, `'`).
- Popup nổi ngay cạnh vùng chọn, gồm 3 nút:
  - **Thêm vào sổ từ**
  - **Nghe**
  - **Tra nhanh:** AI trả nghĩa ngay trong popup.
- Nếu từ đã có trong sổ thì ghi "Đã có, hộp n".
- `word_fill` nhận thêm `context`, là câu chứa từ đó, để AI chọn đúng nghĩa trong ngữ cảnh. Từ thêm theo cách này ghi nguồn là trang đang mở.
- Bấm ra ngoài hoặc nhấn Esc thì popup đóng.

## 2. Ngữ pháp (`#/ngu-phap`)
**Dữ liệu**
- `data/grammar/topics.json` dựng bằng script `scripts/build-grammar.js` từ `data/user/import/grammar.csv` (121 chủ điểm, gồm tên, cấu trúc, ví dụ, lưu ý, mức hiểu % người dùng tự ghi).
- Bổ sung khoảng 12 chủ điểm hay gặp trong TOEIC Speaking & Writing mà sheet chưa có: mạo từ, giới từ thời gian và nơi chốn, so sánh hơn/nhất, từ loại (word form), danh từ ghép, cách dùng because/so/therefore trong bài luận, cụm từ nêu ý kiến, câu đề nghị và yêu cầu trong email, cấu trúc mô tả tranh, số ít/số nhiều... Các chủ điểm này ghi `source: "bo-sung"`.
- Chia nhóm: Cấu trúc câu, Thì, Hòa hợp chủ vị, Động từ khuyết thiếu, To V / V-ing, Bị động, Điều kiện, Wish / giả định, Tường thuật, Mệnh đề, Liên từ, Đảo ngữ / nhấn mạnh, Phân biệt từ, Lỗi thường gặp, TOEIC S&W.

**Trang chủ điểm**
- Thẻ quy tắc lấy từ sheet.
- Nút "Giải thích dễ hiểu": AI soạn một lần rồi lưu ở `data/user/grammar-cache.json`. Gồm giải thích ngắn bằng tiếng Việt, 3 ví dụ ngữ cảnh công sở, lỗi người Việt hay mắc, và khi nào dùng trong TOEIC Speaking/Writing.
- Phần "Luyện tập": mỗi lần AI soạn 5 câu mới, trộn 4 dạng: chọn đáp án, tìm và sửa lỗi sai, viết lại câu, tự viết một câu dùng cấu trúc đó (AI chấm).

**Tiến độ và game**
- Mỗi chủ điểm có hộp Leitner riêng như từ vựng. Mức hiểu % trong sheet đổi sang hộp ban đầu: 100% thành hộp 3, 50% thành hộp 1.
- Game "Sửa lỗi 60 giây": câu có lỗi ngữ pháp, chọn chỗ sai rồi chọn cách sửa.
- Danh sách "Chủ điểm cần ôn" ưu tiên những chủ điểm do mục 8 đẩy lên.

## 3. Phỏng vấn kiểu mới
- **Mức độ** Dễ, Vừa, Khó (mặc định Dễ):
  - Dễ: hỏi từng ý nhỏ, mỗi câu tối đa 2 câu ngắn, một ý duy nhất.
  - Vừa: hỏi "vì sao" và so sánh.
  - Khó: tình huống, trade-off.
- **Thang hỏi:** mỗi thẻ đi theo bậc định nghĩa → vì sao → ví dụ → tình huống. Mức Dễ dừng ở bậc 2–3.
- **Ngay sau mỗi câu** (không đợi tới cuối buổi), hiện thẻ nhận xét gồm:
  - Đúng chỗ nào.
  - Sai hoặc thiếu chỗ nào.
  - "Câu của bạn viết lại cho đúng": giữ ý của người dùng, sửa phần sai.
  - Đáp án mẫu ngắn.
  - Link nguồn của thẻ.
- **Bàn luận thêm:** nút mở khung chat tự do về đúng câu đó. AI giải thích, đặt câu hỏi gợi mở, trả lời thắc mắc, bám theo thẻ. Bấm "Câu tiếp theo" thì quay lại buổi phỏng vấn.
- **Lịch sử:** lưu nhận xét từng câu. Phần tổng kết cuối buổi vẫn giữ.
- Thêm thẻ cho track Kotlin và Android (xem mục 7).

## 4. Học từ mới và kho IELTS
**Nhập từ**
- Nguồn: TOEIC Service List 1.2 (1.247 từ) và New Academic Word List 1.2 (957 từ) của dự án NGSL, giấy phép CC BY-SA 4.0. Chia album 100 từ theo tần suất (13 album TOEIC, 10 album IELTS học thuật), lưu ở `data/user/import/new-words.json`, dạng `[{album, source, words:[...]}]`. Ghi nguồn trong README và ở trang Học từ mới.
- Nhập vào sổ với `status: "new"` (chưa học), tách khỏi các từ đang ôn. Có nút "Nhập file từ mới (JSON/CSV)" để nhập thêm sau này.

**Luồng "Học từ mới" (`#/tu-vung/hoc-moi`)**
- Mỗi ngày một lượt, mặc định 10 từ, chỉnh được trong Cài đặt. Người dùng chọn album muốn học.
- Mỗi từ đi qua 4 bước, thiết kế để kích thích trí nhớ:
  1. **Gặp từ:** từ, phiên âm, nghe phát âm, từ loại.
  2. **Đoán nghĩa trước:** hiện một câu ví dụ có từ đó, người dùng đoán nghĩa bằng cách gõ hoặc chọn, rồi mới lật. Tự đoán trước giúp nhớ lâu hơn.
  3. **Lật thẻ:**
     - Nghĩa tiếng Việt và định nghĩa tiếng Anh ngắn.
     - **Mẹo nhớ** do AI soạn: liên tưởng âm thanh, hình ảnh, hoặc gốc từ (dùng tab "Gốc từ" trong sheet ở `data/user/import/etymology.csv` nếu khớp gốc).
     - Họ từ (danh, động, tính, trạng), 2–3 collocation, 2 ví dụ ngữ cảnh IELTS/TOEIC, từ đồng nghĩa và trái nghĩa.
  4. **Kiểm tra ngay:** 2 câu nhỏ (chọn nghĩa, điền từ vào câu).
- Cuối lượt: ôn trộn lẫn tất cả từ vừa học. Xong thì từ vào hộp 1, hẹn ôn ngày mai.
- Nội dung thẻ học do task `word_learn` soạn, theo lô 5 từ, có kho soạn sẵn kind `new_word_cards` để không phải chờ.
- Trang Từ vựng tách rõ "Đang ôn (từ sheet)" và "Từ mới (IELTS)", mỗi bên có số liệu riêng.

## 5. Sửa lỗi nhiệm vụ hôm nay
- Tìm nguyên nhân thật. Nghi vấn hiện tại: nhiệm vụ phỏng vấn chỉ được tính khi bước tổng kết chạy thành công. Rời giữa chừng hoặc tổng kết lỗi thì mất.
- Sửa: tính ngay khi xong câu phỏng vấn đầu tiên.
- Rà mọi hoạt động mới (Boss từ khó, Đặt câu, Speaking các dạng, ngữ pháp, DSA, học từ mới) xem đều gọi `progress()` đúng loại.
- Xử lý qua ngày khi trang đang mở: tạo nhiệm vụ ngày mới.
- Màn Hôm nay vẽ lại khi nhiệm vụ thay đổi.
- Viết test cho `applyEvent` và `makeQuests`.

**Nhiệm vụ mới, vẫn tối đa 4 ô:**
- Ô 1: từ vựng (ôn từ hoặc học từ mới).
- Ô 2: TOEIC, đổi giữa Speaking và Writing.
- Ô 3: khóa luận.
- Ô 4: xoay vòng theo ngày qua mọi loại đang bật (ngữ pháp, phỏng vấn, DSA; từ đợt E thêm Kotlin và các project). Ưu tiên phần có nhiều lỗi từ mục 8.

## 6. DSA nộp code (`#/dsa`)
**Bộ đề**
- Khoảng 40 bài easy/medium, tự viết lời bằng tiếng Việt, ở `data/dsa/problems.json`. Mỗi bài có: id, tiêu đề, độ khó, tag, đề bài, chữ ký hàm, ví dụ, ràng buộc, 10–15 test (có biên), lời giải mẫu bằng JS (dùng để kiểm test), gợi ý 3 nấc.
- Chủ đề: mảng/hash, hai con trỏ, cửa sổ trượt, stack, binary search, danh sách liên kết, cây, đồ thị/BFS/DFS, quy hoạch động cơ bản, khoảng (interval), heap.
- Danh sách liên kết và cây dùng dạng mảng ở đầu vào/ra, có hàm dựng sẵn.
- Script `scripts/check-dsa.js` chạy lời giải mẫu qua mọi test để bảo đảm test đúng.

**Ngôn ngữ**
- JavaScript chạy trong Web Worker ở trình duyệt, giới hạn 2 giây mỗi lượt.
- Python chạy ở server bằng `python`, trong thư mục tạm, giới hạn thời gian và độ dài output.
- Kotlin chưa có vì máy chưa có compiler; ghi chú điều này trong giao diện.

**Giao diện**
- Trái: đề bài. Phải: ô code (font mono, Tab chèn 2 dấu cách, tự thụt dòng cơ bản, mỗi bài nhớ code riêng).
- Nút **Chạy** (test ví dụ) và **Nộp** (toàn bộ test).
- Kết quả từng test: đạt/không, đầu vào, mong đợi, nhận được, thời gian. Phán quyết: Accepted, Wrong Answer, Runtime Error, Time Limit.

**AI**
- Nút gợi ý 3 nấc.
- Sau khi Accepted hoặc sai 3 lần, Neon review: độ phức tạp, chất lượng code, cách tốt hơn, 2 câu hỏi vặn kiểu phỏng vấn.
- Kết quả review đi vào mục 8.

**Tiến độ:** bài đã giải, số lần nộp, thống kê theo tag. Nhiệm vụ loại `dsa`.

## 7. Lộ trình và dự án (`#/lo-trinh`)
**Dữ liệu và cách hiện**
- Kế hoạch tĩnh ở `data/roadmap.json`, tiến độ trong state.
- Dòng thời gian từ hôm nay tới tháng 3/2027 gồm 6 track:

| Track | Thời gian | Ghi chú |
|---|---|---|
| TOEIC S&W | tới 25/12 | |
| Khóa luận | tới 31/12 | |
| Project React Native 2 | từ 26/12, khoảng 4 tuần | |
| Kotlin cơ bản và Android | từ tháng 1 | |
| Project Kotlin 1 | | |
| Project Kotlin 2 | | |

- Mọi track **mở ngay từ hôm nay**. Ngày trong lộ trình chỉ là gợi ý. Ngày 28/11 người dùng yêu cầu không lấy mốc TOEIC hay khóa luận để giới hạn bất cứ thứ gì. Cài đặt cho bật/tắt track nào được đưa vào nhiệm vụ hằng ngày, mặc định bật hết.

**Project React Native 2**
- Đề tài gợi ý: app học từ vựng offline-first.
  - Expo Router, SQLite, lặp lại ngắt quãng, notification nhắc ôn, cử chỉ vuốt.
  - Dùng lại kinh nghiệm từ Trạm học.
- Khoảng 8 mốc, mỗi mốc có tiêu chí "xong khi", link tới thẻ kiến thức liên quan và một nút "Nhờ mentor xem".

**Kotlin và Android**
- Các module: Kotlin cơ bản (so sánh với TypeScript), null safety, collection và lambda, OOP trong Kotlin (data class, sealed class, object), coroutine và Flow, Jetpack Compose cơ bản, state và ViewModel, Navigation, Room, Retrofit, Hilt, testing.
- Mỗi module có 3 phần:
  1. **Bài học đối thoại:** AI dạy bằng cách hỏi gợi mở, dựa trên thẻ `kotlin`/`android`.
  2. **Đoán kết quả code:** AI soạn từ thẻ.
  3. **Bài tập viết code:** người dùng viết Kotlin, AI review; nút mở Kotlin Playground (play.kotlinlang.org) để tự chạy.
- Nếu sau này cài JDK 17 và kotlinc thì thêm phần chạy thật. Ghi hướng dẫn cài vào trang.

**Hai project Kotlin**
- Project 1: app ghi chú/chi tiêu dùng Compose, Room, ViewModel.
- Project 2: app có gọi mạng dùng Retrofit, cache offline, kiến trúc nhiều lớp, test.
- Mỗi project khoảng 8 mốc.

**Mentor dự án**
- Người dùng chọn thư mục dự án. Server đọc các file chính (dùng lại `server/project.js`, có chặn file bí mật).
- AI xem tiến độ so với mốc và đề xuất bước tiếp theo.

**Thẻ kiến thức mới:** track `kotlin` khoảng 25 thẻ, `android` khoảng 15 thẻ, có nguồn chính thức (kotlinlang.org, developer.android.com). Dùng cho cả phỏng vấn lẫn bài học.

## 8. Vòng điều chỉnh tự động
- Sau mỗi lần chấm Writing/Speaking, tổng kết phỏng vấn, hoặc review DSA, client gửi ngay task `update_study_plan` (model mạnh Neon, ưu tiên cao, chạy nền, không bắt người dùng chờ).
- Đầu vào: lỗi vừa mắc, danh sách id chủ điểm ngữ pháp, id thẻ kiến thức.
- Đầu ra:

```json
{"grammar": [{"id": "...", "why_vi": "..."}],
 "words": [{"word": "...", "context": "..."}],
 "concepts": [{"cardId": "...", "why_vi": "..."}],
 "note_vi": "lời khuyên 1-2 câu"}
```

- Áp dụng kết quả:
  - Chủ điểm ngữ pháp: đặt đến hạn ngay và đánh dấu ưu tiên.
  - Từ: thêm vào sổ dưới dạng từ mới, có ngữ cảnh.
  - Thẻ: tăng ưu tiên khi chọn câu phỏng vấn.
  - `note_vi`: hiện ở màn Hôm nay, mục "Ôn theo lỗi gần đây".
- Hiện toast "Đã cập nhật danh sách ôn theo lỗi vừa rồi". Lưu lịch sử điều chỉnh để xem lại.

## Thứ tự làm (mỗi đợt giao Neon xhigh, Claude kiểm tra)
- **A:** mục 5, 1, 8, kèm dựng `data/grammar/topics.json` vì mục 8 cần danh sách id chủ điểm.
- **B:** mục 2 và 3.
- **C:** mục 4 (dùng file từ IELTS khi có; chưa có thì vẫn chạy với file mẫu nhỏ).
- **D:** mục 6.
- **E:** mục 7.

## Để người xây quyết
Bố cục và hiệu ứng cụ thể, chi tiết prompt và schema, cách chia nhóm chủ điểm, danh sách đề DSA cụ thể, các mốc dự án cụ thể. Tất cả phải giữ phong cách giao diện hiện có, chạy offline trừ phần gọi AI, và có test cho logic thuần.
