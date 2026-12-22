/* Xưởng Thuật toán C++ · Chương 5: Stack, Queue, Deque & Monotonic Stack. */
'use strict';

module.exports = {
  id: 'c05',
  part: 'ds',
  no: 5,
  title: 'Stack, Queue, Deque & Monotonic Stack',
  summary: 'Giải quyết các bài toán lồng ghép bằng stack, hàng đợi FIFO, kỹ thuật Ngăn xếp đơn điệu (Monotonic Stack) O(n) và Hàng đợi đơn điệu (Monotonic Deque).',
  lessons: [
    // ---------------------------------------------------------------- 5.1
    {
      id: 'c05-l01',
      title: 'stack và queue: ngoặc hợp lệ, biểu thức & đường dẫn',
      minutes: 25,
      prereq: ['c01-l02'],
      concepts: ['std-stack', 'std-queue', 'string-as-stack', 'rpn', 'path-simplify'],
      goals: [
        'Sử dụng `std::stack` (hoặc `std::string` / `vector` như stack để duyệt ngược/nối kết quả dễ dàng)',
        'Nhận biết bẫy gọi `.top()` hoặc `.pop()` khi `stack` đang rỗng (gây Undefined Behavior / Crash)',
        'Xử lý biểu thức hậu tố RPN và rút gọn đường dẫn Unix chuẩn',
      ],
      sections: [
        {
          type: 'text',
          md: '**`stack` (LIFO — vào sau ra trước)** dùng mỗi khi bạn cần **ghép cặp đối tượng gần nhất chưa đóng** (dấu ngoặc, thẻ HTML, backspace `#`, quay lại thư mục cha `..`).\n\n**Mẹo C++ rất tiện:** khi kết quả là chuỗi hoặc mảng (như đường dẫn Unix, bỏ ký tự `#`), dùng **`vector<string>` hoặc `string` làm stack** (`push_back`, `pop_back`, `back()`) vừa giữ tính LIFO O(1), vừa duyệt từ đầu đến cuối ở bước cuối cùng mà không cần đổ ngược stack!',
        },
        {
          type: 'compare',
          leftLabel: 'Lỗi crash vì quên kiểm empty()',
          rightLabel: 'Kiểm tra an toàn trước khi pop/top',
          left: `stack<char> st;
for (char c : s) {
    if (c == ')' && st.top() == '(') st.pop();
    // CRASH ngay nếu s bắt đầu bằng ')'!
}`,
          right: `string st;
for (char c : s) {
    if (c == '(') st.push_back(c);
    else {
        if (st.empty() || st.back() != '(') return false;
        st.pop_back();
    }
}`,
          note: 'Trong C++, `st.top()` và `st.pop()` trên stack/vector rỗng không ném ngoại lệ mà gây **Undefined Behavior** (thường crash ngay). Luôn kiểm `!st.empty()` trước!',
        },
        {
          type: 'example',
          title: 'Tách chuỗi theo dấu / với stringstream để rút gọn đường dẫn',
          code: `#include <iostream>
#include <sstream>
#include <string>
#include <vector>
using namespace std;

int main() {
    string path = "/home//user/../docs/./cpp/";
    stringstream ss(path);
    string seg;
    vector<string> st;
    while (getline(ss, seg, '/')) {
        if (seg.empty() || seg == ".") continue;
        if (seg == "..") { if (!st.empty()) st.pop_back(); }
        else st.push_back(seg);
    }
    string res;
    for (const string& s : st) res += "/" + s;
    cout << (res.empty() ? "/" : res) << '\\n';
    return 0;
}`,
          output: '/home/docs/cpp',
        },
      ],
      exercises: [
        {
          id: 'c05-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra ngoặc hợp lệ (Valid Parentheses)',
          prompt: 'Cho chuỗi `s` chỉ gồm các ký tự `(`, `)`, `{`, `}`, `[`, `]`. Kiểm tra xem chuỗi ngoặc có đóng mở đúng thứ tự và khớp loại không.\nViết hàm `bool isValidParentheses(const string& s)`.',
          starter: `bool isValidParentheses(const string& s) {
    return false;
}
`,
          tests: [
            { name: 'nhiều loại hợp lệ', expr: 'isValidParentheses("()[]{}")', expect: 'true' },
            { name: 'lồng nhau hợp lệ', expr: 'isValidParentheses("({[]})")', expect: 'true' },
            { name: 'sai thứ tự', expr: 'isValidParentheses("([)]")', expect: 'false' },
            { name: 'dư ngoặc đóng', expr: 'isValidParentheses("]")', expect: 'false', hidden: true },
          ],
          hints: [
            'Dùng stack<char> (hoặc string): khi gặp ngoặc mở, đẩy vào stack (hoặc đẩy luôn ngoặc đóng tương ứng vào stack cho gọn!).',
            'Khi gặp ngoặc đóng: kiểm tra !st.empty() và phần tử đỉnh khớp nhau rồi pop.',
            'Cuối vòng lặp nhớ kiểm tra st.empty() (tránh còn thừa ngoặc mở như "((").',
          ],
          solution: `bool isValidParentheses(const string& s) {
    string st;
    for (char c : s) {
        if (c == '(') st.push_back(')');
        else if (c == '{') st.push_back('}');
        else if (c == '[') st.push_back(']');
        else {
            if (st.empty() || st.back() != c) return false;
            st.pop_back();
        }
    }
    return st.empty();
}
`,
        },
        {
          id: 'c05-l01-e2',
          difficulty: 'easy',
          level: 2,
          title: 'Tính giá trị biểu thức hậu tố (Evaluate RPN)',
          prompt: 'Cho mảng chuỗi `tokens` biểu diễn một biểu thức theo Ký pháp nghịch đảo Ba Lan (Reverse Polish Notation), các toán tử là `+`, `-`, `*`, `/` (chia nguyên hướng về 0 giống phép chia `/` của C++).\nViết hàm `int evalRPN(const vector<string>& tokens)` trả về kết quả biểu thức.',
          starter: `int evalRPN(const vector<string>& tokens) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'evalRPN({"2", "1", "+", "3", "*"})', expect: '9' },
            { name: 'có phép chia và số âm', expr: 'evalRPN({"4", "13", "5", "/", "+"})', expect: '6' },
            { name: 'biểu thức phức tạp', expr: 'evalRPN({"10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"})', expect: '22', hidden: true },
          ],
          hints: [
            'Duyệt từng token: nếu là toán tử ("+", "-", "*", "/"), pop 2 số: b trước rồi tới a (thứ tự tính là a op b!).',
            'Cẩn thận: với "-" và "/", a - b khác b - a! Số lấy ra đầu tiên là vế PHẢI (b).',
            'Nếu là số thì chuyển bằng stoi(tok) hoặc stoll(tok) và đẩy vào stack<long long>.',
          ],
          solution: `int evalRPN(const vector<string>& tokens) {
    stack<long long> st;
    for (const string& tok : tokens) {
        if (tok == "+" || tok == "-" || tok == "*" || tok == "/") {
            long long b = st.top(); st.pop();
            long long a = st.top(); st.pop();
            if (tok == "+") st.push(a + b);
            else if (tok == "-") st.push(a - b);
            else if (tok == "*") st.push(a * b);
            else st.push(a / b);
        } else {
            st.push(stoll(tok));
        }
    }
    return static_cast<int>(st.top());
}
`,
        },
        {
          id: 'c05-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Rút gọn đường dẫn Unix (Simplify Path)',
          prompt: 'Cho chuỗi đường dẫn tuyệt đối Unix `path` (chứa `/`, `.`, `..`, nhiều dấu `/` liên tiếp và tên thư mục). Hãy chuẩn hóa về dạng đường dẫn tối giản: bắt đầu bằng `/`, phân cách bằng đúng 1 `/`, không có `/` ở cuối (trừ thư mục gốc `/`), và không chứa `.` hay `..`.\nViết hàm `string simplifyPath(const string& path)`.',
          starter: `string simplifyPath(const string& path) {
    return "/";
}
`,
          tests: [
            { name: 'nhiều dấu // và / cuối', expr: 'simplifyPath("/home//foo/")', expect: '"/home/foo"' },
            { name: 'quay về gốc từ /..', expr: 'simplifyPath("/../")', expect: '"/"' },
            { name: 'nhiều cấp .. và .', expr: 'simplifyPath("/a/./b/../../c/")', expect: '"/c"' },
            { name: 'tên thư mục có ba dấu chấm', expr: 'simplifyPath("/.../a/../b")', expect: '"/.../b"', hidden: true },
          ],
          hints: [
            'Dùng stringstream ss(path) và while (getline(ss, seg, \'/\')) để tách từng thành phần.',
            'Nếu seg rỗng hoặc seg == "." thì bỏ qua; nếu seg == ".." thì pop nếu stack không rỗng; ngược lại push_back(seg).',
            'Nối các phần tử trong stack lại thành "/a/b"; nếu rỗng trả về "/".',
          ],
          solution: `string simplifyPath(const string& path) {
    stringstream ss(path);
    string seg;
    vector<string> st;
    while (getline(ss, seg, '/')) {
        if (seg.empty() || seg == ".") continue;
        if (seg == "..") {
            if (!st.empty()) st.pop_back();
        } else {
            st.push_back(seg);
        }
    }
    if (st.empty()) return "/";
    string out;
    for (const string& s : st) {
        out.push_back('/');
        out += s;
    }
    return out;
}
`,
        },
        {
          id: 'c05-l01-e4',
          difficulty: 'easy',
          level: 1,
          title: 'So sánh chuỗi có phím xóa Backspace (#)',
          prompt: 'Cho hai chuỗi `s` và `t` trong đó ký tự `#` đại diện cho phím xóa lùi (xóa 1 ký tự liền trước nếu có). Kiểm tra xem hai chuỗi sau khi gõ xong có giống nhau không.\nViết hàm `bool backspaceCompare(const string& s, const string& t)`.',
          starter: `bool backspaceCompare(const string& s, const string& t) {
    return false;
}
`,
          tests: [
            { name: 'khớp nhau', expr: 'backspaceCompare("ab#c", "ad#c")', expect: 'true' },
            { name: 'xóa rỗng', expr: 'backspaceCompare("ab##", "c#d#")', expect: 'true' },
            { name: 'khác nhau', expr: 'backspaceCompare("a#c", "b")', expect: 'false' },
            { name: 'nhiều # ở đầu', expr: 'backspaceCompare("###a", "a")', expect: 'true', hidden: true },
          ],
          hints: [
            'Viết một hàm phụ build(str) trả về chuỗi cuối cùng sau khi xử lý các phím #.',
            'Dùng string như một stack: gặp # và !res.empty() thì gọi res.pop_back(); nếu không phải # thì gọi res.push_back(c).',
            'So sánh build(s) == build(t) để trả về kết quả.',
          ],
          solution: `bool backspaceCompare(const string& s, const string& t) {
    auto build = [](const string& str) {
        string res;
        for (char c : str) {
            if (c == '#') {
                if (!res.empty()) res.pop_back();
            } else {
                res.push_back(c);
            }
        }
        return res;
    };
    return build(s) == build(t);
}
`,
        },
        {
          id: 'c05-l01-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa mọi cặp ký tự giống nhau liền kề',
          prompt: 'Cho chuỗi `s`. Liên tục xóa các cặp gồm **2 ký tự giống nhau đứng cạnh nhau** cho tới khi không còn xóa được nữa và trả về chuỗi kết quả (mất O(n) bằng Stack).\nViết hàm `string removeAdjacentDuplicates(const string& s)`.',
          starter: `string removeAdjacentDuplicates(const string& s) {
    return "";
}
`,
          tests: [
            { name: 'hiệu ứng dây chuyền', expr: 'removeAdjacentDuplicates("abbaca")', expect: '"ca"' },
            { name: 'xóa hết sạch', expr: 'removeAdjacentDuplicates("abba")', expect: '""' },
            { name: 'không có cặp trùng', expr: 'removeAdjacentDuplicates("azxxzy")', expect: '"ay"', hidden: true },
          ],
          hints: [
            'Dùng chính string st làm stack: vừa hỗ trợ push_back/pop_back/back() vừa trả về luôn!',
            'Với mỗi ký tự c: nếu !st.empty() && st.back() == c thì st.pop_back().',
            'Ngược lại gọi st.push_back(c).',
          ],
          solution: `string removeAdjacentDuplicates(const string& s) {
    string st;
    for (char c : s) {
        if (!st.empty() && st.back() == c) st.pop_back();
        else st.push_back(c);
    }
    return st;
}
`,
        },
        {
          id: 'c05-l01-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Tính điểm trò chơi bóng chày bằng Stack (Baseball Game)',
          prompt: 'Cho danh sách chuỗi thao tác `ops`:\n- Số nguyên `x`: ghi thêm điểm `x`.\n- `"+"`: ghi thêm điểm bằng tổng **2 điểm hợp lệ gần nhất**.\n- `"D"`: ghi thêm điểm bằng **gấp đôi** điểm hợp lệ gần nhất.\n- `"C"`: hủy (xóa bỏ) điểm hợp lệ gần nhất.\nTrả về tổng tất cả điểm còn lại sau khi chạy hết `ops`.\nViết hàm `int calPoints(const vector<string>& ops)`.',
          starter: `int calPoints(const vector<string>& ops) {
    return 0;
}
`,
          tests: [
            { name: 'đủ cả 4 thao tác', expr: 'calPoints({"5", "2", "C", "D", "+"})', expect: '30' },
            { name: 'có số âm', expr: 'calPoints({"5", "-2", "4", "C", "D", "9", "+", "+"})', expect: '27' },
            { name: 'bị C xóa hết', expr: 'calPoints({"1", "C"})', expect: '0', hidden: true },
          ],
          hints: [
            'Dùng vector<int> st (làm stack vì cần xem st[st.size() - 2] cho "+").',
            'Với "C": st.pop_back(); với "D": st.push_back(2 * st.back()); với "+": st.push_back(st.back() + st[st.size() - 2]);',
            'Còn lại chuyển bằng stoi(op) rồi cộng dồn tất cả phần tử trong st.',
          ],
          solution: `int calPoints(const vector<string>& ops) {
    vector<int> st;
    for (const string& op : ops) {
        if (op == "C") {
            st.pop_back();
        } else if (op == "D") {
            st.push_back(2 * st.back());
        } else if (op == "+") {
            size_t m = st.size();
            st.push_back(st[m - 1] + st[m - 2]);
        } else {
            st.push_back(stoi(op));
        }
    }
    int sum = 0;
    for (int x : st) sum += x;
    return sum;
}
`,
        },
        {
          id: 'c05-l01-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Giải mã chuỗi k[encoded] lồng nhau (Decode String)',
          prompt: 'Cho chuỗi mã hóa theo quy tắc `k[chuỗi]` (trong đó `k ≥ 1` và các cặp ngoặc có thể lồng nhau nhiều tầng). Hãy trả về chuỗi sau khi giải mã.\nVí dụ: `"3[a2[c]]"` → `"accaccacc"`.\nViết hàm `string decodeString(const string& s)`.',
          starter: `string decodeString(const string& s) {
    return "";
}
`,
          tests: [
            { name: 'lồng nhau', expr: 'decodeString("3[a2[c]]")', expect: '"accaccacc"' },
            { name: 'nhiều đoạn nối tiếp', expr: 'decodeString("2[abc]3[cd]ef")', expect: '"abcabccdcdcdef"' },
            { name: 'hệ số nhiều chữ số', expr: 'decodeString("10[a]")', expect: '"aaaaaaaaaa"', hidden: true },
          ],
          hints: [
            'Dùng 2 stack song song: stack<int> cntSt và stack<string> strSt, kèm curNum = 0 và curStr = "".',
            'Gặp chữ số: curNum = curNum * 10 + (c - \'0\'). Gặp \'[\': đẩy curNum và curStr vào 2 stack rồi reset cả hai.',
            'Gặp \']\': pop k và prevStr, nối curStr đúng k lần vào sau prevStr rồi gán lại cho curStr.',
          ],
          solution: `string decodeString(const string& s) {
    stack<int> cntSt;
    stack<string> strSt;
    string cur;
    int num = 0;
    for (char c : s) {
        if (isdigit(static_cast<unsigned char>(c))) {
            num = num * 10 + (c - '0');
        } else if (c == '[') {
            cntSt.push(num);
            strSt.push(cur);
            num = 0;
            cur.clear();
        } else if (c == ']') {
            int k = cntSt.top(); cntSt.pop();
            string prev = strSt.top(); strSt.pop();
            for (int i = 0; i < k; ++i) prev += cur;
            cur = move(prev);
        } else {
            cur.push_back(c);
        }
    }
    return cur;
}
`,
        },
        {
          id: 'c05-l01-e8',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Số ngoặc tối thiểu cần chèn cho chuỗi hợp lệ',
          prompt: 'Cho chuỗi `s` chỉ gồm `\'(\'` và `\')\'\`. Trong một bước bạn có thể chèn một dấu `\'(\'` hoặc `\')\'` vào bất kỳ vị trí nào. Tìm số bước **ít nhất** để biến `s` thành dãy ngoặc hợp lệ.\nViết hàm `int minAddToMakeValid(const string& s)` đạt O(n) thời gian, O(1) bộ nhớ.',
          starter: `int minAddToMakeValid(const string& s) {
    return 0;
}
`,
          tests: [
            { name: 'thiếu ngoặc mở', expr: 'minAddToMakeValid("())")', expect: '1' },
            { name: 'cần chèn 3 ngoặc đóng', expr: 'minAddToMakeValid("(((")', expect: '3' },
            { name: 'ngược thứ tự', expr: 'minAddToMakeValid("()))((")', expect: '4', hidden: true },
          ],
          hints: [
            'Giữ biến open đếm số ngoặc \'(\' chưa ghép và need đếm số ngoặc \'(\' thiếu buộc phải chèn thêm.',
            'Gặp \'(\': open++. Gặp \')\': nếu open > 0 thì open-- (ghép cặp!), ngược lại need++.',
            'Cuối cùng tổng ngoặc cần chèn là need + open.',
          ],
          solution: `int minAddToMakeValid(const string& s) {
    int open = 0, need = 0;
    for (char c : s) {
        if (c == '(') {
            open++;
        } else {
            if (open > 0) open--;
            else need++;
        }
    }
    return need + open;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong biểu thức hậu tố RPN `{"10", "3", "-"}`, sau khi pop `b` rồi `a` từ stack thì phép tính đúng là gì?',
          options: ['`a - b` (`10 - 3 = 7`)', '`b - a` (`3 - 10 = -7`)', '`a + b`', '`b / a`'],
          answer: 0,
          explain: 'Số được đẩy vào trước (`10`) nằm dưới đáy (`a`), số đẩy sau (`3`) nằm trên đỉnh (`b`). Pop lần 1 lấy `b`, lần 2 lấy `a`, nên biểu thức là `a - b`.',
        },
        {
          q: 'Tại sao kiểm tra chuỗi `"-11"` bằng `isdigit(tok[0])` là KHÔNG đủ trong `evalRPN`?',
          options: [
            'Vì số âm bắt đầu bằng dấu `\'-\'`, dễ bị nhầm với toán tử trừ `"-"`; cần kiểm tra toán tử bằng `tok == "-"` (độ dài 1)',
            'Vì `isdigit` không chạy với chuỗi `std::string`',
            'Vì số âm phải dùng `unsigned int`',
            'Vì `stoi` không đọc được dấu `-`',
          ],
          answer: 0,
          explain: 'Toán tử `"-"` có độ dài 1, còn `"-11"` bắt đầu bằng `\'-\'` nhưng là một số âm.',
        },
        {
          q: 'Vì sao dùng `vector<string>` thay cho `stack<string>` lại tiện hơn ở bài `simplifyPath`?',
          options: [
            '`vector` vẫn có `push_back`/`pop_back`/`back` O(1), lại có thể duyệt xuôi từ đầu đến cuối để ghép kết quả không cần đảo ngược',
            'Vì `std::stack` không chứa được `std::string`',
            '`vector::pop_back` trả về giá trị đã xóa',
            '`std::stack` tốn O(log n) mỗi thao tác',
          ],
          answer: 0,
          explain: '`std::stack` không có iterator duyệt từ đáy lên đỉnh; `vector` vừa làm stack O(1) vừa duyệt xuôi tự nhiên.',
        },
      ],
    },

    // ---------------------------------------------------------------- 5.2
    {
      id: 'c05-l02',
      title: 'Monotonic Stack (Ngăn xếp đơn điệu)',
      minutes: 25,
      prereq: ['c05-l01'],
      concepts: ['monotonic-stack', 'next-greater-element', 'push-pop-index'],
      goals: [
        'Nhận diện dạng bài tìm phần tử "lớn hơn/nhỏ hơn đầu tiên bên trái hoặc bên phải" trong O(n)',
        'Biết lưu **chỉ số `i`** vào stack (thay vì giá trị) để tính ngay khoảng cách ngày hoặc độ rộng hình chữ nhật',
      ],
      sections: [
        {
          type: 'text',
          md: '**Monotonic Stack** là stack giữ các phần tử luôn **tăng dần** hoặc **giảm dần** từ đáy lên đỉnh.\n\n**Bài toán mẫu:** Với mỗi phần tử `a[i]`, tìm phần tử đầu tiên bên phải lớn hơn nó (`Next Greater Element`).\n- Duy trì stack giảm dần (chỉ chứa **chỉ số** của các phần tử chưa tìm được ai lớn hơn).\n- Khi gặp `a[i]`: trong khi `!st.empty() && a[i] > a[st.back()]`, toàn bộ các chỉ số bị pop ra đều nhận `a[i]` (hoặc `i - idx`) làm đáp án đầu tiên bên phải!',
        },
        {
          type: 'compare',
          leftLabel: 'Vét cạn đi tìm bên phải O(n^2)',
          rightLabel: 'Monotonic Stack O(n)',
          left: `vector<int> ans(n, 0);
for (int i = 0; i < n; ++i) {
    for (int j = i + 1; j < n; ++j) {
        if (T[j] > T[i]) { ans[i] = j - i; break; }
    }
}`,
          right: `vector<int> ans(n, 0), st;
for (int i = 0; i < n; ++i) {
    while (!st.empty() && T[i] > T[st.back()]) {
        int idx = st.back(); st.pop_back();
        ans[idx] = i - idx;
    }
    st.push_back(i);
}`,
          note: 'Mỗi chỉ số được đẩy vào stack **đúng 1 lần** và lấy ra **tối đa 1 lần** → tổng thời gian chắc chắn là **O(n)**!',
        },
        {
          type: 'example',
          title: 'Next Greater Element theo chỉ số',
          code: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {2, 1, 5, 3, 6};
    int n = (int)a.size();
    vector<int> nge(n, -1), st;
    for (int i = 0; i < n; ++i) {
        while (!st.empty() && a[i] > a[st.back()]) {
            nge[st.back()] = a[i];
            st.pop_back();
        }
        st.push_back(i);
    }
    for (int x : nge) cout << x << " ";
    cout << '\\n';
    return 0;
}`,
          output: '5 5 6 6 -1',
        },
      ],
      exercises: [
        {
          id: 'c05-l02-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Phần tử lớn hơn đầu tiên bên phải',
          prompt: 'Cho mảng `nums`. Với mỗi vị trí `i`, tìm giá trị của phần tử đầu tiên đứng sau `i` và **lớn hơn hẳn** `nums[i]`; nếu không có thì ghi `-1`.\nViết hàm `vector<int> nextGreaterElements(const vector<int>& nums)` trong O(n).',
          starter: `vector<int> nextGreaterElements(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'nextGreaterElements({2, 1, 5, 3, 6})', expect: '{5, 5, 6, 6, -1}' },
            { name: 'giảm dần hoàn toàn', expr: 'nextGreaterElements({5, 4, 3, 2})', expect: '{-1, -1, -1, -1}' },
            { name: 'phần tử bằng nhau', expr: 'nextGreaterElements({3, 3, 4})', expect: '{4, 4, -1}', hidden: true },
          ],
          hints: [
            'Khởi tạo vector<int> res(n, -1) và vector<int> st (lưu chỉ số).',
            'Trong vòng lặp i: while (!st.empty() && nums[i] > nums[st.back()]) { res[st.back()] = nums[i]; st.pop_back(); }',
            'Đẩy i vào st.',
          ],
          solution: `vector<int> nextGreaterElements(const vector<int>& nums) {
    int n = static_cast<int>(nums.size());
    vector<int> res(n, -1), st;
    for (int i = 0; i < n; ++i) {
        while (!st.empty() && nums[i] > nums[st.back()]) {
            res[st.back()] = nums[i];
            st.pop_back();
        }
        st.push_back(i);
    }
    return res;
}
`,
        },
        {
          id: 'c05-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Nhiệt độ hằng ngày (Daily Temperatures)',
          prompt: 'Cho mảng `temperatures` là nhiệt độ từng ngày. Với mỗi ngày `i`, tính số ngày phải chờ để gặp một ngày **ấm hơn hẳn** (`T[j] > T[i]`); nếu không bao giờ ấm hơn thì ghi `0`.\nViết hàm `vector<int> dailyTemperatures(const vector<int>& temperatures)` trong O(n).',
          starter: `vector<int> dailyTemperatures(const vector<int>& temperatures) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'dailyTemperatures({73, 74, 75, 71, 69, 72, 76, 73})', expect: '{1, 1, 4, 2, 1, 1, 0, 0}' },
            { name: 'tăng dần', expr: 'dailyTemperatures({30, 40, 50, 60})', expect: '{1, 1, 1, 0}' },
            { name: 'bằng nhau', expr: 'dailyTemperatures({50, 50, 50})', expect: '{0, 0, 0}', hidden: true },
          ],
          hints: [
            'Giống hệt Next Greater Element: duy trì stack lưu chỉ số các ngày chưa tìm thấy ngày ấm hơn.',
            'Khi temperatures[i] > temperatures[st.back()], pop idx và gán ans[idx] = i - idx.',
            'Khởi tạo mảng kết quả toàn 0 để những ngày không bao giờ ấm hơn giữ nguyên giá trị 0.',
          ],
          solution: `vector<int> dailyTemperatures(const vector<int>& temperatures) {
    int n = static_cast<int>(temperatures.size());
    vector<int> ans(n, 0), st;
    for (int i = 0; i < n; ++i) {
        while (!st.empty() && temperatures[i] > temperatures[st.back()]) {
            int idx = st.back();
            st.pop_back();
            ans[idx] = i - idx;
        }
        st.push_back(i);
    }
    return ans;
}
`,
        },
        {
          id: 'c05-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Va chạm tiểu hành tinh (Asteroid Collision)',
          prompt: 'Cho mảng `asteroids`: giá trị tuyệt đối là kích thước, dấu là hướng bay (`> 0` bay sang phải, `< 0` bay sang trái) với cùng tốc độ. Nếu hai thiên thạch bay ngược chiều gặp nhau, viên nhỏ hơn nổ tung; bằng nhau thì cả hai cùng nổ; bay cùng chiều hoặc ra xa nhau thì không va chạm.\nViết hàm `vector<int> asteroidCollision(const vector<int>& asteroids)` trả về trạng thái cuối cùng.',
          starter: `vector<int> asteroidCollision(const vector<int>& asteroids) {
    return {};
}
`,
          tests: [
            { name: 'nổ 1 viên', expr: 'asteroidCollision({5, 10, -5})', expect: '{5, 10}' },
            { name: 'hai viên bằng nhau', expr: 'asteroidCollision({8, -8})', expect: '{}' },
            { name: 'phá hủy dây chuyền', expr: 'asteroidCollision({10, 2, -5})', expect: '{10}' },
            { name: 'bay ra xa nhau (- rồi +)', expr: 'asteroidCollision({-2, -1, 1, 2})', expect: '{-2, -1, 1, 2}', hidden: true },
          ],
          hints: [
            'Chỉ có va chạm khi viên trên đỉnh stack > 0 (bay phải) VÀ viên đang xét a < 0 (bay trái)! (Lưu ý: -2 rồi +1 KHÔNG va chạm nhau!)',
            'Dùng cờ bool alive = true; trong khi alive && a < 0 && !st.empty() && st.back() > 0:',
            'Nếu st.back() < -a thì st.pop_back(); nếu st.back() == -a thì st.pop_back(); alive = false; ngược lại alive = false.',
          ],
          solution: `vector<int> asteroidCollision(const vector<int>& asteroids) {
    vector<int> st;
    for (int a : asteroids) {
        bool alive = true;
        while (alive && a < 0 && !st.empty() && st.back() > 0) {
            if (st.back() < -a) {
                st.pop_back();
            } else if (st.back() == -a) {
                st.pop_back();
                alive = false;
            } else {
                alive = false;
            }
        }
        if (alive) st.push_back(a);
    }
    return st;
}
`,
        },
        {
          id: 'c05-l02-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Xóa k chữ số để được số nhỏ nhất (Remove K Digits)',
          prompt: 'Cho chuỗi biểu diễn số nguyên không âm `num` và số nguyên `k`. Xóa đúng `k` chữ số khỏi `num` sao cho số mới thu được là **nhỏ nhất có thể** (không chứa chữ số `0` vô nghĩa ở đầu; nếu rỗng trả về `"0"`).\nViết hàm `string removeKdigits(const string& num, int k)`.',
          starter: `string removeKdigits(const string& num, int k) {
    return "0";
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'removeKdigits("1432219", 3)', expect: '"1219"' },
            { name: 'xóa để lộ số 0 đầu', expr: 'removeKdigits("10200", 1)', expect: '"200"' },
            { name: 'xóa hết thành 0', expr: 'removeKdigits("10", 2)', expect: '"0"' },
            { name: 'chuỗi tăng dần xóa từ cuối', expr: 'removeKdigits("12345", 2)', expect: '"123"', hidden: true },
          ],
          hints: [
            'Muốn số nhỏ nhất thì các chữ số lớn đứng trước chữ số nhỏ nên bị xóa bỏ (Monotonic Stack tăng dần!).',
            'Trong khi k > 0 && !st.empty() && st.back() > c: st.pop_back(); k--;',
            'Nếu cuối cùng vẫn còn k > 0 (ví dụ chuỗi tăng dần) thì pop từ cuối cho đủ k, rồi cắt các số 0 ở đầu.',
          ],
          solution: `string removeKdigits(const string& num, int k) {
    string st;
    for (char c : num) {
        while (k > 0 && !st.empty() && st.back() > c) {
            st.pop_back();
            k--;
        }
        st.push_back(c);
    }
    while (k > 0 && !st.empty()) {
        st.pop_back();
        k--;
    }
    size_t pos = st.find_first_not_of('0');
    if (pos == string::npos) return "0";
    return st.substr(pos);
}
`,
        },
        {
          id: 'c05-l02-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Giá sau giảm giá đầu tiên bên phải (Final Prices)',
          prompt: 'Cho mảng giá sản phẩm `prices`. Với mỗi sản phẩm `i`, bạn được giảm một số tiền bằng `prices[j]` với `j > i` **nhỏ nhất** thỏa `prices[j] ≤ prices[i]` (nếu không có, không được giảm). Trả về mảng giá cuối cùng phải trả.\nViết hàm `vector<int> finalPrices(const vector<int>& prices)` đạt O(n) bằng Monotonic Stack.',
          starter: `vector<int> finalPrices(const vector<int>& prices) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'finalPrices({8, 4, 6, 2, 3})', expect: '{4, 2, 4, 2, 3}' },
            { name: 'tăng dần chặt không giảm được', expr: 'finalPrices({1, 2, 3, 4, 5})', expect: '{1, 2, 3, 4, 5}' },
            { name: 'giá bằng nhau được giảm hết', expr: 'finalPrices({10, 1, 1, 6})', expect: '{9, 0, 1, 6}', hidden: true },
          ],
          hints: [
            'Khởi tạo res = prices; giữ stack<int> st chứa chỉ số các sản phẩm đang chờ tìm phần tử nhỏ hơn hoặc bằng bên phải.',
            'Với prices[i]: while (!st.empty() && prices[i] <= prices[st.top()]) { res[st.top()] -= prices[i]; st.pop(); }',
            'Đẩy i vào st.',
          ],
          solution: `vector<int> finalPrices(const vector<int>& prices) {
    vector<int> res = prices;
    stack<int> st;
    for (int i = 0; i < static_cast<int>(prices.size()); ++i) {
        while (!st.empty() && prices[i] <= prices[st.top()]) {
            res[st.top()] -= prices[i];
            st.pop();
        }
        st.push(i);
    }
    return res;
}
`,
        },
        {
          id: 'c05-l02-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Phần tử lớn hơn tiếp theo giữa hai mảng (Next Greater I)',
          prompt: 'Cho `nums1` là tập con của `nums2` (các số trong `nums2` đôi một phân biệt). Với mỗi số `x` trong `nums1`, tìm giá trị lớn hơn hẳn đầu tiên nằm **bên phải** `x` trong `nums2` (không có thì ghi `-1`).\nViết hàm `vector<int> nextGreaterElementI(const vector<int>& nums1, const vector<int>& nums2)` đạt O(|nums1| + |nums2|).',
          starter: `vector<int> nextGreaterElementI(const vector<int>& nums1, const vector<int>& nums2) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'nextGreaterElementI({4, 1, 2}, {1, 3, 4, 2})', expect: '{-1, 3, -1}' },
            { name: 'tăng dần đều', expr: 'nextGreaterElementI({2, 4}, {1, 2, 3, 4})', expect: '{3, -1}' },
            { name: '1 phần tử', expr: 'nextGreaterElementI({7}, {7})', expect: '{-1}', hidden: true },
          ],
          hints: [
            'Dùng Monotonic Stack giảm dần duyệt qua nums2 để tiền xử lý vào unordered_map<int, int> ng: ng[val] = phần tử lớn hơn bên phải.',
            'Khi gặp x > st.top(): ghi ng[st.top()] = x và pop khỏi stack.',
            'Cuối cùng duyệt nums1, tra ng.count(x) ? ng[x] : -1.',
          ],
          solution: `vector<int> nextGreaterElementI(const vector<int>& nums1, const vector<int>& nums2) {
    unordered_map<int, int> ng;
    stack<int> st;
    for (int x : nums2) {
        while (!st.empty() && x > st.top()) {
            ng[st.top()] = x;
            st.pop();
        }
        st.push(x);
    }
    vector<int> res;
    res.reserve(nums1.size());
    for (int x : nums1) {
        auto it = ng.find(x);
        res.push_back(it == ng.end() ? -1 : it->second);
    }
    return res;
}
`,
        },
        {
          id: 'c05-l02-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Phần tử lớn hơn tiếp theo trên mảng vòng (Next Greater II)',
          prompt: 'Cho mảng vòng tròn `nums` (sau phần tử cuối quay lại phần tử đầu). Với mỗi vị trí `i`, tìm giá trị lớn hơn hẳn đầu tiên khi đi tiếp theo chiều kim đồng hồ (không có thì ghi `-1`).\nViết hàm `vector<int> nextGreaterCircular(const vector<int>& nums)` đạt O(n).',
          starter: `vector<int> nextGreaterCircular(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: 'vòng quay lại tìm thấy 2', expr: 'nextGreaterCircular({1, 2, 1})', expect: '{2, -1, 2}' },
            { name: 'nhiều vòng hơn', expr: 'nextGreaterCircular({1, 2, 3, 4, 3})', expect: '{2, 3, 4, -1, 4}' },
            { name: 'toàn giá trị bằng nhau', expr: 'nextGreaterCircular({5, 5, 5})', expect: '{-1, -1, -1}', hidden: true },
          ],
          hints: [
            'Mở rộng vòng tròn bằng cách duyệt i từ 0 tới 2 * n - 1 và lấy idx = i % n!',
            'Chỉ đẩy idx vào stack trong lượt đầu tiên (i < n).',
            'Trong khi !st.empty() && nums[idx] > nums[st.top()]: gán res[st.top()] = nums[idx]; st.pop();',
          ],
          solution: `vector<int> nextGreaterCircular(const vector<int>& nums) {
    int n = static_cast<int>(nums.size());
    vector<int> res(n, -1);
    stack<int> st;
    for (int i = 0; i < 2 * n; ++i) {
        int idx = i % n;
        while (!st.empty() && nums[idx] > nums[st.top()]) {
            res[st.top()] = nums[idx];
            st.pop();
        }
        if (i < n) st.push(idx);
    }
    return res;
}
`,
        },
        {
          id: 'c05-l02-e8',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Nhịp tăng giá cổ phiếu liên tiếp (Stock Span)',
          prompt: 'Cho mảng giá cổ phiếu theo từng ngày `prices`. Nhịp (span) của ngày `i` là số ngày liên tiếp tối đa tính từ ngày `i` **ngược về trước** (kể cả ngày `i`) có giá `≤ prices[i]`.\nViết hàm `vector<int> stockSpans(const vector<int>& prices)` đạt O(n) bằng Monotonic Stack.',
          starter: `vector<int> stockSpans(const vector<int>& prices) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'stockSpans({100, 80, 60, 70, 60, 75, 85})', expect: '{1, 1, 1, 2, 1, 4, 6}' },
            { name: 'tăng liên tiếp', expr: 'stockSpans({10, 20, 30, 40})', expect: '{1, 2, 3, 4}' },
            { name: 'bằng giá liên tiếp', expr: 'stockSpans({50, 50, 50})', expect: '{1, 2, 3}', hidden: true },
          ],
          hints: [
            'Mỗi ngày i cần tìm ngày gần nhất đứng trước có giá > prices[i] (Previous Greater Element!).',
            'Hoặc lưu pair<int, int> {price, span} trong stack: với giá mới p, span = 1; while (!st.empty() && st.top().first <= p) { span += st.top().second; st.pop(); }',
            'Đẩy {p, span} vào stack và thêm span vào kết quả.',
          ],
          solution: `vector<int> stockSpans(const vector<int>& prices) {
    vector<int> res;
    res.reserve(prices.size());
    stack<pair<int, int>> st;
    for (int p : prices) {
        int span = 1;
        while (!st.empty() && st.top().first <= p) {
            span += st.top().second;
            st.pop();
        }
        st.emplace(p, span);
        res.push_back(span);
    }
    return res;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong Monotonic Stack tìm phần tử lớn hơn đầu tiên bên phải, các phần tử trong stack (từ đáy lên đỉnh) luôn có thứ tự nào?',
          options: [
            'Giảm dần (hoặc không tăng)',
            'Tăng dần chặt',
            'Ngẫu nhiên',
            'Xen kẽ chẵn lẻ',
          ],
          answer: 0,
          explain: 'Mỗi khi có phần tử mới lớn hơn đỉnh stack, ta pop hết các đỉnh nhỏ hơn nó ra, nên các phần tử còn lại từ đáy lên đỉnh luôn tạo dãy không tăng.',
        },
        {
          q: 'Trong bài `asteroidCollision`, hai thiên thạch `-5` (đứng trước) và `+10` (đứng sau) có va chạm nhau không?',
          options: [
            'Không, vì `-5` bay sang trái còn `+10` bay sang phải nên chúng đi xa nhau',
            'Có, `+10` phá hủy `-5`',
            'Có, hai viên cộng kích thước lại',
            'Tùy thuộc vào vị trí trong mảng',
          ],
          answer: 0,
          explain: 'Chỉ va chạm khi thiên thạch bên trái đi sang phải (`> 0`) và thiên thạch bên phải đi sang trái (`< 0`).',
        },
        {
          q: 'Trong `removeKdigits`, trường hợp nào vòng lặp chính kết thúc mà `k` vẫn còn `> 0`?',
          options: [
            'Khi các chữ số còn lại đã tăng dần (không giảm), nên chưa bị pop hết ở vòng lặp chính và cần xóa tiếp `k` chữ số lớn nhất ở cuối',
            'Khi có nhiều chữ số `0`',
            'Khi `k == 0` ngay từ đầu',
            'Không bao giờ xảy ra',
          ],
          answer: 0,
          explain: 'Ví dụ `"12345"` với `k = 2`: không chữ số nào bị pop trong vòng `for`, nên phải `pop_back` 2 lần ở cuối để được `"123"`.',
        },
      ],
    },

    // ---------------------------------------------------------------- 5.3
    {
      id: 'c05-l03',
      title: 'deque & Monotonic Queue (Sliding Window Maximum)',
      minutes: 25,
      prereq: ['c05-l02'],
      concepts: ['std-deque', 'monotonic-queue', 'sliding-window-max'],
      goals: [
        'Sử dụng `std::queue` để giữ luồng sự kiện FIFO theo ngưỡng thời gian',
        'Làm chủ **Monotonic Deque** để lấy `max` (hoặc `min`) của mọi cửa sổ trượt độ dài `k` trong **O(n)** thay vì O(n log n)',
      ],
      sections: [
        {
          type: 'text',
          md: 'Với bài **Sliding Window Maximum**, nếu dùng `multiset` hay `priority_queue` sẽ tốn O(n log k). Để đạt chuẩn **O(n)**, dùng **`deque<int>` lưu CHỈ SỐ** giảm dần theo giá trị:\n1. **Loại phần tử hết hạn ở đầu (`front`):** nếu `dq.front() <= i - k` thì `dq.pop_front()`.\n2. **Giữ tính đơn điệu ở cuối (`back`):** trong khi `!dq.empty() && a[dq.back()] <= a[i]`, `dq.pop_back()` (vì `a[i]` vừa lớn hơn/bằng lại sống lâu hơn!).\n3. **Đẩy `i` vào cuối:** `dq.push_back(i)`.\n4. Khi `i >= k - 1`: **phần tử lớn nhất của cửa sổ luôn là `a[dq.front()]`**!',
        },
        {
          type: 'example',
          title: 'Monotonic Deque tìm Max mỗi cửa sổ độ dài k',
          code: `#include <deque>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {1, 3, -1, -3, 5, 3, 6, 7};
    int k = 3;
    deque<int> dq;
    for (int i = 0; i < (int)a.size(); ++i) {
        if (!dq.empty() && dq.front() <= i - k) dq.pop_front();
        while (!dq.empty() && a[dq.back()] <= a[i]) dq.pop_back();
        dq.push_back(i);
        if (i >= k - 1) cout << a[dq.front()] << " ";
    }
    cout << '\\n';
    return 0;
}`,
          output: '3 3 5 5 6 7',
        },
      ],
      exercises: [
        {
          id: 'c05-l03-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Đếm số request trong 3000ms gần nhất',
          prompt: 'Cho mảng tăng dần `times` là thời điểm (ms) của các yêu cầu gửi tới server. Với mỗi yêu cầu tại thời điểm `t`, đếm xem có bao nhiêu yêu cầu xảy ra trong khoảng đóng `[t - 3000, t]`.\nViết hàm `vector<int> recentPingCounts(const vector<int>& times)` bằng `std::queue` trong O(n).',
          starter: `vector<int> recentPingCounts(const vector<int>& times) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ chuẩn', expr: 'recentPingCounts({1, 100, 3001, 3002})', expect: '{1, 2, 3, 3}' },
            { name: 'cách nhau xa', expr: 'recentPingCounts({10, 4000, 8000})', expect: '{1, 1, 1}' },
            { name: 'cùng trong 3000ms', expr: 'recentPingCounts({0, 1000, 2000, 3000})', expect: '{1, 2, 3, 4}', hidden: true },
          ],
          hints: [
            'Tạo queue<int> q.',
            'Với mỗi t: đẩy t vào q; sau đó while (!q.empty() && q.front() < t - 3000) q.pop();',
            'Ghi q.size() vào kết quả.',
          ],
          solution: `vector<int> recentPingCounts(const vector<int>& times) {
    queue<int> q;
    vector<int> res;
    res.reserve(times.size());
    for (int t : times) {
        q.push(t);
        while (!q.empty() && q.front() < t - 3000) q.pop();
        res.push_back(static_cast<int>(q.size()));
    }
    return res;
}
`,
        },
        {
          id: 'c05-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Giá trị lớn nhất của mọi cửa sổ trượt k (O(n))',
          prompt: 'Cho mảng số nguyên `nums` (n ≤ 10^5) và kích thước cửa sổ `k`. Hãy trả về mảng gồm giá trị lớn nhất của mỗi cửa sổ trượt kích thước `k` từ trái sang phải.\nViết hàm `vector<int> maxSlidingWindow(const vector<int>& nums, int k)` đạt **O(n)** bằng `deque`.',
          starter: `vector<int> maxSlidingWindow(const vector<int>& nums, int k) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'maxSlidingWindow({1, 3, -1, -3, 5, 3, 6, 7}, 3)', expect: '{3, 3, 5, 5, 6, 7}' },
            { name: 'k = 1', expr: 'maxSlidingWindow({4, -2}, 1)', expect: '{4, -2}' },
            { name: 'giảm dần', expr: 'maxSlidingWindow({9, 7, 5, 3, 1}, 2)', expect: '{9, 7, 5, 3}', hidden: true },
          ],
          hints: [
            'Dùng deque<int> dq lưu chỉ số (không lưu giá trị!).',
            'Bỏ đầu nếu dq.front() <= i - k. Bỏ các phần tử cuối <= nums[i] vì chúng không thể làm max nữa.',
            'Đẩy i vào cuối dq; nếu i >= k - 1 thì thêm nums[dq.front()] vào kết quả.',
          ],
          solution: `vector<int> maxSlidingWindow(const vector<int>& nums, int k) {
    deque<int> dq;
    vector<int> res;
    int n = static_cast<int>(nums.size());
    if (k <= 0 || n < k) return res;
    res.reserve(n - k + 1);
    for (int i = 0; i < n; ++i) {
        if (!dq.empty() && dq.front() <= i - k) dq.pop_front();
        while (!dq.empty() && nums[dq.back()] <= nums[i]) dq.pop_back();
        dq.push_back(i);
        if (i >= k - 1) res.push_back(nums[dq.front()]);
    }
    return res;
}
`,
        },
        {
          id: 'c05-l03-e3',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Kiểm tra dãy pop hợp lệ của Stack',
          prompt: 'Cho hai mảng số phân biệt `pushed` và `popped` có cùng độ dài. Trả về `true` nếu tồn tại một trình tự thao tác `push` theo thứ tự của `pushed` và `pop` trên một stack rỗng ban đầu sao cho chuỗi phần tử bị `pop` ra khớp đúng `popped`.\nViết hàm `bool validateStackSequences(const vector<int>& pushed, const vector<int>& popped)`.',
          starter: `bool validateStackSequences(const vector<int>& pushed, const vector<int>& popped) {
    return false;
}
`,
          tests: [
            { name: 'hợp lệ', expr: 'validateStackSequences({1, 2, 3, 4, 5}, {4, 5, 3, 2, 1})', expect: 'true' },
            { name: 'không hợp lệ', expr: 'validateStackSequences({1, 2, 3, 4, 5}, {4, 3, 5, 1, 2})', expect: 'false' },
            { name: '1 phần tử', expr: 'validateStackSequences({1}, {1})', expect: 'true', hidden: true },
          ],
          hints: [
            'Mô phỏng trực tiếp bằng stack<int> st và con trỏ j = 0 trên popped.',
            'Với mỗi x trong pushed: đẩy x vào st; sau đó while (!st.empty() && j < n && st.top() == popped[j]) { st.pop(); j++; }',
            'Cuối cùng trả về st.empty() (hoặc j == n).',
          ],
          solution: `bool validateStackSequences(const vector<int>& pushed, const vector<int>& popped) {
    stack<int> st;
    int j = 0, n = static_cast<int>(popped.size());
    for (int x : pushed) {
        st.push(x);
        while (!st.empty() && j < n && st.top() == popped[j]) {
            st.pop();
            j++;
        }
    }
    return st.empty();
}
`,
        },
        {
          id: 'c05-l03-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Trung bình trượt lấy phần nguyên bằng deque',
          prompt: 'Cho luồng dữ liệu `nums` và kích thước cửa sổ `k ≥ 1`. Với mỗi phần tử `nums[i]` khi đi vào cửa sổ (chỉ giữ tối đa `k` phần tử gần nhất), hãy tính **trung bình cộng (chia lấy phần nguyên)** của các phần tử hiện đang nằm trong cửa sổ bằng `std::deque<int>`.\nViết hàm `vector<int> movingAverageFloor(const vector<int>& nums, int k)` đạt O(n).',
          starter: `vector<int> movingAverageFloor(const vector<int>& nums, int k) {
    return {};
}
`,
          tests: [
            { name: 'cửa sổ kích thước 3', expr: 'movingAverageFloor({1, 10, 3, 5}, 3)', expect: '{1, 5, 4, 6}' },
            { name: 'k = 1', expr: 'movingAverageFloor({7, 2, 9}, 1)', expect: '{7, 2, 9}' },
            { name: 'mảng nhỏ hơn k', expr: 'movingAverageFloor({4, 6}, 5)', expect: '{4, 5}', hidden: true },
          ],
          hints: [
            'Dùng deque<int> dq và long long winSum = 0.',
            'Với mỗi x: dq.push_back(x); winSum += x; nếu dq.size() > k thì winSum -= dq.front(); dq.pop_front();',
            'Đẩy static_cast<int>(winSum / dq.size()) vào mảng kết quả.',
          ],
          solution: `vector<int> movingAverageFloor(const vector<int>& nums, int k) {
    deque<int> dq;
    long long winSum = 0;
    vector<int> res;
    res.reserve(nums.size());
    for (int x : nums) {
        dq.push_back(x);
        winSum += x;
        if (static_cast<int>(dq.size()) > k) {
            winSum -= dq.front();
            dq.pop_front();
        }
        res.push_back(static_cast<int>(winSum / static_cast<long long>(dq.size())));
    }
    return res;
}
`,
        },
        {
          id: 'c05-l03-e5',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Đoạn con dài nhất có hiệu max - min ≤ limit (2 Monotonic Deques)',
          prompt: 'Cho mảng `nums` và số nguyên `limit ≥ 0`. Tìm độ dài **đoạn con liên tiếp dài nhất** sao cho hiệu tuyệt đối giữa hai phần tử bất kỳ trong đoạn (tức `max - min`) không vượt quá `limit`.\nViết hàm `int longestSubarrayLimit(const vector<int>& nums, int limit)` đạt **O(n)** bằng 2 `deque` (hoặc O(n log n) bằng `multiset`).',
          starter: `int longestSubarrayLimit(const vector<int>& nums, int limit) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'longestSubarrayLimit({8, 2, 4, 7}, 4)', expect: '2' },
            { name: 'ví dụ dài hơn', expr: 'longestSubarrayLimit({10, 1, 2, 4, 7, 2}, 5)', expect: '4' },
            { name: 'limit bằng 0', expr: 'longestSubarrayLimit({4, 2, 2, 2, 4, 4, 2, 2}, 0)', expect: '3', hidden: true },
          ],
          hints: [
            'Dùng 2 deque lưu chỉ số: maxDq giảm dần (front là max) và minDq tăng dần (front là min).',
            'Khi nums[maxDq.front()] - nums[minDq.front()] > limit: tiến l++, và pop_front khỏi deque nào có front < l!',
            'Cập nhật best = max(best, r - l + 1).',
          ],
          solution: `int longestSubarrayLimit(const vector<int>& nums, int limit) {
    deque<int> maxDq, minDq;
    int l = 0, best = 0;
    for (int r = 0; r < static_cast<int>(nums.size()); ++r) {
        while (!maxDq.empty() && nums[maxDq.back()] <= nums[r]) maxDq.pop_back();
        while (!minDq.empty() && nums[minDq.back()] >= nums[r]) minDq.pop_back();
        maxDq.push_back(r);
        minDq.push_back(r);
        while (nums[maxDq.front()] - nums[minDq.front()] > limit) {
            if (maxDq.front() == l) maxDq.pop_front();
            if (minDq.front() == l) minDq.pop_front();
            l++;
        }
        best = max(best, r - l + 1);
    }
    return best;
}
`,
        },
        {
          id: 'c05-l03-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tìm người chiến thắng vòng tròn (Josephus)',
          prompt: 'Có `n` người chơi đánh số từ `1` tới `n` ngồi thành vòng tròn. Bắt đầu từ người `1`, mỗi lượt đếm đủ `k` người (kể cả người bắt đầu) rồi loại người thứ `k` khỏi vòng; lượt sau bắt đầu từ người kế tiếp. Trả về số hiệu người thắng cuộc cuối cùng.\nViết hàm `int findCircularWinner(int n, int k)`.',
          starter: `int findCircularWinner(int n, int k) {
    return 1;
}
`,
          tests: [
            { name: 'n = 5, k = 2', expr: 'findCircularWinner(5, 2)', expect: '3' },
            { name: 'n = 6, k = 5', expr: 'findCircularWinner(6, 5)', expect: '1' },
            { name: 'n = 1', expr: 'findCircularWinner(1, 3)', expect: '1', hidden: true },
          ],
          hints: [
            'Cách 1 (Queue): đưa 1..n vào queue; mỗi lượt xoay k - 1 lần (lấy front đẩy về back), rồi pop bỏ người thứ k.',
            'Cách 2 (Toán Josephus O(n)): ans = 0; for (int i = 2; i <= n; ++i) ans = (ans + k) % i; return ans + 1;',
            'Cả hai cách đều chạy rất nhanh với n <= 500; công thức Josephus chạy được cả với n lớn!',
          ],
          solution: `int findCircularWinner(int n, int k) {
    int ans = 0;
    for (int i = 2; i <= n; ++i) {
        ans = (ans + k) % i;
    }
    return ans + 1;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong bài *Sliding Window Maximum*, vì sao phải lưu **chỉ số `i`** vào `deque` thay vì lưu thẳng giá trị `nums[i]`?',
          options: [
            'Để kiểm tra xem phần tử đầu hàng đợi (`dq.front()`) đã trôi ra khỏi phạm vi cửa sổ `[i - k + 1, i]` hay chưa',
            'Vì `deque` không lưu được số âm',
            'Vì lưu chỉ số tiết kiệm RAM hơn',
            'Vì không thể so sánh hai giá trị bằng nhau',
          ],
          answer: 0,
          explain: 'Nếu chỉ lưu giá trị, ta không biết khi nào giá trị lớn nhất ở `front()` đã nằm ở vị trí `<= i - k` để loại bỏ.',
        },
        {
          q: 'Ở `maxSlidingWindow`, vì sao khi `nums[dq.back()] <= nums[i]` ta có thể yên tâm xóa `dq.back()` mãi mãi?',
          options: [
            'Vì `nums[i]` vừa lớn hơn (hoặc bằng) nó, lại vừa nằm bên phải nên tồn tại lâu hơn trong các cửa sổ sau; phần tử cũ đó không bao giờ có cơ hội làm max nữa',
            'Vì `deque` chỉ chứa được tối đa `k` phần tử',
            'Vì mảng đã sắp xếp sẵn',
            'Để giữ kích thước kết quả bằng `n - k + 1`',
          ],
          answer: 0,
          explain: 'Một phần tử vừa nhỏ hơn vừa hết hạn sớm hơn phần tử mới thì bị áp đảo hoàn toàn (dominated).',
        },
        {
          q: 'Độ phức tạp thời gian của `maxSlidingWindow` dùng Monotonic Deque là gì?',
          options: ['O(n)', 'O(n log k)', 'O(n · k)', 'O(k log n)'],
          answer: 0,
          explain: 'Mỗi phần tử vào và ra khỏi `deque` tối đa 1 lần, nên tổng chi phí cho toàn mảng là O(n).',
        },
      ],
    },
  ],
  project: {
    id: 'c05-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 5: Hình chữ nhật lớn nhất trong biểu đồ (Largest Rectangle in Histogram)',
    prompt: 'Cho mảng số nguyên không âm `heights` biểu diễn chiều cao các cột liên tiếp có bề rộng `1`. Hãy tìm diện tích hình chữ nhật lớn nhất có thể tạo thành bên trong biểu đồ cột.\n\nVí dụ: `heights = {2, 1, 5, 6, 2, 3}` → `10` (chọn 2 cột cao `5` và `6`, rộng `2`, cao `5`).\n\nViết hàm `int largestRectangleArea(const vector<int>& heights)` đạt **O(n)** bằng Monotonic Stack tăng dần.',
    starter: `int largestRectangleArea(const vector<int>& heights) {
    // Gợi ý: với mỗi cột i, cột đó mở rộng được sang trái/phải cho tới khi gặp cột THẤP hơn nó.
    // Thêm lính canh chiều cao 0 ở cuối để tự động pop sạch stack!
    return 0;
}
`,
    tests: [
      { name: 'ví dụ 1', expr: 'largestRectangleArea({2, 1, 5, 6, 2, 3})', expect: '10' },
      { name: 'hai cột', expr: 'largestRectangleArea({2, 4})', expect: '4' },
      { name: 'cột 0 ở giữa', expr: 'largestRectangleArea({3, 0, 4, 4})', expect: '8' },
      { name: 'tăng dần đều', expr: 'largestRectangleArea({1, 2, 3, 4, 5})', expect: '9', hidden: true },
    ],
    hints: [
      'Duy trì stack lưu chỉ số các cột có chiều cao TĂNG DẦN (monotonically non-decreasing).',
      'Duyệt i từ 0 đến n (tới n thì coi chiều cao h = 0 làm lính canh để đẩy hết mọi cột còn lại ra tính!).',
      'Khi h < heights[st.back()]: pop idx, chiều cao hình chữ nhật là H = heights[idx]; biên phải là i, biên trái là st.empty() ? -1 : st.back() → chiều rộng W = i - left - 1!',
    ],
    solution: `int largestRectangleArea(const vector<int>& heights) {
    int n = static_cast<int>(heights.size());
    vector<int> st;
    long long best = 0;
    for (int i = 0; i <= n; ++i) {
        int curH = (i == n) ? 0 : heights[i];
        while (!st.empty() && curH < heights[st.back()]) {
            int idx = st.back();
            st.pop_back();
            int left = st.empty() ? -1 : st.back();
            long long w = i - left - 1;
            best = max(best, w * heights[idx]);
        }
        st.push_back(i);
    }
    return static_cast<int>(best);
}
`,
  },
};
