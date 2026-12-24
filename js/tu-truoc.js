/* Học từ trước khi làm bài (24/12/2026).
   Người học: "vào các bài writing, bài listening đồ tui chả hiểu từ vựng là gì xong tui làm hong được luôn. Kiểu scan hết từ vựng B2 C1
   trong bài đó rồi bắt học trước trong ngày hôm đó xong mới cho làm bài tập".
   - Quét: lấy chữ của từng bài hôm nay (bài học, unit sách, đề, lời thoại), lọc từ B2–C1 và cụm động từ chưa học, ghi vào state.ielts.pre.
     Cụm động từ (carry out) máy nhận theo mặt chữ, nên lúc soạn nghĩa AI đọc lại câu; chỗ nào không phải cụm đó thì bỏ khỏi bài.
   - Cổng: bài còn từ chưa học thì trang làm bài hiện khối khóa (gate cho cả trang, gateHtml cho phần bài tập nằm trong trang).
   - Màn học: lướt từ đã biết, xem nghĩa từng nhóm 8 từ, chọn nghĩa rồi đặt vào câu. Đúng cả hai lượt là xong một từ.
   Luật nằm ở js/core.js (nhóm pre*). app.js gọi TramTuTruoc(K) một lần. */
window.TramTuTruoc = function (K) {
  'use strict';
  const { C, $, view, esc, I, api, runAI, today, toast, page, head, onCleanup, routeQuery, speak } = K;
  const norm = C.normalizeText, HOME = '#/tu-vung/truoc-bai';
  const ALBUM = C.VOCAB_DE_PREFIX + 'Học trước khi làm bài';
  const KIND = { bai: 'Bài học', np: 'Ngữ pháp', unit: 'Unit sách', own: 'Đề tự soạn', lr: 'Luyện đề', doc: 'Bài đọc', ws: 'Đề Viết', va: 'Vá lỗi', nghe: 'Nghe chép', mau: 'Đề mẫu', noi: 'Đề Nói' };
  // Server mới luôn trả true hoặc false. Chưa có gì là server đang chạy bản cũ (chỉ mới bấm F5): chưa đọc được trang sách, chưa soạn được
  // nghĩa, nên đừng khóa bài nào.
  const on = () => K.settings().preVocab === true, oldServer = () => K.settings().preVocab === undefined;

  // ---------- Quét từ trong bài ----------
  const FULL = new Map();    // mã bài → đủ thông tin để lấy chữ (state chỉ giữ mã, tên, đường dẫn)
  const RUN = new Map();     // mã bài đang chờ quét → { p, done }
  const FRESH = new Set();   // bài đọc lỗi đã thử lại trong lần mở web này
  let queue = [], working = false, onChange = null, PVS = null;   // PVS: bảng cụm động từ, server bản cũ chưa có thì rỗng
  const changed = () => { if (onChange) onChange(); document.dispatchEvent(new CustomEvent('tram:tu-truoc')); };
  // Quét lần lượt từng bài: đọc trang sách tốn máy, và chỉ có 6 kết nối tới server. first: bài người học đang mở, quét trước
  function scan(job, first) {
    FULL.set(job.key, job);
    const cur = RUN.get(job.key);
    if (cur) {
      if (first && queue.includes(job.key)) queue = [job.key].concat(queue.filter(k => k !== job.key));
      return cur.p;
    }
    const r = {};
    r.p = new Promise(f => { r.done = f; });
    RUN.set(job.key, r);
    if (first) queue.unshift(job.key); else queue.push(job.key);
    work();
    return r.p;
  }
  async function work() {
    if (working) return;
    working = true;
    while (queue.length) {
      const key = queue.shift(), job = FULL.get(key), r = RUN.get(key);
      let words = [], err = '';
      try { words = await wordsOf(job); } catch (e) { err = String((e && e.message) || e).replace(/\.+$/, ''); console.warn('Không quét được từ của bài', key, e); }
      keep(job, words, err);
      RUN.delete(key);
      K.tick();
      r.done();
      changed();
    }
    working = false;
    recheck();
  }
  async function wordsOf(job) {
    const [sets, list] = await Promise.all([K.sets(), textsOf(job)]);
    if (!sets) throw new Error('chưa tải được bảng từ B2–C1');
    PVS = sets.pvs;
    const ix = C.preIndex(K.vocab());
    return C.preMerge(list, sets).map(x => C.prePvNext(x, ix.get(norm(x[0])))).filter(x => x && C.preNeed(x, ix.get(norm(x[0]))));
  }
  const hasPv = () => !!(PVS && PVS.by.size);
  function keep(job, words, err) {
    const k = today(), cur = K.pre(), jobs = cur && cur.day === k ? cur.jobs : [], old = jobs.find(j => j.key === job.key);
    const row = Object.assign({ key: job.key, kind: job.kind, name: job.name, href: job.href }, old && old.plan ? { plan: 1 } : {}, { words }, err ? { err } : {}, hasPv() ? { pv: 1 } : {});
    K.putPre({ day: k, jobs: old ? jobs.map(j => (j === old ? row : j)) : jobs.concat([row]) });
  }

  // ----- Lấy chữ của bài: [{ t: chữ, an: câu của đề nên không cho xem trước, scan: chữ lấy từ trang PDF }] -----
  const joinPages = p => Object.keys((p && p.trang) || {}).map(Number).sort((a, b) => a - b).map(n => p.trang[n]).join('\n\n');
  async function pages(list) {
    const keyOf = p => p.pdf + '|' + p.from + '|' + p.to, uniq = Array.from(new Map(list.map(p => [keyOf(p), p])).values());
    const r = await api('/ielts/chu-trang', 'POST', { parts: uniq });
    const by = new Map((r.parts || []).map((p, i) => [keyOf(uniq[i]), p]));
    return list.map(p => {
      const x = by.get(keyOf(p));
      if (!x || (x.loi && !Object.keys(x.trang || {}).length)) throw new Error((x && x.loi) || 'không đọc được trang sách');
      return x;
    });
  }
  async function textsOf(j) {
    if (j.texts) return j.texts;
    const ie = K.state(), miss = () => { throw new Error('không tìm thấy nội dung bài này'); };
    if (j.kind === 'bai') return [{ t: C.preJsonText((await K.lesson(j.id)) || miss()) }];
    if (j.kind === 'np') return [{ t: C.preJsonText((await K.grammar(j.id)) || miss()) }];
    if (j.kind === 'unit') return unitTexts(j.id);
    if (j.kind === 'own') {
      const t = await K.testOf(j.set), ps = t ? (j.part === null || j.part === undefined ? t.parts : [t.parts[j.part]]).filter(Boolean) : [];
      return ps.length ? ps.map(p => ({ t: C.preJsonText(p), an: true })) : miss();
    }
    if (j.kind === 'lr') return examTexts(j);
    if (j.kind === 'doc') { const s = ie.rSets[j.id] || miss(); return [{ t: C.preJsonText({ t: s.title, p: s.paras, g: s.gist, h: s.hunt }), an: true }]; }
    if (j.kind === 'ws') return writingTexts(j);
    if (j.kind === 'noi') return speakingTexts(j);
    if (j.kind === 'mau') return [{ t: joinPages((await pages([{ pdf: j.pdf, from: j.from || 1, to: j.to || 1 }]))[0]), an: true, scan: true }];
    if (j.kind === 'va') return [{ t: C.preJsonText(await K.fixItems(j.id)), an: true }];
    if (j.kind === 'nghe') {
      const c = ie.nghe[j.id] || miss(), from = Number(String(j.key).split('#')[1]) || 0;
      return [{ t: c.segs.slice(from).filter(s => s.text.trim()).slice(0, j.n || C.IELTS_NGHE_BATCH).map(s => s.text).join('\n\n'), an: true }];
    }
    return miss();
  }
  async function unitTexts(id) {
    let b = null, u = null;
    K.units().forEach(x => (x.units || []).forEach(y => { if (C.ieltsUnitId(x.key, y.n) === id) { b = x; u = y; } }));
    if (!u) throw new Error('chưa thấy sách này trong Tủ sách');
    const ask = [{ pdf: b.pdf, from: u.page, to: u.to || u.page }];
    // Lời thoại in ở cuối sách: chỉ cần khi máy có băng của unit đó
    const loi = u.loi && !(u.phan && u.phan.bang === 0) ? u.loi : 0, next = loi ? b.units.map(x => x.loi || 0).filter(x => x > loi).sort((x, y) => x - y)[0] || 0 : 0;
    if (loi) ask.push({ pdf: b.pdf, from: loi, to: next || loi + 3 });
    const r = await pages(ask);
    // Mindset chia mỗi unit thành 4 mục trong bảng, còn dòng "Unit n" ở lời thoại theo số unit in trong sách
    const inSach = b.key === 'mind' ? Math.ceil(u.n / 4) : u.n;
    return [{ t: joinPages(r[0]), scan: true }].concat(loi ? [{ t: C.preUnitScript(r[1].trang, inSach, loi, next), an: true, scan: true }] : []);
  }
  const PART_MAX = 2200;   // một Part nghe dài nhất cỡ 1.000 chữ; dài hơn hẳn là chưa cắt được đúng Part, bỏ lời thoại còn hơn bắt học từ của cả cuốn
  async function examTexts(j) {
    const lib = K.state().library[j.lib];
    if (!lib) throw new Error('đề này không còn trong Thư viện');
    const secs = j.sec === null || j.sec === undefined ? C.IELTS_SKILLS[j.skill].sections.map((_, i) => i) : [j.sec], ask = [], plan = [];
    secs.filter(s => !(lib.skipSecs || []).includes(s)).forEach(s => {
      const src = C.ieltsWhySrc(lib, j.skill, lib.name, s + 1);
      if (!src) return;
      plan.push({ part: s + 1, at: ask.length, test: src.printTest || src.testNum, n: src.src.length });
      ask.push({ pdf: src.pdf, from: src.page, to: src.pageTo || src.page + 14 });
      src.src.forEach(x => ask.push({ pdf: x.pdf, from: x.from || 1, to: x.to || (x.from || 1) + 39 }));
    });
    if (!plan.length) throw new Error('đề này không có file PDF');
    const r = await pages(ask), out = [];
    plan.forEach(p => {
      out.push({ t: C.preCutPart(joinPages(r[p.at]), p.part, { skill: j.skill }), an: true, scan: true });
      for (let i = 1; i <= p.n; i++) {
        const t = C.preCutPart(joinPages(r[p.at + i]), p.part, { skill: 'listening', test: p.test });
        if (t.split(/\s+/).length <= PART_MAX) out.push({ t, an: true, scan: true });
      }
    });
    return out;
  }
  async function writingTexts(j) {
    const it = (await K.wsCache())[j.ref], w = it && (j.unit === 1 ? it.w1 : it.w2);
    if (w && w.prompt) return [{ t: [w.prompt, w.visual, w.data].filter(Boolean).join('\n\n') }];
    const x = K.wsItem(j.ref);
    if (!x || !x.wsPdf) throw new Error('chưa thấy file đề này');
    const from = (j.unit === 2 && x.t2Page) || x.wsPage || 1, r = await pages([{ pdf: x.wsPdf, from, to: x.pageTo || (x.wsPage ? from + 1 : 4) }]);
    return [{ t: C.preCutPart(joinPages(r[0]), j.unit, { skill: 'writing' }).split(/^[ \t]*SPEAKING\b/m)[0], scan: true }];
  }

  // Câu hỏi Nói trong sách: AI đọc rồi thì lấy bản đã đọc, chưa thì đọc chữ của trang câu hỏi
  async function speakingTexts(j) {
    const it = (await K.wsCache())[j.ref], p = it && it['s' + j.unit];
    if (p) return [{ t: C.preJsonText(p), an: true }];
    const x = K.wsItem(j.ref, 'speaking');
    if (!x || !x.wsPdf) throw new Error('chưa thấy file câu hỏi này');
    const from = x.spPage || x.wsPage || 1, t = joinPages((await pages([{ pdf: x.wsPdf, from, to: x.spPage ? from + 1 : x.pageTo || (x.wsPage ? from + 2 : 4) }]))[0]), at = t.search(/^[ \t]*SPEAKING\b/m);
    return [{ t: C.preCutPart(at > 0 ? t.slice(at) : t, j.unit, { skill: 'listening' }), an: true, scan: true }];
  }

  // Danh sách bài của hôm nay đổi (soạn lại kế hoạch, làm xong một bài, qua ngày): cập nhật rồi quét bài còn thiếu
  let ready = false;
  function refresh() {
    if (!ready || !on()) return;
    const k = today(), jobs = C.preJobs(K.quests(), k, K.ctx()), was = K.pre();
    jobs.forEach(j => FULL.set(j.key, j));
    const pre = C.preKeep(was, jobs, k);
    pre.jobs = pre.jobs.map(j => { if (!j.err || FRESH.has(j.key) || !FULL.has(j.key)) return j; FRESH.add(j.key); const n = Object.assign({}, j); delete n.err; delete n.words; return n; });
    if (!C.sameData(pre, was)) { K.putPre(pre); K.tick(); changed(); }
    pre.jobs.filter(j => !Array.isArray(j.words) && FULL.has(j.key)).forEach(j => scan(FULL.get(j.key)));
    // Bài quét từ lúc chưa có bảng cụm động từ (web vừa cập nhật trong ngày): quét lại một lần cho đủ cụm
    const old = pre.jobs.filter(j => Array.isArray(j.words) && !j.err && !j.pv && FULL.has(j.key));
    if (!working) recheck();
    if (old.length) K.sets().then(s => { PVS = s && s.pvs; if (hasPv()) old.forEach(j => scan(FULL.get(j.key))); }).catch(e => console.warn('Chưa quét lại được cụm động từ:', e));
  }
  function start() { ready = true; refresh(); }

  // ---------- Cổng ----------
  const lib = keys => C.preLeft(K.pre(), K.vocab(), keys, today());
  // Số từ còn phải học của vài bài, không quét gì thêm: { left, total, wait, href }
  function look(keys) { const s = lib(keys); return { left: s.left.length, total: s.total, wait: s.wait.length > 0, href: studyHref(keys, location.hash) }; }
  const nameOf = key => ((K.pre() || { jobs: [] }).jobs.find(j => j.key === key) || FULL.get(key) || {}).name || '';
  function minutesOf(left) {
    const ix = C.preIndex(K.vocab()), ask = left.filter(x => { const w = ix.get(norm(x[0])); return !(w && (w.qc || w.wantLearn)); }).length;
    return C.preMinutes(left.length, ask, C.preUnkRate(K.vocab()));
  }
  const countVi = left => { const n = left.filter(x => x[4]).length, m = left.length - n; return [m ? m + ' từ B2–C1' : '', n ? n + ' cụm động từ' : ''].filter(Boolean).join(' và '); };
  const studyHref = (keys, back) => HOME + '?bai=' + encodeURIComponent(keys.join('|')) + (back ? '&ve=' + encodeURIComponent(back) : '');
  const chips = (left, max) => `<p class="tt-chips" lang="en">${left.slice(0, max).map(x => `<span>${esc(x[0])}</span>`).join('')}${left.length > max ? `<span class="more" lang="vi">và ${left.length - max} từ nữa</span>` : ''}</p>`;
  // o: { name: tên bài, what: phần đang khóa ("phần bài tập", "đề này"), back: đường quay lại, max }
  function lockHtml(keys, left, o) {
    const what = o.what || 'bài này';
    return `<div class="tt-lock"><p class="tt-lock-h">${I('lock')}<b>Học ${left.length} từ trước rồi mới làm ${esc(what)}</b></p>
      <p class="muted">${countVi(left)} trong bài bạn chưa học. Mất khoảng ${minutesOf(left)} phút, từ nào biết rồi thì lướt qua. Học xong là mở khóa.</p>
      ${chips(left, o.max || 40)}<a class="btn primary" href="${esc(studyHref(keys, o.back || location.hash))}">${I('graduation-cap')}Học ${left.length} từ</a></div>`;
  }
  const waitHtml = what => `<div class="tt-lock is-wait"><p class="tt-lock-h"><span class="spinner sm"></span><b>Đang tìm từ B2–C1 trong ${esc(what || 'bài này')}</b></p><p class="muted">Lần đầu web phải đọc từng trang sách nên mất chừng 10–30 giây.</p></div>`;
  // Khối khóa cho phần bài tập nằm trong một trang. jobs: [{ key, kind, name, href, … }]. Trả '' khi được làm.
  // Bài chưa quét thì tự quét; xong thì có sự kiện 'tram:tu-truoc' để trang vẽ lại.
  function gateHtml(jobs, o) {
    const xs = (jobs || []).filter(j => j && j.key);
    if (!on() || !xs.length) return '';
    const keys = xs.map(j => j.key), s = lib(keys);
    if (s.wait.length) { xs.filter(j => s.wait.includes(j.key)).forEach(j => scan(j, true)); return waitHtml(o && o.what); }
    return s.left.length ? lockHtml(keys, s.left, o || {}) : '';
  }
  // Cổng cho cả trang: go() mở bài. Bài đọc không được (thiếu file, máy chưa có công cụ) thì vẫn cho làm và nói lý do.
  function gate(job, go, o) {
    const xs = (Array.isArray(job) ? job : [job]).filter(j => j && j.key), opt = o || {};
    if (!on() || !xs.length) return go();
    const keys = xs.map(j => j.key), h = location.hash, title = opt.name || xs[0].name || 'Bài hôm nay';
    let dead = false;
    onCleanup(() => { dead = true; });
    const paint = html => { view.innerHTML = page(`${head(esc(title))}<div class="card card-pad">${html}</div>${opt.href ? `<p><a class="btn ghost" href="${esc(opt.href)}">${I('chevron-left')}${esc(opt.label || 'Quay lại')}</a></p>` : ''}`, 'tt-page'); };
    const step = () => {
      if (dead || location.hash !== h) return;
      const s = lib(keys);
      if (s.wait.length) { paint(waitHtml(opt.what)); Promise.all(xs.filter(j => s.wait.includes(j.key)).map(j => scan(j, true))).then(step); return; }
      if (s.left.length) return paint(lockHtml(keys, s.left, opt));
      if (s.err.length) toast('Chưa quét được từ của bài này: ' + s.err[0].err + '. Bạn cứ làm bài bình thường.');
      go();
    };
    step();
  }

  // ---------- Nhờ AI soạn nghĩa ----------
  // Hàng đợi AI của server chạy từng việc, nên mỗi lần chỉ hỏi một lô 20 từ. Rời màn học giữa chừng thì nghĩa vẫn được lưu vào sổ.
  const AI = { run: false, err: '', t0: 0, n: 0, tried: new Map(), on: null };
  const tries = w => AI.tried.get(w.id) || 0;
  const needMeaning = w => !C.preMeaning(w) && tries(w) < 2;
  const needSent = w => !!C.preMeaning(w) && !C.preBlank(w) && tries(w) < 1;
  // rowOf(w): dòng của từ đó trong bài, [từ, cấp, câu, 1 nếu giấu câu, cụm động từ]. Câu của bài đưa cho AI để chọn đúng nghĩa, chỉ hiện cho người học
  // khi không phải câu của đề.
  const ctxOf = (w, x) => (x && x[2]) || w.context || '', showOf = (w, x) => (x && x[2] ? (x[3] ? '' : x[2]) : w.context || '');
  async function askAI(entries, rowOf) {
    if (AI.run || AI.err) return;
    const list = entries.filter(needMeaning).concat(entries.filter(needSent)).slice(0, C.PRE_BATCH);
    if (!list.length) return;
    Object.assign(AI, { run: true, t0: Date.now(), n: list.length });
    const rows = new Map(list.map(w => [w.id, rowOf(w)])), no = [];
    try {
      const ask = list.map(w => { const x = rows.get(w.id), pv = x && x[4]; return Object.assign({ id: w.id, word: w.word, ctx: ctxOf(w, x) }, pv ? { pv: true } : {}, pv && pv.d ? { easy: pv.d } : {}); });
      const by = new Map(((await runAI('word_pre_batch', { words: ask })) || []).map(x => [x.wordId, x]));
      list.forEach(w => { if ((by.get(w.id) || {}).no) { no.push(w); AI.tried.delete(w.id); } else AI.tried.set(w.id, tries(w) + 1); });
      K.patchWords(Array.from(by.keys()), w => { const g = by.get(w.id), x = rows.get(w.id); return g.no ? C.prePvLoose(w, x[2]) : C.preGloss(w, g, showOf(w, x)); });
      if (no.length && K.pre()) { const ix = C.preIndex(K.vocab()); K.putPre(C.prePvDrop(K.pre(), no.map(w => ix.get(norm(w.word))))); }
      K.waited('tu-truoc', AI.t0);
    } catch (e) { AI.err = String((e && e.message) || e).replace(/\.+$/, ''); }
    AI.run = false;
    if (no.length) { K.tick(); changed(); }
    if (AI.on) AI.on(no);
    if (no.length) recheck();   // hôm nay còn câu khác có cụm vừa bị bỏ
  }
  // Cụm động từ đã báo chưa biết mà chưa có nghĩa (lần trước AI thấy bài đó không dùng cụm này): cho AI đọc câu của bài hôm nay ngay khi quét xong,
  // để bài không bị khóa vì một chỗ máy nhận nhầm.
  function recheck() {
    const ix = C.preIndex(K.vocab()), by = new Map();
    ((K.pre() || {}).jobs || []).forEach(j => (j.words || []).forEach(x => { const w = x[4] && ix.get(norm(x[0])); if (w && w.qc && C.preNeed(x, w) && !by.has(w.id)) by.set(w.id, { w, x }); }));
    if (by.size) askAI(Array.from(by.values()).map(o => o.w).filter(needMeaning), w => by.get(w.id).x);
  }

  // ---------- Trang #/tu-vung/truoc-bai ----------
  function show() {
    const q = routeQuery(), keys = String(q.get('bai') || '').split('|').filter(Boolean), back = q.get('ve') || '';
    onCleanup(() => { onChange = null; AI.on = null; });
    if (keys.length) return study(keys, /^#\//.test(back) ? back : '');
    return list();
  }
  const statsNow = () => C.preStats(K.pre(), K.vocab(), today());
  function rowHtml(j, first) {
    const sub = KIND[j.kind] || 'Bài', busy = !j.scanned;
    const st = busy ? '<span class="small muted"><span class="spinner sm"></span> đang đọc</span>' : j.err ? `<button type="button" class="btn sm" data-tt-lai="${esc(j.key)}">${I('rotate-ccw')}Đọc lại</button>`
      : j.left.length ? `<a class="btn sm" href="${esc(studyHref([j.key]))}">Học ${j.left.length} từ</a>` : `<a class="btn sm ghost" href="${esc(j.href || '#/')}">Vào làm${I('chevron-right')}</a>`;
    const say = busy ? 'web đang tìm từ trong bài' : j.err ? 'chưa đọc được: ' + j.err + '. Bài này không bị khóa' : j.left.length ? j.left.length + ' từ chưa học' : j.total ? 'đã học hết từ' : 'không có từ mới';
    return `<div class="list-row"><div class="title"><b>${esc(j.name)}</b><span>${esc(sub)}, ${esc(say)}</span></div>${first ? '' : st}</div>`;
  }
  const learned = () => K.vocab().filter(w => w && w.pre === today() && w.status !== 'known');
  const wordRows = ws => `<ul class="tt-list">${ws.map(w => `<li><button type="button" class="icon-btn" data-say="${esc(w.word)}" aria-label="Nghe ${esc(w.word)}">${I('volume-2')}</button><b lang="en">${esc(w.word)}</b><span>${esc(C.preMeaning(w) || 'chưa có nghĩa')}</span></li>`).join('')}</ul>`;
  function list() {
    const draw = () => {
      const s = statsNow(), next = s.jobs.find(j => j.left.length), done = learned(), open = !!(view.querySelector('[data-tt-done]') || {}).open;
      const wait = s.jobs.filter(j => !j.scanned).length, min = C.preMinutes(s.left, s.ask, C.preUnkRate(K.vocab()));
      const lead = oldServer() ? 'Phần này cần server bản mới. Tắt cửa sổ server rồi mở lại start.bat, sau đó tải lại trang.'
        : !on() ? 'Bạn đang tắt phần bắt học từ trước trong Cài đặt nên không bài nào bị khóa.'
        : s.left ? `Còn ${s.left} từ B2–C1 chưa học trong các bài hôm nay, khoảng ${min} phút. Học xong từ của bài nào thì bài đó mở khóa.`
          : wait ? 'Web đang đọc các bài hôm nay để tìm từ B2–C1 bạn chưa học.' : s.total ? 'Đã học hết từ của các bài hôm nay.' : 'Các bài hôm nay không có từ B2–C1 nào bạn chưa học.';
      const main = next ? `<div class="card card-pad tt-now"><div><small class="muted">Học trước cho</small><b>${esc(next.name)}</b>${chips(next.left, 14)}</div><a class="btn primary" href="${esc(studyHref([next.key]))}">${I('graduation-cap')}Học ${next.left.length} từ</a></div>` : '';
      const rest = s.jobs.filter(j => j !== next);
      const tabs = `<div class="row vocab-tabs-bar"><div class="seg"><a href="#/tu-vung">${I('layers')}Đang ôn</a><a href="#/tu-vung?tab=moi">${I('sparkles')}Học từ mới</a><a class="on" aria-current="page" href="${HOME}">${I('book-open')}Từ của bài hôm nay</a></div></div>`;
      view.innerHTML = page(`${head('Từ của bài hôm nay', esc(lead))}${tabs}${main}
        ${rest.length ? `<div class="section-title">${next ? 'Các bài khác hôm nay' : 'Các bài hôm nay'}</div><div class="card">${rest.map(j => rowHtml(j)).join('')}</div>` : ''}
        ${done.length ? `<details class="pg-fold" data-tt-done${open ? ' open' : ''}><summary><h2>Đã học trước hôm nay (${done.length} từ)</h2>${I('chevron-down')}</summary>${wordRows(done)}</details>` : ''}
        <details class="pg-fold"><summary><h2>Web chọn từ thế nào</h2>${I('chevron-down')}</summary><div class="tt-how">
          <p>Web đọc hết chữ của từng bài: bài học, unit sách, đề, lời thoại. Từ nào cấp B2 hoặc C1 theo các bảng CEFR-J, Oxford 5000, Octanove và English Vocabulary Profile mà bạn chưa học thì vào danh sách.</p>
          <p>Đúng cả hai lượt (chọn nghĩa, đặt vào câu) là đủ để làm bài. Để nhớ lâu, các từ này đứng đầu hàng "Học từ mới" những ngày sau rồi mới vào hộp ôn.</p>
          <p>Câu của đề Nghe, Đọc không hiện ở đây, để lúc làm bài vẫn là lần đọc đầu. Trang sách scan mờ có thể sót vài từ.</p>
          <p>Cụm động từ như carry out, give up lấy theo English Vocabulary Profile và Oxford Phrase List: cụm có nghĩa mức B2 hoặc C1, thêm cụm mức B1 nằm trong 150 cụm hay gặp nhất của PHaVE List. Máy nhận cụm theo mặt chữ, nên lúc soạn nghĩa AI đọc lại câu của bài. Chỗ nào chỉ là động từ đi với giới từ theo nghĩa thường (go through the wood) thì bỏ ra khỏi bài.</p></div></details>`, 'tt-page');
    };
    onChange = draw;
    draw();
    view.onclick = e => {
      const say = e.target.closest('[data-say]'), again = e.target.closest('[data-tt-lai]');
      if (say) return void speak(say.dataset.say);
      if (!again) return;
      const job = FULL.get(again.dataset.ttLai);
      if (!job) return toast('Mở lại bài này để web đọc lại');
      const pre = K.pre();
      K.putPre({ day: pre.day, jobs: pre.jobs.map(j => { if (j.key !== job.key) return j; const n = Object.assign({}, j); delete n.words; delete n.err; return n; }) });
      scan(job, true);
      draw();
    };
  }

  // ---------- Màn học ----------
  function study(keys, back) {
    const h = location.hash;
    let dead = false, timer = 0;
    onCleanup(() => { dead = true; clearInterval(timer); });
    const title = keys.map(nameOf).filter(Boolean)[0] || 'Bài hôm nay';
    const info = new Map();   // từ → [từ, cấp, câu, 1 nếu câu phải giấu, cụm động từ]
    let total = 0, phase = '', known = new Set(), nSkim = 0, atSkim = 0, onKey = null;
    const news = [], knew = [], lost = [], gone = [];   // học mới, bấm biết rồi, AI không soạn được nghĩa, cụm mà bài chỉ dùng nghĩa thường
    const entry = (ix, x) => ix.get(norm(x[0]));
    const left = () => { const ix = C.preIndex(K.vocab()); return Array.from(info.values()).filter(x => C.preNeed(x, entry(ix, x))).map(x => ({ x, w: entry(ix, x) || null })); };
    const asked = w => !!(w && (w.qc || w.wantLearn)), rowOf = w => info.get(norm(w.word));
    const paint = html => {
      const n = total - left().length;
      view.innerHTML = page(`<div class="tt-top"><a class="btn sm ghost" href="${esc(back || HOME)}">${I('chevron-left')}${back ? 'Về bài' : 'Danh sách'}</a><span class="tt-name">${esc(title)}</span><span class="small muted">${n}/${total} từ</span></div>
        <div class="progress thin"><i style="width:${total ? Math.round(100 * n / total) : 0}%"></i></div>${html}`, 'tt-page tt-study');
    };
    document.onkeydown = e => {
      if (dead || e.ctrlKey || e.metaKey || e.altKey || !onKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
      if (onKey(e.key)) e.preventDefault();
    };
    // Màn 0: bài chưa quét xong thì chờ
    function begin() {
      if (dead) return;
      const s = lib(keys), miss = s.wait.filter(k => FULL.has(k));
      if (miss.length) {
        view.innerHTML = page(`${head(esc(title))}<div class="card card-pad">${waitHtml('bài này')}</div>`, 'tt-page');
        return void Promise.all(miss.map(k => scan(FULL.get(k), true))).then(begin);
      }
      // Cụm động từ để sau cùng: lướt một lượt, học chung một nhóm, làm đáp án nhiễu cho nhau
      s.left.filter(x => !x[4]).concat(s.left.filter(x => x[4])).forEach(x => { const k = norm(x[0]), o = info.get(k); if (!o || (o[3] && x[2] && !x[3])) info.set(k, x); });
      total = info.size;
      if (!AI.run) AI.err = '';   // lỗi của lần trước thì thử lại
      if (!PVS) K.sets().then(v => { PVS = v && v.pvs; }).catch(() => {});
      nSkim = Math.ceil(left().filter(x => !asked(x.w)).length / C.PRE_SKIM);
      next();
    }
    // Soạn xong hết nghĩa thì báo để khối bài tập đang khóa cho AI đọc đề (js/bai-tap.js)
    function aiFree() { if (!AI.run && !left().some(x => !asked(x.w) || needMeaning(x.w))) document.dispatchEvent(new CustomEvent('tram:ai-ranh')); }
    // Việc kế tiếp: còn từ chưa hỏi thì lướt; có nghĩa rồi thì học một nhóm; chưa có thì chờ AI
    function next() {
      if (dead || location.hash !== h) return;
      const xs = left(), sk = xs.filter(x => !asked(x.w)).map(x => x.x);
      if (sk.length) return skim(sk.slice(0, C.PRE_SKIM));
      const ws = xs.map(x => x.w);
      askAI(ws, rowOf);
      aiFree();
      const has = ws.filter(w => C.preMeaning(w)), wait = ws.filter(needMeaning), bad = ws.filter(w => !C.preMeaning(w) && !needMeaning(w));
      if (bad.length) {   // AI hai lần không trả nghĩa: cho qua để khỏi kẹt, cuối buổi nói rõ từ nào
        bad.forEach(w => lost.push(w.word));
        K.patchWords(bad.map(w => w.id), w => C.preDone(w, today()));
        K.tick();
      }
      if (has.length >= C.PRE_GROUP || (has.length && !wait.length) || has.length >= 4) return learn(has.slice(0, C.PRE_GROUP));
      if (wait.length) return waiting(wait.length);
      finish();
    }

    // ----- Lướt: bấm từ đã biết -----
    function skim(xs) {
      phase = 'luot'; atSkim++;
      known = new Set();
      const last = left().filter(x => !asked(x.w)).length <= xs.length;
      const label = () => { const n = xs.length - known.size; return n ? (last ? 'Xong, học từ chưa biết' : 'Tiếp') : 'Biết hết'; };
      const tile = x => { const p = x[4] || {}; return `<button type="button" class="tt-w${p.g ? ' is-pv' : ''}" aria-pressed="false" data-w="${esc(norm(x[0]))}"><b>${esc(x[0])}</b><small>${esc(p.l || x[1] || '')}</small>${p.g ? `<em>${esc(p.g.slice(0, 5).join('; '))}</em>` : ''}</button>`; };
      const grid = ys => `<div class="tt-grid" lang="en">${ys.map(tile).join('')}</div>`, one = xs.filter(x => !x[4]), pvs = xs.filter(x => x[4]);
      paint(`<h1 class="tt-h">Bấm vào ${one.length ? 'từ' : 'cụm'} bạn đã biết nghĩa</h1><p class="muted">${one.length ? 'Từ' : 'Cụm'} để nguyên là chưa biết, web sẽ dạy.</p>
        ${one.length ? grid(one) : ''}${pvs.length ? `<p class="tt-pv-h"><b>Cụm động từ</b>${pvs.some(x => (x[4] || {}).g) ? '. Cụm nhiều nghĩa có ghi các nghĩa ở dưới, biết hết thì mới bấm.' : ''}</p>${grid(pvs)}` : ''}
        <div class="row tt-foot"><button type="button" class="btn primary" data-go><span>${label()}</span>${I('chevron-right')}</button><span class="small muted">${nSkim > 1 ? 'Màn ' + atSkim + '/' + nSkim + ', ' : ''}<span data-n>${xs.length}</span> từ chưa biết</span></div>`);
      const commit = () => {
        const rows = xs.map(x => ({ word: x[0], level: x[1], ctx: x[3] ? '' : x[2], known: known.has(norm(x[0])), pv: x[4] }));
        rows.filter(r => r.known).forEach(r => knew.push(r.word));
        const job = FULL.get(keys[0]) || {};
        K.setVocab(C.preTake(K.vocab(), rows, { album: ALBUM, ref: keys[0], skill: job.skill || '', today: today() }));
        K.tick();
        next();
      };
      view.onclick = e => {
        const b = e.target.closest('[data-w]');
        if (b) {
          const k = b.dataset.w, yes = !known.has(k);
          if (yes) known.add(k); else known.delete(k);
          b.setAttribute('aria-pressed', String(yes));
          $('[data-n]').textContent = xs.length - known.size;
          $('[data-go] span').textContent = label();
        } else if (e.target.closest('[data-go]')) commit();
      };
      onKey = k => { if (k !== 'Enter' || (document.activeElement || {}).dataset?.w) return false; commit(); return true; };
    }

    // ----- Chờ AI soạn nghĩa -----
    function waiting(n) {
      phase = 'cho';
      onKey = null;
      const draw = () => {
        const ws = left().map(x => x.w).filter(Boolean).filter(w => !C.preMeaning(w));
        paint(AI.err ? `<div class="banner bad">${I('circle-x')}<span>AI chưa soạn được nghĩa: ${esc(AI.err)}.</span></div>
            <div class="row"><button type="button" class="btn primary" data-lai>${I('rotate-ccw')}Thử lại</button><button type="button" class="btn" data-bo>Bỏ qua ${ws.length} từ này, vào làm bài</button></div>${chips(info.size ? ws.map(w => [w.word]) : [], 40)}`
          : `<div class="tt-wait"><p><span class="spinner sm"></span> <b>AI đang soạn nghĩa cho ${AI.n || n} từ</b> <span class="muted" data-dem></span></p><p class="muted">Thường mất ${esc(K.waitText('tu-truoc'))}. Xong là tự sang phần học.</p>${chips(ws.map(w => [w.word]), 40)}</div>`);
      };
      draw();
      clearInterval(timer);
      timer = setInterval(() => { const el = $('[data-dem]'); if (el && AI.t0) el.textContent = Math.round((Date.now() - AI.t0) / 1000) + ' giây'; }, 1000);
      view.onclick = e => {
        if (e.target.closest('[data-lai]')) { AI.err = ''; next(); } else if (e.target.closest('[data-bo]')) {
          const ws = left().map(x => x.w).filter(w => w && !C.preMeaning(w));
          ws.forEach(w => lost.push(w.word));
          K.patchWords(ws.map(w => w.id), w => C.preDone(w, today()));
          AI.err = '';
          K.tick();
          next();
        }
      };
    }
    AI.on = no => {
      if (dead) return;
      (no || []).forEach(w => {   // cụm vừa bị bỏ: lượt học này còn câu khác có cụm đó thì xét tiếp câu ấy
        const k = norm(w.word), x = info.has(k) && lib(keys).left.find(y => norm(y[0]) === k);
        if (x) info.set(k, x); else if (info.delete(k)) gone.push(w.word);
      });
      if ((no || []).length) total = Math.max(info.size, 1);
      if (phase === 'cho') { clearInterval(timer); if (AI.err) return waiting(0); return next(); }
      if (!AI.err) askAI(left().map(x => x.w).filter(asked), rowOf);   // đang học nhóm trước thì soạn sẵn lô sau
      aiFree();
    };
    const fresh = w => K.vocab().find(x => x.id === w.id) || w;

    // ----- Xem 8 từ -----
    const sentHtml = w => { const b = C.preBlank(w); return b ? `<p class="tt-ex" lang="en">${esc(b.before)}<mark>${esc(b.hit)}</mark>${esc(b.after)}${b.vi ? `<span lang="vi">${esc(b.vi)}</span>` : ''}</p>` : ''; };
    function learn(group) {
      phase = 'xem';
      const ws = group.map(fresh);
      paint(`<h1 class="tt-h">${ws.length} từ, xem rồi kiểm tra</h1>
        <div class="tt-cards">${ws.map(w => `<div class="tt-card"><div class="tt-card-h"><button type="button" class="icon-btn" data-say="${esc(w.word)}" aria-label="Nghe ${esc(w.word)}">${I('volume-2')}</button><b lang="en">${esc(w.word)}</b>${w.pos ? `<i>${esc(w.pos)}</i>` : ''}${w.ipa ? `<span class="muted">/${esc(String(w.ipa).replace(/^\/|\/$/g, ''))}/</span>` : ''}</div>${w.pattern ? `<p class="tt-mau" lang="en">${esc(w.pattern)}</p>` : ''}<p class="tt-mean">${esc(C.preMeaning(w))}</p>${sentHtml(w)}</div>`).join('')}</div>
        <div class="row tt-foot"><button type="button" class="btn primary" data-go>${I('play')}Kiểm tra ${ws.length} từ này</button><span class="small muted">Enter</span></div>`);
      window.scrollTo(0, 0);
      view.onclick = e => { const s = e.target.closest('[data-say]'); if (s) speak(s.dataset.say); else if (e.target.closest('[data-go]')) quiz(ws); };
      onKey = k => { if (k !== 'Enter') return false; quiz(ws); return true; };
    }

    // ----- Hỏi: lượt 1 chọn nghĩa, lượt 2 đặt vào câu. Sai thì hỏi lại sau tới khi đúng -----
    function quiz(group) {
      phase = 'hoi';
      const ws = group.map(fresh), pool = C.prePool(K.vocab(), ws, 0, null, PVS);
      const row = i => C.shuffle(ws.map(w => ({ w, kind: C.preKinds(w)[i], lan: i })));
      const q = row(0).concat(row(1)), passed = new Map(ws.map(w => [w.id, new Set()]));
      let at = 0;
      const ask = () => {
        if (dead) return;
        if (at >= q.length) return next();
        const it = q[at], w = it.w, ten = w.kind === 'pv' ? 'cụm' : 'từ', b = it.kind === 'cau' ? C.preBlank(w) : null, ch = C.preChoices(w, pool, it.kind, null, ws), good = it.kind === 'nghia' ? C.preMeaning(w) : w.word;
        let picked = false;
        // Trước chỗ trống là "a" hay "an" thì lộ chữ đầu của đáp án
        const lead = b ? b.before.replace(/\b(a|an)\s+$/i, m => (/^A/.test(m) ? 'A/an ' : 'a/an ')) : '';
        paint(`<div class="tt-q"><p class="small muted">${it.kind === 'cau' ? 'Chọn ' + ten + ' cho chỗ trống' : it.kind === 'nghia' ? (ten === 'cụm' ? 'Cụm' : 'Từ') + ' này nghĩa là gì?' : (ten === 'cụm' ? 'Cụm' : 'Từ') + ' nào có nghĩa này?'}</p>
          ${it.kind === 'nghia' ? `<p class="tt-big" lang="en">${esc(w.word)} <button type="button" class="icon-btn" data-say="${esc(w.word)}" aria-label="Nghe">${I('volume-2')}</button></p>`
            : it.kind === 'cau' ? `<p class="tt-sent" lang="en">${esc(lead)}<span class="tt-gap">_____</span>${esc(b.after)}</p><p class="muted">Nghĩa của ${ten} cần điền: <b>${esc(C.preMeaning(w))}</b></p>`
              : `<p class="tt-big">${esc(C.preMeaning(w))}</p>`}
          <div class="opts"${it.kind === 'nghia' ? '' : ' lang="en"'}>${ch.map((c, i) => `<button type="button" class="opt" data-i="${i}"><span class="key">${i + 1}</span><span class="txt">${esc(c)}</span></button>`).join('')}</div>
          <div class="tt-after" aria-live="polite"></div></div>`);
        if (it.kind === 'nghia') speak(w.word);
        const go = () => { at++; ask(); };
        const pick = i => {
          if (picked || !(i >= 0 && i < ch.length)) return;
          picked = true;
          const ok = ch[i] === good;
          view.querySelectorAll('.opt').forEach((el, j) => { el.disabled = true; el.classList.add(ch[j] === good ? 'right' : j === i ? 'wrong' : 'dim'); });
          if (ok) {
            passed.get(w.id).add(it.lan);
            if (passed.get(w.id).size > 1) { news.push(w.id); K.patchWords([w.id], x => C.preDone(x, today())); K.tick(); }
            onKey = null;
            K.later(420, () => { if (!dead) go(); });
            return;
          }
          q.splice(Math.min(q.length, at + 4), 0, it);   // hỏi lại sau vài câu, thứ tự lựa chọn đổi
          $('.tt-after').innerHTML = `<div class="tt-fix"><p><b lang="en">${esc(w.word)}</b>: ${esc(C.preMeaning(w))}</p>${sentHtml(w)}<div class="row"><button type="button" class="btn primary" data-next>Tiếp${I('chevron-right')}</button><span class="small muted">Lát nữa hỏi lại ${ten} này</span></div></div>`;
          if (it.kind !== 'nghia') speak(w.word);
          onKey = k => { if (k !== 'Enter' && k !== ' ') return false; go(); return true; };
        };
        view.onclick = e => {
          const s = e.target.closest('[data-say]'), o = e.target.closest('[data-i]');
          if (s) speak(s.dataset.say); else if (o) pick(Number(o.dataset.i)); else if (e.target.closest('[data-next]')) go();
        };
        onKey = k => { if (/^[1-4]$/.test(k)) { pick(Number(k) - 1); return true; } return false; };
      };
      ask();
    }

    // ----- Xong -----
    function finish() {
      phase = 'xong';
      const s = statsNow(), nx = s.jobs.find(j => j.left.length && !keys.includes(j.key)), job = (K.pre() || { jobs: [] }).jobs.find(j => j.key === keys[0]) || {};
      const to = back || job.href || '#/', ws = news.map(id => K.vocab().find(w => w.id === id)).filter(Boolean);
      const say = [ws.length ? 'Học mới ' + ws.length + ' từ' : '', knew.length ? knew.length + ' từ bạn đã biết sẵn' : ''].filter(Boolean).join(', ');
      total = Math.max(total, info.size);
      paint(`<div class="tt-end"><h1 class="tt-h">Xong từ của bài này</h1><p class="muted">${say ? say + '. ' : ''}Giờ vào làm bài được rồi.</p>
        ${gone.length ? `<p class="muted">Bỏ qua <b lang="en">${esc(gone.join(', '))}</b>: AI đọc lại câu trong bài, thấy không phải cụm động từ.</p>` : ''}
        ${lost.length ? `<div class="banner">${I('circle-alert')}<span>AI chưa soạn được nghĩa cho: <b lang="en">${esc(lost.join(', '))}</b>. Gặp trong bài thì tra từ điển.</span></div>` : ''}
        <div class="row"><a class="btn primary" href="${esc(to)}">Vào làm bài${I('chevron-right')}</a>${nx ? `<a class="btn" href="${esc(studyHref([nx.key]))}">Học tiếp ${nx.left.length} từ của ${esc(nx.name)}</a>` : ''}</div>
        ${ws.length ? `<div class="section-title">Từ vừa học</div>${wordRows(ws)}` : ''}</div>`);
      view.onclick = e => { const b = e.target.closest('[data-say]'); if (b) speak(b.dataset.say); };
      onKey = k => { if (k !== 'Enter') return false; location.hash = to; return true; };
    }
    begin();
  }

  return { start, refresh, show, gate, gateHtml, look, on, stats: statsNow };
};
