// Script đặt bản khai đề vào thư mục sách: xem trước, không đè, báo lỗi
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { plan, write, planTypes, writeTypes } = require('../scripts/dat-de-json.js');

let ok = 0;
const t = (name, f) => { try { f(); ok++; } catch (e) { console.log('✗ ' + name + ' \n  ' + e.message); process.exitCode = 1; } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dat-de-'));
const put = (rel, s) => { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); return f; };
const key = Array.from({ length: 40 }, (_, i) => 'k' + i);
const man = (extra) => JSON.stringify({ book: 'Bộ thử', tests: [
  { skill: 'listening', name: 'Bộ thử Test 1', testNum: 1, pdf: 'Bo A/a.pdf', secPages: [1, 2, 3, 4], audio: ['Bo A/1.mp3', 'Bo A/2.mp3', 'Bo A/3.mp3', 'Bo A/4.mp3'], key },
  { skill: 'reading', name: 'Bộ thử Test 1', testNum: 1, pdf: 'Bo A/a.pdf', secPages: [5, 6, 7], noKey: true },
].concat(extra || []), ws: [{ ref: 'bt-t1', name: 'Bộ thử Test 1', pdf: 'Bo A/a.pdf', page: 9 }] });
['a.pdf', '1.mp3', '2.mp3', '3.mp3', '4.mp3'].forEach(f => put('ielts/Bo A/' + f, 'x'));

t('dạng câu: chỉ điền câu còn trống, không sửa câu đã có, chạy lại thì thôi', () => {
  const f = put('ielts-book-types.json', JSON.stringify({ 'reading:a': { t: 1, page: 9, types: { 1: 'headings', 2: 'headings' }, count: 2 }, 'reading:khac': { types: { 1: 'mcq' } } }));
  put('ielts-de-nhap/dang-cau.json', JSON.stringify({ 'reading:a': [[2, 4, 'tfng']], 'listening:b': [[1, 10, 'form'], [11, 12, 'khong-co-dang-nay']] }));
  const q = planTypes(dir);
  assert.deepStrictEqual(q.items.map(x => [x.canon, x.before, x.after]), [['reading:a', 2, 4], ['listening:b', 0, 10]]);
  assert.strictEqual(writeTypes(q), 2);
  const now = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.deepStrictEqual(now['reading:a'].types, { 1: 'headings', 2: 'headings', 3: 'tfng', 4: 'tfng' });
  assert.strictEqual(now['reading:a'].page, 9);
  assert.strictEqual(now['reading:a'].count, 4);
  assert.deepStrictEqual(now['reading:khac'], { types: { 1: 'mcq' } });
  assert.strictEqual(writeTypes(planTypes(dir)), 0);
  fs.unlinkSync(path.join(dir, 'ielts-de-nhap/dang-cau.json'));
});
t('chưa có bản nháp thì không làm gì', () => assert.deepStrictEqual(plan(dir).items, []));
t('bản nháp mới: đếm đúng, xem trước không ghi, --ghi mới chép', () => {
  put('ielts-de-nhap/Bo A/de.json', man());
  const p = plan(dir), it = p.items[0];
  assert.deepStrictEqual([p.items.length, it.status, it.errors], [1, 'moi', []]);
  assert.deepStrictEqual(it.count, { part: 4, partNoKey: 0, passage: 0, passageNoKey: 3, ws: 1, noKey: ['Bộ thử Test 1 Reading'], noAudio: [] });
  assert.ok(!fs.existsSync(it.to), 'xem trước không được ghi');
  assert.strictEqual(write(p).length, 1);
  assert.strictEqual(fs.readFileSync(it.to, 'utf8'), man());
});
t('đã có file: giống thì bỏ qua, khác thì không đè', () => {
  const p1 = plan(dir);
  assert.strictEqual(p1.items[0].status, 'da-co');
  assert.deepStrictEqual(write(p1), []);
  put('ielts/Bo A/de.json', '{"tests":[]}');
  const p2 = plan(dir);
  assert.strictEqual(p2.items[0].status, 'khac');
  assert.deepStrictEqual(write(p2), []);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'ielts/Bo A/de.json'), 'utf8'), '{"tests":[]}');
  fs.unlinkSync(path.join(dir, 'ielts/Bo A/de.json'));
  // file xuất hiện sau lúc xem trước cũng không bị đè
  const p3 = plan(dir);
  put('ielts/Bo A/de.json', 'của người học');
  assert.throws(() => write(p3), /EEXIST/);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'ielts/Bo A/de.json'), 'utf8'), 'của người học');
  fs.unlinkSync(path.join(dir, 'ielts/Bo A/de.json'));
});
t('khai file không có, thiếu thư mục sách, JSON hỏng: báo lỗi và không chép', () => {
  put('ielts-de-nhap/Bo A/de.json', man([{ skill: 'reading', name: 'Bộ thử Test 2', testNum: 2, pdf: 'Bo A/khong-co.pdf', secPages: [1, 2, 3] }]));
  put('ielts-de-nhap/Bo B/de.json', man());
  put('ielts-de-nhap/Bo C/de.json', '{hỏng');
  const p = plan(dir);
  assert.deepStrictEqual(p.items.map(x => x.status), ['loi', 'loi', 'loi']);
  assert.ok(/khong-co|1\/|2\/3/.test(p.items[0].errors.join(' ')), p.items[0].errors.join(' | '));
  assert.ok(/Chưa có thư mục sách/.test(p.items[1].errors.join(' ')));
  assert.deepStrictEqual(write(p), []);
});
t('một thư mục khai đề ở nhiều file: chép từng file de-*.json, file tên khác thì không đụng', () => {
  put('ielts-de-nhap/Bo D/de-nghe.json', man().replace(/Bo A/g, 'Bo D'));
  put('ielts-de-nhap/Bo D/ghi-chu.json', '{}');
  ['a.pdf', '1.mp3', '2.mp3', '3.mp3', '4.mp3'].forEach(f => put('ielts/Bo D/' + f, 'x'));
  const p = plan(dir), it = p.items.filter(x => /^Bo D/.test(x.name));
  assert.deepStrictEqual(it.map(x => [x.name, x.status, x.errors]), [['Bo D/de-nghe.json', 'moi', []]]);
  write({ items: it });
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'ielts/Bo D')).filter(f => /json$/.test(f)), ['de-nghe.json']);
});
t('đề dùng audio nằm ở thư mục sách khác thì vẫn nhận', () => {
  fs.rmSync(path.join(dir, 'ielts-de-nhap'), { recursive: true, force: true });
  put('ielts/Bo E/e.pdf', 'x');
  put('ielts-de-nhap/Bo E/de.json', JSON.stringify({ tests: [{ skill: 'listening', name: 'Bộ E Test 1', pdf: 'Bo E/e.pdf', secPages: [1, 2, 3, 4], audio: ['Bo A/1.mp3', 'Bo A/2.mp3', 'Bo A/3.mp3', 'Bo A/4.mp3'], key }] }));
  assert.deepStrictEqual(plan(dir).items.map(x => [x.name, x.status, x.errors]), [['Bo E', 'moi', []]]);
});
t('thư mục sách theo Cài đặt', () => {
  const other = path.join(dir, 'sach-khac');
  fs.cpSync(path.join(dir, 'ielts'), other, { recursive: true });
  put('settings.json', JSON.stringify({ cambridgeDir: other }));
  assert.strictEqual(plan(dir).books, other);
});
fs.rmSync(dir, { recursive: true, force: true });
console.log(ok + ' test đặt de.json đạt');
