/* Xưởng Thuật toán C++ · Chương 3: Cửa sổ trượt (Sliding Window). */
'use strict';

module.exports = {
  id: 'c03',
  part: 'core',
  no: 3,
  title: 'Cửa sổ trượt (Sliding Window)',
  summary: 'Chuyển vòng lặp lồng nhau O(n*k) hoặc O(n^2) thành một lượt duyệt O(n) bằng cửa sổ kích thước cố định, cửa sổ co giãn hai con trỏ và bảng đếm tần suất ký tự.',
  lessons: [
    // ---------------------------------------------------------------- 3.1
    {
      id: 'c03-l01',
      title: 'Cửa sổ kích thước cố định k',
      minutes: 20,
      prereq: ['c02-l01'],
      concepts: ['fixed-sliding-window', 'window-frequency', 'anagram-window'],
      goals: [
        'Cập nhật trạng thái cửa sổ độ dài `k` trong O(1) mỗi bước: thêm phần tử mới `r`, bỏ phần tử cũ `r - k`',
        'Kết hợp cửa sổ độ dài cố định với mảng tần suất `int[26]` để tìm các đoạn đảo chữ',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khi đề bài cho sẵn độ dài đoạn con cố định **`k`** (như tổng lớn nhất của `k` phần tử liên tiếp, trung bình đoạn độ dài `k`, hoặc tìm hoán vị của chuỗi dài `k`):\n- Đừng cộng lại cả `k` phần tử từ đầu ở mỗi vị trí `i` (O(n · k)).\n- Chỉ cần **cộng phần tử vừa bước vào (`a[r]`)** và **trừ phần tử vừa rời khỏi cửa sổ (`a[r - k]`)** khi `r >= k`!',
        },
        {
          type: 'compare',
          leftLabel: 'Tính lại từng đoạn O(n * k)',
          rightLabel: 'Cửa sổ trượt cố định O(n)',
          left: `long long best = LLONG_MIN;
for (int i = 0; i + k <= n; ++i) {
    long long s = 0;
    for (int j = 0; j < k; ++j) s += a[i + j];
    best = max(best, s);
}`,
          right: `long long cur = 0, best = LLONG_MIN;
for (int r = 0; r < n; ++r) {
    cur += a[r];
    if (r >= k) cur -= a[r - k];
    if (r >= k - 1) best = max(best, cur);
}`,
          note: 'Mẫu `if (r >= k) bỏ r - k; if (r >= k - 1) cập nhật đáp án;` cực kỳ gọn và không bao giờ lệch chỉ số `k`.',
        },
        {
          type: 'example',
          title: 'Tìm tổng cửa sổ độ dài k lớn nhất',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {2, 1, 5, 1, 3, 2};
    int k = 3;
    long long cur = 0, best = 0;
    for (int r = 0; r < (int)a.size(); ++r) {
        cur += a[r];
        if (r >= k) cur -= a[r - k];
        if (r >= k - 1) best = (r == k - 1) ? cur : max(best, cur);
    }
    cout << "Max sum k=3: " << best << '\\n';
    return 0;
}`,
          output: 'Max sum k=3: 9',
        },
      ],
      exercises: [
        {
          id: 'c03-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Tổng lớn nhất của đoạn độ dài k',
          prompt: 'Cho mảng số nguyên `nums` (có thể âm) và số nguyên dương `k` (1 ≤ k ≤ n). Viết hàm `long long maxSumWindow(const vector<int>& nums, int k)` trả về tổng lớn nhất của một đoạn liên tiếp có đúng `k` phần tử.',
          starter: `long long maxSumWindow(const vector<int>& nums, int k) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'maxSumWindow({2, 1, 5, 1, 3, 2}, 3)', expect: '9LL' },
            { name: 'toàn số âm', expr: 'maxSumWindow({-5, -2, -8, -1}, 2)', expect: '-7LL' },
            { name: 'k bằng n', expr: 'maxSumWindow({1000000000, 1000000000}, 2)', expect: '2000000000LL', hidden: true },
          ],
          hints: [
            'Khởi tạo cur = 0 (long long), best = LLONG_MIN.',
            'Mỗi bước r: cur += nums[r]; nếu r >= k thì cur -= nums[r - k].',
            'Nếu r >= k - 1 thì best = max(best, cur).',
          ],
          solution: `long long maxSumWindow(const vector<int>& nums, int k) {
    long long cur = 0, best = LLONG_MIN;
    for (int r = 0; r < static_cast<int>(nums.size()); ++r) {
        cur += nums[r];
        if (r >= k) cur -= nums[r - k];
        if (r >= k - 1) best = max(best, cur);
    }
    return best;
}
`,
        },
        {
          id: 'c03-l01-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Số đoạn độ dài k đạt ngưỡng trung bình',
          prompt: 'Cho mảng `arr`, độ dài `k` và ngưỡng `threshold`. Đếm số đoạn con liên tiếp độ dài `k` có giá trị trung bình **≥ `threshold`**. Viết hàm `int numOfSubarrays(const vector<int>& arr, int k, int threshold)`.',
          starter: `int numOfSubarrays(const vector<int>& arr, int k, int threshold) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'numOfSubarrays({2, 2, 2, 2, 5, 5, 5, 8}, 3, 4)', expect: '3' },
            { name: 'ví dụ 2', expr: 'numOfSubarrays({11, 13, 17, 23, 29, 31, 7, 5, 2, 3}, 3, 5)', expect: '6' },
            { name: 'không đạt', expr: 'numOfSubarrays({1, 2, 3}, 2, 10)', expect: '0', hidden: true },
          ],
          hints: [
            'Trung bình >= threshold tương đương với tổng đoạn >= 1LL * k * threshold (tránh chia số thực!).',
            'Dùng cửa sổ cố định k: cộng arr[r] và trừ arr[r - k] khi r >= k.',
            'Khi r >= k - 1 và cur >= need thì tăng ans lên 1.',
          ],
          solution: `int numOfSubarrays(const vector<int>& arr, int k, int threshold) {
    long long need = 1LL * k * threshold;
    long long cur = 0;
    int ans = 0;
    for (int r = 0; r < static_cast<int>(arr.size()); ++r) {
        cur += arr[r];
        if (r >= k) cur -= arr[r - k];
        if (r >= k - 1 && cur >= need) ans++;
    }
    return ans;
}
`,
        },
        {
          id: 'c03-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm tất cả đoạn đảo chữ (Find All Anagrams)',
          prompt: 'Cho hai chuỗi chữ thường `s` và `p`. Hãy trả về tất cả các chỉ số bắt đầu của những chuỗi con trong `s` là hoán vị (anagram) của `p`.\nViết hàm `vector<int> findAnagrams(const string& s, const string& p)` trong O(|s|) thời gian.',
          starter: `vector<int> findAnagrams(const string& s, const string& p) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'findAnagrams("cbaebabacd", "abc")', expect: '{0, 6}' },
            { name: 'chồng lấn', expr: 'findAnagrams("abab", "ab")', expect: '{0, 1, 2}' },
            { name: 'p dài hơn s', expr: 'findAnagrams("ab", "abc")', expect: '{}', hidden: true },
          ],
          hints: [
            'Nếu p.size() > s.size() trả về {} ngay.',
            'Dùng array<int, 26> need{} và win{}: so sánh win == need mất O(26) = O(1) ở mỗi bước!',
            'Mỗi bước r: win[s[r] - \'a\']++; nếu r >= k thì win[s[r - k] - \'a\']--; nếu r >= k - 1 && win == need thì ghi r - k + 1.',
          ],
          solution: `vector<int> findAnagrams(const string& s, const string& p) {
    int n = static_cast<int>(s.size()), k = static_cast<int>(p.size());
    if (k == 0 || n < k) return {};
    array<int, 26> need{}, win{};
    for (char c : p) need[c - 'a']++;
    vector<int> res;
    for (int r = 0; r < n; ++r) {
        win[s[r] - 'a']++;
        if (r >= k) win[s[r - k] - 'a']--;
        if (r >= k - 1 && win == need) res.push_back(r - k + 1);
    }
    return res;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Khi dùng `std::array<int, 26>` cho bảng tần suất ký tự trong `findAnagrams`, phép so sánh `win == need` tốn bao nhiêu thời gian?',
          options: ['O(1) (so sánh tối đa 26 số nguyên cố định)', 'O(|s|)', 'O(|p| log |p|)', 'O(n²)'],
          answer: 0,
          explain: 'Số lượng chữ cái `a-z` là hằng số 26, nên dù chuỗi dài 10^5, `win == need` chỉ duyệt tối đa 26 phần tử.',
        },
        {
          q: 'Để kiểm tra trung bình cộng k số nguyên ≥ T mà không bị lỗi làm tròn số thực, nên kiểm tra điều kiện nào?',
          options: [
            '`sum >= 1LL * k * T`',
            '`sum / k >= T`',
            '`(double)sum / k == T`',
            '`sum % k >= T`',
          ],
          answer: 0,
          explain: 'Nhân `1LL * k * T` tránh được vừa phép chia làm tròn xuống của số nguyên vừa sai số dấu phẩy động.',
        },
        {
          q: 'Nếu độ dài cửa sổ là `k` và chỉ số biên phải là `r` (0-indexed), thì chỉ số đầu tiên của cửa sổ hiện tại là gì?',
          options: ['`r - k + 1`', '`r - k`', '`r - k - 1`', '`k - r`'],
          answer: 0,
          explain: 'Đoạn `[l..r]` có đúng `r - l + 1 = k` phần tử nên `l = r - k + 1`.',
        },
      ],
    },

    // ---------------------------------------------------------------- 3.2
    {
      id: 'c03-l02',
      title: 'Cửa sổ kích thước linh hoạt (mở phải, co trái)',
      minutes: 25,
      prereq: ['c03-l01'],
      concepts: ['variable-sliding-window', 'shrink-left', 'longest-no-repeat', 'subarray-count'],
      goals: [
        'Nắm chắc 2 mẫu cửa sổ co giãn: tìm đoạn **ngắn nhất thỏa mãn** (co khi ĐẠT) vs tìm đoạn **dài nhất hợp lệ** (co khi VI PHẠM)',
        'Biết cách đếm số đoạn con kết thúc tại `r` bằng `r - l + 1`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Có 2 mẫu kinh điển cho cửa sổ co giãn `l..r`:\n- **Mẫu A (Tìm đoạn NGẮN NHẤT thỏa mãn điều kiện, vd tổng ≥ target):** mở `r`; *trong khi còn thỏa mãn*, cập nhật `minLen = min(minLen, r - l + 1)` rồi thu `l++` để tìm đoạn ngắn hơn.\n- **Mẫu B (Tìm đoạn DÀI NHẤT hợp lệ, vd không quá `k` số 0 / không lặp ký tự):** mở `r`; *trong khi bị vi phạm*, thu `l++` cho tới khi hợp lệ trở lại; rồi mới cập nhật `maxLen = max(maxLen, r - l + 1)` (hoặc cộng `r - l + 1` nếu đếm mọi đoạn con hợp lệ kết thúc tại `r`).',
        },
        {
          type: 'compare',
          leftLabel: 'Mẫu A: Ngắn nhất thỏa mãn',
          rightLabel: 'Mẫu B: Dài nhất / Đếm đoạn hợp lệ',
          left: `int l = 0, best = INT_MAX;
long long sum = 0;
for (int r = 0; r < n; ++r) {
    sum += a[r];
    while (sum >= target) { // co khi ĐẠT
        best = min(best, r - l + 1);
        sum -= a[l++];
    }
}`,
          right: `int l = 0, zeros = 0, best = 0;
for (int r = 0; r < n; ++r) {
    if (a[r] == 0) zeros++;
    while (zeros > k) {     // co khi VI PHẠM
        if (a[l++] == 0) zeros--;
    }
    best = max(best, r - l + 1);
}`,
          note: 'Cả `l` và `r` đều chỉ chạy từ `0` đến `n` không bao giờ lùi, nên dù có `while` lồng trong `for`, độ phức tạp tổng luôn là **O(n)**!',
        },
        {
          type: 'example',
          title: 'Chuỗi con dài nhất không chứa ký tự lặp',
          code: `#include <algorithm>
#include <array>
#include <iostream>
#include <string>
using namespace std;

int longestUnique(const string& s) {
    array<int, 256> last;
    last.fill(-1);
    int l = 0, best = 0;
    for (int r = 0; r < (int)s.size(); ++r) {
        unsigned char c = static_cast<unsigned char>(s[r]);
        if (last[c] >= l) l = last[c] + 1;
        last[c] = r;
        best = max(best, r - l + 1);
    }
    return best;
}

int main() {
    cout << longestUnique("abcabcbb") << " " << longestUnique("pwwkew") << '\\n';
    return 0;
}`,
          output: '3 3',
        },
      ],
      exercises: [
        {
          id: 'c03-l02-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Đoạn con ngắn nhất có tổng >= target',
          prompt: 'Cho mảng số nguyên dương `nums` và số nguyên dương `target`. Tìm độ dài nhỏ nhất của một đoạn con liên tiếp có tổng ≥ target. Nếu không có đoạn nào, trả về `0`.\nViết hàm `int minSubArrayLen(int target, const vector<int>& nums)` trong O(n).',
          starter: `int minSubArrayLen(int target, const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'minSubArrayLen(7, {2, 3, 1, 2, 4, 3})', expect: '2' },
            { name: 'đoạn 1 phần tử', expr: 'minSubArrayLen(4, {1, 4, 4})', expect: '1' },
            { name: 'không đủ tổng', expr: 'minSubArrayLen(11, {1, 1, 1, 1, 1})', expect: '0' },
            { name: 'tổng vừa khít cả mảng', expr: 'minSubArrayLen(15, {1, 2, 3, 4, 5})', expect: '5', hidden: true },
          ],
          hints: [
            'Vì mọi phần tử đều dương, mở rộng sang phải làm tổng tăng, thu trái làm tổng giảm.',
            'Dùng Mẫu A: while (sum >= target) { best = min(best, r - l + 1); sum -= nums[l++]; }',
            'Nếu best == INT_MAX thì trả về 0.',
          ],
          solution: `int minSubArrayLen(int target, const vector<int>& nums) {
    int l = 0, best = INT_MAX;
    long long sum = 0;
    for (int r = 0; r < static_cast<int>(nums.size()); ++r) {
        sum += nums[r];
        while (sum >= target) {
            best = min(best, r - l + 1);
            sum -= nums[l++];
        }
    }
    return best == INT_MAX ? 0 : best;
}
`,
        },
        {
          id: 'c03-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Chuỗi con dài nhất không lặp ký tự',
          prompt: 'Cho chuỗi `s`, tìm độ dài của **chuỗi con liên tiếp** dài nhất không chứa bất kỳ ký tự nào lặp lại.\nViết hàm `int lengthOfLongestSubstring(const string& s)` đạt O(n) thời gian.',
          starter: `int lengthOfLongestSubstring(const string& s) {
    return 0;
}
`,
          tests: [
            { name: 'abcabcbb', expr: 'lengthOfLongestSubstring("abcabcbb")', expect: '3' },
            { name: 'toàn b', expr: 'lengthOfLongestSubstring("bbbbb")', expect: '1' },
            { name: 'pwwkew', expr: 'lengthOfLongestSubstring("pwwkew")', expect: '3' },
            { name: 'chuỗi rỗng và khoảng trắng', expr: 'lengthOfLongestSubstring("a b c a")', expect: '3', hidden: true },
          ],
          hints: [
            'Dùng mảng int last[256] khởi tạo toàn -1 để nhớ vị trí xuất hiện gần nhất của mỗi ký tự.',
            'Khi gặp s[r], nếu last[c] >= l thì nhảy thẳng l = last[c] + 1!',
            'Cập nhật last[c] = r và best = max(best, r - l + 1).',
          ],
          solution: `int lengthOfLongestSubstring(const string& s) {
    array<int, 256> last;
    last.fill(-1);
    int l = 0, best = 0;
    for (int r = 0; r < static_cast<int>(s.size()); ++r) {
        unsigned char c = static_cast<unsigned char>(s[r]);
        if (last[c] >= l) l = last[c] + 1;
        last[c] = r;
        best = max(best, r - l + 1);
    }
    return best;
}
`,
        },
        {
          id: 'c03-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Chuỗi số 1 dài nhất khi được lật tối đa k số 0',
          prompt: 'Cho mảng nhị phân `nums` (chỉ gồm `0` và `1`) và số nguyên `k`. Bạn được phép đổi tối đa `k` số `0` thành `1`. Tìm độ dài dãy số `1` liên tiếp dài nhất có thể thu được.\nViết hàm `int longestOnes(const vector<int>& nums, int k)` trong O(n).',
          starter: `int longestOnes(const vector<int>& nums, int k) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'longestOnes({1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0}, 2)', expect: '6' },
            { name: 'ví dụ 2', expr: 'longestOnes({0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1}, 3)', expect: '10' },
            { name: 'k = 0', expr: 'longestOnes({0, 1, 1, 0, 1}, 0)', expect: '2', hidden: true },
          ],
          hints: [
            'Bài toán quy về: tìm cửa sổ dài nhất chứa tối đa k số 0.',
            'Mỗi bước r: nếu nums[r] == 0 thì tăng zeros. Khi zeros > k, thu l++ (nếu nums[l] == 0 thì giảm zeros).',
            'Cập nhật best = max(best, r - l + 1).',
          ],
          solution: `int longestOnes(const vector<int>& nums, int k) {
    int l = 0, zeros = 0, best = 0;
    for (int r = 0; r < static_cast<int>(nums.size()); ++r) {
        if (nums[r] == 0) zeros++;
        while (zeros > k) {
            if (nums[l] == 0) zeros--;
            l++;
        }
        best = max(best, r - l + 1);
    }
    return best;
}
`,
        },
        {
          id: 'c03-l02-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Đếm số đoạn con có tích nhỏ hơn k',
          prompt: 'Cho mảng các số nguyên dương `nums` và số nguyên `k`. Hãy đếm số lượng đoạn con liên tiếp khác rỗng có tích các phần tử **nhỏ hơn hẳn** `k`.\nViết hàm `int numSubarrayProductLessThanK(const vector<int>& nums, int k)` trong O(n).',
          starter: `int numSubarrayProductLessThanK(const vector<int>& nums, int k) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'numSubarrayProductLessThanK({10, 5, 2, 6}, 100)', expect: '8' },
            { name: 'k <= 1', expr: 'numSubarrayProductLessThanK({1, 2, 3}, 1)', expect: '0' },
            { name: 'toàn số 1', expr: 'numSubarrayProductLessThanK({1, 1, 1}, 2)', expect: '6', hidden: true },
          ],
          hints: [
            'Vì mọi phần tử >= 1, nếu k <= 1 thì không có đoạn nào tích < k (trả 0 ngay!).',
            'Mở rộng r: prod *= nums[r]; while (prod >= k && l <= r) prod /= nums[l++];',
            'Số đoạn hợp lệ kết thúc tại r là (r - l + 1). Cộng vào ans!',
          ],
          solution: `int numSubarrayProductLessThanK(const vector<int>& nums, int k) {
    if (k <= 1) return 0;
    long long prod = 1;
    int l = 0, ans = 0;
    for (int r = 0; r < static_cast<int>(nums.size()); ++r) {
        prod *= nums[r];
        while (prod >= k && l <= r) {
            prod /= nums[l++];
        }
        ans += (r - l + 1);
    }
    return ans;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Khi đoạn `[l..r]` hợp lệ theo điều kiện co giãn (mọi đoạn con của nó cũng hợp lệ), tại sao ta cộng `r - l + 1` vào kết quả đếm?',
          options: [
            'Vì có đúng `r - l + 1` đoạn con kết thúc tại `r`: `[l..r], [l+1..r], ..., [r..r]`, không bị đếm trùng với các bước `r` trước đó',
            'Vì `r - l + 1` là tích các phần tử trong cửa sổ',
            'Vì cần cộng dồn độ dài lớn nhất',
            'Chỉ đúng khi mảng đã sắp xếp',
          ],
          answer: 0,
          explain: 'Phân hoạch mọi đoạn con hợp lệ theo điểm cuối `r` giúp mỗi đoạn được đếm đúng một lần!',
        },
        {
          q: 'Trong bài `lengthOfLongestSubstring`, nếu dùng `if (last[c] >= l) l = last[c] + 1;`, tại sao cần điều kiện `>= l`?',
          options: [
            'Vì nếu lần xuất hiện trước của `c` nằm ngoài (bên trái) cửa sổ hiện tại (`< l`), ta KHÔNG được kéo lùi `l` về sau',
            'Vì `last[c]` có thể lớn hơn `r`',
            'Để xử lý trường hợp `s` rỗng',
            'Vì chỉ số trong C++ bắt đầu từ 1',
          ],
          answer: 0,
          explain: 'Ví dụ `"abba"`: tại `r = 3` (`\'a\'`), `l` đang ở `2` (nhờ cặp `bb`), `last[\'a\'] = 0 < 2`. Không có `>= l` thì `l` tụt về `1` là sai!',
        },
        {
          q: 'Tại sao độ phức tạp thời gian của Sliding Window có vòng `while` bên trong `for` vẫn là O(n)?',
          options: [
            'Con trỏ `l` chỉ tăng từ `0` đến tối đa `n` trong suốt cả chương trình nên tổng số bước `l++` tối đa là `n`',
            'Vì vòng `while` chỉ chạy tối đa 1 lần mỗi bước',
            'Vì compiler tối ưu thành O(1)',
            'Do mảng có kích thước cố định',
          ],
          answer: 0,
          explain: 'Phân tích khấu hao (amortized): `r` chạy n bước, `l` cũng tăng tối đa n bước cộng dồn cho tất cả lượt lặp.',
        },
      ],
    },

    // ---------------------------------------------------------------- 3.3
    {
      id: 'c03-l03',
      title: 'Cửa sổ trượt với bảng tần suất ký tự',
      minutes: 25,
      prereq: ['c03-l02'],
      concepts: ['freq-window', 'max-freq-trick', 'distinct-window'],
      goals: [
        'Duy trì biến `maxFreq` (tần suất ký tự nhiều nhất) trong cửa sổ mà không cần quét lại bảng 26 chữ',
        'Quản lý số loại phần tử khác nhau trong cửa sổ bằng `unordered_map` khi giá trị không cố định trong `a-z`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Với bài **Longest Repeating Character Replacement**: một cửa sổ dài `len = r - l + 1` biến đổi được thành toàn cùng 1 ký tự với tối đa `k` lần thay khi và chỉ khi **`len - maxFreq <= k`** (giữ lại ký tự xuất hiện nhiều nhất, đổi hết các ký tự còn lại).\n\nMẹo hay: ta **không cần giảm `maxFreq`** khi co `l`, vì nếu thu nhỏ cửa sổ mà `maxFreq` giảm đi thì cũng không thể tạo được đáp án lớn hơn `best` đã có!',
        },
        {
          type: 'example',
          title: 'Kiểm tra cửa sổ tối đa 2 loại phần tử',
          code: `#include <algorithm>
#include <iostream>
#include <unordered_map>
#include <vector>
using namespace std;

int main() {
    vector<int> fruits = {1, 2, 3, 2, 2};
    unordered_map<int, int> cnt;
    int l = 0, best = 0;
    for (int r = 0; r < (int)fruits.size(); ++r) {
        cnt[fruits[r]]++;
        while (cnt.size() > 2) {
            if (--cnt[fruits[l]] == 0) cnt.erase(fruits[l]);
            l++;
        }
        best = max(best, r - l + 1);
    }
    cout << "Max fruits = " << best << '\\n';
    return 0;
}`,
          output: 'Max fruits = 4',
        },
        {
          type: 'warn',
          md: '**Cạm bẫy khi xóa khỏi map:** khi giảm tần suất `cnt[key]--` về `0`, PHẢI gọi `cnt.erase(key)` nếu bạn đang dựa vào `cnt.size()` để kiểm tra số loại phần tử trong cửa sổ!',
        },
      ],
      exercises: [
        {
          id: 'c03-l03-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Chuỗi lặp dài nhất sau k lần đổi ký tự',
          prompt: 'Cho chuỗi chữ in hoa `s` (`A-Z`) và số nguyên `k`. Bạn được chọn bất kỳ ký tự nào trong chuỗi và đổi thành ký tự in hoa khác, tối đa `k` lần. Tìm độ dài chuỗi con dài nhất toàn các ký tự giống nhau.\nViết hàm `int characterReplacement(const string& s, int k)` trong O(n).',
          starter: `int characterReplacement(const string& s, int k) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'characterReplacement("ABAB", 2)', expect: '4' },
            { name: 'ví dụ 2', expr: 'characterReplacement("AABABBA", 1)', expect: '4' },
            { name: 'k = 0', expr: 'characterReplacement("AAABBBCC", 0)', expect: '3', hidden: true },
          ],
          hints: [
            'Dùng int cnt[26] = {} và int maxFreq = 0.',
            'Khi thêm s[r]: maxFreq = max(maxFreq, ++cnt[s[r] - \'A\']).',
            'Trong khi (r - l + 1) - maxFreq > k: giảm cnt[s[l] - \'A\']-- và l++; sau đó cập nhật best = max(best, r - l + 1).',
          ],
          solution: `int characterReplacement(const string& s, int k) {
    int cnt[26] = {};
    int l = 0, maxFreq = 0, best = 0;
    for (int r = 0; r < static_cast<int>(s.size()); ++r) {
        maxFreq = max(maxFreq, ++cnt[s[r] - 'A']);
        while ((r - l + 1) - maxFreq > k) {
            cnt[s[l] - 'A']--;
            l++;
        }
        best = max(best, r - l + 1);
    }
    return best;
}
`,
        },
        {
          id: 'c03-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Kiểm tra hoán vị trong chuỗi (Permutation in String)',
          prompt: 'Cho hai chuỗi chữ thường `s1` và `s2`. Trả về `true` nếu `s2` chứa một **hoán vị (permutation)** của `s1` làm chuỗi con liên tiếp.\nViết hàm `bool checkInclusion(const string& s1, const string& s2)` trong O(|s2|).',
          starter: `bool checkInclusion(const string& s1, const string& s2) {
    return false;
}
`,
          tests: [
            { name: 'có chứa hoán vị', expr: 'checkInclusion("ab", "eidbaooo")', expect: 'true' },
            { name: 'không liên tiếp', expr: 'checkInclusion("ab", "eidboaoo")', expect: 'false' },
            { name: 's1 dài hơn s2', expr: 'checkInclusion("abcd", "abc")', expect: 'false', hidden: true },
          ],
          hints: [
            'Bài này chính là tìm xem có tồn tại cửa sổ độ dài k = s1.size() trong s2 có bảng tần suất bằng bảng tần suất của s1 hay không.',
            'Nếu s1.size() > s2.size() trả false.',
            'Dùng array<int, 26> need{}, win{} và trả true ngay khi win == need.',
          ],
          solution: `bool checkInclusion(const string& s1, const string& s2) {
    int k = static_cast<int>(s1.size()), n = static_cast<int>(s2.size());
    if (k > n) return false;
    array<int, 26> need{}, win{};
    for (char c : s1) need[c - 'a']++;
    for (int r = 0; r < n; ++r) {
        win[s2[r] - 'a']++;
        if (r >= k) win[s2[r - k] - 'a']--;
        if (r >= k - 1 && win == need) return true;
    }
    return false;
}
`,
        },
        {
          id: 'c03-l03-e3',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Thu hoạch trái cây tối đa với 2 giỏ',
          prompt: 'Cho mảng `fruits` trong đó `fruits[i]` là loại cây thứ `i`. Bạn chỉ có **2 giỏ**, mỗi giỏ chỉ chứa được duy nhất **1 loại quả** (không giới hạn số lượng). Bạn đi từ một cây bất kỳ sang phải và phải hái liên tiếp không bỏ qua cây nào cho đến khi gặp loại quả thứ 3.\nViết hàm `int totalFruit(const vector<int>& fruits)` trả về số quả nhiều nhất có thể hái.',
          starter: `int totalFruit(const vector<int>& fruits) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'totalFruit({1, 2, 1})', expect: '3' },
            { name: 'ví dụ 2', expr: 'totalFruit({0, 1, 2, 2})', expect: '3' },
            { name: 'ví dụ 3', expr: 'totalFruit({1, 2, 3, 2, 2})', expect: '4' },
            { name: '1 loại quả', expr: 'totalFruit({5, 5, 5, 5})', expect: '4', hidden: true },
          ],
          hints: [
            'Đề bài thực chất hỏi: đoạn con liên tiếp dài nhất có tối đa 2 giá trị phân biệt.',
            'Dùng unordered_map<int, int> cnt đếm tần suất trong cửa sổ [l..r].',
            'Khi cnt.size() > 2: giảm cnt[fruits[l]], nếu bằng 0 thì erase(fruits[l]), rồi l++.',
          ],
          solution: `int totalFruit(const vector<int>& fruits) {
    unordered_map<int, int> cnt;
    int l = 0, best = 0;
    for (int r = 0; r < static_cast<int>(fruits.size()); ++r) {
        cnt[fruits[r]]++;
        while (cnt.size() > 2) {
            if (--cnt[fruits[l]] == 0) cnt.erase(fruits[l]);
            l++;
        }
        best = max(best, r - l + 1);
    }
    return best;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong bài `totalFruit` dùng `unordered_map<int, int> cnt`, nếu quên gọi `cnt.erase(fruits[l])` khi số đếm giảm về 0 thì lỗi gì xảy ra?',
          options: [
            '`cnt.size()` vẫn đếm cả loại quả có tần suất `0`, khiến cửa sổ co quá mức và ra kết quả sai',
            'Map tự động xóa phần tử có giá trị 0 nên không sao',
            'Chương trình bị segfault ngay lập tức',
            'Độ phức tạp tăng lên O(n²)',
          ],
          answer: 0,
          explain: '`std::unordered_map` không tự xóa khóa khi value về `0`; phải gọi `erase` thì `cnt.size()` mới phản ánh đúng số loại còn trong cửa sổ.',
        },
        {
          q: 'Điều kiện để một đoạn độ dài `len` có thể biến thành toàn một ký tự giống nhau sau tối đa `k` lần thay đổi là gì?',
          options: [
            '`len - maxFreq <= k`',
            '`len + maxFreq <= k`',
            '`maxFreq >= k`',
            '`len <= k`',
          ],
          answer: 0,
          explain: 'Số ký tự phải sửa ít nhất là `len - maxFreq` (giữ nguyên ký tự phổ biến nhất, sửa tất cả ký tự khác).',
        },
        {
          q: 'Trong bài *Character Replacement*, tại sao không cần quét bảng 26 chữ để cập nhật lại `maxFreq` khi co biên trái `l`?',
          options: [
            'Vì mục tiêu là tìm độ dài LỚN NHẤT; chỉ khi `maxFreq` tăng lên thì `(r - l + 1) = maxFreq + k` mới lập được kỷ lục mới',
            'Vì `maxFreq` không bao giờ thay đổi khi co `l`',
            'Vì chỉ xét tối đa 2 loại ký tự',
            'Vì `s` luôn được sắp xếp theo bảng chữ cái',
          ],
          answer: 0,
          explain: 'Giữ `maxFreq` là kỷ lục từng đạt được đảm bảo độ dài cửa sổ hợp lệ không bao giờ vượt quá `best` trừ khi thực sự tìm thấy cửa sổ tốt hơn.',
        },
      ],
    },
  ],
  project: {
    id: 'c03-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 3: Chuỗi con nhỏ nhất (Minimum Window Substring)',
    prompt: 'Cho hai chuỗi `s` và `t` (có thể gồm cả chữ hoa và chữ thường ASCII). Hãy tìm **chuỗi con liên tiếp ngắn nhất** trong `s` sao cho nó chứa đầy đủ tất cả ký tự của `t` (tính cả số lần lặp).\nNếu không có chuỗi nào thỏa mãn, trả về chuỗi rỗng `""`.\n\nVí dụ: `s = "ADOBECODEBANC", t = "ABC"` → `"BANC"`.\n\nViết hàm `string minWindow(const string& s, const string& t)` trong **O(|s| + |t|)** thời gian.',
    starter: `string minWindow(const string& s, const string& t) {
    // Đếm tần suất cần thiết của t, dùng biến formed/required để kiểm tra O(1)
    return "";
}
`,
    tests: [
      { name: 'ví dụ kinh điển', expr: 'minWindow("ADOBECODEBANC", "ABC")', expect: '"BANC"' },
      { name: 'bằng đúng t', expr: 'minWindow("a", "a")', expect: '"a"' },
      { name: 'không đủ ký tự trùng', expr: 'minWindow("a", "aa")', expect: '""' },
      { name: 'chữ hoa thường & trùng lặp', expr: 'minWindow("aaflslflsldkalskaaa", "aaa")', expect: '"aaa"', hidden: true },
    ],
    hints: [
      'Dùng mảng int need[128] = {} và int have[128] = {}. Đếm required = số ký tự phân biệt có need[c] > 0.',
      'Mở rộng r: tăng have[c]; nếu have[c] == need[c] thì formed++.',
      'Trong khi formed == required: cập nhật đáp án (minLen, bestStart), rồi giảm have[s[l]]; nếu have[s[l]] < need[s[l]] thì formed--; cuối cùng l++.',
    ],
    solution: `string minWindow(const string& s, const string& t) {
    if (t.empty() || s.size() < t.size()) return "";
    int need[128] = {}, have[128] = {};
    int required = 0;
    for (unsigned char c : t) {
        if (need[c] == 0) required++;
        need[c]++;
    }
    int l = 0, formed = 0, bestLen = INT_MAX, bestStart = 0;
    for (int r = 0; r < static_cast<int>(s.size()); ++r) {
        unsigned char c = static_cast<unsigned char>(s[r]);
        have[c]++;
        if (need[c] > 0 && have[c] == need[c]) formed++;
        while (formed == required) {
            if (r - l + 1 < bestLen) {
                bestLen = r - l + 1;
                bestStart = l;
            }
            unsigned char cl = static_cast<unsigned char>(s[l]);
            have[cl]--;
            if (need[cl] > 0 && have[cl] < need[cl]) formed--;
            l++;
        }
    }
    return bestLen == INT_MAX ? "" : s.substr(bestStart, bestLen);
}
`,
  },
};
