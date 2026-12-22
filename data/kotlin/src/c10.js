/* Xưởng Kotlin · Chương 10: Jetpack Compose cơ bản.
   Bài chấm bằng Compose UI test chạy trên Robolectric (createComposeRule): test bấm nút, gõ chữ, kiểm vị trí như người dùng thật.
   Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const TEST_HEAD = PKG + `import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
`;

module.exports = {
  id: 'c10',
  part: 'android',
  no: 10,
  title: 'Jetpack Compose cơ bản',
  summary: 'Viết giao diện bằng hàm Kotlin giống React: composable, Modifier, bố cục Column/Row/Box, state với remember và nâng state lên cha, danh sách LazyColumn, theme Material 3 và chế độ tối.',
  lessons: [
    // ---------------------------------------------------------------- 10.1
    {
      id: 'c10-l01',
      title: 'Composable đầu tiên: Text, Button, Icon và Modifier',
      minutes: 35,
      prereq: ['c09-l01'],
      concepts: ['composable', 'modifier', 'text', 'button', 'preview'],
      goals: [
        'Viết hàm @Composable nhận tham số như một component React nhận props',
        'Dùng Text, Button, Icon và chuỗi Modifier (padding, fillMaxWidth, clickable)',
        'Hiểu vì sao thứ tự Modifier quan trọng, và xem giao diện bằng @Preview',
      ],
      sections: [
        {
          type: 'text',
          md: '**Compose = React cho Android.** Giao diện là một hàm Kotlin có chú thích `@Composable`. Hàm nhận dữ liệu qua tham số (như props), gọi các composable khác (như JSX lồng nhau), và **không trả về gì**: nó "phát" ra giao diện. Khi dữ liệu đổi, Compose gọi lại hàm để vẽ lại (gọi là **recomposition**), giống React re-render.\n\nKhác biệt cần nhớ:\n- Không có JSX: lồng nhau bằng lambda ở cuối, `Button(onClick = …) { Text("OK") }`.\n- Không có `style={…}`: dùng **Modifier**, một chuỗi gọi nối nhau.\n- Tên composable viết hoa chữ đầu (`TheBaiHoc`), như tên component.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: 'function LessonCard({ title, minutes, onStart }) {\n  return (\n    <View style={{ padding: 16 }}>\n      <Text style={{ fontSize: 18 }}>{title}</Text>\n      <Text>{minutes} phút</Text>\n      <Button title="Bắt đầu" onPress={onStart} />\n    </View>\n  );\n}',
          kt: '@Composable\nfun TheBaiHoc(ten: String, soPhut: Int, onBatDau: () -> Unit) {\n    Column(Modifier.padding(16.dp)) {\n        Text(ten, style = MaterialTheme.typography.titleMedium)\n        Text("$soPhut phút")\n        Button(onClick = onBatDau) { Text("Bắt đầu") }\n    }\n}',
        },
        {
          type: 'text',
          md: '**Modifier** gói kích thước, khoảng cách, nền, viền, sự kiện bấm… Gọi nối theo thứ tự, và **thứ tự có nghĩa**: mỗi modifier bọc lấy phần phía sau nó.\n- `Modifier.padding(16.dp).background(Color.Yellow)`: chừa lề 16dp *rồi* tô nền, nên nền nằm bên trong lề.\n- `Modifier.background(Color.Yellow).padding(16.dp)`: tô nền trước, nên lề nằm *trong* vùng nền.\n\nĐơn vị `dp` (density-independent pixel) giống đơn vị trong React Native: cùng kích thước trên mọi mật độ màn hình. Cỡ chữ dùng `sp`.\n\nComposable nên nhận tham số `modifier: Modifier = Modifier` để chỗ gọi tự chỉnh lề/kích thước, giống truyền `style` từ ngoài vào.',
        },
        {
          type: 'example',
          code: 'import androidx.compose.foundation.clickable\nimport androidx.compose.foundation.layout.*\nimport androidx.compose.material.icons.Icons\nimport androidx.compose.material.icons.filled.Star\nimport androidx.compose.material3.*\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun NhanDiem(diem: Int, onBam: () -> Unit, modifier: Modifier = Modifier) {\n    Row(modifier.clickable(onClick = onBam).padding(12.dp)) {\n        // contentDescription: chữ đọc cho người khiếm thị (TalkBack), test cũng tìm theo nó\n        Icon(Icons.Filled.Star, contentDescription = "Điểm thưởng")\n        Spacer(Modifier.width(8.dp))\n        Text("$diem XP")\n    }\n}\n\n@Preview(showBackground = true)\n@Composable\nfun NhanDiemPreview() {\n    NhanDiem(diem = 120, onBam = {})\n}',
        },
        {
          type: 'tip',
          md: '**@Preview** cho bạn xem composable ngay trong Android Studio (khung Split/Design) mà không cần chạy app. Hàm preview không nhận tham số, tự truyền dữ liệu mẫu. Trong Trạm học, bài có Preview sẽ có nút **Xem giao diện** để render ảnh màn hình của bạn và so với mẫu.',
        },
      ],
      exercises: [
        {
          id: 'c10-l01-e1',
          kind: 'android',
          level: 1,
          title: 'Thẻ bài học',
          prompt: 'Viết composable `TheBaiHoc(ten: String, soPhut: Int, onBatDau: () -> Unit, modifier: Modifier = Modifier)` hiển thị theo chiều dọc:\n1. tên bài (`ten`)\n2. dòng `"<soPhut> phút"`, ví dụ `"20 phút"`\n3. nút có chữ `"Bắt đầu"`, bấm thì gọi `onBatDau`.\n\nCó sẵn hàm `TheBaiHocPreview` để bạn bấm **Xem giao diện**.',
          files: [{
            path: 'TheBaiHoc.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun TheBaiHoc(ten: String, soPhut: Int, onBatDau: () -> Unit, modifier: Modifier = Modifier) {\n    Column(modifier.padding(16.dp)) {\n        Text(ten, style = MaterialTheme.typography.titleMedium)\n        // thêm dòng số phút và nút Bắt đầu\n    }\n}\n\n@Preview(showBackground = true)\n@Composable\nfun TheBaiHocPreview() {\n    MaterialTheme { TheBaiHoc(ten = "Null safety", soPhut = 25, onBatDau = {}) }\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun TheBaiHoc(ten: String, soPhut: Int, onBatDau: () -> Unit, modifier: Modifier = Modifier) {\n    Column(modifier.padding(16.dp)) {\n        Text(ten, style = MaterialTheme.typography.titleMedium)\n        Text("$soPhut phút")\n        Button(onClick = onBatDau) { Text("Bắt đầu") }\n    }\n}\n\n@Preview(showBackground = true)\n@Composable\nfun TheBaiHocPreview() {\n    MaterialTheme { TheBaiHoc(ten = "Null safety", soPhut = 25, onBatDau = {}) }\n}\n',
          }],
          preview: 'vn.tramhoc.lab.bai.TheBaiHocKt.TheBaiHocPreview',
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`hiện tên bài và số phút\`() {
    compose.setContent { TheBaiHoc(ten = "Coroutines", soPhut = 30, onBatDau = {}) }
    compose.onNodeWithText("Coroutines").assertIsDisplayed()
    compose.onNodeWithText("30 phút").assertIsDisplayed()
  }

  @Test fun \`bấm Bắt đầu thì gọi onBatDau đúng 1 lần\`() {
    var dem = 0
    compose.setContent { TheBaiHoc(ten = "Flow", soPhut = 20, onBatDau = { dem++ }) }
    compose.onNodeWithText("Bắt đầu").assertHasClickAction().performClick()
    assertEquals(1, dem)
  }

  @Test fun \`các phần xếp từ trên xuống, tên, số phút, nút\`() {
    compose.setContent { TheBaiHoc(ten = "Room", soPhut = 15, onBatDau = {}) }
    val ten = compose.onNodeWithText("Room").getBoundsInRoot().top
    val phut = compose.onNodeWithText("15 phút").getBoundsInRoot().top
    val nut = compose.onNodeWithText("Bắt đầu").getBoundsInRoot().top
    assertTrue(ten < phut && phut < nut)
  }
}
`,
          hints: [
            'Dòng số phút: `Text("$soPhut phút")`, dùng string template như Phần 1.',
            'Nút: `Button(onClick = onBatDau) { Text("Bắt đầu") }`. Truyền thẳng hàm `onBatDau`, không cần `{ onBatDau() }`.',
            'Đặt cả ba trong cùng `Column` theo đúng thứ tự thì test vị trí sẽ đạt.',
          ],
        },
        {
          id: 'c10-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Ảnh đại diện bấm được (có mô tả cho người khiếm thị)',
          prompt: 'Viết `AnhDaiDien(ten: String, onBam: () -> Unit, modifier: Modifier = Modifier)`:\n- một `Row` bấm được (dùng `Modifier.clickable`), bên trong có `Icon(Icons.Filled.Person, …)` với `contentDescription = "Ảnh đại diện của <ten>"`, rồi `Text(ten)`.\n- Bấm vào bất kỳ đâu trên hàng thì gọi `onBam`.\n- Thứ tự modifier: `clickable` trước, rồi `padding(8.dp)`, để vùng bấm gồm cả phần lề.',
          files: [{
            path: 'AnhDaiDien.kt',
            starter: PKG + 'import androidx.compose.foundation.clickable\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.Spacer\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.foundation.layout.width\nimport androidx.compose.material.icons.Icons\nimport androidx.compose.material.icons.filled.Person\nimport androidx.compose.material3.Icon\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun AnhDaiDien(ten: String, onBam: () -> Unit, modifier: Modifier = Modifier) {\n    Row(modifier) {\n        Text(ten)\n    }\n}\n',
            solution: PKG + 'import androidx.compose.foundation.clickable\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.Spacer\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.foundation.layout.width\nimport androidx.compose.material.icons.Icons\nimport androidx.compose.material.icons.filled.Person\nimport androidx.compose.material3.Icon\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun AnhDaiDien(ten: String, onBam: () -> Unit, modifier: Modifier = Modifier) {\n    Row(modifier.clickable(onClick = onBam).padding(8.dp)) {\n        Icon(Icons.Filled.Person, contentDescription = "Ảnh đại diện của $ten")\n        Spacer(Modifier.width(8.dp))\n        Text(ten)\n    }\n}\n',
          }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`icon có mô tả cho TalkBack\`() {
    compose.setContent { AnhDaiDien(ten = "An", onBam = {}) }
    compose.onNodeWithContentDescription("Ảnh đại diện của An").assertIsDisplayed()
  }

  @Test fun \`bấm vào tên cũng gọi onBam\`() {
    var bam = 0
    compose.setContent { AnhDaiDien(ten = "Bình", onBam = { bam++ }) }
    compose.onNodeWithText("Bình", useUnmergedTree = true).performClick()
    assertEquals(1, bam)
  }

  @Test fun \`icon nằm bên trái tên\`() {
    compose.setContent { AnhDaiDien(ten = "Chi", onBam = {}) }
    val icon = compose.onNodeWithContentDescription("Ảnh đại diện của Chi", useUnmergedTree = true).getBoundsInRoot().left
    val ten = compose.onNodeWithText("Chi", useUnmergedTree = true).getBoundsInRoot().left
    assertTrue(icon < ten)
  }
}
`,
          hints: [
            '`Row(modifier.clickable(onClick = onBam).padding(8.dp)) { … }`: nối tiếp vào `modifier` nhận từ tham số.',
            '`Icon(Icons.Filled.Person, contentDescription = "Ảnh đại diện của $ten")`, đặt trước `Text(ten)` trong Row.',
            'Thêm `Spacer(Modifier.width(8.dp))` giữa icon và chữ cho thoáng (không bắt buộc với test).',
          ],
        },
      ],
      quiz: [
        { q: 'Hàm @Composable trả về gì?', options: ['Không trả về gì (Unit); nó phát ra giao diện', 'Một View', 'Một chuỗi JSX', 'Một Activity'], answer: 0, explain: 'Composable mô tả UI; Compose lo việc vẽ.' },
        { q: '`Modifier.background(Color.Red).padding(16.dp)` khác `Modifier.padding(16.dp).background(Color.Red)` thế nào?', options: ['Cách 1 nền đỏ phủ cả phần lề; cách 2 nền đỏ nằm bên trong lề', 'Giống hệt nhau', 'Cách 2 lỗi biên dịch', 'Cách 1 không có lề'], answer: 0, explain: 'Modifier áp theo thứ tự, cái trước bọc cái sau.' },
        { q: 'Vì sao nên cho composable tham số `modifier: Modifier = Modifier`?', options: ['Để chỗ gọi tùy chỉnh lề, kích thước, vị trí từ bên ngoài', 'Bắt buộc, không có thì lỗi', 'Để chạy nhanh hơn', 'Để dùng được Preview'], answer: 0, explain: 'Giống nhận prop style từ cha trong React Native.' },
        { q: 'contentDescription của Icon dùng để làm gì?', options: ['Chữ cho trình đọc màn hình (TalkBack) và để test tìm phần tử', 'Hiện chú thích khi rê chuột', 'Đổi màu icon', 'Không có tác dụng'], answer: 0, explain: 'Icon thuần trang trí thì đặt contentDescription = null.' },
      ],
    },

    // ---------------------------------------------------------------- 10.2
    {
      id: 'c10-l02',
      title: 'Bố cục: Column, Row, Box, Spacer và weight',
      minutes: 35,
      prereq: ['c10-l01'],
      concepts: ['layout', 'row', 'column', 'box', 'weight', 'arrangement'],
      goals: [
        'Xếp phần tử theo chiều dọc, chiều ngang và chồng lên nhau',
        'Căn chỉnh bằng Arrangement, Alignment và chia chỗ bằng weight',
        'Viết hàm định dạng tiền dùng chung cho giao diện',
      ],
      sections: [
        {
          type: 'text',
          md: '**Ba bố cục cơ bản** (giống flexbox của React Native):\n- `Column`: xếp dọc, giống `<View>` mặc định (flexDirection column).\n- `Row`: xếp ngang, giống `flexDirection: "row"`.\n- `Box`: chồng lên nhau (phần tử sau nằm trên), giống `position: "absolute"` bên trong cha.\n\nCăn chỉnh:\n- Trục chính dùng **Arrangement**: `Column(verticalArrangement = Arrangement.spacedBy(8.dp))`, `Row(horizontalArrangement = Arrangement.SpaceBetween)`.\n- Trục phụ dùng **Alignment**: `Row(verticalAlignment = Alignment.CenterVertically)`.\n- `Modifier.weight(1f)` (chỉ dùng trong Row/Column) chiếm hết phần còn trống, giống `flex: 1`.\n- `Spacer(Modifier.height(8.dp))` tạo khoảng trống.',
        },
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: '<View style={{ flexDirection: "row", alignItems: "center" }}>\n  <Text style={{ flex: 1 }}>{title}</Text>\n  <Text>{amount}</Text>\n</View>',
          kt: 'Row(verticalAlignment = Alignment.CenterVertically) {\n    Text(tieuDe, Modifier.weight(1f))\n    Text(soTien)\n}',
        },
        {
          type: 'example',
          code: '@Composable\nfun HuyHieu(soMoi: Int) {\n    Box {\n        Icon(Icons.Filled.Notifications, contentDescription = "Thông báo")\n        if (soMoi > 0) {\n            // align chỉ có trong Box: đặt chấm đỏ ở góc trên phải\n            Text(\n                "$soMoi",\n                color = Color.White,\n                modifier = Modifier.align(Alignment.TopEnd)\n                    .background(Color.Red, CircleShape)\n                    .padding(horizontal = 4.dp)\n            )\n        }\n    }\n}',
        },
        {
          type: 'tip',
          md: 'Định dạng tiền: `String.format(Locale.US, "%,d", 25000)` cho `"25,000"`, rồi đổi dấu phẩy thành dấu chấm. Luôn ghi rõ `Locale` để kết quả giống nhau trên mọi máy (máy cài tiếng Việt và tiếng Anh dùng dấu ngăn nghìn khác nhau).',
        },
      ],
      exercises: [
        {
          id: 'c10-l02-e1',
          kind: 'android',
          level: 1,
          title: 'Dòng chi tiêu: tên bên trái, tiền bên phải',
          prompt: 'Viết hai phần:\n1. `dinhDangTien(soTien: Long): String`: `25000` → `"25.000 đ"`, `1500000` → `"1.500.000 đ"`, `0` → `"0 đ"`.\n2. `DongChiTieu(ten: String, soTien: Long, modifier: Modifier = Modifier)`: một `Row` canh giữa theo chiều dọc. Tên chiếm hết phần trống bên trái (`weight(1f)`), số tiền đã định dạng nằm sát bên phải.',
          files: [{
            path: 'DongChiTieu.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.fillMaxWidth\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Alignment\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\nimport java.util.Locale\n\nfun dinhDangTien(soTien: Long): String {\n    TODO()\n}\n\n@Composable\nfun DongChiTieu(ten: String, soTien: Long, modifier: Modifier = Modifier) {\n    // Row: tên (weight 1f) rồi số tiền\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.fillMaxWidth\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Alignment\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\nimport java.util.Locale\n\nfun dinhDangTien(soTien: Long): String =\n    String.format(Locale.US, "%,d", soTien).replace(\',\', \'.\') + " đ"\n\n@Composable\nfun DongChiTieu(ten: String, soTien: Long, modifier: Modifier = Modifier) {\n    Row(modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {\n        Text(ten, Modifier.weight(1f))\n        Text(dinhDangTien(soTien))\n    }\n}\n',
          }],
          testCode: TEST_HEAD + `import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`định dạng tiền có dấu chấm ngăn nghìn\`() {
    assertEquals("25.000 đ", dinhDangTien(25000))
    assertEquals("1.500.000 đ", dinhDangTien(1500000))
    assertEquals("0 đ", dinhDangTien(0))
  }

  @Test fun \`hiện tên và số tiền đã định dạng\`() {
    compose.setContent { DongChiTieu(ten = "Cà phê", soTien = 25000) }
    compose.onNodeWithText("Cà phê").assertIsDisplayed()
    compose.onNodeWithText("25.000 đ").assertIsDisplayed()
  }

  @Test fun \`số tiền nằm sát mép phải nhờ weight\`() {
    compose.setContent { DongChiTieu(ten = "Bún", soTien = 40000, modifier = Modifier.width(300.dp)) }
    val ten = compose.onNodeWithText("Bún").getBoundsInRoot()
    val tien = compose.onNodeWithText("40.000 đ").getBoundsInRoot()
    assertTrue("tên phải ở bên trái", ten.left < tien.left)
    assertTrue("số tiền phải sát mép phải (cách mép dưới 20dp)", tien.right > 300.dp - 20.dp)
  }
}
`,
          hints: [
            '`String.format(Locale.US, "%,d", soTien)` cho `"25,000"`; đổi dấu: `.replace(\',\', \'.\')`, rồi nối `" đ"`.',
            'Trong Row: `Text(ten, Modifier.weight(1f))` rồi `Text(dinhDangTien(soTien))`. weight đẩy số tiền ra mép phải.',
            'Row nên có `modifier.fillMaxWidth()` để chiếm hết bề ngang cha cho; `verticalAlignment = Alignment.CenterVertically`.',
          ],
        },
        {
          id: 'c10-l02-e2',
          kind: 'android',
          level: 2,
          title: 'Ô thống kê ngày học',
          prompt: 'Viết `ThongKeNgay(soBai: Int, soPhut: Int, modifier: Modifier = Modifier)`: một `Row` gồm **hai ô bằng nhau** (mỗi ô `weight(1f)`), cách nhau 8dp (`Arrangement.spacedBy(8.dp)`).\n- Ô trái là một `Column` có chữ lớn `"$soBai"` ở trên, chữ nhỏ `"bài"` ở dưới.\n- Ô phải tương tự với `"$soPhut"` và `"phút"`.\n\nViết thêm composable phụ `OSo(so: String, nhan: String, modifier: Modifier)` để khỏi lặp code.',
          files: [{
            path: 'ThongKeNgay.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Arrangement\nimport androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.fillMaxWidth\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Alignment\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun OSo(so: String, nhan: String, modifier: Modifier = Modifier) {\n    // Column: số lớn ở trên, nhãn ở dưới\n}\n\n@Composable\nfun ThongKeNgay(soBai: Int, soPhut: Int, modifier: Modifier = Modifier) {\n    // Row với hai OSo bằng nhau\n}\n\n@Preview(showBackground = true)\n@Composable\nfun ThongKeNgayPreview() {\n    MaterialTheme { ThongKeNgay(soBai = 3, soPhut = 75) }\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Arrangement\nimport androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.foundation.layout.fillMaxWidth\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Alignment\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.tooling.preview.Preview\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun OSo(so: String, nhan: String, modifier: Modifier = Modifier) {\n    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {\n        Text(so, style = MaterialTheme.typography.headlineMedium)\n        Text(nhan, style = MaterialTheme.typography.labelMedium)\n    }\n}\n\n@Composable\nfun ThongKeNgay(soBai: Int, soPhut: Int, modifier: Modifier = Modifier) {\n    Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {\n        OSo("$soBai", "bài", Modifier.weight(1f))\n        OSo("$soPhut", "phút", Modifier.weight(1f))\n    }\n}\n\n@Preview(showBackground = true)\n@Composable\nfun ThongKeNgayPreview() {\n    MaterialTheme { ThongKeNgay(soBai = 3, soPhut = 75) }\n}\n',
          }],
          preview: 'vn.tramhoc.lab.bai.ThongKeNgayKt.ThongKeNgayPreview',
          testCode: TEST_HEAD + `import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`hiện đủ số và nhãn\`() {
    compose.setContent { ThongKeNgay(soBai = 3, soPhut = 75) }
    listOf("3", "bài", "75", "phút").forEach { compose.onNodeWithText(it).assertIsDisplayed() }
  }

  @Test fun \`số nằm trên nhãn trong cùng một ô\`() {
    compose.setContent { ThongKeNgay(soBai = 4, soPhut = 90) }
    assertTrue(compose.onNodeWithText("4").getBoundsInRoot().bottom <= compose.onNodeWithText("bài").getBoundsInRoot().top)
  }

  @Test fun \`hai ô chia đôi bề ngang\`() {
    compose.setContent { ThongKeNgay(soBai = 1, soPhut = 20, modifier = Modifier.width(308.dp)) }
    val nhanBai = compose.onNodeWithText("bài").getBoundsInRoot()
    val nhanPhut = compose.onNodeWithText("phút").getBoundsInRoot()
    // tâm nhãn trái nằm ở nửa trái, tâm nhãn phải ở nửa phải
    assertTrue((nhanBai.left + nhanBai.right) / 2 < 154.dp)
    assertTrue((nhanPhut.left + nhanPhut.right) / 2 > 154.dp)
  }
}
`,
          hints: [
            '`OSo`: `Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) { Text(so, …); Text(nhan, …) }`.',
            '`ThongKeNgay`: `Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { … }`.',
            'Gọi `OSo("$soBai", "bài", Modifier.weight(1f))`: `weight` chỉ gọi được bên trong Row/Column nên phải truyền từ chỗ gọi vào.',
          ],
        },
      ],
      quiz: [
        { q: 'Trong Compose, cái gì tương đương `flex: 1` của React Native?', options: ['Modifier.weight(1f) bên trong Row/Column', 'Modifier.fillMaxSize()', 'Spacer()', 'Arrangement.Center'], answer: 0, explain: 'weight chia phần trống còn lại theo tỉ lệ.' },
        { q: 'Muốn đặt chấm đỏ đè lên góc icon thì dùng gì?', options: ['Box và Modifier.align(Alignment.TopEnd)', 'Row', 'Column', 'LazyColumn'], answer: 0, explain: 'Box xếp chồng, align chọn vị trí trong Box.' },
        { q: 'Vì sao format tiền nên ghi rõ Locale?', options: ['Dấu ngăn nghìn khác nhau theo ngôn ngữ máy, ghi rõ để kết quả ổn định', 'Locale làm code nhanh hơn', 'Không ghi thì lỗi biên dịch', 'Để hiện chữ "đ"'], answer: 0, explain: 'Máy tiếng Việt có thể ra "25.000", máy tiếng Anh ra "25,000".' },
      ],
    },

    // ---------------------------------------------------------------- 10.3
    {
      id: 'c10-l03',
      title: 'State: remember, mutableStateOf và nâng state lên cha',
      minutes: 40,
      prereq: ['c10-l02'],
      concepts: ['state', 'remember', 'recomposition', 'state-hoisting', 'remember-saveable', 'text-field'],
      goals: [
        'Giữ state trong composable bằng remember { mutableStateOf(…) }',
        'Hiểu khi nào giao diện vẽ lại (recomposition)',
        'Nâng state lên cha (state hoisting) để composable con dễ dùng lại và dễ test',
      ],
      sections: [
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: 'const [count, setCount] = useState(0);\n\n<Button title="+" onPress={() => setCount(count + 1)} />\n<Text>{count}</Text>',
          kt: 'var dem by remember { mutableIntStateOf(0) }\n\nButton(onClick = { dem++ }) { Text("+") }\nText("$dem")',
        },
        {
          type: 'text',
          md: '**Hai phần của state trong Compose:**\n- `mutableStateOf(giaTri)` (hoặc `mutableIntStateOf` cho số nguyên) tạo một ô giá trị **được theo dõi**: đọc nó trong composable thì Compose ghi nhớ; đổi giá trị thì những composable đã đọc sẽ được vẽ lại.\n- `remember { … }` giữ ô đó **qua các lần vẽ lại**. Thiếu `remember` thì mỗi lần vẽ lại sẽ tạo ô mới về 0, giống khai báo biến thường trong hàm component React.\n\n`by` (delegated property, Phần 1) cho phép dùng `dem` như biến thường thay vì `dem.value`. Cần import `androidx.compose.runtime.getValue` và `setValue`.\n\n`remember` mất khi xoay màn hình (Activity tạo lại). Dùng `rememberSaveable { … }` để giữ qua xoay màn hình, với kiểu đơn giản (số, chuỗi, Boolean).',
        },
        {
          type: 'text',
          md: '**State hoisting (nâng state lên cha).** Composable "có state" khó dùng lại và khó test. Cách chuẩn: tách thành composable **không state** nhận `giaTri` và `onDoi: (T) -> Unit`, còn state nằm ở cha. Giống "controlled component" trong React: `<TextInput value={text} onChangeText={setText} />`.\n\nQuy tắc: state đặt ở **cha chung thấp nhất** của mọi chỗ cần đọc hoặc sửa nó. Dữ liệu đi xuống (tham số), sự kiện đi lên (lambda). Chương 11 sẽ nâng tiếp state lên ViewModel.',
        },
        {
          type: 'example',
          code: '// Không state: dễ test, dễ dùng lại\n@Composable\nfun OTimKiem(tuKhoa: String, onDoiTuKhoa: (String) -> Unit, modifier: Modifier = Modifier) {\n    OutlinedTextField(\n        value = tuKhoa,\n        onValueChange = onDoiTuKhoa,     // người dùng gõ → báo lên cha\n        label = { Text("Tìm bài học") },\n        singleLine = true,\n        modifier = modifier,\n    )\n}\n\n// Có state: giữ từ khóa và lọc danh sách\n@Composable\nfun ManHinhTimKiem(tatCa: List<String>) {\n    var tuKhoa by rememberSaveable { mutableStateOf("") }\n    val ketQua = tatCa.filter { it.contains(tuKhoa, ignoreCase = true) }\n    Column {\n        OTimKiem(tuKhoa, onDoiTuKhoa = { tuKhoa = it })\n        ketQua.forEach { Text(it) }\n    }\n}',
        },
        {
          type: 'warn',
          md: 'Đừng sửa state trực tiếp trong thân composable (ngoài lambda sự kiện), ví dụ viết `dem++` ngay trong hàm: mỗi lần vẽ lại sẽ tăng tiếp, tạo vòng lặp vẽ lại vô tận. Chỉ đổi state trong `onClick`, `onValueChange`, hoặc trong effect (chương sau).',
        },
      ],
      exercises: [
        {
          id: 'c10-l03-e1',
          kind: 'android',
          level: 1,
          title: 'Bộ đếm ly nước (không xuống dưới 0)',
          prompt: 'Viết `BoDemNuoc()` có state riêng:\n- dòng chữ `"Đã uống <n> ly"` (ban đầu `"Đã uống 0 ly"`)\n- nút `"+1 ly"` tăng n\n- nút `"Bớt 1"` giảm n nhưng **không xuống dưới 0**; khi n = 0 thì nút này bị vô hiệu (`enabled = false`)\n- dùng `rememberSaveable` để xoay máy không mất.',
          files: [{
            path: 'BoDemNuoc.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.OutlinedButton\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.saveable.rememberSaveable\nimport androidx.compose.runtime.setValue\n\n@Composable\nfun BoDemNuoc() {\n    val soLy = 0 // sửa: dùng state\n    Column {\n        Text("Đã uống $soLy ly")\n        Row {\n            Button(onClick = { }) { Text("+1 ly") }\n            OutlinedButton(onClick = { }) { Text("Bớt 1") }\n        }\n    }\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.Row\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.OutlinedButton\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.saveable.rememberSaveable\nimport androidx.compose.runtime.setValue\n\n@Composable\nfun BoDemNuoc() {\n    var soLy by rememberSaveable { mutableIntStateOf(0) }\n    Column {\n        Text("Đã uống $soLy ly")\n        Row {\n            Button(onClick = { soLy++ }) { Text("+1 ly") }\n            OutlinedButton(onClick = { if (soLy > 0) soLy-- }, enabled = soLy > 0) { Text("Bớt 1") }\n        }\n    }\n}\n',
          }],
          testCode: TEST_HEAD + `import androidx.compose.ui.test.junit4.StateRestorationTester

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`bấm +1 ly ba lần\`() {
    compose.setContent { BoDemNuoc() }
    compose.onNodeWithText("Đã uống 0 ly").assertIsDisplayed()
    repeat(3) { compose.onNodeWithText("+1 ly").performClick() }
    compose.onNodeWithText("Đã uống 3 ly").assertIsDisplayed()
  }

  @Test fun \`bớt 1 và không xuống dưới 0\`() {
    compose.setContent { BoDemNuoc() }
    compose.onNodeWithText("Bớt 1").assertIsNotEnabled()
    compose.onNodeWithText("+1 ly").performClick()
    compose.onNodeWithText("Bớt 1").assertIsEnabled().performClick()
    compose.onNodeWithText("Đã uống 0 ly").assertIsDisplayed()
    compose.onNodeWithText("Bớt 1").assertIsNotEnabled()
  }

  @Test fun \`xoay màn hình không mất số ly\`() {
    val tester = StateRestorationTester(compose)
    tester.setContent { BoDemNuoc() }
    repeat(2) { compose.onNodeWithText("+1 ly").performClick() }
    tester.emulateSavedInstanceStateRestore()
    compose.onNodeWithText("Đã uống 2 ly").assertIsDisplayed()
  }
}
`,
          hints: [
            '`var soLy by rememberSaveable { mutableIntStateOf(0) }`. Import getValue và setValue đã có sẵn.',
            'Nút bớt: `OutlinedButton(onClick = { if (soLy > 0) soLy-- }, enabled = soLy > 0) { … }`.',
            'Nếu test xoay màn hình sai: kiểm tra bạn dùng `rememberSaveable` chứ không phải `remember`.',
          ],
        },
        {
          id: 'c10-l03-e2',
          kind: 'android',
          level: 2,
          title: 'Tìm bài học: ô nhập không state + màn hình có state',
          prompt: 'Viết hai composable theo kiểu nâng state lên cha:\n1. `OTimKiem(tuKhoa: String, onDoiTuKhoa: (String) -> Unit, modifier: Modifier = Modifier)`: một `OutlinedTextField` **không có state riêng**, có `label` là `"Tìm bài học"` và `Modifier.testTag("oTimKiem")` (nối vào `modifier`).\n2. `ManHinhTimKiem(tatCa: List<String>)`: giữ `tuKhoa` bằng state, hiện `OTimKiem` và bên dưới là các bài có chứa từ khóa (không phân biệt hoa thường), mỗi bài một `Text`. Không có bài nào khớp thì hiện `"Không tìm thấy bài nào"`.',
          files: [{
            path: 'TimKiem.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.material3.OutlinedTextField\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableStateOf\nimport androidx.compose.runtime.saveable.rememberSaveable\nimport androidx.compose.runtime.setValue\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\n\n@Composable\nfun OTimKiem(tuKhoa: String, onDoiTuKhoa: (String) -> Unit, modifier: Modifier = Modifier) {\n    TODO()\n}\n\n@Composable\nfun ManHinhTimKiem(tatCa: List<String>) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.material3.OutlinedTextField\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableStateOf\nimport androidx.compose.runtime.saveable.rememberSaveable\nimport androidx.compose.runtime.setValue\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\n\n@Composable\nfun OTimKiem(tuKhoa: String, onDoiTuKhoa: (String) -> Unit, modifier: Modifier = Modifier) {\n    OutlinedTextField(\n        value = tuKhoa,\n        onValueChange = onDoiTuKhoa,\n        label = { Text("Tìm bài học") },\n        singleLine = true,\n        modifier = modifier.testTag("oTimKiem"),\n    )\n}\n\n@Composable\nfun ManHinhTimKiem(tatCa: List<String>) {\n    var tuKhoa by rememberSaveable { mutableStateOf("") }\n    val ketQua = tatCa.filter { it.contains(tuKhoa, ignoreCase = true) }\n    Column {\n        OTimKiem(tuKhoa, onDoiTuKhoa = { tuKhoa = it })\n        if (ketQua.isEmpty()) Text("Không tìm thấy bài nào")\n        else ketQua.forEach { Text(it) }\n    }\n}\n',
          }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
  private val ds = listOf("Null safety", "Collection và lambda", "Coroutines", "Flow")

  @Test fun \`OTimKiem không tự giữ state, gõ chữ chỉ báo lên cha\`() {
    var nhan = ""
    compose.setContent { OTimKiem(tuKhoa = "", onDoiTuKhoa = { nhan = it }) }
    compose.onNodeWithTag("oTimKiem").performTextInput("ko")
    assertEquals("ko", nhan)
  }

  @Test fun \`chưa gõ thì hiện mọi bài\`() {
    compose.setContent { ManHinhTimKiem(ds) }
    ds.forEach { compose.onNodeWithText(it).assertIsDisplayed() }
  }

  @Test fun \`gõ từ khóa thì lọc, không phân biệt hoa thường\`() {
    compose.setContent { ManHinhTimKiem(ds) }
    compose.onNodeWithTag("oTimKiem").performTextInput("CO")
    compose.onNodeWithText("Coroutines").assertIsDisplayed()
    compose.onNodeWithText("Collection và lambda").assertIsDisplayed()
    compose.onNodeWithText("Flow").assertDoesNotExist()
  }

  @Test fun \`không khớp bài nào thì báo\`() {
    compose.setContent { ManHinhTimKiem(ds) }
    compose.onNodeWithTag("oTimKiem").performTextInput("swift")
    compose.onNodeWithText("Không tìm thấy bài nào").assertIsDisplayed()
  }
}
`,
          hints: [
            '`OTimKiem` chỉ việc truyền: `OutlinedTextField(value = tuKhoa, onValueChange = onDoiTuKhoa, label = { Text("Tìm bài học") }, modifier = modifier.testTag("oTimKiem"))`.',
            'Trong `ManHinhTimKiem`: `var tuKhoa by rememberSaveable { mutableStateOf("") }` và `OTimKiem(tuKhoa, onDoiTuKhoa = { tuKhoa = it })`.',
            'Lọc: `tatCa.filter { it.contains(tuKhoa, ignoreCase = true) }`; danh sách rỗng thì hiện câu báo, ngược lại `forEach { Text(it) }`.',
          ],
        },
      ],
      quiz: [
        { q: 'Viết `var dem by mutableIntStateOf(0)` mà thiếu remember thì sao?', options: ['Mỗi lần vẽ lại dem quay về 0', 'Lỗi biên dịch', 'Chạy bình thường', 'App crash'], answer: 0, explain: 'remember giữ giá trị qua các lần recomposition.' },
        { q: 'Khác nhau giữa remember và rememberSaveable?', options: ['rememberSaveable giữ được qua xoay màn hình (Activity tạo lại)', 'remember nhanh hơn nên luôn dùng remember', 'rememberSaveable chỉ dùng cho chuỗi', 'Không khác'], answer: 0, explain: 'rememberSaveable lưu vào Bundle như savedInstanceState.' },
        { q: 'State hoisting giống khái niệm nào của React?', options: ['Controlled component: value + onChange từ cha', 'useEffect', 'Context', 'Redux middleware'], answer: 0, explain: 'Dữ liệu đi xuống, sự kiện đi lên.' },
        { q: 'Đặt `dem++` thẳng trong thân composable (không trong onClick) gây ra gì?', options: ['Vẽ lại liên tục không dừng', 'Đếm đúng số lần bấm', 'Không có gì', 'Lỗi biên dịch'], answer: 0, explain: 'Đổi state khi đang vẽ kích hoạt vẽ lại, lại đổi state...' },
      ],
    },

    // ---------------------------------------------------------------- 10.4
    {
      id: 'c10-l04',
      title: 'Danh sách với LazyColumn',
      minutes: 35,
      prereq: ['c10-l03'],
      concepts: ['lazy-column', 'items-key', 'empty-state', 'list-ui'],
      goals: [
        'Hiện danh sách dài hiệu quả bằng LazyColumn và items(key = …)',
        'Xử lý trạng thái rỗng và bấm vào từng dòng',
        'Chèn tiêu đề nhóm trong danh sách',
      ],
      sections: [
        {
          type: 'compare',
          tsLabel: 'React Native',
          ktLabel: 'Android (Compose)',
          ts: '<FlatList\n  data={lessons}\n  keyExtractor={l => l.id}\n  renderItem={({ item }) => <LessonRow lesson={item} />}\n  ListEmptyComponent={<Text>Chưa có bài</Text>}\n/>',
          kt: 'if (dsBai.isEmpty()) Text("Chưa có bài")\nelse LazyColumn {\n    items(dsBai, key = { it.id }) { bai ->\n        DongBai(bai)\n    }\n}',
        },
        {
          type: 'text',
          md: '`Column` + `forEach` vẽ **tất cả** phần tử dù đang khuất màn hình: ổn với 10 dòng, chậm với 1000 dòng. `LazyColumn` (giống `FlatList`) chỉ vẽ phần đang thấy và tái sử dụng khi cuộn.\n\nBên trong `LazyColumn { … }` không gọi composable trực tiếp mà dùng DSL:\n- `item { … }`: một phần tử (tiêu đề, chân trang)\n- `items(danhSach, key = { it.id }) { pt -> … }`: mỗi phần tử một dòng. `key` giống `keyExtractor`, giúp Compose giữ đúng state từng dòng khi thêm/xóa/sắp xếp.\n- `contentPadding`, `verticalArrangement = Arrangement.spacedBy(8.dp)` để chỉnh khoảng cách.\n\nLưu ý import: `androidx.compose.foundation.lazy.items` (hàm mở rộng), nếu thiếu sẽ báo lỗi kiểu không khớp rất khó hiểu.',
        },
        {
          type: 'example',
          code: 'data class Bai(val id: String, val ten: String, val chuong: String, val xong: Boolean)\n\n@Composable\nfun DanhSachTheoChuong(ds: List<Bai>) {\n    val nhom = ds.groupBy { it.chuong }          // Map<String, List<Bai>>, giữ thứ tự xuất hiện\n    LazyColumn(contentPadding = PaddingValues(16.dp)) {\n        nhom.forEach { (chuong, cacBai) ->\n            item(key = "tieu-de-$chuong") {\n                Text(chuong, style = MaterialTheme.typography.titleSmall)\n            }\n            items(cacBai, key = { it.id }) { bai ->\n                Text((if (bai.xong) "✓ " else "") + bai.ten)\n            }\n        }\n    }\n}',
        },
      ],
      exercises: [
        {
          id: 'c10-l04-e1',
          kind: 'android',
          level: 1,
          title: 'Danh sách bài học bấm được',
          prompt: 'Viết `DanhSachBai(ds: List<Bai>, onChon: (Bai) -> Unit)` (lớp `Bai` cho sẵn):\n- danh sách rỗng: chỉ hiện `"Chưa có bài nào"`\n- ngược lại: `LazyColumn` với `Modifier.testTag("dsBai")`, mỗi bài một dòng bấm được hiện `bai.ten`; bài đã xong thì thêm `" ✓"` vào cuối tên (ví dụ `"Flow ✓"`)\n- bấm một dòng thì gọi `onChon(bai)`\n- dùng `key = { it.id }`.',
          files: [{
            path: 'DanhSachBai.kt',
            starter: PKG + 'import androidx.compose.foundation.clickable\nimport androidx.compose.foundation.layout.fillMaxWidth\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.foundation.lazy.LazyColumn\nimport androidx.compose.foundation.lazy.items\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun DanhSachBai(ds: List<Bai>, onChon: (Bai) -> Unit) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.clickable\nimport androidx.compose.foundation.layout.fillMaxWidth\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.foundation.lazy.LazyColumn\nimport androidx.compose.foundation.lazy.items\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun DanhSachBai(ds: List<Bai>, onChon: (Bai) -> Unit) {\n    if (ds.isEmpty()) {\n        Text("Chưa có bài nào", Modifier.padding(16.dp))\n        return\n    }\n    LazyColumn(Modifier.testTag("dsBai")) {\n        items(ds, key = { it.id }) { bai ->\n            Text(\n                bai.ten + if (bai.xong) " ✓" else "",\n                Modifier.fillMaxWidth().clickable { onChon(bai) }.padding(16.dp),\n            )\n        }\n    }\n}\n',
          }],
          support: [{ path: 'Bai.kt', code: PKG + 'data class Bai(val id: String, val ten: String, val xong: Boolean = false)\n' }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`danh sách rỗng thì báo\`() {
    compose.setContent { DanhSachBai(emptyList(), onChon = {}) }
    compose.onNodeWithText("Chưa có bài nào").assertIsDisplayed()
  }

  @Test fun \`hiện tên bài, bài xong có dấu tích\`() {
    compose.setContent { DanhSachBai(listOf(Bai("a", "Flow", xong = true), Bai("b", "Room")), onChon = {}) }
    compose.onNodeWithText("Flow ✓").assertIsDisplayed()
    compose.onNodeWithText("Room").assertIsDisplayed()
  }

  @Test fun \`bấm dòng thì gửi đúng bài lên\`() {
    var chon: Bai? = null
    val ds = listOf(Bai("a", "Flow"), Bai("b", "Room"))
    compose.setContent { DanhSachBai(ds, onChon = { chon = it }) }
    compose.onNodeWithText("Room").performClick()
    assertEquals("b", chon?.id)
  }

  @Test fun \`danh sách dài vẫn cuộn tới được bài cuối\`() {
    val ds = (1..200).map { Bai("id$it", "Bài số $it") }
    compose.setContent { DanhSachBai(ds, onChon = {}) }
    compose.onNodeWithTag("dsBai").performScrollToIndex(199)
    compose.onNodeWithText("Bài số 200").assertIsDisplayed()
  }
}
`,
          hints: [
            'Rỗng: `if (ds.isEmpty()) { Text("Chưa có bài nào"); return }`. Composable trả Unit nên `return` sớm được.',
            '`LazyColumn(Modifier.testTag("dsBai")) { items(ds, key = { it.id }) { bai -> … } }`.',
            'Mỗi dòng: `Text(bai.ten + if (bai.xong) " ✓" else "", Modifier.fillMaxWidth().clickable { onChon(bai) }.padding(16.dp))`.',
          ],
        },
        {
          id: 'c10-l04-e2',
          kind: 'android',
          level: 2,
          title: 'Danh sách chi tiêu nhóm theo ngày',
          prompt: 'Viết `ChiTieuTheoNgay(ds: List<KhoanChi>)` (lớp `KhoanChi` cho sẵn):\n- nhóm theo `ngay`, **ngày mới nhất ở trên** (ngày dạng `yyyy-MM-dd` nên so sánh chuỗi là đúng)\n- mỗi nhóm có một dòng tiêu đề dạng `"2026-11-28 · 65.000 đ"` (ngày và tổng tiền của ngày đó, dùng `dinhDangTien` cho sẵn), rồi tới các khoản: dòng `"<tên>: <tiền>"` như `"Cà phê: 25.000 đ"`\n- dùng `LazyColumn` với `Modifier.testTag("dsChi")`, `item(key = …)` cho tiêu đề và `items(…, key = { it.id })` cho các khoản.',
          files: [{
            path: 'ChiTieuTheoNgay.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.padding\nimport androidx.compose.foundation.lazy.LazyColumn\nimport androidx.compose.foundation.lazy.items\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun ChiTieuTheoNgay(ds: List<KhoanChi>) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.padding\nimport androidx.compose.foundation.lazy.LazyColumn\nimport androidx.compose.foundation.lazy.items\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun ChiTieuTheoNgay(ds: List<KhoanChi>) {\n    val theoNgay = ds.groupBy { it.ngay }.toSortedMap(compareByDescending { it })\n    LazyColumn(Modifier.testTag("dsChi")) {\n        theoNgay.forEach { (ngay, cacKhoan) ->\n            item(key = "ngay-$ngay") {\n                Text(\n                    "$ngay · ${dinhDangTien(cacKhoan.sumOf { it.soTien })}",\n                    style = MaterialTheme.typography.titleSmall,\n                    modifier = Modifier.padding(top = 12.dp, bottom = 4.dp),\n                )\n            }\n            items(cacKhoan, key = { it.id }) { k ->\n                Text("${k.ten}: ${dinhDangTien(k.soTien)}")\n            }\n        }\n    }\n}\n'.replace(/\$\{/g, '${'),
          }],
          support: [{ path: 'KhoanChi.kt', code: PKG + 'import java.util.Locale\n\ndata class KhoanChi(val id: Long, val ngay: String, val ten: String, val soTien: Long)\n\nfun dinhDangTien(soTien: Long): String =\n    String.format(Locale.US, "%,d", soTien).replace(\',\', \'.\') + " đ"\n' }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()
  private val ds = listOf(
    KhoanChi(1, "2026-11-27", "Bún bò", 40000),
    KhoanChi(2, "2026-11-28", "Cà phê", 25000),
    KhoanChi(3, "2026-11-28", "Bánh mì", 15000),
  )

  @Test fun \`tiêu đề ngày kèm tổng tiền\`() {
    compose.setContent { ChiTieuTheoNgay(ds) }
    compose.onNodeWithText("2026-11-28 · 40.000 đ").assertIsDisplayed()
    compose.onNodeWithText("2026-11-27 · 40.000 đ").assertIsDisplayed()
  }

  @Test fun \`mỗi khoản một dòng tên, tiền\`() {
    compose.setContent { ChiTieuTheoNgay(ds) }
    compose.onNodeWithText("Cà phê: 25.000 đ").assertIsDisplayed()
    compose.onNodeWithText("Bún bò: 40.000 đ").assertIsDisplayed()
  }

  @Test fun \`ngày mới nhất ở trên\`() {
    compose.setContent { ChiTieuTheoNgay(ds) }
    val moi = compose.onNodeWithText("2026-11-28 · 40.000 đ").getBoundsInRoot().top
    val cu = compose.onNodeWithText("2026-11-27 · 40.000 đ").getBoundsInRoot().top
    assertTrue(moi < cu)
  }
}
`,
          hints: [
            'Nhóm và sắp: `ds.groupBy { it.ngay }.toSortedMap(compareByDescending { it })`.',
            'Trong `LazyColumn { … }` lặp `forEach { (ngay, cacKhoan) -> item(key = "ngay-$ngay") { … }; items(cacKhoan, key = { it.id }) { … } }`.',
            'Tổng tiền ngày: `cacKhoan.sumOf { it.soTien }`, rồi đưa vào `dinhDangTien`.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao dùng LazyColumn thay vì Column + forEach cho danh sách 1000 dòng?', options: ['LazyColumn chỉ vẽ phần đang thấy, cuộn mượt và tốn ít bộ nhớ', 'Column không hiện được chữ', 'LazyColumn tự sắp xếp', 'Column không cuộn được nên crash'], answer: 0, explain: 'Giống FlatList so với ScrollView + map.' },
        { q: '`key = { it.id }` trong items để làm gì?', options: ['Giúp Compose nhận ra từng dòng khi thêm/xóa/sắp xếp, giữ đúng state', 'Sắp xếp theo id', 'Bắt buộc, không có thì lỗi', 'Để tìm kiếm'], answer: 0, explain: 'Giống keyExtractor của FlatList.' },
        { q: 'Trong khối `LazyColumn { … }`, muốn thêm một tiêu đề ở đầu danh sách thì dùng gì?', options: ['item { Text("Tiêu đề") }', 'Text("Tiêu đề") trực tiếp', 'header = Text(...)', 'Column { }'], answer: 0, explain: 'Khối LazyColumn là DSL; phải bọc composable trong item/items.' },
      ],
    },

    // ---------------------------------------------------------------- 10.5
    {
      id: 'c10-l05',
      title: 'Theme, Material 3 và chế độ tối',
      minutes: 30,
      prereq: ['c10-l04'],
      concepts: ['material3', 'theme', 'color-scheme', 'dark-mode', 'typography'],
      goals: [
        'Dùng màu và kiểu chữ từ MaterialTheme thay vì ghi cứng',
        'Viết theme riêng của app với bảng màu sáng và tối',
        'Theo chế độ tối của hệ thống bằng isSystemInDarkTheme()',
      ],
      sections: [
        {
          type: 'text',
          md: '**Material 3** là hệ thiết kế của Google; Compose có sẵn bộ component theo chuẩn này (Button, Card, TopAppBar…). Mọi component đọc màu và chữ từ **MaterialTheme**:\n- `MaterialTheme.colorScheme.primary`, `.surface`, `.onSurface`, `.error`…: các "vai trò màu". `onX` là màu chữ đặt trên nền X.\n- `MaterialTheme.typography.titleLarge`, `.bodyMedium`, `.labelSmall`…\n\nVì vậy **đừng ghi cứng** `Color(0xFF000000)` trong component: khi đổi sang chế độ tối, chữ đen trên nền tối sẽ không đọc được. Dùng vai trò màu thì theme tự đổi.\n\nProject mới tạo có sẵn `ui/theme/Theme.kt` với hàm `XinChaoTheme { … }` bọc toàn bộ app trong `setContent`.',
        },
        {
          type: 'example',
          code: 'private val MauSang = lightColorScheme(primary = Color(0xFF2E6B4F), secondary = Color(0xFFB7791F))\nprivate val MauToi = darkColorScheme(primary = Color(0xFF8FD3AE), secondary = Color(0xFFF2C46D))\n\n@Composable\nfun TramHocTheme(\n    darkTheme: Boolean = isSystemInDarkTheme(),   // mặc định theo hệ thống\n    content: @Composable () -> Unit,\n) {\n    MaterialTheme(\n        colorScheme = if (darkTheme) MauToi else MauSang,\n        content = content,\n    )\n}\n\n// Dùng trong component:\nText("Tiến độ", color = MaterialTheme.colorScheme.primary)',
        },
        {
          type: 'tip',
          md: 'Android 12+ có **màu động (dynamic color)** lấy theo hình nền của máy: `dynamicLightColorScheme(context)`. Template của Android Studio đã bật sẵn tùy chọn này. Với app có màu thương hiệu riêng, nhiều công ty tắt màu động để giữ nhận diện.\n\nXem nhanh hai chế độ: `@Preview(uiMode = Configuration.UI_MODE_NIGHT_YES)` tạo preview chế độ tối.',
        },
      ],
      exercises: [
        {
          id: 'c10-l05-e1',
          kind: 'android',
          level: 2,
          title: 'Theme Trạm học sáng và tối',
          prompt: 'Viết `TramHocTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit)`:\n- chế độ sáng dùng `lightColorScheme(primary = MAU_CHINH_SANG)`\n- chế độ tối dùng `darkColorScheme(primary = MAU_CHINH_TOI)`\n- bọc `content` trong `MaterialTheme(colorScheme = …)`.\n\nHai hằng màu đã cho sẵn trong file.',
          files: [{
            path: 'TramHocTheme.kt',
            starter: PKG + 'import androidx.compose.foundation.isSystemInDarkTheme\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.darkColorScheme\nimport androidx.compose.material3.lightColorScheme\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.graphics.Color\n\nval MAU_CHINH_SANG = Color(0xFF2E6B4F)\nval MAU_CHINH_TOI = Color(0xFF8FD3AE)\n\n@Composable\nfun TramHocTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {\n    content()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.isSystemInDarkTheme\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.darkColorScheme\nimport androidx.compose.material3.lightColorScheme\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.graphics.Color\n\nval MAU_CHINH_SANG = Color(0xFF2E6B4F)\nval MAU_CHINH_TOI = Color(0xFF8FD3AE)\n\nprivate val BangSang = lightColorScheme(primary = MAU_CHINH_SANG)\nprivate val BangToi = darkColorScheme(primary = MAU_CHINH_TOI)\n\n@Composable\nfun TramHocTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {\n    MaterialTheme(colorScheme = if (darkTheme) BangToi else BangSang, content = content)\n}\n',
          }],
          testCode: TEST_HEAD + `import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.graphics.Color

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`chế độ sáng dùng màu chính sáng\`() {
    var mau = Color.Unspecified
    compose.setContent { TramHocTheme(darkTheme = false) { mau = MaterialTheme.colorScheme.primary } }
    compose.waitForIdle()
    assertEquals(MAU_CHINH_SANG, mau)
  }

  @Test fun \`chế độ tối dùng màu chính tối\`() {
    var mau = Color.Unspecified
    var nen = Color.Unspecified
    compose.setContent { TramHocTheme(darkTheme = true) { mau = MaterialTheme.colorScheme.primary; nen = MaterialTheme.colorScheme.background } }
    compose.waitForIdle()
    assertEquals(MAU_CHINH_TOI, mau)
    assertTrue("nền chế độ tối phải tối", nen.red < 0.3f && nen.green < 0.3f && nen.blue < 0.3f)
  }
}
`,
          hints: [
            'Tạo hai bảng: `lightColorScheme(primary = MAU_CHINH_SANG)` và `darkColorScheme(primary = MAU_CHINH_TOI)`.',
            '`MaterialTheme(colorScheme = if (darkTheme) bangToi else bangSang, content = content)`.',
            '`darkColorScheme` đã có sẵn nền tối mặc định, bạn chỉ cần đổi `primary`.',
          ],
        },
        {
          id: 'c10-l05-e2',
          kind: 'android',
          level: 2,
          title: 'Thẻ cảnh báo ngân sách dùng màu theo vai trò',
          prompt: 'Viết `TheNganSach(daChi: Long, nganSach: Long, modifier: Modifier = Modifier)` dùng `Card` của Material 3:\n- hiện `"Đã chi <x> / <y>"` (dùng `dinhDangTien` cho sẵn), ví dụ `"Đã chi 900.000 đ / 1.000.000 đ"`\n- nếu `daChi > nganSach` thì thêm dòng `"Vượt ngân sách!"` và thẻ dùng màu `MaterialTheme.colorScheme.errorContainer`; ngược lại dùng `surfaceVariant`\n- viết hàm thuần `vuotNganSach(daChi: Long, nganSach: Long): Boolean` để dùng cho điều kiện trên.\n\nThẻ cần `Modifier.testTag("theNganSach")` nối vào `modifier`.',
          files: [{
            path: 'TheNganSach.kt',
            starter: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Card\nimport androidx.compose.material3.CardDefaults\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.compose.ui.unit.dp\n\nfun vuotNganSach(daChi: Long, nganSach: Long): Boolean = TODO()\n\n@Composable\nfun TheNganSach(daChi: Long, nganSach: Long, modifier: Modifier = Modifier) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Card\nimport androidx.compose.material3.CardDefaults\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.platform.testTag\nimport androidx.compose.ui.unit.dp\n\nfun vuotNganSach(daChi: Long, nganSach: Long): Boolean = daChi > nganSach\n\n@Composable\nfun TheNganSach(daChi: Long, nganSach: Long, modifier: Modifier = Modifier) {\n    val vuot = vuotNganSach(daChi, nganSach)\n    val nen = if (vuot) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.surfaceVariant\n    Card(modifier.testTag("theNganSach"), colors = CardDefaults.cardColors(containerColor = nen)) {\n        Column(Modifier.padding(16.dp)) {\n            Text("Đã chi ${dinhDangTien(daChi)} / ${dinhDangTien(nganSach)}")\n            if (vuot) Text("Vượt ngân sách!", color = MaterialTheme.colorScheme.onErrorContainer)\n        }\n    }\n}\n',
          }],
          support: [{ path: 'DinhDangTien.kt', code: PKG + 'import java.util.Locale\n\nfun dinhDangTien(soTien: Long): String =\n    String.format(Locale.US, "%,d", soTien).replace(\',\', \'.\') + " đ"\n' }],
          testCode: TEST_HEAD + `
@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @get:Rule val compose = createComposeRule()

  @Test fun \`vượt ngân sách khi chi nhiều hơn, bằng thì chưa vượt\`() {
    assertTrue(vuotNganSach(1_100_000, 1_000_000))
    assertFalse(vuotNganSach(1_000_000, 1_000_000))
  }

  @Test fun \`chưa vượt, hiện số đã chi, không cảnh báo\`() {
    compose.setContent { TheNganSach(daChi = 900_000, nganSach = 1_000_000) }
    compose.onNodeWithText("Đã chi 900.000 đ / 1.000.000 đ").assertIsDisplayed()
    compose.onNodeWithText("Vượt ngân sách!").assertDoesNotExist()
  }

  @Test fun \`vượt, hiện cảnh báo\`() {
    compose.setContent { TheNganSach(daChi = 1_250_000, nganSach = 1_000_000) }
    compose.onNodeWithText("Vượt ngân sách!").assertIsDisplayed()
    compose.onNodeWithTag("theNganSach").assertIsDisplayed()
  }
}
`,
          hints: [
            '`fun vuotNganSach(daChi: Long, nganSach: Long) = daChi > nganSach`.',
            'Chọn màu nền: `val nen = if (vuot) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.surfaceVariant`, rồi `Card(modifier.testTag("theNganSach"), colors = CardDefaults.cardColors(containerColor = nen)) { … }`.',
            'Bên trong Card: `Column(Modifier.padding(16.dp)) { Text("Đã chi ${dinhDangTien(daChi)} / ${dinhDangTien(nganSach)}"); if (vuot) Text("Vượt ngân sách!") }`.',
          ],
        },
      ],
      quiz: [
        { q: 'Vì sao không nên ghi cứng `color = Color.Black` cho chữ?', options: ['Sang chế độ tối chữ đen trên nền tối sẽ không đọc được', 'Color.Black không tồn tại', 'Làm app chậm', 'Material 3 cấm'], answer: 0, explain: 'Dùng MaterialTheme.colorScheme.onSurface để tự đổi theo theme.' },
        { q: '`onPrimary` là màu gì?', options: ['Màu chữ/icon đặt trên nền primary', 'Màu primary khi bấm', 'Màu viền', 'Màu nền app'], answer: 0, explain: 'Cặp X / onX bảo đảm độ tương phản.' },
        { q: '`isSystemInDarkTheme()` trả về gì?', options: ['true nếu máy đang bật chế độ tối', 'Luôn false', 'Màu nền hiện tại', 'Phiên bản Android'], answer: 0, explain: 'Thường làm giá trị mặc định cho tham số darkTheme của theme.' },
      ],
    },
  ],
};
