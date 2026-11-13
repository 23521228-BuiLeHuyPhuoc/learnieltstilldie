var QB = window.QB = window.QB || { mcq: [], essays: [], notes: {} };
(function () {
  const M = (id, topic, level, q, options, answer, explain) =>
    QB.mcq.push({ id, module: 'B', topic, level, type: 'mcq', q, options, answer, explain });
  const N = (id, topic, level, q, answer, tol, explain, answerText) =>
    QB.mcq.push({ id, module: 'B', topic, level, type: 'numeric', q, answer, tol, explain, answerText });

  // ---------- Python cơ bản & bẫy ----------
  const T1 = 'Python: slicing & cú pháp';
  M('B01', T1, 1, `Kết quả in ra?
~~~
a = list(range(10))
print(a[2:8:3])
~~~`, ['[2, 5]', '[2, 5, 8]', '[2, 3, 4]', '[3, 6]'], 0, 'Bắt đầu từ chỉ số 2, bước 3, dừng **trước** 8: 2, 5.');
  M('B02', T1, 1, `Kết quả in ra?
~~~
a = list(range(10))
print(a[::-3])
~~~`, ['[9, 6, 3, 0]', '[0, 3, 6, 9]', '[9, 6, 3]', '[7, 4, 1]'], 0, 'Bước âm: đi từ cuối về đầu, mỗi lần lùi 3: 9, 6, 3, 0.');
  M('B03', T1, 1, `Kết quả in ra?
~~~
print(-7 // 2, -7 % 2)
~~~`, ['-3 -1', '-4 1', '-3 1', '-4 -1'], 1, '\`//\` làm tròn **xuống** (về −∞): −3,5 → −4. Phần dư cùng dấu số chia: −7 = 2·(−4) + 1.');
  M('B04', T1, 2, `Kết quả in ra?
~~~
print(round(2.5), round(3.5), 0.1 + 0.2 == 0.3)
~~~`, ['3 4 True', '2 4 False', '3 4 False', '2 3 True'], 1,
    'Python làm tròn "về số chẵn" (banker\'s rounding): round(2,5) = 2, round(3,5) = 4. 0,1 + 0,2 = 0,30000000000000004 nên so sánh bằng cho False.');
  M('B05', T1, 1, `Kết quả in ra?
~~~
print(list(zip([1, 2, 3], "ab")))
~~~`, ["[(1, 'a'), (2, 'b'), (3, None)]", "[(1, 'a'), (2, 'b')]", 'Lỗi vì độ dài khác nhau', "[(1, 'ab')]"], 1,
    '\`zip\` dừng ở chuỗi ngắn nhất.');
  M('B06', T1, 1, `Kết quả in ra?
~~~
print([x**2 for x in range(6) if x % 2 == 0])
~~~`, ['[0, 4, 16]', '[4, 16]', '[1, 9, 25]', '[0, 4, 16, 36]'], 0, 'x chạy 0..5, lấy số chẵn 0, 2, 4 → bình phương 0, 4, 16.');
  M('B07', T1, 1, `Kết quả in ra?
~~~
r = 0.256
print(f"{r:.1%}")
~~~`, ['0.3%', '25.6%', '0.256%', '26%'], 1, 'Định dạng \`%\` nhân 100 và thêm dấu %: 25.6%.');
  M('B08', T1, 1, `Kết quả in ra?
~~~
s = "ai"
s.upper()
print(s)
~~~`, ['AI', 'ai', 'None', 'Lỗi'], 1, 'Chuỗi bất biến: \`upper()\` trả về chuỗi mới nhưng không gán lại, \`s\` vẫn là "ai".');

  const T2 = 'Python: bẫy mutable & tham chiếu';
  M('B09', T2, 2, `Kết quả in ra?
~~~
def add(x, ds=[]):
    ds.append(x)
    return ds

add(1)
print(add(2))
~~~`, ['[2]', '[1, 2]', '[1]', 'Lỗi'], 1, 'Giá trị mặc định \`[]\` chỉ tạo **một lần** khi định nghĩa hàm, các lần gọi dùng chung. Sửa bằng \`ds=None\`.');
  M('B10', T2, 2, `Kết quả in ra?
~~~
grid = [[0] * 3] * 2
grid[0][0] = 5
print(grid)
~~~`, ['[[5, 0, 0], [0, 0, 0]]', '[[5, 0, 0], [5, 0, 0]]', '[[5, 5, 5], [0, 0, 0]]', 'Lỗi'], 1,
    '\`* 2\` nhân bản **tham chiếu** tới cùng một list con. Dùng \`[[0]*3 for _ in range(2)]\`.');
  M('B11', T2, 2, `Kết quả in ra?
~~~
a = [1, [2, 3]]
b = a.copy()
b[0] = 9
b[1].append(4)
print(a)
~~~`, ['[1, [2, 3]]', '[9, [2, 3, 4]]', '[1, [2, 3, 4]]', '[9, [2, 3]]'], 2,
    'Copy nông: list ngoài là mới (gán b[0] không ảnh hưởng a), nhưng list con [2, 3] vẫn dùng chung nên append thấy ở cả a.');
  M('B12', T2, 1, `Kết quả in ra?
~~~
import copy
a = [1, [2, 3]]
b = copy.deepcopy(a)
b[1].append(4)
print(a)
~~~`, ['[1, [2, 3]]', '[1, [2, 3, 4]]', '[1, [2, 3], 4]', 'Lỗi'], 0, 'deepcopy sao chép mọi tầng, a không bị ảnh hưởng.');
  M('B13', T2, 1, `Kết quả in ra?
~~~
a = [1, 2]
b = [1, 2]
c = a
print(a == b, a is b, a is c)
~~~`, ['True True True', 'True False True', 'False False True', 'True False False'], 1,
    '\`==\` so sánh giá trị; \`is\` so sánh danh tính (cùng đối tượng). c là alias của a.');
  M('B14', T2, 3, `Kết quả in ra?
~~~
fs = [lambda: i for i in range(3)]
print([f() for f in fs])
~~~`, ['[0, 1, 2]', '[2, 2, 2]', '[0, 0, 0]', 'Lỗi'], 1,
    'Late binding: lambda tra cứu \`i\` lúc **gọi**, khi đó vòng lặp đã kết thúc với i = 2. Sửa: \`lambda i=i: i\`.');
  M('B15', T2, 2, `Kết quả in ra?
~~~
g = (x * x for x in range(4))
print(sum(g), sum(g))
~~~`, ['14 14', '14 0', '0 0', 'Lỗi'], 1, 'Generator chỉ duyệt được một lần: lần đầu 0 + 1 + 4 + 9 = 14, lần sau đã cạn → 0.');
  M('B16', T2, 2, `Kết quả in ra?
~~~
def f():
    try:
        return 1
    finally:
        return 2
print(f())
~~~`, ['1', '2', 'None', 'Lỗi'], 1, '\`finally\` luôn chạy; \`return\` trong finally ghi đè giá trị return trước đó.');
  M('B17', T2, 2, `Kết quả in ra?
~~~
class A:
    items = []

a, b = A(), A()
a.items.append(1)
print(b.items)
~~~`, ['[]', '[1]', 'None', 'Lỗi'], 1, 'Thuộc tính **lớp** mutable dùng chung cho mọi instance. Nên khởi tạo trong \`__init__\`: \`self.items = []\`.');
  M('B18', T2, 2, `Đoạn code sau báo lỗi gì?
~~~
x = 10
def f():
    x = x + 1
    return x
f()
~~~`, ['Không lỗi, trả 11', 'UnboundLocalError', 'NameError', 'TypeError'], 1,
    'Có phép gán \`x = ...\` trong hàm nên Python coi x là biến cục bộ; vế phải đọc x cục bộ chưa có giá trị → UnboundLocalError. Cần \`global x\`.');

  const T3 = 'Python: dict, sort, hàm';
  M('B19', T3, 1, `Kết quả in ra?
~~~
d = {}
for c in "banana":
    d[c] = d.get(c, 0) + 1
print(d["a"], len(d))
~~~`, ['3 3', '3 6', '2 3', '1 3'], 0, '"banana" có a ×3, n ×2, b ×1 → d["a"] = 3, có 3 khoá.');
  M('B20', T3, 2, `Kết quả in ra?
~~~
words = ["bb", "a", "ccc", "dd"]
print(sorted(words, key=len))
~~~`, ["['a', 'bb', 'dd', 'ccc']", "['a', 'dd', 'bb', 'ccc']", "['ccc', 'bb', 'dd', 'a']", "['a', 'bb', 'ccc', 'dd']"], 0,
    'Sắp theo độ dài; Python sort **ổn định** nên "bb" (đứng trước) vẫn trước "dd" khi bằng độ dài.');
  M('B21', T3, 1, `Kết quả in ra?
~~~
a = [3, 1, 2]
b = a.sort()
print(a, b)
~~~`, ['[1, 2, 3] [1, 2, 3]', '[1, 2, 3] None', '[3, 1, 2] [1, 2, 3]', 'None None'], 1, '\`list.sort()\` sắp tại chỗ và trả về None. \`sorted(a)\` mới trả list mới.');
  M('B22', T3, 1, `Kết quả của f(1, 2, x=3)?
~~~
def f(*args, **kwargs):
    return len(args), len(kwargs)
~~~`, ['(3, 0)', '(2, 1)', '(1, 2)', '(2, 3)'], 1, '\`*args\` = (1, 2), \`**kwargs\` = {"x": 3}.');
  M('B23', T3, 1, 'Decorator nào biến một method thành thuộc tính đọc được mà **không cần dấu ngoặc** khi gọi?',
    ['@staticmethod', '@property', '@classmethod', '@abstractmethod'], 1,
    '@property: \`obj.area\` thay vì \`obj.area()\`. @staticmethod không nhận self/cls; @classmethod nhận cls (dùng làm factory).');
  M('B24', T3, 2, 'Muốn viết hàm khởi tạo thay thế \`User.from_json(data)\` trả về đối tượng của **đúng lớp được gọi** (kể cả lớp con), dùng:',
    ['@staticmethod', '@classmethod', '@property', 'Hàm toàn cục'], 1, '@classmethod nhận \`cls\` nên \`return cls(...)\` tạo đúng lớp gọi nó (factory pattern).');
  M('B25', T3, 2, `Kết quả in ra?
~~~
import re
print(re.findall(r"\\d+", "Đơn 12 có 3 sản phẩm, mã 405"))
~~~`, ["['12', '3', '405']", '[12, 3, 405]', "['1', '2', '3', '4', '0', '5']", "['12']"], 0,
    '\`\\d+\` khớp chuỗi chữ số liên tiếp dài nhất; findall trả list **chuỗi**.');

  // ---------- Độ phức tạp ----------
  const T4 = 'Độ phức tạp & thuật toán';
  M('B26', T4, 1, 'Kiểm tra \`x in container\` với n phần tử. Độ phức tạp trung bình khi container là list và khi là set lần lượt là:',
    ['O(1) và O(n)', 'O(n) và O(1)', 'O(log n) và O(1)', 'O(n) và O(log n)'], 1, 'List duyệt tuần tự O(n); set dùng bảng băm O(1) trung bình.');
  M('B27', T4, 1, `Độ phức tạp của đoạn code?
~~~
i = n
while i > 1:
    i = i // 2
~~~`, ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1, 'Mỗi vòng chia đôi i → khoảng log₂n vòng.');
  M('B28', T4, 2, `Độ phức tạp của đoạn code?
~~~
for i in range(n):
    for j in range(i, n):
        total += a[i] * a[j]
~~~`, ['O(n)', 'O(n log n)', 'O(n²)', 'O(2ⁿ)'], 2, 'Số phép ≈ n + (n−1) + … + 1 = n(n+1)/2 → O(n²).');
  M('B29', T4, 2, 'Tìm xem trong mảng n số có cặp nào có tổng bằng k không. Cách tối ưu về thời gian là:',
    ['Hai vòng lặp lồng nhau, O(n²)', 'Duyệt một lần, lưu các số đã gặp vào set, kiểm tra k − x, O(n)', 'Sắp xếp rồi thử mọi cặp, O(n² log n)', 'Đệ quy thử mọi tập con, O(2ⁿ)'], 1,
    'Mỗi phần tử: kiểm tra \`k - x in seen\` (O(1)) rồi thêm x vào seen → tổng O(n).');
  M('B30', T4, 2, 'Một hàng đợi xử lý job dùng list và \`list.pop(0)\` để lấy phần tử đầu, chạy rất chậm khi có nhiều job. Cách sửa tốt nhất:',
    ['Dùng collections.deque và popleft() (O(1))', 'Dùng list.pop() ở cuối rồi đảo ngược kết quả', 'Sắp xếp list trước khi pop', 'Dùng dict thay list'], 0,
    '\`pop(0)\` phải dịch toàn bộ phần tử còn lại → O(n). deque hỗ trợ thêm/bớt hai đầu O(1).');
  M('B31', T4, 2, 'n = 100.000 phần tử. Thuật toán nào có thể chạy trong khoảng 1 giây trên máy thông thường?',
    ['O(n²)', 'O(n log n)', 'O(n³)', 'O(2ⁿ)'], 1,
    'n log n ≈ 1,7 triệu phép, rất nhanh. n² = 10¹⁰ phép thì mất nhiều phút trở lên.');
  M('B32', T4, 1, 'Cấu trúc dữ liệu phù hợp nhất để lấy liên tục **phần tử nhỏ nhất** trong tập đang thay đổi (ví dụ lịch ưu tiên) là:',
    ['Stack', 'Heap (hàng đợi ưu tiên)', 'Linked list', 'Set'], 1, 'Heap: push/pop phần tử nhỏ nhất đều O(log n) (\`heapq\` trong Python).');
  M('B33', T4, 1, 'Tìm kiếm nhị phân trên mảng **đã sắp xếp** có n phần tử cần tối đa khoảng bao nhiêu lần so sánh khi n = 1.000.000?',
    ['20', '1.000', '500.000', '1.000.000'], 0, 'log₂(10⁶) ≈ 20.');

  // ---------- NumPy ----------
  const T5 = 'NumPy';
  M('B34', T5, 1, `Kết quả in ra?
~~~
import numpy as np
a = np.array([[1, 2, 3], [4, 5, 6]])
print(a.sum(axis=0))
~~~`, ['[6 15]', '[5 7 9]', '21', '[[5 7 9]]'], 1, '\`axis=0\` gộp theo hàng (cộng dồn từng cột): [1+4, 2+5, 3+6].');
  M('B35', T5, 2, 'Mảng a có shape (3, 1), mảng b có shape (4,). Phép a + b cho kết quả:',
    ['Lỗi broadcasting', 'Shape (3, 4)', 'Shape (4, 3)', 'Shape (3, 1)'], 1,
    'So từ chiều cuối: 1 vs 4 → giãn thành 4; chiều đầu 3 vs (thiếu, coi là 1) → 3. Kết quả (3, 4).');
  M('B36', T5, 2, 'Mảng shape (3, 2) cộng với mảng shape (3,) thì:',
    ['Kết quả shape (3, 2)', 'Kết quả shape (3, 3)', 'Báo lỗi vì chiều cuối 2 ≠ 3', 'Kết quả shape (2, 3)'], 2,
    'Chiều cuối 2 và 3 không bằng nhau và không có cái nào bằng 1 → không broadcast được. Cần reshape b thành (3, 1).');
  M('B37', T5, 2, `Giá trị in ra?
~~~
import numpy as np
a = np.array([[1, 2], [3, 4]])
print((a * a)[0, 1], (a @ a)[0, 1])
~~~`, ['4 10', '4 4', '10 10', '2 10'], 0, '\`*\` nhân từng phần tử: 2·2 = 4. \`@\` nhân ma trận: hàng 0 · cột 1 = 1·2 + 2·4 = 10.');
  M('B38', T5, 2, `Kết quả in ra?
~~~
import numpy as np
a = np.arange(5)
b = a[1:3]
b[0] = 99
print(a)
~~~`, ['[0 1 2 3 4]', '[ 0 99  2  3  4]', '[99  2]', 'Lỗi'], 1, 'Slicing NumPy trả về **view** chung bộ nhớ với a, sửa b là sửa a. Muốn tách thì dùng \`.copy()\`.');
  M('B39', T5, 1, `Kết quả in ra?
~~~
import numpy as np
a = np.array([1, -2, 3, -4, 5])
print(a[(a > 0) & (a < 5)])
~~~`, ['[1 3]', '[1 3 5]', '[True False True False False]', 'Lỗi'], 0,
    'Mask boolean chọn phần tử dương và nhỏ hơn 5. Lưu ý phải dùng \`&\` và có ngoặc, không dùng \`and\`.');
  M('B40', T5, 1, 'Mảng 12 phần tử gọi \`.reshape(-1, 4)\` sẽ có shape:',
    ['(4, 3)', '(3, 4)', '(12, 4)', 'Lỗi'], 1, '−1 để NumPy tự suy ra: 12/4 = 3 → (3, 4).');
  M('B41', T5, 1, `Kết quả in ra?
~~~
import numpy as np
x = np.array([[1, 2], [3, 4]])
print(x.mean(axis=1))
~~~`, ['[2. 3.]', '[1.5 3.5]', '2.5', '[[1.5] [3.5]]'], 1, '\`axis=1\` lấy trung bình mỗi hàng: (1+2)/2, (3+4)/2.');

  // ---------- pandas ----------
  const T6 = 'pandas';
  M('B42', T6, 2, 'DataFrame df có 10 dòng với index mặc định 0..9. \`len(df.loc[2:5])\` và \`len(df.iloc[2:5])\` lần lượt là:',
    ['4 và 3', '3 và 3', '4 và 4', '3 và 4'], 0, '\`loc\` theo nhãn và **bao gồm** điểm cuối (2,3,4,5); \`iloc\` theo vị trí, không bao gồm điểm cuối (2,3,4).');
  M('B43', T6, 2, 'Muốn thêm cột "tỉ trọng doanh thu của mỗi đơn **trong cửa hàng của nó**" mà vẫn giữ nguyên số dòng của bảng, dùng:',
    ['df.revenue / df.groupby("store").revenue.transform("sum")', 'df.groupby("store").revenue.sum()', 'df.groupby("store").revenue.agg("sum") / df.revenue', 'df.revenue.value_counts(normalize=True)'], 0,
    '\`transform\` trả về Series cùng chiều dài bảng gốc (tổng của nhóm lặp lại cho từng dòng). \`agg/sum\` thu gọn mỗi nhóm còn 1 dòng.');
  M('B44', T6, 2, 'Nhóm "HN" có 3 dòng, trong đó cột email có 1 giá trị NaN. \`groupby("city").size()\` và \`groupby("city").email.count()\` cho nhóm HN lần lượt là:',
    ['3 và 3', '3 và 2', '2 và 2', '2 và 3'], 1, '\`size()\` đếm mọi dòng; \`count()\` bỏ qua NaN.');
  M('B45', T6, 2, 'Series s = [10, NaN, 20]. \`s.mean()\` và \`s.fillna(0).mean()\` lần lượt là:',
    ['15 và 10', '10 và 10', '15 và 15', 'NaN và 10'], 0, '\`mean()\` mặc định bỏ qua NaN → 15. Điền 0 rồi tính → (10+0+20)/3 = 10. Điền 0 bừa có thể làm sai lệch thống kê.');
  M('B46', T6, 2, 'Bảng trái có 2 dòng với key = 1, bảng phải có 3 dòng với key = 1. \`pd.merge(left, right, on="key", how="inner")\` cho bao nhiêu dòng với key = 1?',
    ['2', '3', '5', '6'], 3, 'Mỗi dòng trái ghép với mọi dòng phải cùng khoá: 2 × 3 = 6. Khoá trùng làm số dòng phình ra (bẫy khi tính tổng).');
  M('B47', T6, 1, 'Cách lọc đúng các dòng có age > 18 **và** city là "HN":',
    ['df[df.age > 18 and df.city == "HN"]', 'df[(df.age > 18) & (df.city == "HN")]', 'df[df.age > 18 & df.city == "HN"]', 'df.filter(age > 18, city = "HN")'], 1,
    'pandas dùng \`&\`, \`|\`, \`~\` và mỗi điều kiện phải trong ngoặc (vì \`&\` có độ ưu tiên cao hơn \`>\`). \`and\` gây lỗi "truth value is ambiguous".');
  M('B48', T6, 2, 'Bảng log có cột user_id và ts (thời gian). Giữ lại **bản ghi mới nhất** của mỗi user:',
    ['df.drop_duplicates("user_id")', 'df.sort_values("ts").drop_duplicates("user_id", keep="last")', 'df.groupby("user_id").first()', 'df.sort_values("ts").head(1)'], 1,
    'Sắp theo thời gian tăng dần rồi giữ bản ghi cuối mỗi user. \`drop_duplicates\` mặc định giữ bản ghi đầu tiên theo thứ tự hiện tại.');
  M('B49', T6, 1, 'Cột "age" có vài giá trị NaN. Gọi \`df.age.astype(int)\` sẽ:',
    ['Chuyển NaN thành 0', 'Báo lỗi vì không chuyển NaN sang int được', 'Bỏ các dòng NaN', 'Giữ NaN và chuyển phần còn lại'], 1,
    'NaN là float, không biểu diễn được bằng int → lỗi. Xử lý NaN trước (fillna/dropna) hoặc dùng kiểu "Int64" có hỗ trợ giá trị thiếu.');
  M('B50', T6, 1, '\`df.city.value_counts(normalize=True)\` trả về:',
    ['Số lượng mỗi thành phố', 'Tỉ lệ mỗi thành phố (tổng bằng 1)', 'Danh sách thành phố không trùng', 'Số thành phố khác nhau'], 1, '\`normalize=True\` chia cho tổng → tỉ lệ.');

  // ---------- SQL ----------
  const T7 = 'SQL';
  M('B51', T7, 1, 'Bảng users có 5 dòng, cột email bị NULL ở 2 dòng. \`SELECT COUNT(*), COUNT(email) FROM users\` trả về:',
    ['5, 5', '5, 3', '3, 3', '3, 5'], 1, 'COUNT(*) đếm mọi dòng; COUNT(cột) bỏ qua NULL.');
  M('B52', T7, 1, 'Muốn lấy các khách hàng có **tổng** giá trị đơn hàng > 1 triệu, điều kiện đặt ở đâu?',
    ['WHERE SUM(amount) > 1000000', 'HAVING SUM(amount) > 1000000 sau GROUP BY customer_id', 'ORDER BY SUM(amount) > 1000000', 'ON SUM(amount) > 1000000'], 1,
    'WHERE lọc dòng **trước** khi gom nhóm và không dùng được hàm tổng hợp; HAVING lọc **nhóm** sau GROUP BY.');
  M('B53', T7, 3, `Truy vấn sau muốn liệt kê **mọi** khách hàng kèm đơn hàng năm 2026 (nếu có). Vấn đề là gì?
~~~
SELECT c.name, o.id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.year = 2026;
~~~`, ['Không có vấn đề', 'WHERE loại các khách không có đơn (o.year là NULL) nên thành INNER JOIN; nên chuyển điều kiện vào ON', 'Phải dùng RIGHT JOIN', 'Thiếu GROUP BY'], 1,
    'Với khách không có đơn, o.year = NULL, điều kiện WHERE không đúng → dòng bị loại. Viết \`LEFT JOIN orders o ON o.customer_id = c.id AND o.year = 2026\`.');
  M('B54', T7, 2, 'Điểm số 90, 85, 85, 80 xếp giảm dần. Giá trị \`RANK()\` và \`DENSE_RANK()\` của điểm 80 lần lượt là:',
    ['4 và 4', '4 và 3', '3 và 3', '3 và 4'], 1, 'RANK: 1, 2, 2, 4 (nhảy hạng sau đồng hạng). DENSE_RANK: 1, 2, 2, 3. ROW_NUMBER: 1, 2, 3, 4.');
  M('B55', T7, 1, 'Câu \`SELECT * FROM users WHERE phone = NULL\` trả về:',
    ['Các user không có số điện thoại', 'Không dòng nào; phải dùng phone IS NULL', 'Mọi user', 'Lỗi cú pháp'], 1,
    'So sánh với NULL bằng \`=\` cho kết quả UNKNOWN (không đúng) → không dòng nào được chọn.');
  M('B56', T7, 2, 'Thứ tự thực thi logic của một câu SELECT là:',
    ['SELECT → FROM → WHERE → GROUP BY → HAVING → ORDER BY', 'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY', 'FROM → GROUP BY → WHERE → SELECT → HAVING → ORDER BY', 'WHERE → FROM → SELECT → GROUP BY → ORDER BY'], 1,
    'Vì SELECT chạy sau WHERE nên không dùng được bí danh cột (alias) định nghĩa ở SELECT trong WHERE.');
  N('B57', T7, 2, `Bảng orders(customer_id, amount) có các dòng: (1, 100), (1, 200), (2, 50), (3, NULL). Truy vấn sau trả về bao nhiêu dòng?
~~~
SELECT customer_id, SUM(amount) AS total
FROM orders
GROUP BY customer_id
HAVING SUM(amount) > 60;
~~~`, 1, 0.01, 'Tổng theo khách: 1 → 300, 2 → 50, 3 → NULL. Chỉ khách 1 thoả > 60 (NULL > 60 không đúng). Kết quả 1 dòng.', '1');

  // ---------- Hệ thống ----------
  const T8 = 'Kỹ thuật phần mềm & hệ thống';
  M('B58', T8, 2, 'API thanh toán bị timeout, client tự động gửi lại 3 lần và khách bị trừ tiền 3 lần. Giải pháp đúng nhất:',
    ['Tắt cơ chế retry', 'Dùng idempotency key: server nhận diện request trùng và chỉ xử lý một lần', 'Tăng timeout lên 5 phút', 'Yêu cầu khách bấm chậm lại'], 1,
    'Idempotency giúp retry an toàn: cùng key → cùng kết quả, không tạo giao dịch mới.');
  M('B59', T8, 2, 'Khi gọi API bên ngoài, lỗi nào **không nên** tự động retry?',
    ['Timeout mạng', '503 Service Unavailable', '429 Too Many Requests (sau khi chờ)', '400 Bad Request do dữ liệu gửi lên sai định dạng'], 3,
    'Lỗi 4xx do request sai sẽ sai mãi dù gửi lại. Retry (có backoff) dành cho lỗi tạm thời: timeout, 5xx, 429.');
  M('B60', T8, 1, 'Mã HTTP 429 nghĩa là:',
    ['Không tìm thấy tài nguyên', 'Gửi quá nhiều request (bị giới hạn tốc độ)', 'Lỗi máy chủ nội bộ', 'Chưa xác thực'], 1,
    '429 Too Many Requests: cần giảm tốc độ, chờ theo header Retry-After, dùng exponential backoff.');
  M('B61', T8, 3, 'Cache câu trả lời phổ biến hết hạn cùng lúc, 3.000 request đồng thời cùng gọi xuống LLM/DB làm hệ thống quá tải. Hiện tượng này và cách giảm thiểu là:',
    ['Memory leak — khởi động lại server', 'Cache stampede — dùng khoá để chỉ một request làm mới cache, hoặc làm mới sớm/TTL ngẫu nhiên', 'Deadlock — tăng số luồng', 'Race condition — bỏ cache'], 1,
    'Cache stampede (thundering herd): tránh để mọi request cùng tính lại; dùng single-flight lock, làm mới trước khi hết hạn, jitter TTL.');
  M('B62', T8, 1, 'Trong Git, lệnh nào đẩy các commit cục bộ lên kho từ xa (remote)?',
    ['git commit', 'git push', 'git pull', 'git clone'], 1, 'commit lưu cục bộ; push đẩy lên remote; pull = fetch + merge từ remote về.');
})();
