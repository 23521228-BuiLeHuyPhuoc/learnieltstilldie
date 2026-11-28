/* Lưu có số phiên bản: tab cũ (lệch baseRev hoặc không gửi baseRev) không được ghi đè state.json / vocab.json.
   Chạy server thật ở cổng tạm với thư mục dữ liệu tạm. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-sync-'));
const PORT = 18700 + Math.floor(Math.random() * 500);
const base = 'http://127.0.0.1:' + PORT;
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(PORT)], {
  env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: ['ignore', 'pipe', 'pipe'],
});

const req = async (p, method, body) => {
  const r = await fetch(base + p, { method: method || 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch (e) { /* không có JSON */ }
  return { status: r.status, j };
};

async function waitUp() {
  for (let i = 0; i < 50; i++) {
    try { await fetch(base + '/api/state'); return; } catch (e) { await new Promise(r => setTimeout(r, 100)); }
  }
  throw new Error('server không lên');
}

(async () => {
  let failed = 0;
  try {
    await waitUp();
    const g = await req('/api/state');
    assert.strictEqual(typeof g.j.stateRev, 'number');
    assert.strictEqual(typeof g.j.vocabRev, 'number');

    // Tab A và tab B cùng mở với một số phiên bản
    const a1 = await req('/api/state', 'PUT', { state: { xp: 10 }, baseRev: g.j.stateRev });
    assert.strictEqual(a1.status, 200);
    assert.strictEqual(a1.j.rev, g.j.stateRev + 1);

    // Tab B còn giữ số cũ: bị từ chối, file vẫn là bản của tab A
    const b1 = await req('/api/state', 'PUT', { state: { xp: 1 }, baseRev: g.j.stateRev });
    assert.strictEqual(b1.status, 409);
    assert.strictEqual(b1.j.code, 'stale');
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).xp, 10);

    // Tab chạy code cũ (không gửi baseRev) cũng bị từ chối
    const old = await req('/api/state', 'PUT', { state: { xp: 2 } });
    assert.strictEqual(old.status, 409);

    // Tab A lưu tiếp bằng số mới được
    const a2 = await req('/api/state', 'PUT', { state: { xp: 20 }, baseRev: a1.j.rev });
    assert.strictEqual(a2.status, 200);

    // vocab: cùng quy tắc
    const v1 = await req('/api/vocab', 'PUT', { vocab: [{ id: 'a', word: 'a' }], baseRev: g.j.vocabRev });
    assert.strictEqual(v1.status, 200);
    const v2 = await req('/api/vocab', 'PUT', { vocab: [], baseRev: g.j.vocabRev });
    assert.strictEqual(v2.status, 409);
    const g2 = await req('/api/state');
    assert.strictEqual(g2.j.vocab.length, 1);
    assert.strictEqual(g2.j.vocabRev, v1.j.rev);
    console.log('✓ lưu có số phiên bản: tab cũ không ghi đè state và vocab');
  } catch (e) {
    failed++;
    console.log('✗ lưu có số phiên bản\n  ' + (e && e.message));
  } finally {
    srv.kill();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* bỏ qua */ }
  }
  console.log(failed ? '0/1 test đồng bộ đạt' : '1 test đồng bộ đạt');
  process.exitCode = failed ? 1 : 0;
})();
