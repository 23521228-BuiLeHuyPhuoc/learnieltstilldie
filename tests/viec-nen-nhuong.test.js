/* Việc AI chạy nền (đọc từ vựng trong đề sách sau mỗi bài) phải nhường bài người học đang chờ chấm.
   Chạy server thật ở cổng tạm, thư mục dữ liệu tạm, agy thay bằng một file js ghi lại thứ tự được gọi. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-viec-nen-'));
const log = path.join(dir, 'goi.txt');
const hetLuot = path.join(dir, 'het-luot');   // có file này thì agy giả báo hết lượt
const agy = path.join(dir, 'agy-gia.js');
const books = path.join(dir, 'sach');
fs.mkdirSync(books);
fs.writeFileSync(path.join(books, 'de.pdf'), '%PDF-1.4 file thu');
// Tên đề và câu trả lời là dấu để biết agy đang được gọi cho việc nào
fs.writeFileSync(agy, `const fs = require('fs'); const p = process.argv[process.argv.indexOf('-p') + 1] || '';
const ai = ['DE-SACH-MOT', 'DE-SACH-HAI', 'DE-SACH-BA', 'DE-SACH-BON', 'DE-SACH-NAM', 'DE-SACH-SAU', 'DE-SACH-BAY', 'DE-SACH-TAM', 'DE-SACH-MUOI', 'CAU-TRA-LOI'].find(x => p.includes(x)) || 'khac';
if (ai !== 'khac') fs.appendFileSync(${JSON.stringify(log)}, ai + '\\n');
const items = ['ancient', 'harbour', 'drought', 'fertile', 'migrate', 'orchard'].map(w => ({ w, s: 'The ' + w + ' text.', q: [] }));
if (fs.existsSync(${JSON.stringify(hetLuot)})) setTimeout(() => { console.error('Your credits balance is too low'); process.exitCode = 1; }, 400);
else setTimeout(() => console.log(JSON.stringify({ status: 'SUCCESS', response: JSON.stringify({ found: true, test: 1, part: 1, items }) })), 700);`);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ agyPath: agy, cambridgeDir: books }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []);
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  let failed = 0, srv = null;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };
  const PORT = await freePort();
  const base = 'http://127.0.0.1:' + PORT;
  const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
  const than = (name, nen, fresh) => ({ kind: 'words', cacheKey: 'w#' + name.toLowerCase() + '#1', part: 1, pdf: 'de.pdf', page: 1, pageTo: 1, skill: 'reading', testNum: 1, name, nen, fresh });
  const docTu = (name, nen, fresh) => post('/api/ielts/book-read', than(name, nen, fresh));
  const cham = () => post('/api/ai/run', { task: 'grade_cv_quick', input: { items: [{ id: 'q0', card: { id: 'c', question: 'What is a closure?', key_points: ['scope'] }, answer: 'CAU-TRA-LOI', lang: 'en' }] } });
  const dangCho = async n => { for (let i = 0; i < 200; i++) { const j = await (await fetch(base + '/api/ai/status')).json(); if (j.ai.queued.length >= n) return; await wait(20); } throw new Error('việc chưa vào hàng đợi'); };
  try {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js'), '--port', String(PORT)], {
      env: Object.assign({}, process.env, { TRAM_USER_DIR: dir }), stdio: 'ignore', windowsHide: true,
    });
    let up = false;
    for (let i = 0; i < 300 && !up; i++) { try { await fetch(base + '/api/ai/status'); up = true; } catch (e) { await wait(100); } }
    assert.ok(up, 'server không lên');

    await t('đọc từ trong đề sách ở nền thì nhường bài người học đang chờ chấm', async () => {
      const mot = docTu('DE-SACH-MOT', true);
      for (let i = 0; i < 400 && !calls().length; i++) await wait(20);
      const hai = docTu('DE-SACH-HAI', true);
      await dangCho(1);
      const bai = cham();
      const r = await Promise.all([mot, hai, bai]);
      assert.deepStrictEqual(calls().filter((x, i, a) => a.indexOf(x) === i), ['DE-SACH-MOT', 'CAU-TRA-LOI', 'DE-SACH-HAI']);
      assert.strictEqual(r[1].status, 200, 'việc nền vẫn chạy xong sau đó');
    });
    await t('tải lại trang giữa chừng: cùng một phần chỉ gọi AI một lần, yêu cầu nào cũng có kết quả', async () => {
      const r = await Promise.all([docTu('DE-SACH-BA', true), docTu('DE-SACH-BA', true), docTu('DE-SACH-BA', true)]);
      assert.deepStrictEqual(r.map(x => x.status), [200, 200, 200]);
      assert.strictEqual(calls().filter(x => x === 'DE-SACH-BA').length, 1);
    });
    // Trang gửi X-Viec-Lau thì server trả mã 202 rồi làm tiếp (server/viec-lau.js). Đóng trang giữa chừng, mở lại: vẫn là lượt đang chạy
    await t('tải lại trang khi đang chờ qua mã 202: không gọi AI lần hai, trang mới vẫn có kết quả', async () => {
      const chan = docTu('DE-SACH-BA', true, true);   // giữ hàng đợi bận để lượt sau chắc chắn quá 1,5 giây
      const chan2 = docTu('DE-SACH-HAI', true, true);
      const gui = () => fetch(base + '/api/ielts/book-read', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Viec-Lau': '1' }, body: JSON.stringify(than('DE-SACH-MUOI', true)) });
      const lan1 = await gui();
      assert.strictEqual(lan1.status, 202, 'lượt đầu phải trả mã');
      const lan2 = await gui();   // tải lại trang: trang cũ thôi hỏi, trang mới gửi lại từ đầu
      let r = lan2;
      for (let i = 0; i < 60 && r.status === 202; i++) { const { viec } = await r.json(); await wait(200); r = await fetch(base + '/api/viec/' + viec); }
      assert.strictEqual(r.status, 200);
      assert.ok((await r.json()).item, 'trang mới phải nhận được bài đọc');
      await Promise.all([chan, chan2]);
      assert.strictEqual(calls().filter(x => x === 'DE-SACH-MUOI').length, 1);
    });
    await t('phần đang chờ ở nền mà người học bấm đọc thì lên đầu hàng, không đọc hai lần', async () => {
      const bon = docTu('DE-SACH-BON', true);
      for (let i = 0; i < 400 && !calls().includes('DE-SACH-BON'); i++) await wait(20);
      const nam = docTu('DE-SACH-NAM', true);
      await dangCho(1);
      const sau = docTu('DE-SACH-SAU', true);
      await dangCho(2);
      const bam = docTu('DE-SACH-SAU', false);
      const r = await Promise.all([bon, nam, sau, bam]);
      assert.deepStrictEqual(r.map(x => x.status), [200, 200, 200, 200]);
      assert.deepStrictEqual(calls().filter(x => /BON|NAM|SAU/.test(x)), ['DE-SACH-BON', 'DE-SACH-SAU', 'DE-SACH-NAM']);
    });
    // Trang đang chờ trả lời: để nằm im trong hàng thì vòng quay chạy mãi và giữ luôn kết nối của trình duyệt
    const kip = p => Promise.race([p.then(r => r.status), wait(6000).then(() => 'treo')]);
    await t('AI hết lượt: việc nền đang chờ và việc nền gửi sau đều được báo ngay, không treo', async () => {
      fs.writeFileSync(hetLuot, '1');
      const chay = docTu('DE-SACH-BAY', true);
      await wait(150);
      const cho = docTu('DE-SACH-TAM', true);
      assert.deepStrictEqual(await Promise.all([kip(chay), kip(cho)]), [429, 429]);
      assert.strictEqual(await kip(docTu('DE-SACH-TAM', true)), 429, 'gửi sau khi đã hết lượt');
      fs.unlinkSync(hetLuot);
      await post('/api/ai/retry', {});   // như bấm Thử lại
      assert.strictEqual((await docTu('DE-SACH-TAM', true)).status, 200, 'có lượt lại thì đọc được');
    });
    await t('máy không có agy: việc nền cũng được báo ngay', async () => {
      await fetch(base + '/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agyPath: path.join(dir, 'khong-co.exe') }) });
      assert.strictEqual(await kip(docTu('DE-SACH-CHIN', true)), 502);
      assert.strictEqual(await kip(docTu('DE-SACH-CHIN', true)), 502, 'lần sau vẫn báo, không nằm im');
    });
  } catch (e) { failed++; console.log('✗ dựng server thử\n  ' + e.message); }
  // Giải thích câu sai, đọc bài tập, đọc từ: trang nào gửi việc nền cũng đang hiện "AI đang đọc…" để chờ
  await t('mọi việc nền do trang web gửi lên đều có người chờ (wait)', () => {
    const srvJs = fs.readFileSync(path.join(__dirname, '..', 'server', 'server.js'), 'utf8');
    const goi = srvJs.split(/\r?\n/).filter(l => /ai\.enqueue\(\{/.test(l) && /priority: b\.nen \?/.test(l));
    assert.ok(goi.length >= 3, 'chỉ thấy ' + goi.length + ' chỗ');
    goi.forEach(l => assert.ok(/wait: true/.test(l), l.trim().slice(0, 90)));
  });
  await t('web báo lượt đọc từ tự chạy là việc nền; người học bấm đọc lại thì không', () => {
    const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
    const goi = app.match(/api\('\/ielts\/book-read', 'POST', \{ kind: 'words'[\s\S]*?\}\);/);
    assert.ok(goi, 'không thấy chỗ gọi đọc từ');
    assert.match(goi[0], /nen: !opt\.force\b/);
  });
  if (srv) srv.kill();
  await wait(200);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows còn giữ file */ }
  process.exitCode = failed ? 1 : 0;   // không gọi process.exit: kết nối còn đang đóng thì Node trên Windows sập
})();
