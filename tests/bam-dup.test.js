// Bấm đúp hoặc giữ Enter không được làm trôi bước (22/12/2026)
const assert = require('assert');
const C = require('../js/core.js');
let dat = 0, loi = 0;
const test = (ten, fn) => { try { fn(); dat++; console.log('✓ ' + ten); } catch (e) { loi++; console.log('✗ ' + ten + '\n  ' + e.message); } };
test('Cú thứ hai rơi vào nút vừa thế chỗ thì bỏ', () => assert.strictEqual(C.strayPress('BUTTON{"a":"check"}Kiểm tra', 'BUTTON{"a":"next"}Câu tiếp', 2), true));
test('Cú thứ hai vẫn vào nút cũ thì nhận (bấm nhanh nút tăng giảm)', () => assert.strictEqual(C.strayPress('BUTTON{"a":"cong"}+', 'BUTTON{"a":"cong"}+', 2), false));
test('Hai lần bấm rời nhau luôn được nhận', () => assert.strictEqual(C.strayPress('BUTTON{"a":"check"}Kiểm tra', 'BUTTON{"a":"next"}Câu tiếp', 1), false));
test('Lệnh bấm từ code (detail 0) luôn được nhận', () => assert.strictEqual(C.strayPress('BUTTON{}A', 'BUTTON{}B', 0), false));
console.log(`${dat} đạt, ${loi} lỗi`);
if (loi) process.exit(1);
