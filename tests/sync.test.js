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

    // Hai tab song song khi đang chấm Speaking / Thi thử:
    // Tab A chấm từng phần qua POST /api/state/patch, Tab B học mục khác qua PUT /api/state → server tự gộp, không 409, không mất dữ liệu
    const seedState = {
      xp: 30,
      recurring: {},
      grammar: { 'g-1': { box: 2, due: '2026-12-02', n: 2, ok: 2, lapses: 0, priority: false } },
      attempts: [
        { id: 'mk_s0', kind: 's_q12', mockId: 'mk1', parts: [{ transcript: 'hello' }], result: null },
        { id: 'mk_s1', kind: 's_q11', mockId: 'mk1', parts: [{ transcript: 'world' }], result: null },
      ],
      mocks: [{
        id: 'mk1',
        mode: 'speaking',
        status: 'grading',
        sections: [
          { key: 'sp_q1', kind: 's_q12', skill: 'speaking', rawMax: 3, attemptId: 'mk_s0' },
          { key: 'sp_q11', kind: 's_q11', skill: 'speaking', rawMax: 5, attemptId: 'mk_s1' },
        ],
      }],
    };
    const sInit = await req('/api/state', 'PUT', { state: seedState, baseRev: a2.j.rev });
    assert.strictEqual(sInit.status, 200);
    const sharedRev = sInit.j.rev;

    // Tab A chấm xong phần 1 → POST /api/state/patch
    const p1 = await req('/api/state/patch', 'POST', {
      patch: { kind: 'attempt_result', attemptId: 'mk_s0', mockId: 'mk1', result: { parts: [{ score: 2.5, score_max: 3 }], recurring: ['missing -s'] } },
    });
    assert.strictEqual(p1.status, 200);
    assert.strictEqual(p1.j.applied, true);
    assert.strictEqual(p1.j.prevRev, sharedRev);
    assert.strictEqual(p1.j.mockDone, false);

    // Tab B vẫn giữ sharedRev (chưa biết phần 1 vừa chấm) nhưng học mục khác (+20 XP) rồi PUT /api/state
    const tabBState1 = JSON.parse(JSON.stringify(seedState));
    tabBState1.xp = 50;
    const bSave1 = await req('/api/state', 'PUT', { state: tabBState1, baseRev: sharedRev });
    assert.strictEqual(bSave1.status, 200, 'Tab B không bị 409 khi giữa chừng chỉ có bản vá chấm bài');
    assert.strictEqual(Array.isArray(bSave1.j.mergedPatches) && bSave1.j.mergedPatches.length, 1);
    const disk1 = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
    assert.strictEqual(disk1.xp, 50, 'giữ tiến độ của Tab B');
    assert.strictEqual(disk1.attempts[0].result.parts[0].score, 2.5, 'giữ kết quả chấm của Tab A');

    // Tab C từ trước lần PUT của Tab B (vẫn giữ sharedRev) giờ thử PUT → PHẢI bị 409 vì Tab B đã ghi cả state!
    const tabC = await req('/api/state', 'PUT', { state: { xp: 1 }, baseRev: sharedRev });
    assert.strictEqual(tabC.status, 409);
    assert.strictEqual(tabC.j.code, 'stale');

    // Tab A (không cần F5 sau lần lưu của Tab B) chấm tiếp phần 2 và cập nhật studyPlan
    const p2 = await req('/api/state/patch', 'POST', {
      patch: { kind: 'attempt_result', attemptId: 'mk_s1', mockId: 'mk1', result: { parts: [{ score: 4, score_max: 5 }], recurring: [] } },
    });
    assert.strictEqual(p2.status, 200);
    assert.strictEqual(p2.j.mockDone, true);

    const p3 = await req('/api/state/patch', 'POST', {
      patch: { kind: 'study_plan', studyPlan: { grammarPriority: [{ id: 'g-1', why_vi: 'test' }] }, grammarDue: ['g-1'], today: '2026-11-29' },
    });
    assert.strictEqual(p3.status, 200);

    // Tab B tiếp tục lưu từ rev sau bSave1 (trước p2 và p3) → tự gộp cả 2 bản vá p2 + p3!
    const tabBState2 = JSON.parse(JSON.stringify(disk1));
    tabBState2.xp = 90;
    const bSave2 = await req('/api/state', 'PUT', { state: tabBState2, baseRev: bSave1.j.rev });
    assert.strictEqual(bSave2.status, 200);
    assert.strictEqual(bSave2.j.mergedPatches.length, 2);
    const disk2 = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
    assert.strictEqual(disk2.xp, 90);
    assert.strictEqual(disk2.attempts[0].result.parts[0].score, 2.5);
    assert.strictEqual(disk2.attempts[1].result.parts[0].score, 4);
    assert.strictEqual(disk2.mocks[0].status, 'done');
    assert.strictEqual(disk2.grammar['g-1'].priority, true);
    assert.strictEqual(disk2.grammar['g-1'].box, 2);

    // Bản vá sai định dạng / không thấy bài → 400 / 404
    const badPatch = await req('/api/state/patch', 'POST', { patch: { kind: 'unknown' } });
    assert.strictEqual(badPatch.status, 400);
    const missingPatch = await req('/api/state/patch', 'POST', { patch: { kind: 'attempt_result', attemptId: 'none', result: { parts: [] } } });
    assert.strictEqual(missingPatch.status, 404);

    console.log('✓ chấm bài nền qua /api/state/patch + tự gộp PUT /api/state giữa 2 tab không 409, không mất dữ liệu');
  } catch (e) {
    failed++;
    console.log('✗ lưu có số phiên bản\n  ' + (e && e.message));
  } finally {
    srv.kill();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* bỏ qua */ }
  }
  console.log(failed ? '0/2 test đồng bộ đạt' : '2 test đồng bộ đạt');
  process.exitCode = failed ? 1 : 0;
})();
