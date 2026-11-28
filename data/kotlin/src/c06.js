/* Xưởng Kotlin · Chương 6: Coroutines.
   Chạy bằng kotlinx-coroutines-core (có sẵn trong IntelliJ). Bài tập dùng runBlocking ở hàm ngoài cùng để test gọi được.
   Thời gian chờ (delay) giữ nhỏ để chấm nhanh. Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

module.exports = {
  id: 'c06',
  part: 'kotlin',
  no: 6,
  title: 'Coroutines: lập trình bất đồng bộ',
  summary: 'Coroutine là cách Kotlin viết code bất đồng bộ trông như code tuần tự, tương tự async/await của TypeScript nhưng có thêm cơ chế hủy và phạm vi rõ ràng. Mọi app Android hiện đại dùng coroutine để gọi mạng, đọc database mà không treo giao diện.',
  lessons: [
    // ---------------------------------------------------------------- 6.1
    {
      id: 'c06-l01',
      title: 'suspend function: so với async/await của TypeScript',
      minutes: 20,
      prereq: ['c05-l04'],
      concepts: ['suspend', 'delay', 'runBlocking', 'sequential-by-default'],
      goals: [
        'Hiểu suspend fun là hàm có thể tạm dừng mà không chặn luồng',
        'Gọi suspend fun từ coroutine (ở đây dùng runBlocking để thử)',
        'Biết code trong coroutine chạy tuần tự mặc định, không cần await',
      ],
      sections: [
        {
          type: 'compare',
          ts: `async function loadUser(id: number) {
  await sleep(100);
  return "User " + id;
}
const u = await loadUser(1);   // phải viết await`,
          kt: `suspend fun loadUser(id: Int): String {
    delay(100)                 // tạm dừng, không chặn luồng
    return "User $id"
}
val u = loadUser(1)            // trong coroutine: gọi thẳng, không cần await`,
          note: 'Trong TypeScript, gọi hàm async **không** `await` thì nhận về Promise. Trong Kotlin ngược lại: gọi suspend fun thì mặc định **chờ** kết quả; muốn chạy song song thì phải nói rõ bằng `async` (bài 2). `suspend fun` chỉ được gọi từ suspend fun khác hoặc từ coroutine. `runBlocking { }` tạo coroutine và chặn chờ: chỉ dùng trong `main` hoặc test, **không dùng trong app Android**.',
        },
        {
          type: 'example',
          title: 'Hai lời gọi tuần tự',
          code: `import kotlinx.coroutines.*

suspend fun fetchPrice(item: String): Int {
    delay(50)
    return if (item == "trà") 15_000 else 29_000
}

fun main() = runBlocking {
    val start = System.currentTimeMillis()
    val a = fetchPrice("trà")
    val b = fetchPrice("cà phê")
    val ms = System.currentTimeMillis() - start
    println("Tổng: \${a + b}")
    println(if (ms >= 100) "chạy tuần tự (~100ms)" else "song song")
}`,
          output: 'Tổng: 44000\nchạy tuần tự (~100ms)',
        },
      ],
      exercises: [
        {
          id: 'c06-l01-e1', level: 1, title: 'suspend fun đầu tiên',
          prompt: 'Viết `suspend fun greetLater(name: String): String` chờ `delay(30)` rồi trả `"Chào $name"`. Viết `fun greetNow(name: String): String = runBlocking { … }` gọi hàm đó.',
          starter: `import kotlinx.coroutines.*

suspend fun greetLater(name: String): String = ""

fun greetNow(name: String): String = ""
`,
          tests: [
            { name: 'chào', expr: 'greetNow("Lan")', expect: '"Chào Lan"' },
          ],
          hints: ['suspend fun greetLater(name: String): String { delay(30); return "Chào $name" }', 'runBlocking { … } trả về giá trị dòng cuối của khối.', 'fun greetNow(name: String) = runBlocking { greetLater(name) }'],
          solution: `import kotlinx.coroutines.*

suspend fun greetLater(name: String): String {
    delay(30)
    return "Chào $name"
}

fun greetNow(name: String): String = runBlocking { greetLater(name) }
`,
        },
        {
          id: 'c06-l01-e2', level: 2, title: 'Tải hồ sơ theo bước',
          prompt: 'Có sẵn `suspend fun fetchName(id: Int): String` và `suspend fun fetchScore(name: String): Int` (giả lập gọi mạng). Viết `suspend fun profileLine(id: Int): String` gọi lần lượt hai hàm (hàm sau cần kết quả hàm trước) và trả `"<tên>: <điểm>"`. Viết `fun profileNow(id: Int) = runBlocking { profileLine(id) }`.',
          starter: `import kotlinx.coroutines.*

suspend fun fetchName(id: Int): String { delay(20); return if (id == 1) "Lan" else "An" }
suspend fun fetchScore(name: String): Int { delay(20); return name.length * 3 }

suspend fun profileLine(id: Int): String = ""

fun profileNow(id: Int): String = runBlocking { profileLine(id) }
`,
          tests: [
            { name: 'id 1', expr: 'profileNow(1)', expect: '"Lan: 9"' },
            { name: 'id 2', expr: 'profileNow(2)', expect: '"An: 6"' },
          ],
          hints: ['Gọi như hàm thường: val name = fetchName(id)', 'val score = fetchScore(name)', 'return "$name: $score"'],
          solution: `import kotlinx.coroutines.*

suspend fun fetchName(id: Int): String { delay(20); return if (id == 1) "Lan" else "An" }
suspend fun fetchScore(name: String): Int { delay(20); return name.length * 3 }

suspend fun profileLine(id: Int): String {
    val name = fetchName(id)
    val score = fetchScore(name)
    return "$name: $score"
}

fun profileNow(id: Int): String = runBlocking { profileLine(id) }
`,
        },
      ],
      quiz: [
        { q: 'Gọi một suspend fun bên trong coroutine thì mặc định thế nào?', options: ['Chờ hàm chạy xong rồi mới đi tiếp (tuần tự)', 'Chạy song song, trả về Promise', 'Lỗi biên dịch nếu không có await', 'Bỏ qua kết quả'], answer: 0, explain: 'Khác TypeScript: không cần await, mặc định là chờ.' },
        { q: 'Có gọi được suspend fun từ một hàm thường (không suspend, không trong coroutine) không?', options: ['Không, lỗi biên dịch', 'Có', 'Có nếu thêm await', 'Chỉ trên Android'], answer: 0, explain: 'Cần ở trong coroutine hoặc suspend fun khác.' },
        { q: 'Có nên dùng runBlocking trong app Android không?', options: ['Không, nó chặn luồng; chỉ dùng trong main/test', 'Có, luôn dùng', 'Chỉ trong Activity', 'Chỉ khi gọi mạng'], answer: 0, explain: 'Trong app dùng viewModelScope/lifecycleScope (chương Android).' },
      ],
    },

    // ---------------------------------------------------------------- 6.2
    {
      id: 'c06-l02',
      title: 'launch, async/await: chạy song song',
      minutes: 20,
      prereq: ['c06-l01'],
      concepts: ['launch', 'async', 'await', 'Job', 'Deferred', 'awaitAll'],
      goals: [
        'Dùng launch cho việc không cần kết quả, async khi cần kết quả',
        'Chạy nhiều việc song song bằng async rồi await / awaitAll',
        'Hiểu Job (từ launch) và Deferred (từ async)',
      ],
      sections: [
        {
          type: 'compare',
          ts: `const [a, b] = await Promise.all([fetchPrice("trà"), fetchPrice("cà phê")]);`,
          kt: `val a = async { fetchPrice("trà") }
val b = async { fetchPrice("cà phê") }
val total = a.await() + b.await()
// nhiều việc: listOf(...).map { async { … } }.awaitAll()`,
          note: '`async { }` khởi chạy ngay và trả về `Deferred<T>` (giống Promise); `await()` lấy kết quả. `launch { }` trả về `Job`, dùng cho việc "chạy đi, không cần trả về" (ví dụ ghi log, lưu cache). Cả hai phải gọi trong một phạm vi coroutine (ở đây là khối runBlocking).',
        },
        {
          type: 'example',
          title: 'Song song nhanh hơn tuần tự',
          code: `import kotlinx.coroutines.*

suspend fun fetchPrice(item: String): Int { delay(80); return item.length * 1000 }

fun main() = runBlocking {
    val t0 = System.currentTimeMillis()
    val prices = listOf("trà", "bánh mì", "cà phê").map { async { fetchPrice(it) } }.awaitAll()
    val ms = System.currentTimeMillis() - t0
    println(prices)                                 // [3000, 7000, 6000]
    println(if (ms < 200) "song song (~80ms)" else "tuần tự")
    val job = launch { delay(10); println("launch xong") }
    job.join()                                      // chờ job xong
    println("hết")
}`,
          output: '[3000, 7000, 6000]\nsong song (~80ms)\nlaunch xong\nhết',
        },
      ],
      exercises: [
        {
          id: 'c06-l02-e1', level: 2, title: 'Tổng giá song song',
          prompt: 'Có sẵn `suspend fun price(item: String): Int`. Viết `suspend fun totalPrice(items: List<String>): Int` lấy giá **song song** bằng `async` + `awaitAll()` rồi cộng lại. Viết `fun totalNow(items: List<String>) = runBlocking { totalPrice(items) }`.',
          starter: `import kotlinx.coroutines.*

suspend fun price(item: String): Int { delay(60); return item.length * 1000 }

suspend fun totalPrice(items: List<String>): Int = 0

fun totalNow(items: List<String>): Int = runBlocking { totalPrice(items) }
`,
          tests: [
            { name: 'tổng', expr: 'totalNow(listOf("trà", "bánh", "sữa"))', expect: '10000' },
            { name: 'song song', expr: 'run { val t = System.currentTimeMillis(); totalNow(List(10) { "x" }); System.currentTimeMillis() - t < 400 }', expect: 'true' },
            { name: 'rỗng', expr: 'totalNow(emptyList())', expect: '0' },
          ],
          hints: ['async cần một CoroutineScope: bọc trong coroutineScope { … }', 'coroutineScope { items.map { async { price(it) } }.awaitAll().sum() }', 'suspend fun totalPrice(items: List<String>): Int = coroutineScope { … }'],
          solution: `import kotlinx.coroutines.*

suspend fun price(item: String): Int { delay(60); return item.length * 1000 }

suspend fun totalPrice(items: List<String>): Int = coroutineScope {
    items.map { async { price(it) } }.awaitAll().sum()
}

fun totalNow(items: List<String>): Int = runBlocking { totalPrice(items) }
`,
        },
        {
          id: 'c06-l02-e2', level: 2, title: 'Ghi nhật ký bằng launch',
          prompt: 'Viết `fun runTasks(): List<String> = runBlocking { … }`: tạo `val log = mutableListOf<String>()`, dùng `launch` chạy hai việc: việc A `delay(40)` rồi thêm `"A"`, việc B `delay(10)` rồi thêm `"B"`. Chờ cả hai xong (`joinAll`) rồi thêm `"xong"` và trả về log.',
          starter: `import kotlinx.coroutines.*

fun runTasks(): List<String> = runBlocking {
    val log = mutableListOf<String>()
    log
}
`,
          tests: [
            { name: 'thứ tự', expr: 'runTasks()', expect: 'listOf("B", "A", "xong")' },
          ],
          hints: ['val a = launch { delay(40); log.add("A") }', 'val b = launch { delay(10); log.add("B") }', 'joinAll(a, b); log.add("xong"); log'],
          solution: `import kotlinx.coroutines.*

fun runTasks(): List<String> = runBlocking {
    val log = mutableListOf<String>()
    val a = launch { delay(40); log.add("A") }
    val b = launch { delay(10); log.add("B") }
    joinAll(a, b)
    log.add("xong")
    log
}
`,
        },
        {
          id: 'c06-l02-e3', level: 2, extra: true, title: 'Song song nhưng giữ thứ tự',
          prompt: 'Có sẵn `suspend fun fetch(id: Int): String` (id càng nhỏ càng chậm). Viết `suspend fun fetchAll(ids: List<Int>): List<String>` tải **song song** bằng `async` rồi `awaitAll()`. Dù việc nào xong trước, kết quả vẫn theo **đúng thứ tự ids**. Viết `fun fetchAllNow(ids: List<Int>) = runBlocking { fetchAll(ids) }`.',
          starter: `import kotlinx.coroutines.*

suspend fun fetch(id: Int): String {
    delay((6 - id) * 30L)
    return "item$id"
}

suspend fun fetchAll(ids: List<Int>): List<String> = ids.map { fetch(it) }

fun fetchAllNow(ids: List<Int>): List<String> = runBlocking { fetchAll(ids) }
`,
          tests: [
            { name: 'đúng thứ tự', expr: 'fetchAllNow(listOf(1, 2, 3, 4, 5))', expect: 'listOf("item1", "item2", "item3", "item4", "item5")' },
            { name: 'song song', expr: 'run { val t = System.currentTimeMillis(); fetchAllNow(listOf(1, 2, 3, 4, 5)); System.currentTimeMillis() - t < 300 }', expect: 'true' },
          ],
          hints: ['Code khởi đầu chạy tuần tự nên mất 30 + 60 + … + 150 = 450ms.', 'suspend fun fetchAll(ids: List<Int>): List<String> = coroutineScope { … }', 'Bên trong: ids.map { id -> async { fetch(id) } }.awaitAll()'],
          solution: `import kotlinx.coroutines.*

suspend fun fetch(id: Int): String {
    delay((6 - id) * 30L)
    return "item$id"
}

suspend fun fetchAll(ids: List<Int>): List<String> = coroutineScope {
    ids.map { id -> async { fetch(id) } }.awaitAll()
}

fun fetchAllNow(ids: List<Int>): List<String> = runBlocking { fetchAll(ids) }
`,
        },
      ],
      quiz: [
        { q: 'Khi nào dùng `async` thay vì `launch`?', options: ['Khi cần lấy kết quả trả về (await)', 'Khi cần chạy trên luồng chính', 'Khi việc chạy rất lâu', 'Không khác nhau'], answer: 0, explain: 'async trả Deferred có kết quả; launch trả Job.' },
        { q: 'Tương đương `Promise.all` cho danh sách Deferred là gì?', options: ['awaitAll()', 'joinAll()', 'all()', 'zip()'], answer: 0, explain: 'awaitAll chờ tất cả và trả danh sách kết quả.' },
      ],
    },

    // ---------------------------------------------------------------- 6.3
    {
      id: 'c06-l03',
      title: 'Structured concurrency: coroutineScope và Job',
      minutes: 20,
      prereq: ['c06-l02'],
      concepts: ['structured-concurrency', 'coroutineScope', 'scope-waits-children', 'job-hierarchy'],
      goals: [
        'Hiểu coroutine con luôn nằm trong một phạm vi (scope); scope chỉ xong khi mọi con xong',
        'Lỗi ở một coroutine con hủy cả scope (và các con khác)',
        'Biết viewModelScope/lifecycleScope trong Android tự hủy khi màn hình đóng',
      ],
      sections: [
        {
          type: 'text',
          md: '**Structured concurrency** nghĩa là mọi coroutine đều có "cha". `coroutineScope { … }` tạo một phạm vi: nó **chỉ trả về khi mọi coroutine con bên trong đã xong**, và nếu một con ném lỗi thì các con còn lại bị hủy, lỗi được ném ra ngoài.\n\nNhờ vậy không có coroutine "mồ côi" chạy mãi. Trong Android, `viewModelScope` bị hủy khi ViewModel bị xóa, nên các việc gọi mạng đang dở cũng dừng theo, không rò rỉ bộ nhớ. Đây là điểm khác lớn so với Promise của JavaScript (Promise không hủy được).',
        },
        {
          type: 'example',
          title: 'Scope chờ con, lỗi hủy anh em',
          code: `import kotlinx.coroutines.*

suspend fun work(log: MutableList<String>) = coroutineScope {
    launch { delay(30); log.add("con 1 xong") }
    launch { delay(10); log.add("con 2 xong") }
    log.add("thân scope chạy xong trước")
}

fun main() = runBlocking {
    val log = mutableListOf<String>()
    work(log)
    log.add("sau scope")
    println(log)
    val r = runCatching {
        coroutineScope {
            launch { delay(100); log.add("không bao giờ in") }
            launch { delay(10); error("hỏng") }
        }
    }
    println(r.exceptionOrNull()?.message)   // hỏng
    println(log.contains("không bao giờ in"))  // false: bị hủy theo
}`,
          output: '[thân scope chạy xong trước, con 2 xong, con 1 xong, sau scope]\nhỏng\nfalse',
        },
      ],
      exercises: [
        {
          id: 'c06-l03-e1', level: 2, title: 'Tải dashboard',
          prompt: 'Viết `suspend fun loadDashboard(): String = coroutineScope { … }` tải song song `fetchUser()` và `fetchNotifications()` (có sẵn), trả `"<user> · <n> thông báo"`. Viết `fun dashboardNow() = runBlocking { loadDashboard() }`.',
          starter: `import kotlinx.coroutines.*

suspend fun fetchUser(): String { delay(50); return "Phước" }
suspend fun fetchNotifications(): List<String> { delay(50); return listOf("Có bài mới", "Nhắc lịch") }

suspend fun loadDashboard(): String = ""

fun dashboardNow(): String = runBlocking { loadDashboard() }
`,
          tests: [
            { name: 'nội dung', expr: 'dashboardNow()', expect: '"Phước · 2 thông báo"' },
            { name: 'song song', expr: 'run { val t = System.currentTimeMillis(); dashboardNow(); System.currentTimeMillis() - t < 95 }', expect: 'true' },
          ],
          hints: ['coroutineScope { val u = async { fetchUser() }; val n = async { fetchNotifications() }; … }', 'Dòng cuối của khối là giá trị trả về.', '"${u.await()} · ${n.await().size} thông báo"'],
          solution: `import kotlinx.coroutines.*

suspend fun fetchUser(): String { delay(50); return "Phước" }
suspend fun fetchNotifications(): List<String> { delay(50); return listOf("Có bài mới", "Nhắc lịch") }

suspend fun loadDashboard(): String = coroutineScope {
    val u = async { fetchUser() }
    val n = async { fetchNotifications() }
    "\${u.await()} · \${n.await().size} thông báo"
}

fun dashboardNow(): String = runBlocking { loadDashboard() }
`,
        },
        {
          id: 'c06-l03-e2', level: 2, title: 'Một việc lỗi, cả nhóm dừng',
          prompt: 'Viết `fun failFast(): Pair<String?, Boolean> = runBlocking { … }`: trong `runCatching { coroutineScope { … } }` chạy `launch { delay(200); finished = true }` và `launch { delay(20); throw IllegalStateException("mất mạng") }`. Trả về (message của lỗi, giá trị finished). Kết quả đúng: ("mất mạng", false).',
          starter: `import kotlinx.coroutines.*

fun failFast(): Pair<String?, Boolean> = runBlocking {
    var finished = false
    null to finished
}
`,
          tests: [
            { name: 'lỗi lan ra, việc kia bị hủy', expr: 'failFast()', expect: '"mất mạng" to false' },
          ],
          hints: ['val r = runCatching { coroutineScope { launch { … }; launch { … } } }', 'r.exceptionOrNull()?.message lấy thông báo lỗi.', 'Trả về r.exceptionOrNull()?.message to finished'],
          solution: `import kotlinx.coroutines.*

fun failFast(): Pair<String?, Boolean> = runBlocking {
    var finished = false
    val r = runCatching {
        coroutineScope {
            launch { delay(200); finished = true }
            launch { delay(20); throw IllegalStateException("mất mạng") }
        }
    }
    r.exceptionOrNull()?.message to finished
}
`,
        },
        {
          id: 'c06-l03-e3', level: 2, extra: true, title: 'Gửi thông báo cho cả nhóm',
          prompt: 'Viết `suspend fun notifyAll(users: List<String>, sent: MutableList<String>): Int` dùng `coroutineScope` và `launch` một coroutine cho mỗi người (mỗi việc `delay(20)` rồi thêm tên vào `sent`), trả về số người. Nhờ structured concurrency, `coroutineScope` **chỉ trả kết quả khi mọi coroutine con đã xong**, nên lúc hàm trả về, `sent` đã đủ tên.',
          starter: `import kotlinx.coroutines.*

suspend fun notifyAll(users: List<String>, sent: MutableList<String>): Int {
    GlobalScope.launch { for (u in users) { delay(20); sent.add(u) } }
    return users.size
}

fun notifyNow(users: List<String>): Pair<Int, Int> = runBlocking {
    val sent = mutableListOf<String>()
    val n = notifyAll(users, sent)
    n to sent.size
}
`,
          tests: [
            { name: 'gửi đủ trước khi trả về', expr: 'notifyNow(listOf("Lan", "An", "Minh"))', expect: '3 to 3' },
            { name: 'song song', expr: 'run { val t = System.currentTimeMillis(); notifyNow(List(10) { "u$it" }); System.currentTimeMillis() - t < 150 }', expect: 'true' },
          ],
          hints: ['GlobalScope.launch không gắn với ai chờ, nên hàm trả về trước khi gửi xong (rò rỉ coroutine).', '= coroutineScope { users.forEach { u -> launch { delay(20); sent.add(u) } }; users.size }', 'Giá trị cuối của khối coroutineScope là kết quả, nhưng chỉ được trả sau khi các launch con xong.'],
          solution: `import kotlinx.coroutines.*

suspend fun notifyAll(users: List<String>, sent: MutableList<String>): Int = coroutineScope {
    users.forEach { u ->
        launch {
            delay(20)
            sent.add(u)
        }
    }
    users.size
}

fun notifyNow(users: List<String>): Pair<Int, Int> = runBlocking {
    val sent = mutableListOf<String>()
    val n = notifyAll(users, sent)
    n to sent.size
}
`,
        },
      ],
      quiz: [
        { q: '`coroutineScope { launch { delay(100) } }` trả về khi nào?', options: ['Sau khi coroutine con chạy xong (~100ms)', 'Ngay lập tức', 'Không bao giờ', 'Khi gọi join'], answer: 0, explain: 'Scope luôn chờ mọi con.' },
        { q: 'Một coroutine con trong coroutineScope ném lỗi thì các con khác thế nào?', options: ['Bị hủy, lỗi ném ra ngoài scope', 'Chạy tiếp bình thường', 'Bị tạm dừng', 'Chạy lại từ đầu'], answer: 0, explain: 'Đây là structured concurrency; muốn con độc lập thì dùng supervisorScope (bài 6).' },
      ],
    },

    // ---------------------------------------------------------------- 6.4
    {
      id: 'c06-l04',
      title: 'Dispatcher: Main, IO, Default và withContext',
      minutes: 15,
      prereq: ['c06-l03'],
      concepts: ['dispatcher', 'withContext', 'main-safety'],
      goals: [
        'Biết Dispatchers.Main (giao diện), IO (mạng, file, database), Default (tính toán nặng)',
        'Chuyển luồng trong một suspend fun bằng withContext',
        'Viết hàm "main-safe": tự chuyển sang IO bên trong để ai gọi cũng an toàn',
      ],
      sections: [
        {
          type: 'text',
          md: 'Coroutine chạy trên **dispatcher**, tức nhóm luồng:\n- `Dispatchers.Main`: luồng giao diện Android. Không được làm việc nặng ở đây, nếu không app bị giật hoặc ANR.\n- `Dispatchers.IO`: gọi mạng, đọc/ghi file, database.\n- `Dispatchers.Default`: tính toán nặng dùng CPU (sắp xếp danh sách lớn, xử lý ảnh).\n\n`withContext(Dispatchers.IO) { … }` chạy khối trên IO rồi **quay lại** dispatcher cũ với kết quả. Quy ước tốt trong Android: hàm của Repository tự `withContext(Dispatchers.IO)` bên trong (main-safe), nên ViewModel gọi từ Main mà không lo. (Main chỉ có khi chạy trên Android; ví dụ ở đây dùng IO và Default.)',
        },
        {
          type: 'example',
          title: 'withContext',
          code: `import kotlinx.coroutines.*

suspend fun heavySum(n: Int): Long = withContext(Dispatchers.Default) {
    var s = 0L
    for (i in 1..n) s += i
    s
}

suspend fun readConfig(): String = withContext(Dispatchers.IO) {
    delay(20)                         // giả lập đọc file
    "theme=dark"
}

fun main() = runBlocking {
    println(heavySum(1_000_000))      // 500000500000
    println(readConfig())
    val onDefault = withContext(Dispatchers.Default) { Thread.currentThread().name.contains("DefaultDispatcher") }
    println(onDefault)                // true
}`,
          output: '500000500000\ntheme=dark\ntrue',
        },
      ],
      exercises: [
        {
          id: 'c06-l04-e1', level: 2, title: 'Repository main-safe',
          prompt: 'Viết `class NoteRepository` với `suspend fun count(text: String): Int` đếm số từ (tách bằng khoảng trắng, bỏ phần rỗng) bên trong `withContext(Dispatchers.Default)`, và trả thêm `onWorker` = tên luồng có chứa `"DefaultDispatcher"` khi tính. Cụ thể trả `Pair<Int, Boolean>`. Viết `fun countNow(text: String) = runBlocking { NoteRepository().count(text) }`.',
          starter: `import kotlinx.coroutines.*

class NoteRepository {
    suspend fun count(text: String): Pair<Int, Boolean> = 0 to false
}

fun countNow(text: String): Pair<Int, Boolean> = runBlocking { NoteRepository().count(text) }
`,
          tests: [
            { name: 'đếm từ trên luồng phụ', expr: 'countNow("học  kotlin mỗi ngày")', expect: '4 to true' },
            { name: 'rỗng', expr: 'countNow("   ")', expect: '0 to true' },
          ],
          hints: ['withContext(Dispatchers.Default) { … }', 'val n = text.split(" ").count { it.isNotEmpty() }; val w = Thread.currentThread().name.contains("DefaultDispatcher")', 'Dòng cuối của khối: n to w'],
          solution: `import kotlinx.coroutines.*

class NoteRepository {
    suspend fun count(text: String): Pair<Int, Boolean> = withContext(Dispatchers.Default) {
        val n = text.split(" ").count { it.isNotEmpty() }
        n to Thread.currentThread().name.contains("DefaultDispatcher")
    }
}

fun countNow(text: String): Pair<Int, Boolean> = runBlocking { NoteRepository().count(text) }
`,
        },
        {
          id: 'c06-l04-e2', level: 2, title: 'Xử lý đơn hàng nhiều bước',
          prompt: 'Viết `suspend fun processOrder(id: Int): String`: bước 1 đọc dữ liệu thô bằng `fetchRaw(id)` (có sẵn, trả `"qty,price"`) trong `withContext(Dispatchers.IO)`; bước 2 tính tổng tiền (qty × price, giảm 10% nếu tổng ≥ 500_000, chia số nguyên) trong `withContext(Dispatchers.Default)`; trả `"Đơn #<id>: <tổng> đ"`. Viết `fun orderNow(id: Int) = runBlocking { processOrder(id) }`.',
          starter: `import kotlinx.coroutines.*

suspend fun fetchRaw(id: Int): String { delay(20); return if (id == 1) "3,50000" else "10,60000" }

suspend fun processOrder(id: Int): String = ""

fun orderNow(id: Int): String = runBlocking { processOrder(id) }
`,
          tests: [
            { name: 'đơn nhỏ', expr: 'orderNow(1)', expect: '"Đơn #1: 150000 đ"' },
            { name: 'đơn lớn được giảm', expr: 'orderNow(2)', expect: '"Đơn #2: 540000 đ"' },
          ],
          hints: ['val raw = withContext(Dispatchers.IO) { fetchRaw(id) }', 'val total = withContext(Dispatchers.Default) { val (q, p) = raw.split(",").map { it.toInt() }; val t = q * p; if (t >= 500_000) t - t / 10 else t }', 'return "Đơn #$id: $total đ"'],
          solution: `import kotlinx.coroutines.*

suspend fun fetchRaw(id: Int): String { delay(20); return if (id == 1) "3,50000" else "10,60000" }

suspend fun processOrder(id: Int): String {
    val raw = withContext(Dispatchers.IO) { fetchRaw(id) }
    val total = withContext(Dispatchers.Default) {
        val (qty, price) = raw.split(",").map { it.trim().toInt() }
        val t = qty * price
        if (t >= 500_000) t - t / 10 else t
    }
    return "Đơn #$id: $total đ"
}

fun orderNow(id: Int): String = runBlocking { processOrder(id) }
`,
        },
      ],
      quiz: [
        { q: 'Gọi API mạng nên chạy trên dispatcher nào?', options: ['Dispatchers.IO', 'Dispatchers.Main', 'Dispatchers.Default', 'Dispatchers.Unconfined'], answer: 0, explain: 'IO dành cho việc chờ mạng, file, database.' },
        { q: '`withContext` khác `async` ở điểm nào?', options: ['withContext chạy khối rồi trả kết quả ngay (tuần tự), đổi được dispatcher', 'withContext chạy song song', 'withContext không trả giá trị', 'Không khác'], answer: 0, explain: 'Dùng withContext để đổi luồng cho một đoạn việc.' },
        { q: 'Vì sao không làm việc nặng trên Dispatchers.Main ở Android?', options: ['Luồng giao diện bị chặn, app giật hoặc ANR', 'Main không chạy được coroutine', 'Main chạy chậm hơn IO', 'Vì Main chỉ có một coroutine'], answer: 0, explain: 'ANR xảy ra khi luồng chính không phản hồi khoảng 5 giây.' },
      ],
    },

    // ---------------------------------------------------------------- 6.5
    {
      id: 'c06-l05',
      title: 'Hủy coroutine và timeout',
      minutes: 20,
      prereq: ['c06-l04'],
      concepts: ['cancel', 'cooperative-cancellation', 'isActive', 'withTimeout', 'withTimeoutOrNull'],
      goals: [
        'Hủy một Job bằng cancel() và hiểu hủy là "hợp tác": code phải kiểm isActive hoặc gọi suspend fun',
        'Giới hạn thời gian bằng withTimeoutOrNull',
        'Biết CancellationException không phải lỗi thật, đừng nuốt nó',
      ],
      sections: [
        {
          type: 'text',
          md: '`job.cancel()` yêu cầu dừng, nhưng coroutine chỉ dừng ở **điểm kiểm tra**: lúc gọi suspend fun như `delay`, hoặc khi code tự kiểm `isActive` / gọi `ensureActive()`. Vòng lặp tính toán thuần không có điểm kiểm tra thì sẽ không dừng được.\n\n- `withTimeout(ms) { }` ném `TimeoutCancellationException` khi quá giờ.\n- `withTimeoutOrNull(ms) { }` trả `null` khi quá giờ, tiện hơn.\n- Khi bị hủy, coroutine nhận `CancellationException`. Nếu bạn `catch (e: Exception)` chung thì đừng nuốt nó, hãy ném lại, hoặc chỉ catch đúng loại lỗi cần bắt.',
        },
        {
          type: 'example',
          title: 'cancel và timeout',
          code: `import kotlinx.coroutines.*

fun main() = runBlocking {
    var ticks = 0
    val job = launch {
        while (isActive) {          // kiểm điểm hủy
            ticks++
            delay(10)
        }
    }
    delay(55)
    job.cancelAndJoin()
    println(ticks in 4..7)          // true (khoảng 5-6 lần)
    val slow = withTimeoutOrNull(30) { delay(100); "xong" }
    println(slow)                   // null
    val fast = withTimeoutOrNull(100) { delay(10); "xong" }
    println(fast)                   // xong
}`,
          output: 'true\nnull\nxong',
        },
      ],
      exercises: [
        {
          id: 'c06-l05-e1', level: 2, title: 'Gọi mạng có giới hạn thời gian',
          prompt: 'Viết `suspend fun fetchWithTimeout(delayMs: Long, limitMs: Long): String` gọi `slowApi(delayMs)` (có sẵn) trong `withTimeoutOrNull(limitMs)`; quá giờ thì trả `"Hết thời gian chờ"`. Viết `fun fetchNow(d: Long, l: Long) = runBlocking { fetchWithTimeout(d, l) }`.',
          starter: `import kotlinx.coroutines.*

suspend fun slowApi(delayMs: Long): String { delay(delayMs); return "Dữ liệu" }

suspend fun fetchWithTimeout(delayMs: Long, limitMs: Long): String = ""

fun fetchNow(d: Long, l: Long): String = runBlocking { fetchWithTimeout(d, l) }
`,
          tests: [
            { name: 'kịp', expr: 'fetchNow(20, 200)', expect: '"Dữ liệu"' },
            { name: 'quá giờ', expr: 'fetchNow(300, 50)', expect: '"Hết thời gian chờ"' },
          ],
          hints: ['withTimeoutOrNull(limitMs) { slowApi(delayMs) } trả String?', 'Thêm ?: "Hết thời gian chờ"', 'suspend fun fetchWithTimeout(delayMs: Long, limitMs: Long) = withTimeoutOrNull(limitMs) { slowApi(delayMs) } ?: "Hết thời gian chờ"'],
          solution: `import kotlinx.coroutines.*

suspend fun slowApi(delayMs: Long): String { delay(delayMs); return "Dữ liệu" }

suspend fun fetchWithTimeout(delayMs: Long, limitMs: Long): String =
    withTimeoutOrNull(limitMs) { slowApi(delayMs) } ?: "Hết thời gian chờ"

fun fetchNow(d: Long, l: Long): String = runBlocking { fetchWithTimeout(d, l) }
`,
        },
        {
          id: 'c06-l05-e2', level: 3, title: 'Vòng tính toán hủy được',
          prompt: 'Vòng lặp dưới **không dừng** khi bị hủy vì không có điểm kiểm tra. Sửa `countUntilCancelled` bằng cách thêm `ensureActive()` (hoặc kiểm `isActive`) trong vòng lặp để job dừng trong khoảng 100ms. Hàm trả về `true` nếu job đã dừng đúng hạn.',
          starter: `import kotlinx.coroutines.*

fun countUntilCancelled(): Boolean = runBlocking {
    val job = launch(Dispatchers.Default) {
        var x = 0L
        while (true) {
            x++
        }
    }
    delay(30)
    job.cancel()
    val stopped = withTimeoutOrNull(100) { job.join(); true } ?: false
    if (!stopped) job.cancel()
    stopped
}
`,
          tests: [
            { name: 'dừng được', expr: 'countUntilCancelled()', expect: 'true' },
          ],
          hints: ['Bên trong launch có this là CoroutineScope, có ensureActive().', 'Thêm ensureActive() làm dòng đầu trong while.', 'Hoặc đổi while (true) thành while (isActive).'],
          solution: `import kotlinx.coroutines.*

fun countUntilCancelled(): Boolean = runBlocking {
    val job = launch(Dispatchers.Default) {
        var x = 0L
        while (true) {
            ensureActive()
            x++
        }
    }
    delay(30)
    job.cancel()
    val stopped = withTimeoutOrNull(100) { job.join(); true } ?: false
    if (!stopped) job.cancel()
    stopped
}
`,
        },
        {
          id: 'c06-l05-e3', level: 2, extra: true, title: 'Mạng chậm thì dùng dữ liệu đã lưu',
          prompt: 'Viết `suspend fun loadOrCache(fetch: suspend () -> String, cached: String, limitMs: Long): String`: gọi `fetch()` trong `withTimeoutOrNull(limitMs)`; quá giờ thì trả `"$cached (bản lưu)"`. Đây là mẫu hay dùng trong app: màn hình không bị treo vì mạng chậm.',
          starter: `import kotlinx.coroutines.*

suspend fun loadOrCache(fetch: suspend () -> String, cached: String, limitMs: Long): String = fetch()

suspend fun fastNews(): String { delay(10); return "Tin mới" }
suspend fun slowNews(): String { delay(1000); return "Tin mới" }

fun loadNow(fast: Boolean, limitMs: Long): String = runBlocking {
    loadOrCache(if (fast) ::fastNews else ::slowNews, "Tin cũ", limitMs)
}
`,
          tests: [
            { name: 'mạng nhanh', expr: 'loadNow(true, 200)', expect: '"Tin mới"' },
            { name: 'mạng chậm', expr: 'loadNow(false, 50)', expect: '"Tin cũ (bản lưu)"' },
            { name: 'không chờ hết 1 giây', expr: 'run { val t = System.currentTimeMillis(); loadNow(false, 50); System.currentTimeMillis() - t < 500 }', expect: 'true' },
          ],
          hints: ['withTimeoutOrNull(limitMs) { fetch() } trả null khi quá giờ.', 'Dùng ?: cho trường hợp null.', '= withTimeoutOrNull(limitMs) { fetch() } ?: "$cached (bản lưu)"'],
          solution: `import kotlinx.coroutines.*

suspend fun loadOrCache(fetch: suspend () -> String, cached: String, limitMs: Long): String =
    withTimeoutOrNull(limitMs) { fetch() } ?: "$cached (bản lưu)"

suspend fun fastNews(): String { delay(10); return "Tin mới" }
suspend fun slowNews(): String { delay(1000); return "Tin mới" }

fun loadNow(fast: Boolean, limitMs: Long): String = runBlocking {
    loadOrCache(if (fast) ::fastNews else ::slowNews, "Tin cũ", limitMs)
}
`,
        },
      ],
      quiz: [
        { q: 'Vì sao vòng `while (true) { x++ }` trong coroutine không dừng khi cancel?', options: ['Không có điểm kiểm tra hủy (suspend fun hoặc isActive)', 'Vì cancel chỉ chạy trên Main', 'Vì x là Long', 'Vì thiếu try/catch'], answer: 0, explain: 'Hủy là hợp tác: code phải kiểm.' },
        { q: '`withTimeoutOrNull(50) { delay(100); 1 }` trả về gì?', options: ['null', '1', 'Ném TimeoutCancellationException', '0'], answer: 0, explain: 'Bản OrNull trả null khi quá giờ.' },
      ],
    },

    // ---------------------------------------------------------------- 6.6
    {
      id: 'c06-l06',
      title: 'Xử lý lỗi trong coroutine: try/catch, supervisorScope',
      minutes: 20,
      prereq: ['c06-l05'],
      concepts: ['coroutine-exceptions', 'supervisorScope', 'async-exception', 'CoroutineExceptionHandler'],
      goals: [
        'Bắt lỗi của async tại chỗ await, của suspend fun bằng try/catch thường',
        'Dùng supervisorScope khi muốn các việc con độc lập: một việc lỗi không hủy việc khác',
        'Biết CoroutineExceptionHandler bắt lỗi chưa xử lý của launch',
      ],
      sections: [
        {
          type: 'text',
          md: '- Lỗi trong suspend fun: bắt bằng `try/catch` như code thường.\n- Lỗi trong `async`: được ném ra khi `await()`; bắt ở chỗ await.\n- Trong `coroutineScope`, một con lỗi thì cả nhóm bị hủy (bài 3). Trong `supervisorScope`, mỗi con **độc lập**: con lỗi chỉ hỏng phần của nó. Dùng khi tải nhiều phần độc lập của một màn hình (bài viết, quảng cáo, gợi ý…), một phần lỗi vẫn hiện được phần còn lại.\n- `CoroutineExceptionHandler { _, e -> … }` gắn vào `launch` để ghi log lỗi chưa ai bắt.',
        },
        {
          type: 'example',
          title: 'supervisorScope: phần nào lỗi thì chỉ phần đó hỏng',
          code: `import kotlinx.coroutines.*

suspend fun section(name: String, fail: Boolean): String {
    delay(20)
    if (fail) error("$name lỗi")
    return "$name OK"
}

fun main() = runBlocking {
    val results = supervisorScope {
        listOf("Tin tức" to false, "Quảng cáo" to true, "Gợi ý" to false).map { (n, f) ->
            async { section(n, f) }
        }.map { d -> runCatching { d.await() }.getOrElse { "(\${it.message})" } }
    }
    println(results)   // [Tin tức OK, (Quảng cáo lỗi), Gợi ý OK]
}`,
          output: '[Tin tức OK, (Quảng cáo lỗi), Gợi ý OK]',
        },
      ],
      exercises: [
        {
          id: 'c06-l06-e1', level: 3, title: 'Trang chủ chịu lỗi',
          prompt: 'Có sẵn `suspend fun loadPart(name: String): String` (phần tên chứa "ads" sẽ lỗi). Viết `suspend fun loadHome(parts: List<String>): List<String>` tải **song song** mọi phần trong `supervisorScope`; phần lỗi thay bằng `"<tên>: không tải được"`. Viết `fun homeNow(parts: List<String>) = runBlocking { loadHome(parts) }`.',
          starter: `import kotlinx.coroutines.*

suspend fun loadPart(name: String): String {
    delay(30)
    if ("ads" in name) throw IllegalStateException("$name hỏng")
    return "$name: OK"
}

suspend fun loadHome(parts: List<String>): List<String> = emptyList()

fun homeNow(parts: List<String>): List<String> = runBlocking { loadHome(parts) }
`,
          tests: [
            { name: 'một phần lỗi', expr: 'homeNow(listOf("news", "ads-top", "tips"))', expect: 'listOf("news: OK", "ads-top: không tải được", "tips: OK")' },
            { name: 'không lỗi', expr: 'homeNow(listOf("a"))', expect: 'listOf("a: OK")' },
            { name: 'song song', expr: 'run { val t = System.currentTimeMillis(); homeNow(List(8) { "p$it" }); System.currentTimeMillis() - t < 200 }', expect: 'true' },
          ],
          hints: ['supervisorScope { parts.map { name -> name to async { loadPart(name) } } … }', 'Với từng cặp: runCatching { d.await() }.getOrElse { "$name: không tải được" }', 'suspend fun loadHome(parts: List<String>) = supervisorScope { parts.map { n -> n to async { loadPart(n) } }.map { (n, d) -> runCatching { d.await() }.getOrElse { "$n: không tải được" } } }'],
          solution: `import kotlinx.coroutines.*

suspend fun loadPart(name: String): String {
    delay(30)
    if ("ads" in name) throw IllegalStateException("$name hỏng")
    return "$name: OK"
}

suspend fun loadHome(parts: List<String>): List<String> = supervisorScope {
    parts.map { n -> n to async { loadPart(n) } }
        .map { (n, d) -> runCatching { d.await() }.getOrElse { "$n: không tải được" } }
}

fun homeNow(parts: List<String>): List<String> = runBlocking { loadHome(parts) }
`,
        },
        {
          id: 'c06-l06-e2', level: 2, title: 'Thử lại khi lỗi',
          prompt: 'Viết `suspend fun <T> retry(times: Int, block: suspend () -> T): T` gọi `block`, lỗi thì thử lại, tối đa `times` lần; hết lượt thì ném lỗi của lần cuối. Viết `fun flakyNow(): Pair<String, Int> = runBlocking { … }` gọi `retry(3)` với một khối thất bại 2 lần đầu rồi thành công, trả (kết quả, số lần gọi).',
          starter: `import kotlinx.coroutines.*

suspend fun <T> retry(times: Int, block: suspend () -> T): T = block()

fun flakyNow(): Pair<String, Int> = runBlocking {
    var calls = 0
    val r = retry(3) {
        calls++
        if (calls < 3) error("lỗi lần $calls")
        "thành công"
    }
    r to calls
}

fun giveUpNow(): String? = runBlocking { runCatching { retry(2) { error("hỏng mãi") } }.exceptionOrNull()?.message }
`,
          tests: [
            { name: 'thử lại đến khi được', expr: 'flakyNow()', expect: '"thành công" to 3' },
            { name: 'hết lượt', expr: 'giveUpNow()', expect: '"hỏng mãi"' },
          ],
          hints: ['var last: Throwable? = null; repeat(times) { … }', 'Trong repeat: try { return block() } catch (e: Exception) { last = e }', 'Sau vòng lặp: throw last ?: IllegalStateException("times phải > 0")'],
          solution: `import kotlinx.coroutines.*

suspend fun <T> retry(times: Int, block: suspend () -> T): T {
    var last: Throwable? = null
    repeat(times) {
        try {
            return block()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            last = e
        }
    }
    throw last ?: IllegalStateException("times phải > 0")
}

fun flakyNow(): Pair<String, Int> = runBlocking {
    var calls = 0
    val r = retry(3) {
        calls++
        if (calls < 3) error("lỗi lần $calls")
        "thành công"
    }
    r to calls
}

fun giveUpNow(): String? = runBlocking { runCatching { retry(2) { error("hỏng mãi") } }.exceptionOrNull()?.message }
`,
        },
        {
          id: 'c06-l06-e3', level: 3, extra: true, title: 'Gom kết quả, đếm nguồn lỗi',
          prompt: 'Viết `suspend fun sumSources(sources: List<suspend () -> Int>): Pair<Int, Int>` chạy mọi nguồn **song song** bằng `async` trong `supervisorScope` (một nguồn lỗi không hủy các nguồn khác), rồi `await` từng cái trong `runCatching`. Trả về (tổng các nguồn thành công, số nguồn lỗi).',
          starter: `import kotlinx.coroutines.*

suspend fun sumSources(sources: List<suspend () -> Int>): Pair<Int, Int> = 0 to 0

fun mixedNow(): Pair<Int, Int> = runBlocking {
    sumSources(listOf<suspend () -> Int>({ delay(30); 5 }, { delay(10); error("hỏng") }, { 7 }))
}

fun allOkNow(): Pair<Int, Int> = runBlocking { sumSources(listOf<suspend () -> Int>({ 1 }, { 2 })) }

fun parallelMs(): Long = runBlocking {
    val t = System.currentTimeMillis()
    sumSources(List<suspend () -> Int>(5) { { delay(60); 1 } })
    System.currentTimeMillis() - t
}
`,
          tests: [
            { name: 'một nguồn lỗi', expr: 'mixedNow()', expect: '12 to 1' },
            { name: 'không lỗi', expr: 'allOkNow()', expect: '3 to 0' },
            { name: 'song song', expr: 'parallelMs() < 250', expect: 'true' },
          ],
          hints: ['= supervisorScope { val jobs = sources.map { s -> async { s() } }; … }', 'val results = jobs.map { runCatching { it.await() } }', 'results.sumOf { it.getOrElse { 0 } } to results.count { it.isFailure }'],
          solution: `import kotlinx.coroutines.*

suspend fun sumSources(sources: List<suspend () -> Int>): Pair<Int, Int> = supervisorScope {
    val jobs = sources.map { s -> async { s() } }
    val results = jobs.map { runCatching { it.await() } }
    results.sumOf { it.getOrElse { 0 } } to results.count { it.isFailure }
}

fun mixedNow(): Pair<Int, Int> = runBlocking {
    sumSources(listOf<suspend () -> Int>({ delay(30); 5 }, { delay(10); error("hỏng") }, { 7 }))
}

fun allOkNow(): Pair<Int, Int> = runBlocking { sumSources(listOf<suspend () -> Int>({ 1 }, { 2 })) }

fun parallelMs(): Long = runBlocking {
    val t = System.currentTimeMillis()
    sumSources(List<suspend () -> Int>(5) { { delay(60); 1 } })
    System.currentTimeMillis() - t
}
`,
        },
      ],
      quiz: [
        { q: 'Lỗi trong `async { }` được ném ra khi nào?', options: ['Khi gọi await()', 'Ngay khi async bắt đầu', 'Không bao giờ', 'Khi scope kết thúc mà không ai await (vẫn hủy scope)'], answer: 0, explain: 'Bắt lỗi của async tại chỗ await (trong supervisorScope).' },
        { q: 'Khi nào dùng supervisorScope thay coroutineScope?', options: ['Khi các việc con độc lập, một việc lỗi không được hủy việc khác', 'Khi chỉ có một việc', 'Khi cần chạy tuần tự', 'Khi không có lỗi'], answer: 0, explain: 'Ví dụ màn hình gồm nhiều khối độc lập.' },
        { q: 'Vì sao trong retry nên ném lại CancellationException?', options: ['Để không chặn việc hủy coroutine (người dùng rời màn hình)', 'Vì nó là lỗi mạng', 'Để thử lại nhanh hơn', 'Không cần'], answer: 0, explain: 'Nuốt CancellationException làm coroutine không dừng được.' },
      ],
    },
  ],

  project: {
    id: 'c06-project',
    title: 'Project chương 6: Tải ảnh có giới hạn song song',
    prompt: 'Viết `suspend fun downloadAll(urls: List<String>, maxParallel: Int): List<String>` tải mọi url bằng `download(url)` có sẵn, **nhiều nhất `maxParallel` cái cùng lúc** (dùng `Semaphore` của kotlinx.coroutines.sync), giữ đúng thứ tự kết quả theo urls. Url lỗi (chứa "broken") thay bằng `"<url>: lỗi"` và không làm hỏng url khác. Viết `fun downloadNow(urls: List<String>, maxParallel: Int) = runBlocking { downloadAll(urls, maxParallel) }`. Biến `peak` đếm số tải cùng lúc lớn nhất, test sẽ kiểm `peak <= maxParallel`.',
    starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import java.util.concurrent.atomic.AtomicInteger

val running = AtomicInteger(0)
val peak = AtomicInteger(0)

suspend fun download(url: String): String {
    val now = running.incrementAndGet()
    peak.updateAndGet { maxOf(it, now) }
    try {
        delay(40)
        if ("broken" in url) throw IllegalStateException("404")
        return "$url: OK"
    } finally {
        running.decrementAndGet()
    }
}

suspend fun downloadAll(urls: List<String>, maxParallel: Int): List<String> = emptyList()

fun downloadNow(urls: List<String>, maxParallel: Int): List<String> = runBlocking { downloadAll(urls, maxParallel) }
`,
    tests: [
      { name: 'đúng thứ tự, url lỗi không phá url khác', expr: 'downloadNow(listOf("a.jpg", "broken.jpg", "c.jpg"), 2)', expect: 'listOf("a.jpg: OK", "broken.jpg: lỗi", "c.jpg: OK")' },
      { name: 'giới hạn song song', expr: 'run { peak.set(0); downloadNow(List(10) { "img$it.png" }, 3); peak.get() }', expect: '3' },
      { name: 'vẫn chạy song song', expr: 'run { val t = System.currentTimeMillis(); downloadNow(List(6) { "x$it" }, 3); System.currentTimeMillis() - t < 230 }', expect: 'true' },
    ],
    hints: [
      'val sem = Semaphore(maxParallel); dùng supervisorScope để url lỗi không hủy url khác.',
      'urls.map { url -> async { sem.withPermit { runCatching { download(url) }.getOrElse { "$url: lỗi" } } } }.awaitAll()',
      'runCatching bên trong withPermit bắt lỗi của từng url; awaitAll giữ đúng thứ tự.',
    ],
    solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import java.util.concurrent.atomic.AtomicInteger

val running = AtomicInteger(0)
val peak = AtomicInteger(0)

suspend fun download(url: String): String {
    val now = running.incrementAndGet()
    peak.updateAndGet { maxOf(it, now) }
    try {
        delay(40)
        if ("broken" in url) throw IllegalStateException("404")
        return "$url: OK"
    } finally {
        running.decrementAndGet()
    }
}

suspend fun downloadAll(urls: List<String>, maxParallel: Int): List<String> = supervisorScope {
    val sem = Semaphore(maxParallel)
    urls.map { url ->
        async { sem.withPermit { runCatching { download(url) }.getOrElse { "$url: lỗi" } } }
    }.awaitAll()
}

fun downloadNow(urls: List<String>, maxParallel: Int): List<String> = runBlocking { downloadAll(urls, maxParallel) }
`,
  },
};
