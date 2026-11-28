/* Xưởng Kotlin · Chương 1: Kotlin cho người đã biết TypeScript.
   Nguồn soạn bài (file này) → node scripts/build-kotlin.js → data/kotlin/lessons/c01.json.
   Quy ước:
   - Chữ trong "md" là Markdown rút gọn: đoạn văn, **đậm**, `code`, danh sách "- ".
   - Trong template literal của JS phải viết \${…} cho chuỗi template của Kotlin.
   - Bài tập: tests dạng biểu thức { expr, expect } (expect là biểu thức Kotlin) hoặc chương trình { stdin, stdout }.
     solution phải đạt hết test; script build sẽ biên dịch và chạy thật để kiểm.
   - Câu hỏi chỉ dùng kiến thức đã học tới bài đó (xem "concepts" và "prereq"). */
'use strict';

module.exports = {
  id: 'c01',
  part: 'kotlin',
  no: 1,
  title: 'Khởi động: Kotlin cho người đã biết TypeScript',
  summary: 'Viết và chạy chương trình Kotlin, khai báo biến, viết hàm, rẽ nhánh, vòng lặp và xử lý chuỗi. Mỗi bài đặt cạnh cách bạn đã viết trong TypeScript để học nhanh hơn.',
  lessons: [
    // ---------------------------------------------------------------- 1.1
    {
      id: 'c01-l01',
      title: 'Chương trình Kotlin đầu tiên',
      minutes: 15,
      prereq: [],
      concepts: ['main', 'println', 'string-template', 'comment'],
      goals: [
        'Viết hàm main() là điểm bắt đầu của chương trình',
        'In ra màn hình bằng println() và print()',
        'Ghép biến vào chuỗi bằng $ten và ${biểu thức}',
      ],
      sections: [
        { type: 'text', md: 'Một chương trình Kotlin chạy từ hàm **`main`**. Không cần dấu `;` cuối dòng, không cần class bao ngoài như Java. Kotlin chạy trên máy ảo Java (JVM), nên app Android viết bằng Kotlin dùng được mọi thư viện Java.' },
        {
          type: 'compare',
          ts: `const name = "Phước";
console.log(\`Xin chào, \${name}!\`);
console.log(\`Tên có \${name.length} ký tự\`);`,
          kt: `fun main() {
    val name = "Phước"
    println("Xin chào, $name!")
    println("Tên có \${name.length} ký tự")
}`,
          note: 'Chuỗi template của Kotlin dùng dấu nháy kép bình thường. `$name` cho một biến, `${...}` khi bên trong là biểu thức (gọi thuộc tính, phép tính…). TypeScript cần dấu backtick, Kotlin thì không.',
        },
        {
          type: 'example',
          title: 'println và print',
          code: `fun main() {
    print("Không xuống dòng. ")
    println("Xuống dòng rồi")
    println("1 + 2 = \${1 + 2}")
    // Chú thích một dòng
    /* Chú thích
       nhiều dòng */
    println("Giá: \\$100") // muốn in dấu $ thì viết \\$
}`,
          output: 'Không xuống dòng. Xuống dòng rồi\n1 + 2 = 3\nGiá: $100',
        },
        { type: 'tip', md: '**Mẹo đọc lỗi:** khi biên dịch lỗi, Trạm học gạch đỏ đúng dòng. Đọc dòng thông báo tiếng Anh trước (ví dụ `Unresolved reference` nghĩa là "chưa khai báo tên này"), rồi xem gợi ý tiếng Việt ngay bên dưới.' },
      ],
      exercises: [
        {
          id: 'c01-l01-e1',
          level: 1,
          title: 'In lời chào',
          prompt: 'Viết hàm `main()` in ra đúng một dòng: `Xin chào, Trạm học!`',
          starter: `fun main() {
    // In lời chào ở đây
}
`,
          tests: [{ name: 'in đúng câu chào', stdin: '', stdout: 'Xin chào, Trạm học!' }],
          hints: ['Dùng println("...") để in một dòng.', 'Nội dung phải giống hệt, kể cả dấu phẩy và dấu chấm than.', 'println("Xin chào, Trạm học!")'],
          solution: `fun main() {
    println("Xin chào, Trạm học!")
}
`,
        },
        {
          id: 'c01-l01-e2',
          level: 1,
          title: 'Lời chào theo tên',
          prompt: 'Hoàn thành hàm `greet(name)` trả về chuỗi `Xin chào, <tên>!`. Ví dụ `greet("Lan")` trả về `"Xin chào, Lan!"`. (Cách viết hàm sẽ học kỹ ở bài 3; ở đây chỉ cần sửa dòng `return`.)',
          starter: `fun greet(name: String): String {
    return ""
}
`,
          tests: [
            { name: 'Lan', expr: 'greet("Lan")', expect: '"Xin chào, Lan!"' },
            { name: 'tên có dấu', expr: 'greet("Phước")', expect: '"Xin chào, Phước!"' },
            { name: 'tên rỗng', expr: 'greet("")', expect: '"Xin chào, !"', hidden: true },
          ],
          hints: ['Dùng chuỗi template: "Xin chào, $name!"', 'Không cần cộng chuỗi bằng dấu +.', 'return "Xin chào, $name!"'],
          solution: `fun greet(name: String): String {
    return "Xin chào, $name!"
}
`,
        },
        {
          id: 'c01-l01-e3',
          level: 2,
          title: 'Giới thiệu bản thân',
          prompt: 'Hoàn thành `introduce(name, age)` trả về `Mình là <tên>, <tuổi> tuổi. Năm sau mình <tuổi+1> tuổi.` Ví dụ `introduce("Lan", 21)` → `"Mình là Lan, 21 tuổi. Năm sau mình 22 tuổi."`',
          starter: `fun introduce(name: String, age: Int): String {
    return ""
}
`,
          tests: [
            { name: 'Lan 21', expr: 'introduce("Lan", 21)', expect: '"Mình là Lan, 21 tuổi. Năm sau mình 22 tuổi."' },
            { name: 'Phước 22', expr: 'introduce("Phước", 22)', expect: '"Mình là Phước, 22 tuổi. Năm sau mình 23 tuổi."' },
          ],
          hints: ['$age chèn được biến, còn age + 1 là biểu thức.', 'Biểu thức trong chuỗi phải nằm trong ${ }.', '"Mình là $name, $age tuổi. Năm sau mình ${age + 1} tuổi."'],
          solution: `fun introduce(name: String, age: Int): String {
    return "Mình là $name, $age tuổi. Năm sau mình \${age + 1} tuổi."
}
`,
        },
      ],
      quiz: [
        { q: 'Đoạn sau in ra gì?', code: `val n = 3
println("n + 1 = $n + 1")`, options: ['n + 1 = 3 + 1', 'n + 1 = 4', 'n + 1 = $n + 1', 'Lỗi biên dịch'], answer: 0, explain: '`$n` chỉ chèn biến n; phần "+ 1" là chữ bình thường. Muốn tính thì viết `${n + 1}`.' },
        { q: 'Chương trình Kotlin bắt đầu chạy từ đâu?', options: ['Hàm main()', 'Dòng đầu tiên của file', 'Class trùng tên file', 'Hàm start()'], answer: 0, explain: 'Điểm bắt đầu là `fun main()`. Không cần class bao ngoài.' },
        { q: 'Khác biệt giữa print và println?', options: ['println xuống dòng sau khi in, print thì không', 'print in ra file, println in ra màn hình', 'Không khác gì nhau', 'println chỉ in được chuỗi'], answer: 0, explain: 'println = print + xuống dòng.' },
      ],
    },

    // ---------------------------------------------------------------- 1.2
    {
      id: 'c01-l02',
      title: 'Biến và kiểu dữ liệu: val, var, Int, Double…',
      minutes: 20,
      prereq: ['c01-l01'],
      concepts: ['val', 'var', 'type-inference', 'int', 'double', 'long', 'boolean', 'char', 'conversion', 'integer-division'],
      goals: [
        'Chọn đúng val (không gán lại) và var (gán lại được)',
        'Biết các kiểu cơ bản Int, Long, Double, Boolean, Char, String',
        'Tránh bẫy chia số nguyên và chuyển kiểu bằng toDouble(), toInt()…',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const pi = 3.14;      // không gán lại
let count = 0;        // gán lại được
count = count + 1;
console.log(7 / 2);   // 3.5`,
          kt: `val pi = 3.14         // không gán lại
var count = 0         // gán lại được
count = count + 1
println(7 / 2)        // 3  (chia số nguyên!)
println(7 / 2.0)      // 3.5`,
          note: '`val` giống `const`, `var` giống `let`. Kotlin tự suy ra kiểu (`3.14` là Double, `0` là Int), nhưng khác TypeScript ở chỗ có nhiều kiểu số: chia hai số Int ra Int, bỏ phần thập phân.',
        },
        {
          type: 'text',
          md: 'Các kiểu hay dùng:\n- `Int`: số nguyên 32 bit (khoảng ±2,1 tỉ). `Long`: số nguyên lớn, viết `3_000_000_000L`.\n- `Double`: số thực. `Boolean`: `true`/`false`. `Char`: một ký tự `\'A\'`. `String`: chuỗi `"A"`.\n- Ghi rõ kiểu khi cần: `val price: Int = 45_000` (dấu `_` chỉ để dễ đọc).\n\nKotlin **không tự đổi kiểu số**: gán Int cho biến Long là lỗi. Đổi bằng `toLong()`, `toDouble()`, `toInt()` (bỏ phần thập phân), `toString()`.',
        },
        {
          type: 'example',
          title: 'Chia số nguyên, chia lấy dư, đổi kiểu',
          code: `fun main() {
    val total = 125
    println(total / 60)       // 2 (phút)
    println(total % 60)       // 5 (giây còn dư)
    val a = 7
    val b = 2
    println(a / b)            // 3
    println(a.toDouble() / b) // 3.5
    val big: Long = a.toLong() * 1_000_000_000
    println(big)
    println(9.99.toInt())     // 9
}`,
          output: '2\n5\n3\n3.5\n7000000000\n9',
        },
        { type: 'warn', md: '**Bẫy hay gặp:** `(a + b) / 2` với a, b là Int sẽ mất phần .5. Viết `(a + b) / 2.0` hoặc đổi một vế sang Double.' },
      ],
      exercises: [
        {
          id: 'c01-l02-e1', level: 1, title: 'Điểm trung bình',
          prompt: 'Hoàn thành `average(a, b)` trả về trung bình cộng của hai số nguyên, có phần thập phân. Ví dụ `average(7, 8)` → `7.5`.',
          starter: `fun average(a: Int, b: Int): Double {
    return 0.0
}
`,
          tests: [
            { name: '7 và 8', expr: 'average(7, 8)', expect: '7.5' },
            { name: '1 và 2', expr: 'average(1, 2)', expect: '1.5' },
            { name: 'số âm', expr: 'average(-3, 4)', expect: '0.5', hidden: true },
          ],
          hints: ['(a + b) / 2 là chia số nguyên, sẽ mất .5.', 'Chia cho 2.0 để ra Double.', 'return (a + b) / 2.0'],
          solution: `fun average(a: Int, b: Int): Double {
    return (a + b) / 2.0
}
`,
        },
        {
          id: 'c01-l02-e2', level: 2, title: 'Đổi giây ra phút',
          prompt: 'Hoàn thành `formatDuration(totalSeconds)` trả về dạng `"<phút> phút <giây> giây"`. Ví dụ `formatDuration(125)` → `"2 phút 5 giây"`.',
          starter: `fun formatDuration(totalSeconds: Int): String {
    return ""
}
`,
          tests: [
            { name: '125 giây', expr: 'formatDuration(125)', expect: '"2 phút 5 giây"' },
            { name: 'tròn phút', expr: 'formatDuration(180)', expect: '"3 phút 0 giây"' },
            { name: 'dưới 1 phút', expr: 'formatDuration(59)', expect: '"0 phút 59 giây"', hidden: true },
          ],
          hints: ['Số phút = totalSeconds / 60 (chia số nguyên).', 'Số giây còn lại = totalSeconds % 60.', 'return "${totalSeconds / 60} phút ${totalSeconds % 60} giây"'],
          solution: `fun formatDuration(totalSeconds: Int): String {
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    return "$minutes phút $seconds giây"
}
`,
        },
        {
          id: 'c01-l02-e3', level: 2, title: 'Độ C sang độ F',
          prompt: 'Hoàn thành `toFahrenheit(c)` theo công thức F = C × 9 / 5 + 32. Ví dụ `toFahrenheit(100.0)` → `212.0`.',
          starter: `fun toFahrenheit(c: Double): Double {
    return 0.0
}
`,
          tests: [
            { name: '100 độ', expr: 'toFahrenheit(100.0)', expect: '212.0' },
            { name: '0 độ', expr: 'toFahrenheit(0.0)', expect: '32.0' },
            { name: '37.5 độ', expr: 'toFahrenheit(37.5)', expect: '99.5' },
          ],
          hints: ['c là Double nên c * 9 / 5 không bị chia số nguyên.', 'Nhớ cộng 32 sau cùng.', 'return c * 9 / 5 + 32'],
          solution: `fun toFahrenheit(c: Double): Double = c * 9 / 5 + 32
`,
        },
      ],
      quiz: [
        { q: 'Dòng nào gây lỗi biên dịch?', code: `val a = 5
var b = 6
b = 7
a = 8`, options: ['a = 8', 'b = 7', 'var b = 6', 'Không dòng nào'], answer: 0, explain: '`val` không gán lại được.' },
        { q: '`println(10 / 4)` in ra gì?', options: ['2', '2.5', '3', '2.0'], answer: 0, explain: 'Hai số Int chia nhau ra Int, bỏ phần thập phân.' },
        { q: 'Kiểu của `val x = 10 / 4.0` là gì?', options: ['Double', 'Int', 'Float', 'Number'], answer: 0, explain: 'Có một vế Double nên kết quả là Double (2.5).' },
      ],
    },

    // ---------------------------------------------------------------- 1.3
    {
      id: 'c01-l03',
      title: 'Hàm: tham số mặc định, tham số có tên, hàm một dòng',
      minutes: 20,
      prereq: ['c01-l02'],
      concepts: ['fun', 'return-type', 'unit', 'single-expression', 'default-args', 'named-args'],
      goals: [
        'Khai báo hàm với kiểu tham số và kiểu trả về',
        'Viết hàm một biểu thức bằng dấu =',
        'Dùng tham số mặc định và tham số có tên thay cho object options của TypeScript',
      ],
      sections: [
        {
          type: 'compare',
          ts: `function area(w: number, h: number): number {
  return w * h;
}
const square = (x: number) => x * x;
function greet(name: string, greeting = "Xin chào") {
  return \`\${greeting}, \${name}\`;
}
greet("Lan", "Chào buổi sáng");`,
          kt: `fun area(w: Int, h: Int): Int {
    return w * h
}
fun square(x: Int) = x * x          // hàm một biểu thức
fun greet(name: String, greeting: String = "Xin chào") =
    "$greeting, $name"
greet("Lan", greeting = "Chào buổi sáng") // tham số có tên`,
          note: 'Kiểu viết sau tên giống TypeScript: `x: Int`. Hàm một biểu thức dùng `=` và Kotlin tự suy ra kiểu trả về. Hàm không trả gì có kiểu `Unit` (giống `void`), không cần ghi.',
        },
        {
          type: 'text',
          md: '**Tham số có tên** giúp gọi hàm rõ nghĩa và bỏ qua tham số ở giữa: `price(200_000, shipping = 0)`. Trong TypeScript bạn thường dùng object `{ shipping: 0 }`; Kotlin làm việc đó bằng tham số có tên, không cần tạo object.\n\nHàm khai báo thẳng trong file (ngoài class) gọi là **hàm cấp cao nhất**, dùng như hàm trong module TypeScript.',
        },
        {
          type: 'example',
          title: 'Mặc định và có tên',
          code: `fun price(base: Int, discountPercent: Int = 0, shipping: Int = 15_000): Int =
    base - base * discountPercent / 100 + shipping

fun main() {
    println(price(100_000))                        // 115000
    println(price(200_000, discountPercent = 10))  // 195000
    println(price(50_000, shipping = 0))           // 50000
    println(maxOf(3, 9))                           // hàm có sẵn: 9
}`,
          output: '115000\n195000\n50000\n9',
        },
      ],
      exercises: [
        {
          id: 'c01-l03-e1', level: 1, title: 'Lớn nhất trong ba số',
          prompt: 'Viết hàm `max3(a: Int, b: Int, c: Int): Int` trả về số lớn nhất. Được dùng hàm có sẵn `maxOf`.',
          starter: `// Viết hàm max3 ở đây
`,
          tests: [
            { name: 'giữa lớn nhất', expr: 'max3(1, 9, 3)', expect: '9' },
            { name: 'số âm', expr: 'max3(-5, -2, -9)', expect: '-2' },
            { name: 'bằng nhau', expr: 'max3(4, 4, 4)', expect: '4', hidden: true },
          ],
          hints: ['Khai báo: fun max3(a: Int, b: Int, c: Int): Int', 'maxOf nhận được 3 số: maxOf(a, b, c).', 'fun max3(a: Int, b: Int, c: Int) = maxOf(a, b, c)'],
          solution: `fun max3(a: Int, b: Int, c: Int): Int = maxOf(a, b, c)
`,
        },
        {
          id: 'c01-l03-e2', level: 2, title: 'Tính tiền có giảm giá',
          prompt: 'Viết `total(price: Int, quantity: Int = 1, discountPercent: Int = 0): Int` trả về `price * quantity` sau khi giảm `discountPercent` phần trăm (chia số nguyên, làm tròn xuống). Ví dụ `total(30_000, quantity = 3, discountPercent = 10)` → `81000`.',
          starter: `// Viết hàm total với hai tham số mặc định
`,
          tests: [
            { name: 'mặc định', expr: 'total(45000)', expect: '45000' },
            { name: 'có tên', expr: 'total(30000, quantity = 3, discountPercent = 10)', expect: '81000' },
            { name: 'chỉ giảm giá', expr: 'total(99999, discountPercent = 50)', expect: '50000' },
          ],
          hints: ['Tổng trước giảm: val sum = price * quantity', 'Số tiền giảm: sum * discountPercent / 100', 'return sum - sum * discountPercent / 100'],
          solution: `fun total(price: Int, quantity: Int = 1, discountPercent: Int = 0): Int {
    val sum = price * quantity
    return sum - sum * discountPercent / 100
}
`,
        },
        {
          id: 'c01-l03-e3', level: 1, title: 'Hàm một dòng',
          prompt: 'Viết hai hàm một biểu thức (dùng dấu `=`): `isEven(n: Int)` trả về `true` nếu n chẵn; `cube(x: Int)` trả về x mũ 3.',
          starter: `fun isEven(n: Int): Boolean = false
fun cube(x: Int): Int = 0
`,
          tests: [
            { name: 'chẵn', expr: 'isEven(10)', expect: 'true' },
            { name: 'lẻ', expr: 'isEven(7)', expect: 'false' },
            { name: 'số âm chẵn', expr: 'isEven(-4)', expect: 'true', hidden: true },
            { name: 'lập phương', expr: 'cube(3)', expect: '27' },
            { name: 'lập phương âm', expr: 'cube(-2)', expect: '-8' },
          ],
          hints: ['n chẵn khi n % 2 == 0.', 'x mũ 3 là x * x * x.', 'fun isEven(n: Int) = n % 2 == 0'],
          solution: `fun isEven(n: Int): Boolean = n % 2 == 0
fun cube(x: Int): Int = x * x * x
`,
        },
      ],
      quiz: [
        { q: 'Gọi `price(100, shipping = 0)` với `fun price(base: Int, discount: Int = 0, shipping: Int = 15) = base - discount + shipping` ra bao nhiêu?', options: ['100', '115', '85', 'Lỗi biên dịch vì thiếu discount'], answer: 0, explain: 'discount lấy mặc định 0, shipping truyền theo tên là 0.' },
        { q: 'Kiểu trả về của `fun log(msg: String) { println(msg) }` là gì?', options: ['Unit', 'String', 'Nothing', 'Any'], answer: 0, explain: 'Hàm không trả giá trị có kiểu Unit, giống void.' },
        { q: '`fun twice(x: Int) = x * 2` có kiểu trả về gì?', options: ['Int (Kotlin tự suy ra)', 'Không có kiểu', 'Any', 'Lỗi vì thiếu kiểu trả về'], answer: 0, explain: 'Hàm một biểu thức được suy kiểu từ biểu thức.' },
      ],
    },

    // ---------------------------------------------------------------- 1.4
    {
      id: 'c01-l04',
      title: 'if và when là biểu thức',
      minutes: 20,
      prereq: ['c01-l03'],
      concepts: ['if-expression', 'when', 'range-check'],
      goals: [
        'Dùng if như biểu thức thay cho toán tử ba ngôi ?: của TypeScript',
        'Dùng when thay cho switch, kể cả kiểm khoảng bằng in',
        'Biết khi nào when bắt buộc có else',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const label = score >= 50 ? "Đậu" : "Rớt";
switch (day) {
  case 6: case 7: kind = "Cuối tuần"; break;
  default: kind = "Ngày thường";
}`,
          kt: `val label = if (score >= 50) "Đậu" else "Rớt"
val kind = when (day) {
    6, 7 -> "Cuối tuần"
    in 1..5 -> "Ngày thường"
    else -> "Sai ngày"
}`,
          note: 'Kotlin **không có** toán tử `? :` ba ngôi; `if … else` trả về giá trị luôn. `when` không cần `break`, một nhánh có thể liệt kê nhiều giá trị (`6, 7`) hoặc kiểm khoảng (`in 1..5`).',
        },
        {
          type: 'text',
          md: '`when` không có đối số thì dùng như chuỗi `if … else if`, mỗi nhánh là một điều kiện:\n\n- Khi dùng `when` hay `if` **làm biểu thức** (gán cho biến, `return`), phải có `else` để mọi trường hợp đều có giá trị.\n- Nhánh được xét từ trên xuống, gặp nhánh đúng đầu tiên thì dừng.',
        },
        {
          type: 'example',
          title: 'when không đối số',
          code: `fun bmiLabel(bmi: Double): String = when {
    bmi < 18.5 -> "Thiếu cân"
    bmi < 25.0 -> "Bình thường"
    bmi < 30.0 -> "Thừa cân"
    else -> "Béo phì"
}

fun main() {
    println(bmiLabel(17.0))
    println(bmiLabel(22.4))
    val n = 7
    println(if (n % 2 == 0) "chẵn" else "lẻ")
}`,
          output: 'Thiếu cân\nBình thường\nlẻ',
        },
      ],
      exercises: [
        {
          id: 'c01-l04-e1', level: 1, title: 'Xếp loại học lực',
          prompt: 'Viết `grade(score: Int): String`: điểm ngoài 0..100 → `"Không hợp lệ"`; từ 85 → `"Giỏi"`; từ 70 → `"Khá"`; từ 50 → `"Trung bình"`; còn lại `"Yếu"`.',
          starter: `fun grade(score: Int): String {
    return ""
}
`,
          tests: [
            { name: '90', expr: 'grade(90)', expect: '"Giỏi"' },
            { name: '85 biên', expr: 'grade(85)', expect: '"Giỏi"' },
            { name: '70', expr: 'grade(70)', expect: '"Khá"' },
            { name: '50', expr: 'grade(50)', expect: '"Trung bình"' },
            { name: '49', expr: 'grade(49)', expect: '"Yếu"' },
            { name: 'quá 100', expr: 'grade(101)', expect: '"Không hợp lệ"', hidden: true },
            { name: 'âm', expr: 'grade(-1)', expect: '"Không hợp lệ"', hidden: true },
          ],
          hints: ['Kiểm "không hợp lệ" trước: score !in 0..100', 'Dùng when không đối số, các nhánh từ cao xuống thấp.', 'return when { score !in 0..100 -> "Không hợp lệ"; score >= 85 -> "Giỏi"; … else -> "Yếu" }'],
          solution: `fun grade(score: Int): String = when {
    score !in 0..100 -> "Không hợp lệ"
    score >= 85 -> "Giỏi"
    score >= 70 -> "Khá"
    score >= 50 -> "Trung bình"
    else -> "Yếu"
}
`,
        },
        {
          id: 'c01-l04-e2', level: 1, title: 'Loại ngày trong tuần',
          prompt: 'Viết `dayType(day: Int): String` với 1 = thứ Hai … 7 = Chủ nhật: 1..5 → `"Ngày thường"`, 6 hoặc 7 → `"Cuối tuần"`, khác → `"Sai ngày"`. Dùng `when (day)`.',
          starter: `fun dayType(day: Int): String = when (day) {
    else -> ""
}
`,
          tests: [
            { name: 'thứ Hai', expr: 'dayType(1)', expect: '"Ngày thường"' },
            { name: 'thứ Bảy', expr: 'dayType(6)', expect: '"Cuối tuần"' },
            { name: 'Chủ nhật', expr: 'dayType(7)', expect: '"Cuối tuần"' },
            { name: 'số 0', expr: 'dayType(0)', expect: '"Sai ngày"', hidden: true },
          ],
          hints: ['Một nhánh nhiều giá trị: 6, 7 -> …', 'Kiểm khoảng: in 1..5 -> …', 'Giữ nhánh else -> "Sai ngày" ở cuối.'],
          solution: `fun dayType(day: Int): String = when (day) {
    in 1..5 -> "Ngày thường"
    6, 7 -> "Cuối tuần"
    else -> "Sai ngày"
}
`,
        },
        {
          id: 'c01-l04-e3', level: 2, title: 'Phí giao hàng',
          prompt: 'Viết `shippingFee(orderTotal: Int, distanceKm: Int): Int`: đơn từ 300_000 trở lên → miễn phí (0); nếu không thì dưới 3 km → 15_000, từ 3 đến dưới 10 km → 25_000, còn lại → 40_000.',
          starter: `fun shippingFee(orderTotal: Int, distanceKm: Int): Int {
    return 0
}
`,
          tests: [
            { name: 'miễn phí', expr: 'shippingFee(300000, 20)', expect: '0' },
            { name: 'gần', expr: 'shippingFee(100000, 2)', expect: '15000' },
            { name: '3 km', expr: 'shippingFee(100000, 3)', expect: '25000' },
            { name: 'xa', expr: 'shippingFee(299999, 10)', expect: '40000' },
          ],
          hints: ['Kiểm miễn phí đầu tiên.', 'when { … distanceKm < 3 -> …; distanceKm < 10 -> …; else -> … }', 'return when { orderTotal >= 300_000 -> 0; distanceKm < 3 -> 15_000; distanceKm < 10 -> 25_000; else -> 40_000 }'],
          solution: `fun shippingFee(orderTotal: Int, distanceKm: Int): Int = when {
    orderTotal >= 300_000 -> 0
    distanceKm < 3 -> 15_000
    distanceKm < 10 -> 25_000
    else -> 40_000
}
`,
        },
      ],
      quiz: [
        { q: 'Kotlin viết toán tử ba ngôi `a > b ? a : b` thế nào?', options: ['if (a > b) a else b', 'a > b ? a : b', 'a > b then a else b', 'when (a > b) a b'], answer: 0, explain: 'Kotlin dùng if … else làm biểu thức, không có ? : ba ngôi.' },
        { q: 'Đoạn sau in ra gì?', code: `val x = 6
println(when (x) {
    in 1..5 -> "nhỏ"
    6, 7 -> "vừa"
    else -> "lớn"
})`, options: ['vừa', 'nhỏ', 'lớn', 'nhỏvừa'], answer: 0, explain: 'x = 6 khớp nhánh 6, 7; when không chạy tiếp các nhánh sau.' },
        { q: 'Khi nào `when` bắt buộc có `else`?', options: ['Khi dùng làm biểu thức (gán, return) mà các nhánh chưa phủ hết trường hợp', 'Luôn luôn', 'Không bao giờ', 'Khi có hơn 3 nhánh'], answer: 0, explain: 'Biểu thức phải luôn có giá trị, nên phải có nhánh cho mọi trường hợp.' },
      ],
    },

    // ---------------------------------------------------------------- 1.5
    {
      id: 'c01-l05',
      title: 'Vòng lặp và khoảng: for, while, repeat',
      minutes: 20,
      prereq: ['c01-l04'],
      concepts: ['for-range', 'until', 'downTo', 'step', 'while', 'repeat', 'break-continue'],
      goals: [
        'Duyệt khoảng số bằng for (i in 1..n), until, downTo, step',
        'Dùng while khi chưa biết trước số lần lặp',
        'Ghép chuỗi trong vòng lặp bằng buildString',
      ],
      sections: [
        {
          type: 'compare',
          ts: `for (let i = 1; i <= 5; i++) { … }
for (let i = 0; i < n; i++) { … }
for (let i = 10; i >= 0; i -= 2) { … }`,
          kt: `for (i in 1..5) { … }          // 1,2,3,4,5 (gồm cả 5)
for (i in 0 until n) { … }     // 0..n-1 (không gồm n)
for (i in 10 downTo 0 step 2) { … } // 10,8,…,0`,
          note: 'Kotlin không có vòng `for (;;)` kiểu C. Thay vào đó là **khoảng** (range): `1..5` gồm cả hai đầu, `until` không gồm đầu cuối, `downTo` đếm lùi, `step` đổi bước nhảy. Khoảng rỗng (ví dụ `1..0`) thì vòng lặp không chạy lần nào.',
        },
        {
          type: 'example',
          title: 'while, repeat và buildString',
          code: `fun main() {
    var n = 1234
    var sum = 0
    while (n > 0) {
        sum += n % 10   // lấy chữ số cuối
        n /= 10         // bỏ chữ số cuối
    }
    println(sum)        // 10

    repeat(3) { i -> print("[$i]") }
    println()

    val line = buildString {
        for (i in 1..5) {
            if (i == 3) continue   // bỏ qua 3
            append(i).append(' ')
        }
    }
    println(line.trim())  // 1 2 4 5
}`,
          output: '10\n[0][1][2]\n1 2 4 5',
        },
        { type: 'tip', md: '`buildString { … }` tạo chuỗi bằng cách `append` từng phần, nhanh hơn cộng chuỗi `+` trong vòng lặp. Đây là cách viết Kotlin bạn sẽ gặp nhiều.' },
      ],
      exercises: [
        {
          id: 'c01-l05-e1', level: 1, title: 'Tổng 1 đến n',
          prompt: 'Viết `sumTo(n: Int): Int` trả về 1 + 2 + … + n bằng vòng `for`. Nếu n ≤ 0 thì trả về 0.',
          starter: `fun sumTo(n: Int): Int {
    var total = 0
    // lặp ở đây
    return total
}
`,
          tests: [
            { name: 'n = 5', expr: 'sumTo(5)', expect: '15' },
            { name: 'n = 100', expr: 'sumTo(100)', expect: '5050' },
            { name: 'n = 0', expr: 'sumTo(0)', expect: '0' },
            { name: 'n âm', expr: 'sumTo(-3)', expect: '0', hidden: true },
          ],
          hints: ['for (i in 1..n) total += i', 'Khoảng 1..0 hay 1..-3 rỗng nên vòng lặp không chạy, total vẫn là 0.', 'Không cần if riêng cho n ≤ 0.'],
          solution: `fun sumTo(n: Int): Int {
    var total = 0
    for (i in 1..n) total += i
    return total
}
`,
        },
        {
          id: 'c01-l05-e2', level: 2, title: 'Đếm ngược',
          prompt: 'Viết `countdown(n: Int): String` trả về các số từ n về 1 cách nhau một dấu cách, rồi thêm ` Bắt đầu!`. Ví dụ `countdown(3)` → `"3 2 1 Bắt đầu!"`; `countdown(0)` → `"Bắt đầu!"`.',
          starter: `fun countdown(n: Int): String {
    return ""
}
`,
          tests: [
            { name: 'n = 3', expr: 'countdown(3)', expect: '"3 2 1 Bắt đầu!"' },
            { name: 'n = 1', expr: 'countdown(1)', expect: '"1 Bắt đầu!"' },
            { name: 'n = 0', expr: 'countdown(0)', expect: '"Bắt đầu!"' },
          ],
          hints: ['for (i in n downTo 1) …', 'Dùng buildString và append(i).append(\' \').', 'Sau vòng lặp append("Bắt đầu!").'],
          solution: `fun countdown(n: Int): String = buildString {
    for (i in n downTo 1) append(i).append(' ')
    append("Bắt đầu!")
}
`,
        },
        {
          id: 'c01-l05-e3', level: 2, title: 'Đếm chữ số',
          prompt: 'Viết `countDigits(n: Int): Int` đếm số chữ số của n bằng vòng `while` (không đổi sang chuỗi). Số 0 có 1 chữ số; số âm thì bỏ dấu trừ.',
          starter: `fun countDigits(n: Int): Int {
    return 0
}
`,
          tests: [
            { name: '12345', expr: 'countDigits(12345)', expect: '5' },
            { name: '7', expr: 'countDigits(7)', expect: '1' },
            { name: 'số 0', expr: 'countDigits(0)', expect: '1' },
            { name: 'số âm', expr: 'countDigits(-907)', expect: '3' },
          ],
          hints: ['Xử lý riêng n == 0 → 1.', 'Lấy trị tuyệt đối: var x = if (n < 0) -n else n', 'while (x > 0) { count++; x /= 10 }'],
          solution: `fun countDigits(n: Int): Int {
    if (n == 0) return 1
    var x = if (n < 0) -n else n
    var count = 0
    while (x > 0) {
        count++
        x /= 10
    }
    return count
}
`,
        },
      ],
      quiz: [
        { q: '`for (i in 0 until 3) print(i)` in ra gì?', options: ['012', '0123', '123', '0 1 2 3'], answer: 0, explain: 'until không gồm đầu cuối: 0, 1, 2.' },
        { q: '`for (i in 10 downTo 1 step 3) print("$i ")` in ra gì?', options: ['10 7 4 1 ', '10 7 4 ', '1 4 7 10 ', '10 9 8 '], answer: 0, explain: 'Bắt đầu 10, mỗi lần trừ 3: 10, 7, 4, 1.' },
        { q: 'Vòng `for (i in 5..1) println(i)` chạy mấy lần?', options: ['0 lần', '5 lần', '1 lần', 'Lỗi biên dịch'], answer: 0, explain: '5..1 là khoảng rỗng. Muốn đếm lùi phải dùng 5 downTo 1.' },
      ],
    },

    // ---------------------------------------------------------------- 1.6
    {
      id: 'c01-l06',
      title: 'Chuỗi và ký tự',
      minutes: 25,
      prereq: ['c01-l05'],
      concepts: ['string-index', 'string-functions', 'char-checks', 'split', 'string-iteration'],
      goals: [
        'Lấy ký tự theo vị trí, cắt chuỗi, đổi hoa/thường, bỏ khoảng trắng',
        'Duyệt từng ký tự và kiểm tra chữ/số',
        'Tách chuỗi bằng split và ghép kết quả',
      ],
      sections: [
        {
          type: 'compare',
          ts: `s.length; s[0]; s.toUpperCase(); s.trim();
s.includes("an"); s.split(" ");
s.split("").reverse().join("");`,
          kt: `s.length; s[0]; s.uppercase(); s.trim()
s.contains("an"); s.split(" ")
s.reversed()`,
          note: 'Chuỗi Kotlin không đổi được (như TypeScript). `s[0]` trả về **Char** (một ký tự, viết bằng nháy đơn `\'a\'`), không phải String. Có sẵn nhiều hàm tiện: `reversed()`, `repeat(n)`, `startsWith`, `endsWith`, `substring(từ, đến)` (không gồm vị trí đến).',
        },
        {
          type: 'example',
          title: 'Ký tự và các hàm hay dùng',
          code: `fun main() {
    val s = "  Kotlin 2 Android  "
    val t = s.trim()
    println(t.length)                 // 16
    println(t[0])                     // K
    println(t.substring(0, 6))        // Kotlin
    println(t.lowercase())            // kotlin 2 android
    println(t.split(" "))             // [Kotlin, 2, Android]
    var digits = 0
    for (c in t) if (c.isDigit()) digits++
    println(digits)                   // 1
    println('a'.uppercaseChar())      // A
    println("ab".repeat(3))           // ababab
}`,
          output: '16\nK\nKotlin\nkotlin 2 android\n[Kotlin, 2, Android]\n1\nA\nababab',
        },
        { type: 'warn', md: 'So sánh chuỗi bằng `==` là so **nội dung** (khác Java phải dùng `equals`). Muốn bỏ qua hoa/thường: `a.equals(b, ignoreCase = true)`.' },
      ],
      exercises: [
        {
          id: 'c01-l06-e1', level: 2, title: 'Chữ cái đầu',
          prompt: 'Viết `initials(fullName: String): String` lấy chữ cái đầu của mỗi từ, viết hoa, ghép lại. Bỏ qua khoảng trắng thừa. Ví dụ `initials("bùi lê huy phước")` → `"BLHP"`.',
          starter: `fun initials(fullName: String): String {
    return ""
}
`,
          tests: [
            { name: 'tên đầy đủ', expr: 'initials("bùi lê huy phước")', expect: '"BLHP"' },
            { name: 'khoảng trắng thừa', expr: 'initials("  Nguyen   Van  A ")', expect: '"NVA"' },
            { name: 'một từ', expr: 'initials("lan")', expect: '"L"' },
          ],
          hints: ['fullName.trim().split(" ") tách theo dấu cách; các phần rỗng do dấu cách thừa thì bỏ qua.', 'Ký tự đầu: part[0]; viết hoa: uppercaseChar().', 'buildString { for (part in fullName.trim().split(" ")) if (part.isNotEmpty()) append(part[0].uppercaseChar()) }'],
          solution: `fun initials(fullName: String): String = buildString {
    for (part in fullName.trim().split(" ")) {
        if (part.isNotEmpty()) append(part[0].uppercaseChar())
    }
}
`,
        },
        {
          id: 'c01-l06-e2', level: 2, title: 'Chuỗi đối xứng',
          prompt: 'Viết `isPalindrome(s: String): Boolean`: chỉ xét chữ cái và chữ số, không phân biệt hoa thường. Ví dụ `"A man, a plan, a canal: Panama"` → `true`.',
          starter: `fun isPalindrome(s: String): Boolean {
    return false
}
`,
          tests: [
            { name: 'Madam', expr: 'isPalindrome("Madam")', expect: 'true' },
            { name: 'câu dài', expr: 'isPalindrome("A man, a plan, a canal: Panama")', expect: 'true' },
            { name: 'không đối xứng', expr: 'isPalindrome("kotlin")', expect: 'false' },
            { name: 'chuỗi rỗng', expr: 'isPalindrome("")', expect: 'true', hidden: true },
          ],
          hints: ['Bước 1: lọc giữ ký tự isLetterOrDigit(), đổi về chữ thường.', 'Bước 2: so chuỗi đã lọc với bản reversed().', 'val clean = buildString { for (c in s) if (c.isLetterOrDigit()) append(c.lowercaseChar()) }; return clean == clean.reversed()'],
          solution: `fun isPalindrome(s: String): Boolean {
    val clean = buildString {
        for (c in s) if (c.isLetterOrDigit()) append(c.lowercaseChar())
    }
    return clean == clean.reversed()
}
`,
        },
        {
          id: 'c01-l06-e3', level: 1, title: 'Đếm nguyên âm',
          prompt: 'Viết `countVowels(s: String): Int` đếm các ký tự a, e, i, o, u (không phân biệt hoa thường). Ví dụ `countVowels("Kotlin is FUN")` → `4`.',
          starter: `fun countVowels(s: String): Int {
    return 0
}
`,
          tests: [
            { name: 'câu ví dụ', expr: 'countVowels("Kotlin is FUN")', expect: '4' },
            { name: 'không nguyên âm', expr: 'countVowels("xyz")', expect: '0' },
            { name: 'toàn nguyên âm', expr: 'countVowels("AEIOUaeiou")', expect: '10' },
          ],
          hints: ['Duyệt: for (c in s.lowercase())', 'Kiểm: c in "aeiou" (toán tử in dùng được với chuỗi).', 'if (c in "aeiou") count++'],
          solution: `fun countVowels(s: String): Int {
    var count = 0
    for (c in s.lowercase()) if (c in "aeiou") count++
    return count
}
`,
        },
      ],
      quiz: [
        { q: 'Kiểu của `"Kotlin"[0]` là gì?', options: ['Char', 'String', 'Int', 'Byte'], answer: 0, explain: 'Lấy một vị trí trong chuỗi trả về Char, viết bằng nháy đơn \'K\'.' },
        { q: '`"Android".substring(0, 3)` trả về gì?', options: ['"And"', '"Andr"', '"ndr"', '"An"'], answer: 0, explain: 'substring(từ, đến) không gồm vị trí đến: vị trí 0, 1, 2.' },
        { q: '`"ab" == "a" + "b"` cho kết quả gì?', options: ['true', 'false', 'Lỗi biên dịch', 'Tùy máy'], answer: 0, explain: 'Trong Kotlin, == so sánh nội dung chuỗi.' },
      ],
    },
  ],

  // Project nhỏ cuối chương: dùng mọi kiến thức chương 1.
  project: {
    id: 'c01-project',
    title: 'Project chương 1: Hóa đơn quán cà phê',
    prompt: 'Viết `receipt(name: String, cups: Int, pricePerCup: Int, isMember: Boolean): String` trả về một dòng hóa đơn:\n- Tổng tiền = cups × pricePerCup.\n- Thành viên giảm 10% (chia số nguyên); mua từ 5 ly trở lên giảm thêm 5_000 (sau khi giảm thành viên).\n- Kết quả dạng `"<Tên viết hoa chữ đầu>: <cups> ly, <thành tiền> đ"`, ví dụ `receipt("lan", 2, 30000, true)` → `"Lan: 2 ly, 54000 đ"`.\n- cups ≤ 0 → `"Đơn không hợp lệ"`.',
    starter: `fun receipt(name: String, cups: Int, pricePerCup: Int, isMember: Boolean): String {
    return ""
}
`,
    tests: [
      { name: 'thành viên 2 ly', expr: 'receipt("lan", 2, 30000, true)', expect: '"Lan: 2 ly, 54000 đ"' },
      { name: 'khách thường 5 ly', expr: 'receipt("phước", 5, 25000, false)', expect: '"Phước: 5 ly, 120000 đ"' },
      { name: 'thành viên 6 ly', expr: 'receipt("an", 6, 20000, true)', expect: '"An: 6 ly, 103000 đ"' },
      { name: 'không hợp lệ', expr: 'receipt("x", 0, 20000, false)', expect: '"Đơn không hợp lệ"' },
    ],
    hints: ['Kiểm cups <= 0 trước và return sớm.', 'Viết hoa chữ đầu: name.replaceFirstChar { it.uppercaseChar() }', 'var total = cups * pricePerCup; if (isMember) total -= total * 10 / 100; if (cups >= 5) total -= 5_000'],
    solution: `fun receipt(name: String, cups: Int, pricePerCup: Int, isMember: Boolean): String {
    if (cups <= 0) return "Đơn không hợp lệ"
    var total = cups * pricePerCup
    if (isMember) total -= total * 10 / 100
    if (cups >= 5) total -= 5_000
    val displayName = name.replaceFirstChar { it.uppercaseChar() }
    return "$displayName: $cups ly, $total đ"
}
`,
  },
};
