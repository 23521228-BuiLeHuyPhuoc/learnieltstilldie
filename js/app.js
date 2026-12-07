/* Giao diện: router theo hash, các màn hình, lưu tiến độ vào localStorage. */
(function () {
  'use strict';

  const QB = window.QB || {};
  QB.mcq = QB.mcq || []; QB.essays = QB.essays || []; QB.notes = QB.notes || {};
  const { md, esc, shuffle, gradeObjective, isBlank, buildMock, scoreMock } = window.Core;
  const I = window.icon || (() => '');

  const MODS = {
    A: { name: 'Toán & tư duy định lượng', short: 'Toán & định lượng', icon: 'sigma', desc: 'Xác suất, thống kê, đại số tuyến tính, đạo hàm, softmax' },
    B: { name: 'Lập trình & xử lý dữ liệu', short: 'Lập trình & dữ liệu', icon: 'code-xml', desc: 'Python, Big-O, NumPy, pandas, SQL, code viết tay' },
    C: { name: 'Kiến thức AI & tư duy sản phẩm', short: 'AI & sản phẩm AI', icon: 'brain', desc: 'ML, deep learning, LLM, RAG, Agent, MLOps' },
    D: { name: 'Logic, đạo đức & hành vi', short: 'Logic & đạo đức', icon: 'scale', desc: 'Logic, ngụy biện, đạo đức AI, dữ liệu cá nhân, ứng xử' },
  };
  const MKEYS = ['A', 'B', 'C', 'D'];
  const LEVEL = { 1: 'Dễ', 2: 'Vừa', 3: 'Khó' };
  const LETTERS = 'ABCDEFGH';
  const TYPE_LABEL = { code: 'Code viết tay', essay: 'Tình huống' };
  const EXAM_MS = 90 * 60 * 1000;

  const view = document.getElementById('view');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('backdrop');
  const qById = Object.fromEntries(QB.mcq.map(q => [q.id, q]));
  const eById = Object.fromEntries(QB.essays.map(e => [e.id, e]));

  // ---------------- Lưu trữ ----------------
  const KEY = 'aitc.v1';
  const blankState = () => ({ q: {}, w: {}, mocks: [], current: null });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return Object.assign(blankState(), s);
    } catch (e) { /* dữ liệu hỏng */ }
    return blankState();
  }
  let ST = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* không lưu được */ } }
  function record(id, correct) {
    const r = ST.q[id] || { n: 0, ok: 0 };
    r.n++; if (correct) r.ok++; r.last = !!correct; r.t = Date.now();
    ST.q[id] = r; save();
  }

  // ---------------- Tiện ích ----------------
  const $ = sel => view.querySelector(sel);
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; }
  function fmtTime(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  }
  function fmtDate(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('vi-VN') + ' · ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  function topicsOf(m) {
    const seen = new Map();
    QB.mcq.filter(q => m === 'all' || q.module === m).forEach(q => seen.set(q.topic, (seen.get(q.topic) || 0) + 1));
    return [...seen.entries()];
  }
  function moduleStats(m) {
    const qs = QB.mcq.filter(q => q.module === m);
    let done = 0, ok = 0;
    qs.forEach(q => { const r = ST.q[q.id]; if (r) { done++; if (r.last) ok++; } });
    return { total: qs.length, done, ok };
  }
  function wrongIds() { return QB.mcq.filter(q => ST.q[q.id] && ST.q[q.id].last === false).map(q => q.id); }
  function answerText(q) { return q.type === 'numeric' ? (q.answerText || String(q.answer)) : q.options[q.answer]; }
  function daysUntil(iso) {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    return Math.round((new Date(iso + 'T00:00:00') - now) / 86400000);
  }
  function nextExam() { return (QB.examDates || []).find(e => daysUntil(e.date) >= 0) || null; }
  const shortLabel = l => l.replace(/^Thi ĐGNL\s*/, '');
  const modBadge = m => `<span class="badge"><i class="dot ${m}"></i>Module ${m}</span>`;
  let animateNext = true; // chỉ chạy hiệu ứng vào trang khi đổi route, không chạy khi vẽ lại trong cùng trang
  const page = (html, cls) => {
    const a = animateNext ? ' animate' : '';
    animateNext = false;
    return `<div class="page ${cls || ''}${a}">${html}</div>`;
  };
  const head = (title, desc, eyebrow) => `<div class="page-head">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>${desc ? `<p>${desc}</p>` : ''}</div>`;
  function qsLink(base, params) {
    const p = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) p.set(k, v); });
    const s = p.toString();
    return base + (s ? '?' + s : '');
  }

  // Hộp thoại trong trang thay cho confirm/alert (bị chặn khi web chạy trong khung nhúng, ví dụ trên claude.ai).
  const dlg = document.createElement('div');
  dlg.className = 'dlg-wrap'; dlg.hidden = true;
  document.body.appendChild(dlg);
  function ask(msg, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      dlg.innerHTML = `<div class="dlg card" role="alertdialog" aria-modal="true"><p>${esc(msg)}</p><div class="row">
        ${opts.alert ? '' : `<button class="btn" data-r="0">${opts.no || 'Hủy'}</button>`}
        <button class="btn primary" data-r="1">${opts.yes || 'Đồng ý'}</button></div></div>`;
      dlg.hidden = false;
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
      function done(v) { dlg.hidden = true; dlg.onclick = null; document.removeEventListener('keydown', onKey, true); resolve(v); }
      document.addEventListener('keydown', onKey, true);
      dlg.onclick = e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); else if (e.target === dlg) done(false); };
      dlg.querySelector('.btn.primary').focus();
    });
  }

  // ---------------- Khung: topbar, sidebar, theme ----------------
  document.getElementById('menuBtn').innerHTML = I('menu', 'i-lg');
  document.getElementById('brandMark').innerHTML = I('target');
  const themeBtn = document.getElementById('themeBtn');
  function paintTheme() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeBtn.innerHTML = I(dark ? 'sun' : 'moon');
    themeBtn.title = dark ? 'Giao diện sáng' : 'Giao diện tối';
  }
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('aitc.theme', next); } catch (e) { /* bỏ qua */ }
    paintTheme();
  });
  paintTheme();
  function closeMenu() { sidebar.classList.remove('open'); backdrop.classList.remove('show'); }
  document.getElementById('menuBtn').addEventListener('click', () => {
    const open = !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open); backdrop.classList.toggle('show', open);
  });
  backdrop.addEventListener('click', closeMenu);

  function renderChrome(active) {
    const ne = nextExam();
    document.getElementById('countdown').innerHTML = ne
      ? `<span class="pill" title="${esc(ne.label)}">${I('calendar-days')}<span>Còn <b>${daysUntil(ne.date)}</b> ngày<span class="hide-sm"> · ${esc(shortLabel(ne.label))}</span></span></span>` : '';
    const item = (href, key, ic, label, count) =>
      `<a class="nav-item ${active === key ? 'active' : ''}" href="${href}">${ic}<span>${label}</span>${count !== undefined ? `<span class="count">${count}</span>` : ''}</a>`;
    const wrong = wrongIds().length;
    sidebar.innerHTML = `
      <div class="nav-label">Tổng quan</div>
      ${item('#/', 'home', I('house'), 'Trang chủ')}
      ${item('#/de-thi', 'de-thi', I('info'), 'Về kỳ thi ĐGNL')}
      <div class="nav-label">Kiến thức</div>
      ${MKEYS.map(m => item('#/kien-thuc/' + m, 'kt-' + m, `<i class="dot ${m}" style="margin:0 4px"></i>`, `${m} · ${MODS[m].short}`)).join('')}
      <div class="nav-label">Luyện tập</div>
      ${item('#/luyen', 'luyen', I('list-checks'), 'Trắc nghiệm', QB.mcq.length)}
      ${item('#/tu-luan', 'tu-luan', I('pen-line'), 'Tự luận & code', QB.essays.length)}
      ${item('#/on-sai', 'on-sai', I('rotate-ccw'), 'Ôn câu sai', wrong || undefined)}
      <div class="nav-label">Thi</div>
      ${item('#/thi-thu', 'thi-thu', I('timer'), 'Thi thử 90 phút', ST.current && !ST.current.submitted ? '●' : undefined)}
      <div class="sidebar-note">Câu hỏi tự soạn theo cấu trúc đề các khóa trước, <b>không phải đề thật</b>. Tiến độ lưu trên trình duyệt này.</div>`;
  }

  // ---------------- Router ----------------
  let timer = null;
  let cleanups = [];
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  function route() {
    stopTimer();
    cleanups.forEach(f => f()); cleanups = [];
    document.onkeydown = null;
    view.onclick = null; view.oninput = null; view.onchange = null;
    const h = curHash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = new URLSearchParams(qs || '');
    const active = !parts.length ? 'home' : parts[0] === 'kien-thuc' ? 'kt-' + (MODS[parts[1]] ? parts[1] : 'A') : parts[0];
    animateNext = true;
    renderChrome(active);
    closeMenu();
    window.scrollTo(0, 0);
    switch (parts[0]) {
      case 'de-thi': return viewExamInfo();
      case 'kien-thuc': return viewNotes(MODS[parts[1]] ? parts[1] : 'A');
      case 'luyen': return viewPractice(params);
      case 'tu-luan': return parts[1] ? viewWritten(parts[1]) : viewWrittenList(params);
      case 'on-sai': return viewWrong();
      case 'thi-thu': return viewMock();
      default: return viewHome();
    }
  }
  // Điều hướng nội bộ: tự xử lý link "#/..." để chạy được cả khi URL của khung nhúng không đổi được.
  let curHash = location.hash;
  function go(h) {
    curHash = h;
    try { if (location.hash !== h) history.pushState(null, '', h); } catch (e) { /* khung nhúng không cho đổi URL */ }
    route();
  }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute('href'));
  });
  function onUrlChange() { if (location.hash !== curHash) { curHash = location.hash; route(); } }
  window.addEventListener('hashchange', onUrlChange);
  window.addEventListener('popstate', onUrlChange);

  // ---------------- Câu hỏi ----------------
  function renderOptions(q, order, chosen, reveal, opts) {
    opts = opts || {};
    if (q.type === 'numeric') {
      let cls = '';
      if (reveal) cls = gradeObjective(q, chosen) ? 'right' : 'wrong';
      return `<div class="num-input">
          <input type="text" inputmode="decimal" autocomplete="off" placeholder="Nhập đáp số" value="${esc(chosen || '')}"
            data-num="${q.id}" class="${cls}" ${reveal ? 'disabled' : ''}>
          ${reveal || opts.noCheck ? '' : '<button class="btn primary" data-action="check-num">Kiểm tra</button>'}
        </div>
        <div class="hint">Dùng dấu phẩy hoặc chấm. Nhập được phân số (3/8) hoặc phần trăm (37,5%).</div>`;
    }
    return '<div class="opts">' + order.map((orig, k) => {
      let cls = '', mark = '';
      if (reveal) {
        if (orig === q.answer) { cls = 'right'; mark = I('check', 'mark'); }
        else if (orig === chosen) { cls = 'wrong'; mark = I('x', 'mark'); }
        else cls = 'dim';
      } else if (orig === chosen) cls = 'sel';
      return `<button class="opt ${cls}" data-opt="${orig}" ${reveal ? 'disabled' : ''}>
        <span class="key">${LETTERS[k]}</span><span class="txt">${md(q.options[orig])}</span>${mark}</button>`;
    }).join('') + '</div>';
  }
  function renderExplain(q, chosen) {
    const blank = isBlank(chosen);
    const ok = gradeObjective(q, chosen);
    const verdict = blank ? `${I('circle-alert')}Bỏ trống` : ok ? `${I('circle-check-big')}Chính xác` : `${I('circle-x')}Chưa đúng`;
    const ans = q.type === 'numeric' || blank ? `<p><b>Đáp án:</b> ${esc(answerText(q))}</p>` : '';
    return `<div class="explain ${ok ? 'ok' : 'bad'}"><div class="verdict">${verdict}</div>${ans}${md(q.explain || '')}</div>`;
  }
  function qMeta(q, right) {
    return `<div class="q-meta">${modBadge(q.module)}<span>${esc(q.topic)}</span><span class="badge soft">${LEVEL[q.level] || ''}</span>
      <span class="spacer"></span>${right || ''}</div>`;
  }

  // ---------------- Trang chủ ----------------
  function viewHome() {
    const total = QB.mcq.length;
    let done = 0, ok = 0, wrong = 0;
    QB.mcq.forEach(q => { const r = ST.q[q.id]; if (r) { done++; if (r.last) ok++; else wrong++; } });
    const best = ST.mocks.length ? Math.max(...ST.mocks.map(m => m.total)) : null;
    const wDone = QB.essays.filter(e => ST.w[e.id] && ST.w[e.id].revealed).length;
    const ne = nextExam();

    const stats = MKEYS.map(m => Object.assign({ m }, moduleStats(m)));
    const tried = stats.filter(s => s.done >= 5);
    const weakest = tried.length ? tried.sort((a, b) => a.ok / a.done - b.ok / b.done)[0] : stats.slice().sort((a, b) => a.done / a.total - b.done / b.total)[0];
    const sugg = [];
    if (wrong) sugg.push({ href: '#/on-sai', ic: 'rotate-ccw', t: `Ôn lại ${wrong} câu làm sai`, s: 'Làm đúng lại thì câu tự biến khỏi danh sách' });
    sugg.push({ href: '#/luyen?m=' + weakest.m, ic: MODS[weakest.m].icon, t: `Luyện Module ${weakest.m} · ${MODS[weakest.m].name}`,
      s: tried.length ? `Module đang yếu nhất, đúng ${pct(weakest.ok, weakest.done)}%` : `Mới làm ${weakest.done}/${weakest.total} câu` });
    if (!ST.mocks.length) sugg.push({ href: '#/thi-thu', ic: 'timer', t: 'Làm bài thi thử đầu tiên', s: '90 phút, 40 câu khách quan + 2 bài viết' });
    else if (wDone < QB.essays.length) sugg.push({ href: '#/tu-luan', ic: 'pen-line', t: 'Viết một bài tự luận / code', s: `Đã làm ${wDone}/${QB.essays.length} bài` });

    view.innerHTML = page(`
      ${head('Hôm nay ôn gì?', 'Bám theo cấu trúc đề ĐGNL các khóa trước: 90 phút, 4 module, trắc nghiệm kết hợp tình huống và code viết tay.', `${I('sparkles')}AI Thực Chiến · Vingroup × VinUni`)}
      <div class="card hero">
        <div>
          ${ne ? `<div class="count">${daysUntil(ne.date)}<small>ngày</small></div>
            <h2>đến ${esc(ne.label)}</h2><p>${new Date(ne.date + 'T00:00:00').toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}</p>`
            : '<div class="count">Sẵn sàng</div><h2>Chưa có lịch thi mới</h2>'}
        </div>
        <div class="actions">
          <a class="btn primary" href="#/luyen">${I('play')}Luyện tiếp</a>
          <a class="btn" href="#/thi-thu">${I('timer')}Thi thử 90 phút</a>
        </div>
      </div>
      <div class="grid cols-4" style="margin-top:12px">
        <div class="card stat"><div class="k">${I('list-checks')}Câu đã làm</div><div class="v">${done}<small> / ${total}</small></div>
          <div class="progress thin" style="margin-top:10px"><i style="width:${pct(done, total)}%"></i></div></div>
        <div class="card stat"><div class="k">${I('target')}Tỉ lệ đúng</div><div class="v">${pct(ok, done)}%</div><div class="s">${ok} câu đúng ở lần gần nhất</div></div>
        <div class="card stat"><div class="k">${I('rotate-ccw')}Câu sai cần ôn</div><div class="v">${wrong}</div><div class="s">${wrong ? '<a href="#/on-sai" style="text-decoration:underline">Ôn ngay</a>' : 'Chưa có câu sai'}</div></div>
        <div class="card stat"><div class="k">${I('trophy')}Thi thử cao nhất</div><div class="v">${best === null ? '–' : best}${best === null ? '' : '<small> / 100</small>'}</div><div class="s">${ST.mocks.length} lần thi</div></div>
      </div>
      <div class="section-title">Tiến độ theo module<span class="spacer"></span><a class="btn ghost sm" href="#/de-thi">Cấu trúc đề ${I('arrow-right')}</a></div>
      <div class="card mod-list">
        ${stats.map(s => `<div class="mod-row">
          <div class="mod-icon ${s.m}">${I(MODS[s.m].icon)}</div>
          <div><div class="name">Module ${s.m} · ${MODS[s.m].name}</div><div class="desc">${MODS[s.m].desc}</div></div>
          <div class="prog"><div class="progress ${s.m}"><i style="width:${pct(s.done, s.total)}%"></i></div>
            <div class="meta"><span>${s.done}/${s.total} câu</span><span>${s.done ? 'đúng ' + pct(s.ok, s.done) + '%' : 'chưa làm'}</span></div></div>
          <div class="acts row"><a class="btn ghost sm" href="#/kien-thuc/${s.m}">${I('book-open')}Học</a><a class="btn sm" href="#/luyen?m=${s.m}">Luyện</a></div>
        </div>`).join('')}
      </div>
      <div class="section-title">Gợi ý tiếp theo</div>
      <div class="card list">${sugg.map(g => `<a class="list-row" href="${g.href}"><div class="mod-icon">${I(g.ic)}</div>
        <div class="title"><b>${esc(g.t)}</b><span>${esc(g.s)}</span></div><span class="chev">${I('chevron-right')}</span></a>`).join('')}</div>`);
  }

  // ---------------- Về kỳ thi & Kiến thức (dùng chung bố cục có mục lục) ----------------
  function proseWithToc(html) {
    return `<div class="notes-layout"><article class="card notes-card prose" id="prose">${html}</article>
      <nav class="toc" id="toc"></nav></div>`;
  }
  function wireToc() {
    const heads = [...view.querySelectorAll('#prose h2')];
    const toc = $('#toc');
    heads.forEach((h, i) => { h.id = 'sec-' + i; });
    toc.innerHTML = '<div class="toc-title">Trong trang này</div>' +
      heads.map((h, i) => `<a href="javascript:void 0" data-scroll="sec-${i}">${esc(h.textContent)}</a>`).join('');
    const links = [...toc.querySelectorAll('a')];
    const setOn = id => links.forEach(a => a.classList.toggle('on', a.dataset.scroll === id));
    if (heads[0]) setOn(heads[0].id);
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let cur = heads[0];
        for (const h of heads) { if (h.getBoundingClientRect().top < 140) cur = h; else break; }
        if (cur) setOn(cur.id);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); });
    view.onclick = e => {
      const a = e.target.closest('[data-scroll]');
      if (a) { e.preventDefault(); document.getElementById(a.dataset.scroll).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    };
  }
  function viewExamInfo() {
    view.innerHTML = page(head('Về kỳ thi ĐGNL', 'Tổng hợp từ thông báo chính thức, chia sẻ của người thi trước và tài liệu cộng đồng.', `${I('info')}Tổng quan`) + proseWithToc(md(QB.overview || '')));
    wireToc();
  }
  function viewNotes(m) {
    view.innerHTML = page(`
      ${head(`Module ${m} · ${MODS[m].name}`, MODS[m].desc + '.', `${I('book-open')}Kiến thức`)}
      <div class="row" style="margin-bottom:18px">
        <div class="seg">${MKEYS.map(k => `<a class="${k === m ? 'on' : ''}" href="#/kien-thuc/${k}"><i class="dot ${k}"></i>Module ${k}</a>`).join('')}</div>
        <span class="spacer"></span><a class="btn sm" href="#/luyen?m=${m}">${I('list-checks')}Luyện câu hỏi Module ${m}</a>
      </div>
      ${proseWithToc(md(QB.notes[m] || 'Đang cập nhật.'))}`);
    wireToc();
  }

  // ---------------- Luyện trắc nghiệm ----------------
  let PS = null;
  function viewPractice(params) {
    const src = params.get('src') === 'sai' ? 'sai' : 'bank';
    const m = MODS[params.get('m')] ? params.get('m') : 'all';
    const t = params.get('t') || '';
    const mode = params.get('mode') === 'tron' ? 'tron' : 'moi';
    const key = [src, m, t, mode].join('|');
    if (!PS || PS.key !== key) {
      let pool = src === 'sai' ? wrongIds().map(id => qById[id]) : QB.mcq.slice();
      if (m !== 'all') pool = pool.filter(q => q.module === m);
      if (t) pool = pool.filter(q => q.topic === t);
      pool = shuffle(pool);
      if (mode === 'moi' && src === 'bank') pool.sort((a, b) => (ST.q[a.id] ? 1 : 0) - (ST.q[b.id] ? 1 : 0));
      PS = { key, ids: pool.map(q => q.id), idx: 0, orders: {}, chosen: {}, revealed: {}, ok: 0, done: 0 };
    }
    const link = o => {
      const v = Object.assign({ src, m, t, mode }, o);
      return qsLink('#/luyen', { src: v.src === 'sai' ? 'sai' : '', m: v.m !== 'all' ? v.m : '', t: v.t, mode: v.mode === 'tron' ? 'tron' : '' });
    };
    const topics = m === 'all' ? [] : topicsOf(m);
    const header = head(src === 'sai' ? 'Luyện lại câu sai' : 'Luyện trắc nghiệm',
      src === 'sai' ? 'Các câu bạn làm sai ở lần gần nhất.' : 'Chọn đáp án là thấy ngay đúng sai và lời giải.', `${I('list-checks')}Luyện tập`) + `
      <div class="card toolbar">
        <div class="seg">
          <a class="${m === 'all' ? 'on' : ''}" href="${link({ m: 'all', t: '' })}">Tất cả</a>
          ${MKEYS.map(k => `<a class="${m === k ? 'on' : ''}" href="${link({ m: k, t: '' })}"><i class="dot ${k}"></i>${k}</a>`).join('')}
        </div>
        ${src === 'bank' ? `<div class="select"><select id="topicSel" ${m === 'all' ? 'disabled' : ''} aria-label="Chủ đề">
          <option value="">${m === 'all' ? 'Chọn module để lọc chủ đề' : 'Mọi chủ đề'}</option>
          ${topics.map(([name, n]) => `<option value="${esc(name)}" ${t === name ? 'selected' : ''}>${esc(name)} (${n})</option>`).join('')}
        </select></div>
        <div class="seg"><a class="${mode === 'moi' ? 'on' : ''}" href="${link({ mode: 'moi' })}">Chưa làm trước</a>
          <a class="${mode === 'tron' ? 'on' : ''}" href="${link({ mode: 'tron' })}">${I('shuffle')}Ngẫu nhiên</a></div>` : ''}
        <span class="spacer"></span><span class="small muted" id="sessStat"></span>
      </div>`;

    function render() {
      if (!PS.ids.length) {
        view.innerHTML = page(header + `<div class="card empty">${I('circle-check-big')}<div>${src === 'sai' ? 'Không còn câu sai nào. Làm thêm câu mới nhé!' : 'Không có câu hỏi phù hợp bộ lọc.'}</div></div>`, 'narrow');
        return;
      }
      if (PS.idx >= PS.ids.length) {
        const wrongRun = PS.ids.filter(id => PS.revealed[id] && !gradeObjective(qById[id], PS.chosen[id]));
        view.innerHTML = page(header + `<div class="card card-pad" style="text-align:center;padding:40px 24px">
          <div class="mod-icon" style="margin:0 auto 12px">${I('trophy')}</div>
          <h2 style="margin:0 0 4px;font-size:1.2rem">Hết lượt</h2>
          <p class="muted" style="margin:0 0 18px">Bạn làm ${PS.done} câu, đúng <b style="color:var(--fg)">${PS.ok}</b> (${pct(PS.ok, PS.done)}%).</p>
          <div class="row" style="justify-content:center">${wrongRun.length ? `<button class="btn primary" data-action="redo-wrong">${I('rotate-ccw')}Làm lại ${wrongRun.length} câu sai</button>` : ''}
          <button class="btn" data-action="restart">Lượt mới</button></div></div>`, 'narrow');
        view.onclick = e => {
          const a = e.target.closest('[data-action]');
          if (!a) return;
          if (a.dataset.action === 'restart') { PS = null; viewPractice(params); }
          if (a.dataset.action === 'redo-wrong') { PS = { key, ids: shuffle(wrongRun), idx: 0, orders: {}, chosen: {}, revealed: {}, ok: 0, done: 0 }; render(); }
        };
        return;
      }
      const id = PS.ids[PS.idx];
      const q = qById[id];
      if (!PS.orders[id]) PS.orders[id] = shuffle(q.options ? q.options.map((_, i) => i) : []);
      const rev = !!PS.revealed[id];
      const prev = ST.q[id] && !rev ? `<span class="badge ${ST.q[id].last ? 'ok' : 'bad'}">${ST.q[id].last ? 'Lần trước đúng' : 'Lần trước sai'}</span>` : '';
      view.innerHTML = page(header + `
        <div class="card q-card">
          <div class="progress"><i style="width:${pct(PS.idx + 1, PS.ids.length)}%"></i></div>
          <div class="q-inner">
            ${qMeta(q, `${prev}<span class="small muted">Câu ${PS.idx + 1}/${PS.ids.length}</span>`)}
            <div class="q-body">${md(q.q)}</div>
            ${renderOptions(q, PS.orders[id], PS.chosen[id], rev)}
            ${rev ? renderExplain(q, PS.chosen[id]) : ''}
          </div>
          <div class="q-foot">
            <button class="btn ghost sm" data-action="prev" ${PS.idx === 0 ? 'disabled' : ''}>${I('chevron-left')}Câu trước</button>
            <span class="kbd-hint hide-sm">${q.type === 'numeric' ? '' : '<kbd>1</kbd>–<kbd>4</kbd> chọn ·'} <kbd>Enter</kbd> câu tiếp</span>
            <span class="spacer"></span>
            <button class="btn ${rev ? 'primary' : 'ghost'} sm" data-action="next">${rev ? 'Câu tiếp' : 'Bỏ qua'}${I('chevron-right')}</button>
          </div>
        </div>`, 'narrow');
      $('#sessStat').textContent = PS.done ? `Lượt này: đúng ${PS.ok}/${PS.done}` : '';
      const inp = view.querySelector('input[data-num]');
      if (inp && !rev) inp.focus();
    }

    function answer(val) {
      const id = PS.ids[PS.idx];
      if (PS.revealed[id]) return;
      const q = qById[id];
      if (q.type === 'numeric' && isBlank(val)) return;
      PS.chosen[id] = val; PS.revealed[id] = true;
      const ok = gradeObjective(q, val);
      PS.done++; if (ok) PS.ok++;
      record(id, ok);
      render();
    }
    view.onchange = e => {
      if (e.target.id === 'topicSel') go(link({ t: e.target.value }));
    };
    view.onclick = e => {
      const opt = e.target.closest('[data-opt]');
      if (opt && !opt.disabled) return answer(Number(opt.dataset.opt));
      const a = e.target.closest('[data-action]');
      if (!a) return;
      if (a.dataset.action === 'next') { PS.idx++; render(); }
      if (a.dataset.action === 'prev') { PS.idx = Math.max(0, PS.idx - 1); render(); }
      if (a.dataset.action === 'check-num') answer(view.querySelector('input[data-num]').value);
    };
    document.onkeydown = e => {
      if (!PS || PS.idx >= PS.ids.length || e.target.tagName === 'SELECT') return;
      const id = PS.ids[PS.idx];
      const q = qById[id];
      const inInput = e.target.tagName === 'INPUT';
      if (e.key === 'Enter') {
        e.preventDefault();
        if (inInput && !PS.revealed[id]) return answer(e.target.value);
        if (PS.revealed[id]) { PS.idx++; render(); }
        return;
      }
      if (inInput || PS.revealed[id] || q.type === 'numeric' || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = '1234'.indexOf(e.key) >= 0 ? Number(e.key) - 1 : 'abcd'.indexOf(e.key.toLowerCase());
      if (n >= 0 && n < PS.orders[id].length) answer(PS.orders[id][n]);
    };
    render();
  }

  // ---------------- Ôn câu sai ----------------
  function viewWrong() {
    const ids = wrongIds();
    const by = { A: 0, B: 0, C: 0, D: 0 };
    ids.forEach(id => by[qById[id].module]++);
    view.innerHTML = page(`
      ${head('Ôn câu sai', 'Những câu lần gần nhất bạn làm sai, kể cả trong thi thử. Làm đúng lại thì câu tự biến khỏi danh sách.', `${I('rotate-ccw')}Luyện tập`)}
      <div class="grid cols-4">${MKEYS.map(m => `<div class="card stat"><div class="k"><i class="dot ${m}"></i>Module ${m}</div><div class="v">${by[m]}</div></div>`).join('')}</div>
      ${ids.length ? `<div class="row" style="margin:16px 0"><a class="btn primary" href="#/luyen?src=sai">${I('play')}Luyện lại ${ids.length} câu</a></div>
        ${ids.map(id => { const q = qById[id]; return `<div class="card q-card"><div class="q-inner">${qMeta(q)}<div class="q-body">${md(q.q)}</div>
          <details style="margin-top:10px"><summary>${I('eye')}Xem đáp án</summary><div class="explain"><p><b>Đáp án:</b></p>${md(answerText(q))}${md(q.explain || '')}</div></details></div></div>`; }).join('')}`
        : `<div class="card empty" style="margin-top:16px">${I('circle-check-big')}<div>Chưa có câu sai nào.</div></div>`}`, 'narrow');
  }

  // ---------------- Tự luận & code ----------------
  function writtenScore(e) {
    const w = ST.w[e.id];
    return w && w.checks ? w.checks.reduce((s, i) => s + (e.rubric[i] ? e.rubric[i].p : 0), 0) : 0;
  }
  function viewWrittenList(params) {
    const m = MODS[params.get('m')] ? params.get('m') : 'all';
    const type = TYPE_LABEL[params.get('type')] ? params.get('type') : 'all';
    const link = (mm, tt) => qsLink('#/tu-luan', { m: mm !== 'all' ? mm : '', type: tt !== 'all' ? tt : '' });
    const list = QB.essays.filter(e => (m === 'all' || e.module === m) && (type === 'all' || e.type === type));
    view.innerHTML = page(`
      ${head('Tự luận & code viết tay', 'Viết câu trả lời của bạn trước, sau đó mở đáp án mẫu và tự chấm theo rubric.', `${I('pen-line')}Luyện tập`)}
      <div class="card toolbar">
        <div class="seg"><a class="${m === 'all' ? 'on' : ''}" href="${link('all', type)}">Tất cả</a>
          ${MKEYS.map(k => `<a class="${m === k ? 'on' : ''}" href="${link(k, type)}"><i class="dot ${k}"></i>${k}</a>`).join('')}</div>
        <div class="seg"><a class="${type === 'all' ? 'on' : ''}" href="${link(m, 'all')}">Mọi dạng</a>
          <a class="${type === 'code' ? 'on' : ''}" href="${link(m, 'code')}">${I('code-xml')}Code</a>
          <a class="${type === 'essay' ? 'on' : ''}" href="${link(m, 'essay')}">${I('file-text')}Tình huống</a></div>
        <span class="spacer"></span><span class="small muted">${list.length} bài</span>
      </div>
      <div class="card list">${list.map(e => {
        const w = ST.w[e.id];
        const status = w && w.revealed ? `<span class="score-chip">${writtenScore(e)}<small>/${e.points}</small></span>`
          : w && w.draft ? '<span class="badge soft">Đang viết</span>' : '<span class="badge">Chưa làm</span>';
        return `<a class="list-row" href="#/tu-luan/${e.id}"><div class="mod-icon ${e.module}">${I(e.type === 'code' ? 'code-xml' : 'file-text')}</div>
          <div class="title"><b>${esc(e.title)}</b><span>Module ${e.module} · ${TYPE_LABEL[e.type]} · ${esc(e.topic)}${e.time ? ` · ~${e.time} phút` : ''}</span></div>
          ${status}<span class="chev">${I('chevron-right')}</span></a>`;
      }).join('') || '<div class="empty">Không có bài phù hợp.</div>'}</div>`);
  }

  function viewWritten(id) {
    const e = eById[id];
    if (!e) { go('#/tu-luan'); return; }
    const idx = QB.essays.indexOf(e);
    const prev = QB.essays[idx - 1], next = QB.essays[idx + 1];
    const w = ST.w[id] || (ST.w[id] = { draft: '', checks: [], revealed: false });
    function render() {
      view.innerHTML = page(`
        <div class="row" style="margin-bottom:14px"><a class="btn ghost sm" href="#/tu-luan">${I('chevron-left')}Danh sách</a><span class="spacer"></span>
          ${prev ? `<a class="btn ghost sm" href="#/tu-luan/${prev.id}">${I('chevron-left')}Bài trước</a>` : ''}
          ${next ? `<a class="btn ghost sm" href="#/tu-luan/${next.id}">Bài sau${I('chevron-right')}</a>` : ''}</div>
        ${head(esc(e.title), '', `${I(e.type === 'code' ? 'code-xml' : 'file-text')}${TYPE_LABEL[e.type]} · ${e.points} điểm${e.time ? ` · gợi ý ${e.time} phút` : ''}`)}
        <div class="card"><div class="q-inner"><div class="q-meta">${modBadge(e.module)}<span>${esc(e.topic)}</span></div><div class="q-body">${md(e.q)}</div></div></div>
        <div class="section-title">Bài làm của bạn<span class="spacer"></span><span class="small muted" id="saved" style="font-weight:400"></span></div>
        <textarea class="answer ${e.type === 'essay' ? 'text' : ''}" id="draft" spellcheck="false"
          placeholder="${e.type === 'code' ? 'Viết code Python ở đây…' : 'Trình bày theo gạch đầu dòng: vấn đề → giải pháp → đo lường → rủi ro…'}">${esc(w.draft || '')}</textarea>
        ${w.revealed ? `
          <div class="section-title">Tự chấm<span class="spacer"></span><span class="score-chip"><span id="score">${writtenScore(e)}</span><small>/${e.points} điểm</small></span></div>
          <div class="card card-pad" style="padding-top:6px;padding-bottom:6px"><ul class="rubric">${e.rubric.map((r, i) => `<li><label>
            <input type="checkbox" class="check" data-check="${i}" ${w.checks.includes(i) ? 'checked' : ''}><span>${md(r.c)}</span><span class="pts">+${r.p}</span></label></li>`).join('')}</ul></div>
          <div class="section-title">Đáp án mẫu</div><div class="model">${md(e.model)}</div>
          <div class="row" style="margin-top:16px"><button class="btn ghost sm danger" data-action="reset">${I('trash-2')}Làm lại bài này</button></div>`
        : `<div class="row" style="margin-top:14px"><button class="btn primary" data-action="reveal">${I('eye')}Xem đáp án mẫu & tự chấm</button></div>`}`, 'narrow');
    }
    let tmo = null;
    view.oninput = ev => {
      if (ev.target.id !== 'draft') return;
      w.draft = ev.target.value;
      clearTimeout(tmo);
      tmo = setTimeout(() => { save(); const s = $('#saved'); if (s) s.textContent = 'Đã lưu nháp'; }, 400);
    };
    view.onchange = ev => {
      const c = ev.target.closest('[data-check]');
      if (!c) return;
      const i = Number(c.dataset.check);
      w.checks = w.checks.filter(x => x !== i);
      if (c.checked) w.checks.push(i);
      save();
      $('#score').textContent = writtenScore(e);
    };
    view.onclick = ev => {
      const a = ev.target.closest('[data-action]');
      if (!a) return;
      if (a.dataset.action === 'reveal') {
        const reveal = () => { w.revealed = true; save(); render(); };
        if (w.draft.trim()) reveal();
        else ask('Bạn chưa viết gì. Vẫn mở đáp án mẫu?', { yes: 'Mở đáp án' }).then(ok => { if (ok) reveal(); });
      }
      if (a.dataset.action === 'reset') {
        ask('Xóa bài làm và điểm tự chấm của bài này?', { yes: 'Xóa' }).then(ok => {
          if (ok) { ST.w[id] = { draft: '', checks: [], revealed: false }; save(); viewWritten(id); }
        });
      }
    };
    render();
  }

  // ---------------- Thi thử ----------------
  function mockItems(cur) {
    const objective = cur.ids.map(id => qById[id]).filter(Boolean);
    const written = cur.wids.map(id => eById[id]).filter(Boolean);
    return { objective, written, all: [...objective, ...written] };
  }
  const mockOrder = (cur, q) => shuffle(q.options.map((_, i) => i), cur.seed + hashStr(q.id));
  function writtenSelf(cur, e) {
    const w = cur.written[e.id];
    return w && w.checks ? w.checks.reduce((s, i) => s + (e.rubric[i] ? e.rubric[i].p : 0), 0) : 0;
  }
  function computeMock(cur) {
    const items = mockItems(cur);
    const self = {};
    items.written.forEach(e => { self[e.id] = writtenSelf(cur, e); });
    const s = scoreMock({ objective: items.objective, written: items.written }, cur.answers, self);
    const perModule = { A: 0, B: 0, C: 0, D: 0 };
    items.objective.forEach(q => { if (gradeObjective(q, cur.answers[q.id])) perModule[q.module]++; });
    return Object.assign(s, { perModule });
  }
  function startMock() {
    const mock = buildMock(QB.mcq, QB.essays);
    ST.current = { seed: mock.seed, startedAt: Date.now(), duration: EXAM_MS, ids: mock.objective.map(q => q.id), wids: mock.written.map(e => e.id),
      answers: {}, written: {}, flags: {}, idx: 0, submitted: false };
    save();
  }
  function submitMock() {
    const cur = ST.current;
    if (!cur || cur.submitted) return;
    cur.submitted = true;
    cur.submittedAt = Date.now();
    mockItems(cur).objective.forEach(q => { if (!isBlank(cur.answers[q.id])) record(q.id, gradeObjective(q, cur.answers[q.id])); });
    const s = computeMock(cur);
    ST.mocks.push({ at: cur.submittedAt, seed: cur.seed, objective: s.objective, correct: s.correct, blank: s.blank,
      written: 0, writtenGraded: false, total: s.objective, perModule: s.perModule, mins: Math.round((cur.submittedAt - cur.startedAt) / 60000) });
    cur.historyIdx = ST.mocks.length - 1;
    save();
  }
  function viewMock() {
    const cur = ST.current;
    if (cur && !cur.submitted) {
      if (Date.now() >= cur.startedAt + cur.duration) { submitMock(); renderChrome('thi-thu'); return viewMockResult(); }
      return viewMockExam();
    }
    if (cur && cur.submitted) return viewMockResult();
    return viewMockStart();
  }
  function historyTable() {
    if (!ST.mocks.length) return `<div class="card empty">${I('clock')}<div>Chưa có lần thi nào.</div></div>`;
    return `<table class="history"><tr><th>Thời gian</th><th>Tổng</th><th>Khách quan</th><th>Viết</th><th>A</th><th>B</th><th>C</th><th>D</th><th>Phút</th></tr>
      ${ST.mocks.slice().reverse().map(h => `<tr><td>${fmtDate(h.at)}</td><td><b>${h.total}</b></td><td>${h.objective}/80</td>
        <td>${h.writtenGraded ? h.written + '/20' : '<span class="muted">chưa chấm</span>'}</td>
        ${MKEYS.map(m => `<td>${h.perModule[m]}/10</td>`).join('')}<td>${h.mins}</td></tr>`).join('')}</table>`;
  }
  function viewMockStart() {
    view.innerHTML = page(`
      ${head('Thi thử 90 phút', 'Mô phỏng cấu trúc đề ĐGNL. Câu hỏi bốc ngẫu nhiên từ ngân hàng mỗi lần thi; tải lại trang vẫn giữ bài làm và đồng hồ.', `${I('timer')}Thi thử`)}
      <div class="grid cols-3">
        <div class="card stat"><div class="k">${I('list-checks')}Khách quan</div><div class="v">40<small> câu</small></div><div class="s">10 câu mỗi module · 2 điểm/câu</div></div>
        <div class="card stat"><div class="k">${I('pen-line')}Phần viết</div><div class="v">2<small> bài</small></div><div class="s">1 code + 1 tình huống · 10 điểm/bài</div></div>
        <div class="card stat"><div class="k">${I('clock')}Thời gian</div><div class="v">90<small> phút</small></div><div class="s">Tự nộp khi hết giờ · tổng 100 điểm</div></div>
      </div>
      <div class="card card-pad" style="margin-top:12px">
        <div class="section-title" style="margin-top:0">${I('lightbulb')}Chiến lược gợi ý</div>
        <div class="prose small">${md('1. **Phút 0–30:** quét đề, làm ngay câu dễ (logic, lý thuyết).\n2. **Phút 30–65:** câu tính toán module A và đọc code module B.\n3. **Phút 65–80:** phần viết, trình bày theo gạch đầu dòng.\n4. **Phút 80–90:** soát lại, không bỏ trống câu trắc nghiệm.')}</div>
        <div class="row" style="margin-top:14px"><button class="btn primary" data-action="start">${I('play')}Bắt đầu làm bài</button>
          <span class="small muted">Tỉ lệ điểm do website đặt để luyện tập; đề thật có thể khác.</span></div>
      </div>
      <div class="section-title">Lịch sử thi thử</div>${historyTable()}`);
    view.onclick = e => { if (e.target.closest('[data-action="start"]')) { startMock(); renderChrome('thi-thu'); viewMock(); } };
  }
  function viewMockExam() {
    const cur = ST.current;
    const items = mockItems(cur);
    const nObj = items.objective.length;
    if (cur.idx >= items.all.length) cur.idx = 0;
    const answered = it => it.rubric ? !!(cur.written[it.id] && cur.written[it.id].text && cur.written[it.id].text.trim()) : !isBlank(cur.answers[it.id]);
    function render() {
      const it = items.all[cur.idx];
      const isW = !!it.rubric;
      const body = isW
        ? `<div class="q-meta">${modBadge(it.module)}<span>${TYPE_LABEL[it.type]}</span><span class="badge soft">${it.points} điểm</span></div>
           <div class="q-body">${md(it.q)}</div>
           <textarea class="answer ${it.type === 'essay' ? 'text' : ''}" data-written="${it.id}" spellcheck="false" style="margin-top:14px"
             placeholder="${it.type === 'code' ? 'Viết code Python…' : 'Trình bày ý chính theo gạch đầu dòng…'}">${esc((cur.written[it.id] || {}).text || '')}</textarea>`
        : `<div class="q-meta">${modBadge(it.module)}<span>${esc(it.topic)}</span></div><div class="q-body">${md(it.q)}</div>
           ${renderOptions(it, it.options ? mockOrder(cur, it) : [], cur.answers[it.id], false, { noCheck: true })}`;
      const doneCount = items.all.filter(answered).length;
      const navBtn = (x, i) => `<button data-go="${i}" title="${x.rubric ? 'Bài viết' : 'Module ' + x.module}" class="${answered(x) ? 'done' : ''} ${i === cur.idx ? 'cur' : ''} ${cur.flags[x.id] ? 'flag' : ''}">${i + 1}</button>`;
      view.innerHTML = page(`
        <div class="exam-bar"><span class="timer" id="timer">${I('clock')}<span id="timerTxt">${fmtTime(cur.startedAt + cur.duration - Date.now())}</span></span>
          <span class="small muted hide-sm">Đã làm ${doneCount}/${items.all.length}</span><span class="spacer"></span>
          <button class="btn ghost sm" data-action="abandon">Hủy bài</button>
          <button class="btn primary sm" data-action="submit">${I('send')}Nộp bài</button></div>
        <div class="exam-layout">
          <div class="card q-card">
            <div class="progress"><i style="width:${pct(doneCount, items.all.length)}%"></i></div>
            <div class="q-inner">
              <div class="row" style="margin-bottom:6px"><b>Câu ${cur.idx + 1}</b><span class="muted small">/ ${items.all.length}</span><span class="spacer"></span>
                <button class="btn ghost sm" data-action="flag">${I('flag')}${cur.flags[it.id] ? 'Bỏ đánh dấu' : 'Đánh dấu'}</button></div>
              ${body}
            </div>
            <div class="q-foot"><button class="btn ghost sm" data-action="prev" ${cur.idx === 0 ? 'disabled' : ''}>${I('chevron-left')}Câu trước</button>
              <span class="spacer"></span><button class="btn sm" data-action="next" ${cur.idx === items.all.length - 1 ? 'disabled' : ''}>Câu sau${I('chevron-right')}</button></div>
          </div>
          <aside class="card exam-side">
            <div class="small muted" style="margin-bottom:8px;font-weight:550">Khách quan · 1–${nObj}</div>
            <div class="navgrid">${items.objective.map(navBtn).join('')}</div>
            <div class="small muted" style="margin:14px 0 8px;font-weight:550">Phần viết</div>
            <div class="navgrid">${items.written.map((x, k) => navBtn(x, nObj + k)).join('')}</div>
            <div class="legend"><span><i style="background:var(--surface-2)"></i>Đã làm</span><span><i style="border-color:var(--fg)"></i>Đang xem</span><span><i style="background:#f59e0b;border-color:#f59e0b;border-radius:50%"></i>Đánh dấu</span></div>
          </aside>
        </div>`);
    }
    function go(i) { cur.idx = Math.max(0, Math.min(items.all.length - 1, i)); save(); render(); window.scrollTo(0, 0); }
    function tick() {
      const left = cur.startedAt + cur.duration - Date.now();
      const t = document.getElementById('timerTxt');
      if (t) { t.textContent = fmtTime(left); document.getElementById('timer').classList.toggle('low', left < 10 * 60 * 1000); }
      if (left <= 0) { stopTimer(); submitMock(); renderChrome('thi-thu'); viewMockResult(); ask('Hết giờ! Bài đã được nộp tự động.', { alert: true, yes: 'OK' }); }
    }
    view.onclick = e => {
      const opt = e.target.closest('[data-opt]');
      if (opt) {
        const it = items.all[cur.idx];
        const v = Number(opt.dataset.opt);
        cur.answers[it.id] = cur.answers[it.id] === v ? null : v;
        save(); render(); return;
      }
      const g = e.target.closest('[data-go]');
      if (g) return go(Number(g.dataset.go));
      const a = e.target.closest('[data-action]');
      if (!a) return;
      const act = a.dataset.action;
      if (act === 'next') go(cur.idx + 1);
      if (act === 'prev') go(cur.idx - 1);
      if (act === 'flag') { const id = items.all[cur.idx].id; cur.flags[id] = !cur.flags[id]; save(); render(); }
      if (act === 'submit') {
        const left = items.all.filter(it => !answered(it)).length;
        ask(left ? `Còn ${left} câu chưa làm. Nộp bài luôn?` : 'Nộp bài?', { yes: 'Nộp bài' }).then(ok => {
          if (ok && ST.current === cur && !cur.submitted) { stopTimer(); submitMock(); renderChrome('thi-thu'); viewMockResult(); }
        });
      }
      if (act === 'abandon') {
        ask('Hủy bài thi này? Bài làm sẽ không được lưu.', { yes: 'Hủy bài', no: 'Làm tiếp' }).then(ok => {
          if (ok && ST.current === cur && !cur.submitted) { stopTimer(); ST.current = null; save(); renderChrome('thi-thu'); viewMockStart(); }
        });
      }
    };
    view.oninput = e => {
      const it = items.all[cur.idx];
      if (e.target.dataset.num) { cur.answers[it.id] = e.target.value; save(); }
      if (e.target.dataset.written) { cur.written[it.id] = { text: e.target.value }; save(); }
    };
    render();
    timer = setInterval(tick, 1000);
  }
  function viewMockResult(onlyWrong) {
    const cur = ST.current;
    const items = mockItems(cur);
    const hist = ST.mocks[cur.historyIdx];
    function sync() {
      const s = computeMock(cur);
      if (hist) {
        hist.written = s.written; hist.total = s.total;
        hist.writtenGraded = items.written.every(e => cur.written[e.id] && cur.written[e.id].graded);
      }
      save();
      return s;
    }
    const s = sync();
    view.innerHTML = page(`
      ${head('Kết quả thi thử', cur.submittedAt ? `Nộp lúc ${fmtDate(cur.submittedAt)} · làm trong ${Math.round((cur.submittedAt - cur.startedAt) / 60000)} phút` : '', `${I('trophy')}Thi thử`)}
      <div class="card score-hero">
        <div class="ring" id="ring" style="--p:${s.total}"><div><div><b id="total">${s.total}</b><small>/ 100 điểm</small></div></div></div>
        <div class="bars">
          ${MKEYS.map(m => `<div class="bar-row"><span><i class="dot ${m}"></i> Module ${m}</span><div class="progress ${m}"><i style="width:${s.perModule[m] * 10}%"></i></div><span class="v">${s.perModule[m]}/10</span></div>`).join('')}
        </div>
        <div style="min-width:170px">
          <div class="small muted">Khách quan</div><div style="font-weight:700;font-size:1.2rem">${s.objective}<span class="small muted">/80</span></div>
          <div class="small muted" style="margin-bottom:8px">${s.correct} đúng · ${s.wrong} sai · ${s.blank} trống</div>
          <div class="small muted">Phần viết (tự chấm)</div><div style="font-weight:700;font-size:1.2rem"><span id="wscore">${s.written}</span><span class="small muted">/20</span></div>
        </div>
      </div>
      <div class="row" style="margin:14px 0 0"><button class="btn primary" data-action="new">${I('rotate-ccw')}Làm đề mới</button><a class="btn" href="#/on-sai">Ôn câu sai</a></div>
      <div class="section-title">Chấm phần viết</div>
      ${items.written.map(e => {
        const w = cur.written[e.id] || (cur.written[e.id] = { text: '', checks: [] });
        w.checks = w.checks || [];
        return `<div class="card"><div class="q-inner">
          <div class="q-meta">${modBadge(e.module)}<span>${TYPE_LABEL[e.type]}</span><span class="spacer"></span><span class="score-chip"><span data-ws="${e.id}">${writtenSelf(cur, e)}</span><small>/${e.points}</small></span></div>
          <div class="q-body">${md(e.q)}</div>
          <div class="section-title" style="font-size:.9rem">Bài làm của bạn</div><pre><code>${esc(w.text || '(bỏ trống)')}</code></pre>
          <div class="section-title" style="font-size:.9rem">Tick các ý bạn đã có</div>
          <ul class="rubric">${e.rubric.map((r, i) => `<li><label><input type="checkbox" class="check" data-wid="${e.id}" data-check="${i}" ${w.checks.includes(i) ? 'checked' : ''}>
            <span>${md(r.c)}</span><span class="pts">+${r.p}</span></label></li>`).join('')}</ul>
          <details style="margin-top:10px"><summary>${I('eye')}Xem đáp án mẫu</summary><div class="model" style="margin-top:10px">${md(e.model)}</div></details>
        </div></div>`;
      }).join('')}
      <div class="section-title">Xem lại phần khách quan<span class="spacer"></span>
        <label class="small row" style="font-weight:500;cursor:pointer"><input type="checkbox" class="check" id="onlyWrong" ${onlyWrong ? 'checked' : ''}>Chỉ câu sai / bỏ trống</label></div>
      ${items.objective.map((q, i) => {
        const a = cur.answers[q.id];
        if (onlyWrong && gradeObjective(q, a)) return '';
        return `<div class="card q-card"><div class="q-inner">${qMeta(q, `<span class="small muted">Câu ${i + 1}</span>`)}<div class="q-body">${md(q.q)}</div>
          ${renderOptions(q, q.options ? mockOrder(cur, q) : [], a, true)}${renderExplain(q, a)}</div></div>`;
      }).join('')}`);
    view.onchange = e => {
      if (e.target.id === 'onlyWrong') return viewMockResult(e.target.checked);
      const c = e.target.closest('[data-check]');
      if (!c) return;
      const w = cur.written[c.dataset.wid];
      const i = Number(c.dataset.check);
      w.checks = w.checks.filter(x => x !== i);
      if (c.checked) w.checks.push(i);
      w.graded = true;
      const s2 = sync();
      view.querySelector(`[data-ws="${c.dataset.wid}"]`).textContent = writtenSelf(cur, eById[c.dataset.wid]);
      $('#wscore').textContent = s2.written;
      $('#total').textContent = s2.total;
      $('#ring').style.setProperty('--p', s2.total);
    };
    view.onclick = e => {
      if (e.target.closest('[data-action="new"]')) {
        const fresh = () => { ST.current = null; save(); renderChrome('thi-thu'); viewMockStart(); };
        if (hist && !hist.writtenGraded) ask('Bạn chưa chấm xong phần viết. Vẫn làm đề mới?', { yes: 'Làm đề mới' }).then(ok => { if (ok && ST.current === cur) fresh(); });
        else fresh();
      }
    };
  }

  route();
})();
