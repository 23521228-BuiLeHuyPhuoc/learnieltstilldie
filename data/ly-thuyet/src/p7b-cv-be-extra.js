/* Phần 7 (Chặng 2) · 4 bài Backend & Tích hợp theo Khung Sư Phạm 5 Tầng:
   (1) Từ điển đầu bài → (2) Hình dung đời thường & Sơ đồ → (3) Lý thuyết từng ý nhỏ + Code → (4) Phỏng vấn & Bẫy → (5) Quiz.
   cv-mongo, cv-file-mail, cv-ssr-cache-deploy, cv-pay-ai.
   Chữ ¦ được đổi thành ` khi dựng bằng node scripts/build-ly-thuyet.js. */
'use strict';
const R = String.raw;
const box = (x, y, w, h, title, lines, opt) => Object.assign({ x, y, w, h, title, lines }, opt || {});
const grp = (x, y, w, h, tone) => ({ x, y, w, h, tone });
const ar = (pts, opt) => Object.assign({ pts }, opt || {});
const lbl = (x, y, t, anchor) => (anchor ? { x, y, t, anchor } : { x, y, t });
const hd = (x, y, t, anchor) => Object.assign(lbl(x, y, t, anchor), { bold: true });

module.exports = [
  // ================================================================ 5. cv-mongo
  {
    id: 'cv-mongo',
    part: 'cv-be',
    title: 'MongoDB & Mongoose: Embed/Ref, Index, Populate N+1, Aggregation, Atomic $inc & Transaction',
    minutes: 35,
    hook: 'Cả hai dự án đều dùng MongoDB + Mongoose. Trước khi đi vào lệnh `$inc`, `aggregate` hay lỗi N+1, đọc bảng từ điển ở dưới để hiểu mặt chữ từng khái niệm đã nha!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Document, Embed vs Reference, Index (Compound/Partial/Sparse/TTL), Populate, N+1, Aggregation, Race Condition, Atomic Update, Transaction, Soft Delete, .lean(), Slug',
      'Hình dung dễ hiểu chuyện "2 người đặt ghế cuối cùng lúc" và "mục lục sách" (Index)',
      'Biết cách viết findOneAndUpdate nguyên tử, Aggregation tính doanh thu, tránh N+1 và dùng .lean()/Cursor Pagination',
      'Giải thích rõ vì sao chọn MongoDB và hướng nâng cấp lên multi-document transaction',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Document & Collection**', 'Document = 1 hồ sơ JSON (như 1 dòng SQL); Collection = cả cái tủ chứa hồ sơ (như 1 bảng)', '¦tours¦, ¦orders¦, ¦contents¦'],
          ['**Embed vs Reference**', '**Nhúng** dữ liệu con vào thẳng bên trong, hay chỉ lưu **mã ID trỏ sang** chỗ khác', 'Giỏ hàng nhúng trong ¦User¦; ¦UsageLog¦ tách riêng'],
          ['**ODM (Mongoose)**', 'Lớp trung gian giúp định nghĩa khuôn mẫu (Schema), kiểm dữ liệu và viết câu truy vấn MongoDB gọn hơn', 'Thư mục ¦models/¦ cả 2 dự án'],
          ['**Index (Chỉ mục)**', '**Mục lục cuối sách**: tra số trang đến thẳng nơi cần, không phải lật từng trang từ đầu tới cuối', 'Tìm theo ¦userId¦, ¦createdAt¦, ¦slug¦'],
          ['**TTL Index**', 'Hẹn giờ tự hủy: quá hạn là MongoDB tự xóa bản ghi', 'Mã OTP quên mật khẩu hết hạn'],
          ['**Populate & Lỗi N+1**', '¦populate¦ tự lấy hồ sơ thật thay cho ID; lỗi **N+1** là chạy vòng lặp gọi DB hàng chục lần thay vì gom hỏi 1 lần', 'Trang admin CopyPro, giỏ hàng Travel'],
          ['**Aggregation Pipeline**', 'Dây chuyền lọc → gom nhóm → tính tổng ngay trong MongoDB (như ¦GROUP BY¦ bên SQL)', 'Tính doanh thu theo tháng, đếm quota'],
          ['**Race Condition & Atomic**', '2 người bấm đặt ghế cuối cùng 1 mili-giây gây bán quá chỗ (**Race Condition**); gộp kiểm + trừ thành **1 lệnh không thể chen ngang (Atomic)**', '¦findOneAndUpdate¦ + ¦$inc¦ ở Travel'],
          ['**Transaction**', 'Gom nhiều lệnh sửa nhiều bảng vào 1 gói *"được cả hoặc hủy hết"*', 'Hướng nâng cấp cho luồng đặt tour'],
          ['**Soft Delete & .lean()**', 'Xóa mềm = chỉ gắn cờ ¦deleted: true¦ để khôi phục được; ¦.lean()¦ = trả object JS nhẹ cho trang chỉ đọc', 'Thùng rác CopyPro, danh sách tour'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Cuốn sách có mục lục & Chiếc ghế cuối cùng',
        md: '- **Index (Mục lục sách):** Tủ có 100.000 bài viết. Không có Index, MongoDB phải **đọc từng bài từ 1 tới 100.000** (rất chậm). Có Index trên ¦userId¦ giống **mục lục cuối sách** — tra phát nhảy thẳng tới đúng trang! Đổi lại, mỗi lần thêm bài mới phải ghi thêm vào mục lục → nên **chỉ đánh Index đúng cột hay tìm**.\n' +
          '- **Race Condition vs Atomic Update (Chiếc ghế cuối cùng):** Tour Đà Lạt còn đúng **1 chỗ**. An và Bình bấm Đặt cùng một tích tắc:\n' +
          '  - **Cách sai (Đọc rồi mới ghi):** Cả 2 cùng hỏi *"còn mấy chỗ?"* → máy đều đáp *"còn 1"* → cả 2 đều trừ 1 thành công → bán thành **2 vé cho 1 ghế**!\n' +
          '  - **Cách đúng (Atomic Update):** Gửi đúng **1 câu lệnh duy nhất** cho MongoDB: *"Nếu còn ≥ 1 chỗ thì trừ luôn 1 ngay lập tức!"*. MongoDB khóa đúng hồ sơ tour đó trong tích tắc → chỉ An thắng, Bình nhận về ¦null¦ (hết chỗ)!',
      },
      {
        type: 'table', title: '1. MongoDB vs SQL & Khi nào Nhúng (Embed) vs Tham chiếu (Reference)',
        head: ['Quyết định', 'Khi nào chọn?', 'Ví dụ trong 2 dự án'],
        rows: [
          ['**MongoDB vs SQL**', 'Hồ sơ nhiều mảng lồng nhau, cấu trúc đổi nhanh → MongoDB. Bảng quan hệ chặt, JOIN phức tạp → SQL.', 'Tour có nhiều điểm khởi hành + lịch trình; báo cáo đạo văn có nhiều đoạn khớp'],
          ['**Nhúng (Embed)**', 'Dữ liệu luôn đọc chung, ít phình, hoặc cần **chụp ảnh tại thời điểm đặt**.', 'Giỏ hàng nhúng trong ¦User¦; ¦Order¦ chép lại giá tour lúc đặt (đổi giá tour sau không làm sai đơn cũ)'],
          ['**Tham chiếu (ObjectId)**', 'Dữ liệu tăng mãi theo thời gian (tránh chạm trần 16MB/document) hoặc dùng chung.', '¦UsageLog¦, ¦FineTuneExample¦ ở CopyPro; ¦Review¦, ¦Order¦ ở Travel Booking'],
        ],
        note: 'Trong **Mongoose Schema**, nhớ 3 mẹo hay dùng: ¦select: false¦ để không lỡ trả ¦password/otpHash¦ ra API, ¦timestamps: true¦ tự thêm ¦createdAt/updatedAt¦, và hook ¦pre("save")¦ để tự băm mật khẩu.',
      },
      {
        type: 'table', title: '2. Năm loại Index hay bị hỏi nhất',
        head: ['Loại Index', 'Tác dụng', 'Ví dụ thật trong 2 dự án'],
        rows: [
          ['**Compound Index (ghép)**', 'Đặt nhiều cột theo quy tắc **ESR**: **E**quality (so bằng) → **S**ort (sắp xếp) → **R**ange (khoảng).', 'CopyPro: ¦{ userId: 1, createdAt: -1 }¦ (lấy lịch sử mới nhất & tính quota)'],
          ['**Unique Index**', 'Chặn dữ liệu trùng ngay ở tầng Database.', 'Travel Booking: unique ghép ¦{ userId, tourId }¦ cho ¦Review¦ & ¦Favorite¦'],
          ['**Partial Unique**', 'Chỉ bắt không trùng với các bản ghi thỏa điều kiện.', 'Travel Booking: ¦slug¦ và ¦voucher¦ chỉ unique khi ¦deleted: false¦ (xóa mềm xong tạo lại được)'],
          ['**Sparse Index**', 'Bỏ qua bản ghi không có trường đó (không báo lỗi trùng ¦null¦).', 'Travel Booking: ¦clientEventId¦ unique + sparse chống ghi trùng tracking'],
          ['**TTL Index**', 'Tự động xóa bản ghi khi tới hạn.', '¦forgot-password-users¦ / ¦EmailVerification¦ tự xóa mã OTP hết hạn'],
        ],
      },
      {
        type: 'example', title: '3. Code Atomic Update (giữ chỗ) & Aggregation (doanh thu)', lang: 'js', run: false,
        code: R`// A. Travel Booking: giữ chỗ NGUYÊN TỬ trong 1 lệnh duy nhất
const updated = await Tour.findOneAndUpdate(
  { _id: tourId, stockAdult: { $gte: qty } }, // kiểm còn đủ chỗ
  { $inc: { stockAdult: -qty } },             // trừ luôn trong cùng 1 bước
  { new: true }
);
if (!updated) throw createError(409, 'Tour đã hết chỗ');
// Lỗi ở bước sau (tạo đơn/voucher) → rollback thủ công: $inc: { stockAdult: +qty }

// B. CopyPro: Aggregation Pipeline tính doanh thu từng tháng
const revenue = await Payment.aggregate([
  { $match: { status: 'success' } }, // Bước 1: lọc trước cho nhẹ
  { $group: {                        // Bước 2: gom nhóm theo năm & tháng
      _id: { y: { $year: '$paidAt' }, m: { $month: '$paidAt' } },
      total: { $sum: '$amount' }, count: { $sum: 1 },
  }},
  { $sort: { '_id.y': -1, '_id.m': -1 } }, // Bước 3: tháng mới nhất lên đầu
]);`,
        note: '**Transaction (¦session.withTransaction¦):** chạy được trên MongoDB Replica Set. Travel Booking hiện dùng lệnh nguyên tử + rollback thủ công; nâng cấp thật nên gom giữ chỗ + voucher + tạo đơn vào chung 1 transaction.',
      },
      {
        type: 'text', title: '4. Populate & N+1, Soft Delete, Phân trang, .lean() & Slug',
        md: '- **¦.populate()¦ & Lỗi N+1:** ¦.populate("userId", "name email status avatar")¦ giúp lấy đúng vài trường cần thiết. Đừng bao giờ lặp mảng 50 đơn rồi gọi 50 lệnh ¦findById¦ riêng lẻ (lỗi **N+1**) → hãy gom 50 ¦id¦ lại hỏi **1 lần duy nhất** bằng ¦{ _id: { $in: ids } }¦ (như ¦getCartDetails¦ của Travel Booking).\n' +
          '- **Soft Delete (xóa mềm):** chỉ đặt ¦isDeleted: true, deletedAt: new Date()¦ để còn khôi phục trong Thùng rác (CopyPro). Mọi truy vấn thường phải nhớ lọc ¦isDeleted: false¦.\n' +
          '- **Phân trang & ¦.lean()¦:** ¦skip(10000).limit(20)¦ càng về sau càng chậm; dùng **Cursor Pagination** (¦{ _id: { $lt: lastId } }¦) ổn định và nhanh hơn. Trang chỉ đọc thêm **¦.lean()¦** để Mongoose trả object JS thuần nhẹ hơn nhiều.\n' +
          '- **Slug:** đổi tên tiếng Việt thành URL dễ đọc SEO (¦/tour/detail/da-lat-3-ngay¦) bằng ¦mongoose-slug-updater¦ + ¦slugify¦ (locale ¦"vi"¦).',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Hai người cùng đặt ghế cuối, MongoDB chống bán quá chỗ thế nào?',
        en: 'Reading stock first and saving later causes a race condition because two requests can read the same number. In Travel Booking, I use a single atomic findOneAndUpdate that checks stockAdult is at least the requested quantity and decrements it with $inc in one step. If it returns null, the tour is sold out and I stop the order. If a later step fails, I roll back the seats and voucher—and on a production replica set I would wrap everything in a multi-document transaction.',
        vi: 'Đọc số chỗ trước rồi lưu sau sẽ bị race condition vì hai request có thể đọc cùng một số. Ở Travel Booking, em dùng một lệnh nguyên tử findOneAndUpdate vừa kiểm stockAdult >= số lượng, vừa trừ bằng $inc trong cùng một bước. Nếu trả về null nghĩa là hết chỗ thì dừng đơn ngay. Nếu bước sau lỗi thì hoàn lại chỗ và voucher; còn trên replica set thật em sẽ bọc tất cả vào một transaction nhiều document.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Gọi ¦.populate("userId")¦ không ghi danh sách trường:** rất dễ lôi cả đống dữ liệu thừa ra JSON.\n' +
          '- **Đánh Index bừa bãi mọi cột:** Index tăng tốc **đọc**, nhưng làm **ghi chậm đi** và tốn RAM/đĩa vì mỗi lần thêm/sửa phải cập nhật lại toàn bộ index.',
      },
    ],
    quiz: [
      {
        q: 'Vì sao trong Travel Booking, `Order` chép (nhúng) lại giá của từng tour tại thời điểm đặt thay vì chỉ lưu `tourId`?',
        options: [
          'Vì MongoDB không hỗ trợ lưu ObjectId trong Order',
          'Để sau này admin tăng/giảm giá tour thì hóa đơn của các đơn hàng cũ không bị sai lệch',
          'Để chạy populate nhanh hơn',
          'Vì Mongoose bắt buộc phải nhúng mọi thứ',
        ],
        answer: 1,
        explain: 'Giá lúc đặt là dữ liệu lịch sử bất biến (snapshot), không được tự đổi theo giá mới của tour.',
      },
      {
        q: 'Travel Booking xóa mềm (soft delete) một tour có slug `da-lat-3-ngay` (`deleted: true`). Để admin tạo lại được tour mới cùng slug đó mà vẫn chặn trùng với tour đang hoạt động, cần dùng loại Index nào?',
        options: ['TTL Index', 'Partial Unique Index (unique với điều kiện deleted: false)', 'Text Index', 'Không cần Index'],
        answer: 1,
        explain: 'Partial Unique Index chỉ áp dụng ràng buộc duy nhất cho các bản ghi thỏa điều kiện deleted: false.',
      },
      {
        q: 'Lỗi N+1 query là gì và cách sửa trong MongoDB/Mongoose là gì?',
        options: [
          'Chạy 1 query lấy danh sách N phần tử rồi lặp từng phần tử để query thêm N lần; sửa bằng cách gom id và query 1 lần với $in (hoặc populate)',
          'Database có quá N+1 collection; sửa bằng cách gộp thành 1 collection',
          'Skip quá N+1 bản ghi; sửa bằng .lean()',
          'Đặt quá nhiều index; sửa bằng TTL index',
        ],
        answer: 0,
        explain: 'Thay vì gọi DB trong vòng lặp, gom tất cả ID vào mảng và truy vấn 1 lần duy nhất bằng { _id: { $in: ids } }.',
      },
      {
        q: 'Thêm `.lean()` vào cuối truy vấn `Tour.find(...).lean()` giúp gì?',
        options: [
          'Tự động lọc bỏ các bản ghi đã xóa mềm',
          'Trả về JavaScript object thuần thay vì Mongoose Document đầy đủ, giúp đọc nhanh và tốn ít RAM hơn',
          'Tự động chạy lệnh trong transaction',
          'Tự động mã hóa dữ liệu trả về',
        ],
        answer: 1,
        explain: 'Với API chỉ đọc (không cần gọi .save()), .lean() bỏ bước khởi tạo Mongoose Document nặng nề.',
      },
      {
        q: 'Loại Index nào giúp MongoDB tự động dọn sạch các bản ghi mã OTP quên mật khẩu sau khi hết hạn?',
        options: ['Unique Index', 'Sparse Index', 'TTL Index (Time-To-Live)', 'Compound Index'],
        answer: 2,
        explain: 'TTL Index trên trường thời hạn giúp MongoDB tự động dọn document hết hạn ở nền.',
      },
    ],
    cards: [
      'cvt-mongo-vs-sql', 'cvt-mongo-embed-reference', 'cvt-mongo-mongoose-basics', 'cvt-mongo-indexes',
      'cvt-mongo-special-indexes', 'cvt-mongo-populate', 'cvt-mongo-aggregation', 'cvt-mongo-atomic-update',
      'cvt-mongo-transactions', 'cvt-mongo-soft-delete', 'cvt-mongo-pagination', 'cvt-mongo-slug',
    ],
    sources: [
      'https://www.mongodb.com/docs/manual/indexes/',
      'https://www.mongodb.com/docs/manual/core/write-operations-atomicity/',
      'https://www.mongodb.com/docs/manual/core/transactions/',
      'https://mongoosejs.com/docs/tutorials/lean.html',
    ],
  },

  // ================================================================ 6. cv-file-mail
  {
    id: 'cv-file-mail',
    part: 'cv-be',
    title: 'Upload File, Đọc PDF/DOCX & Gửi Email: Multer, Cloudinary, pdf-parse, mammoth, Nodemailer',
    minutes: 25,
    hook: 'Upload ảnh tour ở Travel Booking, nạp file PDF/DOCX kiểm đạo văn ở CopyPro, và gửi mã OTP qua email — đọc nhanh bảng từ điển trước rồi đi qua từng bước rất dễ hiểu!',
    goals: [
      'Hiểu các chữ tiếng Anh: multipart/form-data, Multer (disk/memory/cloud), CDN, Cloudinary, MIME type, OCR, SMTP, STARTTLS/TLS, App Password',
      'Biết vì sao không lưu ảnh lên ổ đĩa khi chạy Vercel Serverless và khi nào dùng memoryStorage vs Cloudinary',
      'Nắm cách chặn file sai loại/quá dung lượng (MulterError) và giới hạn của pdf-parse (PDF scan)',
      'Giải thích cấu hình Nodemailer + Gmail SMTP (cổng 587 vs 465), template HTML và xử lý lỗi gửi mail',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**multipart/form-data**', 'Định dạng đặc biệt trình duyệt dùng để gửi file nhị phân (¦express.json¦ không đọc được)', 'Form upload ảnh & file kiểm đạo văn'],
          ['**Multer**', 'Middleware Express chuyên bóc file từ ¦multipart/form-data¦ gắn vào ¦req.file / req.files¦', 'Cả Travel Booking và CopyPro'],
          ['**memoryStorage / diskStorage**', 'Giữ tạm file trong **RAM** (xử lý xong bỏ ngay) hay ghi xuống **ổ đĩa server**', 'CopyPro dùng ¦memoryStorage¦'],
          ['**Cloudinary & CDN**', 'Kho lưu ảnh đám mây có mạng máy chủ phân phối ảnh nhanh toàn cầu (CDN), tự cắt/nén ảnh qua URL', 'Lưu ảnh tour & avatar cả 2 dự án'],
          ['**MIME type**', 'Nhãn khai báo loại file (vd ¦application/pdf¦, ¦image/jpeg¦)', '¦fileFilter¦ của Multer'],
          ['**OCR**', 'Công nghệ đọc chữ từ ảnh chụp/scan (¦pdf-parse¦ không có OCR)', 'Giới hạn khi upload PDF ảnh scan'],
          ['**SMTP & STARTTLS/TLS**', 'Giao thức gửi thư điện tử; cổng **587** nâng cấp mã hóa (STARTTLS), cổng **465** mã hóa TLS ngay từ đầu', 'Nodemailer gửi OTP qua Gmail'],
          ['**App Password**', 'Mật khẩu riêng Gmail cấp cho ứng dụng khi tài khoản bật bảo mật 2 lớp (2FA)', 'Biến môi trường ¦MAIL_PASS¦'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Tủ gửi đồ tạm thời vs Kho gửi đồ chuyên nghiệp',
        md: '- **Vì sao không lưu ảnh lên ổ cứng server trên Vercel Serverless?** Hãy tưởng tượng server serverless giống **quán cà phê mượn bàn làm việc theo giờ**: hết giờ họ dọn sạch mặt bàn, hôm sau bạn ngồi bàn khác. Bạn để đồ (ảnh tour) trên mặt bàn đó là mất sạch! Muốn giữ lâu dài phải gửi sang **kho Cloudinary** rồi chỉ ghi lại **tờ biên nhận (URL ảnh)** vào MongoDB.\n' +
          '- **Khi nào giữ tạm trên tay (¦memoryStorage¦)?** Khi khách đưa tờ PDF/DOCX nhờ CopyPro đọc chữ kiểm đạo văn xong rồi vứt luôn, không cần cất giữ lâu dài → giữ nhanh trên RAM (¦req.file.buffer¦) đọc chữ xong là giải phóng!\n' +
          '- **Gửi email qua SMTP** giống gửi bưu điện bên ngoài: đôi khi bưu điện kẹt xe (chậm 2–5 giây hoặc lỗi mạng), nên không được để lỗi bưu điện làm sập cả server của mình.',
      },
      {
        type: 'text', title: '1. Multer & 3 kiểu lưu trữ + Chặn file lỗi',
        md: '- **Các hàm nhận file của Multer:** ¦upload.single("avatar")¦ (1 file → ¦req.file¦), ¦upload.array(...)¦ (nhiều file cùng 1 ô), ¦upload.fields(...)¦ (nhiều ô khác nhau — Travel Booking dùng ¦fields¦ nhận 1 ảnh đại diện + tối đa 10 ảnh gallery).\n' +
          '- **Kiểm soát an toàn bắt buộc:** luôn đặt ¦limits: { fileSize }¦ (vd 5 MB — nếu quên mà dùng ¦memoryStorage¦ thì vài file lớn sẽ làm tràn RAM!) và ¦fileFilter¦ kiểm ¦mimetype¦. Bắt riêng ¦MulterError¦ (như ¦LIMIT_FILE_SIZE¦) ở ¦errorHandler¦ để trả **400** thân thiện.\n' +
          '- **Lưu ý bảo mật:** ¦mimetype¦ do client gửi lên nên kẻ xấu có thể đổi đuôi giả mạo; hệ thống nhạy cảm cần kiểm thêm vài byte đầu của file (*magic bytes*).',
      },
      {
        type: 'example', title: '2. Multer memoryStorage & Tách chữ PDF/DOCX (CopyPro)', lang: 'js', run: false,
        code: R`const multer = require('multer');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const upload = multer({
  storage: multer.memoryStorage(),       // giữ file dạng Buffer trong RAM
  limits: { fileSize: 5 * 1024 * 1024 }, // tối đa 5 MB
  fileFilter: (req, file, cb) => {
    const ok = ['application/pdf', 'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    cb(ok.includes(file.mimetype) ? null : createError(400, 'Loại file không hỗ trợ'), ok.includes(file.mimetype));
  },
});

// Tách chữ sạch từ Buffer để đưa vào bộ chấm đạo văn
async function extractText(file) {
  if (file.mimetype === 'application/pdf') return (await pdfParse(file.buffer)).text;
  if (file.mimetype.includes('wordprocessingml')) return (await mammoth.extractRawText({ buffer: file.buffer })).value;
  return file.buffer.toString('utf8');
}`,
        note: '**Cloudinary (Travel Booking):** cấu hình qua biến môi trường, dùng ¦multer-storage-cloudinary¦ đẩy thẳng ảnh lên Cloudinary (kể cả ảnh dán trong trình soạn thảo admin qua ¦POST /admin/upload/image¦) rồi chỉ lưu ¦req.file.path¦ (URL) vào MongoDB.',
      },
      {
        type: 'text', title: '3. Gửi Email bằng Nodemailer + Gmail SMTP & Template HTML',
        md: '- **Cách gọi:** ¦nodemailer.createTransport({ host: "smtp.gmail.com", port: 587, secure: false, auth })¦ rồi ¦sendMail({ from, to, subject, text, html })¦. Travel Booking đặt sẵn timeout kết nối và trả ¦{ success, error }¦ gọn thay vì làm crash luồng chính.\n' +
          '- **Cổng 587 vs 465:** cổng **587** để ¦secure: false¦ (kết nối thường rồi nâng cấp mã hóa **STARTTLS**); cổng **465** để ¦secure: true¦ (mã hóa **TLS** ngay từ đầu). Gmail có bật 2FA bắt buộc phải tạo **App Password**. Chạy production đông người nên đổi sang dịch vụ gửi mail chuyên dụng (Resend, SendGrid, AWS SES) để đỡ bị Gmail chặn giới hạn.\n' +
          '- **Xử lý chậm/lỗi:** với **OTP** thì báo lỗi rõ để khách bấm gửi lại (có rate-limit); với **mail thông báo** không gấp nên đẩy sang hàng đợi chạy nền để API trả lời ngay.\n' +
          '- **Template HTML Email:** trình đọc mail không hỗ trợ CSS hiện đại tốt → viết bố cục bằng bảng + **CSS inline**, luôn **escape** tên người dùng trước khi chèn vào HTML, kèm bản ¦text¦ thuần dự phòng và ghi rõ mã OTP hết hạn sau mấy phút.',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: CopyPro đọc file kiểm đạo văn ra sao, và sao Travel Booking lưu ảnh lên Cloudinary?',
        en: 'For plagiarism checks in CopyPro, I use Multer with memoryStorage, size limits, and a file filter so uploaded files stay in RAM as buffers. Then I extract text from PDF using pdf-parse and from DOCX using mammoth, and pass the text to the scorer. For Travel Booking, because Vercel serverless has no persistent local disk, I upload tour images directly to Cloudinary and only save the returned CDN URLs in MongoDB.',
        vi: 'Ở phần kiểm đạo văn CopyPro, em dùng Multer với memoryStorage, giới hạn dung lượng và fileFilter để giữ tạm file trong RAM dạng buffer, rồi tách chữ PDF bằng pdf-parse và DOCX bằng mammoth để đưa vào bộ chấm. Còn Travel Booking chạy serverless trên Vercel không có ổ đĩa lưu bền vững, nên em đẩy ảnh tour lên Cloudinary và chỉ lưu URL CDN vào MongoDB.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Hỏi: "Khách upload file PDF chụp ảnh từ điện thoại thì CopyPro kiểm được không?"** → Nói thật: ¦pdf-parse¦ chỉ lấy được lớp chữ thật; PDF ảnh scan sẽ ra chữ rỗng, muốn đọc phải thêm bước OCR.\n' +
          '- **Dùng ¦memoryStorage¦ mà quên đặt ¦limits.fileSize¦:** rất dễ bị làm tràn RAM server khi ai đó gửi nhiều file nặng cùng lúc.',
      },
    ],
    quiz: [
      {
        q: 'Vì sao Travel Booking (deploy trên Vercel Serverless) không dùng `multer.diskStorage()` để lưu ảnh tour?',
        options: [
          'Vì Multer không hỗ trợ diskStorage',
          'Vì môi trường serverless không có ổ đĩa lưu bền vững giữa các lần chạy, file ghi ra đĩa sẽ bị mất',
          'Vì ảnh trên ổ đĩa không mở được bằng trình duyệt',
          'Vì MongoDB yêu cầu ảnh phải có đuôi Cloudinary',
        ],
        answer: 1,
        explain: 'Instance serverless có thể bị hủy hoặc tạo mới bất kỳ lúc nào nên không giữ được file lưu trên ổ đĩa cục bộ.',
      },
      {
        q: 'CopyPro dùng `pdf-parse` đọc một file PDF nhưng trả về chuỗi rỗng dù mở file vẫn thấy đầy chữ. Nguyên nhân phổ biến nhất là gì?',
        options: [
          'File có mật khẩu hoặc là PDF dạng ảnh scan (không có lớp văn bản, cần OCR)',
          'Do dùng memoryStorage thay vì diskStorage',
          'Do Express 4 chưa bật express.json()',
          'Do file PDF có chữ tiếng Việt',
        ],
        answer: 0,
        explain: 'pdf-parse chỉ trích xuất văn bản thật nhúng trong PDF; tài liệu scan thành ảnh phải qua bước OCR.',
      },
      {
        q: 'Khi cấu hình Nodemailer kết nối `smtp.gmail.com` cổng 587, cờ `secure` nên đặt thế nào?',
        options: [
          'secure: true vì 587 luôn dùng TLS ngay từ đầu',
          'secure: false vì cổng 587 dùng STARTTLS (mở kết nối rồi nâng cấp lên TLS)',
          'Không cần mật khẩu ứng dụng',
          'Bắt buộc đổi sang cổng 80',
        ],
        answer: 1,
        explain: 'Cổng 587 dùng STARTTLS (secure: false); cổng 465 mới là implicit TLS (secure: true).',
      },
      {
        q: 'Nếu người dùng tải file vượt quá `limits.fileSize` của Multer, lỗi ném ra có kiểu gì để errorHandler trả về HTTP 400 thân thiện?',
        options: ['SyntaxError', 'MulterError (mã LIMIT_FILE_SIZE)', 'JsonWebTokenError', 'TypeError'],
        answer: 1,
        explain: 'Multer ném instance của MulterError với code như LIMIT_FILE_SIZE; bắt riêng ở errorHandler để trả 400 thay vì 500.',
      },
    ],
    cards: [
      'cvt-upload-multer', 'cvt-upload-storage-choice', 'cvt-upload-validation', 'cvt-upload-cloudinary', 'cvt-upload-parse-docs',
      'cvt-mail-nodemailer', 'cvt-mail-gmail-smtp', 'cvt-mail-async-failure', 'cvt-mail-templates',
    ],
    sources: [
      'https://github.com/expressjs/multer',
      'https://cloudinary.com/documentation',
      'https://nodemailer.com/smtp/',
    ],
  },

  // ================================================================ 7. cv-ssr-cache-deploy
  {
    id: 'cv-ssr-cache-deploy',
    part: 'cv-be',
    title: 'Pug SSR, Cache (LRU/HTTP), Deploy Vercel Serverless & Git Workflow',
    minutes: 30,
    hook: 'Bốn mảnh ghép hạ tầng rất hay bị hỏi trong vòng kỹ thuật: Travel Booking dựng HTML bằng Pug và cache gợi ý kiểu LRU thế nào, chạy serverless trên Vercel có bẫy gì, và quy trình Git làm việc nhóm ra sao?',
    goals: [
      'Hiểu trước hết các thuật ngữ: SSR vs SPA, Pug mixin, Progressive Enhancement, Cache Invalidation, LRU, TTL, Cache Stampede, Cold Start, git merge/rebase/revert/reset',
      'Hình dung dễ hiểu cơ chế giấy nháp (Cache LRU + chống Stampede) và đặc thù máy chủ Serverless trên Vercel',
      'Nắm cách đặt header Cache-Control, xử lý khi lỡ lộ API key lên Git và quy trình làm việc nhóm với Git',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Pug & SSR**', 'Server dựng sẵn trang HTML hoàn chỉnh từ mẫu `.pug` rồi gửi thẳng cho trình duyệt', 'Giao diện Travel Booking'],
          ['**Progressive Enhancement**', 'HTML chạy ngon trước (tốt cho SEO), rồi mới gắn thêm JS cho mượt hơn', 'Travel Booking (Pug + TF.js + JustValidate)'],
          ['**Cache & Invalidation**', 'Lưu sẵn kết quả tốn công để dùng lại; **Invalidation** = xóa bản cũ đúng lúc khi dữ liệu đổi', 'Hệ gợi ý tour Travel Booking'],
          ['**LRU & TTL**', '**LRU** = đầy bộ nhớ thì đuổi món lâu nhất chưa ai dùng; **TTL** = hẹn giờ hết hạn (20 phút)', '¦lru-cache¦ 1.000 mục, TTL 20p'],
          ['**Cache Stampede**', 'Cache vừa hết hạn, 10 người vào cùng lúc khiến server chạy lại 10 lần phép tính giống hệt nhau', 'Chống bằng gộp request (coalescing)'],
          ['**Cache-Control**', 'Nhãn HTTP bảo trình duyệt/CDN được lưu trang này không (¦private, no-store¦ vs ¦public, max-age¦)', 'API gợi ý cá nhân vs tour thịnh hành'],
          ['**Serverless & Cold Start**', 'Server tự bật khi có khách, rảnh thì ngủ; **Cold Start** = lần đánh thức đầu tiên bị chậm hơn chút', 'Travel Booking deploy trên Vercel'],
          ['**git merge / rebase / revert / reset**', '¦merge¦ gộp nhánh giữ lịch sử thật; ¦rebase¦ chép thẳng hàng; ¦revert¦ tạo commit đảo ngược an toàn; ¦reset¦ dời lịch sử (nguy hiểm trên nhánh chung)', 'Quy trình Git làm việc nhóm'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Tờ giấy nháp & 10 bạn cùng hỏi 1 bài toán',
        md: '- **LRU Cache + TTL:** Tưởng tượng bạn giải xong bài toán gợi ý tour mất 2 giây, liền ghi đáp án ra **tờ giấy nháp** (sống 20 phút = **TTL**). Hộp giấy nháp chỉ chứa tối đa 1.000 tờ; đầy thì vứt tờ nào **lâu nhất không ai hỏi tới (LRU)**. Nếu khách vừa bấm *Yêu thích* hay *Đặt tour*, bạn phải xé ngay tờ nháp cũ của khách đó (**Cache Invalidation theo tag ¦user:<id>¦**).\n' +
          '- **Chống Cache Stampede (Request Coalescing):** Tờ nháp vừa bị xé thì 10 bạn ùa vào hỏi cùng 1 bài toán. Thay vì giải lại 10 lần y hệt nhau, bạn bảo *"chờ 1 chút, tui đang giải cho bạn đầu tiên, xong tui photo cho cả 10 bạn luôn!"* (cả 10 chờ chung **1 Promise** duy nhất!).',
      },
      {
        type: 'text', title: '1. Pug (SSR) trong Travel Booking: Cú pháp an toàn & Locals',
        md: '- **Pug** bỏ dấu đóng thẻ `</div>`, dùng thụt lề cho gọn; tái dùng khung bằng ¦extends / block¦ và component nhỏ bằng **mixin** (như ¦product-item¦ thẻ tour và ¦box-breadcrumb¦).\n' +
          '- **An toàn XSS:** ¦#{biến}¦ tự động **escape HTML** (an toàn); ¦!{biến}¦ in HTML thô (chỉ dùng cho rich-text tin cậy).\n' +
          '- **¦app.locals¦ vs ¦res.locals¦:** ¦app.locals¦ dùng chung toàn app (¦pathAdmin¦); ¦res.locals¦ chỉ sống trong **1 request** (middleware auth gắn ¦res.locals.account¦, ¦role¦, ¦permission¦ để file Pug nào cũng đọc được).\n' +
          '- **SSR (Travel Booking) vs SPA/Next.js (CopyPro):** Pug SSR tải trang đầu nhanh, SEO tốt, đơn giản nhưng chuyển trang tải lại; CopyPro dùng Next.js + REST API tương tác mượt không tải lại nhưng cần quản lý state phía client.',
      },
      {
        type: 'example', title: '2. Gộp request tránh Cache Stampede (Request Coalescing)', lang: 'js', run: false,
        code: R`const inflight = new Map(); // lưu Promise đang chạy theo key

async function getOrCompute(key, loader) {
  const hit = lruCache.get(key);
  if (hit !== undefined) return { data: hit, status: 'HIT' };

  if (inflight.has(key)) {
    // Có người đang tính đúng key này → chờ ké cùng 1 Promise!
    return { data: await inflight.get(key), status: 'COALESCED' };
  }

  const promise = Promise.resolve().then(loader).finally(() => inflight.delete(key));
  inflight.set(key, promise);
  const data = await promise;
  lruCache.set(key, data);
  return { data, status: 'MISS' };
}`,
        note: 'Travel Booking trả header ¦X-Recommendation-Cache: HIT | MISS | COALESCED¦, xóa cache theo tag ¦user:<id> / tour:<id>¦ kèm bộ đếm ¦generation¦ để kết quả cũ không ghi đè cache mới. Header HTTP: đặt ¦Cache-Control: private, no-store¦ cho gợi ý cá nhân và ¦public, max-age=60..300¦ cho tour thịnh hành.',
      },
      {
        type: 'table', title: '3. Triển khai Vercel Serverless, Secrets & Logging an toàn',
        head: ['Chủ đề', 'Cách làm trong dự án', 'Lưu ý quan trọng'],
        rows: [
          ['**Vercel Serverless**', 'Travel Booking gom mọi route vào ¦api/index.js¦ qua ¦vercel.json¦ (¦maxDuration: 60s¦), bọc kết nối DB & nạp model vào **1 Promise dùng lại** giữa các lần chạy ấm.', 'Serverless có **cold start**, **không có ổ đĩa lâu dài** (nên ảnh để Cloudinary) và **không dùng chung RAM cache** (lên tải cao cần đổi sang **Redis**).'],
          ['**Secrets & .env**', 'Bí mật để trong biến môi trường nền tảng deploy; ¦.env¦ luôn ở ¦.gitignore¦.', '**Lỡ commit API key lên Git:** xóa lịch sử Git thôi **chưa đủ** — bắt buộc **thu hồi (revoke) và tạo key mới ngay**!'],
          ['**Logging**', '¦morgan¦ log request, ¦console.error¦ log lỗi; production nên dùng log JSON có cấu trúc kèm cảnh báo lỗi.', '**Cấm log** mật khẩu, JWT token, mã OTP hay thông tin thẻ thanh toán.'],
        ],
      },
      {
        type: 'table', title: '4. Git & Quy trình làm việc nhóm',
        head: ['Tình huống', 'Lệnh & Quy tắc chuẩn', 'Mẹo nhớ nhanh'],
        rows: [
          ['**Hằng ngày**', '¦status, add, commit, pull, push, switch, log, diff¦ — mỗi tính năng tách 1 nhánh riêng từ ¦main¦.', 'Nhánh ¦main¦ luôn phải ở trạng thái chạy được.'],
          ['**merge vs rebase**', '¦merge¦ tạo commit gộp giữ nguyên lịch sử; ¦rebase¦ dời commit lên đầu nhánh đích cho thẳng hàng.', '**Không bao giờ rebase** nhánh đã chia sẻ cho đồng đội!'],
          ['**Xử lý conflict**', 'Đọc cả 2 phía giữa ¦<<<<<<< ======= >>>>>>>¦, giữ đúng logic, xóa dấu đánh dấu, **chạy test lại** rồi commit.', 'Pull thường xuyên + chia PR nhỏ giúp ít đụng conflict.'],
          ['**Hoàn tác (Undo)**', '¦restore¦ (hủy sửa chưa commit) · ¦stash¦ (cất tạm) · ¦revert¦ (tạo commit đảo ngược an toàn) · ¦reset --hard¦ (xóa sạch, nguy hiểm).', 'Đã push lên nhánh chung → luôn dùng **¦git revert¦**.'],
          ['**PR & Commit đẹp**', 'Mở Pull Request để review code + CI chạy lint/test. Viết theo Conventional Commits (vd ¦fix: restore tour stock when ZaloPay fails¦).', 'Thú thật nhẹ nhàng nếu dự án sinh viên cũ có vài commit ngắn, giờ đã viết rõ ràng.'],
        ],
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Cache gợi ý trong Travel Booking hoạt động ra sao, và đưa lên nhiều server thì sao?',
        en: 'In Travel Booking, I use an LRU cache with a 20-minute TTL to avoid recomputing recommendations on every page load. I coalesce concurrent requests for the same key so ten simultaneous hits only compute once, and tag entries by user and tour id so new interactions invalidate stale results immediately. Since Vercel runs serverless instances that do not share memory, moving that cache to Redis would be my top improvement for real traffic.',
        vi: 'Ở Travel Booking, em dùng LRU cache có TTL 20 phút để không phải tính lại gợi ý mỗi lần tải trang. Em gộp các request đồng thời cùng key để 10 người vào cùng lúc chỉ tính 1 lần, và gắn tag theo userId/tourId để có tương tác mới là xóa cache cũ ngay. Vì Vercel serverless chạy nhiều instance không dùng chung RAM, chuyển cache này sang Redis là cải thiện ưu tiên hàng đầu cho traffic thật.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Nhầm ¦git revert¦ với ¦git reset¦:** ¦revert¦ an toàn cho nhánh chung vì tạo thêm commit mới đảo ngược; ¦reset¦ viết lại lịch sử.\n' +
          '- **Đặt ¦Cache-Control: public¦ cho dữ liệu cá nhân:** CDN có thể lưu nhầm dữ liệu người A trả cho người B — dữ liệu riêng tư bắt buộc ¦private, no-store¦.',
      },
    ],
    quiz: [
      {
        q: 'Trong Pug, cú pháp nào tự động escape ký tự HTML đặc biệt để phòng XSS?',
        options: ['!{userName}', '!= userName', '#{userName}', 'raw(userName)'],
        answer: 2,
        explain: '#{} tự escape HTML; còn !{} và != chèn HTML thô nên rất nguy hiểm nếu dùng cho dữ liệu người dùng nhập.',
      },
      {
        q: 'Kỹ thuật gộp các request đang chạy đồng thời cho cùng một cache key (request coalescing) giải quyết vấn đề gì?',
        options: [
          'Cache Stampede (nhiều request cùng lúc thấy MISS rồi ồ ạt tính toán/gọi DB giống nhau)',
          'Chống XSS trên trình duyệt',
          'Giảm dung lượng ảnh trên Cloudinary',
          'Thay thế TTL Index của MongoDB',
        ],
        answer: 0,
        explain: 'Khi cache vừa hết hạn, chỉ request đầu chạy phép tính còn các request cùng lúc chờ ké cùng 1 Promise.',
      },
      {
        q: 'Bạn lỡ commit file chứa `GEMINI_API_KEY` và đã push lên GitHub công khai. Bước quan trọng NHẤT phải làm ngay là gì?',
        options: [
          'Chạy git commit --amend rồi push đè',
          'Thêm .env vào .gitignore ở commit tiếp theo',
          'Thu hồi (revoke) ngay key bị lộ và tạo key mới (cùng với việc gỡ khỏi repo)',
          'Đổi tên file .env thành .env.local',
        ],
        answer: 2,
        explain: 'Một khi key đã lên remote, phải coi như đã bị lộ; xóa lịch sử Git không cứu được key cũ, bắt buộc phải revoke và xoay khóa mới.',
      },
      {
        q: 'Muốn hủy tác dụng của một commit đã push lên nhánh `main` chung của cả nhóm mà không viết lại lịch sử, bạn dùng lệnh nào?',
        options: ['git reset --hard HEAD~1', 'git revert <commit-hash>', 'git rebase -i', 'git stash drop'],
        answer: 1,
        explain: 'git revert tạo một commit mới đảo ngược thay đổi của commit cũ, giữ nguyên lịch sử an toàn cho đồng đội.',
      },
      {
        q: 'Header `Cache-Control` nào đúng cho endpoint trả về danh sách gợi ý cá nhân hóa theo người dùng đang đăng nhập?',
        options: ['public, max-age=3600', 'private, no-store', 'public, immutable', 'no-extension'],
        answer: 1,
        explain: 'Dữ liệu cá nhân không được phép để CDN hay proxy dùng chung lưu lại, nên đặt private, no-store.',
      },
    ],
    cards: [
      'cvt-pug-basics', 'cvt-pug-ssr-vs-spa', 'cvt-pug-locals', 'cvt-pug-progressive',
      'cvt-cache-basics', 'cvt-cache-lru', 'cvt-cache-invalidation', 'cvt-cache-http-cache',
      'cvt-deploy-vercel', 'cvt-deploy-secrets', 'cvt-deploy-logging-monitoring',
      'cvt-git-basics', 'cvt-git-merge-rebase', 'cvt-git-conflicts', 'cvt-git-pull-request',
      'cvt-git-commit-messages', 'cvt-git-undo', 'cvt-git-workflow',
    ],
    sources: [
      'https://pugjs.org/api/getting-started.html',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control',
      'https://vercel.com/docs/functions',
      'https://git-scm.com/docs',
    ],
  },

  // ================================================================ 8. cv-pay-ai
  {
    id: 'cv-pay-ai',
    part: 'cv-be',
    title: 'Thanh toán Online (VNPay/ZaloPay/HMAC) & Tích hợp AI/LLM (Quota, Fallback, Fine-tune)',
    minutes: 35,
    hook: 'Bài cuối của Phần Backend gom 2 tính năng ăn điểm nhất trong CV: Thanh toán online có chữ ký chống giả (cả 2 dự án) và Tích hợp nhiều AI + Fine-tune trên Vertex AI (CopyPro). Đọc bảng từ điển đầu bài trước cho mượt nha!',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Return URL vs IPN/Callback, HMAC, Timing Attack (timingSafeEqual), Idempotency, SaaS Quota, Token, System Instruction, Temperature, AbortController, Fine-tuning',
      'Hình dung dễ hiểu sự khác nhau giữa khách tự cầm biên lai (Return URL) với ngân hàng gọi báo ting-ting (IPN)',
      'Nắm 5 chốt chặn an toàn thanh toán và cách CopyPro kiểm soát chi phí AI theo token + multi-provider fallback',
      'Phân biệt Prompt Engineering với Fine-tuning và cách sửa đầu ra AI lỗi định dạng/dấu tiếng Việt',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Return URL**', 'Trang cổng thanh toán **đưa trình duyệt khách quay về** sau khi trả tiền (chỉ để hiển thị, khách có thể tắt tab)', 'VNPay & ZaloPay'],
          ['**IPN / Callback**', '**Máy chủ cổng thanh toán gọi thẳng máy chủ bạn** báo "đơn này trả tiền thật rồi" (nguồn xác nhận chính thức)', 'ZaloPay callback, VNPay IPN'],
          ['**HMAC**', 'Chữ ký tạo bằng cách băm dữ liệu trộn chung **khóa bí mật** → kẻ xấu sửa 1 số tiền là chữ ký lệch ngay', 'HMAC-SHA512 (VNPay), HMAC-SHA256 (ZaloPay)'],
          ['**timingSafeEqual**', 'So sánh 2 chữ ký luôn tốn **thời gian bằng nhau**, chống kẻ xấu đo mili-giây để đoán dần từng chữ', 'Kiểm chữ ký cả 2 dự án'],
          ['**Idempotent**', 'Gọi lại 2–3 lần vẫn cho **cùng 1 kết quả**, không cộng thêm gói hay xác nhận đơn 2 lần', 'Xử lý callback thanh toán gửi lặp'],
          ['**Token & Quota**', 'Đơn vị AI tính tiền theo chữ đầu vào + đầu ra; CopyPro quy **1.000 token = 1 đơn vị quota**', '¦UsageLog¦ & ¦billingService¦ CopyPro'],
          ['**System Instruction**', 'Lời dặn ngầm đặt vai trò & luật viết cho AI (khách không thấy)', '¦systemInstruction¦ Gemini / Template'],
          ['**Temperature**', 'Nút vặn **độ sáng tạo** của AI (thấp = nghiêm túc ổn định; cao = bay bổng; CopyPro để **0,75**)', '¦aiService.generateCopy()¦'],
          ['**AbortController**', 'Cái đồng hồ bấm giờ: gọi API AI quá lâu thì chủ động ngắt để không treo server', 'Timeout từng AI provider'],
          ['**Fine-tuning**', 'Dạy thêm model AI bằng tập cặp ví dụ mẫu (JSONL) để nhớ giọng thương hiệu thay vì viết lại prompt mãi', 'Fine-tuning Studio trên Vertex AI'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Biên lai giấy vs Tin nhắn ting-ting từ ngân hàng',
        md: '- **Thanh toán Online:** Bạn bán tour, khách trả tiền qua ngân hàng. Nếu khách chỉ giơ **ảnh chụp biên lai trên điện thoại (Return URL)** thì dễ bị chỉnh sửa hoặc khách đóng app trước khi đưa xem! An toàn nhất là chỉ giao hàng khi chính **ngân hàng nhắn tin ting-ting thẳng vào máy bạn (IPN/Callback)** kèm **chữ ký HMAC** khớp đúng số tiền, và nếu ngân hàng gửi lại tin nhắn đó lần 2 thì bạn nhớ *"đơn này giao rồi"* (**Idempotent**) để không giao 2 lần!\n' +
          '- **Gọi AI & Quota:** Gọi API AI giống dùng **điện theo công-tơ (Token)** chứ không phải trả trọn gói theo số lần bật công tắc. Nên CopyPro luôn xem gói khách có được bật thiết bị này không (**403**) và công-tơ còn đủ số điện không (**429**) **trước** khi gọi AI!',
      },
      {
        type: 'sodo', title: 'Sơ đồ Luồng Thanh toán An toàn (Return URL vs IPN)',
        w: 680, h: 300,
        groups: [grp(16, 20, 174, 260, 'fe'), grp(230, 20, 224, 260, 'be'), grp(492, 20, 172, 260, 'ext')],
        nodes: [
          box(30, 62, 146, 62, '1. Khách bấm Mua', ['Chọn gói / đặt tour']),
          box(30, 186, 146, 68, '4. Trang Return URL', ['Chỉ HIỂN THỊ cho khách', 'KHÔNG tin làm nguồn chốt']),
          box(246, 62, 192, 68, '2. Tạo đơn Pending', ['Tự tính tiền từ DB, ký HMAC', 'trả link chuyển hướng']),
          box(246, 186, 192, 74, '5. Chốt qua IPN/Callback', ['timingSafeEqual(HMAC)', 'khớp số tiền + Idempotent']),
          box(506, 118, 144, 78, '3. VNPay / ZaloPay', ['Thu tiền thật từ khách', 'ký kết quả gửi lại']),
        ],
        edges: [
          ar([[176, 93], [244, 93]]),
          ar([[438, 93], [504, 140]]),
          ar([[506, 172], [440, 223]]),
          ar([[506, 186], [178, 220]], { dashed: true }),
          ar([[176, 204], [244, 204]], { dashed: true }),
        ],
        texts: [
          hd(30, 40, 'Trình duyệt'),
          hd(246, 40, 'Backend của bạn'),
          hd(506, 40, 'Cổng thanh toán'),
          lbl(470, 212, 'IPN (chốt)', 'middle'),
          lbl(210, 232, 'Return URL', 'middle'),
        ],
      },
      {
        type: 'text', title: '1. Năm chốt chặn bảo mật Thanh toán & SaaS Billing (CopyPro)',
        md: '1. **Tự tính lại tiền từ DB:** không tin giá client gửi lên.\n' +
          '2. **Ký & kiểm HMAC:** VNPay dùng **HMAC-SHA512** (1 khóa, số tiền nhân 100); ZaloPay dùng **HMAC-SHA256** (¦key1¦ tạo đơn, ¦key2¦ kiểm callback).\n' +
          '3. **So bằng ¦crypto.timingSafeEqual¦:** so ¦===¦ dừng ngay ở ký tự khác đầu tiên (lộ thời gian); ¦timingSafeEqual¦ duyệt đủ mọi byte cùng thời gian (nhớ kiểm độ dài 2 Buffer bằng nhau trước).\n' +
          '4. **Đối chiếu số tiền, trạng thái & chủ sở hữu:** chữ ký đúng + đúng số tiền hóa đơn DB + đơn đang ¦pending¦.\n' +
          '5. **Idempotent:** đơn đã ¦paid¦ mà nhận callback lặp lại thì trả thành công ngay, không kích hoạt lần hai.\n\n' +
          '**Mô hình SaaS Billing (CopyPro):** tách rõ ¦Plan¦ (giá, model được dùng, hạn mức), ¦Subscription¦ (chu kỳ tháng/năm), ¦Payment¦ (hóa đơn có ¦invoiceNo¦ duy nhất). Mua lại gói đang dùng trả **409**. Hỗ trợ VNPay, ZaloPay, VietQR.',
      },
      {
        type: 'text', title: '2. Gọi API LLM, Kiểm soát Chi phí & Multi-provider Fallback (CopyPro)',
        md: '- **3 thành phần của 1 lần gọi AI:** ¦systemInstruction¦ (vai trò, luật định dạng), prompt người dùng (brief + loại bài + số phiên bản), và tham số (¦temperature: 0.75¦ sáng tạo vừa phải, ¦maxOutputTokens¦ chặn độ dài & chi phí).\n' +
          '- **Kiểm soát chi phí theo Token:** mỗi lần sinh bài ghi ¦totalTokens¦ vào ¦UsageLog¦ → quy thành **quota (1 đơn vị / 1.000 token, tối thiểu 1)** → kiểm 3 khung (tháng / 7 ngày / 5 giờ) trước khi gọi AI, vượt trả **429**, model ngoài gói trả **403**. Xong việc frontend invalidate billing để số quota cập nhật ngay.\n' +
          '- **Trừu tượng hóa đa nhà cung cấp (¦aiService.generateCopy¦):** bọc mọi nhà cung cấp (Gemini, Groq, OpenRouter, OpenAI, Vertex AI) sau 1 hàm chung và gắn timeout bằng **¦AbortController¦**:\n' +
          '  - Model thường hỏng hết provider → trả nội dung mẫu cục bộ (¦fallback¦) để UI vẫn hoạt động.\n' +
          '  - Model fine-tune / Vertex chỉ định rõ → bật ¦requireProviderSuccess¦, lỗi thì trả **502/503** chứ không đánh tráo model khác.',
      },
      {
        type: 'table', title: '3. Prompt Engineering vs Fine-tuning & Kiểm soát đầu ra AI',
        head: ['So sánh', 'Prompt Engineering / Template', 'Fine-tuning (Vertex AI)'],
        rows: [
          ['**Chi phí & tốc độ**', 'Rẻ, sửa câu chữ ăn ngay', 'Tốn thời gian & tiền train; cần ≥ 10 cặp dữ liệu sạch dạng JSONL'],
          ['**Khi nào chọn?**', 'Đổi yêu cầu liên tục, cần theo khuôn chung', 'Thương hiệu muốn AI thấm giọng viết riêng dùng lặp đi lặp lại'],
          ['**Trong CopyPro**', 'Bọc brief bằng ¦systemPrompt¦ của Template', 'Kiểm dataset → upload GCS (Google ADC) → chạy job Vertex AI (Gemini & Llama/Qwen) → promote vào ¦FineTunedModel¦'],
        ],
        note: '**Sửa đầu ra AI lỗi:** đầu ra AI đôi khi thiếu số phiên bản hoặc lỗi dấu tiếng Việt (nhất là endpoint Llama fine-tune). CopyPro chạy ¦cleanProviderOutput()¦ và phát hiện dấu tiếng Việt hỏng thì nhờ Gemini sửa lại 1 lượt; ở giao diện luôn render markdown an toàn.',
      },
      {
        type: 'example', title: '4. Code timingSafeEqual & AbortController timeout', lang: 'js', run: false,
        code: R`const crypto = require('crypto');

// 1. So chữ ký HMAC an toàn về thời gian (chống timing attack)
function verifySignature(expectedHex, receivedHex) {
  const a = Buffer.from(String(expectedHex || ''), 'utf8');
  const b = Buffer.from(String(receivedHex || ''), 'utf8');
  if (a.length !== b.length) return false; // bắt buộc cùng độ dài
  return crypto.timingSafeEqual(a, b);
}

// 2. Gọi API AI có timeout bằng AbortController để không treo server
async function callProvider(url, body, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', body: JSON.stringify(body), signal: controller.signal });
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}`,
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Làm sao thanh toán không bị giả mạo và gọi AI không bị cháy chi phí?',
        en: 'For payments, I calculate totals on the server, sign requests with HMAC, and confirm orders only after verifying the callback signature with crypto.timingSafeEqual, checking the amount, and keeping the handler idempotent against duplicate retries. For AI cost control, CopyPro checks the user plan and token-based quota across three time windows before calling any model, puts AbortController timeouts on every provider call, and records totalTokens in UsageLog.',
        vi: 'Về thanh toán, em luôn tính tiền ở server, ký HMAC, và chỉ chốt đơn sau khi kiểm chữ ký callback bằng crypto.timingSafeEqual, khớp số tiền và đảm bảo idempotent để callback lặp không cộng 2 lần. Về chi phí AI, CopyPro kiểm gói và hạn mức quota theo token trên 3 khung thời gian trước khi gọi model, đặt timeout bằng AbortController cho mỗi lần gọi provider và lưu totalTokens vào UsageLog.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Dùng ¦===¦ so chữ ký HMAC:** nhớ giải thích timing attack và ¦crypto.timingSafeEqual¦.\n' +
          '- **Trung thực về danh sách model CopyPro:** OpenAI chỉ chạy khi có ¦OPENAI_API_KEY¦; trong cấu hình dự phòng, các tên model được ánh xạ sang Gemini/Groq, và cuối tháng 10 đã gỡ các model miễn phí bị nhà cung cấp ngừng hỗ trợ.',
      },
    ],
    quiz: [
      {
        q: 'Vì sao khi so sánh chữ ký HMAC từ VNPay/ZaloPay nên dùng `crypto.timingSafeEqual` thay vì toán tử `===`?',
        options: [
          'Vì === không so sánh được chuỗi hex',
          'Vì === dừng ở ký tự khác đầu tiên nên có thể bị đo thời gian để đoán dần chữ ký (timing attack)',
          'Vì timingSafeEqual tự tính luôn mã băm SHA-512',
          'Vì timingSafeEqual không cần 2 buffer cùng độ dài',
        ],
        answer: 1,
        explain: 'timingSafeEqual luôn duyệt đủ mọi byte với thời gian hằng định, tránh rò rỉ thông tin qua thời gian phản hồi.',
      },
      {
        q: 'Nếu ZaloPay gửi callback thanh toán thành công 2 lần cho cùng một đơn hàng do mạng chập chờn, backend cần xử lý thế nào?',
        options: [
          'Cộng thêm 1 tháng sử dụng nữa cho khách',
          'Trả lỗi 500 ở lần thứ hai',
          'Kiểm thấy đơn đã ở trạng thái "paid" thì trả thành công ngay, không cộng lại gói hay gửi thông báo lần 2 (idempotent)',
          'Hủy đơn hàng để khách trả lại từ đầu',
        ],
        answer: 2,
        explain: 'Callback thanh toán bắt buộc phải idempotent để việc gọi lặp không tạo tác dụng phụ lặp lại.',
      },
      {
        q: 'Tham số `temperature` khi gọi API LLM điều khiển điều gì?',
        options: [
          'Tốc độ mạng khi gọi API',
          'Độ ngẫu nhiên / sáng tạo của câu chữ đầu ra (thấp thì ổn định, cao thì đa dạng hơn)',
          'Số tiền tối đa được phép tiêu',
          'Số lượng ví dụ cần để fine-tune',
        ],
        answer: 1,
        explain: 'CopyPro đặt temperature khoảng 0,75 để bài quảng cáo đa dạng, tự nhiên mà không bị lan man.',
      },
      {
        q: 'Trong CopyPro, nếu người dùng chỉ định dùng một model đã fine-tune trên Vertex AI nhưng nhà cung cấp đó đang lỗi, hệ thống nên làm gì?',
        options: [
          'Âm thầm đổi sang model khác mà không báo để người dùng tưởng là model fine-tune viết',
          'Báo lỗi (502/503) rõ ràng vì người dùng yêu cầu đúng model fine-tune đó',
          'Trừ gấp đôi quota của người dùng',
          'Tự động chạy lại job fine-tune mới',
        ],
        answer: 1,
        explain: 'Với model fine-tune chỉ định rõ, CopyPro bật requireProviderSuccess để báo lỗi minh bạch thay vì trả bài giả từ model khác.',
      },
      {
        q: 'Điểm khác nhau cốt lõi giữa Prompt Engineering (Template) và Fine-tuning là gì?',
        options: [
          'Prompt Engineering gửi hướng dẫn/ví dụ trong mỗi lần gọi (nhanh, rẻ); Fine-tuning huấn luyện lại trọng số model trên tập ví dụ để giữ giọng văn nhất quán lâu dài',
          'Fine-tuning miễn phí còn Prompt Engineering tốn tiền thuê GPU',
          'Prompt Engineering chỉ dùng được cho tiếng Anh',
          'Hai khái niệm hoàn toàn giống nhau',
        ],
        answer: 0,
        explain: 'Luôn thử Prompt Engineering trước; chỉ Fine-tune khi cần giọng văn/định dạng đặc thù lặp lại ổn định và có sẵn dữ liệu sạch.',
      },
    ],
    cards: [
      'cvt-pay-flow', 'cvt-pay-hmac', 'cvt-pay-timing-safe', 'cvt-pay-idempotency', 'cvt-pay-amount-checks', 'cvt-pay-saas-billing',
      'cvt-ai-llm-basics', 'cvt-ai-provider-abstraction', 'cvt-ai-timeouts-failures', 'cvt-ai-tokens-cost',
      'cvt-ai-prompt-engineering', 'cvt-ai-fine-tuning', 'cvt-ai-output-quality',
    ],
    sources: [
      'https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b',
      'https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html',
      'https://docs.zalopay.vn/v2/general/overview.html',
      'https://ai.google.dev/gemini-api/docs/tokens',
      'https://cloud.google.com/vertex-ai/generative-ai/docs/models/gemini-use-supervised-tuning',
    ],
  },
];
