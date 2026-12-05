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
        {
          id: 'c01-l01-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Tổng đoạn số nguyên [l, r] không tràn số',
          prompt: 'Cho hai số nguyên `l` và `r` (`0 ≤ l ≤ r ≤ 10^9`). Tính tổng mọi số nguyên liên tiếp từ `l` đến `r` trong **O(1)** thời gian mà không bị tràn số `int`.\nViết hàm `long long rangeArithSum(long long l, long long r)`.',
          starter: `long long rangeArithSum(long long l, long long r) {
    return 0;
}
`,
          tests: [
            { name: 'đoạn nhỏ', expr: 'rangeArithSum(1, 5)', expect: '15LL' },
            { name: 'một số duy nhất', expr: 'rangeArithSum(7, 7)', expect: '7LL' },
            { name: 'số lớn vượt int', expr: 'rangeArithSum(100000, 200000)', expect: '15000150000LL' },
            { name: 'từ 0 tới 10^9', expr: 'rangeArithSum(0, 1000000000)', expect: '500000000500000000LL', hidden: true },
          ],
          hints: [
            'Số phần tử trong đoạn [l, r] là cnt = r - l + 1.',
            'Tổng bằng (l + r) * cnt / 2 — nhớ dùng long long toàn bộ để không bị tràn.',
            'Mẹo chia 2 trước khi nhân để giảm nguy cơ tràn 64-bit: nếu cnt chẵn thì (cnt / 2) * (l + r), ngược lại cnt * ((l + r) / 2).',
          ],
          solution: `long long rangeArithSum(long long l, long long r) {
    long long cnt = r - l + 1;
    long long s = l + r;
    if (cnt % 2 == 0) return (cnt / 2) * s;
    return cnt * (s / 2);
}
`,
        },
        {
          id: 'c01-l01-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Đếm bội số của k trong đoạn [l, r] trong O(1)',
          prompt: 'Cho `0 ≤ l ≤ r ≤ 10^15` và `k ≥ 1`. Đếm số lượng số nguyên trong đoạn `[l, r]` chia hết cho `k` với **O(1)** thời gian (không được chạy vòng `for`).\nViết hàm `long long countMultiples(long long l, long long r, long long k)`.',
          starter: `long long countMultiples(long long l, long long r, long long k) {
    return 0;
}
`,
          tests: [
            { name: 'tính cả biên 0', expr: 'countMultiples(0, 10, 3)', expect: '4LL' },
            { name: 'đoạn dương thường', expr: 'countMultiples(6, 15, 3)', expect: '4LL' },
            { name: 'không có bội số', expr: 'countMultiples(7, 8, 5)', expect: '0LL' },
            { name: 'giới hạn lớn 10^15', expr: 'countMultiples(1000000000000LL, 1000000000000000LL, 1000000LL)', expect: '999000001LL', hidden: true },
          ],
          hints: [
            'Số bội không âm của k trong [0, x] là (x / k) + 1.',
            'Với [l, r], áp dụng hiệu hai đầu: f(r) - (l > 0 ? f(l - 1) : 0).',
            'Nhớ 0 chia hết cho mọi k >= 1 nên nếu l == 0 thì kết quả phải tính cả số 0.',
          ],
          solution: `long long countMultiples(long long l, long long r, long long k) {
    long long upR = r / k + 1;
    long long upL = l > 0 ? ((l - 1) / k + 1) : 0;
    return upR - upL;
}
`,
        },
        {
          id: 'c01-l01-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tích lớn nhất của 3 số (chú ý số âm & long long)',
          prompt: 'Cho mảng số nguyên `nums` có ít nhất 3 phần tử (giá trị có thể âm, đến ±10^5). Tìm tích lớn nhất có thể tạo từ đúng **3 phần tử** ở 3 vị trí khác nhau.\nViết hàm `long long maxProductOfThree(const vector<int>& nums)`.',
          starter: `long long maxProductOfThree(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: '3 số dương', expr: 'maxProductOfThree({1, 2, 3, 4})', expect: '24LL' },
            { name: 'hai số âm lớn nhân số dương', expr: 'maxProductOfThree({-100, -90, 1, 2, 50})', expect: '450000LL' },
            { name: 'toàn số âm', expr: 'maxProductOfThree({-1, -2, -3, -4})', expect: '-6LL' },
            { name: 'tràn int nếu không ép 1LL', expr: 'maxProductOfThree({100000, 100000, 100000, -1})', expect: '1000000000000000LL', hidden: true },
          ],
          hints: [
            'Chỉ có 2 ứng viên tiềm năng: tích 3 số lớn nhất, hoặc tích 2 số nhỏ nhất (âm sâu) nhân số lớn nhất!',
            'Có thể duyệt 1 lần theo O(n) giữ top 3 max và top 2 min (hoặc sort với O(n log n)).',
            'Nhớ ép kiểu 1LL trước khi nhân 3 phần tử int.',
          ],
          solution: `long long maxProductOfThree(const vector<int>& nums) {
    long long max1 = LLONG_MIN, max2 = LLONG_MIN, max3 = LLONG_MIN;
    long long min1 = LLONG_MAX, min2 = LLONG_MAX;
    for (int x : nums) {
        if (x > max1) { max3 = max2; max2 = max1; max1 = x; }
        else if (x > max2) { max3 = max2; max2 = x; }
        else if (x > max3) { max3 = x; }
        if (x < min1) { min2 = min1; min1 = x; }
        else if (x < min2) { min2 = x; }
    }
    return max(max1 * max2 * max3, min1 * min2 * max1);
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
        {
          id: 'c01-l02-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Sắp xếp danh sách cặp {điểm, tên} nhiều tiêu chí',
          prompt: 'Cho mảng `students` gồm các cặp `{score, name}`. Hãy sắp xếp sinh viên theo **điểm giảm dần**; nếu điểm bằng nhau thì sắp theo **tên tăng dần (thứ tự từ điển)**, rồi trả về danh sách tên sau khi sắp.\nViết hàm `vector<string> sortStudents(vector<pair<int, string>> students)`.',
          starter: `vector<string> sortStudents(vector<pair<int, string>> students) {
    return {};
}
`,
          tests: [
            { name: 'điểm khác và điểm hòa', expr: 'sortStudents({{85, "Binh"}, {95, "An"}, {85, "Anh"}})', expect: '{"An", "Anh", "Binh"}' },
            { name: 'cùng điểm hoàn toàn', expr: 'sortStudents({{70, "Zoe"}, {70, "Amy"}})', expect: '{"Amy", "Zoe"}' },
            { name: 'mảng rỗng', expr: 'sortStudents({})', expect: '{}', hidden: true },
          ],
          hints: [
            'Truyền lambda nhận const auto& a, const auto& b vào std::sort.',
            'Nếu a.first != b.first thì trả về a.first > b.first (điểm cao hơn đứng trước).',
            'Ngược lại trả về a.second < b.second (tên nhỏ hơn theo ASCII đứng trước).',
          ],
          solution: `vector<string> sortStudents(vector<pair<int, string>> students) {
    sort(students.begin(), students.end(), [](const auto& a, const auto& b) {
        if (a.first != b.first) return a.first > b.first;
        return a.second < b.second;
    });
    vector<string> names;
    names.reserve(students.size());
    for (const auto& st : students) names.push_back(st.second);
    return names;
}
`,
        },
        {
          id: 'c01-l02-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa số chẵn bằng mẫu erase-remove',
          prompt: 'Cho mảng số nguyên `nums`. Hãy loại bỏ toàn bộ số **chẵn** (giữ nguyên thứ tự các số lẻ, chú ý số âm lẻ như `-3` vẫn giữ) và trả về mảng chỉ còn số lẻ bằng O(n) thời gian.\nViết hàm `vector<int> keepOdds(vector<int> nums)`.',
          starter: `vector<int> keepOdds(vector<int> nums) {
    return {};
}
`,
          tests: [
            { name: 'hỗn hợp chẵn lẻ', expr: 'keepOdds({1, 2, 3, 4, 5, 6})', expect: '{1, 3, 5}' },
            { name: 'có số âm và số 0', expr: 'keepOdds({-3, -2, 0, -1, 4})', expect: '{-3, -1}' },
            { name: 'toàn số chẵn', expr: 'keepOdds({2, 4, 8})', expect: '{}', hidden: true },
          ],
          hints: [
            'Nhớ phép chia lấy dư trên số âm trong C++: (-3) % 2 == -1 != 0, nên hãy kiểm tra x % 2 == 0 để nhận biết số chẵn!',
            'Dùng std::remove_if đẩy số chẵn ra cuối, rồi nums.erase(it, nums.end()) để xóa gọn.',
            'Hoặc tạo vector out dùng push_back với const& — nhưng luyện remove_if + erase rất đáng nhớ trong C++.',
          ],
          solution: `vector<int> keepOdds(vector<int> nums) {
    nums.erase(
        remove_if(nums.begin(), nums.end(), [](int x) { return x % 2 == 0; }),
        nums.end()
    );
    return nums;
}
`,
        },
        {
          id: 'c01-l02-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Sắp xếp tương đối theo mảng mẫu (Relative Sort)',
          prompt: 'Cho hai mảng `arr1` và `arr2` (các phần tử của `arr2` đôi một phân biệt và đều có trong `arr1`). Sắp xếp `arr1` sao cho thứ tự tương đối của các phần tử có mặt trong `arr2` khớp với thứ tự trong `arr2`; các phần tử không nằm trong `arr2` xếp ở cuối theo **thứ tự tăng dần**.\nViết hàm `vector<int> relativeSortArray(vector<int> arr1, const vector<int>& arr2)`.',
          starter: `vector<int> relativeSortArray(vector<int> arr1, const vector<int>& arr2) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'relativeSortArray({2, 3, 1, 3, 2, 4, 6, 7, 9, 2, 19}, {2, 1, 4, 3, 9, 6})', expect: '{2, 2, 2, 1, 4, 3, 3, 9, 6, 7, 19}' },
            { name: 'có số ngoài arr2', expr: 'relativeSortArray({28, 6, 22, 8, 44, 17}, {22, 28, 8, 6})', expect: '{22, 28, 8, 6, 17, 44}' },
            { name: 'mảng 1 phần tử', expr: 'relativeSortArray({5}, {5})', expect: '{5}', hidden: true },
          ],
          hints: [
            'Lưu bảng thứ tự rank[x] = vị trí xuất hiện của x trong arr2.',
            'Trong comparator của std::sort(arr1): nếu cả hai có rank thì so sánh rank[a] < rank[b].',
            'Nếu chỉ một số có rank thì nó đứng trước; nếu cả hai đều không nằm trong arr2 thì so sánh a < b.',
          ],
          solution: `vector<int> relativeSortArray(vector<int> arr1, const vector<int>& arr2) {
    unordered_map<int, int> rank;
    for (int i = 0; i < static_cast<int>(arr2.size()); ++i) rank[arr2[i]] = i;
    sort(arr1.begin(), arr1.end(), [&](int a, int b) {
        auto ia = rank.find(a), ib = rank.find(b);
        if (ia != rank.end() && ib != rank.end()) return ia->second < ib->second;
        if (ia != rank.end()) return true;
        if (ib != rank.end()) return false;
        return a < b;
    });
    return arr1;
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
      title: 'unordered_map & unordered_set (Bảng băm O(1))',
      minutes: 25,
      prereq: ['c01-l02'],
      concepts: ['unordered_map', 'unordered_set', 'hashing', 'count-vs-bracket'],
      goals: [
        'Sử dụng `unordered_map` và `unordered_set` để tra cứu, đếm tần suất và khử trùng trong O(1) trung bình',
        'Tránh bẫy `mp[k]` tự tạo khóa rác — luôn dùng `mp.find(k)` hoặc `count(k)` khi chỉ đọc',
        'Biết cách dùng tập hợp cho giao/hiệu, phát hiện chu trình và kiểm tra trùng theo cửa sổ chỉ số',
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
        {
          id: 'c01-l03-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Giao hai mảng không trùng lặp (Set Intersection)',
          prompt: 'Cho hai mảng số nguyên `a` và `b`. Trả về mảng gồm các giá trị xuất hiện ở **cả hai mảng**, mỗi giá trị chỉ xuất hiện **đúng 1 lần** (không quan trọng thứ tự).\nViết hàm `vector<int> arrayIntersection(const vector<int>& a, const vector<int>& b)` trong O(|a| + |b|).',
          starter: `vector<int> arrayIntersection(const vector<int>& a, const vector<int>& b) {
    return {};
}
`,
          tests: [
            { name: 'có nhiều trùng lặp', expr: 'arrayIntersection({1, 2, 2, 1}, {2, 2})', expect: '{2}', compare: 'unordered' },
            { name: 'nhiều phần tử chung', expr: 'arrayIntersection({4, 9, 5}, {9, 4, 9, 8, 4})', expect: '{9, 4}', compare: 'unordered' },
            { name: 'không giao nhau', expr: 'arrayIntersection({1, 3, 5}, {2, 4})', expect: '{}', compare: 'unordered', hidden: true },
          ],
          hints: [
            'Đưa mọi phần tử của a vào unordered_set<int> s(a.begin(), a.end()).',
            'Duyệt từng x trong b: nếu s.count(x) thì đẩy x vào kết quả rồi gọi s.erase(x)!',
            'Gọi s.erase(x) giúp tránh thêm x nhiều lần mà không cần thêm set thứ hai.',
          ],
          solution: `vector<int> arrayIntersection(const vector<int>& a, const vector<int>& b) {
    unordered_set<int> s(a.begin(), a.end());
    vector<int> res;
    for (int x : b) {
        if (s.erase(x) > 0) res.push_back(x);
    }
    return res;
}
`,
        },
        {
          id: 'c01-l03-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Hiệu đối xứng của hai tập hợp (Symmetric Difference)',
          prompt: 'Cho hai mảng `a` và `b`. Trả về danh sách các giá trị phân biệt chỉ xuất hiện ở **một trong hai** mảng (tức thuộc `a \\ b` hoặc `b \\ a`, không thuộc phần giao; không cần đúng thứ tự).\nViết hàm `vector<int> symmetricDiff(const vector<int>& a, const vector<int>& b)`.',
          starter: `vector<int> symmetricDiff(const vector<int>& a, const vector<int>& b) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'symmetricDiff({1, 2, 2, 3}, {2, 3, 4})', expect: '{1, 4}', compare: 'unordered' },
            { name: 'hai mảng rời nhau', expr: 'symmetricDiff({1, 1}, {2})', expect: '{1, 2}', compare: 'unordered' },
            { name: 'hai tập giống hệt nhau', expr: 'symmetricDiff({5, 6}, {6, 5, 5})', expect: '{}', compare: 'unordered', hidden: true },
          ],
          hints: [
            'Tạo unordered_set<int> sa(a.begin(), a.end()) và sb(b.begin(), b.end()).',
            'Duyệt x trong sa: nếu !sb.count(x) thì thêm vào res.',
            'Duyệt y trong sb: nếu !sa.count(y) thì thêm vào res.',
          ],
          solution: `vector<int> symmetricDiff(const vector<int>& a, const vector<int>& b) {
    unordered_set<int> sa(a.begin(), a.end()), sb(b.begin(), b.end());
    vector<int> res;
    for (int x : sa) if (!sb.count(x)) res.push_back(x);
    for (int y : sb) if (!sa.count(y)) res.push_back(y);
    return res;
}
`,
        },
        {
          id: 'c01-l03-e7',
          difficulty: 'easy',
          level: 1,
          title: 'Số hạnh phúc — phát hiện chu trình bằng Set',
          prompt: 'Một số nguyên dương `n` là **số hạnh phúc** nếu khi lặp đi lặp lại việc thay `n` bằng tổng bình phương các chữ số của nó, cuối cùng ta đi tới `1` (còn nếu rơi vào vòng lặp vô tận không chứa `1` thì không phải).\nViết hàm `bool isHappyNumber(int n)` sử dụng `unordered_set<int>` để nhớ các trạng thái đã gặp.',
          starter: `bool isHappyNumber(int n) {
    return false;
}
`,
          tests: [
            { name: '19 là số hạnh phúc', expr: 'isHappyNumber(19)', expect: 'true' },
            { name: '2 lặp vô tận (4 -> 16 -> ... -> 4)', expr: 'isHappyNumber(2)', expect: 'false' },
            { name: 'số 1', expr: 'isHappyNumber(1)', expect: 'true', hidden: true },
          ],
          hints: [
            'Viết hàm phụ nextSum(x) cộng bình phương từng chữ số d = x % 10.',
            'Dùng unordered_set<int> seen; khi n != 1 && !seen.count(n): seen.insert(n); n = nextSum(n);',
            'Thoát vòng lặp thì trả về n == 1.',
          ],
          solution: `bool isHappyNumber(int n) {
    auto nextSum = [](int x) {
        int s = 0;
        while (x > 0) {
            int d = x % 10;
            s += d * d;
            x /= 10;
        }
        return s;
    };
    unordered_set<int> seen;
    while (n != 1 && !seen.count(n)) {
        seen.insert(n);
        n = nextSum(n);
    }
    return n == 1;
}
`,
        },
        {
          id: 'c01-l03-e8',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra trùng lặp trong phạm vi chỉ số k (Contains Duplicate II)',
          prompt: 'Cho mảng `nums` và số nguyên `k ≥ 0`. Trả về `true` nếu tồn tại hai chỉ số phân biệt `i, j` sao cho `nums[i] == nums[j]` và `|i - j| ≤ k`.\nViết hàm `bool containsNearbyDuplicate(const vector<int>& nums, int k)` trong O(n).',
          starter: `bool containsNearbyDuplicate(const vector<int>& nums, int k) {
    return false;
}
`,
          tests: [
            { name: 'khoảng cách bằng k', expr: 'containsNearbyDuplicate({1, 2, 3, 1}, 3)', expect: 'true' },
            { name: 'khoảng cách lớn hơn k', expr: 'containsNearbyDuplicate({1, 2, 3, 1, 2, 3}, 2)', expect: 'false' },
            { name: 'k bằng 0', expr: 'containsNearbyDuplicate({1, 1}, 0)', expect: 'false', hidden: true },
          ],
          hints: [
            'Giữ unordered_set<int> win chứa tối đa k phần tử gần nhất đứng trước i.',
            'Nếu !win.insert(nums[i]).second thì nums[i] đã xuất hiện trong phạm vi <= k -> trả true ngay!',
            'Nếu static_cast<int>(win.size()) > k thì xóa nums[i - k] khỏi win.',
          ],
          solution: `bool containsNearbyDuplicate(const vector<int>& nums, int k) {
    if (k <= 0) return false;
    unordered_set<int> win;
    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {
        if (!win.insert(nums[i]).second) return true;
        if (static_cast<int>(win.size()) > k) win.erase(nums[i - k]);
    }
    return false;
}
`,
        },
        {
          id: 'c01-l03-e9',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Hai chuỗi đẳng cấu (Isomorphic Strings)',
          prompt: 'Hai chuỗi `s` và `t` cùng độ dài được gọi là **đẳng cấu** nếu tồn tại phép ánh xạ 1-1 giữa từng ký tự của `s` sang `t` sao cho mọi lần xuất hiện của một ký tự đổi giống nhau và không có hai ký tự khác nhau ánh xạ vào cùng một ký tự.\nViết hàm `bool isIsomorphic(const string& s, const string& t)` trong O(n).',
          starter: `bool isIsomorphic(const string& s, const string& t) {
    return false;
}
`,
          tests: [
            { name: 'egg và add', expr: 'isIsomorphic("egg", "add")', expect: 'true' },
            { name: 'foo và bar (một ra hai)', expr: 'isIsomorphic("foo", "bar")', expect: 'false' },
            { name: 'ab và aa (hai vào một)', expr: 'isIsomorphic("ab", "aa")', expect: 'false' },
            { name: 'paper và title', expr: 'isIsomorphic("paper", "title")', expect: 'true', hidden: true },
          ],
          hints: [
            'Ánh xạ 1-1 (song ánh) đòi hỏi phải kiểm tra cả 2 chiều: s[i] -> t[i] VÀ t[i] -> s[i].',
            'Dùng 2 bảng map hoặc 2 mảng 256 phần tử s2t[256], t2s[256] khởi tạo toàn -1.',
            'Nếu s2t[c1] != -1 && s2t[c1] != c2 (hoặc t2s[c2] != -1 && t2s[c2] != c1) thì trả false.',
          ],
          solution: `bool isIsomorphic(const string& s, const string& t) {
    if (s.size() != t.size()) return false;
    array<int, 256> s2t{}, t2s{};
    s2t.fill(-1);
    t2s.fill(-1);
    for (size_t i = 0; i < s.size(); ++i) {
        unsigned char a = static_cast<unsigned char>(s[i]);
        unsigned char b = static_cast<unsigned char>(t[i]);
        if (s2t[a] != -1 && s2t[a] != b) return false;
        if (t2s[b] != -1 && t2s[b] != a) return false;
        s2t[a] = b;
        t2s[b] = a;
    }
    return true;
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

    // ---------------------------------------------------------------- 1.4
    {
      id: 'c01-l04',
      title: 'std::set, std::multiset và std::map (Cây có thứ tự O(log n))',
      minutes: 35,
      prereq: ['c01-l03'],
      concepts: ['set', 'multiset', 'ordered-map', 'lower_bound', 'upper_bound', 'sweep-line'],
      goals: [
        'Khai thác đủ tính chất của std::set: tự động sắp xếp, duy nhất, lấy min/max (*begin(), *rbegin()), tìm kiếm O(log n)',
        'Phân biệt chính xác s.lower_bound(x) (đầu tiên ≥ x) vs s.upper_bound(x) (đầu tiên > x) và lùi iterator (prev) để tìm Floor/Ceiling động',
        'Tránh bẫy std::multiset: ms.erase(x) xóa HẾT bản sao, muốn xóa 1 phần tử phải truyền iterator ms.erase(ms.find(x))',
        'Dùng std::set<pair<int,int>> quản lý khoảng và std::map cho kỹ thuật Sweep Line theo trục tọa độ',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khác với `unordered_set` chỉ trả lời "có hay không", **`std::set`** (và `std::multiset`, `std::map`) cài bằng cây đỏ-đen nên luôn giữ phần tử **đã sắp xếp tăng dần** và hỗ trợ toàn bộ thao tác động trong **O(log n)**:\n- **Duy nhất & có thứ tự**: `s.insert(x).second` báo phần tử vừa thêm có mới hay đã tồn tại; `*s.begin()` luôn là **min**, `*s.rbegin()` luôn là **max**.\n- **Tìm kiếm cận trên / cận dưới (`lower_bound` / `upper_bound`)**: dùng hàm thành viên `s.lower_bound(x)` (tránh gọi `std::lower_bound(s.begin(), s.end(), x)` vì trên iterator hai chiều sẽ bị thoái hóa thành O(n)!).\n  - **Ceiling (nhỏ nhất ≥ x)**: `auto it = s.lower_bound(x);`\n  - **Lớn hơn hẳn (`> x`)**: `auto it = s.upper_bound(x);`\n  - **Floor (lớn nhất ≤ x)**: lấy `auto it = s.upper_bound(x);` — nếu `it != s.begin()` thì phần tử cần tìm là `*prev(it)`!\n- **`std::multiset<T>`**: giống `std::set` nhưng **cho phép phần tử trùng lặp** — cực mạnh khi giữ min/max/trung vị trong cửa sổ trượt hoặc hàng đợi hai đầu.',
        },
        {
          type: 'compare',
          leftLabel: '2 bẫy kinh điển với set / multiset',
          rightLabel: 'Cách viết chuẩn C++17 (O(log n))',
          left: `multiset<int> ms = {5, 5, 8};
ms.erase(5); // BẪY 1: XÓA SẠCH cả hai số 5!

// BẪY 2: std::lower_bound trên set bị O(n)!
auto it = lower_bound(s.begin(), s.end(), x);`,
          right: `multiset<int> ms = {5, 5, 8};
auto hit = ms.find(5);
if (hit != ms.end()) ms.erase(hit); // xóa ĐÚNG 1 số 5

// Gọi hàm thành viên của set -> O(log n)!
auto it = s.lower_bound(x);`,
          note: 'Nhớ kiểm tra `it != ms.end()` trước khi gọi `ms.erase(it)` — xóa `end()` gây Undefined Behavior!',
        },
        {
          type: 'warn',
          md: 'Trong `std::map<int, int>` hay `std::set<int>`, phần tử nhỏ nhất là `*s.begin()` và phần tử lớn nhất là `*s.rbegin()` (`prev(s.end())`). Muốn xóa phần tử lớn nhất khỏi set: `s.erase(prev(s.end()));` (vì `erase` không nhận `reverse_iterator`!).',
        },
        {
          type: 'example',
          title: 'Thực hành set::lower_bound, upper_bound và multiset::erase(it)',
          code: `#include <iostream>
#include <iterator>
#include <set>
using namespace std;

int main() {
    set<int> s = {10, 20, 30, 40};
    auto ceilIt = s.lower_bound(25);  // >= 25 -> 30
    auto floorIt = s.upper_bound(25); // > 25 -> 30, prev -> 20
    cout << "min=" << *s.begin() << " max=" << *s.rbegin() << '\\n';
    cout << "ceil(25)=" << *ceilIt << " floor(25)=" << *prev(floorIt) << '\\n';

    multiset<int> ms = {3, 3, 7, 3};
    ms.erase(ms.find(3)); // chỉ xóa 1 bản sao
    cout << "so luong so 3 con lai=" << ms.count(3) << '\\n';
    return 0;
}`,
          output: 'min=10 max=40\nceil(25)=30 floor(25)=20\nso luong so 3 con lai=2',
        },
      ],
      exercises: [
        {
          id: 'c01-l04-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Khử trùng và sắp xếp tăng dần bằng std::set',
          prompt: 'Cho mảng số nguyên `nums`. Hãy loại bỏ mọi giá trị trùng lặp và trả về mảng các giá trị **sắp xếp tăng dần chặt** bằng `std::set`.\nViết hàm `vector<int> uniqueSorted(const vector<int>& nums)` đạt O(n log n).',
          starter: `vector<int> uniqueSorted(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: 'mảng chưa sắp có trùng', expr: 'uniqueSorted({4, 2, 4, 1, 2, 9})', expect: '{1, 2, 4, 9}' },
            { name: 'có số âm', expr: 'uniqueSorted({-5, 0, -5, -10, 0})', expect: '{-10, -5, 0}' },
            { name: 'mảng rỗng', expr: 'uniqueSorted({})', expect: '{}', hidden: true },
          ],
          hints: [
            'Khởi tạo thẳng set<int> s(nums.begin(), nums.end()).',
            'Vì std::set tự động sắp tăng dần và loại bỏ trùng lặp, ta chỉ việc chép s sang vector.',
            'Viết return vector<int>(s.begin(), s.end()); chỉ mất 2 dòng!',
          ],
          solution: `vector<int> uniqueSorted(const vector<int>& nums) {
    set<int> s(nums.begin(), nums.end());
    return vector<int>(s.begin(), s.end());
}
`,
        },
        {
          id: 'c01-l04-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Phần tử lớn thứ 3 phân biệt bằng *begin() và *rbegin()',
          prompt: 'Cho mảng `nums` không rỗng. Tìm số **lớn thứ 3 phân biệt** trong mảng; nếu mảng có ít hơn 3 giá trị phân biệt thì trả về giá trị **lớn nhất**.\nYêu cầu dùng `std::set<int>` giữ tối đa 3 phần tử (dùng `*s.begin()` và `*s.rbegin()`).\nViết hàm `int thirdDistinctMax(const vector<int>& nums)`.',
          starter: `int thirdDistinctMax(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'đủ 3 giá trị phân biệt', expr: 'thirdDistinctMax({2, 2, 3, 1})', expect: '1' },
            { name: 'ít hơn 3 giá trị phân biệt', expr: 'thirdDistinctMax({1, 2})', expect: '2' },
            { name: 'nhiều phần tử trùng', expr: 'thirdDistinctMax({5, 2, 4, 5, 3, 1})', expect: '3' },
            { name: 'chứa INT_MIN', expr: 'thirdDistinctMax({1, 2, -2147483648})', expect: '-2147483648', hidden: true },
          ],
          hints: [
            'Chèn lần lượt x vào set<int> top3.',
            'Nếu top3.size() > 3 thì xóa phần tử nhỏ nhất: top3.erase(top3.begin());',
            'Sau vòng lặp, nếu top3.size() == 3 thì trả *top3.begin(), ngược lại trả *top3.rbegin().',
          ],
          solution: `int thirdDistinctMax(const vector<int>& nums) {
    set<int> top3;
    for (int x : nums) {
        top3.insert(x);
        if (top3.size() > 3) top3.erase(top3.begin());
    }
    return top3.size() == 3 ? *top3.begin() : *top3.rbegin();
}
`,
        },
        {
          id: 'c01-l04-e3',
          difficulty: 'easy',
          level: 1,
          title: 'Truy vấn Ceiling động bằng set::lower_bound',
          prompt: 'Cho dãy thao tác `ops` gồm các cặp `{op, x}` thực hiện tuần tự trên một `std::set<int>` ban đầu rỗng:\n- `op == 1`: thêm `x` vào tập hợp.\n- `op == 2`: tìm phần tử **nhỏ nhất ≥ x** hiện có trong tập; nếu không tồn tại thì ghi `-1`.\nTrả về mảng các kết quả tương ứng cho mọi thao tác `op == 2`.\nViết hàm `vector<int> dynamicCeiling(const vector<pair<int, int>>& ops)`.',
          starter: `vector<int> dynamicCeiling(const vector<pair<int, int>>& ops) {
    return {};
}
`,
          tests: [
            { name: 'thêm và hỏi xen kẽ', expr: 'dynamicCeiling({{1, 10}, {1, 20}, {2, 15}, {2, 20}, {2, 25}, {1, 30}, {2, 25}})', expect: '{20, 20, -1, 30}' },
            { name: 'hỏi khi tập rỗng', expr: 'dynamicCeiling({{2, 5}, {1, 5}, {2, 5}})', expect: '{-1, 5}' },
            { name: 'chèn trùng lặp', expr: 'dynamicCeiling({{1, 4}, {1, 4}, {2, 1}, {2, 5}})', expect: '{4, -1}', hidden: true },
          ],
          hints: [
            'Dùng set<int> s; khi op == 1 thì s.insert(x).',
            'Khi op == 2 gọi auto it = s.lower_bound(x); (nhớ dùng hàm thành viên của set để đạt O(log n)).',
            'Nếu it == s.end() đẩy -1, ngược lại đẩy *it.',
          ],
          solution: `vector<int> dynamicCeiling(const vector<pair<int, int>>& ops) {
    set<int> s;
    vector<int> ans;
    for (const auto& [op, x] : ops) {
        if (op == 1) {
            s.insert(x);
        } else {
            auto it = s.lower_bound(x);
            ans.push_back(it == s.end() ? -1 : *it);
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c01-l04-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Truy vấn Floor động bằng set::upper_bound và prev',
          prompt: 'Cho dãy thao tác `ops` gồm các cặp `{op, x}` trên một `std::set<int>` ban đầu rỗng:\n- `op == 1`: thêm `x` vào tập.\n- `op == 2`: xóa `x` khỏi tập (nếu có).\n- `op == 3`: tìm phần tử **lớn nhất ≤ x** hiện có trong tập; nếu không có thì ghi `-1`.\nTrả về mảng kết quả của mọi thao tác `op == 3`.\nViết hàm `vector<int> dynamicFloor(const vector<pair<int, int>>& ops)`.',
          starter: `vector<int> dynamicFloor(const vector<pair<int, int>>& ops) {
    return {};
}
`,
          tests: [
            { name: 'thêm, xóa và hỏi floor', expr: 'dynamicFloor({{1, 10}, {1, 20}, {3, 15}, {3, 10}, {3, 5}, {2, 10}, {3, 15}})', expect: '{10, 10, -1, -1}' },
            { name: 'floor sau khi cập nhật', expr: 'dynamicFloor({{1, 5}, {1, 12}, {3, 100}, {2, 12}, {3, 100}})', expect: '{12, 5}' },
            { name: 'tập rỗng', expr: 'dynamicFloor({{3, 10}, {2, 10}})', expect: '{-1}', hidden: true },
          ],
          hints: [
            'Phần tử lớn nhất <= x chính là phần tử đứng NGAY TRƯỚC phần tử đầu tiên > x!',
            'Gọi auto it = s.upper_bound(x); nếu it == s.begin() thì mọi số trong set đều > x -> trả -1.',
            'Ngược lại trả *prev(it)!',
          ],
          solution: `vector<int> dynamicFloor(const vector<pair<int, int>>& ops) {
    set<int> s;
    vector<int> ans;
    for (const auto& [op, x] : ops) {
        if (op == 1) {
            s.insert(x);
        } else if (op == 2) {
            s.erase(x);
        } else {
            auto it = s.upper_bound(x);
            ans.push_back(it == s.begin() ? -1 : *prev(it));
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c01-l04-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa đúng 1 bản sao và truy vấn Max - Min bằng std::multiset',
          prompt: 'Cho dãy thao tác `ops` gồm các cặp `{op, x}` trên một `std::multiset<int>` ban đầu rỗng:\n- `op == 1`: thêm `x` vào `multiset`.\n- `op == 2`: xóa **đúng 1 bản sao** của `x` (nếu có; tuyệt đối không xóa hết mọi bản sao!).\n- `op == 3`: ghi hiệu `max - min` hiện tại (`*ms.rbegin() - *ms.begin()`; nếu `ms` rỗng thì ghi `-1`).\nTrả về danh sách kết quả của các thao tác `op == 3`.\nViết hàm `vector<int> multisetRangeQueries(const vector<pair<int, int>>& ops)`.',
          starter: `vector<int> multisetRangeQueries(const vector<pair<int, int>>& ops) {
    return {};
}
`,
          tests: [
            { name: 'xóa 1 bản sao giữ bản sao còn lại', expr: 'multisetRangeQueries({{1, 5}, {1, 5}, {1, 10}, {2, 5}, {3, 0}, {2, 5}, {3, 0}})', expect: '{5, 0}' },
            { name: 'xóa hết về rỗng', expr: 'multisetRangeQueries({{1, 3}, {2, 3}, {3, 0}, {1, 2}, {1, 8}, {3, 0}})', expect: '{-1, 6}' },
            { name: 'xóa số không tồn tại', expr: 'multisetRangeQueries({{1, 4}, {2, 99}, {3, 0}})', expect: '{0}', hidden: true },
          ],
          hints: [
            'Gọi ms.erase(x) sẽ xóa SẠCH mọi phần tử bằng x!',
            'Phải tìm iterator: auto it = ms.find(x); if (it != ms.end()) ms.erase(it);',
            'Với op == 3, nếu ms.empty() trả -1, ngược lại trả *ms.rbegin() - *ms.begin().',
          ],
          solution: `vector<int> multisetRangeQueries(const vector<pair<int, int>>& ops) {
    multiset<int> ms;
    vector<int> ans;
    for (const auto& [op, x] : ops) {
        if (op == 1) {
            ms.insert(x);
        } else if (op == 2) {
            auto it = ms.find(x);
            if (it != ms.end()) ms.erase(it);
        } else {
            ans.push_back(ms.empty() ? -1 : (*ms.rbegin() - *ms.begin()));
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c01-l04-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Số nhỏ nhất đứng trước nhưng lớn hơn nums[i] (set::upper_bound)',
          prompt: 'Cho mảng số nguyên `nums`. Với mỗi chỉ số `i`, tìm giá trị **nhỏ nhất** trong các phần tử đứng bên trái (`j < i`) sao cho `nums[j] > nums[i]`; nếu không có phần tử nào bên trái lớn hơn `nums[i]` thì ghi `-1`.\nViết hàm `vector<int> closestGreaterLeft(const vector<int>& nums)` đạt O(n log n).',
          starter: `vector<int> closestGreaterLeft(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'closestGreaterLeft({10, 5, 11, 6, 20, 12})', expect: '{-1, 10, -1, 10, -1, 20}' },
            { name: 'tăng dần chặt', expr: 'closestGreaterLeft({1, 2, 3, 4})', expect: '{-1, -1, -1, -1}' },
            { name: 'giảm dần chặt', expr: 'closestGreaterLeft({9, 7, 5})', expect: '{-1, 9, 7}', hidden: true },
          ],
          hints: [
            'Duyệt từ trái sang phải, dùng std::set<int> seen lưu tất cả phần tử đã đi qua.',
            'Tại nums[i], gọi auto it = seen.upper_bound(nums[i]); để tìm giá trị nhỏ nhất > nums[i]!',
            'Nếu it != seen.end() lấy *it (ngược lại -1), rồi mới seen.insert(nums[i]).',
          ],
          solution: `vector<int> closestGreaterLeft(const vector<int>& nums) {
    set<int> seen;
    vector<int> res;
    res.reserve(nums.size());
    for (int x : nums) {
        auto it = seen.upper_bound(x);
        res.push_back(it == seen.end() ? -1 : *it);
        seen.insert(x);
    }
    return res;
}
`,
        },
        {
          id: 'c01-l04-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Đặt lịch phòng họp không chồng lấn bằng std::set (My Calendar I)',
          prompt: 'Cho danh sách yêu cầu đặt lịch `bookings`, mỗi yêu cầu là một khoảng nửa mở `{start, end}` (`start < end`). Hãy xử lý lần lượt từng yêu cầu: nếu khoảng `[start, end)` **không giao** với bất kỳ khoảng nào đã chấp nhận trước đó thì chấp nhận (thêm vào lịch) và ghi `true`, ngược lại từ chối và ghi `false`. (Lưu ý: `{10, 20}` và `{20, 30}` chạm biên KHÔNG tính là trùng).\nViết hàm `vector<bool> bookEvents(const vector<pair<int, int>>& bookings)` đạt O(n log n) bằng `set<pair<int, int>>`.',
          starter: `vector<bool> bookEvents(const vector<pair<int, int>>& bookings) {
    return {};
}
`,
          tests: [
            { name: 'chấp nhận, đụng độ và chạm biên', expr: 'bookEvents({{10, 20}, {15, 25}, {20, 30}})', expect: '{true, false, true}' },
            { name: 'đụng độ khoảng đứng trước', expr: 'bookEvents({{20, 30}, {5, 15}, {10, 25}})', expect: '{true, true, false}' },
            { name: 'chứa lồng bên trong', expr: 'bookEvents({{1, 100}, {10, 20}})', expect: '{true, false}', hidden: true },
          ],
          hints: [
            'Dùng set<pair<int, int>> cal lưu các khoảng {start, end} đã nhận; chúng tự sắp theo start tăng dần.',
            'Với {s, e}, gọi auto it = cal.lower_bound({s, e});.',
            'Kiểm tra giao với khoảng sau (it != cal.end() && it->first < e) và khoảng trước (it != cal.begin() && prev(it)->second > s).',
          ],
          solution: `vector<bool> bookEvents(const vector<pair<int, int>>& bookings) {
    set<pair<int, int>> cal;
    vector<bool> ans;
    ans.reserve(bookings.size());
    for (const auto& [s, e] : bookings) {
        auto it = cal.lower_bound({s, e});
        bool conflict = (it != cal.end() && it->first < e) || (it != cal.begin() && prev(it)->second > s);
        if (conflict) {
            ans.push_back(false);
        } else {
            cal.insert({s, e});
            ans.push_back(true);
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c01-l04-e8',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Cặp gần nhau theo chỉ số và giá trị (Contains Duplicate III)',
          prompt: 'Cho mảng `nums`, `indexDiff ≥ 1` và `valueDiff ≥ 0`. Trả về `true` nếu tồn tại hai chỉ số khác nhau `i, j` thỏa đồng thời `|i - j| ≤ indexDiff` và `|nums[i] - nums[j]| ≤ valueDiff`.\nViết hàm `bool containsNearbyAlmostDuplicate(const vector<int>& nums, int indexDiff, int valueDiff)` dùng `set<long long>` + `lower_bound` đạt O(n log(indexDiff)).',
          starter: `bool containsNearbyAlmostDuplicate(const vector<int>& nums, int indexDiff, int valueDiff) {
    return false;
}
`,
          tests: [
            { name: 'khớp đúng giá trị bằng nhau', expr: 'containsNearbyAlmostDuplicate({1, 2, 3, 1}, 3, 0)', expect: 'true' },
            { name: 'khớp trong biên valueDiff', expr: 'containsNearbyAlmostDuplicate({1, 5, 9, 1, 5, 9}, 2, 3)', expect: 'false' },
            { name: 'cặp lệch trong phạm vi', expr: 'containsNearbyAlmostDuplicate({8, 7, 15, 1, 6, 1, 9, 15}, 1, 3)', expect: 'true' },
            { name: 'biên số lớn tránh tràn int', expr: 'containsNearbyAlmostDuplicate({2147483640, -2147483640}, 1, 5)', expect: 'false', hidden: true },
          ],
          hints: [
            'Duy trì cửa sổ set<long long> win chứa tối đa indexDiff phần tử đứng trước nums[i].',
            'Tìm phần tử đầu tiên >= (long long)nums[i] - valueDiff bằng win.lower_bound(...).',
            'Nếu it != win.end() && *it <= (long long)nums[i] + valueDiff thì trả true ngay!',
          ],
          solution: `bool containsNearbyAlmostDuplicate(const vector<int>& nums, int indexDiff, int valueDiff) {
    if (indexDiff <= 0 || valueDiff < 0) return false;
    set<long long> win;
    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {
        long long x = nums[i];
        auto it = win.lower_bound(x - valueDiff);
        if (it != win.end() && *it <= x + valueDiff) return true;
        win.insert(x);
        if (static_cast<int>(win.size()) > indexDiff) {
            win.erase(static_cast<long long>(nums[i - indexDiff]));
        }
    }
    return false;
}
`,
        },
        {
          id: 'c01-l04-e9',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Số phòng họp đồng thời tối đa bằng std::map (Sweep Line)',
          prompt: 'Cho danh sách các cuộc họp `intervals`, mỗi cuộc họp là `{start, end}` (`0 ≤ start < end ≤ 10^9`). Tính số phòng họp tối thiểu cần dùng cùng lúc (hai cuộc họp `{1, 5}` và `{5, 10}` có thể dùng chung 1 phòng).\nVì tọa độ thời gian lên tới `10^9` (không dùng mảng hiệu thông thường được), hãy dùng **`std::map<int, int>`** quét sự kiện tăng dần trong O(n log n).\nViết hàm `int minMeetingRoomsMap(const vector<pair<int, int>>& intervals)`.',
          starter: `int minMeetingRoomsMap(const vector<pair<int, int>>& intervals) {
    return 0;
}
`,
          tests: [
            { name: 'chồng 2 phòng', expr: 'minMeetingRoomsMap({{0, 30}, {5, 10}, {15, 20}})', expect: '2' },
            { name: 'nối tiếp chạm biên', expr: 'minMeetingRoomsMap({{1, 5}, {5, 10}, {10, 12}})', expect: '1' },
            { name: 'tọa độ tới 10^9', expr: 'minMeetingRoomsMap({{1, 1000000000}, {10, 500}, {100, 200}})', expect: '3', hidden: true },
          ],
          hints: [
            'Mỗi cuộc họp {s, e} là hai sự kiện: tại thời điểm s cần thêm +1 phòng (diff[s]++), tại e trả lại -1 phòng (diff[e]--).',
            'Nhờ std::map tự sắp xếp khóa thời gian tăng dần, dù e lên tới 10^9 vẫn lưu gọn!',
            'Duyệt từng [time, delta] trong diff, cộng dồn cur += delta và lấy max.',
          ],
          solution: `int minMeetingRoomsMap(const vector<pair<int, int>>& intervals) {
    map<int, int> diff;
    for (const auto& [s, e] : intervals) {
        diff[s]++;
        diff[e]--;
    }
    int cur = 0, best = 0;
    for (const auto& [t, d] : diff) {
        cur += d;
        best = max(best, cur);
    }
    return best;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Vì sao không nên viết `std::lower_bound(s.begin(), s.end(), x)` khi `s` là `std::set<int>`?',
          options: [
            'Iterator của `std::set` không hỗ trợ nhảy O(1), nên `std::lower_bound` tự do phải bước từng bước mất O(n); phải gọi hàm thành viên `s.lower_bound(x)` mới đạt O(log n)',
            'Biên dịch bị lỗi vì `std::lower_bound` chỉ nhận `vector`',
            'Kết quả trả về bị ngược so với `s.lower_bound(x)`',
            '`std::lower_bound` không nhận phần tử kiểu `int`',
          ],
          answer: 0,
          explain: 'Hàm thành viên `s.lower_bound(x)` đi thẳng theo cây tìm kiếm nhị phân đỏ-đen trong O(log n), còn thuật toán tổng quát `std::lower_bound` phải gọi `std::advance` từng bước trên bidirectional iterator nên thành O(n).',
        },
        {
          q: 'Cho `multiset<int> ms = {4, 4, 4, 9};`. Nếu muốn xóa **đúng một** số `4` khỏi `ms`, lệnh nào đúng?',
          options: [
            '`auto it = ms.find(4); if (it != ms.end()) ms.erase(it);`',
            '`ms.erase(4);`',
            '`ms.pop_back();`',
            '`ms.erase(ms.lower_bound(4), ms.upper_bound(4));`',
          ],
          answer: 0,
          explain: '`ms.erase(4)` (hoặc xóa khoảng `[lower_bound, upper_bound)`) sẽ xóa sạch cả ba số `4`. Truyền iterator tìm được qua `find()` mới xóa đúng 1 phần tử.',
        },
        {
          q: 'Với `std::set<int> s`, làm sao tìm phần tử **lớn nhất ≤ x** trong O(log n)?',
          options: [
            'Gọi `auto it = s.upper_bound(x);` — nếu `it != s.begin()` thì đáp án là `*prev(it)`',
            'Gọi `*s.lower_bound(x)` trực tiếp',
            'Gọi `*prev(s.lower_bound(x))` mà không cần kiểm tra `x` có mặt không',
            'Phải sao chép toàn bộ `s` sang `vector` rồi tìm kiếm nhị phân',
          ],
          answer: 0,
          explain: '`s.upper_bound(x)` trỏ tới phần tử đầu tiên `> x`, nên mọi phần tử trước `it` đều `≤ x` và phần tử lớn nhất trong nhóm đó chính là `prev(it)` (nếu `it != s.begin()`).',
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
