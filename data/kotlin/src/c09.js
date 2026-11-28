/* Xưởng Kotlin · Chương 9: Nền tảng Android.
   Phần 2 dùng hai loại bài tập:
   - kind 'android': sửa file trong gói vn.tramhoc.lab.bai, chấm bằng class BaiTest (JUnit, Robolectric chạy Android trên JVM).
     files: [{ path, starter, solution }], support: [{ path, code }] (file cho sẵn, chỉ đọc), testCode, preview (tùy chọn).
   - kind 'task': việc làm trong Android Studio hoặc trên điện thoại, có các bước (steps) và có thể kiểm bằng adb (verify).
   Trong template literal của JS: dấu ` trong tên test Kotlin viết là \`, còn ${...} của Kotlin viết là \${...}. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';

module.exports = {
  id: 'c09',
  part: 'android',
  no: 9,
  title: 'Nền tảng Android',
  summary: 'Cài đặt và chạy app đầu tiên lên điện thoại thật, hiểu Activity và vòng đời, Intent để mở màn hình và chia sẻ, Manifest và quyền lúc chạy, đọc Logcat để sửa crash. So sánh liên tục với React Native mà bạn đã biết.',
  lessons: [
    // ---------------------------------------------------------------- 9.1
    {
      id: 'c09-l01',
      title: 'Android Studio, project đầu tiên và chạy trên điện thoại qua USB',
      minutes: 45,
      prereq: ['c08-l04'],
      concepts: ['android-studio', 'gradle', 'project-structure', 'usb-debugging'],
      goals: [
        'Biết một project Android gồm những phần nào và mỗi phần giống gì bên React Native',
        'Tạo project Empty Activity trong Android Studio và chạy lên điện thoại thật qua USB',
        'Làm quen với ô chấm bài Android của Trạm học',
      ],
      sections: [
        {
          type: 'text',
          md: '**App Android "thuần" khác React Native ở đâu?**\n\nVới React Native, code của bạn là JavaScript chạy trong một bộ máy JS nằm bên trong app; giao diện được vẽ bằng các view native qua "cầu nối". Với Android thuần, code Kotlin được biên dịch thẳng thành bytecode chạy trên ART (máy ảo của Android). Không có lớp JS ở giữa, nên bạn gọi trực tiếp mọi API của hệ điều hành.\n\nKhi học Android bạn sẽ gặp 3 thứ cùng lúc:\n- **Ngôn ngữ**: Kotlin (bạn đã học ở Phần 1).\n- **Bộ thư viện Android**: Activity, Intent, quyền, thông báo… (chương này).\n- **Giao diện**: Jetpack Compose, viết UI bằng hàm Kotlin, rất giống React (chương 10).',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: '// package.json: khai báo thư viện\n"dependencies": {\n  "react-native": "0.76.0",\n  "@react-navigation/native": "^7.0.0"\n}\n\n// Chạy lên máy:\nnpx react-native run-android',
          kt: '// app/build.gradle.kts: khai báo thư viện\ndependencies {\n    implementation(libs.androidx.activity.compose)\n    implementation(libs.androidx.navigation.compose)\n}\n\n// Chạy lên máy: bấm Run ▶ trong Android Studio\n// (hoặc dòng lệnh: gradlew installDebug)',
        },
        {
          type: 'text',
          md: '**Cấu trúc project vừa tạo** (chế độ xem "Android" ở cột trái):\n- `app/src/main/AndroidManifest.xml`: "tờ khai" của app: tên app, icon, các màn hình (Activity), quyền cần dùng.\n- `app/src/main/kotlin/…/MainActivity.kt`: màn hình đầu tiên, nơi app bắt đầu chạy.\n- `app/src/main/res/`: tài nguyên (ảnh, chuỗi `strings.xml`, màu, icon). Code gọi tới chúng qua lớp `R`, ví dụ `R.string.app_name`.\n- `app/build.gradle.kts`: cấu hình module app: `applicationId` (mã định danh duy nhất trên Play Store), `minSdk` (Android thấp nhất chạy được), `targetSdk`, thư viện.\n- `gradle/libs.versions.toml`: "danh mục phiên bản", nơi ghi tập trung phiên bản mọi thư viện; trong `build.gradle.kts` gọi bằng `libs.tên`.\n- `app/src/test/`: unit test chạy trên máy tính (Trạm học chấm bài bằng loại test này); `app/src/androidTest/`: test chạy trên điện thoại.\n\n**Gradle** giống npm + Metro gộp lại: tải thư viện, biên dịch, đóng gói APK. Lần "Sync" đầu tiên tải rất nhiều nên chậm, các lần sau nhanh.',
        },
        {
          type: 'steps',
          title: 'Tạo project đầu tiên',
          items: [
            'Mở **Android Studio**. Lần đầu nó hỏi chỗ đặt SDK: chọn thư mục có sẵn `E:\\Android\\Sdk` (đừng để nó tải lại vào ổ C:). Nếu đã qua bước này, kiểm tra ở **File → Settings → Languages & Frameworks → Android SDK**.',
            '**New Project → Empty Activity → Next**. Name: `XinChao`. Package name để mặc định dạng `com.example.xinchao`. Save location: một thư mục trên ổ E:, ví dụ `E:\\Android\\projects\\XinChao`. Minimum SDK: **API 26**. Build configuration language: **Kotlin DSL**. Bấm **Finish**.',
            'Chờ thanh trạng thái dưới cùng báo xong "Gradle sync". Lần đầu có thể 3–10 phút vì phải tải thư viện.',
            'Mở `MainActivity.kt`, tìm dòng `Greeting("Android")` và đổi thành `Greeting("Trạm học")`.',
          ],
        },
        {
          type: 'steps',
          title: 'Bật gỡ lỗi USB trên điện thoại',
          items: [
            'Trên điện thoại: **Cài đặt → Thông tin điện thoại → Thông tin phần mềm**, bấm vào **Số hiệu bản tạo (Build number)** 7 lần cho tới khi thấy "Bạn đã là nhà phát triển". (Máy Samsung, Xiaomi, Oppo vị trí hơi khác: tìm "Build number" hoặc "Phiên bản MIUI".)',
            'Quay lại Cài đặt → **Tùy chọn nhà phát triển (Developer options)** → bật **Gỡ lỗi USB (USB debugging)**. Máy Xiaomi bật thêm **Cài đặt qua USB**.',
            'Cắm cáp USB vào máy tính (cáp phải truyền dữ liệu, không phải cáp chỉ sạc). Trên điện thoại hiện hộp thoại "Cho phép gỡ lỗi USB?" → tick **Luôn cho phép từ máy tính này** → **Cho phép**.',
            'Trong Android Studio, ô chọn thiết bị trên thanh công cụ sẽ hiện tên điện thoại. Chọn nó và bấm **Run ▶** (Shift+F10). App "XinChao" mở trên điện thoại với dòng "Hello Trạm học!".',
          ],
        },
        {
          type: 'tip',
          md: 'Không thấy điện thoại? Thử: đổi cáp hoặc cổng USB; kéo thanh thông báo trên điện thoại, chọn chế độ USB là **Truyền tệp (File transfer)**; rút ra cắm lại để hộp thoại cho phép hiện lại. Trang **Điện thoại** của Trạm học có nút kiểm tra máy đang cắm.',
        },
        {
          type: 'text',
          md: '**Ô chấm bài Android của Trạm học** hoạt động thế nào? Trạm học có sẵn một project Android (phòng lab). Khi bạn bấm **Chấm**, code của bạn được chép vào gói `vn.tramhoc.lab.bai` của project đó, rồi Gradle chạy các unit test của bài. Phần cần đến Android (Activity, Room, Compose…) chạy trên máy tính nhờ **Robolectric**, một thư viện giả lập Android trên JVM, nên không cần điện thoại. Lần chấm đầu sau khi mở máy mất khoảng 30–60 giây vì Gradle phải khởi động; các lần sau chỉ khoảng 7–15 giây.\n\nVì không có Android Studio tự thêm `import`, các bài sẽ cho sẵn import cần dùng ở code khởi đầu.',
        },
      ],
      exercises: [
        {
          id: 'c09-l01-e1',
          kind: 'task',
          level: 1,
          title: 'Chạy app XinChao trên điện thoại thật',
          prompt: 'Làm theo hai khung hướng dẫn ở trên: tạo project **XinChao**, đổi lời chào thành "Hello Trạm học!", bật gỡ lỗi USB và chạy app lên điện thoại. Khi app đang mở trên màn hình điện thoại, bấm **Kiểm tra trên điện thoại** để Trạm học xác nhận.',
          steps: [
            'Tạo project Empty Activity tên `XinChao` (package `com.example.xinchao`, minSdk 26).',
            'Đổi `Greeting("Android")` thành `Greeting("Trạm học")`.',
            'Bật gỡ lỗi USB, cắm cáp, cho phép máy tính.',
            'Bấm Run ▶, để app đang mở trên điện thoại rồi bấm Kiểm tra.',
          ],
          verify: { type: 'foreground', packagePrefix: 'com.example' },
          hints: [
            'Nếu Run báo "No target device found": mở trang Điện thoại của Trạm học xem máy có hiện không. Trạng thái "unauthorized" nghĩa là bạn chưa bấm Cho phép trên điện thoại.',
            'Gradle sync lỗi lần đầu thường do mạng chập chờn: bấm biểu tượng con voi "Sync Project with Gradle Files" để thử lại.',
            'Nếu bạn đặt package khác `com.example…`, Trạm học vẫn hiện tên gói đang mở; bấm "Tui làm xong rồi" để tự xác nhận.',
          ],
        },
        {
          id: 'c09-l01-e2',
          kind: 'android',
          level: 1,
          title: 'Làm quen ô chấm: lời chào theo giờ',
          prompt: 'Màn hình đầu tiên của app sẽ chào người dùng theo giờ. Viết hàm `loiChao(gio: Int): String`:\n- 5 giờ đến 10 giờ (gồm cả 10): `"Chào buổi sáng"`\n- 11 đến 13: `"Chào buổi trưa"`\n- 14 đến 17: `"Chào buổi chiều"`\n- các giờ còn lại (18–23 và 0–4): `"Chào buổi tối"`\n- giờ không hợp lệ (nhỏ hơn 0 hoặc lớn hơn 23): ném `IllegalArgumentException`.\n\nBài này chưa cần API Android, mục đích là để bạn thử bấm Chấm và đọc kết quả test.',
          files: [{
            path: 'LoiChao.kt',
            starter: PKG + 'fun loiChao(gio: Int): String {\n    // Viết code ở đây\n    return ""\n}\n',
            solution: PKG + 'fun loiChao(gio: Int): String {\n    require(gio in 0..23) { "Giờ không hợp lệ: $gio" }\n    return when (gio) {\n        in 5..10 -> "Chào buổi sáng"\n        in 11..13 -> "Chào buổi trưa"\n        in 14..17 -> "Chào buổi chiều"\n        else -> "Chào buổi tối"\n    }\n}\n',
          }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class BaiTest {
  @Test fun \`buổi sáng gồm 5 giờ và 10 giờ\`() {
    assertEquals("Chào buổi sáng", loiChao(5))
    assertEquals("Chào buổi sáng", loiChao(10))
  }
  @Test fun \`buổi trưa và buổi chiều\`() {
    assertEquals("Chào buổi trưa", loiChao(12))
    assertEquals("Chào buổi chiều", loiChao(14))
    assertEquals("Chào buổi chiều", loiChao(17))
  }
  @Test fun \`buổi tối gồm cả nửa đêm\`() {
    assertEquals("Chào buổi tối", loiChao(18))
    assertEquals("Chào buổi tối", loiChao(0))
    assertEquals("Chào buổi tối", loiChao(4))
  }
  @Test fun \`giờ không hợp lệ thì ném IllegalArgumentException\`() {
    assertThrows(IllegalArgumentException::class.java) { loiChao(24) }
    assertThrows(IllegalArgumentException::class.java) { loiChao(-1) }
  }
}
`,
          hints: [
            'Dùng `when (gio)` với các nhánh khoảng `in 5..10 ->`.',
            'Kiểm tra đầu vào bằng `require(gio in 0..23) { "…" }`: require ném IllegalArgumentException khi điều kiện sai.',
            'Nhánh `else` gom cả 18–23 và 0–4, vì các khoảng khác đã bắt trước đó.',
          ],
        },
      ],
      quiz: [
        { q: 'File nào khai báo các màn hình (Activity) và quyền của app?', options: ['AndroidManifest.xml', 'build.gradle.kts', 'libs.versions.toml', 'strings.xml'], answer: 0, explain: 'Manifest là "tờ khai" mà hệ điều hành đọc trước khi chạy app.' },
        { q: '`minSdk = 26` nghĩa là gì?', options: ['App cài được trên Android 8.0 (API 26) trở lên', 'App chỉ chạy trên Android 26', 'App dùng Kotlin bản 26', 'App nặng tối đa 26 MB'], answer: 0, explain: 'Máy chạy Android thấp hơn API 26 sẽ không cài được app.' },
        { q: 'Trong React Native bạn khai báo thư viện ở package.json. Ở Android thuần, chỗ tương ứng là?', options: ['dependencies { } trong app/build.gradle.kts (phiên bản ghi ở libs.versions.toml)', 'AndroidManifest.xml', 'MainActivity.kt', 'res/values'], answer: 0, explain: 'Gradle đọc dependencies rồi tải thư viện từ Maven (giống npm registry).' },
        { q: 'Điện thoại cắm vào nhưng adb báo trạng thái "unauthorized". Cần làm gì?', options: ['Bấm "Cho phép" ở hộp thoại gỡ lỗi USB trên điện thoại', 'Cài lại Android Studio', 'Đổi minSdk', 'Xóa thư mục build'], answer: 0, explain: 'Máy chưa tin máy tính này; rút ra cắm lại nếu hộp thoại không hiện.' },
      ],
    },

    // ---------------------------------------------------------------- 9.2
    {
      id: 'c09-l02',
      title: 'Activity và vòng đời',
      minutes: 35,
      prereq: ['c09-l01'],
      concepts: ['activity', 'lifecycle', 'configuration-change', 'lifecycle-observer'],
      goals: [
        'Biết Activity là gì và các trạng thái trong vòng đời của nó',
        'Biết hàm nào được gọi khi mở app, chuyển app khác, quay lại, xoay màn hình',
        'Viết một lớp tự bật/tắt theo vòng đời bằng DefaultLifecycleObserver',
      ],
      sections: [
        {
          type: 'text',
          md: '**Activity** là một "điểm vào" có giao diện: hệ điều hành tạo nó, đưa lên màn hình, rồi hủy nó khi không cần. App hiện đại thường chỉ có **một** Activity (MainActivity) và chuyển màn hình bên trong bằng Compose Navigation (chương 12), giống app React Native chỉ có một `MainActivity` chứa cả cây React.\n\nĐiểm quan trọng: **bạn không tự tạo Activity bằng `MainActivity()`**. Hệ điều hành tạo và gọi các hàm vòng đời theo thứ tự:\n\n`onCreate` → `onStart` → `onResume` → (đang dùng) → `onPause` → `onStop` → `onDestroy`\n\n- `onCreate`: gọi một lần khi tạo, nơi gắn giao diện (`setContent { … }`).\n- `onStart` / `onStop`: màn hình bắt đầu thấy được / không còn thấy (bấm Home, mở app khác).\n- `onResume` / `onPause`: bắt đầu / thôi nhận thao tác (ví dụ có hộp thoại hệ thống che lên).\n- `onDestroy`: sắp bị hủy (bấm Back thoát hẳn, hoặc xoay màn hình).',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: 'useEffect(() => {\n  const sub = AppState.addEventListener("change", s => {\n    if (s === "active") resumeTimer();\n    else pauseTimer();\n  });\n  return () => sub.remove();\n}, []);',
          kt: 'class MainActivity : ComponentActivity() {\n    override fun onResume() {\n        super.onResume()\n        resumeTimer()\n    }\n    override fun onPause() {\n        pauseTimer()\n        super.onPause()\n    }\n}',
        },
        {
          type: 'warn',
          md: '**Xoay màn hình = hủy và tạo lại Activity.** Khi cấu hình thay đổi (xoay máy, đổi ngôn ngữ, bật chế độ tối), Android gọi `onPause → onStop → onDestroy` rồi tạo Activity **mới** với `onCreate`. Biến lưu trong Activity bị mất. Đây là lỗi kinh điển của người mới: đếm được 5 lần, xoay máy về 0. Cách giữ dữ liệu là `ViewModel` (chương 11) hoặc `rememberSaveable` (chương 10).',
        },
        {
          type: 'example',
          code: 'import android.os.Bundle\nimport android.util.Log\nimport androidx.activity.ComponentActivity\n\nclass MainActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)   // luôn gọi super trước\n        Log.d("VongDoi", "onCreate, savedInstanceState = $savedInstanceState")\n    }\n    override fun onStart() { super.onStart(); Log.d("VongDoi", "onStart") }\n    override fun onResume() { super.onResume(); Log.d("VongDoi", "onResume") }\n    override fun onPause() { super.onPause(); Log.d("VongDoi", "onPause") }\n    override fun onStop() { super.onStop(); Log.d("VongDoi", "onStop") }\n    override fun onDestroy() { super.onDestroy(); Log.d("VongDoi", "onDestroy") }\n}',
        },
        {
          type: 'text',
          md: '**Thử trên máy thật:** dán ví dụ trên vào project XinChao (giữ phần `setContent` cũ trong `onCreate`), chạy app, mở tab **Logcat** ở dưới Android Studio và gõ `VongDoi` vào ô lọc. Lần lượt: bấm Home, mở lại app, xoay máy, bấm Back. Quan sát thứ tự các dòng log.\n\n**Lifecycle observer.** Thay vì nhét mọi thứ vào các hàm `onXxx` của Activity, ta tách thành lớp riêng "nghe" vòng đời. Lớp cài `DefaultLifecycleObserver` và được gắn bằng `lifecycle.addObserver(…)`. Các thư viện Jetpack (ViewModel, Flow trong Compose…) đều dùng cơ chế này, nên hiểu nó giúp bạn hiểu chúng.',
        },
        {
          type: 'example',
          code: 'import androidx.lifecycle.DefaultLifecycleObserver\nimport androidx.lifecycle.LifecycleOwner\n\nclass TheoDoiVi : DefaultLifecycleObserver {\n    override fun onStart(owner: LifecycleOwner) { batDinhVi() }\n    override fun onStop(owner: LifecycleOwner) { tatDinhVi() }   // không tốn pin khi app ẩn\n}\n\n// Trong Activity.onCreate:\n// lifecycle.addObserver(TheoDoiVi())',
        },
      ],
      exercises: [
        {
          id: 'c09-l02-e1',
          kind: 'android',
          level: 1,
          title: 'Ghi nhật ký vòng đời',
          prompt: 'Hoàn thiện `NhatKyActivity` để mỗi hàm vòng đời ghi tên của nó vào danh sách `NhatKy.suKien` (đã cho sẵn), theo đúng thứ tự được gọi: `"onCreate"`, `"onStart"`, `"onResume"`, `"onPause"`, `"onStop"`, `"onDestroy"`.\n\nNhớ gọi `super.onXxx(...)` trong mỗi hàm, nếu không Android sẽ báo lỗi `SuperNotCalledException`.',
          files: [{
            path: 'NhatKyActivity.kt',
            starter: PKG + 'import android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass NhatKyActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        NhatKy.suKien.add("onCreate")\n    }\n    // Viết tiếp onStart, onResume, onPause, onStop, onDestroy\n}\n',
            solution: PKG + 'import android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass NhatKyActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        NhatKy.suKien.add("onCreate")\n    }\n    override fun onStart() { super.onStart(); NhatKy.suKien.add("onStart") }\n    override fun onResume() { super.onResume(); NhatKy.suKien.add("onResume") }\n    override fun onPause() { super.onPause(); NhatKy.suKien.add("onPause") }\n    override fun onStop() { super.onStop(); NhatKy.suKien.add("onStop") }\n    override fun onDestroy() { super.onDestroy(); NhatKy.suKien.add("onDestroy") }\n}\n',
          }],
          support: [{ path: 'NhatKy.kt', code: PKG + '/** Nơi ghi lại các sự kiện vòng đời (cho sẵn, không cần sửa). */\nobject NhatKy {\n    val suKien = mutableListOf<String>()\n}\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Before fun xoa() { NhatKy.suKien.clear() }

  @Test fun \`mở app, onCreate, onStart, onResume\`() {
    Robolectric.buildActivity(NhatKyActivity::class.java).setup()
    assertEquals(listOf("onCreate", "onStart", "onResume"), NhatKy.suKien)
  }

  @Test fun \`bấm Home, thêm onPause, onStop\`() {
    Robolectric.buildActivity(NhatKyActivity::class.java).setup().pause().stop()
    assertEquals(listOf("onCreate", "onStart", "onResume", "onPause", "onStop"), NhatKy.suKien)
  }

  @Test fun \`xoay màn hình, hủy rồi tạo lại từ đầu\`() {
    Robolectric.buildActivity(NhatKyActivity::class.java).setup().recreate()
    assertEquals(listOf("onCreate", "onStart", "onResume", "onPause", "onStop", "onDestroy", "onCreate", "onStart", "onResume"), NhatKy.suKien)
  }
}
`,
          hints: [
            'Mỗi hàm có dạng `override fun onStart() { super.onStart(); NhatKy.suKien.add("onStart") }`.',
            'Các hàm `onStart`, `onResume`, `onPause`, `onStop`, `onDestroy` không có tham số (khác với `onCreate`).',
            'Test "xoay màn hình" dùng `recreate()`: Activity cũ chạy tới onDestroy rồi Activity mới chạy lại từ onCreate. Nếu bạn ghi đủ 6 hàm, test này tự đúng.',
          ],
        },
        {
          id: 'c09-l02-e2',
          kind: 'android',
          level: 2,
          title: 'Đồng hồ học tự dừng khi app bị ẩn',
          prompt: 'Trạm học có đồng hồ đếm thời gian học. Ta muốn nó **tự dừng khi app không còn hiện trên màn hình** và **chạy lại khi quay về**.\n\nViết lớp `DongHoHoc` cài `DefaultLifecycleObserver`:\n- thuộc tính `dangChay: Boolean` (chỉ đọc từ bên ngoài, ban đầu `false`)\n- thuộc tính `soLanBatDau: Int` đếm số lần đồng hồ được bật\n- `onStart` → bật (`dangChay = true`, tăng `soLanBatDau`); `onStop` → tắt.\n\nRồi trong `HocActivity.onCreate`, gắn đồng hồ vào vòng đời bằng `lifecycle.addObserver(dongHo)`.',
          files: [
            {
              path: 'DongHoHoc.kt',
              starter: PKG + 'import androidx.lifecycle.DefaultLifecycleObserver\nimport androidx.lifecycle.LifecycleOwner\n\nclass DongHoHoc : DefaultLifecycleObserver {\n    var dangChay = false\n        private set\n    var soLanBatDau = 0\n        private set\n\n    // override onStart và onStop ở đây\n}\n',
              solution: PKG + 'import androidx.lifecycle.DefaultLifecycleObserver\nimport androidx.lifecycle.LifecycleOwner\n\nclass DongHoHoc : DefaultLifecycleObserver {\n    var dangChay = false\n        private set\n    var soLanBatDau = 0\n        private set\n\n    override fun onStart(owner: LifecycleOwner) {\n        dangChay = true\n        soLanBatDau++\n    }\n\n    override fun onStop(owner: LifecycleOwner) {\n        dangChay = false\n    }\n}\n',
            },
            {
              path: 'HocActivity.kt',
              starter: PKG + 'import android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass HocActivity : ComponentActivity() {\n    val dongHo = DongHoHoc()\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        // gắn dongHo vào vòng đời\n    }\n}\n',
              solution: PKG + 'import android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass HocActivity : ComponentActivity() {\n    val dongHo = DongHoHoc()\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        lifecycle.addObserver(dongHo)\n    }\n}\n',
            },
          ],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Test fun \`mới tạo thì đồng hồ chưa chạy\`() {
    assertFalse(DongHoHoc().dangChay)
  }

  @Test fun \`app hiện trên màn hình thì đồng hồ chạy\`() {
    val a = Robolectric.buildActivity(HocActivity::class.java).setup().get()
    assertTrue(a.dongHo.dangChay)
    assertEquals(1, a.dongHo.soLanBatDau)
  }

  @Test fun \`bấm Home thì dừng, quay lại thì chạy tiếp\`() {
    val c = Robolectric.buildActivity(HocActivity::class.java).setup()
    c.pause().stop()
    assertFalse(c.get().dongHo.dangChay)
    c.restart().start().resume()
    assertTrue(c.get().dongHo.dangChay)
    assertEquals(2, c.get().dongHo.soLanBatDau)
  }
}
`,
          hints: [
            'Hàm của observer nhận tham số: `override fun onStart(owner: LifecycleOwner) { … }`.',
            '`private set` cho phép chính lớp đổi giá trị, bên ngoài chỉ đọc. Trong lớp bạn gán `dangChay = true` bình thường.',
            'Nếu test "app hiện trên màn hình" sai: kiểm tra đã gọi `lifecycle.addObserver(dongHo)` trong `onCreate` của `HocActivity` chưa.',
          ],
        },
      ],
      quiz: [
        { q: 'Người dùng bấm nút Home khi đang ở app của bạn. Những hàm nào được gọi?', options: ['onPause rồi onStop', 'onDestroy', 'onPause rồi onDestroy', 'Không hàm nào'], answer: 0, explain: 'App bị ẩn nhưng chưa bị hủy; quay lại sẽ gọi onRestart, onStart, onResume.' },
        { q: 'Biến đếm `var dem = 0` khai báo trong Activity. Xoay màn hình thì sao?', options: ['Về 0, vì Activity bị hủy và tạo mới', 'Giữ nguyên', 'App crash', 'Tăng thêm 1'], answer: 0, explain: 'Cần ViewModel hoặc rememberSaveable để giữ.' },
        { q: 'Vì sao nên tách việc bật/tắt GPS ra một DefaultLifecycleObserver?', options: ['Activity gọn hơn, lớp đó tự bật/tắt đúng lúc và dùng lại được', 'Vì Activity không có onStart', 'Để app chạy nhanh hơn', 'Vì bắt buộc phải làm vậy'], answer: 0, explain: 'Tách trách nhiệm: Activity chỉ cần gắn observer một lần.' },
        { q: 'Trong React Native, gần nhất với `onPause/onResume` là gì?', options: ['AppState chuyển giữa "background" và "active"', 'useState', 'componentDidMount', 'StyleSheet'], answer: 0, explain: 'Cùng ý tưởng: biết app đang được dùng hay bị ẩn.' },
      ],
    },

    // ---------------------------------------------------------------- 9.3
    {
      id: 'c09-l03',
      title: 'Intent: mở màn hình khác, chia sẻ, mở link',
      minutes: 35,
      prereq: ['c09-l02'],
      concepts: ['intent', 'explicit-intent', 'implicit-intent', 'extras'],
      goals: [
        'Phân biệt Intent tường minh (mở Activity cụ thể) và Intent ngầm (nhờ app khác làm)',
        'Gửi và đọc dữ liệu kèm theo (extras)',
        'Chia sẻ văn bản và mở đường link bằng app có sẵn trên máy',
      ],
      sections: [
        {
          type: 'text',
          md: '**Intent** là một "lời nhờ" gửi cho hệ điều hành. Có hai loại:\n- **Tường minh (explicit)**: chỉ rõ lớp đích, ví dụ "mở `ChiTietActivity` của app tui". Dùng để mở màn hình khác trong app (nếu app có nhiều Activity) hoặc mở Service.\n- **Ngầm (implicit)**: chỉ nói *muốn làm gì*, ví dụ "chia sẻ đoạn chữ này" (`ACTION_SEND`) hay "mở link này" (`ACTION_VIEW`). Hệ điều hành tìm app phù hợp (Zalo, Messenger, Chrome…) và có thể hiện bảng chọn.\n\nDữ liệu gửi kèm gọi là **extras**, dạng cặp khóa–giá trị: `putExtra("id", 7)`, bên nhận đọc bằng `intent.getIntExtra("id", -1)` (số -1 là giá trị mặc định khi không có).',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin)',
          ts: '// Chia sẻ\nawait Share.share({ message: "Học Kotlin ở Trạm học" });\n\n// Mở link\nawait Linking.openURL("https://kotlinlang.org");',
          kt: '// Chia sẻ\nval gui = Intent(Intent.ACTION_SEND).apply {\n    type = "text/plain"\n    putExtra(Intent.EXTRA_TEXT, "Học Kotlin ở Trạm học")\n}\nstartActivity(Intent.createChooser(gui, "Chia sẻ qua"))\n\n// Mở link\nstartActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://kotlinlang.org")))',
        },
        {
          type: 'example',
          code: '// Mở màn hình chi tiết, gửi kèm id\nval intent = Intent(this, ChiTietActivity::class.java).apply {\n    putExtra(ChiTietActivity.EXTRA_ID, 42)\n}\nstartActivity(intent)\n\nclass ChiTietActivity : ComponentActivity() {\n    companion object { const val EXTRA_ID = "id" }   // gom tên khóa một chỗ, tránh gõ sai\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        val id = intent.getIntExtra(EXTRA_ID, -1)\n        if (id == -1) { finish(); return }   // không có id: đóng màn hình\n    }\n}',
        },
        {
          type: 'tip',
          md: '`Intent(this, X::class.java)`: tham số đầu là một `Context` (Activity là một Context). `X::class.java` là cách Kotlin lấy lớp Java của X, vì API Android viết bằng Java. `apply { … }` (Phần 1, chương scope function) giúp cấu hình Intent gọn.',
        },
        {
          type: 'warn',
          md: 'Gửi Intent ngầm mà máy không có app nào nhận được (ví dụ link sai định dạng) sẽ ném `ActivityNotFoundException` và app crash. Hãy chuẩn hóa dữ liệu trước (thêm `https://`), và bọc `startActivity` trong `try/catch` khi mở link do người dùng nhập.',
        },
      ],
      exercises: [
        {
          id: 'c09-l03-e1',
          kind: 'android',
          level: 1,
          title: 'Mở màn hình chi tiết bài học',
          prompt: 'Viết hai phần:\n1. Hàm `taoIntentChiTiet(context: Context, baiId: Int): Intent` tạo Intent tường minh mở `ChiTietActivity` (đã cho sẵn) và gửi kèm `baiId` với khóa `ChiTietActivity.EXTRA_BAI_ID`.\n2. Trong `ChiTietActivity` có hàm `docBaiId(): Int` (đã gọi trong onCreate). Hãy viết nó: đọc extra đó từ `intent`, nếu không có thì trả `-1`.',
          files: [
            {
              path: 'DieuHuongIntent.kt',
              starter: PKG + 'import android.content.Context\nimport android.content.Intent\n\nfun taoIntentChiTiet(context: Context, baiId: Int): Intent {\n    TODO("Tạo Intent mở ChiTietActivity kèm baiId")\n}\n',
              solution: PKG + 'import android.content.Context\nimport android.content.Intent\n\nfun taoIntentChiTiet(context: Context, baiId: Int): Intent =\n    Intent(context, ChiTietActivity::class.java).apply {\n        putExtra(ChiTietActivity.EXTRA_BAI_ID, baiId)\n    }\n',
            },
            {
              path: 'ChiTietActivity.kt',
              starter: PKG + 'import android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass ChiTietActivity : ComponentActivity() {\n    companion object { const val EXTRA_BAI_ID = "bai_id" }\n\n    var baiId = -1\n        private set\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        baiId = docBaiId()\n    }\n\n    fun docBaiId(): Int {\n        return 0 // sửa: đọc từ intent\n    }\n}\n',
              solution: PKG + 'import android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass ChiTietActivity : ComponentActivity() {\n    companion object { const val EXTRA_BAI_ID = "bai_id" }\n\n    var baiId = -1\n        private set\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        baiId = docBaiId()\n    }\n\n    fun docBaiId(): Int = intent.getIntExtra(EXTRA_BAI_ID, -1)\n}\n',
            },
          ],
          testCode: PKG + `import android.content.Context
import android.content.Intent
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val ctx: Context get() = ApplicationProvider.getApplicationContext()

  @Test fun \`Intent trỏ đúng tới ChiTietActivity\`() {
    val i = taoIntentChiTiet(ctx, 7)
    assertEquals(ChiTietActivity::class.java.name, i.component?.className)
  }

  @Test fun \`Intent mang theo id bài\`() {
    assertEquals(7, taoIntentChiTiet(ctx, 7).getIntExtra(ChiTietActivity.EXTRA_BAI_ID, -99))
  }

  @Test fun \`ChiTietActivity đọc được id từ Intent\`() {
    val a = Robolectric.buildActivity(ChiTietActivity::class.java, taoIntentChiTiet(ctx, 12)).setup().get()
    assertEquals(12, a.baiId)
  }

  @Test fun \`không có id thì trả -1\`() {
    val a = Robolectric.buildActivity(ChiTietActivity::class.java, Intent(ctx, ChiTietActivity::class.java)).setup().get()
    assertEquals(-1, a.baiId)
  }
}
`,
          hints: [
            'Intent tường minh: `Intent(context, ChiTietActivity::class.java)`.',
            'Gửi kèm: `.apply { putExtra(ChiTietActivity.EXTRA_BAI_ID, baiId) }`.',
            'Đọc: `intent.getIntExtra(EXTRA_BAI_ID, -1)`: tham số thứ hai là giá trị trả về khi không có extra.',
          ],
        },
        {
          id: 'c09-l03-e2',
          kind: 'android',
          level: 2,
          title: 'Chia sẻ tiến độ và mở tài liệu',
          prompt: 'Viết 3 hàm:\n1. `intentChiaSe(noiDung: String): Intent`: Intent `ACTION_SEND`, `type = "text/plain"`, nội dung đặt ở `Intent.EXTRA_TEXT`.\n2. `chuanHoaLink(link: String): String`: bỏ khoảng trắng hai đầu; nếu chưa bắt đầu bằng `http://` hoặc `https://` thì thêm `https://` vào trước.\n3. `intentMoLink(link: String): Intent`: Intent `ACTION_VIEW` với `data` là `Uri.parse(chuanHoaLink(link))`.',
          files: [{
            path: 'ChiaSe.kt',
            starter: PKG + 'import android.content.Intent\nimport android.net.Uri\n\nfun intentChiaSe(noiDung: String): Intent {\n    TODO()\n}\n\nfun chuanHoaLink(link: String): String {\n    TODO()\n}\n\nfun intentMoLink(link: String): Intent {\n    TODO()\n}\n',
            solution: PKG + 'import android.content.Intent\nimport android.net.Uri\n\nfun intentChiaSe(noiDung: String): Intent = Intent(Intent.ACTION_SEND).apply {\n    type = "text/plain"\n    putExtra(Intent.EXTRA_TEXT, noiDung)\n}\n\nfun chuanHoaLink(link: String): String {\n    val s = link.trim()\n    return if (s.startsWith("http://") || s.startsWith("https://")) s else "https://$s"\n}\n\nfun intentMoLink(link: String): Intent = Intent(Intent.ACTION_VIEW, Uri.parse(chuanHoaLink(link)))\n',
          }],
          testCode: PKG + `import android.content.Intent
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Test fun \`chia sẻ, đúng action, kiểu và nội dung\`() {
    val i = intentChiaSe("Hôm nay tui học xong chương 9")
    assertEquals(Intent.ACTION_SEND, i.action)
    assertEquals("text/plain", i.type)
    assertEquals("Hôm nay tui học xong chương 9", i.getStringExtra(Intent.EXTRA_TEXT))
  }

  @Test fun \`chuẩn hóa link, thêm https và bỏ khoảng trắng\`() {
    assertEquals("https://kotlinlang.org", chuanHoaLink("  kotlinlang.org "))
    assertEquals("http://localhost:8777", chuanHoaLink("http://localhost:8777"))
    assertEquals("https://developer.android.com", chuanHoaLink("https://developer.android.com"))
  }

  @Test fun \`mở link, ACTION_VIEW với địa chỉ đã chuẩn hóa\`() {
    val i = intentMoLink("developer.android.com/courses")
    assertEquals(Intent.ACTION_VIEW, i.action)
    assertEquals("https://developer.android.com/courses", i.data.toString())
  }
}
`,
          hints: [
            '`Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, noiDung) }`.',
            '`startsWith("http://") || startsWith("https://")` để biết link đã có giao thức chưa; dùng string template `"https://$s"`.',
            '`Intent(Intent.ACTION_VIEW, Uri.parse(...))`: tham số thứ hai chính là `data` của Intent.',
          ],
        },
      ],
      quiz: [
        { q: 'Mở `CaiDatActivity` trong chính app của bạn dùng loại Intent nào?', options: ['Tường minh: Intent(this, CaiDatActivity::class.java)', 'Ngầm: Intent(Intent.ACTION_VIEW)', 'Không cần Intent', 'Intent.createChooser'], answer: 0, explain: 'Biết rõ lớp đích thì dùng Intent tường minh.' },
        { q: '`intent.getIntExtra("id", -1)` trả về gì khi Intent không có khóa "id"?', options: ['-1', '0', 'null', 'Ném lỗi'], answer: 0, explain: 'Tham số thứ hai là giá trị mặc định.' },
        { q: 'Vì sao nên dùng `Intent.createChooser(...)` khi chia sẻ?', options: ['Luôn hiện bảng chọn app, kể cả khi người dùng đã đặt app mặc định', 'Để gửi được ảnh', 'Vì ACTION_SEND không chạy nếu thiếu', 'Để app nhanh hơn'], answer: 0, explain: 'Bảng chọn giúp người dùng chọn Zalo, Messenger… mỗi lần.' },
        { q: 'Mở link "abc" (không phải địa chỉ hợp lệ) bằng ACTION_VIEW có thể gây gì?', options: ['ActivityNotFoundException nếu không app nào nhận, app crash', 'Không sao cả', 'Mở Google tìm "abc"', 'Lỗi biên dịch'], answer: 0, explain: 'Chuẩn hóa link và bắt lỗi trước khi startActivity.' },
      ],
    },

    // ---------------------------------------------------------------- 9.4
    {
      id: 'c09-l04',
      title: 'AndroidManifest và quyền lúc chạy',
      minutes: 35,
      prereq: ['c09-l03'],
      concepts: ['manifest', 'permission', 'runtime-permission', 'activity-result'],
      goals: [
        'Đọc hiểu AndroidManifest.xml: application, activity, intent-filter, uses-permission',
        'Phân biệt quyền thường (cấp khi cài) và quyền nguy hiểm (phải xin lúc chạy)',
        'Viết đúng quy trình xin quyền: kiểm tra, giải thích, xin, xử lý khi bị từ chối',
      ],
      sections: [
        {
          type: 'text',
          md: '**AndroidManifest.xml** cho hệ điều hành biết app có gì trước khi chạy:\n- `<application>`: tên, icon, theme của app.\n- `<activity android:name=".MainActivity">` với `<intent-filter>` chứa `MAIN` + `LAUNCHER`: đây là Activity hiện icon ở màn hình chính.\n- `<uses-permission android:name="android.permission.INTERNET" />`: các quyền app cần.\n\n**Hai loại quyền:**\n- **Quyền thường** (INTERNET, VIBRATE…): chỉ cần khai báo trong manifest, máy tự cấp khi cài.\n- **Quyền nguy hiểm** (CAMERA, vị trí, ghi âm, gửi thông báo trên Android 13+…): khai báo trong manifest **và** phải hỏi người dùng lúc chạy. Người dùng có thể từ chối, hoặc chọn "Không hỏi lại".',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Kotlin, Compose)',
          ts: 'const res = await PermissionsAndroid.request(\n  PermissionsAndroid.PERMISSIONS.CAMERA,\n  { title: "Cần camera", message: "Để quét mã QR" }\n);\nif (res === PermissionsAndroid.RESULTS.GRANTED) openCamera();',
          kt: 'val xinQuyen = rememberLauncherForActivityResult(\n    ActivityResultContracts.RequestPermission()\n) { duocCap -> if (duocCap) moCamera() else baoKhongCoQuyen() }\n\nButton(onClick = { xinQuyen.launch(Manifest.permission.CAMERA) }) {\n    Text("Quét mã QR")\n}',
        },
        {
          type: 'text',
          md: '**Quy trình chuẩn** (Google khuyến nghị):\n1. Kiểm tra đã có quyền chưa: `ContextCompat.checkSelfPermission(ctx, quyen) == PackageManager.PERMISSION_GRANTED`. Có rồi thì làm luôn.\n2. Nếu `shouldShowRequestPermissionRationale(quyen)` trả `true` (người dùng từng từ chối một lần), hiện lời **giải thích** vì sao cần, rồi mới xin.\n3. Chưa hỏi lần nào thì **xin ngay**.\n4. Nếu đã hỏi mà bị từ chối và hệ thống không cho hiện giải thích nữa (chọn "Không hỏi lại"), chỉ còn cách hướng dẫn người dùng mở **Cài đặt** của app.\n\nĐừng xin mọi quyền ngay lúc mở app: xin đúng lúc cần (bấm nút quét QR mới xin camera) thì người dùng dễ đồng ý hơn.',
        },
        {
          type: 'warn',
          md: 'Quên khai báo `<uses-permission>` trong manifest thì hộp thoại xin quyền **không hiện**, kết quả luôn là bị từ chối. Đây là lỗi rất hay gặp khi mới học.\n\nQuyền gửi thông báo `POST_NOTIFICATIONS` chỉ có từ Android 13 (API 33, `Build.VERSION_CODES.TIRAMISU`). Máy cũ hơn không cần xin.',
        },
      ],
      exercises: [
        {
          id: 'c09-l04-e1',
          kind: 'android',
          level: 2,
          title: 'Quyết định bước tiếp theo khi xin quyền',
          prompt: 'Tách logic xin quyền thành hàm thuần để dễ test (giao diện chỉ việc làm theo kết quả).\n\nViết `buocXinQuyen(daCoQuyen: Boolean, nenGiaiThich: Boolean, daTungHoi: Boolean): BuocQuyen` trả về:\n- `DA_CO` nếu đã có quyền (bất kể hai tham số còn lại)\n- `GIAI_THICH_ROI_HOI` nếu chưa có và `nenGiaiThich` là true\n- `HOI_NGAY` nếu chưa có, không cần giải thích và **chưa từng hỏi**\n- `MO_CAI_DAT` nếu chưa có, không cần giải thích nhưng **đã từng hỏi** (người dùng chọn "Không hỏi lại")\n\nEnum `BuocQuyen` đã cho sẵn.',
          files: [{
            path: 'XinQuyen.kt',
            starter: PKG + 'fun buocXinQuyen(daCoQuyen: Boolean, nenGiaiThich: Boolean, daTungHoi: Boolean): BuocQuyen {\n    TODO()\n}\n',
            solution: PKG + 'fun buocXinQuyen(daCoQuyen: Boolean, nenGiaiThich: Boolean, daTungHoi: Boolean): BuocQuyen = when {\n    daCoQuyen -> BuocQuyen.DA_CO\n    nenGiaiThich -> BuocQuyen.GIAI_THICH_ROI_HOI\n    !daTungHoi -> BuocQuyen.HOI_NGAY\n    else -> BuocQuyen.MO_CAI_DAT\n}\n',
          }],
          support: [{ path: 'BuocQuyen.kt', code: PKG + 'enum class BuocQuyen { DA_CO, HOI_NGAY, GIAI_THICH_ROI_HOI, MO_CAI_DAT }\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  @Test fun \`đã có quyền thì làm luôn\`() {
    assertEquals(BuocQuyen.DA_CO, buocXinQuyen(daCoQuyen = true, nenGiaiThich = true, daTungHoi = true))
    assertEquals(BuocQuyen.DA_CO, buocXinQuyen(daCoQuyen = true, nenGiaiThich = false, daTungHoi = false))
  }
  @Test fun \`lần đầu thì hỏi ngay\`() {
    assertEquals(BuocQuyen.HOI_NGAY, buocXinQuyen(daCoQuyen = false, nenGiaiThich = false, daTungHoi = false))
  }
  @Test fun \`từng từ chối một lần thì giải thích rồi hỏi\`() {
    assertEquals(BuocQuyen.GIAI_THICH_ROI_HOI, buocXinQuyen(daCoQuyen = false, nenGiaiThich = true, daTungHoi = true))
  }
  @Test fun \`chọn Không hỏi lại thì hướng dẫn mở Cài đặt\`() {
    assertEquals(BuocQuyen.MO_CAI_DAT, buocXinQuyen(daCoQuyen = false, nenGiaiThich = false, daTungHoi = true))
  }
}
`,
          hints: [
            'Dùng `when { điều_kiện -> kết_quả … }` không có đối số, xét lần lượt từ trên xuống.',
            'Thứ tự quan trọng: xét `daCoQuyen` trước, rồi `nenGiaiThich`, rồi `daTungHoi`.',
            'Nhánh cuối `else -> BuocQuyen.MO_CAI_DAT` ứng với: chưa có quyền, không cần giải thích, đã từng hỏi.',
          ],
        },
        {
          id: 'c09-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Có cần xin quyền gửi thông báo không?',
          prompt: 'Viết hai hàm:\n1. `canXinQuyenThongBao(sdkInt: Int): Boolean`: `true` khi `sdkInt >= Build.VERSION_CODES.TIRAMISU` (API 33), vì từ Android 13 mới có quyền `POST_NOTIFICATIONS`.\n2. `coQuyen(context: Context, quyen: String): Boolean`: dùng `ContextCompat.checkSelfPermission` để biết quyền đã được cấp chưa.\n\nTest dùng Robolectric để giả lập máy đã cấp hoặc chưa cấp quyền.',
          files: [{
            path: 'QuyenThongBao.kt',
            starter: PKG + 'import android.content.Context\nimport android.content.pm.PackageManager\nimport android.os.Build\nimport androidx.core.content.ContextCompat\n\nfun canXinQuyenThongBao(sdkInt: Int): Boolean {\n    TODO()\n}\n\nfun coQuyen(context: Context, quyen: String): Boolean {\n    TODO()\n}\n',
            solution: PKG + 'import android.content.Context\nimport android.content.pm.PackageManager\nimport android.os.Build\nimport androidx.core.content.ContextCompat\n\nfun canXinQuyenThongBao(sdkInt: Int): Boolean = sdkInt >= Build.VERSION_CODES.TIRAMISU\n\nfun coQuyen(context: Context, quyen: String): Boolean =\n    ContextCompat.checkSelfPermission(context, quyen) == PackageManager.PERMISSION_GRANTED\n',
          }],
          testCode: PKG + `import android.Manifest
import android.app.Application
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val app: Application get() = ApplicationProvider.getApplicationContext()

  @Test fun \`Android 13 trở lên mới cần xin quyền thông báo\`() {
    assertTrue(canXinQuyenThongBao(33))
    assertTrue(canXinQuyenThongBao(36))
    assertFalse(canXinQuyenThongBao(32))
    assertFalse(canXinQuyenThongBao(26))
  }

  @Test fun \`chưa cấp thì coQuyen trả false\`() {
    assertFalse(coQuyen(app, Manifest.permission.CAMERA))
  }

  @Test fun \`đã cấp thì coQuyen trả true\`() {
    shadowOf(app).grantPermissions(Manifest.permission.CAMERA)
    assertTrue(coQuyen(app, Manifest.permission.CAMERA))
  }
}
`,
          hints: [
            '`Build.VERSION_CODES.TIRAMISU` chính là số 33.',
            '`ContextCompat.checkSelfPermission(context, quyen)` trả về một số; so sánh với `PackageManager.PERMISSION_GRANTED`.',
            'Cả hai hàm viết gọn được bằng một biểu thức: `fun f(...): Boolean = ...`.',
          ],
        },
      ],
      quiz: [
        { q: 'Quyền INTERNET thuộc loại nào?', options: ['Quyền thường: chỉ cần khai báo trong manifest', 'Quyền nguy hiểm: phải hỏi lúc chạy', 'Không cần khai báo', 'Chỉ cần trên Android 13'], answer: 0, explain: 'Máy tự cấp khi cài app.' },
        { q: 'Bạn gọi launch(CAMERA) nhưng hộp thoại không hiện và luôn bị từ chối. Nguyên nhân hay gặp nhất?', options: ['Quên <uses-permission android:name="android.permission.CAMERA" /> trong manifest', 'Máy không có camera', 'Chưa cài Android Studio', 'Gọi trong onCreate'], answer: 0, explain: 'Quyền chưa khai báo thì hệ thống từ chối luôn.' },
        { q: 'Khi nào nên xin quyền camera?', options: ['Lúc người dùng bấm nút cần camera', 'Ngay khi mở app lần đầu', 'Khi cài app', 'Mỗi lần onResume'], answer: 0, explain: 'Xin đúng ngữ cảnh thì người dùng hiểu và dễ đồng ý.' },
        { q: '`shouldShowRequestPermissionRationale` trả true nghĩa là gì?', options: ['Người dùng từng từ chối, nên giải thích lý do trước khi hỏi lại', 'Đã có quyền', 'Không bao giờ được hỏi nữa', 'Máy không hỗ trợ quyền này'], answer: 0, explain: 'Đây là lúc hiện lời giải thích ngắn gọn.' },
      ],
    },

    // ---------------------------------------------------------------- 9.5
    {
      id: 'c09-l05',
      title: 'Đọc Logcat và sửa crash',
      minutes: 40,
      prereq: ['c09-l04'],
      concepts: ['logcat', 'stack-trace', 'crash', 'defensive-code'],
      goals: [
        'Ghi log đúng mức (d, i, w, e) và lọc log trong Logcat',
        'Đọc stack trace: tìm loại lỗi, dòng "Caused by" và dòng đầu tiên thuộc code của bạn',
        'Sửa các crash hay gặp nhất của người mới: null, chuyển số, chỉ số mảng, lateinit',
      ],
      sections: [
        {
          type: 'text',
          md: '**Logcat** là "console.log" của Android, nhưng gom log của cả hệ điều hành nên phải lọc. Ghi log bằng `Log.d(TAG, "thông điệp")`:\n- `Log.d`: debug, chi tiết khi đang sửa lỗi\n- `Log.i`: thông tin đáng chú ý\n- `Log.w`: cảnh báo, chưa hỏng nhưng bất thường\n- `Log.e(TAG, "…", ngoaiLe)`: lỗi, kèm exception để in stack trace\n\n`TAG` thường là tên lớp. Trong tab Logcat của Android Studio gõ `tag:VongDoi` hoặc `package:mine` (chỉ log của app bạn) vào ô lọc.',
        },
        {
          type: 'example',
          code: 'FATAL EXCEPTION: main\nProcess: com.example.xinchao, PID: 12345\njava.lang.NumberFormatException: For input string: "12k"\n    at java.lang.Integer.parseInt(Integer.java:797)\n    at com.example.xinchao.MainActivityKt.tinhTong(MainActivity.kt:58)\n    at com.example.xinchao.MainActivityKt$ManHinh$1.invoke(MainActivity.kt:41)\n    at androidx.compose.foundation.ClickablePointerInputNode...\n    ...',
        },
        {
          type: 'text',
          md: '**Cách đọc stack trace trên:**\n1. Dòng đầu sau `Process:` cho biết **loại lỗi** và thông điệp: `NumberFormatException: For input string: "12k"`, tức là chuyển chuỗi "12k" thành số thất bại.\n2. Đọc từ trên xuống, tìm **dòng đầu tiên thuộc gói của bạn** (`com.example.xinchao`): `tinhTong(MainActivity.kt:58)`. Đó là chỗ cần sửa: file MainActivity.kt, dòng 58. Trong Android Studio bấm vào link đó để nhảy tới.\n3. Nếu có `Caused by:` thì đọc **dòng Caused by cuối cùng**, vì đó mới là nguyên nhân gốc.\n\n**4 crash hay gặp nhất của người mới** và cách phòng:\n- `NullPointerException` (thường do `!!`): dùng `?.`, `?:`, hoặc kiểm tra null.\n- `NumberFormatException` (do `toInt()` với chữ người dùng gõ): dùng `toIntOrNull()`.\n- `IndexOutOfBoundsException` (do `list[i]`): dùng `getOrNull(i)` hoặc kiểm tra `i in list.indices`.\n- `UninitializedPropertyAccessException` (dùng biến `lateinit` trước khi gán): khởi tạo sớm hoặc kiểm tra `::bien.isInitialized`.',
        },
        {
          type: 'tip',
          md: 'Trang **Điện thoại** của Trạm học đọc được log crash từ máy đang cắm USB và nhờ AI giải thích bằng tiếng Việt. Nhưng hãy tự đọc stack trace trước theo 3 bước trên, rồi mới so với lời giải thích của AI.',
        },
      ],
      exercises: [
        {
          id: 'c09-l05-e1',
          kind: 'task',
          level: 2,
          title: 'Tạo crash, đọc Logcat, sửa crash',
          prompt: 'Cố tình làm app XinChao crash rồi tự tìm lỗi và sửa, đúng quy trình bạn sẽ làm khi đi làm thật.',
          steps: [
            'Trong `MainActivity.kt` của project XinChao, thêm vào cuối `onCreate`: `val soLan = "12k".toInt()` và `Log.d("Thu", "soLan = $soLan")` (thêm `import android.util.Log` nếu Android Studio chưa tự thêm).',
            'Chạy app lên điện thoại: app sẽ đóng ngay. Mở tab **Logcat**, tìm dòng `FATAL EXCEPTION`, xác định loại lỗi và dòng code gây lỗi.',
            'Mở trang **Điện thoại** của Trạm học → **Đọc crash** → chọn crash mới nhất → **Nhờ AI giải thích**, so với điều bạn tự đọc được.',
            'Sửa bằng `toIntOrNull() ?: 0`, chạy lại và thấy log `soLan = 0`. Xong thì bấm **Tui làm xong rồi**.',
          ],
          verify: { type: 'crash' },
          hints: [
            'Logcat quá nhiều dòng? Chọn ô lọc và gõ `package:mine level:error`.',
            'Nếu Trạm học không thấy crash nào: kiểm tra trang Điện thoại có hiện máy của bạn không, và crash phải xảy ra sau khi máy cắm vào.',
            'Dòng cần sửa là dòng đầu tiên trong stack trace có tên gói `com.example.xinchao`.',
          ],
        },
        {
          id: 'c09-l05-e2',
          kind: 'android',
          level: 2,
          title: 'Chữa 3 hàm hay làm app crash',
          prompt: 'Ba hàm dưới đây đang chạy được với dữ liệu "đẹp" nhưng làm app crash khi gặp dữ liệu thật. Sửa để **không bao giờ ném lỗi**:\n1. `docSoTien(chu: String): Int?`: chuỗi người dùng gõ, có thể có khoảng trắng hai đầu và dấu chấm ngăn nghìn (`" 25.000 "` → `25000`). Chuỗi không phải số (`"12k"`, `""`) trả `null`.\n2. `tenMon(ds: List<String>, viTri: Int): String`: trả tên ở vị trí `viTri`; ngoài phạm vi thì trả `"(không có)"`.\n3. `doDaiTen(ten: String?): Int`: độ dài tên; tên null thì trả 0.',
          files: [{
            path: 'ChuaCrash.kt',
            starter: PKG + 'fun docSoTien(chu: String): Int? {\n    return chu.toInt()\n}\n\nfun tenMon(ds: List<String>, viTri: Int): String {\n    return ds[viTri]\n}\n\nfun doDaiTen(ten: String?): Int {\n    return ten!!.length\n}\n',
            solution: PKG + 'fun docSoTien(chu: String): Int? =\n    chu.trim().replace(".", "").toIntOrNull()\n\nfun tenMon(ds: List<String>, viTri: Int): String =\n    ds.getOrNull(viTri) ?: "(không có)"\n\nfun doDaiTen(ten: String?): Int = ten?.length ?: 0\n',
          }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BaiTest {
  @Test fun \`đọc số tiền có khoảng trắng và dấu chấm\`() {
    assertEquals(25000, docSoTien(" 25.000 "))
    assertEquals(1500000, docSoTien("1.500.000"))
    assertEquals(42, docSoTien("42"))
  }
  @Test fun \`chữ không phải số thì trả null, không crash\`() {
    assertNull(docSoTien("12k"))
    assertNull(docSoTien(""))
  }
  @Test fun \`vị trí ngoài danh sách không crash\`() {
    val ds = listOf("Cà phê", "Bánh mì")
    assertEquals("Bánh mì", tenMon(ds, 1))
    assertEquals("(không có)", tenMon(ds, 2))
    assertEquals("(không có)", tenMon(ds, -1))
  }
  @Test fun \`tên null không crash\`() {
    assertEquals(0, doDaiTen(null))
    assertEquals(3, doDaiTen("Huy"))
  }
}
`,
          hints: [
            '`toIntOrNull()` trả null thay vì ném NumberFormatException; nhớ `trim()` và bỏ dấu chấm bằng `replace(".", "")` trước.',
            '`ds.getOrNull(viTri)` trả null khi ngoài phạm vi (kể cả số âm), kết hợp `?: "(không có)"`.',
            'Bỏ `!!`, thay bằng `ten?.length ?: 0`.',
          ],
        },
      ],
      quiz: [
        { q: 'Trong stack trace, dòng nào thường cần sửa?', options: ['Dòng đầu tiên thuộc gói (package) của app bạn', 'Dòng cuối cùng', 'Dòng có chữ androidx', 'Dòng FATAL EXCEPTION'], answer: 0, explain: 'Các dòng của thư viện hiếm khi sai; lỗi thường do code bạn gọi chúng sai.' },
        { q: '"12k".toIntOrNull() cho kết quả gì?', options: ['null', '12', '0', 'Ném NumberFormatException'], answer: 0, explain: 'Phiên bản OrNull không ném lỗi.' },
        { q: 'Có cả "Caused by: A" và "Caused by: B" (B ở dưới). Nguyên nhân gốc là?', options: ['B, dòng Caused by cuối cùng', 'A', 'Dòng FATAL EXCEPTION', 'Không xác định được'], answer: 0, explain: 'Lỗi gốc nằm sâu nhất, được bọc dần ra ngoài.' },
        { q: 'Mức log nào dùng khi bắt được exception và muốn in stack trace?', options: ['Log.e(TAG, "mô tả", e)', 'Log.d(TAG, e.toString())', 'println(e)', 'Log.i(TAG, "lỗi")'], answer: 0, explain: 'Truyền exception làm tham số thứ ba để Logcat in đủ stack trace.' },
      ],
    },
  ],
};
