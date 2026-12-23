/* Việc lâu không giữ kết nối (server/viec-lau.js và hàm api trong js/app.js). 23/12/2026: nộp ba bài nghe liền thì sáu yêu cầu chờ AI
   chiếm hết kết nối của trình duyệt, bài thứ tư không nạp được file nghe, bấm Nộp cũng đứng. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { moServer } = require('./mo-server.js');
const { ViecLau, phanHoiGia, dungChung } = require('../server/viec-lau.js');

const wait = ms => new Promise(r => setTimeout(r, ms));
const J = { 'Content-Type': 'application/json' };
const doc = r => ({ status: r.statusCode, body: JSON.parse(r.body().toString('utf8')) });
const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const src = app.match(/\n  async function api\(p, method, body\) \{[\s\S]*?\n  \}\n/);
// api thật của trang, thay fetch và cho đồng hồ chạy nhanh. dem: phần đo thời gian chờ AI (AI_CHO, aiChoSave, Date)
const taoApi = (fetch, dem) => {
  const d = Object.assign({ AI_CHO: {}, aiChoSave: () => {}, Date }, dem);
  return new Function('fetch', 'location', 'setTimeout', 'AI_CHO', 'aiChoSave', 'Date', src[0] + '\nreturn api;')(fetch, {}, (f, ms) => setTimeout(f, ms / 100), d.AI_CHO, d.aiChoSave, d.Date);
};
const tl = (status, j) => ({ ok: status < 400, status, json: async () => j });

(async () => {
  let failed = 0;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + (e.stack || e.message)); } };

  await t('xong sớm thì trả y nguyên mã trạng thái, đầu đề và nội dung', async () => {
    const v = new ViecLau({ nhanhMs: 300 }), r = phanHoiGia();
    await v.nhan(r, async g => { await wait(10); g.writeHead(502, J); g.end(JSON.stringify({ error: 'hỏng', code: 'x' })); });
    assert.deepStrictEqual(doc(r), { status: 502, body: { error: 'hỏng', code: 'x' } });
    assert.strictEqual(r.headers['Content-Type'], 'application/json');
    assert.strictEqual(v.viec.size, 0);
  });
  await t('lâu thì trả 202 kèm mã, hỏi lại tới khi có đúng kết quả; lấy lần hai vẫn còn', async () => {
    const v = new ViecLau({ nhanhMs: 20 }), r = phanHoiGia();
    let thaRa; const dang = new Promise(f => { thaRa = f; });
    await v.nhan(r, async g => { await dang; g.writeHead(200, J); g.end(JSON.stringify({ result: 7 })); });
    const a = doc(r);
    assert.strictEqual(a.status, 202);
    assert.match(a.body.viec, /^[0-9a-f]{24}$/);
    const hoi = () => { const x = phanHoiGia(); v.hoi(x, a.body.viec); return doc(x); };
    assert.deepStrictEqual(hoi(), { status: 202, body: { viec: a.body.viec } });
    thaRa(); await wait(5);
    assert.deepStrictEqual(hoi(), { status: 200, body: { result: 7 } });
    assert.deepStrictEqual(hoi(), { status: 200, body: { result: 7 } });
  });
  await t('hàm xử lý ném lỗi thì trang nhận 500 kèm lời báo, cả khi đã trả mã', async () => {
    const v = new ViecLau({ nhanhMs: 20 }), r1 = phanHoiGia(), r2 = phanHoiGia();
    await v.nhan(r1, async () => { throw new Error('ngay'); });
    assert.deepStrictEqual(doc(r1), { status: 500, body: { error: 'ngay' } });
    await v.nhan(r2, async () => { await wait(50); throw new Error('muộn'); });
    await wait(60);
    const x = phanHoiGia(); v.hoi(x, doc(r2).body.viec);
    assert.deepStrictEqual(doc(x), { status: 500, body: { error: 'muộn' } });
  });
  await t('kết quả không ai lấy thì tự dọn; hỏi mã lạ (server vừa khởi động lại) thì báo rõ', async () => {
    const v = new ViecLau({ nhanhMs: 5, giuMs: 30 }), r = phanHoiGia();
    await v.nhan(r, async g => { await wait(20); g.end('{}'); });
    assert.strictEqual(v.viec.size, 1);
    await wait(80);
    assert.strictEqual(v.viec.size, 0);
    const x = phanHoiGia(); v.hoi(x, doc(r).body.viec);
    assert.strictEqual(x.statusCode, 404);
    assert.strictEqual(doc(x).body.code, 'mat_viec');
  });

  assert.ok(src, 'không thấy hàm api trong js/app.js');
  await t('trang gửi POST thì báo là chờ được, GET thì không', async () => {
    const heads = [];
    const api = taoApi(async (u, o) => { heads.push([o.method, o.headers['X-Viec-Lau']]); return tl(200, {}); });
    await api('/x', 'POST', { a: 1 }); await api('/x');
    assert.deepStrictEqual(heads, [['POST', '1'], ['GET', undefined]]);
  });
  await t('nhận 202 thì hỏi lại tới khi xong; kết quả và lỗi giống như trả lời thẳng', async () => {
    const urls = [];
    let n = 0;
    const api = taoApi(async u => { urls.push(u); return n++ < 3 ? tl(202, { viec: 'abc' }) : tl(200, { result: 'xong' }); });
    assert.deepStrictEqual(await api('/ai/run', 'POST', {}), { result: 'xong' });
    assert.deepStrictEqual(urls, ['/api/ai/run', '/api/viec/abc', '/api/viec/abc', '/api/viec/abc']);
    let m = 0;
    const e = await taoApi(async () => (m++ ? tl(429, { error: 'Hết lượt', code: 'het_luot' }) : tl(202, { viec: 'q' })))('/ai/run', 'POST', {}).then(() => null, x => x);
    assert.deepStrictEqual([e.message, e.code], ['Hết lượt', 'het_luot']);
  });
  await t('đang chờ mà rớt mạng một lúc thì vẫn lấy được bài; rớt hẳn thì báo mất kết nối', async () => {
    let n = 0;
    const api = taoApi(async () => { n++; if (n === 1) return tl(202, { viec: 'q' }); if (n < 5) throw new TypeError('Failed to fetch'); return tl(200, { ok: 1 }); });
    assert.deepStrictEqual(await api('/ai/run', 'POST', {}), { ok: 1 });
    let m = 0;
    const e = await taoApi(async () => { if (!m++) return tl(202, { viec: 'q' }); throw new TypeError('Failed to fetch'); })('/ai/run', 'POST', {}).then(() => null, x => x);
    assert.strictEqual(e.code, 'mat_ket_noi');
    assert.strictEqual(m, 6, 'hỏi lại 5 lần rồi thôi');
  });

  await t('thời gian chờ AI đo tới khi có kết quả, tính cả lúc hỏi lại qua mã 202', async () => {
    let gio = 0;
    const luu = [], tra = [tl(202, { viec: 'm1' }), tl(202, { viec: 'm1' }), tl(200, { item: {} })];
    const api = taoApi(async () => { gio += 20000; return tra.shift(); }, { AI_CHO: { key: '1–2 phút' }, aiChoSave: (k, t0) => luu.push([k, gio - t0]), Date: { now: () => gio } });
    await api('/ielts/book-read', 'POST', { kind: 'key' });
    assert.deepStrictEqual(luu, [['key', 60000]]);
  });
  await t('cùng một đoạn băng: đang nghe thì chờ chung, nghe xong dùng lại, hỏng thì lần sau nghe lại', async () => {
    const f = dungChung(2);
    let n = 0;
    const cham = () => new Promise(r => setTimeout(() => r(++n), 20));
    assert.deepStrictEqual(await Promise.all([f('a', cham), f('a', cham)]), [1, 1]);
    assert.strictEqual(await f('a', cham), 1);
    let hong = 0;
    const loi = () => { hong++; throw new Error('Whisper lỗi'); };
    await assert.rejects(f('b', loi), /Whisper lỗi/);
    await assert.rejects(f('b', loi), /Whisper lỗi/);
    assert.strictEqual(hong, 2);
    const g = dungChung(5, r => r.ok);
    assert.deepStrictEqual([await g('x', () => ({ ok: false })), await g('x', () => ({ ok: true, lan: 2 })), await g('x', () => ({ ok: true, lan: 3 }))], [{ ok: false }, { ok: true, lan: 2 }, { ok: true, lan: 2 }]);
    await f('a', cham); await f('c', cham); await f('d', cham);
    assert.strictEqual(await f('a', cham), 4, 'chỉ giữ hai kết quả mới dùng nhất');
  });
  // Server thật, AI giả trả lời sau 4 giây mỗi lượt: tám yêu cầu cùng lúc mà không cái nào giữ kết nối quá 3 giây
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-viec-lau-'));
  const agy = path.join(dir, 'agy-gia.js');
  fs.writeFileSync(agy, `setTimeout(() => console.log(JSON.stringify({ status: 'SUCCESS', response: '{"items":[{"id":"q0","score":7,"covered":[0],"missed":[],"feedback_vi":"ổn"}]}' })), 4000);`);
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ agyPath: agy }));
  const { srv, base } = await moServer(dir);
  await t('server thật: tám lượt chờ AI cùng lúc, lượt nào cũng được trả lời ngay, lưu bài không phải đợi', async () => {
    const goi = head => { const t0 = Date.now(); return fetch(base + '/api/ai/run', { method: 'POST', headers: Object.assign({}, J, head), body: JSON.stringify({ task: 'grade_cv_quick', input: { items: [{ id: 'q0', card: { id: 'c', question: 'What is a closure?', key_points: ['scope'] }, answer: 'x', lang: 'en' }] } }) }).then(async r => ({ ms: Date.now() - t0, status: r.status, body: await r.json() })); };
    const r = await Promise.all(Array.from({ length: 8 }, () => goi({ 'X-Viec-Lau': '1' })));
    r.forEach(x => { assert.strictEqual(x.status, 202, JSON.stringify(x)); assert.ok(x.ms < 3500, 'giữ kết nối ' + x.ms + ' ms'); });
    let last;
    for (let i = 0; i < 80; i++) { last = await fetch(base + '/api/viec/' + r[0].body.viec); if (last.status !== 202) break; await wait(200); }
    const j = await last.json();
    assert.ok(last.status === 200 ? j.result : j.error, 'phải ra kết quả hoặc lời báo của AI: ' + last.status);
    assert.strictEqual((await fetch(base + '/api/viec/khong-co')).status, 404);
    // Trang bản cũ còn mở không gửi header thì vẫn được trả thẳng kết quả, không gặp 202
    const cu = await goi({});
    assert.ok(cu.status !== 202 && (cu.body.result || cu.body.error), 'trang cũ nhận ' + cu.status);
  });
  srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exitCode = failed ? 1 : 0;
})();
