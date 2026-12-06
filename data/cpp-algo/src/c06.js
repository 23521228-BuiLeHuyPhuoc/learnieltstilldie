/* Xưởng Thuật toán C++ · Chương 6: Danh sách liên kết (Linked List) & Con trỏ C++. */
'use strict';

module.exports = {
  id: 'c06',
  part: 'ds',
  no: 6,
  title: 'Danh sách liên kết (Linked List) & Con trỏ C++',
  summary: 'Thao tác con trỏ ListNode an toàn với Dummy Node, kỹ thuật đảo ngược danh sách, con trỏ nhanh/chậm (Fast & Slow), cộng số và Merge Sort trên Linked List.',
  lessons: [
    // ---------------------------------------------------------------- 6.1
    {
      id: 'c06-l01',
      title: 'ListNode, Dummy Node & nối/xóa node an toàn',
      minutes: 25,
      prereq: ['c02-l02'],
      concepts: ['list-node', 'dummy-node', 'nullptr-guard', 'two-pointers-gap'],
      goals: [
        'Biết định nghĩa chuẩn `struct ListNode { int val; ListNode* next; }` và luôn kiểm `nullptr` trước khi giải tham chiếu `->`',
        'Dùng **Dummy Node** (nút giả nằm trước `head`) để xóa hoặc gộp nút đầu danh sách mượt mà không cần `if/else` đặc biệt',
        'Dùng kỹ thuật khoảng cách `n` bước giữa hai con trỏ để xóa phần tử thứ `n` từ cuối trong 1 lượt',
      ],
      sections: [
        {
          type: 'example',
          title: 'Ôn nhanh cú pháp: new, ->, duyệt danh sách, Dummy + tail',
          code: `#include <iostream>
using namespace std;

struct ListNode {
    int val;
    ListNode* next;
    ListNode(int x) : val(x), next(nullptr) {}
    ListNode(int x, ListNode* n) : val(x), next(n) {}
};

int main() {
    // 1) new ListNode(x) tạo nút mới và trả về CON TRỎ ListNode*
    ListNode* head = new ListNode(1);
    head->next = new ListNode(2);   // nối nút 2 vào sau nút 1
    head = new ListNode(0, head);   // thêm nút 0 vào ĐẦU: 0 -> 1 -> 2

    // 2) Con trỏ đọc dữ liệu bằng mũi tên ->
    cout << head->val << " " << head->next->val << "\\n";

    // 3) Duyệt: đi tới khi con trỏ thành nullptr
    int cnt = 0;
    for (ListNode* cur = head; cur != nullptr; cur = cur->next) cnt++;
    cout << "so nut = " << cnt << "\\n";

    // 4) Dummy + tail: dựng danh sách mới từ trái sang phải
    ListNode dummy(0);         // biến thường (không phải con trỏ) -> dùng dấu chấm
    ListNode* tail = &dummy;   // & lấy địa chỉ của dummy
    for (int x : {7, 8, 9}) {
        tail->next = new ListNode(x);
        tail = tail->next;
    }
    for (ListNode* cur = dummy.next; cur != nullptr; cur = cur->next) {
        cout << cur->val << (cur->next ? " -> " : "\\n");
    }
    return 0;
}`,
          output: '0 1\nso nut = 3\n7 -> 8 -> 9',
        },
        {
          type: 'tip',
          md: '**Dấu chấm hay mũi tên?** Biến thường dùng dấu chấm (`dummy.next`), con trỏ dùng mũi tên (`tail->next`, nghĩa là `(*tail).next`). Trong bài tập, `ListNode` và hàm `makeList({1, 2, 3})` đã có sẵn: bạn chỉ viết hàm, không cần `struct` hay `main`. Mấy bài **Khởi động** ở đầu danh sách bài tập đi từ dễ tới khó, làm xong là đủ cú pháp cho bài "Gộp hai danh sách".',
        },
        {
          type: 'text',
          md: 'Khi làm việc với `ListNode*` trong C++, 90% lỗi Segmentation Fault đến từ việc gọi `p->next` khi `p == nullptr` và quên xử lý lúc `head` bị xóa/thay đổi.\n\n**Vũ khí số 1 — Dummy Node (`ListNode dummy(0, head)`):** tạo một nút giả trên stack (không cần `new`/`delete`!) trỏ vào `head`, rồi làm việc qua con trỏ `cur = &dummy`, cuối cùng trả về **`dummy.next`**. Nhờ vậy dù nút đầu có bị xóa hoặc đổi chỗ, code vẫn đồng nhất!',
        },
        {
          type: 'compare',
          leftLabel: 'Rối rắm khi head có thể bị xóa',
          rightLabel: 'Dùng Dummy Node gọn sạch',
          left: `while (head && head->val == val) head = head->next;
ListNode* cur = head;
while (cur && cur->next) {
    if (cur->next->val == val) cur->next = cur->next->next;
    else cur = cur->next;
}
return head;`,
          right: `ListNode dummy(0, head);
ListNode* prev = &dummy;
while (prev->next) {
    if (prev->next->val == val) prev->next = prev->next->next;
    else prev = prev->next;
}
return dummy.next;`,
          note: 'Với `ListNode dummy(0, head);`, ta đặt ngay `prev` trên stack và trả về `dummy.next` — không còn trường hợp đặc biệt cho nút đầu!',
        },
        {
          type: 'example',
          title: 'Dựng và duyệt ListNode trong C++',
          code: `#include <iostream>
using namespace std;

struct Node { int val; Node* next; Node(int x, Node* n = nullptr) : val(x), next(n) {} };

int main() {
    Node n3(30), n2(20, &n3), n1(10, &n2);
    Node dummy(0, &n1);
    for (Node* cur = dummy.next; cur != nullptr; cur = cur->next) {
        cout << cur->val << (cur->next ? " -> " : "\\n");
    }
    return 0;
}`,
          output: '10 -> 20 -> 30',
        },
      ],
      exercises: [
        // Khởi động (e9–e16): ôn lại cú pháp từng bước, làm trước bài Gộp hai danh sách.
        {
          id: 'c06-l01-e9',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 1: Đọc giá trị nút đầu',
          prompt: 'Bài khởi động để nhớ lại cú pháp. `ListNode` đã định nghĩa sẵn, bạn chỉ viết hàm (không cần `struct` hay `main`):\n```cpp\nstruct ListNode { int val; ListNode* next; };\n```\nViết hàm `int firstValue(ListNode* head)` trả về giá trị của nút đầu tiên. Nếu danh sách rỗng (`head == nullptr`) thì trả về `-1`.',
          starter: `int firstValue(ListNode* head) {
    // head là CON TRỎ: đọc giá trị bằng head->val
    return 0;
}
`,
          tests: [
            { name: 'danh sách 3 nút', expr: 'firstValue(makeList({5, 1, 2}))', expect: '5' },
            { name: 'giá trị âm', expr: 'firstValue(makeList({-7}))', expect: '-7' },
            { name: 'danh sách rỗng', expr: 'firstValue(nullptr)', expect: '-1' },
            { name: 'nút đầu bằng 0', expr: 'firstValue(makeList({0, 9}))', expect: '0', hidden: true },
          ],
          hints: [
            'Con trỏ dùng dấu mũi tên: `head->val` là giá trị của nút, `head->next` là con trỏ tới nút kế tiếp.',
            'Luôn kiểm rỗng TRƯỚC khi dùng `->`: `if (head == nullptr) return -1;` (đọc `nullptr->val` sẽ bị Segmentation Fault).',
            'Sau dòng kiểm rỗng chỉ cần `return head->val;`.',
          ],
          solution: `int firstValue(ListNode* head) {
    if (head == nullptr) return -1;
    return head->val;
}
`,
        },
        {
          id: 'c06-l01-e10',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 2: Đếm số nút',
          prompt: 'Viết hàm `int countNodes(ListNode* head)` trả về số nút trong danh sách. Danh sách rỗng có 0 nút.\nĐây là vòng lặp duyệt danh sách mà gần như bài nào cũng dùng.',
          starter: `int countNodes(ListNode* head) {
    int cnt = 0;
    // Duyệt: for (ListNode* cur = head; cur != nullptr; cur = cur->next)
    return cnt;
}
`,
          tests: [
            { name: 'ba nút', expr: 'countNodes(makeList({1, 2, 3}))', expect: '3' },
            { name: 'một nút', expr: 'countNodes(makeList({42}))', expect: '1' },
            { name: 'năm nút giống nhau', expr: 'countNodes(makeList({4, 4, 4, 4, 4}))', expect: '5' },
            { name: 'danh sách rỗng', expr: 'countNodes(nullptr)', expect: '0', hidden: true },
          ],
          hints: [
            'Dùng con trỏ `cur` bắt đầu từ `head`, mỗi bước nhảy sang nút kế: `cur = cur->next`.',
            'Dừng khi `cur == nullptr` (đã đi quá nút cuối). Mẫu: `for (ListNode* cur = head; cur != nullptr; cur = cur->next) cnt++;`',
            'Danh sách rỗng thì vòng lặp không chạy lần nào, `cnt` vẫn là 0, không cần `if` riêng.',
          ],
          solution: `int countNodes(ListNode* head) {
    int cnt = 0;
    for (ListNode* cur = head; cur != nullptr; cur = cur->next) cnt++;
    return cnt;
}
`,
        },
        {
          id: 'c06-l01-e11',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 3: Danh sách có chứa x không?',
          prompt: 'Viết hàm `bool hasValue(ListNode* head, int x)` trả về `true` nếu có ít nhất một nút có `val == x`, ngược lại trả về `false`.',
          starter: `bool hasValue(ListNode* head, int x) {
    return false;
}
`,
          tests: [
            { name: 'có ở giữa', expr: 'hasValue(makeList({3, 8, 1}), 8)', expect: 'true' },
            { name: 'không có', expr: 'hasValue(makeList({3, 8, 1}), 5)', expect: 'false' },
            { name: 'có ở nút cuối', expr: 'hasValue(makeList({2, 4, 6, 9}), 9)', expect: 'true' },
            { name: 'danh sách rỗng', expr: 'hasValue(nullptr, 0)', expect: 'false', hidden: true },
          ],
          hints: [
            'Duyệt giống bài đếm nút, nhưng ở mỗi nút so sánh `cur->val == x`.',
            'Gặp là `return true;` ngay trong vòng lặp (thoát sớm, không cần đi tiếp).',
            'Đi hết vòng lặp mà chưa gặp thì sau vòng lặp `return false;`.',
          ],
          solution: `bool hasValue(ListNode* head, int x) {
    for (ListNode* cur = head; cur != nullptr; cur = cur->next) {
        if (cur->val == x) return true;
    }
    return false;
}
`,
        },
        {
          id: 'c06-l01-e12',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 4: Lấy giá trị nút thứ k',
          prompt: 'Viết hàm `int getAt(ListNode* head, int k)` trả về giá trị của nút thứ `k`, đếm từ 0 (nút đầu là `k = 0`). Nếu danh sách không có đủ `k + 1` nút thì trả về `-1`. Biết `k >= 0`.',
          starter: `int getAt(ListNode* head, int k) {
    return -1;
}
`,
          tests: [
            { name: 'nút đầu (k = 0)', expr: 'getAt(makeList({10, 20, 30}), 0)', expect: '10' },
            { name: 'nút cuối (k = 2)', expr: 'getAt(makeList({10, 20, 30}), 2)', expect: '30' },
            { name: 'k vượt quá độ dài', expr: 'getAt(makeList({10, 20, 30}), 3)', expect: '-1' },
            { name: 'danh sách rỗng', expr: 'getAt(nullptr, 0)', expect: '-1', hidden: true },
          ],
          hints: [
            'Cho `ListNode* cur = head;` rồi bước `cur = cur->next` đúng `k` lần.',
            'Trong lúc bước phải canh `cur != nullptr`, ví dụ: `for (int i = 0; i < k && cur != nullptr; i++) cur = cur->next;`',
            'Sau vòng lặp: nếu `cur == nullptr` thì trả `-1`, ngược lại trả `cur->val`.',
          ],
          solution: `int getAt(ListNode* head, int k) {
    ListNode* cur = head;
    for (int i = 0; i < k && cur != nullptr; i++) cur = cur->next;
    if (cur == nullptr) return -1;
    return cur->val;
}
`,
        },
        {
          id: 'c06-l01-e13',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 5: Thêm nút vào đầu',
          prompt: 'Viết hàm `ListNode* pushFront(ListNode* head, int x)` tạo một nút mới có giá trị `x` đứng TRƯỚC `head`, rồi trả về đầu mới của danh sách.\n`ListNode` có sẵn hai hàm dựng: `ListNode(x)` và `ListNode(x, next)`.',
          starter: `ListNode* pushFront(ListNode* head, int x) {
    // Tạo nút mới: new ListNode(x)  hoặc  new ListNode(x, nutKeTiep)
    return head;
}
`,
          tests: [
            { name: 'thêm vào trước 2 -> 3', expr: 'pushFront(makeList({2, 3}), 1)', expect: 'makeList({1, 2, 3})' },
            { name: 'danh sách đang rỗng', expr: 'pushFront(nullptr, 5)', expect: 'makeList({5})' },
            { name: 'giá trị trùng nút đầu', expr: 'pushFront(makeList({9}), 9)', expect: 'makeList({9, 9})', hidden: true },
          ],
          hints: [
            '`new ListNode(x)` cấp phát một nút mới và trả về con trỏ `ListNode*` trỏ tới nó.',
            'Nút mới phải trỏ tới nút đầu cũ: `ListNode* node = new ListNode(x); node->next = head;`',
            'Trả về `node` vì nó là đầu mới. Viết gọn một dòng: `return new ListNode(x, head);`',
          ],
          solution: `ListNode* pushFront(ListNode* head, int x) {
    return new ListNode(x, head);
}
`,
        },
        {
          id: 'c06-l01-e14',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 6: Thêm nút vào cuối',
          prompt: 'Viết hàm `ListNode* pushBack(ListNode* head, int x)` gắn một nút mới có giá trị `x` vào CUỐI danh sách và trả về đầu danh sách.\nChú ý: nếu danh sách đang rỗng thì nút mới chính là đầu.',
          starter: `ListNode* pushBack(ListNode* head, int x) {
    return head;
}
`,
          tests: [
            { name: 'thêm sau 1 -> 2', expr: 'pushBack(makeList({1, 2}), 3)', expect: 'makeList({1, 2, 3})' },
            { name: 'danh sách đang rỗng', expr: 'pushBack(nullptr, 7)', expect: 'makeList({7})' },
            { name: 'danh sách một nút', expr: 'pushBack(makeList({4}), 5)', expect: 'makeList({4, 5})', hidden: true },
          ],
          hints: [
            'Danh sách rỗng thì trả luôn nút mới: `if (head == nullptr) return new ListNode(x);`',
            'Ngược lại đi tới NÚT CUỐI: `ListNode* cur = head; while (cur->next != nullptr) cur = cur->next;` (dừng khi nút KẾ TIẾP rỗng, khác bài đếm nút dừng khi `cur` rỗng).',
            'Gắn nút mới vào sau nút cuối: `cur->next = new ListNode(x);` rồi `return head;` (đầu không đổi).',
          ],
          solution: `ListNode* pushBack(ListNode* head, int x) {
    if (head == nullptr) return new ListNode(x);
    ListNode* cur = head;
    while (cur->next != nullptr) cur = cur->next;
    cur->next = new ListNode(x);
    return head;
}
`,
        },
        {
          id: 'c06-l01-e15',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 7: Dựng danh sách bằng Dummy + tail',
          prompt: 'Viết hàm `ListNode* buildList(const vector<int>& a)` trả về danh sách liên kết có các giá trị theo đúng thứ tự trong `a`. Nếu `a` rỗng thì trả về `nullptr`.\nHãy dùng mẫu **Dummy + tail** (code khởi đầu đã có sẵn khung). Bài "Gộp hai danh sách" phía sau dùng đúng mẫu này.',
          starter: `ListNode* buildList(const vector<int>& a) {
    ListNode dummy(0);        // nút giả, nằm trước nút thật đầu tiên
    ListNode* tail = &dummy;  // tail luôn trỏ vào nút cuối hiện tại
    // Với mỗi x trong a: gắn nút mới vào sau tail rồi dời tail
    return dummy.next;
}
`,
          tests: [
            { name: 'ba phần tử', expr: 'buildList({1, 2, 3})', expect: 'makeList({1, 2, 3})' },
            { name: 'một phần tử', expr: 'buildList({5})', expect: 'makeList({5})' },
            { name: 'vector rỗng', expr: 'buildList({})', expect: 'nullptr', hidden: true },
          ],
          hints: [
            '`dummy` là biến thường nên dùng dấu chấm (`dummy.next`), còn `tail` là con trỏ nên dùng mũi tên (`tail->next`). `&dummy` lấy địa chỉ của `dummy`.',
            'Trong vòng `for (int x : a)`: gắn nút mới `tail->next = new ListNode(x);` rồi dời tail `tail = tail->next;`.',
            'Cuối cùng trả `dummy.next` (nút thật đầu tiên; `a` rỗng thì nó vẫn là `nullptr`).',
          ],
          solution: `ListNode* buildList(const vector<int>& a) {
    ListNode dummy(0);
    ListNode* tail = &dummy;
    for (int x : a) {
        tail->next = new ListNode(x);
        tail = tail->next;
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e16',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 8: Xen kẽ hai danh sách',
          prompt: 'Cho hai danh sách `a` và `b`. Lấy lần lượt một nút của `a`, một nút của `b`, rồi lại `a`, `b`... Khi một danh sách hết thì nối nguyên phần còn lại của danh sách kia vào cuối. Dùng lại chính các nút có sẵn (không cần `new`).\nVí dụ: `a = 1 -> 3 -> 5`, `b = 2 -> 4` cho ra `1 -> 2 -> 3 -> 4 -> 5`.\nViết hàm `ListNode* interleaveLists(ListNode* a, ListNode* b)`. Làm được bài này thì bài "Gộp hai danh sách" chỉ khác một chỗ: mỗi bước chọn nút nhỏ hơn thay vì xen kẽ.',
          starter: `ListNode* interleaveLists(ListNode* a, ListNode* b) {
    ListNode dummy(0);
    ListNode* tail = &dummy;
    // while (a != nullptr && b != nullptr) { gắn nút a, rồi gắn nút b }
    // Hết vòng lặp: nối phần còn dư của a hoặc b
    return dummy.next;
}
`,
          tests: [
            { name: 'a dài hơn b', expr: 'interleaveLists(makeList({1, 3, 5}), makeList({2, 4}))', expect: 'makeList({1, 2, 3, 4, 5})' },
            { name: 'hai danh sách bằng nhau', expr: 'interleaveLists(makeList({1, 2}), makeList({3, 4}))', expect: 'makeList({1, 3, 2, 4})' },
            { name: 'b dài hơn a', expr: 'interleaveLists(makeList({1}), makeList({7, 8, 9}))', expect: 'makeList({1, 7, 8, 9})' },
            { name: 'a rỗng', expr: 'interleaveLists(nullptr, makeList({4}))', expect: 'makeList({4})', hidden: true },
          ],
          hints: [
            'Giống bài Dựng danh sách, nhưng thay vì `new` ta gắn chính nút có sẵn: `tail->next = a; a = a->next; tail = tail->next;`',
            'Trong `while (a != nullptr && b != nullptr)` làm việc đó cho `a` rồi cho `b`. Phải dời `a = a->next` TRƯỚC khi gắn nút khác vào sau nút đó, nếu không sẽ mất phần còn lại của `a`.',
            'Hết vòng lặp, nối phần còn dư: `tail->next = (a != nullptr) ? a : b;` rồi `return dummy.next;`.',
          ],
          solution: `ListNode* interleaveLists(ListNode* a, ListNode* b) {
    ListNode dummy(0);
    ListNode* tail = &dummy;
    while (a != nullptr && b != nullptr) {
        tail->next = a;
        a = a->next;
        tail = tail->next;
        tail->next = b;
        b = b->next;
        tail = tail->next;
    }
    tail->next = (a != nullptr) ? a : b;
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Gộp hai danh sách liên kết đã sắp xếp',
          prompt: 'Cho đầu của hai danh sách liên kết đã sắp xếp không giảm `l1` và `l2`. Hãy gộp chúng thành một danh sách liên kết đã sắp xếp và trả về con trỏ đầu (`ListNode` đã định nghĩa sẵn).\nViết hàm `ListNode* mergeTwoLists(ListNode* l1, ListNode* l2)` với O(n + m) thời gian, O(1) bộ nhớ.',
          starter: `ListNode* mergeTwoLists(ListNode* l1, ListNode* l2) {
    // Dùng ListNode dummy(0); ListNode* tail = &dummy;
    return nullptr;
}
`,
          tests: [
            { name: 'hai danh sách đầy đủ', expr: 'mergeTwoLists(makeList({1, 2, 4}), makeList({1, 3, 4}))', expect: 'makeList({1, 1, 2, 3, 4, 4})' },
            { name: 'một danh sách rỗng', expr: 'mergeTwoLists(nullptr, makeList({0}))', expect: 'makeList({0})' },
            { name: 'cả hai rỗng', expr: 'mergeTwoLists(nullptr, nullptr)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Tạo ListNode dummy(0); ListNode* tail = &dummy;',
            'Trong khi l1 && l2: chọn nút có val nhỏ hơn, nối vào tail->next rồi tiến cả tail lẫn nút được chọn.',
            'Cuối vòng lặp, nối phần còn lại: tail->next = l1 ? l1 : l2; trả về dummy.next.',
          ],
          solution: `ListNode* mergeTwoLists(ListNode* l1, ListNode* l2) {
    ListNode dummy(0);
    ListNode* tail = &dummy;
    while (l1 && l2) {
        if (l1->val <= l2->val) {
            tail->next = l1;
            l1 = l1->next;
        } else {
            tail->next = l2;
            l2 = l2->next;
        }
        tail = tail->next;
    }
    tail->next = l1 ? l1 : l2;
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa mọi nút có giá trị bằng val',
          prompt: 'Viết hàm `ListNode* removeElements(ListNode* head, int val)` xóa tất cả các nút có `node->val == val` trong danh sách và trả về đầu danh sách mới.',
          starter: `ListNode* removeElements(ListNode* head, int val) {
    return head;
}
`,
          tests: [
            { name: 'xóa giữa và cuối', expr: 'removeElements(makeList({1, 2, 6, 3, 4, 5, 6}), 6)', expect: 'makeList({1, 2, 3, 4, 5})' },
            { name: 'xóa hết toàn bộ', expr: 'removeElements(makeList({7, 7, 7}), 7)', expect: 'nullptr' },
            { name: 'danh sách rỗng', expr: 'removeElements(nullptr, 1)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0, head); ListNode* cur = &dummy;',
            'Khi cur->next != nullptr: nếu cur->next->val == val thì bỏ qua nút đó bằng cur->next = cur->next->next; ngược lại cur = cur->next.',
            'Trả về dummy.next.',
          ],
          solution: `ListNode* removeElements(ListNode* head, int val) {
    ListNode dummy(0, head);
    ListNode* cur = &dummy;
    while (cur->next) {
        if (cur->next->val == val) cur->next = cur->next->next;
        else cur = cur->next;
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Xóa nút thứ n tính từ cuối (1 lượt duyệt)',
          prompt: 'Cho đầu danh sách `head` và số nguyên dương `n` (1 ≤ n ≤ độ dài). Hãy xóa nút thứ `n` **tính từ cuối danh sách** trong đúng **1 lượt duyệt** và trả về `head` mới.\nViết hàm `ListNode* removeNthFromEnd(ListNode* head, int n)`.',
          starter: `ListNode* removeNthFromEnd(ListNode* head, int n) {
    return head;
}
`,
          tests: [
            { name: 'xóa nút thứ 2 từ cuối', expr: 'removeNthFromEnd(makeList({1, 2, 3, 4, 5}), 2)', expect: 'makeList({1, 2, 3, 5})' },
            { name: 'xóa nút duy nhất', expr: 'removeNthFromEnd(makeList({1}), 1)', expect: 'nullptr' },
            { name: 'xóa chính head', expr: 'removeNthFromEnd(makeList({1, 2}), 2)', expect: 'makeList({2})', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0, head); đặt slow = &dummy, fast = &dummy.',
            'Cho fast đi trước n + 1 bước (hoặc fast = head đi n bước rồi cùng chạy tới khi fast == nullptr).',
            'Khi fast == nullptr, slow đang đứng NGAY TRƯỚC nút cần xóa → slow->next = slow->next->next.',
          ],
          solution: `ListNode* removeNthFromEnd(ListNode* head, int n) {
    ListNode dummy(0, head);
    ListNode* slow = &dummy;
    ListNode* fast = &dummy;
    for (int i = 0; i <= n; ++i) fast = fast->next;
    while (fast) {
        slow = slow->next;
        fast = fast->next;
    }
    slow->next = slow->next->next;
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa nút trùng lặp trong danh sách đã sắp xếp',
          prompt: 'Cho danh sách liên kết đã sắp xếp tăng dần. Xóa các nút trùng giá trị sao cho mỗi giá trị chỉ xuất hiện đúng 1 lần.\nViết hàm `ListNode* deleteDuplicatesList(ListNode* head)`.',
          starter: `ListNode* deleteDuplicatesList(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'trùng ở đầu', expr: 'deleteDuplicatesList(makeList({1, 1, 2}))', expect: 'makeList({1, 2})' },
            { name: 'nhiều nhóm trùng', expr: 'deleteDuplicatesList(makeList({1, 1, 2, 3, 3}))', expect: 'makeList({1, 2, 3})' },
            { name: 'rỗng', expr: 'deleteDuplicatesList(nullptr)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Đặt cur = head; lặp trong khi cur != nullptr && cur->next != nullptr.',
            'Nếu cur->val == cur->next->val thì bỏ qua nút sau bằng cur->next = cur->next->next (giữ nguyên cur để kiểm tiếp).',
            'Ngược lại khi giá trị khác nhau mới tiến cur = cur->next.',
          ],
          solution: `ListNode* deleteDuplicatesList(ListNode* head) {
    ListNode* cur = head;
    while (cur && cur->next) {
        if (cur->val == cur->next->val) cur->next = cur->next->next;
        else cur = cur->next;
    }
    return head;
}
`,
        },
        {
          id: 'c06-l01-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Chuyển Linked List nhị phân thành số nguyên',
          prompt: 'Cho danh sách liên kết không rỗng `head` biểu diễn các bit `0` và `1` của một số nhị phân (bit có trọng số lớn nhất đứng ở `head`). Trả về giá trị thập phân của số đó.\nViết hàm `int binaryListToInt(ListNode* head)`.',
          starter: `int binaryListToInt(ListNode* head) {
    return 0;
}
`,
          tests: [
            { name: '101 -> 5', expr: 'binaryListToInt(makeList({1, 0, 1}))', expect: '5' },
            { name: 'bit 0 duy nhất', expr: 'binaryListToInt(makeList({0}))', expect: '0' },
            { name: 'chuỗi dài hơn', expr: 'binaryListToInt(makeList({1, 0, 0, 1, 0, 0, 1}))', expect: '73', hidden: true },
          ],
          hints: [
            'Duyệt từ đầu tới cuối danh sách: mỗi bước dịch trái giá trị hiện có 1 bit rồi cộng bit mới.',
            'ans = (ans << 1) | head->val;',
            'Tiến head = head->next.',
          ],
          solution: `int binaryListToInt(ListNode* head) {
    int ans = 0;
    while (head) {
        ans = (ans << 1) | head->val;
        head = head->next;
    }
    return ans;
}
`,
        },
        {
          id: 'c06-l01-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Lọc giữ các nút có giá trị > x bằng Dummy Node',
          prompt: 'Cho danh sách `head` và số nguyên `x`. Hãy giữ lại các nút có `val > x` theo đúng thứ tự ban đầu (loại bỏ các nút `≤ x`) và trả về danh sách mới.\nViết hàm `ListNode* filterGreaterNodes(ListNode* head, int x)`.',
          starter: `ListNode* filterGreaterNodes(ListNode* head, int x) {
    return head;
}
`,
          tests: [
            { name: 'lọc hỗn hợp', expr: 'filterGreaterNodes(makeList({1, 6, 3, 8, 2, 9}), 4)', expect: 'makeList({6, 8, 9})' },
            { name: 'xóa toàn bộ nút', expr: 'filterGreaterNodes(makeList({1, 2, 3}), 5)', expect: 'nullptr' },
            { name: 'danh sách rỗng', expr: 'filterGreaterNodes(nullptr, 0)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Tạo ListNode dummy(0, head); đặt ListNode* cur = &dummy.',
            'Trong khi cur->next != nullptr: nếu cur->next->val <= x thì nối tắt cur->next = cur->next->next; ngược lại mới tiến cur = cur->next.',
            'Trả về dummy.next.',
          ],
          solution: `ListNode* filterGreaterNodes(ListNode* head, int x) {
    ListNode dummy(0, head);
    ListNode* cur = &dummy;
    while (cur->next) {
        if (cur->next->val <= x) cur->next = cur->next->next;
        else cur = cur->next;
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Xóa sạch mọi giá trị bị lặp trong Linked List (Remove Duplicates II)',
          prompt: 'Cho danh sách liên kết **đã sắp xếp** `head`. Hãy xóa **tất cả các nút** thuộc bất kỳ giá trị nào xuất hiện từ 2 lần trở lên, chỉ giữ lại những giá trị **duy nhất**.\nVí dụ: `{1, 2, 3, 3, 4, 4, 5}` → `{1, 2, 5}`.\nViết hàm `ListNode* deleteAllDuplicates(ListNode* head)`.',
          starter: `ListNode* deleteAllDuplicates(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'xóa nhóm lặp ở giữa', expr: 'deleteAllDuplicates(makeList({1, 2, 3, 3, 4, 4, 5}))', expect: 'makeList({1, 2, 5})' },
            { name: 'xóa nhóm lặp ngay đầu', expr: 'deleteAllDuplicates(makeList({1, 1, 1, 2, 3}))', expect: 'makeList({2, 3})' },
            { name: 'xóa sạch về rỗng', expr: 'deleteAllDuplicates(makeList({2, 2, 4, 4}))', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0, head); prev = &dummy; cur = head.',
            'Khi cur->next && cur->val == cur->next->val: nhảy qua mọi nút có cùng giá trị v = cur->val rồi nối prev->next = cur.',
            'Ngược lại khi cur duy nhất: prev = cur; cur = cur->next.',
          ],
          solution: `ListNode* deleteAllDuplicates(ListNode* head) {
    ListNode dummy(0, head);
    ListNode* prev = &dummy;
    ListNode* cur = head;
    while (cur) {
        if (cur->next && cur->val == cur->next->val) {
            int dup = cur->val;
            while (cur && cur->val == dup) cur = cur->next;
            prev->next = cur;
        } else {
            prev = cur;
            cur = cur->next;
        }
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l01-e8',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Phân vùng Linked List quanh giá trị x (Partition List)',
          prompt: 'Cho danh sách liên kết `head` và giá trị `x`. Hãy sắp xếp lại các nút sao cho mọi nút có giá trị **`< x`** đứng trước mọi nút **`≥ x`**, đồng thời **giữ nguyên thứ tự tương đối** ban đầu trong mỗi nửa.\nViết hàm `ListNode* partitionList(ListNode* head, int x)`.',
          starter: `ListNode* partitionList(ListNode* head, int x) {
    return head;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'partitionList(makeList({1, 4, 3, 2, 5, 2}), 3)', expect: 'makeList({1, 2, 2, 4, 3, 5})' },
            { name: '2 phần tử đảo chỗ', expr: 'partitionList(makeList({2, 1}), 2)', expect: 'makeList({1, 2})' },
            { name: 'danh sách rỗng', expr: 'partitionList(nullptr, 5)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Tạo hai danh sách phụ với 2 Dummy Node: lowDummy và highDummy!',
            'Duyệt head: nếu head->val < x thì gắn vào tailLow; ngược lại gắn vào tailHigh.',
            'Cuối vòng lặp nhớ ngắt đuôi tailHigh->next = nullptr (tránh chu trình!), rồi nối tailLow->next = highDummy.next.',
          ],
          solution: `ListNode* partitionList(ListNode* head, int x) {
    ListNode lowDummy(0), highDummy(0);
    ListNode* low = &lowDummy;
    ListNode* high = &highDummy;
    while (head) {
        if (head->val < x) {
            low->next = head;
            low = low->next;
        } else {
            high->next = head;
            high = high->next;
        }
        head = head->next;
    }
    high->next = nullptr;
    low->next = highDummy.next;
    return lowDummy.next;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Lợi ích chính của việc tạo `ListNode dummy(0, head);` trên stack khi sửa đổi danh sách liên kết là gì?',
          options: [
            'Nút đầu tiên (`head`) cũng có nút đứng trước (`&dummy`) nên xử lý xóa/chèn giống hệt mọi nút khác, không cần viết nhánh `if` riêng và không rò rỉ bộ nhớ `dummy`',
            'Giúp danh sách liên kết tự động sắp xếp',
            'Giảm độ phức tạp từ O(n) xuống O(1)',
            'Tránh được mọi lỗi vòng lặp vô hạn',
          ],
          answer: 0,
          explain: 'Dummy node nằm trên stack tự giải phóng khi thoát hàm và hợp nhất thao tác trên nút đầu tiên với các nút còn lại.',
        },
        {
          q: 'Trong `removeNthFromEnd` với `slow = &dummy, fast = &dummy`, vì sao cần cho `fast` đi trước `n + 1` bước rồi mới cho cả hai chạy cùng lúc tới khi `fast == nullptr`?',
          options: [
            'Để khi `fast == nullptr`, `slow` dừng đúng ở nút ĐỨNG TRƯỚC nút thứ `n` từ cuối, sẵn sàng thực hiện `slow->next = slow->next->next`',
            'Để tránh trường hợp danh sách chỉ có 1 phần tử bị sai',
            'Vì chỉ số bắt đầu từ 1',
            'Vì `fast` chạy nhanh gấp đôi `slow`',
          ],
          answer: 0,
          explain: 'Khoảng cách cố định `n + 1` giúp `slow` đứng ngay trước nút cần bỏ khi `fast` vừa chạm `nullptr`.',
        },
        {
          q: 'Khi xóa phần tử ở giữa danh sách trong `removeElements`, tại sao KHÔNG được gán `cur = cur->next` ngay sau khi thực hiện `cur->next = cur->next->next`?',
          options: [
            'Vì nút `cur->next` mới (vừa được nối vào) cũng có thể có giá trị bằng `val`, nếu tiến `cur` luôn sẽ bỏ sót nó',
            'Vì `cur->next` chắc chắn là `nullptr`',
            'Vì con trỏ bị mất địa chỉ',
            'Để giữ nguyên độ dài danh sách',
          ],
          answer: 0,
          explain: 'Ví dụ `{1, 6, 6, 2}` xóa `6`: sau khi bỏ số `6` đầu tiên, `cur->next` vẫn là số `6` thứ hai nên cần giữ nguyên `cur` để kiểm tiếp.',
        },
      ],
    },

    // ---------------------------------------------------------------- 6.2
    {
      id: 'c06-l02',
      title: 'Đảo ngược danh sách & con trỏ nhanh/chậm',
      minutes: 25,
      prereq: ['c06-l01'],
      concepts: ['reverse-linked-list', 'fast-slow-pointers', 'palindrome-list'],
      goals: [
        'Viết thuộc lòng vòng lặp 3 con trỏ (`prev, cur, nxt`) để đảo ngược danh sách liên kết trong O(1) bộ nhớ',
        'Dùng con trỏ nhanh/chậm (`slow += 1, fast += 2`) tìm chính xác nút giữa hoặc kiểm tra chu trình',
        'Kết hợp tìm giữa + đảo nửa sau để kiểm tra Palindrome trên Linked List trong O(1) bộ nhớ phụ',
      ],
      sections: [
        {
          type: 'text',
          md: 'Hai kỹ thuật xương sống của mọi bài phỏng vấn Linked List:\n1. **Đảo ngược tại chỗ (`prev = nullptr, cur = head`):**\n   Ở mỗi bước: lưu `nxt = cur->next`, bẻ ngược `cur->next = prev`, rồi tịnh tiến `prev = cur; cur = nxt;`. Khi `cur == nullptr`, **`prev` chính là `head` mới**!\n2. **Nhanh/Chậm (`slow`, `fast`):** `while (fast && fast->next) { slow = slow->next; fast = fast->next->next; }`. Khi dừng, `slow` nằm ở giữa danh sách.',
        },
        {
          type: 'example',
          title: 'Đảo ngược Linked List tại chỗ',
          code: `#include <iostream>
using namespace std;

struct Node { int val; Node* next; Node(int x, Node* n = nullptr) : val(x), next(n) {} };

int main() {
    Node c(3), b(2, &c), a(1, &b);
    Node* prev = nullptr;
    Node* cur = &a;
    while (cur) {
        Node* nxt = cur->next;
        cur->next = prev;
        prev = cur;
        cur = nxt;
    }
    for (Node* p = prev; p; p = p->next) cout << p->val << (p->next ? " -> " : "\\n");
    return 0;
}`,
          output: '3 -> 2 -> 1',
        },
      ],
      exercises: [
        {
          id: 'c06-l02-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Đảo ngược danh sách liên kết',
          prompt: 'Viết hàm `ListNode* reverseList(ListNode* head)` đảo ngược toàn bộ danh sách liên kết trong O(n) thời gian và O(1) bộ nhớ.',
          starter: `ListNode* reverseList(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'nhiều phần tử', expr: 'reverseList(makeList({1, 2, 3, 4, 5}))', expect: 'makeList({5, 4, 3, 2, 1})' },
            { name: '1 phần tử', expr: 'reverseList(makeList({9}))', expect: 'makeList({9})' },
            { name: 'rỗng', expr: 'reverseList(nullptr)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Khởi tạo ListNode* prev = nullptr; ListNode* cur = head;',
            'Trong khi cur != nullptr: ListNode* nxt = cur->next; cur->next = prev; prev = cur; cur = nxt;',
            'Trả về prev.',
          ],
          solution: `ListNode* reverseList(ListNode* head) {
    ListNode* prev = nullptr;
    ListNode* cur = head;
    while (cur) {
        ListNode* nxt = cur->next;
        cur->next = prev;
        prev = cur;
        cur = nxt;
    }
    return prev;
}
`,
        },
        {
          id: 'c06-l02-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Tìm nút giữa của danh sách liên kết',
          prompt: 'Cho danh sách liên kết khác rỗng `head`. Nếu số phần tử chẵn (ví dụ 4 nút `1,2,3,4`), trả về **nút giữa thứ hai** (`3`).\nViết hàm `ListNode* middleNode(ListNode* head)` dùng con trỏ nhanh/chậm.',
          starter: `ListNode* middleNode(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'độ dài lẻ', expr: 'middleNode(makeList({1, 2, 3, 4, 5}))', expect: 'makeList({3, 4, 5})' },
            { name: 'độ dài chẵn', expr: 'middleNode(makeList({1, 2, 3, 4, 5, 6}))', expect: 'makeList({4, 5, 6})' },
            { name: '1 nút', expr: 'middleNode(makeList({42}))', expect: 'makeList({42})', hidden: true },
          ],
          hints: [
            'Đặt slow = head, fast = head.',
            'Lặp while (fast && fast->next): slow = slow->next; fast = fast->next->next;',
            'Trả về slow.',
          ],
          solution: `ListNode* middleNode(ListNode* head) {
    ListNode* slow = head;
    ListNode* fast = head;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    return slow;
}
`,
        },
        {
          id: 'c06-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Kiểm tra Linked List đối xứng (O(1) bộ nhớ)',
          prompt: 'Kiểm tra xem danh sách liên kết `head` có đối xứng (Palindrome) hay không. Hãy giải trong **O(n) thời gian** và **O(1) bộ nhớ phụ** bằng cách tìm nút giữa rồi đảo ngược nửa sau.\nViết hàm `bool isPalindromeList(ListNode* head)`.',
          starter: `bool isPalindromeList(ListNode* head) {
    return false;
}
`,
          tests: [
            { name: 'đối xứng chẵn', expr: 'isPalindromeList(makeList({1, 2, 2, 1}))', expect: 'true' },
            { name: 'đối xứng lẻ', expr: 'isPalindromeList(makeList({1, 2, 3, 2, 1}))', expect: 'true' },
            { name: 'không đối xứng', expr: 'isPalindromeList(makeList({1, 2}))', expect: 'false' },
            { name: '1 nút', expr: 'isPalindromeList(makeList({7}))', expect: 'true', hidden: true },
          ],
          hints: [
            'Dùng slow/fast tìm nút giữa (slow dừng ở đầu nửa sau).',
            'Đảo ngược danh sách bắt đầu từ slow để thu được con trỏ prev (nửa sau đã đảo).',
            'So sánh song song p1 = head và p2 = prev trong khi p2 != nullptr.',
          ],
          solution: `bool isPalindromeList(ListNode* head) {
    if (!head || !head->next) return true;
    ListNode* slow = head;
    ListNode* fast = head;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    ListNode* prev = nullptr;
    ListNode* cur = slow;
    while (cur) {
        ListNode* nxt = cur->next;
        cur->next = prev;
        prev = cur;
        cur = nxt;
    }
    ListNode* p1 = head;
    ListNode* p2 = prev;
    while (p2) {
        if (p1->val != p2->val) return false;
        p1 = p1->next;
        p2 = p2->next;
    }
    return true;
}
`,
        },
        {
          id: 'c06-l02-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Đảo ngược đoạn [left, right] (Reverse Linked List II)',
          prompt: 'Cho danh sách `head` và hai chỉ số 1-based `left <= right`. Đảo ngược các nút từ vị trí `left` đến vị trí `right` trong **1 lượt duyệt** và trả về `head` mới.\nViết hàm `ListNode* reverseBetween(ListNode* head, int left, int right)`.',
          starter: `ListNode* reverseBetween(ListNode* head, int left, int right) {
    return head;
}
`,
          tests: [
            { name: 'đảo đoạn giữa', expr: 'reverseBetween(makeList({1, 2, 3, 4, 5}), 2, 4)', expect: 'makeList({1, 4, 3, 2, 5})' },
            { name: 'đảo cả danh sách', expr: 'reverseBetween(makeList({1, 2, 3}), 1, 3)', expect: 'makeList({3, 2, 1})' },
            { name: 'left == right', expr: 'reverseBetween(makeList({5}), 1, 1)', expect: 'makeList({5})', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0, head); cho prev đi (left - 1) bước để đứng ngay trước đoạn cần đảo.',
            'Đặt cur = prev->next. Chèn từng nút kế tiếp (nxt = cur->next) lên ngay sau prev lặp lại (right - left) lần!',
            'Mỗi bước chèn lên đầu đoạn: cur->next = nxt->next; nxt->next = prev->next; prev->next = nxt;',
          ],
          solution: `ListNode* reverseBetween(ListNode* head, int left, int right) {
    if (!head || left >= right) return head;
    ListNode dummy(0, head);
    ListNode* prev = &dummy;
    for (int i = 1; i < left; ++i) prev = prev->next;
    ListNode* cur = prev->next;
    for (int i = 0; i < right - left; ++i) {
        ListNode* nxt = cur->next;
        cur->next = nxt->next;
        nxt->next = prev->next;
        prev->next = nxt;
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l02-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Xóa nút giữa của danh sách liên kết',
          prompt: 'Cho danh sách liên kết `head`. Nút giữa được định nghĩa là nút ở vị trí `⌊n / 2⌋` (`0-based`). Hãy xóa nút giữa đó và trả về `head` mới (nếu danh sách chỉ có ≤ 1 nút thì trả `nullptr`).\nViết hàm `ListNode* deleteMiddleNode(ListNode* head)`.',
          starter: `ListNode* deleteMiddleNode(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'số nút lẻ', expr: 'deleteMiddleNode(makeList({1, 3, 4, 7, 1, 2, 6}))', expect: 'makeList({1, 3, 4, 1, 2, 6})' },
            { name: 'số nút chẵn (4 nút xóa vị trí 2)', expr: 'deleteMiddleNode(makeList({1, 2, 3, 4}))', expect: 'makeList({1, 2, 4})' },
            { name: '2 nút xóa nút 2', expr: 'deleteMiddleNode(makeList({2, 1}))', expect: 'makeList({2})' },
            { name: '1 nút', expr: 'deleteMiddleNode(makeList({5}))', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Nếu !head || !head->next thì trả nullptr ngay.',
            'Cho slow = head, fast = head->next->next để khi fast kết thúc, slow dừng NGAY TRƯỚC nút giữa!',
            'Sau vòng while (fast && fast->next) chỉ việc slow->next = slow->next->next.',
          ],
          solution: `ListNode* deleteMiddleNode(ListNode* head) {
    if (!head || !head->next) return nullptr;
    ListNode* slow = head;
    ListNode* fast = head->next->next;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    slow->next = slow->next->next;
    return head;
}
`,
        },
        {
          id: 'c06-l02-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Lấy giá trị nút thứ k tính từ cuối (1 lượt duyệt)',
          prompt: 'Cho danh sách liên kết `head` có ít nhất `k` nút (`k ≥ 1`). Trả về giá trị của nút đứng thứ `k` tính từ cuối danh sách (`k = 1` là nút cuối cùng) chỉ trong **1 lượt duyệt** bằng hai con trỏ.\nViết hàm `int kthFromEnd(ListNode* head, int k)`.',
          starter: `int kthFromEnd(ListNode* head, int k) {
    return 0;
}
`,
          tests: [
            { name: 'k = 2 từ cuối', expr: 'kthFromEnd(makeList({10, 20, 30, 40, 50}), 2)', expect: '40' },
            { name: 'k = 1 là nút cuối', expr: 'kthFromEnd(makeList({7, 8, 9}), 1)', expect: '9' },
            { name: 'k = độ dài là head', expr: 'kthFromEnd(makeList({4, 5, 6}), 3)', expect: '4', hidden: true },
          ],
          hints: [
            'Cho con trỏ fast đi trước đúng k bước.',
            'Sau đó cho cả slow = head và fast cùng tiến 1 bước một lần cho tới khi fast == nullptr.',
            'Lúc đó slow đang đứng đúng tại nút thứ k tính từ cuối -> trả slow->val.',
          ],
          solution: `int kthFromEnd(ListNode* head, int k) {
    ListNode* fast = head;
    ListNode* slow = head;
    for (int i = 0; i < k && fast; ++i) fast = fast->next;
    while (fast) {
        slow = slow->next;
        fast = fast->next;
    }
    return slow ? slow->val : 0;
}
`,
        },
        {
          id: 'c06-l02-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Hoán đổi từng cặp nút kề nhau (Swap Nodes in Pairs)',
          prompt: 'Cho danh sách liên kết `head`. Hãy hoán đổi vị trí từng cặp 2 nút kề nhau (hoán đổi liên kết con trỏ, không sửa giá trị `val` bên trong nút).\nVí dụ: `{1, 2, 3, 4}` → `{2, 1, 4, 3}`.\nViết hàm `ListNode* swapPairs(ListNode* head)`.',
          starter: `ListNode* swapPairs(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'số nút chẵn', expr: 'swapPairs(makeList({1, 2, 3, 4}))', expect: 'makeList({2, 1, 4, 3})' },
            { name: 'số nút lẻ giữ nút cuối', expr: 'swapPairs(makeList({1, 2, 3}))', expect: 'makeList({2, 1, 3})' },
            { name: '0 hoặc 1 nút', expr: 'swapPairs(makeList({9}))', expect: 'makeList({9})', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0, head); prev = &dummy.',
            'Khi prev->next && prev->next->next: đặt a = prev->next, b = a->next.',
            'Đảo 3 mũi tên: a->next = b->next; b->next = a; prev->next = b; rồi tiến prev = a.',
          ],
          solution: `ListNode* swapPairs(ListNode* head) {
    ListNode dummy(0, head);
    ListNode* prev = &dummy;
    while (prev->next && prev->next->next) {
        ListNode* a = prev->next;
        ListNode* b = a->next;
        a->next = b->next;
        b->next = a;
        prev->next = b;
        prev = a;
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l02-e8',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Xoay phải danh sách liên kết k bước (Rotate List)',
          prompt: 'Cho danh sách `head` và số nguyên không âm `k` (`k` có thể lớn hơn độ dài danh sách `n`). Hãy xoay danh sách sang phải đúng `k` vị trí.\nVí dụ: `{1, 2, 3, 4, 5}, k = 2` → `{4, 5, 1, 2, 3}`.\nViết hàm `ListNode* rotateRightList(ListNode* head, int k)`.',
          starter: `ListNode* rotateRightList(ListNode* head, int k) {
    return head;
}
`,
          tests: [
            { name: 'xoay 2 bước', expr: 'rotateRightList(makeList({1, 2, 3, 4, 5}), 2)', expect: 'makeList({4, 5, 1, 2, 3})' },
            { name: 'k lớn hơn độ dài', expr: 'rotateRightList(makeList({0, 1, 2}), 4)', expect: 'makeList({2, 0, 1})' },
            { name: 'k chia hết cho n', expr: 'rotateRightList(makeList({1, 2}), 2)', expect: 'makeList({1, 2})', hidden: true },
          ],
          hints: [
            'Đo độ dài n và tìm con trỏ tail ở cuối danh sách; rút gọn k %= n (nếu k == 0 trả về head luôn).',
            'Nối tail->next = head để thành vòng tròn tạm thời!',
            'Đi thêm (n - k) bước từ tail để tới đuôi mới newTail; head mới là newTail->next; rồi cắt newTail->next = nullptr.',
          ],
          solution: `ListNode* rotateRightList(ListNode* head, int k) {
    if (!head || !head->next || k == 0) return head;
    int n = 1;
    ListNode* tail = head;
    while (tail->next) { tail = tail->next; n++; }
    k %= n;
    if (k == 0) return head;
    tail->next = head;
    ListNode* newTail = tail;
    for (int i = 0; i < n - k; ++i) newTail = newTail->next;
    ListNode* newHead = newTail->next;
    newTail->next = nullptr;
    return newHead;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong vòng lặp `while (fast && fast->next)`, tại sao phải kiểm tra `fast` trước `fast->next`?',
          options: [
            'Nhờ đoản mạch (short-circuit) của `&&`, nếu `fast == nullptr` thì biểu thức dừng ngay không giải tham chiếu `fast->next` gây Segfault',
            'Vì kiểm tra `fast->next` chậm hơn',
            'Để `slow` đi trước `fast`',
            'Thứ tự ngược lại cũng an toàn như nhau',
          ],
          answer: 0,
          explain: 'Nếu viết `fast->next && fast` khi `fast` là `nullptr`, chương trình crash ngay lập tức vì truy cập `nullptr->next`.',
        },
        {
          q: 'Với danh sách `{1, 2, 3, 4}`, con trỏ `slow, fast` bắt đầu ở `head` và lặp `while (fast && fast->next)`, khi dừng thì `slow` đang trỏ tới giá trị nào?',
          options: ['`3` (nút giữa thứ hai)', '`2` (nút giữa thứ nhất)', '`4` (nút cuối)', '`1` (nút đầu)'],
          answer: 0,
          explain: 'Bước 0: slow=1, fast=1. Bước 1: slow=2, fast=3. Bước 2: slow=3, fast=nullptr → dừng ở `3`.',
        },
        {
          q: 'Kỹ thuật chèn lên ngay sau `prev` (`cur->next = nxt->next; nxt->next = prev->next; prev->next = nxt;`) trong `reverseBetween` dùng bao nhiêu lượt duyệt?',
          options: ['Đúng 1 lượt duyệt', '2 lượt duyệt', '3 lượt duyệt', 'O(log n) lượt'],
          answer: 0,
          explain: 'Chỉ đi một mạch tới `left - 1` rồi xoay dần `right - left` nút ngay tại chỗ.',
        },
      ],
    },

    // ---------------------------------------------------------------- 6.3
    {
      id: 'c06-l03',
      title: 'Cộng hai số, tách chẵn/lẻ & Merge Sort trên Linked List',
      minutes: 25,
      prereq: ['c06-l02'],
      concepts: ['add-two-numbers', 'odd-even-list', 'linked-list-merge-sort'],
      goals: [
        'Cộng hai số lớn lưu ngược trong Linked List với biến nhớ `carry`',
        'Cài đặt **Merge Sort trên Linked List** đạt O(n log n) thời gian và O(log n) stack (không cần mảng phụ)',
      ],
      sections: [
        {
          type: 'text',
          md: 'Với Linked List, **Merge Sort** là thuật toán sắp xếp tự nhiên nhất (Quick Sort không phù hợp vì Linked List không truy cập ngẫu nhiên được):\n1. **Cắt đôi danh sách:** dùng `slow, fast` (bắt đầu `slow = head, fast = head->next` để `slow` dừng ở **cuối nửa trái**!), rồi **ngắt liên kết `mid->next = nullptr`**!\n2. Đệ quy sort 2 nửa `left` và `right`.\n3. Gộp bằng chính hàm `mergeTwoLists` đã học ở Bài 6.1!',
        },
        {
          type: 'example',
          title: 'Ngắt đôi danh sách an toàn cho Merge Sort',
          code: `#include <iostream>
using namespace std;

struct Node { int val; Node* next; Node(int x, Node* n = nullptr) : val(x), next(n) {} };

int main() {
    Node d(4), c(3, &d), b(2, &c), a(1, &b);
    Node* slow = &a;
    Node* fast = a.next; // bắt đầu từ head->next để slow dừng ở cuối nửa đầu!
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    Node* right = slow->next;
    slow->next = nullptr; // QUAN TRỌNG: ngắt đôi tránh chu trình/lặp vô hạn!
    cout << "Left tail: " << slow->val << ", Right head: " << right->val << '\\n';
    return 0;
}`,
          output: 'Left tail: 2, Right head: 3',
        },
      ],
      exercises: [
        {
          id: 'c06-l03-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Cộng hai số trên Linked List (Add Two Numbers)',
          prompt: 'Cho hai danh sách liên kết khác rỗng `l1` và `l2` biểu diễn hai số nguyên không âm theo **thứ tự ngược** (chữ số hàng đơn vị đứng ở đầu). Hãy cộng hai số và trả về tổng dưới dạng một danh sách liên kết mới cùng quy ước.\nVí dụ: `2->4->3` (`342`) + `5->6->4` (`465`) → `7->0->8` (`807`).\nViết hàm `ListNode* addTwoNumbers(ListNode* l1, ListNode* l2)`.',
          starter: `ListNode* addTwoNumbers(ListNode* l1, ListNode* l2) {
    return nullptr;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'addTwoNumbers(makeList({2, 4, 3}), makeList({5, 6, 4}))', expect: 'makeList({7, 0, 8})' },
            { name: 'nhớ sang hàng mới ở cuối', expr: 'addTwoNumbers(makeList({9, 9, 9}), makeList({1}))', expect: 'makeList({0, 0, 0, 1})' },
            { name: '0 + 0', expr: 'addTwoNumbers(makeList({0}), makeList({0}))', expect: 'makeList({0})', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0); ListNode* tail = &dummy; int carry = 0;',
            'Điều kiện lặp rất gọn: while (l1 || l2 || carry > 0) — tự xử lý luôn số nhớ còn dư ở cuối!',
            'Mỗi bước cộng l1->val (nếu có), l2->val (nếu có) và carry; tạo new ListNode(sum % 10), carry = sum / 10.',
          ],
          solution: `ListNode* addTwoNumbers(ListNode* l1, ListNode* l2) {
    ListNode dummy(0);
    ListNode* tail = &dummy;
    int carry = 0;
    while (l1 || l2 || carry) {
        int sum = carry;
        if (l1) { sum += l1->val; l1 = l1->next; }
        if (l2) { sum += l2->val; l2 = l2->next; }
        tail->next = new ListNode(sum % 10);
        tail = tail->next;
        carry = sum / 10;
    }
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Gom vị trí lẻ lên trước, chẵn ra sau (Odd Even List)',
          prompt: 'Cho danh sách liên kết `head`. Hãy gom tất cả các nút ở **vị trí lẻ** (nút thứ 1, 3, 5…) lên trước, theo sau là các nút ở **vị trí chẵn** (nút thứ 2, 4, 6…), giữ nguyên thứ tự tương đối trong mỗi nhóm. (Chú ý là vị trí, không phải giá trị `val`!)\nViết hàm `ListNode* oddEvenList(ListNode* head)` trong O(n) thời gian, O(1) bộ nhớ.',
          starter: `ListNode* oddEvenList(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'độ dài lẻ', expr: 'oddEvenList(makeList({1, 2, 3, 4, 5}))', expect: 'makeList({1, 3, 5, 2, 4})' },
            { name: 'độ dài chẵn', expr: 'oddEvenList(makeList({2, 1, 3, 5, 6, 4, 7}))', expect: 'makeList({2, 3, 6, 7, 1, 5, 4})' },
            { name: 'rỗng hoặc 1 nút', expr: 'oddEvenList(makeList({10}))', expect: 'makeList({10})', hidden: true },
          ],
          hints: [
            'Nếu !head || !head->next trả head ngay.',
            'Giữ odd = head, even = head->next, evenHead = even.',
            'Lặp while (even && even->next): odd->next = even->next; odd = odd->next; even->next = odd->next; even = even->next; Cuối cùng odd->next = evenHead.',
          ],
          solution: `ListNode* oddEvenList(ListNode* head) {
    if (!head || !head->next) return head;
    ListNode* odd = head;
    ListNode* even = head->next;
    ListNode* evenHead = even;
    while (even && even->next) {
        odd->next = even->next;
        odd = odd->next;
        even->next = odd->next;
        even = even->next;
    }
    odd->next = evenHead;
    return head;
}
`,
        },
        {
          id: 'c06-l03-e3',
          difficulty: 'medium',
          level: 3,
          title: 'Sắp xếp Linked List bằng Merge Sort (O(n log n))',
          prompt: 'Sắp xếp danh sách liên kết `head` theo thứ tự tăng dần với độ phức tạp **O(n log n) thời gian**.\nViết hàm `ListNode* sortList(ListNode* head)`.',
          starter: `ListNode* sortList(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'sortList(makeList({4, 2, 1, 3}))', expect: 'makeList({1, 2, 3, 4})' },
            { name: 'có số âm', expr: 'sortList(makeList({-1, 5, 3, 4, 0}))', expect: 'makeList({-1, 0, 3, 4, 5})' },
            { name: 'rỗng', expr: 'sortList(nullptr)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Trường hợp cơ sở: if (!head || !head->next) return head;',
            'Tìm điểm cắt đôi với slow = head, fast = head->next; while (fast && fast->next) ... rồi tách right = slow->next; slow->next = nullptr;',
            'Đệ quy sortList(head) và sortList(right), rồi gộp hai danh sách đã sắp xếp bằng Dummy Node.',
          ],
          solution: `ListNode* sortList(ListNode* head) {
    if (!head || !head->next) return head;
    ListNode* slow = head;
    ListNode* fast = head->next;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    ListNode* mid = slow->next;
    slow->next = nullptr;
    ListNode* l1 = sortList(head);
    ListNode* l2 = sortList(mid);
    ListNode dummy(0);
    ListNode* tail = &dummy;
    while (l1 && l2) {
        if (l1->val <= l2->val) { tail->next = l1; l1 = l1->next; }
        else { tail->next = l2; l2 = l2->next; }
        tail = tail->next;
    }
    tail->next = l1 ? l1 : l2;
    return dummy.next;
}
`,
        },
        {
          id: 'c06-l03-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Tổng lớn nhất của hai nút đối xứng (Maximum Twin Sum)',
          prompt: 'Cho danh sách `head` có độ dài `n` **chẵn** (`n ≥ 2`). Nút thứ `i` và nút thứ `(n - 1 - i)` gọi là một cặp sinh đôi đối xứng. Tìm giá trị lớn nhất của tổng một cặp sinh đôi trong **O(n)** thời gian và **O(1)** bộ nhớ phụ.\nViết hàm `int maxTwinSum(ListNode* head)`.',
          starter: `int maxTwinSum(ListNode* head) {
    return 0;
}
`,
          tests: [
            { name: '4 nút', expr: 'maxTwinSum(makeList({5, 4, 2, 1}))', expect: '6' },
            { name: '4 nút khác', expr: 'maxTwinSum(makeList({4, 2, 2, 3}))', expect: '7' },
            { name: '2 nút', expr: 'maxTwinSum(makeList({1, 100000}))', expect: '100001', hidden: true },
          ],
          hints: [
            'Tìm nút giữa bằng slow/fast (với n chẵn: while (fast && fast->next) thì slow dừng ngay đầu nửa sau).',
            'Đảo ngược nửa sau từ slow trở đi được danh sách rev.',
            'Duyệt song song head và rev, lấy max của head->val + rev->val.',
          ],
          solution: `int maxTwinSum(ListNode* head) {
    ListNode* slow = head;
    ListNode* fast = head;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    ListNode* prev = nullptr;
    while (slow) {
        ListNode* nx = slow->next;
        slow->next = prev;
        prev = slow;
        slow = nx;
    }
    int best = 0;
    while (prev) {
        best = max(best, head->val + prev->val);
        head = head->next;
        prev = prev->next;
    }
    return best;
}
`,
        },
        {
          id: 'c06-l03-e5',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Chèn nút ƯCLN vào giữa mọi cặp nút kề nhau',
          prompt: 'Cho danh sách liên kết gồm các số nguyên dương `head`. Giữa mỗi cặp hai nút kề nhau có giá trị `a` và `b`, hãy chèn thêm một `new ListNode(gcd(a, b))` vào giữa chúng.\nViết hàm `ListNode* insertGcdNodes(ListNode* head)`.',
          starter: `ListNode* insertGcdNodes(ListNode* head) {
    return head;
}
`,
          tests: [
            { name: 'ví dụ 4 nút', expr: 'insertGcdNodes(makeList({18, 6, 10, 3}))', expect: 'makeList({18, 6, 6, 2, 10, 1, 3})' },
            { name: '1 nút không đổi', expr: 'insertGcdNodes(makeList({7}))', expect: 'makeList({7})' },
            { name: 'hai nút giống nhau', expr: 'insertGcdNodes(makeList({12, 12}))', expect: 'makeList({12, 12, 12})', hidden: true },
          ],
          hints: [
            'C++17 đã có sẵn std::gcd(a, b) trong <numeric> (hoặc tự viết hàm Euclid 2 dòng).',
            'Duyệt cur = head trong khi cur && cur->next.',
            'Tạo nút gNode = new ListNode(gcd(cur->val, cur->next->val), cur->next); nối cur->next = gNode; rồi nhảy cur = gNode->next!',
          ],
          solution: `ListNode* insertGcdNodes(ListNode* head) {
    ListNode* cur = head;
    while (cur && cur->next) {
        int g = std::gcd(cur->val, cur->next->val);
        ListNode* mid = new ListNode(g, cur->next);
        cur->next = mid;
        cur = mid->next;
    }
    return head;
}
`,
        },
        {
          id: 'c06-l03-e6',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Đảo ngược từng nhóm k nút (Reverse Nodes in k-Group)',
          prompt: 'Cho danh sách `head` và số nguyên dương `k`. Hãy đảo ngược từng nhóm liên tiếp gồm `k` nút; nếu đoạn cuối cùng còn ít hơn `k` nút thì **giữ nguyên thứ tự**.\nVí dụ: `{1, 2, 3, 4, 5}, k = 2` → `{2, 1, 4, 3, 5}`; `{1, 2, 3, 4, 5}, k = 3` → `{3, 2, 1, 4, 5}`.\nViết hàm `ListNode* reverseKGroup(ListNode* head, int k)`.',
          starter: `ListNode* reverseKGroup(ListNode* head, int k) {
    return head;
}
`,
          tests: [
            { name: 'k = 2', expr: 'reverseKGroup(makeList({1, 2, 3, 4, 5}), 2)', expect: 'makeList({2, 1, 4, 3, 5})' },
            { name: 'k = 3', expr: 'reverseKGroup(makeList({1, 2, 3, 4, 5}), 3)', expect: 'makeList({3, 2, 1, 4, 5})' },
            { name: 'k = 1 giữ nguyên', expr: 'reverseKGroup(makeList({1, 2}), 1)', expect: 'makeList({1, 2})', hidden: true },
          ],
          hints: [
            'Dùng ListNode dummy(0, head); groupPrev = &dummy.',
            'Kiểm tra còn đủ k nút không bằng cách cho con trỏ kth tiến k bước từ groupPrev; nếu nullptr thì break!',
            'Lưu groupNext = kth->next, đảo đoạn [groupPrev->next .. kth] nối đuôi vào groupNext, rồi cập nhật groupPrev về nút đầu cũ của nhóm vừa đảo.',
          ],
          solution: `ListNode* reverseKGroup(ListNode* head, int k) {
    if (!head || k <= 1) return head;
    ListNode dummy(0, head);
    ListNode* groupPrev = &dummy;
    while (true) {
        ListNode* kth = groupPrev;
        for (int i = 0; i < k && kth; ++i) kth = kth->next;
        if (!kth) break;
        ListNode* groupNext = kth->next;
        ListNode* prev = groupNext;
        ListNode* cur = groupPrev->next;
        while (cur != groupNext) {
            ListNode* nx = cur->next;
            cur->next = prev;
            prev = cur;
            cur = nx;
        }
        ListNode* tailOfGroup = groupPrev->next;
        groupPrev->next = kth;
        groupPrev = tailOfGroup;
    }
    return dummy.next;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong `sortList` (Merge Sort trên Linked List), tại sao nên khởi tạo `fast = head->next` thay vì `fast = head`?',
          options: [
            'Để với danh sách có 2 nút `{a, b}`, `slow` dừng ở nút đầu `a` thay vì `b`, đảm bảo cắt đôi được thành `{a}` và `{b}` (không bị đệ quy vô hạn)',
            'Để chạy nhanh hơn gấp đôi',
            'Vì `head` luôn là nút giả',
            'Để tránh danh sách có chu trình',
          ],
          answer: 0,
          explain: 'Nếu `fast = head` trên 2 nút `{a, b}`, `slow` chạy tới `b`, thì nửa trái vẫn còn cả 2 nút và nửa phải rỗng → tràn stack!',
        },
        {
          q: 'Trong `addTwoNumbers`, tại sao điều kiện `while (l1 || l2 || carry)` gọn hơn `while (l1 || l2)`?',
          options: [
            'Vì tự động tạo thêm nút nhớ `1` ở cuối (như `999 + 1 = 1000`) mà không cần viết thêm đoạn `if (carry)` sau vòng lặp',
            'Vì giúp tránh kiểm tra `nullptr`',
            'Vì `carry` có thể bị âm',
            'Không có khác biệt gì',
          ],
          answer: 0,
          explain: 'Khi cả `l1` và `l2` đều đã `nullptr` nhưng `carry == 1`, vòng lặp chạy thêm 1 lượt để tạo nút `1` ở cuối.',
        },
        {
          q: 'Trong `oddEvenList`, phải nối `odd->next = evenHead` sau vòng lặp thay vì bỏ qua bước đó vì sao?',
          options: [
            'Vì `odd` và `even` đã tách thành hai chuỗi độc lập, cần móc đầu chuỗi chẵn vào đuôi chuỗi lẻ',
            'Để xóa các nút chẵn khỏi bộ nhớ',
            'Để tạo danh sách vòng',
            'Để đảo ngược các nút chẵn',
          ],
          answer: 0,
          explain: 'Đuôi chuỗi lẻ `odd` cần trỏ tới `evenHead` đã lưu từ đầu để hoàn chỉnh danh sách.',
        },
      ],
    },
  ],
  project: {
    id: 'c06-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 6: Sắp xếp xen kẽ danh sách (Reorder List)',
    prompt: 'Cho đầu danh sách liên kết `L0 -> L1 -> ... -> Ln-1 -> Ln`. Hãy sắp xếp lại thành dạng xen kẽ: `L0 -> Ln -> L1 -> Ln-1 -> L2 -> Ln-2 -> ...` tại chỗ (O(n) thời gian, O(1) bộ nhớ phụ) và trả về con trỏ đầu danh sách.\n\nVí dụ: `{1, 2, 3, 4, 5}` → `{1, 5, 2, 4, 3}`.\n\nViết hàm `ListNode* reorderListRet(ListNode* head)`.',
    starter: `ListNode* reorderListRet(ListNode* head) {
    // Kết hợp 3 bước từ Chương 6:
    // 1. Tìm giữa và cắt đôi
    // 2. Đảo ngược nửa sau
    // 3. Trộn xen kẽ từng nút
    return head;
}
`,
    tests: [
      { name: 'độ dài chẵn', expr: 'reorderListRet(makeList({1, 2, 3, 4}))', expect: 'makeList({1, 4, 2, 3})' },
      { name: 'độ dài lẻ', expr: 'reorderListRet(makeList({1, 2, 3, 4, 5}))', expect: 'makeList({1, 5, 2, 4, 3})' },
      { name: '2 phần tử', expr: 'reorderListRet(makeList({10, 20}))', expect: 'makeList({10, 20})' },
      { name: '1 phần tử hoặc rỗng', expr: 'reorderListRet(makeList({7}))', expect: 'makeList({7})', hidden: true },
    ],
    hints: [
      'Tìm giữa với slow = head, fast = head->next; while (fast && fast->next) ...; sau đó second = slow->next; slow->next = nullptr;',
      'Đảo ngược danh sách second để thu được con trỏ prev.',
      'Trộn xen kẽ p1 = head, p2 = prev: trong khi p2 != nullptr, lưu t1 = p1->next, t2 = p2->next; gán p1->next = p2; p2->next = t1; p1 = t1; p2 = t2;',
    ],
    solution: `ListNode* reorderListRet(ListNode* head) {
    if (!head || !head->next) return head;
    ListNode* slow = head;
    ListNode* fast = head->next;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    ListNode* second = slow->next;
    slow->next = nullptr;
    ListNode* prev = nullptr;
    while (second) {
        ListNode* nxt = second->next;
        second->next = prev;
        prev = second;
        second = nxt;
    }
    ListNode* p1 = head;
    ListNode* p2 = prev;
    while (p2) {
        ListNode* t1 = p1->next;
        ListNode* t2 = p2->next;
        p1->next = p2;
        p2->next = t1;
        p1 = t1;
        p2 = t2;
    }
    return head;
}
`,
  },
};
