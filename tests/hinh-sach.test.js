// node tests/hinh-sach.test.js — 22/12: hình trong đề cắt thẳng từ trang PDF sách (server/hinh-sach.js, server/pdf_hinh.py)
// PDF dùng để thử do test tự tạo, không đụng sách thật. Máy không có PyMuPDF thì bỏ qua phần cắt thật.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const H = require('../server/hinh-sach');
const INDEX = require('../data/ielts/hinh-sach.json');

let pass = 0, skip = 0;
const list = [];
const t = (name, fn) => list.push([name, fn]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-hình thử-'));   // tên có dấu và khoảng trắng: đường dẫn phải đi qua Python nguyên vẹn
const wait = ms => new Promise(r => setTimeout(r, ms));
const PY = process.env.TRAM_PYTHON || 'python';
const FULL = [0, 0, 100, 100];

// ---------- Chọn file và khung ----------
const IX = {
  files: { 'A/de.pdf': 1000, 'B/rieng.pdf': 500, 'A/hong.pdf': 70 },
  w1: { 'cam10-t1': { type: 'pie', fig: [[3, 16, 40.5, 86, 94]] }, 'cam10-t2': { type: 'bar', fig: [[1, 50, 10, 20, 90]] }, 'cam10-t3': { type: 'bar' } },
  rieng: { 'cong-vien': { pdf: 'B/rieng.pdf', src: 'Sách B', fig: [[28, 9.5, 22, 94, 52], [29, 0, 0, 100, 30]] } },
};
const size = n => () => n;

t('figureFor: có vị trí và file đúng bản đã đo thì cắt đúng khung', () => {
  assert.deepStrictEqual(H.figureFor(IX, 'cam10-t1', { pdf: 'A/de.pdf', page: 9, sizeOf: size(1000) }), { pdf: 'A/de.pdf', parts: [[3, 16, 40.5, 86, 94]], whole: false });
  const r = H.figureFor(IX, 'cong-vien', { pdf: 'A/de.pdf', sizeOf: size(500) });
  assert.strictEqual(r.pdf, 'B/rieng.pdf', 'hình riêng dùng file của nó, không dùng file web gửi lên');
  assert.deepStrictEqual(r.parts, IX.rieng['cong-vien'].fig);
  r.parts[0][0] = 99;
  assert.strictEqual(IX.rieng['cong-vien'].fig[0][0], 28, 'trả bản sao, không cho sửa vào mục lục');
});
t('figureFor: file khác cỡ, không có file hoặc khung hỏng thì trả cả trang, không cắt lệch', () => {
  const o = { pdf: 'A/de.pdf', page: 9 };
  assert.deepStrictEqual(H.figureFor(IX, 'cam10-t1', Object.assign({ sizeOf: size(1001) }, o)), { pdf: 'A/de.pdf', parts: [[9].concat(FULL)], whole: true });
  assert.deepStrictEqual(H.figureFor(IX, 'cam10-t1', { pdf: 'A/de.pdf', sizeOf: size(0) }).parts, [[3].concat(FULL)], 'web không gửi trang thì mở trang có hình');
  assert.strictEqual(H.figureFor(IX, 'cam10-t1', o).whole, true, 'không biết cỡ file thì không tin vị trí');
  assert.strictEqual(H.figureFor(IX, 'cam10-t1', { pdf: 'C/chua-do.pdf', page: 2, sizeOf: size(1000) }).whole, true, 'file chưa đo bao giờ');
  assert.deepStrictEqual(H.figureFor(IX, 'cam10-t2', { pdf: 'A/de.pdf', sizeOf: size(1000) }).parts, [[1].concat(FULL)], 'khung ngược trái phải');
  assert.strictEqual(H.figureFor(IX, 'cam10-t3', { pdf: 'A/de.pdf', page: 4, sizeOf: size(1000) }).parts[0][0], 4, 'đề chưa có khung');
});
t('figureFor: mã lạ có file thì cả trang, không có gì thì null', () => {
  assert.deepStrictEqual(H.figureFor(IX, 'khong-co', { pdf: 'X/y.pdf', page: 5, sizeOf: size(1) }), { pdf: 'X/y.pdf', parts: [[5].concat(FULL)], whole: true });
  assert.deepStrictEqual(H.figureFor(IX, '', { pdf: 'X/y.pdf', page: 'abc' }).parts, [[1].concat(FULL)]);
  assert.strictEqual(H.figureFor(IX, 'khong-co', {}), null);
  assert.strictEqual(H.figureFor(IX, 'cam10-t1', { sizeOf: size(1000) }), null, 'đề Task 1 mà web không gửi file');
  assert.strictEqual(H.figureFor(null, null, null), null);
  ['constructor', '__proto__', 'toString'].forEach(k => assert.strictEqual(H.figureFor(IX, k, {}), null, k));
});
t('boxOk: trang là số nguyên từ 1, bốn mép theo phần trăm trang, khung không ngược và không quá mỏng', () => {
  [[1, 0, 0, 100, 100], [28, 9.5, 22.4, 94, 52.6], [2000, 10, 10, 15, 13]].forEach(b => assert.strictEqual(H.boxOk(b), true, JSON.stringify(b)));
  [null, 'x', [], [1, 0, 0, 100], [1, 0, 0, 100, 100, 5], [1.5, 0, 0, 100, 100], [2001, 0, 0, 100, 100], ['1', 0, 0, 100, 100],
    [1, -1, 0, 100, 100], [1, 0, 0, 101, 100], [1, 0, 0, '100', 100], [1, 60, 0, 20, 100], [1, 0, 80, 100, 20], [1, 10, 0, 14, 100], [1, 0, 10, 100, 12], [1, 0, NaN, 100, 100],
  ].forEach(b => assert.strictEqual(H.boxOk(b), false, JSON.stringify(b)));
});
t('boxOk: không có trang 0', () => assert.strictEqual(H.boxOk([0, 0, 0, 100, 100]), false));
t('hinh-sach.json thật: khung nào cũng cắt được khi file đúng cỡ', () => {
  Object.keys(INDEX.w1).forEach(k => assert.ok(INDEX.w1[k].fig.every(H.boxOk), k));
  Object.keys(INDEX.rieng).forEach(k => {
    const r = H.figureFor(INDEX, k, { sizeOf: rel => INDEX.files[rel] });
    assert.ok(r && !r.whole, k);
    assert.deepStrictEqual(r.parts, INDEX.rieng[k].fig, k);
  });
});

// ---------- Tên ảnh lưu lại ----------
t('cacheName: đổi file, đổi khung, đổi độ nét đều ra tên khác', () => {
  const st = { size: 10, mtimeMs: 1000 }, p = [[1, 0, 0, 100, 100]];
  const a = H.cacheName('A/de.pdf', st, p, 900);
  assert.ok(/^[0-9a-f]{24}\.jpg$/.test(a), a);
  assert.strictEqual(H.cacheName('A/de.pdf', { size: 10, mtimeMs: 1000 }, [[1, 0, 0, 100, 100]], 900), a);
  const other = [H.cacheName('A/khac.pdf', st, p, 900), H.cacheName('A/de.pdf', { size: 11, mtimeMs: 1000 }, p, 900), H.cacheName('A/de.pdf', { size: 10, mtimeMs: 2000 }, p, 900),
    H.cacheName('A/de.pdf', st, [[2, 0, 0, 100, 100]], 900), H.cacheName('A/de.pdf', st, [[1, 0, 0, 100, 99]], 900), H.cacheName('A/de.pdf', st, p, 1800)];
  assert.strictEqual(new Set(other.concat(a)).size, 7);
  assert.strictEqual(H.cacheName('A/de.pdf', st, p), H.cacheName('A/de.pdf', st, p, H.PAGE_WIDTH), 'không nói độ nét thì lấy mặc định');
});

// ---------- Bộ cắt, dùng hàm chạy giả ----------
const ST = { size: 10, mtimeMs: 1000 };
const box = n => [[n, 0, 0, 100, 100]];
let seq = 0;
function fake(opt) {
  const o = Object.assign({ ms: 15 }, opt), s = { calls: [], active: 0, max: 0 };
  s.dir = path.join(tmp, 'kho' + (++seq));
  s.cut = H.createCutter({ dir: s.dir, limit: o.limit, width: 900, run: async (src, dst, parts, width) => {
    s.calls.push({ src, dst, parts, width }); s.active++; s.max = Math.max(s.max, s.active);
    await wait(o.ms);
    s.active--;
    const r = o.each ? o.each(s.calls.length) : null;
    if (r === 'ném') throw new Error('hỏng bất ngờ');
    if (r) return r;
    fs.writeFileSync(dst, 'ảnh ' + parts[0][0]);
    return { ok: true };
  } });
  return s;
}
const left = s => (fs.existsSync(s.dir) ? fs.readdirSync(s.dir) : []);

t('bộ cắt: hai nơi cùng xin một hình thì chỉ cắt một lần, lần sau lấy ảnh đã lưu', async () => {
  const s = fake();
  const [a, b] = await Promise.all([s.cut.get('x.pdf', 'A/x.pdf', ST, box(1)), s.cut.get('x.pdf', 'A/x.pdf', ST, box(1))]);
  assert.strictEqual(s.calls.length, 1);
  assert.ok(a.ok && b.ok && a.file === b.file && a.cached === false);
  assert.strictEqual(fs.readFileSync(a.file, 'utf8'), 'ảnh 1');
  assert.deepStrictEqual([s.calls[0].src, s.calls[0].width], ['x.pdf', 900]);
  const c = await s.cut.get('x.pdf', 'A/x.pdf', ST, box(1));
  assert.strictEqual(c.cached, true);
  assert.strictEqual(s.calls.length, 1);
  const d = await s.cut.get('x.pdf', 'A/x.pdf', { size: 10, mtimeMs: 5000 }, box(1));
  assert.strictEqual(d.cached, false, 'file PDF vừa đổi thì cắt lại');
  assert.deepStrictEqual(left(s).sort(), [a.name, d.name].sort(), 'không để lại file tạm');
});
t('bộ cắt: không chạy quá số lượt cho phép, hình nào cũng xong', async () => {
  const s = fake({ limit: 2 });
  const r = await Promise.all([1, 2, 3, 4, 5, 6].map(n => s.cut.get('x.pdf', 'A/x.pdf', ST, box(n))));
  assert.ok(r.every(x => x.ok));
  assert.strictEqual(s.calls.length, 6);
  assert.strictEqual(s.max, 2);
  r.forEach((x, i) => assert.strictEqual(fs.readFileSync(x.file, 'utf8'), 'ảnh ' + (i + 1), 'không lẫn hình của nhau'));
});
t('bộ cắt: hỏng thì báo lý do, trả lượt cho hình khác và lần sau thử lại', async () => {
  const s = fake({ limit: 1, each: n => [null, { ok: false, missing: true, reason: 'máy chưa có Python' }, 'ném', { ok: true }][n] });
  const [a, b, c, d] = await Promise.all([1, 2, 3, 4].map(n => s.cut.get('x.pdf', 'A/x.pdf', ST, box(n))));
  assert.deepStrictEqual([a.ok, a.missing, a.reason], [false, true, 'máy chưa có Python']);
  assert.deepStrictEqual([b.ok, b.reason], [false, 'hỏng bất ngờ']);
  assert.strictEqual(c.ok, false, 'báo xong mà không có ảnh');
  assert.ok(/không thấy ảnh/.test(c.reason), c.reason);
  assert.strictEqual(d.ok, true, 'ba lần hỏng trước không giữ mất lượt');
  assert.deepStrictEqual(left(s), [d.name]);
  assert.strictEqual((await s.cut.get('x.pdf', 'A/x.pdf', ST, box(1))).ok, true, 'lần hỏng không bị lưu lại');
});
t('máy không có Python thì trả lý do, không ném lỗi', async () => {
  const r = await H.runPython('a.pdf', path.join(tmp, 'b.jpg'), box(1), 900, { python: 'khong-co-python-tram-hoc' });
  assert.deepStrictEqual([r.ok, r.missing], [false, true]);
  assert.ok(/Python/.test(r.reason), r.reason);
});

// ---------- Cắt thật ----------
// Ba trang 400 x 600 pt. Trang 2 có ô đỏ ở 25–75% ngang, 50–75% dọc. Trang 3 cũng ô đó nhưng trang xoay 90 độ. Trang 1 xanh lá.
const PDF = path.join(tmp, 'sách nhỏ.pdf');
const MAKE = ['import fitz, sys', 'd = fitz.open()', 'for i in range(3):', ' p = d.new_page(width=400, height=600)',
  ' p.draw_rect(fitz.Rect(0, 0, 400, 600) if i == 0 else fitz.Rect(100, 300, 300, 450), color=None, fill=(0, 0.6, 0) if i == 0 else (1, 0, 0))', 'd[2].set_rotation(90)', 'd.save(sys.argv[1])'].join('\n');
const SEE = ['import fitz, sys', 'p = fitz.Pixmap(sys.argv[1])', 'w, h = p.width, p.height',
  'print(w, h, *["%d,%d,%d" % p.pixel(int(w * x), int(h * y))[:3] for x, y in ((.05, .05), (.95, .05), (.5, .5), (.05, .95), (.95, .95))])'].join('\n');
const mk = spawnSync(PY, ['-c', MAKE, PDF], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
const coPy = mk.status === 0 && fs.existsSync(PDF);
const real = (name, fn) => t(name, async () => { if (!coPy) { skip++; pass--; return; } await fn(); });
const see = file => {
  const r = spawnSync(PY, ['-c', SEE, file], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.strictEqual(r.status, 0, r.stderr);
  const [w, h, ...px] = r.stdout.trim().split(/\s+/);
  const name = c => { const [R, G, B] = c.split(',').map(Number); return R > 200 && G < 60 && B < 60 ? 'đỏ' : G > 120 && R < 60 && B < 60 ? 'xanh' : R > 230 && G > 230 && B > 230 ? 'trắng' : c; };
  return { w: Number(w), h: Number(h), px: px.map(name) };
};
const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 2, what + ': ' + a + ', cần khoảng ' + b);

real('cắt thật: đúng trang, đúng chỗ, đúng độ nét', async () => {
  const cut = H.createCutter({ dir: path.join(tmp, 'thật'), width: 800 });
  const r = await cut.get(PDF, 'a.pdf', fs.statSync(PDF), [[2, 25, 50, 75, 75]]);
  assert.ok(r.ok, r.reason);
  const p = see(r.file);
  near(p.w, 400, 'bề ngang'); near(p.h, 300, 'bề cao');
  assert.deepStrictEqual(p.px, ['đỏ', 'đỏ', 'đỏ', 'đỏ', 'đỏ'], 'khung phải nằm trọn trong ô đỏ');
});
real('cắt thật: trang xoay vẫn tính theo mắt nhìn thấy', async () => {
  const dst = path.join(tmp, 'xoay.jpg');
  const r = await H.runPython(PDF, dst, [[3, 25, 25, 50, 75]], 600);
  assert.ok(r.ok, r.reason);
  const p = see(dst);
  near(p.w, 150, 'bề ngang'); near(p.h, 200, 'bề cao');
  assert.deepStrictEqual(p.px, ['đỏ', 'đỏ', 'đỏ', 'đỏ', 'đỏ']);
});
real('cắt thật: nhiều khung xếp dọc theo thứ tự, khung hẹp nằm giữa', async () => {
  const dst = path.join(tmp, 'ghép.jpg');
  const r = await H.runPython(PDF, dst, [[1, 0, 0, 100, 50], [2, 25, 50, 75, 75]], 400);
  assert.ok(r.ok, r.reason);
  const p = see(dst);
  near(p.w, 400, 'bề ngang'); near(p.h, 300 + 24 + 150, 'bề cao');
  assert.deepStrictEqual([p.px[0], p.px[1]], ['xanh', 'xanh'], 'khung đầu ở trên');
  assert.deepStrictEqual([p.px[3], p.px[4]], ['trắng', 'trắng'], 'hai bên khung hẹp để trắng');
});
real('cắt thật: trang không có hoặc file hỏng thì báo lý do', async () => {
  const a = await H.runPython(PDF, path.join(tmp, 'c.jpg'), [[9, 0, 0, 100, 100]], 400);
  assert.deepStrictEqual([a.ok, a.missing], [false, false]);
  assert.ok(/3 trang/.test(a.reason), a.reason);
  const hong = path.join(tmp, 'hỏng.pdf'); fs.writeFileSync(hong, 'không phải PDF');
  const b = await H.runPython(hong, path.join(tmp, 'd.jpg'), box(1), 400);
  assert.strictEqual(b.ok, false);
  assert.ok(b.reason, 'phải có lý do');
});

// ---------- Đường dẫn web ----------
real('GET /api/ielts/hinh: ra ảnh, nhớ ảnh cũ, chặn file ngoài thư mục sách', async () => {
  const user = path.join(tmp, 'user'), books = path.join(tmp, 'sach');
  fs.mkdirSync(user); fs.mkdirSync(path.join(books, 'Bo A'), { recursive: true });
  fs.copyFileSync(PDF, path.join(books, 'Bo A', 'de.pdf'));
  fs.writeFileSync(path.join(books, 'Bo A', 'nghe.mp3'), 'x');
  fs.copyFileSync(PDF, path.join(tmp, 'ngoai.pdf'));
  fs.writeFileSync(path.join(user, 'settings.json'), JSON.stringify({ cambridgeDir: books, agyPath: path.join(tmp, 'khong-co.exe') }));
  const port = await new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const base = 'http://127.0.0.1:' + port + '/api/ielts/hinh?';
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(port)], { env: Object.assign({}, process.env, { TRAM_USER_DIR: user }), stdio: 'ignore', windowsHide: true });
  try {
    let up = false;
    for (let i = 0; i < 300 && !up; i++) { try { await fetch('http://127.0.0.1:' + port + '/api/ai/status'); up = true; } catch (e) { await wait(100); } }
    assert.ok(up, 'server không lên');
    const url = base + 'ma=chua-co&p=2&pdf=' + encodeURIComponent('Bo A/de.pdf');
    const r = await fetch(url);
    assert.strictEqual(r.status, 200, r.status === 200 ? '' : await r.text());
    assert.strictEqual(r.headers.get('content-type'), 'image/jpeg');
    const file = path.join(tmp, 'tải.jpg'); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    assert.strictEqual((await fetch(url, { headers: { 'If-None-Match': r.headers.get('etag') } })).status, 304);
    assert.strictEqual(fs.readdirSync(path.join(user, 'ielts-hinh')).length, 1, 'ảnh lưu trong thư mục dữ liệu người học');
    const st = async q => (await fetch(base + q)).status;
    assert.strictEqual(await st('ma=chua-co'), 404, 'không biết file nào');
    assert.strictEqual(await st('ma=mau-thu-vien'), 404, 'máy không có cuốn sách đó');
    assert.strictEqual(await st('pdf=' + encodeURIComponent('Bo A/nghe.mp3')), 400);
    assert.ok([400, 403, 404].includes(await st('pdf=' + encodeURIComponent('../ngoai.pdf'))), 'không được ra khỏi thư mục sách');
    assert.strictEqual(fs.readdirSync(path.join(user, 'ielts-hinh')).length, 1);
    // Soi ảnh sau cùng: see() chặn cả tiến trình, máy bận quá 5 giây thì server đóng kết nối và lần fetch kế tiếp báo ECONNRESET
    const p = see(file);
    near(p.w, H.PAGE_WIDTH, 'bề ngang cả trang'); near(p.h, H.PAGE_WIDTH * 1.5, 'bề cao cả trang');
    assert.strictEqual(p.px[0], 'trắng', 'phải là trang 2, trang 1 màu xanh');
  } finally { srv.kill(); await wait(150); }
});

let now = '', done = false;
// Bộ cắt giữ mất lượt thì lời hứa treo mãi và Node lặng lẽ thoát mã 0: coi đó là hỏng
process.on('exit', () => { if (!done) { console.error('✗', now, '\n  treo, không chạy hết các test'); process.exitCode = 1; } });
(async () => {
  for (const [name, fn] of list) {
    now = name;
    try { await fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
  }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  done = true;
  console.log((process.exitCode ? '✗ ' : '✓ ') + pass + ' test cắt hình từ PDF' + (skip ? ', bỏ qua ' + skip + ' vì máy không có PyMuPDF' : ''));
})();
