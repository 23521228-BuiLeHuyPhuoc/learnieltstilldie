/* Xưởng Kotlin · Chương 11: ViewModel và kiến trúc UDF.
   Quy ước: xem đầu file c09.js. Test coroutine dùng MainDispatcherRule (đặt Dispatchers.Main thành dispatcher test). */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const MAIN_RULE = `
@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule(val d: TestDispatcher = UnconfinedTestDispatcher()) : TestWatcher() {
  override fun starting(description: Description) = Dispatchers.setMain(d)
  override fun finished(description: Description) = Dispatchers.resetMain()
}
`;
const CO_IMPORTS = `import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.*
import org.junit.rules.TestWatcher
import org.junit.runner.Description
`;

module.exports = {
  id: 'c11',
  part: 'android',
  no: 11,
  title: 'ViewModel và kiến trúc UDF',
  summary: 'Đưa state và logic ra khỏi giao diện: ViewModel sống qua xoay màn hình, StateFlow làm nguồn state duy nhất, luồng dữ liệu một chiều (sự kiện đi lên, state đi xuống), và SavedStateHandle để không mất dữ liệu khi hệ thống giết app.',
  lessons: [
    // ---------------------------------------------------------------- 11.1
    {
      id: 'c11-l01',
      title: 'ViewModel và vòng đời',
      minutes: 35,
      prereq: ['c10-l03'],
      concepts: ['viewmodel', 'viewmodel-scope', 'configuration-change', 'on-cleared'],
      goals: [
        'Biết vì sao cần ViewModel: giữ dữ liệu qua xoay màn hình',
        'Lấy ViewModel trong Activity (by viewModels()) và trong Compose (viewModel())',
        'Chạy coroutine trong viewModelScope, tự hủy khi ViewModel bị dọn',
      ],
      sections: [
        {
          type: 'text',
          md: 'Chương 9 bạn đã thấy: xoay màn hình là Activity bị hủy và tạo lại, nên biến trong Activity mất hết. **ViewModel** là đối tượng sống **lâu hơn** Activity: khi xoay màn hình, Activity mới nhận lại đúng ViewModel cũ. ViewModel chỉ bị dọn khi màn hình thật sự kết thúc (bấm Back thoát, hoặc `finish()`), lúc đó hàm `onCleared()` được gọi.\n\nViewModel giữ **state màn hình** và **logic xử lý**; giao diện (Activity/Compose) chỉ hiển thị và gửi sự kiện. Đây là cách Google khuyên dùng cho mọi app.\n\n**Quy tắc vàng:** ViewModel không được giữ tham chiếu tới Activity, View hay Context của Activity. ViewModel sống lâu hơn Activity, giữ Activity cũ là rò rỉ bộ nhớ.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: '// State "sống ngoài component" thường đặt trong store\n// (Redux/Zustand) hoặc custom hook dùng chung\nconst useCounter = create(set => ({\n  count: 0,\n  inc: () => set(s => ({ count: s.count + 1 })),\n}));',
          kt: 'class DemViewModel : ViewModel() {\n    var dem by mutableIntStateOf(0)\n        private set\n    fun tang() { dem++ }\n}\n\n// Activity:   val vm: DemViewModel by viewModels()\n// Compose:    val vm: DemViewModel = viewModel()',
        },
        {
          type: 'text',
          md: '**viewModelScope** là CoroutineScope gắn với ViewModel (Phần 1, chương 6): coroutine chạy trong đó tự bị **hủy** khi ViewModel bị dọn. Nhờ vậy gọi mạng, đọc database, chạy đồng hồ… không bị chạy tiếp vô ích sau khi người dùng rời màn hình. `viewModelScope` mặc định chạy trên `Dispatchers.Main` (luồng giao diện).\n\nTrong unit test không có luồng Main thật, nên test đặt `Dispatchers.setMain(dispatcher test)`. Các bài dưới đây đã làm sẵn việc này bằng `MainDispatcherRule` trong code test.',
        },
        {
          type: 'example',
          code: 'class DongHoViewModel : ViewModel() {\n    var giay by mutableIntStateOf(0)\n        private set\n    private var job: Job? = null\n\n    fun batDau() {\n        if (job?.isActive == true) return          // đang chạy thì thôi\n        job = viewModelScope.launch {\n            while (true) { delay(1000); giay++ }   // tự dừng khi ViewModel bị dọn\n        }\n    }\n    fun dung() { job?.cancel() }\n\n    override fun onCleared() {\n        Log.d("DongHo", "ViewModel bị dọn, đồng hồ dừng")\n    }\n}',
        },
      ],
      exercises: [
        {
          id: 'c11-l01-e1',
          kind: 'android',
          level: 1,
          title: 'ViewModel giữ số bài qua xoay màn hình',
          prompt: 'Viết `DemBaiViewModel : ViewModel()` có:\n- `soBai: Int` đọc được từ ngoài, chỉ đổi bên trong (dùng `mutableIntStateOf` + `private set`)\n- `fun hocXong()` tăng `soBai` thêm 1.\n\nTrong `HocActivity` (đã có sẵn khung), khai báo `val vm: DemBaiViewModel by viewModels()`. Test sẽ xoay màn hình và kiểm tra số bài không mất.',
          files: [
            {
              path: 'DemBaiViewModel.kt',
              starter: PKG + 'import androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.setValue\nimport androidx.lifecycle.ViewModel\n\nclass DemBaiViewModel : ViewModel() {\n    // soBai và hocXong()\n}\n',
              solution: PKG + 'import androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.setValue\nimport androidx.lifecycle.ViewModel\n\nclass DemBaiViewModel : ViewModel() {\n    var soBai by mutableIntStateOf(0)\n        private set\n\n    fun hocXong() { soBai++ }\n}\n',
            },
            {
              path: 'HocActivity.kt',
              starter: PKG + 'import androidx.activity.ComponentActivity\nimport androidx.activity.viewModels\n\nclass HocActivity : ComponentActivity() {\n    // khai báo vm bằng by viewModels()\n}\n',
              solution: PKG + 'import androidx.activity.ComponentActivity\nimport androidx.activity.viewModels\n\nclass HocActivity : ComponentActivity() {\n    val vm: DemBaiViewModel by viewModels()\n}\n',
            },
          ],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Test fun \`hocXong tăng số bài\`() {
    val vm = DemBaiViewModel()
    vm.hocXong(); vm.hocXong()
    assertEquals(2, vm.soBai)
  }

  @Test fun \`xoay màn hình, Activity mới nhưng ViewModel cũ, số bài giữ nguyên\`() {
    val c = Robolectric.buildActivity(HocActivity::class.java).setup()
    val truoc = c.get()
    truoc.vm.hocXong(); truoc.vm.hocXong(); truoc.vm.hocXong()
    c.recreate()
    assertNotSame("Activity phải là đối tượng mới", truoc, c.get())
    assertEquals(3, c.get().vm.soBai)
  }
}
`,
          hints: [
            '`var soBai by mutableIntStateOf(0)` rồi dòng dưới `private set`.',
            '`fun hocXong() { soBai++ }`.',
            'Trong Activity: `val vm: DemBaiViewModel by viewModels()`, import `androidx.activity.viewModels` đã có sẵn.',
          ],
        },
        {
          id: 'c11-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Đồng hồ tập trung chạy trong viewModelScope',
          prompt: 'Viết `DongHoViewModel : ViewModel()`:\n- `giay: Int` (đọc từ ngoài, ban đầu 0)\n- `batDau()`: chạy coroutine trong `viewModelScope`, mỗi 1000 ms tăng `giay` thêm 1. Gọi `batDau()` khi đang chạy thì **không** tạo thêm đồng hồ thứ hai.\n- `dung()`: dừng đồng hồ (giữ nguyên số giây).\n\nTest điều khiển thời gian ảo nên không phải chờ thật. Khi ViewModel bị dọn (`ViewModelStore.clear()`), đồng hồ phải tự dừng.',
          files: [{
            path: 'DongHoViewModel.kt',
            starter: PKG + 'import androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.setValue\nimport androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.Job\nimport kotlinx.coroutines.delay\nimport kotlinx.coroutines.launch\n\nclass DongHoViewModel : ViewModel() {\n    var giay by mutableIntStateOf(0)\n        private set\n\n    fun batDau() {\n    }\n\n    fun dung() {\n    }\n}\n',
            solution: PKG + 'import androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.setValue\nimport androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.Job\nimport kotlinx.coroutines.delay\nimport kotlinx.coroutines.launch\n\nclass DongHoViewModel : ViewModel() {\n    var giay by mutableIntStateOf(0)\n        private set\n    private var job: Job? = null\n\n    fun batDau() {\n        if (job?.isActive == true) return\n        job = viewModelScope.launch {\n            while (true) {\n                delay(1000)\n                giay++\n            }\n        }\n    }\n\n    fun dung() {\n        job?.cancel()\n        job = null\n    }\n}\n',
          }],
          testCode: PKG + CO_IMPORTS + `import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.ViewModelStore
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
` + MAIN_RULE + `
@OptIn(ExperimentalCoroutinesApi::class)
class BaiTest {
  private val d = StandardTestDispatcher()
  @get:Rule val main = MainDispatcherRule(d)

  @Test fun \`chạy 3 giây ảo thì được 3\`() {
    val vm = DongHoViewModel()
    vm.batDau()
    d.scheduler.advanceTimeBy(3001)
    assertEquals(3, vm.giay)
  }

  @Test fun \`bấm bắt đầu hai lần không chạy gấp đôi\`() {
    val vm = DongHoViewModel()
    vm.batDau(); vm.batDau()
    d.scheduler.advanceTimeBy(2001)
    assertEquals(2, vm.giay)
  }

  @Test fun \`dừng thì giữ nguyên số giây\`() {
    val vm = DongHoViewModel()
    vm.batDau()
    d.scheduler.advanceTimeBy(2001)
    vm.dung()
    d.scheduler.advanceTimeBy(5000)
    assertEquals(2, vm.giay)
  }

  @Test fun \`ViewModel bị dọn thì đồng hồ tự dừng\`() {
    val store = ViewModelStore()
    val vm = ViewModelProvider(store, ViewModelProvider.NewInstanceFactory())[DongHoViewModel::class.java]
    vm.batDau()
    d.scheduler.advanceTimeBy(1001)
    store.clear()
    d.scheduler.advanceTimeBy(5000)
    assertEquals(1, vm.giay)
  }
}
`,
          hints: [
            'Giữ `private var job: Job? = null`. Trong `batDau()`: `if (job?.isActive == true) return`, rồi `job = viewModelScope.launch { while (true) { delay(1000); giay++ } }`.',
            '`dung()`: `job?.cancel()`.',
            'Không cần tự viết `onCleared()`: coroutine trong viewModelScope tự hủy khi ViewModel bị dọn.',
          ],
        },
      ],
      quiz: [
        { q: 'Xoay màn hình thì ViewModel thế nào?', options: ['Vẫn là đối tượng cũ, Activity mới nhận lại nó', 'Bị tạo mới', 'Bị dọn và onCleared được gọi', 'Bị đóng băng'], answer: 0, explain: 'ViewModel chỉ bị dọn khi màn hình thật sự kết thúc.' },
        { q: 'Vì sao ViewModel không được giữ tham chiếu tới Activity?', options: ['ViewModel sống lâu hơn Activity nên giữ Activity cũ gây rò rỉ bộ nhớ', 'Vì Activity không phải đối tượng', 'Vì sẽ lỗi biên dịch', 'Vì Activity chạy luồng khác'], answer: 0, explain: 'Activity cũ đã bị hủy nhưng không được giải phóng.' },
        { q: 'Coroutine chạy trong viewModelScope bị hủy khi nào?', options: ['Khi ViewModel bị dọn (onCleared)', 'Khi xoay màn hình', 'Khi app vào nền', 'Không bao giờ'], answer: 0, explain: 'Gắn với vòng đời ViewModel, không phải Activity.' },
      ],
    },

    // ---------------------------------------------------------------- 11.2
    {
      id: 'c11-l02',
      title: 'StateFlow trong ViewModel và collectAsStateWithLifecycle',
      minutes: 40,
      prereq: ['c11-l01'],
      concepts: ['stateflow', 'ui-state', 'collect-as-state-with-lifecycle', 'immutable-state'],
      goals: [
        'Gom state màn hình thành một data class UiState bất biến',
        'Lộ StateFlow chỉ đọc, sửa bằng MutableStateFlow.update { … }',
        'Thu state trong Compose bằng collectAsStateWithLifecycle',
      ],
      sections: [
        {
          type: 'text',
          md: 'Bài trước ViewModel dùng `mutableIntStateOf` của Compose: chạy được nhưng gắn ViewModel với Compose. Cách phổ biến hơn trong dự án thật là **StateFlow** (Phần 1, chương 7): một Flow luôn có giá trị hiện tại.\n\nMẫu chuẩn:\n```kotlin\ndata class ChiTieuUiState(val ds: List<KhoanChi> = emptyList(), val loi: String? = null) {\n    val tong: Long get() = ds.sumOf { it.soTien }\n}\n\nclass ChiTieuViewModel : ViewModel() {\n    private val _uiState = MutableStateFlow(ChiTieuUiState())   // chỉ ViewModel sửa\n    val uiState: StateFlow<ChiTieuUiState> = _uiState.asStateFlow()  // bên ngoài chỉ đọc\n\n    fun xoa(id: Long) = _uiState.update { it.copy(ds = it.ds.filterNot { k -> k.id == id }) }\n}\n```\n- **Một** data class chứa mọi thứ màn hình cần, giống `state` của một reducer.\n- Bất biến: muốn đổi thì `copy(…)` ra bản mới (như `{...state, x}` trong JS).\n- `update { }` đổi an toàn kể cả khi nhiều coroutine cùng sửa.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: 'const state = useSelector(s => s.expense);\nreturn <Text>Tổng: {state.total}</Text>;',
          kt: '@Composable\nfun ManHinhChiTieu(vm: ChiTieuViewModel = viewModel()) {\n    val state by vm.uiState.collectAsStateWithLifecycle()\n    Text("Tổng: ${state.tong}")\n}',
        },
        {
          type: 'tip',
          md: '`collectAsStateWithLifecycle()` (thư viện lifecycle-runtime-compose) chỉ thu Flow khi màn hình đang hiện (từ STARTED trở lên), app vào nền thì ngừng. Tiết kiệm pin hơn `collectAsState()`. Đây là cách Google khuyến nghị cho Android.',
        },
      ],
      exercises: [
        {
          id: 'c11-l02-e1',
          kind: 'android',
          level: 2,
          title: 'ViewModel chi tiêu với UiState',
          prompt: 'Hoàn thiện `ChiTieuViewModel` (UiState và `KhoanChi` cho sẵn):\n- `uiState: StateFlow<ChiTieuUiState>` chỉ đọc, ban đầu rỗng.\n- `them(ten: String, soTien: Long)`:\n  - `ten` rỗng hoặc toàn khoảng trắng: đặt `loi = "Nhập tên khoản chi"` và **không** thêm.\n  - `soTien <= 0`: đặt `loi = "Số tiền phải lớn hơn 0"` và không thêm.\n  - hợp lệ: thêm `KhoanChi(id = <id kế tiếp, bắt đầu từ 1>, ten = ten.trim(), soTien = soTien)` vào **cuối** danh sách và xóa lỗi (`loi = null`).\n- `xoa(id: Long)`: bỏ khoản có id đó.',
          files: [{
            path: 'ChiTieuViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.flow.update\n\nclass ChiTieuViewModel : ViewModel() {\n    // _uiState, uiState, them, xoa\n}\n',
            solution: PKG + 'import androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.flow.update\n\nclass ChiTieuViewModel : ViewModel() {\n    private val _uiState = MutableStateFlow(ChiTieuUiState())\n    val uiState: StateFlow<ChiTieuUiState> = _uiState.asStateFlow()\n    private var idKeTiep = 1L\n\n    fun them(ten: String, soTien: Long) {\n        val loi = when {\n            ten.isBlank() -> "Nhập tên khoản chi"\n            soTien <= 0 -> "Số tiền phải lớn hơn 0"\n            else -> null\n        }\n        if (loi != null) {\n            _uiState.update { it.copy(loi = loi) }\n            return\n        }\n        val moi = KhoanChi(idKeTiep++, ten.trim(), soTien)\n        _uiState.update { it.copy(ds = it.ds + moi, loi = null) }\n    }\n\n    fun xoa(id: Long) {\n        _uiState.update { s -> s.copy(ds = s.ds.filterNot { it.id == id }) }\n    }\n}\n',
          }],
          support: [{ path: 'ChiTieuUiState.kt', code: PKG + 'data class KhoanChi(val id: Long, val ten: String, val soTien: Long)\n\ndata class ChiTieuUiState(val ds: List<KhoanChi> = emptyList(), val loi: String? = null) {\n    val tong: Long get() = ds.sumOf { it.soTien }\n}\n' }],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  @Test fun \`ban đầu rỗng, tổng 0\`() {
    val s = ChiTieuViewModel().uiState.value
    assertTrue(s.ds.isEmpty()); assertEquals(0L, s.tong); assertNull(s.loi)
  }

  @Test fun \`thêm hợp lệ, id tăng dần, thêm vào cuối, tên đã trim\`() {
    val vm = ChiTieuViewModel()
    vm.them(" Cà phê ", 25000)
    vm.them("Bún bò", 40000)
    assertEquals(listOf(KhoanChi(1, "Cà phê", 25000), KhoanChi(2, "Bún bò", 40000)), vm.uiState.value.ds)
    assertEquals(65000L, vm.uiState.value.tong)
  }

  @Test fun \`dữ liệu sai thì báo lỗi và không thêm\`() {
    val vm = ChiTieuViewModel()
    vm.them("   ", 10000)
    assertEquals("Nhập tên khoản chi", vm.uiState.value.loi)
    vm.them("Trà sữa", 0)
    assertEquals("Số tiền phải lớn hơn 0", vm.uiState.value.loi)
    assertTrue(vm.uiState.value.ds.isEmpty())
  }

  @Test fun \`thêm đúng sau khi sai thì xóa lỗi\`() {
    val vm = ChiTieuViewModel()
    vm.them("", 1000)
    vm.them("Nước", 10000)
    assertNull(vm.uiState.value.loi)
  }

  @Test fun \`xóa theo id\`() {
    val vm = ChiTieuViewModel()
    vm.them("A", 1000); vm.them("B", 2000); vm.them("C", 3000)
    vm.xoa(2)
    assertEquals(listOf("A", "C"), vm.uiState.value.ds.map { it.ten })
  }
}
`,
          hints: [
            '`private val _uiState = MutableStateFlow(ChiTieuUiState())` và `val uiState: StateFlow<ChiTieuUiState> = _uiState.asStateFlow()`; giữ thêm `private var idKeTiep = 1L`.',
            'Kiểm lỗi bằng `when { ten.isBlank() -> "…"; soTien <= 0 -> "…"; else -> null }`, có lỗi thì `_uiState.update { it.copy(loi = loi) }` rồi `return`.',
            'Thêm vào cuối: `it.copy(ds = it.ds + moi, loi = null)`; xóa: `s.copy(ds = s.ds.filterNot { it.id == id })`.',
          ],
        },
        {
          id: 'c11-l02-e2',
          kind: 'android',
          level: 2,
          title: 'Màn hình thu state từ ViewModel',
          prompt: 'Viết `ManHinhChiTieu(vm: ChiTieuViewModel)` (ViewModel cho sẵn, giống bài trước):\n- thu state bằng `collectAsStateWithLifecycle()`\n- dòng `"Tổng: <tong>"`, ví dụ `"Tổng: 65000"`\n- nếu `loi != null` thì hiện dòng lỗi\n- mỗi khoản một dòng `"<ten> - <soTien>"` kèm nút `"Xóa"` (`Modifier.testTag("xoa-<id>")`) gọi `vm.xoa(id)`.',
          files: [{
            path: 'ManHinhChiTieu.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.material3.TextButton\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.lifecycle.compose.collectAsStateWithLifecycle\n\n@Composable\nfun ManHinhChiTieu(vm: ChiTieuViewModel) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.material3.TextButton\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.lifecycle.compose.collectAsStateWithLifecycle\n\n@Composable\nfun ManHinhChiTieu(vm: ChiTieuViewModel) {\n    val state by vm.uiState.collectAsStateWithLifecycle()\n    Column {\n        Text("Tổng: ${state.tong}")\n        state.loi?.let { Text(it, color = MaterialTheme.colorScheme.error) }\n        state.ds.forEach { k ->\n            Row {\n                Text("${k.ten} - ${k.soTien}")\n                TextButton(onClick = { vm.xoa(k.id) }, modifier = Modifier.testTag("xoa-${k.id}")) { Text("Xóa") }\n            }\n        }\n    }\n}\n',
          }],
          support: [
            { path: 'ChiTieuUiState.kt', code: PKG + 'data class KhoanChi(val id: Long, val ten: String, val soTien: Long)\n\ndata class ChiTieuUiState(val ds: List<KhoanChi> = emptyList(), val loi: String? = null) {\n    val tong: Long get() = ds.sumOf { it.soTien }\n}\n' },
            { path: 'ChiTieuViewModel.kt', code: PKG + 'import androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.flow.update\n\nclass ChiTieuViewModel : ViewModel() {\n    private val _uiState = MutableStateFlow(ChiTieuUiState())\n    val uiState: StateFlow<ChiTieuUiState> = _uiState.asStateFlow()\n    private var idKeTiep = 1L\n\n    fun them(ten: String, soTien: Long) {\n        val loi = when {\n            ten.isBlank() -> "Nhập tên khoản chi"\n            soTien <= 0 -> "Số tiền phải lớn hơn 0"\n            else -> null\n        }\n        if (loi != null) { _uiState.update { it.copy(loi = loi) }; return }\n        val moi = KhoanChi(idKeTiep++, ten.trim(), soTien)\n        _uiState.update { it.copy(ds = it.ds + moi, loi = null) }\n    }\n\n    fun xoa(id: Long) { _uiState.update { s -> s.copy(ds = s.ds.filterNot { it.id == id }) } }\n}\n' },
          ],
          testCode: PKG + `import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`ViewModel đổi thì giao diện tự cập nhật\`() {
    val vm = ChiTieuViewModel()
    compose.setContent { ManHinhChiTieu(vm) }
    compose.onNodeWithText("Tổng: 0").assertIsDisplayed()
    compose.runOnIdle { vm.them("Cà phê", 25000); vm.them("Bánh", 15000) }
    compose.onNodeWithText("Tổng: 40000").assertIsDisplayed()
    compose.onNodeWithText("Cà phê - 25000").assertIsDisplayed()
  }

  @Test fun \`hiện lỗi từ state\`() {
    val vm = ChiTieuViewModel()
    compose.setContent { ManHinhChiTieu(vm) }
    compose.runOnIdle { vm.them("", 1000) }
    compose.onNodeWithText("Nhập tên khoản chi").assertIsDisplayed()
  }

  @Test fun \`bấm Xóa gửi sự kiện lên ViewModel\`() {
    val vm = ChiTieuViewModel()
    vm.them("A", 1000); vm.them("B", 2000)
    compose.setContent { ManHinhChiTieu(vm) }
    compose.onNodeWithTag("xoa-1").performClick()
    compose.onNodeWithText("A - 1000").assertDoesNotExist()
    compose.onNodeWithText("Tổng: 2000").assertIsDisplayed()
  }
}
`,
          hints: [
            '`val state by vm.uiState.collectAsStateWithLifecycle()`, import `getValue` đã có sẵn.',
            'Lỗi: `state.loi?.let { Text(it, color = MaterialTheme.colorScheme.error) }`.',
            'Mỗi dòng: `Row { Text("${k.ten} - ${k.soTien}"); TextButton(onClick = { vm.xoa(k.id) }, modifier = Modifier.testTag("xoa-${k.id}")) { Text("Xóa") } }`.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao lộ `StateFlow` (chỉ đọc) ra ngoài còn giữ `MutableStateFlow` private?', options: ['Chỉ ViewModel được sửa state, giao diện không sửa lén được', 'StateFlow nhanh hơn', 'MutableStateFlow không thu được trong Compose', 'Bắt buộc của Kotlin'], answer: 0, explain: 'Một nguồn sự thật, một chỗ sửa.' },
        { q: '`_uiState.update { it.copy(loi = null) }` làm gì?', options: ['Tạo state mới giống cũ nhưng loi = null, rồi phát ra', 'Sửa trực tiếp đối tượng cũ', 'Xóa toàn bộ state', 'Không làm gì vì data class bất biến'], answer: 0, explain: 'copy tạo bản mới; StateFlow phát bản mới cho người thu.' },
        { q: 'collectAsStateWithLifecycle khác collectAsState thế nào?', options: ['Tự ngừng thu khi màn hình không hiện (dưới STARTED), tiết kiệm pin', 'Nhanh hơn gấp đôi', 'Chỉ dùng cho LiveData', 'Không khác'], answer: 0, explain: 'Gắn với vòng đời của màn hình.' },
      ],
    },

    // ---------------------------------------------------------------- 11.3
    {
      id: 'c11-l03',
      title: 'Luồng dữ liệu một chiều (UDF): sự kiện đi lên, state đi xuống',
      minutes: 40,
      prereq: ['c11-l02'],
      concepts: ['udf', 'sealed-event', 'stateless-screen', 'reducer'],
      goals: [
        'Mô hình hóa thao tác người dùng thành sealed interface sự kiện',
        'Viết hàm onSuKien xử lý mọi sự kiện ở một chỗ, giống reducer',
        'Tách màn hình thành phần không state, dễ preview và dễ test',
      ],
      sections: [
        {
          type: 'text',
          md: '**UDF (Unidirectional Data Flow)**:\n1. ViewModel giữ **state** (StateFlow).\n2. Giao diện vẽ theo state, **không** tự giữ state nghiệp vụ.\n3. Người dùng thao tác → giao diện gửi **sự kiện** lên ViewModel.\n4. ViewModel xử lý → state mới → giao diện vẽ lại.\n\nVòng lặp chỉ đi một chiều, nên dễ đoán và dễ tìm lỗi: muốn biết vì sao màn hình sai, chỉ cần xem state; muốn biết state đổi vì sao, chỉ cần xem sự kiện. Bạn đã quen ý tưởng này qua Redux / `useReducer`.\n\nTrong Kotlin, sự kiện thường là **sealed interface** (Phần 1, chương 4): `when` buộc xử lý đủ mọi loại sự kiện, thiếu là lỗi biên dịch.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: 'type Action = { type: "flip" } | { type: "know" } | { type: "dontKnow" };\n\nfunction reducer(s: State, a: Action): State {\n  switch (a.type) {\n    case "flip": return { ...s, back: !s.back };\n    case "know": return next({ ...s, known: s.known + 1 });\n    case "dontKnow": return next(s);\n  }\n}',
          kt: 'sealed interface SuKienThe {\n    data object Lat : SuKienThe\n    data object Biet : SuKienThe\n    data object ChuaBiet : SuKienThe\n}\n\nfun onSuKien(e: SuKienThe) = _state.update { s ->\n    when (e) {\n        SuKienThe.Lat -> s.copy(matSau = !s.matSau)\n        SuKienThe.Biet -> s.tiep().copy(soBiet = s.soBiet + 1)\n        SuKienThe.ChuaBiet -> s.tiep()\n    }\n}',
        },
        {
          type: 'text',
          md: '**Tách màn hình thành 2 tầng:**\n- `ManHinhTheRoute(vm)`: lấy ViewModel, thu state, rồi gọi tầng dưới.\n- `ManHinhThe(state, onSuKien)`: **không state**, chỉ nhận dữ liệu và lambda. Preview và test chỉ cần truyền state mẫu, không cần ViewModel.\n\nĐây chính là state hoisting của chương 10, nâng thêm một bậc lên ViewModel.',
        },
      ],
      exercises: [
        {
          id: 'c11-l03-e1',
          kind: 'android',
          level: 2,
          title: 'ViewModel thẻ từ vựng theo sự kiện',
          prompt: 'Viết `TheTuViewModel(dsTu: List<Tu>) : ViewModel()` (`Tu`, `TheTuState`, `SuKienThe` cho sẵn):\n- `state: StateFlow<TheTuState>` ban đầu `TheTuState(viTri = 0, matSau = false, soBiet = 0, xong = dsTu.isEmpty())`\n- `onSuKien(e: SuKienThe)`:\n  - `Lat`: đảo `matSau`\n  - `Biet`: `soBiet + 1` rồi sang thẻ tiếp\n  - `ChuaBiet`: sang thẻ tiếp (không cộng)\n  - "sang thẻ tiếp" = `viTri + 1`, `matSau = false`; nếu đã qua thẻ cuối thì `xong = true` (giữ `viTri` ở thẻ cuối)\n  - đã `xong` thì bỏ qua mọi sự kiện\n  - `LamLai`: quay về state ban đầu.\n- `tuHienTai: Tu?` trả về từ ở `viTri` (null nếu danh sách rỗng).',
          files: [{
            path: 'TheTuViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.flow.update\n\nclass TheTuViewModel(private val dsTu: List<Tu>) : ViewModel() {\n    private val _state = MutableStateFlow(TheTuState(xong = dsTu.isEmpty()))\n    val state: StateFlow<TheTuState> = _state.asStateFlow()\n\n    val tuHienTai: Tu? get() = TODO()\n\n    fun onSuKien(e: SuKienThe) {\n        TODO()\n    }\n}\n',
            solution: PKG + 'import androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.flow.update\n\nclass TheTuViewModel(private val dsTu: List<Tu>) : ViewModel() {\n    private val batDau = TheTuState(xong = dsTu.isEmpty())\n    private val _state = MutableStateFlow(batDau)\n    val state: StateFlow<TheTuState> = _state.asStateFlow()\n\n    val tuHienTai: Tu? get() = dsTu.getOrNull(_state.value.viTri)\n\n    fun onSuKien(e: SuKienThe) {\n        if (e == SuKienThe.LamLai) { _state.value = batDau; return }\n        _state.update { s ->\n            if (s.xong) s\n            else when (e) {\n                SuKienThe.Lat -> s.copy(matSau = !s.matSau)\n                SuKienThe.Biet -> tiep(s.copy(soBiet = s.soBiet + 1))\n                SuKienThe.ChuaBiet -> tiep(s)\n                SuKienThe.LamLai -> batDau\n            }\n        }\n    }\n\n    private fun tiep(s: TheTuState): TheTuState =\n        if (s.viTri + 1 >= dsTu.size) s.copy(matSau = false, xong = true)\n        else s.copy(viTri = s.viTri + 1, matSau = false)\n}\n',
          }],
          support: [{ path: 'TheTuModel.kt', code: PKG + 'data class Tu(val tu: String, val nghia: String)\n\ndata class TheTuState(val viTri: Int = 0, val matSau: Boolean = false, val soBiet: Int = 0, val xong: Boolean = false)\n\nsealed interface SuKienThe {\n    data object Lat : SuKienThe\n    data object Biet : SuKienThe\n    data object ChuaBiet : SuKienThe\n    data object LamLai : SuKienThe\n}\n' }],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private val ds = listOf(Tu("deadline", "hạn chót"), Tu("schedule", "lịch"), Tu("budget", "ngân sách"))

  @Test fun \`lật thẻ hai lần thì về mặt trước\`() {
    val vm = TheTuViewModel(ds)
    vm.onSuKien(SuKienThe.Lat)
    assertTrue(vm.state.value.matSau)
    vm.onSuKien(SuKienThe.Lat)
    assertFalse(vm.state.value.matSau)
  }

  @Test fun \`Biết thì cộng điểm và sang thẻ mới ở mặt trước\`() {
    val vm = TheTuViewModel(ds)
    vm.onSuKien(SuKienThe.Lat)
    vm.onSuKien(SuKienThe.Biet)
    assertEquals(TheTuState(viTri = 1, matSau = false, soBiet = 1, xong = false), vm.state.value)
    assertEquals("schedule", vm.tuHienTai?.tu)
  }

  @Test fun \`qua thẻ cuối thì xong và bỏ qua sự kiện sau đó\`() {
    val vm = TheTuViewModel(ds)
    vm.onSuKien(SuKienThe.Biet); vm.onSuKien(SuKienThe.ChuaBiet); vm.onSuKien(SuKienThe.Biet)
    assertTrue(vm.state.value.xong)
    assertEquals(2, vm.state.value.soBiet)
    vm.onSuKien(SuKienThe.Biet); vm.onSuKien(SuKienThe.Lat)
    assertEquals(2, vm.state.value.soBiet)
    assertFalse(vm.state.value.matSau)
  }

  @Test fun \`làm lại về trạng thái đầu\`() {
    val vm = TheTuViewModel(ds)
    vm.onSuKien(SuKienThe.Biet); vm.onSuKien(SuKienThe.Biet); vm.onSuKien(SuKienThe.Biet)
    vm.onSuKien(SuKienThe.LamLai)
    assertEquals(TheTuState(), vm.state.value)
    assertEquals("deadline", vm.tuHienTai?.tu)
  }

  @Test fun \`danh sách rỗng thì xong ngay, không có từ\`() {
    val vm = TheTuViewModel(emptyList())
    assertTrue(vm.state.value.xong)
    assertNull(vm.tuHienTai)
  }
}
`,
          hints: [
            'Viết hàm phụ `private fun tiep(s: TheTuState)`: nếu `s.viTri + 1 >= dsTu.size` thì `s.copy(matSau = false, xong = true)`, ngược lại `s.copy(viTri = s.viTri + 1, matSau = false)`.',
            'Trong `_state.update { s -> if (s.xong) s else when (e) { … } }`, `when` phải đủ cả 4 loại sự kiện.',
            'Xử lý `LamLai` trước (kể cả khi đã xong): giữ state ban đầu trong một `private val batDau` và gán lại `_state.value = batDau`.',
          ],
        },
        {
          id: 'c11-l03-e2',
          kind: 'android',
          level: 2,
          title: 'Màn hình thẻ từ không state',
          prompt: 'Viết `ManHinhThe(state: TheTuState, tu: Tu?, onSuKien: (SuKienThe) -> Unit)` **không có state riêng**:\n- `state.xong`: hiện `"Xong! Biết <soBiet> từ"` và nút `"Làm lại"` (gửi `LamLai`)\n- chưa xong: hiện `tu.tu` khi mặt trước, `tu.nghia` khi mặt sau; nút `"Lật"` (gửi `Lat`). Chỉ khi đang ở mặt sau mới hiện hai nút `"Biết"` và `"Chưa biết"`.\n\nCó sẵn `ManHinhThePreview`.',
          files: [{
            path: 'ManHinhThe.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.OutlinedButton\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun ManHinhThe(state: TheTuState, tu: Tu?, onSuKien: (SuKienThe) -> Unit) {\n    TODO()\n}\n\n@Preview(showBackground = true)\n@Composable\nfun ManHinhThePreview() {\n    MaterialTheme { ManHinhThe(TheTuState(matSau = true), Tu("deadline", "hạn chót"), onSuKien = {}) }\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.OutlinedButton\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun ManHinhThe(state: TheTuState, tu: Tu?, onSuKien: (SuKienThe) -> Unit) {\n    Column(Modifier.padding(24.dp)) {\n        if (state.xong || tu == null) {\n            Text("Xong! Biết ${state.soBiet} từ", style = MaterialTheme.typography.headlineSmall)\n            Button(onClick = { onSuKien(SuKienThe.LamLai) }) { Text("Làm lại") }\n            return@Column\n        }\n        Text(if (state.matSau) tu.nghia else tu.tu, style = MaterialTheme.typography.headlineMedium)\n        OutlinedButton(onClick = { onSuKien(SuKienThe.Lat) }) { Text("Lật") }\n        if (state.matSau) {\n            Row {\n                Button(onClick = { onSuKien(SuKienThe.Biet) }) { Text("Biết") }\n                OutlinedButton(onClick = { onSuKien(SuKienThe.ChuaBiet) }) { Text("Chưa biết") }\n            }\n        }\n    }\n}\n\n@Preview(showBackground = true)\n@Composable\nfun ManHinhThePreview() {\n    MaterialTheme { ManHinhThe(TheTuState(matSau = true), Tu("deadline", "hạn chót"), onSuKien = {}) }\n}\n',
          }],
          preview: 'vn.tramhoc.lab.bai.ManHinhTheKt.ManHinhThePreview',
          support: [{ path: 'TheTuModel.kt', code: PKG + 'data class Tu(val tu: String, val nghia: String)\n\ndata class TheTuState(val viTri: Int = 0, val matSau: Boolean = false, val soBiet: Int = 0, val xong: Boolean = false)\n\nsealed interface SuKienThe {\n    data object Lat : SuKienThe\n    data object Biet : SuKienThe\n    data object ChuaBiet : SuKienThe\n    data object LamLai : SuKienThe\n}\n' }],
          testCode: PKG + `import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
  private val tu = Tu("deadline", "hạn chót")

  @Test fun \`mặt trước, hiện từ, chưa có nút Biết\`() {
    compose.setContent { ManHinhThe(TheTuState(), tu, onSuKien = {}) }
    compose.onNodeWithText("deadline").assertIsDisplayed()
    compose.onNodeWithText("Biết").assertDoesNotExist()
  }

  @Test fun \`mặt sau, hiện nghĩa và hai nút\`() {
    compose.setContent { ManHinhThe(TheTuState(matSau = true), tu, onSuKien = {}) }
    compose.onNodeWithText("hạn chót").assertIsDisplayed()
    compose.onNodeWithText("Biết").assertIsDisplayed()
    compose.onNodeWithText("Chưa biết").assertIsDisplayed()
  }

  @Test fun \`các nút gửi đúng sự kiện lên\`() {
    val nhan = mutableListOf<SuKienThe>()
    compose.setContent { ManHinhThe(TheTuState(matSau = true), tu, onSuKien = { nhan += it }) }
    compose.onNodeWithText("Lật").performClick()
    compose.onNodeWithText("Biết").performClick()
    compose.onNodeWithText("Chưa biết").performClick()
    assertEquals(listOf(SuKienThe.Lat, SuKienThe.Biet, SuKienThe.ChuaBiet), nhan)
  }

  @Test fun \`xong, tổng kết và làm lại\`() {
    val nhan = mutableListOf<SuKienThe>()
    compose.setContent { ManHinhThe(TheTuState(soBiet = 2, xong = true), tu, onSuKien = { nhan += it }) }
    compose.onNodeWithText("Xong! Biết 2 từ").assertIsDisplayed()
    compose.onNodeWithText("Làm lại").performClick()
    assertEquals(listOf<SuKienThe>(SuKienThe.LamLai), nhan)
  }
}
`,
          hints: [
            'Nhánh xong: `if (state.xong || tu == null) { Text("Xong! Biết ${state.soBiet} từ"); Button(onClick = { onSuKien(SuKienThe.LamLai) }) { Text("Làm lại") }; return@Column }`.',
            'Chữ trên thẻ: `Text(if (state.matSau) tu.nghia else tu.tu)`.',
            'Hai nút chỉ hiện khi `if (state.matSau) { Row { … } }`; mỗi nút gọi `onSuKien(SuKienThe.Biet)` / `onSuKien(SuKienThe.ChuaBiet)`.',
          ],
        },
      ],
      quiz: [
        { q: 'Trong UDF, giao diện được làm gì?', options: ['Vẽ theo state và gửi sự kiện lên', 'Tự sửa state rồi báo ViewModel', 'Gọi mạng trực tiếp', 'Giữ toàn bộ dữ liệu'], answer: 0, explain: 'State đi xuống, sự kiện đi lên.' },
        { q: 'Lợi ích của `sealed interface` cho sự kiện?', options: ['`when` buộc xử lý đủ mọi sự kiện, thiếu là lỗi biên dịch', 'Chạy nhanh hơn', 'Không cần ViewModel', 'Tự lưu vào database'], answer: 0, explain: 'Thêm sự kiện mới mà quên xử lý sẽ bị bắt ngay.' },
        { q: 'Vì sao tách ManHinhThe (không state) khỏi phần lấy ViewModel?', options: ['Preview và test chỉ cần truyền state mẫu, không cần ViewModel', 'Compose bắt buộc', 'Để code dài hơn', 'Để chạy trên iOS'], answer: 0, explain: 'Composable không state là hàm thuần của dữ liệu.' },
      ],
    },

    // ---------------------------------------------------------------- 11.4
    {
      id: 'c11-l04',
      title: 'SavedStateHandle và process death',
      minutes: 35,
      prereq: ['c11-l03'],
      concepts: ['saved-state-handle', 'process-death', 'navigation-arguments'],
      goals: [
        'Hiểu process death: khi nào ViewModel cũng mất',
        'Lưu state nhỏ (từ khóa, tab đang chọn) bằng SavedStateHandle',
        'Đọc tham số màn hình từ SavedStateHandle',
      ],
      sections: [
        {
          type: 'text',
          md: 'ViewModel sống qua xoay màn hình, nhưng **không** sống qua **process death**: khi app nằm nền lâu và máy thiếu RAM, Android giết cả tiến trình. Người dùng mở lại app từ danh sách đa nhiệm, Android khôi phục đúng màn hình cũ, nhưng ViewModel là **mới tinh**, state về ban đầu. Người dùng sẽ thấy ô tìm kiếm trống trơn, form gõ dở mất hết.\n\n**SavedStateHandle** là một Map nhỏ mà hệ thống lưu giùm và trả lại sau process death. ViewModel nhận nó qua constructor (`viewModel()` tự truyền vào):\n```kotlin\nclass TimKiemViewModel(private val handle: SavedStateHandle) : ViewModel() {\n    val tuKhoa: StateFlow<String> = handle.getStateFlow("tuKhoa", "")\n    fun doiTuKhoa(s: String) { handle["tuKhoa"] = s }\n}\n```\nChỉ lưu dữ liệu **nhỏ** (chuỗi, số, id), không lưu danh sách lớn; danh sách thì tải lại từ database/mạng theo id đã lưu.\n\nSavedStateHandle cũng chứa **tham số điều hướng** (chương 12): mở màn hình chi tiết với `baiId = 7` thì ViewModel đọc `handle.get<Int>("baiId")`.',
        },
        {
          type: 'steps',
          title: 'Tự thử process death trên điện thoại',
          items: [
            'Chạy app của bạn từ Android Studio, gõ gì đó vào một ô nhập, rồi bấm **Home** (đừng bấm Back).',
            'Trong Android Studio, mở tab **Logcat**, bấm nút **Terminate Application** (ô vuông đỏ). Cách khác: trong Terminal chạy `adb shell am kill <tên.gói.app>`.',
            'Mở lại app từ danh sách đa nhiệm (Recent apps). Nếu ô nhập trống trơn là state đã mất; dùng SavedStateHandle thì chữ vẫn còn.',
          ],
        },
        {
          type: 'tip',
          md: 'Trong **Tùy chọn nhà phát triển** có mục **"Không giữ hoạt động" (Don\'t keep activities)**: mỗi lần rời màn hình, Activity bị hủy ngay. Bật lên để kiểm tra app có giữ state đúng không, xong nhớ tắt.',
        },
      ],
      exercises: [
        {
          id: 'c11-l04-e1',
          kind: 'android',
          level: 2,
          title: 'Từ khóa tìm kiếm sống sót qua process death',
          prompt: 'Viết `TimKiemViewModel(private val handle: SavedStateHandle, private val tatCa: List<String>) : ViewModel()`:\n- `tuKhoa: StateFlow<String>` lấy từ `handle.getStateFlow(KHOA_TU_KHOA, "")` (hằng `KHOA_TU_KHOA` cho sẵn)\n- `doiTuKhoa(s: String)`: ghi vào handle\n- `ketQua: List<String>` (thuộc tính tính toán): các phần tử của `tatCa` chứa từ khóa hiện tại, không phân biệt hoa thường.\n\nTest giả lập process death bằng cách tạo ViewModel **mới** với dữ liệu đã lưu trong handle cũ.',
          files: [{
            path: 'TimKiemViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.SavedStateHandle\nimport androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.StateFlow\n\nclass TimKiemViewModel(private val handle: SavedStateHandle, private val tatCa: List<String>) : ViewModel() {\n    // tuKhoa, doiTuKhoa, ketQua\n}\n',
            solution: PKG + 'import androidx.lifecycle.SavedStateHandle\nimport androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.StateFlow\n\nclass TimKiemViewModel(private val handle: SavedStateHandle, private val tatCa: List<String>) : ViewModel() {\n    val tuKhoa: StateFlow<String> = handle.getStateFlow(KHOA_TU_KHOA, "")\n\n    fun doiTuKhoa(s: String) {\n        handle[KHOA_TU_KHOA] = s\n    }\n\n    val ketQua: List<String>\n        get() = tatCa.filter { it.contains(tuKhoa.value, ignoreCase = true) }\n}\n',
          }],
          support: [{ path: 'KhoaLuu.kt', code: PKG + 'const val KHOA_TU_KHOA = "tu_khoa"\n' }],
          testCode: PKG + `import androidx.lifecycle.SavedStateHandle
import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private val ds = listOf("StateFlow", "SharedFlow", "Room", "Retrofit")

  @Test fun \`đổi từ khóa thì lọc kết quả\`() {
    val vm = TimKiemViewModel(SavedStateHandle(), ds)
    assertEquals(ds, vm.ketQua)
    vm.doiTuKhoa("flow")
    assertEquals("flow", vm.tuKhoa.value)
    assertEquals(listOf("StateFlow", "SharedFlow"), vm.ketQua)
  }

  @Test fun \`từ khóa được ghi vào SavedStateHandle\`() {
    val h = SavedStateHandle()
    TimKiemViewModel(h, ds).doiTuKhoa("ro")
    assertEquals("ro", h.get<String>(KHOA_TU_KHOA))
  }

  @Test fun \`process death, ViewModel mới đọc lại từ khóa đã lưu\`() {
    val khoiPhuc = SavedStateHandle(mapOf(KHOA_TU_KHOA to "re"))
    val vm = TimKiemViewModel(khoiPhuc, ds)
    assertEquals("re", vm.tuKhoa.value)
    assertEquals(listOf("SharedFlow", "Retrofit"), vm.ketQua)
  }
}
`,
          hints: [
            '`val tuKhoa: StateFlow<String> = handle.getStateFlow(KHOA_TU_KHOA, "")`.',
            'Ghi: `handle[KHOA_TU_KHOA] = s` (toán tử set của SavedStateHandle).',
            '`ketQua` là thuộc tính có `get()`: `tatCa.filter { it.contains(tuKhoa.value, ignoreCase = true) }`.',
          ],
        },
        {
          id: 'c11-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Đọc tham số màn hình chi tiết',
          prompt: 'Màn hình chi tiết bài học được mở với tham số `"baiId"` (Int) nằm trong SavedStateHandle. Viết `ChiTietViewModel(handle: SavedStateHandle, khoBai: Map<Int, String>) : ViewModel()` có:\n- `uiState: StateFlow<ChiTietState>` (sealed interface cho sẵn) được tính **một lần** khi tạo:\n  - không có `baiId` trong handle: `ChiTietState.Loi("Thiếu mã bài")`\n  - có `baiId` nhưng không có trong `khoBai`: `ChiTietState.Loi("Không tìm thấy bài $baiId")`\n  - có: `ChiTietState.CoBai(baiId, tenBai)`.',
          files: [{
            path: 'ChiTietViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.SavedStateHandle\nimport androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\n\nclass ChiTietViewModel(handle: SavedStateHandle, khoBai: Map<Int, String>) : ViewModel() {\n    val uiState: StateFlow<ChiTietState> = TODO()\n}\n',
            solution: PKG + 'import androidx.lifecycle.SavedStateHandle\nimport androidx.lifecycle.ViewModel\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\n\nclass ChiTietViewModel(handle: SavedStateHandle, khoBai: Map<Int, String>) : ViewModel() {\n    val uiState: StateFlow<ChiTietState> = MutableStateFlow(tinh(handle.get<Int>("baiId"), khoBai)).asStateFlow()\n\n    private fun tinh(baiId: Int?, khoBai: Map<Int, String>): ChiTietState {\n        if (baiId == null) return ChiTietState.Loi("Thiếu mã bài")\n        val ten = khoBai[baiId] ?: return ChiTietState.Loi("Không tìm thấy bài $baiId")\n        return ChiTietState.CoBai(baiId, ten)\n    }\n}\n',
          }],
          support: [{ path: 'ChiTietState.kt', code: PKG + 'sealed interface ChiTietState {\n    data class CoBai(val id: Int, val ten: String) : ChiTietState\n    data class Loi(val thongBao: String) : ChiTietState\n}\n' }],
          testCode: PKG + `import androidx.lifecycle.SavedStateHandle
import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  private val kho = mapOf(1 to "Activity và vòng đời", 7 to "LazyColumn")

  @Test fun \`có mã bài hợp lệ\`() {
    val vm = ChiTietViewModel(SavedStateHandle(mapOf("baiId" to 7)), kho)
    assertEquals(ChiTietState.CoBai(7, "LazyColumn"), vm.uiState.value)
  }

  @Test fun \`thiếu mã bài\`() {
    assertEquals(ChiTietState.Loi("Thiếu mã bài"), ChiTietViewModel(SavedStateHandle(), kho).uiState.value)
  }

  @Test fun \`mã bài không tồn tại\`() {
    val vm = ChiTietViewModel(SavedStateHandle(mapOf("baiId" to 99)), kho)
    assertEquals(ChiTietState.Loi("Không tìm thấy bài 99"), vm.uiState.value)
  }
}
`,
          hints: [
            'Đọc tham số: `handle.get<Int>("baiId")` trả về `Int?`.',
            'Viết hàm phụ `tinh(baiId: Int?, khoBai: Map<Int, String>): ChiTietState`; dùng `?: return ChiTietState.Loi(…)` cho gọn.',
            '`val uiState: StateFlow<ChiTietState> = MutableStateFlow(tinh(...)).asStateFlow()`.',
          ],
        },
      ],
      quiz: [
        { q: 'Process death khác xoay màn hình ở điểm nào?', options: ['Cả ViewModel cũng mất; chỉ SavedStateHandle/savedInstanceState còn', 'Không khác', 'Chỉ Activity mất', 'Mất cả dữ liệu trong Room'], answer: 0, explain: 'Database vẫn còn trên đĩa; thứ mất là dữ liệu trong RAM.' },
        { q: 'Nên lưu gì vào SavedStateHandle?', options: ['Dữ liệu nhỏ: từ khóa, id, tab đang chọn', 'Toàn bộ danh sách 5000 dòng', 'Ảnh Bitmap', 'Kết nối mạng'], answer: 0, explain: 'Dữ liệu lớn tải lại từ database theo id đã lưu.' },
        { q: 'Cách tự kiểm tra app có xử lý process death không?', options: ['Đưa app vào nền, Terminate Application / adb shell am kill, rồi mở lại từ đa nhiệm', 'Xoay màn hình', 'Bấm Back', 'Gỡ app cài lại'], answer: 0, explain: 'Bấm Back thoát hẳn thì không khôi phục state.' },
      ],
    },
  ],
};
