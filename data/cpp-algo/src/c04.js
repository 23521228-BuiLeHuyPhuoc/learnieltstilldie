/* Xưởng Thuật toán C++ · Chương 4: Tìm kiếm nhị phân & Chia để trị. */
'use strict';

module.exports = {
  id: 'c04',
  part: 'core',
  no: 4,
  title: 'Tìm kiếm nhị phân & Chia để trị',
  summary: 'Cài đặt Binary Search không lỗi biên, dùng lower_bound/upper_bound STL, tìm kiếm trên mảng xoay vòng, kỹ thuật Nhị phân trên đáp án và Chia để trị với Merge Sort.',
  lessons: [
    // ---------------------------------------------------------------- 4.1
    {
      id: 'c04-l01',
      title: 'Binary Search chuẩn, lower_bound & upper_bound',
      minutes: 25,
      prereq: ['c01-l02'],
      concepts: ['binary-search', 'lower-bound', 'upper-bound', 'mid-overflow'],
      goals: [
        'Tính `mid = l + (r - l) / 2` để không bao giờ tràn số khi `l, r` lớn',
        'Phân biệt `lower_bound` (phần tử đầu tiên `>= x`) và `upper_bound` (phần tử đầu tiên `> x`)',
        'Áp dụng tìm kiếm nhị phân trên ma trận 2D như một mảng 1D phẳng',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khi dữ liệu có tính **đơn điệu**, tìm kiếm nhị phân chặt nửa không gian tìm kiếm mỗi bước để đạt **O(log n)**:\n- **`lower_bound(begin, end, x)`**: trả về iterator trỏ tới phần tử **đầu tiên ≥ x**.\n- **`upper_bound(begin, end, x)`**: trả về iterator trỏ tới phần tử **đầu tiên > x**.\n- Số lượng phần tử trong đoạn giá trị `[L, R]` trên mảng đã sort là **`upper_bound(..., R) - lower_bound(..., L)`**!',
        },
        {
          type: 'compare',
          leftLabel: 'Dễ sai tràn số hoặc lặp vô hạn',
          rightLabel: 'Mẫu chuẩn dễ nhớ nhất',
          left: `int l = 0, r = n - 1;
int mid = (l + r) / 2; // TRÀN nếu l + r > INT_MAX!
// Hoặc viết sai r = mid khi l + 1 == r -> lặp vô hạn!`,
          right: `// Tìm vị trí đầu tiên thỏa điều kiện P(mid):
int l = 0, r = n - 1, ans = n;
while (l <= r) {
    int mid = l + (r - l) / 2;
    if (a[mid] >= target) { ans = mid; r = mid - 1; }
    else l = mid + 1;
}`,
          note: 'Dùng `while (l <= r)` kèm biến `ans` tách riêng giúp `l = mid + 1` và `r = mid - 1` luôn co lại ít nhất 1 phần tử mỗi bước — **không bao giờ bị kẹt lặp vô hạn**!',
        },
        {
          type: 'example',
          title: 'Dùng lower_bound và upper_bound của STL',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {1, 2, 4, 4, 4, 7, 9};
    auto lo = lower_bound(a.begin(), a.end(), 4) - a.begin();
    auto hi = upper_bound(a.begin(), a.end(), 4) - a.begin();
    cout << "first >= 4 at " << lo << ", first > 4 at " << hi << '\\n';
    cout << "count(4) = " << (hi - lo) << '\\n';
    return 0;
}`,
          output: 'first >= 4 at 2, first > 4 at 5\ncount(4) = 3',
        },
      ],
      exercises: [
        {
          id: 'c04-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Tìm vị trí chèn (Search Insert Position)',
          prompt: 'Cho mảng đã sắp xếp tăng dần các số nguyên phân biệt `nums` và số `target`. Trả về chỉ số của `target` nếu tìm thấy, hoặc chỉ số nơi nó nên được chèn vào để mảng giữ nguyên thứ tự.\nViết hàm `int searchInsert(const vector<int>& nums, int target)` trong O(log n).',
          starter: `int searchInsert(const vector<int>& nums, int target) {
    return 0;
}
`,
          tests: [
            { name: 'tìm thấy', expr: 'searchInsert({1, 3, 5, 6}, 5)', expect: '2' },
            { name: 'chèn giữa', expr: 'searchInsert({1, 3, 5, 6}, 2)', expect: '1' },
            { name: 'chèn cuối', expr: 'searchInsert({1, 3, 5, 6}, 7)', expect: '4' },
            { name: 'chèn đầu', expr: 'searchInsert({1, 3, 5, 6}, 0)', expect: '0', hidden: true },
          ],
          hints: [
            'Bài này chính là tìm vị trí đầu tiên có nums[i] >= target (tức lower_bound).',
            'Khởi tạo l = 0, r = n - 1, ans = n; while (l <= r) ...',
            'Nếu nums[mid] >= target thì ghi nhận ans = mid và tìm tiếp bên trái r = mid - 1.',
          ],
          solution: `int searchInsert(const vector<int>& nums, int target) {
    int l = 0, r = static_cast<int>(nums.size()) - 1;
    int ans = static_cast<int>(nums.size());
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] >= target) {
            ans = mid;
            r = mid - 1;
        } else {
            l = mid + 1;
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c04-l01-e2',
          difficulty: 'easy',
          level: 2,
          title: 'Tìm vị trí đầu tiên và cuối cùng của target',
          prompt: 'Cho mảng đã sắp xếp không giảm `nums` và số `target`. Tìm vị trí đầu tiên và cuối cùng `{first, last}` của `target` trong mảng. Nếu không tồn tại trả về `{-1, -1}`.\nViết hàm `vector<int> searchRange(const vector<int>& nums, int target)` trong O(log n).',
          starter: `vector<int> searchRange(const vector<int>& nums, int target) {
    return {-1, -1};
}
`,
          tests: [
            { name: 'có nhiều vị trí', expr: 'searchRange({5, 7, 7, 8, 8, 10}, 8)', expect: '{3, 4}' },
            { name: 'không tìm thấy', expr: 'searchRange({5, 7, 7, 8, 8, 10}, 6)', expect: '{-1, -1}' },
            { name: 'mảng rỗng', expr: 'searchRange({}, 0)', expect: '{-1, -1}' },
            { name: 'chỉ có 1 lần', expr: 'searchRange({2, 2, 5, 9}, 5)', expect: '{2, 2}', hidden: true },
          ],
          hints: [
            'Dùng lower_bound tìm vị trí đầu tiên >= target.',
            'Nếu it == nums.end() || *it != target thì trả về {-1, -1}.',
            'Vị trí cuối là upper_bound(..., target) - nums.begin() - 1.',
          ],
          solution: `vector<int> searchRange(const vector<int>& nums, int target) {
    auto it1 = lower_bound(nums.begin(), nums.end(), target);
    if (it1 == nums.end() || *it1 != target) return {-1, -1};
    auto it2 = upper_bound(nums.begin(), nums.end(), target);
    return {static_cast<int>(it1 - nums.begin()), static_cast<int>(it2 - nums.begin()) - 1};
}
`,
        },
        {
          id: 'c04-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm kiếm trong ma trận 2D đã sắp xếp',
          prompt: 'Cho ma trận `m x n` thỏa mãn: mỗi hàng sắp xếp tăng dần từ trái sang phải, và phần tử đầu tiên mỗi hàng lớn hơn phần tử cuối cùng của hàng ngay trên nó.\nViết hàm `bool searchMatrix(const vector<vector<int>>& matrix, int target)` kiểm tra `target` có trong ma trận không với độ phức tạp O(log(m · n)).',
          starter: `bool searchMatrix(const vector<vector<int>>& matrix, int target) {
    return false;
}
`,
          tests: [
            { name: 'có trong ma trận', expr: 'searchMatrix({{1,3,5,7},{10,11,16,20},{23,30,34,60}}, 3)', expect: 'true' },
            { name: 'không có', expr: 'searchMatrix({{1,3,5,7},{10,11,16,20},{23,30,34,60}}, 13)', expect: 'false' },
            { name: '1x1', expr: 'searchMatrix({{5}}, 5)', expect: 'true', hidden: true },
          ],
          hints: [
            'Toàn bộ ma trận m x n thực chất tạo thành một mảng tăng dần dài m * n.',
            'Đặt l = 0, r = m * n - 1. Với chỉ số phẳng mid, ô tương ứng là matrix[mid / n][mid % n].',
            'Thực hiện Binary Search chuẩn trên chỉ số phẳng từ 0 tới m * n - 1.',
          ],
          solution: `bool searchMatrix(const vector<vector<int>>& matrix, int target) {
    if (matrix.empty() || matrix[0].empty()) return false;
    int m = static_cast<int>(matrix.size()), n = static_cast<int>(matrix[0].size());
    int l = 0, r = m * n - 1;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        int v = matrix[mid / n][mid % n];
        if (v == target) return true;
        if (v < target) l = mid + 1;
        else r = mid - 1;
    }
    return false;
}
`,
        },
        {
          id: 'c04-l01-e4',
          difficulty: 'easy',
          level: 2,
          title: 'Đếm số phần tử trong đoạn giá trị [L, R]',
          prompt: 'Cho mảng `nums` chưa sắp xếp và danh sách truy vấn `queries`, mỗi truy vấn gồm `{L, R}` (L ≤ R). Đếm xem trong `nums` có bao nhiêu phần tử nằm trong khoảng đóng `[L, R]`.\nViết hàm `vector<int> countInRanges(vector<int> nums, const vector<pair<int, int>>& queries)` chạy trong O((n + q) log n).',
          starter: `vector<int> countInRanges(vector<int> nums, const vector<pair<int, int>>& queries) {
    return {};
}
`,
          tests: [
            { name: 'nhiều truy vấn', expr: 'countInRanges({10, 1, 5, 5, 8, 3}, {{3, 8}, {5, 5}, {20, 30}})', expect: '{4, 2, 0}' },
            { name: 'mảng rỗng', expr: 'countInRanges({}, {{1, 5}})', expect: '{0}' },
            { name: 'số âm', expr: 'countInRanges({-10, -3, 0, 4}, {{-5, 0}})', expect: '{2}', hidden: true },
          ],
          hints: [
            'Sắp xếp nums tăng dần trước.',
            'Với mỗi truy vấn {L, R}: it1 = lower_bound(..., L), it2 = upper_bound(..., R).',
            'Số phần tử thỏa mãn đúng bằng static_cast<int>(it2 - it1).',
          ],
          solution: `vector<int> countInRanges(vector<int> nums, const vector<pair<int, int>>& queries) {
    sort(nums.begin(), nums.end());
    vector<int> res;
    res.reserve(queries.size());
    for (const auto& q : queries) {
        auto it1 = lower_bound(nums.begin(), nums.end(), q.first);
        auto it2 = upper_bound(nums.begin(), nums.end(), q.second);
        res.push_back(static_cast<int>(it2 - it1));
    }
    return res;
}
`,
        },
        {
          id: 'c04-l01-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Chữ cái nhỏ nhất lớn hơn hẳn target',
          prompt: 'Cho mảng ký tự `letters` đã sắp xếp không giảm và ký tự `target`. Tìm chữ cái nhỏ nhất trong `letters` **lớn hơn hẳn** `target`; nếu không có chữ cái nào như vậy, trả về chữ cái đầu tiên `letters[0]` (xoay vòng).\nViết hàm `char nextGreatestLetter(const vector<char>& letters, char target)` trong O(log n).',
          starter: `char nextGreatestLetter(const vector<char>& letters, char target) {
    return letters[0];
}
`,
          tests: [
            { name: 'tìm thấy ngay', expr: "nextGreatestLetter({'c', 'f', 'j'}, 'a')", expect: "'c'" },
            { name: 'bỏ qua ký tự trùng target', expr: "nextGreatestLetter({'c', 'f', 'j'}, 'c')", expect: "'f'" },
            { name: 'xoay vòng về đầu', expr: "nextGreatestLetter({'x', 'x', 'y', 'y'}, 'z')", expect: "'x'", hidden: true },
          ],
          hints: [
            'Lớn hơn hẳn target chính xác là định nghĩa của upper_bound!',
            'Gọi auto it = upper_bound(letters.begin(), letters.end(), target);.',
            'Nếu it == letters.end() trả về letters[0], ngược lại trả *it.',
          ],
          solution: `char nextGreatestLetter(const vector<char>& letters, char target) {
    auto it = upper_bound(letters.begin(), letters.end(), target);
    return it == letters.end() ? letters[0] : *it;
}
`,
        },
        {
          id: 'c04-l01-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra số chính phương bằng Binary Search',
          prompt: 'Cho số nguyên dương `num` (`1 ≤ num ≤ 2^31 - 1`). Không được dùng hàm thư viện `sqrt`, hãy kiểm tra xem `num` có phải là **số chính phương** (`x * x == num` với số nguyên `x`) hay không.\nViết hàm `bool isPerfectSquare(int num)` trong O(log(num)).',
          starter: `bool isPerfectSquare(int num) {
    return false;
}
`,
          tests: [
            { name: '16 là chính phương', expr: 'isPerfectSquare(16)', expect: 'true' },
            { name: '14 không phải', expr: 'isPerfectSquare(14)', expect: 'false' },
            { name: 'số lớn gần INT_MAX', expr: 'isPerfectSquare(2147395600)', expect: 'true', hidden: true },
          ],
          hints: [
            'Tìm kiếm nhị phân trên đoạn [1, num] với kiểu long long cho lo, hi, mid.',
            'Tính long long sq = mid * mid; so sánh với num.',
            'Nếu sq == num trả true; sq < num thì lo = mid + 1; ngược lại hi = mid - 1.',
          ],
          solution: `bool isPerfectSquare(int num) {
    long long lo = 1, hi = num;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long sq = mid * mid;
        if (sq == num) return true;
        if (sq < num) lo = mid + 1;
        else hi = mid - 1;
    }
    return false;
}
`,
        },
        {
          id: 'c04-l01-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Phần tử xuất hiện 1 lần trong mảng đã sắp xếp (O(log n))',
          prompt: 'Cho mảng số nguyên đã sắp xếp `nums`, trong đó mọi phần tử đều xuất hiện **đúng 2 lần**, trừ **đúng 1 phần tử** xuất hiện 1 lần. Hãy tìm phần tử duy nhất đó trong **O(log n)** thời gian và O(1) bộ nhớ phụ.\nViết hàm `int singleNonDuplicate(const vector<int>& nums)`.',
          starter: `int singleNonDuplicate(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'lẻ ở bên trái', expr: 'singleNonDuplicate({1, 1, 2, 3, 3, 4, 4, 8, 8})', expect: '2' },
            { name: 'lẻ ở bên phải', expr: 'singleNonDuplicate({3, 3, 7, 7, 10, 11, 11})', expect: '10' },
            { name: '1 phần tử', expr: 'singleNonDuplicate({99})', expect: '99', hidden: true },
          ],
          hints: [
            'Trước phần tử đơn lẻ, mọi cặp giống nhau bắt đầu ở chỉ số CHẴN (0-1, 2-3, 4-5). Sau phần tử đơn lẻ, cặp bắt đầu ở chỉ số LẺ!',
            'Đặt lo = 0, hi = n - 1. Ép mid thành số chẵn bằng if (mid % 2 == 1) mid--;.',
            'Nếu nums[mid] == nums[mid + 1] thì cặp vẫn nguyên vẹn -> phần tử lẻ nằm bên phải (lo = mid + 2); ngược lại hi = mid.',
          ],
          solution: `int singleNonDuplicate(const vector<int>& nums) {
    int lo = 0, hi = static_cast<int>(nums.size()) - 1;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (mid % 2 == 1) mid--;
        if (nums[mid] == nums[mid + 1]) lo = mid + 2;
        else hi = mid;
    }
    return nums[lo];
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong C++, `upper_bound(v.begin(), v.end(), x)` trả về vị trí nào?',
          options: [
            'Iterator trỏ tới phần tử đầu tiên lớn hơn hẳn `x` (`> x`)',
            'Iterator trỏ tới phần tử cuối cùng bằng `x`',
            'Iterator trỏ tới phần tử đầu tiên lớn hơn hoặc bằng `x` (`>= x`)',
            'Chỉ số số nguyên `int` của phần tử nhỏ hơn `x`',
          ],
          answer: 0,
          explain: '`lower_bound` là `>= x`, còn `upper_bound` là `> x`. Vì thế phần tử cuối cùng bằng `x` (nếu có) nằm ngay trước `upper_bound`.',
        },
        {
          q: 'Vì sao nên tính `mid = l + (r - l) / 2` thay vì `(l + r) / 2`?',
          options: [
            'Tránh tràn số `int` khi `l + r` vượt `INT_MAX` (ví dụ tìm kiếm nhị phân trên đáp án lớn tới 2 × 10^9)',
            'Tính nhanh hơn gấp đôi',
            'Bắt buộc trong chuẩn C++17',
            'Để `mid` luôn làm tròn lên',
          ],
          answer: 0,
          explain: 'Nếu `l = 1.5e9` và `r = 2e9`, `l + r = 3.5e9` vượt quá `INT_MAX` (`2.14e9`), còn `r - l` luôn nằm trong khoảng hợp lệ.',
        },
        {
          q: 'Khi biến ma trận `m x n` đã sort theo từng hàng thành chỉ số phẳng `idx` từ `0` đến `m * n - 1`, phần tử ở `idx` nằm tại hàng và cột nào?',
          options: [
            'Hàng `idx / n`, cột `idx % n`',
            'Hàng `idx % m`, cột `idx / m`',
            'Hàng `idx / m`, cột `idx % m`',
            'Hàng `idx % n`, cột `idx / n`',
          ],
          answer: 0,
          explain: 'Mỗi hàng có `n` cột, nên chia nguyên cho `n` được số thứ tự hàng và lấy dư cho `n` được số thứ tự cột.',
        },
      ],
    },

    // ---------------------------------------------------------------- 4.2
    {
      id: 'c04-l02',
      title: 'Tìm kiếm nhị phân trên mảng xoay vòng & mảng đỉnh',
      minutes: 25,
      prereq: ['c04-l01'],
      concepts: ['rotated-sorted-array', 'peak-element', 'half-sorted-invariant'],
      goals: [
        'Nhận ra bất biến: khi chia đôi mảng xoay vòng không trùng lặp, **luôn có ít nhất một nửa được sắp xếp hoàn toàn**',
        'Tìm phần tử cực đại địa phương (Peak Element) trong O(log n) nhờ so sánh `nums[mid]` và `nums[mid + 1]`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Dù mảng bị xoay (ví dụ `{4, 5, 6, 7, 0, 1, 2}`), khi cắt tại `mid`, **chắc chắn có ít nhất 1 trong 2 nửa `[l..mid]` hoặc `[mid..r]` là dãy tăng dần chuẩn**:\n- Nếu `nums[l] <= nums[mid]`: nửa trái đã tăng dần! Ta kiểm tra ngay `target` có kẹp trong `[nums[l], nums[mid])` không để quyết định rẽ trái hay rẽ phải.\n- Ngược lại: nửa phải `[mid..r]` đã tăng dần! Kiểm tra `target` trong `(nums[mid], nums[r]]`.',
        },
        {
          type: 'example',
          title: 'Tìm min trong mảng xoay vòng',
          code: `#include <iostream>
#include <vector>
using namespace std;

int findMin(const vector<int>& a) {
    int l = 0, r = (int)a.size() - 1;
    while (l < r) {
        int mid = l + (r - l) / 2;
        if (a[mid] > a[r]) l = mid + 1; // min nằm ở nửa phải
        else r = mid;                   // mid có thể chính là min
    }
    return a[l];
}

int main() {
    cout << findMin({4, 5, 6, 7, 0, 1, 2}) << '\\n';
    return 0;
}`,
          output: '0',
        },
        {
          type: 'tip',
          md: 'Với **Find Peak Element**: nếu `nums[mid] < nums[mid + 1]` thì bên phải đang đi lên → chắc chắn có ít nhất 1 đỉnh ở phía `[mid + 1..r]`! Ngược lại `nums[mid] > nums[mid + 1]` thì chắc chắn có đỉnh ở `[l..mid]`.',
        },
      ],
      exercises: [
        {
          id: 'c04-l02-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm giá trị nhỏ nhất trong mảng xoay vòng',
          prompt: 'Cho mảng số nguyên phân biệt ban đầu tăng dần, sau đó bị xoay vòng một số lần bất kỳ (ví dụ `{3, 4, 5, 1, 2}`). Viết hàm `int findMinRotated(const vector<int>& nums)` tìm phần tử nhỏ nhất trong O(log n).',
          starter: `int findMinRotated(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'xoay 3 lần', expr: 'findMinRotated({3, 4, 5, 1, 2})', expect: '1' },
            { name: 'xoay 4 lần', expr: 'findMinRotated({4, 5, 6, 7, 0, 1, 2})', expect: '0' },
            { name: 'không xoay', expr: 'findMinRotated({11, 13, 15, 17})', expect: '11' },
            { name: '2 phần tử', expr: 'findMinRotated({2, 1})', expect: '1', hidden: true },
          ],
          hints: [
            'So sánh nums[mid] với nums[r] (cận phải hiện tại).',
            'Nếu nums[mid] > nums[r], điểm gãy (chứa min) chắc chắn nằm ở bên phải mid -> l = mid + 1.',
            'Ngược lại, min nằm ở nửa trái (kể cả chính mid) -> r = mid. Lặp while (l < r) rồi trả nums[l].',
          ],
          solution: `int findMinRotated(const vector<int>& nums) {
    int l = 0, r = static_cast<int>(nums.size()) - 1;
    while (l < r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] > nums[r]) l = mid + 1;
        else r = mid;
    }
    return nums[l];
}
`,
        },
        {
          id: 'c04-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm target trong mảng xoay vòng',
          prompt: 'Cho mảng các số nguyên phân biệt đã sắp xếp tăng dần rồi xoay vòng, và một số `target`. Trả về chỉ số của `target` trong mảng, hoặc `-1` nếu không tìm thấy.\nViết hàm `int searchRotated(const vector<int>& nums, int target)` trong O(log n).',
          starter: `int searchRotated(const vector<int>& nums, int target) {
    return -1;
}
`,
          tests: [
            { name: 'tìm thấy', expr: 'searchRotated({4, 5, 6, 7, 0, 1, 2}, 0)', expect: '4' },
            { name: 'không có', expr: 'searchRotated({4, 5, 6, 7, 0, 1, 2}, 3)', expect: '-1' },
            { name: '1 phần tử', expr: 'searchRotated({1}, 0)', expect: '-1' },
            { name: 'target ở biên trái', expr: 'searchRotated({5, 1, 3}, 5)', expect: '0', hidden: true },
          ],
          hints: [
            'Nếu nums[mid] == target thì trả mid ngay.',
            'Nếu nums[l] <= nums[mid], nửa [l..mid] tăng dần: kiểm tra nums[l] <= target && target < nums[mid] để chọn r = mid - 1 hay l = mid + 1.',
            'Ngược lại, nửa [mid..r] tăng dần: kiểm tra nums[mid] < target && target <= nums[r] để chọn l = mid + 1 hay r = mid - 1.',
          ],
          solution: `int searchRotated(const vector<int>& nums, int target) {
    int l = 0, r = static_cast<int>(nums.size()) - 1;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] == target) return mid;
        if (nums[l] <= nums[mid]) {
            if (nums[l] <= target && target < nums[mid]) r = mid - 1;
            else l = mid + 1;
        } else {
            if (nums[mid] < target && target <= nums[r]) l = mid + 1;
            else r = mid - 1;
        }
    }
    return -1;
}
`,
        },
        {
          id: 'c04-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm phần tử đỉnh (Find Peak Element)',
          prompt: 'Một phần tử đỉnh là phần tử lớn hơn hẳn hai hàng xóm của nó (coi hai đầu ngoài mảng là -∞, các phần tử kề nhau luôn khác nhau). Nếu có nhiều đỉnh, trả về **một trong các vị trí đỉnh hợp lệ** (ưu tiên thuật toán O(log n) trả về đỉnh mà Binary Search đi tới).\nViết hàm `int findPeakElement(const vector<int>& nums)`.',
          starter: `int findPeakElement(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'đỉnh ở giữa', expr: 'findPeakElement({1, 2, 3, 1})', expect: '2' },
            { name: '1 phần tử', expr: 'findPeakElement({10})', expect: '0' },
            { name: 'đỉnh là phần tử bất kỳ hợp lệ', expr: '[&]{ vector<int> a = {1, 2, 1, 3, 5, 6, 4}; int idx = findPeakElement(a); return idx >= 0 && idx < (int)a.size() && (idx == 0 || a[idx] > a[idx - 1]) && (idx == (int)a.size() - 1 || a[idx] > a[idx + 1]); }()', expect: 'true' },
            { name: 'mảng giảm dần đỉnh ở 0', expr: 'findPeakElement({5, 4, 3, 2})', expect: '0', hidden: true },
          ],
          hints: [
            'Dùng l = 0, r = n - 1, lặp while (l < r).',
            'Tính mid = l + (r - l) / 2 (vì l < r nên mid + 1 luôn <= r < n!).',
            'Nếu nums[mid] < nums[mid + 1] thì đi lên phía phải: l = mid + 1; ngược lại r = mid.',
          ],
          solution: `int findPeakElement(const vector<int>& nums) {
    int l = 0, r = static_cast<int>(nums.size()) - 1;
    while (l < r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] < nums[mid + 1]) l = mid + 1;
        else r = mid;
    }
    return l;
}
`,
        },
        {
          id: 'c04-l02-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Đỉnh của mảng núi (Peak Index in Mountain Array)',
          prompt: 'Cho mảng `arr` (≥ 3 phần tử) có dạng một ngọn núi: tăng chặt tới một chỉ số đỉnh `i` rồi giảm chặt về cuối. Hãy tìm chỉ số đỉnh `i` đó trong **O(log n)**.\nViết hàm `int peakIndexInMountainArray(const vector<int>& arr)`.',
          starter: `int peakIndexInMountainArray(const vector<int>& arr) {
    return 0;
}
`,
          tests: [
            { name: 'đỉnh ở giữa', expr: 'peakIndexInMountainArray({0, 2, 5, 3, 1})', expect: '2' },
            { name: '3 phần tử', expr: 'peakIndexInMountainArray({0, 1, 0})', expect: '1' },
            { name: 'đỉnh lệch phải', expr: 'peakIndexInMountainArray({1, 3, 5, 7, 9, 4})', expect: '4', hidden: true },
          ],
          hints: [
            'Đỉnh chắc chắn nằm trong [1, n - 2].',
            'So sánh arr[mid] với arr[mid + 1].',
            'Nếu arr[mid] < arr[mid + 1] thì đang đi lên -> lo = mid + 1; ngược lại hi = mid.',
          ],
          solution: `int peakIndexInMountainArray(const vector<int>& arr) {
    int lo = 0, hi = static_cast<int>(arr.size()) - 1;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (arr[mid] < arr[mid + 1]) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}
`,
        },
        {
          id: 'c04-l02-e5',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tìm k phần tử gần x nhất trong mảng đã sắp xếp',
          prompt: 'Cho mảng đã sắp xếp tăng dần `arr` và hai số nguyên `k, x`. Trả về `k` phần tử trong `arr` gần `x` nhất (sắp xếp kết quả tăng dần; nếu hai số cách `x` bằng nhau thì ưu tiên số nhỏ hơn).\nViết hàm `vector<int> findClosestElements(const vector<int>& arr, int k, int x)` đạt O(log(n - k) + k).',
          starter: `vector<int> findClosestElements(const vector<int>& arr, int k, int x) {
    return {};
}
`,
          tests: [
            { name: 'gần số ở giữa', expr: 'findClosestElements({1, 2, 3, 4, 5}, 4, 3)', expect: '{1, 2, 3, 4}' },
            { name: 'x nhỏ hơn mọi phần tử', expr: 'findClosestElements({1, 2, 3, 4, 5}, 4, -1)', expect: '{1, 2, 3, 4}' },
            { name: 'ưu tiên số nhỏ khi hòa khoảng cách', expr: 'findClosestElements({1, 1, 2, 2, 2, 2, 2, 3, 3}, 3, 3)', expect: '{2, 3, 3}', hidden: true },
          ],
          hints: [
            'Kết quả luôn là một cửa sổ liên tiếp độ dài k bắt đầu ở chỉ số left trong khoảng [0, n - k]!',
            'So sánh hai đầu ứng viên cho cửa sổ bắt đầu ở mid: bên trái x - arr[mid] và bên phải ngoài cửa sổ arr[mid + k] - x.',
            'Nếu x - arr[mid] > arr[mid + k] - x thì cửa sổ nên dịch phải (lo = mid + 1), ngược lại hi = mid.',
          ],
          solution: `vector<int> findClosestElements(const vector<int>& arr, int k, int x) {
    int lo = 0, hi = static_cast<int>(arr.size()) - k;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (x - arr[mid] > arr[mid + k] - x) lo = mid + 1;
        else hi = mid;
    }
    return vector<int>(arr.begin() + lo, arr.begin() + lo + k);
}
`,
        },
        {
          id: 'c04-l02-e6',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Tìm kiếm trong mảng xoay vòng có phần tử trùng',
          prompt: 'Cho mảng `nums` ban đầu sắp xếp không giảm rồi bị xoay vòng tại một điểm (có thể chứa **phần tử trùng lặp**), và giá trị `target`. Kiểm tra `target` có xuất hiện trong `nums` không.\nViết hàm `bool searchRotatedDup(const vector<int>& nums, int target)`.',
          starter: `bool searchRotatedDup(const vector<int>& nums, int target) {
    return false;
}
`,
          tests: [
            { name: 'tìm thấy', expr: 'searchRotatedDup({2, 5, 6, 0, 0, 1, 2}, 0)', expect: 'true' },
            { name: 'không tìm thấy', expr: 'searchRotatedDup({2, 5, 6, 0, 0, 1, 2}, 3)', expect: 'false' },
            { name: 'nhiều số giống nhau hai đầu', expr: 'searchRotatedDup({1, 0, 1, 1, 1}, 0)', expect: 'true', hidden: true },
          ],
          hints: [
            'Điểm kẹt khi có phần tử trùng là lúc nums[lo] == nums[mid] && nums[mid] == nums[hi]: không biết nửa nào được sắp xếp.',
            'Trong trường hợp đó chỉ cần thu hẹp 2 đầu lo++; hi--; vì cả hai đều != target.',
            'Ngược lại làm y hệt Search in Rotated Sorted Array: xác định nửa trái hay nửa phải đang tăng đều để loại bỏ một nửa.',
          ],
          solution: `bool searchRotatedDup(const vector<int>& nums, int target) {
    int lo = 0, hi = static_cast<int>(nums.size()) - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] == target) return true;
        if (nums[lo] == nums[mid] && nums[mid] == nums[hi]) {
            lo++;
            hi--;
        } else if (nums[lo] <= nums[mid]) {
            if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
            else lo = mid + 1;
        } else {
            if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
            else hi = mid - 1;
        }
    }
    return false;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong `findPeakElement`, khi `while (l < r)` đang chạy với `mid = l + (r - l) / 2`, vì sao truy cập `nums[mid + 1]` không bao giờ vượt biên `n`?',
          options: [
            'Vì phép chia nguyên làm tròn xuống và `l < r`, nên `mid <= r - 1 < n - 1`, suy ra `mid + 1 <= r <= n - 1`',
            'Vì `mid` luôn nhỏ hơn `n / 2`',
            'Vì ta kiểm tra kích thước ở mọi bước',
            'Vì `vector` tự trả về `0` khi vượt biên',
          ],
          answer: 0,
          explain: 'Khi `l < r`, `mid = l + (r - l) / 2` luôn nhỏ hơn hẳn `r`, nên `mid + 1` luôn nằm trong `[l+1..r]`.',
        },
        {
          q: 'Trong `searchRotated`, điều kiện `if (nums[l] <= nums[mid])` dùng `<=` thay vì `<` để xử lý trường hợp nào?',
          options: [
            'Khi đoạn chỉ còn 2 phần tử nên `l == mid`; lúc đó nửa trái `[l..mid]` vẫn tính là đã sắp xếp',
            'Khi mảng có toàn số giống nhau',
            'Khi `target` âm',
            'Để chạy được trên mảng giảm dần',
          ],
          answer: 0,
          explain: 'Khi `r = l + 1`, `mid = l`, nên `nums[l] == nums[mid]`. Nhánh `<=` kiểm tra tiếp nửa phải `l = mid + 1` đúng đắn.',
        },
        {
          q: 'Trong `findMinRotated`, tại sao so sánh `nums[mid]` với `nums[r]` thay vì `nums[l]`?',
          options: [
            'Vì khi mảng KHÔNG bị xoay (đoạn `[l..r]` tăng hoàn toàn), `nums[mid] <= nums[r]` luôn đúng và kéo `r = mid` về đúng `l`, còn so với `nums[l]` thì dễ nhầm giữa trường hợp không xoay và đã xoay',
            'Vì `nums[l]` luôn lớn hơn `nums[r]`',
            'Vì không được đọc `nums[l]` trong `while (l < r)`',
            'Không có lý do gì, so sánh với `nums[l]` cũng giống hệt',
          ],
          answer: 0,
          explain: 'So sánh với `nums[r]` xử lý thống nhất cả mảng đã xoay lẫn mảng không xoay!',
        },
      ],
    },

    // ---------------------------------------------------------------- 4.3
    {
      id: 'c04-l03',
      title: 'Binary Search on Answer (Nhị phân trên đáp án)',
      minutes: 25,
      prereq: ['c04-l01'],
      concepts: ['binary-search-answer', 'monotonic-predicate', 'greedy-check'],
      goals: [
        'Nhận diện dạng bài tối ưu "Tìm giá trị nhỏ nhất (hoặc lớn nhất) thỏa mãn..." qua hàm kiểm tra đơn điệu `can(mid)`',
        'Xác định đúng khoảng `[lo, hi]` của đáp án và viết hàm `can(x)` trong O(n)',
      ],
      sections: [
        {
          type: 'text',
          md: '**Binary Search on Answer** là một trong những kỹ thuật xuất hiện nhiều nhất ở phỏng vấn Medium!\nDấu hiệu nhận biết:\n1. Đề hỏi **"tìm tốc độ/sức chứa nhỏ nhất..."** hoặc **"tìm khoảng cách nhỏ nhất lớn nhất có thể..."**.\n2. Nếu đáp án x hợp lệ thì mọi y > x cũng hợp lệ (hoặc ngược lại) → tồn tại ranh giới `FFF...TTT` đơn điệu!\n3. Ta chặt nhị phân trên giá trị đáp án `[lo, hi]` và viết hàm phụ `can(mid)` chạy trong O(n) → tổng thời gian **O(n log(maxVal))**!',
        },
        {
          type: 'example',
          title: 'Mẫu chung Binary Search on Answer',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

bool canEat(const vector<int>& piles, int h, int speed) {
    long long hours = 0;
    for (int p : piles) hours += (p + speed - 1) / speed; // chia làm tròn lên!
    return hours <= h;
}

int main() {
    vector<int> piles = {3, 6, 7, 11};
    int l = 1, r = *max_element(piles.begin(), piles.end()), ans = r;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (canEat(piles, 8, mid)) { ans = mid; r = mid - 1; }
        else l = mid + 1;
    }
    cout << "Min speed = " << ans << '\\n';
    return 0;
}`,
          output: 'Min speed = 4',
        },
        {
          type: 'tip',
          md: '**Công thức chia làm tròn lên (ceiling division)** cho số nguyên dương `a, b`: `(a + b - 1) / b` (dùng `long long` nếu `a + b` có thể tràn `int`). Không cần dùng `ceil((double)a / b)`!',
        },
      ],
      exercises: [
        {
          id: 'c04-l03-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Căn bậc hai nguyên (Sqrt(x))',
          prompt: 'Cho số nguyên không âm `x` (0 ≤ x ≤ 2^31 - 1). Tính và trả về phần nguyên của √x mà **không dùng** hàm `sqrt` hay `pow`.\nViết hàm `int mySqrt(int x)` trong O(log x).',
          starter: `int mySqrt(int x) {
    return 0;
}
`,
          tests: [
            { name: 'chính phương', expr: 'mySqrt(16)', expect: '4' },
            { name: 'làm tròn xuống', expr: 'mySqrt(8)', expect: '2' },
            { name: 'x = 0 và 1', expr: 'mySqrt(0) * 10 + mySqrt(1)', expect: '1' },
            { name: 'x gần INT_MAX', expr: 'mySqrt(2147395599)', expect: '46339', hidden: true },
          ],
          hints: [
            'Đáp án nằm trong khoảng [0, x]. Chú ý 1LL * mid * mid để không tràn int khi mid = 46340+!',
            'Nếu 1LL * mid * mid <= x thì ans = mid và tìm lớn hơn l = mid + 1.',
            'Ngược lại r = mid - 1.',
          ],
          solution: `int mySqrt(int x) {
    int l = 0, r = x, ans = 0;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (1LL * mid * mid <= x) {
            ans = mid;
            l = mid + 1;
        } else {
            r = mid - 1;
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c04-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Koko ăn chuối (Koko Eating Bananas)',
          prompt: 'Có n nải chuối với số quả lần lượt là `piles[i]`. Mỗi giờ Koko ăn tối đa `k` quả ở một nải (nếu nải có ít hơn `k` quả thì ăn hết nải đó và nghỉ hết giờ). Tìm tốc độ `k` nguyên dương **nhỏ nhất** để Koko ăn hết tất cả trong `h` giờ (h ≥ n).\nViết hàm `int minEatingSpeed(const vector<int>& piles, int h)`.',
          starter: `int minEatingSpeed(const vector<int>& piles, int h) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'minEatingSpeed({3, 6, 7, 11}, 8)', expect: '4' },
            { name: 'h đúng bằng n', expr: 'minEatingSpeed({30, 11, 23, 4, 20}, 5)', expect: '30' },
            { name: 'h = n + 1', expr: 'minEatingSpeed({30, 11, 23, 4, 20}, 6)', expect: '23' },
            { name: 'số lớn không tràn tổng giờ', expr: 'minEatingSpeed({1000000000}, 2)', expect: '500000000', hidden: true },
          ],
          hints: [
            'Khoảng đáp án: l = 1, r = max(piles).',
            'Với tốc độ mid, tổng giờ cần = tổng (0LL + p + mid - 1) / mid (dùng long long cho hours!).',
            'Nếu hours <= h thì ans = mid, r = mid - 1; ngược lại l = mid + 1.',
          ],
          solution: `int minEatingSpeed(const vector<int>& piles, int h) {
    int l = 1, r = *max_element(piles.begin(), piles.end());
    int ans = r;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        long long hours = 0;
        for (int p : piles) hours += (0LL + p + mid - 1) / mid;
        if (hours <= h) {
            ans = mid;
            r = mid - 1;
        } else {
            l = mid + 1;
        }
    }
    return ans;
}
`,
        },
        {
          id: 'c04-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Sức chứa tàu nhỏ nhất giao hàng trong D ngày',
          prompt: 'Các kiện hàng trên băng chuyền có khối lượng `weights[i]` phải được xếp lên tàu **đúng theo thứ tự**. Mỗi ngày tàu chở được tổng khối lượng không vượt quá `cap`. Tìm sức chứa `cap` nhỏ nhất để chở hết hàng trong vòng `days` ngày.\nViết hàm `int shipWithinDays(const vector<int>& weights, int days)`.',
          starter: `int shipWithinDays(const vector<int>& weights, int days) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'shipWithinDays({1, 2, 3, 4, 5, 6, 7, 8, 9, 10}, 5)', expect: '15' },
            { name: 'ví dụ 2', expr: 'shipWithinDays({3, 2, 2, 4, 1, 4}, 3)', expect: '6' },
            { name: 'ví dụ 3', expr: 'shipWithinDays({1, 2, 3, 1, 1}, 4)', expect: '3', hidden: true },
          ],
          hints: [
            'Sức chứa ít nhất phải bằng kiện nặng nhất: lo = *max_element(...). Nhiều nhất là tổng tất cả các kiện: hi = accumulate(...).',
            'Viết hàm tham lam kiểm tra một mức cap: cộng dồn vào cur, nếu cur + w > cap thì tăng neededDays++ và đặt lại cur = w.',
            'Nếu neededDays <= days thì giảm hi = mid - 1, ngược lại lo = mid + 1.',
          ],
          solution: `int shipWithinDays(const vector<int>& weights, int days) {
    long long lo = 0, hi = 0;
    for (int w : weights) {
        lo = max(lo, static_cast<long long>(w));
        hi += w;
    }
    long long ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        int need = 1;
        long long cur = 0;
        for (int w : weights) {
            if (cur + w > mid) {
                need++;
                cur = 0;
            }
            cur += w;
        }
        if (need <= days) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    return static_cast<int>(ans);
}
`,
        },
        {
          id: 'c04-l03-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Chia mảng thành k đoạn tối ưu tổng lớn nhất',
          prompt: 'Cho mảng số nguyên không âm `nums` và số nguyên dương `k`. Chia `nums` thành tối đa `k` đoạn con liên tiếp khác rỗng sao cho **tổng lớn nhất của một đoạn** là nhỏ nhất có thể.\nViết hàm `int splitArrayMaxSum(const vector<int>& nums, int k)` bằng Binary Search on Answer.',
          starter: `int splitArrayMaxSum(const vector<int>& nums, int k) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'splitArrayMaxSum({7, 2, 5, 10, 8}, 2)', expect: '18' },
            { name: 'ví dụ 2', expr: 'splitArrayMaxSum({1, 2, 3, 4, 5}, 2)', expect: '9' },
            { name: 'k bằng độ dài mảng', expr: 'splitArrayMaxSum({1, 4, 4}, 3)', expect: '4', hidden: true },
          ],
          hints: [
            'Bài toán này cấu trúc giống hệt bài chở hàng trong k ngày!',
            'lo = *max_element(nums), hi = sum(nums).',
            'Với giới hạn tổng mỗi đoạn là mid, tham lam nhét càng nhiều phần tử vào đoạn hiện tại càng tốt trước khi mở đoạn mới.',
          ],
          solution: `int splitArrayMaxSum(const vector<int>& nums, int k) {
    long long lo = 0, hi = 0;
    for (int x : nums) {
        lo = max(lo, static_cast<long long>(x));
        hi += x;
    }
    long long ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        int parts = 1;
        long long cur = 0;
        for (int x : nums) {
            if (cur + x > mid) {
                parts++;
                cur = 0;
            }
            cur += x;
        }
        if (parts <= k) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    return static_cast<int>(ans);
}
`,
        },
        {
          id: 'c04-l03-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Xếp đồng xu thành bậc thang đầy đủ (Arranging Coins)',
          prompt: 'Bạn có `n` đồng xu (`1 ≤ n ≤ 2^31 - 1`) muốn xếp thành các hàng bậc thang sao cho hàng thứ `i` (`1-based`) có đúng `i` đồng xu. Trả về tổng số hàng **đầy đủ** tối đa xếp được.\nViết hàm `int arrangeCoins(int n)` đạt O(log n) bằng Binary Search (tránh tràn `int`).',
          starter: `int arrangeCoins(int n) {
    return 0;
}
`,
          tests: [
            { name: 'n = 5 (được 2 hàng: 1+2=3)', expr: 'arrangeCoins(5)', expect: '2' },
            { name: 'vừa khít 3 hàng', expr: 'arrangeCoins(6)', expect: '3' },
            { name: 'n lớn tới INT_MAX', expr: 'arrangeCoins(2147483647)', expect: '65535', hidden: true },
          ],
          hints: [
            'Để xây k hàng đầy đủ cần k * (k + 1) / 2 đồng xu.',
            'Tìm k lớn nhất trong [1, n] sao cho 1LL * k * (k + 1) / 2 <= n.',
            'Dùng biến long long cho lo, hi, mid để mid * (mid + 1) không tràn.',
          ],
          solution: `int arrangeCoins(int n) {
    long long lo = 1, hi = n, ans = 0;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long need = mid * (mid + 1) / 2;
        if (need <= n) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return static_cast<int>(ans);
}
`,
        },
        {
          id: 'c04-l03-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Số ngày tối thiểu làm được m bó hoa',
          prompt: 'Cho mảng `bloomDay` gồm `n` bông hoa (bông `i` nở vào ngày `bloomDay[i]`). Bạn cần kết `m` bó hoa, mỗi bó gồm **`k` bông liên tiếp nhau**. Trả về số ngày ít nhất phải chờ (hoặc `-1` nếu tổng số hoa nhỏ hơn `m × k`).\nViết hàm `int minDaysBouquets(const vector<int>& bloomDay, int m, int k)` dùng Binary Search on Answer.',
          starter: `int minDaysBouquets(const vector<int>& bloomDay, int m, int k) {
    return -1;
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'minDaysBouquets({1, 10, 3, 10, 2}, 3, 1)', expect: '3' },
            { name: 'không đủ hoa', expr: 'minDaysBouquets({1, 10, 3, 10, 2}, 3, 2)', expect: '-1' },
            { name: 'cần bó 3 bông liên tiếp', expr: 'minDaysBouquets({7, 7, 7, 7, 12, 7, 7}, 2, 3)', expect: '12', hidden: true },
          ],
          hints: [
            'Nếu 1LL * m * k > bloomDay.size() thì trả -1 ngay từ đầu (nhớ dùng 1LL tránh tràn int).',
            'Viết hàm kiểm tra ok(day): duyệt bloomDay, đếm số bông nở liên tiếp (d <= day); cứ đủ k thì tăng số bó rồi reset đếm về 0 (nếu d > day thì reset về 0).',
            'Nhị phân trong [min(bloomDay), max(bloomDay)] tìm ngày đầu tiên đạt >= m bó.',
          ],
          solution: `int minDaysBouquets(const vector<int>& bloomDay, int m, int k) {
    if (1LL * m * k > static_cast<long long>(bloomDay.size())) return -1;
    int lo = INT_MAX, hi = INT_MIN;
    for (int d : bloomDay) { lo = min(lo, d); hi = max(hi, d); }
    auto ok = [&](int day) {
        int bouquets = 0, streak = 0;
        for (int d : bloomDay) {
            if (d <= day) {
                if (++streak == k) { bouquets++; streak = 0; }
            } else {
                streak = 0;
            }
        }
        return bouquets >= m;
    };
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (ok(mid)) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}
`,
        },
        {
          id: 'c04-l03-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Số chia nhỏ nhất đạt tổng ≤ threshold',
          prompt: 'Cho mảng số nguyên dương `nums` và `threshold` (`|nums| ≤ threshold`). Hãy tìm số nguyên dương `d` **nhỏ nhất** sao cho tổng các thương làm tròn lên `∑ ⌈nums[i] / d⌉ ≤ threshold`.\nViết hàm `int smallestDivisor(const vector<int>& nums, int threshold)` đạt O(n log(maxVal)).',
          starter: `int smallestDivisor(const vector<int>& nums, int threshold) {
    return 1;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'smallestDivisor({1, 2, 5, 9}, 6)', expect: '5' },
            { name: 'cần chia nhỏ hẳn', expr: 'smallestDivisor({44, 22, 33, 11, 1}, 5)', expect: '44' },
            { name: 'threshold rất lớn', expr: 'smallestDivisor({10, 20, 30}, 100)', expect: '1', hidden: true },
          ],
          hints: [
            'Khi d tăng lên thì tổng thương giảm xuống -> tính đơn điệu!',
            'Cộng dồn làm tròn lên số nguyên bằng (x + d - 1) / d (nhớ cộng bằng long long).',
            'Nhị phân trên d trong [1, max(nums)] tìm d đầu tiên có tổng <= threshold.',
          ],
          solution: `int smallestDivisor(const vector<int>& nums, int threshold) {
    int lo = 1, hi = 1;
    for (int x : nums) hi = max(hi, x);
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        long long sum = 0;
        for (int x : nums) sum += (x + mid - 1) / mid;
        if (sum <= threshold) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong `shipWithinDays`, cận dưới `lo` của Binary Search on Answer phải khởi tạo là gì?',
          options: [
            'Khối lượng của kiện hàng nặng nhất (`max(weights)`)',
            '`0`',
            'Trung bình cộng của `weights`',
            'Tổng của `weights` chia cho `days`',
          ],
          answer: 0,
          explain: 'Nếu `cap < max(weights)`, kiện hàng nặng nhất không thể nào đặt lên tàu được!',
        },
        {
          q: 'Để tính ⌈p / s⌉ với `p, s` là hai số nguyên dương trong C++, cách nào chính xác và an toàn nhất?',
          options: [
            '`(0LL + p + s - 1) / s`',
            '`p / s + 1`',
            '`(p + s) / s`',
            '`p / (s - 1)`',
          ],
          answer: 0,
          explain: '`p / s + 1` sẽ sai khi `p` chia hết cho `s`; còn `(0LL + p + s - 1) / s` luôn đúng và không tràn `int`.',
        },
        {
          q: 'Điều kiện tiên quyết để dùng được Binary Search on Answer trên khoảng `[lo, hi]` là gì?',
          options: [
            'Hàm kiểm tra `can(x)` phải có tính đơn điệu (khi vượt một ngưỡng thì toàn bộ một phía đều `true` và phía kia đều `false`)',
            'Mảng đầu vào bắt buộc phải đã sắp xếp tăng dần',
            'Đáp án luôn là số nguyên tố',
            '`hi - lo` phải là lũy thừa của 2',
          ],
          answer: 0,
          explain: 'Tính đơn điệu của hàm điều kiện `can(x)` (không nhất thiết mảng đầu vào phải sort!) cho phép chặt đôi không gian tìm kiếm đáp án.',
        },
      ],
    },

    // ---------------------------------------------------------------- 4.4
    {
      id: 'c04-l04',
      title: 'Chia để trị: Merge Sort & đếm nghịch thế',
      minutes: 25,
      prereq: ['c04-l01'],
      concepts: ['divide-and-conquer', 'merge-sort', 'count-inversions'],
      goals: [
        'Cài đặt gộp 2 nửa đã sắp xếp (Merge step) trong O(n) và viết Merge Sort O(n log n) ổn định',
        'Biết cách đếm số cặp nghịch thế (i < j và a[i] > a[j]) ngay trong bước gộp của Merge Sort',
      ],
      sections: [
        {
          type: 'text',
          md: '**Chia để trị (Divide & Conquer)** gồm 3 bước: (1) Chia bài toán thành các bài toán con nhỏ hơn (thường chia đôi `mid`), (2) Đệ quy giải từng phần, (3) Gộp kết quả.\n\n**Mẹo đếm nghịch thế bằng Merge Sort:** khi gộp nửa trái `[l..mid]` và nửa phải `[mid+1..r]`, nếu chọn phần tử `a[j]` từ nửa phải trước `a[i]` từ nửa trái (tức `a[i] > a[j]`), thì **mọi phần tử từ `i` đến `mid`** ở nửa trái đều lớn hơn `a[j]` → cộng ngay **`mid - i + 1`** cặp nghịch thế trong O(1)!',
        },
        {
          type: 'example',
          title: 'Gộp hai nửa đã sắp xếp và đếm nghịch thế',
          code: `#include <iostream>
#include <vector>
using namespace std;

long long mergeCount(vector<int>& a, int l, int mid, int r, vector<int>& tmp) {
    int i = l, j = mid + 1, k = l;
    long long inv = 0;
    while (i <= mid && j <= r) {
        if (a[i] <= a[j]) tmp[k++] = a[i++];
        else { inv += (mid - i + 1); tmp[k++] = a[j++]; }
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int p = l; p <= r; ++p) a[p] = tmp[p];
    return inv;
}

int main() {
    vector<int> a = {2, 4, 1, 3, 5}, tmp(5);
    // Giả sử [2,4] và [1,3,5] đã sort riêng ở 2 nửa [0..1] và [2..4]
    cout << "Inversions across halves: " << mergeCount(a, 0, 1, 4, tmp) << '\\n';
    return 0;
}`,
          output: 'Inversions across halves: 3',
        },
      ],
      exercises: [
        {
          id: 'c04-l04-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Gộp hai mảng đã sắp xếp tại chỗ',
          prompt: 'Cho mảng `nums1` có kích thước `m + n` (chỉ `m` phần tử đầu có giá trị hợp lệ, `n` ô cuối toàn `0`) và `nums2` có `n` phần tử. Cả hai đều đã sắp xếp không giảm. Hãy gộp `nums2` vào `nums1` tại chỗ theo thứ tự không giảm.\nViết hàm `void mergeSorted(vector<int>& nums1, int m, const vector<int>& nums2, int n)` với O(m + n) thời gian, O(1) bộ nhớ.',
          starter: `void mergeSorted(vector<int>& nums1, int m, const vector<int>& nums2, int n) {
    // Mẹo: điền từ cuối mảng (m + n - 1) về đầu để không ghi đè nums1!
}
`,
          tests: [
            { name: 'ví dụ 1', expr: '[&]{ vector<int> a = {1,2,3,0,0,0}; mergeSorted(a, 3, {2,5,6}, 3); return a; }()', expect: '{1, 2, 2, 3, 5, 6}' },
            { name: 'm = 0', expr: '[&]{ vector<int> a = {0}; mergeSorted(a, 0, {1}, 1); return a; }()', expect: '{1}' },
            { name: 'n = 0', expr: '[&]{ vector<int> a = {1}; mergeSorted(a, 1, {}, 0); return a; }()', expect: '{1}', hidden: true },
          ],
          hints: [
            'Đặt i = m - 1, j = n - 1, k = m + n - 1.',
            'So sánh nums1[i] và nums2[j], lấy số LỚN hơn điền vào nums1[k--].',
            'Sau vòng lặp chính, nếu j >= 0 thì chép nốt các phần tử còn lại của nums2.',
          ],
          solution: `void mergeSorted(vector<int>& nums1, int m, const vector<int>& nums2, int n) {
    int i = m - 1, j = n - 1, k = m + n - 1;
    while (i >= 0 && j >= 0) {
        if (nums1[i] > nums2[j]) nums1[k--] = nums1[i--];
        else nums1[k--] = nums2[j--];
    }
    while (j >= 0) nums1[k--] = nums2[j--];
}
`,
        },
        {
          id: 'c04-l04-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Tự cài đặt Merge Sort',
          prompt: 'Không dùng `std::sort`, tự cài đặt thuật toán **Merge Sort** để sắp xếp mảng `nums` tăng dần trong O(n log n) thời gian ở **mọi** trường hợp.\nViết hàm `vector<int> mergeSortArray(vector<int> nums)`.',
          starter: `vector<int> mergeSortArray(vector<int> nums) {
    // Dùng 1 mảng tmp dùng chung cho toàn bộ đệ quy để đỡ cấp phát nhiều lần!
    return nums;
}
`,
          tests: [
            { name: 'mảng ngẫu nhiên', expr: 'mergeSortArray({5, 2, 3, 1})', expect: '{1, 2, 3, 5}' },
            { name: 'có trùng lặp và âm', expr: 'mergeSortArray({5, 1, 1, -2, 0, 0})', expect: '{-2, 0, 0, 1, 1, 5}' },
            { name: 'mảng rỗng', expr: 'mergeSortArray({})', expect: '{}', hidden: true },
          ],
          hints: [
            'Tạo một vector<int> tmp(nums.size()) dùng lại ở mọi mức đệ quy thay vì cấp phát vector mới trong hàm merge.',
            'Hàm đệ quy ms(l, r): nếu l >= r return; chia đôi mid = l + (r - l) / 2 rồi gọi ms(l, mid) và ms(mid + 1, r).',
            'Gộp hai nửa [l..mid] và [mid+1..r] vào tmp bằng phép so sánh <= (giữ tính ổn định), sau đó chép tmp[l..r] lại vào nums.',
          ],
          solution: `vector<int> mergeSortArray(vector<int> nums) {
    int n = static_cast<int>(nums.size());
    if (n <= 1) return nums;
    vector<int> tmp(n);
    auto sortRec = [&](auto& self, int l, int r) -> void {
        if (l >= r) return;
        int mid = l + (r - l) / 2;
        self(self, l, mid);
        self(self, mid + 1, r);
        int i = l, j = mid + 1, k = l;
        while (i <= mid && j <= r) {
            tmp[k++] = (nums[i] <= nums[j]) ? nums[i++] : nums[j++];
        }
        while (i <= mid) tmp[k++] = nums[i++];
        while (j <= r) tmp[k++] = nums[j++];
        for (int p = l; p <= r; ++p) nums[p] = tmp[p];
    };
    sortRec(sortRec, 0, n - 1);
    return nums;
}
`,
        },
        {
          id: 'c04-l04-e3',
          difficulty: 'medium',
          level: 3,
          title: 'Đếm số cặp nghịch thế (Count Inversions)',
          prompt: 'Một cặp chỉ số (i, j) gọi là **nghịch thế** nếu i < j và `nums[i] > nums[j]`. Viết hàm `long long countInversions(vector<int> nums)` đếm tổng số cặp nghịch thế của mảng trong độ phức tạp **O(n log n)**.',
          starter: `long long countInversions(vector<int> nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'countInversions({2, 4, 1, 3, 5})', expect: '3LL' },
            { name: 'mảng giảm dần', expr: 'countInversions({5, 4, 3, 2, 1})', expect: '10LL' },
            { name: 'đã tăng dần', expr: 'countInversions({1, 2, 2, 3})', expect: '0LL', hidden: true },
          ],
          hints: [
            'Dùng Merge Sort: tổng nghịch thế = nghịch thế nửa trái + nghịch thế nửa phải + nghịch thế khi gộp.',
            'Khi gộp [l..mid] và [mid+1..r]: nếu nums[i] <= nums[j] thì không tạo nghịch thế (dùng <= để bằng nhau không tính!).',
            'Nếu nums[i] > nums[j], cộng (mid - i + 1) vào ans rồi lấy nums[j++].',
          ],
          solution: `long long countInversions(vector<int> nums) {
    int n = static_cast<int>(nums.size());
    if (n <= 1) return 0;
    vector<int> tmp(n);
    auto solve = [&](auto& self, int l, int r) -> long long {
        if (l >= r) return 0;
        int mid = l + (r - l) / 2;
        long long inv = self(self, l, mid) + self(self, mid + 1, r);
        int i = l, j = mid + 1, k = l;
        while (i <= mid && j <= r) {
            if (nums[i] <= nums[j]) {
                tmp[k++] = nums[i++];
            } else {
                inv += (mid - i + 1);
                tmp[k++] = nums[j++];
            }
        }
        while (i <= mid) tmp[k++] = nums[i++];
        while (j <= r) tmp[k++] = nums[j++];
        for (int p = l; p <= r; ++p) nums[p] = tmp[p];
        return inv;
    };
    return solve(solve, 0, n - 1);
}
`,
        },
        {
          id: 'c04-l04-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Lũy thừa nhanh chia dư (Binary Exponentiation)',
          prompt: 'Cho `base ≥ 0`, `exp ≥ 0` (`exp ≤ 10^18`) và `mod ≥ 1` (`mod ≤ 10^9`). Tính `(base ^ exp) % mod` trong **O(log exp)** bằng Chia để trị / Lũy thừa nhị phân (nhớ `mod == 1` trả `0`).\nViết hàm `long long modPow(long long base, long long exp, long long mod)`.',
          starter: `long long modPow(long long base, long long exp, long long mod) {
    return 0;
}
`,
          tests: [
            { name: '2^10 mod 1000', expr: 'modPow(2, 10, 1000)', expect: '24LL' },
            { name: 'mũ 0', expr: 'modPow(12345, 0, 1000000007)', expect: '1LL' },
            { name: 'số mũ cực lớn 10^15', expr: 'modPow(3, 1000000000000000LL, 1000000007)', expect: '468606845LL', hidden: true },
          ],
          hints: [
            'Khởi tạo res = 1 % mod; base %= mod;',
            'Trong khi exp > 0: nếu exp & 1 thì res = (res * base) % mod.',
            'Sau đó luôn nhân đôi cơ số và chia đôi số mũ: base = (base * base) % mod; exp >>= 1;',
          ],
          solution: `long long modPow(long long base, long long exp, long long mod) {
    long long res = 1 % mod;
    base %= mod;
    if (base < 0) base += mod;
    while (exp > 0) {
        if (exp & 1LL) res = (res * base) % mod;
        base = (base * base) % mod;
        exp >>= 1;
    }
    return res;
}
`,
        },
        {
          id: 'c04-l04-e5',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tổng đoạn con lớn nhất bằng Chia để trị (O(n log n))',
          prompt: 'Cho mảng số nguyên `nums` (có thể chứa số âm, không rỗng). Tìm tổng lớn nhất của một đoạn con liên tiếp không rỗng bằng kỹ thuật **Chia để trị** (kết hợp nửa trái, nửa phải và đoạn vắt qua điểm `mid`).\nViết hàm `int maxSubarrayDC(const vector<int>& nums)`.',
          starter: `int maxSubarrayDC(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ kinh điển', expr: 'maxSubarrayDC({-2, 1, -3, 4, -1, 2, 1, -5, 4})', expect: '6' },
            { name: 'toàn số âm', expr: 'maxSubarrayDC({-5, -2, -9})', expect: '-2' },
            { name: '1 phần tử', expr: 'maxSubarrayDC({7})', expect: '7', hidden: true },
          ],
          hints: [
            'Hàm đệ quy solve(l, r): nếu l == r trả về nums[l].',
            'Chia làm 2 nửa solve(l, mid) và solve(mid + 1, r).',
            'Tính đoạn vắt ngang mid: duyệt từ mid xuống l lấy bestLeft (suffix max), từ mid + 1 lên r lấy bestRight (prefix max); đáp án qua giữa là bestLeft + bestRight.',
          ],
          solution: `int maxSubarrayDC(const vector<int>& nums) {
    auto solve = [&](auto& self, int l, int r) -> int {
        if (l == r) return nums[l];
        int mid = l + (r - l) / 2;
        int leftAns = self(self, l, mid);
        int rightAns = self(self, mid + 1, r);
        int sumL = 0, bestL = INT_MIN;
        for (int i = mid; i >= l; --i) {
            sumL += nums[i];
            bestL = max(bestL, sumL);
        }
        int sumR = 0, bestR = INT_MIN;
        for (int i = mid + 1; i <= r; ++i) {
            sumR += nums[i];
            bestR = max(bestR, sumR);
        }
        return max({leftAns, rightAns, bestL + bestR});
    };
    return solve(solve, 0, static_cast<int>(nums.size()) - 1);
}
`,
        },
      ],
      quiz: [
        {
          q: 'So với Quick Sort chuẩn, ưu điểm lớn nhất của Merge Sort là gì?',
          options: [
            'Đảm bảo độ phức tạp O(n log n) ở cả trường hợp xấu nhất và là thuật toán sắp xếp ổn định (stable)',
            'Chỉ tốn O(1) bộ nhớ phụ',
            'Nhanh hơn O(n) trên mọi mảng',
            'Không cần dùng đệ quy hoặc vòng lặp',
          ],
          answer: 0,
          explain: 'Quick Sort truyền thống có thể rơi xuống O(n²) nếu chọn chốt tệ, còn Merge Sort luôn là O(n log n) và giữ nguyên thứ tự các phần tử bằng nhau (`<=`).',
        },
        {
          q: 'Tại sao trong `mergeSortArray` nên tạo một mảng `tmp` kích thước `n` ở ngoài rồi truyền vào thay vì tạo vector mới mỗi lần gọi `merge`?',
          options: [
            'Tránh cấp phát bộ nhớ heap O(n) lần, giảm hệ số hằng số và giữ tổng bộ nhớ đỉnh ở O(n) sạch sẽ',
            'Vì C++17 không cho tạo `vector` bên trong hàm đệ quy',
            'Để biến độ phức tạp thành O(1)',
            'Nếu không truyền thì không sort được số âm',
          ],
          answer: 0,
          explain: 'Cấp phát 1 lần ở ngoài giúp tiết kiệm hàng chục nghìn lời gọi `new/delete` khi đệ quy sâu.',
        },
        {
          q: 'Trong bước đếm nghịch thế khi gộp hai nửa đã sắp xếp, nếu `nums[i] == nums[j]` ta phải chọn nhánh nào?',
          options: [
            'Lấy `nums[i++]` từ nửa trái trước (không cộng nghịch thế)',
            'Lấy `nums[j++]` từ nửa phải trước và cộng `mid - i + 1`',
            'Bỏ qua cả hai phần tử',
            'Nhánh nào cũng cho kết quả giống nhau',
          ],
          answer: 0,
          explain: 'Hai phần tử bằng nhau KHÔNG tạo nghịch thế (`>`), nên phải dùng `nums[i] <= nums[j]` để lấy bên trái trước.',
        },
      ],
    },
  ],
  project: {
    id: 'c04-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 4: Đặt k trạm thu phát sóng xa nhau nhất (Aggressive Cows)',
    prompt: 'Cho mảng tọa độ các vị trí có thể đặt trạm `positions` (n ≤ 10^5) và số lượng trạm `k` (2 ≤ k ≤ n). Hãy chọn `k` vị trí trong `positions` để đặt trạm sao cho **khoảng cách nhỏ nhất giữa hai trạm bất kỳ là LỚN NHẤT có thể**.\n\nVí dụ: `positions = {1, 2, 8, 4, 9}, k = 3` → đặt tại `{1, 4, 8}` (hoặc `{1, 4, 9}`), khoảng cách nhỏ nhất lớn nhất là `3`.\n\nViết hàm `int maxMinDistance(vector<int> positions, int k)` bằng **Sort + Binary Search on Answer** trong O(n log n + n log(range)).',
    starter: `int maxMinDistance(vector<int> positions, int k) {
    // 1. Sort positions tăng dần
    // 2. Binary search trên khoảng cách [1, positions.back() - positions.front()]
    return 0;
}
`,
    tests: [
      { name: 'ví dụ 1', expr: 'maxMinDistance({1, 2, 8, 4, 9}, 3)', expect: '3' },
      { name: 'k bằng 2', expr: 'maxMinDistance({5, 4, 3, 2, 1, 1000000000}, 2)', expect: '999999999' },
      { name: 'k bằng n', expr: 'maxMinDistance({1, 4, 10, 20}, 4)', expect: '3' },
      { name: 'tọa độ trùng nhau', expr: 'maxMinDistance({1, 2, 2, 5, 8}, 3)', expect: '3', hidden: true },
    ],
    hints: [
      'Sắp xếp positions tăng dần trước.',
      'Với khoảng cách thử d = mid, kiểm tra tham lam: đặt trạm đầu ở positions[0], sau đó mỗi khi gặp positions[i] - lastPos >= d thì đặt thêm trạm mới và cập nhật lastPos = positions[i].',
      'Nếu đặt được >= k trạm thì tăng khoảng cách thử lên (ans = mid; lo = mid + 1), ngược lại giảm hi = mid - 1.',
    ],
    solution: `int maxMinDistance(vector<int> positions, int k) {
    sort(positions.begin(), positions.end());
    long long lo = 0, hi = static_cast<long long>(positions.back()) - positions.front();
    long long ans = 0;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        int placed = 1;
        long long last = positions[0];
        for (size_t i = 1; i < positions.size(); ++i) {
            if (static_cast<long long>(positions[i]) - last >= mid) {
                placed++;
                last = positions[i];
                if (placed >= k) break;
            }
        }
        if (placed >= k) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return static_cast<int>(ans);
}
`,
  },
};
