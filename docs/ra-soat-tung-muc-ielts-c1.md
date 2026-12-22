# Rà soát từng mục học IELTS theo nguồn gốc (18/12/2026)

Đích: IELTS Academic overall 7.5 = C1 (Listening/Reading 8.0, Writing/Speaking 7.0).

Mỗi mục gồm 5 phần:
- web đang có gì (số đếm thật trên máy);
- nguồn gốc nói mức này cần gì (có link, số liệu tự kiểm hôm nay);
- còn thiếu gì;
- quyết định;
- cái cần tải hoặc cần mua.

Chưa sửa code. File này thay phần "Hiện có và cần có" của `docs/de-xuat-tai-lieu-2027.md`. Các prompt T/K trong file đó sẽ sửa lại theo đây sau khi người học chốt.

> **Tình trạng 21/12/2026.** Số "Web đang có" bên dưới là ảnh chụp tối 18/12, giữ nguyên. Từ đó tới nay:
> - **Đã tải** (18/12, 22:52): EVP B2–C1 (`data/user/import/wordlists/evp/EVP-B2-C1.json`) và EGP (`data/user/import/wordlists/egp/EGP.xlsx`).
> - **Từ vựng:** phrasal verb thành tầng 5 của lộ trình (PHaVE cộng phrasal verb của EVP B2–C1, commit `2048805`). Tầng 6 là từ B2–C1, lấy cấp theo album CEFR-J, Oxford 5000, Octanove. Lộ trình chưa đi theo từng nghĩa, từng cụm của EVP.
> - **Sách trên máy:** Cambridge 10–21, Official Guide, IELTS Trainer 2 và các sách trong Tủ sách đã vào web (Đợt 7, commit `6bd4d27`, `8e658e2`). Thư viện tự nhận đề. Theo bàn giao ngày 19/12, kho luyện có 96 Passage Reading và 132 Part Listening; thi thử dùng 28 đề Cambridge 15–21. Các dòng "0 đề" ở mục 6 và mục 8 không còn đúng.
> - **Writing, Speaking:** bài học có bài hướng dẫn cùng dạng đề của Official Guide (commit `e7af386`). Đã lưu 12 bài nói mẫu band 5–9 của ielts.org, chỉ có Part 2 và Part 3.
> - **Chưa làm** (vẫn theo "Sửa web" cuối file):
>   - gắn cấp EGP cho 133 chủ điểm ngữ pháp và thêm điểm B2–C1 còn thiếu (web chưa đọc `EGP.xlsx`);
>   - 3 chỉ báo phát âm còn thiếu (vẫn 5 nhóm cũ);
>   - Luyện đọc bằng bài AI vẫn 5 dạng câu;
>   - Sổ lỗi vẫn 6 nhóm.

## Nguồn dùng chung

| Nguồn | Kiểm ngày 18/12 | Dùng cho |
|---|---|---|
| ielts.org: định dạng đề Listening, Reading, Writing, Speaking | đọc trang | Mọi mục |
| ielts.org: Writing và Speaking key assessment criteria, band descriptors (2023) | PDF trong `data/user/ielts/Tai lieu ielts.org/tieu-chi-cham/` | Writing, Speaking, phát âm, ngữ pháp, từ vựng |
| Cambridge English Vocabulary Profile (EVP Online, bản Anh-Anh) | đếm theo bộ lọc cấp | Từ vựng |
| Cambridge English Grammar Profile (EGP Online) | đếm theo bộ lọc cấp | Ngữ pháp |
| Capel (2012), *English Profile Journal* 3(1), Cambridge University Press | đọc bài gốc | Từ vựng C1 |
| O'Keeffe & Mark (2017), *International Journal of Corpus Linguistics* 22(4) | bản tóm tắt hội nghị | Ngữ pháp |
| Milton & Alexiou, bảng "Vocabulary size and the CEFR" (dẫn Milton & Alexiou 2009) | đọc bài gốc | Từ vựng |
| British Council LearnEnglish, ngữ pháp C1 | trang mục lục | Ngữ pháp |

---

## 1. Từ vựng (`#/tu-vung`)

**Web đang có**
- Sổ từ: 2.742 mục, trong đó 661 từ IT.
- Kho mở rộng: 7.072 từ đơn chia theo cấp: B1 1.279, B2 2.886, C1 2.063, C2 844. Cấp lấy từ CEFR-J, Oxford 5000 và Octanove, mỗi từ lấy cấp cao nhất giữa các nguồn.
- 20 chủ đề IELTS: 240 từ và 38 idiom.
- 140 collocation, 40 cụm chức năng, 149 idiom.
- Album cụm 646 mục: Oxford Phrase List 372 (B1 174, B2 124, C1 74) và 274 cụm OPAL.
- Đã tải về nhưng web chưa đọc: OPAL 1.339 từ, 284 trong 501 cụm OPAL chưa có trong album, AWL 570 họ từ, PHaVE 150 phrasal verb (288 nghĩa), AFL khoảng 600 cụm, PHRASE List 505 cụm, Academic Collocation List 2.469 cụm, NGSL-31K.

**Nguồn nói gì**
- EVP Online, bản Anh-Anh, đếm 18/12: tổng **15.696 mục**. Mỗi mục là một nghĩa của từ, một cụm, một phrasal verb hoặc một idiom. Theo cấp: **B2 4.164, C1 2.410, C2 3.807**.
- Capel (2012):
  - EVP có 6.970 từ gốc, khoảng 4.700 từ gốc tính tới hết B2.
  - Riêng C1 có 1.622 từ và nghĩa mới.
  - Lên mức C, số nghĩa và cụm tăng thêm hơn 5.000.
  - Nhóm Cambridge dùng AWL và AFL để soạn phần C.
- Milton & Alexiou: người học C1 biết khoảng 3.750–4.500 từ trong 5.000 từ thông dụng nhất.
- Band descriptors Writing và Speaking mức 7 chấm ba điều: từ ít gặp và idiom, văn phong, collocation. Speaking chấm thêm khả năng nói vòng (paraphrase) khi thiếu từ.

**Còn thiếu**
- Cấp độ trong web chỉ gắn cho cả từ, chưa gắn cho từng nghĩa hay từng cụm. Theo Cambridge, phần mới ở mức C chủ yếu nằm ở nghĩa và cụm.
- Chưa có phrasal verb.
- Collocation học thuật mới có 140 mục.
- Lộ trình chưa đọc các danh sách đã tải.

**Quyết định**
- Xương sống của lộ trình là **EVP mức B2 và C1: 6.574 mục** gồm nghĩa, cụm, phrasal verb, idiom. Không lấy C2.
- Từ đơn xếp cấp theo Oxford 5000 và Octanove như hiện tại, bỏ C2.
- Phrasal verb lấy theo PHaVE, đối chiếu cấp với EVP.
- Collocation và cụm học thuật lấy từ ACL, AFL, PHRASE List, OPAL phrases. Các danh sách này không ghi cấp CEFR nên trên web ghi rõ là "danh sách học thuật".
- **Bỏ NGSL-31K**: danh sách xếp theo tần suất, không ghi cấp, nên không lọc được từ C2 và từ hiếm.

**Cần tải**
- EVP mức B2 và C1. Điều khoản EVP cho phép tải, xem và in để nghiên cứu và học cá nhân, phi thương mại.
- EVP không có nút tải về. Muốn lấy thì phải đọc lần lượt từng trang kết quả (hiện 100 mục mỗi trang, khoảng 66 trang), đọc chậm cho khỏi làm phiền máy chủ.
- Dữ liệu chỉ lưu trong `data/user`, không lên git, có ghi lời cảm ơn EVP như điều khoản yêu cầu.
- **Cần người học đồng ý trước.**

## 2. Ngữ pháp (`#/ngu-phap`)

**Web đang có**
- 133 chủ điểm trong 15 nhóm.
- Nhiều nhất là Cấu trúc câu (27), gồm cả bảy mẫu câu cơ bản, câu đơn, câu cảm thán, và Thì (20).
- Chỉ 4 chủ điểm riêng cho IELTS.
- Không chủ điểm nào ghi cấp CEFR.

**Nguồn nói gì**
- EGP Online, đếm 18/12: tổng **1.222 điểm ngữ pháp** dạng "có thể làm được". Theo cấp: **B2 243, C1 129, C2 112**. Còn lại 738 điểm thuộc A1–B1.
- Điều khoản EGP cho phép tải để học cá nhân. Trang có nút "Download XLSX".
- Key criteria Speaking, phần GRA:
  - mệnh đề phụ;
  - cụm động từ phức (thể tiếp diễn, hoàn thành, khuyết thiếu, bị động);
  - bổ nghĩa trước và sau danh từ;
  - đảo vị trí thành phần câu để nhấn thông tin.
- Key criteria Writing:
  - GRA chấm câu đơn, ghép, phức và dấu câu;
  - CC chấm cách dùng quy chiếu và thay thế (reference, substitution).
- British Council LearnEnglish C1 có 14 bài: advanced passives, advanced present simple/continuous, avoiding repetition, contrasting ideas, ellipsis, emphasis, inversion after negative adverbials, inversion and conditionals, modals of probability, participle clauses, patterns with reporting verbs, possession and noun modifiers, unreal time, word order in phrasal verbs.

**Đối chiếu 14 bài C1 của British Council với web**

| Bài C1 | Web |
|---|---|
| Inversion after negative adverbials, inversion and conditionals, emphasis (cleft) | Có, 10 chủ điểm |
| Participle clauses | Có |
| Unreal time | Có: wish, if only, it is time, as if, would rather |
| Advanced passives, patterns with reporting verbs | Có một phần: 5 bài bị động và 6 bài tường thuật, chưa có các mẫu động từ tường thuật (accuse sb of, deny doing…) |
| Modals of probability | Có một phần: modal perfect (must have, can not have) |
| Contrasting ideas | Có một phần: although và despite; chưa có whereas, much as |
| Avoiding repetition, ellipsis (thay thế, tỉnh lược) | **Không có**, trong khi CC mức 7 chấm đúng điểm này |
| Possession and noun modifiers (cụm danh từ, bổ nghĩa trước/sau) | **Không có**, trong khi GRA chấm điểm này |
| Advanced present simple/continuous | Chỉ có cách dùng cơ bản của hiện tại đơn |
| Word order in phrasal verbs | Không có |

Dấu câu trong văn viết học thuật mới chỉ có bài comma splice.

**Quyết định**
- Gắn cấp EGP cho từng chủ điểm trong 133 chủ điểm hiện có.
- Thêm chủ điểm B2–C1 còn thiếu theo EGP (372 điểm ở B2 và C1), ưu tiên những điểm key criteria IELTS chấm.
- Chủ điểm A1–A2 giữ lại để tra cứu, nhưng không xếp vào lịch học.

**Cần tải**
- File XLSX của EGP. Miễn phí, điều khoản cho phép dùng cá nhân. Chỉ lưu trong `data/user`.

## 3. Writing (`#/ielts/writing`, `#/ielts/viet-cau`)

**Web đang có**
- 14 bài học. Task 1 đủ 7 dạng: line, bar, pie, table, mixed, map, process. Task 2 có tổng quan và 5 dạng đề.
- Đề do AI soạn không giới hạn, chấm theo band descriptors.
- Viết câu với cụm mới.
- Bài mẫu chính thức trên máy: PDF Academic Writing example responses của ielts.org, 5 trang, chỉ vài bài ở band 7.5, 6, 5.5 và 4.

**Nguồn nói gì**
- Task 1 là chuyển thông tin từ "diagram, graph, table, chart, map or other visual input" (key criteria). Chấm cách chọn ý chính, overview, so sánh, độ chính xác và cách trình bày đúng dạng bài.
- Task 2 chấm cách nêu và phát triển lập trường. Task 2 tính gấp đôi Task 1.

**Còn thiếu**
- Bài mẫu band 7–8 có nhận xét của giám khảo để so sánh band 6, 7, 8 rất ít: chỉ có PDF của ielts.org.
- Task 1 dạng map và process cần hình trong sách.

**Quyết định**
- Bài học dùng bài mẫu chính thức (ielts.org, và sách Cambridge khi đã mua) làm mốc so band, không chép bài mẫu vào repo.
- Bài mẫu do AI viết phải ghi rõ là AI viết và không dùng làm mốc band.

**Cần mua**
- Cambridge IELTS 15–21: mỗi quyển có bài mẫu kèm nhận xét giám khảo.
- IELTS Trainer 2.
- Giá và nơi bán: xem `docs/codex-nguon-mua-tai-lieu.md`.

## 4. Speaking (`#/ielts/speaking`)

**Web đang có**
- 3 bài học (Part 1, 2, 3).
- Bộ câu hỏi AI soạn, Nói hằng ngày, giám khảo thử, chấm theo 4 tiêu chí.

**Nguồn nói gì**
- Key criteria chấm 4 tiêu chí: FC, LR, GRA, P.
  - FC: tốc độ nói, độ liền mạch, từ nối khi nói.
  - LR: collocation, văn phong, thái độ người nói, nói vòng khi thiếu từ.
  - GRA và P: như mục 2 và mục 5.

**Còn thiếu**
- 3 bài học là quá mỏng so với 4 tiêu chí.
- Chưa có bài nói mẫu thật kèm nhận xét giám khảo IELTS.

**Quyết định**
- Mỗi tiêu chí một nhóm bài, lấy ý từ key criteria.
- Câu hỏi luyện tập lấy từ sách Cambridge khi đã mua, cộng câu hỏi AI soạn.

**Cần tải hoặc mua**
- Đã có: PDF Speaking sample tasks của ielts.org.
- Sách Cambridge 15–21: phần Speaking.

## 5. Phát âm (`#/ielts/phat-am`, trong Speaking)

**Web đang có**: 83 câu trong 5 nhóm: âm cuối, đuôi -s, đuôi -ed, trọng âm từ, cặp âm dễ nhầm.

**Nguồn nói gì**. Key criteria Speaking, phần Pronunciation, có 5 chỉ báo:
1. chia lời nói thành cụm có nghĩa (chunking);
2. nhịp, trọng âm câu, nối âm, nuốt âm (connected speech);
3. nhấn mạnh, nhấn đối lập và ngữ điệu;
4. âm và trọng âm từ;
5. mức ảnh hưởng của giọng tới độ dễ hiểu.

Band 7 là có đủ mặt tốt của band 6 và một phần của band 8.

**Còn thiếu**: web chỉ phủ chỉ báo 4. Bốn chỉ báo kia chưa có bài nào: chia cụm, nhịp và trọng âm câu, nối âm, ngữ điệu.

**Quyết định**: thêm nhóm bài cho chỉ báo 1–3, dùng Whisper để đối chiếu lời như hiện tại. Web không tự chấm phát âm.

**Cần mua**: English Pronunciation in Use Advanced (Codex đã tra giá).

## 6. Listening (`#/ielts`, `#/ielts/nghe-chep`)

**Web đang có**
- 7 bài chiến thuật, đủ 6 dạng câu của ielts.org.
- Phiếu đáp án cho đề Cambridge.
- Nghe chép và nhại theo bằng audio trong thư viện.
- Audio đã tải, khoảng 28 giờ:
  - TED 53 bài;
  - podcast giọng Mỹ, Úc, New Zealand, Anh;
  - VOA 36 bài (B1–B2).
- Transcript và đáp án của 8 bài mẫu theo dạng câu của ielts.org. Audio của 8 bài này chỉ có trên trang ielts.org, máy không có.

**Nguồn nói gì**
- 4 Part, 40 câu, nghe một lần.
- Part 1–2 là tình huống đời thường, Part 3–4 là tình huống học thuật.
- Có giọng Anh, Úc, New Zealand, Bắc Mỹ.
- 6 dạng câu: multiple choice, matching, plan/map/diagram labelling, form/note/table/flow-chart completion, sentence completion, short answer.

**Còn thiếu**
- **0 đề trọn bộ** cho tới khi mua sách.
- Luyện theo dạng câu chỉ có 8 bài mẫu của ielts.org, nghe trên trang ielts.org.

**Quyết định**
- Đề trọn bộ dùng sách Cambridge.
- Nguồn nghe đã tải dùng cho nghe chép và nghe nhiều giọng, không tính là đề.

**Cần mua**: Cambridge IELTS 10–21 (quyển 15 trở lên giữ cho thi thử), IELTS Trainer 2.

## 7. Reading (`#/ielts/doc`)

**Web đang có**
- 12 bài chiến thuật, đủ 11 dạng câu.
- Luyện đọc bằng bài AI soạn, mỗi bài 550–700 chữ. Mới luyện được **5 trong 11 dạng**: True/False/Not Given, matching information, matching headings, summary completion (lấy chữ trong bài), multiple choice một đáp án.
- 63 bài thật của The Conversation, không có câu hỏi.

**Nguồn nói gì**
- 3 phần, tổng 2.150–2.750 chữ, 40 câu.
- Văn bản lấy từ sách, tạp chí, báo, viết cho người không chuyên. Ít nhất một bài có lập luận chặt.
- 11 dạng câu.

**Còn thiếu**
- 6 dạng chưa luyện được: Yes/No/Not Given, matching features, matching sentence endings, sentence completion, diagram label completion, short answer.
- Thêm hai biến thể chưa có: summary chọn từ danh sách, multiple choice nhiều đáp án.
- Bài AI ngắn hơn một phần thi thật: mỗi phần khoảng 700–900 chữ.

**Quyết định**
- Mở rộng Luyện đọc cho đủ 11 dạng.
- Độ dài bài theo đúng mức của ielts.org.
- Có loại bài lập luận chặt.

**Cần mua**: sách Cambridge như mục 6.

## 8. Thi thử (`#/ielts/thi-thu`)

**Web đang có**: chức năng đã đủ, nhưng **0 đề**.

**Nguồn**
- Sách Cambridge IELTS 15–21: 28 đề.
- British Council Việt Nam cho dùng IELTS Ready Premium miễn phí khi đăng ký thi với họ: 40 đề trọn bộ. Trang Việt Nam không tách số đề Academic; British Council Sudan ghi 25 đề Academic.
- Bài làm quen trên máy của ielts.org không bấm giờ.

**Cần mua**: Cambridge 15–21. Thứ tự mua xem `docs/codex-nguon-mua-tai-lieu.md`, nhưng bài đầu vào phải dùng Cambridge 14, không dùng quyển 18.

## 9. Paraphrase (`#/ielts/paraphrase`)

**Web đang có**: 7 kỹ thuật, nguồn Purdue OWL.

**Nguồn nói gì**
- Writing LR chấm việc dùng từ đồng nghĩa để tránh lặp.
- Speaking LR chấm việc nói vòng khi thiếu từ.

**Quyết định**: giữ nguyên. Câu luyện lấy từ, cụm của lộ trình từ vựng mới (ACL, AWL) để luyện đúng từ học thuật.

## 10. Sổ lỗi (`#/ielts/so-loi`)

**Web đang có**
- 6 nhóm bài lỗi: mạo từ, số nhiều, chia động từ, dạng từ, nối câu bằng dấu phẩy, giới từ.
- Cộng lỗi lặp lại lấy từ bài chấm của người học.

**Nguồn nói gì**: Writing LR và GRA chấm mật độ lỗi chính tả, lỗi cấu tạo từ, lỗi ngữ pháp và dấu câu.

**Còn thiếu**
- Chưa có nhóm bài chính tả.
- Chưa có dấu câu khác ngoài comma splice.
- Chưa có lỗi collocation.
- Chưa có lỗi hòa hợp chủ vị, dù mục ngữ pháp có bài này.

**Quyết định**: thêm 4 nhóm trên, mỗi nhóm có nguồn Cambridge hoặc Oxford như các nhóm hiện có.

**Cần tra**: sách lỗi thường gặp dựa trên Cambridge Learner Corpus. Giao Codex kiểm tên sách và nơi bán; chưa kiểm thì chưa đưa vào.

---

## Tóm tắt việc cần làm

**Tải miễn phí (cần người học đồng ý)**
1. EGP: file XLSX toàn bộ 1.222 điểm ngữ pháp. Dùng B2 243 điểm và C1 129 điểm.
2. EVP: 6.574 mục mức B2 và C1, đọc lần lượt từng trang.

Cả hai đều của Cambridge, điều khoản cho phép dùng cá nhân. Lưu trong `data/user`, không lên git.

**Mua**: xem `docs/codex-nguon-mua-tai-lieu.md`.
- Trước tiên: Cambridge 14 (bài đầu vào), IELTS Trainer 2, Cambridge 15–21 dần theo lịch.
- Phát âm: English Pronunciation in Use Advanced.

**Sửa web, theo thứ tự**
1. Từ vựng: lộ trình theo EVP B2–C1, phrasal verb, collocation.
2. Ngữ pháp: gắn cấp EGP và thêm các điểm còn thiếu.
3. Phát âm: thêm 3 chỉ báo còn thiếu.
4. Reading: đủ 11 dạng câu.
5. Sổ lỗi: thêm 4 nhóm.
6. Bài học Writing và Speaking: so band bằng bài mẫu chính thức.

## Link nguồn

- [ielts.org: Listening format](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening)
- [ielts.org: Academic Reading format](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading)
- [ielts.org: Academic Writing format](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing)
- [ielts.org: Speaking format](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking)
- [ielts.org: Academic sample test questions](https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test)
- [English Vocabulary Profile Online](https://englishprofile.org/?menu=evp-online) và [điều khoản EVP](https://englishprofile.org/?menu=evp-terms-of-use)
- [English Grammar Profile Online](https://englishprofile.org/?menu=egp-online) và [điều khoản EGP](https://englishprofile.org/?menu=egp-terms-of-use)
- [Capel (2012), Completing the English Vocabulary Profile: C1 and C2 vocabulary](https://www.cambridge.org/core/product/418955FC7ED2455E98A499BC40C2C816)
- [O'Keeffe & Mark (2017), English Grammar Profile, tóm tắt hội nghị Corpus Linguistics 2017](https://www.birmingham.ac.uk/documents/college-artslaw/corpus/conference-archives/2017/general/paper300.pdf)
- [Milton & Alexiou, Developing a vocabulary size test in Greek as a foreign language](https://www.enl.auth.gr/gala/14th/Papers/English%20papers/Milton&Alexiou.pdf)
- [British Council LearnEnglish: C1 grammar](https://learnenglish.britishcouncil.org/free-resources/grammar/c1)
