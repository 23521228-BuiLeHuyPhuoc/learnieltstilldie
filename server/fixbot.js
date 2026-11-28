/* Chatbot sửa app: người dùng nhắn "câu này sai", "nút này lệch", "thêm X"… và agy (model mạnh, mặc định
   gemini-4-neon-xhigh) sửa code ngay trong một git worktree RIÊNG (mặc định <repo>-chatbot), không đụng thư mục server đang chạy.
   Mỗi lượt: chụp trạng thái trước/sau (git write-tree bằng index tạm) để xem diff và hoàn tác; Trạm học tự chạy kiểm tra;
   người dùng xem trước rồi bấm Áp dụng (commit vào nhánh học, cập nhật thư mục server, khởi động lại).
   agy chạy chế độ accept-edits: được đọc/sửa file, KHÔNG được chạy lệnh (lệnh bị chặn và lượt dừng ngay).
   Dữ liệu học thật (data/user) không có trong worktree; server còn canh state.json, vocab.json trong suốt lượt. */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');

const DEFAULT_MODEL = 'gemini-4-neon-xhigh';
const TURN_TIMEOUT_MS = 90 * 60 * 1000;   // model xhigh có thể làm rất lâu với yêu cầu lớn
const CHECK_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_TURNS_KEPT = 40;
const OUT_OF_CREDITS = /credits? balance is too low|RESOURCE_EXHAUSTED|\b429\b/i;
const GUARDED = ['state.json', 'vocab.json'];

// ---------------------------------------------------------------- Hàm thuần (có test)
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
const toSlash = p => String(p || '').split(path.sep).join('/');

const RULES = [
  'Before editing, read AGENTS.md (project rules). For content that is wrong or outdated (interview cards, Kotlin lessons/exercises, grammar topics, DSA problems, TOEIC images), also follow docs/sua-noi-dung-loi-thoi.md: keep every id unchanged and check official sources; if you are not sure a fact is right, leave it out instead of guessing.',
  'Hard rules:',
  '- You CANNOT run shell commands, tests or scripts here: any command is denied and your turn ends immediately with no answer. Only read, search and edit files. After your turn, Trạm học itself runs node --check, every file in tests/ and scripts/check-content.js (plus the Kotlin/DSA build checks when those files change) and shows the results to the user.',
  '- Edit only files inside this folder. Never touch data/user/ (the real study data is not in this folder; data/user/import/ here only holds read-only copies of import files for the tests), archive/, .git/ or node_modules/. Do not add npm packages or download anything; the app must keep working offline.',
  '- AI features call Gemini models through agy only. Never use or suggest claude-* models.',
  '- Xưởng Kotlin content: edit the sources data/kotlin/src/*.js, never the built files data/kotlin/lessons/*.json or data/kotlin/curriculum.json (Trạm học rebuilds them). Every exercise needs a solution that passes its tests and a starter that does not.',
  '- Pure logic goes in js/core.js and gets a test in tests/. AI prompts live in server/prompts.js; each task needs validate and tier.',
  '- UI text is Vietnamese. Keep the existing code style. Make the smallest change that does what the user asks.',
  '- If the request is unclear, very large, or would delete things, do not edit yet: ask one short question in Vietnamese instead.',
  '- Do not commit or touch git: the user reviews the diff and clicks "Áp dụng".',
  '- End with a short summary in Vietnamese: which files you changed and why, and what the user should open to check it.',
];

function contextBlock(ctx) {
  const c = ctx && typeof ctx === 'object' ? ctx : {};
  const parts = [];
  if (c.route) parts.push('- Route: ' + clip(c.route, 200));
  if (c.title) parts.push('- Page heading: ' + clip(c.title, 200));
  if (c.selection) parts.push('- Text the user selected: <<<' + clip(c.selection, 1500) + '>>>');
  if (c.visible) parts.push('- Visible text of the page (may be cut): <<<' + clip(c.visible, 3500) + '>>>');
  return parts.length ? 'The user is looking at this page of the app:\n' + parts.join('\n') : '';
}

// firstTurn: lượt đầu của cuộc trò chuyện thì gửi đủ luật; lượt sau chỉ nhắc ngắn (agy nhớ hội thoại qua --conversation).
function buildFixPrompt(o) {
  const opts = o || {};
  const msg = clip(String(opts.message || '').trim(), 6000);
  const lines = [];
  if (opts.firstTurn) {
    lines.push('You are the built-in "fix the app" assistant of Trạm học, a local study web app (plain Node server in server/, plain HTML/CSS/JS UI in index.html, js/ and css/). The current folder is a git worktree of the project: edit the files here directly.');
    lines.push('The user is a Vietnamese university student who studies with this app every day. Reply in Vietnamese, friendly, calling yourself "tui" and the user "bạn".');
    lines.push('');
    lines.push(...RULES);
  } else {
    lines.push('Same rules as before: no shell commands (they are denied and end your turn), never touch data/user/ or archive/, keep ids, reply in Vietnamese with a short summary of the files you changed.');
  }
  const ctx = contextBlock(opts.context);
  if (ctx) { lines.push(''); lines.push(ctx); }
  lines.push('');
  lines.push('The user\'s message:');
  lines.push('<<<' + msg + '>>>');
  return lines.join('\n');
}

// Đọc một dòng stream-json của agy → sự kiện gọn, hoặc null nếu không dùng được.
function parseStreamLine(line) {
  const s = String(line || '').trim();
  if (!s || s[0] !== '{') return null;
  let o;
  try { o = JSON.parse(s); } catch (e) { return null; }
  if (o.event === 'init') return { type: 'init', conversationId: (o.conversation_id || (o.init && o.init.conversation_id) || '') };
  if (o.event === 'result' && o.result) {
    const r = o.result;
    return { type: 'result', conversationId: r.conversation_id || '', status: r.status || '', response: typeof r.response === 'string' ? r.response : '', denied: Array.isArray(r.denied_actions) ? r.denied_actions.map(d => d && (d.display_name || d.action)).filter(Boolean) : [] };
  }
  if (o.event === 'step_update' && o.step_update) {
    const u = o.step_update;
    if (u.step_type !== 'tool') return { type: 'step', index: u.step_index, state: u.state, stepType: u.step_type };
    const info = u.tool_info || {};
    const err = info.error && (info.error.message || info.error.type);
    return { type: 'tool', index: u.step_index, state: u.state, tool: u.tool_name || info.name || '', params: info.parameters || {}, error: err ? String(err) : '' };
  }
  return null;
}

function relPath(p, root) {
  if (!p) return '';
  const s = String(p);
  if (!root || !path.isAbsolute(s)) return toSlash(s);
  const r = path.relative(root, s);
  return r && !r.startsWith('..') && !path.isAbsolute(r) ? toSlash(r) : toSlash(s);
}
function firstParam(params, re) {
  const k = Object.keys(params || {}).find(x => re.test(x) && typeof params[x] === 'string' && params[x]);
  return k ? params[k] : '';
}
const EDIT_TOOLS = /^(edit_file|replace_file_content|multi_replace_file_content|write_to_file|sed_file|notebook_edit|create_file|apply_patch)$/;
// Câu mô tả tiếng Việt cho một bước công cụ, để người dùng thấy chatbot đang làm gì.
function describeTool(ev, root) {
  if (!ev || ev.type !== 'tool') return '';
  const p = ev.params || {};
  const file = relPath(firstParam(p, /^(TargetFile|AbsolutePath|Path|File|FilePath|path|file)$/) || firstParam(p, /path|file/i), root);
  let text;
  if (/^(read_file|view_file|view_file_outline|view_code_item)$/.test(ev.tool)) text = 'Đọc ' + (file || 'file');
  else if (ev.tool === 'list_dir') text = 'Xem thư mục ' + (relPath(firstParam(p, /dir|path/i), root) || '.');
  else if (ev.tool === 'grep_search') text = 'Tìm "' + clip(firstParam(p, /query|pattern/i), 60) + '"' + (file ? ' trong ' + file : '');
  else if (ev.tool === 'find_by_name') text = 'Tìm file ' + clip(firstParam(p, /pattern|name/i), 60);
  else if (EDIT_TOOLS.test(ev.tool)) text = 'Sửa ' + (file || 'file');
  else if (ev.tool === 'run_command') text = 'Định chạy lệnh (bị chặn): ' + clip(firstParam(p, /command/i), 80);
  else if (ev.tool === 'update_steps' || ev.tool === 'manage_task') {
    const steps = Array.isArray(p.steps) ? p.steps : [];
    const cur = steps.find(x => x && x.status === 'in_progress') || steps[0];
    text = 'Kế hoạch: ' + (cur && cur.title ? clip(cur.title, 80) : 'cập nhật các bước');
  } else if (ev.tool === 'search_web' || ev.tool === 'read_url_content') text = 'Tra cứu ' + clip(firstParam(p, /query|url/i), 80);
  else text = 'Dùng công cụ ' + ev.tool;
  if (ev.state === 'ERROR' && ev.tool !== 'run_command') text += ' (lỗi: ' + clip(ev.error, 120) + ')';
  return text;
}

// "M\tpath" (git diff --name-status --no-renames) → [{ status, path }]
function parseNameStatus(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^([A-Z])\d*\t(.+)$/);
    return m ? { status: m[1], path: m[2] } : null;
  }).filter(Boolean);
}

// Kiểm tra cần chạy sau một lượt, theo các file đã đổi (tính trên toàn bộ thay đổi đang chờ áp dụng).
function checkPlan(files, testFiles) {
  const list = Array.isArray(files) ? files : [];
  const plan = [];
  list.filter(f => f.status !== 'D' && /\.(c?js|mjs)$/.test(f.path) && !/^(archive|vendor|node_modules)\//.test(f.path))
    .forEach(f => plan.push({ id: 'syntax:' + f.path, label: 'Cú pháp ' + f.path, args: ['--check', f.path] }));
  const kt = list.filter(f => /^data\/kotlin\/src\//.test(f.path));
  if (kt.length) {
    const part1 = [...new Set(kt.map(f => (f.path.match(/\/(c0[1-8])\.js$/) || [])[1]).filter(Boolean))].sort();
    plan.push(part1.length
      ? { id: 'kotlin', label: 'Dựng và chạy thật bài Kotlin ' + part1.join(', '), args: ['scripts/build-kotlin.js', '--only=' + part1.join(',')], kotlin: true }
      : { id: 'kotlin', label: 'Dựng lại nội dung Xưởng Kotlin (kiểm định dạng)', args: ['scripts/build-kotlin.js', '--no-run'], kotlin: true });
  }
  if (list.some(f => /^data\/dsa\//.test(f.path))) plan.push({ id: 'dsa', label: 'Kiểm bộ đề DSA', args: ['scripts/check-dsa.js'] });
  plan.push({ id: 'content', label: 'Kiểm nội dung (thẻ, lộ trình, ngữ pháp, ảnh, DSA)', args: ['scripts/check-content.js'] });
  (Array.isArray(testFiles) ? testFiles : []).forEach(t => plan.push({ id: 'test:' + t, label: 'Test ' + t, args: [t], test: true }));
  return plan;
}

// Kết quả một bước kiểm: đạt khi mã thoát 0 và (với file test) không có dòng ✗.
function summarizeCheck(step, code, out) {
  const text = String(out || '');
  const bad = text.split(/\r?\n/).filter(l => /✗/.test(l));
  const ok = code === 0 && !bad.length;
  const last = text.trim().split(/\r?\n/).filter(Boolean).pop() || '';
  return { id: step.id, label: step.label, ok, summary: ok ? clip(last, 160) : (bad.length ? bad.length + ' dòng ✗: ' + clip(bad[0], 160) : 'Lỗi (mã ' + code + '): ' + clip(last, 160)), out: clip(text.slice(-4000), 4000) };
}

// Tin nhắn gửi lại chatbot khi kiểm tra lỗi
function checksToMessage(items) {
  const bad = (items || []).filter(x => x && !x.ok);
  if (!bad.length) return '';
  return 'Trạm học chạy kiểm tra sau khi bạn sửa và có lỗi. Sửa giúp tui cho hết lỗi (đừng đổi phần không liên quan):\n\n' +
    bad.slice(0, 5).map(x => '### ' + x.label + '\n' + clip(String(x.out || x.summary).split(/\r?\n/).slice(-30).join('\n'), 1800)).join('\n\n');
}

// Canh dữ liệu thật: nội dung lúc bắt đầu lượt (snap) và lần cuối server tự ghi trong lượt (written).
// File khác cả hai → có thứ khác sửa vào → trả nội dung cần khôi phục.
function guardDecide(snap, written, current) {
  if (snap === null || snap === undefined) return null;       // lúc đầu không có file: không canh
  const expected = written !== undefined && written !== null ? written : snap;
  return current === expected ? null : expected;
}

function commitMessage(turns, model) {
  const live = (turns || []).filter(t => t && !t.undone && !t.discarded && !t.applied && t.files && t.files.length);
  const first = live[0] ? String(live[0].message || '').split(/\r?\n/)[0] : '';
  const head = 'Chatbot sửa app: ' + clip(first || 'sửa theo yêu cầu', 90);
  const body = live.map(t => '- ' + clip(String(t.message || '').replace(/\s+/g, ' '), 160) + ' (' + t.files.map(f => f.path).slice(0, 6).join(', ') + (t.files.length > 6 ? '…' : '') + ')').join('\n');
  return head + (body ? '\n\n' + body : '') + '\n\nSửa bằng agy (' + (model || DEFAULT_MODEL) + ') qua chatbot trong Trạm học; người dùng đã xem diff và bấm Áp dụng.';
}

// ---------------------------------------------------------------- Chạy thật
function run(cmd, args, opts) {
  const o = opts || {};
  return new Promise(resolve => {
    execFile(cmd, args, { cwd: o.cwd, env: o.env || process.env, windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: o.timeout || 120000 }, (e, stdout, stderr) => {
      resolve({ code: e ? (typeof e.code === 'number' ? e.code : 1) : 0, stdout: String(stdout || ''), stderr: String(stderr || ''), error: e });
    });
  });
}
async function git(args, cwd, env) { return run('git', ['-c', 'core.quotepath=false'].concat(args), { cwd, env }); }
async function gitOk(args, cwd, env) {
  const r = await git(args, cwd, env);
  if (r.code !== 0) { const e = new Error('git ' + args.join(' ') + ': ' + clip((r.stderr || r.stdout).trim(), 400)); e.git = r; throw e; }
  return r.stdout;
}
function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (process.platform === 'win32') execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true }, () => {});
  else { try { proc.kill('SIGTERM'); } catch (e) { /* đã thoát */ } }
}

class FixBot {
  constructor(o) {
    this.root = path.resolve(o.root);           // thư mục server đang chạy
    this.userDir = o.userDir;
    this.getSettings = o.getSettings;
    this.stateFile = path.join(o.userDir, 'fixbot.json');
    this.phase = 'idle';                         // idle | running | checking | applying
    this.proc = null;
    this.live = null;                            // { startedAt, log: [{ i, text, state }] }
    this.checks = null;                          // { state: running|done, items: [] }
    this.error = '';
    this.written = {};                           // nội dung server tự ghi vào file canh trong lượt đang chạy
    this.pending = null;                         // các file đang chờ áp dụng (tính lại sau mỗi lượt/kiểm tra/hoàn tác)
    this.seq = 0;
    this.st = this._load();
  }
  _load() {
    try {
      const j = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      return { conversationId: j.conversationId || '', turns: Array.isArray(j.turns) ? j.turns : [], applied: Array.isArray(j.applied) ? j.applied : [], discards: Array.isArray(j.discards) ? j.discards : [], conflict: j.conflict || null };
    } catch (e) { return { conversationId: '', turns: [], applied: [], discards: [], conflict: null }; }
  }
  _save() {
    this.st.turns = this.st.turns.slice(-MAX_TURNS_KEPT);
    this.st.applied = this.st.applied.slice(-20);
    this.st.discards = (this.st.discards || []).slice(-10);
    const tmp = this.stateFile + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.st, null, 1));
    fs.renameSync(tmp, this.stateFile);
  }
  // server.js gọi mỗi khi tự ghi state.json / vocab.json, để phân biệt với file bị sửa từ bên ngoài
  noteWrite(name, text) { if (this.phase === 'running' && GUARDED.includes(name)) this.written[name] = text; }

  model() { const m = String((this.getSettings() || {}).modelFix || DEFAULT_MODEL).trim(); return m || DEFAULT_MODEL; }
  async paths() {
    const s = this.getSettings() || {};
    const common = (await gitOk(['rev-parse', '--path-format=absolute', '--git-common-dir'], this.root)).trim();
    const main = path.resolve(path.dirname(common));
    const fixDir = path.resolve(String(s.fixDir || '').trim() || path.join(path.dirname(main), path.basename(main) + '-chatbot'));
    const branch = String(s.fixBranch || '').trim() || 'tram-hoc-mvp';
    return { main, fixDir, branch };
  }
  async ensureWorktree() {
    const p = await this.paths();
    if (path.resolve(p.fixDir) === path.resolve(p.main) || path.resolve(p.fixDir) === this.root) throw new Error('Thư mục chatbot phải khác thư mục dự án và thư mục server.');
    await gitOk(['rev-parse', '--verify', 'refs/heads/' + p.branch], p.main);
    if (!fs.existsSync(p.fixDir)) await gitOk(['worktree', 'add', '--detach', p.fixDir, p.branch], p.main);
    else if (!fs.existsSync(path.join(p.fixDir, '.git'))) throw new Error('Thư mục ' + p.fixDir + ' đã có nhưng không phải worktree git. Đổi "Thư mục chatbot" trong Cài đặt.');
    const dirty = (await gitOk(['status', '--porcelain'], p.fixDir)).trim() !== '';
    if (!dirty) await gitOk(['checkout', '-q', '--detach', p.branch], p.fixDir);   // chưa có gì đang chờ: lấy bản mới nhất của nhánh
    return Object.assign({ dirty }, p);
  }
  // Vài test đọc file nhập liệu trong data/user/import (bị .gitignore nên worktree không có): chép bản sao các file đó.
  // Chỉ chép file nhập liệu, KHÔNG chép state.json/vocab.json. data/user bị .gitignore nên không vào diff hay commit.
  syncTestInputs(fixDir) {
    const src = path.join(this.userDir, 'import');
    const dst = path.join(fixDir, 'data', 'user', 'import');
    let names = [];
    try { names = fs.readdirSync(src).filter(n => /\.(csv|json)$/i.test(n) && fs.statSync(path.join(src, n)).isFile()); } catch (e) { return 0; }
    fs.mkdirSync(dst, { recursive: true });
    let n = 0;
    for (const name of names) {
      const a = path.join(src, name), b = path.join(dst, name);
      let same = false;
      try { const sa = fs.statSync(a), sb = fs.statSync(b); same = sa.size === sb.size && sa.mtimeMs <= sb.mtimeMs; } catch (e) { same = false; }
      if (!same) { fs.copyFileSync(a, b); n++; }
    }
    return n;
  }
  // Ảnh chụp toàn bộ cây thư mục (kể cả file mới, trừ file bị .gitignore) mà không đụng index thật.
  async snapshotTree(dir) {
    const idx = path.resolve(dir, (await gitOk(['rev-parse', '--git-path', 'index'], dir)).trim());
    const tmp = path.join(os.tmpdir(), 'tram-fixbot-' + process.pid + '-' + Date.now() + '-' + (this.seq++) + '.idx');
    try { fs.copyFileSync(idx, tmp); } catch (e) { /* chưa có index: tạo mới */ }
    const env = Object.assign({}, process.env, { GIT_INDEX_FILE: tmp });
    try {
      await gitOk(['add', '-A'], dir, env);
      return (await gitOk(['write-tree'], dir, env)).trim();
    } finally { try { fs.unlinkSync(tmp); } catch (e) { /* bỏ qua */ } }
  }
  async changedFiles(dir, a, b) { return parseNameStatus(await gitOk(['diff', '--name-status', '--no-renames', a, b], dir)); }

  status() {
    return {
      phase: this.phase, model: this.model(), error: this.error,
      conversationId: this.st.conversationId,
      turns: this.st.turns.map(t => ({ id: t.id, t: t.t, message: t.message, route: t.route, response: t.response, files: t.files, denied: t.denied, error: t.error, sec: t.sec, undone: !!t.undone, discarded: !!t.discarded, applied: t.applied || '', guard: t.guard || '', archived: !!t.archived, restored: t.restored || '', log: t.log || [] })),
      live: this.live, checks: this.checks, applied: this.st.applied.slice(-5),
      conflict: this.st.conflict || null,
      lastDiscard: (this.st.discards || []).filter(d => !d.restored).slice(-1)[0] || null,
    };
  }
  async refreshPending() {
    const p = await this.paths();
    if (!fs.existsSync(path.join(p.fixDir, '.git'))) { this.pending = []; return { p, tree: '', files: [] }; }
    const tree = await this.snapshotTree(p.fixDir);
    this.pending = await this.changedFiles(p.fixDir, 'HEAD', tree);
    return { p, tree, files: this.pending };
  }
  async info() {
    const out = this.status();
    try {
      const p = await this.paths();
      out.fixDir = p.fixDir; out.branch = p.branch; out.main = p.main; out.root = this.root;
      if (this.pending === null && this.phase === 'idle') await this.refreshPending();
    } catch (e) { out.setupError = e.message; }
    out.pending = this.pending || [];
    return out;
  }

  async send(input) {
    if (this.phase !== 'idle') throw Object.assign(new Error('Chatbot đang bận, chờ lượt trước xong đã.'), { status: 409 });
    const message = String((input && input.message) || '').trim();
    if (!message) throw Object.assign(new Error('Nhắn điều bạn muốn sửa nhé.'), { status: 400 });
    const s = this.getSettings() || {};
    const model = this.model();
    if (/^claude-/i.test(model)) throw Object.assign(new Error('Không dùng model Claude qua agy. Chọn model Gemini cho chatbot trong Cài đặt.'), { status: 400 });
    const exe = s.agyPath;
    if (!exe || !fs.existsSync(exe)) throw Object.assign(new Error('Không tìm thấy agy.exe ở "' + exe + '". Sửa đường dẫn trong Cài đặt.'), { status: 400 });
    this.phase = 'running'; this.error = ''; this.checks = null;
    this.live = { startedAt: Date.now(), message, log: [{ i: -1, text: 'Chuẩn bị thư mục làm việc…', state: 'ACTIVE' }] };
    let w;
    try {
      w = await this.ensureWorktree();
      this.live.log[0] = { i: -1, text: 'Thư mục làm việc: ' + toSlash(w.fixDir) + (w.dirty ? ' (còn thay đổi chưa áp dụng từ lượt trước)' : ''), state: 'DONE' };
    } catch (e) { this.phase = 'idle'; this.live = null; this.error = e.message; throw Object.assign(e, { status: 500 }); }
    // Chụp dữ liệu thật trước khi agy chạy (server tự ghi trong lượt thì noteWrite ghi lại)
    const snap = {};
    GUARDED.forEach(n => { try { snap[n] = fs.readFileSync(path.join(this.userDir, n), 'utf8'); } catch (e) { snap[n] = null; } });
    this.written = {};
    // agy chạy lâu (vài phút): trả lời trình duyệt ngay, giao diện hỏi tiến trình qua status()
    this._turn(w, exe, model, message, (input && input.context) || {}, snap).catch(e => {
      this.error = e.message; this.phase = 'idle'; this.live = null; this.proc = null;
    });
    return { ok: true };
  }

  async _turn(w, exe, model, message, ctx, snap) {
    const before = await this.snapshotTree(w.fixDir);
    const prompt = buildFixPrompt({ message, context: ctx, firstTurn: !this.st.conversationId });
    const args = ['-p', prompt, '--model', model, '--mode', 'accept-edits', '--output-format', 'stream-json', '--print-timeout', Math.round(TURN_TIMEOUT_MS / 1000) + 's'];
    if (this.st.conversationId) args.push('--conversation', this.st.conversationId);
    const turn = { id: Date.now().toString(36), t: new Date().toISOString(), message, route: clip(ctx.route || '', 200), model, before, after: '', files: [], response: '', denied: [], error: '', sec: 0, log: [] };
    let cmd = exe, argv = args;
    if (/\.(c?js|mjs)$/i.test(exe)) { cmd = process.execPath; argv = [exe].concat(args); }   // agy giả khi test
    const t0 = Date.now();
    let out = '', errOut = '', buf = '', result = null;
    const onEvent = ev => {
      if (!ev) return;
      if ((ev.type === 'init' || ev.type === 'result') && ev.conversationId) this.st.conversationId = ev.conversationId;
      if (ev.type === 'result') result = ev;
      if (ev.type === 'tool') {
        const text = describeTool(ev, w.fixDir);
        const row = this.live.log.find(x => x.i === ev.index);
        if (row) { row.text = text; row.state = ev.state; } else this.live.log.push({ i: ev.index, text, state: ev.state });
        if (this.live.log.length > 300) this.live.log.splice(1, this.live.log.length - 300);
      }
    };
    await new Promise(resolve => {
      let child;
      try { child = spawn(cmd, argv, { cwd: w.fixDir, windowsHide: true }); }
      catch (e) { turn.error = 'Không chạy được agy: ' + e.message; return resolve(); }
      this.proc = child;
      const timer = setTimeout(() => { turn.error = 'Quá ' + Math.round(TURN_TIMEOUT_MS / 60000) + ' phút nên đã dừng.'; killTree(child); }, TURN_TIMEOUT_MS);
      child.stdout.on('data', d => {
        out += d; buf += d;
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) { onEvent(parseStreamLine(buf.slice(0, nl))); buf = buf.slice(nl + 1); }
      });
      child.stderr.on('data', d => { errOut += d; });
      child.on('error', e => { turn.error = 'Không chạy được agy: ' + e.message; });
      child.on('close', () => { clearTimeout(timer); onEvent(parseStreamLine(buf)); this.proc = null; resolve(); });
    });
    turn.sec = Math.round((Date.now() - t0) / 1000);
    if (result) { turn.response = result.response.trim(); turn.denied = result.denied; }
    if (this.stopped) { turn.error = turn.error || 'Bạn đã bấm Dừng.'; this.stopped = false; }
    if (!turn.response && !turn.error) {
      const all = out + '\n' + errOut;
      if (OUT_OF_CREDITS.test(all)) turn.error = 'Tài khoản Antigravity này hết lượt. Đổi tài khoản trong Antigravity rồi gửi lại.';
      else if (turn.denied.length) turn.error = 'Chatbot định chạy lệnh nên lượt bị dừng giữa chừng (chatbot không được chạy lệnh). Phần đã sửa vẫn giữ; nhắn tiếp để nó làm nốt.';
      else turn.error = clip((errOut || 'agy không trả lời').trim(), 400);
    }
    // Canh dữ liệu thật
    const restored = [];
    GUARDED.forEach(n => {
      let cur = null;
      try { cur = fs.readFileSync(path.join(this.userDir, n), 'utf8'); } catch (e) { cur = null; }
      const back = guardDecide(snap[n], this.written[n], cur);
      if (back !== null) { fs.writeFileSync(path.join(this.userDir, n), back); restored.push(n); }
    });
    if (restored.length) turn.guard = 'Có thứ khác ngoài Trạm học đã sửa ' + restored.join(', ') + ' trong lượt này; đã khôi phục bản đúng.';
    this.written = {};
    try {
      turn.after = await this.snapshotTree(w.fixDir);
      turn.files = await this.changedFiles(w.fixDir, before, turn.after);
    } catch (e) { turn.error = turn.error || e.message; }
    turn.log = this.live.log.filter(x => x.i >= 0).map(x => ({ text: x.text, state: x.state })).slice(-80);
    this.st.turns.push(turn);
    this._save();
    this.live = null;
    await this._checks().catch(e => { this.phase = 'idle'; this.error = 'Không chạy được kiểm tra: ' + e.message; });
  }

  stop() {
    if (this.phase !== 'running' || !this.proc) return false;
    this.stopped = true;
    killTree(this.proc);
    return true;
  }

  async runChecks() {
    if (this.phase !== 'idle') return;
    return this._checks();
  }
  // Đặt phase 'checking' ngay (trước mọi await) để không có lúc "rảnh" giả giữa lượt và kiểm tra
  async _checks() {
    this.phase = 'checking';
    let p, pending;
    try { ({ p, files: pending } = await this.refreshPending()); }
    catch (e) { this.phase = 'idle'; throw e; }
    if (!pending.length) { this.checks = null; this.phase = 'idle'; return; }
    try { this.syncTestInputs(p.fixDir); } catch (e) { /* thiếu file nhập liệu thì test liên quan tự báo lỗi */ }
    const tests = fs.readdirSync(path.join(p.fixDir, 'tests')).filter(f => /\.js$/.test(f)).sort().map(f => 'tests/' + f);
    const plan = checkPlan(pending, tests);
    const items = plan.map(x => ({ id: x.id, label: x.label, state: 'pending' }));
    this.checks = { state: 'running', tree: '', items };
    for (let i = 0; i < plan.length; i++) {
      items[i].state = 'running';
      const r = await run(process.execPath, plan[i].args, { cwd: p.fixDir, timeout: CHECK_TIMEOUT_MS });
      Object.assign(items[i], summarizeCheck(plan[i], r.code, r.stdout + (r.stderr ? '\n' + r.stderr : '')), { state: 'done' });
    }
    // Bước dựng Kotlin có thể ghi lại file JSON: chụp trạng thái SAU khi kiểm để "Áp dụng" biết đúng bản đã kiểm
    try {
      const after = await this.refreshPending();
      this.checks.tree = after.tree;
    } finally {
      this.checks.state = 'done';
      this.checks.ok = items.every(x => x.ok);
      this.phase = 'idle';
    }
  }

  async diff(scope) {
    const p = await this.paths();
    let a, b;
    if (scope && scope !== 'all') {
      // một lượt: 'last' là lượt gần nhất còn hiệu lực, hoặc id của lượt
      const t = scope === 'last' ? [...this.st.turns].reverse().find(x => x.after && !x.undone && !x.discarded && !x.applied) : this.st.turns.find(x => x.id === scope);
      if (!t || !t.before || !t.after) return '';
      a = t.before; b = t.after;
    } else { a = 'HEAD'; b = await this.snapshotTree(p.fixDir); }
    const text = await gitOk(['diff', '--no-renames', '--no-color', '-U3', a, b], p.fixDir);
    return text.length > 600000 ? text.slice(0, 600000) + '\n… (diff quá dài, đã cắt)' : text;
  }

  async undoLast() {
    if (this.phase !== 'idle') throw Object.assign(new Error('Chatbot đang bận.'), { status: 409 });
    const t = [...this.st.turns].reverse().find(x => !x.undone && !x.discarded && !x.applied);
    if (!t || !t.files || !t.files.length) throw Object.assign(new Error('Lượt gần nhất không sửa file nào.'), { status: 400 });
    const p = await this.paths();
    const cur = await this.snapshotTree(p.fixDir);
    if (cur !== t.after) throw Object.assign(new Error('Thư mục làm việc đã đổi sau lượt đó, không hoàn tác tự động được. Dùng "Bỏ hết thay đổi".'), { status: 409 });
    for (const f of t.files) {
      if (f.status === 'A') { try { fs.unlinkSync(path.join(p.fixDir, f.path)); } catch (e) { /* đã mất */ } }
      else await gitOk(['restore', '--source=' + t.before, '--worktree', '--', f.path], p.fixDir);
    }
    t.undone = true;
    this._save();
    this.pending = null;
    this.runChecks().catch(e => { this.phase = 'idle'; this.error = e.message; });
    return { ok: true, files: t.files.length };
  }

  async discardAll() {
    if (this.phase !== 'idle') throw Object.assign(new Error('Chatbot đang bận.'), { status: 409 });
    const p = await this.paths();
    if (fs.existsSync(path.join(p.fixDir, '.git'))) {
      // Cất bản sao mọi thay đổi đang chờ (commit riêng + ref refs/fixbot/...) để lấy lại được
      const cur = await this.snapshotTree(p.fixDir);
      const files = await this.changedFiles(p.fixDir, 'HEAD', cur);
      if (files.length) {
        const head = (await gitOk(['rev-parse', 'HEAD'], p.fixDir)).trim();
        const sha = (await gitOk(['commit-tree', cur, '-p', head, '-m', 'Chatbot: bản sao trước khi Bỏ hết'], p.fixDir)).trim();
        const ref = 'refs/fixbot/bo-het-' + Date.now();
        await gitOk(['update-ref', ref, sha], p.fixDir);
        this.st.discards = (this.st.discards || []).concat([{ t: new Date().toISOString(), sha, ref, files: files.map(x => x.path), conversationId: this.st.conversationId || '' }]);
      }
      await git(['cherry-pick', '--quit'], p.fixDir);
      await gitOk(['reset', '-q', '--hard'], p.fixDir);
      await gitOk(['clean', '-fdq'], p.fixDir);
      await gitOk(['checkout', '-q', '--detach', p.branch], p.fixDir);
    }
    this.st.conflict = null;
    this.st.turns.forEach(t => { if (!t.applied && !t.undone) t.discarded = true; });
    this.st.conversationId = '';
    this.checks = null;
    this.pending = [];
    this._save();
    return { ok: true };
  }

  // Lấy lại thay đổi của lần "Bỏ hết" gần nhất (đặt lên bản hiện tại; chỗ đụng nhau để lại dấu xung đột cho chatbot gộp)
  async restoreDiscard() {
    if (this.phase !== 'idle') throw Object.assign(new Error('Chatbot đang bận.'), { status: 409 });
    const d = (this.st.discards || []).filter(x => !x.restored).slice(-1)[0];
    if (!d) throw Object.assign(new Error('Không có lần Bỏ hết nào để lấy lại.'), { status: 400 });
    const w = await this.ensureWorktree();
    const r = await git(['cherry-pick', '--no-commit', d.sha], w.fixDir);
    await git(['cherry-pick', '--quit'], w.fixDir);
    const conflicts = await this.conflictFiles(w.fixDir);
    d.restored = new Date().toISOString();
    if (d.conversationId && !this.st.conversationId) this.st.conversationId = d.conversationId;
    this.st.conflict = conflicts.length ? { t: d.restored, files: conflicts, why: 'restore' } : null;
    this._save();
    this.pending = null;
    this.runChecks().catch(e => { this.phase = 'idle'; this.error = e.message; });
    return { ok: true, files: d.files.length, conflicts, clean: r.code === 0 };
  }
  // File còn dấu xung đột (<<<<<<< / >>>>>>>) trong thư mục chatbot
  async conflictFiles(dir) {
    const out = (await git(['diff', '--name-only', '--diff-filter=U'], dir)).stdout.split(/\r?\n/).filter(Boolean);
    const extra = (await git(['grep', '-l', '-E', '^(<<<<<<<|>>>>>>>) ', '--', '.'], dir)).stdout.split(/\r?\n/).filter(Boolean);
    return [...new Set(out.concat(extra))].filter(x => !/^archive\//.test(x));
  }
  // Nhờ chatbot gộp chỗ xung đột (cùng cuộc trò chuyện)
  async fixConflicts() {
    const c = this.st.conflict;
    if (!c || !c.files || !c.files.length) throw Object.assign(new Error('Không có xung đột nào cần gộp.'), { status: 400 });
    return this.send({ message: 'Trạm học vừa đặt phần bạn sửa lên bản mới nhất của nhánh (trong lúc bạn sửa, nhánh đã có thay đổi khác). Các file sau còn dấu xung đột <<<<<<< ======= >>>>>>>: ' + c.files.join(', ') + '. Hãy gộp từng chỗ: GIỮ CẢ phần mới của nhánh LẪN phần bạn đã sửa, xóa hết dấu xung đột, không bỏ tính năng nào. Xong thì tóm tắt đã gộp những gì.', context: {} });
  }

  // Gửi lỗi kiểm tra cho chatbot sửa tiếp (cùng cuộc trò chuyện)
  async fixChecks() {
    const msg = checksToMessage(this.checks && this.checks.items);
    if (!msg) throw Object.assign(new Error('Không có lỗi kiểm tra nào để gửi.'), { status: 400 });
    return this.send({ message: msg, context: {} });
  }

  newConversation() {
    if (this.phase === 'running') throw Object.assign(new Error('Chatbot đang chạy.'), { status: 409 });
    // Chỉ bắt đầu hội thoại mới với agy; lịch sử chat vẫn giữ (đánh dấu thuộc cuộc trò chuyện cũ)
    this.st.conversationId = '';
    this.st.turns.forEach(t => { t.archived = true; });
    this._save();
    return { ok: true };
  }

  // Áp dụng: commit trong worktree chatbot → đưa vào nhánh học → cập nhật thư mục server. Trả restart: true nếu server cần khởi động lại.
  async apply(opts) {
    if (this.phase !== 'idle') throw Object.assign(new Error('Chatbot đang bận, chờ xong đã.'), { status: 409 });
    const force = !!(opts && opts.force);
    const p = await this.paths();
    const cur = await this.snapshotTree(p.fixDir);
    const files = await this.changedFiles(p.fixDir, 'HEAD', cur);
    if (!files.length) throw Object.assign(new Error('Không có thay đổi nào để áp dụng.'), { status: 400 });
    if (!force && (!this.checks || this.checks.state !== 'done' || this.checks.tree !== cur)) throw Object.assign(new Error('Chưa kiểm tra xong bản hiện tại. Chờ kiểm tra chạy xong rồi bấm lại.'), { status: 409, code: 'checks_pending' });
    if (!force && !this.checks.ok) throw Object.assign(new Error('Kiểm tra còn lỗi. Nhờ chatbot sửa tiếp, hoặc bấm "Vẫn áp dụng".'), { status: 409, code: 'checks_failed' });
    this.phase = 'applying';
    try {
      const mainHead = (await git(['symbolic-ref', '-q', '--short', 'HEAD'], p.main)).stdout.trim();
      if (mainHead === p.branch) {
        const dirty = (await gitOk(['status', '--porcelain'], p.main)).split(/\r?\n/).filter(Boolean).map(l => l.slice(3).replace(/^"|"$/g, ''));
        const clash = files.map(f => f.path).filter(x => dirty.includes(x));
        if (clash.length) throw Object.assign(new Error('Thư mục dự án ' + p.main + ' đang có thay đổi chưa commit ở: ' + clash.slice(0, 5).join(', ') + '. Commit hoặc bỏ các thay đổi đó rồi áp dụng lại.'), { status: 409 });
      }
      await gitOk(['add', '-A'], p.fixDir);
      await gitOk(['commit', '-q', '-m', commitMessage(this.st.turns, this.model())], p.fixDir);
      let sha = (await gitOk(['rev-parse', 'HEAD'], p.fixDir)).trim();
      const tip = (await gitOk(['rev-parse', 'refs/heads/' + p.branch], p.main)).trim();
      const parent = (await gitOk(['rev-parse', 'HEAD^'], p.fixDir)).trim();
      if (parent !== tip) {
        // Nhánh đã có commit mới trong lúc chatbot sửa: đặt commit của chatbot lên trên
        const rb = await git(['rebase', '-q', tip], p.fixDir);
        if (rb.code !== 0) {
          await git(['rebase', '--abort'], p.fixDir);
          // Cất commit (ref riêng) rồi đặt phần sửa lên bản mới nhất; chỗ đụng nhau để lại dấu xung đột trong file
          await gitOk(['update-ref', 'refs/fixbot/xung-dot-' + Date.now(), sha], p.fixDir);
          await gitOk(['reset', '-q', '--hard', tip], p.fixDir);
          await git(['cherry-pick', '--no-commit', sha], p.fixDir);
          await git(['cherry-pick', '--quit'], p.fixDir);
          const conflicts = await this.conflictFiles(p.fixDir);
          this.st.conflict = { t: new Date().toISOString(), files: conflicts, why: 'apply' };
          this._save();
          this.pending = null;
          this._checksAfter = true;   // chạy kiểm tra sau khi thoát khỏi trạng thái 'applying' (xem finally)
          throw Object.assign(new Error('Trong lúc chatbot sửa, nhánh ' + p.branch + ' đã có thay đổi khác đụng cùng chỗ. Phần sửa vẫn giữ nguyên: Trạm học đã đặt nó lên bản mới nhất, còn xung đột ở ' + conflicts.length + ' file (' + conflicts.slice(0, 4).join(', ') + '). Bấm "Nhờ chatbot gộp xung đột".'), { status: 409, code: 'conflict' });
        }
        sha = (await gitOk(['rev-parse', 'HEAD'], p.fixDir)).trim();
      }
      if (mainHead === p.branch) await gitOk(['merge', '-q', '--ff-only', sha], p.main);
      else await gitOk(['update-ref', 'refs/heads/' + p.branch, sha, tip], p.main);
      // Thư mục server: nếu là worktree riêng (như E:\ai-thucchien-hoc) thì chuyển sang bản mới
      let serverUpdated = false, note = '';
      if (this.root === p.main) {
        serverUpdated = mainHead === p.branch;
        if (!serverUpdated) note = 'Server đang chạy từ ' + p.main + ' nhưng thư mục đó không ở nhánh ' + p.branch + ', nên server chưa đổi.';
      } else {
        const rootHead = (await git(['symbolic-ref', '-q', '--short', 'HEAD'], this.root)).stdout.trim();
        const rootDirty = (await gitOk(['status', '--porcelain', '-uno'], this.root)).trim();
        if (rootHead && rootHead !== p.branch) note = 'Thư mục server ' + this.root + ' đang ở nhánh ' + rootHead + ', không tự chuyển.';
        else if (rootDirty) note = 'Thư mục server ' + this.root + ' có thay đổi chưa commit, không tự chuyển.';
        else { await gitOk(['checkout', '-q', '--detach', sha], this.root); serverUpdated = true; }
      }
      await gitOk(['checkout', '-q', '--detach', p.branch], p.fixDir);
      this.st.turns.forEach(t => { if (!t.undone && !t.discarded && !t.applied) t.applied = sha; });
      this.st.applied.push({ t: new Date().toISOString(), sha, files: files.map(f => f.path), forced: force });
      this.st.conflict = null;
      this.checks = null;
      this.pending = [];
      this._save();
      return { ok: true, sha, files: files.length, branch: p.branch, restart: serverUpdated, note };
    } finally {
      this.phase = 'idle';
      if (this._checksAfter) { this._checksAfter = false; this.runChecks().catch(e => { this.phase = 'idle'; this.error = e.message; }); }
    }
  }
}

module.exports = { FixBot, DEFAULT_MODEL, buildFixPrompt, parseStreamLine, describeTool, parseNameStatus, checkPlan, summarizeCheck, checksToMessage, guardDecide, commitMessage, contextBlock };
