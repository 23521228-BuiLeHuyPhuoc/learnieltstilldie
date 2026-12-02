# Số từ mới mỗi ngày vừa sức (thiết kế ngắn, đã duyệt 2/12)

## Vì sao làm
Kho từ quá lớn: 856 từ chờ học, các album còn hàng nghìn từ. Người dùng muốn kế hoạch ngày tự đưa ra số từ mới vừa sức và có căn cứ nghiên cứu, thay vì con số đặt tay (cố định 10 từ, tồn trên 100 thì giảm còn 5, trên 200 thì ngưng).

Căn cứ nghiên cứu:
- Học lần đầu thì nhanh: Nation 1980 (Elgort 2011 dẫn lại) cho thấy 1 giờ học được 30–100 cặp từ – nghĩa. Phần tốn công là ôn lại.
- Anki Manual: học đều 20 thẻ mới mỗi ngày sinh ra khoảng 200 lượt ôn mỗi ngày, tức mỗi từ cần khoảng 10 lượt ôn. Khi ôn dồn thì phải giảm thẻ mới.
- Nakata & Webb 2016: chia lô nhỏ hay học cả lô gần như không khác nhau; điều quyết định là giãn cách giữa các lần ôn.

Dữ liệu thật ngày 2/12:
- Tỉ lệ nhớ đúng là 62% (227 trên 369 lượt).
- 915 từ được bấm "Đã biết rồi" đang nằm ở hộp 4, trong đó 887 từ đến hạn cùng lúc vào 8–9/12.
- Hộp 5 lặp lại 16 ngày một lần mãi mãi.
- Mô phỏng 6 tuần theo luật cũ: chỉ học thêm được khoảng 25 từ mới.

## Mục tiêu
- Số từ mới mỗi ngày = thời gian dành cho từ vựng chia cho (công học lần đầu + công ôn lại). Công ôn lại tính theo tỉ lệ nhớ đúng thật.
- Lý do của con số ghi ngay dưới bước kế hoạch, kèm ước tính bao lâu học hết số từ chờ học.
- Từ "Đã biết rồi" chỉ kiểm lại 1 lần, mỗi ngày tối đa 30 từ, và không chặn từ mới.
- Từ đã qua hộp 5 thì khoảng ôn tiếp tục giãn ra, để lượng ôn không phình mãi.

## Không làm
- Không đổi luồng Học từ mới 4 bước và các trò ôn.
- Không ghi đè `data/user/vocab.json` bằng tay. Mọi thay đổi xảy ra khi người dùng ôn trên web.
- Không khóa hay giới hạn theo ngày thi.

## Cách tính (hàm thuần trong `js/core.js`)
**Tỉ lệ nhớ đúng `p`**
- Nguồn chính: tổng lượt ôn từ đang học trong 14 ngày gần nhất, đếm theo ngày ở `state.days[k].rv = {n, ok}`. Lượt kiểm từ "đã biết" không tính.
- Nếu dưới 30 lượt: lấy tổng `ok/n` của các từ đang học trong sổ (cần ít nhất 30 lượt).
- Nếu vẫn chưa đủ: tạm tính 80%.
- Kẹp `p` trong khoảng 0,5–0,97.

**Số lượt ôn mỗi từ cần, `E(p)`**
- Trả lời sai thì từ về hộp 1, nên `E` là số lượt kỳ vọng để đúng 5 lần liên tiếp (từ hộp 1 đến khi qua hộp 5): `E = (1 − p⁵) / ((1 − p)·p⁵)`.
- Với `p` = 62%, 80%, 90% thì `E` lần lượt khoảng 26, 10 và 7.

**Công mỗi từ mới**
- `1,2 + E/6` phút. 1,2 phút là luồng 4 bước; mỗi lượt ôn khoảng 10 giây, như kế hoạch đang tính.

**Số từ mới bền vững**
- `steady = round(B / công mỗi từ)`, trong đó `B` là cài đặt `vocabMinutes` (mặc định 30, kẹp 10–120).

**Hôm nay**
- `learnDue` là số từ đang học đến hạn. `knownDue` là số từ "đã biết" đến hạn.
- `reviewTarget = min(learnDue, B×6)`: phần ôn được dùng hết thời gian dành cho từ vựng.
- `knownTarget = min(knownDue, 30)`.
- `newTarget = min(steady, dailyNewWords, floor((B − reviewTarget/6) / 1,2))`.
- Nếu `newTarget` bằng 0 thì bỏ bước từ mới và ghi lý do ở bước ôn.
- Bỏ hai ngưỡng 100/200 cũ.

**Hộp và khoảng ôn (`review`)**
- Từ "đã biết" (status `known`, hộp dưới 5):
  - đúng: sang hộp 5 với `ivl = 120` ngày;
  - sai: chuyển status thành `learning` và về hộp 1.
- Từ ở hộp 5 trả lời đúng: `ivl` đi theo thang 16 → 30 → 60 → 120 rồi giữ ở 120.
- Trả lời sai: về hộp 1 và xóa `ivl`.
- `setWordBox` cũng xóa `ivl`.

**Thứ tự ôn**
- `dueList` và `pickWords` xếp từ đang học trước, từ "đã biết" sau.

## Nối vào app
- `reviewWord` cộng `rv` của ngày khi từ không phải "đã biết".
- Trang Học từ mới và các thẻ hạn mức lấy số từ hôm nay từ bước `vocab_new` của kế hoạch. Nếu hôm nay kế hoạch không có từ mới, trang ghi rõ lý do và vẫn cho học thêm một lượt.
- Cài đặt:
  - thêm "Thời gian cho từ vựng mỗi ngày (phút)";
  - ô cũ đổi tên thành "Tối đa từ mới mỗi ngày";
  - server thêm `vocabMinutes: 30`.
- Huy hiệu số từ đến hạn ở thanh bên đếm từ đang học, cộng tối đa 30 từ "đã biết".
- Nâng `PLAN_V` lên 4 để kế hoạch hôm nay tính lại theo cách mới mà vẫn giữ tiến độ.

## Cách đã cân nhắc
- **(a) Kiểm từ "đã biết" 1 lần, mỗi ngày tối đa 30 từ, đúng thì 4 tháng sau mới hỏi lại.** Người dùng chọn cách này.
- (b) Tin luôn, bỏ khỏi lịch ôn: nhanh nhất, nhưng từ bấm nhầm sẽ không bao giờ lộ ra.
- (c) Giữ như cũ, chỉ không tính vào tồn: vẫn tốn khoảng 57 lượt ôn mỗi ngày, kéo dài mãi.

## Những chỗ người làm tự quyết
- Câu chữ trong dòng lý do.
- Huy hiệu ở thanh bên.
- Ngưỡng 30 lượt để tin tỉ lệ nhớ đúng.
