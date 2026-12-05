/* Phần 4 · Linux, Hệ thống, Đa luồng, Mạng & Viễn thông (6 bài, phủ 55 thẻ). Chữ ¦ = dấu ` (đổi khi dựng). */
'use strict';
const R = String.raw;

module.exports = [
  // ---------------------------------------------------------------- 26. linux
  {
    id: 'linux',
    part: 'sys',
    title: 'Lệnh Linux hằng ngày, xử lý log, Bash, SSH & Docker cơ bản',
    minutes: 30,
    hook: 'Ứng dụng viễn thông C++ gần như luôn chạy trên server Linux. Phỏng vấn không bắt thuộc từ điển manpage — họ hỏi đúng câu: "Giờ tìm Call-ID trong đống log, xem port 5060 ai giữ, sửa quyền chạy script thì gõ lệnh gì?"',
    goals: [
      'Đọc và lọc file log nhanh bằng ¦tail -f¦, ¦less¦, ¦grep¦, ¦awk¦, ¦sed¦ và ghép lệnh bằng ¦|¦ / ¦>¦',
      'Tìm file, kiểm tra CPU/RAM/đĩa/tiến trình/port mạng (¦find¦, ¦ps¦, ¦pgrep¦, ¦kill¦, ¦ss¦, ¦df¦, ¦du¦, ¦free¦)',
      'Sửa quyền và chủ sở hữu (¦chmod¦, ¦chown¦), viết Bash script cơ bản (¦$1¦, ¦$?¦, ¦&&¦, ¦set -e¦), ¦ssh¦/¦scp¦',
      'Phân biệt Docker ¦image¦ với ¦container¦ và các lệnh dựng/chạy/xem log cơ bản',
    ],
    sections: [
      {
        type: 'table', title: 'Sổ tay lệnh Linux tra nhanh theo việc',
        head: ['Việc cần làm', 'Lệnh chuẩn', 'Ý nghĩa cờ hay dùng'],
        rows: [
          ['Xem cuối log & theo dõi trực tiếp', '¦tail -n 100 app.log¦ · ¦tail -f app.log¦', '¦-n¦ số dòng cuối; ¦-f¦ theo dõi dòng mới ghi; ¦less¦ cuộn tới lui + ¦/tu_khoa¦'],
          ['Tìm chuỗi trong log', '¦grep -rn "Call-ID" /var/log/ims¦', '¦-r¦ đệ quy thư mục; ¦-n¦ hiện số dòng; ¦-i¦ không phân biệt hoa thường'],
          ['Tìm file theo tên/ngày/cỡ', '¦find /var/log -name "*.log" -mtime -1 -size +10M¦', '¦-name¦ mẫu tên; ¦-mtime -1¦ sửa trong 1 ngày qua; ¦-size +10M¦ lớn hơn 10 MB'],
          ['Xem tiến trình & dừng', '¦ps aux | grep myapp¦ · ¦pgrep -a myapp¦ · ¦kill -15 PID¦', '¦-15¦ (SIGTERM) xin tắt tử tế; chỉ dùng ¦kill -9¦ (SIGKILL) khi bị treo cứng'],
          ['Kiểm port đang mở', '¦ss -tulnp¦', '¦-t¦ TCP, ¦-u¦ UDP, ¦-l¦ listening, ¦-n¦ hiện số port, ¦-p¦ hiện tên tiến trình'],
          ['Kiểm đĩa & RAM', '¦df -h¦ · ¦du -sh /var/log/*¦ · ¦free -h¦', '¦df¦ dung lượng ổ đĩa; ¦du -sh¦ cỡ thư mục; ¦free -h¦ RAM + swap dạng MB/GB'],
          ['Tách cột & thay chữ', '¦awk -F, \'{print $1, $3}\'¦ · ¦sed -i.bak \'s/5060/5070/g\' sip.conf¦', 'Nháy đơn ¦\'...\'¦ tránh shell tự thay ¦$1¦; chạy ¦sed¦ không ¦-i¦ để xem thử trước!'],
        ],
      },
      {
        type: 'cmd', title: 'Quyền file (chmod, chown), chuyển hướng & đường ống (|, >)',
        code: R`# Chmod: r=4, w=2, x=1 (User / Group / Others)
chmod +x run.sh              # cấp quyền chạy
chmod 755 app                # rwxr-xr-x: chủ sửa+chạy, người khác đọc+chạy
sudo chown -R app:app /var/log/myapp   # đổi chủ sở hữu & nhóm đệ quy

# Redirection & Pipe
./app > out.log 2>&1         # gộp cả stdout (1) và stderr (2) vào file out.log
grep "ERROR" app.log | wc -l # nối stdout lệnh trước làm stdin lệnh sau -> đếm số dòng lỗi`,
      },
      {
        type: 'cmd', title: 'Bash script, làm việc từ xa (ssh/scp) & Docker cơ bản',
        code: R`#!/usr/bin/env bash
set -e                       # dừng ngay nếu có lệnh nào trả exit code != 0
echo "Tham so 1 = $1, exit code lenh truoc = $?"
g++ -std=c++17 main.cpp -o app && ./app   # chỉ chạy ./app nếu biên dịch thành công (exit 0)

# Từ xa & Docker (Image = khuôn chỉ đọc từ Dockerfile; Container = bản đang chạy)
ssh user@10.0.0.5
scp -r user@10.0.0.5:/var/log/call.pcap ./
docker build -t myapp .
docker run -d -p 8080:8080 --name c1 myapp
docker ps && docker logs c1 && docker exec -it c1 sh`,
        note: 'Container dùng chung nhân (kernel) hệ điều hành máy chủ nên nhẹ và khởi động nhanh trong tích tắc, khác hẳn máy ảo VM phải chạy cả một OS riêng.',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'For log investigation on Linux, I use tail -f to watch live output, grep -rn to find IDs across folders, and awk or sed to extract columns or filter fields. I check running processes with ps or pgrep, inspect open sockets with ss -tulnp, and check disk or memory with df -h, du -sh, and free -h. For packaging, a Docker image is a read-only template built from a Dockerfile, while a container is a running instance sharing the host kernel.',
        vi: 'Khi kiểm tra log trên Linux, tôi dùng tail -f để xem log trực tiếp, grep -rn để tìm ID qua nhiều thư mục, và awk hoặc sed để trích cột hay lọc trường. Tôi kiểm tiến trình bằng ps hoặc pgrep, kiểm cổng mạng đang mở bằng ss -tulnp, và xem ổ đĩa hay RAM bằng df -h, du -sh, free -h. Về đóng gói, Docker image là khuôn chỉ đọc build từ Dockerfile, còn container là một bản đang chạy dùng chung kernel máy chủ.',
      },
    ],
    quiz: [
      { q: 'Để xem cổng TCP/UDP nào đang lắng nghe cùng tên tiến trình đang giữ cổng đó, nên chạy lệnh nào?', options: ['¦df -h¦', '¦ss -tulnp¦', '¦du -sh¦', '¦chmod +x¦'], answer: 1, explain: '¦ss -tulnp¦ liệt kê các socket listening (¦-l¦) TCP/UDP (¦-t -u¦), số port (¦-n¦) và tiến trình (¦-p¦).' },
      { q: 'Khi chạy ¦awk \'{print $3}\' app.log¦, vì sao phải bọc lệnh ¦awk¦ trong dấu nháy đơn ¦\'...\'¦ thay vì nháy kép?', options: ['Vì nháy kép bị lỗi font', 'Để shell Bash không diễn giải nhầm ¦$3¦ thành tham số thứ 3 của script hiện tại', 'Để chạy nhanh hơn', '¦awk¦ không nhận dấu nháy kép'], answer: 1, explain: 'Trong dấu nháy đơn mọi ký tự kể cả ¦$¦ được giữ nguyên giao cho ¦awk¦.' },
      { q: 'Khác nhau giữa ¦kill PID¦ (SIGTERM 15) và ¦kill -9 PID¦ (SIGKILL 9) là?', options: ['Giống nhau', '¦kill PID¦ gửi tín hiệu yêu cầu dừng để app kịp dọn dẹp/lưu log; ¦kill -9¦ ép nhân OS chấm dứt ngay lập tức không dọn gì', '¦kill -9¦ chỉ tạm dừng tiến trình', '¦kill PID¦ xóa file thực thi'], answer: 1, explain: 'Luôn thử ¦SIGTERM¦ trước; ¦SIGKILL¦ dễ để lại file tạm hoặc hỏng trạng thái chưa flush.' },
      { q: '¦chmod¦ và ¦chown¦ khác nhau thế nào?', options: ['¦chmod¦ đổi quyền (r/w/x), ¦chown¦ đổi người/nhóm sở hữu file', 'Ngược lại', 'Cả hai đều chỉ đổi quyền đọc', 'Chỉ dùng cho thư mục'], answer: 0, explain: 'Nhớ nhanh: ¦mod¦ = mode (quyền hạn), ¦own¦ = owner (chủ sở hữu).' },
      { q: 'Sự khác biệt cốt lõi giữa Docker image và Docker container là?', options: ['Image là khuôn chỉ đọc (template), container là một phiên bản đang chạy (instance) tạo từ image đó', 'Image chỉ chạy trên Linux, container chỉ trên Windows', 'Mỗi image chỉ tạo tối đa 1 container', 'Container chứa cả kernel riêng như máy ảo'], answer: 0, explain: 'Từ một image có thể chạy đồng thời nhiều container cô lập dùng chung kernel của host.' },
    ],
    cards: [
      'jd-linux-tail-log', 'jd-linux-grep-logs', 'jd-linux-find-files', 'jd-linux-process', 'jd-linux-ports',
      'jd-linux-disk-mem', 'jd-linux-permissions', 'jd-linux-chown', 'jd-linux-pipes', 'jd-linux-script',
      'jd-linux-ssh-scp', 'jd-linux-awk-sed', 'jd-linux-docker',
    ],
    sources: [
      'https://man7.org/linux/man-pages/man1/grep.1.html',
      'https://man7.org/linux/man-pages/man8/ss.8.html',
      'https://www.gnu.org/software/gawk/manual/gawk.html',
      'https://docs.docker.com/get-started/docker-overview/',
    ],
  },

  // ---------------------------------------------------------------- 27. build-debug
  {
    id: 'build-debug',
    part: 'sys',
    title: 'Build & Debug C++: g++, Make/CMake, GDB, Core Dump & ASan/Valgrind',
    minutes: 30,
    hook: 'Code C++ bị Segmentation Fault trên máy test hoặc chạy lâu ngày nghi rò RAM: đây là bộ công cụ sinh tồn mà bất kỳ ứng viên C++ nào cũng phải bấm được trên terminal.',
    goals: [
      'Thuộc nhóm cờ ¦g++¦ tiêu chuẩn khi dev: ¦-std=c++17 -Wall -Wextra -g -O2¦',
      'Biết vai trò của ¦Makefile¦ (chỉ build lại file đổi theo timestamp, thụt lệnh bằng TAB) và ¦CMakeLists.txt¦ (bộ sinh)',
      'Dùng các lệnh GDB cốt lõi (¦break¦, ¦run¦, ¦next¦, ¦step¦, ¦continue¦, ¦print¦, ¦bt¦) + mở core dump (¦ulimit -c unlimited¦)',
      'So sánh **AddressSanitizer** (¦-fsanitize=address -g¦, nhanh gấp ~2× chậm) với **Valgrind** (¦--leak-check=full¦, không cần build lại, chậm 20–30×)',
    ],
    sections: [
      {
        type: 'cmd', title: 'g++, Makefile và CMake cơ bản',
        code: R`# Biên dịch khi phát triển (đủ cảnh báo + thông tin gỡ lỗi):
g++ -std=c++17 -Wall -Wextra -g main.cpp parser.cpp -o app
# Biên dịch khi phát hành: thêm -O2 để tối ưu tốc độ

# Makefile (LƯU Ý: dòng lệnh bên dưới BẮT BUỘC thụt vào bằng phím TAB!)
app: main.o parser.o
	g++ main.o parser.o -o app

# CMake (CMake KHÔNG tự dịch code; nó sinh file cho Make/Ninja/Visual Studio):
cmake -S . -B build
cmake --build build`,
      },
      {
        type: 'cmd', title: 'GDB từng bước & phân tích Core Dump',
        code: R`# Phải biên dịch kèm -g thì GDB mới hiện tên file, số dòng và biến cục bộ!
gdb ./app
(gdb) break parser.cpp:42   # đặt breakpoint (viết tắt: b)
(gdb) run arg1              # chạy chương trình (r)
(gdb) next                  # qua dòng kế, không vào trong hàm (n)
(gdb) step                  # bước vào bên trong hàm đang gọi (s)
(gdb) print buf             # in giá trị biến (p buf)
(gdb) bt                    # xem call stack (backtrace) khi dừng hay crash
(gdb) continue              # chạy tiếp tới breakpoint sau (c)

# Core dump khi crash khó tái hiện trên server:
ulimit -c unlimited         # bật sinh file core cho shell hiện tại
./app                       # Segmentation fault (core dumped)
gdb ./app core              # mở đúng file chạy khớp bản + file core -> gõ bt, frame N, print!`,
        note: 'Nhớ kiểm tra 2 điều khi xem core dump: (1) dùng đúng file nhị phân khớp phiên bản lúc crash, và (2) build có cờ ¦-g¦.',
      },
      {
        type: 'table', title: 'AddressSanitizer (ASan) vs Valgrind',
        head: ['Công cụ', 'Cách chạy', 'Tốc độ', 'Điểm mạnh / Bẫy hay gặp'],
        rows: [
          ['**AddressSanitizer (ASan)**', 'Dịch với ¦-fsanitize=address -g¦ rồi chạy ¦./app¦', 'Chậm ~2× (rất nhanh)', 'Bắt use-after-free, buffer overflow (cả stack & heap), rò bộ nhớ lúc thoát (Linux).'],
          ['**Valgrind Memcheck**', '¦valgrind --leak-check=full ./app¦', 'Chậm ~20–30×', 'Không cần biên dịch lại; chạy trên CPU giả lập báo ¦definitely lost¦ & đọc/ghi lố.'],
        ],
        note: 'Không bật ASan đồng thời khi chạy dưới Valgrind; và luôn đọc lỗi **đầu tiên** từ trên xuống (các lỗi sau thường chỉ là hệ quả).',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'I compile with g++ -std=c++17 -Wall -Wextra -g during development so warnings catch bugs early and GDB sees line numbers and variables. For multi-file projects, Make rebuilds only changed files based on timestamps, while CMake generates Makefiles or Ninja files from CMakeLists.txt. To investigate a segmentation fault, I run with AddressSanitizer or open the crash or core dump in GDB with bt to inspect the call stack; for memory leaks, I run AddressSanitizer or valgrind --leak-check=full and read the first error reported.',
        vi: 'Lúc phát triển tôi dịch với g++ -std=c++17 -Wall -Wextra -g để cảnh báo bắt lỗi sớm và GDB thấy được số dòng cùng tên biến. Với dự án nhiều file, Make chỉ build lại file mới sửa dựa theo thời gian file, còn CMake đọc CMakeLists.txt để sinh ra Makefile hoặc file Ninja. Khi tìm lỗi segmentation fault, tôi chạy kèm AddressSanitizer hoặc mở chương trình hay core dump trong GDB bằng lệnh bt để xem call stack; để kiểm rò bộ nhớ tôi dùng AddressSanitizer hoặc valgrind --leak-check=full và đọc lỗi đầu tiên hiện ra.',
      },
    ],
    quiz: [
      { q: 'Để GDB hiển thị được số dòng code và tên biến cục bộ, lúc biên dịch bằng ¦g++¦ phải nhớ gắn cờ nào?', options: ['¦-O3¦', '¦-g¦', '¦-c¦', '¦-shared¦'], answer: 1, explain: 'Cờ ¦-g¦ nhúng thông tin debug (DWARF) vào file thực thi để GDB và Valgrind ánh xạ địa chỉ ra file/dòng.' },
      { q: 'Trong GDB, khi chương trình đang dừng ở breakpoint, lệnh nào đi **vào trong** thân hàm đang được gọi ở dòng đó?', options: ['¦next¦', '¦step¦', '¦continue¦', '¦finish¦'], answer: 1, explain: '¦next¦ (step over) đi sang dòng kế tiếp của hàm hiện tại; ¦step¦ (step into) nhảy vào bên trong hàm được gọi.' },
      { q: 'Lỗi phổ biến khiến Make báo "missing separator" khi chạy ¦Makefile¦ là?', options: ['Quên đặt ¦-std=c++17¦', 'Thụt đầu dòng trước lệnh build bằng dấu cách (Space) thay vì phím **TAB**', 'Thiếu file CMakeLists.txt', 'Đặt tên file là main.cpp'], answer: 1, explain: 'Cú pháp Makefile bắt buộc dòng công thức dưới target phải mở đầu bằng ký tự TAB thực sự.' },
      { q: 'So với Valgrind, ưu điểm nổi bật nhất của AddressSanitizer (¦-fsanitize=address¦) là?', options: ['Không cần biên dịch lại code', 'Chậm chỉ khoảng ~2 lần (nhanh hơn nhiều so với 20–30× của Valgrind) và bắt cả stack buffer overflow', 'Chạy mà không cần quyền đọc bộ nhớ', 'Tự động sửa lỗi cho bạn'], answer: 1, explain: 'ASan rất nhanh nên dễ đưa vào chạy kiểm thử hằng ngày lẫn CI, bắt tốt cả stack/global out-of-bounds.' },
      { q: 'Nếu ứng dụng crash đột ngột trên server nhưng không thấy sinh file core dump, nguyên nhân thường gặp nhất là?', options: ['C++ không hỗ trợ core dump', 'Giới hạn kích thước file core mặc định là 0 (cần bật ¦ulimit -c unlimited¦ hoặc tra qua ¦coredumpctl¦)', 'Tại chưa chạy ¦chmod +x¦', 'Tại chưa bật ¦-O2¦'], answer: 1, explain: 'Các bản phân phối Linux thường đặt core size limit mặc định = 0 để đỡ đầy đĩa.' },
    ],
    cards: ['cpp-tools-gcc-flags', 'cpp-tools-make-cmake', 'cpp-tools-gdb', 'cpp-tools-segfault', 'cpp-tools-core-dump', 'cpp-tools-leak-check'],
    sources: [
      'https://gcc.gnu.org/onlinedocs/gcc/Debugging-Options.html',
      'https://sourceware.org/gdb/current/onlinedocs/gdb.html/',
      'https://cmake.org/cmake/help/latest/guide/tutorial/index.html',
      'https://clang.llvm.org/docs/AddressSanitizer.html',
      'https://valgrind.org/docs/manual/quick-start.html',
    ],
  },

  // ---------------------------------------------------------------- 28. git
  {
    id: 'git',
    part: 'sys',
    title: 'Git thực chiến: nhánh, sửa/hoàn tác commit, stash, merge vs rebase',
    minutes: 25,
    hook: 'Đi thực tập ngày đầu hầu như chắc chắn đụng quy trình nhánh/PR của nhóm và tình huống gõ nhầm commit hoặc đụng conflict khi kéo code mới từ ¦main¦.',
    goals: [
      'Đi trọn vòng đời làm tính năng: ¦git switch -c¦ → ¦status/diff¦ → ¦add/commit¦ → ¦push -u¦',
      'Chọn đúng cách hoàn tác: ¦--amend¦ (sửa commit gần nhất chưa push), ¦reset --soft¦ (giữ thay đổi để gói lại), ¦revert¦ (an toàn trên nhánh đã push)',
      'Dùng ¦git stash¦ cất tạm code dở, ¦git blame¦ / ¦git log -p¦ điều tra ai sửa dòng code nào',
      'Phân biệt ¦git merge¦ vs ¦git rebase¦ (khi nào CẤM rebase) và luồng Pull Request',
    ],
    sections: [
      {
        type: 'cmd', title: 'Quy trình nhánh tính năng & kiểm tra diff trước commit',
        code: R`git switch -c feat/parse-sip     # tách nhánh mới từ main sạch
git status                        # xem file sửa / chưa theo dõi
git diff                          # xem từng dòng chưa stage (thêm --staged cho phần đã add)
git add parser.cpp && git commit -m "Parse SIP Call-ID header"
git push -u origin feat/parse-sip`,
      },
      {
        type: 'table', title: 'Hoàn tác, cất tạm & tra lịch sử Git',
        head: ['Tình huống', 'Lệnh nên dùng', 'Vì sao / Lưu ý'],
        rows: [
          ['Quên 1 file hoặc sai message commit vừa làm **chưa push**', '¦git commit --amend¦', 'Sửa/gộp vào commit mới nhất (thay đổi commit hash)'],
          ['Muốn tách lại commit gần nhất (chưa push), **giữ nguyên code đã sửa**', '¦git reset --soft HEAD~1¦', 'Đẩy HEAD lùi 1 bước, mọi sửa đổi vẫn nằm ở staging'],
          ['Muốn hủy tác dụng một commit **đã push lên nhánh chung**', '¦git revert <hash>¦', 'Tạo thêm 1 commit đảo ngược, KHÔNG viết lại lịch sử chung'],
          ['Đang code dở cần nhảy nhánh gấp', '¦git stash push -m "wip"¦ … ¦git stash pop¦', 'Cất sạch thay đổi chưa commit vào ngăn tạm rồi lấy ra sau'],
          ['Ai sửa dòng đó và lý do là gì?', '¦git blame -L 40,60 parser.cpp¦ · ¦git log -p -n 5 file.cpp¦', 'Tìm đúng commit tác giả và bối cảnh sửa dòng lỗi'],
        ],
      },
      {
        type: 'compare', title: 'Cập nhật nhánh riêng từ main: git merge vs git rebase',
        leftLabel: 'git merge (giữ lịch sử nhánh rẽ thật)',
        rightLabel: 'git rebase (xếp lịch sử thẳng hàng)',
        left: R`git fetch origin
git merge origin/main
# Tạo 1 merge commit nối hai nhánh.
# Xung đột: sửa dấu <<<< ==== >>>> rồi:
git add <file> && git commit`,
        right: R`git fetch origin
git rebase origin/main
# Chạy lại từng commit của bạn lên đầu main mới -> tạo hash MỚI!
# Xung đột: sửa rồi git add <file> && git rebase --continue
# Đã lỡ push nhánh riêng từ trước? Push lại bằng:
git push --force-with-lease   # CHỈ trên nhánh riêng của bạn!`,
        note: 'Quy tắc sống còn: **KHÔNG BAO GIỜ ¦rebase¦ (và ¦force push¦) các commit đã nằm trên nhánh chung (¦main¦/¦develop¦) mà đồng đội đang dùng!**',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'For a new task, I create a branch with git switch -c, review changes with git status and git diff, commit small logical steps, and open a pull request for review and CI checks. If I need to undo a commit that is already shared on a remote branch, I use git revert so history stays safe; locally before pushing, reset --soft or commit --amend is cleaner. Unlike git merge, which keeps branching history with a merge commit, git rebase replays my commits onto the base branch with new hashes, so I only rebase my own feature branch and never shared history.',
        vi: 'Với một tác vụ mới, tôi tạo nhánh bằng git switch -c, kiểm lại bằng git status và git diff, commit từng bước gọn gàng rồi mở pull request để nhóm review và CI chạy kiểm tra. Nếu cần hoàn tác commit đã chia sẻ trên nhánh chung, tôi dùng git revert để không làm hỏng lịch sử; còn ở máy chưa push thì dùng reset --soft hoặc commit --amend. Khác với git merge giữ nguyên rẽ nhánh bằng merge commit, git rebase phát lại commit của tôi lên nhánh gốc với hash mới, nên tôi chỉ rebase trên nhánh tính năng của riêng mình chứ không làm trên lịch sử chung.',
      },
    ],
    quiz: [
      { q: 'Nếu đã lỡ ¦git push¦ một commit bị lỗi lên nhánh ¦main¦ dùng chung cả nhóm, lệnh hoàn tác an toàn nhất là gì?', options: ['¦git reset --hard HEAD~1¦ rồi ¦git push -f¦', '¦git revert <hash>¦ rồi ¦git push¦', '¦git commit --amend¦', '¦git rebase -i¦'], answer: 1, explain: '¦git revert¦ tạo thêm commit mới đảo ngược thay đổi cũ mà không viết lại lịch sử người khác đã pull.' },
      { q: 'Khác nhau chính giữa ¦git merge origin/main¦ và ¦git rebase origin/main¦ trên nhánh tính năng của bạn là?', options: ['¦merge¦ xóa toàn bộ commit cũ', '¦merge¦ giữ hai luồng lịch sử và tạo merge commit; ¦rebase¦ nối các commit của bạn lên đỉnh ¦main¦ mới với hash mới (lịch sử thẳng)', '¦rebase¦ chỉ sửa file chưa commit', 'Không thể gặp xung đột khi dùng ¦rebase¦'], answer: 1, explain: 'Vì ¦rebase¦ viết lại lịch sử bằng hash mới, chỉ dùng trên nhánh riêng.' },
      { q: 'Đang sửa dở file trên nhánh A mà sếp nhờ chuyển sang nhánh B xem bug gấp, lệnh nào cất tạm thay đổi hiện tại sạch sẽ?', options: ['¦git blame¦', '¦git stash¦ (rồi ¦git stash pop¦ khi quay lại)', '¦git revert¦', '¦git log -p¦'], answer: 1, explain: '¦git stash¦ cất bản sửa chưa commit vào chồng tạm để thư mục làm việc sạch bóng khi đổi nhánh.' },
      { q: 'Khi chạy ¦git log -p -n 3 file.cpp¦, cờ ¦-p¦ hiển thị thêm gì?', options: ['Danh sách branch', 'Nội dung diff (thêm/xóa từng dòng) trong từng commit của file đó', 'Tên tài khoản GitHub', 'Kích thước file'], answer: 1, explain: '¦-p¦ (patch) giúp xem rõ mỗi commit đã sửa chính xác dòng nào.' },
      { q: 'Nếu lỡ push nhánh riêng trước khi sửa lịch sử bằng ¦rebase¦, cờ nào an toàn hơn ¦--force¦ khi push lại?', options: ['¦--no-verify¦', '¦--force-with-lease¦ (kiểm tra chắc chắn không ai vừa đẩy thêm commit mới lên remote nhánh đó)', '¦--soft¦', '¦--amend¦'], answer: 1, explain: '¦--force-with-lease¦ từ chối ghi đè nếu nhánh remote có commit mới bạn chưa pull về.' },
    ],
    cards: [
      'jd-linux-git-flow', 'jd-linux-git-diff', 'jd-linux-git-undo', 'jd-linux-git-update',
      'jd-linux-git-stash', 'jd-linux-git-history', 'jd-linux-git-merge-rebase',
    ],
    sources: [
      'https://git-scm.com/docs/git-switch',
      'https://git-scm.com/docs/git-revert',
      'https://git-scm.com/book/en/v2/Git-Branching-Rebasing',
      'https://git-scm.com/docs/git-stash',
    ],
  },

  // ---------------------------------------------------------------- 29. da-luong
  {
    id: 'da-luong',
    part: 'sys',
    title: 'Đa luồng C++: Thread vs Process, Race Condition, Mutex, Atomic, Condition Variable',
    minutes: 30,
    hook: 'Server nhận hàng ngàn kết nối song song chạy trên nhiều luồng. Chỉ một dòng ¦counter++¦ không đồng bộ hay lấy khóa sai thứ tự là hệ thống treo cứng (deadlock) hoặc đếm thiếu âm thầm!',
    goals: [
      'Phân biệt Process (không gian địa chỉ riêng, nặng) với Thread (dùng chung heap/global, chỉ riêng stack/thanh ghi)',
      'Dùng ¦std::thread¦ đúng vòng đời (bắt buộc ¦join()¦ hoặc ¦detach()¦ trước khi hủy; hay ¦std::jthread¦ ở C++20)',
      'Giải thích tại sao ¦counter++¦ không an toàn (read–modify–write 3 bước) và sửa bằng ¦std::mutex + std::lock_guard¦ hoặc ¦std::atomic¦',
      'Tránh deadlock (4 điều kiện Coffman → giải bằng ¦std::scoped_lock¦ hoặc khóa theo thứ tự cố định), viết Producer–Consumer với ¦condition_variable¦, hiểu Mutex vs Semaphore, Thread-safe Singleton & STL thread safety',
    ],
    sections: [
      {
        type: 'table', title: 'Process vs Thread & Mutex vs Semaphore',
        head: ['Khái niệm', 'Phạm vi / Bản chất', 'Chi phí & Đặc điểm'],
        rows: [
          ['**Process**', 'Không gian địa chỉ ảo tách biệt hoàn toàn', 'Crash 1 process không kéo sập process khác; giao tiếp qua IPC (pipe, socket, shared memory)'],
          ['**Thread**', 'Nằm trong cùng Process: **chung** Heap/Data/Text, **riêng** Stack + thanh ghi', 'Tạo và chuyển ngữ cảnh nhanh hơn nhiều; chia sẻ dữ liệu trực tiếp nên cần đồng bộ cẩn thận'],
          ['**Mutex**', 'Cơ chế **quyền sở hữu (ownership)**: luồng nào ¦lock()¦ thì CHÍNH luồng đó mới ¦unlock()¦', 'Dùng để bảo vệ vùng găng (chỉ 1 luồng tại một thời điểm)'],
          ['**Semaphore**', 'Bộ đếm tài nguyên (**counting**) cho phép tối đa K luồng (không gắn ownership)', 'Phù hợp giới hạn kết nối (ví dụ tối đa 8 worker) hoặc báo hiệu từ luồng khác (C++20 có ¦std::counting_semaphore¦)'],
        ],
      },
      {
        type: 'text', title: 'Race condition, Mutex/lock_guard và std::atomic',
        md: R`- **Race condition** (data race): hai luồng cùng truy cập một vùng nhớ, trong đó **ít nhất một luồng ghi** mà không có đồng bộ. Ví dụ ¦counter++¦ dưới CPU là 3 lệnh tách rời (**load → add 1 → store**): hai luồng đọc cùng giá trị cũ rồi đều ghi đè thành +1 thay vì +2!
- **¦std::mutex¦ + ¦std::lock_guard<std::mutex>¦** (hoặc ¦std::unique_lock¦ nếu cần ¦unlock()¦ sớm hoặc dùng với ¦condition_variable¦): khóa theo RAII, tự nhả khóa khi thoát scope kể cả nếu có ngoại lệ.
- **¦std::atomic<int>¦**: thực hiện đọc-tăng-ghi nguyên tử ở mức phần cứng cho biến đơn giản (biến đếm, cờ dừng), nhanh gọn không cần mutex nặng.`,
      },
      {
        type: 'warn', title: 'Deadlock, Condition Variable & STL Thread Safety',
        md: R`- **Deadlock** (khi hai luồng giữ khóa của nhau và chờ vòng): Luồng 1 khóa M1 chờ M2; Luồng 2 khóa M2 chờ M1 → treo mãi!
  - Cách tránh chắc chắn: luôn khóa các mutex theo **cùng thứ tự cố định**, hoặc dùng **¦std::scoped_lock lk(m1, m2);¦** (C++17) tự khóa tránh deadlock! Tuyệt đối tránh giữ lock lâu hoặc gọi code lạ trong khi đang giữ lock.
- **¦std::condition_variable¦** (Producer–Consumer): luồng tiêu thụ gọi ¦cv.wait(ul, [&]{ return !q.empty() || done; })¦ (luôn truyền kèm điều kiện predicate để chống **spurious wakeup** — tự thức giấc giả!).
- **Singleton an toàn đa luồng**: từ C++11, khởi tạo biến **¦static T instance;¦** bên trong hàm (Meyers' Singleton) **được chuẩn ngôn ngữ đảm bảo an toàn đa luồng 100%**!
- **Container STL có thread-safe không?**: Đọc đồng thời bởi nhiều luồng thì AN TOÀN; nếu có ít nhất 1 luồng **ghi** thì **KHÔNG** — người dùng phải tự bọc mutex.`,
      },
      {
        type: 'example', title: 'atomic, scoped_lock chống deadlock và condition_variable chạy thật',
        code: R`#include <atomic>
#include <condition_variable>
#include <iostream>
#include <mutex>
#include <queue>
#include <thread>

int main() {
    std::atomic<int> counter{0};
    std::thread t1([&]{ for (int i = 0; i < 10000; ++i) counter.fetch_add(1, std::memory_order_relaxed); });
    std::thread t2([&]{ for (int i = 0; i < 10000; ++i) counter.fetch_add(1, std::memory_order_relaxed); });
    t1.join(); t2.join();
    std::cout << "atomic counter=" << counter.load() << "\n";

    // Producer-Consumer dùng mutex + condition_variable
    std::mutex mtx;
    std::condition_variable cv;
    std::queue<int> q;
    bool done = false;
    int sum = 0;

    std::thread prod([&]{
        for (int x : {10, 20, 30}) {
            { std::lock_guard<std::mutex> lk(mtx); q.push(x); }
            cv.notify_one();
        }
        { std::lock_guard<std::mutex> lk(mtx); done = true; }
        cv.notify_one();
    });
    std::thread cons([&]{
        std::unique_lock<std::mutex> lk(mtx);
        while (true) {
            cv.wait(lk, [&]{ return !q.empty() || done; });
            while (!q.empty()) { sum += q.front(); q.pop(); }
            if (done) break;
        }
    });
    prod.join(); cons.join();
    std::cout << "consumed sum=" << sum << "\n";
}`,
        output: 'atomic counter=20000\nconsumed sum=60',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'Processes have isolated virtual address spaces, while threads in the same process share heap and globals and keep their own stacks. Modifying shared data without synchronization—even counter++—causes a data race because read-modify-write is not atomic, so I protect shared state with std::mutex via RAII lock_guard or use std::atomic for simple counters. To prevent deadlocks when locking multiple mutexes, I lock in a consistent order or use C++17 std::scoped_lock. Note that STL containers are safe for concurrent reads, not concurrent writes without external locking.',
        vi: 'Các process có không gian địa chỉ ảo tách biệt, còn các thread trong cùng process dùng chung heap và biến toàn cục nhưng giữ stack riêng. Sửa dữ liệu dùng chung mà không đồng bộ — kể cả lệnh counter++ — đều gây data race vì ba bước đọc-cộng-ghi không nguyên tử, nên tôi bảo vệ bằng std::mutex qua lock_guard (RAII) hoặc dùng std::atomic cho biến đếm đơn giản. Để tránh deadlock khi cần nhiều mutex, tôi khóa theo cùng một thứ tự hoặc dùng std::scoped_lock của C++17. Lưu ý các container STL chỉ an toàn khi nhiều luồng cùng đọc, còn có luồng ghi thì phải tự khóa bên ngoài.',
      },
    ],
    quiz: [
      { q: 'Điều gì xảy ra nếu hủy một đối tượng ¦std::thread t(...)¦ mà chưa gọi cả ¦t.join()¦ lẫn ¦t.detach()¦?', options: ['Tự động gọi ¦join()¦ ngầm (ở C++11/17)', 'Chương trình gọi ¦std::terminate()¦ và crash ngay lập tức', 'Tự động hủy nhẹ nhàng như ¦detach()¦', 'Lỗi biên dịch'], answer: 1, explain: 'Một ¦joinable¦ ¦std::thread¦ phá hủy mà chưa join hay detach sẽ kích hoạt ¦std::terminate()¦ (từ C++20 mới có ¦std::jthread¦ tự join).' },
      { q: 'Vì sao hai luồng cùng chạy ¦counter++;¦ 10.000 lần với ¦int counter = 0;¦ thường cho kết quả nhỏ hơn 20.000?', options: ['Do tràn kiểu ¦int¦', 'Vì ¦counter++¦ gồm 3 bước tách rời (đọc → +1 → ghi), hai luồng đọc trùng cùng giá trị cũ rồi ghi đè kết quả của nhau (data race)', 'Do trình biên dịch xóa mất một luồng', 'Vì biến toàn cục không tăng được'], answer: 1, explain: 'Không có khóa hoặc ¦std::atomic¦, việc ghi xen kẽ làm mất các lần tăng.' },
      { q: 'Trong ¦cv.wait(lock, predicate)¦, tại sao LUÔN cần truyền điều kiện ¦predicate¦ (như ¦!q.empty() || done¦)?', options: ['Để chương trình tự tắt nếu lỗi', 'Để xử lý hiện tượng thức giấc giả (spurious wakeup) và trường hợp notify xảy ra trước khi wait', 'Vì hàm ¦wait¦ không chạy khi chỉ truyền ¦lock¦', 'Để mở rộng hàng đợi tự động'], answer: 1, explain: 'OS có thể đánh thức thread dù chưa thực sự sẵn sàng; có predicate thì ¦wait¦ tự kiểm tra lại rồi ngủ tiếp nếu chưa thỏa.' },
      { q: 'Cách gọn nhất từ C++17 để khóa đồng thời 2 mutex ¦m1¦, ¦m2¦ mà không bao giờ bị deadlock chéo thứ tự là?', options: ['¦m1.lock(); m2.lock();¦ ở mọi nơi bất kỳ', '¦std::scoped_lock lk(m1, m2);¦', '¦std::atomic<std::mutex>¦', 'Chỉ khóa ¦m1¦'], answer: 1, explain: '¦std::scoped_lock¦ dùng thuật toán tránh deadlock của ¦std::lock¦ và tự mở khóa theo RAII khi thoát scope.' },
      { q: 'Nhiều luồng cùng gọi hàm chỉ đọc (như ¦v[i]¦, ¦m.find(k)¦) trên cùng một ¦const std::vector¦ đã dựng xong trước đó thì sao?', options: ['Phải khóa mutex mọi lần đọc', 'Hoàn toàn an toàn (thread-safe); chỉ cần mutex khi có ít nhất 1 luồng ghi/sửa container', 'Gây deadlock', 'Làm mất hiệu lực iterator'], answer: 1, explain: 'Quy tắc chuẩn thư viện C++: concurrent const reads là an toàn; đọc + ghi hoặc ghi + ghi phải tự đồng bộ.' },
    ],
    cards: [
      'cpp-conc-process-thread', 'cpp-conc-thread', 'cpp-conc-race', 'cpp-conc-mutex', 'cpp-conc-deadlock',
      'cpp-conc-condvar', 'cpp-conc-atomic', 'cpp-conc-semaphore', 'cpp-conc-singleton', 'cpp-conc-containers',
    ],
    sources: [
      'https://en.cppreference.com/w/cpp/thread/thread',
      'https://en.cppreference.com/w/cpp/thread/scoped_lock',
      'https://en.cppreference.com/w/cpp/thread/condition_variable',
      'https://en.cppreference.com/w/cpp/atomic/atomic',
    ],
  },

  // ---------------------------------------------------------------- 30. mang
  {
    id: 'mang',
    part: 'sys',
    title: 'Mạng cơ bản cho C++ Intern: OSI/TCP-IP, TCP/UDP/SCTP, Socket, HTTP & Wireshark',
    minutes: 25,
    hook: 'JD Endava ghi mạng/viễn thông ở mức "a plus": bạn không cần thiết kế router, chỉ cần hiểu gọn 4 tầng TCP/IP, bắt tay 3 bước TCP, chuỗi lệnh socket, HTTP/HTTPS và cách dùng Wireshark soi gói tin!',
    goals: [
      'Xếp đúng chỗ IP, TCP, UDP, SCTP, HTTP, DNS, SIP trong 4 tầng TCP/IP (và 7 tầng OSI)',
      'So sánh TCP vs UDP vs SCTP, trình bày 3-way handshake TCP và Flow control vs Congestion control',
      'Thuộc thứ tự gọi POSIX Socket: Server (¦socket → bind → listen → accept → recv/send → close¦) vs Client (¦socket → connect¦)',
      'Giải thích DNS (A, AAAA, SRV, TTL), HTTP/HTTPS (TLS) và lệnh ¦tcpdump¦ / display filter Wireshark',
    ],
    sections: [
      {
        type: 'table', title: 'Giao thức theo 4 tầng TCP/IP & So sánh TCP / UDP / SCTP',
        head: ['Giao thức / Tầng', 'Đặc điểm chính', 'Ứng dụng điển hình'],
        rows: [
          ['Tầng Link & Internet', 'Đóng gói Ethernet frame → gói IP (định tuyến giữa các mạng)', 'IPv4, IPv6'],
          ['**TCP** (Transport)', 'Hướng kết nối, tin cậy (ACK + gửi lại), **luồng byte** có thứ tự, flow & congestion control', 'HTTP/HTTPS, SSH, SIP trên TCP/TLS, Diameter'],
          ['**UDP** (Transport)', 'Không kết nối, tối thiểu độ trễ, từng datagram độc lập, không đảm bảo thứ tự/mất gói', 'DNS, media RTP (thoại/video), SIP cơ bản'],
          ['**SCTP** (Transport)', 'Hướng kết nối + **bảo toàn ranh giới thông điệp**, multi-streaming, multi-homing (chuyển hướng dự phòng)', 'Báo hiệu lõi viễn thông (Diameter, Sigtran)'],
          ['Application (Tầng 7)', 'Giao thức cấp ứng dụng chạy trên TCP/UDP/SCTP', 'HTTP/HTTPS (cổng 80/443), DNS (53), SIP (5060/5061), Diameter (3868)'],
        ],
      },
      {
        type: 'text', title: 'TCP 3-way Handshake, Flow Control vs Congestion Control & DNS',
        md: R`- **Bắt tay 3 bước TCP**: Client gửi **¦SYN¦** → Server đáp **¦SYN-ACK¦** → Client xác nhận **¦ACK¦** → kết nối thiết lập (cả hai đồng ý số thứ tự đầu để phát hiện mất/lặp gói). Đóng kết nối dùng ¦FIN¦/¦ACK¦.
- **Flow control (bảo vệ bên nhận)** vs **Congestion control (bảo vệ mạng)**:
  - Flow control dùng trường *Receive Window (¦rwnd¦)* trong mỗi gói ACK: bên nhận báo còn chứa nổi bao nhiêu byte nữa.
  - Congestion control dùng *Congestion Window (¦cwnd¦)* ở bên gửi (tăng nhanh kiểu *slow start*, tăng chậm *congestion avoidance*, hễ mất gói qua timeout/duplicate ACK thì giảm ngay). Tốc độ gửi bị chặn bởi ¦min(rwnd, cwnd)¦.
- **DNS**: dịch tên miền ra IP (**A** cho IPv4, **AAAA** cho IPv6) và trong viễn thông SIP còn dùng bản ghi **SRV** để biết server nào/cổng nào nhận dịch vụ; **TTL** quyết định thời gian cache ở client/resolver.
- **HTTP vs HTTPS**: HTTP gửi văn bản/JSON hỏi–đáp (2xx OK, 3xx chuyển hướng, 4xx lỗi client, 5xx lỗi server); HTTPS chạy HTTP trên **TLS** để mã hóa, chống sửa gói tin và xác thực danh tính server qua chứng chỉ.`,
      },
      {
        type: 'example', title: 'Chuỗi lời gọi POSIX Socket cho TCP Server / Client (chỉ đọc minh họa)',
        run: false,
        code: R`// TCP Server (luôn tách socket mới do accept() trả về để recv/send!):
int listenFd = socket(AF_INET, SOCK_STREAM, 0);
bind(listenFd, (sockaddr*)&addr, sizeof(addr));
listen(listenFd, 16);
int clientFd = accept(listenFd, nullptr, nullptr); // chặn tới khi có client
ssize_t n = recv(clientFd, buf, sizeof(buf), 0);   // trả 0 = bên kia đã đóng!
close(clientFd);

// TCP Client: socket() -> connect() -> send()/recv() -> close()
// UDP (không kết nối): socket(SOCK_DGRAM) -> bind() -> recvfrom() / sendto()`,
        note: 'Ví dụ socket POSIX minh họa chuỗi hàm chuẩn trên Linux nên đặt ¦run: false¦.',
      },
      {
        type: 'cmd', title: 'Bắt gói tin nhanh bằng tcpdump & lọc trong Wireshark',
        code: R`sudo tcpdump -i any -w call.pcap port 5060    # lưu file pcap trên server
# Mở call.pcap bằng Wireshark rồi lọc bằng display filter:
#   sip                 |  sip.Method == "INVITE"
#   tcp.port == 5060    |  sip.Status-Code >= 400
# Menu Telephony -> VoIP Calls vẽ sơ đồ luồng cuộc gọi SIP trực quan!`,
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'TCP is connection-oriented and reliable: it uses a three-way handshake—SYN, SYN-ACK, ACK—delivers an ordered byte stream, and protects both the receiver with flow control and the network with congestion control. UDP is connectionless and sends independent datagrams with lower overhead, while SCTP keeps TCP reliability while preserving message boundaries and multi-homing for telecom signaling. On the socket API, a TCP server runs socket, bind, listen, and accept, whereas a client calls socket and connect.',
        vi: 'TCP hướng kết nối và tin cậy: nó bắt tay ba bước SYN, SYN-ACK, ACK, truyền một luồng byte đúng thứ tự, vừa bảo vệ bên nhận bằng flow control vừa bảo vệ mạng bằng congestion control. UDP không kết nối và gửi từng gói độc lập với chi phí tối thiểu, còn SCTP giữ độ tin cậy như TCP nhưng bảo toàn ranh giới message và hỗ trợ multi-homing cho báo hiệu viễn thông. Ở Socket API, TCP server gọi socket, bind, listen, accept, còn client gọi socket rồi connect.',
      },
    ],
    quiz: [
      { q: 'Thứ tự 3 bước thiết lập kết nối TCP (3-way handshake) là?', options: ['¦ACK → SYN → FIN¦', '¦SYN → SYN-ACK → ACK¦', '¦INVITE → 180 → 200¦', '¦CONNECT → LISTEN → ACCEPT¦'], answer: 1, explain: 'SYN xin đồng bộ từ client, SYN-ACK từ server đồng bộ chiều ngược lại, ACK xác nhận hoàn tất.' },
      { q: 'Khi gọi ¦recv(clientFd, buf, len, 0)¦ trên socket TCP chặn (blocking) và hàm trả về ¦0¦, điều đó có nghĩa là gì?', options: ['Mất gói tin, cần thử lại', 'Bên kia đã đóng kết nối gọn gàng (EOF)', 'Lỗi quyền hạn socket', 'Buffer đầy'], answer: 1, explain: '¦recv == 0¦ báo hiệu đầu kia đã đóng chiều gửi; giá trị âm (-1) mới là lỗi (kiểm ¦errno¦).' },
      { q: 'Khác biệt lớn giữa **Flow control** và **Congestion control** trong TCP là?', options: ['Flow control do router làm, congestion control do client DNS làm', 'Flow control bảo vệ bên nhận (qua ¦rwnd¦) khỏi tràn bộ đệm; Congestion control bảo vệ mạng chung (qua ¦cwnd¦) khỏi nghẽn', 'Cả hai chỉ dùng cho UDP', 'Flow control không dùng ACK'], answer: 1, explain: 'Lượng dữ liệu gửi tối đa chưa ACK bị kẹp bởi ¦min(rwnd, cwnd)¦.' },
      { q: 'Vì sao tầng ứng dụng không bao giờ truyền dữ liệu trên chính socket do ¦listen()¦ tạo ra, mà phải truyền trên socket do ¦accept()¦ trả về?', options: ['Socket ¦listen¦ chỉ dùng để tiếp nhận kết nối mới đến; mỗi client kết nối xong được ¦accept()¦ trả một file descriptor riêng', 'Vì socket ¦listen¦ là UDP', 'Vì tốc độ chậm hơn', 'Để tránh DNS lookup'], answer: 0, explain: 'Server giữ socket lắng nghe để tiếp tục nhận client tiếp theo trong khi giao tiếp song song trên từng client socket.' },
      { q: 'Loại bản ghi DNS nào được viễn thông / SIP dùng để tìm cả tên máy chủ lẫn **cổng (port)** dịch vụ cho một miền?', options: ['Bản ghi A', 'Bản ghi SRV', 'Bản ghi PTR', 'TTL'], answer: 1, explain: 'Bản ghi SRV (ví dụ ¦_sip._udp.example.com¦) trả ưu tiên, trọng số, cổng và tên host đích.' },
    ],
    cards: [
      'jd-net-osi', 'jd-net-tcp-udp', 'jd-net-tcp-handshake', 'jd-net-flow-control', 'jd-net-sctp',
      'jd-net-socket-flow', 'jd-net-dns', 'jd-net-http-https', 'jd-net-wireshark',
    ],
    sources: [
      'https://www.rfc-editor.org/rfc/rfc9293',
      'https://www.rfc-editor.org/rfc/rfc9260',
      'https://man7.org/linux/man-pages/man2/accept.2.html',
      'https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html',
    ],
  },

  // ---------------------------------------------------------------- 31. vien-thong
  {
    id: 'vien-thong',
    part: 'sys',
    title: 'Viễn thông cơ bản (Endava IMS/CSCF): SIP, CSCF/HSS và Diameter',
    minutes: 25,
    hook: 'Nhóm thực tập làm phần mềm lõi viễn thông IMS: JD chỉ đòi hiểu kiến thức **cơ bản nhất** của SIP, P-/I-/S-CSCF, HSS và Diameter (vì ghi là "a plus"), đủ để hình dung bối cảnh công việc của đội CSCF.',
    goals: [
      'Hiểu **SIP** làm nhiệm vụ báo hiệu thiết lập/sửa/ngắt phiên gọi (tách riêng với media **RTP**)',
      'Nhớ các phương thức SIP chính (¦INVITE¦, ¦ACK¦, ¦BYE¦, ¦CANCEL¦, ¦REGISTER¦) và 6 lớp mã phản hồi (1xx–6xx)',
      'Đọc luồng cuộc gọi SIP cơ bản và phân biệt 3 vai trò **P-CSCF**, **I-CSCF**, **S-CSCF** + **HSS** trong mạng lõi **IMS**',
      'Hiểu **Diameter** dùng làm gì trong IMS (xác thực/ủy quyền/tính cước qua giao diện **Cx** giữa CSCF và HSS), cấu trúc **AVP** và **Result-Code**',
    ],
    sections: [
      {
        type: 'text', title: 'SIP (Session Initiation Protocol) & Luồng một cuộc gọi',
        md: R`- **SIP (RFC 3261)** là giao thức báo hiệu tầng ứng dụng dạng văn bản (trông khá giống HTTP) dùng để **đăng ký vị trí, thiết lập, thay đổi và kết thúc phiên** thoại/video.
- Lưu ý tách bạch: **SIP chỉ lo báo hiệu** (mở/đóng cuộc gọi), còn âm thanh/hình ảnh thật đi theo đường riêng bằng giao thức **RTP**.
- **5 Method SIP cốt lõi**: **¦INVITE¦** (mời vào cuộc gọi), **¦ACK¦** (xác nhận đã nhận phản hồi cuối cho INVITE), **¦BYE¦** (kết thúc cuộc gọi đã thiết lập), **¦CANCEL¦** (hủy lời mời đang đổ chuông trước khi bên kia nhấc máy), **¦REGISTER¦** (đăng ký địa chỉ IP hiện tại của thiết bị với mạng).
- **6 lớp mã phản hồi**: ¦1xx¦ tạm thời (180 Ringing), ¦2xx¦ thành công (200 OK), ¦3xx¦ chuyển hướng, ¦4xx¦ lỗi client (404 Not Found), ¦5xx¦ lỗi server, ¦6xx¦ lỗi toàn cục (603 Decline).`,
      },
      {
        type: 'diagram', title: 'Luồng gọi SIP cơ bản & vai trò các nút IMS',
        art: R`  Alice              CSCF (IMS Core)              Bob
    │                      │                       │
    ├───── INVITE ────────►├────── INVITE ────────►│  Xin mở cuộc gọi
    │◄──── 180 Ringing ────┤◄───── 180 Ringing ────┤  Chuông đang reo (1xx)
    │◄──── 200 OK ─────────┤◄───── 200 OK ─────────┤  Bob nhấc máy (2xx)
    ├───── ACK ───────────►├────── ACK ───────────►│  Chốt thiết lập phiên
    │                                              │
    │══════════════ Media (RTP Audio) ═════════════│  Âm thanh đi riêng!
    │                                              │
    ├───── BYE ───────────►├────── BYE ───────────►│  Một bên cúp máy
    │◄──── 200 OK ─────────┤◄───── 200 OK ─────────┘  Kết thúc phiên`,
      },
      {
        type: 'table', title: 'Mạng lõi IMS: P-CSCF, I-CSCF, S-CSCF, HSS & Diameter',
        head: ['Thành phần', 'Vai trò ngắn gọn'],
        rows: [
          ['**IMS**', 'Kiến trúc lõi mạng IP thống nhất cung cấp gọi thoại (VoLTE/VoWiFi), video và dịch vụ trên nền SIP.'],
          ['**P-CSCF** (Proxy)', 'Cửa ngõ đầu tiên tiếp xúc thiết bị người dùng (UE): chuyển tiếp SIP, nén/bảo mật kết nối với mạng truy nhập.'],
          ['**I-CSCF** (Interrogating)', 'Cổng vào của mạng nhà: hỏi **HSS** để tìm xem thuê bao đang thuộc **S-CSCF** nào phục vụ.'],
          ['**S-CSCF** (Serving)', 'Bộ não trung tâm phiên: xử lý đăng ký SIP, xác thực, lưu hồ sơ dịch vụ và kích hoạt dịch vụ (như chuyển tiếp cuộc gọi).'],
          ['**HSS**', 'Cơ sở dữ liệu trung tâm lưu hồ sơ thuê bao, khóa xác thực, quyền dịch vụ và S-CSCF đang gán.'],
          ['**Diameter** (RFC 6733)', 'Giao thức **AAA** (Authentication, Authorization, Accounting) chạy trên **TCP/SCTP**, là cầu nối giữa I-/S-CSCF và HSS qua giao diện **Cx**!'],
          ['**AVP & Result-Code**', 'Mọi thông điệp Diameter đóng dữ liệu thành các **AVP** (Attribute–Value Pair gồm Code, Flags, Length, Data); kết quả báo bằng AVP **¦Result-Code¦** (ví dụ ¦2001 DIAMETER_SUCCESS¦, ¦3xxx/4xxx/5xxx¦ lỗi).'],
        ],
      },
      {
        type: 'example', title: 'C++17 đọc nhanh dòng đầu và Call-ID của một thông điệp SIP',
        code: R`#include <iostream>
#include <sstream>
#include <string>

int main() {
    std::string sipMsg =
        "INVITE sip:bob@ims.local SIP/2.0\r\n"
        "Call-ID: abc-999@10.0.0.1\r\n"
        "CSeq: 1 INVITE\r\n\r\n";

    std::istringstream in(sipMsg);
    std::string line, callId;
    std::getline(in, line);
    if (!line.empty() && line.back() == '\r') line.pop_back();
    std::cout << "StartLine: " << line << "\n";
    while (std::getline(in, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (line.rfind("Call-ID:", 0) == 0) callId = line.substr(9);
    }
    std::cout << "Call-ID: " << callId << "\n";
}`,
        output: 'StartLine: INVITE sip:bob@ims.local SIP/2.0\nCall-ID: abc-999@10.0.0.1',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'SIP handles signaling to register users and set up, modify, or end sessions using methods like INVITE, ACK, BYE, and REGISTER, while the actual audio flows separately over RTP. In an IMS core network, the P-CSCF is the user entry proxy, the I-CSCF queries the HSS subscriber database to locate the user’s S-CSCF, and the S-CSCF controls registration and call services. The CSCFs communicate with the HSS over the Cx interface using Diameter, where data is carried in Attribute-Value Pairs and status is reported via Result-Code such as 2001 for success.',
        vi: 'SIP đảm nhiệm phần báo hiệu để đăng ký người dùng và thiết lập, thay đổi hoặc ngắt phiên qua các method như INVITE, ACK, BYE và REGISTER, còn âm thanh thật chạy riêng qua RTP. Trong mạng lõi IMS, P-CSCF là cửa ngõ proxy đầu tiên đón thiết bị, I-CSCF hỏi cơ sở dữ liệu thuê bao HSS để tìm S-CSCF đang phục vụ, còn S-CSCF giữ vai trò đăng ký và điều phối dịch vụ gọi. Các CSCF trao đổi với HSS qua giao diện Cx bằng giao thức Diameter, trong đó mọi dữ liệu gói trong từng cặp AVP và trạng thái báo qua Result-Code như 2001 là thành công.',
      },
    ],
    quiz: [
      { q: 'Khi đang gọi thoại xong và một bên cúp máy, thông điệp SIP nào được gửi đi để kết thúc cuộc gọi đã thiết lập?', options: ['¦CANCEL¦', '¦BYE¦', '¦REGISTER¦', '¦180 Ringing¦'], answer: 1, explain: '¦CANCEL¦ chỉ hủy lời mời đang đổ chuông trước khi bên kia trả lời ¦200 OK¦; cuộc gọi đã thiết lập kết thúc bằng ¦BYE¦.' },
      { q: 'Trong mạng IMS, thành phần CSCF nào đóng vai trò **cửa ngõ đầu tiên** trực tiếp tiếp xúc với thiết bị người dùng (UE)?', options: ['I-CSCF', 'S-CSCF', 'P-CSCF (Proxy-CSCF)', 'HSS'], answer: 2, explain: 'P-CSCF là điểm chạm đầu tiên giữa thiết bị với lõi IMS; S-CSCF điều phối phiên/dịch vụ, I-CSCF hỏi HSS định tuyến.' },
      { q: 'Giữa CSCF và cơ sở dữ liệu thuê bao HSS (giao diện Cx), giao thức nào thường được sử dụng?', options: ['HTTP/1.0', 'Diameter (chạy trên TCP hoặc SCTP)', 'FTP', 'ARP'], answer: 1, explain: 'Diameter là giao thức AAA chuẩn của IMS giữa CSCF và HSS.' },
      { q: 'Một **AVP** trong Diameter viết tắt của cụm từ nào?', options: ['Audio Video Protocol', 'Attribute-Value Pair (Cặp Thuộc tính – Giá trị)', 'Automatic Virtual Port', 'Access Verification Packet'], answer: 1, explain: 'Toàn bộ thông tin (tên người dùng, Result-Code, địa chỉ...) trong gói Diameter đều được đóng gói thành danh sách các AVP.' },
      { q: 'Âm thanh của cuộc gọi VoLTE sau khi bắt tay SIP thành công được truyền bằng gì?', options: ['Nằm bên trong gói ¦SIP INVITE¦ liên tục', 'Đi qua luồng media riêng bằng giao thức **RTP** (thường trên UDP)', 'Đi qua giao thức Diameter', 'Đi qua DNS'], answer: 1, explain: 'SIP chỉ làm nhiệm vụ điều khiển phiên (signaling), tách hoàn toàn với luồng dữ liệu media RTP.' },
    ],
    cards: [
      'jd-sip-what', 'jd-sip-methods', 'jd-sip-responses', 'jd-sip-call-flow',
      'jd-ims-what', 'jd-ims-cscf-roles', 'jd-ims-hss',
      'jd-dia-what', 'jd-dia-avp', 'jd-dia-result-codes',
    ],
    sources: [
      'https://www.rfc-editor.org/rfc/rfc3261',
      'https://www.rfc-editor.org/rfc/rfc6733',
      'https://www.rfc-editor.org/rfc/rfc9260',
    ],
  },
];
