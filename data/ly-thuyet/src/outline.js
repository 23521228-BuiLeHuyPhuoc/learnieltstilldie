/* Dàn bài Lý thuyết phỏng vấn C++ (#/ly-thuyet). Thứ tự order là thứ tự học gợi ý.
   Nội dung từng bài nằm ở p1-*.js … p5-*.js (mỗi file export một mảng bài). Dựng: node scripts/build-ly-thuyet.js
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
  ],
  order: [
    'bo-nho', 'con-tro', 'cap-phat', 'const-static', 'tu-khoa', 'ep-kieu', 'bien-dich', 'ngon-ngu-c',
    'oop', 'da-hinh', 'virtual-dtor', 'vong-doi', 'copy-rule', 'raii', 'move', 'modern', 'template', 'ngoai-le',
    'vector-list', 'map-hash', 'adapter-iterator', 'big-o-sort', 'mang-chuoi', 'linked-list', 'stack-cay-do-thi',
    'linux', 'build-debug', 'git', 'da-luong', 'mang', 'vien-thong',
    'giai-quyet', 'trinh-bay',
  ],
};
