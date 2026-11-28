/* Xưởng Kotlin · Phần 3 · Project 1: Ghi chú chi tiêu (Compose + Room + ViewModel + Navigation + DataStore).
   Mỗi bài là một mốc của project (trường milestone trỏ vào mốc trên trang dự án kotlin-project-1 trong data/roadmap.json).
   Trong mỗi bài: làm phần lõi trong ô chấm (kind 'android', chấm bằng Gradle + Robolectric trên phòng lab),
   rồi đưa vào project thật của bạn trong Android Studio (kind 'task').
   Chỉ dùng kiến thức của chương 1–17; chỗ nào cần thêm một mảnh nhỏ mới (Snackbar, LaunchedEffect) thì bài giải thích ngay tại chỗ.
   Quy ước viết code trong file này: xem đầu file c09.js. Trong template literal của JS, ${...} của Kotlin viết là \${...},
   dấu ` trong tên test Kotlin viết là \`. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const ROBO = `import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
`;
// Đặt Dispatchers.Main thành dispatcher test, viết thẳng trong BaiTest.kt.
const MAIN_RULE = `@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule(val d: TestDispatcher = UnconfinedTestDispatcher()) : TestWatcher() {
  override fun starting(description: Description) = Dispatchers.setMain(d)
  override fun finished(description: Description) = Dispatchers.resetMain()
}
`;
const MAIN_RULE_IMPORTS = `import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.*
import org.junit.Rule
import org.junit.rules.TestWatcher
import org.junit.runner.Description
`;

// ---------- File cho sẵn dùng chung ----------
const MODEL = {
  path: 'ChiTieuModel.kt',
  code: PKG + `import java.time.LocalDate

enum class DanhMuc(val tenHienThi: String) {
    AN_UONG("Ăn uống"), DI_LAI("Đi lại"), HOC_TAP("Học tập"), GIAI_TRI("Giải trí"), KHAC("Khác");

    companion object {
        /** Đọc lại từ chuỗi đã lưu; chuỗi lạ hoặc null thì về KHAC. */
        fun tuMa(ma: String?): DanhMuc = entries.firstOrNull { it.name.equals(ma?.trim(), ignoreCase = true) } ?: KHAC
    }
}

data class ChiTieu(
    val id: Long = 0,
    val tieuDe: String,
    val soTien: Long,
    val danhMuc: DanhMuc,
    val ngay: LocalDate,
    val ghiChu: String = "",
    val ghim: Boolean = false,
)

/** 25000 → "25.000 đ" */
fun dinhDangTien(soTien: Long): String {
    val chu = kotlin.math.abs(soTien).toString().reversed().chunked(3).joinToString(".").reversed()
    return (if (soTien < 0) "-" else "") + chu + " đ"
}
`,
};

const BO_DAU = {
  path: 'BoDau.kt',
  code: PKG + `import java.text.Normalizer

/** "Cà phê SỮA đá" → "ca phe sua da": bỏ dấu tiếng Việt và đổi về chữ thường, để tìm kiếm không cần gõ dấu. */
fun boDau(s: String): String {
    val khongDau = Normalizer.normalize(s, Normalizer.Form.NFD).replace(Regex("\\\\p{Mn}+"), "")
    return khongDau.replace('đ', 'd').replace('Đ', 'D').lowercase()
}
`,
};

const LOC_SOLUTION = PKG + `fun locChiTieu(ds: List<ChiTieu>, tuKhoa: String, danhMuc: DanhMuc?): List<ChiTieu> {
    val q = boDau(tuKhoa.trim())
    return ds.filter { c ->
        (danhMuc == null || c.danhMuc == danhMuc) &&
            (q.isEmpty() || boDau(c.tieuDe).contains(q) || boDau(c.ghiChu).contains(q))
    }
}
`;

const DB_SOLUTION = PKG + `import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "chi_tieu")
data class ChiTieuEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val tieuDe: String,
    val soTien: Long,
    val danhMuc: String,      // tên hằng enum, ví dụ "AN_UONG"
    val ngay: String,         // "yyyy-MM-dd"
    val ghiChu: String = "",
    val ghim: Boolean = false,
)

@Dao
interface ChiTieuDao {
    @Query("SELECT * FROM chi_tieu ORDER BY ghim DESC, ngay DESC, id DESC")
    fun theoDoi(): Flow<List<ChiTieuEntity>>

    @Query("SELECT * FROM chi_tieu WHERE id = :id")
    suspend fun theoId(id: Long): ChiTieuEntity?

    @Query("SELECT COALESCE(SUM(soTien), 0) FROM chi_tieu WHERE ngay LIKE :thang || '%'")
    fun tongThang(thang: String): Flow<Long>

    @Insert suspend fun them(e: ChiTieuEntity): Long
    @Update suspend fun sua(e: ChiTieuEntity)
    @Delete suspend fun xoa(e: ChiTieuEntity)
}

@Database(entities = [ChiTieuEntity::class], version = 1, exportSchema = false)
abstract class ChiTieuDb : RoomDatabase() {
    abstract fun chiTieuDao(): ChiTieuDao
}
`;

const REPO = {
  path: 'ChiTieuRepository.kt',
  code: PKG + `import kotlinx.coroutines.flow.Flow

/** ViewModel chỉ biết interface này; bản thật dùng ChiTieuDao, bản test là kho giả trong bộ nhớ. */
interface ChiTieuRepository {
    fun theoDoi(): Flow<List<ChiTieu>>
    suspend fun theoId(id: Long): ChiTieu?
    suspend fun them(c: ChiTieu): Long
    suspend fun sua(c: ChiTieu)
    suspend fun xoa(c: ChiTieu)
}
`,
};

// Kho giả dùng trong test các ViewModel (thêm với id 0 thì cấp id mới; id khác 0 thì giữ nguyên, giống Room).
const REPO_GIA = `class RepoGia(ds: List<ChiTieu>) : ChiTieuRepository {
  val du = MutableStateFlow(ds)
  var soLanThem = 0
  override fun theoDoi(): Flow<List<ChiTieu>> = du
  override suspend fun theoId(id: Long): ChiTieu? = du.value.firstOrNull { it.id == id }
  override suspend fun them(c: ChiTieu): Long {
    soLanThem++
    val id = if (c.id != 0L) c.id else (du.value.maxOfOrNull { it.id } ?: 0L) + 1
    du.value = du.value + c.copy(id = id)
    return id
  }
  override suspend fun sua(c: ChiTieu) { du.value = du.value.map { if (it.id == c.id) c else it } }
  override suspend fun xoa(c: ChiTieu) { du.value = du.value.filterNot { it.id == c.id } }
}
`;

const NHOM_SOLUTION = PKG + `import java.time.LocalDate
import java.time.format.DateTimeFormatter

data class NhomNgay(val ngay: LocalDate, val tieuDe: String, val tong: Long, val ds: List<ChiTieu>)

private val NGAY_THANG_NAM = DateTimeFormatter.ofPattern("dd/MM/yyyy")

fun tieuDeNgay(ngay: LocalDate, homNay: LocalDate): String = when (ngay) {
    homNay -> "Hôm nay"
    homNay.minusDays(1) -> "Hôm qua"
    else -> ngay.format(NGAY_THANG_NAM)
}

fun nhomTheoNgay(ds: List<ChiTieu>, homNay: LocalDate): List<NhomNgay> =
    ds.groupBy { it.ngay }
        .entries
        .sortedByDescending { it.key }
        .map { (ngay, cac) -> NhomNgay(ngay, tieuDeNgay(ngay, homNay), cac.sumOf { it.soTien }, cac) }
`;

const DANH_SACH_UI_IMPORTS = `import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Card
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
`;

module.exports = {
  id: 'p01',
  part: 'project',
  no: 18,
  title: 'Ghi chú chi tiêu (Compose + Room + ViewModel)',
  summary: 'App Android đầu tay để đưa vào CV: ghi khoản chi, tìm không dấu, lọc theo danh mục, nhóm theo ngày, xóa có Hoàn tác, thêm/sửa có kiểm tra, thống kê tháng và cài đặt bằng DataStore, có bộ test. Mỗi bài là một mốc: làm phần lõi trong ô chấm rồi ghép vào project thật của bạn trong Android Studio.',
  lessons: [
    // ---------------------------------------------------------------- P1.1
    {
      id: 'p01-l01',
      milestone: 'kt1-m1',
      title: 'Khởi tạo project: mô hình dữ liệu và khung màn hình',
      minutes: 60,
      prereq: ['c10-l05', 'c15-l04'],
      concepts: ['project-setup', 'domain-model', 'scaffold', 'top-app-bar', 'package-by-feature'],
      goals: [
        'Hình dung cả app trước khi code: tính năng, các tầng, thứ tự làm 7 mốc',
        'Viết mô hình domain (enum DanhMuc, data class ChiTieu) và hàm định dạng tiền',
        'Dựng khung màn hình bằng Scaffold, TopAppBar và nút thêm, rồi chạy trên điện thoại',
      ],
      sections: [
        {
          type: 'text',
          md: '**Project 1 làm gì?** Một app ghi chi tiêu cá nhân, đủ nhỏ để làm xong trong vài tuần nhưng đủ "thật" để kể khi phỏng vấn:\n- ghi khoản chi (tên, số tiền, danh mục, ngày, ghi chú), ghim khoản quan trọng\n- danh sách nhóm theo ngày, tìm **không cần gõ dấu**, lọc theo danh mục\n- xóa có nút **Hoàn tác**, thêm/sửa có kiểm tra dữ liệu\n- thống kê tháng theo danh mục, ngân sách tháng, chế độ sáng/tối\n- có bộ unit test chạy xanh\n\n**Kiến trúc** (đúng như chương 11–15):\n```\nCompose (màn hình) → ViewModel (StateFlow) → Repository → Room / DataStore\n```\nSự kiện đi lên (bấm, gõ), state đi xuống (UDF, bài 11.3). Room là nguồn sự thật: màn nào cũng đọc Flow từ Room nên tự cập nhật.\n\n**Cách học Phần 3:** mỗi bài là một mốc. Bạn làm phần lõi trong ô chấm của Trạm học (chấm bằng test thật), rồi làm việc thực hành để đưa phần đó vào **project của bạn** trong Android Studio. Tiến độ các mốc, nút **Chạy test project** và **Nhờ mentor xem** nằm ở trang dự án (nút "Trang dự án" ở đầu bài).',
        },
        {
          type: 'steps',
          title: '7 mốc của Project 1',
          items: [
            'Khởi tạo: mô hình dữ liệu, khung màn hình (bài này).',
            'Room: bảng chi_tieu, DAO trả Flow, ánh xạ Entity ↔ domain.',
            'Repository và ViewModel danh sách: tìm không dấu, lọc danh mục, giữ bộ lọc qua process death.',
            'Màn danh sách: nhóm theo ngày, thẻ tổng tháng, trạng thái rỗng, xóa có Hoàn tác.',
            'Điều hướng và màn Thêm/Sửa có kiểm tra dữ liệu.',
            'Thống kê tháng theo danh mục, Cài đặt bằng DataStore.',
            'Bộ test và hoàn thiện để đưa vào CV (README, ảnh, bản release).',
          ],
        },
        {
          type: 'text',
          md: '**Mô hình domain** là các lớp Kotlin thuần mà ViewModel và màn hình dùng, không dính tới Room hay Android:\n- `DanhMuc` là `enum class` có tên hiển thị tiếng Việt. Khi đọc lại từ chỗ lưu (database, DataStore) ta có chuỗi như `"AN_UONG"`, nên cần hàm `tuMa` đổi chuỗi về enum. Chuỗi lạ (ví dụ danh mục bản cũ đã bỏ) thì trả `KHAC` để app **không crash**.\n- `ChiTieu` là `data class`; ngày dùng `java.time.LocalDate` (Android 8 trở lên có sẵn, project để minSdk 26).\n- **Tiền lưu bằng `Long` (đồng)**, không dùng `Double`: tiền Việt không có phần lẻ, còn `Double` cộng dồn sẽ lệch (`0.1 + 0.2 = 0.30000000000000004`).',
        },
        {
          type: 'example',
          title: 'Khung màn hình với Scaffold',
          code: '@OptIn(ExperimentalMaterial3Api::class)   // TopAppBar của Material 3 cần dòng này\n@Composable\nfun KhungChiTieu(tieuDe: String, onThem: () -> Unit, noiDung: @Composable (PaddingValues) -> Unit) {\n    Scaffold(\n        topBar = { TopAppBar(title = { Text(tieuDe) }) },\n        floatingActionButton = {\n            FloatingActionButton(onClick = onThem) {\n                Icon(Icons.Filled.Add, contentDescription = "Thêm khoản chi")\n            }\n        },\n    ) { padding ->\n        noiDung(padding)   // padding = chỗ đã bị TopAppBar chiếm, nội dung phải chừa ra\n    }\n}',
        },
        {
          type: 'tip',
          md: 'Màn hình chỉ nhận **dữ liệu và lambda** (`onThem`), không nhận ViewModel hay NavController. Nhờ vậy bạn dùng lại khung này cho mọi màn, viết `@Preview` và Compose UI test dễ dàng (bài 10.3, 17.2).\n\nThói quen tốt khi làm project để đưa vào CV: **mỗi mốc một commit git** có lời nhắn rõ ràng, ví dụ "Thêm tầng Room cho chi tiêu". Nhà tuyển dụng hay mở lịch sử commit để xem bạn làm việc thế nào.',
        },
      ],
      exercises: [
        {
          id: 'p01-l01-e1',
          kind: 'android',
          level: 1,
          title: 'Mô hình dữ liệu và định dạng tiền',
          prompt: 'Trong `ChiTieuModel.kt`, enum `DanhMuc` đã có sẵn 5 danh mục. Viết:\n1. `DanhMuc.tuMa(ma: String?): DanhMuc` trong `companion object`: tìm hằng có `name` trùng chuỗi đã **cắt khoảng trắng**, **không phân biệt hoa thường**; chuỗi lạ hoặc `null` thì trả `KHAC`.\n2. `data class ChiTieu(id: Long = 0, tieuDe: String, soTien: Long, danhMuc: DanhMuc, ngay: LocalDate, ghiChu: String = "", ghim: Boolean = false)` (đúng thứ tự này).\n3. `dinhDangTien(soTien: Long): String`: dấu chấm ngăn nghìn và hậu tố `" đ"`: `25000` → `"25.000 đ"`, `0` → `"0 đ"`, `-40000` → `"-40.000 đ"`.',
          files: [{
            path: 'ChiTieuModel.kt',
            starter: PKG + `import java.time.LocalDate

enum class DanhMuc(val tenHienThi: String) {
    AN_UONG("Ăn uống"), DI_LAI("Đi lại"), HOC_TAP("Học tập"), GIAI_TRI("Giải trí"), KHAC("Khác");

    companion object {
        fun tuMa(ma: String?): DanhMuc {
            // Viết code ở đây
            return KHAC
        }
    }
}

// Viết data class ChiTieu ở đây

fun dinhDangTien(soTien: Long): String {
    // Viết code ở đây
    return soTien.toString()
}
`,
            solution: MODEL.code,
          }],
          testCode: PKG + `import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  @Test fun \`tạo khoản chi với giá trị mặc định\`() {
    val c = ChiTieu(tieuDe = "Cà phê", soTien = 25_000, danhMuc = DanhMuc.AN_UONG, ngay = LocalDate.of(2026, 11, 29))
    assertEquals(0L, c.id)
    assertEquals("", c.ghiChu)
    assertFalse(c.ghim)
    assertEquals(ChiTieu(3, "Bún", 40_000, DanhMuc.AN_UONG, LocalDate.of(2026, 1, 2), "trưa", true), ChiTieu(3, "Bún", 40_000, DanhMuc.AN_UONG, LocalDate.of(2026, 1, 2), "trưa", true))
  }

  @Test fun \`đọc danh mục từ chuỗi đã lưu\`() {
    assertEquals(DanhMuc.DI_LAI, DanhMuc.tuMa("DI_LAI"))
    assertEquals(DanhMuc.HOC_TAP, DanhMuc.tuMa(" hoc_tap "))
    assertEquals(DanhMuc.KHAC, DanhMuc.tuMa("MUA_SAM"))
    assertEquals(DanhMuc.KHAC, DanhMuc.tuMa(null))
  }

  @Test fun \`định dạng tiền có dấu chấm ngăn nghìn\`() {
    assertEquals("0 đ", dinhDangTien(0))
    assertEquals("500 đ", dinhDangTien(500))
    assertEquals("25.000 đ", dinhDangTien(25_000))
    assertEquals("1.250.000 đ", dinhDangTien(1_250_000))
    assertEquals("-40.000 đ", dinhDangTien(-40_000))
  }
}
`,
          hints: [
            '`entries` là danh sách mọi hằng của enum: `entries.firstOrNull { it.name.equals(ma?.trim(), ignoreCase = true) } ?: KHAC`.',
            'Ngăn nghìn: đổi số dương thành chuỗi, đảo ngược, `chunked(3)`, nối bằng `"."`, rồi đảo lại. Số âm thì xử lý `kotlin.math.abs(soTien)` rồi thêm `"-"` ở đầu.',
            'Data class: `data class ChiTieu(val id: Long = 0, val tieuDe: String, val soTien: Long, val danhMuc: DanhMuc, val ngay: LocalDate, val ghiChu: String = "", val ghim: Boolean = false)`.',
          ],
        },
        {
          id: 'p01-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Khung màn hình: Scaffold, TopAppBar và nút thêm',
          prompt: 'Viết `KhungChiTieu(tieuDe: String, onThem: () -> Unit, noiDung: @Composable (PaddingValues) -> Unit)` dùng `Scaffold`:\n- `topBar`: `TopAppBar` hiện `tieuDe`\n- `floatingActionButton`: `FloatingActionButton` gọi `onThem`, bên trong là `Icon(Icons.Filled.Add, contentDescription = "Thêm khoản chi")`\n- nội dung: gọi `noiDung(padding)` với `PaddingValues` mà Scaffold đưa cho, để nội dung không bị thanh trên che.\n\nNhớ `@OptIn(ExperimentalMaterial3Api::class)` cho `TopAppBar`.',
          files: [{
            path: 'KhungChiTieu.kt',
            starter: PKG + `import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KhungChiTieu(
    tieuDe: String,
    onThem: () -> Unit,
    noiDung: @Composable (PaddingValues) -> Unit,
) {
    // Thêm topBar và floatingActionButton
    Scaffold { padding ->
        noiDung(padding)
    }
}
`,
            solution: PKG + `import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KhungChiTieu(
    tieuDe: String,
    onThem: () -> Unit,
    noiDung: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        topBar = { TopAppBar(title = { Text(tieuDe) }) },
        floatingActionButton = {
            FloatingActionButton(onClick = onThem) {
                Icon(Icons.Filled.Add, contentDescription = "Thêm khoản chi")
            }
        },
    ) { padding ->
        noiDung(padding)
    }
}
`,
          }],
          testCode: PKG + `import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`thanh trên cùng hiện tiêu đề, có nội dung\`() {
    compose.setContent { KhungChiTieu("Chi tiêu", onThem = {}) { Text("Nội dung") } }
    compose.onNodeWithText("Chi tiêu").assertIsDisplayed()
    compose.onNodeWithText("Nội dung").assertIsDisplayed()
  }

  @Test fun \`bấm nút cộng gọi onThem đúng một lần\`() {
    var soLan = 0
    compose.setContent { KhungChiTieu("Chi tiêu", onThem = { soLan++ }) { Text("Nội dung") } }
    compose.onNodeWithContentDescription("Thêm khoản chi").performClick()
    compose.runOnIdle { assertEquals(1, soLan) }
  }

  @Test fun \`nội dung nằm dưới thanh trên, không bị che\`() {
    compose.setContent { KhungChiTieu("Chi tiêu", onThem = {}) { p -> Text("Dòng đầu", Modifier.padding(p)) } }
    val thanhTren = compose.onNodeWithText("Chi tiêu").getBoundsInRoot()
    val dongDau = compose.onNodeWithText("Dòng đầu").getBoundsInRoot()
    assertTrue("Nội dung bị thanh trên che: hãy dùng padding Scaffold đưa cho", dongDau.top >= thanhTren.bottom)
  }
}
`,
          hints: [
            '`Scaffold(topBar = { TopAppBar(title = { Text(tieuDe) }) }, floatingActionButton = { … }) { padding -> noiDung(padding) }`.',
            'Nút: `FloatingActionButton(onClick = onThem) { Icon(Icons.Filled.Add, contentDescription = "Thêm khoản chi") }`. contentDescription giúp TalkBack đọc và giúp test tìm thấy nút.',
            'Chữ "Chi tiêu" phải nằm trong `TopAppBar(title = …)`, không đặt trong nội dung.',
          ],
        },
        {
          id: 'p01-l01-e3',
          kind: 'task',
          level: 1,
          title: 'Tạo project ChiTieu và chạy khung màn hình trên điện thoại',
          prompt: 'Tạo project thật của bạn, đưa hai file vừa làm vào, rồi chạy lên điện thoại. Khi app đang mở trên điện thoại, bấm **Kiểm tra trên điện thoại**.',
          steps: [
            'Android Studio → **New Project → Empty Activity**. Name `ChiTieu`, package `vn.tenban.chitieu` (thay `tenban` bằng tên bạn, không dấu), minSdk 26, Kotlin DSL. Lưu vào thư mục bạn đặt cho Project 1 trên trang dự án (mặc định `E:\\baitap\\kt-expense-notes`).',
            'Tạo package theo tính năng (bài 15.4): `core/ui/theme` (chuyển file theme mà template tạo sẵn vào đây), `feature/chitieu/domain`, `feature/chitieu/data`, `feature/chitieu/ui`.',
            'Chép `ChiTieuModel.kt` vào `feature/chitieu/domain` và `KhungChiTieu.kt` vào `feature/chitieu/ui`, sửa dòng `package` cho đúng thư mục.',
            'Trong `MainActivity`: `ChiTieuTheme { KhungChiTieu("Chi tiêu", onThem = {}) { p -> Text("Chưa có khoản chi nào", Modifier.padding(p)) } }`.',
            'Chạy lên điện thoại, bật/tắt chế độ tối của máy để thấy theme đổi theo. Mở Terminal của Android Studio: `git init`, rồi commit "Khởi tạo project".',
          ],
          verify: { type: 'foreground', packagePrefix: 'vn.' },
          hints: [
            'Template Empty Activity đã tạo sẵn `ui/theme/Theme.kt` có `ChiTieuTheme(darkTheme = isSystemInDarkTheme())`, bạn chỉ cần chuyển thư mục (chuột phải → Refactor → Move).',
            'Nếu bạn đặt package khác `vn.…`, Trạm học vẫn hiện tên gói đang mở; bấm "Tui làm xong rồi" để tự xác nhận.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao số tiền lưu bằng `Long` (đồng) thay vì `Double`?', options: ['Tiền Việt không có phần lẻ, còn Double cộng dồn bị lệch số', 'Long tốn ít bộ nhớ hơn mọi kiểu khác', 'Room không lưu được Double', 'Compose không hiện được Double'], answer: 0, explain: '`0.1 + 0.2` ra `0.30000000000000004`. Với tiền, sai một đồng cũng là lỗi; số nguyên đơn vị đồng thì luôn đúng.' },
        { q: '`DanhMuc.tuMa("MUA_SAM")` trả `KHAC` thay vì ném lỗi để làm gì?', options: ['Dữ liệu cũ có danh mục đã bỏ vẫn đọc được, app không crash', 'Để chạy nhanh hơn', 'Vì enum không ném lỗi được', 'Để test dễ viết hơn, app thật thì ném lỗi'], answer: 0, explain: 'Đọc dữ liệu đã lưu luôn phải chịu được giá trị lạ: người dùng có thể đang mở database của bản app cũ.' },
        { q: 'Tham số `PaddingValues` Scaffold đưa cho phần nội dung dùng để làm gì?', options: ['Chừa chỗ TopAppBar và thanh dưới đang chiếm, nội dung không bị che', 'Đặt màu nền', 'Bật cuộn cho nội dung', 'Không cần dùng, chỉ để tương thích bản cũ'], answer: 0, explain: 'Bỏ qua padding này thì dòng đầu tiên nằm dưới TopAppBar và người dùng không thấy.' },
        { q: 'Vì sao `KhungChiTieu` nhận `onThem: () -> Unit` thay vì nhận NavController?', options: ['Màn hình không phụ thuộc điều hướng, dễ viết Preview và UI test', 'NavController không truyền vào Composable được', 'Lambda chạy nhanh hơn', 'Vì Scaffold bắt buộc'], answer: 0, explain: 'Đây là state hoisting và UDF: màn hình báo sự kiện lên, nơi gọi quyết định làm gì.' },
      ],
    },

    // ---------------------------------------------------------------- P1.2
    {
      id: 'p01-l02',
      milestone: 'kt1-m2',
      title: 'Tầng Room: bảng chi_tieu, DAO trả Flow và ánh xạ sang domain',
      minutes: 60,
      prereq: ['p01-l01', 'c13-l02', 'c15-l04'],
      concepts: ['room', 'room-flow', 'entity-mapping', 'schema-design', 'in-memory-db-test'],
      goals: [
        'Thiết kế bảng chi_tieu: chọn kiểu lưu cho ngày, danh mục, tiền',
        'Viết DAO trả Flow (sắp theo ghim, ngày, id) và truy vấn tổng theo tháng',
        'Tách Entity của Room khỏi model domain bằng hàm ánh xạ hai chiều',
      ],
      sections: [
        {
          type: 'text',
          md: '**Thiết kế bảng trước khi code.** Bảng `chi_tieu` có các cột:\n- `id` khóa chính tự tăng\n- `tieuDe`, `ghiChu`: chuỗi\n- `soTien`: số nguyên (đồng)\n- `danhMuc`: **tên hằng enum** như `"AN_UONG"`. Đừng lưu `ordinal` (số thứ tự 0, 1, 2…): thêm một danh mục vào giữa là mọi dòng cũ bị đọc sai.\n- `ngay`: chuỗi `"yyyy-MM-dd"`. Dạng này sắp xếp theo chữ cũng đúng thứ tự thời gian, và lọc tháng chỉ cần `ngay LIKE \'2026-11%\'`.\n- `ghim`: Boolean (Room lưu thành 0/1)\n\n**Entity khác model domain.** `ChiTieuEntity` là "hình dạng trong database" (chuỗi, số), còn `ChiTieu` là thứ ViewModel và màn hình dùng (`LocalDate`, `DanhMuc`). Hai hàm ánh xạ `toDomain()` và `toEntity()` nằm ở tầng data (bài 15.4). Khi đổi cấu trúc bảng, bạn chỉ sửa tầng data và hàm ánh xạ; ViewModel và UI không đổi.',
        },
        {
          type: 'example',
          title: 'DAO của project',
          code: '@Dao\ninterface ChiTieuDao {\n    // Ghim lên đầu, rồi ngày mới trước, cùng ngày thì khoản thêm sau đứng trước\n    @Query("SELECT * FROM chi_tieu ORDER BY ghim DESC, ngay DESC, id DESC")\n    fun theoDoi(): Flow<List<ChiTieuEntity>>          // Flow: không suspend, tự phát lại khi bảng đổi\n\n    @Query("SELECT COALESCE(SUM(soTien), 0) FROM chi_tieu WHERE ngay LIKE :thang || \'%\'")\n    fun tongThang(thang: String): Flow<Long>           // thang = "2026-11"\n\n    @Query("SELECT * FROM chi_tieu WHERE id = :id")\n    suspend fun theoId(id: Long): ChiTieuEntity?\n\n    @Insert suspend fun them(e: ChiTieuEntity): Long\n    @Update suspend fun sua(e: ChiTieuEntity)\n    @Delete suspend fun xoa(e: ChiTieuEntity)\n}',
        },
        {
          type: 'warn',
          md: 'Khi `them` một entity có `id` khác 0, Room giữ đúng id đó (không cấp id mới). Mốc 4 dựa vào điều này để **Hoàn tác** khoản vừa xóa về đúng chỗ cũ.\n\nĐã phát hành app mà đổi cấu trúc bảng thì phải tăng `version` và viết Migration (bài 13.4). Trong lúc còn phát triển, gỡ app đi cài lại là đủ.',
        },
      ],
      exercises: [
        {
          id: 'p01-l02-e1',
          kind: 'android',
          level: 2,
          title: 'DAO chi tiêu: Flow có thứ tự và tổng theo tháng',
          prompt: '`ChiTieuEntity` và `ChiTieuDb` đã có trong file. Hoàn thiện `ChiTieuDao` (đã có `them`):\n- `theoDoi(): Flow<List<ChiTieuEntity>>`: khoản **ghim** lên đầu, sau đó `ngay` mới trước, cùng ngày thì `id` lớn trước\n- `theoId(id: Long): ChiTieuEntity?` (suspend)\n- `tongThang(thang: String): Flow<Long>`: tổng `soTien` của tháng dạng `"yyyy-MM"`; tháng trống trả 0\n- `sua(e)`, `xoa(e)` (suspend, dùng `@Update`, `@Delete`).',
          files: [{
            path: 'ChiTieuDb.kt',
            starter: PKG + `import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "chi_tieu")
data class ChiTieuEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val tieuDe: String,
    val soTien: Long,
    val danhMuc: String,      // tên hằng enum, ví dụ "AN_UONG"
    val ngay: String,         // "yyyy-MM-dd"
    val ghiChu: String = "",
    val ghim: Boolean = false,
)

@Dao
interface ChiTieuDao {
    @Insert suspend fun them(e: ChiTieuEntity): Long

    // theoDoi, theoId, tongThang, sua, xoa
}

@Database(entities = [ChiTieuEntity::class], version = 1, exportSchema = false)
abstract class ChiTieuDb : RoomDatabase() {
    abstract fun chiTieuDao(): ChiTieuDao
}
`,
            solution: DB_SOLUTION,
          }],
          testCode: PKG + ROBO + `import androidx.room.Room
import app.cash.turbine.test
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private lateinit var db: ChiTieuDb
  private lateinit var dao: ChiTieuDao

  @Before fun mo() {
    db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), ChiTieuDb::class.java).allowMainThreadQueries().build()
    dao = db.chiTieuDao()
  }
  @After fun dong() = db.close()

  private fun ct(ten: String, tien: Long, ngay: String, ghim: Boolean = false) =
    ChiTieuEntity(tieuDe = ten, soTien = tien, danhMuc = "AN_UONG", ngay = ngay, ghim = ghim)

  @Test fun \`ghim trước, rồi ngày mới trước, cùng ngày thì thêm sau đứng trước\`() = runTest {
    dao.them(ct("A", 10_000, "2026-11-20"))
    dao.them(ct("B", 20_000, "2026-11-28"))
    dao.them(ct("C", 30_000, "2026-11-20", ghim = true))
    dao.them(ct("D", 40_000, "2026-11-28"))
    assertEquals(listOf("C", "D", "B", "A"), dao.theoDoi().first().map { it.tieuDe })
  }

  @Test fun \`Flow phát lại khi thêm, sửa, xóa\`() = runTest {
    dao.theoDoi().test {
      assertEquals(emptyList<ChiTieuEntity>(), awaitItem())
      val id = dao.them(ct("Cà phê", 25_000, "2026-11-29"))
      assertEquals(listOf("Cà phê"), awaitItem().map { it.tieuDe })
      dao.sua(dao.theoId(id)!!.copy(tieuDe = "Cà phê sữa"))
      assertEquals(listOf("Cà phê sữa"), awaitItem().map { it.tieuDe })
      dao.xoa(dao.theoId(id)!!)
      assertEquals(emptyList<ChiTieuEntity>(), awaitItem())
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun \`tổng theo tháng, tháng trống thì 0\`() = runTest {
    dao.them(ct("A", 25_000, "2026-11-02"))
    dao.them(ct("B", 40_000, "2026-11-30"))
    dao.them(ct("C", 15_000, "2026-12-01"))
    assertEquals(65_000L, dao.tongThang("2026-11").first())
    assertEquals(0L, dao.tongThang("2027-01").first())
  }

  @Test fun \`tìm theo id không có thì null\`() = runTest {
    assertNull(dao.theoId(42))
  }
}
`,
          hints: [
            'Sắp ba tiêu chí: `ORDER BY ghim DESC, ngay DESC, id DESC`. Ngày dạng "yyyy-MM-dd" nên sắp theo chữ cũng đúng thứ tự thời gian.',
            'Hàm trả `Flow` thì **không** có `suspend`: `@Query("SELECT * FROM chi_tieu ORDER BY …") fun theoDoi(): Flow<List<ChiTieuEntity>>`.',
            'Tổng tháng: `@Query("SELECT COALESCE(SUM(soTien), 0) FROM chi_tieu WHERE ngay LIKE :thang || \'%\'") fun tongThang(thang: String): Flow<Long>`.',
          ],
        },
        {
          id: 'p01-l02-e2',
          kind: 'android',
          level: 2,
          title: 'Ánh xạ ChiTieuEntity ↔ ChiTieu',
          prompt: 'Model domain (`ChiTieuModel.kt`) và bảng Room (`ChiTieuDb.kt`) đã cho sẵn. Viết hai hàm mở rộng:\n- `ChiTieuEntity.toDomain(): ChiTieu`: `danhMuc` đọc bằng `DanhMuc.tuMa` (chuỗi lạ thành `KHAC`), `ngay` đọc bằng `LocalDate.parse`\n- `ChiTieu.toEntity(): ChiTieuEntity`: `danhMuc` lưu bằng `name`, `ngay` lưu bằng `toString()` (ra `"2026-01-05"`), **cắt khoảng trắng** hai đầu `tieuDe` và `ghiChu`.\n\nCác trường còn lại giữ nguyên (kể cả `id` và `ghim`).',
          files: [{
            path: 'AnhXaChiTieu.kt',
            starter: PKG + `import java.time.LocalDate

fun ChiTieuEntity.toDomain(): ChiTieu = TODO("Ánh xạ sang ChiTieu")

fun ChiTieu.toEntity(): ChiTieuEntity = TODO("Ánh xạ sang ChiTieuEntity")
`,
            solution: PKG + `import java.time.LocalDate

fun ChiTieuEntity.toDomain(): ChiTieu = ChiTieu(
    id = id,
    tieuDe = tieuDe,
    soTien = soTien,
    danhMuc = DanhMuc.tuMa(danhMuc),
    ngay = LocalDate.parse(ngay),
    ghiChu = ghiChu,
    ghim = ghim,
)

fun ChiTieu.toEntity(): ChiTieuEntity = ChiTieuEntity(
    id = id,
    tieuDe = tieuDe.trim(),
    soTien = soTien,
    danhMuc = danhMuc.name,
    ngay = ngay.toString(),
    ghiChu = ghiChu.trim(),
    ghim = ghim,
)
`,
          }],
          support: [MODEL, { path: 'ChiTieuDb.kt', code: DB_SOLUTION }],
          testCode: PKG + `import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private val e = ChiTieuEntity(id = 7, tieuDe = "Vé xe buýt", soTien = 7_000, danhMuc = "DI_LAI", ngay = "2026-11-29", ghiChu = "đi học", ghim = true)

  @Test fun \`entity sang domain đọc đúng ngày và danh mục\`() {
    assertEquals(ChiTieu(7, "Vé xe buýt", 7_000, DanhMuc.DI_LAI, LocalDate.of(2026, 11, 29), "đi học", true), e.toDomain())
  }

  @Test fun \`danh mục lạ trong database thành Khác\`() {
    assertEquals(DanhMuc.KHAC, e.copy(danhMuc = "MUA_SAM").toDomain().danhMuc)
  }

  @Test fun \`domain sang entity lưu tên danh mục, ngày ISO và cắt khoảng trắng\`() {
    val c = ChiTieu(tieuDe = "  Bún bò ", soTien = 40_000, danhMuc = DanhMuc.AN_UONG, ngay = LocalDate.of(2026, 1, 5), ghiChu = " trưa ")
    assertEquals(ChiTieuEntity(0, "Bún bò", 40_000, "AN_UONG", "2026-01-05", "trưa", false), c.toEntity())
  }

  @Test fun \`đi rồi về giữ nguyên dữ liệu\`() {
    assertEquals(e, e.toDomain().toEntity())
  }
}
`,
          hints: [
            'Hàm mở rộng đọc thẳng được thuộc tính của đối tượng: trong `ChiTieuEntity.toDomain()` viết `id`, `tieuDe`… là của entity.',
            '`LocalDate.parse("2026-11-29")` đọc chuỗi ISO; `LocalDate.of(2026, 1, 5).toString()` ra `"2026-01-05"`.',
            'Dùng tham số có tên khi tạo đối tượng (`ChiTieu(id = id, tieuDe = tieuDe, …)`) để không nhầm thứ tự.',
          ],
        },
        {
          id: 'p01-l02-e3',
          kind: 'task',
          level: 2,
          title: 'Đưa Room và Hilt vào project, chạy test DAO đầu tiên',
          prompt: 'Ghép tầng Room vào project của bạn và viết test DAO đầu tiên. Đặt thư mục project trên trang dự án trước, rồi bấm **Chạy test project** ở dưới.',
          steps: [
            'Thêm Room + KSP vào `gradle/libs.versions.toml` và `app/build.gradle.kts` (bài 13.1): plugin KSP, `implementation(libs.androidx.room.runtime)`, `implementation(libs.androidx.room.ktx)`, `ksp(libs.androidx.room.compiler)`. Sync thành công.',
            'Thêm Hilt (bài 15.2): `@HiltAndroidApp class ChiTieuApp : Application()` (khai báo `android:name=".ChiTieuApp"` trong manifest) và `@AndroidEntryPoint` cho `MainActivity`.',
            'Chép `ChiTieuDb.kt` và `AnhXaChiTieu.kt` vào `feature/chitieu/data`. Viết `DatabaseModule` có `@Provides @Singleton fun db(@ApplicationContext ctx: Context) = Room.databaseBuilder(ctx, ChiTieuDb::class.java, "chi-tieu.db").build()` và `@Provides fun dao(db: ChiTieuDb) = db.chiTieuDao()`.',
            'Thêm `testImplementation` cho JUnit, Robolectric, `androidx.test:core-ktx`, `kotlinx-coroutines-test`, Turbine. Bật `testOptions { unitTests { isIncludeAndroidResources = true } }`.',
            'Viết `ChiTieuDaoTest` trong `app/src/test` theo khuôn test của bài tập trên (Room in-memory + Robolectric). Trên trang dự án, bấm **Chạy test project**: phải xanh. Commit "Thêm tầng Room".',
          ],
          verify: { type: 'project-test', projectId: 'kotlin-project-1' },
          hints: [
            'Robolectric báo cần Java 21 khi giả lập Android 16? Tạo file `app/src/test/resources/robolectric.properties` chứa một dòng `sdk=35`.',
            'Lỗi "ChiTieuDb_Impl does not exist" nghĩa là KSP chưa chạy: kiểm tra dòng `ksp(libs.androidx.room.compiler)` và plugin KSP.',
            'Test DAO đặt trong `src/test` (chạy trên máy tính, nhanh), không cần `androidTest`.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao lưu danh mục bằng `name` ("AN_UONG") chứ không bằng `ordinal` (0, 1, 2…)?', options: ['Thêm hoặc đổi thứ tự danh mục thì ordinal lệch, dữ liệu cũ bị đọc sai', 'Chuỗi chiếm ít chỗ hơn số', 'Room không lưu được Int', 'Để sắp xếp theo bảng chữ cái'], answer: 0, explain: 'name chỉ đổi khi bạn cố ý đổi tên hằng; ordinal đổi mỗi khi chèn thêm hằng vào giữa.' },
        { q: 'Lưu ngày dạng chuỗi "yyyy-MM-dd" có lợi gì?', options: ['Sắp theo chữ cũng đúng thứ tự thời gian và lọc tháng bằng LIKE "2026-11%"', 'SQLite chỉ lưu được chuỗi', 'Đọc nhanh gấp đôi số', 'Không cần đổi sang LocalDate nữa'], answer: 0, explain: 'Dạng ISO sắp xếp được bằng chữ. Cách khác hay gặp là lưu số ngày (`toEpochDay()`), cũng sắp đúng nhưng khó đọc khi mở database.' },
        { q: 'Vì sao `theoDoi()` trả `Flow` thì không khai báo `suspend`?', options: ['Gọi hàm chỉ tạo Flow; truy vấn chạy khi có người thu và chạy lại khi bảng đổi', 'Flow không chạy được trong coroutine', 'Room cấm suspend', 'Để chạy trên luồng giao diện'], answer: 0, explain: 'Flow là lạnh: thu ở đâu thì chạy ở đó, Room tự đưa sang luồng nền.' },
        { q: 'Tách `ChiTieuEntity` khỏi `ChiTieu` giúp gì?', options: ['UI và ViewModel không phụ thuộc Room; đổi bảng chỉ sửa tầng data và hàm ánh xạ', 'App chạy nhanh hơn', 'Không cần viết DAO', 'Room bắt buộc phải tách'], answer: 0, explain: 'Đây là ranh giới giữa tầng data và domain (bài 15.4). Ở app nhỏ có người dùng chung một lớp, nhưng khi phỏng vấn nói được lý do tách là điểm cộng.' },
      ],
    },

    // ---------------------------------------------------------------- P1.3
    {
      id: 'p01-l03',
      milestone: 'kt1-m3',
      title: 'Repository và ViewModel danh sách: tìm không dấu, lọc danh mục',
      minutes: 60,
      prereq: ['p01-l02', 'c11-l04', 'c07-l04'],
      concepts: ['repository', 'combine', 'saved-state-handle', 'ui-state', 'search'],
      goals: [
        'Viết hàm lọc thuần: tìm không dấu, không phân biệt hoa thường, cả trong ghi chú; lọc theo danh mục',
        'Ghép dữ liệu Room với từ khóa và danh mục bằng combine, ra một UiState',
        'Giữ bộ lọc trong SavedStateHandle để xoay màn hình hay process death vẫn còn',
      ],
      sections: [
        {
          type: 'text',
          md: '**Repository** đứng giữa ViewModel và Room (bài 13.2). ViewModel chỉ biết `interface ChiTieuRepository`; bản thật dùng DAO và hàm ánh xạ của mốc 2, bản test là kho giả trong bộ nhớ.\n\n**Tìm kiếm không dấu.** Người dùng hay gõ "ca phe" để tìm "Cà phê sữa". Cách làm: đưa cả từ khóa lẫn tiêu đề về dạng **không dấu, chữ thường** rồi so bằng `contains`. Hàm `boDau` cho sẵn dùng `java.text.Normalizer` tách dấu ra khỏi chữ (á → a + dấu sắc) rồi bỏ dấu; riêng chữ đ phải đổi tay vì nó không phải "d + dấu".',
        },
        {
          type: 'text',
          md: '**Ba nguồn, một state.** Danh sách hiển thị phụ thuộc ba thứ: dữ liệu Room, từ khóa, danh mục đang chọn. `combine` (bài 7.4) chạy lại mỗi khi một trong ba đổi:\n```kotlin\nval uiState = combine(repo.theoDoi(), tuKhoa, danhMuc) { ds, q, dm ->\n    val loc = locChiTieu(ds, q, dm)\n    DanhSachUiState(ds = loc, tongTien = loc.sumOf { it.soTien }, tuKhoa = q, danhMuc = dm)\n}.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DanhSachUiState(dangTai = true))\n```\n**Bộ lọc nằm trong SavedStateHandle** (bài 11.4): `saved.getStateFlow("tuKhoa", "")` vừa là StateFlow để combine, vừa được hệ thống lưu lại khi app bị tắt nền. Muốn đổi thì gán `saved["tuKhoa"] = s`. Danh mục lưu bằng `name` (chuỗi) vì SavedStateHandle chỉ giữ được kiểu đơn giản.',
        },
        {
          type: 'tip',
          md: 'Tổng tiền tính trong ViewModel từ **danh sách đã lọc**, không tính trong Composable. Màn hình chỉ hiển thị `state.tongTien`; logic nằm ở chỗ test được bằng unit test.',
        },
      ],
      exercises: [
        {
          id: 'p01-l03-e1',
          kind: 'android',
          level: 2,
          title: 'Lọc khoản chi: không dấu, cả ghi chú, theo danh mục',
          prompt: 'Viết `locChiTieu(ds: List<ChiTieu>, tuKhoa: String, danhMuc: DanhMuc?): List<ChiTieu>` (giữ thứ tự ban đầu):\n- `danhMuc` khác `null` thì chỉ giữ khoản thuộc danh mục đó\n- từ khóa được **cắt khoảng trắng**; rỗng thì không lọc theo chữ\n- ngược lại giữ khoản có `tieuDe` **hoặc** `ghiChu` chứa từ khóa, so sánh sau khi cùng đưa qua `boDau(…)` (hàm cho sẵn: bỏ dấu và đổi chữ thường).',
          files: [{
            path: 'LocChiTieu.kt',
            starter: PKG + `fun locChiTieu(ds: List<ChiTieu>, tuKhoa: String, danhMuc: DanhMuc?): List<ChiTieu> {
    // Viết code ở đây
    return ds
}
`,
            solution: LOC_SOLUTION,
          }],
          support: [MODEL, BO_DAU],
          testCode: PKG + `import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private val ngay = LocalDate.of(2026, 11, 29)
  private val ds = listOf(
    ChiTieu(1, "Cà phê sữa", 25_000, DanhMuc.AN_UONG, ngay),
    ChiTieu(2, "Vé xe buýt", 7_000, DanhMuc.DI_LAI, ngay, ghiChu = "đi học"),
    ChiTieu(3, "Sách Kotlin", 120_000, DanhMuc.HOC_TAP, ngay, ghiChu = "nhà sách"),
    ChiTieu(4, "Bánh mì", 20_000, DanhMuc.AN_UONG, ngay, ghiChu = "đi đường"),
  )
  private fun ids(r: List<ChiTieu>) = r.map { it.id }

  @Test fun \`từ khóa rỗng và không chọn danh mục thì giữ nguyên\`() {
    assertEquals(listOf(1L, 2L, 3L, 4L), ids(locChiTieu(ds, "  ", null)))
  }

  @Test fun \`tìm không dấu, không phân biệt hoa thường\`() {
    assertEquals(listOf(1L), ids(locChiTieu(ds, "ca phe", null)))
    assertEquals(listOf(3L), ids(locChiTieu(ds, "KOTLIN", null)))
    assertEquals(listOf(1L), ids(locChiTieu(ds, "SỮA", null)))
  }

  @Test fun \`tìm cả trong ghi chú, từ khóa được cắt khoảng trắng\`() {
    assertEquals(listOf(2L, 4L), ids(locChiTieu(ds, " đi ", null)))
  }

  @Test fun \`lọc theo danh mục và kết hợp với từ khóa\`() {
    assertEquals(listOf(1L, 4L), ids(locChiTieu(ds, "", DanhMuc.AN_UONG)))
    assertEquals(listOf(4L), ids(locChiTieu(ds, "di", DanhMuc.AN_UONG)))
    assertTrue(locChiTieu(ds, "", DanhMuc.GIAI_TRI).isEmpty())
  }
}
`,
          hints: [
            'Chuẩn hóa từ khóa một lần: `val q = boDau(tuKhoa.trim())`.',
            'Điều kiện giữ: `(danhMuc == null || c.danhMuc == danhMuc) && (q.isEmpty() || boDau(c.tieuDe).contains(q) || boDau(c.ghiChu).contains(q))`.',
            '`filter` giữ nguyên thứ tự ban đầu, không cần sắp lại.',
          ],
        },
        {
          id: 'p01-l03-e2',
          kind: 'android',
          level: 3,
          title: 'ViewModel danh sách: combine và SavedStateHandle',
          prompt: 'Viết `DanhSachViewModel(repo: ChiTieuRepository, saved: SavedStateHandle) : ViewModel()` (interface, UiState, hai hằng khóa và `locChiTieu` cho sẵn):\n- `uiState: StateFlow<DanhSachUiState>` ghép `repo.theoDoi()`, `saved.getStateFlow(KHOA_TU_KHOA, "")` và `saved.getStateFlow<String?>(KHOA_DANH_MUC, null)` bằng `combine`; danh mục đổi từ chuỗi về enum bằng `DanhMuc.tuMa`; `ds` là danh sách đã lọc, `tongTien` là tổng của danh sách đã lọc, `dangTai = false`\n- `stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DanhSachUiState(dangTai = true))`\n- `onTuKhoa(s)` gán `saved[KHOA_TU_KHOA] = s`; `onChonDanhMuc(dm: DanhMuc?)` gán `saved[KHOA_DANH_MUC] = dm?.name`.',
          files: [{
            path: 'DanhSachViewModel.kt',
            starter: PKG + `import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

class DanhSachViewModel(
    private val repo: ChiTieuRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    val uiState: StateFlow<DanhSachUiState> = MutableStateFlow(DanhSachUiState(dangTai = true))

    fun onTuKhoa(s: String) { }

    fun onChonDanhMuc(dm: DanhMuc?) { }
}
`,
            solution: PKG + `import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

class DanhSachViewModel(
    private val repo: ChiTieuRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    val uiState: StateFlow<DanhSachUiState> = combine(
        repo.theoDoi(),
        saved.getStateFlow(KHOA_TU_KHOA, ""),
        saved.getStateFlow<String?>(KHOA_DANH_MUC, null),
    ) { ds, tuKhoa, maDanhMuc ->
        val danhMuc = maDanhMuc?.let { DanhMuc.tuMa(it) }
        val loc = locChiTieu(ds, tuKhoa, danhMuc)
        DanhSachUiState(ds = loc, tongTien = loc.sumOf { it.soTien }, tuKhoa = tuKhoa, danhMuc = danhMuc, dangTai = false)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DanhSachUiState(dangTai = true))

    fun onTuKhoa(s: String) {
        saved[KHOA_TU_KHOA] = s
    }

    fun onChonDanhMuc(dm: DanhMuc?) {
        saved[KHOA_DANH_MUC] = dm?.name
    }
}
`,
          }],
          support: [
            MODEL, BO_DAU, { path: 'LocChiTieu.kt', code: LOC_SOLUTION },
            { path: 'ChiTieuRepository.kt', code: REPO.code + `
const val KHOA_TU_KHOA = "tuKhoa"
const val KHOA_DANH_MUC = "danhMuc"

data class DanhSachUiState(
    val ds: List<ChiTieu> = emptyList(),
    val tongTien: Long = 0,
    val tuKhoa: String = "",
    val danhMuc: DanhMuc? = null,
    val dangTai: Boolean = false,
)
` },
          ],
          testCode: PKG + MAIN_RULE_IMPORTS + `import androidx.lifecycle.SavedStateHandle
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import org.junit.Assert.*
import org.junit.Test

${MAIN_RULE}
${REPO_GIA}
@OptIn(ExperimentalCoroutinesApi::class)
class BaiTest {
  @get:Rule val main = MainDispatcherRule()
  private val ngay = LocalDate.of(2026, 11, 29)
  private val mau = listOf(
    ChiTieu(1, "Cà phê sữa", 25_000, DanhMuc.AN_UONG, ngay),
    ChiTieu(2, "Vé xe buýt", 7_000, DanhMuc.DI_LAI, ngay),
    ChiTieu(3, "Bún bò", 40_000, DanhMuc.AN_UONG, ngay),
  )
  private fun TestScope.thu(vm: DanhSachViewModel) = backgroundScope.launch { vm.uiState.collect {} }

  @Test fun \`ban đầu đang tải, có người thu thì hiện đủ và tính tổng\`() = runTest {
    val vm = DanhSachViewModel(RepoGia(mau), SavedStateHandle())
    assertTrue(vm.uiState.value.dangTai)
    thu(vm); advanceUntilIdle()
    val s = vm.uiState.value
    assertFalse(s.dangTai)
    assertEquals(listOf(1L, 2L, 3L), s.ds.map { it.id })
    assertEquals(72_000L, s.tongTien)
  }

  @Test fun \`gõ từ khóa thì lọc, tổng chỉ tính khoản đang hiện\`() = runTest {
    val vm = DanhSachViewModel(RepoGia(mau), SavedStateHandle())
    thu(vm); advanceUntilIdle()
    vm.onTuKhoa("bun"); advanceUntilIdle()
    val s = vm.uiState.value
    assertEquals(listOf(3L), s.ds.map { it.id })
    assertEquals(40_000L, s.tongTien)
    assertEquals("bun", s.tuKhoa)
  }

  @Test fun \`chọn danh mục rồi bỏ chọn\`() = runTest {
    val vm = DanhSachViewModel(RepoGia(mau), SavedStateHandle())
    thu(vm); advanceUntilIdle()
    vm.onChonDanhMuc(DanhMuc.AN_UONG); advanceUntilIdle()
    assertEquals(listOf(1L, 3L), vm.uiState.value.ds.map { it.id })
    assertEquals(65_000L, vm.uiState.value.tongTien)
    assertEquals(DanhMuc.AN_UONG, vm.uiState.value.danhMuc)
    vm.onChonDanhMuc(null); advanceUntilIdle()
    assertEquals(3, vm.uiState.value.ds.size)
    assertNull(vm.uiState.value.danhMuc)
  }

  @Test fun \`bộ lọc nằm trong SavedStateHandle, process death vẫn giữ\`() = runTest {
    val h = SavedStateHandle()
    val vm = DanhSachViewModel(RepoGia(mau), h)
    vm.onTuKhoa("ve"); vm.onChonDanhMuc(DanhMuc.DI_LAI)
    assertEquals("ve", h.get<String>(KHOA_TU_KHOA))
    assertEquals("DI_LAI", h.get<String>(KHOA_DANH_MUC))
    val vm2 = DanhSachViewModel(RepoGia(mau), SavedStateHandle(mapOf(KHOA_TU_KHOA to "ve", KHOA_DANH_MUC to "DI_LAI")))
    thu(vm2); advanceUntilIdle()
    assertEquals(listOf(2L), vm2.uiState.value.ds.map { it.id })
    assertEquals(DanhMuc.DI_LAI, vm2.uiState.value.danhMuc)
  }

  @Test fun \`Room đổi dữ liệu thì danh sách tự cập nhật\`() = runTest {
    val repo = RepoGia(mau)
    val vm = DanhSachViewModel(repo, SavedStateHandle())
    thu(vm); advanceUntilIdle()
    repo.them(ChiTieu(tieuDe = "Trà sữa", soTien = 30_000, danhMuc = DanhMuc.AN_UONG, ngay = ngay)); advanceUntilIdle()
    assertEquals(4, vm.uiState.value.ds.size)
    assertEquals(102_000L, vm.uiState.value.tongTien)
  }
}
`,
          hints: [
            '`combine(a, b, c) { ds, tuKhoa, maDanhMuc -> … }` nhận ba Flow và một lambda ba tham số, trả về Flow mới; nối thêm `.stateIn(…)` để thành StateFlow.',
            'Danh mục lưu chuỗi: đọc bằng `saved.getStateFlow<String?>(KHOA_DANH_MUC, null)`, đổi về enum bằng `maDanhMuc?.let { DanhMuc.tuMa(it) }`; ghi bằng `saved[KHOA_DANH_MUC] = dm?.name`.',
            'Tổng phải tính trên danh sách **đã lọc**: `val loc = locChiTieu(ds, tuKhoa, danhMuc)` rồi `loc.sumOf { it.soTien }`.',
          ],
        },
        {
          id: 'p01-l03-e3',
          kind: 'task',
          level: 2,
          title: 'Màn danh sách thật: Repository, @HiltViewModel, ô tìm và nút danh mục',
          prompt: 'Nối các tầng trong project của bạn: Room → Repository → ViewModel → màn hình. Màn hình tạm chỉ cần ô tìm, hàng nút danh mục và danh sách chữ; mốc sau mới làm đẹp.',
          steps: [
            'Chép `ChiTieuRepository` (interface) và viết `class ChiTieuRepositoryRoom @Inject constructor(private val dao: ChiTieuDao) : ChiTieuRepository`, dùng `toDomain()`/`toEntity()` (ví dụ `dao.theoDoi().map { ds -> ds.map { it.toDomain() } }`). Nối bằng `@Binds @Singleton` trong một module (bài 15.2).',
            'Chép `boDau`, `locChiTieu`, `DanhSachViewModel` vào project; thêm `@HiltViewModel` và `@Inject constructor`. Hilt tự đưa `SavedStateHandle` vào ViewModel.',
            'Màn hình: `val vm: DanhSachViewModel = hiltViewModel()`, `val s by vm.uiState.collectAsStateWithLifecycle()`; `OutlinedTextField(value = s.tuKhoa, onValueChange = vm::onTuKhoa)`, một `Row` các nút danh mục (bấm lần nữa để bỏ chọn), rồi danh sách `Text`.',
            'Thêm tạm nút "Thêm mẫu" ghi vài khoản bằng `repo.them(…)` để có dữ liệu. Thử gõ "ca phe" tìm "Cà phê".',
            'Bật **Don\'t keep activities** trong Tùy chọn nhà phát triển, gõ từ khóa, về màn hình chính rồi mở lại app: từ khóa và danh mục vẫn còn. Nhớ tắt tùy chọn đó sau khi thử. Commit.',
          ],
          hints: [
            'Thiếu `hiltViewModel()`? Thêm thư viện `androidx.hilt:hilt-navigation-compose` (hoặc `hilt-lifecycle-viewmodel-compose` ở bản mới) như bài 15.2.',
            'Lỗi `[Dagger/MissingBinding] ChiTieuRepository`: bạn chưa viết `@Binds` nối interface với `ChiTieuRepositoryRoom`.',
          ],
        },
      ],
      quiz: [
        { q: '`combine(repo.theoDoi(), tuKhoa, danhMuc) { … }` chạy lại lambda khi nào?', options: ['Mỗi khi một trong ba Flow phát giá trị mới (sau khi cả ba đã có giá trị đầu)', 'Chỉ khi cả ba cùng đổi', 'Chỉ một lần lúc tạo ViewModel', 'Mỗi lần màn hình vẽ lại'], answer: 0, explain: 'Thêm một khoản chi trong Room hay gõ thêm một chữ đều cho ra state mới.' },
        { q: 'Vì sao từ khóa lưu trong SavedStateHandle thay vì một MutableStateFlow thường trong ViewModel?', options: ['ViewModel mất khi process bị tắt nền; SavedStateHandle được hệ thống lưu lại', 'MutableStateFlow không dùng được với combine', 'SavedStateHandle nhanh hơn', 'Để chia sẻ giữa các app'], answer: 0, explain: 'Xoay màn hình thì ViewModel còn, nhưng process death thì không; chỉ SavedStateHandle sống qua được (bài 11.4).' },
        { q: 'Tìm "ca phe" ra "Cà phê sữa" nhờ đâu?', options: ['Cả từ khóa và tiêu đề đều được bỏ dấu, đổi chữ thường trước khi so', 'contains tự bỏ dấu', 'Room tìm không dấu sẵn', 'Bàn phím tự thêm dấu'], answer: 0, explain: 'Hai bên phải cùng chuẩn hóa. Chỉ chuẩn hóa một bên thì "SỮA" và "sữa" vẫn không khớp.' },
        { q: '`SharingStarted.WhileSubscribed(5_000)` có lợi gì khi xoay màn hình?', options: ['Màn hình biến mất chưa tới 5 giây nên Flow không bị dừng rồi truy vấn lại', 'Màn hình chờ 5 giây mới hiện', 'Room lưu cache 5 giây', 'Không có tác dụng khi xoay'], answer: 0, explain: 'Hết 5 giây không ai thu (app vào nền lâu) thì mới dừng, đỡ tốn pin.' },
      ],
    },

    // ---------------------------------------------------------------- P1.4
    {
      id: 'p01-l04',
      milestone: 'kt1-m4',
      title: 'Màn danh sách: nhóm theo ngày, thẻ tổng tháng, xóa có Hoàn tác',
      minutes: 70,
      prereq: ['p01-l03', 'c10-l04'],
      concepts: ['lazy-column', 'group-by-date', 'empty-state', 'undo-delete', 'snackbar'],
      goals: [
        'Nhóm khoản chi theo ngày, đặt tiêu đề "Hôm nay", "Hôm qua" hoặc ngày tháng',
        'Vẽ danh sách bằng LazyColumn có key ổn định, thẻ tổng tháng và trạng thái rỗng',
        'Xóa có Hoàn tác: ViewModel nhớ khoản vừa xóa, Snackbar cho bấm khôi phục',
      ],
      sections: [
        {
          type: 'text',
          md: '**Bố cục màn danh sách:**\n1. Thẻ tổng quan ở đầu: "Tháng này: 1.250.000 đ".\n2. Mỗi ngày một tiêu đề kèm tổng của ngày đó: "Hôm nay · 65.000 đ".\n3. Các khoản của ngày: tên, danh mục, số tiền, nút thùng rác.\n4. Chưa có khoản nào thì thay cả danh sách bằng **trạng thái rỗng**: một câu chỉ cho người dùng việc tiếp theo ("Bấm + để thêm khoản chi đầu tiên"). Màn trắng trơn làm người dùng tưởng app lỗi.\n\nPhần nhóm theo ngày là logic thuần (`groupBy` + sắp xếp), nên viết thành hàm riêng và test bằng JUnit thường; Composable chỉ vẽ.',
        },
        {
          type: 'text',
          md: '**Xóa có Hoàn tác** gồm hai nửa:\n- **ViewModel**: `xoa(c)` xóa trong Room ngay và nhớ `c` trong `vuaXoa: StateFlow<ChiTieu?>`; `hoanTac()` thêm lại đúng `c` (giữ id cũ, mốc 2 đã nói Room giữ id) rồi xóa trí nhớ; `daDongThongBao()` khi Snackbar tự tắt.\n- **Màn hình**: thấy `vuaXoa` khác null thì hiện Snackbar có nút "Hoàn tác".\n\nHai mảnh Compose mới, nhỏ: `SnackbarHostState` (nơi hiện Snackbar, gắn vào `Scaffold(snackbarHost = …)`) và `LaunchedEffect(khóa) { … }`: chạy một coroutine gắn với màn hình, chạy lại khi `khóa` đổi. `showSnackbar` là hàm suspend, chờ tới khi người dùng bấm nút hoặc Snackbar tự tắt.',
        },
        {
          type: 'example',
          title: 'Snackbar Hoàn tác trong màn danh sách',
          code: 'val snackbar = remember { SnackbarHostState() }\nval vuaXoa by vm.vuaXoa.collectAsStateWithLifecycle()\n\nLaunchedEffect(vuaXoa) {                       // chạy lại mỗi khi có khoản mới bị xóa\n    val c = vuaXoa ?: return@LaunchedEffect\n    val kq = snackbar.showSnackbar("Đã xóa ${c.tieuDe}", actionLabel = "Hoàn tác", duration = SnackbarDuration.Short)\n    if (kq == SnackbarResult.ActionPerformed) vm.hoanTac() else vm.daDongThongBao()\n}\n\nScaffold(snackbarHost = { SnackbarHost(snackbar) }, /* topBar, FAB như mốc 1 */) { p ->\n    ManHinhDanhSach(nhom, tongThang, onMo = …, onXoa = vm::xoa, modifier = Modifier.padding(p))\n}',
        },
        {
          type: 'tip',
          md: '`items(ds, key = { it.id })`: key ổn định giúp Compose biết dòng nào là dòng nào khi danh sách đổi (xóa một dòng ở giữa không làm các dòng sau vẽ lại từ đầu). Mọi key trong cùng một LazyColumn phải khác nhau, nên tiêu đề ngày dùng key dạng `"ngay-2026-11-29"`.',
        },
      ],
      exercises: [
        {
          id: 'p01-l04-e1',
          kind: 'android',
          level: 2,
          title: 'Nhóm khoản chi theo ngày',
          prompt: '`data class NhomNgay(ngay, tieuDe, tong, ds)` đã có. Viết:\n- `tieuDeNgay(ngay: LocalDate, homNay: LocalDate): String`: `"Hôm nay"`, `"Hôm qua"`, còn lại dạng `"dd/MM/yyyy"` (ví dụ `"05/01/2026"`, dùng `DateTimeFormatter.ofPattern("dd/MM/yyyy")`)\n- `nhomTheoNgay(ds: List<ChiTieu>, homNay: LocalDate): List<NhomNgay>`: mỗi ngày một nhóm, **ngày mới trước**; trong nhóm giữ thứ tự ban đầu; `tong` là tổng tiền của ngày.',
          files: [{
            path: 'NhomTheoNgay.kt',
            starter: PKG + `import java.time.LocalDate
import java.time.format.DateTimeFormatter

data class NhomNgay(val ngay: LocalDate, val tieuDe: String, val tong: Long, val ds: List<ChiTieu>)

fun tieuDeNgay(ngay: LocalDate, homNay: LocalDate): String {
    // Viết code ở đây
    return ngay.toString()
}

fun nhomTheoNgay(ds: List<ChiTieu>, homNay: LocalDate): List<NhomNgay> {
    // Viết code ở đây
    return emptyList()
}
`,
            solution: NHOM_SOLUTION,
          }],
          support: [MODEL],
          testCode: PKG + `import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private val homNay = LocalDate.of(2026, 11, 29)
  private fun ct(id: Long, tien: Long, ngay: LocalDate) = ChiTieu(id, "Khoản $id", tien, DanhMuc.KHAC, ngay)
  private val ds = listOf(
    ct(1, 10_000, LocalDate.of(2026, 11, 27)),
    ct(2, 20_000, homNay),
    ct(3, 5_000, LocalDate.of(2026, 11, 27)),
    ct(4, 1_000, homNay.minusDays(1)),
  )

  @Test fun \`tiêu đề Hôm nay, Hôm qua, còn lại ngày tháng năm\`() {
    assertEquals("Hôm nay", tieuDeNgay(homNay, homNay))
    assertEquals("Hôm qua", tieuDeNgay(LocalDate.of(2026, 11, 28), homNay))
    assertEquals("05/01/2026", tieuDeNgay(LocalDate.of(2026, 1, 5), homNay))
    assertEquals("01/12/2026", tieuDeNgay(LocalDate.of(2026, 12, 1), homNay))
  }

  @Test fun \`nhóm theo ngày, ngày mới trước, trong nhóm giữ thứ tự\`() {
    val r = nhomTheoNgay(ds, homNay)
    assertEquals(listOf("Hôm nay", "Hôm qua", "27/11/2026"), r.map { it.tieuDe })
    assertEquals(listOf(1L, 3L), r[2].ds.map { it.id })
    assertEquals(LocalDate.of(2026, 11, 27), r[2].ngay)
  }

  @Test fun \`tổng từng ngày\`() {
    assertEquals(listOf(20_000L, 1_000L, 15_000L), nhomTheoNgay(ds, homNay).map { it.tong })
  }

  @Test fun \`danh sách rỗng thì không có nhóm\`() {
    assertTrue(nhomTheoNgay(emptyList(), homNay).isEmpty())
  }
}
`,
          hints: [
            '`when (ngay) { homNay -> "Hôm nay"; homNay.minusDays(1) -> "Hôm qua"; else -> ngay.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) }`.',
            '`ds.groupBy { it.ngay }` cho Map ngày → danh sách (giữ thứ tự trong từng nhóm); lấy `.entries.sortedByDescending { it.key }` để ngày mới trước.',
            'Mỗi entry thành một nhóm: `.map { (ngay, cac) -> NhomNgay(ngay, tieuDeNgay(ngay, homNay), cac.sumOf { it.soTien }, cac) }`.',
          ],
        },
        {
          id: 'p01-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Vẽ màn danh sách bằng LazyColumn',
          prompt: 'Viết `ManHinhDanhSach(nhom: List<NhomNgay>, tongThang: Long, onMo: (Long) -> Unit, onXoa: (ChiTieu) -> Unit, modifier: Modifier = Modifier)` (không giữ state):\n- `nhom` rỗng: chỉ hiện `"Bấm + để thêm khoản chi đầu tiên"`\n- ngược lại một `LazyColumn`:\n  - đầu tiên là thẻ (`Card`) chữ `"Tháng này: <dinhDangTien(tongThang)>"`\n  - mỗi nhóm: dòng tiêu đề `"<tieuDe> · <dinhDangTien(tong)>"`, rồi từng khoản (dùng `items(…, key = { it.id })`)\n  - mỗi khoản: tên, `danhMuc.tenHienThi`, số tiền đã định dạng; bấm vào dòng gọi `onMo(id)`; nút `IconButton` có `Modifier.testTag("xoa-<id>")` gọi `onXoa(khoản)`.',
          files: [{
            path: 'ManHinhDanhSach.kt',
            starter: PKG + DANH_SACH_UI_IMPORTS + `
@Composable
fun ManHinhDanhSach(
    nhom: List<NhomNgay>,
    tongThang: Long,
    onMo: (Long) -> Unit,
    onXoa: (ChiTieu) -> Unit,
    modifier: Modifier = Modifier,
) {
    // Trạng thái rỗng, rồi LazyColumn: thẻ tổng tháng, tiêu đề ngày, từng khoản
    Text("Danh sách", modifier)
}
`,
            solution: PKG + DANH_SACH_UI_IMPORTS + `
@Composable
fun ManHinhDanhSach(
    nhom: List<NhomNgay>,
    tongThang: Long,
    onMo: (Long) -> Unit,
    onXoa: (ChiTieu) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (nhom.isEmpty()) {
        Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Bấm + để thêm khoản chi đầu tiên")
        }
        return
    }
    LazyColumn(modifier.fillMaxSize()) {
        item(key = "tong-thang") {
            Card(Modifier.fillMaxWidth().padding(16.dp)) {
                Text("Tháng này: \${dinhDangTien(tongThang)}", Modifier.padding(16.dp), style = MaterialTheme.typography.titleMedium)
            }
        }
        nhom.forEach { n ->
            item(key = "ngay-\${n.ngay}") {
                Text(
                    "\${n.tieuDe} · \${dinhDangTien(n.tong)}",
                    Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                    style = MaterialTheme.typography.labelLarge,
                )
            }
            items(n.ds, key = { it.id }) { c ->
                Row(
                    Modifier.fillMaxWidth().clickable { onMo(c.id) }.padding(horizontal = 16.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(c.tieuDe)
                        Text(c.danhMuc.tenHienThi, style = MaterialTheme.typography.bodySmall)
                    }
                    Text(dinhDangTien(c.soTien))
                    IconButton(onClick = { onXoa(c) }, modifier = Modifier.testTag("xoa-\${c.id}")) {
                        Icon(Icons.Filled.Delete, contentDescription = "Xóa \${c.tieuDe}")
                    }
                }
            }
        }
    }
}
`,
          }],
          support: [MODEL, { path: 'NhomTheoNgay.kt', code: NHOM_SOLUTION }],
          testCode: PKG + `import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
  private val homNay = LocalDate.of(2026, 11, 29)
  private val ds = listOf(
    ChiTieu(1, "Cà phê sữa", 25_000, DanhMuc.AN_UONG, homNay),
    ChiTieu(2, "Vé xe buýt", 7_000, DanhMuc.DI_LAI, homNay.minusDays(1)),
  )

  @Test fun \`chưa có khoản nào thì hiện hướng dẫn\`() {
    compose.setContent { ManHinhDanhSach(emptyList(), 0, onMo = {}, onXoa = {}) }
    compose.onNodeWithText("Bấm + để thêm khoản chi đầu tiên").assertIsDisplayed()
  }

  @Test fun \`có thẻ tổng tháng, tiêu đề ngày kèm tổng và từng khoản\`() {
    compose.setContent { ManHinhDanhSach(nhomTheoNgay(ds, homNay), 32_000, onMo = {}, onXoa = {}) }
    compose.onNodeWithText("Tháng này: 32.000 đ").assertIsDisplayed()
    compose.onNodeWithText("Hôm nay · 25.000 đ").assertIsDisplayed()
    compose.onNodeWithText("Hôm qua · 7.000 đ").assertIsDisplayed()
    compose.onNodeWithText("Vé xe buýt").assertIsDisplayed()
    compose.onNodeWithText("Đi lại").assertIsDisplayed()
    compose.onNodeWithText("Bấm + để thêm khoản chi đầu tiên").assertDoesNotExist()
  }

  @Test fun \`bấm dòng thì mở đúng id, bấm thùng rác thì xóa đúng khoản\`() {
    var mo = -1L
    var xoa: ChiTieu? = null
    compose.setContent { ManHinhDanhSach(nhomTheoNgay(ds, homNay), 32_000, onMo = { mo = it }, onXoa = { xoa = it }) }
    compose.onNodeWithText("Cà phê sữa").performClick()
    compose.onNodeWithTag("xoa-2").performClick()
    compose.runOnIdle {
      assertEquals(1L, mo)
      assertEquals(2L, xoa?.id)
    }
  }
}
`,
          hints: [
            'Trạng thái rỗng: `if (nhom.isEmpty()) { Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text(…) }; return }`.',
            'Trong `LazyColumn { … }`: `item(key = "tong-thang") { Card { … } }`, rồi `nhom.forEach { n -> item(key = "ngay-${n.ngay}") { … }; items(n.ds, key = { it.id }) { c -> … } }`.',
            'Dòng bấm được: `Row(Modifier.fillMaxWidth().clickable { onMo(c.id) })`; nút xóa: `IconButton(onClick = { onXoa(c) }, modifier = Modifier.testTag("xoa-${c.id}")) { Icon(Icons.Filled.Delete, contentDescription = …) }`.',
          ],
        },
        {
          id: 'p01-l04-e3',
          kind: 'android',
          level: 3,
          title: 'Xóa có Hoàn tác trong ViewModel',
          prompt: 'Viết `XoaChiTieuViewModel(repo: ChiTieuRepository) : ViewModel()` (phần xóa của màn danh sách; trong project bạn gộp vào `DanhSachViewModel`):\n- `vuaXoa: StateFlow<ChiTieu?>` chỉ đọc, ban đầu `null`\n- `xoa(c)`: trong `viewModelScope.launch` gọi `repo.xoa(c)` rồi đặt `vuaXoa = c` (xóa khoản khác khi Snackbar cũ chưa tắt thì `vuaXoa` là khoản mới)\n- `hoanTac()`: nếu `vuaXoa` khác null thì đặt lại `null` và gọi `repo.them(c)` với **đúng** khoản đó (giữ id cũ); null thì không làm gì\n- `daDongThongBao()`: đặt `vuaXoa = null`.',
          files: [{
            path: 'XoaChiTieuViewModel.kt',
            starter: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class XoaChiTieuViewModel(private val repo: ChiTieuRepository) : ViewModel() {
    val vuaXoa: StateFlow<ChiTieu?> = MutableStateFlow(null)

    fun xoa(c: ChiTieu) { }

    fun hoanTac() { }

    fun daDongThongBao() { }
}
`,
            solution: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class XoaChiTieuViewModel(private val repo: ChiTieuRepository) : ViewModel() {
    private val _vuaXoa = MutableStateFlow<ChiTieu?>(null)
    val vuaXoa: StateFlow<ChiTieu?> = _vuaXoa.asStateFlow()

    fun xoa(c: ChiTieu) {
        viewModelScope.launch {
            repo.xoa(c)
            _vuaXoa.value = c
        }
    }

    fun hoanTac() {
        val c = _vuaXoa.value ?: return
        _vuaXoa.value = null
        viewModelScope.launch { repo.them(c) }
    }

    fun daDongThongBao() {
        _vuaXoa.value = null
    }
}
`,
          }],
          support: [MODEL, REPO],
          testCode: PKG + MAIN_RULE_IMPORTS + `import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Test

${MAIN_RULE}
${REPO_GIA}
class BaiTest {
  @get:Rule val main = MainDispatcherRule()
  private val a = ChiTieu(1, "Cà phê", 25_000, DanhMuc.AN_UONG, LocalDate.of(2026, 11, 29), ghiChu = "sáng", ghim = true)
  private val b = ChiTieu(2, "Vé xe", 7_000, DanhMuc.DI_LAI, LocalDate.of(2026, 11, 28))

  @Test fun \`xóa thì mất khỏi kho và nhớ khoản vừa xóa\`() {
    val repo = RepoGia(listOf(a, b))
    val vm = XoaChiTieuViewModel(repo)
    assertNull(vm.vuaXoa.value)
    vm.xoa(a)
    assertEquals(listOf(b), repo.du.value)
    assertEquals(a, vm.vuaXoa.value)
  }

  @Test fun \`hoàn tác thêm lại đúng khoản, giữ id cũ\`() {
    val repo = RepoGia(listOf(a, b))
    val vm = XoaChiTieuViewModel(repo)
    vm.xoa(a)
    vm.hoanTac()
    assertEquals(setOf(a, b), repo.du.value.toSet())
    assertNull(vm.vuaXoa.value)
  }

  @Test fun \`chưa xóa gì thì hoàn tác không làm gì\`() {
    val repo = RepoGia(listOf(a))
    XoaChiTieuViewModel(repo).hoanTac()
    assertEquals(0, repo.soLanThem)
  }

  @Test fun \`xóa liền hai khoản thì chỉ hoàn tác khoản sau\`() {
    val repo = RepoGia(listOf(a, b))
    val vm = XoaChiTieuViewModel(repo)
    vm.xoa(a); vm.xoa(b)
    assertEquals(b, vm.vuaXoa.value)
    vm.hoanTac()
    assertEquals(listOf(b), repo.du.value)
  }

  @Test fun \`Snackbar tự tắt thì không hoàn tác được nữa\`() {
    val repo = RepoGia(listOf(a))
    val vm = XoaChiTieuViewModel(repo)
    vm.xoa(a)
    vm.daDongThongBao()
    vm.hoanTac()
    assertNull(vm.vuaXoa.value)
    assertTrue(repo.du.value.isEmpty())
    assertEquals(0, repo.soLanThem)
  }
}
`,
          hints: [
            'Giữ riêng bản sửa được: `private val _vuaXoa = MutableStateFlow<ChiTieu?>(null)` và `val vuaXoa: StateFlow<ChiTieu?> = _vuaXoa.asStateFlow()`.',
            'Hoàn tác: `val c = _vuaXoa.value ?: return` (không có thì thoát), `_vuaXoa.value = null`, rồi `viewModelScope.launch { repo.them(c) }`.',
            'Không tạo khoản mới (`c.copy(id = 0)`) khi hoàn tác: thêm lại đúng `c` để khoản chi về đúng id cũ.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao `items(ds, key = { it.id })` lại quan trọng?', options: ['Compose nhận ra từng dòng khi danh sách đổi, xóa dòng giữa không làm sai state các dòng sau', 'Bắt buộc phải có, thiếu là lỗi biên dịch', 'Giúp sắp xếp danh sách', 'Để Room biết dòng nào đã hiển thị'], answer: 0, explain: 'Không có key, Compose ghép state theo vị trí: xóa dòng 2 thì state của dòng 3 bị gán cho dòng mới ở vị trí 2.' },
        { q: 'Hoàn tác bằng cách `repo.them(c)` với đúng `c` cũ (giữ id) có lợi gì?', options: ['Khoản chi trở về như trước, mọi chỗ tham chiếu theo id vẫn đúng', 'Room chạy nhanh hơn', 'Không cần viết DAO', 'Để Snackbar tắt sớm'], answer: 0, explain: 'Tạo khoản mới với id mới thì trông giống nhưng thật ra là bản ghi khác.' },
        { q: 'Vì sao ViewModel giữ `vuaXoa` thay vì một biến `remember` trong Composable?', options: ['Xoay màn hình không mất, và test được bằng unit test', 'Composable không giữ được object', 'remember không dùng với Snackbar được', 'Để Room tự biết'], answer: 0, explain: 'Quyết định "có thể hoàn tác khoản nào" là logic, thuộc về ViewModel; màn hình chỉ hiển thị.' },
        { q: '`LaunchedEffect(vuaXoa) { … }` chạy khi nào?', options: ['Khi màn hình xuất hiện và mỗi lần vuaXoa đổi giá trị', 'Mỗi lần vẽ lại màn hình', 'Chỉ một lần trong đời app', 'Khi người dùng bấm Hoàn tác'], answer: 0, explain: 'Khóa đổi thì coroutine cũ bị hủy và chạy lại với giá trị mới.' },
      ],
    },

    // ---------------------------------------------------------------- P1.5
    {
      id: 'p01-l05',
      milestone: 'kt1-m5',
      title: 'Điều hướng và màn Thêm/Sửa có kiểm tra dữ liệu',
      minutes: 70,
      prereq: ['p01-l04', 'c12-l02', 'c15-l03'],
      concepts: ['navigation-compose', 'form-validation', 'edit-screen', 'launch-single-top', 'saved-state-handle'],
      goals: [
        'Một màn dùng chung cho Thêm và Sửa: route có id tùy chọn',
        'ViewModel giữ state của form, kiểm tra dữ liệu, báo lỗi dưới từng ô',
        'Sơ đồ điều hướng sạch: lưu xong quay về, mở Thống kê không chồng màn',
      ],
      sections: [
        {
          type: 'text',
          md: '**Ba đích của app:**\n```kotlin\n@Serializable object DanhSach\n@Serializable data class SuaChiTieu(val id: Long? = null)   // null = thêm mới\n@Serializable object ThongKe\n```\nThêm và Sửa dùng **chung một màn**: khác nhau ở chỗ có id hay không. ViewModel của màn này đọc `id` từ `SavedStateHandle`: Navigation đặt các tham số của route vào đó theo đúng tên thuộc tính (`"id"`), Hilt đưa SavedStateHandle vào ViewModel (bài 11.4, 12.1).',
        },
        {
          type: 'text',
          md: '**State của form nằm trong ViewModel:** chữ đang gõ, danh mục đang chọn, lỗi của từng ô, đang sửa hay thêm, đã lưu chưa. Màn hình chỉ vẽ `uiState` và gọi `onTieuDe`, `onSoTien`, `luu`.\n\nQuy tắc kiểm tra:\n- tên trống (hoặc toàn khoảng trắng) → lỗi dưới ô tên\n- số tiền đọc bằng cách bỏ khoảng trắng và dấu chấm ngăn nghìn (`"35.000"` → 35000); không phải số, hoặc ≤ 0 → lỗi dưới ô tiền\n- gõ lại vào ô nào thì xóa lỗi của ô đó (người dùng đang sửa, đừng la tiếp)\n- có lỗi thì **không** ghi gì xuống Room.\n\nLưu xong ViewModel đặt `daLuu = true`; màn hình thấy vậy thì gọi `onLuuXong()` để quay về (`popBackStack()`).',
        },
        {
          type: 'example',
          title: 'Hilt và tham số không tiêm được',
          code: '// Test cần truyền "hôm nay" cố định, nhưng Hilt không biết tạo () -> LocalDate.\n// Cách gọn: constructor chính có đủ tham số cho test, constructor phụ có @Inject cho Hilt.\n@HiltViewModel\nclass SuaChiTieuViewModel(\n    private val repo: ChiTieuRepository,\n    saved: SavedStateHandle,\n    private val homNay: () -> LocalDate,\n) : ViewModel() {\n    @Inject constructor(repo: ChiTieuRepository, saved: SavedStateHandle) :\n        this(repo, saved, { LocalDate.now() })\n    // …\n}',
        },
        {
          type: 'tip',
          md: 'Ô số tiền nên mở bàn phím số: `OutlinedTextField(…, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), isError = s.loiSoTien != null, supportingText = { s.loiSoTien?.let { Text(it) } })`. `isError` tô đỏ viền, `supportingText` là dòng chữ nhỏ dưới ô.',
        },
      ],
      exercises: [
        {
          id: 'p01-l05-e1',
          kind: 'android',
          level: 3,
          title: 'ViewModel màn Thêm/Sửa có kiểm tra dữ liệu',
          prompt: 'Viết `SuaChiTieuViewModel(repo: ChiTieuRepository, saved: SavedStateHandle, homNay: () -> LocalDate = { LocalDate.now() })` (`SuaUiState` cho sẵn):\n- `id = saved.get<Long>("id")`; `null` là thêm mới. `uiState.dangSua = (id != null)` ngay từ đầu.\n- có id: trong `init` tải `repo.theoId(id)` rồi điền `tieuDe`, `soTien` (dạng `soTien.toString()`), `danhMuc`\n- `onTieuDe(s)`, `onSoTien(s)`: cập nhật chữ và **xóa lỗi của ô đó**; `onDanhMuc(d)`\n- `luu()`: tên trống → `loiTieuDe = "Nhập tên khoản chi"`; số tiền (bỏ khoảng trắng và dấu chấm rồi `toLongOrNull()`) là null hoặc ≤ 0 → `loiSoTien = "Số tiền phải là số lớn hơn 0"`; có lỗi thì dừng. Hợp lệ: thêm mới `ChiTieu(tieuDe = tên đã trim, soTien, danhMuc, ngay = homNay())`, hoặc sửa bằng `banCu.copy(tieuDe, soTien, danhMuc)` (giữ ngày, ghi chú, ghim); xong đặt `daLuu = true`.',
          files: [{
            path: 'SuaChiTieuViewModel.kt',
            starter: PKG + `import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class SuaChiTieuViewModel(
    private val repo: ChiTieuRepository,
    saved: SavedStateHandle,
    private val homNay: () -> LocalDate = { LocalDate.now() },
) : ViewModel() {
    private val _ui = MutableStateFlow(SuaUiState())
    val uiState: StateFlow<SuaUiState> = _ui.asStateFlow()

    fun onTieuDe(s: String) { _ui.update { it.copy(tieuDe = s) } }
    fun onSoTien(s: String) { _ui.update { it.copy(soTien = s) } }
    fun onDanhMuc(d: DanhMuc) { _ui.update { it.copy(danhMuc = d) } }

    fun luu() {
        // Kiểm tra rồi thêm mới hoặc sửa
    }
}
`,
            solution: PKG + `import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

fun docSoTien(chu: String): Long? = chu.trim().replace(".", "").replace(" ", "").toLongOrNull()

class SuaChiTieuViewModel(
    private val repo: ChiTieuRepository,
    saved: SavedStateHandle,
    private val homNay: () -> LocalDate = { LocalDate.now() },
) : ViewModel() {
    private val id: Long? = saved.get<Long>("id")
    private var banCu: ChiTieu? = null
    private val _ui = MutableStateFlow(SuaUiState(dangSua = id != null))
    val uiState: StateFlow<SuaUiState> = _ui.asStateFlow()

    init {
        if (id != null) {
            viewModelScope.launch {
                val c = repo.theoId(id) ?: return@launch
                banCu = c
                _ui.update { it.copy(tieuDe = c.tieuDe, soTien = c.soTien.toString(), danhMuc = c.danhMuc) }
            }
        }
    }

    fun onTieuDe(s: String) { _ui.update { it.copy(tieuDe = s, loiTieuDe = null) } }
    fun onSoTien(s: String) { _ui.update { it.copy(soTien = s, loiSoTien = null) } }
    fun onDanhMuc(d: DanhMuc) { _ui.update { it.copy(danhMuc = d) } }

    fun luu() {
        val s = _ui.value
        val tien = docSoTien(s.soTien)
        val loiTen = if (s.tieuDe.isBlank()) "Nhập tên khoản chi" else null
        val loiTien = if (tien == null || tien <= 0) "Số tiền phải là số lớn hơn 0" else null
        if (tien == null || loiTen != null || loiTien != null) {
            _ui.update { it.copy(loiTieuDe = loiTen, loiSoTien = loiTien) }
            return
        }
        viewModelScope.launch {
            val cu = banCu
            if (cu == null) {
                repo.them(ChiTieu(tieuDe = s.tieuDe.trim(), soTien = tien, danhMuc = s.danhMuc, ngay = homNay()))
            } else {
                repo.sua(cu.copy(tieuDe = s.tieuDe.trim(), soTien = tien, danhMuc = s.danhMuc))
            }
            _ui.update { it.copy(daLuu = true) }
        }
    }
}
`,
          }],
          support: [MODEL, REPO, {
            path: 'SuaUiState.kt',
            code: PKG + `data class SuaUiState(
    val tieuDe: String = "",
    val soTien: String = "",          // giữ nguyên chữ người dùng gõ, kể cả khi đang sai
    val danhMuc: DanhMuc = DanhMuc.AN_UONG,
    val loiTieuDe: String? = null,
    val loiSoTien: String? = null,
    val dangSua: Boolean = false,     // true: sửa khoản có sẵn; false: thêm mới
    val daLuu: Boolean = false,       // true: màn hình quay về danh sách
)
`,
          }],
          testCode: PKG + MAIN_RULE_IMPORTS + `import androidx.lifecycle.SavedStateHandle
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Test

${MAIN_RULE}
${REPO_GIA}
class BaiTest {
  @get:Rule val main = MainDispatcherRule()
  private val homNay = LocalDate.of(2026, 11, 29)
  private fun vm(repo: RepoGia, id: Long? = null) =
    SuaChiTieuViewModel(repo, if (id == null) SavedStateHandle() else SavedStateHandle(mapOf("id" to id)), { homNay })

  @Test fun \`thêm mới hợp lệ thì cắt khoảng trắng, đọc số có dấu chấm, lấy ngày hôm nay\`() {
    val repo = RepoGia(emptyList())
    val v = vm(repo)
    assertFalse(v.uiState.value.dangSua)
    v.onTieuDe("  Trà sữa "); v.onSoTien("35.000"); v.onDanhMuc(DanhMuc.AN_UONG)
    v.luu()
    assertEquals(listOf(ChiTieu(1, "Trà sữa", 35_000, DanhMuc.AN_UONG, homNay)), repo.du.value)
    assertTrue(v.uiState.value.daLuu)
  }

  @Test fun \`dữ liệu sai thì báo lỗi dưới từng ô và không lưu\`() {
    val repo = RepoGia(emptyList())
    val v = vm(repo)
    v.onTieuDe("   "); v.onSoTien("12k")
    v.luu()
    val s = v.uiState.value
    assertEquals("Nhập tên khoản chi", s.loiTieuDe)
    assertEquals("Số tiền phải là số lớn hơn 0", s.loiSoTien)
    assertFalse(s.daLuu)
    assertTrue(repo.du.value.isEmpty())
    v.onTieuDe("Nước"); v.onSoTien("0")
    v.luu()
    assertNull(v.uiState.value.loiTieuDe)
    assertEquals("Số tiền phải là số lớn hơn 0", v.uiState.value.loiSoTien)
    assertEquals(0, repo.soLanThem)
  }

  @Test fun \`gõ lại vào ô nào thì xóa lỗi của ô đó\`() {
    val v = vm(RepoGia(emptyList()))
    v.luu()
    v.onTieuDe("A")
    assertNull(v.uiState.value.loiTieuDe)
    assertNotNull(v.uiState.value.loiSoTien)
    v.onSoTien("1")
    assertNull(v.uiState.value.loiSoTien)
  }

  @Test fun \`mở để sửa thì điền sẵn, lưu thì sửa đúng bản ghi và giữ ngày, ghi chú\`() {
    val cu = ChiTieu(5, "Sách", 120_000, DanhMuc.HOC_TAP, LocalDate.of(2026, 11, 1), ghiChu = "Kotlin", ghim = true)
    val repo = RepoGia(listOf(cu))
    val v = vm(repo, 5)
    val s = v.uiState.value
    assertTrue(s.dangSua)
    assertEquals("Sách", s.tieuDe)
    assertEquals("120000", s.soTien)
    assertEquals(DanhMuc.HOC_TAP, s.danhMuc)
    v.onSoTien("99.000")
    v.luu()
    assertEquals(listOf(cu.copy(soTien = 99_000)), repo.du.value)
    assertEquals(0, repo.soLanThem)
    assertTrue(v.uiState.value.daLuu)
  }
}
`,
          hints: [
            'Đọc số: `fun docSoTien(chu: String): Long? = chu.trim().replace(".", "").replace(" ", "").toLongOrNull()`.',
            'Sau `if (tien == null || loiTen != null || loiTien != null) { …; return }` thì Kotlin biết `tien` không null (smart cast), dùng thẳng trong `viewModelScope.launch { … }`.',
            'Nhớ bản gốc khi tải: `private var banCu: ChiTieu? = null`. Lúc lưu, `banCu == null` thì `repo.them(…)`, ngược lại `repo.sua(banCu.copy(…))` để giữ ngày, ghi chú, ghim.',
          ],
        },
        {
          id: 'p01-l05-e2',
          kind: 'android',
          level: 3,
          title: 'Sơ đồ điều hướng của app chi tiêu',
          prompt: 'Ba route và ba màn tạm (không state) đã cho sẵn ở `ManHinhTam.kt`. Viết:\n- `fun NavController.moThongKe()`: `navigate(ThongKe) { launchSingleTop = true }`\n- `AppChiTieu(nav: NavHostController)`: `NavHost` bắt đầu ở `DanhSach`:\n  - `DanhSach`: `onThem` mở `SuaChiTieu()` (id null), `onMo(id)` mở `SuaChiTieu(id)`, `onThongKe` gọi `nav.moThongKe()`\n  - `SuaChiTieu`: đọc id bằng `toRoute<SuaChiTieu>()`, `onLuuXong` gọi `nav.popBackStack()`\n  - `ThongKe`: `onThongKe` cũng gọi `nav.moThongKe()` (bấm nhiều lần không được chồng màn).',
          files: [{
            path: 'AppChiTieu.kt',
            starter: PKG + `import androidx.compose.runtime.Composable
import androidx.navigation.NavController
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.toRoute

fun NavController.moThongKe() {
    // navigate(ThongKe) { … }
}

@Composable
fun AppChiTieu(nav: NavHostController) {
    NavHost(navController = nav, startDestination = DanhSach) {
        composable<DanhSach> {
            ManHinhDanhSachTam(onThem = {}, onMo = {}, onThongKe = {})
        }
        // composable<SuaChiTieu>, composable<ThongKe>
    }
}
`,
            solution: PKG + `import androidx.compose.runtime.Composable
import androidx.navigation.NavController
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.toRoute

fun NavController.moThongKe() {
    navigate(ThongKe) { launchSingleTop = true }
}

@Composable
fun AppChiTieu(nav: NavHostController) {
    NavHost(navController = nav, startDestination = DanhSach) {
        composable<DanhSach> {
            ManHinhDanhSachTam(
                onThem = { nav.navigate(SuaChiTieu()) },
                onMo = { id -> nav.navigate(SuaChiTieu(id)) },
                onThongKe = { nav.moThongKe() },
            )
        }
        composable<SuaChiTieu> { entry ->
            val r = entry.toRoute<SuaChiTieu>()
            ManHinhSuaTam(id = r.id, onLuuXong = { nav.popBackStack() })
        }
        composable<ThongKe> {
            ManHinhThongKeTam(onThongKe = { nav.moThongKe() })
        }
    }
}
`,
          }],
          support: [{
            path: 'ManHinhTam.kt',
            code: PKG + `import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import kotlinx.serialization.Serializable

@Serializable object DanhSach
@Serializable data class SuaChiTieu(val id: Long? = null)   // null = thêm mới
@Serializable object ThongKe

@Composable
fun ManHinhDanhSachTam(onThem: () -> Unit, onMo: (Long) -> Unit, onThongKe: () -> Unit) {
    Column {
        Text("Màn danh sách")
        Button(onClick = onThem) { Text("Thêm") }
        Button(onClick = { onMo(7) }) { Text("Mở khoản 7") }
        Button(onClick = onThongKe) { Text("Thống kê") }
    }
}

@Composable
fun ManHinhSuaTam(id: Long?, onLuuXong: () -> Unit) {
    Column {
        Text(if (id == null) "Thêm khoản chi" else "Sửa khoản $id")
        Button(onClick = onLuuXong) { Text("Lưu") }
    }
}

@Composable
fun ManHinhThongKeTam(onThongKe: () -> Unit) {
    Column {
        Text("Màn thống kê")
        Button(onClick = onThongKe) { Text("Mở Thống kê lần nữa") }
    }
}
`,
          }],
          testCode: PKG + `import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.compose.ComposeNavigator
import androidx.navigation.testing.TestNavHostController
import androidx.navigation.toRoute
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
  private lateinit var nav: TestNavHostController
  private fun taoNav() = TestNavHostController(ApplicationProvider.getApplicationContext()).also {
    it.navigatorProvider.addNavigator(ComposeNavigator())
    nav = it
  }

  @Test fun \`bấm Thêm mở màn thêm mới, id null\`() {
    compose.setContent { AppChiTieu(taoNav()) }
    compose.onNodeWithText("Thêm").performClick()
    compose.onNodeWithText("Thêm khoản chi").assertIsDisplayed()
    assertTrue(nav.currentDestination?.hasRoute<SuaChiTieu>() == true)
    assertNull(nav.currentBackStackEntry?.toRoute<SuaChiTieu>()?.id)
  }

  @Test fun \`mở khoản 7 để sửa, lưu xong về danh sách\`() {
    compose.setContent { AppChiTieu(taoNav()) }
    compose.onNodeWithText("Mở khoản 7").performClick()
    compose.onNodeWithText("Sửa khoản 7").assertIsDisplayed()
    assertEquals(7L, nav.currentBackStackEntry?.toRoute<SuaChiTieu>()?.id)
    compose.onNodeWithText("Lưu").performClick()
    compose.onNodeWithText("Màn danh sách").assertIsDisplayed()
    assertTrue(nav.currentDestination?.hasRoute<DanhSach>() == true)
  }

  @Test fun \`mở Thống kê nhiều lần không chồng màn\`() {
    compose.setContent { AppChiTieu(taoNav()) }
    compose.onNodeWithText("Thống kê").performClick()
    compose.onNodeWithText("Mở Thống kê lần nữa").performClick()
    compose.onNodeWithText("Mở Thống kê lần nữa").performClick()
    compose.runOnIdle { nav.popBackStack() }
    compose.onNodeWithText("Màn danh sách").assertIsDisplayed()
  }
}
`,
          hints: [
            '`fun NavController.moThongKe() { navigate(ThongKe) { launchSingleTop = true } }`: đích đang ở đỉnh back stack thì không thêm bản mới.',
            'Thêm mới: `nav.navigate(SuaChiTieu())`; sửa: `nav.navigate(SuaChiTieu(id))`.',
            '`composable<SuaChiTieu> { entry -> val r = entry.toRoute<SuaChiTieu>(); ManHinhSuaTam(id = r.id, onLuuXong = { nav.popBackStack() }) }`.',
          ],
        },
        {
          id: 'p01-l05-e3',
          kind: 'task',
          level: 2,
          title: 'Ghép màn Thêm/Sửa và điều hướng vào project',
          prompt: 'Thay màn tạm bằng màn thật trong project của bạn: danh sách → thêm/sửa → quay về, và mở Thống kê (tạm là màn trống, mốc sau làm).',
          steps: [
            'Thêm Navigation Compose và plugin `kotlin("plugin.serialization")` (bài 12.1). Khai báo ba route như bài học.',
            'Chép `AppChiTieu` và thay màn tạm bằng màn thật: màn danh sách của mốc 4 (`onMo` mở `SuaChiTieu(id)`, nút + mở `SuaChiTieu()`), nút Thống kê trên TopAppBar (`actions = { IconButton(…) }`).',
            'Chép `SuaChiTieuViewModel`, thêm `@HiltViewModel` và constructor phụ `@Inject` như ví dụ trong bài. Màn Sửa: hai `OutlinedTextField` hiện lỗi bằng `isError` + `supportingText`, hàng nút danh mục, nút Lưu gọi `vm.luu()`.',
            'Quay về khi đã lưu: `LaunchedEffect(s.daLuu) { if (s.daLuu) onLuuXong() }`, với `onLuuXong = { nav.popBackStack() }`.',
            'Thử: lưu khi để trống thì thấy lỗi tiếng Việt; sửa một khoản rồi lưu thì danh sách tự đổi (nhờ Flow của Room). Bấm Back nhiều lần: không có màn nào lặp lại. Commit.',
          ],
          hints: [
            'Màn Sửa mở lại khoản vừa sửa vẫn thấy dữ liệu cũ? Kiểm tra `toRoute` và tên tham số `id` trong route phải trùng `saved.get<Long>("id")`.',
            'Hilt báo không tìm được constructor: `@HiltViewModel` cần đúng **một** constructor có `@Inject`.',
          ],
        },
      ],
      quiz: [
        { q: 'Thêm và Sửa dùng chung một màn `SuaChiTieu(val id: Long? = null)`. ViewModel biết đang sửa khoản nào nhờ đâu?', options: ['Navigation đặt tham số route vào SavedStateHandle với khóa "id"', 'Màn danh sách gọi thẳng hàm của ViewModel màn Sửa', 'Đọc từ biến toàn cục', 'Room tự biết khoản đang mở'], answer: 0, explain: 'Hilt đưa SavedStateHandle chứa tham số route vào ViewModel; đọc bằng `saved.get<Long>("id")` hoặc `saved.toRoute<SuaChiTieu>()`.' },
        { q: '`launchSingleTop = true` khi mở Thống kê để làm gì?', options: ['Thống kê đang ở đỉnh back stack thì không thêm bản thứ hai', 'Xóa hết back stack', 'Mở Thống kê trong cửa sổ mới', 'Làm Thống kê thành màn bắt đầu'], answer: 0, explain: 'Không có nó, bấm nút nhiều lần sinh nhiều bản Thống kê chồng lên nhau và phải Back nhiều lần.' },
        { q: 'Vì sao kiểm tra dữ liệu ở ViewModel chứ không ở Composable?', options: ['Test được bằng unit test và lỗi vẫn còn khi xoay màn hình', 'Composable không viết được if', 'ViewModel chạy nhanh hơn', 'Room yêu cầu như vậy'], answer: 0, explain: 'Màn hình chỉ hiển thị `loiTieuDe`, `loiSoTien`; quy tắc nằm ở một chỗ test được.' },
        { q: 'Có lỗi ở ô số tiền, người dùng gõ lại ô đó. Nên làm gì với lỗi?', options: ['Xóa lỗi của ô đó, chờ bấm Lưu lần nữa mới kiểm lại', 'Giữ lỗi tới khi rời màn hình', 'Kiểm lại ngay mỗi phím gõ và hiện lỗi mới', 'Xóa lỗi của mọi ô'], answer: 0, explain: 'Người dùng đang sửa thì đừng báo lỗi liên tục; ô khác vẫn giữ lỗi của nó.' },
      ],
    },

    // ---------------------------------------------------------------- P1.6
    {
      id: 'p01-l06',
      milestone: 'kt1-m6',
      title: 'Thống kê tháng theo danh mục và Cài đặt bằng DataStore',
      minutes: 60,
      prereq: ['p01-l05', 'c13-l03', 'c15-l03'],
      concepts: ['use-case', 'statistics', 'datastore', 'theme-setting', 'budget'],
      goals: [
        'Viết UseCase thống kê một tháng: tổng, từng danh mục kèm phần trăm, so với ngân sách',
        'Lưu chế độ màu và ngân sách tháng bằng DataStore, chịu được giá trị lạ',
        'Cho theme của app đổi theo cài đặt của người dùng',
      ],
      sections: [
        {
          type: 'text',
          md: '**UseCase thống kê** (bài 15.3) là một lớp nhỏ làm một việc, gọi như hàm nhờ `operator fun invoke`. Nó nhận **danh sách, năm, tháng, ngân sách** làm tham số, không tự gọi `LocalDate.now()` hay đọc Room, nên test bằng dữ liệu cố định được.\n\nKết quả gồm: tổng tháng; mỗi danh mục có chi tiêu một dòng (tổng, phần trăm, sắp nhiều tiền trước); có vượt ngân sách không; còn lại bao nhiêu (âm nếu đã vượt). Ngân sách 0 nghĩa là người dùng chưa đặt, không tính là vượt.\n\nPhần trăm làm tròn bằng `(t * 100.0 / tong).roundToInt()` (`import kotlin.math.roundToInt`). Làm tròn từng dòng nên tổng có thể là 99% hoặc 101%; app thống kê nào cũng gặp và chấp nhận được.',
        },
        {
          type: 'text',
          md: '**Cài đặt** có hai mục: chế độ màu (Sáng / Tối / Theo máy) và ngân sách tháng. Đây là vài cặp khóa-giá trị nhỏ, nên dùng **DataStore** (bài 13.3), không dùng Room.\n- Chế độ màu lưu bằng `name` của enum. Đọc ra chuỗi lạ (bản app khác ghi vào) thì về "Theo máy".\n- Ngân sách âm là vô lý: từ chối bằng `require` ngay ở Repository.\n\nTheme của app đọc cài đặt này: `ChiTieuTheme(darkTheme = dungMauToi(cheDo, isSystemInDarkTheme()))`. Hàm `dungMauToi` là logic thuần, test được.',
        },
        {
          type: 'compare',
          ts: '// React Native: AsyncStorage lưu chuỗi\nawait AsyncStorage.setItem("che_do_mau", "TOI");\nconst v = (await AsyncStorage.getItem("che_do_mau")) ?? "THEO_MAY";',
          kt: '// Android: DataStore có kiểu, đọc ra Flow\nkho.edit { it[stringPreferencesKey("che_do_mau")] = CheDoMau.TOI.name }\nval cheDo: Flow<CheDoMau> = kho.data.map { p ->\n    CheDoMau.entries.firstOrNull { it.name == p[khoaCheDo] } ?: CheDoMau.THEO_MAY\n}',
        },
      ],
      exercises: [
        {
          id: 'p01-l06-e1',
          kind: 'android',
          level: 2,
          title: 'UseCase thống kê tháng theo danh mục',
          prompt: '`DongThongKe(danhMuc, tong, phanTram)` và `ThongKeThang(tong, cacDong, nganSach, vuotNganSach, conLai)` đã cho sẵn. Viết `class ThongKeThangUseCase` có `operator fun invoke(ds: List<ChiTieu>, nam: Int, thang: Int, nganSach: Long): ThongKeThang`:\n- chỉ tính khoản có `ngay.year == nam` và `ngay.monthValue == thang`\n- `cacDong`: mỗi danh mục **có chi tiêu** một dòng; sắp `tong` giảm dần, bằng nhau thì theo thứ tự khai báo của enum; `phanTram = (tong_danh_muc * 100.0 / tong_thang).roundToInt()`\n- `vuotNganSach = nganSach > 0 && tong > nganSach`; `conLai = nganSach - tong`.',
          files: [{
            path: 'ThongKeThangUseCase.kt',
            starter: PKG + `import kotlin.math.roundToInt

class ThongKeThangUseCase {
    operator fun invoke(ds: List<ChiTieu>, nam: Int, thang: Int, nganSach: Long): ThongKeThang {
        // Viết code ở đây
        return ThongKeThang(tong = 0, cacDong = emptyList(), nganSach = nganSach, vuotNganSach = false, conLai = nganSach)
    }
}
`,
            solution: PKG + `import kotlin.math.roundToInt

class ThongKeThangUseCase {
    operator fun invoke(ds: List<ChiTieu>, nam: Int, thang: Int, nganSach: Long): ThongKeThang {
        val trongThang = ds.filter { it.ngay.year == nam && it.ngay.monthValue == thang }
        val tong = trongThang.sumOf { it.soTien }
        val cacDong = trongThang.groupBy { it.danhMuc }
            .map { (dm, cac) ->
                val t = cac.sumOf { it.soTien }
                DongThongKe(dm, t, if (tong == 0L) 0 else (t * 100.0 / tong).roundToInt())
            }
            .sortedWith(compareByDescending<DongThongKe> { it.tong }.thenBy { it.danhMuc.ordinal })
        return ThongKeThang(
            tong = tong,
            cacDong = cacDong,
            nganSach = nganSach,
            vuotNganSach = nganSach > 0 && tong > nganSach,
            conLai = nganSach - tong,
        )
    }
}
`,
          }],
          support: [MODEL, {
            path: 'ThongKe.kt',
            code: PKG + `data class DongThongKe(val danhMuc: DanhMuc, val tong: Long, val phanTram: Int)

data class ThongKeThang(
    val tong: Long,
    val cacDong: List<DongThongKe>,
    val nganSach: Long,          // 0 = chưa đặt ngân sách
    val vuotNganSach: Boolean,
    val conLai: Long,            // âm nếu đã vượt
)
`,
          }],
          testCode: PKG + `import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private fun ct(tien: Long, dm: DanhMuc, ngay: String) = ChiTieu(0, "x", tien, dm, LocalDate.parse(ngay))
  private val ds = listOf(
    ct(60_000, DanhMuc.AN_UONG, "2026-11-02"),
    ct(20_000, DanhMuc.DI_LAI, "2026-11-10"),
    ct(15_000, DanhMuc.AN_UONG, "2026-11-28"),
    ct(25_000, DanhMuc.HOC_TAP, "2026-11-30"),
    ct(999_000, DanhMuc.GIAI_TRI, "2026-10-31"),
    ct(50_000, DanhMuc.AN_UONG, "2025-11-15"),
  )
  private val tinh = ThongKeThangUseCase()

  @Test fun \`chỉ tính khoản trong đúng tháng của đúng năm\`() {
    assertEquals(120_000L, tinh(ds, 2026, 11, 0).tong)
  }

  @Test fun \`mỗi danh mục một dòng, nhiều tiền trước, có phần trăm\`() {
    assertEquals(
      listOf(DongThongKe(DanhMuc.AN_UONG, 75_000, 63), DongThongKe(DanhMuc.HOC_TAP, 25_000, 21), DongThongKe(DanhMuc.DI_LAI, 20_000, 17)),
      tinh(ds, 2026, 11, 0).cacDong,
    )
  }

  @Test fun \`cùng số tiền thì theo thứ tự danh mục\`() {
    val r = tinh(listOf(ct(10_000, DanhMuc.GIAI_TRI, "2026-11-01"), ct(10_000, DanhMuc.DI_LAI, "2026-11-03")), 2026, 11, 0)
    assertEquals(listOf(DanhMuc.DI_LAI, DanhMuc.GIAI_TRI), r.cacDong.map { it.danhMuc })
    assertEquals(listOf(50, 50), r.cacDong.map { it.phanTram })
  }

  @Test fun \`ngân sách vượt, còn lại, và 0 nghĩa là chưa đặt\`() {
    val r = tinh(ds, 2026, 11, 100_000)
    assertTrue(r.vuotNganSach)
    assertEquals(-20_000L, r.conLai)
    val r2 = tinh(ds, 2026, 11, 200_000)
    assertFalse(r2.vuotNganSach)
    assertEquals(80_000L, r2.conLai)
    assertFalse(tinh(ds, 2026, 11, 0).vuotNganSach)
  }

  @Test fun \`tháng không có khoản nào\`() {
    val r = tinh(ds, 2027, 1, 50_000)
    assertEquals(0L, r.tong)
    assertTrue(r.cacDong.isEmpty())
    assertFalse(r.vuotNganSach)
    assertEquals(50_000L, r.conLai)
  }
}
`,
          hints: [
            'Lọc tháng: `ds.filter { it.ngay.year == nam && it.ngay.monthValue == thang }`.',
            'Nhóm rồi đổi thành dòng: `groupBy { it.danhMuc }.map { (dm, cac) -> … }`; tháng có tổng 0 thì không chia (danh sách rỗng nên cũng không có dòng nào).',
            'Sắp hai tiêu chí (bài 4.9): `sortedWith(compareByDescending<DongThongKe> { it.tong }.thenBy { it.danhMuc.ordinal })`.',
          ],
        },
        {
          id: 'p01-l06-e2',
          kind: 'android',
          level: 2,
          title: 'Kho cài đặt: chế độ màu và ngân sách tháng',
          prompt: 'Enum `CheDoMau { SANG, TOI, THEO_MAY }` đã có. Viết `class CaiDatRepository(private val kho: DataStore<Preferences>)`:\n- khóa `stringPreferencesKey("che_do_mau")` và `longPreferencesKey("ngan_sach_thang")`\n- `cheDo: Flow<CheDoMau>`: đọc theo `name`; chưa có hoặc chuỗi lạ thì `THEO_MAY`\n- `nganSach: Flow<Long>`: chưa có thì 0\n- `suspend fun datCheDo(c: CheDoMau)`; `suspend fun datNganSach(soTien: Long)`: âm thì ném `IllegalArgumentException` (dùng `require`) và không ghi\n\nThêm hàm thuần `dungMauToi(cheDo: CheDoMau, mayDangToi: Boolean): Boolean`: SANG → false, TOI → true, THEO_MAY → theo máy.',
          files: [{
            path: 'CaiDatRepository.kt',
            starter: PKG + `import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map

class CaiDatRepository(private val kho: DataStore<Preferences>) {
    val cheDo: Flow<CheDoMau> = flowOf(CheDoMau.THEO_MAY)
    val nganSach: Flow<Long> = flowOf(0L)

    suspend fun datCheDo(c: CheDoMau) { }

    suspend fun datNganSach(soTien: Long) { }
}

fun dungMauToi(cheDo: CheDoMau, mayDangToi: Boolean): Boolean = mayDangToi
`,
            solution: PKG + `import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map

class CaiDatRepository(private val kho: DataStore<Preferences>) {
    private val khoaCheDo = stringPreferencesKey("che_do_mau")
    private val khoaNganSach = longPreferencesKey("ngan_sach_thang")

    val cheDo: Flow<CheDoMau> = kho.data.map { p ->
        CheDoMau.entries.firstOrNull { it.name == p[khoaCheDo] } ?: CheDoMau.THEO_MAY
    }
    val nganSach: Flow<Long> = kho.data.map { it[khoaNganSach] ?: 0L }

    suspend fun datCheDo(c: CheDoMau) {
        kho.edit { it[khoaCheDo] = c.name }
    }

    suspend fun datNganSach(soTien: Long) {
        require(soTien >= 0) { "Ngân sách không được âm" }
        kho.edit { it[khoaNganSach] = soTien }
    }
}

fun dungMauToi(cheDo: CheDoMau, mayDangToi: Boolean): Boolean = when (cheDo) {
    CheDoMau.SANG -> false
    CheDoMau.TOI -> true
    CheDoMau.THEO_MAY -> mayDangToi
}
`,
          }],
          support: [{ path: 'CheDoMau.kt', code: PKG + 'enum class CheDoMau { SANG, TOI, THEO_MAY }\n' }],
          testCode: PKG + `import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test

/** DataStore giả trong bộ nhớ (app thật dùng preferencesDataStore). */
class KhoGia : DataStore<Preferences> {
  private val trangThai = MutableStateFlow(emptyPreferences())
  override val data: Flow<Preferences> = trangThai
  override suspend fun updateData(transform: suspend (t: Preferences) -> Preferences): Preferences {
    val moi = transform(trangThai.value)
    trangThai.value = moi
    return moi
  }
}

class BaiTest {
  @Test fun \`chưa lưu gì thì theo máy và ngân sách 0\`() = runTest {
    val r = CaiDatRepository(KhoGia())
    assertEquals(CheDoMau.THEO_MAY, r.cheDo.first())
    assertEquals(0L, r.nganSach.first())
  }

  @Test fun \`lưu rồi mở lại vẫn còn\`() = runTest {
    val kho = KhoGia()
    val r = CaiDatRepository(kho)
    r.datCheDo(CheDoMau.TOI)
    r.datNganSach(3_000_000)
    val moLai = CaiDatRepository(kho)
    assertEquals(CheDoMau.TOI, moLai.cheDo.first())
    assertEquals(3_000_000L, moLai.nganSach.first())
  }

  @Test fun \`chuỗi lạ trong kho thì về theo máy\`() = runTest {
    val kho = KhoGia()
    kho.edit { it[stringPreferencesKey("che_do_mau")] = "TIM" }
    assertEquals(CheDoMau.THEO_MAY, CaiDatRepository(kho).cheDo.first())
  }

  @Test fun \`ngân sách âm bị từ chối và không ghi\`() = runTest {
    val r = CaiDatRepository(KhoGia())
    r.datNganSach(500_000)
    val loi = runCatching { r.datNganSach(-1) }.exceptionOrNull()
    assertTrue("Ngân sách âm phải ném IllegalArgumentException", loi is IllegalArgumentException)
    assertEquals(500_000L, r.nganSach.first())
  }

  @Test fun \`chọn màu tối theo cài đặt\`() {
    assertFalse(dungMauToi(CheDoMau.SANG, true))
    assertTrue(dungMauToi(CheDoMau.TOI, false))
    assertTrue(dungMauToi(CheDoMau.THEO_MAY, true))
    assertFalse(dungMauToi(CheDoMau.THEO_MAY, false))
  }
}
`,
          hints: [
            'Đọc: `kho.data.map { p -> CheDoMau.entries.firstOrNull { it.name == p[khoaCheDo] } ?: CheDoMau.THEO_MAY }`. `p[khoa]` trả null khi chưa có.',
            'Ghi: `kho.edit { it[khoaCheDo] = c.name }`. Kiểm tra trước khi ghi: `require(soTien >= 0) { "Ngân sách không được âm" }`.',
            '`when (cheDo) { CheDoMau.SANG -> false; CheDoMau.TOI -> true; CheDoMau.THEO_MAY -> mayDangToi }`: when đủ nhánh của enum thì không cần else.',
          ],
        },
        {
          id: 'p01-l06-e3',
          kind: 'task',
          level: 2,
          title: 'Màn Thống kê, màn Cài đặt và theme theo cài đặt',
          prompt: 'Hoàn thiện hai màn còn lại trong project của bạn và cho theme đổi theo cài đặt.',
          steps: [
            'DataStore thật: `val Context.khoCaiDat by preferencesDataStore(name = "cai_dat")` (đặt ở cấp file, bài 13.3), cung cấp `DataStore<Preferences>` và `CaiDatRepository` qua Hilt `@Provides @Singleton`.',
            '`ThongKeViewModel`: `combine(repo.theoDoi(), caiDat.nganSach) { ds, ns -> thongKe(ds, nam, thang, ns) }.stateIn(…)` với năm, tháng hiện tại; màn Thống kê mỗi danh mục một dòng "Ăn uống · 75.000 đ · 63%".',
            'Màn Cài đặt: ba nút chọn chế độ màu (gọi `datCheDo`), ô nhập ngân sách (đọc bằng `docSoTien` của mốc 5) và nút Lưu. Thêm route `CaiDat` và nút mở từ TopAppBar.',
            '`MainActivity`: `val cheDo by caiDat.cheDo.collectAsStateWithLifecycle(initialValue = CheDoMau.THEO_MAY)` rồi `ChiTieuTheme(darkTheme = dungMauToi(cheDo, isSystemInDarkTheme())) { … }`. Lấy `caiDat` bằng `@Inject lateinit var` trong Activity có `@AndroidEntryPoint`.',
            'Thẻ "Tháng này" ở màn danh sách: vượt ngân sách thì dùng `MaterialTheme.colorScheme.errorContainer` (bài 10.5). Tắt hẳn app mở lại: theme và ngân sách giữ nguyên. Commit.',
          ],
          hints: [
            'Chỉ được có **một** `preferencesDataStore` cho mỗi tên file trong cả app; khai báo ở cấp file và để Hilt cung cấp một bản dùng chung.',
            'Màn Thống kê trống dù có dữ liệu? Kiểm tra năm và tháng truyền vào UseCase (`LocalDate.now().year`, `.monthValue`).',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao ngân sách lưu trong DataStore còn khoản chi lưu trong Room?', options: ['DataStore hợp với vài cặp khóa-giá trị nhỏ; Room hợp với bảng nhiều dòng cần truy vấn', 'DataStore nhanh hơn Room trong mọi trường hợp', 'Room không lưu được số', 'Để tốn ít dung lượng'], answer: 0, explain: 'Cài đặt không cần lọc, sắp xếp hay tổng; khoản chi thì cần.' },
        { q: 'UseCase thống kê nhận năm và tháng làm tham số, không tự gọi `LocalDate.now()`. Lợi ích chính?', options: ['Test với ngày cố định, kết quả luôn giống nhau', 'Chạy nhanh hơn', 'Không cần import java.time', 'Hilt yêu cầu'], answer: 0, explain: 'Hàm phụ thuộc giờ hệ thống thì test hôm nay đạt, mai trượt.' },
        { q: 'DataStore chứa `"TIM"` cho chế độ màu (không có trong enum). App nên làm gì?', options: ['Dùng giá trị mặc định THEO_MAY, không crash', 'Ném lỗi để người dùng biết', 'Xóa hết DataStore', 'Hiện màn trắng'], answer: 0, explain: 'Dữ liệu đã lưu có thể đến từ bản app khác; đọc phải luôn có đường lui.' },
        { q: '`operator fun invoke` trong `ThongKeThangUseCase` cho phép viết gì?', options: ['`thongKe(ds, 2026, 11, 0)`: gọi đối tượng như gọi hàm', '`thongKe.invoke()` bắt buộc', '`ThongKeThangUseCase::thongKe`', 'Không đổi gì, chỉ để đánh dấu'], answer: 0, explain: 'Đây là quy ước hay gặp với UseCase trong dự án Android (bài 15.3).' },
      ],
    },

    // ---------------------------------------------------------------- P1.7
    {
      id: 'p01-l07',
      milestone: 'kt1-m7',
      title: 'Bộ test cho project và hoàn thiện để đưa vào CV',
      minutes: 75,
      prereq: ['p01-l06', 'c17-l01', 'c17-l03'],
      concepts: ['unit-test', 'mutation-testing', 'fake-repository', 'readme', 'release-build'],
      goals: [
        'Tự viết test cho ViewModel danh sách đủ chặt để bắt được lỗi thật',
        'Chạy toàn bộ test của project: DAO, ViewModel, UseCase',
        'Hoàn thiện README, ảnh màn hình và bản release để đưa vào CV',
      ],
      sections: [
        {
          type: 'text',
          md: '**Test cái gì trong project này?** Ưu tiên chỗ có logic, theo thứ tự đáng tiền:\n1. ViewModel: lọc, tổng, kiểm tra form, hoàn tác (Repository giả, nhanh, không cần Android).\n2. UseCase và hàm thuần: thống kê, nhóm theo ngày, `docSoTien`, `boDau`.\n3. DAO: thứ tự sắp xếp, tổng tháng (Room in-memory + Robolectric).\n4. Một vài Compose UI test cho luồng chính (bài 17.2).\n\nTest "xanh" chưa chắc đã tốt: test không kiểm gì thì cũng xanh. Bài tập dưới chấm theo kiểu **mutation testing** (bài 17.1): Trạm học chạy test của bạn với bản đúng (phải đạt) và với các bản cố tình có lỗi (test của bạn phải bắt được từng bản).',
        },
        {
          type: 'text',
          md: '**Đưa vào CV:** nhà tuyển dụng thường dành vài phút cho một project. Họ xem:\n- **README**: app làm gì (2 câu), ảnh màn hình, kiến trúc, thư viện, cách chạy, cách chạy test\n- **lịch sử commit**: chia nhỏ, lời nhắn rõ\n- **code**: package theo tính năng, không có cảnh báo Lint nghiêm trọng, có test.\n\nKhi phỏng vấn, chuẩn bị sẵn 3 câu chuyện ngắn: một quyết định thiết kế (vì sao Room là nguồn sự thật), một lỗi khó đã sửa (ví dụ bộ lọc mất khi process death), và một điều sẽ làm khác nếu làm lại.',
        },
        {
          type: 'example',
          title: 'Sơ đồ kiến trúc cho README',
          code: 'Compose UI  ──sự kiện──▶  ViewModel  ──gọi──▶  Repository  ──▶  Room (chi_tieu)\n    ▲                       │                     │\n    └──── StateFlow ◀───────┘                     └──▶  DataStore (cài đặt)\n\nfeature/chitieu/\n  data/     ChiTieuDb, ChiTieuDao, ChiTieuRepositoryRoom, AnhXaChiTieu\n  domain/   ChiTieu, DanhMuc, ThongKeThangUseCase\n  ui/       DanhSach…, SuaChiTieu…, ThongKe…, CaiDat…\ncore/ui/theme/  ChiTieuTheme',
        },
      ],
      exercises: [
        {
          id: 'p01-l07-e1',
          kind: 'android',
          level: 3,
          title: 'Tự viết test bắt lỗi cho ViewModel danh sách',
          prompt: '`DanhSachViewModelDung` (tab `DanhSachVM.kt`) lọc theo từ khóa **không dấu**, theo **danh mục**, và `tongTien` chỉ tính các khoản **đang hiện**. Viết class `DanhSachViewModelTest` với **ít nhất 3 test**, tạo ViewModel qua `taoDanhSach(nguon)` và dùng `MainDispatcherRule` (cho sẵn). Vì ViewModel dùng `SharingStarted.Eagerly` và dispatcher Unconfined, sau `vm.onTuKhoa(…)` đọc `vm.state.value` được ngay.\n\nTrạm học chạy test của bạn với bản đúng (phải đạt) và **3 bản có lỗi** (test của bạn phải phát hiện từng bản):\n1. tìm có phân biệt dấu (gõ "ca phe" không ra "Cà phê sữa")\n2. bỏ qua danh mục đang chọn\n3. tổng tiền tính trên mọi khoản thay vì khoản đang hiện.',
          files: [{
            path: 'DanhSachViewModelTest.kt',
            dir: 'test',
            starter: PKG + `import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test

class DanhSachViewModelTest {
    @get:Rule val main = MainDispatcherRule()
    private val ngay = LocalDate.of(2026, 11, 29)
    private val mau = listOf(
        ChiTieu(1, "Cà phê sữa", 25_000, DanhMuc.AN_UONG, ngay),
        ChiTieu(2, "Vé xe buýt", 7_000, DanhMuc.DI_LAI, ngay),
        ChiTieu(3, "Bún bò", 40_000, DanhMuc.AN_UONG, ngay),
    )

    @Test fun \`ban đầu hiện tất cả\`() {
        val vm = taoDanhSach(MutableStateFlow(mau))
        assertEquals(3, vm.state.value.ds.size)
    }

    // Viết thêm test: tìm không dấu, lọc danh mục, tổng chỉ tính khoản đang hiện
}
`,
            solution: PKG + `import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test

class DanhSachViewModelTest {
    @get:Rule val main = MainDispatcherRule()
    private val ngay = LocalDate.of(2026, 11, 29)
    private val mau = listOf(
        ChiTieu(1, "Cà phê sữa", 25_000, DanhMuc.AN_UONG, ngay),
        ChiTieu(2, "Vé xe buýt", 7_000, DanhMuc.DI_LAI, ngay),
        ChiTieu(3, "Bún bò", 40_000, DanhMuc.AN_UONG, ngay),
    )
    private fun ids(vm: DanhSachVM) = vm.state.value.ds.map { it.id }

    @Test fun \`ban đầu hiện tất cả\`() {
        val vm = taoDanhSach(MutableStateFlow(mau))
        assertEquals(3, vm.state.value.ds.size)
        assertEquals(72_000L, vm.state.value.tongTien)
    }

    @Test fun \`tìm không cần gõ dấu\`() {
        val vm = taoDanhSach(MutableStateFlow(mau))
        vm.onTuKhoa("ca phe")
        assertEquals(listOf(1L), ids(vm))
    }

    @Test fun \`lọc theo danh mục\`() {
        val vm = taoDanhSach(MutableStateFlow(mau))
        vm.onChonDanhMuc(DanhMuc.DI_LAI)
        assertEquals(listOf(2L), ids(vm))
    }

    @Test fun \`tổng chỉ tính khoản đang hiện\`() {
        val vm = taoDanhSach(MutableStateFlow(mau))
        vm.onChonDanhMuc(DanhMuc.AN_UONG)
        assertEquals(65_000L, vm.state.value.tongTien)
    }
}
`,
          }],
          support: [
            MODEL, BO_DAU, { path: 'LocChiTieu.kt', code: LOC_SOLUTION },
            {
              path: 'DanhSachVM.kt',
              code: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

data class LocState(val ds: List<ChiTieu> = emptyList(), val tongTien: Long = 0)

abstract class DanhSachVM : ViewModel() {
    abstract val state: StateFlow<LocState>
    abstract fun onTuKhoa(s: String)
    abstract fun onChonDanhMuc(dm: DanhMuc?)
}

/** Bản đúng: lọc theo từ khóa (không dấu, cả ghi chú) và danh mục; tổng chỉ tính khoản đang hiện. */
class DanhSachViewModelDung(nguon: Flow<List<ChiTieu>>) : DanhSachVM() {
    private val tuKhoa = MutableStateFlow("")
    private val danhMuc = MutableStateFlow<DanhMuc?>(null)
    override val state: StateFlow<LocState> = combine(nguon, tuKhoa, danhMuc) { ds, q, dm ->
        val loc = locChiTieu(ds, q, dm)
        LocState(loc, loc.sumOf { it.soTien })
    }.stateIn(viewModelScope, SharingStarted.Eagerly, LocState())

    override fun onTuKhoa(s: String) { tuKhoa.value = s }
    override fun onChonDanhMuc(dm: DanhMuc?) { danhMuc.value = dm }
}

/** Test của bạn tạo ViewModel qua biến này. Khi chấm, Trạm học thay bằng các bản có lỗi để xem test có bắt được không. */
var taoDanhSach: (Flow<List<ChiTieu>>) -> DanhSachVM = { DanhSachViewModelDung(it) }
`,
            },
            {
              path: 'MainDispatcherRule.kt',
              code: PKG + `import kotlinx.coroutines.Dispatchers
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
`,
              dir: 'test',
            },
          ],
          testCode: PKG + `import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.JUnitCore
import org.junit.runner.Result

/** Các bản ViewModel cố tình có lỗi (mutant). */
open class BanLoi(nguon: Flow<List<ChiTieu>>, loc: (List<ChiTieu>, String, DanhMuc?) -> List<ChiTieu>, tongTatCa: Boolean) : DanhSachVM() {
  private val tuKhoa = MutableStateFlow("")
  private val danhMuc = MutableStateFlow<DanhMuc?>(null)
  override val state: StateFlow<LocState> = combine(nguon, tuKhoa, danhMuc) { ds, q, dm ->
    val r = loc(ds, q, dm)
    LocState(r, if (tongTatCa) ds.sumOf { it.soTien } else r.sumOf { it.soTien })
  }.stateIn(viewModelScope, SharingStarted.Eagerly, LocState())
  override fun onTuKhoa(s: String) { tuKhoa.value = s }
  override fun onChonDanhMuc(dm: DanhMuc?) { danhMuc.value = dm }
}
class LoiCoDau(n: Flow<List<ChiTieu>>) : BanLoi(n, { ds, q, dm ->
  ds.filter { (dm == null || it.danhMuc == dm) && (q.isBlank() || it.tieuDe.contains(q.trim(), ignoreCase = true) || it.ghiChu.contains(q.trim(), ignoreCase = true)) }
}, false)
class LoiBoQuaDanhMuc(n: Flow<List<ChiTieu>>) : BanLoi(n, { ds, q, _ -> locChiTieu(ds, q, null) }, false)
class LoiTongTatCa(n: Flow<List<ChiTieu>>) : BanLoi(n, { ds, q, dm -> locChiTieu(ds, q, dm) }, true)

class BaiTest {
  private fun chayTestCuaBan(): Result = JUnitCore().run(DanhSachViewModelTest::class.java)
  private fun moTa(r: Result) = r.failures.joinToString(" | ") { it.description.methodName + ": " + (it.message ?: it.exception.toString()) }
  @After fun datLai() { taoDanhSach = { DanhSachViewModelDung(it) } }

  @Test fun \`test của bạn đạt với code đúng và có ít nhất 3 test\`() {
    val r = chayTestCuaBan()
    assertTrue("Test của bạn đang sai với code đúng, " + moTa(r), r.wasSuccessful())
    assertTrue("Cần ít nhất 3 test (đang có " + r.runCount + ")", r.runCount >= 3)
  }

  @Test fun \`bắt được lỗi tìm có phân biệt dấu\`() {
    taoDanhSach = { LoiCoDau(it) }
    assertFalse("Không test nào phát hiện ViewModel tìm có phân biệt dấu", chayTestCuaBan().wasSuccessful())
  }

  @Test fun \`bắt được lỗi bỏ qua danh mục\`() {
    taoDanhSach = { LoiBoQuaDanhMuc(it) }
    assertFalse("Không test nào phát hiện ViewModel bỏ qua danh mục đang chọn", chayTestCuaBan().wasSuccessful())
  }

  @Test fun \`bắt được lỗi tổng tính trên mọi khoản\`() {
    taoDanhSach = { LoiTongTatCa(it) }
    assertFalse("Không test nào phát hiện tổng tiền tính cả khoản đang bị lọc ẩn", chayTestCuaBan().wasSuccessful())
  }
}
`,
          hints: [
            'Mỗi lỗi cần ít nhất một test "nhìn thấy" nó: gõ `vm.onTuKhoa("ca phe")` rồi kiểm chỉ còn khoản 1; chọn `DanhMuc.DI_LAI` rồi kiểm chỉ còn khoản 2.',
            'Lỗi tổng chỉ lộ ra khi **đang lọc**: chọn `DanhMuc.AN_UONG` rồi kiểm `tongTien == 65_000` (không phải 72_000).',
            'Mỗi test tạo ViewModel mới bằng `taoDanhSach(MutableStateFlow(mau))`, không tạo thẳng `DanhSachViewModelDung(…)`, để Trạm học thay được bằng bản có lỗi.',
          ],
        },
        {
          id: 'p01-l07-e2',
          kind: 'task',
          level: 2,
          title: 'Chạy toàn bộ test của project',
          prompt: 'Đưa các test vào project của bạn và chạy hết một lượt. Bấm **Chạy test project** ở dưới: tất cả phải xanh.',
          steps: [
            'Tạo `FakeChiTieuRepository` trong `app/src/test` (giống `RepoGia` trong các bài) và `MainDispatcherRule`.',
            'Test ViewModel: danh sách (lọc, tổng, SavedStateHandle), màn Sửa (thêm, sửa, báo lỗi), xóa và hoàn tác. Chép test của các bài trước làm khung rồi sửa theo code của bạn.',
            'Test UseCase thống kê và các hàm thuần (`nhomTheoNgay`, `docSoTien`, `boDau`).',
            'Test DAO bằng Room in-memory + Robolectric (mốc 2). Không dùng `Thread.sleep()` ở đâu cả: dùng `runTest`, `advanceUntilIdle`, Turbine.',
            'Bấm **Chạy test project**. Đỏ ở đâu thì đọc thông báo Mong đợi / Nhận được, sửa code (hoặc sửa test nếu test sai), chạy lại tới khi xanh hết. Commit "Thêm bộ test".',
          ],
          verify: { type: 'project-test', projectId: 'kotlin-project-1' },
          hints: [
            'Test ViewModel báo lỗi "Module with the Main dispatcher is missing"? Bạn quên `@get:Rule val main = MainDispatcherRule()`.',
            'StateFlow dùng `WhileSubscribed` thì phải có người thu: `backgroundScope.launch { vm.uiState.collect {} }` trước khi đọc `.value`.',
            'Chạy riêng một lớp trong Android Studio: bấm biểu tượng ▶ cạnh tên lớp test.',
          ],
        },
        {
          id: 'p01-l07-e3',
          kind: 'task',
          level: 2,
          title: 'README, ảnh màn hình, bản release và nhờ mentor xem',
          prompt: 'Làm project trông chuyên nghiệp trước khi đưa link vào CV.',
          steps: [
            'Android Studio → **Code → Inspect Code**: sửa cảnh báo quan trọng. Thử cỡ chữ lớn nhất của máy và xoay ngang: không có chữ bị cắt hay nút bị đè.',
            'Chụp 4 ảnh màn hình (trang **Điện thoại** của Trạm học có nút Chụp màn hình): danh sách có dữ liệu, form báo lỗi, thống kê, chế độ tối. Lưu vào thư mục `docs/` của project.',
            'Viết `README.md`: app làm gì (2 câu), tính năng, ảnh, sơ đồ kiến trúc như bài học, thư viện chính, cách chạy, cách chạy test (`gradlew testDebugUnitTest`).',
            'Làm bản release ký bằng khóa của bạn (bài 17.3), cài lên điện thoại, mở thử: không crash, dữ liệu vẫn đúng.',
            'Trên trang dự án, bấm **Nhờ mentor xem**, sửa các góp ý chính. Đẩy lên GitHub (để `README.md` ở thư mục gốc) và đánh dấu xong các mốc trên trang dự án.',
          ],
          hints: [
            'Đừng commit file khóa ký (`.jks`) và mật khẩu: thêm vào `.gitignore`, mật khẩu để trong `local.properties` hoặc biến môi trường.',
            'Không biết viết README thế nào? Nhờ mentor trên trang dự án góp ý bản nháp; viết ngắn, có ảnh, có sơ đồ là đủ tốt.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao test ViewModel dùng Repository giả thay vì Room thật?', options: ['Nhanh, không cần Android, và chỉ kiểm logic của ViewModel', 'Room không chạy được trong test', 'Repository giả chính xác hơn Room', 'Để khỏi viết DAO'], answer: 0, explain: 'Room đã có test DAO riêng. Mỗi loại test kiểm một tầng thì lỗi chỉ ra đúng chỗ.' },
        { q: 'Mutation testing (chạy test với bản cố tình có lỗi) cho biết điều gì?', options: ['Test có thật sự bắt được lỗi không, chứ không chỉ xanh', 'Code chạy nhanh hay chậm', 'Độ phủ dòng code', 'Có rò rỉ bộ nhớ không'], answer: 0, explain: 'Một test không có assert cũng xanh. Bản có lỗi mà test vẫn xanh nghĩa là test đó chưa kiểm gì.' },
        { q: 'Vì sao không dùng `Thread.sleep()` trong test coroutine?', options: ['Chậm và không chắc chắn; dùng dispatcher test và thời gian ảo', 'Thread.sleep không có trong Kotlin', 'Làm hỏng Room', 'Gradle cấm'], answer: 0, explain: '`runTest`, `advanceUntilIdle`, Turbine cho kết quả như nhau mỗi lần chạy, không phải chờ thật.' },
        { q: 'Phỏng vấn hỏi "Vì sao dữ liệu danh sách đi từ Room qua Flow?". Câu trả lời tốt nhất?', options: ['Room là nguồn sự thật: mọi màn đọc Flow nên thêm/sửa ở đâu cũng tự cập nhật, tắt app vẫn còn dữ liệu', 'Vì Flow là bắt buộc trong Android', 'Vì Room không có hàm trả List', 'Vì nhanh hơn gọi suspend'], answer: 0, explain: 'Nói được lợi ích (tự cập nhật, một chỗ ghi, sống qua khởi động lại) thay vì chỉ nói tên thư viện.' },
      ],
    },
  ],
};
