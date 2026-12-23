/* Đo học thật (23/12/2026): đồng hồ giờ học theo kỹ năng, theo dõi một bài đã xem tới đâu, và các khối "đã làm".
   Luật nằm ở js/core.js (nhóm study*, lessonRun*, ieltsRoadmapSync). File này chỉ nghe thao tác, cộng giây và vẽ.
   app.js gọi TramDoHoc(K) một lần lúc mở web. */
window.TramDoHoc = function (K) {
  'use strict';
  const { C, esc, I, viDate } = K;
  const STEP = 5000;   // mỗi 5 giây xét một lần
  const KEEP = 30;     // gom đủ 30 giây mới gửi lên server một lần
  let act = 0, heard = 0, last = Date.now(), unsaved = 0, over = '', cur = null;

  // ---------- Thao tác và âm thanh ----------
  const touch = () => { act = Date.now(); };
  ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove', 'scroll'].forEach(n => document.addEventListener(n, touch, { capture: true, passive: true }));
  const beat = e => { if (e.target && !e.target.paused) heard = Date.now(); };
  document.addEventListener('timeupdate', beat, true);
  // Băng phát bằng new Audio() không nằm trong trang nên sự kiện không tới document: nghe thẳng trên từng máy phát
  const known = new WeakSet(), play0 = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!known.has(this)) { known.add(this); this.addEventListener('timeupdate', beat); }
    return play0.apply(this, arguments);
  };
  const inPdf = () => { const a = document.activeElement; return !!a && a.tagName === 'IFRAME' && document.hasFocus(); };

  function tick() {
    const now = Date.now(), sec = Math.min(now - last, STEP * 3) / 1000;
    last = now;
    if (!K.ready()) return;
    if (C.studyActive({ now, act, hidden: document.hidden, sound: now - heard < 3000 || K.recording(), pdf: inPdf() })) {
      const sk = over || K.skill();
      if (sk) { K.put(C.studyTimeAdd(K.state(), sk, sec)); unsaved += sec; }
      if (cur) cur.time(sec);
    }
    if (cur) cur.look();
    if (unsaved >= KEEP) flush();
    K.sync();
  }
  function flush() { if (!unsaved) return; unsaved = 0; K.save(); }
  setInterval(tick, STEP);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { tick(); flush(); } else last = Date.now(); });
  window.addEventListener('pagehide', flush);

  // Đổi trang: cộng nốt phần của trang cũ. skill: trang tự biết mình thuộc kỹ năng nào (ôn câu sai, unit sách)
  function leave() { tick(); flush(); over = ''; if (cur) { cur.stop(); cur = null; } }
  function setSkill(s) { over = s || ''; }

  // ---------- Theo dõi một bài chiến thuật hoặc bài theo dạng đề ----------
  // o: { root: khối chứa bài đọc, các phần mang data-ls; box: nơi vẽ tiến độ; ex: [{ id, name }] bài tập trong bài; again }
  function track(l, o) {
    if (cur) cur.stop();
    const parts = Array.from(o.root.querySelectorAll('[data-ls]')), st = () => C.lessonRunState(K.state(), l, ids());
    const words = parts.map(p => p.innerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ')).join(' ').split(/\s+/).filter(Boolean).length;
    let ex = o.ex || null, wait = 0, dead = false;
    const ids = () => (ex ? ex.map(x => x.id) : null);
    const open = () => K.put(C.lessonRunOpen(K.state(), l.id, Object.assign({ n: parts.length, need: C.lessonNeedSec(words) }, ex ? { x: ids() } : {}), undefined, o.again || ''));
    const paint = () => { if (!dead && o.box.isConnected) o.box.innerHTML = panelHtml(l, st(), ex || [], o); };
    // Phần nào thấy tới dòng cuối trên màn hình thì tính đã xem
    function look() {
      if (dead || !o.root.isConnected) return;
      const s = K.state().lessonRun[l.id];
      if (!s || s.done) return;
      const got = parts.map((p, i) => { if (s.p.includes(i)) return -1; const r = p.getBoundingClientRect(); return r.height && r.bottom > 0 && r.bottom <= window.innerHeight + 4 ? i : -1; }).filter(i => i >= 0);
      if (got.length) { K.put(C.lessonRunAdd(K.state(), l.id, { p: got })); unsaved = unsaved || 1; paint(); }
    }
    const later = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; look(); }); };
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    open(); paint();
    const me = {
      look, paint, open,
      time(sec) { const s = K.state().lessonRun[l.id]; if (!s || s.done || !o.root.isConnected) return; K.put(C.lessonRunAdd(K.state(), l.id, { s: sec })); paint(); },
      setEx(xs) { ex = xs; open(); paint(); },
      stop() { dead = true; window.removeEventListener('scroll', later); window.removeEventListener('resize', later); if (cur === me) cur = null; },
    };
    cur = me;
    return me;
  }

  // ---------- Vẽ ----------
  const num = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const day = d => viDate(d).slice(0, 5);
  const score = w => (w.few ? 'bỏ trống quá nửa, chưa tính' : w.giay ? 'làm trên giấy' : w.band !== undefined ? (w.band === null ? 'đã chấm' : 'band ' + C.ieltsBandText(w.band)) : 'đúng ' + num(w.ok) + '/' + w.n + ' câu');
  const tone = w => (w.few || (Number(w.n) > 0 && w.ok / w.n < 0.6) ? ' is-few' : '');   // dưới 60% câu đúng thì không tô xanh, cùng mức với nhãn điểm ở bài tập
  const nameOf = (w, ex) => (w.label || (ex.find(x => C.btExOf(x.id).id === w.id) || {}).name || (w.kind === 'mau' ? 'Đề mẫu chính thức' : 'Bài tập trong sách'));
  const workRow = (w, ex) => `<li><span><b>${esc(nameOf(w, ex))}</b> <span class="ls-sc${tone(w)}">${score(w)}</span> · ${day(w.day)}</span>${w.href ? `<a class="btn sm ghost" href="${esc(w.href)}">Xem lại</a>` : w.giay ? '' : `<button type="button" class="btn sm ghost" data-ls-go="${esc(w.id)}">Xem lại</button>`}</li>`;
  const worksHtml = (ws, ex) => (ws.length ? `<ul class="ls-did">${ws.slice(0, 3).map(w => workRow(w, ex)).join('')}</ul>${ws.length > 3 ? `<details class="ls-more"><summary class="small">Xem thêm ${ws.length - 3} bài đã làm</summary><ul class="ls-did">${ws.slice(3).map(w => workRow(w, ex)).join('')}</ul></details>` : ''}` : '');
  function panelHtml(l, s, ex, o) {
    const aim = o.aim ? o.aim() : '';
    if (s.done) return `<section class="ls is-done" aria-label="Tiến độ bài này"><p class="ls-h">${I('circle-check-big')}<b>${s.how === 'web' ? 'Đã học xong' : 'Bạn đã đánh dấu học xong'} ngày ${viDate(s.day)}</b></p>${worksHtml(s.works, ex)}${aim}
      ${s.how === 'web' ? '' : '<button type="button" class="ls-link" data-ls-mark="">Bỏ đánh dấu</button>'}</section>`;
    const li = (ok, name, txt) => `<li class="${ok ? 'ok' : ''}">${I(ok ? 'circle-check-big' : 'circle')}<span><b>${name}</b><small>${txt}</small></span></li>`;
    return `<section class="ls" aria-label="Tiến độ bài này"><p class="ls-h"><b>${s.again ? 'Lộ trình giao học lại bài này. ' : ''}Đủ ba việc là web tự tính xong bài</b></p>
      <ol class="ls-3">${li(s.seen.ok, 'Xem hết bài', s.seen.have + '/' + s.seen.need + ' phần')}${li(s.time.ok, 'Đọc đủ lâu', clock(Math.min(s.time.have, s.time.need)) + ' / ' + clock(s.time.need))}${li(s.graded, 'Chấm một bài tập', s.works.length ? score(s.works.find(w => !w.few) || s.works[0]) : 'chưa chấm bài nào')}</ol>
      ${worksHtml(s.works, ex)}${aim}
      <details class="ls-tay"><summary class="small">Học trên giấy?</summary><button type="button" class="btn sm" data-ls-mark="1">Đánh dấu đã học</button></details></section>`;
  }
  // Dòng "đã làm" trên tiêu đề của một bước
  const did = ws => (ws && ws.length ? `<span class="ls-ok">${I('circle-check-big')}Đã làm, ${score(ws[0])} · ${day(ws[0].day)}</span>` : '');
  // Một bước của trang bài học. Bước đã làm thì gập lại, để mở trang ra là thấy ngay bước chưa xong.
  function step(cls, title, ws, body) {
    return ws && ws.length ? `<details class="card card-pad res-sec ls-step ${cls}"><summary><span class="res-title">${title}</span>${did(ws)}<span class="ls-xem">Xem lại</span></summary>${body}</details>`
      : `<div class="card card-pad res-sec ${cls}"><div class="res-title">${title}</div>${body}</div>`;
  }
  // Phần đọc của bài: đọc xong rồi thì lần sau gập lại
  function doc(l, html) {
    const s = C.lessonRunState(K.state(), l);
    return s.read ? `<details class="ls-doc card"><summary>${I('circle-check-big')}<span><b>Phần đọc</b><small>${s.time.have ? 'Đã đọc ' + C.studyTimeText(s.time.have) : 'Đã học ' + viDate(s.day)}</small></span><span class="ls-xem">Xem lại</span></summary><div>${html}</div></details>` : `<div class="ls-doc">${html}</div>`;
  }
  // Mở đúng khối bài tập đã làm rồi cuộn tới
  function go(id) {
    const b = Array.from(document.querySelectorAll('bt-bai')).find(x => x.getAttribute('k') === id);
    if (!b) return false;
    for (let d = b.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
    const mo = b.querySelector('[data-bt="mo"]');
    if (mo) mo.click();
    (b.closest('.ie-off-row') || b).scrollIntoView({ block: 'start', behavior: 'smooth' });
    return true;
  }
  // Giờ học thật tuần này: có cả giờ và số bài đã chấm để thấy ngồi lâu mà ít làm bài
  function weekHtml(skill) {
    const w = C.studyWeek(K.state());
    if (skill) { const x = w.skills[skill]; return x ? `<span title="Chỉ tính lúc bạn cuộn, gõ, nghe hoặc nói. Quá 1 phút không thao tác thì ngừng đếm.">Tuần này học thật <b>${C.studyTimeText(x.sec)}</b></span>` : ''; }
    // Cộng số phút đã làm tròn của từng dòng để dòng Tổng khớp với bảng
    const sum = f => C.studyTimeText(Object.values(w.skills).reduce((t, x) => t + (x[f] ? Math.max(1, Math.round(x[f] / 60)) * 60 : 0), 0));
    const row = s => { const x = w.skills[s]; return `<tr><th scope="row">${C.STUDY_SKILLS[s]}</th><td>${x.today ? C.studyTimeText(x.today) : '<span class="muted">0</span>'}</td><td><b>${x.sec ? C.studyTimeText(x.sec) : '<span class="muted">0</span>'}</b></td><td>${x.unit ? x.n + ' ' + x.unit : '<span class="muted">–</span>'}</td></tr>`; };
    return `<div class="card pg-table-card"><table class="pg-table ls-week"><thead><tr><th>Kỹ năng</th><th>Hôm nay</th><th>Tuần này</th><th>Đã chấm</th></tr></thead><tbody>${Object.keys(C.STUDY_SKILLS).map(row).join('')}<tr><th scope="row">Tổng</th><td>${sum('today')}</td><td><b>${sum('sec')}</b></td><td></td></tr></tbody></table></div>
      <p class="small muted">Chỉ tính lúc bạn cuộn, gõ, nghe hoặc nói. Quá 1 phút không thao tác thì ngừng đếm (đang bấm vào trang PDF thì 5 phút, vì web không thấy được thao tác bên trong PDF).</p>`;
  }
  return { leave, setSkill, track, paint: () => { if (cur) cur.paint(); }, reopen: () => { if (cur) cur.open(); }, step, doc, did, score, go, weekHtml, flush };
};
