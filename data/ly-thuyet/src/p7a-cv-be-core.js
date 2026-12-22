/* Phần 7 (Chặng 1) · 4 bài Backend nền tảng theo Khung Sư Phạm 5 Tầng:
   (1) Từ điển đầu bài → (2) Hình dung đời thường & Sơ đồ → (3) Lý thuyết từng ý nhỏ + Code → (4) Phỏng vấn & Bẫy → (5) Quiz.
   Thứ tự học từ gốc lên: cv-node → cv-express → cv-joi → cv-auth.
   Chữ ¦ được đổi thành ` khi dựng bằng node scripts/build-ly-thuyet.js. */
'use strict';
const R = String.raw;
const box = (x, y, w, h, title, lines, opt) => Object.assign({ x, y, w, h, title, lines }, opt || {});
const grp = (x, y, w, h, tone) => ({ x, y, w, h, tone });
const ar = (pts, opt) => Object.assign({ pts }, opt || {});
const lbl = (x, y, t, anchor) => (anchor ? { x, y, t, anchor } : { x, y, t });
const hd = (x, y, t, anchor) => Object.assign(lbl(x, y, t, anchor), { bold: true });

module.exports = [
  // ================================================================ 1. cv-node
  {
    id: 'cv-node',
    part: 'cv-be',
    title: 'Node.js nền tảng: Event Loop, CPU-bound, Buffer/Stream, .env & Graceful Shutdown',
    minutes: 25,
    hook: 'Cả Travel Booking lẫn CopyPro đều chạy backend trên Node.js. Trước khi học Express hay JWT, mình cần hiểu server Node.js chạy thế nào để biết vì sao nó phục vụ được nhiều người cùng lúc và khi nào nó bị đơ.',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh hay gặp: Event Loop, non-blocking I/O, CPU-bound, Buffer, Stream, semver, lock file, Graceful Shutdown',
      'Hình dung mô hình 1 anh bồi bàn thông minh của Node.js và phân biệt Node.js với trình duyệt',
      'Nắm cách tránh làm đơ server (CPU-bound), chạy song song bằng Promise.all và quản lý bí mật qua .env',
      'Giải thích cách tắt server an toàn (Graceful Shutdown) trong CopyPro',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Engine V8**', 'Bộ máy chạy JavaScript cực nhanh (do Google làm cho Chrome)', 'Chạy toàn bộ code backend Node.js'],
          ['**Event Loop**', 'Vòng xoay phân việc giúp 1 luồng JS luân phiên xử lý nhiều việc đang chờ', 'Trái tim của Node.js'],
          ['**I/O không chặn (Non-blocking I/O)**', 'Gửi việc chờ (hỏi DB, gọi mạng) rồi đi làm việc khác ngay, không đứng đợi', 'Chờ MongoDB, Gemini, VNPay'],
          ['**CPU-bound**', 'Việc phải tự tính toán nặng (vòng lặp khổng lồ, giải nén, train ma trận)', 'Thuật toán ALS của Travel Booking'],
          ['**Buffer**', 'Một cục dữ liệu thô (byte) nạp hết vào RAM một lần', 'Đọc file PDF/DOCX vài MB ở CopyPro'],
          ['**Stream**', 'Đọc/ghi dữ liệu theo dòng chảy từng mảnh nhỏ, đỡ tốn RAM', 'Cần khi xử lý file rất lớn (trăm MB)'],
          ['**Lock file (yarn.lock)**', 'Tờ giấy ghim cứng đúng phiên bản mọi thư viện để mọi máy cài giống hệt nhau', 'Có trong cả 2 repo'],
          ['**Graceful Shutdown**', 'Tắt server từ từ: xử lý nốt khách đang dở, đóng DB sạch sẽ rồi mới tắt', '¦server.js¦ của CopyPro'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Anh bồi bàn thông minh của Node.js',
        md: 'Tưởng tượng quán ăn chỉ có **1 anh bồi bàn duy nhất** (1 luồng JavaScript chính):\n\n' +
          '- **Kiểu chờ cứng (Blocking):** Anh ta ghi order bàn 1 → đứng chết trân trước cửa bếp chờ nấu xong 10 phút → mang ra rồi mới đi hỏi bàn 2. Cả quán đứng đợi!\n' +
          '- **Kiểu Node.js (Non-blocking + Event Loop):** Anh ta ghi order bàn 1, đẩy vào bếp (**MongoDB, API Gemini, VNPay**), rồi **quay ra hỏi bàn 2, bàn 3 ngay**. Bếp nấu xong thì rung chuông báo (**callback / Promise**), anh ta bưng ra.\n\n' +
          '**Vậy khi nào quán bị tắc (CPU-bound)?** Khi anh bồi bàn tự đứng **gọt 50 kg khoai tây** ngay giữa sảnh (chạy vòng lặp nặng, ¦JSON.parse¦ file khổng lồ, mã hóa đồng bộ). Lúc đó không ai ra tiếp khách được nữa → cả server bị đơ!',
      },
      {
        type: 'sodo', title: 'Sơ đồ: Event Loop nhận nhiều request cùng lúc',
        w: 680, h: 240,
        groups: [grp(16, 18, 648, 204, 'be')],
        nodes: [
          box(34, 62, 146, 56, 'Nhiều khách gọi API', ['Khách 1, 2, 3 cùng lúc']),
          box(226, 62, 190, 64, '1 luồng JS (Event Loop)', ['Nhận đơn nhanh, KHÔNG', 'đứng chờ mạng hay DB']),
          box(470, 48, 174, 54, 'Việc chờ (I/O)', ['MongoDB, Gemini, VNPay'], { tone: 'ext' }),
          box(470, 128, 174, 64, 'Xong → báo lại', ['Trả kết quả về', 'cho đúng khách']),
        ],
        edges: [
          ar([[180, 90], [224, 90]]),
          ar([[416, 80], [468, 75]]),
          ar([[557, 102], [557, 126]]),
          ar([[470, 160], [321, 160], [321, 128]]),
        ],
        texts: [
          hd(34, 38, 'Cách Node.js phục vụ hàng trăm API mà không bị tắc'),
          lbl(442, 65, 'giao bếp', 'middle'),
          lbl(395, 175, 'rung chuông báo xong', 'middle'),
        ],
      },
      {
        type: 'table', title: '1. Node.js (Server) khác Trình duyệt (Browser) chỗ nào?',
        head: ['So sánh', 'Node.js (Server)', 'Trình duyệt (Browser)'],
        rows: [
          ['**Công cụ có sẵn**', '¦fs¦ (file), ¦process¦, ¦crypto¦, gọi mạng tự do không dính CORS', '¦window¦, ¦document¦ (DOM), ¦localStorage¦'],
          ['**An toàn giấu bí mật?**', '**Có** — chỗ cất ¦JWT_SECRET¦, API key Gemini/SerpApi, khóa VNPay', '**Không** — ai mở F12 DevTools cũng đọc sạch'],
          ['**Điểm mạnh**', 'Xử lý API nhiều I/O (đọc/ghi DB, gọi dịch vụ ngoài)', 'Hiển thị giao diện và tương tác người dùng'],
        ],
      },
      {
        type: 'text', title: '2. Cách né lỗi đơ server (CPU-bound) & Chạy song song Promise.all',
        md: '- **Tránh chặn Event Loop:** luôn dùng hàm bất đồng bộ (¦bcrypt.hash¦ thay vì ¦bcrypt.hashSync¦, ¦fs.promises¦ thay vì ¦fs.readFileSync¦). Việc tính nặng phải đẩy ra ngoài luồng request: chạy theo lịch (như thuật toán **ALS** của Travel Booking train 6 giờ/lần rồi lưu kết quả), dùng ¦worker_threads¦, hàng đợi job (Redis/BullMQ), hoặc tách service riêng.\n' +
          '- **Chạy song song bằng ¦Promise.all¦:** nếu có 3 lệnh hỏi DB độc lập nhau (mỗi lệnh 100ms), viết 3 dòng ¦await¦ nối đuôi sẽ mất **300ms**. Bọc trong ¦Promise.all([a(), b(), c()])¦ chạy cùng lúc chỉ còn **~100ms**!\n' +
          '  - CopyPro ¦GET /api/billing/me¦ lấy **gói + thống kê quota + hóa đơn** cùng lúc bằng ¦Promise.all¦.\n' +
          '  - Travel Booking chạy **content-based + ALS + độ phổ biến** song song bằng ¦Promise.all¦.',
      },
      {
        type: 'text', title: '3. Buffer vs Stream, npm/yarn & Biến môi trường (.env)',
        md: '- **Buffer vs Stream:**\n' +
          '  - **Buffer** = múc cả xô nước (nạp toàn bộ file vào RAM). CopyPro dùng ¦multer.memoryStorage()¦ đưa file PDF/DOCX vài MB vào ¦req.file.buffer¦ cho ¦pdf-parse¦/¦mammoth¦ đọc xong bỏ ngay.\n' +
          '  - **Stream** = dẫn nước qua ống chảy từng chút (Readable → ¦.pipe()¦ → Writable). File lớn hàng trăm MB bắt buộc dùng Stream để tránh tràn RAM.\n' +
          '- **¦package.json¦, Semver & Lock file:**\n' +
          '  - ¦dependencies¦ là gói cần khi chạy thật (¦express¦, ¦mongoose¦); ¦devDependencies¦ chỉ cần lúc code/build (¦nodemon¦, ¦typescript¦).\n' +
          '  - Ký hiệu ¦^4.21.2¦ (semver) cho phép tự nâng bản minor/patch (< 5.0.0). File khóa (¦yarn.lock¦ / ¦package-lock.json¦) ghim cứng đúng phiên bản để mọi máy cài giống nhau.\n' +
          '- **Biến môi trường (¦.env¦):** mọi mật khẩu DB, ¦JWT_SECRET¦, API key đều để trong ¦.env¦ (nạp bằng ¦dotenv¦ đầu ¦server.js¦) và ghi vào ¦.gitignore¦ để không bao giờ đẩy lên GitHub. Lên production nên kiểm biến bắt buộc lúc khởi động, thiếu thì dừng luôn.',
      },
      {
        type: 'example', title: '4. Graceful Shutdown trong CopyPro (server.js)', lang: 'js', run: false,
        code: R`require('dotenv').config(); // Nạp biến môi trường từ .env (không commit file này)

let server;
connectDB().then(() => {
  server = app.listen(PORT, () => console.log('Server ready on', PORT));
});

// Nhận lệnh tắt (Ctrl+C = SIGINT, hệ thống dừng container = SIGTERM)
function shutdown(signal) {
  console.log('Received', signal);
  if (server) {
    server.close(async () => {           // 1. Ngừng nhận khách mới, đợi khách đang dở làm xong
      await mongoose.connection.close(); // 2. Đóng kết nối MongoDB gọn gàng
      process.exit(0);                   // 3. Thoát sạch
    });
  }
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => { console.error(err); process.exit(1); });`,
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Vì sao chọn Node.js và xử lý tác vụ nặng thế nào?',
        en: 'Node.js runs JavaScript on V8 with a non-blocking, event-loop I/O model. It fits both of my projects because most requests wait on MongoDB, payment gateways, or AI APIs rather than heavy CPU work. Since heavy synchronous code can block the event loop, I keep heavy tasks off the request path—for instance, training the ALS recommender on a schedule—and run independent queries in parallel with Promise.all.',
        vi: 'Node.js chạy JS trên engine V8 theo mô hình I/O không chặn dựa trên event loop. Nó rất hợp cả 2 dự án vì đa số request chỉ chờ MongoDB, cổng thanh toán hoặc API AI chứ không tính CPU nặng. Vì code đồng bộ nặng có thể làm đơ event loop, em đẩy việc nặng ra ngoài luồng request—như chạy ALS theo lịch—và dùng Promise.all cho các truy vấn độc lập.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Nói "Node.js hoàn toàn chỉ có đúng 1 luồng":** Chuẩn hơn là **code JavaScript chạy trên 1 luồng chính (Event Loop)**, còn bên dưới ¦libuv¦ vẫn có thread pool (mặc định 4 luồng) xử lý đọc file, DNS, crypto.\n' +
          '- **Để fallback bí mật yếu kiểu ¦process.env.JWT_SECRET || "dev_change_me"¦ lên production:** Nên nói rõ hướng tốt hơn là bắt buộc phải có biến môi trường lúc khởi động, thiếu thì báo lỗi dừng server.',
      },
    ],
    quiz: [
      {
        q: 'Đoạn code nào sau đây có nguy cơ làm đơ (block) Event Loop của server Node.js khiến mọi người dùng khác phải chờ?',
        options: [
          'await User.findById(id)',
          'await fetch("https://serpapi.com/search.json")',
          'Vòng lặp đồng bộ duyệt và tính toán trên 50 triệu phần tử ngay trong controller',
          'Promise.all([getPlan(), getUsage(), getInvoices()])',
        ],
        answer: 2,
        explain: 'Ba phương án kia đều là I/O bất đồng bộ (nhả Event Loop trong lúc chờ). Vòng lặp CPU-bound đồng bộ giữ chặt luồng chính cho tới khi chạy xong.',
      },
      {
        q: 'Trong package.json ghi `"express": "^4.21.2"`, và repo có file `yarn.lock`. Ý nghĩa của `yarn.lock` là gì?',
        options: [
          'Khóa không cho ai chỉnh sửa code Express',
          'Ghim chính xác phiên bản từng gói (và gói con) để mọi máy và server cài ra giống hệt nhau',
          'Giấu API key khỏi Git',
          'Thay thế hoàn toàn file package.json',
        ],
        answer: 1,
        explain: 'Ký hiệu ^ cho phép cài bản minor/patch mới hơn; lock file ghim chính xác bản đã cài để tránh lỗi lệch phiên bản giữa máy dev và server.',
      },
      {
        q: 'Khi xử lý file tải lên lớn (ví dụ hàng trăm MB), vì sao nên dùng Stream thay vì đọc toàn bộ vào Buffer?',
        options: [
          'Vì Buffer không đọc được file nhị phân',
          'Vì Stream xử lý từng phần dữ liệu chảy qua nên không tốn RAM chứa cả file cùng lúc',
          'Vì Stream tự động mã hóa file',
          'Vì Node.js đã bỏ Buffer',
        ],
        answer: 1,
        explain: 'Buffer nạp toàn bộ file vào bộ nhớ một lần (phù hợp file nhỏ vài MB như PDF/DOCX trong CopyPro); Stream đọc–ghi từng mảnh nhỏ nên tiết kiệm RAM.',
      },
      {
        q: 'Graceful Shutdown (server.close → đóng MongoDB → exit) có tác dụng gì khi deploy bản mới hoặc tắt server?',
        options: [
          'Xóa toàn bộ database trước khi tắt',
          'Ngừng nhận request mới, chờ các request đang chạy hoàn tất rồi mới đóng DB và thoát an toàn',
          'Tự động tăng gấp đôi tốc độ API',
          'Khởi động lại server mà không cần code mới',
        ],
        answer: 1,
        explain: 'Nếu tắt đột ngột, request đang ghi đơn hàng hoặc đang thanh toán có thể bị cắt giữa chừng gây dữ liệu hỏng.',
      },
      {
        q: 'Có 3 truy vấn MongoDB hoàn toàn độc lập nhau (lấy gói, lấy quota, lấy hóa đơn), mỗi cái mất 100ms. Dùng `Promise.all` thay vì 3 lệnh `await` nối tiếp giúp giảm thời gian xuống khoảng bao nhiêu?',
        options: ['Vẫn 300ms', 'Khoảng 100ms (chạy song song)', '600ms', '0ms'],
        answer: 1,
        explain: 'Promise.all khởi chạy cả 3 truy vấn cùng lúc; tổng thời gian xấp xỉ bằng truy vấn chậm nhất (~100ms) thay vì cộng dồn 300ms.',
      },
    ],
    cards: [
      'cvt-node-what', 'cvt-node-cpu-bound', 'cvt-node-npm', 'cvt-node-env-config',
      'cvt-node-graceful-shutdown', 'cvt-node-streams-buffers', 'cvt-node-vs-browser', 'cvt-node-async-patterns',
    ],
    sources: [
      'https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick',
      'https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop',
      'https://nodejs.org/api/stream.html',
      'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all',
    ],
  },

  // ================================================================ 2. cv-express
  {
    id: 'cv-express',
    part: 'cv-be',
    title: 'Express.js & Bảo vệ API: Middleware, Router, Error Handler, Helmet, CORS, Rate-limit',
    minutes: 30,
    hook: 'Hiểu Node.js rồi, giờ tới Express — bộ khung nhận request và trả phản hồi của cả 2 dự án. Nắm chắc bài này (nhất là Middleware, CORS và Cookie) rồi qua bài JWT/SameSite phía sau sẽ thông suốt cực nhanh!',
    goals: [
      'Hiểu trước hết các thuật ngữ: Middleware, Router, params/query/body, asyncHandler, Helmet, CORS, credentials, Rate-limit, Session/Flash',
      'Hình dung đường đi của 1 request qua các trạm soát vé (Middleware) theo đúng thứ tự',
      'Nắm cách gom lỗi tập trung 4 tham số, bảo vệ API bằng Helmet/CORS/Rate-limit và mã HTTP REST',
      'Phân biệt MVC (Travel Booking) với MVC + Service Layer (CopyPro)',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Middleware**', 'Một trạm kiểm tra đứng dọc đường đi của request, kiểm xong thì bấm ¦next()¦ cho đi tiếp', 'Mọi route trong Express'],
          ['**Router**', 'Bảng chia làn đường gom các URL chung chủ đề (vd toàn bộ đường dẫn ¦/api/auth/*¦)', 'Tách thư mục ¦routes/¦'],
          ['**CORS**', 'Luật trình duyệt hỏi server: *"Trang web ở địa chỉ A có được gọi API của server B không?"*', 'Next.js (3000) gọi Express (4000)'],
          ['**credentials: true**', 'Bật cho phép gửi kèm **cookie đăng nhập** qua CORS (cấm đi chung với ¦origin: "*"¦)', '¦cors()¦ của CopyPro'],
          ['**Helmet**', 'Thư viện tự gắn sẵn mũ bảo hiểm (các HTTP header bảo mật chống tấn công web cơ bản)', 'Đầu ¦app.js¦ của CopyPro'],
          ['**Rate-limit**', 'Chặn 1 người/IP bấm quá nhiều lần trong ít phút (vd thử mật khẩu 20 lần/15 phút)', '¦loginLimiter¦, ¦otpLimiter¦'],
          ['**asyncHandler**', 'Vỏ bọc bắt lỗi trong hàm ¦async¦ của Express 4 để request không bị treo im lìm', 'Mọi controller CopyPro'],
          ['**Session & Flash**', 'Nhớ tạm 1 câu thông báo trên server để hiện đúng 1 lần sau khi chuyển trang rồi xóa', 'Travel Booking (báo đặt tour xong)'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Đi qua 5 cổng an ninh sân bay',
        md: 'Một request gửi lên server Express giống **hành khách đi qua các cổng ở sân bay** từ trên xuống dưới:\n\n' +
          '1. **Cổng bảo vệ ngoài cùng (`helmet`, `cors`, `morgan`):** Đeo mũ bảo hiểm, kiểm tra xem bạn có đi từ đúng cửa frontend cho phép không, ghi sổ nhật ký.\n' +
          '2. **Cổng mở hành lý (`express.json`, `cookie-parser`):** Mở vali JSON (tối đa 1 MB) và đọc mẩu giấy cookie mang theo.\n' +
          '3. **Cổng soát vé & kiểm đồ (`rate-limit`, `protect`, `Joi`):** Chặn người spam quá nhanh, kiểm vé đăng nhập, kiểm dữ liệu gửi lên có hợp lệ không.\n' +
          '4. **Quầy phục vụ chính (`Controller → Service`):** Xử lý nghiệp vụ (tạo bài AI, đặt tour…) rồi trả kết quả.\n' +
          '5. **Phòng giải quyết sự cố ở cuối hành lang (`notFound 404` & `errorHandler`):** Bất kỳ cổng nào phía trên báo lỗi ¦next(err)¦ đều dồn hết về phòng này để trả JSON lỗi gọn gàng!\n\n' +
          '→ **Vì sao thứ tự cực kỳ quan trọng?** Nếu bạn đặt cổng mở hành lý (¦express.json()¦) **sau** quầy phục vụ thì vào Controller ¦req.body¦ sẽ bị ¦undefined¦! Còn đặt phòng sự cố (¦errorHandler¦) lên đầu thì không bắt được lỗi phía sau.',
      },
      {
        type: 'sodo', title: 'Sơ đồ đường đi của Request qua chuỗi Middleware',
        w: 680, h: 250,
        groups: [grp(14, 24, 652, 206, 'be')],
        nodes: [
          box(28, 66, 114, 66, '1. Bảo vệ đầu', ['helmet, cors', 'morgan']),
          box(164, 66, 114, 66, '2. Mở hành lý', ['json (1MB)', 'cookie-parser']),
          box(300, 66, 114, 66, '3. Soát vé', ['rate-limit,', 'protect, Joi']),
          box(436, 66, 104, 66, '4. Xử lý', ['Controller', '→ Service']),
          box(560, 66, 94, 66, '5. Trả về', ['200 / 201']),
          box(300, 158, 354, 54, '6. Phòng sự cố cuối: notFound (404) → errorHandler(err, req, res, next)', ['Mọi lỗi ném bằng next(err) dồn về đây trả JSON thống nhất']),
        ],
        edges: [
          ar([[142, 99], [162, 99]]),
          ar([[278, 99], [298, 99]]),
          ar([[414, 99], [434, 99]]),
          ar([[540, 99], [558, 99]]),
          ar([[357, 132], [357, 156]], { dashed: true }),
          ar([[488, 132], [488, 156]], { dashed: true }),
        ],
        texts: [
          hd(28, 44, 'Thứ tự đăng ký trong app.js (từ trái sang phải)'),
          lbl(422, 146, 'có lỗi → next(err)', 'middle'),
        ],
      },
      {
        type: 'text', title: '1. Router và 3 chỗ lấy dữ liệu: params, query, body',
        md: '- **¦express.Router()¦:** gom route theo từng mảng cho dễ bảo trì (CopyPro: ¦/api/auth/admin¦, ¦/api/admin/users¦; Travel Booking: nhánh khách ¦/¦ và nhánh admin theo ¦pathAdmin¦).\n' +
          '- **¦req.params¦:** phần động nằm ngay trong đường dẫn — vd ¦/tour/detail/:slug¦ → ¦req.params.slug¦.\n' +
          '- **¦req.query¦:** phần sau dấu ¦?¦ dùng để lọc/phân trang — vd ¦?page=2&sort=price¦.\n' +
          '- **¦req.body¦:** dữ liệu gửi lên trong thân POST/PATCH. Cần ¦express.json({ limit: "1mb" })¦ (CopyPro chặn payload > 1MB chống tràn RAM) hoặc ¦express.urlencoded()¦ đứng trước. ¦morgan("dev")¦ in log mỗi request (method, URL, status, thời gian).',
      },
      {
        type: 'example', title: '2. asyncHandler (Express 4) & Error Handler 4 tham số (CopyPro)', lang: 'js', run: false,
        code: R`// Express 4 KHÔNG tự bắt lỗi Promise trong hàm async → phải bọc asyncHandler
// (Lưu ý: Travel Booking dùng Express 5 đã tự động đẩy lỗi async sang next)
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Đặt CUỐI CÙNG trong app.js — BẮT BUỘC đủ 4 tham số (err, req, res, next)
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON payload' });
  }
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(err.errors ? { errors: err.errors } : {}),
  });
}`,
      },
      {
        type: 'table', title: '3. Bộ 3 bảo vệ API: Helmet, CORS & Express-rate-limit',
        head: ['Thư viện', 'Chặn mối nguy nào?', 'Cấu hình thật trong CopyPro'],
        rows: [
          ['**helmet**', 'Gắn loạt header bảo mật (CSP, ¦X-Content-Type-Options¦, chống nhúng iframe clickjacking)', 'Gọi ¦app.use(helmet())¦ ngay đầu ¦app.js¦'],
          ['**cors**', 'Chỉ cho đúng domain frontend được trình duyệt cho phép gọi API', '¦origin: FRONTEND_URL¦ kèm ¦credentials: true¦. **Nhớ:** đã bật ¦credentials: true¦ thì **cấm dùng ¦origin: "*"¦**!'],
          ['**express-rate-limit**', 'Chống dò mật khẩu brute-force & spam gửi mã OTP', '¦loginLimiter¦: 20 req/15 phút · ¦otpLimiter¦: 10 req/10 phút → vượt trả **429**. Sau proxy nhớ bật ¦trust proxy¦; nhiều server thì dùng store Redis.'],
        ],
      },
      {
        type: 'table', title: '4. Mã HTTP REST hay dùng & Session/Flash (Travel Booking)',
        head: ['Mã HTTP', 'Nghĩa dễ nhớ', 'Ví dụ thật trong 2 dự án'],
        rows: [
          ['**200 / 201**', 'Thành công / Tạo mới xong', 'Xem danh sách (200), đăng ký hoặc tạo bài (201)'],
          ['**400**', 'Dữ liệu gửi lên bị sai', 'Sai email ở Joi, gửi JSON bị lỗi cú pháp'],
          ['**401 / 403**', 'Chưa đăng nhập / Không đủ quyền', 'Thiếu JWT (401), gói Free gọi model Pro hoặc sai vai trò (403)'],
          ['**404 / 409**', 'Không tìm thấy / Xung đột dữ liệu', 'Sai slug tour (404), trùng email hoặc mua lại đúng gói đang dùng (409)'],
          ['**429 / 502**', 'Gọi quá giới hạn / Dịch vụ ngoài chết', 'Hết quota token hoặc spam OTP (429), AI provider lỗi (502)'],
        ],
        note: '**express-session + express-flash** trong Travel Booking: cookie đã ký (¦resave: false, saveUninitialized: false¦, sống 1 giờ) **chỉ dùng để hiện thông báo 1 lần sau khi redirect** (vd *"Đặt tour thành công"*), không dùng để đăng nhập.',
      },
      {
        type: 'compare', title: '5. Kiến trúc thư mục: MVC (Travel Booking) vs MVC + Service Layer (CopyPro)',
        leftLabel: 'Travel Booking (MVC + SSR)',
        rightLabel: 'CopyPro (REST + Service Layer)',
        left: R`Route (/tour/detail/:slug)
  → Middleware (Joi, auth)
  → Controller (xử lý + gọi Model)
  → Model (Mongoose)
  → View (res.render file .pug → HTML)`,
        right: R`Route (/api/contents/generate)
  → Middleware (protect, Joi, rate-limit)
  → Controller (mỏng: lấy req, trả JSON)
  → Service (nghiệp vụ: quota, AI, đạo văn)
  → Model (Mongoose) → trả JSON cho Next.js`,
        note: 'Tách thêm lớp **Service** giúp Controller gọn, nghiệp vụ phức tạp dễ tái dùng và viết test riêng mà không cần giả lập ¦req/res¦.',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: CORS với cookie hoạt động sao? Sao không để origin "*"?',
        en: 'When the browser sends cookies across origins using withCredentials: true, the CORS specification forbids a wildcard origin "*". So in CopyPro I allow only FRONTEND_URL with credentials: true. I also place helmet, a 1MB JSON limit, cookie-parser, and rate limiting before my routes, and put a four-parameter error handler at the very end.',
        vi: 'Khi trình duyệt gửi cookie giữa hai địa chỉ khác nhau bằng withCredentials: true, chuẩn CORS cấm dùng origin "*". Nên ở CopyPro em chỉ cho đúng FRONTEND_URL kèm credentials: true. Em cũng đặt helmet, giới hạn JSON 1MB, cookie-parser và rate-limit trước các route, còn cuối cùng là bộ bắt lỗi 4 tham số tập trung.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Viết ¦errorHandler(err, req, res)¦ thiếu tham số ¦next¦:** Express chỉ nhận diện bộ bắt lỗi khi hàm khai báo **đủ 4 tham số** ¦(err, req, res, next)¦!\n' +
          '- **Middleware quên gọi ¦next()¦ mà cũng không trả ¦res.json()¦:** Request sẽ bị treo đứng im cho tới khi timeout.',
      },
    ],
    quiz: [
      {
        q: 'Vì sao Express biết một hàm middleware là bộ xử lý lỗi tập trung (error-handling middleware)?',
        options: [
          'Vì tên hàm bắt buộc là errorHandler',
          'Vì nó khai báo đúng 4 tham số (err, req, res, next) và đặt sau các route',
          'Vì nó dùng từ khóa try/catch bên trong',
          'Vì nó đặt ở dòng đầu tiên của app.js',
        ],
        answer: 1,
        explain: 'Express kiểm tra số lượng tham số (function.length === 4) để phân biệt middleware lỗi với middleware thường.',
      },
      {
        q: 'CopyPro bật `credentials: true` trong CORS để frontend gửi được cookie JWT. Nếu đặt `origin: "*"` thì điều gì xảy ra?',
        options: [
          'Chạy bình thường cho mọi trang web',
          'Trình duyệt chặn request vì chuẩn CORS cấm dùng wildcard "*" khi bật credentials',
          'Server Express không khởi động được',
          'Cookie tự chuyển sang localStorage',
        ],
        answer: 1,
        explain: 'Vì lý do bảo mật, trình duyệt bắt buộc server phải ghi rõ origin cụ thể (vd FRONTEND_URL) khi Access-Control-Allow-Credentials là true.',
      },
      {
        q: 'Vì sao CopyPro (Express 4) phải bọc mọi controller `async` trong hàm `asyncHandler`?',
        options: [
          'Để controller chạy nhanh gấp đôi',
          'Vì Express 4 không tự bắt Promise bị reject trong hàm async nên request sẽ treo nếu không gọi next(err)',
          'Vì JavaScript không hỗ trợ async trong Express',
          'Để tự động ghi log vào MongoDB',
        ],
        answer: 1,
        explain: 'Trong Express 4, lỗi ném trong hàm async không tự chuyển tới errorHandler; asyncHandler bắt .catch(next) để đẩy lỗi xuống. Express 5 đã tự xử lý việc này.',
      },
      {
        q: 'Trong CopyPro, nếu người dùng mua lại đúng gói dịch vụ mình đang sử dụng, API trả mã HTTP nào?',
        options: ['200 OK', '401 Unauthorized', '409 Conflict', '502 Bad Gateway'],
        answer: 2,
        explain: '409 Conflict dùng cho tình huống xung đột trạng thái tài nguyên hiện tại (vd trùng email khi đăng ký, mua lại gói đang kích hoạt).',
      },
      {
        q: 'Trong Travel Booking, `express-session` và `express-flash` được dùng để làm gì?',
        options: [
          'Thay thế JWT để xác thực đăng nhập',
          'Lưu thông báo tạm hiện một lần sau khi chuyển trang (redirect)',
          'Lưu danh sách tour gợi ý',
          'Giới hạn số request đăng nhập',
        ],
        answer: 1,
        explain: 'Travel Booking đăng nhập bằng JWT cookie HttpOnly; express-session + flash chỉ dùng để hiện thông báo 1 lần sau redirect.',
      },
    ],
    cards: [
      'cvt-express-middleware', 'cvt-express-routing', 'cvt-express-error-handling', 'cvt-express-async-handler',
      'cvt-express-helmet-cors', 'cvt-express-rate-limit', 'cvt-express-rest-status', 'cvt-express-body-parsing',
      'cvt-express-session-flash', 'cvt-express-mvc',
    ],
    sources: [
      'https://expressjs.com/en/guide/using-middleware.html',
      'https://expressjs.com/en/guide/error-handling.html',
      'https://helmetjs.github.io/',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status',
    ],
  },

  // ================================================================ 3. cv-joi
  {
    id: 'cv-joi',
    part: 'cv-be',
    title: 'Joi & Kiểm tra dữ liệu: Validate ở Server, stripUnknown, Mass Assignment & so với Mongoose',
    minutes: 20,
    hook: 'Trước khi cho dữ liệu của khách đi vào bước đăng nhập hay lưu Database, cần có một anh bảo vệ kiểm tra từng món hàng gửi lên. Bài này giải thích Joi hoạt động thế nào và chặn lỗ hổng nhồi lén dữ liệu (Mass Assignment) ra sao.',
    goals: [
      'Hiểu trước hết các chữ tiếng Anh: Validation, Schema, abortEarly, stripUnknown, Mass Assignment, Whitelist',
      'Giải thích vì sao frontend đã kiểm form rồi mà server vẫn bắt buộc phải dùng Joi',
      'Hiểu rõ lỗ hổng Mass Assignment và cách chặn bằng stripUnknown + chọn trường tường minh',
      'Phân biệt vai trò của Joi (biên API) với Mongoose validation (biên Database)',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: các chữ tiếng Anh sẽ gặp',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Gặp ở đâu trong dự án?'],
        rows: [
          ['**Validation**', 'Kiểm tra xem dữ liệu gửi lên có đúng định dạng, đủ dài, đúng kiểu không', 'Mọi API tạo/sửa/đăng nhập'],
          ['**Schema (Joi)**', 'Bản danh sách quy tắc mô tả dữ liệu hợp lệ (vd email phải có @, mật khẩu ≥ 8 ký tự)', 'Thư mục ¦validations/¦'],
          ['**abortEarly: false**', 'Đừng dừng ở lỗi đầu tiên — hãy kiểm hết tất cả các ô rồi báo một lượt', 'Middleware ¦validate()¦ CopyPro'],
          ['**stripUnknown: true**', 'Gặp trường lạ không có trong danh sách quy tắc thì **tự xóa sạch**', 'Chặn kẻ xấu nhồi lén trường lạ'],
          ['**Mass Assignment**', 'Lỗ hổng kẻ xấu lén gửi thêm ¦role: "admin"¦ hay ¦status: "paid"¦ vào body rồi server lưu thẳng vào DB', 'Rủi ro nếu lưu bừa ¦req.body¦'],
          ['**Whitelist**', 'Chỉ cho phép đúng những trường được ghi tên trong danh sách an toàn', 'Chọn ¦{ name, avatar }¦ tường minh'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Anh bảo vệ cổng nhà kiểm đồ',
        md: 'Tưởng tượng bạn mở cửa hàng nhận đơn đặt hàng:\n' +
          '- **Kiểm tra ở Frontend (React Hook Form / JustValidate)** giống **tờ hướng dẫn điền đơn dán ngoài cửa**: giúp khách tử tế điền nhanh, đỡ sai sót. Nhưng kẻ xấu có thể **không đi qua cửa chính** mà gửi thẳng thư tay bằng **Postman / curl** vào thẳng hậu trường (API backend)!\n' +
          '- **Joi ở Backend** là **anh bảo vệ đứng ngay cửa sau**: mở từng gói hàng ra kiểm — thiếu tên hay sai email thì đuổi về ngay (**400 Bad Request**); thấy kẻ xấu lén nhét tờ giấy *"cho tui làm Admin"* (**Mass Assignment**) thì anh bảo vệ xé vứt luôn (**¦stripUnknown: true¦**) trước khi đưa vào trong!',
      },
      {
        type: 'example', title: '1. Schema Joi & Middleware validate() dùng chung (CopyPro)', lang: 'js', run: false,
        code: R`const Joi = require('joi');

// 1. Bản quy tắc (Schema): chỉ định rõ từng trường được phép
const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().trim().email().required(),
  password: Joi.string().min(8).pattern(/[A-Z]/).pattern(/[0-9]/).required()
    .messages({ 'string.min': 'Mật khẩu phải từ 8 ký tự trở lên' }),
});

// 2. Middleware gắn vào mọi route trước khi tới Controller
function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,  // báo ĐỦ mọi lỗi trong 1 lần trả về
      stripUnknown: true, // XÓA SẠCH mọi trường lạ (như role, status)
    });
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.details.map(d => d.message),
      });
    }
    req.body = value; // QUAN TRỌNG: thay req.body bằng bản đã lọc sạch!
    next();
  };
}`,
        note: 'Travel Booking cũng dùng Joi kèm ¦.messages()¦ báo lỗi tiếng Việt (mật khẩu ≥ 8 ký tự gồm chữ hoa, thường, số, ký tự đặc biệt).',
      },
      {
        type: 'compare', title: '2. Lỗ hổng Mass Assignment: Lưu thẳng req.body vs Lọc Whitelist',
        leftLabel: 'NGUY HIỂM: lưu thẳng req.body',
        rightLabel: 'AN TOÀN: Joi stripUnknown + nhặt từng trường',
        left: R`// Khách mở Postman tự gửi thêm trường lạ:
// { "name": "An", "role": "admin", "status": "paid" }

await User.findByIdAndUpdate(
  req.user._id,
  req.body // LỖ HỔNG! Tự biến mình thành Admin!
);`,
        right: R`// Joi schema chỉ khai báo { name, avatar }
// stripUnknown: true tự xóa sạch "role", "status"

const { name, avatar } = req.body; // whitelist tường minh
await User.findByIdAndUpdate(
  req.user._id,
  { name, avatar }
);`,
      },
      {
        type: 'table', title: '3. Có Joi rồi sao dưới Database vẫn cần Mongoose Validation?',
        head: ['So sánh', 'Joi (Cửa vào API)', 'Mongoose Validation (Cửa vào Database)'],
        rows: [
          ['**Chạy lúc nào?**', 'Ngay middleware, **trước** khi vào controller/service', 'Lúc gọi ¦.save()¦ / ¦.create()¦ ghi xuống MongoDB'],
          ['**Việc chính**', 'Kiểm body/query/params, xóa trường lạ, trả lỗi 400 đẹp', 'Chốt chặn cuối bảo vệ dữ liệu sạch trong DB'],
          ['**Chặn được bug nội bộ?**', 'Không (nếu code service khác tự gọi ¦Model.create¦)', '**Có** — mọi đường ghi qua Model đều bị kiểm'],
          ['**Kết luận**', '**Dùng cả 2 lớp:** Joi chặn sớm & trả lỗi thân thiện; Mongoose làm lưới bảo vệ cuối cùng.', ''],
        ],
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Client đã kiểm form rồi, sao còn cần cả Joi lẫn Mongoose?',
        en: 'Client validation is only for good user experience, because anyone can call the API directly with Postman. So on the server I validate every request at the API boundary with a reusable Joi middleware using abortEarly: false and stripUnknown: true. That returns clear 400 errors and blocks mass assignment by dropping unexpected fields like role or status. Mongoose validation remains as the final safety net before writing to MongoDB.',
        vi: 'Validate ở client chỉ để người dùng thấy phản hồi nhanh thôi, vì ai cũng gọi thẳng API bằng Postman được. Nên ở server em đặt middleware Joi dùng chung với abortEarly: false và stripUnknown: true để gom đủ lỗi 400 và chặn mass assignment bằng cách xóa sạch trường lạ như role hay status. Còn Mongoose validation đóng vai trò lớp bảo vệ cuối trước khi lưu xuống MongoDB.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Gọi ¦schema.validate(req.body)¦ nhưng quên gán lại ¦req.body = value¦:** Lúc đó ¦stripUnknown¦ và ¦.trim()¦ chỉ làm sạch biến ¦value¦, còn ¦req.body¦ vẫn giữ nguyên trường lạ!\n' +
          '- **Trong Mongoose:** ¦findByIdAndUpdate¦ mặc định **không chạy** validator của schema trừ khi truyền ¦{ runValidators: true }¦ — nên càng cần Joi chặn từ đầu.',
      },
    ],
    quiz: [
      {
        q: 'Tùy chọn `stripUnknown: true` trong Joi làm gì và giúp phòng chống lỗ hổng nào?',
        options: [
          'Xóa tất cả khoảng trắng thừa; chống XSS',
          'Loại bỏ các trường không khai báo trong schema; chống Mass Assignment',
          'Dừng ngay ở lỗi đầu tiên; tăng tốc API',
          'Tự động mã hóa các trường chuỗi; chống lộ DB',
        ],
        answer: 1,
        explain: 'stripUnknown: true loại bỏ các trường ngoài danh sách cho phép (như role: "admin"), ngăn kẻ xấu ghi đè trường nhạy cảm.',
      },
      {
        q: 'Tùy chọn `abortEarly: false` trong Joi dùng để làm gì?',
        options: [
          'Bỏ qua toàn bộ lỗi và cho request đi tiếp',
          'Kiểm hết mọi trường rồi gom toàn bộ lỗi trả về một lần thay vì dừng ở lỗi đầu tiên',
          'Chặn request quá 15 giây',
          'Tự động gọi next() không cần kiểm tra',
        ],
        answer: 1,
        explain: 'Mặc định Joi dừng ngay khi gặp lỗi đầu tiên; abortEarly: false giúp frontend hiện hết tất cả lỗi trên form cùng lúc.',
      },
      {
        q: 'Nếu frontend (React Hook Form) đã kiểm tra email và mật khẩu rất kỹ, backend có thể bỏ Joi được không?',
        options: [
          'Có, để đỡ chạy kiểm tra hai lần',
          'Chỉ bỏ được nếu dùng HTTPS',
          'Không, vì kẻ xấu có thể gọi thẳng API bằng Postman/curl bỏ qua giao diện frontend',
          'Có, nếu đã dùng TypeScript ở frontend',
        ],
        answer: 2,
        explain: 'Client-side validation chỉ phục vụ UX. Bảo mật luôn phải kiểm tra ở server.',
      },
      {
        q: 'Vì sao nên giữ cả Joi ở biên API lẫn Mongoose validation ở tầng Model?',
        options: [
          'Vì Joi không kiểm được chuỗi còn Mongoose không kiểm được số',
          'Joi chặn sớm dữ liệu request và trả lỗi 400 rõ ràng; Mongoose là lớp bảo vệ cuối cùng kể cả khi dữ liệu được ghi từ logic nội bộ',
          'Vì Express bắt buộc phải có cả hai mới chạy được',
          'Để thay thế hoàn toàn JWT',
        ],
        answer: 1,
        explain: 'Hai lớp bổ trợ nhau ở hai tầng khác nhau: biên HTTP (Joi) và biên Database (Mongoose).',
      },
    ],
    cards: [
      'cvt-joi-why-server', 'cvt-joi-schema', 'cvt-joi-middleware', 'cvt-joi-mass-assignment', 'cvt-joi-vs-mongoose',
    ],
    sources: [
      'https://joi.dev/api/',
      'https://mongoosejs.com/docs/validation.html',
      'https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html',
    ],
  },

  // ================================================================ 4. cv-auth
  {
    id: 'cv-auth',
    part: 'cv-be',
    title: 'Xác thực & Bảo mật: JWT, Cookie HttpOnly, SameSite, bcrypt, OTP, RBAC, XSS/CSRF',
    minutes: 35,
    hook: 'Bài này có rất nhiều chữ tiếng Anh dễ làm rối (JWT, Cookie, HttpOnly, SameSite, lax, strict, XSS, CSRF, bcrypt, RBAC…). Mình đọc bảng từ điển ở ngay đầu trước cho quen mặt từng chữ, rồi xem hình minh họa đời thường, xong mới đi vào chi tiết từng phần nha!',
    goals: [
      'Hiểu gọn nghĩa tiếng Việt của mọi chữ tiếng Anh bảo mật trước khi học sâu (đặc biệt HttpOnly, SameSite lax/strict, XSS, CSRF)',
      'Hình dung cấu tạo 3 phần của JWT (Header.Payload.Signature) và hiểu vì sao không ai sửa giả mạo được',
      'Nắm rõ vì sao 2 dự án cất JWT trong Cookie HttpOnly thay vì localStorage, và sự khác nhau giữa luồng JWT của CopyPro vs Travel Booking',
      'Giải thích được bcrypt (salt + cost), OTP an toàn, phân quyền RBAC, NoSQL Injection và Open Redirect',
    ],
    sections: [
      {
        type: 'table', title: 'Từ điển đầu bài: đọc bảng này trước để hết bị rối chữ tiếng Anh!',
        head: ['Thuật ngữ', 'Nói tiếng Việt siêu dễ hiểu', 'Dùng làm gì trong dự án?'],
        rows: [
          ['**Authentication (AuthN)**', 'Chứng minh **bạn là ai** (đăng nhập bằng mật khẩu / kiểm vé). Sai → **401**', 'Middleware ¦protect()¦ kiểm JWT'],
          ['**Authorization (AuthZ)**', 'Kiểm tra **bạn được làm gì** (khách hay admin, có quyền xóa không). Sai → **403**', '¦requireRole¦ / ¦authorizeByPath¦'],
          ['**JWT**', '**Tấm vé vào cổng có đóng dấu chìm** gồm 3 khúc ¦header.payload.signature¦', 'Đăng nhập cả 2 dự án'],
          ['**Cookie**', '**Mẩu giấy nhớ nhỏ** server đưa cho trình duyệt cất hộ, lần sau quay lại trình duyệt tự móc ra gửi kèm', 'Giữ JWT (¦copypro_auth¦, ¦tokenUser¦)'],
          ['**HttpOnly**', 'Cờ bảo mật: nhét cookie vào **phong bì khóa kín**, code JavaScript trên trang không mở đọc trộm được', 'Chống mất JWT khi dính XSS'],
          ['**Secure**', 'Cờ bảo mật: chỉ cho phép gửi cookie qua đường truyền mã hóa **HTTPS**', 'Bật khi chạy thật (production)'],
          ['**SameSite (strict / lax / none)**', 'Luật quy định: *"khi bạn đi từ một trang web LẠ sang trang mình, trình duyệt có được tự móc cookie ra gửi kèm không?"*', 'Chống tấn công CSRF (xem kỹ mục 3)'],
          ['**XSS**', 'Kẻ xấu **lén nhét code JavaScript độc** vào trang web của bạn để đọc trộm dữ liệu trên trình duyệt nạn nhân', 'Chống bằng escape + Cookie HttpOnly'],
          ['**CSRF**', 'Kẻ xấu **lừa bạn vào trang web lạ**, rồi trang lạ âm thầm mượn cookie đang có sẵn của bạn để gửi lệnh sang web thật (kiểu lừa ký lệnh chuyển tiền)', 'Chống bằng cờ ¦SameSite¦ + CORS chặt'],
          ['**bcrypt & Salt**', 'Máy xay mật khẩu 1 chiều (không dịch ngược được), trộn thêm **muối (salt) ngẫu nhiên** để 2 mật khẩu giống nhau vẫn ra 2 chuỗi khác nhau', 'Lưu mật khẩu & mã OTP trong MongoDB'],
          ['**RBAC**', 'Phân quyền theo **vai trò** (Người → Vai trò → Quyền), không gán lắt nhắt cho từng người', 'Bảng ¦Role/Permission¦ (Travel), 6 role admin (CopyPro)'],
          ['**Open Redirect**', 'Lỗi chuyển hướng bừa theo link ¦?returnTo=https://trang-gia.com¦ sau khi đăng nhập', 'Chặn bằng ¦getSafeReturnTo()¦ (Travel)'],
        ],
      },
      {
        type: 'text', title: 'Hình dung đời thường: Tấm vé concert + Cái phong bì khóa kín',
        md: 'Tưởng tượng bạn đi xem concert (đăng nhập vào CopyPro / Travel Booking):\n\n' +
          '1. **Lúc mua vé (Đăng nhập):** Bạn đưa email + mật khẩu. Bảo vệ so mật khẩu (¦bcrypt¦) thấy đúng, liền in cho bạn một **tấm vé JWT** ghi: *"Khách số 123, hạng thường (customer), hạn 7 ngày"* rồi **đóng con dấu bí mật** mà chỉ ban tổ chức biết.\n' +
          '2. **Chỗ cất vé (Cookie HttpOnly):** Thay vì cầm vé hớ hênh trên tay (¦localStorage¦ — kẻ móc túi **XSS** chạy ngang giật mất ngay!), ban tổ chức nhét vé vào **phong bì khóa kín ¦HttpOnly¦** giao cho trình duyệt giữ hộ.\n' +
          '3. **Luật chống bị lừa (SameSite):** Vì trình duyệt cứ thấy tới cổng là *tự động móc phong bì ra đưa*, kẻ xấu có thể lừa bạn bấm vào web lạ để nó gửi lệnh xóa bài sang web của bạn (**CSRF**). Nên ban tổ chức dán thêm quy định **¦SameSite¦**:\n' +
          '   - **¦strict¦ (khó tính nhất):** Đi từ bất kỳ trang ngoài nào sang (kể cả bấm link thường) → **KHÔNG móc cookie ra**. *(Travel Booking dùng cho cookie **Admin** để an toàn tuyệt đối!)*\n' +
          '   - **¦lax¦ (cân bằng — hay dùng nhất):** Nếu bạn **bấm link bình thường** từ Facebook/Google vào web thì **CHO gửi cookie** để khỏi phải đăng nhập lại; nhưng nếu trang lạ âm thầm gửi form ¦POST¦ ngầm thì **CẤM**. *(CopyPro và khách Travel Booking dùng ¦lax¦!)*\n' +
          '   - **¦none¦ (mở toang):** Cho gửi từ mọi trang ngoài (bắt buộc phải đi kèm ¦Secure¦ HTTPS).',
      },
      {
        type: 'sodo', title: 'Sơ đồ đơn giản: Từ lúc đăng nhập tới lúc gọi API',
        w: 680, h: 360,
        groups: [grp(16, 18, 224, 324, 'fe'), grp(280, 18, 384, 324, 'be')],
        nodes: [
          box(34, 58, 188, 60, '1. Bạn đăng nhập', ['Gửi email + mật khẩu']),
          box(34, 158, 188, 66, '3. Trình duyệt giữ vé', ['Phong bì HttpOnly Cookie', 'JS trên trang không đọc được']),
          box(34, 260, 188, 62, 'Giao diện (Zustand)', ['Chỉ nhớ tên & quyền để vẽ menu', 'KHÔNG cất vé JWT ở đây']),
          box(304, 58, 182, 66, '2. Server kiểm & phát vé', ['So bcrypt → Ký vé JWT', 'nhét vào Cookie gửi về']),
          box(508, 58, 140, 66, 'MongoDB', ['Tài khoản,', 'trạng thái locked'], { tone: 'data' }),
          box(304, 214, 344, 108, '4. Lần sau gọi API → Trạm protect() kiểm vé', ['a) Đọc vé từ Cookie (hoặc header Bearer)', 'b) Kiểm con dấu bằng JWT_SECRET (sửa 1 chữ là lộ ngay!)', 'c) Hỏi lại MongoDB xem tài khoản có bị khóa (locked) chưa', 'd) Ổn hết mới cho vào Controller']),
        ],
        edges: [
          ar([[222, 88], [302, 88]]),
          ar([[486, 88], [506, 88]], { arrow: 'both' }),
          ar([[395, 124], [395, 191], [224, 191]]),
          ar([[128, 224], [128, 258]]),
          ar([[222, 206], [262, 206], [262, 268], [302, 268]]),
          ar([[578, 124], [578, 212]], { arrow: 'both', dashed: true }),
        ],
        texts: [
          hd(34, 38, 'Trình duyệt của bạn'),
          hd(304, 38, 'Backend (Express)'),
          lbl(262, 76, 'POST /login', 'middle'),
          lbl(308, 180, 'Set-Cookie', 'middle'),
          lbl(262, 286, 'Tự mang vé', 'middle'),
          lbl(610, 168, 'findById', 'middle'),
        ],
      },
      {
        type: 'text', title: '1. Cấu tạo 3 phần của JWT & Vì sao không sửa giả mạo được?',
        md: 'Một chuỗi JWT luôn gồm 3 phần nối nhau bằng dấu chấm: ¦header.payload.signature¦.\n\n' +
          '- **Phần 1 — Header (vỏ vé):** ghi thuật toán ký (mặc định ¦HS256¦).\n' +
          '- **Phần 2 — Payload (nội dung vé):** trong CopyPro chứa ¦{ sub: id, accountType, role, exp }¦; trong Travel Booking vé admin có thêm ¦purpose: "admin-session"¦. **Cẩn thận:** phần này chỉ mã hóa **Base64URL** cho gọn chứ **không hề bí mật** — ai cũng giải mã đọc được nên tuyệt đối không để mật khẩu vào đây!\n' +
          '- **Phần 3 — Signature (con dấu):** Server lấy ¦Header + Payload¦ trộn với **¦JWT_SECRET¦** (chỉ mình server biết) rồi băm ra chữ ký.\n\n' +
          '**Chuyện gì xảy ra nếu khách tự sửa ¦role: "customer"¦ thành ¦"admin"¦?** Khi gửi lên, server tự lấy ¦Header + Payload (đã sửa)¦ trộn với ¦JWT_SECRET¦ tính lại con dấu → **lệch ngay với con dấu cũ trên vé** → chặn tức thì (**401 Invalid token**)!',
      },
      {
        type: 'table', title: '2. Cất JWT ở đâu? Cookie HttpOnly vs localStorage & 4 cờ Cookie',
        head: ['So sánh', 'Cookie HttpOnly (2 dự án dùng)', 'localStorage'],
        rows: [
          ['**JS trên trang đọc được?**', '**Không** → bị dính XSS cũng không lấy trộm được vé', '**Có** → 1 dòng JS XSS là mất sạch vé'],
          ['**Trình duyệt tự gửi?**', 'Tự gửi kèm (cần ¦withCredentials: true¦ + CORS)', 'Phải tự đọc gắn vào ¦Authorization: Bearer¦'],
          ['**Điểm yếu cần phòng**', '**CSRF** → chống bằng cờ ¦SameSite¦ (¦lax¦/¦strict¦)', '**XSS** → rất khó đảm bảo 100% không có XSS'],
        ],
        note: '4 cờ của Cookie cần nhớ: **httpOnly** (JS không đọc được), **secure** (chỉ gửi qua HTTPS ở production), **sameSite** (¦strict¦ = chặn mọi trang ngoài; ¦lax¦ = cho bấm link vào, chặn POST ngầm), **maxAge** (hạn sống: CopyPro 7 ngày hoặc 30 ngày nếu tick nhớ đăng nhập).',
      },
      {
        type: 'table', title: '3. Luồng JWT thực tế: CopyPro vs Travel Booking (và JWT vs Session)',
        head: ['Đặc điểm', 'CopyPro', 'Travel Booking'],
        rows: [
          ['**Tên cookie**', '1 cookie ¦copypro_auth¦ (cả khách & admin)', '2 cookie riêng: ¦tokenUser¦ (khách) và ¦token¦ (admin)'],
          ['**Cờ SameSite**', '¦lax¦', 'Khách: ¦lax¦ · Admin: ¦strict¦ (chặt hơn)'],
          ['**Hạn dùng**', '7 ngày (nhớ đăng nhập: 30 ngày)', 'Khách: 1 ngày (nhớ đăng nhập: 30 ngày)'],
          ['**Phân quyền (RBAC)**', '¦protect(accountType)¦ + 6 vai trò admin (¦super_admin¦, ¦content_manager¦…)', '¦verifyToken¦ + ¦authorizeByPath¦ đối chiếu bảng ¦Role¦ & ¦Permission¦ trong DB'],
          ['**Khóa tài khoản?**', 'Có — mỗi request gọi ¦findById¦ kiểm ¦status === "locked"¦', 'Có — kiểm tài khoản còn hoạt động, chưa bị xóa mềm'],
        ],
        note: '**So sánh kinh điển JWT vs Session:** Session lưu trạng thái ở server (dễ đuổi ngay bằng cách xóa session, nhưng chạy nhiều server phải có Redis dùng chung). JWT tự mang thông tin (stateless, rất hợp Vercel Serverless), nhưng khó thu hồi trước hạn → cả 2 dự án đánh đổi 1 lệnh ¦findById¦ nhanh để khóa tài khoản là có hiệu lực ngay.',
      },
      {
        type: 'example', title: '4. Code middleware protect() rút gọn từ CopyPro (authMiddleware.js)', lang: 'js', run: false,
        code: R`function getToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim(); // tiện test Postman
  return req.cookies?.copypro_auth || null;                        // trình duyệt gửi cookie
}

function protect(requiredAccountType) {
  return asyncHandler(async (req, res, next) => {
    const token = getToken(req);
    if (!token) throw createError(401, 'Authentication token is required');
    const payload = verifyToken(token); // sai chữ ký hoặc hết hạn → 401
    if (requiredAccountType && payload.accountType !== requiredAccountType) {
      throw createError(403, 'Forbidden');
    }
    const account = await loadAccount(payload.accountType, payload.sub);
    if (!account) throw createError(401, 'Account not found');
    if (account.status === 'locked') throw createError(403, 'Account is locked');
    req.auth = { account, accountType: payload.accountType, role: payload.role };
    next();
  });
}`,
      },
      {
        type: 'text', title: '5. Băm mật khẩu (bcrypt), Mã OTP an toàn & Các kiểu tấn công khác',
        md: '- **bcrypt (không lưu mật khẩu thô hay mã hóa 2 chiều):** tự trộn **salt** ngẫu nhiên cho từng tài khoản (cùng mật khẩu vẫn ra 2 chuỗi hash khác nhau, chống *rainbow table*) và cố tình chạy chậm theo hệ số **cost** (CopyPro: cost **12** trong hook ¦pre("save")¦; Travel Booking: cost **10**). Đăng nhập so bằng ¦bcrypt.compare()¦.\n' +
          '- **OTP an toàn (xác thực email & quên mật khẩu):** sinh 6 số bằng ¦crypto.randomInt¦ (đừng dùng ¦Math.random()¦), **băm bcrypt** trước khi lưu DB, có **TTL index** tự xóa khi hết hạn, giới hạn **5 lần nhập sai** và rate-limit gửi mã. Quên mật khẩu luôn trả thông báo chung *"Nếu email tồn tại, OTP đã được gửi"* để không lộ danh sách email đã đăng ký.\n' +
          '- **NoSQL Injection:** kẻ xấu gửi object kiểu ¦{ "email": { "$gt": "" } }¦ thay vì chuỗi để lách truy vấn MongoDB → chặn bằng **Joi** ép đúng kiểu ¦string¦ + ¦stripUnknown¦.\n' +
          '- **Open Redirect:** sau đăng nhập chỉ chuyển về đường dẫn nội bộ (bắt đầu bằng ¦/¦, không bắt đầu bằng ¦//¦) qua ¦getSafeReturnTo()¦ để tránh bị lừa chuyển sang web giả.',
      },
      {
        type: 'say', title: 'Đi phỏng vấn: Luồng JWT của CopyPro hoạt động ra sao? Sao chưa có Refresh Token?',
        en: 'When a user logs in, Express checks the password with bcrypt, verifies the account is not locked, and signs a JWT containing the user id and role. It places the token in an HttpOnly cookie with SameSite lax so JavaScript cannot steal it via XSS and cross-site POST attacks are blocked. On protected requests, my protect middleware verifies the signature and checks the database so locked accounts are blocked right away. Right now I use a single 7-day or 30-day token for simplicity; for production I would add a short-lived access token plus a rotating refresh token hashed in the database.',
        vi: 'Khi người dùng đăng nhập, Express kiểm mật khẩu bằng bcrypt, kiểm tài khoản không bị khóa, rồi ký JWT chứa id và role và đặt vào cookie HttpOnly kèm SameSite lax để JS không trộm được qua XSS và chặn gửi form giả CSRF. Ở các request cần đăng nhập, middleware protect kiểm chữ ký và tra lại DB để khóa tài khoản là chặn ngay. Hiện em dùng 1 token 7 hoặc 30 ngày cho gọn; lên production em sẽ tách thành access token ngắn hạn kèm refresh token xoay vòng lưu dạng hash trong DB.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **Nói "payload JWT được mã hóa bí mật":** Sai — ai cũng giải mã Base64 đọc được, chỉ có chữ ký mới chống sửa.\n' +
          '- **Nói "đăng xuất chỉ cần xóa state ở Zustand":** Sai — JS không chạm được vào cookie HttpOnly, phải gọi ¦POST /logout¦ để server chạy ¦res.clearCookie()¦.\n' +
          '- **Nhầm 401 với 403:** 401 = chưa biết bạn là ai (thiếu/sai vé); 403 = biết rồi nhưng bạn không có quyền.',
      },
    ],
    quiz: [
      {
        q: 'Người dùng đã đăng nhập tài khoản khách (customer), nhưng gọi API dành riêng cho admin. Server nên trả mã HTTP nào?',
        options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
        answer: 2,
        explain: '401 là chưa xác thực được bạn là ai (thiếu/sai token). 403 là đã biết bạn là ai nhưng không đủ quyền (Authorization).',
      },
      {
        q: 'Vì sao không được để mật khẩu hay khóa bí mật trong phần payload của JWT?',
        options: [
          'Vì payload bị giới hạn tối đa 10 ký tự',
          'Vì payload chỉ được mã hóa Base64URL, ai cầm token cũng giải mã đọc được nội dung',
          'Vì trình duyệt sẽ tự xóa payload',
          'Vì jwt.verify() không đọc được payload',
        ],
        answer: 1,
        explain: 'JWT đảm bảo không bị sửa nhờ chữ ký, chứ không giấu nội dung payload.',
      },
      {
        q: 'Cờ `SameSite: "lax"` và `SameSite: "strict"` trên Cookie khác nhau thế nào?',
        options: [
          'lax mã hóa cookie còn strict thì không',
          'strict cấm gửi cookie từ mọi điều hướng trang ngoài; lax cho phép khi bấm link bình thường vào web nhưng vẫn chặn request POST ngầm từ trang lạ',
          'lax chỉ chạy trên HTTP còn strict chạy trên HTTPS',
          'Không khác nhau gì cả',
        ],
        answer: 1,
        explain: 'Travel Booking dùng strict cho cookie Admin (bảo mật tối đa) và lax cho khách (bấm link từ ngoài vào không bị văng đăng nhập).',
      },
      {
        q: 'Hai người dùng đặt cùng mật khẩu "Abc@1234". Khi băm bằng bcrypt, hai chuỗi hash lưu trong MongoDB sẽ thế nào?',
        options: [
          'Giống hệt nhau để tiết kiệm dung lượng',
          'Khác nhau vì bcrypt tự trộn thêm muối (salt) ngẫu nhiên cho từng mật khẩu',
          'Lỗi trùng khóa vì bcrypt không cho 2 mật khẩu giống nhau',
          'Chỉ khác nhau nếu dùng cost khác nhau',
        ],
        answer: 1,
        explain: 'Mỗi lần băm bcrypt sinh một salt ngẫu nhiên và nhúng luôn vào chuỗi hash, nên cùng mật khẩu vẫn ra kết quả khác nhau.',
      },
      {
        q: 'Trong Travel Booking, hàm getSafeReturnTo(returnTo) sau khi đăng nhập dùng để chặn lỗ hổng nào?',
        options: ['XSS', 'NoSQL Injection', 'Open Redirect (chuyển hướng sang trang giả mạo)', 'Brute-force OTP'],
        answer: 2,
        explain: 'Chỉ chấp nhận đường dẫn nội bộ để kẻ xấu không lợi dụng tham số ?returnTo=https://trang-gia.com lừa người dùng.',
      },
    ],
    cards: [
      'cvt-auth-authn-authz', 'cvt-auth-jwt', 'cvt-auth-token-storage', 'cvt-auth-cookie-flags', 'cvt-auth-bcrypt',
      'cvt-auth-otp', 'cvt-auth-rbac', 'cvt-auth-session-vs-jwt', 'cvt-auth-common-attacks', 'cvt-auth-open-redirect',
    ],
    sources: [
      'https://datatracker.ietf.org/doc/html/rfc7519',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies',
      'https://owasp.org/www-community/attacks/xss/',
      'https://owasp.org/www-community/attacks/csrf',
      'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html',
    ],
  },
];
