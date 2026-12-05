/* Phần 3 · STL & Thuật toán DSA (7 bài, phủ 29 thẻ). Chữ ¦ = dấu ` (đổi khi dựng). Code viết bằng R`…` (String.raw) để giữ "\n". */
'use strict';
const R = String.raw;

module.exports = [
  // ---------------------------------------------------------------- 19. vector-list
  {
    id: 'vector-list',
    part: 'stl',
    title: 'Sequence Containers: vector, deque, list, array và std::string',
    minutes: 25,
    hook: 'Dùng STL hằng ngày nhưng phỏng vấn vẫn hay vặn: ¦vector¦ mở rộng bên trong thế nào mà thêm cuối vẫn là O(1) amortized, ¦reserve¦ khác ¦resize¦ sao, và vì sao mảng liên tiếp thắng ¦std::list¦ hầu như mọi lúc?',
    goals: [
      'Giải thích cấu trúc 3 con trỏ của ¦std::vector¦ (data/size/capacity), tăng cấp số nhân (1.5x–2x) và amortized O(1)',
      'Phân biệt ¦reserve(n)¦ vs ¦resize(n)¦ và ¦push_back¦ vs ¦emplace_back¦',
      'So sánh ¦std::vector¦ vs ¦std::deque¦ vs ¦std::list¦, và mảng C vs ¦std::array¦ vs ¦std::vector¦',
      'Hiểu SSO (Small String Optimization) của ¦std::string¦ và so sánh với chuỗi C (¦char*¦)',
    ],
    sections: [
      {
        type: 'text', title: 'std::vector hoạt động bên trong thế nào?',
        md: R`¦std::vector<T>¦ giữ một vùng nhớ **liên tiếp (contiguous)** trên heap cùng 3 con trỏ/kích thước:
- **¦size()¦**: số phần tử hiện có.
- **¦capacity()¦**: số phần tử chứa tối đa trước khi phải xin vùng nhớ mới.

Khi ¦push_back¦ mà ¦size == capacity¦, vector xin mảng mới lớn gấp ~1.5×–2×, move/copy phần tử cũ sang rồi giải phóng mảng cũ. Nhờ tăng theo cấp số nhân, tổng chi phí cho n lần ¦push_back¦ là O(n) → **trung bình phân bổ (amortized) O(1)** cho mỗi lần thêm cuối.`,
      },
      {
        type: 'table', title: 'reserve vs resize, push_back vs emplace_back',
        head: ['Phép gọi', 'Thay đổi gì', 'Khi nào dùng'],
        rows: [
          ['¦v.reserve(n)¦', 'Tăng ¦capacity() >= n¦, **không đổi ¦size()¦**, không dựng phần tử mới', 'Biết trước sắp ¦push_back¦ ~n phần tử → tránh cấp phát/di chuyển lặp lại'],
          ['¦v.resize(n)¦', 'Đổi hẳn ¦size() == n¦ (dựng mặc định phần thêm hoặc cắt bớt cuối)', 'Muốn truy cập ngay bằng ¦v[0..n-1]¦ sau khi gọi'],
          ['¦v.push_back(obj)¦', 'Nhận một đối tượng T đã dựng rồi copy/move vào cuối', 'Khi bạn đã có sẵn biến hoặc muốn kiểm soát chuyển kiểu rõ ràng'],
          ['¦v.emplace_back(args...)¦', 'Dựng **tại chỗ (in-place)** ở cuối vector từ các đối số constructor', 'Tránh tạo biến tạm cho kiểu tự định nghĩa có nhiều tham số'],
        ],
      },
      {
        type: 'table', title: 'Chọn container tuần tự đúng bài toán',
        head: ['Kiểu', 'Vị trí dữ liệu', 'Truy cập ngẫu nhiên', 'Thêm/xóa đầu & giữa', 'Ghi chú thực tế'],
        rows: [
          ['¦int a[N]¦ (mảng C)', 'Stack (cố định)', 'O(1)', 'Không co giãn', 'Tự phân rã thành con trỏ, quên kích thước'],
          ['¦std::array<T, N>¦', 'Stack / inline', 'O(1)', 'Cố định lúc compile', 'Thay mảng C tốt nhất khi N biết lúc biên dịch'],
          ['¦std::vector<T>¦', 'Heap liên tiếp', 'O(1)', 'Cuối O(1)*, đầu/giữa O(n)', 'Thân thiện CPU cache → lựa chọn mặc định số 1!'],
          ['¦std::deque<T>¦', 'Các khối nhỏ rời', 'O(1)', 'Đầu & cuối đều O(1)', 'Cần ¦push_front¦ + ¦pop_front¦ nhiều như queue hai đầu'],
          ['¦std::list<T>¦', 'Heap (node rời)', 'O(n)', 'O(1) khi đã có iterator', 'Tốn 2 con trỏ/node, cache miss nhiều → ít khi nhanh hơn vector'],
        ],
      },
      {
        type: 'text', title: 'std::string vs Chuỗi C (char*)',
        md: R`- ¦std::string¦ tự quản lý bộ nhớ (RAII), lưu sẵn **độ dài** nên ¦s.size()¦ là O(1) (còn ¦strlen¦ là O(n)), ghép chuỗi/cắt chuỗi an toàn không lo tràn buffer.
- **SSO (Small String Optimization)**: chuỗi ngắn (thường ≤ 15–22 ký tự tùy thư viện) được cất **ngay bên trong object ¦std::string¦ trên stack**, **không hề gọi ¦new¦/¦malloc¦ trên heap**! Khi cần giao tiếp với hàm C, gọi ¦s.c_str()¦ (O(1), luôn kết thúc bằng ¦'\\0'¦).`,
      },
      {
        type: 'example', title: 'size vs capacity, reserve và std::array chạy thật',
        code: R`#include <array>
#include <iostream>
#include <string>
#include <vector>

int main() {
    std::vector<int> v;
    v.reserve(10); // capacity >= 10, size van la 0!
    v.push_back(1);
    v.emplace_back(2);
    std::cout << "size=" << v.size() << " cap>=10? " << (v.capacity() >= 10) << "\n";

    v.resize(4, 9); // size = 4: {1, 2, 9, 9}
    std::cout << "after resize size=" << v.size() << " back=" << v.back() << "\n";

    std::array<int, 3> fixed = {5, 6, 7};
    std::string tag = "SIP";
    std::cout << "array[1]=" << fixed[1] << " tag.size=" << tag.size() << "\n";
}`,
        output: 'size=2 cap>=10? 1\nafter resize size=4 back=9\narray[1]=6 tag.size=3',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'std::vector stores elements contiguously on the heap, so random access is O(1) and CPU cache locality is great; appending is amortized O(1) because capacity grows exponentially. I use reserve when I know the approximate count to avoid reallocations, whereas resize actually changes size and default-constructs elements. Compared to C arrays, I prefer std::array for fixed compile-time sizes and std::vector for dynamic ones, and std::string over raw char pointers because it owns memory and uses small string optimization.',
        vi: 'std::vector lưu phần tử liên tiếp trên heap nên truy cập ngẫu nhiên là O(1) và cực thân thiện với CPU cache; thêm vào cuối là O(1) amortized nhờ capacity tăng theo cấp số nhân. Tôi dùng reserve khi biết trước số lượng ước chừng để tránh cấp phát lại, còn resize thật sự đổi size và dựng phần tử mới. So với mảng C, tôi chọn std::array cho kích thước cố định lúc biên dịch, std::vector cho mảng động, và std::string thay char* vì nó tự quản lý bộ nhớ lại có tối ưu chuỗi nhỏ SSO.',
      },
    ],
    quiz: [
      { q: 'Sau khi gọi ¦std::vector<int> v; v.reserve(100);¦ mà bạn truy cập ¦v[0] = 5;¦ thì điều gì xảy ra?', options: ['Hợp lệ, ¦v.size()¦ thành 1', 'Undefined behavior vì ¦reserve¦ không tăng ¦size()¦, vector vẫn rỗng', 'Tự giãn mảng lên 101 phần tử', 'Trả về lỗi ngoại lệ mọi lúc'], answer: 1, explain: '¦reserve(n)¦ chỉ chuẩn bị vùng nhớ chưa khởi tạo; phải dùng ¦resize(100)¦ hoặc ¦push_back¦.' },
      { q: 'Vì sao ¦std::vector¦ thường chạy nhanh hơn ¦std::list¦ kể cả khi đôi lúc chèn/xóa?', options: ['¦vector¦ dùng ít bit cho kiểu ¦int¦ hơn', 'Phần tử nằm liên tiếp nhau trên bộ nhớ nên tận dụng rất tốt CPU cache (ít cache miss)', '¦list¦ phải duyệt bảng băm', '¦vector¦ không bao giờ cấp phát heap'], answer: 1, explain: 'Các node của ¦std::list¦ nằm rải rác trên heap; mỗi bước duyệt trỏ con trỏ đều dễ trượt L1/L2 cache.' },
      { q: 'Khác nhau chính giữa ¦v.push_back(args)¦ và ¦v.emplace_back(args)¦ là?', options: ['¦emplace_back¦ chạy song song đa luồng', '¦emplace_back¦ dựng trực tiếp phần tử tại chỗ cuối vector bằng tham số constructor, tránh đối tượng tạm', '¦push_back¦ chỉ nhận ¦int¦', '¦emplace_back¦ chèn vào đầu vector'], answer: 1, explain: 'Với kiểu lớn, ¦emplace_back¦ bỏ qua bước dựng tạm rồi move/copy.' },
      { q: 'Small String Optimization (SSO) trong ¦std::string¦ giúp gì?', options: ['Nén chuỗi tự động bằng gzip', 'Chuỗi ngắn nằm ngay trong nội bộ đối tượng ¦std::string¦ mà không cần cấp phát heap', 'Chuyển chữ hoa thành chữ thường', 'Bỏ qua ký tự ¦\\0¦'], answer: 1, explain: 'Nhờ SSO, các khóa/từ ngắn dưới ngưỡng (khoảng 15–22 byte) tránh hoàn toàn chi phí ¦new/delete¦.' },
      { q: 'Khi kích thước mảng biết sẵn lúc biên dịch (ví dụ 8 cờ cố định), lựa chọn chuẩn trong C++ là?', options: ['¦std::list¦', '¦std::array<T, 8>¦', 'Mảng động ¦new T[8]¦', '¦std::deque¦'], answer: 1, explain: '¦std::array¦ có tốc độ/bộ nhớ hệt mảng C nhưng giữ nguyên kích thước qua ¦.size()¦ và không tự phân rã thành con trỏ.' },
    ],
    cards: ['cpp-stl-vector', 'cpp-stl-reserve-emplace', 'cpp-stl-sequence', 'cpp-stl-array', 'cpp-stl-string'],
    sources: [
      'https://en.cppreference.com/w/cpp/container/vector',
      'https://en.cppreference.com/w/cpp/container/array',
      'https://en.cppreference.com/w/cpp/container/deque',
      'https://en.cppreference.com/w/cpp/string/basic_string',
    ],
  },

  // ---------------------------------------------------------------- 20. map-hash
  {
    id: 'map-hash',
    part: 'stl',
    title: 'Container kết hợp: map vs unordered_map, set, multiset & Hash Table',
    minutes: 25,
    hook: 'Khi nào dùng ¦std::map¦, khi nào đổi sang ¦std::unordered_map¦? Đếm sai chỉ vì gọi ¦m[k]¦ để tra cứu hay quên cái giá phải trả khi bảng băm rehash là lỗi kinh điển.',
    goals: [
      'Phân biệt ¦std::map¦ (cây đỏ-đen, O(log n), có thứ tự) và ¦std::unordered_map¦ (bảng băm, O(1) trung bình / O(n) xấu nhất)',
      'Tránh bẫy ¦m[k]¦ tự chèn key rỗng: chọn ¦find(k)¦ / ¦count(k)¦ / ¦contains(k)¦ / ¦at(k)¦',
      'Hiểu bucket, hash collision (separate chaining), load factor và rehash trong ¦unordered_map¦',
      'Phân biệt ¦set¦, ¦multiset¦, ¦unordered_set¦ và quy trình chọn container STL đúng bài',
    ],
    sections: [
      {
        type: 'table', title: 'map vs unordered_map và set vs multiset vs unordered_set',
        head: ['Container', 'Cài đặt bên trong', 'Thứ tự & Trùng lặp', 'Tìm / Thêm / Xóa'],
        rows: [
          ['¦std::map<K,V>¦', 'Cây đỏ-đen (Red-Black Tree)', 'Khóa tăng dần, duy nhất', 'O(log n) ổn định'],
          ['¦std::unordered_map<K,V>¦', 'Mảng bucket + bảng băm', 'Không thứ tự, khóa duy nhất', 'Trung bình O(1), xấu nhất O(n)'],
          ['¦std::set<T>¦', 'Cây đỏ-đen', 'Tăng dần, mỗi giá trị 1 bản', 'O(log n), hỗ trợ ¦lower_bound¦'],
          ['¦std::multiset<T>¦', 'Cây đỏ-đen', 'Tăng dần, **cho phép trùng**', 'O(log n) (chú ý ¦erase(ms.find(x))¦)'],
          ['¦std::unordered_set<T>¦', 'Bảng băm', 'Không thứ tự, duy nhất', 'Trung bình O(1), không hỗ trợ ¦lower_bound¦'],
        ],
      },
      {
        type: 'warn', title: 'Bẫy operator[] trên std::map / unordered_map',
        md: R`Viết ¦if (m["sip"] == 1)¦ khi ¦"sip"¦ chưa từng tồn tại sẽ **lẳng lặng tạo luôn phần tử ¦{"sip", 0}¦** bên trong map! Ngoài ra ¦operator[]¦ không chạy trên ¦const map&¦!
- **Chỉ đọc an toàn**: dùng ¦auto it = m.find(k); if (it != m.end()) ...¦ (O(1)/O(log n), không thêm rác, tra xong đọc ngay ¦it->second¦ mà không cần tìm lại lần 2!).
- **Biết chắc key phải có**: ¦m.at(k)¦ trả tham chiếu, nếu vắng sẽ ném ¦std::out_of_range¦.
- **Đếm tần suất**: mới dùng ¦++cnt[x]¦ (cố tình tận dụng mặc định = 0).`,
      },
      {
        type: 'text', title: 'Bên trong unordered_map: Buckets, Collision, Load Factor & Rehash',
        md: R`1. Tính giá trị băm ¦hash(key) % bucket_count¦ để xác định phần tử rơi vào bucket nào.
2. **Va chạm băm (Hash collision)**: nhiều key rơi vào cùng một bucket. Thư viện chuẩn dùng **separate chaining** (mỗi bucket là một danh sách liên kết đơn chứa các cặp key-value có cùng chỉ số bucket, sau đó so sánh chính xác bằng ¦operator==¦).
3. **Load factor** = ¦size() / bucket_count()¦. Khi vượt quá ¦max_load_factor()¦ (mặc định ¦1.0¦), bảng tự **rehash** sang nhiều bucket hơn: tốn **O(n)** một lần, **làm mất hiệu lực toàn bộ iterator** (nhưng con trỏ/tham chiếu tới từng phần tử riêng lẻ vẫn còn sống!). Nếu biết trước số lượng phần tử, gọi ¦m.reserve(n)¦ trước để tránh rehash nhiều lần.`,
      },
      {
        type: 'example', title: 'Tra cứu không chèn rác, lower_bound trên map và bucket_count',
        code: R`#include <iostream>
#include <map>
#include <set>
#include <string>
#include <unordered_map>

int main() {
    std::map<int, std::string> ports = {{80, "HTTP"}, {443, "HTTPS"}, {5060, "SIP"}};
    if (auto it = ports.find(5060); it != ports.end()) {
        std::cout << "Found " << it->first << "=" << it->second << "\n";
    }
    std::cout << "size before check=" << ports.size() << "\n";
    auto lb = ports.lower_bound(100);
    std::cout << "first >= 100 is " << lb->first << "\n";

    std::unordered_map<std::string, int> counts;
    counts.reserve(32);
    ++counts["INVITE"];
    ++counts["INVITE"];
    std::cout << "INVITE=" << counts["INVITE"] << ", buckets>=32? " << (counts.bucket_count() >= 32) << "\n";

    std::multiset<int> ms = {10, 10, 20};
    ms.erase(ms.find(10)); // xóa đúng 1 bản sao
    std::cout << "remaining 10s=" << ms.count(10) << "\n";
}`,
        output: 'Found 5060=SIP\nsize before check=3\nfirst >= 100 is 443\nINVITE=2, buckets>=32? 1\nremaining 10s=1',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'std::map uses a balanced binary search tree, so keys stay sorted and operations are O(log n), making it great when I need ordered iteration or range queries like lower_bound. std::unordered_map uses hash buckets with separate chaining, giving O(1) average lookup—or O(n) worst case on collisions—and rehashes in O(n) when load factor exceeds 1.0, which invalidates iterators. To look up a key without inserting default entries, I use find instead of operator[].',
        vi: 'std::map dùng cây tìm kiếm nhị phân cân bằng nên khóa luôn có thứ tự và mọi thao tác O(log n), rất hợp khi cần duyệt tăng dần hay tìm cận lower_bound. std::unordered_map dùng mảng bucket nối danh sách khi va chạm băm, cho tra cứu trung bình O(1) nhưng trường hợp xấu là O(n), và sẽ rehash tốn O(n) khi load factor vượt 1.0 làm mất hiệu lực iterator. Để tra cứu khóa mà không vô tình chèn phần tử mặc định, tôi dùng find thay vì operator[].',
      },
    ],
    quiz: [
      { q: 'Khác nhau cốt lõi về cấu trúc dữ liệu bên dưới giữa ¦std::map¦ và ¦std::unordered_map¦ là?', options: ['¦map¦ dùng mảng động, ¦unordered_map¦ dùng ¦std::list¦', '¦map¦ dùng cây tìm kiếm nhị phân cân bằng (cây đỏ-đen), ¦unordered_map¦ dùng bảng băm (hash table)', '¦unordered_map¦ luôn tốn ít RAM hơn ¦map¦', '¦map¦ không dùng được khóa ¦std::string¦'], answer: 1, explain: 'Cây cân bằng đảm bảo O(log n) tệ nhất và giữ khóa sắp xếp; bảng băm cho O(1) trung bình nhưng không thứ tự.' },
      { q: 'Chuyện gì xảy ra nếu chỉ viết ¦if (freq["abc"] == 0)¦ trên ¦unordered_map<string, int> freq¦?', options: ['Ném ngoại lệ ¦out_of_range¦', 'Tự chèn thêm cặp ¦{"abc", 0}¦ vào map dù bạn chỉ định đọc kiểm tra', 'Trả về ¦false¦ nhưng không sửa map', 'Lỗi biên dịch'], answer: 1, explain: '¦operator[]¦ trên map luôn chèn key mới với giá trị mặc định nếu key chưa tồn tại; chỉ đọc nên dùng ¦find()¦.' },
      { q: 'Trong ¦unordered_map¦ chuẩn C++, va chạm băm (nhiều key cùng bucket) thường được xử lý thế nào?', options: ['Tắt chương trình', 'Separate chaining: mỗi bucket giữ danh sách các phần tử rơi vào đó rồi so bằng ¦==¦', 'Tự chuyển sang cây đỏ-đen khi có 1 va chạm', 'Ghi đè giá trị cũ'], answer: 1, explain: 'Mỗi bucket là một danh sách liên kết (C++ standard yêu cầu pointer stability nên dùng node-based chaining).' },
      { q: 'Khi ¦unordered_map¦ vượt ¦max_load_factor¦ và chạy rehash, điều gì bị mất hiệu lực (invalidated)?', options: ['Tham chiếu tới giá trị của các phần tử đã có', 'Tất cả các **iterator** đang trỏ vào map đó', 'Nội dung key bên trong', 'Không gì cả'], answer: 1, explain: 'Chuẩn C++ quy định rehash làm vô hiệu mọi iterator (nhưng tham chiếu/con trỏ tới value từng phần tử vẫn hợp lệ).' },
      { q: 'Cần tìm phần tử nhỏ nhất ≥ X trong tập động có thêm/xóa liên tục, nên chọn container nào?', options: ['¦std::unordered_set¦', '¦std::set¦ (với ¦s.lower_bound(X)¦ trong O(log n))', '¦std::vector¦ không sắp xếp', '¦std::stack¦'], answer: 1, explain: '¦unordered_set¦ không sắp xếp nên không tìm cận dưới/trên được trong O(log n).' },
    ],
    cards: ['cpp-stl-map-umap', 'cpp-stl-map-access', 'cpp-stl-set', 'cpp-stl-hash-collision', 'cpp-stl-choose'],
    sources: [
      'https://en.cppreference.com/w/cpp/container/map',
      'https://en.cppreference.com/w/cpp/container/unordered_map',
      'https://en.cppreference.com/w/cpp/container/unordered_map/rehash',
      'https://en.cppreference.com/w/cpp/container/set',
    ],
  },

  // ---------------------------------------------------------------- 21. adapter-iterator
  {
    id: 'adapter-iterator',
    part: 'stl',
    title: 'Container Adapters (stack, queue, priority_queue) & Iterator Invalidation',
    minutes: 20,
    hook: 'Xóa phần tử ngay giữa vòng ¦for (auto x : vec)¦ là nguồn crash âm thầm kinh điển — cùng nắm rõ container adapters, cặp ¦[begin, end)¦ và bảng quy tắc mất hiệu lực iterator.',
    goals: [
      'Biết ¦stack¦, ¦queue¦, ¦priority_queue¦ là container adapter bọc ngoài ¦deque¦/¦vector¦ và vì sao ¦pop()¦ không trả về giá trị',
      'Hiểu bản chất iterator, khoảng nửa mở ¦[begin(), end())¦ và vì sao không bao giờ dereference ¦end()¦',
      'Tránh lỗi iterator invalidation: biết mẫu ¦it = c.erase(it)¦ và erase-remove idiom trên ¦vector¦',
    ],
    sections: [
      {
        type: 'text', title: 'Container Adapters: stack, queue, priority_queue',
        md: R`Cả ba lớp này không tự cài cấu trúc lưu trữ mới mà chỉ **giới hạn giao diện** bọc bên trên một container nền (adapter):
- **¦std::stack<T>¦** (LIFO): mặc định bọc ¦std::deque<T>¦; hỗ trợ ¦push¦, ¦top¦, ¦pop¦ trong O(1).
- **¦std::queue<T>¦** (FIFO): mặc định bọc ¦std::deque<T>¦ (vì cần ¦pop_front¦ O(1) mà ¦vector¦ không có); hỗ trợ ¦push¦, ¦front¦, ¦back¦, ¦pop¦.
- **¦std::priority_queue<T>¦** (Binary Heap): mặc định bọc ¦std::vector<T>¦, mặc định là **Max-Heap** (¦top()¦ trả phần tử lớn nhất). Muốn **Min-Heap** dùng ¦priority_queue<int, vector<int>, greater<int>>¦. Đẩy/lấy đầu mất O(log n), xem ¦top()¦ mất O(1).
- **Lý do ¦pop()¦ trả về ¦void¦**: nếu ¦pop()¦ vừa xóa vừa copy phần tử trả về, nếu constructor copy lúc trả ném ngoại lệ thì phần tử đó bị mất vĩnh viễn! Tách làm ¦top()¦/¦front()¦ rồi mới ¦pop()¦ đảm bảo an toàn ngoại lệ.`,
      },
      {
        type: 'text', title: 'Iterators & Iterator Invalidation',
        md: R`Iterator đóng vai trò con trỏ tổng quát nối container với thuật toán STL (¦sort¦, ¦find¦). Mọi dải chuẩn đều là **nửa mở ¦[begin(), end())¦**: ¦end()¦ trỏ ngay **sau** phần tử cuối cùng — dùng để so sánh dừng (¦it != v.end()¦), **tuyệt đối không dereference ¦*end()¦**!
- **Iterator Invalidation** là khi thao tác thay đổi cấu trúc container làm iterator/pointer/reference đang giữ bị trỏ sai chỗ:
  - **¦vector¦**: ¦push_back¦ khi vượt ¦capacity¦ làm **mất hiệu lực toàn bộ iterator/pointer/reference**; ¦erase¦ tại vị trí ¦i¦ làm mất hiệu lực từ ¦i¦ tới ¦end()¦.
  - **¦deque¦**: thêm/xóa hai đầu hoặc giữa làm **mất hiệu lực iterator** (một số trường hợp giữ được reference nếu chỉ thêm đầu/cuối).
  - **¦list¦ / ¦map¦ / ¦set¦**: chèn không làm mất hiệu lực iterator nào; xóa chỉ làm mất hiệu lực iterator trỏ đúng phần tử vừa bị xóa!
  - **¦unordered_map/set¦**: chèn nếu gây **rehash** làm mất hiệu lực **mọi iterator**.`,
      },
      {
        type: 'compare', title: 'Cách xóa phần tử khi đang duyệt container',
        leftLabel: 'Sai: it bị vô hiệu vẫn tăng ++it -> UB!',
        rightLabel: 'Chuẩn: it = c.erase(it) (hoặc erase-remove)',
        left: R`for (auto it = v.begin(); it != v.end(); ++it) {
    if (*it < 0) v.erase(it); // LỖI NGHIÊM TRỌNG!
} // it đã chết, vòng tiếp theo ++it bị crash / bỏ sót!`,
        right: R`// Cách 1 (mọi container): erase trả về iterator hợp lệ kế tiếp
for (auto it = v.begin(); it != v.end(); ) {
    if (*it < 0) it = v.erase(it);
    else ++it;
}
// Cách 2 (nhanh nhất cho vector, O(n)):
v.erase(std::remove_if(v.begin(), v.end(), [](int x){ return x < 0; }), v.end());`,
      },
      {
        type: 'example', title: 'Min-Heap và Erase-Remove chuẩn STL chạy thật',
        code: R`#include <algorithm>
#include <functional>
#include <iostream>
#include <queue>
#include <vector>

int main() {
    std::priority_queue<int, std::vector<int>, std::greater<int>> minHeap;
    for (int x : {30, 10, 20}) minHeap.push(x);
    std::cout << "minHeap top=" << minHeap.top() << "\n";
    minHeap.pop();
    std::cout << "next min=" << minHeap.top() << "\n";

    std::vector<int> v = {1, -2, 3, -4, 5};
    v.erase(std::remove_if(v.begin(), v.end(), [](int x){ return x < 0; }), v.end());
    for (int x : v) std::cout << x << " ";
    std::cout << "\n";
}`,
        output: 'minHeap top=10\nnext min=20\n1 3 5',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'stack, queue, and priority_queue are container adapters: stack and queue wrap deque by default, while priority_queue wraps vector as a binary heap, and pop returns void for exception safety so elements are read via top or front first. Iterator invalidation happens when a modification breaks existing iterators—like vector reallocating on push_back or unordered_map rehashing. When erasing while iterating, I always assign the return value of erase or use the erase-remove idiom on vector.',
        vi: 'stack, queue và priority_queue đều là container adapter: stack và queue mặc định bọc deque, còn priority_queue bọc vector như một heap nhị phân, và hàm pop trả về void để an toàn ngoại lệ nên ta đọc bằng top hay front trước khi pop. Mất hiệu lực iterator xảy ra khi sửa container làm iterator cũ hỏng, như vector cấp phát lại lúc push_back hay unordered_map rehash. Khi vừa duyệt vừa xóa, tôi luôn gán lại iterator trả về từ erase hoặc dùng mẫu erase-remove trên vector.',
      },
    ],
    quiz: [
      { q: 'Mặc định trong C++, ¦std::priority_queue<int>¦ là loại heap nào và bọc container gì?', options: ['Min-Heap trên ¦std::list¦', 'Max-Heap bọc trên ¦std::vector<int>¦', 'Max-Heap trên ¦std::set¦', 'Min-Heap trên ¦std::deque¦'], answer: 1, explain: 'Mặc định so bằng ¦std::less<T>¦ nên phần tử lớn nhất ở ¦top()¦, nền tảng là ¦std::vector¦.' },
      { q: 'Vì sao ¦vector.push_back(x)¦ có thể làm hỏng mọi iterator đang trỏ tới các phần tử của vector?', options: ['Vì ¦push_back¦ sắp xếp lại vector', 'Nếu ¦size == capacity¦, vector xin vùng nhớ mới ở chỗ khác rồi giải phóng vùng cũ khiến mọi iterator/pointer trỏ chỗ cũ thành treo', 'Vì iterator của ¦vector¦ không có toán tử ¦++¦', 'Chỉ xảy ra khi dùng kiểu ¦std::string¦'], answer: 1, explain: 'Di chuyển toàn bộ buffer sang khối nhớ mới vô hiệu hóa toàn bộ iterator, pointer và reference trước đó.' },
      { q: 'Cách xóa phần tử theo điều kiện trên ¦std::vector¦ đạt O(n) tổng cộng thay vì O(n²) là?', options: ['Gọi ¦v.erase(it)¦ từ đầu tới cuối trong vòng ¦for¦', 'Erase-remove idiom: ¦v.erase(std::remove_if(v.begin(), v.end(), pred), v.end())¦', 'Chép sang ¦std::map¦ rồi chép về', 'Gọi ¦v.resize(0)¦'], answer: 1, explain: '¦remove_if¦ dồn các phần tử giữ lại về đầu trong 1 lượt O(n), rồi ¦erase¦ cắt 1 lần ở đuôi.' },
      { q: 'Thao tác chèn phần tử mới vào ¦std::map¦ có làm mất hiệu lực iterator đang trỏ tới các node khác không?', options: ['Có, làm mất toàn bộ', 'Không, các iterator hiện có của ¦map¦ vẫn hoàn toàn hợp lệ', 'Chỉ hỏng iterator ở nửa phải cây', 'Phụ thuộc hệ điều hành'], answer: 1, explain: '¦std::map¦ lưu từng phần tử trên node heap riêng biệt; chèn hay xoay cây không đổi địa chỉ node cũ.' },
      { q: 'Vì sao KHÔNG được dereference ¦v.end()¦?', options: ['Vì ¦end()¦ trỏ vào phần tử đầu tiên', 'Vì ¦end()¦ là mốc đánh dấu ngay sau phần tử cuối cùng (one-past-the-end), không trỏ vào đối tượng hợp lệ nào', 'Vì ¦end()¦ là con trỏ null', 'Vì chỉ ¦list¦ mới có ¦end()¦'], answer: 1, explain: 'Dải ¦[begin(), end())¦ là nửa mở; đọc ¦*v.end()¦ là undefined behavior.' },
    ],
    cards: ['cpp-stl-adapters', 'cpp-stl-iterators', 'cpp-stl-invalidation'],
    sources: [
      'https://en.cppreference.com/w/cpp/container/priority_queue',
      'https://en.cppreference.com/w/cpp/container/stack',
      'https://en.cppreference.com/w/cpp/iterator',
      'https://en.cppreference.com/w/cpp/container/vector/erase',
    ],
  },

  // ---------------------------------------------------------------- 22. big-o-sort
  {
    id: 'big-o-sort',
    part: 'stl',
    title: 'Độ phức tạp Big-O, Tìm kiếm nhị phân, Sắp xếp O(n log n) & Đệ quy',
    minutes: 25,
    hook: 'Phỏng vấn thuật toán mức intern không đòi thuật toán thi đấu quái dị: họ muốn bạn phân tích đúng Big-O, nói rành mạch Binary Search, Merge/Quick Sort và nhận ra rủi ro tràn stack của đệ quy.',
    goals: [
      'Đọc và ước lượng đúng độ phức tạp thời gian / không gian: O(1), O(log n), O(n), O(n log n), O(n²), O(2ⁿ)',
      'Giải thích điều kiện mảng tăng dần và tránh tràn số ở Binary Search (¦l + (r - l) / 2¦)',
      'So sánh Merge Sort (ổn định O(n log n), tốn O(n) RAM phụ) vs Quicksort (O(n log n) trung bình, tại chỗ, xấu nhất O(n²)) và ¦std::sort¦',
      'Nêu đủ 2 điều kiện của đệ quy đúng (base case + thu nhỏ bài toán) và cách tránh lặp lại việc bằng memoization/vòng lặp',
    ],
    sections: [
      {
        type: 'table', title: 'Thước đo Big-O thường gặp',
        head: ['Độ phức tạp', 'Với n = 100.000', 'Ví dụ điển hình'],
        rows: [
          ['O(1)', '1 bước', 'Truy cập mảng ¦a[i]¦, tra cứu ¦unordered_map¦ trung bình'],
          ['O(log n)', '~17 bước', 'Tìm kiếm nhị phân, ¦map¦ / ¦set¦ (¦lower_bound¦)'],
          ['O(n)', '100.000 bước', 'Một lượt quét mảng, hai con trỏ, cửa sổ trượt, BFS/DFS đồ thị thưa'],
          ['O(n log n)', '~1,7 triệu bước', '¦std::sort¦, Merge Sort, đếm bằng heap'],
          ['O(n²)', '10 tỷ bước (quá chậm!)', 'Hai vòng lặp lồng thử mọi cặp, Bubble Sort'],
          ['O(2ⁿ)', 'Bùng nổ từ n ≈ 30', 'Fibonacci đệ quy ngây thơ không memo, sinh tập con'],
        ],
      },
      {
        type: 'text', title: 'Binary Search & Thuật toán sắp xếp O(n log n)',
        md: R`- **Binary Search** chạy trên dữ liệu **đã sắp xếp** (hoặc đơn điệu): giữ đoạn ¦[l, r]¦, tính điểm giữa bằng **¦mid = l + (r - l) / 2¦** để tránh tràn ¦int¦ nếu ¦l + r¦ lớn; mỗi bước loại đi một nửa nên mất **O(log n)** thời gian, O(1) bộ nhớ phụ. STL cung cấp sẵn ¦std::binary_search¦, ¦std::lower_bound¦, ¦std::upper_bound¦.
- **Merge Sort**: chia đôi đệ quy rồi trộn hai nửa đã sắp bằng bộ đệm phụ → **luôn O(n log n)** kể cả trường hợp xấu nhất, **ổn định (stable)**, nhưng tốn **O(n)** bộ nhớ phụ (hợp cho Linked List chỉ mất O(1) phụ).
- **Quicksort**: chọn pivot, phân hoạch nhỏ hơn sang trái / lớn hơn sang phải → trung bình **O(n log n)**, chạy tại chỗ thân thiện CPU cache, nhưng xấu nhất **O(n²)** nếu pivot lệch liên tục (như mảng đã sắp chọn pivot ở đầu/cuối). Trong C++, ¦std::sort¦ dùng **Introsort** (Quicksort + chuyển sang Heapsort nếu đệ quy quá sâu + Insertion Sort cho đoạn nhỏ) để vừa nhanh thực tế vừa đảm bảo tệ nhất O(n log n).`,
      },
      {
        type: 'warn', title: 'Đệ quy: điểm dừng, tràn stack & trùng việc',
        md: R`Một hàm đệ quy đúng phải có: (1) **base case** (trường hợp cơ sở để dừng), và (2) **bước tiến về phía base case**.
Rủi ro: mỗi lời gọi đẩy 1 stack frame mới → đệ quy sâu quá (như 10⁵ bước) gây **stack overflow** (khi đó viết lại bằng vòng lặp + stack tự quản). Nếu đệ quy gọi lặp lại cùng bài toán con (như Fibonacci), hãy thêm **memoization** (mảng nhớ kết quả đã tính) hoặc quy hoạch động bottom-up để hạ từ O(2ⁿ) xuống O(n).`,
      },
      {
        type: 'example', title: 'Binary Search, std::lower_bound và Memoized Fib chạy thật',
        code: R`#include <algorithm>
#include <iostream>
#include <vector>

int binarySearchIdx(const std::vector<int>& a, int target) {
    int l = 0, r = static_cast<int>(a.size()) - 1;
    while (l <= r) {
        int mid = l + (r - l) / 2; // tránh tràn số l + r
        if (a[mid] == target) return mid;
        if (a[mid] < target) l = mid + 1;
        else r = mid - 1;
    }
    return -1;
}

long long fibMemo(int n, std::vector<long long>& memo) {
    if (n <= 1) return n;
    if (memo[n] != -1) return memo[n];
    return memo[n] = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
}

int main() {
    std::vector<int> a = {1, 4, 7, 10, 15};
    std::cout << "idx(10)=" << binarySearchIdx(a, 10) << " idx(6)=" << binarySearchIdx(a, 6) << "\n";
    std::vector<long long> memo(11, -1);
    std::cout << "fib(10)=" << fibMemo(10, memo) << "\n";
}`,
        output: 'idx(10)=3 idx(6)=-1\nfib(10)=55',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'Big-O describes how runtime or memory grows as input size increases, dropping constants and lower-order terms. Binary search works on sorted arrays in O(log n) time by halving the search interval using mid = l + (r - l) / 2 to avoid overflow. For O(n log n) sorting, merge sort guarantees O(n log n) time and stability using O(n) extra space, whereas quicksort is fast in-place on average but O(n²) worst case—which C++ std::sort handles safely via introsort.',
        vi: 'Big-O mô tả tốc độ tăng của thời gian hoặc bộ nhớ theo kích thước đầu vào, bỏ qua hằng số và bậc nhỏ hơn. Binary search chạy trên mảng đã sắp trong O(log n) bằng cách cắt đôi đoạn tìm kiếm với mid = l + (r - l) / 2 để tránh tràn số. Về sắp xếp O(n log n), merge sort đảm bảo O(n log n) và tính ổn định nhưng tốn O(n) bộ nhớ phụ, còn quicksort chạy tại chỗ rất nhanh trung bình nhưng xấu nhất là O(n²) — điều mà std::sort của C++ xử lý an toàn bằng introsort.',
      },
    ],
    quiz: [
      { q: 'Trong Binary Search, vì sao nên tính điểm giữa bằng ¦l + (r - l) / 2¦ thay vì ¦(l + r) / 2¦?', options: ['Chạy nhanh hơn', 'Tránh tràn số nguyên có dấu khi ¦l + r¦ vượt ¦INT_MAX¦', 'Bắt buộc để dùng được với ¦vector¦', 'Để tìm cả số âm'], answer: 1, explain: 'Với ¦l¦ và ¦r¦ gần 2×10⁹, ¦l + r¦ bị tràn kiểu ¦int¦ gây undefined behavior.' },
      { q: 'Khác nhau lớn nhất giữa Merge Sort và Quicksort là gì?', options: ['Merge Sort không dùng đệ quy', 'Merge Sort đảm bảo O(n log n) mọi trường hợp và ổn định (tốn O(n) RAM phụ); Quicksort tại chỗ nhưng xấu nhất O(n²)', 'Quicksort chạy trên mảng chưa sắp còn Merge Sort thì không', 'Merge Sort chỉ sắp xếp được số nguyên'], answer: 1, explain: 'Đánh đổi giữa bộ nhớ phụ + worst-case chắc chắn (Merge Sort) với cache locality tại chỗ (Quicksort).' },
      { q: 'Fibonacci viết đệ quy ngây thơ ¦fib(n-1) + fib(n-2)¦ có độ phức tạp thời gian là?', options: ['O(n)', 'O(n log n)', 'Hàm mũ O(2ⁿ) do tính lặp lại cùng bài toán con rất nhiều lần', 'O(log n)'], answer: 2, explain: 'Dùng memoization hoặc vòng lặp lưu 2 số gần nhất giảm xuống còn O(n).' },
      { q: 'Thuật toán nào cài đặt đằng sau ¦std::sort¦ của C++ chuẩn thường gặp?', options: ['Bubble Sort', 'Introsort (Quicksort kết hợp Heapsort và Insertion Sort)', 'Selection Sort', 'Radix Sort'], answer: 1, explain: 'Introsort chuyển sang Heapsort nếu độ sâu phân hoạch vượt ngưỡng 2 log n để chặn worst-case O(n²).' },
      { q: 'Điều kiện tiên quyết để dùng hàm đệ quy đúng mà không lặp vô hạn là?', options: ['Có ít nhất 2 tham số', 'Có base case (điểm dừng) và mỗi bước tiến gần về base case đó', 'Gọi hàm từ ¦main¦', 'Dùng biến toàn cục'], answer: 1, explain: 'Thiếu một trong hai điều kiện, hàm gọi mãi tới khi tràn stack (stack overflow).' },
    ],
    cards: ['cpp-algo-bigo', 'cpp-algo-search', 'cpp-algo-sort', 'cpp-algo-recursion'],
    sources: [
      'https://en.cppreference.com/w/cpp/algorithm/sort',
      'https://en.cppreference.com/w/cpp/algorithm/lower_bound',
      'https://en.cppreference.com/w/cpp/language/functions',
    ],
  },

  // ---------------------------------------------------------------- 23. mang-chuoi
  {
    id: 'mang-chuoi',
    part: 'stl',
    title: 'Mẫu giải thuật Mảng & Chuỗi: Hash Map, Hai con trỏ, Cửa sổ trượt',
    minutes: 30,
    hook: '6 bài phỏng vấn mảng & chuỗi hay hỏi nhất của Endava đều quy về 3 mẫu cốt lõi giúp hạ từ O(n²) xuống O(n): Hash Map tra ngược / đếm tần suất, Hai con trỏ hai đầu, và Cửa sổ trượt.',
    goals: [
      'Giải bài Two Sum (O(n) với ¦unordered_map¦), đếm tần suất & tìm k phần tử phổ biến nhất',
      'Phân biệt loại bỏ trùng (giữ thứ tự bằng ¦unordered_set¦ vs ¦sort + std::unique¦ tại chỗ)',
      'Dùng kỹ thuật Hai con trỏ kiểm tra palindrome và tìm cặp có tổng bằng target trên mảng đã sắp',
      'Dùng Cửa sổ trượt ¦[left, right]¦ tìm chuỗi con dài nhất không có ký tự lặp trong O(n)',
    ],
    sections: [
      {
        type: 'table', title: '4 mẫu Mảng & Chuỗi cốt lõi trong phỏng vấn intern',
        head: ['Bài toán / Mẫu', 'Ý tưởng C++', 'Thời gian', 'Bộ nhớ thêm'],
        rows: [
          ['**Two Sum**', 'Duyệt 1 lượt: tìm ¦target - x¦ trong ¦unordered_map<int, int> seen¦, chưa có thì lưu ¦seen[x] = i¦', 'O(n) TB', 'O(n)'],
          ['**Đếm tần suất / Top K**', '¦++cnt[x]¦ trong ¦unordered_map¦ (hoặc ¦int cnt[26]¦ cho chữ thường), thêm heap size k', 'O(n) / O(m log k)', 'O(m)'],
          ['**Loại bỏ trùng**', 'Giữ thứ tự: dùng ¦unordered_set¦; tại chỗ mảng động: ¦sort¦ rồi ¦v.erase(unique(...), v.end())¦', 'O(n) TB / O(n log n)', 'O(n) / O(1)'],
          ['**Hai con trỏ (Two Pointers)**', '¦l = 0, r = n - 1¦ cùng tiến vào (palindrome, tổng trên mảng sắp xếp)', 'O(n)', 'O(1)'],
          ['**Cửa sổ trượt (Sliding Window)**', 'Mở ¦r¦ từng bước, thu gọn ¦l¦ khi cửa sổ vi phạm (như lặp ký tự)', 'O(n)', 'O(1) hay O(k)'],
        ],
      },
      {
        type: 'text', title: 'Lưu ý nhỏ giúp ghi điểm ngay với người phỏng vấn',
        md: R`- Khi giải **Palindrome** chuỗi thực tế: hỏi rõ *"có bỏ khoảng trắng/dấu câu và không phân biệt hoa thường không?"*, rồi dùng ¦std::isalnum¦ + ¦std::tolower¦ (nhớ ép ¦static_cast<unsigned char>(c)¦ trước khi truyền vào hàm của ¦<cctype>¦ để tránh UB nếu ¦char¦ âm!).
- Khi giải **Cửa sổ trượt không lặp**: luôn dùng ¦left = std::max(left, last[c] + 1)¦ để ¦left¦ **chỉ tiến lên**, không bao giờ lùi lại về vị trí cũ trước cửa sổ!`,
      },
      {
        type: 'example', title: 'Two Sum, Two Pointers, Sliding Window & Đếm tần suất chạy thật',
        code: R`#include <algorithm>
#include <array>
#include <cctype>
#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>

bool hasPairSumSorted(const std::vector<int>& a, int target) {
    int l = 0, r = static_cast<int>(a.size()) - 1;
    while (l < r) {
        int s = a[l] + a[r];
        if (s == target) return true;
        if (s < target) ++l; else --r;
    }
    return false;
}

int longestNoRepeat(const std::string& s) {
    std::array<int, 256> last{};
    last.fill(-1);
    int best = 0, left = 0;
    for (int r = 0; r < static_cast<int>(s.size()); ++r) {
        auto c = static_cast<unsigned char>(s[r]);
        left = std::max(left, last[c] + 1);
        last[c] = r;
        best = std::max(best, r - left + 1);
    }
    return best;
}

int main() {
    std::vector<int> nums = {2, 7, 11, 15};
    std::unordered_map<int, int> pos;
    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {
        if (auto it = pos.find(9 - nums[i]); it != pos.end()) {
            std::cout << "TwoSum: " << it->second << "," << i << "\n";
        }
        pos[nums[i]] = i;
    }
    std::cout << "Pair(18)=" << hasPairSumSorted(nums, 18) << "\n";
    std::cout << "LongestNoRepeat(abcabcbb)=" << longestNoRepeat("abcabcbb") << "\n";
}`,
        output: 'TwoSum: 0,1\nPair(18)=1\nLongestNoRepeat(abcabcbb)=3',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'For array and string problems, I usually replace nested O(n²) loops with three core patterns. When looking for complements or counting frequencies, I use an unordered_map for O(n) average time. On sorted arrays or palindromes, I use two pointers moving from both ends in O(n) time and O(1) extra space. For contiguous ranges without repeats, a sliding window moves both ends forward monotonically so each character is processed at most twice.',
        vi: 'Với các bài mảng và chuỗi, tôi thường thay hai vòng lặp O(n²) bằng ba mẫu chính. Khi cần tìm phần bù hoặc đếm tần suất, tôi dùng unordered_map để đạt O(n) trung bình. Trên mảng đã sắp hoặc kiểm tra palindrome, tôi dùng hai con trỏ từ hai đầu trong O(n) thời gian và O(1) bộ nhớ phụ. Với đoạn liên tiếp không ký tự lặp, cửa sổ trượt đẩy hai đầu tiến một chiều nên mỗi ký tự chỉ được xử lý tối đa hai lần.',
      },
    ],
    quiz: [
      { q: 'Để giải bài Two Sum trên mảng **chưa sắp xếp** (trả về 2 chỉ số) tối ưu thời gian, cách chuẩn là?', options: ['Hai vòng lặp lồng O(n²)', 'Dùng ¦std::unordered_map¦ lưu giá trị → chỉ số đã đi qua để tra ¦target - x¦ trong 1 lượt O(n)', 'Dùng ¦std::stack¦', 'Tìm kiếm nhị phân từng phần tử'], answer: 1, explain: 'Duyệt một lần kết hợp bảng băm tra phần bù cho O(n) trung bình và giữ nguyên chỉ số gốc.' },
      { q: 'Hai con trỏ đối xứng kiểm tra tổng bằng target đòi hỏi điều kiện gì ở mảng đầu vào?', options: ['Các phần tử toàn là số dương', 'Mảng đã được **sắp xếp** tăng dần', 'Kích thước mảng là số chẵn', 'Không có phần tử nào bằng 0'], answer: 1, explain: 'Chỉ khi mảng đã sắp tăng, việc tăng ¦left¦ hay giảm ¦right¦ mới chắc chắn bỏ đúng nhánh không thể đạt target.' },
      { q: 'Trong bài chuỗi con dài nhất không ký tự lặp (Sliding Window), vì sao viết ¦left = std::max(left, last[c] + 1)¦?', options: ['Để đếm tổng số ký tự trùng', 'Để nếu lần xuất hiện cũ của ¦c¦ nằm **bên trái** cửa sổ hiện tại thì ¦left¦ không bị nhảy lùi lại!', 'Để xử lý chữ hoa', 'Để chuyển chữ số thành chỉ số'], answer: 1, explain: 'Chỉ có ký tự nằm bên trong ¦[left, r-1]¦ mới buộc ¦left¦ nhảy tới ¦last[c] + 1¦; lùi về trái sẽ lọt ký tự trùng khác vào cửa sổ.' },
      { q: 'Hàm ¦std::tolower(c)¦ nhận tham số ¦char¦ trực tiếp (không ép ¦unsigned char¦) có rủi ro gì với ký tự ngoài ASCII?', options: ['Tốn nhiều RAM', 'Nếu ¦char¦ có giá trị âm (khác EOF) thì gọi hàm ¦<cctype>¦ là Undefined Behavior', 'Trả về chuỗi rỗng', 'Báo lỗi biên dịch'], answer: 1, explain: 'Theo chuẩn C/C++, đối số của ¦isalnum/tolower¦ phải biểu diễn được bằng ¦unsigned char¦ hoặc ¦EOF¦.' },
      { q: 'Cách tìm top K phần tử xuất hiện nhiều nhất với m giá trị phân biệt trong O(n + m log k) là?', options: ['Sắp xếp lại mảng gốc rồi quét k lần', 'Đếm bằng ¦unordered_map¦ rồi giữ một Min-Heap kích thước K theo tần suất', 'Dùng 2 vòng lặp lồng', 'Dùng ¦std::queue¦'], answer: 1, explain: 'Min-heap kích thước K đẩy phần tử nhỏ hơn ngưỡng ra, nên toàn bộ mất O(m log k) thay vì O(m log m).' },
    ],
    cards: ['cpp-algo-two-sum', 'cpp-algo-unique', 'cpp-algo-palindrome', 'cpp-algo-two-pointers', 'cpp-algo-sliding-window', 'cpp-algo-frequency'],
    sources: [
      'https://en.cppreference.com/w/cpp/container/unordered_map',
      'https://en.cppreference.com/w/cpp/algorithm/unique',
      'https://en.cppreference.com/w/cpp/string/byte/tolower',
    ],
  },

  // ---------------------------------------------------------------- 24. linked-list
  {
    id: 'linked-list',
    part: 'stl',
    title: 'Linked List: Đảo danh sách, Phát hiện vòng (Floyd) & Trộn 2 danh sách',
    minutes: 20,
    hook: 'Bài danh sách liên kết gần như lúc nào cũng kiểm tra kỹ năng vẽ 3 con trỏ và bất biến O(1) bộ nhớ phụ: đừng tạo node mới nếu đề chỉ bảo nối lại!',
    goals: [
      'Đảo ngược danh sách liên kết đơn trong O(n) thời gian, O(1) bộ nhớ bằng 3 con trỏ ¦prev¦, ¦cur¦, ¦next¦',
      'Giải thích thuật toán Rùa và Thỏ (Floyd slow/fast pointers) phát hiện vòng trong O(n) và O(1) bộ nhớ',
      'Dùng node giả (¦dummy¦) và con trỏ ¦tail¦ để trộn 2 danh sách đã sắp xếp mà không cần nhánh đặc biệt cho node đầu',
    ],
    sections: [
      {
        type: 'diagram', title: '3 mẫu thao tác Linked List trong O(1) bộ nhớ phụ',
        art: R`1. Đảo danh sách (prev, cur, nxt):
   prev=null  cur ──► nxt ──► ...     Lưu nxt = cur->next, lật cur->next = prev,
              └──────► prev           rồi dịch prev = cur, cur = nxt.

2. Phát hiện vòng (Floyd slow/fast):
   slow đi 1 bước, fast đi 2 bước.
   Nếu có vòng -> trong vòng mỗi bước khoảng cách thu hẹp 1 -> chắc chắn gặp nhau!

3. Gộp 2 danh sách đã sắp (dummy + tail):
   [dummy] -> tail ...   so a->val với b->val, gắn node nhỏ hơn vào tail->next`,
      },
      {
        type: 'example', title: 'Reverse, Cycle Detection và Merge Two Sorted Lists chạy thật',
        code: R`#include <iostream>

struct Node {
    int val;
    Node* next;
};

Node* reverseList(Node* head) {
    Node* prev = nullptr;
    Node* cur = head;
    while (cur) {
        Node* nxt = cur->next;
        cur->next = prev;
        prev = cur;
        cur = nxt;
    }
    return prev;
}

bool hasCycle(Node* head) {
    Node* slow = head;
    Node* fast = head;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
        if (slow == fast) return true;
    }
    return false;
}

Node* mergeSorted(Node* a, Node* b) {
    Node dummy{0, nullptr};
    Node* tail = &dummy;
    while (a && b) {
        if (a->val <= b->val) { tail->next = a; a = a->next; }
        else                  { tail->next = b; b = b->next; }
        tail = tail->next;
    }
    tail->next = a ? a : b;
    return dummy.next;
}

int main() {
    Node n3{5, nullptr}, n2{3, &n3}, n1{1, &n2};
    Node* rev = reverseList(&n1);
    std::cout << "rev head=" << rev->val << " cycle=" << hasCycle(rev) << "\n";
    rev = reverseList(rev); // tra ve {1, 3, 5}
    Node m2{4, nullptr}, m1{2, &m2};
    for (Node* p = mergeSorted(rev, &m1); p; p = p->next) std::cout << p->val << " ";
    std::cout << "\n";
}`,
        output: 'rev head=5 cycle=0\n1 2 3 4 5',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'For linked lists, I avoid extra memory whenever pointers can be relinked in O(1) space. To reverse a singly linked list, I advance three pointers—prev, cur, and next—reversing each next link in O(n) time. To detect a cycle without a hash set, Floyd’s fast and slow pointers run in O(n) time and O(1) space because the fast pointer gains one step per iteration inside any cycle. For merging two sorted lists, a dummy head lets me append smaller nodes to a tail pointer cleanly without special-casing an empty result.',
        vi: 'Với danh sách liên kết, tôi tránh tốn thêm bộ nhớ mỗi khi có thể nối lại con trỏ với O(1) không gian phụ. Để đảo ngược, tôi dùng ba con trỏ prev, cur và next đổi chiều từng liên kết trong O(n). Để phát hiện vòng mà không dùng hash set, hai con trỏ nhanh chậm của Floyd chạy trong O(n) thời gian và O(1) bộ nhớ vì con trỏ nhanh rút ngắn 1 bước mỗi vòng trong chu trình. Khi gộp hai danh sách đã sắp, node giả dummy giúp gắn node nhỏ hơn vào tail gọn gàng mà không cần nhánh riêng cho đầu rỗng.',
      },
    ],
    quiz: [
      { q: 'Khi đảo ngược danh sách liên kết đơn ¦cur->next = prev;¦, phải lưu ¦Node* nxt = cur->next;¦ TRƯỚC hay SAU lệnh đổi chiều?', options: ['Sau cũng được', 'Bắt buộc TRƯỚC khi gán ¦cur->next = prev¦, nếu không sẽ mất đường sang phần còn lại của danh sách', 'Không cần biến ¦nxt¦', 'Chỉ cần ở node cuối'], answer: 1, explain: 'Đổi chiều ¦cur->next¦ làm đứt liên kết cũ sang phần tử tiếp theo, nên phải giữ địa chỉ đó lại trước.' },
      { q: 'Trong phát hiện vòng (Floyd), điều kiện vòng lặp ¦while¦ đúng là?', options: ['¦while (slow != nullptr)¦', '¦while (fast && fast->next)¦', '¦while (head->next)¦', '¦while (fast->next->next)¦'], answer: 1, explain: 'Kiểm tra cả ¦fast¦ và ¦fast->next¦ khác null trước khi đọc ¦fast->next->next¦ để tránh null dereference.' },
      { q: 'Khi trộn 2 danh sách đã sắp xếp, tạo node giả ¦Node dummy¦ trên stack mang lại lợi ích gì?', options: ['Giảm thời gian từ O(n+m) xuống O(1)', 'Loại bỏ nhánh rẽ xử lý riêng node đầu (¦head == nullptr¦) và tự động hủy khi hết hàm', 'Tạo thêm bộ nhớ cho heap', 'Phát hiện luôn vòng lặp'], answer: 1, explain: 'Cuối vòng lặp chỉ việc trả về ¦dummy.next¦.' },
      { q: 'So với dùng ¦std::unordered_set<Node*>¦ để tìm vòng, thuật toán Rùa và Thỏ hơn ở điểm nào?', options: ['Tìm được giá trị lớn nhất', 'Tiết kiệm bộ nhớ thêm từ O(n) xuống O(1)', 'Chạy trong O(log n)', 'Đảo ngược luôn danh sách'], answer: 1, explain: 'Cả hai đều O(n) thời gian, nhưng slow/fast không cần cấp phát thêm bảng băm.' },
      { q: 'Khi một trong hai danh sách cần gộp đã chạm ¦nullptr¦, bước cuối đúng là?', options: ['Dừng ngay, phần còn lại bỏ đi', 'Nối thẳng phần còn lại của danh sách kia bằng ¦tail->next = a ? a : b¦ trong O(1)', 'Dùng vòng ¦while¦ duyệt tiếp từng node để cấp phát mới', 'Sắp xếp lại danh sách kết quả'], answer: 1, explain: 'Danh sách còn lại vốn đã được sắp xếp sẵn và đã nối chuỗi rồi!' },
    ],
    cards: ['cpp-algo-reverse-list', 'cpp-algo-list-cycle', 'cpp-algo-merge-lists'],
    sources: [
      'https://en.cppreference.com/w/cpp/container/forward_list',
      'https://en.cppreference.com/w/cpp/algorithm/merge',
    ],
  },

  // ---------------------------------------------------------------- 25. stack-cay-do-thi
  {
    id: 'stack-cay-do-thi',
    part: 'stl',
    title: 'Stack, Cây nhị phân (4 cách duyệt) & Đồ thị BFS / DFS',
    minutes: 25,
    hook: 'Cấu trúc không tuyến tính nhưng rất gọn để giải thích miệng: kiểm tra ngoặc đúng bằng stack, 4 kiểu duyệt cây (biết ứng dụng từng kiểu) và lúc nào chọn BFS hay DFS.',
    goals: [
      'Giải bài kiểm tra ngoặc cân bằng bằng ¦std::stack<char>¦ trong O(n)',
      'Phân biệt 4 cách duyệt cây nhị phân: Preorder, Inorder (BST → tăng dần), Postorder (xóa cây), Level order (BFS)',
      'So sánh BFS (¦queue¦, đường ngắn nhất không trọng số) vs DFS (đệ quy/¦stack¦, dò nhánh sâu/chu trình) và nhớ mảng ¦visited¦ cho đồ thị!',
    ],
    sections: [
      {
        type: 'table', title: '4 kiểu duyệt cây nhị phân — mỗi kiểu dùng làm gì?',
        head: ['Kiểu duyệt', 'Thứ tự thăm', 'Ứng dụng tiêu biểu (tất cả O(n))'],
        rows: [
          ['Preorder (DFS)', 'Node → Trái → Phải', 'Sao chép hoặc lưu/tái tạo cấu trúc cây'],
          ['Inorder (DFS)', 'Trái → Node → Phải', 'Trên cây tìm kiếm nhị phân (BST) cho **dãy tăng dần**'],
          ['Postorder (DFS)', 'Trái → Phải → Node', 'Giải phóng / xóa cây (xóa 2 con xong mới xóa cha), tính kích thước cây con'],
          ['Level order (BFS)', 'Từng tầng từ trên xuống bằng ¦queue¦', 'Tìm độ sâu nhỏ nhất, duyệt gần gốc trước'],
        ],
      },
      {
        type: 'text', title: 'BFS vs DFS trên đồ thị',
        md: R`- **BFS (tìm kiếm theo chiều rộng)**: dùng **¦std::queue¦** (FIFO), lan đều từng vòng khoảng cách. Vì vậy luôn tìm ra **đường đi ít cạnh nhất** trên đồ thị không trọng số.
- **DFS (tìm kiếm theo chiều sâu)**: đi hết một nhánh rồi mới quay lui, cài bằng **đệ quy** hoặc **¦std::stack¦**. Tốt cho tìm đường bất kỳ, kiểm tra liên thông, phát hiện chu trình, sắp xếp topo.
- Cả hai đều chạy **O(V + E)** trên đồ thị V đỉnh, E cạnh; **nhớ đánh dấu ¦visited¦ ngay lúc đẩy vào ¦queue¦/¦stack¦** (tránh đẩy trùng một đỉnh nhiều lần!).`,
      },
      {
        type: 'example', title: 'Ngoặc cân bằng (stack), Duyệt Inorder và BFS chạy thật',
        code: R`#include <iostream>
#include <queue>
#include <stack>
#include <string>
#include <vector>

bool balanced(const std::string& s) {
    std::stack<char> st;
    for (char c : s) {
        if (c == '(' || c == '[' || c == '{') st.push(c);
        else {
            if (st.empty()) return false;
            char top = st.top(); st.pop();
            if ((c == ')' && top != '(') || (c == ']' && top != '[') || (c == '}' && top != '{')) return false;
        }
    }
    return st.empty();
}

struct Tree { int v; Tree* l; Tree* r; };
void inorder(Tree* n) {
    if (!n) return;
    inorder(n->l);
    std::cout << n->v << " ";
    inorder(n->r);
}

int main() {
    std::cout << "valid=" << balanced("{[()]}") << " invalid=" << balanced("([)]") << "\n";
    Tree t1{1, nullptr, nullptr}, t3{3, nullptr, nullptr}, root{2, &t1, &t3};
    inorder(&root);
    std::cout << "\n";

    std::vector<std::vector<int>> adj = {{1, 2}, {0, 3}, {0}, {1}};
    std::vector<int> dist(4, -1);
    std::queue<int> q;
    dist[0] = 0; q.push(0);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v : adj[u]) if (dist[v] == -1) { dist[v] = dist[u] + 1; q.push(v); }
    }
    std::cout << "dist(0->3)=" << dist[3] << "\n";
}`,
        output: 'valid=1 invalid=0\n1 2 3\ndist(0->3)=2',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'For balanced brackets, I push opening brackets onto a stack and verify that each closing bracket matches the stack top, ending with an empty stack in O(n) time. For binary trees, preorder visits node-left-right, inorder visits left-node-right and yields sorted order on a BST, postorder visits children before parents, and level order uses a queue. On graphs, both BFS and DFS take O(V + E) with a visited array: I choose BFS with a queue for shortest unweighted paths and DFS for exploring branches or checking connectivity.',
        vi: 'Để kiểm tra ngoặc cân bằng, tôi đẩy ngoặc mở vào stack rồi đối chiếu mỗi ngoặc đóng với đỉnh stack và kết thúc với stack rỗng trong O(n). Với cây nhị phân, preorder thăm gốc trước, inorder thăm trái-gốc-phải cho thứ tự tăng trên BST, postorder thăm con trước cha, còn level order dùng hàng đợi. Trên đồ thị, cả BFS và DFS đều tốn O(V + E) nhờ mảng visited: tôi chọn BFS với queue để tìm đường ngắn nhất không trọng số, và DFS để dò hết nhánh hoặc kiểm tra liên thông.',
      },
    ],
    quiz: [
      { q: 'Trong kiểm tra ngoặc cân bằng ¦"([]"¦ dùng ¦std::stack¦, điều kiện cuối cùng sau vòng lặp để kết luận hợp lệ là gì?', options: ['Mở từng bằng 1', '¦st.empty()¦ phải là ¦true¦ (không còn ngoặc mở thừa chưa đóng)', 'Kích thước stack là chẵn', 'Không cần kiểm tra gì thêm'], answer: 1, explain: 'Nếu vẫn còn ¦"("¦ trên stack sau khi đọc hết chuỗi thì ngoặc không cân bằng!' },
      { q: 'Cách duyệt cây nào cho các phần tử theo thứ tự **tăng dần** khi áp dụng trên Binary Search Tree?', options: ['Preorder', 'Inorder', 'Postorder', 'Level order'], answer: 1, explain: 'Inorder đi hết cây con trái (< gốc), tới gốc, rồi cây con phải (> gốc).' },
      { q: 'Khi xóa toàn bộ cây nhị phân bằng tay (không smart pointer), nên dùng thứ tự nào?', options: ['Preorder', 'Postorder (giải phóng con trái và con phải trước khi ¦delete node¦ cha)', 'Inorder', 'Không quan trọng'], answer: 1, explain: 'Nếu ¦delete¦ cha trước rồi mới đọc ¦node->left¦ là lỗi use-after-free.' },
      { q: 'Khi nào BẮT BUỘC dùng BFS thay vì DFS?', options: ['Tìm đường đi **ít cạnh nhất** trên đồ thị không trọng số', 'Kiểm tra chu trình trên cây', 'Khi muốn tốn ít RAM hơn trên cây sâu', 'Sắp xếp tăng dần'], answer: 0, explain: 'DFS có thể đi vòng đường dài tới đích trước; BFS luôn chạm đích theo từng lớp khoảng cách nhỏ nhất.' },
      { q: 'Trên đồ thị có chu trình, nên đánh dấu đỉnh ¦visited[v] = true¦ ở lúc nào trong BFS?', options: ['Khi vừa ¦q.push(v)¦ (ngay lúc chuẩn bị đưa vào queue)', 'Khi lấy ra khỏi queue (¦q.pop()¦) mới đánh dấu', 'Sau khi kết thúc hàm', 'Chỉ đánh dấu đỉnh lẻ'], answer: 0, explain: 'Nếu đợi tới lúc pop mới đánh dấu, cùng một đỉnh có thể bị các đỉnh hàng xóm đẩy vào queue nhiều lần!' },
    ],
    cards: ['cpp-algo-parentheses', 'cpp-algo-tree-traversal', 'cpp-algo-bfs-dfs'],
    sources: [
      'https://en.cppreference.com/w/cpp/container/stack',
      'https://en.cppreference.com/w/cpp/container/queue',
      'https://en.cppreference.com/w/cpp/container/set',
    ],
  },
];
