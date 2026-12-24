/* Luyện 4 kỹ năng (20/12/2026): trang kỹ năng 5 tab, kho đề, đề tự soạn (làm, chấm, chữa theo bước), vá lỗi,
   viết có hướng dẫn, nói từng câu, trang Ôn tập và các thẻ ở Hôm nay, Tiến bộ.
   Logic thuần nằm ở js/core.js (ieltsOwn*, ieltsFix*, ieltsBank*, ieltsSkillNext, ieltsTodayFix).
   app.js gọi TramLuyen(K) một lần, K là các hàm dùng chung của app.js. */
window.TramLuyen = function (K) {
  'use strict';
  const { C, $, view, esc, I, api, runAI, today, toast, page, head, onCleanup, every, routeQuery, viDate, fmtTime, lvHtml } = K;
  const st = () => K.state();
  const put = (ie, now) => K.put(ie, now);
  const nl2br = s => esc(s).replace(/\n/g, '<br>');
  const SK = { listening: ['headphones', '--sk-l'], reading: ['book-open', '--sk-r'], writing: ['pen-line', '--sk-w'], speaking: ['mic', '--sk-s'] };
  const ten = sk => C.IELTS_SKILL_TEN[sk];
  const slug = sk => C.IELTS_SKILL_SLUG[sk];
  const skHref = (sk, tab, extra) => '#/ielts/ky-nang/' + slug(sk) + (tab ? '?tab=' + tab + (extra || '') : '');
  const bt = b => (b === null || b === undefined || b === '' || !Number.isFinite(Number(b)) ? '—' : C.ieltsBandText(Number(b)));
  // Tách câu tiếng Anh: dấu chấm, hỏi, than rồi khoảng trắng và chữ hoa (giữ nguyên 6.45, £115)
  const sentences = t => String(t || '').split(/(?<=[.!?]["'”’)]?)\s+(?=[A-Z"'“‘(])/).map(s => s.trim()).filter(Boolean);

  // ---------- Dữ liệu tĩnh ----------
  const jsonCache = {};
  const load = path => jsonCache[path] || (jsonCache[path] = fetch(path, { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error('Không mở được ' + path); return r.json(); })
    .catch(e => { delete jsonCache[path]; throw e; }));
  const index = () => load('data/ielts/tu-soan/muc-luc.json');
  const wsData = () => load('data/ielts/tu-soan/viet-noi.json');
  const courses = () => load('data/ielts/khoa-hoc.json').then(d => d.courses);
  const banks = () => load('data/ielts/bai-va.json').then(d => d.banks);
  async function testOf(id) {
    const x = (await index()).tests.find(t => t.id === id);
    if (!x) return null;
    const [t, f] = await Promise.all([load('data/ielts/tu-soan/' + x.file), K.figs()]);
    FIGS = f || {};
    return t;
  }
  let FIGS = {};   // data/ielts/hinh-sach.json: hình của đề nằm ở trang nào trong PDF sách
  let typesCache = null;
  const typesOf = () => (typesCache ? Promise.resolve(typesCache) : api('/ielts/book-read?kind=types').then(r => (typesCache = r.cache || {})).catch(() => ({})));
  const isLR = sk => sk === 'listening' || sk === 'reading';
  // Đề Viết/Nói trong sách AI đã đọc (dạng đề, chủ đề) để ghi cạnh tên đề trong Kho đề
  const wsRead = () => api('/ielts/book-read?kind=ws').then(r => r.cache || {}).catch(() => ({}));
  async function ctxOf(skill, tab) {
    const full = !isLR(skill) && tab === 'kho';
    // Quét sách trước (cache 1 phút) để số đề khớp với file đang có trên máy; quét lỗi hoặc quá 1,2 giây thì dùng danh sách đã nhớ
    const scan = tab === 'kho' && K.scan ? K.scan().catch(() => null) : null;
    let late = false;
    const quick = scan && Promise.race([scan, new Promise(f => setTimeout(() => { late = true; f(null); }, 1200))]);
    const [ix, ws, cs, tc, books, read, figs] = await Promise.all([index(), wsData(), courses(), isLR(skill) ? typesOf() : {}, quick, full ? wsRead() : {}, skill === 'writing' ? K.figs() : {}]);
    return { today: today(), index: ix, ws, course: cs[skill] || [], typesCache: tc, settings: K.settings ? K.settings() : {}, books: books && books.length ? books : undefined, read, figs, late: late && !books ? scan : null };
  }
  // Chạy phần bất đồng bộ; người học đã sang trang khác thì bỏ
  async function guard(f) {
    const h = location.hash;
    let dead = false;
    onCleanup(() => { dead = true; });
    const gone = () => dead || location.hash !== h;
    try { return await f(gone); } catch (e) { if (!gone()) K.showError(e, () => K.route()); }
  }
  const notFound = (msg, href, lbl) => { view.innerHTML = page(`${head('Không tìm thấy', esc(msg))}<a class="btn primary" href="${href}">${esc(lbl)}</a>`); };

  // ======================= TRANG KỸ NĂNG =======================
  const tabsOf = sk => [['khoa', 'Khóa học'], ['dang', sk === 'writing' ? 'Luyện dạng đề' : sk === 'speaking' ? 'Luyện từng Part' : 'Luyện dạng câu'], ['nen', 'Luyện nền'], ['kho', 'Kho đề'], ['chua', 'Chữa và ôn']];
  const STATE_BADGE = { dat: ['ok', 'Đạt'], yeu: ['bad', 'Cần luyện lại'], 'dang-hoc': ['warn', 'Đang học'], moi: ['soft', 'Chưa bắt đầu'] };
  const lastBand = sk => {
    const ie = st();
    if (!isLR(sk)) return C.ieltsWSStats(ie, sk).band;
    return C.ieltsBandNow(ie, sk).band;
  };
  const pctBar = (ok, n, cls) => `<span class="ly-bar ${cls || ''}" role="img" aria-label="đúng ${ok} trên ${n}"><i style="width:${n ? Math.round(100 * ok / n) : 0}%"></i></span>`;
  const rateCls = (ok, n) => (n ? (ok / n >= C.IELTS_MODULE_PASS.rate ? 'ok' : ok / n < 0.7 ? 'bad' : 'warn') : '');

  function viewSkill(sl) {
    const skill = C.IELTS_SLUG_SKILL[sl];
    if (!skill) { location.replace('#/ielts/ky-nang/nghe'); return; }
    const tabs = tabsOf(skill);
    const want = routeQuery().get('tab');
    const tab = tabs.some(t => t[0] === want) ? want : 'khoa';
    return guard(async gone => {
      const ctx = await ctxOf(skill, tab);
      const lessons = isLR(skill) ? await K.strategies() : await K.lessons();
      if (gone()) return;
      const ie = st();
      // Quét xong muộn mà có sách mới thì vẽ lại, không thì để nguyên cho khỏi giật trang
      const libN = Object.keys(ie.library || {}).length;
      if (ctx.late) ctx.late.then(b => { if (b && !gone() && Object.keys(st().library || {}).length !== libN) viewSkill(sl); });
      const band = lastBand(skill), low = isLR(skill) && C.ieltsBandNow(ie, skill).low, target = C.IELTS_TARGET[skill];
      const wk = C.ieltsWeekLine(ie, K.settings ? K.settings() : {}, skill, today());
      const next = C.ieltsSkillNext(ie, skill, ctx);
      const kho = C.ieltsBankSummary(ie, skill, ctx);
      const body = isLR(skill) ? lrTab(skill, tab, ctx, lessons) : wsTab(skill, tab, ctx, lessons);
      view.innerHTML = page(`
        <div class="ly-head" style="--c:var(${SK[skill][1]})">
          <div class="ly-head-t"><h1>${I(SK[skill][0])}${ten(skill)}</h1>
            <div class="ly-facts">${kho.total ? `<a href="${skHref(skill, 'kho')}" title="Mở Kho đề">Kho có <b>${num(kho.total)}</b> ${esc(UNIT_VI[skill])}, đã làm <b>${num(kho.done)}</b></a>` : ''}<span title="${band === null && !low ? 'Chưa có bài nào ra band' : isLR(skill) ? 'Lần thi cả đề gần nhất đã xong; bài lẻ và bài bỏ ngang không tính' : 'Band của bài gần nhất'}">${low ? 'Band gần nhất <b>dưới 5.0</b>' : band === null ? 'Chưa đo band' : `Band gần nhất <b>${bt(band)}</b>`}, đích <b>${bt(target)}</b></span>
            <span title="Đếm theo các việc kế hoạch ngày giao cho kỹ năng này">Tuần này ${wk.map(x => `<b>${x.done}${x.target ? '/' + x.target : ''}</b> ${esc(x.label)}${x.per ? ` <small class="muted">(kế hoạch ${esc(x.per)})</small>` : ''}`).join(' · ')}</span>${K.timeHtml ? K.timeHtml(skill) : ''}</div></div>
          <div class="ly-next"><div><b>${esc(next.label)}</b><span>${esc(next.why)}</span></div><a class="btn primary" href="${esc(next.href)}">${I('play')}Làm ngay</a></div>
        </div>
        <nav class="ly-tabs" aria-label="Các phần của trang ${ten(skill)}">${tabs.map(t => `<a href="${skHref(skill, t[0])}" class="${t[0] === tab ? 'on' : ''}" ${t[0] === tab ? 'aria-current="page"' : ''}>${t[1]}</a>`).join('')}</nav>
        <div id="lyBody">${body.html}</div>`, 'ly-page');
      // Màn hẹp: hàng tab cuộn ngang, kéo tab đang mở vào chỗ thấy được
      const on = $('.ly-tabs a.on'), nav = on && on.parentElement;
      if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
      if (body.after) body.after(gone);
    });
  }

  // ---------- Nghe, Đọc ----------
  const lessonLink = (id, list) => { const l = list.find(x => x.id === id); return l ? `<a href="#/ielts/chien-thuat/${encodeURIComponent(id)}">${esc(l.title)}</a>` : ''; };
  function lrTab(skill, tab, ctx, strategies) {
    const ie = st();
    const rows = C.ieltsTypeRows(ie, skill);
    const bank = C.ieltsBankRows(ie, skill, ctx.index, ctx.typesCache);
    if (tab === 'dang') return lrTypesTab(skill, rows, bank);
    if (tab === 'nen') return { html: baseTab(skill) };
    if (tab === 'kho') return lrBankTab(skill, bank, C.ieltsBankSummary(ie, skill, ctx));
    if (tab === 'chua') return { html: fixTab(skill) };
    const html = ctx.course.map((m, i) => {
      const s = C.ieltsModuleState(m, rows, ie.readStrategies);
      const b = STATE_BADGE[s.state];
      const missing = m.types.filter(t => !rows.some(r => r.id === t && r.pass));
      const p = m.types.length ? C.ieltsBankPick(bank, missing.length ? missing : m.types) : null;
      const read = m.lessons.every(l => ie.readStrategies[l]);
      const badge = m.types.length ? b : read ? ['ok', 'Đã học'] : ['soft', 'Chưa học'];
      return `<article class="ly-mod"><span class="ly-mod-n">${i + 1}</span><div class="ly-mod-b">
        <div class="ly-mod-h"><h2>${esc(m.title)}</h2><span class="badge ${badge[0]}">${badge[1]}</span></div>
        <p>${esc(m.goal)}</p>
        <div class="ly-mod-l">${I('book-open')}<span>${m.lessons.map(l => lessonLink(l, strategies)).filter(Boolean).join(' · ')}</span></div>
        ${m.types.length ? `<div class="ly-mod-s">${s.n ? `${pctBar(s.ok, s.n, rateCls(s.ok, s.n))}<span>đúng ${s.ok}/${s.n} câu</span>` : '<span class="muted">Chưa làm câu nào dạng này</span>'}</div>` : ''}
      </div><div class="ly-mod-a">${p ? `<a class="btn" href="${esc(p.href)}" title="${esc(p.name + ' · ' + p.label)}">${I('play')}Luyện</a>` : m.types.length ? `<a class="btn ghost" href="${skHref(skill, 'dang')}">Xem dạng</a>` : `<a class="btn" href="#/ielts/chien-thuat/${encodeURIComponent(m.lessons[0])}">${I('book-open')}Đọc bài</a>`}</div></article>`;
    }).join('');
    return { html: `<p class="ly-note">Học theo thứ tự hoặc mở thẳng phần bạn cần. Một dạng câu đạt khi đúng từ ${Math.round(C.IELTS_MODULE_PASS.rate * 100)}% trên ít nhất ${C.IELTS_MODULE_PASS.n} câu, mức band ${bt(C.IELTS_TARGET[skill])} theo mốc của ielts.org.</p>${K.trainHtml ? K.trainHtml(skill, 3) : ''}<div class="ly-mods">${html}</div>` };
  }
  function lrTypesTab(skill, rows, bank) {
    const cur = routeQuery().get('dang') || '';
    const html = C.IELTS_TYPES[skill].map(t => {
      const r = rows.find(x => x.id === t.id) || null;
      const left = bank.filter(x => !x.done && x.types.includes(t.id));
      const pick = left[0] || null;
      const sub = r && r.times > 1 ? `Lượt đầu đúng ${Math.round(r.first * 100)}%, lượt gần nhất ${Math.round(r.last * 100)}%` : r && r.times === 1 ? 'Mới làm một lượt' : 'Chưa làm';
      return `<div class="ly-type${cur === t.id ? ' is-cur' : ''}" id="dang-${t.id}">
        <div class="ly-type-n"><b>${esc(t.label)}</b><span class="small muted">${sub}</span></div>
        <div class="ly-type-r">${r && r.n ? `${pctBar(r.ok, r.n, rateCls(r.ok, r.n))}<b>${r.ok}/${r.n}</b>` : ''}</div>
        <div class="ly-type-a"><a class="btn sm ghost" href="#/ielts/chien-thuat/${encodeURIComponent(K.strategyId(skill, t.id))}">${I('book-open')}Bài giảng</a>
          ${pick ? `<a class="btn sm" href="${esc(pick.href)}" title="${esc(pick.name + ' · ' + pick.label)}">${I('play')}Luyện <small>còn ${left.length}</small></a>` : '<span class="small muted">hết bài mới</span>'}</div></div>`;
    }).join('');
    const books = bank.filter(x => x.src === 'sach');
    return { html: `<p class="ly-note">Tỉ lệ đúng tính trên mọi bài bạn đã làm, gồm đề sách và đề tự soạn. Bấm Luyện là mở phần chưa làm có dạng đó.${books.length ? ` Web đã biết dạng câu của ${books.filter(x => x.types.length).length}/${books.length} phần trong sách. Mở một bài giảng là AI đọc thêm.` : ''}</p><div class="card ly-types">${html}</div>`,
      after: () => { const el = cur && document.getElementById('dang-' + cur); if (el) el.scrollIntoView({ block: 'center' }); } };
  }
  const BASE = {
    listening: [['#/ielts/nghe-chep', 'keyboard', 'Nghe chép và nhại theo', 'Nghe từng câu, gõ lại, web chỉ ra chữ nghe sót. Sau đó nói nhại theo người nói.', x => C.ieltsNgheReviewList(x, today()).length],
      ['#/ielts/va-loi/number', 'list-checks', 'Số, giờ, ngày, đánh vần', 'Bài ngắn 5 câu: phân biệt -teen với -ty, ghi số điện thoại, tên đánh vần.'],
      ['#/ielts/phat-am', 'volume-2', 'Cặp âm dễ nhầm', 'Nghe và chọn từ. Phân biệt được âm thì nghe cũng chắc hơn.', x => C.ieltsPronReviewList(x, null, today()).length],
      ['#/ielts/tu-vung', 'layers', 'Từ vựng 20 chủ đề', 'Từ theo chủ đề IELTS, có cấp CEFR và ví dụ.']],
    reading: [['#/ielts/doc', 'search', 'Đọc lướt và tìm câu nói lại', 'Đọc lướt có bấm giờ, chọn ý chính, rồi tìm câu trong bài nói cùng ý với câu hỏi.', x => C.ieltsRReviewList(x, today()).length],
      ['#/ielts/va-loi/para', 'shuffle', 'Nhận ra cách nói khác', 'Bài ngắn 5 câu: câu nào cùng ý với câu cho trước.'],
      ['#/ielts/va-loi/ng', 'scale', 'TRUE, FALSE hay NOT GIVEN', 'Bài ngắn 5 câu, mỗi câu một đoạn vài dòng.'],
      ['#/ielts/tu-vung', 'layers', 'Từ vựng 20 chủ đề', 'Từ theo chủ đề IELTS, có cấp CEFR và ví dụ.']],
    writing: [['#/ielts/viet-cau', 'text-cursor', 'Viết câu với cụm mới', '3 câu mỗi ngày. Bạn tự sửa trước rồi mới xem đáp án.', x => C.ieltsSentReviewList(x, today()).length],
      ['#/ielts/paraphrase', 'shuffle', 'Paraphrase', 'Đổi cách nói một câu theo từng kỹ thuật, AI chấm và chỉ chỗ đổi sai nghĩa.'],
      ['#/ielts/so-loi', 'list-checks', 'Sổ lỗi', 'Các nhóm lỗi trong bài viết, bài nói của bạn, mỗi nhóm có bài học ngắn.'],
      ['#/ngu-phap', 'book-open', 'Ngữ pháp', 'Chủ điểm ngữ pháp kèm bài tập và trang sách liên quan.']],
    speaking: [['#/ielts/phat-am', 'volume-2', 'Phát âm theo lỗi người Việt', 'Âm cuối, đuôi -s và -ed, trọng âm từ, cặp âm dễ nhầm.', x => C.ieltsPronReviewList(x, null, today()).length],
      ['#/ielts/speaking/hang-ngay', 'mic', 'Nói hằng ngày', 'Part 1 và Part 2 liền nhau, khoảng 15 phút.'],
      ['#/ielts/nghe-chep', 'headphones', 'Nhại theo', 'Nghe một câu rồi nói lại theo đúng nhịp và trọng âm.'],
      ['#/ielts/tu-vung', 'layers', 'Từ vựng 20 chủ đề', 'Cụm từ theo chủ đề để có cái mà nói.']],
  };
  function baseTab(skill) {
    return `<p class="ly-note">Bài ngắn 5 tới 15 phút để chắc phần nền. Làm xen giữa các bài lớn.</p><div class="grid cols-2">${BASE[skill].map(([href, ic, t, d, due]) => {
      const n = due ? due(st()) : 0;
      return `<a class="card card-pad ly-tool" href="${href}"><b>${I(ic)}${esc(t)}${n ? `<span class="badge warn">${n} câu cần ôn</span>` : ''}</b><span>${esc(d)}</span></a>`;
    }).join('')}</div>`;
  }

  // ---------- Kho đề: số đếm chung cho bốn kỹ năng ----------
  const num = n => Number(n || 0).toLocaleString('vi-VN');
  const UNIT_VI = { listening: 'Part nghe', reading: 'Passage', writing: 'bài viết', speaking: 'bộ câu hỏi nói' };
  // Đầu tab Kho đề: có bao nhiêu, đã làm bao nhiêu, chia theo nguồn; đề để dành thi thử và đề cũ ghi riêng vì không chia vào lịch
  function bankHead(skill, k) {
    if (!k.total && !k.mock.total && !k.old.total) return `<div class="banner">${I('file-text')}<span>Chưa thấy sách nào trên máy. Thêm file sách rồi quét lại.</span><a class="btn sm" href="#/ielts/thu-vien">Mở Thư viện</a></div>`;
    const L = isLR(skill), T = L ? 'đề' : 'Test';
    const mock = k.mock.total ? `${num(k.mock.total)} ${T} Cambridge ${C.IELTS_FM_MIN_BOOK} trở lên để dành cho <a href="#/ielts/thi-thu">Thi thử</a>${k.mock.left < k.mock.total ? ', còn ' + num(k.mock.left) + ' ' + T + ' chưa dùng' : ''}.` : '';
    const old = k.old.total ? ` ${num(k.old.total)} ${UNIT_VI[skill]} của Cambridge 1–9 là đề cũ, chỉ để làm thêm${k.old.done ? ' (đã làm ' + num(k.old.done) + ')' : ''}: chọn ở ô Nguồn.` : '';
    // Hai loại làm thêm: đề cộng đồng nhiều hơn số ngày còn lại, và đề dự đoán (không phải đề đã thi)
    const ex = k.extra || {}, exL = [ex.cong ? num(ex.cong) + ' ' + UNIT_VI[skill] + ' cộng đồng, lịch tới mốc không chứa hết' : '', ex.duDoan ? num(ex.duDoan) + ' ' + UNIT_VI[skill] + ' dự đoán 2026, không phải đề đã thi' : ''].filter(Boolean);
    const more = exL.length ? ` Để làm thêm: ${exL.join('; ')}${ex.done ? ' (đã làm ' + num(ex.done) + ')' : ''}. Chọn ở ô Nguồn.` : '';
    return `<section class="ly-bank" aria-label="Số đề trong kho"><p class="ly-bank-t"><b>${num(k.total)}</b> ${esc(UNIT_VI[skill])} để luyện, đã làm <b>${num(k.done)}</b></p>${pctBar(k.done, k.total)}
      <ul>${k.rows.map(r => `<li><span>${esc(r.label.replace(/^[^:]+: /, '').replace(/^./, c => c.toUpperCase()))}</span><b>${num(r.done)}/${num(r.total)}</b></li>`).join('')}</ul>
      ${mock || old || more ? `<p class="ly-note">Không tính ở trên: ${mock}${more}${old}</p>` : ''}</section>`;
  }
  // Ô chọn nguồn, ghi luôn số đã làm của từng quyển
  function bookOptions(books, cur) {
    const o = b => `<option value="${esc(b.book)}" ${cur === b.book ? 'selected' : ''}>${esc(b.book)} (${b.done}/${b.total})</option>`;
    const g = (label, list) => (list.length ? `<optgroup label="${esc(label)}">${list.map(o).join('')}</optgroup>` : '');
    return `<option value="">Tất cả đề luyện</option>${g('Để luyện', books.filter(b => !b.noKey && !b.old && !b.cong && !b.duDoan))}${g('Đề cộng đồng', books.filter(b => b.cong && !b.noKey && !b.old && !b.duDoan))}${g('Dự đoán, không vào kế hoạch', books.filter(b => b.duDoan))}${g('Chưa có đáp án', books.filter(b => b.noKey && !b.old))}${g('Đề cũ, không vào kế hoạch', books.filter(b => b.old))}`;
  }

  // ---------- Kho đề Nghe, Đọc ----------
  const SHORT_TYPE = { form: 'Điền form', mcq: 'Trắc nghiệm', matching: 'Nối', map: 'Bản đồ', sentence: 'Hoàn thành câu', short: 'Trả lời ngắn', tfng: 'T/F/NG', ynng: 'Y/N/NG', headings: 'Headings', 'match-info': 'Nối thông tin', 'match-features': 'Nối nhóm', endings: 'Nối đuôi câu', summary: 'Điền tóm tắt', diagram: 'Điền sơ đồ' };
  const shortType = t => SHORT_TYPE[t] || t;
  const FILTER = {};   // skill → bộ lọc đang chọn (giữ khi đổi tab)
  function lrBankTab(skill, bank, kho) {
    const f = FILTER[skill] || (FILTER[skill] = { book: '', part: '', type: '', cefr: '', all: false, max: 30 });
    const books = C.ieltsBankBooks(bank);
    const cefrs = Array.from(new Set(bank.map(r => r.level && r.level.cefr).filter(Boolean))).sort();
    if (f.cefr && !cefrs.includes(f.cefr)) f.cefr = '';
    const secs = C.IELTS_SKILLS[skill].sections;
    const ie = st();
    const own = bank.filter(r => r.src === 'tu-soan');
    const tests = Array.from(new Set(own.map(r => r.test)));
    const draw = () => {
      const list = C.ieltsBankFilter(bank, f);
      const rows = list.slice(0, f.max).map(r => `<div class="ly-row"><div class="ly-row-t"><b>${esc(r.name)} · ${esc(r.label)}</b><span>${r.title ? esc(r.title) + ' · ' : ''}${r.types.length ? r.types.map(t => esc(shortType(t))).join(', ') : 'chưa đọc dạng câu'}</span></div>
        ${r.level ? K.lvHtml(r.level) : ''}${r.old ? '<span class="badge soft">đề cũ</span>' : ''}${r.noKey ? `<span class="badge ${r.done ? 'soft' : 'warn'}">${r.done ? 'đã làm, chưa chấm' : 'chưa có đáp án'}</span>` : ''}${r.self ? '<span class="badge soft" title="Sách không kèm đáp án, web chấm theo đáp án tự giải">đáp án tự giải</span>' : ''}${r.cong ? '<span class="badge soft" title="Đề do cộng đồng gom lại, đáp án có thể sai vài câu. Điểm của đề này không tính vào band gần nhất.">đề cộng đồng</span>' : ''}
        ${r.score ? `<a class="badge ${rateCls(r.score.raw, r.score.total) || 'soft'}" href="${esc(r.resultHref)}">${r.score.raw}/${r.score.total}</a>` : ''}
        <a class="btn sm ${r.done ? 'ghost' : ''}" href="${esc(r.href)}">${I(r.done ? 'rotate-ccw' : 'play')}${r.done ? 'Làm lại' : 'Làm'}</a></div>`).join('');
      $('#lyRows').innerHTML = `<div class="small muted ly-count">${list.length} phần${f.all ? '' : ' chưa làm'}</div><div class="card">${rows || '<div class="empty small">Không có phần nào khớp bộ lọc.</div>'}</div>${list.length > f.max ? `<button type="button" class="btn ghost" data-more>Xem thêm ${Math.min(30, list.length - f.max)} phần</button>` : ''}`;
    };
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
    const html = `${bankHead(skill, kho)}
      ${tests.length ? `<div class="grid cols-2">${tests.map(id => {
        const rs = own.filter(r => r.test === id);
        const full = ie.ownRuns.filter(r => r.set === id && r.part === null).sort((a, b) => b.t - a.t)[0];
        return `<div class="card card-pad ly-tool"><b>${esc(rs[0].name)}</b><span>40 câu, ${C.IELTS_SKILLS[skill].minutes} phút. Đã làm ${rs.filter(r => r.done).length}/${rs.length} phần${full ? `, cả đề ${full.raw}/40` : ''}.</span><div class="row"><a class="btn sm" href="#/ielts/de/lam/${encodeURIComponent(id)}">${I('play')}Làm cả đề</a>${full ? `<a class="btn sm ghost" href="#/ielts/de/ket-qua/${encodeURIComponent(full.id)}">Xem kết quả</a>` : ''}</div></div>`;
      }).join('')}</div>
      <p class="ly-note">Đề tự soạn do Trạm học viết mới, mỗi câu có giải thích và dẫn chứng. Đề sách lấy từ file trên máy bạn.</p>` : ''}
      <div class="ly-filter">
        <label><span>Nguồn</span><select class="input" data-f="book">${bookOptions(books, f.book)}</select></label>
        <label><span>${skill === 'reading' ? 'Bài' : 'Part'}</span><select class="input" data-f="part">${opt('', 'Tất cả', f.part)}${secs.map((s, i) => opt(i, s[0], f.part)).join('')}</select></label>
        <label><span>Dạng câu</span><select class="input" data-f="type">${opt('', 'Tất cả', f.type)}${C.IELTS_TYPES[skill].map(t => opt(t.id, t.label, f.type)).join('')}</select></label>
        ${cefrs.length ? `<label><span>Độ khó</span><select class="input" data-f="cefr">${opt('', 'Tất cả', f.cefr)}${cefrs.map(c => opt(c, c, f.cefr)).join('')}</select></label>` : ''}
        <label class="ly-check"><input type="checkbox" data-f="all" ${f.all ? 'checked' : ''}> Hiện cả bài đã làm</label>
      </div>
      <div id="lyRows"></div>
      <p class="ly-note"><a href="#/ielts/lam/${skill}">Xem đề sách theo từng quyển</a> · <a href="#/ielts/thu-vien">Thêm hoặc sửa file sách</a></p>`;
    return { html, after: () => {
      draw();
      view.onchange = e => { const x = e.target.closest('[data-f]'); if (!x) return; f[x.dataset.f] = x.type === 'checkbox' ? x.checked : x.value; f.max = 30; draw(); };
      view.onclick = e => { if (e.target.closest('[data-more]')) { f.max += 30; draw(); } };
    } };
  }

  // ---------- Chữa và ôn (dùng cho cả 4 kỹ năng) ----------
  const FIX_ST = { 'tai-phat': ['bad', 'tái phát'], 'den-han': ['warn', 'đến hạn kiểm lại'], lap: ['bad', 'đang lặp'], 'dang-va': ['warn', 'đang vá'], 'cho-kiem': ['soft', 'chờ kiểm lại'], 'theo-doi': ['soft', 'theo dõi'], 'da-va': ['ok', 'đã vá'] };
  const sumBoxes = gs => gs.reduce((a, g) => a.map((x, i) => x + ((g.boxes && g.boxes[i]) || 0)), [0, 0, 0, 0, 0, 0]);
  function fixTab(skill) {
    const ie = st(), k = today();
    const pieces = C.ieltsFixPieces(ie).filter(p => p.skill === skill);
    const board = C.ieltsFixBoard(ie, k).filter(x => pieces.some(p => p.pats[x.id]));
    const fixHtml = board.length ? `<div class="card">${board.map(x => `<a class="ly-row" href="#/ielts/va-loi/${x.id}"><div class="ly-row-t"><b>${esc(x.label)}</b><span>${esc(x.tip)}</span></div><span class="badge ${FIX_ST[x.status][0]}">${FIX_ST[x.status][1]}</span><span class="chev">${I('chevron-right')}</span></a>`).join('')}</div>` : '<div class="card"><div class="empty small">Chưa thấy mẫu lỗi nào. Làm một bài là web bắt đầu tìm.</div></div>';
    const rv = reviewGroups(ie, k).filter(g => g.skill === skill);
    const items = rv.reduce((a, g) => a.concat(g.items), []);
    return `<div class="section-title">${I('wrench')}Lỗi của bạn</div>${fixHtml}
      ${K.reviewSection({ items, boxes: sumBoxes(rv), desc: isLR(skill) ? 'Câu sai quay lại theo lịch: làm đúng thì lâu sau mới hỏi lại, làm sai thì mai hỏi lại.' : 'Bài chưa tới đích quay lại để bạn làm lại đúng đề đó.', empty: 'Chưa có mục nào cần ôn.' })}
      <div class="section-title">${I('history')}Bài đã làm</div><div class="card">${histRows(skill, 12) || '<div class="empty small">Chưa làm bài nào.</div>'}</div>`;
  }
  function histRows(skill, max) {
    const ie = st();
    if (!isLR(skill)) return K.wsHistory(skill);
    const a = ie.attempts.filter(x => x.skill === skill).map(x => ({ t: x.t, href: '#/ielts/bai/' + encodeURIComponent(x.id), name: x.name + (x.section !== null && x.section !== undefined ? ' · ' + C.IELTS_SKILLS[skill].sections[x.section][0] : ''), day: x.day, raw: x.raw, total: x.total, band: C.ieltsAttemptBand(x), cong: !!x.cong }));
    const b = ie.ownRuns.filter(x => x.skill === skill).map(ownHistItem);
    return a.concat(b).sort((x, y) => y.t - x.t).slice(0, max).map(histRow).join('');
  }
  const ownHistItem = x => ({ t: x.t, href: '#/ielts/de/ket-qua/' + encodeURIComponent(x.id), name: C.ieltsRunName(x), day: x.day, raw: x.raw, total: x.total, band: null, own: true });
  const histRow = x => `<a class="ly-row" href="${esc(x.href)}"><div class="ly-row-t"><b>${esc(x.name)}</b><span>${viDate(x.day)}${x.own ? ' · đề tự soạn' : ''}</span></div><span class="badge soft">${x.total ? x.raw + '/' + x.total : 'chưa chấm'}${x.band !== null ? ' · band ' + bt(x.band) + (x.cong ? ' (tham khảo)' : '') : ''}</span><span class="chev">${I('chevron-right')}</span></a>`;
  const ownHistHtml = max => st().ownRuns.slice().sort((a, b) => b.t - a.t).slice(0, max || 15).map(ownHistItem).map(histRow).join('');

  // ---------- Viết, Nói ----------
  // Bài viết có hướng dẫn chưa làm. Task 1 đi theo một đề trong sách nên sách phải có trên máy và đề đó chưa viết.
  const ownPrompt = (ie, ctx, task, types) => C.ieltsGuideFresh(ie, ctx.ws.writing, ctx.books).find(p => p.task === task && (!types || !types.length || types.includes(p.type))) || null;
  const saidN = (ie, setId, part) => ie.sOne.filter(x => x.id.startsWith(setId + ':' + part + ':')).length;
  const sayTotal = part => (part === 2 ? 1 : 4);
  const nextSaySet = (ie, ws, part) => ws.speaking.find(s => saidN(ie, s.id, part) < sayTotal(part)) || ws.speaking[0];
  const wTypeL = (task, type) => { const t = C.ieltsWType(task, type); return t ? t.label : type; };
  function wsTab(skill, tab, ctx, lessons) {
    const ie = st();
    const W = skill === 'writing';
    if (tab === 'nen') return { html: baseTab(skill) };
    if (tab === 'chua') return { html: (W ? compareListHtml() : '') + fixTab(skill) };
    if (tab === 'dang') return { html: W ? wTypesTab(ie, ctx) : sPartsTab(ie, ctx) };
    if (tab === 'kho') return wsBankTab(skill, ie, ctx);
    const href = l => (W ? '#/ielts/writing/bai-hoc/' : '#/ielts/speaking/bai-hoc/') + encodeURIComponent(l);
    const html = ctx.course.map((m, i) => {
      const s = C.ieltsWSModuleState(m, ie, skill), b = STATE_BADGE[s.state];
      const p = W ? ownPrompt(ie, ctx, m.task, m.wtypes) : null;
      const act = W ? (p ? `<a class="btn" href="#/ielts/viet/huong-dan/${encodeURIComponent(p.id)}">${I('play')}Viết có hướng dẫn</a>` : `<a class="btn" href="#/ielts/writing/lam?task=${m.task}${m.wtypes.length ? '&type=' + m.wtypes[0] : ''}&nguon=sach">${I('play')}Viết đề sách</a>`)
        : `<a class="btn" href="#/ielts/noi/cau/${encodeURIComponent(nextSaySet(ie, ctx.ws, m.part).id)}?part=${m.part}">${I('mic')}Nói từng câu</a>`;
      return `<article class="ly-mod"><span class="ly-mod-n">${i + 1}</span><div class="ly-mod-b"><div class="ly-mod-h"><h2>${esc(m.title)}</h2><span class="badge ${b[0]}">${b[1]}</span></div>
        <p>${esc(m.goal)}</p><div class="ly-mod-l">${I('book-open')}<span>${m.lessons.map(l => { const x = lessons.find(y => y.id === l); return x ? `<a href="${href(l)}">${esc(x.title)}</a>` : ''; }).filter(Boolean).join(' · ')}</span></div>
        <div class="ly-mod-s"><span class="muted">${s.n ? 'Đã làm ' + s.n + ' bài' + (s.band !== null ? ', bài gần nhất band ' + bt(s.band) + ' (AI ước lượng)' : ', chưa chấm') : 'Chưa làm bài nào'}</span></div>
      </div><div class="ly-mod-a">${act}</div></article>`;
    }).join('');
    return { html: `<p class="ly-note">Học theo thứ tự hoặc mở thẳng phần bạn cần. Một phần đạt khi hai đề mới gần nhất đều từ band ${bt(C.IELTS_TARGET[skill])}; viết lại, nói lại và bài có hướng dẫn không tính. Band do AI ước lượng theo band descriptors của ielts.org, không phải điểm thi.</p>${K.trainHtml ? K.trainHtml(skill, 3) : ''}<div class="ly-mods">${html}</div>` };
  }
  function wTypesTab(ie, ctx) {
    const block = task => `<div class="section-title">Task ${task}: ${task === 1 ? '20 phút, ít nhất 150 chữ' : '40 phút, ít nhất 250 chữ, chiếm 2/3 điểm'}</div><div class="card ly-types">${C.IELTS_W_TASKS[task].types.map(t => {
      const s = C.ieltsWSModuleState({ task, wtypes: [t.id] }, ie, 'writing');
      const p = ownPrompt(ie, ctx, task, [t.id]);
      return `<div class="ly-type is-2"><div class="ly-type-n"><b>${esc(t.label)}</b><span class="small muted">${s.n ? s.n + ' bài' + (s.band !== null ? ' · band gần nhất ' + bt(s.band) : '') : 'Chưa viết'}</span></div>
        <div class="ly-type-a"><a class="btn sm ghost" href="#/ielts/writing/bai-hoc/w${task}-${t.id}">${I('book-open')}Bài giảng</a>${p ? `<a class="btn sm" href="#/ielts/viet/huong-dan/${encodeURIComponent(p.id)}">${I('lightbulb')}Có hướng dẫn</a>` : ''}<a class="btn sm ${p ? 'ghost' : ''}" href="#/ielts/writing/lam?task=${task}&type=${t.id}&nguon=${task === 1 ? 'sach&de=tiep' : 'ai'}">${I('timer')}Viết có giờ</a></div></div>`;
    }).join('')}</div>`;
    return `<p class="ly-note">"Có hướng dẫn" đi từng bước: phân tích đề, tìm ý, dàn ý, viết từng đoạn, tự soát. "Viết có giờ" như phòng thi, không có gợi ý. Hình của Task 1 luôn là hình gốc trong sách.</p>${block(2)}${block(1)}`;
  }
  function sPartsTab(ie, ctx) {
    return `<p class="ly-note">"Nói từng câu" cho xem gợi ý ý tưởng, nói xong được nhận xét ngay rồi nói lại. "Như phòng thi" hỏi liền các câu, không có gợi ý.</p>${[1, 2, 3].map(p => `<div class="section-title">Part ${p}: ${esc(C.IELTS_S_PARTS[p].desc)}</div><div class="card">${ctx.ws.speaking.map(x => {
      const n = saidN(ie, x.id, p);
      return `<div class="ly-row"><div class="ly-row-t"><b>${esc(p === 1 ? x.part1.theme : p === 2 ? x.part2.title : x.topic)}</b><span>${n ? 'đã nói ' + n + '/' + sayTotal(p) + ' câu' : 'chưa nói'}</span></div><a class="btn sm" href="#/ielts/noi/cau/${encodeURIComponent(x.id)}?part=${p}">${I('mic')}Nói từng câu</a><a class="btn sm ghost" href="#/ielts/speaking/lam?part=${p}&bo=${encodeURIComponent(x.id)}">${I('timer')}Như phòng thi</a></div>`;
    }).join('')}<div class="ly-row"><div class="ly-row-t"><b>Thêm câu hỏi</b></div><a class="btn sm ghost" href="#/ielts/speaking/lam?part=${p}&nguon=sach">${I('book-open')}Trong sách</a><a class="btn sm ghost" href="#/ielts/speaking/lam?part=${p}&nguon=ai">${I('sparkles')}AI soạn</a></div></div>`).join('')}`;
  }
  // Kho đề Viết, Nói: đề tự soạn rồi tới danh sách đề trong sách, mỗi Test một dòng, mỗi Task hoặc Part một nút
  function wsBankTab(skill, ie, ctx) {
    const W = skill === 'writing';
    const all = C.ieltsBankWSRows(ie, skill, ctx.books, ctx.read, ctx.figs);
    const list = all.filter(r => r.use !== 'mock');   // Cambridge 15 trở lên để thi thử, đếm ở đầu trang
    const f = FILTER[skill] || (FILTER[skill] = { book: '', type: '', all: false, max: 20 });
    const books = Array.from(new Set(list.map(r => r.book))).map(b => { const rs = list.filter(r => r.book === b); return { book: b, total: rs.length, done: rs.filter(r => r.done).length, old: rs[0].old, cong: rs[0].cong, duDoan: rs[0].duDoan }; });
    const typeAt = (r, t) => (r.units.find(u => u.u === t) || {}).type || '';   // tập đề chỉ có một Task thì units chỉ có một mục
    const types = W ? [1, 2].map(t => [t, C.IELTS_W_TASKS[t].types.filter(x => list.some(r => typeAt(r, t) === x.id))]).filter(x => x[1].length) : [];
    const draw = () => {
      const [ft, fy] = f.type ? f.type.split(':') : ['', ''];
      const rows = list.filter(r => (f.book ? r.book === f.book : !r.old && !r.duDoan) && (f.all || !r.done) && (!fy || typeAt(r, Number(ft)) === fy));
      const un = u => `<a class="btn sm ${u.done ? 'ghost' : ''}" href="${esc(u.href)}"${u.done ? ' title="Đã làm, bấm để làm lại"' : ''}>${u.done ? I('check') : ''}${esc(u.label)}</a>`;
      $('#lyBooks').innerHTML = `<div class="section-title">${W ? 'Đề' : 'Câu hỏi'} trong sách của bạn</div>
        ${list.length ? `<div class="ly-filter"><label><span>Nguồn</span><select class="input" data-f="book">${bookOptions(books, f.book)}</select></label>
          ${types.length ? `<label><span>Dạng đề</span><select class="input" data-f="type"><option value="">Tất cả</option>${types.map(([t, xs]) => `<optgroup label="Task ${t}">${xs.map(x => `<option value="${t}:${x.id}" ${f.type === t + ':' + x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</optgroup>`).join('')}</select></label>` : ''}
          <label class="ly-check"><input type="checkbox" data-f="all" ${f.all ? 'checked' : ''}> Hiện cả đề đã làm hết</label></div>
        <p class="ly-note">Đề cộng đồng và đề dự đoán có sẵn lời đề nên mở được ngay. Đề Cambridge và sách luyện mở lần đầu thì AI đọc từ bản scan ${K.aiCho('ws')}, rồi nhớ luôn.${types.some(x => x[0] === 2) ? ' Lọc theo dạng Task 2 chỉ thấy những đề đã có lời.' : ''}</p>
        <div class="small muted ly-count">${rows.length} ${W ? 'đề' : 'bộ'}${f.all ? '' : ' còn ' + (W ? 'bài chưa viết' : 'phần chưa nói')}</div>
        <div class="card">${rows.slice(0, f.max).map(r => { const nt = r.units.filter(u => u.note).map(u => u.label + ': ' + u.note).join(' · ');
          return `<div class="ly-row"><div class="ly-row-t"><b>${esc(r.name)}</b>${nt ? `<span>${esc(nt)}</span>` : ''}</div>${r.level ? K.lvHtml(r.level) : ''}${r.old ? '<span class="badge soft">đề cũ</span>' : ''}${r.duDoan ? `<span class="badge warn">dự đoán ${esc(r.duDoan)}</span>` : r.cong ? '<span class="badge soft">đề cộng đồng</span>' : ''}<div class="ly-units">${r.units.map(un).join('')}</div></div>`; }).join('') || '<div class="empty small">Không có đề nào khớp bộ lọc.</div>'}</div>
        ${rows.length > f.max ? `<button type="button" class="btn ghost" data-more>Xem thêm ${Math.min(20, rows.length - f.max)} ${W ? 'đề' : 'bộ'}</button>` : ''}`
        : `<div class="banner">${I('file-text')}<span>Chưa thấy đề ${W ? 'Writing' : 'Speaking'} nào trong sách trên máy.</span><a class="btn sm" href="#/ielts/thu-vien">Mở Thư viện</a></div>`}
        <p class="ly-note">${W ? [1, 2].map(t => `<a href="#/ielts/writing/lam?task=${t}&nguon=sach">Chép tay đề Task ${t} từ sách khác</a>`).join(' · ') : '<a href="#/ielts/speaking/lam?part=1&nguon=sach">Gõ câu hỏi từ sách khác</a>'} · <a href="#/ielts/thu-vien">Thêm hoặc sửa file sách</a></p>`;
    };
    return { html: bankHead(skill, C.ieltsBankSummary(ie, skill, ctx)) + (W ? wBankTab(ie, ctx) : sBankTab(ctx)), after: () => {
      draw();
      view.onchange = e => { const x = e.target.closest('[data-f]'); if (!x) return; f[x.dataset.f] = x.type === 'checkbox' ? x.checked : x.value; f.max = 20; draw(); const again = $('#lyBooks [data-f="' + x.dataset.f + '"]'); if (again) again.focus(); };
      view.onclick = e => { if (e.target.closest('[data-more]')) { f.max += 20; draw(); } };
    } };
  }
  function wBankTab(ie, ctx) {
    const inBook = {};
    C.ieltsBookWSList(ie, 'writing', ctx.books).forEach(x => { inBook[x.ref] = x; });
    const row = p => {
      const bk = p.book ? inBook[p.book] : null;
      const a = ie.writing.filter(x => x.own === p.id || (p.book && x.bookRef === p.book && Number(x.task) === p.task)).sort((x, y) => y.t - x.t)[0];
      const acts = p.book && !bk ? '<a class="btn sm ghost" href="#/ielts/thu-vien">Máy chưa có sách này</a>'
        : `<a class="btn sm" href="#/ielts/viet/huong-dan/${encodeURIComponent(p.id)}">${I('lightbulb')}Có hướng dẫn</a><a class="btn sm ghost" href="#/ielts/writing/lam?tu-soan=${encodeURIComponent(p.id)}">${I('timer')}Viết có giờ</a>`;
      return `<div class="ly-row"><div class="ly-row-t"><b>${esc(p.topic)}</b><span>Task ${p.task} · ${esc(wTypeL(p.task, p.type))}${p.book ? ' · ' + esc(p.bookName) : ''}</span></div>${a ? `<a class="badge soft" href="#/ielts/writing/bai/${encodeURIComponent(a.id)}">${a.result ? 'band ' + bt(a.result.band) : 'chưa chấm'}</a>` : ''}${acts}</div>`;
    };
    return `<div class="section-title">Bài có hướng dẫn</div><p class="ly-note">Có phân tích đề và gợi ý ý tưởng. Task 2 là đề Trạm học viết mới. Task 1 là đề trong sách của bạn, hình cắt thẳng từ PDF.</p><div class="card">${ctx.ws.writing.map(row).join('')}</div>
      <div id="lyBooks"></div>
      <div class="section-title">Đề kế tiếp</div><div class="grid cols-2"><a class="card card-pad ly-tool" href="#/ielts/writing/lam?task=2&nguon=ai"><b>${I('sparkles')}Task 2 do AI soạn</b><span>Năm dạng đề, chủ đề không cần kiến thức chuyên môn.</span></a><a class="card card-pad ly-tool" href="#/ielts/writing/lam?task=1&nguon=sach&de=tiep"><b>${I('book-open')}Task 1 trong sách</b><span>Mở luôn đề chưa viết, có hình gốc trong sách.</span></a></div>`;
  }
  function sBankTab(ctx) {
    return `<div class="section-title">Bộ câu hỏi tự soạn</div><div class="card">${ctx.ws.speaking.map(x => `<div class="ly-row"><div class="ly-row-t"><b>${esc(x.topic)}</b><span>Part 1: ${esc(x.part1.theme)}. Part 2 và 3 cùng chủ đề.</span></div><a class="btn sm" href="#/ielts/noi/cau/${encodeURIComponent(x.id)}?part=1">${I('mic')}Nói từng câu</a><a class="btn sm ghost" href="#/ielts/speaking/lam?part=1&bo=${encodeURIComponent(x.id)}">${I('timer')}Như phòng thi</a></div>`).join('')}</div>
      <div id="lyBooks"></div>
      <div class="section-title">Giám khảo thử</div><a class="card card-pad ly-tool" href="#/ielts/speaking/thi-thu/lam"><b>${I('timer')}Part 1 tới 3 liền một mạch</b><span>Giám khảo đọc câu hỏi bằng giọng máy, bạn trả lời có bấm giờ, AI chấm từng Part rồi gộp.</span></a>`;
  }

  // ======================= ĐỀ TỰ SOẠN: VẼ CÂU HỎI =======================
  const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  const letter = i => String.fromCharCode(65 + i);
  const optLetters = (g, q) => (g.type === 'mcq' ? q.opts.map((_, i) => letter(i)) : g.type === 'headings' ? ROMAN.slice(0, g.box.length) : g.letters && g.letters.length ? g.letters : g.box && g.box.length ? g.box.map((_, i) => letter(i)) : g.type === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : g.type === 'ynng' ? ['YES', 'NO', 'NOT GIVEN'] : null);
  const boxText = (g, v) => { const i = g.type === 'headings' ? ROMAN.indexOf(v) : String(v).charCodeAt(0) - 65; return g.box && g.box[i] ? g.box[i] : ''; };
  // Đáp án đọc được: "B, Its effect does not last."
  function ansText(g, q, v) {
    if (!v) return '(bỏ trống)';
    if (g.type === 'mcq') { const i = v.charCodeAt(0) - 65; return v + (q.opts[i] ? '. ' + q.opts[i] : ''); }
    const t = g.box && g.box.length ? boxText(g, v) : '';
    return t ? v + '. ' + t : String(v).split('/').join(' hoặc ');
  }
  // o: { ans: {n: giá trị}, mark: {n: {ok, show}}, lock, focus: n }
  function gapHtml(g, q, o) {
    const v = (o.ans || {})[q.n] || '';
    const m = o.mark && o.mark[q.n];
    const cls = m ? (m.ok ? ' is-ok' : ' is-bad') : '';
    const ls = optLetters(g, q);
    const ctl = ls
      ? `<select class="ly-sel${cls}" data-q="${q.n}" aria-label="Câu ${q.n}" ${o.lock ? 'disabled' : ''}><option value="">–</option>${ls.map(l => `<option value="${l}" ${v === l ? 'selected' : ''}>${l}</option>`).join('')}</select>`
      : `<input class="ly-in${cls}" data-q="${q.n}" value="${esc(v)}" aria-label="Câu ${q.n}" autocomplete="off" autocapitalize="off" spellcheck="false" ${o.lock ? 'disabled' : ''}>`;
    return `<span class="ly-gap" id="q${q.n}"><b class="ly-n">${q.n}</b>${ctl}${m && m.show ? `<b class="ly-key">${esc(String(q.a).split('/').join(' / '))}</b>` : ''}</span>`;
  }
  function radioHtml(g, q, o, seg) {
    const v = (o.ans || {})[q.n] || '';
    const m = o.mark && o.mark[q.n];
    const ls = optLetters(g, q);
    return `<div class="${seg ? 'ly-seg' : 'ly-opts'}">${ls.map((l, i) => {
      const cls = m ? (v === l ? (m.ok ? ' is-ok' : ' is-bad') : m.show && q.a === l ? ' is-ok' : '') : '';
      return `<label class="ly-opt${v === l ? ' on' : ''}${cls}"><input type="radio" name="q${q.n}" data-q="${q.n}" value="${l}" ${v === l ? 'checked' : ''} ${o.lock ? 'disabled' : ''}>${seg ? `<span>${l}</span>` : `<b>${l}</b><span>${esc(q.opts[i])}</span>`}</label>`;
    }).join('')}</div>`;
  }
  const fillGaps = (text, g, o) => esc(text).replace(/\{(\d+)\}/g, (_, n) => { const q = g.qs.find(x => x.n === Number(n)); return q ? gapHtml(g, q, o) : ''; });
  // Hình của câu bản đồ, sơ đồ: cắt thẳng từ PDF, web không tự vẽ. Lời thoại và câu hỏi thì vẫn là của Trạm học.
  function figOf(f) {
    const e = C.ieltsFigEntry(FIGS, f.ma) || {};
    return K.figHtml({ ma: f.ma, alt: f.alt, cap: e.src || '', note: 'Lời thoại và câu hỏi do Trạm học soạn mới.' });
  }
  function groupHtml(g, o) {
    const only = o.only ? g.qs.filter(q => q.n === o.only) : g.qs;
    const box = g.box && g.box.length ? `<div class="ly-box">${g.boxTitle ? `<b>${esc(g.boxTitle)}</b>` : ''}<ul>${g.box.map((x, i) => `<li><b>${g.type === 'headings' ? ROMAN[i] : letter(i)}</b>${esc(x)}</li>`).join('')}</ul></div>` : '';
    const rng = o.only ? '' : `<div class="ly-g-h"><b>${g.from === g.to ? 'Question ' + g.from : 'Questions ' + g.from + '–' + g.to}</b><span>${esc(g.ins)}</span></div>`;
    let body;
    if (g.body && g.body.length && !o.only) {
      body = `<div class="ly-notes">${g.title ? `<h3>${esc(g.title)}</h3>` : ''}${g.body.map(l => (l.startsWith('## ') ? `<h4>${esc(l.slice(3))}</h4>` : `<p>${fillGaps(l, g, o)}</p>`)).join('')}</div>`;
    } else if (g.body && g.body.length) {
      const line = g.body.find(l => l.includes('{' + o.only + '}')) || '';
      const i = line.indexOf('{' + o.only + '}');   // đoạn tóm tắt dài: chỉ lấy câu chứa chỗ trống
      const s0 = Math.max(0, line.lastIndexOf('. ', i) + (line.lastIndexOf('. ', i) >= 0 ? 2 : 0));
      const e0 = line.indexOf('. ', i);
      body = `<div class="ly-notes"><p>${fillGaps(line.slice(s0, e0 < 0 ? undefined : e0 + 1).replace(/\{(\d+)\}/g, (x, n) => (Number(n) === o.only ? x : '(' + n + ') …')), g, o)}</p></div>`;
    } else {
      body = only.map(q => {
        if (g.type === 'mcq') return `<div class="ly-q" id="q${q.n}"><div class="ly-q-t"><b class="ly-n">${q.n}</b><span>${esc(q.q)}</span></div>${radioHtml(g, q, o)}</div>`;
        if (g.type === 'tfng' || g.type === 'ynng') return `<div class="ly-q" id="q${q.n}"><div class="ly-q-t"><b class="ly-n">${q.n}</b><span>${esc(q.q)}</span></div>${radioHtml(g, q, o, true)}</div>`;
        if (g.type === 'sentence' || g.type === 'diagram') return `<div class="ly-q"><p class="ly-sent">${fillGaps(q.q, g, o)}</p></div>`;
        return `<div class="ly-q is-line"><span class="ly-q-l">${esc(q.q)}</span>${gapHtml(g, q, o)}</div>`;
      }).join('');
    }
    // Có hình thì hình một bên, ô trả lời một bên: đang nghe khỏi phải cuộn qua lại giữa bản đồ và câu hỏi
    return `<section class="ly-g">${rng}${g.fig ? `<div class="ly-figs">${figOf(g.fig)}<div class="ly-figs-q">${box}${body}</div></div>` : box + body}</section>`;
  }
  const partOfQ = (test, n) => { for (let i = 0; i < test.parts.length; i++) for (const g of test.parts[i].groups) { const q = g.qs.find(x => x.n === n); if (q) return { pi: i, part: test.parts[i], g, q }; } return null; };
  const secName = (skill, i) => C.IELTS_SKILLS[skill].sections[i][0];

  // Bài đọc, từng câu có mã đoạn + số câu để tô dẫn chứng
  function passageHtml(p, o) {
    const ev = new Set(((o && o.ev) || []).map(([l, i]) => l + i));
    const click = o && o.click;
    return `<div class="rd-passage${click ? ' is-click' : ''}"><h2 class="ly-ptitle">${esc(p.title)}</h2>${p.paras.map(x => `<p class="rd-p" data-para="${x.l}"><b class="rd-l">${x.l}</b>${x.s.map((s, i) => `<span class="rd-s${ev.has(x.l + i) ? ' is-ev' : ''}${o && o.pick === x.l + i ? (ev.size && !ev.has(x.l + i) ? ' is-miss' : ' is-pick') : ''}" ${click ? `data-s="${x.l}:${i}" role="button" tabindex="0"` : ''}>${esc(s)}</span>`).join(' ')}</p>`).join('')}${p.facts && p.facts.length && !(o && o.noFacts) ? `<p class="small muted">Thông tin trong bài đối chiếu với: ${p.facts.map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.label)}</a>`).join(', ')}.</p>` : ''}</div>`;
  }
  function scriptHtml(p, o) {
    const ev = new Set((o && o.ev) || []), rg = o && o.range;   // range [dòng đầu, dòng cuối]: phần của nhóm câu đang ôn, dòng ngoài nhóm làm mờ
    return `<div class="ly-script">${p.lines.map((l, i) => `${rg && i === rg[0] ? `<p class="ly-line-h">Từ đây là ${esc(o.name)}</p>` : ''}<div class="ly-line${ev.has(i) ? ' is-ev' : ''}${rg && (i < rg[0] || i > rg[1]) ? ' is-out' : ''}" id="ln${i}"><button type="button" class="icon-btn" data-line="${i}" aria-label="Nghe câu này">${I('volume-2')}</button><p><b>${esc(p.names[l[0]] || l[0])}</b> ${esc(l[1])}</p></div>`).join('')}</div>`;
  }

  // ======================= MÁY ĐỌC LỜI THOẠI =======================
  // items: { voice, text } đọc một câu · { gap: giây, label } khoảng lặng có đếm ngược
  // C.listenTtsUrl: mỗi giọng đọc ở tốc độ riêng để các người nói cùng một nhịp (server cân sẵn âm lượng); rate đổi bằng playbackRate.
  function makePlayer(items, o) {
    const opt = o || {};
    let i = 0, on = false, dead = false, audio = null, timer = null, gen = 0, rate = opt.rate || 1, left = 0, browser = false, loi = false, cho = false;
    const url = it => C.listenTtsUrl(it.voice, it.text);
    // Kokoro hỏng thì đọc bằng giọng trình duyệt: người nói đầu tiên một giọng, người còn lại giọng thứ hai
    const firstVoice = (items.find(x => x && x.voice) || {}).voice;
    const halt = () => { gen++; clearTimeout(timer); timer = null; if (audio) { try { audio.pause(); } catch (e) { /* bỏ qua */ } audio = null; } if (browser && window.speechSynthesis) speechSynthesis.cancel(); };
    const tell = () => { if (!dead && opt.onState) opt.onState({ i, on, left, browser, loi, cho, item: items[i] || null }); };
    const next = (g, ms) => { timer = setTimeout(() => { if (g !== gen || dead || !on) return; i++; play(); }, ms); };
    // Soạn sẵn tới AHEAD câu phía trước, lần lượt từng câu (server cũng soạn lần lượt). Lúc máy bận, soạn một câu có khi lâu hơn đọc nó,
    // nên trang làm bài gọi ngay khi mở. AHEAD nhỏ hơn 40 vì trang chỉ giữ 40 file gần nhất (kokoroFetch).
    const AHEAD = 25;
    let made = 0, warming = false;
    async function warm() {
      if (warming || dead) return;
      warming = true;
      let bad = 0;
      while (!dead) {
        made = Math.max(made, i);   // người học nhảy tới Part sau thì bỏ qua các câu ở giữa
        if (made >= items.length || made >= i + AHEAD) break;
        const it = items[made++];
        // Hỏng một câu thì soạn tiếp câu sau (tới lượt đọc câu hỏng, play() xin lại); hỏng hai câu liền là máy đọc đang chết, thôi
        if (it.text) try { await K.fetchTts(url(it)); bad = 0; } catch (e) { if (++bad > 1) break; }
      }
      warming = false;
    }
    async function play() {
      if (dead || !on) return;
      const g = ++gen;
      const it = items[i];
      loi = false; cho = false;
      if (!it) { on = false; tell(); if (opt.onEnd) opt.onEnd(); return; }
      if (it.gap) {
        if (!(left > 0)) left = it.gap;
        tell();
        const tick = () => { timer = setTimeout(() => { if (g !== gen || dead || !on) return; left--; if (left <= 0) { left = 0; i++; play(); } else { tell(); tick(); } }, 1000); };
        warm();
        tick();
        return;
      }
      tell();
      let src = null;
      const hen = setTimeout(() => { if (g === gen && on) { cho = true; tell(); } }, 1500);
      try { src = await K.fetchTts(url(it)); } catch (e) { src = null; }
      clearTimeout(hen);
      if (g !== gen || dead || !on) return;
      if (cho) { cho = false; tell(); }
      warm();
      // File của Kokoro đã có khoảng 0,5 giây lặng ở hai đầu; giọng trình duyệt thì không
      const after = () => { if (g === gen) next(g, browser ? 400 : 150); };
      // Cả Kokoro lẫn giọng trình duyệt đều hỏng thì đứng lại ở câu này. Trước đây nhảy hết câu này tới câu khác không ra tiếng rồi báo đã nghe hết,
      // thi như thật thì mất luôn lượt nghe.
      const hong = () => { if (g !== gen || dead) return; on = false; halt(); loi = true; tell(); if (opt.onFail) opt.onFail(); else toast('Máy chưa đọc được câu này. Đợi một chút rồi bấm nghe lại.', 'bad'); };
      const byBrowser = () => { if (g !== gen || dead) return; if (!browser) { browser = true; tell(); } K.speakBrowser(it.text, { lang: 'en-GB', rate, role: it.voice && it.voice !== firstVoice ? 'caller' : '' }).then(r => (r === false ? hong() : after())); };
      if (!src) return byBrowser();
      if (browser) { browser = false; tell(); }   // câu trước hỏng, câu này Kokoro đọc được
      audio = new Audio(src);
      audio.playbackRate = rate;
      audio.onended = after;
      audio.onerror = byBrowser;
      audio.play().catch(byBrowser);
    }
    return {
      warm,
      play() { if (on || dead) return; on = true; play(); },
      pause() { if (!on) return; on = false; halt(); tell(); },
      go(n) { const was = on; on = false; halt(); left = 0; i = Math.max(0, Math.min(items.length, n)); if (was) { on = true; play(); } else tell(); },
      rate(r) { rate = r; if (audio) audio.playbackRate = r; },
      skipGap() { if (items[i] && items[i].gap) { halt(); left = 0; i++; if (on) play(); } },
      get index() { return i; }, get on() { return on; }, get loi() { return loi; },
      close() { dead = true; on = false; halt(); },
    };
  }
  const lineItems = (p, idx) => idx.map(i => ({ voice: p.voices[p.lines[i][0]], text: p.lines[i][1], line: i }));
  // Nghe một cụm câu rồi thôi (trang kết quả, chữa câu)
  let mini = null;
  function playLines(p, idx, o) {
    if (mini) mini.close();
    return new Promise(res => { mini = makePlayer(lineItems(p, idx), { rate: (o && o.rate) || 1, onEnd: res, onFail: () => { toast('Máy chưa đọc được câu này. Đợi một chút rồi bấm nghe lại.', 'bad'); res(); } }); mini.play(); });
  }
  const stopMini = () => { if (mini) { mini.close(); mini = null; } };
  // Ôn câu sai: nghe từ đầu nhóm câu chứa câu đó tới hết nhóm, không nhảy thẳng vào đúng câu
  const groupRange = (p, g) => { const a = C.ieltsOwnGroupFrom(p, g), b = Math.max(a, ...g.qs.map(q => Math.max(...q.ev))); return [a, Math.min(p.lines.length - 1, b + 1)]; };
  const groupLines = (p, g) => { const [a, b] = groupRange(p, g), r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
  const groupName = g => (g.from === g.to ? 'câu ' + g.from : 'nhóm câu ' + g.from + '–' + g.to);

  // ======================= LÀM BÀI =======================
  const minutesOf = (skill, part) => (part === null ? C.IELTS_SKILLS[skill].minutes : skill === 'reading' ? 20 : 8);
  function viewRun(id) {
    const q = routeQuery();
    const pq = q.get('part');
    const part = pq === null || pq === '' ? null : Number(pq);
    return guard(async gone => {
      const test = await testOf(id);
      if (gone()) return;
      if (!test || (part !== null && !test.parts[part])) return notFound('Đề này không có trong kho tự soạn.', '#/ielts/ky-nang/nghe?tab=kho', 'Về kho đề');
      const d = st().ownDraft;
      if (d && d.set === id && (d.part === null || d.part === undefined ? null : Number(d.part)) === part) return runTest(test, part, d.mode, d);
      const L = test.skill === 'listening';
      const name = test.name + (part === null ? '' : ' · ' + secName(test.skill, part));
      const prev = st().ownRuns.filter(r => r.set === id && (part === null ? r.part === null : r.part === part || r.part === null)).length;
      // Từng phần chưa làm thì học từ của phần đó trước (js/tu-truoc.js); cả đề và phần làm lại thì không khóa
      const href = '#/ielts/de/lam/' + encodeURIComponent(id) + '?part=' + part;
      if (part !== null && !prev) return K.gate({ key: 'own:' + id + '#' + part, kind: 'own', set: id, part, skill: test.skill, name, href }, choose, { what: 'phần này', back: href, href: '#/ielts/ky-nang/' + (L ? 'nghe' : 'doc') + '?tab=kho', label: 'Về kho đề' });
      choose();
      function choose() {
        view.innerHTML = page(`${head(esc(part === null ? test.name : test.parts[part].title), '', esc(name))}
          ${d ? `<div class="banner warn" style="margin-bottom:12px">${I('circle-alert')}<span>Bạn đang làm dở ${esc(d.name || 'một bài khác')}. Bắt đầu bài này thì phần đang dở sẽ mất.</span><a class="btn sm" href="#/ielts/de/lam/${encodeURIComponent(d.set)}${d.part === null || d.part === undefined ? '' : '?part=' + d.part}">Làm tiếp bài dở</a></div>` : ''}
          ${prev ? '<div class="banner">' + I('info') + '<span>Bạn đã làm phần này rồi nên điểm lần này sẽ cao hơn thực lực.</span></div>' : ''}
          <div class="grid cols-2">
            <div class="card card-pad ly-mode"><h2>Luyện</h2><p>${L ? 'Dừng, tua lại từng câu và đổi tốc độ được. Không tính giờ.' : 'Không giới hạn giờ, đồng hồ chỉ để bạn biết mình mất bao lâu.'}</p><p class="small muted">Hợp khi học dạng câu mới hoặc khi còn sai nhiều.</p><button type="button" class="btn primary" data-mode="luyen">${I('play')}Bắt đầu luyện</button></div>
            <div class="card card-pad ly-mode"><h2>Như thi thật</h2><p>${L ? 'Có 30 giây đọc câu hỏi trước mỗi Part, nghe đúng một lần, không dừng được.' + (part === null ? ' Cuối bài có 2 phút soát.' : '') : minutesOf(test.skill, part) + ' phút, hết giờ thì nộp.'}</p><p class="small muted">Hợp khi muốn biết sức mình.</p><button type="button" class="btn" data-mode="thi">${I('timer')}Vào bài thi</button></div>
          </div>
          <p class="ly-note">${esc(test.note)} ${L ? 'Giọng đọc là giọng máy, rõ và đều hơn bản ghi trong phòng thi.' : ''} Điểm ở đây chỉ là ước lượng: đề chưa được kiểm chuẩn độ khó, nên không tính vào band của bạn.</p>`);
        view.onclick = e => {
          const b = e.target.closest('[data-mode]');
          if (!b) return;
          runTest(test, part, b.dataset.mode, null);
        };
      }
    });
  }
  function runTest(test, part, mode, draft) {
    const skill = test.skill, L = skill === 'listening', thi = mode === 'thi';
    const idxs = part === null ? test.parts.map((_, i) => i) : [part];
    const ans = Object.assign({}, draft ? draft.answers : {});
    let cur = draft && idxs.includes(draft.cur) ? draft.cur : idxs[0];
    let used = draft ? Number(draft.seconds) || 0 : 0, t0 = Date.now(), done = false, saveT = null, player = null, rate = 1, checking = 0;
    const qs = C.ieltsOwnQs(test, part);
    const limit = thi && !L ? minutesOf(skill, part) * 60 : 0;
    const secs = () => used + Math.round((Date.now() - t0) / 1000);
    const name = test.name + (part === null ? '' : ' · ' + secName(skill, part));
    const persist = now => { clearTimeout(saveT); saveT = null; if (done) return; put(Object.assign({}, st(), { ownDraft: { set: test.id, skill, name, part, mode, answers: ans, cur, seconds: secs(), t: Date.now() } }), now); };
    K.beforeFlush(() => { if (saveT) persist(); });
    onCleanup(() => { if (!done) persist(true); if (player) player.close(); stopMini(); });
    persist(true);

    // Listening: hàng đợi gồm 30 giây đọc câu hỏi trước mỗi Part (chỉ khi thi) rồi tới lời thoại
    const items = [];
    const startOf = {};
    if (L) idxs.forEach(i => {
      startOf[i] = items.length;
      if (thi) items.push({ gap: 30, label: 'Đọc câu hỏi ' + secName(skill, i), pi: i });
      lineItems(test.parts[i], test.parts[i].lines.map((_, n) => n)).forEach(x => items.push(Object.assign(x, { pi: i })));
    });
    const partNow = n => { let r = idxs[0]; idxs.forEach(i => { if (startOf[i] <= n) r = i; }); return r; };
    const bar = () => {
      const nAns = qs.filter(q => String(ans[q.n] || '').trim()).length;
      const clock = L ? (checking ? `<span class="timer low">${I('timer')}Soát bài ${fmtTime(checking * 1000)}</span>` : '') : limit ? `<span class="timer" id="lyT">${I('timer')}${fmtTime(Math.max(0, limit - secs()) * 1000)}</span>` : `<span class="timer" id="lyT">${I('clock')}${fmtTime(secs() * 1000)}</span>`;
      return `${clock}<span class="pill" title="Số câu đã trả lời"><span class="ly-lbl">Đã trả lời </span><b id="lyN">${nAns}</b>/${qs.length}</span>`;
    };
    function audioHtml() {
      if (!L) return '';
      return `<div class="ly-audio" id="lyAudio"></div>`;
    }
    function drawAudio(s) {
      const el = $('#lyAudio');
      if (!el) return;
      const i = player ? player.index : 0;
      const it = items[i];
      const total = items.filter(x => !x.gap).length, doneN = items.slice(0, i).filter(x => !x.gap).length;
      const fin = i >= items.length;
      const gap = it && it.gap && player && player.on;
      const label = fin ? 'Đã nghe hết' : s && s.cho ? 'Đang chuẩn bị giọng đọc…' : gap ? it.label + ': còn ' + (s && s.left ? s.left : it.gap) + ' giây' : it ? secName(skill, it.pi !== undefined ? it.pi : partNow(i)) : '';
      el.innerHTML = `<div class="ly-audio-r">${thi
        ? (player && (player.on || ((i > 0 || fin) && !player.loi)) ? '' : `<button type="button" class="btn primary" data-a="play">${I('play')}${i ? 'Nghe tiếp' : 'Bắt đầu nghe'}</button>`)
        : `<button type="button" class="btn primary" data-a="${player && player.on ? 'pause' : 'play'}">${I(player && player.on ? 'pause' : 'play')}${player && player.on ? 'Dừng' : fin ? 'Nghe lại' : 'Nghe'}</button><button type="button" class="btn ghost" data-a="back">${I('rotate-ccw')}Lùi một câu</button><label class="ly-rate"><span>Tốc độ</span><select class="input" data-a="rate">${[0.85, 1, 1.15].map(r => `<option value="${r}" ${r === rate ? 'selected' : ''}>${r}x</option>`).join('')}</select></label>`}
        ${gap ? `<button type="button" class="btn sm ghost" data-a="skip">Nghe luôn</button>` : ''}
        <span class="ly-audio-l">${esc(label)}</span></div><div class="progress thin"><i style="width:${total ? Math.round(100 * doneN / total) : 0}%"></i></div>${s && s.browser && !s.loi ? '<p class="small muted">Máy đọc Kokoro chưa trả lời nên web đang dùng giọng của trình duyệt.</p>' : ''}${player && player.loi ? `<p class="small bad" role="alert">Máy chưa đọc được câu này nên web dừng ở đây, chưa bỏ qua câu nào. Đợi một chút rồi bấm ${thi ? (i ? 'Nghe tiếp' : 'Bắt đầu nghe') : 'Nghe'}.</p>` : ''}`;
    }
    const qHtml = i => `<div class="ly-part-qs">${L ? `<p class="ly-ctx">${esc(test.parts[i].ctx || '')}</p>` : ''}${test.parts[i].groups.map(g => groupHtml(g, { ans })).join('')}</div>`;
    function render() {
      const tabs = idxs.length > 1 ? `<div class="ly-ptabs">${idxs.map(i => { const mine = C.ieltsOwnQs(test, i); return `<button type="button" class="${i === cur ? 'on' : ''}" data-part="${i}">${secName(skill, i)} <small>${mine.filter(q => String(ans[q.n] || '').trim()).length}/${mine.length}</small></button>`; }).join('')}</div>` : '';
      view.innerHTML = page(`<div class="ly-bar-top"><div class="ly-bar-l"><b>${esc(name)}</b>${bar()}</div><div class="row"><button type="button" class="btn sm ghost" data-a="quit">Để sau</button><button type="button" class="btn sm primary" data-a="submit">${I('check')}Nộp bài</button></div></div>
        ${audioHtml()}${tabs}
        ${L ? qHtml(cur) : `<div class="ly-split"><div class="ly-read" tabindex="0">${passageHtml(test.parts[cur], { noFacts: true })}</div><div class="ly-ask">${qHtml(cur)}</div></div>`}
        <div class="row ly-foot">${idxs.indexOf(cur) < idxs.length - 1 ? `<button type="button" class="btn" data-part="${idxs[idxs.indexOf(cur) + 1]}">${secName(skill, idxs[idxs.indexOf(cur) + 1])}${I('chevron-right')}</button>` : `<button type="button" class="btn primary" data-a="submit">${I('check')}Nộp bài</button>`}</div>`, 'ly-run' + (L ? '' : ' is-read'));
      drawAudio();
    }
    function submit(force) {
      if (done) return;
      const blank = qs.filter(q => !String(ans[q.n] || '').trim()).length;
      if (!force && blank && !confirm('Còn ' + blank + ' câu chưa trả lời. Vẫn nộp?')) return;
      done = true;
      clearTimeout(saveT);
      if (player) player.close();
      const r = C.ieltsOwnRecord(st(), test, { part, answers: ans, seconds: secs(), mode, day: today() });
      put(r.ielts, true);
      if (K.deOwn) K.deOwn(r.run, test);   // khổ luyện 20/12: từ B2–C1 trong đề vào sổ từ
      K.gain(part === null ? 60 : 20, 'làm ' + name);
      K.progress('ielts', idxs.length);
      location.hash = '#/ielts/de/ket-qua/' + encodeURIComponent(r.run.id);
    }
    if (L) {
      player = makePlayer(items, {
        onFail: () => {},   // trang làm bài báo ngay trong khung nghe
        onState: s => { if (thi && s.item && s.item.pi !== undefined && s.item.pi !== cur) { cur = s.item.pi; render(); } drawAudio(s); },
        onEnd: () => {
          drawAudio();
          if (!thi) return;
          checking = part === null ? 120 : 30;
          render();
          every(1000, () => { if (done) return; checking--; const t = $('.ly-bar-l .timer'); if (t) t.innerHTML = I('timer') + 'Soát bài ' + fmtTime(checking * 1000); if (checking <= 0) submit(true); });
        },
      });
      player.warm();
    } else every(1000, () => {
      if (done) return;
      const el = $('#lyT');
      const left = limit - secs();
      if (el) { el.innerHTML = limit ? I('timer') + fmtTime(Math.max(0, left) * 1000) : I('clock') + fmtTime(secs() * 1000); if (limit) el.classList.toggle('low', left < 120); }
      if (limit && left <= 0) { toast('Hết giờ, web nộp bài cho bạn'); submit(true); }
    });
    const setAns = el => {
      const n = Number(el.dataset.q);
      if (!n) return;
      ans[n] = el.value;
      if (el.type === 'radio') view.querySelectorAll('input[name="q' + n + '"]').forEach(x => x.closest('.ly-opt').classList.toggle('on', x.checked));
      const c = $('#lyN');
      if (c) c.textContent = qs.filter(q => String(ans[q.n] || '').trim()).length;
      clearTimeout(saveT);
      saveT = setTimeout(() => persist(), 1200);
    };
    view.oninput = e => { if (e.target.dataset && e.target.dataset.q) setAns(e.target); };
    view.onchange = e => {
      if (e.target.dataset && e.target.dataset.q) return setAns(e.target);
      if (e.target.dataset && e.target.dataset.a === 'rate') { rate = Number(e.target.value); player.rate(rate); }
    };
    view.onclick = e => {
      const p = e.target.closest('[data-part]');
      if (p) { cur = Number(p.dataset.part); render(); window.scrollTo(0, 0); if (L && !thi && player && !player.on) { player.go(startOf[cur]); } return; }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'play') { if (player.index >= items.length) player.go(startOf[cur]); player.play(); }
      if (a === 'pause') player.pause();
      if (a === 'back') player.go(Math.max(0, player.index - 1));
      if (a === 'skip') player.skipGap();
      if (a === 'submit') submit(false);
      if (a === 'quit') { if (thi && L && player.index > 0 && !confirm('Đang thi thử Nghe. Thoát bây giờ thì lần sau phải nghe lại từ đầu. Vẫn thoát?')) return; location.hash = skHref(skill, 'kho'); }
    };
    render();
    if (draft) toast('Đã mở lại bài đang dở');
  }

  // ======================= KẾT QUẢ =======================
  const SHOWN = {};   // runId → Set câu đã xem đáp án luôn (không làm lại)
  const shownOf = id => SHOWN[id] || (SHOWN[id] = new Set());
  function mark(text, phrase) {
    const raw = String(text);
    const ranges = [];
    String(phrase || '').split('…').map(x => x.trim()).filter(Boolean).forEach(f => { const i = raw.toLowerCase().indexOf(f.toLowerCase()); if (i >= 0) ranges.push([i, i + f.length]); });
    ranges.sort((a, b) => a[0] - b[0]);
    let out = '', pos = 0;
    ranges.forEach(([a, b]) => { if (a < pos) return; out += esc(raw.slice(pos, a)) + '<mark>' + esc(raw.slice(a, b)) + '</mark>'; pos = b; });
    return out + esc(raw.slice(pos));
  }
  const trapWhy = (q, given) => { if (!q.trap || !given) return ''; const k = Object.keys(q.trap).find(x => C.ieltsNorm(x) === C.ieltsNorm(given)); return k ? q.trap[k] : ''; };
  // Phần giải thích đầy đủ của một câu: dẫn chứng, cặp diễn đạt, vì sao đáp án bạn chọn sai, vì sao đáp án đúng
  function explainHtml(x, given, ok) {
    const { part, g, q } = x;
    const ev = part.lines ? q.ev.map(i => ({ who: part.names[part.lines[i][0]], text: part.lines[i][1] })) : [q.ev, q.ev2].filter(Boolean).map(([l, i]) => ({ who: 'Đoạn ' + l, text: part.paras.find(p => p.l === l).s[i] }));
    const tw = ok ? '' : trapWhy(q, given);
    const pairOk = q.pair && g.type !== 'map';
    return `<div class="ly-exp">
      <div class="ly-exp-a"><span>Đáp án</span><b>${esc(ansText(g, q, q.a))}</b></div>
      <div class="ly-exp-e">${ev.map(e => `<blockquote><small>${esc(e.who)}</small>${mark(e.text, q.pair && q.pair[1])}</blockquote>`).join('')}${part.lines ? `<button type="button" class="btn sm ghost" data-ev="${q.n}">${I('volume-2')}Nghe đoạn này</button><button type="button" class="btn sm ghost" data-evg="${q.n}">${I('play')}Từ đầu ${groupName(g)}</button>` : ''}</div>
      ${pairOk ? `<div class="ly-pair"><div><small>Câu hỏi viết</small>${esc(q.pair[0])}</div><div><small>Bài nói cách khác</small>${esc(q.pair[1].split('…').map(s => s.trim()).join(' … '))}</div></div>` : ''}
      ${tw ? `<p class="ly-why bad"><b>Vì sao ${esc(String(given))} sai:</b> ${esc(tw)}</p>` : ''}
      <p class="ly-why"><b>Vì sao đúng:</b> ${esc(q.why)}</p></div>`;
  }
  const patLink = p => { const d = C.ieltsFixDef(p); return d ? `<a class="badge soft" href="#/ielts/va-loi/${p}">${esc(d.label)}</a>` : p === 'blank' ? '<span class="badge soft">bỏ trống</span>' : p === 'map' ? '<span class="badge soft">nhầm vị trí</span>' : ''; };
  function viewResult(runId) {
    const run = C.ieltsOwnFind(st(), runId);
    if (!run) return notFound('Lượt làm này không còn trong dữ liệu.', '#/ielts/ky-nang/nghe?tab=chua', 'Về trang kỹ năng');
    return guard(async gone => {
      const test = await testOf(run.set);
      if (gone()) return;
      if (!test) return notFound('Đề này không còn trong kho tự soạn.', skHref(run.skill, 'kho'), 'Về kho đề');
      onCleanup(stopMini);
      const L = run.skill === 'listening';
      let openAll = false;
      const draw = () => {
        const r = C.ieltsOwnFind(st(), runId);
        const shown = shownOf(runId);
        const pend = r.wrong.filter(w => !r.redo[w.n] && !shown.has(w.n));
        const fixed = r.wrong.filter(w => r.redo[w.n] && r.redo[w.n].ok).length;
        const pats = {};
        r.wrong.forEach(w => { pats[w.pat] = (pats[w.pat] || 0) + 1; });
        const patList = Object.keys(pats).sort((a, b) => pats[b] - pats[a]);
        const types = Object.keys(r.types).map(t => ({ t, ok: r.types[t][0], n: r.types[t][1] }));
        const rows = r.wrong.map(w => {
          const x = partOfQ(test, w.n);
          const rd = r.redo[w.n];
          const open = shown.has(w.n) || rd;
          return `<article class="ly-w" id="w${w.n}"><div class="ly-w-h"><b class="ly-n">${w.n}</b><div class="ly-w-t"><span>Bạn trả lời <b>${esc(ansText(x.g, x.q, w.given))}</b></span><small class="muted">${esc(secName(r.skill, x.pi))} · ${esc(shortType(w.type))}</small></div>${patLink(w.pat)}${rd ? `<span class="badge ${rd.ok ? 'ok' : 'warn'}">${rd.ok ? 'làm lại đúng' : 'làm lại chưa đúng'}</span>` : ''}
            <div class="row">${rd ? `<a class="btn sm ghost" href="#/ielts/de/sua/${encodeURIComponent(r.id)}?cau=${w.n}">${I('rotate-ccw')}Làm lại</a>` : `<a class="btn sm" href="#/ielts/de/sua/${encodeURIComponent(r.id)}?cau=${w.n}">${I('rotate-ccw')}Làm lại</a>`}${open ? '' : `<button type="button" class="btn sm ghost" data-show="${w.n}">${I('eye')}Xem đáp án luôn</button>`}</div></div>
            ${open ? explainHtml(x, w.given, false) : ''}</article>`;
        }).join('');
        const full = r.part === null;
        const marks = {};
        C.ieltsOwnQs(test, r.part).forEach(q => { const bad = r.wrong.some(w => w.n === q.n); marks[q.n] = { ok: !bad, show: bad }; });
        const idxs = full ? test.parts.map((_, i) => i) : [r.part];
        const evOf = i => { const s = []; test.parts[i].groups.forEach(g => g.qs.forEach(q => (L ? q.ev.forEach(x => s.push(x)) : [q.ev, q.ev2].filter(Boolean).forEach(x => s.push(x))))); return s; };
        view.innerHTML = page(`${head(esc(C.ieltsRunName(r)), '', 'Kết quả · ' + viDate(r.day) + (r.mode === 'thi' ? ' · như thi thật' : ' · luyện'))}
          <div class="ly-score card"><div class="ly-score-n"><b>${r.raw}</b><span>/${r.total}</span></div><div class="ly-score-t">
            <p>${full ? (r.band === null ? 'Dưới mốc band 5 của bảng quy đổi.' : `Nếu là đề thật thì khoảng <b>band ${bt(r.band)}</b>.`) + ' Đây là ước lượng: đề tự soạn chưa được kiểm chuẩn độ khó.' : 'Một phần của đề nên không quy đổi ra band.'}</p>
            <p class="small muted">Làm trong ${fmtTime(r.seconds * 1000)} · ${types.map(x => esc(shortType(x.t)) + ' ' + x.ok + '/' + x.n).join(' · ')}</p></div></div>
          ${r.wrong.length ? `
          <div class="section-title">Vì sao mất điểm</div>
          <div class="card card-pad"><div class="ly-pats">${patList.map(p => { const d = C.ieltsFixDef(p); return `<div class="ly-pat"><b>${pats[p]} câu</b><div><span>${d ? esc(d.label) : p === 'blank' ? 'Bỏ trống' : 'Nhầm vị trí trên bản đồ'}</span><small>${d ? esc(d.tip) : p === 'blank' ? 'Chưa ghi gì. Đoán vẫn hơn bỏ trống vì IELTS không trừ điểm câu sai.' : 'Luyện thêm dạng bản đồ, theo lời chỉ đường từ điểm xuất phát.'}</small></div>${d ? `<a class="btn sm ghost" href="#/ielts/va-loi/${p}">Vá lỗi này</a>` : ''}</div>`; }).join('')}</div></div>
          <div class="section-title">Câu sai (${r.wrong.length})</div>
          <p class="ly-note">${pend.length ? `Làm lại trước rồi mới xem đáp án thì nhớ lâu hơn. Bấm Làm lại, web dẫn bạn tìm đúng chỗ trong bài.` : `Đã chữa hết. Làm lại đúng ${fixed}/${r.wrong.length} câu. Các câu này sẽ quay lại trong mục Ôn tập.`}</p>
          ${pend.length ? `<div class="row" style="margin-bottom:12px"><a class="btn primary" href="#/ielts/de/sua/${encodeURIComponent(r.id)}?cau=${pend[0].n}">${I('play')}Chữa ${pend.length} câu sai</a></div>` : ''}
          <div class="card">${rows}</div>` : `<div class="banner">${I('circle-check-big')}<span>Đúng hết. Chuyển sang dạng khác hoặc làm đề khó hơn.</span></div>`}
          <div class="section-title">${L ? 'Lời thoại và cả bài' : 'Bài đọc và cả bài'}</div>
          ${openAll || !pend.length ? idxs.map(i => `<details class="card ly-all" ${idxs.length === 1 ? 'open' : ''}><summary class="card-pad"><b>${secName(r.skill, i)}: ${esc(test.parts[i].title)}</b></summary><div class="ly-split is-res"><div class="ly-read">${L ? scriptHtml(test.parts[i], { ev: evOf(i) }) : passageHtml(test.parts[i], { ev: evOf(i) })}</div><div class="ly-ask">${test.parts[i].groups.map(g => groupHtml(g, { ans: r.answers, mark: marks, lock: true })).join('')}</div></div></details>`).join('') + '<p class="ly-note">Câu tô xanh là câu chứa đáp án. Bôi đen một từ để tra nghĩa và thêm vào sổ từ.</p>'
            : `<div class="card card-pad"><p>${L ? 'Lời thoại' : 'Bài đọc có tô câu đáp án'} để sau khi chữa xong câu sai, vì xem trước là lộ đáp án.</p><button type="button" class="btn sm ghost" data-all>${I('eye')}Mở luôn</button></div>`}
          <div class="row ly-foot"><a class="btn" href="${skHref(r.skill, 'kho')}">${I('list-checks')}Bài khác</a><a class="btn ghost" href="${skHref(r.skill)}">${I('chevron-left')}Về trang ${ten(r.skill)}</a></div>`, 'ly-page');
      };
      draw();
      view.onclick = e => {
        const s = e.target.closest('[data-show]');
        if (s) { shownOf(runId).add(Number(s.dataset.show)); const y = window.scrollY; draw(); window.scrollTo(0, y); return; }
        if (e.target.closest('[data-all]')) { openAll = true; const y = window.scrollY; draw(); window.scrollTo(0, y); return; }
        const v = e.target.closest('[data-ev]');
        if (v) { const x = partOfQ(test, Number(v.dataset.ev)); playLines(x.part, x.q.ev); return; }
        const vg = e.target.closest('[data-evg]');
        if (vg) { const x = partOfQ(test, Number(vg.dataset.evg)); playLines(x.part, groupLines(x.part, x.g)); return; }
        const l = e.target.closest('[data-line]');
        if (l) { const d = l.closest('details'); const i = full1(run) ? idxOfDetails(d) : run.part; playLines(test.parts[i], [Number(l.dataset.line)]); }
      };
    });
  }
  const full1 = r => r.part === null;
  const idxOfDetails = d => Array.from(view.querySelectorAll('details.ly-all')).indexOf(d);

  // ======================= CHỮA MỘT CÂU SAI THEO BƯỚC =======================
  // Nghe: Từ khóa → Nghe lại rồi trả lời → Nghe chép câu chứa đáp án → Vì sao
  // Đọc: Từ khóa → Tìm câu chứa đáp án → Trả lời lại → Vì sao
  // Lần trả lời đầu trong lúc chữa quyết định câu lên hộp hay về hộp 1.
  function viewRedo(runId) {
    const n = Number(routeQuery().get('cau'));
    const run = C.ieltsOwnFind(st(), runId);
    const w = run && run.wrong.find(x => x.n === n);
    if (!w) return notFound('Câu này không có trong lượt làm.', run ? '#/ielts/de/ket-qua/' + encodeURIComponent(runId) : '#/ielts/on-tap', 'Quay lại');
    return guard(async gone => {
      const test = await testOf(run.set);
      if (gone()) return;
      if (!test) return notFound('Đề này không còn trong kho tự soạn.', '#/ielts/on-tap', 'Về Ôn tập');
      onCleanup(stopMini);
      const x = partOfQ(test, n);
      const { part, g, q } = x;
      const L = run.skill === 'listening';
      const STEPS = L ? ['Từ khóa', 'Nghe lại', 'Nghe chép', 'Vì sao'] : ['Từ khóa', 'Tìm câu', 'Trả lời lại', 'Vì sao'];
      let step = 0, first = null, ans = {}, plays = 0, playing = '', chu = false, rate = 1, wrongNow = false, dict = null, dictText = '', dictPlays = 0, pick = '', tries = 0, found = false;
      const keys = new Set();
      const qText = g.type === 'mcq' || g.type === 'tfng' || g.type === 'ynng' || !g.body ? (q.q || '') : '';
      const lineText = () => { const l = (g.body || []).find(b => b.includes('{' + n + '}')) || q.q || ''; const i = l.indexOf('{' + n + '}'); if (i < 0) return l; const s0 = l.lastIndexOf('. ', i); const e0 = l.indexOf('. ', i); return l.slice(s0 < 0 ? 0 : s0 + 2, e0 < 0 ? undefined : e0 + 1).replace(/\{(\d+)\}/g, (_, m) => (Number(m) === n ? '______' : '…')); };
      const stem = (qText || lineText()).replace(/\{\d+\}/g, '______');
      const around = () => { const a = Math.max(0, Math.min(...q.ev) - 1), b = Math.min(part.lines.length - 1, Math.max(...q.ev) + 1); const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
      const playHtml = () => { const left = 3 - plays; return `${playing === 'nhom' ? `<button type="button" class="btn" data-a="stop">${I('square')}Dừng</button>` : `<button type="button" class="btn ${plays ? '' : 'primary'}" data-a="play" ${left <= 0 ? 'disabled' : ''}>${I('play')}${left > 0 ? 'Nghe từ đầu ' + groupName(g) + ' (còn ' + left + ' lần)' : 'Hết lượt nghe cả nhóm'}</button>`}${plays ? (playing === 'doan' ? `<button type="button" class="btn ghost" data-a="stop">${I('square')}Dừng</button>` : `<button type="button" class="btn ghost" data-a="near">${I('volume-2')}Chỉ đoạn có đáp án</button>`) : ''}${chuBtn()}<label class="ly-check"><input type="checkbox" data-a="slow" ${rate < 1 ? 'checked' : ''}> Chậm 0,85x</label>`; };
      // Chỉ vẽ lại hàng nút nghe: đang gõ đáp án dở mà băng hết thì con trỏ vẫn ở yên trong ô
      const paintPlay = () => { const el = view.querySelector('.ly-playrow'); if (el) el.innerHTML = playHtml(); };
      const listen = async (what, idx) => { playing = what; paintPlay(); const tk = listen.tk = {}; await playLines(part, idx, { rate }); if (listen.tk === tk && !gone()) { playing = ''; paintPlay(); } };
      const hush = () => { listen.tk = null; playing = ''; stopMini(); };
      // Nút hiện lời thoại có ở mọi bước ôn phần nghe, người học tự bấm khi cần
      const chuBtn = () => `<button type="button" class="btn" data-a="chu" aria-expanded="${chu}">${I('file-text')}${chu ? 'Ẩn lời thoại' : 'Hiện lời thoại'}</button>`;
      const chuBox = () => (chu ? `<div class="ly-chu-ds" tabindex="0" role="region" aria-label="Lời thoại">${scriptHtml(part, { ev: step === 3 ? q.ev : [], range: groupRange(part, g), name: groupName(g) })}</div>` : '');
      const chuTop = () => { const ds = view.querySelector('.ly-chu-ds'), h = ds && ds.querySelector(step === 3 ? '.is-ev' : '.ly-line-h'); if (h) ds.scrollTop = Math.max(0, h.offsetTop - 8); };
      // Câu để chép: câu chứa cụm đáp án trong dòng dẫn chứng; không có thì câu đầu của dòng
      const dictSrc = () => {
        const frag = C.ieltsNormSent((q.pair[1] || '').split('…')[0]);
        for (const i of q.ev) for (const s of sentences(part.lines[i][1])) if (frag && C.ieltsNormSent(s).includes(frag)) return { voice: part.voices[part.lines[i][0]], text: s };
        const i = q.ev[0];
        return { voice: part.voices[part.lines[i][0]], text: sentences(part.lines[i][1])[0] };
      };
      const skipFind = g.type === 'match-info';   // đoạn chính là đáp án: để người học tự tìm câu trong cả bài
      const evSet = [q.ev, q.ev2].filter(Boolean);
      const isEv = s => evSet.some(([l, i]) => l + i === s);
      const pend = () => { const r = C.ieltsOwnFind(st(), runId); return r.wrong.filter(y => !r.redo[y.n] && !shownOf(runId).has(y.n) && y.n !== n); };
      const record = ok => { if (first !== null) return; first = ok; put(C.ieltsOwnRedo(st(), runId, n, ok, today()), true); K.progress('on_tap_ie', 1); };
      const stepsHtml = () => `<ol class="ly-steps">${STEPS.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}" ${i === step ? 'aria-current="step"' : ''}><span>${i + 1}</span>${s}</li>`).join('')}</ol>`;
      const answerHtml = () => `${groupHtml(g, { ans, only: n })}<div class="row"><button type="button" class="btn primary" data-a="check">${I('check')}Kiểm tra</button>${wrongNow ? `<span class="badge bad">Chưa đúng</span>` : ''}</div>`;
      function render() {
        let b = '';
        if (step === 0) {
          const toks = stem.split(/(\s+)/).map((t, i) => (/^\s*$/.test(t) || /^_+/.test(t) ? esc(t) : `<button type="button" class="ly-tok${keys.has(i) ? ' on' : ''}" data-k="${i}">${esc(t)}</button>`)).join('');
          const gap = !optLetters(g, q);
          b = `<p>Bấm vào 1 tới 3 từ bạn sẽ dựa vào để ${L ? 'nghe' : 'tìm'} trong bài.${gap ? ' Đoán luôn chỗ trống cần loại từ gì: số, danh từ, tính từ hay động từ.' : ''}</p><div class="ly-stem">${toks}</div>${g.type === 'mcq' || (g.type === 'map' && g.box) ? `<ul class="ly-optlist">${(q.opts || g.box).map((o, i) => `<li><b>${letter(i)}</b>${esc(o)}</li>`).join('')}</ul>` : ''}${g.fig ? figOf(g.fig) : ''}${g.words ? `<p class="small muted">Giới hạn: ${g.words === 1 ? 'một từ' : g.words + ' từ'}${/NUMBER/i.test(g.ins) ? ' và/hoặc một số' : ''}.</p>` : ''}
            <div class="row"><button type="button" class="btn primary" data-a="next">${L ? 'Nghe lại' : 'Tìm trong bài'}${I('arrow-right')}</button></div>`;
        } else if (L && step === 1) {
          b = `<p>Nghe từ đầu ${groupName(g)}, tối đa 3 lần, rồi trả lời lại câu ${n}.${q.pair && g.type !== 'map' ? ` Chú ý chỗ nói về <b>${esc(q.pair[0])}</b>.` : ''}</p>
            <div class="row ly-playrow">${playHtml()}</div>${chuBox()}${answerHtml()}${wrongNow ? `<div class="row"><button type="button" class="btn" data-a="next">Nghe chép câu này${I('arrow-right')}</button></div>` : ''}`;
        } else if (L && step === 2) {
          b = `<p>${first ? 'Đúng rồi. ' : ''}Nghe câu chứa đáp án và gõ lại nguyên văn. Đây là cách tìm ra chữ nào tai bạn bỏ sót.</p>
            <div class="row"><button type="button" class="btn ${dictPlays ? '' : 'primary'}" data-a="dplay">${I('volume-2')}Nghe câu này</button><button type="button" class="btn ghost" data-a="dslow">Nghe chậm</button>${chuBtn()}</div>${chuBox()}
            <textarea class="input ly-dict" id="lyDict" rows="2" spellcheck="false" placeholder="Gõ câu bạn nghe được">${esc(dictText)}</textarea>
            ${dict ? `<div class="ly-diff">${dict.ops.map(o => (o.t === 'ok' ? `<span>${esc(o.w)}</span>` : o.t === 'sai' ? `<span class="sai"><s>${esc(o.typed)}</s> ${esc(o.w)}</span>` : o.t === 'thieu' ? `<span class="thieu">${esc(o.w)}</span>` : `<span class="thua"><s>${esc(o.typed)}</s></span>`)).join(' ')}</div><p class="small muted">Nghe đúng ${dict.ok}/${dict.total} chữ. Gạch dưới là chữ bạn bỏ sót.</p>` : ''}
            <div class="row">${dict ? (first ? `<button type="button" class="btn primary" data-a="next">Xem vì sao${I('arrow-right')}</button>` : '') : `<button type="button" class="btn primary" data-a="dcheck">${I('check')}So với câu gốc</button><button type="button" class="btn ghost" data-a="next">Bỏ qua bước này</button>`}</div>
            ${dict && !first ? `<p>Giờ trả lời lại câu hỏi:</p>${answerHtml()}<div class="row"><button type="button" class="btn ghost" data-a="next">Xem đáp án</button></div>` : ''}`;
        } else if (!L && step === 1) {
          b = `<p>${skipFind ? 'Tìm và bấm vào câu trong bài chứa thông tin này.' : 'Bấm vào câu trong bài mà bạn nghĩ chứa đáp án.'}</p><div class="ly-stem is-plain">${esc(stem)}</div>
            ${pick ? (found ? `<p class="ly-why ok">${I('check')}Đúng câu rồi.</p>` : `<p class="ly-why bad">${tries >= 2 ? `Câu cần tìm nằm ở đoạn ${esc(q.ev[0])}, web đã tô xanh.` : 'Chưa phải câu này.' + (skipFind ? '' : ' Gợi ý: xem đoạn ' + esc(q.ev[0]) + '.')}</p>`) : ''}
            <div class="row">${found || tries >= 2 ? `<button type="button" class="btn primary" data-a="next">Trả lời lại${I('arrow-right')}</button>` : `<button type="button" class="btn ghost" data-a="giveup">Chỉ cho tui</button>`}</div>`;
        } else if (!L && step === 2) {
          b = `<p>Đọc lại câu được tô rồi trả lời.</p>${answerHtml()}${wrongNow ? `<div class="row"><button type="button" class="btn" data-a="next">Xem vì sao${I('arrow-right')}</button></div>` : ''}`;
        } else {
          const nx = pend();
          b = `<p class="ly-verdict ${first ? 'ok' : 'bad'}">${I(first ? 'circle-check-big' : 'circle-x')}${first ? 'Làm lại đúng. Câu này sẽ quay lại sau vài ngày.' : first === null ? 'Bạn xem đáp án luôn. Câu này sẽ quay lại ngày mai.' : 'Vẫn chưa đúng ở lần đầu. Câu này sẽ quay lại ngày mai.'}</p>${explainHtml(x, w.given, false)}
            ${C.ieltsFixDef(w.pat) ? `<p class="ly-note">Web xếp câu này vào nhóm ${patLink(w.pat)}. Nhóm này có bài luyện riêng với câu mới.</p>` : ''}
            <div class="row">${nx.length ? `<a class="btn primary" href="#/ielts/de/sua/${encodeURIComponent(runId)}?cau=${nx[0].n}">Câu sai kế tiếp (${nx.length})${I('arrow-right')}</a>` : `<a class="btn primary" href="#/ielts/de/ket-qua/${encodeURIComponent(runId)}">${I('check')}Xong, về kết quả</a>`}${nx.length ? `<a class="btn ghost" href="#/ielts/de/ket-qua/${encodeURIComponent(runId)}">Về kết quả</a>` : ''}</div>`;
        }
        const side = !L ? `<div class="ly-read" id="lyPass">${passageHtml(part, { click: step === 1 && !found && tries < 2, pick: step === 1 ? pick : '', ev: step >= 2 || found || tries >= 2 ? evSet : [], noFacts: true })}</div>` : '';
        const keep = $('#lyPass') ? $('#lyPass').scrollTop : null;
        view.innerHTML = page(`${head('Chữa câu ' + n, '', esc(C.ieltsRunName(run)))}${stepsHtml()}
          <div class="${L ? 'ly-one' : 'ly-split'}">${side}<div class="ly-ask"><div class="card card-pad ly-step">${step < 3 ? `<p class="small muted">Lần trước bạn trả lời: ${esc(ansText(g, q, w.given))}</p>` : ''}${b}${L && step === 3 ? `<div class="row">${chuBtn()}</div>${chuBox()}` : ''}</div></div></div>`, L ? '' : 'ly-run is-read');
        if (chu) chuTop();
        if (keep !== null && $('#lyPass')) $('#lyPass').scrollTop = keep;
        if (!L && step >= 1 && (found || tries >= 2 || step >= 2)) { const ev = $('#lyPass .is-ev'); if (ev) { const box = $('#lyPass'); const dy = ev.getBoundingClientRect().top - box.getBoundingClientRect().top; if (box.scrollHeight > box.clientHeight && (dy < 0 || dy > box.clientHeight - 60)) box.scrollTop += dy - 80; } }
      }
      const readAns = () => { const el = view.querySelector('.ly-step [data-q="' + n + '"]'); if (!el) return ''; if (el.type === 'radio') { const c = view.querySelector('.ly-step input[name="q' + n + '"]:checked'); return c ? c.value : ''; } return el.value.trim(); };
      view.onchange = e => { if (e.target.dataset.a === 'slow') { rate = e.target.checked ? 0.85 : 1; if (mini) mini.rate(rate); } if (e.target.dataset.q) { ans[n] = readAns(); if (e.target.type === 'radio') view.querySelectorAll('.ly-step input[name="q' + n + '"]').forEach(y => y.closest('.ly-opt').classList.toggle('on', y.checked)); } };
      view.oninput = e => { if (e.target.id === 'lyDict') dictText = e.target.value; if (e.target.dataset.q) ans[n] = readAns(); };
      view.onclick = async e => {
        const k = e.target.closest('[data-k]');
        if (k) { const i = Number(k.dataset.k); if (keys.has(i)) keys.delete(i); else if (keys.size < 3) keys.add(i); k.classList.toggle('on', keys.has(i)); return; }
        const s = e.target.closest('[data-s]');
        if (s && step === 1 && !found && tries < 2) { pick = s.dataset.s.replace(':', ''); tries++; found = isEv(pick); render(); return; }
        const v = e.target.closest('[data-ev]');
        if (v) { hush(); playLines(part, q.ev); return; }
        if (e.target.closest('[data-evg]')) { hush(); playLines(part, groupLines(part, g)); return; }
        const ln = e.target.closest('[data-line]');
        if (ln) { hush(); paintPlay(); playLines(part, [Number(ln.dataset.line)], { rate }); return; }
        const b = e.target.closest('[data-a]');
        if (!b) return;
        const a = b.dataset.a;
        if (a === 'next') { hush(); wrongNow = false; if (L && step === 1 && first === null) return; step = Math.min(3, step + 1); if (step === 3 && first === null) record(false); render(); window.scrollTo(0, 0); }
        if (a === 'giveup') { tries = 2; render(); }
        if (a === 'play' && plays < 3) { plays++; return listen('nhom', groupLines(part, g)); }
        if (a === 'near') return listen('doan', around());
        if (a === 'stop') { hush(); return paintPlay(); }
        if (a === 'chu') { chu = !chu; const y = window.scrollY; render(); window.scrollTo(0, y); const c = view.querySelector('[data-a="chu"]'); if (c) c.focus({ preventScroll: true }); return; }
        if (a === 'dplay' || a === 'dslow') { dictPlays++; const d = dictSrc(); if (mini) mini.close(); mini = makePlayer([d], { rate: a === 'dslow' ? 0.8 : 1 }); mini.play(); }
        if (a === 'dcheck') { if (!dictText.trim()) return toast('Gõ câu bạn nghe được trước đã', 'bad'); dict = C.ieltsDictDiff(dictSrc().text, dictText); render(); }
        if (a === 'check') {
          const val = readAns();
          if (!val) return toast('Chọn hoặc gõ câu trả lời trước đã', 'bad');
          ans[n] = val;
          const ok = C.ieltsAnswerOk(val, q.a);
          record(ok);
          if (ok) { hush(); wrongNow = false; step = L && step === 1 ? 2 : 3; render(); if (step === 2) toast('Đúng rồi', 'ok'); } else { wrongNow = true; render(); }
        }
      };
      render();
    });
  }

  // ======================= ÔN TẬP CHUNG =======================
  // Gom mọi hộp ôn của khu IELTS theo kỹ năng: câu sai đề sách, đề tự soạn, nghe chép, luyện đọc, bài W/S, viết câu, phát âm
  function reviewGroups(ie, k) {
    const book = C.ieltsReviewList(ie, k);
    const own = C.ieltsOwnReviewList(ie, k);
    const ws = C.ieltsWSReviewList(ie, k);
    const bookBoxes = sk => C.srsBoxCounts(ie.attempts.filter(a => a.skill === sk).reduce((a, x) => a.concat((x.wrong || []).map(w => ie.review[C.ieltsReviewId(x.id, w.n)]).filter(Boolean)), []));
    const ownBoxes = sk => C.srsBoxCounts(Object.keys(ie.ownReview).filter(key => { const r = ie.ownRuns.find(x => x.id === key.split('#')[0]); return r && r.skill === sk; }).map(key => ie.ownReview[key]));
    const prefixed = (obj, pre) => C.srsBoxCounts(Object.keys(obj).filter(key => key.indexOf(pre) === 0).map(key => obj[key]));
    const add = (...xs) => xs.reduce((a, b) => a.map((v, i) => v + ((b && b[i]) || 0)), [0, 0, 0, 0, 0, 0]);
    const groups = [
      { skill: 'listening', items: book.filter(x => x.skill === 'listening').concat(own.filter(x => x.skill === 'listening'), C.ieltsNgheReviewList(ie, k).map(x => Object.assign({ sub: 'Nghe chép' }, x))), boxes: add(bookBoxes('listening'), ownBoxes('listening'), C.ieltsNgheBoxes(ie)) },
      { skill: 'reading', items: book.filter(x => x.skill === 'reading').concat(own.filter(x => x.skill === 'reading'), C.ieltsRReviewList(ie, k)), boxes: add(bookBoxes('reading'), ownBoxes('reading'), C.ieltsRBoxes(ie)) },
      { skill: 'writing', items: ws.filter(x => x.skill === 'writing').map(x => Object.assign({ sub: 'Viết lại đúng đề này' }, x)).concat(C.ieltsSentReviewList(ie, k).map(x => Object.assign({ sub: 'Viết câu' }, x))), boxes: add(prefixed(ie.wsReview, 'w:'), C.ieltsSentReviewBoxes(ie)) },
      { skill: 'speaking', items: ws.filter(x => x.skill === 'speaking').map(x => Object.assign({ sub: 'Nói lại đúng đề này' }, x)).concat(C.ieltsPronReviewList(ie, null, k).map(x => Object.assign({ title: 'Câu phát âm cần nói lại', sub: 'Phát âm', href: '#/ielts/phat-am/on' }, x))), boxes: add(prefixed(ie.wsReview, 's:'), C.ieltsPronBoxes(ie)) },
    ];
    // 22/12: bài học kỹ năng tới hạn đứng cùng kỹ năng của nó
    return groups.map(g => { const b = K.lessonReview ? K.lessonReview(g.skill, k) : null; return b ? Object.assign(g, { items: g.items.concat(b.items), boxes: add(g.boxes, b.boxes) }) : g; });
  }
  function viewReview() {
    const ie = st(), k = today();
    const groups = reviewGroups(ie, k);
    const total = groups.reduce((a, g) => a + g.items.length, 0);
    const fixDue = C.ieltsFixTodo(ie, k).filter(x => x.status === 'den-han' || x.status === 'tai-phat');
    const extra = K.extraReview();
    const step = K.dayStep ? K.dayStep('on_tap_ie') : null, left = step ? Math.min(total, Math.max(0, step.target - step.progress)) : 0;
    view.innerHTML = page(`${head('Ôn tập', total ? 'Làm đúng thì mục đó lên hộp cao, lâu sau mới hỏi lại; làm sai thì về hộp 1, mai hỏi lại.' : 'Hôm nay không còn mục nào tới hạn.')}
      ${total ? `<div class="ly-next"><div><b>${left ? 'Hôm nay ôn ' + left + ' mục' : 'Đã đủ phần hôm nay'}</b><span>${total} mục đang tới hạn, web mở lần lượt từng mục</span></div><a class="btn primary" href="#/on-tap/tiep-theo?khu=ielts">${I('play')}${left ? 'Bắt đầu' : 'Ôn thêm'}</a></div>` : ''}
      ${fixDue.length ? `<div class="section-title">${I('wrench')}Lỗi đến hạn kiểm lại</div><div class="card">${fixDue.map(x => `<a class="ly-row" href="#/ielts/va-loi/${x.id}"><div class="ly-row-t"><b>${esc(x.label)}</b><span>${x.status === 'den-han' ? 'Đạt rồi, giờ kiểm lại bằng 5 câu mới' : 'Đã vá nhưng bài mới lại sai'}</span></div><span class="badge ${FIX_ST[x.status][0]}">${FIX_ST[x.status][1]}</span><span class="chev">${I('chevron-right')}</span></a>`).join('')}</div>` : ''}
      ${groups.map(g => `<div class="ly-rv" style="--c:var(${SK[g.skill][1]})"><h2 class="ly-rv-h">${I(SK[g.skill][0])}${ten(g.skill)}<span class="small muted">${g.items.length ? g.items.length + ' mục' : 'không có mục nào'}</span></h2>
        ${g.items.length || g.boxes.some(Boolean) ? K.reviewSection({ bare: true, key: 'on-' + g.skill, items: g.items, boxes: g.boxes, desc: isLR(g.skill) ? 'Câu sai quay lại theo lịch.' : 'Bài chưa tới đích quay lại để làm lại đúng đề đó.', empty: 'Hôm nay không có mục nào.' }) : ''}</div>`).join('')}
      ${extra.length ? `<div class="section-title">${I('layers')}Từ vựng và ngữ pháp</div><div class="grid cols-2">${extra.map(x => `<a class="card card-pad ly-tool" href="${esc(x.href)}"><b>${esc(x.title)}${x.n ? `<span class="badge warn">${x.n}</span>` : ''}</b><span>${esc(x.sub)}</span></a>`).join('')}</div>` : ''}`, 'ly-page');
  }

  // ======================= SO HAI BẢN VIẾT =======================
  function writingRoots(ie) {
    const g = {};
    C.ieltsWSList(ie, 'writing').forEach(a => { const r = a.redoOf || a.id; (g[r] = g[r] || []).push(a); });
    return Object.keys(g).map(r => ({ root: r, list: g[r].sort((a, b) => a.t - b.t) })).filter(x => x.list.filter(a => a.result && C.ieltsIsBand(a.result.band)).length >= 2);
  }
  function compareListHtml() {
    const rows = writingRoots(st());
    return `<div class="section-title">${I('file-diff')}So bản trước với bản sau</div>${rows.length ? `<div class="card">${rows.map(x => {
      const gr = x.list.filter(a => a.result && C.ieltsIsBand(a.result.band));
      const a = gr[gr.length - 2], b = gr[gr.length - 1];
      return `<a class="ly-row" href="#/ielts/viet/so-sanh/${encodeURIComponent(x.root)}"><div class="ly-row-t"><b>${esc(C.ieltsWSLabel('writing', x.list[0]))}</b><span>${gr.length} bản đã chấm</span></div><span class="badge soft">${bt(a.result.band)} → ${bt(b.result.band)}</span><span class="chev">${I('chevron-right')}</span></a>`;
    }).join('')}</div>` : `<p class="ly-note">Viết lại một đề đã chấm (nút Viết lại trong bài, hoặc trong Ôn tập) thì web so hai bản: tiêu chí nào lên, lỗi nào đã hết, lỗi nào còn.</p>`}`;
  }
  function viewCompare(rootId) {
    const ie = st();
    const cmp = C.ieltsWSCompare(ie, 'writing', rootId);
    if (!cmp) return notFound('Không thấy bài viết này.', skHref('writing', 'chua'), 'Về trang Viết');
    const base = cmp.versions[0];
    if (!cmp.a) {
      view.innerHTML = page(`${head('So hai bản', 'Đề này mới có ' + cmp.graded.length + ' bản đã chấm. Cần hai bản đã chấm mới so được.', esc(C.ieltsWSLabel('writing', base)))}<a class="btn primary" href="#/ielts/writing/lai/${encodeURIComponent(base.id)}">${I('rotate-ccw')}Viết lại đề này</a>`, 'ly-page');
      return;
    }
    const d = (x, y) => (x === null || y === null ? '' : y > x ? `<span class="badge ok">+${y - x}</span>` : y < x ? `<span class="badge bad">${y - x}</span>` : '<span class="badge soft">giữ nguyên</span>');
    const errList = (xs, cls, empty) => (xs.length ? `<ul class="ly-ul">${xs.map(x => `<li><b>${esc(x.label || x.cat)}</b>${x.ex && x.ex.quote ? `: <s>${esc(x.ex.quote)}</s> → ${esc(x.ex.fix || '')}` : ''}</li>`).join('')}</ul>` : `<p class="small muted">${empty}</p>`);
    const wc = a => C.countWords(a.answer);
    view.innerHTML = page(`${head('So hai bản', 'Bản ' + (cmp.graded.length - 1) + ' và bản ' + cmp.graded.length + ' của cùng một đề. Band do AI ước lượng.', esc(C.ieltsWSLabel('writing', base)))}
      <div class="card ly-cmp"><div class="ly-cmp-r is-h"><span>Tiêu chí</span><span><a href="#/ielts/writing/bai/${encodeURIComponent(cmp.a.id)}">${viDate(cmp.a.day)}</a></span><span><a href="#/ielts/writing/bai/${encodeURIComponent(cmp.b.id)}">${viDate(cmp.b.day)}</a></span><span></span></div>
        ${cmp.crit.map(c => `<div class="ly-cmp-r"><span>${esc(c.label)}</span><b>${bt(c.a)}</b><b>${bt(c.b)}</b>${d(c.a, c.b)}</div>`).join('')}
        <div class="ly-cmp-r is-t"><span>Band</span><b>${bt(cmp.a.result.band)}</b><b>${bt(cmp.b.result.band)}</b>${d(Number(cmp.a.result.band), Number(cmp.b.result.band))}</div>
        <div class="ly-cmp-r"><span>Số chữ</span><span>${wc(cmp.a)}</span><span>${wc(cmp.b)}</span><span></span></div></div>
      ${cmp.errs ? `<div class="grid cols-3 ly-errs">
        <div class="card card-pad"><h3 class="ok">${I('circle-check-big')}Đã hết</h3>${errList(cmp.errs.fixed, 'ok', 'Chưa có nhóm lỗi nào biến mất.')}</div>
        <div class="card card-pad"><h3 class="bad">${I('rotate-ccw')}Vẫn còn</h3>${errList(cmp.errs.still, 'bad', 'Không còn nhóm lỗi cũ nào.')}</div>
        <div class="card card-pad"><h3>${I('circle-alert')}Mới xuất hiện</h3>${errList(cmp.errs.fresh, '', 'Không có nhóm lỗi mới.')}</div></div>` : ''}
      <div class="row ly-foot"><a class="btn primary" href="#/ielts/writing/lai/${encodeURIComponent(base.id)}">${I('rotate-ccw')}Viết lại lần nữa</a><a class="btn ghost" href="${skHref('writing', 'chua')}">${I('chevron-left')}Về Chữa và ôn</a></div>`, 'ly-page');
  }

  // ======================= VÁ LỖI HAY LẶP =======================
  const FIX_GROUPS = [['Cần làm ngay', ['tai-phat', 'den-han']], ['Đang lặp', ['lap', 'dang-va']], ['Chờ kiểm lại', ['cho-kiem']], ['Mới gặp, đang theo dõi', ['theo-doi']], ['Đã vá', ['da-va']]];
  const exHtml = e => (e.quote ? `<s>${esc(e.quote)}</s> → <b>${esc(e.fix || '')}</b>` : `bạn ghi <s>${esc(e.given || '(trống)')}</s>, đáp án <b>${esc(String(e.key).split('/').join(' / '))}</b>`);
  function viewFixBoard() {
    const ie = st(), k = today();
    const board = C.ieltsFixBoard(ie, k);
    const seen = new Set(board.map(x => x.id));
    const rest = C.IELTS_FIX.filter(x => !seen.has(x.id));
    const row = x => `<a class="ly-row" href="#/ielts/va-loi/${x.id}"><div class="ly-row-t"><b>${esc(x.label)}</b><span>${x.total} câu sai trong ${x.pieces} bài${x.last ? ', gần nhất ' + viDate(x.last) : ''}${x.examples[0] ? ' · ' + exHtml(x.examples[0]) : ''}</span></div><span class="ly-skills">${x.skills.map(s => `<i title="${ten(s)}" style="--c:var(${SK[s][1]})">${I(SK[s][0])}</i>`).join('')}</span><span class="badge ${FIX_ST[x.status][0]}">${FIX_ST[x.status][1]}</span><span class="chev">${I('chevron-right')}</span></a>`;
    const todo = C.ieltsFixTodo(ie, k), first = todo[0];
    view.innerHTML = page(`${head('Vá lỗi', 'Web xếp mọi câu sai trong bài bạn đã làm vào từng mẫu lỗi, rồi cho luyện bằng câu mới.')}
      ${first ? `<div class="ly-next"><div><b>${esc(first.label)}</b><span>${todo.length > 1 ? 'Mẫu lỗi cần vá trước, còn ' + (todo.length - 1) + ' mẫu nữa' : 'Mẫu lỗi cần vá'}</span></div><a class="btn primary" href="#/ielts/va-loi/${encodeURIComponent(first.id)}">${I('play')}Làm 5 câu</a></div>` : ''}
      ${board.length ? FIX_GROUPS.map(([t, sts]) => { const xs = board.filter(x => sts.includes(x.status)); return xs.length ? `<div class="section-title">${esc(t)}</div><div class="card">${xs.map(row).join('')}</div>` : ''; }).join('')
        : '<div class="card card-pad"><p>Chưa thấy mẫu lỗi nào. Làm một bài Nghe hoặc Đọc, hoặc nộp một bài Viết, Nói cho AI chấm, là web bắt đầu tìm.</p></div>'}
      <details class="pg-fold"><summary><h2>Luyện trước các mẫu lỗi khác</h2><span class="small muted">${rest.length} mẫu bạn chưa sai trong bài nào</span>${I('chevron-down')}</summary>
      <div class="card">${rest.map(x => `<a class="ly-row" href="#/ielts/va-loi/${x.id}"><div class="ly-row-t"><b>${esc(x.label)}</b><span>${esc(x.tip)}</span></div><span class="chev">${I('chevron-right')}</span></a>`).join('')}</div></details>
      <details class="pg-fold"><summary><h2>Vá lỗi chạy thế nào</h2>${I('chevron-down')}</summary><div class="ly-how"><ol>
        <li><b>Nhận ra.</b> Một mẫu lỗi thành "đang lặp" khi sai từ 3 câu, hoặc gặp ở 2 bài trong 6 bài gần nhất cùng kỹ năng.</li>
        <li><b>Luyện.</b> Mỗi vòng ${C.IELTS_FIX_ROUND} câu bạn chưa gặp. Đúng từ ${Math.round(C.IELTS_FIX_ROUND * C.IELTS_FIX_PASS)}/${C.IELTS_FIX_ROUND} là đạt.</li>
        <li><b>Kiểm lại.</b> ${C.IELTS_FIX_WAIT} ngày sau làm thêm ${C.IELTS_FIX_ROUND} câu mới khác. Đạt lần nữa mới tính là đã vá.</li>
        <li><b>Theo dõi.</b> Đã vá mà bài thật lại sai đúng kiểu đó thì chuyển thành "tái phát".</li></ol></div></details>`, 'ly-page');
  }
  // Người nói trong câu Vá lỗi: A nữ, B nam, C nữ, cùng giọng Anh (A Anh, B Mỹ trước đây nghe lệch nhau)
  const SAY_VOICE = { A: 'bf_emma', B: 'bm_george', C: 'bf_isabella' };
  let fixKeyOff = null;   // gỡ phím tắt của vòng Vá lỗi trước (bấm Làm vòng mới)
  function viewFix(id) {
    const def = C.ieltsFixDef(id);
    if (!def) return notFound('Không có mẫu lỗi này.', '#/ielts/va-loi', 'Về Vá lỗi');
    return guard(async gone => {
      const bank = (await banks()).find(b => b.id === id);
      if (gone()) return;
      if (!bank) return notFound('Mẫu lỗi này chưa có bài luyện.', '#/ielts/va-loi', 'Về Vá lỗi');
      const ie = st(), k = today();
      const row = C.ieltsFixBoard(ie, k).find(x => x.id === id) || null;
      const rec = ie.fix[id] || null;
      const left = bank.items.filter(x => !(rec && rec.seen && rec.seen[x.id] !== undefined)).length;
      const due = rec && rec.stage === 'cho-kiem' ? rec.due : '';
      const cta = row && row.status === 'den-han' ? 'Kiểm lại bằng 5 câu mới' : row && row.status === 'da-va' ? 'Luyện thêm' : due && due > k ? 'Luyện thêm (chưa tới hạn kiểm lại)' : 'Làm 5 câu';
      view.innerHTML = page(`${head(esc(def.label), esc(def.tip), 'Vá lỗi')}
        <div class="row ly-fix-st">${row ? `<span class="badge ${FIX_ST[row.status][0]}">${FIX_ST[row.status][1]}</span>` : '<span class="badge soft">chưa gặp trong bài</span>'}${due ? `<span class="small muted">Kiểm lại từ ${viDate(due)}</span>` : ''}<span class="small muted">Còn ${left}/${bank.items.length} câu chưa gặp</span></div>
        <div class="grid cols-2">
          <div class="card card-pad"><h3>Nhớ cách làm</h3><ul class="ly-ul">${bank.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>
          <div class="card card-pad"><h3>Lỗi của chính bạn</h3>${row && row.examples.length ? `<ul class="ly-ul">${row.examples.map(e => `<li>${exHtml(e)}${e.name ? ` <small class="muted">· ${e.href ? `<a href="${esc(e.href)}">${esc(e.name)}</a>` : esc(e.name)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="small muted">Chưa có câu sai nào thuộc mẫu này.</p>'}</div>
        </div>
        ${rec && rec.rounds && rec.rounds.length ? `<div class="section-title">Các vòng đã làm</div><div class="ly-rounds">${rec.rounds.slice(-8).map(r => `<span class="badge ${r.score / r.total >= C.IELTS_FIX_PASS ? 'ok' : 'warn'}" title="${viDate(r.day)}">${r.score}/${r.total}</span>`).join('')}</div>` : ''}
        <div class="row ly-foot"><button type="button" class="btn primary" data-go>${I('play')}${cta}</button><a class="btn ghost" href="#/ielts/va-loi">${I('chevron-left')}Về Vá lỗi</a></div>
        ${K.sourcesHtml(bank.sources, 'Quy tắc đối chiếu với')}`, 'ly-page');
      // Vòng này là 5 câu nào thì học từ của 5 câu đó trước
      const go = () => K.gate({ key: C.ieltsFixKey(st(), id), kind: 'va', id, name: def.label, href: '#/ielts/va-loi/' + encodeURIComponent(id) }, () => runFix(def, bank), { what: 'vòng này', href: '#/ielts/va-loi/' + encodeURIComponent(id), label: 'Xem lại cách làm' });
      view.onclick = e => { if (e.target.closest('[data-go]')) go(); };
    });
  }
  // Các câu của vòng kế tiếp, để quét từ trước khi làm (js/tu-truoc.js)
  async function fixItems(id) {
    const def = C.ieltsFixDef(id), bank = (await banks()).find(b => b.id === id);
    return def && bank ? C.ieltsFixPick(st(), id, bank.items, C.IELTS_FIX_ROUND, fixSkill(def)).items : [];
  }
  const fixSkill = def => (C.ieltsFixPieces(st()).filter(p => p.pats[def.id]).pop() || {}).skill || '';
  function runFix(def, bank) {
    const skill = fixSkill(def);
    const pick = C.ieltsFixPick(st(), def.id, bank.items, C.IELTS_FIX_ROUND, skill);
    const items = pick.items;
    const results = [];
    let i = 0, answered = false, ok = false, given = '', finished = null, autoAt = -1;
    onCleanup(stopMini);
    const say = it => it.say.map(l => ({ voice: SAY_VOICE[l[0]] || 'bf_emma', text: l[1] }));
    const NGHE_CHU = 'Câu tự đọc khi mở. Chữ hiện sau khi bạn trả lời.';
    const playSay = it => {
      if (mini) mini.close();
      mini = makePlayer(say(it), { onState: s => { const el = $('#fxNghe'); if (el && !answered) el.textContent = s.cho ? 'Đang chuẩn bị giọng đọc…' : NGHE_CHU; } });
      mini.play();
      // Soạn sẵn giọng của câu kế, sau khi đủ giọng câu này: máy bận thì một câu có khi mất hơn 10 giây
      const nx = items[items.indexOf(it) + 1];
      say(it).concat(nx && nx.say ? say(nx) : []).reduce((p, l) => p.then(() => K.fetchTts(C.listenTtsUrl(l.voice, l.text))), Promise.resolve()).catch(() => {});
    };
    const keyText = it => (it.k === 'mcq' ? it.opts[it.a] : it.k === 'fix' ? it.right[0] : String(it.a).split('/').join(' / '));
    function render() {
      if (finished) return renderEnd();
      const it = items[i];
      const ctl = it.k === 'mcq'
        ? `<div class="ly-opts">${it.opts.map((o, j) => `<label class="ly-opt${String(j) === given ? ' on' : ''}${answered ? (j === it.a ? ' is-ok' : String(j) === given ? ' is-bad' : '') : ''}"><input type="radio" name="fx" value="${j}" ${String(j) === given ? 'checked' : ''} ${answered ? 'disabled' : ''}><b>${letter(j)}</b><span>${esc(o)}</span></label>`).join('')}</div>`
        : it.k === 'fix'
          ? `<p class="ly-fix-q"><s>${esc(it.q)}</s></p><label class="small muted" for="fxIn">Viết lại cho đúng</label><textarea class="input" id="fxIn" rows="2" spellcheck="false" ${answered ? 'disabled' : ''}>${esc(given)}</textarea>`
          : `<p class="ly-fix-q">${esc(it.q).replace('___', `<input class="ly-in${answered ? (ok ? ' is-ok' : ' is-bad') : ''}" id="fxIn" value="${esc(given)}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Chỗ trống" ${answered ? 'disabled' : ''}>`)}</p>`;
      view.innerHTML = page(`${head(esc(def.label), '', 'Vá lỗi · câu ' + (i + 1) + '/' + items.length)}
        <div class="progress thin ly-prog"><i style="width:${Math.round(100 * i / items.length)}%"></i></div>
        ${pick.fresh ? '' : `<div class="banner warn">${I('info')}<span>Ngân hàng hết câu mới nên vòng này có câu bạn đã gặp. Điểm vẫn tính nhưng kém tin cậy hơn.</span></div>`}
        <div class="card card-pad ly-step">
          ${it.say ? `<div class="row"><button type="button" class="btn ${answered ? 'ghost' : 'primary'}" data-a="say">${I('volume-2')}Nghe lại</button><span class="small muted" id="fxNghe" aria-live="polite">${answered ? 'Lời nói hiện bên dưới' : NGHE_CHU}</span></div>` : ''}
          ${it.ctx ? `<blockquote class="ly-ctxq">${esc(it.ctx)}</blockquote>` : ''}
          ${it.k === 'mcq' ? `<p class="ly-fix-q">${esc(it.q)}</p>` : ''}${ctl}
          ${answered ? `<div class="ly-exp"><p class="ly-verdict ${ok ? 'ok' : 'bad'}">${I(ok ? 'circle-check-big' : 'circle-x')}${ok ? 'Đúng' : 'Chưa đúng. Đáp án: <b>' + esc(keyText(it)) + '</b>'}</p>${it.say ? `<blockquote>${it.say.map(l => esc(l[1])).join('<br>')}</blockquote>` : ''}<p class="ly-why"><b>Vì sao:</b> ${esc(it.why)}</p></div>` : ''}
          <div class="row">${answered ? `<button type="button" class="btn primary" data-a="next">${i < items.length - 1 ? 'Câu tiếp' : 'Xem kết quả'}${I('arrow-right')}</button>` : `<button type="button" class="btn primary" data-a="check">${I('check')}Kiểm tra</button>`}<span class="small muted ly-keys">${keysHint(it)}</span></div>
        </div>`, 'ly-page');
      const inp = $('#fxIn');
      if (inp && !answered) inp.focus();
      // Nghe liên tục: mỗi câu mới tự đọc một lần (bấm Làm hoặc Enter là thao tác của người học nên trình duyệt cho phát)
      if (it.say && !answered && autoAt !== i) { autoAt = i; playSay(it); }
    }
    function keysHint(it) {
      if (answered) return `<kbd>Enter</kbd> ${i < items.length - 1 ? 'sang câu tiếp' : 'xem kết quả'}`;
      const pickKeys = it.k === 'mcq' ? `<kbd>1</kbd>–<kbd>${it.opts.length}</kbd> chọn · ` : '';
      return pickKeys + '<kbd>Enter</kbd> kiểm tra' + (it.say ? (it.k === 'mcq' ? ' (chưa chọn thì nghe lại)' : ' (chưa gõ thì nghe lại)') : '') + (it.k === 'fix' ? ' · <kbd>Shift</kbd>+<kbd>Enter</kbd> xuống dòng' : '');
    }
    function renderEnd() {
      const r = finished;
      const msg = r.stage === 'da-va' ? 'Đạt cả lần kiểm lại. Lỗi này tính là đã vá; web vẫn theo dõi các bài sau.'
        : r.stage === 'cho-kiem' ? (r.pass ? `Đạt. Ngày ${viDate(r.due)} web hỏi lại bằng ${C.IELTS_FIX_ROUND} câu mới để chắc là bạn nhớ.` : 'Chưa đạt vòng này nhưng lần kiểm lại vẫn giữ hẹn cũ.')
          : `Chưa đạt: cần đúng ${Math.round(C.IELTS_FIX_ROUND * C.IELTS_FIX_PASS)}/${C.IELTS_FIX_ROUND}. Đọc lại quy tắc rồi làm vòng mới.`;
      view.innerHTML = page(`${head(esc(def.label), '', 'Vá lỗi · kết quả')}
        <div class="ly-score card"><div class="ly-score-n"><b>${r.score}</b><span>/${r.total}</span></div><div class="ly-score-t"><p>${msg}</p></div></div>
        <div class="card">${results.map((x, j) => `<div class="ly-row"><div class="ly-row-t"><b>${esc(items[j].q.replace('___', '…'))}</b><span>${x.ok ? 'đúng' : 'đáp án: ' + esc(keyText(items[j]))}</span></div><span class="badge ${x.ok ? 'ok' : 'bad'}">${x.ok ? 'đúng' : 'sai'}</span></div>`).join('')}</div>
        <div class="row ly-foot">${r.pass ? '' : `<button type="button" class="btn primary" data-a="again">${I('rotate-ccw')}Làm vòng mới</button>`}<a class="btn ${r.pass ? 'primary' : 'ghost'}" href="#/ielts/va-loi">${I('wrench')}Về Vá lỗi</a></div>`, 'ly-page');
    }
    const readGiven = () => { const it = items[i]; if (it.k === 'mcq') { const c = view.querySelector('input[name="fx"]:checked'); return c ? c.value : ''; } const el = $('#fxIn'); return el ? el.value.trim() : ''; };
    view.onchange = e => { if (e.target.name === 'fx') { given = e.target.value; view.querySelectorAll('.ly-opt').forEach(x => x.classList.toggle('on', x.querySelector('input').checked)); } };
    view.oninput = e => { if (e.target.id === 'fxIn') given = e.target.value; };
    const pickOpt = n => {
      const r = view.querySelectorAll('input[name="fx"]')[n];
      if (!r || r.disabled) return;
      r.checked = true;
      given = String(n);
      view.querySelectorAll('.ly-opt').forEach(x => x.classList.toggle('on', x.querySelector('input').checked));
    };
    // Bàn phím: Enter nghe lại (chưa trả lời) → kiểm tra → sang câu tiếp; 1–4 hoặc A–D chọn đáp án trắc nghiệm
    function onKey(e) {
      if (finished || e.ctrlKey || e.metaKey || e.altKey || !view.querySelector('.ly-step')) return;
      const it = items[i];
      const tg = e.target && e.target.tagName;
      const typing = tg === 'TEXTAREA' || (tg === 'INPUT' && e.target.type !== 'radio' && e.target.type !== 'checkbox');
      if (e.key === 'Enter') {
        if (tg === 'TEXTAREA' && e.shiftKey) return;
        if (tg === 'A') return;
        e.preventDefault();   // chặn cả cú bấm mặc định của nút đang được chọn để không làm hai việc
        if (answered) return act('next');
        if (readGiven()) return act('check');
        if (it.say) return playSay(it);
        return toast('Trả lời trước đã', 'bad');
      }
      if (!answered && !typing && it.k === 'mcq') {
        const n = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : /^[a-z]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
        if (n >= 0 && n < it.opts.length) { e.preventDefault(); pickOpt(n); }
      }
    }
    if (fixKeyOff) fixKeyOff();
    document.addEventListener('keydown', onKey);
    fixKeyOff = () => { document.removeEventListener('keydown', onKey); fixKeyOff = null; };
    onCleanup(() => { if (fixKeyOff) fixKeyOff(); });
    view.onkeydown = null;
    view.onclick = e => {
      const b = e.target.closest('[data-a]');
      if (b) act(b.dataset.a);
    };
    function act(a) {
      if (a === 'say') return playSay(items[i]);
      if (a === 'again') return runFix(def, bank);
      if (a === 'check') {
        given = readGiven();
        if (!given) return toast('Trả lời trước đã', 'bad');
        ok = C.ieltsFixAnswerOk(items[i], given);
        answered = true;
        results.push({ id: items[i].id, ok });
        render();
      }
      if (a === 'next') {
        stopMini();
        i++; answered = false; ok = false; given = '';
        if (i >= items.length) {
          const r = C.ieltsFixRecord(st(), def.id, results, today());
          put(r.ielts, true);
          K.gain(r.pass ? 15 : 8, 'vá lỗi ' + def.label);
          K.progress('on_tap_ie', 1);
          K.progress('ielts_va', 1);
          finished = r;
        }
        render();
        window.scrollTo(0, 0);
      }
    }
    render();
  }

  // ======================= VIẾT CÓ HƯỚNG DẪN =======================
  const W_CHECK = {
    1: ['Câu mở đầu nói hình cho biết gì, không chép nguyên đề', 'Có overview nêu hai, ba đặc điểm chính', 'Thân bài có số liệu cụ thể và có so sánh', 'Không nêu ý kiến hay lý do riêng của bạn', 'Từ 150 chữ trở lên'],
    map: ['Câu mở đầu nói bản đồ vẽ nơi nào, năm nào, không chép nguyên đề', 'Có overview nêu những thay đổi lớn nhất', 'Thân bài nói rõ cái gì mất, thêm, giữ nguyên và nằm ở đâu', 'Không nêu ý kiến hay lý do riêng của bạn', 'Từ 150 chữ trở lên'],
    process: ['Câu mở đầu nói sơ đồ cho biết gì, không chép nguyên đề', 'Có overview nêu số giai đoạn, bước đầu và bước cuối', 'Thân bài đủ các bước, đúng thứ tự, có con số trong hình', 'Không nêu ý kiến hay lý do riêng của bạn', 'Từ 150 chữ trở lên'],
    2: ['Mở bài nêu rõ quan điểm hoặc hướng trả lời', 'Trả lời đủ mọi phần của câu hỏi', 'Mỗi đoạn thân bài có một ý chính ngay câu đầu', 'Mỗi ý có giải thích hoặc ví dụ', 'Kết bài nhắc lại quan điểm, không thêm ý mới', 'Từ 250 chữ trở lên'],
  };
  const W_SRC = [{ label: 'ielts.org: Writing band descriptors', url: 'https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-band-descriptors.pdf' }, { label: 'ielts.org: định dạng bài Writing', url: 'https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing' }];
  const guideHas = g => C.ieltsGuideStarted(g);
  // Task 1 có hướng dẫn đi theo một đề trong sách của người học: lời đề do AI đọc từ trang PDF (đọc một lần rồi nhớ), hình là hình
  // gốc cắt từ trang đó. Trả về bài đã có đủ lời đề, hoặc null khi đã hiện lý do chưa mở được.
  async function guideFromBook(p, gone) {
    const say = html => { view.innerHTML = page(`${head(esc(p.topic), '', 'Viết có hướng dẫn · Task 1 · ' + esc(wTypeL(1, p.type)))}${html}`); };
    const wait = msg => say(`<div class="card card-pad center-col"><div class="spinner"></div><p class="small muted">${esc(msg)}</p></div>`);
    const find = books => C.ieltsBookWSList(st(), 'writing', books).find(x => x.ref === p.book) || null;
    wait('Đang mở đề trong sách…');
    let x = find();
    if (!x) x = find(await K.scan().catch(() => undefined));
    if (gone()) return null;
    if (!x) {
      say(`<div class="banner">${I('file-text')}<span>Bài này đi theo đề ${esc(p.bookName)}. Thư mục sách trên máy chưa có file đó.</span><a class="btn sm" href="#/ielts/thu-vien">Mở Thư viện</a><a class="btn sm ghost" href="${skHref('writing', 'kho')}">Chọn bài khác</a></div>`);
      return null;
    }
    let it = (await wsRead())[p.book];
    if (gone()) return null;
    if (!it || !it.w1) {
      wait('AI đang đọc lời đề từ trang sách, ' + K.aiCho('ws') + '. Lần sau mở là có ngay.');
      try {
        it = (await K.apiAI('/ielts/book-read', 'POST', { kind: 'ws', cacheKey: x.ref, pdf: x.wsPdf, page: x.wsPage || 0, pageTo: x.pageTo || 0, name: x.name, has: x.has })).item;
        if (!it || !it.w1) throw new Error('trang này không có đề Task 1');
      } catch (e) {
        if (gone()) return null;
        say(`<div class="banner bad">${I('circle-x')}<span>AI chưa đọc được lời đề: ${esc(String(e.message).replace(/\.+$/, ''))}.</span><button type="button" class="btn sm" data-a="again">${I('rotate-ccw')}Thử lại</button></div>${K.pdfToggle('lyGuidePdf', 'Xem trang sách', x.wsPdf, x.wsPage || 1, 620)}`);
        view.onclick = ev => { if (K.pdfClick(ev)) return; if (ev.target.closest('[data-a="again"]')) viewGuide(p.id); };
        return null;
      }
    }
    if (gone()) return null;
    return Object.assign({}, p, { prompt: String(it.w1.prompt || ''), att: { source: 'book', topic: x.name, bookRef: x.ref, bookPdf: x.wsPdf, bookPage: x.wsPage || 0, samplePdf: x.samplePdf || '', samplePage: x.samplePage || 0, dataNote: [it.w1.visual, it.w1.data].filter(Boolean).join(': ') } });
  }
  function viewGuide(id) {
    return guard(async gone => {
      const ws = await wsData();
      if (gone()) return;
      const own = ws.writing.find(x => x.id === id);
      if (!own) return notFound('Không có bài này trong kho có hướng dẫn.', skHref('writing', 'kho'), 'Về kho đề');
      const g0 = st().wGuide;
      if (g0 && g0.id !== id && guideHas(g0) && !confirm('Bạn đang viết dở bài có hướng dẫn "' + g0.topic + '". Mở đề này thì bài dở sẽ mất. Vẫn mở?')) { location.hash = '#/ielts/viet/huong-dan/' + encodeURIComponent(g0.id); return; }
      const p = own.book ? await guideFromBook(own, gone) : own;
      if (!p || gone()) return;
      const open = () => {
        let g = st().wGuide;
        if (!g || g.id !== id) {
          // Chỉ lưu bài khi bạn gõ chữ hoặc chuyển bước; mở xem đề thì chưa thành bài dở
          if (g) put(Object.assign({}, st(), { wGuide: null }), true);
          g = { id, task: p.task, type: p.type, topic: p.topic, prompt: p.prompt, step: 0, mine: '', shown: false, pick: [], own: '', outline: {}, paras: {}, checks: {}, startedAt: Date.now() };
        }
        runGuide(p, C.ieltsGuideFrames(ws.frames, p), g);
      };
      const g1 = st().wGuide, href = '#/ielts/viet/huong-dan/' + encodeURIComponent(id);
      if (g1 && g1.id === id && guideHas(g1)) return open();   // đang viết dở thì vào thẳng
      K.gate({ key: 'viet:' + id, kind: 'ws', skill: 'writing', name: C.IELTS_W_TASKS[p.task].label + ': ' + p.topic, href, texts: [{ t: C.preJsonText([p.prompt, p.ideas, p.key, (p.att || {}).dataNote]) }] }, open, { what: 'đề này', back: href, href: skHref('writing', 'kho'), label: 'Về kho đề' });
    });
  }
  function runGuide(p, frames, g0) {
    const g = Object.assign({}, g0, { outline: Object.assign({}, g0.outline), paras: Object.assign({}, g0.paras), checks: Object.assign({}, g0.checks), pick: (g0.pick || []).slice() });
    const T1 = p.task === 1;
    const STEPS = ['Hiểu đề', T1 ? 'Đặc điểm chính' : 'Tìm ý', 'Dàn ý', 'Viết từng đoạn', 'Tự soát'];
    let saveT = null, sent = false;
    const persist = now => { clearTimeout(saveT); saveT = null; if (sent) return; put(Object.assign({}, st(), { wGuide: g }), now); };
    const later = () => { clearTimeout(saveT); saveT = setTimeout(() => persist(), 900); };
    K.beforeFlush(() => { if (saveT) persist(); });
    onCleanup(() => { if (saveT) persist(true); });
    const essay = () => frames.map((_, i) => String(g.paras[i] || '').trim()).filter(Boolean).join('\n\n');
    const wc = () => C.ieltsWordCheck(essay(), p.task);
    const att = p.att || { source: 'tu-soan', topic: p.topic, dataNote: '' };
    // Khung đề dựng một lần, đổi bước vẫn giữ nguyên để hình trong sách không phải tải lại
    const box = document.createElement('div');
    box.className = 'card card-pad ly-wprompt';
    box.innerHTML = K.wPromptHtml(Object.assign({ task: p.task, type: p.type, prompt: p.prompt }, att)) + (att.bookPdf ? `<div style="margin-top:10px">${K.pdfToggle('lyGuidePdf', 'Xem cả trang trong sách', att.bookPdf, att.bookPage || 0, 480)}</div>` : '');
    function stepBody() {
      if (g.step === 0) return `<p>Đọc đề, rồi viết một hai câu: đề hỏi gì, cần trả lời những phần nào. Viết tiếng Việt cũng được.</p>
        <textarea class="input" data-f="mine" rows="3" placeholder="Đề hỏi…">${esc(g.mine)}</textarea>
        ${g.shown ? `<div class="ly-exp"><p><b>Đề này hỏi:</b></p><ul class="ly-ul">${p.ask.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="ly-why bad"><b>Dễ sai:</b> ${esc(p.trap)}</p></div>` : `<div class="row"><button type="button" class="btn" data-a="show">${I('eye')}So với gợi ý</button></div>`}`;
      if (g.step === 1 && T1) return `<p>Nhìn cả hình trước khi nhìn từng ${p.type === 'map' ? 'chỗ' : p.type === 'process' ? 'bước' : 'số'}. Hai, ba đặc điểm lớn nhất là gì? Đây sẽ là câu overview.</p>
        <textarea class="input" data-f="own" rows="3" placeholder="Đặc điểm lớn nhất…">${esc(g.own)}</textarea>
        ${g.shownKey ? `<div class="ly-exp"><p><b>Đặc điểm nên có trong overview:</b></p><ul class="ly-ul">${(p.key || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : `<div class="row"><button type="button" class="btn" data-a="showkey">${I('eye')}So với gợi ý</button></div>`}`;
      if (g.step === 1) return `<p>Chọn 2–3 ý bạn có thể giải thích và cho ví dụ, hoặc tự viết ý của bạn. Ý dễ phát triển tốt hơn ý nghe hay mà không biết nói gì thêm.</p>
        <div class="ly-ideas">${p.ideas.map((x, i) => `<label class="ly-idea${g.pick.includes(i) ? ' on' : ''}"><input type="checkbox" data-pick="${i}" ${g.pick.includes(i) ? 'checked' : ''}><span class="badge soft">${esc(x[0])}</span><span><b lang="en">${esc(x[1])}</b><small>${esc(x[2])}</small></span></label>`).join('')}</div>
        <label class="small muted" for="lyOwn">Ý của bạn</label><textarea class="input" id="lyOwn" data-f="own" rows="2">${esc(g.own)}</textarea>`;
      if (g.step === 2) return `<p>Mỗi đoạn một dòng: đoạn đó nói gì. Chưa cần câu hoàn chỉnh.</p>
        ${!T1 && g.pick.length ? `<p class="small muted">Ý đã chọn: ${g.pick.map(i => esc(p.ideas[i][1])).join(' · ')}</p>` : ''}
        <div class="ly-outline">${frames.map((f, i) => `<label><b>${esc(f[0])}</b><small>${esc(f[1])}</small><input class="input" data-o="${i}" value="${esc(g.outline[i] || '')}" spellcheck="false"></label>`).join('')}</div>`;
      if (g.step === 3) { const w = wc(); return `<p>Viết từng đoạn theo dàn ý. Không cần viết liền một mạch: xong đoạn nào thì sang đoạn đó.</p>
        <div class="ly-paras">${frames.map((f, i) => `<label class="ly-para"><span><b>${esc(f[0])}</b>${g.outline[i] ? ` <small class="muted">· ${esc(g.outline[i])}</small>` : ''}</span><small>${esc(f[1])}</small><textarea class="input" data-p="${i}" rows="${i === 0 || i === frames.length - 1 ? 3 : 5}" spellcheck="false">${esc(g.paras[i] || '')}</textarea></label>`).join('')}</div>
        <p class="small muted" id="lyWc">Đang có <b>${w.words}</b>/${w.min} chữ.</p>`; }
      const w = wc();
      const list = (T1 && W_CHECK[p.type]) || W_CHECK[p.task];
      return `<p>Đọc lại cả bài và tick từng ý. Ý nào chưa đạt thì quay lại bước Viết từng đoạn để sửa.</p>
        <div class="ly-checks">${list.map((c, i) => `<label class="ly-check"><input type="checkbox" data-c="${i}" ${g.checks[i] ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>
        <p class="small muted">Bài đang có ${w.words}/${w.min} chữ.${w.ok ? '' : ' Thiếu chữ bị trừ điểm Task Achievement hoặc Task Response.'}</p>
        <details class="card card-pad"><summary>Xem cả bài</summary><div class="ly-essay">${essay().split('\n\n').map(x => `<p>${esc(x)}</p>`).join('') || '<p class="muted">Chưa viết đoạn nào.</p>'}</div></details>
        <div class="row"><button type="button" class="btn primary" data-a="submit">${I('send')}Nộp để AI chấm</button></div>
        <p class="ly-note">Bài viết có hướng dẫn vẫn được chấm như bài thường, nhưng band thường cao hơn khi tự viết trong ${T1 ? 20 : 40} phút. Band do AI ước lượng theo band descriptors.</p>
        ${K.sourcesHtml(W_SRC, 'Danh sách soát dựa trên')}`;
    }
    function render() {
      const keep = window.scrollY;
      const steps = STEPS.map((s, i) => `<li class="${i === g.step ? 'on' : i < g.step ? 'done' : ''}"><button type="button" data-step="${i}"><span>${i + 1}</span>${s}</button></li>`).join('');
      const body = `${stepBody()}
          <div class="row ly-foot">${g.step > 0 ? `<button type="button" class="btn ghost" data-step="${g.step - 1}">${I('chevron-left')}Bước trước</button>` : ''}${g.step < 4 ? `<button type="button" class="btn primary" data-step="${g.step + 1}">${STEPS[g.step + 1]}${I('arrow-right')}</button>` : ''}<span class="spacer"></span><button type="button" class="btn ghost sm" data-a="drop">${I('trash-2')}Bỏ bài này</button></div>`;
      // Khung đề còn trên trang thì chỉ thay phần bước: gỡ ra gắn lại là trang PDF trong khung phải tải lại từ đầu
      if (view.contains(box)) {
        view.querySelector('.ly-steps').innerHTML = steps;
        view.querySelector('.ly-step').innerHTML = body;
      } else {
        view.innerHTML = page(`${head(esc(p.topic), '', 'Viết có hướng dẫn · Task ' + p.task + ' · ' + esc(wTypeL(p.task, p.type)))}
        <ol class="ly-steps">${steps}</ol>
        <div class="ly-guide"><div id="lyDe"></div><div class="card card-pad ly-step">${body}</div></div>`, 'ly-page');
        $('#lyDe').replaceWith(box);
      }
      if (keep) window.scrollTo(0, keep);
    }
    view.oninput = e => {
      const t = e.target;
      if (t.dataset.f) { g[t.dataset.f] = t.value; later(); }
      if (t.dataset.o !== undefined) { g.outline[t.dataset.o] = t.value; later(); }
      if (t.dataset.p !== undefined) { g.paras[t.dataset.p] = t.value; later(); const w = wc(); const el = $('#lyWc'); if (el) el.innerHTML = 'Đang có <b>' + w.words + '</b>/' + w.min + ' chữ.'; }
    };
    view.onchange = e => {
      const t = e.target;
      if (t.dataset.pick !== undefined) { const i = Number(t.dataset.pick); g.pick = t.checked ? g.pick.concat([i]) : g.pick.filter(x => x !== i); t.closest('.ly-idea').classList.toggle('on', t.checked); later(); }
      if (t.dataset.c !== undefined) { g.checks[t.dataset.c] = t.checked; later(); }
    };
    view.onclick = e => {
      if (K.pdfClick(e)) return;
      const s = e.target.closest('[data-step]');
      if (s) { g.step = Math.max(0, Math.min(4, Number(s.dataset.step))); persist(); render(); window.scrollTo(0, 0); return; }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'show') { g.shown = true; persist(); render(); }
      if (a === 'showkey') { g.shownKey = true; persist(); render(); }
      if (a === 'drop' && confirm('Bỏ bài đang viết? Chữ đã gõ sẽ mất.')) { sent = true; clearTimeout(saveT); put(Object.assign({}, st(), { wGuide: null }), true); location.hash = skHref('writing'); }
      if (a === 'submit') {
        const w = wc();
        if (w.words < 30) return toast('Bài còn ngắn quá, viết thêm rồi nộp nhé', 'bad');
        if (!w.ok && !confirm('Bài mới ' + w.words + ' chữ, thiếu ' + w.short + ' chữ so với tối thiểu ' + w.min + '. Vẫn nộp?')) return;
        sent = true;
        clearTimeout(saveT);
        const now = Date.now();
        K.submitWriting(Object.assign({ id: K.uid(), t: now, task: p.task, type: p.type, prompt: p.prompt, charts: [], answer: essay(), seconds: Math.max(1, Math.round((now - (g.startedAt || now)) / 1000)), redoOf: null, own: p.id, guided: true }, att));
      }
    };
    render();
  }

  // ======================= NÓI TỪNG CÂU =======================
  const sayKey = (setId, part, i) => setId + ':' + part + ':' + i;
  function viewSay(setId) {
    const q = routeQuery();
    const part = [1, 2, 3].includes(Number(q.get('part'))) ? Number(q.get('part')) : 1;
    return guard(async gone => {
      const ws = await wsData();
      if (gone()) return;
      const set = ws.speaking.find(x => x.id === setId);
      if (!set) return notFound('Không có bộ câu hỏi này.', skHref('speaking', 'kho'), 'Về kho đề');
      const list = part === 1 ? set.part1.questions : part === 2 ? [{ q: set.part2.title, ideas: set.part2.ideas, use: set.part2.use }] : set.part3;
      const said = i => st().sOne.find(x => x.id === sayKey(setId, part, i)) || null;
      const want = Number(q.get('cau'));
      const firstNew = list.findIndex((_, i) => !said(i));
      const open = () => runSay(set, part, list, Number.isInteger(want) && want >= 0 && want < list.length ? want : Math.max(0, firstNew), said);
      if (list.some((_, i) => said(i))) return open();   // đang nói dở bộ này
      const href = '#/ielts/noi/cau/' + encodeURIComponent(setId) + '?part=' + part;
      K.gate({ key: 'noi:' + setId + '#' + part, kind: 'noi', skill: 'speaking', name: C.IELTS_S_PARTS[part].label + ': ' + (part === 1 ? set.part1.theme : set.topic), href, texts: [{ t: C.preJsonText(part === 2 ? set.part2 : list), an: true }] }, open, { what: 'phần nói này', back: href, href: skHref('speaking', 'kho'), label: 'Về kho đề' });
    });
  }
  function runSay(set, part, list, qi, said) {
    const P = C.IELTS_S_PARTS[part];
    const cue = part === 2 ? { title: set.part2.title, points: set.part2.points, explain: set.part2.explain } : null;
    let hint = false, rec = null, live = false, text = '', t0 = 0, seconds = 0, busy = false, err = '', fb = null, prep = 0, notes = '';
    const ie0 = said(qi);
    const tries = () => ((said(qi) || {}).tries || []);
    if (ie0 && ie0.tries.length) { const last = ie0.tries[ie0.tries.length - 1]; fb = last.fb; text = last.text; seconds = last.seconds; }
    let dead = false;   // đã rời trang: AI trả lời hay máy ngừng nghe muộn thì chỉ lưu, không vẽ đè lên trang đang xem
    onCleanup(() => { dead = true; if (rec) rec.stop(); stopMini(); });
    const qq = list[qi];
    const sayQ = () => { if (mini) mini.close(); mini = makePlayer([{ voice: 'bf_emma', text: part === 2 ? cue.title + ' You should say: ' + cue.points.join(', ') + ', ' + cue.explain : qq.q }], {}); mini.play(); };
    const fbHtml = f => {
      if (!f) return '';
      const p0 = (f.parts && f.parts[0]) || {};
      return `<div class="ly-exp ly-sfb">
        ${p0.comment_vi ? `<p>${esc(p0.comment_vi)}</p>` : ''}${p0.extend_vi ? `<p class="ly-why"><b>Nói thêm:</b> ${esc(p0.extend_vi)}</p>` : ''}
        ${(f.must_fix || []).length ? `<div><b>Sửa ngay</b><ul class="ly-ul">${f.must_fix.map(x => `<li><s>${esc(x.quote)}</s> → <b>${esc(x.fix)}</b>${x.why_vi ? ` <small class="muted">${esc(x.why_vi)}</small>` : ''}</li>`).join('')}</ul></div>` : ''}
        ${f.upgrade ? `<div class="ly-pair"><div><small>Bạn nói</small>${esc(f.upgrade.from)}</div><div><small>Nói tự nhiên hơn</small>${esc(f.upgrade.to)}</div></div>${f.upgrade.why_vi ? `<p class="small muted">${esc(f.upgrade.why_vi)}</p>` : ''}` : ''}
        ${p0.better_answer ? `<details><summary>Câu trả lời mẫu dựng từ ý của bạn (AI viết)</summary><p lang="en" class="ly-better">${esc(p0.better_answer)}</p></details>` : ''}
        ${f.bands ? `<div class="ly-bands">${C.IELTS_S_CRITERIA.map(c => `<span title="${esc(c.label)}">${esc(c.short)} <b>${bt(f.bands[c.key])}</b></span>`).join('')}<small class="muted">AI ước lượng trên một câu trả lời, không phải band thi.</small></div>` : ''}</div>`;
    };
    function render() {
      if (dead) return;
      const done = list.map((_, i) => !!said(i));
      const ts = tries();
      view.innerHTML = page(`${head(esc(part === 1 ? set.part1.theme : set.topic), '', 'Nói từng câu · ' + P.label)}
        <div class="ly-qdots">${list.map((x, i) => `<a href="#/ielts/noi/cau/${encodeURIComponent(set.id)}?part=${part}&cau=${i}" class="${i === qi ? 'on' : ''}${done[i] ? ' done' : ''}" aria-label="Câu ${i + 1}${done[i] ? ', đã nói' : ''}">${i + 1}</a>`).join('')}<span class="small muted">${done.filter(Boolean).length}/${list.length} câu đã nói</span></div>
        <div class="card card-pad ly-say">
          <div class="row"><button type="button" class="icon-btn" data-a="hear" aria-label="Nghe câu hỏi">${I('volume-2')}</button><h2 class="ly-sq" lang="en">${esc(qq.q)}</h2></div>
          ${cue ? `<ul class="ly-cue" lang="en">${cue.points.map(x => `<li>${esc(x)}</li>`).join('')}<li class="ly-cue-x">${esc(cue.explain)}</li></ul>
            <div class="row">${prep > 0 ? `<span class="timer low">${I('timer')}Chuẩn bị ${fmtTime(prep * 1000)}</span>` : `<button type="button" class="btn sm ghost" data-a="prep">${I('timer')}1 phút chuẩn bị</button>`}</div>
            <textarea class="input" data-f="notes" rows="3" placeholder="Ghi chú vài từ khóa (giống tờ giấy nháp trong phòng thi)">${esc(notes)}</textarea>` : ''}
          <div class="row"><button type="button" class="btn sm ghost" data-a="hint" aria-expanded="${hint}">${I('lightbulb')}${hint ? 'Ẩn gợi ý' : 'Gợi ý ý'}</button><span class="small muted">${esc(P.desc)}. Khoảng ${P.seconds} giây.</span></div>
          ${hint ? `<div class="ly-hint"><p><b>Có thể nói về:</b></p><ul class="ly-ul">${(qq.ideas || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${(qq.use || []).length ? `<p><b>Cụm dùng được:</b> <span lang="en">${qq.use.map(esc).join(' · ')}</span></p>` : ''}</div>` : ''}
          <div class="ly-rec">${K.canListen() ? `<button type="button" class="btn ${live ? '' : 'primary'}" data-a="${live ? 'stop' : 'rec'}" ${busy ? 'disabled' : ''}>${I(live ? 'square' : 'mic')}${live ? 'Dừng' : text ? 'Nói lại' : 'Bắt đầu nói'}</button>${live ? `<span class="timer" id="lyRecT">${I('timer')}00:00</span>` : ''}` : '<span class="small muted">Trình duyệt này không nghe được giọng nói. Gõ lại câu bạn vừa nói vào ô dưới.</span>'}</div>
          <textarea class="input" data-f="text" rows="${part === 2 ? 7 : 3}" spellcheck="false" placeholder="Lời bạn nói hiện ở đây. Máy nghe nhầm thì sửa lại, đừng sửa lỗi của chính bạn." ${live ? 'readonly' : ''}>${esc(text)}</textarea>
          <div class="row"><button type="button" class="btn primary" data-a="grade" ${busy || live ? 'disabled' : ''}>${busy ? '<span class="spinner sm"></span> AI đang nghe…' : I('sparkles') + 'Nhận góp ý'}</button>${err ? `<span class="small bad">${esc(err)}</span>` : ''}</div>
          ${fbHtml(fb)}
          ${ts.length > 1 ? `<details class="ly-tries"><summary>Các lần nói trước (${ts.length - 1})</summary>${ts.slice(0, -1).reverse().map(x => `<p><small class="muted">${viDate(x.day)} · ${x.seconds || 0} giây</small><br>${esc(x.text)}</p>`).join('')}</details>` : ''}
        </div>
        <div class="row ly-foot">${qi > 0 ? `<a class="btn ghost" href="#/ielts/noi/cau/${encodeURIComponent(set.id)}?part=${part}&cau=${qi - 1}">${I('chevron-left')}Câu trước</a>` : ''}${qi < list.length - 1 ? `<a class="btn ${fb ? 'primary' : ''}" href="#/ielts/noi/cau/${encodeURIComponent(set.id)}?part=${part}&cau=${qi + 1}">Câu tiếp${I('arrow-right')}</a>` : `<a class="btn ${fb ? 'primary' : ''}" href="#/ielts/speaking/lam?part=${part}&bo=${encodeURIComponent(set.id)}">${I('timer')}Nói cả Part như phòng thi</a>`}<a class="btn ghost" href="${skHref('speaking', 'dang')}">Về Luyện từng Part</a></div>`, 'ly-page');
    }
    view.oninput = e => { const f = e.target.dataset.f; if (f === 'text') text = e.target.value; if (f === 'notes') notes = e.target.value; };
    view.onclick = async e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'hear') return sayQ();
      if (a === 'hint') { hint = !hint; return render(); }
      if (a === 'prep') { prep = 60; render(); every(1000, () => { if (prep <= 0) return; prep--; const t = view.querySelector('.ly-say .timer.low'); if (t) t.innerHTML = I('timer') + 'Chuẩn bị ' + fmtTime(prep * 1000); if (prep === 0) { toast('Hết 1 phút. Bắt đầu nói nhé'); render(); } }); return; }
      if (a === 'rec') {
        stopMini();
        rec = K.recognizer(txt => { text = txt; const ta = view.querySelector('[data-f="text"]'); if (ta) ta.value = txt; }, () => { live = false; render(); });
        if (!rec) return toast('Trình duyệt này không nghe được giọng nói', 'bad');
        text = ''; fb = null; err = ''; live = true; t0 = Date.now(); prep = 0;
        rec.start();
        render();
        every(500, () => { if (!live) return; const t = $('#lyRecT'); if (t) t.innerHTML = I('timer') + fmtTime(Date.now() - t0); });
        return;
      }
      if (a === 'stop') {
        live = false;
        seconds = Math.round((Date.now() - t0) / 1000);
        const r = rec; rec = null;
        const txt = r ? await r.stop() : '';
        if (txt) text = txt;
        render();
        return;
      }
      if (a === 'grade') {
        if (!String(text).trim()) return toast('Chưa có lời nói nào. Bấm Bắt đầu nói hoặc gõ lại câu bạn đã nói', 'bad');
        busy = true; err = ''; render();
        try {
          const r = await runAI('grade_ielts_speaking', { part, cue, parts: [{ question: qq.q, transcript: String(text).trim(), seconds: seconds || P.seconds, speech: null }], recurring: [], level: C.ieltsCoachLevel(st(), 'speaking', Date.now()) });
          fb = { bands: r.bands, band: r.band, parts: r.parts, must_fix: r.must_fix, upgrade: r.upgrade };
          put(C.ieltsSayAdd(st(), { id: sayKey(set.id, part, qi), q: qq.q, part, text: String(text).trim(), seconds, fb, day: today() }), true);
          K.gain(5, 'nói một câu ' + P.label);
          K.progress('ielts_s', 1);
          if (dead) toast('Đã có góp ý cho câu Nói “' + qq.q + '”. Mở lại câu đó để xem', 'ok');
        } catch (x) {
          err = (x && x.message) || 'AI chưa trả lời được';
          if (dead) toast('Chưa góp ý được câu Nói: ' + err, 'bad');
        }
        busy = false;
        render();
      }
    };
    render();
  }

  // ======================= THẺ Ở TRANG HÔM NAY, TIẾN ĐỘ =======================
  function todayFixHtml() {
    const xs = C.ieltsTodayFix(st(), today(), 3);
    if (!xs.length) return '';
    // 21/12: nằm dưới kế hoạch ngày, nút phụ: việc sửa lỗi đã có trong kế hoạch (bước Vá lỗi, Sửa điểm yếu), khối này chỉ để xem vì sao
    return `<div class="card card-pad ly-today"><div class="ly-today-h"><b>${I('wrench')}Điểm yếu đang có</b><a class="small" href="#/ielts/va-loi">Xem mọi lỗi</a></div>
      <p class="small muted" style="margin:2px 0 6px">Kế hoạch ở trên đã giao việc sửa các lỗi này (bước Vá lỗi, Sửa điểm yếu). Muốn luyện thêm thì bấm từng dòng.</p>
      ${xs.map(x => `<div class="ly-row"><div class="ly-row-t"><b>${esc(x.title)}${x.skills ? ` <small class="muted">· ${esc(x.skills)}</small>` : ''}</b><span>${esc(x.why)}${x.ex ? ' · ' + exHtml(x.ex) : ''}</span></div><a class="btn sm ghost" href="${esc(x.href)}">${esc(x.cta)}</a></div>`).join('')}
      <p class="small muted">Lấy từ chính bài bạn đã làm. Band ở web là ước lượng.</p></div>`;
  }
  function progressHtml() {
    const ie = st();
    const lr = ['listening', 'reading'].map(sk => {
      const rows = C.ieltsTypeRows(ie, sk).filter(r => r.all);
      return `<div class="card card-pad"><h3 style="--c:var(${SK[sk][1]})">${I(SK[sk][0])}${ten(sk)}</h3>${rows.length ? `<div class="ly-prog-t">${rows.map(r => `<div class="ly-prog-r"><span>${esc(r.label)}</span>${pctBar(r.ok, r.n, rateCls(r.ok, r.n))}<b>${r.ok}/${r.n}</b><small class="muted">${r.times > 1 ? Math.round(r.first * 100) + '% → ' + Math.round(r.last * 100) + '%' : 'một lượt'}</small></div>`).join('')}</div><p class="small muted">Cột số: đúng trên ${C.IELTS_MODULE_PASS.n} câu gần nhất của dạng đó. Mũi tên: lượt đầu so với lượt gần nhất.</p>` : '<p class="small muted">Chưa làm bài nào.</p>'}</div>`;
    }).join('');
    const ws = ['writing', 'speaking'].map(sk => {
      const s = C.ieltsWSStats(ie, sk);
      return `<div class="card card-pad"><h3 style="--c:var(${SK[sk][1]})">${I(SK[sk][0])}${ten(sk)}</h3>${s.graded ? `<div class="ly-prog-t">${s.criteria.map(c => `<div class="ly-prog-r"><span>${esc(c.label)}</span><b>${c.avg === null ? '—' : c.avg.toFixed(1)}</b><small class="muted">đích ${bt(C.IELTS_TARGET[sk])}</small></div>`).join('')}</div><p class="small muted">Trung bình 5 bài gần nhất, AI ước lượng.</p>` : '<p class="small muted">Chưa có bài nào được chấm.</p>'}</div>`;
    }).join('');
    const board = C.ieltsFixBoard(ie, today());
    const cnt = st => board.filter(x => x.status === st).length;
    return `<div class="section-title">${I('trending-up')}Tiến bộ theo dạng câu và tiêu chí</div><div class="grid cols-2 ly-progress">${lr}${ws}</div>
      <div class="section-title">${I('wrench')}Lỗi hay lặp</div><div class="card card-pad"><div class="ly-fixsum">${[['lap', 'đang lặp'], ['dang-va', 'đang vá'], ['cho-kiem', 'chờ kiểm lại'], ['da-va', 'đã vá'], ['tai-phat', 'tái phát']].map(([k, l]) => `<span><b>${cnt(k)}</b>${l}</span>`).join('')}</div><a class="btn sm" href="#/ielts/va-loi">${I('wrench')}Mở Vá lỗi</a></div>`;
  }

  return { viewSkill, viewRun, viewResult, viewRedo, viewReview, viewCompare, viewFixBoard, viewFix, viewGuide, viewSay, todayFixHtml, progressHtml, ownHistHtml, reviewGroups, wsData, testOf, fixItems };
};
