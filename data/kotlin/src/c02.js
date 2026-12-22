/* Xưởng Kotlin · Chương 2: Null safety.
   Chỉ dùng kiến thức chương 1 (biến, hàm, if/when, vòng lặp, chuỗi) và chương này; CHƯA dùng List/Map (chương 3).
   Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

module.exports = {
  id: 'c02',
  part: 'kotlin',
  no: 2,
  title: 'Null safety: hết lo "cannot read properties of undefined"',
  summary: 'Kotlin bắt bạn nói rõ biến nào được phép null ngay từ kiểu dữ liệu, nên phần lớn lỗi null bị chặn lúc biên dịch. Chương này học String?, ?., ?:, let, smart cast, vì sao tránh !!, xử lý dữ liệu nhập và lateinit/by lazy.',
  lessons: [
    // ---------------------------------------------------------------- 2.1
    {
      id: 'c02-l01',
      title: 'Kiểu có thể null: String và String?',
      minutes: 15,
      prereq: ['c01-l06'],
      concepts: ['nullable-type', 'null-check'],
      goals: [
        'Phân biệt String (không bao giờ null) và String? (có thể null)',
        'Hiểu vì sao trình biên dịch chặn gọi thẳng s.length khi s là String?',
        'Kiểm null bằng if (s != null) và để Kotlin tự hiểu s là String bên trong',
      ],
      sections: [
        {
          type: 'compare',
          ts: `function len(s: string | null): number {
  return s.length;          // TS báo lỗi khi bật strictNullChecks
}
let name: string = null;    // lỗi (strict)`,
          kt: `fun len(s: String?): Int {
    return s.length         // LỖI biên dịch: s có thể null
}
val name: String = null     // LỖI: String không nhận null
val nick: String? = null    // được: String? nhận null`,
          note: 'Giống TypeScript bật `strictNullChecks`, nhưng ở Kotlin luôn bật và áp cho mọi thư viện. Dấu `?` sau kiểu nghĩa là "có thể null". Kotlin không có `undefined`, chỉ có `null`.',
        },
        {
          type: 'text',
          md: 'Cách an toàn đơn giản nhất là **kiểm null trước**. Sau khi `if (s != null)`, bên trong khối đó Kotlin tự coi `s` là `String` (gọi là **smart cast**), nên gọi `s.length` thoải mái.\n\nQuy tắc chọn kiểu:\n- Giá trị luôn có (tên sản phẩm, id): dùng kiểu thường `String`, `Int`.\n- Giá trị có thể thiếu (biệt danh, số điện thoại phụ, kết quả tìm không thấy): dùng `String?`, `Int?`.',
        },
        {
          type: 'example',
          title: 'Kiểm null rồi dùng',
          code: `fun describe(nick: String?): String {
    if (nick != null) {
        return "Biệt danh có \${nick.length} ký tự"   // nick là String ở đây
    }
    return "Chưa có biệt danh"
}

fun main() {
    println(describe("Bin"))
    println(describe(null))
    val phone: String? = null
    println(phone)          // in ra: null
}`,
          output: 'Biệt danh có 3 ký tự\nChưa có biệt danh\nnull',
        },
      ],
      exercises: [
        {
          id: 'c02-l01-e1', level: 1, title: 'Độ dài hoặc 0',
          prompt: 'Viết `safeLength(s: String?): Int` trả về độ dài của s, hoặc 0 nếu s là null. Dùng `if (s != null)`.',
          starter: `fun safeLength(s: String?): Int {
    return 0
}
`,
          tests: [
            { name: 'chuỗi thường', expr: 'safeLength("Kotlin")', expect: '6' },
            { name: 'null', expr: 'safeLength(null)', expect: '0' },
            { name: 'chuỗi rỗng', expr: 'safeLength("")', expect: '0', hidden: true },
          ],
          hints: ['Kiểm: if (s != null) …', 'Bên trong if, s đã là String nên gọi được s.length.', 'return if (s != null) s.length else 0'],
          solution: `fun safeLength(s: String?): Int {
    return if (s != null) s.length else 0
}
`,
        },
        {
          id: 'c02-l01-e2', level: 1, title: 'Tên hiển thị',
          prompt: 'Viết `displayName(fullName: String, nick: String?): String`: có biệt danh thì trả về `"<biệt danh> (<tên đầy đủ>)"`, không có thì trả về tên đầy đủ. Ví dụ `displayName("Bùi Lê Huy Phước", "Phước")` → `"Phước (Bùi Lê Huy Phước)"`.',
          starter: `fun displayName(fullName: String, nick: String?): String {
    return fullName
}
`,
          tests: [
            { name: 'có biệt danh', expr: 'displayName("Bùi Lê Huy Phước", "Phước")', expect: '"Phước (Bùi Lê Huy Phước)"' },
            { name: 'không có biệt danh', expr: 'displayName("Trần Lan", null)', expect: '"Trần Lan"' },
          ],
          hints: ['if (nick != null) … else …', 'Chuỗi template: "$nick ($fullName)"', 'return if (nick != null) "$nick ($fullName)" else fullName'],
          solution: `fun displayName(fullName: String, nick: String?): String =
    if (nick != null) "$nick ($fullName)" else fullName
`,
        },
        {
          id: 'c02-l01-e3', level: 2, extra: true, title: 'Họ tên có tên đệm',
          prompt: 'Viết `fullName(first: String, middle: String?, last: String): String`. Có tên đệm thì trả `"<first> <middle> <last>"`; tên đệm là `null` hoặc chuỗi rỗng thì trả `"<first> <last>"` (không có hai dấu cách).',
          starter: `fun fullName(first: String, middle: String?, last: String): String {
    return "$first $middle $last"
}
`,
          tests: [
            { name: 'có tên đệm', expr: 'fullName("Phước", "Huy", "Bùi")', expect: '"Phước Huy Bùi"' },
            { name: 'null', expr: 'fullName("Lan", null, "Trần")', expect: '"Lan Trần"' },
            { name: 'chuỗi rỗng', expr: 'fullName("An", "", "Lê")', expect: '"An Lê"' },
          ],
          hints: ['Code khởi đầu in ra chữ "null" khi middle là null.', 'if (middle == null || middle == "") return "$first $last"', 'Sau câu if trên, Kotlin biết middle khác null nên dùng được trong chuỗi.'],
          solution: `fun fullName(first: String, middle: String?, last: String): String {
    if (middle == null || middle == "") return "$first $last"
    return "$first $middle $last"
}
`,
        },
        {
          id: 'c02-l01-e4', level: 2, extra: true, title: 'Tổng độ dài hai chuỗi',
          prompt: 'Viết `totalLength(a: String?, b: String?): Int` trả về tổng độ dài hai chuỗi, chuỗi nào `null` thì tính là 0. Chỉ dùng câu `if` kiểm `null` (chưa dùng `?.` hay `?:`).',
          starter: `fun totalLength(a: String?, b: String?): Int {
    return 0
}
`,
          tests: [
            { name: 'cả hai', expr: 'totalLength("abc", "de")', expect: '5' },
            { name: 'một null', expr: 'totalLength(null, "kotlin")', expect: '6' },
            { name: 'cả hai null', expr: 'totalLength(null, null)', expect: '0' },
          ],
          hints: ['var total = 0', 'if (a != null) total += a.length', 'Làm tương tự với b rồi return total.'],
          solution: `fun totalLength(a: String?, b: String?): Int {
    var total = 0
    if (a != null) total += a.length
    if (b != null) total += b.length
    return total
}
`,
        },
      ],
      quiz: [
        { q: 'Dòng nào biên dịch được?', options: ['val a: String? = null', 'val a: String = null', 'val a = null.length', 'val a: Int = null'], answer: 0, explain: 'Chỉ kiểu có dấu ? mới nhận null.' },
        { q: 'Vì sao đoạn này lỗi biên dịch?', code: `fun f(s: String?) = s.length`, options: ['s có thể null nên không được gọi thẳng .length', 'Thiếu từ khóa return', 'String không có thuộc tính length', 'Hàm một dòng không được có tham số'], answer: 0, explain: 'Với String?, Kotlin bắt bạn xử lý trường hợp null trước khi dùng.' },
        { q: 'Trong khối `if (s != null) { … }`, s có kiểu gì?', options: ['String (Kotlin tự smart cast)', 'Vẫn là String?', 'Any', 'Nothing'], answer: 0, explain: 'Sau khi đã kiểm khác null, Kotlin tự hiểu s là String trong khối đó.' },
      ],
    },

    // ---------------------------------------------------------------- 2.2
    {
      id: 'c02-l02',
      title: 'Gọi an toàn ?. và toán tử Elvis ?:',
      minutes: 20,
      prereq: ['c02-l01'],
      concepts: ['safe-call', 'elvis'],
      goals: [
        'Dùng ?. để gọi khi có giá trị, trả về null khi không có',
        'Dùng ?: để đưa ra giá trị mặc định',
        'Nối nhiều ?. và kết thúc bằng ?:',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const len = name?.length ?? 0;
const city = user?.address?.city ?? "Chưa rõ";`,
          kt: `val len = name?.length ?: 0
val city = user?.address?.city ?: "Chưa rõ"`,
          note: '`?.` giống optional chaining của TypeScript. `?:` (gọi là **Elvis**, nhìn nghiêng như kiểu tóc Elvis) giống `??`: bên trái null thì lấy bên phải. Lưu ý `?:` chỉ xét null, không xét chuỗi rỗng hay số 0 (giống `??`, khác `||`).',
        },
        {
          type: 'example',
          title: '?. trả về null, ?: thay bằng mặc định',
          code: `fun main() {
    val a: String? = "kotlin"
    val b: String? = null
    println(a?.uppercase())          // KOTLIN
    println(b?.uppercase())          // null
    println(b?.uppercase() ?: "—")   // —
    println(b?.length ?: 0)          // 0
    val empty: String? = ""
    println(empty ?: "mặc định")     // chuỗi rỗng KHÔNG phải null → in dòng trống
}`,
          output: 'KOTLIN\nnull\n—\n0\n',
        },
        { type: 'tip', md: 'Bên phải `?:` có thể là `return` hoặc `throw`. Ví dụ `val n = s?.length ?: return 0` nghĩa là "nếu s null thì trả về 0 luôn". Bài 3 sẽ dùng cách này nhiều.' },
      ],
      exercises: [
        {
          id: 'c02-l02-e1', level: 1, title: 'Viết hoa hoặc gạch ngang',
          prompt: 'Viết `shout(s: String?): String` trả về s viết hoa, hoặc `"—"` nếu s là null. Chỉ dùng `?.` và `?:`, không dùng if.',
          starter: `fun shout(s: String?): String = ""
`,
          tests: [
            { name: 'có chữ', expr: 'shout("xin chào")', expect: '"XIN CHÀO"' },
            { name: 'null', expr: 'shout(null)', expect: '"—"' },
          ],
          hints: ['s?.uppercase() có kiểu String?', 'Thêm ?: "—" ở cuối để thành String.', 'fun shout(s: String?): String = s?.uppercase() ?: "—"'],
          solution: `fun shout(s: String?): String = s?.uppercase() ?: "—"
`,
        },
        {
          id: 'c02-l02-e2', level: 2, title: 'Phí ship theo mã giảm giá',
          prompt: 'Viết `shipFee(code: String?): Int`. Phí gốc 30_000. Mã `"FREESHIP"` → 0, mã `"HALF"` → 15_000 (so sánh không phân biệt hoa thường, bỏ khoảng trắng hai đầu). Null hoặc mã khác → 30_000.',
          starter: `fun shipFee(code: String?): Int {
    return 30_000
}
`,
          tests: [
            { name: 'FREESHIP', expr: 'shipFee("FREESHIP")', expect: '0' },
            { name: 'chữ thường có khoảng trắng', expr: 'shipFee("  half ")', expect: '15000' },
            { name: 'null', expr: 'shipFee(null)', expect: '30000' },
            { name: 'mã lạ', expr: 'shipFee("SALE50")', expect: '30000', hidden: true },
          ],
          hints: ['Chuẩn hóa: val c = code?.trim()?.uppercase()', 'c có kiểu String?; dùng when (c) { "FREESHIP" -> 0 … }', 'when (code?.trim()?.uppercase()) { "FREESHIP" -> 0; "HALF" -> 15_000; else -> 30_000 }'],
          solution: `fun shipFee(code: String?): Int = when (code?.trim()?.uppercase()) {
    "FREESHIP" -> 0
    "HALF" -> 15_000
    else -> 30_000
}
`,
        },
        {
          id: 'c02-l02-e3', level: 2, title: 'Chữ cái đầu an toàn',
          prompt: 'Viết `firstLetter(s: String?): Char` trả về ký tự đầu tiên viết hoa của s (bỏ khoảng trắng đầu), hoặc `\'?\'` nếu s null hoặc toàn khoảng trắng. Gợi ý: `firstOrNull()` trả về Char? (null khi chuỗi rỗng).',
          starter: `fun firstLetter(s: String?): Char = '?'
`,
          tests: [
            { name: 'thường', expr: "firstLetter(\"phước\")", expect: "'P'" },
            { name: 'có khoảng trắng', expr: "firstLetter(\"   lan\")", expect: "'L'" },
            { name: 'null', expr: 'firstLetter(null)', expect: "'?'" },
            { name: 'toàn khoảng trắng', expr: "firstLetter(\"   \")", expect: "'?'" },
          ],
          hints: ['s?.trim() rồi ?.firstOrNull()', 'Viết hoa Char: ?.uppercaseChar()', "s?.trim()?.firstOrNull()?.uppercaseChar() ?: '?'"],
          solution: `fun firstLetter(s: String?): Char = s?.trim()?.firstOrNull()?.uppercaseChar() ?: '?'
`,
        },
        {
          id: 'c02-l02-e4', level: 2, extra: true, title: 'Thành phố từ địa chỉ',
          prompt: 'Viết `cityCode(address: String?): String` lấy phần sau dấu phẩy **cuối cùng**, bỏ khoảng trắng hai đầu, viết hoa. Không có dấu phẩy thì lấy cả chuỗi (đó là cách `substringAfterLast` hoạt động). `address` là `null` thì trả `"N/A"`. Viết thành **một chuỗi gọi** `?.` và kết thúc bằng `?:`.',
          starter: `fun cityCode(address: String?): String = "N/A"
`,
          tests: [
            { name: 'địa chỉ đủ', expr: 'cityCode("12 Lê Lợi, Quận 1, hcm")', expect: '"HCM"' },
            { name: 'không dấu phẩy', expr: 'cityCode(" Hà Nội ")', expect: '"HÀ NỘI"' },
            { name: 'null', expr: 'cityCode(null)', expect: '"N/A"' },
          ],
          hints: ['address?.substringAfterLast(",")', 'Nối tiếp ?.trim()?.uppercase()', 'Cuối chuỗi: ?: "N/A"'],
          solution: `fun cityCode(address: String?): String =
    address?.substringAfterLast(",")?.trim()?.uppercase() ?: "N/A"
`,
        },
        {
          id: 'c02-l02-e5', level: 2, extra: true, title: 'Giá sau mã giảm',
          prompt: 'Viết `finalPrice(price: Int, discountPercent: Int?): Int`: không có mã (`null`) thì giảm 0%. Giá sau giảm = `price - price * phần trăm / 100` (chia nguyên).',
          starter: `fun finalPrice(price: Int, discountPercent: Int?): Int = price
`,
          tests: [
            { name: 'giảm 20%', expr: 'finalPrice(150000, 20)', expect: '120000' },
            { name: 'không mã', expr: 'finalPrice(150000, null)', expect: '150000' },
            { name: 'giảm 100%', expr: 'finalPrice(99000, 100)', expect: '0' },
          ],
          hints: ['Lấy phần trăm: val p = discountPercent ?: 0', 'return price - price * p / 100', 'Có thể viết một dòng: price - price * (discountPercent ?: 0) / 100'],
          solution: `fun finalPrice(price: Int, discountPercent: Int?): Int =
    price - price * (discountPercent ?: 0) / 100
`,
        },
      ],
      quiz: [
        { q: '`val x: String? = null; println(x?.length)` in ra gì?', options: ['null', '0', 'Lỗi khi chạy', 'Lỗi biên dịch'], answer: 0, explain: 'Gọi an toàn trên null trả về null, không ném lỗi.' },
        { q: '`val s: String? = ""; println(s ?: "trống")` in ra gì?', options: ['dòng trống (chuỗi rỗng)', 'trống', 'null', 'Lỗi biên dịch'], answer: 0, explain: '?: chỉ thay khi bên trái là null; chuỗi rỗng không phải null.' },
        { q: 'Kiểu của `s?.length ?: 0` với s: String? là gì?', options: ['Int', 'Int?', 'String?', 'Any'], answer: 0, explain: 's?.length là Int?; có ?: 0 nên kết quả luôn có giá trị, kiểu Int.' },
      ],
    },

    // ---------------------------------------------------------------- 2.3
    {
      id: 'c02-l03',
      title: 'let, return sớm và smart cast',
      minutes: 20,
      prereq: ['c02-l02'],
      concepts: ['let', 'early-return', 'smart-cast', 'is'],
      goals: [
        'Chạy một đoạn code chỉ khi giá trị khác null bằng ?.let { }',
        'Viết hàm gọn bằng return sớm: val x = y ?: return …',
        'Dùng is để kiểm kiểu và để Kotlin tự ép kiểu',
      ],
      sections: [
        {
          type: 'compare',
          ts: `if (email != null) {
  send(email);
}
function price(raw: string | null) {
  if (raw == null) return 0;
  return parseInt(raw);
}`,
          kt: `email?.let { send(it) }       // chỉ chạy khi email khác null

fun price(raw: String?): Int {
    val s = raw ?: return 0       // return sớm
    return s.toInt()              // s là String
}`,
          note: '`?.let { }` chạy khối lệnh khi giá trị khác null, bên trong gọi giá trị đó là `it`. `val s = raw ?: return 0` là kiểu viết rất hay gặp trong code Android: thoát sớm khi thiếu dữ liệu, phần còn lại của hàm không phải lo null nữa.',
        },
        {
          type: 'text',
          md: '**Smart cast với `is`:** `is` kiểm một giá trị có thuộc kiểu nào không (giống `typeof`/`instanceof`). Sau khi kiểm, Kotlin tự coi giá trị là kiểu đó:\n- `if (x is String) x.length` gọi được `.length` ngay.\n- `when (x) { is Int -> … ; is String -> … }` rẽ nhánh theo kiểu.\n\nKiểu `Any?` nhận mọi giá trị, kể cả null; dùng khi chưa biết trước kiểu.',
        },
        {
          type: 'example',
          title: 'when với is',
          code: `fun describe(x: Any?): String = when (x) {
    null -> "không có gì"
    is Int -> "số \${x * 2} (gấp đôi)"
    is String -> "chuỗi dài \${x.length}"
    is Boolean -> if (x) "đúng" else "sai"
    else -> "kiểu khác"
}

fun main() {
    println(describe(21))
    println(describe("Kotlin"))
    println(describe(null))
    println(describe(false))
    println(describe(3.5))
}`,
          output: 'số 42 (gấp đôi)\nchuỗi dài 6\nkhông có gì\nsai\nkiểu khác',
        },
      ],
      exercises: [
        {
          id: 'c02-l03-e1', level: 2, title: 'Lời chào với return sớm',
          prompt: 'Viết `welcome(name: String?): String`. Nếu name null hoặc toàn khoảng trắng → `"Chào bạn!"`. Ngược lại → `"Chào <tên đã bỏ khoảng trắng hai đầu>!"`. Dùng `?: return` và `isBlank()`.',
          starter: `fun welcome(name: String?): String {
    return ""
}
`,
          tests: [
            { name: 'có tên', expr: 'welcome("  Lan ")', expect: '"Chào Lan!"' },
            { name: 'null', expr: 'welcome(null)', expect: '"Chào bạn!"' },
            { name: 'khoảng trắng', expr: 'welcome("   ")', expect: '"Chào bạn!"' },
          ],
          hints: ['val n = name?.trim() ?: return "Chào bạn!"', 'Sau đó kiểm n.isBlank() hoặc n.isEmpty().', 'if (n.isEmpty()) return "Chào bạn!"; return "Chào $n!"'],
          solution: `fun welcome(name: String?): String {
    val n = name?.trim() ?: return "Chào bạn!"
    if (n.isEmpty()) return "Chào bạn!"
    return "Chào $n!"
}
`,
        },
        {
          id: 'c02-l03-e2', level: 2, title: 'Mô tả giá trị bất kỳ',
          prompt: 'Viết `kind(x: Any?): String` dùng `when` với `is`: null → `"rỗng"`; Int → `"số nguyên <x>"`; Double → `"số thực <x>"`; String → `"chuỗi <độ dài> ký tự"`; khác → `"không rõ"`.',
          starter: `fun kind(x: Any?): String = when (x) {
    else -> "không rõ"
}
`,
          tests: [
            { name: 'Int', expr: 'kind(7)', expect: '"số nguyên 7"' },
            { name: 'Double', expr: 'kind(2.5)', expect: '"số thực 2.5"' },
            { name: 'String', expr: 'kind("abc")', expect: '"chuỗi 3 ký tự"' },
            { name: 'null', expr: 'kind(null)', expect: '"rỗng"' },
            { name: 'Boolean', expr: 'kind(true)', expect: '"không rõ"', hidden: true },
          ],
          hints: ['Nhánh null -> "rỗng" đặt đầu.', 'is String -> "chuỗi ${x.length} ký tự" (x đã là String).', 'is Int -> "số nguyên $x"; is Double -> "số thực $x"'],
          solution: `fun kind(x: Any?): String = when (x) {
    null -> "rỗng"
    is Int -> "số nguyên $x"
    is Double -> "số thực $x"
    is String -> "chuỗi \${x.length} ký tự"
    else -> "không rõ"
}
`,
        },
        {
          id: 'c02-l03-e3', level: 1, title: 'Đếm ký tự khi có giá trị',
          prompt: 'Viết `report(text: String?): String`: dùng `?.let { }` để trả về `"<n> ký tự"` khi text khác null, và `?:` để trả về `"không có nội dung"` khi null.',
          starter: `fun report(text: String?): String = "không có nội dung"
`,
          tests: [
            { name: 'có chữ', expr: 'report("hello")', expect: '"5 ký tự"' },
            { name: 'rỗng', expr: 'report("")', expect: '"0 ký tự"' },
            { name: 'null', expr: 'report(null)', expect: '"không có nội dung"' },
          ],
          hints: ['text?.let { "${it.length} ký tự" }', 'Kết quả của let là giá trị của dòng cuối trong khối.', 'text?.let { "${it.length} ký tự" } ?: "không có nội dung"'],
          solution: `fun report(text: String?): String = text?.let { "\${it.length} ký tự" } ?: "không có nội dung"
`,
        },
        {
          id: 'c02-l03-e4', level: 2, extra: true, title: 'Kiểm email bằng return sớm',
          prompt: 'Viết `validateEmail(email: String?): String` theo thứ tự: `null` hoặc chỉ có khoảng trắng → `"Thiếu email"`; không có `@` → `"Thiếu @"`; phần sau `@` không có dấu `.` → `"Sai tên miền"`; còn lại → `"OK"`. Mỗi điều kiện sai thì `return` ngay.',
          starter: `fun validateEmail(email: String?): String {
    return "OK"
}
`,
          tests: [
            { name: 'hợp lệ', expr: 'validateEmail("lan@tramhoc.vn")', expect: '"OK"' },
            { name: 'null', expr: 'validateEmail(null)', expect: '"Thiếu email"' },
            { name: 'khoảng trắng', expr: 'validateEmail("   ")', expect: '"Thiếu email"' },
            { name: 'thiếu @', expr: 'validateEmail("lan.tramhoc.vn")', expect: '"Thiếu @"' },
            { name: 'sai tên miền', expr: 'validateEmail("lan@tramhoc")', expect: '"Sai tên miền"' },
          ],
          hints: ['if (email == null || email.isBlank()) return "Thiếu email" (sau dòng này email được smart cast thành String).', 'if (!email.contains("@")) return "Thiếu @"', 'val domain = email.substringAfter("@"); if (!domain.contains(".")) return "Sai tên miền"'],
          solution: `fun validateEmail(email: String?): String {
    if (email == null || email.isBlank()) return "Thiếu email"
    if (!email.contains("@")) return "Thiếu @"
    val domain = email.substringAfter("@")
    if (!domain.contains(".")) return "Sai tên miền"
    return "OK"
}
`,
        },
      ],
      quiz: [
        { q: '`val n: String? = null; n?.let { println("có") }` in ra gì?', options: ['Không in gì', 'có', 'null', 'Lỗi khi chạy'], answer: 0, explain: '?.let chỉ chạy khối khi giá trị khác null.' },
        { q: 'Sau dòng `val s = raw ?: return 0`, s có kiểu gì (raw: String?)?', options: ['String', 'String?', 'Int', 'Any?'], answer: 0, explain: 'Nếu raw null thì hàm đã return; tới dòng sau s chắc chắn là String.' },
        { q: '`when (x) { is String -> x.length … }`: vì sao gọi được x.length?', options: ['Smart cast: Kotlin tự hiểu x là String trong nhánh đó', 'Vì mọi kiểu đều có length', 'Vì when tự đổi x sang String', 'Không gọi được, phải ép kiểu tay'], answer: 0, explain: 'Sau khi kiểm is String, x được smart cast thành String.' },
      ],
    },

    // ---------------------------------------------------------------- 2.4
    {
      id: 'c02-l04',
      title: 'Toán tử !! và vì sao nên tránh',
      minutes: 15,
      prereq: ['c02-l03'],
      concepts: ['not-null-assertion', 'npe'],
      goals: [
        'Hiểu !! làm gì: "tôi chắc chắn không null", sai thì app crash',
        'Đọc được lỗi NullPointerException và tìm dòng gây ra',
        'Thay !! bằng ?., ?:, let hoặc return sớm',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const len = name!.length;   // non-null assertion của TS
// TS chỉ tắt cảnh báo; lúc chạy name là null thì vẫn lỗi`,
          kt: `val len = name!!.length     // nếu name null: ném NullPointerException
// app Android crash, màn hình đóng ngay`,
          note: '`!!` nói với trình biên dịch "đừng kiểm nữa, tôi chắc chắn". Nếu bạn sai, chương trình dừng với **NullPointerException (NPE)**. Trong phỏng vấn Android, câu "vì sao tránh !!" rất hay gặp.',
        },
        {
          type: 'text',
          md: 'Khi nào thay `!!` bằng gì:\n- Có giá trị mặc định hợp lý: `name?.length ?: 0`.\n- Thiếu dữ liệu thì không làm gì: `name?.let { … }`.\n- Thiếu dữ liệu thì dừng hàm: `val n = name ?: return`.\n- Thiếu dữ liệu là lỗi lập trình thật sự: `requireNotNull(name) { "name bắt buộc" }` (ném lỗi có thông báo rõ, dễ tìm hơn `!!`).\n\nTrạm học sẽ chỉ dòng gây lỗi khi chạy bị NPE; đọc tên lỗi và số dòng trước khi sửa.',
        },
        {
          type: 'example',
          title: 'requireNotNull cho thông báo rõ ràng',
          code: `fun main() {
    val token: String? = null
    val safe = token?.length ?: 0
    println("Độ dài an toàn: $safe")
    try {
        val t = requireNotNull(token) { "Thiếu token đăng nhập" }
        println(t)
    } catch (e: IllegalArgumentException) {
        println("Lỗi: \${e.message}")
    }
}`,
          output: 'Độ dài an toàn: 0\nLỗi: Thiếu token đăng nhập',
        },
      ],
      exercises: [
        {
          id: 'c02-l04-e1', level: 1, title: 'Bỏ !! ra khỏi code',
          prompt: 'Hàm dưới crash khi `email` là null. Sửa lại **không dùng `!!`**: trả về phần trước dấu `@` (tên đăng nhập), hoặc `"khách"` nếu email null hoặc không có `@`. Gợi ý: `substringBefore("@", "")` trả về chuỗi rỗng khi không có `@`.',
          starter: `fun username(email: String?): String {
    return email!!.substringBefore("@")
}
`,
          tests: [
            { name: 'email hợp lệ', expr: 'username("phuoc@uit.edu.vn")', expect: '"phuoc"' },
            { name: 'null', expr: 'username(null)', expect: '"khách"' },
            { name: 'không có @', expr: 'username("abc")', expect: '"khách"' },
          ],
          hints: ['Bắt đầu: val e = email ?: return "khách"', 'val user = e.substringBefore("@", "")', 'if (user.isEmpty()) "khách" else user'],
          solution: `fun username(email: String?): String {
    val e = email ?: return "khách"
    val user = e.substringBefore("@", "")
    return if (user.isEmpty()) "khách" else user
}
`,
        },
        {
          id: 'c02-l04-e2', level: 2, title: 'Tổng tiền khi thiếu dữ liệu',
          prompt: 'Viết `totalPrice(price: Int?, quantity: Int?): Int?`: nếu thiếu một trong hai (null) thì trả về `null`; nếu đủ thì trả về `price * quantity`. Không dùng `!!`.',
          starter: `fun totalPrice(price: Int?, quantity: Int?): Int? {
    return price!! * quantity!!
}
`,
          tests: [
            { name: 'đủ dữ liệu', expr: 'totalPrice(25000, 3)', expect: '75000' },
            { name: 'thiếu giá', expr: 'totalPrice(null, 3)', expect: 'null' },
            { name: 'thiếu số lượng', expr: 'totalPrice(25000, null)', expect: 'null' },
          ],
          hints: ['val p = price ?: return null', 'val q = quantity ?: return null', 'return p * q'],
          solution: `fun totalPrice(price: Int?, quantity: Int?): Int? {
    val p = price ?: return null
    val q = quantity ?: return null
    return p * q
}
`,
        },
        {
          id: 'c02-l04-e3', level: 2, extra: true, title: 'Sửa hàm hay crash',
          prompt: 'Hàm khởi đầu dùng `!!` nên crash khi tên là `null`, và crash khi tên rỗng. Sửa `initialOf(name: String?): Char` để: tên `null` hoặc rỗng → `\'?\'`; còn lại → chữ cái đầu viết hoa. Không dùng `!!`.',
          starter: `fun initialOf(name: String?): Char = name!![0].uppercaseChar()
`,
          tests: [
            { name: 'tên thường', expr: 'initialOf("phước")', expect: "'P'" },
            { name: 'null', expr: 'initialOf(null)', expect: "'?'" },
            { name: 'rỗng', expr: 'initialOf("")', expect: "'?'" },
          ],
          hints: ['Kiểm trước: if (name == null || name.isEmpty()) return \'?\'', 'Sau câu kiểm đó, name đã là String nên viết name[0].', 'return name[0].uppercaseChar()'],
          solution: `fun initialOf(name: String?): Char {
    if (name == null || name.isEmpty()) return '?'
    return name[0].uppercaseChar()
}
`,
        },
      ],
      quiz: [
        { q: '`val s: String? = null; println(s!!.length)` khi chạy sẽ thế nào?', options: ['Ném NullPointerException', 'In ra 0', 'In ra null', 'Lỗi biên dịch'], answer: 0, explain: '!! ném NPE khi giá trị là null.' },
        { q: 'Cách nào an toàn nhất để lấy độ dài khi s có thể null và mặc định 0?', options: ['s?.length ?: 0', 's!!.length', 's.length ?: 0', 'if (s) s.length else 0'], answer: 0, explain: '?. và ?: không bao giờ ném NPE.' },
        { q: 'Vì sao `requireNotNull(x) { "…" }` tốt hơn `x!!` khi thiếu x là lỗi thật?', options: ['Ném lỗi có thông báo rõ ràng, dễ tìm nguyên nhân', 'Nó không bao giờ ném lỗi', 'Nó tự tạo giá trị mặc định', 'Nó chạy nhanh hơn'], answer: 0, explain: 'Thông báo do bạn viết giúp biết ngay thiếu gì.' },
      ],
    },

    // ---------------------------------------------------------------- 2.5
    {
      id: 'c02-l05',
      title: 'toIntOrNull, chuỗi rỗng và dữ liệu người dùng nhập',
      minutes: 20,
      prereq: ['c02-l04'],
      concepts: ['toIntOrNull', 'isNullOrBlank', 'orEmpty', 'ifBlank', 'readln'],
      goals: [
        'Đổi chuỗi sang số an toàn bằng toIntOrNull()/toDoubleOrNull()',
        'Xử lý null và chuỗi rỗng cùng lúc bằng isNullOrBlank, orEmpty, ifBlank',
        'Đọc dữ liệu từ bàn phím bằng readln()/readlnOrNull()',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const n = parseInt(input);   // "abc" → NaN, lỗi âm thầm
if (Number.isNaN(n)) { … }
const label = (input ?? "").trim() || "Chưa nhập";`,
          kt: `val n = input.toIntOrNull()    // "abc" → null
if (n == null) { … }
val label = input.orEmpty().trim().ifBlank { "Chưa nhập" }`,
          note: '`toInt()` ném lỗi khi chuỗi không phải số; `toIntOrNull()` trả về null, ép bạn xử lý trường hợp sai. Ở Android, dữ liệu từ ô nhập liệu, từ API, từ Intent đều nên xử lý theo cách này.',
        },
        {
          type: 'text',
          md: 'Các hàm hay dùng với `String?`:\n- `s.isNullOrBlank()`: true khi null, rỗng hoặc toàn khoảng trắng.\n- `s.orEmpty()`: null thì thành `""`.\n- `s.ifBlank { "mặc định" }`: chuỗi rỗng/toàn khoảng trắng thì lấy giá trị trong khối.\n\nĐọc bàn phím: `readln()` đọc một dòng (lỗi nếu hết dữ liệu), `readlnOrNull()` trả về null khi hết dữ liệu.',
        },
        {
          type: 'example',
          title: 'Đọc hai số từ bàn phím',
          code: `fun main() {
    val a = readln().trim().toIntOrNull()
    val b = readln().trim().toIntOrNull()
    if (a == null || b == null) {
        println("Hãy nhập số nguyên")
        return
    }
    println("Tổng: \${a + b}")
}`,
        },
      ],
      exercises: [
        {
          id: 'c02-l05-e1', level: 1, title: 'Tuổi hợp lệ',
          prompt: 'Viết `parseAge(input: String?): Int?` trả về tuổi nếu input (sau khi trim) là số nguyên từ 0 đến 120, ngược lại trả về `null`.',
          starter: `fun parseAge(input: String?): Int? {
    return null
}
`,
          tests: [
            { name: 'hợp lệ', expr: 'parseAge(" 21 ")', expect: '21' },
            { name: 'chữ', expr: 'parseAge("hai mốt")', expect: 'null' },
            { name: 'quá lớn', expr: 'parseAge("200")', expect: 'null' },
            { name: 'null', expr: 'parseAge(null)', expect: 'null' },
            { name: 'số 0', expr: 'parseAge("0")', expect: '0', hidden: true },
          ],
          hints: ['val n = input?.trim()?.toIntOrNull() ?: return null', 'Kiểm khoảng: n in 0..120', 'return if (n in 0..120) n else null'],
          solution: `fun parseAge(input: String?): Int? {
    val n = input?.trim()?.toIntOrNull() ?: return null
    return if (n in 0..120) n else null
}
`,
        },
        {
          id: 'c02-l05-e2', level: 2, title: 'Máy tính cộng từ bàn phím',
          prompt: 'Viết `main()` đọc **hai dòng**, mỗi dòng một số nguyên, rồi in `Tổng: <a+b>`. Nếu dòng nào không phải số nguyên thì in `Dữ liệu không hợp lệ`.',
          starter: `fun main() {
    // đọc 2 dòng bằng readln()
}
`,
          tests: [
            { name: '2 + 3', stdin: '2\n3\n', stdout: 'Tổng: 5' },
            { name: 'có khoảng trắng', stdin: '  10 \n-4\n', stdout: 'Tổng: 6' },
            { name: 'không phải số', stdin: 'abc\n3\n', stdout: 'Dữ liệu không hợp lệ' },
          ],
          hints: ['val a = readln().trim().toIntOrNull()', 'Kiểm if (a == null || b == null) { println(…); return }', 'println("Tổng: ${a + b}")'],
          solution: `fun main() {
    val a = readln().trim().toIntOrNull()
    val b = readln().trim().toIntOrNull()
    if (a == null || b == null) {
        println("Dữ liệu không hợp lệ")
        return
    }
    println("Tổng: \${a + b}")
}
`,
        },
        {
          id: 'c02-l05-e3', level: 2, title: 'Nhãn sản phẩm',
          prompt: 'Viết `productLabel(name: String?, price: String?): String`. Tên rỗng/null → `"Sản phẩm không tên"`, giá không phải số nguyên → `"liên hệ"`, còn lại `"<giá> đ"`. Kết quả dạng `"<tên> · <giá>"`. Ví dụ `productLabel("Cà phê", "29000")` → `"Cà phê · 29000 đ"`.',
          starter: `fun productLabel(name: String?, price: String?): String {
    return ""
}
`,
          tests: [
            { name: 'đủ', expr: 'productLabel("Cà phê", "29000")', expect: '"Cà phê · 29000 đ"' },
            { name: 'thiếu tên', expr: 'productLabel("  ", "15000")', expect: '"Sản phẩm không tên · 15000 đ"' },
            { name: 'giá lạ', expr: 'productLabel("Trà", "free")', expect: '"Trà · liên hệ"' },
            { name: 'null hết', expr: 'productLabel(null, null)', expect: '"Sản phẩm không tên · liên hệ"' },
          ],
          hints: ['val n = name.orEmpty().trim().ifBlank { "Sản phẩm không tên" }', 'val p = price?.trim()?.toIntOrNull()', 'val priceText = if (p != null) "$p đ" else "liên hệ"'],
          solution: `fun productLabel(name: String?, price: String?): String {
    val n = name.orEmpty().trim().ifBlank { "Sản phẩm không tên" }
    val p = price?.trim()?.toIntOrNull()
    val priceText = if (p != null) "$p đ" else "liên hệ"
    return "$n · $priceText"
}
`,
        },
        {
          id: 'c02-l05-e4', level: 2, extra: true, title: 'Số lượng từ ô nhập',
          prompt: 'Viết `parseQuantity(input: String?): Int` đọc số lượng người dùng gõ: `null` hoặc ô trống → `1` (mặc định); gõ chữ không phải số → `0`; số âm → `0`; còn lại → chính số đó (bỏ khoảng trắng hai đầu trước khi đổi).',
          starter: `fun parseQuantity(input: String?): Int = input?.toInt() ?: 1
`,
          tests: [
            { name: 'số thường', expr: 'parseQuantity(" 3 ")', expect: '3' },
            { name: 'null', expr: 'parseQuantity(null)', expect: '1' },
            { name: 'ô trống', expr: 'parseQuantity("   ")', expect: '1' },
            { name: 'gõ chữ', expr: 'parseQuantity("hai")', expect: '0' },
            { name: 'số âm', expr: 'parseQuantity("-2")', expect: '0' },
          ],
          hints: ['if (input.isNullOrBlank()) return 1', 'val n = input.trim().toIntOrNull() ?: return 0', 'return if (n < 0) 0 else n'],
          solution: `fun parseQuantity(input: String?): Int {
    if (input.isNullOrBlank()) return 1
    val n = input.trim().toIntOrNull() ?: return 0
    return if (n < 0) 0 else n
}
`,
        },
        {
          id: 'c02-l05-e5', level: 2, extra: true, title: 'Đọc ba điểm, bỏ dòng sai',
          prompt: 'Viết `main()` đọc đúng 3 dòng bằng `readln()`. Dòng nào đổi được sang số nguyên (sau khi `trim()`) thì cộng vào tổng, dòng sai thì bỏ qua. In một dòng: `Hợp lệ: <số dòng hợp lệ>, Tổng: <tổng>`.',
          starter: `fun main() {
    val a = readln().toInt()
    println("Hợp lệ: 1, Tổng: $a")
}
`,
          tests: [
            { name: 'một dòng sai', stdin: '8\nabc\n7\n', stdout: 'Hợp lệ: 2, Tổng: 15' },
            { name: 'dòng trống và số âm', stdin: ' 10 \n\n-3\n', stdout: 'Hợp lệ: 2, Tổng: 7' },
            { name: 'toàn sai', stdin: 'x\ny\nz\n', stdout: 'Hợp lệ: 0, Tổng: 0' },
          ],
          hints: ['var count = 0; var sum = 0; repeat(3) { … }', 'Trong repeat: val n = readln().trim().toIntOrNull()', 'if (n != null) { count++; sum += n }'],
          solution: `fun main() {
    var count = 0
    var sum = 0
    repeat(3) {
        val n = readln().trim().toIntOrNull()
        if (n != null) {
            count++
            sum += n
        }
    }
    println("Hợp lệ: $count, Tổng: $sum")
}
`,
        },
      ],
      quiz: [
        { q: '`"12a".toIntOrNull()` trả về gì?', options: ['null', '12', '0', 'Ném NumberFormatException'], answer: 0, explain: 'toIntOrNull trả null khi chuỗi không phải số nguyên hợp lệ.' },
        { q: '`val s: String? = "   "; println(s.isNullOrBlank())` in gì?', options: ['true', 'false', 'null', 'Lỗi biên dịch vì s có thể null'], answer: 0, explain: 'isNullOrBlank gọi được trên String? và coi chuỗi toàn khoảng trắng là blank.' },
        { q: 'Khác nhau giữa `"x".toInt()` và `"x".toIntOrNull()`?', options: ['toInt ném lỗi, toIntOrNull trả null', 'Không khác', 'toInt trả 0, toIntOrNull trả null', 'toIntOrNull chỉ dùng cho số âm'], answer: 0, explain: 'Dữ liệu người dùng nhập nên dùng bản OrNull để tự xử lý trường hợp sai.' },
      ],
    },

    // ---------------------------------------------------------------- 2.6
    {
      id: 'c02-l06',
      title: 'lateinit và by lazy',
      minutes: 15,
      prereq: ['c02-l05'],
      concepts: ['lateinit', 'lazy', 'class-property-preview'],
      goals: [
        'Biết lateinit var dùng khi giá trị được gán sau (ví dụ trong onCreate của Activity)',
        'Biết by lazy tính giá trị lần đầu được dùng rồi nhớ lại',
        'Chọn đúng giữa String?, lateinit và by lazy',
      ],
      sections: [
        {
          type: 'text',
          md: 'Bài này cần một chút về **class** (học kỹ ở chương 4). Tạm hiểu: `class Screen { … }` gom dữ liệu (thuộc tính) và hàm lại; tạo đối tượng bằng `Screen()`.\n\n**`lateinit var`**: thuộc tính kiểu không null nhưng chưa có giá trị lúc tạo đối tượng, bạn hứa sẽ gán trước khi dùng. Rất hay gặp trong Android: `lateinit var binding: …` được gán trong `onCreate()`. Dùng trước khi gán sẽ ném `UninitializedPropertyAccessException`.\n\n**`val x by lazy { … }`**: khối chỉ chạy **một lần**, lúc `x` được dùng lần đầu; các lần sau dùng lại kết quả. Hợp với thứ tốn công tạo (đọc cấu hình, tạo đối tượng nặng).',
        },
        {
          type: 'example',
          title: 'lateinit và lazy chạy lúc nào',
          code: `class Screen {
    lateinit var title: String
    val heavy: String by lazy {
        println("…đang tính heavy (chỉ một lần)")
        "dữ liệu nặng"
    }
    fun ready(): Boolean = this::title.isInitialized
}

fun main() {
    val s = Screen()
    println(s.ready())        // false
    s.title = "Trang chủ"
    println(s.ready())        // true
    println(s.heavy)
    println(s.heavy)          // không in dòng "đang tính" nữa
}`,
          output: 'false\ntrue\n…đang tính heavy (chỉ một lần)\ndữ liệu nặng\ndữ liệu nặng',
        },
        {
          type: 'tip',
          md: 'Chọn thế nào:\n- Giá trị có thể thật sự không có → `String?` (và xử lý null).\n- Chắc chắn có nhưng được gán muộn bởi hệ thống (Android lifecycle, test setup) → `lateinit var` (chỉ cho kiểu không null, không dùng với Int/Double).\n- Tính được ngay khi cần và không đổi → `val … by lazy { }`.',
        },
      ],
      exercises: [
        {
          id: 'c02-l06-e1', level: 2, title: 'Đếm số lần tính',
          prompt: 'Trong class `Config` có biến `loads` đếm số lần chạy khối tính `appName`. Hoàn thành để `appName` dùng `by lazy` (khối tăng `loads` lên 1 rồi trả về `"Trạm học"`). Hàm `demo()` gọi `appName` ba lần rồi trả về `loads`; kết quả đúng phải là 1.',
          starter: `class Config {
    var loads = 0
    val appName: String = "Trạm học"   // sửa dòng này thành by lazy
}

fun demo(): Int {
    val c = Config()
    c.appName; c.appName; c.appName
    return c.loads
}
`,
          tests: [
            { name: 'chỉ tính một lần', expr: 'demo()', expect: '1' },
            { name: 'giá trị đúng', expr: 'Config().appName', expect: '"Trạm học"' },
          ],
          hints: ['val appName: String by lazy { … }', 'Trong khối: loads++ rồi dòng cuối là giá trị "Trạm học".', 'val appName: String by lazy { loads++; "Trạm học" }'],
          solution: `class Config {
    var loads = 0
    val appName: String by lazy {
        loads++
        "Trạm học"
    }
}

fun demo(): Int {
    val c = Config()
    c.appName; c.appName; c.appName
    return c.loads
}
`,
        },
        {
          id: 'c02-l06-e2', level: 2, title: 'Gán trước khi dùng',
          prompt: 'Class `Session` có `lateinit var user: String`. Viết hàm thành viên `greeting(): String` trả về `"Xin chào <user>"` nếu `user` đã được gán, ngược lại `"Chưa đăng nhập"`. Dùng `this::user.isInitialized`.',
          starter: `class Session {
    lateinit var user: String
    fun greeting(): String = "Chưa đăng nhập"
}

fun before(): String = Session().greeting()
fun after(): String {
    val s = Session()
    s.user = "Phước"
    return s.greeting()
}
`,
          tests: [
            { name: 'chưa gán', expr: 'before()', expect: '"Chưa đăng nhập"' },
            { name: 'đã gán', expr: 'after()', expect: '"Xin chào Phước"' },
          ],
          hints: ['Kiểm: if (this::user.isInitialized)', 'Đã gán thì dùng user bình thường.', 'fun greeting() = if (this::user.isInitialized) "Xin chào $user" else "Chưa đăng nhập"'],
          solution: `class Session {
    lateinit var user: String
    fun greeting(): String = if (this::user.isInitialized) "Xin chào $user" else "Chưa đăng nhập"
}

fun before(): String = Session().greeting()
fun after(): String {
    val s = Session()
    s.user = "Phước"
    return s.greeting()
}
`,
        },
      ],
      quiz: [
        { q: '`lateinit` dùng được với kiểu nào?', options: ['Kiểu không null, không phải kiểu số nguyên thủy (vd String, class)', 'Int và Double', 'Mọi kiểu kể cả String?', 'Chỉ val'], answer: 0, explain: 'lateinit chỉ cho var, kiểu không null, không dùng với Int/Long/Double/Boolean…' },
        { q: 'Khối trong `by lazy { }` chạy khi nào?', options: ['Lần đầu thuộc tính được đọc, và chỉ một lần', 'Mỗi lần thuộc tính được đọc', 'Lúc tạo đối tượng', 'Không bao giờ nếu là val'], answer: 0, explain: 'lazy tính lần đầu rồi nhớ kết quả.' },
        { q: 'Đọc một `lateinit var` chưa được gán thì sao?', options: ['Ném UninitializedPropertyAccessException', 'Trả về null', 'Trả về chuỗi rỗng', 'Lỗi biên dịch'], answer: 0, explain: 'Trình biên dịch tin bạn sẽ gán; quên gán thì lỗi khi chạy.' },
      ],
    },
  ],

  project: {
    id: 'c02-project',
    title: 'Project chương 2: Kiểm tra form đăng ký',
    prompt: 'Viết `validateSignup(name: String?, email: String?, age: String?): String` kiểm dữ liệu form đăng ký, trả về **lỗi đầu tiên** theo thứ tự:\n- Tên null/toàn khoảng trắng → `"Thiếu tên"`.\n- Email null/blank hoặc không có đúng một dấu `@` với phần trước và sau `@` đều không rỗng → `"Email không hợp lệ"`.\n- Tuổi không phải số nguyên hoặc ngoài 13..100 → `"Tuổi không hợp lệ"`.\n- Hợp lệ hết → `"OK: <tên đã trim>, <email chữ thường>, <tuổi>"`.\nKhông dùng `!!`.',
    starter: `fun validateSignup(name: String?, email: String?, age: String?): String {
    return ""
}
`,
    tests: [
      { name: 'hợp lệ', expr: 'validateSignup(" Phước ", "Phuoc@UIT.edu.vn", "22")', expect: '"OK: Phước, phuoc@uit.edu.vn, 22"' },
      { name: 'thiếu tên', expr: 'validateSignup("  ", "a@b.c", "20")', expect: '"Thiếu tên"' },
      { name: 'email thiếu @', expr: 'validateSignup("Lan", "lan.gmail.com", "20")', expect: '"Email không hợp lệ"' },
      { name: 'email hai @', expr: 'validateSignup("Lan", "a@b@c", "20")', expect: '"Email không hợp lệ"' },
      { name: 'email trống phần trước', expr: 'validateSignup("Lan", "@b.c", "20")', expect: '"Email không hợp lệ"' },
      { name: 'tuổi chữ', expr: 'validateSignup("Lan", "a@b.c", "hai mươi")', expect: '"Tuổi không hợp lệ"' },
      { name: 'tuổi nhỏ', expr: 'validateSignup("Lan", "a@b.c", "12")', expect: '"Tuổi không hợp lệ"' },
      { name: 'tuổi null', expr: 'validateSignup("Lan", "a@b.c", null)', expect: '"Tuổi không hợp lệ"' },
    ],
    hints: [
      'Tên: val n = name?.trim(); if (n.isNullOrEmpty()) return "Thiếu tên"',
      'Email: đếm dấu @ bằng vòng for (c in e) if (c == \'@\') count++; rồi dùng substringBefore/substringAfter kiểm hai phần không rỗng.',
      'Tuổi: val a = age?.trim()?.toIntOrNull(); if (a == null || a !in 13..100) return "Tuổi không hợp lệ"',
    ],
    solution: `fun validateSignup(name: String?, email: String?, age: String?): String {
    val n = name?.trim()
    if (n.isNullOrEmpty()) return "Thiếu tên"

    val e = email?.trim()?.lowercase()
    if (e.isNullOrEmpty()) return "Email không hợp lệ"
    var at = 0
    for (c in e) if (c == '@') at++
    if (at != 1 || e.substringBefore("@").isEmpty() || e.substringAfter("@").isEmpty()) return "Email không hợp lệ"

    val a = age?.trim()?.toIntOrNull()
    if (a == null || a !in 13..100) return "Tuổi không hợp lệ"

    return "OK: $n, $e, $a"
}
`,
  },
};
