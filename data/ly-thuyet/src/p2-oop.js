/* Phần 2 · OOP & C++ hiện đại (10 bài, phủ 55 thẻ). Chữ ¦ = dấu ` (đổi khi dựng). Code viết bằng R`…` (String.raw) để giữ "\n". */
'use strict';
const R = String.raw;

module.exports = [
  // ---------------------------------------------------------------- 9. oop
  {
    id: 'oop',
    part: 'oop',
    title: 'OOP trong C++: 4 tính chất, struct vs class, thành phần vs kế thừa',
    minutes: 25,
    hook: 'Vòng OOP bao giờ cũng bắt đầu bằng "4 tính chất OOP là gì?" rồi xoáy ngay vào khác biệt của C++: đóng gói, struct với class khác mỗi mặc định, khi nào dùng has-a thay cho is-a.',
    goals: [
      'Trình bày gọn 4 tính chất OOP (đóng gói, trừu tượng, kế thừa, đa hình) kèm ví dụ C++',
      'Phân biệt ¦struct¦ và ¦class¦ trong C++ (chỉ khác mặc định ¦public¦/¦private¦)',
      'Đọc đúng tác dụng của ¦public¦ / ¦protected¦ / ¦private¦ khi khai báo và khi kế thừa',
      'Chọn composition (has-a) thay vì lạm dụng inheritance (is-a), hiểu khi nào dùng ¦friend¦',
    ],
    sections: [
      {
        type: 'text', title: '4 tính chất OOP nhìn theo C++',
        md: R`- **Đóng gói (Encapsulation)**: gom dữ liệu và hàm thao tác lên dữ liệu đó vào một lớp, che dữ liệu nội bộ bằng ¦private¦ và kiểm soát thay đổi qua hàm ¦public¦ để giữ bất biến (ví dụ số dư không âm).
- **Trừu tượng (Abstraction)**: chỉ lộ giao diện tối thiểu người dùng cần (như hàm ảo thuần túy ¦virtual void send() = 0;¦), giấu chi tiết cài đặt phía sau.
- **Kế thừa (Inheritance)**: lớp con tái sử dụng và mở rộng lớp cha khi thật sự có quan hệ **is-a** (LoggerFile là một Logger).
- **Đa hình (Polymorphism)**: gọi cùng một giao diện qua con trỏ/tham chiếu lớp cha (¦Base*¦ / ¦Base&¦) nhưng thực thi đúng hành vi của lớp con (đa hình động qua ¦virtual¦), hoặc nạp chồng / template ở lúc biên dịch (đa hình tĩnh).`,
      },
      {
        type: 'table', title: 'struct vs class và 3 mức truy cập',
        head: ['So sánh', '¦struct¦', '¦class¦'],
        rows: [
          ['Mặc định thành viên', '¦public¦', '¦private¦'],
          ['Mặc định kế thừa', '¦public¦ (¦struct B : A¦)', '¦private¦ (¦class B : A¦)'],
          ['Khả năng (constructor, virtual, template)', 'Giống hệt nhau 100%', 'Giống hệt nhau 100%'],
          ['Thói quen dùng', 'Gói dữ liệu đơn giản ít bất biến (POD/DTO)', 'Kiểu có bất biến cần bảo vệ bằng ¦private¦'],
        ],
        note: 'Không giống Java/C#: trong C++, ¦struct¦ vẫn có thể nằm trên heap hay stack, có constructor, destructor, hàm ảo bình thường.',
      },
      {
        type: 'text', title: 'Kế thừa public / protected / private',
        md: R`Khi viết ¦class Derived : <mức> Base¦:
- **¦public¦ inheritance**: ¦public¦ và ¦protected¦ của ¦Base¦ giữ nguyên quyền ở ¦Derived¦. Đây là quan hệ **is-a** (99% trường hợp dùng cái này).
- **¦protected¦ inheritance**: ¦public¦ của ¦Base¦ biến thành ¦protected¦ trong ¦Derived¦.
- **¦private¦ inheritance**: mọi ¦public¦/¦protected¦ của ¦Base¦ thành ¦private¦ trong ¦Derived¦ (kế thừa phần cài đặt, bên ngoài không ép ¦Derived*¦ thành ¦Base*¦ được — thực tế hay thay bằng composition).

Thành viên ¦private¦ của lớp cha thì lớp con **không** truy cập trực tiếp được, bất kể kiểu kế thừa nào.`,
      },
      {
        type: 'compare', title: 'Composition (has-a) vs Kế thừa sai chỗ (is-a)',
        leftLabel: 'Dễ kẹt: kế thừa chỉ để mượn code',
        rightLabel: 'Thoáng hơn: Composition (has-a)',
        left: R`// Engine không phải là "loại" của Car,
// kế thừa public làm Car lộ cả API nội bộ của Engine!
class Car : public Engine {
public:
    void drive() { start(); }
};`,
        right: R`// Car CÓ một Engine (has-a): dễ thay Engine giả khi test
class Car {
    Engine engine_;
public:
    void drive() { engine_.start(); }
};`,
        note: 'Câu nói kinh điển của lập trình hướng đối tượng: ưu tiên composition hơn inheritance; chỉ kế thừa ¦public¦ khi lớp con thay thế trọn vẹn được lớp cha (Liskov).',
      },
      {
        type: 'text', title: 'Hàm và lớp friend',
        md: R`Khai báo ¦friend¦ bên trong lớp ¦A¦ cho phép một hàm bên ngoài hoặc lớp ¦B¦ truy cập thẳng thành viên ¦private¦/¦protected¦ của ¦A¦.
- Hay dùng nhất: nạp chồng toán tử đối xứng như ¦operator<<¦ (in log struct ra ¦std::ostream¦) hoặc cặp lớp gắn chặt nhau (ví dụ lớp cha và lớp test/node nội bộ).
- Đặc điểm: **không đối xứng** (A coi B là friend không có nghĩa B coi A là friend) và **không kế thừa**.`,
      },
      {
        type: 'example', title: 'Đóng gói, friend operator<< và composition chạy thật',
        code: R`#include <iostream>
#include <string>

struct Port {          // mặc định public
    int number = 5060;
};

class SipClient {      // mặc định private: bảo vệ state
    std::string host_;
    Port port_;        // composition: SipClient có một Port
public:
    SipClient(std::string h, int p) : host_(std::move(h)), port_{p} {}
    friend std::ostream& operator<<(std::ostream& os, const SipClient& c) {
        return os << c.host_ << ":" << c.port_.number;
    }
};

int main() {
    SipClient cli("ims.local", 5061);
    std::cout << "Client = " << cli << "\n";
}`,
        output: 'Client = ims.local:5061',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'In C++, struct and class differ only in their default access and inheritance visibility: public for struct, private for class. When I design classes, I hide internal state in private to keep invariants safe, use public inheritance only for true is-a relationships, and prefer composition when an object simply uses another component.',
        vi: 'Trong C++, struct và class chỉ khác mỗi mặc định truy cập và mặc định kế thừa: public cho struct, private cho class. Khi thiết kế lớp, tôi giấu trạng thái nội bộ vào private để giữ bất biến, chỉ dùng kế thừa public cho quan hệ is-a thật sự, và ưu tiên composition khi một đối tượng chỉ dùng thành phần khác.',
      },
    ],
    quiz: [
      { q: 'Trong C++, ¦struct A¦ và ¦class A¦ khác nhau ở điểm nào?', options: ['¦struct¦ nằm trên stack, ¦class¦ nằm trên heap', '¦struct¦ không có constructor hay hàm ảo', 'Chỉ khác mặc định truy cập thành viên và kế thừa (¦public¦ vs ¦private¦)', '¦struct¦ nhanh hơn ¦class¦'], answer: 2, explain: 'Trong C++, ¦struct¦ và ¦class¦ tạo ra cùng mã máy và có đủ tính năng như nhau, chỉ khác mặc định ¦public¦/¦private¦.' },
      { q: 'Khi nào nên dùng Composition (chứa thành viên) thay vì Inheritance?', options: ['Khi lớp con là một trường hợp đặc biệt của lớp cha (is-a)', 'Khi lớp chỉ cần dùng lại chức năng của lớp khác (has-a) và muốn dễ đổi khi test', 'Khi muốn override hàm ¦virtual¦ của lớp cha', 'Khi lớp không có hàm ¦private¦'], answer: 1, explain: 'Composition giảm phụ thuộc chặt, không lộ API dư thừa của lớp kia và thay component dễ dàng.' },
      { q: 'Khai báo ¦friend class B;¦ trong lớp ¦A¦ giúp gì?', options: ['¦A¦ truy cập được thành viên ¦private¦ của ¦B¦', '¦B¦ và lớp con của ¦B¦ truy cập được thành viên ¦private¦ của ¦A¦', 'Riêng lớp ¦B¦ truy cập được thành viên ¦private¦/¦protected¦ của ¦A¦', '¦B¦ tự động kế thừa ¦A¦'], answer: 2, explain: 'Quan hệ ¦friend¦ không có tính đối xứng và không có tính kế thừa cho lớp con của ¦B¦.' },
      { q: 'Viết ¦class Derived : Base {};¦ (không ghi gì trước ¦Base¦) là kiểu kế thừa nào?', options: ['¦public¦', '¦protected¦', '¦private¦', 'Lỗi biên dịch'], answer: 2, explain: 'Với ¦class¦, mặc định kế thừa là ¦private¦; muốn kế thừa ¦public¦ phải viết rõ ¦class Derived : public Base¦.' },
      { q: 'Tính đóng gói (encapsulation) nhằm mục tiêu chính nào?', options: ['Chạy chương trình đa luồng nhanh hơn', 'Gom dữ liệu và hành vi lại, giấu phần nội bộ để bảo vệ bất biến dữ liệu', 'Giúp mọi hàm đều truy cập mọi biến', 'Giảm kích thước file thực thi'], answer: 1, explain: 'Che dữ liệu nội bộ qua ¦private¦ buộc bên ngoài đi qua phương thức kiểm tra hợp lệ của lớp.' },
    ],
    cards: ['cpp-core-struct-class', 'cpp-oop-pillars', 'cpp-oop-inheritance-access', 'cpp-oop-composition', 'cpp-class-friend'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/class',
      'https://en.cppreference.com/w/cpp/language/access',
      'https://en.cppreference.com/w/cpp/language/derived_class',
      'https://en.cppreference.com/w/cpp/language/friend',
    ],
  },

  // ---------------------------------------------------------------- 10. da-hinh
  {
    id: 'da-hinh',
    part: 'oop',
    title: 'Đa hình: virtual, vtable/vptr, lớp trừu tượng và Diamond problem',
    minutes: 30,
    hook: 'Câu hỏi "tủ" số 1 về OOP C++: Hàm ¦virtual¦ hoạt động bên dưới thế nào? Vtable nằm ở đâu, kích thước class tăng thêm bao nhiêu?',
    goals: [
      'Vẽ được vptr (trên từng object) và vtable (dùng chung theo từng lớp)',
      'Phân biệt đa hình tĩnh (overload, template) với đa hình động (¦virtual¦ + override)',
      'Dùng đúng hàm ảo thuần túy ¦= 0¦, ¦override¦, ¦final¦ và phân biệt overriding vs hiding',
      'Giải thích vấn đề hình thoi (Diamond problem) và cách giải bằng ¦virtual¦ inheritance',
    ],
    sections: [
      {
        type: 'text', title: 'Đa hình tĩnh vs Đa hình động',
        md: R`- **Đa hình tĩnh (Compile-time)**: quyết định hàm nào chạy **lúc biên dịch** (nạp chồng hàm, nạp chồng toán tử, template). Không tốn con trỏ ảo hay nhảy gián tiếp lúc chạy.
- **Đa hình động (Runtime)**: quyết định qua **con trỏ hoặc tham chiếu lớp cha** (¦Base*¦ / ¦Base&¦) trỏ tới đối tượng lớp con thực tế lúc chạy nhờ từ khóa ¦virtual¦.`,
      },
      {
        type: 'diagram', title: 'vptr và vtable dưới bộ nhớ',
        art: R`  Trên từng object (Heap/Stack)       Tạo 1 bảng / mỗi lớp (vùng tĩnh)
  ┌───────────────────────────┐       ┌─────────────────────────────┐
  │ vptr ─────────────────────┼──────►│ Circle::vtable              │
  │ radius_ = 3.0             │       │  [0] → Circle::area()       │
  └───────────────────────────┘       │  [1] → Circle::~Circle()    │
                                      └─────────────────────────────┘
  Khi gọi s->area():
  1. Đọc s->vptr (tăng sizeof(Object) thêm 1 con trỏ, thường 8 byte trên 64-bit)
  2. Lấy địa chỉ hàm tại ô [0] trong vtable → gọi đúng Circle::area()`,
        md: 'Một lớp có ít nhất một hàm ¦virtual¦ sẽ có thêm **một con trỏ ẩn ¦vptr¦** trong mỗi instance (dù có 1 hay 20 hàm ảo thì vẫn chỉ tốn 1 ¦vptr¦).',
      },
      {
        type: 'table', title: 'Overloading vs Overriding vs Hiding',
        head: ['Khái niệm', 'Điều kiện', 'Cách gọi'],
        rows: [
          ['Overloading (nạp chồng)', 'Cùng phạm vi, cùng tên, **khác danh sách tham số**', 'Chọn lúc biên dịch theo kiểu tham số'],
          ['Overriding (ghi đè)', 'Lớp con định nghĩa lại hàm ¦virtual¦ của lớp cha **đúng hệt chữ ký**', 'Chọn lúc chạy theo đối tượng thật (nếu gọi qua ¦Base*/Base&¦)'],
          ['Name hiding (che tên)', 'Lớp con viết hàm cùng tên nhưng **khác tham số** (hoặc cha không ¦virtual¦)', 'Hàm lớp con che luôn các overload cùng tên của cha (trừ khi ¦using Base::f;¦)'],
        ],
      },
      {
        type: 'text', title: 'Interface, override và final',
        md: R`- **Hàm ảo thuần túy (pure virtual)**: ¦virtual void log(const std::string& msg) = 0;¦. Lớp chứa ít nhất một hàm này là **lớp trừu tượng (abstract class)**: không thể tạo trực tiếp instance của nó; lớp chỉ toàn pure virtual + virtual destructor đóng vai trò **interface** trong C++.
- **¦override¦** (từ C++11): báo trình biên dịch kiểm tra xem có **đúng là đang ghi đè một hàm ảo của lớp cha** không. Gõ nhầm ¦const¦ hoặc tên tham số → lỗi biên dịch ngay thay vì âm thầm tạo hàm mới!
- **¦final¦**: gắn sau hàm để cấm lớp cháu ghi đè tiếp, hoặc gắn sau tên lớp (¦class Secret final¦) để cấm kế thừa.`,
      },
      {
        type: 'text', title: 'Đa kế thừa & Diamond problem',
        md: R`Nếu ¦B¦ kế thừa ¦A¦, ¦C¦ kế thừa ¦A¦, và ¦D¦ kế thừa cả ¦B¦ lẫn ¦C¦: bình thường ¦D¦ chứa **hai bản sao** của ¦A¦ → gọi ¦d.id¦ sẽ báo lỗi mơ hồ (ambiguous).
Cách giải: dùng **kế thừa ảo** ¦class B : virtual public A¦ và ¦class C : virtual public A¦, giúp ¦D¦ chỉ giữ **một bản sao duy nhất** của ¦A¦ (và constructor của ¦D¦ trực tiếp khởi tạo ¦A¦).`,
      },
      {
        type: 'example', title: 'vtable + override + virtual inheritance trong C++17',
        code: R`#include <iostream>
#include <memory>
#include <vector>

struct Handler {
    virtual ~Handler() = default;
    virtual void handle() const = 0;   // pure virtual
};

struct SipHandler final : Handler {
    void handle() const override { std::cout << "Handle SIP INVITE\n"; }
};

struct Base { int tag = 7; };
struct Left : virtual Base {};
struct Right : virtual Base {};
struct Diamond : Left, Right {};

int main() {
    std::unique_ptr<Handler> h = std::make_unique<SipHandler>();
    h->handle();
    Diamond d;
    std::cout << "Diamond tag = " << d.tag << ", sizeof(Handler)=" << sizeof(SipHandler) << "\n";
}`,
        output: 'Handle SIP INVITE\nDiamond tag = 7, sizeof(Handler)=8',
        note: 'Trong môi trường khác 64-bit, kích thước con trỏ ¦vptr¦ có thể là 4 byte; ví dụ này chạy trên toolchain 64-bit của máy bạn nên in ra 8.',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'When a class has at least one virtual function, the compiler gives it a vtable, which is a table of function pointers shared by all instances of that class. Each object stores one hidden pointer called vptr that points to its class vtable. At runtime, a virtual call through a base pointer looks up the function in the vtable, so the derived version runs, and I always mark overrides with the override keyword so signature typos are caught at compile time.',
        vi: 'Khi một lớp có ít nhất một hàm virtual, trình biên dịch tạo cho nó một vtable dùng chung, chứa con trỏ hàm của lớp đó. Mỗi đối tượng giữ thêm một con trỏ ẩn vptr trỏ về vtable của lớp mình. Lúc chạy, gọi hàm ảo qua con trỏ lớp cha sẽ tra bảng vtable nên chạy đúng bản của lớp con, và tôi luôn gắn từ khóa override để trình biên dịch bắt ngay lỗi gõ nhầm chữ ký.',
      },
    ],
    quiz: [
      { q: 'Một lớp có 5 hàm ¦virtual¦ và không có biến thành viên nào. Mỗi đối tượng thường chứa bao nhiêu ¦vptr¦?', options: ['5 vptr', '1 vptr', '0 vptr', 'Phụ thuộc số lần gọi hàm'], answer: 1, explain: 'Tất cả hàm ảo của lớp nằm trong một vtable chung, nên mỗi object chỉ giữ đúng 1 ¦vptr¦ trỏ tới bảng đó.' },
      { q: 'Tác dụng chính của từ khóa ¦override¦ khi khai báo hàm ở lớp con là gì?', options: ['Tăng tốc độ tra vtable', 'Bắt buộc trình biên dịch kiểm tra hàm thật sự đang ghi đè một hàm ¦virtual¦ của lớp cha', 'Ngăn lớp cháu kế thừa tiếp', 'Tự biến hàm thành ¦virtual¦ ở lớp cha'], answer: 1, explain: 'Nếu viết sai kiểu trả về, thiếu ¦const¦ hay sai tham số, ¦override¦ biến lỗi âm thầm thành lỗi biên dịch ngay.' },
      { q: 'Khác nhau giữa overloading và overriding là?', options: ['Overloading ở lúc chạy, overriding ở lúc biên dịch', 'Overloading khác tham số trong cùng phạm vi; overriding giống hệt chữ ký hàm ¦virtual¦ ở lớp con', 'Cả hai đều cần từ khóa ¦virtual¦', 'Overriding cho phép đổi tên hàm'], answer: 1, explain: 'Overloading chọn theo đối số lúc biên dịch; overriding chọn theo kiểu đối tượng thật lúc chạy qua ¦virtual¦.' },
      { q: 'Kế thừa ảo (¦virtual public Base¦) giải quyết vấn đề gì trong mô hình kim cương?', options: ['Loại bỏ bản sao trùng lặp của lớp gốc ¦Base¦ trong lớp cháu', 'Tăng gấp đôi kích thước đối tượng cho nhanh hơn', 'Cho phép gọi constructor của lớp con từ lớp cha', 'Tắt đa hình động'], answer: 0, explain: 'Không có kế thừa ảo, lớp đáy giữ 2 bản sao ¦Base¦ tách biệt khiến việc truy cập thành viên của ¦Base¦ bị mơ hồ.' },
      { q: 'Điều gì xảy ra nếu cố tạo đối tượng trực tiếp từ lớp có hàm ¦virtual void run() = 0;¦?', options: ['Chương trình crash lúc chạy', 'Lỗi biên dịch vì đây là abstract class', 'Hàm chạy mặc định rỗng', 'Tự chuyển sang lớp con đầu tiên'], answer: 1, explain: 'Lớp chứa ít nhất một hàm thuần ảo không thể khởi tạo trực tiếp, chỉ dùng qua con trỏ/tham chiếu tới lớp con cụ thể.' },
    ],
    cards: ['cpp-oop-vtable', 'cpp-oop-abstract', 'cpp-oop-override-final', 'cpp-oop-overload-override-hide', 'cpp-oop-static-dynamic', 'cpp-oop-diamond'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/virtual',
      'https://en.cppreference.com/w/cpp/language/abstract_class',
      'https://en.cppreference.com/w/cpp/language/override',
      'https://en.cppreference.com/w/cpp/language/final',
      'https://en.cppreference.com/w/cpp/language/derived_class',
    ],
  },

  // ---------------------------------------------------------------- 11. virtual-dtor
  {
    id: 'virtual-dtor',
    part: 'oop',
    title: 'Virtual destructor, object slicing và gọi virtual trong constructor',
    minutes: 20,
    hook: 'Ba cái bẫy kinh điển giết chết chương trình đa hình C++: xóa con qua con trỏ cha mà thiếu ¦virtual ~Base()¦, gán theo giá trị làm cắt cụt đối tượng, và gọi hàm ảo ngay trong constructor.',
    goals: [
      'Giải thích vì sao ¦delete basePtr¦ rò rỉ hoặc UB nếu thiếu ¦virtual ~Base()¦',
      'Nhận ra object slicing khi truyền/sao chép đối tượng đa hình theo giá trị',
      'Giải thích vì sao không có virtual constructor và điều gì xảy ra nếu gọi ¦virtual¦ trong constructor/destructor',
    ],
    sections: [
      {
        type: 'compare', title: 'Bẫy 1: Thiếu virtual destructor khi xóa qua Base*',
        leftLabel: 'Rò bộ nhớ / UB: thiếu virtual',
        rightLabel: 'Chuẩn: virtual ~Base() = default;',
        left: R`struct Base { ~Base() {} }; // KHÔNG virtual!
struct Derived : Base {
    int* buf = new int[100];
    ~Derived() { delete[] buf; }
};
Base* p = new Derived();
delete p; // CHỈ gọi ~Base(), ~Derived() KHÔNG CHẠY -> leak + UB!`,
        right: R`struct Base { virtual ~Base() = default; };
struct Derived : Base {
    int* buf = new int[100];
    ~Derived() override { delete[] buf; }
};
std::unique_ptr<Base> p = std::make_unique<Derived>();
// Hết scope: tra vtable -> gọi ~Derived() rồi mới ~Base()!`,
        note: 'Quy tắc vàng: hễ lớp có bất kỳ hàm ¦virtual¦ nào (hoặc được dùng làm lớp cha đa hình), hãy khai báo ¦virtual ~Base() = default;¦.',
      },
      {
        type: 'text', title: 'Bẫy 2: Object slicing (cắt cụt đối tượng)',
        md: R`Khi truyền hoặc chứa đối tượng lớp con **theo giá trị** vào biến kiểu lớp cha (ví dụ ¦void log(Base b)¦ hoặc ¦std::vector<Base> v¦), phần dữ liệu riêng và ¦vptr¦ của lớp con bị cắt mất — biến nhận được **chỉ là một ¦Base¦ thuần túy**.
- Sửa rất đơn giản: truyền bằng **tham chiếu** ¦const Base&¦, hoặc chứa con trỏ thông minh ¦std::vector<std::unique_ptr<Base>>¦.`,
      },
      {
        type: 'warn', title: 'Bẫy 3: Gọi hàm virtual trong constructor hoặc destructor',
        md: R`Khi **constructor của ¦Base¦ đang chạy**, phần của ¦Derived¦ **chưa được khởi tạo**; nên C++ ép mọi lời gọi hàm ảo bên trong constructor ¦Base¦ chỉ chạy phiên bản của ¦Base¦ (không xuống ¦Derived¦). Tương tự, khi **destructor của ¦Base¦ chạy**, phần ¦Derived¦ đã bị hủy xong rồi nên cũng chỉ gọi phiên bản ¦Base¦.
Ngoài ra C++ không có "virtual constructor": muốn tạo bản sao/nhân bản đa hình từ ¦Base*¦, hãy dùng **mẫu Factory** hoặc hàm ảo ¦clone()¦.`,
      },
      {
        type: 'example', title: 'Thứ tự hủy với virtual destructor và tránh slicing',
        code: R`#include <iostream>
#include <memory>

struct Base {
    virtual ~Base() { std::cout << "~Base\n"; }
    virtual void who() const { std::cout << "Base\n"; }
};
struct Derived : Base {
    int extra = 99;
    ~Derived() override { std::cout << "~Derived\n"; }
    void who() const override { std::cout << "Derived(" << extra << ")\n"; }
};

void showRef(const Base& b) { b.who(); }     // giữ nguyên đa hình
void showVal(Base b)        { b.who(); }     // bị object slicing!

int main() {
    Derived d;
    showRef(d);
    showVal(d);
    std::unique_ptr<Base> p = std::make_unique<Derived>();
    p->who();
}`,
        output: 'Derived(99)\nBase\n~Base\nDerived(99)\n~Derived\n~Base\n~Derived\n~Base',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'A polymorphic base class needs a virtual destructor so that deleting a derived object through a base pointer calls the derived destructor first and frees all resources without undefined behavior. Passing a derived object by value to a base parameter causes object slicing, dropping the derived part and polymorphism, so I pass by reference or hold smart pointers. Also, inside a base constructor or destructor, virtual calls resolve only to the current class because the derived part does not exist yet or is already destroyed.',
        vi: 'Một lớp cha đa hình cần virtual destructor để khi hủy đối tượng lớp con qua con trỏ lớp cha, destructor của lớp con chạy trước và dọn đủ tài nguyên, tránh undefined behavior. Truyền đối tượng con theo giá trị cho tham số lớp cha gây object slicing, làm rơi phần lớp con và mất đa hình, nên tôi truyền tham chiếu hoặc dùng smart pointer. Ngoài ra, trong constructor hay destructor của lớp cha, lời gọi hàm ảo chỉ đi tới chính lớp cha vì phần con chưa dựng xong hoặc đã bị hủy.',
      },
    ],
    quiz: [
      { q: 'Điều gì xảy ra khi chạy ¦Base* p = new Derived(); delete p;¦ nếu ¦~Base()¦ không ¦virtual¦?', options: ['Gọi đủ ~Derived rồi ~Base', 'Undefined behavior, thực tế thường bỏ qua ~Derived và gây rò tài nguyên', 'Lỗi biên dịch', 'Trình biên dịch tự thêm ¦virtual¦'], answer: 1, explain: 'Không có ¦virtual¦, ¦delete p¦ ràng buộc tĩnh theo kiểu con trỏ ¦Base*¦ theo chuẩn là undefined behavior.' },
      { q: 'Object slicing xảy ra trong tình huống nào?', options: ['Gọi hàm qua ¦const Base&¦', 'Truyền hoặc gán đối tượng ¦Derived¦ vào biến ¦Base¦ theo giá trị', 'Dùng ¦std::unique_ptr<Base>¦', 'Gọi hàm ảo thuần túy'], answer: 1, explain: 'Sao chép giá trị vào đối tượng ¦Base¦ chỉ chép đúng phần kích thước của ¦Base¦, mất phần thêm của ¦Derived¦ và ¦vptr¦ đổi về ¦Base¦.' },
      { q: 'Trong thân constructor của lớp ¦Base¦ gọi một hàm ¦virtual f()¦ đã được ¦Derived¦ override. Phiên bản nào chạy khi tạo ¦Derived¦?', options: ['¦Derived::f()¦', '¦Base::f()¦', 'Ngẫu nhiên', 'Lỗi runtime'], answer: 1, explain: 'Lúc ¦Base()¦ chạy thì thành viên của ¦Derived¦ chưa được khởi tạo; nếu gọi ¦Derived::f()¦ sẽ chạm vào dữ liệu chưa khởi tạo nên C++ gọi ¦Base::f()¦.' },
      { q: 'Muốn tạo bản sao đa hình từ một con trỏ ¦Base* p¦ mà không biết kiểu thật lúc biên dịch, ta làm gì?', options: ['Đặt từ khóa ¦virtual¦ trước constructor sao chép', 'Viết hàm ảo ¦virtual std::unique_ptr<Base> clone() const = 0;¦ ở các lớp con', 'Ép kiểu bằng ¦reinterpret_cast¦', 'Gán theo giá trị ¦Base b = *p;¦'], answer: 1, explain: 'C++ không có virtual constructor; mẫu chuẩn là hàm ảo ¦clone()¦ trả về bản sao của đúng lớp con.' },
      { q: 'Khi nào một lớp KHÔNG bắt buộc phải có ¦virtual¦ destructor?', options: ['Lớp chỉ là kiểu giá trị nhỏ không dùng kế thừa (hoặc đánh dấu ¦final¦ không có hàm ảo)', 'Lớp có con trỏ ¦new¦ bên trong và được kế thừa', 'Lớp interface toàn hàm ¦= 0¦', 'Lớp cha có nhiều hàm ¦virtual¦'], answer: 0, explain: 'Thêm ¦virtual¦ sẽ sinh thêm ¦vptr¦ (tăng 8 byte/object); lớp giá trị không làm cha đa hình không cần thêm ¦vptr¦.' },
    ],
    cards: ['cpp-oop-virtual-dtor', 'cpp-oop-slicing', 'cpp-oop-virtual-in-ctor'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/destructor',
      'https://en.cppreference.com/w/cpp/language/virtual',
      'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#c35-a-base-class-destructor-should-be-either-public-and-virtual-or-protected-and-non-virtual',
    ],
  },

  // ---------------------------------------------------------------- 12. vong-doi
  {
    id: 'vong-doi',
    part: 'oop',
    title: 'Vòng đời đối tượng: Constructor, Initializer List, explicit, Destructor',
    minutes: 25,
    hook: 'Một đối tượng sống từ lúc constructor chạy cho tới hết scope hoặc bị ¦delete¦. Sai ở thứ tự member initializer list hay quên ¦explicit¦ rất hay gây bug ngầm.',
    goals: [
      'Kể các loại constructor trong C++ và khi nào dùng member initializer list thay vì gán trong thân',
      'Biết thứ tự khởi tạo tuân theo **thứ tự khai báo trong lớp**, không phải thứ tự viết sau dấu hai chấm',
      'Dùng ¦explicit¦ để chặn ép kiểu ngầm định, hiểu thứ tự hủy ngược chiều tạo và kích thước lớp rỗng (≥ 1 byte)',
    ],
    sections: [
      {
        type: 'text', title: 'Các loại constructor & vì sao dùng Member Initializer List',
        md: R`C++ có: default constructor, parameterized constructor, copy constructor, move constructor, và converting constructor (1 tham số không đánh dấu ¦explicit¦).
Dùng **danh sách khởi tạo thành viên (¦: a_(a), b_(b)¦)** ngay sau tham số constructor giúp:
1. Khởi tạo trực tiếp thay vì mặc định rồi mới gán đè (tránh làm việc 2 lần cho ¦std::string¦, ¦std::vector¦).
2. **Bắt buộc** với thành viên ¦const¦, tham chiếu ¦T&¦, hoặc lớp con không có default constructor.`,
      },
      {
        type: 'warn', title: 'Bẫy thứ tự trong Initializer List',
        md: R`Thứ tự khởi tạo luôn theo **thứ tự khai báo biến bên trong ¦class¦**, **không** theo thứ tự bạn viết sau dấu ¦:¦! Nếu ¦b_¦ khai báo trước ¦a_¦ trong lớp mà viết ¦: a_(x), b_(a_)¦ thì ¦b_¦ bị khởi tạo bằng giá trị rác của ¦a_¦ chưa khởi tạo.`,
      },
      {
        type: 'compare', title: 'explicit chặn chuyển kiểu ngầm ngoài ý muốn',
        leftLabel: 'Bẫy: chuyển kiểu ngầm từ int sang Buffer',
        rightLabel: 'An toàn: đánh dấu explicit',
        left: R`struct Buffer {
    Buffer(int size) {} // có thể tự chuyển int -> Buffer!
};
void send(Buffer b);
send(1024); // gõ nhầm vẫn biên dịch chạy ngầm!`,
        right: R`struct Buffer {
    explicit Buffer(int size) {}
};
void send(Buffer b);
// send(1024);      // lỗi biên dịch ngay!
send(Buffer(1024)); // phải ghi rõ ý định`,
      },
      {
        type: 'text', title: 'Destructor, lớp rỗng và nạp chồng toán tử',
        md: R`- **Destructor (¦~T()¦)**: tự chạy theo **thứ tự ngược lại** lúc tạo (tạo A rồi B → hủy B rồi A; thành viên hủy theo chiều ngược khai báo; lớp con hủy trước lớp cha).
- **Lớp rỗng (¦struct Empty {};¦)**: có ¦sizeof(Empty) >= 1¦ (thường là 1 byte) để 2 đối tượng phân biệt có địa chỉ khác nhau.
- Trình biên dịch có thể tự sinh 6 hàm đặc biệt nếu bạn không khai báo: default ctor, dtor, copy ctor, copy assign, move ctor, move assign.
- **Nạp chồng toán tử (¦operator+¦, ¦operator==¦, ¦operator<<¦)**: giúp kiểu tự định nghĩa dùng tự nhiên như kiểu gốc (không thể tạo toán tử mới như ¦**¦, cũng không đổi độ ưu tiên; toán tử ¦::¦, ¦.¦, ¦.*¦, ¦?:¦ không nạp chồng được).`,
      },
      {
        type: 'example', title: 'Thứ tự khởi tạo & hủy + sizeof lớp rỗng',
        code: R`#include <iostream>
#include <string>

struct Empty {};

struct Member {
    std::string name;
    explicit Member(std::string n) : name(std::move(n)) {
        std::cout << "+ " << name << "\n";
    }
    ~Member() { std::cout << "- " << name << "\n"; }
};

struct Session {
    Member first{"first"}, second{"second"};
    Session() { std::cout << "Session ready\n"; }
    ~Session() { std::cout << "~Session\n"; }
};

int main() {
    std::cout << "sizeof(Empty) = " << sizeof(Empty) << "\n";
    Session s;
}`,
        output: 'sizeof(Empty) = 1\n+ first\n+ second\nSession ready\n~Session\n- second\n- first',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'I initialize class members in the member initializer list rather than assigning in the body, because that avoids extra default construction and is required for const members and references. Members are always initialized in the order they are declared in the class, not the order written in the list, and destroyed in reverse order. I also mark single-argument constructors explicit to prevent surprising implicit conversions.',
        vi: 'Tôi khởi tạo thành viên trong member initializer list thay vì gán lại trong thân constructor, vì tránh việc khởi tạo mặc định dư và bắt buộc với biến const hoặc tham chiếu. Các thành viên luôn khởi tạo đúng theo thứ tự khai báo trong class chứ không theo thứ tự viết sau dấu hai chấm, và bị hủy theo thứ tự ngược lại. Tôi cũng gắn explicit cho constructor 1 tham số để chặn ép kiểu ngầm định ngoài ý muốn.',
      },
    ],
    quiz: [
      { q: 'Thứ tự khởi tạo các biến thành viên trong constructor phụ thuộc vào gì?', options: ['Thứ tự viết trong member initializer list', 'Thứ tự khai báo của biến trong thân class', 'Kích thước kiểu dữ liệu', 'Thứ tự bảng chữ cái'], answer: 1, explain: 'Chuẩn C++ quy định khởi tạo đúng theo thứ tự khai báo trong lớp, để hủy theo đúng chiều ngược lại khi destructor chạy.' },
      { q: 'Từ khóa ¦explicit¦ đặt trước constructor 1 tham số làm gì?', options: ['Bắt buộc chạy ở compile-time', 'Ngăn trình biên dịch tự ép kiểu ngầm định từ tham số sang lớp đó', 'Cấm gọi constructor bằng ngoặc tròn', 'Xóa hàm khỏi class'], answer: 1, explain: 'Không có ¦explicit¦, hàm nhận ¦Foo¦ có thể âm thầm nhận luôn tham số đầu vào của constructor ¦Foo(T)¦.' },
      { q: 'Kích thước tối thiểu (¦sizeof¦) của một class rỗng (không có biến, không có hàm ảo) là?', options: ['0 byte', 'Ít nhất 1 byte', 'Luôn bằng 8 byte', 'Không lấy ¦sizeof¦ được'], answer: 1, explain: 'Mỗi đối tượng hoàn chỉnh trong C++ cần có địa chỉ phân biệt, nên một lớp rỗng có kích thước tối thiểu 1 byte.' },
      { q: 'Thứ tự hủy biến cục bộ ¦A a; B b;¦ khi thoát scope là?', options: ['Hủy ¦a¦ trước rồi ¦b¦', 'Hủy ¦b¦ trước rồi ¦a¦', 'Ngẫu nhiên', 'Ai nhỏ hơn hủy trước'], answer: 1, explain: 'Biến trên stack (và thành viên) luôn hủy theo thứ tự LIFO ngược với lúc khởi tạo.' },
      { q: 'Toán tử nào KHÔNG thể nạp chồng (overload) trong C++?', options: ['¦operator==¦', '¦operator[]¦', '¦operator.¦ (chấm) và ¦operator::¦', '¦operator()¦'], answer: 2, explain: 'C++ cấm nạp chồng ¦.¦, ¦.*¦, ¦::¦, ¦?:¦, ¦sizeof¦ để giữ ngữ nghĩa truy cập cốt lõi của ngôn ngữ.' },
    ],
    cards: ['cpp-class-ctors', 'cpp-class-init-list', 'cpp-class-explicit', 'cpp-class-destructor', 'cpp-class-empty-class', 'cpp-class-operators'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/initializer_list',
      'https://en.cppreference.com/w/cpp/language/explicit',
      'https://en.cppreference.com/w/cpp/language/destructor',
      'https://en.cppreference.com/w/cpp/language/operators',
    ],
  },

  // ---------------------------------------------------------------- 13. copy-rule
  {
    id: 'copy-rule',
    part: 'oop',
    title: 'Copy nông vs Copy sâu & Rule of 3 / 5 / 0',
    minutes: 25,
    hook: 'Nếu lớp của bạn nắm một con trỏ thô tự cấp phát mà không viết copy constructor / assignment, hai đối tượng sẽ trỏ vào cùng một vùng nhớ và cùng ¦delete¦ nó — chương trình nổ "double free" ngay lúc thoát hàm.',
    goals: [
      'Phân biệt shallow copy (chép con trỏ) với deep copy (cấp phát vùng nhớ mới + chép nội dung)',
      'Phân biệt lúc nào chạy Copy Constructor và lúc nào chạy Copy Assignment Operator',
      'Áp dụng đúng Rule of Three, Rule of Five và ưu tiên Rule of Zero trong C++ hiện đại',
      'Dùng ¦= default¦ và ¦= delete¦ (ví dụ cấm copy một lớp quản lý file/socket)',
    ],
    sections: [
      {
        type: 'text', title: 'Shallow copy vs Deep copy',
        md: R`Mặc định, C++ tự sinh phép copy từng thành viên theo từng phần tử (**memberwise / shallow copy**).
- Với số nguyên, ¦std::string¦, ¦std::vector¦: hoàn toàn ổn.
- Với **con trỏ thô sở hữu tài nguyên** (¦int* data_¦): chép con trỏ chỉ chép địa chỉ! Cả 2 đối tượng cùng trỏ 1 khối heap; khi một cái hủy (¦delete[] data_¦), cái kia giữ con trỏ treo và sẽ **double free** khi hủy tiếp!
- Sửa bằng **deep copy**: cấp phát vùng nhớ mới cùng kích thước rồi chép dữ liệu sang.`,
      },
      {
        type: 'compare', title: 'Copy Constructor vs Copy Assignment + Self-assignment',
        leftLabel: 'Lỗi copy assignment kinh điển',
        rightLabel: 'Copy-and-swap an toàn (hoặc deep copy)',
        left: R`Buffer& operator=(const Buffer& o) {
    delete[] data_; // BẪY: nếu &o == this thì tự xóa luôn dữ liệu mình!
    data_ = new int[o.n_]; // Nếu new ném lỗi -> con trỏ treo!
    ...
}`,
        right: R`Buffer(const Buffer& o) : n_(o.n_), data_(new int[o.n_]) {
    std::copy(o.data_, o.data_ + n_, data_);
}
Buffer& operator=(Buffer copy) { // truyền value tạo sẵn bản copy
    std::swap(n_, copy.n_);
    std::swap(data_, copy.data_);
    return *this;                // copy tự hủy dọn buffer cũ!
}`,
        note: 'Phân biệt nhanh: ¦Buf b = a;¦ tạo đối tượng MỚI nên gọi **Copy Constructor**; ¦b = a;¦ (¦b¦ đã tồn tại) mới gọi **Copy Assignment**.',
      },
      {
        type: 'text', title: 'Rule of Zero / Three / Five và = default / = delete',
        md: R`- **Rule of Zero (ưu tiên nhất)**: lớp không trực tiếp giữ con trỏ thô/tài nguyên thủ công mà dùng ¦std::vector¦, ¦std::string¦, ¦std::unique_ptr¦. Không cần viết destructor, copy hay move nào cả — mọi thứ tự chạy đúng và an toàn.
- **Rule of Three**: nếu tự tay viết **một** trong ba hàm (Destructor, Copy Constructor, Copy Assignment) để quản lý tài nguyên thủ công, hầu như phải viết **cả ba**.
- **Rule of Five**: từ C++11 thêm Move Constructor và Move Assignment để chuyển nhượng tài nguyên không tốn copy (hoặc đánh dấu ¦= delete¦ nếu không copy được).
- **¦= delete¦ và ¦= default¦**: dùng ¦Buf(const Buf&) = delete;¦ để cấm copy hoàn toàn ở lúc biên dịch, và ¦~Buf() = default;¦ để yêu cầu trình biên dịch tự sinh bản chuẩn.`,
      },
      {
        type: 'example', title: 'Deep copy với Rule of Three + Rule of Zero cạnh nhau',
        code: R`#include <algorithm>
#include <iostream>
#include <vector>

class IntBuf {
    int n_;
    int* data_;
public:
    explicit IntBuf(int n, int fill) : n_(n), data_(new int[n]) {
        std::fill(data_, data_ + n_, fill);
    }
    ~IntBuf() { delete[] data_; }
    IntBuf(const IntBuf& o) : n_(o.n_), data_(new int[o.n_]) {
        std::copy(o.data_, o.data_ + n_, data_);
    }
    IntBuf& operator=(IntBuf o) {
        std::swap(n_, o.n_);
        std::swap(data_, o.data_);
        return *this;
    }
    void set0(int v) { data_[0] = v; }
    int get0() const { return data_[0]; }
};

int main() {
    IntBuf a(3, 10);
    IntBuf b = a;    // copy constructor -> vùng heap riêng
    b.set0(99);
    std::cout << "a[0]=" << a.get0() << ", b[0]=" << b.get0() << "\n";
    std::vector<int> zeroRule = {1, 2, 3}; // Rule of Zero: tự quản lý mọi thứ
    std::cout << "size=" << zeroRule.size() << "\n";
}`,
        output: 'a[0]=10, b[0]=99\nsize=3',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'A default shallow copy only copies pointer addresses, so two objects point to the same heap block and cause a double free when destroyed. Under the Rule of Three, a class that manually manages a resource needs a custom destructor, copy constructor, and copy assignment operator, and the Rule of Five adds move operations. In modern C++, I prefer the Rule of Zero by wrapping resources in smart pointers or standard containers like vector so no manual copy logic is needed.',
        vi: 'Copy nông mặc định chỉ chép địa chỉ con trỏ, làm hai đối tượng trỏ chung một vùng heap và gây lỗi double free khi hủy. Theo Rule of Three, lớp tự quản lý tài nguyên cần tự viết cả destructor, copy constructor và copy assignment; Rule of Five thêm thao tác move. Trong C++ hiện đại, tôi ưu tiên Rule of Zero bằng cách bọc tài nguyên vào smart pointer hoặc container như vector để khỏi phải tự viết logic sao chép.',
      },
    ],
    quiz: [
      { q: 'Với ¦MyType a; MyType b = a;¦ hàm nào được gọi cho ¦b¦?', options: ['Copy assignment operator', 'Copy constructor', 'Default constructor rồi operator=', 'Move constructor'], answer: 1, explain: 'Dấu ¦=¦ lúc khai báo biến mới gọi Copy Constructor; phép gán lên biến đã tạo sẵn mới gọi ¦operator=¦.' },
      { q: 'Điều gì nguy hiểm nhất khi dùng shallow copy cho lớp chứa con trỏ tự ¦new¦?', options: ['Tốn RAM gấp đôi', 'Double free / use-after-free khi một trong hai đối tượng bị hủy trước', 'Biến không in ra được', 'Lỗi biên dịch'], answer: 1, explain: 'Cả hai trỏ chung vùng heap; đối tượng đầu hủy xong thì vùng đó không còn hợp lệ.' },
      { q: 'Rule of Zero khuyên điều gì?', options: ['Không bao giờ viết hàm nào trong class', 'Ủy quyền quản lý tài nguyên cho ¦unique_ptr¦, ¦shared_ptr¦, ¦vector¦, ¦string¦ để không phải viết tay dtor/copy/move', 'Xóa mọi constructor', 'Đặt mọi biến thành ¦static¦'], answer: 1, explain: 'Khi lớp chỉ chứa các đối tượng RAII chuẩn, mọi hàm đặc biệt do trình biên dịch sinh ra đã an toàn.' },
      { q: 'Khai báo ¦NonCopyable(const NonCopyable&) = delete;¦ có ý nghĩa gì?', options: ['Chuyển từ copy sang di chuyển con trỏ', 'Báo lỗi biên dịch ngay nếu ở đâu đó cố tình sao chép đối tượng lớp này', 'Xóa file nguồn', 'Đổi constructor thành ¦private¦'], answer: 1, explain: '¦= delete¦ là cách rõ ràng nhất để cấm sao chép (thay cho mẹo giấu private thời C++03).' },
      { q: 'Rule of Three gồm 3 hàm nào?', options: ['Constructor, Getter, Setter', 'Destructor, Copy Constructor, Copy Assignment Operator', 'Move Constructor, Move Assignment, Swap', 'Default Ctor, Virtual Dtor, Copy Ctor'], answer: 1, explain: 'Nếu cần tùy biến một trong ba hàm này để quản lý tài nguyên thủ công thì cả ba gần như phải đi cùng nhau.' },
    ],
    cards: ['cpp-class-rule-of-five', 'cpp-class-copy-ops', 'cpp-class-shallow-deep', 'cpp-class-default-delete'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/rule_of_three',
      'https://en.cppreference.com/w/cpp/language/copy_constructor',
      'https://en.cppreference.com/w/cpp/language/copy_assignment',
      'https://en.cppreference.com/w/cpp/language/function#Deleted_functions',
    ],
  },

  // ---------------------------------------------------------------- 14. raii
  {
    id: 'raii',
    part: 'oop',
    title: 'RAII & Smart Pointers: unique_ptr, shared_ptr, weak_ptr',
    minutes: 25,
    hook: 'Tại sao code C++ hiện đại hầu như không bao giờ gõ ¦delete¦? Mọi bí mật nằm ở RAII và 3 smart pointer trong header ¦<memory>¦.',
    goals: [
      'Giải thích RAII (Resource Acquisition Is Initialization) cho bộ nhớ, file, mutex, socket',
      'Chọn đúng ¦unique_ptr¦ (mặc định), ¦shared_ptr¦ (chia sẻ đếm tham chiếu), ¦weak_ptr¦ (phá vòng lặp)',
      'Giải thích 2 lợi ích của ¦std::make_unique¦ / ¦std::make_shared¦ so với ¦new¦ trực tiếp',
      'Biết khi nào vẫn dùng con trỏ thô (chỉ để quan sát / không sở hữu)',
    ],
    sections: [
      {
        type: 'text', title: 'RAII: Gắn tài nguyên vào vòng đời đối tượng',
        md: R`**RAII (Resource Acquisition Is Initialization)** là kỹ thuật cốt lõi của C++: cấp phát hoặc lấy tài nguyên (bộ nhớ heap, file descriptor, mutex, socket) trong **constructor**, và trả lại nó trong **destructor**.
Vì C++ đảm bảo destructor của biến cục bộ **luôn chạy** khi thoát scope (dù ¦return¦ sớm hay ném ngoại lệ), tài nguyên không bao giờ bị quên giải phóng. Ví dụ chuẩn trong STL: ¦std::vector¦, ¦std::unique_ptr¦, ¦std::lock_guard¦, ¦std::fstream¦.`,
      },
      {
        type: 'table', title: 'So sánh 3 Smart Pointer & Con trỏ thô',
        head: ['Loại', 'Quyền sở hữu', 'Chi phí & Khi nào dùng'],
        rows: [
          ['¦std::unique_ptr<T>¦', '**Độc quyền (1 chủ)**, không copy được, chỉ ¦std::move¦', 'Chi phí = **0** so với con trỏ thô! Lựa chọn mặc định cho tài nguyên đơn lẻ trên heap.'],
          ['¦std::shared_ptr<T>¦', '**Chia sẻ nhiều chủ**, dùng reference counting nguyên tử', 'Giữ control block đếm ¦strong_count¦ và ¦weak_count¦. Tốn bộ nhớ và đếm nguyên tử khi copy/hủy.'],
          ['¦std::weak_ptr<T>¦', '**Không sở hữu** (chỉ quan sát đối tượng của ¦shared_ptr¦)', 'Dùng ¦lock()¦ để kiểm tra còn sống hay không và lấy tạm ¦shared_ptr¦; dùng phá vòng tham chiếu ¦shared_ptr¦!'],
          ['Con trỏ thô ¦T*¦ / tham chiếu ¦T&¦', '**Không sở hữu** trong C++ hiện đại', 'Chỉ mượn để đọc/truyền vào hàm; không bao giờ gọi ¦delete¦ trên đó.'],
        ],
      },
      {
        type: 'warn', title: 'Bẫy vòng lặp shared_ptr (reference cycle)',
        md: R`Nếu đối tượng ¦A¦ giữ ¦shared_ptr<B>¦ và ¦B¦ lại giữ ¦shared_ptr<A>¦, khi biến bên ngoài biến mất cả hai vẫn có ¦use_count == 1¦ → destructor **không bao giờ chạy** → rò bộ nhớ thật!
Cách phá vòng: cho một chiều (như con trỏ ngược về node cha hoặc listener/cache) giữ **¦std::weak_ptr¦** thay vì ¦shared_ptr¦.`,
      },
      {
        type: 'text', title: 'Tại sao ưu tiên std::make_unique và std::make_shared?',
        md: R`1. **Tránh rò bộ nhớ khi đánh giá biểu thức (exception safety)**: ở biểu thức như ¦fn(shared_ptr<A>(new A), mayThrow())¦, trước C++17 nếu ¦new A¦ chạy trước rồi ¦mayThrow()¦ ném lỗi trước khi gói vào ¦shared_ptr¦ thì rò bộ nhớ. ¦make_unique¦ / ¦make_shared¦ đóng gói nguyên tử ngay từ đầu.
2. **¦make_shared¦ chỉ cấp phát heap 1 lần duy nhất** cho cả đối tượng và control block (gồm bộ đếm tham chiếu), thay vì 2 lần ¦new¦ riêng lẻ.
3. Gọn code: không gõ lặp tên kiểu hai lần và không có chữ ¦new¦ trần trong logic chính.`,
      },
      {
        type: 'example', title: 'unique_ptr, shared_ptr và weak_ptr phá vòng lặp',
        code: R`#include <iostream>
#include <memory>

struct Node {
    int id;
    std::shared_ptr<Node> next;
    std::weak_ptr<Node> parent; // weak_ptr tránh vòng giữ ref count = 1
    explicit Node(int i) : id(i) {}
    ~Node() { std::cout << "Huy Node " << id << "\n"; }
};

int main() {
    auto p = std::make_unique<int>(42);
    auto p2 = std::move(p); // chuyển quyền sở hữu
    std::cout << "p=" << (p ? "con" : "null") << ", *p2=" << *p2 << "\n";

    auto a = std::make_shared<Node>(1);
    auto b = std::make_shared<Node>(2);
    a->next = b;
    b->parent = a;          // không làm use_count của a tăng
    std::cout << "a count=" << a.use_count() << ", b count=" << b.use_count() << "\n";
    if (auto locked = b->parent.lock()) {
        std::cout << "parent id=" << locked->id << "\n";
    }
}`,
        output: 'p=null, *p2=42\na count=1, b count=2\nparent id=1\nHuy Node 1\nHuy Node 2',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'RAII ties a resource lifetime to a stack object, so the destructor automatically cleans it up when leaving the scope, even if an exception happens. I default to std::unique_ptr because it enforces single ownership with zero overhead, use std::shared_ptr only when multiple owners genuinely share lifetime, and use std::weak_ptr to break reference cycles. Preferring make_unique and make_shared keeps raw new out of application code and lets make_shared combine object and control block in a single allocation.',
        vi: 'RAII gắn vòng đời tài nguyên với đối tượng trên stack, nên destructor tự động dọn dẹp khi ra khỏi scope, kể cả khi có ngoại lệ. Tôi mặc định dùng std::unique_ptr vì sở hữu độc quyền mà chi phí bằng không, chỉ dùng std::shared_ptr khi nhiều chủ thật sự cùng chia sẻ vòng đời, và dùng std::weak_ptr để phá vòng tham chiếu. Ưu tiên make_unique và make_shared giúp tránh viết new trực tiếp và cho phép make_shared gom cấp phát trong một lần.',
      },
    ],
    quiz: [
      { q: 'Smart pointer nào nên chọn làm mặc định khi sở hữu một đối tượng trên heap?', options: ['¦std::shared_ptr¦', '¦std::unique_ptr¦', '¦std::weak_ptr¦', 'Con trỏ thô ¦new¦/¦delete¦'], answer: 1, explain: '¦unique_ptr¦ diễn đạt rõ quyền sở hữu duy nhất, kích thước và tốc độ y hệt con trỏ thô.' },
      { q: '¦std::weak_ptr¦ giải quyết vấn đề gì của ¦std::shared_ptr¦?', options: ['Giảm thời gian biên dịch', 'Phá vòng tham chiếu vòng khiến ¦use_count¦ không bao giờ về 0', 'Cho phép chỉnh sửa biến ¦const¦', 'Chuyển sở hữu sang luồng khác'], answer: 1, explain: '¦weak_ptr¦ không tăng strong reference count; khi hết chủ ¦shared_ptr¦, đối tượng vẫn được giải phóng.' },
      { q: 'Tại sao ¦std::make_shared<T>(...)¦ nhanh hơn ¦std::shared_ptr<T>(new T(...))¦?', options: ['Bỏ qua constructor của T', 'Gom cả đối tượng T và control block vào chung 1 lần cấp phát bộ nhớ', 'Không dùng mutex hoặc đếm nguyên tử', 'Đưa đối tượng lên stack'], answer: 1, explain: 'Dùng ¦new T¦ riêng tốn 2 lần xin cấp phát heap: 1 cho T, 1 cho control block.' },
      { q: 'Muốn truy cập đối tượng đang được ¦std::weak_ptr<T> w¦ trỏ tới một cách an toàn, ta làm gì?', options: ['Gọi ¦*w¦ trực tiếp', 'Gọi ¦w.lock()¦ để lấy ¦shared_ptr<T>¦ rồi kiểm tra khác null', 'Dùng ¦delete w¦', 'Ép sang ¦unique_ptr¦'], answer: 1, explain: '¦lock()¦ kiểm tra đối tượng còn sống và tạm thời tăng reference count một cách an toàn đa luồng.' },
      { q: 'Khi truyền một đối tượng đang do ¦unique_ptr¦ quản lý cho hàm **chỉ đọc/dùng tạm mà không nhận quyền sở hữu**, nên truyền tham số kiểu gì?', options: ['¦std::unique_ptr<T>¦ theo giá trị', '¦std::shared_ptr<T>¦', '¦const T&¦ hoặc con trỏ thô ¦T*¦ (nếu có thể null)', '¦void*¦'], answer: 2, explain: 'Con trỏ thô hoặc tham chiếu mượn từ ¦p.get()¦ / ¦*p¦ diễn đạt "không sở hữu", gọn và không phụ thuộc kiểu smart pointer.' },
    ],
    cards: ['cpp-mem-raii', 'cpp-mem-unique-ptr', 'cpp-mem-shared-ptr', 'cpp-mem-weak-ptr', 'cpp-mem-make-functions', 'cpp-mem-raw-pointers'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/raii',
      'https://en.cppreference.com/w/cpp/memory/unique_ptr',
      'https://en.cppreference.com/w/cpp/memory/shared_ptr',
      'https://en.cppreference.com/w/cpp/memory/weak_ptr',
    ],
  },

  // ---------------------------------------------------------------- 15. move
  {
    id: 'move',
    part: 'oop',
    title: 'Move semantics: lvalue/rvalue, std::move, move constructor và RVO',
    minutes: 30,
    hook: 'Sao C++11 tự hào "trả về cả ¦std::vector¦ 1 triệu phần tử theo giá trị mà không tốn copy"? Đó là nhờ move semantics và RVO (Copy Elision).',
    goals: [
      'Phân biệt ¦lvalue¦ (có địa chỉ/tên tồn tại lâu) và ¦rvalue¦ (giá trị tạm chuẩn bị biến mất)',
      'Hiểu bản chất ¦std::move(x)¦: chỉ ép kiểu sang ¦rvalue reference¦ chứ tự nó không di chuyển byte nào!',
      'Viết move constructor/move assignment đúng (đánh dấu ¦noexcept¦, để nguồn ở trạng thái hợp lệ) và hiểu RVO/NRVO + structured bindings',
    ],
    sections: [
      {
        type: 'text', title: 'lvalue vs rvalue và câu chuyện "mượn ruột"',
        md: R`- **lvalue**: biểu thức có danh tính/địa chỉ trong bộ nhớ, đứng được bên trái dấu ¦=¦ (như biến ¦x¦, phần tử ¦vec[0]¦).
- **rvalue**: giá trị tạm thời sắp biến mất sau dấu ¦;¦ (như ¦42¦, ¦a + b¦, giá trị hàm trả về theo value ¦makeVec()¦).
- **Ý tưởng Move semantics**: khi đối tượng nguồn là rvalue (sắp chết), thay vì cấp phát heap mới và chép 1 triệu byte (**copy**), ta chỉ cần **lấy luôn con trỏ vùng đệm** của nó rồi đặt con trỏ của nguồn về ¦nullptr¦ (**move**)! Chi phí giảm từ O(n) xuống O(1).`,
      },
      {
        type: 'warn', title: 'std::move KHÔNG di chuyển gì cả!',
        md: R`¦std::move(x)¦ thật ra chỉ là một **ép kiểu ở compile-time (¦static_cast<T&&>(x)¦)**: nó nói với trình biên dịch rằng *"tôi cho phép coi ¦x¦ như rvalue (sắp không dùng lại nữa)"*.
Việc di chuyển thật sự chỉ xảy ra **nếu** hàm tiếp theo có bản nạp chồng nhận ¦T&&¦ (move constructor hoặc move assignment)! Nếu kiểu dữ liệu là ¦const T¦ hoặc không có move ctor, nó tự lùi về **copy**.`,
      },
      {
        type: 'text', title: 'Viết Move Constructor, noexcept và RVO',
        md: R`1. Gắn **¦noexcept¦** cho move constructor và move assignment: ¦std::vector¦ khi resize chỉ dám **move** các phần tử sang vùng nhớ mới nếu move constructor là ¦noexcept¦ (để đảm bảo strong exception guarantee), còn không nó buộc phải **copy** chậm hơn!
2. Đặt đối tượng bị move về trạng thái hợp lệ có thể hủy được (ví dụ ¦ptr = nullptr; size = 0;¦).
3. **RVO / Copy Elision**: khi viết ¦return std::vector<int>(1000);¦, trình biên dịch dựng đối tượng **thẳng vào ô nhớ của biến nhận ở người gọi** — không copy VÀ không cả move! Đừng viết ¦return std::move(local);¦ vì điều đó có thể chặn tối ưu RVO!
4. Trả về nhiều giá trị: dùng ¦struct¦ đặt tên rõ ràng (tốt nhất), hoặc ¦std::pair¦ / ¦std::tuple¦ kèm **structured bindings** C++17: ¦auto [ok, port] = parseAddr(...);¦.`,
      },
      {
        type: 'example', title: 'Move constructor, RVO và Structured Bindings C++17',
        code: R`#include <iostream>
#include <string>
#include <tuple>
#include <utility>

struct Blob {
    int* data;
    explicit Blob(int v) : data(new int(v)) { std::cout << "Ctor\n"; }
    ~Blob() { delete data; }
    Blob(const Blob& o) : data(new int(*o.data)) { std::cout << "Copy\n"; }
    Blob(Blob&& o) noexcept : data(o.data) {
        o.data = nullptr;                  // để destructor của o không delete nhầm
        std::cout << "Move\n";
    }
};

Blob buildDirect() { return Blob(7); }     // C++17 guaranteed copy elision (RVO)
std::pair<bool, std::string> parseHost() { return {true, "ims.local"}; }

int main() {
    Blob a = buildDirect();                // không gọi Copy hay Move!
    Blob b = std::move(a);                 // gọi Move
    std::cout << "a.null? " << (a.data == nullptr) << ", *b=" << *b.data << "\n";
    auto [ok, host] = parseHost();         // C++17 structured bindings
    std::cout << ok << " " << host << "\n";
}`,
        output: 'Ctor\nMove\na.null? 1, *b=7\n1 ims.local',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'Move semantics avoids expensive deep copies by transferring ownership of internal resources from temporary objects, or from variables marked with std::move, instead of allocating and cloning. std::move itself only casts an lvalue to an rvalue reference; the actual transfer happens in the move constructor or move assignment, which I mark noexcept so containers like vector can use moves when resizing. For returning local objects by value, I rely on copy elision or move rather than writing return std::move.',
        vi: 'Move semantics tránh sao chép sâu tốn kém bằng cách chuyển quyền sở hữu tài nguyên nội bộ từ đối tượng tạm, hoặc biến được đánh dấu bằng std::move, thay vì cấp phát và chép mới. Bản thân std::move chỉ ép kiểu lvalue sang rvalue reference; việc chuyển thật xảy ra trong move constructor hay move assignment, và tôi luôn đánh dấu noexcept để các container như vector dùng được move khi cấp phát lại. Khi trả đối tượng cục bộ theo giá trị, tôi dựa vào copy elision hoặc move tự động chứ không viết return std::move.',
      },
    ],
    quiz: [
      { q: '¦std::move(x)¦ thật sự làm việc gì lúc chạy?', options: ['Xóa ngay biến ¦x¦', 'Chép toàn bộ bộ nhớ sang biến mới', 'Không tạo mã máy di chuyển nào: chỉ ép kiểu sang ¦rvalue reference¦ để hàm gọi ưu tiên chọn bản move', 'Đặt ¦x¦ bằng 0'], answer: 2, explain: '¦std::move¦ là hàm cast compile-time giúp kích hoạt move constructor/assignment nếu lớp có hỗ trợ.' },
      { q: 'Vì sao nên gắn ¦noexcept¦ cho Move Constructor?', options: ['Để giảm kích thước class', 'Để ¦std::vector::push_back¦ khi mở rộng bộ nhớ dám dùng move thay vì phải copy', 'Để lớp hoạt động được với con trỏ thô', 'Bắt buộc theo chuẩn C++11 mới biên dịch được'], answer: 1, explain: 'Nếu move không ¦noexcept¦ và lỡ ném lỗi giữa lúc cấp phát lại, vector mất mạnh tính an toàn nên buộc phải fallback sang copy.' },
      { q: 'Khi trả về biến cục bộ trong hàm: ¦std::vector<int> make() { std::vector<int> v; return v; }¦ nên viết thế nào?', options: ['¦return std::move(v);¦', '¦return v;¦ (để trình biên dịch tự chạy NRVO hoặc tự move)', 'Trả về ¦std::vector<int>&¦ tới ¦v¦', 'Cấp phát ¦new vector¦ rồi trả con trỏ'], answer: 1, explain: '¦return std::move(v)¦ chặn tối ưu NRVO/copy elision; chuẩn C++ vốn tự động thử elision rồi mới move khi ¦return v;¦.' },
      { q: 'Sau dòng ¦std::string b = std::move(a);¦, biến ¦a¦ ở trạng thái nào?', options: ['Chắc chắn rỗng "" và không được dùng nữa kể cả gán mới', 'Hợp lệ nhưng giá trị không xác định (valid but unspecified): có thể hủy hoặc gán giá trị mới cho ¦a¦', 'Gọi tới ¦a¦ bị lỗi biên dịch', 'Vẫn giữ nguyên giá trị cũ 100%'], answer: 1, explain: 'Các kiểu chuẩn sau khi bị move vẫn hợp lệ để destructor chạy, ¦clear()¦ hoặc gán lại bằng ¦=¦.' },
      { q: 'Trong C++17, cú pháp ¦auto [ok, port] = parse();¦ là gì?', options: ['Copy elision', 'Structured bindings', 'Lambda capture', 'Template specialization'], answer: 1, explain: 'Structured bindings tách các trường của ¦pair¦, ¦tuple¦ hoặc ¦struct¦ thành biến tên rõ ràng.' },
    ],
    cards: ['cpp-move-value-category', 'cpp-move-semantics', 'cpp-move-std-move', 'cpp-move-move-ctor', 'cpp-move-rvo', 'cpp-move-multi-return'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/value_category',
      'https://en.cppreference.com/w/cpp/utility/move',
      'https://en.cppreference.com/w/cpp/language/move_constructor',
      'https://en.cppreference.com/w/cpp/language/copy_elision',
    ],
  },

  // ---------------------------------------------------------------- 16. modern
  {
    id: 'modern',
    part: 'oop',
    title: 'C++ hiện đại (C++11/14/17/20): auto, lambda, optional, string_view',
    minutes: 25,
    hook: 'Hầu hết công việc C++ ngày nay chạy chuẩn C++17 hoặc C++20. Phỏng vấn hay hỏi: các quy tắc của ¦auto¦, lambda bắt biến (capture) thế nào, ¦optional¦ và ¦string_view¦ giải quyết vấn đề gì.',
    goals: [
      'Dùng đúng ¦auto¦ / ¦const auto&¦ / range-based ¦for¦ mà không copy thừa hoặc giữ tham chiếu hỏng',
      'Viết lambda với capture theo giá trị (¦[=]¦, ¦[x]¦), theo tham chiếu (¦[&]¦, ¦[&x]¦) và hiểu rủi ro dangling capture',
      'Dùng ¦std::optional<T>¦ cho kết quả có thể vắng mặt và ¦std::string_view¦ để đọc chuỗi không cấp phát heap (không lưu trỏ chuỗi tạm)',
      'Điểm qua mốc C++11, C++14, C++17 và C++20 hay gặp',
    ],
    sections: [
      {
        type: 'text', title: 'auto & range-based for: đừng bỏ rơi dấu &!',
        md: R`¦auto¦ suy diễn kiểu từ vế phải **lúc biên dịch** (vẫn static typing 100%, tốc độ không đổi), nhưng **mặc định loại bỏ ¦const¦ và ¦&¦**!
- Sai thường gặp: ¦for (auto s : vecStr)¦ → **copy nguyên chuỗi** ở mỗi vòng lặp!
- Đúng chuẩn: đọc dùng ¦for (const auto& s : vecStr)¦, sửa phần tử dùng ¦for (auto& s : vecStr)¦, kiểu nhỏ (¦int¦) dùng ¦for (auto x : nums)¦.`,
      },
      {
        type: 'text', title: 'Lambda & Capture',
        md: R`Cú pháp: ¦[capture](params) -> ret { body }¦.
- ¦[]¦: không bắt biến ngoài nào (chuyển được thành function pointer cho API C!).
- ¦[x]¦ hoặc ¦[=]¦: bắt **bản sao (value)** tại lúc tạo lambda. Bên trong mặc định là ¦const¦ (muốn sửa bản sao thêm ¦mutable¦).
- ¦[&x]¦ hoặc ¦[&]¦: bắt **tham chiếu** — cực kỳ cẩn thận: nếu lambda sống lâu hơn hàm tạo ra nó (như đẩy vào thread hoặc lưu lại), capture ¦[&]¦ sẽ thành **dangling reference**!`,
      },
      {
        type: 'compare', title: 'string_view & optional (C++17) vs cách cũ',
        leftLabel: 'Cũ: const string& tạo string tạm / cặp bool+T',
        rightLabel: 'C++17: string_view & std::optional',
        left: R`// Truyền literal "INVITE" -> cấp phát heap std::string tạm!
bool isInvite(const std::string& method);

// Trả về -1 để báo lỗi rất dễ nhầm với kết quả hợp lệ!
int parsePort(const std::string& s);`,
        right: R`// Zero-copy cho mọi literal, char*, std::string!
bool isInvite(std::string_view method);

// Tách rạch ròi có/không giá trị:
std::optional<int> parsePort(std::string_view s);`,
        note: 'Cảnh báo ¦std::string_view¦: nó chỉ giữ ¦(con_trỏ, độ_dài)¦ chứ **không sở hữu dữ liệu** và **không bảo đảm có ¦\\0¦** — đừng trả về ¦string_view¦ trỏ vào ¦std::string¦ cục bộ sắp bị hủy!',
      },
      {
        type: 'table', title: 'Các mốc Modern C++ ngắn gọn',
        head: ['Phiên bản', 'Điểm nổi bật hay nhắc khi phỏng vấn'],
        rows: [
          ['C++11', '¦auto¦, range-for, lambda, smart pointer (¦unique_ptr¦/¦shared_ptr¦), move semantics, ¦nullptr¦, ¦constexpr¦, ¦std::thread¦'],
          ['C++14', '¦std::make_unique¦, generic lambda (¦auto¦ trong tham số), return type deduction'],
          ['C++17', 'Structured bindings, ¦std::optional¦, ¦std::variant¦, ¦std::string_view¦, guaranteed copy elision, ¦if constexpr¦, inline variables'],
          ['C++20', 'Concepts (ràng buộc template rõ ràng), ranges, ¦std::span¦, ¦std::format¦, module, coroutine'],
        ],
      },
      {
        type: 'example', title: 'Lambda, optional, string_view và range-based for chạy thật',
        code: R`#include <algorithm>
#include <iostream>
#include <optional>
#include <string_view>
#include <vector>

std::optional<int> findAbove(const std::vector<int>& v, int limit) {
    auto it = std::find_if(v.begin(), v.end(), [limit](int x) { return x > limit; });
    if (it == v.end()) return std::nullopt;
    return *it;
}

bool startsWithSip(std::string_view sv) { return sv.substr(0, 4) == "sip:"; }

int main() {
    std::vector<int> a = {3, 8, 12};
    if (auto res = findAbove(a, 10)) std::cout << "Found: " << *res << "\n";
    std::cout << "Fallback: " << findAbove(a, 50).value_or(-1) << "\n";
    std::cout << "Is SIP: " << startsWithSip("sip:bob@endava.com") << "\n";
}`,
        output: 'Found: 12\nFallback: -1\nIs SIP: 1',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'Since C++11, features like auto, range-based loops, smart pointers, move semantics, and lambdas make code safer and easier to read while staying fast. For C++17, I use std::optional to represent a result that might be missing instead of magic numbers, and std::string_view to accept string arguments without copying—being careful never to keep a string_view past the lifetime of the underlying string.',
        vi: 'Từ C++11, các tính năng như auto, vòng for theo phạm vi, smart pointer, move semantics và lambda giúp code an toàn và dễ đọc hơn mà vẫn giữ hiệu năng. Với C++17, tôi dùng std::optional cho kết quả có thể vắng mặt thay vì trả về số ma thuật, và dùng std::string_view để nhận chuỗi mà không copy — đồng thời cẩn thận không bao giờ giữ string_view lâu hơn vòng đời chuỗi gốc.',
      },
    ],
    quiz: [
      { q: 'Để duyệt qua ¦std::vector<std::string>¦ chỉ để đọc mà không tốn copy, viết vòng for nào đúng chuẩn?', options: ['¦for (auto s : v)¦', '¦for (const auto& s : v)¦', '¦for (auto* s : v)¦', '¦for (const auto s : v)¦'], answer: 1, explain: '¦auto¦ bỏ mất ¦&¦ nên nếu thiếu ¦&¦ sẽ tạo bản copy của từng chuỗi.' },
      { q: 'Lambda bắt biên bằng ¦[&]¦ có nguy cơ gì nếu được lưu lại dùng sau khi hàm tạo ra nó đã trả về?', options: ['Chậm hơn ¦[=]¦', 'Dangling reference: lambda giữ tham chiếu tới biến cục bộ đã bị hủy khỏi stack', 'Không gọi được lần thứ 2', 'Tự chuyển sang ¦static¦'], answer: 1, explain: 'Khi hàm thoát, các biến cục bộ bị hủy hết, làm tham chiếu bên trong lambda trở nên không hợp lệ (UB).' },
      { q: 'Vì sao ¦std::string_view¦ không an toàn nếu dùng sai vòng đời?', options: ['Nó không sở hữu vùng nhớ chuỗi gốc mà chỉ trỏ vào đó', 'Nó luôn tự gọi ¦malloc¦', 'Nó không so sánh bằng ¦==¦ được', 'Nó sửa đổi chuỗi gốc'], answer: 0, explain: 'Nếu chuỗi gốc là biến tạm hoặc bị resize/xóa, ¦string_view¦ sẽ trỏ vào vùng nhớ chết.' },
      { q: 'Khi một hàm phân tích cấu hình có thể không tìm thấy cổng hợp lệ, kiểu trả về rõ nghĩa nhất từ C++17 là?', options: ['¦int*¦ trả về ¦0¦', '¦std::optional<int>¦ (trả ¦std::nullopt¦ khi thiếu)', '¦std::string_view¦', '¦void*¦'], answer: 1, explain: '¦std::optional<T>¦ bắt buộc người gọi kiểm tra có giá trị hay không hoặc dùng ¦.value_or(...)¦.' },
      { q: 'Tính năng nào thuộc chuẩn C++17?', options: ['Concepts', 'Structured bindings, ¦std::optional¦, ¦std::string_view¦', 'Lambda expressions', 'Range-based for'], answer: 1, explain: 'Lambda và range-for có từ C++11; Concepts từ C++20; optional, variant, string_view, structured bindings vào từ C++17.' },
    ],
    cards: ['cpp-move-auto-decltype', 'cpp-move-lambda', 'cpp-move-range-for', 'cpp-move-cpp17', 'cpp-move-string-view', 'cpp-move-versions'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/lambda',
      'https://en.cppreference.com/w/cpp/utility/optional',
      'https://en.cppreference.com/w/cpp/string/basic_string_view',
      'https://en.cppreference.com/w/cpp/language/range-for',
    ],
  },

  // ---------------------------------------------------------------- 17. template
  {
    id: 'template',
    part: 'oop',
    title: 'Template (Lập trình tổng quát): hàm, lớp, header & concepts',
    minutes: 25,
    hook: 'Viết ¦std::vector<T>¦ một lần dùng cho mọi kiểu dữ liệu — vì sao code template hầu như luôn phải nằm trọn trong file header ¦.h¦/¦.hpp¦?',
    goals: [
      'Viết được Function Template và Class Template cơ bản, phân biệt với overload / macro / ¦void*¦',
      'Giải thích vì sao định nghĩa template phải đặt trong file header (linker không thấy nếu giấu trong ¦.cpp¦)',
      'Biết ¦typename¦ vs ¦class¦ trong khai báo template và yêu cầu lên kiểu T (concepts)',
    ],
    sections: [
      {
        type: 'text', title: 'Template hoạt động thế nào?',
        md: R`Template **không phải** kiểu tự thích ứng lúc chạy (runtime); nó là **khuôn để trình biên dịch sinh code cụ thể lúc biên dịch** (**instantiation**). Khi bạn gọi ¦myMax(3, 5)¦ và ¦myMax(2.5, 4.1)¦, trình biên dịch sinh ra hai hàm thật riêng biệt: ¦myMax<int>¦ và ¦myMax<double>¦.
- So với **macro (¦#define MAX(a, b)¦)**: template kiểm tra kiểu dữ liệu rõ ràng, đánh giá đối số đúng 1 lần (không bẫy ¦MAX(i++, j)¦), debug được.
- So với **¦void*¦ kiểu C**: template giữ nguyên an toàn kiểu dữ liệu ở compile-time và cho phép compiler inline tối ưu hoàn toàn.`,
      },
      {
        type: 'warn', title: 'Tại sao Template thường phải viết cả phần thân trong file Header?',
        md: R`Trình biên dịch xử lý từng file ¦.cpp¦ độc lập (**translation unit**). Để sinh ra mã máy cho ¦Pair<int>¦ khi biên dịch ¦main.cpp¦, trình biên dịch phải thấy **toàn bộ định nghĩa thân hàm/lớp** ngay lúc đó! Nếu bạn chỉ khai báo mẫu trong ¦pair.h¦ rồi giấu định nghĩa trong ¦pair.cpp¦, khi biên dịch ¦main.cpp¦ trình biên dịch không sinh thể hiện được → linker báo ngay **undefined reference**!`,
      },
      {
        type: 'text', title: 'typename vs class, yêu cầu kiểu & C++20 Concepts',
        md: R`- Trong danh sách tham số ¦template <typename T>¦ và ¦template <class T>¦ là **hoàn toàn đồng nghĩa** (nhiều người chọn ¦typename¦ cho gọn ý với kiểu cơ bản như ¦int¦; còn khi nói tên kiểu phụ thuộc bên trong template như ¦typename C::value_type¦ thì **bắt buộc** dùng ¦typename¦).
- Mỗi hàm template đòi hỏi kiểu ¦T¦ phải hỗ trợ các phép toán dùng trong thân (ví dụ ¦std::sort¦ cần so sánh ¦<¦ và gán/swap).
- Nếu truyền kiểu thiếu phép toán đó: trước C++20 báo lỗi dài hàng trang; từ **C++20 có Concepts** (¦template <std::totally_ordered T>¦) báo lỗi ngắn gọn chỉ thẳng điều kiện nào bị vi phạm.`,
      },
      {
        type: 'example', title: 'Function Template, Class Template và hàm in mọi container',
        code: R`#include <iostream>
#include <string>
#include <vector>

template <typename T>
T myMax(const T& a, const T& b) {
    return (a < b) ? b : a;
}

template <typename K, typename V>
struct Entry {
    K key;
    V val;
};

template <typename Container>
void printAll(const Container& c) {
    for (const auto& item : c) std::cout << item << " ";
    std::cout << "\n";
}

int main() {
    std::cout << "max=" << myMax(3, 9) << " " << myMax<std::string>("a", "z") << "\n";
    Entry<int, std::string> e{200, "OK"};
    std::cout << e.key << " " << e.val << "\n";
    std::vector<int> nums = {10, 20, 30};
    printAll(nums);
}`,
        output: 'max=9 z\n200 OK\n10 20 30',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'Templates give us compile-time polymorphism: the compiler generates type-safe code for each type we use without runtime overhead, unlike void pointers, and without the macro bugs of double evaluation. Because the compiler compiles each translation unit separately and must instantiate the template where it is used, template definitions almost always live in header files. Also, in C++20, concepts let us explicitly state what operations a type must support for clear compiler errors.',
        vi: 'Template mang lại đa hình lúc biên dịch: trình biên dịch sinh mã an toàn kiểu cho từng kiểu ta dùng mà không tốn chi phí lúc chạy như con trỏ void, lại tránh lỗi tính hai lần của macro. Vì trình biên dịch xử lý từng file nguồn tách biệt và cần khởi tạo khuôn ngay nơi sử dụng, phần định nghĩa template gần như luôn đặt ở file header. Ngoài ra, từ C++20, concepts cho phép nêu rõ những phép toán mà kiểu dữ liệu phải hỗ trợ để lỗi biên dịch dễ đọc hơn hẳn.',
      },
    ],
    quiz: [
      { q: 'Vì sao đặt phần định nghĩa hàm template trong một file ¦.cpp¦ riêng hay gây lỗi ¦undefined reference¦?', options: ['Linker không hiểu cú pháp template', 'File ¦.cpp¦ gọi hàm template cần thấy định nghĩa đầy đủ để sinh mã máy cho từng kiểu T cụ thể lúc biên dịch', 'File ¦.cpp¦ bị bỏ qua khi build', 'Template chỉ chạy được ở C++20'], answer: 1, explain: 'Khi biên dịch ¦main.cpp¦, trình biên dịch chỉ thấy khai báo trong header nên không thể instantiate cho ¦T¦; còn lúc biên dịch ¦impl.cpp¦ nó không biết ¦main.cpp¦ cần ¦T¦ nào.' },
      { q: 'Sự khác biệt giữa ¦template <typename T>¦ và ¦template <class T>¦ là gì?', options: ['¦class T¦ chỉ nhận struct/class, không nhận ¦int¦', 'Hoàn toàn giống nhau về mặt ý nghĩa', '¦typename T¦ chạy nhanh hơn lúc runtime', '¦class T¦ hỗ trợ kế thừa còn ¦typename¦ không'], answer: 1, explain: 'Cả hai hoàn toàn đồng nghĩa khi khai báo tham số kiểu template.' },
      { q: 'So với ¦#define MAX(a,b) ((a)>(b)?(a):(b))¦, template hàm ¦max(a,b)¦ hơn ở điểm nào?', options: ['Chỉ ngắn hơn', 'Kiểm tra kiểu chặt chẽ, đánh giá đối số đúng 1 lần và không bị lỗi ¦max(x++, y)¦', 'Tốn ít bộ nhớ heap hơn', 'Không cần biên dịch lại khi thay đổi'], answer: 1, explain: 'Macro chỉ dán văn bản thô nên dễ đánh giá biểu thức hai lần và không có kiểm kiểu.' },
      { q: 'Một template hàm ¦printAll(const Container& c)¦ dùng range-based ¦for¦ và ¦std::cout << x¦ đòi hỏi gì ở ¦Container¦ và phần tử?', options: ['Container kế thừa từ một lớp cha chung', 'Container có ¦begin()/end()¦ và kiểu phần tử hỗ trợ ¦operator<<¦ tới ¦ostream¦', 'Phần tử phải là ¦int¦', 'Container là ¦std::vector¦'], answer: 1, explain: 'Template dùng duck typing lúc biên dịch: chỉ cần thỏa các phép toán mà thân hàm gọi.' },
      { q: 'Công cụ nào từ C++20 giúp ràng buộc điều kiện kiểu ¦T¦ ngay trên chữ ký template?', options: ['Macros', 'Concepts (¦requires¦ / concept chuẩn)', 'Virtual functions', 'RTTI'], answer: 1, explain: 'Concepts giúp lỗi sai kiểu báo rõ ở chính chỗ gọi thay vì trong ruột template.' },
    ],
    cards: ['cpp-tmpl-function', 'cpp-tmpl-class', 'cpp-tmpl-headers', 'cpp-tmpl-vs-overload', 'cpp-tmpl-concepts', 'cpp-tmpl-typename', 'cpp-tmpl-print-container'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/templates',
      'https://en.cppreference.com/w/cpp/language/template_parameters',
      'https://en.cppreference.com/w/cpp/language/constraints',
    ],
  },

  // ---------------------------------------------------------------- 18. ngoai-le
  {
    id: 'ngoai-le',
    part: 'oop',
    title: 'Ngoại lệ (Exceptions), noexcept & An toàn tài nguyên',
    minutes: 25,
    hook: 'Một hàm ném ¦throw¦ giữa chừng khi bạn đang giữ khóa ¦mutex¦ hoặc vùng nhớ ¦new¦ — chương trình xử lý stack unwinding thế nào, và tại sao destructor KHÔNG BAO GIỜ nên ném ngoại lệ?',
    goals: [
      'Giải thích cách ¦try / catch / throw¦, thứ tự các nhánh ¦catch¦ và cấu trúc ¦std::exception¦',
      'Hiểu ý nghĩa của ¦noexcept¦ và hậu quả nếu hàm ¦noexcept¦ vẫn ném ngoại lệ (gọi ¦std::terminate¦)',
      'Trả lời đúng: ngoại lệ trong constructor (tạo thất bại) vs ngoại lệ trong destructor (lỗi kép gây crash)',
      'So sánh xử lý lỗi bằng ngoại lệ với mã lỗi / ¦std::optional¦',
    ],
    sections: [
      {
        type: 'text', title: 'Cơ chế try / catch, Stack Unwinding & std::exception',
        md: R`Khi ¦throw¦ xảy ra, C++ bắt đầu **stack unwinding**: lần ngược các stack frame từ hàm ném lỗi lên tới khối ¦catch¦ khớp đầu tiên, đồng thời **tự động gọi destructor** của mọi biến cục bộ RAII dọc đường đi!
- Quy tắc vàng: **ném theo giá trị, bắt theo ¦const¦ tham chiếu (¦catch (const std::exception& e)¦)** để tránh copy thừa và tránh **object slicing** nếu bắt theo giá trị!
- Đặt khối ¦catch¦ lớp con cụ thể (như ¦std::out_of_range¦) **trước** lớp cha (¦std::exception¦).`,
      },
      {
        type: 'compare', title: 'An toàn tài nguyên khi có ngoại lệ (Exception Safety)',
        leftLabel: 'Rò bộ nhớ khi ném lỗi trước delete',
        rightLabel: 'RAII tự dọn sạch dù throw ở đâu',
        left: R`void load() {
    FILE* f = std::fopen("cfg.txt", "r");
    parseOrThrow(f); // nếu ném -> f KHÔNG BAO GIỜ ĐƯỢC ĐÓNG!
    std::fclose(f);
}`,
        right: R`void load() {
    std::ifstream f("cfg.txt"); // RAII
    parseOrThrow(f); // dù ném ở đây, ~ifstream vẫn tự đóng file!
}`,
      },
      {
        type: 'warn', title: 'Ngoại lệ trong Constructor vs Destructor & noexcept',
        md: R`- **Constructor**: **có thể** ném ngoại lệ khi không tạo được đối tượng hợp lệ (vì constructor không có giá trị trả về). Các biến thành viên đã dựng xong trước chỗ ném sẽ tự chạy destructor; riêng destructor của chính lớp đó **không** chạy (vì object chưa hoàn thiện), nên hãy bọc tài nguyên bằng ¦unique_ptr¦ / ¦vector¦ ngay từ đầu!
- **Destructor**: mặc định là **¦noexcept¦**. Nếu destructor ném ngoại lệ thoát ra ngoài — đặc biệt khi đang **stack unwinding** cho một ngoại lệ khác — C++ gọi ngay **¦std::terminate()¦** làm crash toàn bộ tiến trình! Do đó hãy xử lý gói gọn lỗi bên trong destructor, đừng để thoát ra ngoài.
- **¦noexcept¦**: cam kết hàm không ném lỗi. Nếu lỡ ném, chương trình dừng ngay lập tức. Rất quan trọng cho move constructor, swap và code tối ưu.`,
      },
      {
        type: 'table', title: 'Khi nào dùng Exception vs Mã lỗi / optional',
        head: ['Tiêu chí', 'Exceptions (¦try/catch¦)', 'Mã lỗi / ¦std::optional¦'],
        rows: [
          ['Ý nghĩa phù hợp', 'Lỗi bất thường hiếm gặp, **constructor** thất bại', 'Trạng thái bình thường hay gặp (không tìm thấy key, nhập sai format)'],
          ['Luồng chạy', 'Tự động vọt ra ngoài qua nhiều tầng mà không cần ¦if¦ ở mọi dòng', 'Thấy ngay ở chỗ gọi hàm chi phí đoán trước được (0 overhead khi bình thường)'],
          ['Nơi hay hạn chế dùng', 'Hệ thống nhúng / real-time / một số codebase C++ tắt ¦-fno-exceptions¦', 'Dùng tốt ở ranh giới API C (¦extern "C"¦ không được ném qua biên C)'],
        ],
      },
      {
        type: 'example', title: 'Stack unwinding giải phóng RAII & bắt theo const reference',
        code: R`#include <iostream>
#include <stdexcept>
#include <string>

struct Guard {
    std::string name;
    explicit Guard(std::string n) : name(std::move(n)) { std::cout << "Mo " << name << "\n"; }
    ~Guard() noexcept { std::cout << "Dong " << name << "\n"; }
};

int divideStrict(int a, int b) {
    Guard g("phien");
    if (b == 0) throw std::invalid_argument("chia cho 0");
    return a / b;
}

int main() {
    try {
        std::cout << divideStrict(10, 0) << "\n";
    } catch (const std::invalid_argument& e) {
        std::cout << "Bat chi tiet: " << e.what() << "\n";
    } catch (const std::exception& e) {
        std::cout << "Bat chung: " << e.what() << "\n";
    }
}`,
        output: 'Mo phien\nDong phien\nBat chi tiet: chia cho 0',
      },
      {
        type: 'say', title: 'Nói khi phỏng vấn',
        en: 'When an exception is thrown, C++ unwinds the stack and runs destructors of local RAII objects, so wrapping pointers, files, and locks in RAII avoids leaks automatically. I catch exceptions by const reference to prevent object slicing and extra copies, and I never let an exception escape a destructor—destructors are noexcept by default, and throwing during stack unwinding calls std::terminate. Constructors can throw on failure, while for expected failures like missing input I prefer std::optional or error codes.',
        vi: 'Khi có ngoại lệ được ném ra, C++ thực hiện stack unwinding và tự gọi destructor của các biến cục bộ RAII, nên bọc con trỏ, file hay khóa bằng RAII sẽ tránh rò tài nguyên tự động. Tôi bắt ngoại lệ bằng const reference để tránh cắt cụt đối tượng và sao chép thừa, và không bao giờ để ngoại lệ thoát khỏi destructor — vì destructor mặc định là noexcept và ném trong lúc stack unwinding sẽ gọi std::terminate. Constructor có thể ném khi khởi tạo thất bại, còn lỗi hay gặp như thiếu dữ liệu tôi thích dùng std::optional hoặc mã lỗi.',
      },
    ],
    quiz: [
      { q: 'Cách bắt ngoại lệ chuẩn trong C++ để tránh copy thừa và object slicing là?', options: ['¦catch (std::exception e)¦', '¦catch (const std::exception& e)¦', '¦catch (std::exception* e)¦', '¦catch (int e)¦'], answer: 1, explain: 'Bắt theo giá trị cắt mất kiểu lớp ngoại lệ con; bắt bằng ¦const&¦ giữ nguyên thông tin đầy đủ trong ¦e.what()¦.' },
      { q: 'Chuyện gì xảy ra nếu một hàm được đánh dấu ¦noexcept¦ hoặc destructor ném ngoại lệ ra ngoài?', options: ['Chương trình bỏ qua và chạy tiếp', 'Gọi ¦std::terminate()¦ khiến chương trình kết thúc ngay', 'Chuyển thành giá trị trả về -1', 'Lỗi biên dịch'], answer: 1, explain: 'Hàm cam kết ¦noexcept¦ (bao gồm destructor mặc định từ C++11) vi phạm lời hứa sẽ gọi ¦std::terminate()¦.' },
      { q: 'Nếu constructor ném ngoại lệ sau khi đã khởi tạo được 2 thành viên trước đó, điều gì xảy ra?', options: ['2 thành viên đó rò bộ nhớ mãi mãi', 'Destructor của 2 thành viên đã dựng xong tự chạy (nhưng destructor của chính class đang tạo không chạy)', 'Trình biên dịch chặn ngay lúc compile', 'Cả chương trình lập tức crash'], answer: 1, explain: 'Vì mỗi thành viên đều nên là đối tượng RAII độc lập nên mọi thứ đã dựng xong trước điểm ném lỗi đều tự dọn.' },
      { q: 'Thứ tự viết khối ¦catch¦ đúng khi bắt cả lớp con lẫn lớp cha trong ¦<stdexcept>¦ là?', options: ['¦std::exception¦ trước, ¦std::out_of_range¦ sau', '¦std::out_of_range¦ trước, ¦std::exception¦ sau', 'Thứ tự nào cũng như nhau', 'Chỉ được có 1 khối catch'], answer: 1, explain: 'Các khối ¦catch¦ kiểm tra từ trên xuống dưới; nếu đặt lớp cha trước thì lớp con phía dưới không bao giờ được chạm tới.' },
      { q: 'Khi nào NÊN ưu tiên dùng ¦std::optional¦ hoặc mã lỗi thay cho ¦throw¦?', options: ['Khi hết RAM ở cấp độ hiếm gặp', 'Khi không khởi tạo được đối tượng trong constructor', 'Cho trường hợp bình thường hay gặp như tìm key không thấy trong map hoặc parse input sai từ người dùng', 'Khi chuyển quyền sở hữu sang ¦unique_ptr¦'], answer: 2, explain: 'Ngoại lệ dành cho tình huống bất thường ít xảy ra; kiểm tra hay tìm kiếm không thấy là luồng bình thường.' },
    ],
    cards: ['cpp-err-basics', 'cpp-err-hierarchy', 'cpp-err-noexcept', 'cpp-err-ctor-dtor', 'cpp-err-safety', 'cpp-err-vs-codes'],
    sources: [
      'https://en.cppreference.com/w/cpp/language/exceptions',
      'https://en.cppreference.com/w/cpp/error/exception',
      'https://en.cppreference.com/w/cpp/language/noexcept_spec',
      'https://en.cppreference.com/w/cpp/error/terminate',
    ],
  },
];
