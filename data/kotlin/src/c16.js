/* Xưởng Kotlin · Chương 16: View truyền thống (XML, ViewBinding, RecyclerView), chạy nền (WorkManager) và thông báo.
   Nhiều công ty vẫn có code XML cũ, intern phải đọc và sửa được. Quy ước: xem đầu file c09.js. */
'use strict';

const PKG = 'package vn.tramhoc.lab.bai\n\n';
const ROBO_HEAD = PKG + `import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
`;

module.exports = {
  id: 'c16',
  part: 'android',
  no: 16,
  title: 'View truyền thống, chạy nền và thông báo',
  summary: 'Đọc và viết giao diện XML với ViewBinding, danh sách RecyclerView với ListAdapter và DiffUtil (vẫn rất phổ biến trong code công ty), chạy việc nền đáng tin cậy bằng WorkManager, và gửi thông báo đúng chuẩn với kênh thông báo và quyền Android 13.',
  lessons: [
    // ---------------------------------------------------------------- 16.1
    {
      id: 'c16-l01',
      title: 'XML layout và ViewBinding',
      minutes: 40,
      prereq: ['c10-l03'],
      concepts: ['xml-layout', 'view-binding', 'click-listener', 'saved-instance-state'],
      goals: [
        'Đọc và viết layout XML: LinearLayout, TextView, Button, thuộc tính id',
        'Truy cập view an toàn bằng ViewBinding thay cho findViewById',
        'Giữ dữ liệu qua xoay màn hình bằng onSaveInstanceState',
      ],
      sections: [
        {
          type: 'text',
          md: 'Trước Compose (2021), giao diện Android viết bằng **XML** trong `res/layout/`. Rất nhiều app ở công ty vẫn dùng XML hoặc trộn XML với Compose, nên intern cần đọc và sửa được.\n\n```xml\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical"\n    android:padding="16dp">\n\n    <TextView\n        android:id="@+id/tvChao"\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content"\n        android:text="Xin chào" />\n\n    <Button\n        android:id="@+id/btnBatDau"\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content"\n        android:text="Bắt đầu" />\n</LinearLayout>\n```\n- `match_parent` = rộng bằng cha, `wrap_content` = vừa nội dung (giống chiều rộng tự co trong flexbox).\n- `@+id/tvChao` đặt id để code tìm tới view.\n- `LinearLayout` giống `Column`/`Row` (theo `orientation`), `FrameLayout` giống `Box`, `ConstraintLayout` cho bố cục phức tạp.',
        },
        {
          type: 'compare',
          tsLabel: 'Cách cũ: findViewById',
          ktLabel: 'ViewBinding',
          ts: 'setContentView(R.layout.man_hinh_chao)\nval tv = findViewById<TextView>(R.id.tvChao)   // sai id → null → crash lúc chạy\nval btn = findViewById<Button>(R.id.btnBatDau)\nbtn.setOnClickListener { tv.text = "Đã bấm" }',
          kt: 'private lateinit var binding: ManHinhChaoBinding\n\noverride fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(savedInstanceState)\n    binding = ManHinhChaoBinding.inflate(layoutInflater)\n    setContentView(binding.root)\n    binding.btnBatDau.setOnClickListener { binding.tvChao.text = "Đã bấm" }\n}',
        },
        {
          type: 'text',
          md: '**ViewBinding** (bật bằng `buildFeatures { viewBinding = true }`) sinh một lớp cho mỗi file layout: `man_hinh_chao.xml` → `ManHinhChaoBinding`, id `tvChao` → thuộc tính `binding.tvChao` đúng kiểu `TextView`. Sai tên là lỗi biên dịch, không còn crash vì null.\n\n**Giữ dữ liệu qua xoay màn hình (cách cổ điển):** ghi vào `Bundle` trong `onSaveInstanceState`, đọc lại từ `savedInstanceState` trong `onCreate`. Compose làm việc này qua `rememberSaveable`, còn ViewModel + SavedStateHandle là cách hiện đại; nhưng phỏng vấn vẫn hay hỏi Bundle.',
        },
        {
          type: 'example',
          code: 'override fun onSaveInstanceState(outState: Bundle) {\n    super.onSaveInstanceState(outState)\n    outState.putInt("soLan", soLan)\n}\n\noverride fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(savedInstanceState)\n    soLan = savedInstanceState?.getInt("soLan") ?: 0   // null khi mở lần đầu\n}',
        },
      ],
      exercises: [
        {
          id: 'c16-l01-e1',
          kind: 'android',
          level: 2,
          title: 'Màn hình đếm bằng XML + ViewBinding',
          prompt: 'Viết hai file:\n1. Layout `bai_dem.xml`: `LinearLayout` dọc gồm `TextView` id `tvSoLan` (chữ ban đầu `"Đã bấm 0 lần"`) và `Button` id `btnBam` (chữ `"Bấm"`).\n2. `DemActivity : AppCompatActivity()` dùng `BaiDemBinding` (sinh tự động từ `bai_dem.xml`): mỗi lần bấm nút tăng biến đếm và đổi chữ thành `"Đã bấm <n> lần"`. Biến đếm phải **giữ được khi xoay màn hình** (dùng `onSaveInstanceState`, khóa `"soLan"`).',
          files: [
            {
              path: 'bai_dem.xml',
              starter: '<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical"\n    android:padding="16dp">\n\n    <!-- TextView tvSoLan và Button btnBam -->\n\n</LinearLayout>\n',
              solution: '<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical"\n    android:padding="16dp">\n\n    <TextView\n        android:id="@+id/tvSoLan"\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content"\n        android:text="Đã bấm 0 lần" />\n\n    <Button\n        android:id="@+id/btnBam"\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content"\n        android:text="Bấm" />\n\n</LinearLayout>\n',
            },
            {
              path: 'DemActivity.kt',
              starter: PKG + 'import android.os.Bundle\nimport androidx.appcompat.app.AppCompatActivity\nimport vn.tramhoc.lab.databinding.BaiDemBinding\n\nclass DemActivity : AppCompatActivity() {\n    private var soLan = 0\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        // inflate binding, setContentView, gắn sự kiện bấm\n    }\n}\n',
              solution: PKG + 'import android.os.Bundle\nimport androidx.appcompat.app.AppCompatActivity\nimport vn.tramhoc.lab.databinding.BaiDemBinding\n\nclass DemActivity : AppCompatActivity() {\n    private lateinit var binding: BaiDemBinding\n    private var soLan = 0\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        binding = BaiDemBinding.inflate(layoutInflater)\n        setContentView(binding.root)\n        soLan = savedInstanceState?.getInt("soLan") ?: 0\n        hienThi()\n        binding.btnBam.setOnClickListener {\n            soLan++\n            hienThi()\n        }\n    }\n\n    override fun onSaveInstanceState(outState: Bundle) {\n        super.onSaveInstanceState(outState)\n        outState.putInt("soLan", soLan)\n    }\n\n    private fun hienThi() {\n        binding.tvSoLan.text = "Đã bấm $soLan lần"\n    }\n}\n',
            },
          ],
          testCode: ROBO_HEAD + `import android.widget.Button
import android.widget.TextView
import org.robolectric.Robolectric
import vn.tramhoc.lab.R

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private fun chu(a: DemActivity) = a.findViewById<TextView>(R.id.tvSoLan).text.toString()

  @Test fun \`mở màn hình thấy 0 lần\`() {
    val a = Robolectric.buildActivity(DemActivity::class.java).setup().get()
    assertEquals("Đã bấm 0 lần", chu(a))
    assertEquals("Bấm", a.findViewById<Button>(R.id.btnBam).text.toString())
  }

  @Test fun \`bấm ba lần\`() {
    val a = Robolectric.buildActivity(DemActivity::class.java).setup().get()
    repeat(3) { a.findViewById<Button>(R.id.btnBam).performClick() }
    assertEquals("Đã bấm 3 lần", chu(a))
  }

  @Test fun \`xoay màn hình vẫn giữ số lần\`() {
    val c = Robolectric.buildActivity(DemActivity::class.java).setup()
    repeat(2) { c.get().findViewById<Button>(R.id.btnBam).performClick() }
    c.recreate()
    assertEquals("Đã bấm 2 lần", chu(c.get()))
  }
}
`,
          hints: [
            'Trong layout: `<TextView android:id="@+id/tvSoLan" … android:text="Đã bấm 0 lần" />` và `<Button android:id="@+id/btnBam" … android:text="Bấm" />`, mỗi view cần `layout_width` và `layout_height`.',
            '`binding = BaiDemBinding.inflate(layoutInflater); setContentView(binding.root)`, rồi `binding.btnBam.setOnClickListener { … }`.',
            'Giữ qua xoay: ghi `outState.putInt("soLan", soLan)` trong `onSaveInstanceState`, đọc `savedInstanceState?.getInt("soLan") ?: 0` trong `onCreate`, rồi cập nhật chữ ngay.',
          ],
        },
        {
          id: 'c16-l01-e2',
          kind: 'android',
          level: 2,
          title: 'Form đăng nhập XML có kiểm tra',
          prompt: 'Layout `bai_dang_nhap.xml` (cho sẵn) có `EditText` id `edtEmail`, `EditText` id `edtMatKhau`, `Button` id `btnDangNhap` và `TextView` id `tvLoi`. Viết `DangNhapActivity : AppCompatActivity()` dùng `BaiDangNhapBinding`. Khi bấm nút:\n- email không chứa `@`: `tvLoi` hiện `"Email không hợp lệ"`\n- mật khẩu dưới 6 ký tự: `"Mật khẩu cần ít nhất 6 ký tự"`\n- hợp lệ: `tvLoi` rỗng và gọi `onDangNhap(email)` (thuộc tính kiểu `((String) -> Unit)?` đã có trong khung).',
          files: [{
            path: 'DangNhapActivity.kt',
            starter: PKG + 'import android.os.Bundle\nimport androidx.appcompat.app.AppCompatActivity\nimport vn.tramhoc.lab.databinding.BaiDangNhapBinding\n\nclass DangNhapActivity : AppCompatActivity() {\n    var onDangNhap: ((String) -> Unit)? = null\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n    }\n}\n',
            solution: PKG + 'import android.os.Bundle\nimport androidx.appcompat.app.AppCompatActivity\nimport vn.tramhoc.lab.databinding.BaiDangNhapBinding\n\nclass DangNhapActivity : AppCompatActivity() {\n    var onDangNhap: ((String) -> Unit)? = null\n    private lateinit var binding: BaiDangNhapBinding\n\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        binding = BaiDangNhapBinding.inflate(layoutInflater)\n        setContentView(binding.root)\n        binding.btnDangNhap.setOnClickListener {\n            val email = binding.edtEmail.text.toString().trim()\n            val matKhau = binding.edtMatKhau.text.toString()\n            val loi = when {\n                !email.contains("@") -> "Email không hợp lệ"\n                matKhau.length < 6 -> "Mật khẩu cần ít nhất 6 ký tự"\n                else -> ""\n            }\n            binding.tvLoi.text = loi\n            if (loi.isEmpty()) onDangNhap?.invoke(email)\n        }\n    }\n}\n',
          }],
          support: [{ path: 'bai_dang_nhap.xml', code: '<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical"\n    android:padding="16dp">\n\n    <EditText\n        android:id="@+id/edtEmail"\n        android:layout_width="match_parent"\n        android:layout_height="wrap_content"\n        android:hint="Email"\n        android:inputType="textEmailAddress" />\n\n    <EditText\n        android:id="@+id/edtMatKhau"\n        android:layout_width="match_parent"\n        android:layout_height="wrap_content"\n        android:hint="Mật khẩu"\n        android:inputType="textPassword" />\n\n    <TextView\n        android:id="@+id/tvLoi"\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content" />\n\n    <Button\n        android:id="@+id/btnDangNhap"\n        android:layout_width="match_parent"\n        android:layout_height="wrap_content"\n        android:text="Đăng nhập" />\n</LinearLayout>\n' }],
          testCode: ROBO_HEAD + `import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import org.robolectric.Robolectric
import vn.tramhoc.lab.R

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private fun moVaGo(email: String, mk: String): Pair<DangNhapActivity, MutableList<String>> {
    val a = Robolectric.buildActivity(DangNhapActivity::class.java).setup().get()
    val nhan = mutableListOf<String>()
    a.onDangNhap = { nhan += it }
    a.findViewById<EditText>(R.id.edtEmail).setText(email)
    a.findViewById<EditText>(R.id.edtMatKhau).setText(mk)
    a.findViewById<Button>(R.id.btnDangNhap).performClick()
    return a to nhan
  }
  private fun loi(a: DangNhapActivity) = a.findViewById<TextView>(R.id.tvLoi).text.toString()

  @Test fun \`email sai\`() {
    val (a, nhan) = moVaGo("an.gmail.com", "123456")
    assertEquals("Email không hợp lệ", loi(a)); assertTrue(nhan.isEmpty())
  }

  @Test fun \`mật khẩu ngắn\`() {
    val (a, nhan) = moVaGo("an@gmail.com", "123")
    assertEquals("Mật khẩu cần ít nhất 6 ký tự", loi(a)); assertTrue(nhan.isEmpty())
  }

  @Test fun \`hợp lệ thì gọi onDangNhap với email đã trim\`() {
    val (a, nhan) = moVaGo("  an@gmail.com ", "matkhau1")
    assertEquals("", loi(a))
    assertEquals(listOf("an@gmail.com"), nhan)
  }
}
`,
          hints: [
            'Đọc chữ trong EditText: `binding.edtEmail.text.toString().trim()`.',
            'Chọn thông báo lỗi bằng `when { !email.contains("@") -> …; matKhau.length < 6 -> …; else -> "" }`.',
            'Gọi lambda có thể null: `onDangNhap?.invoke(email)`.',
          ],
        },
      ],
      quiz: [
        { q: '`wrap_content` nghĩa là gì?', options: ['Kích thước vừa đủ nội dung', 'Bằng kích thước cha', 'Cố định 0dp', 'Toàn màn hình'], answer: 0, explain: 'match_parent mới là bằng cha.' },
        { q: 'Lợi ích chính của ViewBinding so với findViewById?', options: ['Sai id là lỗi biên dịch, view có đúng kiểu, không lo null', 'Giao diện đẹp hơn', 'Không cần XML', 'Chạy nhanh gấp 10'], answer: 0, explain: 'Lớp binding sinh theo đúng file layout.' },
        { q: 'Trong onCreate, `savedInstanceState` null khi nào?', options: ['Khi Activity mở lần đầu (không phải tạo lại)', 'Khi xoay màn hình', 'Luôn null', 'Khi mất mạng'], answer: 0, explain: 'Tạo lại sau xoay màn hình hoặc process death thì có Bundle.' },
      ],
    },

    // ---------------------------------------------------------------- 16.2
    {
      id: 'c16-l02',
      title: 'RecyclerView, ListAdapter và DiffUtil',
      minutes: 45,
      prereq: ['c16-l01'],
      concepts: ['recyclerview', 'view-holder', 'list-adapter', 'diffutil'],
      goals: [
        'Hiểu RecyclerView tái sử dụng ViewHolder thế nào',
        'Viết ListAdapter với layout item dùng ViewBinding',
        'Viết DiffUtil.ItemCallback đúng để danh sách cập nhật mượt',
      ],
      sections: [
        {
          type: 'text',
          md: '**RecyclerView** là danh sách cuộn của thế giới XML (tương đương `LazyColumn`, `FlatList`). Nó chỉ tạo vài **ViewHolder** đủ phủ màn hình, rồi **tái sử dụng** khi cuộn: dòng trôi khỏi đỉnh được đem xuống đáy gán dữ liệu mới.\n\nBạn viết **Adapter** với 2 việc:\n- `onCreateViewHolder`: tạo (inflate) layout của một dòng. Chỉ gọi vài lần.\n- `onBindViewHolder(holder, viTri)`: gán dữ liệu dòng `viTri` vào view. Gọi liên tục khi cuộn.\n\n**ListAdapter + DiffUtil**: thay vì tự gọi `notifyDataSetChanged()` (vẽ lại cả danh sách, mất hiệu ứng), bạn chỉ `submitList(dsMoi)`. DiffUtil so danh sách cũ và mới trên luồng nền rồi chỉ cập nhật dòng thay đổi, kèm hiệu ứng thêm/xóa. Cần một `DiffUtil.ItemCallback`:\n- `areItemsTheSame(cu, moi)`: cùng **một đối tượng** không? So theo **id**.\n- `areContentsTheSame(cu, moi)`: nội dung có đổi không? Với data class dùng `==`.',
        },
        {
          type: 'example',
          code: 'class ViecAdapter(private val onBam: (Viec) -> Unit) :\n    ListAdapter<Viec, ViecAdapter.VH>(SoSanh) {\n\n    class VH(val b: ItemViecBinding) : RecyclerView.ViewHolder(b.root)\n\n    object SoSanh : DiffUtil.ItemCallback<Viec>() {\n        override fun areItemsTheSame(cu: Viec, moi: Viec) = cu.id == moi.id\n        override fun areContentsTheSame(cu: Viec, moi: Viec) = cu == moi\n    }\n\n    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =\n        VH(ItemViecBinding.inflate(LayoutInflater.from(parent.context), parent, false))\n\n    override fun onBindViewHolder(holder: VH, position: Int) {\n        val v = getItem(position)\n        holder.b.tvTen.text = v.ten\n        holder.b.root.setOnClickListener { onBam(v) }\n    }\n}\n\n// Activity/Fragment:\nbinding.rvViec.layoutManager = LinearLayoutManager(this)\nbinding.rvViec.adapter = adapter\nadapter.submitList(ds)',
        },
        {
          type: 'warn',
          md: 'Lỗi hay gặp: `areItemsTheSame` so bằng `==` cả đối tượng. Khi một việc đổi trạng thái xong, DiffUtil tưởng đó là **việc khác** → xóa dòng cũ, thêm dòng mới, hiệu ứng nhấp nháy và mất vị trí cuộn. Luôn so theo **id** ở hàm này.\n\nVì ViewHolder được tái sử dụng, `onBindViewHolder` phải gán **mọi** thuộc tính (cả nhánh else). Chỉ đổi màu khi xong mà quên đặt lại màu khi chưa xong, sẽ thấy dòng chưa xong bị tô màu "lây" từ dòng cũ.',
        },
      ],
      exercises: [
        {
          id: 'c16-l02-e1',
          kind: 'android',
          level: 3,
          title: 'Adapter danh sách việc cần làm',
          prompt: 'Layout dòng `bai_item_viec.xml` (cho sẵn: `TextView` id `tvTen`, `CheckBox` id `cbXong`) và `data class Viec(id, ten, xong)` cho sẵn. Viết `ViecAdapter(private val onDoiTrangThai: (Viec) -> Unit) : ListAdapter<Viec, ViecAdapter.VH>(ViecDiff)`:\n- `class VH(val b: BaiItemViecBinding)`\n- `object ViecDiff : DiffUtil.ItemCallback<Viec>()` so theo id / so nội dung bằng `==`\n- `onBindViewHolder`: đặt `tvTen.text`, `cbXong.isChecked`, và khi bấm vào checkbox thì gọi `onDoiTrangThai(viec)`. Nhớ gỡ listener cũ trước khi đặt `isChecked` (đặt `setOnCheckedChangeListener(null)`), để việc tái sử dụng ViewHolder không gọi nhầm.',
          files: [{
            path: 'ViecAdapter.kt',
            starter: PKG + 'import android.view.LayoutInflater\nimport android.view.ViewGroup\nimport androidx.recyclerview.widget.DiffUtil\nimport androidx.recyclerview.widget.ListAdapter\nimport androidx.recyclerview.widget.RecyclerView\nimport vn.tramhoc.lab.databinding.BaiItemViecBinding\n\n// ViecDiff và ViecAdapter\n',
            solution: PKG + 'import android.view.LayoutInflater\nimport android.view.ViewGroup\nimport androidx.recyclerview.widget.DiffUtil\nimport androidx.recyclerview.widget.ListAdapter\nimport androidx.recyclerview.widget.RecyclerView\nimport vn.tramhoc.lab.databinding.BaiItemViecBinding\n\nobject ViecDiff : DiffUtil.ItemCallback<Viec>() {\n    override fun areItemsTheSame(cu: Viec, moi: Viec) = cu.id == moi.id\n    override fun areContentsTheSame(cu: Viec, moi: Viec) = cu == moi\n}\n\nclass ViecAdapter(private val onDoiTrangThai: (Viec) -> Unit) : ListAdapter<Viec, ViecAdapter.VH>(ViecDiff) {\n    class VH(val b: BaiItemViecBinding) : RecyclerView.ViewHolder(b.root)\n\n    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =\n        VH(BaiItemViecBinding.inflate(LayoutInflater.from(parent.context), parent, false))\n\n    override fun onBindViewHolder(holder: VH, position: Int) {\n        val v = getItem(position)\n        holder.b.tvTen.text = v.ten\n        holder.b.cbXong.setOnCheckedChangeListener(null)\n        holder.b.cbXong.isChecked = v.xong\n        holder.b.cbXong.setOnCheckedChangeListener { _, _ -> onDoiTrangThai(v) }\n    }\n}\n',
          }],
          support: [
            { path: 'Viec.kt', code: PKG + 'data class Viec(val id: Long, val ten: String, val xong: Boolean = false)\n' },
            { path: 'bai_item_viec.xml', code: '<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:orientation="horizontal"\n    android:padding="12dp">\n\n    <CheckBox\n        android:id="@+id/cbXong"\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content" />\n\n    <TextView\n        android:id="@+id/tvTen"\n        android:layout_width="0dp"\n        android:layout_height="wrap_content"\n        android:layout_weight="1" />\n</LinearLayout>\n' },
          ],
          testCode: ROBO_HEAD + `import android.os.Looper
import android.widget.FrameLayout
import org.robolectric.Shadows.shadowOf

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val ctx: Context get() = ApplicationProvider.getApplicationContext()

  @Test fun \`DiffUtil so theo id và nội dung\`() {
    assertTrue(ViecDiff.areItemsTheSame(Viec(1, "A"), Viec(1, "A đổi tên", xong = true)))
    assertFalse(ViecDiff.areItemsTheSame(Viec(1, "A"), Viec(2, "A")))
    assertFalse(ViecDiff.areContentsTheSame(Viec(1, "A"), Viec(1, "A", xong = true)))
    assertTrue(ViecDiff.areContentsTheSame(Viec(1, "A"), Viec(1, "A")))
  }

  @Test fun \`submitList và gán dữ liệu dòng\`() {
    val ad = ViecAdapter {}
    ad.submitList(listOf(Viec(1, "Học RecyclerView"), Viec(2, "Học DiffUtil", xong = true)))
    shadowOf(Looper.getMainLooper()).idle()
    assertEquals(2, ad.itemCount)
    val vh = ad.onCreateViewHolder(FrameLayout(ctx), 0)
    ad.onBindViewHolder(vh, 1)
    assertEquals("Học DiffUtil", vh.b.tvTen.text.toString())
    assertTrue(vh.b.cbXong.isChecked)
  }

  @Test fun \`tái sử dụng ViewHolder không gọi nhầm sự kiện\`() {
    val nhan = mutableListOf<Long>()
    val ad = ViecAdapter { nhan += it.id }
    ad.submitList(listOf(Viec(1, "A", xong = true), Viec(2, "B", xong = false)))
    shadowOf(Looper.getMainLooper()).idle()
    val vh = ad.onCreateViewHolder(FrameLayout(ctx), 0)
    ad.onBindViewHolder(vh, 0)
    ad.onBindViewHolder(vh, 1)          // gán lại cho dòng khác: không được phát sự kiện
    assertTrue("bind lại không được gọi onDoiTrangThai", nhan.isEmpty())
    vh.b.cbXong.performClick()
    assertEquals(listOf(2L), nhan)
  }
}
`,
          hints: [
            '`object ViecDiff : DiffUtil.ItemCallback<Viec>() { override fun areItemsTheSame(cu: Viec, moi: Viec) = cu.id == moi.id; override fun areContentsTheSame(cu: Viec, moi: Viec) = cu == moi }`.',
            '`onCreateViewHolder`: `VH(BaiItemViecBinding.inflate(LayoutInflater.from(parent.context), parent, false))`.',
            'Thứ tự trong bind: `setOnCheckedChangeListener(null)` → `isChecked = v.xong` → `setOnCheckedChangeListener { _, _ -> onDoiTrangThai(v) }`.',
          ],
        },
        {
          id: 'c16-l02-e2',
          kind: 'android',
          level: 2,
          title: 'Đếm thay đổi bằng DiffUtil',
          prompt: 'Để hiểu DiffUtil làm gì, viết `fun demThayDoi(cu: List<Viec>, moi: List<Viec>): ThayDoi` dùng `DiffUtil.calculateDiff` với một `DiffUtil.Callback` bạn tự viết (so `id` cho "cùng mục", `==` cho "cùng nội dung"), rồi gọi `dispatchUpdatesTo(ListUpdateCallback)` để đếm số mục được **thêm**, **xóa**, **sửa**. Data class `ThayDoi(them, xoa, sua)` cho sẵn.',
          files: [{
            path: 'DemThayDoi.kt',
            starter: PKG + 'import androidx.recyclerview.widget.DiffUtil\nimport androidx.recyclerview.widget.ListUpdateCallback\n\nfun demThayDoi(cu: List<Viec>, moi: List<Viec>): ThayDoi {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.recyclerview.widget.DiffUtil\nimport androidx.recyclerview.widget.ListUpdateCallback\n\nfun demThayDoi(cu: List<Viec>, moi: List<Viec>): ThayDoi {\n    val kq = DiffUtil.calculateDiff(object : DiffUtil.Callback() {\n        override fun getOldListSize() = cu.size\n        override fun getNewListSize() = moi.size\n        override fun areItemsTheSame(i: Int, j: Int) = cu[i].id == moi[j].id\n        override fun areContentsTheSame(i: Int, j: Int) = cu[i] == moi[j]\n    })\n    var them = 0; var xoa = 0; var sua = 0\n    kq.dispatchUpdatesTo(object : ListUpdateCallback {\n        override fun onInserted(position: Int, count: Int) { them += count }\n        override fun onRemoved(position: Int, count: Int) { xoa += count }\n        override fun onMoved(fromPosition: Int, toPosition: Int) {}\n        override fun onChanged(position: Int, count: Int, payload: Any?) { sua += count }\n    })\n    return ThayDoi(them, xoa, sua)\n}\n',
          }],
          support: [{ path: 'Viec.kt', code: PKG + 'data class Viec(val id: Long, val ten: String, val xong: Boolean = false)\n\ndata class ThayDoi(val them: Int, val xoa: Int, val sua: Int)\n' }],
          testCode: PKG + `import org.junit.Assert.assertEquals
import org.junit.Test

class BaiTest {
  private val a = Viec(1, "A"); private val b = Viec(2, "B"); private val c = Viec(3, "C")

  @Test fun \`thêm một, xóa một\`() {
    assertEquals(ThayDoi(them = 1, xoa = 1, sua = 0), demThayDoi(listOf(a, b), listOf(b, c)))
  }

  @Test fun \`đánh dấu xong là sửa, không phải xóa rồi thêm\`() {
    assertEquals(ThayDoi(0, 0, 1), demThayDoi(listOf(a, b), listOf(a, b.copy(xong = true))))
  }

  @Test fun \`không đổi gì\`() {
    assertEquals(ThayDoi(0, 0, 0), demThayDoi(listOf(a, b, c), listOf(a, b, c)))
  }
}
`,
          hints: [
            '`DiffUtil.Callback` cần 4 hàm: `getOldListSize`, `getNewListSize`, `areItemsTheSame(i, j)`, `areContentsTheSame(i, j)` (i là chỉ số danh sách cũ, j là chỉ số danh sách mới).',
            'Đếm qua `ListUpdateCallback`: cộng `count` trong `onInserted`, `onRemoved`, `onChanged`; `onMoved` để trống.',
            '`DiffUtil.calculateDiff(callback).dispatchUpdatesTo(object : ListUpdateCallback { … })`.',
          ],
        },
      ],
      quiz: [
        { q: '`onBindViewHolder` được gọi khi nào?', options: ['Mỗi khi một dòng cần hiện dữ liệu (kể cả khi cuộn và tái sử dụng)', 'Chỉ một lần cho mỗi dòng', 'Khi tạo Adapter', 'Khi xoay màn hình'], answer: 0, explain: 'Vì vậy phải gán đủ mọi thuộc tính mỗi lần.' },
        { q: '`areItemsTheSame` nên so gì?', options: ['id của mục', 'Toàn bộ đối tượng bằng ==', 'Vị trí trong danh sách', 'toString()'], answer: 0, explain: 'Nội dung đổi nhưng vẫn là cùng một mục.' },
        { q: 'Vì sao nên dùng ListAdapter + submitList thay vì notifyDataSetChanged()?', options: ['Chỉ cập nhật dòng thay đổi, có hiệu ứng, giữ vị trí cuộn', 'notifyDataSetChanged không còn tồn tại', 'ListAdapter không cần ViewHolder', 'Để chạy offline'], answer: 0, explain: 'DiffUtil tính phần khác biệt trên luồng nền.' },
      ],
    },

    // ---------------------------------------------------------------- 16.3
    {
      id: 'c16-l03',
      title: 'WorkManager: việc nền đáng tin cậy',
      minutes: 40,
      prereq: ['c13-l02'],
      concepts: ['workmanager', 'coroutine-worker', 'constraints', 'periodic-work', 'unique-work'],
      goals: [
        'Biết khi nào dùng WorkManager (việc phải chạy kể cả khi app tắt)',
        'Viết CoroutineWorker nhận dữ liệu vào, trả kết quả success/retry/failure',
        'Xếp lịch việc định kỳ có điều kiện, không bị trùng lặp',
      ],
      sections: [
        {
          type: 'text',
          md: '**WorkManager** dành cho việc nền **phải hoàn thành** dù người dùng thoát app hay khởi động lại máy: đồng bộ dữ liệu, tải bản sao lưu, dọn cache, nhắc học mỗi tối. Nó tự chọn cơ chế phù hợp của hệ điều hành và tôn trọng chế độ tiết kiệm pin.\n\nKhông dùng WorkManager cho việc chỉ cần khi màn hình đang mở (dùng coroutine trong viewModelScope), hay việc cần chạy **đúng phút** (báo thức thì dùng AlarmManager).\n\n```kotlin\nclass DongBoWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {\n    override suspend fun doWork(): Result {\n        val ok = runCatching { dongBo() }.isSuccess\n        return if (ok) Result.success() else Result.retry()   // retry: WorkManager tự thử lại sau\n    }\n}\n```\n- `Result.success(outputData)`: xong, có thể kèm dữ liệu ra\n- `Result.retry()`: lỗi tạm thời (mất mạng), thử lại theo backoff\n- `Result.failure()`: lỗi không sửa được bằng cách thử lại (dữ liệu vào sai)',
        },
        {
          type: 'example',
          code: 'val dieuKien = Constraints.Builder()\n    .setRequiredNetworkType(NetworkType.CONNECTED)   // chỉ chạy khi có mạng\n    .setRequiresBatteryNotLow(true)\n    .build()\n\nval yeuCau = PeriodicWorkRequestBuilder<DongBoWorker>(6, TimeUnit.HOURS)  // tối thiểu 15 phút\n    .setConstraints(dieuKien)\n    .addTag("dong-bo")\n    .build()\n\n// Tên duy nhất + KEEP: mở app 10 lần vẫn chỉ có 1 lịch\nWorkManager.getInstance(context)\n    .enqueueUniquePeriodicWork("dong-bo", ExistingPeriodicWorkPolicy.KEEP, yeuCau)',
        },
        {
          type: 'tip',
          md: 'Dữ liệu vào/ra là `Data` (khóa–giá trị nhỏ, tối đa 10KB): `workDataOf("soNgay" to 30)`, đọc bằng `inputData.getInt("soNgay", 0)`. Dữ liệu lớn thì lưu Room và chỉ truyền id.\n\nTest Worker bằng thư viện `work-testing`: `TestListenableWorkerBuilder<DongBoWorker>(context).setInputData(…).build().doWork()`.',
        },
      ],
      exercises: [
        {
          id: 'c16-l03-e1',
          kind: 'android',
          level: 2,
          title: 'Worker dọn bản nháp cũ',
          prompt: 'Viết `DonNhapWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params)`:\n- đọc `inputData`: mảng chuỗi `"cacNgay"` (ngày của các bản nháp, dạng `yyyy-MM-dd`), chuỗi `"homNay"`, số nguyên `"giuSoNgay"`\n- thiếu `cacNgay` hoặc `homNay`, hoặc `giuSoNgay <= 0`: trả `Result.failure()`\n- ngược lại đếm số bản nháp **cũ hơn** `giuSoNgay` ngày so với `homNay` (dùng `LocalDate.parse` và `ChronoUnit.DAYS.between`), trả `Result.success(workDataOf("soXoa" to số_đó))`.',
          files: [{
            path: 'DonNhapWorker.kt',
            starter: PKG + 'import android.content.Context\nimport androidx.work.CoroutineWorker\nimport androidx.work.WorkerParameters\nimport androidx.work.workDataOf\nimport java.time.LocalDate\nimport java.time.temporal.ChronoUnit\n\nclass DonNhapWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {\n    override suspend fun doWork(): Result {\n        return Result.success()\n    }\n}\n',
            solution: PKG + 'import android.content.Context\nimport androidx.work.CoroutineWorker\nimport androidx.work.WorkerParameters\nimport androidx.work.workDataOf\nimport java.time.LocalDate\nimport java.time.temporal.ChronoUnit\n\nclass DonNhapWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {\n    override suspend fun doWork(): Result {\n        val cacNgay = inputData.getStringArray("cacNgay") ?: return Result.failure()\n        val homNay = inputData.getString("homNay")?.let { LocalDate.parse(it) } ?: return Result.failure()\n        val giu = inputData.getInt("giuSoNgay", 0)\n        if (giu <= 0) return Result.failure()\n        val soXoa = cacNgay.count { ChronoUnit.DAYS.between(LocalDate.parse(it), homNay) > giu }\n        return Result.success(workDataOf("soXoa" to soXoa))\n    }\n}\n',
          }],
          testCode: ROBO_HEAD + `import androidx.work.ListenableWorker
import androidx.work.testing.TestListenableWorkerBuilder
import androidx.work.workDataOf
import kotlinx.coroutines.test.runTest

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val ctx: Context get() = ApplicationProvider.getApplicationContext()
  private suspend fun chay(vararg cap: Pair<String, Any?>) =
    TestListenableWorkerBuilder<DonNhapWorker>(ctx).setInputData(workDataOf(*cap)).build().doWork()

  @Test fun \`đếm bản nháp cũ hơn 30 ngày\`() = runTest {
    val kq = chay("cacNgay" to arrayOf("2026-09-01", "2026-10-29", "2026-10-28", "2026-11-27"), "homNay" to "2026-11-28", "giuSoNgay" to 30)
    assertEquals(ListenableWorker.Result.success(workDataOf("soXoa" to 2)), kq)
  }

  @Test fun \`thiếu dữ liệu vào thì failure\`() = runTest {
    assertEquals(ListenableWorker.Result.failure(), chay("homNay" to "2026-11-28", "giuSoNgay" to 30))
    assertEquals(ListenableWorker.Result.failure(), chay("cacNgay" to arrayOf("2026-01-01"), "homNay" to "2026-11-28", "giuSoNgay" to 0))
  }
}
`,
          hints: [
            'Đọc: `inputData.getStringArray("cacNgay") ?: return Result.failure()`; tương tự với `getString("homNay")`.',
            'Số ngày giữa hai ngày: `ChronoUnit.DAYS.between(LocalDate.parse(ngay), homNay)`; cũ hơn khi kết quả `> giu`.',
            'Trả kết quả kèm dữ liệu: `Result.success(workDataOf("soXoa" to soXoa))`.',
          ],
        },
        {
          id: 'c16-l03-e2',
          kind: 'android',
          level: 3,
          title: 'Xếp lịch đồng bộ định kỳ không trùng',
          prompt: 'Worker `DongBoWorker` cho sẵn. Viết:\n1. `fun taoYeuCauDongBo(): PeriodicWorkRequest`: chạy mỗi **6 giờ**, điều kiện có mạng (`NetworkType.CONNECTED`) và pin không yếu, gắn tag `"dong-bo"`.\n2. `fun henLichDongBo(wm: WorkManager)`: xếp lịch bằng `enqueueUniquePeriodicWork` với tên `TEN_DONG_BO` (cho sẵn) và chính sách `ExistingPeriodicWorkPolicy.KEEP`.\n\nTest dùng WorkManager thử nghiệm và gọi `henLichDongBo` 3 lần: phải chỉ có **một** lịch.',
          files: [{
            path: 'LichDongBo.kt',
            starter: PKG + 'import androidx.work.Constraints\nimport androidx.work.ExistingPeriodicWorkPolicy\nimport androidx.work.NetworkType\nimport androidx.work.PeriodicWorkRequest\nimport androidx.work.PeriodicWorkRequestBuilder\nimport androidx.work.WorkManager\nimport java.util.concurrent.TimeUnit\n\nfun taoYeuCauDongBo(): PeriodicWorkRequest = TODO()\n\nfun henLichDongBo(wm: WorkManager) {\n    TODO()\n}\n',
            solution: PKG + 'import androidx.work.Constraints\nimport androidx.work.ExistingPeriodicWorkPolicy\nimport androidx.work.NetworkType\nimport androidx.work.PeriodicWorkRequest\nimport androidx.work.PeriodicWorkRequestBuilder\nimport androidx.work.WorkManager\nimport java.util.concurrent.TimeUnit\n\nfun taoYeuCauDongBo(): PeriodicWorkRequest {\n    val dieuKien = Constraints.Builder()\n        .setRequiredNetworkType(NetworkType.CONNECTED)\n        .setRequiresBatteryNotLow(true)\n        .build()\n    return PeriodicWorkRequestBuilder<DongBoWorker>(6, TimeUnit.HOURS)\n        .setConstraints(dieuKien)\n        .addTag("dong-bo")\n        .build()\n}\n\nfun henLichDongBo(wm: WorkManager) {\n    wm.enqueueUniquePeriodicWork(TEN_DONG_BO, ExistingPeriodicWorkPolicy.KEEP, taoYeuCauDongBo())\n}\n',
          }],
          support: [{ path: 'DongBoWorker.kt', code: PKG + 'import android.content.Context\nimport androidx.work.CoroutineWorker\nimport androidx.work.WorkerParameters\n\nconst val TEN_DONG_BO = "dong-bo-du-lieu"\n\nclass DongBoWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {\n    override suspend fun doWork(): Result = Result.success()\n}\n' }],
          testCode: ROBO_HEAD + `import androidx.work.Configuration
import androidx.work.NetworkType
import androidx.work.WorkManager
import androidx.work.testing.WorkManagerTestInitHelper
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val ctx: Context get() = ApplicationProvider.getApplicationContext()

  @Test fun \`chu kỳ 6 giờ, có điều kiện và tag\`() {
    val r = taoYeuCauDongBo()
    assertEquals(TimeUnit.HOURS.toMillis(6), r.workSpec.intervalDuration)
    assertEquals(NetworkType.CONNECTED, r.workSpec.constraints.requiredNetworkType)
    assertTrue(r.workSpec.constraints.requiresBatteryNotLow())
    assertTrue("dong-bo" in r.tags)
  }

  @Test fun \`hẹn lịch nhiều lần vẫn chỉ một lịch\`() {
    WorkManagerTestInitHelper.initializeTestWorkManager(ctx, Configuration.Builder().build())
    val wm = WorkManager.getInstance(ctx)
    repeat(3) { henLichDongBo(wm) }
    val ds = wm.getWorkInfosForUniqueWork(TEN_DONG_BO).get()
    assertEquals(1, ds.size)
  }
}
`,
          hints: [
            'Điều kiện: `Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).setRequiresBatteryNotLow(true).build()`.',
            '`PeriodicWorkRequestBuilder<DongBoWorker>(6, TimeUnit.HOURS).setConstraints(dieuKien).addTag("dong-bo").build()`.',
            '`wm.enqueueUniquePeriodicWork(TEN_DONG_BO, ExistingPeriodicWorkPolicy.KEEP, taoYeuCauDongBo())`.',
          ],
        },
      ],
      quiz: [
        { q: 'Việc nào nên dùng WorkManager?', options: ['Đồng bộ dữ liệu mỗi 6 giờ kể cả khi app đã tắt', 'Tải ảnh cho màn hình đang mở', 'Báo thức đúng 6:00', 'Đếm giờ khi đang học'], answer: 0, explain: 'Việc phải hoàn thành, không cần đúng giờ tuyệt đối.' },
        { q: 'Mất mạng giữa chừng thì Worker nên trả gì?', options: ['Result.retry()', 'Result.failure()', 'Result.success()', 'Ném exception'], answer: 0, explain: 'Lỗi tạm thời, thử lại sau sẽ được.' },
        { q: 'Vì sao dùng enqueueUniquePeriodicWork với KEEP?', options: ['Mở app nhiều lần không tạo nhiều lịch trùng nhau', 'Để chạy nhanh hơn', 'Bắt buộc với PeriodicWork', 'Để chạy đúng giờ'], answer: 0, explain: 'Hay gặp: mỗi lần mở app lại enqueue thêm một lịch.' },
      ],
    },

    // ---------------------------------------------------------------- 16.4
    {
      id: 'c16-l04',
      title: 'Notification và kênh thông báo',
      minutes: 40,
      prereq: ['c16-l03'],
      concepts: ['notification', 'notification-channel', 'pending-intent', 'post-notifications'],
      goals: [
        'Tạo kênh thông báo (bắt buộc từ Android 8)',
        'Dựng thông báo bằng NotificationCompat, bấm vào thì mở app (PendingIntent)',
        'Kiểm tra quyền POST_NOTIFICATIONS trên Android 13+ trước khi gửi',
      ],
      sections: [
        {
          type: 'text',
          md: '**Ba bước gửi thông báo:**\n1. **Kênh (channel)**: từ Android 8, mọi thông báo phải thuộc một kênh. Người dùng tắt/bật từng kênh trong Cài đặt (ví dụ tắt "Khuyến mãi" nhưng giữ "Nhắc học"). Tạo kênh nhiều lần không sao, hệ thống bỏ qua nếu đã có.\n2. **Quyền**: Android 13+ cần quyền `POST_NOTIFICATIONS` (quyền nguy hiểm, chương 9). Chưa có quyền thì `notify` âm thầm không hiện gì.\n3. **Dựng và gửi**: `NotificationCompat.Builder(ctx, idKenh)` với icon nhỏ (bắt buộc), tiêu đề, nội dung, `setContentIntent(PendingIntent)` để bấm vào mở app, `setAutoCancel(true)` để bấm xong thì tự biến mất.',
        },
        {
          type: 'example',
          code: 'fun taoKenh(ctx: Context) {\n    val kenh = NotificationChannel("nhac_hoc", "Nhắc học", NotificationManager.IMPORTANCE_DEFAULT).apply {\n        description = "Nhắc ôn bài mỗi tối"\n    }\n    ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(kenh)\n}\n\nfun guiNhac(ctx: Context) {\n    val moApp = PendingIntent.getActivity(\n        ctx, 0,\n        Intent(ctx, MainActivity::class.java),\n        PendingIntent.FLAG_IMMUTABLE,      // bắt buộc khai báo từ Android 12\n    )\n    val tb = NotificationCompat.Builder(ctx, "nhac_hoc")\n        .setSmallIcon(R.drawable.ic_notification)\n        .setContentTitle("Đến giờ học Kotlin")\n        .setContentText("Hôm nay còn 1 bài chương 16")\n        .setContentIntent(moApp)\n        .setAutoCancel(true)\n        .build()\n    NotificationManagerCompat.from(ctx).notify(1, tb)   // cần kiểm quyền trước\n}',
        },
        {
          type: 'tip',
          md: 'Thông báo hằng ngày thường kết hợp WorkManager (bài trước): Worker chạy mỗi tối, kiểm tra người dùng đã học chưa, chưa thì gửi nhắc. Đừng gửi thông báo dồn dập, người dùng sẽ tắt cả kênh hoặc gỡ app.',
        },
      ],
      exercises: [
        {
          id: 'c16-l04-e1',
          kind: 'android',
          level: 3,
          title: 'Kênh "Nhắc học" và thông báo bấm vào mở app',
          prompt: 'Viết trong file của bạn:\n1. `fun taoKenhNhacHoc(ctx: Context)`: tạo kênh id `KENH_NHAC_HOC` (cho sẵn), tên `"Nhắc học"`, `IMPORTANCE_DEFAULT`.\n2. `fun coQuyenThongBao(ctx: Context): Boolean`: Android 13+ (`Build.VERSION.SDK_INT >= 33`) thì kiểm quyền `POST_NOTIFICATIONS`; máy cũ hơn luôn true.\n3. `fun guiNhacHoc(ctx: Context, noiDung: String): Boolean`: không có quyền thì trả `false` và không gửi; có quyền thì tạo kênh, dựng thông báo (icon `android.R.drawable.ic_dialog_info`, tiêu đề `"Đến giờ học Kotlin"`, nội dung `noiDung`, tự hủy khi bấm, `contentIntent` mở `MainActivity` của lab với `FLAG_IMMUTABLE`), gửi với id `ID_NHAC_HOC` (cho sẵn) rồi trả `true`.',
          files: [{
            path: 'NhacHoc.kt',
            starter: PKG + 'import android.Manifest\nimport android.app.NotificationChannel\nimport android.app.NotificationManager\nimport android.app.PendingIntent\nimport android.content.Context\nimport android.content.Intent\nimport android.content.pm.PackageManager\nimport android.os.Build\nimport androidx.core.app.NotificationCompat\nimport androidx.core.app.NotificationManagerCompat\nimport androidx.core.content.ContextCompat\nimport vn.tramhoc.lab.MainActivity\n\nfun taoKenhNhacHoc(ctx: Context) {\n    TODO()\n}\n\nfun coQuyenThongBao(ctx: Context): Boolean = TODO()\n\nfun guiNhacHoc(ctx: Context, noiDung: String): Boolean {\n    TODO()\n}\n',
            solution: PKG + 'import android.Manifest\nimport android.app.NotificationChannel\nimport android.app.NotificationManager\nimport android.app.PendingIntent\nimport android.content.Context\nimport android.content.Intent\nimport android.content.pm.PackageManager\nimport android.os.Build\nimport androidx.core.app.NotificationCompat\nimport androidx.core.app.NotificationManagerCompat\nimport androidx.core.content.ContextCompat\nimport vn.tramhoc.lab.MainActivity\n\nfun taoKenhNhacHoc(ctx: Context) {\n    val kenh = NotificationChannel(KENH_NHAC_HOC, "Nhắc học", NotificationManager.IMPORTANCE_DEFAULT)\n    ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(kenh)\n}\n\nfun coQuyenThongBao(ctx: Context): Boolean =\n    Build.VERSION.SDK_INT < 33 ||\n        ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED\n\nfun guiNhacHoc(ctx: Context, noiDung: String): Boolean {\n    if (!coQuyenThongBao(ctx)) return false\n    taoKenhNhacHoc(ctx)\n    val moApp = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)\n    val tb = NotificationCompat.Builder(ctx, KENH_NHAC_HOC)\n        .setSmallIcon(android.R.drawable.ic_dialog_info)\n        .setContentTitle("Đến giờ học Kotlin")\n        .setContentText(noiDung)\n        .setContentIntent(moApp)\n        .setAutoCancel(true)\n        .build()\n    NotificationManagerCompat.from(ctx).notify(ID_NHAC_HOC, tb)\n    return true\n}\n',
          }],
          support: [{ path: 'HangSoThongBao.kt', code: PKG + 'const val KENH_NHAC_HOC = "nhac_hoc"\nconst val ID_NHAC_HOC = 16\n' }],
          testCode: ROBO_HEAD + `import android.Manifest
import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import org.robolectric.Shadows.shadowOf

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  private val app: Application get() = ApplicationProvider.getApplicationContext()
  private val nm: NotificationManager get() = app.getSystemService(NotificationManager::class.java)

  @Test fun \`tạo kênh Nhắc học\`() {
    taoKenhNhacHoc(app)
    val k = nm.getNotificationChannel(KENH_NHAC_HOC)
    assertNotNull(k)
    assertEquals("Nhắc học", k.name.toString())
    assertEquals(NotificationManager.IMPORTANCE_DEFAULT, k.importance)
  }

  @Test fun \`chưa có quyền thì không gửi\`() {
    shadowOf(app).denyPermissions(Manifest.permission.POST_NOTIFICATIONS)
    assertFalse(guiNhacHoc(app, "Còn 1 bài"))
    assertTrue(shadowOf(nm).allNotifications.isEmpty())
  }

  @Test fun \`có quyền thì gửi đúng nội dung, bấm vào mở app và tự hủy\`() {
    shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
    assertTrue(guiNhacHoc(app, "Hôm nay còn 1 bài chương 16"))
    val tb = shadowOf(nm).getNotification(ID_NHAC_HOC)
    assertNotNull(tb)
    assertEquals("Đến giờ học Kotlin", tb.extras.getString(Notification.EXTRA_TITLE))
    assertEquals("Hôm nay còn 1 bài chương 16", tb.extras.getCharSequence(Notification.EXTRA_TEXT).toString())
    assertNotNull(tb.contentIntent)
    assertTrue(tb.flags and Notification.FLAG_AUTO_CANCEL != 0)
    assertEquals(KENH_NHAC_HOC, tb.channelId)
  }
}
`,
          hints: [
            'Kênh: `NotificationChannel(KENH_NHAC_HOC, "Nhắc học", NotificationManager.IMPORTANCE_DEFAULT)` rồi `ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(kenh)`.',
            'Quyền: `Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED`.',
            '`PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)` và gửi bằng `NotificationManagerCompat.from(ctx).notify(ID_NHAC_HOC, tb)`.',
          ],
        },
        {
          id: 'c16-l04-e2',
          kind: 'task',
          level: 2,
          title: 'Gửi thông báo thật trên điện thoại',
          prompt: 'Đưa đoạn code bài trước vào app XinChao: thêm nút "Nhắc tui học", bấm thì xin quyền (Android 13+) rồi gửi thông báo. Thử cả trường hợp từ chối quyền.',
          steps: [
            'Thêm `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />` vào AndroidManifest.xml của XinChao.',
            'Chép `taoKenhNhacHoc`, `coQuyenThongBao`, `guiNhacHoc` vào project (đổi `MainActivity` cho đúng gói của bạn).',
            'Trong Compose, tạo launcher xin quyền: `val xin = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (ok) guiNhacHoc(ctx, "Thử thông báo") }`. Nút bấm: nếu `coQuyenThongBao(ctx)` thì gửi luôn, ngược lại `xin.launch(Manifest.permission.POST_NOTIFICATIONS)`.',
            'Chạy trên điện thoại: bấm nút → cho phép → thấy thông báo; bấm thông báo → mở lại app. Vào Cài đặt app → Thông báo, thấy kênh "Nhắc học". Gỡ app cài lại, lần này bấm Từ chối và xem app xử lý ra sao.',
          ],
          verify: { type: 'foreground', packagePrefix: 'com.example' },
          hints: [
            'Không thấy hộp thoại xin quyền: kiểm tra đã khai báo quyền trong manifest và máy chạy Android 13+ (máy cũ hơn không cần xin).',
            'Thông báo không hiện dù đã cho phép: kiểm tra kênh có bị tắt trong Cài đặt không, và icon nhỏ có hợp lệ không.',
          ],
        },
      ],
      quiz: [
        { q: 'Thiếu kênh thông báo trên Android 8+ thì sao?', options: ['Thông báo không hiện', 'Hiện bình thường', 'App crash ngay', 'Hiện dạng toast'], answer: 0, explain: 'Hệ thống bỏ qua thông báo gửi tới kênh không tồn tại.' },
        { q: 'PendingIntent dùng để làm gì trong thông báo?', options: ['Cho hệ thống mở app (Activity) thay mình khi người dùng bấm', 'Gửi thông báo', 'Xin quyền', 'Tạo kênh'], answer: 0, explain: 'Hệ thống thực thi Intent đó với danh nghĩa app của bạn.' },
        { q: 'Từ Android 12, tạo PendingIntent cần gì?', options: ['Khai báo FLAG_IMMUTABLE hoặc FLAG_MUTABLE', 'Quyền INTERNET', 'Một kênh', 'Không cần gì'], answer: 0, explain: 'Thiếu cờ sẽ ném IllegalArgumentException.' },
      ],
    },
  ],
};
