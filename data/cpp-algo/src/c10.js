/* Xưởng Thuật toán C++ · Chương 10: Quy hoạch động (Dynamic Programming). */
'use strict';

module.exports = {
  id: 'c10',
  part: 'algo',
  no: 10,
  title: 'Quy hoạch động (Dynamic Programming)',
  summary: 'Tư duy từng bước DP 1D (Memoization -> Tabulation -> tối ưu O(1) bộ nhớ), bài toán Đổi tiền & Balo 0/1 (chiều duyệt ngược/xuôi), DP 2D trên lưới và LCS/LIS.',
  lessons: [
    // ---------------------------------------------------------------- 10.1
    {
      id: 'c10-l01',
      title: 'DP 1 chiều: từ Memoization sang Tabulation tối ưu bộ nhớ',
      minutes: 25,
      prereq: ['c09-l01'],
      concepts: ['dp-1d', 'memoization-vs-tabulation', 'space-optimization', 'house-robber'],
      goals: [
        'Xác định **Trạng thái (`dp[i]`)**, **Công thức chuyển**, và **Giá trị cơ sở** cho bài DP 1D',
        'Rút gọn bộ nhớ từ O(n) xuống **O(1)** khi `dp[i]` chỉ phụ thuộc `dp[i-1]` và `dp[i-2]`',
      ],
      sections: [
        {
          type: 'text',
          md: 'Quy hoạch động giải các bài toán có **bài toán con gối nhau** và **cấu trúc con tối ưu**. Cách học nhanh nhất theo 3 bước:\n1. **Định nghĩa ý nghĩa `dp[i]` thật rõ bằng lời** (vd: *số tiền tối đa trộm được từ nhà `0..i`*). \n2. **Viết công thức chuyển:** tại bước `i` có các lựa chọn nào? (House Robber: hoặc bỏ qua nhà `i` giữ `dp[i-1]`, hoặc trộm nhà `i` cộng `dp[i-2] + nums[i]`).\n3. **Tối ưu bộ nhớ:** nếu chỉ cần 2 giá trị trước (`prev2, prev1`), thay mảng `dp` bằng 2 biến nguyên!',
        },
        {
          type: 'compare',
          leftLabel: 'Tabulation dùng mảng O(n)',
          rightLabel: 'Tối ưu 2 biến O(1) bộ nhớ',
          left: `vector<int> dp(n + 1, 0);
dp[0] = 1; dp[1] = 1;
for (int i = 2; i <= n; ++i) {
    dp[i] = dp[i - 1] + dp[i - 2];
}
return dp[n];`,
          right: `int prev2 = 1, prev1 = 1;
for (int i = 2; i <= n; ++i) {
    int cur = prev1 + prev2;
    prev2 = prev1;
    prev1 = cur;
}
return prev1;`,
          note: 'Phỏng vấn hay hỏi: "Bạn tối ưu bộ nhớ O(n) thành O(1) được không?". Khi đó chỉ cần giữ `prev2` (`dp[i-2]`) và `prev1` (`dp[i-1]`).',
        },
        {
          type: 'example',
          title: 'House Robber từ trái sang phải trong O(1) bộ nhớ',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {2, 7, 9, 3, 1};
    int prev2 = 0, prev1 = 0;
    for (int x : nums) {
        int cur = max(prev1, prev2 + x);
        prev2 = prev1;
        prev1 = cur;
    }
    cout << "Max robbed = " << prev1 << '\\n';
    return 0;
}`,
          output: 'Max robbed = 12',
        },
      ],
      exercises: [
        {
          id: 'c10-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Leo cầu thang (Climbing Stairs)',
          prompt: 'Có cầu thang gồm `n` bậc (1 ≤ n ≤ 45). Mỗi lần bạn có thể bước lên `1` bậc hoặc `2` bậc. Hỏi có bao nhiêu cách khác nhau để leo lên tới đỉnh bậc thứ `n`?\nViết hàm `int climbStairs(int n)` trong O(n) thời gian và O(1) bộ nhớ.',
          starter: `int climbStairs(int n) {
    return 0;
}
`,
          tests: [
            { name: 'n = 2', expr: 'climbStairs(2)', expect: '2' },
            { name: 'n = 3', expr: 'climbStairs(3)', expect: '3' },
            { name: 'n = 5', expr: 'climbStairs(5)', expect: '8' },
            { name: 'n = 1', expr: 'climbStairs(1)', expect: '1', hidden: true },
          ],
          hints: [
            'Để tới bậc i, bước cuối cùng chỉ có thể xuất phát từ bậc i - 1 hoặc bậc i - 2.',
            'Vì vậy dp[i] = dp[i - 1] + dp[i - 2] (dãy Fibonacci với dp[0] = 1, dp[1] = 1).',
            'Dùng 2 biến a = 1, b = 1 cập nhật trong vòng lặp i = 2..n.',
          ],
          solution: `int climbStairs(int n) {
    if (n <= 1) return 1;
    int prev2 = 1, prev1 = 1;
    for (int i = 2; i <= n; ++i) {
        int cur = prev1 + prev2;
        prev2 = prev1;
        prev1 = cur;
    }
    return prev1;
}
`,
        },
        {
          id: 'c10-l01-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Leo cầu thang chi phí nhỏ nhất',
          prompt: 'Mỗi bậc thang `i` (`0..n-1`) có phí `cost[i]`. Khi trả phí ở bậc `i`, bạn được bước lên `1` hoặc `2` bậc. Bạn có thể bắt đầu từ bậc `0` hoặc bậc `1`. Đỉnh cầu thang nằm ở vị trí **`n`** (sau bậc cuối `n - 1`).\nViết hàm `int minCostClimbingStairs(const vector<int>& cost)` trả về tổng chi phí nhỏ nhất.',
          starter: `int minCostClimbingStairs(const vector<int>& cost) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'minCostClimbingStairs({10, 15, 20})', expect: '15' },
            { name: 'ví dụ 2', expr: 'minCostClimbingStairs({1, 100, 1, 1, 1, 100, 1, 1, 100, 1})', expect: '6' },
            { name: '2 bậc', expr: 'minCostClimbingStairs({5, 3})', expect: '3', hidden: true },
          ],
          hints: [
            'Đặt dp[i] là chi phí nhỏ nhất để đứng tới bậc i (không tính phí bước tiếp từ i).',
            'dp[0] = 0, dp[1] = 0 (được đứng miễn phí ở 0 hoặc 1).',
            'Với i từ 2 tới n: dp[i] = min(dp[i - 1] + cost[i - 1], dp[i - 2] + cost[i - 2]).',
          ],
          solution: `int minCostClimbingStairs(const vector<int>& cost) {
    int n = static_cast<int>(cost.size());
    int prev2 = 0, prev1 = 0;
    for (int i = 2; i <= n; ++i) {
        int cur = min(prev1 + cost[i - 1], prev2 + cost[i - 2]);
        prev2 = prev1;
        prev1 = cur;
    }
    return prev1;
}
`,
        },
        {
          id: 'c10-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Trộm nhà không liền kề (House Robber)',
          prompt: 'Cho mảng `nums` là số tiền ở mỗi ngôi nhà dọc theo một con phố. Bạn không được trộm hai ngôi nhà liền kề nhau (chuông báo động sẽ kêu). Tìm số tiền tối đa có thể lấy.\nViết hàm `int houseRobber(const vector<int>& nums)` trong O(n) thời gian, O(1) bộ nhớ.',
          starter: `int houseRobber(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'houseRobber({1, 2, 3, 1})', expect: '4' },
            { name: 'ví dụ 2', expr: 'houseRobber({2, 7, 9, 3, 1})', expect: '12' },
            { name: 'cần bỏ 2 nhà giữa', expr: 'houseRobber({2, 1, 1, 2})', expect: '4', hidden: true },
          ],
          hints: [
            'Tại ngôi nhà có giá trị x: nếu trộm nó thì cộng vào prev2 (nhà cách 2 bước); nếu bỏ qua nó thì giữ prev1.',
            'cur = max(prev1, prev2 + x).',
            'Cập nhật prev2 = prev1; prev1 = cur.',
          ],
          solution: `int houseRobber(const vector<int>& nums) {
    int prev2 = 0, prev1 = 0;
    for (int x : nums) {
        int cur = max(prev1, prev2 + x);
        prev2 = prev1;
        prev1 = cur;
    }
    return prev1;
}
`,
        },
        {
          id: 'c10-l01-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Số cách giải mã chuỗi số (Decode Ways)',
          prompt: 'Một thông điệp chữ cái `A..Z` được mã hóa thành số `1..26` (`\'A\' -> "1"`, ..., `\'Z\' -> "26"`). Cho một chuỗi chỉ gồm chữ số `s`, hãy đếm số cách giải mã hợp lệ khác nhau (chú ý `"06"` KHÔNG hợp lệ vì không có số 0 đứng đầu!).\nViết hàm `int numDecodings(const string& s)`.',
          starter: `int numDecodings(const string& s) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'numDecodings("12")', expect: '2' },
            { name: 'ví dụ 2', expr: 'numDecodings("226")', expect: '3' },
            { name: 'bắt đầu bằng 0 không hợp lệ', expr: 'numDecodings("06")', expect: '0' },
            { name: 'số 0 kẹp ở giữa hợp lệ (10, 20)', expr: 'numDecodings("2101")', expect: '1', hidden: true },
          ],
          hints: [
            'Nếu s rỗng hoặc s[0] == \'0\' thì trả 0 ngay.',
            'Đặt dp[i] là số cách giải mã tiền tố độ dài i (dp[0] = 1, dp[1] = 1).',
            'Tại i >= 2: nếu s[i - 1] != \'0\', cộng dp[i - 1]; nếu hai chữ số s[i - 2..i - 1] nằm trong [10, 26], cộng thêm dp[i - 2].',
          ],
          solution: `int numDecodings(const string& s) {
    int n = static_cast<int>(s.size());
    if (n == 0 || s[0] == '0') return 0;
    int prev2 = 1, prev1 = 1;
    for (int i = 2; i <= n; ++i) {
        int cur = 0;
        if (s[i - 1] != '0') cur += prev1;
        int two = (s[i - 2] - '0') * 10 + (s[i - 1] - '0');
        if (two >= 10 && two <= 26) cur += prev2;
        prev2 = prev1;
        prev1 = cur;
    }
    return prev1;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong bài *House Robber*, điều gì giúp ta tối ưu bộ nhớ từ O(n) xuống O(1)?',
          options: [
            'Vì công thức chuyển `dp[i] = max(dp[i-1], dp[i-2] + nums[i])` chỉ phụ thuộc đúng 2 trạng thái liền trước',
            'Vì mảng `nums` chỉ toàn số dương',
            'Vì chỉ có tối đa 2 ngôi nhà',
            'Vì chỉ cần lấy tổng các vị trí chẵn hoặc lẻ',
          ],
          answer: 0,
          explain: 'Lưu ý: bài `{2, 1, 1, 2}` đáp án là `2 + 2 = 4` (cách nhau 2 nhà!), nên cách "chẵn vs lẻ" bị sai, phải dùng DP `max(prev1, prev2 + x)`.',
        },
        {
          q: 'Với chuỗi `"106"` trong bài *Decode Ways*, kết quả là bao nhiêu?',
          options: ['`1` (chỉ có `"10" + "6"`, vì `"1" + "06"` không hợp lệ)', '`2`', '`0`', '`3`'],
          answer: 0,
          explain: 'Khi `s[i-1] == \'0\'`, không giải mã 1 chữ số được (`cur` không cộng `prev1`), chỉ ghép được cặp `"10"` (nếu là `10` hoặc `20`).',
        },
        {
          q: 'Vì sao Tabulation (bottom-up) thường được ưa chuộng hơn đệ quy có nhớ (top-down) trên mảng rất dài trong C++?',
          options: [
            'Tránh tốn chi phí gọi hàm đệ quy và nguy cơ tràn Stack (Stack Overflow) khi n = 10^5, đồng thời dễ tối ưu bộ nhớ thành O(1)',
            'Vì đệ quy có nhớ có độ phức tạp thời gian tệ hơn O(n)',
            'Vì C++ không hỗ trợ mảng 1 chiều trong đệ quy',
            'Vì Tabulation tự động chạy đa luồng',
          ],
          answer: 0,
          explain: 'Vòng lặp bottom-up thân thiện cache CPU, không tốn frame đệ quy trên stack.',
        },
      ],
    },

    // ---------------------------------------------------------------- 10.2
    {
      id: 'c10-l02',
      title: 'DP Đổi tiền & Balo 0/1 (Knapsack)',
      minutes: 25,
      prereq: ['c10-l01'],
      concepts: ['knapsack-01', 'unbounded-knapsack', 'coin-change', 'reverse-vs-forward-loop'],
      goals: [
        'Phân biệt cốt lõi giữa **0/1 Knapsack (mỗi món tối đa 1 lần → duyệt tổng GIẢM DẦN)** và **Unbounded Knapsack (dùng vô hạn → duyệt tổng TĂNG DẦN)**',
        'Phân biệt bài **Đếm tổ hợp (vòng `coin` ở ngoài, `s` ở trong)** vs **Đếm hoán vị**',
      ],
      sections: [
        {
          type: 'text',
          md: 'Quy tắc vàng giúp không bao giờ nhầm chiều vòng lặp ở nhóm bài Balo / Đổi tiền:\n1. **Mỗi phần tử chỉ được dùng TỐI ĐA 1 LẦN (0/1 Knapsack, Partition Equal Subset Sum):** duyệt `s` từ **`W` GIẢM VỀ `w[i]`** (`for (int s = W; s >= w[i]; --s)`), để `dp[s - w[i]]` luôn là giá trị từ các món **trước đó**, không cộng lặp chính món `i`!\n2. **Mỗi phần tử được dùng VÔ HẠN LẦN (Coin Change):** duyệt `s` từ **`c` TĂNG LÊN `amount`** (`for (int s = c; s <= amount; ++s)`), để được phép dùng tiếp đồng xu `c` nhiều lần!',
        },
        {
          type: 'compare',
          leftLabel: '0/1 Knapsack: s GIẢM DẦN',
          rightLabel: 'Unbounded (Coin Change): s TĂNG DẦN',
          left: `vector<bool> dp(target + 1, false);
dp[0] = true;
for (int x : nums) {
    for (int s = target; s >= x; --s) { // NGƯỢC!
        if (dp[s - x]) dp[s] = true;
    }
}`,
          right: `vector<int> dp(amount + 1, INF);
dp[0] = 0;
for (int c : coins) {
    for (int s = c; s <= amount; ++s) { // XUÔI!
        dp[s] = min(dp[s], dp[s - c] + 1);
    }
}`,
          note: 'Chỉ khác đúng chiều chạy của vòng lặp trong! Nếu làm 0/1 mà viết vòng `for` tăng dần, một món đồ có thể bị nhét vào balo nhiều lần!',
        },
        {
          type: 'example',
          title: 'Coin Change tối ưu bằng DP 1 chiều',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> coins = {1, 2, 5};
    int amount = 11, INF = amount + 1;
    vector<int> dp(amount + 1, INF);
    dp[0] = 0;
    for (int c : coins) {
        for (int s = c; s <= amount; ++s) {
            dp[s] = min(dp[s], dp[s - c] + 1);
        }
    }
    cout << "Min coins = " << (dp[amount] > amount ? -1 : dp[amount]) << '\\n';
    return 0;
}`,
          output: 'Min coins = 3',
        },
      ],
      exercises: [
        {
          id: 'c10-l02-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Đổi tiền ít đồng xu nhất (Coin Change)',
          prompt: 'Cho các mệnh giá đồng xu `coins` (số lượng mỗi loại không giới hạn) và số tiền `amount`. Tìm số lượng đồng xu **ít nhất** để đổi ra đúng `amount`; nếu không đổi được trả về `-1`.\nViết hàm `int coinChange(const vector<int>& coins, int amount)`.',
          starter: `int coinChange(const vector<int>& coins, int amount) {
    return -1;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'coinChange({1, 2, 5}, 11)', expect: '3' },
            { name: 'không đổi được', expr: 'coinChange({2}, 3)', expect: '-1' },
            { name: 'amount = 0', expr: 'coinChange({1}, 0)', expect: '0' },
            { name: 'tránh tham lam sai (1,3,4 đổi 6)', expr: 'coinChange({1, 3, 4}, 6)', expect: '2', hidden: true },
          ],
          hints: [
            'Khởi tạo vector<int> dp(amount + 1, amount + 1); dp[0] = 0; (dùng amount + 1 làm vô cùng để cộng 1 không bị tràn INT_MAX!).',
            'Với mỗi c : coins, lặp s từ c đến amount: dp[s] = min(dp[s], dp[s - c] + 1).',
            'Cuối cùng trả về dp[amount] > amount ? -1 : dp[amount].',
          ],
          solution: `int coinChange(const vector<int>& coins, int amount) {
    int INF = amount + 1;
    vector<int> dp(amount + 1, INF);
    dp[0] = 0;
    for (int c : coins) {
        for (int s = c; s <= amount; ++s) {
            dp[s] = min(dp[s], dp[s - c] + 1);
        }
    }
    return dp[amount] > amount ? -1 : dp[amount];
}
`,
        },
        {
          id: 'c10-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Chia mảng thành hai phần tổng bằng nhau',
          prompt: 'Cho mảng số nguyên dương `nums`. Kiểm tra xem có thể chia `nums` thành hai tập con sao cho tổng các phần tử ở hai tập bằng nhau hay không.\nViết hàm `bool canPartition(const vector<int>& nums)`.',
          starter: `bool canPartition(const vector<int>& nums) {
    return false;
}
`,
          tests: [
            { name: 'chia được', expr: 'canPartition({1, 5, 11, 5})', expect: 'true' },
            { name: 'không chia được', expr: 'canPartition({1, 2, 3, 5})', expect: 'false' },
            { name: 'tổng lẻ', expr: 'canPartition({2, 2, 3})', expect: 'false', hidden: true },
          ],
          hints: [
            'Tính tổng toàn mảng sum. Nếu sum % 2 != 0 thì trả false ngay.',
            'Bài toán quy về Subset Sum 0/1 với target = sum / 2.',
            'Dùng vector<bool> dp(target + 1, false); dp[0] = true; với mỗi x trong nums, duyệt s từ target GIẢM VỀ x!',
          ],
          solution: `bool canPartition(const vector<int>& nums) {
    int total = accumulate(nums.begin(), nums.end(), 0);
    if (total & 1) return false;
    int target = total / 2;
    vector<bool> dp(target + 1, false);
    dp[0] = true;
    for (int x : nums) {
        for (int s = target; s >= x; --s) {
            if (dp[s - x]) dp[s] = true;
        }
        if (dp[target]) return true;
    }
    return dp[target];
}
`,
        },
        {
          id: 'c10-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Balo 0/1 kinh điển (0/1 Knapsack)',
          prompt: 'Có `n` món đồ, món `i` nặng `weights[i]` và có giá trị `values[i]`. Bạn có một chiếc balo sức chứa tối đa `W` (mỗi món chỉ được chọn tối đa 1 lần). Hãy tìm tổng giá trị lớn nhất có thể mang theo.\nViết hàm `int knapsack01(const vector<int>& weights, const vector<int>& values, int W)` trong O(n · W) thời gian và O(W) bộ nhớ.',
          starter: `int knapsack01(const vector<int>& weights, const vector<int>& values, int W) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'knapsack01({1, 3, 4, 5}, {1, 4, 5, 7}, 7)', expect: '9' },
            { name: 'tổng trọng lượng vừa khít', expr: 'knapsack01({2, 3, 4}, {3, 4, 5}, 5)', expect: '7' },
            { name: 'không món nào vừa balo', expr: 'knapsack01({10, 20}, {100, 200}, 5)', expect: '0', hidden: true },
          ],
          hints: [
            'Khởi tạo vector<int> dp(W + 1, 0).',
            'Với mỗi món i: duyệt sức chứa cap từ W GIẢM VỀ weights[i].',
            'dp[cap] = max(dp[cap], dp[cap - weights[i]] + values[i]).',
          ],
          solution: `int knapsack01(const vector<int>& weights, const vector<int>& values, int W) {
    vector<int> dp(W + 1, 0);
    for (size_t i = 0; i < weights.size(); ++i) {
        int w = weights[i], v = values[i];
        for (int cap = W; cap >= w; --cap) {
            dp[cap] = max(dp[cap], dp[cap - w] + v);
        }
    }
    return dp[W];
}
`,
        },
        {
          id: 'c10-l02-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Đếm số cách đổi tiền (Coin Change II)',
          prompt: 'Cho số tiền `amount` và mảng các mệnh giá phân biệt `coins` (dùng không giới hạn số lượng). Đếm tổng số **tổ hợp** cách chọn đồng xu có tổng đúng bằng `amount` (`1+2` và `2+1` tính là 1 cách).\nViết hàm `int changeWays(int amount, const vector<int>& coins)`.',
          starter: `int changeWays(int amount, const vector<int>& coins) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'changeWays(5, {1, 2, 5})', expect: '4' },
            { name: 'không đổi được', expr: 'changeWays(3, {2})', expect: '0' },
            { name: 'amount = 0', expr: 'changeWays(0, {1, 2})', expect: '1', hidden: true },
          ],
          hints: [
            'Để đếm TỔ HỢP (không phân biệt thứ tự đồng xu), phải đặt vòng for (int c : coins) ở NGOÀI và vòng for (int s = c; s <= amount; ++s) ở TRONG!',
            'dp[0] = 1; cập nhật dp[s] += dp[s - c].',
            'Dùng unsigned long long hoặc long long cho dp để tránh tràn trung gian khi cộng các cách.',
          ],
          solution: `int changeWays(int amount, const vector<int>& coins) {
    vector<unsigned long long> dp(amount + 1, 0);
    dp[0] = 1;
    for (int c : coins) {
        for (int s = c; s <= amount; ++s) {
            dp[s] += dp[s - c];
        }
    }
    return static_cast<int>(dp[amount]);
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong Balo 0/1 dùng mảng 1 chiều `dp[0..W]`, điều gì xảy ra nếu bạn duyệt `cap` TĂNG DẦN từ `weights[i]` lên `W` thay vì giảm dần?',
          options: [
            'Mỗi món đồ có thể bị chọn nhiều lần (biến thành Unbounded Knapsack thay vì 0/1 Knapsack)',
            'Chỉ chạy sai khi `W == 0`',
            'Kết quả vẫn đúng như nhau',
            'Chương trình bị tràn mảng',
          ],
          answer: 0,
          explain: 'Khi tăng dần, tại `cap`, giá trị `dp[cap - w]` đã có thể vừa được cập nhật bởi chính món `i` ở vòng lặp hiện tại → món `i` bị dùng 2, 3 lần!',
        },
        {
          q: 'Trong *Coin Change II* (đếm số tổ hợp cách đổi tiền), đặt `for (int c : coins)` ở NGOÀI và `for (int s = c; s <= amount; ++s)` ở TRONG mang ý nghĩa gì?',
          options: [
            'Xử lý dứt điểm từng mệnh giá theo một thứ tự cố định nên chỉ đếm tổ hợp (`1+2` không bị tính trùng với `2+1`)',
            'Tính số đồng xu ít nhất',
            'Đếm tất cả các hoán vị khác nhau',
            'Giảm bộ nhớ xuống O(1)',
          ],
          answer: 0,
          explain: 'Nếu đảo vòng `s` ra ngoài và `c` vào trong, mọi thứ tự lấy đồng xu (`1+2` và `2+1`) đều được đếm thành hoán vị!',
        },
        {
          q: 'Trong `coinChange`, vì sao khởi tạo mảng `dp` bằng `amount + 1` thay vì `INT_MAX`?',
          options: [
            'Vì biểu thức `dp[s - c] + 1` sẽ gây tràn số (Undefined Behavior) nếu `dp[s - c] == INT_MAX`!',
            'Vì `INT_MAX` nhỏ hơn `amount`',
            'Vì `amount + 1` chạy nhanh hơn',
            'Để không cần `#include <climits>`',
          ],
          answer: 0,
          explain: 'Số đồng xu tối đa hợp lệ (kể cả khi toàn dùng xu 1) chỉ là `amount`, nên `amount + 1` đã lớn hơn mọi đáp án hợp lệ và cộng 1 không bao giờ tràn!',
        },
      ],
    },

    // ---------------------------------------------------------------- 10.3
    {
      id: 'c10-l03',
      title: 'DP 2 chiều trên lưới & Dãy con (LCS, LIS)',
      minutes: 25,
      prereq: ['c10-l01'],
      concepts: ['dp-2d-grid', 'lcs', 'lis-nlogn'],
      goals: [
        'Cài đặt DP 2D trên lưới (Unique Paths, Min Path Sum) và thu gọn thành 1 hàng `dp[n]`',
        'Cài đặt **LCS (Longest Common Subsequence)** với bảng `(m + 1) x (n + 1)` không cần xử lý biên rườm rà',
        'Hiểu cả 2 cách giải **LIS (Longest Increasing Subsequence)**: DP O(n²) và Patience Sorting (`lower_bound` trên mảng `tails`) đạt **O(n log n)**',
      ],
      sections: [
        {
          type: 'text',
          md: '- **DP 2D trên lưới:** nếu chỉ đi xuống và sang phải, mỗi ô `(r, c)` chỉ phụ thuộc ô ngay trên `(r - 1, c)` và ngay trái `(r, c - 1)` → có thể nén thành **mảng 1 chiều `dp[c]`**!\n- **LCS (`text1`, `text2`):**\n  `dp[i][j]` là độ dài LCS của `i` ký tự đầu của `text1` và `j` ký tự đầu của `text2`.\n  - Nếu `text1[i-1] == text2[j-1]` → `1 + dp[i-1][j-1]`.\n  - Ngược lại → `max(dp[i-1][j], dp[i][j-1])`.\n- **LIS O(n log n):** giữ mảng `tails` (`tails[k]` là phần tử kết thúc nhỏ nhất của một dãy con tăng độ dài `k + 1`). Với mỗi `x`, tìm `it = lower_bound(tails.begin(), tails.end(), x)`: nếu `it == tails.end()` thì `tails.push_back(x)`, ngược lại `*it = x`. Độ dài LIS chính là `tails.size()`!',
        },
        {
          type: 'example',
          title: 'LIS trong O(n log n) bằng lower_bound',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {10, 9, 2, 5, 3, 7, 101, 18};
    vector<int> tails;
    for (int x : a) {
        auto it = lower_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    cout << "LIS length = " << tails.size() << '\\n';
    return 0;
}`,
          output: 'LIS length = 4',
        },
      ],
      exercises: [
        {
          id: 'c10-l03-e1',
          difficulty: 'medium',
          level: 1,
          title: 'Đếm số đường đi trên lưới m x n (Unique Paths)',
          prompt: 'Robot đứng ở góc trên-trái `(0, 0)` của lưới `m x n`, mỗi bước chỉ được đi **sang phải** hoặc **xuống dưới**. Đếm số đường đi khác nhau tới góc dưới-phải `(m - 1, n - 1)`.\nViết hàm `int uniquePaths(int m, int n)` với O(n) bộ nhớ.',
          starter: `int uniquePaths(int m, int n) {
    return 0;
}
`,
          tests: [
            { name: '3 x 7', expr: 'uniquePaths(3, 7)', expect: '28' },
            { name: '3 x 2', expr: 'uniquePaths(3, 2)', expect: '3' },
            { name: '1 x 5', expr: 'uniquePaths(1, 5)', expect: '1', hidden: true },
          ],
          hints: [
            'Khởi tạo vector<int> dp(n, 1) cho hàng đầu tiên (mọi ô hàng 0 chỉ có đúng 1 đường đi sang phải).',
            'Lặp r từ 1 đến m - 1, lặp c từ 1 đến n - 1: dp[c] += dp[c - 1] (dp[c] cũ chính là ô phía trên, dp[c - 1] mới chính là ô bên trái!).',
            'Trả về dp[n - 1].',
          ],
          solution: `int uniquePaths(int m, int n) {
    vector<int> dp(n, 1);
    for (int r = 1; r < m; ++r) {
        for (int c = 1; c < n; ++c) {
            dp[c] += dp[c - 1];
        }
    }
    return dp[n - 1];
}
`,
        },
        {
          id: 'c10-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Đường đi có tổng nhỏ nhất (chỉ sang phải / xuống dưới)',
          prompt: 'Cho lưới `m x n` gồm các số nguyên không âm `grid`. Xuất phát từ `(0, 0)`, chỉ được đi **sang phải** hoặc **xuống dưới** tới `(m - 1, n - 1)`. Tìm tổng nhỏ nhất của các ô đi qua.\nViết hàm `int minPathSum(const vector<vector<int>>& grid)` dùng mảng 1D O(n) bộ nhớ.',
          starter: `int minPathSum(const vector<vector<int>>& grid) {
    return 0;
}
`,
          tests: [
            { name: 'lưới 3x3', expr: 'minPathSum({{1, 3, 1}, {1, 5, 1}, {4, 2, 1}})', expect: '7' },
            { name: 'lưới 2x3', expr: 'minPathSum({{1, 2, 3}, {4, 5, 6}})', expect: '12' },
            { name: '1x1', expr: 'minPathSum({{9}})', expect: '9', hidden: true },
          ],
          hints: [
            'Tính hàng 0 trước: dp[0] = grid[0][0]; dp[c] = dp[c - 1] + grid[0][c].',
            'Với mỗi hàng r >= 1: đầu tiên cập nhật cột 0: dp[0] += grid[r][0].',
            'Sau đó với c = 1..n-1: dp[c] = min(dp[c], dp[c - 1]) + grid[r][c].',
          ],
          solution: `int minPathSum(const vector<vector<int>>& grid) {
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    vector<int> dp(n, 0);
    dp[0] = grid[0][0];
    for (int c = 1; c < n; ++c) dp[c] = dp[c - 1] + grid[0][c];
    for (int r = 1; r < m; ++r) {
        dp[0] += grid[r][0];
        for (int c = 1; c < n; ++c) {
            dp[c] = min(dp[c], dp[c - 1]) + grid[r][c];
        }
    }
    return dp[n - 1];
}
`,
        },
        {
          id: 'c10-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Dãy con chung dài nhất (Longest Common Subsequence)',
          prompt: 'Cho hai chuỗi `text1` và `text2`. Tìm độ dài của **dãy con chung (subsequence — giữ nguyên thứ tự, không bắt buộc liên tiếp)** dài nhất giữa hai chuỗi.\nViết hàm `int longestCommonSubsequence(const string& text1, const string& text2)`.',
          starter: `int longestCommonSubsequence(const string& text1, const string& text2) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'longestCommonSubsequence("abcde", "ace")', expect: '3' },
            { name: 'giống hệt', expr: 'longestCommonSubsequence("abc", "abc")', expect: '3' },
            { name: 'không chung ký tự nào', expr: 'longestCommonSubsequence("abc", "def")', expect: '0', hidden: true },
          ],
          hints: [
            'Dùng bảng DP kích thước (m + 1) x (n + 1) toàn số 0 (hoặc 2 hàng 1D kích thước n + 1).',
            'Nếu text1[i - 1] == text2[j - 1]: dp[i][j] = 1 + dp[i - 1][j - 1].',
            'Ngược lại: dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]).',
          ],
          solution: `int longestCommonSubsequence(const string& text1, const string& text2) {
    int m = static_cast<int>(text1.size()), n = static_cast<int>(text2.size());
    vector<int> prev(n + 1, 0), cur(n + 1, 0);
    for (int i = 1; i <= m; ++i) {
        for (int j = 1; j <= n; ++j) {
            if (text1[i - 1] == text2[j - 1]) cur[j] = 1 + prev[j - 1];
            else cur[j] = max(prev[j], cur[j - 1]);
        }
        swap(prev, cur);
    }
    return prev[n];
}
`,
        },
        {
          id: 'c10-l03-e4',
          difficulty: 'medium',
          level: 3,
          title: 'Dãy con tăng chặt dài nhất (LIS - O(n log n))',
          prompt: 'Cho mảng số nguyên `nums`. Tìm độ dài của **dãy con tăng chặt dài nhất** (Longest Increasing Subsequence — `a[i1] < a[i2] < ... < a[ik]`).\nViết hàm `int lengthOfLIS(const vector<int>& nums)` đạt độ phức tạp **O(n log n)**.',
          starter: `int lengthOfLIS(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'lengthOfLIS({10, 9, 2, 5, 3, 7, 101, 18})', expect: '4' },
            { name: 'ví dụ 2', expr: 'lengthOfLIS({0, 1, 0, 3, 2, 3})', expect: '4' },
            { name: 'toàn số bằng nhau (tăng chặt = 1)', expr: 'lengthOfLIS({7, 7, 7, 7})', expect: '1', hidden: true },
          ],
          hints: [
            'Dùng vector<int> tails trong đó tails[k] lưu phần tử cuối nhỏ nhất có thể của một dãy tăng độ dài k + 1.',
            'Với mỗi x trong nums: dùng lower_bound (vì tăng CHẶT nên tìm >= x; nếu đề hỏi không giảm thì mới dùng upper_bound!).',
            'Nếu it == tails.end() thì tails.push_back(x); ngược lại *it = x. Kết quả là tails.size().',
          ],
          solution: `int lengthOfLIS(const vector<int>& nums) {
    vector<int> tails;
    for (int x : nums) {
        auto it = lower_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    return static_cast<int>(tails.size());
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong thuật toán LIS O(n log n) dùng mảng `tails`, vì sao bài toán **tăng chặt (`<`)** phải dùng `lower_bound` thay vì `upper_bound`?',
          options: [
            '`lower_bound` tìm vị trí đầu tiên `>= x`, giúp thay thế đúng số bằng `x` mà không nối thêm `x` vào sau một số bằng chính nó',
            '`upper_bound` chạy chậm hơn `lower_bound`',
            '`lower_bound` tự động sắp xếp mảng `nums`',
            'Không có sự khác biệt nào',
          ],
          answer: 0,
          explain: 'Nếu dùng `upper_bound` cho `{7, 7}`, số `7` thứ hai sẽ `push_back` tạo độ dài `2` (sai vì `7 < 7` không đúng!). Tăng chặt dùng `lower_bound`, không giảm dùng `upper_bound`.',
        },
        {
          q: 'Trong bài `lengthOfLIS`, mảng `tails` ở cuối thuật toán có chắc chắn là một dãy con tăng hợp lệ theo đúng thứ tự chỉ số ban đầu không?',
          options: [
            'Không nhất thiết (vì phần tử mới có thể ghi đè lên phần tử nhỏ hơn nằm trước về mặt chỉ số), nhưng **độ dài `tails.size()` luôn bằng đúng độ dài LIS**',
            'Có, `tails` luôn chính là dãy con tăng dài nhất',
            '`tails` luôn là phần tử đầu tiên của mảng',
            '`tails` chỉ chứa số lớn nhất',
          ],
          answer: 0,
          explain: 'Ví dụ `{3, 4, 1}` cho `tails = {1, 4}` (không phải dãy con), nhưng độ dài `2` vẫn hoàn toàn chính xác vì `4` nằm trong `{3, 4}` trước đó.',
        },
        {
          q: 'Trong bảng DP của LCS (`text1` dài m, `text2` dài n), khi `text1[i - 1] != text2[j - 1]`, ta tính `dp[i][j]` bằng công thức nào?',
          options: [
            '`max(dp[i - 1][j], dp[i][j - 1])`',
            '`dp[i - 1][j - 1]`',
            '`dp[i - 1][j] + dp[i][j - 1]`',
            '`0`',
          ],
          answer: 0,
          explain: 'Khi hai ký tự cuối khác nhau, ta bỏ một trong hai ký tự cuối và lấy phương án tốt hơn giữa `(i-1, j)` và `(i, j-1)`.',
        },
      ],
    },
  ],
  project: {
    id: 'c10-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 10: Khoảng cách chỉnh sửa (Edit Distance / Levenshtein)',
    prompt: 'Cho hai chuỗi `word1` và `word2`. Trong một thao tác trên `word1`, bạn được phép thực hiện một trong ba hành động: **Chèn** 1 ký tự, **Xóa** 1 ký tự, hoặc **Thay thế** 1 ký tự.\nTìm số thao tác **ít nhất** cần dùng để biến `word1` thành `word2`.\n\nVí dụ: `word1 = "horse", word2 = "ros"` → `3` (`horse → rorse → rose → ros`).\n\nViết hàm `int editDistance(const string& word1, const string& word2)` đạt O(m · n) thời gian.',
    starter: `int editDistance(const string& word1, const string& word2) {
    // dp[i][j] = số phép biến đổi ít nhất từ word1[0..i-1] sang word2[0..j-1]
    return 0;
}
`,
    tests: [
      { name: 'horse -> ros', expr: 'editDistance("horse", "ros")', expect: '3' },
      { name: 'intention -> execution', expr: 'editDistance("intention", "execution")', expect: '5' },
      { name: 'chuỗi rỗng', expr: 'editDistance("", "abc")', expect: '3' },
      { name: 'hai chuỗi giống nhau', expr: 'editDistance("cpp17", "cpp17")', expect: '0', hidden: true },
    ],
    hints: [
      'Khởi tạo bảng (m + 1) x (n + 1): dp[i][0] = i (xóa hết i ký tự), dp[0][j] = j (chèn đủ j ký tự).',
      'Nếu word1[i - 1] == word2[j - 1] thì không tốn thêm phép: dp[i][j] = dp[i - 1][j - 1].',
      'Ngược lại: dp[i][j] = 1 + min({dp[i - 1][j] /* xóa */, dp[i][j - 1] /* chèn */, dp[i - 1][j - 1] /* thay */}); có thể nén xuống 1D chỉ tốn O(n) bộ nhớ!',
    ],
    solution: `int editDistance(const string& word1, const string& word2) {
    int m = static_cast<int>(word1.size()), n = static_cast<int>(word2.size());
    vector<int> prev(n + 1), cur(n + 1);
    for (int j = 0; j <= n; ++j) prev[j] = j;
    for (int i = 1; i <= m; ++i) {
        cur[0] = i;
        for (int j = 1; j <= n; ++j) {
            if (word1[i - 1] == word2[j - 1]) {
                cur[j] = prev[j - 1];
            } else {
                cur[j] = 1 + min({prev[j], cur[j - 1], prev[j - 1]});
            }
        }
        swap(prev, cur);
    }
    return prev[n];
}
`,
  },
};
