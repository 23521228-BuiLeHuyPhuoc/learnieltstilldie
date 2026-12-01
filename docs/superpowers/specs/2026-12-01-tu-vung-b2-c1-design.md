# Từ vựng B2–C1 nhiều nguồn (đợt 1 của "từ khó + collocation + idiom + paraphrasing")

Ngày 2026-12-01. Người dùng duyệt trong chat ("khoan, giữ lại B1 đi, còn lại làm như kế hoạch").

## Ý định
Người dùng TOEIC 915, đang ôn TOEIC Speaking & Writing (thi 25/12/2026). Kho album đề tài hiện chỉ có B1–B2 theo CEFR-J,
B1 phần lớn đã biết (bấm "Đã biết" ~80% từ trong top 3.000 tần suất). Họ muốn **nhiều từ B2 và C1 hơn, có nguồn uy tín**,
học dễ nhớ. Collocation, idiom, paraphrasing là các đợt sau (bàn riêng), không thuộc file này.

## Mục tiêu
- Giữ toàn bộ B1 (người dùng đổi ý: không bỏ B1).
- Mỗi từ lấy **mức cao hơn giữa CEFR-J 1.5 (A1–B2) và Oxford 5000 (B2–C1)**; Octanove C1/C2 chỉ quyết định mức cho từ hai nguồn kia không có. Thẻ ghi đủ các nguồn, ví dụ "CEFR-J B1 · Oxford B2".
  - Sửa khi kiểm (2026-12-01): Octanove ghi mức theo **nghĩa hiếm** của từ (behind A1, class A1, firm B1 đều có một nghĩa C1), để nó nâng mức thì 204 từ quen bị đẩy lên C1/C2. Nên Octanove không nâng từ đã có ở CEFR-J/Oxford.
- Thêm từ mới: Oxford B2/C1 và Octanove C1/C2 chưa có trong CEFR-J. C2 để riêng (nâng cao, học sau).
- Kết quả dựng: B1 1.279 · B2 2.886 · C1 2.063 · C2 844 = 7.072 từ, 163 album (10–60 từ/album).
- Từ đã nhập vào sổ (đã học, "Đã biết", chờ học) giữ nguyên trạng thái và khóa album.

## Không làm
- Không sửa trực tiếp `data/user/vocab.json`, không xóa từ nào trong sổ.
- Không dùng EFLLex (mức theo lần xuất hiện đầu trong sách đọc, nhiễu: *kiwi*, *11th* ở B2/C1), Kelly (chỉ theo tần suất, máy chủ hỏng, NC), EVP (không có bản tải).
- Không đưa danh sách hay mức của Oxford lên git (bản quyền OUP).

## Ràng buộc
- Offline, không thư viện npm. Logic thuần trong `server/topic-albums.js` có test.
- Nguồn nằm ở `data/user/import/wordlists/{cefrj,oxford,octanove}/` (gitignored, có NGUON.md).
- File album dựng ra có mức Oxford nên ghi vào `data/user/wordlists/topic-albums.json` (gitignored). Server ưu tiên file này,
  không có thì dùng `data/wordlists/topic-albums.json` (bản CEFR-J trong git) như cũ.
- Phân đề tài cho từ mới ghi thêm vào `data/wordlists/topic-assign.json` (trong git: chỉ là từ → đề tài, không có mức).

## Cách làm (đã chọn)
1. Hàm thuần: `parseOctanoveRows`, `parseOxfordLevels`, `effectiveLevel`, `mergeLevels` (giữ `levels: {cj, ox, oc}`), `buildTopicAlbums` nhận B1–C2 và `minSize` (đề tài dưới 10 từ ở một mức thì dồn về nhóm đa dụng).
2. Phân đề tài ~2.400 từ mới: Neon (agy `gemini-4-neon-xhigh`) chia theo 19 đề tài + 3 nhóm đa dụng, Claude kiểm (đủ từ, id hợp lệ, đọc mẫu).
3. Script `scripts/build-topic-albums.js` đọc 3 nguồn + NGSL 31K (xếp từ hay gặp lên trước), ghi file album vào thư mục người dùng.
4. Server: `loadTopicAlbums` ưu tiên file người dùng; `/api/wordlists` trả thêm bản đồ mức từng từ (`wordLevels`).
5. Giao diện: nhóm "Đề tài B1–C2", lọc mức B1/B2/C1/C2, dòng nguồn ghi đủ 3 nguồn, thẻ Học từ mới / Lướt nhanh hiện "CEFR-J B1 · Oxford B2".

Cách khác đã cân nhắc: giữ nguyên 94 album cũ và chỉ thêm album cho từ mới (không xáo trộn nhưng 669 từ Oxford xếp C1 vẫn nằm
trong album B1/B2, người học bỏ qua B1 sẽ không gặp). Không chọn vì đi ngược ý "lấy mức cao hơn".

## Album cũ sau khi dựng lại
Tên album là khóa trong sổ. Album đổi thành phần nhưng giữ tên vẫn học bình thường (Học từ mới lọc theo `w.album`).
Tên album cũ không còn trong kho thì từ chờ học của nó hiện ở nhóm "Đã nhập" như album tự nhập, vẫn học được.

## Để người làm tự quyết
Cỡ album (giữ tối đa 60 từ/album như cũ), thứ tự đề tài, cách hiện nhãn nguồn sao cho gọn.
