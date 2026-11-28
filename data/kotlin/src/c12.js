/* Xưởng Kotlin · Chương 12: Điều hướng với Navigation Compose (route an toàn kiểu bằng @Serializable).
   Test dùng TestNavHostController + Compose UI test trên Robolectric. Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const TEST_HEAD = PKG + `import androidx.compose.ui.test.*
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
`;
const NAV_SETUP = `  private lateinit var nav: TestNavHostController
  private fun taoNav() = TestNavHostController(ApplicationProvider.getApplicationContext()).also {
    it.navigatorProvider.addNavigator(ComposeNavigator())
    nav = it
  }
`;

module.exports = {
  id: 'c12',
  part: 'android',
  no: 12,
  title: 'Điều hướng',
  summary: 'Chuyển màn hình bằng Navigation Compose: route an toàn kiểu với @Serializable, truyền tham số, quản lý back stack (popUpTo, launchSingleTop) và thanh điều hướng dưới với nhiều tab.',
  lessons: [
    // ---------------------------------------------------------------- 12.1
    {
      id: 'c12-l01',
      title: 'Navigation Compose: route và tham số',
      minutes: 40,
      prereq: ['c11-l04'],
      concepts: ['navigation-compose', 'type-safe-route', 'nav-host', 'to-route'],
      goals: [
        'Khai báo các màn hình bằng route @Serializable (object và data class)',
        'Dựng NavHost, chuyển màn hình bằng navController.navigate(...)',
        'Đọc tham số bằng toRoute() trong composable và trong ViewModel',
      ],
      sections: [
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: 'const Stack = createNativeStackNavigator<{\n  Home: undefined;\n  Detail: { id: number };\n}>();\n\n<Stack.Navigator initialRouteName="Home">\n  <Stack.Screen name="Home" component={Home} />\n  <Stack.Screen name="Detail" component={Detail} />\n</Stack.Navigator>\n\nnavigation.navigate("Detail", { id: 7 });',
          kt: '@Serializable object TrangChu\n@Serializable data class ChiTiet(val id: Int)\n\nNavHost(navController, startDestination = TrangChu) {\n    composable<TrangChu> { ManHinhChinh(onMo = { navController.navigate(ChiTiet(it)) }) }\n    composable<ChiTiet> { entry ->\n        val r = entry.toRoute<ChiTiet>()\n        ManHinhChiTiet(r.id)\n    }\n}',
        },
        {
          type: 'text',
          md: '**Các mảnh ghép:**\n- **Route**: mỗi màn hình là một kiểu `@Serializable`. Không tham số thì dùng `object`, có tham số thì dùng `data class`. Trình biên dịch kiểm tra đúng kiểu, không còn chuỗi `"detail/{id}"` dễ gõ sai như cách cũ.\n- **NavController**: giữ back stack. Tạo bằng `val nav = rememberNavController()` ở composable gốc.\n- **NavHost**: bảng ánh xạ route → composable, với `startDestination` là màn hình đầu.\n- `nav.navigate(ChiTiet(7))` đẩy màn hình mới lên; `nav.popBackStack()` (hoặc nút Back của máy) quay lại.\n\nRoute cần plugin `kotlinx.serialization` (đã bật trong phòng lab; trong project của bạn thêm plugin `org.jetbrains.kotlin.plugin.serialization`).',
        },
        {
          type: 'tip',
          md: '**Đừng truyền NavController xuống các màn hình con.** Màn hình chỉ nhận lambda như `onMoBai: (Int) -> Unit`; NavHost mới gọi `navigate`. Như vậy màn hình test được mà không cần điều hướng, và đổi cách điều hướng không phải sửa màn hình (giống truyền callback thay vì `navigation` prop xuống sâu).',
        },
        {
          type: 'example',
          code: '// ViewModel đọc tham số bằng toRoute trên SavedStateHandle (chương 11)\nclass ChiTietViewModel(handle: SavedStateHandle) : ViewModel() {\n    private val route = handle.toRoute<ChiTiet>()\n    val baiId: Int = route.id\n}\n\n// Trong NavHost: viewModel() tự tạo ViewModel với SavedStateHandle chứa tham số của entry\ncomposable<ChiTiet> {\n    val vm: ChiTietViewModel = viewModel()\n    ManHinhChiTiet(vm)\n}',
        },
      ],
      exercises: [
        {
          id: 'c12-l01-e1',
          kind: 'android',
          level: 2,
          title: 'Danh sách bài → chi tiết bài',
          prompt: 'Có sẵn route `DanhSach` (object) và `ChiTietBai(val id: Int)`, cùng hai màn hình không state `ManHinhDanhSach(onMoBai: (Int) -> Unit)` và `ManHinhChiTietBai(id: Int)`.\n\nViết `AppHoc(nav: NavHostController)`: một `NavHost` bắt đầu ở `DanhSach`:\n- `composable<DanhSach>` hiện `ManHinhDanhSach`, bấm bài thì `nav.navigate(ChiTietBai(id))`\n- `composable<ChiTietBai>` đọc tham số bằng `toRoute<ChiTietBai>()` và hiện `ManHinhChiTietBai(id)`.',
          files: [{
            path: 'AppHoc.kt',
            starter: PKG + 'import androidx.compose.runtime.Composable\nimport androidx.navigation.NavHostController\nimport androidx.navigation.compose.NavHost\nimport androidx.navigation.compose.composable\nimport androidx.navigation.toRoute\n\n@Composable\nfun AppHoc(nav: NavHostController) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.runtime.Composable\nimport androidx.navigation.NavHostController\nimport androidx.navigation.compose.NavHost\nimport androidx.navigation.compose.composable\nimport androidx.navigation.toRoute\n\n@Composable\nfun AppHoc(nav: NavHostController) {\n    NavHost(navController = nav, startDestination = DanhSach) {\n        composable<DanhSach> {\n            ManHinhDanhSach(onMoBai = { id -> nav.navigate(ChiTietBai(id)) })\n        }\n        composable<ChiTietBai> { entry ->\n            val r = entry.toRoute<ChiTietBai>()\n            ManHinhChiTietBai(r.id)\n        }\n    }\n}\n',
          }],
          support: [{ path: 'ManHinhHoc.kt', code: PKG + 'import androidx.compose.foundation.clickable\nimport androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\nimport kotlinx.serialization.Serializable\n\n@Serializable object DanhSach\n@Serializable data class ChiTietBai(val id: Int)\n\nval TEN_BAI = mapOf(1 to "Activity", 2 to "Compose", 3 to "ViewModel")\n\n@Composable\nfun ManHinhDanhSach(onMoBai: (Int) -> Unit) {\n    Column {\n        Text("Danh sách bài")\n        TEN_BAI.forEach { (id, ten) -> Text(ten, Modifier.clickable { onMoBai(id) }.padding(12.dp)) }\n    }\n}\n\n@Composable\nfun ManHinhChiTietBai(id: Int) {\n    Text("Chi tiết: ${TEN_BAI[id] ?: "?"}")\n}\n' }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
` + NAV_SETUP + `
  @Test fun \`bắt đầu ở màn danh sách\`() {
    compose.setContent { AppHoc(taoNav()) }
    compose.onNodeWithText("Danh sách bài").assertIsDisplayed()
    assertTrue(nav.currentDestination?.hasRoute<DanhSach>() == true)
  }

  @Test fun \`bấm bài thì sang chi tiết đúng bài\`() {
    compose.setContent { AppHoc(taoNav()) }
    compose.onNodeWithText("Compose").performClick()
    compose.onNodeWithText("Chi tiết: Compose").assertIsDisplayed()
    assertEquals(2, nav.currentBackStackEntry?.toRoute<ChiTietBai>()?.id)
  }

  @Test fun \`quay lại thì về danh sách\`() {
    compose.setContent { AppHoc(taoNav()) }
    compose.onNodeWithText("ViewModel").performClick()
    compose.runOnIdle { nav.popBackStack() }
    compose.onNodeWithText("Danh sách bài").assertIsDisplayed()
  }
}
`,
          hints: [
            '`NavHost(navController = nav, startDestination = DanhSach) { … }`.',
            'Trong `composable<DanhSach> { … }` gọi `ManHinhDanhSach(onMoBai = { id -> nav.navigate(ChiTietBai(id)) })`.',
            '`composable<ChiTietBai> { entry -> val r = entry.toRoute<ChiTietBai>(); ManHinhChiTietBai(r.id) }`.',
          ],
        },
        {
          id: 'c12-l01-e2',
          kind: 'android',
          level: 2,
          title: 'ViewModel đọc tham số route',
          prompt: 'Viết `ChiTietBaiViewModel(handle: SavedStateHandle) : ViewModel()`:\n- đọc route bằng `handle.toRoute<ChiTietBai>()` (route cho sẵn)\n- `tieuDe: String` = `"Bài <id>: <tên>"` lấy tên từ `TEN_BAI` cho sẵn; id không có trong `TEN_BAI` thì `"Bài <id>: không tìm thấy"`.',
          files: [{
            path: 'ChiTietBaiViewModel.kt',
            starter: PKG + 'import androidx.lifecycle.SavedStateHandle\nimport androidx.lifecycle.ViewModel\nimport androidx.navigation.toRoute\n\nclass ChiTietBaiViewModel(handle: SavedStateHandle) : ViewModel() {\n    val tieuDe: String = TODO()\n}\n',
            solution: PKG + 'import androidx.lifecycle.SavedStateHandle\nimport androidx.lifecycle.ViewModel\nimport androidx.navigation.toRoute\n\nclass ChiTietBaiViewModel(handle: SavedStateHandle) : ViewModel() {\n    private val id = handle.toRoute<ChiTietBai>().id\n    val tieuDe: String = "Bài $id: " + (TEN_BAI[id] ?: "không tìm thấy")\n}\n',
          }],
          support: [{ path: 'RouteBai.kt', code: PKG + 'import kotlinx.serialization.Serializable\n\n@Serializable data class ChiTietBai(val id: Int)\n\nval TEN_BAI = mapOf(1 to "Activity", 2 to "Compose", 3 to "ViewModel")\n' }],
          testCode: PKG + `import androidx.lifecycle.SavedStateHandle
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Test fun \`đọc id từ route\`() {
    assertEquals("Bài 3: ViewModel", ChiTietBaiViewModel(SavedStateHandle(mapOf("id" to 3))).tieuDe)
  }
  @Test fun \`id không có trong kho\`() {
    assertEquals("Bài 42: không tìm thấy", ChiTietBaiViewModel(SavedStateHandle(mapOf("id" to 42))).tieuDe)
  }
}
`,
          hints: [
            '`handle.toRoute<ChiTietBai>()` tạo lại đối tượng route từ các tham số đã lưu (khóa trùng tên thuộc tính: `"id"`).',
            'Lấy tên: `TEN_BAI[id] ?: "không tìm thấy"`.',
            'Ghép: `"Bài $id: " + (TEN_BAI[id] ?: "không tìm thấy")`.',
          ],
        },
      ],
      quiz: [
        { q: 'Route có tham số khai báo thế nào?', options: ['@Serializable data class ChiTiet(val id: Int)', '@Serializable object ChiTiet', 'const val CHI_TIET = "chi_tiet"', 'class ChiTiet : Activity()'], answer: 0, explain: 'object cho route không tham số, data class cho route có tham số.' },
        { q: 'Vì sao không truyền NavController xuống màn hình con?', options: ['Màn hình chỉ cần lambda; dễ test và không phụ thuộc cách điều hướng', 'NavController không truyền được', 'Bị rò rỉ bộ nhớ ngay', 'Compose cấm'], answer: 0, explain: 'Giống truyền callback thay vì đối tượng navigation xuống sâu.' },
        { q: '`nav.popBackStack()` làm gì?', options: ['Bỏ màn hình trên cùng, quay về màn hình trước', 'Xóa toàn bộ lịch sử', 'Mở màn hình đầu', 'Thoát app'], answer: 0, explain: 'Giống navigation.goBack().' },
      ],
    },

    // ---------------------------------------------------------------- 12.2
    {
      id: 'c12-l02',
      title: 'Back stack: popUpTo, launchSingleTop và luồng đăng nhập',
      minutes: 35,
      prereq: ['c12-l01'],
      concepts: ['back-stack', 'pop-up-to', 'launch-single-top', 'auth-flow'],
      goals: [
        'Đọc và hình dung back stack sau mỗi lần navigate',
        'Bỏ màn hình đăng nhập khỏi back stack sau khi đăng nhập (popUpTo inclusive)',
        'Tránh mở trùng một màn hình hai lần (launchSingleTop)',
      ],
      sections: [
        {
          type: 'text',
          md: '**Back stack** là chồng màn hình: `navigate` đẩy lên, Back lấy ra. Hai lỗi kinh điển:\n1. Đăng nhập xong vào Trang chủ, bấm Back lại thấy màn Đăng nhập. Nguyên nhân: Đăng nhập vẫn nằm dưới Trang chủ trong back stack.\n2. Bấm nhanh hai lần vào một nút, màn hình Chi tiết bị mở **hai lần** chồng lên nhau.\n\nCả hai sửa bằng tùy chọn khi `navigate`:\n```kotlin\nnav.navigate(TrangChu) {\n    popUpTo<DangNhap> { inclusive = true }   // bỏ mọi thứ tới DangNhap, kể cả DangNhap\n}\n\nnav.navigate(CaiDat) {\n    launchSingleTop = true                    // CaiDat đang ở trên cùng thì không mở thêm\n}\n```',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: '// Đăng nhập xong: thay toàn bộ stack\nnavigation.reset({ index: 0, routes: [{ name: "Home" }] });\n\n// Không mở trùng\nnavigation.navigate("Settings"); // React Navigation tự không đẩy trùng',
          kt: 'nav.navigate(TrangChu) {\n    popUpTo(nav.graph.id) { inclusive = true }   // xóa sạch stack\n}\n\nnav.navigate(CaiDat) { launchSingleTop = true }',
        },
        {
          type: 'tip',
          md: 'Khi sửa lỗi điều hướng, in back stack ra để xem: `nav.currentBackStack.value.map { it.destination.route }`. Phần tử đầu là chính đồ thị (NavGraph), các phần tử sau là màn hình theo thứ tự từ dưới lên.',
        },
      ],
      exercises: [
        {
          id: 'c12-l02-e1',
          kind: 'android',
          level: 2,
          title: 'Đăng nhập xong không quay lại được màn đăng nhập',
          prompt: 'Có sẵn route `DangNhap`, `TrangChu`, `CaiDat` và các màn hình đơn giản. Viết:\n1. `fun NavController.vaoTrangChuSauDangNhap()`: điều hướng tới `TrangChu` và bỏ `DangNhap` khỏi back stack (`popUpTo<DangNhap> { inclusive = true }`).\n2. `fun NavController.moCaiDat()`: điều hướng tới `CaiDat` với `launchSingleTop = true`.\n3. `AppDangNhap(nav: NavHostController)`: NavHost bắt đầu ở `DangNhap`. Màn đăng nhập gọi `nav.vaoTrangChuSauDangNhap()`, Trang chủ có nút mở cài đặt gọi `nav.moCaiDat()`.',
          files: [{
            path: 'AppDangNhap.kt',
            starter: PKG + 'import androidx.compose.runtime.Composable\nimport androidx.navigation.NavController\nimport androidx.navigation.NavHostController\nimport androidx.navigation.compose.NavHost\nimport androidx.navigation.compose.composable\n\nfun NavController.vaoTrangChuSauDangNhap() {\n    TODO()\n}\n\nfun NavController.moCaiDat() {\n    TODO()\n}\n\n@Composable\nfun AppDangNhap(nav: NavHostController) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.runtime.Composable\nimport androidx.navigation.NavController\nimport androidx.navigation.NavHostController\nimport androidx.navigation.compose.NavHost\nimport androidx.navigation.compose.composable\n\nfun NavController.vaoTrangChuSauDangNhap() {\n    navigate(TrangChu) {\n        popUpTo<DangNhap> { inclusive = true }\n    }\n}\n\nfun NavController.moCaiDat() {\n    navigate(CaiDat) { launchSingleTop = true }\n}\n\n@Composable\nfun AppDangNhap(nav: NavHostController) {\n    NavHost(navController = nav, startDestination = DangNhap) {\n        composable<DangNhap> { ManHinhDangNhap(onDangNhap = { nav.vaoTrangChuSauDangNhap() }) }\n        composable<TrangChu> { ManHinhTrangChu(onMoCaiDat = { nav.moCaiDat() }) }\n        composable<CaiDat> { ManHinhCaiDat(onMoCaiDat = { nav.moCaiDat() }) }\n    }\n}\n',
          }],
          support: [{ path: 'ManHinhDangNhap.kt', code: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport kotlinx.serialization.Serializable\n\n@Serializable object DangNhap\n@Serializable object TrangChu\n@Serializable object CaiDat\n\n@Composable\nfun ManHinhDangNhap(onDangNhap: () -> Unit) {\n    Column { Text("Màn đăng nhập"); Button(onClick = onDangNhap) { Text("Đăng nhập") } }\n}\n\n@Composable\nfun ManHinhTrangChu(onMoCaiDat: () -> Unit) {\n    Column { Text("Màn trang chủ"); Button(onClick = onMoCaiDat) { Text("Mở cài đặt") } }\n}\n\n/** Màn cài đặt cũng có nút "Mở cài đặt" để thử bấm trùng. */\n@Composable\nfun ManHinhCaiDat(onMoCaiDat: () -> Unit) {\n    Column { Text("Màn cài đặt"); Button(onClick = onMoCaiDat) { Text("Mở cài đặt") } }\n}\n' }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
` + NAV_SETUP + `
  private fun soManHinh() = nav.currentBackStack.value.count { it.destination.route != null && it.destination !is androidx.navigation.NavGraph }

  @Test fun \`đăng nhập xong vào trang chủ\`() {
    compose.setContent { AppDangNhap(taoNav()) }
    compose.onNodeWithText("Đăng nhập").performClick()
    compose.onNodeWithText("Màn trang chủ").assertIsDisplayed()
  }

  @Test fun \`màn đăng nhập đã bị bỏ khỏi back stack\`() {
    compose.setContent { AppDangNhap(taoNav()) }
    compose.onNodeWithText("Đăng nhập").performClick()
    compose.waitForIdle()
    assertFalse(nav.currentBackStack.value.any { it.destination.hasRoute<DangNhap>() })
    assertEquals(1, soManHinh())
  }

  @Test fun \`bấm mở cài đặt nhiều lần chỉ có một màn cài đặt\`() {
    compose.setContent { AppDangNhap(taoNav()) }
    compose.onNodeWithText("Đăng nhập").performClick()
    compose.onNodeWithText("Mở cài đặt").performClick()
    compose.onNodeWithText("Mở cài đặt").performClick()
    compose.onNodeWithText("Mở cài đặt").performClick()
    compose.waitForIdle()
    assertEquals(1, nav.currentBackStack.value.count { it.destination.hasRoute<CaiDat>() })
    assertEquals(2, soManHinh())
  }
}
`,
          hints: [
            'Hàm mở rộng trên NavController: bên trong gọi thẳng `navigate(TrangChu) { popUpTo<DangNhap> { inclusive = true } }`.',
            '`navigate(CaiDat) { launchSingleTop = true }`.',
            'NavHost có 3 `composable<…>`; màn cài đặt cũng nhận `onMoCaiDat = { nav.moCaiDat() }`.',
          ],
        },
        {
          id: 'c12-l02-e2',
          kind: 'android',
          level: 3,
          title: 'Mô phỏng back stack bằng hàm thuần',
          prompt: 'Để chắc hiểu back stack, viết một mô phỏng nhỏ không dùng thư viện. `BackStack` cho sẵn dạng `class BackStack(val ds: List<String>)` (phần tử cuối là màn đang hiện). Viết các hàm mở rộng trả về **BackStack mới**:\n- `di(manHinh: String, singleTop: Boolean = false, popUpTo: String? = null, inclusive: Boolean = false)`:\n  1. nếu `popUpTo` khác null và có trong stack: bỏ các màn **phía trên** `popUpTo` (lấy lần xuất hiện cuối cùng); `inclusive = true` thì bỏ luôn chính nó\n  2. nếu `singleTop` và màn trên cùng (sau bước 1) đã là `manHinh` thì không thêm\n  3. ngược lại thêm `manHinh` vào cuối\n- `quayLai()`: bỏ màn trên cùng (stack chỉ còn 1 màn thì giữ nguyên).',
          files: [{
            path: 'MoPhongBackStack.kt',
            starter: PKG + 'fun BackStack.di(manHinh: String, singleTop: Boolean = false, popUpTo: String? = null, inclusive: Boolean = false): BackStack {\n    TODO()\n}\n\nfun BackStack.quayLai(): BackStack {\n    TODO()\n}\n',
            solution: PKG + 'fun BackStack.di(manHinh: String, singleTop: Boolean = false, popUpTo: String? = null, inclusive: Boolean = false): BackStack {\n    var moi = ds\n    if (popUpTo != null) {\n        val viTri = moi.lastIndexOf(popUpTo)\n        if (viTri >= 0) moi = moi.take(if (inclusive) viTri else viTri + 1)\n    }\n    if (singleTop && moi.lastOrNull() == manHinh) return BackStack(moi)\n    return BackStack(moi + manHinh)\n}\n\nfun BackStack.quayLai(): BackStack = if (ds.size <= 1) this else BackStack(ds.dropLast(1))\n',
          }],
          support: [{ path: 'BackStack.kt', code: PKG + 'data class BackStack(val ds: List<String>)\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  @Test fun \`đi bình thường và quay lại\`() {
    val s = BackStack(listOf("A")).di("B").di("C")
    assertEquals(listOf("A", "B", "C"), s.ds)
    assertEquals(listOf("A", "B"), s.quayLai().ds)
    assertEquals(listOf("A"), BackStack(listOf("A")).quayLai().ds)
  }

  @Test fun \`singleTop không thêm trùng màn trên cùng\`() {
    assertEquals(listOf("A", "B"), BackStack(listOf("A", "B")).di("B", singleTop = true).ds)
    assertEquals(listOf("A", "B", "A"), BackStack(listOf("A", "B")).di("A", singleTop = true).ds)
  }

  @Test fun \`popUpTo inclusive, luồng đăng nhập\`() {
    val s = BackStack(listOf("Splash", "DangNhap")).di("TrangChu", popUpTo = "DangNhap", inclusive = true)
    assertEquals(listOf("Splash", "TrangChu"), s.ds)
  }

  @Test fun \`popUpTo không inclusive, giữ lại đích\`() {
    val s = BackStack(listOf("TrangChu", "A", "B", "C")).di("D", popUpTo = "TrangChu")
    assertEquals(listOf("TrangChu", "D"), s.ds)
  }

  @Test fun \`popUpTo màn không có trong stack thì bỏ qua bước pop\`() {
    assertEquals(listOf("A", "B"), BackStack(listOf("A")).di("B", popUpTo = "X", inclusive = true).ds)
  }
}
`,
          hints: [
            'Tìm vị trí: `ds.lastIndexOf(popUpTo)`; giữ phần đầu bằng `take(viTri + 1)` (hoặc `take(viTri)` khi inclusive).',
            'Sau bước pop, kiểm `singleTop && moi.lastOrNull() == manHinh` để không thêm trùng.',
            '`quayLai()`: `if (ds.size <= 1) this else BackStack(ds.dropLast(1))`.',
          ],
        },
      ],
      quiz: [
        { q: 'Đăng nhập xong, bấm Back lại về màn đăng nhập. Sửa thế nào?', options: ['navigate(TrangChu) { popUpTo<DangNhap> { inclusive = true } }', 'navigate(TrangChu) { launchSingleTop = true }', 'Gọi finish()', 'Bắt sự kiện Back và chặn'], answer: 0, explain: 'Bỏ DangNhap khỏi stack thì Back không còn về đó.' },
        { q: '`launchSingleTop = true` ngăn điều gì?', options: ['Mở thêm một bản của màn đang ở trên cùng', 'Mở bất kỳ màn nào hai lần trong stack', 'Quay lại', 'Xoay màn hình'], answer: 0, explain: 'Chỉ xét màn trên cùng.' },
        { q: '`popUpTo<X> { inclusive = false }` sẽ...', options: ['Bỏ các màn phía trên X, giữ lại X', 'Bỏ cả X', 'Bỏ các màn phía dưới X', 'Không làm gì'], answer: 0, explain: 'inclusive quyết định có bỏ chính X hay không.' },
      ],
    },

    // ---------------------------------------------------------------- 12.3
    {
      id: 'c12-l03',
      title: 'Thanh điều hướng dưới (bottom navigation)',
      minutes: 40,
      prereq: ['c12-l02'],
      concepts: ['bottom-navigation', 'navigation-bar', 'save-restore-state', 'scaffold'],
      goals: [
        'Dựng Scaffold với NavigationBar nhiều tab',
        'Đánh dấu tab đang chọn theo back stack hiện tại',
        'Chuyển tab không làm phình back stack và giữ được state mỗi tab',
      ],
      sections: [
        {
          type: 'text',
          md: 'App có 3–5 mục chính (Hôm nay, Từ vựng, Hồ sơ) thường dùng **thanh điều hướng dưới**. Trong Compose:\n- `Scaffold(bottomBar = { NavigationBar { … } }) { padding -> NavHost(…, Modifier.padding(padding)) }`. Scaffold chừa chỗ cho thanh dưới; nhớ truyền `padding` vào nội dung.\n- Mỗi tab là một `NavigationBarItem(selected, onClick, icon, label)`.\n- Tab đang chọn lấy từ `nav.currentBackStackEntryAsState()`: kiểm tra `destination.hierarchy.any { it.hasRoute(tab.route::class) }`.\n\n**Cách chuyển tab chuẩn** (để Back từ tab bất kỳ về tab đầu rồi thoát, và mỗi tab nhớ vị trí cuộn):\n```kotlin\nnav.navigate(tab.route) {\n    popUpTo(nav.graph.findStartDestination().id) { saveState = true }\n    launchSingleTop = true\n    restoreState = true\n}\n```',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: 'const Tab = createBottomTabNavigator();\n<Tab.Navigator>\n  <Tab.Screen name="Today" component={Today} />\n  <Tab.Screen name="Vocab" component={Vocab} />\n</Tab.Navigator>',
          kt: 'Scaffold(bottomBar = {\n    NavigationBar {\n        CAC_TAB.forEach { tab ->\n            NavigationBarItem(\n                selected = dangChon == tab,\n                onClick = { nav.chuyenTab(tab) },\n                icon = { Icon(tab.icon, contentDescription = null) },\n                label = { Text(tab.nhan) },\n            )\n        }\n    }\n}) { padding -> NavHost(nav, HomNay, Modifier.padding(padding)) { … } }',
        },
      ],
      exercises: [
        {
          id: 'c12-l03-e1',
          kind: 'android',
          level: 3,
          title: 'Ba tab: Hôm nay, Từ vựng, Hồ sơ',
          prompt: 'Có sẵn 3 route (`HomNay`, `TuVung`, `HoSo`), danh sách `CAC_TAB` (nhãn, icon, route) và 3 màn hình đơn giản. Viết:\n1. `fun NavController.chuyenTab(route: Any)`: navigate theo cách chuẩn ở phần lý thuyết (popUpTo start với `saveState = true`, `launchSingleTop = true`, `restoreState = true`).\n2. `AppTab(nav: NavHostController)`: `Scaffold` có `NavigationBar` gồm các `NavigationBarItem` từ `CAC_TAB` (label là `Text(tab.nhan)`), tab được chọn theo back stack hiện tại; nội dung là `NavHost` bắt đầu ở `HomNay` với 3 `composable`.',
          files: [{
            path: 'AppTab.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Icon\nimport androidx.compose.material3.NavigationBar\nimport androidx.compose.material3.NavigationBarItem\nimport androidx.compose.material3.Scaffold\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.ui.Modifier\nimport androidx.navigation.NavController\nimport androidx.navigation.NavDestination.Companion.hasRoute\nimport androidx.navigation.NavDestination.Companion.hierarchy\nimport androidx.navigation.NavGraph.Companion.findStartDestination\nimport androidx.navigation.NavHostController\nimport androidx.navigation.compose.NavHost\nimport androidx.navigation.compose.composable\nimport androidx.navigation.compose.currentBackStackEntryAsState\n\nfun NavController.chuyenTab(route: Any) {\n    TODO()\n}\n\n@Composable\nfun AppTab(nav: NavHostController) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Icon\nimport androidx.compose.material3.NavigationBar\nimport androidx.compose.material3.NavigationBarItem\nimport androidx.compose.material3.Scaffold\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.ui.Modifier\nimport androidx.navigation.NavController\nimport androidx.navigation.NavDestination.Companion.hasRoute\nimport androidx.navigation.NavDestination.Companion.hierarchy\nimport androidx.navigation.NavGraph.Companion.findStartDestination\nimport androidx.navigation.NavHostController\nimport androidx.navigation.compose.NavHost\nimport androidx.navigation.compose.composable\nimport androidx.navigation.compose.currentBackStackEntryAsState\n\nfun NavController.chuyenTab(route: Any) {\n    navigate(route) {\n        popUpTo(graph.findStartDestination().id) { saveState = true }\n        launchSingleTop = true\n        restoreState = true\n    }\n}\n\n@Composable\nfun AppTab(nav: NavHostController) {\n    val entry by nav.currentBackStackEntryAsState()\n    Scaffold(bottomBar = {\n        NavigationBar {\n            CAC_TAB.forEach { tab ->\n                val chon = entry?.destination?.hierarchy?.any { it.hasRoute(tab.route::class) } == true\n                NavigationBarItem(\n                    selected = chon,\n                    onClick = { nav.chuyenTab(tab.route) },\n                    icon = { Icon(tab.icon, contentDescription = null) },\n                    label = { Text(tab.nhan) },\n                )\n            }\n        }\n    }) { padding ->\n        NavHost(nav, startDestination = HomNay, modifier = Modifier.padding(padding)) {\n            composable<HomNay> { ManHinhTab("Nội dung Hôm nay") }\n            composable<TuVung> { ManHinhTab("Nội dung Từ vựng") }\n            composable<HoSo> { ManHinhTab("Nội dung Hồ sơ") }\n        }\n    }\n}\n',
          }],
          support: [{ path: 'CacTab.kt', code: PKG + 'import androidx.compose.material.icons.Icons\nimport androidx.compose.material.icons.filled.Home\nimport androidx.compose.material.icons.filled.Person\nimport androidx.compose.material.icons.filled.Star\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.graphics.vector.ImageVector\nimport kotlinx.serialization.Serializable\n\n@Serializable object HomNay\n@Serializable object TuVung\n@Serializable object HoSo\n\ndata class Tab(val nhan: String, val icon: ImageVector, val route: Any)\n\nval CAC_TAB = listOf(\n    Tab("Hôm nay", Icons.Filled.Home, HomNay),\n    Tab("Từ vựng", Icons.Filled.Star, TuVung),\n    Tab("Hồ sơ", Icons.Filled.Person, HoSo),\n)\n\n@Composable\nfun ManHinhTab(noiDung: String) { Text(noiDung) }\n' }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
` + NAV_SETUP + `
  private fun soManHinh() = nav.currentBackStack.value.count { it.destination !is androidx.navigation.NavGraph }

  @Test fun \`mở app ở tab Hôm nay, tab đó được chọn\`() {
    compose.setContent { AppTab(taoNav()) }
    compose.onNodeWithText("Nội dung Hôm nay").assertIsDisplayed()
    compose.onNode(hasText("Hôm nay") and isSelectable()).assertIsSelected()
  }

  @Test fun \`bấm tab Từ vựng thì đổi nội dung và đổi tab chọn\`() {
    compose.setContent { AppTab(taoNav()) }
    compose.onNodeWithText("Từ vựng").performClick()
    compose.onNodeWithText("Nội dung Từ vựng").assertIsDisplayed()
    compose.onNode(hasText("Từ vựng") and isSelectable()).assertIsSelected()
    compose.onNode(hasText("Hôm nay") and isSelectable()).assertIsNotSelected()
  }

  @Test fun \`chuyển tab qua lại nhiều lần không làm phình back stack\`() {
    compose.setContent { AppTab(taoNav()) }
    repeat(3) {
      compose.onNodeWithText("Từ vựng").performClick()
      compose.onNodeWithText("Hồ sơ").performClick()
      compose.onNodeWithText("Hôm nay").performClick()
    }
    compose.onNodeWithText("Hồ sơ").performClick()
    compose.waitForIdle()
    assertTrue("back stack chỉ nên có tab đầu và tab hiện tại", soManHinh() <= 2)
    assertTrue(nav.currentDestination?.hasRoute<HoSo>() == true)
  }
}
`,
          hints: [
            '`chuyenTab`: `navigate(route) { popUpTo(graph.findStartDestination().id) { saveState = true }; launchSingleTop = true; restoreState = true }`.',
            'Tab đang chọn: `val entry by nav.currentBackStackEntryAsState()`, rồi `entry?.destination?.hierarchy?.any { it.hasRoute(tab.route::class) } == true`.',
            'Nhớ `Modifier.padding(padding)` cho NavHost bên trong Scaffold, và label là `{ Text(tab.nhan) }` để test tìm được tab.',
          ],
        },
        {
          id: 'c12-l03-e2',
          kind: 'task',
          level: 2,
          title: 'Thêm 2 tab vào app XinChao và chạy trên điện thoại',
          prompt: 'Áp dụng vào project thật của bạn: app XinChao có hai tab **Hôm nay** và **Ghi chú**, chuyển qua lại bằng thanh điều hướng dưới.',
          steps: [
            'Thêm thư viện vào project XinChao: trong `gradle/libs.versions.toml` thêm `navigationCompose = "2.10.2"` và dòng thư viện `androidx-navigation-compose = { module = "androidx.navigation:navigation-compose", version.ref = "navigationCompose" }`; trong `app/build.gradle.kts` thêm `implementation(libs.androidx.navigation.compose)`.',
            'Thêm plugin serialization: ở `[plugins]` của libs.versions.toml thêm `kotlin-serialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }`, khai báo `alias(libs.plugins.kotlin.serialization) apply false` ở build.gradle.kts gốc và `alias(libs.plugins.kotlin.serialization)` ở app/build.gradle.kts. Bấm **Sync Now**.',
            'Viết hai route `@Serializable object HomNay`, `@Serializable object GhiChu`, rồi chép khung `AppTab` của bài trước (đổi thành 2 tab) và gọi nó trong `setContent` của MainActivity với `rememberNavController()`.',
            'Chạy lên điện thoại, bấm qua lại hai tab, bấm Back ở tab Ghi chú: app phải về tab Hôm nay rồi mới thoát. Bấm **Kiểm tra trên điện thoại** khi app đang mở.',
          ],
          verify: { type: 'foreground', packagePrefix: 'com.example' },
          hints: [
            'Lỗi "Serializer for class ... is not found": quên bật plugin serialization ở app/build.gradle.kts.',
            'Nội dung bị thanh dưới che mất: quên truyền `Modifier.padding(padding)` của Scaffold vào NavHost.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao khi chuyển tab cần `popUpTo(startDestination) { saveState = true }`?', options: ['Back stack không phình to và mỗi tab giữ được state khi quay lại', 'Để tab mở nhanh hơn', 'Bắt buộc của NavigationBar', 'Để ẩn tab đầu'], answer: 0, explain: 'restoreState = true khôi phục lại state đã lưu.' },
        { q: 'Scaffold truyền `padding` vào lambda nội dung để làm gì?', options: ['Chừa chỗ cho thanh trên/dưới, nội dung không bị che', 'Đặt màu nền', 'Bắt buộc phải bỏ qua', 'Để cuộn được'], answer: 0, explain: 'Quên padding là lỗi rất hay gặp.' },
        { q: 'Tab đang chọn nên xác định từ đâu?', options: ['Back stack hiện tại (currentBackStackEntryAsState)', 'Một biến remember riêng', 'Biến toàn cục', 'Tên Activity'], answer: 0, explain: 'Một nguồn sự thật: Back của máy đổi tab thì thanh dưới tự đúng.' },
      ],
    },
  ],
};
