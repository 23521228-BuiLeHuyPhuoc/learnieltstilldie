/* Phần 1 · C/C++ nền tảng & bộ nhớ. Chữ ¦ = dấu ` (đổi khi dựng). Code viết bằng R`…` (String.raw) để giữ "\n". */
'use strict';
const R = String.raw;

module.exports = [
  // ---------------------------------------------------------------- 1
  {
    id: 'bo-nho',
    part: 'core',
    title: 'Bộ nhớ của chương trình: Stack, Heap, Data, BSS, Text',
    minutes: 20,
    hook: 'Câu mở màn quen thuộc của vòng phỏng vấn C++: "Biến này nằm ở đâu trong bộ nhớ?". Trả lời được thì người phỏng vấn biết bạn hiểu chương trình chạy thật thế nào, không chỉ thuộc cú pháp.',
    goals: [
      'Kể đúng 5 vùng nhớ Text, Data, BSS, Heap, Stack và mỗi vùng chứa gì',
      'Chỉ ra biến toàn cục, biến cục bộ, biến static và vùng nhớ new/malloc nằm ở đâu',
      'So sánh stack và heap: tốc độ, kích thước, ai giải phóng, lỗi hay gặp',
      'Biết biến nào tự bằng 0, biến nào chứa giá trị rác nếu không khởi tạo',
    ],
    sections: [
      {
        type: 'text', title: 'Bức tranh tổng thể',
        md: R`Khi bạn chạy một chương trình, hệ điều hành cấp cho tiến trình (process) một **không gian địa chỉ ảo** riêng, chia thành nhiều vùng. Mỗi vùng giữ một loại dữ liệu và có "tuổi thọ" khác nhau:
- **Text**: mã máy của các hàm. Chỉ đọc, ghi vào là bị hệ điều hành chặn.
- **Data**: biến toàn cục và biến ¦static¦ **có giá trị đầu khác 0**.
- **BSS**: biến toàn cục và biến ¦static¦ **chưa gán hoặc gán bằng 0**. Lúc chạy được xóa về 0.
- **Heap**: vùng nhớ cấp phát động bằng ¦new¦ / ¦malloc¦. Sống tới khi bạn giải phóng.
- **Stack**: biến cục bộ, tham số, địa chỉ trả về của từng lời gọi hàm. Tự thu hồi khi hàm kết thúc. Mỗi luồng (thread) có một stack riêng.`,
      },
      {
        type: 'diagram', title: 'Sơ đồ không gian địa chỉ (điển hình trên Linux)',
        art: R`  Địa chỉ cao
 ┌────────────────────────────┐
 │ Stack   ↓ (lớn dần xuống)   │  biến cục bộ, tham số, địa chỉ trả về
 │                            │
 │        ... trống ...       │
 │                            │
 │ Heap    ↑ (lớn dần lên)     │  new / malloc
 ├────────────────────────────┤
 │ BSS                        │  int g;  static int cnt = 0;   (tự = 0)
 ├────────────────────────────┤
 │ Data                       │  int g = 5;  static int s = 7;
 ├────────────────────────────┤
 │ .rodata (hằng chỉ đọc)      │  chuỗi "hello", hằng toàn cục
 │ Text (mã máy)              │  code của main(), các hàm
 └────────────────────────────┘
  Địa chỉ thấp`,
        md: 'Vị trí và chiều lớn của từng vùng là chuyện của hệ điều hành và trình biên dịch, không do chuẩn C++ quy định. Khi trả lời, nói "thường thì" là chuẩn xác.',
      },
      {
        type: 'table', title: 'Mỗi vùng chứa gì, sống bao lâu',
        head: ['Vùng', 'Chứa gì', 'Cấp và thu hồi', 'Lưu ý'],
        rows: [
          ['Text', 'mã máy của các hàm', 'nạp khi chạy, chỉ đọc', 'ghi vào → segmentation fault'],
          ['.rodata', 'chuỗi hằng ¦"abc"¦, hằng toàn cục', 'nạp khi chạy, chỉ đọc', 'sửa chuỗi hằng là undefined behavior'],
          ['Data', '¦int g = 5;¦ ¦static int s = 7;¦', 'có từ lúc chạy tới lúc thoát', 'giá trị đầu nằm sẵn trong file thực thi'],
          ['BSS', '¦int g2;¦ ¦static int cnt = 0;¦', 'được xóa về 0 lúc chạy', 'không chiếm chỗ trong file thực thi'],
          ['Heap', 'vùng nhớ ¦new¦, ¦malloc¦', 'bạn tự ¦delete¦/¦free¦ (hoặc smart pointer)', 'quên giải phóng → memory leak'],
          ['Stack', 'biến cục bộ, tham số, địa chỉ trả về', 'tự động khi vào/ra hàm', 'nhỏ (thường 8 MB trên Linux, 1 MB trên Windows) → stack overflow'],
        ],
      },
      {
        type: 'example', title: 'Biến nào nằm ở đâu',
        code: R`#include <iostream>

int g_init = 5;          // Data: biến toàn cục có giá trị đầu
int g_zero;              // BSS: biến toàn cục chưa gán → tự bằng 0
const char* msg = "hi";  // con trỏ msg ở Data, chuỗi "hi" ở .rodata

int counter() {
    static int calls = 0;  // BSS: sống suốt chương trình, chỉ khởi tạo 1 lần
    return ++calls;
}

int main() {
    int local = 10;            // Stack
    int* heap = new int(42);   // biến con trỏ heap ở Stack, số 42 ở Heap
    counter();
    counter();
    std::cout << "g_zero = " << g_zero << "\n";
    std::cout << "calls = " << counter() << "\n";
    std::cout << "local = " << local << ", *heap = " << *heap << "\n";
    delete heap;               // trả vùng nhớ heap, nếu quên là leak
}`,
        output: 'g_zero = 0\ncalls = 3\nlocal = 10, *heap = 42',
        note: '¦calls¦ không bị khởi tạo lại mỗi lần gọi hàm vì nó không nằm trên stack của ¦counter()¦.',
      },
      {
        type: 'text', title: 'Stack và Heap khác nhau thế nào',
        md: R`**Stack** hoạt động như chồng đĩa (LIFO). Gọi hàm thì đẩy một **stack frame** (khung gồm tham số, biến cục bộ, địa chỉ trả về) lên trên; hàm kết thúc thì bỏ frame đó đi. Cấp phát chỉ là dịch con trỏ stack nên **rất nhanh**, nhưng kích thước nhỏ và phải biết trước lúc biên dịch.

**Heap** là kho lớn dùng chung. ¦new¦ phải tìm một khối trống đủ lớn (có khi phải khóa để an toàn đa luồng) nên **chậm hơn**, nhưng bạn chọn được kích thước lúc chạy và đối tượng sống lâu hơn hàm tạo ra nó. Đổi lại bạn phải giải phóng, và cấp/giải phóng nhiều lần có thể gây phân mảnh (fragmentation).

Mẹo nhớ: **con trỏ nằm trên stack, thứ nó trỏ tới nằm trên heap**. Hàm kết thúc thì con trỏ mất, còn vùng heap vẫn ở đó cho tới khi ¦delete¦.`,
      },
      {
        type: 'compare', title: 'Lỗi kinh điển: trả về địa chỉ biến cục bộ',
        leftLabel: 'Sai: con trỏ treo (dangling)',
        rightLabel: 'Đúng: trả về giá trị, dữ liệu do vector giữ trên heap',
        left: R`int* makeArray() {
    int arr[3] = {1, 2, 3};  // nằm trên stack frame của makeArray
    return arr;              // hàm xong → frame bị thu hồi
}                            // → con trỏ trả về trỏ vào vùng đã chết

int* p = makeArray();
std::cout << p[0];           // undefined behavior`,
        right: R`std::vector<int> makeArray() {
    return {1, 2, 3};        // phần tử nằm trên heap do vector quản lý
}                            // trả về an toàn (move hoặc RVO, không copy)

auto v = makeArray();
std::cout << v[0];           // 1`,
        note: 'g++ có cảnh báo "address of local variable returned" nếu bật ¦-Wall¦. Đây là lý do luôn biên dịch với ¦-Wall -Wextra¦.',
      },
      {
        type: 'text', title: 'Khởi tạo: biến nào tự bằng 0?',
        md: R`- Biến **toàn cục** và biến **static** (kể cả static cục bộ) không gán giá trị → được **zero-initialize** (bằng 0), vì chúng nằm ở BSS.
- Biến **cục bộ** kiểu cơ bản (¦int¦, ¦double¦, con trỏ) không gán → chứa **giá trị rác**. Đọc nó là **undefined behavior**: chạy máy bạn ra 0, lên server ra số khác.
- ¦new int¦ cũng cho giá trị rác; ¦new int()¦ hoặc ¦new int{}¦ mới cho 0.

Thói quen tốt: **luôn khởi tạo khi khai báo** (¦int count = 0;¦, ¦int* p = nullptr;¦, ¦std::vector<int> v(n, 0);¦) và bật ¦-Wall -Wextra¦ để trình biên dịch nhắc "may be used uninitialized".`,
      },
      {
        type: 'warn', title: 'Stack overflow',
        md: R`Stack nhỏ, nên hai thứ dễ làm tràn: **đệ quy quá sâu** (hoặc vô hạn) và **mảng cục bộ quá lớn** như ¦int big[10000000];¦ (40 MB). Chương trình crash ngay với segmentation fault. Dữ liệu lớn hãy để trên heap: ¦std::vector<int> big(10000000);¦.`,
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'A running C++ program typically has five regions: text for the machine code, data for initialized globals and statics, BSS for zero-initialized ones, the heap for memory from new or malloc, and the stack for local variables and function call frames. Stack memory is fast and freed automatically when a function returns, but it is small. Heap memory is bigger and lives until I free it, so I manage it with RAII, for example std::vector or std::unique_ptr.',
        vi: 'Một chương trình C++ đang chạy thường có năm vùng: text chứa mã máy, data chứa biến toàn cục và static đã khởi tạo, BSS chứa những biến khởi tạo bằng 0, heap cho vùng nhớ từ new hoặc malloc, và stack cho biến cục bộ và khung của lời gọi hàm. Stack nhanh và tự giải phóng khi hàm trả về nhưng nhỏ. Heap lớn hơn và sống tới khi tôi giải phóng, nên tôi quản lý nó bằng RAII, ví dụ std::vector hay std::unique_ptr.',
      },
    ],
    quiz: [
      { q: 'Biến ¦static int count = 0;¦ khai báo **bên trong một hàm** nằm ở vùng nào?', options: ['Stack của hàm đó', 'BSS', 'Heap', 'Text'], answer: 1, explain: 'Biến static sống suốt chương trình nên không thể nằm trên stack frame (frame mất khi hàm trả về). Nó được khởi tạo bằng 0 nên nằm ở BSS; nếu gán giá trị khác 0 thì nằm ở Data.' },
      { q: 'Trong ¦int* p = new int(5);¦ đặt trong ¦main¦, biến ¦p¦ và số ¦5¦ nằm ở đâu?', options: ['¦p¦ trên stack, số 5 trên heap', 'Cả hai trên heap', 'Cả hai trên stack', '¦p¦ trên heap, số 5 trên stack'], answer: 0, explain: '¦p¦ là biến cục bộ của main nên ở stack; ¦new¦ cấp vùng nhớ chứa số 5 trên heap. Hàm kết thúc thì ¦p¦ mất nhưng vùng heap còn, nếu không ¦delete¦ là leak.' },
      { q: 'Vì sao cấp phát trên stack nhanh hơn trên heap?', options: ['Vì stack nằm trong CPU cache', 'Chỉ cần dịch con trỏ stack, không phải tìm khối trống', 'Vì heap luôn bị khóa bằng mutex', 'Vì stack dùng địa chỉ vật lý'], answer: 1, explain: 'Cấp phát trên stack chỉ là cộng/trừ con trỏ stack. Heap phải nhờ bộ cấp phát tìm khối trống phù hợp và quản lý sổ sách, nên tốn hơn.' },
      { q: 'Khai báo ¦int big[10000000];¦ trong ¦main¦ rồi chạy, chuyện gì dễ xảy ra nhất?', options: ['Chạy bình thường vì RAM còn nhiều', 'Lỗi biên dịch', 'Stack overflow, chương trình crash', 'Mảng tự chuyển lên heap'], answer: 2, explain: '40 MB vượt quá stack mặc định (8 MB Linux, 1 MB Windows). Dùng ¦std::vector<int> big(10000000);¦ để dữ liệu nằm trên heap.' },
      { q: 'Đọc biến cục bộ ¦int x;¦ chưa gán giá trị thì sao?', options: ['Luôn bằng 0', 'Luôn bằng -1', 'Undefined behavior: giá trị rác, mỗi lần chạy có thể khác', 'Lỗi biên dịch'], answer: 2, explain: 'Chỉ biến toàn cục/static mới tự bằng 0. Biến cục bộ kiểu cơ bản không khởi tạo chứa rác; trình biên dịch chỉ cảnh báo (với -Wall), không chặn.' },
    ],
    cards: ['cpp-mem-layout', 'cpp-mem-where-vars', 'cpp-mem-stack-heap', 'cpp-core-init'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/storage_duration',
      'https://en.cppreference.com/w/cpp/language/zero_initialization',
      'https://en.cppreference.com/w/cpp/language/default_initialization',
      'https://man7.org/linux/man-pages/man3/end.3.html',
    ],
  },

  // ---------------------------------------------------------------- 2
  {
    id: 'con-tro',
    part: 'core',
    title: 'Con trỏ & tham chiếu: cấp 2, con trỏ hàm, nullptr',
    minutes: 25,
    hook: 'Con trỏ là chỗ người phỏng vấn dùng để phân loại ứng viên C++: con trỏ khác tham chiếu ở đâu, truyền tham số kiểu nào, con trỏ cấp 2 để làm gì, con trỏ hàm viết thế nào, vì sao dùng nullptr.',
    goals: [
      'Phân biệt con trỏ và tham chiếu: khởi tạo, null, gán lại, cú pháp',
      'Chọn đúng cách truyền tham số: giá trị, tham chiếu, const tham chiếu, con trỏ',
      'Đọc và dùng con trỏ cấp 2 (¦int**¦) và con trỏ hàm (function pointer)',
      'Giải thích vì sao ¦nullptr¦ an toàn hơn ¦NULL¦, và mảng "phân rã" thành con trỏ',
    ],
    sections: [
      {
        type: 'text', title: 'Con trỏ là một biến chứa địa chỉ',
        md: R`- ¦&a¦ lấy **địa chỉ** của ¦a¦; ¦int* p = &a;¦ cho ¦p¦ giữ địa chỉ đó.
- ¦*p¦ (dereference) là **đối tượng ở địa chỉ đó**: đọc hay sửa ¦*p¦ là đọc hay sửa ¦a¦.
- ¦p->x¦ là cách viết gọn của ¦(*p).x¦ khi trỏ tới struct/class.
- Số học con trỏ: ¦p + 1¦ nhảy tới phần tử kế tiếp, tức là cộng thêm ¦sizeof(T)¦ byte chứ không phải 1 byte.

**Tham chiếu** (reference) ¦int& r = a;¦ là **một tên khác của ¦a¦**: không có địa chỉ riêng để bạn thao tác, phải gắn với một đối tượng ngay khi khai báo và gắn mãi với đối tượng đó.`,
      },
      {
        type: 'diagram', title: 'Con trỏ cấp 2: trỏ tới một con trỏ',
        art: R` int a = 7;        int* p = &a;        int** pp = &p;

   pp          p           a
 ┌──────┐   ┌──────┐   ┌──────┐
 │ 0x30 │──►│ 0x20 │──►│  7   │
 └──────┘   └──────┘   └──────┘
  @0x40      @0x30      @0x20

 *pp  == p   (0x20)
 **pp == a   (7)`,
      },
      {
        type: 'example', title: 'Con trỏ, tham chiếu và con trỏ cấp 2 trong một chương trình',
        code: R`#include <iostream>

int main() {
    int a = 7, b = 9;
    int* p = &a;      // p giữ địa chỉ của a
    int& r = a;       // r là tên khác của a
    *p = 8;           // sửa a qua con trỏ  → a = 8
    r = r + 1;        // sửa a qua tham chiếu → a = 9
    p = &b;           // con trỏ đổi sang trỏ b được, tham chiếu thì không
    int** pp = &p;    // con trỏ cấp 2: trỏ tới con trỏ p
    **pp = 100;       // dereference 2 lần → sửa b
    std::cout << "a=" << a << " b=" << b << "\n";
    std::cout << "*p=" << *p << " r=" << r << "\n";
}`,
        output: 'a=9 b=100\n*p=100 r=9',
      },
      {
        type: 'table', title: 'Con trỏ và tham chiếu khác nhau ở đâu',
        head: ['So sánh', 'Con trỏ ¦T*¦', 'Tham chiếu ¦T&¦'],
        rows: [
          ['Khởi tạo', 'để trống hay ¦nullptr¦ cũng được', 'bắt buộc gắn với một đối tượng ngay'],
          ['Null', 'có ¦nullptr¦', 'không có tham chiếu null hợp lệ'],
          ['Gán lại', 'trỏ sang chỗ khác được', 'không: ¦r = b¦ là gán giá trị của b cho a'],
          ['Cú pháp', '¦*p¦, ¦p->x¦, ¦&a¦', 'dùng như biến thường'],
          ['Số học', '¦p + 1¦, ¦p++¦', 'không có'],
          ['Dùng khi', '"có thể không có" đối tượng, cần đổi chỗ trỏ, mảng, API C', 'tham số bắt buộc phải có, tránh copy, nạp chồng toán tử'],
        ],
      },
      {
        type: 'text', title: 'Truyền tham số kiểu nào?',
        md: R`- **Theo giá trị** ¦f(int x)¦: hàm nhận bản sao. Dùng cho kiểu nhỏ (¦int¦, ¦double¦, ¦char¦), hoặc khi hàm cần một bản sao riêng.
- **Theo tham chiếu** ¦f(T& x)¦: hàm **sửa được** biến của người gọi.
- **Theo const tham chiếu** ¦f(const T& x)¦: chỉ đọc, **không copy** đối tượng lớn như ¦std::string¦, ¦std::vector¦. Đây là lựa chọn mặc định cho tham số "đọc".
- **Theo con trỏ** ¦f(T* x)¦: khi đối số **có thể vắng mặt** (truyền ¦nullptr¦), hoặc làm việc với API kiểu C.

Muốn trả kết quả thì ưu tiên **giá trị trả về** (nhờ move/RVO nên rẻ) thay cho tham số ra.`,
      },
      {
        type: 'example', title: 'Bốn cách truyền tham số',
        code: R`#include <iostream>
#include <string>

void byValue(int x)  { x = 100; }                        // sửa bản sao, gốc không đổi
void byRef(int& x)   { x = 100; }                        // sửa biến gốc
void printName(const std::string& s) { std::cout << s << "\n"; } // đọc, không copy
void maybeSet(int* x) { if (x) *x = 5; }                  // có thể nhận nullptr

int main() {
    int a = 1, b = 1, c = 1;
    byValue(a);
    byRef(b);
    maybeSet(&c);
    maybeSet(nullptr);   // hợp lệ: hàm tự kiểm tra
    printName("Endava");
    std::cout << a << " " << b << " " << c << "\n";
}`,
        output: 'Endava\n1 100 5',
      },
      {
        type: 'text', title: 'Con trỏ cấp 2 (int**) dùng khi nào',
        md: R`1. **Hàm cần sửa chính con trỏ của người gọi** (kiểu C): ¦bool makeBuffer(int** out, int n)¦ cấp phát rồi gán vào ¦*out¦. Trong C++ thường viết gọn hơn bằng **tham chiếu tới con trỏ** ¦int*& out¦, hoặc trả về luôn.
2. **Mảng 2 chiều cấp phát động** kiểu C: ¦int** grid¦ là mảng các con trỏ hàng. (C++ dùng ¦std::vector<std::vector<int>>¦.)
3. **¦char** argv¦** trong ¦main(int argc, char** argv)¦: mảng các chuỗi C chứa tham số dòng lệnh.`,
      },
      {
        type: 'example', title: 'Hàm trả kết quả qua con trỏ cấp 2',
        code: R`#include <iostream>

bool makeBuffer(int** out, int n) {   // kiểu C: sửa con trỏ của người gọi qua int**
    if (n <= 0) return false;
    *out = new int[n]{};              // *out chính là biến buf ở main
    return true;
}
void makeBufferCpp(int*& out, int n) { out = new int[n]{}; } // C++: tham chiếu tới con trỏ

int main(int argc, char** argv) {     // argv cũng là con trỏ cấp 2
    int* buf = nullptr;
    if (makeBuffer(&buf, 3)) buf[2] = 42;
    std::cout << buf[0] << " " << buf[2] << "\n";
    delete[] buf;

    int* b2 = nullptr;
    makeBufferCpp(b2, 2);
    std::cout << (b2 != nullptr) << " " << (argv[0] != nullptr) << " " << (argc >= 1) << "\n";
    delete[] b2;
}`,
        output: '0 42\n1 1 1',
      },
      {
        type: 'text', title: 'Con trỏ hàm (function pointer)',
        md: R`Tên hàm tự chuyển thành **địa chỉ của hàm**. Biến giữ địa chỉ đó là con trỏ hàm:
- Khai báo: ¦int (*op)(int, int) = add;¦ đọc là "¦op¦ là con trỏ tới hàm nhận (int, int) trả int". Dấu ngoặc quanh ¦*op¦ là bắt buộc: thiếu nó thì ¦int* op(int, int)¦ lại là **một hàm trả về con trỏ**.
- Đặt tên kiểu cho dễ đọc: ¦using BinOp = int (*)(int, int);¦
- Dùng làm **callback**: hàm so sánh cho ¦qsort¦, hàm xử lý tín hiệu ¦signal¦, bảng "tên lệnh → hàm xử lý".
- **Lambda không bắt biến** tự chuyển được thành con trỏ hàm. Lambda **có bắt biến** thì không; khi đó dùng ¦std::function¦ (linh hoạt hơn, tốn thêm một chút chi phí) hoặc template.`,
      },
      {
        type: 'example', title: 'Callback bằng con trỏ hàm, lambda và std::function',
        code: R`#include <iostream>
#include <functional>

int add(int a, int b) { return a + b; }
int mul(int a, int b) { return a * b; }

using BinOp = int (*)(int, int);           // kiểu "con trỏ tới hàm (int, int) -> int"
int apply(BinOp op, int a, int b) { return op(a, b); }

int main() {
    BinOp op = add;                        // tên hàm → địa chỉ hàm
    std::cout << apply(op, 3, 4) << " " << apply(mul, 3, 4) << "\n";
    std::cout << apply([](int a, int b) { return a - b; }, 3, 4) << "\n"; // lambda không bắt biến

    int base = 10;
    std::function<int(int)> addBase = [base](int x) { return x + base; }; // có bắt biến
    std::cout << addBase(5) << "\n";
}`,
        output: '7 12\n-1\n15',
      },
      {
        type: 'compare', title: 'NULL và nullptr',
        leftLabel: 'NULL là số 0 trá hình',
        rightLabel: 'nullptr có kiểu con trỏ riêng (std::nullptr_t)',
        left: R`void f(int)   { std::cout << "f(int)\n"; }
void f(char*) { std::cout << "f(char*)\n"; }

f(0);      // f(int)
f(NULL);   // NULL là macro 0 / 0L / __null:
           // gọi f(int) hoặc báo "ambiguous"
           // tùy trình biên dịch → không như ý`,
        right: R`f(nullptr);        // luôn gọi f(char*)

int* p = nullptr;  // rõ ý: "chưa trỏ đâu"
if (!p) { /* ... */ }

// nullptr đổi được sang MỌI kiểu con trỏ,
// nhưng không bao giờ thành int`,
        note: 'Từ C++11 luôn dùng ¦nullptr¦. ¦NULL¦ chỉ còn gặp trong code C hoặc code cũ.',
      },
      {
        type: 'text', title: 'Mảng phân rã, this và void*',
        md: R`- **Mảng phân rã (array decay)**: truyền ¦int a[5]¦ vào hàm thì hàm chỉ nhận ¦int*¦ tới phần tử đầu, **mất kích thước**. ¦sizeof(arr)¦ trong hàm ra kích thước con trỏ (8 byte trên máy 64-bit). Vì vậy hàm C luôn nhận thêm tham số độ dài; C++ dùng ¦std::array¦, ¦std::vector¦ hoặc ¦std::span¦ (C++20).
- **¦this¦**: trong hàm thành viên, ¦this¦ là con trỏ tới đối tượng đang gọi hàm. Dùng khi tên tham số trùng tên thành viên (¦this->name = name¦) hoặc trả ¦*this¦ để gọi nối tiếp. Trong hàm ¦const¦, kiểu của nó là ¦const T*¦.
- **¦void*¦**: con trỏ "không kiểu", chỉ giữ địa chỉ. Không dereference được, phải ép về kiểu đúng. Gặp trong API C (¦malloc¦, ¦memcpy¦, ¦pthread_create¦). C++ thay bằng template để giữ an toàn kiểu.`,
      },
      {
        type: 'example', title: 'Mảng mất kích thước khi truyền vào hàm',
        code: R`#include <iostream>

void show(int arr[], int n) {      // arr thật ra là int*
    std::cout << "sizeof trong ham = " << sizeof(arr) << "\n";
    for (int i = 0; i < n; ++i) std::cout << *(arr + i) << (i + 1 < n ? " " : "\n");
}

int main() {
    int a[5] = {1, 2, 3, 4, 5};
    std::cout << "sizeof mang = " << sizeof(a) << "\n";   // 5 phần tử x 4 byte
    show(a, 5);
    int* p = a;                     // tên mảng phân rã thành con trỏ tới a[0]
    std::cout << p[2] << " " << *(p + 4) << "\n";
}`,
        output: 'sizeof mang = 20\nsizeof trong ham = 8\n1 2 3 4 5\n3 5',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'A pointer stores an address: it can be null, it can be pointed somewhere else, and it supports arithmetic. A reference is another name for an existing object: it must be initialized, cannot be null and cannot be reseated. For parameters I use const reference for large read-only objects, a normal reference when the function must modify the argument, and a pointer when "no object" is a valid case. I always use nullptr instead of NULL, because NULL is just zero and can pick the int overload.',
        vi: 'Con trỏ lưu một địa chỉ: nó có thể null, có thể trỏ sang chỗ khác và có phép toán con trỏ. Tham chiếu là tên khác của một đối tượng có sẵn: phải khởi tạo ngay, không null và không gắn lại được. Với tham số, tôi dùng const tham chiếu cho đối tượng lớn chỉ đọc, tham chiếu thường khi hàm phải sửa đối số, và con trỏ khi "không có đối tượng" là trường hợp hợp lệ. Tôi luôn dùng nullptr thay cho NULL, vì NULL chỉ là số 0 và có thể chọn nhầm hàm nhận int.',
      },
    ],
    quiz: [
      { q: 'Sau ¦int a = 1, b = 2; int& r = a; r = b;¦ thì sao?', options: ['¦r¦ giờ tham chiếu tới ¦b¦', '¦a¦ bằng 2, ¦r¦ vẫn là tên khác của ¦a¦', 'Lỗi biên dịch', '¦b¦ bằng 1'], answer: 1, explain: 'Tham chiếu không gắn lại được. ¦r = b¦ là gán giá trị của ¦b¦ (2) vào đối tượng mà ¦r¦ đại diện, tức là ¦a¦.' },
      { q: 'Có ¦int a = 3; int* p = &a; int** pp = &p;¦. Câu lệnh ¦**pp = 5;¦ làm gì?', options: ['Cho ¦p¦ trỏ tới địa chỉ 5', 'Gán ¦a = 5¦', 'Cho ¦pp¦ trỏ tới địa chỉ 5', 'Lỗi biên dịch'], answer: 1, explain: '¦*pp¦ là ¦p¦, ¦**pp¦ là ¦*p¦, tức là ¦a¦.' },
      { q: 'Khi nào nên dùng con trỏ thay vì tham chiếu cho tham số?', options: ['Khi đối tượng lớn', 'Khi đối số có thể không tồn tại (truyền nullptr là hợp lệ)', 'Khi muốn hàm chạy nhanh hơn', 'Không bao giờ, tham chiếu luôn tốt hơn'], answer: 1, explain: 'Tham chiếu không thể null. Nếu "không có đối tượng" là trường hợp hợp lệ thì dùng con trỏ (hoặc ¦std::optional¦).' },
      { q: 'Khai báo nào là **con trỏ tới hàm** nhận hai ¦int¦ và trả ¦int¦?', options: ['¦int* op(int, int);¦', '¦int (*op)(int, int);¦', '¦int op*(int, int);¦', '¦(int*) op(int, int);¦'], answer: 1, explain: 'Ngoặc quanh ¦*op¦ là bắt buộc. ¦int* op(int, int);¦ là khai báo một hàm trả về ¦int*¦.' },
      { q: 'Có hai hàm ¦f(int)¦ và ¦f(char*)¦. Gọi ¦f(NULL)¦ thì?', options: ['Luôn gọi ¦f(char*)¦', 'Gọi ¦f(int)¦ hoặc báo mơ hồ (ambiguous), không như ý; nên dùng ¦nullptr¦', 'Lỗi linker', 'Gọi cả hai hàm'], answer: 1, explain: '¦NULL¦ là macro của 0 (số nguyên). ¦nullptr¦ có kiểu ¦std::nullptr_t¦ chỉ đổi sang con trỏ nên chọn đúng ¦f(char*)¦.' },
      { q: 'Trong hàm ¦void show(int arr[], int n)¦, ¦sizeof(arr)¦ trên máy 64-bit bằng?', options: ['Kích thước cả mảng', '¦n * 4¦', '8 (kích thước con trỏ)', '4'], answer: 2, explain: 'Tham số mảng thực chất là con trỏ (array decay), nên ¦sizeof¦ cho kích thước con trỏ.' },
    ],
    cards: ['cpp-ptr-vs-ref', 'cpp-ptr-params', 'cpp-ptr-double', 'cpp-ptr-callbacks', 'cpp-ptr-nullptr', 'cpp-ptr-arrays-decay', 'cpp-ptr-this', 'cpp-ptr-void-ptr'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/pointer',
      'https://en.cppreference.com/w/cpp/language/reference',
      'https://en.cppreference.com/w/cpp/language/nullptr',
      'https://en.cppreference.com/w/cpp/utility/functional/function',
      'https://isocpp.org/wiki/faq/references',
    ],
  },

  // ---------------------------------------------------------------- 3
  {
    id: 'cap-phat',
    part: 'core',
    title: 'Cấp phát động & lỗi bộ nhớ: leak, dangling, double free, overflow, segfault',
    minutes: 25,
    hook: 'Lỗi bộ nhớ là nguyên nhân crash hàng đầu của dịch vụ C++ chạy lâu ngày. Endava làm hệ thống viễn thông chạy 24/7, nên câu "malloc khác new thế nào" và "bắt memory leak ra sao" gần như chắc chắn được hỏi.',
    goals: [
      'So sánh malloc/free với new/delete: constructor, destructor, kiểu trả về, khi hết bộ nhớ',
      'Nhận diện và giải thích 5 lỗi: memory leak, dangling pointer, double free, buffer overflow, segmentation fault',
      'Biết công cụ phát hiện (AddressSanitizer, Valgrind, GDB) và cách phòng (RAII, smart pointer, vector)',
    ],
    sections: [
      {
        type: 'text', title: 'new làm 2 việc, malloc chỉ làm 1',
        md: R`- ¦new T(args)¦ = **cấp vùng nhớ** + **gọi constructor** của ¦T¦. ¦delete p¦ = **gọi destructor** + **trả vùng nhớ**.
- ¦malloc(n)¦ chỉ cấp **n byte thô**, trả ¦void*¦, **không gọi constructor**. ¦free(p)¦ chỉ trả byte, **không gọi destructor**.
- Hết bộ nhớ: ¦malloc¦ trả ¦NULL¦; ¦new¦ **ném ¦std::bad_alloc¦** (bản ¦new (std::nothrow)¦ mới trả ¦nullptr¦).
- Mảng: ¦new T[n]¦ phải đi với ¦delete[]¦. Dùng ¦delete¦ cho mảng là undefined behavior.
- **Không trộn**: ¦malloc¦ + ¦delete¦, ¦new¦ + ¦free¦ đều là undefined behavior. ¦realloc¦ chỉ dùng cho vùng từ ¦malloc¦/¦calloc¦, và không gọi constructor, nên không dùng cho đối tượng C++ có constructor.`,
      },
      {
        type: 'table', title: 'malloc/free và new/delete',
        head: ['Tiêu chí', 'malloc / free', 'new / delete'],
        rows: [
          ['Là gì', 'hàm thư viện C', 'toán tử của C++'],
          ['Kiểu trả về', '¦void*¦, phải ép kiểu', 'đúng kiểu ¦T*¦'],
          ['Constructor / destructor', 'không gọi', '¦new¦ gọi constructor, ¦delete¦ gọi destructor'],
          ['Kích thước', 'tự tính ¦n * sizeof(T)¦', 'trình biên dịch tự tính'],
          ['Khi hết bộ nhớ', 'trả ¦NULL¦', 'ném ¦std::bad_alloc¦'],
          ['Đổi kích thước', '¦realloc¦', 'không có, dùng ¦std::vector¦'],
          ['C++ hiện đại', 'chỉ khi làm việc với API C', 'cũng hạn chế: dùng ¦make_unique¦, ¦vector¦'],
        ],
      },
      {
        type: 'example', title: 'Xem constructor/destructor được gọi khi nào',
        code: R`#include <iostream>
#include <cstdlib>

struct Conn {
    Conn()  { std::cout << "  mo ket noi\n"; }
    ~Conn() { std::cout << "  dong ket noi\n"; }
};

int main() {
    std::cout << "new/delete:\n";
    Conn* a = new Conn;          // cấp phát + gọi constructor
    delete a;                    // gọi destructor + giải phóng

    std::cout << "malloc/free:\n";
    void* raw = std::malloc(sizeof(Conn));  // chỉ cấp byte thô, KHÔNG có constructor
    std::free(raw);                          // KHÔNG có destructor

    std::cout << "new[]/delete[]:\n";
    Conn* arr = new Conn[2];     // 2 lần constructor
    delete[] arr;                // phải là delete[] → 2 lần destructor
}`,
        output: 'new/delete:\n  mo ket noi\n  dong ket noi\nmalloc/free:\nnew[]/delete[]:\n  mo ket noi\n  mo ket noi\n  dong ket noi\n  dong ket noi',
        note: 'Với ¦malloc/free¦ không có dòng nào được in: đối tượng chưa từng được tạo đúng nghĩa.',
      },
      {
        type: 'table', title: '5 lỗi bộ nhớ phải nói được',
        head: ['Lỗi', 'Là gì', 'Ví dụ gây lỗi', 'Phòng tránh'],
        rows: [
          ['Memory leak', 'cấp phát mà không bao giờ giải phóng', '¦new¦ rồi ¦return¦ sớm hoặc ném ngoại lệ trước ¦delete¦; gán đè con trỏ', 'RAII: ¦unique_ptr¦, ¦vector¦'],
          ['Dangling pointer', 'con trỏ trỏ vào vùng nhớ đã giải phóng hoặc hết hạn', 'dùng ¦*p¦ sau ¦delete p¦; trả địa chỉ biến cục bộ', 'smart pointer; không giữ con trỏ vào đối tượng tạm'],
          ['Double free', 'giải phóng một vùng hai lần', 'hai con trỏ cùng "sở hữu" (copy nông) rồi cả hai ¦delete¦', 'một chủ sở hữu (¦unique_ptr¦), Rule of Three'],
          ['Buffer overflow', 'đọc/ghi vượt biên mảng', '¦char buf[8]; strcpy(buf, "chuoi qua dai");¦, ¦a[n]¦ với mảng n phần tử', '¦std::string¦, ¦vector::at()¦, kiểm tra độ dài'],
          ['Segmentation fault', 'hệ điều hành chặn truy cập vùng nhớ không được phép, gửi tín hiệu SIGSEGV và dừng chương trình', 'dereference ¦nullptr¦, ghi vào chuỗi hằng, đệ quy vô hạn', 'khởi tạo con trỏ, kiểm tra null, GDB ¦bt¦ để tìm dòng'],
        ],
      },
      {
        type: 'compare', title: 'Dangling + double free và cách sửa bằng một chủ sở hữu',
        leftLabel: 'Sai: hai con trỏ cùng "sở hữu"',
        rightLabel: 'Đúng: unique_ptr giữ quyền sở hữu, con trỏ thô chỉ để xem',
        left: R`int* p = new int(5);
int* q = p;          // 2 con trỏ cùng trỏ 1 vùng
delete p;            // vùng nhớ đã trả lại
std::cout << *q;     // dangling: đọc vùng đã free (UB)
delete q;            // double free → crash / hỏng heap`,
        right: R`auto p = std::make_unique<int>(5); // 1 chủ sở hữu
int* view = p.get();               // chỉ để XEM, không delete
std::cout << *view;
// hết phạm vi: unique_ptr tự delete đúng 1 lần
// muốn chuyển quyền: auto q = std::move(p);`,
      },
      {
        type: 'warn', title: 'Undefined behavior không phải lúc nào cũng crash ngay',
        md: R`Đọc vùng đã free hay ghi lố vài byte nhiều khi **vẫn "chạy được"** trên máy bạn, rồi crash ở chỗ khác hoặc lên server mới lộ. Vì vậy không thể tin "chạy thử thấy ổn" mà phải dùng công cụ như AddressSanitizer hay Valgrind, và phải viết code theo kiểu không thể sai (RAII).`,
      },
      {
        type: 'text', title: 'Segmentation fault xảy ra thế nào',
        md: R`Mỗi tiến trình chỉ được dùng các trang nhớ hệ điều hành đã cấp, mỗi trang có quyền đọc/ghi/chạy. Khi chương trình chạm vào địa chỉ **không được cấp** hoặc **sai quyền** (ví dụ ghi vào Text/.rodata), CPU báo lỗi, kernel gửi tín hiệu **SIGSEGV**, hành động mặc định là **dừng chương trình** (có thể kèm core dump).

Nguyên nhân hay gặp: dereference ¦nullptr¦ hoặc con trỏ chưa khởi tạo, dùng vùng đã ¦delete¦, chỉ số mảng vượt quá xa, ghi vào chuỗi hằng, **stack overflow** do đệ quy vô hạn. Vượt biên một chút thường **không** segfault mà âm thầm làm hỏng dữ liệu bên cạnh, nguy hiểm hơn.`,
      },
      {
        type: 'cmd', title: 'Bắt lỗi bộ nhớ bằng công cụ (trên Linux)',
        code: R`# AddressSanitizer: biên dịch kèm cờ, chạy là báo lỗi kèm dòng code
g++ -std=c++17 -g -fsanitize=address -fno-omit-frame-pointer main.cpp -o app
./app      # heap-use-after-free, heap-buffer-overflow, double-free, memory leaks...

# Valgrind: không cần biên dịch lại (nên có -g để thấy số dòng), chạy chậm hơn nhiều
valgrind --leak-check=full ./app   # "definitely lost: 40 bytes in 1 blocks"

# GDB: tìm dòng gây segfault
gdb ./app
(gdb) run
(gdb) bt          # call stack lúc crash, dòng trên cùng là nơi crash`,
        note: 'Chi tiết GDB, core dump, Valgrind xem bài "Build & debug" ở Phần 4.',
      },
      {
        type: 'example', title: 'Chặn vượt biên bằng at() thay vì []',
        code: R`#include <iostream>
#include <vector>
#include <stdexcept>

int main() {
    std::vector<int> v = {1, 2, 3};
    try {
        std::cout << v.at(5) << "\n";   // at() kiểm tra biên → ném ngoại lệ
    } catch (const std::out_of_range&) {
        std::cout << "Bat duoc loi vuot bien\n";
    }
    // v[5] KHÔNG kiểm tra biên: undefined behavior (đọc rác hoặc crash)
}`,
        output: 'Bat duoc loi vuot bien',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'new allocates memory and calls the constructor, and delete calls the destructor and frees the memory, while malloc and free only handle raw bytes. A memory leak is memory that is never freed, a dangling pointer points to memory that was already freed, a double free releases the same block twice, and a buffer overflow writes past the end of an array. I prevent them with RAII, std::vector and smart pointers, and I find them with AddressSanitizer or Valgrind, and GDB for segmentation faults.',
        vi: 'new cấp vùng nhớ và gọi constructor, delete gọi destructor rồi giải phóng, còn malloc và free chỉ làm việc với byte thô. Memory leak là vùng nhớ không bao giờ được giải phóng, dangling pointer trỏ vào vùng đã giải phóng, double free là giải phóng một khối hai lần, và buffer overflow là ghi vượt cuối mảng. Tôi phòng chúng bằng RAII, std::vector và smart pointer, và tìm chúng bằng AddressSanitizer hoặc Valgrind, còn segmentation fault thì dùng GDB.',
      },
    ],
    quiz: [
      { q: 'Khác biệt quan trọng nhất giữa ¦new¦ và ¦malloc¦ là gì?', options: ['¦new¦ nhanh hơn', '¦new¦ gọi constructor (và ¦delete¦ gọi destructor), ¦malloc¦ chỉ cấp byte thô', '¦malloc¦ cấp trên stack', '¦new¦ không bao giờ thất bại'], answer: 1, explain: 'Đây là ý người phỏng vấn chờ. Thêm: ¦new¦ trả đúng kiểu, thất bại thì ném ¦std::bad_alloc¦.' },
      { q: '¦int* a = new int[10]; delete a;¦ có vấn đề gì?', options: ['Không sao', 'Undefined behavior: mảng cấp bằng ¦new[]¦ phải giải phóng bằng ¦delete[]¦', 'Lỗi biên dịch', 'Chỉ rò 1 phần tử'], answer: 1, explain: '¦new[]¦ đi với ¦delete[]¦, ¦new¦ đi với ¦delete¦, ¦malloc¦ đi với ¦free¦. Sai cặp là undefined behavior.' },
      { q: 'Đoạn ¦int* p = new int(1); p = new int(2); delete p;¦ gây lỗi gì?', options: ['Double free', 'Memory leak: vùng chứa số 1 không còn ai trỏ tới', 'Dangling pointer', 'Không lỗi'], answer: 1, explain: 'Gán đè ¦p¦ làm mất địa chỉ vùng đầu tiên, không thể ¦delete¦ nó được nữa.' },
      { q: 'Con trỏ vẫn giữ địa chỉ của vùng nhớ đã bị ¦delete¦ gọi là gì?', options: ['Null pointer', 'Wild pointer chưa khởi tạo', 'Dangling pointer', 'Smart pointer'], answer: 2, explain: 'Dùng nó (use-after-free) là undefined behavior. ASan báo lỗi này là "heap-use-after-free".' },
      { q: 'Biên dịch với cờ ¦-fsanitize=address¦ là dùng công cụ nào?', options: ['Valgrind', 'AddressSanitizer', 'GDB', 'gprof'], answer: 1, explain: 'AddressSanitizer chèn thêm kiểm tra lúc biên dịch, chạy nhanh hơn Valgrind nhiều. Valgrind không cần biên dịch lại.' },
      { q: 'Mặc định khi ¦new¦ không cấp được bộ nhớ thì sao?', options: ['Trả ¦nullptr¦', 'Ném ¦std::bad_alloc¦', 'Trả về vùng nhớ cũ', 'Chương trình đứng chờ'], answer: 1, explain: 'Chỉ ¦new (std::nothrow) T¦ mới trả ¦nullptr¦. ¦malloc¦ thì trả ¦NULL¦.' },
    ],
    cards: ['cpp-mem-new-malloc', 'jd-c-malloc', 'cpp-mem-leak', 'cpp-ptr-dangling', 'cpp-mem-errors', 'cpp-mem-segfault-causes', 'cpp-core-ub'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/new',
      'https://en.cppreference.com/w/cpp/language/delete',
      'https://en.cppreference.com/w/cpp/memory/c/malloc',
      'https://clang.llvm.org/docs/AddressSanitizer.html',
      'https://valgrind.org/docs/manual/quick-start.html',
      'https://man7.org/linux/man-pages/man7/signal.7.html',
    ],
  },

  // ---------------------------------------------------------------- 4
  {
    id: 'const-static',
    part: 'core',
    title: 'const, static & constexpr',
    minutes: 20,
    hook: 'Ba câu "đọc code" hay gặp nhất: ¦const int*¦ khác ¦int* const¦ chỗ nào, hàm ¦const¦ là gì, và ¦static¦ có mấy nghĩa. Trả lời mạch lạc là ghi điểm ngay.',
    goals: [
      'Đọc đúng ¦const int* p¦, ¦int* const p¦, ¦const int* const p¦ bằng mẹo đọc từ phải sang trái',
      'Giải thích hàm thành viên ¦const¦ và từ khóa ¦mutable¦',
      'Nói đủ 4 nghĩa của ¦static¦: biến cục bộ, biến/hàm phạm vi file, thành viên dữ liệu, hàm thành viên',
      'Phân biệt ¦const¦, ¦constexpr¦ và ¦#define¦',
    ],
    sections: [
      {
        type: 'text', title: 'Mẹo: đọc từ phải sang trái',
        md: R`Bắt đầu từ tên biến, đọc ngược về bên trái, ¦*¦ đọc là "con trỏ tới":
- ¦const int* p¦ → "p là **con trỏ tới int hằng**": không sửa được ¦*p¦, nhưng cho ¦p¦ trỏ chỗ khác được. (¦int const* p¦ y hệt.)
- ¦int* const p¦ → "p là **con trỏ hằng** tới int": sửa được ¦*p¦, nhưng ¦p¦ không đổi chỗ trỏ, phải khởi tạo ngay.
- ¦const int* const p¦ → "p là con trỏ hằng tới int hằng": không sửa gì được.

Quy tắc gọn: ¦const¦ **bên trái dấu ¦*¦** khóa **dữ liệu**, **bên phải dấu ¦*¦** khóa **con trỏ**.`,
      },
      {
        type: 'table', title: 'Ba kiểu const với con trỏ',
        head: ['Khai báo', 'Sửa ¦*p¦?', 'Cho ¦p¦ trỏ chỗ khác?', 'Đọc là'],
        rows: [
          ['¦const int* p¦', 'Không', 'Được', 'con trỏ tới hằng'],
          ['¦int* const p¦', 'Được', 'Không (phải khởi tạo ngay)', 'con trỏ hằng'],
          ['¦const int* const p¦', 'Không', 'Không', 'con trỏ hằng tới hằng'],
        ],
      },
      {
        type: 'example', title: 'Thử ba kiểu const (dòng lỗi để trong chú thích)',
        code: R`#include <iostream>

int main() {
    int a = 1, b = 2;

    const int* p1 = &a;   // không sửa được *p1
    // *p1 = 5;           // lỗi biên dịch: assignment of read-only location
    p1 = &b;              // OK: đổi chỗ trỏ

    int* const p2 = &a;   // phải khởi tạo ngay
    *p2 = 10;             // OK: sửa a qua p2
    // p2 = &b;           // lỗi biên dịch: p2 là hằng

    const int* const p3 = &b;
    std::cout << *p1 << " " << a << " " << *p3 << "\n";
}`,
        output: '2 10 2',
        note: 'Thử bấm "Sửa thử", bỏ dấu ¦//¦ ở một dòng lỗi rồi Chạy để xem g++ báo gì.',
      },
      {
        type: 'text', title: 'Hàm thành viên const',
        md: R`¦int balance() const;¦ là lời hứa: **hàm này không sửa đối tượng**. Bên trong hàm, ¦this¦ có kiểu ¦const T*¦, nên gán vào thành viên là lỗi biên dịch.

Vì sao quan trọng: với **đối tượng const** hoặc **tham chiếu const** (¦const Account& acc¦, kiểu tham số rất hay dùng), bạn **chỉ gọi được hàm const**. Getter không đánh dấu ¦const¦ thì ¦acc.balance()¦ báo lỗi. Quy tắc: hàm nào chỉ đọc thì đánh dấu ¦const¦.

¦mutable¦ cho phép một thành viên **được sửa ngay cả trong hàm const**: dùng cho thứ không thuộc "trạng thái logic" như bộ đếm số lần đọc, bộ nhớ đệm (cache), hay ¦std::mutex¦.`,
      },
      {
        type: 'example', title: 'Hàm const, tham chiếu const và mutable',
        code: R`#include <iostream>
#include <string>
#include <utility>

class Account {
    std::string owner_;
    double balance_ = 0;
    mutable int reads_ = 0;          // mutable: được sửa cả trong hàm const
public:
    explicit Account(std::string o) : owner_(std::move(o)) {}
    double balance() const { ++reads_; return balance_; }   // hàm const: chỉ đọc
    void deposit(double x) { balance_ += x; }               // hàm thường: được sửa
    int reads() const { return reads_; }
};

void report(const Account& acc) {    // tham chiếu const
    std::cout << acc.balance() << "\n";   // OK: balance() là hàm const
    // acc.deposit(5);                    // lỗi: không gọi hàm non-const trên đối tượng const
}

int main() {
    Account a("Lan");
    a.deposit(100);
    report(a);
    std::cout << "reads = " << a.reads() << "\n";
}`,
        output: '100\nreads = 1',
      },
      {
        type: 'text', title: 'static có 4 nghĩa',
        md: R`1. **Biến static cục bộ** (trong hàm): sống **suốt chương trình** (nằm ở Data/BSS, không ở stack), được khởi tạo **một lần** khi chương trình chạy qua dòng khai báo lần đầu (từ C++11 việc khởi tạo này an toàn đa luồng), và **giữ giá trị** giữa các lần gọi.
2. **Biến/hàm static ở phạm vi file** (namespace scope): **internal linkage**, chỉ nhìn thấy trong chính file ¦.cpp¦ đó (translation unit). Hai file có hàm ¦static int helper()¦ trùng tên không đụng nhau. Cách C++ hay dùng thay thế: **namespace ẩn danh** ¦namespace { ... }¦.
3. **Thành viên dữ liệu static**: **một bản duy nhất dùng chung** cho mọi đối tượng của lớp (bộ đếm số đối tượng, cấu hình chung). C++17 viết ¦inline static int count = 0;¦ ngay trong lớp; trước đó phải định nghĩa ở một file ¦.cpp¦.
4. **Hàm thành viên static**: **không có ¦this¦**, chỉ dùng trực tiếp được thành viên static, gọi bằng ¦TenLop::ham()¦. Hay dùng cho hàm tạo đối tượng (factory) hay hàm tiện ích.`,
      },
      {
        type: 'example', title: 'Đếm đối tượng bằng thành viên static, sinh ID bằng static cục bộ',
        code: R`#include <iostream>

class Session {
public:
    inline static int alive = 0;          // C++17: 1 biến chung cho mọi đối tượng
    Session()  { ++alive; }
    ~Session() { --alive; }
    static int count() { return alive; }  // không có this, gọi qua tên lớp
};

int nextId() {
    static int id = 100;                  // khởi tạo 1 lần, giữ giá trị giữa các lần gọi
    return ++id;
}

int main() {
    Session s1, s2;
    {
        Session s3;
        std::cout << Session::count() << "\n";   // 3
    }                                            // s3 bị hủy
    std::cout << Session::count() << "\n";       // 2
    int a = nextId();
    int b = nextId();
    std::cout << a << " " << b << "\n";
}`,
        output: '3\n2\n101 102',
      },
      {
        type: 'compare', title: 'static ở phạm vi file tránh lỗi trùng tên khi liên kết',
        leftLabel: 'Hai file cùng định nghĩa hàm thường',
        rightLabel: 'static (hoặc namespace ẩn danh): mỗi file một bản riêng',
        left: R`// a.cpp
int helper() { return 1; }
// b.cpp
int helper() { return 2; }

// g++ a.cpp b.cpp main.cpp
// → multiple definition of 'helper()'
//   (lỗi linker)`,
        right: R`// a.cpp
static int helper() { return 1; }
// b.cpp
namespace {                 // cách C++ hay dùng
    int helper() { return 2; }
}
// Mỗi helper chỉ thấy trong file của nó
// → liên kết bình thường`,
      },
      {
        type: 'text', title: 'const, constexpr và #define',
        md: R`- ¦#define MAX 100¦: bộ tiền xử lý **thay chữ** trước khi biên dịch. Không có kiểu, không có phạm vi, khó debug. Chỉ nên dùng cho include guard hay biên dịch có điều kiện.
- ¦const int limit = n * 2;¦: biến **chỉ đọc**. Giá trị có thể chỉ biết **lúc chạy**.
- ¦constexpr int kMax = 8;¦: giá trị **bắt buộc biết lúc biên dịch**, nên dùng được làm kích thước mảng, tham số template. Hàm ¦constexpr¦ được tính lúc biên dịch khi đối số là hằng, và vẫn chạy được lúc chạy như hàm thường.

Trong C++ hiện đại: hằng số thì dùng ¦constexpr¦ (hoặc ¦const¦), tránh ¦#define¦.`,
      },
      {
        type: 'example', title: 'constexpr dùng được làm kích thước mảng, const thì chưa chắc',
        code: R`#include <iostream>
#include <array>

#define MAX_USERS 100              // chỉ là thay chữ, không có kiểu
constexpr int kMaxCalls = 8;       // biết lúc biên dịch
constexpr int square(int x) { return x * x; }

int main() {
    int n = 5;
    const int limit = n * 2;       // const: chỉ đọc, giá trị có lúc chạy
    std::array<int, kMaxCalls> slots{};       // OK
    std::array<int, square(3)> grid{};        // tính lúc biên dịch: 9
    // std::array<int, limit> bad{};          // lỗi: limit không phải hằng biên dịch
    std::cout << MAX_USERS << " " << slots.size() << " " << grid.size() << " " << limit << "\n";
}`,
        output: '100 8 9 10',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'I read const from right to left: const int* p is a pointer to a constant int, so I cannot change the value but I can move the pointer; int* const p is a constant pointer, so I can change the value but not the pointer. A const member function promises not to modify the object, so it can be called on const objects and const references. static has several meanings: a static local variable keeps its value between calls, a static global or function is only visible inside its own file, and a static class member is shared by all objects.',
        vi: 'Tôi đọc const từ phải sang trái: const int* p là con trỏ tới int hằng, nên không sửa được giá trị nhưng đổi được chỗ trỏ; int* const p là con trỏ hằng, sửa được giá trị nhưng không đổi được con trỏ. Hàm thành viên const hứa không sửa đối tượng, nên gọi được trên đối tượng const và tham chiếu const. static có nhiều nghĩa: biến static cục bộ giữ giá trị giữa các lần gọi, biến hay hàm static toàn cục chỉ thấy trong file của nó, và thành viên static của lớp dùng chung cho mọi đối tượng.',
      },
    ],
    quiz: [
      { q: 'Với ¦int* const p = &a;¦, câu lệnh nào hợp lệ?', options: ['¦p = &b;¦', '¦*p = 5;¦', 'Cả hai', 'Không câu nào'], answer: 1, explain: '¦const¦ đứng sau ¦*¦ khóa con trỏ: không đổi chỗ trỏ, nhưng sửa giá trị được.' },
      { q: '¦const int* p = &a;¦ rồi ¦p = &b;¦ thì?', options: ['Lỗi biên dịch', 'Hợp lệ: chỉ ¦*p¦ là hằng, con trỏ đổi chỗ được', 'Undefined behavior', '¦a¦ bị đổi thành ¦b¦'], answer: 1, explain: '¦const¦ bên trái ¦*¦ khóa dữ liệu được trỏ tới, không khóa con trỏ.' },
      { q: 'Trong hàm thành viên ¦const¦, biến nào vẫn sửa được?', options: ['Không biến nào', 'Thành viên khai báo ¦mutable¦', 'Mọi thành viên ¦private¦', 'Thành viên kiểu con trỏ'], answer: 1, explain: '¦mutable¦ dành cho dữ liệu không thuộc trạng thái logic: cache, bộ đếm, mutex.' },
      { q: '¦static int helper() {...}¦ viết ở đầu một file ¦.cpp¦ nghĩa là gì?', options: ['Hàm chỉ chạy một lần', 'Hàm chỉ nhìn thấy trong file đó (internal linkage)', 'Hàm nằm trên stack', 'Hàm là thành viên của lớp'], answer: 1, explain: 'Ở phạm vi file, ¦static¦ đổi linkage thành internal. C++ hay dùng namespace ẩn danh cho việc này.' },
      { q: 'Biến ¦static¦ cục bộ trong hàm được khởi tạo khi nào?', options: ['Mỗi lần gọi hàm', 'Lần đầu chương trình chạy qua dòng khai báo, chỉ một lần', 'Khi chương trình kết thúc', 'Không bao giờ'], answer: 1, explain: 'Sau đó nó giữ giá trị giữa các lần gọi. Từ C++11 lần khởi tạo này an toàn khi nhiều thread cùng gọi.' },
      { q: '¦constexpr¦ khác ¦const¦ ở điểm nào?', options: ['Không khác', '¦constexpr¦ bắt buộc giá trị biết lúc biên dịch', '¦constexpr¦ chỉ dùng cho hàm', '¦const¦ nhanh hơn'], answer: 1, explain: '¦const¦ chỉ nói "không được sửa", giá trị có thể có lúc chạy. ¦constexpr¦ dùng được ở chỗ cần hằng biên dịch.' },
    ],
    cards: ['cpp-ptr-const-pointer', 'cpp-class-const-member', 'cpp-core-static', 'cpp-core-const-constexpr'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/cv',
      'https://en.cppreference.com/w/cpp/language/member_functions',
      'https://en.cppreference.com/w/cpp/language/static',
      'https://en.cppreference.com/w/cpp/language/storage_duration',
      'https://en.cppreference.com/w/cpp/language/constexpr',
    ],
  },

  // ---------------------------------------------------------------- 5
  {
    id: 'tu-khoa',
    part: 'core',
    title: 'extern, volatile, inline, sizeof & struct padding',
    minutes: 20,
    hook: 'Nhóm từ khóa "ít dùng mà hay hỏi". Người phỏng vấn thích hỏi ¦volatile¦ có dùng cho đa luồng được không, và vì sao ¦sizeof¦ của struct lớn hơn tổng các thành viên.',
    goals: [
      'Dùng ¦extern¦ để chia sẻ biến toàn cục giữa nhiều file, hiểu ¦extern "C"¦',
      'Giải thích ¦volatile¦ dùng khi nào và vì sao **không** dùng nó để đồng bộ luồng',
      'Hiểu ý nghĩa thật của ¦inline¦ hôm nay, so với macro',
      'Tính ¦sizeof¦ của struct có padding và sắp xếp thành viên để struct nhỏ hơn',
    ],
    sections: [
      {
        type: 'text', title: 'extern: "biến này được định nghĩa ở file khác"',
        md: R`¦extern int g_port;¦ là **khai báo**: báo cho trình biên dịch biết có một biến ¦g_port¦ kiểu ¦int¦ ở đâu đó, **không cấp bộ nhớ**. **Định nghĩa** ¦int g_port = 5060;¦ phải có **đúng một lần** trong một file ¦.cpp¦. Linker sẽ nối các chỗ dùng với định nghĩa đó.
- Quên định nghĩa → lỗi linker **undefined reference**.
- Viết định nghĩa trong header rồi nhiều file include → lỗi linker **multiple definition**.
- Lưu ý: biến ¦const¦ toàn cục trong C++ mặc định là internal linkage (mỗi file một bản), muốn dùng chung phải thêm ¦extern¦ hoặc dùng ¦inline constexpr¦ (C++17).

¦extern "C"¦ là chuyện khác: báo cho C++ **không đổi tên (name mangling)** hàm, để code C và C++ liên kết được với nhau.`,
      },
      {
        type: 'example', title: 'Chia sẻ một biến toàn cục giữa nhiều file', run: false,
        code: R`// config.h
#pragma once
extern int g_port;            // khai báo: "biến này có ở đâu đó"

// config.cpp
#include "config.h"
int g_port = 5060;            // định nghĩa: đúng 1 lần trong cả chương trình

// main.cpp
#include "config.h"
#include <iostream>
int main() { std::cout << g_port << "\n"; }   // in 5060

// g++ main.cpp config.cpp -o app`,
        note: 'Ví dụ nhiều file nên không bấm Chạy được; tự thử bằng ba file trên máy.',
      },
      {
        type: 'text', title: 'volatile: đừng tối ưu bỏ lần đọc/ghi này',
        md: R`¦volatile¦ báo cho trình biên dịch: giá trị biến **có thể thay đổi ngoài luồng chạy bình thường** của chương trình, nên **mỗi lần đọc/ghi phải thật sự truy cập bộ nhớ**, không được giữ trong thanh ghi hay bỏ đi.

Dùng khi: thanh ghi phần cứng ánh xạ bộ nhớ (lập trình nhúng), cờ ¦volatile std::sig_atomic_t¦ được sửa trong hàm xử lý tín hiệu (signal handler).

**Không dùng cho đa luồng**: ¦volatile¦ không làm ¦x++¦ thành nguyên tử (atomic), không đảm bảo thứ tự giữa các thread. Biến dùng chung giữa các thread phải là ¦std::atomic¦ hoặc được bảo vệ bằng ¦std::mutex¦. Đây là câu bẫy rất hay gặp.`,
      },
      {
        type: 'compare', title: 'Cờ dừng giữa hai thread',
        leftLabel: 'Sai: volatile không đồng bộ luồng',
        rightLabel: 'Đúng: std::atomic',
        left: R`volatile bool stop = false;
volatile int counter = 0;

// thread A: while (!stop) ++counter;
// thread B: stop = true;
// counter++ vẫn là đọc-sửa-ghi 3 bước,
// hai thread cùng ++ sẽ mất cập nhật (data race = UB)`,
        right: R`#include <atomic>
std::atomic<bool> stop{false};
std::atomic<int> counter{0};

// thread A: while (!stop) ++counter;   // ++ nguyên tử
// thread B: stop = true;               // thread A chắc chắn thấy
// Nhiều biến cần đổi cùng lúc → std::mutex`,
      },
      {
        type: 'text', title: 'inline hôm nay nghĩa là gì',
        md: R`Ngày xưa ¦inline¦ là **gợi ý** cho trình biên dịch "chèn thân hàm vào chỗ gọi" để đỡ chi phí gọi hàm. Bây giờ trình biên dịch (với ¦-O2¦) **tự quyết** chèn hay không, gần như bỏ qua gợi ý đó.

Ý nghĩa còn lại và quan trọng: **hàm (hoặc biến, từ C++17) ¦inline¦ được phép định nghĩa ở nhiều translation unit**, miễn là mọi định nghĩa giống nhau, linker giữ một bản. Nhờ vậy viết thân hàm trong **header** mà không bị lỗi multiple definition. Hàm định nghĩa ngay trong thân ¦class¦ tự động là ¦inline¦.

So với macro: hàm ¦inline¦ **có kiểm tra kiểu**, **tính đối số đúng một lần**, debug được.`,
      },
      {
        type: 'example', title: 'Bẫy macro so với hàm inline',
        code: R`#include <iostream>

#define SQUARE(x) x * x                     // macro: thay chữ
inline int square(int x) { return x * x; }  // hàm: có kiểu

int main() {
    std::cout << SQUARE(1 + 2) << " vs " << square(1 + 2) << "\n";
    // SQUARE(1 + 2) thành 1 + 2 * 1 + 2 = 5
}`,
        output: '5 vs 9',
      },
      {
        type: 'text', title: 'sizeof',
        md: R`¦sizeof¦ là toán tử **tính lúc biên dịch**, trả số byte (kiểu ¦size_t¦).
- ¦sizeof(char)¦ luôn bằng 1. Các kiểu khác **tùy nền tảng**: ¦long¦ là 8 byte trên Linux 64-bit nhưng 4 byte trên Windows. Khi kích thước quan trọng (giao thức mạng, file nhị phân) dùng ¦std::int32_t¦, ¦std::uint16_t¦… trong ¦<cstdint>¦.
- ¦sizeof¦ một mảng = tổng số byte; ¦sizeof¦ một con trỏ = 8 trên máy 64-bit; ¦sizeof¦ lớp rỗng = 1.
- ¦sizeof¦ một struct **có thể lớn hơn** tổng các thành viên vì **padding**.`,
      },
      {
        type: 'text', title: 'Alignment và padding',
        md: R`CPU đọc dữ liệu nhanh (và trên vài kiến trúc, mới đọc được) khi đối tượng nằm ở địa chỉ **chia hết cho alignment** của nó: ¦int¦ thường căn 4, ¦double¦ căn 8. Vì vậy trình biên dịch **chèn byte đệm (padding)**:
- giữa các thành viên, để thành viên sau được căn đúng;
- ở cuối struct, để kích thước struct là bội số của alignment lớn nhất (mảng các struct vẫn căn đúng).

Mẹo: **xếp thành viên từ lớn đến nhỏ** thì ít padding hơn.`,
      },
      {
        type: 'diagram', title: 'Cùng ba thành viên, thứ tự khác nhau',
        art: R`struct A { char c; int i; char d; };        sizeof(A) == 12
 byte:  0    1   2   3    4  5  6  7    8    9  10  11
       [c ][pad pad pad][ i  i  i  i ][d ][pad pad pad]

struct B { int i; char c; char d; };        sizeof(B) == 8
 byte:  0  1  2  3    4    5    6   7
       [ i  i  i  i ][c ][d ][pad pad]`,
      },
      {
        type: 'example', title: 'Đo sizeof và alignof',
        code: R`#include <iostream>
#include <cstddef>
#include <cstdint>

struct A { char c; int i; char d; };     // nhỏ - lớn - nhỏ
struct B { int i; char c; char d; };     // lớn trước
struct Packet { std::uint8_t type; std::uint32_t length; std::uint16_t id; };

int main() {
    std::cout << "A: " << sizeof(A) << " bytes, i o offset " << offsetof(A, i) << "\n";
    std::cout << "B: " << sizeof(B) << " bytes\n";
    std::cout << "Packet: " << sizeof(Packet) << " bytes (du lieu that chi 7)\n";
    std::cout << "alignof(int) = " << alignof(int) << ", alignof(double) = " << alignof(double) << "\n";
}`,
        output: 'A: 12 bytes, i o offset 4\nB: 8 bytes\nPacket: 12 bytes (du lieu that chi 7)\nalignof(int) = 4, alignof(double) = 8',
      },
      {
        type: 'warn', title: 'Đừng gửi struct thô qua mạng',
        md: R`¦send(sock, &pkt, sizeof pkt, 0)¦ gửi luôn cả **byte padding** và thứ tự byte (endianness) của máy bạn; máy bên kia có thể căn khác hoặc khác endianness. Hãy **ghi từng trường** vào buffer theo thứ tự byte mạng (¦htonl¦, ¦htons¦). ¦#pragma pack(1)¦ hay ¦__attribute__((packed))¦ bỏ được padding nhưng không chuẩn, truy cập không căn có thể chậm hơn, phải dùng rất cẩn thận.`,
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'extern declares a global that is defined in exactly one other file, so several files can share it; extern "C" turns off name mangling so C and C++ code can link. volatile tells the compiler not to optimize away reads and writes, which is for hardware registers and signal handlers; it does not make operations atomic, so for threads I use std::atomic or a mutex. Today inline mainly means a function can be defined in a header without multiple-definition errors. And sizeof of a struct includes padding, because each member must be aligned, so ordering members from largest to smallest can make it smaller.',
        vi: 'extern khai báo một biến toàn cục được định nghĩa ở đúng một file khác, để nhiều file dùng chung; extern "C" tắt name mangling để code C và C++ liên kết được. volatile bảo trình biên dịch không tối ưu bỏ các lần đọc ghi, dùng cho thanh ghi phần cứng và signal handler; nó không làm thao tác thành nguyên tử, nên với đa luồng tôi dùng std::atomic hoặc mutex. Ngày nay inline chủ yếu có nghĩa là hàm được định nghĩa trong header mà không lỗi multiple definition. Còn sizeof của struct có tính cả padding vì mỗi thành viên phải được căn, nên xếp thành viên từ lớn đến nhỏ có thể làm struct nhỏ hơn.',
      },
    ],
    quiz: [
      { q: '¦extern int g;¦ đặt trong header có tác dụng gì?', options: ['Định nghĩa và cấp bộ nhớ cho ¦g¦', 'Chỉ khai báo; định nghĩa ¦int g = ...;¦ phải có ở đúng một file ¦.cpp¦', 'Làm ¦g¦ chỉ thấy trong header', 'Làm ¦g¦ thành hằng'], answer: 1, explain: 'Khai báo không cấp bộ nhớ. Thiếu định nghĩa → undefined reference; định nghĩa nhiều nơi → multiple definition.' },
      { q: 'Hai thread cùng ¦++counter¦ trên ¦volatile int counter¦. Kết quả?', options: ['Luôn đúng vì volatile', 'Có thể mất cập nhật: volatile không làm ++ nguyên tử; dùng ¦std::atomic<int>¦ hoặc mutex', 'Lỗi biên dịch', 'Chương trình chạy chậm nhưng đúng'], answer: 1, explain: '¦++¦ gồm đọc, cộng, ghi. ¦volatile¦ chỉ ngăn tối ưu, không ngăn hai thread xen nhau.' },
      { q: 'Với ¦#define SQUARE(x) x * x¦, ¦SQUARE(2 + 3)¦ bằng bao nhiêu?', options: ['25', '11', '10', '13'], answer: 1, explain: 'Thay chữ thành ¦2 + 3 * 2 + 3¦ = 11. Hàm ¦inline¦ hay ¦constexpr¦ cho 25.' },
      { q: '¦struct S { char a; double b; char c; };¦ trên máy 64-bit thường có ¦sizeof¦ bằng?', options: ['10', '16', '24', '12'], answer: 2, explain: '¦a¦ ở 0, đệm tới 8 cho ¦b¦ (8..15), ¦c¦ ở 16, đệm cuối tới bội số 8 → 24. Xếp ¦double, char, char¦ thì còn 16.' },
      { q: 'Ý nghĩa chính của ¦inline¦ trong C++ hiện đại?', options: ['Bắt buộc trình biên dịch chèn thân hàm', 'Cho phép định nghĩa hàm/biến ở nhiều file (trong header) mà không lỗi multiple definition', 'Làm hàm chạy trên stack', 'Biến hàm thành macro'], answer: 1, explain: 'Việc có chèn thân hàm hay không do trình biên dịch tự quyết khi tối ưu.' },
    ],
    cards: ['cpp-core-extern', 'jd-c-volatile', 'cpp-core-inline', 'cpp-core-inline-macro', 'cpp-mem-padding', 'cpp-core-types'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/storage_duration',
      'https://en.cppreference.com/w/cpp/language/language_linkage',
      'https://en.cppreference.com/w/cpp/language/cv',
      'https://en.cppreference.com/w/cpp/language/inline',
      'https://en.cppreference.com/w/cpp/language/object',
      'https://en.cppreference.com/w/cpp/language/sizeof',
    ],
  },

  // ---------------------------------------------------------------- 6
  {
    id: 'ep-kieu',
    part: 'core',
    title: 'Ép kiểu: static_cast, dynamic_cast, const_cast, reinterpret_cast',
    minutes: 15,
    hook: '"Vì sao C++ có tới bốn kiểu cast, sao không dùng ¦(int)x¦ cho nhanh?" Câu này kiểm tra bạn có hiểu an toàn kiểu, đa hình và RTTI hay không.',
    goals: [
      'Nói được mỗi kiểu cast dùng khi nào, kiểm tra lúc biên dịch hay lúc chạy',
      'Biết ¦dynamic_cast¦ trả ¦nullptr¦ (con trỏ) hoặc ném ¦std::bad_cast¦ (tham chiếu) và cần hàm virtual',
      'Giải thích vì sao tránh ép kiểu kiểu C',
    ],
    sections: [
      {
        type: 'text', title: 'Vì sao có 4 kiểu cast',
        md: R`Ép kiểu kiểu C ¦(int)x¦ hay ¦(Dog*)p¦ là "dao đa năng": trình biên dịch thử lần lượt ¦const_cast¦, ¦static_cast¦, ¦reinterpret_cast¦… và **âm thầm làm cái nào được**, kể cả bỏ ¦const¦ hay đọc bừa bit. Bạn không thấy được ý định, và rất khó ¦grep¦ để tìm.

C++ tách thành 4 toán tử có tên, mỗi cái làm **một việc**, trình biên dịch **từ chối** khi bạn dùng sai việc. Đọc code thấy ¦reinterpret_cast¦ là biết ngay chỗ đó cần soi kỹ.`,
      },
      {
        type: 'table', title: 'Bốn kiểu cast',
        head: ['Cast', 'Dùng khi', 'Kiểm tra', 'Ví dụ'],
        rows: [
          ['¦static_cast¦', 'chuyển đổi "bình thường": số ↔ số, enum ↔ int, ¦void*¦ → ¦T*¦, ép lên lớp cha, ép xuống khi **chắc chắn** đúng kiểu', 'lúc biên dịch', '¦static_cast<int>(3.7)¦ → 3'],
          ['¦dynamic_cast¦', 'ép xuống (downcast) **an toàn** trong cây kế thừa có hàm virtual', 'lúc chạy (RTTI)', '¦dynamic_cast<Dog*>(a)¦ → ¦nullptr¦ nếu ¦a¦ không phải Dog'],
          ['¦const_cast¦', 'thêm/bỏ ¦const¦, ví dụ gọi API cũ nhận ¦char*¦ nhưng không sửa', 'lúc biên dịch', 'sửa đối tượng vốn là ¦const¦ → undefined behavior'],
          ['¦reinterpret_cast¦', 'đọc lại bit: con trỏ ↔ số nguyên, buffer byte ↔ con trỏ kiểu khác', 'không kiểm tra gì', 'chỉ cho code cấp thấp, dễ undefined behavior'],
        ],
      },
      {
        type: 'example', title: 'static_cast, enum class và dynamic_cast',
        code: R`#include <iostream>
#include <typeinfo>

struct Animal { virtual ~Animal() = default; };   // có hàm virtual → dùng được dynamic_cast
struct Dog : Animal { void bark() const { std::cout << "Gau!\n"; } };
struct Cat : Animal {};
enum class Code { Ok = 200, NotFound = 404 };

int main() {
    double d = 3.99;
    int i = static_cast<int>(d);                  // bỏ phần thập phân → 3
    int code = static_cast<int>(Code::NotFound);  // enum class → int phải ép rõ
    std::cout << i << " " << code << "\n";

    Animal* a1 = new Dog;
    Animal* a2 = new Cat;
    if (Dog* dog = dynamic_cast<Dog*>(a1)) dog->bark();        // đúng là Dog
    if (dynamic_cast<Dog*>(a2) == nullptr) std::cout << "a2 khong phai Dog\n";
    try {
        Dog& ref = dynamic_cast<Dog&>(*a2);   // với tham chiếu: sai kiểu thì ném bad_cast
        ref.bark();
    } catch (const std::bad_cast&) {
        std::cout << "bad_cast\n";
    }
    delete a1;
    delete a2;
}`,
        output: '3 404\nGau!\na2 khong phai Dog\nbad_cast',
      },
      {
        type: 'example', title: 'const_cast và reinterpret_cast (dùng đúng chỗ)',
        code: R`#include <iostream>
#include <cstdint>
#include <cstring>

void legacyPrint(char* s) { std::cout << s << "\n"; }   // API cũ: nhận char* nhưng không sửa

int main() {
    const char* msg = "hello";
    legacyPrint(const_cast<char*>(msg));   // OK vì hàm KHÔNG sửa chuỗi
    // const_cast<char*>(msg)[0] = 'H';    // undefined behavior: chuỗi hằng

    std::uint32_t value = 0x01020304;
    const unsigned char* bytes = reinterpret_cast<const unsigned char*>(&value); // xem từng byte
    std::cout << "byte dau = " << int(bytes[0])
              << (bytes[0] == 4 ? " (little-endian)" : " (big-endian)") << "\n";

    std::uint32_t copy;
    std::memcpy(&copy, bytes, sizeof copy);   // đọc lại an toàn bằng memcpy
    std::cout << std::hex << copy << "\n";
}`,
        output: 'hello\nbyte dau = 4 (little-endian)\n1020304',
        note: 'Máy x86/ARM thông thường là little-endian nên byte đầu là 0x04.',
      },
      {
        type: 'compare', title: 'Ép kiểu kiểu C che giấu lỗi',
        leftLabel: 'C-style: biên dịch được, chạy là UB',
        rightLabel: 'Named cast: trình biên dịch chặn',
        left: R`const int limit = 10;
int* p = (int*)&limit;   // âm thầm bỏ const
*p = 20;                 // undefined behavior

double d = 2.5;
long long addr = (long long)&d; // âm thầm thành reinterpret_cast`,
        right: R`const int limit = 10;
// int* p = static_cast<int*>(&limit);
//   → lỗi biên dịch: static_cast không bỏ const

int n = static_cast<int>(2.5);  // rõ ý: chuyển số
// Muốn tìm chỗ ép nguy hiểm:
//   grep -rn "reinterpret_cast" src/`,
      },
      {
        type: 'warn', title: 'dynamic_cast cần lớp đa hình',
        md: R`¦dynamic_cast¦ dùng thông tin kiểu lúc chạy (RTTI), nên lớp cha phải có **ít nhất một hàm virtual** (thường là virtual destructor), nếu không thì lỗi biên dịch. Nó có chi phí lúc chạy. Nếu code ép xuống liên tục để "xem đối tượng là loại gì", thường là thiết kế nên dùng **hàm virtual** thay thế.`,
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'I use static_cast for normal conversions like double to int or an enum class to int. dynamic_cast safely downcasts a base pointer at runtime: it returns nullptr for pointers or throws std::bad_cast for references if the object is not that type, and it needs a polymorphic base class. const_cast adds or removes const, only for calling old APIs that do not really modify the data. reinterpret_cast reinterprets raw bits for low-level code. I avoid C-style casts because they can silently do any of these and are hard to search for.',
        vi: 'Tôi dùng static_cast cho chuyển đổi thông thường như double sang int hay enum class sang int. dynamic_cast ép xuống an toàn lúc chạy: trả nullptr với con trỏ hoặc ném std::bad_cast với tham chiếu nếu đối tượng không đúng kiểu, và cần lớp cha đa hình. const_cast thêm hoặc bỏ const, chỉ để gọi API cũ không thật sự sửa dữ liệu. reinterpret_cast đọc lại bit cho code cấp thấp. Tôi tránh ép kiểu kiểu C vì nó có thể âm thầm làm bất kỳ việc nào trong số đó và khó tìm.',
      },
    ],
    quiz: [
      { q: 'Chuyển ¦double¦ sang ¦int¦ thì dùng cast nào?', options: ['¦reinterpret_cast¦', '¦static_cast¦', '¦const_cast¦', '¦dynamic_cast¦'], answer: 1, explain: 'Chuyển đổi số học thông thường là việc của ¦static_cast¦.' },
      { q: '¦dynamic_cast<Dog*>(p)¦ khi ¦p¦ thật ra trỏ tới một ¦Cat¦ thì sao?', options: ['Ném ngoại lệ', 'Trả ¦nullptr¦', 'Trả con trỏ sai, dùng là crash', 'Lỗi biên dịch'], answer: 1, explain: 'Với con trỏ trả ¦nullptr¦, với tham chiếu ném ¦std::bad_cast¦.' },
      { q: 'Điều kiện để dùng ¦dynamic_cast¦ ép xuống?', options: ['Lớp cha có ít nhất một hàm virtual', 'Lớp con không có thành viên', 'Phải bật ¦-O2¦', 'Không cần điều kiện'], answer: 0, explain: 'Lớp cha phải đa hình (polymorphic) thì mới có RTTI để kiểm tra lúc chạy.' },
      { q: 'Dùng ¦const_cast¦ bỏ ¦const¦ rồi sửa một biến vốn khai báo ¦const int x = 5;¦ thì?', options: ['Hợp lệ', 'Undefined behavior', 'Lỗi biên dịch', 'Chỉ sửa bản sao'], answer: 1, explain: '¦const_cast¦ chỉ an toàn khi đối tượng gốc không phải const, hoặc khi bạn không thật sự sửa.' },
      { q: 'Vì sao tránh ép kiểu kiểu C ¦(T)x¦?', options: ['Nó chậm hơn', 'Nó có thể âm thầm bỏ const hoặc đọc lại bit, khó thấy ý định và khó tìm', 'Nó không chạy trên Linux', 'Nó bị bỏ khỏi C++17'], answer: 1, explain: 'Named cast nói rõ ý định và cho trình biên dịch kiểm tra.' },
    ],
    cards: ['cpp-core-casts', 'cpp-core-four-casts', 'cpp-core-enum-class'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/static_cast',
      'https://en.cppreference.com/w/cpp/language/dynamic_cast',
      'https://en.cppreference.com/w/cpp/language/const_cast',
      'https://en.cppreference.com/w/cpp/language/reinterpret_cast',
      'https://en.cppreference.com/w/cpp/language/explicit_cast',
    ],
  },

  // ---------------------------------------------------------------- 7
  {
    id: 'bien-dich',
    part: 'core',
    title: 'Quá trình biên dịch: Preprocessor → Compiler → Assembler → Linker',
    minutes: 20,
    hook: 'Ở dự án thật bạn sẽ gặp lỗi linker sớm hơn bạn nghĩ. Người phỏng vấn hỏi 4 bước biên dịch để xem bạn có tự đọc và sửa được ¦undefined reference¦ hay ¦multiple definition¦ không.',
    goals: [
      'Kể 4 bước biên dịch, đầu vào và đầu ra của mỗi bước',
      'Phân biệt lỗi biên dịch (compile error) với lỗi liên kết (linker error)',
      'Giải thích nguyên nhân ¦undefined reference¦ và ¦multiple definition¦',
      'Hiểu header guard / ¦#pragma once¦ chặn được gì và không chặn được gì',
    ],
    sections: [
      {
        type: 'diagram', title: 'Từ file .cpp tới file chạy được',
        art: R` main.cpp                    util.cpp
    │ 1. Preprocessor (g++ -E)      │   chép nội dung #include, thay #define,
    ▼                               ▼   xử lý #if/#ifdef, bỏ chú thích
 main.i                      util.i
    │ 2. Compiler (g++ -S)          │   kiểm cú pháp, kiểu, tối ưu
    ▼                               ▼   → hợp ngữ (assembly)
 main.s                      util.s
    │ 3. Assembler (g++ -c)         │   hợp ngữ → mã máy
    ▼                               ▼   + bảng ký hiệu (hàm nào có, hàm nào cần)
 main.o                      util.o
    └──────────────┬──────────────┘
                   │ 4. Linker (ld, g++ gọi giúp)
                   ▼   nối các .o + thư viện, gắn mỗi lời gọi
                  app  với định nghĩa của nó`,
        md: 'Mỗi file ¦.cpp¦ (cộng mọi header nó include) gọi là một **translation unit** và được biên dịch **độc lập**. Chỉ tới bước 4 các file mới "gặp nhau".',
      },
      {
        type: 'cmd', title: 'Chạy từng bước bằng g++',
        code: R`g++ -E main.cpp -o main.i     # 1. chỉ tiền xử lý (xem file sau khi chép #include)
g++ -S main.cpp -o main.s     # 2. dừng ở hợp ngữ
g++ -c main.cpp -o main.o     # 3. dừng ở file object
g++ -c util.cpp -o util.o
g++ main.o util.o -o app      # 4. liên kết

# Thường gộp một lệnh:
g++ -std=c++17 -Wall -Wextra main.cpp util.cpp -o app
# Dùng thư viện ngoài: đặt -l sau các file .o / .cpp
g++ main.o net.o -o app -lpthread`,
      },
      {
        type: 'table', title: 'Lỗi biên dịch hay lỗi linker?',
        head: ['Loại lỗi', 'Xảy ra ở', 'Thông báo mẫu', 'Nguyên nhân thường gặp'],
        rows: [
          ['Compile error', 'bước 2, trong một file', '¦error: ‘x’ was not declared in this scope¦, ¦expected ‘;’¦', 'sai cú pháp, sai kiểu, thiếu ¦#include¦, gọi hàm chưa khai báo'],
          ['Linker: undefined reference', 'bước 4', '¦undefined reference to ‘parse(std::string const&)’¦', 'có khai báo nhưng không có định nghĩa; quên biên dịch/liên kết file ¦.cpp¦; quên thư viện (¦-l...¦); chữ ký khai báo và định nghĩa lệch nhau'],
          ['Linker: multiple definition', 'bước 4', '¦multiple definition of ‘counter’¦', 'định nghĩa hàm/biến thường (không ¦inline¦) trong header mà nhiều file ¦.cpp¦ cùng include'],
        ],
      },
      {
        type: 'text', title: 'Khai báo và định nghĩa',
        md: R`- **Khai báo** (declaration) nói "có thứ này, kiểu thế này": ¦int add(int, int);¦, ¦extern int g;¦, ¦class Parser;¦. Khai báo bao nhiêu lần cũng được.
- **Định nghĩa** (definition) tạo ra nó thật: thân hàm ¦int add(int a, int b) { return a + b; }¦, ¦int g = 0;¦.
- **Quy tắc một định nghĩa (ODR)**: hàm và biến thường chỉ được **định nghĩa một lần trong cả chương trình**. Riêng định nghĩa ¦class¦, hàm/biến ¦inline¦ và template được lặp lại ở mỗi translation unit (giống hệt nhau), nên được đặt trong header.

Vì vậy: **header** chứa khai báo, định nghĩa class, hàm ¦inline¦, template; **file ¦.cpp¦** chứa định nghĩa hàm và biến toàn cục.`,
      },
      {
        type: 'compare', title: 'Header viết sai và viết đúng',
        leftLabel: 'Sai: thiếu guard, định nghĩa hàm thường trong header',
        rightLabel: 'Đúng: guard + chỉ khai báo (hoặc inline)',
        left: R`// util.h
struct Point { int x, y; };
int add(int a, int b) { return a + b; }

// main.cpp include "util.h" và "geo.h",
// geo.h lại include "util.h"
//  → error: redefinition of 'struct Point'
//    (lỗi BIÊN DỊCH, trong một file)

// a.cpp và b.cpp cùng include "util.h"
//  → multiple definition of 'add(int, int)'
//    (lỗi LINKER, giữa hai file)`,
        right: R`// util.h
#pragma once        // hoặc #ifndef UTIL_H / #define UTIL_H ... #endif
struct Point { int x, y; };
int add(int a, int b);                     // chỉ khai báo
inline int twice(int a) { return 2 * a; }  // inline: được ở header

// util.cpp
#include "util.h"
int add(int a, int b) { return a + b; }    // định nghĩa đúng 1 lần`,
        note: 'Header guard chỉ chặn một header bị chép **hai lần vào cùng một file .cpp**. Nó **không** chặn được lỗi multiple definition giữa nhiều file .cpp; cái đó phải sửa bằng cách đưa định nghĩa ra .cpp hoặc dùng ¦inline¦.',
      },
      {
        type: 'text', title: 'Namespace và "using namespace std"',
        md: R`Namespace gom tên vào một "họ" để tránh trùng: ¦net::port()¦ và ¦db::port()¦ sống chung được. Viết ¦using namespace std;¦ **trong header** là thói quen xấu: mọi file include header đó bị kéo cả thư viện chuẩn vào phạm vi toàn cục, dễ đụng tên (¦count¦, ¦distance¦, ¦data¦…). Trong header viết đầy đủ ¦std::string¦; trong file ¦.cpp¦ có thể ¦using std::string;¦ cho gọn.`,
      },
      {
        type: 'example', title: 'Preprocessor và namespace trong một file',
        code: R`#include <iostream>
#define DEBUG_LOG 1

namespace net { int port() { return 5060; } }
namespace db  { int port() { return 5432; } }   // cùng tên, khác namespace → không đụng

int main() {
#if DEBUG_LOG
    std::cout << "[debug] dang chay\n";          // dòng này chỉ có khi DEBUG_LOG = 1
#endif
    std::cout << net::port() << " " << db::port() << "\n";
}`,
        output: '[debug] dang chay\n5060 5432',
        note: 'Sửa thử ¦#define DEBUG_LOG 0¦ rồi Chạy: dòng debug biến mất vì preprocessor đã xóa nó trước khi biên dịch.',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'Building C++ has four steps. The preprocessor expands includes and macros, the compiler checks syntax and types and produces assembly, the assembler turns it into an object file, and the linker combines all object files and libraries into the executable. A compile error is inside one file, like a typo or a wrong type. A linker error like undefined reference means a function was declared but its definition was never linked, for example I forgot a .cpp file or a library, and multiple definition usually means a non-inline function was defined in a header. Include guards or #pragma once only stop a header from being included twice into the same file.',
        vi: 'Biên dịch C++ có bốn bước. Preprocessor chép include và thay macro, compiler kiểm cú pháp và kiểu rồi sinh hợp ngữ, assembler chuyển thành file object, và linker nối mọi file object và thư viện thành file chạy được. Lỗi biên dịch nằm trong một file, như gõ sai hay sai kiểu. Lỗi linker như undefined reference nghĩa là hàm đã khai báo nhưng định nghĩa không được liên kết, ví dụ quên một file .cpp hay một thư viện, còn multiple definition thường là do định nghĩa hàm thường trong header. Include guard hay #pragma once chỉ chặn một header bị include hai lần vào cùng một file.',
      },
    ],
    quiz: [
      { q: '¦undefined reference to ‘foo()’¦ là lỗi ở bước nào?', options: ['Preprocessor', 'Compiler', 'Linker', 'Lúc chạy'], answer: 2, explain: 'Trình biên dịch đã thấy khai báo nên cho qua; linker không tìm được định nghĩa.' },
      { q: 'Header guard (¦#ifndef/#define/#endif¦ hoặc ¦#pragma once¦) ngăn được gì?', options: ['Lỗi multiple definition giữa nhiều file .cpp', 'Một header bị chép hai lần vào cùng một file .cpp', 'Lỗi undefined reference', 'Mọi lỗi linker'], answer: 1, explain: 'Guard hoạt động trong từng translation unit, không có tác dụng giữa các file .cpp khác nhau.' },
      { q: 'Lệnh nào dừng sau khi tạo file object ¦.o¦?', options: ['¦g++ -E¦', '¦g++ -S¦', '¦g++ -c¦', '¦g++ -o¦'], answer: 2, explain: '¦-E¦ dừng sau tiền xử lý, ¦-S¦ sau khi ra hợp ngữ, ¦-c¦ sau khi ra file object.' },
      { q: 'Header có ¦int counter = 0;¦ được ¦a.cpp¦ và ¦b.cpp¦ cùng include. Sửa thế nào?', options: ['Thêm ¦#pragma once¦', 'Header để ¦extern int counter;¦, định nghĩa ¦int counter = 0;¦ ở đúng một .cpp (hoặc ¦inline int counter = 0;¦ C++17)', 'Đổi thành ¦static¦ trong header là chuẩn nhất', 'Đổi tên biến'], answer: 1, explain: 'Thêm guard không giúp vì lỗi nằm giữa hai file. ¦static¦ trong header làm mỗi file có một biến riêng, thường không phải ý muốn.' },
      { q: 'Bước nào xử lý ¦#define¦ và ¦#include¦?', options: ['Preprocessor', 'Compiler', 'Assembler', 'Linker'], answer: 0, explain: 'Preprocessor làm việc thuần trên văn bản trước khi trình biên dịch thấy code.' },
    ],
    cards: ['cpp-core-build-steps', 'cpp-core-headers', 'cpp-core-odr', 'cpp-core-namespace', 'cpp-tools-multi-file'],
    sources: [
      'https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html',
      'https://en.cppreference.com/w/cpp/language/translation_phases',
      'https://en.cppreference.com/w/cpp/language/definition',
      'https://en.cppreference.com/w/cpp/preprocessor/include',
      'https://en.cppreference.com/w/cpp/language/namespace',
    ],
  },

  // ---------------------------------------------------------------- 8
  {
    id: 'ngon-ngu-c',
    part: 'core',
    title: 'C cho người viết C++: chuỗi C, struct, bit, endianness',
    minutes: 25,
    hook: 'JD Endava ghi "C/C++": code viễn thông có nhiều phần C thuần (parse gói tin, bit cờ, thứ tự byte). Bạn cần đọc và viết C an toàn, không chỉ C++.',
    goals: [
      'Nêu khác biệt chính giữa C và C++, và ¦extern "C"¦ dùng làm gì',
      'Hiểu chuỗi C kết thúc bằng ¦\\0¦, ¦sizeof¦ khác ¦strlen¦, và các hàm chuỗi nguy hiểm',
      'Bật, tắt, đảo, kiểm tra một bit',
      'Giải thích endianness, network byte order và đọc an toàn một trường từ buffer',
    ],
    sections: [
      {
        type: 'table', title: 'C và C++ khác nhau ở đâu',
        head: ['Chủ đề', 'C', 'C++'],
        rows: [
          ['Kiểu lập trình', 'thủ tục', 'đa mô hình: thủ tục, OOP, generic (template)'],
          ['Bộ nhớ', '¦malloc¦ / ¦free¦ thủ công', '¦new¦/¦delete¦, RAII, smart pointer, container'],
          ['Chuỗi', 'mảng ¦char¦ kết thúc bằng ¦\\0¦', '¦std::string¦'],
          ['Báo lỗi', 'mã lỗi trả về, ¦errno¦', 'ngoại lệ, mã lỗi, ¦std::optional¦'],
          ['Nạp chồng hàm', 'không có', 'có (nhờ name mangling)'],
          ['Tham chiếu, class, template', 'không có', 'có'],
        ],
      },
      {
        type: 'text', title: 'extern "C"',
        md: R`C++ **đổi tên hàm** (name mangling) để mã hóa kiểu tham số vào tên, nhờ đó mới có nạp chồng: ¦add(int,int)¦ thành kiểu ¦_Z3addii¦. C không làm vậy, tên hàm giữ nguyên ¦add¦. Nếu C++ gọi một hàm viết bằng C mà không báo, linker sẽ tìm ¦_Z3addii¦ và không thấy → **undefined reference**.

Cách làm: khai báo trong ¦extern "C" { ... }¦. Header C dùng chung cho cả hai thường viết:
¦#ifdef __cplusplus¦ ¦extern "C" {¦ ¦#endif¦ … ¦#ifdef __cplusplus¦ ¦}¦ ¦#endif¦.`,
      },
      {
        type: 'text', title: 'Chuỗi C',
        md: R`Chuỗi C là **mảng ¦char¦ kết thúc bằng ký tự ¦'\0'¦**. Mọi hàm chuỗi (¦strlen¦, ¦strcpy¦, ¦printf("%s")¦) đọc tới khi gặp ¦'\0'¦.
- ¦strlen(s)¦ đếm số ký tự **trước** ¦'\0'¦, chạy O(n).
- ¦sizeof(buf)¦ cho **kích thước mảng** (kể cả chỗ trống và ¦'\0'¦); nếu chỉ có ¦char*¦ thì ¦sizeof¦ ra **kích thước con trỏ**.
- Quên ¦'\0'¦ → hàm đọc lố ra ngoài mảng: buffer over-read, in rác hoặc crash.`,
      },
      {
        type: 'example', title: 'sizeof, strlen và snprintf',
        code: R`#include <cstdio>
#include <cstring>

int main() {
    char name[16] = "SIP";
    std::printf("sizeof=%zu strlen=%zu\n", sizeof(name), std::strlen(name)); // 16 vs 3
    const char* p = name;
    std::printf("sizeof(con tro)=%zu\n", sizeof(p));      // 8 trên máy 64-bit

    char buf[8];
    std::snprintf(buf, sizeof buf, "%s-%d", "INVITE", 200);  // không bao giờ tràn, luôn có '\0'
    std::printf("[%s]\n", buf);                            // bị cắt còn 7 ký tự
}`,
        output: 'sizeof=16 strlen=3\nsizeof(con tro)=8\n[INVITE-]',
      },
      {
        type: 'table', title: 'Hàm chuỗi nguy hiểm và thay thế',
        head: ['Hàm nguy hiểm', 'Vì sao', 'Dùng thay'],
        rows: [
          ['¦gets¦', 'không biết kích thước buffer nên luôn có thể tràn; đã bị bỏ khỏi C11 và C++14', '¦fgets(buf, sizeof buf, stdin)¦, ¦std::getline¦'],
          ['¦strcpy¦, ¦strcat¦', 'không kiểm tra chỗ trống của buffer đích', '¦snprintf¦, ¦std::string¦'],
          ['¦sprintf¦', 'có thể ghi vượt buffer', '¦snprintf¦ (truyền kích thước)'],
          ['¦scanf("%s")¦', 'không giới hạn độ dài', '¦scanf("%15s", buf)¦ hoặc ¦fgets¦'],
        ],
      },
      {
        type: 'text', title: 'struct và typedef trong C',
        md: R`- Trong C phải viết ¦struct Point p;¦; muốn viết gọn ¦Point p;¦ thì ¦typedef struct { int x; int y; } Point;¦.
- Gán struct ¦a = b;¦ **chép toàn bộ byte** (copy nông): nếu trong struct có con trỏ thì hai struct cùng trỏ một chỗ.
- Struct lớn thì truyền **con trỏ**: ¦void print(const struct Config* cfg)¦, vừa không copy vừa không sửa được.`,
      },
      {
        type: 'text', title: 'Thao tác bit',
        md: R`Mỗi bit là một cờ bật/tắt, hay gặp trong header gói tin và thanh ghi:
- Bật bit n: ¦x |= (1u << n);¦
- Tắt bit n: ¦x &= ~(1u << n);¦
- Đảo bit n: ¦x ^= (1u << n);¦
- Kiểm tra bit n: ¦(x >> n) & 1u¦ hoặc ¦(x & (1u << n)) != 0¦

Dùng **kiểu không dấu** (¦unsigned¦, ¦uint8_t¦, ¦uint32_t¦): dịch số âm sang phải cho kết quả tùy trình biên dịch, dịch trái làm tràn số có dấu là undefined behavior.`,
      },
      {
        type: 'example', title: 'Bật, tắt, đảo và kiểm tra cờ',
        code: R`#include <cstdio>
#include <cstdint>

int main() {
    std::uint8_t flags = 0;              // 8 cờ trong 1 byte
    const int ACK = 0, SYN = 1, FIN = 2;
    flags |= (1u << SYN);                // bật SYN   → 0000 0010
    flags |= (1u << ACK);                // bật ACK   → 0000 0011
    flags &= ~(1u << ACK);               // tắt ACK   → 0000 0010
    flags ^= (1u << FIN);                // đảo FIN   → 0000 0110
    std::printf("flags = 0x%02X\n", flags);
    std::printf("SYN bat? %u, ACK bat? %u\n", (flags >> SYN) & 1u, (flags >> ACK) & 1u);
}`,
        output: 'flags = 0x06\nSYN bat? 1, ACK bat? 0',
      },
      {
        type: 'text', title: 'Endianness và network byte order',
        md: R`Số nhiều byte được lưu theo thứ tự nào trong bộ nhớ:
- **Little-endian** (x86, phần lớn ARM): byte **nhỏ nhất đứng trước**.
- **Big-endian**: byte **lớn nhất đứng trước**.

Giao thức mạng thống nhất dùng **big-endian**, gọi là **network byte order**. Trước khi gửi, đổi số từ thứ tự của máy sang thứ tự mạng bằng ¦htonl¦ (32 bit) / ¦htons¦ (16 bit); khi nhận thì đổi ngược bằng ¦ntohl¦ / ¦ntohs¦. Trên máy big-endian các hàm này không làm gì, nên code vẫn đúng ở mọi nơi.`,
      },
      {
        type: 'diagram', title: 'Số 0x01020304 trong bộ nhớ',
        art: R` địa chỉ:        +0    +1    +2    +3
 little-endian:  04    03    02    01     (x86)
 big-endian:     01    02    03    04     (network byte order)`,
      },
      {
        type: 'example', title: 'Đọc an toàn trường độ dài 4 byte từ buffer mạng',
        code: R`#include <cstdio>
#include <cstdint>
#include <cstddef>
#include <optional>

// Đọc số 32-bit big-endian (network byte order) tại offset, có kiểm tra biên
std::optional<std::uint32_t> readU32BE(const std::uint8_t* buf, std::size_t len, std::size_t off) {
    if (off > len || len - off < 4) return std::nullopt;   // không đủ 4 byte → không đọc
    return (std::uint32_t(buf[off]) << 24) | (std::uint32_t(buf[off + 1]) << 16) |
           (std::uint32_t(buf[off + 2]) << 8) | std::uint32_t(buf[off + 3]);
}

int main() {
    const std::uint8_t packet[] = {0x01, 0x00, 0x00, 0x01, 0x2C, 0xFF};
    auto len = readU32BE(packet, sizeof packet, 1);   // byte 1..4 = 00 00 01 2C
    if (len) std::printf("length = %u\n", *len);         // 0x12C = 300
    auto bad = readU32BE(packet, sizeof packet, 4);   // chỉ còn 2 byte
    std::printf("doc o offset 4: %s\n", bad ? "co" : "khong du du lieu");
}`,
        output: 'length = 300\ndoc o offset 4: khong du du lieu',
        note: 'Ghép từng byte bằng phép dịch cho kết quả đúng trên mọi máy, không phụ thuộc endianness của máy đang chạy.',
      },
      {
        type: 'warn', title: 'Đừng ép con trỏ buffer thành uint32_t*',
        md: R`¦uint32_t len = *(uint32_t*)(buf + off);¦ trông gọn nhưng có ba lỗi: địa chỉ có thể **không căn 4 byte**, vi phạm quy tắc **strict aliasing** (undefined behavior), và đọc theo **endianness của máy** chứ không phải thứ tự mạng. Cách đúng: kiểm tra độ dài, rồi ghép byte như trên, hoặc ¦memcpy¦ vào biến rồi ¦ntohl¦.`,
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'A C string is a char array that ends with a null terminator. strlen counts the characters before the terminator, while sizeof gives the size of the array, or of the pointer if I only have a char pointer. Functions like strcpy, sprintf and gets do not know the buffer size and can overflow, so I use snprintf, fgets or std::string. When I read numbers from a network buffer I first check that enough bytes are left, and I convert from network byte order, which is big-endian, with ntohl or by combining the bytes with shifts.',
        vi: 'Chuỗi C là mảng char kết thúc bằng ký tự null. strlen đếm số ký tự trước ký tự kết thúc, còn sizeof cho kích thước mảng, hoặc kích thước con trỏ nếu tôi chỉ có char*. Các hàm như strcpy, sprintf và gets không biết kích thước buffer nên có thể tràn, vì vậy tôi dùng snprintf, fgets hoặc std::string. Khi đọc số từ buffer mạng, tôi kiểm tra còn đủ byte trước, rồi đổi từ network byte order, tức big-endian, bằng ntohl hoặc ghép các byte bằng phép dịch.',
      },
    ],
    quiz: [
      { q: '¦char s[10] = "abc";¦ thì ¦sizeof(s)¦ và ¦strlen(s)¦ bằng?', options: ['10 và 3', '4 và 3', '3 và 3', '10 và 10'], answer: 0, explain: '¦sizeof¦ cho kích thước mảng (10), ¦strlen¦ đếm ký tự trước ¦\\0¦ (3).' },
      { q: 'Thay thế an toàn cho ¦sprintf(buf, "%s", s)¦ là?', options: ['¦strcpy¦', '¦snprintf(buf, sizeof buf, "%s", s)¦', '¦gets¦', '¦strcat¦'], answer: 1, explain: '¦snprintf¦ nhận kích thước buffer, không bao giờ ghi vượt và luôn thêm ¦\\0¦.' },
      { q: 'Câu lệnh nào **tắt** bit thứ n của ¦x¦?', options: ['¦x |= (1u << n);¦', '¦x &= ~(1u << n);¦', '¦x ^= (1u << n);¦', '¦x >>= n;¦'], answer: 1, explain: '¦~(1u << n)¦ có mọi bit là 1 trừ bit n; AND với nó xóa đúng bit n.' },
      { q: 'Network byte order là?', options: ['Little-endian', 'Big-endian', 'Tùy hệ điều hành', 'Tùy giao thức'], answer: 1, explain: 'Byte lớn nhất đứng trước. Dùng ¦htonl/htons¦ khi gửi, ¦ntohl/ntohs¦ khi nhận.' },
      { q: 'Vì sao khai báo hàm thư viện C trong ¦extern "C"¦ khi dùng từ C++?', options: ['Để hàm chạy nhanh hơn', 'Để C++ không đổi tên hàm (name mangling), linker tìm đúng tên', 'Để bật kiểm tra kiểu', 'Để hàm được inline'], answer: 1, explain: 'Thiếu ¦extern "C"¦, C++ tìm tên đã mangle và báo undefined reference.' },
    ],
    cards: ['jd-c-vs-cpp', 'jd-c-strings', 'jd-c-unsafe-funcs', 'jd-c-struct', 'jd-c-bits', 'jd-c-endianness', 'jd-c-parse-buffer'],
    sources: [
      'https://en.cppreference.com/w/c/string/byte',
      'https://en.cppreference.com/w/c/io/fprintf',
      'https://en.cppreference.com/w/cpp/language/language_linkage',
      'https://man7.org/linux/man-pages/man3/byteorder.3.html',
      'https://en.cppreference.com/w/cpp/language/operator_arithmetic',
    ],
  },
];
