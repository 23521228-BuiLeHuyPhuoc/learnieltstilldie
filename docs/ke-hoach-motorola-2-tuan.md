# Kế hoạch 2 tuần ôn phỏng vấn Software Engineer Intern – Motorola Solutions

Lập ngày 2026-12-02. Giả định còn 2 tuần: Ngày 1 là thứ Tư 2/12, Ngày 14 là thứ Ba 15/12, thứ Tư 16/12 để dự phòng. Có lịch thật thì dời các ngày cho khớp: phần "Tuần 2" luôn là 7 ngày cuối trước buổi phỏng vấn.

## Mục tiêu khi kết thúc
1. Giải được bài DSA mức easy và medium trong 25–30 phút, vừa code vừa nói hướng giải bằng tiếng Anh.
2. Nói trôi chảy bằng tiếng Anh từng dòng trong CV. Mỗi dòng có một câu chuyện theo khung STAR (Situation, Task, Action, Result) và trả lời được 2–3 câu hỏi đào sâu.
3. Vẽ được luồng chính của 2 dự án trên giấy hoặc bảng trong 3 phút và giải thích bằng tiếng Anh:
   - **Travel Booking** (`E:\baitap\backendnodejs\project1`): request đi qua MVC; đăng nhập JWT và phân quyền theo vai trò; giỏ hàng tới đặt tour tới thanh toán VNPay/ZaloPay, gồm cả callback; recommendation kết hợp content-based và collaborative (ALS), rồi xếp hạng lại bằng TensorFlow.js.
   - **CopyPro AI Copywriting** (`E:\THUCTAP\NT114.Q21-Web-Copy-Writing`): 3 luồng Generate, Plagiarism, Fine-tuning.
   - **AIPOWER – Demand Planning**: không có code trên máy, ôn theo lời kể. Gồm các màn hình Seasonal, Scenario và Consensus Forecast, Adjustment kèm lịch sử, audit log, kiểm tra Sell-in/Sell-out.
4. Trả lời được câu hỏi nền tảng mà CV kéo theo:
   - đúng các công nghệ có trong CV và trong code 2 dự án: JS/TS, React, Next.js, TanStack Query, Zustand, React Hook Form, axios, Tailwind/shadcn, Node/Express, JWT/bcrypt/OTP/RBAC, Joi, MongoDB/Mongoose, Multer/Cloudinary, VNPay/ZaloPay, tích hợp AI, hệ gợi ý, Git (luyện ở tab Phỏng vấn theo CV → Luyện theo chủ đề);
   - OOP, Git, SQL cơ bản.
   - (3/12: bỏ phần Mạng máy tính theo yêu cầu, chỉ ôn những gì có trong CV.)
5. Có sẵn phần "Tell me about yourself" dài 60–90 giây, câu trả lời "Why Motorola Solutions?" và 2–3 câu hỏi để hỏi lại người phỏng vấn.

## Nhịp mỗi ngày (khoảng 4 giờ, chạy song song với TOEIC và khóa luận đang có trong Trạm học)
| Khối | Thời lượng | Làm ở đâu trong Trạm học |
|---|---|---|
| DSA | 75 phút: 2 bài mới cộng 1 bài ôn | Trang **DSA** (40 bài nộp code). Hết bài cùng chủ đề thì làm thêm trên LeetCode. Sau mỗi bài, **nói lại hướng giải bằng tiếng Anh** trong 1 phút. |
| Dự án | 60 phút | Đọc code theo đúng luồng, vẽ lại sơ đồ, rồi vào **Phỏng vấn → chế độ Dự án** (đổi thư mục dự án trong Cài đặt) để AI hỏi theo code. |
| CV và nền tảng | 45 phút | **Phỏng vấn**, chọn ngôn ngữ English, track JS/TS, DSA, OOP. Phần câu hỏi theo CV và mạng máy tính sẽ có sau khi làm "Đề xuất A". |
| Nói tiếng Anh | 30 phút | Ghi âm bài giới thiệu bản thân và bài kể một dự án. Dùng phần **Speaking** của TOEIC để luyện phát âm, vì nó cũng phục vụ luôn kỳ thi 25/12. |
| Ôn tập | 15 phút | Bước **Ôn tập** của kế hoạch ngày: câu sai của Phỏng vấn, DSA. |

Quy tắc: mỗi ngày phải có sản phẩm, gồm bài DSA được Accepted, một sơ đồ và một bản ghi âm. Bài nào sai thì hôm sau làm lại, không xem lời giải trước.

## Tuần 1 (2/12 – 8/12): nắm chắc nền và dự án
| Ngày | DSA (chủ đề, bài trong web) | Dự án | CV, nền tảng, tiếng Anh |
|---|---|---|---|
| 1 · T4 2/12 | Array và hash: tìm cặp có tổng, kiểm tra trùng lặp, đảo chữ | Đọc lại CV, ghi ra mỗi dòng CV sẽ bị hỏi gì | Viết rồi ghi âm bản 1 của "Tell me about yourself" |
| 2 · T5 3/12 | Gom nhóm đảo chữ, tích mảng trừ phần tử hiện tại, top-k phổ biến | **project1**: `index.js`, cách gắn route client và admin, MVC. Vẽ sơ đồ kiến trúc | JS: closure, event loop, promise/async, `this` |
| 3 · T6 4/12 | Two pointers: chuỗi đối xứng, đẩy số 0, tổng hai số đã sắp xếp, bể nước | **project1**: đăng nhập JWT bằng cookie, middleware phân quyền theo vai trò. Vẽ luồng login | Node/Express: thứ tự middleware, error middleware, validation (Joi), CORS |
| 4 · T7 5/12 | Sliding window: cổ phiếu, chuỗi con không lặp, đoạn con tổng đạt mục tiêu | **project1**: giỏ hàng, đặt tour, VNPay/ZaloPay (redirect, IPN/callback, kiểm chữ ký, idempotency). Vẽ luồng thanh toán | MongoDB/Mongoose: schema, index, populate và aggregate, phân trang |
| 5 · CN 6/12 | Stack: ngoặc hợp lệ, RPN, nhiệt độ ấm hơn, giải mã chuỗi | **project1**: recommendation (content-based, collaborative, ALS, hybrid score, TensorFlow.js xếp hạng lại). Vẽ luồng | Ghi âm bài kể project1 trong 2 phút, xem mục "Mẫu câu" bên dưới |
| 6 · T2 7/12 | Binary search: cơ bản, vị trí chèn, mảng xoay, tốc độ tối thiểu | **CopyPro**: tổng quan backend `/api/*` và frontend Next.js App Router. Vẽ kiến trúc | **TypeScript và Next.js App Router:** type/interface, generics, Server/Client Component, biến môi trường `NEXT_PUBLIC_` |
| 7 · T3 8/12 | Linked list: đảo ngược, gộp, đối xứng, xóa nút thứ n từ cuối | **CopyPro**: luồng Generate (form, `/api/contents/generate`, auth, quota, chọn model, gọi AI, lưu `Content` và `UsageLog`). Vẽ luồng | React: render, hooks, `useMemo`/`useCallback`, state; Next.js: Server/Client Component, SSR/SSG |

## Tuần 2 (9/12 – 15/12): đào sâu, phỏng vấn thử, chạy nước rút
| Ngày | DSA | Dự án | CV, nền tảng, tiếng Anh |
|---|---|---|---|
| 8 · T4 9/12 | Tree: độ sâu, đảo gương, cây giống nhau, duyệt theo tầng, kiểm BST | **CopyPro**: luồng Plagiarism (n-gram, cosine similarity trên embeddings, SerpApi, Common Crawl). Vẽ luồng | Ghi âm bài kể CopyPro trong 2 phút |
| 9 · T5 10/12 | Graph: tô loang, đếm đảo, môn tiên quyết (topo sort), mê cung (BFS) | **CopyPro**: luồng Fine-tuning (dataset, Vertex AI job, đăng ký model, gọi bằng `fine-tuned:<id>`) | **AIPOWER**: viết 3 câu chuyện STAR cho 3 dòng CV (overlay Scenario Forecast, lịch sử điều chỉnh để audit, rule kiểm tra Sell-in/Sell-out) |
| 10 · T6 11/12 | DP: leo cầu thang, không chọn ô kề, đổi tiền | Phỏng vấn AI chế độ Dự án với project1, bằng English | Hành vi: xung đột trong nhóm, lỗi từng mắc, chạy deadline, học công nghệ mới (STAR) |
| 11 · T7 12/12 | Interval và heap: trùng lịch, gộp khoảng, viên đá cuối | Phỏng vấn AI chế độ Dự án với CopyPro, bằng English | OOP: 4 tính chất, interface và abstract class, SOLID cơ bản; Git: merge/rebase, xử lý conflict |
| 12 · CN 13/12 | **Thi thử DSA:** 2 bài medium chưa làm, 60 phút, vừa làm vừa nói | Vẽ lại cả 4 sơ đồ (2 dự án, AIPOWER, login, thanh toán) **không nhìn tài liệu** | "Why Motorola Solutions?". Đọc trang công ty (an toàn công cộng, thiết bị vô tuyến và phần mềm cho trung tâm điều phối, camera an ninh); câu trả lời bám vào sản phẩm thật |
| 13 · T2 14/12 | Làm lại toàn bộ bài đã sai trong 12 ngày | Phỏng vấn thử trọn buổi 45 phút: giới thiệu, CV, 1 bài DSA, 1 dự án, câu hỏi hỏi lại | Ghi âm cả buổi, nghe lại, sửa câu vấp |
| 14 · T3 15/12 | Nhẹ: 3 bài easy để giữ tay | Đọc lướt sơ đồ, chuẩn bị máy, mạng, mic nếu phỏng vấn online | Ngủ sớm. Chuẩn bị 3 câu hỏi hỏi lại về team, sản phẩm, mentoring |

## Mẫu câu tiếng Anh để bắt đầu (sửa theo ý mình, đừng học thuộc nguyên văn)
- **Giới thiệu:** "I'm Phuoc, a final-year Computer Networks student at UIT. I've worked as a frontend intern at AIPOWER on a demand-planning system in React and TypeScript, and I've built two full-stack projects with Node.js, Express and MongoDB, one of them with a hybrid recommendation engine, the other with LLM integration and plagiarism detection. I enjoy tracing a system end to end, from the UI down to the database, and I'm looking for an internship where I can work on reliable, real-world software."
- **Khung kể dự án (2 phút):**
  1. Vấn đề, 1 câu.
  2. Kiến trúc, 2 câu.
  3. Phần tôi làm, 3 câu, mỗi câu một con số hay một chi tiết kỹ thuật.
  4. Khó khăn và cách giải quyết.
  5. Nếu làm lại tôi sẽ cải thiện gì.

## Đề xuất thêm vào Trạm học (chờ bạn duyệt)
- **A. Track "Phỏng vấn theo CV" trong Phòng phỏng vấn.** Khoảng 60 thẻ có đáp án mẫu bằng tiếng Anh, chia nhóm:
  - giới thiệu và Why Motorola;
  - AIPOWER (STAR);
  - project1 và CopyPro (kiến trúc, từng luồng, quyết định kỹ thuật);
  - kỹ năng trong CV;
  - mạng máy tính;
  - hành vi.

  AI hỏi bằng tiếng Anh, chấm và đưa câu trả lời mẫu. Có hộp Leitner và phần Ôn tập như các track khác.
- **B. Chế độ Dự án nhiều thư mục.** Chọn project1 hay CopyPro ngay khi bắt đầu buổi phỏng vấn, không phải sửa Cài đặt mỗi lần.
- **C. Trang "Luồng dự án".** Mỗi dự án có 3–4 luồng chính vẽ thành sơ đồ bước bằng HTML, chạy offline.
  - Câu luyện "sắp xếp các bước" để thuộc luồng.
  - Nút "Kể lại bằng tiếng Anh": ghi âm, Gemini (agy) nghe rồi nhận xét có sót bước nào không, dùng tiếng Anh đúng chưa. Cách làm giống phần Speaking.
- **D. Thêm khoảng 20 bài DSA** để lấp chỗ trống: chuỗi, prefix sum, ma trận, đệ quy/backtracking, bit, sắp xếp.
- **E. Kế hoạch ngày có bước "Motorola"** lấy đúng việc của ngày đó từ bảng trên, kèm công tắc tắt trong Cài đặt.

Thứ tự tui đề nghị: **A, C, E, B, D**. A và C là phần thiếu nhất cho mục tiêu "nói được CV và luồng dự án bằng tiếng Anh". Neon làm, Claude soát nội dung, nhất là đáp án mẫu về dự án, vì phải khớp đúng code của bạn.
