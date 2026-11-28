// node tests/project.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const P = require('../server/project.js');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('thẻ cần kiểm lại sau 45 ngày', () => {
  assert.strictEqual(C.cardStale({ verified: '2026-11-27' }, '2027-01-11'), false); // đúng 45 ngày
  assert.strictEqual(C.cardStale({ verified: '2026-11-27' }, '2027-01-12'), true);  // 46 ngày
  assert.strictEqual(C.cardStale({ verified: '2026-11-27' }, '2026-12-01', 3), true);
  assert.strictEqual(C.cardStale({}, '2026-11-27'), true);
  assert.strictEqual(C.cardStale({ verified: 'hôm qua' }, '2026-11-27'), true);
});

t('danh sách file trong Cài đặt', () => {
  assert.deepStrictEqual(P.parseFileList('server/src/room.ts\r\n .\\app\\src\\useGame.ts , server/src/room.ts\n\n'), ['server/src/room.ts', 'app/src/useGame.ts']);
  assert.strictEqual(P.parseFileList(Array.from({ length: 20 }, (_, i) => 'f' + i + '.ts').join('\n')).length, P.MAX_FILES);
});

t('chặn file bí mật và đường dẫn lạ', () => {
  assert.strictEqual(P.checkRel('server/src/room.ts'), null);
  assert.strictEqual(P.checkRel('app/src/screens/WordChainScreen.tsx'), null);
  ['.env', 'server/.env.local', 'app/.npmrc', 'config/secrets.ts', 'keys/credentials.json', 'android/app/google-services.json',
    'certs/server.pem', 'release.keystore', '../other/a.ts', 'C:/Windows/win.ini', '/etc/passwd', 'node_modules/x/index.js', '.git/config',
    'assets/logo.png', ''].forEach(r => assert.ok(P.checkRel(r), 'phải chặn ' + r));
});

t('đọc file: chỉ trong thư mục dự án', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-proj-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-out-'));
  fs.mkdirSync(path.join(root, 'src'));
  fs.writeFileSync(path.join(root, 'src', 'a.ts'), 'const x = 1;\r\nexport default x;\n');
  fs.writeFileSync(path.join(root, '.env'), 'SECRET=1');
  fs.writeFileSync(path.join(root, 'big.ts'), 'x'.repeat(2000));
  fs.writeFileSync(path.join(root, 'bin.js'), Buffer.from([0x61, 0, 0x62]));
  fs.writeFileSync(path.join(outside, 'leak.ts'), 'leak');
  const ok = P.safeRead(root, 'src/a.ts');
  assert.strictEqual(ok.text, 'const x = 1;\nexport default x;\n');
  assert.ok(P.safeRead(root, '.env').error);
  assert.ok(P.safeRead(root, 'src/missing.ts').error);
  assert.ok(P.safeRead(root, '../' + path.basename(outside) + '/leak.ts').error);
  assert.ok(P.safeRead(root, 'big.ts', 1000).error);
  assert.ok(P.safeRead(root, 'bin.js').error);
  assert.ok(P.safeRead(root, 'src').error); // thư mục, không có đuôi hợp lệ
  assert.strictEqual(P.resolveInside(root, '../x.ts'), null);
  // symlink trỏ ra ngoài (Windows có thể cấm tạo symlink, khi đó bỏ qua phần này)
  let linked = false;
  try { fs.symlinkSync(path.join(outside, 'leak.ts'), path.join(root, 'src', 'link.ts')); linked = true; } catch (e) { /* không có quyền tạo symlink */ }
  if (linked) assert.ok(P.safeRead(root, 'src/link.ts').error);
  fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true });
});

t('cắt đoạn theo dòng', () => {
  const text = Array.from({ length: 100 }, (_, i) => 'line ' + (i + 1)).join('\n');
  const ch = P.chunkText(text, 200);
  assert.ok(ch.length > 1);
  assert.strictEqual(ch[0].start, 1);
  ch.forEach((c, i) => { assert.ok(c.text.length <= 200); if (i) assert.strictEqual(c.start, ch[i - 1].end + 1); });
  assert.strictEqual(ch[ch.length - 1].end, 100);
  assert.strictEqual(ch.map(c => c.text).join('\n'), text);
  assert.strictEqual(P.chunkText('x'.repeat(500), 100)[0].text.length <= 100, true); // dòng quá dài bị cắt
});

t('che chuỗi bí mật', () => {
  const src = [
    'const API_KEY = "abcd1234efgh";',
    "password: 'hunter2hunter2',",
    'const uri = "mongodb+srv://admin:p4ss@cluster0.example.net/db";',
    'const k = "sk-abcdefghijklmnopqrstu";',
    'const maxPlayers = 12; const token = getToken();',
  ].join('\n');
  const out = P.redactSecrets(src);
  assert.ok(!/abcd1234efgh|hunter2|p4ss|sk-abcdefghijklmnopqrstu/.test(out), out);
  assert.ok(out.includes('mongodb+srv://***:***@cluster0.example.net'));
  assert.ok(out.includes('const maxPlayers = 12; const token = getToken();')); // code bình thường giữ nguyên
});

t('Mentor dự án: quét file chính tự động, chặn file bí mật/thư mục build và gom ngân sách an toàn', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-mentor-'));
  fs.mkdirSync(path.join(root, 'app', 'src', 'main'), { recursive: true });
  fs.mkdirSync(path.join(root, 'build', 'generated'), { recursive: true });
  fs.mkdirSync(path.join(root, 'node_modules', 'pkg'), { recursive: true });
  fs.writeFileSync(path.join(root, 'README.md'), '# Demo Kotlin App\n');
  fs.writeFileSync(path.join(root, 'build.gradle.kts'), 'plugins { id("com.android.application") }\n');
  fs.writeFileSync(path.join(root, 'app', 'src', 'main', 'MainViewModel.kt'), 'const val API_KEY = "sk-1234567890abcdefghij"\nclass MainViewModel\n');
  fs.writeFileSync(path.join(root, '.env'), 'SECRET=leak');
  fs.writeFileSync(path.join(root, 'google-services.json'), '{"key":"secret"}');
  fs.writeFileSync(path.join(root, 'build', 'generated', 'Gen.kt'), 'class Gen');
  fs.writeFileSync(path.join(root, 'node_modules', 'pkg', 'index.js'), 'module.exports = 1');

  const scanned = P.scanProjectFiles(root);
  assert.strictEqual(scanned.exists, true);
  assert.ok(scanned.files.includes('README.md'));
  assert.ok(scanned.files.includes('build.gradle.kts'));
  assert.ok(scanned.files.includes('app/src/main/MainViewModel.kt'));
  assert.ok(!scanned.tree.some(f => f.includes('.env') || f.includes('google-services') || f.includes('build/generated') || f.includes('node_modules')));

  const bundle = P.buildMentorBundle(root, '', { maxTotalChars: 5000, perFileChars: 1000 });
  assert.strictEqual(bundle.exists, true);
  assert.strictEqual(bundle.auto, true);
  const vm = bundle.files.find(f => f.path === 'app/src/main/MainViewModel.kt');
  assert.ok(vm && vm.ok);
  assert.ok(!vm.excerpt.includes('sk-1234567890abcdefghij'));
  assert.ok(vm.excerpt.includes('***'));

  const missing = P.buildMentorBundle(path.join(root, 'khong-ton-tai'), '');
  assert.strictEqual(missing.exists, false);
  fs.rmSync(root, { recursive: true, force: true });
});

console.log(pass + ' test dự án đạt');
