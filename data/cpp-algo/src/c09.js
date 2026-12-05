/* Xưởng Thuật toán C++ · Chương 9: Quay lui (Backtracking) & Tham lam (Greedy). */
'use strict';

module.exports = {
  id: 'c09',
  part: 'algo',
  no: 9,
  title: 'Quay lui (Backtracking) & Tham lam (Greedy)',
  summary: 'Khuôn mẫu Quay lui Choose - Explore - Unchoose (tập con, tổ hợp, hoán vị, cắt nhánh 2D) và chiến lược Tham lam tối ưu cục bộ cho bài toán Khoảng (Intervals).',
  lessons: [
    // ---------------------------------------------------------------- 9.1
    {
      id: 'c09-l01',
      title: 'Khuôn mẫu Quay lui: Tập con, Tổ hợp & Hoán vị',
      minutes: 25,
      prereq: ['c07-l01'],
      concepts: ['backtracking-template', 'subsets', 'combinations', 'permutations'],
      goals: [
        'Thuộc lòng vòng đời **Choose → Explore → Unchoose** (`cur.push_back`, gọi đệ quy, `cur.pop_back`)',
        'Phân biệt dùng chỉ số `start` tăng dần cho **Tập con / Tổ hợp** (không lặp lại thứ tự khác) vs mảng `used[]` cho **Hoán vị**',
      ],
      sections: [
        {
          type: 'text',
          md: 'Mọi bài **Backtracking** đều là duyệt cây quyết định:\n- **Tập con & Tổ hợp:** không phân biệt thứ tự (`{1, 2}` giống `{2, 1}`) → truyền `start` vào hàm đệ quy và lặp `for (int i = start; i < n; ++i)`: gọi đệ quy với `i + 1` (không dùng lại) hoặc `i` (cho phép dùng lại phần tử như Combination Sum).\n- **Hoán vị:** phân biệt thứ tự (`{1, 2}` khác `{2, 1}`) → không dùng `start`, mà lặp `0..n-1` kèm mảng `vector<bool> used(n, false)`!\n\nNhớ **Cắt nhánh (Pruning)**: sắp xếp ứng viên trước để khi `candidates[i] > remain` thì `break` luôn!',
        },
        {
          type: 'example',
          title: 'Quay lui sinh mọi tập con của {1, 2, 3}',
          code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {1, 2, 3}, cur;
    int cnt = 0;
    auto dfs = [&](auto& self, int start) -> void {
        cnt++;
        for (int i = start; i < (int)a.size(); ++i) {
            cur.push_back(a[i]);
            self(self, i + 1);
            cur.pop_back(); // Unchoose!
        }
    };
    dfs(dfs, 0);
    cout << "Tong so tap con = " << cnt << '\\n';
    return 0;
}`,
          output: 'Tong so tap con = 8',
        },
      ],
      exercises: [
        {
          id: 'c09-l01-e1',
          difficulty: 'medium',
          level: 1,
          title: 'Sinh tất cả tập con (Subsets)',
          prompt: 'Cho mảng các số nguyên phân biệt `nums`. Trả về tất cả các tập con (power set) có thể của `nums` (không chứa tập con trùng lặp, thứ tự bất kỳ).\nViết hàm `vector<vector<int>> subsets(const vector<int>& nums)`.',
          starter: `vector<vector<int>> subsets(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: '3 phần tử', expr: 'subsets({1, 2, 3})', expect: '{{},{1},{2},{1,2},{3},{1,3},{2,3},{1,2,3}}', compare: 'unordered-2d' },
            { name: '1 phần tử', expr: 'subsets({0})', expect: '{{}, {0}}', compare: 'unordered-2d' },
            { name: 'rỗng', expr: 'subsets({})', expect: '{{}}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Tại mỗi nút của cây đệ quy dfs(start), đẩy bản sao của cur vào res ngay lập tức.',
            'Lặp i từ start tới n - 1: cur.push_back(nums[i]); dfs(i + 1); cur.pop_back();',
            'Khởi gọi dfs(0) với cur rỗng.',
          ],
          solution: `vector<vector<int>> subsets(const vector<int>& nums) {
    vector<vector<int>> res;
    vector<int> cur;
    auto dfs = [&](auto& self, int start) -> void {
        res.push_back(cur);
        for (int i = start; i < static_cast<int>(nums.size()); ++i) {
            cur.push_back(nums[i]);
            self(self, i + 1);
            cur.pop_back();
        }
    };
    dfs(dfs, 0);
    return res;
}
`,
        },
        {
          id: 'c09-l01-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Sinh tất cả tổ hợp chập k của 1..n (Combinations)',
          prompt: 'Cho hai số nguyên `n` và `k` (1 ≤ k ≤ n). Trả về tất cả các tổ hợp gồm đúng `k` số lấy từ `[1, n]`.\nViết hàm `vector<vector<int>> combineNK(int n, int k)`.',
          starter: `vector<vector<int>> combineNK(int n, int k) {
    return {};
}
`,
          tests: [
            { name: 'C(4, 2)', expr: 'combineNK(4, 2)', expect: '{{1,2},{1,3},{1,4},{2,3},{2,4},{3,4}}', compare: 'unordered-2d' },
            { name: 'C(1, 1)', expr: 'combineNK(1, 1)', expect: '{{1}}', compare: 'unordered-2d' },
            { name: 'C(3, 3)', expr: 'combineNK(3, 3)', expect: '{{1, 2, 3}}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Khi cur.size() == k: lưu cur vào res và return.',
            'Cắt nhánh thông minh: cần thêm need = k - cur.size() phần tử, nên i chỉ cần chạy tối đa tới n - need + 1!',
            'Lặp i từ start tới giới hạn trên: push i, gọi dfs(i + 1), rồi pop_back().',
          ],
          solution: `vector<vector<int>> combineNK(int n, int k) {
    vector<vector<int>> res;
    vector<int> cur;
    auto dfs = [&](auto& self, int start) -> void {
        if (static_cast<int>(cur.size()) == k) {
            res.push_back(cur);
            return;
        }
        int need = k - static_cast<int>(cur.size());
        for (int i = start; i <= n - need + 1; ++i) {
            cur.push_back(i);
            self(self, i + 1);
            cur.pop_back();
        }
    };
    dfs(dfs, 1);
    return res;
}
`,
        },
        {
          id: 'c09-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Sinh tất cả hoán vị (Permutations)',
          prompt: 'Cho mảng các số nguyên phân biệt `nums`. Trả về tất cả các hoán vị có thể của `nums`.\nViết hàm `vector<vector<int>> permuteNums(const vector<int>& nums)`.',
          starter: `vector<vector<int>> permuteNums(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: '3 phần tử', expr: 'permuteNums({1, 2, 3})', expect: '{{1,2,3},{1,3,2},{2,1,3},{2,3,1},{3,1,2},{3,2,1}}', compare: 'unordered-2d' },
            { name: '2 phần tử', expr: 'permuteNums({0, 1})', expect: '{{0, 1}, {1, 0}}', compare: 'unordered-2d' },
            { name: '1 phần tử', expr: 'permuteNums({5})', expect: '{{5}}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Dùng vector<bool> used(n, false) để đánh dấu phần tử đã chọn ở nhánh hiện tại.',
            'Khi cur.size() == n thì lưu cur vào res và return.',
            'Lặp i = 0..n-1: nếu !used[i], đặt used[i] = true; cur.push_back(nums[i]); đệ quy; rồi cur.pop_back(); used[i] = false.',
          ],
          solution: `vector<vector<int>> permuteNums(const vector<int>& nums) {
    int n = static_cast<int>(nums.size());
    vector<vector<int>> res;
    vector<int> cur;
    vector<bool> used(n, false);
    auto dfs = [&](auto& self) -> void {
        if (static_cast<int>(cur.size()) == n) {
            res.push_back(cur);
            return;
        }
        for (int i = 0; i < n; ++i) {
            if (used[i]) continue;
            used[i] = true;
            cur.push_back(nums[i]);
            self(self);
            cur.pop_back();
            used[i] = false;
        }
    };
    dfs(dfs);
    return res;
}
`,
        },
        {
          id: 'c09-l01-e4',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tổ hợp có tổng bằng target (Combination Sum)',
          prompt: 'Cho mảng các số nguyên dương phân biệt `candidates` và số nguyên dương `target`. Tìm tất cả các tổ hợp duy nhất có tổng đúng bằng `target`, trong đó mỗi số trong `candidates` có thể được **chọn nhiều lần không giới hạn**.\nViết hàm `vector<vector<int>> combinationSum(vector<int> candidates, int target)`.',
          starter: `vector<vector<int>> combinationSum(vector<int> candidates, int target) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'combinationSum({2, 3, 6, 7}, 7)', expect: '{{2, 2, 3}, {7}}', compare: 'unordered-2d' },
            { name: 'ví dụ 2', expr: 'combinationSum({2, 3, 5}, 8)', expect: '{{2,2,2,2}, {2,3,3}, {3,5}}', compare: 'unordered-2d' },
            { name: 'không có nghiệm', expr: 'combinationSum({2}, 1)', expect: '{}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Sắp xếp candidates tăng dần để cắt nhánh sớm khi candidates[i] > remain.',
            'Tại dfs(start, remain): nếu remain == 0 thì lưu cur và return.',
            'Lặp i từ start: vì được chọn lại nên gọi đệ quy dfs(i, remain - candidates[i]) (chú ý là i, KHÔNG phải i + 1!).',
          ],
          solution: `vector<vector<int>> combinationSum(vector<int> candidates, int target) {
    sort(candidates.begin(), candidates.end());
    vector<vector<int>> res;
    vector<int> cur;
    auto dfs = [&](auto& self, int start, int rem) -> void {
        if (rem == 0) {
            res.push_back(cur);
            return;
        }
        for (int i = start; i < static_cast<int>(candidates.size()); ++i) {
            if (candidates[i] > rem) break;
            cur.push_back(candidates[i]);
            self(self, i, rem - candidates[i]);
            cur.pop_back();
        }
    };
    dfs(dfs, 0, target);
    return res;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong Quay lui (Backtracking), bước `cur.pop_back()` sau lời gọi đệ quy dùng để làm gì?',
          options: [
            'Hoàn tác lựa chọn hiện tại (Unchoose) để các nhánh rẽ tiếp theo trong vòng `for` dùng lại cùng một trạng thái sạch',
            'Xóa phần tử lớn nhất khỏi mảng',
            'Giải phóng toàn bộ bộ nhớ heap',
            'Ngăn không cho mảng vượt quá độ dài `k`',
          ],
          answer: 0,
          explain: 'Vì biến `cur` được truyền theo tham chiếu để tiết kiệm bộ nhớ, mỗi nhánh sau khi thử xong phải khôi phục `cur` về trạng thái trước đó.',
        },
        {
          q: 'Vì sao trong `combinationSum`, khi cho phép dùng lại cùng một phần tử ta truyền `i` (không phải `0`) vào lời gọi đệ quy tiếp theo?',
          options: [
            'Truyền `i` vừa cho phép chọn lại chính `candidates[i]`, vừa tránh quay lại các phần tử đứng trước (`< i`) để không sinh tổ hợp trùng lặp như `{2, 3}` và `{3, 2}`',
            'Vì truyền `0` sẽ không chọn lại được `candidates[i]`',
            'Để số bước đệ quy bằng 1',
            'Vì mảng chưa sắp xếp',
          ],
          answer: 0,
          explain: 'Giữ thứ tự chỉ số không giảm (`i` thay vì `0`) loại bỏ hoàn toàn các hoán vị trùng nhau của cùng một tổ hợp.',
        },
        {
          q: 'Trong bài sinh tổ hợp `C(n, k)`, điều kiện cắt nhánh `i <= n - (k - cur.size()) + 1` giúp gì?',
          options: [
            'Dừng vòng lặp sớm khi số phần tử còn lại phía sau không đủ để lấp đầy `k` chỗ',
            'Giúp chọn thêm phần tử trùng',
            'Biến độ phức tạp từ mũ thành O(n)',
            'Không cần `cur.pop_back()` nữa',
          ],
          answer: 0,
          explain: 'Nếu còn thiếu `need` phần tử thì điểm bắt đầu `i` phải chừa ít nhất `need` số tính từ `i` tới `n`, tức `n - i + 1 >= need`.',
        },
      ],
    },

    // ---------------------------------------------------------------- 9.2
    {
      id: 'c09-l02',
      title: 'Quay lui cắt nhánh trên chuỗi & lưới 2D',
      minutes: 25,
      prereq: ['c09-l01'],
      concepts: ['backtracking-pruning', 'grid-backtracking', 'in-place-visited'],
      goals: [
        'Cắt nhánh bằng bất biến hợp lệ ngay trong lúc sinh (như `open < n`, `close < open` cho ngoặc hợp lệ)',
        'Tìm từ trên lưới 2D bằng kỹ thuật đánh dấu tại chỗ `board[r][c] = \'#\'` rồi khôi phục lại ký tự gốc khi quay lui',
      ],
      sections: [
        {
          type: 'text',
          md: 'Với bài **Backtracking trên chuỗi và lưới 2D**, bí quyết viết code sạch và nhanh là:\n1. **Generate Parentheses:** không cần sinh hết 2^(2n) chuỗi rồi kiểm hợp lệ! Chỉ cần giữ `open` (số `(` đã mở) và `close` (số `)` đã đóng): được thêm `(` khi `open < n`, và chỉ được thêm `)` khi `close < open`.\n2. **Word Search trên lưới 2D:** không cần cấp phát mảng `visited[m][n]` riêng — tạm thời đổi `char saved = board[r][c]; board[r][c] = \'#\';`, đi 4 hướng, nếu không thấy thì trả lại `board[r][c] = saved;`!',
        },
        {
          type: 'example',
          title: 'Sinh ngoặc hợp lệ có cắt nhánh ngay từ đầu',
          code: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

int main() {
    int n = 3;
    vector<string> res;
    string cur;
    auto dfs = [&](auto& self, int open, int close) -> void {
        if ((int)cur.size() == 2 * n) { res.push_back(cur); return; }
        if (open < n) { cur.push_back('('); self(self, open + 1, close); cur.pop_back(); }
        if (close < open) { cur.push_back(')'); self(self, open, close + 1); cur.pop_back(); }
    };
    dfs(dfs, 0, 0);
    for (const string& s : res) cout << s << " ";
    cout << '\\n';
    return 0;
}`,
          output: '((())) (()()) (())() ()(()) ()()()',
        },
      ],
      exercises: [
        {
          id: 'c09-l02-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Sinh tất cả cặp n ngoặc hợp lệ (Generate Parentheses)',
          prompt: 'Cho số nguyên `n` (1 ≤ n ≤ 8). Sinh ra tất cả các chuỗi ngoặc đúng gồm đúng `n` cặp `()`.\nViết hàm `vector<string> generateParenthesis(int n)`.',
          starter: `vector<string> generateParenthesis(int n) {
    return {};
}
`,
          tests: [
            { name: 'n = 3', expr: 'generateParenthesis(3)', expect: '{"((()))","(()())","(())()","()(())","()()()"}', compare: 'unordered' },
            { name: 'n = 1', expr: 'generateParenthesis(1)', expect: '{"()"}', compare: 'unordered' },
            { name: 'n = 2', expr: 'generateParenthesis(2)', expect: '{"(())", "()()"}', compare: 'unordered', hidden: true },
          ],
          hints: [
            'Dùng string cur để push_back/pop_back khi quay lui.',
            'Chỉ thêm \'(\' nếu open < n.',
            'Chỉ thêm \')\' nếu close < open (đảm bảo luôn có ngoặc mở chưa đóng đứng trước).',
          ],
          solution: `vector<string> generateParenthesis(int n) {
    vector<string> res;
    string cur;
    auto dfs = [&](auto& self, int open, int close) -> void {
        if (static_cast<int>(cur.size()) == 2 * n) {
            res.push_back(cur);
            return;
        }
        if (open < n) {
            cur.push_back('(');
            self(self, open + 1, close);
            cur.pop_back();
        }
        if (close < open) {
            cur.push_back(')');
            self(self, open, close + 1);
            cur.pop_back();
        }
    };
    dfs(dfs, 0, 0);
    return res;
}
`,
        },
        {
          id: 'c09-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm từ trên bảng chữ cái 2D (Word Search)',
          prompt: 'Cho bảng ký tự `board` kích thước `m x n` và chuỗi `word`. Kiểm tra xem từ `word` có tồn tại trên bảng bằng cách nối các ô liền kề 4 hướng không (một ô không được dùng quá 1 lần trong cùng một từ).\nViết hàm `bool existWord(vector<vector<char>> board, const string& word)`.',
          starter: `bool existWord(vector<vector<char>> board, const string& word) {
    return false;
}
`,
          tests: [
            { name: 'tìm thấy từ', expr: 'existWord({{\'A\',\'B\',\'C\',\'E\'},{\'S\',\'F\',\'C\',\'S\'},{\'A\',\'D\',\'E\',\'E\'}}, "ABCCED")', expect: 'true' },
            { name: 'quay lại ô cũ không được', expr: 'existWord({{\'A\',\'B\',\'C\',\'E\'},{\'S\',\'F\',\'C\',\'S\'},{\'A\',\'D\',\'E\',\'E\'}}, "ABCB")', expect: 'false' },
            { name: 'từ 1 ký tự', expr: 'existWord({{\'Z\'}}, "Z")', expect: 'true', hidden: true },
          ],
          hints: [
            'Thử bắt đầu DFS từ mọi ô (r, c) có board[r][c] == word[0].',
            'Trong dfs(r, c, idx): nếu idx == word.size() trả true; nếu ra biên hoặc board[r][c] != word[idx] trả false.',
            'Lưu char saved = board[r][c]; board[r][c] = \'#\'; thử 4 hướng với idx + 1; rồi khôi phục board[r][c] = saved!',
          ],
          solution: `bool existWord(vector<vector<char>> board, const string& word) {
    if (word.empty()) return true;
    if (board.empty() || board[0].empty()) return false;
    int m = static_cast<int>(board.size()), n = static_cast<int>(board[0].size());
    auto dfs = [&](auto& self, int r, int c, size_t idx) -> bool {
        if (idx == word.size()) return true;
        if (r < 0 || r >= m || c < 0 || c >= n || board[r][c] != word[idx]) return false;
        char saved = board[r][c];
        board[r][c] = '#';
        bool ok = self(self, r - 1, c, idx + 1) ||
                  self(self, r + 1, c, idx + 1) ||
                  self(self, r, c - 1, idx + 1) ||
                  self(self, r, c + 1, idx + 1);
        board[r][c] = saved;
        return ok;
    };
    for (int r = 0; r < m; ++r) {
        for (int c = 0; c < n; ++c) {
            if (board[r][c] == word[0] && dfs(dfs, r, c, 0)) return true;
        }
    }
    return false;
}
`,
        },
        {
          id: 'c09-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Tổ hợp chữ cái từ bàn phím điện thoại',
          prompt: 'Cho chuỗi chữ số `digits` chỉ gồm các phím `\'2\'..\'9\'`. Trả về tất cả các chuỗi chữ cái có thể tạo thành theo quy ước bàn phím T9 (`2->abc, 3->def, 4->ghi, 5->jkl, 6->mno, 7->pqrs, 8->tuv, 9->wxyz`). Nếu `digits` rỗng trả về `{}`.\nViết hàm `vector<string> letterCombinations(const string& digits)`.',
          starter: `vector<string> letterCombinations(const string& digits) {
    return {};
}
`,
          tests: [
            { name: 'hai phím 23', expr: 'letterCombinations("23")', expect: '{"ad","ae","af","bd","be","bf","cd","ce","cf"}', compare: 'unordered' },
            { name: 'chuỗi rỗng', expr: 'letterCombinations("")', expect: '{}', compare: 'unordered' },
            { name: 'một phím 7', expr: 'letterCombinations("7")', expect: '{"p","q","r","s"}', compare: 'unordered', hidden: true },
          ],
          hints: [
            'Nhớ kiểm tra if (digits.empty()) return {}; trước khi gọi đệ quy (tránh trả về {""}!).',
            'Lưu bảng map 10 phần tử: static const string KEYS[10] = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};',
            'Ở bước idx: duyệt từng chữ cái c trong KEYS[digits[idx] - \'0\'], push_back(c), gọi dfs(idx + 1), rồi pop_back().',
          ],
          solution: `vector<string> letterCombinations(const string& digits) {
    if (digits.empty()) return {};
    static const string KEYS[10] = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};
    vector<string> res;
    string cur;
    auto dfs = [&](auto& self, size_t idx) -> void {
        if (idx == digits.size()) {
            res.push_back(cur);
            return;
        }
        const string& letters = KEYS[digits[idx] - '0'];
        for (char c : letters) {
            cur.push_back(c);
            self(self, idx + 1);
            cur.pop_back();
        }
    };
    dfs(dfs, 0);
    return res;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong `existWord`, vì sao nhất thiết phải khôi phục `board[r][c] = saved;` sau khi thử cả 4 hướng không thành công?',
          options: [
            'Để các nhánh đường đi khác (hoặc điểm bắt đầu khác) vẫn được phép đi qua ô `(r, c)` này',
            'Vì ô `#` gây tràn mảng',
            'Để từ kết quả có đủ chữ cái',
            'Không cần khôi phục cũng vẫn đúng',
          ],
          answer: 0,
          explain: 'Khác với bài đếm đảo (DFS đánh dấu vĩnh viễn), Word Search thử một đường đi giả định; nếu ngõ cụt thì phải trả ô lại trạng thái ban đầu cho nhánh khác dùng.',
        },
        {
          q: 'Khi sinh ngoặc hợp lệ bằng `open` và `close`, điều kiện nào cho phép thêm dấu `)` vào chuỗi hiện tại?',
          options: ['`close < open`', '`close < n`', '`open == n`', '`close <= open`'],
          answer: 0,
          explain: 'Chỉ được đóng thêm ngoặc khi số ngoặc mở đang có nhiều hơn số ngoặc đã đóng (`close < open`), đảm bảo không bao giờ dư ngoặc đóng.',
        },
        {
          q: 'Vì sao ở bài `letterCombinations("")` cần kiểm tra `if (digits.empty()) return {};` ở đầu hàm?',
          options: [
            'Nếu gọi thẳng `dfs(0)` khi `digits.size() == 0`, trường hợp cơ sở `idx == 0` sẽ đẩy chuỗi rỗng `""` vào kết quả thành `{""}` thay vì `{}`',
            'Để tránh chia cho 0',
            'Vì `KEYS[0]` không hợp lệ',
            'Để giảm bộ nhớ',
          ],
          answer: 0,
          explain: 'Chuỗi rỗng `""` không nên tạo thành 1 tổ hợp; cần xử lý biên rỗng trước khi quay lui.',
        },
      ],
    },

    // ---------------------------------------------------------------- 9.3
    {
      id: 'c09-l03',
      title: 'Tham lam (Greedy) & Bài toán Khoảng (Intervals)',
      minutes: 25,
      prereq: ['c01-l02'],
      concepts: ['greedy', 'merge-intervals', 'non-overlapping-intervals', 'jump-game'],
      goals: [
        'Biết cách chọn tiêu chí sắp xếp cho bài toán **Khoảng `[start, end]`**: gộp khoảng thì sort theo **`start`**, chọn tối đa khoảng không chồng thì sort theo **`end` tăng dần**',
        'Áp dụng tham lam theo đỉnh xa nhất (`farthest`) cho Jump Game trong O(n)',
      ],
      sections: [
        {
          type: 'text',
          md: 'Với **bài toán Khoảng (`[start, end]`)**, câu hỏi phỏng vấn cốt lõi là: **Sort theo `start` hay sort theo `end`?**\n1. **Gộp các khoảng chồng lấn (Merge Intervals):** sort theo **`start` tăng dần**. Duyệt từng khoảng: nếu `out.empty() || out.back()[1] < cur[0]` → mở khoảng mới; ngược lại gộp bằng `out.back()[1] = max(out.back()[1], cur[1])`.\n2. **Chọn nhiều khoảng không chồng lấn nhất (Activity Selection / Erase Overlap):** sort theo **`end` tăng dần**! Vì khoảng nào **kết thúc sớm nhất** sẽ nhường nhiều chỗ nhất cho các khoảng phía sau!',
        },
        {
          type: 'example',
          title: 'Gộp các khoảng chồng lấn trong C++17',
          code: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<vector<int>> iv = {{1, 3}, {2, 6}, {8, 10}, {15, 18}};
    sort(iv.begin(), iv.end());
    vector<vector<int>> out;
    for (const auto& cur : iv) {
        if (out.empty() || out.back()[1] < cur[0]) out.push_back(cur);
        else out.back()[1] = max(out.back()[1], cur[1]);
    }
    for (const auto& x : out) cout << "[" << x[0] << "," << x[1] << "] ";
    cout << '\\n';
    return 0;
}`,
          output: '[1,6] [8,10] [15,18]',
        },
      ],
      exercises: [
        {
          id: 'c09-l03-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Mua bán cổ phiếu nhiều lần (Buy & Sell Stock II)',
          prompt: 'Cho mảng `prices` là giá cổ phiếu từng ngày. Bạn có thể mua và bán nhiều lần (nhưng tại mỗi thời điểm chỉ giữ tối đa 1 cổ phiếu; có thể bán rồi mua lại ngay trong ngày). Tính tổng lợi nhuận tối đa có thể đạt.\nViết hàm `int maxProfitMulti(const vector<int>& prices)` trong O(n).',
          starter: `int maxProfitMulti(const vector<int>& prices) {
    return 0;
}
`,
          tests: [
            { name: 'nhiều sóng tăng', expr: 'maxProfitMulti({7, 1, 5, 3, 6, 4})', expect: '7' },
            { name: 'tăng liên tục', expr: 'maxProfitMulti({1, 2, 3, 4, 5})', expect: '4' },
            { name: 'giảm liên tục', expr: 'maxProfitMulti({7, 6, 4, 3, 1})', expect: '0', hidden: true },
          ],
          hints: [
            'Mọi đoạn tăng từ đáy lên đỉnh đều có thể tách thành tổng các bước tăng từng ngày liên tiếp!',
            'Nếu prices[i] > prices[i - 1] thì ta có thể xem như mua ở ngày i - 1 và bán ở ngày i.',
            'Cộng dồn mọi khoảng chênh lệch dương: if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1].',
          ],
          solution: `int maxProfitMulti(const vector<int>& prices) {
    int profit = 0;
    for (size_t i = 1; i < prices.size(); ++i) {
        if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
    }
    return profit;
}
`,
        },
        {
          id: 'c09-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Gộp các khoảng chồng lấn (Merge Intervals)',
          prompt: 'Cho danh sách các khoảng `intervals` với mỗi phần tử `{start, end}`. Hãy gộp tất cả các khoảng giao nhau (chạm biên `end1 == start2` cũng tính là giao nhau) và trả về mảng các khoảng rời nhau tăng dần.\nViết hàm `vector<vector<int>> mergeIntervals(vector<vector<int>> intervals)`.',
          starter: `vector<vector<int>> mergeIntervals(vector<vector<int>> intervals) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'mergeIntervals({{1, 3}, {2, 6}, {8, 10}, {15, 18}})', expect: '{{1, 6}, {8, 10}, {15, 18}}' },
            { name: 'chạm biên', expr: 'mergeIntervals({{1, 4}, {4, 5}})', expect: '{{1, 5}}' },
            { name: 'chứa lồng vào nhau chưa sắp xếp', expr: 'mergeIntervals({{1, 10}, {2, 3}, {4, 7}})', expect: '{{1, 10}}', hidden: true },
          ],
          hints: [
            'Sort intervals theo start tăng dần: sort(intervals.begin(), intervals.end(), [](const auto& a, const auto& b){ return a[0] < b[0]; });',
            'Duyệt từng khoảng cur: nếu out.empty() || out.back()[1] < cur[0] thì thêm cur vào out.',
            'Ngược lại gộp: out.back()[1] = max(out.back()[1], cur[1]).',
          ],
          solution: `vector<vector<int>> mergeIntervals(vector<vector<int>> intervals) {
    sort(intervals.begin(), intervals.end(), [](const vector<int>& a, const vector<int>& b) {
        if (a[0] != b[0]) return a[0] < b[0];
        return a[1] < b[1];
    });
    vector<vector<int>> out;
    for (const auto& cur : intervals) {
        if (out.empty() || out.back()[1] < cur[0]) out.push_back(cur);
        else out.back()[1] = max(out.back()[1], cur[1]);
    }
    return out;
}
`,
        },
        {
          id: 'c09-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Xóa ít khoảng nhất để không chồng lấn',
          prompt: 'Cho danh sách khoảng `intervals`. Tìm số lượng khoảng **ít nhất cần xóa bỏ** sao cho các khoảng còn lại không chồng lấn lên nhau (hai khoảng chỉ chạm biên như `[1, 2]` và `[2, 3]` được coi là KHÔNG chồng lấn).\nViết hàm `int eraseOverlapIntervals(vector<vector<int>> intervals)`.',
          starter: `int eraseOverlapIntervals(vector<vector<int>> intervals) {
    return 0;
}
`,
          tests: [
            { name: 'xóa 1 khoảng', expr: 'eraseOverlapIntervals({{1, 2}, {2, 3}, {3, 4}, {1, 3}})', expect: '1' },
            { name: 'trùng hoàn toàn', expr: 'eraseOverlapIntervals({{1, 2}, {1, 2}, {1, 2}})', expect: '2' },
            { name: 'đã rời nhau', expr: 'eraseOverlapIntervals({{1, 2}, {2, 3}})', expect: '0', hidden: true },
          ],
          hints: [
            'Sort các khoảng theo điểm KẾT THÚC (a[1] < b[1]) tăng dần!',
            'Luôn giữ lại khoảng kết thúc sớm nhất để tối đa khoảng trống cho phần sau.',
            'Giữ lastEnd = intervals[0][1]; với mỗi khoảng kế tiếp nếu cur[0] >= lastEnd thì giữ lại (lastEnd = cur[1]), ngược lại thì phải xóa bỏ (removed++).',
          ],
          solution: `int eraseOverlapIntervals(vector<vector<int>> intervals) {
    if (intervals.empty()) return 0;
    sort(intervals.begin(), intervals.end(), [](const vector<int>& a, const vector<int>& b) {
        return a[1] < b[1];
    });
    int removed = 0;
    int lastEnd = intervals[0][1];
    for (size_t i = 1; i < intervals.size(); ++i) {
        if (intervals[i][0] >= lastEnd) {
            lastEnd = intervals[i][1];
        } else {
            removed++;
        }
    }
    return removed;
}
`,
        },
        {
          id: 'c09-l03-e4',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Có thể nhảy tới cuối mảng không (Jump Game)',
          prompt: 'Cho mảng số nguyên không âm `nums` trong đó `nums[i]` là độ dài bước nhảy tối đa có thể nhảy sang phải từ vị trí `i`. Bắt đầu tại `0`, kiểm tra xem có thể chạm tới chỉ số cuối `n - 1` hay không.\nViết hàm `bool canJump(const vector<int>& nums)` trong O(n) thời gian, O(1) bộ nhớ.',
          starter: `bool canJump(const vector<int>& nums) {
    return false;
}
`,
          tests: [
            { name: 'nhảy được', expr: 'canJump({2, 3, 1, 1, 4})', expect: 'true' },
            { name: 'kẹt tại số 0', expr: 'canJump({3, 2, 1, 0, 4})', expect: 'false' },
            { name: '1 phần tử', expr: 'canJump({0})', expect: 'true', hidden: true },
          ],
          hints: [
            'Theo dõi biến farthest = 0 (vị trí xa nhất có thể với tới tính tới hiện tại).',
            'Duyệt i từ 0 tới n - 1: nếu i > farthest thì vị trí i không tới được -> trả false ngay!',
            'Cập nhật farthest = max(farthest, i + nums[i]); nếu farthest >= n - 1 trả true.',
          ],
          solution: `bool canJump(const vector<int>& nums) {
    int n = static_cast<int>(nums.size());
    int farthest = 0;
    for (int i = 0; i < n; ++i) {
        if (i > farthest) return false;
        farthest = max(farthest, i + nums[i]);
        if (farthest >= n - 1) return true;
    }
    return true;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong bài `eraseOverlapIntervals`, tại sao ta PHẢI sắp xếp theo **điểm kết thúc `end` tăng dần** thay vì điểm bắt đầu `start`?',
          options: [
            'Vì chọn khoảng kết thúc sớm nhất luôn để lại phần thời gian còn lại phía sau rộng nhất (tham lam tối ưu), còn chọn khoảng bắt đầu sớm có thể rất dài và che hết các khoảng ngắn bên trong',
            'Vì không thể sort theo `start` trong C++',
            'Vì khoảng có `end` nhỏ hơn luôn có `start` nhỏ hơn',
            'Để tìm được vị trí chèn mới',
          ],
          answer: 0,
          explain: 'Ví dụ `[1, 100], [2, 3], [4, 5]`: sort theo `start` sẽ chọn `[1, 100]` và phải xóa 2 khoảng; sort theo `end` chọn `[2, 3]` và `[4, 5]`, chỉ xóa 1 khoảng!',
        },
        {
          q: 'Độ phức tạp thời gian của `mergeIntervals` và `eraseOverlapIntervals` là bao nhiêu?',
          options: ['O(n log n) (do bước `std::sort`)', 'O(n)', 'O(n²)', 'O(log n)'],
          answer: 0,
          explain: 'Sắp xếp `n` khoảng mất O(n log n), vòng lặp duyệt sau đó mất O(n).',
        },
        {
          q: 'Trong bài `maxProfitMulti` (`{1, 2, 5}`), tại sao cộng `1 -> 2` rồi `2 -> 5` lại cho cùng tổng lợi nhuận với mua ở `1` bán ở `5`?',
          options: [
            'Vì (2 - 1) + (5 - 2) = 5 - 1 = 4: mọi bước tăng liên tiếp cộng lại bằng đúng biên độ từ đáy lên đỉnh',
            'Vì cổ phiếu chỉ tăng giá không bao giờ giảm',
            'Vì có thể mua bán 2 lần cho cùng 1 cổ phiếu',
            'Chỉ đúng khi mảng có đúng 3 phần tử',
          ],
          answer: 0,
          explain: 'Tổng vi phân các đoạn tăng từng ngày triệt tiêu phần giữa và cho đúng lợi nhuận từ đáy cục bộ lên đỉnh cục bộ.',
        },
      ],
    },
  ],
  project: {
    id: 'c09-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 9: Nhảy tới cuối mảng với số bước ít nhất (Jump Game II)',
    prompt: 'Cho mảng số nguyên không âm `nums` (n ≥ 1), đảm bảo luôn có đường nhảy từ chỉ số `0` tới chỉ số `n - 1` (`nums[i]` là số bước nhảy tối đa từ `i`).\nTìm **số lần nhảy ít nhất** để tới `n - 1`.\n\nVí dụ: `nums = {2, 3, 1, 1, 4}` → `2` (nhảy `0 → 1 → 4`).\n\nViết hàm `int jumpMinSteps(const vector<int>& nums)` đạt **O(n) thời gian** và **O(1) bộ nhớ** (BFS tham lam theo tầng chỉ số).',
    starter: `int jumpMinSteps(const vector<int>& nums) {
    // Gợi ý: giữ phạm vi tầng hiện tại [0..curEnd] và vị trí xa nhất farthest cho tầng kế tiếp!
    return 0;
}
`,
    tests: [
      { name: 'ví dụ 1', expr: 'jumpMinSteps({2, 3, 1, 1, 4})', expect: '2' },
      { name: 'có số 0 ở giữa', expr: 'jumpMinSteps({2, 3, 0, 1, 4})', expect: '2' },
      { name: '1 phần tử', expr: 'jumpMinSteps({0})', expect: '0' },
      { name: 'mỗi bước tiến 1 ô', expr: 'jumpMinSteps({1, 1, 1, 1, 1})', expect: '4', hidden: true },
    ],
    hints: [
      'Khởi tạo jumps = 0, curEnd = 0, farthest = 0.',
      'Chú ý vòng lặp chỉ chạy từ i = 0 đến n - 2 (vì tới n - 1 là đã đến đích, không nhảy thêm!).',
      'Cập nhật farthest = max(farthest, i + nums[i]); khi i == curEnd thì tăng jumps++ và gán curEnd = farthest.',
    ],
    solution: `int jumpMinSteps(const vector<int>& nums) {
    int n = static_cast<int>(nums.size());
    int jumps = 0, curEnd = 0, farthest = 0;
    for (int i = 0; i < n - 1; ++i) {
        farthest = max(farthest, i + nums[i]);
        if (i == curEnd) {
            jumps++;
            curEnd = farthest;
        }
    }
    return jumps;
}
`,
  },
};
