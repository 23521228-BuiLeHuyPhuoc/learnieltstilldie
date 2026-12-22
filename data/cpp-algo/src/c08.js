/* Xưởng Thuật toán C++ · Chương 8: Đồ thị: BFS, DFS, Topo Sort, DSU & Dijkstra. */
'use strict';

module.exports = {
  id: 'c08',
  part: 'algo',
  no: 8,
  title: 'Đồ thị: BFS, DFS, Topo Sort, DSU & Dijkstra',
  summary: 'Làm chủ đồ thị từ cơ bản đến thực chiến: danh sách kề, loang 4/8 hướng trên lưới, Multi-source BFS, Topo Sort Kahn, Union-Find tối ưu và Dijkstra.',
  lessons: [
    // ---------------------------------------------------------------- 8.1
    {
      id: 'c08-l01',
      title: 'Biểu diễn đồ thị, lưới 4 hướng & DFS/BFS',
      minutes: 25,
      prereq: ['c07-l02'],
      concepts: ['adjacency-list', 'grid-4-dirs', 'dfs-bfs-visited'],
      goals: [
        'Dựng danh sách kề `vector<vector<int>> adj(n)` từ danh sách cạnh `edges`',
        'Dùng mảng hướng `dx = {-1, 1, 0, 0}, dy = {0, 0, -1, 1}` cho lưới 2D và đánh dấu `visited` **ngay lúc đẩy vào `queue`**',
      ],
      sections: [
        {
          type: 'example',
          title: 'Ôn nhanh cú pháp: danh sách kề, visited, DFS đệ quy, BFS bằng queue, lưới 4 hướng',
          code: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

// DFS đệ quy: adj chỉ đọc (const &), visited phải có & để mọi lần gọi cùng sửa MỘT mảng
void dfs(int u, const vector<vector<int>>& adj, vector<bool>& visited) {
    visited[u] = true;                  // đánh dấu NGAY khi vào đỉnh
    cout << " " << u;
    for (int v : adj[u]) {
        if (!visited[v]) dfs(v, adj, visited);   // chỉ đi vào đỉnh chưa thăm
    }
}

int main() {
    // 1) Danh sách kề cho đồ thị VÔ HƯỚNG: mỗi cạnh {u, v} thêm cả u -> v và v -> u
    int n = 5;
    vector<vector<int>> edges = {{0, 1}, {0, 2}, {1, 3}, {2, 4}};
    vector<vector<int>> adj(n);         // n danh sách rỗng: adj[0] .. adj[n-1]
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    cout << "ke cua 0:";
    for (int v : adj[0]) cout << " " << v;
    cout << "\\n";

    // 2) DFS: đi sâu hết một nhánh rồi mới quay lại
    vector<bool> visited(n, false);
    cout << "DFS:";
    dfs(0, adj, visited);
    cout << "\\n";

    // 3) BFS: dùng queue, đánh dấu đã thăm NGAY LÚC PUSH (không đợi lúc pop)
    vector<bool> seen(n, false);
    queue<int> q;
    q.push(0);
    seen[0] = true;
    cout << "BFS:";
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        cout << " " << u;
        for (int v : adj[u]) {
            if (!seen[v]) {
                seen[v] = true;
                q.push(v);
            }
        }
    }
    cout << "\\n";

    // 4) Lưới: 4 hướng lên, xuống, trái, phải; kiểm còn trong lưới TRƯỚC khi đọc grid[nr][nc]
    vector<vector<int>> grid = {{1, 1, 0},
                                {0, 1, 0}};
    int m = (int)grid.size(), w = (int)grid[0].size();
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int r = 0, c = 1, land = 0;
    for (int d = 0; d < 4; ++d) {
        int nr = r + dr[d], nc = c + dc[d];
        if (nr >= 0 && nr < m && nc >= 0 && nc < w && grid[nr][nc] == 1) land++;
    }
    cout << "o (0,1) co " << land << " o dat ke\\n";
    return 0;
}`,
          output: 'ke cua 0: 1 2\nDFS: 0 1 3 2 4\nBFS: 0 1 2 3 4\no (0,1) co 2 o dat ke',
        },
        {
          type: 'tip',
          md: '**Đồ thị khác cây ở chỗ có thể đi vòng về đỉnh cũ**, nên DFS/BFS trên đồ thị luôn cần `visited` (trên cây thì không cần, vì từ cha chỉ đi xuống con). Hàm phụ nhận `const vector<vector<int>>& adj` (chỉ đọc) và `vector<bool>& visited` (có `&` để mọi lần gọi đệ quy cùng sửa một mảng). Mấy bài **Khởi động** ở đầu danh sách bài tập đi từ dựng danh sách kề, DFS, BFS tới loang trên lưới; làm xong là đủ cú pháp cho bài "Kiểm tra có đường đi" và "Đếm số hòn đảo".',
        },
        {
          type: 'text',
          md: 'Có 2 dạng đồ thị phổ biến nhất:\n1. **Danh sách cạnh trên `0..n-1`:** dựng `vector<vector<int>> adj(n);` (đồ thị vô hướng thêm cả 2 chiều `u -> v` và `v -> u`).\n2. **Lưới 2D `m x n`:** coi mỗi ô `(r, c)` là 1 đỉnh nối 4 hàng xóm qua `dr[4] = {-1, 1, 0, 0}`, `dc[4] = {0, 0, -1, 1}`.\n\n**Quy tắc sống còn khi dùng BFS:** PHẢI đánh dấu `visited[nx][ny] = true` (hoặc đổi `grid[nx][ny] = 0`) **ngay trước khi `q.push`**! Nếu đợi tới lúc `pop()` mới đánh dấu, cùng một ô có thể bị đẩy vào hàng đợi hàng chục lần gây Memory/Time Limit Exceeded!',
        },
        {
          type: 'example',
          title: 'BFS chuẩn trên danh sách kề',
          code: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    int n = 4;
    vector<vector<int>> edges = {{0, 1}, {1, 2}, {2, 3}};
    vector<vector<int>> adj(n);
    for (const auto& e : edges) { adj[e[0]].push_back(e[1]); adj[e[1]].push_back(e[0]); }
    vector<bool> vis(n, false);
    queue<int> q;
    q.push(0); vis[0] = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        cout << u << " ";
        for (int v : adj[u]) if (!vis[v]) { vis[v] = true; q.push(v); }
    }
    cout << '\\n';
    return 0;
}`,
          output: '0 1 2 3',
        },
      ],
      exercises: [
        // Khởi động (e8–e13): ôn danh sách kề, visited, DFS/BFS và loang lưới, làm trước bài Kiểm tra có đường đi.
        {
          id: 'c08-l01-e8',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 1: Dựng danh sách kề',
          prompt: 'Đồ thị vô hướng có `n` đỉnh `0..n-1`, mỗi cạnh `{u, v}` trong `edges` nối hai chiều. Viết hàm `vector<vector<int>> buildAdj(int n, const vector<vector<int>>& edges)` trả về danh sách kề: `adj[u]` chứa các đỉnh nối với `u`, **theo đúng thứ tự cạnh xuất hiện trong `edges`**.\nVí dụ `n = 3`, `edges = {{0, 1}, {0, 2}}` cho ra `{{1, 2}, {0}, {0}}`.',
          starter: `vector<vector<int>> buildAdj(int n, const vector<vector<int>>& edges) {
    vector<vector<int>> adj(n);   // n danh sách rỗng, mỗi đỉnh một danh sách
    // Với mỗi cạnh e: e[0] là u, e[1] là v. Thêm v vào adj[u] VÀ thêm u vào adj[v]
    return adj;
}
`,
          tests: [
            { name: 'ví dụ đề bài', expr: 'buildAdj(3, {{0, 1}, {0, 2}})', expect: '{{1, 2}, {0}, {0}}' },
            { name: 'đường thẳng 0-1-2-3', expr: 'buildAdj(4, {{0, 1}, {1, 2}, {2, 3}})', expect: '{{1}, {0, 2}, {1, 3}, {2}}' },
            { name: 'đỉnh 0 không có cạnh', expr: 'buildAdj(3, {{1, 2}})', expect: '{{}, {2}, {1}}' },
            { name: 'không có cạnh nào', expr: 'buildAdj(2, {})', expect: '{{}, {}}', hidden: true },
          ],
          hints: [
            '`vector<vector<int>> adj(n);` tạo sẵn `n` danh sách rỗng, đánh số `adj[0]` tới `adj[n-1]`.',
            'Duyệt cạnh: `for (const auto& e : edges)`, lấy `int u = e[0], v = e[1];`.',
            'Vô hướng nên thêm cả hai chiều: `adj[u].push_back(v); adj[v].push_back(u);`.',
          ],
          solution: `vector<vector<int>> buildAdj(int n, const vector<vector<int>>& edges) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        int u = e[0], v = e[1];
        adj[u].push_back(v);
        adj[v].push_back(u);
    }
    return adj;
}
`,
        },
        {
          id: 'c08-l01-e9',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 2: DFS đệ quy, in thứ tự thăm',
          prompt: 'Cho đồ thị vô hướng `n` đỉnh và `edges` (danh sách kề dựng như bài trước, giữ thứ tự cạnh). Chạy DFS đệ quy từ `start`: thăm `u`, rồi lần lượt đi vào từng hàng xóm CHƯA thăm theo thứ tự trong `adj[u]`. Trả về thứ tự các đỉnh được thăm.\nViết hàm `vector<int> dfsOrder(int n, const vector<vector<int>>& edges, int start)`. Code khởi đầu đã dựng sẵn `adj`, bạn chỉ viết hàm phụ `dfsVisit`.',
          starter: `void dfsVisit(int u, const vector<vector<int>>& adj, vector<bool>& visited, vector<int>& order) {
    // Đánh dấu u đã thăm, ghi u vào order,
    // rồi với mỗi v trong adj[u]: nếu chưa thăm thì gọi dfsVisit(v, ...)
}

vector<int> dfsOrder(int n, const vector<vector<int>>& edges, int start) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<bool> visited(n, false);
    vector<int> order;
    dfsVisit(start, adj, visited, order);
    return order;
}
`,
          tests: [
            { name: 'đồ thị dạng cây', expr: 'dfsOrder(5, {{0, 1}, {0, 2}, {1, 3}, {2, 4}}, 0)', expect: '{0, 1, 3, 2, 4}' },
            { name: 'có vòng 0-1-2-0', expr: 'dfsOrder(4, {{0, 1}, {1, 2}, {2, 0}, {2, 3}}, 0)', expect: '{0, 1, 2, 3}' },
            { name: 'chỉ thăm phần chứa start', expr: 'dfsOrder(5, {{0, 1}, {3, 4}}, 3)', expect: '{3, 4}' },
            { name: '1 đỉnh', expr: 'dfsOrder(1, {}, 0)', expect: '{0}', hidden: true },
          ],
          hints: [
            'Dòng đầu trong `dfsVisit`: `visited[u] = true; order.push_back(u);`.',
            'Rồi `for (int v : adj[u]) if (!visited[v]) dfsVisit(v, adj, visited, order);`. Thiếu kiểm `visited` thì đồ thị có vòng (0-1-2-0) sẽ đệ quy mãi tới tràn stack.',
            'Tham số `visited` và `order` phải có `&` để mọi lần gọi đệ quy cùng ghi vào một mảng.',
          ],
          solution: `void dfsVisit(int u, const vector<vector<int>>& adj, vector<bool>& visited, vector<int>& order) {
    visited[u] = true;
    order.push_back(u);
    for (int v : adj[u]) {
        if (!visited[v]) dfsVisit(v, adj, visited, order);
    }
}

vector<int> dfsOrder(int n, const vector<vector<int>>& edges, int start) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<bool> visited(n, false);
    vector<int> order;
    dfsVisit(start, adj, visited, order);
    return order;
}
`,
        },
        {
          id: 'c08-l01-e10',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 3: BFS, in thứ tự thăm',
          prompt: 'Cùng kiểu đồ thị như bài trước. Chạy BFS từ `start` bằng `queue<int>`: lấy đỉnh đầu hàng, rồi đẩy các hàng xóm CHƯA thăm theo thứ tự trong `adj[u]`. Trả về thứ tự các đỉnh được lấy ra khỏi hàng đợi.\nViết hàm `vector<int> bfsOrder(int n, const vector<vector<int>>& edges, int start)`. So với DFS: BFS thăm hết các đỉnh gần (cách 1 cạnh) rồi mới tới đỉnh xa hơn.',
          starter: `vector<int> bfsOrder(int n, const vector<vector<int>>& edges, int start) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<bool> visited(n, false);
    vector<int> order;
    queue<int> q;
    // Đẩy start vào q và đánh dấu visited[start] = true
    // while (!q.empty()): lấy u ra, ghi vào order, đẩy các hàng xóm chưa thăm (đánh dấu NGAY lúc đẩy)
    return order;
}
`,
          tests: [
            { name: 'cùng đồ thị bài DFS, thứ tự khác', expr: 'bfsOrder(5, {{0, 1}, {0, 2}, {1, 3}, {2, 4}}, 0)', expect: '{0, 1, 2, 3, 4}' },
            { name: 'hình vuông: đỉnh 3 không được lặp', expr: 'bfsOrder(4, {{0, 1}, {0, 2}, {1, 3}, {2, 3}}, 0)', expect: '{0, 1, 2, 3}' },
            { name: 'bắt đầu ở giữa đường thẳng', expr: 'bfsOrder(5, {{0, 1}, {1, 2}, {2, 3}, {3, 4}}, 2)', expect: '{2, 1, 3, 0, 4}' },
            { name: 'start không có cạnh', expr: 'bfsOrder(3, {{0, 1}}, 2)', expect: '{2}', hidden: true },
          ],
          hints: [
            'Mở đầu: `q.push(start); visited[start] = true;`.',
            'Trong `while (!q.empty())`: `int u = q.front(); q.pop(); order.push_back(u);` rồi duyệt `for (int v : adj[u])`.',
            'Gặp `v` chưa thăm thì `visited[v] = true; q.push(v);`. Đánh dấu ngay lúc đẩy: nếu đợi lúc lấy ra mới đánh dấu thì đỉnh 3 trong hình vuông bị đẩy vào hai lần.',
          ],
          solution: `vector<int> bfsOrder(int n, const vector<vector<int>>& edges, int start) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<bool> visited(n, false);
    vector<int> order;
    queue<int> q;
    q.push(start);
    visited[start] = true;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int v : adj[u]) {
            if (!visited[v]) {
                visited[v] = true;
                q.push(v);
            }
        }
    }
    return order;
}
`,
        },
        {
          id: 'c08-l01-e11',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 4: Đếm số đỉnh đi tới được',
          prompt: 'Cho đồ thị vô hướng `n` đỉnh và `edges`. Đếm xem từ `start` đi tới được bao nhiêu đỉnh (tính cả chính `start`).\nViết hàm `int countReachable(int n, const vector<vector<int>>& edges, int start)`. Lần này bạn tự dựng `adj` và tự chọn DFS hay BFS.\nBài "Kiểm tra có đường đi" phía sau hỏi đúng ý này: loang từ `source` xong, `destination` có được thăm không?',
          starter: `int countReachable(int n, const vector<vector<int>>& edges, int start) {
    // 1) Dựng adj (hai chiều)   2) visited(n, false)   3) DFS hoặc BFS từ start, đếm số đỉnh được thăm
    return 0;
}
`,
          tests: [
            { name: 'hai phần rời nhau', expr: 'countReachable(6, {{0, 1}, {0, 2}, {3, 5}, {5, 4}, {4, 3}}, 0)', expect: '3' },
            { name: 'start ở phần nhỏ', expr: 'countReachable(6, {{0, 1}, {1, 2}, {3, 4}}, 3)', expect: '2' },
            { name: 'đi tới hết', expr: 'countReachable(4, {{0, 1}, {1, 2}, {2, 3}}, 2)', expect: '4' },
            { name: 'không có cạnh', expr: 'countReachable(3, {}, 1)', expect: '1', hidden: true },
          ],
          hints: [
            'Dựng `adj` giống bài 1, tạo `vector<bool> visited(n, false);`.',
            'Chạy BFS từ `start` như bài 3; mỗi lần lấy một đỉnh ra khỏi hàng đợi thì `cnt++`.',
            'Bắt đầu `cnt = 0`; đỉnh `start` cũng được lấy ra khỏi hàng đợi nên đã được tính. Đồ thị không có cạnh thì kết quả là 1.',
          ],
          solution: `int countReachable(int n, const vector<vector<int>>& edges, int start) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<bool> visited(n, false);
    queue<int> q;
    q.push(start);
    visited[start] = true;
    int cnt = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        cnt++;
        for (int v : adj[u]) {
            if (!visited[v]) {
                visited[v] = true;
                q.push(v);
            }
        }
    }
    return cnt;
}
`,
        },
        {
          id: 'c08-l01-e12',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 5: Lưới, đếm ô đất kề 4 hướng',
          prompt: 'Cho lưới `grid` gồm `1` (đất) và `0` (nước), và một ô `(r, c)` nằm trong lưới. Đếm xem trong 4 ô kề (trên, dưới, trái, phải) có bao nhiêu ô là đất. Ô kề nằm ngoài lưới thì bỏ qua.\nViết hàm `int landNeighbors(const vector<vector<int>>& grid, int r, int c)`. Trên lưới, mỗi ô là một đỉnh và 4 ô kề chính là "hàng xóm" của nó.',
          starter: `int landNeighbors(const vector<vector<int>>& grid, int r, int c) {
    int m = (int)grid.size(), n = (int)grid[0].size();
    const int dr[4] = {-1, 1, 0, 0};   // lên, xuống, trái, phải
    const int dc[4] = {0, 0, -1, 1};
    int cnt = 0;
    // for d = 0..3: ô kề là (r + dr[d], c + dc[d]). Kiểm còn trong lưới rồi mới đọc grid
    return cnt;
}
`,
          tests: [
            { name: 'ô giữa dấu cộng', expr: 'landNeighbors({{0, 1, 0}, {1, 1, 1}, {0, 1, 0}}, 1, 1)', expect: '4' },
            { name: 'ô ở góc: 2 hướng ra ngoài lưới', expr: 'landNeighbors({{1, 1}, {1, 0}}, 0, 0)', expect: '2' },
            { name: 'lưới 1 hàng', expr: 'landNeighbors({{1, 0, 1}}, 0, 1)', expect: '2' },
            { name: 'ô ở cạnh dưới', expr: 'landNeighbors({{1, 1, 1}, {1, 0, 1}}, 1, 1)', expect: '3', hidden: true },
          ],
          hints: [
            'Ô kề thứ `d` có tọa độ `int nr = r + dr[d], nc = c + dc[d];`.',
            'Kiểm biên TRƯỚC: `nr >= 0 && nr < m && nc >= 0 && nc < n`. Đọc `grid[-1][...]` là truy cập ngoài mảng, có thể crash hoặc ra số rác.',
            'Gộp vào một `if`: `if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1) cnt++;`. C++ dừng `&&` ngay ở điều kiện sai đầu tiên nên không đọc ra ngoài lưới.',
          ],
          solution: `int landNeighbors(const vector<vector<int>>& grid, int r, int c) {
    int m = (int)grid.size(), n = (int)grid[0].size();
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int cnt = 0;
    for (int d = 0; d < 4; ++d) {
        int nr = r + dr[d], nc = c + dc[d];
        if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1) cnt++;
    }
    return cnt;
}
`,
        },
        {
          id: 'c08-l01-e13',
          difficulty: 'easy',
          level: 1,
          title: 'Khởi động 6: Lưới, loang DFS đếm số ô của một vùng',
          prompt: 'Cho lưới `grid` gồm `1` (đất) và `0` (nước). Một vùng đất là các ô `1` nối nhau theo 4 hướng. Đếm số ô của vùng đất chứa ô `(r, c)`. Nếu `(r, c)` là nước thì trả về `0`.\nViết hàm `int regionSize(vector<vector<int>> grid, int r, int c)`. Hàm nhận `grid` theo giá trị (một bản sao) nên được phép đổi ô đã thăm thành `0`: đó chính là `visited` của lưới.',
          starter: `int sinkLand(vector<vector<int>>& grid, int r, int c) {
    // 1) Ra ngoài lưới hoặc không phải đất (grid[r][c] != 1) thì trả 0
    // 2) Đánh dấu đã thăm: grid[r][c] = 0
    // 3) Trả 1 + sinkLand cho 4 ô kề
    return 0;
}

int regionSize(vector<vector<int>> grid, int r, int c) {
    return sinkLand(grid, r, c);
}
`,
          tests: [
            { name: 'vùng 3 ô', expr: 'regionSize({{1, 1, 0}, {0, 1, 0}, {0, 0, 1}}, 0, 0)', expect: '3' },
            { name: 'ô đất đứng riêng', expr: 'regionSize({{1, 1, 0}, {0, 1, 0}, {0, 0, 1}}, 2, 2)', expect: '1' },
            { name: 'vòng đất quanh ô nước', expr: 'regionSize({{1, 1, 1}, {1, 0, 1}, {1, 1, 1}}, 0, 0)', expect: '8' },
            { name: 'bắt đầu ở ô nước', expr: 'regionSize({{1, 0}, {0, 1}}, 0, 1)', expect: '0', hidden: true },
          ],
          hints: [
            'Điều kiện dừng ở dòng đầu: `if (r < 0 || r >= (int)grid.size() || c < 0 || c >= (int)grid[0].size() || grid[r][c] != 1) return 0;`.',
            'Đổi `grid[r][c] = 0;` TRƯỚC khi gọi đệ quy. Thiếu dòng này thì hai ô đất kề nhau gọi qua lại mãi.',
            '`return 1 + sinkLand(grid, r - 1, c) + sinkLand(grid, r + 1, c) + sinkLand(grid, r, c - 1) + sinkLand(grid, r, c + 1);`. Bài "Đếm số hòn đảo" chỉ thêm: duyệt mọi ô, gặp đất thì đếm +1 và gọi hàm loang này.',
          ],
          solution: `int sinkLand(vector<vector<int>>& grid, int r, int c) {
    if (r < 0 || r >= (int)grid.size() || c < 0 || c >= (int)grid[0].size() || grid[r][c] != 1) return 0;
    grid[r][c] = 0;
    return 1 + sinkLand(grid, r - 1, c) + sinkLand(grid, r + 1, c) + sinkLand(grid, r, c - 1) + sinkLand(grid, r, c + 1);
}

int regionSize(vector<vector<int>> grid, int r, int c) {
    return sinkLand(grid, r, c);
}
`,
        },
        {
          id: 'c08-l01-e1',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra có đường đi trong đồ thị vô hướng',
          prompt: 'Cho đồ thị vô hướng gồm `n` đỉnh (`0..n-1`) và danh sách cạnh `edges`. Kiểm tra xem có tồn tại đường đi từ `source` đến `destination` hay không.\nViết hàm `bool validPathGraph(int n, const vector<vector<int>>& edges, int source, int destination)`.',
          starter: `bool validPathGraph(int n, const vector<vector<int>>& edges, int source, int destination) {
    return false;
}
`,
          tests: [
            { name: 'có đường đi', expr: 'validPathGraph(3, {{0, 1}, {1, 2}, {2, 0}}, 0, 2)', expect: 'true' },
            { name: 'hai thành phần rời nhau', expr: 'validPathGraph(6, {{0, 1}, {0, 2}, {3, 5}, {5, 4}, {4, 3}}, 0, 5)', expect: 'false' },
            { name: 'source == destination', expr: 'validPathGraph(1, {}, 0, 0)', expect: 'true', hidden: true },
          ],
          hints: [
            'Nếu source == destination trả true ngay.',
            'Dựng vector<vector<int>> adj(n) với cả 2 chiều u <-> v.',
            'Chạy BFS từ source với vector<bool> vis(n, false): nếu gặp v == destination thì trả true.',
          ],
          solution: `bool validPathGraph(int n, const vector<vector<int>>& edges, int source, int destination) {
    if (source == destination) return true;
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<bool> vis(n, false);
    queue<int> q;
    q.push(source);
    vis[source] = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v : adj[u]) {
            if (v == destination) return true;
            if (!vis[v]) {
                vis[v] = true;
                q.push(v);
            }
        }
    }
    return false;
}
`,
        },
        {
          id: 'c08-l01-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Đếm số hòn đảo (Number of Islands)',
          prompt: 'Cho lưới 2D `grid` gồm `1` (đất liền) và `0` (nước). Một hòn đảo được tạo bởi các ô đất liền nối nhau theo 4 hướng (trên, dưới, trái, phải).\nViết hàm `int numIslands(vector<vector<int>> grid)` đếm tổng số hòn đảo.',
          starter: `int numIslands(vector<vector<int>> grid) {
    return 0;
}
`,
          tests: [
            { name: '1 đảo lớn', expr: 'numIslands({{1,1,1,1,0},{1,1,0,1,0},{1,1,0,0,0},{0,0,0,0,0}})', expect: '1' },
            { name: '3 đảo', expr: 'numIslands({{1,1,0,0,0},{1,1,0,0,0},{0,0,1,0,0},{0,0,0,1,1}})', expect: '3' },
            { name: 'toàn nước', expr: 'numIslands({{0,0},{0,0}})', expect: '0', hidden: true },
          ],
          hints: [
            'Duyệt mọi ô (r, c): nếu grid[r][c] == 1 thì tăng count++ và loang DFS/BFS đánh dấu toàn bộ đảo đó thành 0.',
            'Dùng 4 hướng dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1}.',
            'Nhớ kiểm biên 0 <= nr < m && 0 <= nc < n && grid[nr][nc] == 1 trước khi xử lý.',
          ],
          solution: `int numIslands(vector<vector<int>> grid) {
    if (grid.empty() || grid[0].empty()) return 0;
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int islands = 0;
    for (int r = 0; r < m; ++r) {
        for (int c = 0; c < n; ++c) {
            if (grid[r][c] != 1) continue;
            islands++;
            queue<pair<int, int>> q;
            q.emplace(r, c);
            grid[r][c] = 0;
            while (!q.empty()) {
                auto [cr, cc] = q.front(); q.pop();
                for (int d = 0; d < 4; ++d) {
                    int nr = cr + dr[d], nc = cc + dc[d];
                    if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1) {
                        grid[nr][nc] = 0;
                        q.emplace(nr, nc);
                    }
                }
            }
        }
    }
    return islands;
}
`,
        },
        {
          id: 'c08-l01-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Diện tích hòn đảo lớn nhất (Max Area of Island)',
          prompt: 'Cho lưới 2D `grid` gồm `1` (đất liền) và `0` (nước). Tìm **diện tích lớn nhất** (số ô `1` nhiều nhất) của một hòn đảo trên lưới. Nếu không có đảo nào, trả về `0`.\nViết hàm `int maxAreaOfIsland(vector<vector<int>> grid)`.',
          starter: `int maxAreaOfIsland(vector<vector<int>> grid) {
    return 0;
}
`,
          tests: [
            { name: 'nhiều đảo', expr: 'maxAreaOfIsland({{0,0,1,0,0},{0,0,0,0,0},{0,1,1,0,1},{0,1,0,0,1},{0,0,0,0,1}})', expect: '3' },
            { name: 'không có đảo', expr: 'maxAreaOfIsland({{0, 0, 0}})', expect: '0' },
            { name: 'cả bản đồ là đảo', expr: 'maxAreaOfIsland({{1, 1}, {1, 1}})', expect: '4', hidden: true },
          ],
          hints: [
            'Mỗi khi bắt đầu loang từ một ô grid[r][c] == 1, biến area đếm số ô được thăm thuộc cùng đảo đó.',
            'Hàm DFS trả về 1 + tổng area của 4 hướng (hoặc đếm khi pop trong BFS).',
            'Cập nhật best = max(best, area).',
          ],
          solution: `int maxAreaOfIsland(vector<vector<int>> grid) {
    if (grid.empty() || grid[0].empty()) return 0;
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    auto dfs = [&](auto& self, int r, int c) -> int {
        if (r < 0 || r >= m || c < 0 || c >= n || grid[r][c] != 1) return 0;
        grid[r][c] = 0;
        return 1 + self(self, r - 1, c) + self(self, r + 1, c) + self(self, r, c - 1) + self(self, r, c + 1);
    };
    int best = 0;
    for (int r = 0; r < m; ++r) {
        for (int c = 0; c < n; ++c) {
            if (grid[r][c] == 1) best = max(best, dfs(dfs, r, c));
        }
    }
    return best;
}
`,
        },
        {
          id: 'c08-l01-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Tô màu vùng liên thông (Flood Fill)',
          prompt: 'Cho ảnh `image` là lưới màu, tọa độ bắt đầu `(sr, sc)` và màu mới `color`. Hãy đổi màu ô `(sr, sc)` và toàn bộ các ô liên thông 4 hướng có **cùng màu ban đầu** với `(sr, sc)` sang `color`.\nViết hàm `vector<vector<int>> floodFill(vector<vector<int>> image, int sr, int sc, int color)`.',
          starter: `vector<vector<int>> floodFill(vector<vector<int>> image, int sr, int sc, int color) {
    return image;
}
`,
          tests: [
            { name: 'tô màu chuẩn', expr: 'floodFill({{1,1,1},{1,1,0},{1,0,1}}, 1, 1, 2)', expect: '{{2,2,2},{2,2,0},{2,0,1}}' },
            { name: 'màu mới trùng màu cũ', expr: 'floodFill({{0,0,0},{0,0,0}}, 0, 0, 0)', expect: '{{0,0,0},{0,0,0}}' },
            { name: 'chỉ đổi 1 ô', expr: 'floodFill({{0,1},{1,0}}, 0, 0, 9)', expect: '{{9,1},{1,0}}', hidden: true },
          ],
          hints: [
            'Lưu oldColor = image[sr][sc]. Nếu oldColor == color thì trả về image ngay để tránh lặp vô tận!',
            'Loang DFS hoặc BFS 4 hướng từ (sr, sc): đổi mọi ô có giá trị == oldColor thành color.',
            'Nhớ kiểm tra oldColor == color trước khi chạy DFS nếu không sẽ bị stack overflow!',
          ],
          solution: `vector<vector<int>> floodFill(vector<vector<int>> image, int sr, int sc, int color) {
    int oldColor = image[sr][sc];
    if (oldColor == color) return image;
    int m = static_cast<int>(image.size()), n = static_cast<int>(image[0].size());
    auto dfs = [&](auto& self, int r, int c) -> void {
        if (r < 0 || r >= m || c < 0 || c >= n || image[r][c] != oldColor) return;
        image[r][c] = color;
        self(self, r - 1, c);
        self(self, r + 1, c);
        self(self, r, c - 1);
        self(self, r, c + 1);
    };
    dfs(dfs, sr, sc);
    return image;
}
`,
        },
        {
          id: 'c08-l01-e5',
          difficulty: 'easy',
          level: 1,
          title: 'Tìm thẩm phán thị trấn (Find the Town Judge)',
          prompt: 'Có `n` người đánh số `1..n`. Cho danh sách `trust` trong đó `{a, b}` nghĩa là `a` tin tưởng `b`. Thẩm phán (nếu có) là người **không tin ai cả** (bậc ra = 0) và được **tất cả `n - 1` người khác tin tưởng** (bậc vào = n - 1). Tìm số hiệu thẩm phán hoặc trả `-1`.\nViết hàm `int findTownJudge(int n, const vector<vector<int>>& trust)` trong O(n + E).',
          starter: `int findTownJudge(int n, const vector<vector<int>>& trust) {
    return -1;
}
`,
          tests: [
            { name: 'có thẩm phán', expr: 'findTownJudge(3, {{1, 3}, {2, 3}})', expect: '3' },
            { name: 'mâu thuẫn không có thẩm phán', expr: 'findTownJudge(3, {{1, 3}, {2, 3}, {3, 1}})', expect: '-1' },
            { name: 'n = 1 và trust rỗng', expr: 'findTownJudge(1, {})', expect: '1', hidden: true },
          ],
          hints: [
            'Mỗi cặp {a, b} làm bậc hiệu score[a]-- (đi ra) và score[b]++ (đi vào)!',
            'Vì mỗi người chỉ tin tối đa mỗi người 1 lần, thẩm phán là người duy nhất có score[i] == n - 1.',
            'Duyệt i từ 1..n, nếu score[i] == n - 1 trả i; hết mảng trả -1.',
          ],
          solution: `int findTownJudge(int n, const vector<vector<int>>& trust) {
    vector<int> score(n + 1, 0);
    for (const auto& t : trust) {
        score[t[0]]--;
        score[t[1]]++;
    }
    for (int i = 1; i <= n; ++i) {
        if (score[i] == n - 1) return i;
    }
    return -1;
}
`,
        },
        {
          id: 'c08-l01-e6',
          difficulty: 'easy',
          level: 1,
          title: 'Tính chu vi hòn đảo trên lưới (Island Perimeter)',
          prompt: 'Cho lưới `grid` kích thước `m × n` (`1` là đất liền, `0` là nước) chứa đúng một hòn đảo. Mỗi ô đất có cạnh độ dài `1`. Hãy tính tổng chu vi của hòn đảo.\nViết hàm `int islandPerimeter(const vector<vector<int>>& grid)` trong O(m · n).',
          starter: `int islandPerimeter(const vector<vector<int>>& grid) {
    return 0;
}
`,
          tests: [
            { name: 'đảo hình chữ L/cộng', expr: 'islandPerimeter({{0,1,0,0},{1,1,1,0},{0,1,0,0},{1,1,0,0}})', expect: '16' },
            { name: '1 ô đất', expr: 'islandPerimeter({{1}})', expect: '4' },
            { name: '2 ô kề nhau', expr: 'islandPerimeter({{1, 1}})', expect: '6', hidden: true },
          ],
          hints: [
            'Mỗi ô đất ban đầu đóng góp 4 cạnh vào chu vi.',
            'Mỗi cạnh chung giữa 2 ô đất kề nhau làm mất 2 cạnh khỏi tổng chu vi!',
            'Duyệt toàn lưới: gặp ô 1 cộng +4; nếu có ô đất liền kề bên trên thì -2, nếu có bên trái thì -2.',
          ],
          solution: `int islandPerimeter(const vector<vector<int>>& grid) {
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    int perim = 0;
    for (int r = 0; r < m; ++r) {
        for (int c = 0; c < n; ++c) {
            if (grid[r][c] == 1) {
                perim += 4;
                if (r > 0 && grid[r - 1][c] == 1) perim -= 2;
                if (c > 0 && grid[r][c - 1] == 1) perim -= 2;
            }
        }
    }
    return perim;
}
`,
        },
        {
          id: 'c08-l01-e7',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Chìa khóa và các căn phòng (Keys and Rooms)',
          prompt: 'Có `n` căn phòng đánh số `0..n-1`. Chỉ phòng `0` đang mở khóa sẵn, các phòng khác bị khóa; `rooms[i]` chứa danh sách chìa khóa các phòng có trong phòng `i`. Kiểm tra xem bạn có thể ghé thăm **tất cả `n` căn phòng** hay không.\nViết hàm `bool canVisitAllRooms(const vector<vector<int>>& rooms)` đạt O(V + E).',
          starter: `bool canVisitAllRooms(const vector<vector<int>>& rooms) {
    return false;
}
`,
          tests: [
            { name: 'mở được toàn bộ', expr: 'canVisitAllRooms({{1}, {2}, {3}, {}})', expect: 'true' },
            { name: 'bị kẹt không tới phòng 2', expr: 'canVisitAllRooms({{1, 3}, {3, 0, 1}, {2}, {0}})', expect: 'false' },
            { name: '1 phòng duy nhất', expr: 'canVisitAllRooms({{}})', expect: 'true', hidden: true },
          ],
          hints: [
            'Xem mỗi phòng là một đỉnh, mỗi chìa khóa trong rooms[u] là một cạnh có hướng u -> v!',
            'Chạy DFS hoặc BFS bắt đầu từ phòng 0 với mảng visited(n, false) và biến count.',
            'Cuối cùng kiểm tra count == n.',
          ],
          solution: `bool canVisitAllRooms(const vector<vector<int>>& rooms) {
    int n = static_cast<int>(rooms.size());
    vector<bool> vis(n, false);
    queue<int> q;
    vis[0] = true;
    q.push(0);
    int seen = 0;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        seen++;
        for (int v : rooms[u]) {
            if (!vis[v]) {
                vis[v] = true;
                q.push(v);
            }
        }
    }
    return seen == n;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong BFS trên lưới/đồ thị, tại sao phải đánh dấu `visited[v] = true` ngay khi đẩy `v` vào `queue`, KHÔNG đợi tới lúc `pop()`?',
          options: [
            'Để tránh nhiều đỉnh kề cùng đẩy `v` vào hàng đợi nhiều lần gây nổ bộ nhớ và lặp thừa',
            'Vì sau khi `pop` không còn quyền sửa mảng `visited`',
            'Vì `queue::push` trả về `bool`',
            'Chỉ cần làm thế với đồ thị có hướng',
          ],
          answer: 0,
          explain: 'Nếu 4 đỉnh kề đều thấy `v` chưa được đánh dấu khi ở trong hàng đợi, `v` sẽ bị đẩy tới 4 lần — trên lưới 1000 × 1000 số phần tử trong queue phình theo hàm mũ!',
        },
        {
          q: 'Trong `floodFill`, nếu bỏ dòng `if (oldColor == color) return image;` thì lỗi gì có thể xảy ra?',
          options: [
            'Đệ quy vô hạn (Stack Overflow) vì mỗi ô tô xong lại khớp điều kiện màu `oldColor` của các ô lân cận',
            'Tô sai màu viền',
            'Chỉ chạy sai trên lưới 1x1',
            'Không biên dịch được',
          ],
          answer: 0,
          explain: 'Khi `oldColor == color`, ô đã tô lại giống y màu cũ nên hai ô kề nhau gọi đệ quy qua lại mãi không dừng.',
        },
        {
          q: 'Khi biểu diễn đồ thị thưa có V = 10^5 đỉnh và E = 2 × 10^5 cạnh, nên dùng cấu trúc nào?',
          options: [
            'Danh sách kề `vector<vector<int>> adj(V)` (O(V + E) bộ nhớ)',
            'Ma trận kề V × V (O(V²) bộ nhớ)',
            'Mảng 1 chiều lưu bậc các đỉnh',
            'Stack chứa mọi cạnh',
          ],
          answer: 0,
          explain: 'Ma trận kề 10^5 × 10^5 tốn hàng chục GB RAM, còn danh sách kề chỉ tốn O(V + E) vài MB.',
        },
      ],
    },

    // ---------------------------------------------------------------- 8.2
    {
      id: 'c08-l02',
      title: 'BFS đường đi ngắn nhất, Multi-source BFS & đồ thị 2 phía',
      minutes: 25,
      prereq: ['c08-l01'],
      concepts: ['shortest-path-bfs', 'multi-source-bfs', 'bipartite-2-coloring'],
      goals: [
        'Dùng BFS tìm đường đi ngắn nhất trên đồ thị không trọng số (độ dài cạnh = 1)',
        'Áp dụng **Multi-source BFS** (đẩy tất cả các nguồn ban đầu vào `queue` ngay từ tầng 0) cho bài toán lan truyền đồng thời',
        'Tô 2 màu (`0` / `1`) bằng BFS để kiểm tra đồ thị hai phía (không chứa chu trình độ dài lẻ)',
      ],
      sections: [
        {
          type: 'text',
          md: '- **Đường đi ngắn nhất không trọng số:** BFS mở rộng theo từng vòng tròn khoảng cách `1, 2, 3...`, nên lần đầu tiên chạm đích chính là đường đi **ngắn nhất** (DFS KHÔNG có tính chất này!).\n- **Multi-source BFS:** khi có nhiều điểm xuất phát lan truyền cùng lúc (như nhiều quả cam thối, nhiều đốm lửa cháy), chỉ cần **đẩy hết tất cả điểm nguồn vào `queue` ở bước 0** rồi chạy BFS theo từng tầng bình thường.\n- **Đồ thị hai phía (Bipartite):** chạy BFS trên mọi thành phần liên thông; mỗi đỉnh tô màu `0` hoặc `1`, hàng xóm phải khác màu (`1 - color[u]`). Nếu gặp cạnh nối 2 đỉnh cùng màu → không phải 2 phía (`false`)!',
        },
        {
          type: 'example',
          title: 'Multi-source BFS theo từng phút',
          code: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    vector<vector<int>> g = {{2, 1, 1}, {1, 1, 0}, {0, 1, 1}};
    int m = 3, n = 3, fresh = 0, mins = 0;
    queue<pair<int, int>> q;
    for (int r = 0; r < m; ++r)
        for (int c = 0; c < n; ++c) {
            if (g[r][c] == 2) q.emplace(r, c);
            else if (g[r][c] == 1) fresh++;
        }
    const int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    while (!q.empty() && fresh > 0) {
        int sz = (int)q.size();
        mins++;
        while (sz--) {
            auto [r, c] = q.front(); q.pop();
            for (int d = 0; d < 4; ++d) {
                int nr = r + dr[d], nc = c + dc[d];
                if (nr >= 0 && nr < m && nc >= 0 && nc < n && g[nr][nc] == 1) {
                    g[nr][nc] = 2; fresh--; q.emplace(nr, nc);
                }
            }
        }
    }
    cout << (fresh == 0 ? mins : -1) << '\\n';
    return 0;
}`,
          output: '4',
        },
      ],
      exercises: [
        {
          id: 'c08-l02-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Đường đi ngắn nhất trên ma trận nhị phân (8 hướng)',
          prompt: 'Cho ma trận vuông `n x n` gồm `0` (ô đi được) và `1` (chướng ngại vật). Tìm độ dài (**số ô đi qua**, kể cả đầu và cuối) đường đi ngắn nhất từ góc trên-trái `(0, 0)` đến góc dưới-phải `(n-1, n-1)`, được phép đi theo **8 hướng** (ngang, dọc, chéo). Nếu không đi được trả về `-1`.\nViết hàm `int shortestPathBinaryMatrix(vector<vector<int>> grid)`.',
          starter: `int shortestPathBinaryMatrix(vector<vector<int>> grid) {
    return -1;
}
`,
          tests: [
            { name: '2x2 đường chéo', expr: 'shortestPathBinaryMatrix({{0, 1}, {1, 0}})', expect: '2' },
            { name: '3x3 ví dụ 2', expr: 'shortestPathBinaryMatrix({{0, 0, 0}, {1, 1, 0}, {1, 1, 0}})', expect: '4' },
            { name: 'ô đầu bị chặn', expr: 'shortestPathBinaryMatrix({{1, 0}, {0, 0}})', expect: '-1', hidden: true },
          ],
          hints: [
            'Kiểm tra nếu grid[0][0] == 1 || grid[n - 1][n - 1] == 1 thì trả về -1 ngay! Nếu n == 1 thì trả 1.',
            'Chạy BFS với 8 hướng (dr, dc từ -1..1 trừ (0,0)); lưu {r, c, dist} hoặc duyệt theo từng tầng dist.',
            'Đánh dấu ô đã thăm bằng cách đổi grid[nr][nc] = 1 ngay lúc đẩy vào queue.',
          ],
          solution: `int shortestPathBinaryMatrix(vector<vector<int>> grid) {
    int n = static_cast<int>(grid.size());
    if (n == 0 || grid[0][0] == 1 || grid[n - 1][n - 1] == 1) return -1;
    if (n == 1) return 1;
    queue<pair<int, int>> q;
    q.emplace(0, 0);
    grid[0][0] = 1;
    int dist = 1;
    while (!q.empty()) {
        int sz = static_cast<int>(q.size());
        dist++;
        while (sz--) {
            auto [r, c] = q.front(); q.pop();
            for (int dr = -1; dr <= 1; ++dr) {
                for (int dc = -1; dc <= 1; ++dc) {
                    if (dr == 0 && dc == 0) continue;
                    int nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < n && nc >= 0 && nc < n && grid[nr][nc] == 0) {
                        if (nr == n - 1 && nc == n - 1) return dist;
                        grid[nr][nc] = 1;
                        q.emplace(nr, nc);
                    }
                }
            }
        }
    }
    return -1;
}
`,
        },
        {
          id: 'c08-l02-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Cam thối lan truyền (Rotting Oranges)',
          prompt: 'Cho lưới `m x n` gồm: `0` (ô trống), `1` (cam tươi), `2` (cam thối). Mỗi phút, mỗi quả cam tươi kề 4 hướng với một quả cam thối sẽ bị thối theo. Trả về **số phút tối thiểu** để không còn cam tươi nào (nếu có cam tươi không thể bị thối trả `-1`).\nViết hàm `int orangesRotting(vector<vector<int>> grid)` bằng Multi-source BFS.',
          starter: `int orangesRotting(vector<vector<int>> grid) {
    return -1;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'orangesRotting({{2, 1, 1}, {1, 1, 0}, {0, 1, 1}})', expect: '4' },
            { name: 'cam cô lập không thối được', expr: 'orangesRotting({{2, 1, 1}, {0, 1, 1}, {1, 0, 1}})', expect: '-1' },
            { name: 'không có cam tươi sẵn', expr: 'orangesRotting({{0, 2}})', expect: '0', hidden: true },
          ],
          hints: [
            'Đếm số cam tươi fresh và đẩy TẤT CẢ các ô có giá trị 2 vào queue ở bước 0.',
            'Điều kiện lặp rất hay: while (!q.empty() && fresh > 0) — dừng ngay khi hết cam tươi để không bị dư 1 phút!',
            'Cuối cùng trả về fresh == 0 ? mins : -1.',
          ],
          solution: `int orangesRotting(vector<vector<int>> grid) {
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    queue<pair<int, int>> q;
    int fresh = 0;
    for (int r = 0; r < m; ++r) {
        for (int c = 0; c < n; ++c) {
            if (grid[r][c] == 2) q.emplace(r, c);
            else if (grid[r][c] == 1) fresh++;
        }
    }
    const int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    int mins = 0;
    while (!q.empty() && fresh > 0) {
        int sz = static_cast<int>(q.size());
        mins++;
        while (sz--) {
            auto [r, c] = q.front(); q.pop();
            for (int d = 0; d < 4; ++d) {
                int nr = r + dr[d], nc = c + dc[d];
                if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1) {
                    grid[nr][nc] = 2;
                    fresh--;
                    q.emplace(nr, nc);
                }
            }
        }
    }
    return fresh == 0 ? mins : -1;
}
`,
        },
        {
          id: 'c08-l02-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Kiểm tra đồ thị hai phía (Is Graph Bipartite?)',
          prompt: 'Cho đồ thị vô hướng biểu diễn dưới dạng danh sách kề `graph` (có thể gồm nhiều thành phần liên thông rời nhau). Kiểm tra xem có thể tô màu các đỉnh bằng 2 màu sao cho không có hai đỉnh kề nào cùng màu hay không.\nViết hàm `bool isBipartite(const vector<vector<int>>& graph)`.',
          starter: `bool isBipartite(const vector<vector<int>>& graph) {
    return false;
}
`,
          tests: [
            { name: 'chu trình chẵn (hình vuông)', expr: 'isBipartite({{1, 3}, {0, 2}, {1, 3}, {0, 2}})', expect: 'true' },
            { name: 'có tam giác (chu trình lẻ)', expr: 'isBipartite({{1, 2, 3}, {0, 2}, {0, 1, 3}, {0, 2}})', expect: 'false' },
            { name: 'đồ thị rời 2 mảnh', expr: 'isBipartite({{1}, {0}, {3}, {2}})', expect: 'true', hidden: true },
          ],
          hints: [
            'Tạo vector<int> color(n, -1) (chưa tô = -1, hai màu = 0 và 1).',
            'Vì đồ thị có thể không liên thông, phải chạy vòng for (int i = 0; i < n; ++i): nếu color[i] == -1 thì khởi tạo color[i] = 0 và BFS từ i.',
            'Khi duyệt cạnh u -> v: nếu color[v] == -1 thì gán color[v] = 1 - color[u] và push; nếu color[v] == color[u] thì trả false ngay!',
          ],
          solution: `bool isBipartite(const vector<vector<int>>& graph) {
    int n = static_cast<int>(graph.size());
    vector<int> color(n, -1);
    for (int start = 0; start < n; ++start) {
        if (color[start] != -1) continue;
        queue<int> q;
        q.push(start);
        color[start] = 0;
        while (!q.empty()) {
            int u = q.front(); q.pop();
            for (int v : graph[u]) {
                if (color[v] == -1) {
                    color[v] = 1 - color[u];
                    q.push(v);
                } else if (color[v] == color[u]) {
                    return false;
                }
            }
        }
    }
    return true;
}
`,
        },
        {
          id: 'c08-l02-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Khoảng cách ngắn nhất trên đồ thị không trọng số bằng BFS',
          prompt: 'Cho đồ thị **vô hướng không trọng số** gồm `n` đỉnh (`0..n-1`), danh sách cạnh `edges` và đỉnh xuất phát `src`. Trả về mảng `dist` kích thước `n` trong đó `dist[i]` là số cạnh ít nhất để đi từ `src` tới `i` (nếu không tới được thì ghi `-1`).\nViết hàm `vector<int> bfsShortestDist(int n, const vector<vector<int>>& edges, int src)` đạt O(V + E).',
          starter: `vector<int> bfsShortestDist(int n, const vector<vector<int>>& edges, int src) {
    return {};
}
`,
          tests: [
            { name: 'đồ thị có đỉnh cô lập', expr: 'bfsShortestDist(5, {{0, 1}, {0, 2}, {1, 3}}, 0)', expect: '{0, 1, 1, 2, -1}' },
            { name: 'có chu trình', expr: 'bfsShortestDist(4, {{0, 1}, {1, 2}, {2, 3}, {0, 3}}, 0)', expect: '{0, 1, 2, 1}' },
            { name: '1 đỉnh', expr: 'bfsShortestDist(1, {}, 0)', expect: '{0}', hidden: true },
          ],
          hints: [
            'Dựng danh sách kề adj(n) từ edges (nhớ thêm cả 2 chiều u <-> v).',
            'Khởi tạo vector<int> dist(n, -1); dist[src] = 0; q.push(src);',
            'Mỗi lần pop u, duyệt v kề u: nếu dist[v] == -1 thì gán dist[v] = dist[u] + 1 và đẩy v vào q.',
          ],
          solution: `vector<int> bfsShortestDist(int n, const vector<vector<int>>& edges, int src) {
    vector<vector<int>> adj(n);
    for (const auto& e : edges) {
        adj[e[0]].push_back(e[1]);
        adj[e[1]].push_back(e[0]);
    }
    vector<int> dist(n, -1);
    queue<int> q;
    dist[src] = 0;
    q.push(src);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v : adj[u]) {
            if (dist[v] == -1) {
                dist[v] = dist[u] + 1;
                q.push(v);
            }
        }
    }
    return dist;
}
`,
        },
        {
          id: 'c08-l02-e5',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Khoảng cách tới ô 0 gần nhất (01 Matrix — Multi-source BFS)',
          prompt: 'Cho ma trận nhị phân `mat` kích thước `m × n` gồm `0` và `1` (bảo đảm có ít nhất một ô `0`). Với mỗi ô `(r, c)`, tính khoảng cách Manhattan ngắn nhất (đi 4 hướng) từ nó tới ô có giá trị `0` gần nhất.\nViết hàm `vector<vector<int>> updateMatrix01(const vector<vector<int>>& mat)` đạt O(m · n).',
          starter: `vector<vector<int>> updateMatrix01(const vector<vector<int>>& mat) {
    return {};
}
`,
          tests: [
            { name: 'ma trận 3x3', expr: 'updateMatrix01({{0, 0, 0}, {0, 1, 0}, {1, 1, 1}})', expect: '{{0, 0, 0}, {0, 1, 0}, {1, 2, 1}}' },
            { name: 'toàn 0 trừ 1 ô', expr: 'updateMatrix01({{0, 1}, {1, 1}})', expect: '{{0, 1}, {1, 2}}' },
            { name: '1 ô 0 duy nhất', expr: 'updateMatrix01({{0}})', expect: '{{0}}', hidden: true },
          ],
          hints: [
            'Áp dụng Multi-source BFS từ TẤT CẢ các ô 0 cùng lúc!',
            'Khởi tạo dist(m, vector<int>(n, -1)); với mọi ô mat[r][c] == 0: dist[r][c] = 0 và đẩy {r, c} vào queue.',
            'Loang 4 hướng: nếu ô kề (nr, nc) có dist == -1 thì dist[nr][nc] = dist[r][c] + 1 và push vào queue.',
          ],
          solution: `vector<vector<int>> updateMatrix01(const vector<vector<int>>& mat) {
    int m = static_cast<int>(mat.size()), n = static_cast<int>(mat[0].size());
    vector<vector<int>> dist(m, vector<int>(n, -1));
    queue<pair<int, int>> q;
    for (int r = 0; r < m; ++r) {
        for (int c = 0; c < n; ++c) {
            if (mat[r][c] == 0) {
                dist[r][c] = 0;
                q.emplace(r, c);
            }
        }
    }
    const int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    while (!q.empty()) {
        auto [r, c] = q.front(); q.pop();
        for (int k = 0; k < 4; ++k) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr >= 0 && nr < m && nc >= 0 && nc < n && dist[nr][nc] == -1) {
                dist[nr][nc] = dist[r][c] + 1;
                q.emplace(nr, nc);
            }
        }
    }
    return dist;
}
`,
        },
        {
          id: 'c08-l02-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Đếm số hòn đảo kín (Number of Closed Islands)',
          prompt: 'Cho lưới `grid` kích thước `m × n` trong đó **`0` là đất** và **`1` là nước**. Một hòn đảo (`0` liên thông 4 hướng) là **đảo kín** nếu nó được bao bọc hoàn toàn bởi nước `1` ở cả 4 phía (tức **không có ô đất nào nằm trên viền biên** của ma trận). Đếm số đảo kín.\nViết hàm `int countClosedIslands(vector<vector<int>> grid)`.',
          starter: `int countClosedIslands(vector<vector<int>> grid) {
    return 0;
}
`,
          tests: [
            { name: '2 đảo kín giữa nước', expr: 'countClosedIslands({{1,1,1,1,1,1,1,0},{1,0,0,0,0,1,1,0},{1,0,1,0,1,1,1,0},{1,0,0,0,0,1,0,1},{1,1,1,1,1,1,1,0}})', expect: '2' },
            { name: 'đảo chạm biên không tính', expr: 'countClosedIslands({{0,0,1,0,0},{0,1,0,1,0},{0,1,1,1,0}})', expect: '1' },
            { name: 'chỉ toàn nước 1', expr: 'countClosedIslands({{1,1},{1,1}})', expect: '0', hidden: true },
          ],
          hints: [
            'Mọi ô đất (0) nối với biên đều KHÔNG phải đảo kín -> trước tiên hãy dùng DFS/BFS nhấn chìm (đổi thành 1) toàn bộ đất bắt đầu từ 4 viền!',
            'Sau bước dọn biên, mọi ô 0 còn lại nằm hoàn toàn bên trong chắc chắn là đảo kín.',
            'Duyệt toàn lưới, mỗi lần gặp 0 thì tăng biến đếm rồi DFS nhấn chìm hòn đảo đó thành 1.',
          ],
          solution: `int countClosedIslands(vector<vector<int>> grid) {
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    auto flood = [&](auto& self, int r, int c) -> void {
        if (r < 0 || r >= m || c < 0 || c >= n || grid[r][c] != 0) return;
        grid[r][c] = 1;
        self(self, r - 1, c);
        self(self, r + 1, c);
        self(self, r, c - 1);
        self(self, r, c + 1);
    };
    for (int r = 0; r < m; ++r) {
        if (grid[r][0] == 0) flood(flood, r, 0);
        if (grid[r][n - 1] == 0) flood(flood, r, n - 1);
    }
    for (int c = 0; c < n; ++c) {
        if (grid[0][c] == 0) flood(flood, 0, c);
        if (grid[m - 1][c] == 0) flood(flood, m - 1, c);
    }
    int ans = 0;
    for (int r = 1; r < m - 1; ++r) {
        for (int c = 1; c < n - 1; ++c) {
            if (grid[r][c] == 0) {
                ans++;
                flood(flood, r, c);
            }
        }
    }
    return ans;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Vì sao trong *Rotting Oranges* phải đẩy tất cả các quả cam thối (`2`) vào `queue` cùng lúc trước khi vòng `while` bắt đầu, thay vì chạy BFS riêng từ từng quả?',
          options: [
            'Vì các quả cam thối lan truyền ĐỒNG THỜI; chạy Multi-source BFS cùng lúc mất O(m · n) và ra đúng thời điểm ngắn nhất tới mọi quả cam tươi',
            'Vì chạy riêng sẽ bị sai thứ tự hàng và cột',
            'Vì không được dùng vòng `for` ngoài `queue`',
            'Để tiết kiệm 1 biến đếm `mins`',
          ],
          answer: 0,
          explain: 'Multi-source BFS xem mọi nguồn như cùng ở tầng 0, giúp mỗi ô cam tươi nhận thời gian ngắn nhất tới nguồn gần nhất trong 1 lượt duy nhất.',
        },
        {
          q: 'Một đồ thị vô hướng là đồ thị hai phía (Bipartite) khi và chỉ khi nào?',
          options: [
            'Đồ thị không chứa chu trình độ dài lẻ nào',
            'Đồ thị phải liên thông',
            'Mọi đỉnh đều có bậc chẵn',
            'Đồ thị không có chu trình nào cả',
          ],
          answer: 0,
          explain: 'Chu trình độ dài chẵn tô xen kẽ 2 màu được bình thường; chỉ chu trình độ dài lẻ (như tam giác 3 cạnh) mới đụng 2 đỉnh cùng màu.',
        },
        {
          q: 'Khi chạy `isBipartite`, vì sao cần vòng `for (int i = 0; i < n; ++i)` gọi BFS từ mọi đỉnh chưa tô màu thay vì chỉ BFS từ đỉnh `0`?',
          options: [
            'Vì đồ thị có thể có nhiều thành phần liên thông rời nhau; đỉnh `0` có thể không tới được hết các đỉnh khác',
            'Để đổi màu lại nhiều lần cho chắc chắn',
            'Vì đỉnh `0` có thể bị cô lập nên không cần kiểm tra',
            'Để tăng độ phức tạp lên O(n²)',
          ],
          answer: 0,
          explain: 'Nếu thành phần thứ 2 có chu trình tam giác mà đứng tách rời đỉnh `0`, chỉ BFS từ `0` sẽ bỏ sót và kết luận nhầm `true`!',
        },
      ],
    },

    // ---------------------------------------------------------------- 8.3
    {
      id: 'c08-l03',
      title: 'Topo Sort (Kahn), phát hiện chu trình & Union-Find (DSU)',
      minutes: 25,
      prereq: ['c08-l01'],
      concepts: ['topological-sort', 'kahn-indegree', 'union-find-dsu', 'path-compression'],
      goals: [
        'Cài thuật toán **Kahn (BFS bậc vào `indegree == 0`)** cho Topo Sort và phát hiện chu trình trên đồ thị có hướng (DAG)',
        'Cài **Union-Find (Disjoint Set Union)** với cả hai tối ưu: **nén đường (`find`)** và **gộp theo kích thước/hạng (`unite`)** đạt O(α(n)) ≈ O(1)',
      ],
      sections: [
        {
          type: 'text',
          md: '- **Topo Sort (Thuật toán Kahn):** trên đồ thị có hướng các điều kiện tiên quyết (`b -> a` nghĩa là học `b` trước `a`), tính `indegree[v]`. Đưa mọi đỉnh có `indegree == 0` vào `queue`. Khi lấy `u` ra, giảm `indegree` của các đỉnh kề `v`; khi `indegree[v] == 0` thì đẩy `v` vào `queue`. Nếu cuối cùng số đỉnh đã xử lý `< n` thì **có chu trình**!\n- **DSU (Union-Find):** quản lý các nhóm rời nhau trên đồ thị vô hướng với 2 phép `find(x)` (có nén đường `parent[x] = find(parent[x])`) và `unite(a, b)` (trả `false` nếu `a, b` đã chung nhóm → phát hiện chu trình ngay!).',
        },
        {
          type: 'example',
          title: 'Mẫu DSU ngắn gọn, chuẩn phỏng vấn',
          code: `#include <iostream>
#include <numeric>
#include <vector>
using namespace std;

struct DSU {
    vector<int> p, sz;
    DSU(int n) : p(n), sz(n, 1) { iota(p.begin(), p.end(), 0); }
    int find(int x) { return p[x] == x ? x : (p[x] = find(p[x])); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (sz[a] < sz[b]) swap(a, b);
        p[b] = a; sz[a] += sz[b];
        return true;
    }
};

int main() {
    DSU dsu(4);
    dsu.unite(0, 1); dsu.unite(1, 2);
    cout << (dsu.find(0) == dsu.find(2) ? "cung nhom" : "khac nhom") << '\\n';
    return 0;
}`,
          output: 'cung nhom',
        },
      ],
      exercises: [
        {
          id: 'c08-l03-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Kiểm tra hoàn thành các môn học (Course Schedule)',
          prompt: 'Có `numCourses` môn học đánh số từ `0` đến `numCourses - 1`. Mỗi phần tử `[a, b]` trong `prerequisites` nghĩa là bạn phải học xong môn `b` trước khi học môn `a`.\nTrả về `true` nếu có thể học hết tất cả các môn (không có vòng phụ thuộc).\nViết hàm `bool canFinishCourses(int numCourses, const vector<vector<int>>& prerequisites)`.',
          starter: `bool canFinishCourses(int numCourses, const vector<vector<int>>& prerequisites) {
    return false;
}
`,
          tests: [
            { name: 'hợp lệ', expr: 'canFinishCourses(2, {{1, 0}})', expect: 'true' },
            { name: 'vòng phụ thuộc 0 <-> 1', expr: 'canFinishCourses(2, {{1, 0}, {0, 1}})', expect: 'false' },
            { name: 'chuỗi nhiều môn', expr: 'canFinishCourses(4, {{1, 0}, {2, 1}, {3, 2}})', expect: 'true', hidden: true },
          ],
          hints: [
            'Với cặp [a, b], cạnh có hướng là b -> a (indegree[a] tăng 1).',
            'Đẩy mọi môn có indegree[i] == 0 vào queue.',
            'BFS kiểu Kahn: đếm số môn đã mở taken; sau vòng lặp trả về taken == numCourses.',
          ],
          solution: `bool canFinishCourses(int numCourses, const vector<vector<int>>& prerequisites) {
    vector<vector<int>> adj(numCourses);
    vector<int> indeg(numCourses, 0);
    for (const auto& p : prerequisites) {
        adj[p[1]].push_back(p[0]);
        indeg[p[0]]++;
    }
    queue<int> q;
    for (int i = 0; i < numCourses; ++i) {
        if (indeg[i] == 0) q.push(i);
    }
    int taken = 0;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        taken++;
        for (int v : adj[u]) {
            if (--indeg[v] == 0) q.push(v);
        }
    }
    return taken == numCourses;
}
`,
        },
        {
          id: 'c08-l03-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Tìm thứ tự học môn (Course Schedule II)',
          prompt: 'Tương tự bài trên, trả về một mảng thứ tự học hợp lệ gồm đủ `numCourses` môn học (nếu có nhiều thứ tự hợp lệ, ưu tiên lấy môn có **chỉ số nhỏ trước** hoặc thứ tự Kahn chuẩn); nếu có chu trình không thể học hết thì trả về mảng rỗng `{}`.\nViết hàm `vector<int> findOrderCourses(int numCourses, const vector<vector<int>>& prerequisites)`.',
          starter: `vector<int> findOrderCourses(int numCourses, const vector<vector<int>>& prerequisites) {
    return {};
}
`,
          tests: [
            { name: '2 môn', expr: 'findOrderCourses(2, {{1, 0}})', expect: '{0, 1}' },
            { name: 'chuỗi 4 môn', expr: 'findOrderCourses(4, {{1, 0}, {2, 0}, {3, 1}, {3, 2}})', expect: '{0, 1, 2, 3}' },
            { name: 'có chu trình', expr: 'findOrderCourses(2, {{0, 1}, {1, 0}})', expect: '{}', hidden: true },
          ],
          hints: [
            'Dùng đúng thuật toán Kahn như bài trên, nhưng thay vì chỉ đếm taken thì lưu các đỉnh pop ra vào vector<int> order.',
            'Nếu dùng priority_queue Min-Heap (hoặc queue chuẩn từ 0..n-1): test ở đây hợp chuẩn với cả queue thông thường và Min-Heap!',
            'Nếu order.size() == numCourses trả về order, ngược lại trả về {}.',
          ],
          solution: `vector<int> findOrderCourses(int numCourses, const vector<vector<int>>& prerequisites) {
    vector<vector<int>> adj(numCourses);
    vector<int> indeg(numCourses, 0);
    for (const auto& p : prerequisites) {
        adj[p[1]].push_back(p[0]);
        indeg[p[0]]++;
    }
    queue<int> q;
    for (int i = 0; i < numCourses; ++i) {
        if (indeg[i] == 0) q.push(i);
    }
    vector<int> order;
    order.reserve(numCourses);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        order.push_back(u);
        for (int v : adj[u]) {
            if (--indeg[v] == 0) q.push(v);
        }
    }
    if (static_cast<int>(order.size()) != numCourses) return {};
    return order;
}
`,
        },
        {
          id: 'c08-l03-e3',
          difficulty: 'medium',
          level: 2,
          title: 'Đếm số thành phần liên thông bằng Union-Find',
          prompt: 'Cho `n` đỉnh (`0..n-1`) và danh sách các cạnh vô hướng `edges`. Đếm số thành phần liên thông trong đồ thị bằng cấu trúc **Union-Find (DSU)**.\nViết hàm `int countComponentsDSU(int n, const vector<vector<int>>& edges)`.',
          starter: `int countComponentsDSU(int n, const vector<vector<int>>& edges) {
    return 0;
}
`,
          tests: [
            { name: '2 cụm', expr: 'countComponentsDSU(5, {{0, 1}, {1, 2}, {3, 4}})', expect: '2' },
            { name: '1 cụm', expr: 'countComponentsDSU(5, {{0, 1}, {1, 2}, {2, 3}, {3, 4}})', expect: '1' },
            { name: 'không có cạnh nào', expr: 'countComponentsDSU(4, {})', expect: '4', hidden: true },
          ],
          hints: [
            'Khởi tạo DSU với n thành phần liên thông độc lập (components = n).',
            'Mỗi lần unite(e[0], e[1]) thành công (hai đỉnh trước đó khác gốc) thì giảm components--.',
            'Dùng nén đường p[x] = find(p[x]) và gộp theo kích thước để đạt thời gian gần O(1) mỗi cạnh.',
          ],
          solution: `int countComponentsDSU(int n, const vector<vector<int>>& edges) {
    vector<int> p(n), sz(n, 1);
    iota(p.begin(), p.end(), 0);
    auto find = [&](auto& self, int x) -> int {
        return p[x] == x ? x : (p[x] = self(self, p[x]));
    };
    int comps = n;
    for (const auto& e : edges) {
        int a = find(find, e[0]), b = find(find, e[1]);
        if (a != b) {
            if (sz[a] < sz[b]) swap(a, b);
            p[b] = a;
            sz[a] += sz[b];
            comps--;
        }
    }
    return comps;
}
`,
        },
        {
          id: 'c08-l03-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Kiểm tra hai đỉnh có đường đi bằng Union-Find (DSU)',
          prompt: 'Cho `n` đỉnh (`0..n-1`), danh sách cạnh vô hướng `edges`, và danh sách truy vấn `queries` gồm `{u, v}`. Với mỗi truy vấn trả về `true` nếu `u` và `v` nằm trong cùng một thành phần liên thông, ngược lại `false`.\nViết hàm `vector<bool> sameComponentQueries(int n, const vector<vector<int>>& edges, const vector<pair<int, int>>& queries)`.',
          starter: `vector<bool> sameComponentQueries(int n, const vector<vector<int>>& edges, const vector<pair<int, int>>& queries) {
    return {};
}
`,
          tests: [
            { name: 'nhiều truy vấn cùng và khác nhóm', expr: 'sameComponentQueries(5, {{0, 1}, {1, 2}, {3, 4}}, {{0, 2}, {0, 3}, {3, 4}, {2, 2}})', expect: '{true, false, true, true}' },
            { name: 'hai thành phần tách biệt', expr: 'sameComponentQueries(4, {{0, 1}, {2, 3}}, {{0, 2}, {0, 1}, {2, 3}})', expect: '{false, true, true}' },
            { name: 'chưa có cạnh nào', expr: 'sameComponentQueries(3, {}, {{0, 1}, {1, 1}})', expect: '{false, true}', hidden: true },
          ],
          hints: [
            'Khởi tạo DSU p(n) với iota(p.begin(), p.end(), 0) và path compression.',
            'Hợp nhất lần lượt từng cạnh trong edges.',
            'Với mỗi truy vấn {u, v}, kiểm tra find(u) == find(v).',
          ],
          solution: `vector<bool> sameComponentQueries(int n, const vector<vector<int>>& edges, const vector<pair<int, int>>& queries) {
    vector<int> p(n);
    iota(p.begin(), p.end(), 0);
    auto find = [&](auto& self, int x) -> int {
        return p[x] == x ? x : (p[x] = self(self, p[x]));
    };
    for (const auto& e : edges) {
        int a = find(find, e[0]), b = find(find, e[1]);
        if (a != b) p[b] = a;
    }
    vector<bool> ans;
    ans.reserve(queries.size());
    for (const auto& [u, v] : queries) {
        ans.push_back(find(find, u) == find(find, v));
    }
    return ans;
}
`,
        },
        {
          id: 'c08-l03-e5',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Tìm cạnh dư thừa tạo chu trình (Redundant Connection)',
          prompt: 'Cho đồ thị vô hướng ban đầu là một cây có `n` đỉnh (`1..n`), sau đó thêm vào đúng **1 cạnh dư thừa**. Cho danh sách `edges` (gồm `n` cạnh `{u, v}`). Hãy tìm cạnh mà khi xóa đi sẽ trả đồ thị về thành cây (nếu có nhiều cạnh thỏa mãn, trả về cạnh **xuất hiện sau cùng** trong `edges`).\nViết hàm `vector<int> findRedundantConnection(const vector<vector<int>>& edges)` bằng DSU.',
          starter: `vector<int> findRedundantConnection(const vector<vector<int>>& edges) {
    return {};
}
`,
          tests: [
            { name: 'tam giác 3 cạnh', expr: 'findRedundantConnection({{1, 2}, {1, 3}, {2, 3}})', expect: '{2, 3}' },
            { name: 'cạnh cuối tạo chu trình', expr: 'findRedundantConnection({{1, 2}, {2, 3}, {3, 4}, {1, 4}, {1, 5}})', expect: '{1, 4}' },
            { name: 'chu trình ở cuối', expr: 'findRedundantConnection({{1, 2}, {2, 3}, {1, 3}})', expect: '{1, 3}', hidden: true },
          ],
          hints: [
            'Duyệt từng cạnh {u, v} từ đầu tới cuối và lần lượt gộp bằng DSU (kích thước n + 1 cho đỉnh 1..n).',
            'Cạnh đầu tiên mà find(u) == find(v) chính là cạnh khép kín chu trình (và chắc chắn cũng là cạnh muộn nhất thuộc chu trình đó)!',
            'Trả về {u, v} ngay tại cạnh đó.',
          ],
          solution: `vector<int> findRedundantConnection(const vector<vector<int>>& edges) {
    int n = static_cast<int>(edges.size());
    vector<int> p(n + 1);
    iota(p.begin(), p.end(), 0);
    auto find = [&](auto& self, int x) -> int {
        return p[x] == x ? x : (p[x] = self(self, p[x]));
    };
    for (const auto& e : edges) {
        int a = find(find, e[0]), b = find(find, e[1]);
        if (a == b) return e;
        p[b] = a;
    }
    return {};
}
`,
        },
        {
          id: 'c08-l03-e6',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Số dây cáp tối thiểu cần dời để nối thông mạng (Make Network Connected)',
          prompt: 'Có `n` máy tính (`0..n-1`) và các sợi cáp nối `connections`. Bạn được rút một sợi cáp thừa bất kỳ giữa hai máy đã thông gián tiếp nhau để cắm nối sang hai máy khác. Tìm **số lần chuyển cáp ít nhất** để tất cả `n` máy tính liên thông thành 1 mạng (hoặc `-1` nếu tổng số cáp ít hơn `n - 1`).\nViết hàm `int makeNetworkConnected(int n, const vector<vector<int>>& connections)` bằng DSU.',
          starter: `int makeNetworkConnected(int n, const vector<vector<int>>& connections) {
    return -1;
}
`,
          tests: [
            { name: '4 máy đủ cáp dư', expr: 'makeNetworkConnected(4, {{0, 1}, {0, 2}, {1, 2}})', expect: '1' },
            { name: '6 máy nối 2 cụm', expr: 'makeNetworkConnected(6, {{0, 1}, {0, 2}, {0, 3}, {1, 2}, {1, 3}})', expect: '2' },
            { name: 'thiếu cáp', expr: 'makeNetworkConnected(6, {{0, 1}, {0, 2}, {0, 3}, {1, 2}})', expect: '-1', hidden: true },
          ],
          hints: [
            'Để nối thông n đỉnh cần tối thiểu (n - 1) cạnh — nếu connections.size() < n - 1 thì chắc chắn bất khả thi (-1)!',
            'Ngược lại khi đủ cạnh, đếm số thành phần liên thông comps hiện tại bằng DSU.',
            'Muốn gộp comps cụm thành 1 cụm thì chỉ cần đúng (comps - 1) sợi cáp dời sang!',
          ],
          solution: `int makeNetworkConnected(int n, const vector<vector<int>>& connections) {
    if (static_cast<int>(connections.size()) < n - 1) return -1;
    vector<int> p(n);
    iota(p.begin(), p.end(), 0);
    auto find = [&](auto& self, int x) -> int {
        return p[x] == x ? x : (p[x] = self(self, p[x]));
    };
    int comps = n;
    for (const auto& c : connections) {
        int a = find(find, c[0]), b = find(find, c[1]);
        if (a != b) { p[b] = a; comps--; }
    }
    return comps - 1;
}
`,
        },
      ],
      quiz: [
        {
          q: 'Trong thuật toán Kahn (Topo Sort), làm sao nhận biết đồ thị có hướng chứa chu trình?',
          options: [
            'Khi hàng đợi rỗng mà tổng số đỉnh đã lấy ra vẫn nhỏ hơn `n` (còn các đỉnh trong chu trình có `indegree > 0` không bao giờ về `0`)',
            'Khi có hai đỉnh cùng có `indegree == 0`',
            'Khi một đỉnh có `indegree >= 2`',
            'Khi đồ thị có cạnh ngược chiều',
          ],
          answer: 0,
          explain: 'Mọi đỉnh nằm trên chu trình đều phụ thuộc lẫn nhau nên `indegree` của chúng không bao giờ giảm xuống `0` để vào `queue`.',
        },
        {
          q: 'Hàm `std::iota(p.begin(), p.end(), 0)` trong `<numeric>` làm gì khi khởi tạo DSU?',
          options: [
            'Điền tuần tự các giá trị `0, 1, 2, ..., n - 1` vào mảng `p` (mỗi đỉnh ban đầu tự làm cha của chính nó)',
            'Điền toàn số `0`',
            'Sắp xếp mảng `p`',
            'Tính tổng mảng `p`',
          ],
          answer: 0,
          explain: '`std::iota` gán phần tử đầu bằng giá trị khởi điểm rồi tăng dần `++val` cho các phần tử sau.',
        },
        {
          q: 'Cặp tối ưu nào giúp mỗi thao tác `find` và `unite` trong DSU có độ phức tạp khấu hao O(α(n)) (thực tế như O(1))?',
          options: [
            'Nén đường (Path Compression) kết hợp Gộp theo kích thước/hạng (Union by Size/Rank)',
            'Chỉ dùng vòng `while` không nén đường',
            'Lưu danh sách kề song song với DSU',
            'Sắp xếp lại mảng cạnh trước khi gộp',
          ],
          answer: 0,
          explain: 'Cả hai kỹ thuật cùng lúc giữ chiều cao cây DSU cực phẳng (α(n) ≤ 4 với mọi n thực tế).',
        },
      ],
    },

    // ---------------------------------------------------------------- 8.4
    {
      id: 'c08-l04',
      title: 'Thuật toán Dijkstra tìm đường đi ngắn nhất có trọng số',
      minutes: 25,
      prereq: ['c07-l04', 'c08-l02'],
      concepts: ['dijkstra', 'min-heap-pairs', 'lazy-deletion', 'non-negative-weights'],
      goals: [
        'Cài chuẩn **Dijkstra** bằng `priority_queue<pair<int, int>, vector<...>, greater<...>>` (O((V + E) log V))',
        'Nhớ câu lệnh **Lazy Deletion** `if (d > dist[u]) continue;` để bỏ qua các bản sao cũ trong heap',
        'Hiểu rõ giới hạn: Dijkstra chỉ đúng khi **mọi trọng số cạnh ≥ 0**',
      ],
      sections: [
        {
          type: 'text',
          md: 'Khi đồ thị có trọng số cạnh **không âm** (w ≥ 0), BFS thường không còn đúng vì nhiều cạnh nhẹ có thể ngắn hơn 1 cạnh nặng. Ta dùng **Dijkstra** với Min-Heap lưu `{dist[u], u}`:\n1. Khởi tạo `dist` toàn `INF`, `dist[src] = 0`, đẩy `{0, src}` vào Min-Heap.\n2. Pop `{d, u}` có khoảng cách nhỏ nhất hiện tại.\n3. **`if (d > dist[u]) continue;`** — vì `priority_queue` không xóa được phần tử cũ, mỗi đỉnh có thể vào heap nhiều lần; dòng này lọc bỏ các bản ghi lỗi thời!\n4. Với mỗi cạnh `(u -> v, w)`: nếu `dist[u] + w < dist[v]`, cập nhật `dist[v]` và đẩy `{dist[v], v}` vào heap.',
        },
        {
          type: 'example',
          title: 'Dijkstra chuẩn với Lazy Deletion',
          code: `#include <functional>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    int n = 4;
    vector<vector<pair<int, int>>> adj(n);
    adj[0].push_back({1, 4}); adj[0].push_back({2, 1});
    adj[2].push_back({1, 2}); adj[1].push_back({3, 1});
    const int INF = 1e9;
    vector<int> dist(n, INF);
    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;
    dist[0] = 0; pq.emplace(0, 0);
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (d + w < dist[v]) { dist[v] = d + w; pq.emplace(dist[v], v); }
        }
    }
    cout << "dist[0->3] = " << dist[3] << '\\n';
    return 0;
}`,
          output: 'dist[0->3] = 4',
        },
      ],
      exercises: [
        {
          id: 'c08-l04-e1',
          difficulty: 'medium',
          level: 2,
          title: 'Thời gian truyền tín hiệu mạng (Network Delay Time)',
          prompt: 'Có `n` nút mạng đánh số **`1..n`** và danh sách cạnh có hướng có trọng số `times` (`{u, v, w}`: mất `w` ms từ `u` sang `v`, w ≥ 0). Gửi tín hiệu từ nút `k`; tìm thời gian tối thiểu để **tất cả** `n` nút đều nhận được tín hiệu (nếu có nút không tới được trả `-1`).\nViết hàm `int networkDelayTime(const vector<vector<int>>& times, int n, int k)`.',
          starter: `int networkDelayTime(const vector<vector<int>>& times, int n, int k) {
    return -1;
}
`,
          tests: [
            { name: 'ví dụ 1', expr: 'networkDelayTime({{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2)', expect: '2' },
            { name: '2 nút tới được', expr: 'networkDelayTime({{1, 2, 1}}, 2, 1)', expect: '1' },
            { name: 'có nút không tới được', expr: 'networkDelayTime({{1, 2, 1}}, 2, 2)', expect: '-1', hidden: true },
          ],
          hints: [
            'Chú ý đỉnh đánh số từ 1 đến n (khai báo kích thước n + 1).',
            'Chạy Dijkstra từ nguồn k để tìm dist[1..n] ngắn nhất tới mọi nút.',
            'Đáp án là max(dist[1..n]); nếu có bất kỳ dist[i] == INF thì trả về -1.',
          ],
          solution: `int networkDelayTime(const vector<vector<int>>& times, int n, int k) {
    vector<vector<pair<int, int>>> adj(n + 1);
    for (const auto& t : times) adj[t[0]].emplace_back(t[1], t[2]);
    const int INF = 1e9;
    vector<int> dist(n + 1, INF);
    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;
    dist[k] = 0;
    pq.emplace(0, k);
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (d + w < dist[v]) {
                dist[v] = d + w;
                pq.emplace(dist[v], v);
            }
        }
    }
    int ans = 0;
    for (int i = 1; i <= n; ++i) {
        if (dist[i] == INF) return -1;
        ans = max(ans, dist[i]);
    }
    return ans;
}
`,
        },
        {
          id: 'c08-l04-e2',
          difficulty: 'medium',
          level: 2,
          title: 'Đường đi chi phí nhỏ nhất trên lưới trọng số (4 hướng)',
          prompt: 'Cho lưới `m x n` gồm các số nguyên **không âm** `grid[r][c]`. Mỗi lần bước vào ô `(r, c)`, bạn phải trả chi phí `grid[r][c]` (tính cả ô xuất phát `(0, 0)` và đích `(m-1, n-1)`), được phép đi theo **4 hướng** (lên, xuống, trái, phải).\nTìm tổng chi phí nhỏ nhất để đi từ `(0, 0)` đến `(m-1, n-1)`. (Chú ý: vì được phép đi lên và sang trái, bài này dùng Dijkstra chứ không chỉ đi xuống/phải như DP!)\nViết hàm `int minCostGridPath(const vector<vector<int>>& grid)`.',
          starter: `int minCostGridPath(const vector<vector<int>>& grid) {
    return 0;
}
`,
          tests: [
            { name: 'lưới 3x3', expr: 'minCostGridPath({{1, 3, 1}, {1, 5, 1}, {4, 2, 1}})', expect: '7' },
            { name: 'cần đi vòng sang trái/lên mới rẻ', expr: 'minCostGridPath({{1, 100, 1, 1, 1}, {1, 100, 1, 100, 1}, {1, 1, 1, 100, 1}})', expect: '11' },
            { name: '1x1', expr: 'minCostGridPath({{5}})', expect: '5', hidden: true },
          ],
          hints: [
            'Coi mỗi ô (r, c) là một đỉnh, lưu {cost, r, c} vào Min-Heap.',
            'dist[0][0] = grid[0][0]; khi pop ra (m-1, n-1) thì có thể trả về luôn!',
            'Mở rộng 4 hướng: nd = d + grid[nr][nc]; nếu nd < dist[nr][nc] thì cập nhật và đẩy vào heap.',
          ],
          solution: `int minCostGridPath(const vector<vector<int>>& grid) {
    int m = static_cast<int>(grid.size()), n = static_cast<int>(grid[0].size());
    const int INF = 1e9;
    vector<vector<int>> dist(m, vector<int>(n, INF));
    using State = tuple<int, int, int>;
    priority_queue<State, vector<State>, greater<State>> pq;
    dist[0][0] = grid[0][0];
    pq.emplace(dist[0][0], 0, 0);
    const int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    while (!pq.empty()) {
        auto [d, r, c] = pq.top(); pq.pop();
        if (d > dist[r][c]) continue;
        if (r == m - 1 && c == n - 1) return d;
        for (int k = 0; k < 4; ++k) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr >= 0 && nr < m && nc >= 0 && nc < n) {
                int nd = d + grid[nr][nc];
                if (nd < dist[nr][nc]) {
                    dist[nr][nc] = nd;
                    pq.emplace(nd, nr, nc);
                }
            }
        }
    }
    return dist[m - 1][n - 1];
}
`,
        },
        {
          id: 'c08-l04-e3',
          difficulty: 'medium',
          level: 2,
          extra: true,
          title: 'Kiểm tra đồ thị có phải Cây hợp lệ (Graph Valid Tree)',
          prompt: 'Cho `n` đỉnh (`0..n-1`) và danh sách các cạnh vô hướng `edges`. Một đồ thị là một **cây hợp lệ** khi và chỉ khi nó **liên thông** và **không chứa chu trình** (tức có đúng `n - 1` cạnh và không tạo chu trình nào).\nViết hàm `bool validTreeDSU(int n, const vector<vector<int>>& edges)` bằng DSU.',
          starter: `bool validTreeDSU(int n, const vector<vector<int>>& edges) {
    return false;
}
`,
          tests: [
            { name: 'cây hợp lệ', expr: 'validTreeDSU(5, {{0, 1}, {0, 2}, {0, 3}, {1, 4}})', expect: 'true' },
            { name: 'có chu trình', expr: 'validTreeDSU(5, {{0, 1}, {1, 2}, {2, 3}, {1, 3}, {1, 4}})', expect: 'false' },
            { name: 'không liên thông', expr: 'validTreeDSU(4, {{0, 1}, {2, 3}})', expect: 'false', hidden: true },
          ],
          hints: [
            'Điều kiện cần đầu tiên: một cây có n đỉnh bắt buộc phải có đúng n - 1 cạnh (edges.size() == n - 1).',
            'Dùng DSU gộp từng cạnh (u, v): nếu find(u) == find(v) nghĩa là tạo chu trình -> trả về false ngay.',
            'Nếu đủ n - 1 cạnh và không cạnh nào tạo chu trình thì chắc chắn liên thông thành 1 cây -> trả true!',
          ],
          solution: `bool validTreeDSU(int n, const vector<vector<int>>& edges) {
    if (static_cast<int>(edges.size()) != n - 1) return false;
    vector<int> p(n);
    iota(p.begin(), p.end(), 0);
    auto find = [&](auto& self, int x) -> int {
        return p[x] == x ? x : (p[x] = self(self, p[x]));
    };
    for (const auto& e : edges) {
        int a = find(find, e[0]), b = find(find, e[1]);
        if (a == b) return false;
        p[b] = a;
    }
    return true;
}
`,
        },
        {
          id: 'c08-l04-e4',
          difficulty: 'easy',
          level: 1,
          title: 'Khoảng cách ngắn nhất từ đỉnh 0 bằng Dijkstra',
          prompt: 'Cho đồ thị **có hướng trọng số không âm** gồm `n` đỉnh (`0..n-1`) và danh sách cạnh `edges` với mỗi phần tử `{u, v, w}` (`w ≥ 0`). Dùng thuật toán Dijkstra tìm khoảng cách ngắn nhất từ đỉnh `0` tới mọi đỉnh `0..n-1` (nếu đỉnh nào không đi tới được thì ghi `-1`).\nViết hàm `vector<int> dijkstraAllDist(int n, const vector<vector<int>>& edges)`.',
          starter: `vector<int> dijkstraAllDist(int n, const vector<vector<int>>& edges) {
    return {};
}
`,
          tests: [
            { name: 'đồ thị chuẩn', expr: 'dijkstraAllDist(4, {{0, 1, 4}, {0, 2, 1}, {2, 1, 2}, {1, 3, 1}})', expect: '{0, 3, 1, 4}' },
            { name: 'có đỉnh không tới được', expr: 'dijkstraAllDist(3, {{0, 1, 5}})', expect: '{0, 5, -1}' },
            { name: '1 đỉnh', expr: 'dijkstraAllDist(1, {})', expect: '{0}', hidden: true },
          ],
          hints: [
            'Dựng adj[u] lưu cặp {v, w}. Khởi tạo dist(n, INF) và dist[0] = 0.',
            'Dùng Min-Heap priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> lưu {d, u}.',
            'Sau vòng lặp đổi mọi dist[i] == INF thành -1.',
          ],
          solution: `vector<int> dijkstraAllDist(int n, const vector<vector<int>>& edges) {
    vector<vector<pair<int, int>>> adj(n);
    for (const auto& e : edges) adj[e[0]].emplace_back(e[1], e[2]);
    const int INF = 1e9;
    vector<int> dist(n, INF);
    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;
    dist[0] = 0;
    pq.emplace(0, 0);
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (const auto& [v, w] : adj[u]) {
            if (d + w < dist[v]) {
                dist[v] = d + w;
                pq.emplace(dist[v], v);
            }
        }
    }
    for (int& d : dist) if (d >= INF) d = -1;
    return dist;
}
`,
        },
        {
          id: 'c08-l04-e5',
          difficulty: 'medium',
          level: 3,
          extra: true,
          title: 'Chuyến bay rẻ nhất với tối đa k điểm dừng (Cheapest Flights)',
          prompt: 'Có `n` thành phố (`0..n-1`) và các chuyến bay một chiều `flights` (`{from, to, price}`). Tìm tổng chi phí **rẻ nhất** để bay từ `src` đến `dst` với **tối đa `k` điểm dừng trung gian** (tức tối đa `k + 1` chặng bay). Nếu không có đường đi hợp lệ trả về `-1`.\nViết hàm `int findCheapestFlight(int n, const vector<vector<int>>& flights, int src, int dst, int k)`.',
          starter: `int findCheapestFlight(int n, const vector<vector<int>>& flights, int src, int dst, int k) {
    return -1;
}
`,
          tests: [
            { name: 'cho phép 1 điểm dừng', expr: 'findCheapestFlight(4, {{0,1,100},{1,2,100},{2,0,100},{1,3,600},{2,3,200}}, 0, 3, 1)', expect: '700' },
            { name: '0 điểm dừng bay thẳng', expr: 'findCheapestFlight(3, {{0,1,100},{1,2,100},{0,2,500}}, 0, 2, 0)', expect: '500' },
            { name: 'không thể tới', expr: 'findCheapestFlight(3, {{0,1,100}}, 0, 2, 1)', expect: '-1', hidden: true },
          ],
          hints: [
            'Dùng Bellman-Ford k + 1 vòng (siêu sạch, không lo bẫy Dijkstra bỏ sót đường nhiều chặng rẻ hơn nhưng quá giới hạn!).',
            'Khởi tạo dist(n, INF); dist[src] = 0.',
            'Lặp đúng (k + 1) lần: tạo bản sao next = dist, duyệt từng {u, v, w}: nếu dist[u] < INF thì next[v] = min(next[v], dist[u] + w); rồi gán dist = move(next).',
          ],
          solution: `int findCheapestFlight(int n, const vector<vector<int>>& flights, int src, int dst, int k) {
    const int INF = 1e9;
    vector<int> dist(n, INF);
    dist[src] = 0;
    for (int step = 0; step <= k; ++step) {
        vector<int> next = dist;
        for (const auto& f : flights) {
            int u = f[0], v = f[1], w = f[2];
            if (dist[u] < INF && dist[u] + w < next[v]) {
                next[v] = dist[u] + w;
            }
        }
        dist = move(next);
    }
    return dist[dst] >= INF ? -1 : dist[dst];
}
`,
        },
      ],
      quiz: [
        {
          q: 'Câu lệnh `if (d > dist[u]) continue;` ngay sau `pq.pop()` trong Dijkstra có tác dụng gì?',
          options: [
            'Bỏ qua bản ghi khoảng cách cũ lỗi thời của đỉnh `u` vì trước đó đã tìm được đường ngắn hơn tới `u` và xử lý rồi',
            'Dừng thuật toán sớm khi gặp đỉnh đích',
            'Chặn đồ thị có chu trình âm',
            'Tránh tràn số nguyên `INF`',
          ],
          answer: 0,
          explain: 'Vì `std::priority_queue` không hỗ trợ `decrease-key`, ta đẩy bản mới tốt hơn vào và dùng `if (d > dist[u]) continue;` để bỏ qua bản cũ khi pop tới.',
        },
        {
          q: 'Dijkstra KHÔNG đảm bảo kết quả đúng trong trường hợp nào sau đây?',
          options: [
            'Đồ thị có cạnh trọng số âm',
            'Đồ thị có chu trình trọng số dương',
            'Đồ thị có hướng',
            'Đồ thị không liên thông',
          ],
          answer: 0,
          explain: 'Dijkstra giả định đường đi đã pop ra là tối ưu vĩnh viễn; cạnh âm có thể làm một đường đi qua nhiều bước sau đó bất ngờ ngắn hơn lại.',
        },
        {
          q: 'Điều kiện để một đồ thị vô hướng `n` đỉnh là một **Cây** hợp lệ là gì?',
          options: [
            'Có đúng `n - 1` cạnh và không chứa chu trình (hoặc liên thông và có đúng `n - 1` cạnh)',
            'Chỉ cần không có chu trình',
            'Chỉ cần mọi đỉnh đều có bậc ≥ 1',
            'Chỉ cần số cạnh ≤ n',
          ],
          answer: 0,
          explain: 'Hai trong ba tính chất (liên thông, không chu trình, có đúng `n - 1` cạnh) tự động suy ra tính chất thứ ba.',
        },
      ],
    },
  ],
  project: {
    id: 'c08-project',
    difficulty: 'medium',
    level: 3,
    title: 'Thử thách Chương 8: Đường đi nỗ lực tối thiểu (Path With Minimum Effort)',
    prompt: 'Cho bản đồ độ cao `heights` kích thước `m x n`. Bạn đi từ ô `(0, 0)` tới ô `(m - 1, n - 1)` theo 4 hướng. **Nỗ lực (effort)** của một tuyến đường là **giá trị lớn nhất của |heights[a] - heights[b]|** giữa hai ô liên tiếp bất kỳ trên đường đi đó.\nTìm giá trị **effort nhỏ nhất có thể** để tới đích.\n\nVí dụ: `{{1, 2, 2}, {3, 8, 2}, {5, 3, 5}}` → `2` (đi theo `1 → 3 → 5 → 3 → 5`, độ lệch lớn nhất là `|3 - 1| = 2`).\n\nViết hàm `int minimumEffortPath(const vector<vector<int>>& heights)` bằng **Dijkstra 2D** (O(mn log(mn))).',
    starter: `int minimumEffortPath(const vector<vector<int>>& heights) {
    // Khác với tổng chi phí, chi phí đường đi tới ô mới ở đây là max(effortHiệnTại, abs(h_mới - h_cũ))!
    return 0;
}
`,
    tests: [
      { name: 'ví dụ 1', expr: 'minimumEffortPath({{1, 2, 2}, {3, 8, 2}, {5, 3, 5}})', expect: '2' },
      { name: 'ví dụ 2', expr: 'minimumEffortPath({{1, 2, 3}, {3, 8, 4}, {5, 3, 5}})', expect: '1' },
      { name: 'tất cả bằng nhau', expr: 'minimumEffortPath({{1, 2, 1, 1, 1}, {1, 2, 1, 2, 1}, {1, 2, 1, 2, 1}, {1, 2, 1, 2, 1}, {1, 1, 1, 2, 1}})', expect: '0' },
      { name: '1x1', expr: 'minimumEffortPath({{7}})', expect: '0', hidden: true },
    ],
    hints: [
      'Trong Dijkstra bình thường, đường đi mới có độ dài d + w. Ở bài này, thay phép cộng thành max(d, abs(heights[nr][nc] - heights[r][c]))!',
      'Hàm max vẫn có tính đơn điệu tăng (không giảm), nên thuật toán Dijkstra vẫn hoàn toàn chính xác!',
      'Dừng ngay khi pop ra ô (m - 1, n - 1) và trả về d.',
    ],
    solution: `int minimumEffortPath(const vector<vector<int>>& heights) {
    int m = static_cast<int>(heights.size()), n = static_cast<int>(heights[0].size());
    const int INF = 1e9;
    vector<vector<int>> eff(m, vector<int>(n, INF));
    using State = tuple<int, int, int>;
    priority_queue<State, vector<State>, greater<State>> pq;
    eff[0][0] = 0;
    pq.emplace(0, 0, 0);
    const int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    while (!pq.empty()) {
        auto [d, r, c] = pq.top(); pq.pop();
        if (d > eff[r][c]) continue;
        if (r == m - 1 && c == n - 1) return d;
        for (int k = 0; k < 4; ++k) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr >= 0 && nr < m && nc >= 0 && nc < n) {
                int nd = max(d, abs(heights[nr][nc] - heights[r][c]));
                if (nd < eff[nr][nc]) {
                    eff[nr][nc] = nd;
                    pq.emplace(nd, nr, nc);
                }
            }
        }
    }
    return eff[m - 1][n - 1];
}
`,
  },
};
