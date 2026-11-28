/* Chatbot sửa app (server/fixbot.js): hàm thuần, và một vòng chạy thật trên repo git tạm với agy GIẢ
   (gửi → sửa file trong worktree riêng → diff → hoàn tác → kiểm tra → áp dụng vào nhánh). Không gọi agy thật, không đụng repo thật. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const F = require('../server/fixbot.js');
const C = require('../js/core.js');

let pass = 0, fail = 0;
const tests = [];
const t = (name, fn) => tests.push({ name, fn });

t('prompt: lượt đầu có đủ luật, lượt sau nhắc ngắn; có ngữ cảnh trang và tin nhắn', () => {
  const p1 = F.buildFixPrompt({ message: 'Câu hỏi này sai đáp án', context: { route: '#/kotlin/bai/c01-l04', title: 'if và when', selection: 'when (x)', visible: 'Nội dung trang' }, firstTurn: true });
  assert.ok(p1.includes('AGENTS.md') && p1.includes('docs/sua-noi-dung-loi-thoi.md'));
  assert.ok(p1.includes('CANNOT run shell commands'));
  assert.ok(p1.includes('Never touch data/user/'));
  assert.ok(p1.includes('never use or suggest claude-*') || p1.includes('Never use or suggest claude-*'));
  assert.ok(p1.includes('#/kotlin/bai/c01-l04') && p1.includes('<<<when (x)>>>') && p1.includes('<<<Câu hỏi này sai đáp án>>>'));
  const p2 = F.buildFixPrompt({ message: 'tiếp đi', firstTurn: false });
  assert.ok(!p2.includes('AGENTS.md') && p2.includes('no shell commands') && p2.includes('<<<tiếp đi>>>'));
  assert.ok(!p2.includes('looking at this page'));   // không có ngữ cảnh thì không thêm khối ngữ cảnh
  const dai = F.buildFixPrompt({ message: 'x'.repeat(9000), context: { visible: 'y'.repeat(9000) }, firstTurn: false });
  assert.ok(!dai.includes('x'.repeat(6001)) && !dai.includes('y'.repeat(3501)));
});

t('đọc stream-json của agy: init, bước công cụ, kết quả có lệnh bị chặn', () => {
  assert.deepStrictEqual(F.parseStreamLine('{"event":"init","conversation_id":"c1","init":{"model":"m"}}'), { type: 'init', conversationId: 'c1' });
  const tool = F.parseStreamLine('{"event":"step_update","step_update":{"step_index":5,"state":"DONE","step_type":"tool","tool_name":"edit_file","tool_info":{"name":"edit_file","parameters":{"Path":"E:\\\\w\\\\js\\\\app.js"}}}}');
  assert.strictEqual(tool.type, 'tool'); assert.strictEqual(tool.tool, 'edit_file'); assert.strictEqual(tool.index, 5);
  assert.strictEqual(F.describeTool(tool, 'E:\\w'), 'Sửa js/app.js');
  const res = F.parseStreamLine('{"event":"result","result":{"conversation_id":"c1","status":"SUCCESS","response":"","denied_actions":[{"action":"command","display_name":"Bash"}]}}');
  assert.deepStrictEqual(res, { type: 'result', conversationId: 'c1', status: 'SUCCESS', response: '', denied: ['Bash'] });
  assert.strictEqual(F.parseStreamLine('không phải json'), null);
  assert.strictEqual(F.parseStreamLine('{"event":"lạ"}'), null);
  // mô tả các công cụ khác
  assert.strictEqual(F.describeTool({ type: 'tool', tool: 'read_file', params: { Path: '/r/a/b.js' }, state: 'DONE' }, '/r'), 'Đọc a/b.js');
  assert.ok(F.describeTool({ type: 'tool', tool: 'run_command', params: { CommandLine: 'node x.js' }, state: 'ERROR', error: 'denied' }, '/r').startsWith('Định chạy lệnh (bị chặn): node x.js'));
  assert.strictEqual(F.describeTool({ type: 'tool', tool: 'grep_search', params: { Query: 'FlatList' }, state: 'DONE' }, '/r'), 'Tìm "FlatList"');
  assert.ok(F.describeTool({ type: 'tool', tool: 'view_file', params: { AbsolutePath: '/r/x.js' }, state: 'ERROR', error: 'không có' }, '/r').includes('(lỗi: không có)'));
});

t('danh sách kiểm tra theo file đã đổi', () => {
  const files = F.parseNameStatus('M\tjs/app.js\nA\tdata/kotlin/src/c03.js\nD\tserver/old.js\nM\tdata/dsa/problems.json\nM\tarchive/x.js\n');
  assert.deepStrictEqual(files.map(f => f.status + f.path).slice(0, 3), ['Mjs/app.js', 'Adata/kotlin/src/c03.js', 'Dserver/old.js']);
  const plan = F.checkPlan(files, ['tests/a.test.js']);
  const ids = plan.map(p => p.id);
  assert.ok(ids.includes('syntax:js/app.js') && ids.includes('syntax:data/kotlin/src/c03.js'));
  assert.ok(!ids.includes('syntax:server/old.js') && !ids.includes('syntax:archive/x.js'));   // file đã xóa và archive không kiểm
  assert.deepStrictEqual(plan.find(p => p.id === 'kotlin').args, ['scripts/build-kotlin.js', '--only=c03']);
  assert.ok(ids.includes('dsa') && ids.includes('content') && ids.includes('test:tests/a.test.js'));
  // chỉ sửa chương Android: dựng lại không chạy thật
  assert.deepStrictEqual(F.checkPlan([{ status: 'M', path: 'data/kotlin/src/c12.js' }], []).find(p => p.id === 'kotlin').args, ['scripts/build-kotlin.js', '--no-run']);
  // kết quả kiểm: mã 0 nhưng có dòng ✗ vẫn là lỗi
  assert.strictEqual(F.summarizeCheck({ id: 'x', label: 'X' }, 0, '✓ a\n✗ b\n2 test').ok, false);
  assert.strictEqual(F.summarizeCheck({ id: 'x', label: 'X' }, 0, '✓ a\n1 test đạt').ok, true);
  assert.strictEqual(F.summarizeCheck({ id: 'x', label: 'X' }, 1, 'SyntaxError').ok, false);
  const msg = F.checksToMessage([{ ok: true, label: 'A' }, { ok: false, label: 'Test tests/b.test.js', out: '✗ hỏng\nchi tiết' }]);
  assert.ok(msg.includes('### Test tests/b.test.js') && msg.includes('✗ hỏng') && !msg.includes('### A'));
  assert.strictEqual(F.checksToMessage([{ ok: true }]), '');
});

t('canh dữ liệu thật: chỉ khôi phục khi file bị sửa ngoài Trạm học', () => {
  assert.strictEqual(F.guardDecide('a', undefined, 'a'), null);           // không đổi
  assert.strictEqual(F.guardDecide('a', 'b', 'b'), null);                 // server tự ghi trong lượt
  assert.strictEqual(F.guardDecide('a', undefined, 'HACK'), 'a');         // bị sửa từ ngoài → trả bản lúc đầu
  assert.strictEqual(F.guardDecide('a', 'b', 'HACK'), 'b');               // → trả bản server ghi gần nhất
  assert.strictEqual(F.guardDecide('a', undefined, null), 'a');           // bị xóa → ghi lại
  assert.strictEqual(F.guardDecide(null, undefined, 'x'), null);          // lúc đầu không có file: không canh
});

t('lời commit liệt kê các lượt còn hiệu lực', () => {
  const m = F.commitMessage([
    { message: 'Sửa đáp án câu when\nchi tiết', files: [{ path: 'data/kotlin/src/c01.js' }] },
    { message: 'lượt đã hoàn tác', undone: true, files: [{ path: 'x' }] },
    { message: 'thêm nút', files: [{ path: 'js/app.js' }, { path: 'css/app.css' }] },
  ], 'gemini-4-neon-xhigh');
  assert.ok(m.startsWith('Chatbot sửa app: Sửa đáp án câu when\n'));
  assert.ok(m.includes('(data/kotlin/src/c01.js)') && m.includes('(js/app.js, css/app.css)') && !m.includes('đã hoàn tác'));
  assert.ok(m.includes('gemini-4-neon-xhigh'));
});

t('core: đọc diff unified và gom ngữ cảnh trang', () => {
  const d = C.parseUnifiedDiff([
    'diff --git a/js/a.js b/js/a.js', 'index 1..2 100644', '--- a/js/a.js', '+++ b/js/a.js', '@@ -1,3 +1,3 @@', ' giữ', '-cũ', '+mới', '--- dòng bắt đầu bằng hai gạch', '\\ No newline at end of file',
    'diff --git a/b.txt b/b.txt', 'new file mode 100644', 'index 0..1', '--- /dev/null', '+++ b/b.txt', '@@ -0,0 +1 @@', '+xin chào',
    'diff --git a/c.png b/c.png', 'deleted file mode 100644', 'Binary files a/c.png and /dev/null differ',
  ].join('\n'));
  assert.deepStrictEqual(d.map(f => [f.file, f.status, f.add, f.del]), [['js/a.js', 'M', 1, 2], ['b.txt', 'A', 1, 0], ['c.png', 'D', 0, 0]]);
  assert.deepStrictEqual(d[0].lines.map(l => l.t), ['hunk', 'ctx', 'del', 'add', 'del']);
  assert.strictEqual(d[0].lines[4].text, '-- dòng bắt đầu bằng hai gạch');
  assert.strictEqual(d[2].lines[0].t, 'meta');
  assert.deepStrictEqual(C.parseUnifiedDiff(''), []);
  const ctx = C.fixbotContext({ route: '#/x', title: '  Tiêu   đề ', selection: ' chọn ', visible: 'a\n\n\n\nb', includePage: true });
  assert.deepStrictEqual(ctx, { route: '#/x', title: 'Tiêu đề', selection: 'chọn', visible: 'a\n\nb' });
  assert.deepStrictEqual(C.fixbotContext({ route: '#/x', visible: 'nội dung', includePage: false }), { route: '#/x', title: '' });
  assert.ok(C.fixbotContext({ visible: 'z'.repeat(5000) }).visible.length <= 3501);
});

// ---------------------------------------------------------------- vòng chạy thật trên repo tạm
const g = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function makeRepo() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'fixbot-test-'));
  const main = path.join(base, 'du-an');
  fs.mkdirSync(path.join(main, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(main, 'scripts'));
  fs.writeFileSync(path.join(main, 'hello.txt'), 'Hello\n');
  fs.writeFileSync(path.join(main, 'app.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(main, 'scripts', 'check-content.js'), "console.log('✓ Nội dung hợp lệ');\n");
  fs.writeFileSync(path.join(main, 'tests', 'a.test.js'), "const v = require('../app.js'); if (typeof v !== 'number') { console.log('✗ app.js phải xuất ra số'); process.exitCode = 1; } else console.log('1 test đạt');\n");
  fs.writeFileSync(path.join(main, '.gitignore'), 'data/user/\n');
  g(main, 'init', '-q', '-b', 'hoc');
  g(main, 'config', 'user.email', 'test@example.invalid'); g(main, 'config', 'user.name', 'Test');
  g(main, 'config', 'core.autocrlf', 'false');
  g(main, 'add', '-A'); g(main, 'commit', '-q', '-m', 'đầu');
  // agy giả: đọc -p, sửa file trong thư mục đang chạy (cwd = worktree chatbot), in stream-json như agy thật
  const fake = path.join(base, 'agy-gia.js');
  fs.writeFileSync(fake, `
const fs = require('fs');
const a = process.argv.slice(2);
const prompt = a[a.indexOf('-p') + 1] || '';
const ci = a.indexOf('--conversation');
const cid = ci >= 0 ? a[ci + 1] : 'conv-1';
const out = o => process.stdout.write(JSON.stringify(o) + '\\n');
out({ event: 'init', conversation_id: cid, init: { model: a[a.indexOf('--model') + 1] } });
if (prompt.includes('CHAM')) { const t = Date.now(); while (Date.now() - t < 800) { /* chạy chậm để test kịp chen vào giữa lượt */ } }
if (prompt.includes('CHAY_LENH')) {
  out({ event: 'step_update', step_update: { step_index: 1, state: 'ERROR', step_type: 'tool', tool_name: 'run_command', tool_info: { name: 'run_command', parameters: { CommandLine: 'node x' }, error: { message: 'denied' } } } });
  out({ event: 'result', result: { conversation_id: cid, status: 'SUCCESS', response: '', denied_actions: [{ action: 'command', display_name: 'Bash' }] } });
  process.exit(0);
}
if (prompt.includes('PHA_APP')) fs.writeFileSync('app.js', 'module.exports = "chữ";\\n');
else if (prompt.includes('SUA_APP')) fs.writeFileSync('app.js', 'module.exports = 2;\\n');
else fs.writeFileSync('hello.txt', 'Xin chào\\n');
if (prompt.includes('THEM_FILE')) fs.writeFileSync('moi.txt', 'file mới\\n');
out({ event: 'step_update', step_update: { step_index: 2, state: 'DONE', step_type: 'tool', tool_name: 'edit_file', tool_info: { name: 'edit_file', parameters: { Path: process.cwd() + '/hello.txt' } } } });
out({ event: 'result', result: { conversation_id: cid, status: 'SUCCESS', response: 'Tui đã sửa ' + (prompt.includes('Same rules as before') ? '(lượt sau)' : '(lượt đầu)'), denied_actions: [] } });
`);
  const user = path.join(base, 'user');
  fs.mkdirSync(user);
  fs.writeFileSync(path.join(user, 'state.json'), '{"xp":1}');
  return { base, main, fake, user };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitIdle(bot) { for (let i = 0; i < 400; i++) { if (bot.phase === 'idle' && (!bot.checks || bot.checks.state === 'done')) return; await sleep(50); } throw new Error('chatbot không xong'); }

t('vòng thật: gửi → sửa trong worktree riêng → kiểm tra → hoàn tác → áp dụng vào nhánh', async () => {
  const r = makeRepo();
  try {
    const settings = { agyPath: r.fake, modelFix: 'gemini-4-neon-xhigh', fixBranch: 'hoc', fixDir: path.join(r.base, 'chatbot') };
    const bot = new F.FixBot({ root: r.main, userDir: r.user, getSettings: () => settings });
    // model Claude bị chặn
    settings.modelFix = 'claude-opus-5-5-high';
    await assert.rejects(() => bot.send({ message: 'x' }), /Không dùng model Claude/);
    settings.modelFix = 'gemini-4-neon-xhigh';
    await assert.rejects(() => bot.send({ message: '   ' }), /Nhắn điều bạn muốn sửa/);

    // Lượt 1: sửa hello.txt + thêm file mới, trong worktree riêng; thư mục dự án không đổi
    await bot.send({ message: 'Đổi lời chào THEM_FILE', context: { route: '#/x' } });
    await assert.rejects(() => bot.send({ message: 'gửi chồng' }), /đang bận/);
    await waitIdle(bot);
    let info = await bot.info();
    assert.strictEqual(fs.readFileSync(path.join(settings.fixDir, 'hello.txt'), 'utf8'), 'Xin chào\n');
    assert.strictEqual(fs.readFileSync(path.join(r.main, 'hello.txt'), 'utf8'), 'Hello\n');
    assert.strictEqual(info.turns.length, 1);
    assert.strictEqual(info.turns[0].response, 'Tui đã sửa (lượt đầu)');
    assert.deepStrictEqual(info.turns[0].files.map(f => f.status + f.path).sort(), ['Amoi.txt', 'Mhello.txt']);
    assert.ok(info.turns[0].log.some(l => l.text === 'Sửa hello.txt'));
    assert.strictEqual(info.conversationId, 'conv-1');
    assert.strictEqual(info.checks.ok, true);
    assert.deepStrictEqual(info.pending.map(f => f.path).sort(), ['hello.txt', 'moi.txt']);
    const d = C.parseUnifiedDiff(await bot.diff('all'));
    assert.deepStrictEqual(d.map(x => x.file + ':' + x.status).sort(), ['hello.txt:M', 'moi.txt:A']);

    // Hoàn tác lượt 1: file trở lại, file mới bị xóa
    await bot.undoLast();
    await waitIdle(bot);
    assert.strictEqual(fs.readFileSync(path.join(settings.fixDir, 'hello.txt'), 'utf8'), 'Hello\n');
    assert.ok(!fs.existsSync(path.join(settings.fixDir, 'moi.txt')));
    info = await bot.info();
    assert.strictEqual(info.pending.length, 0);
    assert.strictEqual(info.turns[0].undone, true);

    // Lượt 2 (cùng cuộc trò chuyện → prompt ngắn): làm hỏng app.js → kiểm tra báo lỗi → áp dụng bị chặn
    await bot.send({ message: 'PHA_APP' });
    await waitIdle(bot);
    info = await bot.info();
    assert.strictEqual(info.turns[1].response, 'Tui đã sửa (lượt sau)');
    assert.strictEqual(info.checks.ok, false);
    assert.ok(info.checks.items.find(x => x.id === 'test:tests/a.test.js' && !x.ok));
    await assert.rejects(() => bot.apply({}), /Kiểm tra còn lỗi/);
    // gửi lỗi kiểm tra cho chatbot → lượt 3 sửa lại (agy giả nhận "SUA_APP" trong tin nhắn? không: tự soạn tin nhắn từ lỗi)
    assert.ok(F.checksToMessage(info.checks.items).includes('app.js phải xuất ra số'));
    await bot.send({ message: 'SUA_APP' });
    await waitIdle(bot);
    info = await bot.info();
    assert.strictEqual(info.checks.ok, true);

    // Canh dữ liệu thật: server tự ghi trong lượt thì giữ; bị sửa ngoài thì khôi phục
    settings.agyPath = r.fake;
    const stateFile = path.join(r.user, 'state.json');
    await bot.send({ message: 'đổi chào' });
    bot.noteWrite('state.json', '{"xp":2}'); fs.writeFileSync(stateFile, '{"xp":2}');   // server ghi hợp lệ
    await waitIdle(bot);
    assert.strictEqual(fs.readFileSync(stateFile, 'utf8'), '{"xp":2}');
    info = await bot.info();
    assert.ok(!info.turns[info.turns.length - 1].guard);
    // bị sửa từ ngoài trong lúc chatbot chạy → khôi phục bản server ghi gần nhất, báo trong lượt
    await bot.send({ message: 'CHAM đổi chào' });
    fs.writeFileSync(stateFile, '{"bi_sua":true}');
    await waitIdle(bot);
    assert.strictEqual(fs.readFileSync(stateFile, 'utf8'), '{"xp":2}');
    info = await bot.info();
    assert.ok(info.turns[info.turns.length - 1].guard.includes('state.json'));

    // Áp dụng: commit vào nhánh hoc của thư mục dự án (đang checkout hoc → server chạy ở đó được cập nhật)
    const ap = await bot.apply({});
    assert.strictEqual(ap.ok, true); assert.strictEqual(ap.restart, true); assert.strictEqual(ap.branch, 'hoc');
    assert.strictEqual(fs.readFileSync(path.join(r.main, 'app.js'), 'utf8'), 'module.exports = 2;\n');
    assert.strictEqual(fs.readFileSync(path.join(r.main, 'hello.txt'), 'utf8'), 'Xin chào\n');
    assert.strictEqual(g(r.main, 'rev-parse', 'hoc'), ap.sha);
    assert.ok(g(r.main, 'log', '-1', '--format=%B').startsWith('Chatbot sửa app: PHA_APP'));
    info = await bot.info();
    assert.strictEqual(info.pending.length, 0);
    await assert.rejects(() => bot.apply({}), /Không có thay đổi/);

    // Lượt bị dừng vì định chạy lệnh: báo rõ, không có file đổi
    await bot.send({ message: 'CHAY_LENH' });
    await waitIdle(bot);
    info = await bot.info();
    const last = info.turns[info.turns.length - 1];
    assert.ok(last.error.includes('định chạy lệnh'));
    assert.deepStrictEqual(last.denied, ['Bash']);

    // Nhánh có commit mới trong lúc chatbot sửa: áp dụng vẫn đặt bản sửa lên trên (rebase)
    await bot.send({ message: 'THEM_FILE' });
    await waitIdle(bot);
    fs.writeFileSync(path.join(r.main, 'khac.txt'), 'commit khác\n');
    g(r.main, 'add', 'khac.txt'); g(r.main, 'commit', '-q', '-m', 'commit khác');
    const ap2 = await bot.apply({});
    assert.ok(fs.existsSync(path.join(r.main, 'moi.txt')) && fs.existsSync(path.join(r.main, 'khac.txt')));
    assert.strictEqual(g(r.main, 'rev-parse', 'hoc'), ap2.sha);
    assert.strictEqual(g(r.main, 'log', '-1', '--format=%s', 'hoc~1'), 'commit khác');

    // Bỏ hết thay đổi
    await bot.send({ message: 'THEM_FILE' });
    await waitIdle(bot);
    await bot.discardAll();
    info = await bot.info();
    assert.strictEqual(info.pending.length, 0);
    assert.strictEqual(info.conversationId, '');
  } finally {
    try { g(r.main, 'worktree', 'remove', '--force', path.join(r.base, 'chatbot')); } catch (e) { /* bỏ qua */ }
    fs.rmSync(r.base, { recursive: true, force: true });
  }
});

t('xung đột khi áp dụng: không mất phần sửa, có dấu xung đột để chatbot gộp; Bỏ hết có bản sao lấy lại được; Mới giữ lịch sử', async () => {
  const r = makeRepo();
  try {
    const settings = { agyPath: r.fake, modelFix: 'gemini-4-neon-xhigh', fixBranch: 'hoc', fixDir: path.join(r.base, 'chatbot') };
    const bot = new F.FixBot({ root: r.main, userDir: r.user, getSettings: () => settings });
    await bot.send({ message: 'SUA_APP' });              // chatbot: module.exports = 2
    await waitIdle(bot);
    // trong lúc đó nhánh có commit khác sửa đúng dòng đó
    fs.writeFileSync(path.join(r.main, 'app.js'), 'module.exports = 3;\n');
    g(r.main, 'commit', '-q', '-am', 'nhánh đổi app.js');
    await assert.rejects(() => bot.apply({}), e => e.code === 'conflict' && /Phần sửa vẫn giữ nguyên/.test(e.message));
    await waitIdle(bot);
    let info = await bot.info();
    assert.deepStrictEqual(info.conflict.files, ['app.js']);
    const txt = fs.readFileSync(path.join(settings.fixDir, 'app.js'), 'utf8');
    assert.ok(txt.includes('<<<<<<<') && txt.includes('module.exports = 2;') && txt.includes('module.exports = 3;'));
    assert.strictEqual(g(settings.fixDir, 'rev-parse', 'HEAD'), g(r.main, 'rev-parse', 'hoc'));   // đã đứng trên bản mới nhất
    assert.ok(g(settings.fixDir, 'for-each-ref', '--format=%(refname)', 'refs/fixbot/').includes('refs/fixbot/xung-dot-'));
    assert.strictEqual(info.checks.ok, false);                                                   // còn dấu xung đột thì kiểm tra lỗi
    // Nhờ chatbot gộp: gửi tin nhắn có danh sách file xung đột
    await bot.fixConflicts();
    await waitIdle(bot);
    info = await bot.info();
    assert.ok(info.turns[info.turns.length - 1].message.includes('app.js'));
    // Bỏ hết: có bản sao; lấy lại được
    await bot.discardAll();
    info = await bot.info();
    assert.strictEqual(info.pending.length, 0);
    assert.ok(info.lastDiscard && info.lastDiscard.files.includes('app.js'));
    await bot.restoreDiscard();
    await waitIdle(bot);
    info = await bot.info();
    assert.ok(info.pending.some(x => x.path === 'app.js'));
    assert.strictEqual(info.lastDiscard, null);
    // Mới: lịch sử vẫn còn, chỉ đánh dấu thuộc cuộc trò chuyện cũ
    const n = info.turns.length;
    bot.newConversation();
    info = await bot.info();
    assert.strictEqual(info.turns.length, n);
    assert.ok(info.turns.every(x => x.archived));
    assert.strictEqual(info.conversationId, '');
  } finally {
    try { g(r.main, 'worktree', 'remove', '--force', path.join(r.base, 'chatbot')); } catch (e) { /* bỏ qua */ }
    fs.rmSync(r.base, { recursive: true, force: true });
  }
});

(async () => {
  for (const x of tests) {
    try { await x.fn(); pass++; console.log('✓ ' + x.name); }
    catch (e) { fail++; console.log('✗ ' + x.name + '\n  ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n  ') : e)); }
  }
  console.log(pass + ' test chatbot sửa app đạt, ' + fail + ' test lỗi');
  if (fail) process.exitCode = 1;
})();
