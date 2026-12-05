/* Xưởng Thuật toán C++ · Chương 2: Prefix Sum, Mảng hiệu & Hai con trỏ. */
'use strict';

module.exports = {
  id: 'c02',
  part: 'core',
  no: 2,
  title: 'Prefix Sum, Mảng hiệu & Hai con trỏ',
  summary: 'Tính tổng đoạn trong O(1), giải bài toán dãy con có tổng bằng K, cộng hàng loạt lên đoạn bằng mảng hiệu và làm chủ hai con trỏ cùng chiều / ngược chiều.',
  lessons: [
    // ---------------------------------------------------------------- 2.1
    {
      id: 'c02-l01',
      title: 'Prefix Sum 1D, Prefix Sum + HashMap & Mảng hiệu',
      minutes: 25,
      prereq: ['c01-l03'],
      concepts: ['prefix-sum', 'prefix-hashmap', 'difference-array', 'prefix-product'],
      goals: [
        'Dựng mảng cộng dồn `pref` kích thước `n + 1` (1-indexed) để tính tổng đoạn `[l, r]` trong O(1)',
        'Kết hợp Prefix Sum + `unordered_map` để đếm dãy con có tổng bằng `k` kể cả khi có số âm',
        'Dùng Mảng hiệu (Difference Array) để cộng `val` lên đoạn `[l, r]` trong O(1) mỗi truy vấn',
      ],
      sections: [
        {
          type: 'text',
          md: '**Prefix Sum (`pref` kích thước n+1):**\n- `pref[0] = 0`, `pref[i + 1] = pref[i] + a[i]`.\n- Tổng đoạn [l, r] bằng **`pref[r + 1] - pref[l]`** — không cần `if (l == 0)`!\n\n**Khi có nhiều truy vấn cộng đoạn `[l, r] += val`:** dùng **Mảng hiệu `diff`** dài n+1: chỉ cần `diff[l] += val; diff[r + 1] -= val;`, sau tất cả truy vấn mới cộng dồn `diff` một lần để thu được mảng cuối.',
        },
        {
          type: 'compare',
          leftLabel: 'Vét cạn O(n * q) hoặc O(n^2)',
          rightLabel: 'Prefix Sum + HashMap O(n)',
          left: `int count = 0;
for (int l = 0; l < n; ++l) {
    long long s = 0;
    for (int r = l; r < n; ++r) {
        s += nums[r];
        if (s == k) count++;
    }
}`,
          right: `unordered_map<long long, int> cnt;
cnt[0] = 1; // đoạn bắt đầu từ 0!
long long cur = 0; int ans = 0;
for (int x : nums) {
    cur += x;
    auto it = cnt.find(cur - k);
    if (it != cnt.end()) ans += it->second;
    cnt[cur]++;
}`,
          note: 'Nhớ khởi tạo `cnt[0] = 1` trước vòng lặp, vì nếu bản thân tiền tố `cur == k` thì `cur - k = 0` phải tính là 1 đoạn hợp lệ!',
        },
        {
          type: 'example',
          title: 'Prefix Sum và Mảng hiệu trong C++17',
          code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {3, 1, 4, 1, 5};
    vector<long long> pref(a.size() + 1, 0);
    for (size_t i = 0; i < a.size(); ++i) pref[i + 1] = pref[i] + a[i];
    cout << "Tong [1..3] = " << pref[4] - pref[1] << '\\n';

    vector<long long> diff(6, 0);
    diff[1] += 10; diff[4] -= 10; // cộng 10 vào đoạn [1..3] trên mảng 5 phần tử
    long long run = 0;
    for (int i = 0; i < 5; ++i) {
        run += diff[i];
        cout << run << (i + 1 < 5 ? " " : "\\n");
    }
    return 0;
}`,
          output: 'Tong [1..3] = 6\n0 10 10 10 0',
        },
      ],
      exercises: [
        {
          id: 'c02-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Tổng nhiều đoạn truy vấn',
          prompt: 'Cho mảng `nums` và danh sách truy vấn `queries` gồm các cặp `{l, r}` (0 ≤ l ≤ r < n). Viết hàm `vector<long long> rangeSums(const vector<int>& nums, const vector<pair<int, int>>& queries)` trả về mảng tổng của từng đoạn `[l, r]`. Yêu cầu O(n + q).',
          starter: `vector<long long> rangeSums(const vector<int>& nums, const vector<pair<int, int>>& queries) {
    return {};
}
`,
          tests: [
            { name: 'nhiều truy vấn', expr: 'rangeSums({-2, 0, 3, -5, 2, -1}, {{0, 2}, {2, 5}, {0, 5}})', expect: '{1LL, -1LL, -3LL}' },
            { name: 'một phần tử', expr: 'rangeSums({1000000000, 1000000000}, {{0, 1}, {1, 1}})', expect: '{2000000000LL, 1000000000LL}' },
            { name: 'không có truy vấn', expr: 'rangeSums({1, 2}, {})', expect: '{}', hidden: true },
          ],
          hints: [
            'Tạo vector<long long> pref(nums.size() + 1, 0);',
            'pref[i + 1] = pref[i] + nums[i];',
            'Mỗi cặp [l, r] trả về pref[r + 1] - pref[l].',
          ],
          solution: `vector<long long> rangeSums(const vector<int>& nums, const vector<pair<int, int>>& queries) {
    vector<long long> pref(nums.size() + 1, 0);
    for (size_t i = 0; i < nums.size(); ++i) pref[i + 1] = pref[i] + nums[i];
    vector<long long> out;
    out.reserve(queries.size());
    for (const auto& q : queries) {
        out.push_back(pref[q.second + 1] - pref[q.first]);
    }
    return out;
}
`,
        },
        {
          id: 'c02-l01-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Đếm dãy con có tổng bằng K',
          prompt: 'Cho mảng số nguyên `nums` (có thể chứa số âm và số 0) và số nguyên `k`. Viết hàm `int subarraySum(const vector<int>& nums, int k)` đếm tổng số dãy con **liên tiếp** có tổng bằng `k`. Yêu cầu O(n) thời gian.',
          starter: `int subarraySum(const vector<int>& nums, int k) {
    return 0;
}
`,
          tests: [
            { name: 'toàn số dương', expr: 'subarraySum({1, 1, 1}, 2)', expect: '2' },
            { name: 'có số âm và 0', expr: 'subarraySum({1, -1, 0}, 0)', expect: '3' },
            { name: 'ví dụ 3', expr: 'subarraySum({1, 2, 3}, 3)', expect: '2' },
            { name: 'âm phức tạp', expr: 'subarraySum({3, 4, 7, 2, -3, 1, 4, 2}, 7)', expect: '4', hidden: true },
          ],
          hints: [
            'Dùng Prefix Sum kết hợp unordered_map<long long, int> cnt.',
            'Đừng quên cnt[0] = 1 trước vòng lặp.',
            'Tại mỗi bước: cur += x; tra cnt[cur - k] rồi mới tăng cnt[cur]++.',
          ],
          solution: `int subarraySum(const vector<int>& nums, int k) {
    unordered_map<long long, int> cnt;
    cnt.reserve(nums.size() + 1);
    cnt[0] = 1;
    long long cur = 0;
    int ans = 0;
    for (int x : nums) {
        cur += x;
        auto it = cnt.find(cur - k);
        if (it != cnt.end()) ans += it->second;
        cnt[cur]++;
    }
    return ans;
}
`,
        },
        {
          id: 'c02-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Tích các phần tử trừ chính nó (không chia)',
          prompt: 'Cho mảng `nums` dài n ≥ 2. Viết hàm `vector<int> productExceptSelf(const vector<int>& nums)` trả về mảng `ans` sao cho `ans[i]` bằng tích mọi phần tử trong `nums` trừ `nums[i]`.\n**Cấm dùng phép chia** (vì mảng có thể chứa 0!) và yêu cầu độ phức tạp O(n) thời gian.',
          starter: `vector<int> productExceptSelf(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'productExceptSelf({1, 2, 3, 4})', expect: '{24, 12, 8, 6}' },
            { name: 'có 1 số 0', expr: 'productExceptSelf({-1, 1, 0, -3, 3})', expect: '{0, 0, 9, 0, 0}' },
            { name: 'có 2 số 0', expr: 'productExceptSelf({0, 2, 0})', expect: '{0, 0, 0}', hidden: true },
          ],
          hints: [
            'Tích trừ chính nó ở vị trí i = (tích các số bên trái i) * (tích các số bên phải i).',
            'Lượt 1 từ trái sang phải: gán res[i] = leftProd, rồi leftProd *= nums[i].',
            'Lượt 2 từ phải sang trái: nhân thêm rightProd vào res[i], rồi rightProd *= nums[i]. Bộ nhớ phụ O(1)!',
          ],
          solution: `vector<int> productExceptSelf(const vector<int>& nums) {
    int n = static_cast<int>(nums.size());
    vector<int> res(n, 1);
    int left = 1;
    for (int i = 0; i < n; ++i) {
        res[i] = left;
        left *= nums[i];
    }
    int right = 1;
    for (int i = n - 1; i >= 0; --i) {
        res[i] *= right;
        right *= nums[i];
    }
    return res;
}
`,
        },
        {
          id: 'c02-l01-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Cộng hàng loạt lên đoạn bằng Mảng hiệu',
          prompt: 'Cho số nguyên `n` (mảng ban đầu gồm `n` số 0) và danh sách cập nhật `updates`, mỗi phần tử gồm `{l, r, val}` (cộng `val` vào mọi phần tử từ chỉ số `l` đến `r`, 0 ≤ l ≤ r < n).\nViết hàm `vector<long long> rangeAdditions(int n, const vector<vector<int>>& updates)` chạy trong O(n + q).',
          starter: `vector<long long> rangeAdditions(int n, const vector<vector<int>>& updates) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ cơ bản', expr: 'rangeAdditions(5, {{1, 3, 2}, {2, 4, 3}, {0, 2, -2}})', expect: '{-2LL, 0LL, 3LL, 5LL, 3LL}' },
            { name: 'chạm cuối mảng', expr: 'rangeAdditions(3, {{0, 2, 5}, {2, 2, -1}})', expect: '{5LL, 5LL, 4LL}' },
            { name: 'không cập nhật', expr: 'rangeAdditions(4, {})', expect: '{0LL, 0LL, 0LL, 0LL}', hidden: true },
          ],
          hints: [
            'Tạo mảng diff kích thước n + 1 ban đầu toàn 0.',
            'Với mỗi {l, r, val}: diff[l] += val; diff[r + 1] -= val;',
            'Cộng dồn từ 0 tới n - 1 để ra mảng kết quả dài n.',
          ],
          solution: `vector<long long> rangeAdditions(int n, const vector<vector<int>>& updates) {
    vector<long long> diff(n + 1, 0);
    for (const auto& u : updates) {
        int l = u[0], r = u[1], val = u[2];
        diff[l] += val;
        if (r + 1 < n) diff[r + 1] -= val;
    }
    vector<long long> res(n, 0);
    long long run = 0;
    for (int i = 0; i < n; ++i) {
        run += diff[i];
        res[i] = run;
    }
    return res;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong bài đếm dãy con có tổng bằng `k` bằng Prefix Sum + HashMap, nếu bỏ dòng `cnt[0] = 1;` thì chuyện gì xảy ra?',
          options: [
            'Bỏ sót tất cả các dãy con có tổng bằng `k` bắt đầu ngay từ chỉ số `0`',
            'Lỗi truy cập ngoài vùng bộ nhớ',
            'Chỉ sai khi mảng có số âm',
            'Kết quả luôn bị nhân đôi',
          ],
          answer: 0,
          explain: 'Khi tiền tố `pref[0..i]` có tổng đúng bằng `k`, `cur - k = 0`. Nếu chưa có `cnt[0] = 1`, đoạn `[0..i]` sẽ không được đếm.',
        },
        {
          q: 'Tại sao bài `subarraySum` có số âm thì KHÔNG dùng Sliding Window được mà phải dùng Prefix Sum + HashMap?',
          options: [
            'Khi có số âm, tổng đoạn không còn đơn điệu khi mở rộng hay co cửa sổ, nên không biết khi nào được phép dịch trái',
            'Vì Sliding Window luôn chậm hơn O(n)',
            'Vì Sliding Window không chạy được trên `vector<int>`',
            'Vì số âm gây tràn số khi dùng hai con trỏ',
          ],
          answer: 0,
          explain: 'Sliding Window đòi hỏi tính đơn điệu (mở rộng phải làm tổng tăng, co trái làm tổng giảm). Có số âm là mất tính đơn điệu ngay.',
        },
        {
          q: 'Với Mảng hiệu `diff`, một thao tác cộng `v` cho mọi chỉ số từ `l` đến `r` tốn độ phức tạp bao nhiêu?',
          options: ['O(1)', 'O(r - l + 1)', 'O(log n)', 'O(n)'],
          answer: 0,
          explain: 'Chỉ sửa 2 vị trí `diff[l] += v` và `diff[r + 1] -= v` nên mất O(1).',
        },
      ],
    },

    // ---------------------------------------------------------------- 2.2
    {
      id: 'c02-l02',
      title: 'Hai con trỏ cùng chiều (Fast/Slow) & phân vùng tại chỗ',
      minutes: 25,
      prereq: ['c02-l01'],
      concepts: ['fast-slow-same-dir', 'in-place-partition', 'dutch-national-flag'],
      goals: [
        'Dùng 1 con trỏ ghi (`write`) và 1 con trỏ đọc (`read`) để nén hoặc lọc mảng tại chỗ trong O(1) bộ nhớ phụ',
        'Hiểu và cài đặt chuẩn phân vùng 3 màu (Dutch National Flag) bằng 3 con trỏ `low, mid, high`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khi cần **lọc/xóa/dồn mảng tại chỗ** mà không tạo mảng phụ (O(1) bộ nhớ), dùng mẫu **Con trỏ đọc - Con trỏ ghi** (`read` duyệt qua tất cả, `write` chỉ tiến khi gặp phần tử hợp lệ và gán/đổi chỗ về `nums[write++]`).\n\nMở rộng thành **3 vùng** (phân vùng 3 màu `0, 1, 2`): giữ bất biến `[0..low-1]` toàn `0`, `[low..mid-1]` toàn `1`, `[mid..high]` chưa xét, `[high+1..n-1]` toàn `2`. Chú ý: khi đổi `nums[mid]` với `nums[high]`, **không tăng `mid`**, vì số vừa đổi về từ `high` chưa được kiểm tra!',
        },
        {
          type: 'compare',
          leftLabel: 'Tạo mảng phụ O(n) bộ nhớ',
          rightLabel: 'Hai con trỏ tại chỗ O(1) bộ nhớ',
          left: `vector<int> out;
for (int x : nums) if (x != 0) out.push_back(x);
while (out.size() < nums.size()) out.push_back(0);
nums = out;`,
          right: `int w = 0;
for (int r = 0; r < (int)nums.size(); ++r) {
    if (nums[r] != 0) swap(nums[w++], nums[r]);
}`,
          note: 'Đổi chỗ `swap(nums[w++], nums[r])` vừa dồn các số khác 0 lên đầu giữ đúng thứ tự, vừa tự động đẩy các số 0 ra sau trong đúng 1 vòng lặp!',
        },
        {
          type: 'example',
          title: 'Minh họa phân vùng 3 màu (Sort Colors)',
          code: `#include <iostream>
#include <utility>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {2, 0, 2, 1, 1, 0};
    int low = 0, mid = 0, high = (int)a.size() - 1;
    while (mid <= high) {
        if (a[mid] == 0) swap(a[low++], a[mid++]);
        else if (a[mid] == 1) mid++;
        else swap(a[mid], a[high--]); // không tăng mid!
    }
    for (int x : a) cout << x << " ";
    cout << '\\n';
    return 0;
}`,
          output: '0 0 1 1 2 2',
        },
      ],
      exercises: [
        {
          id: 'c02-l02-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Dồn số 0 về cuối mảng (in-place)',
          prompt: 'Viết hàm `void moveZeroes(vector<int>& nums)` đẩy tất cả các số `0` về cuối mảng **tại chỗ** mà vẫn giữ nguyên thứ tự tương đối của các số khác `0`. Yêu cầu O(n) thời gian, O(1) bộ nhớ.',
          starter: `void moveZeroes(vector<int>& nums) {
    // Sửa trực tiếp trên nums
}
`,
          tests: [
            { name: 'ví dụ 1', expr: '[&]{ vector<int> a = {0, 1, 0, 3, 12}; moveZeroes(a); return a; }()', expect: '{1, 3, 12, 0, 0}' },
            { name: 'chỉ có 0', expr: '[&]{ vector<int> a = {0, 0}; moveZeroes(a); return a; }()', expect: '{0, 0}' },
            { name: 'không có 0', expr: '[&]{ vector<int> a = {1, 2, 3}; moveZeroes(a); return a; }()', expect: '{1, 2, 3}', hidden: true },
          ],
          hints: [
            'Dùng con trỏ w = 0 chỉ vị trí tiếp theo để ghi số khác 0.',
            'Khi r chạy qua mảng và gặp nums[r] != 0, gọi swap(nums[w++], nums[r]).',
            'Không cần vòng lặp thứ 2 điền số 0 nếu dùng swap.',
          ],
          solution: `void moveZeroes(vector<int>& nums) {
    int w = 0;
    for (int r = 0; r < static_cast<int>(nums.size()); ++r) {
        if (nums[r] != 0) swap(nums[w++], nums[r]);
    }
}
`,
        },
        {
          id: 'c02-l02-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa phần tử trùng trong mảng đã sắp xếp',
          prompt: 'Cho mảng đã sắp xếp không giảm `nums`. Viết hàm `int removeDuplicates(vector<int>& nums)` dồn các phần tử **duy nhất** lên đầu mảng tại chỗ theo thứ tự cũ và trả về số lượng phần tử duy nhất `k`. (Chỉ cần `k` phần tử đầu của `nums` đúng.)',
          starter: `int removeDuplicates(vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: '[&]{ vector<int> a = {1, 1, 2}; int k = removeDuplicates(a); return vector<int>(a.begin(), a.begin() + k); }()', expect: '{1, 2}' },
            { name: 'nhiều trùng lặp', expr: '[&]{ vector<int> a = {0, 0, 1, 1, 1, 2, 2, 3, 3, 4}; int k = removeDuplicates(a); return vector<int>(a.begin(), a.begin() + k); }()', expect: '{0, 1, 2, 3, 4}' },
            { name: 'mảng rỗng', expr: '[&]{ vector<int> a = {}; return removeDuplicates(a); }()', expect: '0', hidden: true },
          ],
          hints: [
            'Nếu nums.empty() trả về 0 ngay.',
            'Giữ w = 1 (phần tử đầu luôn giữ). Duyệt r từ 1 tới n - 1: nếu nums[r] != nums[w - 1] thì nums[w++] = nums[r].',
            'Trả về w là độ dài mới.',
          ],
          solution: `int removeDuplicates(vector<int>& nums) {
    if (nums.empty()) return 0;
    int w = 1;
    for (int r = 1; r < static_cast<int>(nums.size()); ++r) {
        if (nums[r] != nums[w - 1]) nums[w++] = nums[r];
    }
    return w;
}
`,
        },
        {
          id: 'c02-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Sắp xếp mảng 3 màu (Dutch National Flag)',
          prompt: 'Cho mảng `nums` chỉ chứa ba giá trị `0`, `1`, `2`. Viết hàm `void sortColors(vector<int>& nums)` sắp xếp tăng dần tại chỗ trong **1 lượt duyệt** (O(n) thời gian, O(1) bộ nhớ), không dùng `std::sort`.',
          starter: `void sortColors(vector<int>& nums) {
    // Dùng 3 con trỏ low, mid, high
}
`,
          tests: [
            { name: 'trộn đủ 3 màu', expr: '[&]{ vector<int> a = {2, 0, 2, 1, 1, 0}; sortColors(a); return a; }()', expect: '{0, 0, 1, 1, 2, 2}' },
            { name: '3 phần tử', expr: '[&]{ vector<int> a = {2, 0, 1}; sortColors(a); return a; }()', expect: '{0, 1, 2}' },
            { name: '1 phần tử', expr: '[&]{ vector<int> a = {1}; sortColors(a); return a; }()', expect: '{1}', hidden: true },
          ],
          hints: [
            'low = 0, mid = 0, high = n - 1, lặp while (mid <= high).',
            'nums[mid] == 0 -> swap(nums[low++], nums[mid++]); nums[mid] == 1 -> mid++;',
            'nums[mid] == 2 -> swap(nums[mid], nums[high--]) và KHÔNG tăng mid.',
          ],
          solution: `void sortColors(vector<int>& nums) {
    int low = 0, mid = 0, high = static_cast<int>(nums.size()) - 1;
    while (mid <= high) {
        if (nums[mid] == 0) swap(nums[low++], nums[mid++]);
        else if (nums[mid] == 1) mid++;
        else swap(nums[mid], nums[high--]);
    }
}
`,
        },
        {
          id: 'c02-l02-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Nén chuỗi ký tự tại chỗ (String Compression)',
          prompt: 'Cho mảng ký tự `chars`. Hãy nén các nhóm ký tự giống nhau liền tiếp: mỗi nhóm ghi ký tự đó rồi theo sau bởi số lần lặp nếu độ dài nhóm ≥ 2 (ví dụ `{"a","a","b","b","c","c","c"}` → `{"a","2","b","2","c","3"}` dài 6). Ghi tại chỗ vào `chars` và trả về độ dài mới `k`.',
          starter: `int compressChars(vector<char>& chars) {
    return 0;
}
`,
          tests: [
            { name: 'nhóm ngắn', expr: '[&]{ vector<char> c = {\'a\',\'a\',\'b\',\'b\',\'c\',\'c\',\'c\'}; int k = compressChars(c); return vector<char>(c.begin(), c.begin() + k); }()', expect: '{\'a\',\'2\',\'b\',\'2\',\'c\',\'3\'}' },
            { name: 'nhóm > 9 ký tự', expr: '[&]{ vector<char> c(12, \'b\'); c.insert(c.begin(), \'a\'); int k = compressChars(c); return vector<char>(c.begin(), c.begin() + k); }()', expect: '{\'a\',\'b\',\'1\',\'2\'}' },
            { name: '1 ký tự', expr: '[&]{ vector<char> c = {\'z\'}; int k = compressChars(c); return vector<char>(c.begin(), c.begin() + k); }()', expect: '{\'z\'}', hidden: true },
          ],
          hints: [
            'Dùng con trỏ r nhảy qua từng nhóm ký tự giống nhau: j = r; while (j < n && chars[j] == chars[r]) j++;',
            'Ghi chars[w++] = chars[r]. Nếu count = j - r > 1 thì chuyển to_string(count) và ghi từng chữ số vào chars[w++].',
            'Cập nhật r = j sau mỗi nhóm.',
          ],
          solution: `int compressChars(vector<char>& chars) {
    int n = static_cast<int>(chars.size());
    int w = 0, r = 0;
    while (r < n) {
        int j = r;
        while (j < n && chars[j] == chars[r]) j++;
        chars[w++] = chars[r];
        int cnt = j - r;
        if (cnt > 1) {
            for (char d : to_string(cnt)) chars[w++] = d;
        }
        r = j;
    }
    return w;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong thuật toán Sort Colors 3 màu (`low, mid, high`), vì sao khi `nums[mid] == 2` ta hoán đổi `nums[mid]` với `nums[high--]` mà KHÔNG tăng `mid`?',
          options: [
            'Vì giá trị vừa đổi từ `nums[high]` về `mid` chưa được kiểm tra (nó có thể là 0, 1 hoặc 2)',
            'Vì muốn giữ vị trí `mid` cố định ở giữa mảng',
            'Vì `nums[high]` luôn là `0`',
            'Nếu tăng `mid` sẽ bị lặp vô hạn',
          ],
          answer: 0,
          explain: 'Các phần tử trước `mid` đã được xử lý sạch, còn phần tử ở `high` là vùng chưa xét nên cần giữ `mid` để kiểm tra giá trị mới nhận về ở lượt tiếp theo.',
        },
        {
          q: 'Độ phức tạp không gian phụ (auxiliary space) của thuật toán `moveZeroes` dùng con trỏ ghi `w` và đọc `r` là gì?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          answer: 0,
          explain: 'Chỉ dùng 2 biến nguyên `w` và `r`, không cấp phát thêm mảng nào.',
        },
        {
          q: 'Trong bài nén chuỗi tại chỗ, có khi nào con trỏ ghi `w` vượt qua con trỏ đọc `r` làm ghi đè dữ liệu chưa đọc không?',
          options: [
            'Không, vì 1 ký tự giữ nguyên (1 ô) còn nhóm ≥ 2 ký tự dài k ghi tối đa 1 + ⌊log10 k⌋ + 1 ≤ k ô',
            'Có thể xảy ra khi k = 10',
            'Có thể xảy ra nếu tất cả ký tự đều giống nhau',
            'Chỉ an toàn khi có mảng phụ',
          ],
          answer: 0,
          explain: 'Với k=1 ghi 1 ô (=1); k=2 ghi 2 ô (≤ 2); k=12 ghi 3 ô (≤ 12), nên `w` luôn ≤ r!',
        },
      ],
    },

    // ---------------------------------------------------------------- 2.3
    {
      id: 'c02-l03',
      title: 'Hai con trỏ ngược chiều (Left/Right) trên mảng & chuỗi',
      minutes: 25,
      prereq: ['c02-l02'],
      concepts: ['left-right-pointers', 'sorted-two-sum', 'container-water', '3sum'],
      goals: [
        'Đặt `l = 0, r = n - 1` tiến vào nhau trên mảng đã sắp xếp hoặc bài toán cực trị hai biên',
        'Hiểu cách bỏ qua phần tử trùng trong **3Sum** để khử trùng bộ ba mà không cần `set`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Mẫu **Hai con trỏ ngược chiều (`l = 0, r = n - 1`)** rất mạnh trong hai tình huống:\n1. **Mảng đã sắp xếp** cần tìm cặp hoặc bộ ba có tổng cho trước (`a[l] + a[r] < target` → tăng `l`, `> target` → giảm `r`).\n2. **Chọn 2 biên để tối ưu diện tích/khoảng cách** (như *Container With Most Water*): luôn dịch bên có chiều cao **thấp hơn** vì giữ lại thanh thấp không bao giờ tạo diện tích lớn hơn khi khoảng rộng co lại!',
        },
        {
          type: 'compare',
          leftLabel: 'Vét cạn 3 vòng lặp O(n^3)',
          rightLabel: 'Sort + Left/Right O(n^2)',
          left: `// Tìm a[i] + a[j] + a[k] == 0
for (int i = 0; i < n; ++i)
  for (int j = i + 1; j < n; ++j)
    for (int k = j + 1; k < n; ++k) ...`,
          right: `sort(a.begin(), a.end());
for (int i = 0; i < n; ++i) {
    if (i > 0 && a[i] == a[i - 1]) continue;
    int l = i + 1, r = n - 1;
    while (l < r) { /* dịch l hoặc r và bỏ trùng */ }
}`,
          note: 'Cắt nhánh cực hay cho **3Sum**: vì mảng đã sort tăng dần, nếu `a[i] > 0` thì ba số đều dương không thể có tổng `0` → `break` ngay!',
        },
        {
          type: 'example',
          title: 'Hai con trỏ kiểm tra Palindrome bỏ qua ký tự đặc biệt',
          code: `#include <cctype>
#include <iostream>
#include <string>
using namespace std;

bool isPal(const string& s) {
    int l = 0, r = (int)s.size() - 1;
    while (l < r) {
        while (l < r && !isalnum((unsigned char)s[l])) l++;
        while (l < r && !isalnum((unsigned char)s[r])) r--;
        if (tolower((unsigned char)s[l]) != tolower((unsigned char)s[r])) return false;
        l++; r--;
    }
    return true;
}

int main() {
    cout << (isPal("A man, a plan, a canal: Panama") ? "true" : "false") << '\\n';
    return 0;
}`,
          output: 'true',
        },
      ],
      exercises: [
        {
          id: 'c02-l03-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra Palindrome chuẩn',
          prompt: 'Viết hàm `bool isPalindromeClean(const string& s)` kiểm tra chuỗi đối xứng sau khi bỏ hết ký tự không phải chữ/số (`isalnum`) và đưa về chữ thường (`tolower`). Yêu cầu O(n) thời gian, O(1) bộ nhớ.',
          starter: `bool isPalindromeClean(const string& s) {
    return false;
}
`,
          tests: [
            { name: 'ví dụ kinh điển', expr: 'isPalindromeClean("A man, a plan, a canal: Panama")', expect: 'true' },
            { name: 'không đối xứng', expr: 'isPalindromeClean("race a car")', expect: 'false' },
            { name: 'chỉ có ký tự đặc biệt', expr: 'isPalindromeClean(".,!")', expect: 'true', hidden: true },
          ],
          hints: [
            'Dùng l = 0, r = (int)s.size() - 1.',
            'Nhớ ép kiểu (unsigned char) trước khi truyền vào isalnum và tolower để tránh UB nếu có ký tự ngoài ASCII.',
            'Dịch l sang phải khi chưa gặp alnum, dịch r sang trái tương tự, rồi so sánh tolower.',
          ],
          solution: `bool isPalindromeClean(const string& s) {
    int l = 0, r = static_cast<int>(s.size()) - 1;
    while (l < r) {
        while (l < r && !isalnum(static_cast<unsigned char>(s[l]))) l++;
        while (l < r && !isalnum(static_cast<unsigned char>(s[r]))) r--;
        if (tolower(static_cast<unsigned char>(s[l])) != tolower(static_cast<unsigned char>(s[r]))) return false;
        l++;
        r--;
    }
    return true;
}
`,
        },
        {
          id: 'c02-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Bể chứa nước lớn nhất (Container With Most Water)',
          prompt: 'Cho mảng `height` gồm n cột thẳng đứng đặt tại vị trí 0, 1, …, n-1. Chọn hai cột i < j để tạo thành bể chứa được nhiều nước nhất: lượng nước = (j - i) × min(height[i], height[j]).\nViết hàm `int maxArea(const vector<int>& height)` trong O(n) thời gian, O(1) bộ nhớ.',
          starter: `int maxArea(const vector<int>& height) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'maxArea({1, 8, 6, 2, 5, 4, 8, 3, 7})', expect: '49' },
            { name: 'hai cột bằng nhau', expr: 'maxArea({1, 1})', expect: '1' },
            { name: 'cột cao ở giữa', expr: 'maxArea({1, 2, 1})', expect: '2', hidden: true },
          ],
          hints: [
            'Đặt l = 0, r = n - 1, best = 0.',
            'Diện tích hiện tại là (r - l) * min(height[l], height[r]).',
            'Luôn thu hẹp phía có cột thấp hơn: if (height[l] < height[r]) l++; else r--;.',
          ],
          solution: `int maxArea(const vector<int>& height) {
    int l = 0, r = static_cast<int>(height.size()) - 1;
    int best = 0;
    while (l < r) {
        int h = min(height[l], height[r]);
        best = max(best, (r - l) * h);
        if (height[l] < height[r]) l++;
        else r--;
    }
    return best;
}
`,
        },
        {
          id: 'c02-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Tổng ba số bằng 0 (3Sum)',
          prompt: 'Cho mảng số nguyên `nums`. Tìm tất cả các bộ ba **phân biệt** `{nums[i], nums[j], nums[k]}` sao cho `i, j, k` đôi một khác nhau và tổng bằng `0`.\nViết hàm `vector<vector<int>> threeSum(vector<int> nums)` trong O(n²) thời gian (kết quả không được chứa bộ ba trùng lặp).',
          starter: `vector<vector<int>> threeSum(vector<int> nums) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'threeSum({-1, 0, 1, 2, -1, -4})', expect: '{{-1, -1, 2}, {-1, 0, 1}}', compare: 'unordered-2d' },
            { name: 'không có nghiệm', expr: 'threeSum({0, 1, 1})', expect: '{}', compare: 'unordered-2d' },
            { name: 'ba số 0', expr: 'threeSum({0, 0, 0, 0})', expect: '{{0, 0, 0}}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Sắp xếp nums tăng dần trước.',
            'Cố định i (bỏ qua nếu i > 0 && nums[i] == nums[i - 1]); nếu nums[i] > 0 có thể break luôn.',
            'Với l = i + 1, r = n - 1: khi tổng == 0, lưu bộ ba rồi l++; r--; và bỏ qua các giá trị trùng liên tiếp của l và r.',
          ],
          solution: `vector<vector<int>> threeSum(vector<int> nums) {
    sort(nums.begin(), nums.end());
    int n = static_cast<int>(nums.size());
    vector<vector<int>> res;
    for (int i = 0; i < n - 2; ++i) {
        if (nums[i] > 0) break;
        if (i > 0 && nums[i] == nums[i - 1]) continue;
        int l = i + 1, r = n - 1;
        while (l < r) {
            long long s = static_cast<long long>(nums[i]) + nums[l] + nums[r];
            if (s < 0) l++;
            else if (s > 0) r--;
            else {
                res.push_back({nums[i], nums[l], nums[r]});
                int vl = nums[l], vr = nums[r];
                while (l < r && nums[l] == vl) l++;
                while (l < r && nums[r] == vr) r--;
            }
        }
    }
    return res;
}
`,
        },
        {
          id: 'c02-l03-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Đếm số cặp có tổng nhỏ hơn target',
          prompt: 'Cho mảng `nums` (n ≤ 10^5) và số nguyên `target`. Đếm số cặp chỉ số (i, j) với i < j sao cho `nums[i] + nums[j] < target`. Viết hàm `long long countPairsLessThan(vector<int> nums, int target)` trong O(n log n).',
          starter: `long long countPairsLessThan(vector<int> nums, int target) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'countPairsLessThan({-1, 1, 2, 3, 1}, 2)', expect: '3LL' },
            { name: 'số âm', expr: 'countPairsLessThan({-6, 2, 5, -2, -7, -1, 3}, -2)', expect: '10LL' },
            { name: 'không cặp nào', expr: 'countPairsLessThan({5, 6, 7}, 5)', expect: '0LL', hidden: true },
          ],
          hints: [
            'Sắp xếp nums tăng dần (vì thứ tự i < j chỉ để đếm mỗi cặp 1 lần, sort không làm đổi tổng).',
            'Đặt l = 0, r = n - 1. Nếu nums[l] + nums[r] < target thì với mọi k từ l + 1..r, cặp (l, k) đều thỏa mãn!',
            'Do đó cộng (r - l) vào ans rồi l++; ngược lại r--.',
          ],
          solution: `long long countPairsLessThan(vector<int> nums, int target) {
    sort(nums.begin(), nums.end());
    int l = 0, r = static_cast<int>(nums.size()) - 1;
    long long ans = 0;
    while (l < r) {
        if (static_cast<long long>(nums[l]) + nums[r] < target) {
            ans += (r - l);
            l++;
        } else {
            r--;
        }
    }
    return ans;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong bài *Container With Most Water*, vì sao khi `height[l] < height[r]` ta luôn tăng `l++` thay vì giảm `r--`?',
          options: [
            'Vì lượng nước bị giới hạn bởi cột thấp `height[l]`; dịch cột cao `r` vào chỉ làm chiều rộng giảm nên diện tích không thể lớn hơn hiện tại',
            'Vì `l` luôn nhỏ hơn `r` nên phải tăng `l`',
            'Vì muốn tìm thanh cao nhất ở nửa phải',
            'Do quy ước bắt buộc từ đề bài',
          ],
          answer: 0,
          explain: 'Với `l` cố định, mọi cột bên trong `k < r` đều có độ rộng nhỏ hơn `(r - l)` và chiều cao ≤ height[l], nên mọi cặp `(l, k)` đều kém hơn `(l, r)`.',
        },
        {
          q: 'Trong C++, tại sao nên truyền `static_cast<unsigned char>(c)` vào `isalnum(c)` hoặc `tolower(c)`?',
          options: [
            'Nếu `char` có dấu và giá trị âm (UTF-8), truyền thẳng vào hàm `<cctype>` gây Undefined Behavior',
            'Hàm `<cctype>` không nhận kiểu `char`',
            'Để biến đổi số nguyên thành chuỗi nhanh hơn',
            'Để không cần `#include <cctype>`',
          ],
          answer: 0,
          explain: 'Theo chuẩn C/C++, đối số của `isalnum`/`tolower` phải biểu diễn được như `unsigned char` hoặc `EOF`.',
        },
        {
          q: 'Trong bài 3Sum, câu lệnh `if (i > 0 && nums[i] == nums[i - 1]) continue;` có tác dụng gì?',
          options: [
            'Bỏ qua giá trị `nums[i]` đã xét ở lượt trước để không sinh lại cùng một bộ ba đáp án',
            'Xóa phần tử trùng khỏi mảng',
            'Tránh chia cho 0',
            'Kiểm tra xem `nums[i]` có phải là số âm không',
          ],
          answer: 0,
          explain: 'Mọi bộ ba bắt đầu bằng giá trị `nums[i - 1]` đã được tìm hết ở lượt `i - 1`, nên bỏ qua `nums[i]` giống nó sẽ giữ kết quả không trùng.',
        },
      ],
    },
  ],
  project: {
    id: 'c02-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 2: Hứng nước mưa (Trapping Rain Water)',
    prompt: 'Cho mảng số nguyên không âm `height` biểu diễn bản đồ độ cao các cột có bề rộng `1`. Hãy tính tổng lượng nước mưa có thể đọng lại giữa các cột sau khi trời mưa.\n\nVí dụ: `height = {0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1}` → `6`.\n\nViết hàm `int trapRainWater(const vector<int>& height)` đạt **O(n) thời gian** và **O(1) bộ nhớ phụ** bằng hai con trỏ `l, r`, `leftMax, rightMax`.',
    starter: `int trapRainWater(const vector<int>& height) {
    // Gợi ý: lượng nước ở vị trí i là min(maxTrái, maxPhải) - height[i]
    // Dùng hai con trỏ l, r và luôn xử lý bên có max nhỏ hơn!
    return 0;
}
`,
    tests: [
      { name: 'ví dụ kinh điển', expr: 'trapRainWater({0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1})', expect: '6' },
      { name: 'hình lòng chảo', expr: 'trapRainWater({4, 2, 0, 3, 2, 5})', expect: '9' },
      { name: 'không đọng nước', expr: 'trapRainWater({1, 2, 3, 4, 3, 2, 1})', expect: '0' },
      { name: 'mảng rỗng hoặc 2 cột', expr: 'trapRainWater({5, 1})', expect: '0', hidden: true },
    ],
    hints: [
      'Đặt l = 0, r = n - 1, leftMax = 0, rightMax = 0.',
      'Nếu height[l] < height[r]: bên trái chắc chắn bị chặn bởi leftMax (vì height[r] > height[l] đã cao hơn mọi cột thấp bên trái, đảm bảo maxPhải >= leftMax khi leftMax <= height[r]).',
      'Cập nhật leftMax = max(leftMax, height[l]); ans += leftMax - height[l]; l++; Tương tự khi height[l] >= height[r].',
    ],
    solution: `int trapRainWater(const vector<int>& height) {
    int l = 0, r = static_cast<int>(height.size()) - 1;
    int leftMax = 0, rightMax = 0, ans = 0;
    while (l < r) {
        if (height[l] < height[r]) {
            leftMax = max(leftMax, height[l]);
            ans += leftMax - height[l];
            l++;
        } else {
            rightMax = max(rightMax, height[r]);
            ans += rightMax - height[r];
            r--;
        }
    }
    return ans;
}
`,
  },
};
