# 3 bài "Dự án trong CV" – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm Phần 6 (3 bài dự án có sơ đồ kiến trúc HTML) vào Lý thuyết phỏng vấn và sửa thẻ AIPOWER/CopyPro cho khớp nguồn thật.

**Architecture:** Mở rộng định dạng bài (`server/ly-thuyet.js`) với `arch`, `flow`, `example.lang` và luật riêng cho part `du-an`; core biết bài dự án luyện theo track `cv`; app vẽ hai loại sơ đồ mới; nội dung viết ở `data/ly-thuyet/src/p6-du-an.js` rồi dựng bằng `scripts/build-ly-thuyet.js`.

**Tech Stack:** Node thuần, HTML/CSS/JS thuần, test bằng file `tests/*.test.js` (chạy `node tests/<file>`).

**Spec:** `docs/superpowers/specs/2026-12-08-bai-du-an-cv-design.md`

## Global Constraints
- Làm trên nhánh `tram-hoc-mvp`; không push, không gộp main.
- Không ghi đè `data/user/`; thử bằng server tạm với **bản sao** `data/user` (TRAM_USER_DIR), cổng khác 8777, `TRAM_PHONE_HOST=127.0.0.1`.
- Không thêm thư viện npm; web chạy offline.
- AI chỉ Gemini qua agy; prompt mới/sửa phải giữ `validate` + `tier`.
- Nội dung đúng nguồn: Travel = code `E:\baitap\backendnodejs\project1`; CopyPro = `origin/main` (bản giải nén ở scratchpad `copypro-main`); AIPOWER = báo cáo thực tập. Không chắc thì bỏ.
- Không chép thông tin nội bộ Thiên Long/AIPOWER (KPI kick-off, mã tài liệu, tên/email đồng nghiệp).
- Câu mẫu tiếng Anh mức B1–B2, câu ngắn, mỗi câu một ý.

## Review Focus
- Sơ đồ `arch` nhiều khối trên màn 375px: không tràn ngang (kiểm `document.documentElement.scrollWidth <= innerWidth`).
- Bấm Luyện trong bài dự án: màn Luyện chấm theo bộ CV, không theo bộ C++ (test `cvDrillTrack('bai:du-an-travel') === 'cv'`).
- 33 bài C++ cũ vẫn dựng đạt sau khi đổi validator (chạy `node scripts/build-ly-thuyet.js --no-run`).
- Bài dự án dùng thẻ track `cpp` hoặc bài C++ dùng thẻ `cv` phải bị báo lỗi (test validator).
- Trạng thái cũ `S.lyThuyet` có id `du-an-*` vẫn qua `normalizeLyThuyet` (test).

---

### Task 1: Định dạng bài + track bài dự án

**Files:**
- Modify: `server/ly-thuyet.js` (SECTION_TYPES, validateSection, validateLesson)
- Modify: `js/core.js` (khối `lt*`, `cvDrillTrack`, export)
- Test: `tests/ly-thuyet.test.js`

**Interfaces:**
- Produces: `SECTION_TYPES` thêm `'arch'`, `'flow'`; `PROJECT_PART = 'du-an'`, `PROJECT_PREFIX = 'du-an-'` export từ `server/ly-thuyet.js`.
- Produces: `C.LT_PROJECT_PREFIX`, `C.ltLessonTrack(lessonId: string) -> 'cv' | 'cpp'`.

- [ ] **Step 1: Viết test hỏng** trong `tests/ly-thuyet.test.js`:
  - `validateSection({type:'arch', layers:[{name:'A'},{name:'B', boxes:[{name:'x', mine:true}]}]})` không lỗi; `layers` 1 phần tử → lỗi; box thiếu `name` → lỗi; `tech` không phải mảng chuỗi → lỗi; `mine` không boolean → lỗi.
  - `flow` 2 node `{h, md}` không lỗi; 1 node → lỗi; `who` không phải chuỗi → lỗi.
  - `example` có `lang:'js'` mà không `run:false` → lỗi.
  - Bài part `du-an`, id `du-an-x`, có `arch`, không có code, thẻ track `cv` → không lỗi; cùng bài id `travel` → lỗi; thẻ track `cpp` → lỗi; bỏ `arch` → lỗi. Bài part `core` dùng thẻ `cv` → lỗi.
  - `C.ltLessonTrack('du-an-travel') === 'cv'`, `C.ltLessonTrack('con-tro') === 'cpp'`, `C.cvDrillTrack('bai:du-an-aipower') === 'cv'`, `C.cvDrillTrack('on-ca-bai:du-an-copypro') === 'cv'`, `C.cvDrillTrack('bai:con-tro') === 'cpp'`.
  - `C.normalizeLyThuyet({lessons:{'du-an-travel':{opened:'2026-12-08'}}}).lessons['du-an-travel'].opened === '2026-12-08'`.
- [ ] **Step 2: Chạy** `node tests/ly-thuyet.test.js` → các dòng mới ✗.
- [ ] **Step 3: Cài**: validator theo spec (arch: ≥ 2 layer, `name` bắt buộc, `role`/`down`/`md` chuỗi nếu có, `tech` mảng chuỗi khác rỗng, `boxes` mảng `{name, md?, tech?, mine?}`; flow: ≥ 2 node `{h, md, who?}`); luật part `du-an`; `ltLessonTrack` + nhánh trong `cvDrillTrack` (dùng `ltParseTopic`).
- [ ] **Step 4: Chạy** `node tests/ly-thuyet.test.js` và `node scripts/build-ly-thuyet.js --no-run` → không ✗, 33 bài cũ đạt.

### Task 2: Giao diện vẽ sơ đồ + Hỏi AI theo dự án

**Files:**
- Modify: `js/app.js` (`renderSectionHtml`, `secPlainText`, `askLessonAi`, `lyThuyetBodyHtml` chữ "C++ & JD", 3 chỗ `card.track === 'cpp'` trước `ltLessonOfCard`, nút quay về "Lý thuyết C++" → "Lý thuyết")
- Modify: `css/app.css` (lớp `.lt-arch*`, `.lt-flow*`)
- Modify: `server/prompts.js` (`theory_ask` nhận `kind`)
- Test: `tests/prompts.test.js`

**Interfaces:**
- Consumes: định dạng `arch`/`flow` của Task 1.
- Produces: `runAI('theory_ask', {..., kind: 'project' | undefined})`.

- [ ] **Step 1: Test hỏng** trong `tests/prompts.test.js`: prompt `theory_ask` với `kind:'project'` chứa "full-stack" và câu cấm bịa chi tiết dự án; không có `kind` vẫn chứa "C++ engineer".
- [ ] **Step 2: Chạy** `node tests/prompts.test.js` → ✗.
- [ ] **Step 3: Cài** prompt; renderer `arch` (dải layer, chip tech, lưới box `repeat(auto-fit,minmax(150px,1fr))`, box `mine` có viền màu + nhãn "Phần tui làm", mũi tên + nhãn `down` giữa layer), `flow` (thẻ node + chip `who` + mũi tên), `example` dùng `sec.lang`; `secPlainText` cho arch/flow; `askLessonAi` gửi `kind: lesson.part === 'du-an' ? 'project' : undefined`.
- [ ] **Step 4: Chạy** `node --check js/app.js server/prompts.js` và `node tests/prompts.test.js` → đạt.

### Task 3: Nội dung 3 bài

**Files:**
- Create: `data/ly-thuyet/src/p6-du-an.js` (mảng 3 bài)
- Modify: `data/ly-thuyet/src/outline.js` (part `du-an`, thêm 3 id cuối `order`)
- Generated: `data/ly-thuyet/index.json`, `data/ly-thuyet/bai/du-an-*.json`

- [ ] **Step 1:** Viết `du-an-travel` (thẻ: 18 `cv-p1-*`), `du-an-copypro` (12 `cv-cp-*`), `du-an-aipower` (6 `cv-aipower-*`) theo thứ tự 7 mục của spec; mỗi bài ≥ 1 `arch` tổng thể, 3–5 `flow`, bảng công nghệ, 6–10 `say` FAQ, 5–6 câu quiz, `sources` https.
- [ ] **Step 2: Chạy** `node scripts/build-ly-thuyet.js` → `✓`, có 36 bài.

### Task 4: Sửa thẻ dự án

**Files:** Modify `data/cards/cards.json` (6 `cv-aipower-*` viết lại theo báo cáo; `cv-cp-*` sửa chỗ lệch code mới; giữ id, `verified: "2026-12-08"`)

- [ ] **Step 1:** Đối chiếu từng thẻ với nguồn, sửa `question/question_vi/summary/key_points/pitfalls/sources`; bỏ chỗ trống `[your detail: …]`.
- [ ] **Step 2: Chạy** `node scripts/check-content.js` và `node tests/cv-interview.test.js` → đạt.

### Task 5: Kiểm và commit

- [ ] `node --check` mọi file js đã sửa; chạy mọi file `tests/` (đọc từng dòng ✗); `node scripts/check-content.js`.
- [ ] Server tạm cổng 8786 với bản sao `data/user`; mở 3 bài, bấm Hỏi AI một khung, bấm Luyện → màn Luyện bộ CV; màn 375px không tràn ngang; console sạch; chụp ảnh.
- [ ] Ghi mục mới vào `docs/BAN-GIAO-tram-hoc.md`; commit trên `tram-hoc-mvp`.
