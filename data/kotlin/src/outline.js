/* Xưởng Kotlin · lộ trình đầy đủ (dàn bài). Chương nào có file src/cNN.js thì đã có nội dung chi tiết.
   Thứ tự bài là thứ tự kiến thức: câu hỏi và bài tập của một bài chỉ được dùng khái niệm đã học tới bài đó.
   Phần 1 (c01–c08) chạy và chấm ngay trong Trạm học. Phần 2 (c09–c17) làm trong Android Studio, Trạm học đọc project,
   chạy unit test và xem log qua adb khi cắm điện thoại. */
'use strict';

module.exports = {
  parts: [
    { id: 'kotlin', title: 'Phần 1 · Ngôn ngữ Kotlin', where: 'Chạy và chấm ngay trong Trạm học' },
    { id: 'android', title: 'Phần 2 · Android với Kotlin', where: 'Làm trong Android Studio; Trạm học đọc project, chạy test, xem log điện thoại' },
    { id: 'project', title: 'Phần 3 · Project thật', where: 'Hai app hoàn chỉnh để đưa vào CV' },
  ],
  chapters: [
    { id: 'c01', part: 'kotlin', title: 'Khởi động: Kotlin cho người đã biết TypeScript', lessons: [
      'Chương trình Kotlin đầu tiên', 'Biến và kiểu dữ liệu: val, var, Int, Double…', 'Hàm: tham số mặc định, tham số có tên, hàm một dòng',
      'if và when là biểu thức', 'Vòng lặp và khoảng: for, while, repeat', 'Chuỗi và ký tự'] },
    { id: 'c02', part: 'kotlin', title: 'Null safety: hết lo undefined is not a function', lessons: [
      'Kiểu có thể null: String và String?', 'Gọi an toàn ?. và toán tử Elvis ?:', 'let, return sớm và smart cast', 'Toán tử !! và vì sao nên tránh',
      'toIntOrNull, chuỗi rỗng và dữ liệu nhập từ người dùng', 'lateinit và by lazy'] },
    { id: 'c03', part: 'kotlin', title: 'Collection và lambda', lessons: [
      'List, MutableList và chỉ số', 'Map và Set', 'Lambda, it và tham chiếu hàm ::', 'filter, map, count, sum, any, all, first',
      'sortedBy, groupBy, associateBy, partition', 'fold, reduce và tự viết hàm bậc cao', 'Sequence: khi nào lười tính có lợi', 'Scope function: let, apply, also, run, with',
      'Mảng: Array, IntArray và lưới 2 chiều'] },
    { id: 'c04', part: 'kotlin', title: 'Lập trình hướng đối tượng kiểu Kotlin', lessons: [
      'class, constructor, thuộc tính và init', 'data class: equals, copy, destructuring', 'Kế thừa: open, override, abstract',
      'interface và đa hình', 'object, companion object và hằng const val', 'enum class và sealed class với when đầy đủ nhánh',
      'Extension function và extension property', 'Phạm vi truy cập: private, internal, protected',
      'Nạp chồng toán tử, infix và sắp xếp nhiều tiêu chí'] },
    { id: 'c05', part: 'kotlin', title: 'Lỗi, generic và mã sạch', lessons: [
      'Exception, try/catch là biểu thức', 'require, check, error và Result/runCatching', 'Generic: hàm và class tổng quát, ràng buộc kiểu', 'Delegation (by) và typealias',
      'Generic nâng cao: out, in và reified', 'Lambda có receiver, inline và DSL nhỏ'] },
    { id: 'c06', part: 'kotlin', title: 'Coroutines: lập trình bất đồng bộ', lessons: [
      'suspend function: so với async/await của TypeScript', 'launch, async/await và runBlocking', 'Structured concurrency: coroutineScope, Job',
      'Dispatcher: Main, IO, Default', 'Hủy coroutine và timeout', 'Xử lý lỗi trong coroutine: try/catch, supervisorScope'] },
    { id: 'c07', part: 'kotlin', title: 'Flow', lessons: [
      'flow { emit() } và collect', 'Toán tử map, filter, onEach, catch', 'StateFlow và SharedFlow', 'combine, debounce và luồng dữ liệu cho UI'] },
    { id: 'c08', part: 'kotlin', title: 'Project Kotlin console: Quản lý chi tiêu', lessons: [
      'Phân tích yêu cầu và mô hình dữ liệu (data class, enum)', 'Xử lý nhập liệu và lỗi', 'Thống kê bằng collection', 'Viết test cho logic'] },

    { id: 'c09', part: 'android', title: 'Nền tảng Android', lessons: [
      'Cài Android Studio, tạo project, chạy trên điện thoại qua USB', 'Activity và vòng đời', 'Intent: mở màn hình khác, chia sẻ, mở link',
      'AndroidManifest và quyền (runtime permission)', 'Đọc log và sửa crash bằng Logcat'] },
    { id: 'c10', part: 'android', title: 'Jetpack Compose cơ bản', lessons: [
      'Composable, Text, Button, Image, Modifier', 'Layout: Column, Row, Box, Spacer', 'State: remember, mutableStateOf, state hoisting',
      'LazyColumn và danh sách', 'Theme, Material 3 và dark mode'] },
    { id: 'c11', part: 'android', title: 'ViewModel và kiến trúc UDF', lessons: [
      'ViewModel và vòng đời', 'StateFlow trong ViewModel, collectAsStateWithLifecycle', 'Unidirectional Data Flow: event lên, state xuống', 'SavedStateHandle và process death'] },
    { id: 'c12', part: 'android', title: 'Điều hướng', lessons: ['Navigation Compose: route và tham số', 'Back stack và điều hướng lồng nhau', 'Bottom navigation'] },
    { id: 'c13', part: 'android', title: 'Lưu dữ liệu', lessons: ['Room: Entity, DAO, Database', 'Room với Flow', 'DataStore cho cài đặt', 'Migration cơ bản'] },
    { id: 'c14', part: 'android', title: 'Gọi mạng', lessons: ['Retrofit và kotlinx.serialization', 'Xử lý lỗi mạng và trạng thái Loading/Success/Error', 'OkHttp interceptor: log, token', 'Offline-first: Room là nguồn sự thật'] },
    { id: 'c15', part: 'android', title: 'Dependency Injection và kiến trúc nhiều lớp', lessons: ['Vì sao cần DI', 'Hilt: @HiltAndroidApp, @Inject, @Module', 'Repository và UseCase', 'Tổ chức package theo tính năng'] },
    { id: 'c16', part: 'android', title: 'View truyền thống, chạy nền và hệ thống', lessons: ['XML layout và ViewBinding', 'RecyclerView, Adapter, DiffUtil', 'WorkManager', 'Notification và kênh thông báo'] },
    { id: 'c17', part: 'android', title: 'Kiểm thử và chuẩn bị phỏng vấn', lessons: ['Unit test ViewModel với coroutines-test', 'Compose UI test', 'Gradle, build variant, ký app', 'Ôn phỏng vấn intern/fresher Android: câu hỏi hay gặp'] },

    // Phần 3: nội dung chi tiết ở src/p01.js, src/p02.js; mỗi bài là một mốc trên trang dự án (data/roadmap.json).
    { id: 'p01', part: 'project', title: 'Project Kotlin 1: Ghi chú chi tiêu (Compose + Room + ViewModel)', lessons: [
      'Khởi tạo project: mô hình dữ liệu và khung màn hình', 'Tầng Room: bảng chi_tieu, DAO trả Flow và ánh xạ sang domain',
      'Repository và ViewModel danh sách: tìm không dấu, lọc danh mục', 'Màn danh sách: nhóm theo ngày, thẻ tổng tháng, xóa có Hoàn tác',
      'Điều hướng và màn Thêm/Sửa có kiểm tra dữ liệu', 'Thống kê tháng theo danh mục và Cài đặt bằng DataStore',
      'Bộ test cho project và hoàn thiện để đưa vào CV'] },
    { id: 'p02', part: 'project', title: 'Project Kotlin 2: App gọi API, offline-first (Retrofit + Room + Hilt + test)', lessons: [
      'Khung nhiều lớp và Hilt cho app đọc tin', 'Tầng mạng: Retrofit gọi HN Search API, DTO và mapper',
      'Room và repository offline-first: bảng cache và bài đã lưu', 'Tìm kiếm có debounce và trạng thái Đang tải / Lỗi / Rỗng',
      'Màn Chi tiết, tab Đã lưu và điều hướng ba tab', 'Đồng bộ nền định kỳ bằng WorkManager',
      'Bộ test cho project: mapper, repository, ViewModel, giao diện', 'Hoàn thiện: bản release, README và kể về project khi phỏng vấn'] },
  ],
};
