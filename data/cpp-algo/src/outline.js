/* Xưởng Thuật toán C++ · Lộ trình đầy đủ (3 Phần · 10 Chương · 34 Bài học).
   Mọi chương c01–c10 đều chạy code C++17 và chấm bằng g++ ngay trong Trạm học.
   Thứ tự bài là thứ tự kiến thức: bài tập Easy → Medium, có 3 gợi ý, lời giải mẫu và thử thách tổng hợp cuối chương. */
'use strict';

module.exports = {
  parts: [
    { id: 'core', title: 'Phần 1 · Nền tảng & Kỹ thuật trên mảng/chuỗi', where: 'Phân tích Big-O, STL, Prefix Sum, Hai con trỏ, Cửa sổ trượt, Binary Search' },
    { id: 'ds', title: 'Phần 2 · Cấu trúc dữ liệu tuyến tính & Cây', where: 'Stack/Queue, Monotonic Stack, Linked List, Cây nhị phân, BST & Heap' },
    { id: 'algo', title: 'Phần 3 · Đồ thị, Quay lui, Tham lam & Quy hoạch động', where: 'BFS/DFS, Topo Sort, DSU, Dijkstra, Backtracking, Intervals & DP' },
  ],
  chapters: [
    {
      id: 'c01', part: 'core',
      title: 'Phân tích độ phức tạp & Bộ công cụ STL',
      lessons: [
        'Big-O, giới hạn thời gian & tránh tràn số (long long)',
        'vector, string, const & và std::sort với comparator',
        'unordered_map & unordered_set (Bảng băm O(1))',
        'std::set, std::multiset và std::map (Cây có thứ tự O(log n))',
      ],
    },
    {
      id: 'c02', part: 'core',
      title: 'Prefix Sum, Mảng hiệu & Hai con trỏ',
      lessons: [
        'Prefix Sum 1D, Prefix Sum + HashMap & Mảng hiệu',
        'Hai con trỏ cùng chiều (Fast/Slow) & phân vùng tại chỗ',
        'Hai con trỏ ngược chiều (Left/Right) trên mảng & chuỗi',
      ],
    },
    {
      id: 'c03', part: 'core',
      title: 'Cửa sổ trượt (Sliding Window)',
      lessons: [
        'Cửa sổ kích thước cố định k',
        'Cửa sổ kích thước linh hoạt (mở phải, co trái)',
        'Cửa sổ trượt với bảng tần suất ký tự',
      ],
    },
    {
      id: 'c04', part: 'core',
      title: 'Tìm kiếm nhị phân & Chia để trị',
      lessons: [
        'Binary Search chuẩn, lower_bound & upper_bound',
        'Tìm kiếm nhị phân trên mảng xoay vòng & mảng đỉnh',
        'Binary Search on Answer (Nhị phân trên đáp án)',
        'Chia để trị: Merge Sort & đếm nghịch thế',
      ],
    },
    {
      id: 'c05', part: 'ds',
      title: 'Stack, Queue, Deque & Monotonic Stack',
      lessons: [
        'stack và queue: ngoặc hợp lệ, biểu thức & đường dẫn',
        'Monotonic Stack (Ngăn xếp đơn điệu)',
        'deque & Monotonic Queue (Sliding Window Maximum)',
      ],
    },
    {
      id: 'c06', part: 'ds',
      title: 'Danh sách liên kết (Linked List) & Con trỏ C++',
      lessons: [
        'ListNode, Dummy Node & nối/xóa node an toàn',
        'Đảo ngược danh sách & con trỏ nhanh/chậm',
        'Cộng hai số, tách chẵn/lẻ & Merge Sort trên Linked List',
      ],
    },
    {
      id: 'c07', part: 'ds',
      title: 'Cây nhị phân, BST & Heap (priority_queue)',
      lessons: [
        'Duyệt cây DFS (Pre/In/Postorder) & tư duy đệ quy',
        'Duyệt cây theo tầng BFS (queue)',
        'Cây tìm kiếm nhị phân (BST)',
        'Heap & priority_queue (Min-Heap, Max-Heap, Top-K)',
      ],
    },
    {
      id: 'c08', part: 'algo',
      title: 'Đồ thị: BFS, DFS, Topo Sort, DSU & Dijkstra',
      lessons: [
        'Biểu diễn đồ thị, lưới 4 hướng & DFS/BFS',
        'BFS đường đi ngắn nhất, Multi-source BFS & đồ thị 2 phía',
        'Topo Sort (Kahn), phát hiện chu trình & Union-Find (DSU)',
        'Thuật toán Dijkstra tìm đường đi ngắn nhất có trọng số',
      ],
    },
    {
      id: 'c09', part: 'algo',
      title: 'Quay lui (Backtracking) & Tham lam (Greedy)',
      lessons: [
        'Khuôn mẫu Quay lui: Tập con, Tổ hợp & Hoán vị',
        'Quay lui cắt nhánh trên chuỗi & lưới 2D',
        'Tham lam (Greedy) & Bài toán Khoảng (Intervals)',
      ],
    },
    {
      id: 'c10', part: 'algo',
      title: 'Quy hoạch động (Dynamic Programming)',
      lessons: [
        'DP 1 chiều: từ Memoization sang Tabulation tối ưu bộ nhớ',
        'DP Đổi tiền & Balo 0/1 (Knapsack)',
        'DP 2 chiều trên lưới & Dãy con (LCS, LIS)',
      ],
    },
  ],
};
