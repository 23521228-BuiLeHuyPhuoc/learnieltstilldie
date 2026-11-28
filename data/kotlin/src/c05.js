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
        {
          id: 'c05-l01-e3', level: 2, extra: true, title: 'Đọc tuổi với exception riêng',
          prompt: 'Viết `class InvalidAgeException(val input: String) : Exception("Tuổi không hợp lệ: $input")`, hàm `parseAge(s: String): Int` ném exception này khi chuỗi (đã `trim()`) không phải số hoặc nằm ngoài 0..150, và `ageMessage(s: String): String` dùng `try` như biểu thức: đúng → `"Tuổi <n>"`, sai → `message` của lỗi.',
          starter: `fun parseAge(s: String): Int = s.toInt()

fun ageMessage(s: String): String = "Tuổi \${parseAge(s)}"
`,
          tests: [
            { name: 'đúng', expr: 'ageMessage(" 21 ")', expect: '"Tuổi 21"' },
            { name: 'chữ', expr: 'ageMessage("hai mốt")', expect: '"Tuổi không hợp lệ: hai mốt"' },
            { name: 'quá lớn', expr: 'ageMessage("200")', expect: '"Tuổi không hợp lệ: 200"' },
            { name: 'loại lỗi', expr: 'runCatching { parseAge("-1") }.exceptionOrNull() is InvalidAgeException', expect: 'true' },
          ],
          hints: ['val n = s.trim().toIntOrNull() ?: throw InvalidAgeException(s.trim())', 'if (n !in 0..150) throw InvalidAgeException(s.trim()); return n', 'ageMessage = try { "Tuổi ${parseAge(s)}" } catch (e: InvalidAgeException) { e.message ?: "" }'],
          solution: `class InvalidAgeException(val input: String) : Exception("Tuổi không hợp lệ: $input")

fun parseAge(s: String): Int {
    val t = s.trim()
    val n = t.toIntOrNull() ?: throw InvalidAgeException(t)
    if (n !in 0..150) throw InvalidAgeException(t)
    return n
}

fun ageMessage(s: String): String = try {
    "Tuổi \${parseAge(s)}"
} catch (e: InvalidAgeException) {
    e.message ?: ""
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
        {
          id: 'c05-l02-e3', level: 2, extra: true, title: 'Ví có khóa: require và check',
          prompt: 'Viết `class Wallet(balance: Int)` có `var balance` chỉ đọc từ ngoài, `var locked = false` và `withdraw(amount: Int)`: dùng `require(amount > 0) { "Số tiền phải dương" }` cho tham số sai, `check(!locked) { "Ví đang khóa" }` cho trạng thái sai, và `check(amount <= balance) { "Không đủ tiền" }`. Viết `tryWithdraw(w: Wallet, amount: Int): String` dùng `runCatching` trả `"OK <số dư mới>"` hoặc `message` của lỗi.',
          starter: `class Wallet(balance: Int) {
    var balance = balance
    var locked = false
    fun withdraw(amount: Int) { balance -= amount }
}

fun tryWithdraw(w: Wallet, amount: Int): String = "OK"
`,
          tests: [
            { name: 'rút được', expr: 'tryWithdraw(Wallet(100), 30)', expect: '"OK 70"' },
            { name: 'số âm', expr: 'tryWithdraw(Wallet(100), -5)', expect: '"Số tiền phải dương"' },
            { name: 'đang khóa', expr: 'tryWithdraw(Wallet(100).apply { locked = true }, 10)', expect: '"Ví đang khóa"' },
            { name: 'không đủ', expr: 'tryWithdraw(Wallet(20), 50)', expect: '"Không đủ tiền"' },
            { name: 'loại lỗi trạng thái', expr: 'runCatching { Wallet(1).apply { locked = true }.withdraw(1) }.exceptionOrNull() is IllegalStateException', expect: 'true' },
          ],
          hints: ['var balance = balance và dòng dưới private set', 'withdraw: require(…) { … }; check(!locked) { … }; check(amount <= balance) { … }; balance -= amount', 'tryWithdraw = runCatching { w.withdraw(amount); "OK ${w.balance}" }.getOrElse { it.message ?: "Lỗi" }'],
          solution: `class Wallet(balance: Int) {
    var balance = balance
        private set
    var locked = false

    fun withdraw(amount: Int) {
        require(amount > 0) { "Số tiền phải dương" }
        check(!locked) { "Ví đang khóa" }
        check(amount <= balance) { "Không đủ tiền" }
        balance -= amount
    }
}

fun tryWithdraw(w: Wallet, amount: Int): String =
    runCatching { w.withdraw(amount); "OK \${w.balance}" }.getOrElse { it.message ?: "Lỗi" }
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
        {
          id: 'c05-l03-e4', level: 2, extra: true, title: 'Tự viết maxBy tổng quát',
          prompt: 'Viết hàm generic `fun <T, R : Comparable<R>> bestBy(items: List<T>, selector: (T) -> R): T?` trả phần tử có khóa lớn nhất (bằng nhau thì giữ phần tử đứng trước), danh sách rỗng trả `null`. Không dùng `maxByOrNull` có sẵn. Ràng buộc `R : Comparable<R>` cho phép so sánh khóa bằng `>`.',
          starter: `fun <T, R : Comparable<R>> bestBy(items: List<T>, selector: (T) -> R): T? = items.firstOrNull()
`,
          tests: [
            { name: 'từ dài nhất', expr: 'bestBy(listOf("an", "kotlin", "java")) { it.length }', expect: '"kotlin"' },
            { name: 'giữ phần tử trước khi bằng', expr: 'bestBy(listOf("ab", "cd", "e")) { it.length }', expect: '"ab"' },
            { name: 'theo chuỗi', expr: 'bestBy(listOf(3 to "b", 1 to "z", 2 to "a")) { it.second }', expect: '1 to "z"' },
            { name: 'rỗng', expr: 'bestBy(emptyList<Int>()) { it }', expect: 'null' },
          ],
          hints: ['if (items.isEmpty()) return null; var best = items[0]; var bestKey = selector(best)', 'for (x in items.drop(1)) { val k = selector(x); if (k > bestKey) { best = x; bestKey = k } }', 'Dùng > (không phải >=) để giữ phần tử đứng trước khi bằng nhau.'],
          solution: `fun <T, R : Comparable<R>> bestBy(items: List<T>, selector: (T) -> R): T? {
    if (items.isEmpty()) return null
    var best = items[0]
    var bestKey = selector(best)
    for (x in items.drop(1)) {
        val k = selector(x)
        if (k > bestKey) {
            best = x
            bestKey = k
        }
    }
    return best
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
        {
          id: 'c05-l04-e3', level: 2, extra: true, title: 'Chặn giá trị sai bằng vetoable',
          prompt: '`Delegates.vetoable(giá trị đầu) { _, cũ, mới -> điều kiện }` giống observable nhưng chạy **trước** khi gán: khối trả `false` thì giá trị mới bị bỏ. Viết `class Settings` có `var volume: Int` (đầu là 50, chỉ nhận 0..100) và `var nickname: String` (đầu là `"Khách"`, chỉ nhận chuỗi không trống, tối đa 12 ký tự).',
          starter: `class Settings {
    var volume = 50
    var nickname = "Khách"
}
`,
          tests: [
            { name: 'nhận giá trị đúng', expr: 'Settings().apply { volume = 80 }.volume', expect: '80' },
            { name: 'bỏ giá trị sai', expr: 'Settings().apply { volume = 120; volume = -1 }.volume', expect: '50' },
            { name: 'tên hợp lệ', expr: 'Settings().apply { nickname = "Phước" }.nickname', expect: '"Phước"' },
            { name: 'tên trống hoặc dài', expr: 'Settings().apply { nickname = "  "; nickname = "TênRấtRấtDàiQuá" }.nickname', expect: '"Khách"' },
          ],
          hints: ['import kotlin.properties.Delegates ở đầu file.', 'var volume: Int by Delegates.vetoable(50) { _, _, new -> new in 0..100 }', 'var nickname: String by Delegates.vetoable("Khách") { _, _, new -> new.isNotBlank() && new.length <= 12 }'],
          solution: `import kotlin.properties.Delegates

class Settings {
    var volume: Int by Delegates.vetoable(50) { _, _, new -> new in 0..100 }
    var nickname: String by Delegates.vetoable("Khách") { _, _, new -> new.isNotBlank() && new.length <= 12 }
}
`,
        },
      ],
      quiz: [
        { q: '`class A(b: B) : Iface by b` nghĩa là gì?', options: ['Mọi hàm của Iface trong A được chuyển cho b xử lý', 'A kế thừa B', 'A là một B', 'Lỗi cú pháp'], answer: 0, explain: 'Class delegation: kết hợp thay vì kế thừa.' },
        { q: '`typealias Id = String` có tạo kiểu mới không?', options: ['Không, chỉ là tên khác của String', 'Có, Id khác String', 'Chỉ khi biên dịch', 'Chỉ trong file đó'], answer: 0, explain: 'typealias chỉ đặt tên ngắn cho dễ đọc.' },
      ],
    },

    // ---------------------------------------------------------------- 5.5
    {
      id: 'c05-l05',
      title: 'Generic nâng cao: out, in và reified',
      minutes: 25,
      prereq: ['c05-l04'],
      concepts: ['variance', 'out-producer', 'in-consumer', 'type-erasure', 'reified', 'filterIsInstance'],
      goals: [
        'Hiểu vì sao List<Int> dùng được như List<Any> nhưng MutableList<Int> thì không',
        'Khai báo out cho kiểu chỉ trả ra, in cho kiểu chỉ nhận vào',
        'Dùng inline + reified để kiểm kiểu generic lúc chạy',
      ],
      sections: [
        {
          type: 'text',
          md: 'Câu hỏi phỏng vấn hay gặp: "`List<Int>` có phải là `List<Any>` không?"\n- **Có**, vì `List` khai báo `List<out E>`: danh sách chỉ đọc chỉ **trả ra** E, nên đọc phần tử Int như Any là an toàn. Đây là **hiệp biến (covariance)**.\n- `MutableList<Int>` **không** phải `MutableList<Any>`: nếu được, ta có thể `add("chữ")` vào danh sách số. MutableList là **bất biến (invariant)**.\n- `in T` (**phản biến**): kiểu chỉ **nhận vào** T. Ví dụ `Comparator<in T>`: bộ so sánh mọi `Any` dùng được để sắp xếp danh sách Int.\n\nCách nhớ: T chỉ đứng ở **kiểu trả về** → `out`; T chỉ đứng ở **tham số** → `in`. Đứng ở cả hai → bất biến.',
        },
        {
          type: 'example',
          title: 'out, in và reified',
          code: `interface Box<out T> { fun get(): T }
class IntBox(private val v: Int) : Box<Int> { override fun get() = v }

fun printAll(items: List<Any>) = println(items.joinToString())

inline fun <reified T> List<Any>.only(): List<T> = filterIsInstance<T>()

fun main() {
    val ints: List<Int> = listOf(1, 2, 3)
    printAll(ints)
    val b: Box<Number> = IntBox(7)
    println(b.get())
    val mixed: List<Any> = listOf(1, "a", 2.5, "b")
    println(mixed.only<String>())
    val byText: Comparator<Any> = compareBy { it.toString() }
    println(listOf(3, 12, 1).sortedWith(byText))
}`,
          output: '1, 2, 3\n7\n[a, b]\n[1, 12, 3]',
        },
        {
          type: 'warn',
          md: '**Xóa kiểu (type erasure):** lúc chạy, JVM không còn biết tham số kiểu của generic, nên `if (x is List<String>)` báo lỗi và hàm `fun <T> isType(x: Any) = x is T` không biên dịch được. Cách giải là hàm **`inline`** với tham số **`reified`**: trình biên dịch chép thân hàm vào chỗ gọi kèm kiểu thật, nên dùng được `x is T`, `x as? T`, `T::class`. Các hàm có sẵn như `filterIsInstance<T>()` dùng đúng cơ chế này.',
        },
      ],
      exercises: [
        {
          id: 'c05-l05-e1', level: 2, title: 'Đếm theo kiểu bằng reified',
          prompt: 'Viết `inline fun <reified T> countOf(items: List<Any?>): Int` đếm số phần tử có kiểu T (phần tử `null` không tính). Ví dụ `countOf<String>(listOf("a", 1, "b", null))` → `2`.',
          starter: `fun <T> countOf(items: List<Any?>): Int = items.size
`,
          tests: [
            { name: 'đếm String', expr: 'countOf<String>(listOf("a", 1, "b", null))', expect: '2' },
            { name: 'đếm Int', expr: 'countOf<Int>(listOf("a", 1, 2.5, 3))', expect: '2' },
            { name: 'kiểu cha', expr: 'countOf<Number>(listOf(1, 2.5, "x", 3L))', expect: '3' },
          ],
          hints: ['Cần cả inline và reified để viết được "it is T".', 'inline fun <reified T> countOf(items: List<Any?>): Int = items.count { it is T }', 'null is String là false nên null tự bị loại.'],
          solution: `inline fun <reified T> countOf(items: List<Any?>): Int = items.count { it is T }
`,
        },
        {
          id: 'c05-l05-e2', level: 2, title: 'Thêm out và in cho đúng chỗ',
          prompt: 'Code khởi đầu có `Producer<T>` (chỉ trả T ra) và `Consumer<T>` (chỉ nhận T vào) nhưng đều **bất biến**, nên hai phép gán trong test không biên dịch được: `val p: Producer<Any> = NameProducer("Lan")` và `val c: Consumer<String> = AnyLogger()`. Thêm `out`/`in` đúng chỗ, rồi viết `fun relay(p: Producer<String>, c: Consumer<String>): String = c.consume(p.produce())`.',
          starter: `interface Producer<T> { fun produce(): T }
interface Consumer<T> { fun consume(item: T): String }

class NameProducer(private val name: String) : Producer<String> { override fun produce() = name }
class AnyLogger : Consumer<Any> { override fun consume(item: Any) = "log: $item" }
`,
          tests: [
            { name: 'Producer hiệp biến', expr: 'run { val p: Producer<Any> = NameProducer("Lan"); p.produce() }', expect: '"Lan"' },
            { name: 'Consumer phản biến', expr: 'run { val c: Consumer<String> = AnyLogger(); c.consume("hi") }', expect: '"log: hi"' },
            { name: 'relay', expr: 'relay(NameProducer("An"), AnyLogger())', expect: '"log: An"' },
          ],
          hints: ['T của Producer chỉ đứng ở kiểu trả về → interface Producer<out T>', 'T của Consumer chỉ đứng ở tham số → interface Consumer<in T>', 'relay nhận AnyLogger được vì Consumer<Any> giờ là Consumer<String>.'],
          solution: `interface Producer<out T> { fun produce(): T }
interface Consumer<in T> { fun consume(item: T): String }

class NameProducer(private val name: String) : Producer<String> { override fun produce() = name }
class AnyLogger : Consumer<Any> { override fun consume(item: Any) = "log: $item" }

fun relay(p: Producer<String>, c: Consumer<String>): String = c.consume(p.produce())
`,
        },
        {
          id: 'c05-l05-e3', level: 2, extra: true, title: 'Đọc Map theo kiểu',
          prompt: 'Dữ liệu cấu hình thường là `Map<String, Any?>` (ví dụ đọc từ JSON). Viết extension `inline fun <reified T> Map<String, Any?>.getAs(key: String): T?` trả giá trị nếu đúng kiểu T, sai kiểu hoặc thiếu khóa thì trả `null` (dùng `as? T`).',
          starter: `fun <T> Map<String, Any?>.getAs(key: String): T? = null
`,
          tests: [
            { name: 'đúng kiểu', expr: 'mapOf("age" to 21, "name" to "Lan").getAs<Int>("age")', expect: '21' },
            { name: 'sai kiểu', expr: 'mapOf("age" to 21).getAs<String>("age")', expect: 'null' },
            { name: 'thiếu khóa', expr: 'mapOf("age" to 21).getAs<Int>("tuổi")', expect: 'null' },
            { name: 'chuỗi', expr: 'mapOf("name" to "Lan").getAs<String>("name")', expect: '"Lan"' },
          ],
          hints: ['Cần inline và reified để as? T kiểm kiểu thật lúc chạy.', 'Bên trong extension, this là Map: this[key]', 'inline fun <reified T> Map<String, Any?>.getAs(key: String): T? = this[key] as? T'],
          solution: `inline fun <reified T> Map<String, Any?>.getAs(key: String): T? = this[key] as? T
`,
        },
      ],
      quiz: [
        { q: 'Vì sao `val xs: List<Any> = listOf(1, 2)` hợp lệ còn `val ys: MutableList<Any> = mutableListOf<Int>(1)` thì lỗi?', options: ['List khai báo out E (chỉ đọc); MutableList bất biến vì có thể thêm phần tử', 'Vì List là interface còn MutableList là class', 'Vì mutableListOf chỉ nhận Int', 'Cả hai đều hợp lệ'], answer: 0, explain: 'Nếu MutableList<Int> được coi là MutableList<Any> thì ta có thể thêm chuỗi vào danh sách số.' },
        { q: 'Trong `interface Sink<in T>`, T được phép đứng ở đâu?', options: ['Chỉ ở kiểu tham số (đầu vào)', 'Chỉ ở kiểu trả về', 'Ở cả hai', 'Không ở đâu'], answer: 0, explain: 'in = chỉ nhận vào (consumer).' },
        { q: 'Vì sao cần `reified`?', options: ['Để dùng T lúc chạy (is T, as? T) vì JVM xóa kiểu generic', 'Để T không được null', 'Để hàm chạy song song', 'Để T là kiểu số'], answer: 0, explain: 'Type erasure xóa T lúc chạy; reified giữ lại nhờ inline.' },
        { q: 'Tham số kiểu `reified` dùng được với loại hàm nào?', options: ['Hàm inline', 'Mọi hàm', 'Chỉ hàm suspend', 'Chỉ hàm trong companion object'], answer: 0, explain: 'reified chỉ hợp lệ trong hàm inline.' },
      ],
    },

    // ---------------------------------------------------------------- 5.6
    {
      id: 'c05-l06',
      title: 'Lambda có receiver, inline và DSL nhỏ',
      minutes: 25,
      prereq: ['c05-l05'],
      concepts: ['lambda-with-receiver', 'function-type-receiver', 'inline-function', 'non-local-return', 'dsl-builder'],
      goals: [
        'Đọc và viết kiểu hàm có receiver như StringBuilder.() -> Unit',
        'Tự viết hàm dựng kiểu DSL giống buildString, Compose và Gradle Kotlin DSL',
        'Biết inline làm gì và vì sao return trong forEach thoát khỏi hàm bao ngoài',
      ],
      sections: [
        {
          type: 'text',
          md: '`apply`, `buildString`, `buildList` đều nhận **lambda có receiver**: kiểu `StringBuilder.() -> Unit` nghĩa là "lambda chạy như thể là hàm của StringBuilder". Bên trong lambda, `this` là đối tượng nhận, nên gọi thẳng `append(…)` không cần tiền tố.\n\nCompose (`Column { Text("…") }`, nội dung có kiểu `ColumnScope.() -> Unit`) và Gradle Kotlin DSL (`dependencies { implementation(…) }`) đều dựng trên cơ chế này.',
        },
        {
          type: 'compare',
          ts: `function menu(build: (m: Menu) => void) {
  const m = new Menu(); build(m); return m.render();
}
menu(m => { m.item("Cà phê", 29000); });`,
          kt: `fun menu(build: Menu.() -> Unit): String {
    val m = Menu(); m.build(); return m.render()
}
menu { item("Cà phê", 29000) }`,
          note: 'TypeScript phải truyền đối tượng làm tham số (`m => m.item(…)`). Kotlin cho lambda chạy "bên trong" đối tượng, nên code gọn như một ngôn ngữ cấu hình riêng (DSL).',
        },
        {
          type: 'example',
          title: 'Menu DSL và hàm inline',
          code: `class Menu {
    private val items = mutableListOf<String>()
    fun item(name: String, price: Int) { items.add("$name ... $price") }
    fun render() = items.joinToString("\\n")
}

fun menu(build: Menu.() -> Unit): String {
    val m = Menu()
    m.build()
    return m.render()
}

inline fun twice(block: () -> Unit) {
    block()
    block()
}

fun firstNegative(xs: List<Int>): Int? {
    xs.forEach { if (it < 0) return it }
    return null
}

fun main() {
    println(menu {
        item("Cà phê", 29000)
        item("Trà đào", 35000)
    })
    twice { println("Ôn bài!") }
    println(firstNegative(listOf(3, -2, -7)))
}`,
          output: 'Cà phê ... 29000\nTrà đào ... 35000\nÔn bài!\nÔn bài!\n-2',
        },
        {
          type: 'tip',
          md: '**inline** chép thân hàm và lambda vào chỗ gọi: không phải tạo đối tượng cho lambda, và `return` bên trong lambda **thoát khỏi hàm bao ngoài** (gọi là non-local return). Vì `forEach` là hàm inline nên `return it` trong ví dụ trả kết quả cho `firstNegative`. Muốn chỉ bỏ qua một phần tử thì dùng `return@forEach`. Chỉ đánh dấu inline cho hàm **nhỏ** nhận lambda.',
        },
      ],
      exercises: [
        {
          id: 'c05-l06-e1', level: 2, title: 'Tự viết buildString',
          prompt: 'Viết `fun myBuildString(block: StringBuilder.() -> Unit): String` hoạt động như `buildString`: tạo `StringBuilder`, chạy `block` trên nó, trả chuỗi kết quả.',
          starter: `fun myBuildString(block: () -> Unit): String = ""
`,
          tests: [
            { name: 'ghép', expr: 'myBuildString { append("Kotlin "); append(2) }', expect: '"Kotlin 2"' },
            { name: 'dùng this', expr: 'myBuildString { append("abc"); setLength(length - 1) }', expect: '"ab"' },
            { name: 'rỗng', expr: 'myBuildString { }', expect: '""' },
          ],
          hints: ['Kiểu tham số phải là StringBuilder.() -> Unit để trong lambda gọi được append.', 'val sb = StringBuilder(); sb.block(); return sb.toString()', 'Hoặc một dòng: = StringBuilder().apply(block).toString()'],
          solution: `fun myBuildString(block: StringBuilder.() -> Unit): String = StringBuilder().apply(block).toString()
`,
        },
        {
          id: 'c05-l06-e2', level: 2, title: 'DSL tạo đơn hàng',
          prompt: 'Có `data class Order(val lines: List<String>, val total: Int, val note: String)`. Viết `class OrderBuilder` có `var note = ""` và `fun item(name: String, qty: Int, price: Int)` (thêm dòng `"<qty> x <name>"`, cộng `qty * price` vào tổng), cùng `fun build(): Order`. Viết `fun order(block: OrderBuilder.() -> Unit): Order`.',
          starter: `data class Order(val lines: List<String>, val total: Int, val note: String)

fun order(block: () -> Unit): Order = Order(emptyList(), 0, "")
`,
          tests: [
            { name: 'đơn hai món', expr: 'order { item("Cà phê", 2, 29000); item("Bánh", 1, 25000); note = "Ít đá" }', expect: 'Order(listOf("2 x Cà phê", "1 x Bánh"), 83000, "Ít đá")' },
            { name: 'đơn trống', expr: 'order { }', expect: 'Order(emptyList(), 0, "")' },
          ],
          hints: ['class OrderBuilder { private val lines = mutableListOf<String>(); private var total = 0; var note = "" … }', 'fun item(name: String, qty: Int, price: Int) { lines.add("$qty x $name"); total += qty * price }', 'fun order(block: OrderBuilder.() -> Unit): Order = OrderBuilder().apply(block).build()'],
          solution: `data class Order(val lines: List<String>, val total: Int, val note: String)

class OrderBuilder {
    private val lines = mutableListOf<String>()
    private var total = 0
    var note = ""

    fun item(name: String, qty: Int, price: Int) {
        lines.add("$qty x $name")
        total += qty * price
    }

    fun build(): Order = Order(lines.toList(), total, note)
}

fun order(block: OrderBuilder.() -> Unit): Order = OrderBuilder().apply(block).build()
`,
        },
        {
          id: 'c05-l06-e3', level: 3, extra: true, title: 'DSL HTML lồng nhau',
          prompt: 'Viết `class Tag(val name: String)` có `var text = ""`, danh sách thẻ con và `fun tag(name: String, block: Tag.() -> Unit = {})` thêm thẻ con đã cấu hình bằng block. `render()` trả `"<name>" + text + (render của các con) + "</name>"`. Viết `fun html(block: Tag.() -> Unit): String` dựng thẻ gốc `html`.',
          starter: `class Tag(val name: String)

fun html(block: Tag.() -> Unit): String = "<html></html>"
`,
          tests: [
            { name: 'lồng hai tầng', expr: 'html { tag("h1") { text = "Hi" }; tag("p") { text = "a"; tag("b") { text = "b" } } }', expect: '"<html><h1>Hi</h1><p>a<b>b</b></p></html>"' },
            { name: 'thẻ rỗng', expr: 'html { tag("br") }', expect: '"<html><br></br></html>"' },
          ],
          hints: ['private val children = mutableListOf<Tag>()', 'fun tag(name: String, block: Tag.() -> Unit = {}) { children.add(Tag(name).apply(block)) }', 'fun render(): String = "<$name>$text" + children.joinToString("") { it.render() } + "</$name>"'],
          solution: `class Tag(val name: String) {
    var text = ""
    private val children = mutableListOf<Tag>()

    fun tag(name: String, block: Tag.() -> Unit = {}) {
        children.add(Tag(name).apply(block))
    }

    fun render(): String = "<$name>$text" + children.joinToString("") { it.render() } + "</$name>"
}

fun html(block: Tag.() -> Unit): String = Tag("html").apply(block).render()
`,
        },
        {
          id: 'c05-l06-e4', level: 2, extra: true, title: 'return trong forEach',
          prompt: 'Viết `firstDuplicate(xs: List<String>): String?` trả về phần tử **đầu tiên** xuất hiện lần thứ hai, dùng `xs.forEach { … }` và `return` ngay trong lambda (được vì forEach là hàm inline). Không có phần tử trùng thì trả `null`.',
          starter: `fun firstDuplicate(xs: List<String>): String? = null
`,
          tests: [
            { name: 'có trùng', expr: 'firstDuplicate(listOf("a", "b", "c", "b", "a"))', expect: '"b"' },
            { name: 'không trùng', expr: 'firstDuplicate(listOf("x", "y"))', expect: 'null' },
          ],
          hints: ['val seen = mutableSetOf<String>()', 'xs.forEach { if (!seen.add(it)) return it } (add trả false khi đã có)', 'Sau forEach: return null'],
          solution: `fun firstDuplicate(xs: List<String>): String? {
    val seen = mutableSetOf<String>()
    xs.forEach { if (!seen.add(it)) return it }
    return null
}
`,
        },
      ],
      quiz: [
        { q: 'Trong lambda có kiểu `StringBuilder.() -> Unit`, `this` là gì?', options: ['Đối tượng StringBuilder nhận lambda', 'Hàm bao ngoài', 'Lambda chính nó', 'Không có this'], answer: 0, explain: 'Lambda có receiver chạy như hàm thành viên của receiver.' },
        { q: 'Lợi ích của `inline` cho hàm nhận lambda?', options: ['Không tạo đối tượng lambda và cho phép return thoát hàm bao ngoài', 'Hàm chạy trên luồng khác', 'Lambda được gọi lười', 'Tự bắt exception'], answer: 0, explain: 'inline chép thân hàm và lambda vào chỗ gọi.' },
        { q: '`xs.forEach { if (it < 0) return it }` nằm trong hàm `f`. `return it` làm gì?', options: ['Thoát khỏi hàm f và trả it', 'Chỉ bỏ qua phần tử hiện tại', 'Lỗi biên dịch', 'Dừng forEach nhưng f chạy tiếp'], answer: 0, explain: 'forEach là inline nên return là non-local; muốn bỏ qua phần tử dùng return@forEach.' },
        { q: '`Column { Text("a") }` trong Compose dựa trên tính năng nào?', options: ['Trailing lambda có receiver (ColumnScope)', 'Nạp chồng toán tử', 'Coroutines', 'Delegation by'], answer: 0, explain: 'Tham số content của Column có kiểu ColumnScope.() -> Unit.' },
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
