/* Phần 5 · Giải quyết vấn đề & Trình bày phỏng vấn (2 bài, phủ 16 thẻ). Chữ ¦ = dấu ` (đổi khi dựng). */
'use strict';
const R = String.raw;

module.exports = [
  // ---------------------------------------------------------------- 32. giai-quyet
  {
    id: 'giai-quyet',
    part: 'ps',
    title: 'Giải quyết vấn đề: Gặp bài lạ, Crash, Rò bộ nhớ, Chậm & Bug chập chờn',
    minutes: 30,
    hook: 'Ở Endava, ngoài thuộc kiến thức, người phỏng vấn muốn thấy bạn phản xạ thế nào trước vấn đề thật: nhận được bài toán chưa gặp bao giờ, hoặc dịch vụ C++ đang chạy ngoài đời bỗng crash, phình RAM, chậm đi hay thỉnh thoảng mới lỗi.',
    goals: [
      'Thực hiện đúng 4 bước tiếp cận bài toán lạ (nghĩ thành tiếng, làm tay ví dụ, brute force trước rồi tối ưu, kiểm trường hợp biên)',
      'Có quy trình từng bước điều tra **crash trên production** (log, core dump + ¦gdb bt¦, tái hiện + ASan, test hồi quy)',
      'Phân biệt **rò bộ nhớ mất tham chiếu** (Valgrind/ASan) với **bộ nhớ còn tham chiếu giữ mãi** (cache phình, vòng ¦shared_ptr¦)',
      'Điều tra **chậm sau khi phát hành** (đo trước: ¦top/free/df¦, ¦git diff¦, profiler ¦perf¦) và **bug lúc có lúc không** (race condition → stress test + TSan)',
    ],
    sections: [
      {
        type: 'steps', title: '4 bước khi gặp một bài toán mới lạ trong buổi phỏng vấn',
        items: [
          { h: '1. Nhắc lại đề & hỏi giới hạn', md: 'Hỏi đầu vào/đầu ra chính xác, kích thước tối đa (¦n¦ tới đâu), giá trị âm hay trùng lặp, trường hợp rỗng.' },
          { h: '2. Làm tay ví dụ nhỏ & nêu Brute Force', md: 'Chạy tay bằng ví dụ cụ thể trước khi đụng bàn phím, nêu ngay một cách đơn giản dù chậm (¦O(n²)¦) làm điểm tựa đúng.' },
          { h: '3. Tối ưu & nói đánh đổi (Trade-off)', md: 'Thử sắp xếp, hash map, hai con trỏ, cửa sổ trượt hay BFS; giải thích rõ vì sao giảm được thời gian và tốn thêm bộ nhớ bao nhiêu.' },
          { h: '4. Code từng phần & chạy tay kiểm biên', md: 'Vừa viết vừa giải thích ngắn; xong phải tự kiểm thử lại bằng ví dụ, mảng 0/1 phần tử, phần tử trùng rồi mới chốt.' },
        ],
      },
      {
        type: 'table', title: '4 tình huống sự cố dịch vụ C++ ngoài thực tế',
        head: ['Sự cố', 'Bước 1 (Khoanh vùng)', 'Công cụ tìm gốc rễ', 'Cách chốt triệt để'],
        rows: [
          ['**Crash vài lần/ngày**', 'Giảm ảnh hưởng (auto-restart), gom log thời điểm + phiên bản + input lúc crash', 'Core dump + ¦gdb ./app core¦ → ¦bt¦, ¦frame N¦; tái hiện local + AddressSanitizer', 'Sửa nguyên nhân gốc (không chỉ bọc ¦if(p)¦ che triệu chứng), thêm unit test, theo dõi sau deploy'],
          ['**RAM tăng dần tới khi bị kill**', 'Xem đồ thị / ¦top¦, ¦ps¦ xác nhận RAM tăng theo thời gian/lưu lượng', 'Valgrind ¦--leak-check=full¦ / LeakSanitizer; nếu 0 lost → tìm map/cache không xóa hoặc vòng ¦shared_ptr¦', 'Đổi sang RAII, ¦weak_ptr¦, thêm giới hạn cache/TTL, chạy load test dài kiểm RAM đứng yên'],
          ['**Chậm sau bản phát hành mới**', '**Đo trước, đừng đoán**: endpoint nào chậm, CPU/RAM/disk (¦top/free/df¦)', '¦git log¦ / ¦git diff¦ xem bản mới sửa gì + profile bằng ¦perf¦ tìm hàm nóng', 'Khắc phục từng điểm (bỏ vòng O(n²), tránh copy lớn, giảm khóa mutex) rồi đo lại so sánh'],
          ['**Bug lúc có lúc không (Intermittent)**', 'Gom các lần xảy ra kèm Call-ID/log xem mẫu chung (giờ cao điểm, tải cao)', 'Bổ sung log quanh vùng nghi ngờ; nghi race/UB → stress test + **ThreadSanitizer** / **ASan**', 'Không bao giờ chèn ¦sleep()¦ cho hết lỗi! Viết test tái hiện fail trước, sửa gốc, giữ test lại'],
        ],
      },
      {
        type: 'cmd', title: 'Bộ lệnh cấp cứu nhanh trên Linux',
        code: R`gdb ./app core                          # mở core dump -> gõ bt để lấy stack trace
g++ -g -fsanitize=address main.cpp      # bắt use-after-free, out-of-bounds
g++ -g -fsanitize=thread main.cpp       # bắt data race giữa nhiều luồng
top -p $(pgrep -d, myapp)               # theo dõi CPU & RAM tiến trình theo thời gian
git log -p -n 5                         # xem 5 commit gần nhất đã thay đổi gì`,
      },
      {
        type: 'example', title: 'Minh họa xử lý an toàn thay vì che triệu chứng (kiểm soát cache tránh phình RAM)',
        code: R`#include <deque>
#include <iostream>
#include <unordered_map>

// Tránh rò bộ nhớ dạng "vẫn còn giữ trong map": đặt trần kích thước cho cache tạm
class BoundedLog {
    std::size_t cap_;
    std::deque<int> order_;
    std::unordered_map<int, int> map_;
public:
    explicit BoundedLog(std::size_t cap) : cap_(cap) {}
    void put(int id, int code) {
        if (map_.count(id) == 0 && order_.size() >= cap_) {
            int oldest = order_.front();
            order_.pop_front();
            map_.erase(oldest);
        }
        if (map_.count(id) == 0) order_.push_back(id);
        map_[id] = code;
    }
    std::size_t size() const { return map_.size(); }
};

int main() {
    BoundedLog cache(2);
    cache.put(1, 200); cache.put(2, 404); cache.put(3, 500);
    std::cout << "bounded cache size=" << cache.size() << "\n";
}`,
        output: 'bounded cache size=2',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'When facing an unfamiliar problem, I restate the question, check constraints and edge cases, walk through a small example and a brute-force baseline, and then explain the trade-off of a faster approach before coding. For production incidents like crashes or growing memory, I never guess: I gather logs and traces with gdb backtraces, AddressSanitizer, Valgrind, or ThreadSanitizer, fix the root cause with RAII, bounds checks, or proper synchronization, and add a regression test.',
        vi: 'Khi gặp bài toán chưa từng làm, em nhắc lại đề, hỏi rõ giới hạn và trường hợp biên, thử một ví dụ nhỏ với cách brute force làm chuẩn trước rồi mới giải thích đánh đổi của cách tối ưu trước khi code. Với sự cố trên môi trường thật như crash hay phình RAM, em không sửa mò mà đo và lấy bằng chứng trước: gom log, đọc stack trace bằng gdb bt, chạy AddressSanitizer, Valgrind hay ThreadSanitizer, sửa tận gốc bằng RAII hay đồng bộ đúng, rồi thêm test hồi quy.',
      },
    ],
    quiz: [
      { q: 'Khi gặp một bài code lạ trong phỏng vấn mà chưa nghĩ ra cách O(n) ngay, bạn nên làm gì trước tiên?', options: ['Ngồi im 10 phút tới khi nghĩ ra cách tối ưu nhất', 'Nhắc lại đề, hỏi giới hạn/edge case, thử tay ví dụ nhỏ và nêu cách brute force đúng trước', 'Bỏ qua bài đó', 'Code bừa bất kỳ cấu trúc nào để lấp chỗ trống'], answer: 1, explain: 'Người phỏng vấn chấm cách bạn suy nghĩ có hệ thống: làm rõ yêu cầu → có điểm xuất phát đúng → cải thiện dần.' },
      { q: 'Dịch vụ chạy lâu phình RAM tới khi bị kill, nhưng ¦valgrind --leak-check=full¦ báo "0 bytes definitely lost". Khả năng lớn nhất là gì?', options: ['Máy hết ổ đĩa', 'Bộ nhớ vẫn còn được tham chiếu (ví dụ map/cache không bao giờ xóa mục cũ, hoặc vòng ¦shared_ptr¦)', 'CPU chạy chậm quá', 'Lỗi trình biên dịch tối ưu ¦-O2¦'], answer: 1, explain: 'Valgrind chỉ báo "lost" khi không còn con trỏ nào trỏ tới vùng nhớ; map tăng vô hạn vẫn giữ tham chiếu hợp lệ.' },
      { q: 'Thấy một dịch vụ chậm đi ngay sau bản phát hành mới, bước NÊN làm đầu tiên là gì?', options: ['Tối ưu ngẫu nhiên một vòng lặp bạn nghi ngờ', 'Đo đạc trước: request nào chậm, kiểm ¦top/free/df¦, xem log và ¦git diff¦ bản vừa phát hành, rồi profile (như ¦perf¦)', 'Khởi động lại máy mỗi giờ', 'Chuyển hết sang ¦std::list¦'], answer: 1, explain: 'Đo trước tránh mất công tối ưu nhầm chỗ không phải cổ chai.' },
      { q: 'Một lỗi chỉ thỉnh thoảng xảy ra dưới tải cao; khi bạn thêm ¦sleep(10ms)¦ thì thấy hết lỗi. Bạn nên kết luận thế nào?', options: ['Đã sửa xong lỗi rồi, giữ nguyên ¦sleep¦', 'Gần như chắc chắn là race condition; ¦sleep¦ chỉ che triệu chứng — phải tìm bằng ThreadSanitizer / stress test và sửa đồng bộ gốc', 'Tại mạng bị lag ngẫu nhiên', 'Tại thiếu bộ nhớ stack'], answer: 1, explain: '¦sleep¦ chỉ làm thay đổi nhịp chạy tạm thời; dưới tải khác race condition vẫn quay lại.' },
      { q: 'Trên production service hay crash bởi con trỏ null ở một hàm phụ, cách xử lý đúng sau khi tìm ra crash ở đó là?', options: ['Chỉ thêm ¦if (!p) return;¦ rồi deploy luôn', 'Tìm hiểu **vì sao** ¦p¦ bị null từ chỗ gọi (root cause) dựa trên core dump / ASan, sửa gốc và thêm test giữ lại', 'Bọc ¦try/catch (...)¦ quanh toàn bộ ¦main¦', 'Tắt ghi log'], answer: 1, explain: 'Null bất thường ở hàm con thường là triệu chứng của lỗi logic hoặc use-after-free ở tầng trên.' },
    ],
    cards: ['jd-ps-approach', 'jd-ps-crash', 'jd-ps-memory-growth', 'jd-ps-slow', 'jd-ps-intermittent'],
    sources: [
      'https://sourceware.org/gdb/current/onlinedocs/gdb.html/Backtrace.html',
      'https://clang.llvm.org/docs/AddressSanitizer.html',
      'https://clang.llvm.org/docs/ThreadSanitizer.html',
      'https://valgrind.org/docs/manual/mc-manual.html',
    ],
  },

  // ---------------------------------------------------------------- 33. trinh-bay
  {
    id: 'trinh-bay',
    part: 'ps',
    title: 'Tự giới thiệu, Kể dự án, Why Endava & 11 câu hỏi hành vi chuẩn STAR',
    minutes: 25,
    hook: 'Giỏi code mà trả lời ấp úng "kể một dự án của em" hay "em có câu hỏi gì cho team không" thì vẫn dễ mất điểm. Bài này chốt khung trả lời ngắn gọn, chân thực bằng tiếng Anh lẫn tiếng Việt — tuyệt đối không bịa kinh nghiệm.',
    goals: [
      'Trả lời gọn câu mở màn **Tell me about yourself**, **Why Endava / CSCF** và **"Sao CV toàn web mà giờ chọn C++/telecom?"**',
      'Kể một dự án theo 4 nhịp rõ ràng: Mục đích → Kiến trúc → Khó nhất → Cách đã debug',
      'Áp dụng khung **STAR** (Situation – Task – Action – Result) cho các câu hành vi (lỗi khó, bất đồng với đồng đội, bị kẹt, học nhanh giao thức mới, dùng công cụ AI, Agile/Scrum)',
      'Chuẩn bị sẵn 2–3 câu hỏi thông minh cho người phỏng vấn ở cuối buổi',
    ],
    sections: [
      {
        type: 'steps', title: 'Khung 4 nhịp khi giới thiệu một dự án từ CV',
        items: [
          { h: '1. Nó là gì & bạn làm phần nào', md: '¦[Tên dự án]¦ làm gì cho người dùng; bạn phụ trách module nào trong nhóm bao nhiêu người (hoặc làm một mình).' },
          { h: '2. Kiến trúc & luồng dữ liệu', md: 'Các thành phần chính (client, API server, database…) và một request chạy qua từng bước thế nào.' },
          { h: '3. Quyết định khó nhất (Trade-off)', md: 'Vấn đề khó nhất đã gặp, 2 phương án từng cân nhắc và lý do bạn chọn cách hiện tại.' },
          { h: '4. Một lần debug thực tế', md: 'Tái hiện lỗi → đọc log/debugger → tìm ra nguyên nhân gốc → sửa & thêm test → rút kinh nghiệm lần sau.' },
        ],
      },
      {
        type: 'compare', title: 'Kể câu chuyện bug / bất đồng theo STAR vs kể lan man',
        leftLabel: 'Tránh: kể chung chung không có hành động của bạn',
        rightLabel: 'Chuẩn STAR: rõ vai trò, hành động & kết quả thật',
        left: R`"Dự án trước nhóm em có làm API nhưng thỉnh thoảng bị lỗi.
Tụi em debug mệt lắm, sau sửa lại thì chạy ổn ạ."
(Người phỏng vấn không thấy bạn đã làm gì!)`,
        right: R`[Situation/Task] API bị lỗi mất dữ liệu khi 2 request gửi trùng.
[Action] Em tự viết test tái hiện, kiểm log + DB transaction,
thêm khóa/kiểm tra điều kiện nguyên tử trước khi ghi.
[Result] Test chạy lại đạt 100%, không lặp lại lỗi cũ.`,
        note: 'Ví dụ chữ dùng để tham khảo cách trả lời có cấu trúc; tuyệt đối chỉ kể chuyện thật từ dự án của bạn!',
      },
      {
        type: 'table', title: 'Bản đồ 11 câu HR & Hành vi Endava',
        head: ['Câu hỏi', 'Ý người phỏng vấn muốn nghe'],
        rows: [
          ['**Tell me about yourself**', 'Sinh viên năm cuối, nền tảng C++/OOP/DSA, kinh nghiệm dự án chính, định hướng thực tập C++/hệ thống (45–60 giây)'],
          ['**Why Endava & CSCF/IMS team?**', 'Môi trường kỹ thuật lớn, được xây dựng dịch vụ C++ chạy thật từ đầu ở đội viễn thông lõi (SIP/Diameter), học Linux/testing/Agile bài bản'],
          ['**Why C++ & telecom now?**', 'Nền vững ở đại học là C++/DSA/OOP; thích hiểu sâu bộ nhớ, hiệu năng, hệ thống chạy lâu; dự án web giúp quen làm việc nhóm/Git/API'],
          ['**Use AI tools when coding?**', 'Dùng AI để gợi ý cấu trúc, giải thích lỗi/tạo test nháp, **luôn tự đọc từng dòng, tự compile/debug và kiểm chứng** chứ không copy mù quáng'],
          ['**Difficult bug / Disagreed / Stuck / Learn fast**', 'Dùng **STAR**: tôn trọng bằng chứng, thử tái hiện/cô lập vấn đề trước khi hỏi đồng đội kèm câu hỏi cụ thể, đọc tài liệu chính thức (RFC/cppreference) rồi làm demo nhỏ'],
          ['**Agile/Scrum & Any questions for us?**', 'Sprint ngắn, daily stand-up, review & retrospective; cuối buổi hỏi về luồng onboarding, tech stack C++/Linux của team hoặc tiêu chí intern tốt'],
        ],
      },
      {
        type: 'say', title: 'Mẫu nói cấu trúc 4 nhịp kể dự án (điền chuyện thật của bạn)',
        en: '[Your project] is a [type of app] that [what it does for its users]; I worked on [your part] in a team of [size]. The architecture has [main parts], and a request flows from [step] to [step]. The hardest problem was [the problem]; I compared [alternatives] and chose [your approach] because [your reason]. When a bug appeared, I reproduced it, read the logs, narrowed down the root cause, fixed it and added a test.',
        vi: '[Tên dự án] là một [loại ứng dụng] giúp [người dùng làm gì]; em phụ trách [phần của em] trong nhóm [số người]. Kiến trúc gồm [các khối chính], và một request đi từ [bước] tới [bước]. Vấn đề khó nhất là [vấn đề]; em đã so sánh [các phương án] và chọn [cách làm] vì [lý do]. Khi gặp lỗi, em tái hiện nó, đọc log, khoanh vùng nguyên nhân gốc, sửa và thêm test.',
      },
      {
        type: 'tip', title: 'Nguyên tắc giữ lòng tin tuyệt đối ở vòng phỏng vấn',
        md: R`Không bao giờ bịa con số, công ty hay chi tiết chưa từng làm: người phỏng vấn kỹ thuật sẽ hỏi vặn sâu 2–3 tầng vào đúng chỗ bạn vừa kể. Nếu quên hay chưa biết một điểm nào đó, nói thẳng *"Chỗ này em chưa đụng thực tế, nhưng hướng em sẽ tìm hiểu là..."* luôn ghi điểm cao hơn đoán mò!`,
      },
    ],
    quiz: [
      { q: 'Khung 4 phần chuẩn để trả lời câu hỏi kể lại một lần sửa lỗi khó hay bất đồng với đồng đội là gì?', options: ['CRUD', 'STAR (Situation – Task – Action – Result)', 'SOLID', 'LIFO'], answer: 1, explain: 'STAR giữ câu trả lời cô đọng dưới 90 giây và làm nổi bật **Action** (việc chính tay bạn làm) và **Result**.' },
      { q: 'Khi nhận câu hỏi "Bạn dùng công cụ AI trong lúc lập trình thế nào?", câu trả lời nào hợp lý nhất ở vị trí thực tập kỹ sư?', options: ['Em dán yêu cầu vào cho AI viết hết và nộp luôn khỏi cần đọc lại', 'Em hoàn toàn không bao giờ dùng AI', 'Dùng AI để gợi ý phương án, viết khung test hoặc giải thích lỗi; nhưng luôn tự đọc hiểu, biên dịch/chạy test và chịu trách nhiệm cho từng dòng code', 'Chỉ dùng AI để viết báo cáo'], answer: 2, explain: 'Nhà tuyển dụng đánh giá cao người dùng AI tăng năng suất nhưng vẫn nắm vững chất lượng và bảo mật code.' },
      { q: 'Khi bị kẹt trên một task ở công ty sau khi đã tự điều tra một lúc, bước hành xử chuyên nghiệp nhất là?', options: ['Tự im lặng thử tiếp 3 ngày không báo ai', 'Hỏi đồng đội ngay lập tức mà chưa đọc code/log gì cả', 'Ghi lại những gì đã thử, log/lỗi quan sát được và 1–2 giả thuyết rồi hỏi đồng đội xin gợi ý ngắn', 'Đổ lỗi cho môi trường mạng'], answer: 2, explain: 'Hỏi có chuẩn bị vừa tiết kiệm thời gian cho anh/chị hướng dẫn vừa cho thấy tư duy giải quyết vấn đề.' },
      { q: 'Với câu "Tại sao CV nhiều dự án web mà nay bạn ứng tuyển C++ Telecom?", cách trả lời thuyết phục nhất là?', options: ['Tại web khó quá nên bỏ sang C++', 'Nêu rõ nền tảng C++/OOP/DSA từ đại học, hứng thú tìm hiểu sâu hiệu năng/bộ nhớ/hệ thống backend lâu dài, còn dự án web rèn kỹ năng Git, thiết kế API và làm nhóm', 'Nói đại loại ngôn ngữ nào cũng giống nhau', 'Khẳng định mình đã làm viễn thông nhiều năm'], answer: 1, explain: 'Nối được thế mạnh đã có (kỷ luật kỹ thuật, Git, API, teamwork) sang định hướng C++/hệ thống một cách trung thực.' },
      { q: 'Cuối buổi khi được hỏi "Em có câu hỏi nào cho anh/chị không?", lựa chọn TỆ nhất là gì?', options: ['Hỏi 10 tuần thực tập onboarding bắt đầu thế nào', 'Hỏi kỹ năng/chuẩn mực nào giúp một bạn intern làm tốt trong đội CSCF', 'Nói "Dạ không, em không có câu hỏi gì"', 'Hỏi luồng review code và test trong team hiện tại'], answer: 2, explain: 'Không có câu hỏi nào dễ tạo cảm giác bạn thiếu tò mò hoặc ít quan tâm tới vị trí đang ứng tuyển.' },
    ],
    cards: [
      'jd-hr-intro', 'jd-hr-why-endava', 'jd-hr-why-cpp', 'jd-hr-project', 'jd-hr-bug-story',
      'jd-hr-teamwork', 'jd-hr-stuck', 'jd-hr-learn-fast', 'jd-hr-ai-tools', 'jd-hr-agile', 'jd-hr-questions',
    ],
    sources: [
      'https://jobs.smartrecruiters.com/Endava/744000164255094',
    ],
  },
];
