/* Xưởng Kotlin · Chương 4: Lập trình hướng đối tượng kiểu Kotlin.
   Dùng kiến thức chương 1–3. Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

module.exports = {
  id: 'c04',
  part: 'kotlin',
  no: 4,
  title: 'Lập trình hướng đối tượng kiểu Kotlin',
  summary: 'class, data class, kế thừa, interface, object, enum và sealed class. Đây là nền để đọc và viết code Android: ViewModel, state của màn hình, model dữ liệu từ API đều là class.',
  lessons: [
    // ---------------------------------------------------------------- 4.1
    {
      id: 'c04-l01',
      title: 'class, constructor, thuộc tính và init',
      minutes: 20,
      prereq: ['c03-l08'],
      concepts: ['class', 'primary-constructor', 'property', 'init', 'custom-getter', 'private-set'],
      goals: [
        'Khai báo class với constructor chính ngay trên dòng class',
        'Phân biệt tham số constructor và thuộc tính (val/var trong ngoặc)',
        'Kiểm dữ liệu trong init, thuộc tính tính toán bằng get(), và private set',
      ],
      sections: [
        {
          type: 'compare',
          ts: `class Account {
  constructor(public owner: string, private balance = 0) {}
  deposit(x: number) { this.balance += x; }
}
const a = new Account("Lan");`,
          kt: `class Account(val owner: String, balance: Int = 0) {
    var balance = balance
        private set                 // ngoài class chỉ đọc
    fun deposit(x: Int) { balance += x }
}
val a = Account("Lan")              // không có từ khóa new`,
          note: 'Constructor chính viết ngay sau tên class. Tham số có `val`/`var` tự thành thuộc tính (giống `public owner` trong TypeScript). Kotlin không dùng `new`. `private set` cho phép đọc từ ngoài nhưng chỉ sửa được bên trong class.',
        },
        {
          type: 'example',
          title: 'init, kiểm dữ liệu và thuộc tính tính toán',
          code: `class Rectangle(val width: Int, val height: Int) {
    init {
        require(width > 0 && height > 0) { "Kích thước phải dương" }
    }
    val area: Int
        get() = width * height          // tính lại mỗi lần đọc
    val isSquare get() = width == height
}

fun main() {
    val r = Rectangle(3, 4)
    println(r.area)          // 12
    println(r.isSquare)      // false
    try {
        Rectangle(0, 5)
    } catch (e: IllegalArgumentException) {
        println("Lỗi: \${e.message}")
    }
}`,
          output: '12\nfalse\nLỗi: Kích thước phải dương',
        },
      ],
      exercises: [
        {
          id: 'c04-l01-e1', level: 1, title: 'Hình tròn',
          prompt: 'Viết class `Circle(val radius: Double)` có thuộc tính tính toán `area` (π·r², dùng `Math.PI`) và hàm `scale(k: Double): Circle` trả về hình tròn mới có bán kính nhân k.',
          starter: `class Circle(val radius: Double)
`,
          tests: [
            { name: 'diện tích', expr: 'Math.round(Circle(2.0).area * 100) / 100.0', expect: '12.57' },
            { name: 'scale', expr: 'Circle(1.5).scale(2.0).radius', expect: '3.0' },
            { name: 'không đổi bản gốc', expr: 'run { val c = Circle(1.0); c.scale(3.0); c.radius }', expect: '1.0' },
          ],
          hints: ['val area: Double get() = Math.PI * radius * radius', 'fun scale(k: Double) = Circle(radius * k)', 'Viết hai dòng trên trong thân class { }.'],
          solution: `class Circle(val radius: Double) {
    val area: Double
        get() = Math.PI * radius * radius
    fun scale(k: Double): Circle = Circle(radius * k)
}
`,
        },
        {
          id: 'c04-l01-e2', level: 2, title: 'Tài khoản ngân hàng',
          prompt: 'Viết class `BankAccount(val owner: String)` có `balance` bắt đầu 0, **chỉ đọc từ ngoài**. `deposit(amount: Int)`: amount ≤ 0 thì ném `IllegalArgumentException` (dùng `require`). `withdraw(amount: Int): Boolean`: đủ tiền thì trừ và trả `true`, không đủ thì trả `false`.',
          starter: `class BankAccount(val owner: String) {
    var balance = 0
}
`,
          tests: [
            { name: 'nạp rút', expr: 'BankAccount("Lan").apply { deposit(100); withdraw(30) }.balance', expect: '70' },
            { name: 'không đủ tiền', expr: 'BankAccount("An").run { deposit(10); withdraw(50) to balance }', expect: 'false to 10' },
            { name: 'nạp số âm', expr: 'runCatching { BankAccount("A").deposit(-5) }.isFailure', expect: 'true' },
          ],
          hints: ['var balance = 0 rồi thêm dòng private set ngay dưới.', 'fun deposit(amount: Int) { require(amount > 0) { "Số tiền phải dương" }; balance += amount }', 'fun withdraw(amount: Int): Boolean { if (amount > balance) return false; balance -= amount; return true }'],
          solution: `class BankAccount(val owner: String) {
    var balance = 0
        private set

    fun deposit(amount: Int) {
        require(amount > 0) { "Số tiền phải dương" }
        balance += amount
    }

    fun withdraw(amount: Int): Boolean {
        if (amount <= 0 || amount > balance) return false
        balance -= amount
        return true
    }
}
`,
        },
        {
          id: 'c04-l01-e3', level: 2, extra: true, title: 'Bộ điều nhiệt có giới hạn',
          prompt: 'Viết `class Thermostat(val min: Int, val max: Int)` có thuộc tính `temperature` bắt đầu bằng `min`, chỉ đọc từ bên ngoài (`private set`). Hàm `up(step: Int = 1)` tăng nhiệt độ và `down(step: Int = 1)` giảm nhiệt độ, nhưng luôn giữ trong khoảng min..max (vượt thì dừng ở biên).',
          starter: `class Thermostat(val min: Int, val max: Int) {
    var temperature = min
}
`,
          tests: [
            { name: 'tăng bình thường', expr: 'Thermostat(16, 30).apply { up(); up(3) }.temperature', expect: '20' },
            { name: 'không vượt max', expr: 'Thermostat(16, 30).apply { up(100) }.temperature', expect: '30' },
            { name: 'không dưới min', expr: 'Thermostat(16, 30).apply { up(5); down(20) }.temperature', expect: '16' },
          ],
          hints: ['Viết var temperature = min, dòng ngay dưới thụt vào viết private set.','fun up(step: Int = 1) { temperature = minOf(max, temperature + step) }', 'fun down(step: Int = 1) { temperature = maxOf(min, temperature - step) }'],
          solution: `class Thermostat(val min: Int, val max: Int) {
    var temperature = min
        private set

    fun up(step: Int = 1) {
        temperature = minOf(max, temperature + step)
    }

    fun down(step: Int = 1) {
        temperature = maxOf(min, temperature - step)
    }
}
`,
        },
        {
          id: 'c04-l01-e4', level: 2, extra: true, title: 'Hình chữ nhật với getter tự tính',
          prompt: 'Viết `class Rect(val width: Int, val height: Int)` có thuộc tính tự tính (custom getter) `area`, `perimeter` và `isSquare`. Trong `init`, nếu cạnh âm thì đổi về 0: khai báo thêm `val w` và `val h` là cạnh đã sửa, các thuộc tính tính theo `w`, `h`.',
          starter: `class Rect(val width: Int, val height: Int) {
    val area: Int = 0
}
`,
          tests: [
            { name: 'diện tích', expr: 'Rect(3, 4).area', expect: '12' },
            { name: 'chu vi', expr: 'Rect(3, 4).perimeter', expect: '14' },
            { name: 'hình vuông', expr: 'Rect(5, 5).isSquare', expect: 'true' },
            { name: 'cạnh âm', expr: 'Rect(-2, 6).area', expect: '0' },
          ],
          hints: ['val w: Int và val h: Int khai báo trong thân class, gán trong init { w = if (width < 0) 0 else width; … }', 'val area: Int get() = w * h', 'val isSquare: Boolean get() = w == h'],
          solution: `class Rect(val width: Int, val height: Int) {
    val w: Int
    val h: Int

    init {
        w = if (width < 0) 0 else width
        h = if (height < 0) 0 else height
    }

    val area: Int get() = w * h
    val perimeter: Int get() = 2 * (w + h)
    val isSquare: Boolean get() = w == h
}
`,
        },
      ],
      quiz: [
        { q: '`class User(name: String)` (không có val) thì `User("A").name` thế nào?', options: ['Lỗi biên dịch: name chỉ là tham số constructor', 'Trả về "A"', 'Trả về null', 'Lỗi khi chạy'], answer: 0, explain: 'Phải viết val name hoặc var name thì mới thành thuộc tính.' },
        { q: 'Tạo đối tượng trong Kotlin viết thế nào?', options: ['User("A")', 'new User("A")', 'User.new("A")', 'create User("A")'], answer: 0, explain: 'Kotlin không có từ khóa new.' },
        { q: '`var count = 0` kèm `private set` nghĩa là gì?', options: ['Ngoài class đọc được nhưng không gán được', 'Không ai đọc được', 'Chỉ gán được từ ngoài', 'count thành hằng số'], answer: 0, explain: 'Hay dùng để bảo vệ state, ví dụ trong ViewModel.' },
      ],
    },

    // ---------------------------------------------------------------- 4.2
    {
      id: 'c04-l02',
      title: 'data class: equals, copy, destructuring',
      minutes: 20,
      prereq: ['c04-l01'],
      concepts: ['data-class', 'equals-by-value', 'copy', 'destructuring', 'toString'],
      goals: [
        'Dùng data class cho dữ liệu: tự có equals, hashCode, toString, copy',
        'Tạo bản sửa đổi bằng copy() thay vì sửa trực tiếp (dữ liệu bất biến)',
        'Tách thuộc tính bằng val (a, b) = …',
      ],
      sections: [
        {
          type: 'compare',
          ts: `type Todo = { id: number; title: string; done: boolean };
const t = { id: 1, title: "Học", done: false };
const t2 = { ...t, done: true };     // spread để tạo bản mới
t === { ...t };                      // false (so sánh tham chiếu)`,
          kt: `data class Todo(val id: Int, val title: String, val done: Boolean = false)
val t = Todo(1, "Học")
val t2 = t.copy(done = true)        // copy thay cho spread
t == Todo(1, "Học")                 // true (so sánh theo giá trị)`,
          note: '`data class` tự sinh `equals` theo **giá trị** các thuộc tính trong constructor, `toString` dễ đọc, và `copy`. Trong Android, state của màn hình thường là data class với `val`, mỗi lần đổi thì `copy(…)` ra bản mới. Compose và StateFlow nhờ vậy biết được state đã đổi.',
        },
        {
          type: 'example',
          title: 'toString, copy, destructuring',
          code: `data class Product(val name: String, val price: Int, val qty: Int = 1)

fun main() {
    val p = Product("Trà", 15_000)
    println(p)                                   // Product(name=Trà, price=15000, qty=1)
    val more = p.copy(qty = 3)
    println(more.qty)                            // 3
    println(p == Product("Trà", 15_000))         // true
    val (name, price) = more
    println("$name: \${price * more.qty}")      // Trà: 45000
    val cart = listOf(p, more, Product("Cà phê", 29_000))
    println(cart.sumOf { it.price * it.qty })    // 89000
}`,
          output: 'Product(name=Trà, price=15000, qty=1)\n3\ntrue\nTrà: 45000\n89000',
        },
      ],
      exercises: [
        {
          id: 'c04-l02-e1', level: 1, title: 'Đánh dấu hoàn thành',
          prompt: 'Cho `data class Todo(val id: Int, val title: String, val done: Boolean = false)`. Viết `toggle(todos: List<Todo>, id: Int): List<Todo>` trả về danh sách mới, việc có id đó đảo trạng thái done (dùng `copy`), các việc khác giữ nguyên.',
          starter: `data class Todo(val id: Int, val title: String, val done: Boolean = false)

fun toggle(todos: List<Todo>, id: Int): List<Todo> = todos
`,
          tests: [
            { name: 'đảo một việc', expr: 'toggle(listOf(Todo(1, "Học"), Todo(2, "Ngủ")), 2)', expect: 'listOf(Todo(1, "Học"), Todo(2, "Ngủ", true))' },
            { name: 'đảo lại', expr: 'toggle(listOf(Todo(1, "Học", true)), 1)', expect: 'listOf(Todo(1, "Học", false))' },
            { name: 'id không có', expr: 'toggle(listOf(Todo(1, "Học")), 9)', expect: 'listOf(Todo(1, "Học"))' },
          ],
          hints: ['todos.map { … }', 'if (it.id == id) it.copy(done = !it.done) else it', 'fun toggle(todos: List<Todo>, id: Int) = todos.map { if (it.id == id) it.copy(done = !it.done) else it }'],
          solution: `data class Todo(val id: Int, val title: String, val done: Boolean = false)

fun toggle(todos: List<Todo>, id: Int): List<Todo> =
    todos.map { if (it.id == id) it.copy(done = !it.done) else it }
`,
        },
        {
          id: 'c04-l02-e2', level: 2, title: 'Giỏ hàng gộp món trùng',
          prompt: 'Cho `data class Item(val name: String, val price: Int, val qty: Int)`. Viết `addItem(cart: List<Item>, item: Item): List<Item>`: nếu đã có món cùng tên thì cộng dồn qty vào món đó (giữ vị trí), không thì thêm vào cuối.',
          starter: `data class Item(val name: String, val price: Int, val qty: Int)

fun addItem(cart: List<Item>, item: Item): List<Item> = cart
`,
          tests: [
            { name: 'món mới', expr: 'addItem(listOf(Item("Trà", 15000, 1)), Item("Bánh", 20000, 2))', expect: 'listOf(Item("Trà", 15000, 1), Item("Bánh", 20000, 2))' },
            { name: 'cộng dồn', expr: 'addItem(listOf(Item("Trà", 15000, 1), Item("Bánh", 20000, 2)), Item("Trà", 15000, 3))', expect: 'listOf(Item("Trà", 15000, 4), Item("Bánh", 20000, 2))' },
          ],
          hints: ['Kiểm có chưa: cart.any { it.name == item.name }', 'Có rồi: cart.map { if (it.name == item.name) it.copy(qty = it.qty + item.qty) else it }', 'Chưa có: cart + item (cộng danh sách với phần tử tạo danh sách mới)'],
          solution: `data class Item(val name: String, val price: Int, val qty: Int)

fun addItem(cart: List<Item>, item: Item): List<Item> =
    if (cart.any { it.name == item.name })
        cart.map { if (it.name == item.name) it.copy(qty = it.qty + item.qty) else it }
    else cart + item
`,
        },
        {
          id: 'c04-l02-e3', level: 2, extra: true, title: 'Cập nhật hồ sơ bằng copy',
          prompt: 'Có `data class User(val name: String, val email: String, val age: Int)`. Viết `birthday(u: User): User` trả bản mới tăng tuổi 1, và `changeEmail(u: User, email: String): User` trả bản mới với email đã `trim().lowercase()`. Đối tượng gốc không được đổi (data class bất biến).',
          starter: `data class User(val name: String, val email: String, val age: Int)

fun birthday(u: User): User = u

fun changeEmail(u: User, email: String): User = u
`,
          tests: [
            { name: 'tăng tuổi', expr: 'birthday(User("Lan", "lan@a.vn", 21))', expect: 'User("Lan", "lan@a.vn", 22)' },
            { name: 'đổi email', expr: 'changeEmail(User("An", "an@a.vn", 20), "  AN@New.VN ")', expect: 'User("An", "an@new.vn", 20)' },
            { name: 'gốc không đổi', expr: 'run { val u = User("Minh", "m@a.vn", 30); birthday(u); u.age }', expect: '30' },
          ],
          hints: ['copy chỉ thay các trường được nêu tên, giữ nguyên trường khác.', 'birthday: u.copy(age = u.age + 1)', 'changeEmail: u.copy(email = email.trim().lowercase())'],
          solution: `data class User(val name: String, val email: String, val age: Int)

fun birthday(u: User): User = u.copy(age = u.age + 1)

fun changeEmail(u: User, email: String): User = u.copy(email = email.trim().lowercase())
`,
        },
        {
          id: 'c04-l02-e4', level: 3, extra: true, title: 'Gộp danh bạ trùng',
          prompt: 'Có `data class Contact(val name: String, val phone: String)`. Viết `mergeContacts(a: List<Contact>, b: List<Contact>): List<Contact>` gộp hai danh bạ, bỏ liên hệ trùng (data class so sánh bằng **giá trị**), giữ thứ tự xuất hiện đầu tiên. Thêm `phonesOf(list: List<Contact>, name: String): List<String>` dùng destructuring `for ((n, p) in list)`.',
          starter: `data class Contact(val name: String, val phone: String)

fun mergeContacts(a: List<Contact>, b: List<Contact>): List<Contact> = a + b

fun phonesOf(list: List<Contact>, name: String): List<String> = emptyList()
`,
          tests: [
            { name: 'bỏ trùng', expr: 'mergeContacts(listOf(Contact("Lan", "090"), Contact("An", "091")), listOf(Contact("Lan", "090"), Contact("Lan", "099")))', expect: 'listOf(Contact("Lan", "090"), Contact("An", "091"), Contact("Lan", "099"))' },
            { name: 'số của Lan', expr: 'phonesOf(listOf(Contact("Lan", "090"), Contact("An", "091"), Contact("Lan", "099")), "Lan")', expect: 'listOf("090", "099")' },
          ],
          hints: ['(a + b).distinct() bỏ phần tử trùng nhờ equals của data class.', 'distinct giữ phần tử xuất hiện đầu tiên.', 'phonesOf: val out = mutableListOf<String>(); for ((n, p) in list) if (n == name) out.add(p); return out'],
          solution: `data class Contact(val name: String, val phone: String)

fun mergeContacts(a: List<Contact>, b: List<Contact>): List<Contact> = (a + b).distinct()

fun phonesOf(list: List<Contact>, name: String): List<String> {
    val out = mutableListOf<String>()
    for ((n, p) in list) if (n == name) out.add(p)
    return out
}
`,
        },
      ],
      quiz: [
        { q: '`data class P(val x: Int)` thì `P(1) == P(1)` là gì?', options: ['true', 'false', 'Lỗi biên dịch', 'Tùy bộ nhớ'], answer: 0, explain: 'data class so sánh theo giá trị thuộc tính.' },
        { q: 'Cách tạo bản sao đổi một thuộc tính của data class?', options: ['copy(tên = giá trị mới)', 'clone()', '{ ...obj, tên: giá trị }', 'new obj(tên = …)'], answer: 0, explain: 'copy tạo đối tượng mới, các thuộc tính khác giữ nguyên.' },
        { q: 'Thuộc tính nào được dùng trong equals/toString/copy của data class?', options: ['Chỉ các thuộc tính khai báo trong constructor chính', 'Mọi thuộc tính kể cả trong thân class', 'Chỉ thuộc tính var', 'Chỉ thuộc tính public'], answer: 0, explain: 'Thuộc tính khai báo trong thân class không tham gia equals.' },
      ],
    },

    // ---------------------------------------------------------------- 4.3
    {
      id: 'c04-l03',
      title: 'Kế thừa: open, override, abstract',
      minutes: 20,
      prereq: ['c04-l02'],
      concepts: ['open', 'override', 'abstract', 'super', 'polymorphism'],
      goals: [
        'Biết class Kotlin mặc định không kế thừa được (final), phải ghi open',
        'Ghi đè hàm bằng override, gọi bản gốc bằng super',
        'Dùng abstract class khi lớp cha chưa đủ để tạo đối tượng',
      ],
      sections: [
        {
          type: 'compare',
          ts: `class Animal {
  speak() { return "..."; }
}
class Dog extends Animal {
  speak() { return "Gâu"; }
}`,
          kt: `open class Animal {
    open fun speak() = "..."
}
class Dog : Animal() {
    override fun speak() = "Gâu"
}`,
          note: 'Khác TypeScript: class và hàm trong Kotlin **mặc định đóng** (final). Muốn cho kế thừa phải ghi `open`; ghi đè phải có `override`. Kế thừa viết `: LớpCha(tham số constructor)`.',
        },
        {
          type: 'example',
          title: 'abstract class và đa hình',
          code: `abstract class Shape(val name: String) {
    abstract fun area(): Double
    fun describe() = "$name có diện tích \${Math.round(area() * 10) / 10.0}"
}
class Square(val side: Double) : Shape("Hình vuông") {
    override fun area() = side * side
}
class Triangle(val base: Double, val h: Double) : Shape("Tam giác") {
    override fun area() = base * h / 2
}

fun main() {
    val shapes: List<Shape> = listOf(Square(3.0), Triangle(4.0, 2.5))
    for (s in shapes) println(s.describe())
    println(shapes.sumOf { it.area() })   // 14.0
}`,
          output: 'Hình vuông có diện tích 9.0\nTam giác có diện tích 5.0\n14.0',
        },
      ],
      exercises: [
        {
          id: 'c04-l03-e1', level: 2, title: 'Nhân viên và quản lý',
          prompt: 'Viết `open class Employee(val name: String, val baseSalary: Int)` với `open fun salary(): Int = baseSalary`. Viết `class Manager(name: String, baseSalary: Int, val teamSize: Int) : Employee(…)` ghi đè `salary()` = lương gốc + 1_000_000 × teamSize. Viết `totalPayroll(staff: List<Employee>): Int`.',
          starter: `open class Employee(val name: String, val baseSalary: Int)

fun totalPayroll(staff: List<Employee>): Int = 0
`,
          tests: [
            { name: 'nhân viên', expr: 'Employee("Lan", 10_000_000).salary()', expect: '10000000' },
            { name: 'quản lý', expr: 'Manager("An", 20_000_000, 3).salary()', expect: '23000000' },
            { name: 'tổng lương', expr: 'totalPayroll(listOf(Employee("Lan", 10_000_000), Manager("An", 20_000_000, 3)))', expect: '33000000' },
          ],
          hints: ['Trong Employee: open fun salary(): Int = baseSalary', 'class Manager(name: String, baseSalary: Int, val teamSize: Int) : Employee(name, baseSalary) { override fun salary() = super.salary() + 1_000_000 * teamSize }', 'totalPayroll = staff.sumOf { it.salary() }'],
          solution: `open class Employee(val name: String, val baseSalary: Int) {
    open fun salary(): Int = baseSalary
}

class Manager(name: String, baseSalary: Int, val teamSize: Int) : Employee(name, baseSalary) {
    override fun salary(): Int = super.salary() + 1_000_000 * teamSize
}

fun totalPayroll(staff: List<Employee>): Int = staff.sumOf { it.salary() }
`,
        },
        {
          id: 'c04-l03-e2', level: 2, title: 'Phương tiện',
          prompt: 'Viết `abstract class Vehicle(val name: String)` có `abstract fun wheels(): Int` và `fun info() = "<name>: <số bánh> bánh"`. Viết `class Bike(name: String) : Vehicle(name)` (2 bánh) và `class Car(name: String) : Vehicle(name)` (4 bánh).',
          starter: `abstract class Vehicle(val name: String)
`,
          tests: [
            { name: 'xe đạp', expr: 'Bike("Martin").info()', expect: '"Martin: 2 bánh"' },
            { name: 'ô tô', expr: 'Car("VinFast").info()', expect: '"VinFast: 4 bánh"' },
            { name: 'danh sách', expr: 'listOf<Vehicle>(Bike("a"), Car("b")).sumOf { it.wheels() }', expect: '6' },
          ],
          hints: ['Trong Vehicle: abstract fun wheels(): Int', 'fun info() = "$name: ${wheels()} bánh"', 'class Bike(name: String) : Vehicle(name) { override fun wheels() = 2 }'],
          solution: `abstract class Vehicle(val name: String) {
    abstract fun wheels(): Int
    fun info() = "$name: \${wheels()} bánh"
}

class Bike(name: String) : Vehicle(name) {
    override fun wheels() = 2
}

class Car(name: String) : Vehicle(name) {
    override fun wheels() = 4
}
`,
        },
        {
          id: 'c04-l03-e3', level: 2, extra: true, title: 'Diện tích nhiều hình',
          prompt: 'Viết `abstract class Shape(val name: String)` có `abstract fun area(): Int` và hàm thường `describe(): String` trả `"<name>: <area>"`. Viết `class Rectangle(w: Int, h: Int) : Shape("Chữ nhật")` và `class Square(side: Int) : Shape("Vuông")`. Viết `totalArea(shapes: List<Shape>): Int`.',
          starter: `abstract class Shape(val name: String)

fun totalArea(shapes: List<Shape>): Int = 0
`,
          tests: [
            { name: 'mô tả', expr: 'Rectangle(3, 4).describe()', expect: '"Chữ nhật: 12"' },
            { name: 'hình vuông', expr: 'Square(5).describe()', expect: '"Vuông: 25"' },
            { name: 'tổng', expr: 'totalArea(listOf(Rectangle(2, 3), Square(2), Square(1)))', expect: '11' },
          ],
          hints: ['Trong Shape: abstract fun area(): Int và fun describe() = "$name: ${area()}"', 'class Rectangle(val w: Int, val h: Int) : Shape("Chữ nhật") { override fun area() = w * h }', 'totalArea = shapes.sumOf { it.area() } (gọi đa hình qua kiểu Shape)'],
          solution: `abstract class Shape(val name: String) {
    abstract fun area(): Int
    fun describe(): String = "$name: \${area()}"
}

class Rectangle(val w: Int, val h: Int) : Shape("Chữ nhật") {
    override fun area(): Int = w * h
}

class Square(val side: Int) : Shape("Vuông") {
    override fun area(): Int = side * side
}

fun totalArea(shapes: List<Shape>): Int = shapes.sumOf { it.area() }
`,
        },
      ],
      quiz: [
        { q: '`class A` rồi `class B : A()` thì sao?', options: ['Lỗi biên dịch: A chưa open', 'Chạy bình thường', 'B tự thành abstract', 'Lỗi khi chạy'], answer: 0, explain: 'Class mặc định final; cần open class A.' },
        { q: 'Có tạo được đối tượng từ abstract class không?', options: ['Không, chỉ tạo từ lớp con đã ghi đè đủ hàm abstract', 'Có, như class thường', 'Có nếu không có tham số', 'Chỉ trong main'], answer: 0, explain: 'abstract class chưa hoàn chỉnh nên không tạo trực tiếp.' },
        { q: 'Từ khóa gọi bản gốc của hàm lớp cha?', options: ['super', 'this', 'parent', 'base'], answer: 0, explain: 'super.salary() gọi bản của lớp cha.' },
      ],
    },

    // ---------------------------------------------------------------- 4.4
    {
      id: 'c04-l04',
      title: 'interface và đa hình',
      minutes: 20,
      prereq: ['c04-l03'],
      concepts: ['interface', 'default-method', 'multiple-interfaces', 'is-check'],
      goals: [
        'Định nghĩa interface có hàm abstract và hàm có sẵn thân',
        'Một class hiện thực nhiều interface',
        'Viết code làm việc với interface thay vì class cụ thể (để dễ thay thế, dễ test)',
      ],
      sections: [
        {
          type: 'compare',
          ts: `interface Notifier { send(msg: string): string; }
class EmailNotifier implements Notifier {
  send(msg: string) { return "Email: " + msg; }
}`,
          kt: `interface Notifier {
    fun send(msg: String): String
    fun sendAll(msgs: List<String>) = msgs.map { send(it) }  // có sẵn thân
}
class EmailNotifier : Notifier {
    override fun send(msg: String) = "Email: $msg"
}`,
          note: 'Interface của Kotlin có thể có hàm kèm thân sẵn (như ví dụ `sendAll`). Class hiện thực nhiều interface bằng dấu phẩy: `class A : X, Y`. Trong Android, `Repository` thường là interface để ViewModel không phụ thuộc vào cách lấy dữ liệu (API hay DB), và khi test thì thay bằng bản giả.',
        },
        {
          type: 'example',
          title: 'Thay bản thật bằng bản giả',
          code: `interface WeatherSource {
    fun temperature(city: String): Int?
}
class FakeWeather : WeatherSource {
    override fun temperature(city: String) = if (city == "Huế") 26 else null
}
class WeatherService(private val source: WeatherSource) {
    fun report(city: String): String {
        val t = source.temperature(city) ?: return "Không có dữ liệu $city"
        return "$city: $t°C"
    }
}

fun main() {
    val service = WeatherService(FakeWeather())
    println(service.report("Huế"))
    println(service.report("Sa Pa"))
}`,
          output: 'Huế: 26°C\nKhông có dữ liệu Sa Pa',
        },
      ],
      exercises: [
        {
          id: 'c04-l04-e1', level: 2, title: 'Phương thức thanh toán',
          prompt: 'Viết `interface Payment { fun fee(amount: Int): Int; fun total(amount: Int) = amount + fee(amount) }`. Hiện thực `class Cash : Payment` (phí 0), `class Card : Payment` (phí 2% làm tròn xuống), `class EWallet(val promo: Boolean) : Payment` (phí 1_000, có promo thì 0).',
          starter: `interface Payment {
    fun fee(amount: Int): Int
}
`,
          tests: [
            { name: 'tiền mặt', expr: 'Cash().total(100_000)', expect: '100000' },
            { name: 'thẻ', expr: 'Card().total(150_000)', expect: '153000' },
            { name: 'ví có khuyến mãi', expr: 'EWallet(true).total(50_000)', expect: '50000' },
            { name: 'ví thường', expr: 'EWallet(false).total(50_000)', expect: '51000' },
          ],
          hints: ['Thêm vào interface: fun total(amount: Int) = amount + fee(amount)', 'class Card : Payment { override fun fee(amount: Int) = amount * 2 / 100 }', 'class EWallet(val promo: Boolean) : Payment { override fun fee(amount: Int) = if (promo) 0 else 1_000 }'],
          solution: `interface Payment {
    fun fee(amount: Int): Int
    fun total(amount: Int): Int = amount + fee(amount)
}

class Cash : Payment {
    override fun fee(amount: Int) = 0
}

class Card : Payment {
    override fun fee(amount: Int) = amount * 2 / 100
}

class EWallet(val promo: Boolean) : Payment {
    override fun fee(amount: Int) = if (promo) 0 else 1_000
}
`,
        },
        {
          id: 'c04-l04-e2', level: 2, title: 'Kho dữ liệu giả để test',
          prompt: 'Cho `interface UserRepo { fun find(id: Int): String? }`. Viết `class MapUserRepo(private val data: Map<Int, String>) : UserRepo` và `class Greeter(private val repo: UserRepo)` có `greet(id: Int): String` → `"Chào <tên>"` hoặc `"Không tìm thấy #<id>"`.',
          starter: `interface UserRepo {
    fun find(id: Int): String?
}
`,
          tests: [
            { name: 'tìm thấy', expr: 'Greeter(MapUserRepo(mapOf(1 to "Lan"))).greet(1)', expect: '"Chào Lan"' },
            { name: 'không thấy', expr: 'Greeter(MapUserRepo(emptyMap())).greet(7)', expect: '"Không tìm thấy #7"' },
          ],
          hints: ['class MapUserRepo(private val data: Map<Int, String>) : UserRepo { override fun find(id: Int) = data[id] }', 'Trong Greeter: val name = repo.find(id) ?: return "Không tìm thấy #$id"', 'return "Chào $name"'],
          solution: `interface UserRepo {
    fun find(id: Int): String?
}

class MapUserRepo(private val data: Map<Int, String>) : UserRepo {
    override fun find(id: Int): String? = data[id]
}

class Greeter(private val repo: UserRepo) {
    fun greet(id: Int): String {
        val name = repo.find(id) ?: return "Không tìm thấy #$id"
        return "Chào $name"
    }
}
`,
        },
        {
          id: 'c04-l04-e3', level: 2, extra: true, title: 'Gửi thông báo nhiều kênh',
          prompt: 'Viết `interface Notifier { val channel: String; fun format(msg: String): String = "[$channel] $msg" }`. Viết `class EmailNotifier : Notifier` (channel `"Email"`, dùng format mặc định) và `class SmsNotifier : Notifier` (channel `"SMS"`, override `format` để cắt nội dung còn tối đa 10 ký tự). Viết `broadcast(list: List<Notifier>, msg: String): List<String>`.',
          starter: `interface Notifier

fun broadcast(list: List<Notifier>, msg: String): List<String> = emptyList()
`,
          tests: [
            { name: 'email', expr: 'EmailNotifier().format("Có bài mới")', expect: '"[Email] Có bài mới"' },
            { name: 'sms cắt ngắn', expr: 'SmsNotifier().format("Hôm nay ôn Kotlin")', expect: '"[SMS] Hôm nay ôn"' },
            { name: 'gửi tất cả', expr: 'broadcast(listOf(EmailNotifier(), SmsNotifier()), "Hi")', expect: 'listOf("[Email] Hi", "[SMS] Hi")' },
          ],
          hints: ['Interface có thể chứa hàm có thân sẵn (default method).', 'class SmsNotifier : Notifier { override val channel = "SMS"; override fun format(msg: String) = "[$channel] ${msg.take(10)}" }', 'broadcast = list.map { it.format(msg) }'],
          solution: `interface Notifier {
    val channel: String
    fun format(msg: String): String = "[$channel] $msg"
}

class EmailNotifier : Notifier {
    override val channel = "Email"
}

class SmsNotifier : Notifier {
    override val channel = "SMS"
    override fun format(msg: String): String = "[$channel] \${msg.take(10)}"
}

fun broadcast(list: List<Notifier>, msg: String): List<String> = list.map { it.format(msg) }
`,
        },
      ],
      quiz: [
        { q: 'Một class hiện thực hai interface X và Y viết thế nào?', options: ['class A : X, Y', 'class A implements X, Y', 'class A extends X, Y', 'class A : X() + Y()'], answer: 0, explain: 'Dấu phẩy; interface không có ngoặc constructor.' },
        { q: 'Interface Kotlin có hàm kèm thân được không?', options: ['Được', 'Không, chỉ khai báo', 'Chỉ khi là abstract', 'Chỉ hàm private'], answer: 0, explain: 'Hàm có thân trong interface là mặc định, class có thể ghi đè.' },
        { q: 'Vì sao ViewModel nên phụ thuộc vào interface Repository thay vì class cụ thể?', options: ['Dễ thay bản thật bằng bản giả khi test, đổi nguồn dữ liệu không phải sửa ViewModel', 'Chạy nhanh hơn', 'Bắt buộc của Kotlin', 'Để tiết kiệm bộ nhớ'], answer: 0, explain: 'Đây là ý chính của dependency inversion, hay hỏi khi phỏng vấn.' },
      ],
    },

    // ---------------------------------------------------------------- 4.5
    {
      id: 'c04-l05',
      title: 'object, companion object và const val',
      minutes: 15,
      prereq: ['c04-l04'],
      concepts: ['object-singleton', 'companion', 'const-val', 'factory'],
      goals: [
        'Tạo singleton bằng object (một đối tượng duy nhất trong cả chương trình)',
        'Dùng companion object cho hàm và hằng gắn với class (thay cho static)',
        'Viết factory function trong companion: User.fromCsv(…)',
      ],
      sections: [
        {
          type: 'compare',
          ts: `export const Config = { baseUrl: "https://api" };
class User {
  static fromCsv(line: string) { … }
  static readonly MAX_AGE = 120;
}`,
          kt: `object Config { const val BASE_URL = "https://api" }
class User(val name: String, val age: Int) {
    companion object {
        const val MAX_AGE = 120
        fun fromCsv(line: String): User? { … }
    }
}
User.fromCsv("Lan,21")     // gọi như static`,
          note: 'Kotlin không có `static`. Dùng `object` cho thứ chỉ có một (cấu hình, logger), và `companion object` cho hàm/hằng thuộc về class. `const val` là hằng lúc biên dịch, chỉ dùng cho kiểu cơ bản và String.',
        },
        {
          type: 'example',
          title: 'Bộ đếm singleton',
          code: `object Counter {
    private var n = 0
    fun next(): Int { n++; return n }
}

class Temperature private constructor(val celsius: Double) {
    companion object {
        fun ofFahrenheit(f: Double) = Temperature((f - 32) * 5 / 9)
    }
}

fun main() {
    Counter.next(); Counter.next()
    println(Counter.next())                       // 3
    println(Temperature.ofFahrenheit(212.0).celsius)  // 100.0
}`,
          output: '3\n100.0',
        },
      ],
      exercises: [
        {
          id: 'c04-l05-e1', level: 2, title: 'Đọc người dùng từ CSV',
          prompt: 'Viết `data class User(val name: String, val age: Int)` với `companion object` chứa `const val MAX_AGE = 120` và `fun fromCsv(line: String): User?` đọc dòng `"tên,tuổi"`: sai định dạng, tên rỗng hoặc tuổi ngoài 0..MAX_AGE → null.',
          starter: `data class User(val name: String, val age: Int)
`,
          tests: [
            { name: 'hợp lệ', expr: 'User.fromCsv(" Lan , 21")', expect: 'User("Lan", 21)' },
            { name: 'thiếu cột', expr: 'User.fromCsv("Lan")', expect: 'null' },
            { name: 'tuổi sai', expr: 'User.fromCsv("An,200")', expect: 'null' },
            { name: 'hằng', expr: 'User.MAX_AGE', expect: '120' },
          ],
          hints: ['val parts = line.split(","); if (parts.size != 2) return null', 'val name = parts[0].trim(); val age = parts[1].trim().toIntOrNull() ?: return null', 'if (name.isEmpty() || age !in 0..MAX_AGE) return null; return User(name, age)'],
          solution: `data class User(val name: String, val age: Int) {
    companion object {
        const val MAX_AGE = 120

        fun fromCsv(line: String): User? {
            val parts = line.split(",")
            if (parts.size != 2) return null
            val name = parts[0].trim()
            val age = parts[1].trim().toIntOrNull() ?: return null
            if (name.isEmpty() || age !in 0..MAX_AGE) return null
            return User(name, age)
        }
    }
}
`,
        },
        {
          id: 'c04-l05-e2', level: 1, title: 'Bộ sinh mã đơn hàng',
          prompt: 'Viết `object OrderIds` có hàm `next(): String` trả về `"DH001"`, `"DH002"`, … (đánh số tăng dần, 3 chữ số) và `reset()` đưa về đầu. Gợi ý: `n.toString().padStart(3, \'0\')`.',
          starter: `object OrderIds
`,
          tests: [
            { name: 'ba mã đầu', expr: 'run { OrderIds.reset(); listOf(OrderIds.next(), OrderIds.next(), OrderIds.next()) }', expect: 'listOf("DH001", "DH002", "DH003")' },
            { name: 'reset', expr: 'run { OrderIds.next(); OrderIds.reset(); OrderIds.next() }', expect: '"DH001"' },
          ],
          hints: ['private var n = 0 trong object', 'fun next(): String { n++; return "DH" + n.toString().padStart(3, \'0\') }', 'fun reset() { n = 0 }'],
          solution: `object OrderIds {
    private var n = 0
    fun next(): String {
        n++
        return "DH" + n.toString().padStart(3, '0')
    }
    fun reset() { n = 0 }
}
`,
        },
        {
          id: 'c04-l05-e3', level: 2, extra: true, title: 'Tiền tệ với constructor riêng tư',
          prompt: 'Viết `class Money private constructor(val vnd: Long)` chỉ tạo được qua `companion object`: `of(vnd: Long): Money?` trả `null` khi số âm; `parse(text: String): Money?` đọc chuỗi như `"12.500"` hoặc `"12500"` (bỏ dấu chấm, chữ sai trả `null`). Thêm `const val MAX_VND = 1_000_000_000L` trong companion và `of` trả `null` khi vượt MAX_VND.',
          starter: `class Money(val vnd: Long)
`,
          tests: [
            { name: 'of hợp lệ', expr: 'Money.of(5000)?.vnd', expect: '5000L' },
            { name: 'of âm', expr: 'Money.of(-1)', expect: 'null' },
            { name: 'quá lớn', expr: 'Money.of(Money.MAX_VND + 1)', expect: 'null' },
            { name: 'parse dấu chấm', expr: 'Money.parse("12.500")?.vnd', expect: '12500L' },
            { name: 'parse sai', expr: 'Money.parse("abc")', expect: 'null' },
          ],
          hints: ['companion object { const val MAX_VND = 1_000_000_000L; fun of(vnd: Long): Money? = … }', 'of: if (vnd < 0 || vnd > MAX_VND) null else Money(vnd) (bên trong class gọi được constructor private).', 'parse: text.replace(".", "").toLongOrNull()?.let { of(it) }'],
          solution: `class Money private constructor(val vnd: Long) {
    companion object {
        const val MAX_VND = 1_000_000_000L

        fun of(vnd: Long): Money? = if (vnd < 0 || vnd > MAX_VND) null else Money(vnd)

        fun parse(text: String): Money? = text.replace(".", "").toLongOrNull()?.let { of(it) }
    }
}
`,
        },
      ],
      quiz: [
        { q: 'Kotlin dùng gì thay cho static method của Java/TypeScript?', options: ['Hàm trong companion object (hoặc hàm cấp cao nhất)', 'static fun', '@Static', 'Không có cách nào'], answer: 0, explain: 'companion object hoặc hàm top-level trong file.' },
        { q: '`object Config { … }` tạo ra mấy đối tượng?', options: ['Đúng một (singleton)', 'Mỗi lần dùng một cái', 'Không cái nào', 'Hai'], answer: 0, explain: 'object là singleton, khởi tạo lần đầu được dùng.' },
        { q: '`const val` dùng được với kiểu nào?', options: ['Kiểu cơ bản và String', 'Mọi kiểu', 'Chỉ Int', 'List và Map'], answer: 0, explain: 'const val là hằng lúc biên dịch.' },
      ],
    },

    // ---------------------------------------------------------------- 4.6
    {
      id: 'c04-l06',
      title: 'enum class và sealed class với when đầy đủ nhánh',
      minutes: 25,
      prereq: ['c04-l05'],
      concepts: ['enum', 'enum-properties', 'sealed', 'exhaustive-when', 'ui-state'],
      goals: [
        'Dùng enum class cho tập giá trị cố định, có thuộc tính và hàm',
        'Dùng sealed class/interface mô tả các trạng thái khác dạng (Loading, Success, Error)',
        'Để when kiểm đủ nhánh, không cần else, thêm trạng thái mới thì trình biên dịch nhắc',
      ],
      sections: [
        {
          type: 'compare',
          ts: `type UiState =
  | { kind: "loading" }
  | { kind: "success"; items: string[] }
  | { kind: "error"; message: string };`,
          kt: `sealed interface UiState {
    data object Loading : UiState
    data class Success(val items: List<String>) : UiState
    data class Error(val message: String) : UiState
}`,
          note: '`sealed` giống union type có `kind` trong TypeScript: biết trước mọi trường hợp. `when (state)` với đủ các nhánh thì **không cần else**, và nếu sau này thêm trạng thái mới, mọi `when` thiếu nhánh sẽ báo lỗi biên dịch. Đây là cách viết state màn hình chuẩn trong Android.',
        },
        {
          type: 'example',
          title: 'enum có thuộc tính và when với sealed',
          code: `enum class Level(val label: String, val minScore: Int) {
    BEGINNER("Mới bắt đầu", 0), INTERMEDIATE("Trung cấp", 50), ADVANCED("Nâng cao", 80);
    companion object {
        fun of(score: Int) = entries.last { score >= it.minScore }
    }
}

sealed interface Result {
    data class Ok(val value: Int) : Result
    data class Fail(val reason: String) : Result
    data object Empty : Result
}

fun show(r: Result): String = when (r) {
    is Result.Ok -> "Kết quả: \${r.value}"
    is Result.Fail -> "Lỗi: \${r.reason}"
    Result.Empty -> "Không có gì"
}

fun main() {
    println(Level.of(85).label)        // Nâng cao
    println(Level.valueOf("BEGINNER").minScore)  // 0
    println(show(Result.Ok(42)))
    println(show(Result.Empty))
}`,
          output: 'Nâng cao\n0\nKết quả: 42\nKhông có gì',
        },
      ],
      exercises: [
        {
          id: 'c04-l06-e1', level: 1, title: 'Size đồ uống',
          prompt: 'Viết `enum class Size(val extra: Int) { S(0), M(5_000), L(10_000) }` và `fun drinkPrice(base: Int, size: Size): Int` = base + extra của size.',
          starter: `enum class Size

fun drinkPrice(base: Int, size: Size): Int = base
`,
          tests: [
            { name: 'size S', expr: 'drinkPrice(29_000, Size.S)', expect: '29000' },
            { name: 'size L', expr: 'drinkPrice(29_000, Size.L)', expect: '39000' },
            { name: 'thứ tự', expr: 'Size.entries.map { it.name }', expect: 'listOf("S", "M", "L")' },
          ],
          hints: ['enum class Size(val extra: Int) { S(0), M(5_000), L(10_000) }', 'Đọc thuộc tính: size.extra', 'fun drinkPrice(base: Int, size: Size) = base + size.extra'],
          solution: `enum class Size(val extra: Int) { S(0), M(5_000), L(10_000) }

fun drinkPrice(base: Int, size: Size): Int = base + size.extra
`,
        },
        {
          id: 'c04-l06-e2', level: 2, title: 'Trạng thái màn hình',
          prompt: 'Viết `sealed interface ScreenState` gồm `data object Loading`, `data class Content(val items: List<String>)`, `data class Error(val message: String)`. Viết `render(s: ScreenState): String` dùng `when` **không có else**: Loading → `"Đang tải…"`; Content rỗng → `"Chưa có dữ liệu"`, có dữ liệu → `"<n> mục: <nối bằng ", ">"`; Error → `"Lỗi: <message>"`.',
          starter: `sealed interface ScreenState

fun render(s: ScreenState): String = ""
`,
          tests: [
            { name: 'loading', expr: 'render(ScreenState.Loading)', expect: '"Đang tải…"' },
            { name: 'có dữ liệu', expr: 'render(ScreenState.Content(listOf("Trà", "Bánh")))', expect: '"2 mục: Trà, Bánh"' },
            { name: 'rỗng', expr: 'render(ScreenState.Content(emptyList()))', expect: '"Chưa có dữ liệu"' },
            { name: 'lỗi', expr: 'render(ScreenState.Error("mất mạng"))', expect: '"Lỗi: mất mạng"' },
          ],
          hints: ['Khai báo các trạng thái bên trong { } của sealed interface để gọi ScreenState.Loading.', 'when (s) { ScreenState.Loading -> …; is ScreenState.Content -> …; is ScreenState.Error -> … }', 'Content: if (s.items.isEmpty()) "Chưa có dữ liệu" else "${s.items.size} mục: ${s.items.joinToString(", ")}"'],
          solution: `sealed interface ScreenState {
    data object Loading : ScreenState
    data class Content(val items: List<String>) : ScreenState
    data class Error(val message: String) : ScreenState
}

fun render(s: ScreenState): String = when (s) {
    ScreenState.Loading -> "Đang tải…"
    is ScreenState.Content ->
        if (s.items.isEmpty()) "Chưa có dữ liệu" else "\${s.items.size} mục: \${s.items.joinToString(", ")}"
    is ScreenState.Error -> "Lỗi: \${s.message}"
}
`,
        },
        {
          id: 'c04-l06-e3', level: 2, extra: true, title: 'Đèn giao thông',
          prompt: 'Viết `enum class Light(val seconds: Int) { RED(30), GREEN(25), YELLOW(5) }` có hàm `next(): Light` theo vòng RED → GREEN → YELLOW → RED (dùng `when (this)`). Viết `cycleSeconds(): Int` cộng thời gian của mọi đèn bằng `Light.entries`.',
          starter: `enum class Light(val seconds: Int) { RED(30), GREEN(25), YELLOW(5) }

fun cycleSeconds(): Int = 0
`,
          tests: [
            { name: 'đỏ sang xanh', expr: 'Light.RED.next()', expect: 'Light.GREEN' },
            { name: 'vàng sang đỏ', expr: 'Light.YELLOW.next()', expect: 'Light.RED' },
            { name: 'một vòng', expr: 'cycleSeconds()', expect: '60' },
          ],
          hints: ['Có thân enum: RED(30), GREEN(25), YELLOW(5); (nhớ dấu chấm phẩy) rồi khai báo hàm.', 'fun next(): Light = when (this) { RED -> GREEN; GREEN -> YELLOW; YELLOW -> RED }', 'cycleSeconds = Light.entries.sumOf { it.seconds }'],
          solution: `enum class Light(val seconds: Int) {
    RED(30), GREEN(25), YELLOW(5);

    fun next(): Light = when (this) {
        RED -> GREEN
        GREEN -> YELLOW
        YELLOW -> RED
    }
}

fun cycleSeconds(): Int = Light.entries.sumOf { it.seconds }
`,
        },
        {
          id: 'c04-l06-e4', level: 3, extra: true, title: 'Kết quả thanh toán',
          prompt: 'Viết `sealed interface PayResult` với ba trường hợp: `data class Success(val amount: Int)`, `data class Failed(val reason: String)`, `data object Pending`. Viết `message(r: PayResult): String` bằng `when` **không có nhánh else**: Success → `"Đã trả <amount> đ"`, Failed → `"Lỗi: <reason>"`, Pending → `"Đang xử lý"`. Viết `totalPaid(results: List<PayResult>): Int` chỉ cộng các Success.',
          starter: `sealed interface PayResult

fun message(r: PayResult): String = ""
`,
          tests: [
            { name: 'thành công', expr: 'message(Success(50000))', expect: '"Đã trả 50000 đ"' },
            { name: 'thất bại', expr: 'message(Failed("hết tiền"))', expect: '"Lỗi: hết tiền"' },
            { name: 'đang chờ', expr: 'message(Pending)', expect: '"Đang xử lý"' },
            { name: 'tổng đã trả', expr: 'totalPaid(listOf(Success(10), Pending, Failed("x"), Success(5)))', expect: '15' },
          ],
          hints: ['data class Success(val amount: Int) : PayResult (tương tự Failed); data object Pending : PayResult', 'when (r) { is Success -> "Đã trả ${r.amount} đ"; is Failed -> …; Pending -> … }', 'totalPaid = results.filterIsInstance<Success>().sumOf { it.amount } hoặc sumOf { if (it is Success) it.amount else 0 }'],
          solution: `sealed interface PayResult
data class Success(val amount: Int) : PayResult
data class Failed(val reason: String) : PayResult
data object Pending : PayResult

fun message(r: PayResult): String = when (r) {
    is Success -> "Đã trả \${r.amount} đ"
    is Failed -> "Lỗi: \${r.reason}"
    Pending -> "Đang xử lý"
}

fun totalPaid(results: List<PayResult>): Int = results.sumOf { if (it is Success) it.amount else 0 }
`,
        },
      ],
      quiz: [
        { q: 'Vì sao `when` trên sealed class không cần `else`?', options: ['Trình biên dịch biết hết các lớp con, kiểm đủ nhánh', 'Vì when luôn có else ngầm', 'Vì sealed không có lớp con', 'Do Kotlin bỏ qua lỗi'], answer: 0, explain: 'Thêm lớp con mới mà quên nhánh sẽ báo lỗi biên dịch, rất an toàn.' },
        { q: 'Lấy danh sách mọi giá trị của enum `Size` (Kotlin 1.9+) bằng gì?', options: ['Size.entries', 'Size.all()', 'Size.list', 'Size.values'], answer: 0, explain: 'entries thay cho values() cũ.' },
        { q: 'Khi nào dùng sealed thay vì enum?', options: ['Khi mỗi trường hợp mang dữ liệu khác nhau (Success có items, Error có message)', 'Khi chỉ có 2 giá trị', 'Khi cần so sánh bằng ==', 'Không bao giờ'], answer: 0, explain: 'enum: các giá trị cùng dạng; sealed: các dạng khác nhau.' },
      ],
    },

    // ---------------------------------------------------------------- 4.7
    {
      id: 'c04-l07',
      title: 'Extension function và extension property',
      minutes: 15,
      prereq: ['c04-l06'],
      concepts: ['extension-function', 'extension-property', 'receiver'],
      goals: [
        'Thêm hàm cho class có sẵn (String, Int, List…) mà không sửa class đó',
        'Hiểu extension không truy cập được thành phần private',
        'Viết extension property cho các giá trị tính toán hay dùng',
      ],
      sections: [
        {
          type: 'text',
          md: 'Extension cho phép viết `"0912345678".isPhoneNumber()` như thể `String` có sẵn hàm đó. Cú pháp: `fun KiểuNhận.tênHàm(…): … { … }`; bên trong, `this` là đối tượng nhận. Thư viện chuẩn của Kotlin và Android KTX gần như toàn là extension (ví dụ `toIntOrNull`, `isNullOrBlank`).\n\nExtension chỉ là hàm tĩnh trá hình: không thêm được trạng thái vào class, không đọc được `private`.',
        },
        {
          type: 'example',
          title: 'Extension cho String và Int',
          code: `fun String.isPhoneNumber(): Boolean =
    length == 10 && startsWith("0") && all { it.isDigit() }

val Int.vnd: String
    get() = toString().reversed().chunked(3).joinToString(".").reversed() + " đ"

fun List<Int>.secondLargest(): Int? = distinct().sortedDescending().getOrNull(1)

fun main() {
    println("0912345678".isPhoneNumber())   // true
    println("12345".isPhoneNumber())        // false
    println(1250000.vnd)                    // 1.250.000 đ
    println(listOf(4, 9, 9, 7).secondLargest())  // 7
}`,
          output: 'true\nfalse\n1.250.000 đ\n7',
        },
      ],
      exercises: [
        {
          id: 'c04-l07-e1', level: 1, title: 'Viết hoa chữ đầu mỗi từ',
          prompt: 'Viết extension `fun String.titleCase(): String` viết hoa chữ cái đầu mỗi từ, phần còn lại viết thường, các từ cách nhau một dấu cách (bỏ khoảng trắng thừa).',
          starter: `fun String.titleCase(): String = this
`,
          tests: [
            { name: 'thường', expr: '"bùi lê HUY phước".titleCase()', expect: '"Bùi Lê Huy Phước"' },
            { name: 'khoảng trắng thừa', expr: '"  kotlin   cho   android ".titleCase()', expect: '"Kotlin Cho Android"' },
          ],
          hints: ['trim().split(" ").filter { it.isNotEmpty() }', '.joinToString(" ") { w -> w.lowercase().replaceFirstChar { it.uppercaseChar() } }', 'this là chuỗi gốc, có thể gọi thẳng trim()'],
          solution: `fun String.titleCase(): String = trim().split(" ")
    .filter { it.isNotEmpty() }
    .joinToString(" ") { w -> w.lowercase().replaceFirstChar { it.uppercaseChar() } }
`,
        },
        {
          id: 'c04-l07-e2', level: 2, title: 'Phút sang giờ:phút',
          prompt: 'Viết extension property `val Int.asDuration: String` đổi số phút thành `"<giờ>h<phút 2 chữ số>"`. Ví dụ `95.asDuration` → `"1h35"`, `50.asDuration` → `"0h50"`, `5.asDuration` → `"0h05"`.',
          starter: `val Int.asDuration: String
    get() = ""
`,
          tests: [
            { name: '95 phút', expr: '95.asDuration', expect: '"1h35"' },
            { name: '50 phút', expr: '50.asDuration', expect: '"0h50"' },
            { name: '5 phút', expr: '5.asDuration', expect: '"0h05"' },
          ],
          hints: ['Giờ: this / 60, phút: this % 60', 'Hai chữ số: (this % 60).toString().padStart(2, \'0\')', 'get() = "${this / 60}h${(this % 60).toString().padStart(2, \'0\')}"'],
          solution: `val Int.asDuration: String
    get() = "\${this / 60}h\${(this % 60).toString().padStart(2, '0')}"
`,
        },
        {
          id: 'c04-l07-e3', level: 2, extra: true, title: 'Định dạng tiền Việt',
          prompt: 'Viết extension `fun Long.toVnd(): String` thêm dấu chấm ngăn mỗi 3 chữ số từ phải sang và đuôi `" đ"`. Ví dụ `1250000L.toVnd()` → `"1.250.000 đ"`, `500L.toVnd()` → `"500 đ"`. Số âm giữ dấu trừ ở đầu.',
          starter: `fun Long.toVnd(): String = "$this đ"
`,
          tests: [
            { name: 'triệu', expr: '1250000L.toVnd()', expect: '"1.250.000 đ"' },
            { name: 'nhỏ', expr: '500L.toVnd()', expect: '"500 đ"' },
            { name: 'tròn nghìn', expr: '1000L.toVnd()', expect: '"1.000 đ"' },
            { name: 'âm', expr: '(-45000L).toVnd()', expect: '"-45.000 đ"' },
          ],
          hints: ['Làm với chuỗi chữ số không dấu: val digits = (if (this < 0) -this else this).toString()', 'Duyệt digits, chèn "." khi số chữ số còn lại phía sau chia hết cho 3: for ((i, c) in digits.withIndex()) { if (i > 0 && (digits.length - i) % 3 == 0) append(\'.\'); append(c) }', 'Ghép: (if (this < 0) "-" else "") + phần có dấu chấm + " đ"'],
          solution: `fun Long.toVnd(): String {
    val digits = (if (this < 0) -this else this).toString()
    val grouped = buildString {
        for ((i, c) in digits.withIndex()) {
            if (i > 0 && (digits.length - i) % 3 == 0) append('.')
            append(c)
        }
    }
    return (if (this < 0) "-" else "") + grouped + " đ"
}
`,
        },
        {
          id: 'c04-l07-e4', level: 2, extra: true, title: 'Extension property đếm từ',
          prompt: 'Viết extension property `val String.wordCount: Int` đếm số từ (tách bằng khoảng trắng, bỏ phần rỗng) và extension function `fun String.truncateWords(n: Int): String` giữ n từ đầu, thêm `"…"` nếu bị cắt bớt.',
          starter: `val String.wordCount: Int get() = 0

fun String.truncateWords(n: Int): String = this
`,
          tests: [
            { name: 'đếm từ', expr: '"  học   Kotlin mỗi ngày ".wordCount', expect: '4' },
            { name: 'rỗng', expr: '"   ".wordCount', expect: '0' },
            { name: 'cắt bớt', expr: '"một hai ba bốn".truncateWords(2)', expect: '"một hai…"' },
            { name: 'không cần cắt', expr: '"một hai".truncateWords(5)', expect: '"một hai"' },
          ],
          hints: ['Bên trong extension, this là chuỗi đang xét: this.split(" ").filter { it.isNotEmpty() }', 'val String.wordCount: Int get() = split(" ").count { it.isNotEmpty() }', 'truncateWords: val words = split(" ").filter { it.isNotEmpty() }; if (words.size <= n) words.joinToString(" ") else words.take(n).joinToString(" ") + "…"'],
          solution: `val String.wordCount: Int get() = split(" ").count { it.isNotEmpty() }

fun String.truncateWords(n: Int): String {
    val words = split(" ").filter { it.isNotEmpty() }
    return if (words.size <= n) words.joinToString(" ") else words.take(n).joinToString(" ") + "…"
}
`,
        },
      ],
      quiz: [
        { q: 'Trong `fun String.shout() = uppercase() + "!"`, `uppercase()` được gọi trên gì?', options: ['Chính chuỗi nhận (this)', 'Một chuỗi rỗng', 'Tham số đầu tiên', 'Lỗi biên dịch'], answer: 0, explain: 'Trong extension, this là đối tượng nhận; có thể bỏ this.' },
        { q: 'Extension function có đọc được thuộc tính private của class không?', options: ['Không', 'Có', 'Chỉ khi cùng file', 'Chỉ với data class'], answer: 0, explain: 'Extension đứng ngoài class, chỉ thấy phần public/internal.' },
      ],
    },

    // ---------------------------------------------------------------- 4.8
    {
      id: 'c04-l08',
      title: 'Phạm vi truy cập: private, internal, protected',
      minutes: 15,
      prereq: ['c04-l07'],
      concepts: ['visibility', 'private', 'internal', 'protected', 'encapsulation'],
      goals: [
        'Biết 4 mức: public (mặc định), private, protected, internal',
        'Đóng gói dữ liệu: để thuộc tính private, mở hàm public có kiểm tra',
        'Hiểu mẫu _state riêng tư và state công khai chỉ đọc hay gặp trong ViewModel',
      ],
      sections: [
        {
          type: 'text',
          md: '- **public** (mặc định, không cần ghi): ai cũng thấy.\n- **private**: chỉ trong class (hoặc trong file nếu khai báo ở cấp file).\n- **protected**: trong class và lớp con.\n- **internal**: trong cùng một module (một project Gradle).\n\nMẫu rất hay gặp trong Android: giữ danh sách sửa được ở dạng `private val _items = mutableListOf<…>()` và chỉ mở ra ngoài `val items: List<…> get() = _items` (chỉ đọc). Bên ngoài không thể `add` lung tung, mọi thay đổi phải đi qua hàm có kiểm tra.',
        },
        {
          type: 'example',
          title: 'Đóng gói danh sách',
          code: `class Playlist {
    private val _songs = mutableListOf<String>()
    val songs: List<String> get() = _songs
    fun add(song: String): Boolean {
        if (song.isBlank() || song in _songs) return false
        _songs.add(song)
        return true
    }
}

fun main() {
    val p = Playlist()
    p.add("Nơi này có anh")
    p.add("Nơi này có anh")
    println(p.songs)            // [Nơi này có anh]
    // p.songs.add("x")         // lỗi biên dịch: List chỉ đọc
}`,
          output: '[Nơi này có anh]',
        },
      ],
      exercises: [
        {
          id: 'c04-l08-e1', level: 2, title: 'Giỏ hàng đóng gói',
          prompt: 'Viết `class Cart` giữ `private val _items = mutableMapOf<String, Int>()` (tên món → số lượng), mở ra `val items: Map<String, Int>` chỉ đọc. Hàm `add(name: String, qty: Int = 1)` (qty ≤ 0 thì bỏ qua), `remove(name: String)`, và thuộc tính `totalQty`.',
          starter: `class Cart
`,
          tests: [
            { name: 'thêm cộng dồn', expr: 'Cart().apply { add("Trà"); add("Trà", 2); add("Bánh") }.items', expect: 'mapOf("Trà" to 3, "Bánh" to 1)' },
            { name: 'bỏ qua số lượng âm', expr: 'Cart().apply { add("Trà", -1) }.totalQty', expect: '0' },
            { name: 'xóa', expr: 'Cart().apply { add("Trà", 2); add("Bánh"); remove("Trà") }.totalQty', expect: '1' },
          ],
          hints: ['val items: Map<String, Int> get() = _items', 'fun add(name: String, qty: Int = 1) { if (qty <= 0) return; _items[name] = (_items[name] ?: 0) + qty }', 'val totalQty: Int get() = _items.values.sum()'],
          solution: `class Cart {
    private val _items = mutableMapOf<String, Int>()
    val items: Map<String, Int> get() = _items
    val totalQty: Int get() = _items.values.sum()

    fun add(name: String, qty: Int = 1) {
        if (qty <= 0) return
        _items[name] = (_items[name] ?: 0) + qty
    }

    fun remove(name: String) {
        _items.remove(name)
    }
}
`,
        },
        {
          id: 'c04-l08-e2', level: 1, title: 'Đếm lượt thích',
          prompt: 'Viết `class LikeCounter` có `count` chỉ đọc từ ngoài (dùng `private set`), giữ tập người đã thích ở dạng `private`. `fun like(user: String): Boolean`: mỗi người chỉ thích một lần (đã thích thì trả `false`). `fun likedBy(user: String): Boolean`.',
          starter: `class LikeCounter
`,
          tests: [
            { name: 'mỗi người một lần', expr: 'LikeCounter().apply { like("lan"); like("an"); like("lan") }.count', expect: '2' },
            { name: 'thích lại', expr: 'LikeCounter().run { like("lan"); like("lan") }', expect: 'false' },
            { name: 'đã thích chưa', expr: 'LikeCounter().run { like("lan"); likedBy("lan") to likedBy("an") }', expect: 'true to false' },
          ],
          hints: ['var count = 0 kèm dòng private set', 'private val users = mutableSetOf<String>()', 'fun like(user: String): Boolean { if (!users.add(user)) return false; count++; return true } (add của Set trả false nếu đã có)'],
          solution: `class LikeCounter {
    var count = 0
        private set
    private val users = mutableSetOf<String>()

    fun like(user: String): Boolean {
        if (!users.add(user)) return false
        count++
        return true
    }

    fun likedBy(user: String): Boolean = user in users
}
`,
        },
        {
          id: 'c04-l08-e3', level: 3, extra: true, title: 'Lịch hẹn không trùng giờ',
          prompt: 'Viết `class Schedule` giữ danh sách lịch hẹn **riêng tư** (`private val slots = mutableListOf<Pair<Int, Int>>()`, mỗi cặp là giờ bắt đầu và giờ kết thúc, kết thúc không tính). `book(start: Int, end: Int): Boolean` chỉ thêm khi `start < end` và không chồng lên lịch đã có, trả `true` nếu thêm được. Thuộc tính `bookings: List<Pair<Int, Int>>` chỉ đọc, sắp theo giờ bắt đầu.',
          starter: `class Schedule {
    val bookings = mutableListOf<Pair<Int, Int>>()

    fun book(start: Int, end: Int): Boolean {
        bookings.add(start to end)
        return true
    }
}
`,
          tests: [
            { name: 'đặt được', expr: 'Schedule().book(9, 10)', expect: 'true' },
            { name: 'chồng giờ', expr: 'Schedule().run { book(9, 11); book(10, 12) }', expect: 'false' },
            { name: 'sát nhau vẫn được', expr: 'Schedule().run { book(9, 10); book(10, 11) }', expect: 'true' },
            { name: 'giờ sai', expr: 'Schedule().book(12, 12)', expect: 'false' },
            { name: 'danh sách sắp xếp', expr: 'Schedule().apply { book(14, 15); book(8, 9); book(8, 10) }.bookings', expect: 'listOf(8 to 9, 14 to 15)' },
          ],
          hints: ['Hai khoảng [a, b) và [c, d) chồng nhau khi a < d && c < b.', 'if (start >= end || slots.any { (s, e) -> start < e && s < end }) return false', 'val bookings: List<Pair<Int, Int>> get() = slots.sortedBy { it.first }'],
          solution: `class Schedule {
    private val slots = mutableListOf<Pair<Int, Int>>()

    val bookings: List<Pair<Int, Int>> get() = slots.sortedBy { it.first }

    fun book(start: Int, end: Int): Boolean {
        if (start >= end || slots.any { (s, e) -> start < e && s < end }) return false
        slots.add(start to end)
        return true
    }
}
`,
        },
      ],
      quiz: [
        { q: 'Không ghi gì trước `fun` thì phạm vi là gì?', options: ['public', 'private', 'internal', 'protected'], answer: 0, explain: 'Kotlin mặc định public.' },
        { q: '`protected` cho phép ai truy cập?', options: ['Class đó và lớp con', 'Mọi class cùng file', 'Cả module', 'Chỉ chính class'], answer: 0, explain: 'protected = private + lớp con.' },
        { q: 'Mục đích của mẫu `private val _items` + `val items get() = _items`?', options: ['Bên ngoài chỉ đọc, mọi thay đổi phải qua hàm của class', 'Tăng tốc độ', 'Bắt buộc với data class', 'Để copy danh sách'], answer: 0, explain: 'Đóng gói: bảo vệ dữ liệu khỏi bị sửa tùy tiện.' },
      ],
    },

    // ---------------------------------------------------------------- 4.9
    {
      id: 'c04-l09',
      title: 'Nạp chồng toán tử, infix và sắp xếp nhiều tiêu chí',
      minutes: 25,
      prereq: ['c04-l08'],
      concepts: ['operator-overloading', 'plus-times', 'comparable', 'compareTo', 'infix', 'get-set-operator', 'comparator-thenBy'],
      goals: [
        'Viết operator fun plus, times, get, contains cho class của mình',
        'Cho class so sánh được bằng Comparable/compareTo để dùng <, >, max(), sorted()',
        'Sắp xếp theo nhiều tiêu chí bằng compareBy, compareByDescending và thenBy',
      ],
      sections: [
        {
          type: 'text',
          md: 'Kotlin cho phép định nghĩa toán tử bằng hàm có từ khóa **`operator`** và tên quy ước:\n- `a + b` → `a.plus(b)`, `a - b` → `minus`, `a * b` → `times`, `-a` → `unaryMinus`\n- `a[i]` → `get(i)`, `a[i] = x` → `set(i, x)`, `x in a` → `a.contains(x)`\n- `a < b`, `a >= b` → dựa trên `a.compareTo(b)` (âm, 0, dương)\n\nTypeScript không có tính năng này. Chỉ dùng khi phép toán có nghĩa tự nhiên (tiền, vector, phân số, thời lượng). Đặt `operator fun plus` cho class `User` sẽ làm người đọc khó hiểu.',
        },
        {
          type: 'example',
          title: 'Tiền cộng được, so sánh được',
          code: `data class Money(val vnd: Long) : Comparable<Money> {
    operator fun plus(other: Money) = Money(vnd + other.vnd)
    operator fun times(n: Int) = Money(vnd * n)
    override fun compareTo(other: Money) = vnd.compareTo(other.vnd)
}

infix fun Int.percentOf(m: Money) = Money(m.vnd * this / 100)

fun main() {
    val coffee = Money(29_000)
    val cake = Money(25_000)
    val total = coffee * 2 + cake
    println(total)
    println(total > Money(80_000))
    println(10 percentOf total)
    println(listOf(cake, coffee, Money(1)).max())
}`,
          output: 'Money(vnd=83000)\ntrue\nMoney(vnd=8300)\nMoney(vnd=29000)',
        },
        {
          type: 'compare',
          ts: `players.sort((a, b) =>
  b.score - a.score || a.name.localeCompare(b.name));`,
          kt: `players.sortedWith(
    compareByDescending<Player> { it.score }.thenBy { it.name })`,
          note: '`sortedBy { }` chỉ có một khóa. Cần nhiều tiêu chí thì tạo **Comparator**: `compareBy`/`compareByDescending` cho tiêu chí đầu, `thenBy`/`thenByDescending` cho tiêu chí sau. Tiêu chí sau chỉ dùng khi tiêu chí trước bằng nhau.',
        },
        {
          type: 'tip',
          md: '**infix** cho hàm một tham số được gọi như một câu, không cần dấu chấm và ngoặc: `1 to 2` chính là `1.to(2)`. Điều kiện: là hàm thành viên hoặc extension, có **đúng một** tham số, không có giá trị mặc định, không phải vararg.',
        },
      ],
      exercises: [
        {
          id: 'c04-l09-e1', level: 1, title: 'Vector 2 chiều',
          prompt: 'Viết `data class Vec(val x: Int, val y: Int)` có các toán tử: `plus` (cộng từng thành phần), `minus`, `times(k: Int)` (nhân với một số) và `unaryMinus` (đổi dấu).',
          starter: `data class Vec(val x: Int, val y: Int)
`,
          tests: [
            { name: 'cộng', expr: 'Vec(1, 2) + Vec(3, 4)', expect: 'Vec(4, 6)' },
            { name: 'trừ', expr: 'Vec(5, 5) - Vec(1, 2)', expect: 'Vec(4, 3)' },
            { name: 'nhân số', expr: 'Vec(2, -1) * 3', expect: 'Vec(6, -3)' },
            { name: 'đổi dấu', expr: '-Vec(1, -2)', expect: 'Vec(-1, 2)' },
          ],
          hints: ['Viết các hàm trong thân data class: data class Vec(…) { … }', 'operator fun plus(o: Vec) = Vec(x + o.x, y + o.y)', 'operator fun times(k: Int) = Vec(x * k, y * k); operator fun unaryMinus() = Vec(-x, -y)'],
          solution: `data class Vec(val x: Int, val y: Int) {
    operator fun plus(o: Vec) = Vec(x + o.x, y + o.y)
    operator fun minus(o: Vec) = Vec(x - o.x, y - o.y)
    operator fun times(k: Int) = Vec(x * k, y * k)
    operator fun unaryMinus() = Vec(-x, -y)
}
`,
        },
        {
          id: 'c04-l09-e2', level: 2, title: 'Thời lượng so sánh được',
          prompt: 'Viết `data class Minutes(val value: Int) : Comparable<Minutes>` có `operator fun plus`, `compareTo` và `fun format(): String` trả dạng `"<giờ>h<phút 2 chữ số>"` (ví dụ 125 phút → `"2h05"`). Viết `longest(list: List<Minutes>): Minutes?` dùng `maxOrNull()`.',
          starter: `data class Minutes(val value: Int)

fun longest(list: List<Minutes>): Minutes? = null
`,
          tests: [
            { name: 'cộng', expr: 'Minutes(50) + Minutes(75)', expect: 'Minutes(125)' },
            { name: 'định dạng', expr: '(Minutes(50) + Minutes(75)).format()', expect: '"2h05"' },
            { name: 'so sánh', expr: 'Minutes(90) > Minutes(60)', expect: 'true' },
            { name: 'dài nhất', expr: 'longest(listOf(Minutes(30), Minutes(95), Minutes(45)))', expect: 'Minutes(95)' },
            { name: 'rỗng', expr: 'longest(emptyList())', expect: 'null' },
          ],
          hints: ['override fun compareTo(other: Minutes) = value.compareTo(other.value)', 'format: "${value / 60}h${(value % 60).toString().padStart(2, \'0\')}"', 'Có Comparable rồi thì list.maxOrNull() dùng được ngay.'],
          solution: `data class Minutes(val value: Int) : Comparable<Minutes> {
    operator fun plus(o: Minutes) = Minutes(value + o.value)
    override fun compareTo(other: Minutes) = value.compareTo(other.value)
    fun format(): String = "\${value / 60}h\${(value % 60).toString().padStart(2, '0')}"
}

fun longest(list: List<Minutes>): Minutes? = list.maxOrNull()
`,
        },
        {
          id: 'c04-l09-e3', level: 2, title: 'Bảng xếp hạng nhiều tiêu chí',
          prompt: 'Có `data class Player(val name: String, val score: Int, val seconds: Int)`. Viết `ranking(players: List<Player>): List<String>` trả tên theo thứ tự: điểm **cao** trước; bằng điểm thì ai làm **nhanh** hơn (ít giây) trước; vẫn bằng thì theo tên A → Z.',
          starter: `data class Player(val name: String, val score: Int, val seconds: Int)

fun ranking(players: List<Player>): List<String> = players.sortedByDescending { it.score }.map { it.name }
`,
          tests: [
            { name: 'ba tiêu chí', expr: 'ranking(listOf(Player("Minh", 8, 50), Player("An", 9, 70), Player("Lan", 8, 40), Player("Bảo", 8, 40)))', expect: 'listOf("An", "Bảo", "Lan", "Minh")' },
            { name: 'một người', expr: 'ranking(listOf(Player("X", 1, 1)))', expect: 'listOf("X")' },
          ],
          hints: ['Tạo Comparator: compareByDescending<Player> { it.score }', 'Nối thêm .thenBy { it.seconds }.thenBy { it.name }', 'players.sortedWith(comparator).map { it.name }'],
          solution: `data class Player(val name: String, val score: Int, val seconds: Int)

fun ranking(players: List<Player>): List<String> =
    players.sortedWith(compareByDescending<Player> { it.score }.thenBy { it.seconds }.thenBy { it.name })
        .map { it.name }
`,
        },
        {
          id: 'c04-l09-e4', level: 2, extra: true, title: 'Bàn cờ với toán tử [ ] và in',
          prompt: 'Viết `class Board(val size: Int)` lưu ô cờ trong `private val cells = Array(size) { CharArray(size) { \'.\' } }`. Thêm `operator fun get(r: Int, c: Int): Char`, `operator fun set(r: Int, c: Int, v: Char)` và `operator fun contains(pos: Pair<Int, Int>): Boolean` (vị trí nằm trong bàn). Thêm `fun render(): String` nối các hàng bằng `"\\n"`.',
          starter: `class Board(val size: Int)
`,
          tests: [
            { name: 'đặt và đọc ô', expr: 'Board(3).apply { this[1, 2] = \'X\' }[1, 2]', expect: "'X'" },
            { name: 'trong bàn', expr: '(2 to 0) in Board(3)', expect: 'true' },
            { name: 'ngoài bàn', expr: '(3 to 0) in Board(3)', expect: 'false' },
            { name: 'vẽ bàn', expr: 'Board(2).apply { this[0, 0] = \'O\' }.render()', expect: '"O.\\n.."' },
          ],
          hints: ['operator fun get(r: Int, c: Int) = cells[r][c]', 'operator fun contains(pos: Pair<Int, Int>) = pos.first in 0 until size && pos.second in 0 until size', 'render = cells.joinToString("\\n") { String(it) } (String(charArray) tạo chuỗi từ mảng ký tự)'],
          solution: `class Board(val size: Int) {
    private val cells = Array(size) { CharArray(size) { '.' } }

    operator fun get(r: Int, c: Int): Char = cells[r][c]

    operator fun set(r: Int, c: Int, v: Char) {
        cells[r][c] = v
    }

    operator fun contains(pos: Pair<Int, Int>): Boolean =
        pos.first in 0 until size && pos.second in 0 until size

    fun render(): String = cells.joinToString("\\n") { String(it) }
}
`,
        },
        {
          id: 'c04-l09-e5', level: 3, extra: true, title: 'Phân số tối giản',
          prompt: 'Viết `data class Fraction(val num: Int, val den: Int) : Comparable<Fraction>` và hàm tạo `frac(n: Int, d: Int): Fraction` luôn trả phân số **tối giản**, mẫu dương (`frac(2, -4)` → `Fraction(-1, 2)`). Thêm `operator fun plus`, `operator fun times` (kết quả cũng tối giản qua `frac`) và `compareTo` (so sánh bằng nhân chéo, dùng Long để khỏi tràn số).',
          starter: `data class Fraction(val num: Int, val den: Int)

fun frac(n: Int, d: Int): Fraction = Fraction(n, d)
`,
          tests: [
            { name: 'tối giản', expr: 'frac(6, 8)', expect: 'Fraction(3, 4)' },
            { name: 'mẫu âm', expr: 'frac(2, -4)', expect: 'Fraction(-1, 2)' },
            { name: 'cộng', expr: 'frac(1, 2) + frac(1, 3)', expect: 'Fraction(5, 6)' },
            { name: 'nhân', expr: 'frac(2, 3) * frac(3, 4)', expect: 'Fraction(1, 2)' },
            { name: 'so sánh', expr: 'frac(1, 3) < frac(1, 2)', expect: 'true' },
          ],
          hints: ['Viết fun gcd(a: Int, b: Int): Int = if (b == 0) a else gcd(b, a % b) và dùng giá trị tuyệt đối khi gọi.', 'frac: val g = gcd(abs(n), abs(d)); val s = if (d < 0) -1 else 1; return Fraction(s * n / g, s * d / g) (cần import kotlin.math.abs)', 'compareTo: (num.toLong() * other.den).compareTo(other.num.toLong() * den)'],
          solution: `import kotlin.math.abs

fun gcd(a: Int, b: Int): Int = if (b == 0) a else gcd(b, a % b)

fun frac(n: Int, d: Int): Fraction {
    val g = gcd(abs(n), abs(d)).let { if (it == 0) 1 else it }
    val s = if (d < 0) -1 else 1
    return Fraction(s * n / g, s * d / g)
}

data class Fraction(val num: Int, val den: Int) : Comparable<Fraction> {
    operator fun plus(o: Fraction) = frac(num * o.den + o.num * den, den * o.den)
    operator fun times(o: Fraction) = frac(num * o.num, den * o.den)
    override fun compareTo(other: Fraction) = (num.toLong() * other.den).compareTo(other.num.toLong() * den)
}
`,
        },
      ],
      quiz: [
        { q: 'Muốn viết được `a + b` với `a`, `b` thuộc class của mình, cần khai báo gì?', options: ['operator fun plus(other: …)', 'fun add(other: …)', 'infix fun plus(other: …)', 'override fun plus(other: …)'], answer: 0, explain: 'Toán tử + gọi hàm tên plus có từ khóa operator.' },
        { q: 'Biểu thức `a < b` với a, b là `Comparable` sẽ gọi hàm nào?', options: ['a.compareTo(b)', 'a.equals(b)', 'a.less(b)', 'a.hashCode()'], answer: 0, explain: 'a < b được dịch thành a.compareTo(b) < 0.' },
        { q: 'Hàm nào khai báo `infix` được?', options: ['Hàm thành viên hoặc extension có đúng một tham số', 'Mọi hàm top-level', 'Hàm có hai tham số trở lên', 'Chỉ hàm trong companion object'], answer: 0, explain: 'infix cần đúng một tham số, không mặc định, không vararg.' },
        { q: '`compareByDescending<P> { it.score }.thenBy { it.name }` sắp xếp thế nào?', options: ['Điểm giảm dần; bằng điểm thì tên A → Z', 'Tên A → Z rồi mới tới điểm', 'Điểm tăng dần; bằng điểm thì tên Z → A', 'Chỉ theo điểm'], answer: 0, explain: 'thenBy chỉ áp dụng khi tiêu chí trước bằng nhau.' },
      ],
    },
  ],

  project: {
    id: 'c04-project',
    title: 'Project chương 4: Ví điện tử mini',
    prompt: 'Viết `class Wallet(val owner: String)` mô phỏng ví điện tử:\n- `balance` chỉ đọc từ ngoài, bắt đầu 0.\n- `fun topUp(amount: Int): TxResult`, `fun pay(merchant: String, amount: Int): TxResult`.\n- `sealed interface TxResult` gồm `data class Success(val balance: Int)` và `data class Failed(val reason: String)`.\n- Lý do lỗi: số tiền ≤ 0 → `"Số tiền không hợp lệ"`; thanh toán quá số dư → `"Không đủ số dư"`.\n- Mọi giao dịch thành công được ghi vào `history: List<String>` (chỉ đọc) dạng `"+<số tiền>"` khi nạp, `"-<số tiền> <merchant>"` khi trả.\n- Hàm `fun statement(): String` = các dòng history nối bằng `"\\n"`, rồi dòng cuối `"Số dư: <balance>"`.',
    starter: `class Wallet(val owner: String)
`,
    tests: [
      { name: 'nạp tiền', expr: 'Wallet("Lan").topUp(100_000)', expect: 'TxResult.Success(100000)' },
      { name: 'không đủ tiền', expr: 'Wallet("Lan").run { topUp(50_000); pay("Highlands", 80_000) }', expect: 'TxResult.Failed("Không đủ số dư")' },
      { name: 'số tiền sai', expr: 'Wallet("Lan").topUp(0)', expect: 'TxResult.Failed("Số tiền không hợp lệ")' },
      { name: 'lịch sử', expr: 'Wallet("Lan").apply { topUp(100_000); pay("Grab", 30_000); pay("Shopee", 999_999) }.history', expect: 'listOf("+100000", "-30000 Grab")' },
      { name: 'sao kê', expr: 'Wallet("An").apply { topUp(50_000); pay("Circle K", 12_000) }.statement()', expect: '"+50000\\n-12000 Circle K\\nSố dư: 38000"' },
    ],
    hints: [
      'Khai báo sealed interface TxResult { data class Success(val balance: Int) : TxResult; data class Failed(val reason: String) : TxResult } ở ngoài class.',
      'Trong Wallet: var balance = 0 với private set; private val _history = mutableListOf<String>(); val history: List<String> get() = _history',
      'pay: if (amount <= 0) return TxResult.Failed("Số tiền không hợp lệ"); if (amount > balance) return TxResult.Failed("Không đủ số dư"); balance -= amount; _history.add("-$amount $merchant"); return TxResult.Success(balance)',
    ],
    solution: `sealed interface TxResult {
    data class Success(val balance: Int) : TxResult
    data class Failed(val reason: String) : TxResult
}

class Wallet(val owner: String) {
    var balance = 0
        private set
    private val _history = mutableListOf<String>()
    val history: List<String> get() = _history

    fun topUp(amount: Int): TxResult {
        if (amount <= 0) return TxResult.Failed("Số tiền không hợp lệ")
        balance += amount
        _history.add("+$amount")
        return TxResult.Success(balance)
    }

    fun pay(merchant: String, amount: Int): TxResult {
        if (amount <= 0) return TxResult.Failed("Số tiền không hợp lệ")
        if (amount > balance) return TxResult.Failed("Không đủ số dư")
        balance -= amount
        _history.add("-$amount $merchant")
        return TxResult.Success(balance)
    }

    fun statement(): String = (_history + "Số dư: $balance").joinToString("\\n")
}
`,
  },
};
