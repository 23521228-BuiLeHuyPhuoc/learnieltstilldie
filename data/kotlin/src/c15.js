/* Xưởng Kotlin · Chương 15: Dependency Injection và kiến trúc nhiều lớp.
   Bài Hilt chấm bằng test Hilt thật (@HiltAndroidTest + Robolectric + HiltTestApplication). Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const HILT_TEST_HEAD = PKG + `import dagger.hilt.android.testing.HiltAndroidRule
import dagger.hilt.android.testing.HiltAndroidTest
import dagger.hilt.android.testing.HiltTestApplication
import javax.inject.Inject
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
`;
const CHI_TIEU_MODEL = PKG + 'data class ChiTieu(val id: Long, val ten: String, val soTien: Long, val danhMuc: String, val ngay: String)\n\ninterface ChiTieuRepo {\n    suspend fun tatCa(): List<ChiTieu>\n    suspend fun them(c: ChiTieu)\n}\n';

module.exports = {
  id: 'c15',
  part: 'android',
  no: 15,
  title: 'Dependency Injection và kiến trúc nhiều lớp',
  summary: 'Vì sao lớp không nên tự tạo thứ nó cần, DI bằng tay với constructor và container, Hilt (Inject, Module, Binds, Provides, Singleton, Qualifier), tầng domain với UseCase, và chia package theo tính năng như dự án thật.',
  lessons: [
    // ---------------------------------------------------------------- 15.1
    {
      id: 'c15-l01',
      title: 'Vì sao cần Dependency Injection',
      minutes: 35,
      prereq: ['c13-l02'],
      concepts: ['dependency-injection', 'constructor-injection', 'fake', 'app-container'],
      goals: [
        'Nhận ra lớp "tự tạo phụ thuộc" khó test và khó đổi',
        'Chuyển sang nhận phụ thuộc qua constructor (constructor injection)',
        'Gom việc tạo đối tượng vào một container dùng chung',
      ],
      sections: [
        {
          type: 'text',
          md: '**Phụ thuộc (dependency)** là thứ một lớp cần để làm việc: ViewModel cần Repository, Repository cần DAO và API.\n\nCách "tự tạo":\n```kotlin\nclass BaoCaoViewModel : ViewModel() {\n    private val repo = ChiTieuRepoRoom(AppDb.getInstance(context).dao())   // ở đâu ra context?\n}\n```\nVấn đề: không thay được repo giả khi test, mỗi chỗ tự tạo một bản (có thể mở database 2 lần), và đổi cách tạo thì phải sửa khắp nơi.\n\n**Dependency Injection (DI)**: lớp chỉ **khai báo** thứ nó cần qua constructor, còn ai đó bên ngoài **đưa vào**:\n```kotlin\nclass BaoCaoViewModel(private val repo: ChiTieuRepo) : ViewModel()\n```\nTest thì đưa repo giả; app thật thì đưa repo dùng Room. Bạn đã làm thế từ chương 13 (ViewModel nhận Repository). DI chỉ là đặt tên và làm có hệ thống.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: '// Truyền phụ thuộc qua props/Context thay vì import cứng\nconst ApiContext = createContext<Api>(realApi);\n\nfunction Report() {\n  const api = useContext(ApiContext);   // test bọc Provider với api giả\n}',
          kt: '// Truyền phụ thuộc qua constructor\nclass BaoCao(private val repo: ChiTieuRepo)\n\n// App thật\nBaoCao(ChiTieuRepoRoom(dao))\n// Test\nBaoCao(RepoGia(listOf(...)))',
        },
        {
          type: 'text',
          md: '**DI bằng tay với container.** Trước khi dùng thư viện, nhiều app gom việc tạo đối tượng vào một lớp `AppContainer`, tạo một lần trong `Application`:\n```kotlin\nclass AppContainer(context: Context) {\n    private val db by lazy { Room.databaseBuilder(context, AppDb::class.java, "app.db").build() }\n    val chiTieuRepo: ChiTieuRepo by lazy { ChiTieuRepoRoom(db.chiTieuDao()) }\n}\n```\n`by lazy` tạo khi dùng lần đầu và dùng lại về sau (singleton trong container). App lớn có hàng trăm lớp, viết container tay rất mệt, nên ta dùng **Hilt** (bài sau) để sinh code này tự động. Hiểu DI tay trước thì Hilt không còn là "phép thuật".',
        },
      ],
      exercises: [
        {
          id: 'c15-l01-e1',
          kind: 'android',
          level: 1,
          title: 'Chuyển sang nhận phụ thuộc qua constructor',
          prompt: '`BaoCaoChiTieu` đang **tự tạo** `KhoChiTieuThat()` bên trong nên không test được. Sửa lại:\n- `class BaoCaoChiTieu(private val kho: KhoChiTieu)` nhận phụ thuộc là **interface** `KhoChiTieu` (cho sẵn)\n- `fun tongThang(thang: String): Long`: tổng tiền các khoản có `ngay` bắt đầu bằng `thang` (dạng `yyyy-MM`)\n- `fun danhMucChiNhieuNhat(): String?`: tên danh mục có tổng tiền lớn nhất, không có khoản nào thì null.\n\nXóa dòng tự tạo kho. Test sẽ truyền kho giả.',
          files: [{
            path: 'BaoCaoChiTieu.kt',
            starter: PKG + 'class BaoCaoChiTieu {\n    private val kho = KhoChiTieuThat()   // tự tạo: không test được\n\n    fun tongThang(thang: String): Long =\n        kho.tatCa().filter { it.ngay.startsWith(thang) }.sumOf { it.soTien }\n\n    fun danhMucChiNhieuNhat(): String? = TODO()\n}\n',
            solution: PKG + 'class BaoCaoChiTieu(private val kho: KhoChiTieu) {\n    fun tongThang(thang: String): Long =\n        kho.tatCa().filter { it.ngay.startsWith(thang) }.sumOf { it.soTien }\n\n    fun danhMucChiNhieuNhat(): String? =\n        kho.tatCa().groupBy { it.danhMuc }\n            .mapValues { (_, ds) -> ds.sumOf { it.soTien } }\n            .maxByOrNull { it.value }?.key\n}\n',
          }],
          support: [{ path: 'KhoChiTieu.kt', code: PKG + 'data class KhoanChi(val ten: String, val soTien: Long, val danhMuc: String, val ngay: String)\n\ninterface KhoChiTieu {\n    fun tatCa(): List<KhoanChi>\n}\n\n/** Kho thật (giả sử đọc database). Không dùng được trong test. */\nclass KhoChiTieuThat : KhoChiTieu {\n    override fun tatCa(): List<KhoanChi> = error("Cần database thật")\n}\n' }],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test

class KhoGia(private val ds: List<KhoanChi>) : KhoChiTieu { override fun tatCa() = ds }

class BaiTest {
  private val ds = listOf(
    KhoanChi("Cà phê", 25000, "Ăn uống", "2026-11-02"),
    KhoanChi("Sách Kotlin", 180000, "Học tập", "2026-11-10"),
    KhoanChi("Bún", 40000, "Ăn uống", "2026-12-01"),
  )

  @Test fun \`tổng theo tháng với kho giả\`() {
    val bc = BaoCaoChiTieu(KhoGia(ds))
    assertEquals(205000L, bc.tongThang("2026-11"))
    assertEquals(40000L, bc.tongThang("2026-12"))
  }

  @Test fun \`danh mục chi nhiều nhất\`() {
    assertEquals("Học tập", BaoCaoChiTieu(KhoGia(ds)).danhMucChiNhieuNhat())
  }

  @Test fun \`kho rỗng\`() {
    val bc = BaoCaoChiTieu(KhoGia(emptyList()))
    assertEquals(0L, bc.tongThang("2026-11"))
    assertNull(bc.danhMucChiNhieuNhat())
  }
}
`,
          hints: [
            'Đổi khai báo lớp thành `class BaoCaoChiTieu(private val kho: KhoChiTieu)` và xóa dòng `private val kho = KhoChiTieuThat()`.',
            'Nhóm và cộng: `kho.tatCa().groupBy { it.danhMuc }.mapValues { (_, ds) -> ds.sumOf { it.soTien } }`.',
            'Lấy khóa lớn nhất: `.maxByOrNull { it.value }?.key` (rỗng thì null).',
          ],
        },
        {
          id: 'c15-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Container DI bằng tay',
          prompt: 'Viết `class AppContainer(private val taoKho: () -> KhoChiTieu)`:\n- `val kho: KhoChiTieu` tạo **lười** bằng `by lazy { taoKho() }`: chỉ tạo khi dùng lần đầu, dùng lại về sau\n- `fun baoCao(): BaoCaoChiTieu` trả về `BaoCaoChiTieu` **mới** mỗi lần, nhưng dùng **chung** một `kho`.\n\n`BaoCaoChiTieu(kho)` và `KhoChiTieu` cho sẵn.',
          files: [{
            path: 'AppContainer.kt',
            starter: PKG + 'class AppContainer(private val taoKho: () -> KhoChiTieu) {\n    // kho (lazy), baoCao()\n}\n',
            solution: PKG + 'class AppContainer(private val taoKho: () -> KhoChiTieu) {\n    val kho: KhoChiTieu by lazy { taoKho() }\n\n    fun baoCao(): BaoCaoChiTieu = BaoCaoChiTieu(kho)\n}\n',
          }],
          support: [{ path: 'KhoChiTieu.kt', code: PKG + 'interface KhoChiTieu { fun tatCa(): List<Long> }\n\nclass BaoCaoChiTieu(val kho: KhoChiTieu) {\n    fun tong(): Long = kho.tatCa().sum()\n}\n' }],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  @Test fun \`chưa dùng thì chưa tạo kho\`() {
    var soLanTao = 0
    AppContainer { soLanTao++; object : KhoChiTieu { override fun tatCa() = listOf(1L) } }
    assertEquals(0, soLanTao)
  }

  @Test fun \`kho chỉ tạo một lần, báo cáo dùng chung kho\`() {
    var soLanTao = 0
    val c = AppContainer { soLanTao++; object : KhoChiTieu { override fun tatCa() = listOf(1000L, 2000L) } }
    val a = c.baoCao(); val b = c.baoCao()
    assertNotSame(a, b)
    assertSame(a.kho, b.kho)
    assertSame(c.kho, a.kho)
    assertEquals(1, soLanTao)
    assertEquals(3000L, a.tong())
  }
}
`,
          hints: [
            '`val kho: KhoChiTieu by lazy { taoKho() }`.',
            '`fun baoCao() = BaoCaoChiTieu(kho)`: mỗi lần gọi tạo báo cáo mới.',
            'Đừng gọi `taoKho()` trong khởi tạo lớp, nếu không test "chưa dùng thì chưa tạo" sẽ sai.',
          ],
        },
      ],
      quiz: [
        { q: 'Dấu hiệu một lớp khó test vì phụ thuộc?', options: ['Bên trong tự gọi constructor của database/API thật', 'Có nhiều hàm', 'Dùng data class', 'Có companion object'], answer: 0, explain: 'Không thể thay bằng đồ giả.' },
        { q: '`by lazy { … }` trong container cho ta điều gì?', options: ['Tạo khi dùng lần đầu và dùng lại cùng một đối tượng', 'Tạo mới mỗi lần đọc', 'Chạy trên luồng nền', 'Tự hủy khi xoay màn hình'], answer: 0, explain: 'Một kiểu singleton trong phạm vi container.' },
        { q: 'Constructor injection nghĩa là?', options: ['Lớp nhận phụ thuộc qua tham số constructor', 'Lớp tự tạo phụ thuộc trong init', 'Dùng biến toàn cục', 'Dùng reflection'], answer: 0, explain: 'Cách DI rõ ràng nhất, Hilt cũng dựa vào nó.' },
      ],
    },

    // ---------------------------------------------------------------- 15.2
    {
      id: 'c15-l02',
      title: 'Hilt: Inject, Module, Binds, Provides, Singleton',
      minutes: 45,
      prereq: ['c15-l01'],
      concepts: ['hilt', 'inject', 'module', 'binds', 'provides', 'singleton', 'qualifier', 'hilt-viewmodel'],
      goals: [
        'Đánh dấu lớp Hilt tự tạo được bằng @Inject constructor',
        'Dạy Hilt cách tạo interface (@Binds) và lớp của thư viện (@Provides) trong @Module',
        'Dùng @Singleton và @Qualifier; biết @HiltAndroidApp, @AndroidEntryPoint, @HiltViewModel',
      ],
      sections: [
        {
          type: 'text',
          md: '**Hilt** (dựa trên Dagger) đọc các chú thích rồi **sinh code** container lúc biên dịch (qua KSP), giống bạn tự viết `AppContainer` nhưng tự động và kiểm tra lỗi lúc build.\n\n**Ba cách để Hilt biết tạo một kiểu:**\n1. Lớp của bạn: thêm `@Inject` vào constructor.\n   ```kotlin\n   class ChiTieuRepoRoom @Inject constructor(private val dao: ChiTieuDao) : ChiTieuRepo\n   ```\n2. Interface → cài đặt: `@Binds` trong một abstract module.\n   ```kotlin\n   @Module @InstallIn(SingletonComponent::class)\n   abstract class RepoModule {\n       @Binds @Singleton abstract fun repo(impl: ChiTieuRepoRoom): ChiTieuRepo\n   }\n   ```\n3. Lớp của thư viện (không sửa được constructor: Room, Retrofit, OkHttp): `@Provides`.\n   ```kotlin\n   @Module @InstallIn(SingletonComponent::class)\n   object DbModule {\n       @Provides @Singleton\n       fun db(@ApplicationContext ctx: Context): AppDb = Room.databaseBuilder(ctx, AppDb::class.java, "app.db").build()\n       @Provides fun dao(db: AppDb): ChiTieuDao = db.chiTieuDao()\n   }\n   ```\n- `@InstallIn(SingletonComponent::class)`: sống cùng cả app. `@Singleton` thì cả app dùng chung **một** đối tượng; không có thì mỗi lần cần là tạo mới.',
        },
        {
          type: 'text',
          md: '**Gắn vào app Android:**\n- `@HiltAndroidApp class App : Application()` (khai báo `android:name=".App"` trong manifest)\n- `@AndroidEntryPoint class MainActivity : ComponentActivity()`\n- `@HiltViewModel class ChiTieuViewModel @Inject constructor(private val repo: ChiTieuRepo) : ViewModel()`, rồi trong Compose: `val vm: ChiTieuViewModel = hiltViewModel()`.\n\n**Qualifier**: khi có hai thứ cùng kiểu (hai `String` URL, hai `OkHttpClient`), Hilt không biết chọn cái nào. Tạo chú thích `@Qualifier annotation class UrlChinh` rồi gắn ở cả chỗ cung cấp lẫn chỗ dùng.\n\nLỗi Hilt hiện **lúc build**, ví dụ `[Dagger/MissingBinding] ChiTieuRepo cannot be provided without an @Provides-annotated method`: nghĩa là bạn quên @Binds/@Provides hoặc @Inject.',
        },
        {
          type: 'warn',
          md: 'Trong project thật, Hilt cần: plugin `com.google.dagger.hilt.android` + plugin KSP, thư viện `hilt-android` và `ksp(hilt-compiler)`, và lớp `@HiltAndroidApp`. Thiếu lớp Application có `@HiltAndroidApp` thì app crash ngay khi mở màn hình có `@AndroidEntryPoint`.',
        },
      ],
      exercises: [
        {
          id: 'c15-l02-e1',
          kind: 'android',
          level: 2,
          title: 'Để Hilt tạo Repository và dùng chung một bản',
          prompt: 'Interface `KhoBai` cho sẵn. Viết trong file của bạn:\n1. `class KhoBaiCoDinh @Inject constructor() : KhoBai`: trả về `listOf("Activity", "Compose", "Hilt")`\n2. `class DemBai @Inject constructor(private val kho: KhoBai)` có `fun soBai(): Int`\n3. `@Module @InstallIn(SingletonComponent::class) abstract class KhoModule` với `@Binds @Singleton` nối `KhoBai` → `KhoBaiCoDinh`.\n\nTest là test Hilt thật: Hilt tự tạo `DemBai` và `KhoBai` rồi tiêm vào test.',
          files: [{
            path: 'KhoModule.kt',
            starter: PKG + 'import dagger.Binds\nimport dagger.Module\nimport dagger.hilt.InstallIn\nimport dagger.hilt.components.SingletonComponent\nimport javax.inject.Inject\nimport javax.inject.Singleton\n\nclass KhoBaiCoDinh : KhoBai {\n    override fun tatCa() = listOf("Activity", "Compose", "Hilt")\n}\n\nclass DemBai(private val kho: KhoBai) {\n    fun soBai(): Int = kho.tatCa().size\n}\n\n// Viết KhoModule\n',
            solution: PKG + 'import dagger.Binds\nimport dagger.Module\nimport dagger.hilt.InstallIn\nimport dagger.hilt.components.SingletonComponent\nimport javax.inject.Inject\nimport javax.inject.Singleton\n\nclass KhoBaiCoDinh @Inject constructor() : KhoBai {\n    override fun tatCa() = listOf("Activity", "Compose", "Hilt")\n}\n\nclass DemBai @Inject constructor(private val kho: KhoBai) {\n    fun soBai(): Int = kho.tatCa().size\n}\n\n@Module\n@InstallIn(SingletonComponent::class)\nabstract class KhoModule {\n    @Binds @Singleton\n    abstract fun bindKho(impl: KhoBaiCoDinh): KhoBai\n}\n',
          }],
          support: [{ path: 'KhoBai.kt', code: PKG + 'interface KhoBai {\n    fun tatCa(): List<String>\n}\n' }],
          testCode: HILT_TEST_HEAD + `
@HiltAndroidTest
@RunWith(RobolectricTestRunner::class)
@Config(application = HiltTestApplication::class)
class BaiTest {
  @get:Rule val hilt = HiltAndroidRule(this)
  @Inject lateinit var demBai: DemBai
  @Inject lateinit var kho1: KhoBai
  @Inject lateinit var kho2: KhoBai

  @Before fun tiem() = hilt.inject()

  @Test fun \`Hilt tạo được DemBai với kho thật\`() {
    assertEquals(3, demBai.soBai())
  }

  @Test fun \`KhoBai là KhoBaiCoDinh và dùng chung một bản\`() {
    assertTrue(kho1 is KhoBaiCoDinh)
    assertSame(kho1, kho2)
  }
}
`,
          hints: [
            'Thêm `@Inject constructor()` vào cả hai lớp: `class KhoBaiCoDinh @Inject constructor() : KhoBai` và `class DemBai @Inject constructor(private val kho: KhoBai)`.',
            'Module: `@Module @InstallIn(SingletonComponent::class) abstract class KhoModule { @Binds @Singleton abstract fun bindKho(impl: KhoBaiCoDinh): KhoBai }`.',
            'Nếu thấy lỗi "MissingBinding … KhoBai": Hilt chưa biết interface KhoBai ứng với lớp nào, kiểm tra lại @Binds.',
          ],
        },
        {
          id: 'c15-l02-e2',
          kind: 'android',
          level: 3,
          title: 'Hai địa chỉ cùng kiểu String: dùng Qualifier',
          prompt: 'App gọi 2 server: API chính và server ảnh, cả hai đều là `String`. Hai qualifier `@UrlApi` và `@UrlAnh` đã cho sẵn. Viết:\n1. `@Module @InstallIn(SingletonComponent::class) object UrlModule` với hai hàm `@Provides`: `@UrlApi` trả `"https://api.tramhoc.vn/"`, `@UrlAnh` trả `"https://img.tramhoc.vn/"`\n2. `class CauHinhMang @Inject constructor(@UrlApi val api: String, @UrlAnh val anh: String)` có `fun duongDanAnh(ten: String) = anh + ten`.',
          files: [{
            path: 'UrlModule.kt',
            starter: PKG + 'import dagger.Module\nimport dagger.Provides\nimport dagger.hilt.InstallIn\nimport dagger.hilt.components.SingletonComponent\nimport javax.inject.Inject\n\n// UrlModule và CauHinhMang\n',
            solution: PKG + 'import dagger.Module\nimport dagger.Provides\nimport dagger.hilt.InstallIn\nimport dagger.hilt.components.SingletonComponent\nimport javax.inject.Inject\n\n@Module\n@InstallIn(SingletonComponent::class)\nobject UrlModule {\n    @Provides @UrlApi fun urlApi(): String = "https://api.tramhoc.vn/"\n    @Provides @UrlAnh fun urlAnh(): String = "https://img.tramhoc.vn/"\n}\n\nclass CauHinhMang @Inject constructor(@UrlApi val api: String, @UrlAnh val anh: String) {\n    fun duongDanAnh(ten: String) = anh + ten\n}\n',
          }],
          support: [{ path: 'Qualifiers.kt', code: PKG + 'import javax.inject.Qualifier\n\n@Qualifier @Retention(AnnotationRetention.BINARY) annotation class UrlApi\n@Qualifier @Retention(AnnotationRetention.BINARY) annotation class UrlAnh\n' }],
          testCode: HILT_TEST_HEAD + `
@HiltAndroidTest
@RunWith(RobolectricTestRunner::class)
@Config(application = HiltTestApplication::class)
class BaiTest {
  @get:Rule val hilt = HiltAndroidRule(this)
  @Inject lateinit var cauHinh: CauHinhMang
  @Inject @UrlApi lateinit var urlApi: String

  @Before fun tiem() = hilt.inject()

  @Test fun \`mỗi qualifier nhận đúng địa chỉ\`() {
    assertEquals("https://api.tramhoc.vn/", cauHinh.api)
    assertEquals("https://img.tramhoc.vn/", cauHinh.anh)
    assertEquals("https://api.tramhoc.vn/", urlApi)
  }

  @Test fun \`ghép đường dẫn ảnh\`() {
    assertEquals("https://img.tramhoc.vn/bia-7.png", cauHinh.duongDanAnh("bia-7.png"))
  }
}
`,
          hints: [
            'Module dạng `object` (không cần abstract) vì chỉ có @Provides: `@Provides @UrlApi fun urlApi(): String = "https://api.tramhoc.vn/"`.',
            'Đặt qualifier ở cả chỗ dùng: `class CauHinhMang @Inject constructor(@UrlApi val api: String, @UrlAnh val anh: String)`.',
            'Thiếu qualifier ở một trong hai chỗ thì Hilt báo "String cannot be provided" hoặc "bound multiple times".',
          ],
        },
      ],
      quiz: [
        { q: 'Muốn Hilt tạo Retrofit (lớp của thư viện) thì dùng gì?', options: ['@Provides trong @Module', '@Inject constructor', '@Binds', '@HiltViewModel'], answer: 0, explain: 'Không sửa được constructor của thư viện nên phải tự viết hàm cung cấp.' },
        { q: '@Binds dùng khi nào?', options: ['Nối một interface với lớp cài đặt đã có @Inject constructor', 'Tạo lớp của thư viện', 'Tạo ViewModel', 'Đặt tên cho String'], answer: 0, explain: '@Binds gọn hơn @Provides cho trường hợp này.' },
        { q: 'Lỗi "[Dagger/MissingBinding]" xuất hiện lúc nào?', options: ['Lúc build, khi Hilt không biết cách tạo một kiểu', 'Lúc chạy app', 'Khi mất mạng', 'Khi xoay màn hình'], answer: 0, explain: 'Hilt kiểm tra cả đồ thị phụ thuộc lúc biên dịch.' },
        { q: 'Có @Singleton trên @Provides nghĩa là?', options: ['Cả app dùng chung một đối tượng (trong SingletonComponent)', 'Mỗi lần cần tạo mới', 'Đối tượng không bao giờ bị thu hồi khỏi RAM khi app tắt', 'Chạy trên luồng riêng'], answer: 0, explain: 'Thường dùng cho Database, Retrofit, OkHttpClient.' },
      ],
    },

    // ---------------------------------------------------------------- 15.3
    {
      id: 'c15-l03',
      title: 'Repository và UseCase: tầng domain',
      minutes: 40,
      prereq: ['c15-l02'],
      concepts: ['use-case', 'domain-layer', 'clean-architecture', 'operator-invoke'],
      goals: [
        'Biết ba tầng UI, domain, data và mỗi tầng chịu trách nhiệm gì',
        'Viết UseCase gói một nghiệp vụ, gọi như hàm bằng operator invoke',
        'Test UseCase bằng Repository giả',
      ],
      sections: [
        {
          type: 'text',
          md: 'Kiến trúc Google khuyên dùng có 3 tầng:\n- **UI**: Composable + ViewModel. Hiển thị và nhận thao tác.\n- **Domain** (không bắt buộc): **UseCase**, mỗi lớp là một nghiệp vụ ("tổng kết chi tiêu tháng", "thêm khoản chi có kiểm tra"). Không phụ thuộc Android, chỉ có Kotlin thuần nên test cực nhanh.\n- **Data**: Repository + nguồn dữ liệu (Room, Retrofit, DataStore).\n\nPhụ thuộc chỉ đi một chiều: UI → domain → data.\n\nKhi nào cần UseCase? Khi logic được **dùng lại ở nhiều ViewModel**, hoặc ViewModel bắt đầu phình to vì tính toán. App nhỏ có thể bỏ qua tầng domain; đừng tạo UseCase chỉ để gọi lại một hàm repository.',
        },
        {
          type: 'example',
          code: 'class TongKetThangUseCase @Inject constructor(private val repo: ChiTieuRepo) {\n    // operator invoke: gọi đối tượng như gọi hàm\n    suspend operator fun invoke(thang: String): TongKet {\n        val ds = repo.tatCa().filter { it.ngay.startsWith(thang) }\n        return TongKet(tong = ds.sumOf { it.soTien }, soKhoan = ds.size)\n    }\n}\n\n@HiltViewModel\nclass TongKetViewModel @Inject constructor(\n    private val tongKetThang: TongKetThangUseCase,\n) : ViewModel() {\n    fun tai(thang: String) = viewModelScope.launch {\n        val kq = tongKetThang(thang)          // nhờ operator invoke\n    }\n}',
        },
      ],
      exercises: [
        {
          id: 'c15-l03-e1',
          kind: 'android',
          level: 2,
          title: 'UseCase tổng kết chi tiêu tháng',
          prompt: 'Viết `class TongKetThangUseCase(private val repo: ChiTieuRepo)` với `suspend operator fun invoke(thang: String): TongKet` (data class `TongKet` cho sẵn):\n- chỉ lấy các khoản có `ngay` bắt đầu bằng `thang`\n- `tong`: tổng tiền\n- `theoDanhMuc`: `Map<String, Long>` tổng theo danh mục, **sắp giảm dần** theo tiền (dùng `LinkedHashMap` giữ thứ tự, ví dụ `toList().sortedByDescending{…}.toMap()`)\n- `khoanLonNhat`: tên khoản chi lớn nhất (null nếu tháng không có khoản nào).',
          files: [{
            path: 'TongKetThangUseCase.kt',
            starter: PKG + 'class TongKetThangUseCase(private val repo: ChiTieuRepo) {\n    suspend operator fun invoke(thang: String): TongKet {\n        TODO()\n    }\n}\n',
            solution: PKG + 'class TongKetThangUseCase(private val repo: ChiTieuRepo) {\n    suspend operator fun invoke(thang: String): TongKet {\n        val ds = repo.tatCa().filter { it.ngay.startsWith(thang) }\n        val theoDanhMuc = ds.groupBy { it.danhMuc }\n            .mapValues { (_, xs) -> xs.sumOf { it.soTien } }\n            .toList().sortedByDescending { it.second }.toMap()\n        return TongKet(\n            tong = ds.sumOf { it.soTien },\n            theoDanhMuc = theoDanhMuc,\n            khoanLonNhat = ds.maxByOrNull { it.soTien }?.ten,\n        )\n    }\n}\n',
          }],
          support: [
            { path: 'ChiTieuModel.kt', code: CHI_TIEU_MODEL },
            { path: 'TongKet.kt', code: PKG + 'data class TongKet(val tong: Long, val theoDanhMuc: Map<String, Long>, val khoanLonNhat: String?)\n' },
          ],
          testCode: PKG + `import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test

class RepoGia(private val ds: List<ChiTieu>) : ChiTieuRepo {
  override suspend fun tatCa() = ds
  override suspend fun them(c: ChiTieu) = error("không dùng")
}

class BaiTest {
  private val ds = listOf(
    ChiTieu(1, "Cà phê", 25000, "Ăn uống", "2026-11-02"),
    ChiTieu(2, "Sách", 180000, "Học tập", "2026-11-05"),
    ChiTieu(3, "Cơm", 35000, "Ăn uống", "2026-11-09"),
    ChiTieu(4, "Vé xe", 300000, "Đi lại", "2026-12-01"),
  )

  @Test fun \`tổng và khoản lớn nhất của tháng\`() = runTest {
    val tk = TongKetThangUseCase(RepoGia(ds))("2026-11")
    assertEquals(240000L, tk.tong)
    assertEquals("Sách", tk.khoanLonNhat)
  }

  @Test fun \`theo danh mục, sắp giảm dần\`() = runTest {
    val tk = TongKetThangUseCase(RepoGia(ds))("2026-11")
    assertEquals(listOf("Học tập" to 180000L, "Ăn uống" to 60000L), tk.theoDanhMuc.toList())
  }

  @Test fun \`tháng trống\`() = runTest {
    assertEquals(TongKet(0, emptyMap(), null), TongKetThangUseCase(RepoGia(ds))("2027-01"))
  }
}
`,
          hints: [
            'Lọc trước: `val ds = repo.tatCa().filter { it.ngay.startsWith(thang) }`.',
            'Theo danh mục: `ds.groupBy { it.danhMuc }.mapValues { (_, xs) -> xs.sumOf { it.soTien } }.toList().sortedByDescending { it.second }.toMap()`; `toMap()` giữ thứ tự chèn.',
            'Khoản lớn nhất: `ds.maxByOrNull { it.soTien }?.ten`.',
          ],
        },
        {
          id: 'c15-l03-e2',
          kind: 'android',
          level: 2,
          title: 'UseCase thêm khoản chi có kiểm tra',
          prompt: 'Viết `class ThemChiTieuUseCase(private val repo: ChiTieuRepo, private val homNay: () -> String)` với `suspend operator fun invoke(ten: String, soTienChu: String, danhMuc: String): KetQuaThem` (sealed cho sẵn):\n- `ten` rỗng/toàn khoảng trắng → `KetQuaThem.Loi("Nhập tên khoản chi")`\n- `soTienChu` (người dùng gõ, có thể có dấu chấm ngăn nghìn như `"25.000"`) không đọc được thành số dương → `KetQuaThem.Loi("Số tiền không hợp lệ")`\n- hợp lệ: tạo `ChiTieu(id = 0, ten.trim(), soTien, danhMuc, ngay = homNay())`, gọi `repo.them(...)`, trả `KetQuaThem.ThanhCong(soTien)`.\n\n`homNay` được tiêm vào thay vì gọi đồng hồ hệ thống, để test cố định được ngày.',
          files: [{
            path: 'ThemChiTieuUseCase.kt',
            starter: PKG + 'class ThemChiTieuUseCase(private val repo: ChiTieuRepo, private val homNay: () -> String) {\n    suspend operator fun invoke(ten: String, soTienChu: String, danhMuc: String): KetQuaThem {\n        TODO()\n    }\n}\n',
            solution: PKG + 'class ThemChiTieuUseCase(private val repo: ChiTieuRepo, private val homNay: () -> String) {\n    suspend operator fun invoke(ten: String, soTienChu: String, danhMuc: String): KetQuaThem {\n        if (ten.isBlank()) return KetQuaThem.Loi("Nhập tên khoản chi")\n        val soTien = soTienChu.trim().replace(".", "").toLongOrNull()\n        if (soTien == null || soTien <= 0) return KetQuaThem.Loi("Số tiền không hợp lệ")\n        repo.them(ChiTieu(0, ten.trim(), soTien, danhMuc, homNay()))\n        return KetQuaThem.ThanhCong(soTien)\n    }\n}\n',
          }],
          support: [
            { path: 'ChiTieuModel.kt', code: CHI_TIEU_MODEL },
            { path: 'KetQuaThem.kt', code: PKG + 'sealed interface KetQuaThem {\n    data class ThanhCong(val soTien: Long) : KetQuaThem\n    data class Loi(val thongBao: String) : KetQuaThem\n}\n' },
          ],
          testCode: PKG + `import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test

class RepoGhiLai : ChiTieuRepo {
  val daThem = mutableListOf<ChiTieu>()
  override suspend fun tatCa() = daThem.toList()
  override suspend fun them(c: ChiTieu) { daThem += c }
}

class BaiTest {
  @Test fun \`thêm hợp lệ, ngày lấy từ homNay\`() = runTest {
    val repo = RepoGhiLai()
    val kq = ThemChiTieuUseCase(repo) { "2026-11-28" }(" Cà phê ", "25.000", "Ăn uống")
    assertEquals(KetQuaThem.ThanhCong(25000), kq)
    assertEquals(listOf(ChiTieu(0, "Cà phê", 25000, "Ăn uống", "2026-11-28")), repo.daThem)
  }

  @Test fun \`tên trống\`() = runTest {
    val repo = RepoGhiLai()
    assertEquals(KetQuaThem.Loi("Nhập tên khoản chi"), ThemChiTieuUseCase(repo) { "x" }("  ", "1000", "A"))
    assertTrue(repo.daThem.isEmpty())
  }

  @Test fun \`số tiền sai hoặc không dương\`() = runTest {
    val uc = ThemChiTieuUseCase(RepoGhiLai()) { "x" }
    assertEquals(KetQuaThem.Loi("Số tiền không hợp lệ"), uc("Cơm", "12k", "Ăn uống"))
    assertEquals(KetQuaThem.Loi("Số tiền không hợp lệ"), uc("Cơm", "0", "Ăn uống"))
    assertEquals(KetQuaThem.Loi("Số tiền không hợp lệ"), uc("Cơm", "-500", "Ăn uống"))
  }
}
`,
          hints: [
            'Kiểm tên trước: `if (ten.isBlank()) return KetQuaThem.Loi("Nhập tên khoản chi")`.',
            'Đọc số: `soTienChu.trim().replace(".", "").toLongOrNull()`, rồi kiểm `null` hoặc `<= 0`.',
            'Ngày lấy bằng cách gọi hàm được tiêm: `homNay()`.',
          ],
        },
      ],
      quiz: [
        { q: 'UseCase nên phụ thuộc vào gì?', options: ['Repository (interface), không phụ thuộc Android', 'Activity', 'Composable', 'Context'], answer: 0, explain: 'Tầng domain là Kotlin thuần.' },
        { q: '`operator fun invoke` cho phép gì?', options: ['Gọi đối tượng như hàm: useCase(thang)', 'Chạy trên luồng nền', 'Tự tiêm phụ thuộc', 'Ghi đè toString'], answer: 0, explain: 'Quy ước phổ biến cho UseCase.' },
        { q: 'Vì sao tiêm `homNay: () -> String` thay vì gọi LocalDate.now() bên trong?', options: ['Test cố định được ngày, kết quả không đổi theo ngày chạy', 'Chạy nhanh hơn', 'LocalDate không có trên Android', 'Để Hilt không báo lỗi'], answer: 0, explain: 'Thời gian cũng là một phụ thuộc.' },
      ],
    },

    // ---------------------------------------------------------------- 15.4
    {
      id: 'c15-l04',
      title: 'Tổ chức package theo tính năng',
      minutes: 30,
      prereq: ['c15-l03'],
      concepts: ['package-by-feature', 'layer-mapping', 'project-structure'],
      goals: [
        'Chia code theo tính năng thay vì theo loại lớp',
        'Biết model nào thuộc tầng nào (Entity, Dto, domain, UI) và ánh xạ giữa chúng',
        'Sắp xếp lại project của bạn theo cấu trúc này',
      ],
      sections: [
        {
          type: 'text',
          md: '**Chia theo loại** (người mới hay làm): `ui/`, `viewmodel/`, `repository/`, `dao/`… Mỗi tính năng nằm rải rác ở 5 thư mục; app lớn lên thì mỗi thư mục có hàng chục file không liên quan nhau.\n\n**Chia theo tính năng** (dự án thật):\n```\nvn.tramhoc.chitieu/\n├─ core/                  // dùng chung: database, mạng, theme, tiện ích\n│  ├─ data/AppDb.kt\n│  ├─ network/ApiModule.kt\n│  └─ ui/theme/\n├─ feature/\n│  ├─ chitieu/            // mọi thứ của tính năng Chi tiêu\n│  │  ├─ data/            ChiTieuEntity, ChiTieuDao, ChiTieuRepoImpl\n│  │  ├─ domain/          ChiTieu, ChiTieuRepo, TongKetThangUseCase\n│  │  └─ ui/              ChiTieuScreen, ChiTieuViewModel, ChiTieuUiModel\n│  └─ caidat/\n└─ App.kt, MainActivity.kt\n```\nXóa một tính năng = xóa một thư mục. Người mới vào đội tìm code nhanh hơn. App rất lớn còn tách mỗi feature thành một **module Gradle** riêng (build nhanh hơn), nhưng với project intern thì package là đủ.',
        },
        {
          type: 'text',
          md: '**Mỗi tầng một model**, ánh xạ ở ranh giới:\n- `ChiTieuEntity` (data): hình dạng bảng Room\n- `ChiTieuDto` (data): hình dạng JSON\n- `ChiTieu` (domain): model nghiệp vụ, kiểu dữ liệu chuẩn (Long, enum)\n- `ChiTieuUiModel` (ui): đã định dạng sẵn để hiển thị ("25.000 đ", nhãn danh mục, màu)\n\nNhiều model nghe có vẻ thừa, nhưng mỗi khi đổi bảng Room hoặc đổi cách hiển thị, bạn chỉ sửa đúng một chỗ. Hàm ánh xạ viết dạng hàm mở rộng `toDomain()`, `toUi()`.',
        },
      ],
      exercises: [
        {
          id: 'c15-l04-e1',
          kind: 'android',
          level: 2,
          title: 'Ánh xạ Entity → domain → UI model',
          prompt: 'Cho sẵn `ChiTieuEntity` (data: `danhMuc` lưu dạng chuỗi mã như `"AN_UONG"`), enum `DanhMuc` có nhãn tiếng Việt, `ChiTieu` (domain) và `ChiTieuUiModel` (ui). Viết:\n1. `fun ChiTieuEntity.toDomain(): ChiTieu`: mã danh mục lạ thì dùng `DanhMuc.KHAC`\n2. `fun ChiTieu.toUi(): ChiTieuUiModel`: `tieuDe = ten`, `soTien` dạng `"25.000 đ"` (dùng `dinhDangTien` cho sẵn), `nhanDanhMuc = danhMuc.nhan`, `laKhoanLon = soTien >= 500_000`.',
          files: [{
            path: 'AnhXa.kt',
            starter: PKG + 'fun ChiTieuEntity.toDomain(): ChiTieu = TODO()\n\nfun ChiTieu.toUi(): ChiTieuUiModel = TODO()\n',
            solution: PKG + 'fun ChiTieuEntity.toDomain(): ChiTieu = ChiTieu(\n    id = id,\n    ten = ten,\n    soTien = soTien,\n    danhMuc = DanhMuc.entries.find { it.name == danhMuc } ?: DanhMuc.KHAC,\n)\n\nfun ChiTieu.toUi(): ChiTieuUiModel = ChiTieuUiModel(\n    id = id,\n    tieuDe = ten,\n    soTien = dinhDangTien(soTien),\n    nhanDanhMuc = danhMuc.nhan,\n    laKhoanLon = soTien >= 500_000,\n)\n',
          }],
          support: [{ path: 'CacTang.kt', code: PKG + 'import java.util.Locale\n\n// data\ndata class ChiTieuEntity(val id: Long, val ten: String, val soTien: Long, val danhMuc: String)\n\n// domain\nenum class DanhMuc(val nhan: String) { AN_UONG("Ăn uống"), DI_LAI("Đi lại"), HOC_TAP("Học tập"), KHAC("Khác") }\ndata class ChiTieu(val id: Long, val ten: String, val soTien: Long, val danhMuc: DanhMuc)\n\n// ui\ndata class ChiTieuUiModel(val id: Long, val tieuDe: String, val soTien: String, val nhanDanhMuc: String, val laKhoanLon: Boolean)\n\nfun dinhDangTien(soTien: Long): String = String.format(Locale.US, "%,d", soTien).replace(\',\', \'.\') + " đ"\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  @Test fun \`entity sang domain\`() {
    assertEquals(ChiTieu(1, "Bún", 40000, DanhMuc.AN_UONG), ChiTieuEntity(1, "Bún", 40000, "AN_UONG").toDomain())
    assertEquals(DanhMuc.KHAC, ChiTieuEntity(2, "?", 1, "MA_LA").toDomain().danhMuc)
  }

  @Test fun \`domain sang UI model\`() {
    assertEquals(ChiTieuUiModel(3, "Laptop cũ", "6.500.000 đ", "Học tập", true), ChiTieu(3, "Laptop cũ", 6_500_000, DanhMuc.HOC_TAP).toUi())
    assertEquals(false, ChiTieu(4, "Cà phê", 25000, DanhMuc.AN_UONG).toUi().laKhoanLon)
  }

  @Test fun \`ghép hai bước\`() {
    assertEquals("Đi lại", ChiTieuEntity(5, "Grab", 60000, "DI_LAI").toDomain().toUi().nhanDanhMuc)
  }
}
`,
          hints: [
            'Đổi mã chuỗi sang enum an toàn: `DanhMuc.entries.find { it.name == danhMuc } ?: DanhMuc.KHAC` (không dùng `valueOf` vì mã lạ sẽ ném lỗi).',
            '`toUi()` trả `ChiTieuUiModel(id, ten, dinhDangTien(soTien), danhMuc.nhan, soTien >= 500_000)`.',
            'Hai hàm đều là hàm mở rộng, bên trong dùng thẳng thuộc tính của đối tượng (`id`, `ten`, …).',
          ],
        },
        {
          id: 'c15-l04-e2',
          kind: 'task',
          level: 2,
          title: 'Sắp xếp lại package cho project của bạn',
          prompt: 'Áp dụng vào project Android bạn đang làm (XinChao hoặc project chi tiêu của Phần 3): tạo cấu trúc `core/` và `feature/<tên>/{data,domain,ui}`, chuyển các file vào đúng chỗ.',
          steps: [
            'Trong Android Studio, bấm chuột phải vào package gốc → **New → Package**, tạo `core`, `feature`, rồi trong feature tạo một package cho mỗi tính năng (ví dụ `chitieu`), bên trong tạo `data`, `domain`, `ui`.',
            'Kéo thả từng file vào đúng package. Android Studio hỏi **Refactor** để sửa import: bấm **Refactor** (đừng chuyển bằng Explorer của Windows, vì sẽ không sửa import và package).',
            'Đổi tên model cho rõ tầng nếu cần (Entity, Dto, UiModel) bằng **Shift+F6** (Rename), để Android Studio đổi ở mọi chỗ dùng.',
            'Bấm **Build → Make Project** cho tới khi không còn lỗi, chạy app lên điện thoại để chắc mọi thứ vẫn chạy. Commit bằng git với thông điệp "Tổ chức package theo tính năng".',
          ],
          hints: [
            'Chuyển nhầm file làm hỏng import? Dùng **Edit → Undo** (Ctrl+Z) ngay; Android Studio hoàn tác được cả thao tác refactor.',
            'Nếu có lớp `@HiltAndroidApp` hoặc Activity, nhớ manifest đang ghi tên đầy đủ (`android:name`). Refactor của Android Studio tự sửa, còn chuyển tay thì phải sửa manifest.',
          ],
        },
      ],
      quiz: [
        { q: 'Ưu điểm chính của chia package theo tính năng?', options: ['Code của một tính năng nằm cạnh nhau, dễ tìm, dễ xóa, dễ giao cho người khác', 'App chạy nhanh hơn', 'Bắt buộc của Android', 'Giảm dung lượng APK'], answer: 0, explain: 'Chia theo loại thì một tính năng rải ở nhiều thư mục.' },
        { q: 'Chuỗi "25.000 đ" nên nằm ở model của tầng nào?', options: ['UI model', 'Entity', 'DTO', 'Domain model'], answer: 0, explain: 'Định dạng hiển thị là chuyện của giao diện; domain giữ Long.' },
        { q: 'Vì sao không dùng `DanhMuc.valueOf(maTuDatabase)`?', options: ['Mã lạ sẽ ném IllegalArgumentException làm app crash', 'valueOf chậm', 'valueOf không có trong Kotlin', 'Không có lý do'], answer: 0, explain: 'Dữ liệu cũ hoặc từ server có thể chứa mã không còn trong enum.' },
      ],
    },
  ],
};
