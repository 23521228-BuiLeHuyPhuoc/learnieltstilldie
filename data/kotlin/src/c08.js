/* Xưởng Kotlin · Chương 8: Project Kotlin console "Quản lý chi tiêu" (có hướng dẫn từng bước).
   Mỗi bài xây một phần; code khởi đầu của bài sau đã có sẵn phần của bài trước để chấm độc lập.
   Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

const MODEL = `enum class Category(val label: String) {
    FOOD("Ăn uống"), TRANSPORT("Đi lại"), STUDY("Học tập"), FUN("Giải trí"), OTHER("Khác")
}

data class Expense(val id: Int, val date: String, val title: String, val amount: Int, val category: Category)
`;

module.exports = {
  id: 'c08',
  part: 'kotlin',
  no: 8,
  title: 'Project Kotlin console: Quản lý chi tiêu',
  summary: 'Ghép mọi kiến thức Phần 1 thành một chương trình hoàn chỉnh: mô hình dữ liệu bằng enum và data class, đọc dữ liệu có kiểm lỗi, thống kê bằng collection, báo cáo và cảnh báo ngân sách. Logic này sẽ được dùng lại trong Project Kotlin 1 trên Android.',
  lessons: [
    // ---------------------------------------------------------------- 8.1
    {
      id: 'c08-l01',
      title: 'Phân tích yêu cầu và mô hình dữ liệu',
      minutes: 20,
      prereq: ['c07-l04'],
      concepts: ['modeling', 'enum', 'data-class', 'validation'],
      goals: [
        'Chuyển yêu cầu thành mô hình: enum Category và data class Expense',
        'Kiểm dữ liệu hợp lệ ngay khi tạo đối tượng',
        'Viết vài hàm tiện ích (extension) cho mô hình',
      ],
      sections: [
        {
          type: 'text',
          md: '**Yêu cầu:** ghi lại các khoản chi gồm ngày (`yyyy-MM-dd`), nội dung, số tiền (đồng, số nguyên dương), danh mục (Ăn uống, Đi lại, Học tập, Giải trí, Khác). Cần thống kê theo danh mục, theo tháng, và cảnh báo khi vượt ngân sách.\n\n**Mô hình:**\n- Danh mục cố định, mỗi cái có nhãn tiếng Việt → `enum class Category(val label: String)`.\n- Một khoản chi là dữ liệu thuần, so sánh theo giá trị, cần copy khi sửa → `data class Expense(…)`.\n- Ngày giữ dạng chuỗi `yyyy-MM-dd`: so sánh chuỗi đúng thứ tự thời gian, lấy tháng bằng `take(7)`.\n\nNguyên tắc: dữ liệu sai không được lọt vào mô hình. Kiểm ở một chỗ (hàm tạo có kiểm tra) thay vì rải khắp nơi.',
        },
        { type: 'example', title: 'Mô hình', code: MODEL + `
fun main() {
    val e = Expense(1, "2026-11-28", "Cơm trưa", 45_000, Category.FOOD)
    println("\${e.title} · \${e.category.label} · \${e.amount} đ")
    println(e.date.take(7))
}`, output: 'Cơm trưa · Ăn uống · 45000 đ\n2026-11' },
      ],
      exercises: [
        {
          id: 'c08-l01-e1', level: 2, title: 'Tạo khoản chi có kiểm tra',
          prompt: 'Với mô hình có sẵn, viết `fun createExpense(id: Int, date: String, title: String, amount: Int, category: Category): Expense` dùng `require` kiểm: ngày đúng dạng `yyyy-MM-dd` (dùng `Regex("""\\d{4}-\\d{2}-\\d{2}""")`) → `"Ngày sai định dạng"`; tiêu đề trim không rỗng → `"Thiếu nội dung"`; amount > 0 → `"Số tiền phải dương"`. Tiêu đề được lưu sau khi trim.',
          starter: MODEL + `
fun createExpense(id: Int, date: String, title: String, amount: Int, category: Category): Expense =
    Expense(id, date, title, amount, category)
`,
          tests: [
            { name: 'hợp lệ', expr: 'createExpense(1, "2026-11-28", "  Cơm trưa ", 45000, Category.FOOD)', expect: 'Expense(1, "2026-11-28", "Cơm trưa", 45000, Category.FOOD)' },
            { name: 'ngày sai', expr: 'runCatching { createExpense(1, "28/11/2026", "x", 1, Category.OTHER) }.exceptionOrNull()?.message', expect: '"Ngày sai định dạng"' },
            { name: 'thiếu nội dung', expr: 'runCatching { createExpense(1, "2026-11-28", "  ", 1, Category.OTHER) }.exceptionOrNull()?.message', expect: '"Thiếu nội dung"' },
            { name: 'số tiền âm', expr: 'runCatching { createExpense(1, "2026-11-28", "x", -5, Category.OTHER) }.exceptionOrNull()?.message', expect: '"Số tiền phải dương"' },
          ],
          hints: ['require(Regex("""\\d{4}-\\d{2}-\\d{2}""").matches(date)) { "Ngày sai định dạng" }', 'val t = title.trim(); require(t.isNotEmpty()) { "Thiếu nội dung" }', 'require(amount > 0) { "Số tiền phải dương" }; return Expense(id, date, t, amount, category)'],
          solution: MODEL + `
private val DATE = Regex("""\\d{4}-\\d{2}-\\d{2}""")

fun createExpense(id: Int, date: String, title: String, amount: Int, category: Category): Expense {
    require(DATE.matches(date)) { "Ngày sai định dạng" }
    val t = title.trim()
    require(t.isNotEmpty()) { "Thiếu nội dung" }
    require(amount > 0) { "Số tiền phải dương" }
    return Expense(id, date, t, amount, category)
}
`,
        },
        {
          id: 'c08-l01-e2', level: 1, title: 'Tiện ích cho Expense',
          prompt: 'Viết extension `val Expense.month: String` (7 ký tự đầu của ngày) và `fun Expense.isLarge(limit: Int = 200_000): Boolean` (amount ≥ limit), và `fun Expense.line(): String` = `"<ngày> | <danh mục label> | <tiêu đề> | <số tiền> đ"`.',
          starter: MODEL,
          tests: [
            { name: 'tháng', expr: 'Expense(1, "2026-11-28", "Sách", 120000, Category.STUDY).month', expect: '"2026-11"' },
            { name: 'lớn', expr: 'Expense(1, "2026-11-28", "Laptop", 9000000, Category.STUDY).isLarge()', expect: 'true' },
            { name: 'ngưỡng riêng', expr: 'Expense(1, "2026-11-28", "Sách", 120000, Category.STUDY).isLarge(100000)', expect: 'true' },
            { name: 'dòng', expr: 'Expense(1, "2026-11-28", "Grab", 35000, Category.TRANSPORT).line()', expect: '"2026-11-28 | Đi lại | Grab | 35000 đ"' },
          ],
          hints: ['val Expense.month: String get() = date.take(7)', 'fun Expense.isLarge(limit: Int = 200_000) = amount >= limit', 'fun Expense.line() = "$date | ${category.label} | $title | $amount đ"'],
          solution: MODEL + `
val Expense.month: String get() = date.take(7)
fun Expense.isLarge(limit: Int = 200_000): Boolean = amount >= limit
fun Expense.line(): String = "$date | \${category.label} | $title | $amount đ"
`,
        },
      ],
      quiz: [
        { q: 'Vì sao Category dùng enum thay vì String?', options: ['Tập giá trị cố định, gõ sai bị bắt lúc biên dịch, when kiểm đủ nhánh', 'Vì String không lưu được tiếng Việt', 'Để chạy nhanh hơn', 'Không có lý do'], answer: 0, explain: 'Chuỗi tự do dễ gõ sai "Ăn uống" thành "an uong".' },
        { q: 'Vì sao giữ ngày dạng "yyyy-MM-dd"?', options: ['So sánh chuỗi đúng thứ tự thời gian và lấy tháng bằng take(7) dễ dàng', 'Vì Kotlin chỉ đọc được dạng này', 'Để tiết kiệm bộ nhớ', 'Vì là chuẩn Việt Nam'], answer: 0, explain: 'Dạng ISO sắp xếp được như chuỗi.' },
      ],
    },

    // ---------------------------------------------------------------- 8.2
    {
      id: 'c08-l02',
      title: 'Đọc dữ liệu và xử lý lỗi từng dòng',
      minutes: 25,
      prereq: ['c08-l01'],
      concepts: ['parsing', 'result', 'error-report', 'enum-valueOf'],
      goals: [
        'Đọc một dòng CSV thành Expense, trả Result để biết lý do lỗi',
        'Đọc nhiều dòng: giữ dòng hợp lệ, báo dòng lỗi kèm số dòng',
        'Tra enum từ chuỗi an toàn bằng entries.find',
      ],
      sections: [
        {
          type: 'text',
          md: 'Định dạng mỗi dòng: `ngày;nội dung;số tiền;MÃ_DANH_MỤC` (ví dụ `2026-11-28;Cơm trưa;45000;FOOD`).\n\nĐừng dùng `Category.valueOf(s)` trên dữ liệu người dùng vì nó ném lỗi khi không có; dùng `Category.entries.find { it.name == s }` để nhận `null` rồi tự báo lỗi rõ ràng. Mỗi dòng lỗi phải nói **dòng nào, sai gì**, người dùng mới sửa được.',
        },
      ],
      exercises: [
        {
          id: 'c08-l02-e1', level: 2, title: 'Đọc một dòng',
          prompt: 'Viết `fun parseExpense(line: String, id: Int): Result<Expense>`: tách bằng `;` (trim từng phần), phải đủ 4 phần → `"Thiếu cột"`; số tiền không phải số nguyên dương → `"Số tiền không hợp lệ"`; mã danh mục không có → `"Danh mục lạ: <mã>"`; ngày sai dạng → `"Ngày sai định dạng"`; nội dung rỗng → `"Thiếu nội dung"`. Lỗi trả `Result.failure(IllegalArgumentException(thông báo))`.',
          starter: MODEL + `
fun parseExpense(line: String, id: Int): Result<Expense> = Result.failure(IllegalArgumentException("chưa làm"))
`,
          tests: [
            { name: 'hợp lệ', expr: 'parseExpense("2026-11-28; Cơm trưa ;45000;FOOD", 7).getOrNull()', expect: 'Expense(7, "2026-11-28", "Cơm trưa", 45000, Category.FOOD)' },
            { name: 'thiếu cột', expr: 'parseExpense("2026-11-28;Cơm;45000", 1).exceptionOrNull()?.message', expect: '"Thiếu cột"' },
            { name: 'số tiền chữ', expr: 'parseExpense("2026-11-28;Cơm;bốn lăm;FOOD", 1).exceptionOrNull()?.message', expect: '"Số tiền không hợp lệ"' },
            { name: 'danh mục lạ', expr: 'parseExpense("2026-11-28;Cơm;45000;DRINK", 1).exceptionOrNull()?.message', expect: '"Danh mục lạ: DRINK"' },
            { name: 'ngày sai', expr: 'parseExpense("28-11-2026;Cơm;45000;FOOD", 1).exceptionOrNull()?.message', expect: '"Ngày sai định dạng"' },
          ],
          hints: ['Bọc trong runCatching { … } và dùng require(…) { "thông báo" } cho từng điều kiện.', 'val parts = line.split(";").map { it.trim() }; require(parts.size == 4) { "Thiếu cột" }', 'val cat = Category.entries.find { it.name == parts[3] }; require(cat != null) { "Danh mục lạ: ${parts[3]}" } (sau require, cat được smart cast thành Category)'],
          solution: MODEL + `
private val DATE = Regex("""\\d{4}-\\d{2}-\\d{2}""")

fun parseExpense(line: String, id: Int): Result<Expense> = runCatching {
    val parts = line.split(";").map { it.trim() }
    require(parts.size == 4) { "Thiếu cột" }
    val (date, title, amountText, catText) = parts
    val amount = amountText.toIntOrNull()
    require(amount != null && amount > 0) { "Số tiền không hợp lệ" }
    val cat = Category.entries.find { it.name == catText }
    require(cat != null) { "Danh mục lạ: $catText" }
    require(DATE.matches(date)) { "Ngày sai định dạng" }
    require(title.isNotEmpty()) { "Thiếu nội dung" }
    Expense(id, date, title, amount, cat)
}
`,
        },
        {
          id: 'c08-l02-e2', level: 2, title: 'Đọc cả file',
          prompt: 'Dùng `parseExpense` có sẵn, viết `fun parseAll(text: String): Pair<List<Expense>, List<String>>`: duyệt từng dòng (bỏ dòng trống và dòng bắt đầu bằng `#`), id tăng dần từ 1 chỉ cho dòng hợp lệ; dòng lỗi ghi `"Dòng <số dòng trong file>: <lý do>"`.',
          starter: MODEL + `
private val DATE = Regex("""\\d{4}-\\d{2}-\\d{2}""")

fun parseExpense(line: String, id: Int): Result<Expense> = runCatching {
    val parts = line.split(";").map { it.trim() }
    require(parts.size == 4) { "Thiếu cột" }
    val (date, title, amountText, catText) = parts
    val amount = amountText.toIntOrNull()
    require(amount != null && amount > 0) { "Số tiền không hợp lệ" }
    val cat = Category.entries.find { it.name == catText }
    require(cat != null) { "Danh mục lạ: $catText" }
    require(DATE.matches(date)) { "Ngày sai định dạng" }
    require(title.isNotEmpty()) { "Thiếu nội dung" }
    Expense(id, date, title, amount, cat)
}

fun parseAll(text: String): Pair<List<Expense>, List<String>> = emptyList<Expense>() to emptyList()
`,
          tests: [
            { name: 'hỗn hợp', expr: 'parseAll("# chi tiêu\\n2026-11-01;Cơm;40000;FOOD\\n\\n2026-11-02;Vé;x;TRANSPORT\\n2026-11-03;Sách;90000;STUDY")', expect: 'listOf(Expense(1, "2026-11-01", "Cơm", 40000, Category.FOOD), Expense(2, "2026-11-03", "Sách", 90000, Category.STUDY)) to listOf("Dòng 4: Số tiền không hợp lệ")' },
            { name: 'rỗng', expr: 'parseAll("")', expect: 'emptyList<Expense>() to emptyList<String>()' },
          ],
          hints: ['val ok = mutableListOf<Expense>(); val errors = mutableListOf<String>()', 'for ((i, raw) in text.lines().withIndex()) { val line = raw.trim(); if (line.isEmpty() || line.startsWith("#")) continue; … }', 'parseExpense(line, ok.size + 1).fold(onSuccess = { ok.add(it) }, onFailure = { errors.add("Dòng ${i + 1}: ${it.message}") })'],
          solution: MODEL + `
private val DATE = Regex("""\\d{4}-\\d{2}-\\d{2}""")

fun parseExpense(line: String, id: Int): Result<Expense> = runCatching {
    val parts = line.split(";").map { it.trim() }
    require(parts.size == 4) { "Thiếu cột" }
    val (date, title, amountText, catText) = parts
    val amount = amountText.toIntOrNull()
    require(amount != null && amount > 0) { "Số tiền không hợp lệ" }
    val cat = Category.entries.find { it.name == catText }
    require(cat != null) { "Danh mục lạ: $catText" }
    require(DATE.matches(date)) { "Ngày sai định dạng" }
    require(title.isNotEmpty()) { "Thiếu nội dung" }
    Expense(id, date, title, amount, cat)
}

fun parseAll(text: String): Pair<List<Expense>, List<String>> {
    val ok = mutableListOf<Expense>()
    val errors = mutableListOf<String>()
    for ((i, raw) in text.lines().withIndex()) {
        val line = raw.trim()
        if (line.isEmpty() || line.startsWith("#")) continue
        parseExpense(line, ok.size + 1).fold(
            onSuccess = { ok.add(it) },
            onFailure = { errors.add("Dòng \${i + 1}: \${it.message}") },
        )
    }
    return ok to errors
}
`,
        },
      ],
      quiz: [
        { q: 'Vì sao không dùng `Category.valueOf(s)` với dữ liệu người dùng?', options: ['Nó ném IllegalArgumentException khi không có; dùng entries.find để tự báo lỗi rõ', 'Nó chậm', 'Nó phân biệt hoa thường', 'Nó trả null'], answer: 0, explain: 'Tự kiểm để thông báo lỗi dễ hiểu.' },
        { q: 'Báo lỗi đọc file tốt nhất nên có gì?', options: ['Số dòng và lý do cụ thể', 'Chỉ chữ "Lỗi"', 'Stack trace đầy đủ', 'Không cần báo, bỏ qua'], answer: 0, explain: 'Người dùng cần biết sửa dòng nào.' },
      ],
    },

    // ---------------------------------------------------------------- 8.3
    {
      id: 'c08-l03',
      title: 'Thống kê bằng collection',
      minutes: 25,
      prereq: ['c08-l02'],
      concepts: ['groupBy-stats', 'sumOf', 'month-filter', 'sortedByDescending', 'average'],
      goals: [
        'Tổng theo danh mục bằng groupBy + sumOf',
        'Lọc theo tháng, lấy các khoản lớn nhất',
        'Tính trung bình mỗi ngày có chi tiêu',
      ],
      sections: [
        {
          type: 'text',
          md: 'Các câu hỏi thống kê đều là chuỗi thao tác collection đã học ở chương 3:\n- Tổng theo danh mục: `groupBy { it.category }.mapValues { (_, list) -> list.sumOf { it.amount } }`.\n- Khoản lớn nhất: `sortedByDescending { it.amount }.take(n)`.\n- Theo tháng: `filter { it.date.startsWith(month) }`.\n\n`mapValues` biến đổi giá trị của Map, giữ khóa.',
        },
      ],
      exercises: [
        {
          id: 'c08-l03-e1', level: 2, title: 'Tổng theo danh mục',
          prompt: 'Viết `fun totalByCategory(xs: List<Expense>): Map<Category, Int>` chỉ gồm danh mục có chi tiêu, sắp theo tổng giảm dần (Map giữ thứ tự thêm vào).',
          starter: MODEL + `
fun totalByCategory(xs: List<Expense>): Map<Category, Int> = emptyMap()
`,
          tests: [
            { name: 'thường', expr: 'totalByCategory(listOf(Expense(1, "2026-11-01", "Cơm", 40000, Category.FOOD), Expense(2, "2026-11-02", "Sách", 90000, Category.STUDY), Expense(3, "2026-11-02", "Phở", 55000, Category.FOOD))).toList()', expect: 'listOf(Category.FOOD to 95000, Category.STUDY to 90000)' },
            { name: 'rỗng', expr: 'totalByCategory(emptyList())', expect: 'emptyMap<Category, Int>()' },
          ],
          hints: ['xs.groupBy { it.category }', '.mapValues { (_, list) -> list.sumOf { it.amount } }', 'Sắp xếp: .toList().sortedByDescending { it.second }.toMap()'],
          solution: MODEL + `
fun totalByCategory(xs: List<Expense>): Map<Category, Int> =
    xs.groupBy { it.category }
        .mapValues { (_, list) -> list.sumOf { it.amount } }
        .toList()
        .sortedByDescending { it.second }
        .toMap()
`,
        },
        {
          id: 'c08-l03-e2', level: 2, title: 'Báo cáo tháng',
          prompt: 'Viết `fun monthSummary(xs: List<Expense>, month: String): String` (month dạng `"2026-11"`): không có khoản nào → `"Tháng <month>: chưa có chi tiêu"`; ngược lại `"Tháng <month>: <tổng> đ, <số ngày có chi> ngày, TB <tổng/số ngày> đ/ngày, lớn nhất: <tiêu đề> (<số tiền>)"`. Bằng số tiền lấy khoản đứng trước.',
          starter: MODEL + `
fun monthSummary(xs: List<Expense>, month: String): String = ""
`,
          tests: [
            { name: 'có dữ liệu', expr: 'monthSummary(listOf(Expense(1, "2026-11-01", "Cơm", 40000, Category.FOOD), Expense(2, "2026-11-01", "Grab", 30000, Category.TRANSPORT), Expense(3, "2026-11-05", "Sách", 90000, Category.STUDY), Expense(4, "2026-12-01", "Phở", 50000, Category.FOOD)), "2026-11")', expect: '"Tháng 2026-11: 160000 đ, 2 ngày, TB 80000 đ/ngày, lớn nhất: Sách (90000)"' },
            { name: 'trống', expr: 'monthSummary(emptyList(), "2026-10")', expect: '"Tháng 2026-10: chưa có chi tiêu"' },
          ],
          hints: ['val inMonth = xs.filter { it.date.startsWith(month) }', 'val top = inMonth.maxByOrNull { it.amount } ?: return "Tháng $month: chưa có chi tiêu"', 'val days = inMonth.map { it.date }.distinct().size; val total = inMonth.sumOf { it.amount }'],
          solution: MODEL + `
fun monthSummary(xs: List<Expense>, month: String): String {
    val inMonth = xs.filter { it.date.startsWith(month) }
    val top = inMonth.maxByOrNull { it.amount } ?: return "Tháng $month: chưa có chi tiêu"
    val total = inMonth.sumOf { it.amount }
    val days = inMonth.map { it.date }.distinct().size
    return "Tháng $month: $total đ, $days ngày, TB \${total / days} đ/ngày, lớn nhất: \${top.title} (\${top.amount})"
}
`,
        },
      ],
      quiz: [
        { q: '`mapOf("a" to listOf(1, 2)).mapValues { (_, v) -> v.sum() }` cho gì?', options: ['{a=3}', '{a=[1, 2]}', '[3]', '{3=a}'], answer: 0, explain: 'mapValues giữ khóa, đổi giá trị.' },
        { q: 'Đếm số ngày khác nhau có chi tiêu viết thế nào?', options: ['xs.map { it.date }.distinct().size', 'xs.size', 'xs.count { it.date }', 'xs.groupBy { it.amount }.size'], answer: 0, explain: 'Nhiều khoản có thể cùng ngày.' },
      ],
    },

    // ---------------------------------------------------------------- 8.4
    {
      id: 'c08-l04',
      title: 'Cảnh báo ngân sách và kiểm thử logic',
      minutes: 25,
      prereq: ['c08-l03'],
      concepts: ['budget-rules', 'when-thresholds', 'self-testing'],
      goals: [
        'Viết luật cảnh báo theo ngưỡng phần trăm bằng when',
        'Tách logic thuần (không in, không đọc file) để dễ kiểm thử',
        'Tự viết hàm kiểm tra nhỏ để tin vào code của mình',
      ],
      sections: [
        {
          type: 'text',
          md: 'Logic tốt là **hàm thuần**: nhận dữ liệu, trả kết quả, không in ra màn hình, không đọc file. Nhờ vậy kiểm thử chỉ cần so kết quả, giống cách Trạm học đang chấm bài của bạn. Trên Android, phần này nằm trong ViewModel/UseCase và được unit test bằng JUnit; phần in ra màn hình chỉ là lớp mỏng bên ngoài.',
        },
      ],
      exercises: [
        {
          id: 'c08-l04-e1', level: 2, title: 'Cảnh báo ngân sách',
          prompt: 'Viết `fun budgetWarnings(xs: List<Expense>, budgets: Map<Category, Int>): List<String>`: với từng danh mục **có trong budgets** (giữ thứ tự của budgets), tính phần trăm đã chi = tổng × 100 / ngân sách (chia số nguyên). ≥ 100 → `"<label>: VƯỢT ngân sách (<p>%)"`; ≥ 80 → `"<label>: sắp hết (<p>%)"`; còn lại không cảnh báo.',
          starter: MODEL + `
fun budgetWarnings(xs: List<Expense>, budgets: Map<Category, Int>): List<String> = emptyList()
`,
          tests: [
            { name: 'hai mức', expr: 'budgetWarnings(listOf(Expense(1, "2026-11-01", "Cơm", 900000, Category.FOOD), Expense(2, "2026-11-02", "Phim", 250000, Category.FUN), Expense(3, "2026-11-03", "Grab", 100000, Category.TRANSPORT)), mapOf(Category.FOOD to 1_000_000, Category.FUN to 200_000, Category.TRANSPORT to 500_000))', expect: 'listOf("Ăn uống: sắp hết (90%)", "Giải trí: VƯỢT ngân sách (125%)")' },
            { name: 'không cảnh báo', expr: 'budgetWarnings(emptyList(), mapOf(Category.FOOD to 100))', expect: 'emptyList<String>()' },
          ],
          hints: ['budgets.mapNotNull { (cat, limit) -> … }', 'val spent = xs.filter { it.category == cat }.sumOf { it.amount }; val p = spent * 100 / limit', 'when { p >= 100 -> "${cat.label}: VƯỢT ngân sách ($p%)"; p >= 80 -> "${cat.label}: sắp hết ($p%)"; else -> null }'],
          solution: MODEL + `
fun budgetWarnings(xs: List<Expense>, budgets: Map<Category, Int>): List<String> =
    budgets.mapNotNull { (cat, limit) ->
        val spent = xs.filter { it.category == cat }.sumOf { it.amount }
        val p = spent * 100 / limit
        when {
            p >= 100 -> "\${cat.label}: VƯỢT ngân sách ($p%)"
            p >= 80 -> "\${cat.label}: sắp hết ($p%)"
            else -> null
        }
    }
`,
        },
        {
          id: 'c08-l04-e2', level: 2, title: 'Tự viết bộ kiểm tra',
          prompt: 'Viết `fun check(name: String, actual: Any?, expected: Any?): String` trả `"✓ <name>"` nếu bằng nhau, ngược lại `"✗ <name>: nhận <actual>, mong đợi <expected>"`. Rồi viết `fun runChecks(): List<String>` gọi `check` cho 3 trường hợp của hàm `discount` có sẵn (đều đúng): (100000, false) → 100000; (100000, true) → 90000; (0, true) → 0.',
          starter: `fun discount(amount: Int, member: Boolean): Int = if (member) amount - amount / 10 else amount

fun check(name: String, actual: Any?, expected: Any?): String = ""

fun runChecks(): List<String> = emptyList()
`,
          tests: [
            { name: 'check đúng', expr: 'check("cộng", 1 + 1, 2)', expect: '"✓ cộng"' },
            { name: 'check sai', expr: 'check("nhân", 2 * 3, 5)', expect: '"✗ nhân: nhận 6, mong đợi 5"' },
            { name: 'bộ kiểm tra', expr: 'runChecks().size to runChecks().all { it.startsWith("✓") }', expect: '3 to true' },
          ],
          hints: ['fun check(…) = if (actual == expected) "✓ $name" else "✗ $name: nhận $actual, mong đợi $expected"', 'runChecks: listOf(check("khách thường", discount(100000, false), 100000), …)', 'Thêm hai check còn lại cho thành viên và số 0.'],
          solution: `fun discount(amount: Int, member: Boolean): Int = if (member) amount - amount / 10 else amount

fun check(name: String, actual: Any?, expected: Any?): String =
    if (actual == expected) "✓ $name" else "✗ $name: nhận $actual, mong đợi $expected"

fun runChecks(): List<String> = listOf(
    check("khách thường", discount(100_000, false), 100_000),
    check("thành viên", discount(100_000, true), 90_000),
    check("số 0", discount(0, true), 0),
)
`,
        },
      ],
      quiz: [
        { q: 'Vì sao nên tách logic thành hàm thuần (không in, không đọc file)?', options: ['Kiểm thử dễ: chỉ cần so kết quả với giá trị mong đợi', 'Vì Kotlin bắt buộc', 'Để chạy nhanh hơn', 'Để code ngắn hơn'], answer: 0, explain: 'Đây là lý do ViewModel/UseCase test được bằng JUnit.' },
        { q: '`mapNotNull` khác `map` ở đâu?', options: ['Bỏ các kết quả null', 'Chỉ chạy trên Map', 'Không trả danh sách', 'Giữ thứ tự ngược'], answer: 0, explain: 'Tiện khi chỉ một số phần tử sinh ra kết quả.' },
      ],
    },
  ],

  project: {
    id: 'c08-project',
    title: 'Project chương 8: Ứng dụng chi tiêu hoàn chỉnh',
    prompt: 'Viết `class ExpenseTracker` (dùng mô hình có sẵn):\n- `fun add(date: String, title: String, amount: Int, category: Category): Result<Expense>`: kiểm như bài 8.1 (ngày `yyyy-MM-dd`, nội dung trim không rỗng, số tiền > 0), id tự tăng từ 1; lỗi thì không thêm.\n- `fun remove(id: Int): Boolean`.\n- `val all: List<Expense>` chỉ đọc, sắp theo ngày tăng dần rồi id.\n- `fun report(month: String): String`: các dòng `"<ngày> <tiêu đề>: <số tiền>"` của tháng đó, rồi dòng `"Tổng: <tổng>"`, nối bằng `"\\n"`. Tháng không có gì → `"Tổng: 0"`.',
    starter: MODEL + `
class ExpenseTracker
`,
    tests: [
      { name: 'thêm và id', expr: 'ExpenseTracker().run { add("2026-11-02", "Phở", 50000, Category.FOOD); add("2026-11-01", "Cơm", 40000, Category.FOOD).getOrNull()?.id }', expect: '2' },
      { name: 'sắp theo ngày', expr: 'ExpenseTracker().apply { add("2026-11-02", "Phở", 50000, Category.FOOD); add("2026-11-01", "Cơm", 40000, Category.FOOD) }.all.map { it.title }', expect: 'listOf("Cơm", "Phở")' },
      { name: 'lỗi không thêm', expr: 'ExpenseTracker().run { add("2026-11-01", "  ", 1000, Category.OTHER).isFailure to all.size }', expect: 'true to 0' },
      { name: 'xóa', expr: 'ExpenseTracker().run { add("2026-11-01", "Cơm", 40000, Category.FOOD); remove(1) to remove(1) }', expect: 'true to false' },
      { name: 'báo cáo', expr: 'ExpenseTracker().apply { add("2026-11-02", "Phở", 50000, Category.FOOD); add("2026-11-01", "Cơm", 40000, Category.FOOD); add("2026-12-01", "Vé", 20000, Category.TRANSPORT) }.report("2026-11")', expect: '"2026-11-01 Cơm: 40000\\n2026-11-02 Phở: 50000\\nTổng: 90000"' },
      { name: 'tháng trống', expr: 'ExpenseTracker().report("2026-01")', expect: '"Tổng: 0"' },
    ],
    hints: [
      'private val items = mutableListOf<Expense>(); private var nextId = 1; val all: List<Expense> get() = items.sortedWith(compareBy({ it.date }, { it.id }))',
      'add: runCatching { require(…); require(…); require(…); Expense(nextId++, date, title.trim(), amount, category).also { items.add(it) } }',
      'report: val inMonth = all.filter { it.date.startsWith(month) }; (inMonth.map { "${it.date} ${it.title}: ${it.amount}" } + "Tổng: ${inMonth.sumOf { it.amount }}").joinToString("\\n")',
    ],
    solution: MODEL + `
class ExpenseTracker {
    private val items = mutableListOf<Expense>()
    private var nextId = 1
    private val dateRe = Regex("""\\d{4}-\\d{2}-\\d{2}""")

    val all: List<Expense> get() = items.sortedWith(compareBy({ it.date }, { it.id }))

    fun add(date: String, title: String, amount: Int, category: Category): Result<Expense> = runCatching {
        require(dateRe.matches(date)) { "Ngày sai định dạng" }
        val t = title.trim()
        require(t.isNotEmpty()) { "Thiếu nội dung" }
        require(amount > 0) { "Số tiền phải dương" }
        Expense(nextId++, date, t, amount, category).also { items.add(it) }
    }

    fun remove(id: Int): Boolean = items.removeIf { it.id == id }

    fun report(month: String): String {
        val inMonth = all.filter { it.date.startsWith(month) }
        val lines = inMonth.map { "\${it.date} \${it.title}: \${it.amount}" }
        return (lines + "Tổng: \${inMonth.sumOf { it.amount }}").joinToString("\\n")
    }
}
`,
  },
};
