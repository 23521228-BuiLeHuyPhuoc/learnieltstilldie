/* Trạm học: giao diện. Router theo hash, dữ liệu và AI đi qua server chạy trên máy (server/server.js). */
(function () {
  'use strict';
  const C = window.Core;
  const I = window.icon || (() => '');
  const view = document.getElementById('view');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('backdrop');
  const banner = document.getElementById('banner');
  const toasts = document.getElementById('toasts');

  // ---------------- Tiện ích ----------------
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl2br = s => esc(s).replace(/\n/g, '<br>');
  const $ = sel => view.querySelector(sel);
  const $$ = sel => Array.from(view.querySelectorAll(sel));
  const fmtTime = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const fmtDate = ts => { const d = new Date(ts); return d.toLocaleDateString('vi-VN') + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); };
  const viDate = k => String(k || '').split('-').reverse().join('/');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const round1 = x => Math.round(x * 10) / 10;

  // ---------------- API ----------------
  async function api(p, method, body) {
    const r = await fetch('/api' + p, { method: method || 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    let j = {};
    try { j = await r.json(); } catch (e) { /* không có JSON */ }
    if (!r.ok) throw Object.assign(new Error(j.error || 'Lỗi ' + r.status), { code: j.code });
    return j;
  }
  const runAI = (task, input) => api('/ai/run', 'POST', { task, input }).then(j => j.result);

  // ---------------- Dữ liệu ----------------
  let S = null, V = [], SET = {}, CARDS = { tracks: {}, cards: [] };
  const blankState = () => ({ v: 1, xp: 0, days: {}, streak: null, thesis: [], thesisRun: null, attempts: [], interviews: [], concepts: {}, recurring: {}, best: {}, askedQs: {}, ivCfg: null });
  let saveTimer = null, vocabTimer = null;
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => api('/state', 'PUT', { state: S }).catch(e => toast('Không lưu được tiến độ: ' + e.message, 'bad')), 300); }
  function saveVocab() { clearTimeout(vocabTimer); vocabTimer = setTimeout(() => api('/vocab', 'PUT', { vocab: V }).catch(e => toast('Không lưu được từ vựng: ' + e.message, 'bad')), 300); }
  const today = () => C.dayKey();

  function ensureDay() {
    const k = today();
    if (!S.days[k]) { S.days[k] = { quests: C.makeQuests(k, { dueCount: C.dueList(V, k).length }), rerolled: false, full: false, xp: 0 }; save(); }
    return S.days[k];
  }
  function addXp(n) { S.xp += n; const d = ensureDay(); d.xp = (d.xp || 0) + n; }
  function gain(n, why) { if (!n) return; addXp(n); save(); renderTop(); if (why) toast('+' + n + ' XP · ' + why, 'xp'); }
  function progress(kind, amount) {
    const k = today();
    const r = C.applyEvent(ensureDay(), kind, amount || 1);
    S.days[k] = r.day;
    S.streak = C.touchStreak(S.streak, k);
    r.completed.forEach(q => { addXp(q.xp); toast('Xong nhiệm vụ: ' + q.label + ' · +' + q.xp + ' XP', 'quest'); });
    if (r.fullDay) { addXp(C.XP.full_day); toast('Ngày trọn vẹn! +' + C.XP.full_day + ' XP', 'quest'); celebrate(); }
    save(); renderTop();
  }
  function reviewWord(id, ok) {
    const i = V.findIndex(x => x.id === id);
    if (i < 0) return;
    V[i] = C.review(V[i], ok, today());
    saveVocab();
  }
  function topRecurring() { return Object.entries(S.recurring || {}).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]); }

  // ---------------- Thông báo, hiệu ứng, âm thanh ----------------
  function toast(msg, kind) {
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    toasts.appendChild(el);
    setTimeout(() => el.classList.add('out'), 3400);
    setTimeout(() => el.remove(), 3900);
  }
  function celebrate() {
    const box = document.createElement('div');
    box.className = 'burst';
    const em = Array.from('🎉✨🔥⭐🎯💪🏆');
    for (let i = 0; i < 22; i++) {
      const s = document.createElement('span');
      s.textContent = em[i % em.length];
      s.style.left = (10 + Math.random() * 80) + '%';
      s.style.animationDelay = (Math.random() * 0.4) + 's';
      s.style.fontSize = (18 + Math.random() * 18) + 'px';
      box.appendChild(s);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2600);
  }
  function tone(freq, dur, vol) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.start(); o.stop(ctx.currentTime + dur);
      setTimeout(() => ctx.close(), (dur + 0.2) * 1000);
    } catch (e) { /* không có âm thanh */ }
  }
  const beep = () => tone(880, 0.5);
  const beepShort = () => tone(660, 0.18);
  function notify(title, body) { try { if (window.Notification && Notification.permission === 'granted') new Notification(title, { body }); } catch (e) { /* bỏ qua */ } }

  // ---------------- Giọng nói ----------------
  let voices = [];
  function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function speak(text, opts) {
    const o = opts || {};
    return new Promise(res => {
      if (!window.speechSynthesis || !text) return res();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = o.lang || 'en-US'; u.rate = o.rate || 0.95;
      const v = voices.find(x => x.lang === u.lang && /natural|online/i.test(x.name)) || voices.find(x => x.lang === u.lang) || voices.find(x => x.lang && x.lang.slice(0, 2) === u.lang.slice(0, 2));
      if (v) u.voice = v;
      let done = false;
      const fin = () => { if (!done) { done = true; res(); } };
      u.onend = fin; u.onerror = fin;
      setTimeout(fin, Math.max(5000, text.length * 110));
      speechSynthesis.speak(u);
    });
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function makeRecognizer(lang, onUpdate) {
    if (!SR) return null;
    let rec = null, finalText = '', interim = '', active = false;
    function startOne() {
      rec = new SR();
      rec.lang = lang; rec.continuous = true; rec.interimResults = true;
      rec.onresult = e => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript.trim() + ' ';
          else interim += r[0].transcript;
        }
        if (onUpdate) onUpdate((finalText + interim).trim());
      };
      rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { active = false; toast('Trình duyệt chưa cho dùng micro', 'bad'); } };
      rec.onend = () => { if (active) { try { startOne(); } catch (err) { /* bỏ qua */ } } };
      try { rec.start(); } catch (e) { /* đang chạy */ }
    }
    return {
      start() { active = true; finalText = ''; interim = ''; startOne(); },
      stop() {
        active = false;
        return new Promise(res => {
          let done = false;
          const fin = () => { if (!done) { done = true; res((finalText + ' ' + interim).trim()); } };
          if (!rec) return fin();
          rec.onend = fin;
          try { rec.stop(); } catch (e) { fin(); }
          setTimeout(fin, 1500);
        });
      },
    };
  }
  async function makeRecorder() {
    if (!navigator.mediaDevices || !window.MediaRecorder) return null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      let chunks = [];
      mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      return {
        start() { chunks = []; try { mr.start(); } catch (e) { /* bỏ qua */ } },
        stop() {
          return new Promise(res => {
            if (mr.state === 'inactive') return res(null);
            mr.onstop = () => { const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); res({ blob, url: URL.createObjectURL(blob) }); };
            mr.stop();
          });
        },
        close() { try { if (mr.state !== 'inactive') mr.stop(); } catch (e) { /* bỏ qua */ } stream.getTracks().forEach(t => t.stop()); },
      };
    } catch (e) { toast('Không mở được micro: ' + e.message, 'bad'); return null; }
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

  const thesisLeft = () => (S && S.thesisRun ? S.thesisRun.start + S.thesisRun.min * 60000 - Date.now() : 0);
  function renderTop() {
    if (!S) return;
    const lv = C.levelInfo(S.xp);
    const st = C.streakNow(S.streak, today());
    document.getElementById('topStats').innerHTML =
      (S.thesisRun ? `<a class="pill thesis-pill" href="#/" title="Phiên khóa luận đang chạy">${I('timer')}<b data-thesis-left>${fmtTime(thesisLeft())}</b></a>` : '') +
      `<span class="pill" title="Chuỗi ngày học · ${st.shields} khiên tuần này">${I('flame')}<b>${st.count}</b><span class="hide-sm">ngày</span>${st.shields ? `<span class="shield-mini">${I('shield')}${st.shields}</span>` : ''}</span>` +
      `<span class="pill" title="${S.xp} XP">${I('zap')}<span>Cấp <b>${lv.level}</b></span><span class="lvbar hide-sm"><i style="width:${lv.pct}%"></i></span></span>`;
  }
  function renderSidebar(active) {
    const due = C.dueList(V, today()).length;
    const item = (href, key, ic, label, count) => `<a class="nav-item ${active === key ? 'active' : ''}" href="${href}">${I(ic)}<span>${label}</span>${count ? `<span class="count">${count}</span>` : ''}</a>`;
    sidebar.innerHTML = `
      <div class="nav-label">Hôm nay</div>
      ${item('#/', 'home', 'house', 'Nhiệm vụ hôm nay')}
      <div class="nav-label">Học</div>
      ${item('#/tu-vung', 'tu-vung', 'layers', 'Từ vựng', due)}
      ${item('#/toeic', 'toeic', 'mic', 'TOEIC Speaking & Writing')}
      ${item('#/phong-van', 'phong-van', 'message-square', 'Phòng phỏng vấn')}
      <div class="nav-label">Khác</div>
      ${item('#/lich-su', 'lich-su', 'history', 'Lịch sử')}
      ${item('#/cai-dat', 'cai-dat', 'settings-2', 'Cài đặt')}
      <a class="nav-item" href="archive/dgnl/index.html" target="_blank" rel="noopener">${I('archive')}<span>Lưu trữ ĐGNL</span>${I('external-link')}</a>
      <div class="sidebar-note">Câu hỏi do AI soạn mới mỗi lần. Thấy sai thì bấm <b>Báo sai</b>. Dữ liệu lưu ở <code>data/user</code> trên máy bạn.</div>`;
  }

  // ---------------- Trạng thái AI ----------------
  const KIND_VI = { vocab_quiz: 'soạn câu từ vựng', s_q11: 'soạn đề Speaking Q11', s_q57: 'soạn đề Speaking Q5–7', s_q12: 'soạn đoạn đọc Q1–2', s_q810: 'soạn đề Speaking Q8–10', w_email: 'soạn đề email', w_essay: 'soạn đề bài luận', word_fill: 'điền từ mới', grade_sentence: 'chấm câu', grade_writing: 'chấm Writing', grade_speaking: 'chấm Speaking', interview_ask: 'nghĩ câu hỏi', interview_reply: 'nghe câu trả lời', interview_ask_project: 'đọc code và nghĩ câu hỏi', interview_reply_project: 'nghe câu trả lời về dự án', interview_summary: 'tổng kết phỏng vấn' };
  let aiInfo = null;
  function paintAi(j) {
    const el = document.getElementById('aiStatus');
    if (!j) { el.innerHTML = `<span class="pill ai bad">${I('circle-alert')}<span class="hide-sm">Mất kết nối server</span></span>`; return; }
    const a = j.ai;
    let cls = 'ok', txt = 'AI sẵn sàng';
    if (a.state === 'busy') { cls = 'busy'; txt = 'AI đang ' + (KIND_VI[a.running && a.running.kind] || 'làm việc') + (a.queued.length ? ' (+' + a.queued.length + ')' : ''); }
    else if (a.state === 'het_luot') { cls = 'bad'; txt = 'Hết lượt AI'; }
    else if (a.state === 'missing') { cls = 'bad'; txt = 'Không thấy agy'; }
    el.innerHTML = `<span class="pill ai ${cls}" title="${esc(a.lastError || txt)}"><span class="aidot"></span><span class="hide-sm">${esc(txt)}</span></span>`;
    if (a.state === 'het_luot') banner.innerHTML = `<div class="banner bad">${I('circle-alert')}<span>Tài khoản Antigravity này hết lượt. Đổi tài khoản trong Antigravity rồi bấm Thử lại. Câu đã soạn sẵn vẫn chơi bình thường.</span><button class="btn sm" id="aiRetry">Thử lại</button></div>`;
    else if (a.state === 'missing') banner.innerHTML = `<div class="banner bad">${I('circle-alert')}<span>${esc(a.lastError)}</span><a class="btn sm" href="#/cai-dat">Mở Cài đặt</a></div>`;
    else banner.innerHTML = '';
    const rb = document.getElementById('aiRetry');
    if (rb) rb.onclick = () => api('/ai/retry', 'POST').then(() => api('/ai/status')).then(paintAi).catch(() => {});
  }
  async function pollAi() {
    try { const j = await api('/ai/status'); aiInfo = j.ai; paintAi(j); } catch (e) { aiInfo = null; paintAi(null); }
    setTimeout(pollAi, aiInfo && (aiInfo.state === 'busy' || aiInfo.queued.length) ? 2500 : 6000);
  }

  // ---------------- Router ----------------
  let cleanups = [];
  const onCleanup = f => cleanups.push(f);
  function every(ms, f) { const t = setInterval(f, ms); onCleanup(() => clearInterval(t)); return t; }
  function later(ms, f) { const t = setTimeout(f, ms); onCleanup(() => clearTimeout(t)); return t; }
  let animateNext = true;
  const page = (html, cls) => { const a = animateNext ? ' animate' : ''; animateNext = false; return `<div class="page ${cls || ''}${a}">${html}</div>`; };
  const head = (title, desc, eyebrow) => `<div class="page-head">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>${desc ? `<p>${desc}</p>` : ''}</div>`;

  function route() {
    cleanups.forEach(f => { try { f(); } catch (e) { /* bỏ qua */ } });
    cleanups = [];
    document.onkeydown = null; view.onclick = null; view.oninput = null; view.onchange = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
    const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    animateNext = true;
    renderSidebar(parts[0] || 'home');
    closeMenu();
    window.scrollTo(0, 0);
    renderTop();
    switch (parts[0]) {
      case 'tu-vung': return parts[1] ? viewGame(parts[1]) : viewVocab();
      case 'toeic': return parts[1] ? viewTask(parts[1]) : viewToeic();
      case 'lich-su': return parts[1] ? viewAttempt(parts[1]) : viewHistory();
      case 'phong-van': return viewInterview();
      case 'cai-dat': return viewSettings();
      default: return viewToday();
    }
  }

  async function report(item, note) {
    const n = note !== undefined ? note : prompt('Chỗ này sai ở đâu? (ghi ngắn, có thể để trống)');
    if (n === null) return;
    try { await api('/report', 'POST', { item, note: n, page: location.hash }); toast('Đã ghi lại để sửa. Cảm ơn bạn!', 'ok'); }
    catch (e) { toast('Không gửi được: ' + e.message, 'bad'); }
  }
  function showError(e, retry, extra) {
    const out = e.code === 'het_luot';
    view.innerHTML = page(`<div class="card card-pad center-col">${I('circle-alert', 'i-lg')}<h3>${out ? 'Tài khoản Antigravity hết lượt' : 'AI chưa làm được'}</h3><p class="muted">${out ? 'Đổi sang tài khoản khác trong Antigravity rồi bấm Thử lại.' : esc(e.message)}</p>${extra ? `<p class="small muted">${esc(extra)}</p>` : ''}<div class="row center"><button class="btn primary" data-act="retry">${I('rotate-ccw')}Thử lại</button><a class="btn" href="#/">Về Hôm nay</a></div></div>`);
    view.onclick = ev => { if (ev.target.closest('[data-act="retry"]')) { (out ? api('/ai/retry', 'POST') : Promise.resolve()).catch(() => {}).then(retry); } };
  }

  // ---------------- Khóa luận: phiên tập trung ----------------
  function startThesis(min) {
    if (window.Notification && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) { /* bỏ qua */ } }
    S.thesisRun = { start: Date.now(), min: min || 50 };
    save(); route();
  }
  function finishThesis(minutes, auto) {
    S.thesis.push({ t: Date.now(), min: Math.round(minutes) });
    S.thesisRun = null;
    gain(C.XP.thesis, 'phiên khóa luận');
    progress('thesis', 1);
    if (auto) { beep(); notify('Hết phiên khóa luận 50 phút', 'Nghỉ 10 phút rồi làm tiếp nhé!'); toast('Hết phiên 50 phút. Nghỉ 10 phút nhé!', 'quest'); }
    if (location.hash === '' || location.hash === '#/' || location.hash === '#') route();
  }
  function stopThesisEarly() {
    const el = (Date.now() - S.thesisRun.start) / 60000;
    if (el >= 25) return finishThesis(el, false);
    if (!confirm('Phiên mới được ' + Math.floor(el) + ' phút, dưới 25 phút nên không tính. Vẫn dừng?')) return;
    S.thesisRun = null; save(); route();
  }
  setInterval(() => {
    if (!S || !S.thesisRun) return;
    const left = thesisLeft();
    if (left <= 0) return finishThesis(S.thesisRun.min, true);
    document.querySelectorAll('[data-thesis-left]').forEach(el => { el.textContent = fmtTime(left); });
  }, 1000);

  // ================= HÔM NAY =================
  function viewToday() {
    const k = today();
    const d = ensureDay();
    const lv = C.levelInfo(S.xp);
    const st = C.streakNow(S.streak, k);
    const vs = C.vocabStats(V, k);
    const toe = C.toeicReadiness(V, S.attempts);
    const dT = C.diffDays(k, SET.toeicDate), dK = C.diffDays(k, SET.thesisDate);
    const hours = S.thesis.reduce((a, x) => a + (x.min || 0), 0) / 60;
    const target = Number(SET.thesisTargetHours) || 40;
    const hp = Math.min(100, Math.round((100 * hours) / target));
    const hr = new Date().getHours();
    const hello = hr < 11 ? 'Chào buổi sáng' : hr < 14 ? 'Chào buổi trưa' : hr < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    const doneN = d.quests.filter(q => q.done).length;
    const run = S.thesisRun;
    const quests = d.quests.map(q => `
      <div class="quest ${q.done ? 'done' : ''}">
        <span class="qcheck">${q.done ? I('check') : ''}</span>
        <div class="qbody"><b>${esc(q.label)}</b><div class="progress thin"><i style="width:${Math.round((100 * q.progress) / q.target)}%"></i></div></div>
        <span class="qnum">${q.progress}/${q.target}</span>
        <span class="badge soft">+${q.xp} XP</span>
        ${q.done ? '' : q.kind === 'thesis' ? (run ? '' : `<button class="btn sm" data-act="thesis-start">${I('play')}Bắt đầu</button>`) : `<a class="btn sm" href="${q.href}">Đi${I('arrow-right')}</a>`}
        ${!q.done && !d.rerolled ? `<button class="btn sm ghost" data-reroll="${q.id}" title="Đổi việc này (mỗi ngày 1 lần)">${I('shuffle')}</button>` : ''}
      </div>`).join('');
    view.innerHTML = page(`
      ${head(hello + '!', doneN === 4 ? 'Hôm nay trọn vẹn rồi. Nghỉ ngơi, hoặc chơi thêm vài ván cho vui.' : `Hôm nay chỉ cần xong ${4 - doneN} việc nữa. Từng việc một thôi.`, new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' }))}
      <div class="grid cols-3">
        <div class="card stat"><div class="k">${I('zap')}Cấp ${lv.level}</div><div class="v">${S.xp.toLocaleString('vi-VN')} <small>XP</small></div><div class="progress thin" style="margin-top:8px"><i style="width:${lv.pct}%"></i></div><div class="s">Còn ${lv.need - lv.into} XP lên cấp ${lv.level + 1}</div></div>
        <div class="card stat"><div class="k">${I('flame')}Chuỗi ngày</div><div class="v">${st.count} <small>ngày</small></div><div class="s">${st.shields} khiên tuần này${st.atRisk ? ' · <b>làm 1 việc hôm nay để giữ chuỗi</b>' : ''}</div></div>
        <div class="card stat"><div class="k">${I('layers')}Từ đến hạn</div><div class="v">${vs.due} <small>/ ${vs.total}</small></div><div class="s">${vs.mastered} từ đã thuộc (hộp 4–5)</div></div>
      </div>
      <div class="section-title">${I('list-checks')}Nhiệm vụ hôm nay <span class="spacer"></span><span class="small muted">${doneN}/4${d.rerolled ? ' · đã đổi 1 việc' : ' · được đổi 1 việc'}</span></div>
      <div class="card quests">${quests}</div>
      <div class="section-title">${I('swords')}Boss</div>
      <div class="grid cols-2">
        <div class="card boss"><div class="boss-head"><b>Boss TOEIC S&W</b><span class="badge ${dT <= 7 ? 'bad' : ''}">còn ${dT} ngày</span></div>
          <div class="hpbar"><i style="width:${toe.pct}%"></i><span>Sẵn sàng ${toe.pct}%</span></div>
          <div class="small muted">Từ thuộc ${Math.round(toe.parts.vocab * 100)}% · Speaking ${toe.sp}/30 · Writing ${toe.wr}/20</div>
          <div class="row" style="margin-top:12px"><a class="btn sm primary" href="#/toeic">${I('mic')}Luyện ngay</a></div></div>
        <div class="card boss"><div class="boss-head"><b>Boss Khóa luận</b><span class="badge ${dK <= 7 ? 'bad' : ''}">còn ${dK} ngày</span></div>
          <div class="hpbar thesis"><i style="width:${hp}%"></i><span>${hours.toFixed(1)} / ${target} giờ</span></div>
          <div class="small muted">Làm khóa luận ở repo KLTN, còn ở đây bấm giờ phiên tập trung 50 phút.</div>
          <div class="row" style="margin-top:12px">${run ? `<span class="timer">${I('timer')}<b data-thesis-left>${fmtTime(thesisLeft())}</b></span><button class="btn sm" data-act="thesis-stop">${I('square')}Kết thúc</button>` : `<button class="btn sm primary" data-act="thesis-start">${I('play')}Bắt đầu phiên 50 phút</button><button class="btn sm ghost" data-act="thesis-log">Đã làm 1 phiên (ghi tay)</button>`}</div></div>
      </div>`);
    view.onclick = e => {
      const b = e.target.closest('[data-act],[data-reroll]');
      if (!b) return;
      if (b.dataset.reroll) { S.days[k] = C.rerollQuest(S.days[k], b.dataset.reroll); save(); return route(); }
      const a = b.dataset.act;
      if (a === 'thesis-start') startThesis(50);
      if (a === 'thesis-stop') stopThesisEarly();
      if (a === 'thesis-log' && confirm('Ghi nhận 1 phiên khóa luận 50 phút bạn đã làm?')) finishThesis(50, false);
    };
  }

  // ================= TỪ VỰNG =================
  function viewVocab() {
    const k = today();
    const vs = C.vocabStats(V, k);
    api('/buffer/warm', 'POST', { kinds: ['vocab_quiz'] }).catch(() => {});
    const games = [
      ['lat-the', 'layers', 'Lật thẻ', 'Xem từ, tự nhớ nghĩa rồi lật. Ôn đúng các từ đến hạn.', 'Không cần AI'],
      ['dau-nhanh', 'zap', 'Đấu nhanh 60 giây', 'Điền từ vào câu kiểu TOEIC Part 5. Đúng liên tiếp để nhân điểm.', 'AI soạn câu mới'],
      ['ghep-cap', 'shuffle', 'Ghép cặp', '6 từ, 6 nghĩa, ghép càng nhanh càng tốt. 3 ván.', 'Không cần AI'],
      ['nghe-go', 'headphones', 'Nghe rồi gõ', 'Máy đọc từ, bạn gõ lại cho đúng chính tả.', 'Không cần AI'],
      ['boss', 'swords', 'Boss từ khó', 'Những từ bạn sai nhiều nhất thành con boss. Đúng thì trừ máu, sai thì boss hồi máu.', 'Không cần AI'],
      ['dat-cau', 'pen-line', 'Đặt câu', 'Viết một câu tiếng Anh với từ đến hạn, AI chấm và sửa. Luyện luôn Writing Q1–5.', 'AI chấm câu'],
    ];
    const maxBox = Math.max(1, ...vs.boxes.slice(1));
    view.innerHTML = page(`
      ${head('Từ vựng', 'Mỗi từ được ôn lại theo kiểu lặp lại ngắt quãng: nhớ thì lâu mới hỏi lại, quên thì mai hỏi tiếp. Chơi game nào cũng tính.', 'Học')}
      <div class="grid cols-3">
        <div class="card stat"><div class="k">${I('book-open')}Tổng số từ</div><div class="v">${vs.total}</div><div class="s">Nhập từ sheet "HỌC tiếng anhhh"</div></div>
        <div class="card stat"><div class="k">${I('clock')}Đến hạn hôm nay</div><div class="v">${vs.due}</div><div class="s">Ưu tiên ôn trong mọi game</div></div>
        <div class="card stat"><div class="k">${I('trophy')}Đã thuộc</div><div class="v">${vs.mastered}</div>
          <div class="boxes">${[1, 2, 3, 4, 5].map(b => `<div title="Hộp ${b}: ${vs.boxes[b]} từ"><i class="b${b}" style="height:${Math.max(4, Math.round((40 * vs.boxes[b]) / maxBox))}px"></i><span>${b}</span></div>`).join('')}</div></div>
      </div>
      <div class="section-title">${I('swords')}Chọn game</div>
      <div class="grid cols-2">${games.map(g => `<a class="card game-card" href="#/tu-vung/${g[0]}"><span class="gicon">${I(g[1], 'i-lg')}</span><div><b>${g[2]}</b><p>${g[3]}</p><span class="badge soft">${g[4]}</span>${g[0] === 'dau-nhanh' ? ' <span class="badge soft" data-qcount>…</span>' : ''}</div></a>`).join('')}</div>
      <div class="section-title">${I('plus')}Thêm từ mới</div>
      <div class="card card-pad"><form class="row" id="addForm"><input class="input" name="word" placeholder="Từ hoặc cụm từ tiếng Anh" required style="flex:2;min-width:180px"><input class="input" name="hint" placeholder="Nghĩa (không bắt buộc)" style="flex:2;min-width:160px"><button class="btn primary">${I('sparkles')}Thêm, AI điền giúp</button></form>
        <div class="small muted" style="margin-top:8px">AI tự điền phiên âm, từ loại, nghĩa và 2 câu ví dụ. Từ mới vào hộp 1 và được hỏi ngay hôm nay.</div></div>
      <div class="section-title">${I('book-open')}Sổ từ <span class="spacer"></span><input class="input sm-input" id="q" placeholder="Tìm từ hoặc nghĩa…"></div>
      <div class="card" id="wordList"></div>`);
    renderWordList('');
    api('/buffer/status').then(st => { const el = $('[data-qcount]'); if (el) el.textContent = st.vocab_quiz.count + ' câu AI sẵn' + (st.vocab_quiz.pending ? ' · đang soạn thêm' : ''); }).catch(() => {});
    view.oninput = e => { if (e.target.id === 'q') renderWordList(e.target.value); };
    $('#addForm').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); addWord(String(f.get('word')).trim(), String(f.get('hint')).trim()); e.target.reset(); };
    view.onclick = e => {
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const del = e.target.closest('[data-del]');
      if (del && confirm('Xóa từ này khỏi sổ?')) { V = V.filter(w => w.id !== del.dataset.del); saveVocab(); renderWordList($('#q').value); }
    };
  }
  function renderWordList(q) {
    const el = $('#wordList');
    if (!el) return;
    const n = String(q || '').toLowerCase().trim();
    const list = V.filter(w => !n || w.word.toLowerCase().includes(n) || String(w.meaning).toLowerCase().includes(n));
    const k = today();
    const shown = list.slice(0, 60);
    el.innerHTML = shown.length
      ? shown.map(w => `<div class="list-row word-row"><button class="icon-btn" data-say="${esc(w.word)}" title="Nghe">${I('volume-2')}</button><div class="title"><b>${esc(w.word)} <span class="muted small">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</span></b><span>${esc(w.meaning)}${w.pending ? ' · <i>AI đang điền…</i>' : ''}</span></div><span class="badge boxb b${w.box}">Hộp ${w.box}</span><span class="small muted hide-sm due">${w.due <= k ? 'đến hạn' : 'ôn ' + viDate(w.due).slice(0, 5)}</span><button class="icon-btn" data-del="${esc(w.id)}" title="Xóa">${I('trash-2')}</button></div>`).join('') +
        (list.length > 60 ? `<div class="empty small">Còn ${list.length - 60} từ nữa, gõ để tìm.</div>` : '')
      : '<div class="empty">Không có từ nào khớp.</div>';
  }
  async function addWord(word, hint) {
    if (!word) return;
    const k = today();
    const id = C.wordId(word, '') + '_' + uid().slice(-5);
    V.unshift({ id, word, ipa: '', pos: '', meaning: hint || '', examples: [], box: 1, due: k, n: 0, ok: 0, lapses: 0, added: k, src: 'me', pending: true });
    saveVocab();
    renderWordList($('#q') ? $('#q').value : '');
    toast('Đã thêm "' + word + '". AI đang điền thông tin…');
    try {
      const r = await runAI('word_fill', { word, hint });
      const cur = V.find(x => x.id === id);
      if (cur) {
        Object.assign(cur, { word: r.word || word, ipa: r.ipa || '', pos: C.normPos(r.pos), meaning: hint || r.meaning, examples: (r.examples || []).slice(0, 3), pending: false });
        saveVocab();
        toast('AI đã điền xong "' + cur.word + '"', 'ok');
      }
    } catch (e) {
      const cur = V.find(x => x.id === id);
      if (cur) { cur.pending = false; saveVocab(); }
      toast('AI chưa điền được: ' + e.message, 'bad');
    }
    if ($('#wordList')) renderWordList($('#q') ? $('#q').value : '');
  }

  // ---------------- Game ----------------
  const gameHead = (title, a, b, back) => `<div class="game-head"><a class="btn ghost sm" href="${back || '#/tu-vung'}">${I('chevron-left')}${back ? 'Quay lại' : 'Từ vựng'}</a><b>${title}</b><span class="spacer"></span>${a ? `<span class="pill">${a}</span>` : ''}${b ? `<span class="pill">${b}</span>` : ''}</div>`;
  const gameEnd = (title, stats, extra) => `<div class="card card-pad center-col endcard"><div class="big-emoji">🏁</div><h2>${title}</h2><div class="endstats">${stats.map(s => `<div><b>${s[1]}</b><span>${s[0]}</span></div>`).join('')}</div>${extra || ''}<div class="row center"><button class="btn primary" data-act="again">${I('rotate-ccw')}Chơi lại</button><a class="btn" href="#/tu-vung">Về Từ vựng</a><a class="btn ghost" href="#/">Hôm nay</a></div></div>`;
  function noWords() { view.innerHTML = page(`<div class="card card-pad empty">Chưa có từ nào. Thêm từ ở trang Từ vựng trước nhé.</div>`); }
  function viewGame(name) {
    if (!V.length) return noWords();
    if (name === 'lat-the') return gameFlash();
    if (name === 'dau-nhanh') return gameQuick();
    if (name === 'ghep-cap') return gameMatch();
    if (name === 'nghe-go') return gameDictation();
    if (name === 'boss') return gameBoss();
    if (name === 'dat-cau') return gameSentence();
    return viewVocab();
  }

  function gameFlash() {
    const k = today();
    const queue = C.pickWords(V, k, 20).map(w => ({ id: w.id, again: false }));
    let i = 0, flipped = false, ok = 0, fail = 0, xp = 0;
    const word = () => V.find(w => w.id === queue[i].id);
    function render() {
      if (i >= queue.length) return end();
      const w = word();
      view.innerHTML = page(`
        ${gameHead('Lật thẻ', (i + 1) + '/' + queue.length, 'Nhớ ' + ok + ' · Quên ' + fail)}
        <div class="flash ${flipped ? 'flipped' : ''}" id="card">
          <div class="face front"><div class="fw">${esc(w.word)}</div><div class="muted">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</div>${queue[i].again ? '<span class="badge soft">ôn lại</span>' : ''}<div class="small muted hint-line">Bấm vào thẻ hoặc phím Space để lật</div></div>
          <div class="face back"><div class="fw sm">${esc(w.word)}</div><div class="meaning">${esc(w.meaning)}</div>${(w.examples || []).slice(0, 2).map(x => `<div class="ex">${esc(x.en)}${x.vi ? `<span>${esc(x.vi)}</span>` : ''}</div>`).join('')}</div>
        </div>
        <div class="row center" style="margin-top:18px">
          <button class="btn" data-say="${esc(w.word)}">${I('volume-2')}Nghe</button>
          ${flipped ? `<button class="btn danger" data-ans="0">${I('x')}Quên <kbd>1</kbd></button><button class="btn primary" data-ans="1">${I('check')}Nhớ <kbd>2</kbd></button>` : `<button class="btn primary" data-flip>Lật thẻ <kbd>Space</kbd></button>`}
        </div>`, 'game');
    }
    function answer(good) {
      const q = queue[i];
      if (!q.again) { reviewWord(q.id, good); progress('vocab', 1); }
      if (good) { ok++; xp += C.XP.review_ok; } else { fail++; xp += C.XP.review_fail; if (!q.again) queue.push({ id: q.id, again: true }); }
      i++; flipped = false; render();
    }
    function end() {
      addXp(xp); save(); renderTop();
      view.innerHTML = page(gameHead('Lật thẻ', 'Xong!') + gameEnd('Xong lượt lật thẻ!', [['Nhớ', ok], ['Quên', fail], ['XP', '+' + xp]]), 'game');
    }
    view.onclick = e => {
      if (e.target.closest('[data-act="again"]')) return route();
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const a = e.target.closest('[data-ans]');
      if (a) return answer(a.dataset.ans === '1');
      if ((e.target.closest('[data-flip]') || e.target.closest('#card')) && !flipped) { flipped = true; render(); }
    };
    document.onkeydown = e => {
      if (i >= queue.length || e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') { e.preventDefault(); if (!flipped) { flipped = true; render(); } }
      else if (flipped && e.key === '1') answer(false);
      else if (flipped && e.key === '2') answer(true);
    };
    render();
  }

  async function gameQuick() {
    const k = today();
    const myHash = location.hash;
    view.innerHTML = page(gameHead('Đấu nhanh 60 giây', 'Đang chuẩn bị…') + '<div class="card card-pad center-col"><div class="spinner"></div><p>Đang lấy câu hỏi…</p></div>', 'game');
    let aiItems = [];
    try { aiItems = (await api('/buffer/take?kind=vocab_quiz&n=20')).items; } catch (e) { /* dùng câu trên máy */ }
    if (location.hash !== myHash) return;
    const byId = new Map(V.map(w => [w.id, w]));
    aiItems = aiItems.filter(it => byId.has(it.wordId));
    const used = new Set(aiItems.map(it => it.wordId));
    // Từ chưa có nghĩa (AI điền lỗi) sẽ ra câu hỏi trống, nên bỏ qua.
    const locals = C.pickWords(V.filter(w => !used.has(w.id) && String(w.meaning || '').trim()), k, 40).map(w => C.localMcq(V, w));
    const qs = C.shuffle(aiItems).map(it => Object.assign({ src: 'ai' }, it)).concat(locals);
    let idx = 0, score = 0, combo = 0, bestCombo = 0, correct = 0, answered = 0, endAt = 0, locked = false, finished = false;
    const wrong = [];
    const counted = new Set();
    const best = (S.best && S.best.quick) || 0;
    const mult = () => 1 + Math.min(3, Math.floor(combo / 3));
    function intro() {
      view.innerHTML = page(gameHead('Đấu nhanh 60 giây', aiItems.length + ' câu AI mới') + `<div class="card card-pad center-col"><div class="big-emoji">⚡</div><h2>Sẵn sàng chưa?</h2><p class="muted">60 giây, trả lời càng nhiều càng tốt. Đúng 3 câu liên tiếp thì điểm x2, 6 câu x3, 9 câu x4. Phím 1–4 để chọn nhanh.</p><p class="small muted">Kỷ lục của bạn: <b>${best}</b> điểm</p><button class="btn primary" data-act="go">${I('play')}Bắt đầu</button>${aiItems.length ? '' : '<p class="small muted">Chưa có câu AI soạn sẵn nên lượt này dùng câu tạo trên máy (cho nghĩa, chọn từ). AI đang soạn thêm cho lượt sau.</p>'}</div>`, 'game');
    }
    function renderQ() {
      const q = qs[idx];
      if (!q) return finish();
      const m = mult();
      view.innerHTML = page(`
        <div class="game-head"><a class="btn ghost sm" href="#/tu-vung">${I('chevron-left')}Thoát</a><span class="spacer"></span><span class="timer ${endAt - Date.now() < 10000 ? 'low' : ''}" id="tm">${I('timer')}${fmtTime(endAt - Date.now())}</span><span class="pill">Điểm <b>${score}</b></span><span class="pill combo ${m > 1 ? 'hot' : ''}">${I('flame')}x${m}</span></div>
        <div class="card q-card"><div class="q-inner">
          <div class="q-meta">${q.src === 'ai' ? '<span class="badge soft">AI soạn</span> Chọn từ điền vào chỗ trống' : 'Từ nào có nghĩa là:'}</div>
          <div class="q-body big">${q.src === 'ai' ? esc(q.sentence).replace('____', '<span class="blank">____</span>') : esc(q.prompt)}</div>
          <div class="opts">${q.options.map((o, j) => `<button class="opt" data-opt="${j}"><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`).join('')}</div>
        </div></div>`, 'game');
    }
    function pick(j) {
      if (locked || finished) return;
      const q = qs[idx];
      if (!q) return;
      locked = true;
      const good = j === q.answer;
      answered++;
      $$('.opt').forEach((b, x) => { b.disabled = true; if (x === q.answer) b.classList.add('right'); else if (x === j) b.classList.add('wrong'); });
      const w = byId.get(q.wordId);
      if (good) { score += 10 * mult(); combo++; bestCombo = Math.max(bestCombo, combo); correct++; if (w && C.isDue(w, k)) reviewWord(w.id, true); beepShort(); }
      else { combo = 0; wrong.push(Object.assign({ picked: j }, q)); if (w) reviewWord(w.id, false); }
      if (!counted.has(q.wordId)) { counted.add(q.wordId); progress('vocab', 1); }
      later(good ? 350 : 1000, () => { locked = false; idx++; if (Date.now() < endAt) renderQ(); else finish(); });
    }
    function finish() {
      if (finished) return;
      finished = true;
      const xp = correct * C.XP.quick_ok;
      addXp(xp);
      S.best = S.best || {};
      const rec = score > (S.best.quick || 0);
      if (rec) S.best.quick = score;
      save(); renderTop();
      if (rec && score > 0) celebrate();
      const mist = wrong.map((q, x) => q.src === 'ai'
        ? `<div class="issue"><div>${esc(q.sentence).replace('____', `<b>${esc(q.options[q.answer])}</b>`)}</div><span>${esc(q.explain_vi || '')}${q.translation_vi ? ' · ' + esc(q.translation_vi) : ''}</span><button class="btn sm ghost" data-report="${x}">${I('flag')}Báo sai</button></div>`
        : `<div class="issue"><div>${esc(q.prompt)} → <b>${esc(q.options[q.answer])}</b></div><span>Bạn chọn: ${esc(q.options[q.picked])}</span></div>`).join('');
      view.innerHTML = page(gameHead('Đấu nhanh 60 giây', 'Hết giờ!') + gameEnd(rec && score > 0 ? 'Kỷ lục mới!' : 'Hết giờ!', [['Điểm', score], ['Đúng', correct + '/' + answered], ['Combo dài nhất', bestCombo], ['XP', '+' + xp]], wrong.length ? `<div class="mistakes"><div class="res-title">Câu sai, xem lại cho nhớ</div>${mist}</div>` : ''), 'game');
    }
    function tick() {
      if (finished || !endAt) return;
      const left = endAt - Date.now();
      const tm = $('#tm');
      if (tm) { tm.innerHTML = I('timer') + fmtTime(left); tm.classList.toggle('low', left < 10000); }
      if (left <= 0 && !locked) finish();
    }
    view.onclick = e => {
      if (e.target.closest('[data-act="go"]')) { endAt = Date.now() + 60000; every(250, tick); return renderQ(); }
      const o = e.target.closest('[data-opt]');
      if (o) return pick(Number(o.dataset.opt));
      if (e.target.closest('[data-act="again"]')) return route();
      const r = e.target.closest('[data-report]');
      if (r) report({ kind: 'vocab_quiz', item: wrong[Number(r.dataset.report)] });
    };
    document.onkeydown = e => { if (endAt && !finished && /^[1-4]$/.test(e.key)) pick(Number(e.key) - 1); };
    intro();
  }

  function gameMatch() {
    const k = today();
    const PAIRS = 6;
    const words = C.pickWords(V.filter(w => String(w.meaning || '').trim()), k, 18); // ô nghĩa trống thì không ghép được
    const ROUNDS = Math.floor(words.length / PAIRS);
    if (!ROUNDS) return noWords();
    let round = 0, start = 0, penalty = 0, selL = null, matched = new Set(), missed = new Set(), left = [], right = [];
    const times = [];
    const elapsed = () => Date.now() - start + penalty * 1000;
    function setup() {
      const ws = words.slice(round * PAIRS, round * PAIRS + PAIRS);
      left = C.shuffle(ws); right = C.shuffle(ws);
      matched = new Set(); missed = new Set(); selL = null; penalty = 0; start = Date.now();
      render();
    }
    function render() {
      view.innerHTML = page(`${gameHead('Ghép cặp', 'Ván ' + (round + 1) + '/' + ROUNDS, `<span id="tm">${fmtTime(elapsed())}</span>`)}
        <div class="match">
          <div class="mcol">${left.map(w => `<button class="mitem ${matched.has(w.id) ? 'gone' : ''} ${selL === w.id ? 'sel' : ''}" data-l="${esc(w.id)}" ${matched.has(w.id) ? 'disabled' : ''}>${esc(w.word)}</button>`).join('')}</div>
          <div class="mcol">${right.map(w => `<button class="mitem mean ${matched.has(w.id) ? 'gone' : ''}" data-r="${esc(w.id)}" ${matched.has(w.id) ? 'disabled' : ''}>${esc(w.meaning)}</button>`).join('')}</div>
        </div>
        <p class="small muted center">Chọn một từ bên trái rồi chọn nghĩa bên phải. Ghép sai bị cộng 3 giây.</p>`, 'game');
    }
    function pickRight(id, el) {
      if (!selL) { toast('Chọn từ bên trái trước'); return; }
      if (id === selL) {
        matched.add(id);
        if (!missed.has(id)) { const w = V.find(x => x.id === id); if (w && C.isDue(w, k)) reviewWord(id, true); }
        progress('vocab', 1);
        selL = null; beepShort();
        if (matched.size === PAIRS) {
          times.push(elapsed()); round++;
          if (round < ROUNDS) { view.innerHTML = page(gameHead('Ghép cặp', 'Ván ' + round + ' xong') + `<div class="card card-pad center-col"><div class="big-emoji">✅</div><h2>${fmtTime(times[times.length - 1])}</h2><button class="btn primary" data-act="next">Ván tiếp theo</button></div>`, 'game'); }
          else finish();
          return;
        }
        render();
      } else {
        penalty += 3;
        if (!missed.has(selL)) { missed.add(selL); reviewWord(selL, false); }
        el.classList.add('shake');
        const l = $(`[data-l="${CSS.escape(selL)}"]`);
        if (l) l.classList.add('shake');
        later(400, () => { el.classList.remove('shake'); if (l) l.classList.remove('shake'); });
      }
    }
    function finish() {
      const total = times.reduce((a, b) => a + b, 0);
      const xp = C.XP.match_round * ROUNDS;
      addXp(xp);
      S.best = S.best || {};
      const rec = ROUNDS === 3 && (!S.best.match || total < S.best.match);
      if (rec) { S.best.match = total; celebrate(); }
      save(); renderTop();
      view.innerHTML = page(gameHead('Ghép cặp', 'Xong!') + gameEnd(rec ? 'Kỷ lục mới!' : 'Ghép xong!', [['Tổng thời gian', fmtTime(total)], ['Kỷ lục', S.best.match ? fmtTime(S.best.match) : '—'], ['XP', '+' + xp]]), 'game');
    }
    view.onclick = e => {
      if (e.target.closest('[data-act="again"]')) return route();
      if (e.target.closest('[data-act="next"]')) return setup();
      const l = e.target.closest('[data-l]');
      if (l) { selL = selL === l.dataset.l ? null : l.dataset.l; $$('[data-l]').forEach(b => b.classList.toggle('sel', b.dataset.l === selL)); const w = V.find(x => x.id === l.dataset.l); if (w && selL) speak(w.word); return; }
      const r = e.target.closest('[data-r]');
      if (r) pickRight(r.dataset.r, r);
    };
    every(500, () => { const tm = $('#tm'); if (tm && start) tm.textContent = fmtTime(elapsed()); });
    setup();
  }

  function gameDictation() {
    const k = today();
    const list = C.pickWords(V, k, 10);
    let i = 0, ok = 0, checked = false, lastGood = false, typed = '';
    const missed = [];
    function render() {
      if (i >= list.length) return end();
      const w = list[i];
      view.innerHTML = page(`${gameHead('Nghe rồi gõ', (i + 1) + '/' + list.length, 'Đúng ' + ok)}
        <div class="card card-pad center-col">
          <div class="row center"><button class="btn primary" data-act="say">${I('volume-2')}Nghe</button><button class="btn" data-act="slow">Nghe chậm</button></div>
          <input class="input big-input" id="ans" placeholder="Gõ từ bạn nghe được rồi Enter" autocomplete="off" spellcheck="false" ${checked ? 'disabled' : ''} value="${esc(typed)}">
          ${checked ? `<div class="explain ${lastGood ? 'ok' : 'bad'}"><div class="verdict">${lastGood ? I('circle-check-big') + 'Chính xác!' : I('circle-x') + 'Chưa đúng'}</div><p><b>${esc(w.word)}</b> ${esc(w.ipa)} · ${esc(w.meaning)}</p></div><button class="btn primary" data-act="next">Tiếp <kbd>Enter</kbd></button>` : `<button class="btn ghost sm" data-act="skip">Chịu, xem đáp án</button>`}
        </div>`, 'game');
      if (!checked) { const inp = $('#ans'); inp.focus(); later(300, () => speak(w.word)); }
    }
    function check(skip) {
      const w = list[i];
      typed = skip ? '' : $('#ans').value;
      // Lỡ bấm Enter khi ô còn trống thì không tính là sai (tránh đẩy từ về hộp 1).
      if (!skip && !typed.trim()) { toast('Gõ từ bạn nghe được trước đã'); return; }
      lastGood = !skip && C.normalizeText(typed) === C.normalizeText(w.word);
      if (lastGood) ok++; else missed.push(w);
      reviewWord(w.id, lastGood);
      progress('vocab', 1);
      checked = true; render();
    }
    function next() { i++; checked = false; typed = ''; render(); }
    function end() {
      const xp = ok * C.XP.dictation_ok;
      addXp(xp); save(); renderTop();
      view.innerHTML = page(gameHead('Nghe rồi gõ', 'Xong!') + gameEnd('Xong lượt nghe!', [['Đúng', ok + '/' + list.length], ['XP', '+' + xp]], missed.length ? `<div class="mistakes"><div class="res-title">Từ cần nghe lại</div>${missed.map(w => `<div class="issue"><div><button class="icon-btn" data-say="${esc(w.word)}">${I('volume-2')}</button><b>${esc(w.word)}</b> ${esc(w.ipa)}</div><span>${esc(w.meaning)}</span></div>`).join('')}</div>` : ''), 'game');
    }
    view.onclick = e => {
      const a = e.target.closest('[data-act]');
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'again') return route();
      if (act === 'say') return speak(list[i].word);
      if (act === 'slow') return speak(list[i].word, { rate: 0.6 });
      if (act === 'skip') return check(true);
      if (act === 'next') return next();
    };
    document.onkeydown = e => {
      if (e.key !== 'Enter' || i >= list.length) return;
      e.preventDefault();
      if (checked) next(); else check(false);
    };
    render();
  }

  function gameBoss() {
    const k = today();
    if (V.filter(w => String(w.meaning || '').trim()).length < 4) return noWords();
    const words = C.hardWords(V, 8);
    let boss = { hp: words.length * 2, max: words.length * 2, miss: 0, won: false, lost: false };
    let order = [], q = null, locked = false, started = false, hits = 0, misses = 0;
    const asked = new Set(), failed = new Set();
    const lapsesTotal = words.reduce((a, w) => a + (w.lapses || 0), 0);
    function nextQ() {
      if (!order.length) {
        order = C.shuffle(words);
        if (q && order.length > 1 && order[0].id === q.wordId) order.push(order.shift()); // không hỏi một từ hai lần liền
      }
      const w = order.shift();
      q = C.localMcq(V, V.find(x => x.id === w.id) || w);
    }
    const lives = () => `<span class="lives" title="Sai 3 câu liên tiếp là thua">${'❤️'.repeat(3 - boss.miss)}<i>${'🖤'.repeat(boss.miss)}</i></span>`;
    const face = () => (boss.hp <= boss.max / 4 ? '😵' : boss.miss >= 2 ? '😈' : '👹');
    function intro() {
      view.innerHTML = page(gameHead('Boss từ khó', words.length + ' từ') + `<div class="card card-pad center-col"><div class="big-emoji">👹</div><h2>Boss ${words.length} từ khó</h2><p class="muted">Boss được ghép từ những từ bạn sai nhiều nhất (tổng ${lapsesTotal} lần sai) và từ đang ở hộp 1. Máu boss: <b>${boss.max}</b>.</p><p class="small muted">Chọn đúng từ theo nghĩa: boss mất 1 máu. Chọn sai: boss hồi 1 máu. Sai 3 câu liên tiếp là thua. Phím 1–4 để chọn nhanh.</p><button class="btn primary" data-act="go">${I('swords')}Vào trận</button></div>`, 'game');
    }
    function render() {
      view.innerHTML = page(`${gameHead('Boss từ khó', 'Đánh trúng ' + hits, lives())}
        <div class="card card-pad boss-arena"><div class="boss-face">${face()}</div><div class="hpbar boss-hp"><i style="width:${Math.round((100 * boss.hp) / boss.max)}%"></i><span>Máu boss ${boss.hp}/${boss.max}</span></div></div>
        <div class="card q-card"><div class="q-inner">
          <div class="q-meta">Từ nào có nghĩa là:</div>
          <div class="q-body big">${esc(q.prompt)}</div>
          <div class="opts">${q.options.map((o, j) => `<button class="opt" data-opt="${j}"><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`).join('')}</div>
        </div></div>`, 'game');
    }
    function pick(j) {
      if (!started || locked || boss.won || boss.lost || !q || j >= q.options.length) return;
      locked = true;
      const good = j === q.answer;
      $$('.opt').forEach((b, x) => { b.disabled = true; if (x === q.answer) b.classList.add('right'); else if (x === j) b.classList.add('wrong'); });
      const id = q.wordId;
      const w = V.find(x => x.id === id);
      // Leitner: lần gặp đầu tiên trong trận mới tính lên hộp (và chỉ khi từ đến hạn, như Đấu nhanh); sai lần nào cũng về hộp 1 nhưng chỉ ghi một lần.
      if (!asked.has(id)) { asked.add(id); progress('vocab', 1); if (good && w && C.isDue(w, k)) reviewWord(id, true); }
      if (!good && !failed.has(id)) { failed.add(id); reviewWord(id, false); }
      if (good) { hits++; beepShort(); } else misses++;
      boss = C.bossHit(boss, good);
      const arena = $('.boss-arena');
      if (arena) {
        arena.classList.add(good ? 'hit' : 'heal');
        arena.querySelector('.boss-face').textContent = face();
        arena.querySelector('.hpbar i').style.width = Math.round((100 * boss.hp) / boss.max) + '%';
        arena.querySelector('.hpbar span').textContent = 'Máu boss ' + boss.hp + '/' + boss.max;
      }
      const lv = $('.lives');
      if (lv) lv.outerHTML = lives();
      later(good ? 450 : 1100, () => { locked = false; if (boss.won || boss.lost) return end(); nextQ(); render(); });
    }
    function end() {
      const xp = hits * C.XP.boss_hit + (boss.won ? C.XP.boss_win : 0);
      addXp(xp); save(); renderTop();
      if (boss.won) { celebrate(); toast('Hạ gục boss! +' + C.XP.boss_win + ' XP thưởng', 'quest'); }
      const list = words.map(w => `<div class="issue"><div><button class="icon-btn" data-say="${esc(w.word)}">${I('volume-2')}</button><b>${esc(w.word)}</b> ${esc(w.ipa)}${failed.has(w.id) ? ' <span class="badge bad">sai trong trận</span>' : ''}</div><span>${esc(w.meaning)}</span></div>`).join('');
      view.innerHTML = page(gameHead('Boss từ khó', boss.won ? 'Thắng!' : 'Thua') + gameEnd(boss.won ? 'Hạ gục boss!' : 'Boss thắng ván này, thử lại nhé!', [['Đánh trúng', hits], ['Đánh trượt', misses], ['Máu boss còn', boss.hp + '/' + boss.max], ['XP', '+' + xp]], `<div class="mistakes"><div class="res-title">Các từ của boss</div>${list}</div>`), 'game');
    }
    view.onclick = e => {
      if (e.target.closest('[data-act="again"]')) return route();
      if (e.target.closest('[data-act="go"]')) { started = true; nextQ(); return render(); }
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const o = e.target.closest('[data-opt]');
      if (o) pick(Number(o.dataset.opt));
    };
    document.onkeydown = e => { if (started && /^[1-4]$/.test(e.key)) pick(Number(e.key) - 1); };
    intro();
  }

  function gameSentence() {
    const k = today();
    const list = C.pickWords(V.filter(w => String(w.meaning || '').trim()), k, 5);
    if (!list.length) return noWords();
    let i = 0, phase = 'write', draft = '', res = null, err = null, okN = 0, xp = 0, dead = false;
    const graded = new Set();
    const log = [];
    onCleanup(() => { dead = true; });
    function render() {
      if (i >= list.length) return end();
      const w = list[i];
      let body = '';
      if (phase === 'write') {
        body = `<textarea class="input sent-input" id="sent" rows="3" placeholder="Viết một câu tiếng Anh có dùng “${esc(w.word)}”… (Ctrl+Enter để chấm)" spellcheck="false">${esc(draft)}</textarea>
          ${err ? `<div class="explain bad"><div class="verdict">${I('circle-alert')}${esc(err)}</div></div>` : ''}
          <div class="row center"><button class="btn primary" data-act="grade">${I('sparkles')}${err ? 'Thử chấm lại' : 'Chấm câu'} <kbd>Ctrl+Enter</kbd></button><button class="btn ghost sm" data-act="skip">Chịu, xem câu ví dụ</button></div>`;
      } else if (phase === 'wait') {
        body = `<div class="center-col"><div class="spinner"></div><p>AI đang chấm câu… <span id="el">0</span> giây</p></div>`;
      } else if (phase === 'skip') {
        const ex = (w.examples || []).filter(x => x && x.en).slice(0, 2);
        body = `<div class="explain bad"><div class="verdict">${I('circle-x')}Lần sau thử nhé</div>${ex.length ? ex.map(x => `<p>${esc(x.en)} <button class="icon-btn" data-say="${esc(x.en)}">${I('volume-2')}</button>${x.vi ? `<br><span class="small muted">${esc(x.vi)}</span>` : ''}</p>`).join('') : '<p class="small muted">Từ này chưa có câu ví dụ trong sổ.</p>'}</div>
          <div class="row center"><button class="btn primary" data-act="next">Từ tiếp theo <kbd>Enter</kbd></button></div>`;
      } else {
        const changed = res.fixed && C.normalizeText(res.fixed) !== C.normalizeText(draft);
        body = `<div class="explain ${res.ok ? 'ok' : 'bad'}"><div class="verdict">${I(res.ok ? 'circle-check-big' : 'circle-x')}${res.ok ? 'Câu đúng rồi!' : 'Chưa ổn'}</div>
            <p><span class="small muted">Câu của bạn:</span><br>${esc(draft)}</p>
            ${changed ? `<p><span class="small muted">Sửa lại:</span><br><b>${esc(res.fixed)}</b></p>` : ''}
            <p>${esc(res.why_vi)}</p>
            ${res.better ? `<p><span class="small muted">Câu mẫu:</span><br>${esc(res.better)} <button class="icon-btn" data-say="${esc(res.better)}">${I('volume-2')}</button></p>` : ''}</div>
          <div class="row center">${res.ok ? '' : `<button class="btn" data-act="rewrite">${I('rotate-ccw')}Viết lại</button>`}<button class="btn ghost sm" data-act="report">${I('flag')}Báo sai</button><button class="btn primary" data-act="next">Từ tiếp theo <kbd>Enter</kbd></button></div>`;
      }
      view.innerHTML = page(`${gameHead('Đặt câu', (i + 1) + '/' + list.length, 'Đúng ' + okN)}
        <div class="card card-pad sentence-card">
          <div class="sword"><button class="icon-btn" data-say="${esc(w.word)}" title="Nghe">${I('volume-2')}</button><b>${esc(w.word)}</b><span class="muted">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</span></div>
          <div class="smeaning">${esc(w.meaning)}</div>
          ${body}
        </div>
        <p class="small muted center">Viết câu kiểu công sở như Writing Q1–5. AI chấm ngữ pháp và cách dùng từ; lần chấm đầu tiên của mỗi từ mới được tính vào ôn tập.</p>`, 'game');
      const ta = $('#sent');
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    }
    async function grade() {
      if (phase !== 'write') return;
      const ta = $('#sent');
      draft = (ta ? ta.value : draft).trim();
      if (C.countWords(draft) < 3) return toast('Viết một câu đầy đủ (ít nhất 3 từ) nhé', 'bad');
      const w = list[i];
      phase = 'wait'; err = null; render();
      const t0 = Date.now();
      const tk = setInterval(() => { const el = $('#el'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
      onCleanup(() => clearInterval(tk));
      let r;
      try { r = await runAI('grade_sentence', { word: w.word, pos: w.pos, meaning: w.meaning, sentence: draft }); }
      catch (e) {
        clearInterval(tk);
        if (dead) return;
        err = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử chấm lại.' : 'AI chưa chấm được: ' + e.message;
        if (e.code === 'het_luot') api('/ai/retry', 'POST').catch(() => {});
        phase = 'write'; return render();
      }
      clearInterval(tk);
      // Ghi ôn tập kể cả khi người dùng đã rời trang trong lúc chờ: câu đã được chấm thật.
      if (!graded.has(w.id)) {
        graded.add(w.id);
        reviewWord(w.id, r.ok);
        progress('vocab', 1);
        xp += r.ok ? C.XP.sentence_ok : C.XP.sentence_try;
        if (r.ok) okN++;
        log.push({ w, sentence: draft, res: r });
      }
      if (dead) return;
      res = r; phase = 'result'; render();
    }
    function skip() {
      const w = list[i];
      if (!graded.has(w.id)) { graded.add(w.id); reviewWord(w.id, false); progress('vocab', 1); log.push({ w, sentence: '', res: null }); }
      phase = 'skip'; render();
    }
    function next() { i++; phase = 'write'; draft = ''; res = null; err = null; render(); }
    function end() {
      addXp(xp); save(); renderTop();
      if (okN === list.length) celebrate();
      const rows = log.map(x => `<div class="issue"><div><b>${esc(x.w.word)}</b> ${x.res ? (x.res.ok ? '<span class="badge ok">đúng</span>' : '<span class="badge bad">chưa ổn</span>') : '<span class="badge">bỏ qua</span>'}</div>${x.sentence ? `<span>${esc(x.res && !x.res.ok ? x.res.fixed : x.sentence)}</span>` : ''}</div>`).join('');
      view.innerHTML = page(gameHead('Đặt câu', 'Xong!') + gameEnd(okN === list.length ? 'Câu nào cũng chuẩn!' : 'Xong lượt đặt câu!', [['Đúng', okN + '/' + list.length], ['XP', '+' + xp]], rows ? `<div class="mistakes"><div class="res-title">Các câu bạn viết (câu sai hiện bản đã sửa)</div>${rows}</div>` : ''), 'game');
    }
    view.oninput = e => { if (e.target.id === 'sent') draft = e.target.value; };
    view.onclick = e => {
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'again') return route();
      if (act === 'grade') return grade();
      if (act === 'skip') return skip();
      if (act === 'next') return next();
      if (act === 'rewrite') { phase = 'write'; res = null; return render(); }
      if (act === 'report') return report({ kind: 'grade_sentence', word: list[i].word, sentence: draft, result: res });
    };
    document.onkeydown = e => {
      if (i >= list.length) return;
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && phase === 'write') { e.preventDefault(); return grade(); }
      if (e.key === 'Enter' && !e.ctrlKey && (phase === 'result' || phase === 'skip') && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); next(); }
    };
    render();
  }

  // ================= TOEIC =================
  const TASK_INFO = {
    s_q12: { title: 'Speaking Q1–2 · Đọc to đoạn văn', short: 'Speaking Q1–2', desc: 'Đoạn văn 40–70 từ. Chuẩn bị 45 giây, đọc to 45 giây. Máy so bản nghe được với đoạn văn để tìm từ đọc sai.', icon: 'mic', quest: 'speaking' },
    s_q57: { title: 'Speaking Q5–7 · Trả lời câu hỏi', short: 'Speaking Q5–7', desc: '3 câu hỏi, mỗi câu chuẩn bị 3 giây, nói 15 / 15 / 30 giây.', icon: 'mic', quest: 'speaking' },
    s_q810: { title: 'Speaking Q8–10 · Trả lời theo thông tin', short: 'Speaking Q8–10', desc: 'Đọc bảng thông tin 45 giây, rồi nghe 3 câu hỏi (không hiện chữ) và trả lời 15 / 15 / 30 giây.', icon: 'mic', quest: 'speaking' },
    s_q11: { title: 'Speaking Q11 · Nêu ý kiến', short: 'Speaking Q11', desc: 'Máy đọc đề, chuẩn bị 45 giây, nói 60 giây.', icon: 'mic', quest: 'speaking' },
    w_email: { title: 'Writing Q6–7 · Trả lời email', short: 'Writing email', desc: 'Đọc email và viết thư trả lời trong 10 phút.', icon: 'pen-line', quest: 'writing', minutes: 10 },
    w_essay: { title: 'Writing Q8 · Bài luận nêu ý kiến', short: 'Writing Q8', desc: 'Viết khoảng 300 từ trong 30 phút.', icon: 'pen-line', quest: 'writing', minutes: 30 },
  };
  const taskHead = (info, item) => `<div class="game-head"><a class="btn ghost sm" href="#/toeic">${I('chevron-left')}TOEIC</a><b>${esc(info.title)}</b><span class="spacer"></span>${item && item.topic ? `<span class="pill hide-sm">${esc(item.topic)}</span>` : ''}</div>`;
  function taskText(kind, item) {
    if (kind === 'w_email') { const m = item.email; return 'Directions: ' + item.directions + '\n\nFrom: ' + m.from + '\nTo: ' + m.to + '\nSubject: ' + m.subject + '\nSent: ' + m.sent + '\n\n' + m.body; }
    if (kind === 's_q57') return item.intro + '\n' + item.questions.map((q, i) => 'Q' + (i + 5) + '. ' + q).join('\n');
    return item.question;
  }
  function taskHtml(kind, item) {
    if (kind === 'w_email') { const m = item.email; return `<div class="directions">${esc(item.directions)}</div><div class="email"><div><b>From:</b> ${esc(m.from)}</div><div><b>To:</b> ${esc(m.to)}</div><div><b>Subject:</b> ${esc(m.subject)}</div><div><b>Sent:</b> ${esc(m.sent)}</div><div class="email-body">${nl2br(m.body)}</div></div>`; }
    if (kind === 's_q57') return `<div class="directions">${esc(item.intro)}</div><ol start="5" class="qlist">${item.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol>`;
    if (kind === 's_q12') return `<div class="read-passage">${nl2br(item.text)}</div>`;
    if (kind === 's_q810') return infoHtml(item) + (item.caller ? `<div class="directions">${esc(item.caller)}</div>` : '') + `<ol start="8" class="qlist">${item.questions.map((q, i) => `<li>${esc(q)}${i === 2 ? ' <span class="badge soft">đọc 2 lần</span>' : ''}</li>`).join('')}</ol>`;
    return `<div class="prompt-text">${nl2br(item.question)}</div>`;
  }
  // Bảng thông tin Q8–10: dòng có " | " là một hàng của bảng, các hàng liền nhau gộp thành một bảng.
  function infoHtml(item) {
    let html = '', rows = [];
    const flush = () => { if (rows.length) { html += `<div class="info-table"><table>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`; rows = []; } };
    (item.lines || []).forEach(l => {
      if (l.includes('|')) rows.push(l.split('|').map(c => c.trim()));
      else { flush(); html += `<div class="info-line">${esc(l)}</div>`; }
    });
    flush();
    return `<div class="info-sheet"><div class="info-title">${esc(item.title)}</div>${html}</div>`;
  }
  const PART_MAX = { s_q12: 3, s_q57: 3, s_q810: 3, s_q11: 5 };
  const partLabel = (kind, i) => (kind === 's_q57' ? 'Q' + (i + 5) : kind === 's_q810' ? 'Q' + (i + 8) : kind === 's_q12' ? 'Đọc to' : 'Câu trả lời');
  function scoreOf(a) {
    const r = a.result;
    if (!r) return null;
    if (a.kind.startsWith('s_')) {
      const parts = r.parts || [];
      return { score: round1(parts.reduce((x, p) => x + (Number(p.score) || 0), 0)), max: parts.reduce((x, p) => x + (Number(p.score_max) || PART_MAX[a.kind] || 3), 0) };
    }
    return { score: r.score, max: r.score_max || (a.kind === 'w_email' ? 4 : 5) };
  }
  function attemptRow(a) {
    const sc = scoreOf(a);
    return `<a class="list-row" href="#/lich-su/${a.id}"><div class="title"><b>${esc(TASK_INFO[a.kind] ? TASK_INFO[a.kind].short : a.kind)} · ${esc(a.topic || '')}</b><span>${fmtDate(a.t)}</span></div>${sc ? `<span class="score-chip">${sc.score}<small>/${sc.max}</small></span>` : '<span class="badge">chưa chấm</span>'}<span class="chev">${I('chevron-right')}</span></a>`;
  }

  function viewToeic() {
    api('/buffer/warm', 'POST', { kinds: Object.keys(TASK_INFO) }).catch(() => {});
    const k = today();
    const toe = C.toeicReadiness(V, S.attempts);
    const dT = C.diffDays(k, SET.toeicDate);
    const recent = S.attempts.slice(-6).reverse();
    view.innerHTML = page(`${head('TOEIC Speaking & Writing', `Thi ngày ${viDate(SET.toeicDate)}, còn ${dT} ngày. Mỗi lần vào là một đề mới do AI soạn; AI chấm theo tiêu chí ETS và chỉ ra lỗi cụ thể.`, 'Học')}
      <div class="card boss"><div class="boss-head"><b>Boss TOEIC S&W</b><span class="badge ${dT <= 7 ? 'bad' : ''}">còn ${dT} ngày</span></div><div class="hpbar"><i style="width:${toe.pct}%"></i><span>Sẵn sàng ${toe.pct}%</span></div><div class="small muted">Speaking ${toe.sp}/30 bài · Writing ${toe.wr}/20 bài · từ thuộc ${Math.round(toe.parts.vocab * 100)}%</div></div>
      ${SR ? '' : `<div class="banner warn">${I('circle-alert')}<span>Trình duyệt này không nhận giọng nói. Mở bằng Chrome hoặc Edge để làm Speaking; nếu không, bạn sẽ phải gõ lại câu trả lời.</span></div>`}
      <div class="section-title">${I('target')}Chọn dạng bài</div>
      <div class="grid cols-2">${Object.entries(TASK_INFO).map(([id, t]) => `<a class="card game-card" href="#/toeic/${id}"><span class="gicon">${I(t.icon, 'i-lg')}</span><div><b>${t.title}</b><p>${t.desc}</p><span class="badge soft" data-buf="${id}">…</span></div></a>`).join('')}</div>
      <p class="small muted">Sắp có: Speaking Q3–4 mô tả tranh và Writing Q1–5 viết câu theo tranh (cần bộ ảnh), sau đó là thi thử đầy đủ.</p>
      <div class="section-title">${I('history')}Bài gần đây <span class="spacer"></span><a class="btn ghost sm" href="#/lich-su">Xem hết</a></div>
      <div class="card">${recent.length ? recent.map(attemptRow).join('') : '<div class="empty">Chưa có bài nào. Làm thử một câu đi!</div>'}</div>`);
    const paint = st => Object.keys(TASK_INFO).forEach(id => {
      const el = $(`[data-buf="${id}"]`);
      if (el && st[id]) el.textContent = st[id].count ? 'Sẵn ' + st[id].count + ' đề' : st[id].pending ? 'AI đang soạn đề…' : 'Chưa có đề sẵn';
    });
    api('/buffer/status').then(paint).catch(() => {});
    every(4000, () => api('/buffer/status').then(paint).catch(() => {}));
  }

  async function viewTask(kind) {
    const info = TASK_INFO[kind];
    if (!info) return viewToeic();
    const myHash = location.hash;
    view.innerHTML = page(taskHead(info) + '<div class="card card-pad center-col"><div class="spinner"></div><p>Đang lấy đề… <span id="el">0</span> giây</p><p class="small muted">Nếu chưa có đề soạn sẵn, AI cần khoảng 15–40 giây để soạn.</p></div>');
    const t0 = Date.now();
    const tk = setInterval(() => { const el = $('#el'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
    onCleanup(() => clearInterval(tk));
    let item;
    try { item = (await api('/buffer/take?kind=' + kind + '&n=1&wait=1')).items[0]; }
    catch (e) { clearInterval(tk); if (location.hash === myHash) showError(e, route); return; }
    clearInterval(tk);
    if (location.hash !== myHash) return;
    if (!item) return showError(new Error('AI chưa soạn được đề'), route);
    if (kind.startsWith('w_')) runWriting(kind, item); else runSpeaking(kind, item);
  }

  function runWriting(kind, item) {
    const info = TASK_INFO[kind];
    const minutes = info.minutes;
    let started = 0, endAt = 0, submitted = false;
    function render() {
      view.innerHTML = page(`${taskHead(info, item)}
        <div class="write-layout">
          <div class="card card-pad task-box">${taskHtml(kind, item)}</div>
          <div class="card card-pad write-box">
            <div class="row"><span class="timer" id="tm">${I('timer')}${fmtTime(started ? endAt - Date.now() : minutes * 60000)}</span><span class="pill">Số từ <b id="wc">0</b></span><span class="spacer"></span>${started ? '' : `<button class="btn ghost sm" data-act="other">${I('shuffle')}Đổi đề</button>`}</div>
            <textarea class="input essay" id="ans" placeholder="${started ? 'Viết bài ở đây…' : 'Bấm Bắt đầu để tính giờ'}" ${started ? '' : 'disabled'} spellcheck="false"></textarea>
            <div class="row">${started ? `<button class="btn primary" data-act="submit">${I('send')}Nộp bài</button><span class="small muted">Như thi thật: không có kiểm tra chính tả.</span>` : `<button class="btn primary" data-act="start">${I('play')}Bắt đầu (${minutes} phút)</button>`}</div>
          </div>
        </div>`);
    }
    function submit(auto) {
      if (submitted) return;
      const answer = ($('#ans') || {}).value || '';
      if (!auto && C.countWords(answer) < 5) return toast('Viết thêm chút nữa rồi hãy nộp nhé', 'bad');
      submitted = true;
      const att = { id: uid(), t: Date.now(), kind, topic: item.topic, item, answer, seconds: Math.round((Date.now() - started) / 1000), result: null };
      S.attempts.push(att);
      gain(kind === 'w_email' ? C.XP.writing_email : C.XP.writing_essay, 'nộp bài ' + info.short);
      progress('writing', 1);
      gradeAttempt(att);
    }
    view.oninput = e => { if (e.target.id === 'ans') { const wc = $('#wc'); if (wc) wc.textContent = C.countWords(e.target.value); } };
    view.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'other') return route();
      if (act === 'start') {
        started = Date.now(); endAt = started + minutes * 60000; render();
        $('#ans').focus();
        every(500, () => {
          if (submitted) return;
          const left = endAt - Date.now();
          const tm = $('#tm');
          if (tm) { tm.innerHTML = I('timer') + fmtTime(left); tm.classList.toggle('low', left < 60000); }
          if (left <= 0) { toast('Hết giờ! Bài được nộp tự động.', 'quest'); submit(true); }
        });
      }
      if (act === 'submit' && confirm('Nộp bài để AI chấm?')) submit(false);
    };
    render();
  }

  // Các bước của một bài Speaking. say: số lần máy đọc câu hỏi (0 = không đọc). hidden: câu hỏi chỉ nghe, không hiện chữ.
  function speakSteps(kind, item) {
    if (kind === 's_q11') return [{ question: item.question, prep: 45, seconds: 60, say: 1 }];
    if (kind === 's_q12') return [{ question: 'Read the text aloud.', prep: 45, seconds: 45, say: 0 }];
    if (kind === 's_q810') return item.questions.map((q, i) => ({ question: q, prep: 3, seconds: i === 2 ? 30 : 15, say: i === 2 ? 2 : 1, hidden: true }));
    return item.questions.map((q, i) => ({ question: q, prep: 3, seconds: i === 2 ? 30 : 15, say: 1 }));
  }
  const READY_NOTE = {
    s_q11: 'Máy đọc đề, sau đó bạn có 45 giây chuẩn bị và 60 giây để nói.',
    s_q57: 'Máy đọc phần giới thiệu rồi đọc từng câu. Mỗi câu chuẩn bị 3 giây, sau đó nói 15, 15 và 30 giây.',
    s_q12: 'Bấm Bắt đầu thì đoạn văn hiện ra. Bạn có 45 giây đọc thầm để chuẩn bị, nghe tiếng bíp thì đọc to trong 45 giây. Máy không đọc mẫu.',
    s_q810: 'Bấm Bắt đầu thì bảng thông tin hiện ra, bạn có 45 giây để đọc. Sau đó người gọi hỏi 3 câu. Câu hỏi chỉ được đọc, không hiện chữ (Q10 đọc 2 lần) như thi thật, nên bật loa hoặc đeo tai nghe. Mỗi câu chuẩn bị 3 giây, trả lời 15, 15 và 30 giây. Bảng thông tin vẫn hiện trong lúc trả lời.',
  };
  function blobToBase64(blob) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  }
  // Gửi file ghi âm lên server (data/user/recordings). Chạy nền, không chặn việc chấm bài.
  async function uploadRecordings(attemptId, blobs) {
    let failed = 0;
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      if (!b || !b.size) continue;
      if (b.size > 3 * 1024 * 1024) { failed++; continue; }
      try {
        await api('/recording', 'POST', { attemptId, i, data: await blobToBase64(b) });
        const a = S.attempts.find(x => x.id === attemptId);
        if (a) { a.rec = a.rec || []; a.rec[i] = true; save(); }
      } catch (e) { failed++; }
    }
    if (failed) toast('Không lưu được ' + failed + ' file ghi âm. Bài vẫn được chấm bình thường.', 'bad');
  }

  function runSpeaking(kind, item) {
    const info = TASK_INFO[kind];
    const canSay = !!window.speechSynthesis;
    const steps = speakSteps(kind, item);
    const parts = steps.map(s => ({ question: s.question, seconds: s.seconds, transcript: '' }));
    const audio = [], blobs = [];
    let recorder = null, rec = null, phase = 'ready', stepI = 0, phaseEnd = 0, live = '', skipNow = false, dead = false, sayN = 0;
    onCleanup(() => { dead = true; if (rec) rec.stop(); if (recorder) recorder.close(); });
    const qLabel = i => (kind === 's_q57' || kind === 's_q810' ? `<b>${partLabel(kind, i)}.</b> ` : '');
    const hideQ = s => s.hidden && canSay; // không có giọng đọc thì đành hiện chữ
    const qText = i => (hideQ(steps[i])
      ? `<div class="prompt-text hidden-q">${qLabel(i)}<span class="muted">Câu hỏi chỉ được đọc, không hiện chữ (như thi thật).</span></div>`
      : `<div class="prompt-text">${qLabel(i)}${esc(steps[i].question)}</div>`);
    const below = () => (kind === 's_q810' ? infoHtml(item) : '');
    const timer = () => `<div class="bigtime" id="tm">${fmtTime(phaseEnd - Date.now())}</div>`;
    function render() {
      let body = '';
      if (phase === 'ready' || phase === 'starting') {
        const showTask = kind === 's_q11' || kind === 's_q57';
        body = `<div class="card card-pad">${showTask ? taskHtml(kind, item) : ''}<p class="small muted">${READY_NOTE[kind]} Nói vào micro, máy tự chuyển thành chữ. Nhớ bấm Cho phép khi trình duyệt hỏi micro.</p><div class="row"><button class="btn primary" data-act="begin" ${phase === 'starting' ? 'disabled' : ''}>${I('play')}Bắt đầu</button><button class="btn ghost" data-act="other">${I('shuffle')}Đổi đề</button></div></div>`;
      } else if (phase === 'info') body = `<div class="card card-pad stage"><div class="stage-label">Đọc thông tin, câu hỏi bắt đầu sau</div>${timer()}${infoHtml(item)}</div>`;
      else if (phase === 'intro') body = `<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}${kind === 's_q810' ? 'Đang nghe người gọi…' : 'Đang đọc giới thiệu…'}</div>${kind === 's_q810' ? (canSay ? '' : `<div class="directions">${esc(item.caller)}</div>`) + infoHtml(item) : `<div class="directions">${esc(item.intro)}</div>`}</div>`;
      else if (phase === 'listen') body = `<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}${sayN > 1 ? 'Đọc lại câu hỏi lần 2…' : 'Đang đọc câu hỏi…'}</div>${qText(stepI)}${below()}</div>`;
      else if (phase === 'prep') body = `<div class="card card-pad stage"><div class="stage-label">${kind === 's_q12' ? 'Chuẩn bị: đọc thầm đoạn văn' : 'Chuẩn bị'}</div>${kind === 's_q12' ? `<div class="read-passage">${nl2br(item.text)}</div>` : qText(stepI)}${timer()}${below()}</div>`;
      else if (phase === 'speak') body = `<div class="card card-pad stage speaking"><div class="stage-label"><span class="recdot"></span>${kind === 's_q12' ? 'Đang ghi âm, đọc to đi!' : 'Đang ghi âm, nói đi!'}</div>${kind === 's_q12' ? `<div class="read-passage">${nl2br(item.text)}</div>` : qText(stepI)}${timer()}<div class="live" id="live">${live ? esc(live) : `<span class="muted">${SR ? 'Chữ sẽ hiện ở đây khi bạn nói…' : 'Trình duyệt không nhận giọng nói; nói xong bạn sẽ gõ lại ý chính.'}</span>`}</div><button class="btn sm ghost" data-act="done-now">Nói xong rồi</button>${below()}</div>`;
      else if (phase === 'review') {
        const note = kind === 's_q12'
          ? 'Đừng sửa bản chữ cho giống đoạn văn: chỗ máy nghe sai thường là chỗ bạn đọc chưa rõ, AI cần thấy đúng như vậy. Chỉ gõ khi máy không nhận được gì.'
          : 'Máy có thể nghe nhầm vài chữ. Sửa những chỗ máy nghe nhầm (đừng thêm ý mới), rồi bấm Chấm bài.';
        body = `<div class="card card-pad"><h3 style="margin-top:0">Xem lại trước khi chấm</h3><p class="small muted">${note}</p>${steps.map((st, i) => `<div class="review-part"><div class="small">${kind === 's_q12' ? '<b>Bản máy nghe được khi bạn đọc to</b>' : qLabel(i) + esc(st.question)}</div>${audio[i] ? `<audio controls src="${audio[i]}"></audio>` : ''}<textarea class="input" data-tr="${i}" rows="3" placeholder="(không nhận được giọng nói, hãy gõ lại ${kind === 's_q12' ? 'những gì bạn đã đọc' : 'ý bạn đã nói'})">${esc(parts[i].transcript)}</textarea></div>`).join('')}<div class="row"><button class="btn primary" data-act="grade">${I('sparkles')}Chấm bài</button><button class="btn ghost" data-act="redo">${I('rotate-ccw')}Làm lại đề này</button></div></div>`;
      }
      view.innerHTML = page(taskHead(info, item) + body);
    }
    function waitUntil(t) {
      return new Promise(res => {
        const tk = setInterval(() => {
          const left = t - Date.now();
          const el = $('#tm');
          if (el) { el.textContent = fmtTime(left); el.classList.toggle('low', left < 5000); }
          if (left <= 0 || dead || skipNow) { clearInterval(tk); res(); }
        }, 200);
        onCleanup(() => { clearInterval(tk); res(); });
      });
    }
    const pause = ms => new Promise(res => { later(ms, res); onCleanup(res); });
    async function begin() {
      // Nút Bắt đầu vẫn còn trên màn hình trong lúc trình duyệt hỏi quyền micro; bấm lần hai sẽ chạy hai luồng song song.
      if (phase !== 'ready') return;
      phase = 'starting'; render();
      recorder = await makeRecorder();
      if (dead) return;
      stepI = 0;
      if (kind === 's_q57') { phase = 'intro'; render(); await speak(item.intro); if (dead) return; }
      if (kind === 's_q810') {
        phase = 'info'; phaseEnd = Date.now() + 45000; render(); beepShort();
        await waitUntil(phaseEnd);
        if (dead) return;
        if (item.caller) { phase = 'intro'; render(); await speak(item.caller); if (dead) return; }
      }
      runStep();
    }
    async function runStep() {
      const s = steps[stepI];
      for (sayN = 1; sayN <= s.say; sayN++) {
        phase = 'listen'; render();
        if (sayN > 1) { await pause(700); if (dead) return; }
        await speak(s.question);
        if (dead) return;
      }
      phase = 'prep'; phaseEnd = Date.now() + s.prep * 1000; render(); beepShort();
      await waitUntil(phaseEnd);
      if (dead) return;
      phase = 'speak'; live = ''; skipNow = false; phaseEnd = Date.now() + s.seconds * 1000; render(); beep();
      if (recorder) recorder.start();
      rec = makeRecognizer('en-US', t => { live = t; const el = $('#live'); if (el) el.textContent = t; });
      if (rec) rec.start();
      await waitUntil(phaseEnd);
      skipNow = false;
      if (dead) return;
      parts[stepI].transcript = rec ? await rec.stop() : '';
      rec = null;
      const r = recorder ? await recorder.stop() : null;
      audio[stepI] = r && r.url; blobs[stepI] = r && r.blob;
      if (dead) return;
      stepI++;
      if (stepI < steps.length) return runStep();
      if (recorder) { recorder.close(); recorder = null; }
      phase = 'review'; render();
    }
    function grade() {
      $$('[data-tr]').forEach(t => { parts[Number(t.dataset.tr)].transcript = t.value.trim(); });
      if (!parts.some(p => p.transcript)) return toast('Chưa có câu trả lời nào để chấm', 'bad');
      const att = { id: uid(), t: Date.now(), kind, topic: item.topic, item, parts: parts.map(p => Object.assign({}, p)), seconds: steps.reduce((a, s) => a + s.seconds, 0), result: null, rec: [] };
      S.attempts.push(att);
      gain(C.XP.speaking, 'làm bài ' + info.short);
      progress('speaking', 1);
      uploadRecordings(att.id, blobs.slice());
      gradeAttempt(att);
    }
    view.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'other') return route();
      if (act === 'begin') return begin();
      if (act === 'done-now') { skipNow = true; return; }
      if (act === 'grade') return grade();
      if (act === 'redo') { parts.forEach(p => { p.transcript = ''; }); audio.length = 0; blobs.length = 0; phase = 'ready'; render(); }
    };
    render();
  }

  async function gradeAttempt(att) {
    const info = TASK_INFO[att.kind];
    const myHash = location.hash;
    view.innerHTML = page(taskHead(info, att.item) + `<div class="card card-pad center-col"><div class="spinner"></div><p>AI đang chấm bài… <span id="el">0</span> giây</p><p class="small muted">Model ${esc(SET.modelStrong)} thường mất 20–60 giây. Bài đã được lưu; bạn có thể rời trang, chấm xong sẽ có thông báo và xem lại trong Lịch sử.</p></div>`);
    const t0 = Date.now();
    const tk = setInterval(() => { const el = $('#el'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
    try {
      const isW = att.kind.startsWith('w_');
      const input = isW
        ? { kind: att.kind, task: taskText(att.kind, att.item), answer: att.answer, minutes: Math.max(1, Math.round(att.seconds / 60)), recurring: topRecurring() }
        : {
          kind: att.kind, intro: att.kind === 's_q57' ? att.item.intro : '',
          parts: att.parts.map(p => ({ question: p.question, seconds: p.seconds, transcript: p.transcript })), recurring: topRecurring(),
          passage: att.kind === 's_q12' ? att.item.text : undefined,
          info: att.kind === 's_q810' ? { title: att.item.title, lines: att.item.lines, caller: att.item.caller } : undefined,
        };
      const r = await runAI(isW ? 'grade_writing' : 'grade_speaking', input);
      const a = S.attempts.find(x => x.id === att.id);
      if (a) {
        a.result = r;
        (r.recurring || []).forEach(l => { const key = String(l).toLowerCase().trim().slice(0, 40); if (key) S.recurring[key] = (S.recurring[key] || 0) + 1; });
        save();
      }
      clearInterval(tk);
      if (location.hash === myHash) showAttempt(a || att);
      else toast('Đã chấm xong bài ' + info.short + '. Xem trong Lịch sử.', 'ok');
    } catch (e) {
      clearInterval(tk);
      save();
      if (location.hash === myHash) showError(e, () => gradeAttempt(att), 'Bài đã được lưu. Bạn có thể chấm lại sau trong Lịch sử.');
      else toast('Chấm bài lỗi: ' + e.message, 'bad');
    }
  }

  const section = (title, inner) => `<div class="card card-pad res-sec"><div class="res-title">${title}</div>${inner}</div>`;
  function renderResult(a) {
    const r = a.result;
    const sc = scoreOf(a);
    const pct = Math.round((100 * sc.score) / (sc.max || 1));
    let html = `<div class="card score-hero"><div class="ring" style="--p:${pct}"><div><b>${sc.score}</b><small>/ ${sc.max}</small></div></div><div style="flex:1;min-width:240px"><div class="eyebrow">Điểm ước lượng của AI (thang ETS)</div><p>${esc(r.summary_vi)}</p><button class="btn ghost sm" data-act="report">${I('flag')}Báo sai</button></div></div>`;
    if (a.kind.startsWith('w_')) {
      if (r.task_check && r.task_check.length) html += section('Yêu cầu của đề', r.task_check.map(t => `<div class="check-row ${t.met ? 'ok' : 'bad'}">${I(t.met ? 'circle-check-big' : 'circle-x')}<div><b>${esc(t.requirement)}</b><span>${esc(t.note_vi)}</span></div></div>`).join(''));
    } else {
      const isRead = a.kind === 's_q12';
      html += section(isRead ? 'Nhận xét' : 'Từng câu', r.parts.map((p, i) => `<div class="part-res"><div class="row"><b>${partLabel(a.kind, i)}</b><span class="score-chip">${p.score}<small>/${p.score_max || PART_MAX[a.kind] || 3}</small></span></div><p>${esc(p.comment_vi)}</p>${p.better_answer ? `<details><summary>${isRead ? 'Đoạn văn có đánh dấu chỗ ngắt hơi ( / )' : 'Câu trả lời mẫu'}</summary><div class="model">${nl2br(p.better_answer)}</div><button class="btn sm ghost" data-say="${esc(String(p.better_answer).replace(/\s*\/\s*/g, ' '))}">${I('volume-2')}Nghe mẫu</button></details>` : ''}</div>`).join(''));
      if (isRead && a.parts[0]) {
        const d = C.readingDiff(a.item.text, a.parts[0].transcript);
        html += section('Đối chiếu với đoạn văn', `<p class="small muted">Máy nghe khớp <b>${d.matched}/${d.total}</b> từ (${d.pct}%). Từ tô đỏ là từ máy không nghe ra: có thể bạn đọc sai, đọc lướt hoặc bỏ sót, cũng có thể máy nghe nhầm (hay gặp với số và tên riêng).</p><div class="read-passage diff">${d.words.map(w => (w.ok ? esc(w.w) : `<mark class="miss">${esc(w.w)}</mark>`)).join(' ')}</div>` +
          (r.reading_check && r.reading_check.length ? `<div class="res-title" style="margin-top:14px">Từ cần luyện đọc</div>` + r.reading_check.map(x => `<div class="issue"><div><button class="icon-btn" data-say="${esc(x.word)}">${I('volume-2')}</button><b>${esc(x.word)}</b>${x.heard ? ` → máy nghe thành <s>${esc(x.heard)}</s>` : ' <span class="badge soft">bỏ sót</span>'}</div><span>${esc(x.note_vi || '')}</span></div>`).join('') : ''));
        if (r.intonation_vi && r.intonation_vi.length) html += section('Ngữ điệu và chỗ ngắt hơi', '<ul>' + r.intonation_vi.map(t => `<li>${esc(t)}</li>`).join('') + '</ul><p class="small muted">Máy chỉ có bản chữ nên đây là góp ý chung cho đoạn văn này, không phải nhận xét giọng của bạn.</p>');
      }
    }
    if (r.issues && r.issues.length) html += section('Lỗi cần sửa', r.issues.map(x => `<div class="issue"><div><s>${esc(x.quote)}</s> → <b>${esc(x.fix)}</b>${x.type ? ` <span class="badge soft">${esc(x.type)}</span>` : ''}</div><span>${esc(x.why_vi)}</span></div>`).join(''));
    if (r.upgrades && r.upgrades.length) html += section('Nâng cấp cách diễn đạt', r.upgrades.map(u => `<div class="issue"><div>${esc(u.from)} → <b>${esc(u.to)}</b></div></div>`).join(''));
    if (r.pronunciation_hints_vi && r.pronunciation_hints_vi.length) html += section('Có thể phát âm chưa rõ', '<ul>' + r.pronunciation_hints_vi.map(t => `<li>${esc(t)}</li>`).join('') + '</ul><p class="small muted">Chỉ là phỏng đoán dựa trên những chữ máy nghe nhầm.</p>');
    if (r.improved) html += `<details class="card card-pad res-sec"><summary><b>Bài đã sửa và nâng cấp</b></summary><div class="model">${nl2br(r.improved)}</div></details>`;
    if (r.tips_vi && r.tips_vi.length) html += section('Lần sau nhớ', '<ul>' + r.tips_vi.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>');
    return html;
  }
  function showAttempt(a) {
    const info = TASK_INFO[a.kind] || { title: a.kind, short: a.kind };
    const answerHtml = a.kind.startsWith('w_')
      ? `<div class="answer-box">${nl2br(a.answer)}</div><div class="small muted">${C.countWords(a.answer)} từ · ${Math.max(1, Math.round(a.seconds / 60))} phút</div>`
      : a.parts.map((p, i) => `<div class="review-part"><div class="small">${a.kind === 's_q12' ? '<b>Bản máy nghe được khi bạn đọc to</b>' : (a.kind === 's_q57' || a.kind === 's_q810' ? `<b>${partLabel(a.kind, i)}.</b> ` : '') + esc(p.question)}</div>${a.rec && a.rec[i] ? `<audio controls preload="none" src="/api/recording?attemptId=${encodeURIComponent(a.id)}&i=${i}"></audio>` : ''}<div class="answer-box">${p.transcript ? esc(p.transcript) : '<i class="muted">(không có câu trả lời)</i>'}</div></div>`).join('');
    view.innerHTML = page(`${taskHead(info, a.item)}
      <details class="card card-pad res-sec" ${a.result ? '' : 'open'}><summary><b>Đề bài và bài làm của bạn</b> <span class="small muted">· ${fmtDate(a.t)}</span></summary>${taskHtml(a.kind, a.item)}<div class="res-title" style="margin-top:14px">Bài làm</div>${answerHtml}</details>
      ${a.result ? renderResult(a) : `<div class="card card-pad center-col"><p>Bài này chưa được chấm.</p><button class="btn primary" data-act="regrade">${I('sparkles')}Chấm ngay</button></div>`}
      <div class="row" style="margin-top:16px"><button class="btn primary" data-act="another">${I('shuffle')}Làm đề ${esc(info.short)} khác</button><a class="btn" href="#/toeic">Về TOEIC</a></div>`);
    view.onclick = e => {
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'regrade') gradeAttempt(a);
      if (act === 'another') { if (location.hash === '#/toeic/' + a.kind) route(); else location.hash = '#/toeic/' + a.kind; }
      if (act === 'report') report({ kind: a.kind, item: a.item, result: a.result });
    };
  }
  function viewAttempt(id) {
    const a = S.attempts.find(x => x.id === id);
    if (!a) return viewHistory();
    showAttempt(a);
  }
  function viewHistory() {
    const list = S.attempts.slice().reverse();
    const rec = Object.entries(S.recurring || {}).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const ivs = S.interviews.slice().reverse();
    view.innerHTML = page(`${head('Lịch sử', 'Mọi bài Speaking, Writing và buổi phỏng vấn đã làm, kèm điểm và nhận xét.', 'Khác')}
      ${rec.length ? `<div class="card card-pad"><div class="res-title">Lỗi bạn hay lặp lại</div><div class="row">${rec.map(([k2, n]) => `<span class="badge">${esc(k2)} · ${n}</span>`).join('')}</div><p class="small muted">AI được nhắc các lỗi này khi chấm bài sau để theo dõi.</p></div>` : ''}
      <div class="section-title">${I('mic')}TOEIC (${list.length})</div>
      <div class="card">${list.length ? list.map(attemptRow).join('') : '<div class="empty">Chưa có bài nào.</div>'}</div>
      <div class="section-title">${I('message-square')}Phỏng vấn (${ivs.length})</div>
      <div class="card">${ivs.length ? ivs.map(p => `<a class="list-row" href="#/phong-van" data-iv="${esc(p.id)}"><div class="title"><b>${esc(trackName(p.track))} · ${p.items.length} câu</b><span>${fmtDate(p.t)}</span></div><span class="score-chip">${p.avg}<small>/5</small></span><span class="chev">${I('chevron-right')}</span></a>`).join('') : '<div class="empty">Chưa có buổi nào.</div>'}</div>`);
    view.onclick = e => {
      const iv = e.target.closest('[data-iv]');
      if (iv) { e.preventDefault(); const p = S.interviews.find(x => x.id === iv.dataset.iv); if (p) showSavedInterview(p); }
    };
  }

  // ================= PHỎNG VẤN =================
  function pickCards(track, n) {
    const k = today();
    return CARDS.cards.filter(c => c.track === track)
      .map(c => { const m = S.concepts[c.id]; return { c, pri: (m ? m.last * 10 - Math.min(10, C.diffDays(m.day || k, k)) : 0) + Math.random() * 4 }; })
      .sort((a, b) => a.pri - b.pri).slice(0, n).map(x => x.c);
  }
  const flatTurns = it => it.turns.map(t => ({ role: t.role, text: t.role === 'interviewer' ? [t.feedback, t.text].filter(Boolean).join(' ') : t.text }));
  const stars = n => '<span class="stars">' + [1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('') + '</span>';
  // "Dự án của bạn": không dùng thẻ kiến thức mà hỏi về code thật; mỗi "thẻ" là một đoạn của một file (id project:<file>#<đoạn>).
  const PROJECT_TRACK = 'project';
  const allTracks = () => Object.assign({}, CARDS.tracks, { [PROJECT_TRACK]: 'Dự án của bạn' });
  const trackName = k => allTracks()[k] || k;
  function cardFor(id) {
    const c = CARDS.cards.find(x => x.id === id);
    if (c) return c;
    const m = /^project:(.+)#(\d+)$/.exec(String(id));
    if (m) return { id, track: PROJECT_TRACK, concept: m[1] + ' (đoạn ' + (Number(m[2]) + 1) + ')', file: m[1], chunk: Number(m[2]), sources: [] };
    return { id, concept: id, sources: [] };
  }
  // Ưu tiên đoạn chưa hỏi hoặc điểm thấp; nếu đủ file thì mỗi câu một file khác nhau.
  function pickProjectCards(info, n) {
    const k = today();
    const all = [];
    (info.files || []).filter(f => f.ok).forEach(f => f.chunks.forEach((ch, i) => all.push({ id: 'project:' + f.path + '#' + i, track: PROJECT_TRACK, concept: f.path + ' · dòng ' + ch.start + '–' + ch.end, file: f.path, chunk: i, sources: [] })));
    const ranked = all.map(c => { const m = S.concepts[c.id]; return { c, pri: (m ? m.last * 10 - Math.min(10, C.diffDays(m.day || k, k)) : 0) + Math.random() * 4 }; })
      .sort((a, b) => a.pri - b.pri).map(x => x.c);
    const out = [], usedFiles = new Set();
    ranked.forEach(c => { if (out.length < n && !usedFiles.has(c.file)) { out.push(c); usedFiles.add(c.file); } });
    ranked.forEach(c => { if (out.length < n && !out.includes(c)) out.push(c); });
    return out;
  }
  function renderProjectBox() {
    api('/project/files').then(info => {
      const box = $('#projBox');
      if (!box) return;
      const nm = $('#projName'); if (nm) nm.textContent = info.name || '';
      if (!info.exists) { box.innerHTML = `<div class="empty">Không thấy thư mục <code>${esc(info.dir)}</code>. Sửa trong <a href="#/cai-dat">Cài đặt</a>.</div>`; return; }
      box.innerHTML = info.files.length ? info.files.map(f => {
        const asked = f.ok ? f.chunks.map((c, i) => S.concepts['project:' + f.path + '#' + i]).filter(Boolean) : [];
        const last = asked.length ? Math.min(...asked.map(m => m.last)) : null;
        return `<div class="list-row"><div class="title"><b><code>${esc(f.path)}</code></b><span>${f.ok ? f.lines + ' dòng · ' + f.chunks.length + ' đoạn · ' + (asked.length ? 'đã hỏi ' + asked.length + ' đoạn' : 'chưa hỏi') : esc(f.error)}</span></div>${f.ok ? (last !== null ? `<span class="badge ${last >= 4 ? 'ok' : last <= 2 ? 'bad' : ''}">thấp nhất ${last}/5</span>` : '') : '<span class="badge bad">không đọc được</span>'}</div>`;
      }).join('') : '<div class="empty">Chưa chọn file nào. Thêm danh sách file trong <a href="#/cai-dat">Cài đặt</a>.</div>';
    }).catch(e => { const box = $('#projBox'); if (box) box.innerHTML = `<div class="empty">Không đọc được danh sách file: ${esc(e.message)}</div>`; });
  }

  function viewInterview() {
    const cfg = Object.assign({ track: 'rn', n: 3, lang: 'vi', mode: 'type' }, S.ivCfg || {});
    if (!allTracks()[cfg.track]) cfg.track = Object.keys(CARDS.tracks)[0] || 'rn';
    function renderSetup() {
      const k = today();
      const isProj = cfg.track === PROJECT_TRACK;
      const cardsOf = CARDS.cards.filter(c => c.track === cfg.track);
      const staleN = cardsOf.filter(c => C.cardStale(c, k)).length;
      const lower = isProj
        ? `<div class="section-title">${I('code-xml')}Dự án của bạn · <span id="projName"></span><span class="spacer"></span><a class="btn ghost sm" href="#/cai-dat">Đổi trong Cài đặt</a></div>
          <div class="card" id="projBox"><div class="empty">Đang đọc danh sách file…</div></div>
          <p class="small muted">AI hỏi như người phỏng vấn thật về chính code của bạn: vì sao thiết kế vậy, luồng chạy, xử lý lỗi, mở rộng thế nào. Mỗi câu dựa trên một đoạn khoảng 200 dòng. Server chỉ đọc những file trong danh sách này; file .env và file có tên kiểu secret, credential không bao giờ được đọc, và chuỗi trông như khóa bí mật được che trước khi gửi cho AI.</p>`
        : `<div class="section-title">${I('brain')}Thẻ kiến thức · ${esc(trackName(cfg.track))} <span class="spacer"></span><span class="small muted">${cardsOf.length} thẻ${staleN ? ' · ' + staleN + ' thẻ cần kiểm lại' : ''} · AI chỉ hỏi trong phạm vi thẻ</span></div>
          <div class="card">${cardsOf.map(c => { const m = S.concepts[c.id]; const stale = C.cardStale(c, k); return `<div class="list-row"><div class="title"><b>${esc(c.concept)}</b><span>${m ? 'Lần gần nhất ' + m.last + '/5 · đã hỏi ' + m.n + ' lần' : 'Chưa hỏi'} · ${esc(c.applies_to || '')}</span></div>${stale ? `<span class="badge warn" title="Kiểm lần cuối ${esc(c.verified || '?')}, quá ${C.CARD_STALE_DAYS} ngày. Xem docs/cap-nhat-the-kien-thuc.md">cần kiểm lại</span>` : ''}${m ? `<span class="badge ${m.last >= 4 ? 'ok' : m.last <= 2 ? 'bad' : ''}">${m.last}/5</span>` : ''}</div>`; }).join('')}</div>`;
      const past = S.interviews.slice(-5).reverse();
      view.innerHTML = page(`${head('Phòng phỏng vấn', 'AI đóng vai người phỏng vấn thực tập mobile. Nó hỏi, bạn trả lời, nó hỏi vặn theo đúng câu bạn vừa nói. Hết buổi có điểm từng câu và câu trả lời mẫu.', 'Học')}
        <div class="card card-pad setup">
          <div class="setup-row"><span>Chủ đề</span><div class="seg">${Object.entries(allTracks()).map(([k2, v]) => `<button class="${cfg.track === k2 ? 'on' : ''}" data-cfg="track" data-v="${k2}">${esc(v)}</button>`).join('')}</div></div>
          <div class="setup-row"><span>Số câu</span><div class="seg">${[3, 5].map(n => `<button class="${cfg.n === n ? 'on' : ''}" data-cfg="n" data-v="${n}">${n} câu</button>`).join('')}</div></div>
          <div class="setup-row"><span>Ngôn ngữ</span><div class="seg"><button class="${cfg.lang === 'vi' ? 'on' : ''}" data-cfg="lang" data-v="vi">Tiếng Việt</button><button class="${cfg.lang === 'en' ? 'on' : ''}" data-cfg="lang" data-v="en">English</button></div></div>
          <div class="setup-row"><span>Trả lời bằng</span><div class="seg"><button class="${cfg.mode === 'type' ? 'on' : ''}" data-cfg="mode" data-v="type">Gõ phím</button><button class="${cfg.mode === 'voice' ? 'on' : ''}" data-cfg="mode" data-v="voice" ${SR ? '' : 'disabled title="Trình duyệt không hỗ trợ"'}>Giọng nói</button></div></div>
          <div class="row"><button class="btn primary" data-act="start">${I('play')}Bắt đầu phỏng vấn</button><span class="small muted">Mỗi lượt AI cần khoảng 10–15 giây để suy nghĩ.</span></div>
        </div>
        ${lower}
        ${past.length ? `<div class="section-title">${I('history')}Buổi gần đây</div><div class="card">${past.map(p => `<a class="list-row" href="#/phong-van" data-iv="${esc(p.id)}"><div class="title"><b>${esc(trackName(p.track))} · ${p.items.length} câu</b><span>${fmtDate(p.t)}</span></div><span class="score-chip">${p.avg}<small>/5</small></span><span class="chev">${I('chevron-right')}</span></a>`).join('')}</div>` : ''}`);
      if (isProj) renderProjectBox();
    }
    view.onclick = e => {
      const c = e.target.closest('[data-cfg]');
      if (c) { cfg[c.dataset.cfg] = c.dataset.cfg === 'n' ? Number(c.dataset.v) : c.dataset.v; S.ivCfg = Object.assign({}, cfg); save(); return renderSetup(); }
      if (e.target.closest('[data-act="start"]')) return startSession(Object.assign({}, cfg));
      const iv = e.target.closest('[data-iv]');
      if (iv) { e.preventDefault(); const p = S.interviews.find(x => x.id === iv.dataset.iv); if (p) showSavedInterview(p); }
    };
    renderSetup();
  }

  async function startSession(cfg) {
    const isProj = cfg.track === PROJECT_TRACK;
    let cards;
    if (isProj) {
      const myHash = location.hash;
      let info;
      try { info = await api('/project/files'); } catch (e) { return toast('Không đọc được danh sách file dự án: ' + e.message, 'bad'); }
      if (location.hash !== myHash) return;
      cards = pickProjectCards(info, cfg.n);
      if (!cards.length) return toast('Chưa đọc được file nào của dự án. Kiểm tra thư mục và danh sách file trong Cài đặt.', 'bad');
    } else cards = pickCards(cfg.track, cfg.n);
    if (!cards.length) return toast('Chủ đề này chưa có thẻ kiến thức', 'bad');
    const sess = { id: uid(), t: Date.now(), track: cfg.track, lang: cfg.lang, mode: cfg.mode, items: cards.map(card => ({ card, turns: [], followupsLeft: 2, state: 'asking' })), i: 0, busy: false, error: null, done: false, summary: null };
    let rec = null, dead = false, lastCall = null, draft = '';
    onCleanup(() => { dead = true; if (rec) rec.stop(); });
    const cur = () => sess.items[sess.i];
    function render() {
      if (sess.done) return renderSummary(sess);
      const it = cur();
      const bubbles = sess.items.slice(0, sess.i + 1).map((x, qi) => `<div class="qsep">Câu ${qi + 1} · ${esc(x.card.concept)}</div>` + (x.code ? `<details class="code-peek"><summary>Xem đoạn code đang được hỏi</summary><pre><code>${esc(x.code)}</code></pre></details>` : '') + x.turns.map(t => `<div class="bubble ${t.role === 'interviewer' ? 'ai' : 'me'}">${t.feedback ? `<div class="fb">${esc(t.feedback)}</div>` : ''}${t.text ? `<div>${nl2br(t.text)}</div>` : ''}</div>`).join('')).join('');
      let foot = '';
      if (!sess.busy && !sess.error) {
        if (it.state === 'answer') foot = `<div class="card card-pad composer"><textarea class="input" id="msg" rows="4" placeholder="${cfg.mode === 'voice' ? 'Bấm micro rồi nói, chữ sẽ hiện ở đây. Sửa lại nếu cần.' : 'Trả lời như đang phỏng vấn thật… (Ctrl+Enter để gửi)'}">${esc(draft)}</textarea><div class="row">${SR ? `<button class="btn ${rec ? 'danger' : ''}" data-act="mic">${I(rec ? 'square' : 'mic')}${rec ? 'Dừng ghi' : 'Nói'}</button>` : ''}<button class="btn primary" data-act="send">${I('send')}Gửi</button><span class="small muted">Câu ${sess.i + 1}/${sess.items.length} · còn ${it.followupsLeft} lần hỏi vặn</span></div></div>`;
        else if (it.state === 'next') foot = `<div class="row center"><button class="btn primary" data-act="next">${sess.i < sess.items.length - 1 ? 'Câu tiếp theo' + I('arrow-right') : I('trophy') + 'Kết thúc và xem tổng kết'}</button></div>`;
      }
      view.innerHTML = page(`<div class="game-head"><a class="btn ghost sm" href="#/phong-van">${I('chevron-left')}Thoát</a><b>Phỏng vấn ${esc(trackName(sess.track))}</b><span class="spacer"></span><span class="pill">Câu ${sess.i + 1}/${sess.items.length}</span></div>
        <div class="chat">${bubbles}${sess.busy ? `<div class="bubble ai thinking"><span class="dots"><i></i><i></i><i></i></span>${sess.busyText || 'Người phỏng vấn đang suy nghĩ…'} <span id="el">0</span>s</div>` : ''}${sess.error ? `<div class="bubble err">${esc(sess.error)} <button class="btn sm" data-act="retry">${I('rotate-ccw')}Thử lại</button></div>` : ''}</div>${foot}`, 'interview');
      window.scrollTo(0, document.body.scrollHeight);
      const ta = $('#msg');
      if (ta && cfg.mode === 'type') ta.focus();
    }
    async function call(fn, label) {
      sess.busy = true; sess.error = null; sess.busyText = label; lastCall = [fn, label];
      const t0 = Date.now();
      render();
      const tk = setInterval(() => { const el = document.getElementById('el'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
      try { await fn(); }
      catch (e) { sess.error = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản trong Antigravity rồi bấm Thử lại.' : 'AI lỗi: ' + e.message; }
      finally { clearInterval(tk); sess.busy = false; }
      if (!dead) render();
    }
    async function ask() {
      const it = cur();
      const avoid = S.askedQs[it.card.id] || [];
      const r = isProj
        ? await runAI('interview_ask_project', { file: it.card.file, chunk: it.card.chunk, lang: sess.lang, avoid })
        : await runAI('interview_ask', { card: it.card, lang: sess.lang, avoid });
      if (isProj && !it.code) {
        try { it.code = (await api('/project/excerpt?file=' + encodeURIComponent(it.card.file) + '&chunk=' + it.card.chunk)).text; } catch (e) { /* chỉ để xem, không bắt buộc */ }
      }
      it.turns.push({ role: 'interviewer', text: r.question });
      it.state = 'answer';
      S.askedQs[it.card.id] = (S.askedQs[it.card.id] || []).concat(r.question).slice(-10);
      save();
      if (sess.lang === 'en') speak(r.question);
    }
    async function reply() {
      const it = cur();
      const r = isProj
        ? await runAI('interview_reply_project', { file: it.card.file, chunk: it.card.chunk, lang: sess.lang, turns: flatTurns(it), followupsLeft: it.followupsLeft })
        : await runAI('interview_reply', { card: it.card, lang: sess.lang, turns: flatTurns(it), followupsLeft: it.followupsLeft });
      if (r.action === 'followup' && it.followupsLeft > 0) { it.followupsLeft--; it.turns.push({ role: 'interviewer', feedback: r.feedback, text: r.followup }); it.state = 'answer'; if (sess.lang === 'en') speak(r.followup); }
      else { it.turns.push({ role: 'interviewer', feedback: r.feedback, text: '' }); it.state = 'next'; }
    }
    async function summarize() {
      const r = await runAI('interview_summary', { lang: sess.lang, items: sess.items.map(it => ({ card: it.card, turns: flatTurns(it) })) });
      sess.summary = r; sess.done = true;
      const k = today();
      const scores = r.items.map(x => Math.max(1, Math.min(5, Math.round(Number(x.score) || 1))));
      r.items.forEach((x, i) => {
        const id = sess.items[i].card.id;
        const m = S.concepts[id] || { n: 0, sum: 0 };
        S.concepts[id] = { n: m.n + 1, sum: (m.sum || 0) + scores[i], last: scores[i], day: k };
      });
      const avg = round1(scores.reduce((a, b) => a + b, 0) / scores.length);
      S.interviews.push({ id: sess.id, t: sess.t, track: sess.track, lang: sess.lang, avg, items: sess.items.map(it => Object.assign({ cardId: it.card.id, turns: it.turns }, isProj ? { concept: it.card.concept } : {})), summary: r });
      gain(C.XP.interview + C.XP.interview_q * sess.items.length, 'buổi phỏng vấn');
      progress('interview', 1);
      if (avg >= 4) celebrate();
    }
    async function toggleMic() {
      const ta = $('#msg');
      if (rec) { const r = rec; rec = null; draft = ta ? ta.value : draft; await r.stop(); return render(); }
      draft = ta ? ta.value : '';
      const base = draft ? draft.trim() + ' ' : '';
      rec = makeRecognizer(sess.lang === 'en' ? 'en-US' : 'vi-VN', t => { draft = base + t; const el = $('#msg'); if (el) el.value = draft; });
      if (rec) rec.start();
      render();
    }
    async function send() {
      const ta = $('#msg');
      const text = (ta ? ta.value : draft).trim();
      if (!text) return toast('Trả lời vài câu đã nhé', 'bad');
      if (rec) { const r = rec; rec = null; await r.stop(); }
      draft = '';
      cur().turns.push({ role: 'candidate', text });
      cur().state = 'wait';
      call(reply, 'Người phỏng vấn đang nghe và suy nghĩ…');
    }
    view.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'send') return send();
      if (act === 'mic') return toggleMic();
      if (act === 'retry' && lastCall) return call(lastCall[0], lastCall[1]);
      if (act === 'next') { if (sess.i < sess.items.length - 1) { sess.i++; return call(ask, 'Người phỏng vấn đang chọn câu hỏi…'); } return call(summarize, 'Người phỏng vấn đang tổng kết buổi (model mạnh, khoảng 20–60 giây)…'); }
      if (act === 'again') return route();
      if (act === 'report') return report({ kind: 'interview', track: sess.track, items: sess.items.map(it => ({ cardId: it.card.id, turns: it.turns })), summary: sess.summary });
    };
    view.oninput = e => { if (e.target.id === 'msg') draft = e.target.value; };
    document.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && $('#msg')) { e.preventDefault(); send(); } };
    call(ask, 'Người phỏng vấn đang chọn câu hỏi…');
  }

  function renderSummary(sess, saved) {
    const r = sess.summary;
    const items = r.items.map((x, i) => {
      const card = (sess.items[i] && sess.items[i].card) || { concept: x.cardId, sources: [] };
      const score = Math.max(1, Math.min(5, Math.round(Number(x.score) || 1)));
      return `<div class="card card-pad res-sec"><div class="row"><b>Câu ${i + 1} · ${esc(card.concept)}</b><span class="spacer"></span>${stars(score)}</div><p><b>Làm tốt:</b> ${esc(x.good)}</p><p><b>Còn thiếu:</b> ${esc(x.missing)}</p><details><summary>Câu trả lời mẫu</summary><div class="model">${nl2br(x.model_answer)}</div></details>${saved && sess.items[i] ? `<details><summary>Xem lại cuộc hỏi đáp</summary>${sess.items[i].turns.map(t => `<div class="bubble ${t.role === 'interviewer' ? 'ai' : 'me'}">${t.feedback ? `<div class="fb">${esc(t.feedback)}</div>` : ''}${t.text ? nl2br(t.text) : ''}</div>`).join('')}</details>` : ''}${(card.sources || []).length ? `<div class="small muted src">Nguồn để đối chiếu: ${card.sources.map(s => `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.replace(/^https?:\/\//, '').slice(0, 60))}</a>`).join(' · ')}</div>` : ''}</div>`;
    }).join('');
    view.innerHTML = page(`${head('Tổng kết buổi phỏng vấn', esc(r.overall), esc(trackName(sess.track)))}${items}<div class="row" style="margin-top:12px"><button class="btn primary" data-act="again">${I('rotate-ccw')}Phỏng vấn tiếp</button><button class="btn ghost" data-act="report">${I('flag')}Báo sai</button><a class="btn" href="#/">Về Hôm nay</a></div>`);
  }
  function showSavedInterview(p) {
    const sess = { track: p.track, summary: p.summary, items: p.items.map(x => ({ card: x.concept ? Object.assign({}, cardFor(x.cardId), { concept: x.concept }) : cardFor(x.cardId), turns: x.turns || [] })) };
    renderSummary(sess, true);
    view.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'again') { if (location.hash === '#/phong-van') route(); else location.hash = '#/phong-van'; }
      if (b.dataset.act === 'report') report({ kind: 'interview', saved: p.id, summary: p.summary });
    };
  }

  // ================= CÀI ĐẶT =================
  function viewSettings() {
    const modelField = (name, val) => `<input class="input" name="${name}" value="${esc(val)}" data-model>`;
    view.innerHTML = page(`${head('Cài đặt', 'Ngày thi, mục tiêu và nguồn AI.', 'Khác')}
      <div class="card card-pad"><form id="setForm" class="form">
        <label><span>Ngày thi TOEIC</span><input class="input" type="date" name="toeicDate" value="${esc(SET.toeicDate)}"></label>
        <label><span>Hạn nộp khóa luận</span><input class="input" type="date" name="thesisDate" value="${esc(SET.thesisDate)}"></label>
        <label><span>Mục tiêu giờ làm khóa luận</span><input class="input" type="number" min="1" name="thesisTargetHours" value="${esc(SET.thesisTargetHours)}"></label>
        <label><span>Model nhanh <small>soạn câu, hỏi đáp phỏng vấn, điền từ</small></span><span id="mFast">${modelField('modelFast', SET.modelFast)}</span></label>
        <label><span>Model mạnh <small>chấm Writing/Speaking, tổng kết phỏng vấn</small></span><span id="mStrong">${modelField('modelStrong', SET.modelStrong)}</span></label>
        <label><span>Đường dẫn agy.exe</span><input class="input" name="agyPath" value="${esc(SET.agyPath)}"></label>
        <label><span>Thư mục dự án <small>cho chủ đề "Dự án của bạn" ở Phòng phỏng vấn</small></span><input class="input" name="projectDir" value="${esc(SET.projectDir || '')}" spellcheck="false"></label>
        <label><span>File quan trọng của dự án <small>mỗi dòng một đường dẫn tương đối trong thư mục dự án, tối đa 12 file; .env và file bí mật luôn bị bỏ qua</small></span><textarea class="input" name="projectFiles" rows="6" spellcheck="false">${esc(SET.projectFiles || '')}</textarea></label>
        <div class="row"><button type="button" class="btn" data-act="projcheck">${I('code-xml')}Lưu và kiểm tra file dự án</button></div>
        <div id="projOut" class="small"></div>
        <div class="row"><button class="btn primary">${I('check')}Lưu</button><button type="button" class="btn" data-act="test">${I('zap')}Thử gọi AI</button><span id="testOut" class="small muted"></span></div>
      </form></div>
      <div class="section-title">${I('archive')}Dữ liệu</div>
      <div class="card card-pad"><div class="row"><button class="btn" data-act="export">Tải bản sao lưu (JSON)</button></div><p class="small muted">Tiến độ, từ vựng và bài làm nằm trong thư mục <code>data/user</code> của dự án, không đưa lên GitHub.</p></div>
      <div class="section-title">${I('lightbulb')}Vì sao câu hỏi không bị cũ</div>
      <div class="card card-pad prose small"><ul>
        <li>Không có ngân hàng câu cố định: mỗi lần chơi, AI soạn câu mới dựa trên chính những từ bạn đang cần ôn.</li>
        <li>Lặp lại từ và khái niệm, không lặp lại câu hỏi. Từ bạn hay sai sẽ quay lại dưới câu khác.</li>
        <li>Phỏng vấn dựa trên thẻ kiến thức có nguồn chính thức; AI hỏi vặn theo câu bạn vừa trả lời nên không buổi nào giống buổi nào.</li>
        <li>Thấy câu sai thì bấm Báo sai, mọi báo cáo nằm trong <code>data/user/reports.json</code> để sửa.</li>
      </ul></div>`);
    api('/models').then(j => {
      if (!j.models || !j.models.length) return;
      const sel = (name, val) => `<div class="select"><select name="${name}">${(j.models.some(m => m.id === val) ? [] : [{ id: val, name: val }]).concat(j.models).map(m => `<option value="${esc(m.id)}" ${m.id === val ? 'selected' : ''}>${esc(m.name)} (${esc(m.id)})</option>`).join('')}</select></div>`;
      const f = $('#mFast'), s = $('#mStrong');
      if (f) f.innerHTML = sel('modelFast', SET.modelFast);
      if (s) s.innerHTML = sel('modelStrong', SET.modelStrong);
    }).catch(() => {});
    $('#setForm').onsubmit = async e => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      try { const j = await api('/settings', 'PUT', body); SET = j.settings; toast('Đã lưu cài đặt', 'ok'); renderTop(); }
      catch (err) { toast('Không lưu được: ' + err.message, 'bad'); }
    };
    view.onclick = async e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'test') {
        const out = $('#testOut');
        out.textContent = 'Đang gọi model nhanh…';
        const t0 = Date.now();
        try { const r = await runAI('word_fill', { word: 'reassure' }); out.textContent = 'Chạy được sau ' + Math.round((Date.now() - t0) / 1000) + ' giây: ' + r.word + ' ' + (r.ipa || '') + ' = ' + r.meaning; }
        catch (err) { out.textContent = 'Lỗi: ' + err.message; }
      }
      if (b.dataset.act === 'projcheck') {
        const out = $('#projOut');
        out.textContent = 'Đang kiểm…';
        try {
          const j = await api('/settings', 'PUT', Object.fromEntries(new FormData($('#setForm')).entries()));
          SET = j.settings;
          const info = await api('/project/files');
          if (!info.exists) { out.innerHTML = `<span class="badge bad">Không thấy thư mục</span> <code>${esc(info.dir)}</code>`; return; }
          out.innerHTML = info.files.map(f => `<div>${f.ok ? I('circle-check-big') : I('circle-x')} <code>${esc(f.path)}</code> · ${f.ok ? f.lines + ' dòng, ' + f.chunks.length + ' đoạn' : esc(f.error)}</div>`).join('') || 'Danh sách file trống.';
        } catch (err) { out.textContent = 'Lỗi: ' + err.message; }
      }
      if (b.dataset.act === 'export') {
        const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), state: S, vocab: V }, null, 1)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'tram-hoc-sao-luu-' + today() + '.json';
        document.body.appendChild(a); a.click(); a.remove();
      }
    };
  }

  // ---------------- Khởi động ----------------
  async function boot() {
    try {
      const j = await api('/state');
      S = Object.assign(blankState(), j.state || {});
      V = j.vocab || [];
      // Từ đang "AI đang điền…" lúc tải lại trang sẽ không bao giờ được điền nữa, nên bỏ nhãn đó.
      if (V.some(w => w.pending)) { V.forEach(w => { if (w.pending) w.pending = false; }); saveVocab(); }
      SET = j.settings || {};
      try { const r = await fetch('data/cards/cards.json', { cache: 'no-store' }); CARDS = await r.json(); } catch (e) { /* không có thẻ */ }
    } catch (e) {
      view.innerHTML = '<div class="card card-pad empty">Không kết nối được server của Trạm học.<br>Nhấp đúp <code>start.bat</code> (hoặc chạy <code>node server/server.js</code>) rồi mở <b>http://localhost:8777</b>.</div>';
      return;
    }
    window.addEventListener('hashchange', route);
    route();
    pollAi();
  }
  boot();
})();
