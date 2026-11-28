/* Phòng lab Android: các hàm đọc log Gradle, kết quả JUnit XML, danh sách máy adb, log crash. Dữ liệu mẫu tự dựng, không chạy Gradle. */
'use strict';
const assert = require('assert');
const A = require('../server/android-lab.js');

let pass = 0, fail = 0;
const assertDeep = (a, b) => assert.deepStrictEqual(a, b);
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}

t('lỗi biên dịch Kotlin trong log Gradle: tách file, dòng, cột, phân biệt main và test', () => {
  const log = [
    '> Task :app:compileDebugKotlin FAILED',
    "e: file:///E:/Android/tram-hoc-lab/lab/app/src/main/kotlin/vn/tramhoc/lab/bai/GioHang.kt:7:12 Unresolved reference 'tongg'.",
    "e: file:///E:/Android/tram-hoc-lab/lab/app/src/main/kotlin/vn/tramhoc/lab/bai/GioHang.kt:7:12 Unresolved reference 'tongg'.",
    'w: file:///E:/Android/tram-hoc-lab/lab/app/src/main/kotlin/vn/tramhoc/lab/bai/GioHang.kt:3:5 Variable \'x\' is never used.',
    "e: file:///E:/Android/tram-hoc-lab/lab/app/src/test/kotlin/vn/tramhoc/lab/bai/BaiTest.kt:12:20 Unresolved reference 'tinhTong'.",
  ].join('\n');
  const d = A.parseGradleDiagnostics(log);
  assert.strictEqual(d.length, 3, 'bỏ dòng trùng');
  assert.deepStrictEqual([d[0].file, d[0].where, d[0].line, d[0].col, d[0].severity], ['GioHang.kt', 'main', 7, 12, 'error']);
  assert.ok(d[0].hint.includes('import'));
  assert.strictEqual(d[1].severity, 'warning');
  assert.deepStrictEqual([d[2].file, d[2].where], ['BaiTest.kt', 'test']);
});

t('lỗi KSP (Room/Hilt) và lỗi layout XML cũng được đọc', () => {
  const log = [
    'e: [ksp] E:\\Android\\tram-hoc-lab\\lab\\app\\src\\main\\kotlin\\vn\\tramhoc\\lab\\bai\\ChiTieuDao.kt:9: There is a problem with the query: no such table: chitieu',
    'ERROR: E:\\Android\\tram-hoc-lab\\lab\\app\\src\\main\\res\\layout\\bai_item.xml:5: AAPT: error: attribute android:textt not found.',
  ].join('\n');
  const d = A.parseGradleDiagnostics(log);
  assert.strictEqual(d.length, 2);
  assert.deepStrictEqual([d[0].file, d[0].line, d[0].where], ['ChiTieuDao.kt', 9, 'main']);
  assert.ok(d[0].hint.includes('SQL'));
  assert.deepStrictEqual([d[1].file, d[1].line], ['bai_item.xml', 5]);
});

t('lỗi javac của code Hilt sinh ra (thiếu binding) cũng được đọc, kèm gợi ý', () => {
  const log = 'E:\\Android\\tram-hoc-lab\\lab\\app\\build\\generated\\ksp\\debugUnitTest\\java\\vn\\tramhoc\\lab\\bai\\BaiTest_HiltComponents.java:131: error: [Dagger/MissingBinding] vn.tramhoc.lab.bai.KhoBai cannot be provided without an @Provides-annotated method.';
  const d = A.parseGradleDiagnostics(log);
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].file, 'BaiTest_HiltComponents.java');
  assert.ok(d[0].hint.includes('Hilt'));
});

t('JUnit XML: đạt, sai so sánh, lỗi khi chạy kèm dòng trong file người học', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<testsuite name="vn.tramhoc.lab.bai.BaiTest" tests="3" failures="2">
  <testcase name="tổng ba món" classname="vn.tramhoc.lab.bai.BaiTest" time="0.01"/>
  <testcase name="giỏ rỗng" classname="vn.tramhoc.lab.bai.BaiTest" time="0.01">
    <failure message="expected:&lt;0&gt; but was:&lt;1&gt;" type="java.lang.AssertionError">java.lang.AssertionError: expected:&lt;0&gt; but was:&lt;1&gt;
	at org.junit.Assert.fail(Assert.java:89)
	at vn.tramhoc.lab.bai.BaiTest.gio_rong(BaiTest.kt:15)</failure>
  </testcase>
  <testcase name="món null" classname="vn.tramhoc.lab.bai.BaiTest" time="0.01">
    <failure message="java.lang.NullPointerException" type="java.lang.NullPointerException">java.lang.NullPointerException
	at vn.tramhoc.lab.bai.GioHangKt.tongTien(GioHang.kt:9)
	at vn.tramhoc.lab.bai.BaiTest.mon_null(BaiTest.kt:20)</failure>
  </testcase>
</testsuite>`;
  const r = A.parseJunitXml(xml, ['GioHang.kt']);
  assert.strictEqual(r.length, 3);
  assert.deepStrictEqual([r[0].name, r[0].status], ['tổng ba món', 'OK']);
  assert.strictEqual(r[1].status, 'WA');
  assert.deepStrictEqual(A.explainAssertion(r[1].message), { expected: '0', actual: '1' });
  assert.deepStrictEqual([r[2].status, r[2].file, r[2].line], ['RE', 'GioHang.kt', 9]);
});

t('so sánh chuỗi (ComparisonFailure): bỏ dấu [ ] đánh dấu phần khác nhau; danh sách thì giữ nguyên', () => {
  assertDeep(A.explainAssertion('expected:<Chào buổi [sáng]> but was:<Chào buổi [tối]>', 'org.junit.ComparisonFailure'), { expected: 'Chào buổi sáng', actual: 'Chào buổi tối' });
  assertDeep(A.explainAssertion('expected:<[Chào buổi tối]> but was:<[]>', 'org.junit.ComparisonFailure'), { expected: 'Chào buổi tối', actual: '' });
  assertDeep(A.explainAssertion('expected:<[A, B]> but was:<[A]>', 'java.lang.AssertionError'), { expected: '[A, B]', actual: '[A]' });
});

t('ensurePackage: tự thêm dòng package khi thiếu và báo số dòng lệch', () => {
  assert.deepStrictEqual(A.ensurePackage('package vn.tramhoc.lab.bai\nfun a() = 1').offset, 0);
  const p = A.ensurePackage('fun a() = 1');
  assert.strictEqual(p.offset, 2);
  assert.ok(p.code.startsWith('package vn.tramhoc.lab.bai\n\nfun a'));
});

t('validFileName: chỉ nhận file Kotlin trong gói bài và layout bai_*.xml', () => {
  assert.strictEqual(A.validFileName('GioHang.kt'), 'kt');
  assert.strictEqual(A.validFileName('bai_item_chi_tieu.xml'), 'xml');
  assert.strictEqual(A.validFileName('../MainActivity.kt'), '');
  assert.strictEqual(A.validFileName('item.xml'), '');
  assert.strictEqual(A.validFileName('a.kt'), '');
});

t('local.properties: đường dẫn SDK Windows được escape đúng', () => {
  assert.strictEqual(A.localProps('E:\\Android\\Sdk'), 'sdk.dir=E\\:\\\\Android\\\\Sdk\n');
});

t('adb devices -l: đọc máy đang cắm, trạng thái unauthorized', () => {
  const out = 'List of devices attached\nR58N12ABCDE            device usb:1-1 product:a52qnsxx model:SM_A525F device:a52q transport_id:1\nemulator-5554          unauthorized transport_id:2\n\n';
  const d = A.parseDevices(out);
  assert.strictEqual(d.length, 2);
  assert.deepStrictEqual([d[0].serial, d[0].state, d[0].model], ['R58N12ABCDE', 'device', 'SM A525F']);
  assert.strictEqual(d[1].state, 'unauthorized');
});

t('log crash: tách khối FATAL EXCEPTION, lọc theo gói, mới nhất trước', () => {
  const log = [
    '--------- beginning of crash',
    '11-28 14:01:02.123 E/AndroidRuntime( 1234): FATAL EXCEPTION: main',
    '11-28 14:01:02.123 E/AndroidRuntime( 1234): Process: com.example.chitieu, PID: 1234',
    '11-28 14:01:02.123 E/AndroidRuntime( 1234): java.lang.NullPointerException: ten must not be null',
    '11-28 14:01:02.123 E/AndroidRuntime( 1234): 	at com.example.chitieu.MainActivity.onCreate(MainActivity.kt:21)',
    '11-28 14:05:00.000 E/AndroidRuntime( 2222): FATAL EXCEPTION: main',
    '11-28 14:05:00.000 E/AndroidRuntime( 2222): Process: com.khac.app, PID: 2222',
    '11-28 14:05:00.000 E/AndroidRuntime( 2222): java.lang.IllegalStateException: boom',
  ].join('\n');
  const all = A.extractCrashes(log);
  assert.strictEqual(all.length, 2);
  assert.strictEqual(all[0].process, 'com.khac.app', 'mới nhất trước');
  const mine = A.extractCrashes(log, 'com.example.chitieu');
  assert.strictEqual(mine.length, 1);
  assert.ok(mine[0].exception.includes('NullPointerException'));
  assert.ok(mine[0].text.includes('MainActivity.kt:21'));
  assert.strictEqual(mine[0].time, '11-28 14:01:02');
});

t('app đang mở trên điện thoại (dumpsys activity)', () => {
  const out = '  ResumedActivity: ActivityRecord{1a2b u0 com.example.chitieu/.MainActivity t12}\n  topResumedActivity=ActivityRecord{1a2b u0 com.example.chitieu/.MainActivity t12}';
  assert.deepStrictEqual(A.parseForeground(out), { package: 'com.example.chitieu', activity: 'com.example.chitieu.MainActivity' });
  assert.strictEqual(A.parseForeground('không có gì'), null);
});

console.log(pass + ' test đạt, ' + fail + ' test lỗi');
if (fail) process.exitCode = 1;
