'use strict';
// Hàng đợi AI: không thấy agy thì việc người dùng đang chờ phải báo lỗi ngay, lần nào cũng vậy (trước 19/12 lần thứ hai nằm chờ mãi)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { AiQueue, modelTooLow } = require('../server/ai.js');

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-ai-'));
const soon = p => Promise.race([p.then(() => 'xong', e => e.code), new Promise(r => setTimeout(() => r('treo'), 1500))]);
(async () => {
  const set = { agyPath: path.join(cwd, 'khong-co.exe'), modelFast: 'gemini-x', modelStrong: 'gemini-x' };
  const q = new AiQueue({ getSettings: () => set, cwd });
  const job = () => ({ kind: 'thu', priority: 'high', prompt: 'x' });
  assert.strictEqual(await soon(q.enqueue(job())), 'missing');
  assert.strictEqual(await soon(q.enqueue(job())), 'missing', 'lần hai không được treo');
  // Hết lượt thì báo ngay, chỉ chạy lại khi người dùng bấm Thử lại
  q.state = 'het_luot';
  assert.strictEqual(await soon(q.enqueue(job())), 'het_luot');
  // agy giả: thấy đường dẫn rồi thì chạy được luôn, không cần khởi động lại
  q.state = 'missing';
  set.agyPath = path.join(cwd, 'agy-gia.js');
  fs.writeFileSync(set.agyPath, 'console.log(JSON.stringify({ status: "SUCCESS", response: JSON.stringify({ ok: 1 }) }))');
  assert.deepStrictEqual(await q.enqueue(job()), { ok: 1 });
  fs.rmSync(cwd, { recursive: true, force: true });
  console.log('✓ hàng đợi AI: thiếu agy, hết lượt, chạy lại');
  // Mọi model từ mức high trở lên (người dùng chốt 22/12)
  ['gemini-4-hydrogen-medium', 'gemini-helium-low', 'gemini-4-neon-Medium '].forEach(m => assert.ok(modelTooLow(m), m));
  ['gemini-helium-high', 'gemini-4-neon-xhigh', 'gemini-pro-orchestrator', 'gemini-x', ''].forEach(m => assert.ok(!modelTooLow(m), m));
  const srv = fs.readFileSync(path.join(__dirname, '../server/server.js'), 'utf8');
  const macDinh = [...srv.matchAll(/^\s*model(?:Fast|Strong): '([^']+)'/gm)].map(m => m[1]);
  assert.strictEqual(macDinh.length, 2);
  macDinh.forEach(m => assert.ok(!modelTooLow(m), 'mặc định ' + m));
  console.log('✓ model AI từ mức high trở lên');
  console.log('2 test hàng đợi AI đạt');
})().catch(e => { console.error('✗ ' + e.message); process.exit(1); });
