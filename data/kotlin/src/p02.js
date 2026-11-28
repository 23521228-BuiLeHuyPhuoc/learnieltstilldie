/* Xưởng Kotlin · Phần 3 · Project 2: App đọc tin công nghệ offline-first (Retrofit + Room + Hilt + WorkManager + test).
   Nguồn dữ liệu: HN Search API của Algolia (https://hn.algolia.com/api, đã đọc ngày 29/11/2026):
   GET https://hn.algolia.com/api/v1/search?query=…&tags=story&page=…, không cần khóa, giới hạn 10.000 lượt/giờ mỗi IP.
   Mỗi phần tử của "hits" có objectID (chuỗi), title, url, author, points, num_comments…; url có thể null (bài Ask HN).
   Mỗi bài là một mốc (milestone) trên trang dự án kotlin-project-2 (data/roadmap.json). Bài chấm trên phòng lab không gọi mạng thật:
   test dùng MockWebServer trả JSON giống API. Chỉ dùng kiến thức chương 1–17; mảnh nhỏ mới (Application làm nơi cung cấp phụ thuộc
   cho Worker, ExistingPeriodicWorkPolicy.UPDATE) được giải thích ngay trong bài.
   Quy ước viết code: xem đầu file c09.js và p01.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const ROBO = `import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
`;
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
  path: 'TinModel.kt',
  code: PKG + `/** Một bài viết như app hiển thị (tầng domain). */
data class BaiViet(
    val id: String,
    val tieuDe: String,
    val url: String,
    val tacGia: String,
    val diem: Int,
    val soBinhLuan: Int,
    val dangLuc: Long,             // giây kể từ 1970 (created_at_i của API)
    val daLuu: Boolean = false,
)

sealed interface KetQua<out T> {
    data class ThanhCong<T>(val duLieu: T) : KetQua<T>
    data class Loi(val thongBao: String) : KetQua<Nothing>
}
`,
};

const REPO = {
  path: 'TinRepository.kt',
  code: PKG + `import kotlinx.coroutines.flow.Flow

/** ViewModel chỉ biết interface này. Bản thật: OfflineFirstRepository (Retrofit + Room). */
interface BaiVietRepository {
    val baiViet: Flow<List<BaiViet>>              // kết quả tìm gần nhất, đọc từ Room
    val daLuu: Flow<List<BaiViet>>                // bài đã lưu, mới lưu trước
    suspend fun lamMoi(tuKhoa: String): KetQua<Int>
    suspend fun doiLuu(bai: BaiViet)              // chưa lưu thì lưu, đã lưu thì bỏ
}
`,
};

const API_SOLUTION = PKG + `import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import retrofit2.http.GET
import retrofit2.http.Query

@Serializable
data class TimKiemDto(
    val hits: List<BaiVietDto> = emptyList(),
    val page: Int = 0,
    val nbPages: Int = 0,
)

@Serializable
data class BaiVietDto(
    @SerialName("objectID") val id: String,
    val title: String? = null,
    val url: String? = null,
    val author: String? = null,
    val points: Int? = null,
    @SerialName("num_comments") val soBinhLuan: Int? = null,
    @SerialName("created_at_i") val dangLuc: Long? = null,
)

interface HnApi {
    @GET("search")
    suspend fun tim(
        @Query("query") tuKhoa: String,
        @Query("tags") loai: String = "story",
        @Query("page") trang: Int = 0,
    ): TimKiemDto
}

private val JSON_HN = Json { ignoreUnknownKeys = true }

/** baseUrl thật: "https://hn.algolia.com/api/v1/" (phải kết thúc bằng /). */
fun taoHnApi(baseUrl: String, client: OkHttpClient = OkHttpClient()): HnApi =
    Retrofit.Builder()
        .baseUrl(baseUrl)
        .client(client)
        .addConverterFactory(JSON_HN.asConverterFactory("application/json".toMediaType()))
        .build()
        .create(HnApi::class.java)
`;

const ANH_XA_SOLUTION = PKG + `import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.SerializationException
import retrofit2.HttpException

/** Bài không có tiêu đề thì bỏ (trả null). */
fun BaiVietDto.toDomain(): BaiViet? {
    val ten = title?.trim()
    if (ten.isNullOrEmpty()) return null
    val tac = author?.trim()
    return BaiViet(
        id = id,
        tieuDe = ten,
        url = if (url.isNullOrBlank()) "https://news.ycombinator.com/item?id=$id" else url,
        tacGia = if (tac.isNullOrEmpty()) "ẩn danh" else tac,
        diem = points ?: 0,
        soBinhLuan = soBinhLuan ?: 0,
        dangLuc = dangLuc ?: 0,
    )
}

fun List<BaiVietDto>.toDomainList(): List<BaiViet> = mapNotNull { it.toDomain() }.distinctBy { it.id }

suspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T> = try {
    KetQua.ThanhCong(goi())
} catch (e: CancellationException) {
    throw e
} catch (e: IOException) {
    KetQua.Loi("Không có kết nối mạng")
} catch (e: HttpException) {
    KetQua.Loi(if (e.code() == 429) "Gọi quá nhiều lần, thử lại sau ít phút" else "Lỗi máy chủ (\${e.code()})")
} catch (e: SerializationException) {
    KetQua.Loi("Dữ liệu trả về không đúng định dạng")
}
`;

const DB_ENTITIES = `@Entity(tableName = "bai_viet")
data class BaiVietEntity(
    @PrimaryKey val id: String,
    val tieuDe: String,
    val url: String,
    val tacGia: String,
    val diem: Int,
    val soBinhLuan: Int,
    val dangLuc: Long,
    val viTri: Int,            // thứ tự API trả về: 0, 1, 2…
)

/** Bản sao đầy đủ của bài đã lưu: còn nguyên khi kết quả tìm mới không có bài đó. */
@Entity(tableName = "da_luu")
data class DaLuuEntity(
    @PrimaryKey val id: String,
    val tieuDe: String,
    val url: String,
    val tacGia: String,
    val diem: Int,
    val soBinhLuan: Int,
    val dangLuc: Long,
    val luuLuc: Long,          // mili giây lúc bấm lưu
)
`;
const DB_IMPORTS = `import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow
`;
const DB_DATABASE = `@Database(entities = [BaiVietEntity::class, DaLuuEntity::class], version = 1, exportSchema = false)
abstract class TinDb : RoomDatabase() {
    abstract fun tinDao(): TinDao
}
`;
const DB_SOLUTION = PKG + DB_IMPORTS + '\n' + DB_ENTITIES + `
@Dao
interface TinDao {
    @Query("SELECT * FROM bai_viet ORDER BY viTri")
    fun theoDoi(): Flow<List<BaiVietEntity>>

    @Query("DELETE FROM bai_viet")
    suspend fun xoaHet()

    @Insert
    suspend fun them(ds: List<BaiVietEntity>)

    @Transaction
    suspend fun thayTatCa(ds: List<BaiVietEntity>) {
        xoaHet()
        them(ds)
    }

    @Query("SELECT * FROM da_luu ORDER BY luuLuc DESC")
    fun theoDoiDaLuu(): Flow<List<DaLuuEntity>>

    @Query("SELECT EXISTS(SELECT 1 FROM da_luu WHERE id = :id)")
    suspend fun daLuu(id: String): Boolean

    @Insert
    suspend fun luu(e: DaLuuEntity)

    @Query("DELETE FROM da_luu WHERE id = :id")
    suspend fun boLuu(id: String)
}

` + DB_DATABASE;

const ANH_XA_DB = {
  path: 'AnhXaDb.kt',
  code: PKG + `fun BaiVietEntity.toDomain(daLuu: Boolean = false) = BaiViet(id, tieuDe, url, tacGia, diem, soBinhLuan, dangLuc, daLuu)
fun BaiViet.toEntity(viTri: Int) = BaiVietEntity(id, tieuDe, url, tacGia, diem, soBinhLuan, dangLuc, viTri)
fun DaLuuEntity.toDomain() = BaiViet(id, tieuDe, url, tacGia, diem, soBinhLuan, dangLuc, daLuu = true)
fun BaiViet.toDaLuu(luuLuc: Long) = DaLuuEntity(id, tieuDe, url, tacGia, diem, soBinhLuan, dangLuc, luuLuc)
`,
};

const KHAM_PHA_STATE = {
  path: 'KhamPhaUiState.kt',
  code: PKG + `data class KhamPhaUiState(
    val tuKhoa: String = "",
    val ds: List<BaiViet> = emptyList(),   // luôn là dữ liệu trong Room, kể cả khi đang lỗi
    val dangTai: Boolean = false,
    val loi: String? = null,
) {
    /** Không tải, không lỗi mà không có bài nào. */
    val rong: Boolean get() = !dangTai && loi == null && ds.isEmpty()
}
`,
};

const WORKER_SOLUTION = PKG + `import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf

class DongBoWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val nguon = applicationContext as? CoTheDongBo ?: return Result.failure()
        return when (val kq = nguon.dongBo()) {
            is KetQua.ThanhCong -> Result.success(workDataOf("soBai" to kq.duLieu))
            is KetQua.Loi -> if (runAttemptCount < 3) Result.retry() else Result.failure(workDataOf("loi" to kq.thongBao))
        }
    }
}
`;
const CO_THE_DONG_BO = {
  path: 'CoTheDongBo.kt',
  code: PKG + `/** Application của app cài interface này để Worker lấy được việc cần làm (app thật: gọi repository.lamMoi). */
interface CoTheDongBo {
    suspend fun dongBo(): KetQua<Int>
}
`,
};

module.exports = {
  id: 'p02',
  part: 'project',
  no: 19,
  title: 'App đọc tin offline-first (Retrofit + Room + Hilt + test)',
  summary: 'App Android ngang dự án thật: tìm bài trên Hacker News qua API công khai, Room là nguồn sự thật nên tắt mạng vẫn đọc được, lưu bài đọc sau, ba tab và màn chi tiết, đồng bộ nền bằng WorkManager, Hilt nối các tầng, có bộ test. Mỗi bài là một mốc: làm phần lõi trong ô chấm rồi ghép vào project thật của bạn.',
  lessons: [
    // ---------------------------------------------------------------- P2.1
    {
      id: 'p02-l01',
      milestone: 'kt2-m1',
      title: 'Khung nhiều lớp và Hilt cho app đọc tin',
      minutes: 60,
      prereq: ['c15-l04', 'c14-l04'],
      concepts: ['multi-layer-architecture', 'hilt', 'binds', 'hilt-viewmodel', 'fake-repository'],
      goals: [
        'Hình dung app và luồng dữ liệu offline-first trước khi code',
        'Dựng khung Hilt: repository giả @Inject, module @Binds @Singleton, @HiltViewModel',
        'Tạo project, chia package theo tầng và tính năng, chạy danh sách giả trên điện thoại',
      ],
      sections: [
        {
          type: 'text',
          md: '**Project 2 làm gì?** Một app đọc tin công nghệ:\n- tab **Khám phá**: tìm bài trên Hacker News, gõ tới đâu tìm tới đó (có debounce)\n- tab **Đã lưu**: bài đọc sau, **tắt mạng vẫn đọc được**\n- tab **Cài đặt**: bật/tắt đồng bộ nền\n- màn **Chi tiết**: thông tin bài, nút Lưu, mở trang gốc\n- đồng bộ nền định kỳ bằng WorkManager; bộ test cho mapper, repository, ViewModel, giao diện.\n\n**Nguồn dữ liệu:** HN Search API của Algolia (tài liệu ở `hn.algolia.com/api`). Không cần khóa API; giới hạn 10.000 lượt gọi mỗi giờ cho mỗi địa chỉ IP, thừa cho một app cá nhân.\n```\nGET https://hn.algolia.com/api/v1/search?query=kotlin&tags=story&page=0\n```',
        },
        {
          type: 'text',
          md: '**Kiến trúc offline-first** (bài 14.4): giao diện **chỉ đọc từ Room**; mạng chỉ dùng để làm mới Room.\n```\nCompose → ViewModel → BaiVietRepository ─┬─ đọc: Room (Flow) → giao diện tự cập nhật\n                                         └─ làm mới: Retrofit → ghi Room\n```\nMất mạng thì lần làm mới báo lỗi, nhưng danh sách vẫn là dữ liệu cũ trong Room. Không có cảnh "màn trắng chờ mạng".\n\n**Package** (bài 15.4):\n```\ncore/network   HnApi, OkHttp, NetworkModule\ncore/database  TinDb, TinDao, DatabaseModule\nfeature/tin/data    OfflineFirstRepository, mapper\nfeature/tin/domain  BaiViet, BaiVietRepository\nfeature/tin/ui      KhamPha…, DaLuu…, ChiTiet…\n```',
        },
        {
          type: 'steps',
          title: '8 mốc của Project 2',
          items: [
            'Khung nhiều lớp và Hilt (bài này): repository giả, danh sách giả.',
            'Tầng mạng: Retrofit gọi HN Search API, DTO, mapper, phân loại lỗi.',
            'Tầng Room và repository offline-first: bảng cache, bảng đã lưu.',
            'Tìm kiếm có debounce, trạng thái Đang tải / Lỗi / Rỗng.',
            'Màn Chi tiết, tab Đã lưu, điều hướng ba tab.',
            'Đồng bộ nền bằng WorkManager.',
            'Bộ test cho project.',
            'Hoàn thiện: bản release, README, kể về project khi phỏng vấn.',
          ],
        },
        {
          type: 'tip',
          md: 'Bắt đầu bằng **repository giả** trả dữ liệu cứng là cách làm thật ở công ty: giao diện và ViewModel làm song song được với tầng mạng. Khi tầng thật xong, chỉ đổi một dòng `@Binds` trong module, ViewModel không đổi gì.',
        },
      ],
      exercises: [
        {
          id: 'p02-l01-e1',
          kind: 'android',
          level: 2,
          title: 'Khung Hilt: repository giả, module và ViewModel',
          prompt: '`BaiVietRepositoryGia` đã viết sẵn phần thân (3 bài mẫu). Hoàn thiện để Hilt tạo được mọi thứ:\n1. thêm `@Inject constructor()` cho `BaiVietRepositoryGia`\n2. `@Module @InstallIn(SingletonComponent::class) abstract class DuLieuModule` có hàm `@Binds @Singleton` nối `BaiVietRepository` → `BaiVietRepositoryGia`\n3. `@HiltViewModel class DanhSachTinViewModel @Inject constructor(repo: BaiVietRepository) : ViewModel()` có `val ds: StateFlow<List<BaiViet>>` lấy từ `repo.baiViet.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())`.\n\nTest là test Hilt thật: Hilt tự tạo repository rồi tiêm vào test.',
          files: [{
            path: 'KhungHilt.kt',
            starter: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.components.SingletonComponent
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn

class BaiVietRepositoryGia : BaiVietRepository {
    private val du = MutableStateFlow(
        listOf(
            BaiViet("1", "Bài mẫu 1: Kotlin", "https://kotlinlang.org", "an", 320, 41, 0),
            BaiViet("2", "Bài mẫu 2: Compose", "https://developer.android.com", "binh", 210, 18, 0),
            BaiViet("3", "Bài mẫu 3: Room", "https://developer.android.com", "chi", 150, 9, 0),
        )
    )
    private val luu = MutableStateFlow(emptyList<BaiViet>())
    override val baiViet: Flow<List<BaiViet>> = du
    override val daLuu: Flow<List<BaiViet>> = luu
    override suspend fun lamMoi(tuKhoa: String): KetQua<Int> = KetQua.ThanhCong(du.value.size)
    override suspend fun doiLuu(bai: BaiViet) {
        luu.value = if (luu.value.any { it.id == bai.id }) luu.value.filterNot { it.id == bai.id } else luu.value + bai.copy(daLuu = true)
    }
}

// Viết DuLieuModule ở đây

class DanhSachTinViewModel(repo: BaiVietRepository) : ViewModel() {
    val ds: StateFlow<List<BaiViet>> = MutableStateFlow(emptyList())
}
`,
            solution: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.components.SingletonComponent
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn

class BaiVietRepositoryGia @Inject constructor() : BaiVietRepository {
    private val du = MutableStateFlow(
        listOf(
            BaiViet("1", "Bài mẫu 1: Kotlin", "https://kotlinlang.org", "an", 320, 41, 0),
            BaiViet("2", "Bài mẫu 2: Compose", "https://developer.android.com", "binh", 210, 18, 0),
            BaiViet("3", "Bài mẫu 3: Room", "https://developer.android.com", "chi", 150, 9, 0),
        )
    )
    private val luu = MutableStateFlow(emptyList<BaiViet>())
    override val baiViet: Flow<List<BaiViet>> = du
    override val daLuu: Flow<List<BaiViet>> = luu
    override suspend fun lamMoi(tuKhoa: String): KetQua<Int> = KetQua.ThanhCong(du.value.size)
    override suspend fun doiLuu(bai: BaiViet) {
        luu.value = if (luu.value.any { it.id == bai.id }) luu.value.filterNot { it.id == bai.id } else luu.value + bai.copy(daLuu = true)
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class DuLieuModule {
    @Binds @Singleton
    abstract fun bindRepository(impl: BaiVietRepositoryGia): BaiVietRepository
}

@HiltViewModel
class DanhSachTinViewModel @Inject constructor(repo: BaiVietRepository) : ViewModel() {
    val ds: StateFlow<List<BaiViet>> = repo.baiViet.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
}
`,
          }],
          support: [MODEL, REPO],
          testCode: PKG + MAIN_RULE_IMPORTS + `import dagger.hilt.android.testing.HiltAndroidRule
import dagger.hilt.android.testing.HiltAndroidTest
import dagger.hilt.android.testing.HiltTestApplication
import javax.inject.Inject
import kotlinx.coroutines.flow.first
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

${MAIN_RULE}
@HiltAndroidTest
@RunWith(RobolectricTestRunner::class)
@Config(application = HiltTestApplication::class)
class BaiTest {
  @get:Rule(order = 0) val hilt = HiltAndroidRule(this)
  @get:Rule(order = 1) val main = MainDispatcherRule()
  @Inject lateinit var repo1: BaiVietRepository
  @Inject lateinit var repo2: BaiVietRepository

  @Before fun tiem() = hilt.inject()

  @Test fun \`Hilt tiêm bản giả và cả app dùng chung một bản\`() {
    assertTrue(repo1 is BaiVietRepositoryGia)
    assertSame(repo1, repo2)
  }

  @Test fun \`ViewModel nhận repository và có 3 bài\`() {
    val vm = DanhSachTinViewModel(repo1)
    assertEquals(listOf("1", "2", "3"), vm.ds.value.map { it.id })
  }

  @Test fun \`lưu ở chỗ này thì chỗ khác thấy ngay vì dùng chung bản\`() = runTest {
    repo1.doiLuu(repo1.baiViet.first().first())
    assertEquals(listOf("1"), repo2.daLuu.first().map { it.id })
  }

  @Test fun \`ViewModel có chú thích HiltViewModel\`() {
    val coModule = runCatching { Class.forName("vn.tramhoc.lab.bai.DanhSachTinViewModel_HiltModules") }.isSuccess
    assertTrue("Thiếu @HiltViewModel trên DanhSachTinViewModel", coModule)
  }
}
`,
          hints: [
            'Hilt chỉ tạo được lớp có constructor gắn `@Inject`: `class BaiVietRepositoryGia @Inject constructor() : BaiVietRepository { … }`.',
            'Module nối interface với bản cài đặt: `@Module @InstallIn(SingletonComponent::class) abstract class DuLieuModule { @Binds @Singleton abstract fun bindRepository(impl: BaiVietRepositoryGia): BaiVietRepository }`.',
            'ViewModel: `@HiltViewModel class DanhSachTinViewModel @Inject constructor(repo: BaiVietRepository) : ViewModel() { val ds = repo.baiViet.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList()) }`.',
          ],
        },
        {
          id: 'p02-l01-e2',
          kind: 'task',
          level: 2,
          title: 'Tạo project TinCongNghe và chạy danh sách giả',
          prompt: 'Tạo project thật của bạn với khung Hilt, chạy danh sách giả lên điện thoại. Khi app đang mở, bấm **Kiểm tra trên điện thoại**.',
          steps: [
            'Android Studio → **New Project → Empty Activity**. Name `TinCongNghe`, package `vn.tenban.tin`, minSdk 26. Lưu vào thư mục đặt cho Project 2 trên trang dự án (mặc định `E:\\baitap\\kt-offline-reader`).',
            'Thêm Hilt + KSP (bài 15.2). `@HiltAndroidApp class TinApp : Application()` (khai báo `android:name=".TinApp"` trong manifest), `@AndroidEntryPoint` cho `MainActivity`.',
            'Tạo các package như bài học. Chép `TinModel.kt`, `TinRepository.kt` vào `feature/tin/domain`, `KhungHilt.kt` vào `feature/tin/data` (tách `DanhSachTinViewModel` sang `feature/tin/ui`).',
            'Màn hình: `val vm: DanhSachTinViewModel = hiltViewModel()`, `val ds by vm.ds.collectAsStateWithLifecycle()`, `LazyColumn` hiện tiêu đề và dòng "320 điểm · 41 bình luận".',
            'Chạy lên điện thoại thấy 3 bài mẫu. `git init` và commit "Khung Hilt với dữ liệu giả".',
          ],
          verify: { type: 'foreground', packagePrefix: 'vn.' },
          hints: [
            'Lỗi "Hilt Activity must be attached to an @HiltAndroidApp Application": quên `android:name=".TinApp"` trong `<application>` của manifest.',
            'Nếu bạn đặt package khác `vn.…`, bấm "Tui làm xong rồi" để tự xác nhận.',
          ],
        },
      ],
      quiz: [
        { q: 'Trong app offline-first, giao diện đọc dữ liệu từ đâu?', options: ['Chỉ từ Room; mạng chỉ dùng để làm mới Room', 'Trực tiếp từ Retrofit, Room chỉ để dự phòng', 'Lúc có mạng từ Retrofit, mất mạng thì từ Room', 'Từ SharedPreferences'], answer: 0, explain: 'Một nguồn sự thật (Room) thì giao diện luôn nhất quán; có mạng hay không chỉ khác ở chỗ dữ liệu mới hay cũ.' },
        { q: 'Vì sao bắt đầu bằng repository giả trả dữ liệu cứng?', options: ['Làm giao diện và ViewModel trước, đổi sang bản thật chỉ cần sửa @Binds', 'Vì API cần khóa', 'Hilt bắt buộc', 'Để app chạy nhanh hơn khi phát hành'], answer: 0, explain: 'ViewModel chỉ biết interface `BaiVietRepository`, nên đổi bản cài đặt không ảnh hưởng gì phía trên.' },
        { q: '`@Binds @Singleton` trong module làm gì?', options: ['Khi ai cần BaiVietRepository, Hilt đưa BaiVietRepositoryGia và cả app dùng chung một bản', 'Tạo một bản mới mỗi lần tiêm', 'Đánh dấu lớp cần test', 'Chạy hàm trên luồng nền'], answer: 0, explain: '@Binds nối interface với bản cài đặt; @Singleton giữ một bản cho SingletonComponent.' },
      ],
    },

    // ---------------------------------------------------------------- P2.2
    {
      id: 'p02-l02',
      milestone: 'kt2-m2',
      title: 'Tầng mạng: Retrofit gọi HN Search API, DTO và mapper',
      minutes: 70,
      prereq: ['p02-l01', 'c14-l03'],
      concepts: ['retrofit', 'kotlinx-serialization', 'serial-name', 'dto-mapper', 'error-handling', 'rate-limit'],
      goals: [
        'Đọc tài liệu API, viết DTO khớp JSON thật (tên trường, trường có thể null)',
        'Khai báo interface Retrofit với tham số query và giá trị mặc định',
        'Ánh xạ DTO sang model của app và phân loại lỗi mạng thành thông báo tiếng Việt',
      ],
      sections: [
        {
          type: 'text',
          md: '**Đọc JSON thật trước khi viết DTO.** Một phần tử trong `hits` của API trông như sau (theo tài liệu, rút gọn):\n```json\n{ "title": "Y Combinator", "url": "http://ycombinator.com", "author": "pg",\n  "points": 57, "story_text": null, "num_comments": 2, "objectID": "1",\n  "_tags": ["story"], "_highlightResult": { … } }\n```\nNhững điều cần để ý:\n- `objectID` là **chuỗi**, tên trường viết hoa chữ "ID" → dùng `@SerialName("objectID") val id: String`.\n- tên có gạch dưới (`num_comments`, `created_at_i`) → `@SerialName` để đặt tên Kotlin cho dễ đọc.\n- bài "Ask HN" không có `url` (null). Trường nào có thể thiếu hoặc null thì để kiểu `?` và mặc định `null`.\n- có nhiều trường app không dùng (`_highlightResult`…) → `Json { ignoreUnknownKeys = true }`.',
        },
        {
          type: 'example',
          title: 'Interface Retrofit có tham số mặc định',
          code: 'interface HnApi {\n    @GET("search")\n    suspend fun tim(\n        @Query("query") tuKhoa: String,\n        @Query("tags") loai: String = "story",   // chỉ lấy bài, không lấy bình luận\n        @Query("page") trang: Int = 0,\n    ): TimKiemDto\n}\n\n// Gọi: api.tim("kotlin") → GET …/search?query=kotlin&tags=story&page=0\n// Retrofit tự mã hóa khoảng trắng: "jetpack compose" → query=jetpack%20compose',
        },
        {
          type: 'text',
          md: '**Mapper DTO → domain** là nơi "làm sạch" dữ liệu của server, để mọi chỗ khác trong app khỏi phải lo:\n- không có tiêu đề → bỏ bài (trả `null`, dùng `mapNotNull`)\n- không có `url` → dùng trang thảo luận `https://news.ycombinator.com/item?id=<id>`\n- thiếu tác giả → "ẩn danh"; thiếu số → 0\n- API có thể trả trùng một bài ở hai trang → `distinctBy { it.id }`.\n\n**Phân loại lỗi** (bài 14.2), thêm hai trường hợp hay gặp với API công khai:\n- HTTP **429 Too Many Requests**: gọi quá giới hạn → "Gọi quá nhiều lần, thử lại sau ít phút"\n- `SerializationException`: server đổi cấu trúc JSON → "Dữ liệu trả về không đúng định dạng"\n- luôn ném lại `CancellationException`, nếu không thì hủy coroutine (người dùng rời màn) sẽ bị nuốt thành "lỗi".',
        },
        {
          type: 'warn',
          md: 'Thứ tự các nhánh `catch` quan trọng: `CancellationException` là lớp con của `IllegalStateException`, còn lỗi mạng của OkHttp là `IOException`. Đặt `catch (e: Exception)` lên đầu sẽ nuốt hết, kể cả hủy coroutine.',
        },
      ],
      exercises: [
        {
          id: 'p02-l02-e1',
          kind: 'android',
          level: 2,
          title: 'DTO và interface Retrofit cho HN Search API',
          prompt: '`TimKiemDto` đã có. Viết trong `HnApi.kt`:\n1. `@Serializable data class BaiVietDto` theo đúng thứ tự: `id` (JSON `objectID`, `String`), `title`, `url`, `author` (`String?`), `points` (`Int?`), `soBinhLuan` (JSON `num_comments`, `Int?`), `dangLuc` (JSON `created_at_i`, `Long?`); mọi trường `?` đều mặc định `null`\n2. `interface HnApi` có `@GET("search") suspend fun tim(@Query("query") tuKhoa: String, @Query("tags") loai: String = "story", @Query("page") trang: Int = 0): TimKiemDto`\n3. `taoHnApi(baseUrl: String, client: OkHttpClient = OkHttpClient()): HnApi`: Retrofit với `client`, converter `Json { ignoreUnknownKeys = true }`.',
          files: [{
            path: 'HnApi.kt',
            starter: PKG + `import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import retrofit2.http.GET
import retrofit2.http.Query

@Serializable
data class TimKiemDto(
    val hits: List<BaiVietDto> = emptyList(),
    val page: Int = 0,
    val nbPages: Int = 0,
)

@Serializable
data class BaiVietDto(
    @SerialName("objectID") val id: String,
    val title: String? = null,
    // url, author, points, soBinhLuan (num_comments), dangLuc (created_at_i)
)

interface HnApi {
    // @GET("search") suspend fun tim(…): TimKiemDto
}

fun taoHnApi(baseUrl: String, client: OkHttpClient = OkHttpClient()): HnApi = TODO("Tạo Retrofit")
`,
            solution: API_SOLUTION,
          }],
          testCode: PKG + `import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class BaiTest {
  private lateinit var server: MockWebServer
  @Before fun mo() { server = MockWebServer(); server.start() }
  @After fun tat() { try { server.shutdown() } catch (e: Exception) { } }
  private fun api() = taoHnApi(server.url("/api/v1/").toString())

  private val mau = """{"hits":[
    {"title":"Kotlin ra bản mới","url":"https://kotlinlang.org/","author":"jb","points":321,"story_text":null,"num_comments":45,"objectID":"4101","created_at_i":1764400000,"_tags":["story"],"_highlightResult":{"title":{"value":"Kotlin","matchLevel":"full"}}},
    {"title":"Ask HN: Học Android thế nào?","url":null,"author":"sv","points":null,"num_comments":3,"objectID":"4102"}
  ],"page":0,"nbHits":2,"nbPages":1,"hitsPerPage":20,"processingTimeMS":1}"""

  @Test fun \`gọi đúng đường dẫn và tham số mặc định\`() = runTest {
    server.enqueue(MockResponse().setBody(mau))
    api().tim("kotlin")
    assertEquals("/api/v1/search?query=kotlin&tags=story&page=0", server.takeRequest().path)
  }

  @Test fun \`đọc đúng các trường, bỏ qua trường lạ\`() = runTest {
    server.enqueue(MockResponse().setBody(mau))
    val r = api().tim("kotlin")
    assertEquals(2, r.hits.size)
    assertEquals(1, r.nbPages)
    assertEquals(BaiVietDto("4101", "Kotlin ra bản mới", "https://kotlinlang.org/", "jb", 321, 45, 1764400000L), r.hits[0])
  }

  @Test fun \`trường null hoặc thiếu thì thành null\`() = runTest {
    server.enqueue(MockResponse().setBody(mau))
    assertEquals(BaiVietDto("4102", "Ask HN: Học Android thế nào?", null, "sv", null, 3, null), api().tim("android").hits[1])
  }

  @Test fun \`trang khác và từ khóa có khoảng trắng\`() = runTest {
    server.enqueue(MockResponse().setBody("""{"hits":[]}"""))
    assertTrue(api().tim("jetpack compose", trang = 2).hits.isEmpty())
    assertEquals("/api/v1/search?query=jetpack%20compose&tags=story&page=2", server.takeRequest().path)
  }
}
`,
          hints: [
            'Tên trong JSON khác tên Kotlin thì dùng `@SerialName`: `@SerialName("num_comments") val soBinhLuan: Int? = null`.',
            'Tham số có giá trị mặc định ngay trong interface: `@Query("tags") loai: String = "story"`. Gọi `api.tim("kotlin")` là đủ.',
            'Retrofit: `Retrofit.Builder().baseUrl(baseUrl).client(client).addConverterFactory(Json { ignoreUnknownKeys = true }.asConverterFactory("application/json".toMediaType())).build().create(HnApi::class.java)`.',
          ],
        },
        {
          id: 'p02-l02-e2',
          kind: 'android',
          level: 3,
          title: 'Mapper DTO → BaiViet và gọi API an toàn',
          prompt: 'DTO, `BaiViet` và `KetQua` đã cho sẵn. Viết trong `AnhXaTin.kt`:\n1. `BaiVietDto.toDomain(): BaiViet?`: tiêu đề cắt khoảng trắng, rỗng hoặc null thì trả `null`; `url` null/trống → `"https://news.ycombinator.com/item?id=<id>"`; tác giả (đã cắt khoảng trắng) null/rỗng → `"ẩn danh"`; `points`, `soBinhLuan`, `dangLuc` null → 0; `daLuu = false`\n2. `List<BaiVietDto>.toDomainList()`: bỏ bài null, rồi bỏ bài **trùng id** (giữ bài đầu)\n3. `suspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T>`: thành công → `ThanhCong`; `IOException` → `Loi("Không có kết nối mạng")`; `HttpException` mã 429 → `Loi("Gọi quá nhiều lần, thử lại sau ít phút")`, mã khác → `Loi("Lỗi máy chủ (<mã>)")`; `SerializationException` → `Loi("Dữ liệu trả về không đúng định dạng")`; `CancellationException` phải **ném lại**.',
          files: [{
            path: 'AnhXaTin.kt',
            starter: PKG + `import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.SerializationException
import retrofit2.HttpException

fun BaiVietDto.toDomain(): BaiViet? = TODO("Ánh xạ sang BaiViet")

fun List<BaiVietDto>.toDomainList(): List<BaiViet> = TODO("Bỏ bài null và bài trùng id")

suspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T> = KetQua.ThanhCong(goi())
`,
            solution: ANH_XA_SOLUTION,
          }],
          support: [MODEL, { path: 'HnApi.kt', code: API_SOLUTION }],
          testCode: PKG + `import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.SerializationException
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.*
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response

class BaiTest {
  private fun loiHttp(ma: Int) = HttpException(Response.error<Int>(ma, "".toResponseBody()))

  @Test fun \`đủ trường thì giữ nguyên, tiêu đề được cắt khoảng trắng\`() {
    assertEquals(
      BaiViet("1", "Kotlin ra bản mới", "https://kotlinlang.org/", "jb", 321, 45, 1764400000),
      BaiVietDto("1", "  Kotlin ra bản mới ", "https://kotlinlang.org/", "jb", 321, 45, 1764400000).toDomain(),
    )
  }

  @Test fun \`thiếu url thì dùng trang thảo luận, thiếu số thì 0, thiếu tác giả thì ẩn danh\`() {
    assertEquals(
      BaiViet("42", "Ask HN: Học Android?", "https://news.ycombinator.com/item?id=42", "ẩn danh", 0, 0, 0),
      BaiVietDto("42", "Ask HN: Học Android?", null, null, null, null, null).toDomain(),
    )
    assertEquals("https://news.ycombinator.com/item?id=7", BaiVietDto("7", "A", "  ").toDomain()?.url)
    assertEquals("ẩn danh", BaiVietDto("8", "B", author = "  ").toDomain()?.tacGia)
  }

  @Test fun \`không có tiêu đề thì bỏ, danh sách bỏ bài trùng id\`() {
    assertNull(BaiVietDto("1", null).toDomain())
    assertNull(BaiVietDto("2", "   ").toDomain())
    val ds = listOf(BaiVietDto("1", "A"), BaiVietDto("2", null), BaiVietDto("1", "A lặp"), BaiVietDto("3", "C")).toDomainList()
    assertEquals(listOf("1", "3"), ds.map { it.id })
    assertEquals("A", ds[0].tieuDe)
  }

  @Test fun \`gọi an toàn phân loại từng loại lỗi\`() = runTest {
    assertEquals(KetQua.ThanhCong(5), goiAnToan { 5 })
    assertEquals(KetQua.Loi("Không có kết nối mạng"), goiAnToan<Int> { throw IOException("mất mạng") })
    assertEquals(KetQua.Loi("Lỗi máy chủ (503)"), goiAnToan<Int> { throw loiHttp(503) })
    assertEquals(KetQua.Loi("Gọi quá nhiều lần, thử lại sau ít phút"), goiAnToan<Int> { throw loiHttp(429) })
    assertEquals(KetQua.Loi("Dữ liệu trả về không đúng định dạng"), goiAnToan<Int> { throw SerializationException("sai") })
  }

  @Test fun \`hủy coroutine thì ném lại, không biến thành lỗi\`() = runTest {
    val loi = runCatching { goiAnToan<Int> { throw CancellationException("rời màn hình") } }.exceptionOrNull()
    assertTrue("CancellationException phải được ném lại", loi is CancellationException)
  }
}
`,
          hints: [
            'Tiêu đề: `val ten = title?.trim(); if (ten.isNullOrEmpty()) return null`. Sau dòng này Kotlin biết `ten` không null.',
            'Danh sách: `mapNotNull { it.toDomain() }.distinctBy { it.id }` (distinctBy giữ phần tử đầu tiên của mỗi id).',
            '`try { KetQua.ThanhCong(goi()) } catch (e: CancellationException) { throw e } catch (e: IOException) { … } catch (e: HttpException) { … e.code() … } catch (e: SerializationException) { … }`.',
          ],
        },
        {
          id: 'p02-l02-e3',
          kind: 'task',
          level: 2,
          title: 'Gọi API thật từ project của bạn',
          prompt: 'Nối tầng mạng vào project, gọi API thật một lần và xem kết quả trong Logcat.',
          steps: [
            'Thêm Retrofit, converter kotlinx.serialization, OkHttp, logging-interceptor và plugin serialization (bài 14.1). Thêm `<uses-permission android:name="android.permission.INTERNET" />` vào manifest.',
            'Chép `HnApi.kt` vào `core/network`, `AnhXaTin.kt` vào `feature/tin/data`.',
            '`NetworkModule` (bài 15.2): `@Provides @Singleton` cho `OkHttpClient` (timeout 15 giây, `HttpLoggingInterceptor` mức BASIC, bài 14.3) và `HnApi` bằng `taoHnApi("https://hn.algolia.com/api/v1/", client)`.',
            'Thử nhanh trong `DanhSachTinViewModel`: `viewModelScope.launch { val kq = goiAnToan { api.tim("android").hits.toDomainList() }; Log.d("Tin", kq.toString()) }`. Chạy app, mở Logcat lọc theo `Tin`.',
            'Bật chế độ máy bay rồi chạy lại: log phải là `Loi(thongBao=Không có kết nối mạng)`, app không crash. Xóa đoạn thử, commit "Tầng mạng".',
          ],
          hints: [
            'Lỗi `UnknownHostException` hoặc `SecurityException: Permission denied`: thiếu quyền INTERNET.',
            'Chỉ bật log đầy đủ (BODY) khi debug; bản release đừng log nội dung (mốc 8).',
          ],
        },
      ],
      quiz: [
        { q: '`objectID` trong JSON là `"4101"` (chuỗi). Khai báo nào đúng?', options: ['@SerialName("objectID") val id: String', 'val objectID: Int', 'val id: Long', '@SerialName("id") val objectID: String'], answer: 0, explain: 'Kiểu phải khớp JSON (chuỗi), còn tên Kotlin đặt tùy ý nhờ @SerialName.' },
        { q: 'Vì sao cần `Json { ignoreUnknownKeys = true }` với API này?', options: ['JSON có nhiều trường app không khai báo (_highlightResult…); thiếu cờ này là lỗi khi đọc', 'Để đọc nhanh hơn', 'Để bỏ qua trường null', 'Retrofit bắt buộc'], answer: 0, explain: 'Mặc định kotlinx.serialization báo lỗi khi gặp trường lạ, và server có thể thêm trường mới bất cứ lúc nào.' },
        { q: 'Server trả HTTP 429. Nghĩa là gì và báo người dùng thế nào?', options: ['Gọi quá giới hạn; báo thử lại sau ít phút', 'Sai đường dẫn; báo không tìm thấy', 'Mất mạng; báo kiểm tra wifi', 'Server sập; báo app lỗi'], answer: 0, explain: '429 Too Many Requests. API này giới hạn 10.000 lượt mỗi giờ mỗi IP; gõ phím nào gọi phím đó (không debounce) là cách nhanh nhất để chạm giới hạn.' },
        { q: 'Vì sao `goiAnToan` phải ném lại `CancellationException`?', options: ['Để hủy coroutine (người dùng rời màn) diễn ra đúng, không bị coi là lỗi', 'Vì Kotlin bắt buộc', 'Để app crash cho dễ thấy lỗi', 'Để Retrofit thử lại'], answer: 0, explain: 'Nuốt CancellationException làm coroutine tiếp tục chạy sau khi đã bị hủy, và hiện thông báo lỗi vô lý.' },
      ],
    },

    // ---------------------------------------------------------------- P2.3
    {
      id: 'p02-l03',
      milestone: 'kt2-m3',
      title: 'Room và repository offline-first: bảng cache và bài đã lưu',
      minutes: 75,
      prereq: ['p02-l02', 'c14-l04', 'c13-l02'],
      concepts: ['offline-first', 'single-source-of-truth', 'room-transaction', 'bookmark', 'combine'],
      goals: [
        'Thiết kế hai bảng: cache kết quả tìm (thay mới mỗi lần) và bài đã lưu (bản sao đầy đủ)',
        'Thay cache trong một @Transaction, giữ thứ tự API trả về',
        'Viết repository offline-first: đọc từ Room, làm mới từ mạng, lỗi thì giữ dữ liệu cũ',
      ],
      sections: [
        {
          type: 'text',
          md: '**Hai bảng, hai vai trò:**\n- `bai_viet`: kết quả tìm **gần nhất**. Mỗi lần làm mới thì xóa hết rồi ghi danh sách mới, có cột `viTri` để giữ đúng thứ tự API trả về (API đã xếp theo độ liên quan, đừng tự sắp lại).\n- `da_luu`: bài người dùng lưu đọc sau. Bảng này giữ **bản sao đầy đủ** của bài, không chỉ id. Lý do: lần tìm sau có thể không còn bài đó trong `bai_viet`, nếu chỉ lưu id thì tab Đã lưu sẽ trống.\n\n**Thay cache trong `@Transaction`**: xóa hết và ghi mới phải xảy ra cùng lúc. Không có transaction, Flow có thể phát một danh sách rỗng ở giữa hai bước làm giao diện nháy trắng.',
        },
        {
          type: 'example',
          title: 'Cờ "đã lưu" cho từng bài bằng combine',
          code: 'override val baiViet: Flow<List<BaiViet>> =\n    combine(dao.theoDoi(), dao.theoDoiDaLuu()) { ds, luu ->\n        val idDaLuu = luu.map { it.id }.toSet()\n        ds.map { it.toDomain(daLuu = it.id in idDaLuu) }\n    }\n// Lưu một bài ở màn Chi tiết → bảng da_luu đổi → Flow này phát lại → tim ở tab Khám phá tự đổi màu.',
        },
        {
          type: 'text',
          md: '**Repository offline-first** (bài 14.4) có ba việc:\n1. `baiViet`, `daLuu`: Flow đọc từ Room, giao diện thu hai Flow này.\n2. `lamMoi(tuKhoa)`: gọi API qua `goiAnToan`, ánh xạ, ghi `bai_viet` bằng `thayTatCa`, trả số bài. Lỗi thì trả `KetQua.Loi` và **không đụng** tới Room, nên dữ liệu cũ vẫn hiện.\n3. `doiLuu(bai)`: đã có trong `da_luu` thì xóa, chưa có thì thêm bản sao kèm thời điểm lưu.\n\nThời điểm lưu lấy từ tham số `bayGio: () -> Long` (mặc định `System.currentTimeMillis()`), để test truyền đồng hồ giả và kiểm được thứ tự.',
        },
      ],
      exercises: [
        {
          id: 'p02-l03-e1',
          kind: 'android',
          level: 2,
          title: 'DAO hai bảng: cache kết quả và bài đã lưu',
          prompt: 'Hai entity và lớp `TinDb` đã có. Viết `@Dao interface TinDao`:\n- `theoDoi(): Flow<List<BaiVietEntity>>` sắp theo `viTri`\n- `xoaHet()`, `them(ds: List<BaiVietEntity>)` (suspend), và `@Transaction suspend fun thayTatCa(ds)` gọi hai hàm đó\n- `theoDoiDaLuu(): Flow<List<DaLuuEntity>>`: mới lưu trước (`luuLuc` giảm dần)\n- `suspend fun daLuu(id: String): Boolean` (gợi ý `SELECT EXISTS(…)`)\n- `suspend fun luu(e: DaLuuEntity)` và `suspend fun boLuu(id: String)`.',
          files: [{
            path: 'TinDb.kt',
            starter: PKG + DB_IMPORTS + '\n' + DB_ENTITIES + `
@Dao
interface TinDao {
    // theoDoi, xoaHet, them, thayTatCa, theoDoiDaLuu, daLuu, luu, boLuu
}

` + DB_DATABASE,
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
  private lateinit var db: TinDb
  private lateinit var dao: TinDao

  @Before fun mo() {
    db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), TinDb::class.java).allowMainThreadQueries().build()
    dao = db.tinDao()
  }
  @After fun dong() = db.close()

  private fun bv(id: String, viTri: Int) = BaiVietEntity(id, "Bài $id", "u", "a", 1, 0, 0, viTri)
  private fun dl(id: String, luc: Long) = DaLuuEntity(id, "Bài $id", "u", "a", 1, 0, 0, luc)

  @Test fun \`thay cache giữ thứ tự API, lần sau thay hẳn lần trước\`() = runTest {
    dao.thayTatCa(listOf(bv("b", 1), bv("a", 0), bv("c", 2)))
    assertEquals(listOf("a", "b", "c"), dao.theoDoi().first().map { it.id })
    dao.thayTatCa(listOf(bv("x", 0)))
    assertEquals(listOf("x"), dao.theoDoi().first().map { it.id })
  }

  @Test fun \`Flow phát danh sách mới sau mỗi lần thay\`() = runTest {
    dao.theoDoi().test {
      assertEquals(emptyList<BaiVietEntity>(), awaitItem())
      dao.thayTatCa(listOf(bv("a", 0), bv("b", 1)))
      assertEquals(listOf("a", "b"), awaitItem().map { it.id })
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun \`lưu, kiểm tra đã lưu và bỏ lưu\`() = runTest {
    assertFalse(dao.daLuu("a"))
    dao.luu(dl("a", 1_000))
    assertTrue(dao.daLuu("a"))
    dao.boLuu("a")
    assertFalse(dao.daLuu("a"))
    assertTrue(dao.theoDoiDaLuu().first().isEmpty())
  }

  @Test fun \`bài mới lưu đứng trước\`() = runTest {
    dao.luu(dl("cu", 1_000)); dao.luu(dl("moi", 5_000)); dao.luu(dl("giua", 3_000))
    assertEquals(listOf("moi", "giua", "cu"), dao.theoDoiDaLuu().first().map { it.id })
  }

  @Test fun \`thay cache không đụng tới bài đã lưu\`() = runTest {
    dao.thayTatCa(listOf(bv("a", 0)))
    dao.luu(dl("a", 1_000))
    dao.thayTatCa(emptyList())
    assertTrue(dao.theoDoi().first().isEmpty())
    assertEquals(listOf("a"), dao.theoDoiDaLuu().first().map { it.id })
  }
}
`,
          hints: [
            'Hàm có thân trong interface DAO vẫn được: `@Transaction suspend fun thayTatCa(ds: List<BaiVietEntity>) { xoaHet(); them(ds) }`.',
            'Kiểm tra tồn tại: `@Query("SELECT EXISTS(SELECT 1 FROM da_luu WHERE id = :id)") suspend fun daLuu(id: String): Boolean`.',
            'Hàm trả `Flow` không có `suspend`: `@Query("SELECT * FROM da_luu ORDER BY luuLuc DESC") fun theoDoiDaLuu(): Flow<List<DaLuuEntity>>`.',
          ],
        },
        {
          id: 'p02-l03-e2',
          kind: 'android',
          level: 3,
          title: 'OfflineFirstRepository: Room là nguồn sự thật',
          prompt: 'Mọi tầng dưới đã cho sẵn (API, mapper, `goiAnToan`, `TinDao`, các hàm ánh xạ entity ở `AnhXaDb.kt`). Viết `class OfflineFirstRepository(private val api: HnApi, private val dao: TinDao, private val bayGio: () -> Long = { System.currentTimeMillis() }) : BaiVietRepository`:\n- `baiViet`: `combine(dao.theoDoi(), dao.theoDoiDaLuu())`, mỗi bài có `daLuu = true` nếu id nằm trong bảng đã lưu\n- `daLuu`: `dao.theoDoiDaLuu()` ánh xạ bằng `toDomain()`\n- `lamMoi(tuKhoa)`: trong `goiAnToan { … }`: gọi `api.tim(tuKhoa.trim())`, `hits.toDomainList()`, ghi bằng `dao.thayTatCa` với `viTri` là chỉ số (dùng `mapIndexed`), trả số bài\n- `doiLuu(bai)`: `dao.daLuu(id)` thì `boLuu`, ngược lại `luu(bai.toDaLuu(bayGio()))`.',
          files: [{
            path: 'OfflineFirstRepository.kt',
            starter: PKG + `import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map

class OfflineFirstRepository(
    private val api: HnApi,
    private val dao: TinDao,
    private val bayGio: () -> Long = { System.currentTimeMillis() },
) : BaiVietRepository {
    override val baiViet: Flow<List<BaiViet>> = flowOf(emptyList())
    override val daLuu: Flow<List<BaiViet>> = flowOf(emptyList())

    override suspend fun lamMoi(tuKhoa: String): KetQua<Int> = KetQua.Loi("Chưa viết")

    override suspend fun doiLuu(bai: BaiViet) { }
}
`,
            solution: PKG + `import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map

class OfflineFirstRepository(
    private val api: HnApi,
    private val dao: TinDao,
    private val bayGio: () -> Long = { System.currentTimeMillis() },
) : BaiVietRepository {
    override val baiViet: Flow<List<BaiViet>> = combine(dao.theoDoi(), dao.theoDoiDaLuu()) { ds, luu ->
        val idDaLuu = luu.map { it.id }.toSet()
        ds.map { it.toDomain(daLuu = it.id in idDaLuu) }
    }

    override val daLuu: Flow<List<BaiViet>> = dao.theoDoiDaLuu().map { ds -> ds.map { it.toDomain() } }

    override suspend fun lamMoi(tuKhoa: String): KetQua<Int> = goiAnToan {
        val moi = api.tim(tuKhoa.trim()).hits.toDomainList()
        dao.thayTatCa(moi.mapIndexed { i, b -> b.toEntity(viTri = i) })
        moi.size
    }

    override suspend fun doiLuu(bai: BaiViet) {
        if (dao.daLuu(bai.id)) dao.boLuu(bai.id) else dao.luu(bai.toDaLuu(bayGio()))
    }
}
`,
          }],
          support: [MODEL, REPO, { path: 'HnApi.kt', code: API_SOLUTION }, { path: 'AnhXaTin.kt', code: ANH_XA_SOLUTION }, { path: 'TinDb.kt', code: DB_SOLUTION }, ANH_XA_DB],
          testCode: PKG + ROBO + `import androidx.room.Room
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private lateinit var server: MockWebServer
  private lateinit var db: TinDb
  private var dongHo = 1_000L

  @Before fun mo() {
    server = MockWebServer(); server.start()
    db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), TinDb::class.java).allowMainThreadQueries().build()
  }
  @After fun dong() { db.close(); try { server.shutdown() } catch (e: Exception) { } }

  private fun repo() = OfflineFirstRepository(taoHnApi(server.url("/").toString()), db.tinDao(), bayGio = { dongHo })
  private fun traVe(json: String) = server.enqueue(MockResponse().setBody(json))
  private val ba = """{"hits":[{"objectID":"2","title":"Room"},{"objectID":"1","title":"Flow"},{"objectID":"3","title":null}]}"""

  @Test fun \`làm mới ghi Room theo thứ tự API, bỏ bài không tiêu đề\`() = runTest {
    traVe(ba)
    val r = repo()
    assertEquals(KetQua.ThanhCong(2), r.lamMoi(" kotlin "))
    assertEquals("/search?query=kotlin&tags=story&page=0", server.takeRequest().path)
    assertEquals(listOf("Room", "Flow"), r.baiViet.first().map { it.tieuDe })
  }

  @Test fun \`lỗi máy chủ thì báo lỗi nhưng giữ dữ liệu cũ\`() = runTest {
    traVe(ba)
    val r = repo()
    r.lamMoi("kotlin")
    server.enqueue(MockResponse().setResponseCode(503))
    assertEquals(KetQua.Loi("Lỗi máy chủ (503)"), r.lamMoi("kotlin"))
    assertEquals(listOf("2", "1"), r.baiViet.first().map { it.id })
  }

  @Test fun \`lưu rồi bỏ lưu, cờ daLuu đổi theo\`() = runTest {
    traVe(ba)
    val r = repo()
    r.lamMoi("kotlin")
    val room = r.baiViet.first().first()
    r.doiLuu(room)
    assertTrue(r.baiViet.first().first { it.id == "2" }.daLuu)
    assertFalse(r.baiViet.first().first { it.id == "1" }.daLuu)
    assertEquals(listOf("2"), r.daLuu.first().map { it.id })
    assertTrue(r.daLuu.first().all { it.daLuu })
    r.doiLuu(room)
    assertTrue(r.daLuu.first().isEmpty())
    assertFalse(r.baiViet.first().first().daLuu)
  }

  @Test fun \`bài đã lưu vẫn còn khi lần tìm sau không có nó\`() = runTest {
    traVe(ba)
    val r = repo()
    r.lamMoi("kotlin")
    r.doiLuu(r.baiViet.first().first())
    traVe("""{"hits":[{"objectID":"9","title":"Compose"}]}""")
    r.lamMoi("compose")
    assertEquals(listOf("Compose"), r.baiViet.first().map { it.tieuDe })
    assertEquals(listOf("Room"), r.daLuu.first().map { it.tieuDe })
  }

  @Test fun \`tab Đã lưu xếp bài mới lưu trước\`() = runTest {
    traVe(ba)
    val r = repo()
    r.lamMoi("kotlin")
    val (a, b) = r.baiViet.first()
    dongHo = 1_000; r.doiLuu(a)
    dongHo = 9_000; r.doiLuu(b)
    assertEquals(listOf(b.id, a.id), r.daLuu.first().map { it.id })
  }
}
`,
          hints: [
            'Cờ đã lưu: `combine(dao.theoDoi(), dao.theoDoiDaLuu()) { ds, luu -> val idDaLuu = luu.map { it.id }.toSet(); ds.map { it.toDomain(daLuu = it.id in idDaLuu) } }`.',
            'Làm mới: `goiAnToan { val moi = api.tim(tuKhoa.trim()).hits.toDomainList(); dao.thayTatCa(moi.mapIndexed { i, b -> b.toEntity(viTri = i) }); moi.size }`. Lỗi xảy ra ở `api.tim` thì chưa tới bước ghi Room.',
            'Đổi lưu: `if (dao.daLuu(bai.id)) dao.boLuu(bai.id) else dao.luu(bai.toDaLuu(bayGio()))`.',
          ],
        },
        {
          id: 'p02-l03-e3',
          kind: 'task',
          level: 2,
          title: 'Đổi sang repository thật và thử chế độ máy bay',
          prompt: 'Thay repository giả bằng bản offline-first trong project của bạn, rồi kiểm tra app vẫn dùng được khi mất mạng.',
          steps: [
            'Thêm Room + KSP. Chép `TinDb.kt` vào `core/database`, `AnhXaDb.kt` và `OfflineFirstRepository.kt` vào `feature/tin/data`. `DatabaseModule` cung cấp `TinDb` (`@Singleton`) và `TinDao`.',
            'Thêm `@Inject` cho repository: `class OfflineFirstRepository @Inject constructor(api: HnApi, dao: TinDao)` (đồng hồ dùng thẳng `System.currentTimeMillis()`, hoặc constructor phụ như Project 1 bài 5).',
            'Trong `DuLieuModule`, đổi `@Binds` sang `OfflineFirstRepository`. ViewModel không đổi gì. Gọi `lamMoi("android")` một lần khi mở màn (trong `init` của ViewModel).',
            'Chạy app có mạng: thấy bài thật. Bật **chế độ máy bay**, tắt hẳn app rồi mở lại: danh sách cũ vẫn hiện (đọc từ Room). Thử lưu một bài lúc offline: vẫn lưu được.',
            'Viết một test cho repository trong `app/src/test` theo khuôn bài tập (MockWebServer + Room in-memory), bấm **Chạy test project** trên trang dự án. Commit "Offline-first với Room".',
          ],
          verify: { type: 'project-test', projectId: 'kotlin-project-2' },
          hints: [
            'Mở app lúc offline bị màn trắng: kiểm tra giao diện đang thu `repo.baiViet` (Room) chứ không phải kết quả trả về từ `api.tim`.',
            'Thêm `testImplementation(libs.okhttp.mockwebserver)` để dùng MockWebServer trong test.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao bảng `da_luu` giữ bản sao đầy đủ của bài, không chỉ id?', options: ['Lần tìm sau có thể không còn bài đó trong bai_viet; chỉ có id thì tab Đã lưu trống', 'Room không lưu được bảng chỉ có một cột', 'Để tìm kiếm nhanh hơn', 'Để đồng bộ với server'], answer: 0, explain: '`bai_viet` bị thay hết mỗi lần làm mới; bài đã lưu phải sống độc lập với nó.' },
        { q: 'Không dùng `@Transaction` cho `thayTatCa` (xóa hết rồi thêm) thì có thể xảy ra gì?', options: ['Flow phát một danh sách rỗng giữa hai bước, giao diện nháy trắng', 'Room báo lỗi biên dịch', 'Dữ liệu bị nhân đôi', 'Không có gì khác'], answer: 0, explain: 'Transaction làm hai bước thành một thay đổi duy nhất; người đọc chỉ thấy trước hoặc sau.' },
        { q: '`lamMoi` gặp lỗi 503. Danh sách trên màn hình thế nào?', options: ['Vẫn là dữ liệu cũ trong Room, kèm thông báo lỗi', 'Trống trơn', 'App crash', 'Hiện danh sách của lần tìm đầu tiên trong đời app'], answer: 0, explain: 'Lỗi xảy ra trước bước ghi Room nên Room không đổi; đó là điểm mạnh của offline-first.' },
        { q: 'Vì sao repository nhận `bayGio: () -> Long` thay vì gọi thẳng `System.currentTimeMillis()`?', options: ['Test truyền đồng hồ giả để kiểm thứ tự "mới lưu trước"', 'currentTimeMillis không chạy trên Android', 'Để tiết kiệm pin', 'Hilt yêu cầu'], answer: 0, explain: 'Giờ thật đổi liên tục, test dựa vào nó sẽ lúc đạt lúc trượt.' },
      ],
    },

    // ---------------------------------------------------------------- P2.4
    {
      id: 'p02-l04',
      milestone: 'kt2-m4',
      title: 'Tìm kiếm có debounce và trạng thái Đang tải / Lỗi / Rỗng',
      minutes: 75,
      prereq: ['p02-l03', 'c17-l04', 'c14-l02'],
      concepts: ['debounce', 'flat-map-latest', 'distinct-until-changed', 'loading-state', 'retry', 'offline-error'],
      goals: [
        'Dựng luồng tìm kiếm: debounce, trim, độ dài tối thiểu, bỏ trùng, hủy lần gọi cũ',
        'Ghép từ khóa, dữ liệu Room và trạng thái tải thành một UiState; lỗi vẫn giữ bài cũ',
        'Vẽ màn Khám phá đủ bốn trạng thái: đang tải, lỗi kèm Thử lại, rỗng, có dữ liệu',
      ],
      sections: [
        {
          type: 'text',
          md: '**Luồng tìm kiếm** (bài 17.4) áp vào project:\n```kotlin\nyeuCau                       // MutableStateFlow(YeuCau(tuKhoa, lan))\n    .debounce(300)           // ngừng gõ 300 ms mới đi tiếp\n    .map { it.copy(tuKhoa = it.tuKhoa.trim()) }\n    .distinctUntilChanged()  // "ab" rồi "ab " → không gọi lại\n    .flatMapLatest { yc ->   // từ khóa mới đến → hủy lần gọi cũ\n        if (yc.tuKhoa.length < 2) flowOf(TrangThaiTai())\n        else flow {\n            emit(TrangThaiTai(dangTai = true))\n            when (val kq = repo.lamMoi(yc.tuKhoa)) {\n                is KetQua.ThanhCong -> emit(TrangThaiTai())\n                is KetQua.Loi -> emit(TrangThaiTai(loi = kq.thongBao))\n            }\n        }\n    }\n    .onStart { emit(TrangThaiTai()) }   // có giá trị ngay, không chờ 300 ms\n```\n**Thử lại** cùng một từ khóa sẽ bị `distinctUntilChanged` chặn. Cách gọn: gói từ khóa cùng **số lần thử** trong `data class YeuCau(val tuKhoa: String, val lan: Int = 0)`; `thuLai()` tăng `lan` nên yêu cầu khác lần trước.',
        },
        {
          type: 'text',
          md: '**Một UiState cho cả màn:**\n```kotlin\nval uiState = combine(yeuCau, repo.baiViet, tai) { yc, ds, tt ->\n    KhamPhaUiState(tuKhoa = yc.tuKhoa, ds = ds, dangTai = tt.dangTai, loi = tt.loi)\n}.stateIn(viewModelScope, SharingStarted.Eagerly, KhamPhaUiState(tuKhoa = tuKhoaDau))\n```\n- `tuKhoa` lấy thẳng từ `yeuCau` nên ô tìm hiện chữ ngay khi gõ, không chờ debounce.\n- `ds` **luôn** là dữ liệu Room. Lỗi mạng chỉ thêm dòng báo lỗi phía trên, danh sách cũ vẫn còn: đúng tinh thần offline-first.\n- `rong` (cho sẵn) = không tải, không lỗi, không có bài.',
        },
        {
          type: 'tip',
          md: 'Ở bài chấm, trạng thái đang tải là dòng chữ "Đang tải…" cho dễ test. Trong app thật bạn có thể thay bằng `LinearProgressIndicator()` của Material 3 (thanh chạy ngang dưới ô tìm).',
        },
      ],
      exercises: [
        {
          id: 'p02-l04-e1',
          kind: 'android',
          level: 3,
          title: 'ViewModel Khám phá: debounce, hủy lần gọi cũ, lỗi vẫn giữ bài',
          prompt: 'Viết `KhamPhaViewModel(repo: BaiVietRepository, tuKhoaDau: String = "android") : ViewModel()` (`KhamPhaUiState` cho sẵn):\n- `go(s)`: đổi từ khóa; `uiState.tuKhoa` đổi **ngay**\n- sau khi ngừng gõ **300 ms**: từ khóa đã trim, dài **≥ 2** và **khác lần trước** thì gọi `repo.lamMoi(q)`; trong lúc gọi `dangTai = true`; xong thì `dangTai = false`, `loi` là thông báo nếu `KetQua.Loi`, ngược lại `null`; từ khóa mới đến khi lần cũ chưa xong thì **hủy** lần cũ\n- `ds` luôn là `repo.baiViet`\n- `thuLai()`: gọi lại `lamMoi` với từ khóa hiện tại\n- `uiState` dùng `stateIn(viewModelScope, SharingStarted.Eagerly, KhamPhaUiState(tuKhoa = tuKhoaDau))`; mở màn là tự tìm `tuKhoaDau`.',
          files: [{
            path: 'KhamPhaViewModel.kt',
            starter: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.*

class KhamPhaViewModel(private val repo: BaiVietRepository, tuKhoaDau: String = "android") : ViewModel() {
    private val _ui = MutableStateFlow(KhamPhaUiState(tuKhoa = tuKhoaDau))
    val uiState: StateFlow<KhamPhaUiState> = _ui.asStateFlow()

    fun go(s: String) { _ui.update { it.copy(tuKhoa = s) } }

    fun thuLai() { }
}
`,
            solution: PKG + `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.*

private data class YeuCau(val tuKhoa: String, val lan: Int = 0)
private data class TrangThaiTai(val dangTai: Boolean = false, val loi: String? = null)

@OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)
class KhamPhaViewModel(private val repo: BaiVietRepository, tuKhoaDau: String = "android") : ViewModel() {
    private val yeuCau = MutableStateFlow(YeuCau(tuKhoaDau))

    private val tai: Flow<TrangThaiTai> = yeuCau
        .debounce(300)
        .map { it.copy(tuKhoa = it.tuKhoa.trim()) }
        .distinctUntilChanged()
        .flatMapLatest { yc ->
            if (yc.tuKhoa.length < 2) {
                flowOf(TrangThaiTai())
            } else {
                flow {
                    emit(TrangThaiTai(dangTai = true))
                    when (val kq = repo.lamMoi(yc.tuKhoa)) {
                        is KetQua.ThanhCong -> emit(TrangThaiTai())
                        is KetQua.Loi -> emit(TrangThaiTai(loi = kq.thongBao))
                    }
                }
            }
        }
        .onStart { emit(TrangThaiTai()) }

    val uiState: StateFlow<KhamPhaUiState> = combine(yeuCau, repo.baiViet, tai) { yc, ds, tt ->
        KhamPhaUiState(tuKhoa = yc.tuKhoa, ds = ds, dangTai = tt.dangTai, loi = tt.loi)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, KhamPhaUiState(tuKhoa = tuKhoaDau))

    fun go(s: String) { yeuCau.update { it.copy(tuKhoa = s) } }

    fun thuLai() { yeuCau.update { it.copy(lan = it.lan + 1) } }
}
`,
          }],
          support: [MODEL, REPO, KHAM_PHA_STATE],
          testCode: PKG + `import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.*
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

fun bai(id: String) = BaiViet(id, "Bài $id", "u", "a", 1, 0, 0)

/** Repository giả: mạng chậm 1 giây; thành công thì ghi một bài có id = từ khóa vào "Room". */
class RepoGia : BaiVietRepository {
  val du = MutableStateFlow(listOf<BaiViet>())
  val daGoi = mutableListOf<String>()
  var xong = 0
  var ketQua: KetQua<Int> = KetQua.ThanhCong(1)
  override val baiViet: Flow<List<BaiViet>> = du
  override val daLuu: Flow<List<BaiViet>> = flowOf(emptyList())
  override suspend fun lamMoi(tuKhoa: String): KetQua<Int> {
    daGoi += tuKhoa
    delay(1_000)
    xong++
    if (ketQua is KetQua.ThanhCong) du.value = listOf(bai(tuKhoa))
    return ketQua
  }
  override suspend fun doiLuu(bai: BaiViet) { }
}

@OptIn(ExperimentalCoroutinesApi::class)
class BaiTest {
  private val d = StandardTestDispatcher()
  private val sch get() = d.scheduler
  @Before fun moMain() = Dispatchers.setMain(d)
  @After fun dongMain() = Dispatchers.resetMain()

  @Test fun \`gõ nhanh chỉ gọi API một lần với từ khóa cuối đã cắt khoảng trắng\`() {
    val repo = RepoGia()
    val vm = KhamPhaViewModel(repo, tuKhoaDau = "")
    for (s in listOf("k", "ko", "kot", "kotlin ")) { vm.go(s); sch.advanceTimeBy(100) }
    sch.runCurrent()
    assertEquals("kotlin ", vm.uiState.value.tuKhoa)
    sch.advanceUntilIdle()
    assertEquals(listOf("kotlin"), repo.daGoi)
  }

  @Test fun \`đang gọi thì dangTai, xong thì có dữ liệu từ Room\`() {
    val repo = RepoGia()
    val vm = KhamPhaViewModel(repo, tuKhoaDau = "")
    vm.go("room"); sch.advanceTimeBy(301); sch.runCurrent()
    assertTrue(vm.uiState.value.dangTai)
    sch.advanceUntilIdle()
    val s = vm.uiState.value
    assertFalse(s.dangTai)
    assertNull(s.loi)
    assertEquals(listOf("room"), s.ds.map { it.id })
  }

  @Test fun \`lỗi mạng thì báo lỗi mà vẫn giữ bài cũ, thử lại thì gọi lại\`() {
    val repo = RepoGia()
    repo.du.value = listOf(bai("cu"))
    repo.ketQua = KetQua.Loi("Không có kết nối mạng")
    val vm = KhamPhaViewModel(repo, tuKhoaDau = "")
    vm.go("compose"); sch.advanceUntilIdle()
    assertEquals("Không có kết nối mạng", vm.uiState.value.loi)
    assertEquals(listOf("cu"), vm.uiState.value.ds.map { it.id })
    repo.ketQua = KetQua.ThanhCong(1)
    vm.thuLai(); sch.advanceUntilIdle()
    assertEquals(listOf("compose", "compose"), repo.daGoi)
    assertNull(vm.uiState.value.loi)
    assertEquals(listOf("compose"), vm.uiState.value.ds.map { it.id })
  }

  @Test fun \`từ khóa mới đến thì hủy lần gọi cũ\`() {
    val repo = RepoGia()
    val vm = KhamPhaViewModel(repo, tuKhoaDau = "")
    vm.go("kotlin"); sch.advanceTimeBy(301); sch.runCurrent()
    vm.go("compose"); sch.advanceUntilIdle()
    assertEquals(listOf("kotlin", "compose"), repo.daGoi)
    assertEquals(1, repo.xong)
  }

  @Test fun \`dưới 2 ký tự không gọi, trùng từ khóa cũ không gọi lại\`() {
    val repo = RepoGia()
    val vm = KhamPhaViewModel(repo, tuKhoaDau = "")
    vm.go(" a "); sch.advanceUntilIdle()
    assertTrue(repo.daGoi.isEmpty())
    assertTrue(vm.uiState.value.rong)
    vm.go("ab"); sch.advanceUntilIdle()
    vm.go("ab "); sch.advanceUntilIdle()
    assertEquals(listOf("ab"), repo.daGoi)
  }

  @Test fun \`mở màn hình thì tự tìm từ khóa mặc định\`() {
    val repo = RepoGia()
    KhamPhaViewModel(repo)
    sch.advanceUntilIdle()
    assertEquals(listOf("android"), repo.daGoi)
  }
}
`,
          hints: [
            'Gói từ khóa và số lần thử: `private data class YeuCau(val tuKhoa: String, val lan: Int = 0)` trong một `MutableStateFlow`; `go` đổi `tuKhoa`, `thuLai` tăng `lan`.',
            'Luồng tải: `yeuCau.debounce(300).map { it.copy(tuKhoa = it.tuKhoa.trim()) }.distinctUntilChanged().flatMapLatest { … flow { emit(đang tải); emit(kết quả) } }.onStart { emit(trạng thái rỗng) }`. Cần `@OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)`.',
            'Ghép: `combine(yeuCau, repo.baiViet, tai) { yc, ds, tt -> KhamPhaUiState(yc.tuKhoa, ds, tt.dangTai, tt.loi) }.stateIn(viewModelScope, SharingStarted.Eagerly, KhamPhaUiState(tuKhoa = tuKhoaDau))`.',
          ],
        },
        {
          id: 'p02-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Màn Khám phá: bốn trạng thái',
          prompt: 'Viết `ManHinhKhamPha(state: KhamPhaUiState, onGo: (String) -> Unit, onThuLai: () -> Unit, onMo: (BaiViet) -> Unit, onDoiLuu: (BaiViet) -> Unit)` (không giữ state), xếp dọc:\n1. `OutlinedTextField` hiện `state.tuKhoa`, gõ thì gọi `onGo`, có `Modifier.testTag("o-tim")`\n2. `state.dangTai`: dòng `"Đang tải…"` có `testTag("dang-tai")`\n3. `state.loi` khác null: dòng lỗi và nút `"Thử lại"` gọi `onThuLai`\n4. `state.rong`: dòng `"Không có bài nào cho từ khóa này"`\n5. danh sách bài (luôn vẽ `state.ds`, kể cả khi đang lỗi): tiêu đề; dòng `"<diem> điểm · <soBinhLuan> bình luận · <tacGia>"`; bấm dòng gọi `onMo`; nút `IconButton` có `testTag("luu-<id>")` gọi `onDoiLuu`, icon `Favorite` với mô tả `"Bỏ lưu"` nếu `daLuu`, ngược lại `FavoriteBorder` với mô tả `"Lưu"`.',
          files: [{
            path: 'ManHinhKhamPha.kt',
            starter: PKG + `import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp

@Composable
fun ManHinhKhamPha(
    state: KhamPhaUiState,
    onGo: (String) -> Unit,
    onThuLai: () -> Unit,
    onMo: (BaiViet) -> Unit,
    onDoiLuu: (BaiViet) -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        // Ô tìm, Đang tải…, lỗi + Thử lại, rỗng, danh sách
    }
}
`,
            solution: PKG + `import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp

@Composable
fun ManHinhKhamPha(
    state: KhamPhaUiState,
    onGo: (String) -> Unit,
    onThuLai: () -> Unit,
    onMo: (BaiViet) -> Unit,
    onDoiLuu: (BaiViet) -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = state.tuKhoa,
            onValueChange = onGo,
            label = { Text("Tìm bài viết") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth().padding(16.dp).testTag("o-tim"),
        )
        if (state.dangTai) {
            Text("Đang tải…", Modifier.padding(horizontal = 16.dp).testTag("dang-tai"))
        }
        state.loi?.let { loi ->
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(loi, Modifier.weight(1f), color = MaterialTheme.colorScheme.error)
                TextButton(onClick = onThuLai) { Text("Thử lại") }
            }
        }
        if (state.rong) {
            Text("Không có bài nào cho từ khóa này", Modifier.padding(16.dp))
        }
        LazyColumn(Modifier.fillMaxSize()) {
            items(state.ds, key = { it.id }) { b ->
                Row(
                    Modifier.fillMaxWidth().clickable { onMo(b) }.padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(b.tieuDe, style = MaterialTheme.typography.titleSmall)
                        Text("\${b.diem} điểm · \${b.soBinhLuan} bình luận · \${b.tacGia}", style = MaterialTheme.typography.bodySmall)
                    }
                    IconButton(onClick = { onDoiLuu(b) }, modifier = Modifier.testTag("luu-\${b.id}")) {
                        Icon(
                            if (b.daLuu) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                            contentDescription = if (b.daLuu) "Bỏ lưu" else "Lưu",
                        )
                    }
                }
            }
        }
    }
}
`,
          }],
          support: [MODEL, KHAM_PHA_STATE],
          testCode: PKG + `import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
  private val b1 = BaiViet("1", "Kotlin ra bản mới", "u", "jb", 120, 8, 0)
  private val b2 = BaiViet("2", "Compose nhanh hơn", "u", "g", 50, 3, 0, daLuu = true)
  private fun ve(s: KhamPhaUiState, onGo: (String) -> Unit = {}, onThuLai: () -> Unit = {}, onMo: (BaiViet) -> Unit = {}, onDoiLuu: (BaiViet) -> Unit = {}) =
    compose.setContent { ManHinhKhamPha(s, onGo, onThuLai, onMo, onDoiLuu) }

  @Test fun \`đang tải thì hiện Đang tải, chưa báo rỗng\`() {
    ve(KhamPhaUiState(tuKhoa = "kotlin", dangTai = true))
    compose.onNodeWithTag("dang-tai").assertIsDisplayed()
    compose.onNodeWithText("Không có bài nào cho từ khóa này").assertDoesNotExist()
  }

  @Test fun \`lỗi mà vẫn có bài cũ thì hiện cả hai, bấm Thử lại\`() {
    var thuLai = 0
    ve(KhamPhaUiState(tuKhoa = "kotlin", ds = listOf(b1), loi = "Không có kết nối mạng"), onThuLai = { thuLai++ })
    compose.onNodeWithText("Không có kết nối mạng").assertIsDisplayed()
    compose.onNodeWithText("Kotlin ra bản mới").assertIsDisplayed()
    compose.onNodeWithText("Thử lại").performClick()
    compose.runOnIdle { assertEquals(1, thuLai) }
  }

  @Test fun \`không có bài thì báo rỗng\`() {
    ve(KhamPhaUiState(tuKhoa = "zzzz"))
    compose.onNodeWithText("Không có bài nào cho từ khóa này").assertIsDisplayed()
    compose.onNodeWithTag("dang-tai").assertDoesNotExist()
  }

  @Test fun \`dòng bài có điểm, bình luận, tác giả và nút lưu đúng trạng thái\`() {
    var luu: BaiViet? = null
    var mo: BaiViet? = null
    ve(KhamPhaUiState(tuKhoa = "k", ds = listOf(b1, b2)), onDoiLuu = { luu = it }, onMo = { mo = it })
    compose.onNodeWithText("120 điểm · 8 bình luận · jb").assertIsDisplayed()
    compose.onNodeWithContentDescription("Bỏ lưu").assertIsDisplayed()
    compose.onNodeWithTag("luu-1").performClick()
    compose.onNodeWithText("Compose nhanh hơn").performClick()
    compose.runOnIdle {
      assertEquals("1", luu?.id)
      assertEquals("2", mo?.id)
    }
  }

  @Test fun \`gõ vào ô tìm thì gửi chữ lên\`() {
    var go = ""
    ve(KhamPhaUiState(), onGo = { go = it })
    compose.onNodeWithTag("o-tim").performTextInput("room")
    compose.runOnIdle { assertEquals("room", go) }
  }
}
`,
          hints: [
            'Mỗi trạng thái là một `if` riêng trong `Column`: `if (state.dangTai) Text("Đang tải…", Modifier.testTag("dang-tai"))`, `state.loi?.let { … }`, `if (state.rong) …`, rồi `LazyColumn` cho `state.ds`.',
            'Ô tìm: `OutlinedTextField(value = state.tuKhoa, onValueChange = onGo, modifier = Modifier.fillMaxWidth().testTag("o-tim"))`.',
            'Nút lưu: `IconButton(onClick = { onDoiLuu(b) }, modifier = Modifier.testTag("luu-${b.id}")) { Icon(if (b.daLuu) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder, contentDescription = if (b.daLuu) "Bỏ lưu" else "Lưu") }`.',
          ],
        },
        {
          id: 'p02-l04-e3',
          kind: 'task',
          level: 2,
          title: 'Ghép màn Khám phá vào project',
          prompt: 'Đưa ViewModel và màn Khám phá vào project của bạn, thử tìm trên điện thoại thật.',
          steps: [
            'Chép `KhamPhaUiState`, `KhamPhaViewModel`, `ManHinhKhamPha` vào `feature/tin/ui`. ViewModel: `@HiltViewModel` + constructor phụ `@Inject constructor(repo: BaiVietRepository) : this(repo, "android")`.',
            'Màn hình: `val s by vm.uiState.collectAsStateWithLifecycle()` rồi `ManHinhKhamPha(s, vm::go, vm::thuLai, onMo = {}, onDoiLuu = { … })`. Lưu bài: thêm `fun doiLuu(b: BaiViet) = viewModelScope.launch { repo.doiLuu(b) }` vào ViewModel.',
            'Thêm nút **Làm mới** (biểu tượng `Icons.Filled.Refresh`) trên TopAppBar gọi `vm.thuLai()`.',
            'Thử: gõ nhanh "jetpack compose" và xem Logcat (HttpLoggingInterceptor): chỉ **một** request sau khi ngừng gõ. Bật chế độ máy bay rồi bấm Làm mới: thấy dòng lỗi kèm Thử lại, danh sách cũ vẫn còn.',
            'Viết test "gõ nhanh chỉ gọi API một lần" cho project (khuôn bài tập trên), bấm Chạy test project. Commit.',
          ],
          hints: [
            'Thấy nhiều request khi gõ? Kiểm tra `debounce(300)` đứng **trước** `flatMapLatest`.',
            'Ô tìm bị giật hay nhảy con trỏ: `tuKhoa` phải lấy thẳng từ `yeuCau` (đổi ngay), không đi qua debounce.',
          ],
        },
      ],
      quiz: [
        { q: 'Người dùng gõ "kotlin" trong 1 giây (6 phím). Có `debounce(300)` thì gọi API mấy lần?', options: ['1 lần, sau khi ngừng gõ 300 ms', '6 lần', '2 lần', '0 lần vì đang gõ'], answer: 0, explain: 'Mỗi phím mới đặt lại đồng hồ 300 ms; chỉ chữ cuối cùng "sống" đủ 300 ms.' },
        { q: '`flatMapLatest` giúp gì khi mạng chậm?', options: ['Từ khóa mới đến thì hủy lần gọi cũ, kết quả cũ không đè lên kết quả mới', 'Gọi song song mọi từ khóa', 'Lưu cache kết quả', 'Làm mạng nhanh hơn'], answer: 0, explain: 'Không hủy thì kết quả của "kot" (về muộn) có thể đè lên kết quả của "kotlin".' },
        { q: 'Vì sao gói từ khóa cùng số lần thử trong `YeuCau(tuKhoa, lan)`?', options: ['Để Thử lại cùng từ khóa không bị distinctUntilChanged chặn', 'Để đếm số lần người dùng gõ', 'Room yêu cầu', 'Để debounce chạy nhanh hơn'], answer: 0, explain: '`thuLai()` tăng `lan` nên yêu cầu mới khác yêu cầu cũ dù từ khóa giống hệt.' },
        { q: 'Đang có 20 bài thì mất mạng, bấm Làm mới. Màn hình nên hiện gì?', options: ['Dòng lỗi kèm Thử lại, 20 bài cũ vẫn ở dưới', 'Màn trắng với chữ "Lỗi"', 'Ẩn danh sách cho tới khi có mạng', 'Không báo gì'], answer: 0, explain: 'Dữ liệu cũ vẫn có ích; người dùng chỉ cần biết dữ liệu chưa được làm mới.' },
      ],
    },

    // ---------------------------------------------------------------- P2.5
    {
      id: 'p02-l05',
      milestone: 'kt2-m5',
      title: 'Màn Chi tiết, tab Đã lưu và điều hướng ba tab',
      minutes: 70,
      prereq: ['p02-l04', 'c12-l03', 'c11-l04'],
      concepts: ['bottom-navigation', 'detail-screen', 'saved-state-handle', 'hide-bottom-bar', 'save-restore-state'],
      goals: [
        'ViewModel màn Chi tiết đọc id từ SavedStateHandle, tìm bài trong cả cache lẫn bài đã lưu',
        'Điều hướng ba tab giữ trạng thái từng tab; màn Chi tiết ẩn thanh tab',
        'Hiểu vì sao lưu ở màn Chi tiết thì tab khác tự cập nhật mà không gọi API',
      ],
      sections: [
        {
          type: 'text',
          md: '**Bốn đích:** ba tab `KhamPha`, `DaLuu`, `CaiDat` và `ChiTiet(val id: String)`. Màn Chi tiết mở được từ hai tab, nên ViewModel của nó tìm bài theo id ở **cả hai nguồn**: bài đã lưu trước (có thể không còn trong kết quả tìm), rồi tới cache kết quả tìm. Không thấy ở đâu (ví dụ bài vừa bị bỏ lưu và cache đã đổi) thì hiện "Không tìm thấy bài".\n\n**Vì sao các tab tự đồng bộ?** Mọi màn đều đọc Flow từ Room. Bấm Lưu ở màn Chi tiết ghi vào bảng `da_luu`; Room phát lại cho cả tab Khám phá (đổi icon tim) lẫn tab Đã lưu (thêm bài). Không cần gửi sự kiện giữa các màn, cũng không gọi lại API.',
        },
        {
          type: 'text',
          md: '**Ẩn thanh tab ở màn Chi tiết:** đọc đích hiện tại bằng `nav.currentBackStackEntryAsState()` (bài 12.3), chỉ vẽ `NavigationBar` khi đích là một trong ba tab:\n```kotlin\nval dich = nav.currentBackStackEntryAsState().value?.destination\nval laTab = CAC_TAB.any { tab -> dich?.hierarchy?.any { it.hasRoute(tab.route::class) } == true }\nScaffold(bottomBar = { if (laTab) NavigationBar { … } }) { … }\n```\nChuyển tab dùng `popUpTo(start) { saveState = true }`, `launchSingleTop = true`, `restoreState = true` như bài 12.3: mỗi tab giữ vị trí cuộn của nó, Back từ tab nào cũng về Khám phá rồi thoát.',
        },
        {
          type: 'tip',
          md: 'Nút "Mở trang gốc" ở màn Chi tiết dùng Intent xem link (bài 9.3): `LocalUriHandler.current.openUri(bai.url)` trong Compose, hoặc `Intent(Intent.ACTION_VIEW, bai.url.toUri())`.',
        },
      ],
      exercises: [
        {
          id: 'p02-l05-e1',
          kind: 'android',
          level: 2,
          title: 'ViewModel màn Chi tiết',
          prompt: 'Viết `ChiTietViewModel(saved: SavedStateHandle, repo: BaiVietRepository) : ViewModel()` (`ChiTietUiState` cho sẵn):\n- `id: String` đọc bằng `saved.get<String>("id")` (thiếu thì ném lỗi, dùng `checkNotNull`)\n- `uiState`: `combine(repo.baiViet, repo.daLuu)`; tìm bài có id đó trong **đã lưu trước**, không có thì trong `baiViet`; có thì `ChiTietUiState(bai = bài.copy(daLuu = <có trong đã lưu>))`, không có thì `ChiTietUiState(khongTimThay = true)`; `stateIn(viewModelScope, SharingStarted.Eagerly, ChiTietUiState(dangTai = true))`\n- `doiLuu()`: có bài thì gọi `repo.doiLuu(bai)` trong `viewModelScope.launch`.',
          files: [{
            path: 'ChiTietViewModel.kt',
            starter: PKG + `import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class ChiTietViewModel(saved: SavedStateHandle, private val repo: BaiVietRepository) : ViewModel() {
    val uiState: StateFlow<ChiTietUiState> = MutableStateFlow(ChiTietUiState(dangTai = true))

    fun doiLuu() { }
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
import kotlinx.coroutines.launch

class ChiTietViewModel(saved: SavedStateHandle, private val repo: BaiVietRepository) : ViewModel() {
    private val id: String = checkNotNull(saved.get<String>("id")) { "Thiếu id bài viết" }

    val uiState: StateFlow<ChiTietUiState> = combine(repo.baiViet, repo.daLuu) { ds, luu ->
        val trongLuu = luu.firstOrNull { it.id == id }
        val bai = trongLuu ?: ds.firstOrNull { it.id == id }
        if (bai == null) ChiTietUiState(khongTimThay = true)
        else ChiTietUiState(bai = bai.copy(daLuu = trongLuu != null))
    }.stateIn(viewModelScope, SharingStarted.Eagerly, ChiTietUiState(dangTai = true))

    fun doiLuu() {
        val bai = uiState.value.bai ?: return
        viewModelScope.launch { repo.doiLuu(bai) }
    }
}
`,
          }],
          support: [MODEL, REPO, {
            path: 'ChiTietUiState.kt',
            code: PKG + 'data class ChiTietUiState(\n    val bai: BaiViet? = null,\n    val dangTai: Boolean = false,\n    val khongTimThay: Boolean = false,\n)\n',
          }],
          testCode: PKG + MAIN_RULE_IMPORTS + `import androidx.lifecycle.SavedStateHandle
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Test

${MAIN_RULE}
fun bai(id: String) = BaiViet(id, "Bài $id", "https://vd.vn/$id", "a", 1, 0, 0)

class RepoGia(cache: List<BaiViet>, luu: List<BaiViet> = emptyList()) : BaiVietRepository {
  val c = MutableStateFlow(cache)
  val l = MutableStateFlow(luu.map { it.copy(daLuu = true) })
  override val baiViet: Flow<List<BaiViet>> = c
  override val daLuu: Flow<List<BaiViet>> = l
  override suspend fun lamMoi(tuKhoa: String): KetQua<Int> = KetQua.ThanhCong(0)
  override suspend fun doiLuu(bai: BaiViet) {
    l.value = if (l.value.any { it.id == bai.id }) l.value.filterNot { it.id == bai.id } else l.value + bai.copy(daLuu = true)
  }
}

class BaiTest {
  @get:Rule val main = MainDispatcherRule()
  private fun vm(id: String, repo: RepoGia) = ChiTietViewModel(SavedStateHandle(mapOf("id" to id)), repo)

  @Test fun \`mở bài có trong kết quả tìm\`() {
    val s = vm("2", RepoGia(listOf(bai("1"), bai("2")))).uiState.value
    assertEquals(bai("2"), s.bai)
    assertFalse(s.khongTimThay)
  }

  @Test fun \`bài chỉ còn trong Đã lưu vẫn mở được\`() {
    val s = vm("9", RepoGia(listOf(bai("1")), luu = listOf(bai("9")))).uiState.value
    assertEquals("Bài 9", s.bai?.tieuDe)
    assertTrue(s.bai?.daLuu == true)
  }

  @Test fun \`không có ở đâu thì báo không tìm thấy\`() {
    val s = vm("404", RepoGia(listOf(bai("1")))).uiState.value
    assertNull(s.bai)
    assertTrue(s.khongTimThay)
  }

  @Test fun \`bấm lưu rồi bỏ lưu thì cờ đổi theo\`() {
    val repo = RepoGia(listOf(bai("1")))
    val v = vm("1", repo)
    v.doiLuu()
    assertTrue(v.uiState.value.bai?.daLuu == true)
    assertEquals(listOf("1"), repo.l.value.map { it.id })
    v.doiLuu()
    assertFalse(v.uiState.value.bai?.daLuu == true)
    assertTrue(repo.l.value.isEmpty())
  }
}
`,
          hints: [
            'Đọc tham số: `private val id: String = checkNotNull(saved.get<String>("id")) { "Thiếu id bài viết" }`.',
            'Ưu tiên bài đã lưu: `val trongLuu = luu.firstOrNull { it.id == id }; val bai = trongLuu ?: ds.firstOrNull { it.id == id }`.',
            'Cờ đúng: `bai.copy(daLuu = trongLuu != null)`. `doiLuu()`: `val bai = uiState.value.bai ?: return` rồi `viewModelScope.launch { repo.doiLuu(bai) }`.',
          ],
        },
        {
          id: 'p02-l05-e2',
          kind: 'android',
          level: 3,
          title: 'Ba tab và màn Chi tiết ẩn thanh tab',
          prompt: 'Route, danh sách `CAC_TAB` và các màn tạm đã có ở `ManHinhTabTam.kt`. Viết:\n- `fun NavController.chuyenTab(route: Any)`: `navigate(route)` với `popUpTo(graph.findStartDestination().id) { saveState = true }`, `launchSingleTop = true`, `restoreState = true`\n- `AppTin(nav: NavHostController)`: `Scaffold` có `NavigationBar` (mỗi tab một `NavigationBarItem` có `label = { Text(tab.nhan) }`, `selected` theo đích hiện tại), **chỉ hiện khi đích là một trong ba tab**; `NavHost` bắt đầu ở `KhamPha`; hai màn Khám phá và Đã lưu gọi `onMo(id)` thì mở `ChiTiet(id)`; `ChiTiet` đọc id bằng `toRoute`.',
          files: [{
            path: 'AppTin.kt',
            starter: PKG + `import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavController
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.toRoute

fun NavController.chuyenTab(route: Any) {
    navigate(route)
}

@Composable
fun AppTin(nav: NavHostController) {
    Scaffold { p ->
        NavHost(nav, startDestination = KhamPha, modifier = Modifier.padding(p)) {
            composable<KhamPha> { ManHinhKhamPhaTam(onMo = {}) }
        }
    }
}
`,
            solution: PKG + `import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavController
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.toRoute

fun NavController.chuyenTab(route: Any) {
    navigate(route) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}

@Composable
fun AppTin(nav: NavHostController) {
    val entry by nav.currentBackStackEntryAsState()
    val dich = entry?.destination
    val laTab = CAC_TAB.any { tab -> dich?.hierarchy?.any { it.hasRoute(tab.route::class) } == true }
    Scaffold(bottomBar = {
        if (laTab) {
            NavigationBar {
                CAC_TAB.forEach { tab ->
                    NavigationBarItem(
                        selected = dich?.hierarchy?.any { it.hasRoute(tab.route::class) } == true,
                        onClick = { nav.chuyenTab(tab.route) },
                        icon = { Icon(tab.icon, contentDescription = null) },
                        label = { Text(tab.nhan) },
                    )
                }
            }
        }
    }) { p ->
        NavHost(nav, startDestination = KhamPha, modifier = Modifier.padding(p)) {
            composable<KhamPha> { ManHinhKhamPhaTam(onMo = { id -> nav.navigate(ChiTiet(id)) }) }
            composable<DaLuu> { ManHinhDaLuuTam(onMo = { id -> nav.navigate(ChiTiet(id)) }) }
            composable<CaiDat> { ManHinhCaiDatTam() }
            composable<ChiTiet> { e -> ManHinhChiTietTam(e.toRoute<ChiTiet>().id) }
        }
    }
}
`,
          }],
          support: [{
            path: 'ManHinhTabTam.kt',
            code: PKG + `import androidx.compose.foundation.layout.Column
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.vector.ImageVector
import kotlinx.serialization.Serializable

@Serializable object KhamPha
@Serializable object DaLuu
@Serializable object CaiDat
@Serializable data class ChiTiet(val id: String)

data class Tab(val route: Any, val nhan: String, val icon: ImageVector)

val CAC_TAB = listOf(
    Tab(KhamPha, "Khám phá", Icons.Filled.Search),
    Tab(DaLuu, "Đã lưu", Icons.Filled.Favorite),
    Tab(CaiDat, "Cài đặt", Icons.Filled.Settings),
)

@Composable
fun ManHinhKhamPhaTam(onMo: (String) -> Unit) {
    Column {
        Text("Nội dung Khám phá")
        Button(onClick = { onMo("4101") }) { Text("Mở bài 4101") }
    }
}

@Composable
fun ManHinhDaLuuTam(onMo: (String) -> Unit) {
    Column {
        Text("Nội dung Đã lưu")
        Button(onClick = { onMo("77") }) { Text("Mở bài 77") }
    }
}

@Composable
fun ManHinhCaiDatTam() { Text("Nội dung Cài đặt") }

@Composable
fun ManHinhChiTietTam(id: String) { Text("Chi tiết bài $id") }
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

  @Test fun \`mở app thấy Khám phá và thanh ba tab\`() {
    compose.setContent { AppTin(taoNav()) }
    compose.onNodeWithText("Nội dung Khám phá").assertIsDisplayed()
    compose.onNodeWithText("Đã lưu").assertIsDisplayed()
    compose.onNodeWithText("Cài đặt").assertIsDisplayed()
  }

  @Test fun \`mở bài từ tab Đã lưu thì ẩn thanh tab, Back thì hiện lại\`() {
    compose.setContent { AppTin(taoNav()) }
    compose.onNodeWithText("Đã lưu").performClick()
    compose.onNodeWithText("Nội dung Đã lưu").assertIsDisplayed()
    compose.onNodeWithText("Mở bài 77").performClick()
    compose.onNodeWithText("Chi tiết bài 77").assertIsDisplayed()
    assertEquals("77", nav.currentBackStackEntry?.toRoute<ChiTiet>()?.id)
    compose.onNodeWithText("Cài đặt").assertDoesNotExist()
    compose.runOnIdle { nav.popBackStack() }
    compose.onNodeWithText("Nội dung Đã lưu").assertIsDisplayed()
    compose.onNodeWithText("Cài đặt").assertIsDisplayed()
  }

  @Test fun \`chuyển tab nhiều lần không chồng màn, Back về Khám phá\`() {
    compose.setContent { AppTin(taoNav()) }
    compose.onNodeWithText("Đã lưu").performClick()
    compose.onNodeWithText("Cài đặt").performClick()
    compose.onNodeWithText("Đã lưu").performClick()
    compose.runOnIdle { nav.popBackStack() }
    compose.onNodeWithText("Nội dung Khám phá").assertIsDisplayed()
    assertTrue(nav.currentDestination?.hasRoute<KhamPha>() == true)
    assertNull(nav.previousBackStackEntry)
  }
}
`,
          hints: [
            'Đích hiện tại: `val entry by nav.currentBackStackEntryAsState(); val dich = entry?.destination`. Là tab khi `CAC_TAB.any { tab -> dich?.hierarchy?.any { it.hasRoute(tab.route::class) } == true }`.',
            '`Scaffold(bottomBar = { if (laTab) NavigationBar { CAC_TAB.forEach { tab -> NavigationBarItem(selected = …, onClick = { nav.chuyenTab(tab.route) }, icon = { Icon(tab.icon, null) }, label = { Text(tab.nhan) }) } } })`.',
            'Chi tiết: `composable<ChiTiet> { e -> ManHinhChiTietTam(e.toRoute<ChiTiet>().id) }`; mở bằng `nav.navigate(ChiTiet(id))`.',
          ],
        },
        {
          id: 'p02-l05-e3',
          kind: 'task',
          level: 2,
          title: 'Ghép ba tab, màn Chi tiết và tab Đã lưu vào project',
          prompt: 'Hoàn thiện điều hướng trong project của bạn và kiểm tra các tab tự đồng bộ qua Room.',
          steps: [
            'Chép `AppTin` và các route; thay màn tạm bằng màn thật: Khám phá (mốc 4), Đã lưu (danh sách từ `repo.daLuu`, dùng lại dòng bài của Khám phá), Cài đặt (tạm để trống, mốc 6 làm).',
            'Chép `ChiTietViewModel` (thêm `@HiltViewModel` và `@Inject constructor`; Hilt tự đưa SavedStateHandle chứa id của route). Màn Chi tiết: tiêu đề, tác giả, điểm, nút Lưu/Bỏ lưu, nút "Mở trang gốc".',
            'Thử: lưu một bài ở màn Chi tiết, quay lại: tim ở tab Khám phá đã đổi và tab Đã lưu đã có bài, mà Logcat không có request mới.',
            'Cuộn xa ở tab Khám phá, sang tab Đã lưu rồi quay lại: vị trí cuộn còn nguyên. Commit "Ba tab và màn chi tiết".',
          ],
          hints: [
            'Vị trí cuộn bị mất khi đổi tab: kiểm tra `saveState = true` và `restoreState = true` trong `chuyenTab`.',
            'Màn Chi tiết báo thiếu id: tên thuộc tính trong `data class ChiTiet(val id: String)` phải trùng khóa `"id"` mà ViewModel đọc.',
          ],
        },
      ],
      quiz: [
        { q: 'Màn Chi tiết mở từ tab Đã lưu, nhưng cache kết quả tìm đã đổi và không còn bài đó. ViewModel nên tìm bài ở đâu?', options: ['Trong bảng đã lưu trước, rồi mới tới cache kết quả tìm', 'Chỉ trong cache kết quả tìm', 'Gọi API theo id', 'Báo lỗi ngay'], answer: 0, explain: 'Bài đã lưu có bản sao đầy đủ chính vì trường hợp này.' },
        { q: 'Lưu bài ở màn Chi tiết, tab Khám phá tự đổi icon tim. Nhờ đâu?', options: ['Cả hai màn cùng đọc Flow từ Room; ghi vào da_luu thì Room phát lại cho mọi nơi', 'Màn Chi tiết gửi sự kiện cho tab Khám phá', 'App gọi lại API', 'Compose tự đoán'], answer: 0, explain: 'Một nguồn sự thật nên không cần đồng bộ thủ công giữa các màn.' },
        { q: 'Vì sao ẩn thanh tab ở màn Chi tiết?', options: ['Màn chi tiết là màn con, cần chỗ cho nội dung; thanh tab chỉ dùng ở màn cấp cao nhất', 'NavigationBar không vẽ được trên màn chi tiết', 'Để tiết kiệm pin', 'Material 3 bắt buộc'], answer: 0, explain: 'Đây là hướng dẫn thiết kế phổ biến; giữ hay ẩn là lựa chọn, nhưng cần nhất quán.' },
      ],
    },

    // ---------------------------------------------------------------- P2.6
    {
      id: 'p02-l06',
      milestone: 'kt2-m6',
      title: 'Đồng bộ nền định kỳ bằng WorkManager',
      minutes: 60,
      prereq: ['p02-l05', 'c16-l03', 'c16-l04'],
      concepts: ['workmanager', 'coroutine-worker', 'retry-backoff', 'periodic-work', 'unique-work', 'application-dependency'],
      goals: [
        'Viết Worker làm mới dữ liệu: thành công, thử lại khi lỗi tạm thời, bỏ cuộc sau vài lần',
        'Cho Worker lấy được phụ thuộc qua Application',
        'Xếp lịch định kỳ có điều kiện, đổi chu kỳ không tạo lịch trùng, tắt được từ Cài đặt',
      ],
      sections: [
        {
          type: 'text',
          md: '**Vì sao đồng bộ nền?** Mở app là thấy tin mới ngay (đọc từ Room), không phải chờ mạng. WorkManager (bài 16.3) chạy việc này định kỳ, chỉ khi có mạng và pin không yếu, kể cả sau khi khởi động lại máy.\n\n**Worker lấy repository ở đâu?** WorkManager tự tạo Worker bằng constructor `(Context, WorkerParameters)`, nên không truyền repository vào constructor được. Cách gọn: cho lớp `Application` của app cài một interface nhỏ, Worker ép `applicationContext` về interface đó:\n```kotlin\ninterface CoTheDongBo { suspend fun dongBo(): KetQua<Int> }\n\n@HiltAndroidApp\nclass TinApp : Application(), CoTheDongBo {\n    @Inject lateinit var repo: BaiVietRepository       // Hilt tiêm khi app khởi động\n    override suspend fun dongBo() = repo.lamMoi("android")\n}\n```\nTest thì dùng một Application giả cài `CoTheDongBo` (Robolectric cho chọn Application bằng `@Config`). Khi dự án lớn hơn, Hilt có thư viện riêng cho Worker (`@HiltWorker`), ý tưởng vẫn là "tiêm phụ thuộc vào Worker".',
        },
        {
          type: 'text',
          md: '**Kết quả của Worker:**\n- `Result.success(workDataOf("soBai" to n))`: xong\n- `Result.retry()`: lỗi tạm thời (mất mạng, server 503). WorkManager chạy lại sau một khoảng chờ tăng dần (backoff)\n- `Result.failure()`: bỏ cuộc. `runAttemptCount` cho biết đã thử mấy lần; thử mãi một việc chắc chắn hỏng chỉ tốn pin.\n\n**Lịch không trùng** (`enqueueUniquePeriodicWork`, bài 16.3) với chính sách cho lịch đã có:\n- `KEEP`: giữ lịch cũ, bỏ qua yêu cầu mới\n- `UPDATE`: giữ lịch nhưng **cập nhật** cấu hình mới (người dùng đổi chu kỳ trong Cài đặt)\n- `CANCEL_AND_REENQUEUE`: hủy lịch cũ, tạo lịch mới.\n\nTắt đồng bộ: `cancelUniqueWork(tên)`.',
        },
        {
          type: 'warn',
          md: 'Chu kỳ ngắn nhất của việc định kỳ là **15 phút**; đặt ngắn hơn thì WorkManager tự nâng lên 15 phút. Với app đọc tin, 6–12 giờ là đủ. Thời điểm chạy thật do hệ thống quyết định (gom việc để tiết kiệm pin), đừng hứa với người dùng "đúng 6 giờ".',
        },
      ],
      exercises: [
        {
          id: 'p02-l06-e1',
          kind: 'android',
          level: 3,
          title: 'Worker đồng bộ: success, retry, failure',
          prompt: 'Interface `CoTheDongBo` đã có. Viết `class DongBoWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params)`, trong `doWork()`:\n- `applicationContext` không cài `CoTheDongBo` (`as?` ra null) → `Result.failure()`\n- gọi `dongBo()`: `KetQua.ThanhCong(n)` → `Result.success(workDataOf("soBai" to n))`\n- `KetQua.Loi`: nếu `runAttemptCount < 3` → `Result.retry()`, ngược lại `Result.failure(workDataOf("loi" to thongBao))`.',
          files: [{
            path: 'DongBoWorker.kt',
            starter: PKG + `import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf

class DongBoWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        // Lấy CoTheDongBo từ applicationContext, gọi dongBo(), trả success / retry / failure
        return Result.success()
    }
}
`,
            solution: WORKER_SOLUTION,
          }],
          support: [MODEL, CO_THE_DONG_BO],
          testCode: PKG + `import android.app.Application
import androidx.test.core.app.ApplicationProvider
import androidx.work.ListenableWorker
import androidx.work.testing.TestListenableWorkerBuilder
import androidx.work.workDataOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Application giả cho test: trả kết quả đồng bộ đặt sẵn. */
class AppThu : Application(), CoTheDongBo {
  var ketQua: KetQua<Int> = KetQua.ThanhCong(0)
  var soLan = 0
  override suspend fun dongBo(): KetQua<Int> { soLan++; return ketQua }
}

@RunWith(RobolectricTestRunner::class)
@Config(application = AppThu::class)
class BaiTest {
  private val app: AppThu get() = ApplicationProvider.getApplicationContext()
  private suspend fun chay(lanThu: Int = 0) =
    TestListenableWorkerBuilder<DongBoWorker>(app).setRunAttemptCount(lanThu).build().doWork()

  @Test fun \`đồng bộ được thì success kèm số bài\`() = runTest {
    app.ketQua = KetQua.ThanhCong(12)
    assertEquals(ListenableWorker.Result.success(workDataOf("soBai" to 12)), chay())
    assertEquals(1, app.soLan)
  }

  @Test fun \`lỗi tạm thời thì thử lại, quá 3 lần thì bỏ cuộc kèm lý do\`() = runTest {
    app.ketQua = KetQua.Loi("Không có kết nối mạng")
    assertEquals(ListenableWorker.Result.retry(), chay(0))
    assertEquals(ListenableWorker.Result.retry(), chay(2))
    assertEquals(ListenableWorker.Result.failure(workDataOf("loi" to "Không có kết nối mạng")), chay(3))
    assertEquals(3, app.soLan)
  }
}
`,
          hints: [
            'Lấy phụ thuộc: `val nguon = applicationContext as? CoTheDongBo ?: return Result.failure()`.',
            '`when (val kq = nguon.dongBo()) { is KetQua.ThanhCong -> Result.success(workDataOf("soBai" to kq.duLieu)); is KetQua.Loi -> … }`.',
            'Số lần đã thử có sẵn trong Worker: `runAttemptCount` (lần đầu là 0).',
          ],
        },
        {
          id: 'p02-l06-e2',
          kind: 'android',
          level: 2,
          title: 'Xếp lịch, đổi chu kỳ và tắt đồng bộ',
          prompt: '`DongBoWorker` đã có. Viết trong `LichDongBo.kt` (hằng `TEN_DONG_BO = "dong-bo-tin"`):\n- `taoYeuCauDongBo(gio: Long): PeriodicWorkRequest`: `PeriodicWorkRequestBuilder<DongBoWorker>(gio, TimeUnit.HOURS)`, điều kiện có mạng (`NetworkType.CONNECTED`) và pin không yếu, `setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)`\n- `batDongBo(wm: WorkManager, gio: Long = 6): Operation`: `enqueueUniquePeriodicWork(TEN_DONG_BO, ExistingPeriodicWorkPolicy.UPDATE, …)`\n- `tatDongBo(wm: WorkManager): Operation`: `cancelUniqueWork(TEN_DONG_BO)`.',
          files: [{
            path: 'LichDongBo.kt',
            starter: PKG + `import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.Operation
import androidx.work.PeriodicWorkRequest
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit

const val TEN_DONG_BO = "dong-bo-tin"

fun taoYeuCauDongBo(gio: Long): PeriodicWorkRequest =
    PeriodicWorkRequestBuilder<DongBoWorker>(gio, TimeUnit.HOURS).build()

fun batDongBo(wm: WorkManager, gio: Long = 6): Operation =
    wm.enqueue(taoYeuCauDongBo(gio))

fun tatDongBo(wm: WorkManager): Operation = wm.cancelAllWork()
`,
            solution: PKG + `import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.Operation
import androidx.work.PeriodicWorkRequest
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit

const val TEN_DONG_BO = "dong-bo-tin"

fun taoYeuCauDongBo(gio: Long): PeriodicWorkRequest {
    val dieuKien = Constraints.Builder()
        .setRequiredNetworkType(NetworkType.CONNECTED)
        .setRequiresBatteryNotLow(true)
        .build()
    return PeriodicWorkRequestBuilder<DongBoWorker>(gio, TimeUnit.HOURS)
        .setConstraints(dieuKien)
        .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)
        .build()
}

fun batDongBo(wm: WorkManager, gio: Long = 6): Operation =
    wm.enqueueUniquePeriodicWork(TEN_DONG_BO, ExistingPeriodicWorkPolicy.UPDATE, taoYeuCauDongBo(gio))

fun tatDongBo(wm: WorkManager): Operation = wm.cancelUniqueWork(TEN_DONG_BO)
`,
          }],
          support: [MODEL, CO_THE_DONG_BO, { path: 'DongBoWorker.kt', code: WORKER_SOLUTION }],
          testCode: PKG + `import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.work.BackoffPolicy
import androidx.work.Configuration
import androidx.work.NetworkType
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.testing.WorkManagerTestInitHelper
import java.util.concurrent.TimeUnit
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val ctx: Context get() = ApplicationProvider.getApplicationContext()
  private lateinit var wm: WorkManager
  @Before fun mo() {
    WorkManagerTestInitHelper.initializeTestWorkManager(ctx, Configuration.Builder().build())
    wm = WorkManager.getInstance(ctx)
  }
  private fun lich() = wm.getWorkInfosForUniqueWork(TEN_DONG_BO).get()

  @Test fun \`yêu cầu có chu kỳ, điều kiện và thời gian chờ khi thử lại\`() {
    val r = taoYeuCauDongBo(12)
    assertEquals(TimeUnit.HOURS.toMillis(12), r.workSpec.intervalDuration)
    assertEquals(NetworkType.CONNECTED, r.workSpec.constraints.requiredNetworkType)
    assertTrue(r.workSpec.constraints.requiresBatteryNotLow())
    assertEquals(BackoffPolicy.EXPONENTIAL, r.workSpec.backoffPolicy)
    assertEquals(TimeUnit.MINUTES.toMillis(30), r.workSpec.backoffDelayDuration)
  }

  @Test fun \`bật nhiều lần và đổi chu kỳ vẫn chỉ một lịch, lịch theo chu kỳ mới\`() {
    batDongBo(wm).result.get()
    batDongBo(wm).result.get()
    batDongBo(wm, gio = 12).result.get()
    val ds = lich()
    assertEquals(1, ds.size)
    assertEquals(WorkInfo.State.ENQUEUED, ds[0].state)
    assertEquals(TimeUnit.HOURS.toMillis(12), ds[0].periodicityInfo?.repeatIntervalMillis)
  }

  @Test fun \`tắt đồng bộ thì lịch bị hủy\`() {
    batDongBo(wm).result.get()
    tatDongBo(wm).result.get()
    assertEquals(WorkInfo.State.CANCELLED, lich().single().state)
  }
}
`,
          hints: [
            'Điều kiện: `Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).setRequiresBatteryNotLow(true).build()` rồi `.setConstraints(…)` trên builder.',
            'Thử lại tăng dần: `.setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)`.',
            'Lịch duy nhất có cập nhật: `wm.enqueueUniquePeriodicWork(TEN_DONG_BO, ExistingPeriodicWorkPolicy.UPDATE, taoYeuCauDongBo(gio))`; tắt: `wm.cancelUniqueWork(TEN_DONG_BO)`.',
          ],
        },
        {
          id: 'p02-l06-e3',
          kind: 'task',
          level: 2,
          title: 'Bật đồng bộ nền trong project và xem trong App Inspection',
          prompt: 'Cho app của bạn tự làm mới tin định kỳ, có công tắc trong Cài đặt.',
          steps: [
            'Chép `CoTheDongBo`, `DongBoWorker`, `LichDongBo` vào project. Cho `TinApp` cài `CoTheDongBo` như ví dụ trong bài (`@Inject lateinit var repo`).',
            'Màn Cài đặt: công tắc "Tự làm mới tin" (`Switch`), lưu bằng DataStore (bài 13.3). Bật thì `batDongBo(WorkManager.getInstance(context))`, tắt thì `tatDongBo(…)`.',
            'Chạy app, bật công tắc. Mở **App Inspection → Background Task Inspector** trong Android Studio: thấy việc `DongBoWorker` ở trạng thái ENQUEUED, kèm điều kiện mạng và pin.',
            'Trong Background Task Inspector, chọn việc đó để xem chi tiết; muốn thấy nó chạy ngay thì tạm gọi thêm một `OneTimeWorkRequestBuilder<DongBoWorker>().build()` bằng `wm.enqueue(…)` rồi xem Logcat.',
            'Tùy chọn: khi có bài mới, gửi thông báo qua kênh riêng và xin quyền `POST_NOTIFICATIONS` đúng lúc (bài 16.4). Commit "Đồng bộ nền".',
          ],
          hints: [
            'Worker luôn trả failure: kiểm tra `TinApp` đã cài `CoTheDongBo` và đã khai báo `android:name=".TinApp"` trong manifest.',
            'Đừng gọi `batDongBo` mỗi lần mở app với chính sách `CANCEL_AND_REENQUEUE`: lịch sẽ bị đặt lại liên tục và không bao giờ tới lượt chạy.',
          ],
        },
      ],
      quiz: [
        { q: 'Worker gặp lỗi mất mạng. Nên trả gì?', options: ['Result.retry(): WorkManager chạy lại sau khoảng chờ tăng dần', 'Result.failure() ngay lập tức', 'Result.success() để khỏi bị báo lỗi', 'Ném exception ra ngoài'], answer: 0, explain: 'Mất mạng là lỗi tạm thời. Chỉ bỏ cuộc (failure) sau vài lần thử, dựa vào `runAttemptCount`.' },
        { q: 'Vì sao Worker lấy repository qua `applicationContext as? CoTheDongBo`?', options: ['WorkManager tự tạo Worker bằng constructor (Context, WorkerParameters), không truyền thêm tham số được', 'Vì Hilt cấm tiêm vào Worker', 'Để Worker chạy nhanh hơn', 'Vì repository chỉ sống trong Activity'], answer: 0, explain: 'Application sống suốt đời app và đã được Hilt tiêm, nên là chỗ hợp lý để Worker lấy phụ thuộc.' },
        { q: 'Người dùng đổi chu kỳ từ 6 lên 12 giờ. Chính sách nào hợp lý?', options: ['ExistingPeriodicWorkPolicy.UPDATE', 'ExistingPeriodicWorkPolicy.KEEP', 'Gọi enqueue thường thêm một lịch nữa', 'Không cần làm gì'], answer: 0, explain: 'KEEP sẽ bỏ qua cấu hình mới; enqueue thường tạo hai lịch chạy song song.' },
        { q: 'Đặt chu kỳ 5 phút cho việc định kỳ thì sao?', options: ['WorkManager nâng lên tối thiểu 15 phút', 'Chạy đúng mỗi 5 phút', 'Báo lỗi biên dịch', 'Chạy liên tục không nghỉ'], answer: 0, explain: '15 phút là chu kỳ ngắn nhất; thời điểm chạy thật còn do hệ thống gom việc để tiết kiệm pin.' },
      ],
    },

    // ---------------------------------------------------------------- P2.7
    {
      id: 'p02-l07',
      milestone: 'kt2-m7',
      title: 'Bộ test cho project: mapper, repository, ViewModel, giao diện',
      minutes: 70,
      prereq: ['p02-l06', 'c17-l02'],
      concepts: ['unit-test', 'mutation-testing', 'mock-web-server', 'compose-ui-test', 'test-pyramid'],
      goals: [
        'Tự viết test cho mapper đủ chặt để bắt được lỗi thật',
        'Biết mỗi tầng của project test bằng gì và vì sao',
        'Chạy toàn bộ test của project trong Trạm học, tất cả xanh',
      ],
      sections: [
        {
          type: 'text',
          md: '**Mỗi tầng test bằng một cách** (đã làm khuôn ở các mốc trước):\n| Tầng | Test bằng | Kiểm cái gì |\n|---|---|---|\n| Mapper, `goiAnToan` | JUnit thường | dữ liệu bẩn của server, từng loại lỗi |\n| API | MockWebServer | đường dẫn, tham số, đọc JSON |\n| DAO | Room in-memory + Robolectric | thứ tự, transaction, bảng đã lưu |\n| Repository | MockWebServer + Room in-memory | lỗi mạng giữ cache, bài đã lưu sống qua làm mới |\n| ViewModel | Repository giả + thời gian ảo | debounce, hủy lần cũ, thử lại |\n| Giao diện | Compose UI test | bốn trạng thái, bấm lưu |\n| Worker | TestListenableWorkerBuilder | success / retry / failure |\n\nPhần đông test nên là test nhỏ, nhanh (mapper, ViewModel); ít test chậm hơn (Room, giao diện). Khi phỏng vấn được hỏi "bạn test thế nào", nói được bảng này là đủ thuyết phục.',
        },
        {
          type: 'tip',
          md: 'Mapper trông đơn giản nhưng là nơi dữ liệu bẩn của server đi vào app. Mỗi quy tắc làm sạch (bỏ bài không tiêu đề, thay url null, bỏ trùng) cần ít nhất một test, nếu không một lần "dọn code" có thể xóa mất quy tắc mà không ai biết.',
        },
      ],
      exercises: [
        {
          id: 'p02-l07-e1',
          kind: 'android',
          level: 3,
          title: 'Tự viết test bắt lỗi cho mapper',
          prompt: 'Mapper (tab `AnhXaTin.kt`) bỏ bài không có tiêu đề, thay `url` null bằng trang thảo luận `https://news.ycombinator.com/item?id=<id>`, và bỏ bài trùng id. Viết class `AnhXaTinTest` với **ít nhất 3 test**, gọi mapper qua biến `anhXa(danhSachDto)` (không gọi thẳng `toDomainList()`).\n\nTrạm học chạy test của bạn với bản đúng (phải đạt) và **3 bản có lỗi** (test của bạn phải phát hiện từng bản):\n1. `url` null thì để chuỗi rỗng\n2. giữ cả bài không có tiêu đề (tiêu đề thành chuỗi rỗng)\n3. không bỏ bài trùng id.',
          files: [{
            path: 'AnhXaTinTest.kt',
            dir: 'test',
            starter: PKG + `import org.junit.Assert.*
import org.junit.Test

class AnhXaTinTest {
    @Test fun \`bài đủ trường giữ nguyên tiêu đề\`() {
        val ds = anhXa(listOf(BaiVietDto("1", "Kotlin", "https://kotlinlang.org", "jb", 10, 2, 0)))
        assertEquals("Kotlin", ds.single().tieuDe)
    }

    // Viết thêm test: url null, bài không có tiêu đề, bài trùng id
}
`,
            solution: PKG + `import org.junit.Assert.*
import org.junit.Test

class AnhXaTinTest {
    @Test fun \`bài đủ trường giữ nguyên tiêu đề\`() {
        val ds = anhXa(listOf(BaiVietDto("1", "Kotlin", "https://kotlinlang.org", "jb", 10, 2, 0)))
        assertEquals("Kotlin", ds.single().tieuDe)
    }

    @Test fun \`url null thì dùng trang thảo luận\`() {
        val ds = anhXa(listOf(BaiVietDto("42", "Ask HN", url = null)))
        assertEquals("https://news.ycombinator.com/item?id=42", ds.single().url)
    }

    @Test fun \`bỏ bài không có tiêu đề\`() {
        val ds = anhXa(listOf(BaiVietDto("1", null), BaiVietDto("2", "B")))
        assertEquals(listOf("2"), ds.map { it.id })
    }

    @Test fun \`bỏ bài trùng id\`() {
        val ds = anhXa(listOf(BaiVietDto("1", "A"), BaiVietDto("1", "A lần hai")))
        assertEquals(1, ds.size)
    }
}
`,
          }],
          support: [
            MODEL, { path: 'HnApi.kt', code: API_SOLUTION },
            { path: 'AnhXaTin.kt', code: ANH_XA_SOLUTION + `
/** Test của bạn gọi mapper qua biến này. Khi chấm, Trạm học thay bằng các bản có lỗi để xem test có bắt được không. */
var anhXa: (List<BaiVietDto>) -> List<BaiViet> = { it.toDomainList() }
` },
          ],
          testCode: PKG + `import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.JUnitCore
import org.junit.runner.Result

/** Các bản mapper cố tình có lỗi (mutant). */
private fun motBai(d: BaiVietDto, urlRong: Boolean, giuKhongTieuDe: Boolean): BaiViet? {
  val ten = d.title?.trim()
  if (ten.isNullOrEmpty() && !giuKhongTieuDe) return null
  val url = if (d.url.isNullOrBlank()) (if (urlRong) "" else "https://news.ycombinator.com/item?id=" + d.id) else d.url
  return BaiViet(d.id, ten ?: "", url, d.author ?: "ẩn danh", d.points ?: 0, d.soBinhLuan ?: 0, d.dangLuc ?: 0)
}
val loiUrlRong: (List<BaiVietDto>) -> List<BaiViet> = { ds -> ds.mapNotNull { motBai(it, true, false) }.distinctBy { it.id } }
val loiGiuKhongTieuDe: (List<BaiVietDto>) -> List<BaiViet> = { ds -> ds.mapNotNull { motBai(it, false, true) }.distinctBy { it.id } }
val loiKhongBoTrung: (List<BaiVietDto>) -> List<BaiViet> = { ds -> ds.mapNotNull { motBai(it, false, false) } }

class BaiTest {
  private fun chayTestCuaBan(): Result = JUnitCore().run(AnhXaTinTest::class.java)
  private fun moTa(r: Result) = r.failures.joinToString(" | ") { it.description.methodName + ": " + (it.message ?: it.exception.toString()) }
  @After fun datLai() { anhXa = { it.toDomainList() } }

  @Test fun \`test của bạn đạt với code đúng và có ít nhất 3 test\`() {
    val r = chayTestCuaBan()
    assertTrue("Test của bạn đang sai với code đúng, " + moTa(r), r.wasSuccessful())
    assertTrue("Cần ít nhất 3 test (đang có " + r.runCount + ")", r.runCount >= 3)
  }

  @Test fun \`bắt được lỗi để url rỗng\`() {
    anhXa = loiUrlRong
    assertFalse("Không test nào phát hiện url null bị để rỗng", chayTestCuaBan().wasSuccessful())
  }

  @Test fun \`bắt được lỗi giữ bài không có tiêu đề\`() {
    anhXa = loiGiuKhongTieuDe
    assertFalse("Không test nào phát hiện bài không có tiêu đề vẫn được giữ", chayTestCuaBan().wasSuccessful())
  }

  @Test fun \`bắt được lỗi không bỏ bài trùng\`() {
    anhXa = loiKhongBoTrung
    assertFalse("Không test nào phát hiện bài trùng id không bị bỏ", chayTestCuaBan().wasSuccessful())
  }
}
`,
          hints: [
            'Mỗi lỗi cần một test "nhìn thấy" nó: DTO có `url = null` rồi kiểm `url` đúng link thảo luận; DTO có `title = null` rồi kiểm nó không có trong kết quả; hai DTO cùng id rồi kiểm chỉ còn một.',
            'Tạo DTO nhanh bằng tham số có tên: `BaiVietDto("42", "Ask HN", url = null)` (các trường khác mặc định null).',
            'Luôn gọi `anhXa(listOf(…))`, không gọi `toDomainList()` trực tiếp, để Trạm học thay được bằng bản có lỗi.',
          ],
        },
        {
          id: 'p02-l07-e2',
          kind: 'task',
          level: 2,
          title: 'Chạy toàn bộ test của Project 2',
          prompt: 'Gom đủ test cho mọi tầng theo bảng trong bài, rồi bấm **Chạy test project** ở dưới: tất cả phải xanh.',
          steps: [
            'Test mapper và `goiAnToan` (chép test của bài trên và mốc 2).',
            'Test API bằng MockWebServer, test DAO và `OfflineFirstRepository` bằng Room in-memory + Robolectric (mốc 2, 3).',
            'Test `KhamPhaViewModel` bằng repository giả và `StandardTestDispatcher` (mốc 4); test `ChiTietViewModel` (mốc 5).',
            'Ít nhất 2 Compose UI test: màn Khám phá hiện lỗi kèm danh sách cũ, và bấm nút lưu (mốc 4, bài 17.2). Thêm test Worker (mốc 6).',
            'Bấm **Chạy test project**. Đỏ ở đâu thì đọc Mong đợi / Nhận được, sửa rồi chạy lại tới khi xanh hết. Commit "Bộ test".',
          ],
          verify: { type: 'project-test', projectId: 'kotlin-project-2' },
          hints: [
            'Test Hilt báo lỗi thiếu binding: test thường (không có `@HiltAndroidTest`) thì tự tạo đối tượng bằng constructor, không cần Hilt.',
            'Test có MockWebServer chạy chậm hoặc treo: nhớ `server.shutdown()` trong `@After` và luôn `enqueue` phản hồi trước khi gọi API.',
          ],
        },
      ],
      quiz: [
        { q: 'Test repository "mất mạng vẫn giữ cache" cần những gì?', options: ['MockWebServer trả lỗi + Room in-memory, kiểm Flow vẫn còn dữ liệu cũ', 'Tắt wifi của máy tính rồi chạy test', 'Chỉ cần JUnit, không cần Room', 'Điện thoại thật'], answer: 0, explain: 'Test phải chạy giống nhau ở mọi máy, nên giả lập mạng bằng MockWebServer chứ không phụ thuộc mạng thật.' },
        { q: 'Vì sao ViewModel tìm kiếm test bằng `StandardTestDispatcher` thay vì Unconfined?', options: ['Cần điều khiển thời gian ảo (advanceTimeBy) để kiểm debounce và hủy lần gọi cũ', 'Unconfined không chạy được ViewModel', 'Standard chạy nhanh hơn', 'Để test dùng mạng thật'], answer: 0, explain: 'Với Standard, coroutine chỉ chạy khi bạn cho phép, nên kiểm được "chưa tới 300 ms thì chưa gọi".' },
        { q: 'Nên có nhiều loại test nào nhất?', options: ['Test nhỏ, nhanh: mapper, ViewModel, UseCase', 'Compose UI test cho mọi màn', 'Test trên điện thoại thật', 'Test gọi API thật'], answer: 0, explain: 'Test nhỏ chạy trong vài giây nên chạy được thường xuyên; test giao diện và Room ít hơn nhưng vẫn cần cho luồng chính.' },
      ],
    },

    // ---------------------------------------------------------------- P2.8
    {
      id: 'p02-l08',
      milestone: 'kt2-m8',
      title: 'Hoàn thiện: bản release, README và kể về project khi phỏng vấn',
      minutes: 60,
      prereq: ['p02-l07', 'c17-l03', 'c17-l04'],
      concepts: ['release-build', 'r8', 'security', 'readme', 'interview-storytelling'],
      goals: [
        'Làm bản release có R8, không log dữ liệu nhạy cảm, chạy ổn trên điện thoại',
        'Viết README trình bày được kiến trúc và quyết định thiết kế',
        'Chuẩn bị kể về project trong 2 phút và trả lời câu hỏi đào sâu',
      ],
      sections: [
        {
          type: 'text',
          md: '**Trước khi phát hành** (bài 17.3):\n- **R8** (`isMinifyEnabled = true` cho release) thu nhỏ và làm rối code. Chạy thử bản release thật: lớp `@Serializable` và Retrofit đôi khi cần quy tắc giữ lại; các thư viện này thường tự kèm quy tắc, nhưng chỉ chạy thử mới chắc.\n- **Log**: `HttpLoggingInterceptor` chỉ bật khi debug. Bật `buildFeatures { buildConfig = true }` rồi dùng `if (BuildConfig.DEBUG)`.\n- **Khóa bí mật**: API này không cần khóa. Với API cần khóa, đặt khóa trong `local.properties` (không commit) rồi đưa vào `buildConfigField`; nhớ rằng khóa nằm trong APK vẫn có thể bị đọc ra, khóa thật sự quan trọng phải để ở server.',
        },
        {
          type: 'text',
          md: '**Kể về project trong 2 phút** (khung gợi ý):\n1. App làm gì, cho ai (1 câu).\n2. Kiến trúc: Compose + ViewModel, repository offline-first với Room là nguồn sự thật, Retrofit, Hilt, WorkManager.\n3. Một quyết định thiết kế và lý do: "Bảng đã lưu giữ bản sao đầy đủ vì cache kết quả bị thay mỗi lần tìm".\n4. Một vấn đề khó: "Gõ nhanh gọi API liên tục và chạm giới hạn 429; tui thêm debounce, distinctUntilChanged và flatMapLatest, có test bằng thời gian ảo".\n5. Test: bảng các tầng ở mốc 7.\n\nCâu hỏi đào sâu hay gặp: vì sao không gọi API thẳng từ ViewModel; nếu dữ liệu lớn thì phân trang thế nào (Paging 3, cột `page` của API); xử lý xung đột khi hai màn cùng sửa; vì sao Hilt mà không phải tạo tay.',
        },
      ],
      exercises: [
        {
          id: 'p02-l08-e1',
          kind: 'task',
          level: 2,
          title: 'Bản release có R8 chạy trên điện thoại',
          prompt: 'Làm bản release ký thật, cài lên điện thoại và kiểm tra các tính năng chính. Khi app release đang mở, bấm **Kiểm tra trên điện thoại**.',
          steps: [
            '`app/build.gradle.kts`: trong `buildTypes.release` đặt `isMinifyEnabled = true` và `isShrinkResources = true`. Bật `buildConfig = true`, chỉ thêm `HttpLoggingInterceptor` khi `BuildConfig.DEBUG`.',
            'Tạo khóa ký (nếu chưa có từ Project 1) và **Build → Generate Signed App Bundle or APK → APK → release** (bài 17.3). Đừng commit file khóa.',
            'Gỡ bản debug, cài bản release (`adb install app-release.apk`), mở app: tìm kiếm, lưu bài, tắt mạng mở lại, chuyển tab. Không crash.',
            'Nếu crash chỉ ở bản release: mở Logcat (trang Điện thoại → Đọc crash), tìm lớp bị R8 xóa hoặc đổi tên, thêm quy tắc `-keep` phù hợp vào `proguard-rules.pro`.',
          ],
          verify: { type: 'foreground', packagePrefix: 'vn.' },
          hints: [
            'Lỗi kiểu `Serializer for class … is not found` chỉ ở bản release thường do R8 xóa mất code sinh ra của kotlinx.serialization: kiểm tra plugin serialization đã bật và thư viện có kèm quy tắc.',
            'Bản release và debug ký bằng khóa khác nhau nên không cài đè được: gỡ bản cũ trước.',
          ],
        },
        {
          id: 'p02-l08-e2',
          kind: 'task',
          level: 2,
          title: 'README, nhờ mentor xem và luyện kể về project',
          prompt: 'Chuẩn bị để đưa Project 2 vào CV và kể về nó khi phỏng vấn.',
          steps: [
            'README: app làm gì, ảnh hoặc GIF (trang Điện thoại có nút Chụp màn hình), sơ đồ kiến trúc nhiều lớp, các quyết định thiết kế (vì sao offline-first, vì sao bảng đã lưu riêng, vì sao Hilt), bảng test các tầng, cách chạy, nguồn dữ liệu (HN Search API của Algolia).',
            'Trên trang dự án, bấm **Nhờ mentor xem** cả project, sửa các góp ý chính, đẩy lên GitHub.',
            'Viết ra giấy bài kể 2 phút theo khung trong bài, tự nói to một lần và bấm giờ.',
            'Vào **Phòng phỏng vấn** (thẻ Android) luyện các câu về offline-first, Flow, Hilt, WorkManager; mỗi câu trả lời cố gắng lấy ví dụ từ chính project này. Đánh dấu xong các mốc trên trang dự án.',
          ],
          hints: [
            'Ghi nguồn dữ liệu và đường link tài liệu API trong README cho minh bạch.',
            'Bài kể dài quá 2 phút thì cắt bớt phần liệt kê thư viện, giữ phần quyết định thiết kế và vấn đề khó.',
          ],
        },
      ],
      quiz: [
        { q: 'App chạy tốt ở bản debug nhưng crash ở bản release. Nghi ngờ đầu tiên?', options: ['R8 xóa hoặc đổi tên lớp được dùng qua reflection hoặc code sinh ra; cần quy tắc keep', 'Điện thoại hỏng', 'Room không chạy ở release', 'Release không có quyền INTERNET'], answer: 0, explain: 'Debug không bật R8 nên lỗi chỉ lộ ra ở release; vì vậy phải chạy thử bản release thật trước khi nộp.' },
        { q: 'Có cần giấu khóa API trong `local.properties` và `buildConfigField` không, và có đủ an toàn không?', options: ['Nên làm để khỏi lộ trên GitHub, nhưng khóa trong APK vẫn đọc ra được; khóa quan trọng phải ở server', 'Làm vậy là tuyệt đối an toàn', 'Không cần, cứ ghi thẳng trong code', 'Chỉ cần đổi tên biến'], answer: 0, explain: 'Giấu khỏi mã nguồn khác với bảo vệ khỏi người dịch ngược APK.' },
        { q: 'Phỏng vấn hỏi "Vì sao không gọi API thẳng từ ViewModel?". Ý chính nên nói?', options: ['Repository gom nguồn dữ liệu, Room là nguồn sự thật nên offline vẫn chạy; ViewModel test được bằng repository giả', 'Vì ViewModel không gọi được suspend', 'Vì Retrofit cấm', 'Vì Hilt bắt buộc'], answer: 0, explain: 'Nói lợi ích cụ thể trong chính project của bạn sẽ thuyết phục hơn nói lý thuyết chung.' },
        { q: 'Nếu dữ liệu nhiều trang, cách mở rộng hợp lý cho project này?', options: ['Dùng tham số page của API và tải thêm khi cuộn gần cuối (ví dụ thư viện Paging 3)', 'Tải hết mọi trang khi mở app', 'Tăng hitsPerPage lên thật lớn', 'Không cần, API tự lo'], answer: 0, explain: 'Tải theo trang khi cần giúp tiết kiệm mạng và tránh chạm giới hạn gọi API.' },
      ],
    },
  ],
};
