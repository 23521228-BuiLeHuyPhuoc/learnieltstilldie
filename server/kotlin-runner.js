/* Chạy và chấm Kotlin trên máy, không cần cài thêm gì: dùng trình biên dịch Kotlin và Java có sẵn trong IntelliJ IDEA
   (hoặc kotlinc + java tự cài, chỉ ra trong Cài đặt).
   - Giữ một "máy chủ biên dịch" (JVM chạy sẵn, gọi K2JVMCompiler trong tiến trình) để mỗi lần biên dịch chỉ ~0,5 giây
     thay vì ~12 giây. Lần đầu tiên cần ~5 giây để khởi động.
   - Bài tập chấm bằng test: mỗi test là một biểu thức Kotlin (expr) và giá trị mong đợi (expect), hoặc chương trình đọc
     stdin và in ra stdout. Code người dùng nằm ở Solution.kt nên số dòng báo lỗi khớp đúng ô code.
   - Kiểm lỗi khi đang gõ: chỉ biên dịch, trả lỗi theo dòng/cột. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const RUN_TIMEOUT_MS = 6000;
const COMPILE_TIMEOUT_MS = 60000;
const MAX_CODE_CHARS = 30000;
const MAX_OUT = 64 * 1024;
const WORK_ROOT = path.join(os.tmpdir(), 'tram-hoc-kotlin');

// ---------- Tìm Kotlin ----------
function exists(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
function dirs(p) { try { return fs.readdirSync(p, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(p, d.name)); } catch (e) { return []; } }
function fromIdeaDir(dir) {
  const home = path.join(dir, 'plugins', 'Kotlin', 'kotlinc');
  const lib = path.join(home, 'lib');
  const java = path.join(dir, 'jbr', 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
  if (exists(path.join(lib, 'kotlin-compiler.jar')) && exists(path.join(lib, 'kotlin-stdlib.jar')) && exists(java)) {
    const co = path.join(lib, 'kotlinx-coroutines-core-jvm.jar');
    return { java, home, compilerJar: path.join(lib, 'kotlin-compiler.jar'), stdlibJar: path.join(lib, 'kotlin-stdlib.jar'), coroutinesJar: exists(co) ? co : '', source: dir };
  }
  return null;
}
function kotlinVersion(home) {
  try { return fs.readFileSync(path.join(home, 'build.txt'), 'utf8').trim(); } catch (e) { return ''; }
}
// Thứ tự: Cài đặt (thư mục IntelliJ hoặc thư mục kotlinc), rồi IntelliJ trong các chỗ cài thường gặp.
function findKotlin(custom) {
  const c = String(custom || '').trim().replace(/^["']|["']$/g, '');
  if (c) {
    const viaIdea = fromIdeaDir(c);
    if (viaIdea) return Object.assign(viaIdea, { version: kotlinVersion(viaIdea.home) });
    const lib = path.join(c, 'lib');
    if (exists(path.join(lib, 'kotlin-compiler.jar'))) {
      const javaHome = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java') : 'java';
      const co = path.join(lib, 'kotlinx-coroutines-core-jvm.jar');
      return { java: javaHome, home: c, compilerJar: path.join(lib, 'kotlin-compiler.jar'), stdlibJar: path.join(lib, 'kotlin-stdlib.jar'), coroutinesJar: exists(co) ? co : '', source: c, version: kotlinVersion(c) };
    }
  }
  const la = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
  const candidates = []
    .concat(dirs(path.join(la, 'Programs')).filter(d => /IntelliJ|Android Studio/i.test(path.basename(d))))
    .concat(pf.reduce((a, p) => a.concat(dirs(path.join(p, 'JetBrains')).filter(d => /IntelliJ/i.test(path.basename(d)))), []))
    .concat(pf.map(p => path.join(p, 'Android', 'Android Studio')))
    .concat(dirs(path.join(la, 'JetBrains', 'Toolbox', 'apps')).reduce((a, d) => a.concat([d], dirs(d), dirs(path.join(d, 'ch-0')).reduce((x, y) => x.concat(dirs(y)), [])), []));
  for (const d of candidates) {
    const k = fromIdeaDir(d);
    if (k) return Object.assign(k, { version: kotlinVersion(k.home) });
  }
  return null;
}

// ---------- Tiến trình con ----------
function runProcess(cmd, args, opts) {
  const o = opts || {};
  return new Promise(resolve => {
    let child;
    try { child = spawn(cmd, args, { cwd: o.cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); }
    catch (e) { return resolve({ error: e.message }); }
    let out = '', err = '', done = false, timedOut = false;
    const finish = code => { if (done) return; done = true; clearTimeout(t); resolve({ code, out, err, timedOut }); };
    const t = setTimeout(() => { timedOut = true; try { child.kill(); } catch (e) { /* đã thoát */ } finish(null); }, o.timeoutMs || RUN_TIMEOUT_MS);
    child.stdout.on('data', d => { if (out.length < MAX_OUT) out += d.toString('utf8'); });
    child.stderr.on('data', d => { if (err.length < MAX_OUT) err += d.toString('utf8'); });
    child.on('error', e => { err += e.message; finish(-1); });
    child.on('close', code => finish(code));
    child.stdin.on('error', () => { /* tiến trình đóng sớm */ });
    child.stdin.end(o.stdin || '', 'utf8');
  });
}

// ---------- Máy chủ biên dịch ----------
const SERVER_SRC = `import org.jetbrains.kotlin.cli.jvm.K2JVMCompiler
import java.io.*
import java.util.Base64

// Máy chủ biên dịch của Trạm học: mỗi dòng stdin là các tham số kotlinc cách nhau bằng tab.
fun main() {
    val reader = BufferedReader(InputStreamReader(System.\`in\`, Charsets.UTF_8))
    val out = PrintStream(FileOutputStream(FileDescriptor.out), true, "UTF-8")
    out.println("__READY__")
    while (true) {
        val line = reader.readLine() ?: break
        if (line.isBlank()) continue
        val args = line.split('\\t').toTypedArray()
        val buf = ByteArrayOutputStream()
        val ps = PrintStream(buf, true, "UTF-8")
        val code = try { K2JVMCompiler().exec(ps, *args).code } catch (e: Throwable) { e.printStackTrace(ps); 3 }
        out.println("__RESULT__\\t" + code + "\\t" + Base64.getEncoder().encodeToString(buf.toByteArray()))
    }
}
`;

class CompileServer {
  constructor(k) { this.k = k; this.proc = null; this.queue = Promise.resolve(); this.buf = ''; this.waiters = []; this.starting = null; }
  async ensureJar() {
    const tag = crypto.createHash('sha1').update(this.k.compilerJar + '|' + (this.k.version || '') + '|' + SERVER_SRC).digest('hex').slice(0, 10);
    const dir = path.join(WORK_ROOT, 'server-' + tag);
    const jar = path.join(dir, 'server.jar');
    if (exists(jar)) return jar;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'CompileServer.kt'), SERVER_SRC);
    const r = await runProcess(this.k.java, ['-cp', this.k.compilerJar, 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler',
      path.join(dir, 'CompileServer.kt'), '-cp', this.k.compilerJar, '-d', jar, '-kotlin-home', this.k.home, '-nowarn'], { timeoutMs: COMPILE_TIMEOUT_MS * 2 });
    if (!exists(jar)) throw new Error('Không dựng được máy chủ biên dịch Kotlin: ' + String(r.err || r.out || r.error || '').slice(0, 400));
    return jar;
  }
  start() {
    if (this.proc) return Promise.resolve();
    if (this.starting) return this.starting;
    this.starting = (async () => {
      const jar = await this.ensureJar();
      const cp = [jar, this.k.compilerJar, this.k.stdlibJar].join(path.delimiter);
      const p = spawn(this.k.java, ['-Xshare:auto', '-XX:+UseSerialGC', '-Dfile.encoding=UTF-8', '-cp', cp, 'CompileServerKt'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      this.proc = p;
      this.buf = '';
      p.stdout.on('data', d => {
        this.buf += d.toString('utf8');
        let i;
        while ((i = this.buf.indexOf('\n')) >= 0) {
          const line = this.buf.slice(0, i).replace(/\r$/, ''); this.buf = this.buf.slice(i + 1);
          if (line === '__READY__' || line.startsWith('__RESULT__')) { const w = this.waiters.shift(); if (w) w(line); }
        }
      });
      p.stderr.on('data', () => { /* cảnh báo của JVM, bỏ qua */ });
      const dead = () => { this.proc = null; while (this.waiters.length) this.waiters.shift()('__DEAD__'); };
      p.on('close', dead);
      p.on('error', dead);
      const ready = await this.next(COMPILE_TIMEOUT_MS);
      if (ready !== '__READY__') { this.stop(); throw new Error('Máy chủ biên dịch Kotlin không khởi động được'); }
    })().finally(() => { this.starting = null; });
    return this.starting;
  }
  next(timeoutMs) {
    return new Promise(resolve => {
      const t = setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) this.waiters.splice(i, 1); resolve('__TIMEOUT__'); }, timeoutMs);
      const w = line => { clearTimeout(t); resolve(line); };
      this.waiters.push(w);
    });
  }
  // Biên dịch lần lượt từng yêu cầu (một tiến trình phục vụ một yêu cầu một lúc).
  compile(args) {
    const job = this.queue.then(async () => {
      await this.start();
      this.proc.stdin.write(args.join('\t') + '\n');
      const line = await this.next(COMPILE_TIMEOUT_MS);
      if (line === '__TIMEOUT__') { this.stop(); return { code: -1, log: 'Biên dịch quá lâu, đã dừng.' }; }
      if (line === '__DEAD__') return { code: -1, log: 'Máy chủ biên dịch Kotlin bị tắt giữa chừng, thử lại nhé.' };
      const parts = line.split('\t');
      return { code: Number(parts[1]), log: Buffer.from(parts[2] || '', 'base64').toString('utf8') };
    });
    this.queue = job.catch(() => {});
    return job;
  }
  stop() { if (this.proc) { try { this.proc.kill(); } catch (e) { /* đã tắt */ } this.proc = null; } }
}

let shared = null;
function serverFor(k) {
  if (!shared || shared.k.compilerJar !== k.compilerJar) { if (shared) shared.stop(); shared = new CompileServer(k); }
  return shared;
}

// ---------- Lỗi biên dịch ----------
// "…/Solution.kt:3:14: error: initializer type mismatch …"
function parseKotlinDiagnostics(log, files) {
  const out = [];
  String(log || '').split(/\r?\n/).forEach(l => {
    const m = l.match(/([^\\/:]+\.kt):(\d+):(\d+):\s+(error|warning):\s+(.*)$/);
    if (!m) return;
    if (files && !files.includes(m[1])) return;
    out.push({ file: m[1], line: Number(m[2]), col: Number(m[3]), severity: m[4] === 'warning' ? 'warning' : 'error', message: m[5].trim(), hint: hintFor(m[5]) });
  });
  return out;
}
const HINTS = [
  [/Unresolved reference/i, 'Tên này chưa được khai báo: kiểm tra chính tả, hoặc khai báo biến/hàm trước khi dùng.'],
  [/type mismatch|Type mismatch|Argument type mismatch|Return type mismatch/i, 'Kiểu dữ liệu không khớp: ví dụ gán String cho biến Int.'],
  [/Only safe \(\?\.\) or non-null asserted \(!!\.\) calls are allowed|nullable receiver/i, 'Biến có thể null: dùng ?. hoặc ?: (đừng vội dùng !!).'],
  [/Val cannot be reassigned/i, 'val không gán lại được; cần đổi thì khai báo var.'],
  [/Expecting '\)'|Expecting '\}'|Expecting an element|Expecting an expression/i, 'Cú pháp chưa đủ: thiếu dấu ngoặc hoặc thiếu biểu thức.'],
  [/'when' expression must be exhaustive|must be exhaustive/i, 'when dùng như biểu thức phải có đủ mọi nhánh (thêm else).'],
  [/No value passed for parameter/i, 'Gọi hàm thiếu tham số.'],
  [/Missing return|A 'return' expression required/i, 'Hàm có kiểu trả về nhưng thiếu return.'],
];
function hintFor(msg) { const h = HINTS.find(([re]) => re.test(msg)); return h ? h[1] : ''; }

// ---------- Harness chấm bằng biểu thức ----------
// tests: [{ name, expr, expect }] — expr và expect là biểu thức Kotlin, ví dụ expr: 'describe(null)', expect: '"Khách"'.
function buildHarness(tests) {
  const lines = [
    '// Harness chấm bài của Trạm học (sinh tự động)',
    'private fun __q(s: String): String = buildString { for (c in s) when (c) { \'\\\\\' -> append("\\\\\\\\"); \'\\t\' -> append("\\\\t"); \'\\n\' -> append("\\\\n"); \'\\r\' -> append("\\\\r"); else -> append(c) } }',
    'private fun __show(v: Any?): String = when (v) {',
    '    null -> "null"',
    '    is String -> "\\"" + v + "\\""',
    '    is Char -> "\'" + v + "\'"',
    '    is IntArray -> v.joinToString(", ", "[", "]")',
    '    is LongArray -> v.joinToString(", ", "[", "]")',
    '    is DoubleArray -> v.joinToString(", ", "[", "]")',
    '    is BooleanArray -> v.joinToString(", ", "[", "]")',
    '    is CharArray -> v.joinToString(", ", "[", "]") { "\'" + it + "\'" }',
    '    is Array<*> -> v.joinToString(", ", "[", "]") { __show(it) }',
    '    is List<*> -> v.joinToString(", ", "[", "]") { __show(it) }',
    '    is Set<*> -> v.joinToString(", ", "{", "}") { __show(it) }',
    '    is Map<*, *> -> v.entries.joinToString(", ", "{", "}") { __show(it.key) + "=" + __show(it.value) }',
    '    is Pair<*, *> -> "(" + __show(v.first) + ", " + __show(v.second) + ")"',
    '    else -> v.toString()',
    '}',
    'private fun __eq(a: Any?, b: Any?): Boolean = when {',
    '    a is IntArray && b is IntArray -> a.contentEquals(b)',
    '    a is LongArray && b is LongArray -> a.contentEquals(b)',
    '    a is DoubleArray && b is DoubleArray -> a.size == b.size && a.indices.all { Math.abs(a[it] - b[it]) < 1e-9 }',
    '    a is BooleanArray && b is BooleanArray -> a.contentEquals(b)',
    '    a is CharArray && b is CharArray -> a.contentEquals(b)',
    '    a is Array<*> && b is Array<*> -> a.contentDeepEquals(b)',
    '    a is Double && b is Double -> Math.abs(a - b) < 1e-9',
    '    a is Float && b is Float -> Math.abs(a - b) < 1e-6f',
    '    else -> a == b',
    '}',
    'private fun __lineOf(t: Throwable): Int = t.stackTrace.firstOrNull { it.fileName == "Solution.kt" }?.lineNumber ?: 0',
    'fun main() {',
    '    val __orig = System.out',
  ];
  (tests || []).forEach((t, i) => {
    lines.push(
      '    run {',
      '        val __buf = java.io.ByteArrayOutputStream()',
      '        System.setOut(java.io.PrintStream(__buf, true, "UTF-8"))',
      '        val __line: String = try {',
      '            val __a: Any? = (' + t.expr + ')',
      '            val __e: Any? = (' + t.expect + ')',
      '            "__T__\\t' + i + '\\t" + (if (__eq(__a, __e)) "PASS" else "FAIL") + "\\t" + __q(__show(__a)) + "\\t" + __q(__show(__e))',
      '        } catch (__t: Throwable) {',
      '            "__T__\\t' + i + '\\tERR\\t" + __q(__t.toString()) + "\\t" + __lineOf(__t)',
      '        }',
      '        System.setOut(__orig)',
      '        __orig.println(__line + "\\t" + __q(__buf.toString("UTF-8").take(800)))',
      '    }'
    );
  });
  lines.push('}');
  return lines.join('\n') + '\n';
}
const unq = s => String(s || '').replace(/\\(\\|t|n|r)/g, (m, c) => (c === 't' ? '\t' : c === 'n' ? '\n' : c === 'r' ? '\r' : '\\'));
function parseHarnessOutput(out, tests) {
  const byIdx = {};
  String(out || '').split(/\r?\n/).forEach(l => {
    if (!l.startsWith('__T__\t')) return;
    const p = l.split('\t');
    const i = Number(p[1]);
    if (p[2] === 'ERR') byIdx[i] = { status: 'RE', error: unq(p[3]), line: Number(p[4]) || 0, stdout: unq(p[5]) };
    else byIdx[i] = { status: p[2] === 'PASS' ? 'OK' : 'WA', actual: unq(p[3]), expected: unq(p[4]), stdout: unq(p[5]) };
  });
  return (tests || []).map((t, i) => Object.assign({ index: i, name: t.name || ('Test ' + (i + 1)), expr: t.expr, hidden: Boolean(t.hidden) }, byIdx[i] || { status: 'NR', error: 'Không chạy tới test này (chương trình dừng sớm hoặc quá giờ).' }));
}

// ---------- Cổng chung ----------
function newWorkDir() {
  const d = path.join(WORK_ROOT, 'job-' + Date.now().toString(36) + '-' + crypto.randomBytes(3).toString('hex'));
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function cleanup(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* bỏ qua */ } }

async function compileFiles(k, dir, files) {
  const outDir = path.join(dir, 'out');
  const t0 = Date.now();
  const extra = k.coroutinesJar ? ['-cp', k.coroutinesJar] : []; // kotlinx.coroutines cho chương Coroutines và Flow
  const r = await serverFor(k).compile(files.map(f => path.join(dir, f)).concat(extra, ['-d', outDir, '-kotlin-home', k.home, '-nowarn', '-jvm-target', '17']));
  return { ok: r.code === 0, outDir, log: r.log, ms: Date.now() - t0 };
}
function runClass(k, outDir, mainClass, stdin) {
  return runProcess(k.java, ['-XX:TieredStopAtLevel=1', '-Xshare:auto', '-Xss16m', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8',
    '-cp', [outDir, k.stdlibJar, k.coroutinesJar].filter(Boolean).join(path.delimiter), mainClass], { stdin, timeoutMs: RUN_TIMEOUT_MS });
}
function guard(code) {
  const c = String(code || '').replace(/\r\n/g, '\n');
  if (c.length > MAX_CODE_CHARS) throw new Error('Code quá dài');
  return c;
}

// Kiểm lỗi khi đang gõ: chỉ biên dịch Solution.kt.
async function lintKotlin(code, opts) {
  const k = findKotlin(opts && opts.kotlinHome);
  if (!k) return { ok: false, unavailable: true, error: 'Chưa tìm thấy Kotlin (IntelliJ IDEA) trên máy', diagnostics: [] };
  const dir = newWorkDir();
  try {
    fs.writeFileSync(path.join(dir, 'Solution.kt'), guard(code));
    const c = await compileFiles(k, dir, ['Solution.kt']);
    return { ok: true, diagnostics: parseKotlinDiagnostics(c.log, ['Solution.kt']), ms: c.ms };
  } finally { cleanup(dir); }
}

// Chạy chương trình của người dùng (có hàm main), trả stdout.
async function runProgram(code, opts) {
  const o = opts || {};
  const k = findKotlin(o.kotlinHome);
  if (!k) return { ok: false, error: 'Chưa tìm thấy Kotlin (IntelliJ IDEA) trên máy' };
  const dir = newWorkDir();
  try {
    fs.writeFileSync(path.join(dir, 'Solution.kt'), guard(code));
    const c = await compileFiles(k, dir, ['Solution.kt']);
    const diagnostics = parseKotlinDiagnostics(c.log, ['Solution.kt']);
    if (!c.ok) return { ok: true, verdict: 'Compile Error', diagnostics, compileMs: c.ms };
    if (!/\bfun\s+main\s*\(/.test(code)) return { ok: true, verdict: 'No Main', diagnostics, compileMs: c.ms, error: 'Code chưa có hàm main() để chạy. Thêm fun main() { … } nhé.' };
    const t0 = Date.now();
    const r = await runClass(k, c.outDir, 'SolutionKt', o.stdin || '');
    return {
      ok: true, verdict: r.timedOut ? 'Time Limit Exceeded' : (r.code === 0 ? 'OK' : 'Runtime Error'), diagnostics,
      stdout: r.out, stderr: cleanStderr(r.err), runMs: Date.now() - t0, compileMs: c.ms,
    };
  } finally { cleanup(dir); }
}
function cleanStderr(s) {
  return String(s || '').split(/\r?\n/).filter(l => !/^WARNING: |^OpenJDK 64-Bit Server VM warning/.test(l)).join('\n').trim().slice(0, 4000);
}

// Chấm bài tập: tests dạng biểu thức ({ expr, expect }) hoặc chương trình ({ stdin, stdout }).
async function runExercise(input, opts) {
  const o = opts || {};
  const k = findKotlin(o.kotlinHome);
  if (!k) return { ok: false, error: 'Chưa tìm thấy Kotlin (IntelliJ IDEA) trên máy' };
  const code = guard(input && input.code);
  const tests = Array.isArray(input && input.tests) ? input.tests : [];
  const exprTests = tests.filter(t => t && typeof t.expr === 'string');
  const ioTests = tests.filter(t => t && typeof t.stdout === 'string');
  const dir = newWorkDir();
  try {
    fs.writeFileSync(path.join(dir, 'Solution.kt'), code);
    const files = ['Solution.kt'];
    if (exprTests.length) { fs.writeFileSync(path.join(dir, 'Harness.kt'), buildHarness(exprTests)); files.push('Harness.kt'); }
    const c = await compileFiles(k, dir, files);
    const all = parseKotlinDiagnostics(c.log, files);
    const diagnostics = all.filter(d => d.file === 'Solution.kt');
    if (!c.ok) {
      // Lỗi chỉ nằm ở Harness.kt: thường là thiếu hàm hoặc sai tên/kiểu so với đề.
      const harnessErr = all.filter(d => d.file === 'Harness.kt' && d.severity === 'error').slice(0, 3).map(d => d.message);
      return { ok: true, verdict: 'Compile Error', diagnostics, compileMs: c.ms,
        error: diagnostics.some(d => d.severity === 'error') ? '' : (harnessErr.length ? 'Hàm chưa đúng tên, tham số hoặc kiểu trả về như đề yêu cầu: ' + harnessErr.join(' · ') : 'Biên dịch không thành công') };
    }
    const results = [];
    const t0 = Date.now();
    if (exprTests.length) {
      const r = await runClass(k, c.outDir, 'HarnessKt', '');
      const parsed = parseHarnessOutput(r.out, exprTests);
      if (r.timedOut) parsed.forEach(p => { if (p.status === 'NR') { p.status = 'TLE'; p.error = 'Quá ' + (RUN_TIMEOUT_MS / 1000) + ' giây (có thể vòng lặp vô hạn).'; } });
      results.push.apply(results, parsed);
    }
    for (let i = 0; i < ioTests.length; i++) {
      const t = ioTests[i];
      const r = await runClass(k, c.outDir, 'SolutionKt', t.stdin || '');
      const norm = s => String(s || '').replace(/\r\n/g, '\n').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').trim();
      const status = r.timedOut ? 'TLE' : r.code !== 0 ? 'RE' : (norm(r.out) === norm(t.stdout) ? 'OK' : 'WA');
      results.push({ index: exprTests.length + i, name: t.name || ('Test ' + (exprTests.length + i + 1)), hidden: Boolean(t.hidden), stdin: t.stdin || '', status, actual: r.out.slice(0, 4000), expected: t.stdout, error: status === 'RE' ? cleanStderr(r.err) : '' });
    }
    const passed = results.filter(r => r.status === 'OK').length;
    const verdict = passed === results.length ? 'Accepted'
      : results.some(r => r.status === 'TLE') ? 'Time Limit Exceeded'
        : results.some(r => r.status === 'RE' || r.status === 'NR') ? 'Runtime Error' : 'Wrong Answer';
    // Lỗi khi chạy có số dòng trong Solution.kt: thêm vào để gạch đỏ trong ô code.
    results.filter(r => r.status === 'RE' && r.line > 0).forEach(r => diagnostics.push({ file: 'Solution.kt', line: r.line, col: 1, severity: 'error', message: r.error, hint: 'Lỗi khi chạy test "' + r.name + '"' }));
    return { ok: true, verdict, passed, total: results.length, results, diagnostics, compileMs: c.ms, runMs: Date.now() - t0 };
  } finally { cleanup(dir); }
}

function status(opts) {
  const k = findKotlin(opts && opts.kotlinHome);
  return k ? { ok: true, version: k.version, source: k.source, warm: Boolean(shared && shared.proc) } : { ok: false, error: 'Chưa tìm thấy Kotlin. Cài IntelliJ IDEA (bản Community miễn phí) hoặc chỉ đường dẫn trong Cài đặt.' };
}
// Khởi động sẵn máy chủ biên dịch (gọi khi mở trang Xưởng Kotlin) để lần chấm đầu không phải chờ.
function warmUp(opts) {
  const k = findKotlin(opts && opts.kotlinHome);
  if (!k) return Promise.resolve(false);
  return serverFor(k).start().then(() => true, () => false);
}
function shutdown() { if (shared) shared.stop(); }

module.exports = { findKotlin, status, warmUp, shutdown, lintKotlin, runProgram, runExercise, buildHarness, parseHarnessOutput, parseKotlinDiagnostics, hintFor, RUN_TIMEOUT_MS };
