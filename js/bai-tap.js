/* Bài tập trong sách và đề mẫu, làm ngay tại bước học (22/12/2026).
   Trang đề là ảnh cắt từ PDF của người học, câu hỏi và đáp án do AI đọc từ chính trang đó và trang đáp án (book-read kind "ex"),
   đọc một lần rồi lưu ở data/user/ielts-book-ex.json. Logic thuần nằm ở js/core.js (bt*).
   app.js gọi TramBaiTap(K) một lần rồi chèn html(meta) vào trang; thẻ <bt-bai> tự dựng khi vào trang, nên trang vẽ lại không mất bài.
   Unit trộn nhiều kỹ năng (23/12): m.phan là bảng loại phần của từng trang (server/book-parts.js), m.need là các loại bài học đang mở cần.
   Dãy số trang, trang mở đầu, điểm và "đã làm" chỉ tính phần đó; phần còn lại nằm trong mục gập .bt-phu cuối khối và mục gập cuối từng trang.
   Chấm xong, câu sai hiện khối giải thích dùng chung <cau-sai> (K.whyHtml, js/cau-sai.js); thông tin gửi cho khối đó dựng ở TramBaiTap.why cuối file. */
window.TramBaiTap = function (K) {
  'use strict';
  const { C, esc, I, api, runAI, today, toast, viDate } = K;
  const META = new Map();   // id bài → { id, sid: bài học đang mở, mau, name, pdf, from, to, page, keys, audios, cd, loi, rel, dups, links, phan, need, ghi }
  const VIEW = {};          // id → { open, page, img, zoom, tay: người học đã tự chỉnh cỡ, warn, why: { 'trang#câu' đang mở giải thích }, track: file nghe tự chọn, phuOn: mục gập cuối khối đang mở, them: { trang: 1 } mục gập của trang đang mở }, giữ khi trang vẽ lại
  const READ = {};          // id → { [mã lượt]: kết quả AI đọc }
  const RUN = {};           // mã lượt đang đọc → { t: lúc bắt đầu, p: Promise }
  const ERR = {};           // mã lượt → lỗi
  const WORK = {};          // 'id#trang' → bài đang làm (chưa chắc đã lưu)
  const HOLD = new Set();   // { k: 'id#trang', g: [bài] } vừa bấm chấm, còn chờ AI chấm câu tự viết
  const nl2br = s => esc(s).replace(/\n/g, '<br>');
  const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  const num = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const hep = () => window.innerWidth < 700;

  // ---------- Dữ liệu ----------
  const partsOf = m => (m.to ? C.btParts(m.from, m.to) : []);
  const partOf = (m, page) => partsOf(m).find(p => p[0] <= page && page <= p[1]);
  const itemOf = (m, part) => (READ[m.id] || {})[C.btCacheKey(m.id, part)] || null;
  const nhan = it => (it && Array.isArray(it.blocks) ? Object.assign({}, it, { blocks: window.TramBaiTap.listAny(C, it.blocks) }) : it);
  const blocksOf = (m, page) => { const it = itemOf(m, partOf(m, page) || [0, 0]); return it ? it.blocks.filter(b => b.page === page) : null; };
  const runOf = m => (K.state().exRuns || {})[m.id] || {};
  // Phần của bài học: loại của từng bài trên trang, các bài được tính, các trang thuộc bài học
  const kindsOf = (m, page, bs) => (m.phan ? C.btKinds(m.phan, page, bs) : null);
  const isMain = (m, page) => C.btPageIn(m.phan, m.need, page, blocksOf(m, page));
  const mainPages = m => (m.to ? range(m.from, m.to).filter(p => isMain(m, p)) : []);
  // Số thứ tự các bài của trang được tính: trang thuộc bài học thì chỉ các bài đúng loại, trang làm thêm thì mọi bài
  function activeOf(m, page, bs) {
    const ks = kindsOf(m, page, bs), all = bs.map((b, i) => i);
    if (!ks || !isMain(m, page)) return all;
    return all.filter(i => C.btIn(m.need, ks[i]));
  }
  const resOf = (m, page) => C.btPageRes(runOf(m)[page], m.need);
  // Lượt đọc có trang của bài học, tính theo bảng loại phần (chưa cần AI đọc)
  const mainParts = m => partsOf(m).filter(p => range(p[0], p[1]).some(x => C.btPageIn(m.phan, m.need, x, null)));
  // Các trang có bài tập thuộc bài học; null khi còn lượt chưa đọc nên chưa biết đủ
  function pagesWith(m) {
    const its = mainParts(m).map(p => itemOf(m, p));
    if (!its.length || its.some(x => !x)) return null;
    return Array.from(new Set([].concat(...its.map(x => x.blocks.map(b => b.page))))).filter(p => isMain(m, p) && activeOf(m, p, blocksOf(m, p)).length).sort((a, b) => a - b);
  }
  // Bài đang làm của một trang. AI đọc lại trang (v khác) thì các ô đã đổi nên bỏ câu trả lời cũ, điểm lần trước vẫn giữ.
  function work(m, page) {
    const it = itemOf(m, partOf(m, page) || [0, 0]), v = it ? it.t : 0, k = m.id + '#' + page;
    if (WORK[k] && WORK[k].v === v) return WORK[k];
    const old = runOf(m)[page] || {};
    const w = old.ans && old.v === v ? JSON.parse(JSON.stringify(old)) : { v, ans: {}, g: [], skip: [], over: {}, open: {} };
    ['ans', 'over', 'open'].forEach(f => { if (!w[f]) w[f] = {}; });
    ['g', 'skip'].forEach(f => { if (!Array.isArray(w[f])) w[f] = []; });
    Object.keys(w.open).forEach(q => { if (w.open[q].busy) w.open[q] = { v: '', err: 1 }; });   // tắt trang giữa lúc AI đang chấm
    ['done', 'ok', 'n', 'day', 'xp', 'sk', 'few', 'k'].forEach(f => { if (old[f] !== undefined) w[f] = old[f]; });
    return (WORK[k] = w);
  }
  const dirty = new Map();
  let saveT = null, off = null;
  function flush() {
    clearTimeout(saveT); saveT = null;
    if (off) { off(); off = null; }
    if (!dirty.size) return;
    let ie = K.state();
    dirty.forEach(([m, page]) => { const w = work(m, page); w.t = Date.now(); ie = C.btSave(ie, m.id, page, JSON.parse(JSON.stringify(w))); });
    dirty.clear();
    K.put(ie);
  }
  function keep(m, page, now) {
    dirty.set(m.id + '#' + page, [m, page]);
    if (now) return flush();
    // Đóng tab, ẩn tab hay đổi trang trong lúc chờ lưu: app gọi flush trước khi gửi bản cuối lên server
    if (!off) off = K.beforeFlush(flush);
    clearTimeout(saveT);
    saveT = setTimeout(flush, 900);
  }

  // Server nhận tối đa 3 đoạn đáp án, mỗi đoạn 6 trang
  const cut6 = (pdf, a, b) => { const out = []; for (let x = a; x <= b; x += 6) out.push({ pdf, from: x, to: Math.min(b, x + 5) }); return out; };
  async function open(m) {
    if (m.ready) return;
    if (!m.to) {   // đề mẫu: hỏi server file có mấy trang, đáp án hoặc lời thoại nằm từ trang nào, để không hiện ra trước khi làm
      const x = await api('/ielts/pdf-info?pdf=' + encodeURIComponent(m.pdf));
      m.to = x.keyFrom > 1 ? x.keyFrom - 1 : x.pages;
      if (x.keyFrom > 1) { m.keys = cut6(m.pdf, x.keyFrom, x.pages).concat(m.keys).slice(0, 3); m.links = [{ label: 'Xem đáp án gốc', pdf: m.pdf, page: x.keyFrom }].concat(m.links || []); }
    }
    const r = await api('/ielts/book-read?kind=ex&dau=' + encodeURIComponent('ex#' + m.id + '#'));
    READ[m.id] = Object.assign(READ[m.id] || {}, Object.fromEntries(Object.entries(r.cache || {}).map(([k, it]) => [k, nhan(it)])));
    m.ready = true;
  }
  // Mỗi mã chỉ một lượt đọc; nen: đọc trước ở nền cho trang kế
  function read(m, part, nen, fresh) {
    const key = C.btCacheKey(m.id, part);
    if (!fresh && itemOf(m, part)) return Promise.resolve();
    if (RUN[key] && (nen || !RUN[key].nen)) return RUN[key].p;
    const old = RUN[key];
    delete ERR[key];
    const p = api('/ielts/book-read', 'POST', { kind: 'ex', cacheKey: key, pdf: m.pdf, page: part[0], pageTo: part[1], keys: m.keys, name: m.name, nen: !!nen, fresh: !!fresh })
      .then(r => { (READ[m.id] = READ[m.id] || {})[key] = nhan(r.item); })
      .catch(e => { if (!nen) ERR[key] = e; })
      .finally(() => {
        if (RUN[key] && RUN[key].p === p) delete RUN[key];
        // Đọc xong trang khác thì chỉ vẽ lại dãy số trang, đừng đụng tới ô đang gõ
        els(m.id).forEach(e => { drawHead(e); if (C.btCacheKey(m.id, partOf(m, VIEW[m.id].page) || [0, 0]) === key) drawForm(e); });
      });
    RUN[key] = { t: old ? old.t : Date.now(), p, nen: !!nen, fresh: !!fresh };
    return p;
  }
  function readNext(m, page) {
    const ps = mainParts(m), i = ps.findIndex(p => p[0] <= page && page <= p[1]);
    if (i >= 0 && itemOf(m, ps[i]) && ps[i + 1] && !itemOf(m, ps[i + 1])) read(m, ps[i + 1], true);
  }

  // ---------- Vẽ ----------
  const els = id => Array.from(document.querySelectorAll('bt-bai')).filter(e => e.getAttribute('k') === id && e.btOn);
  function paint(id) { els(id).forEach(e => { drawHead(e); drawForm(e); }); }
  // ----- Phần không bắt buộc của unit -----
  const NHOM = { nghe: 'Phần nghe', doc: 'Phần đọc', viet: 'Phần viết', noi: 'Phần nói', np: 'Phần ngữ pháp', tv: 'Phần từ vựng', pa: 'Phần phát âm', mo: 'Phần khởi động' };
  const ten = ks => ks.map((k, i) => (i ? NHOM[k].toLowerCase().replace('phần ', '') : NHOM[k])).join(', ');
  const noTape = m => !!m.phan && !m.audios.length;
  // Máy không có băng: nói thẳng, và cho mở lời thoại vì đó là cách duy nhất để làm được bài
  const tapeHtml = m => `Máy không có file nghe của sách này.${m.loi ? ` <a class="ie-link" href="${esc(K.fileUrl(m.pdf, m.loi, 0, true))}" target="_blank" rel="noopener">Mở lời thoại</a> để đọc thay.` : ''}`;
  // Các phần khác của unit → [{ k, pages, no }]. Bài lẻ nằm xen trong trang (m.phan.bai) thì chỉ biết trang sau khi AI đọc.
  function phuOf(m) {
    if (!m.phan || !m.to) return [];
    return C.btUnitKinds(m.phan, m.from, m.to).filter(k => !C.btIn(m.need, k)).map(k => {
      const pages = range(m.from, m.to).filter(p => { const bs = blocksOf(m, p); return bs && bs.length ? kindsOf(m, p, bs).includes(k) : C.btPageKinds(m.phan, p).includes(k); });
      const le = String(m.phan.bai || '').split(';').map(x => x.trim()).find(x => x.startsWith(k + ' '));
      return { k, pages, le: le ? le.slice(k.length + 1).replace(/,/g, ', ').replace(/-/g, '–') : '' };
    });
  }
  function drawPhu(el) {
    const m = el.btM, v = VIEW[m.id], box = el.querySelector('.bt-phu');
    if (!box) return;
    const xs = phuOf(m), run = runOf(m);
    box.hidden = !xs.length;
    if (!xs.length) { box.innerHTML = ''; return; }
    const nghe = xs.some(x => x.k === 'nghe'), du = !!pagesWith(m);
    const title = nghe ? (xs.length > 1 ? 'Phần nghe và phần khác của sách, không bắt buộc' : 'Phần nghe của sách, không bắt buộc') : 'Phần khác của sách, không bắt buộc';
    swap(box, `<details${v.phuOn ? ' open' : ''}><summary data-bt-phu>${title}</summary>
      <p class="small muted">Không thuộc bài học này nên không tính vào điểm và phần đã làm. Muốn làm thêm thì bấm số trang.</p>
      ${xs.map(x => `<div class="bt-phu-r"><b>${NHOM[x.k]}</b>${x.pages.length ? `<span class="bt-pages">${x.pages.map(p => { const r = run[p] || {}, d = r.k ? r.k[x.k] && r.k[x.k].done : r.done; return `<button type="button" class="bt-pg${p === v.page ? ' on' : ''}${d ? ' done' : ''}" data-bt-page="${p}" data-bt-them="1" aria-label="${NHOM[x.k]}, trang ${p}${d ? ', đã làm' : ''}">${d ? I('check') : ''}${p}</button>`; }).join('')}</span>` : ''}${x.le && !du ? `<span class="small muted">${x.pages.length ? 'và ' : ''}bài ${esc(x.le)}, gập ở cuối trang có bài đó.</span>` : ''}${x.k === 'nghe' && noTape(m) ? `<span class="small muted">${tapeHtml(m)}</span>` : ''}</div>`).join('')}</details>`);
  }
  const audioHtml = rel => `<audio controls preload="none" src="${esc(K.fileUrl(rel))}"></audio>`;
  // Thanh nghe đứng riêng phía trên để không mất khi phần trả lời vẽ lại: đề mẫu luôn có, bài trong sách chỉ khi chưa biết track nào
  function drawNghe(el) {
    const m = el.btM, v = VIEW[m.id], box = el.querySelector('.bt-nghe');
    if (!box) return;
    const bs = m.ready && v.page ? blocksOf(m, v.page) : null, cur = box.querySelector('audio');
    // Trang không phải phần nghe hay phát âm thì không bày thanh nghe; bài nghe đang gập cũng vậy
    const act = bs && bs.length && !(v.them || {})[v.page] ? activeOf(m, v.page, bs) : null;
    const quiet = m.phan && !(bs && bs.length) && !C.btPageKinds(m.phan, v.page).some(k => k === 'nghe' || k === 'pa');
    const need = m.audios.length && !quiet && (m.mau || !bs || !bs.length || bs.some((b, i) => b.track && (!act || act.includes(i)) && !C.btTrack(b.track, m.audios, m.cd)));
    if (cur && cur.getAttribute('src') && (!cur.paused || cur.currentTime > 0)) return;
    if (!need) { box.innerHTML = ''; box.dataset.so = ''; return; }
    if (box.dataset.so === String(m.audios.length)) return;
    box.dataset.so = String(m.audios.length);
    box.innerHTML = m.audios.length === 1 ? `<div class="bt-track">${audioHtml(m.audios[0])}</div>`
      : `<div class="bt-track"><select class="input" data-bt-track aria-label="Chọn track audio"><option value="">Chọn track</option>${m.audios.map(r => `<option value="${esc(r)}">${esc(C.ieltsTrackLabel(r))}</option>`).join('')}</select><audio controls preload="none"></audio></div>`;
  }

  function frame(el) {
    const m = el.btM, v = VIEW[m.id];
    el.innerHTML = `<section class="bt" aria-label="Bài tập: ${esc(m.name)}"><div class="bt-head"></div><div class="bt-nghe"></div>
      <div class="bt-body"><div class="bt-left"><div class="bt-bar"></div><div class="bt-img" tabindex="0" aria-label="Trang đề"></div></div><div class="bt-right" tabindex="-1"></div></div><div class="bt-phu" hidden></div></section>`;
    if (v.full) setFull(el, true);
    drawHead(el); drawImg(el); drawForm(el);
  }
  // Thay nội dung mà không làm mất chỗ đang đứng: con trỏ trong ô gõ, nút đang chọn bằng bàn phím, cỡ ô viết đã kéo
  const FKEY = ['btI', 'btO', 'btCham', 'btSkip', 'btOver', 'btAgain', 'btWhy', 'btMic', 'btPage', 'btGap', 'btPhu', 'bt'];
  function swap(box, html) {
    const a = document.activeElement, on = a && box.contains(a) ? a : null, f = on && FKEY.find(x => on.dataset[x] !== undefined);
    const val = f && on.dataset[f], at = f === 'btI' ? [on.selectionStart, on.selectionEnd] : null, bl = on && on.closest('[data-bt-b]'), bi = bl && bl.dataset.btB;
    const tall = Array.from(box.querySelectorAll('textarea')).filter(x => x.style.height).map(x => [x.dataset.btI, x.style.height]);
    box.innerHTML = html;
    tall.forEach(([k, h]) => { const t = box.querySelector(`textarea[data-bt-i="${k}"]`); if (t) t.style.height = h; });
    if (!on) return;
    const same = f && box.querySelector(`[data-${f.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${val}"]`);
    // Nút vừa bấm đã biến mất (chấm xong): đứng ở bài đó để bấm Tab đi tiếp
    const n = same && !same.disabled ? same : bi !== undefined && bi !== null ? box.querySelector(`[data-bt-b="${bi}"]`) : box.tabIndex === -1 ? box : null;
    if (!n) return;
    n.focus({ preventScroll: true });
    if (at && n === same) { try { n.setSelectionRange(at[0], at[1]); } catch (e) { /* ô chọn không có con trỏ */ } }
  }
  function drawHead(el) {
    const m = el.btM, v = VIEW[m.id], box = el.querySelector('.bt-head');
    if (!box) return;
    const run = runOf(m), ps = mainPages(m), w = pagesWith(m), sum = C.btUnitSum(run, w || ps.filter(p => resOf(m, p).done), m.need);
    swap(box, `<div class="bt-pages" role="group" aria-label="Trang">${ps.length > 1 ? ps.map(p => {
      const r = resOf(m, p), d = r.done, none = w && !w.includes(p);
      return `<button type="button" class="bt-pg${p === v.page ? ' on' : ''}${d ? ' done' : ''}${none ? ' none' : ''}" data-bt-page="${p}" aria-pressed="${p === v.page}" title="${d ? 'Đã chấm: ' + num(r.ok) + '/' + r.n + ' câu đúng' : none ? 'Trang này chỉ để đọc' : 'Chưa chấm'}">${d ? I('check') : ''}${p}</button>`;
    }).join('') : ''}</div>
      <span class="small muted">${sum.done ? 'Đã chấm ' + sum.done + (w ? '/' + w.length : '') + ' trang' + (sum.n ? ', đúng ' + num(sum.ok) + '/' + sum.n + ' câu' : '') + ', ngày ' + viDate(C.btRunSum(K.state(), m.id, m.need).day || today()) : ''}</span>
      <button type="button" class="btn sm ghost bt-full" data-bt="full">${v.full ? 'Thu nhỏ' : 'Mở rộng'}</button>${m.ghi ? `<p class="small muted bt-ghi">${esc(m.ghi)}</p>` : ''}`);
    drawPhu(el);
  }
  function drawImg(el) {
    const m = el.btM, v = VIEW[m.id], bar = el.querySelector('.bt-bar'), box = el.querySelector('.bt-img');
    if (!box) return;
    const p = v.img || v.page;
    if (!p) { box.innerHTML = '<div class="bt-cho">Đang mở đề…</div>'; bar.innerHTML = ''; return; }
    bar.innerHTML = `<button type="button" class="icon-btn" data-bt-img="-1" aria-label="Xem trang trước" ${p <= m.from ? 'disabled' : ''}>${I('chevron-left')}</button><span class="small">Trang ${p}</span><button type="button" class="icon-btn" data-bt-img="1" aria-label="Xem trang sau" ${p >= m.to ? 'disabled' : ''}>${I('chevron-right')}</button>
      ${p !== v.page ? `<button type="button" class="btn sm" data-bt-img="0">Về trang ${v.page} đang làm</button>` : ''}<span class="spacer"></span>
      <button type="button" class="icon-btn" data-bt-zoom="-1" aria-label="Thu nhỏ chữ">−</button><button type="button" class="icon-btn" data-bt-zoom="1" aria-label="Phóng to chữ">+</button>
      <a class="icon-btn" href="${esc(K.fileUrl(m.pdf, p, 0, true))}" target="_blank" rel="noopener" title="Mở PDF ở tab riêng" aria-label="Mở PDF ở tab riêng">${I('external-link')}</a>`;
    box.innerHTML = `<div class="bt-cho">Đang lấy trang đề…</div><img alt="Trang ${p} của ${esc(m.name)}" style="width:${v.zoom * 100}%" src="/api/ielts/hinh?ma=&pdf=${encodeURIComponent(m.pdf)}&p=${p}">`;
    const img = box.querySelector('img');
    const ready = () => {
      const c = box.querySelector('.bt-cho'); if (c) c.remove();
      // Trang nằm ngang (đề mẫu chụp từ bài thi máy): cho ảnh rộng cả khối, ô trả lời xuống dưới
      el.querySelector('.bt').classList.toggle('is-ngang', img.naturalWidth > img.naturalHeight * 1.15);
      if (!v.tay) { v.zoom = C.btZoom(img.naturalWidth, img.naturalHeight, hep()); img.style.width = v.zoom * 100 + '%'; }
    };
    img.onload = ready;
    img.onerror = () => { box.innerHTML = `<iframe class="ie-pdf-frame" src="${esc(K.fileUrl(m.pdf, p, 0, true))}" title="Trang ${p}"></iframe>`; };
    if (img.complete && img.naturalWidth) ready();
    box.scrollTop = 0;
  }

  const useBtns = (opts, multi) => multi || (opts.length <= 7 && opts.join('').length <= 44);
  const qid = (m, k) => 'bt-' + m.id.replace(/\W/g, '-') + '-' + k.replace('.', '-');
  function fieldHtml(m, b, x, k, w, shown) {
    const kind = C.btKindOf(b, x), val = w.ans[k], lab = `aria-labelledby="${qid(m, k)}"`;
    if (kind === 'choice') {
      const opts = x.options || b.options, multi = x.a.length > 1 && !x.alt, cur = Array.isArray(val) ? val : val ? [val] : [];
      if (useBtns(opts, multi)) return `<div class="bt-opts" role="group" ${lab}>${opts.map((o, i) => `<button type="button" class="bt-o${cur.includes(o) ? ' sel' : ''}${shown ? (x.a.includes(o) ? ' right' : cur.includes(o) ? ' wrong' : '') : ''}" data-bt-o="${k}:${i}" aria-pressed="${cur.includes(o)}" lang="en" ${shown ? 'disabled' : ''}>${esc(o)}</button>`).join('')}${multi && !shown ? `<span class="small muted">Chọn ${x.a.length}</span>` : ''}</div>`;
      return `<select class="input" data-bt-i="${k}" ${lab} lang="en" ${shown ? 'disabled' : ''}><option value="">Chọn</option>${opts.map(o => `<option${cur.includes(o) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    }
    if (kind === 'open') return `<textarea class="input" rows="${x.q.length > 90 ? 4 : 2}" data-bt-i="${k}" ${lab} lang="en" spellcheck="false" placeholder="Viết câu trả lời bằng tiếng Anh" ${shown ? 'readonly' : ''}>${esc(val || '')}</textarea>${!shown && K.canListen() ? `<button type="button" class="btn sm ghost" data-bt-mic="${k}">${I('mic')}Nói thay vì gõ</button>` : ''}`;
    return `<input class="input" data-bt-i="${k}" ${lab} value="${esc(val || '')}" lang="en" autocomplete="off" autocapitalize="off" spellcheck="false" ${shown ? 'readonly' : ''}>`;
  }
  const V_OPEN = { dung: ['ok', 'Đúng ý'], gan: ['warn', 'Gần đúng'], sai: ['bad', 'Chưa đúng'] };
  // Câu đã chấm của trang đang mở → { ok, spec } cho khối giải thích. AI làm từng việc một, nên bài nào còn chờ chấm câu tự viết
  // thì chưa hỏi giải thích, để có điểm trước. Bài chấm từ trước vẫn hiện như cũ.
  function whysOf(m, page, bs, w, per) {
    if (!K.whyHtml) return {};
    const cho = [].concat(...Array.from(HOLD).filter(h => h.k === m.id + '#' + page).map(h => h.g));
    return window.TramBaiTap.why(C, m, page, bs, Object.assign({}, w, { g: w.g.filter(i => !cho.includes(i)) }), per, VIEW[m.id].track);
  }
  const whyBox = y => `<div class="bt-why${y.ok ? ' is-ok' : ''}">${K.whyHtml(y.spec)}</div>`;
  const whyOn = (m, page, k) => !!(VIEW[m.id].why || {})[page + '#' + k];
  // y: có phần giải thích để mở cho câu đúng này
  function backHtml(b, x, k, w, per, y, on) {
    const kind = C.btKindOf(b, x), v = per[k], over = w.over[k], blank = C.btBlank(w.ans[k]);
    const src = x.src === 'ai' ? ' <span class="muted">(AI tự giải, sách không in đáp án câu này)</span>' : '';
    const undo = over !== undefined ? `<button type="button" class="ie-link" data-bt-over="${k}:x">Bỏ sửa</button>` : '';
    const note = x.note_vi ? `<p>${esc(x.note_vi)}</p>` : '';
    const ask = y && y.ok ? `<button type="button" class="ie-link" data-bt-why="${k}" aria-expanded="${on}">Vì sao đúng?</button>` : '';
    if (kind === 'open') {
      const r = w.open[k] || {};
      const hint = x.a.length ? `<p><span class="muted">Gợi ý ${x.src === 'key' ? 'của sách' : 'của AI'}:</span> <span lang="en">${nl2br(x.a[0])}</span></p>` : '';
      if (r.busy) return `<div class="bt-fb"><span class="spinner sm"></span> AI đang chấm câu này${Object.keys(RUN).length ? ', chờ AI đọc xong trang kế' : ''}…</div>`;
      if (blank && v === true) return `<div class="bt-fb ok"><b>Đúng</b> <span class="muted">Câu này không cần sửa.</span></div>`;
      if (blank) return `<div class="bt-fb"><b>Bỏ trống</b>${hint}</div>`;
      const t = over === 1 ? ['ok', 'Bạn tự tính đúng'] : over === 0 ? ['bad', 'Bạn tự tính sai'] : V_OPEN[r.v];
      const self = `<button type="button" class="ie-link" data-bt-again="${k.split('.')[0]}">Nhờ AI chấm lại</button> <button type="button" class="ie-link" data-bt-over="${k}:1">Tính đúng</button> <button type="button" class="ie-link" data-bt-over="${k}:0">Tính sai</button>`;
      return `<div class="bt-fb ${t ? t[0] : ''}"><b>${t ? t[1] : 'AI chưa chấm được, bạn so với gợi ý rồi tự chấm'}</b> ${undo || (!t ? self : r.v !== 'dung' ? `<button type="button" class="ie-link" data-bt-over="${k}:1">Tính đúng</button>` : '')}${ask}${r.fix && C.ieltsNorm(r.fix) !== C.ieltsNorm(w.ans[k]) ? `<p><span class="muted">Sửa lại:</span> <span lang="en">${nl2br(r.fix)}</span></p>` : ''}${r.note_vi ? `<p>${esc(r.note_vi)}</p>` : ''}${hint}${note}</div>`;
    }
    if (v === null) return '<div class="bt-fb">Sách không in đáp án câu này nên không tính điểm.</div>';
    const key = `<span class="muted">Đáp án${x.any ? ', ghi theo thứ tự nào cũng được' : ''}:</span> <b lang="en">${esc(x.a.join(x.alt ? ' hoặc ' : ', '))}</b>${src}`;
    if (v === true) return `<div class="bt-fb ok"><b>${over === 1 ? 'Bạn tự tính đúng' : 'Đúng'}</b> ${undo}${ask}${over === 1 || x.src === 'ai' || (kind === 'text' && /[/(]/.test(x.a[0])) ? `<p>${key}</p>` : ''}${note}</div>`;
    return `<div class="bt-fb bad"><b>${blank ? 'Bỏ trống' : 'Chưa đúng'}</b> ${undo || (blank ? '' : `<button type="button" class="ie-link" data-bt-over="${k}:1" title="Dùng khi câu của bạn cũng đúng, hoặc AI đọc nhầm đáp án">Tính đúng</button>`)}<p>${key}</p>${note}</div>`;
  }
  function blockHtml(m, b, i, w, sc, why) {
    const shown = w.g.includes(i), skip = w.skip.includes(i), v = VIEW[m.id];
    const name = /^\d|^[a-z]$/i.test(b.no) ? 'Bài ' + b.no : b.no || 'Bài ' + (i + 1);
    const tr = b.track ? C.btTrack(b.track, m.audios, m.cd) : '';
    const aud = tr ? `<div class="bt-track"><span class="small muted">Track ${esc(b.track)}</span>${audioHtml(tr)}</div>` : b.track && m.audios.length ? `<p class="small muted bt-track">Sách ghi track ${esc(b.track)}, chọn file ở thanh nghe phía trên.</p>` : '';
    if (skip) return `<div class="bt-bl is-skip" data-bt-b="${i}" tabindex="-1"><div class="bt-t"><b>${esc(name)}</b> <span class="muted">Đã bỏ qua, không tính điểm.</span> <button type="button" class="ie-link" data-bt-skip="${i}">Làm lại bài này</button></div></div>`;
    const good = shown ? b.items.reduce((s, x, j) => { const r = sc.per[i + '.' + j]; return s + (r === true ? 1 : Number(r) || 0); }, 0) : 0;
    const cnt = shown ? b.items.filter((x, j) => sc.per[i + '.' + j] !== null).length : 0;
    return `<div class="bt-bl" data-bt-b="${i}" tabindex="-1"><div class="bt-t"><b>${esc(name)}</b> ${esc(b.do_vi)}${shown && cnt ? ` <span class="badge ${good / cnt >= 0.6 ? 'ok' : 'bad'}">${num(good)}/${cnt}</span>` : ''}</div>${aud}
      ${b.items.map((x, j) => { const k = i + '.' + j, y = why[k], on = !!y && (!y.ok || whyOn(m, v.page, k)); return `<div class="bt-it is-${C.btKindOf(b, x)}"><div class="bt-q" id="${qid(m, k)}"><b>${esc(x.n)}</b> <span lang="en">${esc(x.q)}</span></div><div class="bt-a">${fieldHtml(m, b, x, k, w, shown)}${shown ? backHtml(b, x, k, w, sc.per, y, on) : ''}</div>${on ? whyBox(y) : ''}</div>`; }).join('')}
      ${shown ? '' : `<div class="row bt-act"><button type="button" class="btn sm" data-bt-cham="${i}">${I('check')}${v.warn === String(i) ? 'Chấm luôn, câu trống tính sai' : 'Chấm bài này'}</button><button type="button" class="btn sm ghost" data-bt-skip="${i}">Bỏ qua</button></div>`}</div>`;
  }
  const waitText = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  // Học từ của bài trước khi làm (js/tu-truoc.js): chỉ khóa ô trả lời của bài chưa làm lần nào, ảnh trang đề vẫn xem được.
  const begun = m => Object.values(runOf(m)).some(r => r && (Object.keys(r.ans || {}).length || (r.g || []).length || r.done));
  const lockHtml = m => (K.gate && !K.unit(m.id) && !begun(m) ? K.gate(m) : '');
  document.addEventListener('tram:tu-truoc', () => document.querySelectorAll('bt-bai').forEach(e => { if (e.btOn && e.btM && e.btM.ready && e.querySelector('.tt-lock')) { drawForm(e); ask(e); } }));
  // AI làm từng việc một, đọc đề mất 1–3 phút. Đang khóa mà đọc đề ngay thì phần soạn nghĩa từ phải đợi, nên soạn nghĩa xong mới đọc ở nền:
  // học từ xong quay lại thường đã có ô trả lời.
  const CHO = new Map();
  document.addEventListener('tram:ai-ranh', () => { CHO.forEach(([m, part]) => read(m, part, true)); CHO.clear(); });
  function formHtml(el) {
    const m = el.btM, v = VIEW[m.id];
    if (el.btErr) return `<div class="banner bad">${I('circle-x')}<span>Chưa mở được bài tập: ${esc(el.btErr.message)}</span><button type="button" class="btn sm" data-bt="thu">${I('rotate-ccw')}Thử lại</button></div><p><a class="btn sm" href="${esc(K.fileUrl(m.pdf, m.page || 1, 0, true))}" target="_blank" rel="noopener">${I('external-link')}Mở đề ở tab riêng</a></p>`;
    if (!m.ready || !v.page) return '<div class="bt-cho"><span class="spinner sm"></span> Đang mở bài tập…</div>';
    const khoa = lockHtml(m);
    if (khoa) return khoa;
    const part = partOf(m, v.page), key = C.btCacheKey(m.id, part), it = itemOf(m, part), main = isMain(m, v.page), next = main ? mainPages(m).find(p => p > v.page) || 0 : firstPage(m);
    const goNext = (cls, label) => (next ? `<button type="button" class="btn ${cls}" data-bt-page="${next}">${label || (main ? 'Sang trang ' + next : 'Về phần chính của bài')}${I('chevron-right')}</button>` : '');
    // Trang ngoài bài học: nói rõ là làm thêm. Trang nghe mà máy không có băng: nói thẳng và cho mở lời thoại.
    const ks0 = m.phan ? C.btPageKinds(m.phan, v.page) : [], ngoai = main ? '' : `<div class="banner bt-ngoai"><span><b>${ten(ks0.filter(k => !C.btIn(m.need, k))) || 'Trang này'} của sách, không bắt buộc.</b> Không tính vào bài học.${ks0.includes('nghe') && noTape(m) ? ' ' + tapeHtml(m) : ''}</span>${goNext('sm')}</div>`;
    const bang = main && ks0.includes('nghe') && C.btIn(m.need, 'nghe') && noTape(m) ? `<div class="banner"><span>${tapeHtml(m)}</span></div>` : '';
    if (!it || (RUN[key] && RUN[key].fresh)) {
      if (ERR[key]) return ngoai + `<div class="banner bad">${I('circle-x')}<span>AI chưa đọc được trang này: ${esc(ERR[key].message)}</span><button type="button" class="btn sm" data-bt="doc">${I('rotate-ccw')}Thử lại</button></div><p class="small muted">Trang đề vẫn xem được bên cạnh.${m.audios.length ? '' : ' Bạn có thể làm ra giấy trước.'}</p>`;
      return ngoai + `<div class="bt-cho"><p><span class="spinner sm"></span> <b>AI đang dựng ô trả lời cho trang ${part[0] === part[1] ? part[0] : part[0] + '–' + part[1]}</b> <span class="muted" data-bt-dem>${RUN[key] ? waitText(RUN[key].t) : ''}</span></p>
        <p class="small muted">Lần đầu mất khoảng 1–3 phút vì AI đọc cả trang đề lẫn trang đáp án. Lần sau mở là có ngay. Trong lúc chờ, bạn đọc đề trước.</p></div>`;
    }
    // Tới hạn ôn: giấu bài và đáp án lần trước, làm lại từ đầu mới tính là ôn
    if (stale(m, v.page) && !v.xem) return `<div class="banner">${I('rotate-ccw')}<span>Unit này tới hạn ôn. Đáp án lần trước đang được giấu để bạn làm lại từ đầu.</span></div><div class="row"><button type="button" class="btn primary" data-bt="lai-het">Làm lại từ đầu</button><button type="button" class="btn ghost" data-bt="xem">Xem bài lần trước</button></div>`;
    const bs = blocksOf(m, v.page), act = activeOf(m, v.page, bs), kinds = kindsOf(m, v.page, bs), reread = `<button type="button" class="ie-link small" data-bt="doc-lai">Ô trả lời không khớp đề? Cho AI đọc lại</button>`;
    if (!bs.length) return ngoai + `<p>Trang này để đọc, không có câu cần trả lời.</p><div class="row">${goNext('primary')}</div><p>${reread}</p>`;
    const w = work(m, v.page), sc = C.btScore(bs, w, act), busy = Object.keys(w.open).some(q => w.open[q].busy && act.includes(Number(q.split('.')[0])));
    const loi = act.some(i => bs[i].track) && m.loi;
    let foot;
    if (sc.done && !busy) {
      const ws = main && pagesWith(m), sum = ws && C.btUnitSum(runOf(m), ws, m.need), all = sum && sum.all;
      // Đáp án gốc và lời thoại là của cả đề, nên chấm hết các trang mới hiện
      const links = !all ? [] : (m.links || []).concat(loi ? [{ label: 'Xem lời thoại', pdf: m.pdf, page: m.loi }] : []);
      foot = `<div class="bt-done"><p><b class="bt-diem">${sc.n ? num(sc.ok) + '/' + sc.n : 'Xong'}</b> ${sc.n ? 'câu đúng ở trang này' : 'trang này'}${main ? '' : ', không tính vào bài học'}${all && sum.pages > 1 && sum.n ? `. Cả bài: ${num(sum.ok)}/${sum.n} câu, ${C.btPct(sum)}%` : ''}.${all && !m.mau ? dueText(m) : ''}</p>
        <div class="row">${goNext('primary')}<button type="button" class="btn" data-bt="lai">${I('rotate-ccw')}Làm lại trang này</button>${links.map(l => `<a class="btn ghost" href="${esc(K.fileUrl(l.pdf, l.page, 0, true))}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div></div>`;
    } else {
      foot = `<div class="row bt-foot"><button type="button" class="btn primary" data-bt-cham="het" ${busy ? 'disabled' : ''}>${I('check')}${v.warn === 'het' ? 'Chấm luôn, câu trống tính sai' : 'Chấm trang này'}</button>${goNext('ghost')}<span class="small muted" role="status">${v.msg ? esc(v.msg) : ''}</span></div>`;
    }
    const due = stale(m, v.page) ? `<div class="banner">${I('rotate-ccw')}<span>Đây là bài lần trước. Unit tới hạn ôn, làm lại từ đầu để đẩy lên hộp.</span><button type="button" class="btn sm" data-bt="lai-het">Làm lại từ đầu</button></div>` : '';
    const cu = C.btPageRes(w, m.need), last = main && !act.some(i => w.g.includes(i)) && cu.done && cu.n ? `<p class="small muted">Lần trước đúng ${num(cu.ok)}/${cu.n} câu (${esc(viDate(cu.day))}).</p>` : '';
    const why = whysOf(m, v.page, bs, w, sc.per), draw = i => blockHtml(m, bs[i], i, w, sc, why);
    return ngoai + bang + due + last + act.map(draw).join('') + foot + themHtml(m, v, bs, act, kinds, draw) + `<p>${reread}</p>`;
  }
  // Bài của phần khác in chung trang với bài học: gập lại ở cuối trang, không tính điểm
  function themHtml(m, v, bs, act, kinds, draw) {
    const xs = bs.map((b, i) => i).filter(i => !act.includes(i));
    if (!xs.length) return '';
    const ks = Object.keys(NHOM).filter(k => xs.some(i => kinds[i] === k)), on = !!(v.them || {})[v.page];
    return `<details class="bt-gap"${on ? ' open' : ''}><summary data-bt-gap>${ten(ks)} của sách ở trang này, không bắt buộc (${xs.length} bài)</summary>
      ${ks.includes('nghe') && noTape(m) ? `<p class="small muted">${tapeHtml(m)}</p>` : ''}${on ? xs.map(draw).join('') : ''}</details>`;
  }
  // Trang đã chấm từ lượt trước của một unit đang tới hạn ôn
  function stale(m, page) { const e = !m.mau && K.unitDue(m.id) && K.unit(m.id), r = e && isMain(m, page) && resOf(m, page); return !!(r && r.done && r.day <= e.day); }
  function dueText(m) { const e = K.unit(m.id); return e ? ` Hộp ${e.box}, ôn lại ${esc(viDate(e.due))}.` : ''; }
  function drawForm(el) {
    const box = el.querySelector('.bt-right');
    if (!box) return;
    drawNghe(el);
    // Vẽ lại giữa lúc đang gõ (AI chấm xong câu khác): giữ con trỏ, chỗ cuộn và bài đang nghe
    const top = box.scrollTop, on = Array.from(box.querySelectorAll('audio')).filter(x => x.getAttribute('src') && (x.currentTime > 0 || !x.paused));
    swap(box, formHtml(el));
    on.forEach(x => { const y = Array.from(box.querySelectorAll('audio')).find(z => z.getAttribute('src') === x.getAttribute('src')); if (y) { const play = !x.paused; y.replaceWith(x); if (play) x.play().catch(() => {}); } });
    box.scrollTop = top;
    if (mic && mic.el === el) { const b = box.querySelector(`[data-bt-mic="${mic.k}"]`); if (b) { mic.b = b; b.innerHTML = I('square') + 'Dừng nói'; } else micStop(); }
  }

  // ---------- Việc ----------
  async function start(el) {
    const m = el.btM, v = VIEW[m.id];
    el.btErr = null;
    try { await open(m); } catch (e) { el.btErr = e; }
    if (!el.btOn) return;
    if (m.ready) splitOld(m);
    if (m.ready) Object.keys(runOf(m)).map(Number).forEach(p => {
      const bs = blocksOf(m, p);
      if (!bs || !bs.length) return;
      const w = work(m, p);
      if (w.g.length && !C.btPageRes(w, m.need).done && isMain(m, p) && C.btScore(bs, w, activeOf(m, p, bs)).done) settle(m, p, []);
    });
    if (m.ready && !v.page) { v.page = firstPage(m); drawImg(el); }
    drawHead(el); drawForm(el);
    if (m.ready) ask(el);
  }
  // Trang chấm từ trước khi có bảng loại phần: ghi thêm điểm từng phần vào bản đã lưu. Không đi qua work/keep, vì chỗ đó đổi giờ làm
  // và bỏ câu trả lời khi AI đã đọc lại trang; ở đây câu trả lời, điểm, ngày đều phải còn nguyên.
  function splitOld(m) {
    if (!m.phan) return;
    let ie = null;
    Object.keys(runOf(m)).map(Number).forEach(p => {
      const old = runOf(m)[p], bs = blocksOf(m, p), it = itemOf(m, partOf(m, p) || [0, 0]);
      if (!old || !bs || !bs.length) return;
      const ks = kindsOf(m, p, bs), nw = new Set(ks).size === 1 || old.v === it.t ? C.btSplit(old, bs, ks) : null;
      if (!nw) return;
      ie = C.btSave(ie || K.state(), m.id, p, nw);
      const w = WORK[m.id + '#' + p];
      if (w) w.k = JSON.parse(JSON.stringify(nw.k));
    });
    if (ie) K.put(ie);
  }
  // Trang nên mở: đang làm dở trang nào thì trang đó, trang đó xong rồi thì trang kế; chưa làm gì thì trang đầu tiên thuộc bài học
  function firstPage(m) {
    const run = runOf(m), all = mainPages(m), ps = all.filter(p => run[p] && (Object.keys(run[p].ans || {}).length || (run[p].skip || []).length || resOf(m, p).done)).sort((a, b) => (run[b].t || 0) - (run[a].t || 0));
    const last = ps[0], w = pagesWith(m) || all, left = w.filter(p => !resOf(m, p).done);
    if (last) return !resOf(m, last).done ? last : left.find(p => p > last) || left[0] || last;
    const at = Math.min(m.to, Math.max(m.from, m.page || m.from));
    return all.find(p => p >= at) || all[0] || at;
  }
  // Gọi AI đọc trang đang mở (nếu chưa có). Chỉ gọi khi người học đã dừng ở khối bài tập, để lướt qua trang không tốn lượt.
  function ask(el) {
    const m = el.btM, v = VIEW[m.id];
    if (!el.btSeen || !m.ready || !v.page) return;
    const part = partOf(m, v.page);
    if (itemOf(m, part) || ERR[C.btCacheKey(m.id, part)]) return;
    if (lockHtml(m)) return void CHO.set(m.id, [m, part]);
    CHO.delete(m.id);
    read(m, part);
    drawForm(el);
  }
  function goto(el, page) {
    const m = el.btM, v = VIEW[m.id];
    flush();
    Object.assign(v, { page, img: 0, warn: '', msg: '' });
    drawHead(el); drawImg(el); drawForm(el);
    const r = el.querySelector('.bt-right'); if (r) r.scrollTop = 0;
    const s = el.querySelector('.bt');
    if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: 'start' });
    el.btSeen = true;
    ask(el);
    if (isMain(m, page)) readNext(m, page);
  }
  async function grade(el, which) {
    const m = el.btM, v = VIEW[m.id], page = v.page, bs = blocksOf(m, page), w = work(m, page), act = activeOf(m, page, bs);
    const todo = (which === 'het' ? act : [Number(which)]).filter(i => !w.g.includes(i) && !w.skip.includes(i));
    const blanks = i => bs[i].items.filter((x, j) => C.btBlank(w.ans[i + '.' + j])).length;
    const has = todo.filter(i => blanks(i) < bs[i].items.length);
    const rest = n => 'Còn ' + n + ' bài chưa làm. Làm tiếp hoặc bấm Bỏ qua ở bài đó.';
    if (!has.length) { v.msg = which !== 'het' ? '' : todo.length < act.length ? rest(todo.length) : 'Bạn chưa trả lời câu nào ở trang này.'; if (which !== 'het') toast('Bạn chưa trả lời câu nào của bài này.', 'bad'); return drawForm(el); }
    const empty = has.reduce((s, i) => s + blanks(i), 0);
    if (empty && v.warn !== which) { v.warn = which; v.msg = 'Còn ' + empty + ' câu trống.'; if (which !== 'het') toast(v.msg + ' Bấm lần nữa để chấm luôn.'); return drawForm(el); }
    v.warn = ''; v.msg = '';
    has.forEach(i => w.g.push(i));
    const opens = [];
    has.forEach(i => bs[i].items.forEach((x, j) => {
      const k = i + '.' + j;
      if (C.btKindOf(bs[i], x) !== 'open' || C.btBlank(w.ans[k])) return;
      if (x.a.length && C.btTextOk(w.ans[k], x.a[0])) { w.open[k] = { v: 'dung', fix: '', note_vi: '' }; return; }
      w.open[k] = { busy: 1 };
      opens.push({ k, i, q: x.q, key: (x.a || [])[0] || '', user: String(w.ans[k]) });
    }));
    const left = act.filter(i => !w.g.includes(i) && !w.skip.includes(i));
    if (which === 'het' && left.length) v.msg = rest(left.length);
    await askOpen(m, page, bs, w, opens, has);
    settle(m, page, has);
  }
  // Nhờ AI chấm các câu tự viết, gom theo từng bài; g: các bài của lần bấm chấm này.
  // Lượt cuối xong thì settle vẽ, vẽ thêm ở đây là dựng khối giải thích hai lần.
  async function askOpen(m, page, bs, w, opens, g) {
    const h = { k: m.id + '#' + page, g };
    HOLD.add(h);
    for (const i of new Set(opens.map(x => x.i))) {
      for (const lot of C.btOpenBatches(opens.filter(x => x.i === i))) {
        paint(m.id);
        try {
          const r = await runAI('ielts_ex_open', { name: m.name, no: bs[i].no, task: bs[i].do_vi, items: lot.map(({ q, key, user }) => ({ q, key, user })) });
          lot.forEach((x, n) => { w.open[x.k] = r.items[n]; });
        } catch (e) {
          lot.forEach(x => { w.open[x.k] = { v: '', err: 1 }; });
          toast('AI chưa chấm được câu tự viết: ' + e.message, 'bad');
        }
      }
    }
    HOLD.delete(h);
  }
  async function gradeAgain(el, i) {
    const m = el.btM, page = VIEW[m.id].page, bs = blocksOf(m, page), w = work(m, page), opens = [];
    bs[i].items.forEach((x, j) => {
      const k = i + '.' + j;
      if (C.btKindOf(bs[i], x) !== 'open' || C.btBlank(w.ans[k]) || !w.open[k] || w.open[k].v || w.open[k].busy) return;
      w.open[k] = { busy: 1 };
      delete w.over[k];
      opens.push({ k, i, q: x.q, key: (x.a || [])[0] || '', user: String(w.ans[k]) });
    });
    if (!opens.length) return;
    await askOpen(m, page, bs, w, opens, [i]);
    settle(m, page, [i]);
  }
  // Tính lại điểm trang; đủ mọi trang có bài thì ghi unit vào hộp ôn (hoặc đánh dấu đề mẫu đã làm)
  // touch: các bài vừa chấm. edit: chỉ sửa kết quả của bài đã chấm (Tính đúng, Bỏ qua) nên giữ ngày làm cũ, không tính là một lượt ôn
  // Bài thuộc phần không bắt buộc vẫn được chấm và lưu, nhưng không cộng điểm, không làm trang hay unit thành đã làm.
  function settle(m, page, touch, edit) {
    const w = work(m, page), bs = blocksOf(m, page), main = isMain(m, page), sc = C.btScore(bs, w, activeOf(m, page, bs)), xong = main && sc.done;
    let xp = 0;
    const nw = C.btSettle(w, bs, kindsOf(m, page, bs), { need: main ? m.need : [], day: today(), sk: K.skill ? K.skill() : '', touch, edit });
    ['done', 'ok', 'n', 'day', 'sk', 'few', 'k'].forEach(f => { if (nw[f] === undefined) delete w[f]; else w[f] = nw[f]; });
    if (xong && !w.xp) { w.xp = 1; xp = Math.round(sc.ok) * 3; }
    keep(m, page, true);
    if (xp) K.gain(xp, 'bài tập trong sách');
    if (xong) finish(m);
    paint(m.id);
    if (xong && K.graded) K.graded(m.id);
    const lots = edit ? [] : whyLots(m, page, bs, w, sc.per);
    if (lots.length && K.whyPrefetch) K.whyPrefetch(lots);
    if (xong) { if (lots.length) setTimeout(() => readNext(m, page), 5000); else readNext(m, page); }
  }
  // Các lượt hỏi AI cho câu sai của trang, mỗi lượt một spec
  function whyLots(m, page, bs, w, per) {
    const seen = new Set();
    return Object.values(whysOf(m, page, bs, w, per)).filter(y => !y.ok && !seen.has(y.spec.asks) && seen.add(y.spec.asks)).map(y => y.spec);
  }
  function finish(m) {
    const ws = pagesWith(m);
    if (!ws) return;
    const sum = C.btUnitSum(runOf(m), ws, m.need);
    if (!sum.all) return;
    if (m.mau) return K.sampleDone(m.rel, m.dups || []);
    const e = K.unit(m.id), k = today();
    // Đã ghi hộp từ hôm trước: phải làm lại đủ các trang mới tính là một lượt ôn
    if (e && e.day !== k && C.ieltsUnitCovers(e, m.need) && !ws.every(p => resOf(m, p).day > e.day)) return;
    const q = C.btQuality(sum.ok, sum.n);
    if (q) K.unitDone(m.id, q, num(sum.ok) + '/' + sum.n, m.need || null);
  }
  function setAns(el, k, val) {
    const m = el.btM, v = VIEW[m.id], w = work(m, v.page);
    if (C.btBlank(val)) delete w.ans[k]; else w.ans[k] = val;
    keep(m, v.page);
  }
  function setFull(el, on) {
    const v = VIEW[el.btM.id];
    v.full = on;
    el.querySelector('.bt').classList.toggle('is-full', on);
    document.documentElement.classList.toggle('bt-khoa', on);
    const b = el.querySelector('.bt-full'); if (b) b.textContent = on ? 'Thu nhỏ' : 'Mở rộng';
  }
  let mic = null;
  async function micStop() { if (!mic) return; const x = mic; mic = null; await x.rec.stop(); if (x.b.isConnected) x.b.innerHTML = I('mic') + 'Nói thay vì gõ'; }
  function micClick(el, b) {
    if (mic && mic.b === b) return micStop();
    micStop();
    const k = b.dataset.btMic, page = VIEW[el.btM.id].page, field = () => el.querySelector(`textarea[data-bt-i="${k}"]`), before = field().value.trim();
    const rec = K.recognizer(t => { if (VIEW[el.btM.id].page !== page) return; const s = (before ? before + ' ' : '') + t, f = field(); if (f) f.value = s; setAns(el, k, s); }, () => micStop());
    if (!rec) return;
    mic = { rec, b, el, k };
    b.innerHTML = I('square') + 'Dừng nói';
    rec.start();
  }

  function onClick(el, e) {
    const m = el.btM, v = VIEW[m.id], hit = s => e.target.closest(s);
    let b;
    if ((b = hit('[data-bt-phu]'))) { v.phuOn = !b.parentElement.open; return; }
    if ((b = hit('[data-bt-gap]'))) { e.preventDefault(); (v.them = v.them || {})[v.page] = b.parentElement.open ? 0 : 1; return drawForm(el); }
    if ((b = hit('[data-bt-page]'))) {
      const p = Number(b.dataset.btPage);
      if (b.dataset.btThem && isMain(m, p)) (v.them = v.them || {})[p] = 1;   // phần khác in chung trang với bài học: mở sẵn mục gập của trang
      return goto(el, p);
    }
    if ((b = hit('[data-bt-img]'))) { const d = Number(b.dataset.btImg); v.img = d ? Math.min(m.to, Math.max(m.from, (v.img || v.page) + d)) : 0; if (v.img === v.page) v.img = 0; return drawImg(el); }
    if ((b = hit('[data-bt-zoom]'))) { v.tay = true; v.zoom = Math.min(hep() ? 5 : 3, Math.max(1, v.zoom + Number(b.dataset.btZoom) * 0.35)); const i = el.querySelector('.bt-img img'); if (i) i.style.width = v.zoom * 100 + '%'; return; }
    if ((b = hit('[data-bt-o]'))) {
      const [k, i] = b.dataset.btO.split(':'), [bi, xi] = k.split('.').map(Number), bl = blocksOf(m, v.page)[bi], x = bl.items[xi], o = (x.options || bl.options)[Number(i)], w = work(m, v.page);
      if (x.a.length > 1 && !x.alt) {
        const cur = Array.isArray(w.ans[k]) ? w.ans[k].slice() : [];
        setAns(el, k, cur.includes(o) ? cur.filter(y => y !== o) : cur.concat(o).slice(-x.a.length));
      } else setAns(el, k, w.ans[k] === o ? '' : o);
      const now = [].concat(w.ans[k] || []);
      b.parentElement.querySelectorAll('[data-bt-o]').forEach(y => { const s = now.includes(y.textContent); y.classList.toggle('sel', s); y.setAttribute('aria-pressed', String(s)); });
      return;
    }
    if ((b = hit('[data-bt-mic]'))) return micClick(el, b);
    if ((b = hit('[data-bt-cham]'))) { micStop(); return grade(el, b.dataset.btCham); }
    if ((b = hit('[data-bt-again]'))) return gradeAgain(el, Number(b.dataset.btAgain));
    if ((b = hit('[data-bt-skip]'))) {
      const i = Number(b.dataset.btSkip), w = work(m, v.page);
      w.skip = w.skip.includes(i) ? w.skip.filter(x => x !== i) : w.skip.concat(i);
      v.msg = ''; v.warn = '';
      return settle(m, v.page, [i], true);
    }
    if ((b = hit('[data-bt-over]'))) {
      const [k, x] = b.dataset.btOver.split(':'), w = work(m, v.page);
      if (x === 'x') delete w.over[k]; else w.over[k] = Number(x);
      return settle(m, v.page, [Number(k.split('.')[0])], true);
    }
    if ((b = hit('[data-bt-why]'))) {
      const k = b.dataset.btWhy, id = v.page + '#' + k, row = b.closest('.bt-it'), old = row.querySelector('.bt-why');
      v.why = v.why || {};
      if (old) { delete v.why[id]; old.remove(); } else {
        const bs = blocksOf(m, v.page), w = work(m, v.page), y = whysOf(m, v.page, bs, w, C.btScore(bs, w).per)[k];
        if (!y) return;
        v.why[id] = 1;
        row.insertAdjacentHTML('beforeend', whyBox(y));
      }
      return b.setAttribute('aria-expanded', String(!old));
    }
    if (!(b = hit('[data-bt]'))) return;
    const a = b.dataset.bt;
    if (a === 'mo') { v.open = true; el.btSeen = true; return live(el); }
    if (a === 'thu') { return start(el); }
    if (a === 'xem') { v.xem = true; return drawForm(el); }
    if (a === 'full') return setFull(el, !v.full);
    if (a === 'doc') { delete ERR[C.btCacheKey(m.id, partOf(m, v.page))]; el.btSeen = true; return ask(el); }
    if (a === 'doc-lai') {
      const part = partOf(m, v.page);
      if (!confirm('Cho AI đọc lại trang ' + part.join('–') + '? Mất khoảng 1–3 phút, câu trả lời đã gõ ở các trang này sẽ bỏ.')) return;
      const key = C.btCacheKey(m.id, part);
      flush();   // đọc lại không được thì bản cũ và câu đã gõ vẫn còn
      read(m, part, false, true).then(() => { if (!ERR[key]) return; toast('Chưa đọc lại được: ' + ERR[key].message, 'bad'); delete ERR[key]; paint(m.id); });
      return drawForm(el);
    }
    if (a === 'lai') {
      const w = work(m, v.page);
      Object.assign(w, C.btClear(w, activeOf(m, v.page, blocksOf(m, v.page))));
      Object.assign(v, { warn: '', msg: '', why: {} });
      keep(m, v.page, true);
      paint(m.id);
      const f = el.querySelector('.bt-right [data-bt-i], .bt-right [data-bt-o]'); if (f) f.focus();
      return;
    }
    if (a === 'lai-het') {
      // Chỉ xóa phần của bài học đang mở; phần khác của unit và trang làm thêm giữ nguyên
      let ie = K.state();
      const run = runOf(m);
      Object.keys(run).map(Number).filter(p => isMain(m, p)).forEach(p => {
        const bs = blocksOf(m, p), r = run[p].k && bs && bs.length ? C.btClear(run[p].v === (itemOf(m, partOf(m, p)) || {}).t ? run[p] : Object.assign({}, run[p], { ans: {}, g: [], skip: [], over: {}, open: {} }), activeOf(m, p, bs), m.need) : null;
        ie = C.btSave(ie, m.id, p, r && (r.g.length || r.skip.length || Object.keys(r.ans).length || Object.values(r.k).some(x => x.done)) ? r : null);
        delete WORK[m.id + '#' + p];
      });
      K.put(ie, true);
      v.xem = false; v.why = {};
      return goto(el, firstPage(m));
    }
  }

  class BtBai extends HTMLElement {
    connectedCallback() {
      if (this.btOn) return;
      const m = META.get(this.getAttribute('k'));
      if (!m) return;
      this.btOn = true;
      this.btM = m;
      const v = VIEW[m.id] = VIEW[m.id] || { open: false, page: 0, img: 0, zoom: C.btZoom(0, 1, hep()), warn: '', msg: '' };
      if (this.hasAttribute('auto')) v.open = true;
      this.onclick = e => onClick(this, e);
      this.oninput = e => { const f = e.target.closest('[data-bt-i]'); if (f) setAns(this, f.dataset.btI, f.value); };
      this.onchange = e => { const s = e.target.closest('[data-bt-track]'), a = s && s.parentElement.querySelector('audio'); if (a && s.value) { e.stopPropagation(); a.src = K.fileUrl(s.value); a.play().catch(() => {}); v.track = s.value; if (this.querySelector('.bt-why')) drawForm(this); } };
      this.onkeydown = e => {
        if (e.key === 'Escape' && v.full) { e.preventDefault(); return setFull(this, false); }
        const f = e.target.closest('input[data-bt-i]');
        if (!f || e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        // Ô kế tiếp: ô gõ, nhóm nút chọn (vào nút đầu) hoặc nút chấm
        const all = Array.from(this.querySelectorAll('[data-bt-i]:not([readonly]):not([disabled]), .bt-opts > .bt-o:first-child:not([disabled]), [data-bt-cham="het"]')), nx = all[all.indexOf(f) + 1];
        if (nx) nx.focus();
      };
      if (!v.open) {
        const s = C.btRunSum(K.state(), m.id, m.need);
        this.innerHTML = s.pages ? `<div class="bt-da"><span>${I('circle-check-big')}Đã làm ${viDate(s.day)}, đúng ${num(s.ok)}/${s.n} câu</span><button type="button" class="btn sm" data-bt="mo">Xem lại</button></div>`
          : `<button type="button" class="btn sm" data-bt="mo">${I('pen-line')}Làm bài tại đây</button>`;
        return;
      }
      live(this);
    }
    disconnectedCallback() {
      this.btOn = false;
      clearInterval(this.btTick); clearTimeout(this.btWait);
      if (this.btIo) this.btIo.disconnect();
      this.btBegun = false;
      if (mic) micStop();
      if (this.btM && VIEW[this.btM.id].full && !this.isConnected) { VIEW[this.btM.id].full = false; document.documentElement.classList.remove('bt-khoa'); }
      flush();
    }
  }
  // Dựng khung rồi chờ người học cuộn tới
  function live(el) {
    const m = el.btM, v = VIEW[m.id];
    frame(el);
    el.btTick = setInterval(() => { const d = el.querySelector('[data-bt-dem]'); if (!d) return; const r = RUN[C.btCacheKey(m.id, partOf(m, v.page))]; if (r) d.textContent = waitText(r.t); }, 1000);
    // Khối nằm cuối trang hoặc trong mục gập: chỉ mở khi cuộn tới, chỉ gọi AI khi khối chiếm từ 40% màn hình và đã dừng lại 2 giây
    el.btIo = new IntersectionObserver(xs => {
      const x = xs[xs.length - 1], big = x.isIntersecting && (x.intersectionRatio > 0.95 || x.intersectionRect.height >= window.innerHeight * 0.4);
      if (!x.isIntersecting) { clearTimeout(el.btWait); el.btWait = 0; return; }
      if (!el.btBegun) { el.btBegun = true; start(el); }
      if (!big) { clearTimeout(el.btWait); el.btWait = 0; return; }
      if (!el.btSeen && !el.btWait) el.btWait = setTimeout(() => { el.btSeen = true; ask(el); }, 2000);
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
    el.btIo.observe(el);
  }
  if (!customElements.get('bt-bai')) customElements.define('bt-bai', BtBai);

  // Khối bài tập của một unit sách hoặc một đề mẫu. auto: hiện đề ngay; không thì hiện nút "Làm bài tại đây"
  function html(meta, auto) {
    const old = META.get(meta.id);
    if (!old || old.pdf !== meta.pdf) META.set(meta.id, Object.assign({ audios: [], keys: [], links: [] }, meta));
    else {
      if (meta.audios && meta.audios.length) old.audios = meta.audios;
      if (meta.page) old.page = meta.page;
      // Cùng unit nhưng mở từ bài học khác: phần phải làm khác nên chọn lại trang mở đầu
      if (String(old.need || '') !== String(meta.need || '')) { const v = VIEW[meta.id]; if (v) Object.assign(v, { page: 0, img: 0, warn: '', msg: '', phuOn: false, them: {}, xem: false }); }
      old.need = meta.need; old.phan = meta.phan; old.sid = meta.sid;
    }
    return `<bt-bai k="${esc(meta.id)}"${auto ? ' auto' : ''}></bt-bai>`;
  }
  return { html };
};

// ---------- Câu "liệt kê 3 thứ", "nêu 2 lý do": AI tách thành 2, 3 ô có cùng câu hỏi, mỗi ô một đáp án ----------
// Người học không thể biết ô nào ứng với đáp án nào, nên ô nào cũng nhận đáp án của cả nhóm (nhãn any của C.btScore: một thứ ghi hai lần chỉ tính một).
// Chỉ gộp khi câu hỏi nêu đúng số ô, để câu có nhiều chỗ trống hay câu ghi tên từng phần của hình vẫn chấm theo vị trí. own: đáp án riêng của ô, cho phần giải thích.
window.TramBaiTap.listAny = (C, blocks) => {
  const SO = { 2: /\b(?:2|two)\b/i, 3: /\b(?:3|three)\b/i, 4: /\b(?:4|four)\b/i, 5: /\b(?:5|five)\b/i };
  const VI_TRI = /_{2,}|(?:\.{3}|…)\s*[^\s.…]|\b(?:label|map|plan|diagram|picture|photo|order|sequence|hear)\b/i;
  const same = x => C.ieltsNorm(x.q);
  return (blocks || []).map(b => {
    const items = b.items.slice();
    let doi = false;
    for (let j = 0, e; j < items.length; j = e) {
      for (e = j + 1; e < items.length && same(items[e]) === same(items[j]);) e++;
      const nhom = items.slice(j, e), so = SO[nhom.length];
      if (!so || !so.test(items[j].q) || VI_TRI.test(items[j].q) || nhom.some(x => C.btKindOf(b, x) !== 'text' || x.any || x.a.length !== 1)) continue;
      const a = [nhom.map(x => x.a[0]).join(' / ')];
      nhom.forEach((x, i) => { items[j + i] = Object.assign({}, x, { a, own: x.a[0], any: 'ds' + j }); });
      doi = true;
    }
    return doi ? Object.assign({}, b, { items }) : b;
  });
};

// ---------- Câu đã chấm → thông tin cho khối giải thích <cau-sai>. Hàm thuần, test ở tests/bai-tap.test.js ----------
// m: bài (id, name, pdf, from, to, keys, loi, audios, cd, mau); w: bài làm của trang (w.v là lần AI đọc trang); per: kết quả từng câu (C.btScore);
// track: file nghe người học tự chọn. Trả { 'bài.câu': { ok, spec } }. Câu sai của cả trang hỏi AI chung một lượt; câu đúng hỏi theo từng bài, chỉ khi mở.
window.TramBaiTap.why = (C, m, page, blocks, w, per, track) => {
  const LOT = 12;    // nhiều hơn thì một lượt AI dễ quá giờ
  const BACK = 5;    // quy tắc ngữ pháp hay đoạn văn của bài thường nằm ở các trang trước trong unit
  const LOI = 3;     // lời thoại của một unit dài nhất 4 trang
  const cut = s => String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 160).trim();   // server cũng cắt 160 chữ
  const audios = m.audios || [], out = {}, wrong = [];
  const traLoi = k => [].concat(w.ans[k] === undefined ? [] : w.ans[k]).join(', ');
  // Đáp án đem ra giải thích. Nhóm ô ghi theo thứ tự nào cũng được: ô đúng thì lấy đáp án khớp với chữ đã ghi, ô sai thì lấy đáp án còn thiếu,
  // ưu tiên đáp án gần giống chữ đã ghi (heron với herons) để lời giải nói đúng lỗi.
  const keyOf = (b, i, x, k) => {
    if (!x.any) return x.a.join(x.alt ? ' or ' : ', ');
    const nhom = b.items.map((y, j) => ({ y, k: i + '.' + j })).filter(o => o.y.any === x.any), dau = s => C.ieltsNorm(s).slice(0, 4);
    const con = x.own ? nhom.map(o => o.y.own) : x.a[0].split(/\s\/\s/), cua = {};
    const lay = (o, f) => { const n = con.findIndex(f); if (n >= 0) cua[o.k] = con.splice(n, 1)[0]; };
    nhom.filter(o => per[o.k] === true).forEach(o => lay(o, a => C.btTextOk(traLoi(o.k), a)));
    const sai = nhom.filter(o => per[o.k] !== true);
    if (con.length === sai.length) {
      sai.forEach(o => { const d = dau(traLoi(o.k)); if (d) lay(o, a => dau(a) === d); });
      sai.forEach(o => { if (!cua[o.k]) lay(o, () => true); });
    }
    return cua[k] || (per[k] === true ? '' : con.join(' / ')) || x.a[0];
  };
  const base = { cacheKey: 'why#' + m.id + '#' + page + '#' + Number(w.v || 0).toString(36), skill: 'bai-tap', name: m.name, pdf: m.pdf, page: Math.max(m.from, page - BACK), pageTo: Math.min(m.to, page + 1), noFull: true };
  // Trang lời thoại chỉ gửi kèm khi có câu của bài nghe
  const send = (list, ok) => {
    for (let i = 0; i < list.length; i += LOT) {
      const lot = list.slice(i, i + LOT), asks = lot.map(x => x.ask), nghe = lot.some(x => x.nghe);
      const src = (m.keys || []).concat(nghe && m.loi ? [{ pdf: m.pdf, from: m.loi, to: m.loi + LOI }] : []).slice(0, 3);
      lot.forEach(x => { out[x.k] = { ok, spec: Object.assign({}, base, { id: x.ask.id, src, asks, audio: x.file ? { path: x.file, from: 0, to: 0 } : null }, x.nghe ? { title: 'Người nói nói gì, vì sao' } : {}) }; });
    }
  };
  blocks.forEach((b, i) => {
    if (!w.g.includes(i) || w.skip.includes(i)) return;
    const nghe = !!b.track || !!(m.mau && audios.length), right = [];
    // Đề mẫu có một file nghe. Sách in số track: không biết đĩa nào thì dùng file người học đã chọn, miễn đúng số track
    const file = !nghe ? '' : !b.track ? (audios.length === 1 ? audios[0] : track || '') : C.btTrack(b.track, audios, m.cd) || (track ? C.btTrack(b.track, [track]) : '');
    b.items.forEach((x, j) => {
      const k = i + '.' + j, r = per[k], ok = r === true;
      // Câu tự viết đã có lời nhận xét của AI, riêng bài nghe thì vẫn cần lời thoại. Câu người học tự tính đúng thì thôi.
      if (!x.a.length || r === null || r === undefined || w.over[k] === 1 || (C.btKindOf(b, x) === 'open' && !nghe)) return;
      const user = ok ? '' : cut(traLoi(k));
      // Mã có cả chữ đã ghi: lần sau sai kiểu khác thì giải thích lại, sai y như cũ thì lấy bản đã lưu
      const ask = { id: k + (user ? '.' + C.hashStr(user.toLowerCase()).toString(36) : ''), no: cut(b.no + (b.track ? ', audio track ' + b.track : '')).slice(0, 40), n: x.n, q: x.q, key: cut(keyOf(b, i, x, k)), user };
      (ok ? right : wrong).push({ k, ask, nghe, file });
    });
    send(right, true);
  });
  send(wrong, false);
  return out;
};
