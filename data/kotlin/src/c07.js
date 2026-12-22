/* Xưởng Kotlin · Chương 7: Flow.
   Dùng kotlinx-coroutines-core (có sẵn). Quy ước soạn bài: xem đầu file c01.js. */
'use strict';

module.exports = {
  id: 'c07',
  part: 'kotlin',
  no: 7,
  title: 'Flow: dòng dữ liệu theo thời gian',
  summary: 'Flow là dòng giá trị phát ra theo thời gian (kết quả tìm kiếm khi gõ, dữ liệu database thay đổi, trạng thái màn hình). StateFlow là cách chuẩn để ViewModel giữ state cho giao diện Compose.',
  lessons: [
    // ---------------------------------------------------------------- 7.1
    {
      id: 'c07-l01',
      title: 'flow { emit() } và collect',
      minutes: 20,
      prereq: ['c06-l06'],
      concepts: ['flow-builder', 'emit', 'collect', 'cold-flow', 'toList', 'flowOf'],
      goals: [
        'Tạo Flow bằng flow { emit(…) } và flowOf(…)',
        'Nhận giá trị bằng collect, hoặc gom lại bằng toList()',
        'Hiểu Flow "lạnh": chỉ chạy khi có người collect, mỗi người collect chạy lại từ đầu',
      ],
      sections: [
        {
          type: 'compare',
          ts: `async function* countdown(n: number) {
  for (let i = n; i > 0; i--) { await sleep(10); yield i; }
}
for await (const x of countdown(3)) console.log(x);`,
          kt: `fun countdown(n: Int): Flow<Int> = flow {
    for (i in n downTo 1) { delay(10); emit(i) }
}
countdown(3).collect { println(it) }   // trong coroutine`,
          note: 'Flow giống async generator của JavaScript: phát (emit) nhiều giá trị theo thời gian. Flow **lạnh**: tạo ra thì chưa chạy gì, chỉ khi `collect` mới chạy; hai người collect thì chạy hai lần độc lập. `collect` và `toList()` là suspend fun nên gọi trong coroutine.',
        },
        {
          type: 'example',
          title: 'Flow lạnh',
          code: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun ticks(): Flow<Int> = flow {
    println("bắt đầu phát")
    for (i in 1..3) { delay(10); emit(i) }
}

fun main() = runBlocking {
    val f = ticks()                 // chưa in gì
    println("đã tạo flow")
    f.collect { print("$it ") }
    println()
    println(f.toList())             // chạy lại từ đầu
    println(flowOf("a", "b").toList())
}`,
          output: 'đã tạo flow\nbắt đầu phát\n1 2 3 \nbắt đầu phát\n[1, 2, 3]\n[a, b]',
        },
      ],
      exercises: [
        {
          id: 'c07-l01-e1', level: 1, title: 'Dãy chẵn',
          prompt: 'Viết `fun evens(limit: Int): Flow<Int>` phát các số chẵn từ 0 đến limit. Viết `fun evensNow(limit: Int): List<Int> = runBlocking { evens(limit).toList() }`.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun evens(limit: Int): Flow<Int> = flow { }

fun evensNow(limit: Int): List<Int> = runBlocking { evens(limit).toList() }
`,
          tests: [
            { name: 'đến 6', expr: 'evensNow(6)', expect: 'listOf(0, 2, 4, 6)' },
            { name: 'đến 1', expr: 'evensNow(1)', expect: 'listOf(0)' },
          ],
          hints: ['Trong flow { }: for (i in 0..limit step 2) emit(i)', 'emit là suspend fun, gọi được trong khối flow.', 'fun evens(limit: Int) = flow { for (i in 0..limit step 2) emit(i) }'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun evens(limit: Int): Flow<Int> = flow {
    for (i in 0..limit step 2) emit(i)
}

fun evensNow(limit: Int): List<Int> = runBlocking { evens(limit).toList() }
`,
        },
        {
          id: 'c07-l01-e2', level: 2, title: 'Đếm số lần chạy',
          prompt: 'Viết `fun coldDemo(): Pair<Int, Int> = runBlocking { … }`: tạo biến `starts = 0` và một flow mỗi lần bắt đầu thì `starts++` rồi phát 1, 2, 3. Collect flow **hai lần** (lần một tính tổng, lần hai đếm số phần tử) và trả (tổng lần một, starts). Kết quả đúng: (6, 2).',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun coldDemo(): Pair<Int, Int> = runBlocking {
    var starts = 0
    0 to starts
}
`,
          tests: [
            { name: 'flow lạnh chạy lại', expr: 'coldDemo()', expect: '6 to 2' },
          ],
          hints: ['val f = flow { starts++; emit(1); emit(2); emit(3) }', 'Lần một: var sum = 0; f.collect { sum += it }', 'Lần hai: f.toList().size; rồi trả sum to starts'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun coldDemo(): Pair<Int, Int> = runBlocking {
    var starts = 0
    val f = flow { starts++; emit(1); emit(2); emit(3) }
    var sum = 0
    f.collect { sum += it }
    f.toList().size
    sum to starts
}
`,
        },
        {
          id: 'c07-l01-e3', level: 2, extra: true, title: 'Đếm ngược bằng flow',
          prompt: 'Viết `fun countdown(from: Int): Flow<Int>` phát các số từ `from` về 1, mỗi số cách nhau `delay(10)`. Flow là **lạnh**: mỗi lần `collect` chạy lại từ đầu. Viết `fun twoRuns(): Pair<List<Int>, List<Int>> = runBlocking { countdown(3).toList() to countdown(2).toList() }`.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun countdown(from: Int): Flow<Int> = flowOf(from)

fun twoRuns(): Pair<List<Int>, List<Int>> = runBlocking { countdown(3).toList() to countdown(2).toList() }

fun countdownNow(from: Int): List<Int> = runBlocking { countdown(from).toList() }
`,
          tests: [
            { name: 'đếm ngược', expr: 'countdownNow(3)', expect: 'listOf(3, 2, 1)' },
            { name: 'chạy lại từ đầu', expr: 'twoRuns()', expect: 'listOf(3, 2, 1) to listOf(2, 1)' },
            { name: 'from = 0', expr: 'countdownNow(0)', expect: 'emptyList<Int>()' },
          ],
          hints: ['flow { … } là khối builder, gọi emit(giá trị) bên trong.', 'for (i in from downTo 1) { emit(i); delay(10) }', 'fun countdown(from: Int): Flow<Int> = flow { for (i in from downTo 1) { emit(i); delay(10) } }'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun countdown(from: Int): Flow<Int> = flow {
    for (i in from downTo 1) {
        emit(i)
        delay(10)
    }
}

fun twoRuns(): Pair<List<Int>, List<Int>> = runBlocking { countdown(3).toList() to countdown(2).toList() }

fun countdownNow(from: Int): List<Int> = runBlocking { countdown(from).toList() }
`,
        },
      ],
      quiz: [
        { q: 'Tạo `val f = flow { println("x"); emit(1) }` nhưng chưa collect thì sao?', options: ['Không in gì (flow lạnh)', 'In x ngay', 'Lỗi biên dịch', 'In x khi chương trình kết thúc'], answer: 0, explain: 'Flow chỉ chạy khi có collect.' },
        { q: '`collect` gọi được ở đâu?', options: ['Trong coroutine hoặc suspend fun', 'Ở mọi nơi', 'Chỉ trong main', 'Chỉ trên Android'], answer: 0, explain: 'collect là suspend fun.' },
      ],
    },

    // ---------------------------------------------------------------- 7.2
    {
      id: 'c07-l02',
      title: 'Toán tử map, filter, onEach, catch, take',
      minutes: 20,
      prereq: ['c07-l01'],
      concepts: ['flow-map', 'flow-filter', 'onEach', 'flow-catch', 'flow-take', 'onCompletion'],
      goals: [
        'Biến đổi flow bằng map, filter, take giống như với List',
        'Làm việc phụ bằng onEach, bắt lỗi của flow bằng catch',
        'Phát giá trị thay thế khi lỗi (emit trong catch)',
      ],
      sections: [
        {
          type: 'text',
          md: 'Các toán tử của Flow có tên giống List, nhưng xử lý **từng giá trị khi nó tới**:\n- `map`, `filter`, `take(n)` (lấy n giá trị rồi dừng flow).\n- `onEach { }`: làm việc phụ (log), giữ nguyên giá trị.\n- `catch { e -> emit(giá trị thay thế) }`: bắt lỗi xảy ra **phía trên** nó trong chuỗi.\n- `onCompletion { }`: chạy khi flow kết thúc (xong hoặc lỗi).\n\nTrong Android, Room trả về `Flow<List<Note>>`; ViewModel dùng `map`, `catch` rồi biến thành StateFlow (bài 3).',
        },
        {
          type: 'example',
          title: 'Chuỗi toán tử và catch',
          code: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun sensor(): Flow<Int> = flow {
    emit(20); emit(25); emit(31)
    error("cảm biến mất kết nối")
}

fun main() = runBlocking {
    sensor()
        .onEach { print("[$it] ") }
        .filter { it > 22 }
        .map { "\${it}°C" }
        .catch { emit("lỗi: \${it.message}") }
        .collect { print("$it ") }
    println()
}`,
          output: '[20] [25] 25°C [31] 31°C lỗi: cảm biến mất kết nối',
        },
      ],
      exercises: [
        {
          id: 'c07-l02-e1', level: 1, title: 'Lọc và đổi dạng',
          prompt: 'Viết `fun priceLabels(prices: Flow<Int>): Flow<String>` giữ giá > 0, đổi thành `"<giá/1000>k"`, lấy tối đa 3 giá trị đầu. Viết `fun labelsNow(xs: List<Int>) = runBlocking { priceLabels(xs.asFlow()).toList() }`.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun priceLabels(prices: Flow<Int>): Flow<String> = emptyFlow()

fun labelsNow(xs: List<Int>): List<String> = runBlocking { priceLabels(xs.asFlow()).toList() }
`,
          tests: [
            { name: 'thường', expr: 'labelsNow(listOf(15000, 0, 29000, -1, 45000, 60000))', expect: 'listOf("15k", "29k", "45k")' },
            { name: 'ít giá trị', expr: 'labelsNow(listOf(5000))', expect: 'listOf("5k")' },
          ],
          hints: ['prices.filter { it > 0 }', '.map { "${it / 1000}k" }', '.take(3)'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun priceLabels(prices: Flow<Int>): Flow<String> =
    prices.filter { it > 0 }.map { "\${it / 1000}k" }.take(3)

fun labelsNow(xs: List<Int>): List<String> = runBlocking { priceLabels(xs.asFlow()).toList() }
`,
        },
        {
          id: 'c07-l02-e2', level: 2, title: 'Dữ liệu dự phòng khi lỗi',
          prompt: 'Có sẵn `fun remoteNews(fail: Boolean): Flow<String>` (fail = true thì ném lỗi sau tin đầu tiên). Viết `fun newsWithFallback(fail: Boolean): Flow<String>` = remoteNews, khi lỗi thì phát thêm `"(đang hiển thị bản lưu)"`. Viết `fun newsNow(fail: Boolean) = runBlocking { newsWithFallback(fail).toList() }`.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun remoteNews(fail: Boolean): Flow<String> = flow {
    emit("Tin 1")
    if (fail) throw IllegalStateException("mất mạng")
    emit("Tin 2")
}

fun newsWithFallback(fail: Boolean): Flow<String> = remoteNews(fail)

fun newsNow(fail: Boolean): List<String> = runBlocking { newsWithFallback(fail).toList() }
`,
          tests: [
            { name: 'không lỗi', expr: 'newsNow(false)', expect: 'listOf("Tin 1", "Tin 2")' },
            { name: 'có lỗi', expr: 'newsNow(true)', expect: 'listOf("Tin 1", "(đang hiển thị bản lưu)")' },
          ],
          hints: ['Thêm .catch { … } sau remoteNews(fail)', 'Trong catch gọi emit("(đang hiển thị bản lưu)")', 'remoteNews(fail).catch { emit("(đang hiển thị bản lưu)") }'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun remoteNews(fail: Boolean): Flow<String> = flow {
    emit("Tin 1")
    if (fail) throw IllegalStateException("mất mạng")
    emit("Tin 2")
}

fun newsWithFallback(fail: Boolean): Flow<String> =
    remoteNews(fail).catch { emit("(đang hiển thị bản lưu)") }

fun newsNow(fail: Boolean): List<String> = runBlocking { newsWithFallback(fail).toList() }
`,
        },
        {
          id: 'c07-l02-e3', level: 2, extra: true, title: 'Lấy 3 giá hợp lệ đầu tiên',
          prompt: 'Viết `fun firstValidPrices(raw: Flow<String>): Flow<Int>` đổi mỗi chuỗi (đã `trim()`) sang số bằng `mapNotNull { … toIntOrNull() }`, chỉ giữ số dương, và lấy tối đa 3 số đầu bằng `take(3)`. `take` hủy luồng nguồn ngay khi đủ, nên dùng được cả với flow **vô hạn**.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun firstValidPrices(raw: Flow<String>): Flow<Int> = raw.map { it.trim().toInt() }.take(3)

fun pricesNow(vararg raw: String): List<Int> = runBlocking { firstValidPrices(flowOf(*raw)).toList() }

fun infiniteNow(): List<Int> = runBlocking {
    firstValidPrices(flow { var i = 0; while (true) emit((i++).toString()) }).toList()
}
`,
          tests: [
            { name: 'lọc và lấy 3', expr: 'pricesNow(" 10", "abc", "-5", "20", "0", "30", "40")', expect: 'listOf(10, 20, 30)' },
            { name: 'ít hơn 3', expr: 'pricesNow("x", "7")', expect: 'listOf(7)' },
            { name: 'flow vô hạn', expr: 'infiniteNow()', expect: 'listOf(1, 2, 3)' },
          ],
          hints: ['raw.mapNotNull { it.trim().toIntOrNull() } bỏ các chuỗi không phải số.', '.filter { it > 0 }', '.take(3)'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun firstValidPrices(raw: Flow<String>): Flow<Int> =
    raw.mapNotNull { it.trim().toIntOrNull() }
        .filter { it > 0 }
        .take(3)

fun pricesNow(vararg raw: String): List<Int> = runBlocking { firstValidPrices(flowOf(*raw)).toList() }

fun infiniteNow(): List<Int> = runBlocking {
    firstValidPrices(flow { var i = 0; while (true) emit((i++).toString()) }).toList()
}
`,
        },
      ],
      quiz: [
        { q: '`catch { }` của Flow bắt lỗi ở đâu?', options: ['Ở các bước phía trên nó trong chuỗi', 'Ở mọi nơi kể cả trong collect', 'Chỉ ở bước ngay sau', 'Không bắt được lỗi'], answer: 0, explain: 'Lỗi trong collect phía dưới không bị catch bắt.' },
        { q: '`flowOf(1, 2, 3, 4).take(2).toList()` cho gì?', options: ['[1, 2]', '[3, 4]', '[1, 2, 3, 4]', '2'], answer: 0, explain: 'take lấy n giá trị đầu rồi dừng flow.' },
      ],
    },

    // ---------------------------------------------------------------- 7.3
    {
      id: 'c07-l03',
      title: 'StateFlow và SharedFlow',
      minutes: 25,
      prereq: ['c07-l02'],
      concepts: ['StateFlow', 'MutableStateFlow', 'update', 'asStateFlow', 'SharedFlow', 'hot-flow'],
      goals: [
        'Giữ state bằng MutableStateFlow, mở ra ngoài dạng StateFlow chỉ đọc',
        'Cập nhật state an toàn bằng update { it.copy(…) }',
        'Biết StateFlow luôn có giá trị hiện tại, bỏ qua giá trị trùng; SharedFlow dùng cho sự kiện một lần',
      ],
      sections: [
        {
          type: 'compare',
          ts: `// React: const [state, setState] = useState({ count: 0 });
setState(s => ({ ...s, count: s.count + 1 }));`,
          kt: `private val _state = MutableStateFlow(UiState(count = 0))
val state: StateFlow<UiState> = _state.asStateFlow()
_state.update { it.copy(count = it.count + 1) }`,
          note: 'StateFlow giống `useState` nhưng nằm trong ViewModel: luôn có `value` hiện tại, phát giá trị mới cho mọi người đang collect, và **bỏ qua nếu giá trị mới bằng giá trị cũ** (nhờ data class so sánh theo giá trị). Mẫu `_state` riêng tư + `state` chỉ đọc là mẫu bạn đã học ở chương 4. SharedFlow không giữ giá trị, hợp cho sự kiện một lần như "hiện thông báo", "điều hướng".',
        },
        {
          type: 'example',
          title: 'ViewModel mini với StateFlow',
          code: `import kotlinx.coroutines.flow.*

data class CounterState(val count: Int = 0, val message: String = "")

class CounterViewModel {
    private val _state = MutableStateFlow(CounterState())
    val state: StateFlow<CounterState> = _state.asStateFlow()

    fun increment() = _state.update { it.copy(count = it.count + 1, message = "") }
    fun reset() = _state.update { CounterState(message = "Đã đặt lại") }
}

fun main() {
    val vm = CounterViewModel()
    vm.increment(); vm.increment()
    println(vm.state.value)              // CounterState(count=2, message=)
    vm.reset()
    println(vm.state.value.message)      // Đã đặt lại
}`,
          output: 'CounterState(count=2, message=)\nĐã đặt lại',
        },
      ],
      exercises: [
        {
          id: 'c07-l03-e1', level: 2, title: 'ViewModel danh sách việc',
          prompt: 'Viết `data class TodoState(val items: List<String> = emptyList(), val error: String? = null)` và `class TodoViewModel` có `state: StateFlow<TodoState>` chỉ đọc. `add(title: String)`: title trim rỗng → đặt error = `"Tiêu đề trống"` (giữ items); hợp lệ → thêm vào cuối, error = null. `clear()` → state mặc định.',
          starter: `import kotlinx.coroutines.flow.*

data class TodoState(val items: List<String> = emptyList(), val error: String? = null)

class TodoViewModel
`,
          tests: [
            { name: 'thêm', expr: 'TodoViewModel().apply { add(" Học Flow "); add("Ôn TOEIC") }.state.value', expect: 'TodoState(listOf("Học Flow", "Ôn TOEIC"), null)' },
            { name: 'lỗi tiêu đề trống', expr: 'TodoViewModel().apply { add("A"); add("   ") }.state.value', expect: 'TodoState(listOf("A"), "Tiêu đề trống")' },
            { name: 'hết lỗi khi thêm đúng', expr: 'TodoViewModel().apply { add(""); add("B") }.state.value.error', expect: 'null' },
            { name: 'clear', expr: 'TodoViewModel().apply { add("A"); clear() }.state.value', expect: 'TodoState()' },
          ],
          hints: ['private val _state = MutableStateFlow(TodoState()); val state: StateFlow<TodoState> = _state.asStateFlow()', 'add: val t = title.trim(); if (t.isEmpty()) _state.update { it.copy(error = "Tiêu đề trống") } else _state.update { it.copy(items = it.items + t, error = null) }', 'clear: _state.value = TodoState()'],
          solution: `import kotlinx.coroutines.flow.*

data class TodoState(val items: List<String> = emptyList(), val error: String? = null)

class TodoViewModel {
    private val _state = MutableStateFlow(TodoState())
    val state: StateFlow<TodoState> = _state.asStateFlow()

    fun add(title: String) {
        val t = title.trim()
        if (t.isEmpty()) _state.update { it.copy(error = "Tiêu đề trống") }
        else _state.update { it.copy(items = it.items + t, error = null) }
    }

    fun clear() {
        _state.value = TodoState()
    }
}
`,
        },
        {
          id: 'c07-l03-e2', level: 3, title: 'StateFlow bỏ qua giá trị trùng',
          prompt: 'Viết `fun distinctDemo(): List<Int> = runBlocking { … }`: tạo `MutableStateFlow(0)`, `launch` một coroutine collect và lưu mọi giá trị nhận được vào danh sách; sau đó gán lần lượt 1, 1, 2, 2, 3 (mỗi lần gán xong `delay(10)` để collector kịp nhận); cuối cùng hủy coroutine collect và trả danh sách. Kết quả đúng: [0, 1, 2, 3].',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun distinctDemo(): List<Int> = runBlocking {
    val seen = mutableListOf<Int>()
    seen
}
`,
          tests: [
            { name: 'giá trị trùng bị bỏ', expr: 'distinctDemo()', expect: 'listOf(0, 1, 2, 3)' },
          ],
          hints: ['val state = MutableStateFlow(0); val job = launch { state.collect { seen.add(it) } }', 'delay(10) trước khi gán lần đầu, rồi for (v in listOf(1, 1, 2, 2, 3)) { state.value = v; delay(10) }', 'job.cancel(); seen'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun distinctDemo(): List<Int> = runBlocking {
    val seen = mutableListOf<Int>()
    val state = MutableStateFlow(0)
    val job = launch { state.collect { seen.add(it) } }
    delay(10)
    for (v in listOf(1, 1, 2, 2, 3)) {
        state.value = v
        delay(10)
    }
    job.cancel()
    seen
}
`,
        },
        {
          id: 'c07-l03-e3', level: 3, extra: true, title: 'Sự kiện một lần bằng SharedFlow',
          prompt: 'Thông báo kiểu "Đăng nhập thành công" chỉ nên hiện **một lần**, không lặp lại khi xoay màn hình, nên không đặt vào StateFlow. Viết `class LoginViewModel` có `private val _events = MutableSharedFlow<String>()`, `val events: SharedFlow<String>` chỉ đọc, và `suspend fun login(user: String, pass: String)` phát `"Xin chào <user>"` nếu pass là `"123456"`, ngược lại phát `"Sai mật khẩu"`.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

class LoginViewModel {
    val events = MutableStateFlow("")
    suspend fun login(user: String, pass: String) {
        events.value = "Xin chào $user"
    }
}

fun loginDemo(): List<String> = runBlocking {
    val vm = LoginViewModel()
    val got = mutableListOf<String>()
    val job = launch { vm.events.collect { got.add(it) } }
    delay(20)
    vm.login("Lan", "123456")
    vm.login("Lan", "sai")
    delay(20)
    job.cancel()
    got
}
`,
          tests: [
            { name: 'nhận đúng từng sự kiện', expr: 'loginDemo()', expect: 'listOf("Xin chào Lan", "Sai mật khẩu")' },
            { name: 'chỉ đọc', expr: 'LoginViewModel().events is kotlinx.coroutines.flow.MutableSharedFlow<*>', expect: 'false' },
          ],
          hints: ['private val _events = MutableSharedFlow<String>(); val events: SharedFlow<String> = _events.asSharedFlow()', 'login: _events.emit(if (pass == "123456") "Xin chào $user" else "Sai mật khẩu")', 'SharedFlow không có giá trị ban đầu và không bỏ sự kiện trùng như StateFlow.'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

class LoginViewModel {
    private val _events = MutableSharedFlow<String>()
    val events: SharedFlow<String> = _events.asSharedFlow()

    suspend fun login(user: String, pass: String) {
        _events.emit(if (pass == "123456") "Xin chào $user" else "Sai mật khẩu")
    }
}

fun loginDemo(): List<String> = runBlocking {
    val vm = LoginViewModel()
    val got = mutableListOf<String>()
    val job = launch { vm.events.collect { got.add(it) } }
    delay(20)
    vm.login("Lan", "123456")
    vm.login("Lan", "sai")
    delay(20)
    job.cancel()
    got
}
`,
        },
      ],
      quiz: [
        { q: 'Khác biệt chính giữa StateFlow và Flow thường?', options: ['StateFlow luôn có giá trị hiện tại (value), là flow nóng chia sẻ cho mọi người collect', 'StateFlow không phát giá trị', 'StateFlow chỉ chạy một lần', 'Không khác'], answer: 0, explain: 'StateFlow giữ state; flow thường là lạnh.' },
        { q: 'Vì sao state trong StateFlow nên là data class với val?', options: ['Để copy ra bản mới khi đổi; StateFlow so sánh theo giá trị và chỉ phát khi khác', 'Vì StateFlow không nhận class', 'Để chạy nhanh hơn', 'Không cần'], answer: 0, explain: 'Sửa trực tiếp object cũ sẽ không phát cập nhật.' },
        { q: 'Sự kiện một lần như "hiện Toast" nên dùng gì?', options: ['SharedFlow (hoặc Channel)', 'StateFlow', 'lateinit', 'List'], answer: 0, explain: 'StateFlow giữ giá trị cuối, xoay màn hình sẽ hiện lại Toast.' },
      ],
    },

    // ---------------------------------------------------------------- 7.4
    {
      id: 'c07-l04',
      title: 'combine, debounce và luồng dữ liệu cho màn hình tìm kiếm',
      minutes: 25,
      prereq: ['c07-l03'],
      concepts: ['combine', 'debounce', 'distinctUntilChanged', 'flatMapLatest', 'stateIn-preview'],
      goals: [
        'Ghép nhiều nguồn bằng combine (ô tìm kiếm + bộ lọc → kết quả)',
        'Chờ người dùng ngừng gõ bằng debounce, bỏ giá trị trùng bằng distinctUntilChanged',
        'Hủy tìm kiếm cũ khi có từ khóa mới bằng flatMapLatest',
      ],
      sections: [
        {
          type: 'text',
          md: 'Màn hình tìm kiếm điển hình trong app:\n1. `query: MutableStateFlow<String>` nhận chữ người dùng gõ.\n2. `query.debounce(300)`: chỉ đi tiếp khi ngừng gõ 300ms, đỡ gọi API mỗi phím.\n3. `.distinctUntilChanged()`: gõ rồi xóa về như cũ thì không tìm lại.\n4. `.flatMapLatest { q -> repository.search(q) }`: có từ khóa mới thì **hủy** tìm kiếm cũ.\n5. `combine(results, filter) { r, f -> … }`: ghép thêm bộ lọc.\n\n`debounce` và `flatMapLatest` cần ghi `@OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)` vì thư viện đánh dấu là API đang hoàn thiện.',
        },
        {
          type: 'example',
          title: 'combine hai nguồn',
          code: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val query = MutableStateFlow("")
    val onlyCheap = MutableStateFlow(false)
    val menu = listOf("trà sữa" to 30_000, "trà đào" to 25_000, "cà phê" to 20_000)
    val results = combine(query, onlyCheap) { q, cheap ->
        menu.filter { (name, price) -> q in name && (!cheap || price <= 25_000) }.map { it.first }
    }
    println(results.first())         // [trà sữa, trà đào, cà phê]
    query.value = "trà"
    println(results.first())         // [trà sữa, trà đào]
    onlyCheap.value = true
    println(results.first())         // [trà đào]
}`,
          output: '[trà sữa, trà đào, cà phê]\n[trà sữa, trà đào]\n[trà đào]',
        },
      ],
      exercises: [
        {
          id: 'c07-l04-e1', level: 2, title: 'Lọc theo từ khóa và danh mục',
          prompt: 'Viết `fun filteredItems(items: List<Pair<String, String>>, query: Flow<String>, category: Flow<String?>): Flow<List<String>>` (cặp là (tên, danh mục)): dùng `combine`; giữ món có tên chứa query (không phân biệt hoa thường, query đã trim) và đúng danh mục (category null = mọi danh mục). Viết `fun filterOnce(q: String, c: String?) = runBlocking { filteredItems(MENU, flowOf(q), flowOf(c)).first() }` với `MENU` có sẵn.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

val MENU = listOf("Trà sữa" to "uống", "Bánh mì" to "ăn", "Trà đào" to "uống", "Bánh flan" to "ăn")

fun filteredItems(items: List<Pair<String, String>>, query: Flow<String>, category: Flow<String?>): Flow<List<String>> = emptyFlow()

fun filterOnce(q: String, c: String?): List<String> = runBlocking { filteredItems(MENU, flowOf(q), flowOf(c)).first() }
`,
          tests: [
            { name: 'từ khóa', expr: 'filterOnce("trà", null)', expect: 'listOf("Trà sữa", "Trà đào")' },
            { name: 'danh mục', expr: 'filterOnce("bánh", "ăn")', expect: 'listOf("Bánh mì", "Bánh flan")' },
            { name: 'kết hợp', expr: 'filterOnce(" TRÀ ", "ăn")', expect: 'emptyList<String>()' },
            { name: 'trống', expr: 'filterOnce("", null).size', expect: '4' },
          ],
          hints: ['combine(query, category) { q, c -> … }', 'val key = q.trim().lowercase(); items.filter { (name, cat) -> key in name.lowercase() && (c == null || cat == c) }', '.map { it.first }'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

val MENU = listOf("Trà sữa" to "uống", "Bánh mì" to "ăn", "Trà đào" to "uống", "Bánh flan" to "ăn")

fun filteredItems(items: List<Pair<String, String>>, query: Flow<String>, category: Flow<String?>): Flow<List<String>> =
    combine(query, category) { q, c ->
        val key = q.trim().lowercase()
        items.filter { (name, cat) -> key in name.lowercase() && (c == null || cat == c) }.map { it.first }
    }

fun filterOnce(q: String, c: String?): List<String> = runBlocking { filteredItems(MENU, flowOf(q), flowOf(c)).first() }
`,
        },
        {
          id: 'c07-l04-e2', level: 3, title: 'Tìm kiếm khi ngừng gõ',
          prompt: 'Viết `fun searchTyping(): List<String> = runBlocking { … }` mô phỏng người dùng gõ "k", "ko", "kot" (cách nhau 20ms), dừng 200ms, rồi gõ "kotlin". Dùng `query.debounce(100)` và `distinctUntilChanged()` để chỉ tìm khi ngừng gõ 100ms; mỗi lần tìm thêm `"tìm: <từ khóa>"` vào danh sách. Kết quả đúng: ["tìm: kot", "tìm: kotlin"]. (Cần `@OptIn(FlowPreview::class)`.)',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

@OptIn(FlowPreview::class)
fun searchTyping(): List<String> = runBlocking {
    val log = mutableListOf<String>()
    val query = MutableStateFlow("")
    log
}
`,
          tests: [
            { name: 'chỉ tìm khi ngừng gõ', expr: 'searchTyping()', expect: 'listOf("tìm: kot", "tìm: kotlin")' },
          ],
          hints: ['val job = launch { query.debounce(100).filter { it.isNotEmpty() }.distinctUntilChanged().collect { log.add("tìm: $it") } }', 'Gõ: for (q in listOf("k", "ko", "kot")) { query.value = q; delay(20) }; delay(200); query.value = "kotlin"; delay(200)', 'job.cancel(); log'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

@OptIn(FlowPreview::class)
fun searchTyping(): List<String> = runBlocking {
    val log = mutableListOf<String>()
    val query = MutableStateFlow("")
    val job = launch {
        query.debounce(100)
            .filter { it.isNotEmpty() }
            .distinctUntilChanged()
            .collect { log.add("tìm: $it") }
    }
    for (q in listOf("k", "ko", "kot")) {
        query.value = q
        delay(20)
    }
    delay(200)
    query.value = "kotlin"
    delay(200)
    job.cancel()
    log
}
`,
        },
        {
          id: 'c07-l04-e3', level: 2, extra: true, title: 'Tổng giỏ hàng bằng combine',
          prompt: 'Giỏ hàng (danh sách cặp tên và giá) và mã giảm (phần trăm) là hai `StateFlow`. Viết `fun totalFlow(items: StateFlow<List<Pair<String, Int>>>, discount: StateFlow<Int>): Flow<Int>` dùng `combine` tính `tổng giá * (100 - giảm) / 100`. Mỗi khi một trong hai đổi, tổng tự tính lại.',
          starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun totalFlow(items: StateFlow<List<Pair<String, Int>>>, discount: StateFlow<Int>): Flow<Int> =
    items.map { list -> list.sumOf { it.second } }

fun totalNow(prices: List<Int>, discount: Int): Int = runBlocking {
    totalFlow(MutableStateFlow(prices.map { "món" to it }), MutableStateFlow(discount)).first()
}

fun totalAfterChange(): Int = runBlocking {
    val items = MutableStateFlow(listOf("a" to 100))
    val d = MutableStateFlow(0)
    val f = totalFlow(items, d)
    items.value = items.value + ("b" to 100)
    d.value = 50
    f.first()
}
`,
          tests: [
            { name: 'ban đầu', expr: 'totalNow(listOf(100, 50), 0)', expect: '150' },
            { name: 'đổi mã giảm', expr: 'totalNow(listOf(200), 10)', expect: '180' },
            { name: 'đổi cả hai', expr: 'totalAfterChange()', expect: '100' },
          ],
          hints: ['combine(items, discount) { list, d -> … }', 'Trong khối: list.sumOf { it.second } * (100 - d) / 100', 'first() lấy giá trị kết hợp hiện tại của hai StateFlow.'],
          solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun totalFlow(items: StateFlow<List<Pair<String, Int>>>, discount: StateFlow<Int>): Flow<Int> =
    combine(items, discount) { list, d -> list.sumOf { it.second } * (100 - d) / 100 }

fun totalNow(prices: List<Int>, discount: Int): Int = runBlocking {
    totalFlow(MutableStateFlow(prices.map { "món" to it }), MutableStateFlow(discount)).first()
}

fun totalAfterChange(): Int = runBlocking {
    val items = MutableStateFlow(listOf("a" to 100))
    val d = MutableStateFlow(0)
    val f = totalFlow(items, d)
    items.value = items.value + ("b" to 100)
    d.value = 50
    f.first()
}
`,
        },
      ],
      quiz: [
        { q: '`debounce(300)` trên ô tìm kiếm làm gì?', options: ['Chỉ cho giá trị đi tiếp khi người dùng ngừng gõ 300ms', 'Trễ mọi giá trị 300ms', 'Lấy giá trị đầu mỗi 300ms', 'Hủy flow sau 300ms'], answer: 0, explain: 'Giảm số lần gọi API khi gõ nhanh.' },
        { q: 'Vì sao dùng `flatMapLatest` cho tìm kiếm?', options: ['Có từ khóa mới thì hủy tìm kiếm cũ, tránh kết quả cũ về sau ghi đè kết quả mới', 'Để chạy nhanh hơn', 'Để gộp mọi kết quả', 'Để sắp xếp kết quả'], answer: 0, explain: 'Chống lỗi race condition kinh điển của ô tìm kiếm.' },
      ],
    },
  ],

  project: {
    id: 'c07-project',
    title: 'Project chương 7: ViewModel màn hình tìm sản phẩm',
    prompt: 'Viết `class ProductSearchViewModel(private val repo: suspend (String) -> List<String>)`:\n- `fun onQueryChange(q: String)` cập nhật từ khóa.\n- `val state: StateFlow<SearchState>` với `data class SearchState(val query: String = "", val loading: Boolean = false, val results: List<String> = emptyList(), val error: String? = null)`.\n- Hàm `suspend fun search()` (gọi thủ công để test dễ): từ khóa trim rỗng → results rỗng, không gọi repo. Ngược lại: đặt loading = true, gọi `repo(q)`, xong thì loading = false và results; repo lỗi thì loading = false, error = `"Không tải được: <message>"`, giữ results cũ.\nTest dùng hàm có sẵn `fun scenario(): List<SearchState>` ghi lại state sau mỗi bước.',
    starter: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

data class SearchState(val query: String = "", val loading: Boolean = false, val results: List<String> = emptyList(), val error: String? = null)

class ProductSearchViewModel(private val repo: suspend (String) -> List<String>) {
    fun onQueryChange(q: String) {}
    suspend fun search() {}
}

fun scenario(): List<SearchState> = runBlocking {
    val vm = ProductSearchViewModel { q -> delay(10); if (q == "lỗi") error("mất mạng") else listOf("$q 1", "$q 2") }
    val out = mutableListOf<SearchState>()
    vm.onQueryChange(" trà "); vm.search(); out.add(vm.state.value)
    vm.onQueryChange("lỗi"); vm.search(); out.add(vm.state.value)
    vm.onQueryChange("   "); vm.search(); out.add(vm.state.value)
    out
}
`,
    tests: [
      { name: 'tìm thành công', expr: 'scenario()[0]', expect: 'SearchState(" trà ", false, listOf("trà 1", "trà 2"), null)' },
      { name: 'repo lỗi giữ kết quả cũ', expr: 'scenario()[1]', expect: 'SearchState("lỗi", false, listOf("trà 1", "trà 2"), "Không tải được: mất mạng")' },
      { name: 'từ khóa trống', expr: 'scenario()[2]', expect: 'SearchState("   ", false, emptyList(), null)' },
    ],
    hints: [
      'private val _state = MutableStateFlow(SearchState()); val state = _state.asStateFlow(); onQueryChange: _state.update { it.copy(query = q) }',
      'search: val q = _state.value.query.trim(); if (q.isEmpty()) { _state.update { it.copy(results = emptyList(), error = null, loading = false) }; return }',
      '_state.update { it.copy(loading = true, error = null) }; try { val r = repo(q); _state.update { it.copy(loading = false, results = r) } } catch (e: CancellationException) { throw e } catch (e: Exception) { _state.update { it.copy(loading = false, error = "Không tải được: ${e.message}") } }',
    ],
    solution: `import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

data class SearchState(val query: String = "", val loading: Boolean = false, val results: List<String> = emptyList(), val error: String? = null)

class ProductSearchViewModel(private val repo: suspend (String) -> List<String>) {
    private val _state = MutableStateFlow(SearchState())
    val state: StateFlow<SearchState> = _state.asStateFlow()

    fun onQueryChange(q: String) {
        _state.update { it.copy(query = q) }
    }

    suspend fun search() {
        val q = _state.value.query.trim()
        if (q.isEmpty()) {
            _state.update { it.copy(loading = false, results = emptyList(), error = null) }
            return
        }
        _state.update { it.copy(loading = true, error = null) }
        try {
            val r = repo(q)
            _state.update { it.copy(loading = false, results = r) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            _state.update { it.copy(loading = false, error = "Không tải được: \${e.message}") }
        }
    }
}

fun scenario(): List<SearchState> = runBlocking {
    val vm = ProductSearchViewModel { q -> delay(10); if (q == "lỗi") error("mất mạng") else listOf("$q 1", "$q 2") }
    val out = mutableListOf<SearchState>()
    vm.onQueryChange(" trà "); vm.search(); out.add(vm.state.value)
    vm.onQueryChange("lỗi"); vm.search(); out.add(vm.state.value)
    vm.onQueryChange("   "); vm.search(); out.add(vm.state.value)
    out
}
`,
  },
};
