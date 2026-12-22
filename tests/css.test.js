// Kiểm CSS: trình duyệt bỏ qua giá trị hỏng mà không báo gì, nên phải bắt ở đây.
// 22/12/2026: "color: var(--on-solid)fff" nằm trong app.css làm chữ trong bong bóng chat chìm vào nền.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
const doc = p => fs.readFileSync(path.join(root, p), 'utf8');
const cssFiles = fs.readdirSync(path.join(root, 'css')).filter(f => f.endsWith('.css'));
const sach = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
let dat = 0, loi = 0;
const test = (ten, fn) => { try { fn(); dat++; console.log('✓ ' + ten); } catch (e) { loi++; console.log('✗ ' + ten + '\n  ' + e.message); } };

const dinhLien = css => sach(css).split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /var\(--[\w-]+\)[A-Za-z0-9#]/.test(l));
test('Bắt được giá trị dính liền sau var()', () => {
  assert.strictEqual(dinhLien('a { color: var(--on-solid)fff; }').length, 1);
  assert.strictEqual(dinhLien('a { color: var(--on-solid); margin: var(--a) var(--b); width: calc(var(--a)*2); }').length, 0);
});
test('Không có giá trị nào dính liền sau var()', () => {
  const xau = cssFiles.flatMap(f => dinhLien(doc('css/' + f)).map(([n, l]) => f + ':' + n + ' ' + l.trim()));
  assert.deepStrictEqual(xau, []);
});
test('Ngoặc nhọn đóng mở đủ trong từng file', () => {
  const xau = cssFiles.filter(f => { const s = sach(doc('css/' + f)); return s.split('{').length !== s.split('}').length; });
  assert.deepStrictEqual(xau, []);
});
test('Biến CSS dùng không có dự phòng thì phải được khai báo', () => {
  const css = cssFiles.map(f => sach(doc('css/' + f))).join('\n');
  const js = fs.readdirSync(path.join(root, 'js')).map(f => doc('js/' + f)).join('\n') + doc('index.html') + doc('su-nghiep.html');
  const co = new Set([...(css + js).matchAll(/(--[a-z0-9-]+)\s*:/gi)].map(m => m[1]));
  [...js.matchAll(/setProperty\(\s*['"`](--[a-z0-9-]+)/gi)].forEach(m => co.add(m[1]));
  const thieu = new Set([...css.matchAll(/var\(\s*(--[a-z0-9-]+)\s*\)/gi)].map(m => m[1]).filter(v => !co.has(v)));
  assert.deepStrictEqual([...thieu], []);
});
test('index.html và su-nghiep.html nạp đủ mọi file CSS', () => {
  ['index.html', 'su-nghiep.html'].forEach(h => assert.deepStrictEqual(cssFiles.filter(f => !doc(h).includes('css/' + f)), [], h));
});
console.log(`${dat} đạt, ${loi} lỗi`);
if (loi) process.exit(1);
