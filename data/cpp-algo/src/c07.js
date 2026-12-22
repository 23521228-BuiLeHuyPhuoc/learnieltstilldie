/* Xưởng Thuật toán C++ · Chương 7: Cây nhị phân, BST & Heap (priority_queue). */
'use strict';

module.exports = {
  id: 'c07',
  part: 'ds',
  no: 7,
  title: 'Cây nhị phân, BST & Heap (priority_queue)',
  summary: 'Tư duy đệ quy trên cây nhị phân, duyệt tầng BFS, tính chất bất biến của BST, hàng đợi ưu tiên Min-Heap/Max-Heap và dựng lại cây từ Preorder/Inorder.',
  lessons: [
    // ---------------------------------------------------------------- 7.1
    {
      id: 'c07-l01',
      title: 'Duyệt cây DFS (Pre/In/Postorder) & tư duy đệ quy',
      minutes: 25,
      prereq: ['c06-l01'],
      concepts: ['tree-node', 'tree-dfs', 'postorder-bottom-up', 'tree-diameter'],
      goals: [
        'Phân biệt **Top-down** (truyền giá trị tích lũy xuống nút con như `hasPathSum`) và **Bottom-up** (nhận kết quả từ con trả lên cha như `maxDepth`, `diameter`)',
        'Biết cách dùng biến tham chiếu/biến ngoài cập nhật đáp án toàn cục khi đường đi không nhất thiết qua gốc',
      ],
      sections: [
        {
          type: 'example',
          title: 'Ôn nhanh cú pháp: TreeNode, ->, đệ quy NLR / LNR / LRN',
          code: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

struct TreeNode {
    int val;
    TreeNode* left;
    TreeNode* right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
};

// N = Node (nút gốc), L = Left (cây con trái), R = Right (cây con phải)
void nlr(TreeNode* node, vector<int>& out) {   // Preorder: N đứng TRƯỚC
    if (node == nullptr) return;               // điều kiện dừng: cây rỗng
    out.push_back(node->val);                  // N
    nlr(node->left, out);                      // L
    nlr(node->right, out);                     // R
}
void lnr(TreeNode* node, vector<int>& out) {   // Inorder: N đứng GIỮA
    if (node == nullptr) return;
    lnr(node->left, out);
    out.push_back(node->val);
    lnr(node->right, out);
}
void lrn(TreeNode* node, vector<int>& out) {   // Postorder: N đứng SAU
    if (node == nullptr) return;
    lrn(node->left, out);
    lrn(node->right, out);
    out.push_back(node->val);
}

void printVec(const string& name, const vector<int>& a) {
    cout << name << ":";
    for (int x : a) cout << " " << x;
    cout << "\\n";
}

int main() {
    // Cây: gốc 1, con trái 2, con phải 3; nút 2 có con trái 4, con phải 5
    TreeNode* root = new TreeNode(1);   // new trả về CON TRỎ TreeNode*
    root->left = new TreeNode(2);       // con trỏ đọc/ghi bằng mũi tên ->
    root->right = new TreeNode(3);
    root->left->left = new TreeNode(4);
    root->left->right = new TreeNode(5);
    cout << "goc = " << root->val << ", con trai = " << root->left->val << "\\n";

    vector<int> a, b, c;   // truyền vector<int>& để mọi lần gọi đệ quy ghi vào CÙNG một vector
    nlr(root, a);
    lnr(root, b);
    lrn(root, c);
    printVec("NLR", a);
    printVec("LNR", b);
    printVec("LRN", c);
    return 0;
}`,
          output: 'goc = 1, con trai = 2\nNLR: 1 2 4 5 3\nLNR: 4 2 5 1 3\nLRN: 4 5 2 3 1',
        },
        {
          type: 'tip',
          md: '**Nhớ tên theo vị trí chữ N (nút gốc):** N đứng đầu là **Pre**order (NLR), đứng giữa là **In**order (LNR), đứng cuối là **Post**order (LRN). Ba hàm chỉ khác nhau đúng vị trí dòng `out.push_back(node->val)`. Trong bài tập, `TreeNode` và `makeTree({1, 2, 3, 4, 5})` đã có sẵn (`makeTree` đọc mảng theo từng tầng, `nullopt` là chỗ trống): bạn chỉ viết hàm, không cần `struct` hay `main`. Mấy bài **Khởi động** ở đầu danh sách bài tập đi từ dễ tới khó, làm xong là đủ cú pháp cho bài "Chiều sâu tối đa".',
        },
        {
          type: 'text',
          md: 'Mỗi bài đệ quy trên `TreeNode*` đều có hai phần:\n1. **Điều kiện dừng (`if (!root) return ...;`):** kiểm tra cây rỗng (hoặc lá `!root->left && !root->right`).\n2. **Nhân/chia việc với cây con trái và phải:**\n   - **Bottom-up (Postorder):** tính `L = dfs(root->left)`, `R = dfs(root->right)`, rồi tổng hợp lên cha (chiều sâu `1 + max(L, R)`, đường kính `best = max(best, L + R)`).\n   - **Top-down (Preorder):** truyền `remain - root->val` xuống con.',
        },
        {
          type: 'warn',
          md: '**Bẫy kinh điển ở Path Sum:** một nút **lá** phải thỏa mãn `!root->left && !root->right`! Nếu bạn dừng ở `root == nullptr && targetSum == 0` thì một nút có **1 con** mà tổng tới nó vừa bằng `targetSum` sẽ bị tính nhầm là đường tới lá!',
        },
        {
          type: 'example',
          title: 'Đệ quy Bottom-up tính chiều cao và đếm số nút',
          code: `#include <algorithm>
#include <iostream>
using namespace std;

struct Node { int val; Node *left, *right; Node(int x, Node* l=nullptr, Node* r=nullptr): val(x), left(l), right(r) {} };
int depth(Node* r) { return r ? 1 + max(depth(r->left), depth(r->right)) : 0; }

int main() {
    Node l1(15), r1(7), n20(20, &l1, &r1), n9(9), root(3, &n9, &n20);
    cout << "Max depth = " << depth(&root) << '\\n';
    return 0;
}`,
          output: 'Max depth = 3',
        },
      ],
      exercises: [
        // Khởi động (e8–e15): ôn cú pháp TreeNode, đệ quy và NLR/LNR/LRN, làm trước bài Chiều sâu tối đa.
        {
          id: 'c07-l01-e8',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 1: Đọc giá trị nút gốc',
          prompt: 'Bài khởi động để nhớ lại cú pháp. `TreeNode` đã định nghĩa sẵn, bạn chỉ viết hàm (không cần `struct` hay `main`):\n```cpp\nstruct TreeNode { int val; TreeNode* left; TreeNode* right; };\n```\nViết hàm `int rootValue(TreeNode* root)` trả về giá trị của nút gốc. Nếu cây rỗng (`root == nullptr`) thì trả về `-1`.\nTest dùng `makeTree({5, 3, 8})` nghĩa là gốc `5`, con trái `3`, con phải `8`.',
          starter: `int rootValue(TreeNode* root) {
    // root là CON TRỎ: đọc giá trị bằng root->val
    return 0;
}
`,
          tests: [
            { name: 'cây 3 nút', expr: 'rootValue(makeTree({5, 3, 8}))', expect: '5' },
            { name: 'giá trị âm', expr: 'rootValue(makeTree({-4}))', expect: '-4' },
            { name: 'cây rỗng', expr: 'rootValue(nullptr)', expect: '-1' },
            { name: 'gốc bằng 0', expr: 'rootValue(makeTree({0, 1}))', expect: '0', hidden: true },
          ],
          hints: [
            'Con trỏ dùng dấu mũi tên: `root->val` là giá trị của nút, `root->left` và `root->right` là con trỏ tới hai nút con.',
            'Luôn kiểm rỗng TRƯỚC khi dùng `->`: `if (root == nullptr) return -1;` (đọc `nullptr->val` sẽ bị Segmentation Fault).',
            'Sau dòng kiểm rỗng chỉ cần `return root->val;`.',
          ],
          solution: `int rootValue(TreeNode* root) {
    if (root == nullptr) return -1;
    return root->val;
}
`,
        },
        {
          id: 'c07-l01-e9',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 2: Nút này có phải nút lá không?',
          prompt: '**Nút lá** là nút không có con trái và cũng không có con phải. Viết hàm `bool isLeaf(TreeNode* node)` trả về `true` nếu `node` là nút lá. Nếu `node == nullptr` thì trả về `false`.\nĐiều kiện nút lá này dùng lại rất nhiều ở các bài sau (đường đi tới lá, độ sâu nhỏ nhất).',
          starter: `bool isLeaf(TreeNode* node) {
    return false;
}
`,
          tests: [
            { name: 'cây 1 nút: gốc là lá', expr: 'isLeaf(makeTree({7}))', expect: 'true' },
            { name: 'gốc có con trái', expr: 'isLeaf(makeTree({1, 2}))', expect: 'false' },
            { name: 'con trái của gốc là lá', expr: 'isLeaf(makeTree({1, 2, 3})->left)', expect: 'true' },
            { name: 'gốc chỉ có con phải', expr: 'isLeaf(makeTree({1, nullopt, 3}))', expect: 'false', hidden: true },
            { name: 'nullptr không phải lá', expr: 'isLeaf(nullptr)', expect: 'false', hidden: true },
          ],
          hints: [
            'Kiểm `node == nullptr` trước tiên, khi đó trả `false`.',
            'Nút lá: `node->left == nullptr && node->right == nullptr` (cả hai con đều rỗng).',
            'Viết gọn: `return !node->left && !node->right;` (`!p` nghĩa là `p == nullptr`).',
          ],
          solution: `bool isLeaf(TreeNode* node) {
    if (node == nullptr) return false;
    return node->left == nullptr && node->right == nullptr;
}
`,
        },
        {
          id: 'c07-l01-e10',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 3: Đếm số nút bằng đệ quy',
          prompt: 'Viết hàm `int countTreeNodes(TreeNode* root)` trả về tổng số nút trong cây. Cây rỗng có 0 nút.\nĐây là bài đệ quy đầu tiên: số nút của cây = 1 (chính nút gốc) + số nút cây con trái + số nút cây con phải.',
          starter: `int countTreeNodes(TreeNode* root) {
    // 1) Điều kiện dừng: cây rỗng có 0 nút
    // 2) Còn lại: 1 + số nút cây con trái + số nút cây con phải
    return 0;
}
`,
          tests: [
            { name: 'cây 5 nút', expr: 'countTreeNodes(makeTree({1, 2, 3, 4, 5}))', expect: '5' },
            { name: 'cây lệch phải', expr: 'countTreeNodes(makeTree({1, nullopt, 2, nullopt, 3}))', expect: '3' },
            { name: 'cây 1 nút', expr: 'countTreeNodes(makeTree({9}))', expect: '1' },
            { name: 'cây rỗng', expr: 'countTreeNodes(nullptr)', expect: '0', hidden: true },
          ],
          hints: [
            'Hàm đệ quy gọi lại chính nó trên cây nhỏ hơn: `countTreeNodes(root->left)` là số nút của CẢ cây con trái.',
            'Viết điều kiện dừng trước: `if (root == nullptr) return 0;`. Thiếu dòng này thì đệ quy đi xuống tới `nullptr->left` và bị Segmentation Fault.',
            '`return 1 + countTreeNodes(root->left) + countTreeNodes(root->right);`',
          ],
          solution: `int countTreeNodes(TreeNode* root) {
    if (root == nullptr) return 0;
    return 1 + countTreeNodes(root->left) + countTreeNodes(root->right);
}
`,
        },
        {
          id: 'c07-l01-e11',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 4: Duyệt NLR (Preorder)',
          prompt: 'Viết hàm `vector<int> preorderNLR(TreeNode* root)` trả về giá trị các nút theo thứ tự **NLR**: ghi nút gốc (N), rồi duyệt hết cây con trái (L), rồi duyệt cây con phải (R). Cây rỗng trả về `{}`.\nCode khởi đầu có sẵn hàm phụ `nlr` nhận `vector<int>& out`, bạn chỉ điền 3 dòng.',
          starter: `void nlr(TreeNode* node, vector<int>& out) {
    if (node == nullptr) return;
    // N: ghi node->val vào out
    // L: gọi nlr cho con trái
    // R: gọi nlr cho con phải
}

vector<int> preorderNLR(TreeNode* root) {
    vector<int> out;
    nlr(root, out);
    return out;
}
`,
          tests: [
            { name: 'cây 5 nút', expr: 'preorderNLR(makeTree({1, 2, 3, 4, 5}))', expect: '{1, 2, 4, 5, 3}' },
            { name: 'gốc chỉ có con phải', expr: 'preorderNLR(makeTree({1, nullopt, 2, 3}))', expect: '{1, 2, 3}' },
            { name: 'cây 1 nút', expr: 'preorderNLR(makeTree({4}))', expect: '{4}' },
            { name: 'cây rỗng', expr: 'preorderNLR(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Hàm phụ nhận `vector<int>& out` (có dấu `&`) nên mọi lần gọi đệ quy cùng ghi vào MỘT vector. Thiếu `&` thì mỗi lần gọi ghi vào một bản sao rồi mất.',
            'NLR là ghi gốc TRƯỚC: `out.push_back(node->val);` rồi mới đi trái, đi phải.',
            'Ba dòng trong `nlr`: `out.push_back(node->val); nlr(node->left, out); nlr(node->right, out);`',
          ],
          solution: `void nlr(TreeNode* node, vector<int>& out) {
    if (node == nullptr) return;
    out.push_back(node->val);
    nlr(node->left, out);
    nlr(node->right, out);
}

vector<int> preorderNLR(TreeNode* root) {
    vector<int> out;
    nlr(root, out);
    return out;
}
`,
        },
        {
          id: 'c07-l01-e12',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 5: Duyệt LNR (Inorder)',
          prompt: 'Viết hàm `vector<int> inorderLNR(TreeNode* root)` trả về giá trị các nút theo thứ tự **LNR**: duyệt hết cây con trái (L), ghi nút gốc (N), rồi duyệt cây con phải (R). Cây rỗng trả về `{}`.\nThử để ý test thứ hai: cây tìm kiếm nhị phân (BST) duyệt LNR luôn ra dãy tăng dần.',
          starter: `void lnr(TreeNode* node, vector<int>& out) {
    if (node == nullptr) return;
    // L, rồi N, rồi R
}

vector<int> inorderLNR(TreeNode* root) {
    vector<int> out;
    lnr(root, out);
    return out;
}
`,
          tests: [
            { name: 'cây 5 nút', expr: 'inorderLNR(makeTree({1, 2, 3, 4, 5}))', expect: '{4, 2, 5, 1, 3}' },
            { name: 'cây BST ra dãy tăng', expr: 'inorderLNR(makeTree({4, 2, 6, 1, 3, 5, 7}))', expect: '{1, 2, 3, 4, 5, 6, 7}' },
            { name: 'gốc chỉ có con phải', expr: 'inorderLNR(makeTree({1, nullopt, 2, 3}))', expect: '{1, 3, 2}' },
            { name: 'cây rỗng', expr: 'inorderLNR(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Giống hệt bài NLR, chỉ dời dòng `out.push_back(node->val);` xuống GIỮA hai lời gọi đệ quy.',
            'Ba dòng trong `lnr`: `lnr(node->left, out); out.push_back(node->val); lnr(node->right, out);`',
            'Trên BST, LNR luôn ra dãy tăng dần. Bài 7.3 (BST) dùng đúng tính chất này để kiểm BST và tìm phần tử nhỏ thứ k.',
          ],
          solution: `void lnr(TreeNode* node, vector<int>& out) {
    if (node == nullptr) return;
    lnr(node->left, out);
    out.push_back(node->val);
    lnr(node->right, out);
}

vector<int> inorderLNR(TreeNode* root) {
    vector<int> out;
    lnr(root, out);
    return out;
}
`,
        },
        {
          id: 'c07-l01-e13',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 6: Duyệt LRN (Postorder)',
          prompt: 'Viết hàm `vector<int> postorderLRN(TreeNode* root)` trả về giá trị các nút theo thứ tự **LRN**: duyệt hết cây con trái (L), rồi cây con phải (R), cuối cùng mới ghi nút gốc (N). Cây rỗng trả về `{}`.\nLần này bạn tự viết luôn hàm phụ (đặt tên gì cũng được, ví dụ `lrn`).',
          starter: `vector<int> postorderLRN(TreeNode* root) {
    vector<int> out;
    // Viết hàm phụ void lrn(TreeNode* node, vector<int>& out) ở phía trên rồi gọi lrn(root, out)
    return out;
}
`,
          tests: [
            { name: 'cây 5 nút', expr: 'postorderLRN(makeTree({1, 2, 3, 4, 5}))', expect: '{4, 5, 2, 3, 1}' },
            { name: 'gốc chỉ có con phải', expr: 'postorderLRN(makeTree({1, nullopt, 2, 3}))', expect: '{3, 2, 1}' },
            { name: 'cây 2 nút', expr: 'postorderLRN(makeTree({8, 3}))', expect: '{3, 8}' },
            { name: 'cây rỗng', expr: 'postorderLRN(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Hàm phụ đặt PHÍA TRÊN `postorderLRN` (C++ phải thấy hàm trước khi gọi): `void lrn(TreeNode* node, vector<int>& out) { if (node == nullptr) return; ... }`.',
            'LRN ghi gốc SAU CÙNG: `lrn(node->left, out); lrn(node->right, out); out.push_back(node->val);`',
            'Mẹo nhớ: các bài "tính từ dưới lên" như đếm nút, chiều sâu đều theo kiểu LRN: tính xong hai cây con rồi mới tổng hợp ở gốc.',
          ],
          solution: `void lrn(TreeNode* node, vector<int>& out) {
    if (node == nullptr) return;
    lrn(node->left, out);
    lrn(node->right, out);
    out.push_back(node->val);
}

vector<int> postorderLRN(TreeNode* root) {
    vector<int> out;
    lrn(root, out);
    return out;
}
`,
        },
        {
          id: 'c07-l01-e14',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 7: Duyệt NLR không đệ quy (dùng stack)',
          prompt: 'Phỏng vấn hay hỏi: "Duyệt NLR mà không dùng đệ quy được không?". Viết hàm `vector<int> preorderStack(TreeNode* root)` trả về thứ tự NLR nhưng dùng `stack<TreeNode*>` thay cho đệ quy. Kết quả phải giống hệt bài Duyệt NLR.',
          starter: `vector<int> preorderStack(TreeNode* root) {
    vector<int> out;
    if (root == nullptr) return out;
    stack<TreeNode*> st;
    st.push(root);
    while (!st.empty()) {
        TreeNode* node = st.top();   // lấy nút trên đỉnh stack
        st.pop();
        // Ghi node->val, rồi đẩy con PHẢI trước, con TRÁI sau (bỏ qua nullptr)
    }
    return out;
}
`,
          tests: [
            { name: 'cây 5 nút', expr: 'preorderStack(makeTree({1, 2, 3, 4, 5}))', expect: '{1, 2, 4, 5, 3}' },
            { name: 'gốc chỉ có con phải', expr: 'preorderStack(makeTree({1, nullopt, 2, 3}))', expect: '{1, 2, 3}' },
            { name: 'cây lệch trái', expr: 'preorderStack(makeTree({5, 4, nullopt, 3}))', expect: '{5, 4, 3}' },
            { name: 'cây rỗng', expr: 'preorderStack(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            '`stack` lấy ra phần tử vào SAU CÙNG (`st.top()` rồi `st.pop()`), giống cách đệ quy quay lui.',
            'Muốn đi TRÁI trước thì phải đẩy con PHẢI vào trước, con TRÁI vào sau: con trái nằm trên đỉnh nên được lấy ra trước.',
            'Trong vòng lặp: `out.push_back(node->val); if (node->right) st.push(node->right); if (node->left) st.push(node->left);`',
          ],
          solution: `vector<int> preorderStack(TreeNode* root) {
    vector<int> out;
    if (root == nullptr) return out;
    stack<TreeNode*> st;
    st.push(root);
    while (!st.empty()) {
        TreeNode* node = st.top();
        st.pop();
        out.push_back(node->val);
        if (node->right) st.push(node->right);
        if (node->left) st.push(node->left);
    }
    return out;
}
`,
        },
        {
          id: 'c07-l01-e15',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 8: Giá trị lớn nhất trong cây',
          prompt: 'Viết hàm `int maxValueTree(TreeNode* root)` trả về giá trị lớn nhất trong cây. Cây rỗng trả về `INT_MIN`.\nĐây là khuôn "từ dưới lên" (kiểu LRN): hỏi max của cây con trái, hỏi max của cây con phải, rồi so với gốc. Bài kế tiếp "Chiều sâu tối đa" dùng đúng khuôn này.',
          starter: `int maxValueTree(TreeNode* root) {
    // Cây rỗng: trả INT_MIN (nhỏ hơn mọi giá trị nên không làm sai phép max)
    // Còn lại: so root->val với max của cây con trái và max của cây con phải
    return 0;
}
`,
          tests: [
            { name: 'max nằm ở con phải', expr: 'maxValueTree(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '20' },
            { name: 'toàn số âm', expr: 'maxValueTree(makeTree({-5, -2, -8}))', expect: '-2' },
            { name: 'max nằm sâu bên trái', expr: 'maxValueTree(makeTree({1, 2, nullopt, 30}))', expect: '30' },
            { name: 'cây rỗng', expr: 'maxValueTree(nullptr)', expect: 'INT_MIN', hidden: true },
          ],
          hints: [
            'Hỏi hai cây con trước: `int L = maxValueTree(root->left); int R = maxValueTree(root->right);`',
            'Cây rỗng trả `INT_MIN` để `max` luôn chọn giá trị thật. Đừng trả 0: cây toàn số âm sẽ ra sai.',
            '`return max(root->val, max(L, R));`. Bài "Chiều sâu tối đa" cùng khuôn, chỉ đổi thành `return 1 + max(L, R);`.',
          ],
          solution: `int maxValueTree(TreeNode* root) {
    if (root == nullptr) return INT_MIN;
    int L = maxValueTree(root->left);
    int R = maxValueTree(root->right);
    return max(root->val, max(L, R));
}
`,
        },
        {
          id: 'c07-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Chiều sâu tối đa của cây nhị phân',
          prompt: 'Viết hàm `int maxDepthTree(TreeNode* root)` trả về số nút dọc theo đường đi dài nhất từ nút gốc xuống một nút lá xa nhất (`TreeNode` và `makeTree` đã có sẵn).',
          starter: `int maxDepthTree(TreeNode* root) {
    return 0;
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'maxDepthTree(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '3' },
            { name: 'cây lệch 2 nút', expr: 'maxDepthTree(makeTree({1, nullopt, 2}))', expect: '2' },
            { name: 'cây rỗng', expr: 'maxDepthTree(nullptr)', expect: '0', hidden: true },
          ],
          hints: [
            'Nếu !root thì trả về 0.',
            'Chiều sâu cây tại root bằng 1 + max(chiều sâu trái, chiều sâu phải).',
            'return 1 + max(maxDepthTree(root->left), maxDepthTree(root->right));',
          ],
          solution: `int maxDepthTree(TreeNode* root) {
    if (!root) return 0;
    return 1 + max(maxDepthTree(root->left), maxDepthTree(root->right));
}
`,
        },
        {
          id: 'c07-l01-e2',
          difficulty: 'easy',
          level: 1,
          title: 'Đảo ngược cây nhị phân (Invert Binary Tree)',
          prompt: 'Viết hàm `TreeNode* invertTree(TreeNode* root)` hoán đổi hai nhánh con trái và phải của mọi nút trong cây (tạo ảnh gương của cây) và trả về `root`.',
          starter: `TreeNode* invertTree(TreeNode* root) {
    return root;
}
`,
          tests: [
            { name: 'cây đầy đủ', expr: 'invertTree(makeTree({4, 2, 7, 1, 3, 6, 9}))', expect: 'makeTree({4, 7, 2, 9, 6, 3, 1})' },
            { name: 'cây nhỏ', expr: 'invertTree(makeTree({2, 1, 3}))', expect: 'makeTree({2, 3, 1})' },
            { name: 'cây rỗng', expr: 'invertTree(nullptr)', expect: 'nullptr', hidden: true },
          ],
          hints: [
            'Nếu !root trả về nullptr.',
            'Hoán đổi swap(root->left, root->right).',
            'Gọi đệ quy invertTree(root->left) và invertTree(root->right), rồi trả về root.',
          ],
          solution: `TreeNode* invertTree(TreeNode* root) {
    if (!root) return nullptr;
    swap(root->left, root->right);
    invertTree(root->left);
    invertTree(root->right);
    return root;
}
`,
        },
        {
          id: 'c07-l01-e3',
          difficulty: 'easy',
          level: 2,
          title: 'Đường đi từ gốc tới lá có tổng bằng targetSum',
          prompt: 'Cho gốc `root` và số nguyên `targetSum`. Trả về `true` nếu tồn tại một đường đi từ `root` đến **một nút lá** sao cho tổng giá trị các nút trên đường đi đúng bằng `targetSum`.\nViết hàm `bool hasPathSum(TreeNode* root, int targetSum)`.',
          starter: `bool hasPathSum(TreeNode* root, int targetSum) {
    return false;
}
`,
          tests: [
            { name: 'có đường đi hợp lệ', expr: 'hasPathSum(makeTree({5,4,8,11,nullopt,13,4,7,2,nullopt,nullopt,nullopt,1}), 22)', expect: 'true' },
            { name: 'không tới lá không tính', expr: 'hasPathSum(makeTree({1, 2}), 1)', expect: 'false' },
            { name: 'cây rỗng', expr: 'hasPathSum(nullptr, 0)', expect: 'false', hidden: true },
          ],
          hints: [
            'Nếu !root thì trả về false ngay.',
            'Nếu !root->left && !root->right (chính là nút lá!): kiểm tra targetSum == root->val.',
            'Ngược lại trả về hasPathSum(root->left, targetSum - root->val) || hasPathSum(root->right, targetSum - root->val).',
          ],
          solution: `bool hasPathSum(TreeNode* root, int targetSum) {
    if (!root) return false;
    if (!root->left && !root->right) return targetSum == root->val;
    int rem = targetSum - root->val;
    return hasPathSum(root->left, rem) || hasPathSum(root->right, rem);
}
`,
        },
        {
          id: 'c07-l01-e4',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Đường kính của cây nhị phân (Diameter)',
          prompt: 'Đường kính của cây nhị phân là **số cạnh** trên đường đi dài nhất giữa hai nút bất kỳ trong cây (đường đi này có thể đi qua hoặc không đi qua gốc `root`).\nViết hàm `int diameterOfBinaryTree(TreeNode* root)` trong O(n).',
          starter: `int diameterOfBinaryTree(TreeNode* root) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'diameterOfBinaryTree(makeTree({1, 2, 3, 4, 5}))', expect: '3' },
            { name: 'đường kính không qua gốc', expr: 'diameterOfBinaryTree(makeTree({1, 2, nullopt, 3, 4, 5, nullopt, 6}))', expect: '4' },
            { name: '1 nút', expr: 'diameterOfBinaryTree(makeTree({1}))', expect: '0', hidden: true },
          ],
          hints: [
            'Tại mỗi nút u, đường dài nhất uốn cong qua u có số cạnh bằng (chiều cao nhánh trái + chiều cao nhánh phải).',
            'Viết hàm height(node) vừa trả về 1 + max(lh, rh), vừa cập nhật biến ans = max(ans, lh + rh).',
            'Nhớ khởi tạo ans = 0 để cây 0 hoặc 1 nút trả về 0.',
          ],
          solution: `int diameterOfBinaryTree(TreeNode* root) {
    int ans = 0;
    auto height = [&](auto& self, TreeNode* node) -> int {
        if (!node) return 0;
        int lh = self(self, node->left);
        int rh = self(self, node->right);
        ans = max(ans, lh + rh);
        return 1 + max(lh, rh);
    };
    height(height, root);
    return ans;
}
`,
        },
        {
          id: 'c07-l01-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra hai cây nhị phân giống hệt nhau (Same Tree)',
          prompt: 'Cho hai cây nhị phân `p` và `q`. Kiểm tra xem hai cây có **cấu trúc giống hệt nhau** và **mọi nút tương ứng có cùng giá trị** hay không.\nViết hàm `bool isSameTree(TreeNode* p, TreeNode* q)` trong O(n).',
          starter: `bool isSameTree(TreeNode* p, TreeNode* q) {
    return false;
}
`,
          tests: [
            { name: 'hai cây giống nhau', expr: 'isSameTree(makeTree({1, 2, 3}), makeTree({1, 2, 3}))', expect: 'true' },
            { name: 'cấu trúc lệch khác nhau', expr: 'isSameTree(makeTree({1, 2}), makeTree({1, nullopt, 2}))', expect: 'false' },
            { name: 'hai cây rỗng', expr: 'isSameTree(nullptr, nullptr)', expect: 'true', hidden: true },
          ],
          hints: [
            'Nếu cả p == nullptr && q == nullptr thì trả true.',
            'Nếu chỉ 1 trong 2 null hoặc p->val != q->val thì trả false.',
            'Đệ quy kiểm tra isSameTree(p->left, q->left) && isSameTree(p->right, q->right).',
          ],
          solution: `bool isSameTree(TreeNode* p, TreeNode* q) {
    if (!p && !q) return true;
    if (!p || !q || p->val != q->val) return false;
    return isSameTree(p->left, q->left) && isSameTree(p->right, q->right);
}
`,
        },
        {
          id: 'c07-l01-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra cây đối xứng gương (Symmetric Tree)',
          prompt: 'Cho gốc cây nhị phân `root`. Kiểm tra xem cây có đối xứng qua trục thẳng đứng đi qua nút gốc (nửa trái phản chiếu gương nửa phải) hay không.\nViết hàm `bool isSymmetricTree(TreeNode* root)`.',
          starter: `bool isSymmetricTree(TreeNode* root) {
    return false;
}
`,
          tests: [
            { name: 'cây đối xứng', expr: 'isSymmetricTree(makeTree({1, 2, 2, 3, 4, 4, 3}))', expect: 'true' },
            { name: 'không đối xứng', expr: 'isSymmetricTree(makeTree({1, 2, 2, nullopt, 3, nullopt, 3}))', expect: 'false' },
            { name: 'cây rỗng', expr: 'isSymmetricTree(nullptr)', expect: 'true', hidden: true },
          ],
          hints: [
            'Viết hàm phụ mirror(TreeNode* a, TreeNode* b) kiểm tra cây a có là ảnh gương của cây b không.',
            'Điều kiện đối xứng: a->val == b->val && mirror(a->left, b->right) && mirror(a->right, b->left)!',
            'Gọi mirror(root->left, root->right) (nếu root == nullptr trả true).',
          ],
          solution: `bool isSymmetricTree(TreeNode* root) {
    if (!root) return true;
    auto mirror = [](auto& self, TreeNode* a, TreeNode* b) -> bool {
        if (!a && !b) return true;
        if (!a || !b || a->val != b->val) return false;
        return self(self, a->left, b->right) && self(self, a->right, b->left);
    };
    return mirror(mirror, root->left, root->right);
}
`,
        },
        {
          id: 'c07-l01-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tổ tiên chung gần nhất trên cây nhị phân thường (LCA)',
          prompt: 'Cho cây nhị phân `root` (các nút có giá trị **đôi một phân biệt**) và hai giá trị `p`, `q` đều chắc chắn có mặt trong cây. Tìm **giá trị của nút tổ tiên chung gần nhất (LCA)** của `p` và `q` (một nút được coi là tổ tiên của chính nó).\nViết hàm `int lcaBinaryTree(TreeNode* root, int p, int q)` trong O(n).',
          starter: `int lcaBinaryTree(TreeNode* root, int p, int q) {
    return 0;
}
`,
          tests: [
            { name: 'hai nhánh khác nhau', expr: 'lcaBinaryTree(makeTree({3, 5, 1, 6, 2, 0, 8, nullopt, nullopt, 7, 4}), 5, 1)', expect: '3' },
            { name: 'p là cha của q', expr: 'lcaBinaryTree(makeTree({3, 5, 1, 6, 2, 0, 8, nullopt, nullopt, 7, 4}), 5, 4)', expect: '5' },
            { name: 'cùng cây con sâu', expr: 'lcaBinaryTree(makeTree({3, 5, 1, 6, 2, 0, 8, nullopt, nullopt, 7, 4}), 7, 4)', expect: '2', hidden: true },
          ],
          hints: [
            'Viết hàm đệ quy trả về con trỏ TreeNode* chứa nút LCA (hoặc nút p/q tìm thấy ở cây con).',
            'Nếu !node || node->val == p || node->val == q thì trả ngay node.',
            'Gọi left = dfs(node->left), right = dfs(node->right). Nếu cả left && right đều khác null thì chính node là LCA; ngược lại trả nhánh khác null!',
          ],
          solution: `int lcaBinaryTree(TreeNode* root, int p, int q) {
    auto dfs = [&](auto& self, TreeNode* node) -> TreeNode* {
        if (!node || node->val == p || node->val == q) return node;
        TreeNode* l = self(self, node->left);
        TreeNode* r = self(self, node->right);
        if (l && r) return node;
        return l ? l : r;
    };
    TreeNode* ans = dfs(dfs, root);
    return ans ? ans->val : -1;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong `hasPathSum(makeTree({1, 2}), 1)`, nút gốc `1` có tổng bằng `1`, vì sao kết quả phải là `false`?',
          options: [
            'Vì nút `1` còn có con trái là `2` nên `1` KHÔNG phải nút lá',
            'Vì `targetSum` phải lớn hơn `1`',
            'Vì cây không cân bằng',
            'Vì thiếu nhánh phải',
          ],
          answer: 0,
          explain: 'Đường đi hợp lệ bắt buộc phải kết thúc ở một **nút lá** (`left == nullptr && right == nullptr`).',
        },
        {
          q: 'Độ phức tạp thời gian của thuật toán tính đường kính cây bằng 1 lần duyệt Postorder cập nhật `ans = max(ans, lh + rh)` là bao nhiêu?',
          options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(h²)'],
          answer: 0,
          explain: 'Mỗi nút chỉ được thăm đúng 1 lần trong quá trình tính chiều cao từ dưới lên.',
        },
        {
          q: 'Với cây có n nút bị lệch hoàn toàn về một phía (như danh sách liên kết), độ phức tạp không gian của ngăn xếp đệ quy DFS là gì?',
          options: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'],
          answer: 0,
          explain: 'Chiều cao cây suy biến bằng n, nên call stack sâu O(n) (chỉ đạt O(log n) khi cây cân bằng).',
        },
      ],
    },

    // ---------------------------------------------------------------- 7.2
    {
      id: 'c07-l02',
      title: 'Duyệt cây theo tầng BFS (queue)',
      minutes: 20,
      prereq: ['c07-l01'],
      concepts: ['tree-bfs', 'level-order', 'queue-snapshot-size'],
      goals: [
        'Sử dụng `int sz = static_cast<int>(q.size());` ở đầu mỗi tầng để gom trọn các nút cùng độ sâu vào một tầng riêng',
        'Lấy phần tử cuối mỗi tầng (`Right Side View`) hoặc đảo chiều tầng chẵn/lẻ (`Zigzag`)',
      ],
      sections: [
        {
          type: 'example',
          title: 'Ôn nhanh cú pháp: queue (push, front, pop) và BFS trên cây',
          code: `#include <iostream>
#include <queue>
using namespace std;

struct TreeNode {
    int val;
    TreeNode* left;
    TreeNode* right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
};

int main() {
    // 1) queue: vào ở CUỐI hàng (push), ra ở ĐẦU hàng (front rồi pop): vào trước ra trước
    queue<int> q;
    q.push(10);
    q.push(20);
    q.push(30);
    cout << "dau hang = " << q.front() << ", so phan tu = " << q.size() << "\\n";
    q.pop();   // pop() chỉ xóa phần tử đầu, KHÔNG trả về giá trị
    cout << "sau pop, dau hang = " << q.front() << "\\n";

    // 2) BFS trên cây: đẩy gốc vào, rồi lặp: lấy nút đầu hàng, đẩy các con khác nullptr
    // Cây: gốc 1, con trái 2, con phải 3; nút 2 có con trái 4; nút 3 có con phải 5
    TreeNode* root = new TreeNode(1);
    root->left = new TreeNode(2);
    root->right = new TreeNode(3);
    root->left->left = new TreeNode(4);
    root->right->right = new TreeNode(5);

    queue<TreeNode*> nodes;
    nodes.push(root);
    cout << "BFS:";
    while (!nodes.empty()) {
        TreeNode* u = nodes.front();
        nodes.pop();
        cout << " " << u->val;
        if (u->left != nullptr) nodes.push(u->left);
        if (u->right != nullptr) nodes.push(u->right);
    }
    cout << "\\n";
    return 0;
}`,
          output: 'dau hang = 10, so phan tu = 3\nsau pop, dau hang = 20\nBFS: 1 2 3 4 5',
        },
        {
          type: 'tip',
          md: '**`pop()` không trả về giá trị.** Muốn lấy phần tử đầu hàng thì đọc `q.front()` TRƯỚC rồi mới `q.pop()`. Gọi `front()` khi hàng đang rỗng là lỗi, nên vòng lặp luôn là `while (!q.empty())`. Mấy bài **Khởi động** ở đầu danh sách bài tập đi từ thao tác `queue` tới BFS chia tầng bằng `int sz = q.size();`, làm xong là đủ cú pháp cho bài "Duyệt cây theo tầng".',
        },
        {
          type: 'text',
          md: 'Mẫu **BFS theo từng tầng** trên cây cực kỳ cố định:\n1. Nếu `!root` trả về ngay!\n2. Đẩy `root` vào `queue<TreeNode*> q`.\n3. Trong `while (!q.empty())`, **đọc ngay `int sz = q.size();` TRƯỚC vòng `for`** (vì trong lúc lặp ta lại đẩy con của tầng sau vào `q`!).\n4. Lặp `i` từ `0` đến `sz - 1`: lấy `node = q.front(); q.pop();`, xử lý `node->val`, rồi đẩy `node->left`, `node->right` (nếu khác `nullptr`) vào `q`.',
        },
        {
          type: 'example',
          title: 'Duyệt theo tầng bằng queue và lấy sz trước vòng for',
          code: `#include <iostream>
#include <queue>
using namespace std;

struct Node { int val; Node *left, *right; Node(int x, Node* l=nullptr, Node* r=nullptr): val(x), left(l), right(r) {} };

int main() {
    Node l(9), r(20), root(3, &l, &r);
    queue<Node*> q;
    q.push(&root);
    int lv = 0;
    while (!q.empty()) {
        int sz = (int)q.size();
        cout << "Tang " << lv++ << ":";
        for (int i = 0; i < sz; ++i) {
            Node* u = q.front(); q.pop();
            cout << " " << u->val;
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
        cout << '\\n';
    }
    return 0;
}`,
          output: 'Tang 0: 3\nTang 1: 9 20',
        },
      ],
      exercises: [
        // Khởi động (e7–e10): ôn queue và BFS chia tầng, làm trước bài Duyệt cây theo tầng.
        {
          id: 'c07-l02-e7',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 1: Xoay hàng đợi k lần',
          prompt: 'Bài khởi động để nhớ lại `queue`. Cho hàng người `a` (`a[0]` đứng đầu hàng). Làm đúng `k` lần: người đứng đầu rời hàng rồi xếp lại vào CUỐI hàng. Trả về thứ tự hàng sau cùng, từ đầu tới cuối. Nếu `a` rỗng thì trả về `{}`.\nVí dụ `a = {1, 2, 3, 4, 5}`, `k = 2` cho ra `{3, 4, 5, 1, 2}`.\nViết hàm `vector<int> rotateQueue(const vector<int>& a, int k)`.',
          starter: `vector<int> rotateQueue(const vector<int>& a, int k) {
    queue<int> q;
    for (int x : a) q.push(x);
    // Lặp k lần: đọc người đầu (q.front()), cho rời hàng (q.pop()), xếp lại vào cuối (q.push(...))
    vector<int> out;
    // Lấy lần lượt từ đầu hàng ra out cho tới khi hàng rỗng
    return out;
}
`,
          tests: [
            { name: 'xoay 2 lần', expr: 'rotateQueue({1, 2, 3, 4, 5}, 2)', expect: '{3, 4, 5, 1, 2}' },
            { name: 'không xoay', expr: 'rotateQueue({7, 8, 9}, 0)', expect: '{7, 8, 9}' },
            { name: 'k lớn hơn số người', expr: 'rotateQueue({1, 2, 3}, 4)', expect: '{2, 3, 1}' },
            { name: 'hàng rỗng', expr: 'rotateQueue({}, 3)', expect: '{}', hidden: true },
          ],
          hints: [
            'Mỗi lần xoay là 3 bước: `int x = q.front(); q.pop(); q.push(x);` (`pop()` không trả về giá trị nên phải đọc `front()` trước).',
            'Hàng rỗng thì không được gọi `front()`: viết vòng lặp `for (int i = 0; i < k && !q.empty(); ++i)`.',
            'Cuối cùng: `while (!q.empty()) { out.push_back(q.front()); q.pop(); }`.',
          ],
          solution: `vector<int> rotateQueue(const vector<int>& a, int k) {
    queue<int> q;
    for (int x : a) q.push(x);
    for (int i = 0; i < k && !q.empty(); ++i) {
        int x = q.front();
        q.pop();
        q.push(x);
    }
    vector<int> out;
    while (!q.empty()) {
        out.push_back(q.front());
        q.pop();
    }
    return out;
}
`,
        },
        {
          id: 'c07-l02-e8',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 2: BFS cây ra một dãy',
          prompt: 'Viết hàm `vector<int> bfsTree(TreeNode* root)` trả về giá trị các nút theo thứ tự BFS: từ trên xuống dưới, mỗi tầng từ trái sang phải (chưa cần chia tầng). Cây rỗng trả về `{}`.\nSo với bài Duyệt NLR ở bài 7.1: NLR đi sâu xuống trước, còn BFS đi hết tầng này rồi mới xuống tầng sau.',
          starter: `vector<int> bfsTree(TreeNode* root) {
    vector<int> out;
    if (root == nullptr) return out;
    queue<TreeNode*> q;
    q.push(root);
    // while (!q.empty()): lấy nút đầu hàng, ghi val, đẩy con trái rồi con phải (bỏ qua nullptr)
    return out;
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'bfsTree(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '{3, 9, 20, 15, 7}' },
            { name: 'con nằm ở hai phía', expr: 'bfsTree(makeTree({1, 2, 3, 4, nullopt, nullopt, 5}))', expect: '{1, 2, 3, 4, 5}' },
            { name: 'cây lệch phải', expr: 'bfsTree(makeTree({1, nullopt, 2, nullopt, 3}))', expect: '{1, 2, 3}' },
            { name: 'cây rỗng', expr: 'bfsTree(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Lấy nút đầu hàng: `TreeNode* u = q.front(); q.pop();` rồi `out.push_back(u->val);`.',
            'Đẩy con vào cuối hàng, nhớ bỏ qua `nullptr`: `if (u->left) q.push(u->left); if (u->right) q.push(u->right);`.',
            'Đẩy con TRÁI trước con PHẢI thì mỗi tầng ra đúng thứ tự từ trái sang phải.',
          ],
          solution: `vector<int> bfsTree(TreeNode* root) {
    vector<int> out;
    if (root == nullptr) return out;
    queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        TreeNode* u = q.front();
        q.pop();
        out.push_back(u->val);
        if (u->left) q.push(u->left);
        if (u->right) q.push(u->right);
    }
    return out;
}
`,
        },
        {
          id: 'c07-l02-e9',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 3: Số nút trên mỗi tầng',
          prompt: 'Viết hàm `vector<int> levelSizes(TreeNode* root)` trả về số nút của từng tầng, từ tầng gốc xuống tầng sâu nhất. Cây rỗng trả về `{}`.\nVí dụ `makeTree({3, 9, 20, nullopt, nullopt, 15, 7})` có tầng 0 gồm `3`, tầng 1 gồm `9, 20`, tầng 2 gồm `15, 7`, nên kết quả là `{1, 2, 2}`.\nĐây là lần đầu dùng mẹo `int sz = q.size();` để tách tầng.',
          starter: `vector<int> levelSizes(TreeNode* root) {
    vector<int> res;
    if (root == nullptr) return res;
    queue<TreeNode*> q;
    q.push(root);
    // while (!q.empty()) {
    //     int sz = (int)q.size();   // số nút của tầng này, chụp TRƯỚC vòng for
    //     ghi sz vào res, rồi lặp đúng sz lần: lấy nút ra, đẩy các con vào
    // }
    return res;
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'levelSizes(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '{1, 2, 2}' },
            { name: 'cây đầy đủ 7 nút', expr: 'levelSizes(makeTree({1, 2, 3, 4, 5, 6, 7}))', expect: '{1, 2, 4}' },
            { name: 'cây lệch trái', expr: 'levelSizes(makeTree({1, 2, nullopt, 3}))', expect: '{1, 1, 1}' },
            { name: 'cây rỗng', expr: 'levelSizes(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Đầu mỗi vòng `while`, hàng đợi chứa ĐÚNG các nút của một tầng. `int sz = (int)q.size();` chụp lại con số đó.',
            'Phải chụp `sz` TRƯỚC vòng `for`: trong lúc lặp ta đẩy con của tầng sau vào, nên `q.size()` thay đổi liên tục.',
            'Mỗi vòng `while`: `res.push_back(sz);` rồi `for (int i = 0; i < sz; ++i) { TreeNode* u = q.front(); q.pop(); if (u->left) q.push(u->left); if (u->right) q.push(u->right); }`.',
          ],
          solution: `vector<int> levelSizes(TreeNode* root) {
    vector<int> res;
    if (root == nullptr) return res;
    queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        int sz = (int)q.size();
        res.push_back(sz);
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front();
            q.pop();
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
    }
    return res;
}
`,
        },
        {
          id: 'c07-l02-e10',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 4: Tổng giá trị mỗi tầng',
          prompt: 'Viết hàm `vector<int> levelSums(TreeNode* root)` trả về tổng giá trị các nút trên từng tầng, từ tầng gốc xuống tầng sâu nhất. Cây rỗng trả về `{}`.\nBài kế tiếp "Duyệt cây theo tầng" chỉ khác một chỗ: thay vì cộng dồn thì gom các giá trị của tầng vào một `vector<int> level`.',
          starter: `vector<int> levelSums(TreeNode* root) {
    vector<int> res;
    if (root == nullptr) return res;
    queue<TreeNode*> q;
    q.push(root);
    // Dùng lại khung bài Số nút mỗi tầng, thêm biến sum cho từng tầng
    return res;
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'levelSums(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '{3, 29, 22}' },
            { name: 'có số âm', expr: 'levelSums(makeTree({1, -2, 5, 4}))', expect: '{1, 3, 4}' },
            { name: 'cây 1 nút', expr: 'levelSums(makeTree({6}))', expect: '{6}' },
            { name: 'cây rỗng', expr: 'levelSums(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Dùng đúng khung bài Số nút mỗi tầng: `while` ngoài, `int sz = (int)q.size();`, `for` trong lặp `sz` lần.',
            'Khai báo `int sum = 0;` NGAY TRONG `while` (trước vòng `for`) để mỗi tầng bắt đầu lại từ 0, rồi `sum += u->val;` với từng nút lấy ra.',
            'Hết vòng `for` thì `res.push_back(sum);`.',
          ],
          solution: `vector<int> levelSums(TreeNode* root) {
    vector<int> res;
    if (root == nullptr) return res;
    queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        int sz = (int)q.size();
        int sum = 0;
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front();
            q.pop();
            sum += u->val;
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
        res.push_back(sum);
    }
    return res;
}
`,
        },
        {
          id: 'c07-l02-e1',
          difficulty: 'medium',
          level: 1,
          title: 'Duyệt cây theo tầng (Level Order Traversal)',
          prompt: 'Viết hàm `vector<vector<int>> levelOrder(TreeNode* root)` trả về giá trị các nút nhóm theo từng tầng từ trên xuống dưới, từ trái sang phải.',
          starter: `vector<vector<int>> levelOrder(TreeNode* root) {
    return {};
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'levelOrder(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '{{3}, {9, 20}, {15, 7}}' },
            { name: '1 nút', expr: 'levelOrder(makeTree({1}))', expect: '{{1}}' },
            { name: 'cây rỗng', expr: 'levelOrder(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Nếu !root trả về {}.',
            'Đẩy root vào queue<TreeNode*> q; trong while (!q.empty()), lưu sz = q.size().',
            'Tạo vector<int> level; lặp sz lần: pop u, đẩy u->val, nếu có left/right thì đẩy vào q.',
          ],
          solution: `vector<vector<int>> levelOrder(TreeNode* root) {
    vector<vector<int>> res;
    if (!root) return res;
    queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        vector<int> level;
        level.reserve(sz);
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front();
            q.pop();
            level.push_back(u->val);
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
        res.push_back(move(level));
    }
    return res;
}
`,
        },
        {
          id: 'c07-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Góc nhìn từ bên phải cây (Binary Tree Right Side View)',
          prompt: 'Đứng ở bên phải nhìn sang cây nhị phân `root`, hãy trả về giá trị các nút bạn nhìn thấy từ trên xuống dưới (nút ngoài cùng bên phải của mỗi tầng).\nViết hàm `vector<int> rightSideView(TreeNode* root)`.',
          starter: `vector<int> rightSideView(TreeNode* root) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'rightSideView(makeTree({1, 2, 3, nullopt, 5, nullopt, 4}))', expect: '{1, 3, 4}' },
            { name: 'nhánh trái sâu hơn nhánh phải', expr: 'rightSideView(makeTree({1, 2, 3, 4}))', expect: '{1, 3, 4}' },
            { name: 'cây rỗng', expr: 'rightSideView(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Dùng đúng vòng BFS theo tầng từ trái sang phải.',
            'Trong mỗi tầng kích thước sz, nút cuối cùng của tầng (khi i == sz - 1) chính là nút ngoài cùng bên phải!',
            'Đẩy u->val khi i == sz - 1 vào kết quả.',
          ],
          solution: `vector<int> rightSideView(TreeNode* root) {
    vector<int> res;
    if (!root) return res;
    queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front();
            q.pop();
            if (i == sz - 1) res.push_back(u->val);
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
    }
    return res;
}
`,
        },
        {
          id: 'c07-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Duyệt cây hình Zigzag (Zigzag Level Order)',
          prompt: 'Duyệt cây theo từng tầng: tầng 0 từ trái sang phải, tầng 1 từ phải sang trái, tầng 2 lại từ trái sang phải… luân phiên.\nViết hàm `vector<vector<int>> zigzagLevelOrder(TreeNode* root)`.',
          starter: `vector<vector<int>> zigzagLevelOrder(TreeNode* root) {
    return {};
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'zigzagLevelOrder(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '{{3}, {20, 9}, {15, 7}}' },
            { name: '1 nút', expr: 'zigzagLevelOrder(makeTree({1}))', expect: '{{1}}' },
            { name: 'cây rỗng', expr: 'zigzagLevelOrder(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Vẫn giữ nguyên thứ tự đẩy con trái rồi con phải vào queue để cấu trúc tầng không bị rối!',
            'Chỉ đổi vị trí ghi vào mảng tầng `vector<int> row(sz)`: nếu leftToRight thì ghi vào row[i], ngược lại ghi vào row[sz - 1 - i].',
            'Lật cờ leftToRight = !leftToRight sau mỗi tầng.',
          ],
          solution: `vector<vector<int>> zigzagLevelOrder(TreeNode* root) {
    vector<vector<int>> res;
    if (!root) return res;
    queue<TreeNode*> q;
    q.push(root);
    bool leftToRight = true;
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        vector<int> row(sz);
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front();
            q.pop();
            int pos = leftToRight ? i : (sz - 1 - i);
            row[pos] = u->val;
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
        res.push_back(move(row));
        leftToRight = !leftToRight;
    }
    return res;
}
`,
        },
        {
          id: 'c07-l02-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Độ sâu nhỏ nhất tới nút lá (Min Depth of Binary Tree)',
          prompt: 'Cho cây nhị phân `root`. Tìm số nút trên đường đi ngắn nhất từ `root` tới **nút lá gần nhất** (nút không có cả con trái lẫn con phải; cây rỗng trả `0`).\nViết hàm `int minDepthTree(TreeNode* root)`.',
          starter: `int minDepthTree(TreeNode* root) {
    return 0;
}
`,
          tests: [
            { name: 'cây cân bằng', expr: 'minDepthTree(makeTree({3, 9, 20, nullopt, nullopt, 15, 7}))', expect: '2' },
            { name: 'cây lệch hẳn 1 bên', expr: 'minDepthTree(makeTree({2, nullopt, 3, nullopt, 4, nullopt, 5}))', expect: '4' },
            { name: 'cây rỗng', expr: 'minDepthTree(nullptr)', expect: '0', hidden: true },
          ],
          hints: [
            'Dùng BFS theo tầng từ root (với depth bắt đầu bằng 1)!',
            'Lợi thế cực lớn của BFS: ngay khi pop ra nút lá đầu tiên (!u->left && !u->right), trả luôn depth hiện tại mà không cần duyệt nốt tầng sâu hơn.',
            'Nhớ nếu root == nullptr trả 0.',
          ],
          solution: `int minDepthTree(TreeNode* root) {
    if (!root) return 0;
    queue<TreeNode*> q;
    q.push(root);
    int depth = 1;
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front(); q.pop();
            if (!u->left && !u->right) return depth;
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
        depth++;
    }
    return depth;
}
`,
        },
        {
          id: 'c07-l02-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Giá trị lớn nhất trên từng tầng của cây',
          prompt: 'Cho cây nhị phân `root`. Hãy tìm giá trị **lớn nhất** trên mỗi tầng của cây (từ tầng gốc xuống tầng sâu nhất).\nViết hàm `vector<int> largestValuesPerRow(TreeNode* root)`.',
          starter: `vector<int> largestValuesPerRow(TreeNode* root) {
    return {};
}
`,
          tests: [
            { name: 'cây 3 tầng', expr: 'largestValuesPerRow(makeTree({1, 3, 2, 5, 3, nullopt, 9}))', expect: '{1, 3, 9}' },
            { name: 'cây có số âm', expr: 'largestValuesPerRow(makeTree({-10, -20, -3}))', expect: '{-10, -3}' },
            { name: 'cây rỗng', expr: 'largestValuesPerRow(nullptr)', expect: '{}', hidden: true },
          ],
          hints: [
            'Dùng BFS theo tầng với queue<TreeNode*> và int sz = q.size().',
            'Khởi tạo rowMax = INT_MIN cho mỗi tầng rồi cập nhật rowMax = max(rowMax, u->val).',
            'Đẩy rowMax vào res sau mỗi tầng.',
          ],
          solution: `vector<int> largestValuesPerRow(TreeNode* root) {
    vector<int> res;
    if (!root) return res;
    queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        int mx = INT_MIN;
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front(); q.pop();
            mx = max(mx, u->val);
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
        res.push_back(mx);
    }
    return res;
}
`,
        },
        {
          id: 'c07-l02-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Giá trị ngoài cùng bên trái ở tầng sâu nhất',
          prompt: 'Cho cây nhị phân không rỗng `root`. Tìm giá trị của nút nằm **ngoài cùng bên trái** ở **tầng sâu nhất** của cây.\nViết hàm `int findBottomLeftValue(TreeNode* root)`.',
          starter: `int findBottomLeftValue(TreeNode* root) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 2 tầng', expr: 'findBottomLeftValue(makeTree({2, 1, 3}))', expect: '1' },
            { name: 'nút sâu nhất nằm ở nhánh phải', expr: 'findBottomLeftValue(makeTree({1, 2, 3, 4, nullopt, 5, 6, nullopt, nullopt, 7}))', expect: '7' },
            { name: '1 nút', expr: 'findBottomLeftValue(makeTree({42}))', expect: '42', hidden: true },
          ],
          hints: [
            'Cách 1: BFS từng tầng, lưu lại phần tử đầu tiên (i == 0) của tầng hiện tại — kết thúc vòng lặp chính là đáp án!',
            'Cách 2 (cực gọn): BFS đẩy CON PHẢI trước rồi mới đẩy CON TRÁI — nút cuối cùng pop ra khỏi queue chính là nút trái nhất của tầng sâu nhất!',
            'Cả hai cách đều mất O(n).',
          ],
          solution: `int findBottomLeftValue(TreeNode* root) {
    queue<TreeNode*> q;
    q.push(root);
    int ans = root->val;
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        ans = q.front()->val;
        for (int i = 0; i < sz; ++i) {
            TreeNode* u = q.front(); q.pop();
            if (u->left) q.push(u->left);
            if (u->right) q.push(u->right);
        }
    }
    return ans;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong BFS duyệt theo tầng, nếu viết thẳng `for (int i = 0; i < q.size(); ++i)` thay vì lưu `int sz = q.size();` trước vòng `for`, điều gì xảy ra?',
          options: [
            '`q.size()` thay đổi liên tục khi `pop` và `push` các nút con, làm trộn lẫn các tầng vào nhau',
            'Không có gì khác, vẫn ra đúng từng tầng',
            'Bị lỗi biên dịch',
            'Chỉ duyệt được nút gốc',
          ],
          answer: 0,
          explain: 'Lưu `sz = q.size()` cố định chụp đúng số nút của tầng hiện tại trước khi các nút con ở tầng sau được thêm vào đuôi hàng đợi.',
        },
        {
          q: 'Trong `rightSideView`, vì sao chỉ đi theo nhánh `root->right` liên tiếp sẽ BỊ SAI?',
          options: [
            'Vì nhánh phải có thể kết thúc sớm ở tầng trên, còn nút bên phải nhất ở tầng sâu hơn lại nằm ở nhánh trái',
            'Vì nút bên phải luôn nhỏ hơn nút bên trái',
            'Vì mỗi nút chỉ có tối đa 1 con',
            'Vì BFS không tìm được nhánh phải',
          ],
          answer: 0,
          explain: 'Ví dụ cây `{1, 2, 3, 4}`: tầng 3 có nút `4` nằm ở nhánh trái nhưng khi nhìn từ bên phải vẫn thấy `4`!',
        },
        {
          q: 'Độ phức tạp không gian phụ xấu nhất của BFS trên cây nhị phân có n nút là bao nhiêu?',
          options: [
            'O(n) (tầng cuối cùng của cây đầy đủ có tới ≈ n/2 nút nằm trong `queue`)',
            'O(1)',
            'O(log n)',
            'O(n²)',
          ],
          answer: 0,
          explain: 'Hàng đợi chứa tối đa số nút trên một tầng rộng nhất, lên tới ⌈n/2⌉ = O(n) đối với cây nhị phân hoàn hảo.',
        },
      ],
    },

    // ---------------------------------------------------------------- 7.3
    {
      id: 'c07-l03',
      title: 'Cây tìm kiếm nhị phân (BST)',
      minutes: 25,
      prereq: ['c07-l01'],
      concepts: ['bst-invariant', 'inorder-sorted', 'validate-bst', 'bst-lca'],
      goals: [
        'Phân biệt điều kiện đúng của BST: **toàn bộ cây con trái** phải `< root->val`, **toàn bộ cây con phải** phải `> root->val` (dùng khoảng `(lo, hi)` kiểu `long long`)',
        'Khai thác tính chất vàng: **Duyệt Inorder (Trái → Gốc → Phải) của BST luôn cho dãy tăng dần chặt**',
      ],
      sections: [
        {
          type: 'text',
          md: '**Cây tìm kiếm nhị phân (BST)** có 2 tính chất phỏng vấn hỏi rất nhiều:\n1. Mọi nút ở cây con trái < u, mọi nút ở cây con phải > u → **truyền khoảng `(minVal, maxVal)`** khi kiểm chứng (dùng `LLONG_MIN`, `LLONG_MAX` vì giá trị nút có thể chạm `INT_MIN` / `INT_MAX`!).\n2. **Duyệt Inorder** đi qua các giá trị **tăng dần** → tìm phần tử nhỏ thứ `k` hay kiểm BST đều giải gọn với Inorder!',
        },
        {
          type: 'compare',
          leftLabel: 'Sai kinh điển khi kiểm BST',
          rightLabel: 'Đúng: truyền cận (lo, hi) long long',
          left: `bool ok(TreeNode* r) {
    if (!r) return true;
    // SAI! Cây {5, 4, 6, null, null, 3, 7}:
    // nút 3 < 6 nhưng lại < cả gốc 5 ở bên phải!
    if (r->left && r->left->val >= r->val) return false;
    if (r->right && r->right->val <= r->val) return false;
    return ok(r->left) && ok(r->right);
}`,
          right: `bool ok(TreeNode* r, long long lo, long long hi) {
    if (!r) return true;
    if (r->val <= lo || r->val >= hi) return false;
    return ok(r->left, lo, r->val) && ok(r->right, r->val, hi);
}`,
          note: 'Chỉ so với con trực tiếp sẽ bỏ lọt trường hợp cháu ở nhánh phải lại nhỏ hơn ông nội ở trên!',
        },
        {
          type: 'example',
          title: 'Duyệt Inorder BST để lấy dãy tăng dần',
          code: `#include <iostream>
using namespace std;

struct Node { int val; Node *left, *right; Node(int x, Node* l=nullptr, Node* r=nullptr): val(x), left(l), right(r) {} };
void inorder(Node* r) {
    if (!r) return;
    inorder(r->left);
    cout << r->val << " ";
    inorder(r->right);
}

int main() {
    Node n1(1), n3(3), n2(2, &n1, &n3), n6(6), root(4, &n2, &n6);
    inorder(&root);
    cout << '\\n';
    return 0;
}`,
          output: '1 2 3 4 6',
        },
      ],
      exercises: [
        {
          id: 'c07-l03-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Chèn giá trị mới vào BST',
          prompt: 'Cho gốc `root` của một BST và một giá trị mới `val` (chưa tồn tại trong cây). Chèn `val` vào đúng vị trí để cây vẫn là BST hợp lệ và trả về `root`.\nViết hàm `TreeNode* insertIntoBST(TreeNode* root, int val)`.',
          starter: `TreeNode* insertIntoBST(TreeNode* root, int val) {
    return root;
}
`,
          tests: [
            { name: 'chèn vào cây có sẵn', expr: 'insertIntoBST(makeTree({4, 2, 7, 1, 3}), 5)', expect: 'makeTree({4, 2, 7, 1, 3, 5})' },
            { name: 'chèn vào cây rỗng', expr: 'insertIntoBST(nullptr, 10)', expect: 'makeTree({10})' },
            { name: 'chèn giá trị nhỏ nhất', expr: 'insertIntoBST(makeTree({5, 3, 8}), 1)', expect: 'makeTree({5, 3, 8, 1})', hidden: true },
          ],
          hints: [
            'Nếu !root thì tạo và trả về new TreeNode(val).',
            'Nếu val < root->val thì root->left = insertIntoBST(root->left, val).',
            'Ngược lại root->right = insertIntoBST(root->right, val); cuối cùng trả về root.',
          ],
          solution: `TreeNode* insertIntoBST(TreeNode* root, int val) {
    if (!root) return new TreeNode(val);
    if (val < root->val) root->left = insertIntoBST(root->left, val);
    else root->right = insertIntoBST(root->right, val);
    return root;
}
`,
        },
        {
          id: 'c07-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Kiểm tra cây tìm kiếm nhị phân hợp lệ (Validate BST)',
          prompt: 'Viết hàm `bool isValidBST(TreeNode* root)` kiểm tra `root` có phải một BST hợp lệ hay không (nhánh trái **nhỏ hơn hẳn**, nhánh phải **lớn hơn hẳn**, giá trị nút có thể đạt `INT_MIN` hoặc `INT_MAX`).',
          starter: `bool isValidBST(TreeNode* root) {
    return false;
}
`,
          tests: [
            { name: 'BST hợp lệ', expr: 'isValidBST(makeTree({2, 1, 3}))', expect: 'true' },
            { name: 'sai so với tổ tiên', expr: 'isValidBST(makeTree({5, 4, 6, nullopt, nullopt, 3, 7}))', expect: 'false' },
            { name: 'trùng giá trị không hợp lệ', expr: 'isValidBST(makeTree({2, 2, 2}))', expect: 'false' },
            { name: 'chạm biên INT_MAX', expr: 'isValidBST(makeTree({2147483647}))', expect: 'true', hidden: true },
          ],
          hints: [
            'Dùng hàm đệ quy nhận thêm cận (long long lo, long long hi), ban đầu gọi với (LLONG_MIN, LLONG_MAX).',
            'Tại nút node: nếu node->val <= lo || node->val >= hi thì trả false.',
            'Đệ quy trái với (lo, node->val) và phải với (node->val, hi).',
          ],
          solution: `bool isValidBST(TreeNode* root) {
    auto dfs = [&](auto& self, TreeNode* node, long long lo, long long hi) -> bool {
        if (!node) return true;
        if (node->val <= lo || node->val >= hi) return false;
        return self(self, node->left, lo, node->val) && self(self, node->right, node->val, hi);
    };
    return dfs(dfs, root, LLONG_MIN, LLONG_MAX);
}
`,
        },
        {
          id: 'c07-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Phần tử nhỏ thứ k trong BST',
          prompt: 'Cho gốc BST `root` và số nguyên dương `k` (1 ≤ k ≤ n). Tìm giá trị của phần tử **nhỏ thứ `k`** trong BST.\nViết hàm `int kthSmallestBST(TreeNode* root, int k)`.',
          starter: `int kthSmallestBST(TreeNode* root, int k) {
    return 0;
}
`,
          tests: [
            { name: 'k = 1', expr: 'kthSmallestBST(makeTree({3, 1, 4, nullopt, 2}), 1)', expect: '1' },
            { name: 'k = 3', expr: 'kthSmallestBST(makeTree({5, 3, 6, 2, 4, nullopt, nullopt, 1}), 3)', expect: '3' },
            { name: 'k bằng số nút', expr: 'kthSmallestBST(makeTree({2, 1, 3}), 3)', expect: '3', hidden: true },
          ],
          hints: [
            'Duyệt Inorder (trái -> gốc -> phải) sẽ đi qua các giá trị từ nhỏ nhất tới lớn nhất.',
            'Dùng stack lặp hoặc đệ quy kèm biến đếm count: mỗi lần thăm gốc, giảm k--; khi k == 0 thì dừng ngay và trả về kết quả!',
            'Dùng stack lặp mất O(h + k) thời gian, dừng sớm ngay khi tìm thấy.',
          ],
          solution: `int kthSmallestBST(TreeNode* root, int k) {
    stack<TreeNode*> st;
    TreeNode* cur = root;
    while (cur || !st.empty()) {
        while (cur) {
            st.push(cur);
            cur = cur->left;
        }
        cur = st.top();
        st.pop();
        if (--k == 0) return cur->val;
        cur = cur->right;
    }
    return -1;
}
`,
        },
        {
          id: 'c07-l03-e4',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tổ tiên chung gần nhất (LCA) trong BST',
          prompt: 'Cho một BST có các giá trị phân biệt và hai giá trị `p`, `q` đều nằm trong cây. Tìm **giá trị** của nút tổ tiên chung gần nhất (Lowest Common Ancestor) của `p` và `q` (một nút có thể là tổ tiên của chính nó).\nViết hàm `int lowestCommonAncestorBST(TreeNode* root, int p, int q)` trong O(h) thời gian và O(1) bộ nhớ.',
          starter: `int lowestCommonAncestorBST(TreeNode* root, int p, int q) {
    return 0;
}
`,
          tests: [
            { name: 'rẽ hai nhánh', expr: 'lowestCommonAncestorBST(makeTree({6,2,8,0,4,7,9,nullopt,nullopt,3,5}), 2, 8)', expect: '6' },
            { name: 'một nút là tổ tiên nút kia', expr: 'lowestCommonAncestorBST(makeTree({6,2,8,0,4,7,9,nullopt,nullopt,3,5}), 2, 4)', expect: '2' },
            { name: 'cùng ở nhánh phải', expr: 'lowestCommonAncestorBST(makeTree({6,2,8,0,4,7,9}), 7, 9)', expect: '8', hidden: true },
          ],
          hints: [
            'Nhờ tính chất BST: nếu cả p và q đều nhỏ hơn root->val thì LCA chắc chắn nằm bên trái (root = root->left).',
            'Nếu cả p và q đều lớn hơn root->val thì LCA chắc chắn nằm bên phải (root = root->right).',
            'Ngược lại (một nhỏ một lớn hoặc một nút trùng root) thì chính root là điểm phân tách (LCA)!',
          ],
          solution: `int lowestCommonAncestorBST(TreeNode* root, int p, int q) {
    while (root) {
        if (p < root->val && q < root->val) root = root->left;
        else if (p > root->val && q > root->val) root = root->right;
        else return root->val;
    }
    return -1;
}
`,
        },
        {
          id: 'c07-l03-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Tìm kiếm giá trị trong BST và trả về độ sâu',
          prompt: 'Cho cây tìm kiếm nhị phân `root` và giá trị `val`. Dùng tính chất BST tìm nút có giá trị bằng `val` trong O(h) và trả về **độ sâu** của nút đó (`root` có độ sâu `0`; nếu không tìm thấy trả `-1`).\nViết hàm `int searchBstDepth(TreeNode* root, int val)`.',
          starter: `int searchBstDepth(TreeNode* root, int val) {
    return -1;
}
`,
          tests: [
            { name: 'tìm thấy ở độ sâu 1', expr: 'searchBstDepth(makeTree({4, 2, 7, 1, 3}), 2)', expect: '1' },
            { name: 'tìm ở gốc', expr: 'searchBstDepth(makeTree({4, 2, 7, 1, 3}), 4)', expect: '0' },
            { name: 'không tìm thấy', expr: 'searchBstDepth(makeTree({4, 2, 7, 1, 3}), 5)', expect: '-1', hidden: true },
          ],
          hints: [
            'Khởi tạo d = 0, chạy while (root != nullptr).',
            'Nếu root->val == val trả về d ngay.',
            'Nếu val < root->val đi sang trái, ngược lại đi sang phải, đồng thời tăng d++.',
          ],
          solution: `int searchBstDepth(TreeNode* root, int val) {
    int d = 0;
    while (root) {
        if (root->val == val) return d;
        root = (val < root->val) ? root->left : root->right;
        d++;
    }
    return -1;
}
`,
        },
        {
          id: 'c07-l03-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Tổng các nút BST nằm trong đoạn [low, high]',
          prompt: 'Cho cây BST `root` và hai số `low ≤ high`. Tính tổng giá trị của tất cả các nút nằm trong đoạn `[low, high]` (tận dụng cắt nhánh BST để không duyệt vào nhánh chắc chắn nằm ngoài đoạn).\nViết hàm `int rangeSumBST(TreeNode* root, int low, int high)`.',
          starter: `int rangeSumBST(TreeNode* root, int low, int high) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'rangeSumBST(makeTree({10, 5, 15, 3, 7, nullopt, 18}), 7, 15)', expect: '32' },
            { name: 'ví dụ 2', expr: 'rangeSumBST(makeTree({10, 5, 15, 3, 7, 13, 18, 1, nullopt, 6}), 6, 10)', expect: '23' },
            { name: 'không nút nào thuộc đoạn', expr: 'rangeSumBST(makeTree({10, 5, 15}), 20, 30)', expect: '0', hidden: true },
          ],
          hints: [
            'Nếu !root trả về 0.',
            'Nếu root->val < low: toàn bộ cây con trái đều < low nên CHỈ gọi đệ quy sang root->right!',
            'Nếu root->val > high: toàn bộ cây con phải đều > high nên CHỈ gọi sang root->left; ngược lại cộng root->val với cả 2 nhánh.',
          ],
          solution: `int rangeSumBST(TreeNode* root, int low, int high) {
    if (!root) return 0;
    if (root->val < low) return rangeSumBST(root->right, low, high);
    if (root->val > high) return rangeSumBST(root->left, low, high);
    return root->val + rangeSumBST(root->left, low, high) + rangeSumBST(root->right, low, high);
}
`,
        },
        {
          id: 'c07-l03-e7',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Xóa một nút có khóa key khỏi BST',
          prompt: 'Cho cây BST `root` (các giá trị phân biệt) và khóa `key`. Hãy xóa nút có giá trị bằng `key` khỏi BST nếu tồn tại, vẫn bảo toàn tính chất BST và trả về `root` mới.\nQuy ước để kết quả duy nhất: nếu nút bị xóa có **cả 2 con**, hãy thay giá trị của nó bằng **nút nhỏ nhất bên cây con phải (inorder successor)** rồi xóa nút kế nhiệm đó ở cây con phải.\nViết hàm `TreeNode* deleteNodeBST(TreeNode* root, int key)`.',
          starter: `TreeNode* deleteNodeBST(TreeNode* root, int key) {
    return root;
}
`,
          tests: [
            { name: 'xóa nút có đủ 2 con', expr: 'deleteNodeBST(makeTree({5, 3, 6, 2, 4, nullopt, 7}), 3)', expect: 'makeTree({5, 4, 6, 2, nullopt, nullopt, 7})' },
            { name: 'xóa gốc có đủ 2 con', expr: 'deleteNodeBST(makeTree({5, 3, 6, 2, 4, nullopt, 7}), 5)', expect: 'makeTree({6, 3, 7, 2, 4})' },
            { name: 'key không tồn tại', expr: 'deleteNodeBST(makeTree({5, 3, 6}), 9)', expect: 'makeTree({5, 3, 6})', hidden: true },
          ],
          hints: [
            'Tìm nút: nếu key < root->val gán root->left = deleteNodeBST(root->left, key); nếu key > root->val gán root->right = deleteNodeBST(root->right, key).',
            'Khi gặp root->val == key: nếu thiếu con trái trả root->right; nếu thiếu con phải trả root->left.',
            'Khi đủ 2 con: đi hết sang trái của root->right tìm succ, gán root->val = succ->val, rồi gọi root->right = deleteNodeBST(root->right, succ->val)!',
          ],
          solution: `TreeNode* deleteNodeBST(TreeNode* root, int key) {
    if (!root) return nullptr;
    if (key < root->val) {
        root->left = deleteNodeBST(root->left, key);
    } else if (key > root->val) {
        root->right = deleteNodeBST(root->right, key);
    } else {
        if (!root->left) return root->right;
        if (!root->right) return root->left;
        TreeNode* succ = root->right;
        while (succ->left) succ = succ->left;
        root->val = succ->val;
        root->right = deleteNodeBST(root->right, succ->val);
    }
    return root;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong `isValidBST`, tại sao dùng cận ban đầu là `LLONG_MIN` và `LLONG_MAX` thay vì `INT_MIN` và `INT_MAX`?',
          options: [
            'Vì nếu một nút gốc có giá trị đúng bằng `INT_MIN` hoặc `INT_MAX`, phép kiểm `<= lo || >= hi` bằng `int` sẽ từ chối nhầm cây hợp lệ',
            'Vì `TreeNode->val` có kiểu `long long`',
            'Để cây hỗ trợ nút `nullptr`',
            'Vì `INT_MIN` không có trong `<climits>`',
          ],
          answer: 0,
          explain: 'Nút chứa `2147483647` (`INT_MAX`) là hoàn toàn hợp lệ nếu đứng một mình hoặc làm biên hợp lệ, nên cần `long long` rộng hơn `int`.',
        },
        {
          q: 'Độ phức tạp thời gian của `lowestCommonAncestorBST` trên cây BST cân bằng có n nút là bao nhiêu?',
          options: ['O(log n)', 'O(1)', 'O(n log n)', 'O(n²)'],
          answer: 0,
          explain: 'Mỗi bước vòng `while` đi xuống một tầng và không bao giờ quay lui, nên tốn O(h) = O(log n) với cây cân bằng.',
        },
        {
          q: 'Khi duyệt cây BST theo thứ tự nào ta thu được dãy giá trị tăng dần?',
          options: ['Inorder (Trái → Gốc → Phải)', 'Preorder (Gốc → Trái → Phải)', 'Postorder (Trái → Phải → Gốc)', 'Level Order (BFS)'],
          answer: 0,
          explain: 'Do mọi phần tử trái < gốc < mọi phần tử phải, duyệt Inorder luôn cho dãy tăng dần.',
        },
      ],
    },

    // ---------------------------------------------------------------- 7.4
    {
      id: 'c07-l04',
      title: 'Heap & priority_queue (Min-Heap, Max-Heap, Top-K)',
      minutes: 25,
      prereq: ['c01-l02'],
      concepts: ['priority-queue', 'min-heap', 'kth-largest', 'k-way-merge'],
      goals: [
        'Phân biệt **Max-Heap mặc định** (`priority_queue<int>`) và **Min-Heap** (`priority_queue<int, vector<int>, greater<int>>`)',
        'Dùng **Min-Heap kích thước `k`** để tìm phần tử lớn thứ `k` (hoặc Top-K) chỉ với O(n log k) thời gian và O(k) bộ nhớ',
        'Gộp `k` dãy đã sắp xếp (K-way Merge) bằng Min-Heap',
      ],
      sections: [
        {
          type: 'text',
          md: '**`std::priority_queue<T>`** mặc định là **Max-Heap** (`top()` là phần tử lớn nhất, `push`/`pop` mất O(log n)).\nMuốn tạo **Min-Heap** (`top()` là nhỏ nhất), viết đủ 3 tham số template:\n`priority_queue<int, vector<int>, greater<int>> minPq;`\n\n**Mẹo Top-K cực chuẩn:** muốn giữ lại `k` phần tử **LỚN NHẤT**, hãy dùng **Min-Heap** kích thước `k` — mỗi khi `pq.size() > k`, `pq.pop()` sẽ đuổi đi thằng **nhỏ nhất**, để lại đúng `k` thằng lớn nhất trong heap và phần tử lớn thứ `k` chính là `pq.top()`!',
        },
        {
          type: 'example',
          title: 'Max-Heap và Min-Heap trong C++17',
          code: `#include <functional>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    priority_queue<int> maxPq;
    priority_queue<int, vector<int>, greater<int>> minPq;
    for (int x : {5, 1, 8, 3}) { maxPq.push(x); minPq.push(x); }
    cout << "Max top = " << maxPq.top() << ", Min top = " << minPq.top() << '\\n';
    return 0;
}`,
          output: 'Max top = 8, Min top = 1',
        },
      ],
      exercises: [
        {
          id: 'c07-l04-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Đập đá nặng nhất (Last Stone Weight)',
          prompt: 'Mỗi lượt lấy 2 viên đá nặng nhất y ≥ x đập vào nhau: nếu x == y cả hai vỡ; nếu y > x thì còn lại viên mới nặng y - x. Lặp lại cho tới khi còn tối đa 1 viên đá, trả về khối lượng viên cuối (hoặc `0` nếu vỡ hết).\nViết hàm `int lastStoneWeight(const vector<int>& stones)`.',
          starter: `int lastStoneWeight(const vector<int>& stones) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'lastStoneWeight({2, 7, 4, 1, 8, 1})', expect: '1' },
            { name: 'vỡ hết', expr: 'lastStoneWeight({5, 5})', expect: '0' },
            { name: '1 viên', expr: 'lastStoneWeight({9})', expect: '9', hidden: true },
          ],
          hints: [
            'Khởi tạo Max-Heap từ mảng: priority_queue<int> pq(stones.begin(), stones.end()); (dựng Heap mất O(n)!).',
            'Trong khi pq.size() > 1: lấy y = pq.top(); pq.pop(); lấy x = pq.top(); pq.pop();',
            'Nếu y > x thì đẩy y - x trở lại pq. Cuối cùng trả về pq.empty() ? 0 : pq.top().',
          ],
          solution: `int lastStoneWeight(const vector<int>& stones) {
    priority_queue<int> pq(stones.begin(), stones.end());
    while (pq.size() > 1) {
        int y = pq.top(); pq.pop();
        int x = pq.top(); pq.pop();
        if (y > x) pq.push(y - x);
    }
    return pq.empty() ? 0 : pq.top();
}
`,
        },
        {
          id: 'c07-l04-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Phần tử lớn thứ k trong mảng bằng Min-Heap',
          prompt: 'Cho mảng `nums` và số nguyên `k` (1 ≤ k ≤ n). Tìm phần tử **lớn thứ `k`** theo thứ tự sắp xếp (tính cả phần tử trùng nhau, không dùng `std::sort`).\nViết hàm `int findKthLargest(const vector<int>& nums, int k)` dùng Min-Heap kích thước `k` (O(n log k) thời gian, O(k) bộ nhớ).',
          starter: `int findKthLargest(const vector<int>& nums, int k) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'findKthLargest({3, 2, 1, 5, 6, 4}, 2)', expect: '5' },
            { name: 'có phần tử trùng', expr: 'findKthLargest({3, 2, 3, 1, 2, 4, 5, 5, 6}, 4)', expect: '4' },
            { name: 'k = 1', expr: 'findKthLargest({-1, 2, 0}, 1)', expect: '2', hidden: true },
          ],
          hints: [
            'Khai báo Min-Heap: priority_queue<int, vector<int>, greater<int>> pq;',
            'Với mỗi x trong nums: pq.push(x); nếu pq.size() > (size_t)k thì pq.pop();',
            'Sau vòng lặp, pq.top() là phần tử nhỏ nhất trong top k lớn nhất -> chính là phần tử lớn thứ k!',
          ],
          solution: `int findKthLargest(const vector<int>& nums, int k) {
    priority_queue<int, vector<int>, greater<int>> pq;
    for (int x : nums) {
        pq.push(x);
        if (static_cast<int>(pq.size()) > k) pq.pop();
    }
    return pq.top();
}
`,
        },
        {
          id: 'c07-l04-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Gộp K dãy đã sắp xếp (K-Way Merge)',
          prompt: 'Cho `lists` gồm `k` mảng đã sắp xếp tăng dần (có thể có mảng rỗng). Hãy gộp tất cả thành một mảng tăng dần duy nhất.\nViết hàm `vector<int> mergeKSortedArrays(const vector<vector<int>>& lists)` đạt O(N log k) với N là tổng số phần tử.',
          starter: `vector<int> mergeKSortedArrays(const vector<vector<int>>& lists) {
    return {};
}
`,
          tests: [
            { name: '3 mảng', expr: 'mergeKSortedArrays({{1, 4, 5}, {1, 3, 4}, {2, 6}})', expect: '{1, 1, 2, 3, 4, 4, 5, 6}' },
            { name: 'có mảng rỗng', expr: 'mergeKSortedArrays({{}, {5, 10}, {}})', expect: '{5, 10}' },
            { name: 'toàn rỗng', expr: 'mergeKSortedArrays({})', expect: '{}', hidden: true },
          ],
          hints: [
            'Dùng Min-Heap chứa tuple<int, int, int> (hoặc struct Item { int val, row, col; }) để lấy ra phần tử nhỏ nhất hiện tại.',
            'Ban đầu đẩy phần tử đầu tiên (col = 0) của mỗi mảng không rỗng vào Min-Heap.',
            'Mỗi lần lấy {val, r, c} nhỏ nhất ra đưa vào res; nếu c + 1 < lists[r].size() thì đẩy {lists[r][c + 1], r, c + 1} vào heap.',
          ],
          solution: `vector<int> mergeKSortedArrays(const vector<vector<int>>& lists) {
    using Node = tuple<int, int, int>; // (val, row, col)
    priority_queue<Node, vector<Node>, greater<Node>> pq;
    for (int r = 0; r < static_cast<int>(lists.size()); ++r) {
        if (!lists[r].empty()) pq.emplace(lists[r][0], r, 0);
    }
    vector<int> res;
    while (!pq.empty()) {
        auto [val, r, c] = pq.top();
        pq.pop();
        res.push_back(val);
        if (c + 1 < static_cast<int>(lists[r].size())) {
            pq.emplace(lists[r][c + 1], r, c + 1);
        }
    }
    return res;
}
`,
        },
        {
          id: 'c07-l04-e4',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'K điểm gần gốc tọa độ (0, 0) nhất',
          prompt: 'Cho danh sách các điểm 2D `points` (`{x, y}`) và số nguyên `k`. Tìm `k` điểm gần gốc `(0, 0)` nhất theo khoảng cách Euclid (bình phương khoảng cách x² + y², trả về theo thứ tự bất kỳ).\nViết hàm `vector<vector<int>> kClosestPoints(const vector<vector<int>>& points, int k)`.',
          starter: `vector<vector<int>> kClosestPoints(const vector<vector<int>>& points, int k) {
    return {};
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'kClosestPoints({{1, 3}, {-2, 2}}, 1)', expect: '{{-2, 2}}', compare: 'unordered-2d' },
            { name: 'ví dụ 2', expr: 'kClosestPoints({{3, 3}, {5, -1}, {-2, 4}}, 2)', expect: '{{3, 3}, {-2, 4}}', compare: 'unordered-2d' },
            { name: 'k bằng tất cả', expr: 'kClosestPoints({{0, 1}, {1, 0}}, 2)', expect: '{{0, 1}, {1, 0}}', compare: 'unordered-2d', hidden: true },
          ],
          hints: [
            'Muốn giữ k điểm NHỎ NHẤT (gần nhất) thì dùng Max-Heap kích thước k — khi vượt k sẽ pop điểm XA nhất ra!',
            'Lưu pair<long long, int> (distSq, idx) vào Max-Heap: distSq = 1LL * x * x + 1LL * y * y (không cần sqrt!).',
            'Sau vòng lặp, rút toàn bộ idx trong pq đưa points[idx] vào kết quả.',
          ],
          solution: `vector<vector<int>> kClosestPoints(const vector<vector<int>>& points, int k) {
    priority_queue<pair<long long, int>> pq;
    for (int i = 0; i < static_cast<int>(points.size()); ++i) {
        long long x = points[i][0], y = points[i][1];
        long long d = x * x + y * y;
        pq.emplace(d, i);
        if (static_cast<int>(pq.size()) > k) pq.pop();
    }
    vector<vector<int>> res;
    res.reserve(pq.size());
    while (!pq.empty()) {
        res.push_back(points[pq.top().second]);
        pq.pop();
    }
    return res;
}
`,
        },
        {
          id: 'c07-l04-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Tích lớn nhất của (nums[i] - 1) × (nums[j] - 1)',
          prompt: 'Cho mảng số nguyên dương `nums` (`≥ 2` phần tử). Chọn 2 chỉ số phân biệt `i, j` sao cho `(nums[i] - 1) × (nums[j] - 1)` đạt giá trị lớn nhất.\nViết hàm `int maxProductMinusOne(const vector<int>& nums)`.',
          starter: `int maxProductMinusOne(const vector<int>& nums) {
    return 0;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'maxProductMinusOne({3, 4, 5, 2})', expect: '12' },
            { name: 'có 2 số lớn bằng nhau', expr: 'maxProductMinusOne({1, 5, 4, 5})', expect: '16' },
            { name: '2 phần tử', expr: 'maxProductMinusOne({3, 7})', expect: '12', hidden: true },
          ],
          hints: [
            'Bài toán chỉ cần tìm 2 giá trị lớn nhất m1, m2 trong mảng!',
            'Có thể dùng Max-Heap priority_queue<int> hoặc theo dõi m1, m2 trong 1 vòng lặp O(n).',
            'Trả về (m1 - 1) * (m2 - 1).',
          ],
          solution: `int maxProductMinusOne(const vector<int>& nums) {
    priority_queue<int> pq(nums.begin(), nums.end());
    int a = pq.top(); pq.pop();
    int b = pq.top();
    return (a - 1) * (b - 1);
}
`,
        },
        {
          id: 'c07-l04-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Chi phí nhỏ nhất để nối các sợi dây (Min-Heap)',
          prompt: 'Có `n` sợi dây với độ dài cho trong `sticks`. Mỗi bước bạn chọn 2 sợi bất kỳ có độ dài `a` và `b` nối thành 1 sợi dài `a + b` và tốn chi phí `a + b`. Tính tổng chi phí **nhỏ nhất** để nối tất cả thành 1 sợi duy nhất.\nViết hàm `long long minCostConnectSticks(const vector<int>& sticks)` đạt O(n log n).',
          starter: `long long minCostConnectSticks(const vector<int>& sticks) {
    return 0;
}
`,
          tests: [
            { name: '3 sợi dây', expr: 'minCostConnectSticks({2, 4, 3})', expect: '14LL' },
            { name: '4 sợi dây', expr: 'minCostConnectSticks({1, 8, 3, 5})', expect: '30LL' },
            { name: '1 sợi dây không tốn phí', expr: 'minCostConnectSticks({5})', expect: '0LL', hidden: true },
          ],
          hints: [
            'Tham lam Huffman: ở mỗi bước luôn chọn 2 sợi NGẮN NHẤT hiện tại để nối!',
            'Đưa mọi độ dài vào Min-Heap priority_queue<long long, vector<long long>, greater<long long>> pq.',
            'Trong khi pq.size() > 1: lấy a, b ra, cộng cost = a + b vào ans và đẩy lại cost vào pq.',
          ],
          solution: `long long minCostConnectSticks(const vector<int>& sticks) {
    priority_queue<long long, vector<long long>, greater<long long>> pq(sticks.begin(), sticks.end());
    long long ans = 0;
    while (pq.size() > 1) {
        long long a = pq.top(); pq.pop();
        long long b = pq.top(); pq.pop();
        long long s = a + b;
        ans += s;
        pq.push(s);
    }
    return ans;
}
`,
        },
        {
          id: 'c07-l04-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Lập lịch tác vụ CPU có thời gian nghỉ n (Task Scheduler)',
          prompt: 'Cho danh sách các tác vụ chữ cái in hoa `tasks` và thời gian nghỉ `n ≥ 0`. Mỗi đơn vị thời gian CPU chạy được 1 tác vụ hoặc nghỉ (`idle`); hai tác vụ **giống loại** phải cách nhau ít nhất `n` đơn vị thời gian. Tìm tổng số đơn vị thời gian **ít nhất** để hoàn thành mọi tác vụ.\nViết hàm `int leastIntervalTasks(const vector<char>& tasks, int n)`.',
          starter: `int leastIntervalTasks(const vector<char>& tasks, int n) {
    return 0;
}
`,
          tests: [
            { name: 'có thời gian idle', expr: "leastIntervalTasks({'A','A','A','B','B','B'}, 2)", expect: '8' },
            { name: 'n = 0 không cần nghỉ', expr: "leastIntervalTasks({'A','A','A','B','B','B'}, 0)", expect: '6' },
            { name: 'nhiều loại chen kín không idle', expr: "leastIntervalTasks({'A','A','A','B','B','B','C','C','D','D'}, 2)", expect: '10', hidden: true },
          ],
          hints: [
            'Đếm tần suất 26 loại tác vụ; giả sử tần suất lớn nhất là maxF và có maxCnt loại cùng đạt maxF.',
            'Xếp (maxF - 1) khung độ dài (n + 1), cộng thêm maxCnt phần tử ở hàng cuối: frames = (maxF - 1) * (n + 1) + maxCnt.',
            'Nếu có nhiều loại khác lấp đầy cả phần thừa thì thời gian chính bằng tasks.size() -> trả max((int)tasks.size(), frames)!',
          ],
          solution: `int leastIntervalTasks(const vector<char>& tasks, int n) {
    array<int, 26> freq{};
    for (char c : tasks) freq[c - 'A']++;
    int maxF = *max_element(freq.begin(), freq.end());
    int maxCnt = 0;
    for (int f : freq) if (f == maxF) maxCnt++;
    int frames = (maxF - 1) * (n + 1) + maxCnt;
    return max(static_cast<int>(tasks.size()), frames);
}
`,
        },
        {
          id: 'c07-l04-e8',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Trung vị động nhân 2 trên luồng dữ liệu (Two Heaps)',
          prompt: 'Cho dãy số `nums`. Khi nhận lần lượt từng phần tử `nums[0..i]`, hãy tính **2 lần giá trị trung vị** tại thời điểm đó (sử dụng 2 Heap — `Max-Heap` giữ nửa nhỏ và `Min-Heap` giữ nửa lớn — nếu số phần tử lẻ thì trả `2 * số giữa`, nếu chẵn thì trả tổng hai số đứng giữa).\nViết hàm `vector<int> runningMedianDouble(const vector<int>& nums)` đạt O(n log n).',
          starter: `vector<int> runningMedianDouble(const vector<int>& nums) {
    return {};
}
`,
          tests: [
            { name: 'xen kẽ chẵn lẻ', expr: 'runningMedianDouble({1, 2, 3})', expect: '{2, 3, 4}' },
            { name: 'giảm dần có số âm', expr: 'runningMedianDouble({5, 15, 1, 3})', expect: '{10, 20, 10, 8}' },
            { name: '1 phần tử', expr: 'runningMedianDouble({7})', expect: '{14}', hidden: true },
          ],
          hints: [
            'Giữ Max-Heap lo (nửa nhỏ) và Min-Heap hi (nửa lớn) với bất biến: lo.size() == hi.size() hoặc lo.size() == hi.size() + 1.',
            'Khi thêm x: đẩy vào lo, rồi đẩy lo.top() sang hi, sau đó nếu hi.size() > lo.size() thì đẩy lại hi.top() về lo!',
            'Nhờ nhân 2 giá trị trung vị: nếu lo.size() > hi.size() trả 2 * lo.top(), ngược lại trả lo.top() + hi.top() (luôn nguyên!).',
          ],
          solution: `vector<int> runningMedianDouble(const vector<int>& nums) {
    priority_queue<int> lo;
    priority_queue<int, vector<int>, greater<int>> hi;
    vector<int> res;
    res.reserve(nums.size());
    for (int x : nums) {
        lo.push(x);
        hi.push(lo.top());
        lo.pop();
        if (hi.size() > lo.size()) {
            lo.push(hi.top());
            hi.pop();
        }
        res.push_back(lo.size() > hi.size() ? 2 * lo.top() : (lo.top() + hi.top()));
    }
    return res;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Tại sao để tìm **Top-K phần tử lớn nhất** ta lại dùng **Min-Heap** kích thước `k` thay vì Max-Heap?',
          options: [
            'Vì Min-Heap cho phép loại bỏ ngay phần tử nhỏ nhất không đạt chuẩn ở đỉnh `top()` trong O(log k), chỉ tốn O(k) bộ nhớ thay vì đẩy toàn bộ n phần tử vào Max-Heap',
            'Vì Max-Heap trong C++ không lưu được quá `k` phần tử',
            'Vì Min-Heap có `push()` chạy trong O(1)',
            'Do yêu cầu của STL',
          ],
          answer: 0,
          explain: 'Đuổi phần tử yếu nhất ở đỉnh Min-Heap giúp giữ kích thước heap đúng bằng `k`, giảm bộ nhớ từ O(n) xuống O(k) và thời gian xuống O(n log k).',
        },
        {
          q: 'Khởi tạo `priority_queue<int> pq(v.begin(), v.end());` từ một vector n phần tử tốn độ phức tạp bao nhiêu?',
          options: ['O(n) (nhờ thuật toán `std::make_heap` đi từ dưới lên)', 'O(n log n)', 'O(n²)', 'O(log n)'],
          answer: 0,
          explain: 'Dựng Heap từ một range có sẵn (heapify) chỉ tốn thời gian tuyến tính O(n), nhanh hơn gọi `push` từng phần tử (O(n log n)).',
        },
        {
          q: 'Trong `kClosestPoints`, vì sao so sánh x² + y² (`long long`) tốt hơn `sqrt(x*x + y*y)`?',
          options: [
            'Vì hàm căn bậc hai đơn điệu tăng trên số không âm nên thứ tự không đổi, lại tránh được sai số dấu phẩy động và tính nhanh hơn',
            'Vì `sqrt` không dùng được trong `priority_queue`',
            'Vì x² + y² luôn vừa kiểu `int`',
            'Không khác gì nhau',
          ],
          answer: 0,
          explain: 'Bình phương khoảng cách giữ nguyên thứ tự và cho số nguyên chính xác tuyệt đối (dùng `long long` để tránh tràn khi |x|, |y| ~ 10^5).',
        },
      ],
    },
  ],
  project: {
    id: 'c07-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 7: Dựng lại cây nhị phân từ Preorder & Inorder',
    prompt: 'Cho hai mảng số nguyên có các giá trị **đôi một phân biệt**: `preorder` (kết quả duyệt Tiền thứ tự) và `inorder` (kết quả duyệt Trung thứ tự) của cùng một cây nhị phân. Hãy dựng lại đúng cây nhị phân đó và trả về `TreeNode*`.\n\nVí dụ: `preorder = {3, 9, 20, 15, 7}`, `inorder = {9, 3, 15, 20, 7}` → cây `{3, 9, 20, nullopt, nullopt, 15, 7}`.\n\nViết hàm `TreeNode* buildTreePreIn(const vector<int>& preorder, const vector<int>& inorder)` đạt **O(n)** (dùng `unordered_map` tra vị trí trong `inorder` + biến con trỏ `preIdx`).',
    starter: `TreeNode* buildTreePreIn(const vector<int>& preorder, const vector<int>& inorder) {
    // Phần tử đầu của mỗi đoạn preorder chính là GỐC; tìm vị trí gốc đó trong inorder để chia 2 nhánh trái & phải!
    return nullptr;
}
`,
    tests: [
      { name: 'cây 3 tầng', expr: 'buildTreePreIn({3, 9, 20, 15, 7}, {9, 3, 15, 20, 7})', expect: 'makeTree({3, 9, 20, nullopt, nullopt, 15, 7})' },
      { name: '1 nút', expr: 'buildTreePreIn({-1}, {-1})', expect: 'makeTree({-1})' },
      { name: 'cây lệch phải', expr: 'buildTreePreIn({1, 2, 3}, {1, 2, 3})', expect: 'makeTree({1, nullopt, 2, nullopt, 3})' },
      { name: 'cây rỗng', expr: 'buildTreePreIn({}, {})', expect: 'nullptr', hidden: true },
    ],
    hints: [
      'Lưu vị trí mọi giá trị của inorder vào unordered_map<int, int> inPos để tra trong O(1).',
      'Giữ một chỉ số preIdx = 0 chạy từ đầu tới cuối preorder. Tại đoạn [inL, inR], nếu inL > inR trả nullptr.',
      'Lấy rootVal = preorder[preIdx++], tạo new TreeNode(rootVal), tìm mid = inPos[rootVal]. Nhớ dựng cây con TRÁI trước (inL..mid-1) rồi mới tới cây con PHẢI (mid+1..inR) để khớp thứ tự preorder!',
    ],
    solution: `TreeNode* buildTreePreIn(const vector<int>& preorder, const vector<int>& inorder) {
    if (preorder.empty() || preorder.size() != inorder.size()) return nullptr;
    unordered_map<int, int> inPos;
    inPos.reserve(inorder.size());
    for (int i = 0; i < static_cast<int>(inorder.size()); ++i) inPos[inorder[i]] = i;
    int preIdx = 0;
    auto build = [&](auto& self, int inL, int inR) -> TreeNode* {
        if (inL > inR) return nullptr;
        int rootVal = preorder[preIdx++];
        TreeNode* root = new TreeNode(rootVal);
        int mid = inPos[rootVal];
        root->left = self(self, inL, mid - 1);
        root->right = self(self, mid + 1, inR);
        return root;
    };
    return build(build, 0, static_cast<int>(inorder.size()) - 1);
}
`,
  },
};
