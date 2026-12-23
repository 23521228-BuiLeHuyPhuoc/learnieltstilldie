/* 22/12/2026: câu làm sai hiện người nói nói gì (hoặc bài viết gì), vì sao, và nghe lại đúng đoạn.
   Khối <cau-sai> tự tải và tự vẽ cho một câu. Lời giải do server hỏi AI từ sách của người học (server/cau-sai.js), lưu ở data/user.
   app.js gọi window.TramCauSai(K) một lần rồi dùng html(spec) và prefetch(spec) ở mọi trang.
   Trang ôn câu sai dùng thêm: listen(spec) là thanh nghe tua sẵn tới đầu nhóm câu, có nút hiện lời thoại; question(spec) là câu hỏi in trong sách.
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
  // again: người học bấm Thử lại câu AI bỏ sót (không bấm thì server không hỏi lại câu đó trong ngày)
  function load(m, nen, fresh, again) {
    const w = slot(m.cacheKey);
    if (!fresh && m.asks.every(a => w.items[a.id] && tidy(w.items[a.id].key) === tidy(a.key))) return Promise.resolve();
    const mine = m.asks.map(askId);
    // Lượt đang chạy hỏi thiếu câu của khối này (vừa chấm lại, hoặc lần làm khác của cùng đề): chờ nó xong rồi hỏi tiếp
    if (w.run && (nen || !w.nen)) return mine.every(x => w.ids.includes(x)) ? w.run : w.run.then(() => load(m, nen, false, again));
    w.ids = mine;
    // Đang đọc trước ở nền mà người học mở tới: hỏi lại không kèm nen để server đưa lên đầu hàng
    if (!w.run) w.t = Date.now();
    w.err = ''; w.nen = !!nen;
    const body = { cacheKey: m.cacheKey, skill: m.skill, name: m.name, part: m.part, testNum: m.testNum, printTest: m.printTest, pdf: m.pdf, page: m.page, pageTo: m.pageTo, src: m.src || [], heardFrom: m.audio || null, asks: m.asks, nen: !!nen, fresh: !!fresh, again: !!again };
    // Đề không in lời thoại: máy nghe hết băng rồi mới hỏi AI. Không gộp vào một yêu cầu, vì chờ quá 5 phút là trình duyệt ngắt.
    const heard = m.skill === 'listening' && !(m.src || []).length && m.audio;
    w.heard = !!heard;
    const run = (heard ? waitMoc(m.audio, nen, () => paintKey(m.cacheKey)) : Promise.resolve()).then(() => { if (w.heard) { w.heard = false; paintKey(m.cacheKey); } return K.api('/ielts/cau-sai', 'POST', body); }).then(r => {
      Object.assign(w.items, r.items || {});
      if (w.run === run) w.err = '';
    }, e => { if (w.run === run) w.err = say(e); }).then(() => { if (w.run === run) { w.run = null; w.nen = false; } paintKey(m.cacheKey); });
    w.run = run;
    paintKey(m.cacheKey);
    return run;
  }
  const paintKey = key => { all().forEach(el => { if (el.csM && el.csM.cacheKey === key) paint(el); }); document.querySelectorAll('cau-hoi').forEach(el => { if (el.csM && el.csM.cacheKey === key) paintHoi(el); }); };

  // ---------- Đoạn nghe ----------
  const mocKey = a => a.path + '|' + (a.from || 0) + '-' + (a.to || 0);
  // Một file một bản ghi, mọi nơi cùng sửa vào đó (thay bằng bản mới thì chỗ khác giữ bản cũ và đứng yên)
  function mocOf(a) { const k = mocKey(a); if (!MOC.has(k)) MOC.set(k, { state: '', segs: [], upTo: 0, error: '', timer: 0, busy: false }); return MOC.get(k); }
  const mocTake = (x, r) => { x.state = r.state; x.segs = r.segs || []; x.upTo = r.upTo || 0; x.error = r.error || ''; };
  const paintMoc = k => { const els = all().filter(el => el.csM && el.csM.audio && mocKey(el.csM.audio) === k && el.csOpen), bars = Array.from(document.querySelectorAll('nghe-nhom')).filter(el => el.nnM && mocKey(el.nnM.audio) === k); els.forEach(paintNghe); bars.forEach(paintNhom); return { els, bars }; };
  function askMoc(a, nen, hoi) {
    const k = mocKey(a), x = mocOf(a);
    if (x.busy || x.state === 'xong' || x.state === 'loi') return x;
    clearTimeout(x.timer);
    x.busy = true;
    K.api('/ielts/nghe-moc', 'POST', Object.assign({ nen: !!nen, hoi: !!hoi }, a)).then(r => mocTake(x, r), e => { x.state = 'loi'; x.error = say(e); }).then(() => {
      x.busy = false;
      const { els, bars } = paintMoc(k);
      // Còn chạy thì hỏi lại, chỉ khi trang còn chỗ đang chờ mốc giờ
      if (x.state !== 'xong' && x.state !== 'loi' && (bars.length || els.some(el => itemOf(el.csM) && !clipOf(el.csM)))) x.timer = setTimeout(() => askMoc(a, false, true), 2500);
    });
    return x;
  }
  // Nghe hỏng thì trang nói lý do kèm nút này; bấm mới chạy lại
  const MOC_LAI = 'Cho máy nghe lại';
  function mocLai(a) { const x = mocOf(a); x.state = ''; x.error = ''; askMoc(a); paintMoc(mocKey(a)); }
  async function waitMoc(a, nen, tick) {
    for (let hoi = false; ; hoi = true) {
      const r = await K.api('/ielts/nghe-moc', 'POST', Object.assign({ nen: !!nen, hoi }, a)), x = mocOf(a);
      if (x.state !== 'xong') { mocTake(x, r); paintMoc(mocKey(a)); }
      if (r.state === 'xong') return;
      if (r.state === 'loi') throw new Error('đề này không in lời thoại, máy cũng chưa nghe được băng (' + (r.error || '') + ')');
      tick();
      await new Promise(z => setTimeout(z, 3000));
    }
  }
  // Nhóm câu chứa câu này trong băng ("answer questions 21 to 26"): { a, b, from, to }
  function setOf(audio, n) {
    const x = MOC.get(mocKey(audio)), s = x && n ? C.ieltsSetAt(x.segs, n) : null;
    return s && { a: s.a, b: s.b, from: s.from, to: s.to || (x.state === 'xong' ? x.segs[x.segs.length - 1][1] + 1 : 0) };
  }
  const setName = s => (s.b > s.a ? 'nhóm câu ' + s.a + '–' + s.b : 'câu ' + s.a);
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
    const m = el.csM, c = clipOf(m), s = which === 'nhom' ? setOf(m.audio, m.skill === 'listening' && Number(m.id)) : null;
    if (AU.k === el.csK && AU.which === which) return stop();
    stop();
    const seg = s ? [s.from, s.to || 1e9] : c && (which === 'dich' ? c.dich : c.ca);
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
    const set = m.noFull ? null : setOf(m.audio, m.skill === 'listening' && Number(m.id));   // trang ôn đã có thanh nghe theo nhóm câu ở trên
    const btn = (w, seg, text) => `<button type="button" class="btn sm${w === 'ca' ? ' primary' : ''}" data-cs="${w}" aria-pressed="${on(w)}">${I(on(w) ? 'square' : 'volume-2')}${on(w) ? 'Dừng' : text + ` <span class="cs-giay">${Math.max(1, Math.round((seg[1] - seg[0])))} giây</span>`}</button>`;
    let h;
    if (c) h = btn('ca', c.ca, 'Nghe lại đoạn này') + (c.dich ? btn('dich', c.dich, 'Chỉ câu có đáp án') : '') + (set ? `<button type="button" class="btn sm" data-cs="nhom" aria-pressed="${on('nhom')}">${I(on('nhom') ? 'square' : 'volume-2')}${on('nhom') ? 'Dừng' : 'Từ đầu ' + setName(set)}</button>` : '') + `<button type="button" class="chip${AU.slow ? ' active' : ''}" data-cs="cham" aria-pressed="${AU.slow}">Chậm 0,75×</button>`;
    // Bài tập trong sách: trích dẫn có thể là chữ in trên trang (câu đoán trước khi nghe), băng không có thì khỏi báo
    else if (m.skill === 'bai-tap' && x.state === 'xong') h = '';
    else {
      const wait = x.state !== 'xong' && x.state !== 'loi';
      const url = K.fileUrl(m.audio.path) + (m.audio.to ? '#t=' + m.audio.from + ',' + m.audio.to : '');
      h = `<span class="small muted" role="status">${wait ? '<span class="spinner sm"></span> Máy đang nghe để tìm đúng đoạn' + (x.upTo ? ', tới phút ' + clock(x.upTo) : '') + '…' : x.state === 'loi' ? 'Chưa tìm được đoạn nghe: ' + esc(x.error || '') : 'Máy không nhận ra câu này trong băng.'}</span>${x.state === 'loi' ? `<button type="button" class="btn sm" data-cs="moc-lai">${I('rotate-ccw')}${MOC_LAI}</button>` : ''}${wait || m.noFull ? '' : `<audio controls preload="none" src="${esc(url)}"></audio>`}`;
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
      if (w.run && w.heard) { const x = MOC.get(mocKey(m.audio)) || {}; return `<p class="cs-cho" role="status"><span class="spinner sm"></span> Đề này không in lời thoại nên máy nghe lại cả băng trước${x.upTo ? ', đang ở phút ' + clock(x.upTo) : ''}. Mất vài phút, bạn làm câu khác rồi quay lại cũng được. <span data-cs-dem></span></p>`; }
      if (w.run) return `<p class="cs-cho" role="status"><span class="spinner sm"></span> AI đang tìm ${m.skill === 'listening' ? 'câu người nói' : m.skill === 'reading' ? 'câu trong bài' : 'chỗ'} chứa đáp án, thường mất 1–2 phút. <span data-cs-dem></span></p>`;
      if (!w.err && !w.asked) return '<p class="cs-cho">Kéo tới câu này thì AI bắt đầu tìm.</p>';   // chưa hỏi lần nào, không phải tìm hụt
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
        if (!this.csM) return;   // trang vẽ lại ngay sau khi khối vừa dựng: sự kiện toggle tới muộn
        this.csOpen = d.open;
        if (!d.open || this.csIo) return void (d.open && paint(this));
        if (itemOf(m) || slot(m.cacheKey).run) paint(this);   // có sẵn thì vẽ liền, khối không trống một nhịp làm trang nhảy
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
        if (act === 'lai') { const w = slot(m.cacheKey); w.err = ''; w.t = Date.now(); Promise.resolve(K.retry()).catch(() => {}).then(() => load(m, false, false, true)); return; }
        if (act === 'moc-lai') return mocLai(m.audio);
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

  // ---------- Thanh nghe của trang ôn câu sai: tua sẵn tới đầu nhóm câu, dừng ở cuối nhóm, có nút hiện lời thoại ----------
  const NHOM = new Map();
  function paintNhom(el) {
    const m = el.nnM, au = el.querySelector('audio'), x = MOC.get(mocKey(m.audio)) || { state: '', segs: [], upTo: 0 }, s = setOf(m.audio, m.n);
    if (s && !el.nnSet) {
      // Người học chưa đụng tới băng thì tua sẵn; đang nghe dở thì để yên, bấm nút mới nhảy
      const go = () => { if (!el.nnTouch && au.paused && au.currentTime <= (m.audio.from || 0) + 0.1) au.currentTime = s.from; };
      if (au.readyState >= 1) go(); else au.addEventListener('loadedmetadata', go, { once: true });
    }
    el.nnSet = s;
    const wait = x.state !== 'xong' && x.state !== 'loi', bar = el.querySelector('.cs-nhom');
    const h = (s ? `<button type="button" class="btn sm primary" data-nn="dau">${I('play')}Nghe từ đầu ${setName(s)}</button>` : `<span class="small muted" role="status">${wait ? '<span class="spinner sm"></span> Máy đang tìm chỗ nhóm câu này bắt đầu' + (x.upTo ? ', tới phút ' + clock(x.upTo) : '') + '…' : x.state === 'loi' ? 'Chưa tìm được chỗ nhóm câu bắt đầu: ' + esc(x.error || '') : 'Băng này không có lời dẫn cho từng nhóm câu nên phát từ đầu phần.'}</span>${x.state === 'loi' ? `<button type="button" class="btn sm" data-nn="moc-lai">${I('rotate-ccw')}${MOC_LAI}</button>` : ''}`)
      + `<button type="button" class="btn sm" data-nn="chu" aria-expanded="${!!el.nnOpen}">${I('file-text')}${el.nnOpen ? 'Ẩn lời thoại' : 'Hiện lời thoại'}</button><button type="button" class="chip${AU.slow ? ' active' : ''}" data-nn="cham" aria-pressed="${AU.slow}">Chậm 0,75×</button>`;
    if (bar.nnH !== h) { const had = bar.contains(document.activeElement) ? document.activeElement.dataset.nn : ''; bar.nnH = h; bar.innerHTML = h; if (had) { const b = bar.querySelector(`[data-nn="${had}"]`); if (b) b.focus({ preventScroll: true }); } }
    const box = el.querySelector('.cs-chu');
    box.hidden = !el.nnOpen;
    if (!el.nnOpen) return;
    const ls = C.ieltsSegLines(x.segs), key = x.state + ls.length + '|' + (s ? s.from + '-' + s.to : '');
    if (box.nnKey === key) return;
    const first = !box.nnKey || (s && !box.nnHasSet), top = box.querySelector('.cs-chu-ds') ? box.querySelector('.cs-chu-ds').scrollTop : 0;
    box.nnKey = key; box.nnHasSet = !!s;
    const inSet = l => !s || (l[1] > s.from + 0.3 && (!s.to || l[0] < s.to));
    let headed = false;
    box.innerHTML = `<p class="small muted">Chữ do máy nghe từ băng nên tên riêng và số có thể sai. Bấm giờ để nghe từ câu đó.${m.loi ? ` <a class="ie-link" href="${esc(K.fileUrl(m.loi.pdf, m.loi.page, 0, true))}" target="_blank" rel="noopener">Mở bản in trong sách</a>` : ''}</p>
      <div class="cs-chu-ds" tabindex="0" role="region" aria-label="Lời thoại">${ls.map(l => { const on = inSet(l), hd = s && on && !headed ? (headed = true, `<p class="cs-chu-dau">Từ đây là ${setName(s)}</p>`) : ''; return `${hd}<p class="cs-chu-l${on ? '' : ' ngoai'}" data-a="${l[0]}" data-b="${l[1]}"><button type="button" class="cs-gio" data-nn-at="${on && s ? Math.max(l[0], s.from) : l[0]}" aria-label="Nghe từ phút ${clock(l[0])}">${clock(l[0])}</button><span lang="en">${esc(l[2])}</span></p>`; }).join('') || '<p class="small muted">Chưa có chữ nào.</p>'}${wait ? '<p class="small muted"><span class="spinner sm"></span> Máy đang nghe tiếp…</p>' : ''}</div>`;
    const ds = box.querySelector('.cs-chu-ds'), at = box.querySelector('.cs-chu-dau');
    ds.scrollTop = first ? (at ? Math.max(0, at.offsetTop - 6) : 0) : top;   // khung có position: relative nên offsetTop đã tính từ khung
  }
  class NgheNhom extends HTMLElement {
    connectedCallback() {
      if (this.nnM) return;
      const m = this.nnM = NHOM.get(this.getAttribute('k'));
      if (!m) return;
      this.innerHTML = `<audio controls preload="metadata" src="${esc(K.fileUrl(m.audio.path))}"></audio><div class="cs-nhom row"></div><div class="cs-chu" hidden></div>`;
      const au = this.querySelector('audio');
      if (m.audio.from) au.addEventListener('loadedmetadata', () => { if (!au.currentTime) au.currentTime = m.audio.from; }, { once: true });
      const jump = t => { stop(); K.quiet(); this.nnTouch = true; au.currentTime = t; au.playbackRate = AU.slow ? 0.75 : 1; au.play().catch(() => {}); };
      au.addEventListener('play', () => { stop(); K.quiet(); this.nnTouch = true; au.playbackRate = AU.slow ? 0.75 : 1; });
      let last = 0;
      au.addEventListener('timeupdate', () => {
        const t = au.currentTime, s = this.nnSet, end = (s && s.to) || m.audio.to || 0;
        if (end && !au.paused && last < end && t >= end && t - last < 2) au.pause();   // hết nhóm câu thì dừng; bấm phát lần nữa là nghe tiếp
        last = t;
        if (!this.nnOpen) return;
        const ds = this.querySelector('.cs-chu-ds');
        if (!ds) return;
        const now = au.paused ? null : Array.from(ds.querySelectorAll('.cs-chu-l')).find(p => t >= Number(p.dataset.a) && t < Number(p.dataset.b)), old = ds.querySelector('.dang');
        if (old === now || (!now && !au.paused)) return;
        if (old) old.classList.remove('dang');
        if (!now) return;
        now.classList.add('dang');
        const y = now.offsetTop;
        if (y < ds.scrollTop || y + now.offsetHeight > ds.scrollTop + ds.clientHeight) ds.scrollTop = y - 24;
      });
      this.onclick = e => {
        const g = e.target.closest('[data-nn-at]'), b = e.target.closest('[data-nn]');
        if (g) return jump(Number(g.dataset.nnAt));
        if (!b) return;
        if (b.dataset.nn === 'moc-lai') return mocLai(this.nnM.audio);
        if (b.dataset.nn === 'dau' && this.nnSet) jump(this.nnSet.from);
        if (b.dataset.nn === 'cham') { AU.slow = !AU.slow; au.playbackRate = AU.slow ? 0.75 : 1; if (AU.el) AU.el.playbackRate = au.playbackRate; all().forEach(paintNghe); paintNhom(this); }
        if (b.dataset.nn === 'chu') { this.nnOpen = !this.nnOpen; paintNhom(this); }
      };
      paintNhom(this);
      askMoc(m.audio);
    }
    disconnectedCallback() { this.nnM = null; this.nnSet = null; }
  }
  if (!customElements.get('nghe-nhom')) customElements.define('nghe-nhom', NgheNhom);
  // m: { k: mã, audio: { path, from, to }, n: số câu, loi: { pdf, page } | null }
  function listen(m) { NHOM.set(m.k, m); return `<nghe-nhom k="${esc(m.k)}"></nghe-nhom>`; }

  // ---------- Câu hỏi in trong sách, hiện ngay lúc ôn để khỏi phải mở sách mới biết đề hỏi gì ----------
  function paintHoi(el) {
    const m = el.csM, it = m && itemOf(m);
    if (!it || !it.q || el.csH === it) return;
    el.csH = it;
    el.innerHTML = `<div class="cs-hoi">${it.todo || it.set ? `<p class="small muted">${it.set ? 'Nhóm câu ' + esc(it.set.replace('-', '–')) : ''}${it.set && it.todo ? ': ' : ''}<span lang="en">${esc(it.todo || '')}</span></p>` : ''}<p class="cs-q" lang="en">${esc(it.q)}</p>${it.opts && it.opts.length ? `<ul class="cs-opts" lang="en">${it.opts.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}</div>`;
    if (m.onItem) m.onItem(it);
  }
  class CauHoi extends HTMLElement {
    connectedCallback() { this.csM = META.get(this.getAttribute('k')); if (this.csM) paintHoi(this); }
  }
  if (!customElements.get('cau-hoi')) customElements.define('cau-hoi', CauHoi);
  // onItem(lời giải): gọi khi đã biết câu hỏi nằm ở trang nào của sách
  function question(spec, onItem) {
    const k = 'hoi|' + spec.cacheKey + '|' + spec.id;
    META.set(k, Object.assign({}, spec, { onItem }));
    return `<cau-hoi k="${esc(k)}"></cau-hoi>`;
  }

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
  return { html, prefetch, stop, listen, question };
};
