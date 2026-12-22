/* Chạy và chấm Kotlin thật (bỏ qua nếu máy không có IntelliJ IDEA / kotlinc). */
'use strict';
const assert = require('assert');
const K = require('../server/kotlin-runner.js');

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.stack || e)); }
}

const TESTS = [
  { name: 'khách', expr: 'describe(null)', expect: '"Khách"' },
  { name: 'tên viết hoa', expr: 'describe("lan")', expect: '"LAN"' },
  { name: 'danh sách', expr: 'evens(listOf(1, 2, 3, 4))', expect: 'listOf(2, 4)' },
  { name: 'mảng', expr: 'squares(3)', expect: 'intArrayOf(0, 1, 4)' },
];

(async () => {
  await t('dựng harness và đọc kết quả (không cần Kotlin)', async () => {
    const h = K.buildHarness(TESTS);
    assert.ok(h.includes('describe(null)') && h.includes('fun main()'));
    const r = K.parseHarnessOutput('__T__\t0\tPASS\t"Khách"\t"Khách"\t\n__T__\t1\tERR\tjava.lang.NullPointerException\t7\tlog\\nnext\n', TESTS.slice(0, 3));
    assert.strictEqual(r[0].status, 'OK');
    assert.strictEqual(r[1].status, 'RE');
    assert.strictEqual(r[1].line, 7);
    assert.strictEqual(r[1].stdout, 'log\nnext');
    assert.strictEqual(r[2].status, 'NR');
    const d = K.parseKotlinDiagnostics('C:\\x\\Solution.kt:3:14: error: initializer type mismatch: expected \'Int\', actual \'String\'.\nC:\\x\\Harness.kt:9:2: error: Unresolved reference \'describe\'.', ['Solution.kt', 'Harness.kt']);
    assert.strictEqual(d.length, 2);
    assert.strictEqual(d[0].line, 3);
    assert.ok(d[0].hint.includes('Kiểu'));
  });

  const k = K.findKotlin('');
  if (!k) { console.log('  (bỏ qua phần chạy thật: không tìm thấy Kotlin)'); }
  else {
    await t('bài đúng: Accepted cả 4 test (biểu thức, List, IntArray, chuỗi tiếng Việt)', async () => {
      const code = 'fun describe(name: String?): String = name?.uppercase() ?: "Khách"\nfun evens(xs: List<Int>) = xs.filter { it % 2 == 0 }\nfun squares(n: Int) = IntArray(n) { it * it }\n';
      const r = await K.runExercise({ code, tests: TESTS });
      assert.strictEqual(r.verdict, 'Accepted', JSON.stringify(r).slice(0, 600));
      assert.strictEqual(r.passed, 4);
    });

    await t('bài sai: Wrong Answer, chỉ ra giá trị nhận được và mong đợi', async () => {
      const code = 'fun describe(name: String?): String = name ?: "Khach"\nfun evens(xs: List<Int>) = xs.filter { it % 2 == 1 }\nfun squares(n: Int) = IntArray(n) { it * it }\n';
      const r = await K.runExercise({ code, tests: TESTS });
      assert.strictEqual(r.verdict, 'Wrong Answer');
      assert.strictEqual(r.results[0].actual, '"Khach"');
      assert.strictEqual(r.results[0].expected, '"Khách"');
      assert.strictEqual(r.results[3].status, 'OK');
    });

    await t('lỗi biên dịch trong code người dùng: đúng dòng, có gợi ý tiếng Việt', async () => {
      const code = 'fun describe(name: String?): String = name.uppercase()\nfun evens(xs: List<Int>) = xs\nval bad: Int = "x"\nfun squares(n: Int) = IntArray(n)\n';
      const r = await K.runExercise({ code, tests: TESTS });
      assert.strictEqual(r.verdict, 'Compile Error');
      assert.ok(r.diagnostics.some(d => d.line === 1 && d.hint), JSON.stringify(r.diagnostics));
      assert.ok(r.diagnostics.some(d => d.line === 3));
    });

    await t('thiếu hàm đề yêu cầu: báo rõ là sai tên/thiếu hàm', async () => {
      const r = await K.runExercise({ code: 'fun describ(name: String?) = "x"\n', tests: TESTS.slice(0, 1) });
      assert.strictEqual(r.verdict, 'Compile Error');
      assert.ok(/Hàm chưa đúng tên/.test(r.error), r.error);
    });

    await t('lỗi khi chạy: Runtime Error kèm dòng trong Solution.kt', async () => {
      const code = 'fun describe(name: String?): String {\n    val s: String = name!!\n    return s\n}\nfun evens(xs: List<Int>) = xs\nfun squares(n: Int) = IntArray(n)\n';
      const r = await K.runExercise({ code, tests: TESTS.slice(0, 1) });
      assert.strictEqual(r.verdict, 'Runtime Error');
      assert.strictEqual(r.results[0].line, 2, JSON.stringify(r.results[0]));
      assert.ok(r.diagnostics.some(d => d.line === 2));
    });

    await t('chương trình đọc stdin, in stdout; vòng lặp vô hạn bị dừng', async () => {
      const r = await K.runExercise({ code: 'fun main() {\n    val n = readln().trim().toInt()\n    println("Xin chào " + n * 2)\n}\n', tests: [{ stdin: '21\n', stdout: 'Xin chào 42' }] });
      assert.strictEqual(r.verdict, 'Accepted', JSON.stringify(r).slice(0, 500));
      const loop = await K.runExercise({ code: 'fun describe(name: String?): String { while (true) {} }\n', tests: TESTS.slice(0, 1) });
      assert.strictEqual(loop.verdict, 'Time Limit Exceeded');
    });

    await t('coroutines: async/await và delay chạy được', async () => {
      const code = [
        'import kotlinx.coroutines.*',
        '',
        'suspend fun total(): Int = coroutineScope {',
        '    val a = async { delay(50); 20 }',
        '    val b = async { delay(50); 22 }',
        '    a.await() + b.await()',
        '}',
        'fun answer(): Int = runBlocking { total() }',
      ].join('\n');
      const r = await K.runExercise({ code, tests: [{ expr: 'answer()', expect: '42' }] });
      assert.strictEqual(r.verdict, 'Accepted', JSON.stringify(r).slice(0, 600));
    });

    await t('kiểm lỗi khi gõ: nhanh sau lần đầu', async () => {
      const t0 = Date.now();
      const r = await K.lintKotlin('fun main() {\n    val x: Int = "a"\n}\n');
      assert.strictEqual(r.ok, true);
      assert.strictEqual(r.diagnostics[0].line, 2);
      assert.ok(Date.now() - t0 < 5000, 'lint mất ' + (Date.now() - t0) + ' ms');
    });
    K.shutdown();
  }
  console.log(fail ? `${pass} đạt, ${fail} lỗi` : `${pass} test Kotlin đạt`);
  process.exitCode = fail ? 1 : 0;
})();
