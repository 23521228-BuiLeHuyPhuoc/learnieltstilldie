@AGENTS.md

Đọc `AGENTS.md` ở gốc repo trước khi làm (nếu dòng trên không tự nạp). Khi người dùng báo nội dung lỗi thời, làm theo `docs/sua-noi-dung-loi-thoi.md`.

Khi Claude làm việc trong repo này: chỉ dùng model **Opus**, kể cả trợ lý con (Agent, workflow, web-fetch). Luôn truyền `model: "opus"` khi gọi Agent vì định nghĩa agent có thể tự chọn model khác. Cấm Sonnet và Haiku. (Phần AI trong web vẫn chỉ dùng Gemini qua agy như AGENTS.md ghi.)
