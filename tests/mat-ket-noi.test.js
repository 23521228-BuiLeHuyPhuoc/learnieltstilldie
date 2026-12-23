/* Server tắt hay rớt mạng giữa lúc học: mọi chỗ gọi api() phải báo bằng tiếng Việt, không để lộ "Failed to fetch" của trình duyệt. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const src = app.match(/\n  async function api\(p, method, body\) \{[\s\S]*?\n  \}\n/);
assert.ok(src, 'không thấy hàm api trong js/app.js');
const taoApi = fetch => new Function('fetch', 'location', 'const AI_CHO = {}, aiChoSave = () => {};' + src[0] + '\nreturn api;')(fetch, {});

(async () => {
  let failed = 0;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };
  await t('mất kết nối thì báo tiếng Việt, kèm cách xử lý', async () => {
    const e = await taoApi(async () => { throw new TypeError('Failed to fetch'); })('/ai/run', 'POST', {}).then(() => null, x => x);
    assert.ok(e, 'phải báo lỗi');
    assert.ok(!/fetch/i.test(e.message), e.message);
    assert.match(e.message, /Mất kết nối/);
    assert.match(e.message, /start\.bat/);
    assert.strictEqual(e.code, 'mat_ket_noi');
  });
  await t('server còn chạy thì giữ nguyên lời báo và mã lỗi của server', async () => {
    const e = await taoApi(async () => ({ ok: false, status: 502, json: async () => ({ error: 'Đọc được quá ít từ (2)', code: 'error' }) }))('/x').then(() => null, x => x);
    assert.strictEqual(e.message, 'Đọc được quá ít từ (2)');
    assert.strictEqual(e.code, 'error');
    assert.deepStrictEqual(await taoApi(async () => ({ ok: true, status: 200, json: async () => ({ a: 1 }) }))('/x'), { a: 1 });
  });
  process.exitCode = failed ? 1 : 0;
})();
