/* Xưởng Kotlin · Chương 3: Collection và lambda.
   Dùng kiến thức chương 1–2. Chưa học class/data class (chương 4): dữ liệu có cặp dùng Pair.
   Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

module.exports = {
  id: 'c03',
  part: 'kotlin',
  no: 3,
  title: 'Collection và lambda',
  summary: 'List, Map, Set và các hàm xử lý danh sách bằng lambda (filter, map, groupBy, fold…). Đây là phần bạn dùng nhiều nhất khi viết app: hiển thị danh sách, lọc, thống kê. Rất giống array method của TypeScript, nhưng phong phú hơn.',
  lessons: [
    // ---------------------------------------------------------------- 3.1
    {
      id: 'c03-l01',
      title: 'List, MutableList và chỉ số',
      minutes: 20,
      prereq: ['c02-l06'],
      concepts: ['list', 'mutable-list', 'index', 'getOrNull', 'for-list', 'withIndex'],
      goals: [
        'Tạo danh sách chỉ đọc bằng listOf và danh sách sửa được bằng mutableListOf',
        'Lấy phần tử an toàn bằng getOrNull, firstOrNull, lastOrNull',
        'Duyệt danh sách bằng for, kèm chỉ số bằng withIndex()',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const nums: number[] = [3, 1, 4];
nums.push(1);                 // mảng luôn sửa được
nums[10];                     // undefined
const ro: readonly number[] = [1, 2];`,
          kt: `val nums = mutableListOf(3, 1, 4)
nums.add(1)                   // MutableList mới sửa được
nums.getOrNull(10)            // null (nums[10] thì ném lỗi)
val ro: List<Int> = listOf(1, 2)  // List chỉ đọc: không có add`,
          note: '`List<Int>` là danh sách **chỉ đọc**: không có `add`, `remove`. Muốn sửa thì dùng `MutableList<Int>`. `val` chỉ khóa việc gán lại biến, còn nội dung MutableList vẫn sửa được (giống `const` mảng trong TypeScript). Truy cập chỉ số ngoài phạm vi bằng `[i]` sẽ ném `IndexOutOfBoundsException`, không trả undefined.',
        },
        {
          type: 'example',
          title: 'Thao tác cơ bản',
          code: `fun main() {
    val todos = mutableListOf("Học Kotlin", "Ôn TOEIC")
    todos.add("Viết khóa luận")
    todos.add(0, "Uống nước")
    todos.remove("Ôn TOEIC")
    println(todos)                 // [Uống nước, Học Kotlin, Viết khóa luận]
    println(todos.size)            // 3
    println(todos[1])              // Học Kotlin
    println(todos.getOrNull(5))    // null
    println("Học Kotlin" in todos) // true
    for ((i, t) in todos.withIndex()) println("\${i + 1}. $t")
}`,
          output: '[Uống nước, Học Kotlin, Viết khóa luận]\n3\nHọc Kotlin\nnull\ntrue\n1. Uống nước\n2. Học Kotlin\n3. Viết khóa luận',
        },
        { type: 'tip', md: 'Hàm nên nhận `List<…>` (chỉ đọc) nếu không cần sửa danh sách. Như vậy người gọi biết chắc hàm không làm thay đổi dữ liệu của họ, giống `readonly` trong TypeScript.' },
      ],
      exercises: [
        {
          id: 'c03-l01-e1', level: 1, title: 'Tổng danh sách',
          prompt: 'Viết `sumList(xs: List<Int>): Int` cộng mọi phần tử bằng vòng `for` (chưa dùng hàm có sẵn).',
          starter: `fun sumList(xs: List<Int>): Int {
    return 0
}
`,
          tests: [
            { name: 'ba số', expr: 'sumList(listOf(3, 1, 4))', expect: '8' },
            { name: 'rỗng', expr: 'sumList(emptyList())', expect: '0' },
            { name: 'số âm', expr: 'sumList(listOf(-5, 5, 10))', expect: '10' },
          ],
          hints: ['var total = 0', 'for (x in xs) total += x', 'return total'],
          solution: `fun sumList(xs: List<Int>): Int {
    var total = 0
    for (x in xs) total += x
    return total
}
`,
        },
        {
          id: 'c03-l01-e2', level: 2, title: 'Số lớn nhất hoặc null',
          prompt: 'Viết `largest(xs: List<Int>): Int?` trả về phần tử lớn nhất, hoặc `null` nếu danh sách rỗng. Dùng vòng lặp (chưa dùng `maxOrNull`).',
          starter: `fun largest(xs: List<Int>): Int? {
    return null
}
`,
          tests: [
            { name: 'thường', expr: 'largest(listOf(3, 9, 2))', expect: '9' },
            { name: 'toàn âm', expr: 'largest(listOf(-4, -2, -8))', expect: '-2' },
            { name: 'rỗng', expr: 'largest(emptyList())', expect: 'null' },
          ],
          hints: ['Rỗng thì return null ngay: if (xs.isEmpty()) return null', 'var best = xs[0], rồi duyệt so sánh.', 'for (x in xs) if (x > best) best = x'],
          solution: `fun largest(xs: List<Int>): Int? {
    if (xs.isEmpty()) return null
    var best = xs[0]
    for (x in xs) if (x > best) best = x
    return best
}
`,
        },
        {
          id: 'c03-l01-e3', level: 2, title: 'Thêm việc không trùng',
          prompt: 'Viết `addTodo(todos: MutableList<String>, item: String): Boolean`: bỏ khoảng trắng hai đầu của item; nếu rỗng hoặc đã có trong danh sách (không phân biệt hoa thường) thì không thêm và trả `false`; ngược lại thêm vào cuối và trả `true`.',
          starter: `fun addTodo(todos: MutableList<String>, item: String): Boolean {
    return false
}
`,
          tests: [
            { name: 'thêm mới', expr: 'run { val l = mutableListOf("Học Kotlin"); addTodo(l, " Ôn TOEIC ") to l }', expect: 'true to listOf("Học Kotlin", "Ôn TOEIC")' },
            { name: 'trùng khác hoa thường', expr: 'run { val l = mutableListOf("Học Kotlin"); addTodo(l, "học kotlin") to l.size }', expect: 'false to 1' },
            { name: 'rỗng', expr: 'run { val l = mutableListOf<String>(); addTodo(l, "   ") to l.size }', expect: 'false to 0' },
          ],
          hints: ['val t = item.trim(); if (t.isEmpty()) return false', 'Kiểm trùng: for (x in todos) if (x.equals(t, ignoreCase = true)) return false', 'todos.add(t); return true'],
          solution: `fun addTodo(todos: MutableList<String>, item: String): Boolean {
    val t = item.trim()
    if (t.isEmpty()) return false
    for (x in todos) if (x.equals(t, ignoreCase = true)) return false
    todos.add(t)
    return true
}
`,
        },
      ],
      quiz: [
        { q: '`val xs = listOf(1, 2); xs.add(3)` thì sao?', options: ['Lỗi biên dịch: List chỉ đọc không có add', 'xs thành [1, 2, 3]', 'Lỗi khi chạy', 'Tạo danh sách mới'], answer: 0, explain: 'listOf trả List chỉ đọc; cần mutableListOf để add.' },
        { q: '`listOf(1, 2, 3).getOrNull(5)` trả về gì?', options: ['null', '3', 'Ném IndexOutOfBoundsException', '0'], answer: 0, explain: 'getOrNull trả null khi chỉ số ngoài phạm vi.' },
        { q: '`val l = mutableListOf(1); l.add(2)` có hợp lệ không?', options: ['Hợp lệ: val chỉ khóa gán lại biến, nội dung vẫn sửa được', 'Không, val không cho sửa', 'Chỉ hợp lệ với var', 'Lỗi vì sai kiểu'], answer: 0, explain: 'Giống const mảng trong TypeScript.' },
      ],
    },

    // ---------------------------------------------------------------- 3.2
    {
      id: 'c03-l02',
      title: 'Map và Set',
      minutes: 20,
      prereq: ['c03-l01'],
      concepts: ['map', 'mutable-map', 'set', 'pair-to', 'destructuring-map'],
      goals: [
        'Tạo Map bằng mapOf("a" to 1) và đọc giá trị (kết quả có thể null)',
        'Đếm, cộng dồn bằng MutableMap',
        'Dùng Set để loại trùng và kiểm thuộc nhanh',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const price: Record<string, number> = { tra: 15000, cafe: 29000 };
price["tra"];            // number | undefined
const m = new Map<string, number>();
m.set("a", 1);
const s = new Set([1, 1, 2]);`,
          kt: `val price = mapOf("tra" to 15000, "cafe" to 29000)
price["tra"]             // Int? (không có key thì null)
val m = mutableMapOf<String, Int>()
m["a"] = 1
val s = setOf(1, 1, 2)   // [1, 2]`,
          note: '`"tra" to 15000` tạo một `Pair`. Đọc `map[key]` trả về kiểu có thể null, nên phải xử lý null như chương 2 (`?: 0`, `getOrDefault`). Map và Set mặc định giữ thứ tự thêm vào.',
        },
        {
          type: 'example',
          title: 'Đếm từ bằng MutableMap',
          code: `fun main() {
    val words = "kotlin là vui kotlin là gọn".split(" ")
    val counts = mutableMapOf<String, Int>()
    for (w in words) counts[w] = (counts[w] ?: 0) + 1
    println(counts)               // {kotlin=2, là=2, vui=1, gọn=1}
    for ((word, n) in counts) if (n > 1) println("$word × $n")
    val unique = words.toSet()
    println(unique.size)          // 4
    println("vui" in unique)      // true
}`,
          output: '{kotlin=2, là=2, vui=1, gọn=1}\nkotlin × 2\nlà × 2\n4\ntrue',
        },
      ],
      exercises: [
        {
          id: 'c03-l02-e1', level: 2, title: 'Đếm số lần xuất hiện',
          prompt: 'Viết `wordCount(text: String): Map<String, Int>`: đổi về chữ thường, tách theo dấu cách, bỏ phần rỗng, đếm số lần mỗi từ.',
          starter: `fun wordCount(text: String): Map<String, Int> {
    return emptyMap()
}
`,
          tests: [
            { name: 'thường', expr: 'wordCount("A b a")', expect: 'mapOf("a" to 2, "b" to 1)' },
            { name: 'khoảng trắng thừa', expr: 'wordCount("  kotlin   KOTLIN android ")', expect: 'mapOf("kotlin" to 2, "android" to 1)' },
            { name: 'rỗng', expr: 'wordCount("   ")', expect: 'emptyMap<String, Int>()' },
          ],
          hints: ['val counts = mutableMapOf<String, Int>()', 'for (w in text.lowercase().split(" ")) if (w.isNotEmpty()) …', 'counts[w] = (counts[w] ?: 0) + 1; return counts'],
          solution: `fun wordCount(text: String): Map<String, Int> {
    val counts = mutableMapOf<String, Int>()
    for (w in text.lowercase().split(" ")) {
        if (w.isNotEmpty()) counts[w] = (counts[w] ?: 0) + 1
    }
    return counts
}
`,
        },
        {
          id: 'c03-l02-e2', level: 1, title: 'Tra giá món',
          prompt: 'Viết `priceOf(menu: Map<String, Int>, item: String): String` trả về `"<món>: <giá> đ"`, hoặc `"Không có món <món>"` nếu menu không có.',
          starter: `fun priceOf(menu: Map<String, Int>, item: String): String {
    return ""
}
`,
          tests: [
            { name: 'có món', expr: 'priceOf(mapOf("trà" to 15000, "cà phê" to 29000), "trà")', expect: '"trà: 15000 đ"' },
            { name: 'không có', expr: 'priceOf(mapOf("trà" to 15000), "bạc xỉu")', expect: '"Không có món bạc xỉu"' },
          ],
          hints: ['val p = menu[item] (kiểu Int?)', 'val p = menu[item] ?: return "Không có món $item"', 'return "$item: $p đ"'],
          solution: `fun priceOf(menu: Map<String, Int>, item: String): String {
    val p = menu[item] ?: return "Không có món $item"
    return "$item: $p đ"
}
`,
        },
        {
          id: 'c03-l02-e3', level: 1, title: 'Số chữ cái khác nhau',
          prompt: 'Viết `distinctLetters(s: String): Int` đếm số chữ cái khác nhau trong s (không phân biệt hoa thường, bỏ qua ký tự không phải chữ cái). Dùng `mutableSetOf`.',
          starter: `fun distinctLetters(s: String): Int {
    return 0
}
`,
          tests: [
            { name: 'Kotlin', expr: 'distinctLetters("Kotlin")', expect: '6' },
            { name: 'lặp lại', expr: 'distinctLetters("aAaa bB!")', expect: '2' },
            { name: 'không chữ', expr: 'distinctLetters("123 !?")', expect: '0' },
          ],
          hints: ['val seen = mutableSetOf<Char>()', 'for (c in s.lowercase()) if (c.isLetter()) seen.add(c)', 'return seen.size'],
          solution: `fun distinctLetters(s: String): Int {
    val seen = mutableSetOf<Char>()
    for (c in s.lowercase()) if (c.isLetter()) seen.add(c)
    return seen.size
}
`,
        },
      ],
      quiz: [
        { q: 'Kiểu của `mapOf("a" to 1)["b"]` là gì và giá trị là gì?', options: ['Int?, giá trị null', 'Int, giá trị 0', 'Ném lỗi khi chạy', 'Any, giá trị undefined'], answer: 0, explain: 'Đọc Map trả kiểu có thể null; không có key thì null.' },
        { q: '`setOf(3, 1, 3, 2).size` bằng bao nhiêu?', options: ['3', '4', '2', '1'], answer: 0, explain: 'Set loại phần tử trùng: {3, 1, 2}.' },
        { q: '`"a" to 1` là gì?', options: ['Một Pair("a", 1)', 'Một Map', 'Phép gán', 'Lỗi cú pháp'], answer: 0, explain: 'to là hàm tạo Pair, hay dùng để tạo Map.' },
      ],
    },

    // ---------------------------------------------------------------- 3.3
    {
      id: 'c03-l03',
      title: 'Lambda, it và tham chiếu hàm',
      minutes: 20,
      prereq: ['c03-l02'],
      concepts: ['lambda', 'it', 'function-type', 'higher-order', 'function-reference', 'trailing-lambda'],
      goals: [
        'Viết lambda { x -> x * 2 } và dùng it khi chỉ có một tham số',
        'Hiểu kiểu hàm (Int) -> Int và viết hàm nhận hàm khác (hàm bậc cao)',
        'Dùng cú pháp lambda đặt ngoài ngoặc và tham chiếu hàm ::',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const square = (x: number) => x * x;
[1, 2, 3].map(x => x * 2);
function apply(f: (n: number) => number, x: number) { return f(x); }`,
          kt: `val square = { x: Int -> x * x }
listOf(1, 2, 3).map { it * 2 }       // it = tham số duy nhất
fun apply(x: Int, f: (Int) -> Int) = f(x)
apply(5) { it + 1 }                  // lambda cuối đặt ngoài ngoặc`,
          note: 'Lambda viết trong `{ }`, tham số đặt trước `->`. Lambda chỉ có một tham số thì bỏ tên và gọi là `it`. Kiểu hàm viết `(Int) -> Int`. Nếu tham số **cuối cùng** là hàm, Kotlin cho đặt lambda ra ngoài ngoặc. Đây là lý do code Compose trông như `Column { … }`.',
        },
        {
          type: 'example',
          title: 'Hàm nhận hàm và trả về hàm',
          code: `fun isEven(n: Int) = n % 2 == 0
fun applyAll(xs: List<Int>, f: (Int) -> Int): List<Int> {
    val out = mutableListOf<Int>()
    for (x in xs) out.add(f(x))
    return out
}
fun adder(k: Int): (Int) -> Int = { it + k }

fun main() {
    println(applyAll(listOf(1, 2, 3)) { it * 10 })   // [10, 20, 30]
    val plus5 = adder(5)
    println(plus5(1))                                // 6
    println(listOf(1, 2, 3, 4).filter(::isEven))     // [2, 4]
}`,
          output: '[10, 20, 30]\n6\n[2, 4]',
        },
      ],
      exercises: [
        {
          id: 'c03-l03-e1', level: 1, title: 'Áp dụng hai lần',
          prompt: 'Viết `applyTwice(x: Int, f: (Int) -> Int): Int` trả về `f(f(x))`.',
          starter: `fun applyTwice(x: Int, f: (Int) -> Int): Int = x
`,
          tests: [
            { name: 'cộng 3', expr: 'applyTwice(1) { it + 3 }', expect: '7' },
            { name: 'nhân đôi', expr: 'applyTwice(5) { it * 2 }', expect: '20' },
          ],
          hints: ['Gọi hàm f như hàm thường: f(x)', 'Lần hai: f(f(x))', 'fun applyTwice(x: Int, f: (Int) -> Int) = f(f(x))'],
          solution: `fun applyTwice(x: Int, f: (Int) -> Int): Int = f(f(x))
`,
        },
        {
          id: 'c03-l03-e2', level: 2, title: 'Đếm theo điều kiện',
          prompt: 'Viết `countMatching(xs: List<Int>, pred: (Int) -> Boolean): Int` đếm số phần tử thỏa `pred`, dùng vòng lặp (chưa dùng `count { }`).',
          starter: `fun countMatching(xs: List<Int>, pred: (Int) -> Boolean): Int {
    return 0
}
`,
          tests: [
            { name: 'số chẵn', expr: 'countMatching(listOf(1, 2, 3, 4, 6)) { it % 2 == 0 }', expect: '3' },
            { name: 'lớn hơn 10', expr: 'countMatching(listOf(5, 15, 25)) { it > 10 }', expect: '2' },
            { name: 'rỗng', expr: 'countMatching(emptyList()) { true }', expect: '0' },
          ],
          hints: ['var n = 0', 'for (x in xs) if (pred(x)) n++', 'return n'],
          solution: `fun countMatching(xs: List<Int>, pred: (Int) -> Boolean): Int {
    var n = 0
    for (x in xs) if (pred(x)) n++
    return n
}
`,
        },
        {
          id: 'c03-l03-e3', level: 2, title: 'Hàm tạo hàm nhân',
          prompt: 'Viết `multiplier(k: Int): (Int) -> Int` trả về một hàm nhân đầu vào với k. Ví dụ `multiplier(3)(7)` → `21`.',
          starter: `fun multiplier(k: Int): (Int) -> Int = { it }
`,
          tests: [
            { name: 'nhân 3', expr: 'multiplier(3)(7)', expect: '21' },
            { name: 'nhân 0', expr: 'multiplier(0)(99)', expect: '0' },
            { name: 'dùng với map', expr: 'listOf(1, 2, 3).map(multiplier(10))', expect: 'listOf(10, 20, 30)' },
          ],
          hints: ['Kết quả là một lambda.', 'Bên trong lambda, it là đầu vào, k lấy từ tham số ngoài.', 'fun multiplier(k: Int): (Int) -> Int = { it * k }'],
          solution: `fun multiplier(k: Int): (Int) -> Int = { it * k }
`,
        },
      ],
      quiz: [
        { q: '`listOf(1, 2, 3).map { it * it }` cho kết quả gì?', options: ['[1, 4, 9]', '[2, 4, 6]', '14', '[1, 2, 3]'], answer: 0, explain: 'it là từng phần tử; bình phương từng số.' },
        { q: 'Kiểu của `{ x: Int, y: Int -> x + y }` là gì?', options: ['(Int, Int) -> Int', 'Int', '(Int) -> Int', 'Function'], answer: 0, explain: 'Hai tham số Int, trả về Int.' },
        { q: 'Vì sao viết được `apply(5) { it + 1 }` thay cho `apply(5, { it + 1 })`?', options: ['Lambda là tham số cuối nên được đặt ngoài ngoặc', 'Vì apply là từ khóa', 'Vì it đặc biệt', 'Không viết được'], answer: 0, explain: 'Quy tắc trailing lambda của Kotlin.' },
      ],
    },

    // ---------------------------------------------------------------- 3.4
    {
      id: 'c03-l04',
      title: 'filter, map, count, sum, any, all, first',
      minutes: 25,
      prereq: ['c03-l03'],
      concepts: ['filter', 'map-op', 'count-op', 'sum-sumOf', 'any-all-none', 'first-firstOrNull', 'joinToString'],
      goals: [
        'Biến đổi danh sách bằng chuỗi filter → map',
        'Tính tổng hợp bằng count, sumOf, any, all, none',
        'Lấy phần tử bằng firstOrNull { } và ghép chuỗi bằng joinToString',
      ],
      sections: [
        {
          type: 'compare',
          ts: `prices.filter(p => p > 20000).map(p => p * 0.9);
prices.reduce((a, b) => a + b, 0);
prices.some(p => p > 50000);  prices.every(p => p > 0);
prices.find(p => p > 30000);  names.join(", ");`,
          kt: `prices.filter { it > 20_000 }.map { it * 0.9 }
prices.sum()                  // hoặc sumOf { … }
prices.any { it > 50_000 };   prices.all { it > 0 }
prices.firstOrNull { it > 30_000 };  names.joinToString(", ")`,
          note: 'Tên hàm gần giống JavaScript: `some` → `any`, `every` → `all`, `find` → `firstOrNull`, `join` → `joinToString`. `first { }` (không có OrNull) ném lỗi khi không tìm thấy, nên thường dùng `firstOrNull`. Mỗi hàm trả về danh sách **mới**, không sửa danh sách gốc.',
        },
        {
          type: 'example',
          title: 'Chuỗi xử lý danh sách',
          code: `fun main() {
    val prices = listOf(15_000, 29_000, 45_000, 18_000, 60_000)
    val cheap = prices.filter { it < 30_000 }
    println(cheap)                                  // [15000, 29000, 18000]
    println(prices.count { it >= 45_000 })          // 2
    println(prices.sumOf { it / 1000 })             // 167
    println(prices.any { it > 50_000 })             // true
    println(prices.all { it > 10_000 })             // true
    println(prices.firstOrNull { it > 100_000 })    // null
    println(cheap.joinToString(" | ") { "\${it / 1000}k" })  // 15k | 29k | 18k
}`,
          output: '[15000, 29000, 18000]\n2\n167\ntrue\ntrue\nnull\n15k | 29k | 18k',
        },
      ],
      exercises: [
        {
          id: 'c03-l04-e1', level: 1, title: 'Bình phương số chẵn',
          prompt: 'Viết `evenSquares(xs: List<Int>): List<Int>` giữ số chẵn rồi bình phương, dùng `filter` và `map`.',
          starter: `fun evenSquares(xs: List<Int>): List<Int> = xs
`,
          tests: [
            { name: 'thường', expr: 'evenSquares(listOf(1, 2, 3, 4))', expect: 'listOf(4, 16)' },
            { name: 'không có số chẵn', expr: 'evenSquares(listOf(1, 3))', expect: 'emptyList<Int>()' },
            { name: 'số âm', expr: 'evenSquares(listOf(-2, 5))', expect: 'listOf(4)' },
          ],
          hints: ['xs.filter { it % 2 == 0 }', 'Nối tiếp .map { it * it }', 'fun evenSquares(xs: List<Int>) = xs.filter { it % 2 == 0 }.map { it * it }'],
          solution: `fun evenSquares(xs: List<Int>): List<Int> = xs.filter { it % 2 == 0 }.map { it * it }
`,
        },
        {
          id: 'c03-l04-e2', level: 2, title: 'Danh sách tên gọn gàng',
          prompt: 'Viết `cleanNames(csv: String): String`: tách theo dấu phẩy, bỏ khoảng trắng hai đầu, bỏ tên rỗng, viết hoa chữ đầu mỗi tên, nối lại bằng `", "`. Ví dụ `"  lan, , phước ,an "` → `"Lan, Phước, An"`.',
          starter: `fun cleanNames(csv: String): String = ""
`,
          tests: [
            { name: 'ví dụ', expr: 'cleanNames("  lan, , phước ,an ")', expect: '"Lan, Phước, An"' },
            { name: 'một tên', expr: 'cleanNames("minh")', expect: '"Minh"' },
            { name: 'rỗng', expr: 'cleanNames(" , ,")', expect: '""' },
          ],
          hints: ['csv.split(",").map { it.trim() }', '.filter { it.isNotEmpty() }.map { it.replaceFirstChar { c -> c.uppercaseChar() } }', '.joinToString(", ")'],
          solution: `fun cleanNames(csv: String): String = csv.split(",")
    .map { it.trim() }
    .filter { it.isNotEmpty() }
    .map { it.replaceFirstChar { c -> c.uppercaseChar() } }
    .joinToString(", ")
`,
        },
        {
          id: 'c03-l04-e3', level: 2, title: 'Kiểm giỏ hàng',
          prompt: 'Viết `cartSummary(prices: List<Int>): String` trả về `"<số món> món, tổng <tổng> đ"` và thêm `", có món trên 100000 đ"` nếu **có** món giá > 100_000. Giỏ rỗng → `"Giỏ hàng trống"`.',
          starter: `fun cartSummary(prices: List<Int>): String = ""
`,
          tests: [
            { name: 'thường', expr: 'cartSummary(listOf(20000, 35000))', expect: '"2 món, tổng 55000 đ"' },
            { name: 'có món đắt', expr: 'cartSummary(listOf(150000, 20000, 5000))', expect: '"3 món, tổng 175000 đ, có món trên 100000 đ"' },
            { name: 'rỗng', expr: 'cartSummary(emptyList())', expect: '"Giỏ hàng trống"' },
          ],
          hints: ['if (prices.isEmpty()) return "Giỏ hàng trống" (dùng thân hàm có ngoặc)', 'val base = "${prices.size} món, tổng ${prices.sum()} đ"', 'if (prices.any { it > 100_000 }) base + ", có món trên 100000 đ" else base'],
          solution: `fun cartSummary(prices: List<Int>): String {
    if (prices.isEmpty()) return "Giỏ hàng trống"
    val base = "\${prices.size} món, tổng \${prices.sum()} đ"
    return if (prices.any { it > 100_000 }) "$base, có món trên 100000 đ" else base
}
`,
        },
      ],
      quiz: [
        { q: '`listOf(3, 8, 1).firstOrNull { it > 5 }` trả về gì?', options: ['8', '[8]', 'true', 'null'], answer: 0, explain: 'Phần tử đầu tiên thỏa điều kiện.' },
        { q: 'Tương đương `Array.prototype.every` của JS là gì?', options: ['all { }', 'any { }', 'none { }', 'filter { }'], answer: 0, explain: 'all đúng khi mọi phần tử thỏa.' },
        { q: '`listOf(1, 2).map { it * 2 }` có làm thay đổi danh sách gốc không?', options: ['Không, trả về danh sách mới', 'Có, sửa trực tiếp', 'Chỉ khi là MutableList', 'Lỗi biên dịch'], answer: 0, explain: 'Các hàm này đều trả danh sách mới.' },
      ],
    },

    // ---------------------------------------------------------------- 3.5
    {
      id: 'c03-l05',
      title: 'Sắp xếp và gom nhóm: sortedBy, groupBy, associateBy, partition',
      minutes: 25,
      prereq: ['c03-l04'],
      concepts: ['sortedBy', 'sortedByDescending', 'groupBy', 'associateBy', 'partition', 'take-drop', 'maxByOrNull', 'distinct'],
      goals: [
        'Sắp xếp theo khóa bằng sortedBy / sortedByDescending',
        'Gom nhóm bằng groupBy, tạo Map tra cứu bằng associateBy',
        'Chia đôi danh sách bằng partition, lấy n phần tử bằng take',
      ],
      sections: [
        {
          type: 'text',
          md: 'Chưa học `data class` (chương 4), nên bài này dùng **Pair**: `"Lan" to 9` tạo `Pair<String, Int>`, đọc bằng `.first`, `.second`, hoặc tách luôn trong lambda: `{ (name, score) -> … }`.\n\n- `sortedBy { it.second }`: tăng dần theo khóa; `sortedByDescending` giảm dần. Bằng nhau thì giữ thứ tự cũ (sắp xếp ổn định).\n- `groupBy { khóa }` → `Map<Khóa, List<Phần tử>>`.\n- `associateBy { khóa }` → `Map<Khóa, Phần tử>` (khóa trùng thì phần tử sau đè phần tử trước).\n- `partition { điều kiện }` → `Pair(danh sách thỏa, danh sách không thỏa)`.\n- `take(n)`, `drop(n)`, `distinct()`, `maxByOrNull { }`.',
        },
        {
          type: 'example',
          title: 'Bảng điểm',
          code: `fun main() {
    val scores = listOf("Lan" to 8, "An" to 6, "Phước" to 9, "Minh" to 4)
    println(scores.sortedByDescending { it.second }.map { it.first })  // [Phước, Lan, An, Minh]
    val (pass, fail) = scores.partition { it.second >= 5 }
    println("\${pass.size} đậu, \${fail.size} rớt")                     // 3 đậu, 1 rớt
    println(scores.maxByOrNull { it.second }?.first)                     // Phước
    val byLetter = listOf("an", "anh", "bình").groupBy { it.first() }
    println(byLetter)                                                    // {a=[an, anh], b=[bình]}
    val lookup = scores.associateBy { it.first }
    println(lookup["Minh"]?.second)                                      // 4
}`,
          output: '[Phước, Lan, An, Minh]\n3 đậu, 1 rớt\nPhước\n{a=[an, anh], b=[bình]}\n4',
        },
      ],
      exercises: [
        {
          id: 'c03-l05-e1', level: 2, title: 'Top n học sinh',
          prompt: 'Viết `topStudents(scores: List<Pair<String, Int>>, n: Int): List<String>` trả về tên n bạn điểm cao nhất (bằng điểm thì giữ thứ tự ban đầu).',
          starter: `fun topStudents(scores: List<Pair<String, Int>>, n: Int): List<String> = emptyList()
`,
          tests: [
            { name: 'top 2', expr: 'topStudents(listOf("Lan" to 8, "An" to 6, "Phước" to 9), 2)', expect: 'listOf("Phước", "Lan")' },
            { name: 'bằng điểm', expr: 'topStudents(listOf("A" to 7, "B" to 9, "C" to 9), 2)', expect: 'listOf("B", "C")' },
            { name: 'n lớn hơn số bạn', expr: 'topStudents(listOf("A" to 1), 5)', expect: 'listOf("A")' },
          ],
          hints: ['scores.sortedByDescending { it.second }', '.take(n)', '.map { it.first }'],
          solution: `fun topStudents(scores: List<Pair<String, Int>>, n: Int): List<String> =
    scores.sortedByDescending { it.second }.take(n).map { it.first }
`,
        },
        {
          id: 'c03-l05-e2', level: 2, title: 'Gom từ theo chữ cái đầu',
          prompt: 'Viết `groupByInitial(words: List<String>): Map<Char, List<String>>`: bỏ từ rỗng, nhóm theo chữ cái đầu **viết hoa**, giữ nguyên từ.',
          starter: `fun groupByInitial(words: List<String>): Map<Char, List<String>> = emptyMap()
`,
          tests: [
            { name: 'thường', expr: 'groupByInitial(listOf("an", "Anh", "bình", "", "Bảo"))', expect: "mapOf('A' to listOf(\"an\", \"Anh\"), 'B' to listOf(\"bình\", \"Bảo\"))" },
            { name: 'rỗng', expr: 'groupByInitial(listOf("", ""))', expect: 'emptyMap<Char, List<String>>()' },
          ],
          hints: ['words.filter { it.isNotEmpty() }', '.groupBy { it.first().uppercaseChar() }', 'fun groupByInitial(words: List<String>) = words.filter { it.isNotEmpty() }.groupBy { it.first().uppercaseChar() }'],
          solution: `fun groupByInitial(words: List<String>): Map<Char, List<String>> =
    words.filter { it.isNotEmpty() }.groupBy { it.first().uppercaseChar() }
`,
        },
        {
          id: 'c03-l05-e3', level: 1, title: 'Đậu và rớt',
          prompt: 'Viết `passFail(scores: List<Int>): Pair<Int, Int>` trả về (số điểm ≥ 5, số điểm < 5) bằng `partition`.',
          starter: `fun passFail(scores: List<Int>): Pair<Int, Int> = 0 to 0
`,
          tests: [
            { name: 'thường', expr: 'passFail(listOf(7, 3, 5, 4, 10))', expect: '3 to 2' },
            { name: 'rỗng', expr: 'passFail(emptyList())', expect: '0 to 0' },
          ],
          hints: ['val (pass, fail) = scores.partition { it >= 5 }', 'Trả về Pair bằng to', 'return pass.size to fail.size'],
          solution: `fun passFail(scores: List<Int>): Pair<Int, Int> {
    val (pass, fail) = scores.partition { it >= 5 }
    return pass.size to fail.size
}
`,
        },
      ],
      quiz: [
        { q: '`listOf("bb", "a", "ccc").sortedBy { it.length }` cho kết quả gì?', options: ['[a, bb, ccc]', '[ccc, bb, a]', '[a, bb, ccc] nhưng danh sách gốc cũng đổi', '[bb, a, ccc]'], answer: 0, explain: 'Sắp tăng dần theo độ dài, trả danh sách mới.' },
        { q: 'Kiểu kết quả của `listOf("an", "bo").groupBy { it.first() }` là gì?', options: ['Map<Char, List<String>>', 'Map<Char, String>', 'List<List<String>>', 'Set<Char>'], answer: 0, explain: 'groupBy gom nhiều phần tử cùng khóa vào một List.' },
        { q: '`partition` trả về gì?', options: ['Pair gồm danh sách thỏa và danh sách không thỏa', 'Một danh sách đã lọc', 'Map<Boolean, List>', 'Số lượng phần tử thỏa'], answer: 0, explain: 'Hay viết val (a, b) = xs.partition { … }.' },
      ],
    },

    // ---------------------------------------------------------------- 3.6
    {
      id: 'c03-l06',
      title: 'fold, reduce và tự viết hàm bậc cao',
      minutes: 20,
      prereq: ['c03-l05'],
      concepts: ['fold', 'reduce', 'runningFold', 'buildList'],
      goals: [
        'Cộng dồn với giá trị khởi đầu bằng fold, phân biệt với reduce',
        'Tính chuỗi giá trị tích lũy bằng runningFold',
        'Tự viết hàm bậc cao như map/filter để hiểu chúng chạy thế nào',
      ],
      sections: [
        {
          type: 'compare',
          ts: `nums.reduce((acc, x) => acc + x, 0);  // có giá trị đầu
nums.reduce((acc, x) => acc + x);     // không có: lỗi nếu rỗng`,
          kt: `nums.fold(0) { acc, x -> acc + x }     // giống reduce có giá trị đầu
nums.reduce { acc, x -> acc + x }     // ném lỗi nếu danh sách rỗng`,
          note: '`fold(giá trị đầu) { tích lũy, phần tử -> tích lũy mới }` an toàn với danh sách rỗng và cho kết quả **khác kiểu** với phần tử (ví dụ fold List<Int> thành String). `reduce` lấy phần tử đầu làm giá trị khởi đầu, danh sách rỗng thì ném lỗi.',
        },
        {
          type: 'example',
          title: 'fold, runningFold và buildList',
          code: `fun main() {
    val xs = listOf(5, -2, 10)
    println(xs.fold(0) { acc, x -> acc + x })              // 13
    println(xs.fold("") { acc, x -> acc + "[$x]" })        // [5][-2][10]
    println(xs.runningFold(100) { bal, x -> bal + x })     // [100, 105, 103, 113]
    val doubled = buildList { for (x in xs) add(x * 2) }
    println(doubled)                                       // [10, -4, 20]
}`,
          output: '13\n[5][-2][10]\n[100, 105, 103, 113]\n[10, -4, 20]',
        },
      ],
      exercises: [
        {
          id: 'c03-l06-e1', level: 1, title: 'Tích các số',
          prompt: 'Viết `product(xs: List<Int>): Long` trả về tích các phần tử bằng `fold` (danh sách rỗng → 1). Dùng Long để không tràn số.',
          starter: `fun product(xs: List<Int>): Long = 0L
`,
          tests: [
            { name: 'thường', expr: 'product(listOf(2, 3, 4))', expect: '24L' },
            { name: 'rỗng', expr: 'product(emptyList())', expect: '1L' },
            { name: 'số lớn', expr: 'product(listOf(100000, 100000))', expect: '10000000000L' },
          ],
          hints: ['Giá trị đầu là 1L (Long).', 'xs.fold(1L) { acc, x -> acc * x }', 'acc là Long, x là Int: Long * Int ra Long.'],
          solution: `fun product(xs: List<Int>): Long = xs.fold(1L) { acc, x -> acc * x }
`,
        },
        {
          id: 'c03-l06-e2', level: 2, title: 'Số dư tài khoản',
          prompt: 'Viết `balances(start: Int, transactions: List<Int>): List<Int>` trả về số dư sau **mỗi** giao dịch (không gồm số dư ban đầu). Ví dụ start 100, giao dịch [50, -30] → [150, 120].',
          starter: `fun balances(start: Int, transactions: List<Int>): List<Int> = emptyList()
`,
          tests: [
            { name: 'thường', expr: 'balances(100, listOf(50, -30))', expect: 'listOf(150, 120)' },
            { name: 'không giao dịch', expr: 'balances(10, emptyList())', expect: 'emptyList<Int>()' },
          ],
          hints: ['runningFold(start) { bal, x -> bal + x } trả về cả số dư ban đầu.', 'Bỏ phần tử đầu bằng .drop(1)', 'transactions.runningFold(start) { bal, x -> bal + x }.drop(1)'],
          solution: `fun balances(start: Int, transactions: List<Int>): List<Int> =
    transactions.runningFold(start) { bal, x -> bal + x }.drop(1)
`,
        },
        {
          id: 'c03-l06-e3', level: 2, title: 'Tự viết map',
          prompt: 'Viết `myMap(xs: List<Int>, f: (Int) -> String): List<String>` hoạt động giống `xs.map(f)` nhưng **không dùng** `map`. Dùng `buildList` hoặc MutableList.',
          starter: `fun myMap(xs: List<Int>, f: (Int) -> String): List<String> = emptyList()
`,
          tests: [
            { name: 'đổi sang chuỗi', expr: 'myMap(listOf(1, 2)) { "#$it" }', expect: 'listOf("#1", "#2")' },
            { name: 'rỗng', expr: 'myMap(emptyList()) { "x" }', expect: 'emptyList<String>()' },
          ],
          hints: ['buildList { … }', 'for (x in xs) add(f(x))', 'fun myMap(xs: List<Int>, f: (Int) -> String) = buildList { for (x in xs) add(f(x)) }'],
          solution: `fun myMap(xs: List<Int>, f: (Int) -> String): List<String> = buildList {
    for (x in xs) add(f(x))
}
`,
        },
      ],
      quiz: [
        { q: '`emptyList<Int>().reduce { a, b -> a + b }` thì sao?', options: ['Ném lỗi khi chạy (danh sách rỗng)', 'Trả về 0', 'Trả về null', 'Lỗi biên dịch'], answer: 0, explain: 'reduce cần ít nhất một phần tử; dùng fold khi có thể rỗng.' },
        { q: '`listOf(1, 2, 3).fold(10) { acc, x -> acc - x }` bằng bao nhiêu?', options: ['4', '-4', '6', '10'], answer: 0, explain: '10 - 1 - 2 - 3 = 4.' },
        { q: 'Ưu điểm của fold so với reduce?', options: ['Có giá trị đầu, an toàn với danh sách rỗng, kết quả có thể khác kiểu', 'Chạy nhanh gấp đôi', 'Sửa trực tiếp danh sách gốc', 'Không có ưu điểm'], answer: 0, explain: 'Ví dụ fold List<Int> thành String.' },
      ],
    },

    // ---------------------------------------------------------------- 3.7
    {
      id: 'c03-l07',
      title: 'Sequence: khi nào lười tính có lợi',
      minutes: 15,
      prereq: ['c03-l06'],
      concepts: ['sequence', 'asSequence', 'generateSequence', 'lazy-evaluation'],
      goals: [
        'Hiểu List xử lý từng bước cho cả danh sách, còn Sequence xử lý từng phần tử và dừng sớm',
        'Tạo dãy vô hạn bằng generateSequence và cắt bằng take',
        'Biết khi nào nên dùng asSequence()',
      ],
      sections: [
        {
          type: 'text',
          md: 'Với `List`, `xs.filter { … }.map { … }.take(3)` chạy `filter` cho **toàn bộ** danh sách, tạo danh sách mới, rồi mới `map`… Với **Sequence** (`xs.asSequence()`), từng phần tử đi qua cả chuỗi bước, đủ 3 phần tử thì dừng. Sequence chỉ thực sự chạy khi gặp bước kết thúc như `toList()`, `first()`, `sum()`.\n\nNên dùng Sequence khi danh sách rất lớn mà chỉ cần vài phần tử đầu, hoặc khi dãy là vô hạn (`generateSequence`). Danh sách nhỏ thì List đơn giản hơn và đủ nhanh.',
        },
        {
          type: 'example',
          title: 'Đếm số bước thật sự chạy',
          code: `fun main() {
    var steps = 0
    val first = (1..1_000_000).asSequence()
        .map { steps++; it * it }
        .filter { it % 7 == 0 }
        .take(2)
        .toList()
    println(first)          // [49, 196]
    println(steps)          // 14: chỉ tính đến số 14
    val powers = generateSequence(1) { it * 2 }.take(5).toList()
    println(powers)         // [1, 2, 4, 8, 16]
}`,
          output: '[49, 196]\n14\n[1, 2, 4, 8, 16]',
        },
      ],
      exercises: [
        {
          id: 'c03-l07-e1', level: 2, title: 'Bình phương đầu tiên vượt ngưỡng',
          prompt: 'Viết `squaresAbove(limit: Int, n: Int): List<Int>` trả về n số chính phương đầu tiên **lớn hơn** limit (1, 4, 9, 16…), dùng `generateSequence`.',
          starter: `fun squaresAbove(limit: Int, n: Int): List<Int> = emptyList()
`,
          tests: [
            { name: 'thường', expr: 'squaresAbove(10, 3)', expect: 'listOf(16, 25, 36)' },
            { name: 'từ 0', expr: 'squaresAbove(0, 2)', expect: 'listOf(1, 4)' },
          ],
          hints: ['generateSequence(1) { it + 1 } tạo 1, 2, 3, …', '.map { it * it }.filter { it > limit }', '.take(n).toList()'],
          solution: `fun squaresAbove(limit: Int, n: Int): List<Int> =
    generateSequence(1) { it + 1 }.map { it * it }.filter { it > limit }.take(n).toList()
`,
        },
        {
          id: 'c03-l07-e2', level: 3, title: 'Số bước Collatz',
          prompt: 'Dãy Collatz: chẵn thì chia 2, lẻ thì nhân 3 cộng 1, dừng khi tới 1. Viết `collatzSteps(n: Int): Int` đếm số bước để từ n về 1 (n ≥ 1). Dùng `generateSequence(n) { … }` trả `null` khi tới 1 để dừng dãy.',
          starter: `fun collatzSteps(n: Int): Int = 0
`,
          tests: [
            { name: 'n = 6', expr: 'collatzSteps(6)', expect: '8' },
            { name: 'n = 1', expr: 'collatzSteps(1)', expect: '0' },
            { name: 'n = 27', expr: 'collatzSteps(27)', expect: '111', hidden: true },
          ],
          hints: ['generateSequence(n) { if (it == 1) null else if (it % 2 == 0) it / 2 else 3 * it + 1 }', 'Dãy gồm cả n và số 1 cuối cùng.', 'Số bước = số phần tử - 1: .count() - 1'],
          solution: `fun collatzSteps(n: Int): Int =
    generateSequence(n) { if (it == 1) null else if (it % 2 == 0) it / 2 else 3 * it + 1 }.count() - 1
`,
        },
      ],
      quiz: [
        { q: 'Sequence thực sự tính khi nào?', options: ['Khi gặp bước kết thúc như toList(), first(), sum()', 'Ngay khi gọi map', 'Khi tạo bằng asSequence', 'Không bao giờ'], answer: 0, explain: 'Các bước trung gian chỉ được ghi lại, chạy khi cần kết quả.' },
        { q: 'Trường hợp nào nên dùng Sequence?', options: ['Danh sách rất lớn hoặc vô hạn mà chỉ cần vài phần tử đầu', 'Mọi danh sách', 'Danh sách 5 phần tử', 'Khi cần sửa danh sách gốc'], answer: 0, explain: 'Danh sách nhỏ dùng List cho đơn giản.' },
      ],
    },

    // ---------------------------------------------------------------- 3.8
    {
      id: 'c03-l08',
      title: 'Scope function: let, apply, also, run, with',
      minutes: 20,
      prereq: ['c03-l07'],
      concepts: ['let', 'apply', 'also', 'run', 'with'],
      goals: [
        'Phân biệt 5 scope function theo hai câu hỏi: gọi đối tượng là it hay this, trả về đối tượng hay kết quả khối',
        'Dùng apply để cấu hình đối tượng, also để làm thêm việc phụ (log)',
        'Dùng run/with để tính một kết quả từ đối tượng',
      ],
      sections: [
        {
          type: 'text',
          md: 'Cả 5 hàm đều chạy một khối với một đối tượng. Khác nhau ở **hai điểm**:\n- `let`: gọi đối tượng là `it`, trả về **kết quả khối**. Hay dùng với `?.let { }`.\n- `also`: `it`, trả về **chính đối tượng**. Dùng làm việc phụ như ghi log.\n- `apply`: `this`, trả về **chính đối tượng**. Dùng cấu hình đối tượng, ví dụ `Intent(…).apply { putExtra(…) }` trong Android.\n- `run`: `this`, trả về **kết quả khối**.\n- `with(x) { }`: như `run` nhưng viết `with(đối tượng)`.\n\nVới `this`, có thể gọi thẳng thuộc tính/hàm của đối tượng mà không cần ghi `this.`.',
        },
        {
          type: 'example',
          title: 'Năm hàm cạnh nhau',
          code: `fun main() {
    val list = mutableListOf(3, 1).apply { add(2); sort() }       // apply: trả list
    println(list)                                                 // [1, 2, 3]
    val doubled = list.map { it * 2 }.also { println("log: $it") }  // also: trả chính nó
    val total = with(doubled) { sum() + size }                    // with: kết quả khối
    println(total)                                                // 12 + 3 = 15
    val label = "kotlin".let { it.uppercase() + "!" }             // let: kết quả khối
    println(label)                                                // KOTLIN!
    val len = "abc".run { length * 10 }                           // run: this là chuỗi
    println(len)                                                  // 30
}`,
          output: '[1, 2, 3]\nlog: [2, 4, 6]\n15\nKOTLIN!\n30',
        },
      ],
      exercises: [
        {
          id: 'c03-l08-e1', level: 1, title: 'Cấu hình bằng apply',
          prompt: 'Viết `profile(name: String, age: Int): MutableMap<String, String>` dùng `mutableMapOf<String, String>().apply { … }` để có hai khóa: `"name"` → name, `"age"` → age dạng chuỗi.',
          starter: `fun profile(name: String, age: Int): MutableMap<String, String> = mutableMapOf()
`,
          tests: [
            { name: 'đủ khóa', expr: 'profile("Lan", 21)', expect: 'mutableMapOf("name" to "Lan", "age" to "21")' },
          ],
          hints: ['Trong apply, this là map: gọi put("name", name)', 'put("age", age.toString())', 'mutableMapOf<String, String>().apply { put("name", name); put("age", age.toString()) }'],
          solution: `fun profile(name: String, age: Int): MutableMap<String, String> =
    mutableMapOf<String, String>().apply {
        put("name", name)
        put("age", age.toString())
    }
`,
        },
        {
          id: 'c03-l08-e2', level: 2, title: 'Ghi log bằng also',
          prompt: 'Viết `doubleAndLog(x: Int, log: MutableList<String>): Int` trả về `x * 2` và dùng `also` để thêm vào log dòng `"nhân đôi <x> -> <kết quả>"`.',
          starter: `fun doubleAndLog(x: Int, log: MutableList<String>): Int = x * 2
`,
          tests: [
            { name: 'giá trị và log', expr: 'run { val log = mutableListOf<String>(); doubleAndLog(5, log) to log }', expect: '10 to listOf("nhân đôi 5 -> 10")' },
          ],
          hints: ['(x * 2).also { … }', 'Trong also, it là kết quả x * 2.', '(x * 2).also { log.add("nhân đôi $x -> $it") }'],
          solution: `fun doubleAndLog(x: Int, log: MutableList<String>): Int =
    (x * 2).also { log.add("nhân đôi $x -> $it") }
`,
        },
        {
          id: 'c03-l08-e3', level: 1, title: 'Tóm tắt bằng with',
          prompt: 'Viết `describe(xs: List<Int>): String` dùng `with(xs) { … }` trả về `"n=<số phần tử>, tổng=<tổng>, lớn nhất=<max hoặc ->"`.',
          starter: `fun describe(xs: List<Int>): String = ""
`,
          tests: [
            { name: 'thường', expr: 'describe(listOf(4, 9, 1))', expect: '"n=3, tổng=14, lớn nhất=9"' },
            { name: 'rỗng', expr: 'describe(emptyList())', expect: '"n=0, tổng=0, lớn nhất=-"' },
          ],
          hints: ['Trong with(xs), gọi thẳng size, sum(), maxOrNull()', 'maxOrNull() có thể null: dùng ?: "-"', 'with(xs) { "n=$size, tổng=${sum()}, lớn nhất=${maxOrNull() ?: "-"}" }'],
          solution: `fun describe(xs: List<Int>): String = with(xs) {
    "n=$size, tổng=\${sum()}, lớn nhất=\${maxOrNull() ?: "-"}"
}
`,
        },
      ],
      quiz: [
        { q: 'Hàm nào trả về **chính đối tượng** và gọi đối tượng là `this`?', options: ['apply', 'let', 'run', 'also'], answer: 0, explain: 'apply: this + trả đối tượng. also: it + trả đối tượng.' },
        { q: '`val n = "abc".let { it.length }`: n bằng gì?', options: ['3', '"abc"', 'Unit', 'null'], answer: 0, explain: 'let trả về kết quả của khối.' },
        { q: 'Khi cần ghi log giữa chuỗi xử lý mà không đổi giá trị, dùng hàm nào?', options: ['also', 'apply', 'run', 'with'], answer: 0, explain: 'also trả lại chính giá trị, khối chỉ làm việc phụ.' },
      ],
    },
  ],

  project: {
    id: 'c03-project',
    title: 'Project chương 3: Thống kê điểm lớp',
    prompt: 'Dữ liệu là các dòng `"Tên;điểm"`. Viết `classReport(lines: List<String>): String`:\n- Bỏ qua dòng sai: thiếu dấu `;`, tên rỗng, điểm không phải số thực, hoặc điểm ngoài 0..10.\n- Không có dòng hợp lệ → `"Không có dữ liệu hợp lệ"`.\n- Ngược lại trả về `"<n> bạn, TB <trung bình làm tròn 1 chữ số>, cao nhất <tên> (<điểm>), dưới 5: <số bạn>"`.\n- Làm tròn: `Math.round(x * 10) / 10.0`. Bằng điểm cao nhất thì lấy bạn đứng trước.',
    starter: `fun classReport(lines: List<String>): String = ""
`,
    tests: [
      { name: 'thường', expr: 'classReport(listOf("Lan;8.5", "An;4", "Phước;9.5", "Minh;6"))', expect: '"4 bạn, TB 7.0, cao nhất Phước (9.5), dưới 5: 1"' },
      { name: 'có dòng sai', expr: 'classReport(listOf("Lan;8", "Sai dòng", ";7", "Bình;abc", "Hà;11", "Cúc;5.25"))', expect: '"2 bạn, TB 6.6, cao nhất Lan (8.0), dưới 5: 0"' },
      { name: 'bằng điểm', expr: 'classReport(listOf("A;9", "B;9"))', expect: '"2 bạn, TB 9.0, cao nhất A (9.0), dưới 5: 0"' },
      { name: 'không hợp lệ', expr: 'classReport(listOf("x", "y;", "z;20"))', expect: '"Không có dữ liệu hợp lệ"' },
    ],
    hints: [
      'Đọc từng dòng thành Pair<String, Double>?: val parts = line.split(";"); if (parts.size != 2) null else …; dùng mapNotNull { } để bỏ dòng null.',
      'val best = valid.maxByOrNull { it.second } ?: return "Không có dữ liệu hợp lệ" (danh sách rỗng thì maxByOrNull trả null); val avg = valid.map { it.second }.average()',
      'Đếm dưới 5: valid.count { it.second < 5 }. Làm tròn: Math.round(avg * 10) / 10.0',
    ],
    solution: `fun classReport(lines: List<String>): String {
    val valid = lines.mapNotNull { line ->
        val parts = line.split(";")
        if (parts.size != 2) return@mapNotNull null
        val name = parts[0].trim()
        val score = parts[1].trim().toDoubleOrNull()
        if (name.isEmpty() || score == null || score !in 0.0..10.0) null else name to score
    }
    val best = valid.maxByOrNull { it.second } ?: return "Không có dữ liệu hợp lệ"
    val avg = Math.round(valid.map { it.second }.average() * 10) / 10.0
    val below = valid.count { it.second < 5 }
    return "\${valid.size} bạn, TB $avg, cao nhất \${best.first} (\${best.second}), dưới 5: $below"
}
`,
  },
};
