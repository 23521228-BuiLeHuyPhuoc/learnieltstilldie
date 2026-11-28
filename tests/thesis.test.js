/* Khóa luận: đọc trang tháng của sheet kế hoạch, tổng hợp tiến độ, việc nên làm tiếp. Dữ liệu mẫu tự dựng, không gọi mạng. */
'use strict';
const assert = require('assert');
const T = require('../server/thesis.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}
const q = s => '"' + String(s).replace(/"/g, '""') + '"';
const row = cells => { const r = cells.slice(); while (r.length < 14) r.push(''); return r.map(q).join(','); };

const NOV = [
  row(['THÁNG 11/2026 · DỮ LIỆU CHÍNH']),
  row(['Tiến độ', '', '', '', '55%', 'Giờ dự kiến cả tháng', '123 giờ']),
  row(['Bước', '', '', '', 'Công việc · việc cần làm', 'Bàn giao (sản phẩm)', 'Xong khi', 'Trạng thái', '', 'Ghi chú', 'Loại']),
  row(['Bước 17', '01/11', '02/11', '8 giờ', 'Viết nháp Chương 1 và Chương 2\nMục đích: Viết sớm phần tổng quan.\nThuộc: Việc chung', 'luan_van/chuong_1.md', 'hai chương đủ mục', 'Đang làm', '', '', 'Bước']),
  row(['17.1', '', '', '', '• Viết nháp Chương 1', '', '', 'Xong', '02/11/2026', '', 'Việc']),
  row(['17.2', '', '', '', '• Viết nháp Chương 2', '', '', 'Đang làm', '', '', 'Việc']),
  row(['Bước 18', '03/11', '03/11', '3 giờ', 'Sinh quảng cáo\nMục đích: Có đủ quảng cáo.', 'data/quang_cao/*.json', 'đủ 80 bài', 'Xong', '', '', 'Bước']),
  row(['18.1', '', '', '', '• Sinh 80 bài', '', '', 'Xong', '03/11/2026', 'ok', 'Việc']),
  row(['Bước 33', '26/11', '27/11', '4 giờ', 'Chọn cấu hình, khóa cấu hình\nMục đích: Khóa trước khi chạy.', 'khoa_cau_hinh.md', 'có tag', 'Chưa làm', '', '', 'Bước']),
  row(['33.1', '', '', '', '• Chọn cấu hình', '', '', 'Chưa làm', '', '', 'Việc']),
  row(['33.2', '', '', '', '• Tạo tag', '', '', 'Chưa làm', '', '', 'Việc']),
  row(['🏁 Mốc 3', '27/11', '27/11', '', 'Mốc kiểm tra với CBHD: Khóa cấu hình\nPhải có: cấu hình đã khóa.', 'Gửi CBHD: tệp khóa', 'Trước khi gửi: …', 'Chưa làm', '', '', 'Mốc']),
  row(['Bước 34', '28/11', '29/11', '8 giờ', 'Làm dịch vụ kiểm chứng (API)\nMục đích: Có API.', 'src/kiemchung/api.py', 'API trả về đúng', 'Đang làm', '', '', 'Bước']),
  row(['34.1', '', '', '', '• Viết API', '', '', 'Đang làm', '', '', 'Việc']),
].join('\n');

t('đọc bước, mốc và việc con đúng cột', () => {
  const m = T.parseMonth(NOV, 'Tháng 11', 2026);
  assert.strictEqual(m.steps.length, 5);
  const b17 = m.steps[0];
  assert.strictEqual(b17.id, 'b17');
  assert.strictEqual(b17.start, '2026-11-01');
  assert.strictEqual(b17.hours, 8);
  assert.strictEqual(b17.title, 'Viết nháp Chương 1 và Chương 2');
  assert.strictEqual(b17.purpose, 'Viết sớm phần tổng quan.');
  assert.strictEqual(b17.deliverable, 'luan_van/chuong_1.md');
  assert.strictEqual(b17.tasks.length, 2);
  assert.strictEqual(b17.tasks[0].text, 'Viết nháp Chương 1');
  assert.strictEqual(b17.tasks[0].doneDate, '02/11/2026');
  const m3 = m.steps.find(s => s.id === 'm3');
  assert.strictEqual(m3.kind, 'milestone');
  assert.strictEqual(m3.title, 'Khóa cấu hình');
});

t('tổng hợp: % việc xong, giờ còn lại, trễ hạn, bước đang làm, mốc tiếp theo', () => {
  const m = T.parseMonth(NOV, 'Tháng 11', 2026);
  const s = T.summarize([m], '2026-11-28', '2026-12-31');
  assert.strictEqual(s.tasks, 6);
  assert.strictEqual(s.tasksDone, 2);
  assert.strictEqual(s.pct, 33);
  // b17 còn 1/2 việc → 4 giờ; b33 4 giờ; b34 8 giờ
  assert.strictEqual(s.hoursLeft, 16);
  assert.strictEqual(s.daysLeft, 33);
  assert.deepStrictEqual(s.overdue.sort(), ['b17', 'b33', 'm3'].sort());
  assert.strictEqual(s.current, 'b17');
  assert.strictEqual(s.nextMilestone, 'm3');
});

t('việc nên làm tiếp: bước trễ hạn trước, bỏ việc đã xong', () => {
  const m = T.parseMonth(NOV, 'Tháng 11', 2026);
  const n = T.nextTasks([m], '2026-11-28', 4);
  assert.deepStrictEqual(n.map(x => x.task.id), ['17.2', '33.1', '33.2', '34.1']);
  assert.strictEqual(n[0].overdue, true);
  assert.strictEqual(n[3].overdue, false);
});

t('ngày: tháng 1–8 thuộc năm sau; CSV có xuống dòng và dấu nháy trong ô', () => {
  assert.strictEqual(T.toIso('05/01', 2026), '2027-01-05');
  assert.strictEqual(T.toIso('15/11/2026', 2026), '2026-11-15');
  const rows = T.parseCsv('"a ""b""\nc",d\n1,2');
  assert.deepStrictEqual(rows, [['a "b"\nc', 'd'], ['1', '2']]);
});

t('đếm chữ chương khóa luận bỏ khối code', () => {
  assert.strictEqual(T.countWords('# Chương 1\nKiểm chứng tuyên bố.\n```py\nx = 1\n```\n- ý một'), 8);
});

console.log(fail ? `${pass} đạt, ${fail} lỗi` : `${pass} test khóa luận đạt`);
process.exitCode = fail ? 1 : 0;
