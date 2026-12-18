# Hàng việc cho `scripts/lam-tiep.ps1` (Claude, sửa web)

Mỗi vòng script cho Claude làm **một** mục `- [ ]` đầu tiên.
- Làm xong: đánh `- [x]` và thêm dòng "Kết quả" ngay dưới.
- Không làm được: đánh `- [!]` kèm lý do.

Thêm việc thì viết thêm dòng `- [ ]`. Muốn dừng thì tạo file `data/user/lam-tiep/STOP`.

Mọi mục đều theo `AGENTS.md`:
- nguồn uy tín;
- không chép đề, đáp án hay transcript sách vào repo;
- có test cho logic mới;
- commit trên `tram-hoc-mvp`, không push.

## Việc

- [ ] **Kế hoạch hằng ngày dùng hàng luyện Part/Passage.**
  - Bước Listening/Reading của kế hoạch hôm nay và của lộ trình sau thi thử phải trỏ thẳng tới Part/Passage kế tiếp, lấy từ `C.ieltsPracticeQueue` (link `#/ielts/lam/<kỹ năng>?lib=...&sec=...`), không trỏ về trang chọn đề.
  - Bài đầu vào Listening/Reading (`IELTS_DIAG_STEP`) trỏ tới `C.ieltsBaselinePick`.
  - Có test trong `tests/`.
- [ ] **Danh sách 19 bài chiến thuật (`#/ielts/chien-thuat`).**
  - Mỗi bài hiện số bài mẫu chính thức trên máy (dùng `C.ieltsOfficialSamples`).
  - Ghi rõ bài nào đã làm bài mẫu. Thêm một trường lưu trong `state.ielts`, giữ nguyên dữ liệu cũ, có test.
- [ ] **Đề luyện ngoài bộ Cambridge đánh số.**
  - Cho đăng ký đề của *The Official Cambridge Guide to IELTS* và *IELTS Trainer 2 Academic* (chỉ Reading, vì máy không có audio).
  - Mỗi đề gồm: file PDF, trang bắt đầu từng Passage, trang đáp án.
  - Đề vào hàng luyện Passage sau Cambridge 10–14, không trùng đề đã làm.
  - Có thể đọc file `de.json` đặt trong thư mục sách, hoặc dùng form trong Thư viện.
  - Không chép đề vào repo.
- [ ] **Thi thử với kho đề tự nhận.**
  - Rà luồng `#/ielts/thi-thu`: kiểm tra (`viewFMCheck`), chọn đề Cambridge 15+, làm, chấm (AI đọc đáp án ở màn chấm), kết quả.
  - Chạy trên bản sao dữ liệu thật ở cổng thử, sửa lỗi tìm thấy, thêm test.
- [ ] **Nghe chép với audio bài mẫu chính thức.**
  - Audio đề mẫu của IDP/Cambridge English trong `Tai lieu chinh chu` cũng là đề. Gợi ý làm bài mẫu ở bài chiến thuật trước khi chép, giống cách khóa audio Cambridge (`C.ieltsAudioUse`).
  - Có test.
- [ ] **Cập nhật `docs/BAN-GIAO-tram-hoc.md`.**
  - Thêm mục Đợt 7 (commit `6bd4d27` và các commit sau), gồm: kho đề tự nhận, AI đọc đáp án và đề từ bản scan (cache `data/user/ielts-book-*.json`), Tủ sách, bài mẫu chính thức, script `scripts/lam-tiep.ps1`.
