/* Xưởng Thuật toán C++ · Chương 1: Phân tích độ phức tạp & Bộ công cụ STL. */
'use strict';

module.exports = {
  id: 'c01',
  part: 'core',
  no: 1,
  title: 'Phân tích độ phức tạp & Bộ công cụ STL',
  summary: 'Đánh giá nhanh thuật toán có chạy kịp giới hạn 1 giây hay không, tránh tràn số int và làm chủ bộ công cụ STL cốt lõi: vector, string, sort, unordered_map, unordered_set, map, set.',
  lessons: [
    // ---------------------------------------------------------------- 1.1
    {
      id: 'c01-l01',
      title: 'Big-O, giới hạn thời gian & tránh tràn số (long long)',
      minutes: 20,
      prereq: [],
      concepts: ['big-o', 'time-limit', 'long-long', 'size-t-underflow', 'prefix-sum-overflow'],
      goals: [
        'Ước lượng độ phức tạp chấp nhận được từ kích thước đầu vào n (10^5 cần O(n) hoặc O(n log n))',
        'Phát hiện và chặn lỗi tràn số int (32-bit) bằng 1LL và long long',
        'Tránh bẫy size_t không dấu khi trừ v.size() - 1 lúc vector rỗng',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khi phỏng vấn hoặc làm bài online judge, CPU C++ chạy khoảng **10^8 phép tính cơ bản mỗi giây**. Nhìn giới hạn n trong đề là đoán được ngay độ phức tạp cần đạt:\n- n ≤ 20: O(2^n) hoặc O(n!) (Quay lui)\n- n ≤ 500: O(n³)\n- n ≤ 5,000: O(n²)\n- n ≤ 10^5 ~ 10^6: bắt buộc **O(n log n)** hoặc **O(n)**\n- n ≤ 10^9: **O(log n)** hoặc **O(1)**',
        },
        {
          type: 'compare',
          leftLabel: 'Cách dễ sai (tràn int & size_t)',
          rightLabel: 'Chuẩn C++17 an toàn',
          left: `int sumRange(const vector<int>& a) {
    int sum = 0; // tối đa ~2.14e9!
    for (int i = 0; i <= a.size() - 1; ++i) {
        sum += a[i]; // tràn nếu tổng > 2e9
    }
    return sum; // khi a rỗng: a.size() - 1 bị underflow!
}`,
          right: `long long sumRange(const vector<int>& a) {
    long long sum = 0; // tối đa ~9.22e18
    int n = static_cast<int>(a.size());
    for (int i = 0; i < n; ++i) {
        sum += a[i];
    }
    return sum;
}`,
          note: 'Có 2 bẫy kinh điển ở C++: (1) `a.size()` trả về `size_t` (không dấu), nên nếu `a` rỗng thì `a.size() - 1` thành `18446744073709551615` gây vòng lặp vô hạn hoặc segfault; (2) cộng/nhân nhiều số `int` tầm 10^5 ~ 10^9 vượt 2.14 × 10^9 gây tràn dấu.',
        },
        {
          type: 'example',
          title: 'Tràn số khi nhân hai int và cách viết 1LL',
          code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int a = 100000;
    int b = 100000;
    long long ok = 1LL * a * b; // ép kiểu trước khi nhân!
    cout << "100000 * 100000 = " << ok << '\\n';
    vector<int> emptyVec;
    int n = static_cast<int>(emptyVec.size());
    cout << "n - 1 an toan = " << (n - 1) << '\\n';
    return 0;
}`,
          output: '100000 * 100000 = 10000000000\nn - 1 an toan = -1',
        },
        {
          type: 'warn',
          md: '**Cẩn thận:** `long long x = a * b;` vẫn BỊ TRÀN nếu `a` và `b` là `int`, vì phép nhân `a * b` tính bằng `int` trước rồi mới gán sang `long long`. Phải viết `1LL * a * b` hoặc `static_cast<long long>(a) * b`.',
        },
      ],
      exercises: [
        {
          id: 'c01-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Tổng mảng không tràn số',
          prompt: 'Viết hàm `long long safeArraySum(const vector<int>& nums)` trả về tổng các phần tử trong `nums`. Chú ý các phần tử có thể lên tới ± 10^9 và mảng có thể rỗng.',
          starter: `long long safeArraySum(const vector<int>& nums) {
    // Viết lời giải của bạn (độ phức tạp O(n))
    return 0;
}
`,
          tests: [
            { name: 'mảng thường', expr: 'safeArraySum({1, 2, 3, 4})', expect: '10LL' },
            { name: 'vượt ngưỡng int', expr: 'safeArraySum({1000000000, 1000000000, 1000000000})', expect: '3000000000LL' },
            { name: 'mảng rỗng', expr: 'safeArraySum({})', expect: '0LL' },
            { name: 'số âm lớn', expr: 'safeArraySum({-2000000000, -2000000000, 5})', expect: '-3999999995LL', hidden: true },
          ],
          hints: [
            'Dùng biến tích lũy kiểu long long thay vì int.',
            'Duyệt for (int x : nums) sum += x;',
            'long long sum = 0; for (int x : nums) sum += x; return sum;',
          ],
          solution: `long long safeArraySum(const vector<int>& nums) {
    long long sum = 0;
    for (int x : nums) sum += x;
    return sum;
}
`,
        },
        {
          id: 'c01-l01-e2',
          difficulty: 'easy',
          level: 2,
          title: 'Đếm cặp i < j không dùng O(n^2)',
          prompt: 'Cho mảng `nums` có thể rỗng hoặc rất dài (n ≤ 10^5). Viết hàm `long long countEvenSumPairs(const vector<int>& nums)` đếm số cặp chỉ số (i, j) với 0 ≤ i < j < n sao cho `nums[i] + nums[j]` là số chẵn.\n\nYêu cầu độ phức tạp thời gian O(n) và không gian O(1).',
          starter: `long long countEvenSumPairs(const vector<int>& nums) {
    // Gợi ý: tổng hai số chẵn khi cả hai cùng chẵn hoặc cả hai cùng lẻ
    return 0;
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'countEvenSumPairs({1, 2, 3, 4, 5})', expect: '4LL' },
            { name: 'toàn số chẵn', expr: 'countEvenSumPairs({2, 4, 6, 8})', expect: '6LL' },
            { name: 'số âm và 0', expr: 'countEvenSumPairs({-3, -1, 0, 2})', expect: '2LL' },
            { name: 'mảng 1 phần tử', expr: 'countEvenSumPairs({7})', expect: '0LL', hidden: true },
          ],
          hints: [
            'Hai số có tổng chẵn khi và chỉ khi cùng chẵn hoặc cùng lẻ.',
            'Đếm số phần tử chẵn c và lẻ l. Số cặp cùng chẵn là c*(c-1)/2, cùng lẻ là l*(l-1)/2.',
            'Nhớ dùng long long cho c và l để tránh tràn khi c*(c-1) lớn; chú ý số âm có x % 2 == -1 nên kiểm (x & 1) == 0.',
          ],
          solution: `long long countEvenSumPairs(const vector<int>& nums) {
    long long even = 0, odd = 0;
    for (int x : nums) {
        if ((x & 1) == 0) even++;
        else odd++;
    }
    return even * (even - 1) / 2 + odd * (odd - 1) / 2;
}
`,
        },
        {
          id: 'c01-l01-e3',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Phần tử còn thiếu trong cấp số',
          prompt: 'Cho mảng `nums` gồm n số nguyên phân biệt lấy từ khoảng [0, n] (thiếu đúng 1 số, với n ≤ 10^6). Hãy tìm số bị thiếu trong độ phức tạp **O(n) thời gian** và **O(1) bộ nhớ** bằng công thức tổng n(n+1)/2.\n\nViết hàm `int missingNumber(const vector<int>& nums)`.',
          starter: `int missingNumber(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'missingNumber({3, 0, 1})', expect: '2' },
            { name: 'thiếu 0', expr: 'missingNumber({1, 2, 3})', expect: '0' },
            { name: 'thiếu n', expr: 'missingNumber({0, 1})', expect: '2' },
            { name: 'mảng 1 phần tử', expr: 'missingNumber({0})', expect: '1', hidden: true },
          ],
          hints: [
            'Tổng lý thuyết của 0..n là n * (n + 1) / 2. Nếu n = 10^5 thì n * (n + 1) vượt quá giới hạn int!',
            'Tính long long expected = 1LL * n * (n + 1) / 2 rồi trừ đi tổng các phần tử trong nums.',
            'Hoặc kết hợp XOR toàn bộ chỉ số 0..n với mọi phần tử trong nums để không bao giờ lo tràn số.',
          ],
          solution: `int missingNumber(const vector<int>& nums) {
    long long n = static_cast<long long>(nums.size());
    long long expected = n * (n + 1) / 2;
    long long actual = 0;
    for (int x : nums) actual += x;
    return static_cast<int>(expected - actual);
}
`,
        },
      ],
      quiz: [
        {
          q: 'Với giới hạn n = 2 × 10^5 và Time Limit 1 giây trên C++, thuật toán có độ phức tạp nào dưới đây có nguy cơ chạy quá giờ (TLE)?',
          options: ['O(n²)', 'O(n)', 'O(n log n)', 'O(log n)'],
          answer: 0,
          explain: 'Với n = 2 × 10^5, n² = 4 × 10^10 phép tính, vượt xa ngưỡng ~ 10^8/giây nên chắc chắn TLE.',
        },
        {
          q: 'Đoạn code `int a = 100000, b = 100000; long long c = a * b;` bị lỗi gì?',
          options: [
            'Phép nhân `a * b` thực hiện bằng kiểu `int` trước nên bị tràn số (UB) trước khi gán sang `c`',
            'Lỗi biên dịch do không ép kiểu tường minh sang `long long`',
            'Kết quả luôn bằng `10000000000` vì biến đích là `long long`',
            'Chỉ sai khi `a` hoặc `b` là số âm',
          ],
          answer: 0,
          explain: 'Trong C++, kiểu của `a * b` phụ thuộc vào hai toán hạng (`int`), không phụ thuộc biến nhận bên trái. Phải viết `1LL * a * b`.',
        },
        {
          q: 'Nếu `vector<int> v;` đang rỗng, biểu thức `(int)0 < v.size() - 1` có giá trị gì?',
          options: [
            '`true`, vì `v.size()` kiểu không dấu `size_t` nên `0 - 1` quay vòng thành giá trị rất lớn',
            '`false`, vì `v.size() - 1` bằng `-1`',
            'Ném ngoại lệ `std::out_of_range`',
            'Lỗi biên dịch vì khác dấu',
          ],
          answer: 0,
          explain: '`v.size()` trả về `size_t` (unsigned). Khi trừ 1 ở 0, kết quả wrap thành `SIZE_MAX`, và phép so sánh chuyển `0` sang `size_t` nên thành `true`!',
        },
      ],
    },

    // ---------------------------------------------------------------- 1.2
    {
      id: 'c01-l02',
      title: 'vector, string, const & và std::sort với comparator',
      minutes: 25,
      prereq: ['c01-l01'],
      concepts: ['vector', 'string', 'const-ref', 'std-sort', 'custom-comparator', 'strict-weak-ordering'],
      goals: [
        'Luôn truyền vector và string lớn bằng `const &` để tránh sao chép O(n)',
        'Viết comparator (lambda) cho `std::sort` đúng luật strict weak ordering (không dùng `<=`)',
        'Hiểu `push_back` (O(1) amortized) vs chèn đầu (O(n)) và `string::push_back` vs `s = s + c`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Hai cái bẫy hiệu năng phổ biến nhất khi mới viết C++ STL:\n1. **Truyền tham trị (`vector<int> a`)** trong vòng lặp hoặc đệ quy sẽ **copy toàn bộ mảng mỗi lần gọi**, biến O(n) thành O(n²)! Luôn viết `const vector<int>& a` khi chỉ đọc.\n2. **Cộng chuỗi kiểu `s = s + c`** tạo ra chuỗi mới mỗi lần (O(n²)); hãy dùng **`s += c`** hoặc **`s.push_back(c)`** để đạt O(n).\n3. **`std::sort`** mặc định mất O(n log n). Khi viết comparator `[](const T& a, const T& b)`, hàm phải trả `true` khi `a` **đứng trước hẳn** `b` (tức `<` hoặc `>`, **tuyệt đối không dùng `<=` hay `>=`** kẻo crash trên dữ liệu lớn!).',
        },
        {
          type: 'compare',
          leftLabel: 'Sao chép thừa & comparator sai',
          rightLabel: 'C++17 chuẩn phỏng vấn',
          left: `// Sai 1: truyền tham trị copy cả vector
int firstElem(vector<int> a) { return a[0]; }
// Sai 2: dùng <= trong sort gây UB khi a == b
sort(v.begin(), v.end(), [](int a, int b) {
    return a <= b;
});`,
          right: `// Đúng 1: const reference không copy
int firstElem(const vector<int>& a) { return a[0]; }
// Đúng 2: strict weak ordering (< hoặc >)
sort(v.begin(), v.end(), [](int a, int b) {
    return a < b;
});`,
          note: 'Nhớ quy tắc vàng của `std::sort`: nếu `cmp(x, x)` trả `true` thì thuật toán vi phạm *strict weak ordering* và có thể đọc vượt biên bộ nhớ dẫn đến Segmentation Fault!',
        },
        {
          type: 'example',
          title: 'Sắp xếp pair theo nhiều tiêu chí với lambda',
          code: `#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

int main() {
    vector<pair<string, int>> scores = {{"An", 85}, {"Binh", 95}, {"Chi", 95}};
    // Điểm cao trước; bằng điểm thì tên A->Z
    sort(scores.begin(), scores.end(), [](const auto& a, const auto& b) {
        if (a.second != b.second) return a.second > b.second;
        return a.first < b.first;
    });
    for (const auto& [name, sc] : scores) {
        cout << name << ": " << sc << '\\n';
    }
    return 0;
}`,
          output: 'Binh: 95\nChi: 95\nAn: 85',
        },
      ],
      exercises: [
        {
          id: 'c01-l02-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Sắp xếp theo giá trị tuyệt đối',
          prompt: 'Viết hàm `vector<int> sortByAbs(vector<int> nums)` sắp xếp các số theo giá trị tuyệt đối tăng dần. Nếu hai số có cùng giá trị tuyệt đối (ví dụ `-3` và `3`), số nhỏ hơn (số âm) đứng trước.',
          starter: `vector<int> sortByAbs(vector<int> nums) {
    // Dùng std::sort với lambda comparator
    return nums;
}
`,
          tests: [
            { name: 'âm dương lẫn lộn', expr: 'sortByAbs({-4, -1, 0, 3, -10})', expect: '{0, -1, 3, -4, -10}' },
            { name: 'cùng abs', expr: 'sortByAbs({3, -3, 2, -2})', expect: '{-2, 2, -3, 3}' },
            { name: 'rỗng', expr: 'sortByAbs({})', expect: '{}', hidden: true },
          ],
          hints: [
            'So sánh abs(a) != abs(b) thì trả về abs(a) < abs(b).',
            'Khi abs(a) == abs(b), trả về a < b.',
            'sort(nums.begin(), nums.end(), [](int a, int b) { return abs(a) != abs(b) ? abs(a) < abs(b) : a < b; });',
          ],
          solution: `vector<int> sortByAbs(vector<int> nums) {
    sort(nums.begin(), nums.end(), [](int a, int b) {
        int aa = abs(a), ab = abs(b);
        if (aa != ab) return aa < ab;
        return a < b;
    });
    return nums;
}
`,
        },
        {
          id: 'c01-l02-e2',
          difficulty: 'easy',
          level: 2,
          title: 'Nén lặp ký tự liền kề bằng +=',
          prompt: 'Viết hàm `string dedupAdjacent(const string& s)` loại bỏ các ký tự trùng lặp **liên tiếp** trong `s` sao cho mỗi nhóm ký tự giống nhau liền nhau chỉ còn lại 1 ký tự. Ví dụ `"aaabbcdd"` → `"abcd"`. Yêu cầu O(n) thời gian.',
          starter: `string dedupAdjacent(const string& s) {
    string res;
    return res;
}
`,
          tests: [
            { name: 'nhiều nhóm trùng', expr: 'dedupAdjacent("aaabbcdd")', expect: '"abcd"' },
            { name: 'lặp cách quãng', expr: 'dedupAdjacent("ababa")', expect: '"ababa"' },
            { name: 'chuỗi rỗng', expr: 'dedupAdjacent("")', expect: '""', hidden: true },
          ],
          hints: [
            'Dùng res.push_back(c) thay vì res = res + c để đạt O(n).',
            'Chỉ thêm c khi res.empty() hoặc res.back() != c.',
            'for (char c : s) if (res.empty() || res.back() != c) res.push_back(c);',
          ],
          solution: `string dedupAdjacent(const string& s) {
    string res;
    res.reserve(s.size());
    for (char c : s) {
        if (res.empty() || res.back() != c) res.push_back(c);
    }
    return res;
}
`,
        },
        {
          id: 'c01-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Ghép thành số lớn nhất (Largest Number)',
          prompt: 'Cho mảng số nguyên không âm `nums`. Sắp xếp chúng lại và ghép thành một chuỗi biểu diễn số nguyên **lớn nhất có thể**.\nVí dụ `[3, 30, 34, 5, 9]` → `"9534330"`.\nChú ý trường hợp toàn số `0` như `[0, 0]` phải trả về `"0"` (không phải `"00"`).',
          starter: `string largestNumber(const vector<int>& nums) {
    // Gợi ý: chuyển sang vector<string> rồi so sánh a + b > b + a
    return "";
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'largestNumber({3, 30, 34, 5, 9})', expect: '"9534330"' },
            { name: 'hai số', expr: 'largestNumber({10, 2})', expect: '"210"' },
            { name: 'toàn số 0', expr: 'largestNumber({0, 0, 0})', expect: '"0"' },
            { name: 'số có tiền tố giống nhau', expr: 'largestNumber({432, 43243})', expect: '"43243432"', hidden: true },
          ],
          hints: [
            'Chuyển từng số thành chuỗi to_string(x). Với hai chuỗi a và b, nếu a + b > b + a thì ghép a trước b sẽ tạo số lớn hơn.',
            'Comparator: [](const string& a, const string& b) { return a + b > b + a; }.',
            'Sau khi sort, nếu phần tử đầu là "0" thì tất cả đều là "0", trả về "0" ngay.',
          ],
          solution: `string largestNumber(const vector<int>& nums) {
    vector<string> strs;
    strs.reserve(nums.size());
    for (int x : nums) strs.push_back(to_string(x));
    sort(strs.begin(), strs.end(), [](const string& a, const string& b) {
        return a + b > b + a;
    });
    if (strs.empty() || strs[0] == "0") return "0";
    string out;
    for (const string& s : strs) out += s;
    return out;
}
`,
        },
        {
          id: 'c01-l02-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Sắp xếp ký tự theo tần suất giảm dần',
          prompt: 'Viết hàm `string frequencySort(const string& s)` trả về chuỗi mới trong đó các ký tự được xếp theo **tần suất xuất hiện giảm dần**; nếu tần suất bằng nhau thì ký tự có mã ASCII nhỏ hơn đứng trước.',
          starter: `string frequencySort(const string& s) {
    return "";
}
`,
          tests: [
            { name: 'tree', expr: 'frequencySort("tree")', expect: '"eert"' },
            { name: 'cùng tần suất', expr: 'frequencySort("cccaaa")', expect: '"aaaccc"' },
            { name: 'hoa thường khác nhau', expr: 'frequencySort("Aabb")', expect: '"bbAa"', hidden: true },
          ],
          hints: [
            'Đếm tần suất từng ký tự bằng mảng int cnt[256] = {}.',
            'Gom các cặp (tần suất, ký tự) có cnt > 0 vào vector rồi sort.',
            'Hoặc sort trực tiếp các ký tự phân biệt theo (cnt[a] != cnt[b] ? cnt[a] > cnt[b] : a < b), rồi append(cnt[c], c).',
          ],
          solution: `string frequencySort(const string& s) {
    int cnt[256] = {};
    for (unsigned char c : s) cnt[c]++;
    vector<unsigned char> chars;
    for (int c = 0; c < 256; ++c) {
        if (cnt[c] > 0) chars.push_back(static_cast<unsigned char>(c));
    }
    sort(chars.begin(), chars.end(), [&](unsigned char a, unsigned char b) {
        if (cnt[a] != cnt[b]) return cnt[a] > cnt[b];
        return a < b;
    });
    string out;
    out.reserve(s.size());
    for (unsigned char c : chars) out.append(cnt[c], static_cast<char>(c));
    return out;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Vì sao không được viết `return a <= b;` trong comparator của `std::sort`?',
          options: [
            'Vi phạm strict weak ordering (`cmp(x, x)` phải luôn `false`), có thể gây truy cập ngoài mảng hoặc crash',
            '`std::sort` chỉ nhận kiểu trả về `int`, không nhận `bool`',
            'Sẽ sắp xếp theo thứ tự giảm dần thay vì tăng dần',
            'Không biên dịch được trong C++17',
          ],
          answer: 0,
          explain: 'Quy tắc strict weak ordering đòi hỏi `cmp(x, x) == false` (irreflexivity). Dùng `<=` khiến `std::sort` lặp quá ranh giới trên GCC/libstdc++.',
        },
        {
          q: 'Trong C++, tại sao `res += c;` bên trong vòng lặp `for` nhanh hơn nhiều so với `res = res + c;`?',
          options: [
            '`res += c` nối tại chỗ (amortized O(1)), còn `res + c` tạo bản sao toàn bộ chuỗi mỗi lần (O(n²) tổng cộng)',
            '`res + c` không hỗ trợ nối kiểu `char`',
            '`res += c` chạy trên stack còn `res + c` chạy trên heap',
            'Cả hai đều có độ phức tạp O(n²) như nhau',
          ],
          answer: 0,
          explain: '`res = res + c` cấp phát và chép lại toàn bộ `res` ở mỗi bước lặp, dẫn tới 1 + 2 + … + n = O(n²).',
        },
        {
          q: 'Hàm nào dưới đây tránh copy toàn bộ `vector<int>` khi truyền vào để chỉ đọc?',
          options: [
            '`int sum(const vector<int>& a)`',
            '`int sum(vector<int> a)`',
            '`int sum(vector<int>* const a)` mà không kiểm null',
            '`int sum(vector<int>&& a)`',
          ],
          answer: 0,
          explain: '`const vector<int>& a` truyền tham chiếu hằng: không copy mảng (O(1)), đồng thời chấp nhận cả lvalue lẫn rvalue `{1, 2, 3}`.',
        },
      ],
    },

    // ---------------------------------------------------------------- 1.3
    {
      id: 'c01-l03',
      title: 'unordered_map, unordered_set, map và set',
      minutes: 25,
      prereq: ['c01-l02'],
      concepts: ['unordered_map', 'unordered_set', 'map', 'set', 'count-vs-bracket'],
      goals: [
        'Phân biệt bảng băm (unordered_*, trung bình O(1)) và cây đỏ-đen (map/set, đảm bảo O(log n) có thứ tự)',
        'Tránh bẫy tạo phần tử rác khi tra `mp[k]` mà dùng `mp.find(k)` hoặc `mp.count(k)`',
        'Áp dụng Hash Map / Hash Set hạ thuật toán từ O(n^2) xuống O(n)',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khi cần kiểm tra "đã thấy giá trị x chưa?" hoặc "tần suất của x là bao nhiêu?", thay vì vòng lặp thứ hai (O(n²)), ta dùng bảng băm hoặc cây tìm kiếm:\n- **`unordered_map<K, V>` / `unordered_set<K>`**: trung bình **O(1)** mỗi thao tác, không giữ thứ tự.\n- **`map<K, V>` / `set<K>`**: **O(log n)**, luôn giữ khóa **sắp xếp tăng dần** — dùng khi cần `lower_bound(k)`, phần tử nhỏ/lớn nhất (`*s.begin()`, `*s.rbegin()`), hoặc khóa là `pair<int, int>` (vì `pair` chưa có `std::hash` mặc định!).',
        },
        {
          type: 'compare',
          leftLabel: 'Bẫy mp[k] tạo khóa rác',
          rightLabel: 'Tra cứu chuẩn bằng find()',
          left: `unordered_map<int, int> mp;
if (mp[42] > 0) { ... }
// Dù 42 chưa có, mp[42] VẪN TỰ TẠO khóa 42 = 0!
// Kích thước map tăng và tốn bộ nhớ!`,
          right: `unordered_map<int, int> mp;
auto it = mp.find(42);
if (it != mp.end() && it->second > 0) {
    // Dùng it->second không tạo khóa mới, chỉ tra 1 lần!
}`,
          note: '`mp.find(k)` chỉ băm và tìm **1 lần**, không làm thay đổi kích thước map và dùng được trên `const unordered_map&`.',
        },
        {
          type: 'example',
          title: 'Đếm tần suất và tìm phần tử với unordered_map / set',
          code: `#include <iostream>
#include <set>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

int main() {
    vector<string> words = {"cpp", "algo", "cpp", "stl"};
    unordered_map<string, int> freq;
    for (const string& w : words) freq[w]++;
    set<string> sortedKeys;
    for (const auto& [k, v] : freq) sortedKeys.insert(k);
    for (const string& k : sortedKeys) {
        cout << k << " -> " << freq[k] << '\\n';
    }
    return 0;
}`,
          output: 'algo -> 1\ncpp -> 2\nstl -> 1',
        },
      ],
      exercises: [
        {
          id: 'c01-l03-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra đảo chữ (Valid Anagram)',
          prompt: 'Viết hàm `bool isAnagram(const string& s, const string& t)` trả về `true` nếu `t` là một hoán vị ký tự của `s` (chỉ gồm chữ cái thường `a-z`), ngược lại trả về `false`. Yêu cầu O(n) thời gian, O(1) bộ nhớ.',
          starter: `bool isAnagram(const string& s, const string& t) {
    return false;
}
`,
          tests: [
            { name: 'đảo chữ hợp lệ', expr: 'isAnagram("anagram", "nagaram")', expect: 'true' },
            { name: 'khác chữ', expr: 'isAnagram("rat", "car")', expect: 'false' },
            { name: 'khác độ dài', expr: 'isAnagram("ab", "a")', expect: 'false' },
            { name: 'chuỗi rỗng', expr: 'isAnagram("", "")', expect: 'true', hidden: true },
          ],
          hints: [
            'Nếu s.size() != t.size() thì chắc chắn false.',
            'Dùng mảng int cnt[26] = {}: cộng 1 cho s[i] - \'a\', trừ 1 cho t[i] - \'a\'.',
            'Kiểm tra toàn bộ cnt[0..25] đều bằng 0.',
          ],
          solution: `bool isAnagram(const string& s, const string& t) {
    if (s.size() != t.size()) return false;
    int cnt[26] = {};
    for (size_t i = 0; i < s.size(); ++i) {
        cnt[s[i] - 'a']++;
        cnt[t[i] - 'a']--;
    }
    for (int c : cnt) {
        if (c != 0) return false;
    }
    return true;
}
`,
        },
        {
          id: 'c01-l03-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Two Sum trong O(n)',
          prompt: 'Cho mảng `nums` và số nguyên `target`. Trả về hai chỉ số khác nhau `{i, j}` sao cho `nums[i] + nums[j] == target` (luôn có đúng 1 nghiệm). Viết hàm `vector<int> twoSum(const vector<int>& nums, int target)` với độ phức tạp O(n).',
          starter: `vector<int> twoSum(const vector<int>& nums, int target) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'twoSum({2, 7, 11, 15}, 9)', expect: '{0, 1}', compare: 'unordered' },
            { name: 'ví dụ 2', expr: 'twoSum({3, 2, 4}, 6)', expect: '{1, 2}', compare: 'unordered' },
            { name: 'hai số giống nhau', expr: 'twoSum({3, 3}, 6)', expect: '{0, 1}', compare: 'unordered' },
            { name: 'số âm', expr: 'twoSum({-3, 4, 3, 90}, 0)', expect: '{0, 2}', compare: 'unordered', hidden: true },
          ],
          hints: [
            'Dùng unordered_map<int, int> seen lưu (giá trị -> chỉ số đã duyệt).',
            'Tại i, tính need = target - nums[i], tra auto it = seen.find(need).',
            'Nếu thấy thì trả về {it->second, i}; nếu chưa thấy thì gán seen[nums[i]] = i.',
          ],
          solution: `vector<int> twoSum(const vector<int>& nums, int target) {
    unordered_map<int, int> seen;
    seen.reserve(nums.size());
    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {
        int need = target - nums[i];
        auto it = seen.find(need);
        if (it != seen.end()) return {it->second, i};
        seen[nums[i]] = i;
    }
    return {};
}
`,
        },
        {
          id: 'c01-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Nhóm các từ đảo chữ (Group Anagrams)',
          prompt: 'Cho mảng chuỗi `strs`, hãy nhóm các chuỗi là đảo chữ của nhau vào cùng một nhóm.\nViết hàm `vector<vector<string>> groupAnagrams(const vector<string>& strs)` trả về danh sách các nhóm (thứ tự các nhóm và phần tử trong nhóm bất kỳ).',
          starter: `vector<vector<string>> groupAnagrams(const vector<string>& strs) {
    return {};
}
`,
          tests: [
            {
              name: 'ví dụ chuẩn',
              expr: 'groupAnagrams({"eat","tea","tan","ate","nat","bat"})',
              expect: '{{"bat"},{"nat","tan"},{"ate","eat","tea"}}',
              compare: 'unordered-2d',
            },
            { name: 'chuỗi rỗng', expr: 'groupAnagrams({""})', expect: '{{""}}', compare: 'unordered-2d' },
            { name: 'một từ', expr: 'groupAnagrams({"a"})', expect: '{{"a"}}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Hai chuỗi là đảo chữ khi và chỉ khi sau khi sort các ký tự bên trong, chúng biến thành cùng một chuỗi khóa.',
            'Dùng unordered_map<string, vector<string>> groups; với key = s rồi sort(key.begin(), key.end()).',
            'Đưa move(kv.second) từ map vào kết quả vector<vector<string>>.',
          ],
          solution: `vector<vector<string>> groupAnagrams(const vector<string>& strs) {
    unordered_map<string, vector<string>> groups;
    for (const string& s : strs) {
        string key = s;
        sort(key.begin(), key.end());
        groups[key].push_back(s);
    }
    vector<vector<string>> res;
    res.reserve(groups.size());
    for (auto& kv : groups) res.push_back(move(kv.second));
    return res;
}
`,
        },
        {
          id: 'c01-l03-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Dãy liên tiếp dài nhất (O(n))',
          prompt: 'Cho mảng số nguyên chưa sắp xếp `nums`. Tìm độ dài dãy các số nguyên **liên tiếp** nhau dài nhất (ví dụ `[100, 4, 200, 1, 3, 2]` có dãy `1, 2, 3, 4` dài `4`). Yêu cầu thuật toán **O(n) trung bình** (không sort!).',
          starter: `int longestConsecutive(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'longestConsecutive({100, 4, 200, 1, 3, 2})', expect: '4' },
            { name: 'có trùng lặp', expr: 'longestConsecutive({0, 3, 7, 2, 5, 8, 4, 6, 0, 1})', expect: '9' },
            { name: 'rỗng', expr: 'longestConsecutive({})', expect: '0' },
            { name: 'số âm liên tiếp', expr: 'longestConsecutive({-2, -1, 0, 5})', expect: '3', hidden: true },
          ],
          hints: [
            'Đưa mọi số vào unordered_set<int> s để tra cứu O(1).',
            'Chỉ bắt đầu đếm từ một số x nếu x - 1 KHÔNG nằm trong s (x là điểm khởi đầu của dãy)!',
            'Khi duyệt trên tập s (tránh lặp số trùng trong nums), mỗi phần tử chỉ được đi qua tối đa 2 lần nên tổng thời gian là O(n).',
          ],
          solution: `int longestConsecutive(const vector<int>& nums) {
    unordered_set<int> s(nums.begin(), nums.end());
    int best = 0;
    for (int x : s) {
        if (s.count(x - 1)) continue;
        int cur = x;
        while (s.count(cur + 1)) cur++;
        best = max(best, cur - x + 1);
    }
    return best;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Khi nào nên chọn `std::map` thay vì `std::unordered_map` trong C++?',
          options: [
            'Khi cần duyệt khóa theo thứ tự tăng dần hoặc dùng `lower_bound(k)` tìm khóa gần nhất',
            'Khi muốn tra cứu trung bình O(1) nhanh nhất với khóa là `int`',
            'Khi khóa là `std::string` ngắn',
            'Vì `std::map` luôn tốn ít RAM hơn bảng băm',
          ],
          answer: 0,
          explain: '`std::map` cài bằng cây tìm kiếm nhị phân cân bằng (Red-Black Tree), duy trì thứ tự khóa và hỗ trợ `lower_bound` / `upper_bound` trong O(log n).',
        },
        {
          q: 'Vì sao không viết `unordered_set<pair<int, int>>` trực tiếp trong C++17?',
          options: [
            'Thư viện chuẩn chưa định nghĩa sẵn `std::hash<std::pair<int, int>>` nên lỗi biên dịch',
            '`unordered_set` không hỗ trợ bất kỳ kiểu `struct` hoặc `pair` nào',
            '`pair` không có phép so sánh `==`',
            'Vì `unordered_set` không chứa được 2 phần tử bằng nhau',
          ],
          answer: 0,
          explain: 'Chuẩn C++17 chưa có specialization `std::hash` cho `pair`. Bạn có thể dùng `set<pair<int,int>>` hoặc tự viết struct hash (hoặc nén 2 int thành `long long`).',
        },
        {
          q: 'Trong bài Longest Consecutive Sequence dùng `unordered_set`, điều kiện `if (s.count(x - 1)) continue;` giúp đạt điều gì?',
          options: [
            'Chỉ đếm từ phần tử đầu mỗi dãy liên tiếp, đảm bảo toàn bộ vòng lặp chạy trong O(n) thay vì O(n²)',
            'Loại bỏ các số âm khỏi tập',
            'Giúp tập tự động sắp xếp tăng dần',
            'Tránh lỗi tràn số nguyên',
          ],
          answer: 0,
          explain: 'Nhờ bỏ qua các số không phải đầu dãy, vòng `while` chỉ thăm mỗi phần tử đúng 1 lần trên toàn bộ thuật toán.',
        },
      ],
    },
  ],
  project: {
    id: 'c01-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 1: Top-K phần tử xuất hiện nhiều nhất',
    prompt: 'Cho mảng số nguyên `nums` (n ≤ 10^5) và số nguyên dương `k`.\nHãy viết hàm `vector<int> topKFrequent(const vector<int>& nums, int k)` trả về `k` phần tử xuất hiện nhiều lần nhất trong `nums`. Nếu các phần tử có cùng tần suất, **ưu tiên số nhỏ hơn**; kết quả trả về theo thứ tự ưu tiên từ cao xuống thấp.\n\nVí dụ: `nums = {1, 1, 1, 2, 2, 3}, k = 2` → `{1, 2}`.\n`nums = {4, 4, 2, 2, 3}, k = 2` → `{2, 4}` (vì `2` và `4` cùng tần suất 2, `2 < 4`).\n\nYêu cầu chạy tốt với n = 10^5 (độ phức tạp ≤ O(n log n)).',
    starter: `vector<int> topKFrequent(const vector<int>& nums, int k) {
    // 1. Đếm tần suất bằng unordered_map
    // 2. Gom các (tần suất, giá trị) rồi sắp xếp theo tần suất giảm dần, giá trị tăng dần
    return {};
}
`,
    tests: [
      { name: 'ví dụ 1', expr: 'topKFrequent({1, 1, 1, 2, 2, 3}, 2)', expect: '{1, 2}' },
      { name: 'cùng tần suất ưu tiên số nhỏ', expr: 'topKFrequent({4, 4, 2, 2, 3}, 2)', expect: '{2, 4}' },
      { name: 'một phần tử', expr: 'topKFrequent({99}, 1)', expect: '{99}' },
      { name: 'test lớn O(n log n)', expr: '[&]{ vector<int> a(50000); for (int i = 0; i < 50000; ++i) a[i] = i % 100; return topKFrequent(a, 3); }()', expect: '{0, 1, 2}', hidden: true },
    ],
    hints: [
      'Dùng unordered_map<int, int> cnt để đếm số lần xuất hiện mỗi phần tử trong O(n).',
      'Đưa các cặp {val, freq} vào vector<pair<int, int>> rồi sort với comparator: nếu a.second != b.second trả về a.second > b.second; ngược lại trả về a.first < b.first.',
      'Lấy k phần tử đầu tiên (hoặc min(k, (int)items.size())) đưa vào vector<int> kết quả.',
    ],
    solution: `vector<int> topKFrequent(const vector<int>& nums, int k) {
    unordered_map<int, int> cnt;
    cnt.reserve(nums.size());
    for (int x : nums) cnt[x]++;
    vector<pair<int, int>> items;
    items.reserve(cnt.size());
    for (const auto& kv : cnt) items.push_back(kv);
    sort(items.begin(), items.end(), [](const pair<int, int>& a, const pair<int, int>& b) {
        if (a.second != b.second) return a.second > b.second;
        return a.first < b.first;
    });
    vector<int> res;
    int take = min(k, static_cast<int>(items.size()));
    res.reserve(take);
    for (int i = 0; i < take; ++i) res.push_back(items[i].first);
    return res;
}
`,
  },
};
