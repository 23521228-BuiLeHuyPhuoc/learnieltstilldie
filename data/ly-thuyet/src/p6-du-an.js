/* Phần 6 · Dự án trong CV (8/12/2026): 3 bài, mỗi bài một dự án, phủ 36 thẻ dự án track cv.
   Nguồn: Travel Booking = mã nguồn thật (E:\baitap\backendnodejs\project1, khớp GitHub);
          CopyPro = origin/main mới nhất của repo NT114.Q21-Web-Copy-Writing;
          AIPOWER = báo cáo thực tập (không có code; không chép thông tin nội bộ của khách hàng).
   Chữ ¦ = dấu ` (đổi khi dựng). Câu tiếng Anh mức B1–B2: câu ngắn, mỗi câu một ý. */
'use strict';
const R = String.raw;
// Sơ đồ sodo (khối + mũi tên, tọa độ trong khung w×h; xem server/ly-thuyet.js):
// box = ô có tiêu đề + dòng "để làm gì", grp = khung lớn, ar = mũi tên qua các điểm, lbl/hd = nhãn thường/đậm.
const box = (x, y, w, h, title, lines, opt) => Object.assign({ x, y, w, h, title, lines }, opt || {});
const grp = (x, y, w, h, tone) => ({ x, y, w, h, tone });
const ar = (pts, opt) => Object.assign({ pts }, opt || {});
const lbl = (x, y, t, anchor) => (anchor ? { x, y, t, anchor } : { x, y, t });
const hd = (x, y, t, anchor) => Object.assign(lbl(x, y, t, anchor), { bold: true });
const MINE = { mine: true };
const DASH = { dashed: true };

module.exports = [
  // ---------------------------------------------------------------- 34. du-an-travel
  {
    id: 'du-an-travel',
    part: 'du-an',
    title: 'Dự án 1 · Travel Booking: web đặt tour và gợi ý tour thông minh',
    minutes: 40,
    hook: 'Câu "Kể về một dự án của bạn" gần như chắc chắn xuất hiện. Bài này giúp bạn vẽ lại cả hệ thống Travel Booking trong đầu: ai dùng, request đi qua những lớp nào, dữ liệu nằm ở đâu, gọi dịch vụ ngoài nào. Sau đó là các câu hay bị hỏi về web bán hàng: chống bán trùng chỗ, kiểm tra thanh toán, phân quyền, hệ gợi ý.',
    goals: [
      'Nói được dự án giải quyết vấn đề gì và ai dùng, gói gọn trong 30 giây',
      'Vẽ lại sơ đồ kiến trúc: giao diện Pug, backend Express theo MVC, MongoDB, VNPay/ZaloPay, Cloudinary, Nodemailer, chạy trên Vercel',
      'Kể 4 luồng chính: một request MVC, đăng nhập + phân quyền, giỏ hàng → thanh toán, gợi ý tour lai',
      'Trả lời các câu hay hỏi: chống bán quá chỗ, vì sao không tin giá client gửi, kiểm tra callback thanh toán, gợi ý cho người dùng mới',
    ],
    sections: [
      {
        type: 'text', title: 'Dự án này để làm gì?',
        md: 'Travel Booking (trên web đặt tên là **TourEx**) là website **đặt tour du lịch**, bạn tự làm một mình và đã đưa lên chạy thật trên Vercel. Web có hai khu:\n\n' +
          '- **Khu khách hàng**: tìm tour theo điểm đi, điểm đến, ngày, số khách, khoảng giá; xem chi tiết; thêm giỏ hàng; áp voucher; đặt tour; thanh toán online qua **VNPay** hoặc **ZaloPay**; đánh giá, yêu thích, nhận thông báo.\n' +
          '- **Khu quản trị** (đường dẫn ¦/admin¦): quản lý tour, danh mục, đơn hàng, voucher, bài viết, tài khoản, **phân quyền theo vai trò** và dashboard.\n\n' +
          'Điểm làm dự án khác một web bán hàng bình thường là **hệ gợi ý tour cá nhân hóa**: web ghi lại người dùng xem gì, lưu gì, thêm giỏ gì, mua gì, rồi gợi ý tour hợp sở thích họ.',
      },
      {
        type: 'table', title: 'Từ điển nhanh trước khi xem sơ đồ Travel Booking',
        head: ['Chữ tiếng Anh', 'Nói tiếng Việt dễ hiểu', 'Vai trò trong Travel Booking'],
        rows: [
          ['**MVC + SSR (Pug)**', 'Server đổ dữ liệu từ DB vào khuôn `.pug` thành trang HTML xong mới gửi cho khách', 'Trang tải nhanh, tốt cho SEO tour'],
          ['**JWT + Cookie HttpOnly**', 'Tấm vé đăng nhập có dấu mộc, cất trong phong bì khóa kín JS không đọc trộm được', 'Đăng nhập khách (¦tokenUser¦) & admin (¦token¦)'],
          ['**RBAC**', 'Phân quyền theo vai trò (Người → Vai trò → Quyền) lưu trong DB', '¦authorizeByPath¦ chặn ở trang ¦/admin¦'],
          ['**Atomic Update (`$inc`)**', 'Gộp kiểm còn chỗ + trừ chỗ vào **1 lệnh duy nhất** không ai chen ngang được', 'Chống 2 khách đặt cùng ghế cuối'],
          ['**HMAC & Idempotent**', 'Chữ ký trộn khóa bí mật chống sửa kết quả tiền; gọi lặp 2 lần không cộng đơn 2 lần', 'Xác thực thanh toán VNPay / ZaloPay'],
          ['**Hybrid Recommendation**', 'Trộn nhiều cách gợi ý: giống nội dung + người cùng gu (ALS) + phổ biến + TF.js xếp lại', 'Gợi ý tour hợp gu từng khách'],
        ],
      },
      {
        type: 'say', title: 'Giới thiệu dự án trong 30 giây',
        en: 'Travel Booking is a tour booking website that I built by myself. It has a customer site and an admin site. Customers can search for tours, add them to a cart, book, and pay online with VNPay or ZaloPay. Admins manage tours, orders, vouchers and staff permissions. The special part is a hybrid recommendation engine. It learns from what users view, save and buy, and then suggests tours they may like. I used Node.js, Express, Pug and MongoDB, and I deployed it on Vercel.',
        vi: 'Travel Booking là website đặt tour du lịch tôi tự làm. Web có trang khách hàng và trang quản trị. Khách tìm tour, thêm vào giỏ, đặt và thanh toán online bằng VNPay hoặc ZaloPay. Admin quản lý tour, đơn hàng, voucher và quyền của nhân viên. Phần đặc biệt là hệ gợi ý lai: nó học từ những gì người dùng xem, lưu và mua, rồi gợi ý tour họ có thể thích. Tôi dùng Node.js, Express, Pug và MongoDB, triển khai trên Vercel.',
      },
      {
        type: 'sodo', title: 'Sơ đồ kiến trúc Travel Booking (MVC đầy đủ)',
        w: 680, h: 1068,
        groups: [grp(20, 100, 640, 112, 'fe'), grp(20, 256, 440, 276, 'be'), grp(20, 572, 460, 476, 'be'), grp(490, 404, 186, 644, 'ext')],
        nodes: [
          box(30, 20, 200, 52, 'Khách hàng · Admin', ['dùng web qua trình duyệt']),
          box(40, 120, 180, 72, 'Trang HTML (Pug)', ['Trang khách và /admin;', 'TF.js xếp lại gợi ý']),
          box(250, 120, 180, 72, 'behavior-tracker.js', ['Gom lượt xem, cuộn, bấm;', 'cứ 30 giây gửi 1 lô']),
          box(40, 304, 180, 88, 'View (V) · Pug', ['res.render đổ dữ liệu vào', 'file .pug thành HTML']),
          box(250, 304, 180, 88, 'Middleware chung', ['cookie, session + flash;', 'request đầu: nối MongoDB,', 'nạp mô hình gợi ý']),
          box(40, 424, 180, 88, 'Controller (C)', ['Tour, tìm kiếm, giỏ, đơn,', 'voucher, trang admin']),
          box(250, 424, 180, 88, 'Route + kiểm tra', ['Nhánh khách / và /admin;', 'JWT cookie, Joi; admin', 'kiểm quyền theo URL']),
          box(508, 440, 160, 64, 'Cloudinary', ['Lưu ảnh tour, bài viết;', 'trả về link ảnh']),
          box(66, 612, 160, 64, 'Helper đơn, voucher', ['Hủy đơn, hoàn chỗ;', 'kiểm và tính voucher']),
          box(66, 700, 160, 64, 'Model (M) · Mongoose', ['Tour, Order, User,', 'Role, Permission…']),
          box(508, 700, 160, 64, 'MongoDB', ['tours, orders, users,', 'user-interactions…'], { tone: 'data' }),
          box(66, 788, 160, 64, 'Hệ gợi ý lai', ['Content-based + ALS,', 'trộn điểm, cache LRU']),
          box(508, 876, 160, 64, 'VNPay · ZaloPay', ['Thu tiền đặt tour;', 'trả kết quả về server']),
          box(66, 964, 160, 64, 'mail.helper', ['Ghép mail OTP quên', 'mật khẩu, mail liên hệ']),
          box(508, 964, 160, 64, 'Nodemailer (SMTP)', ['Gửi mail thật tới', 'hộp thư người dùng']),
        ],
        edges: [
          ar([[130, 72], [130, 118]]),
          ar([[220, 156], [248, 156]]),
          ar([[200, 192], [200, 232], [300, 232], [300, 302]]),
          ar([[380, 192], [380, 302]]),
          ar([[100, 304], [100, 194]]),
          ar([[340, 392], [340, 422]]),
          ar([[250, 468], [222, 468]]),
          ar([[130, 424], [130, 394]]),
          ar([[430, 470], [506, 470]]),
          ar([[130, 512], [130, 552], [40, 552], [40, 996]], { arrow: 'none' }),
          ar([[40, 644], [64, 644]]),
          ar([[40, 732], [64, 732]]),
          ar([[40, 820], [64, 820]]),
          ar([[40, 908], [506, 908]], { arrow: 'both' }),
          ar([[40, 996], [64, 996]]),
          ar([[146, 676], [146, 698]]),
          ar([[146, 788], [146, 766]]),
          ar([[226, 732], [506, 732]]),
          ar([[226, 996], [506, 996]]),
        ],
        texts: [
          hd(644, 138, 'Trình duyệt', 'end'), lbl(644, 158, 'nhận HTML server dựng sẵn', 'end'), lbl(644, 176, 'Tailwind + DaisyUI · TF.js', 'end'),
          lbl(108, 222, 'HTML trả về'), lbl(250, 220, 'HTTP request', 'middle'), lbl(390, 250, 'lô sự kiện'),
          hd(200, 278, 'Backend · Express 5', 'middle'), lbl(200, 296, 'MVC đầy đủ, chạy trên Vercel', 'middle'),
          lbl(140, 408, 'res.render(dữ liệu)'), lbl(468, 458, 'Multer', 'middle'),
          hd(583, 424, 'Dịch vụ bên ngoài', 'middle'),
          lbl(150, 552, 'Controller gọi model, helper…'),
          hd(250, 592, 'Model · helper · hệ gợi ý', 'middle'),
          lbl(156, 688, 'trừ/hoàn chỗ'), lbl(156, 776, 'đọc tương tác'),
          lbl(366, 720, 'đọc/ghi', 'middle'), lbl(270, 896, 'order.controller: ký HMAC · nhận kết quả', 'middle'), lbl(366, 984, 'gửi OTP, mail liên hệ', 'middle'),
        ],
        md: 'Đọc theo **vòng MVC**: request đi xuống bên phải (middleware → route → controller), HTML đi lên bên trái (controller → **View** Pug → trình duyệt). Controller gọi **Model** (schema Mongoose) để đọc ghi MongoDB, gọi helper và hệ gợi ý, và tự ký HMAC khi tạo giao dịch VNPay/ZaloPay. Ảnh upload đi qua Multer ngay ở route nên lên thẳng Cloudinary. Cả app chạy như **một serverless function trên Vercel** (¦api/index.js¦), vì vậy request đầu tiên mới mở kết nối MongoDB và nạp mô hình gợi ý.',
      },
      {
        type: 'table', title: 'Công nghệ, dùng để làm gì, vì sao chọn',
        head: ['Công nghệ', 'Dùng để làm gì', 'Vì sao chọn'],
        rows: [
          ['**Node.js + Express**', 'Server, định tuyến, chuỗi middleware', 'Nhẹ, dùng JavaScript ở cả hai đầu, middleware dễ ghép thành các bước kiểm tra nối tiếp'],
          ['**Pug** (SSR)', 'Dựng trang HTML ngay trên server', 'Trang tải về đã có nội dung, tốt cho SEO trang tour, không phải làm thêm một app React riêng'],
          ['**MongoDB + Mongoose**', 'Lưu tour, user, đơn, voucher, tương tác', 'Tour có nhiều điểm khởi hành và lịch trình lồng nhau, hợp kiểu document; Mongoose cho schema, validate, index'],
          ['**JWT trong cookie HttpOnly + bcrypt**', 'Đăng nhập khách và admin', 'Script trên trang không đọc được cookie HttpOnly; bcrypt băm mật khẩu có salt'],
          ['**express-session + flash**', 'Thông báo hiện một lần sau khi chuyển trang', 'Ví dụ hiện "Đặt tour thành công" sau khi redirect'],
          ['**Joi**', 'Kiểm dữ liệu gửi lên', 'Chặn dữ liệu sai trước khi vào controller'],
          ['**Multer + Cloudinary**', 'Upload ảnh', 'Serverless trên Vercel không giữ file trên ổ đĩa, nên ảnh phải nằm ở dịch vụ ngoài'],
          ['**VNPay, ZaloPay**', 'Thanh toán online', 'Hai cổng phổ biến ở Việt Nam, có môi trường sandbox để thử'],
          ['**TensorFlow.js**', 'Xếp lại gợi ý trên trình duyệt', 'Chấm điểm ngay trên máy theo ngữ cảnh phiên; không tải được thì tự quay về bộ chấm bằng JS'],
          ['**Tailwind + DaisyUI**', 'Giao diện', 'Viết CSS nhanh bằng class có sẵn'],
          ['**Vercel**', 'Triển khai', 'Đẩy code là chạy, có sẵn HTTPS'],
        ],
      },
      {
        type: 'flow', title: 'Luồng 1 · Một request đi qua MVC (khách xem chi tiết tour)',
        nodes: [
          { h: 'Trình duyệt gửi GET /tour/detail/:slug', who: 'Trình duyệt', md: 'Khách bấm vào một tour trong danh sách.' },
          { h: 'Express chọn nhánh router', who: 'Express', md: 'Đường dẫn không bắt đầu bằng ¦/admin¦ nên đi vào router phía khách.' },
          { h: 'Middleware chung chạy trước', who: 'Middleware', md: 'Đọc cookie để biết ai đang xem (không bắt buộc đăng nhập), nạp thông tin website và cây danh mục, gắn bộ ghi lượt xem.' },
          { h: 'Controller lấy dữ liệu', who: 'Controller + Mongoose', md: 'Tìm tour theo slug, dựng breadcrumb danh mục, lấy đánh giá đã duyệt, tính điểm sao trung bình, xem tour đã được yêu thích chưa.' },
          { h: 'Render Pug thành HTML', who: 'View (Pug)', md: '¦res.render¦ đổ dữ liệu vào template rồi trả HTML cho trình duyệt. Slug không tồn tại thì chuyển về trang chủ.' },
        ],
        md: 'Nhớ MVC theo dự án: **Model** = schema Mongoose (Tour, Order…), **View** = file Pug, **Controller** = hàm xử lý. Route chỉ chỉ đường, không chứa nghiệp vụ.',
      },
      {
        type: 'flow', title: 'Luồng 2 · Đăng nhập và phân quyền trang admin',
        nodes: [
          { h: 'Gửi email + mật khẩu', who: 'Middleware Joi', md: 'Joi kiểm định dạng trước khi vào controller.' },
          { h: 'Kiểm tài khoản', who: 'Controller + MongoDB', md: 'Tìm tài khoản đang hoạt động, chưa bị xóa mềm, rồi so mật khẩu bằng ¦bcrypt.compare¦.' },
          { h: 'Ký JWT, gửi trong cookie HttpOnly', who: 'Express', md: 'Khách nhận cookie ¦tokenUser¦ (SameSite lax). Admin nhận cookie ¦token¦ (SameSite strict), trong JWT có thêm ¦purpose: "admin-session"¦.' },
          { h: 'Mỗi request admin: verifyToken', who: 'Middleware', md: 'Giải mã cookie, kiểm đúng purpose, nạp tài khoản admin và danh sách quyền từ bảng Role.' },
          { h: 'authorizeByPath kiểm quyền', who: 'Middleware', md: 'So URL và method với bảng Permission, chọn luật cụ thể nhất. Thiếu quyền thì trả 403: dạng JSON nếu là API, trang lỗi 403 nếu là trang HTML.' },
        ],
        md: 'Đây là **phân quyền động**: quyền lưu trong database (Role, Permission) nên chủ web thêm vai trò mới mà không phải sửa code.',
      },
      {
        type: 'flow', title: 'Luồng 3 · Từ giỏ hàng tới thanh toán',
        nodes: [
          { h: 'Thêm tour vào giỏ', who: 'Controller', md: 'Phải đăng nhập (¦requireAuth¦). Server kiểm id tour, điểm khởi hành hợp lệ và số chỗ không vượt chỗ còn. Giỏ lưu ngay trong document User.' },
          { h: 'Áp voucher', who: 'Helper voucher', md: 'Kiểm điều kiện áp dụng và tính mức giảm dự kiến.' },
          { h: 'Tạo đơn: tính lại tiền', who: 'Controller', md: 'Tính lại tổng tiền từ **giá trong database**, không dùng giá trình duyệt gửi lên.' },
          { h: 'Giữ chỗ nguyên tử', who: 'MongoDB', md: '¦findOneAndUpdate¦ với điều kiện "còn đủ chỗ" (¦$gte¦) và ¦$inc¦ trừ chỗ trong cùng một lệnh. Voucher cũng khóa kiểu này. Rồi tạo Order trạng thái chưa thanh toán. Lỗi giữa chừng thì rollback: hoàn chỗ, hoàn voucher, xóa đơn dở.' },
          { h: 'Chuyển sang cổng thanh toán', who: 'Express → VNPay / ZaloPay', md: 'VNPay: sắp xếp tham số, ký **HMAC-SHA512**, tạo URL chuyển hướng. ZaloPay: ký **HMAC-SHA256** bằng key1, gọi API lấy ¦order_url¦.' },
          { h: 'Nhận kết quả và kiểm chữ ký', who: 'Express', md: 'VNPay chuyển trình duyệt về return URL. Máy chủ ZaloPay gọi callback POST. Server tự tính lại chữ ký, so bằng ¦crypto.timingSafeEqual¦, đối chiếu số tiền.' },
          { h: 'Cập nhật đơn', who: 'Controller + MongoDB', md: 'Thành công thì đơn thành đã thanh toán + đã xác nhận. Đơn đã thanh toán rồi thì trả thành công luôn, không làm lại (**idempotent**). Thất bại thì hủy đơn, hoàn chỗ và voucher.' },
        ],
      },
      {
        type: 'flow', title: 'Luồng 4 · Hệ gợi ý tour lai (hybrid)',
        nodes: [
          { h: 'Ghi hành vi người dùng (2 lớp)', who: 'Trình duyệt + Middleware', md: 'Trình duyệt gom sự kiện, cứ 30 giây hoặc đủ 40 sự kiện thì gửi một lô, rời trang thì dùng ¦sendBeacon¦. Server bắt sự kiện ¦finish¦ của request xem tour, tìm kiếm, thêm giỏ để ghi mà không làm chậm phản hồi. Ghi bằng ¦bulkWrite¦ + upsert theo ¦clientEventId¦ để không ghi trùng.' },
          { h: 'Biến tour thành vector số', who: 'Feature extractor', md: 'Danh mục (one-hot), giá, thời lượng, phương tiện, mùa khởi hành, điểm và số lượt đánh giá, đều chuẩn hóa.' },
          { h: 'Gợi ý theo nội dung (content-based)', who: 'Backend', md: 'Dựng hồ sơ sở thích theo trọng số hành vi: xem 1, yêu thích 2, thêm giỏ 3, mua 5. So với từng tour bằng **cosine similarity**.' },
          { h: 'Lọc cộng tác bằng ALS', who: 'Backend', md: 'Gom thành ma trận thưa người dùng × tour, phân rã ma trận bằng **ALS** viết bằng JavaScript thuần, đoán điểm cho tour người dùng chưa xem.' },
          { h: 'Trộn điểm với trọng số động', who: 'Hybrid engine', md: 'Trọng số đổi theo số tương tác: khách ẩn danh, người mới, người đang hoạt động, từ 20 tương tác trở lên. Trộn 4 nguồn: sở thích, nội dung, cộng tác, độ phổ biến.' },
          { h: 'Cache và train lại', who: 'Backend', md: 'Cache LRU sống 20 phút, xóa theo nhãn user/tour khi có tương tác mới. Mô hình tự train lại mỗi 6 giờ hoặc khi đủ tương tác mới.' },
          { h: 'Xếp lại trên trình duyệt', who: 'TensorFlow.js', md: 'Chấm lại theo giờ trong ngày, thiết bị, loại tour vừa xem. Không có TF.js thì dùng bộ chấm bằng JS.' },
        ],
      },
      {
        type: 'table', title: 'Dữ liệu chính trong MongoDB',
        head: ['Collection', 'Lưu gì', 'Điểm thiết kế đáng nói'],
        rows: [
          ['**tours**', 'Thông tin tour, giá, các điểm khởi hành và số chỗ còn', 'Số chỗ trừ bằng ¦$inc¦ có điều kiện để không bán quá'],
          ['**users**', 'Tài khoản khách, giỏ hàng nằm ngay trong user', 'Giỏ nhúng trong user nên đọc một lần là có'],
          ['**orders**', 'Danh sách mục đã đặt, tạm tính, giảm giá, tổng tiền, trạng thái', 'Lưu giá lúc đặt vào đơn, sau này tour đổi giá thì đơn cũ không sai'],
          ['**vouchers**, **user-vouchers**', 'Mã giảm giá và mã đã cấp cho từng người', 'Lượt dùng chỉ tăng khi còn dưới giới hạn, khóa nguyên tử'],
          ['**roles**, **permissions**', 'Vai trò và quyền theo đường dẫn + method', 'Phân quyền động, không viết cứng trong code'],
          ['**user-interactions**', 'Lượt xem, yêu thích, thêm giỏ, mua', 'Index ghép ¦{userId, tourId, type}¦ và index unique cho ¦clientEventId¦ để chống ghi trùng'],
          ['**forgot-password-users**', 'Mã OTP quên mật khẩu (đã băm)', 'TTL index: MongoDB tự xóa khi hết hạn'],
        ],
      },
      {
        type: 'say', title: 'Hỏi: Hai người cùng đặt chỗ cuối cùng một lúc thì sao?',
        en: 'I never read the seat count first and then write it later, because two requests can read the same number. Instead, I use one atomic update. The query says: find this tour only if it still has enough seats, and reduce the seats in the same step. If no document matches, the seats are gone, so I stop the order. If a later step fails, I give the seats and the voucher back.',
        vi: 'Tôi không đọc số chỗ trước rồi mới ghi sau, vì hai request có thể đọc cùng một con số. Thay vào đó tôi dùng một lệnh cập nhật nguyên tử: chỉ tìm thấy tour nếu còn đủ chỗ, và trừ chỗ ngay trong cùng bước đó. Không khớp document nào nghĩa là hết chỗ, tôi dừng đơn. Bước sau mà lỗi thì tôi hoàn lại chỗ và voucher.',
      },
      {
        type: 'say', title: 'Hỏi: Vì sao không tin giá do trình duyệt gửi lên?',
        en: 'Anything from the browser can be changed. A user can open the developer tools and send a lower price. So the server only takes the tour id, the departure point and the number of people. Then it reads the real price from the database and calculates the total again, including the voucher.',
        vi: 'Mọi thứ từ trình duyệt đều sửa được. Người dùng có thể mở công cụ lập trình và gửi giá thấp hơn. Nên server chỉ nhận id tour, điểm khởi hành và số người, rồi tự đọc giá thật trong database và tính lại tổng tiền, kể cả phần voucher.',
      },
      {
        type: 'say', title: 'Hỏi: Làm sao biết kết quả thanh toán gửi về là thật?',
        en: 'Each payment gateway signs its result with a secret key. My server calculates the signature again with the same key and compares the two values. I use a timing-safe compare, so attackers cannot guess the signature from response time. I also check the amount and the order status. If the signature is wrong, I reject the request.',
        vi: 'Cổng thanh toán ký kết quả bằng một khóa bí mật. Server của tôi tính lại chữ ký bằng cùng khóa đó rồi so hai giá trị. Tôi dùng phép so an toàn về thời gian để kẻ xấu không đoán được chữ ký qua thời gian phản hồi. Tôi cũng kiểm số tiền và trạng thái đơn. Chữ ký sai thì từ chối.',
      },
      {
        type: 'say', title: 'Hỏi: Callback thanh toán gửi về hai lần thì sao?',
        en: 'The handler is idempotent. Before I update an order, I check its status. If it is already paid, I just return success and do nothing else. So a second callback cannot confirm the order twice or send two notifications.',
        vi: 'Hàm xử lý có tính idempotent. Trước khi cập nhật đơn, tôi kiểm trạng thái. Đơn đã thanh toán rồi thì chỉ trả thành công, không làm gì thêm. Nên callback lần hai không xác nhận đơn hai lần hay gửi hai thông báo.',
      },
      {
        type: 'say', title: 'Hỏi: Vì sao để JWT trong cookie HttpOnly mà không để localStorage?',
        en: 'JavaScript on the page cannot read an HttpOnly cookie. So if there is an XSS bug, the attacker cannot simply steal the token. The trade-off is that the browser sends cookies automatically, so CSRF becomes a risk. SameSite helps here: I use lax for customers and strict for the admin cookie.',
        vi: 'Script trên trang không đọc được cookie HttpOnly. Nên nếu có lỗi XSS, kẻ tấn công không lấy trộm token dễ dàng. Đổi lại, trình duyệt tự gửi cookie nên phải để ý CSRF. SameSite giúp phần này: tôi đặt lax cho khách và strict cho cookie admin.',
      },
      {
        type: 'say', title: 'Hỏi: Người dùng mới chưa có lịch sử thì gợi ý thế nào? (cold start)',
        en: 'The hybrid engine changes its weights by user activity. A guest or a new user has little history, so popular tours and content similarity get more weight. When a user has more interactions, collaborative filtering gets more weight, because now there is enough data to compare them with similar users.',
        vi: 'Bộ máy lai đổi trọng số theo mức hoạt động. Khách hoặc người mới có ít lịch sử nên tour phổ biến và độ giống nội dung được ưu tiên. Khi người dùng có nhiều tương tác hơn, lọc cộng tác được tăng trọng số, vì lúc đó đã đủ dữ liệu để so họ với những người giống họ.',
      },
      {
        type: 'say', title: 'Hỏi: Vì sao chọn MongoDB mà không dùng SQL?',
        en: 'A tour has nested data, like many departure points and a long schedule, so a document model fits well. The schema was also changing a lot while I built the project. But orders and payments need safe updates. MongoDB updates one document atomically, so I used conditional updates with a manual rollback. In a real system, I would use a multi-document transaction.',
        vi: 'Một tour có dữ liệu lồng nhau như nhiều điểm khởi hành và lịch trình dài, nên mô hình document rất hợp. Lúc làm, schema cũng thay đổi nhiều. Nhưng đơn hàng và thanh toán cần cập nhật an toàn. MongoDB cập nhật một document là nguyên tử, nên tôi dùng cập nhật có điều kiện kèm rollback thủ công. Hệ thống thật thì tôi sẽ dùng transaction nhiều document.',
      },
      {
        type: 'say', title: 'Hỏi: Nếu đưa lên chạy thật, bạn sẽ cải thiện gì trước?',
        en: 'First, I would add the VNPay IPN, a server-to-server call, so a payment is confirmed even if the user closes the tab. Second, I would put stock, voucher, order and cart into one MongoDB transaction instead of a manual rollback. Third, I would move the recommendation cache to Redis, because serverless instances do not share memory.',
        vi: 'Thứ nhất, tôi thêm IPN của VNPay (máy chủ gọi máy chủ) để thanh toán vẫn được xác nhận dù người dùng đóng tab. Thứ hai, gom trừ chỗ, voucher, tạo đơn và xóa giỏ vào một transaction MongoDB thay cho rollback thủ công. Thứ ba, chuyển cache gợi ý sang Redis, vì các bản serverless không dùng chung bộ nhớ.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- Nói "em dùng MVC" thì phải chỉ được M, V, C là gì trong chính dự án (schema Mongoose, file Pug, controller).\n' +
          '- Đừng nói chung chung "dùng AI để gợi ý". Nói rõ: content-based + lọc cộng tác ALS + trộn trọng số; TensorFlow.js chỉ **xếp lại** trên trình duyệt.\n' +
          '- **VNPay return URL** là trình duyệt quay về; **ZaloPay callback** là máy chủ ZaloPay gọi máy chủ của bạn. Đừng nhầm.\n' +
          '- Đừng nói "đã chống race condition hoàn toàn". Đúng là: cập nhật nguyên tử từng document + rollback thủ công, chưa dùng transaction nhiều document.',
      },
    ],
    quiz: [
      {
        q: 'Trong Travel Booking, cách nào chống hai người cùng đặt được chỗ cuối cùng?',
        options: [
          '¦findOneAndUpdate¦ có điều kiện còn đủ chỗ (¦$gte¦) và ¦$inc¦ trừ chỗ trong cùng một lệnh',
          'Đọc số chỗ bằng ¦find¦, kiểm trong JavaScript rồi ¦save¦ lại',
          'Kiểm số chỗ ở trình duyệt trước khi gửi đơn',
          'Thêm index cho trường số chỗ để truy vấn nhanh hơn',
        ],
        answer: 0,
        explain: 'Đọc rồi ghi ở hai bước khác nhau thì hai request có thể cùng đọc một con số. Lệnh cập nhật có điều kiện chạy nguyên tử trên một document nên chỉ một request thắng.',
      },
      {
        q: 'Server làm gì để chắc chắn kết quả thanh toán ZaloPay gửi về là thật?',
        options: [
          'Tin vào trường ¦return_code¦ trong body',
          'Tính lại chữ ký HMAC-SHA256 bằng key2 và so với chữ ký gửi kèm bằng phép so an toàn về thời gian',
          'Kiểm địa chỉ IP người gửi có phải ở Việt Nam không',
          'Gọi lại trang chủ ZaloPay xem có phản hồi không',
        ],
        answer: 1,
        explain: 'Chỉ ai giữ khóa bí mật mới tạo được chữ ký đúng. Server tự tính lại rồi so; so bằng ¦timingSafeEqual¦ để không lộ chữ ký qua thời gian phản hồi.',
      },
      {
        q: 'Vì sao ảnh tour được upload lên Cloudinary thay vì lưu trên ổ đĩa server?',
        options: [
          'Vì Cloudinary miễn phí còn ổ đĩa thì tốn tiền',
          'Vì Express không đọc được file ảnh',
          'Vì app chạy serverless trên Vercel, ổ đĩa không giữ file lâu dài giữa các lần chạy',
          'Vì MongoDB không lưu được đường link ảnh',
        ],
        answer: 2,
        explain: 'Bản serverless có thể bị tạo mới bất kỳ lúc nào, file ghi trên ổ đĩa sẽ mất. Ảnh phải nằm ở dịch vụ lưu trữ ngoài và database chỉ lưu đường link.',
      },
      {
        q: 'Hệ gợi ý xử lý người dùng mới chưa có lịch sử (cold start) thế nào?',
        options: [
          'Không gợi ý gì cho tới khi họ mua tour đầu tiên',
          'Chỉ dùng lọc cộng tác ALS',
          'Hỏi người dùng điền form sở thích trước',
          'Đổi trọng số: ưu tiên độ phổ biến và độ giống nội dung, tăng dần lọc cộng tác khi có thêm tương tác',
        ],
        answer: 3,
        explain: 'Bộ máy lai chọn bộ trọng số theo số tương tác của người dùng. Lọc cộng tác cần nhiều dữ liệu nên chỉ được ưu tiên khi người dùng đã hoạt động nhiều.',
      },
      {
        q: 'Trong luồng phân quyền admin, ¦authorizeByPath¦ làm gì?',
        options: [
          'Mã hóa mật khẩu admin trước khi lưu',
          'So URL và method hiện tại với bảng Permission rồi kiểm quyền của tài khoản; thiếu quyền thì trả 403',
          'Chuyển hướng mọi request admin về trang đăng nhập',
          'Tạo JWT mới cho mỗi request',
        ],
        answer: 1,
        explain: 'Quyền lưu trong database theo đường dẫn + method. Middleware chọn luật cụ thể nhất và kiểm trong danh sách quyền đã nạp từ Role.',
      },
      {
        q: 'Vì sao hàm xử lý callback thanh toán phải idempotent?',
        options: [
          'Để chạy nhanh hơn',
          'Để không phải kiểm chữ ký',
          'Vì cổng thanh toán có thể gửi kết quả nhiều lần; đơn đã thanh toán thì chỉ trả thành công, không xử lý lại',
          'Vì MongoDB yêu cầu như vậy',
        ],
        answer: 2,
        explain: 'Mạng có thể chập chờn nên cổng thanh toán gửi lại. Gọi nhiều lần vẫn phải cho cùng một kết quả, không xác nhận đơn hai lần.',
      },
    ],
    cards: [
      'cv-p1-mvc-routing', 'cv-p1-express-middleware', 'cv-p1-jwt-cookie-auth', 'cv-p1-rbac-permissions', 'cv-p1-joi-validation',
      'cv-p1-tour-search-category', 'cv-p1-cart-to-order', 'cv-p1-vnpay-flow', 'cv-p1-zalopay-flow', 'cv-p1-cloudinary-upload',
      'cv-p1-mongoose-schemas', 'cv-p1-rec-tracking-weights', 'cv-p1-rec-content-based', 'cv-p1-rec-collaborative-als',
      'cv-p1-rec-hybrid-score', 'cv-p1-rec-client-tfjs', 'cv-p1-rec-cache-coldstart-scheduler', 'cv-p1-improvements',
    ],
    sources: [
      'https://github.com/23521228-BuiLeHuyPhuoc/Project-Backend',
      'https://expressjs.com/en/guide/using-middleware.html',
      'https://mongoosejs.com/docs/api/model.html#Model.findOneAndUpdate()',
      'https://www.mongodb.com/docs/manual/core/write-operations-atomicity/',
      'https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b',
      'https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html',
      'https://docs.zalopay.vn/v2/general/overview.html',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies',
    ],
  },

  // ---------------------------------------------------------------- 35. du-an-copypro
  {
    id: 'du-an-copypro',
    part: 'du-an',
    title: 'Dự án 2 · CopyPro: web viết quảng cáo bằng AI, kiểm đạo văn và fine-tune',
    minutes: 40,
    hook: 'CopyPro là dự án "AI" trong CV, nên người phỏng vấn sẽ hỏi kỹ: gọi AI ở đâu, nhà cung cấp AI chết thì sao, giới hạn chi phí thế nào, đạo văn chấm ra sao, fine-tune khác viết prompt chỗ nào. Bài này vẽ lại toàn bộ hệ thống theo code mới nhất trên GitHub và tập trả lời các câu đó cho dễ hiểu.',
    goals: [
      'Nói được CopyPro giải quyết vấn đề gì, ai dùng, gói gọn trong 30 giây',
      'Vẽ lại kiến trúc: Next.js 14 (frontend) gọi REST API của Express (backend), MongoDB, các nhà cung cấp AI, SerpApi/Common Crawl, Vertex AI, VNPay/ZaloPay',
      'Kể 4 luồng chính: Generate, kiểm đạo văn, fine-tune, giới hạn theo gói + thanh toán',
      'Trả lời các câu hay hỏi về hệ thống dùng AI: giấu API key, nhà cung cấp lỗi, kiểm soát chi phí, báo nhầm đạo văn, fine-tune và prompt',
    ],
    sections: [
      {
        type: 'text', title: 'Dự án này để làm gì?',
        md: 'CopyPro là website **viết nội dung marketing bằng AI**. Người dùng nhập brief (ngành, loại bài, giọng văn, độ dài, từ khóa, sản phẩm, khách hàng), hệ thống gọi AI viết **nhiều phiên bản**, lưu lại để sửa và quản lý theo project. Ngoài viết bài còn có 3 phần lớn:\n\n' +
          '- **Kiểm đạo văn tiếng Việt và tiếng Anh**: so bài với bài cũ, nguồn mẫu, file tải lên và web.\n' +
          '- **Fine-tune**: người dùng đưa các cặp ví dụ đầu vào/đầu ra để dạy AI viết theo giọng thương hiệu riêng.\n' +
          '- **Gói dịch vụ và thanh toán**: mỗi gói giới hạn model được dùng và số token; trả tiền qua VNPay, ZaloPay hoặc VietQR.\n\n' +
          'Web có khu khách hàng và khu quản trị (người dùng, gói, template, model, nhật ký thao tác, thống kê). Frontend đang chạy trên Vercel.',
      },
      {
        type: 'table', title: 'Từ điển nhanh trước khi xem sơ đồ CopyPro',
        head: ['Chữ tiếng Anh', 'Nói tiếng Việt dễ hiểu', 'Vai trò trong CopyPro'],
        rows: [
          ['**Next.js App Router**', 'Framework React chia trang theo thư mục ¦app/¦, hỗ trợ SEO và layout chung', 'Frontend của CopyPro'],
          ['**TanStack Query & Zustand**', 'TanStack Query lo dữ liệu từ server (cache/tải lại); Zustand chỉ nhớ ai đang đăng nhập', 'Tách bạch 2 loại state ở giao diện'],
          ['**REST API + Service Layer**', 'Backend Express tách Controller mỏng và lớp Service chứa nghiệp vụ (AI, đạo văn, gói)', 'Dễ bảo trì và đổi nhà cung cấp AI'],
          ['**JWT + HttpOnly Cookie**', 'Tấm vé đăng nhập đặt trong cookie JS không đọc được, ¦axios¦ tự gửi kèm', 'Middleware ¦protect()¦ kiểm vé & ¦locked¦'],
          ['**Token & Quota**', 'AI tính tiền theo token chữ vào/ra; 1.000 token = 1 đơn vị quota', 'Chặn vượt hạn mức theo gói (403 / 429)'],
          ['**N-gram, Cosine & Common Crawl**', 'So cụm từ liền nhau + so ý nghĩa bằng vector; tìm link bằng SerpApi, dự phòng kho lưu cũ Common Crawl', 'Bộ kiểm đạo văn Việt–Anh'],
          ['**Fine-tuning (Vertex AI)**', 'Dạy thêm model AI bằng ≥ 10 cặp ví dụ mẫu (JSONL) để nhớ giọng thương hiệu', 'Xưởng Fine-tuning Studio'],
        ],
      },
      {
        type: 'say', title: 'Giới thiệu dự án trong 30 giây',
        en: 'CopyPro is an AI copywriting platform. A user enters a short brief, and the system asks an AI model to write several versions of a marketing post. It also has a plagiarism checker for Vietnamese and English, and a fine-tuning studio, so a brand can teach the AI its own writing style. The frontend is Next.js with TypeScript. The backend is Node.js, Express and MongoDB, with REST APIs. Each plan limits the models and the number of tokens a user can use.',
        vi: 'CopyPro là nền tảng viết quảng cáo bằng AI. Người dùng nhập một brief ngắn, hệ thống nhờ model AI viết vài phiên bản bài marketing. Web còn có bộ kiểm đạo văn tiếng Việt và tiếng Anh, và xưởng fine-tune để thương hiệu dạy AI giọng viết riêng. Frontend dùng Next.js với TypeScript, backend dùng Node.js, Express, MongoDB qua REST API. Mỗi gói giới hạn model và số token được dùng.',
      },
      {
        type: 'sodo', title: 'Sơ đồ kiến trúc CopyPro',
        w: 680, h: 1402,
        groups: [grp(20, 100, 640, 348, 'fe'), grp(20, 496, 640, 168, 'be'), grp(20, 708, 470, 564, 'be'), grp(500, 708, 176, 564, 'ext')],
        nodes: [
          box(210, 20, 260, 52, 'Khách hàng · Admin', ['dùng web qua trình duyệt']),
          box(40, 152, 180, 72, 'Zustand · authStore', ['Nhớ ai đang đăng nhập,', 'khách hay admin → menu']),
          box(250, 152, 180, 72, 'Trang .tsx (App Router)', ['Thư mục app/ = 1 trang', 'khách, admin, công khai']),
          box(460, 152, 180, 72, 'Tailwind + shadcn/ui', ['Class CSS dựng sẵn; nút,', 'bảng, hộp thoại (Radix)']),
          box(250, 254, 180, 72, 'TanStack Query', ['Gọi API, cache kết quả,', 'tự làm mới sau Generate']),
          box(250, 356, 180, 72, 'axios', ['Một chỗ gọi REST, gửi kèm', 'cookie chứa JWT']),
          box(40, 556, 180, 88, 'Middleware chung', ['helmet: header an toàn', 'cors: chặn web lạ gọi API', 'đọc JSON, đọc cookie']),
          box(250, 556, 180, 88, 'Route + kiểm tra', ['protect: JWT + user/admin', 'Joi: kiểm dữ liệu gửi lên', 'rate-limit đăng nhập, OTP']),
          box(460, 556, 180, 88, 'Controller (C)', ['Mỏng: lấy dữ liệu từ req,', 'gọi service, trả JSON']),
          box(66, 748, 160, 64, 'billingService', ['Gói, quota theo token;', 'tạo hóa đơn, kiểm HMAC']),
          box(508, 748, 160, 64, 'Cổng thanh toán', ['VNPay, ZaloPay, VietQR', 'thu tiền, IPN báo lại']),
          box(66, 836, 160, 64, 'contentService', ['Điều phối Generate:', 'kiểm gói → AI → lưu bài']),
          box(286, 836, 180, 64, 'aiService', ['1 hàm generateCopy() chọn', 'nhà cung cấp theo model']),
          box(508, 836, 160, 152, 'Nhà cung cấp AI', ['Gemini, Groq, Vertex AI:', 'viết bài theo prompt;', 'Gemini còn tạo embedding', 'và dịch cho đạo văn']),
          box(66, 924, 160, 152, 'plagiarismService', ['So nguyên văn, n-gram,', 'từ khóa, embedding', '→ lưu báo cáo đạo văn']),
          box(508, 1012, 160, 64, 'Nguồn trên web', ['SerpApi: tìm qua Google', 'Common Crawl: bản lưu']),
          box(66, 1100, 160, 64, 'fineTuneService', ['Ví dụ mẫu → job huấn', 'luyện → đăng ký model']),
          box(508, 1100, 160, 64, 'Google Cloud', ['Storage giữ file JSONL;', 'Vertex AI chạy job tune']),
          box(66, 1188, 160, 64, 'mail + cloudinary', ['Gửi mã OTP qua mail;', 'lưu ảnh, file tải lên']),
          box(508, 1188, 160, 64, 'Mail + kho ảnh', ['Nodemailer: gửi OTP', 'Cloudinary: lưu ảnh']),
          box(60, 1310, 240, 72, 'Model (M) · Mongoose', ['Schema cho 24 collection:', 'kiểu dữ liệu, ràng buộc, index']),
          box(380, 1310, 240, 72, 'MongoDB', ['Lưu bài, UsageLog, gói,', 'thanh toán, báo cáo, job…'], { tone: 'data' }),
        ],
        edges: [
          ar([[340, 72], [340, 150]]),
          ar([[250, 188], [222, 188]]),
          ar([[430, 188], [458, 188]]),
          ar([[340, 224], [340, 252]]),
          ar([[340, 326], [340, 354]]),
          ar([[130, 224], [130, 392], [248, 392]]),
          ar([[340, 428], [340, 474], [130, 474], [130, 554]]),
          ar([[220, 600], [248, 600]]),
          ar([[430, 600], [458, 600]]),
          ar([[550, 644], [550, 686], [40, 686], [40, 1220]], { arrow: 'none' }),
          ar([[40, 780], [64, 780]]),
          ar([[40, 868], [64, 868]]),
          ar([[40, 1000], [64, 1000]]),
          ar([[40, 1132], [64, 1132]]),
          ar([[40, 1220], [64, 1220]]),
          ar([[228, 780], [506, 780]], { arrow: 'both' }),
          ar([[146, 836], [146, 814]]),
          ar([[226, 868], [284, 868]]),
          ar([[466, 868], [506, 868]]),
          ar([[146, 900], [146, 922]]),
          ar([[226, 956], [506, 956]]),
          ar([[226, 1044], [506, 1044]]),
          ar([[226, 1132], [506, 1132]]),
          ar([[226, 1220], [506, 1220]]),
          ar([[180, 1272], [180, 1308]]),
          ar([[300, 1346], [378, 1346]]),
        ],
        texts: [
          hd(36, 122, 'Frontend · Next.js 14'), lbl(36, 140, 'đóng vai View (V) của MVC'),
          lbl(644, 122, 'React 18 · TypeScript · App Router', 'end'), lbl(644, 140, 'chạy trên Vercel', 'end'),
          lbl(140, 284, 'đăng nhập,'), lbl(140, 300, 'đăng xuất'),
          lbl(235, 462, 'REST (JSON) + cookie JWT', 'middle'),
          hd(340, 518, 'Backend · Node.js + Express', 'middle'), lbl(340, 536, 'REST API kiểu MVC: route → controller → service → model', 'middle'),
          lbl(300, 698, 'Controller gọi đúng service', 'middle'),
          hd(255, 728, 'Service · nơi chứa nghiệp vụ', 'middle'), hd(588, 728, 'Dịch vụ bên ngoài', 'middle'),
          lbl(366, 768, 'tạo link · IPN báo kết quả', 'middle'),
          lbl(156, 825, 'kiểm gói, quota'), lbl(156, 912, 'kiểm bài vừa viết'),
          lbl(366, 944, 'embedding, dịch Việt↔Anh', 'middle'), lbl(366, 1032, 'tìm đoạn giống trên web', 'middle'),
          lbl(366, 1120, 'gửi file JSONL, tạo job', 'middle'), lbl(366, 1208, 'gửi OTP, upload ảnh', 'middle'),
          lbl(190, 1290, 'mọi service gọi'),
        ],
        md: 'Đọc từ trên xuống theo một lần bấm **Generate**: trang → TanStack Query → axios → middleware → route → controller → contentService (kiểm gói, quota) → aiService → nhà cung cấp AI, rồi lưu qua **Model** xuống MongoDB. Backend chỉ trả JSON nên phần **View nằm ở frontend** Next.js; lớp Service giữ nghiệp vụ để controller mỏng. Zustand chỉ lo giao diện (hiện đúng menu), bảo mật thật nằm ở ¦protect¦ trên backend.',
      },
      {
        type: 'table', title: 'Công nghệ, dùng để làm gì, vì sao chọn',
        head: ['Công nghệ', 'Dùng để làm gì', 'Vì sao chọn'],
        rows: [
          ['**Next.js 14 + TypeScript**', 'Frontend, định tuyến trang (App Router)', 'Kiểu dữ liệu rõ ràng khi app có rất nhiều màn hình; App Router chia trang khách, admin, trang công khai'],
          ['**TanStack Query**', 'Giữ dữ liệu lấy từ server (danh sách bài, gói, job…)', 'Tự cache, tự gọi lại, trạng thái đang tải/lỗi có sẵn; sau khi Generate thì làm mới các danh sách liên quan'],
          ['**Zustand**', 'Trạng thái đăng nhập ở frontend', 'Nhỏ gọn, ít code hơn Redux cho một store'],
          ['**axios** (¦withCredentials¦)', 'Gọi REST API', 'Một chỗ cấu hình chung, tự gửi cookie đăng nhập'],
          ['**Express + Joi**', 'Backend REST, kiểm dữ liệu', 'Middleware ghép thành chuỗi: đăng nhập → kiểm dữ liệu → controller'],
          ['**helmet, cors, express-rate-limit**', 'Bảo vệ API', 'Thêm header an toàn, chỉ cho frontend được phép gọi, chặn đoán mật khẩu/OTP'],
          ['**MongoDB + Mongoose**', 'Lưu bài, lịch sử dùng, báo cáo, job, gói, thanh toán', 'Bài viết và báo cáo đạo văn có nhiều trường lồng nhau; index theo đúng truy vấn thật'],
          ['**Gemini, Groq, Vertex AI**', 'Viết bài, sửa bài, embedding, fine-tune', 'Nhiều nhà cung cấp sau một hàm chung, một bên lỗi vẫn đổi được'],
          ['**SerpApi + Common Crawl**', 'Tìm nguồn trên web để so đạo văn', 'SerpApi tìm URL qua Google; Common Crawl có bản lưu khi trang thật không tải được'],
          ['**pdf-parse, mammoth**', 'Lấy chữ từ file PDF, DOCX tải lên', 'Kiểm đạo văn cả file, không chỉ chữ dán vào'],
          ['**Vitest + Testing Library**', 'Test frontend', 'Chạy nhanh, cùng cú pháp với Jest'],
        ],
      },
      {
        type: 'flow', title: 'Luồng 1 · Bấm Generate',
        nodes: [
          { h: 'Nhập brief, ghép prompt', who: 'Generator.tsx', md: 'Hàm ¦buildPrompt()¦ ghép ngành, loại bài, giọng văn, sản phẩm, khách hàng thành một yêu cầu rõ ràng.' },
          { h: 'Gửi POST /api/contents/generate', who: 'React Query + axios', md: 'Hook ¦useGenerateContent()¦ gọi service frontend, gửi kèm model, template, project.' },
          { h: 'Kiểm đăng nhập và dữ liệu', who: 'Middleware', md: '¦protect(\'user\')¦ chặn người chưa đăng nhập, Joi kiểm prompt, loại bài, giọng văn, model.' },
          { h: 'Kiểm nghiệp vụ trước khi gọi AI', who: 'contentService', md: 'Lựa chọn còn bật không, project có đúng của người này không, gói có cho dùng model này không (không thì 403), còn quota không (hết thì 429). Có template thì bọc ¦systemPrompt¦ của template quanh prompt.' },
          { h: 'Gọi AI qua một hàm chung', who: 'aiService', md: '¦generateCopy()¦ chọn nhà cung cấp theo model, thử lần lượt từng bên. Model đã chọn mà không gọi được thì báo lỗi 502, không lặng lẽ đổi model.' },
          { h: 'Sửa bài nếu cần', who: 'contentService', md: 'Bài từ model fine-tune Llama bị lỗi dấu tiếng Việt hoặc thiếu số phiên bản thì nhờ Gemini sửa lại.' },
          { h: 'Lưu và trả kết quả', who: 'MongoDB', md: 'Lưu bài vào **Content**, lưu token và đơn vị quota vào **UsageLog**. Frontend tách thành nhiều phiên bản, chấm điểm chất lượng, làm mới các danh sách liên quan.' },
        ],
      },
      {
        type: 'flow', title: 'Luồng 2 · Kiểm đạo văn',
        nodes: [
          { h: 'Nhận chữ cần kiểm', who: 'PlagiarismCheck.tsx', md: 'Dán chữ hoặc tải file. File được đọc ra chữ: PDF bằng pdf-parse, DOCX bằng mammoth, TXT/MD/HTML đọc thẳng.' },
          { h: 'Che các cụm quá phổ biến', who: 'plagiarismService', md: 'Những cụm như "mua ngay", "freeship" xuất hiện ở mọi quảng cáo nên được che đi để không báo nhầm.' },
          { h: 'Gom nguồn để so', who: 'plagiarismService', md: 'Tối đa 80 bài cũ của chính người dùng, nguồn mẫu có sẵn, file tham chiếu tải lên, và web nếu bật.' },
          { h: 'Tìm nguồn trên web bằng hai thứ tiếng', who: 'commonCrawlService', md: 'Dịch đoạn văn sang thứ tiếng còn lại để tìm cả nguồn tiếng Việt lẫn tiếng Anh; gọi SerpApi lấy URL; đọc trang thật trước, trang nào không mở được thì đọc bản lưu Common Crawl; có tổng thời gian tối đa và timeout từng request.' },
          { h: 'Chấm điểm từng nguồn', who: 'scoreTexts()', md: 'Chuẩn hóa chữ (thường hóa, bỏ dấu, bỏ dấu câu). Tính 4 tín hiệu: **nguyên văn**, **cụm từ** (3-gram hoặc 5-gram), **từ khóa** (Jaccard), **ngữ nghĩa** (embedding + cosine).' },
          { h: 'Tách "chép" với "cùng chủ đề"', who: 'plagiarismService', md: 'Điểm đạo văn lấy cao nhất của nguyên văn, cụm từ và embedding. Embedding chỉ được tính khi cosine từ 0,82 trở lên; ít từ trùng thì điểm bị hạ xuống. Trùng từ khóa đơn thuần chỉ báo "giống chủ đề".' },
          { h: 'Lưu báo cáo', who: 'MongoDB', md: 'Độ giống, độ nguyên bản = 100 − độ giống, mức rủi ro, các đoạn trùng, nguồn trùng, lưu vào **PlagiarismReport**.' },
        ],
      },
      {
        type: 'flow', title: 'Luồng 3 · Fine-tune: dạy AI giọng thương hiệu',
        nodes: [
          { h: 'Chuẩn bị ví dụ', who: 'FineTuningStudio.tsx', md: 'Nhập tay hoặc import từ CSV/Excel các cặp đầu vào → đầu ra mẫu. Mỗi ví dụ được kiểm: đủ dài, không chứa mật khẩu hay khóa bí mật.' },
          { h: 'Kiểm điều kiện tạo job', who: 'fineTuneService', md: 'Cần **ít nhất 10 ví dụ hợp lệ**, gói có quyền fine-tune, số job đang chạy chưa vượt giới hạn, nhà cung cấp đã cấu hình.' },
          { h: 'Gửi job sang nhà cung cấp', who: 'Vertex AI', md: 'Gemini: đổi ví dụ thành file JSONL, đưa lên Cloud Storage, tạo tuning job. Llama 3.3 70B / Qwen 3 14B: Node gọi một script Python dùng Vertex AI SDK. Claude: không train trọng số, chỉ tạo "brand voice" từ ví dụ.' },
          { h: 'Theo dõi trạng thái', who: 'React Query + backend', md: 'Frontend hỏi lại định kỳ, backend đồng bộ trạng thái, log, số liệu từ nhà cung cấp.' },
          { h: 'Đăng ký model (promote)', who: 'fineTuneService', md: 'Job xong **chưa dùng được ngay**: phải có model id hoặc endpoint rồi mới tạo bản ghi **FineTunedModel**. Mỗi ngành chỉ một model đang bật.' },
          { h: 'Dùng trong Generate', who: 'contentService', md: 'Chọn model ¦fine-tuned:<id>¦, backend tìm đúng nhà cung cấp và endpoint rồi mới gọi AI.' },
        ],
      },
      {
        type: 'flow', title: 'Luồng 4 · Giới hạn theo gói và thanh toán',
        nodes: [
          { h: 'Gói quy định model và giới hạn', who: 'Plan', md: 'Mỗi gói có danh sách model được dùng và các giới hạn: theo tháng, 7 ngày gần nhất, 5 giờ gần nhất, số model fine-tune, số lần kiểm đạo văn.' },
          { h: 'Đổi token thành đơn vị quota', who: 'billingService', md: '1 đơn vị = 1.000 token, làm tròn lên, ít nhất 1. Ước tính trước khi gọi AI.' },
          { h: 'Đếm lượng đã dùng', who: 'MongoDB', md: 'Cộng từ UsageLog cho 3 khung thời gian, chạy song song. Vượt thì trả **429** kèm đã dùng, giới hạn, còn lại. Model ngoài gói thì trả **403**.' },
          { h: 'Mua gói', who: 'billingService', md: 'Mua lại đúng gói đang dùng hoặc mua gói thấp hơn thì trả **409**. Tạo hóa đơn trạng thái chờ, chuyển sang VNPay/ZaloPay/VietQR.' },
          { h: 'Xác nhận thanh toán', who: 'paymentGatewayService', md: 'Trang trình duyệt quay về (return) tách riêng với IPN/callback máy chủ gọi máy chủ. Kiểm chữ ký HMAC xong mới kích hoạt hoặc gia hạn gói.' },
        ],
      },
      {
        type: 'say', title: 'Hỏi: Vì sao frontend không gọi thẳng Gemini hay OpenAI?',
        en: 'There are four reasons. First, the API keys must stay on the server, not in the browser. Second, the backend checks if the user is logged in and if their plan allows that model. Third, it counts tokens for the quota. Fourth, it saves the result and the usage log. So the browser only talks to my API, and my API talks to the AI providers.',
        vi: 'Có bốn lý do. Một, API key phải nằm ở server, không nằm trên trình duyệt. Hai, backend kiểm người dùng đã đăng nhập chưa và gói có cho dùng model đó không. Ba, backend đếm token để tính quota. Bốn, backend lưu kết quả và lịch sử dùng. Nên trình duyệt chỉ nói chuyện với API của tôi, còn API của tôi mới gọi nhà cung cấp AI.',
      },
      {
        type: 'say', title: 'Hỏi: Một nhà cung cấp AI ngừng hoạt động thì sao?',
        en: 'All providers sit behind one function, and each provider call returns the same result shape. So changing a provider does not touch the rest of the code. This really happened. At the end of October, Groq removed Llama 3.3 70B, and the free GPT-4 endpoint started to block our server. I tested every model, removed the broken ones, and added GPT-OSS and Qwen through Groq. I kept the old model ids, so old content and fine-tuning history still worked.',
        vi: 'Mọi nhà cung cấp nằm sau một hàm chung, và mỗi lần gọi đều trả cùng một dạng kết quả. Nên đổi nhà cung cấp không đụng tới phần code còn lại. Chuyện này đã xảy ra thật: cuối tháng 10, Groq gỡ Llama 3.3 70B, còn endpoint GPT-4 miễn phí bắt đầu chặn server. Tôi gọi thử từng model, gỡ model hỏng, thêm GPT-OSS và Qwen qua Groq. Tôi giữ id model cũ để bài cũ và lịch sử fine-tune vẫn chạy.',
      },
      {
        type: 'say', title: 'Hỏi: Làm sao kiểm soát chi phí gọi AI?',
        en: 'There are two checks before every call. The plan check makes sure the user can use that model, or the API returns 403. The quota check counts tokens, not requests. One quota unit is one thousand tokens. I check three windows: this month, the last seven days and the last five hours. If the next call would go over a limit, the API returns 429 with the used and remaining numbers. Login and OTP routes also have rate limits.',
        vi: 'Có hai lớp kiểm trước mỗi lần gọi. Kiểm gói để chắc người dùng được dùng model đó, không thì trả 403. Kiểm quota đếm theo token chứ không theo số lần gọi: một đơn vị là một nghìn token. Tôi kiểm ba khung: tháng này, 7 ngày gần nhất, 5 giờ gần nhất. Lần gọi tới mà vượt thì API trả 429 kèm số đã dùng và còn lại. Đăng nhập và OTP cũng bị giới hạn số lần thử.',
      },
      {
        type: 'say', title: 'Hỏi: Kiểm đạo văn thế nào để không báo nhầm hai bài cùng chủ đề?',
        en: 'I separate copying from sharing a topic. Exact match and phrase overlap with n-grams show real copying. An embedding score compares meaning, so it can catch paraphrasing, but it only counts when it is very high. If few words match, I lower that score. Plain keyword overlap only shows topic similarity. I also hide very common marketing phrases, like "buy now", before I compare.',
        vi: 'Tôi tách "chép" khỏi "cùng chủ đề". Trùng nguyên văn và trùng cụm từ theo n-gram cho thấy chép thật. Điểm embedding so ý nghĩa nên bắt được kiểu viết lại câu, nhưng chỉ được tính khi rất cao. Nếu ít từ trùng thì tôi hạ điểm đó xuống. Trùng từ khóa đơn thuần chỉ báo giống chủ đề. Tôi cũng che các cụm marketing quá phổ biến như "mua ngay" trước khi so.',
      },
      {
        type: 'say', title: 'Hỏi: Fine-tune khác dùng template hay viết prompt thế nào?',
        en: 'A template only changes the prompt. The backend wraps the user input with the template instructions, and the model stays the same. Fine-tuning trains the model on at least ten example pairs, so the style is learned, not written in every prompt. It costs more and takes time, so it is for a brand that needs the same voice again and again.',
        vi: 'Template chỉ thay đổi prompt: backend bọc yêu cầu của người dùng bằng hướng dẫn của template, model vẫn như cũ. Fine-tune huấn luyện model trên ít nhất mười cặp ví dụ, nên giọng văn được học chứ không phải viết lại trong mỗi prompt. Nó tốn tiền và thời gian hơn, nên dành cho thương hiệu cần một giọng viết lặp lại nhiều lần.',
      },
      {
        type: 'say', title: 'Hỏi: Vì sao gọi một script Python từ Node?',
        en: 'For open models like Llama and Qwen, Google\'s Python SDK supported tuning on Vertex AI, but the Node SDK did not. So Node still manages the data, the job state and the quota, and a small Python script only starts the training job and returns JSON. Each part does what it is good at.',
        vi: 'Với các model mở như Llama và Qwen, SDK Python của Google hỗ trợ tune trên Vertex AI còn SDK Node thì chưa. Nên Node vẫn quản lý dữ liệu, trạng thái job và quota, còn một script Python nhỏ chỉ khởi động job và trả về JSON. Mỗi bên làm đúng việc mình mạnh.',
      },
      {
        type: 'say', title: 'Hỏi: Việc chạy lâu như huấn luyện hay quét web xử lý thế nào?',
        en: 'For a training job, the backend saves the job first and returns quickly. Then the frontend asks for the status again and again, and the backend syncs it with the provider. For web checks, I set a total time budget and a timeout for each request. If I continued the project, I would move these tasks to a background queue with Redis and show live progress.',
        vi: 'Với job huấn luyện, backend lưu job trước rồi trả về ngay; frontend hỏi lại trạng thái định kỳ, backend đồng bộ với nhà cung cấp. Với kiểm web, tôi đặt tổng thời gian tối đa và timeout cho từng request. Nếu làm tiếp, tôi sẽ chuyển các việc này sang hàng đợi chạy nền dùng Redis và hiện tiến độ trực tiếp.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **CV ghi "Gemini 2.5 Flash, Llama 3.3 70B, GPT-4"** nhưng từ 31/10/2026 trang Generate đã gỡ Llama (Groq) và GPT-4 Free vì không gọi được nữa. Hỏi tới thì kể thật như câu mẫu "nhà cung cấp AI ngừng hoạt động" ở trên. Llama 3.3 70B vẫn còn ở phần fine-tune trên Vertex AI.\n' +
          '- "GPT-4" ở đây là một endpoint miễn phí bên ngoài, không phải OpenAI API trả phí. Đừng nói là đã tích hợp OpenAI GPT-4 chính thức.\n' +
          '- Điểm chất lượng bài là **công thức tự viết** ở frontend (0–100), không phải AI tự chấm.\n' +
          '- Job fine-tune xong **chưa dùng được** cho tới khi được đăng ký thành FineTunedModel. Claude không train trọng số, chỉ tạo brand voice.',
      },
    ],
    quiz: [
      {
        q: 'Trước khi gọi AI ở luồng Generate, backend KHÔNG kiểm việc nào sau đây?',
        options: [
          'Gói của người dùng có cho dùng model đã chọn không',
          'Người dùng còn quota không',
          'Bài viết sắp tạo có bị đạo văn không',
          'Project có đúng là của người dùng không',
        ],
        answer: 2,
        explain: 'Kiểm đạo văn là một luồng riêng, chạy sau khi đã có bài. Trước khi gọi AI chỉ kiểm lựa chọn, project, template, gói (403) và quota (429).',
      },
      {
        q: 'CopyPro tính quota theo cách nào?',
        options: [
          'Mỗi lần bấm Generate tính 1 lượt, không quan tâm độ dài',
          'Theo token: 1 đơn vị = 1.000 token (làm tròn lên, ít nhất 1), kiểm 3 khung tháng, 7 ngày, 5 giờ',
          'Theo số ký tự của brief',
          'Theo thời gian AI chạy',
        ],
        answer: 1,
        explain: 'Đếm theo token sát với chi phí thật hơn đếm số lần gọi. Ba khung thời gian chặn cả dùng nhiều trong tháng lẫn dồn dập trong vài giờ.',
      },
      {
        q: 'Vì sao trùng từ khóa (Jaccard) không bị tính là đạo văn?',
        options: [
          'Vì Jaccard tính quá chậm',
          'Vì hai quảng cáo cùng sản phẩm tự nhiên có nhiều từ giống nhau; trùng từ khóa chỉ báo "giống chủ đề"',
          'Vì Jaccard chỉ dùng được cho tiếng Anh',
          'Vì embedding đã thay hoàn toàn Jaccard',
        ],
        answer: 1,
        explain: 'Điểm đạo văn lấy từ nguyên văn, cụm từ và embedding (khi đủ cao). Trùng từ khóa được tách thành điểm giống chủ đề để tránh báo nhầm.',
      },
      {
        q: 'Một job fine-tune vừa chạy xong. Generate dùng được model đó khi nào?',
        options: [
          'Ngay lập tức',
          'Sau khi job được promote: có model id hoặc endpoint và được tạo thành bản ghi FineTunedModel',
          'Sau khi admin khởi động lại server',
          'Sau 24 giờ',
        ],
        answer: 1,
        explain: 'Job xong chỉ là đã huấn luyện. Phải đăng ký thành FineTunedModel (có model id/endpoint) thì Generate mới chọn được qua ¦fine-tuned:<id>¦.',
      },
      {
        q: 'Gói không cho dùng model người dùng chọn. API trả mã gì?',
        options: ['401', '403', '429', '502'],
        answer: 1,
        explain: '403 = đã đăng nhập nhưng không có quyền dùng thứ đó. 429 dành cho vượt quota, 502 khi model đã chọn không gọi được.',
      },
      {
        q: 'Vì sao kiểm đạo văn trên web phải dịch đoạn văn sang thứ tiếng còn lại?',
        options: [
          'Để hiển thị bản dịch cho người dùng',
          'Để tìm được cả nguồn tiếng Việt lẫn tiếng Anh có cùng nội dung',
          'Vì SerpApi chỉ nhận tiếng Anh',
          'Để giảm số token phải trả',
        ],
        answer: 1,
        explain: 'Người chép có thể dịch bài từ tiếng Anh sang tiếng Việt. Tạo câu tìm kiếm ở cả hai thứ tiếng giúp tìm ra nguồn gốc ở thứ tiếng kia.',
      },
    ],
    cards: [
      'cv-cp-architecture', 'cv-cp-generate-flow', 'cv-cp-quota-usage-log', 'cv-cp-multi-provider-fallback',
      'cv-cp-plagiarism-scoring', 'cv-cp-plagiarism-web-files', 'cv-cp-finetune-dataset-job', 'cv-cp-finetune-open-models-registry',
      'cv-cp-auth-security', 'cv-cp-data-modeling', 'cv-cp-billing-payments', 'cv-cp-challenges-improvements',
    ],
    sources: [
      'https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing',
      'https://nextjs.org/docs/app',
      'https://tanstack.com/query/latest/docs/framework/react/overview',
      'https://expressjs.com/en/guide/using-middleware.html',
      'https://ai.google.dev/gemini-api/docs/embeddings',
      'https://cloud.google.com/vertex-ai/generative-ai/docs/models/gemini-use-supervised-tuning',
      'https://serpapi.com/search-api',
      'https://commoncrawl.org/get-started',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429',
    ],
  },

  // ---------------------------------------------------------------- 36. du-an-aipower
  // Nguồn: báo cáo thực tập (Google Doc của người học). Không chép số liệu nội bộ của khách hàng
  // (chỉ tiêu, mã sản phẩm thử nghiệm, tên đồng nghiệp, hệ thống nội bộ, tên bảng/nhánh).
  {
    id: 'du-an-aipower',
    part: 'du-an',
    title: 'Thực tập AIPOWER · Demand Planning: web dự báo nhu cầu cho doanh nghiệp',
    minutes: 40,
    hook: 'Kỳ thực tập là kinh nghiệm làm dự án thật duy nhất trong CV, nên người phỏng vấn sẽ hỏi: hệ thống làm gì, bạn làm phần nào, khó ở đâu, học được gì. Bài này giải thích nghiệp vụ dự báo nhu cầu bằng lời dễ hiểu, vẽ kiến trúc hệ thống và tô xanh phần bạn tự làm. Bài cũng chỉ ra vài dòng CV đang ghi rộng hơn việc thật để bạn kể cho đúng.',
    goals: [
      'Giải thích Demand Planning cho người ngoài ngành: Sell-in, Sell-out, Baseline, mùa vụ, Consensus, Adjustment, Scenario, MOI',
      'Vẽ lại kiến trúc: React + TypeScript gọi REST API viết bằng Go, dữ liệu trong PostgreSQL, và chỉ đúng phần mình làm',
      'Kể 4 việc chính: lưu vết phân bổ, tồn kho nhà phân phối và MOI, đưa Scenario lên Consensus/Adjustment mà không cộng hai lần, kiểm thử Baseline theo từng SKU',
      'Trả lời các câu về yêu cầu chưa rõ, dữ liệu giả, bảng số liệu lớn, lưu vết thao tác, và nói đúng phạm vi việc mình làm',
    ],
    sections: [
      {
        type: 'text', title: 'Dự án này để làm gì?',
        md: 'Khách hàng là **Tập đoàn Thiên Long** (sản xuất và phân phối văn phòng phẩm). Mỗi kỳ họ phải lập **kế hoạch nhu cầu**: tháng tới bán bao nhiêu, cần cung ứng bao nhiêu, nhà phân phối nên giữ bao nhiêu hàng trong kho.\n\n' +
          'Trước đây việc này làm bằng nhiều file Excel: số bán vào, số bán ra, tồn kho nhà phân phối, chương trình khuyến mãi gom từ nhiều nguồn. Làm vậy tốn thời gian, dễ sai, và khi một con số đổi thì khó biết **ai sửa, lúc nào, vì sao**.\n\n' +
          'AIPOWER phát triển một hệ thống Demand Planning tập trung **từ nền tảng có sẵn của công ty** rồi chỉnh theo nghiệp vụ của khách hàng:\n\n' +
          '- Dự báo theo nhiều cấp: kênh, vùng, nhóm sản phẩm, đến từng SKU.\n' +
          '- Tính dự báo nền (Baseline) từ lịch sử bán hàng.\n' +
          '- Phân bổ số tổng xuống các cấp chi tiết theo tỷ trọng, và lưu vết mọi lần phân bổ hay ghi đè.\n' +
          '- Quản lý nhiều chu kỳ, phiên bản, kịch bản; nhập và xuất Excel/CSV.\n\n' +
          'Dữ liệu từ hệ thống ERP của khách hàng chỉ nhận qua **file nhập định kỳ**, không nối API thời gian thực. Nhóm phát triển gồm 1 developer chính (mentor) và 3 thực tập sinh, họp với khách hàng 2 tuần một lần. Bạn thực tập từ 18/08 đến 18/10/2026, vị trí Intern Software Developer.',
      },
      {
        type: 'table', title: 'Từ điển nghiệp vụ: nói sao cho người ngoài ngành hiểu',
        head: ['Thuật ngữ', 'Nghĩa dễ hiểu', 'Ví dụ'],
        rows: [
          ['**Sell-in**', 'Hàng công ty bán **vào** nhà phân phối (NPP)', 'Công ty giao 1.000 hộp bút cho một NPP'],
          ['**Sell-out**', 'Hàng NPP bán **ra** cho cửa hàng, kênh bán', 'NPP bán được 800 hộp trong tháng'],
          ['**Tồn kho NPP, MOI**', 'Hàng còn trong kho NPP; MOI là số tháng lượng tồn đó đủ bán', 'Tồn 1.600 hộp, mỗi tháng bán 800 hộp → MOI = 2 tháng'],
          ['**Baseline**', 'Dự báo nền tính từ lịch sử bán, chưa cộng yếu tố nào', 'Trung bình 3 tháng gần nhất, hoặc cùng kỳ năm trước (SPLY)'],
          ['**Seasonal**', 'Hệ số mùa vụ theo từng tháng', 'Mùa tựu trường bán bút nhiều hơn các tháng khác'],
          ['**Marketing Activities**', 'Chương trình marketing làm nhu cầu tăng, chia nhóm Hàng bán (HB) và Khuyến mãi (KM)', 'Chương trình tặng kèm vở khi mua bút'],
          ['**Scenario**', 'Kịch bản "nếu… thì…" để thử trước khi quyết', 'Nếu tăng 10% thì số các tháng tới thành bao nhiêu?'],
          ['**Consensus Forecast**', 'Con số cuối cùng các phòng ban đã thống nhất; chỉ xem, không sửa thẳng', 'Số dùng để lên kế hoạch sản xuất và cung ứng'],
          ['**Adjustment**', 'Điều chỉnh tay của người lập kế hoạch, phải tách khỏi tác động tự động của Scenario', 'Sales biết có đơn lớn nên chỉnh tăng tháng 11'],
          ['**Cascade, Override**', 'Chia số tổng xuống từng cấp theo tỷ trọng; ghi đè tỷ trọng khi cần', 'Kênh A 60%, kênh B 40%, người dùng sửa thành 50/50'],
          ['**Supply Side**', 'Nhóm màn hình cung ứng: hết hàng phía bán (OOS Sale), hết hàng phía cung ứng (OOS Supply), nguồn cung (Supply)', 'Xem tháng nào thiếu hàng và vì sao'],
        ],
      },
      {
        type: 'say', title: 'Giới thiệu kỳ thực tập trong 30 giây',
        en: 'During my internship at AIPOWER, I worked on a demand planning web app for Thien Long, a large stationery company. Before, their planners used many Excel files to forecast sales and stock. Our system brings that work into one place. The frontend is React with TypeScript, and the backend is Go with PostgreSQL. I built business screens such as Seasonal, Marketing Activities, Consensus Forecast and Adjustment. On the backend, I worked on the allocation audit log, distributor inventory, and testing the baseline formulas.',
        vi: 'Trong kỳ thực tập ở AIPOWER, tôi làm web dự báo nhu cầu cho Thiên Long, một công ty văn phòng phẩm lớn. Trước đây người lập kế hoạch dùng nhiều file Excel để dự báo bán hàng và tồn kho; hệ thống của chúng tôi gom việc đó về một chỗ. Frontend dùng React với TypeScript, backend dùng Go với PostgreSQL. Tôi làm các màn hình nghiệp vụ như Seasonal, Marketing Activities, Consensus Forecast và Adjustment. Ở backend, tôi làm phần lưu vết phân bổ, tồn kho nhà phân phối và kiểm thử công thức Baseline.',
      },
      {
        type: 'sodo', title: 'Sơ đồ kiến trúc hệ thống Demand Planning',
        w: 680, h: 792,
        groups: [grp(20, 96, 232, 584, 'fe'), grp(262, 96, 220, 584, 'be'), grp(492, 96, 184, 584, 'data')],
        nodes: [
          box(30, 20, 206, 52, 'Người lập kế hoạch', ['và các phòng ban']),
          box(56, 156, 180, 64, 'Seasonal · Marketing', ['Hệ số mùa vụ theo tháng;', 'hoạt động HB và KM'], MINE),
          box(276, 156, 192, 64, 'API mùa vụ, Marketing', ['Lưu, xuất Marketing;', 'nguồn mùa vụ Sell-Out riêng'], MINE),
          box(56, 244, 180, 64, 'Supply Side', ['Chỉnh hộp thoại, nhấp/', 'nhấp đúp, chi tiết tháng'], MINE),
          box(276, 244, 192, 64, 'API có sẵn', ['Supply dùng phần nền tảng', 'AIPOWER đã có'], DASH),
          box(56, 332, 180, 64, 'Scenario · Dashboard', ['Mentor làm: chạy kịch bản', 'Run/Stop, ví dụ +10%'], DASH),
          box(276, 332, 192, 64, 'Kịch bản, phiên bản', ['Nền tảng có sẵn: chu kỳ,', 'phiên bản, kịch bản'], DASH),
          box(56, 420, 180, 64, 'Consensus + Adjustment', ['Hiện tác động kịch bản,', 'không cộng 2 lần'], MINE),
          box(276, 420, 192, 64, 'Formula Engine', ['Baseline: SPLY, 3, 12, 24', 'tháng; bạn kiểm thử'], MINE),
          box(56, 508, 180, 64, 'Data History · chi tiết', ['Cửa sổ chi tiết lần chạy:', 'tỷ trọng ghi đè, giả định'], MINE),
          box(276, 508, 192, 64, 'Phân bổ + lưu vết audit', ['Mỗi lần chạy, ghi đè có', '1 phiên bản audit riêng'], MINE),
          box(56, 596, 180, 64, 'Tồn kho NPP', ['Bảng cây NPP → SKU → kỳ,', 'import Excel, kiểm trước'], MINE),
          box(276, 596, 192, 64, 'Tồn kho + MOI', ['Tính tồn cuối và MOI', 'theo cửa sổ 12 tháng'], MINE),
          box(506, 156, 156, 504, 'PostgreSQL', ['Dự báo, tồn kho,', 'lịch sử thao tác;', 'đổi bảng qua migration'], { tone: 'data' }),
          box(56, 716, 180, 56, 'File Excel / CSV', ['Số bán, tồn kho từ ERP'], { tone: 'ext' }),
        ],
        edges: [
          ar([[40, 72], [40, 628]], { arrow: 'none' }),
          ...[188, 276, 364, 452, 540, 628].map(y => ar([[40, y], [54, y]])),
          ...[188, 276, 364, 452, 540, 628].map(y => ar([[236, y], [274, y]])),
          ...[188, 276, 364, 452, 540, 628].map(y => ar([[468, y], [504, y]])),
          ar([[146, 396], [146, 418]]),
          ar([[146, 716], [146, 662]]),
        ],
        texts: [
          lbl(56, 84, 'mở màn hình'),
          hd(56, 116, 'Frontend · React'), lbl(56, 134, 'TypeScript · Vite'),
          hd(372, 116, 'Backend · Go (REST)', 'middle'), lbl(372, 134, 'handler → use case → repo', 'middle'),
          hd(584, 116, 'Dữ liệu', 'middle'),
          lbl(156, 408, 'kết quả Run/Stop'), lbl(156, 694, 'import theo file mẫu'),
        ],
        md: 'Mỗi hàng là một tính năng, đi từ màn hình React sang API Go rồi xuống PostgreSQL. Trong backend, mỗi API chia lớp **handler** (nhận request) → **use case** (nghiệp vụ) → **repository** (truy vấn database). Đường đi của một con số: **database → công thức (Formula Engine) → API → giao diện**; khi số trên màn hình có vẻ sai, bạn truy ngược đúng đường này chứ không đoán từ tên biến (code cũ từng gọi cấp sản phẩm PH5 bằng nhãn "Brand"). Giai đoạn đầu chỉ cần bàn giao giao diện nên một số dữ liệu tạm (bản nháp, trạng thái Scenario) nằm ở localStorage. Nhóm dùng GitLab với hai repository frontend và backend, commit theo Conventional Commits; trước khi giao chạy typecheck, Vite build, unit test và HTTP test.',
      },
      {
        type: 'flow', title: 'Việc 1 · Lưu vết khi phân bổ và ghi đè forecast',
        nodes: [
          { h: 'Phân bổ từ trên xuống (Cascade)', who: 'Hệ thống', md: 'Số tổng của một cấp được chia xuống các cấp con theo tỷ trọng lịch sử.' },
          { h: 'Ghi đè hoặc khôi phục tỷ trọng', who: 'Người lập kế hoạch', md: 'Override tỷ trọng cho sát thực tế, hoặc Restore Original để về tỷ trọng gốc.' },
          { h: 'Ghi một bản lịch sử cho mỗi thao tác', who: 'Backend · phần bạn làm', md: 'Lưu dữ liệu đầu vào, tỷ trọng và giả định đã dùng, người chạy, thời điểm, chu kỳ (cycle), phiên bản (version). Mỗi lần tạo, sửa, xóa, ghi đè có một **phiên bản audit** riêng.' },
          { h: 'Xem chi tiết một lần chạy', who: 'Frontend · phần bạn làm', md: 'Cửa sổ chi tiết trên trang Data History: thông tin chung, tỷ trọng ghi đè đã áp dụng, giả định đi kèm. Bản thân trang Data History do bạn khác làm.' },
          { h: 'Sửa các ca lỗi', who: 'Bạn', md: 'Log không xuất hiện, bản ghi thiếu version, thiếu chi tiết của lần ghi đè.' },
        ],
      },
      {
        type: 'flow', title: 'Việc 2 · Tồn kho nhà phân phối và MOI',
        nodes: [
          { h: 'Nhập dữ liệu', who: 'Màn hình tồn kho', md: 'Import Excel theo file mẫu hoặc nhập qua form; xem trước và kiểm tra dữ liệu trước khi lưu.' },
          { h: 'Tính tồn cuối', who: 'Backend', md: '**Tồn cuối = Tồn đầu + Nhập (Sell-in) − Xuất (Sell-out)**, theo từng NPP và SKU.' },
          { h: 'Tính MOI', who: 'Backend', md: 'Sell-out bình quân = tổng Sell-out 12 tháng / 12. **MOI = Tồn cuối / Sell-out bình quân**. Cửa sổ 12 tháng có thể đi qua hai năm, ví dụ từ tháng 3 năm trước đến tháng 2 năm nay.' },
          { h: 'Không chia cho 0', who: 'Backend', md: 'Không đủ dữ liệu để tính thì trả trạng thái **thiếu dữ liệu**, không trả một con số sai.' },
          { h: 'Hiển thị', who: 'Frontend', md: 'Bảng dạng cây NPP → SKU → kỳ, mở/thu từng cấp, bộ lọc, thẻ số liệu tổng, thêm/sửa/xóa.' },
          { h: 'Chờ khách hàng chốt quy tắc', who: 'Khách hàng', md: 'Lấy nguồn Sell-out nào làm mẫu số, ngưỡng cảnh báo MOI, Min/Max, Safety Stock, Lead Time, MOQ còn chờ xác nhận. Vì vậy màn hình chạy trên **dữ liệu giả**, phần này xong khoảng 80%.' },
        ],
      },
      {
        type: 'flow', title: 'Việc 3 · Đưa kết quả Scenario lên Consensus và Adjustment',
        nodes: [
          { h: 'Chạy kịch bản (Run)', who: 'Trang Scenario · mentor làm', md: 'Ví dụ: tăng forecast 10% cho một nhóm sản phẩm.' },
          { h: 'Yêu cầu hiển thị', who: 'Consensus, Adjustment', md: 'Tháng hiện tại và các tháng tới trong phạm vi phải đổi số; tháng đã qua giữ số thực tế; bấm Stop thì về giá trị nền. Trạng thái kịch bản tách theo người dùng và chu kỳ.' },
          { h: 'Lỗi tìm thấy khi khảo sát', who: 'Bạn', md: 'Chu kỳ giữa các trang bị lệch nên bấm Run không đổi số; thiếu dữ liệu forecast tương lai nên ô vẫn trống; và Adjustment nhận số từ Consensus rồi lại áp tác động thêm lần nữa, tức là **cộng 10% hai lần**.' },
          { h: 'Cách sửa', who: 'Bạn', md: 'Chuẩn hóa cách chọn chu kỳ, cho các màn hình **dùng chung một luồng tính**, tách tác động của Scenario khỏi điều chỉnh tay.' },
          { h: 'Tô nổi bật ô bị đổi', who: 'Frontend', md: 'Ô chịu tác động được tô màu ở cả hai trang để người dùng thấy ngay chỗ nào đã đổi.' },
          { h: 'Kiểm bằng dữ liệu giả', who: 'Test', md: 'Forecast giả có tính tất định: cùng một khóa luôn ra cùng một số, và không lấy số thực tế làm forecast. Ví dụ 1.000 → Run +10% → Consensus và Adjustment đều là 1.100 → Stop → 1.000. Bộ test 82 test đạt, typecheck và build đạt.' },
        ],
      },
      {
        type: 'flow', title: 'Việc 4 · Kiểm thử công thức Baseline theo từng SKU',
        nodes: [
          { h: 'Hiểu các phương pháp', who: 'Formula Engine', md: 'SPLY (cùng kỳ năm trước), trung bình 3 tháng, 12 tháng, phương pháp 24 tháng, và Combined (kết hợp; công thức còn chờ xác nhận).' },
          { h: 'Đổi cấu trúc sản phẩm', who: 'Dự án', md: 'Cuối tháng 8, dự án đổi từ Brand/Sub-brand/Category sang phân cấp PH1–PH5, Material/SKU và DP Family. Bạn kiểm lại tham số truyền vào công thức: năm, chu kỳ, kênh, vùng, DP Family, cấp sản phẩm.' },
          { h: 'Nguyên tắc quan trọng nhất', who: 'Bạn', md: 'Baseline tính **riêng từng SKU**, không lấy số tổng của cả nhóm rồi gán giống nhau cho mọi SKU trong nhóm.' },
          { h: 'Các ca đặc biệt', who: 'Bạn', md: 'Số 0 hợp lệ khác với thiếu dữ liệu; đổi bộ lọc thì không giữ nhầm kết quả cũ; không gán Forecast bằng Baseline chỉ để màn hình có số. Nhóm 10 SKU mà chỉ 8 SKU đủ dữ liệu thì hiện **8/10**, không tạo số giả cho 2 SKU còn lại.' },
          { h: 'Kết quả', who: 'Test', md: '33/33 unit test và 24 HTTP subtest đạt.' },
        ],
      },
      {
        type: 'say', title: 'Hỏi: Cụ thể bạn làm phần nào trong hệ thống?',
        en: 'On the frontend, I built the Seasonal, Marketing Activities, Consensus Forecast and Adjustment screens, and the distributor inventory screen. I also improved the Supply screens. On the backend in Go, I added the audit log for forecast allocation, the inventory and MOI logic, and I tested the baseline formulas with another intern. The Scenario Forecast page and the Dashboard were built by my mentor. My part was to show the scenario results correctly on Consensus and Adjustment.',
        vi: 'Ở frontend, tôi làm các màn hình Seasonal, Marketing Activities, Consensus Forecast, Adjustment và màn hình tồn kho nhà phân phối, và chỉnh thêm các màn hình Supply. Ở backend viết bằng Go, tôi thêm phần lưu vết khi phân bổ forecast, logic tồn kho và MOI, và cùng một bạn thực tập kiểm thử công thức Baseline. Trang Scenario Forecast và Dashboard do mentor làm; phần của tôi là hiển thị đúng kết quả kịch bản trên Consensus và Adjustment.',
      },
      {
        type: 'say', title: 'Hỏi: Yêu cầu của khách hàng chưa rõ thì bạn làm sao?',
        en: 'This happened a lot. Many formulas, like the MOI warning levels and the conversion from Sell-in to Sell-out, needed several departments of the client to agree first. So I built the parts that were clear: the data structure, the Excel import and the screens. I did not invent business rules. I used mock data with a clear label, and I wrote down the open questions for the next client meeting.',
        vi: 'Chuyện này xảy ra nhiều. Nhiều công thức, như ngưỡng cảnh báo MOI hay cách chuyển Sell-in sang Sell-out, cần nhiều phòng ban của khách hàng thống nhất trước. Nên tôi làm trước phần đã rõ: cấu trúc dữ liệu, import Excel và giao diện. Tôi không tự đặt ra quy tắc nghiệp vụ. Tôi dùng dữ liệu giả có ghi chú rõ, và ghi lại các câu hỏi còn mở cho buổi họp tiếp theo với khách hàng.',
      },
      {
        type: 'say', title: 'Hỏi: Làm sao bạn tránh việc tác động bị cộng hai lần?',
        en: 'I found that Adjustment took the value from Consensus, which already included the scenario, and then applied the scenario again. So a ten percent increase became about twenty-one percent. I fixed it by using one shared calculation for both screens, and by keeping the scenario impact separate from manual adjustments. Then I tested Run and Stop with mock data. Both screens showed the same number, and Stop brought back the base value.',
        vi: 'Tôi phát hiện Adjustment lấy số từ Consensus, vốn đã có tác động kịch bản, rồi lại áp kịch bản thêm lần nữa. Nên tăng 10% thành khoảng 21%. Tôi sửa bằng cách cho hai màn hình dùng chung một luồng tính, và tách tác động kịch bản khỏi điều chỉnh tay. Sau đó tôi kiểm Run và Stop trên dữ liệu giả: hai màn hình ra cùng một số, và Stop đưa về giá trị nền.',
      },
      {
        type: 'say', title: 'Hỏi: Vì sao hệ thống dự báo cần lưu vết thao tác (audit trail)?',
        en: 'Many departments change the same numbers, so when a number changes, people must know who changed it, when, why, and in which version. For each allocation run or ratio override, we save the input data, the ratios, the user, the time, the cycle and the version. Each action gets its own audit version, and we never edit old records. This replaces the old problem with Excel files, where nobody knew who changed what.',
        vi: 'Nhiều phòng ban cùng sửa một bộ số, nên khi một con số đổi, phải biết ai đổi, lúc nào, vì sao, ở phiên bản nào. Với mỗi lần chạy phân bổ hay ghi đè tỷ trọng, chúng tôi lưu dữ liệu đầu vào, tỷ trọng, người làm, thời điểm, chu kỳ và phiên bản. Mỗi thao tác có một phiên bản audit riêng và bản ghi cũ không bao giờ bị sửa. Việc này giải quyết đúng vấn đề cũ của file Excel: không ai biết ai đã sửa gì.',
      },
      {
        type: 'say', title: 'Hỏi: Dùng dữ liệu giả có rủi ro gì?',
        en: 'The main risk is that someone thinks the demo numbers are real. So the mock data was clearly labeled. It was also deterministic: the same product and month always gave the same number, so tests were stable. And we never used actual sales as forecast numbers just to fill the screen, because that hides missing data.',
        vi: 'Rủi ro lớn nhất là có người tưởng số demo là số thật, nên dữ liệu giả luôn được ghi chú rõ. Nó cũng có tính tất định: cùng sản phẩm, cùng tháng luôn ra cùng một số, nên test ổn định. Và chúng tôi không lấy số bán thực tế làm forecast chỉ để màn hình có số, vì làm vậy sẽ che mất chỗ thiếu dữ liệu.',
      },
      {
        type: 'say', title: 'Hỏi: Bảng số liệu lớn theo sản phẩm và tháng, bạn hiển thị thế nào?',
        en: 'The screens are big tables: products in rows, and months, quarters, half years and the full year in columns. On the distributor inventory screen, I used a tree table, so users open a distributor only when they need the details. Totals are calculated from the rows below, not typed by hand, so the Total row cannot be edited. Quarter and year values are sums of the months. I also added filters, showed only the valid months, and fixed text overflow in cells.',
        vi: 'Các màn hình là bảng lớn: dòng là sản phẩm, cột là tháng, quý, nửa năm và cả năm. Ở màn hình tồn kho nhà phân phối, tôi dùng bảng dạng cây để người dùng chỉ mở một nhà phân phối khi cần xem chi tiết. Số tổng được tính từ các dòng bên dưới chứ không nhập tay, nên dòng Total không cho sửa. Quý và năm là tổng của các tháng. Tôi cũng thêm bộ lọc, chỉ hiện các tháng hợp lệ và sửa lỗi chữ tràn ô.',
      },
      {
        type: 'say', title: 'Hỏi: Khó nhất là gì, và bạn học được gì?',
        en: 'In the middle of the internship, the client did not accept the old interface, so the team rebuilt almost all screens. The product structure also changed, so I had to check my formulas and filters again. My biggest lesson is this: code that runs is not the same as a correct business rule. If the client has not confirmed a rule, I should not decide it alone.',
        vi: 'Giữa kỳ thực tập, khách hàng không chấp nhận giao diện cũ nên cả nhóm làm lại gần như toàn bộ màn hình. Cấu trúc sản phẩm cũng đổi, nên tôi phải kiểm lại công thức và bộ lọc. Bài học lớn nhất của tôi là: code chạy được chưa có nghĩa là quy tắc nghiệp vụ đã đúng. Quy tắc nào khách hàng chưa xác nhận thì tôi không nên tự chốt.',
      },
      {
        type: 'say', title: 'Hỏi: Nếu làm tiếp, bạn sẽ cải thiện gì?',
        en: 'First, I would move the temporary data, like drafts and scenario state, from the browser\'s localStorage to the backend, so it is shared and safe. Second, I would finish the monthly adjustment history on the server. Third, when the client confirms the formulas, I would build the MOI warnings and the Sell-in to Sell-out conversion, with tests for each rule.',
        vi: 'Thứ nhất, tôi sẽ chuyển dữ liệu tạm như bản nháp và trạng thái kịch bản từ localStorage của trình duyệt lên backend để dùng chung và an toàn. Thứ hai, tôi sẽ làm xong lịch sử điều chỉnh theo tháng ở server. Thứ ba, khi khách hàng xác nhận công thức, tôi sẽ làm cảnh báo MOI và phần chuyển Sell-in sang Sell-out, có test cho từng quy tắc.',
      },
      {
        type: 'warn', title: 'CV đang ghi rộng hơn việc thật: sửa CV hoặc kể cho đúng',
        md: '- CV ghi bạn làm module **Scenario Forecast** và overlay trên **Dashboard**. Thật ra trang Scenario Forecast và Dashboard do mentor làm. Phần của bạn là nối kết quả Scenario sang Consensus và Adjustment, tô ô bị đổi và sửa luồng giữa các màn hình. Nên sửa CV thành kiểu "integrated Scenario Forecast results into the Consensus Forecast and Adjustment screens".\n' +
          '- CV ghi **"Sell-in/Sell-out validation rules"**, nhưng báo cáo không có quy tắc kiểm tra Sell-in/Sell-out nào. Việc thật là công thức tồn kho và MOI (Sell-in là nhập, Sell-out là xuất), tách Seasonal Sell-In/Sell-Out, và khung Convert Logic còn chờ công thức.\n' +
          '- **Lịch sử điều chỉnh theo tháng** của Adjustment vẫn đang làm khi bạn kết thúc thực tập; lịch sử sửa thử nằm ở localStorage. Phần lưu vết đã xong là lưu vết phân bổ và ghi đè tỷ trọng.\n' +
          '- CV chưa ghi phần **backend Go và PostgreSQL** bạn có làm (lưu vết, tồn kho, Baseline). Nên thêm vào, nhất là khi ứng tuyển vị trí backend hay C++.\n' +
          '- Đừng nói hệ thống "đã go-live" hay "khách hàng đã nghiệm thu": trạng thái Implemented trong bảng kế hoạch chưa phải UAT. Đừng nêu chỉ tiêu nội bộ, mã sản phẩm thử nghiệm hay tên hệ thống nội bộ của khách hàng.',
      },
    ],
    quiz: [
      {
        q: 'Một NPP còn 1.600 hộp bút cuối kỳ, tổng Sell-out 12 tháng là 9.600 hộp. MOI là bao nhiêu?',
        options: ['0,5 tháng', '2 tháng', '6 tháng', '16 tháng'],
        answer: 1,
        explain: 'Sell-out bình quân = 9.600 / 12 = 800 hộp/tháng. MOI = 1.600 / 800 = 2 tháng: lượng tồn đủ bán trong 2 tháng.',
      },
      {
        q: 'Câu nào phân biệt đúng Sell-in và Sell-out?',
        options: [
          'Sell-in là hàng NPP bán ra, Sell-out là hàng công ty giao vào NPP',
          'Sell-in là hàng công ty bán vào NPP, Sell-out là hàng NPP bán ra cho cửa hàng, kênh bán',
          'Sell-in là hàng nhập từ nhà máy, Sell-out là hàng bị trả lại',
          'Hai từ cùng một nghĩa, chỉ khác tên gọi theo vùng',
        ],
        answer: 1,
        explain: 'Trong công thức tồn kho NPP: Tồn cuối = Tồn đầu + Nhập (Sell-in) − Xuất (Sell-out).',
      },
      {
        q: 'Forecast nền là 1.000, chạy kịch bản +10%. Consensus hiện 1.100 nhưng Adjustment hiện 1.210. Lỗi gì?',
        options: [
          'Làm tròn số sai ở Adjustment',
          'Adjustment lấy số đã có tác động từ Consensus rồi áp kịch bản thêm lần nữa',
          'Kịch bản chưa được bấm Stop',
          'Adjustment dùng nhầm số thực tế của tháng trước',
        ],
        answer: 1,
        explain: '1.000 × 1,1 × 1,1 = 1.210: tác động bị cộng hai lần. Cách sửa là cho hai trang dùng chung một luồng tính và tách tác động Scenario khỏi điều chỉnh tay.',
      },
      {
        q: 'Một nhóm có 10 SKU nhưng chỉ 8 SKU đủ dữ liệu để tính Baseline. Màn hình nên hiện gì?',
        options: [
          'Lấy Baseline trung bình của 8 SKU gán cho 2 SKU còn lại',
          'Hiện đúng 8/10 SKU có kết quả, không tạo số giả cho 2 SKU thiếu',
          'Ẩn cả nhóm cho tới khi đủ dữ liệu',
          'Gán Baseline của 2 SKU thiếu bằng 0',
        ],
        answer: 1,
        explain: 'Baseline tính riêng từng SKU. Thiếu dữ liệu khác với số 0, và không được bịa số chỉ để màn hình có số.',
      },
      {
        q: 'Vì sao trang Consensus Forecast không cho sửa trực tiếp?',
        options: [
          'Vì bảng quá lớn nên không render được ô nhập',
          'Vì đó là con số cuối cùng đã thống nhất; muốn chỉnh thì qua Adjustment, nơi có lưu lịch sử thay đổi',
          'Vì backend Go không hỗ trợ cập nhật dữ liệu',
          'Vì chỉ admin mới được xem trang này',
        ],
        answer: 1,
        explain: 'Consensus là kết quả sau phê duyệt. Điều chỉnh tay đi qua Adjustment để có lịch sử phục vụ audit và tách khỏi tác động tự động của Scenario.',
      },
      {
        q: 'Không đủ dữ liệu Sell-out để tính MOI của một NPP. Backend nên trả gì?',
        options: [
          'MOI = 0',
          'MOI = vô cùng',
          'Trạng thái "thiếu dữ liệu" thay vì chia cho 0',
          'Lấy MOI của tháng trước',
        ],
        answer: 2,
        explain: 'Trả số sai còn nguy hiểm hơn không trả số. Trạng thái thiếu dữ liệu cho người dùng biết cần bổ sung gì.',
      },
    ],
    cards: [
      'cv-aipower-star-modules', 'cv-aipower-star-overlay-audit', 'cv-aipower-star-validation-testing',
      'cv-aipower-react-ts-state-forms', 'cv-aipower-diff-highlight-history', 'cv-aipower-testing-business-rules',
    ],
    sources: [
      'https://react.dev/learn/thinking-in-react',
      'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
      'https://go.dev/doc/effective_go',
      'https://www.postgresql.org/docs/current/ddl.html',
      'https://vite.dev/guide/',
      'https://www.conventionalcommits.org/en/v1.0.0/',
      'https://en.wikipedia.org/wiki/Demand_forecasting',
      'https://en.wikipedia.org/wiki/Sales_and_operations_planning',
    ],
  },
];
