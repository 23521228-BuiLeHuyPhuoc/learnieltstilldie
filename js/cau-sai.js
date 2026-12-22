/* 22/12/2026: câu làm sai hiện người nói nói gì (hoặc bài viết gì), vì sao, và nghe lại đúng đoạn.
   Khối <cau-sai> tự tải và tự vẽ cho một câu. Lời giải do server hỏi AI từ sách của người học (server/cau-sai.js), lưu ở data/user.
   app.js gọi window.TramCauSai(K) một lần rồi dùng html(spec) và prefetch(spec) ở mọi trang.
   spec: { cacheKey, id, skill: 'listening' | 'reading' | 'bai-tap', name, part, testNum, printTest, pdf, page, pageTo,
           src: [{ pdf, from, to }], audio: { path, from, to } | null, asks: [{ id, no, n, q, key, user }], gap: true nếu gập sẵn } */
'use strict';
window.TramCauSai = K => {
  const { C, esc, I } = K;
  const META = new Map();   // mã phần tử → spec
  const WHY = new Map();    // cacheKey → { items, run, t, err, nen }
  const MOC = new Map();    // file nghe → { state, segs, upTo, error, timer }
  const FOLD = new Map();   // mã phần tử → đang mở hay gập, để vẽ lại trang không bật ra lại
  const AU = { el: null, k: '', which: '', to: 0, slow: false };
  const RESTART = 'Phần này cần bản Trạm học mới: tắt cửa sổ đen đang chạy rồi mở lại start.bat.';

  const all = () => Array.from(document.querySelectorAll('cau-sai'));
  const tidy = v => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const askId = a => a.id + '=' + tidy(a.key);
  let old = false;   // server đang chạy là bản cũ, chưa có phần này: đừng làm trước ở nền nữa
  const say = e => ((old = old || /^Lỗi 404$|không có api/i.test(e.message)) ? RESTART : e.message.replace(/\.+$/, '') + '.');
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  // ---------- Lời giải ----------
  function slot(key) { if (!WHY.has(key)) WHY.set(key, { items: {}, run: null, t: 0, err: '', nen: false }); return WHY.get(key); }
  const itemOf = m => { const it = slot(m.cacheKey).items[m.id], a = m.asks.find(x => String(x.id) === String(m.id)); return it && a && tidy(it.key) === tidy(a.key) ? it : null; };
  function load(m, nen, fresh) {
    const w = slot(m.cacheKey);
    if (!fresh && m.asks.every(a => w.items[a.id] && tidy(w.items[a.id].key) === tidy(a.key))) return Promise.resolve();
    const mine = m.asks.map(askId);
    // Lượt đang chạy hỏi thiếu câu của khối này (vừa chấm lại, hoặc lần làm khác của cùng đề): chờ nó xong rồi hỏi tiếp
    if (w.run && (nen || !w.nen)) return mine.every(x => w.ids.includes(x)) ? w.run : w.run.then(() => load(m, nen));
    w.ids = mine;
    // Đang đọc trước ở nền mà người học mở tới: hỏi lại không kèm nen để server đưa lên đầu hàng
    if (!w.run) w.t = Date.now();
    w.err = ''; w.nen = !!nen;
    const body = { cacheKey: m.cacheKey, skill: m.skill, name: m.name, part: m.part, testNum: m.testNum, printTest: m.printTest, pdf: m.pdf, page: m.page, pageTo: m.pageTo, src: m.src || [], heardFrom: m.audio || null, asks: m.asks, nen: !!nen, fresh: !!fresh };
    const run = K.api('/ielts/cau-sai', 'POST', body).then(r => {
      Object.assign(w.items, r.items || {});
      if (w.run === run) w.err = '';
    }, e => { if (w.run === run) w.err = say(e); }).then(() => { if (w.run === run) { w.run = null; w.nen = false; } paintKey(m.cacheKey); });
    w.run = run;
    paintKey(m.cacheKey);
    return run;
  }
  const paintKey = key => all().forEach(el => { if (el.csM && el.csM.cacheKey === key) paint(el); });

  // ---------- Đoạn nghe ----------
  const mocKey = a => a.path + '|' + (a.from || 0) + '-' + (a.to || 0);
  function askMoc(a, nen) {
    const k = mocKey(a);
    let x = MOC.get(k);
    if (!x) MOC.set(k, x = { state: '', segs: [], upTo: 0, error: '', timer: 0, busy: false });
    if (x.busy || x.state === 'xong' || x.state === 'loi') return x;
    clearTimeout(x.timer);
    x.busy = true;
    K.api('/ielts/nghe-moc', 'POST', Object.assign({ nen: !!nen }, a)).then(r => { x.state = r.state; x.segs = r.segs || []; x.upTo = r.upTo || 0; x.error = r.error || ''; }, e => { x.state = 'loi'; x.error = say(e); }).then(() => {
      x.busy = false;
      const els = all().filter(el => el.csM && el.csM.audio && mocKey(el.csM.audio) === k && el.csOpen);
      els.forEach(paintNghe);
      // Còn chạy thì hỏi lại, chỉ khi trang còn khối nào chưa có đoạn của mình
      if (x.state !== 'xong' && x.state !== 'loi' && els.some(el => itemOf(el.csM) && !clipOf(el.csM))) x.timer = setTimeout(() => askMoc(a), 2500);
    });
    return x;
  }
  // Chữ mới nghe được một phần thì đoạn tìm ra có thể còn cụt đuôi: chờ máy nghe qua khỏi đó vài giây rồi mới dùng
  function clipOf(m) {
    const x = m.audio && MOC.get(mocKey(m.audio)), it = itemOf(m);
    if (!x || !it || !x.segs.length) return null;
    const c = C.ieltsWhyClip(x.segs, it);
    return c && (x.state === 'xong' || c.ca[1] < x.upTo - 5) ? c : null;
  }
  function stop() {
    if (AU.el && !AU.el.paused) AU.el.pause();
    const k = AU.k;
    AU.k = ''; AU.which = '';
    all().forEach(el => { if (el.csK === k) paintNghe(el); });
  }
  function play(el, which) {
    const m = el.csM, c = clipOf(m);
    if (AU.k === el.csK && AU.which === which) return stop();
    stop();
    const seg = c && (which === 'dich' ? c.dich : c.ca);
    if (!seg) return;
    K.quiet();
    document.querySelectorAll('audio').forEach(a => a.pause());
    if (!AU.el) {
      AU.el = new Audio();
      AU.el.preservesPitch = true;
      AU.el.addEventListener('timeupdate', () => { if (AU.k && AU.el.currentTime >= AU.to) stop(); });
      AU.el.addEventListener('ended', stop);
      AU.el.addEventListener('error', () => { if (AU.k) { stop(); K.toast('Không mở được file nghe', 'bad'); } });
    }
    const url = K.fileUrl(m.audio.path);
    if (AU.el.getAttribute('src') !== url) AU.el.src = url;
    AU.k = el.csK; AU.which = which; AU.to = seg[1];
    const go = () => { AU.el.currentTime = seg[0]; AU.el.playbackRate = AU.slow ? 0.75 : 1; AU.el.play().catch(e => { if (e.name !== 'AbortError') stop(); }); };
    if (AU.el.readyState >= 1) go(); else AU.el.addEventListener('loadedmetadata', go, { once: true });
    paintNghe(el);
  }

  // ---------- Vẽ ----------
  function paintNghe(el) {
    const box = el.querySelector('.cs-nghe'), m = el.csM;
    if (!box || !m.audio) return;
    const x = MOC.get(mocKey(m.audio)) || { state: '', segs: [] }, c = clipOf(m), on = w => AU.k === el.csK && AU.which === w;
    const btn = (w, seg, text) => `<button type="button" class="btn sm${w === 'ca' ? ' primary' : ''}" data-cs="${w}" aria-pressed="${on(w)}">${I(on(w) ? 'square' : 'volume-2')}${on(w) ? 'Dừng' : text + ` <span class="cs-giay">${Math.max(1, Math.round((seg[1] - seg[0])))} giây</span>`}</button>`;
    let h;
    if (c) h = btn('ca', c.ca, 'Nghe lại đoạn này') + (c.dich ? btn('dich', c.dich, 'Chỉ câu có đáp án') : '') + `<button type="button" class="chip${AU.slow ? ' active' : ''}" data-cs="cham" aria-pressed="${AU.slow}">Chậm 0,75×</button>`;
    else {
      const wait = x.state !== 'xong' && x.state !== 'loi';
      const url = K.fileUrl(m.audio.path) + (m.audio.to ? '#t=' + m.audio.from + ',' + m.audio.to : '');
      h = `<span class="small muted" role="status">${wait ? '<span class="spinner sm"></span> Máy đang nghe để tìm đúng đoạn' + (x.upTo ? ', tới phút ' + clock(x.upTo) : '') + '…' : x.state === 'loi' ? 'Chưa tìm được đoạn nghe: ' + esc(x.error || '') : 'Máy không nhận ra câu này trong băng.'}</span>${wait || m.noFull ? '' : `<audio controls preload="none" src="${esc(url)}"></audio>`}`;
    }
    if (box.csH === h) return;   // không đổi thì để yên, khỏi mất con trỏ bàn phím
    const had = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.cs : '';
    box.csH = h;
    box.innerHTML = h;
    if (had) { const b = box.querySelector(`[data-cs="${had}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  function lineHtml(l, hit) {
    const p = C.ieltsWhyHit(l.t, hit);
    return `<p class="cs-line${l.who ? '' : ' no-who'}">${l.who ? `<b>${esc(l.who)}</b>` : ''}<span lang="en">${p ? esc(p[0]) + `<mark>${esc(p[1])}</mark>` + esc(p[2]) : esc(l.t)}</span></p>`;
  }
  function bodyHtml(el) {
    const m = el.csM, w = slot(m.cacheKey), it = itemOf(m), ask = m.asks.find(a => String(a.id) === String(m.id)) || {};
    if (!it) {
      if (w.run) return `<p class="cs-cho" role="status"><span class="spinner sm"></span> AI đang tìm ${m.skill === 'listening' ? 'câu người nói' : m.skill === 'reading' ? 'câu trong bài' : 'chỗ'} chứa đáp án, thường mất 1–2 phút. <span data-cs-dem></span></p>`;
      return `<p class="cs-cho">${w.err ? 'Chưa giải thích được: ' + esc(w.err) : 'AI chưa tìm được chỗ chứa đáp án của câu này.'} <button type="button" class="btn sm" data-cs="lai">${I('rotate-ccw')}Thử lại</button></p>`;
    }
    const you = it.you && tidy(it.user) === tidy(ask.user) && tidy(ask.user);
    return `${it.q ? `<p class="cs-q" lang="en">${esc(it.q)}</p>` : ''}${it.opts && it.opts.length ? `<ul class="cs-opts" lang="en">${it.opts.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
      ${m.audio && it.lines.length ? '<div class="cs-nghe row"></div>' : ''}
      ${it.lines.length ? `<div class="cs-loi">${it.para ? `<span class="cs-doan">Đoạn ${esc(it.para)}</span>` : ''}${it.lines.map(l => lineHtml(l, it.hit)).join('')}${it.vi ? `<p class="cs-vi">${esc(it.vi)}</p>` : ''}</div>` : ''}
      ${it.heard ? '<p class="small muted">Đề này không kèm lời thoại, chữ trên do máy nghe lại nên tên riêng và số có thể sai.</p>' : ''}
      <p><b>Vì sao là “<span lang="en">${esc(ask.key || it.key)}</span>”:</b> ${esc(it.why)}</p>
      ${you ? `<p><b>Vì sao không phải “<span lang="en">${esc(ask.user)}</span>”:</b> ${esc(it.you)}</p>` : ''}`;
  }
  const TITLE = { listening: 'Người nói nói gì, vì sao', reading: 'Bài viết gì, vì sao', 'bai-tap': 'Giải thích' };
  function paint(el) {
    const m = el.csM, body = el.querySelector('.cs-body');
    if (!body || !el.csOpen) return;
    const h = bodyHtml(el);
    if (el.csH !== h) { el.csH = h; body.innerHTML = h; }
    clearInterval(el.csTick);
    const w = slot(m.cacheKey);
    if (!itemOf(m) && w.run) {
      const tick = () => { const d = body.querySelector('[data-cs-dem]'); if (d) d.textContent = '(' + Math.round((Date.now() - w.t) / 1000) + ' giây)'; };
      tick();
      el.csTick = setInterval(tick, 1000);
    }
    if (m.audio && itemOf(m)) { if (!clipOf(m)) askMoc(m.audio); paintNghe(el); }
  }
  function begin(el) {
    const m = el.csM;
    if (m.audio) askMoc(m.audio);
    const w = slot(m.cacheKey);
    const me = askId(m.asks.find(a => String(a.id) === String(m.id)) || { id: m.id });
    if (!itemOf(m) && !w.err && !(w.asked && w.asked.has(me))) {
      w.asked = w.asked || new Set();
      m.asks.forEach(a => w.asked.add(askId(a)));   // AI bỏ sót câu nào thì chờ người học bấm Thử lại, không tự hỏi mãi
      load(m);
    } else if (w.run && w.nen) load(m);
    paint(el);
  }
  class CauSai extends HTMLElement {
    connectedCallback() {
      if (this.csM) return;
      this.csK = this.getAttribute('k');
      const m = this.csM = META.get(this.csK);
      if (!m) return;
      const open = FOLD.has(this.csK) ? FOLD.get(this.csK) : !m.gap;
      this.innerHTML = `<details class="cs"${open ? ' open' : ''}><summary>${esc(m.title || TITLE[m.skill] || TITLE['bai-tap'])}</summary><div class="cs-body"></div></details>`;
      const d = this.firstElementChild;
      const see = () => {
        this.csOpen = d.open;
        if (!d.open || this.csIo) return void (d.open && paint(this));
        // Trang kết quả có thể có hàng chục câu sai: cuộn tới câu nào mới hỏi AI cho phần đó
        this.csIo = new IntersectionObserver(xs => { if (xs.some(x => x.isIntersecting)) { this.csIo.disconnect(); begin(this); } }, { rootMargin: '200px' });
        this.csIo.observe(this);
      };
      // Chỉ nhớ khi chính người học bấm: thẻ vẽ ra sẵn ở dạng mở cũng phát sự kiện toggle
      d.firstElementChild.addEventListener('click', () => FOLD.set(this.csK, !d.open));
      d.addEventListener('toggle', () => { if (!d.open && AU.k === this.csK) stop(); see(); });
      this.onclick = e => {
        const b = e.target.closest('[data-cs]');
        if (!b) return;
        e.stopPropagation();
        const act = b.dataset.cs;
        if (act === 'cham') { AU.slow = !AU.slow; if (AU.el) AU.el.playbackRate = AU.slow ? 0.75 : 1; all().forEach(paintNghe); return; }
        if (act === 'lai') { const w = slot(m.cacheKey); w.err = ''; w.t = Date.now(); Promise.resolve(K.retry()).catch(() => {}).then(() => load(m)); return; }
        play(this, act);
      };
      see();
    }
    disconnectedCallback() {
      clearInterval(this.csTick);
      if (this.csIo) this.csIo.disconnect();
      this.csOpen = false;
      this.csM = null;
      // Trang vẽ lại (bấm chọn nguyên nhân) thì khối cùng câu xuất hiện lại ngay: để tiếng chạy tiếp. Rời trang thì tắt.
      const k = this.csK;
      if (AU.k === k) setTimeout(() => { if (AU.k === k && !all().some(el => el.csK === k)) stop(); }, 60);
    }
  }
  if (!customElements.get('cau-sai')) customElements.define('cau-sai', CauSai);

  function html(spec) {
    if (!spec || !spec.cacheKey || !(spec.asks || []).length) return '';
    const k = spec.cacheKey + '|' + spec.id;
    META.set(k, spec);
    return `<cau-sai k="${esc(k)}"></cau-sai>`;
  }
  // Làm trước ở nền (vừa nộp bài, hoặc câu kế trong danh sách ôn) để lúc mở ra là có liền. Hỏng thì im, lúc mở mới báo.
  const early = new Set();
  function prefetch(specs) {
    (specs || []).filter(m => m && m.asks.length && !early.has(m.cacheKey + '|' + m.asks.map(a => a.id).join())).reduce((p, m) => {
      early.add(m.cacheKey + '|' + m.asks.map(a => a.id).join());
      if (m.audio) K.api('/ielts/nghe-moc', 'POST', Object.assign({ nen: true }, m.audio)).catch(() => {});
      return p.then(() => (old ? null : load(m, true).then(() => { slot(m.cacheKey).err = ''; })));
    }, Promise.resolve());
  }
  return { html, prefetch, stop };
};
