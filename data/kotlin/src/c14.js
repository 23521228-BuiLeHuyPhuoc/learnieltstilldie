/* Xưởng Kotlin · Chương 14: Gọi mạng (Retrofit, kotlinx.serialization, OkHttp, offline-first).
   Test dùng MockWebServer: một server giả chạy trên máy, không cần Internet. Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const NET_IMPORTS = `import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
`;
const SERVER_SETUP = `  private lateinit var server: MockWebServer
  @Before fun moServer() { server = MockWebServer(); server.start() }
  @After fun tatServer() { try { server.shutdown() } catch (e: Exception) { } }
  private fun traVe(body: String, code: Int = 200) = server.enqueue(MockResponse().setResponseCode(code).setBody(body))
`;
const SACH_DTO = PKG + 'import kotlinx.serialization.SerialName\nimport kotlinx.serialization.Serializable\n\n@Serializable\ndata class SachDto(\n    val id: Int,\n    val title: String,\n    val author: String? = null,\n    @SerialName("cover_url") val coverUrl: String? = null,\n    val pages: Int = 0,\n)\n';

module.exports = {
  id: 'c14',
  part: 'android',
  no: 14,
  title: 'Gọi mạng',
  summary: 'Gọi REST API bằng Retrofit và kotlinx.serialization, tách DTO khỏi model của app, xử lý lỗi mạng thành trạng thái Loading/Success/Error, chèn token và thử lại bằng OkHttp interceptor, và làm app offline-first với Room là nguồn sự thật.',
  lessons: [
    // ---------------------------------------------------------------- 14.1
    {
      id: 'c14-l01',
      title: 'Retrofit và kotlinx.serialization',
      minutes: 45,
      prereq: ['c13-l02'],
      concepts: ['retrofit', 'kotlinx-serialization', 'dto', 'mapper'],
      goals: [
        'Khai báo API bằng interface có @GET, @Path, @Query và hàm suspend',
        'Chuyển JSON thành data class bằng @Serializable, bỏ qua trường lạ',
        'Tách DTO (hình dạng JSON) khỏi model của app bằng hàm ánh xạ',
      ],
      sections: [
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: 'type Book = { id: number; title: string };\n\nconst api = axios.create({ baseURL: "https://api.vidu.vn/" });\nconst books = (await api.get<Book[]>("books", { params: { q } })).data;',
          kt: '@Serializable data class SachDto(val id: Int, val title: String)\n\ninterface SachApi {\n    @GET("books") suspend fun timSach(@Query("q") q: String): List<SachDto>\n}\n\nval api = Retrofit.Builder()\n    .baseUrl("https://api.vidu.vn/")\n    .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))\n    .build()\n    .create(SachApi::class.java)',
        },
        {
          type: 'text',
          md: '**Retrofit** biến một interface thành client HTTP: mỗi hàm là một endpoint, Retrofit sinh code gọi mạng. Kết hợp **kotlinx.serialization** để đổi JSON ↔ data class.\n\n- `@GET("books/{id}")` + tham số `@Path("id") id: Int` → `GET /books/7`\n- `@Query("q") q: String` → `?q=kotlin`\n- `@POST("books") suspend fun them(@Body sach: SachDto): SachDto` → gửi JSON trong body\n- Hàm `suspend`: gọi trong coroutine, Retrofit tự chạy trên luồng nền.\n\n**Json cấu hình:**\n```kotlin\nval json = Json { ignoreUnknownKeys = true }\n```\nAPI thật thường trả nhiều trường hơn bạn cần. Thiếu `ignoreUnknownKeys = true` thì gặp trường lạ là lỗi ngay.\n\n`baseUrl` **phải kết thúc bằng `/`**, nếu không Retrofit báo lỗi khi build.',
        },
        {
          type: 'text',
          md: '**DTO và model.** `SachDto` mang hình dạng JSON của server (tên trường tiếng Anh, `cover_url`, có thể null). Màn hình của app nên dùng model riêng (`Sach`) với tên và kiểu bạn muốn. Viết hàm ánh xạ `fun SachDto.toSach(): Sach`. Server đổi định dạng thì chỉ sửa DTO và hàm ánh xạ, phần còn lại của app không đụng tới.\n\n`@SerialName("cover_url") val coverUrl: String?` ánh xạ tên JSON khác tên thuộc tính. Thuộc tính có giá trị mặc định (`= null`, `= 0`) thì JSON thiếu trường đó vẫn đọc được.',
        },
        {
          type: 'warn',
          md: 'App thật cần quyền `<uses-permission android:name="android.permission.INTERNET" />` trong manifest. Thiếu quyền này, mọi lần gọi mạng ném `SecurityException` hoặc `UnknownHostException`, rất dễ nhầm là lỗi server.',
        },
      ],
      exercises: [
        {
          id: 'c14-l01-e1',
          kind: 'android',
          level: 2,
          title: 'Interface API sách và hàm tạo Retrofit',
          prompt: '`SachDto` cho sẵn. Viết:\n1. `interface SachApi` với\n   - `suspend fun timSach(@Query("q") tuKhoa: String): List<SachDto>` gọi `GET books`\n   - `suspend fun chiTiet(@Path("id") id: Int): SachDto` gọi `GET books/{id}`\n2. `fun taoSachApi(baseUrl: String): SachApi` dựng Retrofit với converter kotlinx.serialization, cấu hình `Json { ignoreUnknownKeys = true }`.\n\nTest dựng một server giả trả JSON có thêm trường lạ.',
          files: [{
            path: 'SachApi.kt',
            starter: PKG + 'import kotlinx.serialization.json.Json\nimport okhttp3.MediaType.Companion.toMediaType\nimport retrofit2.Retrofit\nimport retrofit2.converter.kotlinx.serialization.asConverterFactory\nimport retrofit2.http.GET\nimport retrofit2.http.Path\nimport retrofit2.http.Query\n\ninterface SachApi {\n    // timSach, chiTiet\n}\n\nfun taoSachApi(baseUrl: String): SachApi {\n    TODO()\n}\n',
            solution: PKG + 'import kotlinx.serialization.json.Json\nimport okhttp3.MediaType.Companion.toMediaType\nimport retrofit2.Retrofit\nimport retrofit2.converter.kotlinx.serialization.asConverterFactory\nimport retrofit2.http.GET\nimport retrofit2.http.Path\nimport retrofit2.http.Query\n\ninterface SachApi {\n    @GET("books")\n    suspend fun timSach(@Query("q") tuKhoa: String): List<SachDto>\n\n    @GET("books/{id}")\n    suspend fun chiTiet(@Path("id") id: Int): SachDto\n}\n\nprivate val json = Json { ignoreUnknownKeys = true }\n\nfun taoSachApi(baseUrl: String): SachApi =\n    Retrofit.Builder()\n        .baseUrl(baseUrl)\n        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))\n        .build()\n        .create(SachApi::class.java)\n',
          }],
          support: [{ path: 'SachDto.kt', code: SACH_DTO }],
          testCode: PKG + NET_IMPORTS + `
class BaiTest {
` + SERVER_SETUP + `
  @Test fun \`tìm sách gửi đúng đường dẫn và tham số q\`() = runTest {
    traVe("""[{"id":1,"title":"Kotlin in Action","author":"Jemerov","rating":4.8}]""")
    val kq = taoSachApi(server.url("/").toString()).timSach("kotlin")
    assertEquals(1, kq.size)
    assertEquals("Kotlin in Action", kq[0].title)
    assertEquals("/books?q=kotlin", server.takeRequest().path)
  }

  @Test fun \`chi tiết theo id, đọc được cover_url và bỏ qua trường lạ\`() = runTest {
    traVe("""{"id":7,"title":"Android Basics","cover_url":"https://img/7.png","publisher":{"name":"G"}}""")
    val s = taoSachApi(server.url("/").toString()).chiTiet(7)
    assertEquals(SachDto(id = 7, title = "Android Basics", coverUrl = "https://img/7.png"), s)
    assertEquals("/books/7", server.takeRequest().path)
  }
}
`,
          hints: [
            '`@GET("books") suspend fun timSach(@Query("q") tuKhoa: String): List<SachDto>`; tên tham số Kotlin không cần trùng tên query.',
            '`@GET("books/{id}") suspend fun chiTiet(@Path("id") id: Int): SachDto`.',
            '`Retrofit.Builder().baseUrl(baseUrl).addConverterFactory(Json { ignoreUnknownKeys = true }.asConverterFactory("application/json".toMediaType())).build().create(SachApi::class.java)`.',
          ],
        },
        {
          id: 'c14-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Ánh xạ DTO sang model của app',
          prompt: 'Màn hình của app dùng model `Sach` (cho sẵn), không dùng `SachDto`. Viết `fun SachDto.toSach(): Sach`:\n- `ten` = `title` đã `trim()`\n- `tacGia` = `author`, nếu null hoặc rỗng thì `"Không rõ tác giả"`\n- `anhBia` = `coverUrl`, nhưng chỉ giữ khi bắt đầu bằng `https://` (ảnh http bị Android chặn mặc định); ngược lại null\n- `doDai` = `"<pages> trang"`, riêng `pages <= 0` thì `"Chưa rõ số trang"`.',
          files: [{
            path: 'SachMapper.kt',
            starter: PKG + 'fun SachDto.toSach(): Sach {\n    TODO()\n}\n',
            solution: PKG + 'fun SachDto.toSach(): Sach = Sach(\n    id = id,\n    ten = title.trim(),\n    tacGia = author?.takeIf { it.isNotBlank() } ?: "Không rõ tác giả",\n    anhBia = coverUrl?.takeIf { it.startsWith("https://") },\n    doDai = if (pages <= 0) "Chưa rõ số trang" else "$pages trang",\n)\n',
          }],
          support: [{ path: 'SachDto.kt', code: SACH_DTO }, { path: 'Sach.kt', code: PKG + 'data class Sach(val id: Int, val ten: String, val tacGia: String, val anhBia: String?, val doDai: String)\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  @Test fun \`dữ liệu đầy đủ\`() {
    assertEquals(
      Sach(1, "Kotlin in Action", "Jemerov", "https://img/1.png", "360 trang"),
      SachDto(1, " Kotlin in Action ", "Jemerov", "https://img/1.png", 360).toSach(),
    )
  }
  @Test fun \`thiếu tác giả và số trang\`() {
    val s = SachDto(2, "Sách lạ", author = "  ", pages = 0).toSach()
    assertEquals("Không rõ tác giả", s.tacGia)
    assertEquals("Chưa rõ số trang", s.doDai)
  }
  @Test fun \`ảnh http không an toàn bị bỏ\`() {
    assertEquals(null, SachDto(3, "X", coverUrl = "http://img/3.png").toSach().anhBia)
    assertEquals(null, SachDto(4, "Y").toSach().anhBia)
  }
}
`,
          hints: [
            'Hàm mở rộng trả về `Sach(…)` với các tham số đặt tên cho dễ đọc.',
            '`author?.takeIf { it.isNotBlank() } ?: "Không rõ tác giả"`; `takeIf` trả null khi điều kiện sai.',
            '`coverUrl?.takeIf { it.startsWith("https://") }` và `if (pages <= 0) "Chưa rõ số trang" else "$pages trang"`.',
          ],
        },
      ],
      quiz: [
        { q: 'JSON có trường mà data class không khai báo, mặc định kotlinx.serialization sẽ...', options: ['Ném lỗi, trừ khi cấu hình ignoreUnknownKeys = true', 'Bỏ qua', 'Tự thêm thuộc tính', 'Trả null'], answer: 0, explain: 'API thật hay thêm trường mới, nên luôn bật ignoreUnknownKeys.' },
        { q: '`@Path("id")` khác `@Query("id")` thế nào?', options: ['Path thay vào {id} trong đường dẫn; Query thêm ?id=… vào cuối', 'Giống nhau', 'Path dùng cho POST', 'Query bắt buộc'], answer: 0, explain: 'books/{id} → books/7; books?id=7.' },
        { q: 'Vì sao tách DTO khỏi model của app?', options: ['Server đổi định dạng thì chỉ sửa DTO và hàm ánh xạ', 'Retrofit bắt buộc', 'Để JSON nhỏ hơn', 'Để chạy offline'], answer: 0, explain: 'Giao diện và logic không phụ thuộc hình dạng JSON.' },
      ],
    },

    // ---------------------------------------------------------------- 14.2
    {
      id: 'c14-l02',
      title: 'Xử lý lỗi mạng và trạng thái Loading / Success / Error',
      minutes: 40,
      prereq: ['c14-l01'],
      concepts: ['error-handling', 'http-exception', 'io-exception', 'result-type', 'loading-state'],
      goals: [
        'Phân loại lỗi: mất mạng (IOException), lỗi HTTP (HttpException), dữ liệu sai (SerializationException)',
        'Gói mọi lần gọi mạng thành kết quả sealed, không để exception lọt ra giao diện',
        'Hiện Loading, dữ liệu hoặc thông báo lỗi kèm nút Thử lại',
      ],
      sections: [
        {
          type: 'text',
          md: 'Gọi mạng **luôn** có thể hỏng. Ba loại lỗi bạn cần phân biệt để báo đúng cho người dùng:\n- `IOException` (gồm `UnknownHostException`, `SocketTimeoutException`): không kết nối được, mất mạng, quá thời gian. Thông báo: "Kiểm tra kết nối mạng".\n- `retrofit2.HttpException`: server trả mã lỗi (`404`, `500`…). Đọc mã bằng `e.code()`.\n- `kotlinx.serialization.SerializationException`: JSON không đúng định dạng mong đợi, thường do server đổi API.\n\nĐừng `catch (e: Exception)` rồi nuốt mất. Cũng đừng bắt chung khiến `CancellationException` (coroutine bị hủy) bị coi là lỗi: luôn ném lại nó.',
        },
        {
          type: 'example',
          code: 'sealed interface KetQua<out T> {\n    data class ThanhCong<T>(val duLieu: T) : KetQua<T>\n    data class Loi(val thongBao: String) : KetQua<Nothing>\n}\n\nsuspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T> = try {\n    KetQua.ThanhCong(goi())\n} catch (e: CancellationException) {\n    throw e                                   // không biến việc hủy thành lỗi\n} catch (e: IOException) {\n    KetQua.Loi("Không có kết nối mạng")\n} catch (e: HttpException) {\n    KetQua.Loi("Máy chủ báo lỗi ${e.code()}")\n}\n\n// UiState cho màn hình\nsealed interface DanhSachUiState {\n    data object DangTai : DanhSachUiState\n    data class CoDuLieu(val ds: List<Sach>) : DanhSachUiState\n    data class Loi(val thongBao: String) : DanhSachUiState\n}',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: 'if (loading) return <ActivityIndicator />;\nif (error) return <ErrorView msg={error} onRetry={load} />;\nreturn <BookList books={data} />;',
          kt: 'when (val s = state) {\n    DanhSachUiState.DangTai -> CircularProgressIndicator()\n    is DanhSachUiState.Loi -> ManHinhLoi(s.thongBao, onThuLai = vm::taiLai)\n    is DanhSachUiState.CoDuLieu -> DanhSachSach(s.ds)\n}',
        },
      ],
      exercises: [
        {
          id: 'c14-l02-e1',
          kind: 'android',
          level: 3,
          title: 'Hàm goiAnToan phân loại lỗi',
          prompt: 'Viết `suspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T>` (`KetQua` cho sẵn):\n- thành công: `KetQua.ThanhCong(giá trị)`\n- `CancellationException`: **ném lại**\n- `IOException`: `KetQua.Loi("Không có kết nối mạng")`\n- `HttpException` mã 404: `KetQua.Loi("Không tìm thấy dữ liệu")`; mã 500 trở lên: `KetQua.Loi("Máy chủ đang lỗi, thử lại sau")`; mã khác: `KetQua.Loi("Lỗi HTTP <mã>")`\n- `SerializationException`: `KetQua.Loi("Dữ liệu trả về không đúng định dạng")`.\n\nTest gọi API thật qua MockWebServer với từng tình huống. `taoSachApi` và `SachApi` cho sẵn.',
          files: [{
            path: 'GoiAnToan.kt',
            starter: PKG + 'import kotlinx.coroutines.CancellationException\nimport kotlinx.serialization.SerializationException\nimport retrofit2.HttpException\nimport java.io.IOException\n\nsuspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T> {\n    return KetQua.ThanhCong(goi())\n}\n',
            solution: PKG + 'import kotlinx.coroutines.CancellationException\nimport kotlinx.serialization.SerializationException\nimport retrofit2.HttpException\nimport java.io.IOException\n\nsuspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T> = try {\n    KetQua.ThanhCong(goi())\n} catch (e: CancellationException) {\n    throw e\n} catch (e: IOException) {\n    KetQua.Loi("Không có kết nối mạng")\n} catch (e: HttpException) {\n    KetQua.Loi(\n        when {\n            e.code() == 404 -> "Không tìm thấy dữ liệu"\n            e.code() >= 500 -> "Máy chủ đang lỗi, thử lại sau"\n            else -> "Lỗi HTTP ${e.code()}"\n        }\n    )\n} catch (e: SerializationException) {\n    KetQua.Loi("Dữ liệu trả về không đúng định dạng")\n}\n',
          }],
          support: [
            { path: 'KetQua.kt', code: PKG + 'sealed interface KetQua<out T> {\n    data class ThanhCong<T>(val duLieu: T) : KetQua<T>\n    data class Loi(val thongBao: String) : KetQua<Nothing>\n}\n' },
            { path: 'SachDto.kt', code: SACH_DTO },
            { path: 'SachApi.kt', code: PKG + 'import kotlinx.serialization.json.Json\nimport okhttp3.MediaType.Companion.toMediaType\nimport retrofit2.Retrofit\nimport retrofit2.converter.kotlinx.serialization.asConverterFactory\nimport retrofit2.http.GET\nimport retrofit2.http.Path\n\ninterface SachApi {\n    @GET("books/{id}") suspend fun chiTiet(@Path("id") id: Int): SachDto\n}\n\nfun taoSachApi(baseUrl: String): SachApi = Retrofit.Builder().baseUrl(baseUrl)\n    .addConverterFactory(Json { ignoreUnknownKeys = true }.asConverterFactory("application/json".toMediaType()))\n    .build().create(SachApi::class.java)\n' },
          ],
          testCode: PKG + NET_IMPORTS + `import kotlinx.coroutines.CancellationException

class BaiTest {
` + SERVER_SETUP + `
  private fun api() = taoSachApi(server.url("/").toString())

  @Test fun \`thành công\`() = runTest {
    traVe("""{"id":1,"title":"Room"}""")
    assertEquals(KetQua.ThanhCong(SachDto(1, "Room")), goiAnToan { api().chiTiet(1) })
  }

  @Test fun \`404 và 503\`() = runTest {
    traVe("", 404)
    assertEquals(KetQua.Loi("Không tìm thấy dữ liệu"), goiAnToan { api().chiTiet(1) })
    traVe("", 503)
    assertEquals(KetQua.Loi("Máy chủ đang lỗi, thử lại sau"), goiAnToan { api().chiTiet(1) })
    traVe("", 401)
    assertEquals(KetQua.Loi("Lỗi HTTP 401"), goiAnToan { api().chiTiet(1) })
  }

  @Test fun \`JSON sai định dạng\`() = runTest {
    traVe("""{"id":"không phải số"}""")
    assertEquals(KetQua.Loi("Dữ liệu trả về không đúng định dạng"), goiAnToan { api().chiTiet(1) })
  }

  @Test fun \`mất kết nối\`() = runTest {
    val a = api()
    server.shutdown()
    assertEquals(KetQua.Loi("Không có kết nối mạng"), goiAnToan { a.chiTiet(1) })
  }

  @Test fun \`bị hủy thì ném lại, không biến thành lỗi\`() = runTest {
    try {
      goiAnToan<Int> { throw CancellationException("hủy") }
      fail("Phải ném lại CancellationException")
    } catch (e: CancellationException) { }
  }
}
`,
          hints: [
            'Viết dạng biểu thức `= try { KetQua.ThanhCong(goi()) } catch (…) { … }`, mỗi loại lỗi một `catch`.',
            'Đặt `catch (e: CancellationException) { throw e }` **trước** các catch khác.',
            'Phân loại mã HTTP: `when { e.code() == 404 -> …; e.code() >= 500 -> …; else -> "Lỗi HTTP ${e.code()}" }`.',
          ],
        },
        {
          id: 'c14-l02-e2',
          kind: 'android',
          level: 3,
          title: 'ViewModel: Đang tải → Có dữ liệu / Lỗi → Thử lại',
          prompt: 'Viết `DanhSachSachViewModel(private val nguon: suspend () -> KetQua<List<String>>) : ViewModel()`:\n- `uiState: StateFlow<DanhSachUiState>` (sealed cho sẵn), ban đầu `DangTai`\n- khởi tạo xong là tự tải (trong `init`)\n- `taiLai()`: đặt `DangTai` rồi gọi `nguon()` trong `viewModelScope.launch`; `ThanhCong` → `CoDuLieu(ds)` (danh sách rỗng → `Rong`), `Loi` → `Loi(thongBao)`\n- đang tải mà gọi `taiLai()` lần nữa thì bỏ qua (tránh bấm Thử lại liên tục).',
          files: [{
            path: 'DanhSachSachViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.Job\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.launch\n\nclass DanhSachSachViewModel(private val nguon: suspend () -> KetQua<List<String>>) : ViewModel() {\n    private val _uiState = MutableStateFlow<DanhSachUiState>(DanhSachUiState.DangTai)\n    val uiState: StateFlow<DanhSachUiState> = _uiState.asStateFlow()\n\n    fun taiLai() {\n    }\n}\n',
            solution: PKG + 'import androidx.lifecycle.ViewModel\nimport androidx.lifecycle.viewModelScope\nimport kotlinx.coroutines.Job\nimport kotlinx.coroutines.flow.MutableStateFlow\nimport kotlinx.coroutines.flow.StateFlow\nimport kotlinx.coroutines.flow.asStateFlow\nimport kotlinx.coroutines.launch\n\nclass DanhSachSachViewModel(private val nguon: suspend () -> KetQua<List<String>>) : ViewModel() {\n    private val _uiState = MutableStateFlow<DanhSachUiState>(DanhSachUiState.DangTai)\n    val uiState: StateFlow<DanhSachUiState> = _uiState.asStateFlow()\n    private var dangChay: Job? = null\n\n    init { taiLai() }\n\n    fun taiLai() {\n        if (dangChay?.isActive == true) return\n        _uiState.value = DanhSachUiState.DangTai\n        dangChay = viewModelScope.launch {\n            _uiState.value = when (val kq = nguon()) {\n                is KetQua.ThanhCong -> if (kq.duLieu.isEmpty()) DanhSachUiState.Rong else DanhSachUiState.CoDuLieu(kq.duLieu)\n                is KetQua.Loi -> DanhSachUiState.Loi(kq.thongBao)\n            }\n        }\n    }\n}\n',
          }],
          support: [{ path: 'TrangThaiMang.kt', code: PKG + 'sealed interface KetQua<out T> {\n    data class ThanhCong<T>(val duLieu: T) : KetQua<T>\n    data class Loi(val thongBao: String) : KetQua<Nothing>\n}\n\nsealed interface DanhSachUiState {\n    data object DangTai : DanhSachUiState\n    data object Rong : DanhSachUiState\n    data class CoDuLieu(val ds: List<String>) : DanhSachUiState\n    data class Loi(val thongBao: String) : DanhSachUiState\n}\n' }],
          testCode: PKG + `import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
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

@OptIn(ExperimentalCoroutinesApi::class)
class BaiTest {
  @get:Rule val main = MainDispatcherRule()

  @Test fun \`tải thành công\`() {
    val vm = DanhSachSachViewModel { KetQua.ThanhCong(listOf("Room", "Flow")) }
    assertEquals(DanhSachUiState.CoDuLieu(listOf("Room", "Flow")), vm.uiState.value)
  }

  @Test fun \`danh sách rỗng\`() {
    assertEquals(DanhSachUiState.Rong, DanhSachSachViewModel { KetQua.ThanhCong(emptyList()) }.uiState.value)
  }

  @Test fun \`lỗi rồi thử lại thành công\`() {
    var lan = 0
    val vm = DanhSachSachViewModel { lan++; if (lan == 1) KetQua.Loi("Không có kết nối mạng") else KetQua.ThanhCong(listOf("A")) }
    assertEquals(DanhSachUiState.Loi("Không có kết nối mạng"), vm.uiState.value)
    vm.taiLai()
    assertEquals(DanhSachUiState.CoDuLieu(listOf("A")), vm.uiState.value)
  }

  @Test fun \`đang tải thì bấm thử lại không gọi thêm\`() {
    val cho = CompletableDeferred<KetQua<List<String>>>()
    var soLanGoi = 0
    val vm = DanhSachSachViewModel { soLanGoi++; cho.await() }
    assertEquals(DanhSachUiState.DangTai, vm.uiState.value)
    vm.taiLai(); vm.taiLai()
    assertEquals(1, soLanGoi)
    cho.complete(KetQua.ThanhCong(listOf("X")))
    assertEquals(DanhSachUiState.CoDuLieu(listOf("X")), vm.uiState.value)
  }
}
`,
          hints: [
            'Giữ `private var dangChay: Job? = null`; trong `taiLai()`: `if (dangChay?.isActive == true) return`.',
            '`dangChay = viewModelScope.launch { _uiState.value = when (val kq = nguon()) { … } }`.',
            'Đừng quên `init { taiLai() }` để mở màn hình là tải ngay.',
          ],
        },
      ],
      quiz: [
        { q: 'Máy đang ở chế độ máy bay, gọi Retrofit ném loại lỗi nào?', options: ['IOException (ví dụ UnknownHostException)', 'HttpException', 'SerializationException', 'NullPointerException'], answer: 0, explain: 'Không có phản hồi HTTP nào cả.' },
        { q: 'Vì sao phải ném lại CancellationException?', options: ['Để coroutine bị hủy dừng đúng, không bị coi là lỗi mạng', 'Vì Retrofit yêu cầu', 'Để retry', 'Không cần'], answer: 0, explain: 'Nuốt nó làm cơ chế hủy của coroutine hỏng.' },
        { q: 'Màn hình nên làm gì khi state là Loi?', options: ['Hiện thông báo dễ hiểu và nút Thử lại', 'Hiện stack trace', 'Đóng app', 'Không hiện gì'], answer: 0, explain: 'Người dùng cần biết chuyện gì xảy ra và có cách xử lý.' },
      ],
    },

    // ---------------------------------------------------------------- 14.3
    {
      id: 'c14-l03',
      title: 'OkHttp interceptor: log, token, thử lại',
      minutes: 35,
      prereq: ['c14-l02'],
      concepts: ['okhttp', 'interceptor', 'auth-header', 'retry'],
      goals: [
        'Hiểu interceptor nằm ở đâu trong một lần gọi mạng',
        'Tự gắn header Authorization cho mọi request',
        'Viết interceptor thử lại khi server tạm lỗi',
      ],
      sections: [
        {
          type: 'text',
          md: 'Retrofit gửi request qua **OkHttp**. OkHttp cho chèn **interceptor**: đoạn code chạy với *mọi* request, có thể sửa request trước khi gửi và xem/sửa response khi về. Giống `axios.interceptors.request.use(...)`.\n\n```kotlin\nclass TokenInterceptor(private val layToken: () -> String?) : Interceptor {\n    override fun intercept(chain: Interceptor.Chain): Response {\n        val token = layToken() ?: return chain.proceed(chain.request())\n        val moi = chain.request().newBuilder()\n            .header("Authorization", "Bearer $token")\n            .build()\n        return chain.proceed(moi)      // gửi đi và nhận response\n    }\n}\n\nval client = OkHttpClient.Builder()\n    .addInterceptor(TokenInterceptor { khoPhien.token })\n    .addInterceptor(HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BODY })\n    .build()\n\nRetrofit.Builder().client(client)...\n```\n- `HttpLoggingInterceptor` in request/response ra Logcat, rất tiện khi sửa lỗi. Chỉ bật mức BODY ở bản debug, vì log có thể chứa token, mật khẩu.\n- Gọi `chain.proceed(...)` nhiều lần được (để thử lại), nhưng phải `close()` response cũ trước.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: 'api.interceptors.request.use(cfg => {\n  if (token) cfg.headers.Authorization = `Bearer ${token}`;\n  return cfg;\n});',
          kt: 'OkHttpClient.Builder()\n    .addInterceptor(TokenInterceptor { token })\n    .build()',
        },
      ],
      exercises: [
        {
          id: 'c14-l03-e1',
          kind: 'android',
          level: 2,
          title: 'Gắn token cho mọi request',
          prompt: 'Viết `class TokenInterceptor(private val layToken: () -> String?) : Interceptor`:\n- token khác null và không rỗng: thêm header `Authorization: Bearer <token>`\n- token null/rỗng: gửi request nguyên vẹn\n- **không** ghi đè nếu request đã có sẵn header `Authorization` (ví dụ endpoint đăng nhập tự đặt).\n\nViết thêm `fun taoClient(layToken: () -> String?): OkHttpClient` gắn interceptor này.',
          files: [{
            path: 'TokenInterceptor.kt',
            starter: PKG + 'import okhttp3.Interceptor\nimport okhttp3.OkHttpClient\nimport okhttp3.Response\n\nclass TokenInterceptor(private val layToken: () -> String?) : Interceptor {\n    override fun intercept(chain: Interceptor.Chain): Response {\n        return chain.proceed(chain.request())\n    }\n}\n\nfun taoClient(layToken: () -> String?): OkHttpClient = OkHttpClient.Builder().build()\n',
            solution: PKG + 'import okhttp3.Interceptor\nimport okhttp3.OkHttpClient\nimport okhttp3.Response\n\nclass TokenInterceptor(private val layToken: () -> String?) : Interceptor {\n    override fun intercept(chain: Interceptor.Chain): Response {\n        val req = chain.request()\n        val token = layToken()\n        if (token.isNullOrBlank() || req.header("Authorization") != null) return chain.proceed(req)\n        return chain.proceed(req.newBuilder().header("Authorization", "Bearer $token").build())\n    }\n}\n\nfun taoClient(layToken: () -> String?): OkHttpClient =\n    OkHttpClient.Builder().addInterceptor(TokenInterceptor(layToken)).build()\n',
          }],
          testCode: PKG + NET_IMPORTS + `import okhttp3.Request

class BaiTest {
` + SERVER_SETUP + `
  private fun goi(client: okhttp3.OkHttpClient, req: Request = Request.Builder().url(server.url("/me")).build()) {
    traVe("{}")
    client.newCall(req).execute().close()
  }

  @Test fun \`có token thì gắn Bearer\`() {
    goi(taoClient { "abc123" })
    assertEquals("Bearer abc123", server.takeRequest().getHeader("Authorization"))
  }

  @Test fun \`không có token thì không gắn\`() {
    goi(taoClient { null })
    assertNull(server.takeRequest().getHeader("Authorization"))
    goi(taoClient { "" })
    assertNull(server.takeRequest().getHeader("Authorization"))
  }

  @Test fun \`không ghi đè header có sẵn\`() {
    val req = Request.Builder().url(server.url("/login")).header("Authorization", "Basic xyz").build()
    goi(taoClient { "abc123" }, req)
    assertEquals("Basic xyz", server.takeRequest().getHeader("Authorization"))
  }

  @Test fun \`token đọc mới mỗi lần gọi\`() {
    var token = "cu"
    val client = taoClient { token }
    goi(client)
    token = "moi"
    goi(client)
    assertEquals("Bearer cu", server.takeRequest().getHeader("Authorization"))
    assertEquals("Bearer moi", server.takeRequest().getHeader("Authorization"))
  }
}
`,
          hints: [
            'Lấy request: `val req = chain.request()`; kiểm `token.isNullOrBlank() || req.header("Authorization") != null` thì `return chain.proceed(req)`.',
            'Thêm header: `req.newBuilder().header("Authorization", "Bearer $token").build()`.',
            'Gọi `layToken()` bên trong `intercept` (mỗi request một lần) để token mới nhất luôn được dùng.',
          ],
        },
        {
          id: 'c14-l03-e2',
          kind: 'android',
          level: 3,
          title: 'Thử lại khi server tạm quá tải (503)',
          prompt: 'Viết `class ThuLaiInterceptor(private val soLanThuToiDa: Int) : Interceptor`: nếu response có mã **503** thì đóng response đó và gửi lại, tối đa `soLanThuToiDa` lần **thêm**. Hết lượt thì trả response cuối cùng (vẫn là 503). Các mã khác trả ngay, không thử lại.',
          files: [{
            path: 'ThuLaiInterceptor.kt',
            starter: PKG + 'import okhttp3.Interceptor\nimport okhttp3.Response\n\nclass ThuLaiInterceptor(private val soLanThuToiDa: Int) : Interceptor {\n    override fun intercept(chain: Interceptor.Chain): Response {\n        return chain.proceed(chain.request())\n    }\n}\n',
            solution: PKG + 'import okhttp3.Interceptor\nimport okhttp3.Response\n\nclass ThuLaiInterceptor(private val soLanThuToiDa: Int) : Interceptor {\n    override fun intercept(chain: Interceptor.Chain): Response {\n        var res = chain.proceed(chain.request())\n        var daThu = 0\n        while (res.code == 503 && daThu < soLanThuToiDa) {\n            res.close()\n            daThu++\n            res = chain.proceed(chain.request())\n        }\n        return res\n    }\n}\n',
          }],
          testCode: PKG + NET_IMPORTS + `import okhttp3.OkHttpClient
import okhttp3.Request

class BaiTest {
` + SERVER_SETUP + `
  private fun goi(soLan: Int): Int {
    val client = OkHttpClient.Builder().addInterceptor(ThuLaiInterceptor(soLan)).build()
    return client.newCall(Request.Builder().url(server.url("/data")).build()).execute().use { it.code }
  }

  @Test fun \`503 hai lần rồi 200 thì thành công\`() {
    traVe("", 503); traVe("", 503); traVe("ok", 200)
    assertEquals(200, goi(3))
    assertEquals(3, server.requestCount)
  }

  @Test fun \`hết lượt thì trả 503\`() {
    repeat(5) { traVe("", 503) }
    assertEquals(503, goi(2))
    assertEquals(3, server.requestCount)
  }

  @Test fun \`mã khác không thử lại\`() {
    traVe("", 404)
    assertEquals(404, goi(3))
    assertEquals(1, server.requestCount)
  }
}
`,
          hints: [
            'Gửi lần đầu: `var res = chain.proceed(chain.request())`, rồi lặp `while (res.code == 503 && daThu < soLanThuToiDa)`.',
            'Trong vòng lặp: `res.close()` trước khi gửi lại, nếu không OkHttp báo lỗi rò kết nối.',
            'Tổng số request = 1 + số lần thử lại; test "hết lượt" với `soLanThuToiDa = 2` mong đợi 3 request.',
          ],
        },
      ],
      quiz: [
        { q: 'Interceptor của OkHttp gần với khái niệm nào trong JS?', options: ['axios.interceptors', 'useEffect', 'Promise.all', 'fetch polyfill'], answer: 0, explain: 'Chạy với mọi request/response.' },
        { q: 'Vì sao chỉ bật HttpLoggingInterceptor mức BODY ở bản debug?', options: ['Log có thể lộ token, mật khẩu, dữ liệu người dùng', 'Làm app crash ở bản release', 'Vì Play Store cấm log', 'Không có lý do'], answer: 0, explain: 'Logcat của máy người dùng có thể bị app khác đọc trên máy cũ hoặc khi gỡ lỗi.' },
        { q: 'Trước khi gọi chain.proceed lần nữa để thử lại, cần làm gì?', options: ['Đóng response cũ bằng close()', 'Tạo OkHttpClient mới', 'Chờ 5 giây', 'Không cần gì'], answer: 0, explain: 'Response chưa đóng giữ kết nối, gây rò rỉ.' },
      ],
    },

    // ---------------------------------------------------------------- 14.4
    {
      id: 'c14-l04',
      title: 'Offline-first: Room là nguồn sự thật',
      minutes: 45,
      prereq: ['c14-l03'],
      concepts: ['offline-first', 'single-source-of-truth', 'cache', 'refresh'],
      goals: [
        'Hiểu mô hình offline-first: giao diện chỉ đọc từ database',
        'Viết Repository làm mới dữ liệu: gọi mạng rồi ghi vào Room',
        'Giữ dữ liệu cũ và báo lỗi khi mất mạng',
      ],
      sections: [
        {
          type: 'text',
          md: '**Offline-first** = giao diện **chỉ đọc từ database** (Room trả Flow). Mạng chỉ có nhiệm vụ **làm mới** database. Lợi ích:\n- Mở app khi mất mạng vẫn thấy dữ liệu lần trước.\n- Mở app có mạng: hiện ngay dữ liệu cũ (nhanh), dữ liệu mới về thì Room tự phát lại, giao diện tự cập nhật.\n- Chỉ có **một nguồn sự thật** (single source of truth), không bao giờ có cảnh màn này thấy dữ liệu mạng, màn kia thấy dữ liệu cũ.\n\n```kotlin\nclass SachRepository(private val api: SachApi, private val dao: SachDao) {\n    val dsSach: Flow<List<Sach>> = dao.theoDoi().map { ds -> ds.map { it.toSach() } }\n\n    suspend fun lamMoi(): KetQua<Unit> = goiAnToan {\n        val moi = api.tatCa()\n        dao.thayTatCa(moi.map { it.toEntity() })   // ghi vào Room → Flow tự phát\n    }\n}\n```\nNếu `lamMoi()` lỗi: database không đổi, giao diện vẫn hiện dữ liệu cũ, kèm một thông báo nhỏ (Snackbar) "Không làm mới được".',
        },
        {
          type: 'tip',
          md: '`@Upsert` (Room 2.5+) thêm mới hoặc cập nhật nếu đã có khóa chính. Muốn thay toàn bộ (xóa những thứ server đã bỏ), gom "xóa hết + thêm" vào một `@Transaction` để Flow chỉ phát **một** lần với dữ liệu mới, không phát danh sách rỗng ở giữa.',
        },
      ],
      exercises: [
        {
          id: 'c14-l04-e1',
          kind: 'android',
          level: 3,
          title: 'Repository offline-first: mạng làm mới, Room hiển thị',
          prompt: 'Cho sẵn: `SachApi` (`GET books` trả `List<SachDto>`), `SachEntity`, `SachDao` (có `theoDoi(): Flow<List<SachEntity>>` và `@Transaction suspend fun thayTatCa(ds)`), database `SachDb`, `KetQua` và `goiAnToan`.\n\nViết `class SachRepository(private val api: SachApi, private val dao: SachDao)`:\n- `val dsTen: Flow<List<String>>`: tên sách đọc **từ Room** (theo thứ tự DAO trả về)\n- `suspend fun lamMoi(): KetQua<Int>`: gọi `api.tatCa()`, ánh xạ `SachDto` → `SachEntity(id, ten = title.trim())`, ghi bằng `dao.thayTatCa(...)`, trả `KetQua.ThanhCong(số sách)`. Lỗi mạng thì trả `KetQua.Loi` và **không** đụng tới Room (dùng `goiAnToan`).',
          files: [{
            path: 'SachRepository.kt',
            starter: PKG + 'import kotlinx.coroutines.flow.Flow\nimport kotlinx.coroutines.flow.map\n\nclass SachRepository(private val api: SachApi, private val dao: SachDao) {\n    val dsTen: Flow<List<String>> = TODO()\n\n    suspend fun lamMoi(): KetQua<Int> = TODO()\n}\n',
            solution: PKG + 'import kotlinx.coroutines.flow.Flow\nimport kotlinx.coroutines.flow.map\n\nclass SachRepository(private val api: SachApi, private val dao: SachDao) {\n    val dsTen: Flow<List<String>> = dao.theoDoi().map { ds -> ds.map { it.ten } }\n\n    suspend fun lamMoi(): KetQua<Int> = goiAnToan {\n        val moi = api.tatCa().map { SachEntity(it.id, it.title.trim()) }\n        dao.thayTatCa(moi)\n        moi.size\n    }\n}\n',
          }],
          support: [
            { path: 'SachDto.kt', code: SACH_DTO },
            { path: 'SachMang.kt', code: PKG + 'import kotlinx.coroutines.CancellationException\nimport kotlinx.serialization.json.Json\nimport okhttp3.MediaType.Companion.toMediaType\nimport retrofit2.HttpException\nimport retrofit2.Retrofit\nimport retrofit2.converter.kotlinx.serialization.asConverterFactory\nimport retrofit2.http.GET\nimport java.io.IOException\n\ninterface SachApi { @GET("books") suspend fun tatCa(): List<SachDto> }\n\nfun taoSachApi(baseUrl: String): SachApi = Retrofit.Builder().baseUrl(baseUrl)\n    .addConverterFactory(Json { ignoreUnknownKeys = true }.asConverterFactory("application/json".toMediaType()))\n    .build().create(SachApi::class.java)\n\nsealed interface KetQua<out T> {\n    data class ThanhCong<T>(val duLieu: T) : KetQua<T>\n    data class Loi(val thongBao: String) : KetQua<Nothing>\n}\n\nsuspend fun <T> goiAnToan(goi: suspend () -> T): KetQua<T> = try {\n    KetQua.ThanhCong(goi())\n} catch (e: CancellationException) { throw e\n} catch (e: IOException) { KetQua.Loi("Không có kết nối mạng")\n} catch (e: HttpException) { KetQua.Loi("Lỗi HTTP ${e.code()}") }\n' },
            { path: 'SachDb.kt', code: PKG + 'import androidx.room.Dao\nimport androidx.room.Database\nimport androidx.room.Entity\nimport androidx.room.Insert\nimport androidx.room.PrimaryKey\nimport androidx.room.Query\nimport androidx.room.RoomDatabase\nimport androidx.room.Transaction\nimport kotlinx.coroutines.flow.Flow\n\n@Entity(tableName = "sach")\ndata class SachEntity(@PrimaryKey val id: Int, val ten: String)\n\n@Dao\ninterface SachDao {\n    @Query("SELECT * FROM sach ORDER BY id") fun theoDoi(): Flow<List<SachEntity>>\n    @Query("DELETE FROM sach") suspend fun xoaHet()\n    @Insert suspend fun them(ds: List<SachEntity>)\n    @Transaction suspend fun thayTatCa(ds: List<SachEntity>) { xoaHet(); them(ds) }\n}\n\n@Database(entities = [SachEntity::class], version = 1, exportSchema = false)\nabstract class SachDb : RoomDatabase() { abstract fun sachDao(): SachDao }\n' },
          ],
          testCode: PKG + `import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.flow.first
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
` + NET_IMPORTS + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
` + SERVER_SETUP + `
  private lateinit var db: SachDb
  @Before fun moDb() { db = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), SachDb::class.java).allowMainThreadQueries().build() }
  @After fun dongDb() = db.close()
  private fun repo() = SachRepository(taoSachApi(server.url("/").toString()), db.sachDao())

  @Test fun \`làm mới thì ghi vào Room và Flow có dữ liệu\`() = runTest {
    traVe("""[{"id":2,"title":" Flow "},{"id":1,"title":"Room"}]""")
    val r = repo()
    assertEquals(KetQua.ThanhCong(2), r.lamMoi())
    assertEquals(listOf("Room", "Flow"), r.dsTen.first())
  }

  @Test fun \`mất mạng thì giữ dữ liệu cũ\`() = runTest {
    traVe("""[{"id":1,"title":"Room"}]""")
    val r = repo()
    r.lamMoi()
    server.enqueue(MockResponse().setResponseCode(500))
    assertTrue(r.lamMoi() is KetQua.Loi)
    assertEquals(listOf("Room"), r.dsTen.first())
  }

  @Test fun \`server bỏ một cuốn thì Room cũng bỏ\`() = runTest {
    traVe("""[{"id":1,"title":"A"},{"id":2,"title":"B"}]""")
    traVe("""[{"id":2,"title":"B"}]""")
    val r = repo()
    r.lamMoi(); r.lamMoi()
    assertEquals(listOf("B"), r.dsTen.first())
  }
}
`,
          hints: [
            '`val dsTen = dao.theoDoi().map { ds -> ds.map { it.ten } }`: giao diện chỉ đọc từ Room.',
            'Bọc phần gọi mạng + ghi Room trong `goiAnToan { … }`: lỗi xảy ra trước khi ghi thì Room không đổi.',
            'Trong khối: `val moi = api.tatCa().map { SachEntity(it.id, it.title.trim()) }; dao.thayTatCa(moi); moi.size`.',
          ],
        },
        {
          id: 'c14-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Khi nào cần làm mới?',
          prompt: 'Không phải lần mở màn hình nào cũng nên gọi mạng. Viết hàm thuần `canLamMoi(lanCuoiMs: Long?, bayGioMs: Long, coMang: Boolean, nguoiDungKeoXuong: Boolean): Boolean`:\n- không có mạng: luôn `false`\n- người dùng kéo xuống để làm mới (pull-to-refresh): `true`\n- chưa từng làm mới (`lanCuoiMs == null`): `true`\n- ngược lại: `true` khi đã quá **15 phút** kể từ lần cuối.',
          files: [{
            path: 'ChinhSachLamMoi.kt',
            starter: PKG + 'const val MUOI_LAM_PHUT_MS = 15 * 60 * 1000L\n\nfun canLamMoi(lanCuoiMs: Long?, bayGioMs: Long, coMang: Boolean, nguoiDungKeoXuong: Boolean): Boolean {\n    TODO()\n}\n',
            solution: PKG + 'const val MUOI_LAM_PHUT_MS = 15 * 60 * 1000L\n\nfun canLamMoi(lanCuoiMs: Long?, bayGioMs: Long, coMang: Boolean, nguoiDungKeoXuong: Boolean): Boolean = when {\n    !coMang -> false\n    nguoiDungKeoXuong -> true\n    lanCuoiMs == null -> true\n    else -> bayGioMs - lanCuoiMs > MUOI_LAM_PHUT_MS\n}\n',
          }],
          testCode: PKG + `import org.junit.Assert.*
import org.junit.Test

class BaiTest {
  private val phut = 60_000L
  @Test fun \`không mạng thì không làm mới\`() = assertFalse(canLamMoi(null, 0, coMang = false, nguoiDungKeoXuong = true))
  @Test fun \`kéo xuống thì làm mới ngay\`() = assertTrue(canLamMoi(1000, 2000, coMang = true, nguoiDungKeoXuong = true))
  @Test fun \`lần đầu thì làm mới\`() = assertTrue(canLamMoi(null, 0, coMang = true, nguoiDungKeoXuong = false))
  @Test fun \`dưới 15 phút thì chưa, quá 15 phút thì có\`() {
    assertFalse(canLamMoi(0, 10 * phut, coMang = true, nguoiDungKeoXuong = false))
    assertFalse(canLamMoi(0, 15 * phut, coMang = true, nguoiDungKeoXuong = false))
    assertTrue(canLamMoi(0, 16 * phut, coMang = true, nguoiDungKeoXuong = false))
  }
}
`,
          hints: [
            'Dùng `when { … }` theo đúng thứ tự ưu tiên của đề.',
            'Nhánh cuối: `bayGioMs - lanCuoiMs > MUOI_LAM_PHUT_MS` (sau khi đã loại trường hợp null thì Kotlin tự hiểu lanCuoiMs khác null).',
            'Đúng 15 phút thì chưa làm mới (dùng dấu `>`, không phải `>=`).',
          ],
        },
      ],
      quiz: [
        { q: 'Trong offline-first, giao diện đọc dữ liệu từ đâu?', options: ['Chỉ từ database (Room Flow)', 'Chỉ từ mạng', 'Mạng trước, lỗi thì database', 'Từ SharedPreferences'], answer: 0, explain: 'Mạng chỉ làm mới database.' },
        { q: 'Vì sao gom "xóa hết + thêm" vào @Transaction?', options: ['Flow chỉ phát một lần với dữ liệu mới, không thoáng hiện danh sách rỗng', 'Để chạy nhanh hơn', 'Room bắt buộc', 'Để không cần mạng'], answer: 0, explain: 'Giao dịch hoàn tất mới thông báo thay đổi.' },
        { q: 'Làm mới thất bại vì mất mạng, màn hình nên hiện gì?', options: ['Dữ liệu cũ kèm thông báo nhỏ "không làm mới được"', 'Màn hình trắng', 'Xóa dữ liệu cũ', 'Đóng app'], answer: 0, explain: 'Người dùng vẫn dùng được app.' },
      ],
    },
  ],
};
