/* Xưởng Kotlin · Chương 17: Kiểm thử và chuẩn bị phỏng vấn.
   Bài "tự viết test" chấm theo kiểu mutation testing: test của bạn phải ĐẠT với code đúng và phải BẮT ĐƯỢC các bản code cố tình có lỗi.
   File có dir: 'test' được đặt vào app/src/test (cạnh BaiTest). Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const MAIN_RULE_FILE = PKG + `import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestDispatcher
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.rules.TestWatcher
import org.junit.runner.Description

/** Đặt Dispatchers.Main thành dispatcher test (viewModelScope chạy trên Main). Dùng: @get:Rule val main = MainDispatcherRule() */
@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule(val dispatcher: TestDispatcher = UnconfinedTestDispatcher()) : TestWatcher() {
    override fun starting(description: Description) = Dispatchers.setMain(dispatcher)
    override fun finished(description: Description) = Dispatchers.resetMain()
}
`;
const GIO_HANG_SUPPORT = PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class GioHangState(val soMon: Int = 0, val tong: Long = 0, val loi: String? = null)

/** Nguồn giá sản phẩm; trả null nếu không có sản phẩm. */
interface KhoGia {
    suspend fun gia(maSp: String): Long?
}

abstract class GioHangVM : ViewModel() {
    abstract val state: StateFlow<GioHangState>
    abstract fun them(maSp: String)
}

/** Bản đúng: thêm món thì cộng tiền; mã không có thì báo lỗi; thêm thành công thì xóa lỗi cũ. */
class GioHangViewModel(private val kho: KhoGia) : GioHangVM() {
    private val _state = MutableStateFlow(GioHangState())
    override val state: StateFlow<GioHangState> = _state.asStateFlow()

    override fun them(maSp: String) {
        viewModelScope.launch {
            val g = kho.gia(maSp)
            if (g == null) _state.update { it.copy(loi = "Không có sản phẩm $maSp") }
            else _state.update { it.copy(soMon = it.soMon + 1, tong = it.tong + g, loi = null) }
        }
    }
}

/** Test của bạn tạo ViewModel qua biến này. Khi chấm, Trạm học thay bằng các bản có lỗi để xem test có bắt được không. */
var taoGioHang: (KhoGia) -> GioHangVM = { GioHangViewModel(it) }
`;

module.exports = {
  id: 'c17',
  part: 'android',
  no: 17,
  title: 'Kiểm thử và chuẩn bị phỏng vấn',
  summary: 'Tự viết unit test cho ViewModel có coroutine và Flow, viết Compose UI test, hiểu Gradle, build variant và ký app để phát hành, rồi ôn các câu hỏi phỏng vấn intern/fresher Android hay gặp kèm bài code thường được ra.',
  lessons: [
    // ---------------------------------------------------------------- 17.1
    {
      id: 'c17-l01',
      title: 'Tự viết unit test cho ViewModel với coroutines-test',
      minutes: 50,
      prereq: ['c11-l02'],
      concepts: ['unit-test', 'junit', 'fake', 'run-test', 'test-dispatcher', 'turbine', 'given-when-then'],
      goals: [
        'Viết test theo khuôn Chuẩn bị → Hành động → Kiểm tra (Given–When–Then)',
        'Dùng đồ giả (fake) thay cho database/mạng',
        'Test code coroutine bằng runTest, MainDispatcherRule và thời gian ảo',
      ],
      sections: [
        {
          type: 'text',
          md: 'Suốt Phần 2 bạn đã đọc test của Trạm học. Giờ tới lượt bạn **viết**. Nhà tuyển dụng rất quý intern biết viết test, vì ít người mới làm được.\n\n**Một test tốt** có 3 phần:\n```kotlin\n@Test fun `thêm món có giá thì cộng tiền`() {\n    // Chuẩn bị (Given): đồ giả + đối tượng cần test\n    val vm = taoGioHang(KhoGiaGia(mapOf("cafe" to 25_000L)))\n    // Hành động (When)\n    vm.them("cafe")\n    // Kiểm tra (Then)\n    assertEquals(GioHangState(soMon = 1, tong = 25_000), vm.state.value)\n}\n```\n- Tên test là một câu mô tả hành vi (Kotlin cho đặt tên trong dấu backtick, nhưng không được chứa `.` `:` `;` `/` `<` `>` `[` `]`).\n- Mỗi test kiểm **một** hành vi; test độc lập, không phụ thuộc thứ tự chạy.\n- **Fake** là cài đặt đơn giản của interface (một `Map` trong bộ nhớ thay cho API). Dễ đọc hơn mock và đủ cho phần lớn trường hợp.',
        },
        {
          type: 'text',
          md: '**Test code coroutine:**\n- `@get:Rule val main = MainDispatcherRule()`: viewModelScope chạy trên `Dispatchers.Main`, mà máy tính không có luồng Main của Android. Rule đổi Main thành dispatcher test.\n- `UnconfinedTestDispatcher` (mặc định của rule): coroutine chạy ngay lập tức, phù hợp đa số test ViewModel.\n- `StandardTestDispatcher` + `runTest { … advanceUntilIdle() }` hoặc `advanceTimeBy(ms)`: điều khiển thời gian ảo, test được `delay(5000)` mà không phải chờ 5 giây thật.\n- **Turbine** (`flow.test { awaitItem() … }`) để kiểm từng giá trị Flow phát ra.\n\n**Mutation testing**, cách Trạm học chấm bài này: chạy test của bạn với code đúng (phải đạt), rồi với vài bản code cố tình cài lỗi (test của bạn phải **báo sai**). Test lúc nào cũng xanh nhưng không bắt được lỗi nào là test vô dụng.',
        },
        {
          type: 'compare',
          tsLabel: 'Jest (React Native)',
          ktLabel: 'JUnit + coroutines-test',
          ts: 'test("adds price", async () => {\n  const store = createCart(fakePrices({ cafe: 25000 }));\n  await store.add("cafe");\n  expect(store.getState()).toEqual({ count: 1, total: 25000 });\n});',
          kt: '@Test fun `thêm món thì cộng tiền`() = runTest {\n    val vm = taoGioHang(KhoGiaGia(mapOf("cafe" to 25_000L)))\n    vm.them("cafe")\n    assertEquals(GioHangState(1, 25_000), vm.state.value)\n}',
        },
      ],
      exercises: [
        {
          id: 'c17-l01-e1',
          kind: 'android',
          level: 3,
          title: 'Viết test bắt lỗi cho ViewModel giỏ hàng',
          prompt: '`GioHangViewModel` (cho sẵn, đọc ở tab GioHang.kt) có hành vi:\n- thêm món có trong kho giá → `soMon + 1`, `tong` cộng giá, `loi = null`\n- thêm mã không có → `loi = "Không có sản phẩm <mã>"`, không đổi `soMon`/`tong`\n- thêm thành công sau khi lỗi → lỗi cũ bị xóa.\n\nViết class `GioHangViewModelTest` (file test) với **ít nhất 3 test**, tạo ViewModel qua `taoGioHang(kho)` và dùng `MainDispatcherRule` (cho sẵn). Trạm học sẽ chạy test của bạn với bản đúng (phải đạt) và **3 bản có lỗi** (test của bạn phải phát hiện từng bản):\n1. quên cộng tiền\n2. mã không có thì im lặng (không báo lỗi)\n3. không xóa lỗi cũ khi thêm thành công.',
          files: [{
            path: 'GioHangViewModelTest.kt',
            dir: 'test',
            starter: PKG + 'import org.junit.Assert.*\nimport org.junit.Rule\nimport org.junit.Test\n\n/** Kho giá giả: tra trong Map. */\nclass KhoGiaGia(private val bang: Map<String, Long>) : KhoGia {\n    override suspend fun gia(maSp: String): Long? = bang[maSp]\n}\n\nclass GioHangViewModelTest {\n    @get:Rule val main = MainDispatcherRule()\n\n    @Test fun `ban đầu giỏ rỗng`() {\n        val vm = taoGioHang(KhoGiaGia(emptyMap()))\n        assertEquals(GioHangState(), vm.state.value)\n    }\n\n    // Viết thêm test: cộng tiền, báo lỗi mã không có, xóa lỗi cũ\n}\n',
            solution: PKG + 'import org.junit.Assert.*\nimport org.junit.Rule\nimport org.junit.Test\n\n/** Kho giá giả: tra trong Map. */\nclass KhoGiaGia(private val bang: Map<String, Long>) : KhoGia {\n    override suspend fun gia(maSp: String): Long? = bang[maSp]\n}\n\nclass GioHangViewModelTest {\n    @get:Rule val main = MainDispatcherRule()\n    private val kho = KhoGiaGia(mapOf("cafe" to 25_000L, "banh" to 15_000L))\n\n    @Test fun `ban đầu giỏ rỗng`() {\n        assertEquals(GioHangState(), taoGioHang(kho).state.value)\n    }\n\n    @Test fun `thêm hai món thì cộng đủ tiền`() {\n        val vm = taoGioHang(kho)\n        vm.them("cafe"); vm.them("banh")\n        assertEquals(GioHangState(soMon = 2, tong = 40_000), vm.state.value)\n    }\n\n    @Test fun `mã không có thì báo lỗi và không đổi giỏ`() {\n        val vm = taoGioHang(kho)\n        vm.them("xyz")\n        assertEquals(GioHangState(loi = "Không có sản phẩm xyz"), vm.state.value)\n    }\n\n    @Test fun `thêm thành công sau lỗi thì xóa lỗi`() {\n        val vm = taoGioHang(kho)\n        vm.them("xyz"); vm.them("cafe")\n        assertNull(vm.state.value.loi)\n        assertEquals(1, vm.state.value.soMon)\n    }\n}\n',
          }],
          support: [
            { path: 'GioHang.kt', code: GIO_HANG_SUPPORT },
            { path: 'MainDispatcherRule.kt', dir: 'test', code: MAIN_RULE_FILE },
          ],
          testCode: PKG + `import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.JUnitCore
import org.junit.runner.Result

/** Các bản ViewModel cố tình có lỗi (mutant). */
class LoiQuenCongTien(private val kho: KhoGia) : GioHangVM() {
  private val s = MutableStateFlow(GioHangState()); override val state: StateFlow<GioHangState> = s
  override fun them(maSp: String) { kotlinx.coroutines.runBlocking { val g = kho.gia(maSp); if (g == null) s.update { it.copy(loi = "Không có sản phẩm $maSp") } else s.update { it.copy(soMon = it.soMon + 1, loi = null) } } }
}
class LoiImLang(private val kho: KhoGia) : GioHangVM() {
  private val s = MutableStateFlow(GioHangState()); override val state: StateFlow<GioHangState> = s
  override fun them(maSp: String) { kotlinx.coroutines.runBlocking { val g = kho.gia(maSp) ?: return@runBlocking; s.update { it.copy(soMon = it.soMon + 1, tong = it.tong + g, loi = null) } } }
}
class LoiGiuLoiCu(private val kho: KhoGia) : GioHangVM() {
  private val s = MutableStateFlow(GioHangState()); override val state: StateFlow<GioHangState> = s
  override fun them(maSp: String) { kotlinx.coroutines.runBlocking { val g = kho.gia(maSp); if (g == null) s.update { it.copy(loi = "Không có sản phẩm $maSp") } else s.update { it.copy(soMon = it.soMon + 1, tong = it.tong + g) } } }
}

class BaiTest {
  private fun chayTestCuaBan(): Result = JUnitCore().run(GioHangViewModelTest::class.java)
  private fun moTa(r: Result) = r.failures.joinToString(" | ") { it.description.methodName + ": " + (it.message ?: it.exception.toString()) }
  @After fun datLai() { taoGioHang = { GioHangViewModel(it) } }

  @Test fun \`test của bạn đạt với code đúng và có ít nhất 3 test\`() {
    val r = chayTestCuaBan()
    assertTrue("Test của bạn đang sai với code đúng, " + moTa(r), r.wasSuccessful())
    assertTrue("Cần ít nhất 3 test (đang có " + r.runCount + ")", r.runCount >= 3)
  }

  @Test fun \`bắt được lỗi quên cộng tiền\`() {
    taoGioHang = { LoiQuenCongTien(it) }
    assertFalse("Không test nào phát hiện ViewModel quên cộng tiền", chayTestCuaBan().wasSuccessful())
  }

  @Test fun \`bắt được lỗi im lặng khi mã không có\`() {
    taoGioHang = { LoiImLang(it) }
    assertFalse("Không test nào phát hiện ViewModel không báo lỗi khi mã không có", chayTestCuaBan().wasSuccessful())
  }

  @Test fun \`bắt được lỗi không xóa lỗi cũ\`() {
    taoGioHang = { LoiGiuLoiCu(it) }
    assertFalse("Không test nào phát hiện lỗi cũ vẫn còn sau khi thêm thành công", chayTestCuaBan().wasSuccessful())
  }
}
`,
          hints: [
            'Mỗi lỗi cần ít nhất một test "nhìn thấy" nó: test cộng tiền kiểm `tong`; test mã sai kiểm `loi`; test xóa lỗi gọi `them("xyz")` rồi `them("cafe")` và kiểm `loi == null`.',
            'So cả state bằng data class cho chắc: `assertEquals(GioHangState(soMon = 2, tong = 40_000), vm.state.value)`.',
            'Nhờ `MainDispatcherRule` (Unconfined), sau `vm.them(…)` coroutine đã chạy xong nên đọc `vm.state.value` được ngay, không cần chờ.',
          ],
        },
        {
          id: 'c17-l01-e2',
          kind: 'android',
          level: 3,
          title: 'Test đồng hồ đếm ngược bằng thời gian ảo',
          prompt: '`DemNguocViewModel` (cho sẵn) đếm ngược từ `giay` về 0, mỗi giây giảm 1 (dùng `delay(1000)`), về 0 thì `xong = true` và dừng. Tạo qua `taoDemNguoc(giay)`.\n\nViết `DemNguocTest` với ít nhất 3 test dùng `StandardTestDispatcher` (truyền vào `MainDispatcherRule(StandardTestDispatcher())`) và `advanceTimeBy` để kiểm:\n- ban đầu còn đúng số giây, chưa xong\n- sau 2 giây ảo còn `giay - 2`\n- đến 0 thì `xong = true` và **không xuống số âm** dù chờ thêm.\n\nTrạm học có 3 bản lỗi: mỗi lần giảm 2, không đánh dấu xong, chạy quá xuống số âm.',
          files: [{
            path: 'DemNguocTest.kt',
            dir: 'test',
            starter: PKG + 'import kotlinx.coroutines.ExperimentalCoroutinesApi\nimport kotlinx.coroutines.test.StandardTestDispatcher\nimport org.junit.Assert.*\nimport org.junit.Rule\nimport org.junit.Test\n\n@OptIn(ExperimentalCoroutinesApi::class)\nclass DemNguocTest {\n    private val d = StandardTestDispatcher()\n    @get:Rule val main = MainDispatcherRule(d)\n\n    // Viết test ở đây. Gợi ý: val vm = taoDemNguoc(5); vm.batDau(); d.scheduler.advanceTimeBy(2001)\n}\n',
            solution: PKG + 'import kotlinx.coroutines.ExperimentalCoroutinesApi\nimport kotlinx.coroutines.test.StandardTestDispatcher\nimport org.junit.Assert.*\nimport org.junit.Rule\nimport org.junit.Test\n\n@OptIn(ExperimentalCoroutinesApi::class)\nclass DemNguocTest {\n    private val d = StandardTestDispatcher()\n    @get:Rule val main = MainDispatcherRule(d)\n\n    @Test fun `ban đầu đủ số giây, chưa xong`() {\n        val vm = taoDemNguoc(5)\n        assertEquals(DemNguocState(giay = 5, xong = false), vm.state.value)\n    }\n\n    @Test fun `sau 2 giây còn 3`() {\n        val vm = taoDemNguoc(5)\n        vm.batDau()\n        d.scheduler.advanceTimeBy(2001)\n        assertEquals(3, vm.state.value.giay)\n        assertFalse(vm.state.value.xong)\n    }\n\n    @Test fun `về 0 thì xong và không âm`() {\n        val vm = taoDemNguoc(3)\n        vm.batDau()\n        d.scheduler.advanceTimeBy(10_000)\n        assertEquals(DemNguocState(giay = 0, xong = true), vm.state.value)\n    }\n}\n',
          }],
          support: [
            { path: 'DemNguoc.kt', code: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.delay\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.launch\n\ndata class DemNguocState(val giay: Int, val xong: Boolean = false)\n\nabstract class DemNguocVM : ViewModel() {\n    abstract val state: StateFlow<DemNguocState>\n    abstract fun batDau()\n}\n\nclass DemNguocViewModel(tuGiay: Int) : DemNguocVM() {\n    private val _state = MutableStateFlow(DemNguocState(tuGiay))\n    override val state: StateFlow<DemNguocState> = _state\n    override fun batDau() {\n        viewModelScope.launch {\n            while (_state.value.giay > 0) {\n                delay(1000)\n                val con = _state.value.giay - 1\n                _state.value = DemNguocState(con, xong = con == 0)\n            }\n        }\n    }\n}\n\n/** Test tạo ViewModel qua biến này; khi chấm Trạm học thay bằng bản có lỗi. */\nvar taoDemNguoc: (Int) -> DemNguocVM = { DemNguocViewModel(it) }\n' },
            { path: 'MainDispatcherRule.kt', dir: 'test', code: MAIN_RULE_FILE },
          ],
          testCode: PKG + `import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.JUnitCore

class LoiGiamHai(private val t: Int) : DemNguocVM() {
  private val s = MutableStateFlow(DemNguocState(t)); override val state: StateFlow<DemNguocState> = s
  override fun batDau() { viewModelScope.launch { while (s.value.giay > 0) { delay(1000); val c = maxOf(0, s.value.giay - 2); s.value = DemNguocState(c, c == 0) } } }
}
class LoiKhongXong(private val t: Int) : DemNguocVM() {
  private val s = MutableStateFlow(DemNguocState(t)); override val state: StateFlow<DemNguocState> = s
  override fun batDau() { viewModelScope.launch { while (s.value.giay > 0) { delay(1000); s.value = DemNguocState(s.value.giay - 1) } } }
}
class LoiXuongAm(private val t: Int) : DemNguocVM() {
  private val s = MutableStateFlow(DemNguocState(t)); override val state: StateFlow<DemNguocState> = s
  override fun batDau() { viewModelScope.launch { repeat(t + 3) { delay(1000); val c = s.value.giay - 1; s.value = DemNguocState(c, c <= 0) } } }
}

class BaiTest {
  private fun chay() = JUnitCore().run(DemNguocTest::class.java)
  @After fun datLai() { taoDemNguoc = { DemNguocViewModel(it) } }

  @Test fun \`test của bạn đạt với code đúng và có ít nhất 3 test\`() {
    val r = chay()
    assertTrue("Test của bạn sai với code đúng, " + r.failures.joinToString { it.description.methodName + ": " + it.message }, r.wasSuccessful())
    assertTrue("Cần ít nhất 3 test", r.runCount >= 3)
  }
  @Test fun \`bắt được lỗi mỗi lần giảm 2\`() { taoDemNguoc = { LoiGiamHai(it) }; assertFalse(chay().wasSuccessful()) }
  @Test fun \`bắt được lỗi không đánh dấu xong\`() { taoDemNguoc = { LoiKhongXong(it) }; assertFalse(chay().wasSuccessful()) }
  @Test fun \`bắt được lỗi chạy xuống số âm\`() { taoDemNguoc = { LoiXuongAm(it) }; assertFalse(chay().wasSuccessful()) }
}
`,
          hints: [
            'Sau `vm.batDau()`, dùng `d.scheduler.advanceTimeBy(2001)` (thêm 1 ms cho chắc qua mốc 2000).',
            'Test "không âm": cho chạy rất lâu, `advanceTimeBy(10_000)` với đồng hồ 3 giây, rồi kiểm cả `giay == 0` và `xong == true`.',
            'Lỗi "giảm 2" bị bắt bởi test kiểm giá trị sau đúng 2 giây; lỗi "không xong" bị bắt khi bạn kiểm `xong`.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao test ViewModel cần MainDispatcherRule?', options: ['viewModelScope chạy trên Dispatchers.Main, máy tính không có luồng Main của Android', 'Để test chạy nhanh', 'JUnit bắt buộc', 'Để dùng Turbine'], answer: 0, explain: 'Thiếu rule sẽ gặp lỗi "Module with the Main dispatcher is missing".' },
        { q: 'Test lúc nào cũng xanh kể cả khi code sai thì sao?', options: ['Vô dụng, không bảo vệ được gì', 'Rất tốt', 'Chứng tỏ code đúng', 'Chạy nhanh'], answer: 0, explain: 'Mutation testing đo xem test có bắt được lỗi thật không.' },
        { q: 'Kiểm một ViewModel có `delay(60_000)` mà không chờ 1 phút thật, dùng gì?', options: ['StandardTestDispatcher + advanceTimeBy / advanceUntilIdle', 'Thread.sleep(60000)', 'Bỏ delay khỏi code', 'runBlocking'], answer: 0, explain: 'Thời gian ảo của coroutines-test.' },
      ],
    },

    // ---------------------------------------------------------------- 17.2
    {
      id: 'c17-l02',
      title: 'Compose UI test',
      minutes: 40,
      prereq: ['c17-l01'],
      concepts: ['compose-ui-test', 'semantics', 'finder', 'assertion', 'test-tag'],
      goals: [
        'Viết Compose UI test: tìm phần tử (finder), thao tác (action), kiểm tra (assertion)',
        'Tìm theo chữ, theo contentDescription và theo testTag',
        'Test luồng người dùng thật: gõ, bấm, thấy kết quả',
      ],
      sections: [
        {
          type: 'text',
          md: 'Compose UI test mô phỏng người dùng trên **cây semantics** (cây mô tả phần tử cho trình đọc màn hình):\n```kotlin\n@get:Rule val compose = createComposeRule()\n\n@Test fun `nhập email sai thì báo lỗi`() {\n    compose.setContent { ManHinhDangNhap(onDangNhap = {}) }\n    compose.onNodeWithTag("oEmail").performTextInput("an.gmail.com")   // tìm + thao tác\n    compose.onNodeWithText("Đăng nhập").performClick()\n    compose.onNodeWithText("Email không hợp lệ").assertIsDisplayed()    // kiểm tra\n}\n```\n- **Finder**: `onNodeWithText`, `onNodeWithContentDescription`, `onNodeWithTag`, `onAllNodesWithText(...)`.\n- **Action**: `performClick`, `performTextInput`, `performTextClearance`, `performScrollTo`.\n- **Assertion**: `assertIsDisplayed`, `assertDoesNotExist`, `assertIsEnabled/NotEnabled`, `assertTextContains`, `assertCountEquals`.\n\nChạy trên máy tính nhờ Robolectric (như mọi bài Trạm học chấm), hoặc trên điện thoại ở thư mục `androidTest`.',
        },
        {
          type: 'tip',
          md: 'Ưu tiên tìm theo **chữ người dùng thấy** hoặc contentDescription: test đó kiểm luôn cả khả năng tiếp cận. `testTag` dùng khi phần tử không có chữ cố định (ô nhập, danh sách). Đừng test chi tiết giao diện (màu, khoảng cách); hãy test **hành vi**.',
        },
      ],
      exercises: [
        {
          id: 'c17-l02-e1',
          kind: 'android',
          level: 3,
          title: 'Viết UI test cho màn hình đăng nhập',
          prompt: 'Màn hình `ManHinhDangNhap(onDangNhap: (String) -> Unit)` cho sẵn (xem tab DangNhapUI.kt): ô nhập tag `"oEmail"`, ô mật khẩu tag `"oMatKhau"`, nút `"Đăng nhập"`. Khi bấm: email thiếu `@` hiện `"Email không hợp lệ"`; mật khẩu dưới 6 ký tự hiện `"Mật khẩu quá ngắn"`; hợp lệ thì gọi `onDangNhap(email đã trim)`.\n\nViết class `DangNhapUITest` (Robolectric + `createComposeRule`) với ít nhất 3 test, dựng màn hình bằng `compose.setContent { ManHinhCanTest(onDangNhap) }` (hàm cho sẵn). Trạm học có 3 bản lỗi: không báo email sai, không báo mật khẩu ngắn, gửi email chưa trim.',
          files: [{
            path: 'DangNhapUITest.kt',
            dir: 'test',
            starter: PKG + 'import androidx.compose.ui.test.*\nimport androidx.compose.ui.test.junit4.createComposeRule\nimport org.junit.Assert.*\nimport org.junit.Rule\nimport org.junit.Test\nimport org.junit.runner.RunWith\nimport org.robolectric.RobolectricTestRunner\n\n@RunWith(RobolectricTestRunner::class)\nclass DangNhapUITest {\n    @get:Rule val compose = createComposeRule()\n\n    // Viết test ở đây\n}\n',
            solution: PKG + 'import androidx.compose.ui.test.*\nimport androidx.compose.ui.test.junit4.createComposeRule\nimport org.junit.Assert.*\nimport org.junit.Rule\nimport org.junit.Test\nimport org.junit.runner.RunWith\nimport org.robolectric.RobolectricTestRunner\n\n@RunWith(RobolectricTestRunner::class)\nclass DangNhapUITest {\n    @get:Rule val compose = createComposeRule()\n\n    private fun go(email: String, mk: String, nhan: MutableList<String> = mutableListOf()): MutableList<String> {\n        compose.setContent { ManHinhCanTest { nhan += it } }\n        compose.onNodeWithTag("oEmail").performTextInput(email)\n        compose.onNodeWithTag("oMatKhau").performTextInput(mk)\n        compose.onNodeWithText("Đăng nhập").performClick()\n        return nhan\n    }\n\n    @Test fun `email sai thì báo lỗi và không đăng nhập`() {\n        val nhan = go("an.gmail.com", "123456")\n        compose.onNodeWithText("Email không hợp lệ").assertIsDisplayed()\n        assertTrue(nhan.isEmpty())\n    }\n\n    @Test fun `mật khẩu ngắn thì báo lỗi`() {\n        go("an@gmail.com", "123")\n        compose.onNodeWithText("Mật khẩu quá ngắn").assertIsDisplayed()\n    }\n\n    @Test fun `hợp lệ thì gửi email đã trim`() {\n        val nhan = go("  an@gmail.com ", "matkhau1")\n        assertEquals(listOf("an@gmail.com"), nhan)\n    }\n}\n',
          }],
          support: [{ path: 'DangNhapUI.kt', code: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.OutlinedTextField\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableStateOf\nimport androidx.compose.runtime.remember\nimport androidx.compose.runtime.setValue\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\n\n/** Bản đúng của màn hình đăng nhập. */\n@Composable\nfun ManHinhDangNhap(onDangNhap: (String) -> Unit) {\n    var email by remember { mutableStateOf("") }\n    var matKhau by remember { mutableStateOf("") }\n    var loi by remember { mutableStateOf<String?>(null) }\n    Column {\n        OutlinedTextField(email, { email = it }, label = { Text("Email") }, modifier = Modifier.testTag("oEmail"))\n        OutlinedTextField(matKhau, { matKhau = it }, label = { Text("Mật khẩu") }, modifier = Modifier.testTag("oMatKhau"))\n        loi?.let { Text(it) }\n        Button(onClick = {\n            loi = when {\n                !email.contains("@") -> "Email không hợp lệ"\n                matKhau.length < 6 -> "Mật khẩu quá ngắn"\n                else -> null\n            }\n            if (loi == null) onDangNhap(email.trim())\n        }) { Text("Đăng nhập") }\n    }\n}\n\n/** Bản thay thế màn hình, Trạm học dùng khi chấm để đưa vào bản có lỗi. */\ninterface ManHinhThayThe {\n    @Composable fun Ve(onDangNhap: (String) -> Unit)\n}\n\n/** Test của bạn dựng màn hình qua hàm này. Khi chấm, Trạm học đặt thuộc tính hệ thống "tramhoc.thay_the" để thay bằng bản có lỗi\n *  (Robolectric nạp lớp trong classloader riêng nên không truyền qua biến toàn cục được). */\n@Composable\nfun ManHinhCanTest(onDangNhap: (String) -> Unit) {\n    val ten = System.getProperty("tramhoc.thay_the")\n    val thay = ten?.let { runCatching { Class.forName(it).getField("INSTANCE").get(null) as ManHinhThayThe }.getOrNull() }\n    if (thay != null) thay.Ve(onDangNhap) else ManHinhDangNhap(onDangNhap)\n}\n' }],
          testCode: PKG + `import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.JUnitCore

@Composable
fun ManHinhLoi(onDangNhap: (String) -> Unit, baoEmail: Boolean, baoMatKhau: Boolean, trim: Boolean) {
  var email by remember { mutableStateOf("") }
  var mk by remember { mutableStateOf("") }
  var loi by remember { mutableStateOf<String?>(null) }
  Column {
    OutlinedTextField(email, { email = it }, modifier = Modifier.testTag("oEmail"))
    OutlinedTextField(mk, { mk = it }, modifier = Modifier.testTag("oMatKhau"))
    loi?.let { Text(it) }
    Button(onClick = {
      loi = when {
        baoEmail && !email.contains("@") -> "Email không hợp lệ"
        baoMatKhau && mk.length < 6 -> "Mật khẩu quá ngắn"
        else -> null
      }
      if (loi == null) onDangNhap(if (trim) email.trim() else email)
    }) { Text("Đăng nhập") }
  }
}

object LoiKhongBaoEmail : ManHinhThayThe { @Composable override fun Ve(onDangNhap: (String) -> Unit) = ManHinhLoi(onDangNhap, baoEmail = false, baoMatKhau = true, trim = true) }
object LoiKhongBaoMatKhau : ManHinhThayThe { @Composable override fun Ve(onDangNhap: (String) -> Unit) = ManHinhLoi(onDangNhap, baoEmail = true, baoMatKhau = false, trim = true) }
object LoiKhongTrim : ManHinhThayThe { @Composable override fun Ve(onDangNhap: (String) -> Unit) = ManHinhLoi(onDangNhap, baoEmail = true, baoMatKhau = true, trim = false) }

class BaiTest {
  private fun chay() = JUnitCore().run(DangNhapUITest::class.java)
  private fun thay(ban: Any) { System.setProperty("tramhoc.thay_the", ban.javaClass.name) }
  @After fun datLai() { System.clearProperty("tramhoc.thay_the") }

  @Test fun \`test của bạn đạt với màn hình đúng và có ít nhất 3 test\`() {
    val r = chay()
    assertTrue("Test của bạn sai với màn hình đúng, " + r.failures.joinToString { it.description.methodName + ": " + it.message }, r.wasSuccessful())
    assertTrue("Cần ít nhất 3 test", r.runCount >= 3)
  }
  @Test fun \`bắt được lỗi không báo email sai\`() {
    thay(LoiKhongBaoEmail)
    assertFalse(chay().wasSuccessful())
  }
  @Test fun \`bắt được lỗi không báo mật khẩu ngắn\`() {
    thay(LoiKhongBaoMatKhau)
    assertFalse(chay().wasSuccessful())
  }
  @Test fun \`bắt được lỗi gửi email chưa trim\`() {
    thay(LoiKhongTrim)
    assertFalse(chay().wasSuccessful())
  }
}
`,
          hints: [
            'Viết một hàm phụ trong test: `setContent { ManHinhCanTest { nhan += it } }`, gõ email và mật khẩu bằng `onNodeWithTag(...).performTextInput(...)`, rồi bấm `onNodeWithText("Đăng nhập").performClick()`.',
            'Kiểm thông báo: `compose.onNodeWithText("Email không hợp lệ").assertIsDisplayed()`.',
            'Lỗi "chưa trim" chỉ bị bắt nếu bạn gõ email có khoảng trắng hai đầu và kiểm giá trị nhận được bằng `assertEquals`.',
          ],
        },
        {
          id: 'c17-l02-e2',
          kind: 'task',
          level: 2,
          title: 'Chạy test trong project của bạn',
          prompt: 'Thêm unit test vào project Android thật của bạn và chạy từ Android Studio lẫn từ Trạm học.',
          steps: [
            'Trong project (ví dụ project chi tiêu của Phần 3), mở `app/src/test/…`, tạo file test cho một ViewModel hoặc UseCase bạn đã viết. Thêm `testImplementation(libs.kotlinx.coroutines.test)` nếu chưa có.',
            'Viết ít nhất 3 test theo khuôn Chuẩn bị → Hành động → Kiểm tra. Bấm biểu tượng ▶ xanh cạnh tên class để chạy, xem kết quả ở tab Run.',
            'Mở trang dự án của bạn trong Trạm học (Lộ trình → Project Kotlin), đặt thư mục project, bấm **Chạy test project** và xem kết quả giống Android Studio.',
          ],
          verify: { type: 'project-test', projectId: 'kotlin-project-1' },
          hints: [
            'Test không thấy class cần test: kiểm tra test cùng `package` với class, và nằm trong `src/test` chứ không phải `src/androidTest`.',
            'Lỗi "Module with the Main dispatcher is missing": thiếu MainDispatcherRule như bài 17.1.',
          ],
        },
      ],
      quiz: [
        { q: 'Ba bước của một Compose UI test là gì?', options: ['Tìm (finder) → thao tác (action) → kiểm tra (assertion)', 'Build → chạy → xóa', 'Mở app → chụp màn hình → so ảnh', 'Viết → in → so'], answer: 0, explain: 'onNode… → perform… → assert…' },
        { q: 'Nên tìm phần tử theo gì trước tiên?', options: ['Chữ người dùng thấy hoặc contentDescription', 'Màu sắc', 'Vị trí pixel', 'Thứ tự trong code'], answer: 0, explain: 'Test giống cách người dùng nhận ra phần tử.' },
        { q: 'Compose UI test của Trạm học chạy trên máy tính nhờ gì?', options: ['Robolectric', 'Máy ảo Android', 'Điện thoại thật', 'Trình duyệt'], answer: 0, explain: 'Test trong androidTest mới cần thiết bị.' },
      ],
    },

    // ---------------------------------------------------------------- 17.3
    {
      id: 'c17-l03',
      title: 'Gradle, build variant và ký app',
      minutes: 35,
      prereq: ['c17-l01'],
      concepts: ['gradle', 'build-variant', 'build-type', 'signing', 'r8', 'aab', 'version-code'],
      goals: [
        'Đọc hiểu build.gradle.kts: plugins, android { }, dependencies',
        'Phân biệt debug và release, bật R8 thu gọn code ở release',
        'Ký app và xuất AAB lên Play Store; quản lý versionCode',
      ],
      sections: [
        {
          type: 'text',
          md: '**Gradle** build app theo các **task** (`compileDebugKotlin`, `testDebugUnitTest`, `assembleRelease`…). File `app/build.gradle.kts`:\n- `plugins { }`: Android, Kotlin Compose, KSP, Hilt…\n- `android { namespace, compileSdk, defaultConfig { applicationId, minSdk, targetSdk, versionCode, versionName }, buildTypes { }, buildFeatures { } }`\n- `dependencies { implementation(...); testImplementation(...); ksp(...) }`\n\n**Build variant** = build type × product flavor:\n- **debug**: gỡ lỗi được, không thu gọn code, ký bằng khóa debug tự sinh. Đây là bản bạn bấm Run.\n- **release**: bật `isMinifyEnabled = true` (R8 thu gọn, đổi tên, bỏ code thừa, app nhẹ hơn và khó dịch ngược hơn), phải ký bằng **khóa của bạn**.\n- **flavor** (tùy chọn): ví dụ `free`/`pro`, hoặc `dev`/`prod` trỏ tới server khác nhau.',
        },
        {
          type: 'example',
          code: 'android {\n    defaultConfig {\n        applicationId = "vn.tramhoc.chitieu"\n        versionCode = 10203          // số nguyên, mỗi bản lên Play phải lớn hơn bản trước\n        versionName = "1.2.3"        // chuỗi người dùng thấy\n    }\n    buildTypes {\n        debug {\n            applicationIdSuffix = ".debug"     // cài song song bản debug và bản thật\n        }\n        release {\n            isMinifyEnabled = true\n            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")\n        }\n    }\n}',
        },
        {
          type: 'warn',
          md: '**Khóa ký (keystore) là tài sản sống còn.** Mất khóa thì không cập nhật được app trên Play Store (trừ khi dùng Play App Signing, Google giữ khóa chính). **Không bao giờ** commit file `.jks`/`.keystore` và mật khẩu lên git; đặt trong `local.properties` hoặc biến môi trường, và sao lưu khóa ở nơi an toàn.\n\nPlay Store yêu cầu định dạng **AAB** (Android App Bundle), Google sinh APK phù hợp từng máy. APK vẫn dùng để cài thử trực tiếp.',
        },
        {
          type: 'tip',
          md: 'R8 đổi tên lớp nên code dùng reflection hoặc kotlinx.serialization đôi khi hỏng ở bản release dù bản debug chạy tốt. Luôn **chạy thử bản release** trên điện thoại trước khi nộp. Thư viện phổ biến đã kèm sẵn luật giữ (consumer rules).',
        },
      ],
      exercises: [
        {
          id: 'c17-l03-e1',
          kind: 'android',
          level: 2,
          title: 'Tính versionCode từ versionName',
          prompt: 'Nhiều đội đặt `versionCode` theo công thức `major * 10000 + minor * 100 + patch` (ví dụ `"1.2.3"` → `10203`). Viết `fun versionCodeTu(versionName: String): Int`:\n- nhận dạng `"x.y.z"`, mỗi phần là số nguyên không âm; `minor` và `patch` phải **nhỏ hơn 100**\n- sai định dạng (`"1.2"`, `"1.a.3"`, `"1.2.100"`, `"-1.0.0"`) thì ném `IllegalArgumentException`\n- viết thêm `fun laBanMoiHon(cu: String, moi: String): Boolean` dùng hàm trên (Play Store chỉ nhận bản có versionCode lớn hơn).',
          files: [{
            path: 'PhienBan.kt',
            starter: PKG + 'fun versionCodeTu(versionName: String): Int {\n    TODO()\n}\n\nfun laBanMoiHon(cu: String, moi: String): Boolean = TODO()\n',
            solution: PKG + 'fun versionCodeTu(versionName: String): Int {\n    val phan = versionName.split(".")\n    require(phan.size == 3) { "Cần dạng x.y.z: $versionName" }\n    val (major, minor, patch) = phan.map { s -> s.toIntOrNull()?.takeIf { it >= 0 } ?: throw IllegalArgumentException("Không phải số: $s") }\n    require(minor < 100 && patch < 100) { "minor và patch phải nhỏ hơn 100" }\n    return major * 10000 + minor * 100 + patch\n}\n\nfun laBanMoiHon(cu: String, moi: String): Boolean = versionCodeTu(moi) > versionCodeTu(cu)\n',
          }],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  @Test fun \`tính đúng\`() {
    assertEquals(10203, versionCodeTu("1.2.3"))
    assertEquals(2000000, versionCodeTu("200.0.0"))
    assertEquals(99, versionCodeTu("0.0.99"))
  }
  @Test fun \`sai định dạng thì ném lỗi\`() {
    listOf("1.2", "1.a.3", "1.2.100", "-1.0.0", "1.2.3.4", "").forEach { v ->
      assertThrows("phải từ chối \\"$v\\"", IllegalArgumentException::class.java) { versionCodeTu(v) }
    }
  }
  @Test fun \`so sánh bản mới\`() {
    assertTrue(laBanMoiHon("1.2.3", "1.10.0"))
    assertFalse(laBanMoiHon("1.10.0", "1.9.9"))
    assertFalse(laBanMoiHon("2.0.0", "2.0.0"))
  }
}
`,
          hints: [
            'Tách: `versionName.split(".")`, kiểm `require(phan.size == 3)`.',
            'Đổi từng phần: `s.toIntOrNull()?.takeIf { it >= 0 } ?: throw IllegalArgumentException(…)`; destructuring `val (major, minor, patch) = …`.',
            'Chú ý "1.10.0" mới hơn "1.9.9": so bằng versionCode (11000 > 10909), không so chuỗi.',
          ],
        },
        {
          id: 'c17-l03-e2',
          kind: 'task',
          level: 2,
          title: 'Tạo khóa ký và xuất bản release',
          prompt: 'Làm một lần quy trình phát hành thật với project của bạn, để khi phỏng vấn hỏi "đã từng release app chưa" thì bạn trả lời được.',
          steps: [
            'Trong `app/build.gradle.kts`, bật `isMinifyEnabled = true` cho `release` (như ví dụ trên), Sync.',
            '**Build → Generate Signed App Bundle / APK** → chọn **Android App Bundle** → **Create new…** để tạo keystore (đặt ngoài thư mục project, ví dụ `E:\\Android\\keys\\chitieu.jks`), ghi nhớ mật khẩu. Chọn biến thể **release** → Create.',
            'Thêm `*.jks` và `*.keystore` vào `.gitignore` của project. Kiểm `git status` không thấy file khóa.',
            'Chạy thử bản release lên điện thoại: chọn **Build Variants → release** (cần khai báo `signingConfig`) hoặc tạo APK ký sẵn rồi cài. Đảm bảo app không crash (R8 không làm hỏng gì).',
          ],
          hints: [
            'Quên mật khẩu keystore là không lấy lại được: ghi vào trình quản lý mật khẩu.',
            'Bản release crash mà debug không: xem Logcat, thường do R8 xóa lớp dùng reflection; thêm luật `-keep` vào proguard-rules.pro.',
          ],
        },
      ],
      quiz: [
        { q: '`versionCode` khác `versionName` thế nào?', options: ['versionCode là số nguyên Play Store dùng để so bản; versionName là chuỗi hiển thị', 'Giống nhau', 'versionName phải tăng, versionCode thì không', 'versionCode là tên package'], answer: 0, explain: 'Bản mới phải có versionCode lớn hơn.' },
        { q: 'R8 (isMinifyEnabled) làm gì?', options: ['Thu gọn, đổi tên và bỏ code thừa ở bản release', 'Chạy test', 'Ký app', 'Tạo icon'], answer: 0, explain: 'App nhẹ hơn, khó dịch ngược hơn.' },
        { q: 'Mất keystore (không dùng Play App Signing) thì sao?', options: ['Không thể cập nhật app đó trên Play Store nữa', 'Tạo khóa mới là xong', 'Google gửi lại', 'Không ảnh hưởng'], answer: 0, explain: 'Bản cập nhật phải ký cùng khóa.' },
      ],
    },

    // ---------------------------------------------------------------- 17.4
    {
      id: 'c17-l04',
      title: 'Ôn phỏng vấn intern/fresher Android',
      minutes: 60,
      prereq: ['c17-l02'],
      concepts: ['interview', 'debounce', 'flat-map-latest', 'memory-leak', 'anr'],
      goals: [
        'Trả lời gọn, đúng các câu lý thuyết hay gặp (vòng đời, ViewModel, coroutine, Compose, Room, Hilt)',
        'Làm được hai dạng bài code thường gặp: tìm kiếm có debounce và sửa rò rỉ bộ nhớ',
        'Kể về project của mình theo cấu trúc rõ ràng',
      ],
      sections: [
        {
          type: 'text',
          md: '**Câu hỏi lý thuyết hay gặp (trả lời mẫu ngắn):**\n- *Vòng đời Activity? Xoay màn hình thì sao?* Liệt kê onCreate → onStart → onResume → onPause → onStop → onDestroy; xoay màn hình hủy và tạo lại Activity, giữ state bằng ViewModel / rememberSaveable / SavedStateHandle.\n- *ViewModel sống qua gì, không sống qua gì?* Sống qua thay đổi cấu hình; không sống qua process death (dùng SavedStateHandle), bị dọn khi màn hình kết thúc (onCleared).\n- *launch khác async?* launch trả Job, không có kết quả; async trả Deferred, lấy bằng await. *Dispatchers?* Main cho UI, IO cho đĩa/mạng, Default cho tính toán nặng.\n- *StateFlow khác SharedFlow?* StateFlow luôn có giá trị hiện tại, bỏ giá trị trùng, hợp cho state; SharedFlow không cần giá trị đầu, hợp cho sự kiện một lần.\n- *Recomposition là gì? Làm sao tránh vẽ lại thừa?* Gọi lại composable khi state nó đọc đổi; dùng tham số ổn định, `remember`, `key` trong LazyColumn, đọc state càng sâu càng tốt.\n- *ANR là gì?* Luồng UI bị chặn khoảng 5 giây (đọc đĩa, gọi mạng trên Main) thì hệ thống báo "không phản hồi". Đưa việc nặng sang Dispatchers.IO.\n- *Rò rỉ bộ nhớ hay gặp?* Giữ Activity/Context/View trong đối tượng sống lâu (singleton, ViewModel, companion object), listener không gỡ. Dùng `applicationContext` cho thứ sống lâu; phát hiện bằng LeakCanary.\n- *Vì sao dùng Hilt?* Tách việc tạo đối tượng, dễ test, quản lý scope; lỗi thiếu phụ thuộc bị báo lúc build.\n- *Room so với SQLite thuần?* Kiểm câu SQL lúc build, trả Flow, ít code lặp, có migration.',
        },
        {
          type: 'text',
          md: '**Kể về project (khoảng 2 phút) theo khuôn:** Vấn đề → Giải pháp → Kiến trúc → Khó khăn và cách xử lý → Kết quả.\n> "App ghi chi tiêu offline-first. Compose + ViewModel + StateFlow theo UDF, Room làm nguồn sự thật, Retrofit đồng bộ, Hilt cho DI, có unit test ViewModel và DAO. Khó nhất là migration khi thêm cột danh mục: tui viết Migration 1→2 và test bằng dữ liệu bản cũ…"\n\nChuẩn bị sẵn câu trả lời cho: "nếu làm lại bạn sẽ đổi gì?" và "phần nào bạn tự hào nhất?". Nhà tuyển dụng intern quý sự **trung thực**: không biết thì nói không biết, kèm cách bạn sẽ tìm hiểu.\n\nLuyện nói thật: vào **Phòng phỏng vấn** của Trạm học, chọn chủ đề Android hoặc "Dự án của bạn".',
        },
        {
          type: 'example',
          code: '// Bài code hay gặp: ô tìm kiếm gọi API, không gọi theo từng phím gõ\nclass TimViewModel(private val api: suspend (String) -> List<String>) : ViewModel() {\n    private val tuKhoa = MutableStateFlow("")\n\n    @OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)\n    val ketQua: StateFlow<List<String>> = tuKhoa\n        .debounce(300)                 // chờ người dùng ngừng gõ 300ms\n        .map { it.trim() }\n        .distinctUntilChanged()        // cùng từ khóa thì không gọi lại\n        .flatMapLatest { q ->          // từ khóa mới thì hủy lần gọi cũ\n            if (q.length < 2) flowOf(emptyList()) else flow { emit(api(q)) }\n        }\n        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())\n\n    fun go(s: String) { tuKhoa.value = s }\n}',
        },
      ],
      exercises: [
        {
          id: 'c17-l04-e1',
          kind: 'android',
          level: 3,
          title: 'Bài phỏng vấn: tìm kiếm có debounce',
          prompt: 'Viết `TimViewModel(private val api: suspend (String) -> List<String>) : ViewModel()`:\n- `fun go(s: String)` cập nhật từ khóa\n- `ketQua: StateFlow<List<String>>`: chờ người dùng **ngừng gõ 300 ms** (`debounce`), `trim()`, bỏ qua từ khóa trùng lần trước (`distinctUntilChanged`), từ khóa dưới 2 ký tự thì danh sách rỗng (không gọi API), ngược lại gọi `api(q)`; từ khóa mới thì **hủy** lần gọi cũ (`flatMapLatest`). Dùng `stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())`.\n- `soLanGoiApi: Int` đếm số lần thực sự gọi `api`.',
          files: [{
            path: 'TimViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.ExperimentalCoroutinesApi\nimport kotlinx.coroutines.FlowPreview\nimport kotlinx.coroutines.flow.*\n\nclass TimViewModel(private val api: suspend (String) -> List<String>) : ViewModel() {\n    private val tuKhoa = MutableStateFlow("")\n    var soLanGoiApi = 0\n        private set\n\n    val ketQua: StateFlow<List<String>> = MutableStateFlow(emptyList())\n\n    fun go(s: String) { tuKhoa.value = s }\n}\n',
            solution: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.ExperimentalCoroutinesApi\nimport kotlinx.coroutines.FlowPreview\nimport kotlinx.coroutines.flow.*\n\nclass TimViewModel(private val api: suspend (String) -> List<String>) : ViewModel() {\n    private val tuKhoa = MutableStateFlow("")\n    var soLanGoiApi = 0\n        private set\n\n    @OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)\n    val ketQua: StateFlow<List<String>> = tuKhoa\n        .debounce(300)\n        .map { it.trim() }\n        .distinctUntilChanged()\n        .flatMapLatest { q ->\n            if (q.length < 2) flowOf(emptyList())\n            else flow { soLanGoiApi++; emit(api(q)) }\n        }\n        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())\n\n    fun go(s: String) { tuKhoa.value = s }\n}\n',
          }],
          testCode: PKG + `import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.*
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class BaiTest {
  private val d = StandardTestDispatcher()
  @Before fun moMain() = Dispatchers.setMain(d)
  @After fun dongMain() = Dispatchers.resetMain()
  private val kho = listOf("kotlin", "kotlin flow", "compose", "coroutines")
  private val api: suspend (String) -> List<String> = { q -> delay(100); kho.filter { it.contains(q) } }

  @Test fun \`gõ nhanh nhiều phím chỉ gọi API một lần\`() {
    val vm = TimViewModel(api)
    for (s in listOf("k", "ko", "kot", "kotl", "kotli", "kotlin")) { vm.go(s); d.scheduler.advanceTimeBy(50) }
    d.scheduler.advanceUntilIdle()
    assertEquals(1, vm.soLanGoiApi)
    assertEquals(listOf("kotlin", "kotlin flow"), vm.ketQua.value)
  }

  @Test fun \`dưới 2 ký tự không gọi API\`() {
    val vm = TimViewModel(api)
    vm.go(" c "); d.scheduler.advanceUntilIdle()
    assertEquals(0, vm.soLanGoiApi)
    assertEquals(emptyList<String>(), vm.ketQua.value)
  }

  @Test fun \`cùng từ khóa sau khi trim thì không gọi lại\`() {
    val vm = TimViewModel(api)
    vm.go("co"); d.scheduler.advanceUntilIdle()
    vm.go("co "); d.scheduler.advanceUntilIdle()
    assertEquals(1, vm.soLanGoiApi)
    assertEquals(listOf("compose", "coroutines"), vm.ketQua.value)
  }
}
`,
          hints: [
            'Chuỗi toán tử: `tuKhoa.debounce(300).map { it.trim() }.distinctUntilChanged().flatMapLatest { … }.stateIn(…)`.',
            'Trong `flatMapLatest`: `if (q.length < 2) flowOf(emptyList()) else flow { soLanGoiApi++; emit(api(q)) }`.',
            'Cần `@OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)` trên thuộc tính `ketQua` vì debounce và flatMapLatest còn đánh dấu thử nghiệm.',
          ],
        },
        {
          id: 'c17-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Bài phỏng vấn: sửa rò rỉ bộ nhớ',
          prompt: '`BoNhoAnh` là singleton (object) cache ảnh, sống suốt đời app. Code hiện tại lưu **Context của Activity** vào nó: khi Activity bị hủy, nó vẫn bị giữ lại → rò rỉ bộ nhớ (LeakCanary sẽ báo).\n\nSửa `object BoNhoAnh` sao cho `khoiTao(context: Context)` chỉ lưu `context.applicationContext`, và viết `fun thuMucCache(): File` trả về `File(ctx.cacheDir, "anh")` (tạo thư mục nếu chưa có). Gọi `thuMucCache()` trước khi `khoiTao` thì ném `IllegalStateException("Chưa khởi tạo BoNhoAnh")`.',
          files: [{
            path: 'BoNhoAnh.kt',
            starter: PKG + 'import android.content.Context\nimport java.io.File\n\nobject BoNhoAnh {\n    var ctx: Context? = null\n        private set\n\n    fun khoiTao(context: Context) {\n        ctx = context          // rò rỉ: giữ Activity sau khi nó bị hủy\n    }\n\n    fun thuMucCache(): File = TODO()\n}\n',
            solution: PKG + 'import android.content.Context\nimport java.io.File\n\nobject BoNhoAnh {\n    var ctx: Context? = null\n        private set\n\n    fun khoiTao(context: Context) {\n        ctx = context.applicationContext\n    }\n\n    fun thuMucCache(): File {\n        val c = ctx ?: throw IllegalStateException("Chưa khởi tạo BoNhoAnh")\n        return File(c.cacheDir, "anh").apply { mkdirs() }\n    }\n}\n',
          }],
          testCode: PKG + `import android.app.Application
import androidx.activity.ComponentActivity
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Test fun \`chưa khởi tạo thì báo lỗi rõ ràng\`() {
    val f = BoNhoAnh::class.java.getDeclaredField("ctx"); f.isAccessible = true; f.set(BoNhoAnh, null)
    val e = assertThrows(IllegalStateException::class.java) { BoNhoAnh.thuMucCache() }
    assertEquals("Chưa khởi tạo BoNhoAnh", e.message)
  }

  @Test fun \`truyền Activity vào nhưng chỉ giữ Application\`() {
    val a = Robolectric.buildActivity(ComponentActivity::class.java).setup().get()
    BoNhoAnh.khoiTao(a)
    assertTrue("Phải giữ applicationContext, không giữ Activity", BoNhoAnh.ctx is Application)
    assertNotSame(a, BoNhoAnh.ctx)
  }

  @Test fun \`thư mục cache được tạo\`() {
    val a = Robolectric.buildActivity(ComponentActivity::class.java).setup().get()
    BoNhoAnh.khoiTao(a)
    val f = BoNhoAnh.thuMucCache()
    assertTrue(f.isDirectory)
    assertEquals("anh", f.name)
  }
}
`,
          hints: [
            'Chỉ cần đổi một dòng: `ctx = context.applicationContext`.',
            '`val c = ctx ?: throw IllegalStateException("Chưa khởi tạo BoNhoAnh")`.',
            '`File(c.cacheDir, "anh").apply { mkdirs() }` tạo thư mục nếu chưa có rồi trả về chính File đó.',
          ],
        },
      ],
      quiz: [
        { q: 'Câu trả lời tốt cho "xoay màn hình thì dữ liệu mất, sửa sao?"', options: ['Đưa state vào ViewModel; state nhỏ cần sống qua process death thì dùng SavedStateHandle/rememberSaveable', 'Khóa xoay màn hình', 'Lưu vào biến toàn cục', 'Dùng Thread.sleep'], answer: 0, explain: 'Khóa xoay chỉ che lỗi, không sửa được process death.' },
        { q: 'ANR thường do đâu?', options: ['Chặn luồng UI quá lâu (mạng, đĩa, tính toán nặng trên Main)', 'Hết RAM', 'Thiếu quyền', 'Sai theme'], answer: 0, explain: 'Đưa việc nặng sang Dispatchers.IO/Default.' },
        { q: '`flatMapLatest` khác `flatMapConcat` ở điểm nào khi tìm kiếm?', options: ['Từ khóa mới thì hủy lần gọi cũ, không xử lý kết quả lỗi thời', 'Chạy nhanh hơn vì song song', 'Không khác', 'Giữ mọi kết quả'], answer: 0, explain: 'Tránh kết quả cũ về sau đè lên kết quả mới.' },
        { q: 'Giữ Context nào trong singleton là an toàn?', options: ['applicationContext', 'Activity', 'View.context', 'Fragment.requireContext()'], answer: 0, explain: 'Application sống bằng đời app nên không rò rỉ.' },
      ],
    },
  ],
};
