/* Số phiên bản dữ liệu sống qua lần khởi động lại server (server/revs.js). */
'use strict';
const assert = require('assert');
const R = require('../server/revs.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('✓ ' + name); }
  catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
}

t('khởi động lại mà file dữ liệu không đổi: dùng lại số phiên bản cũ, tab đang mở vẫn lưu được', () => {
  const saved = R.snapshot({ state: 1795930000123, vocab: 1795930000456 }, { state: 1795931000000.25, vocab: 1795929000000 });
  const r = R.loadRevs(JSON.parse(JSON.stringify(saved)), { state: 1795931000000.25, vocab: 1795929000000 }, 9e12);
  assert.deepStrictEqual(r, { state: 1795930000123, vocab: 1795930000456 });
});

t('file bị sửa từ bên ngoài lúc server tắt (khôi phục, sửa tay): cấp số mới để tab cũ không ghi đè', () => {
  const saved = R.snapshot({ state: 100, vocab: 200 }, { state: 5000, vocab: 6000 });
  const r = R.loadRevs(saved, { state: 5001, vocab: 6000 }, 777);
  assert.deepStrictEqual(r, { state: 777, vocab: 200 });
});

t('chưa có revs.json, file hỏng hoặc chưa có file dữ liệu: cấp số mới như trước', () => {
  assert.deepStrictEqual(R.loadRevs(null, { state: 1, vocab: 2 }, 55), { state: 55, vocab: 55 });
  assert.deepStrictEqual(R.loadRevs({ state: { rev: 'x', mtime: 1 } }, { state: 1, vocab: null }, 9), { state: 9, vocab: 9 });
  assert.deepStrictEqual(R.loadRevs(R.snapshot({ state: 3, vocab: 4 }, { state: null, vocab: null }), { state: null, vocab: null }, 8), { state: 8, vocab: 8 });
});

t('recordPatch và findRebasePatches: gộp chuỗi bản vá liên tiếp, chặn khi có lần ghi cả state chen giữa', () => {
  let log = [];
  log = R.recordPatch(log, { fromRev: 10, toRev: 11, patch: { kind: 'attempt_result', attemptId: 'a1' } });
  log = R.recordPatch(log, { fromRev: 11, toRev: 12, patch: { kind: 'attempt_result', attemptId: 'a2' } });
  log = R.recordPatch(log, { fromRev: 12, toRev: 13, patch: { kind: 'study_plan' } });
  const chain = R.findRebasePatches(log, 10, 13);
  assert.strictEqual(chain.length, 3);
  assert.deepStrictEqual(chain.map(p => p.attemptId || p.kind), ['a1', 'a2', 'study_plan']);
  assert.strictEqual(R.findRebasePatches(log, 11, 13).length, 2);
  // Giữa 13 -> 14 là PUT /api/state (không có trong log), 14 -> 15 là patch:
  log = R.recordPatch(log, { fromRev: 14, toRev: 15, patch: { kind: 'attempt_result', attemptId: 'a3' } });
  assert.strictEqual(R.findRebasePatches(log, 10, 15), null, 'thiếu mắt xích 13->14 phải từ chối gộp');
  assert.strictEqual(R.findRebasePatches(log, 14, 15).length, 1, 'tab từ rev 14 vẫn gộp được bản vá 14->15');
  assert.strictEqual(R.findRebasePatches(log, 15, 15), null);
  assert.strictEqual(R.findRebasePatches(log, undefined, 15), null);
  // Giới hạn độ dài nhật ký
  let capped = [];
  for (let i = 0; i < 5; i++) capped = R.recordPatch(capped, { fromRev: i, toRev: i + 1, patch: { kind: 'study_plan', i } }, 3);
  assert.strictEqual(capped.length, 3);
  assert.strictEqual(capped[0].fromRev, 2);
});

console.log(pass + ' test phiên bản dữ liệu đạt, ' + fail + ' test lỗi');
if (fail) process.exitCode = 1;
