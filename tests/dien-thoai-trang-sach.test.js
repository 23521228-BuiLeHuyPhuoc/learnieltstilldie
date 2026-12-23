/* Học trên điện thoại: trình duyệt điện thoại không hiện PDF trong khung (Chrome Android chỉ cho tải về),
   nên khung đề phải là ảnh trang sách do server cắt (/api/ielts/hinh). */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const Phone = require('../server/phone.js');
const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');

let failed = 0;
const t = (name, fn) => { try { fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };

t('ieltsPageImgUrl: đường dẫn ảnh một trang sách', () => {
  assert.strictEqual(C.ieltsPageImgUrl('Bộ A/Test 1 & 2.pdf', 7), '/api/ielts/hinh?ma=&pdf=B%E1%BB%99%20A%2FTest%201%20%26%202.pdf&p=7');
  assert.ok(C.ieltsPageImgUrl('a.pdf', 0).endsWith('&p=1'), 'trang trống hay 0 thì mở trang 1');
  assert.ok(C.ieltsPageImgUrl('a.pdf', '12').endsWith('&p=12'));
  assert.strictEqual(C.ieltsPageImgUrl('', 3), '', 'chưa gắn PDF thì không có ảnh');
});
t('dùng ảnh khi mở từ máy khác bằng màn cảm ứng hoặc trình duyệt không xem được PDF; máy tính giữ trình xem PDF', () => {
  assert.strictEqual(C.pdfAsImage({ remote: true, coarse: true, viewer: true }), true, 'iPhone: có trình xem nhưng trong khung chỉ ra trang đầu');
  assert.strictEqual(C.pdfAsImage({ remote: true, coarse: false, viewer: false }), true, 'Chrome Android');
  assert.strictEqual(C.pdfAsImage({ remote: true, coarse: false, viewer: true }), false, 'laptop khác cùng Wi-Fi');
  assert.strictEqual(C.pdfAsImage({ remote: true, coarse: false }), false, 'trình duyệt cũ không báo thì giữ như trước');
  assert.strictEqual(C.pdfAsImage({ remote: false, coarse: true, viewer: false }), false, 'chính máy tính đang chạy Trạm học');
});
t('khung PDF nào trong trang cũng đi qua ieFrameHtml', () => {
  const khung = app.split(/\r?\n/).filter(l => /<iframe class="ie-pdf-frame/.test(l));
  assert.strictEqual(khung.length, 2, 'chỉ hàm ieFrameHtml và chỗ dự phòng khi không cắt được hình; đang có ' + khung.length);
});
t('Tủ sách trên điện thoại: lật tới trang nào thì ô "Đang đọc tới trang" đổi theo, bấm Lưu là đúng trang đang xem', () => {
  const nguon = app.replace(/\r\n/g, '\n').match(/\n  function ieFrameGo\([\s\S]*?\n  \}\n/)[0];
  const o = { value: '37' }, khung = {}, fr = { tagName: 'DIV', dataset: { anh: 'a.pdf', anhP: '37', anhTheo: 'shPgSo' }, querySelector: q => (q === '.ie-anh-khung' ? khung : null) };
  const go = new Function('document', 'ieAnhImg', 'ieltsFileUrl', nguon + 'return ieFrameGo;')({ getElementById: id => (id === 'shPgSo' ? o : null) }, (rel, p) => rel + '|' + p, () => '');
  go(fr, 'a.pdf', 38);
  assert.deepStrictEqual([String(o.value), khung.innerHTML], ['38', 'a.pdf|38']);
  delete fr.dataset.anhTheo;
  go(fr, 'a.pdf', 39);
  assert.strictEqual(String(o.value), '38', 'khung không gắn ô nào thì không đụng ô của người khác');
  assert.ok(/id="shPgSo"/.test(app) && /theo: 'shPgSo'/.test(app), 'trang đọc của Tủ sách phải gắn khung với ô số trang');
});
t('thi thử: lời dẫn không nói "bên trái", "bên phải", vì màn dưới 980 px đề nằm trên, phiếu trả lời nằm dưới', () => {
  const dong = app.split('\n').filter(x => /head\('Thi thử · '/.test(x));
  assert.ok(dong.length >= 1);
  dong.forEach(x => assert.ok(!/bên trái|bên phải/.test(x), x.slice(0, 400)));
});
t('cổng điện thoại cho lấy ảnh trang sách', () => {
  assert.ok(!Phone.blockedApi('/api/ielts/hinh', 'GET'));
});
process.exitCode = failed ? 1 : 0;
