/* Phòng lab Android của Trạm học (Phần 2 Xưởng Kotlin).
   - Chấm bài: chép code bài tập vào một project Android dựng sẵn (data/android/lab-template → thư mục lab), chạy unit test thật
     bằng Gradle (Robolectric cho phần cần Android, Compose UI test chạy trên JVM), đọc kết quả JUnit XML.
   - Render @Preview của Compose ra ảnh PNG bằng Android CLI (android preview render).
   - Điện thoại qua USB: danh sách máy, chụp màn hình, đọc log crash, xem app nào đang mở.
   - Chạy test trong project Android của người học (Phần 3).
   Hàm thuần (parse...) có test trong tests/android-lab.test.js. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const TEMPLATE = path.join(__dirname, '..', 'data', 'android', 'lab-template');
const PKG = 'vn.tramhoc.lab.bai';
const PKG_PATH = ['vn', 'tramhoc', 'lab', 'bai'];
const CHECK_TIMEOUT_MS = 240000;      // lần đầu sau khi khởi động daemon có thể mất 1–2 phút
const PREPARE_TIMEOUT_MS = 1800000;   // tải thư viện lần đầu
const PREVIEW_TIMEOUT_MS = 300000;
const PROJECT_TIMEOUT_MS = 900000;
const MAX_OUT = 400000;

function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }

// ---------- Tìm Android Studio, SDK, adb ----------
function findAndroid(settings) {
  const s = settings || {};
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const studioCands = [s.androidStudioDir, 'C:\\Program Files\\Android\\Android Studio', path.join(local, 'Programs', 'Android Studio'), 'E:\\Android\\Android Studio'].filter(Boolean);
  const studio = studioCands.find(d => isFile(path.join(d, 'jbr', 'bin', 'java.exe'))) || '';
  const sdkCands = [s.androidSdkDir, process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, 'E:\\Android\\Sdk', path.join(local, 'Android', 'Sdk')].filter(Boolean);
  const sdk = sdkCands.find(d => isDir(path.join(d, 'platforms'))) || '';
  const adbCands = [sdk && path.join(sdk, 'platform-tools', 'adb.exe'), 'C:\\platform-tools\\adb.exe'].filter(Boolean);
  const adb = adbCands.find(isFile) || '';
  const cli = sdk && isFile(path.join(sdk, 'cmdline-tools', 'latest', 'bin', 'android.exe')) ? path.join(sdk, 'cmdline-tools', 'latest', 'bin', 'android.exe') : '';
  const base = sdk ? path.dirname(sdk) : path.join(os.homedir(), 'tram-hoc-android');
  const labDir = s.androidLabDir || path.join(base, 'tram-hoc-lab', 'lab');
  const gradleHome = process.env.GRADLE_USER_HOME || (sdk && isDir(path.join(base, '.gradle')) ? path.join(base, '.gradle') : '');
  const java = studio ? path.join(studio, 'jbr') : '';
  const missing = [];
  if (!studio) missing.push('Android Studio (cần Java đi kèm: thư mục jbr)');
  if (!sdk) missing.push('Android SDK');
  return { ok: missing.length === 0, studio, java, sdk, adb, cli, labDir, gradleHome, error: missing.length ? 'Chưa tìm thấy ' + missing.join(' và ') : '' };
}

function envFor(a) {
  const env = Object.assign({}, process.env);
  if (a.java) env.JAVA_HOME = a.java;
  if (a.sdk) { env.ANDROID_HOME = a.sdk; env.ANDROID_SDK_ROOT = a.sdk; }
  if (a.gradleHome) env.GRADLE_USER_HOME = a.gradleHome;
  return env;
}

// ---------- Tiến trình con ----------
function run(cmd, args, opts) {
  const o = opts || {};
  return new Promise(resolve => {
    let child;
    try { child = spawn(cmd, args, { cwd: o.cwd, env: o.env, windowsHide: true, shell: false, windowsVerbatimArguments: Boolean(o.verbatim) }); }
    catch (e) { return resolve({ code: -1, out: '', err: e.message, bin: null }); }
    const chunks = [];
    let out = '', err = '', done = false, timedOut = false;
    const finish = code => {
      if (done) return; done = true; clearTimeout(t);
      resolve({ code, out, err, timedOut, bin: o.binary ? Buffer.concat(chunks) : null });
    };
    const t = setTimeout(() => {
      timedOut = true;
      // gradlew.bat chạy qua cmd: phải giết cả cây tiến trình
      if (process.platform === 'win32') spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
      else try { child.kill('SIGKILL'); } catch (e) { /* đã thoát */ }
      setTimeout(() => finish(null), 1500);
    }, o.timeoutMs || 60000);
    child.stdout.on('data', d => { if (o.binary) chunks.push(d); else if (out.length < MAX_OUT) out += d.toString('utf8'); if (o.onData) o.onData(d.toString('utf8')); });
    child.stderr.on('data', d => { if (err.length < MAX_OUT) err += d.toString('utf8'); if (o.onData) o.onData(d.toString('utf8')); });
    child.on('error', e => { err += e.message; finish(-1); });
    child.on('close', code => finish(code));
  });
}
// Gọi gradlew.bat bằng đường dẫn đầy đủ (môi trường có thể đặt NoDefaultCurrentDirectoryInExePath nên cmd không tìm trong thư mục hiện tại).
// Dòng lệnh tự dựng theo mẫu cmd /s /c ""C:\a b\gradlew.bat" tham_so" để đường dẫn có dấu cách vẫn chạy.
function cmdQuote(s) { return /[\s"&|<>^()]/.test(s) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s); }
function gradle(a, dir, args, opts) {
  const o = opts || {};
  if (process.platform !== 'win32') return run(path.join(dir, 'gradlew'), ['--console=plain'].concat(args), { cwd: dir, env: envFor(a), timeoutMs: o.timeoutMs, onData: o.onData });
  const line = [path.join(dir, 'gradlew.bat'), '--console=plain'].concat(args).map(cmdQuote).join(' ');
  return run(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"' + line + '"'], { cwd: dir, env: envFor(a), timeoutMs: o.timeoutMs, onData: o.onData, verbatim: true });
}

// Chỉ một việc Gradle chạy trên thư mục lab tại một lúc.
let labQueue = Promise.resolve();
function withLab(fn) {
  const p = labQueue.then(fn, fn);
  labQueue = p.catch(() => {});
  return p;
}

// ---------- Chuẩn bị thư mục lab ----------
function listFiles(dir, rel) {
  const out = [];
  (fs.readdirSync(dir, { withFileTypes: true }) || []).forEach(d => {
    const r = rel ? rel + '/' + d.name : d.name;
    if (d.isDirectory()) { if (!['build', '.gradle', '.kotlin'].includes(d.name)) out.push.apply(out, listFiles(path.join(dir, d.name), r)); }
    else out.push(r);
  });
  return out.sort();
}
// Bỏ qua kiểu xuống dòng (git trên Windows có thể đổi LF ↔ CRLF khi checkout, ví dụ worktree của server học).
function templateHash() {
  const h = crypto.createHash('sha1');
  listFiles(TEMPLATE, '').forEach(r => {
    const b = fs.readFileSync(path.join(TEMPLATE, r));
    h.update(r);
    h.update(/\.(jar|png|webp)$/i.test(r) ? b : b.toString('utf8').replace(/\r\n/g, '\n'));
  });
  return h.digest('hex').slice(0, 12);
}
function localProps(sdk) { return 'sdk.dir=' + sdk.replace(/\\/g, '\\\\').replace(/:/g, '\\:') + '\n'; }
function syncTemplate(a) {
  fs.mkdirSync(a.labDir, { recursive: true });
  listFiles(TEMPLATE, '').forEach(r => {
    const dst = path.join(a.labDir, r);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(TEMPLATE, r), dst);
  });
  fs.writeFileSync(path.join(a.labDir, 'local.properties'), localProps(a.sdk));
}
function readyMark(a) { return path.join(a.labDir, '.tram-hoc-ready'); }
function labReady(a) {
  try { return fs.readFileSync(readyMark(a), 'utf8').trim() === templateHash(); } catch (e) { return false; }
}

const prep = { running: false, startedAt: 0, log: '', error: '', finishedAt: 0, promise: null };
function prepareLab(settings) {
  const a = findAndroid(settings);
  if (!a.ok) return { ok: false, error: a.error };
  if (prep.running) return { ok: true, running: true };
  prep.running = true; prep.startedAt = Date.now(); prep.log = ''; prep.error = ''; prep.finishedAt = 0;
  prep.promise = withLab(async () => {
    try {
      syncTemplate(a);
      clearExercise(a);
      // Một bài nhỏ để Gradle tải đủ thư viện (kể cả Robolectric) trong lần đầu.
      writeExerciseFiles(a, [{ path: 'KhoiDong.kt', code: 'fun khoiDong(): Int = 1\n' }]);
      writeTestFile(a, WARMUP_TEST);
      const r = await gradle(a, a.labDir, [':app:testDebugUnitTest', '--tests', PKG + '.*'], { timeoutMs: PREPARE_TIMEOUT_MS, onData: d => { prep.log = (prep.log + d).slice(-4000); } });
      if (r.code === 0) fs.writeFileSync(readyMark(a), templateHash());
      else prep.error = r.timedOut ? 'Quá thời gian khi tải thư viện. Kiểm tra mạng rồi thử lại.' : 'Gradle báo lỗi: ' + tailLines(r.out + '\n' + r.err, 12);
    } catch (e) { prep.error = e.message; }
    finally { clearExercise(a); prep.running = false; prep.finishedAt = Date.now(); }
  });
  return { ok: true, running: true };
}
// Dùng trong script: chuẩn bị (nếu cần) rồi chờ xong. Trả về '' nếu sẵn sàng, ngược lại là thông báo lỗi.
async function ensureLabReady(settings) {
  const a = findAndroid(settings);
  if (!a.ok) return a.error;
  if (labReady(a)) return '';
  const r = prepareLab(settings);
  if (!r.ok) return r.error;
  await prep.promise;
  return labReady(a) ? '' : (prep.error || 'Chuẩn bị phòng lab không thành công');
}
const WARMUP_TEST = `package ${PKG}

import androidx.test.core.app.ApplicationProvider
import android.content.Context
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BaiTest {
  @Test fun \`khởi động phòng lab\`() {
    val ctx = ApplicationProvider.getApplicationContext<Context>()
    assertEquals(1, khoiDong())
    assertEquals("vn.tramhoc.lab", ctx.packageName)
  }
}
`;

function status(settings) {
  const a = findAndroid(settings);
  return {
    ok: a.ok, error: a.error, studio: a.studio, sdk: a.sdk, adb: Boolean(a.adb), cli: Boolean(a.cli), labDir: a.labDir,
    labReady: a.ok ? labReady(a) : false,
    preparing: prep.running, prepareError: prep.error, prepareLog: prep.running ? tailLines(prep.log, 6) : '',
    prepareSeconds: prep.running ? Math.round((Date.now() - prep.startedAt) / 1000) : 0,
  };
}

// ---------- Ghi bài tập vào lab ----------
function mainDir(a) { return path.join.apply(path, [a.labDir, 'app', 'src', 'main', 'kotlin'].concat(PKG_PATH)); }
function testDir(a) { return path.join.apply(path, [a.labDir, 'app', 'src', 'test', 'kotlin'].concat(PKG_PATH)); }
function layoutDir(a) { return path.join(a.labDir, 'app', 'src', 'main', 'res', 'layout'); }
function clearExercise(a) {
  [mainDir(a), testDir(a)].forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* chưa có */ } });
  try { fs.readdirSync(layoutDir(a)).filter(f => /^bai_/.test(f)).forEach(f => fs.unlinkSync(path.join(layoutDir(a), f))); } catch (e) { /* chưa có */ }
}

// Tên file hợp lệ: Kotlin trong gói bài, hoặc layout XML tên bai_*.xml.
function validFileName(p) {
  const n = String(p || '');
  if (/^[A-Z][A-Za-z0-9_]{0,60}\.kt$/.test(n)) return 'kt';
  if (/^bai_[a-z0-9_]{1,60}\.xml$/.test(n)) return 'xml';
  return '';
}
// Thiếu dòng package thì tự thêm; trả về số dòng đã chèn để trừ khi báo lỗi.
function ensurePackage(code) {
  const src = String(code || '');
  if (/^\s*package\s+[\w.]+/m.test(src.split('\n').slice(0, 30).join('\n'))) return { code: src, offset: 0 };
  return { code: 'package ' + PKG + '\n\n' + src, offset: 2 };
}
function writeExerciseFiles(a, files) {
  const offsets = {};
  fs.mkdirSync(mainDir(a), { recursive: true });
  (files || []).forEach(f => {
    const kind = validFileName(f.path);
    if (!kind) throw new Error('Tên file không hợp lệ: ' + f.path);
    if (String(f.code || '').length > 60000) throw new Error('File quá dài: ' + f.path);
    if (kind === 'kt') {
      // dir: 'test' → đặt cạnh BaiTest trong app/src/test (bài tự viết test); BaiTest.kt là tên dành riêng
      if (f.path === 'BaiTest.kt') throw new Error('Tên file BaiTest.kt dành cho test chấm bài');
      const p = ensurePackage(f.code);
      offsets[f.path] = p.offset;
      const dich = f.dir === 'test' ? testDir(a) : mainDir(a);
      fs.mkdirSync(dich, { recursive: true });
      fs.writeFileSync(path.join(dich, f.path), p.code);
    } else {
      fs.mkdirSync(layoutDir(a), { recursive: true });
      fs.writeFileSync(path.join(layoutDir(a), f.path), String(f.code || ''));
    }
  });
  return offsets;
}
function writeTestFile(a, code) {
  fs.mkdirSync(testDir(a), { recursive: true });
  fs.writeFileSync(path.join(testDir(a), 'BaiTest.kt'), String(code || ''));
}

// ---------- Đọc lỗi biên dịch từ log Gradle ----------
const HINTS = [
  [/Unresolved reference/i, 'Tên này chưa có: kiểm tra chính tả, thiếu import, hoặc chưa khai báo.'],
  [/Argument type mismatch|Type mismatch|Return type mismatch|Initializer type mismatch/i, 'Kiểu dữ liệu không khớp với chỗ cần dùng.'],
  [/Only safe \(\?\.\) or non-null asserted/i, 'Giá trị có thể null: dùng ?. hoặc ?: (đừng vội dùng !!).'],
  [/@Composable invocations can only happen/i, 'Hàm @Composable chỉ được gọi bên trong một hàm @Composable khác.'],
  [/Suspend function .* should be called only from a coroutine/i, 'Hàm suspend chỉ gọi được trong coroutine (viewModelScope.launch, runTest...) hoặc trong hàm suspend khác.'],
  [/Val cannot be reassigned/i, 'val không gán lại được; cần đổi thì dùng var (hoặc MutableStateFlow).'],
  [/Expecting|Unexpected tokens|Syntax error/i, 'Cú pháp chưa đủ: thiếu dấu ngoặc, dấu phẩy hoặc biểu thức.'],
  [/must be exhaustive/i, 'when dùng như biểu thức phải đủ mọi nhánh (thêm else hoặc đủ các lớp con sealed).'],
  [/No value passed for parameter/i, 'Gọi hàm hoặc tạo đối tượng còn thiếu tham số.'],
  [/is not abstract and does not implement abstract member/i, 'Lớp chưa cài đủ các hàm mà interface/lớp cha yêu cầu (override).'],
  [/There are multiple good constructors|Cannot find setter|Cannot figure out how to/i, 'Room chưa hiểu cấu trúc này: kiểm tra @Entity, @PrimaryKey và kiểu dữ liệu của các cột.'],
  [/There is a problem with the query|no such table|no such column/i, 'Câu SQL trong @Query sai: tên bảng hoặc tên cột không khớp @Entity.'],
  [/MissingBinding|cannot be provided without/i, 'Hilt không biết cách tạo kiểu này: thêm @Inject constructor hoặc một hàm @Provides/@Binds trong @Module.'],
  [/AAPT: error/i, 'File layout XML có lỗi: kiểm tra thẻ đóng/mở và tên thuộc tính android:...'],
];
function hintFor(msg) { const h = HINTS.find(([re]) => re.test(msg)); return h ? h[1] : ''; }

function parseGradleDiagnostics(log) {
  const out = [];
  const seen = new Set();
  String(log || '').split(/\r?\n/).forEach(l => {
    let m = l.match(/^([ew]):\s+(?:\[ksp\]\s+)?(?:file:\/\/\/?)?(.+?\.kt):(\d+):?(\d+)?:?\s+(.*)$/);
    let d = null;
    if (m) d = { severity: m[1] === 'w' ? 'warning' : 'error', full: m[2], line: Number(m[3]), col: Number(m[4] || 1), message: m[5].trim() };
    if (!d) {
      m = l.match(/(?:ERROR:\s*)?(.+?\.xml):(\d+):\s*(?:AAPT:\s*)?error:\s*(.*)$/i);
      if (m) d = { severity: 'error', full: m[1], line: Number(m[2]), col: 1, message: m[3].trim() };
    }
    if (!d) {
      // Lỗi javac trong code Hilt/Dagger sinh ra, ví dụ: …\BaiTest_HiltComponents.java:120: error: [Dagger/MissingBinding] …
      m = l.match(/^(.+?\.java):(\d+):\s*error:\s*(.*)$/);
      if (m) d = { severity: 'error', full: m[1], line: Number(m[2]), col: 1, message: m[3].trim() };
    }
    if (!d) return;
    const file = d.full.replace(/\\/g, '/').split('/').pop();
    const where = /\/src\/test\//.test(d.full.replace(/\\/g, '/')) ? 'test' : 'main';
    const key = where + file + d.line + d.message;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ file, where, line: d.line, col: d.col, severity: d.severity, message: d.message, hint: hintFor(d.message) });
  });
  return out;
}

// ---------- Đọc kết quả JUnit XML ----------
function unescapeXml(s) {
  return String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&');
}
// Trả về [{ className, name, status: OK|WA|RE|SKIP, message, type, line, file }]
function parseJunitXml(xml, userFiles) {
  const files = userFiles || [];
  const out = [];
  const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
  let m;
  while ((m = re.exec(String(xml || '')))) {
    const attrs = m[1];
    const body = m[3] || '';
    const name = unescapeXml((attrs.match(/\bname="([^"]*)"/) || [])[1] || '');
    const className = unescapeXml((attrs.match(/\bclassname="([^"]*)"/) || [])[1] || '');
    const f = body.match(/<(failure|error)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/);
    if (/<skipped/.test(body)) { out.push({ className, name, status: 'SKIP', message: '' }); continue; }
    if (!f) { out.push({ className, name, status: 'OK', message: '' }); continue; }
    const type = unescapeXml((f[2].match(/\btype="([^"]*)"/) || [])[1] || '');
    let message = unescapeXml((f[2].match(/\bmessage="([^"]*)"/) || [])[1] || '');
    const stack = unescapeXml(f[3] || '');
    if (!message) message = stack.split('\n')[0] || type;
    const assertion = /AssertionError|ComparisonFailure|AssertionFailedError/.test(type) || /^(java\.lang\.)?AssertionError/.test(message);
    // Dòng đầu tiên trong stack trace thuộc file của người học
    let line = 0, file = '';
    const fr = stack.match(new RegExp('at ' + PKG.replace(/\./g, '\\.') + '\\.[\\w$.<>]+\\(([A-Z][\\w]*\\.kt):(\\d+)\\)', 'g')) || [];
    for (const s of fr) {
      const mm = s.match(/\(([\w]+\.kt):(\d+)\)/);
      if (mm && (!files.length || files.includes(mm[1]))) { file = mm[1]; line = Number(mm[2]); break; }
    }
    message = message.replace(/^java\.lang\.AssertionError:\s*/, '').replace(/^org\.junit\.ComparisonFailure:\s*/, '');
    out.push({ className, name, status: assertion ? 'WA' : 'RE', type, message: message.slice(0, 1200), line, file });
  }
  return out;
}
function readResults(a, userFiles) {
  const dir = path.join(a.labDir, 'app', 'build', 'test-results', 'testDebugUnitTest');
  let files = [];
  try { files = fs.readdirSync(dir).filter(f => /^TEST-.*\.xml$/.test(f)); } catch (e) { return []; }
  const out = [];
  files.sort().forEach(f => out.push.apply(out, parseJunitXml(fs.readFileSync(path.join(dir, f), 'utf8'), userFiles)));
  return out;
}

// Dịch thông báo so sánh thường gặp sang dạng dễ đọc: expected:<1> but was:<2>
// ComparisonFailure (so sánh chuỗi) bọc phần khác nhau trong [ ], ví dụ expected:<Chào buổi [sáng]> but was:<Chào buổi [tối]>:
// bỏ cặp dấu đánh dấu đó để người học thấy đúng chuỗi.
function explainAssertion(msg, type) {
  const m = String(msg || '').match(/expected:\s*<([\s\S]*?)>\s*but was:\s*<([\s\S]*?)>\s*$/);
  if (!m) return null;
  const go = s => /ComparisonFailure/.test(type || '') ? s.replace(/^([\s\S]*?)\[([\s\S]*)\]([\s\S]*)$/, '$1$2$3') : s;
  return { expected: go(m[1]), actual: go(m[2]) };
}

function tailLines(s, n) { return String(s || '').split(/\r?\n/).filter(l => l.trim()).slice(-n).join('\n'); }

// ---------- Chấm bài ----------
// input: { files: [{ path, code }], testCode }
async function checkExercise(input, settings) {
  const a = findAndroid(settings);
  if (!a.ok) return { ok: false, error: a.error, needSetup: true };
  if (!labReady(a)) return { ok: false, error: 'Phòng lab Android chưa chuẩn bị xong (lần đầu cần tải thư viện).', needPrepare: true };
  const files = Array.isArray(input && input.files) ? input.files : [];
  if (!files.length) return { ok: false, error: 'Chưa có file code nào để chấm' };
  if (!input.testCode) return { ok: false, error: 'Bài tập thiếu test' };
  return withLab(async () => {
    const t0 = Date.now();
    clearExercise(a);
    let offsets;
    try { offsets = writeExerciseFiles(a, files); }
    catch (e) { return { ok: false, error: e.message }; }
    writeTestFile(a, input.testCode);
    try { fs.rmSync(path.join(a.labDir, 'app', 'build', 'test-results', 'testDebugUnitTest'), { recursive: true, force: true }); } catch (e) { /* chưa có */ }
    const r = await gradle(a, a.labDir, ['--offline', ':app:testDebugUnitTest', '--tests', PKG + '.*'], { timeoutMs: input.timeoutMs || CHECK_TIMEOUT_MS });
    const log = r.out + '\n' + r.err;
    const userNames = files.map(f => f.path);
    const all = parseGradleDiagnostics(log);
    const diagnostics = all.filter(d => d.file !== 'BaiTest.kt' && userNames.includes(d.file))
      .map(d => Object.assign({}, d, { line: Math.max(1, d.line - (offsets[d.file] || 0)) }));
    const ms = Date.now() - t0;
    if (r.timedOut) return { ok: true, verdict: 'Time Limit Exceeded', error: 'Quá ' + Math.round((input.timeoutMs || CHECK_TIMEOUT_MS) / 1000) + ' giây. Có thể code bị treo (vòng lặp vô hạn, chờ Flow không bao giờ kết thúc).', diagnostics, results: [], ms };
    const compileFailed = /compile\w*Kotlin|kspDebug\w*Kotlin|mergeDebugResources|processDebug\w*Resources|parseDebugLocalResources/i.test(tailLines(log, 40)) && /FAILED/.test(log) && !readResults(a, userNames).length;
    if (compileFailed || (r.code !== 0 && all.some(d => d.severity === 'error') && !readResults(a, userNames).length)) {
      // Lỗi không nằm trong file của người học: ở BaiTest.kt (sai tên/kiểu so với đề) hoặc code Hilt sinh ra (thiếu binding)
      const testErrs = all.filter(d => d.severity === 'error' && !userNames.includes(d.file)).slice(0, 4);
      const userErr = diagnostics.some(d => d.severity === 'error');
      return { ok: true, verdict: 'Compile Error', diagnostics, results: [], ms,
        error: userErr ? '' : testErrs.length ? 'Code biên dịch được nhưng chưa khớp tên, tham số hoặc kiểu mà đề yêu cầu: ' + testErrs.map(d => d.message).join(' · ') : 'Biên dịch không thành công: ' + tailLines(log.replace(/^.*(Run with|Get more help|Learn more|BUILD FAILED|\* Try).*$/gm, ''), 6) };
    }
    const results = readResults(a, userNames).map(t => {
      const x = t.status === 'WA' ? explainAssertion(t.message, t.type) : null;
      return { name: t.name, status: t.status, message: t.message, expected: x ? x.expected : undefined, actual: x ? x.actual : undefined, line: t.line ? Math.max(1, t.line - (offsets[t.file] || 0)) : 0, file: t.file };
    }).filter(t => t.status !== 'SKIP');
    if (!results.length) return { ok: true, verdict: 'Error', error: 'Không đọc được kết quả test. ' + tailLines(log, 8), diagnostics, results: [], ms };
    results.filter(t => t.status === 'RE' && t.line).forEach(t => diagnostics.push({ file: t.file, line: t.line, col: 1, severity: 'error', message: t.message, hint: 'Lỗi khi chạy test "' + t.name + '"' }));
    const passed = results.filter(t => t.status === 'OK').length;
    const verdict = passed === results.length ? 'Accepted' : results.some(t => t.status === 'RE') ? 'Runtime Error' : 'Wrong Answer';
    return { ok: true, verdict, passed, total: results.length, results, diagnostics, ms };
  });
}

// ---------- Render @Preview ----------
// input: { files: [{ path, code }], fqn: 'vn.tramhoc.lab.bai.TenFileKt.TenPreview' }
async function renderPreview(input, settings) {
  const a = findAndroid(settings);
  if (!a.ok) return { ok: false, error: a.error };
  if (!a.cli) return { ok: false, error: 'Chưa có Android CLI (cmdline-tools/latest/bin/android.exe) trong SDK' };
  if (!labReady(a)) return { ok: false, error: 'Phòng lab Android chưa chuẩn bị xong.', needPrepare: true };
  const fqn = String(input && input.fqn || '');
  if (!/^vn\.tramhoc\.lab\.bai\.[A-Za-z0-9_]+Kt\.[A-Za-z0-9_]+$/.test(fqn)) return { ok: false, error: 'Tên Preview không hợp lệ' };
  return withLab(async () => {
    const t0 = Date.now();
    clearExercise(a);
    let offsets;
    try { offsets = writeExerciseFiles(a, input.files || []); } catch (e) { return { ok: false, error: e.message }; }
    const outDir = path.join(a.labDir, 'build', 'tram-hoc-preview');
    try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (e) { /* chưa có */ }
    const r = await run(a.cli, ['--sdk=' + a.sdk, 'preview', 'render', '.?:app', '--fqn=' + fqn, '--output=' + outDir, '--format=json', '--', '--offline'], { cwd: a.labDir, env: envFor(a), timeoutMs: PREVIEW_TIMEOUT_MS });
    const pngs = [];
    (function walk(d) { try { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.png$/i.test(e.name)) pngs.push(p); }); } catch (e) { /* không có */ } })(outDir);
    if (!pngs.length) {
      const diags = parseGradleDiagnostics(r.out + '\n' + r.err).filter(d => d.where === 'main').map(d => Object.assign({}, d, { line: Math.max(1, d.line - (offsets[d.file] || 0)) }));
      return { ok: false, error: diags.length ? 'Code chưa biên dịch được' : 'Chưa render được Preview. ' + tailLines(r.out + '\n' + r.err, 6), diagnostics: diags, ms: Date.now() - t0 };
    }
    const img = fs.readFileSync(pngs.sort()[0]);
    return { ok: true, image: 'data:image/png;base64,' + img.toString('base64'), ms: Date.now() - t0 };
  });
}

// ---------- Điện thoại qua adb ----------
function parseDevices(out) {
  return String(out || '').split(/\r?\n/).slice(1).map(l => l.trim()).filter(Boolean).map(l => {
    const parts = l.split(/\s+/);
    const info = {};
    parts.slice(2).forEach(p => { const i = p.indexOf(':'); if (i > 0) info[p.slice(0, i)] = p.slice(i + 1); });
    return { serial: parts[0], state: parts[1], model: (info.model || '').replace(/_/g, ' '), device: info.device || '' };
  }).filter(d => d.serial && !/^\*/.test(d.serial));
}
// Tách các khối crash "FATAL EXCEPTION" trong logcat (bộ đệm crash).
function extractCrashes(log, pkg) {
  const lines = String(log || '').split(/\r?\n/);
  const blocks = [];
  let cur = null;
  lines.forEach(l => {
    if (/FATAL EXCEPTION/.test(l)) { if (cur) blocks.push(cur); cur = { time: (l.match(/^(\d\d-\d\d \d\d:\d\d:\d\d)/) || [])[1] || '', lines: [l] }; return; }
    if (cur) {
      if (/AndroidRuntime|^\s*(at |Caused by|\.\.\.)/.test(l) || /E\/AndroidRuntime|E AndroidRuntime/.test(l)) cur.lines.push(l);
      else if (l.trim() && cur.lines.length > 2) { blocks.push(cur); cur = null; }
    }
  });
  if (cur) blocks.push(cur);
  return blocks.map(b => {
    const text = b.lines.map(l => l.replace(/^.*?AndroidRuntime(\(\s*\d+\))?:\s?/, '')).join('\n').trim();
    const proc = (text.match(/Process:\s*([\w.:]+)/) || [])[1] || '';
    const exc = (text.split('\n').find(l => /Exception|Error/.test(l) && !/FATAL EXCEPTION/.test(l)) || '').trim();
    return { time: b.time, process: proc.split(':')[0], exception: exc.slice(0, 300), text: text.slice(0, 6000) };
  }).filter(b => !pkg || b.process === pkg).reverse();
}
function parseForeground(out) {
  const m = String(out || '').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*?\s([\w.]+)\/([\w.$]+)/);
  if (!m) return null;
  const act = m[2].startsWith('.') ? m[1] + m[2] : m[2];
  return { package: m[1], activity: act };
}
function adbArgs(serial, rest) { return (serial ? ['-s', serial] : []).concat(rest); }
function needAdb(a) { return a.adb ? null : { ok: false, error: 'Chưa thấy adb (Android SDK platform-tools)' }; }
async function devices(settings) {
  const a = findAndroid(settings); const e = needAdb(a); if (e) return e;
  const r = await run(a.adb, ['devices', '-l'], { timeoutMs: 15000 });
  return { ok: true, devices: parseDevices(r.out) };
}
function validSerial(s) { return !s || /^[\w.:-]{1,64}$/.test(s); }
async function screenshot(serial, settings) {
  const a = findAndroid(settings); const e = needAdb(a); if (e) return e;
  if (!validSerial(serial)) return { ok: false, error: 'Mã máy không hợp lệ' };
  const r = await run(a.adb, adbArgs(serial, ['exec-out', 'screencap', '-p']), { timeoutMs: 20000, binary: true });
  if (!r.bin || r.bin.length < 100 || r.bin[0] !== 0x89) return { ok: false, error: 'Không chụp được màn hình. ' + (r.err || '').trim().slice(0, 300) };
  return { ok: true, image: 'data:image/png;base64,' + r.bin.toString('base64') };
}
async function crashLog(serial, pkg, settings) {
  const a = findAndroid(settings); const e = needAdb(a); if (e) return e;
  if (!validSerial(serial)) return { ok: false, error: 'Mã máy không hợp lệ' };
  if (pkg && !/^[\w.]{1,200}$/.test(pkg)) return { ok: false, error: 'Tên gói không hợp lệ' };
  const r = await run(a.adb, adbArgs(serial, ['logcat', '-d', '-b', 'crash', '-v', 'time', '-t', '600']), { timeoutMs: 20000 });
  if (r.code !== 0 && !r.out) return { ok: false, error: (r.err || 'adb logcat lỗi').trim().slice(0, 300) };
  return { ok: true, crashes: extractCrashes(r.out, pkg || '').slice(0, 5) };
}
async function foreground(serial, settings) {
  const a = findAndroid(settings); const e = needAdb(a); if (e) return e;
  if (!validSerial(serial)) return { ok: false, error: 'Mã máy không hợp lệ' };
  const r = await run(a.adb, adbArgs(serial, ['shell', 'dumpsys', 'activity', 'activities']), { timeoutMs: 20000 });
  const fg = parseForeground(r.out);
  return fg ? Object.assign({ ok: true }, fg) : { ok: false, error: 'Không đọc được app đang mở. Mở khóa màn hình điện thoại rồi thử lại.' };
}

// ---------- Chạy test trong project Android của người học ----------
const projectRun = { running: false };
async function runProjectTests(dir, settings) {
  const a = findAndroid(settings);
  if (!a.ok) return { ok: false, error: a.error };
  if (!dir || !isFile(path.join(dir, 'gradlew.bat'))) return { ok: false, error: 'Thư mục project chưa có gradlew.bat (chọn thư mục gốc của project Android)' };
  if (projectRun.running) return { ok: false, error: 'Đang chạy test project, chờ xong đã' };
  projectRun.running = true;
  const t0 = Date.now();
  try {
    const r = await gradle(a, dir, ['testDebugUnitTest'], { timeoutMs: PROJECT_TIMEOUT_MS });
    const log = r.out + '\n' + r.err;
    const results = [];
    (function walk(d, depth) {
      if (depth > 6) return;
      let ents = [];
      try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
      ents.forEach(e => {
        if (!e.isDirectory()) return;
        if (['node_modules', '.git', '.gradle', 'src', 'intermediates', 'generated', 'tmp'].includes(e.name)) return;
        const p = path.join(d, e.name);
        if (e.name === 'testDebugUnitTest' && /test-results$/.test(d)) {
          fs.readdirSync(p).filter(f => /^TEST-.*\.xml$/.test(f)).forEach(f => results.push.apply(results, parseJunitXml(fs.readFileSync(path.join(p, f), 'utf8'))));
        } else walk(p, depth + 1);
      });
    })(dir, 0);
    const diagnostics = parseGradleDiagnostics(log).filter(d => d.severity === 'error').slice(0, 30);
    const passed = results.filter(t => t.status === 'OK').length;
    return { ok: true, buildOk: r.code === 0, timedOut: r.timedOut, passed, total: results.filter(t => t.status !== 'SKIP').length,
      results: results.slice(0, 300), diagnostics, tail: r.code === 0 ? '' : tailLines(log, 15), ms: Date.now() - t0 };
  } finally { projectRun.running = false; }
}

module.exports = {
  findAndroid, status, prepareLab, ensureLabReady, labHash: templateHash, checkExercise, renderPreview, devices, screenshot, crashLog, foreground, runProjectTests,
  parseGradleDiagnostics, parseJunitXml, parseDevices, extractCrashes, parseForeground, ensurePackage, validFileName, explainAssertion, localProps, hintFor,
  PKG, TEMPLATE,
};
