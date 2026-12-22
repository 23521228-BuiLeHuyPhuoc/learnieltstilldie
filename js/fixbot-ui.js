/* Chatbot sửa app (giao diện). Nút "Sửa app" nổi ở mọi trang mở khung chat: người dùng nhắn điều muốn sửa, server gọi agy
   sửa code trong worktree riêng (server/fixbot.js). Khung hiện từng bước chatbot làm, câu trả lời, file đã đổi kèm diff,
   kết quả kiểm tra; người dùng xem trước rồi bấm Áp dụng (commit + khởi động lại server), hoặc Hoàn tác / Bỏ hết. */
(function () {
  'use strict';
  // Mở từ điện thoại (cổng học trên điện thoại): không có chatbot sửa code, server cũng chặn /api/fixbot ở cổng đó.
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) return;
  const C = window.Core;
  const I = window.icon || (() => '');
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Link markdown: link tới file trên máy → tên file dạng code; link web → chữ kèm địa chỉ (bộ markdown gọn không vẽ link)
  const unlink = s => String(s || '')
    .replace(/\[([^\]\n]+)\]\(file:[^)\s]*\)/g, (m, t) => /^`.*`$/.test(t) ? t : '`' + t + '`')
    .replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');
  const md = s => (C && C.renderSimpleMarkdown) ? C.renderSimpleMarkdown(unlink(s)) : esc(s).replace(/\n/g, '<br>');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function api(p, method, body) {
    const r = await fetch('/api' + p, { method: method || 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    let j = {};
    try { j = await r.json(); } catch (e) { /* không có JSON */ }
    if (!r.ok) throw Object.assign(new Error(j.error || 'Lỗi ' + r.status), { code: j.code, status: r.status });
    return j;
  }
  const STATUS_VI = { A: 'Thêm', M: 'Sửa', D: 'Xóa' };

  let open = false, info = null, loadErr = '', pollTimer = null, includePage = true, selection = '', busyAction = '';
  let diffView = null;          // { title, files, loading, error }
  let restarting = false, restartErr = '', unseen = false, lastTurnCount = -1;
  const openOut = new Set();    // id bước kiểm đang mở chi tiết
  const openLog = new Set();    // id lượt đang mở danh sách bước

  // ---------------- Khung
  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'fb-fab';
  fab.title = 'Chatbot sửa app: nhắn điều muốn sửa, chatbot sửa code, bạn xem trước rồi áp dụng';
  fab.innerHTML = I('wrench') + '<span>Sửa app</span><i class="fb-dot" hidden></i>';
  const panel = document.createElement('aside');
  panel.className = 'fb-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Chatbot sửa app');
  panel.innerHTML = `
    <div class="fb-head">
      <div class="fb-title">${I('bot')}<div><b>Chatbot sửa app</b><small class="fb-model"></small></div></div>
      <button type="button" class="btn sm ghost" data-fb="new" title="Bắt đầu cuộc trò chuyện mới (không đụng thay đổi đang chờ)">${I('plus')}Mới</button>
      <button type="button" class="btn sm ghost fb-close" data-fb="close" title="Đóng (Esc)">${I('x')}</button>
    </div>
    <div class="fb-body"></div>
    <div class="fb-pending"></div>
    <form class="fb-compose">
      <div class="fb-ctx"></div>
      <textarea class="input" rows="3" placeholder="Nhắn điều bạn muốn sửa, ví dụ: &quot;Câu hỏi nhanh thứ 2 của bài này đáp án sai&quot;, &quot;nút Chấm bị che trên điện thoại&quot;, &quot;thêm bài tập về Map&quot;… (Ctrl+Enter để gửi)"></textarea>
      <div class="fb-compose-row">
        <label class="fb-inc"><input type="checkbox" class="check" checked> Kèm nội dung trang đang xem</label>
        <span class="spacer"></span>
        <button type="submit" class="btn primary sm">${I('send')}Gửi</button>
      </div>
    </form>`;
  document.body.append(fab, panel);
  const $p = sel => panel.querySelector(sel);
  const body = $p('.fb-body'), pendingBox = $p('.fb-pending'), form = $p('.fb-compose'), ta = $p('textarea'), incCb = $p('.fb-inc input'), ctxBox = $p('.fb-ctx');

  function pageContext() {
    const view = document.getElementById('view');
    const h = view && view.querySelector('h1, h2, .game-head b');
    return C.fixbotContext({ route: location.hash || '#/', title: h ? h.innerText : document.title, selection, visible: view ? view.innerText : '', includePage });
  }
  function renderCtx() {
    ctxBox.innerHTML = selection
      ? `<div class="fb-sel">${I('text-cursor')}<span>Đoạn bạn bôi đen: “${esc(selection.length > 140 ? selection.slice(0, 140) + '…' : selection)}”</span><button type="button" class="btn sm ghost" data-fb="drop-sel" title="Không gửi đoạn này">${I('x')}</button></div>`
      : '';
  }

  // ---------------- Vẽ
  const busy = () => info && (info.phase === 'running' || info.phase === 'checking' || info.phase === 'applying');
  function elapsed(ms) { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây'; }
  function fileList(files) {
    return `<ul class="fb-files">${files.map(f => `<li><span class="badge ${f.status === 'A' ? 'ok' : f.status === 'D' ? 'bad' : 'soft'}">${STATUS_VI[f.status] || f.status}</span><code>${esc(f.path)}</code></li>`).join('')}</ul>`;
  }
  function logList(log, live) {
    return `<ol class="fb-log">${log.map(l => `<li class="${l.state === 'ERROR' ? 'err' : l.state === 'ACTIVE' ? 'run' : ''}">${l.state === 'ACTIVE' && live ? '<span class="spinner sm"></span>' : l.state === 'ERROR' ? I('circle-x') : I('check')}<span>${esc(l.text)}</span></li>`).join('')}</ol>`;
  }
  function turnHtml(t) {
    const live = !t.undone && !t.discarded && !t.applied;
    const tag = t.applied ? `<span class="badge ok">Đã áp dụng</span>` : t.undone ? `<span class="badge soft">Đã hoàn tác</span>` : t.discarded ? `<span class="badge soft">Đã bỏ</span>` : '';
    const logOpen = openLog.has(t.id);
    return `<div class="fb-turn ${live ? '' : 'dim'}">
      <div class="fb-msg me"><div class="fb-bubble">${esc(t.message)}</div>${t.route ? `<div class="fb-route">${esc(t.route)}</div>` : ''}</div>
      <div class="fb-msg bot">
        ${t.response ? `<div class="fb-answer iv-md">${md(t.response)}</div>` : ''}
        ${t.error ? `<div class="fb-err">${I('circle-alert')}<span>${esc(t.error)}</span></div>` : ''}
        ${t.guard ? `<div class="fb-err">${I('shield')}<span>${esc(t.guard)}</span></div>` : ''}
        ${t.files && t.files.length ? `<div class="fb-files-head"><b>Đã đổi ${t.files.length} file</b>${tag}<span class="spacer"></span><button type="button" class="btn sm ghost" data-fb="diff" data-turn="${esc(t.id)}">${I('file-diff')}Xem thay đổi</button></div>${fileList(t.files)}`
          : `<div class="small muted">${tag || 'Lượt này không sửa file nào.'}</div>`}
        <div class="small muted fb-meta">${t.sec ? 'Mất ' + elapsed(t.sec * 1000) : ''}${t.log && t.log.length ? ` · <button type="button" class="link-btn" data-fb="toggle-log" data-turn="${esc(t.id)}">${logOpen ? 'Ẩn' : 'Xem'} ${t.log.length} bước</button>` : ''}</div>
        ${logOpen && t.log ? logList(t.log, false) : ''}
      </div>
    </div>`;
  }
  function renderBody() {
    if (restarting) {
      body.innerHTML = `<div class="fb-empty"><div class="spinner"></div><p><b>Đang khởi động lại server với bản mới…</b></p><p class="small muted">Trang sẽ tự tải lại khi server chạy xong (vài giây).</p>${restartErr ? `<p class="fb-err">${esc(restartErr)}</p>` : ''}</div>`;
      return;
    }
    if (diffView) {
      const files = diffView.files || [];
      body.innerHTML = `<div class="fb-diffhead"><button type="button" class="btn sm ghost" data-fb="back">${I('chevron-left')}Quay lại</button><b>${esc(diffView.title)}</b></div>
        ${diffView.loading ? '<div class="fb-empty"><div class="spinner"></div></div>' : diffView.error ? `<div class="fb-err">${esc(diffView.error)}</div>`
          : !files.length ? '<div class="fb-empty small muted">Không có thay đổi.</div>'
            : files.map(f => `<div class="fb-dfile"><div class="fb-dname"><span class="badge ${f.status === 'A' ? 'ok' : f.status === 'D' ? 'bad' : 'soft'}">${STATUS_VI[f.status] || f.status}</span><code>${esc(f.file)}</code><span class="spacer"></span><span class="fb-add">+${f.add}</span><span class="fb-del">−${f.del}</span></div><pre class="fb-diff">${f.lines.map(l => `<span class="${l.t}">${l.t === 'add' ? '+' : l.t === 'del' ? '−' : l.t === 'ctx' ? ' ' : ''}${esc(l.text)}</span>`).join('\n')}</pre></div>`).join('')}`;
      return;
    }
    if (!info) { body.innerHTML = loadErr ? `<div class="fb-err">${esc(loadErr)}</div>` : '<div class="fb-empty"><div class="spinner"></div></div>'; return; }
    const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 60;
    const allTurns = info.turns || [];
    const turns = allTurns.filter(t => !t.archived);
    const old = allTurns.filter(t => t.archived);
    let html = '';
    if (info.setupError) html += `<div class="fb-err">${I('circle-alert')}<span>${esc(info.setupError)}</span></div>`;
    // Các lượt của cuộc trò chuyện trước (bấm Mới): vẫn giữ, gập lại
    if (old.length) {
      html += `<details class="fb-old"><summary>${I('history')}${old.length} lượt của cuộc trò chuyện trước</summary>${old.map(turnHtml).join('')}</details>`;
    }
    if (info.conflict && info.conflict.files && info.conflict.files.length) {
      html += `<div class="fb-conflict">${I('circle-alert')}<div><b>Phần sửa đã được đặt lên bản mới nhất, còn xung đột ở ${info.conflict.files.length} file</b><div class="small">${info.conflict.files.map(f => `<code>${esc(f)}</code>`).join(' ')}</div><div class="small muted">Trong lúc chatbot sửa, nhánh học có thay đổi khác đụng cùng chỗ. Không mất gì cả: nhờ chatbot gộp, giữ cả hai phía.</div></div><button type="button" class="btn sm primary" data-fb="fix-conflicts">${I('wrench')}Nhờ chatbot gộp xung đột</button></div>`;
    }
    if (info.lastDiscard && !(info.pending || []).length && !info.live) {
      html += `<div class="fb-restore small">${I('rotate-ccw')}<span>Lần "Bỏ hết" lúc ${esc(new Date(info.lastDiscard.t).toLocaleString('vi-VN'))} đã cất ${info.lastDiscard.files.length} file.</span><button type="button" class="btn sm ghost" data-fb="restore-discard">Lấy lại thay đổi đó</button></div>`;
    }
    if (!turns.length && !info.live) {
      html += `<div class="fb-empty"><p><b>Nhắn điều bạn muốn sửa trong app.</b></p>
        <p class="small muted">Chatbot (${esc(info.model)}) đọc code và sửa trong một thư mục riêng${info.fixDir ? ` (<code>${esc(info.fixDir)}</code>)` : ''}, không đụng bản bạn đang học và không đụng dữ liệu học. Sửa xong Trạm học tự chạy kiểm tra; bạn xem từng thay đổi rồi mới bấm <b>Áp dụng</b>.</p>
        <p class="small muted">Mẹo: bôi đen đúng chỗ sai trên trang rồi mới bấm "Sửa app" để chatbot biết bạn nói chỗ nào. Mỗi lượt có thể mất vài phút.</p></div>`;
    }
    html += turns.map(turnHtml).join('');
    if (info.live) {
      html += `<div class="fb-turn"><div class="fb-msg me"><div class="fb-bubble">${esc(info.live.message || '')}</div></div>
        <div class="fb-msg bot"><div class="fb-working"><span class="spinner sm"></span><b>Chatbot đang làm…</b><span class="small muted">${elapsed(Date.now() - info.live.startedAt)}</span><span class="spacer"></span><button type="button" class="btn sm ghost" data-fb="stop">${I('square')}Dừng</button></div>
        ${logList(info.live.log || [], true)}</div></div>`;
    }
    if (info.error) html += `<div class="fb-err">${I('circle-alert')}<span>${esc(info.error)}</span></div>`;
    body.innerHTML = html;
    if (atBottom || info.live) body.scrollTop = body.scrollHeight;
  }
  function renderPending() {
    if (!info || restarting || diffView) { pendingBox.innerHTML = ''; return; }
    const pend = info.pending || [];
    const ch = info.checks;
    if (!pend.length && !ch) { pendingBox.innerHTML = ''; return; }
    const running = ch && ch.state !== 'done';
    const okAll = ch && ch.state === 'done' && ch.ok;
    const bad = ch && ch.state === 'done' && !ch.ok;
    const items = ch ? ch.items || [] : [];
    const nOk = items.filter(x => x.ok).length;
    const dis = busy() || busyAction ? 'disabled' : '';
    pendingBox.innerHTML = `<div class="fb-pend-head"><b>${pend.length} file đang chờ áp dụng</b><span class="spacer"></span>
        ${!running && pend.length ? `<button type="button" class="btn sm ghost" data-fb="recheck" ${dis} title="Chạy lại toàn bộ kiểm tra trên bản hiện tại">${I('rotate-ccw')}Kiểm tra lại</button>` : ''}
        <button type="button" class="btn sm ghost" data-fb="diff" data-turn="all" ${pend.length ? '' : 'disabled'}>${I('file-diff')}Xem toàn bộ</button></div>
      <div class="fb-checks ${okAll ? 'ok' : bad ? 'bad' : ''}">
        <div class="fb-check-sum">${running ? '<span class="spinner sm"></span>Đang kiểm tra' : okAll ? I('circle-check-big') + 'Kiểm tra đạt hết' : bad ? I('circle-x') + 'Kiểm tra có lỗi' : 'Chưa kiểm tra'}${items.length ? ` <span class="small muted">(${nOk}/${items.length})</span>` : ''}</div>
        <ul>${items.filter(x => x.state !== 'pending' || running).map(x => `<li class="${x.state === 'running' ? 'run' : x.state === 'pending' ? 'wait' : x.ok ? 'ok' : 'bad'}">
          ${x.state === 'running' ? '<span class="spinner sm"></span>' : x.state === 'pending' ? I('clock') : x.ok ? I('check') : I('circle-x')}
          <span class="fb-ck-label">${esc(x.label)}${x.summary && x.state === 'done' && !x.ok ? `<small>${esc(x.summary)}</small>` : ''}</span>
          ${x.state === 'done' && !x.ok && x.out ? `<button type="button" class="link-btn" data-fb="toggle-out" data-id="${esc(x.id)}">${openOut.has(x.id) ? 'Ẩn' : 'Chi tiết'}</button>` : ''}
          ${openOut.has(x.id) && x.out ? `<pre class="fb-out">${esc(x.out)}</pre>` : ''}</li>`).join('')}</ul>
      </div>
      <div class="fb-actions">
        <button type="button" class="btn primary sm" data-fb="apply" ${okAll && pend.length && !dis ? '' : 'disabled'}>${I('check')}Áp dụng</button>
        ${bad ? `<button type="button" class="btn sm" data-fb="fix-checks" ${dis}>${I('wrench')}Nhờ chatbot sửa lỗi kiểm tra</button><button type="button" class="btn sm ghost" data-fb="force-apply" ${dis}>Vẫn áp dụng</button>` : ''}
        <span class="spacer"></span>
        <button type="button" class="btn sm ghost" data-fb="undo" ${dis} title="Trả lại các file như trước lượt gần nhất">${I('rotate-ccw')}Hoàn tác lượt cuối</button>
        <button type="button" class="btn sm ghost" data-fb="discard" ${dis} title="Bỏ mọi thay đổi chưa áp dụng">${I('trash-2')}Bỏ hết</button>
      </div>`;
  }
  function render() {
    if (info) $p('.fb-model').textContent = (info.model || '') + (info.branch ? ' · áp dụng vào nhánh ' + info.branch : '');
    renderBody();
    renderPending();
    const sendBtn = form.querySelector('button[type=submit]');
    sendBtn.disabled = busy() || !!busyAction || restarting;
    renderFab();
  }
  function renderFab() {
    fab.classList.toggle('busy', !!busy());
    fab.querySelector('.fb-dot').hidden = !unseen;
  }

  // ---------------- Dữ liệu
  async function refresh() {
    try {
      info = await api('/fixbot');
      loadErr = '';
      const n = (info.turns || []).length;
      if (lastTurnCount >= 0 && n > lastTurnCount && !open) unseen = true;
      lastTurnCount = n;
    } catch (e) { loadErr = 'Không đọc được trạng thái chatbot: ' + e.message; }
    if (open) render(); else renderFab();
    schedule();
  }
  function schedule() {
    clearTimeout(pollTimer);
    if (restarting) return;
    if (busy()) pollTimer = setTimeout(refresh, 1500);
    else if (open) pollTimer = setTimeout(refresh, 8000);
  }
  async function act(name, fn) {
    if (busyAction) return;
    busyAction = name; render();
    try { await fn(); }
    catch (e) { alert(e.message); }
    finally { busyAction = ''; await refresh(); }
  }

  function setOpen(v) {
    open = v;
    panel.hidden = !v;
    document.body.classList.toggle('fb-open', v);
    if (v) { unseen = false; renderCtx(); render(); refresh(); setTimeout(() => ta.focus(), 30); }
    else { diffView = null; schedule(); renderFab(); }
  }
  // Ghi lại đoạn đang bôi đen TRƯỚC khi bấm nút (bấm vào khung sẽ làm mất vùng chọn)
  fab.addEventListener('mousedown', () => {
    const s = window.getSelection ? String(window.getSelection()) : '';
    if (s.trim() && !panel.contains(window.getSelection().anchorNode)) selection = s.trim();
  });
  fab.addEventListener('click', () => setOpen(!open));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) setOpen(false); });
  incCb.addEventListener('change', () => { includePage = incCb.checked; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const message = ta.value.trim();
    if (!message || busy()) return;
    act('send', async () => {
      await api('/fixbot/send', 'POST', { message, context: pageContext() });
      ta.value = '';
      selection = '';
      renderCtx();
    });
  });

  async function showDiff(turn) {
    diffView = { title: turn === 'all' ? 'Toàn bộ thay đổi đang chờ áp dụng' : 'Thay đổi của lượt này', loading: true, files: [] };
    render();
    try {
      const j = await api('/fixbot/diff?turn=' + encodeURIComponent(turn));
      if (!diffView) return;
      diffView.files = C.parseUnifiedDiff(j.diff || '');
      diffView.loading = false;
    } catch (e) { if (diffView) { diffView.loading = false; diffView.error = e.message; } }
    render();
  }

  async function apply(force) {
    const n = (info && info.pending || []).length;
    const msg = (force ? 'Kiểm tra còn lỗi. Vẫn áp dụng ' : 'Áp dụng ') + n + ' file vào nhánh ' + ((info && info.branch) || '') + '?\n\nTrạm học sẽ commit thay đổi rồi khởi động lại server (trang tự tải lại sau vài giây).';
    if (!confirm(msg)) return;
    // Lưu ngay các thay đổi học tập đang chờ trước khi server khởi động lại
    window.dispatchEvent(new Event('pagehide'));
    await act('apply', async () => {
      const r = await api('/fixbot/apply', 'POST', { force: !!force });
      if (r.restart) { restarting = true; render(); waitForServer(); }
      else alert('Đã commit ' + String(r.sha || '').slice(0, 7) + ' vào nhánh ' + r.branch + '.' + (r.note ? '\n' + r.note : ''));
    });
  }
  async function waitForServer() {
    clearTimeout(pollTimer);
    await sleep(1800);
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch('/api/fixbot', { cache: 'no-store' }); if (r.ok) { location.reload(); return; } } catch (e) { /* server chưa lên */ }
      await sleep(1000);
    }
    restartErr = 'Server chưa chạy lại sau 1 phút. Mở start.bat (hoặc chạy node server/server.js) rồi tải lại trang.';
    render();
  }

  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-fb]');
    if (!b || b.disabled) return;
    const a = b.dataset.fb;
    if (a === 'close') setOpen(false);
    else if (a === 'drop-sel') { selection = ''; renderCtx(); }
    else if (a === 'back') { diffView = null; render(); }
    else if (a === 'diff') showDiff(b.dataset.turn || 'all');
    else if (a === 'toggle-log') { const id = b.dataset.turn; if (openLog.has(id)) openLog.delete(id); else openLog.add(id); render(); }
    else if (a === 'toggle-out') { const id = b.dataset.id; if (openOut.has(id)) openOut.delete(id); else openOut.add(id); render(); }
    else if (a === 'stop') act('stop', () => api('/fixbot/stop', 'POST', {}));
    else if (a === 'new') { if (confirm('Bắt đầu cuộc trò chuyện mới? Chatbot sẽ quên các lượt trước (thay đổi đang chờ vẫn giữ).')) act('new', () => api('/fixbot/new', 'POST', {})); }
    else if (a === 'undo') { if (confirm('Hoàn tác lượt gần nhất? Các file chatbot vừa sửa trong lượt đó sẽ trở lại như trước.')) act('undo', () => api('/fixbot/undo', 'POST', {})); }
    else if (a === 'discard') { if (confirm('Bỏ HẾT thay đổi chưa áp dụng? Không lấy lại được.')) act('discard', () => api('/fixbot/discard', 'POST', {})); }
    else if (a === 'fix-checks') act('fix', () => api('/fixbot/fix-checks', 'POST', {}));
    else if (a === 'recheck') act('recheck', async () => { await api('/fixbot/recheck', 'POST', {}); await sleep(300); });
    else if (a === 'fix-conflicts') act('fix-conflicts', () => api('/fixbot/fix-conflicts', 'POST', {}));
    else if (a === 'restore-discard') { if (confirm('Lấy lại các thay đổi của lần "Bỏ hết" gần nhất? Chỗ nào đụng với bản mới sẽ được đánh dấu xung đột để chatbot gộp.')) act('restore', () => api('/fixbot/restore-discard', 'POST', {})); }
    else if (a === 'apply') apply(false);
    else if (a === 'force-apply') apply(true);
  });

  // Lần đầu: biết chatbot có đang chạy dở không (ví dụ bạn tải lại trang giữa lượt)
  refresh();
})();
