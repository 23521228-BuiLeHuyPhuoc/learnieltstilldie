var QB = window.QB = window.QB || { mcq: [], essays: [], notes: {} };

/* Kiến thức cô đọng theo 4 module. Viết bằng markdown rút gọn (xem js/core.js). */

QB.notes.A = `
## 1. Phần trăm, tỉ lệ, trung bình có trọng số

- Tăng a% rồi giảm a% **không** về giá cũ: x·(1+a)(1−a) = x·(1−a²).
- Giảm liên tiếp a% rồi b%: còn lại (1−a)(1−b), không phải 1−a−b.
- **Điểm phần trăm ≠ phần trăm:** tỉ lệ lỗi từ 5% xuống 4% là giảm 1 điểm phần trăm, nhưng giảm 20% (tương đối).
- Trung bình có trọng số: x̄ = Σwᵢxᵢ / Σwᵢ. Gộp hai nhóm có tỉ lệ khác nhau phải cân theo **số lượng** mỗi nhóm, không lấy trung bình cộng hai tỉ lệ.
- **ROI** = (Lợi ích − Chi phí) / Chi phí. **Thời gian hoàn vốn** = Chi phí đầu tư / Lợi ích ròng mỗi tháng.
- **Giá trị kỳ vọng của quyết định:** E = Σ pᵢ·(lợi ích)ᵢ. So sánh các phương án bằng E (và rủi ro).

### Chi phí token & độ trễ của LLM
- Chi phí = (token vào × giá vào + token ra × giá ra) / 1.000.000 (khi giá tính theo USD/1M token) × số request.
- Agent nhiều bước: mỗi bước gửi lại toàn bộ ngữ cảnh trước đó → token vào **tăng dần** theo bước.
- Chạy **tuần tự**: tổng độ trễ = tổng các bước. Chạy **song song**: độ trễ = bước chậm nhất.
- Thời gian sinh ≈ TTFT (time-to-first-token) + số token ra / tốc độ (token/giây).

## 2. Xác suất cơ bản

- **Biến cố đối:** P(Ā) = 1 − P(A). Gặp chữ "**ít nhất một**" → tính 1 − P(không có cái nào).
- n lần độc lập, mỗi lần thành công p: P(ít nhất 1 lần) = 1 − (1−p)ⁿ. Chuỗi n bước đều phải đúng: pⁿ.
- **Độc lập:** P(A∩B) = P(A)·P(B). **Xung khắc:** P(A∪B) = P(A) + P(B). Tổng quát: P(A∪B) = P(A) + P(B) − P(A∩B).
- **Tổ hợp** C(n,k) = n! / (k!(n−k)!) — chọn không thứ tự. **Chỉnh hợp** A(n,k) = n!/(n−k)! — có thứ tự.
- Ví dụ: 1.000 ảnh, 200 ảnh đoán sai. Chọn 2 ảnh, P(cả 2 sai) = C(200,2)/C(1000,2) = 19.900/499.500 ≈ 0,0398 → P(ít nhất 1 đúng) ≈ 0,960.

## 3. Xác suất có điều kiện & Bayes

- P(A|B) = P(A∩B) / P(B).
- **Công thức xác suất toàn phần:** P(B) = P(B|A)P(A) + P(B|Ā)P(Ā).
- **Bayes:** P(A|B) = P(B|A)·P(A) / P(B).
- **Bẫy tỉ lệ nền thấp (base rate):** bệnh hiếm 1%, test nhạy 99%, báo nhầm 5% → P(bệnh | dương tính) = 0,99·0,01 / (0,99·0,01 + 0,05·0,99) ≈ 0,167 (chỉ ~17%!).
- Mẹo tính nhanh: giả sử có 10.000 người, đếm số người trong từng ô của bảng 2×2.

> **Bẫy:** P(A|B) ≠ P(B|A). "Độ nhạy 99%" là P(dương | bệnh), không phải P(bệnh | dương).

## 4. Biến ngẫu nhiên, kỳ vọng, phương sai

- E[X] = Σ xᵢ·pᵢ. Var(X) = E[X²] − (E[X])². Độ lệch chuẩn σ = √Var.
- **Biến đổi tuyến tính:** E[aX+b] = a·E[X] + b; Var(aX+b) = a²·Var(X) (cộng hằng số không làm đổi phương sai).
- X, Y **độc lập**: Var(X+Y) = Var(X) + Var(Y); Var(X−Y) = Var(X) + Var(Y) (vẫn là cộng!).
- Xúc xắc 6 mặt: E = 3,5; Var = 35/12 ≈ 2,917; σ ≈ 1,708.

| Phân phối | Dùng khi | Kỳ vọng | Phương sai |
|---|---|---|---|
| Bernoulli(p) | 1 lần thử có/không | p | p(1−p) |
| Nhị thức B(n,p) | số lần thành công trong n lần độc lập | np | np(1−p) |
| Poisson(λ) | **đếm** số sự kiện trong khoảng cố định (rời rạc) | λ | λ |
| Mũ (rate λ) | **thời gian chờ** giữa 2 sự kiện Poisson (liên tục) | 1/λ | 1/λ² |
| Đều U(a,b) | mọi giá trị trong [a,b] như nhau | (a+b)/2 | (b−a)²/12 |
| Chuẩn N(μ,σ²) | tổng nhiều yếu tố nhỏ, sai số đo | μ | σ² |

- Poisson: P(X=k) = e^(−λ)·λᵏ/k!. P(X=0) = e^(−λ).
- Phân phối mũ **không nhớ**: P(chờ thêm t | đã chờ s) = P(chờ t).
- **Quy tắc 68–95–99,7:** trong khoảng μ±1σ, μ±2σ, μ±3σ có khoảng 68%, 95%, 99,7% dữ liệu.
- **z-score** = (x − μ)/σ.
- Nhị thức với n lớn, p nhỏ (np vừa phải) → xấp xỉ Poisson(λ = np). n lớn, np ≥ 5 và n(1−p) ≥ 5 → xấp xỉ chuẩn.

## 5. Thống kê & A/B test

- **Trung vị** bền với ngoại lai; **trung bình** bị kéo bởi giá trị cực lớn. Độ trễ hệ thống nên báo **p50/p95/p99**.
- **p95** = giá trị mà 95% quan sát nhỏ hơn hoặc bằng. SLO "p95 < 300ms" nghĩa là 95% request nhanh hơn 300ms.
- **Sai số chuẩn** SE = σ/√n. Muốn SE giảm một nửa phải tăng mẫu **gấp 4**.
- Khoảng tin cậy 95% ≈ ước lượng ± 1,96·SE. Với tỉ lệ p̂: SE = √(p̂(1−p̂)/n).
- **p-value:** xác suất thấy kết quả cực đoan như vậy (hoặc hơn) **nếu H₀ đúng**. p = 0,03 **không** có nghĩa "xác suất H₀ đúng là 3%".
- **Sai lầm loại I (α):** bác bỏ H₀ khi H₀ đúng (báo động giả). **Loại II (β):** không bác bỏ H₀ khi H₀ sai (bỏ sót). **Power = 1 − β**.
- **Cỡ mẫu** tỉ lệ nghịch với MDE²: muốn phát hiện hiệu ứng nhỏ bằng một nửa → cần gấp 4 lần mẫu.
- **Đa kiểm định:** kiểm 20 chỉ số với α = 0,05 → kỳ vọng ~1 chỉ số "có ý nghĩa" do may rủi. Sửa: Bonferroni (α/m).
- **Peeking:** xem kết quả mỗi ngày và dừng khi p < 0,05 làm tăng báo động giả.
- **SRM (sample ratio mismatch):** chia 50/50 mà thực tế lệch nhiều (ví dụ 52/48 với mẫu lớn) → lỗi phân nhóm, không tin kết quả.
- **Tương quan ≠ nhân quả.** Hệ số tương quan r ∈ [−1, 1] chỉ đo quan hệ tuyến tính.

## 6. Đại số tuyến tính

- Tích vô hướng a·b = Σaᵢbᵢ. Chuẩn ‖a‖ = √(a·a). **Cosine** = a·b / (‖a‖·‖b‖) ∈ [−1, 1]; = 0 khi vuông góc.
- Nhân ma trận: (m×n)·(n×p) = (m×p); số cột trái phải bằng số hàng phải. Phần tử (i,j) = hàng i của trái · cột j của phải.
- **Không giao hoán:** AB ≠ BA nói chung. (AB)ᵀ = BᵀAᵀ. (AB)⁻¹ = B⁻¹A⁻¹.
- Định thức 2×2: det [[a,b],[c,d]] = ad − bc. **Khả nghịch ⇔ det ≠ 0**. Nghịch đảo 2×2 = (1/det)·[[d,−b],[−c,a]].
- det(AB) = det(A)·det(B); det(Aᵀ) = det(A); **det(kA) = kⁿ·det(A)** với A cỡ n×n.
- **Vết** tr(A) = tổng đường chéo = **tổng trị riêng**; det(A) = **tích trị riêng**; tr(AB) = tr(BA).
- **Trị riêng / vector riêng:** Av = λv (v ≠ 0). Tìm λ từ det(A − λI) = 0. Ma trận tam giác: trị riêng = đường chéo.
- **Hạng (rank)** = số hàng (cột) độc lập tuyến tính. Ma trận n×n khả nghịch ⇔ rank = n.
- Các vector v₁…vₖ **độc lập tuyến tính** nếu c₁v₁+…+cₖvₖ = 0 chỉ có nghiệm toàn 0.
- **PCA:** chiếu dữ liệu (đã trừ trung bình) lên các vector riêng của ma trận hiệp phương sai; trị riêng lớn = hướng nhiều phương sai. Tỉ lệ phương sai giữ lại = Σλ chọn / Σλ tất cả.
- **SVD:** A = UΣVᵀ; giá trị kỳ dị σᵢ = √(trị riêng của AᵀA). Giữ k giá trị lớn nhất → xấp xỉ hạng k tốt nhất.
- Ma trận chuyển trạng thái **Markov**: mỗi hàng cộng bằng 1; phân phối sau 1 bước = π·P.
- **nn.Linear(in, out)** có in×out trọng số + out bias.

## 7. Giải tích & tối ưu

- Đạo hàm cơ bản: (xⁿ)' = nxⁿ⁻¹; (eˣ)' = eˣ; (ln x)' = 1/x; (uv)' = u'v + uv'.
- **Quy tắc chuỗi:** [f(g(x))]' = f'(g(x))·g'(x) — nền tảng của backpropagation.
- **Sigmoid** σ(x) = 1/(1+e⁻ˣ); σ'(x) = σ(x)(1−σ(x)), lớn nhất bằng 0,25 tại x = 0 → nhân nhiều lớp làm gradient nhỏ dần (vanishing).
- tanh' = 1 − tanh². ReLU' = 1 nếu x > 0, = 0 nếu x < 0.
- **Gradient** ∇f = vector các đạo hàm riêng; chỉ hướng tăng nhanh nhất. **Gradient descent:** θ ← θ − η·∇L(θ).
- **Learning rate:** quá lớn → loss dao động/tăng vọt/NaN; quá nhỏ → hội tụ chậm. Với hàm bậc hai có độ cong λ, cần η < 2/λ để không phân kỳ.
- **Momentum** làm mượt hướng đi (giảm zig-zag); **Adam** = momentum + tự điều chỉnh bước theo từng tham số.
- SGD/mini-batch: gradient nhiễu hơn nhưng rẻ và giúp thoát điểm yên ngựa.
- Cực trị hàm bậc hai ax² + bx + c tại x = −b/(2a).

### Softmax, cross-entropy, temperature
- softmax(zᵢ) = e^(zᵢ) / Σⱼ e^(zⱼ). Cộng cùng hằng số vào mọi logit không đổi kết quả.
- **Cross-entropy** với nhãn đúng có xác suất p: L = −ln p. p = 1 → L = 0; p nhỏ → L rất lớn.
- **Temperature T:** softmax(z/T). T < 1 → phân phối nhọn hơn (chắc chắn hơn); T > 1 → phẳng hơn (đa dạng hơn); T → 0 ≈ chọn argmax.
- Ví dụ: logits [ln 1, ln 2, ln 3] → xác suất [1/6, 2/6, 3/6].

## 8. Bảng công thức nhanh

| Cần tính | Công thức |
|---|---|
| Ít nhất 1 lần trong n lần | 1 − (1−p)ⁿ |
| Bayes | P(A∣B) = P(B∣A)·P(A) / P(B) |
| Var(aX+b) | a²Var(X) |
| SE | σ/√n |
| Cosine | a·b / (‖a‖‖b‖) |
| det(kA), A n×n | kⁿ det(A) |
| Sigmoid' | σ(1−σ) |
| GD | θ − η∇L |
| Cross-entropy | −ln p(nhãn đúng) |
| LoRA rank r cho W d×k | r(d + k) tham số |
`;

QB.notes.B = `
## 1. Python cốt lõi

- **Immutable:** int, float, str, tuple, frozenset. **Mutable:** list, dict, set.
- Slicing \`a[start:stop:step]\` — \`stop\` không lấy; chỉ số âm đếm từ cuối; \`a[::-1]\` đảo ngược; slicing tạo list mới (copy nông).
- \`//\` chia lấy phần nguyên (làm tròn xuống: \`-7 // 2 == -4\`), \`%\` lấy dư (cùng dấu số chia: \`-7 % 2 == 1\`), \`**\` lũy thừa.
- \`round(2.5) == 2\`, \`round(3.5) == 4\` (làm tròn về số chẵn).
- \`0.1 + 0.2 == 0.3\` là **False** (sai số dấu phẩy động) → dùng \`math.isclose\`.
- \`dict.get(k, default)\`, \`collections.Counter\`, \`defaultdict(list)\` để đếm/gom nhóm.
- Comprehension: \`[x*x for x in a if x % 2 == 0]\`, \`{k: v for k, v in pairs}\`, \`{x for x in a}\`.
- \`sorted(a, key=len, reverse=True)\` trả list mới; \`a.sort()\` sắp tại chỗ và trả về **None**. Sort của Python **ổn định**.
- \`enumerate\`, \`zip\` (dừng ở chuỗi ngắn nhất), \`any\`, \`all\`, \`map\`, \`filter\`.
- f-string: \`f"{x:.2f}"\`, \`f"{r:.1%}"\` (0.256 → 25.6%).

## 2. Bẫy kinh điển (rất hay ra)

~~~
def add(x, ds=[]):      # list mặc định được tạo MỘT lần
    ds.append(x)
    return ds
add(1); print(add(2))   # [1, 2]  (không phải [2])
~~~

- Sửa: \`def add(x, ds=None): ds = [] if ds is None else ds\`.
- \`b = a\` → **alias** (cùng đối tượng). \`a.copy()\` / \`a[:]\` / \`copy.copy(a)\` → **copy nông** (list con vẫn chung). \`copy.deepcopy(a)\` → độc lập hoàn toàn.
- \`[[0]*3]*2\` tạo 2 tham chiếu tới **cùng một** list con → sửa một hàng thì cả hai đổi. Dùng \`[[0]*3 for _ in range(2)]\`.
- \`is\` so sánh **danh tính**, \`==\` so sánh **giá trị**. Chỉ dùng \`is\` với \`None\`.
- **Late binding:** \`fs = [lambda: i for i in range(3)]\` → mọi hàm trả 2. Sửa: \`lambda i=i: i\`.
- **Generator chỉ duyệt được một lần:** \`g = (x for x in a); sum(g); sum(g)\` → lần 2 bằng 0.
- \`try/except/else/finally\`: \`finally\` luôn chạy; nếu \`finally\` có \`return\` thì nó ghi đè return trước đó.
- Thuộc tính lớp mutable dùng chung giữa mọi instance.
- Chuỗi bất biến: \`s.upper()\` trả chuỗi mới, không sửa \`s\`.
- \`int("3.5")\` lỗi ValueError; \`int(3.9) == 3\` (cắt bỏ phần thập phân).

## 3. Hàm, OOP, decorator

- \`*args\` gom tham số vị trí thành tuple, \`**kwargs\` gom tham số tên thành dict.
- Biến trong hàm mặc định là **cục bộ**; muốn gán biến toàn cục cần \`global\`, biến của hàm bao ngoài cần \`nonlocal\`.
- \`@property\` biến method thành thuộc tính đọc; \`@staticmethod\` không nhận self/cls; \`@classmethod\` nhận \`cls\` (dùng làm factory); \`@abstractmethod\` bắt lớp con override; \`@functools.lru_cache\` ghi nhớ kết quả.
- \`@dataclass\` tự sinh \`__init__\`, \`__repr__\`, \`__eq__\`.
- Kế thừa: \`super().__init__()\`; thứ tự tìm method theo MRO.

## 4. Độ phức tạp (Big-O)

| Thao tác | Độ phức tạp |
|---|---|
| \`x in list\` | O(n) |
| \`x in set\` / \`k in dict\` | O(1) trung bình |
| \`list.append\`, \`list.pop()\` | O(1) |
| \`list.insert(0, x)\`, \`list.pop(0)\` | O(n) → dùng \`collections.deque\` |
| Sắp xếp | O(n log n) |
| Tìm kiếm nhị phân trên mảng đã sắp | O(log n) |
| heapq push/pop | O(log n) |
| Hai vòng lặp lồng nhau trên n | O(n²) |

- Vòng lặp mà mỗi bước chia đôi n → O(log n). Vòng ngoài n, trong chia đôi → O(n log n).
- Mẹo: "tìm cặp có tổng = k" dùng set/dict → O(n) thay vì O(n²).
- Ước lượng thời gian: O(n²) với n = 10⁵ là 10¹⁰ phép → quá chậm; O(n log n) ≈ 1,7·10⁶ → nhanh.

## 5. Cấu trúc dữ liệu & giải thuật hay gặp

- **Stack** (LIFO): kiểm tra ngoặc hợp lệ, undo. **Queue** (FIFO, deque): BFS. **Heap**: top-k, lịch ưu tiên.
- **Hash map**: đếm tần suất, two-sum, loại trùng.
- **Two pointers / sliding window**: chuỗi con dài nhất, tổng dãy con.
- **Binary search**: tìm trong mảng đã sắp, tìm ngưỡng nhỏ nhất thoả điều kiện.
- **BFS** tìm đường ngắn nhất trên đồ thị không trọng số; **DFS** duyệt/đếm thành phần liên thông.
- Đệ quy: luôn có điều kiện dừng; quy hoạch động = đệ quy + nhớ kết quả.

## 6. NumPy

- \`a.shape\`, \`a.ndim\`, \`a.reshape(...)\` (−1 để tự suy ra), \`a.T\`.
- **axis:** \`a.sum(axis=0)\` cộng **theo cột** (gộp các hàng) → kết quả có số phần tử = số cột; \`axis=1\` cộng theo hàng.
- **Broadcasting:** so từ chiều cuối, hai chiều tương thích nếu bằng nhau hoặc một trong hai bằng 1. (3,1) + (4,) → (3,4). (3,2) + (3,) → **lỗi**.
- Phép \`*\` là nhân **từng phần tử**; nhân ma trận dùng \`@\` hoặc \`np.dot\`.
- Mask boolean: \`a[a > 0]\`; kết hợp điều kiện bằng \`&\`, \`|\`, \`~\` và **phải có ngoặc**: \`a[(a > 0) & (a < 5)]\`.
- Slicing trả **view** (sửa view là sửa mảng gốc); fancy/boolean indexing trả **copy**.
- Chuẩn hoá: \`(x - x.mean(axis=0)) / x.std(axis=0)\`; chuẩn hoá L2 từng hàng: \`x / np.linalg.norm(x, axis=1, keepdims=True)\`.
- \`np.argmax\`, \`np.where(cond, a, b)\`, \`np.unique(a, return_counts=True)\`, \`np.isnan\`, \`np.nanmean\`.

## 7. pandas

- \`df.loc[nhãn_hàng, nhãn_cột]\` theo **nhãn** (lát cắt bao gồm điểm cuối); \`df.iloc[i, j]\` theo **vị trí** (không bao gồm điểm cuối).
- Lọc: \`df[(df.age > 18) & (df.city == "HN")]\`; \`df[df.city.isin(["HN","HCM"])]\`; \`df.query("age > 18")\`.
- \`groupby\`:
  - \`.agg(...)\` / \`.sum()\` / \`.mean()\` → **thu gọn** mỗi nhóm còn 1 dòng.
  - \`.transform(...)\` → trả về **cùng số dòng** với bảng gốc (dùng tính tỉ trọng trong nhóm: \`df.x / df.groupby("g").x.transform("sum")\`).
  - \`.size()\` đếm cả NaN; \`.count()\` **bỏ qua NaN**.
- \`value_counts()\` đếm tần suất (mặc định bỏ NaN, sắp giảm dần); \`normalize=True\` cho tỉ lệ.
- NaN: \`isna()\`, \`fillna()\`, \`dropna()\`. \`mean()\` mặc định **bỏ qua NaN**; nếu \`fillna(0)\` trước thì trung bình bị kéo xuống.
- Cột int có NaN sẽ thành float; \`astype(int)\` trên cột có NaN → lỗi.
- \`merge(how="inner"|"left"|"right"|"outer", on=...)\`: khoá trùng ở cả hai bảng → số dòng **nhân lên**; cột trùng tên được thêm hậu tố \`_x\`, \`_y\`.
- \`pd.concat([df1, df2])\` nối theo hàng; \`axis=1\` nối theo cột.
- Thời gian: \`pd.to_datetime\`, \`df.set_index("ts").resample("1min").size()\`; giữ bản ghi mới nhất: \`sort_values("ts").drop_duplicates("user_id", keep="last")\`.
- \`apply\` chậm hơn phép toán vector hoá.

## 8. SQL

- Thứ tự thực thi logic: **FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT**.
- \`WHERE\` lọc **dòng** trước khi gom nhóm; \`HAVING\` lọc **nhóm** sau khi gom (dùng được hàm tổng hợp).
- \`COUNT(*)\` đếm mọi dòng; \`COUNT(col)\` bỏ dòng có col NULL; \`COUNT(DISTINCT col)\`.
- So sánh với NULL phải dùng \`IS NULL\` / \`IS NOT NULL\` (\`col = NULL\` luôn không đúng). \`AVG\` bỏ qua NULL.
- **INNER JOIN** chỉ giữ dòng khớp; **LEFT JOIN** giữ mọi dòng bảng trái (không khớp → NULL).
- **Bẫy:** LEFT JOIN rồi \`WHERE b.col = ...\` sẽ loại các dòng NULL → thành INNER JOIN. Đưa điều kiện vào \`ON\`.
- Window: \`ROW_NUMBER()\` (1,2,3,4), \`RANK()\` (1,2,2,4), \`DENSE_RANK()\` (1,2,2,3) với \`OVER (PARTITION BY ... ORDER BY ...)\`.
- Top-1 mỗi nhóm: \`ROW_NUMBER() OVER (PARTITION BY g ORDER BY x DESC) = 1\`.

## 9. Mẫu code viết tay (luyện viết trên giấy)

~~~
def metrics(y_true, y_pred):
    if len(y_true) != len(y_pred):
        raise ValueError("Độ dài không khớp")
    tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
    fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
    fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)
    tn = len(y_true) - tp - fp - fn
    acc = (tp + tn) / len(y_true) if y_true else 0.0
    prec = tp / (tp + fp) if tp + fp else 0.0
    rec = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
    return acc, prec, rec, f1
~~~

~~~
from collections import Counter
def top_k_words(text, k):
    words = [w.strip(".,!?").lower() for w in text.split()]
    return Counter(w for w in words if w).most_common(k)

def moving_average(a, w):
    out, s = [], 0
    for i, x in enumerate(a):
        s += x
        if i >= w:
            s -= a[i - w]
        if i >= w - 1:
            out.append(s / w)
    return out
~~~

- Khi viết tay: kiểm tra đầu vào rỗng, độ dài không khớp, chia cho 0; đặt tên biến rõ; nêu độ phức tạp.

## 10. Kỹ thuật phần mềm & hệ thống

- **Idempotency:** gọi lại nhiều lần cho cùng kết quả (dùng idempotency key cho thanh toán để retry không trừ tiền 2 lần).
- **Retry** với exponential backoff + jitter; chỉ retry lỗi tạm thời (timeout, 5xx, 429), không retry 4xx do dữ liệu sai.
- **Cache:** đặt TTL; tránh "cache stampede" (hàng nghìn request cùng lúc khi cache hết hạn) bằng khoá/làm mới sớm.
- **Rate limit** và **hàng đợi** để hấp thụ tải đột biến.
- HTTP: 200 OK, 201 Created, 400 Bad Request, 401 chưa xác thực, 403 không có quyền, 404 không tìm thấy, 429 quá nhiều request, 500 lỗi server, 503 dịch vụ không sẵn sàng.
- Code review: tách thay đổi nhỏ; test tự động; test "chập chờn" (flaky) phải sửa, không bỏ qua.
- Git: \`commit\` lưu thay đổi cục bộ, \`push\` đẩy lên remote, \`pull\` = fetch + merge, \`branch\` để làm tính năng riêng.
`;

QB.notes.C = `
## 1. Các loại bài toán học máy

| Loại | Dữ liệu | Ví dụ |
|---|---|---|
| Hồi quy (supervised) | có nhãn, nhãn là **số thực** | dự đoán giá nhà, doanh thu |
| Phân loại (supervised) | có nhãn, nhãn là **lớp** | spam/không spam, phân loại ảnh |
| Phân cụm (unsupervised) | **không nhãn** | phân khúc khách hàng (K-means) |
| Giảm chiều (unsupervised) | không nhãn | PCA, t-SNE để trực quan hoá |
| Phát hiện bất thường | ít/không nhãn | gian lận, lỗi máy móc |
| Học tăng cường (RL) | **phần thưởng** từ môi trường | robot, game, tối ưu chiến lược |
| Tự giám sát (self-supervised) | nhãn tự tạo từ dữ liệu | LLM đoán token tiếp theo |

## 2. Quy trình & chia dữ liệu

- Quy trình: xác định bài toán & metric → thu thập/làm sạch dữ liệu → chia train/validation/test → baseline → huấn luyện → đánh giá → triển khai → giám sát.
- **Train** để học, **validation** để chọn mô hình/siêu tham số, **test** chỉ dùng **một lần** cuối cùng.
- Dữ liệu mất cân bằng → **stratified split**. Dữ liệu chuỗi thời gian → chia **theo thời gian** (train quá khứ, test tương lai), không xáo trộn.
- **K-fold cross-validation:** chia k phần, lần lượt lấy 1 phần làm validation → ước lượng ổn định hơn.

## 3. Overfitting, underfitting, bias–variance

| Hiện tượng | Train | Validation | Cách xử lý |
|---|---|---|---|
| Underfitting (bias cao) | kém | kém | mô hình phức tạp hơn, thêm đặc trưng, train lâu hơn, giảm regularization |
| Overfitting (variance cao) | rất tốt | kém | thêm dữ liệu, regularization (L1/L2, dropout), early stopping, augmentation, mô hình đơn giản hơn |
| Vừa khớp | tốt | tốt | — |

- **L1 (Lasso)** đẩy nhiều trọng số về đúng 0 → chọn đặc trưng. **L2 (Ridge)** làm trọng số nhỏ đều.
- **Dropout:** tắt ngẫu nhiên neuron khi train. **Early stopping:** dừng khi validation loss bắt đầu tăng.

## 4. Rò rỉ dữ liệu (data leakage)

- Dấu hiệu: điểm offline **cao bất thường** (AUC 0,99) nhưng chạy thật kém.
- Nguyên nhân hay gặp: đặc trưng chứa thông tin tương lai hoặc chính nhãn (ví dụ "ngày hoàn tiền" khi dự đoán khách có hoàn tiền không); **fit scaler/imputer trên toàn bộ dữ liệu** trước khi chia; xáo trộn chuỗi thời gian; cùng một người dùng xuất hiện ở cả train và test.
- Cách tránh: chia dữ liệu **trước**, mọi bước tiền xử lý chỉ fit trên train (dùng Pipeline); chia theo thời gian/nhóm.

## 5. Chỉ số đánh giá

- Ma trận nhầm lẫn: TP, FP, FN, TN.
- **Accuracy** = (TP+TN)/tổng — gây hiểu lầm khi dữ liệu mất cân bằng (99% âm tính → đoán toàn âm vẫn 99%).
- **Precision** = TP/(TP+FP): trong số báo dương, bao nhiêu đúng. Ưu tiên khi **báo nhầm tốn kém** (lọc spam, khoá tài khoản).
- **Recall** = TP/(TP+FN): trong số dương thật, bắt được bao nhiêu. Ưu tiên khi **bỏ sót nguy hiểm** (ung thư, gian lận).
- **F1** = 2PR/(P+R) — trung bình điều hoà, cân bằng hai cái.
- Hạ ngưỡng quyết định → recall tăng, precision thường giảm (và ngược lại).
- **ROC-AUC:** xác suất mô hình xếp một mẫu dương ngẫu nhiên cao hơn một mẫu âm ngẫu nhiên; 0,5 = đoán bừa. Với dữ liệu rất mất cân bằng nên xem thêm **PR-AUC**.
- Hồi quy: **MAE** (trung bình |sai số|, bền với ngoại lai), **RMSE** (phạt nặng sai số lớn, ≥ MAE), **R²** (tỉ lệ phương sai giải thích được).

## 6. Thuật toán cổ điển

- **Hồi quy tuyến tính:** ŷ = wx + b, tối thiểu MSE. **Logistic regression:** sigmoid(wx + b) → xác suất, dùng cho **phân loại**; loss là log-loss.
- **Softmax regression:** logistic cho nhiều lớp.
- **KNN:** dự đoán theo k láng giềng gần nhất; không có giai đoạn huấn luyện; **phải chuẩn hoá đặc trưng**; k nhỏ → overfit, k lớn → underfit.
- **Naive Bayes:** giả định các đặc trưng độc lập có điều kiện theo lớp; nhanh, tốt cho văn bản.
- **Cây quyết định:** dễ giải thích, dễ overfit. **Random Forest** (bagging nhiều cây) giảm variance. **Gradient Boosting** (XGBoost, LightGBM) xây cây tuần tự sửa lỗi cây trước → mạnh với dữ liệu bảng.
- **SVM:** tìm siêu phẳng có lề lớn nhất; **kernel trick** để phân tách phi tuyến.
- **K-means:** gán điểm về tâm gần nhất, cập nhật tâm; phải chọn k trước (elbow, silhouette); nhạy với khởi tạo và thang đo.
- **Hệ gợi ý:** lọc cộng tác (dựa trên hành vi người dùng tương tự), dựa trên nội dung, phân rã ma trận; vấn đề **cold start** (người/món mới) và **popularity bias**.

## 7. Deep learning

- Neuron: y = f(w·x + b). Hàm kích hoạt: **ReLU** (phổ biến, tránh vanishing), sigmoid/tanh (dễ vanishing), softmax (lớp ra nhiều lớp).
- **Backpropagation:** dùng quy tắc chuỗi tính gradient từ lớp ra ngược về lớp vào.
- **Vanishing gradient:** gradient nhỏ dần qua nhiều lớp → lớp đầu học chậm. Giải pháp: ReLU, khởi tạo tốt, BatchNorm, **kết nối tắt (residual)**, LSTM/GRU cho chuỗi.
- **CNN:** tích chập chia sẻ trọng số, bắt đặc trưng cục bộ; pooling giảm kích thước. Số tham số một lớp conv = (k×k×C_in + 1)×C_out. Kích thước ra = (W − K + 2P)/S + 1.
- **RNN** xử lý chuỗi theo từng bước, khó nhớ phụ thuộc xa. **LSTM** có **cell state** và các cổng (quên, vào, ra) → gradient đi qua phép cộng nên ít bị triệt tiêu.
- **Transformer:** self-attention; Attention(Q,K,V) = softmax(QKᵀ/√d)·V; xử lý song song toàn chuỗi; chi phí attention **O(n²)** theo độ dài ngữ cảnh n. Cần **positional encoding** vì attention không biết thứ tự.
- **Embedding:** vector biểu diễn ý nghĩa; câu gần nghĩa có cosine cao.
- **Transfer learning:** dùng mô hình đã huấn luyện sẵn, tinh chỉnh trên dữ liệu nhỏ của mình.

## 8. Thị giác máy tính (CV)

- Phân loại ảnh (cả ảnh 1 nhãn), **phát hiện đối tượng** (hộp + nhãn: YOLO, Faster R-CNN), **phân đoạn** (nhãn từng pixel), OCR, nhận diện khuôn mặt.
- **IoU** = diện tích giao / diện tích hợp của 2 hộp. **NMS** loại các hộp trùng nhau. **mAP** đánh giá phát hiện đối tượng.
- **Data augmentation:** lật, xoay, cắt, đổi sáng → giảm overfit. Không lật ảnh khi nghĩa thay đổi (chữ, biển báo trái/phải).

## 9. LLM

- **Token** ≈ một phần của từ (tiếng Việt thường tốn nhiều token hơn tiếng Anh). **Context window** = số token tối đa vào + ra.
- Huấn luyện: pre-training (đoán token tiếp) → SFT (học làm theo chỉ dẫn) → RLHF/DPO (căn chỉnh theo sở thích con người).
- **Temperature** thấp (0–0,3) cho trích xuất, phân loại, JSON; cao hơn cho sáng tác. **top-p** giới hạn tập token được lấy mẫu. **max_tokens** quá nhỏ → câu trả lời bị cắt (JSON hỏng).
- **Ảo giác (hallucination):** sinh thông tin sai nhưng tự tin → giảm bằng RAG, yêu cầu trích dẫn, cho phép trả lời "không biết", kiểm chứng.
- Prompt: vai trò (system), chỉ dẫn rõ, ví dụ (few-shot), định dạng đầu ra (JSON schema), chia nhỏ bước (chain-of-thought), ràng buộc.
- **Chọn giải pháp:** quy tắc cố định/cần giải trình chặt → rule; dữ liệu bảng có nhãn → ML cổ điển; văn bản tự do → LLM; kiến thức riêng, **hay thay đổi** → **RAG**; cần đổi **phong cách/định dạng/hành vi** ổn định → fine-tune.
- **LoRA:** đóng băng W, học ΔW = B·A với rank r nhỏ → số tham số r(d+k), rẻ hơn rất nhiều. **QLoRA** = LoRA trên mô hình lượng tử hoá 4-bit.
- **Bộ nhớ trọng số** ≈ số tham số × số byte: 7B × 2 byte (FP16) ≈ 14 GB; INT8 ≈ 7 GB; INT4 ≈ 3,5 GB (chưa tính KV cache).
- **KV cache** lưu key/value các token trước để sinh nhanh hơn; tăng theo độ dài ngữ cảnh.
- **SLM (mô hình nhỏ)** rẻ, nhanh, chạy được on-device; đủ tốt cho tác vụ hẹp khi kết hợp RAG/fine-tune.

## 10. RAG (Retrieval-Augmented Generation)

- Pipeline: tài liệu → **chunk** (chia đoạn, có chồng lấn) → embedding → vector DB → truy vấn: embed câu hỏi → tìm top-k → (rerank) → nhét vào prompt → LLM trả lời kèm trích dẫn.
- Chunk quá to → nhiễu, tốn token; quá nhỏ → mất ngữ cảnh.
- **Hybrid search** = BM25 (khớp từ khoá, tốt với mã lỗi/mã sản phẩm hiếm) + dense (khớp ngữ nghĩa); gộp bằng RRF. **Reranker** (cross-encoder) sắp lại top-k cho chính xác hơn.
- **Metadata filter** (phiên bản, phòng ban, ngày) tránh lấy tài liệu cũ/không có quyền.
- Đổi embedding model → phải **index lại toàn bộ**.
- Đánh giá truy hồi: **recall@k** (có lấy được đoạn đúng trong top-k không), **MRR** (trung bình 1/vị trí của kết quả đúng đầu tiên), nDCG. Đánh giá sinh: **faithfulness** (câu trả lời có căn cứ trong ngữ cảnh), answer relevance.

## 11. AI Agent

- Agent = LLM + **công cụ (tool)** + vòng lặp: suy nghĩ → gọi tool → nhận kết quả → … → trả lời (ReAct).
- **LLM không tự chạy hàm:** nó sinh ra tên tool + tham số (JSON); **ứng dụng** của bạn thực thi và gửi kết quả lại.
- Rủi ro: lặp vô hạn, gọi sai tham số, hành động nguy hiểm. Kiểm soát: **giới hạn số bước**, timeout, **validate tham số**, **quyền tối thiểu**, nhật ký (log), **human-in-the-loop** cho hành động không đảo ngược được (hoàn tiền, xoá dữ liệu, gửi email hàng loạt).
- Bộ nhớ: ngắn hạn (lịch sử hội thoại), dài hạn (lưu vào DB/vector store).

## 12. MLOps & triển khai

- Version hoá **code + dữ liệu + mô hình + cấu hình**; dùng Docker để tái lập môi trường; không dùng alias "latest" khi cần tái lập.
- Triển khai an toàn: **shadow** (chạy song song, không trả kết quả cho người dùng) → **canary** (cho một phần nhỏ traffic) → mở rộng dần; luôn có **rollback**.
- "Quy tắc số 3": quan sát 0 lỗi trên n request → cận trên 95% của tỉ lệ lỗi ≈ 3/n.
- Giám sát: độ trễ, lỗi, chi phí; **data drift** (phân phối đầu vào đổi), **concept drift** (quan hệ đầu vào → nhãn đổi); **PSI** đo mức lệch phân phối; **training–serving skew** (xử lý đặc trưng khác nhau giữa lúc train và lúc chạy).
- Khi accuracy production giảm: log đầu vào/đầu ra/phản hồi → so phân phối với tập train → tìm nguyên nhân → thu thập & gán nhãn dữ liệu mới (ưu tiên mẫu mô hình kém tự tin) → retrain → đánh giá lại → triển khai dần.
- Đánh giá LLM: **golden set** (bộ câu hỏi chuẩn có đáp án), **eval gate** trước khi phát hành, **LLM-as-judge** (cẩn thận thiên lệch: thích câu dài, thích vị trí đầu, thích câu do chính nó viết → đổi vị trí, đối chiếu với người chấm).
- **Định luật Little:** số request đang xử lý = tốc độ đến × thời gian xử lý.

## 13. Tư duy sản phẩm AI

- **Problem-first:** bắt đầu từ vấn đề kinh doanh và người dùng, không phải từ mô hình. Hỏi: có cần AI không? Rule đơn giản có đủ không?
- Xây **baseline** đơn giản trước, đo, rồi mới phức tạp hoá.
- Hai lớp chỉ số: **chỉ số mô hình** (accuracy, F1, latency) và **chỉ số kinh doanh** (doanh thu, tỉ lệ chuyển đổi, thời gian xử lý, mức hài lòng). Offline tốt chưa chắc online tốt → cần **A/B test**.
- Cân nhắc **chi phí – độ trễ – chất lượng**: mô hình nhỏ + RAG + cache thường đủ tốt và rẻ hơn mô hình lớn nhất.
- Cold start, phản hồi người dùng, giải thích được (SHAP, giải thích phản thực "nếu thu nhập cao hơn X thì được duyệt"), con người giám sát ở quyết định quan trọng.
- Đo **adoption**: người dùng có thật sự dùng tính năng không, dùng lặp lại không.
`;

QB.notes.D = `
## 1. Mệnh đề kéo theo

- "Nếu P thì Q" (P → Q) **chỉ sai** khi P đúng mà Q sai.
- **Tương đương:** phản đảo ¬Q → ¬P. **Không tương đương:** đảo Q → P và phản ¬P → ¬Q.
- Suy luận đúng: **Modus ponens** (P → Q, P ⇒ Q); **Modus tollens** (P → Q, ¬Q ⇒ ¬P).
- Ngụy biện: **khẳng định hậu kiện** (P → Q, Q ⇒ P ✗); **phủ định tiền kiện** (P → Q, ¬P ⇒ ¬Q ✗).
- "P chỉ khi Q" = P → Q. "P nếu và chỉ nếu Q" = hai chiều. "Không P thì không Q" = Q → P.

## 2. Phủ định & lượng từ

- ¬(Mọi x đều P) = **Có ít nhất một** x không P. ¬(Có x mà P) = **Mọi** x đều không P.
- De Morgan: ¬(A ∧ B) = ¬A ∨ ¬B; ¬(A ∨ B) = ¬A ∧ ¬B.
- Phủ định của "Tất cả mô hình đều chính xác" là "Có ít nhất một mô hình không chính xác" (không phải "Tất cả đều không chính xác").

## 3. Bài 4 thẻ (Wason) & kiểm tra quy tắc

- Quy tắc "Nếu P thì Q": chỉ cần lật thẻ **có P** và thẻ **không có Q**. Thẻ có Q và thẻ không P không thể vi phạm quy tắc.
- Ví dụ: "Nếu giao dịch > 50 triệu thì phải có duyệt cấp 2". Cần kiểm tra: giao dịch > 50 triệu, và giao dịch **không có** duyệt cấp 2.

## 4. Suy luận & đếm

- "Chỉ một người nói thật": thử lần lượt giả sử từng người nói thật, tìm trường hợp không mâu thuẫn.
- Bảng chân trị với 3 mệnh đề có 2³ = 8 dòng.
- **Nguyên lý Dirichlet (chuồng bồ câu):** n+1 vật vào n hộp → có hộp chứa ≥ 2 vật.
- Đếm: quy tắc nhân (các bước liên tiếp), quy tắc cộng (các trường hợp rời nhau), loại trừ: |A∪B| = |A| + |B| − |A∩B|.
- Dãy số: hiệu không đổi (cấp số cộng), tỉ số không đổi (cấp số nhân), hiệu của hiệu, bình phương/lập phương, Fibonacci, hai dãy xen kẽ.

## 5. Ngụy biện & thiên lệch thống kê

| Tên | Mô tả ngắn |
|---|---|
| Post hoc | "B xảy ra sau A nên A gây ra B" |
| Tương quan ≠ nhân quả | hai biến cùng tăng có thể do **biến gây nhiễu** (kem & đuối nước đều tăng vào mùa hè) |
| Thiên lệch người sống sót | chỉ nhìn đối tượng "còn lại" (máy bay trở về, startup thành công) |
| Thiên lệch chọn mẫu | mẫu không đại diện (khảo sát online để đo người không dùng internet) |
| Nghịch lý Simpson | xu hướng ở từng nhóm đảo ngược khi gộp nhóm (do tỉ trọng nhóm khác nhau) |
| Bỏ qua tỉ lệ nền | quên mức phổ biến gốc khi diễn giải kết quả test |
| Thiên kiến xác nhận | chỉ tìm bằng chứng ủng hộ điều mình tin |
| Hồi quy về trung bình | sau kết quả cực đoan, lần sau thường gần trung bình hơn (không phải do can thiệp) |
| Ngụy biện người rơm | bóp méo lập luận đối phương rồi bác bỏ |
| Công kích cá nhân | tấn công người nói thay vì lập luận |
| Song đề giả | chỉ đưa ra 2 lựa chọn khi còn nhiều lựa chọn khác |
| Dốc trượt | "nếu cho A thì chắc chắn sẽ tới Z" không có căn cứ |
| Khái quát vội vàng | kết luận từ vài ví dụ |

## 6. Đạo đức AI — các nguyên tắc

- **Công bằng:** không phân biệt đối xử theo giới tính, dân tộc, vùng miền… Nguồn thiên lệch: dữ liệu lịch sử, mẫu không đại diện, đặc trưng đại diện gián tiếp (mã bưu chính thay cho dân tộc), nhãn do người gán có định kiến.
- **Chỉ số công bằng:** demographic parity (tỉ lệ được chọn bằng nhau giữa các nhóm); **equal opportunity** (TPR bằng nhau); **equalized odds** (TPR và FPR bằng nhau); **quy tắc 4/5**: tỉ lệ chọn nhóm thấp / nhóm cao < 0,8 là dấu hiệu tác động bất lợi.
- Bỏ cột "giới tính" **không đủ** để công bằng (vẫn còn biến đại diện) — phải đo theo nhóm.
- **Minh bạch & giải thích được:** người bị ảnh hưởng cần biết lý do quyết định và cách khiếu nại.
- **Trách nhiệm giải trình:** con người/tổ chức chịu trách nhiệm, không đổ cho "AI quyết định".
- **Con người giám sát (human oversight):** tránh "rubber-stamp" — người duyệt đồng ý 99% mà không xem kỹ thì không còn là giám sát thật.
- **An toàn & bảo mật, quyền riêng tư, bền vững, tôn trọng bản quyền.**

## 7. Dữ liệu cá nhân ở Việt Nam

- **Nghị định 13/2023/NĐ-CP** về bảo vệ dữ liệu cá nhân (hiệu lực từ 1/7/2023). **Luật Bảo vệ dữ liệu cá nhân 2025** có hiệu lực từ 1/1/2026 (kế thừa và nâng các quy định lên tầm luật).
- **Dữ liệu cơ bản:** họ tên, ngày sinh, giới tính, địa chỉ, số điện thoại, số CCCD, ảnh, tình trạng hôn nhân, tài khoản số…
- **Dữ liệu nhạy cảm:** quan điểm chính trị, tôn giáo; tình trạng sức khoẻ; nguồn gốc chủng tộc, dân tộc; dữ liệu di truyền; **dữ liệu sinh trắc học**; đời sống/xu hướng tình dục; dữ liệu tội phạm; thông tin khách hàng của tổ chức tín dụng (tài khoản, giao dịch); **dữ liệu vị trí** xác định qua dịch vụ định vị…
- **Nguyên tắc chính:** xử lý hợp pháp; chủ thể được biết; **chỉ dùng đúng mục đích** đã thông báo; **thu thập tối thiểu**, phù hợp mục đích; chính xác, cập nhật; bảo mật; chỉ lưu trong thời gian cần thiết; bên kiểm soát chịu trách nhiệm.
- **Sự đồng ý** phải tự nguyện, rõ ràng, cụ thể cho từng mục đích; **im lặng hoặc không phản hồi không phải là đồng ý**; chủ thể có quyền rút lại đồng ý, yêu cầu xem, sửa, xoá dữ liệu.
- Dùng dữ liệu cho **mục đích mới** (ví dụ dữ liệu chăm sóc khách hàng để huấn luyện mô hình quảng cáo) cần cơ sở pháp lý/đồng ý mới.
- **Băm số điện thoại không phải ẩn danh hoàn toàn** (vẫn dò ngược được vì không gian số nhỏ) → coi là dữ liệu bút danh, vẫn phải bảo vệ.

## 8. EU AI Act — phân tầng rủi ro

| Mức | Ví dụ | Nghĩa vụ |
|---|---|---|
| Không chấp nhận được (cấm) | chấm điểm xã hội, thao túng hành vi gây hại, nhận diện cảm xúc ở nơi làm việc/trường học, thu thập ảnh khuôn mặt tràn lan | cấm |
| Rủi ro cao | chấm điểm tín dụng, tuyển dụng, chấm thi, thiết bị y tế, hạ tầng trọng yếu | quản lý rủi ro, dữ liệu chất lượng, tài liệu kỹ thuật, con người giám sát, đăng ký |
| Rủi ro hạn chế | chatbot, deepfake | **minh bạch**: báo cho người dùng biết đang nói chuyện với AI, gắn nhãn nội dung do AI tạo |
| Tối thiểu | lọc spam, AI trong game | không có nghĩa vụ đặc biệt |

## 9. An toàn ứng dụng LLM (OWASP Top 10 cho LLM)

- **Prompt injection:** trực tiếp (người dùng gõ "bỏ qua mọi chỉ dẫn trước") hoặc **gián tiếp** (lệnh ẩn trong trang web/tài liệu/email mà mô hình đọc, ví dụ chữ trắng trên nền trắng). Phòng: tách dữ liệu khỏi chỉ dẫn, coi nội dung ngoài là không tin cậy, giới hạn quyền tool, xác nhận của con người cho hành động nhạy cảm.
- **Xử lý đầu ra không an toàn:** chèn trực tiếp output của LLM vào \`innerHTML\`, SQL, shell → XSS/injection. Phải escape/validate.
- **Quyền hạn quá mức (excessive agency):** agent có tool gửi email/xoá dữ liệu mà không giới hạn.
- **Lộ thông tin nhạy cảm**, lộ system prompt, đầu độc dữ liệu, chuỗi cung ứng (mô hình/thư viện không rõ nguồn), tiêu thụ tài nguyên không giới hạn (chi phí bùng nổ), thông tin sai lệch.
- Không dán **mã nguồn/dữ liệu mật của công ty** vào công cụ AI công cộng chưa được phê duyệt.

## 10. Tình huống ứng xử nơi làm việc

Nguyên tắc trả lời câu tình huống (đề thường cho 4 phương án, chọn cách **chuyên nghiệp, minh bạch, có trách nhiệm**):
- **Mắc lỗi:** nhận lỗi sớm, báo cáo trung thực, đề xuất cách khắc phục, rút kinh nghiệm — không giấu, không đổ lỗi.
- **Phát hiện rủi ro** (lỗi mô hình, thiên lệch, lộ dữ liệu) sát ngày ra mắt: báo ngay cho người phụ trách kèm bằng chứng và mức độ ảnh hưởng, đề xuất phương án (hoãn, giảm phạm vi, thêm kiểm soát) — không im lặng cho kịp tiến độ.
- **Bảo mật:** tuân thủ NDA, không chia sẻ dữ liệu/mã nguồn, không dùng tài khoản chung, xin quyền đúng quy trình.
- **Code do AI sinh:** phải đọc hiểu, review, test trước khi đưa vào; chịu trách nhiệm như code tự viết.
- **Không chắc chắn:** hỏi lại, nói rõ giới hạn hiểu biết thay vì đoán.
- **Mâu thuẫn trong nhóm:** trao đổi trực tiếp, dựa trên dữ liệu và mục tiêu chung; leo thang khi cần.
- **Deadline gấp:** ưu tiên việc quan trọng, thông báo sớm nếu có nguy cơ trễ, thương lượng phạm vi.
- **Văn hoá tốc độ – hiệu quả:** chủ động, làm được việc, đo được kết quả.

## 11. Khung năng lực SFIA

- SFIA (Skills Framework for the Information Age) mô tả kỹ năng theo **7 cấp độ trách nhiệm**: 1 Làm theo · 2 Hỗ trợ · 3 **Áp dụng** · 4 **Tạo điều kiện** · 5 **Đảm bảo, tư vấn** · 6 Khởi xướng, gây ảnh hưởng · 7 Định hướng chiến lược.
- Cấp 3: làm việc theo hướng dẫn chung, áp dụng phương pháp chuẩn. Cấp 4: tự chủ trong bối cảnh phức tạp, có thể hướng dẫn người khác. Cấp 5: chịu trách nhiệm kết quả, tư vấn chuyên môn.
- Chương trình AI Thực Chiến thiết kế theo SFIA, đánh giá định kỳ theo năng lực kỹ thuật, chất lượng sản phẩm, làm việc nhóm, kỷ luật và hiệu quả triển khai.
`;
