/* Dàn bài Lý thuyết phỏng vấn (#/phong-van-cv/ly-thuyet): Phần 1–5 là C++, Phần 6 là 3 dự án trong CV, Phần 7–8 là công nghệ & thư viện trong 2 dự án Travel Booking & CopyPro.
   Thứ tự order là thứ tự học gợi ý. Nội dung từng bài nằm ở p1-*.js … p8-*.js (mỗi file export một mảng bài). Dựng: node scripts/build-ly-thuyet.js
   Quy ước viết: chữ ¦ trong mọi chuỗi được đổi thành dấu ` khi dựng (để viết `code` trong markdown cho gọn);
   code C++ viết bằng String.raw để giữ nguyên "\n". */
'use strict';
module.exports = {
  parts: [
    { id: 'core', title: 'Phần 1 · C/C++ nền tảng & bộ nhớ', desc: 'Chương trình chạy thế nào dưới bộ nhớ: stack/heap, con trỏ, cấp phát động, const/static, ép kiểu, quá trình biên dịch và C. Phần bị hỏi kỹ nhất.' },
    { id: 'oop', title: 'Phần 2 · OOP & C++ hiện đại', desc: '4 tính chất OOP, đa hình với vtable, virtual destructor, vòng đời đối tượng, Rule of 3/5/0, RAII và smart pointer, move semantics, lambda, template, ngoại lệ.' },
    { id: 'stl', title: 'Phần 3 · STL & thuật toán (DSA)', desc: 'Chọn container và biết độ phức tạp, iterator invalidation, rồi các mẫu thuật toán mức LeetCode Easy–Medium hay gặp khi phỏng vấn intern.' },
    { id: 'sys', title: 'Phần 4 · Linux, hệ thống & mạng', desc: 'Lệnh Linux, build và debug (g++, Make/CMake, GDB, Valgrind/ASan), Git, đa luồng, mạng TCP/IP và socket, viễn thông SIP/IMS/Diameter ở mức cơ bản.' },
    { id: 'ps', title: 'Phần 5 · Giải quyết vấn đề & trình bày', desc: 'Cách nghĩ thành tiếng khi gặp bài lạ, quy trình xử lý sự cố (crash, rò bộ nhớ, chậm, lỗi lúc có lúc không), tự giới thiệu và kể dự án bằng tiếng Anh.' },
    { id: 'du-an', title: 'Phần 6 · Dự án trong CV', desc: 'Travel Booking, CopyPro và kỳ thực tập AIPOWER: dự án để làm gì, sơ đồ kiến trúc toàn hệ thống, các luồng chính, câu hỏi hay gặp và cách trả lời dễ hiểu. Hai bài "Lý thuyết xoáy" giảng từng thuật ngữ ghi trong CV.' },
    { id: 'cv-be', title: 'Phần 7 · Backend, Bảo mật, Database & Tích hợp (2 dự án CV)', desc: 'Giải thích dễ hiểu từng công nghệ và thư viện phía server của Travel Booking & CopyPro: JWT, HttpOnly cookie, bcrypt, OTP, RBAC, Node.js, Express, Helmet/CORS/Rate-limit, Joi, MongoDB/Mongoose, Multer/Cloudinary, pdf-parse/mammoth, Nodemailer, Pug SSR, LRU Cache, Vercel, Git, VNPay/ZaloPay và AI/LLM.' },
    { id: 'cv-fe', title: 'Phần 8 · Frontend & Ngôn ngữ (CopyPro & Travel Booking)', desc: 'Giải thích thực chiến toàn bộ thư viện và ngôn ngữ phía giao diện: TanStack Query, Zustand, Axios, React Hook Form, Next.js 14 App Router, React, TypeScript, JavaScript, HTML/CSS, Tailwind v4, shadcn/Radix và daisyUI.' },
  ],
  order: [
    'bo-nho', 'con-tro', 'cap-phat', 'const-static', 'tu-khoa', 'ep-kieu', 'bien-dich', 'ngon-ngu-c',
    'oop', 'da-hinh', 'virtual-dtor', 'vong-doi', 'copy-rule', 'raii', 'move', 'modern', 'template', 'ngoai-le',
    'vector-list', 'map-hash', 'adapter-iterator', 'big-o-sort', 'mang-chuoi', 'linked-list', 'stack-cay-do-thi',
    'linux', 'build-debug', 'git', 'da-luong', 'mang', 'vien-thong',
    'giai-quyet', 'trinh-bay',
    'du-an-travel', 'du-an-travel-ly-thuyet', 'du-an-copypro', 'du-an-copypro-ly-thuyet', 'du-an-aipower',
    'cv-node', 'cv-express', 'cv-joi', 'cv-auth', 'cv-mongo', 'cv-file-mail', 'cv-ssr-cache-deploy', 'cv-pay-ai',
    'cv-js', 'cv-ts', 'cv-ui-css', 'cv-react', 'cv-nextjs', 'cv-axios-rhf', 'cv-tq-zustand',
  ],
};
