# Website ôn tập ĐGNL AI Thực Chiến — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web tĩnh ôn thi ĐGNL (4 module) có kiến thức, luyện trắc nghiệm, tự luận/code tự chấm, thi thử 90 phút.

**Architecture:** HTML/CSS/JS thuần, router theo `location.hash`. Logic thuần (xáo trộn, chấm điểm, dựng đề thi thử, markdown) nằm trong `js/core.js` dùng được cả trong trình duyệt lẫn Node để test. Dữ liệu là các file JS gán vào `window.QB` để mở được qua `file://`.

**Tech Stack:** Vanilla JS (ES2020), CSS, Node (chỉ để chạy test/validate).

**Spec:** `docs/superpowers/specs/2026-11-13-on-tap-dgnl-design.md`

**Execution:** Native (người dùng đã nói "làm đi").

## Global Constraints
- Không backend, không phụ thuộc CDN; mở `index.html` trực tiếp phải chạy.
- Toàn bộ giao diện và nội dung tiếng Việt; công thức dùng Unicode.
- Thi thử: 40 câu khách quan × 2đ (10/module) + 2 câu viết × 10đ (1 code + 1 tình huống) = 100đ, 90 phút.
- Nội dung tự soạn, không chép đề cộng đồng; ghi rõ "không phải đề thật".

## Review Focus
- Tải lại trang giữa bài thi thử → bài làm và đồng hồ giữ nguyên (lưu startedAt + answers vào localStorage).
- Đồng hồ hết giờ khi tab ẩn → tự nộp khi quay lại (tính theo `Date.now()`, không đếm tick).
- Câu `numeric` nhập "0,96" (dấu phẩy) hoặc "96%" → chấm đúng nếu trong `tol` (chuẩn hoá dấu phẩy, %).
- Câu bỏ trống → tính sai, hiện "Bỏ trống" khi xem lại.
- localStorage hỏng/không có → app vẫn chạy với trạng thái rỗng.

---

### Task 1: Core logic + test
**Files:** Create `js/core.js`, `tests/core.test.js`
**Interfaces — Produces:** `Core.shuffle(arr, seed?) -> arr`, `Core.gradeObjective(q, userAnswer) -> boolean`,
`Core.parseNumber(str) -> number|NaN`, `Core.buildMock(bank, essays, seed) -> {objective:[q], written:[e]}`,
`Core.scoreMock(mock, answers, selfScores) -> {objective, written, total}`, `Core.md(text) -> html`.
- [ ] Test: `parseNumber('0,96')===0.96`, `parseNumber('96%')===0.96`; numeric graded within tol; mcq graded by original index; buildMock gives 10/module + 1 code + 1 essay; scoreMock caps written at points.
- [ ] Run `node tests/core.test.js` → FAIL; implement; run → PASS.

### Task 2: App shell + views
**Files:** Create `index.html`, `css/style.css`, `js/app.js`
**Consumes:** `Core.*`, `window.QB = {overview, notes, mcq:[], essays:[]}`.
- [ ] Views: `#/` tổng quan, `#/kien-thuc/:m`, `#/luyen/:m?topic=`, `#/tu-luan`, `#/thi-thu`, `#/on-sai`.
- [ ] Progress in localStorage key `aitc.v1`.

### Task 3–6: Content
**Files:** `data/overview.js`, `data/notes.js`, `data/mcq-a.js`, `data/mcq-b.js`, `data/mcq-c.js`, `data/mcq-d.js`, `data/essays.js`
- [ ] Each MCQ: `{id, module, topic, level, type, q, options, answer, tol?, explain}`; each written: `{id, module, topic, type, points, q, rubric:[{c,p}], model}`.

### Task 7: Validate + verify
**Files:** Create `tests/validate.js`
- [ ] `node tests/validate.js` → unique ids, answer index valid, rubric sum == points, ≥10 câu/module, ≥1 code & ≥1 essay.
- [ ] Open in browser, do a practice question, a written item, and a mock exam end to end.
