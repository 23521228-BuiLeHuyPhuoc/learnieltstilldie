/* Xưởng Kotlin · Chương 5: Lỗi, generic và mã sạch.
   Dùng kiến thức chương 1–4. Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

module.exports = {
  id: 'c05',
  part: 'kotlin',
  no: 5,
  title: 'Lỗi, generic và mã sạch',
  summary: 'Xử lý lỗi đúng cách (exception, require/check, Result), viết code dùng lại được cho nhiều kiểu bằng generic, và các công cụ giúp code gọn: delegation, typealias.',
  lessons: [
    // ---------------------------------------------------------------- 5.1
    {
      id: 'c05-l01',
      title: 'Exception, try/catch là biểu thức',
      minutes: 20,
      prereq: ['c04-l08'],
      concepts: ['exception', 'try-catch-expression', 'finally', 'custom-exception', 'throw'],
      goals: [
        'Bắt lỗi bằng try/catch và dùng try như biểu thức trả về giá trị',
        'Tạo exception riêng kế thừa Exception',
        'Biết Kotlin không bắt buộc khai báo throws như Java',
      ],
      sections: [
        {
          type: 'compare',
          ts: `let n: number;
try { n = JSON.parse(text).age; }
catch (e) { n = 0; }`,
          kt: `val n = try {
    text.toInt()
} catch (e: NumberFormatException) {
    0
}`,
          note: '`try` trong Kotlin là **biểu thức**: giá trị là dòng cuối của khối try hoặc khối catch. Bắt đúng loại lỗi (`NumberFormatException`, `IllegalArgumentException`…) thay vì bắt chung `Exception`. Kotlin không bắt khai báo `throws`.',
        },
        {
          type: 'example',
          title: 'Exception riêng và finally',
          code: `class InsufficientFundsException(val needed: Int) : Exception("Thiếu $needed đ")

fun withdraw(balance: Int, amount: Int): Int {
    if (amount > balance) throw InsufficientFundsException(amount - balance)
    return balance - amount
}

fun main() {
    val result = try {
        withdraw(100, 150)
    } catch (e: InsufficientFundsException) {
        println("Lỗi: \${e.message} (cần thêm \${e.needed})")
        -1
    } finally {
        println("Đã xử lý giao dịch")
    }
    println(result)
}`,
          output: 'Lỗi: Thiếu 50 đ (cần thêm 50)\nĐã xử lý giao dịch\n-1',
        },
      ],
      exercises: [
        {
          id: 'c05-l01-e1', level: 1, title: 'Chia an toàn',
          prompt: 'Viết `safeDivide(a: Int, b: Int): String` dùng `try` như biểu thức: chia được thì trả `"<a> / <b> = <thương>"`, chia cho 0 (ArithmeticException) thì trả `"Không chia được cho 0"`.',
          starter: `fun safeDivide(a: Int, b: Int): String = ""
`,
          tests: [
            { name: 'thường', expr: 'safeDivide(7, 2)', expect: '"7 / 2 = 3"' },
            { name: 'chia 0', expr: 'safeDivide(5, 0)', expect: '"Không chia được cho 0"' },
          ],
          hints: ['fun safeDivide(a: Int, b: Int): String = try { … } catch (e: ArithmeticException) { … }', 'Trong try: "$a / $b = ${a / b}"', 'Trong catch: "Không chia được cho 0"'],
          solution: `fun safeDivide(a: Int, b: Int): String = try {
    "$a / $b = \${a / b}"
} catch (e: ArithmeticException) {
    "Không chia được cho 0"
}
`,
        },
        {
          id: 'c05-l01-e2', level: 2, title: 'Exception riêng cho mật khẩu',
          prompt: 'Viết `class WeakPasswordException(message: String) : Exception(message)` và `checkPassword(pw: String)` ném exception này khi: ngắn hơn 8 ký tự → `"Quá ngắn"`, không có chữ số → `"Thiếu chữ số"`. Viết `passwordStatus(pw: String): String` gọi `checkPassword` rồi trả `"OK"` hoặc `message` của lỗi.',
          starter: `fun passwordStatus(pw: String): String = "OK"
`,
          tests: [
            { name: 'hợp lệ', expr: 'passwordStatus("kotlin2026")', expect: '"OK"' },
            { name: 'ngắn', expr: 'passwordStatus("ab1")', expect: '"Quá ngắn"' },
            { name: 'thiếu số', expr: 'passwordStatus("kotlinrocks")', expect: '"Thiếu chữ số"' },
          ],
          hints: ['fun checkPassword(pw: String) { if (pw.length < 8) throw WeakPasswordException("Quá ngắn"); if (pw.none { it.isDigit() }) throw … }', 'passwordStatus = try { checkPassword(pw); "OK" } catch (e: WeakPasswordException) { … }', 'message có kiểu String? nên dùng e.message ?: "Lỗi"'],
          solution: `class WeakPasswordException(message: String) : Exception(message)

fun checkPassword(pw: String) {
    if (pw.length < 8) throw WeakPasswordException("Quá ngắn")
    if (pw.none { it.isDigit() }) throw WeakPasswordException("Thiếu chữ số")
}

fun passwordStatus(pw: String): String = try {
    checkPassword(pw)
    "OK"
} catch (e: WeakPasswordException) {
    e.message ?: "Lỗi"
}
`,
        },
      ],
      quiz: [
        { q: 'Giá trị của `val x = try { "a".toInt() } catch (e: NumberFormatException) { -1 }` là gì?', options: ['-1', '0', 'null', 'Lỗi biên dịch'], answer: 0, explain: 'toInt ném lỗi nên lấy giá trị của khối catch.' },
        { q: 'Khối `finally` chạy khi nào?', options: ['Luôn chạy, dù có lỗi hay không', 'Chỉ khi có lỗi', 'Chỉ khi không lỗi', 'Không bao giờ nếu có return'], answer: 0, explain: 'finally dùng dọn dẹp tài nguyên.' },
        { q: 'Kotlin có bắt khai báo `throws` trên hàm như Java không?', options: ['Không', 'Có', 'Chỉ với hàm public', 'Chỉ với Exception riêng'], answer: 0, explain: 'Kotlin không có checked exception.' },
      ],
    },

    // ---------------------------------------------------------------- 5.2
    {
      id: 'c05-l02',
      title: 'require, check, error và Result/runCatching',
      minutes: 20,
      prereq: ['c05-l01'],
      concepts: ['require', 'check', 'error-fn', 'result', 'runCatching', 'getOrElse', 'fold-result'],
      goals: [
        'Kiểm tham số bằng require, kiểm trạng thái bằng check, báo lỗi nhanh bằng error()',
        'Bọc thao tác có thể lỗi bằng runCatching và đọc kết quả bằng getOrElse/fold',
        'Chọn giữa ném exception, trả null hay trả Result',
      ],
      sections: [
        {
          type: 'text',
          md: '- `require(điều kiện) { "thông báo" }`: kiểm **tham số đầu vào**, sai thì ném `IllegalArgumentException`.\n- `check(điều kiện) { … }`: kiểm **trạng thái** của đối tượng, sai thì ném `IllegalStateException`.\n- `error("…")`: ném `IllegalStateException` ngay.\n- `runCatching { … }` trả `Result<T>`: thành công thì chứa giá trị, lỗi thì chứa exception. Đọc bằng `getOrNull()`, `getOrElse { }`, `isSuccess`, `fold(onSuccess = …, onFailure = …)`.\n\nCách chọn: lỗi do lập trình sai (truyền tham số sai) → `require`/`check`; thiếu dữ liệu là chuyện bình thường → trả `null`; cần biết **vì sao** thất bại (mất mạng, sai mật khẩu) → `Result` hoặc sealed class (chương 4).',
        },
        {
          type: 'example',
          title: 'runCatching',
          code: `fun parsePrice(s: String): Int {
    val n = s.trim().toInt()
    require(n >= 0) { "Giá không được âm" }
    return n
}

fun main() {
    println(runCatching { parsePrice("15000") }.getOrElse { 0 })   // 15000
    println(runCatching { parsePrice("abc") }.getOrElse { 0 })     // 0
    val r = runCatching { parsePrice("-5") }
    println(r.isFailure)                                           // true
    println(r.exceptionOrNull()?.message)                          // Giá không được âm
    println(r.fold(onSuccess = { "OK $it" }, onFailure = { "Lỗi" }))  // Lỗi
}`,
          output: '15000\n0\ntrue\nGiá không được âm\nLỗi',
        },
      ],
      exercises: [
        {
          id: 'c05-l02-e1', level: 1, title: 'Phần trăm hợp lệ',
          prompt: 'Viết `applyDiscount(price: Int, percent: Int): Int` dùng `require` kiểm `price >= 0` (thông báo `"Giá âm"`) và `percent in 0..100` (thông báo `"Phần trăm sai"`), rồi trả về giá sau giảm (chia số nguyên).',
          starter: `fun applyDiscount(price: Int, percent: Int): Int = price
`,
          tests: [
            { name: 'thường', expr: 'applyDiscount(200_000, 15)', expect: '170000' },
            { name: 'phần trăm sai', expr: 'runCatching { applyDiscount(100, 150) }.exceptionOrNull()?.message', expect: '"Phần trăm sai"' },
            { name: 'giá âm', expr: 'runCatching { applyDiscount(-1, 10) }.exceptionOrNull() is IllegalArgumentException', expect: 'true' },
          ],
          hints: ['require(price >= 0) { "Giá âm" }', 'require(percent in 0..100) { "Phần trăm sai" }', 'return price - price * percent / 100'],
          solution: `fun applyDiscount(price: Int, percent: Int): Int {
    require(price >= 0) { "Giá âm" }
    require(percent in 0..100) { "Phần trăm sai" }
    return price - price * percent / 100
}
`,
        },
        {
          id: 'c05-l02-e2', level: 2, title: 'Tổng các dòng hợp lệ',
          prompt: 'Viết `sumValid(lines: List<String>): Pair<Int, Int>` cộng các dòng đổi được sang số nguyên bằng `runCatching { it.trim().toInt() }`, trả về (tổng, số dòng lỗi).',
          starter: `fun sumValid(lines: List<String>): Pair<Int, Int> = 0 to 0
`,
          tests: [
            { name: 'thường', expr: 'sumValid(listOf("10", " 20 ", "x", "5", ""))', expect: '35 to 2' },
            { name: 'rỗng', expr: 'sumValid(emptyList())', expect: '0 to 0' },
          ],
          hints: ['val results = lines.map { runCatching { it.trim().toInt() } }', 'Tổng: results.sumOf { it.getOrElse { 0 } }', 'Số lỗi: results.count { it.isFailure }'],
          solution: `fun sumValid(lines: List<String>): Pair<Int, Int> {
    val results = lines.map { runCatching { it.trim().toInt() } }
    return results.sumOf { it.getOrElse { 0 } } to results.count { it.isFailure }
}
`,
        },
      ],
      quiz: [
        { q: '`require(false) { "x" }` ném loại lỗi nào?', options: ['IllegalArgumentException', 'IllegalStateException', 'NullPointerException', 'RuntimeException chung'], answer: 0, explain: 'require dành cho tham số; check ném IllegalStateException.' },
        { q: '`runCatching { 10 / 0 }.getOrNull()` trả về gì?', options: ['null', '0', 'Ném ArithmeticException', 'Infinity'], answer: 0, explain: 'Lỗi được bắt vào Result; getOrNull trả null khi thất bại.' },
      ],
    },

    // ---------------------------------------------------------------- 5.3
    {
      id: 'c05-l03',
      title: 'Generic: hàm và class tổng quát, ràng buộc kiểu',
      minutes: 25,
      prereq: ['c05-l02'],
      concepts: ['generic-function', 'generic-class', 'type-bound', 'reified-preview'],
      goals: [
        'Viết hàm generic <T> dùng cho mọi kiểu',
        'Viết class generic như Box<T>, Stack<T>',
        'Giới hạn kiểu bằng <T : Comparable<T>>',
      ],
      sections: [
        {
          type: 'compare',
          ts: `function firstOr<T>(xs: T[], fallback: T): T {
  return xs.length ? xs[0] : fallback;
}
class Box<T> { constructor(public value: T) {} }
function maxOf<T extends { valueOf(): number }>(a: T, b: T) { … }`,
          kt: `fun <T> firstOr(xs: List<T>, fallback: T): T =
    if (xs.isNotEmpty()) xs[0] else fallback
class Box<T>(val value: T)
fun <T : Comparable<T>> biggest(a: T, b: T): T = if (a >= b) a else b`,
          note: 'Cú pháp rất giống TypeScript; khác ở chỗ `<T>` đặt **trước tên hàm** và ràng buộc dùng `:` thay cho `extends`. `Comparable<T>` cho phép so sánh `>`, `<`; Int, String, Double… đều là Comparable.',
        },
        {
          type: 'example',
          title: 'Stack generic',
          code: `class Stack<T> {
    private val items = mutableListOf<T>()
    fun push(x: T) { items.add(x) }
    fun pop(): T? = items.removeLastOrNull()
    fun peek(): T? = items.lastOrNull()
    val size get() = items.size
}

fun <T : Comparable<T>> List<T>.isSortedAsc(): Boolean =
    zipWithNext().all { (a, b) -> a <= b }

fun main() {
    val s = Stack<String>()
    s.push("a"); s.push("b")
    println(s.pop())                       // b
    println(s.size)                        // 1
    println(listOf(1, 3, 3, 7).isSortedAsc())   // true
    println(listOf("b", "a").isSortedAsc())     // false
}`,
          output: 'b\n1\ntrue\nfalse',
        },
      ],
      exercises: [
        {
          id: 'c05-l03-e1', level: 1, title: 'Đổi chỗ cặp',
          prompt: 'Viết hàm generic `fun <A, B> swap(p: Pair<A, B>): Pair<B, A>`.',
          starter: `// viết hàm swap
`,
          tests: [
            { name: 'chuỗi và số', expr: 'swap("Lan" to 21)', expect: '21 to "Lan"' },
            { name: 'cùng kiểu', expr: 'swap(1 to 2)', expect: '2 to 1' },
          ],
          hints: ['fun <A, B> swap(p: Pair<A, B>): Pair<B, A>', 'Trả về Pair(p.second, p.first)', 'fun <A, B> swap(p: Pair<A, B>) = p.second to p.first'],
          solution: `fun <A, B> swap(p: Pair<A, B>): Pair<B, A> = p.second to p.first
`,
        },
        {
          id: 'c05-l03-e2', level: 2, title: 'Hàng đợi có giới hạn',
          prompt: 'Viết `class BoundedQueue<T>(val capacity: Int)`: `offer(x: T): Boolean` thêm vào cuối nếu còn chỗ (đầy thì trả false), `poll(): T?` lấy ra phần tử đầu (rỗng thì null), `size`.',
          starter: `class BoundedQueue<T>(val capacity: Int)
`,
          tests: [
            { name: 'đầy', expr: 'BoundedQueue<Int>(2).run { listOf(offer(1), offer(2), offer(3)) }', expect: 'listOf(true, true, false)' },
            { name: 'lấy theo thứ tự', expr: 'BoundedQueue<String>(3).run { offer("a"); offer("b"); listOf(poll(), poll(), poll()) }', expect: 'listOf("a", "b", null)' },
            { name: 'size', expr: 'BoundedQueue<Int>(5).apply { offer(1); offer(2); poll() }.size', expect: '1' },
          ],
          hints: ['private val items = ArrayDeque<T>() hoặc mutableListOf<T>()', 'fun offer(x: T): Boolean { if (items.size >= capacity) return false; items.addLast(x); return true }', 'fun poll(): T? = items.removeFirstOrNull(); val size get() = items.size'],
          solution: `class BoundedQueue<T>(val capacity: Int) {
    private val items = ArrayDeque<T>()
    val size: Int get() = items.size

    fun offer(x: T): Boolean {
        if (items.size >= capacity) return false
        items.addLast(x)
        return true
    }

    fun poll(): T? = items.removeFirstOrNull()
}
`,
        },
        {
          id: 'c05-l03-e3', level: 2, title: 'Kẹp giá trị',
          prompt: 'Viết `fun <T : Comparable<T>> clampTo(x: T, low: T, high: T): T` trả về low nếu x < low, high nếu x > high, còn lại x. Dùng được cho Int, Double, String.',
          starter: `// viết hàm clampTo
`,
          tests: [
            { name: 'Int', expr: 'clampTo(15, 0, 10)', expect: '10' },
            { name: 'Double', expr: 'clampTo(-0.5, 0.0, 1.0)', expect: '0.0' },
            { name: 'String', expr: 'clampTo("m", "a", "z")', expect: '"m"' },
          ],
          hints: ['Khai báo: fun <T : Comparable<T>> clampTo(x: T, low: T, high: T): T', 'Dùng when { x < low -> low; x > high -> high; else -> x }', 'So sánh < > dùng được nhờ Comparable.'],
          solution: `fun <T : Comparable<T>> clampTo(x: T, low: T, high: T): T = when {
    x < low -> low
    x > high -> high
    else -> x
}
`,
        },
      ],
      quiz: [
        { q: 'Viết hàm generic trong Kotlin thế nào?', options: ['fun <T> f(x: T): T', 'fun f<T>(x: T): T', 'function<T> f(x: T)', 'fun f(x: T) where T'], answer: 0, explain: '<T> đặt trước tên hàm.' },
        { q: '`<T : Comparable<T>>` nghĩa là gì?', options: ['T phải so sánh được với chính nó', 'T là Comparable hoặc null', 'T kế thừa Any', 'T chỉ là số'], answer: 0, explain: 'Ràng buộc kiểu, giống extends trong TypeScript.' },
      ],
    },

    // ---------------------------------------------------------------- 5.4
    {
      id: 'c05-l04',
      title: 'Delegation (by), typealias và vài thói quen mã sạch',
      minutes: 15,
      prereq: ['c05-l03'],
      concepts: ['class-delegation', 'property-delegation', 'observable', 'typealias'],
      goals: [
        'Ủy quyền interface cho đối tượng khác bằng by (thay vì kế thừa)',
        'Dùng Delegates.observable để chạy code mỗi khi thuộc tính đổi',
        'Đặt tên ngắn cho kiểu dài bằng typealias',
      ],
      sections: [
        {
          type: 'text',
          md: '**Class delegation:** `class LoggingList(private val inner: MutableList<String>) : MutableList<String> by inner` tự chuyển mọi hàm của MutableList sang `inner`, bạn chỉ ghi đè vài hàm cần thêm hành vi. Đây là cách "ưu tiên kết hợp hơn kế thừa".\n\n**Property delegation:** `by lazy` (đã học ở chương 2) là một ví dụ. `Delegates.observable(giá trị đầu) { _, cũ, mới -> … }` chạy khối mỗi lần gán.\n\n**typealias:** `typealias UserId = String` hoặc `typealias OnClick = (Int) -> Unit` cho dễ đọc, không tạo kiểu mới.',
        },
        {
          type: 'example',
          title: 'observable và typealias',
          code: `import kotlin.properties.Delegates

typealias Listener = (old: Int, new: Int) -> Unit

class Volume(onChange: Listener) {
    var level: Int by Delegates.observable(5) { _, old, new -> onChange(old, new) }
}

fun main() {
    val v = Volume { old, new -> println("Âm lượng: $old -> $new") }
    v.level = 7
    v.level = 3
}`,
          output: 'Âm lượng: 5 -> 7\nÂm lượng: 7 -> 3',
        },
      ],
      exercises: [
        {
          id: 'c05-l04-e1', level: 2, title: 'Danh sách đếm số lần thêm',
          prompt: 'Viết `class CountingList(private val inner: MutableList<String> = mutableListOf()) : MutableList<String> by inner` có biến `adds` đếm số lần gọi `add(element)` thành công. Chỉ ghi đè `add(element: String): Boolean`.',
          starter: `class CountingList(private val inner: MutableList<String> = mutableListOf()) : MutableList<String> by inner
`,
          tests: [
            { name: 'đếm thêm', expr: 'CountingList().apply { add("a"); add("b"); remove("a") }.adds', expect: '2' },
            { name: 'vẫn là list', expr: 'CountingList().apply { add("x"); add("y") }.joinToString()', expect: '"x, y"' },
          ],
          hints: ['Thêm thân class: { var adds = 0; override fun add(element: String): Boolean { … } }', 'Trong add: adds++ rồi return inner.add(element)', 'Các hàm khác (remove, size, joinToString…) tự chuyển sang inner.'],
          solution: `class CountingList(private val inner: MutableList<String> = mutableListOf()) : MutableList<String> by inner {
    var adds = 0
        private set

    override fun add(element: String): Boolean {
        adds++
        return inner.add(element)
    }
}
`,
        },
        {
          id: 'c05-l04-e2', level: 2, title: 'Lưu lịch sử thay đổi',
          prompt: 'Viết `class Profile` có `var name: String` dùng `Delegates.observable("Khách")` để mỗi lần đổi tên thì thêm `"<cũ> -> <mới>"` vào `changes: MutableList<String>`. (Nhớ `import kotlin.properties.Delegates` ở đầu file.)',
          starter: `import kotlin.properties.Delegates

class Profile
`,
          tests: [
            { name: 'ghi lịch sử', expr: 'Profile().apply { name = "Lan"; name = "Lan Anh" }.changes', expect: 'listOf("Khách -> Lan", "Lan -> Lan Anh")' },
            { name: 'giá trị đầu', expr: 'Profile().name', expect: '"Khách"' },
          ],
          hints: ['val changes = mutableListOf<String>() khai báo TRƯỚC name', 'var name: String by Delegates.observable("Khách") { _, old, new -> … }', 'changes.add("$old -> $new")'],
          solution: `import kotlin.properties.Delegates

class Profile {
    val changes = mutableListOf<String>()
    var name: String by Delegates.observable("Khách") { _, old, new ->
        changes.add("$old -> $new")
    }
}
`,
        },
      ],
      quiz: [
        { q: '`class A(b: B) : Iface by b` nghĩa là gì?', options: ['Mọi hàm của Iface trong A được chuyển cho b xử lý', 'A kế thừa B', 'A là một B', 'Lỗi cú pháp'], answer: 0, explain: 'Class delegation: kết hợp thay vì kế thừa.' },
        { q: '`typealias Id = String` có tạo kiểu mới không?', options: ['Không, chỉ là tên khác của String', 'Có, Id khác String', 'Chỉ khi biên dịch', 'Chỉ trong file đó'], answer: 0, explain: 'typealias chỉ đặt tên ngắn cho dễ đọc.' },
      ],
    },
  ],

  project: {
    id: 'c05-project',
    title: 'Project chương 5: Bộ đọc cấu hình',
    prompt: 'Viết `fun parseConfig(text: String): Result<Map<String, String>>` đọc cấu hình dạng mỗi dòng `khóa=giá trị`:\n- Bỏ dòng trống và dòng bắt đầu bằng `#` (sau khi trim).\n- Dòng thiếu `=` hoặc khóa rỗng → thất bại với `IllegalArgumentException("Dòng <số dòng tính từ 1>: sai định dạng")`.\n- Khóa trùng → thất bại với `IllegalArgumentException("Khóa trùng: <khóa>")`.\n- Bỏ khoảng trắng hai đầu cả khóa và giá trị.\nViết thêm `fun <T> Result<T>.describe(): String` = `"OK"` nếu thành công, ngược lại `"Lỗi: <message>"`.',
    starter: `fun parseConfig(text: String): Result<Map<String, String>> = Result.success(emptyMap())
`,
    tests: [
      { name: 'hợp lệ', expr: 'parseConfig("# cấu hình\\nhost = localhost\\n\\nport=8777").getOrNull()', expect: 'mapOf("host" to "localhost", "port" to "8777")' },
      { name: 'sai định dạng', expr: 'parseConfig("a=1\\nbad line").describe()', expect: '"Lỗi: Dòng 2: sai định dạng"' },
      { name: 'khóa trùng', expr: 'parseConfig("a=1\\na=2").describe()', expect: '"Lỗi: Khóa trùng: a"' },
      { name: 'khóa rỗng', expr: 'parseConfig(" =x").isFailure', expect: 'true' },
      { name: 'describe OK', expr: 'parseConfig("x=1").describe()', expect: '"OK"' },
    ],
    hints: [
      'Bọc cả phần đọc trong runCatching { … } để mọi require/throw bên trong thành Result thất bại.',
      'Duyệt có số dòng: for ((i, raw) in text.lines().withIndex()); dòng i + 1. Tách bằng line.substringBefore("=") / substringAfter("=") sau khi kiểm "=" in line.',
      'fun <T> Result<T>.describe() = fold(onSuccess = { "OK" }, onFailure = { "Lỗi: ${it.message}" })',
    ],
    solution: `fun parseConfig(text: String): Result<Map<String, String>> = runCatching {
    val out = linkedMapOf<String, String>()
    for ((i, raw) in text.lines().withIndex()) {
        val line = raw.trim()
        if (line.isEmpty() || line.startsWith("#")) continue
        require("=" in line) { "Dòng \${i + 1}: sai định dạng" }
        val key = line.substringBefore("=").trim()
        val value = line.substringAfter("=").trim()
        require(key.isNotEmpty()) { "Dòng \${i + 1}: sai định dạng" }
        require(key !in out) { "Khóa trùng: $key" }
        out[key] = value
    }
    out
}

fun <T> Result<T>.describe(): String = fold(onSuccess = { "OK" }, onFailure = { "Lỗi: \${it.message}" })
`,
  },
};
