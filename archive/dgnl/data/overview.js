var QB = window.QB = window.QB || { mcq: [], essays: [], notes: {} };

QB.examDates = [
  { label: 'Thi ĐGNL Khóa VI – đợt 1', date: '2026-11-28' },
  { label: 'Thi ĐGNL Khóa VI – đợt 2', date: '2026-12-26' },
];

QB.overview = String.raw`
## Kỳ thi này là gì?

**Chương trình Đào tạo Nhân tài AI Thực chiến** (còn gọi là AI20K) do Tập đoàn Vingroup và Trường Đại học VinUni tổ chức. Mỗi khóa học 12 tuần: 3 tuần học nền tảng tại VinUni (tư duy AI, đạo đức AI, kỹ năng AI, giải quyết vấn đề bằng trợ lý AI), sau đó 9 tuần làm dự án thật ở các công ty Vingroup. Học viên được miễn học phí và nhận phụ cấp 8 triệu đồng/tháng.

Tuyển sinh gồm 2 vòng:
1. **Vòng 1 – Xét hồ sơ online:** CV, nền tảng học thuật – kỹ thuật, portfolio (nếu có).
2. **Vòng 2 – Đánh giá năng lực (ĐGNL) đầu vào:** gồm tư duy logic, lập trình và dữ liệu cơ bản, xử lý tình huống thực tiễn. Kết quả dùng để **xếp lớp Khá – Tốt – Xuất sắc** và phân dự án.

| Khóa | Thi ĐGNL | Khai giảng |
|---|---|---|
| Khóa I | khoảng tháng 3/2026 | 04/2026 |
| Khóa V | 3–4/10/2026 (đợt 1) | dự kiến 5/11/2026 |
| **Khóa VI – đợt 1** | **28–29/11/2026** | dự kiến 7/1/2027 |
| **Khóa VI – đợt 2** | **26–27/12/2026** | |

## Cấu trúc đề ĐGNL (theo thông báo thi Khóa V)

- **Thời gian:** 90 phút · **Thang điểm:** 100 · Thi tại VinUni (Vinhomes Ocean Park, Gia Lâm).
- **Hình thức:** trắc nghiệm kết hợp bài tập tình huống và/hoặc câu hỏi tự luận ngắn. Câu hỏi lấy ngẫu nhiên theo từng module.
- **4 module:**

| Module | Tên | Những phần các khóa trước hay gặp |
|---|---|---|
| **A** | Nền tảng Toán học & Tư duy định lượng | xác suất (biến cố đối, "ít nhất 1", Bayes), kỳ vọng – phương sai, phân phối Poisson/nhị thức/chuẩn, ma trận – định thức – trị riêng, cosine, đạo hàm & gradient descent, softmax, thống kê A/B test, bài toán phần trăm – ROI – chi phí token |
| **B** | Kỹ thuật Lập trình & Xử lý dữ liệu | đọc output code Python, bẫy mutable/copy, slicing, Big-O, NumPy (shape, axis, broadcasting), pandas (groupby, merge, NaN), SQL, **viết code tay** (ví dụ tính Accuracy/Precision/Recall/F1 không dùng thư viện) |
| **C** | Kiến thức AI & Tư duy sản phẩm AI | loại bài toán ML, overfit/bias–variance, rò rỉ dữ liệu, chỉ số đánh giá, deep learning (CNN, RNN/LSTM, Transformer), LLM (temperature, token, LoRA, lượng tử hoá), RAG, AI Agent, MLOps (drift, canary), chọn giải pháp theo bài toán kinh doanh |
| **D** | Tư duy Logic, Đạo đức & Hành vi | mệnh đề kéo theo – phản đảo, phủ định, bài 4 thẻ, suy luận lời khai, dãy số IQ, ngụy biện thống kê; dữ liệu cá nhân (Nghị định 13/2023), công bằng – minh bạch, EU AI Act, prompt injection; tình huống ứng xử nơi làm việc |

> Người từng thi chia sẻ trên diễn đàn: đề **không quá khó**, tập trung vào **toán logic, Python cơ bản, nền tảng machine learning**, có thêm câu về LLM và thị giác máy tính, có dạng bài kiểu HackerRank và câu IQ dạng cognitive test. Phần tự luận tình huống thường xoay quanh Agent, RAG, LLM, MLOps.

## Những câu "đề mẫu" được cộng đồng nhắc lại

Các ý dưới đây được tổng hợp từ tài liệu ôn tập cộng đồng (không phải đề chính thức), giúp bạn hình dung độ khó:
- **Xác suất:** tập 1.000 ảnh, mô hình đoán đúng 800. Chọn ngẫu nhiên 2 ảnh, xác suất có ít nhất 1 ảnh đoán đúng? (dùng biến cố đối: 1 − C(200,2)/C(1000,2) ≈ 0,96)
- **Kỳ vọng – phương sai** của xúc xắc 6 mặt (3,5 và 35/12).
- **Phân biệt** phân phối Poisson (đếm số sự kiện, rời rạc) với phân phối mũ (thời gian chờ, liên tục).
- **LoRA:** số tham số huấn luyện của ma trận d×k với rank r là r·(d + k).
- **Python:** alias, copy nông, deepcopy; các decorator @property, @staticmethod, @classmethod.
- **Code tay:** viết hàm tính Accuracy, Precision, Recall, F1 bằng Python thuần, xử lý chia cho 0.
- **Lý thuyết:** vì sao LSTM tốt hơn RNN (vanishing gradient, cell state); bảng bias–variance.
- **Tình huống:** mô hình lên production thì accuracy giảm, bạn làm gì? Thiết kế AI Agent gợi ý giải bài tập mà không đưa ngay đáp án.

## Chiến lược 90 phút

| Thời gian | Việc cần làm |
|---|---|
| Phút 0–30 | Quét toàn đề, làm ngay câu dễ: logic, đạo đức, lý thuyết module B, C (30–45 giây/câu) |
| Phút 30–65 | Câu tính toán module A (xác suất, ma trận, đạo hàm) và đọc code module B. Nháp cẩn thận |
| Phút 65–80 | Phần tình huống / tự luận: trả lời theo gạch đầu dòng, đi thẳng vào giải pháp, có cách đo lường, chi phí, rủi ro |
| Phút 80–90 | Soát lại, **không bỏ trống câu trắc nghiệm**, kiểm tra lại phép tính |

**Mẹo:** nếu đang nhân ma trận lớn bằng tay thì thường bạn đã bỏ quên một tính chất rút gọn (ví dụ det(kA) = kⁿ·det(A), tr(AB) = tr(BA)). Câu tình huống nên bắt đầu từ **bài toán kinh doanh** (problem-first) rồi mới tới kỹ thuật.

## Checklist ngày thi

- Căn cước công dân bản gốc, email xác nhận ca thi.
- Laptop sạc đầy và sạc dự phòng (phòng khi được yêu cầu thi trên máy cá nhân với trình duyệt bảo mật).
- Bút và giấy nháp.
- Có mặt sớm 30–45 phút: khuôn viên VinUni rộng, cần thời gian gửi xe và check-in.

## Lộ trình ôn 2 tuần gợi ý

| Ngày | Nội dung |
|---|---|
| 1–2 | Module A: xác suất, Bayes, kỳ vọng, phân phối. Làm hết câu A chủ đề xác suất |
| 3 | Module A: đại số tuyến tính, đạo hàm, gradient descent, softmax, thống kê |
| 4–5 | Module B: bẫy Python, Big-O, NumPy, pandas, SQL. Tập **viết code tay** trên giấy |
| 6–7 | Module C: ML cổ điển, metric, overfit, leakage, deep learning |
| 8 | Module C: LLM, RAG, Agent, MLOps. Viết 2–3 bài tình huống |
| 9 | Module D: logic, ngụy biện, đạo đức AI, Nghị định 13, EU AI Act, tình huống ứng xử |
| 10 | **Thi thử lần 1**, chấm, ôn câu sai |
| 11–12 | Ôn câu sai theo module yếu nhất, làm thêm tự luận |
| 13 | **Thi thử lần 2** |
| 14 | Đọc lại phần "bẫy hay gặp" của 4 module, ngủ sớm |

## Nguồn đã tham khảo

- [Thông tin tuyển sinh chính thức – VinUni](https://vinuni.edu.vn/vi/thong-tin-tuyen-sinh-chuong-trinh-dao-tao-nhan-tai-ai-thuc-chien-khoa-co-ban/)
- [Thông báo tuyển Khóa 5–6 – FIT NEU](https://fit.neu.edu.vn/post/vingroup-vinuni-tuyen-hoc-vien-ai-thuc-chien-2026)
- [VnExpress: gần 400 học viên khóa đầu được tuyển dụng](https://vnexpress.net/gan-400-hoc-vien-khoa-ai-dau-tien-cua-vingroup-duoc-tuyen-dung-5102464.html)
- [Thread thảo luận trên Voz](https://voz.vn/t/chuong-trinh-ai-thuc-chien-vingroup.1253526/)
- Tài liệu cộng đồng trên GitHub: [LysLama/vinuni-ai-thuc-chien](https://github.com/LysLama/vinuni-ai-thuc-chien) (thông báo thi Khóa V, đề mẫu chia sẻ), [Sổ tay ĐGNL](https://github.com/buiductuan2884-max/SoTay-DGNL-VinUni-AI-ThucChien), [vinuni-ai-prep](https://github.com/trungKoiKa/vinuni-ai-prep), [AI20K Exam Prep](https://github.com/hieubui2409/ai20k-exam-prep), [AI-TEST](https://github.com/hungbil/AI-TEST)

> **Lưu ý:** chưa có đề thi thật nào được công bố. Câu hỏi trên website này do mình tự soạn theo cấu trúc và dạng bài ở trên, để luyện tập. Đề thật có thể khác.
`;
