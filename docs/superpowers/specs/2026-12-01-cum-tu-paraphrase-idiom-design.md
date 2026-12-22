# Collocation, cụm chức năng, paraphrasing, idiom (đợt 2 của "từ khó + collocation + idiom + paraphrasing")

Ngày 2026-12-01. Người dùng duyệt trong chat ("Duyệt, làm đi") kế hoạch: cách A, thứ tự collocation → paraphrasing → idiom.

## Ý định
Người dùng (TOEIC 915) ôn TOEIC Speaking & Writing (thi 25/12/2026), sau đó phỏng vấn thực tập. Muốn nói/viết tự nhiên hơn:
dùng đúng cụm từ, viết lại câu (paraphrase), biết idiom; học dễ nhớ; nguồn uy tín. (Mục đích cụ thể chưa nói; Claude giả định như trên.)

## Phần 1 — Collocation & cụm chức năng (cách A: chung mục Từ vựng)
- **Nguồn (chỉ trong máy, bản quyền OUP):** Oxford Phrase List B1 175 / B2 125 / C1 75 cụm (`data/user/import/wordlists/oxford/oxford-phrase-list-b1-c1.txt`);
  OPAL phrases 502 cụm có nhãn chức năng (`opal-phrases.tsv`). Lấy các chức năng hợp Writing/Speaking: rào đón, tương phản, nguyên nhân – kết quả,
  thêm ý, đưa ví dụ, nhấn mạnh, giải thích, so sánh, thời gian; bỏ nhóm giảng bài (vague language, chuyển chủ đề, sắp xếp bài giảng, số lượng, "the X of").
- **Album:** nhóm "Cụm từ & collocation": `Cụm B1/B2/C1 · Oxford Phrase List · phần i/n` và `Cụm viết & nói · <chức năng>` (OPAL, bỏ cụm đã có ở Oxford Phrase List).
  Dựng vào `<userDir>/wordlists/phrase-albums.json` (không lên git).
- **Khóa từ:** bỏ chỗ trống `sb/sth/…/(…)` khỏi khóa (`account for sth` → `account for`), giữ dạng đầy đủ ở `pattern` để hiện trên thẻ.
  Nhập album thì từ mới có `kind: 'phrase'`, `pattern`.
- **Thẻ học:** `word_learn` có chế độ cụm: giải thích đi với gì (sb/sth/doing), mức trang trọng, hợp Writing hay Speaking; mẹo nhớ theo hình ảnh/chức năng, không bịa gốc Latin.
- **Game "Bẫy collocation"** (trong Từ vựng, có hộp Leitner riêng + Ôn tập): (a) chọn động từ đúng (make/do/take/have/give/pay/catch… + danh từ, kèm collocation công sở TOEIC);
  (b) sửa lỗi người Việt hay mắc (*do a mistake* → *make a mistake*, *learn knowledge* → *gain knowledge*). Nội dung `data/wordlists/collocations.json`
  (Trạm học soạn, mỗi mục có `check` là từ khóa để tra Oxford/Cambridge), khoảng 120–150 mục.

## Phần 2 — Paraphrasing (mục riêng trong Writing)
- AI đưa câu nguồn (đề tài TOEIC, tự soạn, không chép ETS) + kỹ thuật yêu cầu: đồng nghĩa, đổi từ loại, chủ động ↔ bị động, đổi liên từ/giới từ (because → due to),
  gộp/tách câu, và 2 dạng áp dụng đề thi: viết lại đề Q8 thành câu mở bài, nhắc lại câu hỏi Q11.
- AI chấm: giữ nghĩa, đúng ngữ pháp, đã đổi đủ (không chép nguyên cụm dài), tự nhiên; trả `ok`, nhận xét tiếng Việt, 2 cách viết hay hơn. Có "Bàn luận thêm".
- Hộp Leitner theo **kỹ thuật**; Ôn tập hỏi lại kỹ thuật sai nhiều bằng câu MỚI.
- Nguồn kỹ thuật: Purdue OWL "Paraphrasing" (ghi nguồn trong trang).

## Phần 3 — Idiom
- Khoảng 150 idiom hay dùng (công việc, tiền bạc, thời gian, thành công/thất bại, quan hệ, cảm xúc), nội dung `data/wordlists/idioms.json` (Trạm học soạn):
  nghĩa, **thành ngữ Việt tương đương** (nếu có), nghĩa đen → nghĩa bóng, mức trang trọng (nói được / tránh trong bài luận), link tra Cambridge.
- Vào chung Từ vựng như cụm: nhóm "Idiom" theo đề tài, `kind: 'idiom'`; thẻ hiện thành ngữ Việt và mức trang trọng.

## Không làm
- Không sửa `data/user/vocab.json`/`state.json` trực tiếp; không thêm npm; không đưa danh sách Oxford lên git; không dùng Academic Collocation List (Pearson cấm).

## Chia việc
- Claude: phần dữ liệu cụm (hàm thuần + script + server + nhập album có `pattern`/`kind` + chế độ cụm trong `word_learn`), có test.
- Neon (agy `gemini-4-neon-xhigh`), lần lượt: đợt Q game collocation + nội dung; đợt R paraphrasing; đợt S idiom. Claude kiểm từng đợt (diff, test, đọc mẫu nội dung, thử 8782).
