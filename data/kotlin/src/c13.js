/* Xưởng Kotlin · Chương 13: Lưu dữ liệu (Room, Room + Flow, DataStore, Migration).
   Room chạy thật trên Robolectric (SQLite của Android giả lập). DataStore chấm bằng kho giả trong bộ nhớ
   (DataStore ghi file trên Windows có lỗi đổi tên file tạm; trên điện thoại không bị). Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const ROBO = `import androidx.test.core.app.ApplicationProvider
import android.content.Context
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
`;
const FAKE_STORE = `
/** DataStore giả trong bộ nhớ, dùng cho test (app thật dùng preferencesDataStore). */
class KhoGia : DataStore<Preferences> {
  private val trangThai = MutableStateFlow(emptyPreferences())
  override val data: Flow<Preferences> = trangThai
  override suspend fun updateData(transform: suspend (t: Preferences) -> Preferences): Preferences {
    val moi = transform(trangThai.value)
    trangThai.value = moi
    return moi
  }
}
`;

module.exports = {
  id: 'c13',
  part: 'android',
  no: 13,
  title: 'Lưu dữ liệu',
  summary: 'Lưu dữ liệu trên máy: Room (SQLite có kiểm tra lúc biên dịch) với Entity, DAO, Database; DAO trả Flow để giao diện tự cập nhật; DataStore cho cài đặt nhỏ; nâng phiên bản database bằng Migration mà không mất dữ liệu.',
  lessons: [
    // ---------------------------------------------------------------- 13.1
    {
      id: 'c13-l01',
      title: 'Room: Entity, DAO, Database',
      minutes: 45,
      prereq: ['c11-l02'],
      concepts: ['room', 'entity', 'dao', 'database', 'sql'],
      goals: [
        'Khai báo bảng bằng @Entity, truy vấn bằng @Dao, gom lại bằng @Database',
        'Viết @Insert, @Update, @Delete và @Query có tham số',
        'Hiểu vì sao hàm DAO là suspend và không được chạy trên luồng giao diện',
      ],
      sections: [
        {
          type: 'text',
          md: '**Room** là thư viện bọc SQLite của Google. So với gọi SQLite trực tiếp, Room:\n- kiểm tra câu SQL **lúc biên dịch** (gõ sai tên bảng/cột là báo lỗi ngay),\n- tự chuyển dòng dữ liệu thành đối tượng Kotlin,\n- hỗ trợ `suspend` và `Flow`.\n\nBa thành phần:\n- **@Entity**: một data class = một bảng. Mỗi thuộc tính = một cột. Cần một `@PrimaryKey`.\n- **@Dao**: interface khai báo các thao tác. Room sinh code cài đặt (nhờ KSP, một công cụ sinh code lúc biên dịch).\n- **@Database**: lớp abstract liệt kê các entity và phiên bản, có hàm trả về DAO.\n\nGiống React Native dùng `expo-sqlite` hay WatermelonDB, nhưng gõ SQL sai được báo ngay khi build.',
        },
        {
          type: 'example',
          code: '@Entity(tableName = "ghi_chu")\ndata class GhiChu(\n    @PrimaryKey(autoGenerate = true) val id: Long = 0,   // 0 = để Room tự cấp id\n    val tieuDe: String,\n    val noiDung: String,\n    val taoLuc: Long,\n)\n\n@Dao\ninterface GhiChuDao {\n    @Insert suspend fun them(g: GhiChu): Long             // trả về id mới\n    @Update suspend fun sua(g: GhiChu)\n    @Delete suspend fun xoa(g: GhiChu)\n\n    @Query("SELECT * FROM ghi_chu ORDER BY taoLuc DESC")\n    suspend fun tatCa(): List<GhiChu>\n\n    @Query("SELECT * FROM ghi_chu WHERE id = :id")       // :id gắn với tham số id\n    suspend fun theoId(id: Long): GhiChu?\n}\n\n@Database(entities = [GhiChu::class], version = 1, exportSchema = false)\nabstract class AppDb : RoomDatabase() {\n    abstract fun ghiChuDao(): GhiChuDao\n}\n\n// Tạo một lần cho cả app (thường qua DI, chương 15):\nval db = Room.databaseBuilder(context, AppDb::class.java, "tram-hoc.db").build()',
        },
        {
          type: 'warn',
          md: 'Room **cấm** truy vấn trên luồng giao diện (sẽ ném lỗi), vì đọc đĩa có thể làm app đứng. Khai báo hàm DAO là `suspend` rồi gọi trong `viewModelScope.launch { … }`: Room tự chuyển sang luồng nền.\n\nTrong project của bạn cần plugin KSP và `ksp(libs.androidx.room.compiler)`. Quên dòng này thì Room không sinh code và app crash với lỗi "AppDb_Impl does not exist".',
        },
        {
          type: 'tip',
          md: 'Bài tập chạy Room thật trên Robolectric bằng **database trong bộ nhớ** (`Room.inMemoryDatabaseBuilder`), xóa sạch sau mỗi test. Code test có sẵn `allowMainThreadQueries()` cho gọn; app thật thì không bật.',
        },
      ],
      exercises: [
        {
          id: 'c13-l01-e1',
          kind: 'android',
          level: 2,
          title: 'Bảng ghi chú và DAO cơ bản',
          prompt: 'Viết trọn tầng Room cho ghi chú:\n1. `@Entity(tableName = "ghi_chu") data class GhiChu(id: Long = 0 (khóa chính tự tăng), tieuDe: String, noiDung: String, ghim: Boolean = false)`\n2. `@Dao interface GhiChuDao` với:\n   - `them(g: GhiChu): Long` (trả id mới)\n   - `sua(g: GhiChu)`, `xoa(g: GhiChu)`\n   - `tatCa(): List<GhiChu>`: ghi chú **ghim** lên đầu, sau đó theo `id` giảm dần (mới trước)\n   - `theoId(id: Long): GhiChu?`\n   Tất cả đều `suspend`.\n3. `@Database(entities = [GhiChu::class], version = 1, exportSchema = false) abstract class AppDb : RoomDatabase()` có `abstract fun ghiChuDao(): GhiChuDao`.',
          files: [{
            path: 'GhiChuDb.kt',
            starter: PKG + 'import androidx.room.Dao\nimport androidx.room.Database\nimport androidx.room.Delete\nimport androidx.room.Entity\nimport androidx.room.Insert\nimport androidx.room.PrimaryKey\nimport androidx.room.Query\nimport androidx.room.RoomDatabase\nimport androidx.room.Update\n\n// GhiChu, GhiChuDao, AppDb\n',
            solution: PKG + 'import androidx.room.Dao\nimport androidx.room.Database\nimport androidx.room.Delete\nimport androidx.room.Entity\nimport androidx.room.Insert\nimport androidx.room.PrimaryKey\nimport androidx.room.Query\nimport androidx.room.RoomDatabase\nimport androidx.room.Update\n\n@Entity(tableName = "ghi_chu")\ndata class GhiChu(\n    @PrimaryKey(autoGenerate = true) val id: Long = 0,\n    val tieuDe: String,\n    val noiDung: String,\n    val ghim: Boolean = false,\n)\n\n@Dao\ninterface GhiChuDao {\n    @Insert suspend fun them(g: GhiChu): Long\n    @Update suspend fun sua(g: GhiChu)\n    @Delete suspend fun xoa(g: GhiChu)\n\n    @Query("SELECT * FROM ghi_chu ORDER BY ghim DESC, id DESC")\n    suspend fun tatCa(): List<GhiChu>\n\n    @Query("SELECT * FROM ghi_chu WHERE id = :id")\n    suspend fun theoId(id: Long): GhiChu?\n}\n\n@Database(entities = [GhiChu::class], version = 1, exportSchema = false)\nabstract class AppDb : RoomDatabase() {\n    abstract fun ghiChuDao(): GhiChuDao\n}\n',
          }],
          testCode: PKG + ROBO + `import androidx.room.Room
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private lateinit var db: AppDb
  private lateinit var dao: GhiChuDao

  @Before fun mo() {
    db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), AppDb::class.java).allowMainThreadQueries().build()
    dao = db.ghiChuDao()
  }
  @After fun dong() = db.close()

  @Test fun \`thêm rồi đọc lại theo id\`() = runTest {
    val id = dao.them(GhiChu(tieuDe = "Ôn Room", noiDung = "Entity, DAO, Database"))
    assertTrue(id > 0)
    assertEquals("Ôn Room", dao.theoId(id)?.tieuDe)
    assertNull(dao.theoId(999))
  }

  @Test fun \`ghim lên đầu, còn lại mới trước\`() = runTest {
    dao.them(GhiChu(tieuDe = "A", noiDung = ""))
    dao.them(GhiChu(tieuDe = "B", noiDung = "", ghim = true))
    dao.them(GhiChu(tieuDe = "C", noiDung = ""))
    assertEquals(listOf("B", "C", "A"), dao.tatCa().map { it.tieuDe })
  }

  @Test fun \`sửa và xóa\`() = runTest {
    val id = dao.them(GhiChu(tieuDe = "Cũ", noiDung = "x"))
    dao.sua(dao.theoId(id)!!.copy(tieuDe = "Mới"))
    assertEquals("Mới", dao.theoId(id)?.tieuDe)
    dao.xoa(dao.theoId(id)!!)
    assertTrue(dao.tatCa().isEmpty())
  }
}
`,
          hints: [
            'Khóa chính: `@PrimaryKey(autoGenerate = true) val id: Long = 0`. Cột Boolean được Room lưu thành số 0/1.',
            'Sắp xếp hai tiêu chí: `ORDER BY ghim DESC, id DESC`.',
            'Lớp database: `@Database(entities = [GhiChu::class], version = 1, exportSchema = false) abstract class AppDb : RoomDatabase() { abstract fun ghiChuDao(): GhiChuDao }`.',
          ],
        },
        {
          id: 'c13-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Truy vấn có tham số: tìm kiếm và thống kê',
          prompt: 'Entity `KhoanChi` và database `ChiTieuDb` đã cho sẵn (bảng `khoan_chi`: `id`, `ten`, `soTien`, `danhMuc`, `ngay` dạng `yyyy-MM-dd`). Hoàn thiện `KhoanChiDao` (đã có `them`):\n- `timTheoTen(tuKhoa: String): List<KhoanChi>`: tên **chứa** từ khóa (dùng `LIKE \'%\' || :tuKhoa || \'%\'`), sắp theo `ngay` giảm dần\n- `tongTheoThang(thang: String): Long`: tổng `soTien` của tháng dạng `yyyy-MM` (dùng `ngay LIKE :thang || \'%\'`); không có khoản nào thì trả 0 (gợi ý: `COALESCE(SUM(soTien), 0)`)\n- `xoaTheoId(id: Long): Int`: xóa và trả số dòng đã xóa.',
          files: [{
            path: 'KhoanChiDao.kt',
            starter: PKG + 'import androidx.room.Dao\nimport androidx.room.Insert\nimport androidx.room.Query\n\n@Dao\ninterface KhoanChiDao {\n    @Insert suspend fun them(k: KhoanChi): Long\n\n    // timTheoTen, tongTheoThang, xoaTheoId\n}\n',
            solution: PKG + 'import androidx.room.Dao\nimport androidx.room.Insert\nimport androidx.room.Query\n\n@Dao\ninterface KhoanChiDao {\n    @Insert suspend fun them(k: KhoanChi): Long\n\n    @Query("SELECT * FROM khoan_chi WHERE ten LIKE \'%\' || :tuKhoa || \'%\' ORDER BY ngay DESC")\n    suspend fun timTheoTen(tuKhoa: String): List<KhoanChi>\n\n    @Query("SELECT COALESCE(SUM(soTien), 0) FROM khoan_chi WHERE ngay LIKE :thang || \'%\'")\n    suspend fun tongTheoThang(thang: String): Long\n\n    @Query("DELETE FROM khoan_chi WHERE id = :id")\n    suspend fun xoaTheoId(id: Long): Int\n}\n',
          }],
          support: [{ path: 'ChiTieuDb.kt', code: PKG + 'import androidx.room.Database\nimport androidx.room.Entity\nimport androidx.room.PrimaryKey\nimport androidx.room.RoomDatabase\n\n@Entity(tableName = "khoan_chi")\ndata class KhoanChi(\n    @PrimaryKey(autoGenerate = true) val id: Long = 0,\n    val ten: String,\n    val soTien: Long,\n    val danhMuc: String,\n    val ngay: String,\n)\n\n@Database(entities = [KhoanChi::class], version = 1, exportSchema = false)\nabstract class ChiTieuDb : RoomDatabase() {\n    abstract fun khoanChiDao(): KhoanChiDao\n}\n' }],
          testCode: PKG + ROBO + `import androidx.room.Room
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private lateinit var db: ChiTieuDb
  private lateinit var dao: KhoanChiDao

  @Before fun mo() = runTest {
    db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), ChiTieuDb::class.java).allowMainThreadQueries().build()
    dao = db.khoanChiDao()
    dao.them(KhoanChi(ten = "Cà phê sữa", soTien = 25000, danhMuc = "an", ngay = "2026-11-02"))
    dao.them(KhoanChi(ten = "Bún bò", soTien = 40000, danhMuc = "an", ngay = "2026-11-20"))
    dao.them(KhoanChi(ten = "Cà phê đen", soTien = 20000, danhMuc = "an", ngay = "2026-12-01"))
  }
  @After fun dong() = db.close()

  @Test fun \`tìm theo tên chứa từ khóa, mới trước\`() = runTest {
    assertEquals(listOf("Cà phê đen", "Cà phê sữa"), dao.timTheoTen("Cà phê").map { it.ten })
    assertTrue(dao.timTheoTen("pizza").isEmpty())
  }

  @Test fun \`tổng theo tháng\`() = runTest {
    assertEquals(65000L, dao.tongTheoThang("2026-11"))
    assertEquals(20000L, dao.tongTheoThang("2026-12"))
  }

  @Test fun \`tháng không có khoản nào thì 0\`() = runTest {
    assertEquals(0L, dao.tongTheoThang("2027-01"))
  }

  @Test fun \`xóa theo id trả số dòng đã xóa\`() = runTest {
    val id = dao.timTheoTen("Bún").first().id
    assertEquals(1, dao.xoaTheoId(id))
    assertEquals(0, dao.xoaTheoId(id))
  }
}
`,
          hints: [
            'Trong SQLite, `||` là phép nối chuỗi: `WHERE ten LIKE \'%\' || :tuKhoa || \'%\'`. Trong chuỗi Kotlin dùng nháy đơn cho chuỗi SQL.',
            '`SELECT COALESCE(SUM(soTien), 0) FROM khoan_chi WHERE ngay LIKE :thang || \'%\'`: SUM của tập rỗng là NULL nên cần COALESCE.',
            '`@Query("DELETE FROM khoan_chi WHERE id = :id") suspend fun xoaTheoId(id: Long): Int`.',
          ],
        },
      ],
      quiz: [
        { q: 'Gõ sai tên cột trong @Query thì sao?', options: ['Lỗi lúc biên dịch (KSP báo), không phải lúc chạy', 'App crash lúc chạy', 'Room tự sửa', 'Trả danh sách rỗng'], answer: 0, explain: 'Đây là lợi thế lớn nhất của Room so với SQL thuần.' },
        { q: 'Vì sao hàm DAO nên là suspend?', options: ['Room chạy trên luồng nền, không chặn giao diện', 'Bắt buộc của SQLite', 'Để trả về Flow', 'Để chạy nhanh gấp đôi'], answer: 0, explain: 'Gọi trên luồng giao diện sẽ bị Room ném lỗi.' },
        { q: '`@PrimaryKey(autoGenerate = true) val id: Long = 0` nghĩa là?', options: ['Thêm với id 0 thì Room tự cấp id mới', 'id luôn bằng 0', 'Không có khóa chính', 'id là chuỗi'], answer: 0, explain: '@Insert trả về id mới được cấp.' },
        { q: 'Quên `ksp(libs.androidx.room.compiler)` thì?', options: ['Room không sinh code, app crash "AppDb_Impl does not exist"', 'Không sao', 'Lỗi mạng', 'Room dùng bộ nhớ thay đĩa'], answer: 0, explain: 'KSP là bước sinh code cài đặt DAO và Database.' },
      ],
    },

    // ---------------------------------------------------------------- 13.2
    {
      id: 'c13-l02',
      title: 'Room với Flow: giao diện tự cập nhật',
      minutes: 40,
      prereq: ['c13-l01'],
      concepts: ['room-flow', 'repository', 'state-in', 'sharing-started'],
      goals: [
        'Cho DAO trả Flow để mỗi lần dữ liệu đổi là có danh sách mới',
        'Bọc DAO trong Repository',
        'Biến Flow thành StateFlow trong ViewModel bằng stateIn',
      ],
      sections: [
        {
          type: 'text',
          md: 'Hàm DAO trả `Flow<List<GhiChu>>` (không có `suspend`) thì Room **tự phát lại** danh sách mới mỗi khi bảng thay đổi. Thêm một ghi chú ở màn khác, danh sách ở màn này tự cập nhật, không cần tải lại bằng tay.\n\n```kotlin\n@Query("SELECT * FROM ghi_chu ORDER BY id DESC")\nfun theoDoi(): Flow<List<GhiChu>>\n```\n\nTrong ViewModel, đổi Flow lạnh này thành StateFlow để giao diện thu:\n```kotlin\nval dsGhiChu: StateFlow<List<GhiChu>> = repo.theoDoi()\n    .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())\n```\n- `WhileSubscribed(5_000)`: chỉ chạy truy vấn khi có người thu; giao diện biến mất hơn 5 giây thì ngừng (xoay màn hình chỉ mất chưa tới 5 giây nên không truy vấn lại).\n- `emptyList()`: giá trị ban đầu trong lúc chờ kết quả đầu tiên.',
        },
        {
          type: 'text',
          md: '**Repository** là lớp đứng giữa ViewModel và nguồn dữ liệu (Room, mạng). ViewModel chỉ biết Repository, không biết Room. Lợi ích: test ViewModel bằng Repository giả, và sau này đổi nguồn dữ liệu (thêm mạng ở chương 14) không phải sửa ViewModel.\n\nThường Repository là một **interface** + một lớp cài đặt thật dùng DAO.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: '// WatermelonDB: observe() tự phát lại khi bảng đổi\nconst notes = useObservable(\n  database.get("notes").query().observe(), []\n);',
          kt: '// Room: Flow tự phát lại khi bảng đổi\nval ds by vm.dsGhiChu.collectAsStateWithLifecycle()',
        },
      ],
      exercises: [
        {
          id: 'c13-l02-e1',
          kind: 'android',
          level: 2,
          title: 'DAO trả Flow và Repository',
          prompt: 'Entity `ViecCanLam(id, ten, xong)` và database cho sẵn. Viết:\n1. `ViecDao` có `@Insert suspend fun them(v: ViecCanLam): Long`, `@Update suspend fun sua(v: ViecCanLam)`, và `fun theoDoiChuaXong(): Flow<List<ViecCanLam>>`: các việc `xong = 0`, sắp theo `id` tăng dần.\n2. `interface ViecRepository` có `val chuaXong: Flow<List<ViecCanLam>>`, `suspend fun them(ten: String)`, `suspend fun danhDauXong(v: ViecCanLam)`.\n3. `class ViecRepositoryRoom(private val dao: ViecDao) : ViecRepository` cài đặt bằng DAO (`them` tạo `ViecCanLam(ten = ten.trim())`).\n\nTest thêm việc và đánh dấu xong rồi kiểm tra Flow tự phát danh sách mới.',
          files: [{
            path: 'ViecRepository.kt',
            starter: PKG + 'import androidx.room.Dao\nimport androidx.room.Insert\nimport androidx.room.Query\nimport androidx.room.Update\nimport kotlinx.coroutines.flow.Flow\n\n// ViecDao, ViecRepository, ViecRepositoryRoom\n',
            solution: PKG + 'import androidx.room.Dao\nimport androidx.room.Insert\nimport androidx.room.Query\nimport androidx.room.Update\nimport kotlinx.coroutines.flow.Flow\n\n@Dao\ninterface ViecDao {\n    @Insert suspend fun them(v: ViecCanLam): Long\n    @Update suspend fun sua(v: ViecCanLam)\n\n    @Query("SELECT * FROM viec WHERE xong = 0 ORDER BY id")\n    fun theoDoiChuaXong(): Flow<List<ViecCanLam>>\n}\n\ninterface ViecRepository {\n    val chuaXong: Flow<List<ViecCanLam>>\n    suspend fun them(ten: String)\n    suspend fun danhDauXong(v: ViecCanLam)\n}\n\nclass ViecRepositoryRoom(private val dao: ViecDao) : ViecRepository {\n    override val chuaXong: Flow<List<ViecCanLam>> = dao.theoDoiChuaXong()\n    override suspend fun them(ten: String) { dao.them(ViecCanLam(ten = ten.trim())) }\n    override suspend fun danhDauXong(v: ViecCanLam) { dao.sua(v.copy(xong = true)) }\n}\n',
          }],
          support: [{ path: 'ViecDb.kt', code: PKG + 'import androidx.room.Database\nimport androidx.room.Entity\nimport androidx.room.PrimaryKey\nimport androidx.room.RoomDatabase\n\n@Entity(tableName = "viec")\ndata class ViecCanLam(\n    @PrimaryKey(autoGenerate = true) val id: Long = 0,\n    val ten: String,\n    val xong: Boolean = false,\n)\n\n@Database(entities = [ViecCanLam::class], version = 1, exportSchema = false)\nabstract class ViecDb : RoomDatabase() {\n    abstract fun viecDao(): ViecDao\n}\n' }],
          testCode: PKG + ROBO + `import androidx.room.Room
import app.cash.turbine.test
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private lateinit var db: ViecDb
  private lateinit var repo: ViecRepository

  @Before fun mo() {
    db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), ViecDb::class.java).allowMainThreadQueries().build()
    repo = ViecRepositoryRoom(db.viecDao())
  }
  @After fun dong() = db.close()

  @Test fun \`Flow phát danh sách mới mỗi khi thêm\`() = runTest {
    repo.chuaXong.test {
      assertEquals(emptyList<ViecCanLam>(), awaitItem())
      repo.them("  Học Room ")
      assertEquals(listOf("Học Room"), awaitItem().map { it.ten })
      repo.them("Học Flow")
      assertEquals(listOf("Học Room", "Học Flow"), awaitItem().map { it.ten })
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun \`đánh dấu xong thì biến khỏi danh sách chưa xong\`() = runTest {
    repo.them("A"); repo.them("B")
    repo.chuaXong.test {
      val ds = awaitItem()
      repo.danhDauXong(ds.first())
      assertEquals(listOf("B"), awaitItem().map { it.ten })
      cancelAndIgnoreRemainingEvents()
    }
  }
}
`,
          hints: [
            'Hàm DAO trả Flow **không** có `suspend`: `@Query("SELECT * FROM viec WHERE xong = 0 ORDER BY id") fun theoDoiChuaXong(): Flow<List<ViecCanLam>>`.',
            'Trong `ViecRepositoryRoom`: `override val chuaXong = dao.theoDoiChuaXong()`.',
            '`danhDauXong(v)`: `dao.sua(v.copy(xong = true))`.',
          ],
        },
        {
          id: 'c13-l02-e2',
          kind: 'android',
          level: 3,
          title: 'ViewModel dùng stateIn với Repository giả',
          prompt: 'Viết `ViecViewModel(private val repo: ViecRepository) : ViewModel()` (interface `ViecRepository` và `ViecCanLam` cho sẵn):\n- `uiState: StateFlow<ViecUiState>` tạo từ `repo.chuaXong` bằng `map { ViecUiState(ds = it, soViec = it.size, dangTai = false) }` rồi `stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ViecUiState(dangTai = true))`\n- `them(ten: String)`: bỏ qua nếu `ten` rỗng/toàn khoảng trắng, ngược lại gọi `repo.them(ten)` trong `viewModelScope.launch`\n- `xong(v: ViecCanLam)`: gọi `repo.danhDauXong(v)`.\n\nTest dùng Repository giả trong bộ nhớ, không cần Room: đó chính là lợi ích của interface.',
          files: [{
            path: 'ViecViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.flow.SharingStarted\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.map\nimport kotlinx.coroutines.flow.stateIn\nimport kotlinx.coroutines.launch\n\nclass ViecViewModel(private val repo: ViecRepository) : ViewModel() {\n    // uiState, them, xong\n}\n',
            solution: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.flow.SharingStarted\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.map\nimport kotlinx.coroutines.flow.stateIn\nimport kotlinx.coroutines.launch\n\nclass ViecViewModel(private val repo: ViecRepository) : ViewModel() {\n    val uiState: StateFlow<ViecUiState> = repo.chuaXong\n        .map { ViecUiState(ds = it, soViec = it.size, dangTai = false) }\n        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ViecUiState(dangTai = true))\n\n    fun them(ten: String) {\n        if (ten.isBlank()) return\n        viewModelScope.launch { repo.them(ten) }\n    }\n\n    fun xong(v: ViecCanLam) {\n        viewModelScope.launch { repo.danhDauXong(v) }\n    }\n}\n',
          }],
          support: [{ path: 'ViecModel.kt', code: PKG + 'import kotlinx.coroutines.flow.Flow\n\ndata class ViecCanLam(val id: Long = 0, val ten: String, val xong: Boolean = false)\n\ndata class ViecUiState(val ds: List<ViecCanLam> = emptyList(), val soViec: Int = 0, val dangTai: Boolean = false)\n\ninterface ViecRepository {\n    val chuaXong: Flow<List<ViecCanLam>>\n    suspend fun them(ten: String)\n    suspend fun danhDauXong(v: ViecCanLam)\n}\n' }],
          testCode: PKG + `import app.cash.turbine.test
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.test.*
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TestWatcher
import org.junit.runner.Description

@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule(val d: TestDispatcher = UnconfinedTestDispatcher()) : TestWatcher() {
  override fun starting(description: Description) = Dispatchers.setMain(d)
  override fun finished(description: Description) = Dispatchers.resetMain()
}

class RepoGia : ViecRepository {
  val tatCa = MutableStateFlow(listOf<ViecCanLam>())
  var soLanThem = 0
  override val chuaXong: Flow<List<ViecCanLam>> = tatCa.map { ds -> ds.filter { !it.xong } }
  override suspend fun them(ten: String) { soLanThem++; tatCa.value = tatCa.value + ViecCanLam(id = tatCa.value.size + 1L, ten = ten.trim()) }
  override suspend fun danhDauXong(v: ViecCanLam) { tatCa.value = tatCa.value.map { if (it.id == v.id) it.copy(xong = true) else it } }
}

@OptIn(ExperimentalCoroutinesApi::class)
class BaiTest {
  @get:Rule val main = MainDispatcherRule()

  @Test fun \`ban đầu đang tải, sau đó có dữ liệu\`() = runTest {
    val vm = ViecViewModel(RepoGia())
    assertTrue(vm.uiState.value.dangTai)
    vm.uiState.test {
      val s = awaitItem()
      assertFalse(s.dangTai)
      assertEquals(0, s.soViec)
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun \`thêm việc thì state cập nhật, tên rỗng bị bỏ qua\`() = runTest {
    val repo = RepoGia()
    val vm = ViecViewModel(repo)
    vm.uiState.test {
      awaitItem()
      vm.them("   ")
      vm.them("Học stateIn")
      val s = awaitItem()
      assertEquals(listOf("Học stateIn"), s.ds.map { it.ten })
      assertEquals(1, s.soViec)
      assertEquals(1, repo.soLanThem)
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun \`đánh dấu xong thì giảm số việc\`() = runTest {
    val repo = RepoGia()
    val vm = ViecViewModel(repo)
    vm.uiState.test {
      awaitItem()
      vm.them("A"); awaitItem()
      vm.them("B"); val s = awaitItem()
      vm.xong(s.ds.first())
      assertEquals(listOf("B"), awaitItem().ds.map { it.ten })
      cancelAndIgnoreRemainingEvents()
    }
  }
}
`,
          hints: [
            '`val uiState = repo.chuaXong.map { ViecUiState(ds = it, soViec = it.size) }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ViecUiState(dangTai = true))`.',
            '`them`: `if (ten.isBlank()) return` rồi `viewModelScope.launch { repo.them(ten) }`.',
            'Giá trị ban đầu `ViecUiState(dangTai = true)` là thứ giao diện thấy trước khi Flow phát lần đầu.',
          ],
        },
      ],
      quiz: [
        { q: 'Hàm DAO trả `Flow<List<T>>` có cần `suspend` không?', options: ['Không; Flow tự chạy trên luồng nền khi được thu', 'Có, bắt buộc', 'Chỉ khi có tham số', 'Chỉ trên Android 14'], answer: 0, explain: 'suspend dành cho truy vấn một lần.' },
        { q: '`SharingStarted.WhileSubscribed(5_000)` có lợi gì?', options: ['Ngừng truy vấn khi không ai thu quá 5 giây, nhưng xoay màn hình không phải chạy lại', 'Truy vấn mỗi 5 giây', 'Giới hạn 5000 dòng', 'Tự xóa cache'], answer: 0, explain: 'Cân bằng giữa tiết kiệm tài nguyên và tránh tải lại.' },
        { q: 'Vì sao ViewModel phụ thuộc interface Repository thay vì DAO?', options: ['Dễ test bằng repo giả và đổi nguồn dữ liệu mà không sửa ViewModel', 'Room cấm ViewModel dùng DAO', 'Để chạy nhanh hơn', 'Không có lý do'], answer: 0, explain: 'Bài 13.2 vừa test ViewModel không cần database.' },
      ],
    },

    // ---------------------------------------------------------------- 13.3
    {
      id: 'c13-l03',
      title: 'DataStore cho cài đặt',
      minutes: 30,
      prereq: ['c13-l02'],
      concepts: ['datastore', 'preferences-keys', 'settings'],
      goals: [
        'Biết khi nào dùng DataStore thay vì Room',
        'Đọc cài đặt bằng Flow, ghi bằng edit { }',
        'Gom cài đặt thành một data class',
      ],
      sections: [
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: 'await AsyncStorage.setItem("budget", String(1000000));\nconst v = Number(await AsyncStorage.getItem("budget") ?? 0);',
          kt: 'val NGAN_SACH = longPreferencesKey("ngan_sach")\n\nsuspend fun doi(v: Long) = store.edit { it[NGAN_SACH] = v }\nval nganSach: Flow<Long> = store.data.map { it[NGAN_SACH] ?: 0L }',
        },
        {
          type: 'text',
          md: '**Preferences DataStore** lưu các cặp khóa–giá trị nhỏ (chế độ tối, ngân sách tháng, đã xem hướng dẫn chưa…). Nó thay cho `SharedPreferences` cũ: chạy bất đồng bộ (không chặn giao diện), đọc bằng `Flow`, ghi an toàn kể cả khi nhiều chỗ cùng ghi.\n\n- Khóa có kiểu: `booleanPreferencesKey("che_do_toi")`, `longPreferencesKey`, `stringPreferencesKey`…\n- Đọc: `store.data.map { prefs -> prefs[KHOA] ?: macDinh }`\n- Ghi: `store.edit { prefs -> prefs[KHOA] = giaTri }` (hàm suspend)\n- Tạo kho trong app thật, đặt ở cấp file (top-level) để chỉ có **một** kho cho mỗi tên:\n```kotlin\nval Context.khoCaiDat: DataStore<Preferences> by preferencesDataStore(name = "cai_dat")\n```\n\nDữ liệu có cấu trúc, nhiều dòng (danh sách chi tiêu) thì dùng Room. Cài đặt lẻ thì dùng DataStore.',
        },
        {
          type: 'tip',
          md: 'Lớp nhận `DataStore<Preferences>` qua constructor (không tự tạo bên trong) thì test được bằng kho giả, giống Repository ở bài trước. Code test của bài này có lớp `KhoGia` là một DataStore trong bộ nhớ.',
        },
      ],
      exercises: [
        {
          id: 'c13-l03-e1',
          kind: 'android',
          level: 2,
          title: 'Kho cài đặt: ngân sách tháng và chế độ tối',
          prompt: 'Viết `CaiDatRepository(private val store: DataStore<Preferences>)`:\n- `nganSach: Flow<Long>`: mặc định `0`\n- `cheDoToi: Flow<Boolean>`: mặc định `false`\n- `suspend fun doiNganSach(v: Long)`: số âm thì lưu `0`\n- `suspend fun batTatCheDoToi()`: đảo giá trị hiện tại\n- `caiDat: Flow<CaiDat>` gộp hai giá trị trên vào data class `CaiDat(nganSach, cheDoToi)` (cho sẵn), đọc trong **một** lần `store.data.map { … }`.\n\nDùng hai khóa `longPreferencesKey("ngan_sach")` và `booleanPreferencesKey("che_do_toi")`.',
          files: [{
            path: 'CaiDatRepository.kt',
            starter: PKG + 'import androidx.datastore.core.DataStore\nimport androidx.datastore.preferences.core.Preferences\nimport androidx.datastore.preferences.core.booleanPreferencesKey\nimport androidx.datastore.preferences.core.edit\nimport androidx.datastore.preferences.core.longPreferencesKey\nimport kotlinx.coroutines.flow.Flow\nimport kotlinx.coroutines.flow.map\n\nclass CaiDatRepository(private val store: DataStore<Preferences>) {\n    // khóa, nganSach, cheDoToi, caiDat, doiNganSach, batTatCheDoToi\n}\n',
            solution: PKG + 'import androidx.datastore.core.DataStore\nimport androidx.datastore.preferences.core.Preferences\nimport androidx.datastore.preferences.core.booleanPreferencesKey\nimport androidx.datastore.preferences.core.edit\nimport androidx.datastore.preferences.core.longPreferencesKey\nimport kotlinx.coroutines.flow.Flow\nimport kotlinx.coroutines.flow.map\n\nclass CaiDatRepository(private val store: DataStore<Preferences>) {\n    private val NGAN_SACH = longPreferencesKey("ngan_sach")\n    private val CHE_DO_TOI = booleanPreferencesKey("che_do_toi")\n\n    val nganSach: Flow<Long> = store.data.map { it[NGAN_SACH] ?: 0L }\n    val cheDoToi: Flow<Boolean> = store.data.map { it[CHE_DO_TOI] ?: false }\n    val caiDat: Flow<CaiDat> = store.data.map { CaiDat(it[NGAN_SACH] ?: 0L, it[CHE_DO_TOI] ?: false) }\n\n    suspend fun doiNganSach(v: Long) {\n        store.edit { it[NGAN_SACH] = v.coerceAtLeast(0) }\n    }\n\n    suspend fun batTatCheDoToi() {\n        store.edit { it[CHE_DO_TOI] = !(it[CHE_DO_TOI] ?: false) }\n    }\n}\n',
          }],
          support: [{ path: 'CaiDat.kt', code: PKG + 'data class CaiDat(val nganSach: Long, val cheDoToi: Boolean)\n' }],
          testCode: PKG + `import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.emptyPreferences
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test
` + FAKE_STORE + `
class BaiTest {
  @Test fun \`chưa lưu gì thì dùng giá trị mặc định\`() = runTest {
    val r = CaiDatRepository(KhoGia())
    assertEquals(0L, r.nganSach.first())
    assertFalse(r.cheDoToi.first())
  }

  @Test fun \`đổi ngân sách, số âm thành 0\`() = runTest {
    val r = CaiDatRepository(KhoGia())
    r.doiNganSach(3_000_000)
    assertEquals(3_000_000L, r.nganSach.first())
    r.doiNganSach(-5)
    assertEquals(0L, r.nganSach.first())
  }

  @Test fun \`bật tắt chế độ tối\`() = runTest {
    val r = CaiDatRepository(KhoGia())
    r.batTatCheDoToi()
    assertTrue(r.cheDoToi.first())
    r.batTatCheDoToi()
    assertFalse(r.cheDoToi.first())
  }

  @Test fun \`gộp thành data class\`() = runTest {
    val kho = KhoGia()
    CaiDatRepository(kho).doiNganSach(2_000_000)
    CaiDatRepository(kho).batTatCheDoToi()
    assertEquals(CaiDat(2_000_000, true), CaiDatRepository(kho).caiDat.first())
  }
}
`,
          hints: [
            'Khai báo khóa trong lớp: `private val NGAN_SACH = longPreferencesKey("ngan_sach")`.',
            'Đọc: `store.data.map { it[NGAN_SACH] ?: 0L }`; ghi: `store.edit { it[NGAN_SACH] = v.coerceAtLeast(0) }`.',
            'Đảo: `store.edit { it[CHE_DO_TOI] = !(it[CHE_DO_TOI] ?: false) }`.',
          ],
        },
        {
          id: 'c13-l03-e2',
          kind: 'android',
          level: 2,
          title: 'Lần đầu mở app: hiện hướng dẫn một lần',
          prompt: 'App muốn hiện màn hướng dẫn **chỉ lần đầu**, và đếm số lần mở app. Viết `KhoiDongRepository(private val store: DataStore<Preferences>)`:\n- `daXemHuongDan: Flow<Boolean>` (mặc định false)\n- `suspend fun danhDauDaXem()`\n- `suspend fun ghiNhanMoApp(): Int`: tăng số lần mở (khóa `intPreferencesKey("so_lan_mo")`) và **trả về** số lần sau khi tăng (gợi ý: `edit` trả về Preferences mới)\n- `suspend fun canHienHuongDan(): Boolean`: true khi chưa xem hướng dẫn (dùng `first()` để đọc một lần).',
          files: [{
            path: 'KhoiDongRepository.kt',
            starter: PKG + 'import androidx.datastore.core.DataStore\nimport androidx.datastore.preferences.core.Preferences\nimport androidx.datastore.preferences.core.booleanPreferencesKey\nimport androidx.datastore.preferences.core.edit\nimport androidx.datastore.preferences.core.intPreferencesKey\nimport kotlinx.coroutines.flow.Flow\nimport kotlinx.coroutines.flow.first\nimport kotlinx.coroutines.flow.map\n\nclass KhoiDongRepository(private val store: DataStore<Preferences>) {\n}\n',
            solution: PKG + 'import androidx.datastore.core.DataStore\nimport androidx.datastore.preferences.core.Preferences\nimport androidx.datastore.preferences.core.booleanPreferencesKey\nimport androidx.datastore.preferences.core.edit\nimport androidx.datastore.preferences.core.intPreferencesKey\nimport kotlinx.coroutines.flow.Flow\nimport kotlinx.coroutines.flow.first\nimport kotlinx.coroutines.flow.map\n\nclass KhoiDongRepository(private val store: DataStore<Preferences>) {\n    private val DA_XEM = booleanPreferencesKey("da_xem_huong_dan")\n    private val SO_LAN_MO = intPreferencesKey("so_lan_mo")\n\n    val daXemHuongDan: Flow<Boolean> = store.data.map { it[DA_XEM] ?: false }\n\n    suspend fun danhDauDaXem() { store.edit { it[DA_XEM] = true } }\n\n    suspend fun ghiNhanMoApp(): Int {\n        val moi = store.edit { it[SO_LAN_MO] = (it[SO_LAN_MO] ?: 0) + 1 }\n        return moi[SO_LAN_MO] ?: 0\n    }\n\n    suspend fun canHienHuongDan(): Boolean = !daXemHuongDan.first()\n}\n',
          }],
          testCode: PKG + `import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.emptyPreferences
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test
` + FAKE_STORE + `
class BaiTest {
  @Test fun \`lần đầu cần hiện hướng dẫn, xem xong thì thôi\`() = runTest {
    val kho = KhoGia()
    val r = KhoiDongRepository(kho)
    assertTrue(r.canHienHuongDan())
    r.danhDauDaXem()
    assertFalse(r.canHienHuongDan())
    assertFalse("mở lại app (đối tượng mới, cùng kho) vẫn nhớ", KhoiDongRepository(kho).canHienHuongDan())
  }

  @Test fun \`đếm số lần mở app\`() = runTest {
    val kho = KhoGia()
    assertEquals(1, KhoiDongRepository(kho).ghiNhanMoApp())
    assertEquals(2, KhoiDongRepository(kho).ghiNhanMoApp())
    assertEquals(3, KhoiDongRepository(kho).ghiNhanMoApp())
  }
}
`,
          hints: [
            'Ba khóa/hai khóa: `booleanPreferencesKey("da_xem_huong_dan")` và `intPreferencesKey("so_lan_mo")`.',
            '`store.edit { … }` trả về Preferences sau khi sửa: `val moi = store.edit { it[SO_LAN_MO] = (it[SO_LAN_MO] ?: 0) + 1 }; return moi[SO_LAN_MO] ?: 0`.',
            '`canHienHuongDan() = !daXemHuongDan.first()`: `first()` lấy một giá trị rồi ngừng thu.',
          ],
        },
      ],
      quiz: [
        { q: 'Lưu danh sách 500 khoản chi nên dùng gì?', options: ['Room', 'DataStore', 'SavedStateHandle', 'Biến toàn cục'], answer: 0, explain: 'DataStore dành cho cài đặt nhỏ dạng khóa–giá trị.' },
        { q: '`store.data.map { it[KHOA] ?: 0L }` trả về gì?', options: ['Flow<Long> phát giá trị mỗi khi cài đặt đổi', 'Long', 'Preferences', 'Unit'], answer: 0, explain: 'Đọc một lần thì gọi .first() trong coroutine.' },
        { q: 'Vì sao khai báo `preferencesDataStore(name = …)` ở cấp file, không tạo mới mỗi lần?', options: ['Mỗi tên file chỉ được một kho; tạo nhiều kho cùng tên gây lỗi', 'Để code ngắn hơn', 'Vì Kotlin bắt buộc', 'Để chạy trên luồng chính'], answer: 0, explain: 'Hai kho cùng ghi một file sẽ báo lỗi "multiple DataStores active".' },
      ],
    },

    // ---------------------------------------------------------------- 13.4
    {
      id: 'c13-l04',
      title: 'Migration cơ bản: nâng phiên bản database không mất dữ liệu',
      minutes: 35,
      prereq: ['c13-l01'],
      concepts: ['room-migration', 'schema-version', 'alter-table'],
      goals: [
        'Hiểu vì sao đổi Entity phải tăng version và viết Migration',
        'Viết Migration thêm cột bằng ALTER TABLE, khớp đúng định nghĩa Entity',
        'Biết rủi ro của fallbackToDestructiveMigration',
      ],
      sections: [
        {
          type: 'text',
          md: 'App đã lên Play Store, người dùng đã có dữ liệu. Bản mới bạn thêm cột `ghim` vào bảng `ghi_chu`. Trên máy người dùng, file database vẫn là cấu trúc **cũ**. Room phát hiện cấu trúc không khớp và **crash** ngay lúc mở database, trừ khi bạn:\n1. tăng `version` trong `@Database` (1 → 2),\n2. cung cấp `Migration(1, 2)` chứa câu SQL biến cấu trúc cũ thành mới.\n\n```kotlin\nval MIGRATION_1_2 = object : Migration(1, 2) {\n    override fun migrate(db: SupportSQLiteDatabase) {\n        db.execSQL("ALTER TABLE ghi_chu ADD COLUMN ghim INTEGER NOT NULL DEFAULT 0")\n    }\n}\n\nRoom.databaseBuilder(context, AppDb::class.java, "tram-hoc.db")\n    .addMigrations(MIGRATION_1_2)\n    .build()\n```\nSau khi migrate, Room so cấu trúc thật với Entity. Cột thêm vào phải khớp: Boolean là `INTEGER NOT NULL`; nếu dùng `DEFAULT 0` thì Entity cũng phải khai `@ColumnInfo(defaultValue = "0")`.',
        },
        {
          type: 'warn',
          md: '`.fallbackToDestructiveMigration()` = "không khớp thì xóa sạch database tạo lại". Tiện lúc đang phát triển, nhưng bật trên bản phát hành thì người dùng **mất hết dữ liệu** khi cập nhật app. Phỏng vấn hay hỏi câu này.\n\nRoom còn có **AutoMigration** cho thay đổi đơn giản (thêm cột, thêm bảng), nhưng cần bật xuất schema (`exportSchema = true` + thư mục schema). Hiểu Migration thủ công trước để biết AutoMigration làm gì.',
        },
      ],
      exercises: [
        {
          id: 'c13-l04-e1',
          kind: 'android',
          level: 3,
          title: 'Thêm cột ghim mà không mất ghi chú cũ',
          prompt: 'Phiên bản 1 của app (cho sẵn: `GhiChuV1`, `DbV1`, bảng `ghi_chu` gồm `id`, `tieuDe`) đã có dữ liệu. Phiên bản 2 (cho sẵn: `GhiChuV2` có thêm `@ColumnInfo(defaultValue = "0") val ghim: Boolean = false`, `DbV2` với `version = 2`).\n\nViết `val MIGRATION_1_2: Migration` thêm cột `ghim` sao cho:\n- ghi chú cũ còn nguyên, có `ghim = false`\n- Room mở được `DbV2` (cấu trúc khớp Entity).\n\nViết thêm `fun moDbV2(context: Context, ten: String): DbV2` dựng database với migration này.',
          files: [{
            path: 'Migration12.kt',
            starter: PKG + 'import android.content.Context\nimport androidx.room.Room\nimport androidx.room.migration.Migration\nimport androidx.sqlite.db.SupportSQLiteDatabase\n\nval MIGRATION_1_2: Migration = object : Migration(1, 2) {\n    override fun migrate(db: SupportSQLiteDatabase) {\n        // ALTER TABLE ...\n    }\n}\n\nfun moDbV2(context: Context, ten: String): DbV2 =\n    Room.databaseBuilder(context, DbV2::class.java, ten).build()\n',
            solution: PKG + 'import android.content.Context\nimport androidx.room.Room\nimport androidx.room.migration.Migration\nimport androidx.sqlite.db.SupportSQLiteDatabase\n\nval MIGRATION_1_2: Migration = object : Migration(1, 2) {\n    override fun migrate(db: SupportSQLiteDatabase) {\n        db.execSQL("ALTER TABLE ghi_chu ADD COLUMN ghim INTEGER NOT NULL DEFAULT 0")\n    }\n}\n\nfun moDbV2(context: Context, ten: String): DbV2 =\n    Room.databaseBuilder(context, DbV2::class.java, ten)\n        .addMigrations(MIGRATION_1_2)\n        .build()\n',
          }],
          support: [{ path: 'DbPhienBan.kt', code: PKG + 'import androidx.room.ColumnInfo\nimport androidx.room.Dao\nimport androidx.room.Database\nimport androidx.room.Entity\nimport androidx.room.Insert\nimport androidx.room.PrimaryKey\nimport androidx.room.Query\nimport androidx.room.RoomDatabase\n\n// ----- Phiên bản 1 (app cũ) -----\n@Entity(tableName = "ghi_chu")\ndata class GhiChuV1(@PrimaryKey(autoGenerate = true) val id: Long = 0, val tieuDe: String)\n\n@Dao\ninterface DaoV1 { @Insert suspend fun them(g: GhiChuV1): Long }\n\n@Database(entities = [GhiChuV1::class], version = 1, exportSchema = false)\nabstract class DbV1 : RoomDatabase() { abstract fun dao(): DaoV1 }\n\n// ----- Phiên bản 2 (app mới): thêm cột ghim -----\n@Entity(tableName = "ghi_chu")\ndata class GhiChuV2(\n    @PrimaryKey(autoGenerate = true) val id: Long = 0,\n    val tieuDe: String,\n    @ColumnInfo(defaultValue = "0") val ghim: Boolean = false,\n)\n\n@Dao\ninterface DaoV2 {\n    @Query("SELECT * FROM ghi_chu ORDER BY id") suspend fun tatCa(): List<GhiChuV2>\n    @Insert suspend fun them(g: GhiChuV2): Long\n}\n\n@Database(entities = [GhiChuV2::class], version = 2, exportSchema = false)\nabstract class DbV2 : RoomDatabase() { abstract fun dao(): DaoV2 }\n' }],
          testCode: PKG + `import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val ctx: Context get() = ApplicationProvider.getApplicationContext()

  @Test fun \`nâng từ v1 lên v2 giữ nguyên dữ liệu cũ\`() = runTest {
    val ten = "migrate-test.db"
    ctx.deleteDatabase(ten)
    val v1 = Room.databaseBuilder(ctx, DbV1::class.java, ten).allowMainThreadQueries().build()
    v1.dao().them(GhiChuV1(tieuDe = "Ghi chú từ bản cũ"))
    v1.dao().them(GhiChuV1(tieuDe = "Cái thứ hai"))
    v1.close()

    val v2 = moDbV2(ctx, ten)
    val ds = v2.dao().tatCa()
    assertEquals(listOf("Ghi chú từ bản cũ", "Cái thứ hai"), ds.map { it.tieuDe })
    assertTrue(ds.none { it.ghim })
    v2.dao().them(GhiChuV2(tieuDe = "Mới", ghim = true))
    assertTrue(v2.dao().tatCa().last().ghim)
    v2.close()
  }

  @Test fun \`migration khai báo đúng phiên bản\`() {
    assertEquals(1, MIGRATION_1_2.startVersion)
    assertEquals(2, MIGRATION_1_2.endVersion)
  }
}
`,
          hints: [
            'Câu SQL: `ALTER TABLE ghi_chu ADD COLUMN ghim INTEGER NOT NULL DEFAULT 0` (Boolean trong SQLite là INTEGER).',
            'Gọi trong `migrate`: `db.execSQL("…")`.',
            'Nhớ `.addMigrations(MIGRATION_1_2)` trong `moDbV2`, nếu không Room báo thiếu đường nâng cấp từ 1 lên 2.',
          ],
        },
        {
          id: 'c13-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Chọn chiến lược khi đổi cấu trúc',
          prompt: 'Viết hàm thuần `chienLuocNangCap(daPhatHanh: Boolean, coDuLieuNguoiDung: Boolean, thayDoiDonGian: Boolean): ChienLuoc` (enum cho sẵn) theo nguyên tắc của bài:\n- chưa phát hành (đang phát triển): `XOA_TAO_LAI` (fallbackToDestructiveMigration chấp nhận được)\n- đã phát hành nhưng **không** có dữ liệu người dùng cần giữ (ví dụ chỉ là cache tải lại được từ mạng): `XOA_TAO_LAI`\n- đã phát hành, có dữ liệu người dùng, thay đổi đơn giản (thêm cột/bảng): `AUTO_MIGRATION`\n- đã phát hành, có dữ liệu người dùng, thay đổi phức tạp (đổi tên, tách bảng, đổi kiểu): `MIGRATION_THU_CONG`.',
          files: [{
            path: 'ChienLuocNangCap.kt',
            starter: PKG + 'fun chienLuocNangCap(daPhatHanh: Boolean, coDuLieuNguoiDung: Boolean, thayDoiDonGian: Boolean): ChienLuoc {\n    TODO()\n}\n',
            solution: PKG + 'fun chienLuocNangCap(daPhatHanh: Boolean, coDuLieuNguoiDung: Boolean, thayDoiDonGian: Boolean): ChienLuoc = when {\n    !daPhatHanh -> ChienLuoc.XOA_TAO_LAI\n    !coDuLieuNguoiDung -> ChienLuoc.XOA_TAO_LAI\n    thayDoiDonGian -> ChienLuoc.AUTO_MIGRATION\n    else -> ChienLuoc.MIGRATION_THU_CONG\n}\n',
          }],
          support: [{ path: 'ChienLuoc.kt', code: PKG + 'enum class ChienLuoc { XOA_TAO_LAI, AUTO_MIGRATION, MIGRATION_THU_CONG }\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  @Test fun \`đang phát triển thì xóa tạo lại\`() {
    assertEquals(ChienLuoc.XOA_TAO_LAI, chienLuocNangCap(daPhatHanh = false, coDuLieuNguoiDung = true, thayDoiDonGian = false))
  }
  @Test fun \`chỉ là cache thì xóa tạo lại\`() {
    assertEquals(ChienLuoc.XOA_TAO_LAI, chienLuocNangCap(daPhatHanh = true, coDuLieuNguoiDung = false, thayDoiDonGian = false))
  }
  @Test fun \`dữ liệu người dùng + thêm cột thì AutoMigration\`() {
    assertEquals(ChienLuoc.AUTO_MIGRATION, chienLuocNangCap(daPhatHanh = true, coDuLieuNguoiDung = true, thayDoiDonGian = true))
  }
  @Test fun \`dữ liệu người dùng + đổi phức tạp thì viết tay\`() {
    assertEquals(ChienLuoc.MIGRATION_THU_CONG, chienLuocNangCap(daPhatHanh = true, coDuLieuNguoiDung = true, thayDoiDonGian = false))
  }
}
`,
          hints: [
            'Dùng `when { … }` không đối số, xét từ trường hợp "an toàn để xóa" trước.',
            'Hai trường hợp đầu cùng trả `XOA_TAO_LAI`: `!daPhatHanh` hoặc `!coDuLieuNguoiDung`.',
            'Còn lại tách bằng `thayDoiDonGian`.',
          ],
        },
      ],
      quiz: [
        { q: 'Thêm cột vào Entity mà quên tăng version, chạy trên máy đã có database cũ thì sao?', options: ['Room crash vì cấu trúc không khớp (yêu cầu migration)', 'Room tự thêm cột', 'Dữ liệu tự xóa', 'Không sao'], answer: 0, explain: 'Room kiểm tra schema mỗi lần mở database.' },
        { q: 'Bật fallbackToDestructiveMigration trên bản phát hành có rủi ro gì?', options: ['Người dùng mất hết dữ liệu khi cập nhật app', 'App chậm hơn', 'Không thể thêm cột', 'Không có rủi ro'], answer: 0, explain: 'Chỉ dùng khi dữ liệu tải lại được (cache) hoặc đang phát triển.' },
        { q: 'Boolean trong Room lưu xuống SQLite thành kiểu gì?', options: ['INTEGER (0/1)', 'TEXT ("true"/"false")', 'BOOLEAN', 'REAL'], answer: 0, explain: 'SQLite không có kiểu boolean riêng.' },
      ],
    },
  ],
};
