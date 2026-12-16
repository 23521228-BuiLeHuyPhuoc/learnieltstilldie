/* Phần 6 · Lý thuyết xoáy của 2 dự án trong CV (11/12/2026): giải thích từng chữ ghi trong CV để trả lời khi bị hỏi sâu.
   Tên phần có [CV] = thứ ghi trong CV, [Ngoài CV] = có trong code nhưng CV không ghi.
   Nguồn: CV bản BuiLeHuyPhuoc_CV_UIT; code CopyPro = origin/main của NT114.Q21-Web-Copy-Writing
   (plagiarismService.js, embeddingService.js, commonCrawlService.js, crossLanguageSearchService.js, contentQuality.ts);
   code Travel = E:\baitap\backendnodejs\project1 (services/recommendation, middlewares, order.controller.js).
   Các con số ví dụ (57%, 3,6, 79 điểm…) là kết quả chạy thật bằng chính hàm trong hai dự án.
   Chữ ¦ = dấu ` (đổi khi dựng). Câu tiếng Anh mức B1–B2: câu ngắn, mỗi câu một ý. */
'use strict';
const R = String.raw;
const box = (x, y, w, h, title, lines, opt) => Object.assign({ x, y, w, h, title, lines }, opt || {});
const grp = (x, y, w, h, tone) => ({ x, y, w, h, tone });
const ar = (pts, opt) => Object.assign({ pts }, opt || {});
const lbl = (x, y, t, anchor) => (anchor ? { x, y, t, anchor } : { x, y, t });
const hd = (x, y, t, anchor) => Object.assign(lbl(x, y, t, anchor), { bold: true });
const DASH = { dashed: true };

module.exports = [
  // ---------------------------------------------------------------- du-an-travel-ly-thuyet
  {
    id: 'du-an-travel-ly-thuyet',
    part: 'du-an',
    title: 'Dự án 1 · Lý thuyết xoáy: hệ gợi ý, ALS, JWT, phân quyền, thanh toán',
    minutes: 45,
    hook: 'CV ghi "hybrid recommendation engine", "ALS matrix factorization", "JWT", "role-based access control"… thì người ta có quyền hỏi "ALS là gì, giải thích coi". Bài này giảng từng chữ đó bằng lời dễ hiểu, có ví dụ tính tay và câu trả lời mẫu. Phần nào ghi [CV] là chữ nằm trong CV của bạn, phải nói được.',
    goals: [
      'Giải thích được từng thuật ngữ ghi trong CV của dự án Travel Booking bằng 2–3 câu dễ hiểu',
      'Tính tay được cosine, điểm dự đoán của ALS và điểm lai (hybrid)',
      'Nói được JWT, phân quyền theo vai trò và chữ ký HMAC hoạt động thế nào',
      'Trả lời thật lòng các câu hỏi xoáy: model có được train không, đo chất lượng thế nào, điểm yếu ở đâu',
    ],
    sections: [
      {
        type: 'table', title: 'Từng chữ trong CV: nghĩa là gì, code làm gì',
        head: ['Chữ trong CV', 'Nói dễ hiểu', 'Trong code của bạn'],
        rows: [
          ['**server-rendered**', 'Server dựng xong trang HTML rồi mới gửi cho trình duyệt', '¦res.render()¦ + file Pug'],
          ['**MVC architecture**', 'Chia code thành 3 phần: dữ liệu, giao diện, xử lý', 'Model = schema Mongoose, View = file Pug, Controller = hàm xử lý'],
          ['**JWT-based authentication**', 'Đăng nhập xong được phát một "tấm vé" có chữ ký của server', 'Vé nằm trong cookie ¦HttpOnly¦; khách và admin dùng hai cookie khác nhau'],
          ['**role-based access control**', 'Quyền gắn vào vai trò, không gắn cho từng người', 'Bảng Role giữ danh sách mã quyền; ¦authorizeByPath¦ chặn ở mọi trang admin'],
          ['**VNPay / ZaloPay integrations**', 'Chuyển khách sang cổng thanh toán, nhận kết quả có chữ ký', 'Ký và kiểm bằng HMAC-SHA512 (VNPay), HMAC-SHA256 (ZaloPay)'],
          ['**content-based filtering**', 'Bạn thích tour biển → gợi ý tour giống tour biển đó', 'Đổi tour thành dãy số, so bằng cosine'],
          ['**collaborative filtering**', 'Người có gu giống bạn thích gì → gợi ý cho bạn cái đó', 'Bảng điểm người × tour'],
          ['**ALS matrix factorization**', 'Cách đoán các ô còn trống trong bảng điểm đó', 'Tự viết bằng JavaScript: 10 số ẩn, tối đa 20 vòng'],
          ['**hybrid recommendation engine**', 'Trộn mấy điểm trên thành một điểm cuối', '¦hybrid-engine.js¦, trọng số đổi theo từng loại người dùng'],
          ['**TensorFlow.js to re-rank**', 'Xếp lại danh sách ngay trên trình duyệt theo giờ, thiết bị…', 'Model tuyến tính 8 đầu vào, 1 đầu ra'],
        ],
        note: 'Trong bài này, tên phần có chữ **[CV]** là thứ ghi trong CV nên phải nói được. **[Ngoài CV]** là phần hỏi thêm.',
      },
      {
        type: 'sodo', title: 'Sơ đồ hệ gợi ý: từ lượt xem tới danh sách tour',
        w: 680, h: 850,
        groups: [grp(18, 206, 652, 404, 'be')],
        nodes: [
          box(230, 20, 220, 56, 'Khách dùng web', ['xem, lưu, thêm giỏ, mua, chấm sao']),
          box(230, 116, 220, 64, 'Dữ liệu hành vi', ['MongoDB: user-interactions,', 'favorites, orders, reviews'], { tone: 'data' }),
          box(30, 250, 195, 104, 'Content-based', ['Tour → dãy số;', 'so cosine với gu', 'của người đó']),
          box(242, 250, 195, 104, 'Collaborative + ALS', ['Bảng người × tour;', 'đoán ô còn trống từ', 'người có gu giống']),
          box(454, 250, 205, 104, 'Độ phổ biến', ['Số sao, lượt mua,', 'lượt lưu, lượt xem', 'của từng tour']),
          box(230, 414, 220, 84, 'Hybrid: trộn điểm', ['Khách mới → phổ biến;', 'khách quen → ALS']),
          box(230, 536, 220, 56, 'Cache 20 phút', ['khỏi tính lại mỗi lần mở trang']),
          box(230, 650, 220, 84, 'TensorFlow.js', ['Xếp lại theo giờ trong', 'ngày, thiết bị, loại tour', 'vừa xem']),
          box(230, 776, 220, 56, 'Danh sách tour gợi ý', ['khách bấm, hoặc bỏ qua']),
        ],
        edges: [
          ar([[340, 76], [340, 114]]),
          ar([[340, 180], [340, 248]]),
          ar([[340, 180], [340, 222], [127, 222], [127, 248]]),
          ar([[340, 180], [340, 222], [556, 222], [556, 248]]),
          ar([[127, 354], [127, 384], [290, 384], [290, 412]]),
          ar([[340, 354], [340, 412]]),
          ar([[556, 354], [556, 384], [390, 384], [390, 412]]),
          ar([[340, 498], [340, 534]]),
          ar([[340, 592], [340, 648]]),
          ar([[340, 734], [340, 774]]),
          ar([[230, 804], [8, 804], [8, 148], [228, 148]]),
        ],
        texts: [
          hd(655, 440, 'Chạy trên server', 'end'), lbl(655, 458, 'Node.js, tự viết, không thư viện', 'end'),
          hd(655, 685, 'Chạy trên trình duyệt', 'end'), lbl(655, 703, 'không tải được TF.js thì', 'end'), lbl(655, 719, 'dùng bộ chấm bằng JS', 'end'),
          lbl(16, 795, 'phản hồi: bấm / bỏ qua'),
        ],
        md: 'Ba cách chấm chạy **song song** (¦Promise.all¦), mỗi cách cho một điểm từ 0 đến 1, rồi Hybrid trộn lại. Trình duyệt chỉ xếp lại danh sách đã có sẵn.',
      },
      {
        type: 'text', title: '[CV] Hệ gợi ý là gì? Hai cách gợi ý',
        md: 'Hệ gợi ý trả lời một câu: **"trong mấy trăm tour, đưa cho người này xem tour nào trước?"**. Có hai cách nghĩ:\n\n' +
          '- **Content-based** (dựa vào món hàng): bạn vừa xem tour Nha Trang. Tour Phú Quốc cũng là biển, giá cũng cỡ đó → gợi ý Phú Quốc. Chỉ nhìn **tour**, không cần biết người khác.\n' +
          '- **Collaborative** (dựa vào đám đông): bạn và An cùng thích Nha Trang, Phú Quốc. An còn thích Côn Đảo → gợi ý Côn Đảo cho bạn. Chỉ nhìn **hành vi**, không cần biết Côn Đảo là biển hay núi.\n\n' +
          'Mỗi cách có chỗ yếu, nên dự án **trộn cả hai** (hybrid).',
      },
      {
        type: 'table', title: 'So hai cách: ưu, nhược',
        head: ['So sánh', 'Content-based', 'Collaborative'],
        rows: [
          ['**Nhìn vào**', 'Đặc điểm của tour', 'Hành vi của nhiều người'],
          ['**Ưu điểm**', 'Tour mới đăng vẫn gợi ý được ngay', 'Gợi ý được thứ bất ngờ, khác loại bạn hay xem'],
          ['**Nhược điểm**', 'Gợi ý quanh quẩn một kiểu', 'Cần nhiều dữ liệu; người mới, tour mới thì bó tay (**cold start**)'],
          ['**Trong dự án**', 'Dãy số + cosine', 'Bảng điểm + ALS'],
        ],
      },
      {
        type: 'table', title: '[CV] Điểm lấy từ đâu? Hành vi đổi thành số',
        head: ['Hành vi', 'Điểm', 'Loại phản hồi'],
        rows: [
          ['Xem tour', '1', 'Ngầm (implicit): mình tự đoán là họ quan tâm'],
          ['Yêu thích', '2', 'Ngầm'],
          ['Bấm vào tour được gợi ý', '2,5', 'Ngầm'],
          ['Thêm vào giỏ', '3', 'Ngầm'],
          ['Mua', '5', 'Ngầm (rất mạnh)'],
          ['Chấm sao', '1–5', 'Rõ ràng (explicit): họ nói thẳng'],
        ],
        note: 'Một người làm nhiều việc với một tour thì bảng điểm chỉ giữ **tín hiệu mạnh nhất**: đánh giá sao > đã mua > yêu thích > các hành vi còn lại. Vì vậy chấm 1 sao rồi xem lại tour đó vẫn là 1 điểm.',
      },
      {
        type: 'text', title: '[CV] Content-based filtering: so tour bằng cosine',
        md: '**Bước 1: đổi tour thành dãy số (vector).** Máy không hiểu chữ "biển", nên mỗi đặc điểm thành một con số từ 0 đến 1: danh mục, giá, số ngày, phương tiện, mùa khởi hành, điểm sao, số lượt đánh giá.\n\n' +
          '- Danh mục kiểu **one-hot**: có thì 1, không thì 0.\n' +
          '- Giá kiểu **min-max**: tour rẻ nhất = 0, đắt nhất = 1. Không làm vậy thì con số 5.000.000 sẽ đè bẹp mọi đặc điểm khác.\n\n' +
          '**Bước 2: dựng gu của khách.** Lấy **trung bình có trọng số** các tour họ từng đụng tới. Xem Nha Trang (1 điểm), mua Phú Quốc (5 điểm) → gu = (1 × Nha Trang + 5 × Phú Quốc) / 6, tức nghiêng hẳn về Phú Quốc.\n\n' +
          '**Bước 3: so gu với từng tour bằng cosine.** Cosine đo hai dãy số có **cùng hướng** không: 1 = giống hệt hướng, 0 = chẳng liên quan.\n\n' +
          'Điểm hay của dự án: có cả **gu ghét**. Tour bị chấm 1–2 sao hoặc bị bỏ qua tạo thành dãy số riêng. Điểm cuối = giống gu thích − giống gu ghét.',
      },
      {
        type: 'example', title: 'Tính tay cosine (dễ bị hỏi)', lang: 'js', run: false,
        code: R`// cosine = (nhân từng cặp rồi cộng) / (độ dài a × độ dài b)
function cosine(a, b) {
  let dot = 0, lenA = 0, lenB = 0;
  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    lenA += a[i] * a[i];
    lenB += b[i] * b[i];
  }
  return dot / (Math.sqrt(lenA) * Math.sqrt(lenB));
}

//                  biển  núi  giá
const guCuaLan   = [0.9,  0.1, 0.8];
const nhaTrang   = [1.0,  0.0, 0.7];
const saPa       = [0.0,  1.0, 0.6];

cosine(guCuaLan, nhaTrang);  // 0.99  → rất hợp, gợi ý
cosine(guCuaLan, saPa);      // 0.41  → ít hợp`,
        note: 'Vì sao dùng cosine mà không đo khoảng cách thường (Euclid)? Vì cosine chỉ nhìn **hướng**, tức là "thích kiểu gì", không bị ảnh hưởng bởi dãy số to hay nhỏ.',
      },
      {
        type: 'table', title: '[CV] Collaborative filtering: bảng điểm người × tour',
        head: ['Khách', 'Đà Lạt', 'Sa Pa', 'Phú Quốc', 'Nha Trang'],
        rows: [
          ['**An**', '5', '4', '1', '**?** → đoán 1,0'],
          ['**Bình**', '5', '**?** → đoán 3,6', '1', '1'],
          ['**Chi**', '1', '1', '5', '4'],
          ['**Dũng**', '**?** → đoán 1,0', '1', '4', '5'],
        ],
        note: 'An và Bình mê núi, Chi và Dũng mê biển. Bình chưa đi Sa Pa, nhưng An (gu giống Bình) chấm 4, nên máy đoán Bình cho khoảng **3,6** → gợi ý Sa Pa cho Bình. Không ai nói cho máy biết "Sa Pa là núi". Các số đoán là kết quả chạy thật bằng code ALS của bạn (bản 2 số ẩn cho dễ nhìn).',
      },
      {
        type: 'text', title: '[CV] Matrix factorization: 10 con số ẩn',
        md: 'Bảng thật gần như **toàn ô trống** (mỗi khách chỉ xem vài tour). Gọi là **ma trận thưa** (sparse). Muốn đoán ô trống thì làm sao?\n\n' +
          '**Ý tưởng:** tách bảng to thành hai bảng nhỏ. Mỗi **người** được mô tả bằng 10 con số, mỗi **tour** cũng bằng 10 con số. Nhân hai dãy số với nhau thì ra điểm.\n\n' +
          'Ví dụ với 2 số ẩn (chạy thật từ bảng trên):\n\n' +
          '- Bình = [1,91; 0,61]\n- Sa Pa = [1,74; 0,49]\n- Điểm đoán = 1,91 × 1,74 + 0,61 × 0,49 ≈ **3,6**\n\n' +
          '10 số đó nghĩa là gì? **Không ai đặt tên cho nó cả**, máy tự học ra. Có thể số thứ nhất giống như "mức mê núi". Vì vậy gọi là **số ẩn** (latent factors).\n\n' +
          'Bảng thưa được lưu kiểu **CSR**: chỉ ghi các ô có điểm, không phí bộ nhớ cho ô trống.',
      },
      {
        type: 'steps', title: '[CV] ALS chạy thế nào? (Alternating Least Squares)',
        items: [
          { h: 'Bắt đầu bừa', md: 'Cho mỗi người và mỗi tour 10 số ngẫu nhiên. Dùng ¦seed = 42¦ cố định nên chạy lại vẫn ra y như cũ.' },
          { h: 'Giữ yên tour, sửa người', md: 'Coi số của tour là đúng rồi. Tìm 10 số của từng người sao cho (người × tour) **sát điểm thật nhất**. Đây là bài toán bình phương nhỏ nhất (least squares), giải bằng hệ phương trình 10 ẩn (khử Gauss).' },
          { h: 'Giữ yên người, sửa tour', md: 'Làm ngược lại. Đổi qua đổi lại như vậy nên gọi là **alternating** (luân phiên).' },
          { h: 'Lặp tới khi hết tiến bộ', md: 'Tối đa 20 vòng; dừng sớm nếu sai số giảm chưa tới 0,0001. Ở ví dụ trên, sai số giảm 2,26 → 1,11 → 0,65 → 0,41 → 0,35…' },
          { h: 'Đoán ô trống', md: 'Nhân số của người với số của tour. Tour nào điểm cao mà người đó chưa đụng tới thì gợi ý.' },
        ],
      },
      {
        type: 'tip', title: 'Vì sao phải luân phiên? Regularization là gì?',
        md: '- **Vì sao luân phiên:** tìm cả hai bảng cùng lúc thì khó, vì hai thứ chưa biết nhân với nhau. Giữ yên một bên thì bên kia thành bài toán dễ, có lời giải chính xác.\n' +
          '- **Regularization = 0,1:** "phạt" các con số quá lớn để máy không **học vẹt** (overfitting). Học vẹt là thuộc lòng điểm cũ nhưng đoán ô mới thì trật.\n' +
          '- **Dự án tự viết ALS bằng JavaScript** (¦matrix-factorization.js¦), không dùng thư viện Python hay Spark. Đây là điểm cộng, nhớ nói ra.',
      },
      {
        type: 'table', title: '[CV] Hybrid: trộn điểm theo loại khách (đơn vị %)',
        head: ['Loại khách', 'Sở thích đã khai', 'Content', 'Collaborative', 'Phổ biến'],
        rows: [
          ['Chưa đăng nhập', '0', '10', '0', '**90**'],
          ['Mới (dưới 5 tương tác), không khai', '0', '20', '10', '**70**'],
          ['Mới, có khai sở thích', '30', '30', '10', '30'],
          ['Đang dùng (5–19), không khai', '0', '**40**', '**40**', '20'],
          ['Đang dùng (5–19), có khai', '20', '20', '**40**', '20'],
          ['Lâu năm (từ 20), không khai', '0', '20', '**70**', '10'],
          ['Lâu năm (từ 20), có khai', '10', '10', '**70**', '10'],
        ],
        note: '**Ví dụ:** khách đang dùng, không khai sở thích. Tour Nha Trang: content 0,9; ALS đoán 4/5 = 0,8; phổ biến 0,5. Điểm = 0,4 × 0,9 + 0,4 × 0,8 + 0,2 × 0,5 = **0,78**. Đang nằm trong yêu thích thì cộng thêm 0,12, trong giỏ thì cộng 0,2.',
      },
      {
        type: 'text', title: '[CV] TensorFlow.js xếp lại (re-rank) thế nào?',
        md: 'Server gửi về danh sách đã xếp. Trình duyệt **chấm lại** từng tour bằng 8 con số nhân 8 trọng số rồi cộng:\n\n' +
          '- điểm từ server × **0,72**\n- hợp loại tour vừa xem trong phiên × **0,22**\n- tour ngoài trời và đang buổi sáng × 0,10\n- tour thành phố và đang buổi tối × 0,10\n- tour ngắn ngày và đang dùng điện thoại × 0,08\n- tour dài ngày và đang dùng máy tính × 0,04\n- độ phổ biến × 0,08\n- điểm sao × 0,05\n\n' +
          '**Ví dụ:** 8 giờ tối, mở bằng điện thoại, tour Hội An 3 ngày: 0,72 × 0,78 + 0,22 × 0,5 + 0,10 + 0,08 + 0,08 × 0,5 + 0,05 × 0,9 ≈ **0,94** → được đẩy lên đầu.\n\n' +
          'Nói thật khi bị hỏi: đây là **model tuyến tính một lớp**, trọng số **do bạn đặt tay**, chưa train. Không phải deep learning.',
      },
      {
        type: 'table', title: '[Ngoài CV] Làm sao biết gợi ý tốt hay dở?',
        head: ['Thước đo', 'Nghĩa', 'Càng … càng tốt'],
        rows: [
          ['**RMSE**', 'Đoán lệch trung bình bao nhiêu điểm, lệch to bị phạt nặng', 'thấp'],
          ['**MAE**', 'Đoán lệch trung bình bao nhiêu điểm, không phạt thêm', 'thấp'],
          ['**Precision@10**', 'Trong 10 tour gợi ý, mấy tour người đó thích thật (từ 4 điểm)', 'cao'],
          ['**CTR**', 'Số lần bấm / (bấm + bỏ qua)', 'cao'],
        ],
        note: 'Điểm yếu phải biết: code đo RMSE, MAE, Precision@10 **trên chính dữ liệu đã train**, nên số đẹp hơn thực tế. Cách đúng: giấu đi khoảng 20% dữ liệu, train trên phần còn lại, rồi đoán phần bị giấu.',
      },
      {
        type: 'table', title: '[CV] Server-rendered (SSR) khác React (CSR) chỗ nào?',
        head: ['So sánh', 'SSR (Travel Booking, Pug)', 'CSR (React thường)'],
        rows: [
          ['**Ai dựng HTML**', 'Server dựng xong rồi gửi', 'Trình duyệt tải JavaScript về rồi tự dựng'],
          ['**Mở trang lần đầu**', 'Thấy nội dung ngay', 'Trang trắng một chút rồi mới hiện'],
          ['**Google đọc trang (SEO)**', 'Dễ, vì HTML có sẵn chữ', 'Khó hơn'],
          ['**Chuyển trang**', 'Tải lại cả trang', 'Mượt, không tải lại'],
          ['**Hợp với**', 'Web bán hàng, tin tức', 'App nhiều thao tác như Gmail'],
        ],
      },
      {
        type: 'text', title: '[CV] JWT là gì? Đăng nhập bằng JWT',
        md: 'JWT (JSON Web Token) giống **vé vào cổng có đóng dấu**. Đăng nhập đúng thì server phát vé, lần sau chỉ cần đưa vé. Vé gồm 3 phần nối bằng dấu chấm:\n\n' +
          '```\nheader . payload . signature\n```\n\n' +
          '- **header**: dùng thuật toán ký nào.\n' +
          '- **payload**: nội dung vé. Trong dự án là ¦id¦, ¦email¦, hạn dùng; vé admin có thêm ¦purpose: "admin-session"¦.\n' +
          '- **signature**: con dấu. Server lấy header + payload ký bằng ¦JWT_SECRET¦ mà chỉ server biết.\n\n' +
          '**Vì sao không sửa vé được?** Ai cũng **đọc** được payload (nó chỉ được mã hóa kiểu base64, không bí mật), nhưng sửa một chữ là con dấu sai ngay. Không có ¦JWT_SECRET¦ thì không đóng lại dấu được.\n\n' +
          '**Trong dự án:** vé nằm trong cookie ¦HttpOnly¦ (JavaScript trên trang không đọc được, đỡ bị trộm khi dính XSS). Khách: 1 ngày, hoặc 30 ngày nếu chọn "ghi nhớ". Mỗi request server còn hỏi lại database xem tài khoản **còn hoạt động không**, nên khóa tài khoản là có tác dụng ngay.',
      },
      {
        type: 'table', title: 'JWT khác session chỗ nào? (câu hỏi kinh điển)',
        head: ['So sánh', 'JWT', 'Session'],
        rows: [
          ['**Thông tin nằm ở**', 'Trong vé, trình duyệt giữ', 'Trên server, trình duyệt chỉ giữ mã số'],
          ['**Server phải nhớ gì**', 'Không cần (stateless)', 'Phải lưu từng phiên'],
          ['**Nhiều server**', 'Dễ, server nào cũng kiểm được dấu', 'Phải có chỗ lưu chung (Redis)'],
          ['**Đuổi người dùng ngay**', 'Khó hơn: vé còn hạn là còn dùng được', 'Dễ: xóa phiên là xong'],
        ],
        note: 'Dự án chạy serverless trên Vercel (nhiều bản chạy song song, không nhớ gì chung) nên JWT hợp hơn. ¦express-session¦ trong dự án chỉ dùng cho thông báo hiện một lần (flash), không dùng để đăng nhập.',
      },
      {
        type: 'text', title: '[CV] Role-based access control (RBAC)',
        md: 'Phân biệt hai chữ hay bị hỏi:\n\n' +
          '- **Authentication (xác thực)**: bạn **là ai**? Sai thì trả **401**. JWT lo phần này.\n' +
          '- **Authorization (phân quyền)**: bạn **được làm gì**? Không được thì trả **403**. RBAC lo phần này.\n\n' +
          '**RBAC** = người → vai trò → quyền. Không gán quyền cho từng người. Ví dụ tạo vai trò "Biên tập viên" có quyền sửa bài viết. 10 nhân viên mới chỉ cần gán vai trò đó. Đổi quyền thì sửa một chỗ.\n\n' +
          '**Trong dự án, mỗi request vào /admin:**\n\n' +
          '1. ¦verifyToken¦: kiểm vé, đọc tài khoản, đọc vai trò, lấy danh sách mã quyền.\n' +
          '2. ¦authorizeByPath¦: lấy đường dẫn + method (GET, POST…) đem dò trong bảng Permission. Nhiều luật cùng khớp thì chọn luật **cụ thể nhất**.\n' +
          '3. Có mã quyền đó thì cho qua, không thì 403.\n\n' +
          'Quyền nằm trong **database** nên thêm vai trò mới không cần sửa code.',
      },
      {
        type: 'text', title: '[CV] VNPay / ZaloPay: chữ ký HMAC là gì?',
        md: 'Kết quả thanh toán đi qua Internet, kẻ gian có thể gửi bừa "đơn này trả tiền rồi nha". Làm sao biết thật? **Chữ ký.**\n\n' +
          '- **Hash** (SHA-256, SHA-512): xay dữ liệu thành một chuỗi cố định, không xay ngược lại được. Nhưng **ai cũng xay được**, nên kẻ gian sửa số tiền rồi xay lại là xong.\n' +
          '- **HMAC** = hash **trộn thêm khóa bí mật**. Chỉ cổng thanh toán và server của bạn có khóa, nên người ngoài không tạo được chữ ký đúng.\n' +
          '- **Mã hóa** (encryption): giấu nội dung, có khóa thì giải ra được. HMAC **không giấu** gì, chỉ chứng minh "đúng người gửi, chưa bị sửa".\n\n' +
          'Nhận kết quả về, server tự tính lại chữ ký rồi so. Khớp chữ ký, khớp **số tiền**, đơn còn **chưa trả** thì mới đổi thành đã thanh toán.',
      },
      {
        type: 'table', title: 'VNPay và ZaloPay khác nhau thế nào trong dự án?',
        head: ['So sánh', 'VNPay', 'ZaloPay'],
        rows: [
          ['**Thuật toán ký**', 'HMAC-SHA512, một khóa', 'HMAC-SHA256, hai khóa'],
          ['**Tạo giao dịch**', 'Sắp xếp tham số theo bảng chữ cái, ký, ghép thành link rồi chuyển khách sang', 'Ký bằng **key1**, gọi API của ZaloPay, nhận ¦order_url¦ rồi chuyển khách sang'],
          ['**Số tiền gửi đi**', 'Phải nhân 100', 'Giữ nguyên'],
          ['**Báo kết quả**', 'Trình duyệt khách quay về **return URL**', 'Máy chủ ZaloPay gọi thẳng **callback**, kiểm bằng **key2**'],
          ['**Khách tắt trình duyệt?**', 'Mất kết quả (dự án chưa làm IPN)', 'Vẫn nhận được'],
        ],
        note: '**IPN** (Instant Payment Notification) là kiểu máy chủ VNPay gọi thẳng máy chủ của bạn. Dự án chưa làm, nên đây là câu trả lời cho "bạn sẽ cải thiện gì".',
      },
      {
        type: 'say', title: 'Hỏi xoáy: ALS là gì, giải thích đơn giản?',
        en: 'Imagine a table. Each row is a user, each column is a tour, and each cell is a score. Most cells are empty, and ALS guesses them. It gives each user and each tour ten hidden numbers. First, it keeps the tour numbers fixed and calculates the user numbers. Then it does the opposite. It repeats this up to twenty times, until the error stops going down. Finally, I multiply a user and a tour to predict the missing score.',
        vi: 'Hãy tưởng tượng một cái bảng: mỗi dòng là một người, mỗi cột là một tour, mỗi ô là một điểm. Phần lớn ô bị trống và ALS đoán các ô đó. Nó cho mỗi người và mỗi tour mười con số ẩn. Đầu tiên nó giữ yên số của tour và tính số của người, rồi làm ngược lại. Lặp tối đa hai mươi vòng, tới khi sai số không giảm nữa. Cuối cùng nhân số của người với số của tour để đoán điểm còn thiếu.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Content-based khác collaborative thế nào?',
        en: 'Content-based filtering looks at the tours. If you liked a beach tour, it suggests other beach tours. It works for new tours, but it keeps suggesting the same kind. Collaborative filtering looks at people. If people like you booked a mountain tour, it suggests that tour to you. It can suggest something new, but it needs a lot of data. So I combine both in a hybrid engine.',
        vi: 'Content-based nhìn vào tour: bạn thích tour biển thì nó gợi ý tour biển khác. Nó gợi ý được tour mới đăng, nhưng cứ quanh quẩn một kiểu. Collaborative nhìn vào con người: những người giống bạn đặt tour núi thì nó gợi ý tour đó cho bạn. Nó gợi ý được thứ mới lạ nhưng cần nhiều dữ liệu. Nên tôi trộn cả hai.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Vì sao dùng ALS mà không dùng SGD?',
        en: 'Both methods learn the hidden numbers. SGD changes them a little bit, many times, so I must choose a good learning rate. ALS solves each step exactly, so there is no learning rate. It is also easy to write by hand. My data is small, so ALS in plain JavaScript is enough.',
        vi: 'Cả hai đều học ra các con số ẩn. SGD sửa từng chút một, nhiều lần, nên phải chọn tốc độ học cho khéo. ALS giải chính xác từng bước nên không cần tốc độ học, lại dễ tự viết. Dữ liệu của tôi nhỏ nên ALS bằng JavaScript thuần là đủ.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Model TensorFlow.js có được train không? Sao không viết JavaScript thường?',
        en: 'It is not trained yet, and it is not deep learning. It is a small linear model with eight inputs, and I set the weights by hand. For eight weights, plain JavaScript is enough. In fact, my app uses plain JavaScript when TensorFlow.js does not load. I chose TensorFlow.js so I can put in a trained model later without changing the page code. The app already saves clicks, so I have data to train it.',
        vi: 'Model chưa được train và không phải deep learning. Nó là model tuyến tính nhỏ có tám đầu vào, trọng số do tôi đặt tay. Với tám trọng số thì JavaScript thường là đủ, và thật ra app của tôi dùng JavaScript thường khi TensorFlow.js không tải được. Tôi chọn TensorFlow.js để sau này thay bằng model đã train mà không phải sửa code trang. App đã lưu lượt bấm nên có dữ liệu để train.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Làm sao biết hệ gợi ý của bạn tốt?',
        en: 'After each training, I measure RMSE, MAE and Precision at ten. RMSE and MAE show how far the guesses are from the real scores. Precision at ten shows how many of the top ten tours the user really likes. But to be honest, I measure on the same data I train on, so the numbers look too good. The next step is to hide twenty percent of the data and test on that part. I also track how often users click the suggestions.',
        vi: 'Sau mỗi lần train, tôi đo RMSE, MAE và Precision@10. RMSE và MAE cho biết đoán lệch bao nhiêu so với điểm thật. Precision@10 cho biết trong mười tour đầu có mấy tour người dùng thích thật. Nhưng nói thật là tôi đo trên chính dữ liệu đã train nên số đẹp quá mức. Bước tiếp theo là giấu hai mươi phần trăm dữ liệu để kiểm tra. Tôi cũng theo dõi người dùng bấm vào gợi ý nhiều hay ít.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Người dùng sửa JWT để thành admin được không?',
        en: 'No. A JWT has three parts: a header, a payload and a signature. The payload is only encoded, not encrypted, so anyone can read it. A user can change it, but then the signature is wrong, because only my server has the secret key. The admin token also has a purpose field, so a customer token does not work on the admin site. And the server checks the account in the database on every request.',
        vi: 'Không. JWT có ba phần: header, payload và chữ ký. Payload chỉ được mã hóa kiểu base64 chứ không bí mật, nên ai cũng đọc được. Người dùng sửa được nhưng chữ ký sẽ sai, vì chỉ server có khóa bí mật. Vé admin còn có trường purpose nên vé của khách không dùng được ở trang admin. Và mỗi request server đều kiểm lại tài khoản trong database.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Authentication khác authorization thế nào?',
        en: 'Authentication asks: who are you? Authorization asks: what can you do? In my admin site, the JWT answers the first question. Role-based access control answers the second one. Each admin has a role, and each role has a list of permissions. If you are not logged in, the API returns 401. If you are logged in but not allowed, it returns 403.',
        vi: 'Authentication hỏi: bạn là ai? Authorization hỏi: bạn được làm gì? Ở trang admin, JWT trả lời câu thứ nhất, phân quyền theo vai trò trả lời câu thứ hai. Mỗi admin có một vai trò, mỗi vai trò có danh sách quyền. Chưa đăng nhập thì API trả 401. Đăng nhập rồi mà không được phép thì trả 403.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Đường dẫn admin chưa có trong bảng quyền thì sao?',
        en: 'Right now, any logged-in admin can open it. This is called fail-open, and it is a weak point in my code. A safer way is fail-closed: block every admin URL by default, and only allow the URLs in the permission list.',
        vi: 'Hiện tại admin nào đăng nhập rồi cũng vào được. Cái này gọi là fail-open và là điểm yếu trong code của tôi. Cách an toàn hơn là fail-closed: mặc định chặn hết, chỉ cho qua những đường dẫn có trong danh sách quyền.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Vì sao dùng HMAC mà không dùng hash thường?',
        en: 'Anyone can calculate a normal hash. An attacker could change the amount and calculate a new hash. HMAC mixes a secret key into the hash, so only the payment gateway and my server can make the correct signature. It proves who sent the data and that nobody changed it. But it does not hide the data.',
        vi: 'Hash thường thì ai cũng tính được. Kẻ tấn công có thể sửa số tiền rồi tính lại hash. HMAC trộn thêm khóa bí mật, nên chỉ cổng thanh toán và server của tôi tạo được chữ ký đúng. Nó chứng minh ai gửi và dữ liệu chưa bị sửa, nhưng không giấu dữ liệu.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- Đừng nói "em dùng **AI / deep learning** để gợi ý". Nói đúng: content-based + ALS + trộn điểm; TF.js chỉ là một lớp tuyến tính đặt trọng số tay.\n' +
          '- **JWT không mã hóa payload.** Nói "JWT mã hóa dữ liệu nên an toàn" là sai. An toàn vì có **chữ ký**.\n' +
          '- **Vector, cosine** xuất hiện ở cả hai dự án: Travel tự làm vector từ đặc điểm tour; CopyPro nhờ Gemini tạo vector (embedding) từ chữ.\n' +
          '- Danh sách cuối **không chỉ xếp theo điểm lai**: tour trong giỏ / yêu thích lên trước, rồi tới tour hợp sở thích đã khai, rồi mới tới điểm. Tour đã mua hoặc đã chấm sao thì bị loại.\n' +
          '- Khách chưa đăng nhập gần như chỉ thấy **tour phổ biến**, vì chưa biết gu của họ.',
      },
    ],
    quiz: [
      {
        q: 'Chữ "alternating" trong ALS nghĩa là gì?',
        options: [
          'Giữ yên số của tour để tính số của người, rồi làm ngược lại, lặp nhiều vòng',
          'Đổi qua đổi lại giữa content-based và collaborative',
          'Train hôm nay, nghỉ ngày mai',
          'Đổi dữ liệu train và dữ liệu kiểm tra cho nhau',
        ],
        answer: 0,
        explain: 'Tìm cả hai bảng số cùng lúc thì khó. Giữ yên một bên thì bên kia thành bài toán bình phương nhỏ nhất, giải được chính xác.',
      },
      {
        q: 'Số ẩn của Bình là [2; 1], của tour Sa Pa là [1,5; 1]. ALS đoán Bình cho Sa Pa mấy điểm?',
        options: ['3', '4', '5,5', '2,5'],
        answer: 1,
        explain: 'Nhân từng cặp rồi cộng: 2 × 1,5 + 1 × 1 = 4.',
      },
      {
        q: 'Một tour mới đăng hôm nay, chưa ai xem. Cách nào vẫn gợi ý được nó?',
        options: [
          'Collaborative filtering với ALS',
          'Độ phổ biến',
          'Content-based, vì chỉ cần đặc điểm của tour',
          'Không cách nào',
        ],
        answer: 2,
        explain: 'Content-based nhìn giá, danh mục, số ngày… của tour nên không cần ai xem trước. ALS và độ phổ biến đều cần hành vi của người dùng.',
      },
      {
        q: 'Câu nào ĐÚNG về JWT?',
        options: [
          'Payload được mã hóa nên có thể để mật khẩu trong đó',
          'Server phải lưu mọi JWT đã phát',
          'Ai cũng đọc được payload, nhưng sửa thì chữ ký sai',
          'Chữ ký nằm trong cookie riêng, tách khỏi payload',
        ],
        answer: 2,
        explain: 'Payload chỉ là base64, đọc được dễ dàng. Thứ bảo vệ là chữ ký tạo từ khóa bí mật của server.',
      },
      {
        q: 'Nhân viên đã đăng nhập trang admin nhưng không có quyền xóa tour. Bấm xóa thì server trả mã gì?',
        options: ['401', '403', '404', '429'],
        answer: 1,
        explain: '401 = chưa biết bạn là ai. 403 = biết rồi nhưng không được phép. Nhân viên này đã đăng nhập nên là 403.',
      },
      {
        q: 'Model TensorFlow.js trong dự án là gì?',
        options: [
          'Mạng deep learning được train trên dữ liệu khách hàng',
          'Model tuyến tính 8 đầu vào, trọng số đặt tay, dùng để xếp lại danh sách',
          'Chính là phần chạy ALS',
          'Model tải sẵn của Google để nhận diện ảnh tour',
        ],
        answer: 1,
        explain: 'Chỉ có một lớp Dense(1). ALS chạy trên server bằng JavaScript tự viết. Bị hỏi thì nói thật là chưa train.',
      },
    ],
    cards: [
      'cv-p1-rec-tracking-weights', 'cv-p1-rec-content-based', 'cv-p1-rec-collaborative-als', 'cv-p1-rec-hybrid-score',
      'cv-p1-rec-client-tfjs', 'cv-p1-jwt-cookie-auth', 'cv-p1-rbac-permissions', 'cv-p1-vnpay-flow', 'cv-p1-zalopay-flow',
      'cvt-rec-cb-vs-cf', 'cvt-rec-cosine', 'cvt-rec-matrix-factorization', 'cvt-rec-cold-start', 'cvt-rec-evaluation',
    ],
    sources: [
      'https://github.com/23521228-BuiLeHuyPhuoc/Project-Backend',
      'https://developers.google.com/machine-learning/recommendation',
      'https://developers.google.com/machine-learning/recommendation/collaborative/matrix',
      'https://spark.apache.org/docs/latest/ml-collaborative-filtering.html',
      'https://datatracker.ietf.org/doc/html/rfc7519',
      'https://datatracker.ietf.org/doc/html/rfc2104',
      'https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html',
      'https://docs.zalopay.vn/v2/general/overview.html',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/403',
    ],
  },

  // ---------------------------------------------------------------- du-an-copypro-ly-thuyet
  {
    id: 'du-an-copypro-ly-thuyet',
    part: 'du-an',
    title: 'Dự án 2 · Lý thuyết xoáy: đạo văn, SerpApi, Common Crawl, chấm điểm bài',
    minutes: 45,
    hook: 'CV ghi "Vietnamese–English plagiarism detection using n-gram matching, cosine similarity on embeddings, SerpApi source discovery, and Common Crawl comparison". Một dòng mà có 5 thứ để hỏi xoáy. Bài này trả lời: so cái gì, so với ai, so làm sao, ra điểm thế nào, và từng công cụ dùng để làm gì.',
    goals: [
      'Kể được 5 bước kiểm đạo văn: làm sạch chữ → gom nguồn → chấm 4 kiểu → lấy điểm cao nhất → báo cáo',
      'Tính tay được n-gram và cosine trên ví dụ nhỏ',
      'Nói được SerpApi và Common Crawl khác nhau thế nào và vì sao cần cả hai',
      'Giải thích điểm chất lượng bài (CL) và biết đây là phần không ghi trong CV',
    ],
    sections: [
      {
        type: 'table', title: 'Từng chữ trong CV: nghĩa là gì, code làm gì',
        head: ['Chữ trong CV', 'Nói dễ hiểu', 'Trong code của bạn'],
        rows: [
          ['**Vietnamese–English plagiarism detection**', 'Kiểm bài có chép của ai không, kể cả chép rồi dịch', 'Dịch bài sang thứ tiếng kia để tìm nguồn ở cả hai thứ tiếng'],
          ['**n-gram matching**', 'So từng cụm 3 hoặc 5 từ đi liền nhau', '¦buildNgrams()¦ trong ¦plagiarismService.js¦'],
          ['**cosine similarity on embeddings**', 'Đổi đoạn văn thành dãy số rồi so ý nghĩa', 'Gemini ¦gemini-embedding-001¦ + hàm ¦cosineSimilarity()¦ tự viết'],
          ['**SerpApi source discovery**', 'Nhờ SerpApi tìm trên Google xem trang nào có câu giống', 'Lấy tối đa 5 đường link'],
          ['**Common Crawl comparison**', 'Đọc bản lưu cũ của trang web để so', 'Dùng khi trang thật không mở được'],
          ['**Gemini 2.5 Flash, Llama 3.3 70B, GPT-4**', 'Các AI viết bài', 'Xem mục "Bẫy" ở bài Dự án 2: Llama (Groq) và GPT-4 miễn phí đã gỡ'],
          ['**dataset preparation, fine-tuning, Vertex AI**', 'Gom ví dụ mẫu rồi dạy AI viết theo giọng riêng', 'Ít nhất 10 cặp ví dụ; xem Luồng 3 ở bài Dự án 2'],
          ['**Không ghi trong CV:** trùng nguyên văn, trùng từ, **điểm chất lượng bài (CL)**', 'Có trong code, hỏi tới thì trả lời được là điểm cộng', 'Các phần ghi [Ngoài CV] bên dưới'],
        ],
        note: 'Trong bài này, tên phần có chữ **[CV]** là thứ ghi trong CV nên phải nói được. **[Ngoài CV]** là phần hỏi thêm.',
      },
      {
        type: 'text', title: '[CV] Đạo văn là gì? Máy kiểm được tới đâu?',
        md: '**Đạo văn (plagiarism)** là lấy chữ hoặc ý của người khác làm của mình mà không ghi nguồn. Có 4 kiểu, từ dễ bắt tới khó bắt:\n\n' +
          '1. **Chép y nguyên** (copy–paste).\n' +
          '2. **Chép rồi sửa vài chữ**: đổi "bết dính" thành "nhờn rít".\n' +
          '3. **Viết lại hết câu nhưng giữ ý** (paraphrase).\n' +
          '4. **Dịch từ tiếng khác** (bài tiếng Anh dịch sang tiếng Việt).\n\n' +
          'Nhớ câu này: máy chỉ đo được **độ giống** (similarity). Giống chưa chắc là đạo văn, ví dụ trích dẫn có ghi nguồn. **Người** mới là người kết luận.',
      },
      {
        type: 'sodo', title: 'Sơ đồ kiểm đạo văn: 5 bước',
        w: 680, h: 836,
        groups: [grp(20, 104, 290, 712, 'be'), grp(410, 184, 250, 466, 'ext')],
        nodes: [
          box(30, 20, 270, 56, 'Bài cần kiểm', ['dán chữ, hoặc file PDF, DOCX, TXT']),
          box(30, 144, 270, 72, '1 · Làm sạch chữ', ['Chữ thường, bỏ dấu, bỏ dấu câu;', 'che cụm quá quen ("mua ngay")']),
          box(30, 252, 270, 190, '2 · Gom nguồn để so', ['80 bài cũ của người dùng', 'mẫu quảng cáo có sẵn', 'file tham chiếu tải lên', 'trang web (nếu bật)']),
          box(30, 474, 270, 110, '3 · Chấm từng nguồn, 4 kiểu', ['nguyên văn', 'n-gram · trùng từ', 'embedding + cosine']),
          box(30, 618, 270, 72, '4 · Lấy điểm cao nhất', ['Không lấy trung bình; trùng từ', 'chỉ báo "cùng chủ đề"']),
          box(30, 724, 270, 72, '5 · Báo cáo', ['% giống, mức rủi ro, đoạn trùng,', 'link nguồn → lưu MongoDB']),
          box(430, 222, 220, 64, 'Gemini (dịch)', ['Dịch Việt ↔ Anh để tìm', 'nguồn ở cả hai thứ tiếng']),
          box(430, 308, 220, 64, 'SerpApi', ['Tìm trên Google,', 'trả về tối đa 5 link']),
          box(430, 394, 220, 64, 'Trang web thật', ['Mở từng link, tải HTML,', 'bỏ thẻ, lấy phần chữ']),
          box(430, 480, 220, 64, 'Common Crawl', ['Bản lưu cũ của link đó,', 'khi trang thật không mở được']),
          box(430, 566, 220, 64, 'Gemini embedding', ['Đổi đoạn văn thành', 'dãy số (vector)']),
        ],
        edges: [
          ar([[165, 76], [165, 142]]),
          ar([[165, 216], [165, 250]]),
          ar([[165, 442], [165, 472]]),
          ar([[165, 584], [165, 616]]),
          ar([[165, 690], [165, 722]]),
          ar([[300, 264], [428, 264]]),
          ar([[540, 286], [540, 306]]),
          ar([[540, 372], [540, 392]]),
          ar([[540, 458], [540, 478]], DASH),
          ar([[430, 398], [302, 398]]),
          ar([[430, 512], [366, 512], [366, 430], [302, 430]]),
          ar([[300, 577], [428, 577]], { arrow: 'both' }),
        ],
        texts: [
          hd(30, 130, 'Backend CopyPro'),
          hd(535, 208, 'Dịch vụ bên ngoài', 'middle'),
          lbl(364, 254, 'chữ cần tìm', 'middle'), lbl(364, 388, 'chữ của trang', 'middle'),
          lbl(548, 473, 'mở lỗi thì'), lbl(364, 567, 'chữ ↔ dãy số', 'middle'),
        ],
        md: 'Mẹo nhớ: **Sạch → Gom → Chấm → Cao nhất → Báo cáo.** Bên phải là các dịch vụ ngoài: SerpApi chỉ đưa **đường link**, trang web thật hoặc Common Crawl mới đưa **nội dung** để so.',
      },
      {
        type: 'table', title: '[CV] So cái gì? Bảng chấm thật của 5 kiểu chép',
        head: ['So với câu gốc', 'N-gram', 'Trùng từ', 'Kết luận'],
        rows: [
          ['**Chép y nguyên**', '**100**', '100', 'Bắt được ngay'],
          ['**Sửa vài chữ**: "bết dính" → "nhờn rít"', '**57**', '62', 'N-gram bắt được'],
          ['**Cùng chủ đề**: "Chọn kem chống nắng cho da dầu thế nào? SunCare có loại không bết dính, hợp đi học."', '0', '29', 'Không phải chép, tha'],
          ['**Viết lại ý**: "Thoa SunCare một lần, làn da được che chắn khỏi tia UV cả ngày mà vẫn nhẹ mặt, chẳng loang màu."', '0', '7', 'N-gram mù, chỉ **embedding** bắt được'],
          ['**Dịch sang tiếng Anh**: "SunCare sunscreen protects your skin for 8 hours…"', '0', '5', 'N-gram mù, chỉ **embedding** bắt được'],
        ],
        note: 'Câu gốc: "Kem chống nắng SunCare bảo vệ da suốt 8 giờ, không bết dính và không để lại vệt trắng." Các số là chạy thật bằng hàm ¦scoreTexts()¦ của bạn. Bảng này trả lời luôn câu "vì sao cần cả n-gram lẫn embedding".',
      },
      {
        type: 'text', title: 'Bước 1: Làm sạch chữ trước khi so (normalize)',
        md: 'Máy thấy "Da" và "da" là hai chữ khác nhau. Nên trước khi so phải đưa về cùng một dạng:\n\n' +
          '- Chữ thường hết: "Kem" → "kem".\n- Bỏ dấu tiếng Việt: "chống nắng" → "chong nang", đ → d.\n- Bỏ dấu câu, bỏ khoảng trắng thừa.\n- Bỏ từ chỉ có 1 ký tự.\n- **Che cụm quảng cáo quá quen**: "mua ngay", "freeship", "giảm giá", "số lượng có hạn"… (20 cụm). Bài quảng cáo nào cũng có, để lại sẽ báo nhầm.\n\n' +
          '**Được gì, mất gì?** Bỏ dấu thì kẻ gian gõ không dấu cũng bắt được. Đổi lại "má, mà, mạ" thành một chữ "ma", nên có thể trùng nhầm. Vì so theo **cụm 3–5 từ** nên trùng nhầm hiếm khi xảy ra.',
      },
      {
        type: 'table', title: 'Bước 2: So với ai? 4 nguồn',
        head: ['Nguồn', 'Lấy ở đâu', 'Mặc định'],
        rows: [
          ['**Bài cũ của người dùng**', 'MongoDB, 80 bài mới nhất của chính người đó', 'Bật'],
          ['**Mẫu có sẵn**', '4 câu quảng cáo mẫu viết sẵn trong code', 'Bật'],
          ['**File tham chiếu**', 'Người dùng tải lên: PDF (¦pdf-parse¦), DOCX (¦mammoth¦), TXT, HTML… tối đa 5 file', 'Khi có file'],
          ['**Web**', 'SerpApi tìm link → mở trang thật → lỗi thì Common Crawl', 'Tắt, người dùng tự bật'],
        ],
        note: 'Bấm **Generate** xong, hệ thống **tự kiểm đạo văn** luôn, nhưng chỉ so với bài cũ và mẫu có sẵn. Web để tắt vì chậm và tốn lượt SerpApi.',
      },
      {
        type: 'text', title: '[CV] N-gram matching: so làm sao?',
        md: '**N-gram** là cụm **n từ đi liền nhau**. Trượt một cái khung n từ từ đầu câu tới cuối câu.\n\n' +
          'Câu A: "kem chống nắng bảo vệ da suốt ngày" (8 từ). Khung 3 từ trượt được 6 cụm:\n\n' +
          '- kem chống nắng **(trùng)**\n- chống nắng bảo **(trùng)**\n- nắng bảo vệ **(trùng)**\n- bảo vệ da **(trùng)**\n- vệ da suốt\n- da suốt ngày\n\n' +
          'Câu B: "kem chống nắng bảo vệ da khỏi tia UV" (9 từ, 7 cụm). Có **4 cụm** xuất hiện ở cả hai câu.\n\n' +
          '**Điểm n-gram = số cụm chung / số cụm của câu ngắn hơn** = 4 / 6 = **67%**.\n\n' +
          'Ba câu "vì sao" hay bị hỏi:\n\n' +
          '- **Vì sao so cụm mà không so từng từ?** Vì cụm giữ **thứ tự**. Hai người viết độc lập khó mà trùng 5 từ liền nhau; trùng từng từ lẻ thì chuyện thường.\n' +
          '- **Vì sao 3 hoặc 5?** Bài ngắn dưới 12 từ dùng 3, vì 5 thì chẳng còn mấy cụm. Bài dài dùng 5, vì 3 thì dễ trùng tình cờ ("trong thời gian").\n' +
          '- **Vì sao chia cho câu ngắn hơn?** Chép một đoạn bỏ vào trang web 5.000 từ, chia cho bài dài thì ra 1%, bị lọt. Chia cho bài ngắn thì lộ ngay.',
      },
      {
        type: 'example', title: 'Code n-gram (viết gọn từ plagiarismService.js)', lang: 'js', run: false,
        code: R`// Trượt khung n từ, bỏ vào Set để tra nhanh và không đếm trùng
function buildNgrams(tokens, n) {
  const grams = new Set();
  for (let i = 0; i <= tokens.length - n; i++) {
    grams.add(tokens.slice(i, i + n).join(' '));
  }
  return grams;
}

function ngramScore(a, b) {
  const n = (a.length < 12 || b.length < 12) ? 3 : 5;
  const gramsA = buildNgrams(a, n);
  const gramsB = buildNgrams(b, n);
  let shared = 0;
  for (const g of gramsA) if (gramsB.has(g)) shared++;   // Set.has là O(1)
  return 100 * shared / Math.max(1, Math.min(gramsA.size, gramsB.size));
}`,
        note: 'Độ phức tạp O(a + b): đi qua mỗi bài một lần, nhờ ¦Set¦ (bảng băm). So từng cặp cụm bằng hai vòng lặp thì O(a × b), chậm hơn nhiều.',
      },
      {
        type: 'text', title: '[Ngoài CV] Trùng nguyên văn và trùng từ (Jaccard)',
        md: '**Trùng nguyên văn:** bài của bạn (từ 40 ký tự) nằm trọn trong nguồn → **100%**. Nguồn nằm trọn trong bài → **92%**.\n\n' +
          '**Trùng từ (Jaccard):** đếm xem hai bài có bao nhiêu **từ** giống nhau, không cần thứ tự.\n\n' +
          '```\nJaccard = số từ chung / tổng số từ khác nhau của cả hai bài\n```\n\n' +
          'Câu A và B ở trên: chung 6 từ, tổng cộng 11 từ khác nhau → 6 / 11 = 55%.\n\n' +
          '**Vì sao trùng từ không bị tính là đạo văn?** Thử đảo chữ: "Da bảo vệ ngày suốt chống kem nắng". Đủ 8 từ giống hệt, trùng từ rất cao, nhưng n-gram = 0. Hai quảng cáo cùng bán kem chống nắng đương nhiên chung nhiều từ. Nên điểm này chỉ dùng để báo **"cùng chủ đề"**, và cao nhất cũng chỉ 78.',
      },
      {
        type: 'text', title: '[CV] Embedding + cosine: so ý nghĩa',
        md: '**Embedding** là đổi một đoạn văn thành **một dãy số dài** (vector), do một model AI làm. Model đã đọc rất nhiều văn bản nên biết "da mịn" và "làn da mượt mà" gần nghĩa nhau, và cho hai dãy số **gần giống nhau**.\n\n' +
          'Tưởng tượng mỗi đoạn văn là **một mũi tên**. Cùng ý thì hai mũi tên chỉ cùng hướng.\n\n' +
          '**Cosine similarity** đo góc giữa hai mũi tên:\n\n' +
          '- cùng hướng → **1** (cùng ý)\n- vuông góc → **0** (không liên quan)\n\n' +
          '```\ncosine = (nhân từng cặp số rồi cộng lại) / (độ dài a × độ dài b)\n```\n\n' +
          'Tính tay: a = [3, 4], b = [4, 3]. Tử = 3×4 + 4×3 = 24. Độ dài a = √(9+16) = 5, độ dài b = 5. cosine = 24 / 25 = **0,96**.\n\n' +
          '**Trong dự án:** gửi bài cần kiểm và tối đa 40 nguồn cho ¦gemini-embedding-001¦, nhận về các dãy số, rồi server tự tính cosine. Bài dài mà chưa thấy giống thì cắt thành **khúc khoảng 120 từ, gối nhau 30 từ**, so lại từng khúc. Cắt ra vì một đoạn chép ngắn sẽ bị "pha loãng" trong bài dài.',
      },
      {
        type: 'table', title: 'Cosine bao nhiêu thì bị coi là chép?',
        head: ['Cosine', 'Không trùng từ nào', 'Trùng từ 50%'],
        rows: [
          ['dưới 0,82', '0 (bỏ qua)', '0 (bỏ qua)'],
          ['0,82', '25', '30'],
          ['0,85', '33', '39'],
          ['0,90', '45', '55'],
          ['0,95', '57', '70'],
          ['1,00', '70', '85'],
        ],
        note: 'Vì sao không lấy thẳng cosine × 100? Vì hai đoạn chỉ **cùng chủ đề** đã có cosine 0,7–0,8 rồi. Nên code bỏ hết dưới **0,82**, kéo giãn phần còn lại: ¦(cosine% − 72) / 28¦, rồi nhân **0,7 đến 1** tùy mức trùng từ. Không trùng chữ nào thì chỉ còn 70% điểm, vì ít bằng chứng hơn.',
      },
      {
        type: 'steps', title: 'Bước 3–4: Check từng đoạn rồi ra điểm cuối',
        items: [
          { h: 'Chấm cả bài', md: 'So cả bài với từng nguồn bằng 4 kiểu. **Điểm đạo văn của nguồn = điểm cao nhất** trong ba kiểu: nguyên văn, n-gram, embedding.' },
          { h: 'Nếu cả bài chưa vượt ngưỡng thì soi từng câu', md: 'Cắt bài thành câu (theo . ! ? ; : và xuống dòng, bỏ câu dưới 5 từ). Mỗi câu đem so với từng câu của nguồn. Nhờ vậy chép có 1 câu cũng lộ, và biết **đánh dấu đúng câu nào**.' },
          { h: 'So với ngưỡng 35', md: 'Đoạn nào từ 35 điểm trở lên thì bị đánh dấu. Người dùng chỉnh được: **dễ** 45, **vừa** 35, **gắt** 25.' },
          { h: 'Điểm cả bài = nguồn giống nhất', md: 'Lấy **max** chứ không lấy trung bình. Chép 100% của một nguồn mà 9 nguồn khác 0% thì trung bình ra 10%, sai bét.' },
          { h: 'Xếp mức rủi ro', md: 'Dưới 20: **an toàn**. 20–44: **cần xem lại**. 45–69: **cao**. Từ 70: **nghiêm trọng**. Độ nguyên bản = 100 − độ giống.' },
        ],
      },
      {
        type: 'text', title: '[CV] SerpApi là gì? Dùng ra sao?',
        md: '**Vấn đề:** Internet có hàng tỉ trang, biết bài bị chép từ trang nào mà so? → Hỏi Google.\n\n' +
          '**Nhưng** Google không cho chương trình tự động đọc trang kết quả: gọi nhiều là bị chặn, hiện CAPTCHA. **SerpApi** là dịch vụ trả tiền đứng giữa: mình gửi câu cần tìm, nó tìm Google giùm rồi trả về **JSON** gọn gàng. SERP = Search Engine Results Page, trang kết quả tìm kiếm.\n\n' +
          '**Dự án dùng thế nào:**\n\n' +
          '1. **Chọn câu đáng tìm**: lấy câu dài, nhiều từ có nghĩa trong bài.\n' +
          '2. **Bỏ vào dấu ngoặc kép**, 7–12 từ: ¦"Kem chống nắng SunCare bảo vệ da suốt 8 giờ"¦. Ngoặc kép bắt Google tìm **đúng y cụm đó**. Không có câu đủ dài thì tìm bằng từ khóa.\n' +
          '3. **Tìm 2 lần**: một câu tiếng Việt (¦gl=vn, hl=vi¦), một câu đã dịch sang tiếng Anh (¦gl=us, hl=en¦).\n' +
          '4. **Lấy link**, bỏ link trùng, xen kẽ Việt – Anh, giữ tối đa **5 link**.\n\n' +
          'SerpApi **không kiểm đạo văn**. Nó chỉ cho biết **nên đi đọc trang nào**.',
      },
      {
        type: 'example', title: 'Gọi SerpApi (viết gọn từ commonCrawlService.js)', lang: 'js', run: false,
        code: R`const url = new URL('https://serpapi.com/search.json');
url.searchParams.set('engine', 'google');
url.searchParams.set('q', '"Kem chống nắng SunCare bảo vệ da suốt 8 giờ"');
url.searchParams.set('gl', 'vn');     // tìm như người đang ở Việt Nam
url.searchParams.set('hl', 'vi');     // ngôn ngữ tiếng Việt
url.searchParams.set('api_key', process.env.SERPAPI_API_KEY);   // chỉ để ở server

const data = await (await fetch(url)).json();
const links = data.organic_results.map(r => r.link);   // lấy danh sách link`,
        note: '¦organic_results¦ là kết quả tìm thường (không phải quảng cáo). Mỗi kết quả có ¦title¦, ¦link¦, ¦snippet¦ (đoạn trích ngắn). Snippet ngắn quá nên phải mở link đọc cả trang mới so được.',
      },
      {
        type: 'text', title: '[CV] Common Crawl là gì? Dùng ra sao?',
        md: '**Common Crawl** là tổ chức phi lợi nhuận chuyên **chụp lại trang web** và cho mọi người dùng **miễn phí**. Gần như mỗi tháng chụp vài tỉ trang. Nghĩ nó như **cái kho báo cũ** của Internet.\n\n' +
          '**Vì sao cần:** SerpApi cho link, nhưng mở link thật có thể lỗi: trang sập, đã xóa, chặn robot. Khi đó lấy **bản chụp cũ** trong kho ra so.\n\n' +
          '**Lấy một trang trong kho, 3 bước:**\n\n' +
          '1. **Tra mục lục (CDX Index)**: đưa link, hỏi "trang này nằm ở file nào, từ byte thứ mấy, dài bao nhiêu?".\n' +
          '2. **Tải đúng khúc đó**: mỗi file kho (**WARC**) chứa rất nhiều trang, rất nặng. Dùng header ¦Range¦ để chỉ tải vài chục KB cần thiết.\n' +
          '3. **Giải nén** gzip → lấy HTML → bỏ thẻ → còn chữ để so.\n\n' +
          '**Điểm mấu chốt hay bị hỏi:** Common Crawl **không tìm theo nội dung được**. Nó chỉ tra được khi **đã có link**. Vì vậy phải có SerpApi đi trước.',
      },
      {
        type: 'example', title: 'Đọc một trang từ Common Crawl (viết gọn)', lang: 'js', run: false,
        code: R`// 1. Tra mục lục: link này nằm ở đâu trong kho?
const cdx = new URL('https://index.commoncrawl.org/CC-MAIN-2026-47-index');
cdx.searchParams.set('url', 'example.com/bai-viet');
cdx.searchParams.set('output', 'json');
cdx.searchParams.append('filter', 'status:200');     // chỉ lấy trang tải thành công
const rec = JSON.parse((await (await fetch(cdx)).text()).split('\n')[0]);
// rec = { filename: 'crawl-data/…/….warc.gz', offset: '123456', length: '8000', … }

// 2. Chỉ tải đúng khúc chứa trang đó
const start = Number(rec.offset);
const end = start + Number(rec.length) - 1;
const res = await fetch('https://data.commoncrawl.org/' + rec.filename, {
  headers: { range: 'bytes=' + start + '-' + end },   // server trả mã 206 Partial Content
});

// 3. Giải nén, bỏ phần đầu, bỏ thẻ HTML → còn chữ
const html = await unzipAndGetHtml(res);
const text = htmlToText(html);`,
      },
      {
        type: 'table', title: 'SerpApi và Common Crawl: ai làm gì?',
        head: ['So sánh', 'SerpApi', 'Common Crawl'],
        rows: [
          ['**Giống như**', 'Người thủ thư chỉ kệ sách', 'Cái kho báo cũ'],
          ['**Đưa vào**', 'Một câu văn', 'Một đường link'],
          ['**Nhận về**', 'Danh sách link + trích ngắn', 'Toàn bộ HTML của trang'],
          ['**Tìm theo nội dung?**', 'Được (nhờ Google)', '**Không**, chỉ tra theo link'],
          ['**Dữ liệu**', 'Mới, theo Google', 'Cũ hơn, theo đợt chụp'],
          ['**Giá**', 'Trả tiền, giới hạn lượt', 'Miễn phí'],
        ],
        note: 'Thứ tự thật trong code: **SerpApi** tìm link → mở **trang thật** → mở lỗi mới dùng **Common Crawl**. Mỗi request tối đa 15 giây, cả phần web tối đa 150 giây.',
      },
      {
        type: 'text', title: '[CV] Vietnamese–English: bắt kiểu "chép rồi dịch" thế nào?',
        md: 'Bài tiếng Việt dịch từ blog tiếng Anh thì **không chung chữ nào**, n-gram bằng 0. Dự án làm 3 việc:\n\n' +
          '1. **Nhận ra ngôn ngữ**: có dấu tiếng Việt thì là tiếng Việt; không thì đếm từ hay gặp của mỗi thứ tiếng.\n' +
          '2. **Dịch** bài sang thứ tiếng kia bằng Gemini, rồi tìm Google ở **cả hai thứ tiếng** → ra được nguồn tiếng Anh.\n' +
          '3. **So bằng embedding**: model embedding hiểu nhiều thứ tiếng, câu Việt và câu Anh cùng ý vẫn cho dãy số gần nhau.\n\n' +
          '**Giới hạn phải biết:** bản dịch **chỉ dùng để tìm kiếm**, chưa đem so n-gram. Nên chép rồi dịch hiện chỉ trông vào embedding. Cách cải thiện: so n-gram giữa **bản dịch** và nguồn nữa.',
      },
      {
        type: 'table', title: '[Ngoài CV] Chấm điểm chất lượng bài (CL): thang 100',
        head: ['Tiêu chí', 'Tối đa', 'Chấm bằng gì'],
        rows: [
          ['**Đúng yêu cầu**', '20', 'Bao nhiêu % từ khóa trong brief xuất hiện trong bài'],
          ['**Đúng dạng bài**', '20', 'Đủ các phần của loại bài. Ví dụ bài mạng xã hội cần hook, caption, hashtag, lời kêu gọi'],
          ['**Dễ đọc**', '18', 'Câu dài 4–32 từ, có xuống dòng hoặc gạch đầu dòng, có dấu tiếng Việt'],
          ['**Kêu gọi hành động**', '15', 'Có cụm như "mua ngay", "đăng ký" (+5 mỗi cụm), từ nói lợi ích (+2)'],
          ['**Độ dài**', '15', 'Nằm trong khoảng số từ của loại bài. Ví dụ bài mạng xã hội cỡ vừa: 80–190 từ'],
          ['**Cụ thể**', '12', 'Có con số, gạch đầu dòng, từ khóa sản phẩm, ít lặp từ'],
        ],
        note: 'Cộng lại đúng 100, rồi **trừ điểm**: chép lại prompt (tới −45), văn sáo rỗng kiểu "chất lượng cao, giá cả hợp lý" (tới −16), và đạo văn. Bài lỗi (rỗng, có chữ "undefined", ký tự hỏng) thì 0 điểm.',
      },
      {
        type: 'text', title: '[Ngoài CV] Đạo văn kéo điểm chất lượng xuống thế nào?',
        md: '- Giống dưới 20%: **không trừ**.\n- 20–44%: trừ độ giống × 0,35.\n- 45–69%: trừ độ giống × 0,55.\n- Từ 70%: trừ độ giống × 0,75.\n- Và điểm không bao giờ vượt quá **100 − độ giống**.\n\n' +
          '**Ví dụ chạy thật:** bài quảng cáo SunCare tốt được **79** điểm. Nếu giống nguồn khác 25% còn **70**, 50% còn **50**, 75% còn **23**. Bài sáo rỗng "Sản phẩm tốt, chất lượng cao, giá cả hợp lý…" chỉ được **10**.\n\n' +
          '**Phải nói rõ khi bị hỏi:** đây là **luật tự viết** chạy ở frontend (¦contentQuality.ts¦), **không phải AI chấm**. Ưu điểm: nhanh, miễn phí, giải thích được từng điểm. Nhược điểm: không hiểu nghĩa, nhồi từ khóa là ăn điểm. Cải thiện: nhờ AI chấm (LLM-as-judge) hoặc cho người dùng chấm sao.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Bộ kiểm đạo văn của bạn chạy thế nào?',
        en: 'It has five steps. First, I clean the text: lower case, no accents, no punctuation. Second, I collect texts to compare with: the user\'s old posts, sample texts, uploaded files and web pages. Third, I score each source in four ways: exact match, n-gram overlap, word overlap and embedding similarity. Fourth, I take the highest score of exact match, n-gram and embedding. Word overlap only shows the same topic. Finally, the report shows the score, the matched sentences and the source links.',
        vi: 'Có năm bước. Một, làm sạch chữ: chữ thường, bỏ dấu, bỏ dấu câu. Hai, gom văn bản để so: bài cũ của người dùng, mẫu có sẵn, file tải lên và trang web. Ba, chấm mỗi nguồn theo bốn kiểu: trùng nguyên văn, n-gram, trùng từ, embedding. Bốn, lấy điểm cao nhất của nguyên văn, n-gram và embedding; trùng từ chỉ cho biết cùng chủ đề. Cuối cùng, báo cáo hiện điểm, câu bị trùng và link nguồn.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: N-gram là gì? Vì sao 3 với 5?',
        en: 'An n-gram is a group of n words in a row. For example, "I love green tea" has two 3-grams: "I love green" and "love green tea". If two texts share many n-grams, one may be copied from the other. I use 3 words for short texts and 5 words for longer texts. A short text has too few 5-word groups. A long text has many 3-word groups that match by chance.',
        vi: 'N-gram là cụm n từ đi liền nhau. Ví dụ "I love green tea" có hai cụm 3 từ. Hai bài chung nhiều cụm thì có thể bài này chép bài kia. Tôi dùng 3 từ cho bài ngắn và 5 từ cho bài dài. Bài ngắn thì có quá ít cụm 5 từ. Bài dài thì nhiều cụm 3 từ trùng tình cờ.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Cosine similarity trên embedding là gì?',
        en: 'An embedding model turns a text into a list of numbers, called a vector. Texts with a similar meaning get vectors that point in a similar direction. Cosine similarity measures the angle between two vectors. One means the same direction, and zero means not related. So it can catch paraphrasing, when the words change but the meaning stays the same.',
        vi: 'Model embedding đổi đoạn văn thành một dãy số gọi là vector. Đoạn văn gần nghĩa thì vector chỉ cùng một hướng. Cosine đo góc giữa hai vector: một là cùng hướng, không là không liên quan. Nên nó bắt được kiểu viết lại câu, khi chữ thay đổi mà ý giữ nguyên.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Vì sao cần cả n-gram lẫn embedding?',
        en: 'They catch different things. N-grams catch copied words, but they miss paraphrasing. Embeddings catch similar meaning, but two ads for the same product also have a similar meaning, so they can give false alarms. So I only count the embedding when the cosine is at least 0.82. And if few words match, I lower that score.',
        vi: 'Mỗi cái bắt một kiểu. N-gram bắt chữ bị chép nhưng bỏ sót kiểu viết lại. Embedding bắt được ý giống nhau, nhưng hai quảng cáo cùng sản phẩm cũng có ý giống nhau nên dễ báo nhầm. Vì vậy tôi chỉ tính embedding khi cosine từ 0,82 trở lên, và nếu ít từ trùng thì hạ điểm đó xuống.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Điểm 57% nghĩa là 57% bài bị chép à?',
        en: 'No. It is the strongest match with one source. It is not the part of the text that was copied. I use the highest score, not the average, because one copied source is already a problem. A better report would also show how much of the text was copied.',
        vi: 'Không. Đó là mức giống mạnh nhất với một nguồn, không phải phần trăm bài bị chép. Tôi lấy điểm cao nhất chứ không lấy trung bình, vì chỉ cần chép một nguồn là đã có vấn đề. Báo cáo tốt hơn thì nên hiện thêm bao nhiêu phần của bài bị chép.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Vì sao dùng cả SerpApi và Common Crawl?',
        en: 'They do different jobs. SerpApi searches Google and gives me links, because I do not know which pages to check. But it does not give me the full page. So my server opens each link and reads it. If the page is down or blocks my server, I read an old copy from Common Crawl. Common Crawl is a free archive of web pages. It cannot search by content. I must have the URL first, so SerpApi comes first.',
        vi: 'Hai cái làm hai việc khác nhau. SerpApi tìm trên Google và cho tôi đường link, vì tôi không biết phải kiểm trang nào. Nhưng nó không cho nội dung cả trang, nên server của tôi mở từng link để đọc. Trang sập hoặc chặn server thì tôi đọc bản cũ trong Common Crawl, một kho lưu trang web miễn phí. Common Crawl không tìm theo nội dung được, phải có link trước, nên SerpApi đi trước.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Sao không tự viết code đọc trang kết quả Google?',
        en: 'Google blocks scripts that read its search page, for example with a CAPTCHA. The page layout also changes often, so my code would break. SerpApi handles this and returns clean JSON. The trade-off is that it costs money and has a search limit. So each check only runs a few searches and reads at most five links.',
        vi: 'Google chặn chương trình đọc trang tìm kiếm, ví dụ hiện CAPTCHA. Giao diện trang cũng hay đổi nên code sẽ hỏng. SerpApi lo việc đó và trả về JSON gọn gàng. Đổi lại nó tốn tiền và giới hạn lượt, nên mỗi lần kiểm tôi chỉ tìm vài lượt và đọc tối đa năm link.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Chép bài tiếng Anh rồi dịch ra tiếng Việt thì sao?',
        en: 'N-grams do not work across languages, because the words are different. So I use Gemini to translate the text, and I search Google in both languages. Then I compare with embeddings, which compare meaning, not words. One limit is that I only use the translation for searching. Next, I would also run n-grams on the translated text.',
        vi: 'N-gram không dùng được giữa hai thứ tiếng vì chữ khác nhau. Nên tôi nhờ Gemini dịch rồi tìm Google ở cả hai thứ tiếng. Sau đó so bằng embedding, vì embedding so ý nghĩa chứ không so chữ. Giới hạn là bản dịch chỉ dùng để tìm kiếm. Bước tiếp theo, tôi sẽ chạy n-gram trên cả bản dịch.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Ngưỡng 0,82 lấy ở đâu? Làm sao biết kiểm đúng?',
        en: 'To be honest, I chose the thresholds myself and checked them with a small set of test cases. I have not measured them on a large dataset. The right way is to collect pairs of texts and label them as copied or not copied. Then I can measure precision and recall. Precision shows how many alarms are correct. Recall shows how many copies we find.',
        vi: 'Nói thật là tôi tự chọn ngưỡng và thử bằng một bộ test nhỏ, chưa đo trên dữ liệu lớn. Cách đúng là gom các cặp văn bản, gắn nhãn chép hay không chép, rồi đo precision và recall. Precision cho biết trong các lần báo có bao nhiêu lần đúng. Recall cho biết trong các bài chép thật tìm ra được bao nhiêu.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Báo 0% thì chắc chắn không đạo văn?',
        en: 'Not always. It only means I found no match in the sources I checked. I read at most five web links, not the whole internet. So the report also shows how many sources were checked. The tool helps a person decide. It does not prove anything by itself.',
        vi: 'Chưa chắc. Nó chỉ có nghĩa là không thấy trùng trong các nguồn đã kiểm. Tôi đọc tối đa năm link chứ không phải cả Internet. Vì vậy báo cáo có ghi đã kiểm bao nhiêu nguồn. Công cụ giúp con người quyết định chứ tự nó không chứng minh được gì.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: SerpApi hoặc Gemini chết thì sao?',
        en: 'The check still finishes. If the embedding service fails, I still use exact match and n-grams. If SerpApi fails, I still compare with saved posts and uploaded files. The report saves the error, so the user knows the web was not checked. Each request has a timeout, and the whole web check stops after 150 seconds.',
        vi: 'Việc kiểm vẫn chạy xong. Embedding lỗi thì vẫn còn nguyên văn và n-gram. SerpApi lỗi thì vẫn so với bài đã lưu và file tải lên. Báo cáo ghi lại lỗi để người dùng biết web chưa được kiểm. Mỗi request có thời gian chờ tối đa, và cả phần web dừng sau 150 giây.',
      },
      {
        type: 'say', title: 'Hỏi xoáy: Bạn chấm điểm chất lượng bài viết thế nào?',
        en: 'This score uses rules, not AI. It has six parts: matching the brief, the right format, easy reading, a call to action, length, and specific details. The total is 100. Then I take points away if the text repeats the prompt, sounds too general, or has a high plagiarism score. It is fast and free, but it does not understand meaning. A better way is to ask an AI model or real users to rate the text.',
        vi: 'Điểm này dùng luật, không dùng AI. Có sáu phần: đúng brief, đúng dạng bài, dễ đọc, có kêu gọi hành động, độ dài, và cụ thể. Tổng là 100. Sau đó trừ điểm nếu bài lặp lại prompt, viết chung chung, hoặc đạo văn cao. Nó nhanh và miễn phí nhưng không hiểu nghĩa. Cách tốt hơn là nhờ model AI hoặc người dùng thật chấm.',
      },
      {
        type: 'warn', title: 'Bẫy hay bị hỏi vặn',
        md: '- **"Em tìm bài trên Common Crawl"** là sai. Common Crawl không tìm theo nội dung, chỉ tra theo link.\n' +
          '- **"SerpApi kiểm đạo văn"** là sai. Nó chỉ tìm link, code của bạn mới kiểm.\n' +
          '- CV ghi "Common Crawl comparison". Nói cho đúng: **đọc trang thật trước, Common Crawl là dự phòng**.\n' +
          '- Đừng nói "cosine trên 82% là đạo văn". 0,82 chỉ là mốc **bắt đầu tính điểm**.\n' +
          '- N-gram ở đây là cụm **từ**, không phải cụm ký tự.\n' +
          '- Điểm CL **không phải AI chấm** và **không ghi trong CV**.\n' +
          '- Hỏi bảo mật: server mở cả link người dùng dán trong bài, chưa chặn địa chỉ nội bộ, nên có nguy cơ **SSRF** (lừa server gọi vào mạng trong). Biết và nói ra được là điểm cộng.',
      },
    ],
    quiz: [
      {
        q: 'Câu "tôi rất thích cà phê" (5 từ) có mấy cụm 3-gram?',
        options: ['2', '3', '4', '5'],
        answer: 1,
        explain: '"tôi rất thích", "rất thích cà", "thích cà phê". Công thức: số từ − n + 1 = 5 − 3 + 1 = 3.',
      },
      {
        q: 'Một người viết lại hết câu chữ của bài gốc nhưng giữ nguyên ý. Cách nào bắt được?',
        options: ['Trùng nguyên văn', 'N-gram', 'Embedding + cosine', 'Đếm số từ'],
        answer: 2,
        explain: 'Chữ đã đổi hết nên nguyên văn và n-gram đều bằng 0. Embedding so ý nghĩa nên vẫn thấy giống.',
      },
      {
        q: 'Vì sao phải gọi SerpApi trước rồi mới dùng tới Common Crawl?',
        options: [
          'Vì SerpApi miễn phí còn Common Crawl tốn tiền',
          'Vì Common Crawl chỉ tra được theo đường link, không tìm theo nội dung; SerpApi cho đường link',
          'Vì Common Crawl chỉ có trang tiếng Anh',
          'Vì SerpApi tải được cả trang, Common Crawl thì không',
        ],
        answer: 1,
        explain: 'SerpApi: đưa câu văn, nhận link. Common Crawl: đưa link, nhận nội dung trang cũ. Nên SerpApi đi trước.',
      },
      {
        q: 'Bài giống nguồn X 100%, giống 9 nguồn khác 0%. CopyPro báo độ giống bao nhiêu?',
        options: ['10%, vì lấy trung bình', '50%', '100%, vì lấy nguồn giống nhất', '0%, vì đa số nguồn không trùng'],
        answer: 2,
        explain: 'Lấy điểm cao nhất (max). Lấy trung bình thì một lần chép trọn vẹn sẽ bị các nguồn khác làm mờ đi.',
      },
      {
        q: 'Vector a = [1, 0], b = [0, 1]. Cosine bằng bao nhiêu, nghĩa là gì?',
        options: ['1, giống hệt', '0, không liên quan', '0,5, hơi giống', '−1, ngược nhau'],
        answer: 1,
        explain: 'Nhân từng cặp: 1×0 + 0×1 = 0. Hai mũi tên vuông góc, tức là không liên quan.',
      },
      {
        q: 'Điểm chất lượng bài (CL) trong CopyPro do đâu mà có?',
        options: [
          'Gemini đọc bài rồi chấm',
          'Người dùng chấm sao',
          'Công thức 6 tiêu chí tự viết ở frontend, bị trừ khi đạo văn cao',
          'SerpApi trả về',
        ],
        answer: 2,
        explain: 'Là luật tự viết trong contentQuality.ts: đúng yêu cầu 20, đúng dạng 20, dễ đọc 18, kêu gọi 15, độ dài 15, cụ thể 12.',
      },
      {
        q: 'Hai quảng cáo kem chống nắng của hai shop khác nhau chung nhiều từ lẻ nhưng không chung cụm 5 từ nào. CopyPro kết luận gì?',
        options: [
          'Đạo văn nghiêm trọng',
          'Chỉ là cùng chủ đề, không tính là chép',
          'Không so được',
          'Lỗi, phải chấm lại',
        ],
        answer: 1,
        explain: 'Trùng từ lẻ (Jaccard) chỉ dùng để báo "cùng chủ đề". Điểm đạo văn lấy từ nguyên văn, n-gram và embedding.',
      },
    ],
    cards: ['cv-cp-plagiarism-scoring', 'cv-cp-plagiarism-web-files'],
    sources: [
      'https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing',
      'https://serpapi.com/search-api',
      'https://commoncrawl.org/get-started',
      'https://index.commoncrawl.org/',
      'https://ai.google.dev/gemini-api/docs/embeddings',
      'https://scikit-learn.org/stable/modules/metrics.html',
      'https://web.stanford.edu/~jurafsky/slp3/3.pdf',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Range',
    ],
  },
];
