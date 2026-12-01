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
  const fmtScore = x => String(Math.round((Number(x) || 0) * 2) / 2).replace('.', ',');

  // Mở từ điện thoại (cổng học trên điện thoại, cùng Wi-Fi) chứ không phải từ chính máy tính
  const REMOTE = !/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname);

  // ---------------- API ----------------
  async function api(p, method, body) {
    const r = await fetch('/api' + p, { method: method || 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    let j = {};
    try { j = await r.json(); } catch (e) { /* không có JSON */ }
    // Điện thoại hết phiên (đổi mã PIN, cookie hết hạn): quay lại trang nhập PIN
    if (r.status === 401 && j.code === 'phone_login') { location.href = '/dang-nhap'; }
    if (!r.ok) throw Object.assign(new Error(j.error || 'Lỗi ' + r.status), { code: j.code });
    return j;
  }
  const runAI = (task, input) => api('/ai/run', 'POST', { task, input }).then(j => j.result);
  // Phương án trắc nghiệm nghĩa của từ mới: dựng một lần cho mỗi thẻ và bước, để phương án hiện ra và phương án chấm luôn khớp
  // (sổ từ có thể đổi giữa chừng khi AI điền nghĩa nền cho từ khác).
  const guessCache = new Map();
  function guessOpts(card, step) {
    const k = (card.wordId || card.word) + '|' + step;
    if (!guessCache.has(k)) guessCache.set(k, C.buildGuessOptions(card, step, null, C.meaningPool(V, card)));
    return guessCache.get(k);
  }

  // ---------------- Dữ liệu ----------------
  let S = null, V = [], SET = {}, CARDS = { tracks: {}, cards: [] }, GRAMMAR = { groups: [], topics: [] }, DSA = { tags: [], problems: [] }, ROADMAP = { tracks: [] }, IMAGES = { note: '', images: [] }, WORDLISTS = null;
  // Mức theo nguồn và danh sách nguồn của album đề tài: giữ riêng vì WORDLISTS bị xóa sau mỗi lần nhập album.
  let WORDLIST_META = { levels: [], topicSources: [], wordLevels: {}, phraseSources: [] };
  let KOTLIN_CURRICULUM = null, KOTLIN_CHAPTERS = {}, kotlinChapterPromises = {}, kotlinStatus = null, kotlinWarm = false;
  let androidStatus = null, androidCheckedOnce = false;
  let THESIS_DATA = null, thesisLoading = false, thesisRefreshing = false, thesisLoadErr = '', thesisInflight = null;
  const blankState = () => ({ v: 1, xp: 0, days: {}, streak: null, thesis: [], thesisRun: null, breakRun: null, thesisSummary: null, attempts: [], mocks: [], mockActive: null, imgRecent: [], interviews: [], ivActive: null, writeDraft: {}, concepts: {}, grammar: {}, grammarSessions: [], grammarDiff: 'medium', dsa: {}, roadmap: { done: {}, rewarded: {}, kotlin: {}, mentor: {} }, kotlinLab: C.blankKotlinLab(), recurring: {}, best: {}, askedQs: {}, ivCfg: null, studyPlan: C.blankStudyPlan(), vocabTab: 'review', newWordAlbum: '' });
  let saveTimer = null, vocabTimer = null;
  let beforeFlush = [];
  function onBeforeFlush(f) {
    beforeFlush.push(f);
    const off = () => { beforeFlush = beforeFlush.filter(x => x !== f); };
    onCleanup(off);
    return off;
  }
  // Lưu kèm số phiên bản (baseRev). Server thấy lệch thì trả 409: tab này đã cũ, ngừng lưu và nhắc tải lại,
  // để không ghi đè tiến độ vừa lưu ở tab khác. Mỗi loại dữ liệu chỉ có một yêu cầu lưu đang chạy.
  // Kết quả chấm bài / kế hoạch ôn dùng /api/state/patch + BroadcastChannel để nhiều tab cùng sống mà không báo ghi đè oan.
  const TAB_ID = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const SYNC = {
    state: { rev: null, remoteRev: null, inflight: null, again: false, pulling: null },
    vocab: { rev: null, remoteRev: null, inflight: null, again: false, pulling: null },
  };
  let staleTab = false;
  let activeRecorders = 0;
  let activeWordFills = 0;
  let syncChan = null;
  try { if (typeof BroadcastChannel === 'function') syncChan = new BroadcastChannel('tram-hoc-sync'); } catch (e) { syncChan = null; }
  function broadcastSync(msg) {
    if (!syncChan) return;
    try { syncChan.postMessage(Object.assign({ tabId: TAB_ID }, msg)); } catch (e) { /* bỏ qua */ }
  }
  function markStale(msg) {
    if (staleTab) return;
    staleTab = true;
    const bar = document.createElement('div');
    bar.className = 'banner bad';
    bar.id = 'staleBar';
    bar.innerHTML = `${I('circle-alert')}<span>${esc(msg || 'Dữ liệu đã được lưu ở tab khác. Tải lại trang (F5) rồi làm tiếp.')} Tab này đã ngừng lưu để không ghi đè.</span><button class="btn sm" id="staleReload">Tải lại</button>`;
    const col = document.querySelector('.main-col');
    if (col) col.insertBefore(bar, col.firstChild); else document.body.prepend(bar);
    document.getElementById('staleReload').onclick = () => location.reload();
  }
  // Trạng thái chấm bài nền (giữ xuyên suốt khi chuyển trang trong cùng 1 tab)
  const MOCK_GRADES = new Map();     // mockId -> { mockId, running, curStep, totalSteps, curLabel, stepStartedAt, err }
  const ATTEMPT_GRADES = new Map();  // attemptId -> { attemptId, kind, short, ngheGiong, startedAt }
  const gradeUiListeners = new Set();
  function notifyGradeUi() {
    gradeUiListeners.forEach(fn => { try { fn(); } catch (e) { /* bỏ qua */ } });
    if (S) { renderTop(); renderSidebar(); }
  }
  function applyLoadedState(rawState) {
    const next = Object.assign(blankState(), rawState || {});
    next.ivActive = C.ivNormalizeActive(next.ivActive);
    next.mocks = Array.isArray(next.mocks) ? next.mocks : [];
    next.grammarSessions = Array.isArray(next.grammarSessions) ? next.grammarSessions : [];
    next.mockActive = C.mockNormalizeActive(next.mockActive);
    next.imgRecent = Array.isArray(next.imgRecent) ? next.imgRecent : [];
    next.writeDraft = next.writeDraft && typeof next.writeDraft === 'object' ? next.writeDraft : {};
    next.studyPlan = Object.assign(C.blankStudyPlan(), next.studyPlan || {});
    next.thesisSummary = C.thesisNormalizeSummary(next.thesisSummary);
    next.dsa = next.dsa || {};
    if (S) Object.assign(S, next); else S = next;
    ensureRoadmapState();
    ensureKotlinLab();
  }
  function refreshPassiveViewAfterSync(patch) {
    if (!S) return;
    notifyGradeUi();
    const parts = (location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    const p0 = parts[0] || 'home';
    if (p0 === 'home') { refreshToday(); return; }
    if (p0 === 'lich-su') {
      if (parts[1]) {
        const id = decodeURIComponent(parts[1]);
        if (patch && patch.kind === 'attempt_result' && patch.attemptId === id) {
          const a = (S.attempts || []).find(x => x && x.id === id);
          if (a && a.result) showAttempt(a);
        }
      } else {
        animateNext = false;
        viewHistory();
      }
      return;
    }
    if (p0 === 'speaking' || p0 === 'writing') {
      animateNext = false;
      viewToeic(p0);
    }
  }
  function canSilentlyPull(name, ignorePulling) {
    if (staleTab || !S) return false;
    const st = SYNC[name];
    if (!st || st.inflight || (!ignorePulling && st.pulling)) return false;
    const parts = (location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    const p0 = parts[0] || 'home';
    if (name === 'state') {
      if (saveTimer || beforeFlush.length > 0 || activeRecorders > 0) return false;
      if (p0 === 'thi-thu' && routeQuery().get('run') === '1') return false;
      if (p0 === 'toeic' && parts[1]) return false;
      if ((p0 === 'dsa' || p0 === 'ngu-phap' || p0 === 'kotlin') && parts[1]) return false;
      return true;
    }
    if (name === 'vocab') {
      if (vocabTimer || activeWordFills > 0) return false;
      if (p0 === 'tu-vung' && parts.length > 1) return false;
      return true;
    }
    return false;
  }
  async function pullLatest(name) {
    const st = SYNC[name];
    if (!st || !canSilentlyPull(name, false)) return false;
    const p = api('/state')
      .then(j => {
        if (!canSilentlyPull(name, true)) return false;
        if (name === 'state' && typeof j.stateRev === 'number' && j.stateRev > (SYNC.state.rev || 0)) {
          applyLoadedState(j.state);
          SYNC.state.rev = j.stateRev;
          SYNC.state.remoteRev = j.stateRev;
          refreshPassiveViewAfterSync(null);
          return true;
        }
        if (name === 'vocab' && typeof j.vocabRev === 'number' && j.vocabRev > (SYNC.vocab.rev || 0)) {
          V = Array.isArray(j.vocab) ? j.vocab : [];
          SYNC.vocab.rev = j.vocabRev;
          SYNC.vocab.remoteRev = j.vocabRev;
          renderSidebar();
          return true;
        }
        return false;
      })
      .catch(() => false)
      .finally(() => { if (st.pulling === p) st.pulling = null; });
    st.pulling = p;
    return p;
  }
  function syncRemoteIfIdle() {
    if (SYNC.state.remoteRev && SYNC.state.rev !== null && SYNC.state.remoteRev > SYNC.state.rev && canSilentlyPull('state')) {
      pullLatest('state');
    }
    if (SYNC.vocab.remoteRev && SYNC.vocab.rev !== null && SYNC.vocab.remoteRev > SYNC.vocab.rev && canSilentlyPull('vocab')) {
      pullLatest('vocab');
    }
  }
  if (syncChan) {
    syncChan.onmessage = ev => {
      const m = ev && ev.data;
      if (!m || m.tabId === TAB_ID || !S) return;
      if (m.type === 'state-patched' && m.patch) {
        const applied = C.applyStatePatch(S, m.patch);
        if (applied.applied) {
          Object.assign(S, applied.state);
          if (!staleTab && typeof m.rev === 'number' && m.prevRev === SYNC.state.rev) {
            SYNC.state.rev = m.rev;
          }
          if (typeof m.rev === 'number') SYNC.state.remoteRev = Math.max(SYNC.state.remoteRev || 0, m.rev);
          refreshPassiveViewAfterSync(m.patch);
        } else if (typeof m.rev === 'number') {
          SYNC.state.remoteRev = Math.max(SYNC.state.remoteRev || 0, m.rev);
          if (canSilentlyPull('state')) pullLatest('state');
        }
        return;
      }
      if (m.type === 'saved' && (m.res === 'state' || m.res === 'vocab') && typeof m.rev === 'number') {
        const st = SYNC[m.res];
        st.remoteRev = Math.max(st.remoteRev || 0, m.rev);
        if (st.rev !== null && m.rev > st.rev && canSilentlyPull(m.res)) {
          pullLatest(m.res);
        }
      }
    };
  }
  function putRes(name, keepalive) {
    const st = SYNC[name];
    const data = name === 'state' ? S : V;
    if (staleTab || !data) return Promise.resolve();
    if (st.inflight) { st.again = true; return st.inflight; }
    const body = JSON.stringify(name === 'state' ? { state: S, baseRev: st.rev } : { vocab: V, baseRev: st.rev });
    const opts = { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body };
    if (keepalive && body.length < 60000) opts.keepalive = true;
    st.inflight = fetch('/api/' + name, opts)
      .then(async r => {
        let j = {};
        try { j = await r.json(); } catch (e) { /* không có JSON */ }
        if (r.status === 409) { markStale(j.error); return; }
        if (!r.ok) throw new Error(j.error || 'Lỗi ' + r.status);
        if (name === 'state' && Array.isArray(j.mergedPatches) && j.mergedPatches.length && S) {
          const merged = C.applyStatePatches(S, j.mergedPatches);
          if (merged.ok) {
            Object.assign(S, merged.state);
            refreshPassiveViewAfterSync(j.mergedPatches[j.mergedPatches.length - 1]);
          }
        }
        if (typeof j.rev === 'number') {
          st.rev = j.rev;
          st.remoteRev = Math.max(st.remoteRev || 0, j.rev);
          broadcastSync({ type: 'saved', res: name, rev: j.rev });
        }
      })
      .catch(e => { if (!keepalive) toast((name === 'state' ? 'Không lưu được tiến độ: ' : 'Không lưu được từ vựng: ') + e.message, 'bad'); })
      .finally(() => { st.inflight = null; if (st.again) { st.again = false; putRes(name); } });
    return st.inflight;
  }
  const sendState = keepalive => putRes('state', keepalive);
  const sendVocab = keepalive => putRes('vocab', keepalive);
  function save(immediate) {
    clearTimeout(saveTimer); saveTimer = null;
    if (immediate) return sendState(false);
    saveTimer = setTimeout(() => { saveTimer = null; sendState(false); }, 300);
  }
  function saveVocab(immediate) {
    clearTimeout(vocabTimer); vocabTimer = null;
    if (immediate) return sendVocab(false);
    vocabTimer = setTimeout(() => { vocabTimer = null; sendVocab(false); }, 300);
  }
  async function flushStateNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; sendState(false); }
    while (SYNC.state.inflight) await SYNC.state.inflight;
  }
  // Lưu từng phần (kết quả chấm bài, kế hoạch ôn) thẳng vào server mà không ghi đè cả state.json, tránh đụng tab khác
  async function saveStatePatch(patch) {
    if (!S || !patch) return { ok: false, applied: false, mockDone: false };
    if (!staleTab) await flushStateNow();
    const local = C.applyStatePatch(S, patch);
    if (local.applied) Object.assign(S, local.state);
    try {
      const r = await api('/state/patch', 'POST', { patch });
      if (r && r.applied) {
        if (!staleTab && typeof r.rev === 'number' && r.prevRev === SYNC.state.rev) {
          SYNC.state.rev = r.rev;
        }
        if (typeof r.rev === 'number') SYNC.state.remoteRev = Math.max(SYNC.state.remoteRev || 0, r.rev);
        broadcastSync({ type: 'state-patched', patch, prevRev: r.prevRev, rev: r.rev, mockDone: !!r.mockDone });
        return { ok: true, applied: true, rev: r.rev, mockDone: !!r.mockDone };
      }
    } catch (e) {
      // Nếu bài chưa kịp ghi xuống state.json trước đó (404), quay lại lưu cả state nếu tab chưa stale
      if (!staleTab) await save(true);
      return { ok: !staleTab, applied: false, mockDone: local.mockDone };
    }
    if (!staleTab) await save(true);
    return { ok: !staleTab, applied: false, mockDone: local.mockDone };
  }
  // Trước khi gọi API cũng sửa vocab trên server (nhập album, nhập file): đẩy bản đang chờ và đợi bản đang gửi xong,
  // nếu không số phiên bản sẽ lệch và tab bị coi là cũ.
  async function flushVocabNow() {
    if (vocabTimer) { clearTimeout(vocabTimer); vocabTimer = null; sendVocab(false); }
    while (SYNC.vocab.inflight) await SYNC.vocab.inflight;
  }
  function flushSaves() {
    beforeFlush.forEach(f => { try { f(); } catch (e) { /* bỏ qua */ } });
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; sendState(true); }
    if (vocabTimer) { clearTimeout(vocabTimer); vocabTimer = null; sendVocab(true); }
  }
  const today = () => C.dayKey();
  let currentDay = today();
  const routeKey = () => location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)[0] || 'home';
  function routeQuery() {
    const idx = location.hash.indexOf('?');
    return new URLSearchParams(idx >= 0 ? location.hash.slice(idx + 1) : '');
  }
  const isTodayRoute = () => routeKey() === 'home';
  function refreshToday() { if (isTodayRoute() && S) { animateNext = false; viewToday(); } }

  function buildPlanCtx(k) {
    return {
      vocab: V,
      state: S,
      grammarTopics: (GRAMMAR && GRAMMAR.topics) || [],
      roadmap: ROADMAP,
      kotlinCurriculum: KOTLIN_CURRICULUM,
      settings: SET,
      thesisSummary: (THESIS_DATA && C.thesisNormalizeSummary(THESIS_DATA)) || (S && S.thesisSummary) || null,
      thesisNext: (THESIS_DATA && Array.isArray(THESIS_DATA.next)) ? THESIS_DATA.next : null,
      today: k || today(),
    };
  }
  async function fetchThesisData(refresh) {
    if (thesisInflight && !refresh) return thesisInflight;
    const isRef = !!refresh;
    thesisLoading = !THESIS_DATA;
    thesisRefreshing = isRef;
    if (isRef) thesisLoadErr = '';
    const p = api('/thesis' + (isRef ? '?refresh=1' : ''))
      .then(res => {
        THESIS_DATA = res;
        thesisLoadErr = '';
        thesisLoading = false;
        thesisRefreshing = false;
        if (thesisInflight === p) thesisInflight = null;
        if (S) {
          const norm = C.thesisNormalizeSummary(res);
          if (norm) {
            const prevStr = JSON.stringify(S.thesisSummary || null);
            const nextStr = JSON.stringify(norm);
            const k = today();
            const curDay = ensureDay();
            const upgraded = C.upgradeDayPlan(curDay, C.dailyPlan(k, buildPlanCtx(k)));
            const dayChanged = JSON.stringify(curDay) !== JSON.stringify(upgraded);
            if (prevStr !== nextStr || dayChanged) {
              S.thesisSummary = norm;
              S.days[k] = upgraded;
              save();
            }
          }
        }
        renderSidebar();
        refreshToday();
        if (routeKey() === 'khoa-luan') {
          animateNext = false;
          viewThesis();
        }
        return res;
      })
      .catch(e => {
        thesisLoadErr = (e && e.message) || 'Không đọc được kế hoạch khóa luận';
        thesisLoading = false;
        thesisRefreshing = false;
        if (thesisInflight === p) thesisInflight = null;
        if (routeKey() === 'khoa-luan') {
          animateNext = false;
          viewThesis();
        }
        throw e;
      });
    thesisInflight = p;
    return p;
  }
  function ensureDay() {
    const k = today();
    const cur = S.days[k];
    if (!cur || !Array.isArray(cur.quests)) {
      S.days[k] = { planV: C.PLAN_V, quests: C.dailyPlan(k, buildPlanCtx(k)), rerolled: false, full: false, xp: 0 };
      save();
    } else if (cur.preplanned || !(Number(cur.planV) >= C.PLAN_V)) {
      // Ngày đã soạn sẵn từ hôm trước (làm trước phần ngày mai) hoặc kế hoạch bản cũ: tính lại theo hôm nay, giữ tiến độ.
      const up = C.upgradeDayPlan(cur, C.dailyPlan(k, buildPlanCtx(k)));
      delete up.preplanned;
      S.days[k] = up;
      if (cur.preplanned && up.full) S.streak = C.touchStreak(S.streak, k);   // đã làm trước trọn ngày: vẫn giữ chuỗi
      save();
    } else {
      const ktEnabled = !SET || !SET.enabledTracks || SET.enabledTracks.kotlin !== false;
      const missingKotlin = ktEnabled && !cur.quests.some(q => q && q.id === 'kotlin');
      if (missingKotlin) {
        S.days[k] = C.upgradeDayPlan(cur, C.dailyPlan(k, buildPlanCtx(k)));
        save();
      } else {
        const mig = C.migrateDayPlanRoutes(cur);
        if (mig.changed) {
          S.days[k] = mig.day;
          save();
        }
      }
    }
    return S.days[k];
  }
  function checkDayRollover() {
    if (!S) return;
    const k = today();
    if (k === currentDay) return;
    currentDay = k;
    ensureDay();
    renderTop();
    renderSidebar();
    refreshToday();
    renderPip(true);
  }
  function addXp(n) { S.xp += n; const d = ensureDay(); d.xp = (d.xp || 0) + n; }
  function gain(n, why) { if (!n) return; addXp(n); save(); renderTop(); if (why) toast('+' + n + ' XP · ' + why, 'xp'); }
  // Kế hoạch ngày mai (soạn sẵn khi người dùng chọn làm trước); tới mai ensureDay tính lại và giữ phần đã làm.
  function tomorrowKey() { return C.addDays(today(), 1); }
  function ensureTomorrow() {
    const tk = tomorrowKey();
    const cur = S.days[tk];
    if (!cur || !Array.isArray(cur.quests)) {
      S.days[tk] = { planV: C.PLAN_V, quests: C.dailyPlan(tk, buildPlanCtx(tk)), rerolled: false, full: false, xp: 0, preplanned: true };
    }
    return S.days[tk];
  }
  function progress(kind, amount) {
    const k = today();
    currentDay = k;
    const day = ensureDay();
    const armed = day.quests.some(q => q && q.kind === kind && q.ahead);
    const r = C.applyEventAhead(day, armed ? ensureTomorrow() : null, kind, amount === undefined ? 1 : amount);
    S.days[k] = r.day;
    if (r.nextDay) S.days[tomorrowKey()] = r.nextDay;
    S.streak = C.touchStreak(S.streak, k);
    r.completed.forEach(q => { addXp(q.xp); toast('Xong bước: ' + q.label + ' · +' + q.xp + ' XP', 'quest'); });
    if (r.fullDay) { addXp(C.XP.full_day); toast('Ngày trọn vẹn! +' + C.XP.full_day + ' XP', 'quest'); celebrate(); }
    if (r.aheadUsed > 0 && !r.aheadCompleted.length) {
      const nq = r.nextDay.quests.find(q => q && q.kind === kind);
      if (nq) toast('Đã ghi vào ngày mai: ' + nq.label + ' ' + nq.progress + '/' + nq.target, 'ok');
    }
    r.aheadCompleted.forEach(q => { addXp(q.xp); toast('Làm trước xong bước ngày mai: ' + q.label + ' · +' + q.xp + ' XP', 'quest'); });
    if (r.aheadFullDay) { addXp(C.XP.full_day); toast('Đã làm trước trọn kế hoạch ngày mai! +' + C.XP.full_day + ' XP', 'quest'); celebrate(); }
    save(); renderTop(); renderSidebar(); refreshToday();
  }
  function toeicReviewProgress(att) {
    if (C.toeicCountsAsReview(S.attempts, att, today(), !!routeQuery().get('on'))) progress('on_tap', 1);
  }
  function reviewWord(id, ok) {
    const i = V.findIndex(x => x.id === id);
    if (i < 0) return;
    V[i] = C.review(V[i], ok, today());
    saveVocab();
  }
  function topRecurring() { return Object.entries(S.recurring || {}).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]); }
  function grammarTopicFor(id) { return (GRAMMAR.topics || []).find(t => t.id === id) || null; }
  function reviewGrammarTopic(id, outcome) {
    const topic = grammarTopicFor(id);
    if (!topic) return null;
    const k = today();
    S.grammar = S.grammar || {};
    const prev = C.grammarEntry(topic, S.grammar, k);
    const next = C.reviewGrammar(prev, outcome, k);
    S.grammar[id] = next;
    const promoted = outcome === true || outcome === 'up';
    if (promoted && S.studyPlan && Array.isArray(S.studyPlan.grammarPriority)) {
      S.studyPlan.grammarPriority = S.studyPlan.grammarPriority.filter(g => g.id !== id);
    }
    save();
    renderSidebar(routeKey());
    return { prev, next };
  }
  async function applyStudyPlanResult(r, source) {
    const k = today();
    const applied = C.applyStudyPlan(S.studyPlan, r, { today: k, now: Date.now(), source, vocab: V });
    const grammarDue = (r.grammar || [])
      .filter(g => g && g.id)
      .map(g => {
        const tp = grammarTopicFor(g.id);
        return { id: g.id, level: tp ? tp.level : undefined };
      });
    await saveStatePatch({
      kind: 'study_plan',
      studyPlan: applied.studyPlan,
      grammarDue,
      today: k,
    });
    renderSidebar(routeKey());
    if (applied.newWords.length && !staleTab) {
      if (canSilentlyPull('vocab')) await pullLatest('vocab');
      applied.newWords.forEach(nw => {
        addWord(nw.word, nw.meaning_vi || '', { context: nw.context, src: 'study-plan', status: 'new', silent: true });
      });
    }
    toast('Đã cập nhật danh sách ôn theo lỗi vừa rồi', 'ok');
    refreshToday();
  }
  function triggerStudyPlanUpdate(payload) {
    if (!S || !payload) return;
    const grammarIds = payload.useGrammar ? (GRAMMAR.topics || []).map(t => ({ id: t.id, title: t.title })) : [];
    const cardIds = payload.useCards ? (CARDS.cards || []).map(c => ({ id: c.id, concept: c.concept })) : [];
    runAI('update_study_plan', {
      source: payload.source || '',
      kind: payload.kind || '',
      summary: payload.summary || '',
      mistakes: payload.mistakes || [],
      grammarIds,
      cardIds,
    }).then(r => applyStudyPlanResult(r, payload.source || '')).catch(() => { /* chạy nền, không làm phiền người dùng */ });
  }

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
  const voiceListeners = [];
  function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; voiceListeners.forEach(f => { try { f(); } catch (e) { /* bỏ qua */ } }); }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  // Giọng và tốc độ người học chọn ở Cài đặt: lưu theo từng trình duyệt (mỗi trình duyệt có bộ giọng khác nhau)
  const GIONG_KEY = 'tram.giong', TOCDO_KEY = 'tram.tocdo';
  const docLS = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const ghiLS = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } };
  const tocDoDoc = () => { const r = Number(docLS(TOCDO_KEY)); return r >= 0.7 && r <= 1.3 ? r : 0.95; };
  // Đọc tiếng Anh bằng giọng tự nhiên nhất có trong trình duyệt (C.pickVoices), đọc từng câu một.
  // opts.role = 'caller': giọng thứ hai (người gọi ở Q8–10). Lượt đọc mới hủy lượt cũ (speakGen).
  let speakGen = 0;
  function speak(text, opts) {
    const o = opts || {};
    return new Promise(res => {
      if (!window.speechSynthesis || !text) return res();
      speechSynthesis.cancel();
      const gen = ++speakGen;
      const lang = o.lang || 'en-US';
      let v = null;
      if (/^en/i.test(lang)) { const p = C.pickVoices(voices, docLS(GIONG_KEY)); v = o.role === 'caller' ? p.alt : p.main; }
      else v = voices.find(x => x.lang === lang) || voices.find(x => x.lang && x.lang.slice(0, 2) === lang.slice(0, 2)) || null;
      const rate = o.rate || tocDoDoc();
      const chunks = C.splitSpeech(text);
      let i = 0, done = false;
      const fin = () => { if (!done) { done = true; res(); } };
      const next = () => {
        if (done) return;
        if (gen !== speakGen || i >= chunks.length) return fin();
        const u = new SpeechSynthesisUtterance(chunks[i++]);
        u.lang = v ? v.lang : lang; u.rate = rate;
        if (v) u.voice = v;
        let xong = false;
        const tiep = () => { if (!xong) { xong = true; clearTimeout(tm); next(); } };
        u.onend = tiep; u.onerror = tiep;
        const tm = setTimeout(tiep, Math.max(4000, u.text.length * 120 / rate));
        speechSynthesis.speak(u);
      };
      next();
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
      // Đo mức âm thanh micro (thanh mức khi đang nói, thay cho chữ trực tiếp)
      let actx = null, an = null, buf = null;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        actx = new AC();
        an = actx.createAnalyser();
        an.fftSize = 1024;
        actx.createMediaStreamSource(stream).connect(an);
        buf = new Float32Array(an.fftSize);
      } catch (e) { an = null; }
      const track = stream.getAudioTracks()[0];
      let closed = false;
      activeRecorders++;
      return {
        label: (track && track.label) || '',
        start() { chunks = []; if (actx && actx.state === 'suspended') actx.resume().catch(() => {}); try { mr.start(); } catch (e) { /* bỏ qua */ } },
        level() {
          if (!an) return -1;
          an.getFloatTimeDomainData(buf);
          let s = 0;
          for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
          return Math.sqrt(s / buf.length);
        },
        stop() {
          return new Promise(res => {
            if (mr.state === 'inactive') return res(null);
            mr.onstop = () => { const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); res({ blob, url: URL.createObjectURL(blob) }); };
            mr.stop();
          });
        },
        close() {
          if (!closed) { closed = true; activeRecorders = Math.max(0, activeRecorders - 1); }
          try { if (mr.state !== 'inactive') mr.stop(); } catch (e) { /* bỏ qua */ }
          stream.getTracks().forEach(t => t.stop());
          if (actx) { try { actx.close(); } catch (e) { /* bỏ qua */ } }
        },
      };
    } catch (e) { toast('Không mở được micro: ' + e.message, 'bad'); return null; }
  }
  // Thanh mức micro khi đang ghi âm (#lvl, #lvl-note). Trả hàm dừng.
  function micMeterHtml(recorder) {
    if (!recorder && !window.isSecureContext) return '<p class="small bad-text">Trình duyệt điện thoại chặn micro khi trang không phải https hay localhost, nên ở đây không ghi âm được. Nói xong bạn gõ lại ý đã nói, hoặc luyện Speaking trên máy tính.</p>';
    if (!recorder) return '<p class="small bad-text">Không mở được micro nên không ghi âm được. Nói xong bạn sẽ gõ lại ý đã nói.</p>';
    const ten = recorder.label ? `<p class="small muted mic-name">${I('mic')}Micro: ${esc(recorder.label)}</p>` : '';
    const bt = micLooksBluetooth(recorder.label)
      ? '<p class="small bad-text">Micro này có vẻ là tai nghe Bluetooth: khi dùng micro, tai nghe chuyển sang chất lượng cuộc gọi điện thoại. Gemini thường vẫn nghe được, nhưng nếu bản chữ sai nhiều thì đổi sang micro laptop hoặc tai nghe có dây (biểu tượng ổ khóa cạnh địa chỉ web → Micro).</p>'
      : '';
    return `<div class="mic-meter" title="Mức âm thanh micro"><span id="lvl"></span></div><p class="small muted" id="lvl-note">Đang thu âm. Nói xong, ${asrTen()} sẽ nghe lại bản ghi và chép thành chữ.</p>${ten}${bt}`;
  }
  // Tên micro kiểu tai nghe Bluetooth ở chế độ rảnh tay (chất lượng cuộc gọi)
  function micLooksBluetooth(label) {
    return /hands-?free|bluetooth|airpods|buds|\bbt\b|headset \(/i.test(String(label || ''));
  }
  function startMicMeter(recorder) {
    if (!recorder || !recorder.level) return () => {};
    const t0 = Date.now();
    let peak = 0, warned = false;
    const tk = setInterval(() => {
      const v = recorder.level();
      if (v < 0) return;
      peak = Math.max(peak, v);
      const el = document.getElementById('lvl');
      if (el) el.style.width = Math.min(100, Math.round(Math.sqrt(v) * 180)) + '%';
      // 4 giây vẫn gần như im lặng: nhắc kiểm tra micro
      if (!warned && Date.now() - t0 > 4000 && peak < 0.01) {
        warned = true;
        const n = document.getElementById('lvl-note');
        if (n) { n.textContent = 'Chưa nghe thấy tiếng nào. Kiểm tra micro (đúng thiết bị, chưa tắt tiếng) rồi nói to hơn.'; n.classList.add('bad-text'); }
      }
    }, 120);
    onCleanup(() => clearInterval(tk));
    return () => clearInterval(tk);
  }

  // ---- Máy nghe lại bản ghi Speaking (server/nghe-gemini.js): Gemini qua agy, lỗi thì Whisper trên máy (server/whisper.js) ----
  // Speaking không dùng nhận dạng của trình duyệt nữa: nói xong, bản ghi được đổi sang WAV 16 kHz và gửi lên server.
  let whisperInfo = null;
  async function whisperOk() {
    if (whisperInfo === null) { try { whisperInfo = await api('/speech/status'); } catch (e) { whisperInfo = { ok: false }; } }
    return Boolean(whisperInfo && whisperInfo.ok);
  }
  // Tên công cụ đang nghe (theo Cài đặt); engine của từng phần thì lấy từ kết quả (có thể đã lùi về Whisper)
  const asrTen = engine => ((engine || (whisperInfo && whisperInfo.engine) || 'gemini') === 'whisper' ? 'Whisper' : 'Gemini');
  async function blobToWav16(blob) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    try {
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000);
      const src = off.createBufferSource();
      src.buffer = buf;
      src.connect(off.destination);
      src.start();
      const out = await off.startRendering();
      return C.encodeWav16(out.getChannelData(0), 16000);
    } finally { try { ctx.close(); } catch (e) { /* bỏ qua */ } }
  }
  function u8ToBase64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // Trả null nếu không có công cụ nghe nào; ném lỗi nếu nghe hỏng. engine: 'gemini' | 'whisper'; fallback: lý do Gemini lỗi phải dùng Whisper.
  async function whisperTranscribe(blob, kind) {
    if (!blob || !(await whisperOk())) return null;
    const wav = await blobToWav16(blob);
    const r = await api('/speech/transcribe', 'POST', { wav: u8ToBase64(wav), kind: kind || '' });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Không nghe được bản ghi');
    return { text: String(r.text || '').trim(), speech: r.metrics || null, words: (r.words || []).map(w => ({ w: w.w, p: w.p })), ms: r.ms, engine: r.engine === 'gemini' ? 'gemini' : 'whisper', fallback: r.fallback || '' };
  }
  // Tóm tắt số liệu nói để hiện cho người học
  function speechSummary(s) {
    if (!s) return '';
    const bits = [];
    if (s.tuMoiPhut) bits.push(s.tuMoiPhut + ' từ/phút');
    bits.push(s.soTu + ' từ trong ' + s.giayNoi + ' giây');
    bits.push((s.khoangLang || []).length ? (s.khoangLang || []).length + ' chỗ ngập ngừng trên 1 giây' : 'không ngập ngừng lâu');
    if ((s.tuDem || []).length) bits.push((s.tuDem || []).length + ' từ đệm (' + Array.from(new Set(s.tuDem)).join(', ') + ')');
    if ((s.boSot || []).length) bits.push('máy không nghe ra ' + boSotText(s));
    return bits.join(' · ');
  }
  // Đoạn có tiếng nói mà Whisper không ra chữ, dạng "0:27–0:36, 0:40–0:45"
  function boSotText(s) {
    const mmss = x => Math.floor(x / 60) + ':' + String(Math.round(x % 60)).padStart(2, '0');
    return ((s && s.boSot) || []).map(b => mmss(b.tu) + '–' + mmss(b.den)).join(', ');
  }

  // ---------------- Khung: topbar, sidebar, theme ----------------
  let pipWin = null, pipOpening = false, pipPhase = null, pipConfirmStop = false, pipRenderedKey = '', pipDelegateBound = false;
  const isPipOpen = () => !!(pipWin && !pipWin.closed);
  function syncPipTheme() {
    if (!isPipOpen()) return;
    try {
      pipWin.document.documentElement.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') || 'light');
    } catch (e) { /* bỏ qua */ }
  }
  document.getElementById('menuBtn').innerHTML = I('menu', 'i-lg');
  document.getElementById('brandMark').innerHTML = I('target');
  const themeBtn = document.getElementById('themeBtn');
  function paintTheme() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeBtn.innerHTML = I(dark ? 'sun' : 'moon');
    themeBtn.title = dark ? 'Giao diện sáng' : 'Giao diện tối';
    syncPipTheme();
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

  const thesisLeft = () => (S && S.thesisRun ? C.focusLeft(S.thesisRun, Date.now()) : 0);
  const breakLeft = () => (S && S.breakRun ? C.breakLeft(S.breakRun, Date.now()) : 0);
  function renderTop() {
    if (!S) return;
    const lv = C.levelInfo(S.xp);
    const st = C.streakNow(S.streak, today());
    const pipOpen = isPipOpen();
    let focusPill = '';
    if (S.thesisRun) {
      const paused = C.focusIsPaused(S.thesisRun);
      const stepLbl = thesisRunStepLabel(S.thesisRun);
      const tip = (paused ? 'Phiên khóa luận đang tạm dừng' : 'Phiên khóa luận đang chạy') + (stepLbl ? ' · ' + stepLbl : '');
      focusPill = `<span class="thesis-top-group${paused ? ' is-paused' : ''}">` +
        `<a class="pill thesis-pill${paused ? ' is-paused' : ''}" href="#/khoa-luan" title="${esc(tip)}">${I(paused ? 'pause' : 'timer')}<b data-thesis-left>${fmtTime(thesisLeft())}</b>${paused ? '<span class="thesis-pill-tag hide-sm">Tạm dừng</span>' : ''}</a>` +
        `<button type="button" class="pill thesis-pip-btn${pipOpen ? ' active' : ''}" data-pip-toggle title="${pipOpen ? 'Đóng đồng hồ nổi' : 'Mở đồng hồ nổi (PiP)'}" aria-label="${pipOpen ? 'Đóng đồng hồ nổi' : 'Mở đồng hồ nổi'}">${I('picture-in-picture-2')}<span class="hide-sm">${pipOpen ? 'Đang nổi' : 'Đồng hồ nổi'}</span></button>` +
        `</span>`;
    } else if (S.breakRun) {
      focusPill = `<span class="thesis-top-group is-break">` +
        `<a class="pill thesis-pill is-break" href="#/khoa-luan" title="Đang nghỉ giữa phiên khóa luận">${I('coffee')}<span class="hide-sm">Nghỉ</span><b data-break-left>${fmtTime(breakLeft())}</b></a>` +
        `<button type="button" class="pill thesis-pip-btn${pipOpen ? ' active' : ''}" data-pip-toggle title="${pipOpen ? 'Đóng đồng hồ nổi' : 'Mở đồng hồ nổi (PiP)'}" aria-label="${pipOpen ? 'Đóng đồng hồ nổi' : 'Mở đồng hồ nổi'}">${I('picture-in-picture-2')}<span class="hide-sm">${pipOpen ? 'Đang nổi' : 'Đồng hồ nổi'}</span></button>` +
        `</span>`;
    }
    let gradePill = '';
    const runningMocks = Array.from(MOCK_GRADES.values()).filter(g => g && g.running);
    const runningAtts = Array.from(ATTEMPT_GRADES.values());
    const extraGrades = runningMocks.length + runningAtts.length - 1;
    if (runningMocks.length) {
      const g = runningMocks[0];
      const stepTxt = g.totalSteps ? (Math.max(1, g.curStep) + '/' + g.totalSteps) : '…';
      gradePill = `<a class="pill grade-pill" href="#/thi-thu/${encodeURIComponent(g.mockId)}" title="Đang chấm nền bài thi thử (${esc(g.curLabel || '…')}) — bạn cứ học mục khác trong tab này, bấm để xem tiến độ"><span class="spinner sm"></span><span>Đang chấm <b>${esc(stepTxt)}</b>${extraGrades > 0 ? ' (+' + extraGrades + ')' : ''}</span></a>`;
    } else if (runningAtts.length) {
      const g = runningAtts[0];
      gradePill = `<a class="pill grade-pill" href="#/lich-su/${encodeURIComponent(g.attemptId)}" title="AI đang chấm nền ${esc(g.short)} — bạn cứ học mục khác trong tab này, bấm để xem"><span class="spinner sm"></span><span>Đang chấm <span class="hide-sm">${esc(g.short)}</span>${extraGrades > 0 ? ' (+' + extraGrades + ')' : ''}</span></a>`;
    }
    document.getElementById('topStats').innerHTML =
      gradePill +
      focusPill +
      `<span class="pill" title="Chuỗi ngày học · ${st.shields} khiên tuần này">${I('flame')}<b>${st.count}</b><span class="hide-sm">ngày</span>${st.shields ? `<span class="shield-mini">${I('shield')}${st.shields}</span>` : ''}</span>` +
      `<span class="pill" title="${S.xp} XP">${I('zap')}<span>Cấp <b>${lv.level}</b></span><span class="lvbar hide-sm"><i style="width:${lv.pct}%"></i></span></span>`;
  }
  function activeNavKey() {
    const parts = (location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    const p0 = parts[0] || '';
    const p1 = parts[1] || '';
    if (!p0 || p0 === 'home') return 'home';
    if (p0 === 'tu-vung') return 'tu-vung';
    if (p0 === 'ngu-phap') return 'ngu-phap';
    if (p0 === 'speaking') return 'speaking';
    if (p0 === 'writing') return 'writing';
    if (p0 === 'thi-thu') return 'thi-thu';
    if (p0 === 'toeic') {
      if (p1.startsWith('s_')) return 'speaking';
      if (p1.startsWith('w_')) return 'writing';
      return 'toeic';
    }
    if (p0 === 'khoa-luan') return 'khoa-luan';
    if (p0 === 'phong-van') return 'phong-van';
    if (p0 === 'dsa') return 'dsa';
    if (p0 === 'kotlin') return 'kotlin';
    if (p0 === 'du-an') return 'du-an';
    if (p0 === 'lo-trinh') {
      if (p1 === 'kotlin-android' || p1 === 'kotlin') return 'kotlin';
      if (p1 === 'rn-project-2' || p1 === 'kotlin-project-1' || p1 === 'kotlin-project-2') return 'du-an';
      return 'lo-trinh';
    }
    if (p0 === 'lich-su') return 'lich-su';
    if (p0 === 'cai-dat') return 'cai-dat';
    return 'home';
  }
  function renderSidebar() {
    const active = activeNavKey();
    const k = today();
    const due = C.dueList(V, k).length;
    const gDue = C.grammarDueList(GRAMMAR.topics || [], (S && S.grammar) || {}, S && S.studyPlan, k).length;
    const hasIvActive = C.hasActiveInterview(S && S.ivActive);
    const hasMockActive = !!C.mockNormalizeActive(S && S.mockActive);
    const mockCount = Array.isArray(S && S.mocks) ? S.mocks.length : 0;
    const dsaProbs = DSA.problems || [];
    const dsaBadge = dsaProbs.length ? C.dsaStats(dsaProbs, S && S.dsa).solved + '/' + dsaProbs.length : '';

    let todayBadge = '';
    if (S) {
      const dayObj = ensureDay();
      const ps = C.planSummary(dayObj && dayObj.quests);
      if (ps.totalSteps > 0) todayBadge = ps.doneSteps + '/' + ps.totalSteps;
    }

    const dT = C.diffDays(k, (SET && SET.toeicDate) || '2026-12-25');
    const toeicGrpLabel = dT >= 0 ? ('TOEIC S&W · còn ' + dT + ' ngày') : 'TOEIC S&W';
    const toe = C.toeicReadiness(V, (S && S.attempts) || []);

    const dK = C.diffDays(k, (SET && SET.thesisDate) || '2026-12-31');
    const thesisGrpLabel = dK >= 0 ? ('Khóa luận · còn ' + dK + ' ngày') : 'Khóa luận';
    const thesisMin = ((S && S.thesis) || []).reduce((a, x) => a + (Number(x && x.min) || 0), 0);
    const thesisHrs = round1(thesisMin / 60);
    const thesisTarget = Math.max(1, Number((SET && SET.thesisTargetHours) || 40));
    const tsBadgeSrc = (THESIS_DATA && THESIS_DATA.summary) || (S && S.thesisSummary) || null;
    const thesisBadge = (tsBadgeSrc && Number(tsBadgeSrc.tasks) > 0)
      ? (tsBadgeSrc.tasksDone + '/' + tsBadgeSrc.tasks)
      : (thesisHrs + '/' + thesisTarget + ' giờ');

    const doneMap = (S && S.roadmap && S.roadmap.done) || {};
    const klStats = KOTLIN_CURRICULUM ? C.kotlinLabStats(KOTLIN_CURRICULUM, S && S.kotlinLab, k, KOTLIN_CHAPTERS) : null;
    const ktBadge = klStats && klStats.readyLessons ? (klStats.doneLessons + '/' + klStats.readyLessons) : '';

    const projIds = ['rn-project-2', 'kotlin-project-1', 'kotlin-project-2'];
    let projDone = 0, projTotal = 0;
    projIds.forEach(pid => {
      const tr = roadmapTrackById(pid);
      if (!tr) return;
      const pr = C.roadmapTrackProgress(tr, doneMap);
      projDone += pr.done;
      projTotal += pr.total;
    });
    const projBadge = projTotal ? projDone + '/' + projTotal : '';

    const rmOv = (ROADMAP && ROADMAP.tracks && ROADMAP.tracks.length) ? C.roadmapOverview(ROADMAP, doneMap, k) : null;
    const rmBadge = rmOv && rmOv.totalMilestones ? rmOv.doneMilestones + '/' + rmOv.totalMilestones : '';

    const item = (href, key, ic, label, count, dotTitle) => `<a class="nav-item ${active === key ? 'active' : ''}" href="${href}">${I(ic)}<span>${label}</span>${dotTitle ? `<span class="nav-dot" title="${esc(dotTitle)}" aria-label="${esc(dotTitle)}"></span>` : (count ? `<span class="count">${count}</span>` : '')}</a>`;
    sidebar.innerHTML = `
      <div class="nav-label">Hôm nay</div>
      ${item('#/', 'home', 'house', 'Kế hoạch hôm nay', todayBadge)}
      <div class="nav-label">${esc(toeicGrpLabel)}</div>
      ${item('#/tu-vung', 'tu-vung', 'layers', 'Từ vựng', due)}
      ${item('#/ngu-phap', 'ngu-phap', 'book-open', 'Ngữ pháp', gDue)}
      ${item('#/speaking', 'speaking', 'mic', 'Speaking', toe.sp + '/30')}
      ${item('#/writing', 'writing', 'pen-line', 'Writing', toe.wr + '/20')}
      ${item('#/thi-thu', 'thi-thu', 'gauge', 'Thi thử', mockCount ? String(mockCount) : '', hasMockActive ? 'Có bài thi thử TOEIC đang dở' : '')}
      <div class="nav-label">${esc(thesisGrpLabel)}</div>
      ${item('#/khoa-luan', 'khoa-luan', 'timer', 'Phiên tập trung', thesisBadge)}
      <div class="nav-label">Đi làm Android / React Native</div>
      ${item('#/phong-van', 'phong-van', 'message-square', 'Phỏng vấn', 0, hasIvActive ? 'Có buổi phỏng vấn đang dở' : '')}
      ${item('#/dsa', 'dsa', 'code-xml', 'DSA', dsaBadge)}
      ${item('#/kotlin', 'kotlin', 'graduation-cap', 'Kotlin &amp; Android', ktBadge)}
      ${item('#/du-an', 'du-an', 'target', 'Dự án', projBadge)}
      <div class="nav-label">Khác</div>
      ${item('#/lo-trinh', 'lo-trinh', 'flag', 'Lộ trình', rmBadge)}
      ${item('#/lich-su', 'lich-su', 'history', 'Lịch sử')}
      ${item('#/cai-dat', 'cai-dat', 'settings-2', 'Cài đặt')}
      <a class="nav-item" href="archive/dgnl/index.html" target="_blank" rel="noopener">${I('archive')}<span>Lưu trữ ĐGNL</span>${I('external-link')}</a>
      <div class="sidebar-note">Câu hỏi do AI soạn mới mỗi lần. Thấy sai thì bấm <b>Báo sai</b>. Dữ liệu lưu ở <code>data/user</code> trên máy bạn.</div>`;
  }

  // ---------------- Trạng thái AI ----------------
  const KIND_VI = { vocab_quiz: 'soạn câu từ vựng', new_word_cards: 'soạn thẻ từ mới', word_learn: 'soạn thẻ học từ mới', word_explain: 'soạn giải thích & cách nhớ từ', word_explain_batch: 'soạn cách nhớ cho lô từ', grammar_spot: 'soạn câu sửa lỗi ngữ pháp', grammar_explain: 'giải thích ngữ pháp', grammar_practice: 'soạn bài tập ngữ pháp', grammar_check: 'chấm câu ngữ pháp', grammar_discuss: 'trả lời bàn luận ngữ pháp', s_q11: 'soạn đề Speaking Q11', s_q57: 'soạn đề Speaking Q5–7', s_q12: 'soạn đoạn đọc Q1–2', s_q810: 'soạn đề Speaking Q8–10', w_email: 'soạn đề email', w_essay: 'soạn đề bài luận', word_fill: 'điền từ mới', grade_sentence: 'chấm câu', grade_writing: 'chấm Writing', grade_speaking: 'chấm Speaking', interview_ask: 'nghĩ câu hỏi', interview_reply: 'nghe câu trả lời', interview_ask_project: 'đọc code và nghĩ câu hỏi', interview_reply_project: 'nghe câu trả lời về dự án', interview_discuss: 'trả lời bàn luận', interview_summary: 'tổng kết phỏng vấn', dsa_review: 'review code DSA', kotlin_lesson: 'dạy đối thoại Kotlin', kotlin_quiz: 'soạn câu đoán code Kotlin', kotlin_review: 'review code Kotlin', kotlin_lab_review: 'nhận xét code Kotlin', android_crash_explain: 'giải thích crash Android', project_mentor: 'xem code dự án', update_study_plan: 'cập nhật kế hoạch ôn', content_fix: 'soạn bản sửa nội dung' };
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
  // Khối "Ôn tập" dùng chung cho DSA, Kotlin, Speaking/Writing: các mục đến hạn hoặc còn yếu, kèm hộp hiện tại
  const REVIEW_REASON = { 'den-han': ['warn', 'đến hạn ôn'], 'con-yeu': ['bad', 'còn yếu'], 'chua-xong': ['bad', 'làm dở'], 'cau-sai': ['bad', 'có câu sai'], 'lam-kem': ['bad', 'điểm thấp'] };
  function reviewSectionHtml(o) {
    const items = o.items || [];
    const max = o.max || 10;
    const boxes = o.boxes ? `<div class="iv-boxes">${[1, 2, 3, 4, 5].map(b => `<span class="iv-box b${b}" title="Hộp ${b}: ôn lại sau ${C.IV_BOX_DAYS[b]} ngày">Hộp ${b} <b>${o.boxes[b] || 0}</b></span>`).join('')}</div>` : '';
    const rows = items.slice(0, max).map(x => {
      const rs = REVIEW_REASON[x.reason] || ['soft', x.reason];
      return `<a class="list-row" href="${x.href}"><div class="title"><b>${esc(x.title)}</b>${x.sub ? `<span>${esc(x.sub)}</span>` : ''}</div><span class="badge ${rs[0]}">${rs[1]}</span>${x.srs ? `<span class="badge soft" title="Hộp càng cao càng nhớ chắc: hộp 1 ôn sau 1 ngày, hộp 5 sau 30 ngày">Hộp ${x.srs.box}/5</span>` : ''}<span class="chev">${I('chevron-right')}</span></a>`;
    }).join('');
    return `<div class="section-title">${I('rotate-ccw')}Ôn tập${items.length ? ' (' + items.length + ')' : ''}</div>
      <p class="small muted">${o.desc}</p>${boxes}
      <div class="card">${rows || `<div class="empty small">${esc(o.empty)}</div>`}${items.length > max ? `<div class="empty small">… và ${items.length - max} mục nữa</div>` : ''}</div>`;
  }
  const head = (title, desc, eyebrow) => `<div class="page-head">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>${desc ? `<p>${desc}</p>` : ''}</div>`;

  function route() {
    hideSelPop();
    cleanups.forEach(f => { try { f(); } catch (e) { /* bỏ qua */ } });
    cleanups = [];
    document.onkeydown = null; view.onclick = null; view.oninput = null; view.onchange = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
    const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    if (parts[0] === 'on-tap') { location.replace(resolveReviewNext()); return; }
    if (parts[1] === 'tiep-theo' && (parts[0] === 'ngu-phap' || parts[0] === 'speaking' || parts[0] === 'writing' || parts[0] === 'kotlin')) {
      location.replace(C.resolveNextRoute(parts[0], buildPlanCtx(today())));
      return;
    }
    animateNext = true;
    renderSidebar();
    closeMenu();
    window.scrollTo(0, 0);
    renderTop();
    syncRemoteIfIdle();
    switch (parts[0]) {
      case 'tu-vung': return parts[1] ? viewGame(parts[1]) : viewVocab();
      case 'speaking': return viewToeic('speaking');
      case 'writing': return viewToeic('writing');
      case 'thi-thu': return parts[1] ? viewMockResult(decodeURIComponent(parts[1])) : viewMockExam();
      case 'toeic': return parts[1] ? viewTask(parts[1]) : viewToeic('all');
      case 'khoa-luan': return viewThesis();
      case 'kotlin':
        if (parts[1] === 'dien-thoai') return viewAndroidPhone();
        if (parts[1] === 'bai' && parts[2]) return viewKotlinLesson(decodeURIComponent(parts[2]));
        if (parts[1] === 'on' && parts[2]) return viewKotlinReview(decodeURIComponent(parts[2]));
        if (parts[1] === 'project' && parts[2]) return viewKotlinProject(decodeURIComponent(parts[2]));
        return viewKotlinLab();
      case 'du-an': return viewProjects();
      case 'lich-su': return parts[1] ? viewAttempt(parts[1]) : viewHistory();
      case 'phong-van': return viewInterview();
      case 'ngu-phap':
        if (!parts[1]) return viewGrammar();
        if (parts[1] === 'sua-loi') return gameGrammarSpot();
        return viewGrammarTopic(decodeURIComponent(parts[1]));
      case 'dsa': return parts[1] ? viewDsaProblem(decodeURIComponent(parts[1])) : viewDsaList();
      case 'lo-trinh':
        if (!parts[1]) return viewRoadmap();
        if (parts[1] === 'kotlin' && parts[2]) return viewKotlinModule(decodeURIComponent(parts[2]));
        return viewRoadmapTrack(decodeURIComponent(parts[1]));
      case 'cai-dat': return viewSettings();
      default: return viewToday();
    }
  }
  function viewComingSoon(title, slug) {
    const gp = slug === 'ngu-phap' && S && S.studyPlan ? (S.studyPlan.grammarPriority || []) : [];
    const list = gp.length
      ? `<div class="section-title">${I('sparkles')}Chủ điểm ngữ pháp đã đánh dấu ưu tiên (${gp.length})</div><div class="card">${gp.map(g => {
        const topic = grammarTopicFor(g.id);
        return `<div class="list-row"><div class="title"><b>${esc(topic ? topic.title : g.id)}</b><span>${esc(g.why_vi || (topic ? topic.rule : ''))}</span></div><span class="badge warn">đến hạn</span></div>`;
      }).join('')}</div>`
      : '';
    view.innerHTML = page(`${head(title, slug === 'ngu-phap' ? 'Trang luyện Ngữ pháp sẽ mở ở đợt tiếp theo. Các chủ điểm ưu tiên từ lỗi Writing/Speaking đã được lưu sẵn.' : 'Trang luyện DSA nộp code sẽ mở ở đợt tiếp theo.', 'Sắp có')}${list}<div class="card card-pad"><p class="small muted" style="margin-top:0">Trong lúc chờ, bạn có thể đổi nhiệm vụ hôm nay (biểu tượng xoay) ở màn Hôm nay sang Phòng phỏng vấn hoặc Speaking/Writing.</p><div class="row"><a class="btn primary" href="#/">Về Hôm nay</a><a class="btn" href="#/phong-van">Mở Phòng phỏng vấn</a></div></div>`);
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

  // ---------------- Đợt J: Báo lỗi thời (sửa ngay trong web) & Bỏ câu AI soạn sẵn ----------------
  const CONTENT_KIND_LABELS = {
    card: 'Thẻ kiến thức',
    milestone: 'Mốc / Module lộ trình',
    grammar: 'Chủ điểm ngữ pháp',
    image: 'Mô tả ảnh TOEIC',
    dsa: 'Bài DSA',
  };
  const CONTENT_FIELD_LABELS = {
    concept: 'Khái niệm',
    summary: 'Tóm tắt',
    key_points: 'Ý chính',
    pitfalls: 'Lỗi hay gặp',
    applies_to: 'Phiên bản áp dụng',
    sources: 'Nguồn chính thức',
    verified: 'Ngày kiểm',
    title: 'Tiêu đề',
    desc: 'Mô tả',
    doneWhen: 'Tiêu chí "xong khi"',
    objectives: 'Mục tiêu học',
    cardIds: 'Thẻ kiến thức liên quan',
    exercise: 'Bài tập viết code',
    group: 'Nhóm ngữ pháp',
    rule: 'Cấu trúc / Quy tắc',
    example: 'Ví dụ',
    note: 'Lưu ý',
    edited: 'Ngày sửa',
    desc_en: 'Mô tả ảnh tiếng Anh (AI dùng để chấm)',
    word_pairs: 'Các cặp từ bắt buộc',
    statement: 'Đề bài',
    constraints: 'Ràng buộc',
    hints: 'Gợi ý 3 nấc',
  };
  let contentUpdateHooks = [];
  function onContentUpdated(fn) {
    contentUpdateHooks.push(fn);
    onCleanup(() => { contentUpdateHooks = contentUpdateHooks.filter(x => x !== fn); });
  }
  async function reloadContentData(kind) {
    const loadAll = !kind || kind === 'all';
    if (loadAll || kind === 'card') {
      try { const r = await fetch('data/cards/cards.json', { cache: 'no-store' }); if (r.ok) CARDS = await r.json(); } catch (e) { /* bỏ qua */ }
    }
    if (loadAll || kind === 'roadmap' || kind === 'milestone') {
      try { const r = await fetch('data/roadmap.json', { cache: 'no-store' }); if (r.ok) { const rm = await r.json(); if (rm && Array.isArray(rm.tracks)) ROADMAP = rm; } } catch (e) { /* bỏ qua */ }
    }
    if (loadAll || kind === 'grammar') {
      try {
        const r = await fetch('data/grammar/topics.json', { cache: 'no-store' });
        if (r.ok) {
          const g = await r.json();
          GRAMMAR = Array.isArray(g) ? { groups: [], topics: g } : (g || { groups: [], topics: [] });
          if (S) S.grammar = C.initGrammarState(GRAMMAR.topics || [], S.grammar || {}, S.studyPlan, today());
        }
      } catch (e) { /* bỏ qua */ }
    }
    if (loadAll || kind === 'dsa') {
      try { const r = await fetch('data/dsa/problems.json', { cache: 'no-store' }); if (r.ok) { const d = await r.json(); if (d && Array.isArray(d.problems)) DSA = d; } } catch (e) { /* bỏ qua */ }
    }
    if (loadAll || kind === 'image') {
      try { const r = await fetch('data/toeic-images/images.json', { cache: 'no-store' }); if (r.ok) { const im = await r.json(); if (im && Array.isArray(im.images)) IMAGES = im; } } catch (e) { /* bỏ qua */ }
    }
  }
  function lookupLocalContentItem(kind, id) {
    if (kind === 'card') return (CARDS.cards || []).find(c => c && c.id === id) || null;
    if (kind === 'milestone') {
      const tracks = (ROADMAP && ROADMAP.tracks) || [];
      for (let i = 0; i < tracks.length; i++) {
        const hit = ((tracks[i] && tracks[i].milestones) || []).find(m => m && m.id === id);
        if (hit) return hit;
      }
      return null;
    }
    if (kind === 'grammar') return (GRAMMAR.topics || []).find(t => t && t.id === id) || null;
    if (kind === 'image') return (IMAGES.images || []).find(im => im && im.id === id) || null;
    if (kind === 'dsa') return (DSA.problems || []).find(p => p && p.id === id) || null;
    return null;
  }
  function contentTitleFor(kind, item, fallbackId) {
    if (!item || typeof item !== 'object') return String(fallbackId || '');
    if (kind === 'card') return String(item.concept || item.id || fallbackId || '');
    if (kind === 'image') return String((item.source && item.source.title) || item.id || fallbackId || '');
    return String(item.title || item.id || fallbackId || '');
  }
  function diffFieldOrderFor(kind, currentItem, editableFields) {
    const base = Array.isArray(editableFields) && editableFields.length
      ? editableFields.slice()
      : (kind === 'card' ? ['concept', 'summary', 'key_points', 'pitfalls', 'applies_to', 'sources']
        : kind === 'milestone' ? ((currentItem && (currentItem.summary || currentItem.objectives || currentItem.exercise)) ? ['title', 'summary', 'doneWhen', 'cardIds', 'objectives', 'exercise'] : ['title', 'desc', 'doneWhen', 'cardIds'])
        : kind === 'grammar' ? ['title', 'group', 'rule', 'example', 'note']
        : kind === 'image' ? ['desc_en', 'word_pairs']
        : kind === 'dsa' ? ['title', 'statement', 'constraints', 'hints']
        : []);
    if (kind === 'card' && !base.includes('verified')) base.push('verified');
    if (kind === 'grammar' && !base.includes('edited')) base.push('edited');
    return base;
  }
  function renderContentFieldVal(key, val) {
    if (val === undefined || val === null || val === '') return '<span class="small muted">(trống)</span>';
    if (key === 'word_pairs' && Array.isArray(val)) {
      return `<div class="cf-chips">${val.map(p => Array.isArray(p) ? `<span class="badge soft">${esc(p[0])} · ${esc(p[1])}</span>` : esc(String(p))).join('')}</div>`;
    }
    if (key === 'sources' && Array.isArray(val)) {
      return `<ul class="cf-list">${val.map(s => `<li><a href="${esc(s)}" target="_blank" rel="noopener">${esc(String(s).replace(/^https?:\/\//, ''))}</a></li>`).join('')}</ul>`;
    }
    if (key === 'cardIds' && Array.isArray(val)) {
      return val.length ? `<div class="cf-chips">${val.map(id => `<code>${esc(id)}</code>`).join('')}</div>` : '<span class="small muted">(không có)</span>';
    }
    if (Array.isArray(val)) {
      return val.length ? `<ul class="cf-list">${val.map(x => `<li>${nl2br(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>` : '<span class="small muted">(trống)</span>';
    }
    if (key === 'exercise' && typeof val === 'object') {
      return `<div class="cf-ex-box">
        ${val.title ? `<div><b>${esc(val.title)}</b></div>` : ''}
        ${val.prompt_vi ? `<div style="margin-top:4px">${nl2br(val.prompt_vi)}</div>` : ''}
        ${Array.isArray(val.requirements) && val.requirements.length ? `<ul class="cf-list" style="margin-top:6px">${val.requirements.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
        ${val.starterCode ? `<pre class="kt-code-snip" style="margin-top:6px"><code>${esc(val.starterCode)}</code></pre>` : ''}
      </div>`;
    }
    if (typeof val === 'object') return `<pre class="kt-code-snip"><code>${esc(JSON.stringify(val, null, 2))}</code></pre>`;
    return `<div>${nl2br(String(val))}</div>`;
  }

  let outdatedModalState = null;
  let outdatedEscBound = false;
  function closeOutdatedModal() {
    if (outdatedModalState && outdatedModalState.timer) clearInterval(outdatedModalState.timer);
    if (outdatedModalState) outdatedModalState.closed = true;
    outdatedModalState = null;
    const el = document.getElementById('outdatedModal');
    if (el) el.remove();
  }
  function onOutdatedEsc(ev) {
    if (ev.key === 'Escape' && document.getElementById('outdatedModal') && (!outdatedModalState || outdatedModalState.step !== 'applying')) {
      closeOutdatedModal();
    }
  }
  function openOutdatedModal(kind, id, opts) {
    const o = opts || {};
    if (!CONTENT_KIND_LABELS[kind] || !id) return;
    closeOutdatedModal();

    const localItem = lookupLocalContentItem(kind, id);
    const st = {
      kind,
      id,
      step: 'input', // input | loading | preview | applying | error
      note: String(o.note || ''),
      proposeRes: null,
      errMsg: '',
      errOut: false,
      startedAt: 0,
      timer: null,
      closed: false,
      title: contentTitleFor(kind, localItem, id),
      localItem,
    };
    outdatedModalState = st;

    const wrap = document.createElement('div');
    wrap.id = 'outdatedModal';
    wrap.className = 'rm-modal-backdrop';
    document.body.appendChild(wrap);
    if (!outdatedEscBound) {
      outdatedEscBound = true;
      window.addEventListener('keydown', onOutdatedEsc);
    }

    function stopTimer() {
      if (st.timer) { clearInterval(st.timer); st.timer = null; }
    }

    const kindHint = kind === 'dsa'
      ? 'Với bài DSA, AI chỉ sửa tiêu đề, đề bài, ràng buộc và gợi ý — không bao giờ sửa test hay lời giải mẫu.'
      : kind === 'image'
        ? 'Với ảnh TOEIC, AI chỉ sửa mô tả tiếng Anh (desc_en) và các cặp từ (word_pairs) mà AI dựa vào để chấm.'
        : kind === 'card'
          ? 'Áp dụng xong sẽ tự đặt ngày kiểm (verified) thành hôm nay để bỏ nhãn "cần kiểm lại".'
          : kind === 'grammar'
            ? 'Áp dụng xong sẽ gắn ngày sửa (edited) để lần chạy build-grammar.js sau không ghi đè mất phần đã sửa.'
            : 'Giữ nguyên mã id và chỉ cập nhật những phần thực sự lỗi thời hoặc sai.';

    function renderImageRef() {
      if (kind !== 'image' || !st.localItem) return '';
      const im = st.localItem;
      return `<div class="cf-img-ref">
        ${im.file ? `<img src="data/toeic-images/${esc(im.file)}" alt="${esc(im.id)}">` : ''}
        <div class="cf-img-ref-meta">
          <div class="small muted"><b>Mô tả AI đang dùng để chấm (desc_en):</b></div>
          <div class="small" style="margin:3px 0 6px">${esc(im.desc_en || '')}</div>
          <div class="small muted"><b>Cặp từ hiện tại:</b> ${(im.word_pairs || []).map(p => '<code>' + esc(p[0]) + ' / ' + esc(p[1]) + '</code>').join(' · ')}</div>
        </div>
      </div>`;
    }

    function render() {
      if (st.closed) return;
      const curTitle = (st.proposeRes && st.proposeRes.title) || st.title || st.id;
      let bodyHtml = '';

      if (st.step === 'input') {
        bodyHtml = `
          ${renderImageRef()}
          <label class="cf-label">
            <span>Ghi chú cho AI <small>(tối đa 4.000 ký tự · có thể dán link hoặc đoạn tài liệu chính thức)</small></span>
            <textarea class="input" id="cfNote" rows="5" maxlength="4000" placeholder="Chỗ nào lỗi thời hoặc sai? Có thể dán link hoặc đoạn tài liệu mới">${esc(st.note)}</textarea>
          </label>
          <div class="row" style="margin-top:6px">
            <span class="small muted">${esc(kindHint)}</span>
            <span class="spacer"></span>
            <span class="small muted" id="cfCount">${st.note.length}/4000</span>
          </div>
          <div class="row" style="margin-top:16px">
            <button type="button" class="btn primary" data-cf="propose">${I('sparkles')}Nhờ AI sửa</button>
            <button type="button" class="btn ghost" data-cf="close">Hủy</button>
          </div>`;
      } else if (st.step === 'loading') {
        const sec = st.startedAt ? Math.max(0, Math.round((Date.now() - st.startedAt) / 1000)) : 0;
        bodyHtml = `
          <div class="center-col" style="padding:26px 8px">
            <div class="spinner"></div>
            <p>AI (model mạnh ${esc(SET.modelStrong || '')}) đang đọc mục hiện tại và soạn bản sửa… <b id="cfEl">${sec}</b> giây</p>
            <p class="small muted">AI sẽ đối chiếu ghi chú của bạn, kiểm nguồn chính thức và trả bản so sánh để bạn duyệt trước khi ghi file.</p>
            <button type="button" class="btn sm ghost" data-cf="close">Hủy</button>
          </div>`;
      } else if (st.step === 'applying') {
        bodyHtml = `
          <div class="center-col" style="padding:26px 8px">
            <div class="spinner"></div>
            <p>Đang kiểm định dạng, sao lưu bản cũ và cập nhật file…</p>
          </div>`;
      } else if (st.step === 'error') {
        bodyHtml = `
          <div class="explain bad" style="margin-top:0">
            <div class="verdict">${I('circle-alert')}${st.errOut ? 'Tài khoản Antigravity hết lượt' : 'Chưa thực hiện được'}</div>
            <p>${esc(st.errMsg)}</p>
          </div>
          <div class="row" style="margin-top:14px">
            <button type="button" class="btn primary" data-cf="retry">${I('rotate-ccw')}Thử lại</button>
            <button type="button" class="btn" data-cf="edit-note">Sửa lại ghi chú</button>
            <button type="button" class="btn ghost" data-cf="close">Hủy</button>
          </div>`;
      } else if (st.step === 'preview' && st.proposeRes && st.proposeRes.proposal) {
        const pr = st.proposeRes;
        const prop = pr.proposal;
        const srcHtml = (prop.sources && prop.sources.length)
          ? `<div class="cf-sources"><span class="small muted"><b>Nguồn chính thức:</b></span> ${prop.sources.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').slice(0, 72))}</a>`).join(' · ')}</div>`
          : '';

        if (prop.verdict === 'need_info' || prop.verdict === 'no_change') {
          const isNeed = prop.verdict === 'need_info';
          bodyHtml = `
            <div class="explain ${isNeed ? '' : 'ok'}" style="margin-top:0">
              <div class="verdict">${I(isNeed ? 'info' : 'circle-check-big')}${isNeed ? 'AI cần thêm thông tin để sửa chính xác' : 'AI kiểm tra thấy nội dung hiện tại vẫn đúng'}</div>
              <p>${nl2br(prop.reason_vi)}</p>
            </div>
            ${srcHtml}
            <label class="cf-label" style="margin-top:14px">
              <span>Bổ sung ghi chú hoặc dán thêm đoạn tài liệu mới rồi gửi lại</span>
              <textarea class="input" id="cfNote" rows="4" maxlength="4000" placeholder="Dán thêm link tài liệu chính thức, ghi chú phiên bản hoặc chi tiết chỗ sai…">${esc(st.note)}</textarea>
            </label>
            <div class="row" style="margin-top:14px">
              <button type="button" class="btn primary" data-cf="propose">${I('sparkles')}Gửi lại cho AI</button>
              <button type="button" class="btn ghost" data-cf="close">Hủy</button>
            </div>`;
        } else {
          const order = diffFieldOrderFor(kind, pr.current, pr.editableFields);
          const rows = C.contentDiffFields(pr.current, prop.item, order);
          const changedCount = rows.filter(r => r.changed).length;
          bodyHtml = `
            <div class="cf-summary">
              <div class="row" style="margin-bottom:6px">
                <span class="badge ok">${I('sparkles')}Đề xuất cập nhật (${changedCount} trường đổi)</span>
                <span class="small muted">${esc(prop.reason_vi || '')}</span>
              </div>
              ${(prop.changes_vi || []).length ? `<ul class="cf-changes">${prop.changes_vi.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
              ${srcHtml}
            </div>
            <div class="cf-diff-head">
              <div>Bản hiện tại</div>
              <div>Bản mới AI đề xuất</div>
            </div>
            <div class="cf-diff-list">
              ${rows.map(r => `
                <div class="cf-diff-row ${r.changed ? 'changed' : ''}">
                  <div class="cf-diff-lbl">
                    <b>${esc(CONTENT_FIELD_LABELS[r.key] || r.key)}</b>
                    <code class="small">${esc(r.key)}</code>
                    ${r.changed ? '<span class="badge warn">Thay đổi</span>' : '<span class="badge soft">Giữ nguyên</span>'}
                  </div>
                  <div class="cf-diff-cols">
                    <div class="cf-col old">${renderContentFieldVal(r.key, r.before)}</div>
                    <div class="cf-col new">${renderContentFieldVal(r.key, r.after)}</div>
                  </div>
                </div>`).join('')}
            </div>
            <div class="row" style="margin-top:16px">
              <button type="button" class="btn primary" data-cf="apply">${I('check')}Áp dụng</button>
              <button type="button" class="btn" data-cf="edit-note">Sửa lại ghi chú</button>
              <span class="spacer"></span>
              <button type="button" class="btn ghost" data-cf="close">Hủy</button>
            </div>`;
        }
      }

      wrap.innerHTML = `<div class="card card-pad rm-modal cf-modal" role="dialog" aria-modal="true" aria-label="Báo lỗi thời">
        <div class="row" style="margin-bottom:8px">
          <span class="badge warn">${I('pen-line')}Báo lỗi thời</span>
          <span class="badge soft">${esc(CONTENT_KIND_LABELS[kind])}</span>
          <code class="small">${esc(id)}</code>
          <span class="spacer"></span>
          ${st.step !== 'applying' ? `<button type="button" class="icon-btn" data-cf="close" aria-label="Đóng">${I('x')}</button>` : ''}
        </div>
        <h3 style="margin:0 0 12px">${esc(curTitle)}</h3>
        ${bodyHtml}
      </div>`;

      const ta = wrap.querySelector('#cfNote');
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    }

    async function doPropose() {
      const ta = wrap.querySelector('#cfNote');
      if (ta) st.note = ta.value;
      const cleanNote = st.note.trim();
      if (!cleanNote) {
        toast('Hãy ghi ngắn chỗ nào lỗi thời hoặc sai trước khi gửi AI nhé', 'bad');
        if (ta) ta.focus();
        return;
      }
      st.step = 'loading';
      st.errMsg = '';
      st.errOut = false;
      st.startedAt = Date.now();
      render();
      stopTimer();
      st.timer = setInterval(() => {
        const el = wrap.querySelector('#cfEl');
        if (el) el.textContent = String(Math.max(0, Math.round((Date.now() - st.startedAt) / 1000)));
      }, 1000);
      try {
        const r = await api('/content/propose', 'POST', { kind, id, note: cleanNote.slice(0, 4000) });
        stopTimer();
        if (st.closed) return;
        st.proposeRes = r;
        if (r && r.title) st.title = r.title;
        st.step = 'preview';
        render();
      } catch (e) {
        stopTimer();
        if (st.closed) return;
        st.errOut = e.code === 'het_luot';
        st.errMsg = st.errOut ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản trong Antigravity rồi bấm Thử lại.' : e.message;
        st.step = 'error';
        render();
      }
    }

    async function doApply() {
      if (!st.proposeRes || !st.proposeRes.proposal || !st.proposeRes.proposal.item) return;
      const pr = st.proposeRes;
      const prop = pr.proposal;
      st.step = 'applying';
      render();
      try {
        const res = await api('/content/apply', 'POST', {
          kind,
          id,
          item: prop.item,
          hash: pr.hash,
          note: st.note.trim().slice(0, 4000),
          changes_vi: prop.changes_vi || [],
          sources: prop.sources || [],
        });
        await reloadContentData(kind);
        const appliedTitle = contentTitleFor(kind, res.item, id);
        closeOutdatedModal();
        toast('Đã cập nhật ' + appliedTitle + '. Nhớ nhờ chatbot commit thay đổi.', 'ok');

        const peekEl = document.getElementById('cardPeekModal');
        if (kind === 'card' && peekEl && peekEl.dataset.cardId === id) {
          openCardPeek(id);
        }

        let handled = false;
        contentUpdateHooks.slice().forEach(fn => {
          try { if (fn(kind, id, res.item) === true) handled = true; } catch (err) { /* bỏ qua */ }
        });
        if (typeof o.onApplied === 'function') {
          try { if (o.onApplied(res) === true) handled = true; } catch (err) { /* bỏ qua */ }
        }
        renderSidebar();
        if (!handled) {
          animateNext = false;
          route();
        }
      } catch (e) {
        if (st.closed) return;
        st.errOut = false;
        st.errMsg = e.message;
        st.step = 'error';
        render();
      }
    }

    wrap.addEventListener('input', ev => {
      if (ev.target && ev.target.id === 'cfNote') {
        st.note = ev.target.value;
        const cEl = wrap.querySelector('#cfCount');
        if (cEl) cEl.textContent = st.note.length + '/4000';
      }
    });
    wrap.addEventListener('keydown', ev => {
      if (ev.target && ev.target.id === 'cfNote' && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
        ev.preventDefault();
        doPropose();
      }
    });
    wrap.addEventListener('click', ev => {
      if (ev.target === wrap && st.step !== 'applying') { closeOutdatedModal(); return; }
      const b = ev.target.closest('[data-cf]');
      if (!b) return;
      const act = b.dataset.cf;
      if (act === 'close' && st.step !== 'applying') return closeOutdatedModal();
      if (act === 'propose') return doPropose();
      if (act === 'edit-note') { st.step = 'input'; return render(); }
      if (act === 'apply') return doApply();
      if (act === 'retry') {
        const pre = st.errOut ? api('/ai/retry', 'POST').catch(() => {}) : Promise.resolve();
        pre.then(() => doPropose());
      }
    });

    render();
  }

  let outdatedDelegateBound = false;
  function initOutdatedDelegate() {
    if (outdatedDelegateBound) return;
    outdatedDelegateBound = true;
    document.addEventListener('click', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-outdated]') : null;
      if (!btn || btn.closest('#outdatedModal')) return;
      ev.preventDefault();
      ev.stopPropagation();
      const kind = btn.dataset.outdated;
      const oid = btn.dataset.oid;
      if (kind && oid) openOutdatedModal(kind, oid);
    });
  }

  function dropBufferItem(kind, item, opts) {
    const o = opts || {};
    const body = {
      kind,
      itemId: (item && item.id) || '',
      page: location.hash || '',
      note: o.note || '',
      item: item || null,
    };
    if (o.moduleId) body.moduleId = o.moduleId;
    if (o.album) body.album = o.album;
    return api('/buffer/drop', 'POST', body).catch(() => null);
  }

  // ---------------- Khóa luận: phiên tập trung, nghỉ giữa phiên & Đồng hồ nổi (PiP) ----------------
  const PIP_RING_R = 52;
  const PIP_RING_CIRC = 2 * Math.PI * PIP_RING_R;
  function thesisRunStepLabel(run) {
    if (!run || typeof run !== 'object') return '';
    return String(run.stepTitle || run.step || '').trim();
  }

  function thesisTodayCount() {
    if (!S) return { done: 0, target: 0 };
    const d = ensureDay();
    const steps = (d && Array.isArray(d.quests)) ? d.quests : [];
    const tStep = steps.find(q => q && (q.id === 'thesis' || q.kind === 'thesis'));
    if (tStep) return { done: Number(tStep.progress) || 0, target: Number(tStep.target) || 1 };
    const k = today();
    const done = (S.thesis || []).filter(x => x && C.dayKey(x.t) === k).length;
    return { done, target: 0 };
  }

  function focusMainTab() {
    try {
      if (isPipOpen() && pipWin.opener && typeof pipWin.opener.focus === 'function') pipWin.opener.focus();
      window.focus();
    } catch (e) { /* bỏ qua */ }
  }

  function syncFocusUI() {
    renderTop();
    renderSidebar();
    if (routeKey() === 'khoa-luan') {
      animateNext = false;
      viewThesis();
    } else if (isTodayRoute()) {
      refreshToday();
    }
    renderPip(true);
  }

  function updatePipTick() {
    if (!isPipOpen() || !S) return;
    const root = pipWin.document.getElementById('pipRoot');
    if (!root) return;
    const now = Date.now();
    if (pipConfirmStop && S.thesisRun) {
      const elMin = C.focusElapsedMin(S.thesisRun, now);
      if (elMin >= C.FOCUS_MIN_CREDIT) {
        pipConfirmStop = false;
        renderPip(true);
        return;
      }
      const elNode = root.querySelector('[data-pip-elapsed]');
      if (elNode) elNode.textContent = String(Math.floor(elMin));
      return;
    }
    if (S.thesisRun) {
      const left = C.focusLeft(S.thesisRun, now);
      const total = Math.max(1, (Number(S.thesisRun.min) || C.FOCUS_DEFAULT_MIN) * 60000);
      const ratio = Math.max(0, Math.min(1, left / total));
      const tEl = root.querySelector('[data-pip-time]');
      if (tEl) tEl.textContent = fmtTime(left);
      const ring = root.querySelector('[data-pip-ring]');
      if (ring) ring.setAttribute('stroke-dashoffset', (PIP_RING_CIRC * (1 - ratio)).toFixed(2));
      return;
    }
    if (S.breakRun) {
      const left = C.breakLeft(S.breakRun, now);
      const total = Math.max(1, (Number(S.breakRun.min) || C.BREAK_DEFAULT_MIN) * 60000);
      const ratio = Math.max(0, Math.min(1, left / total));
      const tEl = root.querySelector('[data-pip-time]');
      if (tEl) tEl.textContent = fmtTime(left);
      const ring = root.querySelector('[data-pip-ring]');
      if (ring) ring.setAttribute('stroke-dashoffset', (PIP_RING_CIRC * (1 - ratio)).toFixed(2));
    }
  }

  function renderPip(force) {
    if (!isPipOpen() || !S) return;
    const doc = pipWin.document;
    const root = doc.getElementById('pipRoot');
    if (!root) return;
    syncPipTheme();

    const cnt = thesisTodayCount();
    const countTxt = cnt.target > 0 ? (cnt.done + '/' + cnt.target + ' phiên') : (cnt.done + ' phiên');
    const countBadge = `<span class="pip-count" title="Số phiên khóa luận hôm nay">${esc(countTxt)}</span>`;
    const backBtn = `<button type="button" class="pip-icon-btn" data-pip-act="focus-main" title="Mở lại tab Trạm học" aria-label="Mở lại tab Trạm học">${I('external-link')}</button>`;
    const compactBackBtn = `<button type="button" class="pip-icon-btn pip-compact-focus" data-pip-act="focus-main" title="Mở lại tab Trạm học" aria-label="Mở lại tab Trạm học">${I('external-link')}</button>`;

    const now = Date.now();
    let modeKey = '';
    let html = '';

    if (pipConfirmStop && S.thesisRun) {
      const elMin = Math.floor(C.focusElapsedMin(S.thesisRun, now));
      modeKey = 'confirm:' + countTxt;
      if (force || modeKey !== pipRenderedKey) {
        html = `
          <div class="pip-head">
            <span class="pip-label">${I('circle-alert')}Xác nhận dừng sớm</span>
            <span class="pip-head-right">${countBadge}${backBtn}</span>
          </div>
          <div class="pip-confirm">
            <div class="pip-done-title is-warn">${I('circle-alert')}<span>Dừng sớm?</span></div>
            <div class="pip-done-sub">Phiên mới được <b data-pip-elapsed>${elMin}</b> phút, dưới ${C.FOCUS_MIN_CREDIT} phút nên không tính.</div>
            <div class="pip-actions">
              <button type="button" class="btn sm danger" data-pip-act="confirm-stop-yes">Vẫn dừng</button>
              <button type="button" class="btn sm primary" data-pip-act="confirm-stop-no">Tiếp tục</button>
            </div>
          </div>`;
      }
    } else if (S.thesisRun) {
      const paused = C.focusIsPaused(S.thesisRun);
      const min = Math.max(1, Number(S.thesisRun.min) || C.FOCUS_DEFAULT_MIN);
      const left = C.focusLeft(S.thesisRun, now);
      const ratio = Math.max(0, Math.min(1, left / (min * 60000)));
      const offset = PIP_RING_CIRC * (1 - ratio);
      const stepLbl = thesisRunStepLabel(S.thesisRun);
      modeKey = 'focus:' + (paused ? 'p' : 'r') + ':' + min + ':' + (S.thesisRun.step || '') + ':' + stepLbl + ':' + countTxt;
      if (force || modeKey !== pipRenderedKey) {
        html = `
          <div class="pip-head">
            <span class="pip-label">${I('timer')}Khóa luận · phiên ${min} phút</span>
            <span class="pip-head-right">${countBadge}${backBtn}</span>
          </div>
          ${stepLbl ? `<div class="pip-step" title="${esc(stepLbl)}">${esc(stepLbl)}</div>` : ''}
          <div class="pip-main">
            <div class="pip-ring-wrap">
              <svg class="pip-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
                <circle class="pip-ring-track" cx="60" cy="60" r="${PIP_RING_R}"></circle>
                <circle class="pip-ring-arc${paused ? ' is-paused' : ''}" cx="60" cy="60" r="${PIP_RING_R}" stroke-dasharray="${PIP_RING_CIRC.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" data-pip-ring></circle>
              </svg>
              <div class="pip-ring-center">
                <div class="pip-time${paused ? ' is-paused' : ''}" data-pip-time>${fmtTime(left)}</div>
                <div class="pip-sub${paused ? ' is-paused' : ''}">${paused ? 'Đang tạm dừng' : 'Tập trung'}</div>
              </div>
            </div>
            <div class="pip-actions">
              <button type="button" class="btn sm ${paused ? 'primary' : ''}" data-pip-act="toggle-pause">${I(paused ? 'play' : 'pause')}${paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
              <button type="button" class="btn sm pip-btn-extra" data-pip-act="add-5" title="Cộng thêm 5 phút">+5 phút</button>
              <button type="button" class="btn sm ghost danger pip-btn-extra" data-pip-act="stop-early" title="Dừng sớm phiên này">Dừng sớm</button>
              ${compactBackBtn}
            </div>
          </div>`;
      }
    } else if (S.breakRun) {
      const min = Math.max(1, Number(S.breakRun.min) || C.BREAK_DEFAULT_MIN);
      const left = C.breakLeft(S.breakRun, now);
      const ratio = Math.max(0, Math.min(1, left / (min * 60000)));
      const offset = PIP_RING_CIRC * (1 - ratio);
      const stepLbl = thesisRunStepLabel(S.breakRun);
      modeKey = 'break:' + min + ':' + stepLbl + ':' + countTxt;
      if (force || modeKey !== pipRenderedKey) {
        html = `
          <div class="pip-head">
            <span class="pip-label is-break">${I('coffee')}Nghỉ giữa phiên · ${min} phút</span>
            <span class="pip-head-right">${countBadge}${backBtn}</span>
          </div>
          ${stepLbl ? `<div class="pip-step" title="${esc(stepLbl)}">Tiếp theo: ${esc(stepLbl)}</div>` : ''}
          <div class="pip-main">
            <div class="pip-ring-wrap">
              <svg class="pip-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
                <circle class="pip-ring-track" cx="60" cy="60" r="${PIP_RING_R}"></circle>
                <circle class="pip-ring-arc is-break" cx="60" cy="60" r="${PIP_RING_R}" stroke-dasharray="${PIP_RING_CIRC.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" data-pip-ring></circle>
              </svg>
              <div class="pip-ring-center">
                <div class="pip-time is-break" data-pip-time>${fmtTime(left)}</div>
                <div class="pip-sub">Giờ nghỉ</div>
              </div>
            </div>
            <div class="pip-actions">
              <button type="button" class="btn sm primary" data-pip-act="start-next">${I('play')}Phiên tiếp</button>
              <button type="button" class="btn sm ghost pip-btn-extra" data-pip-act="stop-break">Bỏ nghỉ</button>
              ${compactBackBtn}
            </div>
          </div>`;
      }
    } else if (pipPhase && pipPhase.type === 'focus_done') {
      const doneStep = pipPhase.stepTitle || pipPhase.step || '';
      modeKey = 'focus_done:' + pipPhase.min + ':' + pipPhase.xp + ':' + doneStep + ':' + countTxt;
      if (force || modeKey !== pipRenderedKey) {
        html = `
          <div class="pip-head">
            <span class="pip-label">${I('trophy')}Khóa luận · hoàn thành</span>
            <span class="pip-head-right">${countBadge}${backBtn}</span>
          </div>
          <div class="pip-done">
            <div class="pip-done-title">${I('circle-check-big')}<span>Xong phiên! +${pipPhase.xp} XP</span></div>
            <div class="pip-done-sub">Đã ghi nhận ${pipPhase.min} phút tập trung${doneStep ? ' · ' + esc(doneStep) : ''}${cnt.target > 0 ? ' · hôm nay ' + cnt.done + '/' + cnt.target + ' phiên' : ''}.</div>
            <div class="pip-actions">
              <button type="button" class="btn sm primary" data-pip-act="start-break">${I('coffee')}Nghỉ 10 phút</button>
              <button type="button" class="btn sm" data-pip-act="dismiss-pip">Để sau</button>
            </div>
          </div>`;
      }
    } else if (pipPhase && pipPhase.type === 'break_done') {
      const nextStepLbl = pipPhase.stepTitle || pipPhase.step || '';
      modeKey = 'break_done:' + nextStepLbl + ':' + countTxt;
      if (force || modeKey !== pipRenderedKey) {
        html = `
          <div class="pip-head">
            <span class="pip-label is-break">${I('coffee')}Nghỉ giữa phiên</span>
            <span class="pip-head-right">${countBadge}${backBtn}</span>
          </div>
          <div class="pip-done">
            <div class="pip-done-title is-break">${I('timer')}<span>Hết giờ nghỉ</span></div>
            <div class="pip-done-sub">${nextStepLbl ? 'Quay lại: ' + esc(nextStepLbl) : 'Sẵn sàng quay lại phiên tập trung 50 phút tiếp theo nhé!'}</div>
            <div class="pip-actions">
              <button type="button" class="btn sm primary" data-pip-act="start-next">${I('play')}Bắt đầu phiên tiếp</button>
              <button type="button" class="btn sm" data-pip-act="dismiss-pip">Để sau</button>
            </div>
          </div>`;
      }
    } else {
      modeKey = 'idle:' + countTxt;
      if (force || modeKey !== pipRenderedKey) {
        html = `
          <div class="pip-head">
            <span class="pip-label">${I('timer')}Khóa luận · phiên 50 phút</span>
            <span class="pip-head-right">${countBadge}${backBtn}</span>
          </div>
          <div class="pip-done">
            <div class="pip-done-title is-idle">${I('timer')}<span>Chưa có phiên nào</span></div>
            <div class="pip-done-sub">Bấm để bắt đầu phiên tập trung 50 phút ngay từ cửa sổ nổi.</div>
            <div class="pip-actions">
              <button type="button" class="btn sm primary" data-pip-act="start-next">${I('play')}Bắt đầu phiên 50 phút</button>
              <button type="button" class="btn sm" data-pip-act="dismiss-pip">Đóng</button>
            </div>
          </div>`;
      }
    }

    if (html) {
      root.innerHTML = html;
      pipRenderedKey = modeKey;
    }
    updatePipTick();
  }

  function onPipClick(ev) {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-pip-act]') : null;
    if (!btn) return;
    const act = btn.dataset.pipAct;
    if (act === 'toggle-pause') togglePauseThesis();
    else if (act === 'add-5') addThesisMinutes(5);
    else if (act === 'stop-early') stopThesisEarly({ fromPip: true });
    else if (act === 'confirm-stop-yes') cancelThesisRun();
    else if (act === 'confirm-stop-no') { pipConfirmStop = false; renderPip(true); }
    else if (act === 'focus-main') focusMainTab();
    else if (act === 'start-break') {
      const stp = (pipPhase && pipPhase.step) ? { step: pipPhase.step, stepTitle: pipPhase.stepTitle || '' } : {};
      startBreak(C.BREAK_DEFAULT_MIN, stp);
    } else if (act === 'stop-break') stopBreak();
    else if (act === 'start-next') {
      const nextStep = (S && S.breakRun && S.breakRun.step)
        ? { step: S.breakRun.step, stepTitle: S.breakRun.stepTitle || '' }
        : (pipPhase && pipPhase.step ? { step: pipPhase.step, stepTitle: pipPhase.stepTitle || '' } : {});
      startThesis(C.FOCUS_DEFAULT_MIN, nextStep);
    } else if (act === 'dismiss-pip') { pipPhase = null; closeFocusPip(); }
  }

  async function openFocusPip(opts) {
    const o = opts || {};
    if (!window.isSecureContext) {
      toast('Đồng hồ nổi cần kết nối bảo mật (HTTPS hoặc localhost). Hãy mở Trạm học tại http://localhost:8777.', 'bad');
      return false;
    }
    if (!window.documentPictureInPicture || typeof window.documentPictureInPicture.requestWindow !== 'function') {
      toast('Trình duyệt này chưa hỗ trợ đồng hồ nổi (Document Picture-in-Picture). Hãy dùng Chrome hoặc Edge 116 trở lên.', 'bad');
      return false;
    }
    if (isPipOpen()) {
      try { pipWin.focus(); } catch (e) { /* bỏ qua */ }
      renderPip(true);
      return true;
    }
    if (pipOpening) return false;
    pipOpening = true;
    try {
      const win = await window.documentPictureInPicture.requestWindow({ width: 340, height: 240 });
      const doc = win.document;
      doc.documentElement.lang = 'vi';
      doc.documentElement.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') || 'light');
      doc.title = 'Trạm học — Đồng hồ nổi';
      const metaCharset = doc.createElement('meta');
      metaCharset.setAttribute('charset', 'UTF-8');
      doc.head.appendChild(metaCharset);
      const metaVp = doc.createElement('meta');
      metaVp.name = 'viewport';
      metaVp.content = 'width=device-width, initial-scale=1.0';
      doc.head.appendChild(metaVp);
      ['vendor/fonts/fonts.css', 'css/style.css', 'css/app.css'].forEach(href => {
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = new URL(href, location.href).href;
        doc.head.appendChild(link);
      });
      doc.body.className = 'pip-body';
      const root = doc.createElement('div');
      root.id = 'pipRoot';
      root.className = 'pip-root';
      doc.body.appendChild(root);
      root.addEventListener('click', onPipClick);

      pipWin = win;
      pipRenderedKey = '';
      win.addEventListener('pagehide', () => {
        if (pipWin === win) {
          pipWin = null;
          pipConfirmStop = false;
          pipRenderedKey = '';
          syncFocusUI();
        }
      });
      renderPip(true);
      syncFocusUI();
      return true;
    } catch (e) {
      if (!o.auto) toast('Không mở được đồng hồ nổi: ' + (e && e.message ? e.message : 'trình duyệt không cho phép'), 'bad');
      return false;
    } finally {
      pipOpening = false;
    }
  }

  function closeFocusPip() {
    const w = pipWin;
    pipWin = null;
    pipConfirmStop = false;
    pipRenderedKey = '';
    if (w && !w.closed) {
      try { w.close(); } catch (e) { /* bỏ qua */ }
    }
    syncFocusUI();
  }

  function toggleFocusPip() {
    if (isPipOpen()) {
      closeFocusPip();
      return;
    }
    openFocusPip();
  }

  function initPipDelegate() {
    if (pipDelegateBound) return;
    pipDelegateBound = true;
    document.addEventListener('click', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-pip-toggle]') : null;
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      toggleFocusPip();
    });
  }

  function startThesis(min, opts) {
    const o = opts || {};
    const runMin = Math.max(1, Number(min) || C.FOCUS_DEFAULT_MIN);
    const runObj = { start: Date.now(), min: runMin, pausedAt: null, pausedMs: 0 };
    if (o.step) {
      runObj.step = String(o.step).trim();
      if (o.stepTitle) runObj.stepTitle = String(o.stepTitle).trim();
    }
    S.thesisRun = runObj;
    S.breakRun = null;
    pipPhase = null;
    pipConfirmStop = false;
    if (!o.noPip && SET.autoPipFocus !== false && !isPipOpen()) {
      openFocusPip({ auto: true });
    }
    if (window.Notification && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) { /* bỏ qua */ } }
    save();
    syncFocusUI();
  }

  function startThesisForStep(step, stepTitle) {
    const stId = String(step || '').trim();
    const stTitle = String(stepTitle || stId).trim();
    if (S && S.thesisRun) {
      if (S.thesisRun.step === stId) {
        toast('Phiên hiện tại đã gắn với ' + stTitle);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const curLbl = thesisRunStepLabel(S.thesisRun);
      const msg = curLbl
        ? 'Phiên đang chạy đang gắn "' + curLbl + '". Đổi sang "' + stTitle + '" (giữ nguyên giờ đang chạy)?'
        : 'Đang có phiên tập trung đang chạy. Gắn phiên này vào "' + stTitle + '" (giữ nguyên giờ đang chạy)?';
      if (!confirm(msg)) return;
      S.thesisRun.step = stId;
      S.thesisRun.stepTitle = stTitle;
      save();
      syncFocusUI();
      toast('Đã gắn phiên hiện tại vào ' + stTitle, 'ok');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    startThesis(C.FOCUS_DEFAULT_MIN, { step: stId, stepTitle: stTitle });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function togglePauseThesis() {
    if (!S || !S.thesisRun) return;
    pipConfirmStop = false;
    const now = Date.now();
    S.thesisRun = C.focusIsPaused(S.thesisRun) ? C.focusResume(S.thesisRun, now) : C.focusPause(S.thesisRun, now);
    save();
    syncFocusUI();
  }

  function addThesisMinutes(n) {
    if (!S || !S.thesisRun) return;
    pipConfirmStop = false;
    const delta = Number(n) || 5;
    S.thesisRun = C.focusAddMinutes(S.thesisRun, delta);
    save();
    syncFocusUI();
    toast('Đã cộng thêm ' + delta + ' phút cho phiên hiện tại', 'ok');
  }

  function cancelThesisRun() {
    if (!S) return;
    S.thesisRun = null;
    pipConfirmStop = false;
    pipPhase = null;
    save();
    syncFocusUI();
  }

  function finishThesis(minutes, auto, opts) {
    const o = opts || {};
    const minDone = Math.max(1, Math.round(Number(minutes) || C.FOCUS_DEFAULT_MIN));
    const runStep = (S.thesisRun && S.thesisRun.step) ? String(S.thesisRun.step).trim() : (o.step ? String(o.step).trim() : '');
    const runStepTitle = (S.thesisRun && S.thesisRun.stepTitle) ? String(S.thesisRun.stepTitle).trim() : (o.stepTitle ? String(o.stepTitle).trim() : '');
    const rec = { t: Date.now(), min: minDone };
    if (runStep) {
      rec.step = runStep;
      if (runStepTitle) rec.stepTitle = runStepTitle;
    }
    S.thesis.push(rec);
    S.thesisRun = null;
    pipConfirmStop = false;
    pipPhase = (!o.manual && (auto || isPipOpen()))
      ? { type: 'focus_done', min: minDone, xp: C.XP.thesis, step: runStep, stepTitle: runStepTitle }
      : null;
    gain(C.XP.thesis, 'phiên khóa luận');
    progress('thesis', 1);
    if (auto) {
      beep();
      notify('Hết phiên khóa luận ' + minDone + ' phút', (runStepTitle ? runStepTitle + ' · ' : '') + 'Nghỉ 10 phút rồi làm tiếp nhé!');
      toast('Hết phiên ' + minDone + ' phút. Nghỉ 10 phút nhé!', 'quest');
    }
    syncFocusUI();
  }

  function stopThesisEarly(opts) {
    if (!S || !S.thesisRun) return;
    const o = opts || {};
    const el = C.focusElapsedMin(S.thesisRun, Date.now());
    if (el >= C.FOCUS_MIN_CREDIT) {
      return finishThesis(Math.min(Number(S.thesisRun.min) || C.FOCUS_DEFAULT_MIN, el), false);
    }
    if (o.fromPip && isPipOpen()) {
      pipConfirmStop = true;
      renderPip(true);
      return;
    }
    if (!confirm('Phiên mới được ' + Math.floor(el) + ' phút, dưới ' + C.FOCUS_MIN_CREDIT + ' phút nên không tính. Vẫn dừng?')) return;
    cancelThesisRun();
  }

  function startBreak(min, opts) {
    const o = opts || {};
    const bMin = Math.max(1, Number(min) || C.BREAK_DEFAULT_MIN);
    const brk = { start: Date.now(), min: bMin };
    if (o.step) {
      brk.step = String(o.step).trim();
      if (o.stepTitle) brk.stepTitle = String(o.stepTitle).trim();
    }
    S.thesisRun = null;
    S.breakRun = brk;
    pipPhase = null;
    pipConfirmStop = false;
    save();
    syncFocusUI();
  }

  function stopBreak() {
    if (!S || !S.breakRun) return;
    S.breakRun = null;
    pipPhase = null;
    save();
    syncFocusUI();
  }

  function finishBreak(auto) {
    const bMin = (S && S.breakRun && Number(S.breakRun.min)) || C.BREAK_DEFAULT_MIN;
    const bStep = (S && S.breakRun && S.breakRun.step) ? String(S.breakRun.step).trim() : '';
    const bStepTitle = (S && S.breakRun && S.breakRun.stepTitle) ? String(S.breakRun.stepTitle).trim() : '';
    S.breakRun = null;
    pipPhase = (auto || isPipOpen()) ? { type: 'break_done', min: bMin, step: bStep, stepTitle: bStepTitle } : null;
    save();
    if (auto) {
      beep();
      notify('Hết giờ nghỉ ' + bMin + ' phút', 'Sẵn sàng vào phiên tập trung tiếp theo chưa?');
      toast('Hết giờ nghỉ ' + bMin + ' phút! Bắt đầu phiên tiếp nhé.', 'quest');
    }
    syncFocusUI();
  }

  setInterval(() => {
    if (!S) return;
    if (S.thesisRun) {
      const now = Date.now();
      const paused = C.focusIsPaused(S.thesisRun);
      const left = C.focusLeft(S.thesisRun, now);
      if (!paused && left <= 0) return finishThesis(S.thesisRun.min || C.FOCUS_DEFAULT_MIN, true);
      document.querySelectorAll('[data-thesis-left]').forEach(el => { el.textContent = fmtTime(left); });
      const elMin = String(Math.floor(C.focusElapsedMin(S.thesisRun, now)));
      document.querySelectorAll('[data-thesis-elapsed]').forEach(el => { el.textContent = elMin; });
      updatePipTick();
      return;
    }
    if (S.breakRun) {
      const bLeft = C.breakLeft(S.breakRun, Date.now());
      if (bLeft <= 0) return finishBreak(true);
      document.querySelectorAll('[data-break-left]').forEach(el => { el.textContent = fmtTime(bLeft); });
      updatePipTick();
    }
  }, 1000);

  // ================= HÔM NAY, THẺ "HÔM NAY Ở ĐÂY", KHÓA LUẬN & DỰ ÁN =================
  const PLAN_GROUP_LABEL = { toeic: 'TOEIC', thesis: 'Khóa luận', job: 'Đi làm', review: 'Ôn tập' };
  // Nơi ôn của từng mục (bấm chip ở bước Ôn tập)
  const REVIEW_HOME = { interview: ['Phỏng vấn', '#/phong-van'], dsa: ['DSA', '#/dsa'], kotlin: ['Kotlin', '#/kotlin'], toeic: ['TOEIC', '#/toeic'] };
  // "#/on-tap/tiep-theo": mở thẳng mục ôn kế tiếp (Kotlin → TOEIC → Phỏng vấn → DSA), hết thì về Hôm nay.
  function resolveReviewNext() {
    const k = today();
    const rc = C.planReviewCounts(buildPlanCtx(k), k);
    if (rc.kotlin > 0 && KOTLIN_CURRICULUM) {
      const first = C.kotlinReviewList(ensureKotlinLab(), {}, k).find(x => !(x.srs && x.srs.day === k));
      if (first) return first.type === 'exercise' ? '#/kotlin/on/' + encodeURIComponent(first.id) : '#/kotlin/bai/' + encodeURIComponent(first.lessonId) + '?focus=quiz';
    }
    if (rc.toeic > 0) {
      const first = C.toeicReviewList(S.attempts, null, k).find(x => (x.type === 'redo' ? C.dayKey(x.att.t) !== k : !(x.srs && x.srs.day === k)));
      if (first) return '#/toeic/' + first.kind + (first.type === 'redo' ? '?on=' + encodeURIComponent(first.att.id) : '');
    }
    if (rc.interview > 0) return '#/phong-van';
    if (rc.dsa > 0) {
      const first = C.dsaReviewList(DSA.problems || [], S.dsa, k).find(x => C.dsaCountsAsReview(x.entry, k));
      return first ? dsaReviewHref(first) : '#/dsa';
    }
    return '#/';
  }
  // Bài DSA cần ôn: bài làm dở thì làm tiếp; bài đã giải thì ôn bằng bài KHÁC cùng chủ đề (hết bài khác thì viết lại từ đầu)
  function dsaReviewHref(x) {
    if (x.reason === 'chua-xong') return '#/dsa/' + encodeURIComponent(x.problem.id);
    const pick = C.dsaReviewPick(DSA.problems || [], S.dsa, x.problem.id);
    return pick ? '#/dsa/' + encodeURIComponent(pick.id) + '?on-cho=' + encodeURIComponent(x.problem.id) : '#/dsa/' + encodeURIComponent(x.problem.id) + '?on=1';
  }

  function rerollHintFor(q) {
    if (!q) return 'Đổi việc (1 lần/ngày)';
    if (q.id === 'job') return 'Đổi sang việc Đi làm hợp lệ khác (1 lần/ngày)';
    if (q.kind === 'speaking' || q.kind === 'writing') return 'Đổi dạng bài gợi ý (1 lần/ngày)';
    return 'Đổi sang bản nhẹ giảm một nửa (1 lần/ngày)';
  }

  function renderStudyPlanCollapsible() {
    const sp = (S && S.studyPlan) || C.blankStudyPlan();
    const gp = sp.grammarPriority || [];
    const cb = sp.conceptBoost || [];
    const dp = sp.dsaPriority || [];
    const hist = sp.history || [];
    if (!sp.note_vi && !gp.length && !cb.length && !dp.length && !hist.length) return '';
    const totalCount = gp.length + cb.length + dp.length;
    const gHtml = gp.length ? `<div class="study-plan-group"><div class="study-plan-sub">Ngữ pháp cần ôn (${gp.length})</div><div class="study-plan-list">${gp.slice(0, 5).map(g => {
      const topic = grammarTopicFor(g.id);
      return `<div class="study-plan-item"><div><b>${esc(topic ? topic.title : g.id)}</b>${g.why_vi ? `<span>${esc(g.why_vi)}</span>` : ''}</div><span class="badge warn">đến hạn</span><a class="btn sm ghost" href="#/ngu-phap/${encodeURIComponent(g.id)}">Ôn ngay${I('arrow-right')}</a></div>`;
    }).join('')}</div></div>` : '';
    const cHtml = cb.length ? `<div class="study-plan-group"><div class="study-plan-sub">Kiến thức phỏng vấn ưu tiên (${cb.length})</div><div class="study-plan-list">${cb.slice(0, 5).map(c => {
      const card = cardFor(c.cardId);
      return `<div class="study-plan-item"><div><b>${esc(card.concept)}</b>${c.why_vi ? `<span>${esc(c.why_vi)}</span>` : ''}</div><a class="btn sm ghost" href="#/phong-van">Luyện${I('arrow-right')}</a></div>`;
    }).join('')}</div></div>` : '';
    const dHtml = dp.length ? `<div class="study-plan-group"><div class="study-plan-sub">Bài DSA cần củng cố (${dp.length})</div><div class="study-plan-list">${dp.slice(0, 5).map(d => {
      const p = dsaProblemFor(d.id);
      return `<div class="study-plan-item"><div><b>${esc(p ? p.title : (d.title || d.id))}</b>${d.why_vi ? `<span>${esc(d.why_vi)}</span>` : ''}</div><a class="btn sm ghost" href="#/dsa/${encodeURIComponent(d.id)}">Làm lại${I('arrow-right')}</a></div>`;
    }).join('')}</div></div>` : '';
    const hHtml = hist.length ? `<details class="study-plan-hist"><summary>Lịch sử điều chỉnh (${hist.length})</summary>${hist.slice(0, 10).map(h => {
      const tags = [];
      if (h.grammar && h.grammar.length) tags.push(h.grammar.length + ' ngữ pháp');
      if (h.words && h.words.length) tags.push(h.words.length + ' từ mới');
      if (h.concepts && h.concepts.length) tags.push(h.concepts.length + ' thẻ phỏng vấn');
      if (h.dsa && h.dsa.length) tags.push(h.dsa.length + ' bài DSA');
      return `<div class="study-plan-hist-row"><div><b>${esc(h.source || 'Điều chỉnh')}</b> <span class="small muted">· ${h.t ? fmtDate(h.t) : viDate(h.day)}</span>${tags.length ? ' <span class="badge soft">' + esc(tags.join(' · ')) + '</span>' : ''}</div>${h.note_vi ? `<div>${esc(h.note_vi)}</div>` : ''}</div>`;
    }).join('')}</details>` : '';
    return `<details class="card card-pad today-details study-plan-card">
      <summary class="today-details-sum">
        <span class="row" style="gap:8px;flex:1;min-width:0">
          ${I('sparkles')}<b>Ôn theo lỗi gần đây</b>
          ${totalCount ? `<span class="badge warn">${totalCount} mục ưu tiên</span>` : ''}
          ${sp.updatedAt ? `<span class="small muted hide-sm">${sp.source ? esc(sp.source) + ' · ' : ''}${fmtDate(sp.updatedAt)}</span>` : ''}
        </span>
        <span class="small muted">Mở / thu gọn</span>
      </summary>
      <div class="today-details-body">
        ${sp.note_vi ? `<p class="study-plan-note">${esc(sp.note_vi)}</p>` : ''}
        ${gHtml}${cHtml}${dHtml}${hHtml}
      </div>
    </details>`;
  }

  // Thẻ "Hôm nay ở đây" dùng chung ở đầu các trang (đợt H, mục 5).
  function renderTodayHereCard(section, opts) {
    if (!S) return '';
    const o = opts || {};
    const k = today();
    const d = ensureDay();
    const steps = (d && Array.isArray(d.quests)) ? d.quests : [];

    if (section === 'vocab') {
      const rev = steps.find(q => q.id === 'review' || q.kind === 'vocab');
      const nw = steps.find(q => q.id === 'new' || q.kind === 'vocab_new');
      if (!rev && !nw) return '';
      const allDone = (!rev || rev.done) && (!nw || nw.done);
      let title = '', sub = '';
      if (allDone) {
        title = 'Đã xong phần hôm nay';
        sub = 'Hoàn thành kế hoạch từ vựng hôm nay' + (rev ? ' · ôn ' + rev.progress + '/' + rev.target : '') + (nw ? ' · học mới ' + nw.progress + '/' + nw.target : '') + '.';
      } else if (rev && nw) {
        title = 'Hôm nay: ôn ' + rev.target + ' từ đến hạn, rồi học ' + nw.target + ' từ mới';
        sub = 'Ôn tập: ' + (rev.progress || 0) + '/' + rev.target + ' từ · Từ mới: ' + (nw.progress || 0) + '/' + nw.target + ' từ.';
      } else if (rev) {
        title = 'Hôm nay: ôn ' + rev.target + ' từ đến hạn';
        sub = (rev.progress || 0) + '/' + rev.target + ' từ · ' + (rev.detail || '');
      } else {
        title = 'Hôm nay: học ' + nw.target + ' từ mới';
        sub = (nw.progress || 0) + '/' + nw.target + ' từ · ' + (nw.detail || '');
      }
      const primaryIsNew = !allDone && (!rev || rev.done) && nw && !nw.done;
      const acts = allDone
        ? `<a class="btn sm primary" href="#/tu-vung/lat-the">${I('play')}Học thêm</a><a class="btn sm" href="#/tu-vung/hoc-moi">${I('sparkles')}Học từ mới</a>`
        : (primaryIsNew
          ? `<a class="btn sm primary" href="#/tu-vung/hoc-moi">${I('sparkles')}Học từ mới</a><a class="btn sm" href="#/tu-vung/lat-the">${I('layers')}Ôn ngay</a>`
          : `<a class="btn sm primary" href="#/tu-vung/lat-the">${I('play')}Ôn ngay</a>${nw ? `<a class="btn sm" href="#/tu-vung/hoc-moi">${I('sparkles')}Học từ mới</a>` : ''}`);
      return `<div class="card card-pad today-here ${allDone ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${allDone ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây</span></div>
          <b>${esc(title)}</b>
          ${sub ? `<div class="small muted">${esc(sub)}</div>` : ''}
        </div>
        <div class="row today-here-acts">${acts}</div>
      </div>`;
    }

    if (section === 'grammar') {
      const gStep = steps.find(q => q.id === 'grammar' || q.kind === 'grammar');
      if (!gStep) return '';
      const topics = GRAMMAR.topics || [];
      const dueItems = C.nextGrammarDueList(topics, S.grammar || {}, S.studyPlan, k);
      const remain = Math.max(1, (Number(gStep.target) || 1) - (Number(gStep.progress) || 0));
      const nextList = dueItems.slice(0, remain).map(x => x.topic);
      const firstHref = nextList[0] ? '#/ngu-phap/' + encodeURIComponent(nextList[0].id) : '#/ngu-phap/sua-loi';
      const done = !!gStep.done;
      const chipsHtml = !done && nextList.length
        ? `<div class="today-here-chips">${nextList.map((t, idx) => `<a class="today-topic-chip" href="#/ngu-phap/${encodeURIComponent(t.id)}"><b>${idx + 1}.</b> ${esc(t.title)}</a>`).join('')}</div>`
        : (!done ? '<div class="small muted">Đã luyện hết chủ điểm đến hạn hôm nay. Chọn thêm chủ điểm bên dưới hoặc chơi Sửa lỗi 60 giây nhé!</div>' : '');
      const btnLabel = done ? 'Học thêm' : (nextList.length ? ((gStep.progress || 0) > 0 ? 'Luyện tiếp' : 'Bắt đầu') : 'Sửa lỗi 60 giây');
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây</span><span class="badge ${done ? 'ok' : 'soft'}">${gStep.progress || 0}/${gStep.target} chủ điểm</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : 'Hôm nay: ' + gStep.target + ' chủ điểm'}</b>
          ${done ? `<div class="small muted">Bạn đã hoàn thành ${gStep.progress}/${gStep.target} chủ điểm ngữ pháp hôm nay.</div>` : chipsHtml}
        </div>
        <div class="row today-here-acts">
          <a class="btn sm primary" href="${firstHref}">${I('play')}${btnLabel}</a>
        </div>
      </div>`;
    }

    if (section === 'speaking' || section === 'writing') {
      const step = steps.find(q => q.kind === section);
      if (!step) return '';
      const sugKind = (step.rerolled && step.suggestedKind)
        ? step.suggestedKind
        : (section === 'speaking' ? C.nextSpeakingKind(S.attempts) : C.nextWritingKind(S.attempts));
      const sugInfo = TASK_INFO[sugKind] || { title: sugKind };
      const liveDetail = C.planStepDetail(step, k, buildPlanCtx(k));
      const done = !!step.done;
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây</span><span class="badge ${done ? 'ok' : 'soft'}">${step.progress || 0}/${step.target} bài</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : 'Hôm nay nên làm: ' + esc(sugInfo.title)}</b>
          <div class="small muted">${esc(done ? 'Đã hoàn thành chỉ tiêu ' + (section === 'speaking' ? 'Speaking' : 'Writing') + ' hôm nay.' : liveDetail)}</div>
        </div>
        <div class="row today-here-acts">
          <a class="btn sm primary" href="#/toeic/${encodeURIComponent(sugKind)}">${I('play')}${done ? 'Học thêm' : 'Làm ngay'}</a>
        </div>
      </div>`;
    }

    if (section === 'thesis') {
      const tStep = steps.find(q => q.id === 'thesis' || q.kind === 'thesis');
      if (!tStep) return '';
      const done = !!tStep.done;
      const run = S.thesisRun;
      const brk = !run && S.breakRun;
      const pipOpen = isPipOpen();
      const paused = run && C.focusIsPaused(run);
      const btn = run
        ? `<button class="btn sm ${paused ? 'primary' : ''}" data-act="thesis-toggle-pause">${I(paused ? 'play' : 'pause')}${paused ? 'Tiếp tục' : 'Tạm dừng'}</button>` +
          `<button type="button" class="btn sm${pipOpen ? ' primary' : ''}" data-pip-toggle>${I('picture-in-picture-2')}${pipOpen ? 'Đóng nổi' : 'Đồng hồ nổi'}</button>` +
          `<button class="btn sm danger" data-act="thesis-stop">${I('square')}Dừng sớm</button>`
        : brk
          ? `<button type="button" class="btn sm${pipOpen ? ' primary' : ''}" data-pip-toggle>${I('picture-in-picture-2')}${pipOpen ? 'Đóng nổi' : 'Đồng hồ nổi'}</button>` +
            `<button class="btn sm primary" data-act="thesis-start">${I('play')}Bắt đầu phiên 50 phút</button>`
          : `<button class="btn sm primary" data-act="thesis-start">${I('play')}${done ? 'Học thêm' : 'Bắt đầu phiên 50 phút'}</button>`;
      const liveDetail = C.planStepDetail(tStep, k, buildPlanCtx(k));
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây</span><span class="badge ${done ? 'ok' : 'soft'}">${tStep.progress || 0}/${tStep.target} phiên</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : 'Hôm nay: ' + (tStep.progress || 0) + '/' + tStep.target + ' phiên tập trung 50 phút'}</b>
          <div class="small muted">${esc(liveDetail)}</div>
        </div>
        <div class="row today-here-acts">${btn}</div>
      </div>`;
    }

    if (section === 'kotlin') {
      const ktStep = steps.find(q => q.id === 'kotlin' || q.kind === 'kotlin');
      if (!ktStep) return '';
      const done = !!ktStep.done;
      const nextLesson = C.kotlinNextLesson(KOTLIN_CURRICULUM, S.kotlinLab);
      const liveDetail = C.planStepDetail(ktStep, k, buildPlanCtx(k));
      const href = nextLesson ? '#/kotlin/bai/' + encodeURIComponent(nextLesson.id) : '#/kotlin';
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây · Đi làm</span><span class="badge ${done ? 'ok' : 'soft'}">${ktStep.progress || 0}/${ktStep.target} bài</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : esc(ktStep.label)}</b>
          <div class="small muted">${esc(done ? 'Bạn đã hoàn thành bài Kotlin hôm nay.' : liveDetail)}</div>
        </div>
        <div class="row today-here-acts"><a class="btn sm primary" href="${href}">${I('play')}${done ? 'Học tiếp' : 'Vào học ngay'}</a></div>
      </div>`;
    }

    // Phỏng vấn, DSA: bước riêng mỗi ngày; Dự án: chỉ hiện khi bước 'job' hôm nay đúng project đó.
    const job = section === 'interview' ? steps.find(q => q.kind === 'interview')
      : section === 'dsa' ? steps.find(q => q.kind === 'dsa')
        : steps.find(q => q.id === 'job');
    if (!job) return '';
    if (section === 'interview' && job.kind === 'interview') {
      const done = !!job.done;
      const hasAct = C.hasActiveInterview(S.ivActive);
      const btn = hasAct
        ? `<button class="btn sm primary" data-act="iv-resume">${I('play')}Tiếp tục buổi dở</button>`
        : `<button class="btn sm primary" data-act="start">${I('play')}${done ? 'Học thêm' : 'Bắt đầu phỏng vấn'}</button>`;
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây · Đi làm</span><span class="badge ${done ? 'ok' : 'soft'}">${job.progress || 0}/${job.target}</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : esc(job.label)}</b>
          <div class="small muted">${esc(job.detail || '')}</div>
        </div>
        <div class="row today-here-acts">${btn}</div>
      </div>`;
    }
    if (section === 'dsa' && job.kind === 'dsa') {
      const done = !!job.done;
      const probs = DSA.problems || [];
      const pri = ((S.studyPlan && S.studyPlan.dsaPriority) || []).map(x => dsaProblemFor(x.id)).find(Boolean);
      const nextProb = pri || probs.find(p => C.dsaProblemStatus(S.dsa && S.dsa[p.id]) !== 'solved') || probs[0];
      const href = nextProb ? '#/dsa/' + encodeURIComponent(nextProb.id) : '#/dsa';
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây · Đi làm</span><span class="badge ${done ? 'ok' : 'soft'}">${job.progress || 0}/${job.target}</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : esc(job.label)}</b>
          <div class="small muted">${nextProb ? 'Gợi ý: ' + esc(nextProb.title) : esc(job.detail || '')}</div>
        </div>
        <div class="row today-here-acts"><a class="btn sm primary" href="${href}">${I('play')}${done ? 'Học thêm' : 'Mở bài gợi ý'}</a></div>
      </div>`;
    }
    if (section === 'projects' && (job.kind === 'project_rn' || job.kind === 'project_kt')) {
      const activePid = job.projectId || (job.kind === 'project_rn' ? 'rn-project-2' : 'kotlin-project-1');
      if (o.trackId && o.trackId !== activePid) return '';
      const done = !!job.done;
      return `<div class="card card-pad today-here ${done ? 'done' : ''}">
        <div class="today-here-body">
          <div class="today-here-eyebrow">${done ? I('circle-check-big') : I('target')}<span>Hôm nay ở đây · Đi làm</span><span class="badge ${done ? 'ok' : 'soft'}">${job.progress || 0}/${job.target}</span></div>
          <b>${done ? 'Đã xong phần hôm nay' : esc(job.label)}</b>
          <div class="small muted">${esc(job.detail || '')}</div>
        </div>
        <div class="row today-here-acts"><a class="btn sm primary" href="#/lo-trinh/${encodeURIComponent(activePid)}">${I('play')}${done ? 'Học thêm' : 'Mở dự án'}</a></div>
      </div>`;
    }
    return '';
  }

  function viewToday() {
    const k = today();
    currentDay = k;
    const d = ensureDay();
    const steps = Array.isArray(d.quests) ? d.quests : [];
    const planCtx = buildPlanCtx(k);
    const sum = C.planSummary(steps);
    const lv = C.levelInfo(S.xp);
    const st = C.streakNow(S.streak, k);
    const vs = C.vocabStats(V, k);
    const toe = C.toeicReadiness(V, S.attempts);
    const dT = C.diffDays(k, SET.toeicDate);
    const hr = new Date().getHours();
    const hello = hr < 11 ? 'Chào buổi sáng' : hr < 14 ? 'Chào buổi trưa' : hr < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    const dateEyebrow = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
    const summaryLine = `Hôm nay ${sum.totalSteps} bước · khoảng ${sum.studyMinutes} phút${sum.thesisSessions > 0 ? ' + ' + sum.thesisSessions + ' phiên khóa luận' : ''}`;

    const nextIdx = sum.nextStep ? steps.findIndex(q => q.id === sum.nextStep.id) + 1 : 0;
    let heroCtaHtml = '';
    if (!sum.allDone && sum.nextStep) {
      heroCtaHtml = `<div class="today-hero-cta">
        <a class="btn primary" href="${esc(sum.nextStep.href)}">${I('play')}Làm bước tiếp theo${I('arrow-right')}</a>
        <span class="small muted">Bước ${nextIdx}/${sum.totalSteps}: <b>${esc(sum.nextStep.label)}</b></span>
      </div>`;
    } else {
      const todayJob = steps.find(q => q.id === 'job');
      const altJobs = [
        { kind: 'interview', label: 'Phỏng vấn ngắn', href: '#/phong-van' },
        { kind: 'dsa', label: 'Giải thêm 1 bài DSA', href: '#/dsa' },
        { kind: 'kotlin', label: 'Học thêm 1 bài Kotlin', href: '#/kotlin/tiep-theo' },
      ].filter(x => !todayJob || x.kind !== todayJob.kind).slice(0, 2);
      heroCtaHtml = `<div class="today-done-banner">
        <div class="row" style="gap:8px;margin-bottom:6px">${I('trophy')}<b>Trọn vẹn cả ${sum.totalSteps} bước hôm nay rồi! Tuyệt vời!</b></div>
        <div class="row" style="gap:8px">
          <span class="small muted">Muốn học thêm:</span>
          <a class="btn sm" href="#/tu-vung/lat-the">Ôn nhẹ thêm từ vựng</a>
          ${altJobs.map(a => `<a class="btn sm" href="${a.href}">${esc(a.label)}</a>`).join('')}
        </div>
      </div>`;
    }

    const pipOpen = isPipOpen();
    const tmrDay = S.days[tomorrowKey()] || null;
    const tmrStep = kind => (tmrDay && Array.isArray(tmrDay.quests) ? tmrDay.quests.find(x => x && x.kind === kind) : null);
    const questsHtml = steps.length
      ? steps.map((q, idx) => {
        const pct = Math.min(100, Math.round((100 * (Number(q.progress) || 0)) / Math.max(1, q.target)));
        const isNext = !q.done && sum.nextStep && sum.nextStep.id === q.id;
        const grpLabel = PLAN_GROUP_LABEL[q.group] || 'Học';
        const liveDetail = C.planStepDetail(q, k, planCtx);
        let thesisLiveHtml = '';
        if (q.id === 'thesis' || q.kind === 'thesis') {
          if (S.thesisRun) {
            const paused = C.focusIsPaused(S.thesisRun);
            thesisLiveHtml = `<span class="badge soft thesis-step-badge${paused ? ' is-paused' : ''}">${I(paused ? 'pause' : 'timer')}<b data-thesis-left>${fmtTime(thesisLeft())}</b>${paused ? ' · Tạm dừng' : ''}</span>` +
              `<button type="button" class="btn sm${pipOpen ? ' primary' : ''}" data-pip-toggle title="${pipOpen ? 'Đóng đồng hồ nổi' : 'Mở đồng hồ nổi (PiP)'}">${I('picture-in-picture-2')}${pipOpen ? 'Đang nổi' : 'Đồng hồ nổi'}</button>`;
          } else if (S.breakRun) {
            thesisLiveHtml = `<span class="badge soft thesis-step-badge is-break">${I('coffee')}Nghỉ <b data-break-left>${fmtTime(breakLeft())}</b></span>` +
              `<button type="button" class="btn sm${pipOpen ? ' primary' : ''}" data-pip-toggle title="${pipOpen ? 'Đóng đồng hồ nổi' : 'Mở đồng hồ nổi (PiP)'}">${I('picture-in-picture-2')}${pipOpen ? 'Đang nổi' : 'Đồng hồ nổi'}</button>`;
          }
        }
        let chipsHtml = '';
        if (q.kind === 'on_tap') {
          const rc = C.planReviewCounts(planCtx, k);
          chipsHtml = Object.keys(REVIEW_HOME).filter(key => rc[key] > 0)
            .map(key => `<a class="badge soft" href="${REVIEW_HOME[key][1]}">${esc(REVIEW_HOME[key][0])} ${rc[key]}</a>`).join('');
          if (chipsHtml) chipsHtml = `<div class="plan-chips">${chipsHtml}</div>`;
        }
        // Đã xong hôm nay: được chọn làm luôn phần ngày mai (trừ ôn từ đến hạn và Ôn tập)
        let aheadHtml = '';
        if (C.canWorkAhead(q)) {
          const nq = tmrStep(q.kind);
          if (!q.ahead) {
            aheadHtml = `<div class="plan-ahead"><button type="button" class="btn sm" data-ahead="${esc(q.id)}" title="Phần làm thêm sẽ ghi vào kế hoạch ngày mai, tới mai bước này đã xong sẵn">${I('calendar-days')}Làm luôn phần ngày mai</button></div>`;
          } else if (nq && nq.done) {
            aheadHtml = `<div class="plan-ahead">${I('circle-check-big')}<span>Ngày mai: <b>đã làm trước xong</b> (${nq.progress}/${nq.target}${nq.unit ? ' ' + esc(nq.unit) : ''})</span></div>`;
          } else {
            aheadHtml = `<div class="plan-ahead">${I('calendar-days')}<span>Đang làm trước cho ngày mai: <b>${nq ? nq.progress : 0}/${nq ? nq.target : q.target}${q.unit ? ' ' + esc(q.unit) : ''}</b></span><a class="btn sm primary" href="${esc(q.href)}">Làm tiếp${I('arrow-right')}</a></div>`;
          }
        }
        return `<div class="quest plan-step ${q.done ? 'done' : ''} ${isNext ? 'is-next' : ''} ${q.done && q.ahead ? 'is-ahead' : ''}">
          <span class="qcheck" title="${q.done ? 'Đã hoàn thành' : 'Bước ' + (idx + 1)}">${q.done ? I('check') : (idx + 1)}</span>
          <div class="qbody">
            <div class="qtitle-row">
              <b>${esc(q.label)}</b>
              <span class="badge soft grp-${esc(q.group || 'toeic')}">${esc(grpLabel)}</span>
            </div>
            ${liveDetail ? `<div class="qdetail">${esc(liveDetail)}${q.doneAhead ? ' · đã làm trước từ hôm qua' : ''}</div>` : (q.doneAhead ? '<div class="qdetail">Đã làm trước từ hôm qua</div>' : '')}
            ${chipsHtml}
            <div class="progress thin"><i style="width:${pct}%"></i></div>
            ${aheadHtml}
          </div>
          <div class="qmeta">
            ${thesisLiveHtml}
            <span class="qnum">${q.progress || 0}/${q.target}${q.unit ? ' ' + esc(q.unit) : ''}</span>
            <span class="badge soft qmin">${I('clock')}~${Number(q.minutes) || 0}p</span>
            <span class="badge soft hide-sm">+${q.xp} XP</span>
            ${q.done ? '' : `<a class="btn sm ${isNext ? 'primary' : ''}" href="${esc(q.href)}">Đi${I('arrow-right')}</a>`}
            ${!q.done && !d.rerolled ? `<button class="btn sm ghost" data-reroll="${esc(q.id)}" title="${esc(rerollHintFor(q))}">${I('shuffle')}</button>` : ''}
          </div>
        </div>`;
      }).join('')
      : '<div class="empty">Chưa có bước nào trong kế hoạch hôm nay. Kiểm tra mục Track trong <a href="#/cai-dat" style="text-decoration:underline">Cài đặt</a>.</div>';

    const rmOv = (ROADMAP && ROADMAP.tracks && ROADMAP.tracks.length) ? C.roadmapOverview(ROADMAP, S.roadmap && S.roadmap.done, k) : null;
    const rmHot = rmOv ? rmOv.tracks.filter(x => x.status.highlight).slice(0, 2) : [];
    const rmMiniHtml = rmOv ? `<div class="card boss boss-mini">
      <div class="boss-head"><b>Lộ trình</b><span class="badge soft">${rmOv.doneMilestones}/${rmOv.totalMilestones} mốc</span></div>
      <div class="progress thin"><i style="width:${rmOv.pct}%"></i></div>
      <div class="small muted">${rmHot.length ? 'Đang tới hạn: ' + rmHot.map(x => esc(x.track.short || x.track.title)).join(' · ') : 'Mọi track mở ngay · tiến độ ' + rmOv.pct + '%'}</div>
      <div class="row" style="margin-top:auto;padding-top:4px"><a class="btn sm" href="#/lo-trinh">${I('flag')}Xem dòng thời gian</a></div>
    </div>` : '';

    view.innerHTML = page(`
      <div class="card card-pad today-hero">
        <div class="eyebrow">${esc(dateEyebrow)}</div>
        <h1 class="today-hello">${hello}!</h1>
        <p class="today-sum">${esc(summaryLine)}${sum.doneSteps > 0 && !sum.allDone ? ` · đã xong <b>${sum.doneSteps}/${sum.totalSteps}</b>` : ''}</p>
        ${heroCtaHtml}
      </div>

      <div class="section-title">${I('list-checks')}Kế hoạch hôm nay <span class="spacer"></span><span class="small muted">${sum.doneSteps}/${sum.totalSteps} bước${d.rerolled ? ' · đã đổi 1 việc' : ' · được đổi 1 việc'}</span></div>
      <div class="card quests">${questsHtml}</div>
      ${(() => {
        const list = C.aheadProgressList(tmrDay);
        if (!list.length) return '';
        return `<div class="section-title">${I('calendar-days')}Ngày mai đã làm trước <span class="spacer"></span><span class="small muted">${list.filter(x => x.done).length}/${(tmrDay.quests || []).length} bước xong sẵn</span></div>
        <div class="card ahead-card">${list.map(x => `<div class="list-row"><div class="title"><b>${esc(x.label)}</b><span>${x.done ? 'Xong sẵn, mai không cần làm' : 'Đã làm trước một phần, mai làm nốt'}</span></div><span class="badge ${x.done ? 'ok' : 'soft'}">${x.progress}/${x.target}${x.unit ? ' ' + esc(x.unit) : ''}</span></div>`).join('')}
        <div class="empty small">Kế hoạch ngày mai được tính lại vào sáng mai (số từ đến hạn, mục cần ôn…) nhưng giữ nguyên phần đã làm trước.</div></div>`;
      })()}

      <div class="grid cols-4 today-metrics">
        <div class="card stat-mini"><div class="k">${I('zap')}Cấp ${lv.level}</div><div class="v">${lv.pct}%</div><div class="progress thin" style="margin-top:5px"><i style="width:${lv.pct}%"></i></div></div>
        <div class="card stat-mini"><div class="k">${I('sparkles')}Tổng XP</div><div class="v">${S.xp.toLocaleString('vi-VN')}</div><div class="s">Hôm nay +${d.xp || 0} XP</div></div>
        <div class="card stat-mini"><div class="k">${I('flame')}Chuỗi ngày</div><div class="v">${st.count} <small>ngày</small></div><div class="s">${st.shields} khiên${st.atRisk ? ' · giữ chuỗi hôm nay' : ''}</div></div>
        <div class="card stat-mini"><div class="k">${I('layers')}Từ đến hạn</div><div class="v">${vs.due} <small>/ ${vs.total}</small></div><div class="s">${vs.mastered} đã thuộc</div></div>
      </div>

      ${renderStudyPlanCollapsible()}

      <div class="grid cols-2 today-bottom-grid">
        <div class="card boss boss-mini">
          <div class="boss-head"><b>Boss TOEIC S&amp;W</b>${dT >= 0 ? `<span class="badge ${dT <= 7 ? 'bad' : ''}">còn ${dT} ngày</span>` : '<span class="badge soft">đã qua ngày thi</span>'}</div>
          <div class="hpbar"><i style="width:${toe.pct}%"></i><span>Sẵn sàng ${toe.pct}%</span></div>
          <div class="small muted">Từ thuộc ${Math.round(toe.parts.vocab * 100)}% · Speaking ${toe.sp}/30 · Writing ${toe.wr}/20</div>
          ${renderToeicTargetLine('all')}
          <div class="row" style="margin-top:auto;padding-top:4px"><a class="btn sm" href="#/speaking">${I('mic')}Speaking</a><a class="btn sm" href="#/writing">${I('pen-line')}Writing</a><a class="btn sm" href="#/thi-thu">${I('gauge')}Thi thử</a></div>
        </div>
        ${rmMiniHtml}
      </div>`);

    view.onclick = e => {
      const ah = e.target.closest('[data-ahead]');
      if (ah) {
        const dk = today();
        const step = ensureDay().quests.find(q => q && q.id === ah.dataset.ahead);
        S.days[dk] = C.armWorkAhead(ensureDay(), ah.dataset.ahead);
        ensureTomorrow();
        save();
        toast('Phần làm thêm từ giờ ghi vào ngày mai', 'ok');
        if (step && step.href) location.hash = step.href;
        else refreshToday();
        return;
      }
      const b = e.target.closest('[data-reroll]');
      if (!b) return;
      const dk = today();
      S.days[dk] = C.rerollQuest(ensureDay(), b.dataset.reroll, buildPlanCtx(dk));
      save();
      renderSidebar();
      refreshToday();
    };
  }

  // ================= KHÓA LUẬN (#/khoa-luan) =================
  function thesisStatusBadge(status) {
    const t = String(status || 'Chưa làm').trim() || 'Chưa làm';
    if (C.thesisIsDoneStatus(t)) return `<span class="badge ok">${esc(t)}</span>`;
    if (/đang làm/i.test(t)) return `<span class="badge warn">${esc(t)}</span>`;
    return `<span class="badge soft">${esc(t)}</span>`;
  }
  function thesisActualLine(stepId, plannedHours, minByStep) {
    const mins = (minByStep && minByStep[stepId]) || 0;
    const hrs = Number(plannedHours) || 0;
    const actualTxt = mins > 0 ? (mins + ' phút' + (mins >= 60 ? ' (~' + round1(mins / 60) + ' giờ)' : '')) : '0 phút';
    if (hrs > 0) return `Tập trung: ${actualTxt} · dự kiến ${hrs} giờ`;
    return mins > 0 ? `Tập trung: ${actualTxt}` : '';
  }
  function thesisTaskListHtml(tasks) {
    const list = Array.isArray(tasks) ? tasks : [];
    if (!list.length) return '';
    return `<ul class="thesis-subtasks">${list.map(t => {
      const done = C.thesisIsDoneStatus(t.status);
      const inProg = !done && /đang làm/i.test(t.status || '');
      return `<li class="${done ? 'is-done' : (inProg ? 'is-prog' : '')}">
        <span class="thesis-sub-ic" aria-hidden="true">${done ? I('circle-check-big') : (inProg ? I('clock') : '<span class="thesis-sub-dot"></span>')}</span>
        <div class="thesis-sub-body">
          <div><code class="small">${esc(t.id)}</code> <span class="thesis-sub-txt">${esc(t.text)}</span>${inProg ? ' <span class="badge warn">Đang làm</span>' : ''}</div>
          ${(t.doneDate || t.note) ? `<div class="small muted thesis-sub-meta">${t.doneDate ? `<span>Xong: ${esc(t.doneDate)}</span>` : ''}${t.note ? `<span>${esc(t.note)}</span>` : ''}</div>` : ''}
        </div>
      </li>`;
    }).join('')}</ul>`;
  }

  function viewThesis() {
    const k = today();
    const dK = C.diffDays(k, SET.thesisDate);
    const totalMin = (S.thesis || []).reduce((a, x) => a + (Number(x && x.min) || 0), 0);
    const hours = totalMin / 60;
    const target = Math.max(1, Number(SET.thesisTargetHours) || 40);
    const remainMin = Math.max(0, target * 60 - totalMin);
    const daysLeft = Math.max(1, dK);
    const perDay = remainMin > 0 && dK >= 0 ? Math.max(1, Math.ceil(remainMin / (50 * daysLeft))) : 0;
    const todaySessions = (S.thesis || []).filter(x => x && C.dayKey(x.t) === k);
    const todayMin = todaySessions.reduce((a, x) => a + (Number(x.min) || 0), 0);
    const minByStep = C.thesisMinutesByStep(S.thesis);

    const run = S.thesisRun;
    const brk = !run && S.breakRun;
    const pipOpen = isPipOpen();
    const paused = !!(run && C.focusIsPaused(run));
    const runMin = run ? Math.max(1, Number(run.min) || C.FOCUS_DEFAULT_MIN) : C.FOCUS_DEFAULT_MIN;
    const elapsedMin = run ? Math.floor(C.focusElapsedMin(run, Date.now())) : 0;
    const brkMin = brk ? Math.max(1, Number(brk.min) || C.BREAK_DEFAULT_MIN) : C.BREAK_DEFAULT_MIN;
    const runStepLbl = thesisRunStepLabel(run);
    const recent = (S.thesis || []).slice().reverse().slice(0, 15);

    const data = THESIS_DATA;
    const desc = dK >= 0
      ? `Hạn nộp ${viDate(SET.thesisDate)} (còn ${dK} ngày). Tiến độ đọc từ Google Sheet kế hoạch và repo KLTN; trạng thái việc bạn vẫn sửa trực tiếp trong sheet.`
      : `Hạn nộp dự kiến ${viDate(SET.thesisDate)}. Tiến độ đọc từ Google Sheet kế hoạch và repo KLTN; trạng thái việc bạn vẫn sửa trực tiếp trong sheet.`;

    let actionsHtml = '';
    let statusHintHtml = '';
    if (run) {
      actionsHtml = `
        <span class="timer thesis-big-timer${paused ? ' is-paused' : ''}">
          ${I(paused ? 'pause' : 'timer')}<b data-thesis-left>${fmtTime(thesisLeft())}</b>${paused ? '<span class="thesis-pause-tag">Đang tạm dừng</span>' : ''}
        </span>
        <button class="btn ${paused ? 'primary' : ''}" data-act="thesis-toggle-pause">${I(paused ? 'play' : 'pause')}${paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
        <button class="btn" data-act="thesis-add5">${I('plus')}5 phút</button>
        <button type="button" class="btn${pipOpen ? ' primary' : ''}" data-pip-toggle>${I('picture-in-picture-2')}${pipOpen ? 'Đóng đồng hồ nổi' : 'Đồng hồ nổi'}</button>
        <button class="btn danger" data-act="thesis-stop">${I('square')}Dừng sớm</button>`;
      statusHintHtml = `<div class="small muted">Phiên ${runMin} phút · đã tập trung <b data-thesis-elapsed>${elapsedMin}</b> phút (không tính lúc tạm dừng). Làm từ ${C.FOCUS_MIN_CREDIT} phút trở lên vẫn được tính khi dừng sớm.</div>`;
    } else if (brk) {
      const brkStepLbl = thesisRunStepLabel(brk);
      actionsHtml = `
        <span class="timer thesis-big-timer is-break">
          ${I('coffee')}<span>Nghỉ ${brkMin} phút</span><b data-break-left>${fmtTime(breakLeft())}</b>
        </span>
        <button type="button" class="btn${pipOpen ? ' primary' : ''}" data-pip-toggle>${I('picture-in-picture-2')}${pipOpen ? 'Đóng đồng hồ nổi' : 'Đồng hồ nổi'}</button>
        <button class="btn primary" data-act="thesis-start">${I('play')}Bắt đầu phiên 50 phút</button>
        <button class="btn ghost" data-act="break-stop">${I('x')}Kết thúc nghỉ</button>`;
      statusHintHtml = `<div class="small muted">Đang nghỉ giữa phiên${brkStepLbl ? ' · bước tiếp theo: <b>' + esc(brkStepLbl) + '</b>' : ''}. Hết giờ máy sẽ báo bíp để bạn quay lại phiên tiếp theo.</div>`;
    } else {
      actionsHtml = `
        <button class="btn primary" data-act="thesis-start">${I('play')}Bắt đầu phiên 50 phút</button>
        <button class="btn" data-act="break-start">${I('coffee')}Nghỉ 10 phút</button>
        <button type="button" class="btn${pipOpen ? ' primary' : ''}" data-pip-toggle>${I('picture-in-picture-2')}${pipOpen ? 'Đóng đồng hồ nổi' : 'Đồng hồ nổi'}</button>
        <button class="btn" data-act="thesis-log">${I('plus')}Đã làm 1 phiên (ghi tay)</button>`;
    }

    const focusCardHtml = `
      <div class="card card-pad boss thesis-focus-card">
        <div class="boss-head">
          <b>${I('timer')}Đồng hồ phiên tập trung</b>
          <span class="small muted">Hôm nay: <b>${todaySessions.length} phiên</b> (${todayMin}p) · Tổng: <b>${round1(hours)} giờ</b> (${(S.thesis || []).length} phiên)</span>
        </div>
        ${run && runStepLbl ? `<div class="thesis-run-step">${I('target')}<span>Đang tập trung cho: <b>${esc(runStepLbl)}</b></span></div>` : ''}
        <div class="row thesis-actions">${actionsHtml}</div>
        ${statusHintHtml}
        ${!data ? `<div class="small muted">${remainMin <= 0 ? 'Đã đạt mục tiêu ' + target + ' giờ khóa luận!' : (dK >= 0 ? `Dự phòng khi chưa có sheet: còn thiếu ${round1(remainMin / 60)} giờ · cần khoảng <b>${perDay} phiên</b>/ngày.` : `Còn thiếu ${round1(remainMin / 60)} giờ so với mục tiêu ${target} giờ.`)}</div>` : ''}
      </div>`;

    let sheetHtml = '';
    if (!data && thesisLoading) {
      sheetHtml = `<div class="card card-pad center-col" style="margin-top:14px"><div class="spinner"></div><p>Đang đọc Google Sheet kế hoạch và repo KLTN…</p><p class="small muted">Đồng hồ phiên tập trung ở trên vẫn bấm được bình thường trong lúc chờ.</p></div>`;
    } else if (!data && thesisLoadErr) {
      sheetHtml = `<div class="banner bad" style="margin-top:14px">${I('circle-alert')}<span>Chưa đọc được sheet kế hoạch khóa luận: ${esc(thesisLoadErr)}</span><button type="button" class="btn sm" data-act="thesis-refresh">${I('rotate-ccw')}Thử lại</button><a class="btn sm ghost" href="#/cai-dat">Mở Cài đặt</a></div>`;
    } else if (data) {
      const sum = data.summary || {};
      const months = Array.isArray(data.months) ? data.months : [];
      const nextList = Array.isArray(data.next) ? data.next : [];
      const repo = data.repo || {};
      const allSteps = [];
      const stepById = new Map();
      months.forEach(m => (m.steps || []).forEach(s => { allSteps.push(s); stepById.set(s.id, s); }));
      const overdueIds = Array.isArray(sum.overdue) ? sum.overdue : [];
      const overdueSet = new Set(overdueIds);
      const overdueSteps = overdueIds.map(id => stepById.get(id)).filter(Boolean);
      const inProgressSteps = (Array.isArray(sum.inProgress) ? sum.inProgress : []).map(id => stepById.get(id)).filter(Boolean);
      const milestones = allSteps.filter(s => s.kind === 'milestone');
      const vscodeFor = id => (repo.planFile && repo.planSteps && repo.planSteps[id]) ? C.thesisVscodeUrl(repo.planFile, repo.planSteps[id]) : '';

      const warnHtml = data.warning
        ? `<div class="banner warn" style="margin-bottom:14px">${I('circle-alert')}<span>${esc(data.warning)}</span></div>`
        : '';

      const byMonthHtml = (sum.byMonth || []).length
        ? `<div class="grid cols-3 thesis-months-grid">${sum.byMonth.map(bm => {
          const mpct = bm.total ? Math.round((100 * bm.done) / bm.total) : 0;
          return `<div class="thesis-month-bar">
            <div class="row" style="justify-content:space-between;gap:6px">
              <b>${esc(bm.sheet)}</b>
              <span class="small muted">${bm.done}/${bm.total} (${mpct}%)</span>
            </div>
            <div class="progress thin" style="margin-top:6px"><i style="width:${mpct}%"></i></div>
          </div>`;
        }).join('')}</div>`
        : '';

      const overviewHtml = `
        ${warnHtml}
        <div class="card card-pad thesis-overview">
          <div class="row thesis-ov-head">
            <div>
              <div class="thesis-ov-title"><b>${sum.tasksDone || 0}/${sum.tasks || 0} việc (${sum.pct || 0}%)</b> <span class="badge soft">${sum.stepsDone || 0}/${sum.steps || 0} bước xong</span></div>
              <div class="small muted" style="margin-top:4px">
                Còn <b>~${sum.hoursLeft || 0} giờ</b> / <b>${sum.daysLeft || daysLeft} ngày</b> ≈ <b>${sum.hoursPerDay || 0} giờ/ngày</b>
                <span>(ước tính theo việc con còn lại trong sheet)</span>
              </div>
            </div>
            <span class="spacer"></span>
            <div class="row">
              <button type="button" class="btn sm" data-act="thesis-refresh" ${thesisRefreshing ? 'disabled' : ''}>${I('rotate-ccw')}${thesisRefreshing ? 'Đang đọc…' : 'Đọc lại sheet'}</button>
              ${data.sheetUrl ? `<a class="btn sm" href="${esc(data.sheetUrl)}" target="_blank" rel="noopener">${I('external-link')}Mở sheet</a>` : ''}
            </div>
          </div>
          <div class="hpbar thesis" style="margin-top:10px"><i style="width:${sum.pct || 0}%"></i><span>${sum.tasksDone || 0}/${sum.tasks || 0} việc (${sum.pct || 0}%)</span></div>
          ${byMonthHtml}
          <div class="row thesis-ov-foot small muted">
            <span>Đọc gần nhất: ${data.fetchedAt ? fmtDate(data.fetchedAt) : 'vừa xong'}</span>
            <span class="spacer"></span>
            <span>Chỉ đọc từ sheet · sửa trạng thái trực tiếp trong Google Sheet</span>
          </div>
        </div>`;

      const nextHtml = `
        <div class="section-title">${I('play')}Làm tiếp (${nextList.length}) <span class="spacer"></span><span class="small muted">Bước trễ hạn lên trước</span></div>
        <div class="card">${nextList.length ? nextList.map(it => {
          const fullTitle = [it.stepLabel, it.stepTitle].filter(Boolean).join(' · ');
          const stepMins = minByStep[it.step] || 0;
          const isCurRun = !!(run && run.step === it.step);
          return `<div class="list-row thesis-next-row ${it.overdue ? 'is-overdue' : ''}">
            <div class="title">
              <div class="row" style="gap:6px;margin-bottom:3px">
                <b>${esc(fullTitle)}</b>
                ${it.overdue ? '<span class="badge bad">Trễ hạn</span>' : ''}
                ${isCurRun ? '<span class="badge ok">Đang chạy phiên</span>' : ''}
                ${stepMins > 0 ? `<span class="badge soft">${stepMins}p đã tập trung</span>` : ''}
              </div>
              <div class="thesis-next-task"><code class="small">${esc(it.task && it.task.id)}</code> ${esc(it.task && it.task.text)}</div>
              ${it.task && it.task.note ? `<div class="small muted" style="margin-top:2px">${esc(it.task.note)}</div>` : ''}
            </div>
            <button type="button" class="btn sm ${it.overdue ? 'primary' : ''}" data-start-step="${esc(it.step)}" data-start-title="${esc(fullTitle)}">${I('play')}Bắt đầu phiên 50 phút cho bước này</button>
          </div>`;
        }).join('') : '<div class="empty">Tuyệt vời! Không còn việc con nào chưa xong trong sheet.</div>'}</div>`;

      const overdueHtml = overdueSteps.length
        ? `<div class="section-title">${I('circle-alert')}Trễ hạn (${overdueSteps.length})</div>
          <div class="card thesis-overdue-card">${overdueSteps.map(s => {
            const fullTitle = s.label + ' · ' + s.title;
            const leftTasks = (s.tasks || []).filter(t => !C.thesisIsDoneStatus(t.status)).length;
            const lateDays = s.end ? Math.max(1, C.diffDays(s.end, k)) : 0;
            const vsUrl = vscodeFor(s.id);
            const actualTxt = s.kind === 'step' ? thesisActualLine(s.id, s.hours, minByStep) : '';
            return `<div class="list-row thesis-overdue-row">
              <div class="title">
                <div class="row" style="gap:6px;margin-bottom:2px">
                  <b>${esc(fullTitle)}</b>
                  <span class="badge bad">Trễ ${lateDays} ngày</span>
                  ${s.kind === 'milestone' ? '<span class="badge warn">Mốc CBHD</span>' : ''}
                </div>
                <span>Hạn kết thúc: <b>${viDate(s.end)}</b> · ${s.tasks && s.tasks.length ? `còn <b>${leftTasks}/${s.tasks.length}</b> việc con` : 'chưa hoàn thành'}${actualTxt ? ' · ' + actualTxt : ''}</span>
              </div>
              <div class="row" style="flex-shrink:0">
                ${vsUrl ? `<a class="btn sm ghost" href="${esc(vsUrl)}" title="Mở đúng dòng bước này trong VS Code">${I('code-xml')}VS Code</a>` : ''}
                ${s.kind === 'step' ? `<button type="button" class="btn sm" data-start-step="${esc(s.id)}" data-start-title="${esc(fullTitle)}">${I('play')}Phiên 50p</button>` : ''}
              </div>
            </div>`;
          }).join('')}</div>`
        : '';

      const inProgHtml = `
        <div class="section-title">${I('sparkles')}Bước đang làm (${inProgressSteps.length})</div>
        ${inProgressSteps.length ? `<div class="thesis-prog-list">${inProgressSteps.map(s => {
          const fullTitle = s.label + ' · ' + s.title;
          const isOver = overdueSet.has(s.id);
          const vsUrl = vscodeFor(s.id);
          const actualMin = minByStep[s.id] || 0;
          const doneN = (s.tasks || []).filter(t => C.thesisIsDoneStatus(t.status)).length;
          return `<div class="card card-pad thesis-step-card ${isOver ? 'is-overdue' : ''}">
            <div class="thesis-step-head">
              <div style="flex:1;min-width:220px">
                <div class="row" style="gap:6px;margin-bottom:4px">
                  <span class="badge warn">Đang làm</span>
                  ${isOver ? '<span class="badge bad">Trễ hạn</span>' : ''}
                  ${s.start || s.end ? `<span class="badge soft">${I('calendar-days')}${s.start ? viDate(s.start) : '?'} – ${s.end ? viDate(s.end) : '?'}</span>` : ''}
                  <span class="badge soft">${doneN}/${(s.tasks || []).length} việc con</span>
                </div>
                <h3 class="thesis-step-title">${esc(fullTitle)}</h3>
                <div class="small muted" style="margin-top:3px">
                  ${s.hours ? `Dự kiến: <b>${s.hours} giờ</b> · ` : ''}Thực tế đã tập trung: <b>${actualMin} phút</b>${actualMin >= 60 ? ` (~${round1(actualMin / 60)} giờ)` : ''}
                </div>
              </div>
              <div class="row thesis-step-acts">
                <button type="button" class="btn sm primary" data-start-step="${esc(s.id)}" data-start-title="${esc(fullTitle)}">${I('play')}Bắt đầu phiên 50 phút cho bước này</button>
                ${vsUrl ? `<a class="btn sm" href="${esc(vsUrl)}" title="Mở dòng ${repo.planSteps[s.id]} trong file kế hoạch ở VS Code">${I('code-xml')}Mở trong VS Code</a>` : ''}
              </div>
            </div>
            <div class="thesis-step-meta">
              ${s.purpose ? `<div><b>Mục đích:</b> ${esc(s.purpose)}</div>` : ''}
              ${s.deliverable ? `<div><b>Bàn giao:</b> <code>${esc(s.deliverable)}</code></div>` : ''}
              ${s.doneWhen ? `<div><b>Xong khi:</b> ${esc(s.doneWhen)}</div>` : ''}
              ${s.note ? `<div><b>Lưu ý:</b> ${esc(s.note)}</div>` : ''}
            </div>
            ${thesisTaskListHtml(s.tasks)}
          </div>`;
        }).join('')}</div>` : '<div class="card card-pad empty small">Hiện chưa có bước nào đánh dấu <b>Đang làm</b> trong sheet.</div>'}`;

      const milestonesHtml = milestones.length
        ? `<div class="section-title">${I('flag')}Mốc với CBHD (${milestones.length} mốc)</div>
          <div class="card card-pad thesis-milestones">${milestones.map(m => {
            const done = C.thesisIsDoneStatus(m.status);
            const isNext = sum.nextMilestone === m.id;
            const isOver = overdueSet.has(m.id);
            const vsUrl = vscodeFor(m.id);
            const cls = done ? 'is-done' : (isOver ? 'is-overdue' : (isNext ? 'is-next' : ''));
            return `<div class="thesis-ms-item ${cls}">
              <div class="thesis-ms-rail"><span class="thesis-ms-dot">${done ? I('check') : m.no}</span></div>
              <div class="thesis-ms-body">
                <div class="row" style="gap:6px">
                  <b>${esc(m.label)} · ${esc(m.title)}</b>
                  ${isNext ? '<span class="badge ok">Mốc tiếp theo</span>' : ''}
                  ${isOver ? '<span class="badge bad">Trễ hạn</span>' : ''}
                  ${thesisStatusBadge(m.status)}
                  <span class="spacer"></span>
                  ${m.end || m.start ? `<span class="small muted">${I('calendar-days')} ${viDate(m.end || m.start)}</span>` : ''}
                  ${vsUrl ? `<a class="btn sm ghost" href="${esc(vsUrl)}" title="Mở mốc này trong VS Code">${I('code-xml')}VS Code</a>` : ''}
                </div>
                ${m.purpose ? `<div class="small muted" style="margin-top:4px">${esc(m.purpose)}</div>` : ''}
                ${m.deliverable ? `<div class="small" style="margin-top:3px"><b>Bàn giao:</b> ${esc(m.deliverable)}</div>` : ''}
                ${m.doneWhen ? `<div class="small muted" style="margin-top:2px"><b>Xong khi:</b> ${esc(m.doneWhen)}</div>` : ''}
              </div>
            </div>`;
          }).join('')}</div>`
        : '';

      const commits = Array.isArray(repo.commits) ? repo.commits.slice(0, 8) : [];
      const chapters = Array.isArray(repo.chapters) ? repo.chapters : [];
      const totalChWords = chapters.reduce((acc, ch) => acc + (Number(ch && ch.words) || 0), 0);
      const repoHtml = `
        <div class="section-title">${I('code-xml')}Repo KLTN <span class="spacer"></span><code class="small">${esc(repo.dir || SET.thesisRepoDir || '')}</code></div>
        ${repo.exists ? `<div class="grid cols-2 thesis-repo-grid">
          <div class="card card-pad">
            <div class="res-title">${I('history')} 8 commit gần nhất</div>
            ${commits.length ? `<div class="thesis-commit-list">${commits.map(c => `
              <div class="thesis-commit-row">
                <span class="small muted thesis-commit-date">${viDate(c.date)}</span>
                <code class="small">${esc(c.hash)}</code>
                <span class="thesis-commit-msg">${esc(c.subject)}</span>
              </div>`).join('')}</div>` : '<div class="small muted">Chưa đọc được lịch sử git commit.</div>'}
          </div>
          <div class="card card-pad">
            <div class="row" style="margin-bottom:10px"><div class="res-title" style="margin:0">${I('file-text')} Số chữ từng chương (<code>luan_van/</code>)</div><span class="spacer"></span>${chapters.length ? `<span class="badge soft">Tổng ${totalChWords.toLocaleString('vi-VN')} chữ</span>` : ''}</div>
            ${chapters.length ? `<div class="thesis-chapter-list">${chapters.map(ch => `
              <div class="thesis-chapter-row">
                <div>
                  <b>Chương ${ch.no}</b>
                  <span class="small muted"> · <code>${esc(ch.file)}</code></span>
                </div>
                <span class="spacer"></span>
                <b>${(Number(ch.words) || 0).toLocaleString('vi-VN')} chữ</b>
                <span class="small muted">sửa ${viDate(ch.modified)}</span>
              </div>`).join('')}</div>` : '<div class="small muted">Chưa thấy file <code>luan_van/chuong_*.md</code> trong repo.</div>'}
          </div>
        </div>` : `<div class="card card-pad empty small">Không thấy thư mục repo <code>${esc(repo.dir || SET.thesisRepoDir || '')}</code>. Kiểm tra lại đường dẫn trong <a href="#/cai-dat" style="text-decoration:underline">Cài đặt</a>.</div>`}`;

      const monthsHtml = months.length
        ? `<div class="section-title">${I('calendar-days')}Toàn bộ bước theo tháng</div>
          <div class="thesis-month-list">${months.map(m => {
            const mSteps = Array.isArray(m.steps) ? m.steps : [];
            const mTasks = mSteps.filter(s => s.kind === 'step').reduce((a, s) => a.concat(s.tasks || []), []);
            const mDone = mTasks.filter(t => C.thesisIsDoneStatus(t.status)).length;
            const mPct = mTasks.length ? Math.round((100 * mDone) / mTasks.length) : 0;
            return `<details class="card thesis-month-details">
              <summary class="thesis-month-sum">
                <b>${esc(m.sheet)}</b>
                <span class="badge soft">${mSteps.length} mục · ${mDone}/${mTasks.length} việc (${mPct}%)</span>
                <div class="progress thin thesis-month-mini-prog"><i style="width:${mPct}%"></i></div>
                <span class="small muted">Mở / thu gọn</span>
              </summary>
              <div class="thesis-month-body">${mSteps.map(s => {
                const fullTitle = s.label + ' · ' + s.title;
                const isOver = overdueSet.has(s.id);
                const actualMin = minByStep[s.id] || 0;
                const vsUrl = vscodeFor(s.id);
                return `<div class="thesis-mstep ${C.thesisIsDoneStatus(s.status) ? 'is-done' : ''} ${isOver ? 'is-overdue' : ''}">
                  <div class="thesis-mstep-head">
                    <div style="flex:1;min-width:200px">
                      <div class="row" style="gap:6px">
                        ${thesisStatusBadge(s.status)}
                        ${isOver ? '<span class="badge bad">Trễ hạn</span>' : ''}
                        <b>${esc(fullTitle)}</b>
                      </div>
                      <div class="small muted" style="margin-top:3px">
                        ${s.start || s.end ? `${s.start ? viDate(s.start) : '?'} – ${s.end ? viDate(s.end) : '?'}` : ''}
                        ${s.hours ? ` · dự kiến ${s.hours}h` : ''}
                        ${s.kind === 'step' ? ` · tập trung ${actualMin}p` : ''}
                      </div>
                    </div>
                    <div class="row" style="flex-shrink:0">
                      ${vsUrl ? `<a class="btn sm ghost" href="${esc(vsUrl)}" title="Mở trong VS Code">${I('code-xml')}VS Code</a>` : ''}
                      ${s.kind === 'step' && !C.thesisIsDoneStatus(s.status) ? `<button type="button" class="btn sm" data-start-step="${esc(s.id)}" data-start-title="${esc(fullTitle)}">${I('play')}Phiên 50p</button>` : ''}
                    </div>
                  </div>
                  ${thesisTaskListHtml(s.tasks)}
                </div>`;
              }).join('')}</div>
            </details>`;
          }).join('')}</div>`
        : '';

      sheetHtml = overviewHtml + nextHtml + overdueHtml + inProgHtml + milestonesHtml + repoHtml + monthsHtml;
    }

    const recentHtml = `
      <div class="section-title">${I('history')}Phiên tập trung gần đây (${(S.thesis || []).length})</div>
      <div class="card">${recent.length
        ? recent.map(x => `<div class="list-row"><div class="title"><b>Phiên tập trung · ${x.min || 50} phút${x.step || x.stepTitle ? ` <span class="badge soft">${esc(x.stepTitle || x.step)}</span>` : ''}</b><span>${fmtDate(x.t)}</span></div><span class="badge ok">+${x.min || 50}p</span></div>`).join('')
        : '<div class="empty">Chưa có phiên nào. Bấm <b>Bắt đầu phiên 50 phút</b> ở trên hoặc chọn một bước trong mục <b>Làm tiếp</b> nhé!</div>'}</div>`;

    view.innerHTML = page(`
      ${head('Khóa luận tốt nghiệp', desc, dK >= 0 ? 'Khóa luận · còn ' + dK + ' ngày' : 'Khóa luận')}
      ${renderTodayHereCard('thesis')}
      ${focusCardHtml}
      ${sheetHtml}
      ${recentHtml}`);

    view.onclick = e => {
      const stepBtn = e.target.closest('[data-start-step]');
      if (stepBtn) {
        return startThesisForStep(stepBtn.dataset.startStep, stepBtn.dataset.startTitle);
      }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'thesis-refresh') {
        thesisRefreshing = true;
        b.disabled = true;
        b.innerHTML = I('rotate-ccw') + 'Đang đọc…';
        fetchThesisData(true)
          .then(res => {
            if (res && res.warning) toast(res.warning, 'bad');
            else toast('Đã đọc lại kế hoạch từ Google Sheet', 'ok');
          })
          .catch(err => {
            toast('Không đọc lại được sheet: ' + err.message, 'bad');
          });
        return;
      }
      if (a === 'thesis-start') startThesis(C.FOCUS_DEFAULT_MIN);
      if (a === 'thesis-toggle-pause') togglePauseThesis();
      if (a === 'thesis-add5') addThesisMinutes(5);
      if (a === 'thesis-stop') stopThesisEarly();
      if (a === 'break-start') startBreak(C.BREAK_DEFAULT_MIN);
      if (a === 'break-stop') stopBreak();
      if (a === 'thesis-log' && confirm('Ghi nhận 1 phiên khóa luận 50 phút bạn đã làm?')) finishThesis(C.FOCUS_DEFAULT_MIN, false, { manual: true });
    };

    if (!THESIS_DATA && !thesisLoading && !thesisLoadErr) {
      thesisLoading = true;
      animateNext = false;
      viewThesis();
      fetchThesisData(false).catch(() => {});
    }
  }

  // ================= DỰ ÁN (#/du-an) =================
  function viewProjects() {
    ensureRoadmapState();
    const k = today();
    const projIds = ['rn-project-2', 'kotlin-project-1', 'kotlin-project-2'];
    const tracks = projIds.map(id => roadmapTrackById(id)).filter(Boolean);
    const d = ensureDay();
    const job = (d && Array.isArray(d.quests)) ? d.quests.find(q => q.id === 'job') : null;
    const todayProjectId = job && (job.kind === 'project_rn' || job.kind === 'project_kt')
      ? (job.projectId || (job.kind === 'project_rn' ? 'rn-project-2' : 'kotlin-project-1'))
      : '';

    let totalDone = 0, totalMs = 0;
    const cardsHtml = tracks.map(tr => {
      const pr = C.roadmapTrackProgress(tr, S.roadmap.done);
      const st = C.roadmapTrackStatus(tr, S.roadmap.done, k);
      totalDone += pr.done;
      totalMs += pr.total;
      const isToday = todayProjectId === tr.id;
      const savedDir = (SET.roadmapProjects && SET.roadmapProjects[tr.id] && SET.roadmapProjects[tr.id].dir) || '';
      const statusCls = st.state === 'completed' ? 'ok' : st.state === 'overdue' ? 'bad' : st.highlight ? 'warn' : 'soft';
      return `<div class="card card-pad rm-track-card ${isToday ? 'is-today-plan' : (st.highlight ? 'is-hot' : '')} ${st.state === 'completed' ? 'is-done' : ''}">
        <div class="rm-track-head">
          <div style="flex:1;min-width:220px">
            <div class="row" style="gap:6px;margin-bottom:6px">
              ${isToday ? '<span class="badge ok">Trong kế hoạch hôm nay</span>' : ''}
              <span class="badge ${statusCls}">${esc(st.label)}</span>
              <span class="badge soft">${I('calendar-days')}Gợi ý ${viDate(tr.start)} – ${viDate(tr.end)}</span>
            </div>
            <h3 class="rm-track-title">${esc(tr.title)}</h3>
            <p class="small muted" style="margin:4px 0 0">${esc(tr.summary)}</p>
          </div>
          <div class="rm-track-pct">
            <b>${pr.done}/${pr.total}</b>
            <span class="small muted">mốc (${pr.pct}%)</span>
          </div>
        </div>
        <div class="progress thin" style="margin:12px 0"><i style="width:${pr.pct}%"></i></div>
        ${Array.isArray(tr.stack) && tr.stack.length ? `<div class="row" style="gap:6px;margin-bottom:10px">${tr.stack.map(s => `<span class="badge soft">${esc(s)}</span>`).join('')}</div>` : ''}
        <div class="small muted" style="margin-bottom:12px">
          ${pr.nextItem ? `<b>Mốc tiếp theo:</b> ${esc(pr.nextItem.title)}` : 'Đã hoàn thành tất cả các mốc!'}
          ${savedDir ? ` · Thư mục: <code>${esc(savedDir)}</code>` : ''}
        </div>
        <div class="row">
          <a class="btn sm ${isToday ? 'primary' : ''}" href="#/lo-trinh/${encodeURIComponent(tr.id)}">Mở mốc &amp; Mentor dự án${I('arrow-right')}</a>
        </div>
      </div>`;
    }).join('');

    view.innerHTML = page(`
      ${head('Dự án Android & React Native', `3 dự án portfolio giúp nổi bật CV thực tập (${totalDone}/${totalMs} mốc đã xong). Mọi dự án đều mở ngay; ngày gợi ý chỉ quyết định thời điểm tự đưa vào kế hoạch hằng ngày.`, 'Đi làm Android / React Native')}
      ${renderTodayHereCard('projects')}
      <div class="rm-track-list">${cardsHtml || '<div class="card card-pad empty">Chưa tải được dữ liệu dự án từ <code>data/roadmap.json</code>.</div>'}</div>`);
  }

  // ================= TỪ VỰNG =================
  function renderWordlistAttribution(usingSample) {
    return `<div class="card card-pad license-note small muted">
      ${(() => {
        const srcs = WORDLIST_META.topicSources || [];
        const hasOx = srcs.some(s => /oxford/i.test(String(s && s.short)));
        const hasOc = srcs.some(s => /octanove/i.test(String(s && s.short)));
        const lv = WORDLIST_META.levels && WORDLIST_META.levels.length ? WORDLIST_META.levels : ['B1', 'B2'];
        return `<div><b>Album đề tài ${esc(lv[0] + '–' + lv[lv.length - 1])}:</b> ${hasOx || hasOc ? 'mỗi từ lấy <b>mức cao hơn</b> giữa CEFR-J và Oxford (từ hai nguồn đó không có thì theo Octanove), thẻ từ ghi mức theo từng nguồn (ví dụ "CEFR-J B1 · Oxford B2"). ' : ''}<a href="http://www.cefr-j.org/download.html" target="_blank" rel="noopener">CEFR-J Wordlist 1.5</a> (A1–B2; Yukio Tono, Tokyo University of Foreign Studies; dùng miễn phí, có ghi nguồn, bản quyền Tono Laboratory)${hasOx ? '; <a href="https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000" target="_blank" rel="noopener">Oxford 3000 &amp; 5000</a> (B2–C1; Oxford University Press, chọn theo Oxford English Corpus hơn 2 tỉ từ; chỉ dùng trong máy để xếp mức)' : ''}${hasOc ? '; <a href="https://github.com/openlanguageprofiles/olp-en-cefrj" target="_blank" rel="noopener">Octanove Vocabulary Profile C1/C2</a> (Octanove Labs, giấy phép CC BY-SA 4.0)' : ''}. Đề tài: một phần theo nhãn CoreInventory/Threshold có sẵn trong CEFR-J, phần lớn do Trạm học tự phân; từ không thuộc đề tài nào vào nhóm "Từ đa dụng" theo từ loại.</div>` + ((WORDLIST_META.phraseSources || []).length ? `<div style="margin-top:6px"><b>Cụm từ &amp; collocation:</b> <a href="https://www.oxfordlearnersdictionaries.com/wordlists/oxford-phrase-list" target="_blank" rel="noopener">Oxford Phrase List</a> (cụm B1–C1 xếp theo CEFR) và <a href="https://www.oxfordlearnersdictionaries.com/wordlists/opal" target="_blank" rel="noopener">OPAL</a> (Oxford Phrasal Academic Lexicon, cụm viết và nói theo chức năng: rào đón, tương phản, nguyên nhân – kết quả…), Oxford University Press; chỉ dùng trong máy. Thẻ cụm ghi dạng đầy đủ (sb = ai đó, sth = cái gì đó); nghĩa, ví dụ, cách dùng do AI soạn.</div>` : '');
      })()}
      <div style="margin-top:6px"><b>Kho cũ (TOEIC, Kinh doanh &amp; công sở, Học thuật, Nền tảng, Tần suất):</b> Dự án <a href="https://www.newgeneralservicelist.com" target="_blank" rel="noopener">New General Service List</a> (Browne, Culligan, Phillips): TSL 1.2, BSL 1.20, NAWL 1.2, NGSL 1.2 và danh sách tần suất NGSL 31K. Giấy phép <b>CC BY-SA 4.0</b>. Trạm học chỉ dùng danh sách từ; nghĩa tiếng Việt, ví dụ, collocation và mẹo nhớ do AI soạn.${usingSample ? ' <span class="badge warn">Đang dùng file mẫu data/samples/new-words-sample.json</span>' : ''}</div>
    </div>`;
  }
  // Tên hiển thị của album (khóa album trong sổ từ giữ nguyên). Lấy từ kho album nếu đã tải, không thì đổi tên theo quy tắc trong core.
  const ALBUM_TITLES = new Map();
  function albumTitleOf(alb) {
    if (!alb) return '';
    return ALBUM_TITLES.get(alb) || C.albumTitle(alb);
  }
  // Mức theo từng nguồn của một từ trong album đề tài: "CEFR-J B1 · Oxford B2" (rỗng nếu kho album chưa tải hoặc từ không có).
  function wordLevelText(word) {
    const m = WORDLIST_META.wordLevels;
    if (!m || !word) return '';
    const w = String(word);
    return C.wordLevelLabel(m[w] || m[w.toLowerCase()] || '');
  }
  function albumMixText(a) {
    if (a && a.kind === 'phrase') return a.level ? 'cụm mức ' + a.level : 'cụm theo chức năng';
    if (a && a.kind === 'idiom') return 'idiom';
    if (a && a.level) return 'mức ' + a.level;
    if (!a || !a.mix) return '';
    return 'trình độ: ' + C.levelMixLabel(a.mix);
  }
  // <optgroup> cho ô chọn album: mỗi nhóm của kho album một khối, tên album là tên hiển thị.
  function catalogOptionsHtml(list, selected, countText) {
    const groups = [];
    (list || []).forEach(a => {
      let g = groups.find(x => x.name === a.group);
      if (!g) groups.push(g = { name: a.group, items: [] });
      g.items.push(a);
    });
    return groups.map(g => `<optgroup label="Kho album · ${esc(g.name)}">${g.items.map(a => `<option value="${esc(a.album)}" ${selected === a.album ? 'selected' : ''}>${esc(a.title || albumTitleOf(a.album))} (${esc(countText(a))})</option>`).join('')}</optgroup>`).join('');
  }
  function mergeAddedEntries(entries) {
    if (!Array.isArray(entries) || !entries.length) return;
    const ids = new Set(V.map(w => w.id));
    entries.forEach(e => {
      if (e && e.id && !ids.has(e.id)) { ids.add(e.id); V.push(e); }
    });
  }
  async function loadWordlists(force) {
    if (WORDLISTS && !force) return WORDLISTS;
    WORDLISTS = await api('/wordlists');
    WORDLIST_META = { levels: WORDLISTS.levels || [], topicSources: WORDLISTS.topicSources || [], wordLevels: WORDLISTS.wordLevels || {}, phraseSources: WORDLISTS.phraseSources || [] };
    (WORDLISTS.albums || []).forEach(a => { if (a && a.album) ALBUM_TITLES.set(a.album, a.title || a.album); });
    return WORDLISTS;
  }
  async function importAlbumByName(albumName, source) {
    await flushVocabNow();
    const r = await api('/vocab/import-album', 'POST', { album: albumName, source: source || '' });
    if (typeof r.vocabRev === 'number') {
      SYNC.vocab.rev = r.vocabRev;
      SYNC.vocab.remoteRev = Math.max(SYNC.vocab.remoteRev || 0, r.vocabRev);
      broadcastSync({ type: 'saved', res: 'vocab', rev: r.vocabRev });
    }
    mergeAddedEntries(r.addedEntries);
    WORDLISTS = null;
    renderSidebar(routeKey());
    return r;
  }
  function defaultNewAlbum() {
    if (S && S.newWordAlbum) return S.newWordAlbum;
    const ns = C.newVocabStats(V, ensureDay(), SET.dailyNewWords);
    const first = ns.albums.find(a => a.pending > 0 && a.album);
    if (first) return first.album;
    if (ns.pending > 0) return '__all__';
    if (WORDLISTS && WORDLISTS.albums && WORDLISTS.albums.length) return WORDLISTS.albums[0].album;
    return '';
  }
  function albumDisplayName(alb) {
    if (!alb || alb === '__all__') return 'Tất cả từ mới trong sổ';
    if (alb === '__unassigned__') return 'Từ mới chưa phân album';
    return albumTitleOf(alb);
  }
  function formatHighlight(sentence, word) {
    return C.splitHighlight(sentence, word).map(seg => seg.hit ? `<mark class="hl-word">${esc(seg.text)}</mark>` : esc(seg.text)).join('');
  }

  // ---------------- Giải thích & hướng dẫn cách nhớ từ vựng (ưu tiên phiên âm & gốc Latin) ----------------
  function renderWordMemoryDetailsHtml(w, opts) {
    if (!w) return '';
    const o = opts || {};
    const compact = !!o.compact;
    const parts = [];
    if (w.phonetic_vi) {
      parts.push(`<div class="wg-phonetic">${I('volume-2')}<span>Đọc chữ Latin: <b>${esc(w.phonetic_vi)}</b></span></div>`);
    }
    if (w.explain_vi) {
      parts.push(`<div class="wg-explain">${nl2br(w.explain_vi)}</div>`);
    }
    if (w.etymology_vi || w.mnemonic_vi) {
      parts.push(`<div class="mnemonic-box wg-mnemonic">
        <div class="mnemonic-head">${I('lightbulb')}<b>Cách nhớ (ưu tiên phiên âm &amp; gốc Latin)</b></div>
        ${w.etymology_vi ? `<div class="etym-line"><b>Gốc từ / cấu tạo:</b> ${esc(w.etymology_vi)}</div>` : ''}
        ${w.mnemonic_vi ? `<div${w.etymology_vi ? ' style="margin-top:6px"' : ''}>${nl2br(w.mnemonic_vi)}</div>` : ''}
      </div>`);
    }
    if (!compact) {
      if (w.definition_en) {
        parts.push(`<div class="small muted" style="margin-top:8px"><b>Định nghĩa Anh:</b> ${esc(w.definition_en)}</div>`);
      }
      if ((w.word_family || []).length) {
        parts.push(`<div class="learn-sec"><div class="learn-sec-title">Họ từ (Word family)</div><div class="chip-grid">${w.word_family.map(f => `<span class="word-chip"><b>${esc(f.word)}</b>${f.pos ? ` <small class="muted">(${esc(f.pos)})</small>` : ''}${f.meaning_vi ? ` · ${esc(f.meaning_vi)}` : ''}</span>`).join('')}</div></div>`);
      }
      if ((w.collocations || []).length) {
        parts.push(`<div class="learn-sec"><div class="learn-sec-title">Cụm từ hay đi kèm (Collocations)</div><div class="colloc-list">${w.collocations.map(c => `<div class="colloc-item"><button type="button" class="icon-btn" data-say="${esc(c.en)}" title="Nghe">${I('volume-2')}</button><div><b>${esc(c.en)}</b>${c.vi ? `<span>${esc(c.vi)}</span>` : ''}</div></div>`).join('')}</div></div>`);
      }
      if ((w.examples || []).length) {
        parts.push(`<div class="learn-sec"><div class="learn-sec-title">Ví dụ ngữ cảnh TOEIC / công sở</div><div class="grammar-ex-list">${w.examples.slice(0, 3).map(ex => `<div class="grammar-ex-card"><div class="row" style="align-items:flex-start"><button type="button" class="icon-btn" data-say="${esc(ex.en)}" title="Nghe ví dụ">${I('volume-2')}</button><div style="flex:1;min-width:0"><div>${formatHighlight(ex.en, w.word)}</div>${ex.vi ? `<div class="small muted" style="margin-top:3px">${esc(ex.vi)}</div>` : ''}</div></div></div>`).join('')}</div></div>`);
      }
      if ((w.synonyms || []).length || (w.antonyms || []).length) {
        parts.push(`<div class="learn-sec syn-ant-row">${(w.synonyms || []).length ? `<div><span class="learn-sec-title">Đồng nghĩa</span><div class="chip-grid">${w.synonyms.map(s => `<span class="badge ok">${esc(s)}</span>`).join('')}</div></div>` : ''}${(w.antonyms || []).length ? `<div><span class="learn-sec-title">Trái nghĩa</span><div class="chip-grid">${w.antonyms.map(s => `<span class="badge bad">${esc(s)}</span>`).join('')}</div></div>` : ''}</div>`);
      }
    }
    return parts.join('');
  }

  function notifyWordGuideSaved(wordId) {
    document.querySelectorAll('[data-word-guide]').forEach(btn => {
      if (btn.dataset.wordGuide === wordId) {
        btn.classList.add('has-guide');
        if (btn.classList.contains('wg-row-btn')) btn.title = 'Xem giải thích & cách nhớ (đã lưu)';
      }
    });
    window.dispatchEvent(new CustomEvent('tram:word-guide-saved', { detail: { wordId } }));
  }

  async function fetchAndSaveWordGuide(wordId) {
    const w0 = V.find(x => x.id === wordId);
    if (!w0) throw new Error('Không tìm thấy từ trong sổ');
    const r = await runAI('word_explain', {
      word: w0.word,
      ipa: w0.ipa || '',
      pos: w0.pos || '',
      meaning: w0.meaning || '',
      context: w0.context || '',
    });
    const idx = V.findIndex(x => x.id === wordId);
    if (idx < 0) return { word: C.applyWordMemoryGuide(w0, r), guide: r };
    V[idx] = C.applyWordMemoryGuide(V[idx], r);
    saveVocab();
    notifyWordGuideSaved(wordId);
    return { word: V[idx], guide: r };
  }

  async function prefillWordMemoryBatch(words) {
    const targets = (Array.isArray(words) ? words : []).filter(w => w && !C.hasWordMemoryGuide(w)).slice(0, 5);
    if (!targets.length) return { updated: 0 };
    const list = await runAI('word_explain_batch', {
      words: targets.map(w => ({
        id: w.id,
        word: w.word,
        ipa: w.ipa || '',
        pos: w.pos || '',
        meaning: w.meaning || '',
      })),
    });
    let updated = 0;
    const savedIds = [];
    (Array.isArray(list) ? list : []).forEach(it => {
      let idx = it.wordId ? V.findIndex(x => x.id === it.wordId) : -1;
      if (idx < 0 && it.word) {
        const key = String(it.word).trim().toLowerCase();
        idx = V.findIndex(x => String(x.word || '').trim().toLowerCase() === key);
      }
      if (idx >= 0) {
        V[idx] = C.applyWordMemoryGuide(V[idx], it);
        updated++;
        savedIds.push(V[idx].id);
      }
    });
    if (updated > 0) {
      saveVocab();
      savedIds.forEach(notifyWordGuideSaved);
    }
    return { updated };
  }

  let wordGuideModalState = null;
  let wordGuideEscBound = false;
  const isWordGuideOpen = () => !!document.getElementById('wordGuideModal');
  function closeWordMemoryModal() {
    if (wordGuideModalState && wordGuideModalState.timer) clearInterval(wordGuideModalState.timer);
    if (wordGuideModalState) wordGuideModalState.closed = true;
    wordGuideModalState = null;
    const el = document.getElementById('wordGuideModal');
    if (el) el.remove();
  }
  function onWordGuideEsc(ev) {
    if (ev.key === 'Escape' && document.getElementById('wordGuideModal')) {
      ev.preventDefault();
      closeWordMemoryModal();
    }
  }
  function openWordMemoryModal(wordId, opts) {
    const o = opts || {};
    const cur = V.find(x => x.id === wordId);
    if (!cur) return;
    closeWordMemoryModal();

    const st = {
      wordId,
      step: C.hasWordMemoryGuide(cur) && !o.force ? 'ready' : 'loading',
      errMsg: '',
      errOut: false,
      startedAt: 0,
      timer: null,
      closed: false,
    };
    wordGuideModalState = st;

    const wrap = document.createElement('div');
    wrap.id = 'wordGuideModal';
    wrap.className = 'rm-modal-backdrop';
    document.body.appendChild(wrap);
    if (!wordGuideEscBound) {
      wordGuideEscBound = true;
      window.addEventListener('keydown', onWordGuideEsc);
    }

    function stopTimer() {
      if (st.timer) { clearInterval(st.timer); st.timer = null; }
    }

    function render() {
      if (st.closed) return;
      const w = V.find(x => x.id === wordId) || cur;
      let bodyHtml = '';
      if (st.step === 'loading') {
        const sec = st.startedAt ? Math.max(0, Math.round((Date.now() - st.startedAt) / 1000)) : 0;
        bodyHtml = `<div class="center-col" style="padding:24px 8px">
          <div class="spinner"></div>
          <p>AI đang soạn giải thích &amp; cách nhớ theo phiên âm Latin… <b id="wgEl">${sec}</b> giây</p>
          <p class="small muted">Soạn một lần rồi lưu luôn trong sổ từ để lần sau mở ra xem offline ngay.</p>
        </div>`;
      } else if (st.step === 'error') {
        bodyHtml = `<div class="explain bad" style="margin-top:0">
          <div class="verdict">${I('circle-alert')}${st.errOut ? 'Tài khoản Antigravity hết lượt' : 'AI chưa soạn được cách nhớ'}</div>
          <p>${esc(st.errMsg)}</p>
        </div>
        <div class="row" style="margin-top:14px">
          <button type="button" class="btn primary" data-wg="retry">${I('rotate-ccw')}Thử lại</button>
          <button type="button" class="btn ghost" data-wg="close">Đóng</button>
        </div>`;
      } else {
        bodyHtml = `
          ${renderWordMemoryDetailsHtml(w, { compact: false })}
          <div class="row" style="margin-top:16px">
            <span class="small muted">Đã lưu trong sổ từ · xem offline bất cứ lúc nào</span>
            <span class="spacer"></span>
            <button type="button" class="btn sm ghost" data-wg="regen">${I('rotate-ccw')}Soạn lại</button>
            <button type="button" class="btn sm primary" data-wg="close">Đóng</button>
          </div>`;
      }

      wrap.innerHTML = `<div class="card card-pad rm-modal wg-modal" role="dialog" aria-modal="true" aria-label="Giải thích và cách nhớ từ vựng">
        <div class="row" style="margin-bottom:8px">
          <span class="badge soft">${I('lightbulb')}Giải thích &amp; cách nhớ</span>
          ${w.box ? `<span class="badge boxb b${w.box}">Hộp ${w.box}</span>` : ''}
          ${w.pos ? `<span class="badge soft">${esc(C.normPos(w.pos))}</span>` : ''}
          <span class="spacer"></span>
          <button type="button" class="icon-btn" data-wg="close" aria-label="Đóng">${I('x')}</button>
        </div>
        <div class="wg-head">
          <button type="button" class="icon-btn" data-say="${esc(w.word)}" title="Nghe phát âm">${I('volume-2', 'i-lg')}</button>
          <div style="flex:1;min-width:0">
            <div class="row" style="gap:8px"><span class="wg-word">${esc(w.word)}</span>${w.ipa ? `<span class="muted">${esc(w.ipa)}</span>` : ''}</div>
            ${w.meaning ? `<div class="wg-meaning">${esc(w.meaning)}</div>` : ''}
          </div>
        </div>
        ${bodyHtml}
      </div>`;
    }

    async function load() {
      st.step = 'loading';
      st.errMsg = '';
      st.errOut = false;
      st.startedAt = Date.now();
      render();
      stopTimer();
      st.timer = setInterval(() => {
        const el = wrap.querySelector('#wgEl');
        if (el) el.textContent = String(Math.max(0, Math.round((Date.now() - st.startedAt) / 1000)));
      }, 1000);
      try {
        await fetchAndSaveWordGuide(wordId);
        stopTimer();
        if (st.closed) return;
        st.step = 'ready';
        render();
      } catch (e) {
        stopTimer();
        if (st.closed) return;
        st.errOut = e && e.code === 'het_luot';
        st.errMsg = st.errOut
          ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản trong Antigravity rồi bấm Thử lại.'
          : (e && e.message) || 'Lỗi không rõ';
        st.step = 'error';
        render();
      }
    }

    wrap.addEventListener('click', ev => {
      if (ev.target === wrap) { closeWordMemoryModal(); return; }
      const say = ev.target.closest('[data-say]');
      if (say) { speak(say.dataset.say); return; }
      const b = ev.target.closest('[data-wg]');
      if (!b) return;
      const act = b.dataset.wg;
      if (act === 'close') return closeWordMemoryModal();
      if (act === 'regen') return load();
      if (act === 'retry') {
        const pre = st.errOut ? api('/ai/retry', 'POST').catch(() => {}) : Promise.resolve();
        pre.then(() => load());
      }
    });

    render();
    if (st.step === 'loading') load();
  }

  let wordGuideDelegateBound = false;
  function initWordGuideDelegate() {
    if (wordGuideDelegateBound) return;
    wordGuideDelegateBound = true;
    document.addEventListener('click', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-word-guide]') : null;
      if (!btn || btn.closest('#wordGuideModal')) return;
      ev.preventDefault();
      ev.stopPropagation();
      const wid = btn.dataset.wordGuide;
      if (wid) openWordMemoryModal(wid);
    });
  }

  function viewVocab() {
    const k = today();
    const qTab = routeQuery().get('tab');
    let tab = qTab === 'moi' ? 'new' : 'review';
    S.vocabTab = tab;
    let showImport = false, importBusy = false, importFileObj = null, importAlbumText = '';
    // Kho album mở sẵn ở nhóm album đề tài (WORDLISTS.topicGroup); albLevel/albTopic chỉ lọc trong nhóm đó.
    let albGroup = (WORDLISTS && WORDLISTS.topicGroup) || 'Đề tài B1–C2', albLevel = '', albTopic = '', albSearch = '', albLimit = 24, catalogOpen = true;
    let reviewQ = '', newQ = '', newAlbFilter = '';
    // Sổ từ: lọc theo hộp ('' | 'due' | '1'..'5') và trang hiện tại của từng danh sách
    const WORDS_PER_PAGE = 50;
    let reviewBox = '', reviewPage = 1, newPage = 1;
    let bufCounts = { vocab_quiz: null, new_word_cards: null };
    let batchGuideBusy = false;
    let dead = false;
    const onGuideSaved = () => { if (!dead && tab === 'review') render(); };
    window.addEventListener('tram:word-guide-saved', onGuideSaved);
    onCleanup(() => { dead = true; window.removeEventListener('tram:word-guide-saved', onGuideSaved); });

    api('/buffer/warm', 'POST', { kinds: ['vocab_quiz'] }).catch(() => {});
    const selAlb0 = defaultNewAlbum();
    if (selAlb0 && selAlb0 !== '__all__' && C.newWordsList(V, selAlb0).length) {
      api('/buffer/warm', 'POST', { kinds: ['new_word_cards'], album: selAlb0 }).catch(() => {});
    }

    const games = [
      ['lat-the', 'layers', 'Lật thẻ', 'Xem từ, tự nhớ nghĩa rồi lật. Ôn đúng các từ đến hạn.', 'Không cần AI'],
      ['dau-nhanh', 'zap', 'Đấu nhanh 60 giây', 'Điền từ vào câu kiểu TOEIC Part 5. Đúng liên tiếp để nhân điểm.', 'AI soạn câu mới'],
      ['ghep-cap', 'shuffle', 'Ghép cặp', '6 từ, 6 nghĩa, ghép càng nhanh càng tốt. 3 ván.', 'Không cần AI'],
      ['nghe-go', 'headphones', 'Nghe rồi gõ', 'Máy đọc từ, bạn gõ lại cho đúng chính tả rồi tự kiểm có nhớ nghĩa không.', 'Không cần AI'],
      ['boss', 'swords', 'Boss từ khó', 'Những từ bạn sai nhiều nhất thành con boss. Đúng thì trừ máu, sai thì boss hồi máu.', 'Không cần AI'],
      ['dat-cau', 'pen-line', 'Đặt câu', 'Viết một câu tiếng Anh với từ đến hạn, AI chấm và sửa. Luyện luôn Writing Q1–5.', 'AI chấm câu'],
    ];

    function refreshBufferText() {
      const qEl = $('[data-qcount]');
      if (qEl && bufCounts.vocab_quiz) qEl.textContent = bufCounts.vocab_quiz.count + ' câu AI sẵn' + (bufCounts.vocab_quiz.pending ? ' · đang soạn thêm' : '');
      const nEl = $('[data-ncount]');
      if (nEl && bufCounts.new_word_cards) nEl.textContent = bufCounts.new_word_cards.count + ' thẻ AI sẵn' + (bufCounts.new_word_cards.pending ? ' · đang soạn thêm' : '');
    }

    function renderImportPanel() {
      if (!showImport) return '';
      return `<div class="card card-pad import-box" id="importBox">
        <div class="row" style="margin-bottom:8px"><b>${I('file-text')}Nhập file từ mới (JSON / CSV)</b><span class="spacer"></span><button class="btn sm ghost" data-act="toggle-import">${I('x')}Đóng</button></div>
        <p class="small muted" style="margin:0 0 12px">Hỗ trợ file JSON (dạng <code>[{album, source, words:[...]}]</code>, mảng từ, hoặc mảng object <code>{word, meaning}</code>) và CSV (1 cột từ hoặc có cột <code>word, meaning, pos, ipa, album</code>). Từ nhập vào có trạng thái <b>từ mới</b>, tự bỏ qua từ đã có trong sổ.</p>
        <div class="row">
          <input class="input" type="file" id="importFile" accept=".json,.csv,.txt" style="flex:2;min-width:210px;padding-top:7px">
          <input class="input" id="importAlbum" placeholder="Tên album (bỏ trống sẽ lấy theo tên file)" value="${esc(importAlbumText)}" style="flex:2;min-width:190px">
          <button class="btn primary" data-act="do-import" ${importBusy ? 'disabled' : ''}>${I('plus')}${importBusy ? 'Đang nhập…' : 'Nhập vào sổ từ mới'}</button>
        </div>
        ${importFileObj ? `<div class="small muted" style="margin-top:6px">Đã chọn: <b>${esc(importFileObj.name)}</b> (${Math.max(1, Math.round(importFileObj.size / 1024))} KB)</div>` : ''}
      </div>`;
    }

    // Thanh chia trang cho sổ từ: kind 'w' (đang ôn) hoặc 'n' (từ mới).
    function pagerHtml(pg, kind) {
      if (pg.pages <= 1) return pg.total ? `<div class="word-pager small muted">${pg.total} từ</div>` : '';
      return `<div class="word-pager">
        <button type="button" class="btn sm" data-${kind}page="prev" ${pg.page <= 1 ? 'disabled' : ''}>‹ Trước</button>
        <span class="small muted">Trang <b>${pg.page}</b>/${pg.pages} · từ ${pg.from}–${pg.to} / ${pg.total}</span>
        <button type="button" class="btn sm" data-${kind}page="next" ${pg.page >= pg.pages ? 'disabled' : ''}>Sau ›</button>
      </div>`;
    }
    const boxSelHtml = w => {
      const b = w.box || 1;
      return `<select class="box-sel b${b}" data-box-for="${esc(w.id)}" title="Đổi hộp (hộp 1 ôn ngay hôm nay, hộp cao hơn ôn thưa hơn)" aria-label="Hộp của ${esc(w.word)}">${[1, 2, 3, 4, 5].map(x => `<option value="${x}" ${x === b ? 'selected' : ''}>Hộp ${x}</option>`).join('')}</select>`;
    };

    function renderReviewWordList() {
      const el = $('#wordList');
      if (!el) return;
      const n = String(reviewQ || '').toLowerCase().trim();
      const list = C.learnedWords(V)
        .filter(w => C.wordBoxFilter(w, reviewBox, k))
        .filter(w => !n || w.word.toLowerCase().includes(n) || String(w.meaning || '').toLowerCase().includes(n) || String(w.album || '').toLowerCase().includes(n) || albumTitleOf(w.album).toLowerCase().includes(n));
      const pg = C.pageList(list, reviewPage, WORDS_PER_PAGE);
      reviewPage = pg.page;
      el.innerHTML = pg.items.length
        ? pagerHtml(pg, 'w') + pg.items.map(w => `<div class="list-row word-row"><button class="icon-btn" data-say="${esc(w.word)}" title="Nghe">${I('volume-2')}</button><div class="title"><b>${esc(w.word)} <span class="muted small">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</span>${w.phonetic_vi ? ` <span class="wg-inline-phon" title="Đọc chữ Latin">${esc(w.phonetic_vi)}</span>` : ''}${w.album ? ` <span class="badge soft">${esc(albumTitleOf(w.album))}</span>` : ''}${w.status === 'known' ? ' <span class="badge ok">đã biết</span>' : ''}</b><span>${esc(w.meaning || (w.status === 'known' ? 'Đã đánh dấu biết sẵn' : ''))}${w.pending ? ' · <i>AI đang điền…</i>' : ''}</span></div>${boxSelHtml(w)}<span class="small muted hide-sm due">${w.due <= k ? 'đến hạn' : 'ôn ' + viDate(w.due).slice(0, 5)}</span><button type="button" class="icon-btn wg-row-btn${C.hasWordMemoryGuide(w) ? ' has-guide' : ''}" data-word-guide="${esc(w.id)}" title="${C.hasWordMemoryGuide(w) ? 'Xem giải thích & cách nhớ (đã lưu)' : 'Soạn giải thích & cách nhớ (ưu tiên phiên âm & gốc Latin)'}">${I('lightbulb')}</button><button class="icon-btn" data-del="${esc(w.id)}" title="Xóa">${I('trash-2')}</button></div>`).join('') + pagerHtml(pg, 'w')
        : '<div class="empty">Không có từ đang ôn nào khớp.</div>';
    }

    function renderNewWordList() {
      const el = $('#newWordList');
      if (!el) return;
      const n = String(newQ || '').toLowerCase().trim();
      const list = C.newWordsList(V, newAlbFilter || '__all__').filter(w => !n || w.word.toLowerCase().includes(n) || String(w.meaning || '').toLowerCase().includes(n) || String(w.album || '').toLowerCase().includes(n) || albumTitleOf(w.album).toLowerCase().includes(n));
      const pg = C.pageList(list, newPage, WORDS_PER_PAGE);
      newPage = pg.page;
      el.innerHTML = pg.items.length
        ? pagerHtml(pg, 'n') + pg.items.map(w => `<div class="list-row word-row"><button class="icon-btn" data-say="${esc(w.word)}" title="Nghe">${I('volume-2')}</button><div class="title"><b>${esc(w.word)}${w.wantLearn ? ' <span class="badge ok">chọn học</span>' : ''}${w.album ? ` <span class="badge soft">${esc(albumTitleOf(w.album))}</span>` : ' <span class="badge soft">chưa phân album</span>'}</b><span>${esc(w.meaning || 'Chưa học — AI sẽ soạn nghĩa, mẹo nhớ và ví dụ khi vào lượt học')}</span></div><button class="btn sm ghost" data-known="${esc(w.id)}" title="Chuyển thẳng hộp 4, không tính hạn mức ngày">Đã biết</button><button class="icon-btn" data-del="${esc(w.id)}" title="Xóa">${I('trash-2')}</button></div>`).join('') + pagerHtml(pg, 'n')
        : '<div class="empty">Chưa có từ mới nào chờ học trong bộ lọc này. Hãy chọn và nhập một album ở phía trên!</div>';
    }
    // Thêm từ (addWord) vẽ lại sổ bằng hàm của trang này để giữ bộ lọc hộp và trang đang xem
    const refreshHook = () => renderReviewWordList();
    wordListRefresh = refreshHook;
    onCleanup(() => { if (wordListRefresh === refreshHook) wordListRefresh = null; });

    function renderAlbumCards() {
      const box = $('#albumGridBox');
      if (!box || !WORDLISTS) return;
      const ns = C.newVocabStats(V, ensureDay(), SET.dailyNewWords);
      const selAlb = defaultNewAlbum();
      const catalogAlbums = WORDLISTS.albums || [];
      const catNames = new Set(catalogAlbums.map(a => a.album));
      // Gộp thêm các album tùy chỉnh đã nhập từ file hoặc từ study-plan (không có trong catalog gốc)
      const customAlbums = ns.albums.filter(a => a.album && !catNames.has(a.album)).map(a => ({
        album: a.album,
        group: 'Đã nhập',
        // Album đề tài cũ (tên "B1 · … · phần 1/2") không còn trong kho sau khi dựng lại: vẫn học tiếp được các từ chờ học.
        source: /^(A1|A2|B1|B2|C1|C2) · /.test(a.album) ? 'Album đề tài bản cũ' : 'Tự nhập',
        count: a.total,
        inVocab: a.total,
        newCount: a.pending,
        wantLearnCount: a.wantLearn,
        learnedCount: a.learned,
        knownCount: a.known,
        custom: true,
      }));
      const allAlbums = customAlbums.concat(catalogAlbums);
      const q = C.stripDiacritics(albSearch).trim();
      const topicGroup = WORDLISTS.topicGroup || 'Đề tài B1–C2';
      const filtered = allAlbums.filter(a => {
        if (albGroup === 'Đã nhập' && !(a.inVocab > 0 || a.custom)) return false;
        if (albGroup !== 'Tất cả' && albGroup !== 'Đã nhập' && a.group !== albGroup) return false;
        if (albGroup === topicGroup && albLevel && a.level !== albLevel) return false;
        if (albGroup === topicGroup && albTopic && a.topic !== albTopic) return false;
        if (q) {
          const hay = C.stripDiacritics(a.album + ' ' + (a.title || '') + ' ' + (a.topicVi || '') + ' ' + a.source + ' ' + a.group);
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const shown = filtered.slice(0, albLimit);
      box.innerHTML = (shown.length ? `<div class="grid cols-2 album-grid">${shown.map(a => {
        const st = C.albumStatusInfo(a);
        const done = st.done;
        const pct = a.count ? Math.round((100 * done) / a.count) : 0;
        const active = selAlb === a.album;
        const mixText = albumMixText(a);
        return `<div class="card album-card ${active ? 'active' : ''}">
          <div class="album-head">
            <div><b>${esc(a.title || albumTitleOf(a.album))}</b><div class="small muted">${a.count} từ · ${esc(a.source || a.group)}${mixText ? ' · ' + esc(mixText) : ''}</div></div>
            <span class="badge ${st.cls}">${esc(st.badge)}</span>
          </div>
          ${a.inVocab > 0 ? `<div class="progress thin"><i style="width:${pct}%"></i></div><div class="small muted">${done}/${a.count} đã xong${a.inVocab < a.count ? ' · ' + a.inVocab + '/' + a.count + ' trong sổ' : ''}${a.wantLearnCount ? ' · <b>' + a.wantLearnCount + ' chọn học</b>' : ''}${a.knownCount ? ' · ' + a.knownCount + ' đã biết' : ''}${a.elsewhereCount ? ' · ' + a.elsewhereCount + ' từ đang chờ ở album khác' : ''}</div>` : `<div class="small muted">Nhấn Học ngay hoặc Lướt nhanh sẽ tự nhập album vào sổ từ mới (bỏ qua từ đã có).</div>`}
          <div class="row album-acts">
            <button class="btn sm primary" data-learn-album="${esc(a.album)}" data-src="${esc(a.source || '')}">${I('sparkles')}Học ngay</button>
            <button class="btn sm" data-skim-album="${esc(a.album)}" data-src="${esc(a.source || '')}">${I('eye')}Lướt nhanh</button>
            ${st.needsImport ? `<button class="btn sm ghost" data-import-album="${esc(a.album)}" data-src="${esc(a.source || '')}">${I('plus')}${esc(st.importLabel)}</button>` : `<button class="btn sm ghost" data-pick-album="${esc(a.album)}">${active ? 'Đang chọn' : 'Chọn'}</button>`}
          </div>
        </div>`;
      }).join('')}</div>` : '<div class="card card-pad empty">Không có album nào khớp bộ lọc.</div>') +
        (filtered.length > shown.length ? `<div class="center" style="margin-top:12px"><button class="btn" data-act="more-albums">Xem thêm (${filtered.length - shown.length} album nữa)</button></div>` : '');
    }

    function renderCatalogBox() {
      const box = $('#albumCatalog');
      if (!box) return;
      if (!WORDLISTS) {
        box.innerHTML = '<div class="card card-pad small muted">Đang tải danh sách album…</div>';
        return;
      }
      const groups = ['Tất cả', 'Đã nhập'].concat(WORDLISTS.groups || []);
      if (!groups.includes(albGroup)) albGroup = 'Tất cả';
      const topicGroup = WORDLISTS.topicGroup || 'Đề tài B1–C2';
      const topics = WORDLISTS.topics || [];
      const levels = (WORDLISTS.levels && WORDLISTS.levels.length) ? WORDLISTS.levels : ['B1', 'B2'];
      const multiSrc = (WORDLISTS.topicSources || []).length > 1;
      const topicBar = albGroup === topicGroup && topics.length ? `
          <div class="row album-topic-bar" style="margin-top:8px;gap:8px">
            <div class="seg" id="albLevelSeg">${[['', 'Mọi mức']].concat(levels.map(l => [l, l])).map(([v, label]) => `<button class="${albLevel === v ? 'on' : ''}" data-alevel="${v}">${label}</button>`).join('')}</div>
            <div class="select" style="flex:1;min-width:200px"><select id="albTopic" style="width:100%"><option value="">Mọi đề tài (${topics.length})</option>${topics.map(t => `<option value="${esc(t.id)}" ${albTopic === t.id ? 'selected' : ''}>${esc(t.vi)}</option>`).join('')}</select></div>
          </div>
          <div class="small muted" style="margin-top:6px">Mỗi album tối đa 60 từ cùng một đề tài và một mức${multiSrc ? ' (mức cao hơn giữa CEFR-J và Oxford 5000; từ mới C1/C2 theo Octanove)' : ' (CEFR-J)'}. Phần 1 là những từ hay gặp nhất. Bấm <b>Lướt nhanh</b> để gạt nhanh từ đã biết.</div>` : '';
      box.innerHTML = `
        <div class="card toolbar album-toolbar" style="flex-wrap:wrap">
          <div class="seg" id="albGroupSeg">${groups.map(g => `<button class="${albGroup === g ? 'on' : ''}" data-agroup="${esc(g)}">${esc(g)}${WORDLISTS.groupCounts && WORDLISTS.groupCounts[g] ? ' (' + WORDLISTS.groupCounts[g] + ')' : ''}</button>`).join('')}</div>
          <input class="input sm-input" id="albSearch" placeholder="Tìm album hoặc đề tài…" value="${esc(albSearch)}" style="flex:1;min-width:170px">
          ${topicBar}
        </div>
        <div id="albumGridBox"></div>`;
      renderAlbumCards();
    }

    function render() {
      const vs = C.vocabStats(V, k);
      const ns = C.newVocabStats(V, ensureDay(), SET.dailyNewWords);
      const maxBox = Math.max(1, ...vs.boxes.slice(1));
      const selAlb = defaultNewAlbum();
      const selPending = selAlb ? C.newWordsList(V, selAlb) : [];
      const selWant = selPending.filter(w => w.wantLearn).length;
      const dailyTarget = ns.quota.remaining > 0 ? ns.quota.remaining : ns.quota.limit;

      let body = '';
      if (tab === 'review') {
        const missingGuides = C.pickWords(C.learnedWords(V).filter(w => !C.hasWordMemoryGuide(w)), k, 5);
        body = `
          <div class="section-title" style="margin-top:16px">${I('swords')}Game ôn tập <span class="spacer"></span><span class="small muted">${vs.due} từ đến hạn · chỉ lấy từ đang ôn</span></div>
          <div class="grid cols-2">${games.map(g => `<a class="card game-card" href="#/tu-vung/${g[0]}"><span class="gicon">${I(g[1], 'i-lg')}</span><div><b>${g[2]}</b><p>${g[3]}</p><span class="badge soft">${g[4]}</span>${g[0] === 'dau-nhanh' ? ' <span class="badge soft" data-qcount>…</span>' : ''}</div></a>`).join('')}</div>
          <div class="grid cols-3" style="margin-top:14px">
            <div class="card stat"><div class="k">${I('book-open')}Đang ôn</div><div class="v">${vs.total}</div><div class="s">Từ sheet + từ mới đã học (không tính từ mới chưa học)</div></div>
            <div class="card stat"><div class="k">${I('clock')}Đến hạn hôm nay</div><div class="v">${vs.due}</div><div class="s">Ưu tiên ôn trong cả 6 game</div></div>
            <div class="card stat"><div class="k">${I('trophy')}Đã thuộc (hộp 4–5)</div><div class="v">${vs.mastered}</div>
              <div class="boxes">${[1, 2, 3, 4, 5].map(b => `<div title="Hộp ${b}: ${vs.boxes[b]} từ"><i class="b${b}" style="height:${Math.max(4, Math.round((40 * vs.boxes[b]) / maxBox))}px"></i><span>${b}</span></div>`).join('')}</div></div>
          </div>
          <div class="section-title">${I('plus')}Thêm từ vào sổ ôn</div>
          <div class="card card-pad"><form class="row" id="addForm"><input class="input" name="word" placeholder="Từ hoặc cụm từ tiếng Anh" required style="flex:2;min-width:180px"><input class="input" name="hint" placeholder="Nghĩa (không bắt buộc)" style="flex:2;min-width:160px"><button class="btn primary">${I('sparkles')}Thêm, AI điền giúp</button></form>
            <div class="small muted" style="margin-top:8px">AI tự điền phiên âm (IPA + đọc Latin), từ loại, nghĩa, giải thích + mẹo nhớ và 2 câu ví dụ. Từ thêm ở đây vào ngay hộp 1 để ôn hôm nay.</div></div>
          <div class="section-title">${I('book-open')}Sổ từ đang ôn (${vs.total}) <span class="spacer"></span>
            <div class="row">
              ${missingGuides.length ? `<button type="button" class="btn sm" data-act="batch-word-guide" ${batchGuideBusy ? 'disabled' : ''}>${I('lightbulb')}${batchGuideBusy ? 'Đang soạn ' + missingGuides.length + ' từ…' : 'Soạn cách nhớ ' + missingGuides.length + ' từ đến hạn'}</button>` : ''}
              <div class="select"><select id="boxFilter" aria-label="Lọc theo hộp"><option value="" ${reviewBox === '' ? 'selected' : ''}>Mọi hộp (${vs.total})</option><option value="due" ${reviewBox === 'due' ? 'selected' : ''}>Đến hạn hôm nay (${vs.due})</option>${[1, 2, 3, 4, 5].map(b => `<option value="${b}" ${reviewBox === String(b) ? 'selected' : ''}>Hộp ${b} (${vs.boxes[b]})</option>`).join('')}</select></div>
              <input class="input sm-input" id="q" placeholder="Tìm từ, nghĩa hoặc album…" value="${esc(reviewQ)}">
            </div>
          </div>
          <p class="small muted" style="margin:-6px 0 8px">Thấy từ nằm sai hộp thì chọn lại hộp ở cột "Hộp": hộp 1 ôn ngay hôm nay, hộp 2–5 ôn lại sau 2, 4, 8, 16 ngày.</p>
          <div class="card" id="wordList"></div>`;
      } else {
        const importedAlbumOpts = ns.albums.filter(a => a.pending > 0);
        body = `
          <div class="grid cols-3">
            <div class="card stat"><div class="k">${I('graduation-cap')}Từ mới hôm nay</div><div class="v">${ns.quota.learned} <small>/ ${ns.quota.limit}</small></div><div class="s">${ns.quota.remaining > 0 ? 'Còn ' + ns.quota.remaining + ' từ theo hạn mức · ' : 'Đạt mục tiêu hôm nay! · '}<a href="#/cai-dat" style="text-decoration:underline">Đổi trong Cài đặt</a></div></div>
            <div class="card stat"><div class="k">${I('sparkles')}Từ mới chờ học</div><div class="v">${ns.pending}</div><div class="s">${ns.wantLearn ? ns.wantLearn + ' từ đã đánh dấu Học từ này' : 'Tách riêng khỏi các game ôn tập'}</div></div>
            <div class="card stat"><div class="k">${I('circle-check-big')}Đã qua từ kho mới</div><div class="v">${ns.learnedFromAlbums + ns.knownCount}</div><div class="s">${ns.learnedFromAlbums} đã học · ${ns.knownCount} đã biết sẵn (hộp 4)</div></div>
          </div>
          <div class="card card-pad new-hero">
            <div class="new-hero-main">
              <div class="eyebrow">${I('sparkles')}Luồng học 4 bước · Gặp từ → Đoán nghĩa → Lật thẻ mẹo nhớ → Kiểm tra ngay</div>
              <h3 style="margin:0 0 4px">Album đang chọn: ${esc(albumDisplayName(selAlb))}</h3>
              <p class="small muted" style="margin:0">
                ${selPending.length ? `Còn <b>${selPending.length}</b> từ chờ học${selWant ? ' (<b>' + selWant + '</b> từ đã chọn ở Lướt nhanh)' : ''}. Xong lượt ôn trộn lẫn, từ vào hộp 1 và hẹn ôn ngày mai.` : 'Mở Kho album bên dưới để chọn album theo đề tài (B1–C2) hoặc kho TOEIC muốn học.'}
                <span class="badge soft" data-ncount style="margin-left:6px">…</span>
              </p>
            </div>
            <div class="row">
              <button class="btn primary" data-act="go-learn">${I('play')}Học từ mới${selPending.length ? ' (' + Math.min(dailyTarget, selPending.length) + ' từ)' : ''}</button>
              <button class="btn" data-act="go-skim">${I('eye')}Lướt nhanh album</button>
            </div>
          </div>
          <div class="section-title">${I('list-checks')}Từ mới đang chờ học trong sổ (${ns.pending}) <span class="spacer"></span>
            <div class="row">
              ${importedAlbumOpts.length ? `<div class="select"><select id="newAlbFilter"><option value="">Tất cả album (${ns.pending})</option>${importedAlbumOpts.map(a => `<option value="${esc(a.key)}" ${newAlbFilter === a.key ? 'selected' : ''}>${esc(a.album ? albumTitleOf(a.album) : 'Chưa phân album')} (${a.pending})</option>`).join('')}</select></div>` : ''}
              <input class="input sm-input" id="nq" placeholder="Tìm từ mới…" value="${esc(newQ)}">
            </div>
          </div>
          <div class="card" id="newWordList"></div>
          <details class="card card-pad album-catalog-details" id="albumCatalogDetails" ${catalogOpen ? 'open' : ''} style="margin-top:20px">
            <summary class="today-details-sum">
              <span class="row" style="gap:8px;flex:1;min-width:0">${I('layers')}<b>Kho album</b><span class="small muted">${WORDLISTS ? ((WORDLISTS.groupCounts && WORDLISTS.groupCounts[WORDLISTS.topicGroup]) ? WORDLISTS.groupCounts[WORDLISTS.topicGroup] + ' album theo đề tài ' + (WORDLISTS.levels && WORDLISTS.levels.length ? WORDLISTS.levels[0] + '–' + WORDLISTS.levels[WORDLISTS.levels.length - 1] : 'B1–B2') + ' · ' : '') + 'tổng ' + WORDLISTS.totalAlbums + ' album · ' + WORDLISTS.totalWords.toLocaleString('vi-VN') + ' từ' : 'Đang tải danh sách album…'}</span></span>
              <span class="small muted">Mở / thu gọn</span>
            </summary>
            <div id="albumCatalog" style="margin-top:14px"></div>
          </details>
          ${renderWordlistAttribution(WORDLISTS && WORDLISTS.usingSample)}`;
      }

      view.innerHTML = page(`
        ${head('Từ vựng', 'Tách rõ từ Đang ôn (lặp lại ngắt quãng 5 hộp) và kho Từ mới (album theo đề tài B1–C2, TOEIC, học thuật) với luồng học 4 bước giúp nhớ lâu.', 'TOEIC S&W')}
        ${renderTodayHereCard('vocab')}
        <div class="row vocab-tabs-bar">
          <div class="seg">
            <button class="${tab === 'review' ? 'on' : ''}" data-vtab="review">${I('layers')}Đang ôn (${vs.total})</button>
            <button class="${tab === 'new' ? 'on' : ''}" data-vtab="new">${I('sparkles')}Từ mới (theo đề tài)${ns.pending ? ' · ' + ns.pending : ''}</button>
          </div>
          <span class="spacer"></span>
          <button class="btn sm" data-act="toggle-import">${I('file-text')}Nhập file từ mới (JSON/CSV)</button>
        </div>
        ${renderImportPanel()}
        ${body}`);

      if (tab === 'review') {
        renderReviewWordList();
        const form = $('#addForm');
        if (form) form.onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); addWord(String(f.get('word')).trim(), String(f.get('hint')).trim()); e.target.reset(); };
      } else {
        const det = $('#albumCatalogDetails');
        if (det) det.addEventListener('toggle', () => { catalogOpen = det.open; });
        renderCatalogBox();
        renderNewWordList();
      }
      refreshBufferText();
    }

    render();
    api('/buffer/status').then(st => {
      if (dead) return;
      bufCounts = st || {};
      refreshBufferText();
    }).catch(() => {});
    loadWordlists(true).then(() => {
      if (dead) return;
      if (tab === 'new') render();
    }).catch(() => {});

    view.oninput = e => {
      if (e.target.id === 'q') { reviewQ = e.target.value; reviewPage = 1; renderReviewWordList(); }
      if (e.target.id === 'nq') { newQ = e.target.value; newPage = 1; renderNewWordList(); }
      if (e.target.id === 'albSearch') { albSearch = e.target.value; albLimit = 24; renderAlbumCards(); }
      if (e.target.id === 'importAlbum') importAlbumText = e.target.value;
    };
    view.onchange = e => {
      if (e.target.id === 'importFile') {
        importFileObj = e.target.files && e.target.files[0] ? e.target.files[0] : null;
        render();
      }
      if (e.target.id === 'newAlbFilter') {
        newAlbFilter = e.target.value;
        newPage = 1;
        renderNewWordList();
      }
      if (e.target.id === 'boxFilter') {
        reviewBox = e.target.value;
        reviewPage = 1;
        renderReviewWordList();
      }
      const boxSel = e.target.closest('[data-box-for]');
      if (boxSel) {
        const idx = V.findIndex(x => x.id === boxSel.dataset.boxFor);
        if (idx < 0) return;
        const before = V[idx];
        V[idx] = C.setWordBox(before, Number(boxSel.value), k);
        saveVocab();
        toast('Đã chuyển "' + before.word + '" sang hộp ' + V[idx].box + (V[idx].due <= k ? ', ôn ngay hôm nay' : ', ôn lại ngày ' + viDate(V[idx].due).slice(0, 5)), 'ok');
        renderSidebar(routeKey());
        render(); // cập nhật số từng hộp, số đến hạn; giữ nguyên bộ lọc và trang
        return;
      }
      if (e.target.id === 'albTopic') {
        albTopic = e.target.value;
        albLimit = 24;
        renderAlbumCards();
      }
    };
    view.onclick = async e => {
      const vt = e.target.closest('[data-vtab]');
      if (vt) {
        tab = vt.dataset.vtab;
        S.vocabTab = tab; save();
        render();
        if (tab === 'new' && !WORDLISTS) loadWordlists(true).then(() => { if (!dead && tab === 'new') render(); }).catch(() => {});
        return;
      }
      // Chuyển trang sổ từ; nút ở cuối danh sách thì cuộn lên đầu danh sách
      const wp = e.target.closest('[data-wpage]');
      const np = e.target.closest('[data-npage]');
      if (wp || np) {
        const step = (wp || np).dataset[wp ? 'wpage' : 'npage'] === 'next' ? 1 : -1;
        if (wp) { reviewPage += step; renderReviewWordList(); } else { newPage += step; renderNewWordList(); }
        const box = $(wp ? '#wordList' : '#newWordList');
        if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' });
        return;
      }
      const ag = e.target.closest('[data-agroup]');
      if (ag) {
        albGroup = ag.dataset.agroup;
        albLimit = 24;
        return renderCatalogBox();
      }
      const al = e.target.closest('[data-alevel]');
      if (al) {
        albLevel = al.dataset.alevel;
        albLimit = 24;
        $$('#albLevelSeg button').forEach(b => b.classList.toggle('on', b.dataset.alevel === albLevel));
        return renderAlbumCards();
      }
      const say = e.target.closest('[data-say]');
      if (say) return speak(say.dataset.say);
      const del = e.target.closest('[data-del]');
      if (del && confirm('Xóa từ này khỏi sổ?')) {
        V = V.filter(w => w.id !== del.dataset.del);
        saveVocab();
        renderSidebar(routeKey());
        return render();
      }
      const kn = e.target.closest('[data-known]');
      if (kn) {
        const idx = V.findIndex(w => w.id === kn.dataset.known);
        if (idx >= 0) {
          const w = V[idx];
          V[idx] = C.markWordKnown(w, today());
          saveVocab();
          toast('Đã chuyển "' + w.word + '" vào hộp 4 (không tính hạn mức ngày)', 'ok');
          WORDLISTS = null;
          loadWordlists(true).then(() => { if (!dead) render(); }).catch(() => { if (!dead) render(); });
        }
        return;
      }
      const imp = e.target.closest('[data-import-album]');
      if (imp) {
        const alb = imp.dataset.importAlbum;
        const src = imp.dataset.src || '';
        imp.disabled = true;
        try {
          const r = await importAlbumByName(alb, src);
          S.newWordAlbum = alb; save();
          toast('Đã nhập album "' + albumTitleOf(alb) + '": thêm ' + r.added + ' từ mới' + (r.skipped ? ' (bỏ qua ' + r.skipped + ' từ đã có)' : ''), 'ok');
          await loadWordlists(true);
          if (!dead) render();
        } catch (err) {
          toast('Không nhập được album: ' + err.message, 'bad');
          imp.disabled = false;
        }
        return;
      }
      const pick = e.target.closest('[data-pick-album]');
      if (pick) {
        S.newWordAlbum = pick.dataset.pickAlbum;
        save();
        api('/buffer/warm', 'POST', { kinds: ['new_word_cards'], album: S.newWordAlbum }).catch(() => {});
        toast('Đã chọn album "' + albumTitleOf(S.newWordAlbum) + '"', 'ok');
        return render();
      }
      const lrn = e.target.closest('[data-learn-album]');
      if (lrn) {
        const alb = lrn.dataset.learnAlbum;
        const src = lrn.dataset.src || '';
        lrn.disabled = true;
        try {
          const existingNew = C.newWordsList(V, alb).length;
          if (!existingNew) {
            const r = await importAlbumByName(alb, src);
            if (r.added > 0) toast('Đã nhập ' + r.added + ' từ mới từ "' + alb + '"', 'ok');
          }
          S.newWordAlbum = alb; save();
          location.hash = '#/tu-vung/hoc-moi?album=' + encodeURIComponent(alb);
        } catch (err) {
          toast('Lỗi: ' + err.message, 'bad');
          lrn.disabled = false;
        }
        return;
      }
      const skm = e.target.closest('[data-skim-album]');
      if (skm) {
        const alb = skm.dataset.skimAlbum;
        const src = skm.dataset.src || '';
        skm.disabled = true;
        try {
          const existingNew = C.newWordsList(V, alb).length;
          if (!existingNew) {
            const r = await importAlbumByName(alb, src);
            if (r.added > 0) toast('Đã nhập ' + r.added + ' từ mới từ "' + alb + '"', 'ok');
          }
          S.newWordAlbum = alb; save();
          location.hash = '#/tu-vung/luot-nhanh?album=' + encodeURIComponent(alb);
        } catch (err) {
          toast('Lỗi: ' + err.message, 'bad');
          skm.disabled = false;
        }
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.dataset.act;
      if (a === 'batch-word-guide') {
        if (batchGuideBusy) return;
        const targets = C.pickWords(C.learnedWords(V).filter(w => !C.hasWordMemoryGuide(w)), k, 5);
        if (!targets.length) return toast('Các từ đang ôn đều đã có cách nhớ rồi!', 'ok');
        batchGuideBusy = true; render();
        try {
          const r = await prefillWordMemoryBatch(targets);
          batchGuideBusy = false;
          toast('Đã lưu giải thích & cách nhớ (Latin) cho ' + r.updated + ' từ', 'ok');
          if (!dead) render();
        } catch (err) {
          batchGuideBusy = false;
          toast('AI chưa soạn được: ' + err.message, 'bad');
          if (!dead) render();
        }
        return;
      }
      if (a === 'toggle-import') { showImport = !showImport; return render(); }
      if (a === 'more-albums') { albLimit += 24; return renderAlbumCards(); }
      if (a === 'go-learn') {
        const alb = defaultNewAlbum();
        if (alb && alb !== '__all__' && !C.newWordsList(V, alb).length && WORDLISTS && (WORDLISTS.albums || []).some(x => x.album === alb)) {
          try { await importAlbumByName(alb); } catch (err) { return toast('Không nhập được album: ' + err.message, 'bad'); }
        }
        location.hash = '#/tu-vung/hoc-moi' + (alb ? '?album=' + encodeURIComponent(alb) : '');
        return;
      }
      if (a === 'go-skim') {
        const alb = defaultNewAlbum();
        if (alb && alb !== '__all__' && !C.newWordsList(V, alb).length && WORDLISTS && (WORDLISTS.albums || []).some(x => x.album === alb)) {
          try { await importAlbumByName(alb); } catch (err) { return toast('Không nhập được album: ' + err.message, 'bad'); }
        }
        location.hash = '#/tu-vung/luot-nhanh' + (alb ? '?album=' + encodeURIComponent(alb) : '');
        return;
      }
      if (a === 'do-import') {
        if (!importFileObj) return toast('Hãy chọn một file JSON hoặc CSV trước đã', 'bad');
        importBusy = true; render();
        try {
          const content = await importFileObj.text();
          await flushVocabNow();
          const r = await api('/vocab/import-file', 'POST', {
            filename: importFileObj.name,
            content,
            album: importAlbumText.trim() || undefined,
          });
          if (typeof r.vocabRev === 'number') {
            SYNC.vocab.rev = r.vocabRev;
            SYNC.vocab.remoteRev = Math.max(SYNC.vocab.remoteRev || 0, r.vocabRev);
            broadcastSync({ type: 'saved', res: 'vocab', rev: r.vocabRev });
          }
          mergeAddedEntries(r.addedEntries);
          if (r.albums && r.albums[0]) S.newWordAlbum = r.albums[0];
          S.vocabTab = 'new'; tab = 'new'; save();
          WORDLISTS = null;
          showImport = false; importFileObj = null; importAlbumText = ''; importBusy = false;
          toast('Đã nhập ' + r.added + ' từ mới' + (r.skipped ? ' (bỏ qua ' + r.skipped + ' từ đã có)' : ''), 'ok');
          renderSidebar(routeKey());
          await loadWordlists(true).catch(() => {});
          if (!dead) render();
        } catch (err) {
          importBusy = false;
          toast('Nhập file thất bại: ' + err.message, 'bad');
          if (!dead) render();
        }
      }
    };
  }
  let wordListRefresh = null;   // trang Từ vựng đặt hàm vẽ sổ có phân trang và lọc hộp
  function renderWordList(q) {
    if (wordListRefresh) return wordListRefresh();
    const el = $('#wordList');
    if (!el) return;
    const n = String(q || '').toLowerCase().trim();
    const list = C.learnedWords(V).filter(w => !n || w.word.toLowerCase().includes(n) || String(w.meaning || '').toLowerCase().includes(n));
    const k = today();
    const shown = list.slice(0, 60);
    el.innerHTML = shown.length
      ? shown.map(w => `<div class="list-row word-row"><button class="icon-btn" data-say="${esc(w.word)}" title="Nghe">${I('volume-2')}</button><div class="title"><b>${esc(w.word)} <span class="muted small">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</span>${w.phonetic_vi ? ` <span class="wg-inline-phon" title="Đọc chữ Latin">${esc(w.phonetic_vi)}</span>` : ''}</b><span>${esc(w.meaning)}${w.pending ? ' · <i>AI đang điền…</i>' : ''}</span></div><span class="badge boxb b${w.box || 1}">Hộp ${w.box || 1}</span><span class="small muted hide-sm due">${w.due <= k ? 'đến hạn' : 'ôn ' + viDate(w.due).slice(0, 5)}</span><button type="button" class="icon-btn wg-row-btn${C.hasWordMemoryGuide(w) ? ' has-guide' : ''}" data-word-guide="${esc(w.id)}" title="${C.hasWordMemoryGuide(w) ? 'Xem giải thích & cách nhớ (đã lưu)' : 'Soạn giải thích & cách nhớ (ưu tiên phiên âm & gốc Latin)'}">${I('lightbulb')}</button><button class="icon-btn" data-del="${esc(w.id)}" title="Xóa">${I('trash-2')}</button></div>`).join('') +
        (list.length > 60 ? `<div class="empty small">Còn ${list.length - 60} từ nữa, gõ để tìm.</div>` : '')
      : '<div class="empty">Không có từ nào khớp.</div>';
  }
  async function addWord(word, hint, opts) {
    const clean = String(word || '').trim();
    if (!clean) return null;
    const o = opts || {};
    const existing = C.findInVocab(V, clean);
    if (existing) {
      if (!o.silent) toast('Từ "' + existing.word + '" đã có trong sổ (hộp ' + (existing.box || 1) + ')');
      return existing;
    }
    const k = today();
    const id = C.wordId(clean, '') + '_' + uid().slice(-5);
    const entry = {
      id, word: clean, ipa: '', pos: '', meaning: hint || '', examples: [],
      box: 1, due: k, n: 0, ok: 0, lapses: 0, added: k,
      src: o.src || 'me',
      pending: !o.prefill,
    };
    if (o.context) entry.context = o.context;
    if (o.status) entry.status = o.status;
    if (o.prefill) {
      Object.assign(entry, {
        word: o.prefill.word || clean,
        ipa: o.prefill.ipa || '',
        pos: C.normPos(o.prefill.pos),
        meaning: hint || o.prefill.meaning || '',
        examples: (o.prefill.examples || []).slice(0, 3),
        pending: false,
      });
      if (o.prefill.phonetic_vi) entry.phonetic_vi = o.prefill.phonetic_vi;
      if (o.prefill.explain_vi) entry.explain_vi = o.prefill.explain_vi;
      if (o.prefill.etymology_vi) entry.etymology_vi = o.prefill.etymology_vi;
      if (o.prefill.mnemonic_vi) entry.mnemonic_vi = o.prefill.mnemonic_vi;
    }
    V.unshift(entry);
    saveVocab();
    renderSidebar(routeKey());
    if ($('#wordList')) renderWordList($('#q') ? $('#q').value : '');
    if (o.prefill) {
      if (!o.silent) toast('Đã thêm "' + entry.word + '" vào sổ từ', 'ok');
      return entry;
    }
    if (!o.silent) toast('Đã thêm "' + clean + '". AI đang điền thông tin…');
    activeWordFills++;
    try {
      const r = await runAI('word_fill', { word: clean, hint: hint || undefined, context: o.context || undefined });
      const cur = V.find(x => x.id === id);
      if (cur) {
        Object.assign(cur, { word: r.word || clean, ipa: r.ipa || '', pos: C.normPos(r.pos), meaning: hint || r.meaning, examples: (r.examples || []).slice(0, 3), pending: false });
        if (r.phonetic_vi) cur.phonetic_vi = r.phonetic_vi;
        if (r.explain_vi) cur.explain_vi = r.explain_vi;
        if (r.etymology_vi) cur.etymology_vi = r.etymology_vi;
        if (r.mnemonic_vi) cur.mnemonic_vi = r.mnemonic_vi;
        saveVocab();
        if (!o.silent) toast('AI đã điền xong "' + cur.word + '"', 'ok');
      }
    } catch (e) {
      const cur = V.find(x => x.id === id);
      if (cur) { cur.pending = false; saveVocab(); }
      if (!o.silent) toast('AI chưa điền được: ' + e.message, 'bad');
    } finally {
      activeWordFills = Math.max(0, activeWordFills - 1);
    }
    if ($('#wordList')) renderWordList($('#q') ? $('#q').value : '');
    return V.find(x => x.id === id) || entry;
  }

  // ---------------- Popup bôi đen thêm từ (mục 1) ----------------
  let selPop = null, popState = null, popToken = 0;
  function hideSelPop() {
    popToken++;
    popState = null;
    if (selPop) { selPop.hidden = true; selPop.innerHTML = ''; }
  }
  function isEditableNode(node) {
    let el = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (el) {
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') return true;
      if (el.isContentEditable) return true;
      if (el.id === 'selPop' || el.id === 'toasts' || (el.classList && el.classList.contains('topbar'))) return true;
      el = el.parentElement;
    }
    return false;
  }
  function getSelectionContext(range, rawText) {
    let node = range.commonAncestorContainer;
    let el = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (el && el !== view && el !== document.body && !/^(P|DIV|LI|TD|TH|BLOCKQUOTE|PRE|DD|DT|H1|H2|H3|H4|SECTION|ARTICLE)$/.test(el.tagName)) {
      el = el.parentElement;
    }
    if (!el) return '';
    let offset = -1;
    try {
      const pre = document.createRange();
      pre.selectNodeContents(el);
      pre.setEnd(range.startContainer, range.startOffset);
      offset = pre.toString().length;
    } catch (e) { offset = -1; }
    return C.extractContextSentence(el.textContent || '', rawText, offset);
  }
  function positionSelPop(rect) {
    if (!selPop || selPop.hidden || !rect) return;
    const pw = selPop.offsetWidth || 280;
    const ph = selPop.offsetHeight || 96;
    const pad = 12;
    let left = rect.left + rect.width / 2 - pw / 2;
    left = Math.max(pad, Math.min(window.innerWidth - pw - pad, left));
    let top = rect.top - ph - 10;
    if (top < 68) top = rect.bottom + 10;
    if (top + ph > window.innerHeight - pad) top = Math.max(68, window.innerHeight - ph - pad);
    selPop.style.left = Math.round(left) + 'px';
    selPop.style.top = Math.round(top) + 'px';
  }
  function renderSelPop() {
    if (!selPop || !popState) return;
    const existing = C.findInVocab(V, popState.word);
    let resHtml = '';
    if (popState.loading) {
      resHtml = `<div class="sel-pop-res"><div class="sel-pop-load"><span class="spinner"></span><span>AI đang tra nghĩa…</span></div></div>`;
    } else if (popState.error) {
      resHtml = `<div class="sel-pop-res"><span class="muted">${esc(popState.error)}</span></div>`;
    } else if (popState.lookup) {
      const r = popState.lookup;
      const ex = (r.examples || [])[0];
      resHtml = `<div class="sel-pop-res"><div><b>${esc(r.word || popState.word)}</b> <span class="muted small">${esc(r.ipa || '')}${r.pos ? ' · ' + esc(C.normPos(r.pos)) : ''}</span></div><div class="sel-pop-meaning">${esc(r.meaning)}</div>${ex ? `<div class="sel-pop-ex">${esc(ex.en)}${ex.vi ? `<span>${esc(ex.vi)}</span>` : ''}</div>` : ''}</div>`;
    }
    const existLabel = existing ? (C.isNewWord(existing) ? 'Đã có (từ mới)' : 'Đã có, hộp ' + (existing.box || 1)) : '';
    selPop.innerHTML = `
      <div class="sel-pop-head"><span class="sel-pop-word">${esc(popState.word)}</span>${existing ? `<span class="badge ok">${existLabel}</span>` : ''}</div>
      <div class="sel-pop-acts">
        ${existing ? `<button class="btn sm" disabled>${I('check')}${existLabel}</button>` : `<button class="btn sm primary" data-pop="add">${I('plus')}Thêm vào sổ từ</button>`}
        <button class="btn sm" data-pop="say">${I('volume-2')}Nghe</button>
        <button class="btn sm" data-pop="lookup" ${popState.loading ? 'disabled' : ''}>${I('search')}Tra nhanh</button>
      </div>
      ${resHtml}`;
    selPop.hidden = false;
    positionSelPop(popState.rect);
  }
  function checkTextSelection(ev) {
    if (!S) return;
    if (ev && ev.target && isEditableNode(ev.target)) return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && active.selectionStart !== active.selectionEnd) return;
    const sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    if (isEditableNode(sel.anchorNode) || isEditableNode(sel.focusNode)) return;
    const raw = sel.toString();
    const word = C.parseSelectionWord(raw);
    if (!word) { hideSelPop(); return; }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) return;
    const context = getSelectionContext(range, raw);
    popToken++;
    popState = { word, context, rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height }, loading: false, lookup: null, error: null };
    renderSelPop();
  }
  function initSelectionPopup() {
    if (selPop) return;
    selPop = document.createElement('div');
    selPop.id = 'selPop';
    selPop.className = 'sel-pop';
    selPop.hidden = true;
    document.body.appendChild(selPop);
    selPop.addEventListener('mousedown', e => e.stopPropagation());
    selPop.addEventListener('mouseup', e => e.stopPropagation());
    selPop.addEventListener('click', async e => {
      const b = e.target.closest('[data-pop]');
      if (!b || !popState) return;
      const act = b.dataset.pop;
      if (act === 'say') return speak(popState.word);
      if (act === 'add') {
        const src = location.hash || '#/';
        const p = addWord(popState.word, '', { context: popState.context, src, prefill: popState.lookup });
        renderSelPop();
        await p;
        if (popState) renderSelPop();
        return;
      }
      if (act === 'lookup') {
        const tok = ++popToken;
        popState.loading = true; popState.error = null;
        renderSelPop();
        try {
          const r = await runAI('word_fill', { word: popState.word, context: popState.context || undefined });
          if (tok !== popToken || !popState) return;
          popState.loading = false; popState.lookup = r;
          renderSelPop();
        } catch (err) {
          if (tok !== popToken || !popState) return;
          popState.loading = false;
          popState.error = err.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt.' : 'Chưa tra được: ' + err.message;
          renderSelPop();
        }
      }
    });
    document.addEventListener('mouseup', e => { if (selPop && selPop.contains(e.target)) return; setTimeout(() => checkTextSelection(e), 10); });
    document.addEventListener('keyup', e => {
      if (e.key === 'Escape') return hideSelPop();
      if (e.shiftKey) setTimeout(() => checkTextSelection(e), 10);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hideSelPop(); });
    document.addEventListener('mousedown', e => { if (selPop && !selPop.hidden && !selPop.contains(e.target)) hideSelPop(); });
    window.addEventListener('resize', hideSelPop);
  }

  // ---------------- Game ----------------
  const gameHead = (title, a, b, back) => `<div class="game-head"><a class="btn ghost sm" href="${back || '#/tu-vung'}">${I('chevron-left')}${back ? 'Quay lại' : 'Từ vựng'}</a><b>${title}</b><span class="spacer"></span>${a ? `<span class="pill">${a}</span>` : ''}${b ? `<span class="pill">${b}</span>` : ''}</div>`;
  const gameEnd = (title, stats, extra) => `<div class="card card-pad center-col endcard"><div class="big-emoji">🏁</div><h2>${title}</h2><div class="endstats">${stats.map(s => `<div><b>${s[1]}</b><span>${s[0]}</span></div>`).join('')}</div>${extra || ''}<div class="row center"><button class="btn primary" data-act="again">${I('rotate-ccw')}Chơi lại</button><a class="btn" href="#/tu-vung">Về Từ vựng</a><a class="btn ghost" href="#/">Hôm nay</a></div></div>`;
  function noWords() { view.innerHTML = page(`<div class="card card-pad empty">Chưa có từ đang ôn nào. Thêm từ hoặc hoàn thành một lượt <a href="#/tu-vung/hoc-moi" style="text-decoration:underline">Học từ mới</a> trước nhé.</div>`); }
  function viewGame(name) {
    if (name === 'hoc-moi') return viewLearnNew();
    if (name === 'luot-nhanh') return viewSkimAlbum();
    if (!C.learnedWords(V).length) return noWords();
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
    // Mỗi lần ôn một từ hỏi kiểu khác (từ → nghĩa, nghĩa → từ, câu đục lỗ, nghe → nghĩa), không lật mãi một kiểu
    const queue = C.pickWords(C.learnedWords(V), k, 20).map(w => ({ id: w.id, again: false, kind: C.vocabPromptKind(w, 0) }));
    const KIND_LABEL = { word: 'Từ → nghĩa', meaning: 'Nghĩa → từ tiếng Anh', cloze: 'Điền từ vào câu', listen: 'Nghe → nghĩa' };
    let spokenAt = -1;
    if (!queue.length) return noWords();
    let i = 0, flipped = false, ok = 0, fail = 0, xp = 0;
    let explainBusy = false, explainErr = '', batchBusy = false, dead = false;
    const onGuideSaved = () => { if (!dead && i < queue.length) render(); };
    window.addEventListener('tram:word-guide-saved', onGuideSaved);
    onCleanup(() => { dead = true; window.removeEventListener('tram:word-guide-saved', onGuideSaved); });
    const word = () => V.find(w => w.id === queue[i].id);
    function remainingMissing() {
      const seen = new Set();
      const out = [];
      for (let j = i; j < queue.length; j++) {
        const id = queue[j].id;
        if (seen.has(id)) continue;
        seen.add(id);
        const w = V.find(x => x.id === id);
        if (w && !C.hasWordMemoryGuide(w)) out.push(w);
      }
      return out;
    }
    async function explainCurrent() {
      const w = word();
      if (!w || explainBusy) return;
      const curIdx = i;
      explainBusy = true; explainErr = ''; render();
      try {
        await fetchAndSaveWordGuide(w.id);
        if (dead || i !== curIdx) return;
        explainBusy = false;
        render();
      } catch (e) {
        if (dead || i !== curIdx) return;
        explainBusy = false;
        explainErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt.' : e.message;
        render();
      }
    }
    async function batchPrefill() {
      if (batchBusy) return;
      const miss = remainingMissing().slice(0, 5);
      if (!miss.length) return toast('Các thẻ còn lại đều đã có cách nhớ rồi!', 'ok');
      batchBusy = true; render();
      try {
        const r = await prefillWordMemoryBatch(miss);
        batchBusy = false;
        toast('Đã soạn & lưu cách nhớ (Latin) cho ' + r.updated + ' thẻ', 'ok');
        if (!dead && i < queue.length) render();
      } catch (e) {
        batchBusy = false;
        toast('AI chưa soạn được: ' + e.message, 'bad');
        if (!dead && i < queue.length) render();
      }
    }
    function render() {
      if (i >= queue.length) return end();
      const w = word();
      if (!w) { i++; return render(); }
      const hasGuide = C.hasWordMemoryGuide(w);
      const guideHtml = renderWordMemoryDetailsHtml(w, { compact: true });
      const missLeft = remainingMissing().length;
      const guideCtrl = hasGuide
        ? `<div class="flash-guide-acts"><button type="button" class="btn sm ghost" data-word-guide="${esc(w.id)}">${I('lightbulb')}Xem đầy đủ / Soạn lại <kbd>E</kbd></button></div>`
        : (explainBusy
            ? `<div class="flash-guide-busy"><div class="spinner" style="width:16px;height:16px;border-width:2px"></div><span class="small muted">AI đang soạn giải thích &amp; cách nhớ theo phiên âm Latin…</span></div>`
            : `<div class="flash-guide-acts"><button type="button" class="btn sm" data-act="flash-explain">${I('lightbulb')}Giải thích &amp; cách nhớ (Latin) <kbd>E</kbd></button>${explainErr ? `<span class="small bad-text">${esc(explainErr)}</span>` : ''}</div>`);
      view.innerHTML = page(`
        ${gameHead('Lật thẻ', (i + 1) + '/' + queue.length, 'Nhớ ' + ok + ' · Quên ' + fail)}
        <div class="flash ${flipped ? 'flipped' : ''}" id="card">
          <div class="face front">${(() => {
            const kind = queue[i].kind || 'word';
            const cz = kind === 'cloze' ? C.vocabCloze(w) : null;
            const body = kind === 'meaning'
              ? `<div class="fw sm">${esc(w.meaning)}</div><div class="muted">${w.pos ? esc(w.pos) + ' · ' : ''}Từ tiếng Anh là gì?</div>`
              : cz
                ? `<div class="flash-cloze">${esc(cz.text)}</div>${cz.vi ? `<div class="small muted">${esc(cz.vi)}</div>` : ''}<div class="muted">Điền từ còn thiếu (dạng đúng trong câu)</div>`
                : kind === 'listen'
                  ? `<div class="fw">${I('volume-2')}</div><div class="muted">Nghe rồi nhớ từ và nghĩa</div><button type="button" class="btn sm" data-say="${esc(w.word)}">${I('volume-2')}Nghe lại</button>`
                  : `<div class="fw">${esc(w.word)}</div><div class="muted">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</div>`;
            return body + `<span class="badge soft">${esc(KIND_LABEL[kind] || KIND_LABEL.word)}</span>${queue[i].again ? '<span class="badge soft">ôn lại</span>' : ''}<div class="small muted hint-line">Nhớ ra rồi thì bấm vào thẻ hoặc phím Space để lật</div>`;
          })()}</div>
          <div class="face back">
            <div class="fw sm">${esc(w.word)} <span class="small muted" style="font-weight:400">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</span></div>
            <div class="meaning">${esc(w.meaning)}</div>
            <div class="flash-guide">${guideHtml}${guideCtrl}</div>
            ${(w.examples || []).slice(0, 2).map(x => `<div class="ex">${esc(x.en)}${x.vi ? `<span>${esc(x.vi)}</span>` : ''}</div>`).join('')}
          </div>
        </div>
        <div class="row center" style="margin-top:18px">
          ${flipped || !['meaning', 'cloze'].includes(queue[i].kind) ? `<button class="btn" data-say="${esc(w.word)}">${I('volume-2')}Nghe</button>` : ''}
          ${flipped ? `<button class="btn danger" data-ans="0">${I('x')}Quên <kbd>1</kbd></button><button class="btn primary" data-ans="1">${I('check')}Nhớ <kbd>2</kbd></button>` : `<button class="btn primary" data-flip>Lật thẻ <kbd>Space</kbd></button>`}
        </div>
        ${missLeft ? `<div class="row center" style="margin-top:10px"><button type="button" class="btn sm ghost" data-act="flash-batch" ${batchBusy ? 'disabled' : ''}>${I('sparkles')}${batchBusy ? 'Đang soạn cách nhớ (Latin)…' : 'Soạn sẵn cách nhớ ' + Math.min(5, missLeft) + ' thẻ chưa có'}</button></div>` : ''}`, 'game');
    }
    function autoSpeak() {
      if (i < queue.length && queue[i].kind === 'listen' && !flipped && spokenAt !== i) { spokenAt = i; const w = word(); if (w) speak(w.word); }
    }
    function answer(good) {
      const q = queue[i];
      if (!q.again) { reviewWord(q.id, good); progress('vocab', 1); }
      if (good) { ok++; xp += C.XP.review_ok; } else { fail++; xp += C.XP.review_fail; if (!q.again) { const wq = V.find(x => x.id === q.id); queue.push({ id: q.id, again: true, kind: wq ? C.vocabPromptKind(wq, 1) : 'word' }); } }
      i++; flipped = false; explainBusy = false; explainErr = ''; render(); autoSpeak();
    }
    function end() {
      addXp(xp); save(); renderTop();
      view.innerHTML = page(gameHead('Lật thẻ', 'Xong!') + gameEnd('Xong lượt lật thẻ!', [['Nhớ', ok], ['Quên', fail], ['XP', '+' + xp]]), 'game');
    }
    view.onclick = e => {
      if (e.target.closest('[data-word-guide]')) return;
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'again') return route();
        if (act.dataset.act === 'flash-explain') return explainCurrent();
        if (act.dataset.act === 'flash-batch') return batchPrefill();
      }
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const a = e.target.closest('[data-ans]');
      if (a) return answer(a.dataset.ans === '1');
      if ((e.target.closest('[data-flip]') || e.target.closest('#card')) && !flipped) { flipped = true; render(); }
    };
    document.onkeydown = e => {
      if (isWordGuideOpen() || i >= queue.length || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') { e.preventDefault(); if (!flipped) { flipped = true; render(); } }
      else if (flipped && e.key === '1') answer(false);
      else if (flipped && e.key === '2') answer(true);
      else if (flipped && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        const w = word();
        if (!w) return;
        if (!C.hasWordMemoryGuide(w)) explainCurrent();
        else openWordMemoryModal(w.id);
      }
    };
    render();
    autoSpeak();
  }

  async function gameQuick() {
    const k = today();
    const myHash = location.hash;
    view.innerHTML = page(gameHead('Đấu nhanh 60 giây', 'Đang chuẩn bị…') + '<div class="card card-pad center-col"><div class="spinner"></div><p>Đang lấy câu hỏi…</p></div>', 'game');
    let aiItems = [];
    try { aiItems = (await api('/buffer/take?kind=vocab_quiz&n=20')).items; } catch (e) { /* dùng câu trên máy */ }
    if (location.hash !== myHash) return;
    const learned = C.learnedWords(V);
    const byId = new Map(learned.map(w => [w.id, w]));
    aiItems = aiItems.filter(it => byId.has(it.wordId));
    const used = new Set(aiItems.map(it => it.wordId));
    // Từ chưa có nghĩa (AI điền lỗi) sẽ ra câu hỏi trống, nên bỏ qua. Chỉ lấy từ đã học (status !== 'new').
    const locals = C.pickWords(learned.filter(w => !used.has(w.id) && String(w.meaning || '').trim()), k, 40).map(w => C.localMcq(learned, w));
    const qs = C.shuffle(aiItems).map(it => Object.assign({ src: 'ai' }, it)).concat(locals);
    if (!qs.length) return noWords();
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
          <div class="q-meta">${q.src === 'ai' ? `<span class="badge soft">AI soạn</span> Chọn từ điền vào chỗ trống<span class="spacer"></span><button type="button" class="btn ghost sm" data-act="drop-q" title="Bỏ câu AI lỗi thời hoặc sai này (không tính sai hay mất combo)">${I('trash-2')}Bỏ câu này</button>` : 'Từ nào có nghĩa là:'}</div>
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
      const mist = wrong.map((q, x) => {
        const gBtn = q.wordId && byId.has(q.wordId) ? `<button type="button" class="btn sm ghost" data-word-guide="${esc(q.wordId)}">${I('lightbulb')}Cách nhớ</button>` : '';
        return q.src === 'ai'
          ? `<div class="issue"><div>${esc(q.sentence).replace('____', `<b>${esc(q.options[q.answer])}</b>`)}</div><span>${esc(q.explain_vi || '')}${q.translation_vi ? ' · ' + esc(q.translation_vi) : ''}</span><div class="row" style="margin-top:4px">${gBtn}<button class="btn sm ghost" data-report="${x}">${I('flag')}Báo sai</button></div></div>`
          : `<div class="issue"><div>${esc(q.prompt)} → <b>${esc(q.options[q.answer])}</b></div><span>Bạn chọn: ${esc(q.options[q.picked])}</span>${gBtn ? `<div class="row" style="margin-top:4px">${gBtn}</div>` : ''}</div>`;
      }).join('');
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
      if (e.target.closest('[data-act="drop-q"]')) {
        if (locked || finished) return;
        const curQ = qs[idx];
        if (!curQ || curQ.src !== 'ai') return;
        dropBufferItem('vocab_quiz', curQ);
        toast('Đã bỏ câu này');
        idx++;
        return renderQ();
      }
      const o = e.target.closest('[data-opt]');
      if (o) return pick(Number(o.dataset.opt));
      if (e.target.closest('[data-act="again"]')) return route();
      const r = e.target.closest('[data-report]');
      if (r) report({ kind: 'vocab_quiz', item: wrong[Number(r.dataset.report)] });
    };
    document.onkeydown = e => { if (!isWordGuideOpen() && endAt && !finished && /^[1-4]$/.test(e.key)) pick(Number(e.key) - 1); };
    intro();
  }

  function gameMatch() {
    const k = today();
    const PAIRS = 6;
    const words = C.pickWords(C.learnedWords(V).filter(w => String(w.meaning || '').trim()), k, 18); // ô nghĩa trống thì không ghép được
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
    const list = C.pickWords(C.learnedWords(V), k, 10);
    if (!list.length) return noWords();
    // phase: 'type' (đang gõ) → 'recall' (gõ đúng, tự đánh giá có nhớ nghĩa không, nghĩa còn che) → 'result'
    let i = 0, ok = 0, heard = 0, phase = 'type', outcome = null, typed = '', dead = false;
    const missed = [];   // { w, reason: 'nghe-sai' | 'quen-nghia' }
    const onGuideSaved = () => { if (!dead && phase === 'result' && i < list.length) render(); };
    window.addEventListener('tram:word-guide-saved', onGuideSaved);
    onCleanup(() => { dead = true; window.removeEventListener('tram:word-guide-saved', onGuideSaved); });
    function render() {
      if (i >= list.length) return end();
      const w = V.find(x => x.id === list[i].id) || list[i];
      const wordLine = `<b>${esc(w.word)}</b> ${esc(w.ipa)}${w.phonetic_vi ? ` · <span class="wg-inline-phon">${esc(w.phonetic_vi)}</span>` : ''}`;
      let body = '';
      if (phase === 'recall') {
        body = `<div class="explain ok"><div class="verdict">${I('circle-check-big')}Nghe đúng!</div><p>${wordLine}</p><p class="small">Giờ tự hỏi: từ này nghĩa là gì? Nhớ ra rồi mới bấm. Quên nghĩa thì từ về hộp 1 để mai ôn lại.</p></div>
          <div class="row center"><button class="btn danger" data-act="quen">${I('x')}Quên nghĩa <kbd>1</kbd></button><button class="btn primary" data-act="nho">${I('check')}Nhớ nghĩa <kbd>2</kbd></button></div>`;
      } else if (phase === 'result') {
        const good = outcome && outcome.ok;
        const verdict = good ? I('circle-check-big') + 'Nghe đúng, nhớ nghĩa'
          : outcome && outcome.reason === 'quen-nghia' ? I('circle-x') + 'Nghe đúng nhưng quên nghĩa: về hộp 1'
          : I('circle-x') + 'Chưa đúng: về hộp 1';
        body = `<div class="explain ${good ? 'ok' : 'bad'}"><div class="verdict">${verdict}</div><p>${wordLine} · ${esc(w.meaning || '(chưa có nghĩa)')}</p>${w.mnemonic_vi ? `<p class="small"><b>Mẹo nhớ:</b> ${esc(w.mnemonic_vi)}</p>` : ''}</div><div class="row center"><button type="button" class="btn sm ghost" data-word-guide="${esc(w.id)}">${I('lightbulb')}${C.hasWordMemoryGuide(w) ? 'Xem cách nhớ' : 'Giải thích & cách nhớ (Latin)'}</button><button class="btn primary" data-act="next">Tiếp <kbd>Enter</kbd></button></div>`;
      } else {
        body = `<button class="btn ghost sm" data-act="skip">Chịu, xem đáp án</button>`;
      }
      view.innerHTML = page(`${gameHead('Nghe rồi gõ', (i + 1) + '/' + list.length, 'Đúng ' + ok)}
        <div class="card card-pad center-col">
          <div class="row center"><button class="btn primary" data-act="say">${I('volume-2')}Nghe</button><button class="btn" data-act="slow">Nghe chậm</button></div>
          <input class="input big-input" id="ans" placeholder="Gõ từ bạn nghe được rồi Enter" autocomplete="off" spellcheck="false" ${phase !== 'type' ? 'disabled' : ''} value="${esc(typed)}">
          ${phase === 'type' ? '<p class="small muted" style="margin:0">Ô còn trống thì bấm <kbd>Enter</kbd> để nghe lại · <kbd>Shift</kbd>+<kbd>Enter</kbd> để nghe chậm</p>' : ''}
          ${body}
        </div>`, 'game');
      if (phase === 'type') { const inp = $('#ans'); inp.focus(); later(300, () => speak(w.word)); }
    }
    // Ghi kết quả cuối cùng của một từ: lên hộp nếu nghe đúng và nhớ nghĩa, còn lại về hộp 1.
    function finish(o) {
      const w = list[i];
      outcome = o;
      if (o.ok) ok++; else missed.push({ w, reason: o.reason });
      reviewWord(w.id, o.ok);
      progress('vocab', 1);
      phase = 'result'; render();
    }
    function check(skip) {
      const w = list[i];
      typed = skip ? '' : $('#ans').value;
      // Lỡ bấm Enter khi ô còn trống thì không tính là sai (tránh đẩy từ về hộp 1).
      if (!skip && !typed.trim()) { toast('Gõ từ bạn nghe được trước đã'); return; }
      const o = C.dictationOutcome(typed, w.word, null);
      if (o.needRecall) { heard++; phase = 'recall'; return render(); }
      finish(o);
    }
    function recall(choice) {
      if (phase !== 'recall') return;
      finish(C.dictationOutcome(typed, list[i].word, choice));
    }
    function next() { i++; phase = 'type'; outcome = null; typed = ''; render(); }
    function end() {
      const xp = ok * C.XP.dictation_ok;
      addXp(xp); save(); renderTop();
      const tag = r => r === 'quen-nghia' ? '<span class="badge warn">quên nghĩa</span>' : '<span class="badge soft">nghe sai</span>';
      view.innerHTML = page(gameHead('Nghe rồi gõ', 'Xong!') + gameEnd('Xong lượt nghe!', [['Nghe đúng', heard + '/' + list.length], ['Nhớ nghĩa', ok + '/' + list.length], ['XP', '+' + xp]], missed.length ? `<div class="mistakes"><div class="res-title">Từ về hộp 1 để ôn lại</div>${missed.map(m => `<div class="issue"><div><button class="icon-btn" data-say="${esc(m.w.word)}">${I('volume-2')}</button><b>${esc(m.w.word)}</b> ${esc(m.w.ipa)} ${tag(m.reason)} <button type="button" class="btn sm ghost" data-word-guide="${esc(m.w.id)}">${I('lightbulb')}Cách nhớ</button></div><span>${esc(m.w.meaning)}</span></div>`).join('')}</div>` : ''), 'game');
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
      if (act === 'quen') return recall('quen');
      if (act === 'nho') return recall('nho');
      if (act === 'next') return next();
    };
    document.onkeydown = e => {
      if (isWordGuideOpen() || i >= list.length) return;
      const inp = $('#ans');
      const act = C.dictationKeyAction(phase, e.key, inp ? inp.value : '', e.shiftKey);
      if (!act) return;
      e.preventDefault();
      if (act === 'replay') speak(list[i].word);
      else if (act === 'replay-slow') speak(list[i].word, { rate: 0.6 });
      else if (act === 'check') check(false);
      else if (act === 'next') next();
      else if (act === 'quen' || act === 'nho') recall(act);
    };
    render();
  }

  function gameBoss() {
    const k = today();
    const learned = C.learnedWords(V);
    if (learned.filter(w => String(w.meaning || '').trim()).length < 4) return noWords();
    const words = C.hardWords(learned, 8);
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
      q = C.localMcq(learned, learned.find(x => x.id === w.id) || w);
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
      const list = words.map(w => `<div class="issue"><div><button class="icon-btn" data-say="${esc(w.word)}">${I('volume-2')}</button><b>${esc(w.word)}</b> ${esc(w.ipa)}${failed.has(w.id) ? ' <span class="badge bad">sai trong trận</span>' : ''} <button type="button" class="btn sm ghost" data-word-guide="${esc(w.id)}">${I('lightbulb')}Cách nhớ</button></div><span>${esc(w.meaning)}</span></div>`).join('');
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
    document.onkeydown = e => { if (!isWordGuideOpen() && started && /^[1-4]$/.test(e.key)) pick(Number(e.key) - 1); };
    intro();
  }

  // Khung "Bàn luận thêm" dùng chung cho câu có AI chấm (Ngữ pháp + Đặt câu từ vựng, đợt L).
  function renderSentenceDiscussBox(opts) {
    const o = opts || {};
    const msgs = Array.isArray(o.messages) ? o.messages : [];
    const chips = Array.isArray(o.chips) ? o.chips : [];
    const busy = !!o.busy;
    const msgsHtml = msgs.map(m => m.role === 'user'
      ? `<div class="bubble me">${nl2br(m.text)}</div>`
      : `<div class="bubble ai"><div>${nl2br(m.text)}</div>${m.follow_hint ? `<button type="button" class="discuss-hint" ${o.hintAttr}="${esc(m.follow_hint)}" ${busy ? 'disabled' : ''}>${I('lightbulb')}<span>${esc(m.follow_hint)}</span></button>` : ''}</div>`).join('');
    const errHtml = o.error
      ? `<div class="bubble err"><span>${esc(o.error)}</span><button type="button" class="btn sm primary" data-act="${o.actRetry}">${I('rotate-ccw')}Hỏi lại AI</button></div>`
      : '';
    return `<div class="card card-pad discuss-box grammar-discuss-box">
      <div class="discuss-head">
        <div><b>${I('message-square')}${esc(o.title || 'Bàn luận thêm')}</b><div class="small muted">${esc(o.subtitle || 'Hỏi tự do về câu vừa chấm. Bàn luận không đổi điểm đã chấm.')}</div></div>
        ${o.actToggle ? `<button type="button" class="btn sm ghost" data-act="${o.actToggle}">Thu gọn</button>` : ''}
      </div>
      ${chips.length ? `<div class="discuss-chips">${chips.map(ch => `<button type="button" class="discuss-chip" ${o.chipAttr}="${esc(ch)}" ${busy ? 'disabled' : ''}>${esc(ch)}</button>`).join('')}</div>` : ''}
      <div class="discuss-chat">
        ${msgsHtml || '<div class="small muted">Chọn một gợi ý nhanh ở trên hoặc gõ thắc mắc của bạn bên dưới.</div>'}
        ${busy ? `<div class="bubble ai thinking"><span class="dots"><i></i><i></i><i></i></span>Đang trả lời bàn luận… <span id="${o.elapsedId || 'gDel'}">${Math.max(0, Number(o.elapsed) || 0)}</span>s</div>` : ''}
        ${errHtml}
      </div>
      <div class="discuss-input-row">
        <textarea class="input" id="${o.textareaId || 'gDiscussMsg'}" rows="2" placeholder="${esc(o.placeholder || 'Hỏi thêm về câu này… (Ctrl+Enter để gửi)')}" ${busy ? 'disabled' : ''}>${esc(o.draft || '')}</textarea>
        <button type="button" class="btn primary" data-act="${o.actSend}" ${busy ? 'disabled' : ''}>${I('send')}Gửi</button>
      </div>
    </div>`;
  }

  function renderSavedDiscussDetails(discuss) {
    const list = C.grammarSanitizeDiscuss(discuss);
    if (!list.length) return '';
    const bubbles = list.map(m => m.role === 'user'
      ? `<div class="bubble me">${nl2br(m.text)}</div>`
      : `<div class="bubble ai"><div>${nl2br(m.text)}</div>${m.follow_hint ? `<div class="small muted" style="margin-top:6px">Gợi ý hỏi tiếp: ${esc(m.follow_hint)}</div>` : ''}</div>`).join('');
    return `<details class="grammar-saved-discuss"><summary>Xem lại bàn luận (${list.length} tin nhắn)</summary><div class="chat">${bubbles}</div></details>`;
  }

  function gameSentence() {
    const k = today();
    const list = C.pickWords(C.learnedWords(V).filter(w => String(w.meaning || '').trim()), k, 5);
    if (!list.length) return noWords();
    let i = 0, phase = 'write', draft = '', res = null, err = null, okN = 0, xp = 0, dead = false;
    let dOpen = true, dMsgs = [], dDraft = '', dBusy = false, dErr = '', dStart = 0, dTimer = null;
    const graded = new Set();
    const log = [];
    function stopDTimer() { if (dTimer) { clearInterval(dTimer); dTimer = null; } }
    const onGuideSaved = () => { if (!dead && phase !== 'wait' && i < list.length) render(); };
    window.addEventListener('tram:word-guide-saved', onGuideSaved);
    onCleanup(() => { dead = true; stopDTimer(); window.removeEventListener('tram:word-guide-saved', onGuideSaved); });
    function render() {
      if (i >= list.length) return end();
      const w = V.find(x => x.id === list[i].id) || list[i];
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
        const sChips = res.ok
          ? ['Câu của mình đã tự nhiên chưa?', 'Cho thêm 2 ví dụ', 'Có cách diễn đạt công sở nào hay hơn?']
          : ['Vì sao câu mình sai?', 'Cho thêm 2 ví dụ', 'Viết lại câu của mình cho tự nhiên hơn'];
        const discussHtml = dOpen
          ? renderSentenceDiscussBox({
              title: 'Bàn luận thêm',
              subtitle: 'Hỏi tự do về cách dùng từ hoặc câu vừa chấm. Bàn luận không đổi điểm đã chấm.',
              chips: sChips,
              messages: dMsgs,
              draft: dDraft,
              busy: dBusy,
              elapsed: dBusy ? Math.round((Date.now() - dStart) / 1000) : 0,
              elapsedId: 'sDel',
              error: dErr,
              textareaId: 'sDiscussMsg',
              actToggle: 's-discuss-toggle',
              actSend: 's-discuss-send',
              actRetry: 's-discuss-retry',
              chipAttr: 'data-sdchip',
              hintAttr: 'data-sdhint',
            })
          : '';
        body = `<div class="explain ${res.ok ? 'ok' : 'bad'}"><div class="verdict">${I(res.ok ? 'circle-check-big' : 'circle-x')}${res.ok ? 'Câu đúng rồi!' : 'Chưa ổn'}</div>
            <p><span class="small muted">Câu của bạn:</span><br>${esc(draft)}</p>
            ${changed ? `<p><span class="small muted">Sửa lại:</span><br><b>${esc(res.fixed)}</b></p>` : ''}
            <p>${esc(res.why_vi)}</p>
            ${res.better ? `<p><span class="small muted">Câu mẫu:</span><br>${esc(res.better)} <button class="icon-btn" data-say="${esc(res.better)}">${I('volume-2')}</button></p>` : ''}</div>
          <div class="grammar-res-acts">${res.ok ? '' : `<button type="button" class="btn sm" data-act="rewrite">${I('rotate-ccw')}Viết lại</button>`}${!dOpen ? `<button type="button" class="btn sm" data-act="s-discuss-toggle">${I('message-square')}Bàn luận thêm${dMsgs.length ? ' (' + dMsgs.length + ')' : ''}</button>` : ''}<button type="button" class="btn ghost sm" data-act="report">${I('flag')}Báo sai</button></div>
          ${discussHtml}
          <div class="row center" style="margin-top:12px"><button type="button" class="btn primary" data-act="next">Từ tiếp theo <kbd>Enter</kbd></button></div>`;
      }
      view.innerHTML = page(`${gameHead('Đặt câu', (i + 1) + '/' + list.length, 'Đúng ' + okN)}
        <div class="card card-pad sentence-card">
          <div class="sword"><button class="icon-btn" data-say="${esc(w.word)}" title="Nghe">${I('volume-2')}</button><b>${esc(w.word)}</b><span class="muted">${esc(w.ipa)}${w.pos ? ' · ' + esc(w.pos) : ''}</span>${w.phonetic_vi ? `<span class="wg-inline-phon" title="Đọc chữ Latin">${esc(w.phonetic_vi)}</span>` : ''}<span class="spacer"></span><button type="button" class="btn sm ghost" data-word-guide="${esc(w.id)}" title="Xem giải thích & cách nhớ (ưu tiên phiên âm & gốc Latin)">${I('lightbulb')}Cách nhớ</button></div>
          <div class="smeaning">${esc(w.meaning)}</div>
          ${body}
        </div>
        <p class="small muted center">Viết câu kiểu công sở như Writing Q1–5. AI chấm ngữ pháp và cách dùng từ; lần chấm đầu tiên của mỗi từ mới được tính vào ôn tập.</p>`, 'game');
      const dc = $('.discuss-chat');
      if (dc) dc.scrollTop = dc.scrollHeight;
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
        log.push({ w, sentence: draft, res: r, discuss: [] });
      }
      if (dead) return;
      res = r; phase = 'result'; render();
    }
    async function sendSentenceDiscuss(customText, isRetry) {
      if (phase !== 'result' || !res || dBusy) return;
      const w = list[i];
      const wordIdx = i;
      const ta = $('#sDiscussMsg');
      if (ta && !isRetry && customText === undefined) dDraft = ta.value;
      if (!isRetry) {
        const txt = String(customText !== undefined ? customText : dDraft).trim();
        if (!txt) return toast('Nhập thắc mắc của bạn hoặc chọn một gợi ý nhanh nhé', 'bad');
        dMsgs.push({ role: 'user', text: txt });
        dDraft = '';
      } else if (!dMsgs.length || dMsgs[dMsgs.length - 1].role !== 'user') {
        return;
      }
      const entry = log.find(x => x.w.id === w.id);
      if (entry) entry.discuss = dMsgs.slice();
      dOpen = true;
      dBusy = true;
      dErr = '';
      dStart = Date.now();
      stopDTimer();
      render();
      dTimer = setInterval(() => {
        const el = $('#sDel');
        if (el) el.textContent = Math.max(0, Math.round((Date.now() - dStart) / 1000));
      }, 1000);
      try {
        const reply = await runAI('grammar_discuss', {
          word: { word: w.word, pos: w.pos || '', meaning: w.meaning || '' },
          question: { mode: 'sentence', prompt_vi: 'Đặt 1 câu tiếng Anh có dùng từ "' + w.word + '" (' + (w.meaning || '') + ').' },
          sentence: draft,
          result: { ok: res.ok, fixed: res.fixed, why_vi: res.why_vi, better: res.better },
          discuss: dMsgs.map(m => ({ role: m.role, text: m.text })),
        });
        stopDTimer();
        if (dead || i !== wordIdx) return;
        dBusy = false;
        const aiMsg = { role: 'assistant', text: reply.reply };
        if (reply.follow_hint) aiMsg.follow_hint = reply.follow_hint;
        dMsgs.push(aiMsg);
        if (entry) entry.discuss = dMsgs.slice();
        render();
      } catch (e) {
        stopDTimer();
        if (dead || i !== wordIdx) return;
        dBusy = false;
        dErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Hỏi lại AI.' : ('AI chưa trả lời được: ' + e.message);
        if (e.code === 'het_luot') api('/ai/retry', 'POST').catch(() => {});
        render();
      }
    }
    function skip() {
      const w = list[i];
      if (!graded.has(w.id)) { graded.add(w.id); reviewWord(w.id, false); progress('vocab', 1); log.push({ w, sentence: '', res: null, discuss: [] }); }
      phase = 'skip'; render();
    }
    function next() {
      stopDTimer();
      i++; phase = 'write'; draft = ''; res = null; err = null;
      dOpen = true; dMsgs = []; dDraft = ''; dBusy = false; dErr = ''; dStart = 0;
      render();
    }
    function end() {
      stopDTimer();
      addXp(xp); save(); renderTop();
      if (okN === list.length) celebrate();
      const rows = log.map(x => `<div class="issue"><div><b>${esc(x.w.word)}</b> ${x.res ? (x.res.ok ? '<span class="badge ok">đúng</span>' : '<span class="badge bad">chưa ổn</span>') : '<span class="badge">bỏ qua</span>'}</div>${x.sentence ? `<span>${esc(x.res && !x.res.ok ? x.res.fixed : x.sentence)}</span>` : ''}${renderSavedDiscussDetails(x.discuss)}</div>`).join('');
      view.innerHTML = page(gameHead('Đặt câu', 'Xong!') + gameEnd(okN === list.length ? 'Câu nào cũng chuẩn!' : 'Xong lượt đặt câu!', [['Đúng', okN + '/' + list.length], ['XP', '+' + xp]], rows ? `<div class="mistakes"><div class="res-title">Các câu bạn viết (câu sai hiện bản đã sửa)</div>${rows}</div>` : ''), 'game');
    }
    view.oninput = e => {
      if (e.target.id === 'sent') draft = e.target.value;
      if (e.target.id === 'sDiscussMsg') dDraft = e.target.value;
    };
    view.onclick = e => {
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const chip = e.target.closest('[data-sdchip]');
      if (chip) return sendSentenceDiscuss(chip.dataset.sdchip, false);
      const hint = e.target.closest('[data-sdhint]');
      if (hint) return sendSentenceDiscuss(hint.dataset.sdhint, false);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'again') return route();
      if (act === 'grade') return grade();
      if (act === 'skip') return skip();
      if (act === 'next') return next();
      if (act === 'rewrite') { stopDTimer(); dBusy = false; dErr = ''; dDraft = ''; phase = 'write'; res = null; return render(); }
      if (act === 'report') return report({ kind: 'grade_sentence', word: list[i].word, sentence: draft, result: res });
      if (act === 's-discuss-toggle') { dOpen = !dOpen; return render(); }
      if (act === 's-discuss-send') return sendSentenceDiscuss(undefined, false);
      if (act === 's-discuss-retry') return sendSentenceDiscuss(undefined, true);
    };
    document.onkeydown = e => {
      if (isWordGuideOpen() || i >= list.length) return;
      const inField = e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT');
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && phase === 'write') { e.preventDefault(); return grade(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && phase === 'result' && e.target && e.target.id === 'sDiscussMsg') { e.preventDefault(); return sendSentenceDiscuss(undefined, false); }
      if (e.key === 'Enter' && !e.ctrlKey && (phase === 'result' || phase === 'skip') && !inField && !dBusy) { e.preventDefault(); next(); }
    };
    render();
  }

  // ---------------- Học từ mới 4 bước + ôn trộn lẫn (#/tu-vung/hoc-moi, mục 4) ----------------
  function viewLearnNew() {
    const k = today();
    let dead = false;
    let loadingTimer = null;
    onCleanup(() => { dead = true; clearInterval(loadingTimer); });

    const limit = Math.max(1, Math.min(50, Math.round(Number(SET.dailyNewWords) || 10)));
    let album = routeQuery().get('album') || defaultNewAlbum();
    if (album) S.newWordAlbum = album;

    let phase = 'setup'; // setup | loading | learn | mix | done | error
    let errMsg = '', errOut = false, retryAction = null;
    let queue = [], seenIds = new Set(), cardMap = new Map(), inflightBatch = null;
    let idx = 0, step = 1;
    let guessDraft = '', guessResult = null;
    let checkSub = 0, checkAnswered = null, checkRightForWord = 0;
    let learnedSession = [], knownSkipped = [];
    let mixQs = [], mixIdx = 0, mixPicked = null, mixRight = 0, mixTotalFirst = 0, mixXp = 0;
    let loadingSec = 0, loadingLabel = 'AI đang soạn lô 5 thẻ từ mới (nghĩa, mẹo nhớ, gốc từ, ví dụ)…';
    let catalogReady = !!WORDLISTS;

    function stopLoadingTimer() { clearInterval(loadingTimer); loadingTimer = null; }
    function startLoading(label) {
      stopLoadingTimer();
      loadingSec = 0;
      loadingLabel = label || 'AI đang soạn lô 5 thẻ từ mới…';
      phase = 'loading';
      render();
      loadingTimer = setInterval(() => {
        loadingSec++;
        const el = $('#nwEl');
        if (el) el.textContent = String(loadingSec);
      }, 1000);
    }

    function attachCards(cards) {
      let changed = false;
      (Array.isArray(cards) ? cards : []).forEach(card => {
        if (!card || !card.wordId) return;
        cardMap.set(card.wordId, card);
        const w = V.find(x => x.id === card.wordId);
        if (w && C.isNewWord(w)) { w.learnCard = card; changed = true; }
      });
      if (changed) saveVocab();
    }

    function requestBatch(wordsBatch) {
      const list = (wordsBatch || []).filter(w => w && !cardMap.has(w.id)).slice(0, 5);
      if (!list.length) return Promise.resolve([]);
      const ids = new Set(list.map(w => w.id));
      const promise = runAI('word_learn', {
        words: list.map(w => ({ id: w.id, word: w.word, pos: w.pos || '', meaning: w.meaning || '', album: w.album || '', context: w.context || '' })),
      }).then(cards => {
        attachCards(cards);
        return cards;
      }).finally(() => {
        if (inflightBatch && inflightBatch.promise === promise) inflightBatch = null;
      });
      inflightBatch = { ids, promise };
      return promise;
    }

    function prefetchAhead() {
      if (dead || inflightBatch) return;
      const missing = queue.slice(idx + 1).filter(w => w && !cardMap.has(w.id)).slice(0, 5);
      if (missing.length) requestBatch(missing).catch(() => {});
    }

    async function ensureWordCardReady(targetIdx) {
      if (dead) return;
      if (targetIdx >= queue.length) {
        if (learnedSession.length > 0) return startMixReview();
        return finishSession();
      }
      const w = queue[targetIdx];
      if (w.learnCard && !cardMap.has(w.id)) cardMap.set(w.id, w.learnCard);
      if (cardMap.has(w.id)) {
        stopLoadingTimer();
        idx = targetIdx;
        step = 1;
        guessDraft = '';
        guessResult = null;
        checkSub = 0;
        checkAnswered = null;
        checkRightForWord = 0;
        phase = 'learn';
        render();
        later(220, () => {
          if (!dead && phase === 'learn' && step === 1 && queue[idx] && queue[idx].id === w.id) speak(w.word);
        });
        prefetchAhead();
        return;
      }

      startLoading('AI đang soạn thẻ học cho lô 5 từ (kèm mẹo nhớ và gợi ý gốc từ)…');
      try {
        if (inflightBatch && inflightBatch.ids.has(w.id)) {
          await inflightBatch.promise.catch(() => {});
        }
        if (dead) return;
        if (!cardMap.has(w.id)) {
          const missing = queue.slice(targetIdx).filter(x => x && !cardMap.has(x.id)).slice(0, 5);
          await requestBatch(missing);
        }
        if (dead) return;
        stopLoadingTimer();
        if (cardMap.has(w.id)) return ensureWordCardReady(targetIdx);
        errOut = false;
        errMsg = 'AI chưa trả về thẻ cho từ "' + w.word + '". Bạn có thể thử lại hoặc bỏ qua từ này.';
        retryAction = () => ensureWordCardReady(targetIdx);
        phase = 'error';
        render();
      } catch (e) {
        stopLoadingTimer();
        if (dead) return;
        errOut = e.code === 'het_luot';
        errMsg = errOut ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        retryAction = () => ensureWordCardReady(targetIdx);
        phase = 'error';
        render();
      }
    }

    async function startLearning(forceExtra) {
      const selAlb = album || '__all__';
      if (selAlb !== '__all__' && selAlb !== '__unassigned__' && !C.newWordsList(V, selAlb).length && WORDLISTS && (WORDLISTS.albums || []).some(a => a.album === selAlb)) {
        startLoading('Đang nhập album "' + albumTitleOf(selAlb) + '" vào sổ từ mới…');
        try { await importAlbumByName(selAlb); } catch (e) {
          stopLoadingTimer();
          if (!dead) { toast('Không nhập được album: ' + e.message, 'bad'); phase = 'setup'; render(); }
          return;
        }
      }
      if (dead) return;
      const quota = C.dailyNewQuota(ensureDay(), limit);
      const count = forceExtra ? limit : (quota.remaining > 0 ? quota.remaining : limit);
      queue = C.pickNewWordsForSession(V, selAlb, count);
      if (!queue.length) {
        stopLoadingTimer();
        toast('Không còn từ mới nào chờ học trong album này. Hãy chọn album khác!', 'bad');
        phase = 'setup';
        return render();
      }
      if (selAlb !== '__all__') { S.newWordAlbum = selAlb; save(); }
      seenIds = new Set(queue.map(w => w.id));
      cardMap = new Map();
      learnedSession = [];
      knownSkipped = [];
      idx = 0;
      queue.forEach(w => { if (w.learnCard) cardMap.set(w.id, w.learnCard); });
      const needFromBuf = queue.filter(w => !cardMap.has(w.id)).map(w => w.id);
      if (needFromBuf.length) {
        startLoading('Đang kiểm tra kho thẻ soạn sẵn…');
        try {
          const r = await api('/buffer/take?kind=new_word_cards&n=' + needFromBuf.length + '&wordIds=' + encodeURIComponent(needFromBuf.join(',')));
          if (!dead && r && Array.isArray(r.items)) attachCards(r.items);
        } catch (e) { /* sẽ gọi word_learn trực tiếp */ }
      }
      if (dead) return;
      ensureWordCardReady(0);
    }

    function markCurrentKnown() {
      if (phase !== 'learn' || step !== 1) return;
      const w = queue[idx];
      if (!w) return;
      const vi = V.findIndex(x => x.id === w.id);
      if (vi >= 0) {
        V[vi] = C.markWordKnown(V[vi], today());
        saveVocab();
      }
      knownSkipped.push(w);
      toast('Đã chuyển "' + w.word + '" vào hộp 4 (không tính vào hạn mức hôm nay)', 'ok');
      const repl = C.pickNewWordsForSession(V, album || '__all__', 1, seenIds);
      if (repl.length) {
        seenIds.add(repl[0].id);
        queue.push(repl[0]);
        if (repl[0].learnCard) cardMap.set(repl[0].id, repl[0].learnCard);
      }
      ensureWordCardReady(idx + 1);
    }

    function submitGuess(mode, optIdx) {
      if (phase !== 'learn' || step !== 2) return;
      const w = queue[idx];
      const card = cardMap.get(w.id);
      if (!card) return;
      if (mode === 'type') {
        const inp = $('#guessInp');
        guessDraft = (inp ? inp.value : guessDraft).trim();
        if (!guessDraft) return toast('Gõ nghĩa bạn đoán hoặc chọn 1 phương án bên dưới nhé');
        guessResult = { mode: 'type', text: guessDraft, ok: C.matchNewWordGuess(guessDraft, card.meaning_vi) };
      } else if (mode === 'mcq') {
        const g = guessOpts(card, 'step2');
        if (optIdx < 0 || optIdx >= g.options.length) return;
        const ok = optIdx === g.answer;
        if (ok) beepShort();
        guessResult = { mode: 'mcq', picked: optIdx, text: g.options[optIdx], ok };
      } else {
        guessResult = { mode: 'skip', text: '', ok: false };
      }
      step = 3;
      render();
    }

    function pickCheckOption(j) {
      if (phase !== 'learn' || step !== 4 || checkAnswered) return;
      const w = queue[idx];
      const card = cardMap.get(w.id);
      if (!card) return;
      if (checkSub === 0) {
        const g = guessOpts(card, 'step4');
        if (j < 0 || j >= g.options.length) return;
        const ok = j === g.answer;
        if (ok) { checkRightForWord++; beepShort(); }
        checkAnswered = { picked: j, answer: g.answer, ok, explain: 'Nghĩa đúng: ' + card.meaning_vi };
      } else {
        const cf = card.check_fill;
        if (j < 0 || j >= cf.options.length) return;
        const ok = j === cf.answer;
        if (ok) { checkRightForWord++; beepShort(); }
        checkAnswered = { picked: j, answer: cf.answer, ok, explain: cf.explain_vi };
      }
      render();
    }

    function advanceCheck() {
      if (phase !== 'learn' || step !== 4 || !checkAnswered) return;
      if (checkSub === 0) {
        checkSub = 1;
        checkAnswered = null;
        return render();
      }
      const w = queue[idx];
      const card = cardMap.get(w.id);
      learnedSession.push({ wordObj: w, card, checkOk: checkRightForWord });
      ensureWordCardReady(idx + 1);
    }

    function startMixReview() {
      stopLoadingTimer();
      if (!learnedSession.length) return finishSession();
      mixQs = C.buildNewWordMixQuestions(learnedSession, V);
      mixTotalFirst = mixQs.length;
      mixIdx = 0;
      mixPicked = null;
      mixRight = 0;
      phase = 'mix';
      render();
    }

    function pickMixOption(j) {
      if (phase !== 'mix' || mixPicked) return;
      const q = mixQs[mixIdx];
      if (!q || j < 0 || j >= q.options.length) return;
      const ok = j === q.answer;
      if (ok) {
        beepShort();
        if (!q.again) mixRight++;
      } else if (!q.again) {
        mixQs.push(Object.assign({}, q, { again: true }));
      }
      mixPicked = { picked: j, ok };
      render();
    }

    function advanceMix() {
      if (phase !== 'mix' || !mixPicked) return;
      mixIdx++;
      mixPicked = null;
      if (mixIdx >= mixQs.length) return finishSession();
      render();
    }

    function finishSession() {
      stopLoadingTimer();
      const dk = today();
      learnedSession.forEach(item => {
        const vi = V.findIndex(x => x.id === item.wordObj.id);
        if (vi >= 0) V[vi] = C.completeNewWord(V[vi], item.card, dk);
      });
      if (learnedSession.length > 0) {
        const d = ensureDay();
        d.newLearned = (d.newLearned || 0) + learnedSession.length;
        mixXp = learnedSession.length * C.XP.new_word + C.XP.new_word_session;
        addXp(mixXp);
        progress('vocab_new', learnedSession.length);
        celebrate();
      } else {
        mixXp = 0;
      }
      save(true);
      saveVocab(true);
      WORDLISTS = null;
      renderSidebar(routeKey());
      renderTop();
      phase = 'done';
      render();
    }

    function renderStepper(curStep) {
      const steps = ['Gặp từ', 'Đoán nghĩa', 'Lật thẻ', 'Kiểm tra ngay'];
      return `<div class="ladder">${steps.map((lb, si) => {
        const n = si + 1;
        const cls = n < curStep ? 'done' : n === curStep ? 'cur' : '';
        return `<span class="ladder-step ${cls}"><i>${n}</i>${lb}</span>`;
      }).join('')}</div>`;
    }

    function render() {
      const quota = C.dailyNewQuota(ensureDay(), limit);
      const ns = C.newVocabStats(V, ensureDay(), limit);
      const usingSample = WORDLISTS && WORDLISTS.usingSample;

      if (phase === 'setup') {
        const importedWithPending = ns.albums.filter(a => a.pending > 0);
        const importedKeys = new Set(importedWithPending.map(a => a.key));
        const catAlbums = (WORDLISTS && WORDLISTS.albums) || [];
        const extraCat = catAlbums.filter(a => !importedKeys.has(a.album));
        const optHtml = [
          ns.pending ? `<option value="__all__" ${album === '__all__' ? 'selected' : ''}>Tất cả từ mới trong sổ (${ns.pending} từ)</option>` : '',
          importedWithPending.length ? `<optgroup label="Đã nhập vào sổ">${importedWithPending.map(a => `<option value="${esc(a.key)}" ${album === a.key ? 'selected' : ''}>${esc(a.album ? albumTitleOf(a.album) : 'Chưa phân album')} (${a.pending} chờ học${a.wantLearn ? ', ' + a.wantLearn + ' chọn học' : ''})</option>`).join('')}</optgroup>` : '',
          catalogOptionsHtml(extraCat, album, a => (a.inVocab > 0 && a.newCount > 0 ? a.newCount + ' chờ học' : a.count + ' từ')),
        ].join('');
        const selNew = album ? C.newWordsList(V, album) : [];
        const selWant = selNew.filter(w => w.wantLearn).length;
        const isCoreAlbum = /^cốt lõi/i.test(album || '');
        const dailyReached = quota.remaining === 0;
        view.innerHTML = page(`
          ${gameHead('Học từ mới', 'Hôm nay ' + quota.learned + '/' + quota.limit, '', '#/tu-vung?tab=moi')}
          <div class="card card-pad learn-setup">
            <div class="eyebrow">${I('sparkles')}4 bước giúp nhớ lâu · Cuối lượt ôn trộn lẫn → vào hộp 1 (hẹn ôn ngày mai)</div>
            <h2 style="margin:0 0 6px">Bắt đầu lượt học từ mới</h2>
            <p class="small muted" style="margin:0 0 14px">Mỗi từ đi qua: <b>1. Gặp từ</b> (nghe phát âm, có nút <i>Đã biết rồi</i> vào hộp 4) → <b>2. Đoán nghĩa trước</b> trong câu → <b>3. Lật thẻ</b> (mẹo nhớ, gốc từ, họ từ, collocation, 2 ví dụ, đồng/trái nghĩa) → <b>4. Kiểm tra ngay</b> 2 câu.</p>
            <div class="setup-row">
              <span>Chọn album</span>
              <div class="select" style="flex:1;min-width:220px"><select id="learnAlbSel" style="width:100%;max-width:460px">${optHtml || '<option value="">Chưa có album</option>'}</select></div>
            </div>
            ${selNew.length ? `<div class="small muted">Album hiện có <b>${selNew.length}</b> từ chờ học${selWant ? ' (<b>' + selWant + '</b> từ đã chọn ở Lướt nhanh sẽ học trước)' : ''}.</div>` : (catalogReady ? '<div class="small muted">Album chưa nhập vào sổ; bấm Bắt đầu sẽ tự nhập (bỏ qua từ đã có).</div>' : '')}
            ${isCoreAlbum ? `<div class="banner warn">${I('lightbulb')}<span>Album <b>Cốt lõi</b> có nhiều từ rất quen thuộc (the, be, and…). Bạn nên bấm <b>Lướt nhanh album</b> trước để đánh dấu nhanh từ đã biết vào hộp 4!</span></div>` : ''}
            ${dailyReached ? `<div class="banner" style="background:var(--ok-soft);border-color:var(--ok-border)">${I('circle-check-big')}<span>Hôm nay bạn đã hoàn thành hạn mức <b>${quota.learned}/${quota.limit}</b> từ mới! Bạn vẫn có thể học thêm một lượt nữa nếu muốn.</span></div>` : ''}
            <div class="row" style="margin-top:14px">
              <button class="btn primary" data-act="start" ${!album && !ns.pending ? 'disabled' : ''}>${I('play')}${dailyReached ? 'Học thêm lượt mới (' + limit + ' từ)' : 'Bắt đầu học (' + quota.remaining + ' từ)'}</button>
              <button class="btn" data-act="go-skim" ${!album || album === '__all__' ? 'disabled' : ''}>${I('eye')}Lướt nhanh album trước</button>
              <a class="btn ghost sm" href="#/cai-dat">Chỉnh số từ/ngày (${limit})</a>
            </div>
          </div>
          ${renderWordlistAttribution(usingSample)}`, 'game');
        return;
      }

      if (phase === 'loading') {
        view.innerHTML = page(`
          ${gameHead('Học từ mới', esc(albumDisplayName(album)), '', '#/tu-vung?tab=moi')}
          <div class="card card-pad center-col">
            <div class="spinner"></div>
            <p>${esc(loadingLabel)} <b id="nwEl">${loadingSec}</b> giây</p>
            <p class="small muted">Soạn theo lô 5 từ bằng model nhanh và tự động soạn sẵn lô kế tiếp trong lúc bạn học.</p>
          </div>
          ${renderWordlistAttribution(usingSample)}`, 'game');
        return;
      }

      if (phase === 'error') {
        view.innerHTML = page(`
          ${gameHead('Học từ mới', 'Tạm dừng', '', '#/tu-vung?tab=moi')}
          <div class="card card-pad center-col">
            ${I('circle-alert', 'i-lg')}
            <h3>${errOut ? 'Tài khoản Antigravity hết lượt' : 'AI chưa soạn được thẻ từ mới'}</h3>
            <p class="muted">${esc(errMsg)}</p>
            <div class="row center">
              <button class="btn primary" data-act="retry">${I('rotate-ccw')}Thử lại</button>
              ${queue[idx] ? `<button class="btn" data-act="skip-err-word">Bỏ qua từ "${esc(queue[idx].word)}"</button>` : ''}
              ${learnedSession.length ? `<button class="btn" data-act="mix-now">Ôn trộn lẫn ${learnedSession.length} từ đã học</button>` : ''}
              <a class="btn ghost" href="#/tu-vung?tab=moi">Về Từ vựng</a>
            </div>
          </div>`, 'game');
        return;
      }

      if (phase === 'learn') {
        const w = queue[idx];
        const card = cardMap.get(w.id);
        const doneN = learnedSession.length;
        const totalExpected = doneN + (queue.length - idx);
        const progressText = 'Từ ' + (doneN + 1) + '/' + Math.max(doneN + 1, totalExpected);
        let cardBody = '';

        if (step === 1) {
          cardBody = `
            <div class="card card-pad center-col learn-card-step1">
              <div class="row center">${w.album ? `<span class="badge soft">${esc(albumTitleOf(w.album))}</span>` : ''}${card.pos ? `<span class="badge soft">${esc(C.normPos(card.pos))}</span>` : ''}${wordLevelText(w.word) ? `<span class="badge soft" title="Mức trình độ theo từng nguồn">${esc(wordLevelText(w.word))}</span>` : ''}</div>
              <div class="learn-big-word">${esc(card.word || w.word)}</div>
              ${w.pattern ? `<div class="small muted" title="Dạng đầy đủ của cụm: sb = ai đó, sth = cái gì đó">${esc(w.pattern)}</div>` : ''}
              ${card.ipa ? `<div class="learn-ipa">${esc(card.ipa)}</div>` : ''}
              <div class="row center" style="margin-top:4px">
                <button class="btn" data-say="${esc(card.word || w.word)}">${I('volume-2')}Nghe phát âm <kbd>Space</kbd></button>
                <button class="btn ghost sm" data-say-slow="${esc(card.word || w.word)}">Nghe chậm</button>
              </div>
              <div class="learn-step1-acts">
                <button class="btn primary" data-act="to-guess">Tiếp: Đoán nghĩa trong câu ${I('arrow-right')} <kbd>Enter</kbd></button>
                <button class="btn" data-act="known" title="Chuyển thẳng vào hộp 4, không tính vào hạn mức từ mới hôm nay">${I('check')}Đã biết rồi (vào hộp 4) <kbd>K</kbd></button>
              </div>
              <p class="small muted">Từ bạn đã quen thuộc thì bấm <b>Đã biết rồi</b>: chuyển thẳng vào hộp 4 và không tốn hạn mức ${limit} từ mới hôm nay.</p>
            </div>`;
        } else if (step === 2) {
          const g = guessOpts(card, 'step2');
          cardBody = `
            <div class="card q-card">
              <div class="q-inner">
                <div class="q-meta">
                  <span class="badge soft">Bước 2/4 · Đoán nghĩa trước</span>
                  <button class="icon-btn" data-say="${esc(card.guess_sentence)}" title="Nghe câu ví dụ">${I('volume-2')}</button>
                  <span class="spacer"></span>
                  <b>${esc(card.word)}</b> <span class="muted">${esc(card.ipa)}</span>
                </div>
                <div class="learn-guess-sent">${formatHighlight(card.guess_sentence, card.word)}</div>
                <div class="small muted" style="margin:12px 0 6px">Tự đoán nghĩa trước khi lật thẻ giúp não nhớ lâu hơn. Bạn có thể gõ nhanh hoặc chọn 1 trong 4 nghĩa:</div>
                <form class="row" id="guessForm" style="margin-bottom:14px">
                  <input class="input" id="guessInp" placeholder="Gõ nghĩa tiếng Việt bạn đoán…" value="${esc(guessDraft)}" style="flex:1;min-width:200px" autocomplete="off">
                  <button class="btn primary" type="submit">Đoán &amp; Lật thẻ <kbd>Enter</kbd></button>
                </form>
                <div class="opts">${g.options.map((o, j) => `<button class="opt" data-gopt="${j}"><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`).join('')}</div>
                <div class="row" style="margin-top:12px;justify-content:flex-end">
                  <button class="btn ghost sm" data-act="guess-skip">Chưa đoán được, lật xem luôn</button>
                </div>
              </div>
            </div>`;
        } else if (step === 3) {
          let guessBanner = '';
          if (guessResult && guessResult.mode === 'mcq') {
            guessBanner = `<div class="explain ${guessResult.ok ? 'ok' : 'bad'}" style="margin-top:0;margin-bottom:14px"><div class="verdict">${I(guessResult.ok ? 'circle-check-big' : 'info')}${guessResult.ok ? 'Bạn đoán chuẩn rồi!' : 'Bạn chọn: "' + esc(guessResult.text) + '"'}</div>${guessResult.ok ? '' : '<p>Nghĩa đúng ở ngay bên dưới, xem mẹo nhớ để khắc sâu nhé!</p>'}</div>`;
          } else if (guessResult && guessResult.mode === 'type') {
            guessBanner = `<div class="explain ${guessResult.ok ? 'ok' : ''}" style="margin-top:0;margin-bottom:14px"><div class="verdict">${I(guessResult.ok ? 'circle-check-big' : 'info')}${guessResult.ok ? 'Khá sát nghĩa rồi!' : 'Bạn đã đoán: "' + esc(guessResult.text) + '"'}</div><p>Đối chiếu với nghĩa chuẩn bên dưới để ghi nhớ nhé.</p></div>`;
          }
          const famHtml = (card.word_family || []).length
            ? `<div class="learn-sec"><div class="learn-sec-title">Họ từ (Word family)</div><div class="chip-grid">${card.word_family.map(f => `<span class="word-chip"><b>${esc(f.word)}</b>${f.pos ? ` <small class="muted">(${esc(f.pos)})</small>` : ''}${f.meaning_vi ? ` · ${esc(f.meaning_vi)}` : ''}</span>`).join('')}</div></div>`
            : '';
          const colHtml = (card.collocations || []).length
            ? `<div class="learn-sec"><div class="learn-sec-title">Collocations hay dùng</div><div class="colloc-list">${card.collocations.map(c => `<div class="colloc-item"><button class="icon-btn" data-say="${esc(c.en)}" title="Nghe">${I('volume-2')}</button><div><b>${esc(c.en)}</b>${c.vi ? `<span>${esc(c.vi)}</span>` : ''}</div></div>`).join('')}</div></div>`
            : '';
          const exHtml = (card.examples || []).length
            ? `<div class="learn-sec"><div class="learn-sec-title">Ví dụ ngữ cảnh IELTS / TOEIC</div><div class="grammar-ex-list">${card.examples.map(ex => `<div class="grammar-ex-card"><div class="row" style="align-items:flex-start"><button class="icon-btn" data-say="${esc(ex.en)}" title="Nghe ví dụ">${I('volume-2')}</button><div style="flex:1;min-width:0"><div>${formatHighlight(ex.en, card.word)}</div>${ex.vi ? `<div class="small muted" style="margin-top:3px">${esc(ex.vi)}</div>` : ''}</div></div></div>`).join('')}</div></div>`
            : '';
          const synAntHtml = ((card.synonyms || []).length || (card.antonyms || []).length)
            ? `<div class="learn-sec syn-ant-row">${(card.synonyms || []).length ? `<div><span class="learn-sec-title">Đồng nghĩa</span><div class="chip-grid">${card.synonyms.map(s => `<span class="badge ok">${esc(s)}</span>`).join('')}</div></div>` : ''}${(card.antonyms || []).length ? `<div><span class="learn-sec-title">Trái nghĩa</span><div class="chip-grid">${card.antonyms.map(s => `<span class="badge bad">${esc(s)}</span>`).join('')}</div></div>` : ''}</div>`
            : '';

          cardBody = `
            <div class="card card-pad learn-reveal">
              ${guessBanner}
              <div class="learn-reveal-head">
                <button class="icon-btn" data-say="${esc(card.word)}" title="Nghe phát âm">${I('volume-2', 'i-lg')}</button>
                <div style="flex:1;min-width:0">
                  <div class="row"><span class="learn-rev-word">${esc(card.word)}</span><span class="muted">${esc(card.ipa)}</span>${card.pos ? `<span class="badge soft">${esc(C.normPos(card.pos))}</span>` : ''}</div>
                  ${card.phonetic_vi ? `<div class="wg-phonetic" style="margin-top:6px">${I('volume-2')}<span>Đọc chữ Latin: <b>${esc(card.phonetic_vi)}</b></span></div>` : ''}
                  <div class="learn-rev-vi">${esc(card.meaning_vi)}</div>
                  <div class="small muted">${esc(card.definition_en)}</div>
                  ${card.explain_vi ? `<div class="wg-explain" style="margin-top:8px">${nl2br(card.explain_vi)}</div>` : ''}
                </div>
              </div>
              <div class="mnemonic-box">
                <div class="mnemonic-head">${I('lightbulb')}<b>Mẹo nhớ (phiên âm &amp; gốc Latin)</b></div>
                ${card.etymology_vi ? `<div class="etym-line"><b>Gốc từ:</b> ${esc(card.etymology_vi)}</div>` : ''}
                <div${card.etymology_vi ? ' style="margin-top:6px"' : ''}>${nl2br(card.mnemonic_vi)}</div>
              </div>
              ${famHtml}
              ${colHtml}
              ${exHtml}
              ${synAntHtml}
              <div class="row" style="margin-top:16px">
                <button class="btn ghost sm" data-act="report-card">${I('flag')}Báo sai</button>
                <span class="spacer"></span>
                <button class="btn primary" data-act="to-check">Tiếp: Kiểm tra ngay (2 câu) ${I('arrow-right')} <kbd>Enter</kbd></button>
              </div>
            </div>`;
        } else {
          // Step 4: Kiểm tra ngay (2 câu nhỏ: 0 = chọn nghĩa, 1 = điền từ vào câu)
          let qPrompt = '', qBodyHtml = '', opts = [], ansIdx = 0;
          if (checkSub === 0) {
            const g = guessOpts(card, 'step4');
            qPrompt = 'Câu 1/2 · Chọn nghĩa đúng';
            qBodyHtml = `<div class="row"><button class="icon-btn" data-say="${esc(card.word)}">${I('volume-2')}</button><b>${esc(card.word)}</b><span class="muted">${esc(card.ipa)}</span></div>`;
            opts = g.options;
            ansIdx = g.answer;
          } else {
            const cf = card.check_fill;
            qPrompt = 'Câu 2/2 · Điền từ vào câu';
            qBodyHtml = esc(cf.sentence).replace('____', '<span class="blank">____</span>');
            opts = cf.options;
            ansIdx = cf.answer;
          }
          const isLastWord = idx >= queue.length - 1;
          const nextBtnLabel = checkSub === 0
            ? 'Câu 2/2 ' + I('arrow-right')
            : (isLastWord ? 'Vào ôn trộn lẫn cuối lượt ' + I('arrow-right') : 'Từ tiếp theo ' + I('arrow-right'));
          cardBody = `
            <div class="card q-card">
              <div class="q-inner">
                <div class="q-meta"><span class="badge soft">Bước 4/4 · Kiểm tra ngay</span><span>${qPrompt}</span></div>
                <div class="q-body big">${qBodyHtml}</div>
                <div class="opts">${opts.map((o, j) => {
                  let cls = '';
                  if (checkAnswered) {
                    if (j === ansIdx) cls = ' right';
                    else if (j === checkAnswered.picked) cls = ' wrong';
                    else cls = ' dim';
                  }
                  return `<button class="opt${cls}" data-copt="${j}" ${checkAnswered ? 'disabled' : ''}><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`;
                }).join('')}</div>
                ${checkAnswered ? `<div class="explain ${checkAnswered.ok ? 'ok' : 'bad'}"><div class="verdict">${I(checkAnswered.ok ? 'circle-check-big' : 'circle-x')}${checkAnswered.ok ? 'Chính xác!' : 'Chưa đúng rồi'}</div><p>${esc(checkAnswered.explain)}</p></div>
                  <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn primary" data-act="check-next">${nextBtnLabel} <kbd>Enter</kbd></button></div>` : ''}
              </div>
            </div>`;
        }

        view.innerHTML = page(`
          <div class="game-head">
            <a class="btn ghost sm" href="#/tu-vung?tab=moi">${I('chevron-left')}Từ vựng</a>
            <b>Học từ mới</b>
            <span class="spacer"></span>
            <span class="pill">${progressText}</span>
            ${knownSkipped.length ? `<span class="pill">Đã biết: <b>${knownSkipped.length}</b></span>` : ''}
            ${learnedSession.length ? `<button class="btn sm" data-act="mix-now">Ôn trộn lẫn (${learnedSession.length})</button>` : ''}
          </div>
          ${renderStepper(step)}
          ${cardBody}
          ${renderWordlistAttribution(usingSample)}`, 'game');

        if (step === 2) {
          const form = $('#guessForm');
          if (form) form.onsubmit = ev => { ev.preventDefault(); submitGuess('type'); };
        }
        return;
      }

      if (phase === 'mix') {
        const q = mixQs[mixIdx];
        let bodyHtml = '';
        if (q.type === 'fill') {
          bodyHtml = `<div class="q-body big">${esc(q.sentence).replace('____', '<span class="blank">____</span>')}</div>`;
        } else if (q.type === 'word_to_meaning') {
          bodyHtml = `<div class="q-body big"><div class="row"><button class="icon-btn" data-say="${esc(q.word)}">${I('volume-2')}</button><b>${esc(q.word)}</b><span class="muted">${esc(q.ipa)}</span></div></div>`;
        } else {
          bodyHtml = `<div class="q-body big">${esc(q.meaning_vi)}${q.definition_en ? `<div class="small muted" style="margin-top:4px">${esc(q.definition_en)}</div>` : ''}</div>`;
        }
        view.innerHTML = page(`
          ${gameHead('Ôn trộn lẫn cuối lượt', (mixIdx + 1) + '/' + mixQs.length, 'Đúng ' + mixRight + '/' + mixTotalFirst, '#/tu-vung?tab=moi')}
          <div class="card q-card">
            <div class="progress"><i style="width:${Math.round((100 * mixIdx) / Math.max(1, mixQs.length))}%"></i></div>
            <div class="q-inner">
              <div class="q-meta"><span class="badge soft">Ôn trộn lẫn</span><span>${esc(q.prompt)}</span>${q.again ? '<span class="badge warn">ôn lại câu vừa nhầm</span>' : ''}</div>
              ${bodyHtml}
              <div class="opts">${q.options.map((o, j) => {
                let cls = '';
                if (mixPicked) {
                  if (j === q.answer) cls = ' right';
                  else if (j === mixPicked.picked) cls = ' wrong';
                  else cls = ' dim';
                }
                return `<button class="opt${cls}" data-mopt="${j}" ${mixPicked ? 'disabled' : ''}><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`;
              }).join('')}</div>
              ${mixPicked ? `<div class="explain ${mixPicked.ok ? 'ok' : 'bad'}"><div class="verdict">${I(mixPicked.ok ? 'circle-check-big' : 'circle-x')}${mixPicked.ok ? 'Nhớ chuẩn!' : 'Chưa đúng — sẽ hỏi lại cuối lượt nhé'}</div><p>${esc(q.explain_vi)}</p></div>
                <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn primary" data-act="mix-next">${mixIdx >= mixQs.length - 1 ? 'Hoàn tất &amp; lưu vào hộp 1' : 'Câu tiếp theo ' + I('arrow-right')} <kbd>Enter</kbd></button></div>` : ''}
            </div>
          </div>
          ${renderWordlistAttribution(usingSample)}`, 'game');
        return;
      }

      // phase === 'done'
      const learnedHtml = learnedSession.length
        ? `<div class="mistakes"><div class="res-title">Các từ vừa học (đã vào hộp 1 · hẹn ôn ngày mai)</div>${learnedSession.map(x => `<div class="issue"><div><button class="icon-btn" data-say="${esc(x.card.word)}">${I('volume-2')}</button><b>${esc(x.card.word)}</b> <span class="muted small">${esc(x.card.ipa)}</span> <span class="badge boxb b1">Hộp 1</span></div><span>${esc(x.card.meaning_vi)}</span></div>`).join('')}</div>`
        : '';
      const knownHtml = knownSkipped.length
        ? `<div class="mistakes"><div class="res-title">Các từ bấm "Đã biết rồi" (đã vào hộp 4 · không tốn hạn mức ngày)</div><div class="chip-grid" style="margin-top:6px">${knownSkipped.map(w => `<span class="badge ok">${esc(w.word)}</span>`).join('')}</div></div>`
        : '';
      view.innerHTML = page(`
        ${gameHead('Học từ mới', 'Xong!', '', '#/tu-vung?tab=moi')}
        <div class="card card-pad center-col endcard">
          <div class="big-emoji">${learnedSession.length ? '🎉' : '⚡'}</div>
          <h2>${learnedSession.length ? 'Xong lượt học từ mới!' : 'Đã lướt nhanh các từ quen thuộc!'}</h2>
          <div class="endstats">
            <div><b>${learnedSession.length}</b><span>Từ mới vào hộp 1</span></div>
            ${learnedSession.length ? `<div><b>${mixRight}/${mixTotalFirst}</b><span>Ôn trộn lẫn</span></div>` : ''}
            ${knownSkipped.length ? `<div><b>${knownSkipped.length}</b><span>Đã biết (hộp 4)</span></div>` : ''}
            <div><b>+${mixXp}</b><span>XP</span></div>
          </div>
          ${learnedHtml}
          ${knownHtml}
          <div class="row center" style="margin-top:8px">
            <button class="btn primary" data-act="again">${I('rotate-ccw')}Học lượt tiếp</button>
            <a class="btn" href="#/tu-vung?tab=moi">Về Từ mới</a>
            <a class="btn ghost" href="#/">Hôm nay</a>
          </div>
        </div>
        ${renderWordlistAttribution(usingSample)}`, 'game');
    }

    view.oninput = e => { if (e.target.id === 'guessInp') guessDraft = e.target.value; };
    view.onchange = e => {
      if (e.target.id === 'learnAlbSel') {
        album = e.target.value;
        S.newWordAlbum = album; save();
        if (album && album !== '__all__' && C.newWordsList(V, album).length) {
          api('/buffer/warm', 'POST', { kinds: ['new_word_cards'], album }).catch(() => {});
        }
        render();
      }
    };
    view.onclick = e => {
      const say = e.target.closest('[data-say]');
      if (say) return speak(say.dataset.say);
      const slow = e.target.closest('[data-say-slow]');
      if (slow) return speak(slow.dataset.saySlow, { rate: 0.62 });
      const go = e.target.closest('[data-gopt]');
      if (go) return submitGuess('mcq', Number(go.dataset.gopt));
      const co = e.target.closest('[data-copt]');
      if (co) return pickCheckOption(Number(co.dataset.copt));
      const mo = e.target.closest('[data-mopt]');
      if (mo) return pickMixOption(Number(mo.dataset.mopt));
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'start') {
        const q = C.dailyNewQuota(ensureDay(), limit);
        return startLearning(q.remaining === 0);
      }
      if (act === 'go-skim') {
        if (album && album !== '__all__') location.hash = '#/tu-vung/luot-nhanh?album=' + encodeURIComponent(album);
        return;
      }
      if (act === 'to-guess') { step = 2; guessDraft = ''; return render(); }
      if (act === 'known') return markCurrentKnown();
      if (act === 'guess-skip') return submitGuess('skip');
      if (act === 'to-check') { step = 4; checkSub = 0; checkAnswered = null; checkRightForWord = 0; return render(); }
      if (act === 'check-next') return advanceCheck();
      if (act === 'mix-now') return startMixReview();
      if (act === 'mix-next') return advanceMix();
      if (act === 'again') { phase = 'setup'; return render(); }
      if (act === 'retry' && retryAction) {
        return (errOut ? api('/ai/retry', 'POST') : Promise.resolve()).catch(() => {}).then(retryAction);
      }
      if (act === 'skip-err-word') return ensureWordCardReady(idx + 1);
      if (act === 'report-card') {
        const w = queue[idx];
        return report({ kind: 'word_learn', word: w && w.word, card: w && cardMap.get(w.id) });
      }
    };
    document.onkeydown = e => {
      const inField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
      if (phase === 'learn') {
        const w = queue[idx];
        if (!w) return;
        if (step === 1 && !inField) {
          if (e.code === 'Space') { e.preventDefault(); return speak(w.word); }
          if (e.key === 'Enter') { e.preventDefault(); step = 2; guessDraft = ''; return render(); }
          if (e.key === 'k' || e.key === 'K') { e.preventDefault(); return markCurrentKnown(); }
        } else if (step === 2 && !inField && /^[1-4]$/.test(e.key)) {
          e.preventDefault(); return submitGuess('mcq', Number(e.key) - 1);
        } else if (step === 3 && !inField && e.key === 'Enter') {
          e.preventDefault(); step = 4; checkSub = 0; checkAnswered = null; checkRightForWord = 0; return render();
        } else if (step === 4 && !inField) {
          if (!checkAnswered && /^[1-4]$/.test(e.key)) { e.preventDefault(); return pickCheckOption(Number(e.key) - 1); }
          if (checkAnswered && e.key === 'Enter') { e.preventDefault(); return advanceCheck(); }
        }
      } else if (phase === 'mix' && !inField) {
        if (!mixPicked && /^[1-4]$/.test(e.key)) { e.preventDefault(); return pickMixOption(Number(e.key) - 1); }
        if (mixPicked && e.key === 'Enter') { e.preventDefault(); return advanceMix(); }
      }
    };

    render();
    loadWordlists(false).then(() => {
      if (dead) return;
      catalogReady = true;
      if (!album && WORDLISTS && WORDLISTS.albums && WORDLISTS.albums.length) album = WORDLISTS.albums[0].album;
      if (phase === 'setup') render();
    }).catch(() => {});
  }

  // ---------------- Lướt nhanh album (#/tu-vung/luot-nhanh, mục 4) ----------------
  function viewSkimAlbum() {
    let dead = false;
    onCleanup(() => { dead = true; });
    let album = routeQuery().get('album') || defaultNewAlbum();
    let list = [], idx = 0, knownN = 0, wantN = 0, undoStack = [], busy = false;

    async function loadAlbumQueue(alb) {
      album = alb || '';
      if (!album || album === '__all__') {
        list = C.newWordsList(V, '__all__').filter(w => !w.wantLearn);
        idx = 0; knownN = 0; wantN = 0; undoStack = [];
        return render();
      }
      S.newWordAlbum = album; save();
      if (!C.newWordsList(V, album).length && WORDLISTS && (WORDLISTS.albums || []).some(a => a.album === album)) {
        busy = true; render();
        try { await importAlbumByName(album); } catch (e) { toast('Không nhập được album: ' + e.message, 'bad'); }
        busy = false;
        if (dead) return;
      }
      list = C.newWordsList(V, album).filter(w => !w.wantLearn);
      idx = 0; knownN = 0; wantN = 0; undoStack = [];
      if (list.length) api('/buffer/warm', 'POST', { kinds: ['new_word_cards'], album }).catch(() => {});
      render();
    }

    function decide(act) {
      if (busy || idx >= list.length) return;
      const w = list[idx];
      const vi = V.findIndex(x => x.id === w.id);
      const prev = vi >= 0 ? Object.assign({}, V[vi]) : Object.assign({}, w);
      if (act === 'known') {
        if (vi >= 0) V[vi] = C.markWordKnown(V[vi], today());
        knownN++;
      } else {
        if (vi >= 0) V[vi] = C.markWordWantLearn(V[vi]);
        wantN++;
      }
      undoStack.push({ id: w.id, prev, act });
      saveVocab();
      idx++;
      render();
    }

    function undo() {
      if (busy || !undoStack.length || idx <= 0) return;
      const last = undoStack.pop();
      const vi = V.findIndex(x => x.id === last.id);
      if (vi >= 0) V[vi] = C.unmarkWordSkim(V[vi], last.prev);
      if (last.act === 'known') knownN = Math.max(0, knownN - 1);
      else wantN = Math.max(0, wantN - 1);
      saveVocab();
      idx--;
      render();
    }

    function render() {
      const usingSample = WORDLISTS && WORDLISTS.usingSample;
      const catAlbums = (WORDLISTS && WORDLISTS.albums) || [];
      const ns = C.newVocabStats(V, ensureDay(), SET.dailyNewWords);
      const alreadyWant = album ? C.newWordsList(V, album).filter(w => w.wantLearn).length : ns.wantLearn;
      const skimImported = ns.albums.filter(a => a.pending > 0);
      const skimKeys = new Set(skimImported.map(a => a.key));
      const skimExtra = catAlbums.filter(a => !skimKeys.has(a.album));
      const albSelect = `<div class="select" style="flex:1;min-width:200px"><select id="skimAlbSel" style="width:100%;max-width:420px">${
        (skimImported.length ? `<optgroup label="Đã nhập vào sổ">${skimImported.map(a => `<option value="${esc(a.key)}" ${album === a.key ? 'selected' : ''}>${esc(a.album ? albumTitleOf(a.album) : 'Chưa phân album')} (${a.pending} chờ học)</option>`).join('')}</optgroup>` : '') +
        catalogOptionsHtml(skimExtra, album, a => a.count + ' từ')
      }</select></div>`;

      if (busy) {
        view.innerHTML = page(`${gameHead('Lướt nhanh album', esc(albumDisplayName(album)), '', '#/tu-vung?tab=moi')}<div class="card card-pad center-col"><div class="spinner"></div><p>Đang nạp danh sách từ của album…</p></div>`, 'game');
        return;
      }

      let body = '';
      if (idx < list.length) {
        const w = list[idx];
        const pct = Math.round((100 * idx) / Math.max(1, list.length));
        body = `
          <div class="card card-pad skim-card">
            <div class="progress thin" style="width:100%"><i style="width:${pct}%"></i></div>
            <div class="row" style="width:100%">
              <span class="small muted">Từ ${idx + 1}/${list.length}</span>
              <span class="spacer"></span>
              <span class="badge ok">Chọn học: ${alreadyWant}</span>
              <span class="badge soft">Đã biết (hộp 4): ${knownN}</span>
            </div>
            <div class="skim-word">${esc(w.word)}</div>
            ${w.pattern ? `<div class="small muted" title="Dạng đầy đủ của cụm: sb = ai đó, sth = cái gì đó">${esc(w.pattern)}</div>` : ''}
            ${w.ipa || w.pos ? `<div class="small muted">${esc(w.ipa || '')}${w.pos ? ' · ' + esc(w.pos) : ''}</div>` : ''}
            ${wordLevelText(w.word) ? `<span class="badge soft" title="Mức trình độ theo từng nguồn">${esc(wordLevelText(w.word))}</span>` : ''}
            <button class="btn sm ghost" data-say="${esc(w.word)}">${I('volume-2')}Nghe phát âm <kbd>Space</kbd></button>
            <div class="skim-btns">
              <button class="btn skim-btn known" data-act="known">${I('check')}<span><b>Đã biết</b><small>Vào hộp 4 · không tốn hạn mức</small></span><kbd>1</kbd></button>
              <button class="btn primary skim-btn learn" data-act="learn">${I('sparkles')}<span><b>Học từ này</b><small>Đưa lên đầu lượt học</small></span><kbd>2</kbd></button>
            </div>
            <div class="row" style="width:100%;margin-top:8px">
              <button class="btn sm ghost" data-act="undo" ${undoStack.length ? '' : 'disabled'}>${I('rotate-ccw')}Hoàn tác <kbd>Z</kbd></button>
              <span class="spacer"></span>
              ${alreadyWant ? `<button class="btn sm primary" data-act="go-learn">Vào học ngay (${alreadyWant} từ đã chọn) ${I('arrow-right')}</button>` : ''}
            </div>
          </div>`;
      } else {
        body = `
          <div class="card card-pad center-col endcard">
            <div class="big-emoji">⚡</div>
            <h2>${list.length ? 'Đã lướt xong album!' : 'Không còn từ chưa lướt trong album này'}</h2>
            <p class="muted">Các từ bạn chọn <b>Học từ này</b> sẽ được ưu tiên đưa vào đầu lượt học 4 bước; các từ <b>Đã biết</b> đã chuyển thẳng vào hộp 4.</p>
            <div class="endstats">
              <div><b>${alreadyWant}</b><span>Từ sẵn sàng học</span></div>
              <div><b>${knownN}</b><span>Đã biết (hộp 4)</span></div>
            </div>
            <div class="row center">
              ${alreadyWant || C.newWordsList(V, album).length ? `<button class="btn primary" data-act="go-learn">${I('play')}Bắt đầu học từ mới ngay</button>` : ''}
              <a class="btn" href="#/tu-vung?tab=moi">Chọn album khác</a>
            </div>
          </div>`;
      }

      view.innerHTML = page(`
        ${gameHead('Lướt nhanh album', esc(albumDisplayName(album)), '', '#/tu-vung?tab=moi')}
        <div class="card toolbar" style="margin-bottom:14px">
          <span class="small muted">Album:</span>
          ${albSelect}
        </div>
        ${body}
        ${renderWordlistAttribution(usingSample)}`, 'game');
    }

    view.onchange = e => {
      if (e.target.id === 'skimAlbSel') loadAlbumQueue(e.target.value);
    };
    view.onclick = async e => {
      const say = e.target.closest('[data-say]');
      if (say) return speak(say.dataset.say);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'known') return decide('known');
      if (act === 'learn') return decide('learn');
      if (act === 'undo') return undo();
      if (act === 'go-learn') {
        await flushVocabNow();
        WORDLISTS = null;
        location.hash = '#/tu-vung/hoc-moi' + (album ? '?album=' + encodeURIComponent(album) : '');
      }
    };
    document.onkeydown = e => {
      if (busy || (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT'))) return;
      if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); return decide('known'); }
      if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); return decide('learn'); }
      if (e.code === 'Space' && idx < list.length) { e.preventDefault(); return speak(list[idx].word); }
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); return undo(); }
    };

    loadWordlists(false).then(() => {
      if (dead) return;
      if (!album && WORDLISTS && WORDLISTS.albums && WORDLISTS.albums.length) album = WORDLISTS.albums[0].album;
      loadAlbumQueue(album);
    }).catch(() => { if (!dead) loadAlbumQueue(album); });
  }

  // ================= NGỮ PHÁP (Mục 2) =================
  function cleanSpeakEn(s) {
    return String(s || '').replace(/\([^)]*Sai:[^)]*\)/gi, '').replace(/Đúng:\s*/gi, '').replace(/Sai:\s*[^/]+/gi, '').split('/')[0].trim();
  }
  function renderGrammarRow(t, k, priMap) {
    const st = C.grammarEntry(t, S.grammar, k);
    const pri = priMap.get(t.id);
    const isDueNow = !!pri || st.priority || st.due <= k;
    return `<a class="list-row grammar-row" href="#/ngu-phap/${encodeURIComponent(t.id)}">
      <div class="title">
        <b>${esc(t.title)}${t.source === 'bo-sung' ? ' <span class="badge soft">TOEIC S&amp;W</span>' : ''}${pri ? ' <span class="badge warn">ưu tiên</span>' : ''}</b>
        <span>${pri && pri.why_vi ? esc(pri.why_vi) : esc(t.rule)}</span>
      </div>
      <span class="badge boxb b${st.box}">Hộp ${st.box}</span>
      <span class="small muted hide-sm due">${isDueNow ? 'đến hạn' : 'ôn ' + viDate(st.due).slice(0, 5)}</span>
      <span class="chev">${I('chevron-right')}</span>
    </a>`;
  }

  function viewGrammar() {
    const k = today();
    const topics = GRAMMAR.topics || [];
    const groups = (GRAMMAR.groups && GRAMMAR.groups.length) ? GRAMMAR.groups : Array.from(new Set(topics.map(t => t.group)));
    if (!topics.length) {
      view.innerHTML = page(`${head('Ngữ pháp', 'Chưa tải được dữ liệu chủ điểm ngữ pháp (data/grammar/topics.json).', 'Học')}<div class="card card-pad empty">Kiểm tra lại file <code>data/grammar/topics.json</code>.</div>`);
      return;
    }
    api('/buffer/warm', 'POST', { kinds: ['grammar_spot'] }).catch(() => {});
    const gs = C.grammarStats(topics, S.grammar, S.studyPlan, k);
    const dueItems = C.grammarDueList(topics, S.grammar, S.studyPlan, k);
    const priMap = new Map(((S.studyPlan && S.studyPlan.grammarPriority) || []).map(p => [p.id, p]));
    const maxBox = Math.max(1, ...gs.boxes.slice(1));
    const groupCounts = new Map();
    topics.forEach(t => groupCounts.set(t.group, (groupCounts.get(t.group) || 0) + 1));
    const bestSpot = (S.best && S.best.grammarSpot) || 0;
    let query = '', selGroup = '', mode = 'all', showAllDue = false;

    function renderDueSection() {
      const box = $('#gDueBox');
      if (!box) return;
      if (!dueItems.length) {
        box.innerHTML = `<div class="card card-pad small muted">Hôm nay chưa có chủ điểm nào đến hạn. Bạn có thể chọn bất kỳ chủ điểm nào bên dưới để luyện hoặc chơi Sửa lỗi 60 giây!</div>`;
        return;
      }
      const shown = showAllDue ? dueItems : dueItems.slice(0, 8);
      box.innerHTML = `<div class="card">${shown.map(item => {
        const t = item.topic;
        const st = item.state;
        return `<a class="list-row grammar-row" href="#/ngu-phap/${encodeURIComponent(t.id)}">
          <div class="title">
            <b>${esc(t.title)} ${item.priority ? '<span class="badge warn">ưu tiên</span>' : '<span class="badge soft">đến hạn</span>'}</b>
            <span>${item.why_vi ? esc(item.why_vi) : esc(t.group) + ' · ' + esc(t.rule)}</span>
          </div>
          <span class="badge boxb b${st.box}">Hộp ${st.box}</span>
          <span class="chev">${I('chevron-right')}</span>
        </a>`;
      }).join('')}${dueItems.length > 8 ? `<div class="grammar-more"><button class="btn ghost sm" data-act="toggle-due">${showAllDue ? 'Thu gọn danh sách cần ôn' : 'Xem tất cả ' + dueItems.length + ' chủ điểm cần ôn'}</button></div>` : ''}</div>`;
    }

    function renderList() {
      const el = $('#grammarList');
      if (!el) return;
      const filtered = C.filterGrammarTopics(topics, { query, group: selGroup, mode, grammarMap: S.grammar, studyPlan: S.studyPlan, today: k });
      const countEl = $('#gFoundCount');
      if (countEl) countEl.textContent = filtered.length + '/' + topics.length + ' chủ điểm';
      if (!filtered.length) {
        el.innerHTML = '<div class="card card-pad empty">Không có chủ điểm nào khớp với bộ lọc hiện tại.</div>';
        return;
      }
      const byGroup = new Map();
      filtered.forEach(t => {
        if (!byGroup.has(t.group)) byGroup.set(t.group, []);
        byGroup.get(t.group).push(t);
      });
      const order = groups.filter(g => byGroup.has(g)).concat(Array.from(byGroup.keys()).filter(g => !groups.includes(g)));
      el.innerHTML = order.map(g => {
        const list = byGroup.get(g);
        const dueN = list.filter(t => { const st = C.grammarEntry(t, S.grammar, k); return priMap.has(t.id) || st.priority || st.due <= k; }).length;
        return `<div class="card grammar-group">
          <div class="grammar-group-head"><b>${esc(g)}</b><span class="spacer"></span>${dueN ? `<span class="badge warn">${dueN} cần ôn</span>` : ''}<span class="badge soft">${list.length} chủ điểm</span></div>
          ${list.map(t => renderGrammarRow(t, k, priMap)).join('')}
        </div>`;
      }).join('');
    }

    view.innerHTML = page(`
      ${head('Ngữ pháp', 'Hệ thống chủ điểm ngữ pháp theo nhóm, kèm giải thích dễ hiểu bằng AI, bài luyện 6 câu mức Vừa → Khó (trộn nhiều dạng) và chấm điểm công bằng theo Leitner.', 'TOEIC S&W')}
      ${renderTodayHereCard('grammar')}
      <div class="grid cols-3">
        <div class="card stat"><div class="k">${I('book-open')}Tổng chủ điểm</div><div class="v">${gs.total}</div><div class="s">Từ sheet + bổ sung TOEIC S&amp;W</div></div>
        <div class="card stat"><div class="k">${I('clock')}Cần ôn hôm nay</div><div class="v">${gs.due}</div><div class="s">${gs.priorityCount ? gs.priorityCount + ' chủ điểm ưu tiên từ lỗi gần đây' : 'Theo lịch Leitner hằng ngày'}</div></div>
        <div class="card stat"><div class="k">${I('trophy')}Đã vững (hộp 4–5)</div><div class="v">${gs.mastered}</div>
          <div class="boxes">${[1, 2, 3, 4, 5].map(b => `<div title="Hộp ${b}: ${gs.boxes[b]} chủ điểm"><i class="b${b}" style="height:${Math.max(4, Math.round((40 * gs.boxes[b]) / maxBox))}px"></i><span>${b}</span></div>`).join('')}</div></div>
      </div>
      <div class="section-title">${I('zap')}Luyện phản xạ nhanh</div>
      <a class="card game-card" href="#/ngu-phap/sua-loi">
        <span class="gicon">${I('zap', 'i-lg')}</span>
        <div>
          <b>Sửa lỗi 60 giây</b>
          <p>Mỗi câu có một lỗi ngữ pháp: chọn đúng cụm bị sai rồi chọn cách sửa chuẩn. Đúng liên tiếp nhân điểm combo.</p>
          <div class="row">
            <span class="badge soft">AI soạn sẵn</span>
            <span class="badge soft" data-gspot>…</span>
            ${bestSpot ? `<span class="badge ok">Kỷ lục ${bestSpot} điểm</span>` : ''}
          </div>
        </div>
      </a>
      <div class="section-title">${I('sparkles')}Chủ điểm cần ôn <span class="spacer"></span><span class="small muted">${dueItems.length} chủ điểm</span></div>
      <div id="gDueBox"></div>
      <div class="section-title">${I('list-checks')}Tất cả chủ điểm theo nhóm <span class="spacer"></span><span class="small muted" id="gFoundCount">${topics.length}/${topics.length} chủ điểm</span></div>
      <div class="card toolbar grammar-toolbar">
        <input class="input" id="gSearch" placeholder="Tìm chủ điểm, công thức, ví dụ…" style="flex:1;min-width:200px">
        <div class="seg" id="gMode">
          <button class="on" data-gmode="all">Tất cả</button>
          <button data-gmode="due">Cần ôn</button>
          <button data-gmode="bo-sung">TOEIC S&amp;W</button>
          <button data-gmode="mastered">Đã vững</button>
        </div>
        <div class="select">
          <select id="gGroup">
            <option value="">Tất cả nhóm (${groups.length})</option>
            ${groups.map(g => `<option value="${esc(g)}">${esc(g)} (${groupCounts.get(g) || 0})</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="grammarList" class="grammar-groups"></div>`);

    renderDueSection();
    renderList();
    api('/buffer/status').then(st => {
      const el = $('[data-gspot]');
      if (el && st.grammar_spot) el.textContent = st.grammar_spot.count + ' câu AI sẵn' + (st.grammar_spot.pending ? ' · đang soạn thêm' : '');
    }).catch(() => {});

    view.oninput = e => {
      if (e.target.id === 'gSearch') { query = e.target.value; renderList(); }
    };
    view.onchange = e => {
      if (e.target.id === 'gGroup') { selGroup = e.target.value; renderList(); }
    };
    view.onclick = e => {
      const m = e.target.closest('[data-gmode]');
      if (m) {
        mode = m.dataset.gmode;
        $$('#gMode button').forEach(b => b.classList.toggle('on', b.dataset.gmode === mode));
        return renderList();
      }
      if (e.target.closest('[data-act="toggle-due"]')) {
        showAllDue = !showAllDue;
        return renderDueSection();
      }
    };
  }

  function viewGrammarTopic(id) {
    const topic = grammarTopicFor(id);
    if (!topic) {
      view.innerHTML = page(`${head('Không tìm thấy chủ điểm', 'Chủ điểm này không có trong danh sách ngữ pháp.', 'Ngữ pháp')}<div class="card card-pad"><a class="btn primary" href="#/ngu-phap">Về danh sách Ngữ pháp</a></div>`);
      return;
    }
    const topicPayload = { id: topic.id, title: topic.title, group: topic.group, rule: topic.rule, example: topic.example, note: topic.note };
    let dead = false;
    let cacheState = 'loading', explain = null, explainErr = '';
    let pracDiff = S.grammarDiff === 'hard' ? 'hard' : 'medium';
    const blankPrac = st => ({
      state: st || 'idle', error: '', items: [], idx: 0, sub: null, draft: '', checking: false, res: null,
      log: [], ok: 0, xp: 0, prevBox: 1, nextBox: 1, nextDue: today(), passed: false,
      outcome: 'down', passNeed: 4, holdNeed: 3, difficulty: pracDiff,
      retryOpen: false, retryDraft: '', retryChecking: false, retryError: '', recheckCount: 0,
      dOpen: true, dDraft: '', dBusy: false, dErr: '', dStart: 0,
    });
    let prac = blankPrac('idle');
    let dTimer = null;
    function stopDTimer() { if (dTimer) { clearInterval(dTimer); dTimer = null; } }
    onCleanup(() => { dead = true; stopDTimer(); });

    function curPriority() {
      return ((S.studyPlan && S.studyPlan.grammarPriority) || []).find(p => p && p.id === topic.id) || null;
    }
    function renderTopicMeta() {
      const box = $('#gTopicMeta');
      if (!box) return;
      const k = today();
      const st = C.grammarEntry(topic, S.grammar, k);
      const pri = curPriority();
      box.innerHTML = `<span class="badge soft">${esc(topic.group)}</span>
        ${topic.source === 'bo-sung' ? '<span class="badge soft">Bổ sung TOEIC S&amp;W</span>' : ''}
        ${topic.edited ? `<span class="badge soft" title="Chủ điểm đã sửa trong web, được giữ nguyên khi dựng lại từ CSV">đã sửa ${viDate(topic.edited)}</span>` : ''}
        <span class="badge boxb b${st.box}">Hộp ${st.box}</span>
        <span class="badge ${st.due <= k || pri ? 'warn' : 'soft'}">${st.due <= k || pri ? 'Đến hạn hôm nay' : 'Ôn tiếp ' + viDate(st.due)}</span>
        <span class="small muted">Đã luyện ${st.n || 0} lần${topic.level !== null && topic.level !== undefined ? ' · mức ban đầu ' + topic.level + '%' : ''}</span>`;
      const priBanner = $('#gPriBanner');
      if (priBanner) {
        priBanner.innerHTML = pri ? `<div class="banner warn">${I('sparkles')}<span><b>Ưu tiên ôn lại từ lỗi gần đây:</b> ${esc(pri.why_vi || 'AI đề xuất củng cố chủ điểm này.')}</span></div>` : '';
      }
    }

    function renderExplain() {
      const box = $('#gExplainSec');
      if (!box) return;
      if (cacheState === 'loading') {
        box.innerHTML = `<div class="card card-pad small muted">Đang kiểm tra bản giải thích đã lưu trên máy…</div>`;
        return;
      }
      if (cacheState === 'empty') {
        box.innerHTML = `<div class="card card-pad">
          <div class="row">
            <div style="flex:1;min-width:220px"><b>Chưa có bản giải thích dễ hiểu</b><div class="small muted" style="margin-top:4px">AI sẽ soạn giải thích tiếng Việt ngắn gọn, 3 ví dụ công sở, lỗi người Việt hay mắc và cách áp dụng trong TOEIC S&amp;W, rồi lưu cache để lần sau mở ra là thấy ngay.</div></div>
            <button class="btn primary" data-act="explain">${I('sparkles')}Giải thích dễ hiểu</button>
          </div>
        </div>`;
        return;
      }
      if (cacheState === 'busy') {
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>AI đang soạn giải thích dễ hiểu… <span id="exEl">0</span> giây</p><p class="small muted">Soạn một lần duy nhất rồi lưu vào <code>data/user/grammar-cache.json</code>.</p></div>`;
        return;
      }
      if (cacheState === 'error') {
        box.innerHTML = `<div class="card card-pad"><div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}AI chưa soạn được giải thích</div><p>${esc(explainErr)}</p></div><div class="row" style="margin-top:12px"><button class="btn primary" data-act="explain">${I('rotate-ccw')}Thử lại</button></div></div>`;
        return;
      }
      const ex = explain;
      box.innerHTML = `<div class="card card-pad grammar-explain-sec">
        <p class="grammar-explain-summary">${nl2br(ex.summary_vi)}</p>
        ${(ex.examples || []).length ? `<div class="res-title" style="margin-top:14px">Ví dụ ngữ cảnh công sở</div>
          <div class="grammar-ex-list">${ex.examples.map(e => `<div class="grammar-ex-card">
            <div class="row" style="align-items:flex-start"><button class="icon-btn" data-say="${esc(e.en)}" title="Nghe">${I('volume-2')}</button><div style="flex:1;min-width:0"><b>${esc(e.en)}</b><div class="small muted">${esc(e.vi)}</div>${e.highlight ? `<div class="grammar-hl">${esc(e.highlight)}</div>` : ''}</div></div>
          </div>`).join('')}</div>` : ''}
        ${(ex.vietnamese_mistakes || []).length ? `<div class="res-title" style="margin-top:16px">Lỗi người Việt hay mắc</div>
          ${ex.vietnamese_mistakes.map(m => `<div class="issue"><div><s>${esc(m.wrong)}</s> → <b>${esc(m.right)}</b></div><span>${esc(m.why_vi)}</span></div>`).join('')}` : ''}
        ${ex.toeic_usage_vi ? `<div class="res-title" style="margin-top:16px">Áp dụng trong TOEIC Speaking &amp; Writing</div><div class="directions" style="margin-bottom:0">${nl2br(ex.toeic_usage_vi)}</div>` : ''}
        <div class="row" style="margin-top:14px">
          <span class="small muted">Đã lưu sẵn trên máy${ex.updatedAt ? ' · ' + fmtDate(ex.updatedAt) : ''}</span>
          <span class="spacer"></span>
          <button class="btn sm ghost" data-act="explain-regen">${I('rotate-ccw')}Soạn lại</button>
          <button class="btn sm ghost" data-act="report-explain">${I('flag')}Báo sai</button>
        </div>
      </div>`;
    }

    const TYPE_LABEL = {
      mcq: 'Chọn đáp án (bẫy)',
      cloze: 'Tự điền vào chỗ trống',
      fix_error: 'Tìm & sửa lỗi',
      rewrite: 'Viết lại câu',
      combine: 'Ghép 2 câu',
      translate: 'Dịch Việt → Anh',
      write: 'Tự viết câu (AI chấm)',
    };
    const TEXT_TYPES = new Set(['cloze', 'rewrite', 'combine', 'translate', 'write']);
    function grammarQuestionMeta(q) {
      if (!q) return { original: '', hint_en: '', sample: '', explain: '' };
      if (q.type === 'cloze') {
        return { original: q.sentence || '', hint_en: q.cue || '', sample: q.answer || '', explain: q.explain_vi || '' };
      }
      if (q.type === 'combine') {
        const orig = Array.isArray(q.sentences) ? q.sentences.map((s, idx) => (idx + 1) + ') ' + s).join('\n') : '';
        return { original: orig, hint_en: q.hint_en || q.starter || '', sample: q.answer || '', explain: q.explain_vi || '' };
      }
      if (q.type === 'translate') {
        const hints = [];
        if (q.hint_en) hints.push(q.hint_en);
        if (Array.isArray(q.vocab_hints) && q.vocab_hints.length) hints.push('Từ gợi ý: ' + q.vocab_hints.join(', '));
        return { original: q.source_vi || '', hint_en: hints.join(' · '), sample: q.sample || '', explain: q.explain_vi || '' };
      }
      if (q.type === 'rewrite') {
        return { original: q.original || '', hint_en: q.starter || '', sample: q.answer || '', explain: q.explain_vi || '' };
      }
      return { original: '', hint_en: q.hint_en || '', sample: q.sample || '', explain: '' };
    }
    function grammarItemBadgeHtml(it) {
      const evi = C.grammarVerdictInfo(it);
      if (it && it.ok) return '<span class="badge ok">Đúng (+1đ)</span>';
      if (evi.cls === 'warn') return `<span class="badge warn">${esc(evi.title)}${evi.badgeText ? ' · ' + esc(evi.badgeText) : ''}</span>`;
      return '<span class="badge bad">Chưa đúng</span>';
    }

    function renderRechecksHtml(list) {
      const items = Array.isArray(list) ? list.filter(x => x && x.sentence) : [];
      if (!items.length) return '';
      return `<div class="grammar-recheck-log"><div class="small muted"><b>Các lần chấm lại (không đổi điểm):</b></div>${items.map((rc, ri) => {
        const rvi = C.grammarVerdictInfo(rc);
        const rLbl = rvi.cls === 'ok' ? 'Đúng' : (rvi.cls === 'warn' ? rvi.title : 'Chưa đúng');
        return `<div><span class="badge ${rvi.cls}">Lần ${ri + 1}: ${esc(rLbl)}</span> ${esc(rc.sentence)}${rc.why_vi ? `<div class="small muted">${esc(rc.why_vi)}</div>` : ''}</div>`;
      }).join('')}</div>`;
    }

    function renderHistory() {
      const box = $('#gHistorySec');
      if (!box) return;
      const list = (S.grammarSessions || []).filter(s => s && s.topicId === topic.id).slice(-5).reverse();
      if (!list.length) {
        box.innerHTML = '';
        return;
      }
      box.innerHTML = `<div class="section-title">${I('history')}Lần luyện gần đây (${list.length})</div>` +
        list.map(sess => {
          const discussCount = (sess.items || []).reduce((acc, it) => acc + ((it.discuss && it.discuss.length) || 0), 0);
          const rows = (sess.items || []).map((it, qi) => {
            const vBadge = grammarItemBadgeHtml(it);
            let detail = '';
            if ((it.type === 'mcq' || it.type === 'cloze') && it.sentence && it.answerText) {
              detail = esc(it.sentence).replace('____', `<b>${esc(it.answerText)}</b>`) + (it.type === 'cloze' && it.user ? `<br>Bạn gõ: ${esc(it.user)}` : '');
            } else if (it.type === 'fix_error' && it.answerText) {
              detail = `Câu đúng: <b>${esc(it.answerText)}</b>`;
            } else if (it.type === 'rewrite' || it.type === 'combine') {
              detail = (it.answerText ? `Đáp án chuẩn: <b>${esc(it.answerText)}</b>` : '') + (it.user ? `<br>Bạn viết: ${esc(it.user)}` : '');
            } else if (it.type === 'translate') {
              detail = (it.source_vi ? `<span class="small muted">Đề dịch:</span> ${esc(it.source_vi)}<br>` : '') +
                (it.fixed ? `Bản chuẩn: <b>${esc(it.fixed)}</b>` : (it.answerText ? `Bản mẫu: <b>${esc(it.answerText)}</b>` : '')) +
                (it.user ? `<br>Bạn dịch: ${esc(it.user)}` : '');
            } else {
              detail = (it.fixed ? `Bản chuẩn: <b>${esc(it.fixed)}</b>` : (it.answerText ? `Câu mẫu: <b>${esc(it.answerText)}</b>` : '')) + (it.user ? `<br>Bạn viết: ${esc(it.user)}` : '');
            }
            return `<div class="issue"><div>${vBadge} <span class="badge soft">${TYPE_LABEL[it.type] || esc(it.type)}</span> Câu ${qi + 1}</div>${it.prompt_vi ? `<div class="small muted">${esc(it.prompt_vi)}</div>` : ''}${detail ? `<div>${detail}</div>` : ''}${it.why ? `<span>${esc(it.why)}</span>` : ''}${renderRechecksHtml(it.rechecks)}${renderSavedDiscussDetails(it.discuss)}</div>`;
          }).join('');
          const sessCls = (sess.outcome === 'up' || sess.passed) ? 'ok' : (sess.outcome === 'hold' ? 'warn' : 'soft');
          return `<details class="card grammar-sess-card">
            <summary>
              <b>${fmtDate(sess.t)}</b>
              <span class="badge ${sessCls}">${fmtScore(sess.ok)}/${sess.total} điểm</span>
              <span class="badge soft">Hộp ${sess.prevBox} → ${sess.nextBox}</span>
              ${sess.difficulty === 'hard' ? '<span class="badge warn">Khó</span>' : ''}
              ${discussCount ? `<span class="badge soft">${I('message-square')}${discussCount} tin bàn luận</span>` : ''}
            </summary>
            <div class="grammar-sess-body">${rows}</div>
          </details>`;
        }).join('');
    }

    function renderPractice() {
      const box = $('#gPracticeSec');
      if (!box) return;
      if (prac.state === 'idle') {
        const isHard = pracDiff === 'hard';
        box.innerHTML = `<div class="card card-pad">
          <div class="row grammar-diff-row">
            <span class="small muted"><b>Độ khó bài tập:</b></span>
            <div class="seg" id="gDiffSeg">
              <button type="button" class="${!isHard ? 'on' : ''}" data-gdiff="medium">Vừa – Khó (6 dạng)</button>
              <button type="button" class="${isHard ? 'on' : ''}" data-gdiff="hard">Khó · TOEIC 850+ (Không trắc nghiệm)</button>
            </div>
          </div>
          <div class="row" style="margin-top:12px">
            <div style="flex:1;min-width:220px">
              <b>Luyện tập 6 câu mới (${isHard ? 'mức Khó · 6 dạng tự luận & sửa lỗi' : 'mức Vừa → Khó · trộn 6 dạng'})</b>
              <div class="small muted" style="margin-top:4px">${isHard
                ? 'Không có câu chọn A/B/C/D: gồm tự điền từ, tìm & sửa lỗi bẫy, viết lại câu, ghép 2 câu, dịch Việt → Anh và tự viết câu công sở.'
                : 'Trộn 6 dạng thực chiến: trắc nghiệm bẫy TOEIC 750–900, tự điền từ (không gợi ý A/B/C/D), tìm & sửa lỗi, viết lại/ghép câu, dịch Việt → Anh và tự viết câu.'}</div>
              <div class="small muted" style="margin-top:4px">Chấm công bằng: dùng đúng cấu trúc vẫn được <b>+0,5 điểm</b> nếu chỉ vướng lỗi phụ. Đạt <b>≥ 4/6 điểm</b> để lên hộp Leitner, <b>3–3,5/6 điểm</b> được <b>giữ nguyên hộp</b> (không bị tụt về Hộp 1).</div>
            </div>
            <button class="btn primary" data-act="prac-start">${I('play')}Bắt đầu luyện 6 câu</button>
          </div>
        </div>`;
        return;
      }
      if (prac.state === 'loading') {
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>AI đang soạn 6 câu luyện tập (${prac.difficulty === 'hard' ? 'mức Khó' : 'mức Vừa → Khó'})… <span id="prEl">0</span> giây</p><p class="small muted">Trộn đủ các dạng thử thách cho chủ điểm "${esc(topic.title)}".</p></div>`;
        return;
      }
      if (prac.state === 'error') {
        box.innerHTML = `<div class="card card-pad"><div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}Chưa soạn được bài luyện tập</div><p>${esc(prac.error)}</p></div><div class="row" style="margin-top:12px"><button class="btn primary" data-act="prac-start">${I('rotate-ccw')}Thử lại</button></div></div>`;
        return;
      }
      if (prac.state === 'done') {
        const nextTopic = C.nextGrammarTopic(GRAMMAR.topics || [], S.grammar || {}, S.studyPlan, today());
        const rows = prac.log.map((entry, idx) => {
          const q = entry.q;
          const vBadge = grammarItemBadgeHtml(entry);
          let detail = '';
          if (q.type === 'mcq') detail = esc(q.sentence).replace('____', `<b>${esc(q.options[q.answer])}</b>`);
          else if (q.type === 'cloze') detail = esc(q.sentence).replace('____', `<b>${esc(q.answer)}</b>`) + (entry.user ? `<br>Bạn gõ: ${esc(entry.user)}` : '');
          else if (q.type === 'fix_error') detail = q.segments.map((s, si) => si === q.error_index ? `<s>${esc(s)}</s> → <b>${esc(q.fixes[q.fix_answer])}</b>` : esc(s)).join(' ');
          else if (q.type === 'rewrite' || q.type === 'combine') detail = `Đáp án chuẩn: <b>${esc(q.answer)}</b>` + (entry.user ? `<br>Bạn viết: ${esc(entry.user)}` : '');
          else if (q.type === 'translate') detail = `<span class="small muted">Đề dịch:</span> ${esc(q.source_vi)}<br>` + (entry.fixed ? `Bản chuẩn: <b>${esc(entry.fixed)}</b>` : `Bản mẫu: <b>${esc(q.sample)}</b>`) + (entry.user ? `<br>Bạn dịch: ${esc(entry.user)}` : '');
          else detail = (entry.fixed ? `Bản chuẩn: <b>${esc(entry.fixed)}</b>` : `Câu mẫu: <b>${esc(q.sample)}</b>`) + (entry.user ? `<br>Bạn viết: ${esc(entry.user)}` : '');
          return `<div class="issue"><div>${vBadge} <span class="badge soft">${TYPE_LABEL[q.type] || esc(q.type)}</span> Câu ${idx + 1}</div><div>${detail}</div>${entry.why ? `<span>${esc(entry.why)}</span>` : ''}${renderRechecksHtml(entry.rechecks)}${renderSavedDiscussDetails(entry.discuss)}</div>`;
        }).join('');
        const emoji = prac.outcome === 'up' ? '🎯' : (prac.outcome === 'hold' ? '🛡️' : '💪');
        const heading = prac.outcome === 'up' ? 'Lên hộp Leitner!' : (prac.outcome === 'hold' ? 'Giữ nguyên hộp Leitner!' : 'Xong lượt luyện tập!');
        const subText = prac.outcome === 'up'
          ? `Đạt ${fmtScore(prac.ok)}/${prac.items.length} điểm (cần ≥ ${fmtScore(prac.passNeed)}) — bạn nắm chắc chủ điểm này rồi. Hệ thống đã giãn lịch ôn tiếp theo.`
          : (prac.outcome === 'hold'
            ? `Đạt ${fmtScore(prac.ok)}/${prac.items.length} điểm — chưa đủ ${fmtScore(prac.passNeed)} để lên hộp nhưng đạt mức giữ hộp (≥ ${fmtScore(prac.holdNeed)}), nên bạn giữ nguyên Hộp ${prac.nextBox} (không bị tụt về Hộp 1). Hẹn ôn lại ngày mai!`
            : `Đạt ${fmtScore(prac.ok)}/${prac.items.length} điểm. Cần từ ${fmtScore(prac.passNeed)} điểm để lên hộp hoặc từ ${fmtScore(prac.holdNeed)} điểm để giữ hộp. Xem lại chỗ sai bên dưới rồi thử thêm một lượt nhé.`);
        box.innerHTML = `<div class="card card-pad center-col endcard">
          <div class="big-emoji">${emoji}</div>
          <h2>${heading}</h2>
          <p class="muted">${subText}</p>
          <div class="endstats">
            <div><b>${fmtScore(prac.ok)}/${prac.items.length}</b><span>Điểm số</span></div>
            <div><b>Hộp ${prac.prevBox} → ${prac.nextBox}</b><span>Leitner</span></div>
            <div><b>${viDate(prac.nextDue).slice(0, 5)}</b><span>Ôn tiếp</span></div>
            <div><b>+${prac.xp}</b><span>XP</span></div>
          </div>
          <div class="mistakes"><div class="res-title">Tổng hợp ${prac.items.length} câu vừa làm${prac.difficulty === 'hard' ? ' · Mức Khó' : ' · Mức Vừa – Khó'}</div>${rows}</div>
          <div class="row center" style="margin-top:12px">
            ${nextTopic ? `<a class="btn primary" href="#/ngu-phap/tiep-theo">${I('play')}Chủ điểm tiếp theo: ${esc(nextTopic.title)}</a>` : ''}
            <button class="btn ${nextTopic ? '' : 'primary'}" data-act="prac-start">${I('rotate-ccw')}Luyện 6 câu mới</button>
            <button class="btn" data-gdiff-go="${pracDiff === 'hard' ? 'medium' : 'hard'}">${I('sparkles')}${pracDiff === 'hard' ? 'Đổi về Vừa – Khó' : 'Thử mức Khó (850+)'}</button>
            <a class="btn" href="#/ngu-phap">Về Ngữ pháp</a>
            <a class="btn ghost" href="#/">Hôm nay</a>
          </div>
        </div>`;
        return;
      }

      const q = prac.items[prac.idx];
      const pct = Math.round((100 * (prac.idx + (prac.res ? 1 : 0))) / prac.items.length);
      let body = '';
      if (q.type === 'mcq') {
        const picked = prac.res ? prac.res.picked : null;
        body = `<div class="q-body big">${esc(q.sentence).replace('____', '<span class="blank">____</span>')}</div>
          <div class="opts">${q.options.map((o, j) => {
            let cls = '';
            if (prac.res) cls = j === q.answer ? ' right' : (j === picked ? ' wrong' : ' dim');
            return `<button class="opt${cls}" data-popt="${j}" ${prac.res ? 'disabled' : ''}><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`;
          }).join('')}</div>`;
      } else if (q.type === 'cloze') {
        body = `<div class="q-body big">${esc(q.sentence).replace('____', '<span class="blank">____</span>')}</div>
          ${q.cue ? `<div class="cloze-cue"><span class="small muted">Gợi ý từ gốc:</span> <code>${esc(q.cue)}</code></div>` : ''}`;
        if (prac.checking) {
          body += `<div class="center-col" style="padding:18px 0"><div class="spinner"></div><p>AI đang kiểm tra câu điền của bạn…</p></div>`;
        } else if (!prac.res) {
          body += `<input class="input" id="gAns" autocomplete="off" spellcheck="false" placeholder="Gõ cụm từ điền vào chỗ trống (hoặc cả câu)… (Enter để kiểm tra)" value="${esc(prac.draft)}">
            ${prac.error ? `<div class="explain bad"><div class="verdict">${I('circle-alert')}${esc(prac.error)}</div></div>` : ''}
            <div class="row" style="margin-top:12px"><button class="btn primary" data-act="prac-check">${I('check')}Kiểm tra <kbd>Enter</kbd></button><button class="btn ghost sm" data-act="prac-skip">Chịu, xem đáp án</button></div>`;
        }
      } else if (q.type === 'fix_error') {
        const sub = prac.sub || { stage: 'spot', pickedSeg: null, pickedFix: null };
        const stepHint = sub.stage === 'spot'
          ? 'Bước 1/2: Bấm vào cụm từ bị sai trong câu (phím 1–4)'
          : sub.stage === 'fix'
            ? 'Bước 2/2: Tìm đúng cụm sai rồi! Chọn cách sửa chuẩn (đúng trọn +1đ, sai bước này vẫn +0,5đ)'
            : 'Kết quả sửa lỗi';
        body = `<div class="small muted" style="margin-bottom:10px">${stepHint}</div>
          <div class="seg-sentence">${q.segments.map((seg, si) => {
            let cls = '';
            if (sub.stage === 'fix') cls = si === q.error_index ? ' sel' : ' dim';
            else if (sub.stage === 'done') {
              if (si === q.error_index) cls = sub.pickedSeg === q.error_index ? ' right' : ' wrong';
              else if (si === sub.pickedSeg) cls = ' wrong';
              else cls = ' dim';
            }
            return `<button class="seg-chip${cls}" data-pseg="${si}" ${sub.stage !== 'spot' ? 'disabled' : ''}><span class="key">${si + 1}</span><span>${esc(seg)}</span></button>`;
          }).join('')}</div>`;
        if (sub.stage === 'fix' || (sub.stage === 'done' && sub.pickedFix !== null)) {
          body += `<div class="opts">${q.fixes.map((fx, fi) => {
            let cls = '';
            if (sub.stage === 'done') cls = fi === q.fix_answer ? ' right' : (fi === sub.pickedFix ? ' wrong' : ' dim');
            return `<button class="opt${cls}" data-pfix="${fi}" ${sub.stage !== 'fix' ? 'disabled' : ''}><span class="key">${fi + 1}</span><span class="txt">${esc(fx)}</span></button>`;
          }).join('')}</div>`;
        }
      } else if (q.type === 'rewrite') {
        body = `<div class="rewrite-orig"><span class="small muted">Câu gốc:</span><div>${esc(q.original)}</div>${q.starter ? `<div class="small muted" style="margin-top:6px">Gợi ý mở đầu: <code>${esc(q.starter)}</code></div>` : ''}</div>`;
        if (prac.checking) {
          body += `<div class="center-col" style="padding:18px 0"><div class="spinner"></div><p>AI đang kiểm tra câu viết lại…</p></div>`;
        } else if (!prac.res) {
          body += `<textarea class="input" id="gAns" rows="3" placeholder="Viết lại câu hoàn chỉnh bằng tiếng Anh… (Ctrl+Enter để kiểm tra)" spellcheck="false">${esc(prac.draft)}</textarea>
            ${prac.error ? `<div class="explain bad"><div class="verdict">${I('circle-alert')}${esc(prac.error)}</div></div>` : ''}
            <div class="row" style="margin-top:12px"><button class="btn primary" data-act="prac-check">${I('check')}Kiểm tra <kbd>Ctrl+Enter</kbd></button><button class="btn ghost sm" data-act="prac-skip">Chịu, xem đáp án</button></div>`;
        }
      } else if (q.type === 'combine') {
        body = `<div class="rewrite-orig">
          <span class="small muted">Ghép 2 câu sau thành 1 câu hoàn chỉnh:</span>
          <ol class="combine-list"><li>${esc((q.sentences && q.sentences[0]) || '')}</li><li>${esc((q.sentences && q.sentences[1]) || '')}</li></ol>
          ${q.starter ? `<div class="small muted" style="margin-top:6px">Gợi ý mở đầu: <code>${esc(q.starter)}</code></div>` : ''}
          ${q.hint_en ? `<div class="small muted" style="margin-top:4px">Gợi ý cấu trúc: <b>${esc(q.hint_en)}</b></div>` : ''}
        </div>`;
        if (prac.checking) {
          body += `<div class="center-col" style="padding:18px 0"><div class="spinner"></div><p>AI đang chấm câu bạn ghép…</p></div>`;
        } else if (!prac.res) {
          body += `<textarea class="input" id="gAns" rows="3" placeholder="Ghép 2 câu thành 1 câu tiếng Anh tự nhiên… (Ctrl+Enter để kiểm tra)" spellcheck="false">${esc(prac.draft)}</textarea>
            ${prac.error ? `<div class="explain bad"><div class="verdict">${I('circle-alert')}${esc(prac.error)}</div></div>` : ''}
            <div class="row" style="margin-top:12px"><button class="btn primary" data-act="prac-check">${I('check')}Kiểm tra <kbd>Ctrl+Enter</kbd></button><button class="btn ghost sm" data-act="prac-skip">Chịu, xem đáp án</button></div>`;
        }
      } else if (q.type === 'translate') {
        body = `<div class="rewrite-orig">
          <span class="small muted">Câu tiếng Việt cần dịch sang tiếng Anh:</span>
          <div><b>${esc(q.source_vi || '')}</b></div>
          ${(q.vocab_hints || []).length ? `<div class="vocab-hints"><span class="small muted">Từ gợi ý:</span> ${q.vocab_hints.map(v => `<span class="badge soft">${esc(v)}</span>`).join('')}</div>` : ''}
          ${q.hint_en ? `<div class="small muted" style="margin-top:6px">Gợi ý cấu trúc: <b>${esc(q.hint_en)}</b></div>` : ''}
        </div>`;
        if (prac.checking) {
          body += `<div class="center-col" style="padding:18px 0"><div class="spinner"></div><p>AI đang chấm bản dịch của bạn…</p></div>`;
        } else if (!prac.res) {
          body += `<textarea class="input" id="gAns" rows="3" placeholder="Dịch sang tiếng Anh dùng đúng cấu trúc… (Ctrl+Enter để chấm)" spellcheck="false">${esc(prac.draft)}</textarea>
            ${prac.error ? `<div class="explain bad"><div class="verdict">${I('circle-alert')}${esc(prac.error)}</div></div>` : ''}
            <div class="row" style="margin-top:12px"><button class="btn primary" data-act="prac-check">${I('sparkles')}Kiểm tra bản dịch <kbd>Ctrl+Enter</kbd></button><button class="btn ghost sm" data-act="prac-skip">Chịu, xem bản mẫu</button></div>`;
        }
      } else if (q.type === 'write') {
        body = `${q.hint_en ? `<div class="directions" style="margin-bottom:12px">Gợi ý cấu trúc: <b>${esc(q.hint_en)}</b></div>` : ''}`;
        if (prac.checking) {
          body += `<div class="center-col" style="padding:18px 0"><div class="spinner"></div><p>AI đang chấm câu bạn viết…</p></div>`;
        } else if (!prac.res) {
          body += `<textarea class="input" id="gAns" rows="3" placeholder="Viết 1 câu tiếng Anh dùng chủ điểm này… (Ctrl+Enter để chấm)" spellcheck="false">${esc(prac.draft)}</textarea>
            ${prac.error ? `<div class="explain bad"><div class="verdict">${I('circle-alert')}${esc(prac.error)}</div></div>` : ''}
            <div class="row" style="margin-top:12px"><button class="btn primary" data-act="prac-check">${I('sparkles')}AI chấm câu <kbd>Ctrl+Enter</kbd></button><button class="btn ghost sm" data-act="prac-skip">Chịu, xem câu mẫu</button></div>`;
        }
      }

      let explainHtml = '';
      if (prac.res) {
        const r = prac.res;
        const vi = C.grammarVerdictInfo(r);
        const entry = prac.log[prac.idx] || {};
        const fullCorrected = q.type === 'fix_error'
          ? q.segments.map((s, si) => si === q.error_index ? q.fixes[q.fix_answer] : s).join(' ')
          : (q.type === 'cloze' && q.sentence ? q.sentence.replace('____', q.answer) : '');
        const origLbl = r.origScore === 1 ? 'lần đầu: +1đ' : (r.origScore === 0.5 ? 'lần đầu: +0,5đ' : (r.origOk ? 'lần đầu: Đúng' : 'lần đầu: 0đ'));
        const recheckTag = r.isRecheck
          ? ` <span class="badge soft">Chấm lại lần ${r.recheckNum} · không đổi điểm (${origLbl})</span>`
          : '';
        explainHtml = `<div class="explain ${vi.cls}">
          <div class="verdict">${I(vi.icon)}${esc(vi.title)}${vi.badgeText ? ` <span class="badge ${vi.badgeCls}">${esc(vi.badgeText)}</span>` : ''}${recheckTag}</div>
          ${r.user ? `<p><span class="small muted">Câu của bạn:</span> ${esc(r.user)}</p>` : ''}
          ${r.fixed && C.normalizeText(r.fixed) !== C.normalizeText(r.user || '') ? `<p><span class="small muted">Sửa lại:</span> <b>${esc(r.fixed)}</b></p>` : ''}
          ${fullCorrected ? `<p><span class="small muted">Câu đúng:</span> <b>${esc(fullCorrected)}</b> <button class="icon-btn" data-say="${esc(fullCorrected)}" title="Nghe">${I('volume-2')}</button></p>` : ''}
          ${r.why ? `<p>${esc(r.why)}</p>` : ''}
          ${r.better ? `<p><span class="small muted">Câu mẫu:</span> ${esc(r.better)} <button class="icon-btn" data-say="${esc(r.better)}" title="Nghe">${I('volume-2')}</button></p>` : ''}
        </div>`;
        if (r.aiGraded) {
          const dMsgs = Array.isArray(entry.discuss) ? entry.discuss : [];
          const gChips = r.ok
            ? ['Câu của mình đã tự nhiên chưa?', 'Cho thêm 2 ví dụ', 'Viết cách khác hay dùng trong TOEIC S&W']
            : (r.used_structure === true
              ? ['Vì sao chỉ được +0,5đ?', 'Chỗ này sai hẳn hay chỉ kém tự nhiên?', 'Cho thêm 2 ví dụ', 'Sửa lại câu của mình cho trọn điểm']
              : ['Vì sao câu mình sai?', 'Cho thêm 2 ví dụ', 'Viết lại câu của mình cho đúng ý đề']);
          explainHtml += `<div class="grammar-res-acts">
            <button type="button" class="btn sm${prac.retryOpen ? ' primary' : ''}" data-act="g-retry-toggle">${I('rotate-ccw')}Chấm lại câu đã sửa${prac.recheckCount ? ' (' + prac.recheckCount + ')' : ''}</button>
            ${!prac.dOpen ? `<button type="button" class="btn sm" data-act="g-discuss-toggle">${I('message-square')}Bàn luận thêm${dMsgs.length ? ' (' + dMsgs.length + ')' : ''}</button>` : ''}
          </div>`;
          if (prac.retryOpen) {
            explainHtml += `<div class="grammar-recheck-box">
              <div class="small muted">Sửa lại câu của bạn rồi gửi AI chấm lại để kiểm tra. <b>Không thay đổi điểm câu hay lịch Leitner.</b></div>
              ${prac.retryChecking
                ? `<div class="row"><div class="spinner" style="width:18px;height:18px;border-width:2px"></div><span class="small muted">AI đang chấm lại câu đã sửa…</span></div>`
                : `<textarea class="input" id="gRetryAns" rows="2" placeholder="Sửa lại câu tiếng Anh của bạn… (Ctrl+Enter để chấm lại)" spellcheck="false">${esc(prac.retryDraft)}</textarea>
                  ${prac.retryError ? `<div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}${esc(prac.retryError)}</div></div>` : ''}
                  <div class="row"><button type="button" class="btn sm primary" data-act="g-retry-submit">${I('sparkles')}Chấm lại <kbd>Ctrl+Enter</kbd></button><button type="button" class="btn sm ghost" data-act="g-retry-toggle">Hủy</button></div>`}
            </div>`;
          }
          if (prac.dOpen) {
            explainHtml += renderSentenceDiscussBox({
              title: 'Bàn luận thêm',
              subtitle: 'Hỏi tự do về lỗi sai, sắc thái từ hay cách viết lại. Bàn luận không đổi điểm đã chấm.',
              chips: gChips,
              messages: dMsgs,
              draft: prac.dDraft,
              busy: prac.dBusy,
              elapsed: prac.dBusy ? Math.round((Date.now() - prac.dStart) / 1000) : 0,
              elapsedId: 'gDel',
              error: prac.dErr,
              textareaId: 'gDiscussMsg',
              actToggle: 'g-discuss-toggle',
              actSend: 'g-discuss-send',
              actRetry: 'g-discuss-retry',
              chipAttr: 'data-gdchip',
              hintAttr: 'data-gdhint',
            });
          }
        }
      }

      box.innerHTML = `<div class="card q-card">
        <div class="progress"><i style="width:${pct}%"></i></div>
        <div class="q-inner">
          <div class="q-meta"><span class="badge soft">Câu ${prac.idx + 1}/${prac.items.length}</span><span class="badge">${TYPE_LABEL[q.type] || esc(q.type)}</span>${prac.difficulty === 'hard' ? '<span class="badge warn">Khó</span>' : ''}<span class="spacer"></span><span>Điểm <b>${fmtScore(prac.ok)}</b>/${prac.items.length}</span></div>
          <div class="q-body" style="margin-bottom:12px">${esc(q.prompt_vi)}</div>
          ${body}
          ${explainHtml}
        </div>
        ${prac.res ? `<div class="q-foot"><button class="btn ghost sm" data-act="report-q">${I('flag')}Báo sai</button><span class="spacer"></span><button class="btn primary" data-act="prac-next">${prac.idx < prac.items.length - 1 ? 'Câu tiếp theo' : 'Xem kết quả'} <kbd>Enter</kbd></button></div>` : ''}
      </div>`;
      const dc = $('.discuss-chat');
      if (dc) dc.scrollTop = dc.scrollHeight;
      const ta = $('#gAns');
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    }

    async function loadExplain(force) {
      if (!force && explain) return;
      cacheState = 'busy'; explainErr = ''; renderExplain();
      const t0 = Date.now();
      const tk = setInterval(() => { const el = $('#exEl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
      onCleanup(() => clearInterval(tk));
      try {
        const r = await runAI('grammar_explain', { topic: topicPayload });
        clearInterval(tk);
        let saved = Object.assign({ updatedAt: Date.now() }, r);
        try {
          const putRes = await api('/grammar/cache', 'PUT', { id: topic.id, data: r });
          if (putRes && putRes.item) saved = putRes.item;
        } catch (ce) { /* vẫn hiện dù ghi cache lỗi */ }
        if (dead) return;
        explain = saved; cacheState = 'ready'; renderExplain();
      } catch (e) {
        clearInterval(tk);
        if (dead) return;
        explainErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        cacheState = 'error'; renderExplain();
      }
    }

    async function startPractice() {
      stopDTimer();
      const curState = C.grammarEntry(topic, S.grammar, today());
      prac = blankPrac('loading');
      prac.difficulty = pracDiff;
      renderPractice();
      const t0 = Date.now();
      const tk = setInterval(() => { const el = $('#prEl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
      onCleanup(() => clearInterval(tk));
      try {
        const r = await runAI('grammar_practice', {
          topic: topicPayload,
          difficulty: pracDiff,
          count: 6,
          box: curState.box || 1,
          variant: curState.n || 0,
        });
        clearInterval(tk);
        if (dead) return;
        prac.items = r.items || [];
        if (!prac.items.length) throw new Error('Không nhận được câu luyện tập');
        prac.state = 'active';
        prac.idx = 0;
        setupQuestion();
        renderPractice();
      } catch (e) {
        clearInterval(tk);
        if (dead) return;
        prac.state = 'error';
        prac.error = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        renderPractice();
      }
    }

    function setupQuestion() {
      stopDTimer();
      const q = prac.items[prac.idx];
      prac.res = null;
      prac.checking = false;
      prac.error = '';
      prac.draft = q && (q.type === 'rewrite' || q.type === 'combine') && q.starter ? q.starter + ' ' : '';
      prac.sub = q && q.type === 'fix_error' ? { stage: 'spot', pickedSeg: null, pickedFix: null } : null;
      prac.retryOpen = false;
      prac.retryDraft = '';
      prac.retryChecking = false;
      prac.retryError = '';
      prac.recheckCount = 0;
      prac.dOpen = true;
      prac.dDraft = '';
      prac.dBusy = false;
      prac.dErr = '';
      prac.dStart = 0;
    }

    function recordAnswer(ok, info) {
      const q = prac.items[prac.idx];
      const inf = info || {};
      const sc = typeof inf.score === 'number' && Number.isFinite(inf.score)
        ? Math.max(0, Math.min(1, Math.round(inf.score * 2) / 2))
        : (ok ? 1 : 0);
      prac.ok = Math.round((prac.ok + sc) * 2) / 2;
      if (sc > 0) beepShort();
      prac.res = Object.assign({ ok, score: sc }, inf);
      prac.log.push({
        q,
        ok,
        score: sc,
        used_structure: typeof inf.used_structure === 'boolean' ? inf.used_structure : undefined,
        aiGraded: !!inf.aiGraded,
        user: inf.user || '',
        fixed: inf.fixed || '',
        why: inf.why || '',
        better: inf.better || '',
        rechecks: [],
        discuss: [],
      });
      renderPractice();
    }

    function pickMcq(j) {
      if (prac.state !== 'active' || prac.res) return;
      const q = prac.items[prac.idx];
      if (!q || q.type !== 'mcq' || j < 0 || j >= q.options.length) return;
      recordAnswer(j === q.answer, { picked: j, score: j === q.answer ? 1 : 0, why: q.explain_vi });
    }

    function pickSeg(si) {
      if (prac.state !== 'active' || prac.res) return;
      const q = prac.items[prac.idx];
      if (!q || q.type !== 'fix_error' || !prac.sub || prac.sub.stage !== 'spot' || si < 0 || si >= q.segments.length) return;
      prac.sub.pickedSeg = si;
      if (si === q.error_index) {
        prac.sub.stage = 'fix';
        beepShort();
        renderPractice();
      } else {
        prac.sub.stage = 'done';
        recordAnswer(false, { score: 0, why: 'Cụm bị sai là "' + q.segments[q.error_index] + '" → sửa thành "' + q.fixes[q.fix_answer] + '". ' + q.explain_vi });
      }
    }

    function pickFix(fi) {
      if (prac.state !== 'active' || prac.res) return;
      const q = prac.items[prac.idx];
      if (!q || q.type !== 'fix_error' || !prac.sub || prac.sub.stage !== 'fix' || fi < 0 || fi >= q.fixes.length) return;
      prac.sub.pickedFix = fi;
      prac.sub.stage = 'done';
      if (fi === q.fix_answer) {
        recordAnswer(true, { score: 1, why: q.explain_vi });
      } else {
        recordAnswer(false, {
          score: 0.5,
          why: 'Bạn đã tìm đúng cụm sai (+0,5 điểm), nhưng cách sửa chuẩn là "' + q.fixes[q.fix_answer] + '". ' + q.explain_vi,
        });
      }
    }

    async function checkTextAnswer(skip) {
      if (prac.state !== 'active' || prac.res || prac.checking) return;
      const q = prac.items[prac.idx];
      if (!q || !TEXT_TYPES.has(q.type)) return;
      const meta = grammarQuestionMeta(q);
      const ta = $('#gAns');
      prac.draft = skip ? '' : (ta ? ta.value : prac.draft).trim();
      if (skip) {
        return recordAnswer(false, {
          score: 0,
          user: '',
          why: meta.explain || 'Xem câu mẫu bên dưới để nhớ cách áp dụng cấu trúc nhé.',
          better: meta.sample,
        });
      }
      if (q.type === 'cloze') {
        if (!prac.draft) return toast('Gõ từ hoặc cụm từ điền vào chỗ trống trước đã nhé', 'bad');
        const accepted = [q.answer].concat(q.accept || []);
        if (C.matchGrammarCloze(prac.draft, accepted, q.sentence)) {
          return recordAnswer(true, { score: 1, user: prac.draft, fixed: prac.draft, why: 'Khớp chính xác! ' + q.explain_vi, better: q.answer });
        }
      } else {
        if (C.countWords(prac.draft) < 2) return toast('Viết một câu đầy đủ hơn rồi hãy kiểm tra nhé', 'bad');
        if (q.type === 'rewrite' || q.type === 'combine') {
          const accepted = [q.answer].concat(q.accept || []);
          if (C.matchGrammarRewrite(prac.draft, accepted)) {
            return recordAnswer(true, { score: 1, user: prac.draft, fixed: prac.draft, why: 'Khớp chính xác! ' + q.explain_vi, better: q.answer });
          }
        } else if (q.type === 'translate') {
          const accepted = [q.sample].concat(q.accept || []);
          if (C.matchGrammarRewrite(prac.draft, accepted)) {
            return recordAnswer(true, { score: 1, user: prac.draft, fixed: prac.draft, why: 'Dịch rất chuẩn! ' + (q.explain_vi || ''), better: q.sample });
          }
        }
      }
      prac.checking = true; prac.error = ''; renderPractice();
      try {
        const r = await runAI('grammar_check', {
          topic: topicPayload,
          mode: q.type,
          prompt_vi: q.prompt_vi,
          original: meta.original || undefined,
          hint_en: meta.hint_en || undefined,
          sample: meta.sample || undefined,
          sentence: prac.draft,
        });
        if (dead) return;
        prac.checking = false;
        const sc = typeof r.score === 'number' ? r.score : (r.ok ? 1 : (r.used_structure ? 0.5 : 0));
        recordAnswer(r.ok, {
          aiGraded: true,
          score: sc,
          user: prac.draft,
          fixed: r.fixed,
          used_structure: r.used_structure,
          why: r.why_vi,
          better: r.better || meta.sample,
        });
      } catch (e) {
        if (dead) return;
        prac.checking = false;
        prac.error = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm kiểm tra lại.' : 'AI chưa chấm được: ' + e.message;
        if (e.code === 'het_luot') api('/ai/retry', 'POST').catch(() => {});
        renderPractice();
      }
    }

    async function recheckTextAnswer() {
      if (prac.state !== 'active' || !prac.res || !prac.res.aiGraded || prac.retryChecking) return;
      const qIdx = prac.idx;
      const q = prac.items[qIdx];
      const entry = prac.log[qIdx];
      if (!q || !entry) return;
      const meta = grammarQuestionMeta(q);
      const ta = $('#gRetryAns');
      const sent = (ta ? ta.value : prac.retryDraft).trim();
      prac.retryDraft = sent;
      if (q.type === 'cloze' ? !sent : C.countWords(sent) < 2) {
        return toast(q.type === 'cloze' ? 'Nhập cụm từ sửa lại trước đã nhé' : 'Viết một câu đầy đủ hơn rồi hãy chấm lại nhé', 'bad');
      }
      prac.retryChecking = true;
      prac.retryError = '';
      renderPractice();
      try {
        const r = await runAI('grammar_check', {
          topic: topicPayload,
          mode: q.type,
          prompt_vi: q.prompt_vi,
          original: meta.original || undefined,
          hint_en: meta.hint_en || undefined,
          sample: meta.sample || undefined,
          sentence: sent,
        });
        if (dead || prac.state !== 'active' || prac.idx !== qIdx) return;
        prac.retryChecking = false;
        prac.recheckCount++;
        const sc = typeof r.score === 'number' ? r.score : (r.ok ? 1 : (r.used_structure ? 0.5 : 0));
        const better = r.better || meta.sample;
        entry.rechecks = Array.isArray(entry.rechecks) ? entry.rechecks : [];
        entry.rechecks.push({
          sentence: sent,
          ok: r.ok,
          score: sc,
          used_structure: r.used_structure,
          fixed: r.fixed,
          why_vi: r.why_vi,
          better,
          t: Date.now(),
        });
        // Không tính lại điểm hay Leitner — giữ nguyên prac.ok và entry.ok của lần chấm đầu.
        prac.res = {
          ok: r.ok,
          score: sc,
          used_structure: r.used_structure,
          aiGraded: true,
          user: sent,
          fixed: r.fixed,
          why: r.why_vi,
          better,
          isRecheck: true,
          recheckNum: prac.recheckCount,
          origOk: entry.ok,
          origScore: entry.score,
        };
        prac.retryOpen = false;
        renderPractice();
      } catch (e) {
        if (dead || prac.state !== 'active' || prac.idx !== qIdx) return;
        prac.retryChecking = false;
        prac.retryError = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Chấm lại.' : ('AI chưa chấm lại được: ' + e.message);
        if (e.code === 'het_luot') api('/ai/retry', 'POST').catch(() => {});
        renderPractice();
      }
    }

    async function sendGrammarDiscuss(customText, isRetry) {
      if (prac.state !== 'active' || !prac.res || !prac.res.aiGraded || prac.dBusy) return;
      const qIdx = prac.idx;
      const q = prac.items[qIdx];
      const entry = prac.log[qIdx];
      const curRes = prac.res;
      if (!q || !entry) return;
      const meta = grammarQuestionMeta(q);
      entry.discuss = Array.isArray(entry.discuss) ? entry.discuss : [];
      const ta = $('#gDiscussMsg');
      if (ta && !isRetry && customText === undefined) prac.dDraft = ta.value;
      if (!isRetry) {
        const txt = String(customText !== undefined ? customText : prac.dDraft).trim();
        if (!txt) return toast('Nhập thắc mắc của bạn hoặc chọn một gợi ý nhanh nhé', 'bad');
        entry.discuss.push({ role: 'user', text: txt });
        prac.dDraft = '';
      } else if (!entry.discuss.length || entry.discuss[entry.discuss.length - 1].role !== 'user') {
        return;
      }
      prac.dOpen = true;
      prac.dBusy = true;
      prac.dErr = '';
      prac.dStart = Date.now();
      stopDTimer();
      renderPractice();
      dTimer = setInterval(() => {
        const el = $('#gDel');
        if (el) el.textContent = Math.max(0, Math.round((Date.now() - prac.dStart) / 1000));
      }, 1000);
      try {
        const reply = await runAI('grammar_discuss', {
          topic: topicPayload,
          question: {
            mode: q.type,
            prompt_vi: q.prompt_vi,
            original: meta.original || '',
            hint_en: meta.hint_en || '',
            sample: meta.sample || '',
          },
          sentence: curRes.user || '',
          result: {
            ok: curRes.ok,
            score: curRes.score,
            used_structure: curRes.used_structure,
            fixed: curRes.fixed || '',
            why_vi: curRes.why || '',
            better: curRes.better || '',
          },
          discuss: entry.discuss.map(m => ({ role: m.role, text: m.text })),
        });
        stopDTimer();
        if (dead || prac.state !== 'active' || prac.idx !== qIdx) return;
        prac.dBusy = false;
        const aiMsg = { role: 'assistant', text: reply.reply };
        if (reply.follow_hint) aiMsg.follow_hint = reply.follow_hint;
        entry.discuss.push(aiMsg);
        renderPractice();
      } catch (e) {
        stopDTimer();
        if (dead || prac.state !== 'active' || prac.idx !== qIdx) return;
        prac.dBusy = false;
        prac.dErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Hỏi lại AI.' : ('AI chưa trả lời được: ' + e.message);
        if (e.code === 'het_luot') api('/ai/retry', 'POST').catch(() => {});
        renderPractice();
      }
    }

    function nextQuestion() {
      if (prac.state !== 'active' || !prac.res) return;
      if (prac.idx < prac.items.length - 1) {
        prac.idx++;
        setupQuestion();
        renderPractice();
        return;
      }
      stopDTimer();
      const out = C.grammarSessionOutcome(prac.ok, prac.items.length);
      prac.outcome = out.outcome;
      prac.passed = out.passed;
      prac.passNeed = out.passNeed;
      prac.holdNeed = out.holdNeed;
      const rev = reviewGrammarTopic(topic.id, out.outcome);
      prac.prevBox = rev ? rev.prev.box : 1;
      prac.nextBox = rev ? rev.next.box : 1;
      prac.nextDue = rev ? rev.next.due : today();
      prac.xp = Math.round(prac.ok * C.XP.grammar_q) + (prac.passed ? C.XP.grammar_done : 0);
      const sessRec = C.grammarBuildSessionRecord(topic, prac.log, {
        day: today(),
        ok: prac.ok,
        total: prac.items.length,
        passed: prac.passed,
        outcome: out.outcome,
        difficulty: prac.difficulty,
        prevBox: prac.prevBox,
        nextBox: prac.nextBox,
      });
      S.grammarSessions = Array.isArray(S.grammarSessions) ? S.grammarSessions : [];
      S.grammarSessions.push(sessRec);
      if (S.grammarSessions.length > 50) S.grammarSessions = S.grammarSessions.slice(-50);
      addXp(prac.xp);
      progress('grammar', 1);
      if (prac.ok >= prac.items.length) celebrate();
      prac.state = 'done';
      renderTopicMeta();
      renderPractice();
      renderHistory();
    }

    const speakSample = cleanSpeakEn(topic.example);
    view.innerHTML = page(`
      <div class="game-head"><a class="btn ghost sm" href="#/ngu-phap">${I('chevron-left')}Ngữ pháp</a><b>${esc(topic.title)}</b><span class="spacer"></span><button type="button" class="btn ghost sm" data-outdated="grammar" data-oid="${esc(topic.id)}" title="Sửa quy tắc, ví dụ hoặc lưu ý nếu sai/lỗi thời">${I('pen-line')}Báo lỗi thời</button></div>
      <div id="gPriBanner"></div>
      <div class="card card-pad grammar-rule-card">
        <div class="row" id="gTopicMeta" style="margin-bottom:12px"></div>
        <div class="grammar-rule-box"><div class="small muted">Cấu trúc / Quy tắc</div><code>${esc(topic.rule)}</code></div>
        <div class="grammar-field"><div class="small muted">Ví dụ</div><div class="row" style="align-items:flex-start">${speakSample ? `<button class="icon-btn" data-say="${esc(speakSample)}" title="Nghe ví dụ">${I('volume-2')}</button>` : ''}<div style="flex:1;min-width:0">${esc(topic.example)}</div></div></div>
        <div class="grammar-field"><div class="small muted">Lưu ý</div><div>${esc(topic.note)}</div></div>
      </div>
      <div class="section-title">${I('lightbulb')}Giải thích dễ hiểu</div>
      <div id="gExplainSec"></div>
      <div class="section-title">${I('pen-line')}Luyện tập</div>
      <div id="gPracticeSec"></div>
      <div id="gHistorySec"></div>`, 'narrow');

    renderTopicMeta();
    renderExplain();
    renderPractice();
    renderHistory();

    api('/grammar/cache?id=' + encodeURIComponent(topic.id)).then(j => {
      if (dead) return;
      if (j && j.item) { explain = j.item; cacheState = 'ready'; }
      else cacheState = 'empty';
      renderExplain();
    }).catch(() => {
      if (dead) return;
      cacheState = 'empty';
      renderExplain();
    });

    view.oninput = e => {
      if (e.target.id === 'gAns') prac.draft = e.target.value;
      if (e.target.id === 'gRetryAns') prac.retryDraft = e.target.value;
      if (e.target.id === 'gDiscussMsg') prac.dDraft = e.target.value;
    };
    view.onclick = e => {
      const say = e.target.closest('[data-say]');
      if (say) return speak(say.dataset.say);
      const gd = e.target.closest('[data-gdiff]');
      if (gd) {
        pracDiff = gd.dataset.gdiff === 'hard' ? 'hard' : 'medium';
        S.grammarDiff = pracDiff; save();
        return renderPractice();
      }
      const gdGo = e.target.closest('[data-gdiff-go]');
      if (gdGo) {
        pracDiff = gdGo.dataset.gdiffGo === 'hard' ? 'hard' : 'medium';
        S.grammarDiff = pracDiff; save();
        return startPractice();
      }
      const po = e.target.closest('[data-popt]');
      if (po) return pickMcq(Number(po.dataset.popt));
      const ps = e.target.closest('[data-pseg]');
      if (ps) return pickSeg(Number(ps.dataset.pseg));
      const pf = e.target.closest('[data-pfix]');
      if (pf) return pickFix(Number(pf.dataset.pfix));
      const chip = e.target.closest('[data-gdchip]');
      if (chip) return sendGrammarDiscuss(chip.dataset.gdchip, false);
      const hint = e.target.closest('[data-gdhint]');
      if (hint) return sendGrammarDiscuss(hint.dataset.gdhint, false);
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.dataset.act;
      if (a === 'explain') return loadExplain(false);
      if (a === 'explain-regen') return loadExplain(true);
      if (a === 'report-explain') return report({ kind: 'grammar_explain', topicId: topic.id, explain });
      if (a === 'prac-start') return startPractice();
      if (a === 'prac-check') return checkTextAnswer(false);
      if (a === 'prac-skip') return checkTextAnswer(true);
      if (a === 'prac-next') return nextQuestion();
      if (a === 'report-q') return report({ kind: 'grammar_practice', topicId: topic.id, item: prac.items[prac.idx], result: prac.res });
      if (a === 'g-retry-toggle') {
        if (!prac.res || !prac.res.aiGraded || prac.retryChecking) return;
        prac.retryOpen = !prac.retryOpen;
        if (prac.retryOpen) {
          prac.retryDraft = prac.res.user || prac.retryDraft || '';
          prac.retryError = '';
        }
        renderPractice();
        if (prac.retryOpen) {
          const rta = $('#gRetryAns');
          if (rta) { rta.focus(); rta.setSelectionRange(rta.value.length, rta.value.length); }
        }
        return;
      }
      if (a === 'g-retry-submit') return recheckTextAnswer();
      if (a === 'g-discuss-toggle') { prac.dOpen = !prac.dOpen; return renderPractice(); }
      if (a === 'g-discuss-send') return sendGrammarDiscuss(undefined, false);
      if (a === 'g-discuss-retry') return sendGrammarDiscuss(undefined, true);
    };
    document.onkeydown = e => {
      if (isWordGuideOpen() || prac.state !== 'active') return;
      const q = prac.items[prac.idx];
      if (!q) return;
      const inField = e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT');
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        if (e.target && e.target.id === 'gDiscussMsg') { e.preventDefault(); return sendGrammarDiscuss(undefined, false); }
        if (e.target && e.target.id === 'gRetryAns') { e.preventDefault(); return recheckTextAnswer(); }
        if (TEXT_TYPES.has(q.type) && !prac.res && !prac.checking) {
          e.preventDefault();
          return checkTextAnswer(false);
        }
      }
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey && q.type === 'cloze' && e.target && e.target.id === 'gAns' && !prac.res && !prac.checking) {
        e.preventDefault();
        return checkTextAnswer(false);
      }
      if (e.key === 'Enter' && !e.ctrlKey && prac.res && !inField && !prac.dBusy && !prac.retryChecking) {
        e.preventDefault();
        return nextQuestion();
      }
      if (!inField && !prac.res && /^[1-4]$/.test(e.key)) {
        const n = Number(e.key) - 1;
        if (q.type === 'mcq') return pickMcq(n);
        if (q.type === 'fix_error' && prac.sub) {
          if (prac.sub.stage === 'spot') return pickSeg(n);
          if (prac.sub.stage === 'fix') return pickFix(n);
        }
      }
    };
  }

  async function gameGrammarSpot() {
    const k = today();
    const myHash = location.hash;
    view.innerHTML = page(gameHead('Sửa lỗi 60 giây', 'Đang chuẩn bị…', '', '#/ngu-phap') + '<div class="card card-pad center-col"><div class="spinner"></div><p>Đang lấy câu hỏi…</p></div>', 'game');
    let aiItems = [];
    try { aiItems = (await api('/buffer/take?kind=grammar_spot&n=15')).items || []; } catch (e) { /* dùng kho dự phòng */ }
    if (location.hash !== myHash) return;
    let qs = [];
    function rebuildQueue() {
      const locals = C.shuffle(C.LOCAL_GRAMMAR_SPOT).map(it => Object.assign({ src: 'local' }, it));
      qs = C.shuffle(aiItems).map(it => Object.assign({ src: 'ai' }, it)).concat(locals);
    }
    rebuildQueue();
    let idx = 0, stage = 'spot', pickedSeg = null, score = 0, combo = 0, bestCombo = 0, correct = 0, answered = 0, endAt = 0, locked = false, finished = false, questCounted = false, waitingAi = false;
    const wrong = [];
    const reviewedTopics = new Set();
    const best = (S.best && S.best.grammarSpot) || 0;
    const mult = () => 1 + Math.min(3, Math.floor(combo / 3));

    function intro() {
      view.innerHTML = page(gameHead('Sửa lỗi 60 giây', aiItems.length + ' câu AI sẵn', '', '#/ngu-phap') + `<div class="card card-pad center-col">
        <div class="big-emoji">⚡</div>
        <h2>Sửa lỗi 60 giây</h2>
        <p class="muted">Mỗi câu có đúng một chỗ sai ngữ pháp. <b>Bước 1:</b> chọn cụm bị sai. <b>Bước 2:</b> chọn cách sửa đúng. Đúng liên tiếp 3 câu x2, 6 câu x3, 9 câu x4. Phím 1–4 chọn nhanh ở cả hai bước.</p>
        <p class="small muted">Kỷ lục của bạn: <b>${best}</b> điểm</p>
        <div class="row center">
          <button class="btn primary" data-act="go" ${waitingAi ? 'disabled' : ''}>${I('play')}Bắt đầu</button>
          ${!aiItems.length ? `<button class="btn" data-act="wait-ai" ${waitingAi ? 'disabled' : ''}>${I('sparkles')}${waitingAi ? 'Đang soạn đề AI…' : 'Soạn thêm đề AI (~15s)'}</button>` : ''}
        </div>
        ${aiItems.length ? '' : '<p class="small muted">Kho AI đang trống nên lượt này dùng bộ 16 câu lỗi hay gặp của người Việt (chạy ngay offline). AI cũng đang tự soạn thêm cho lượt sau.</p>'}
      </div>`, 'game');
    }

    function renderQ() {
      const q = qs[idx];
      if (!q) return finish();
      const m = mult();
      view.innerHTML = page(`
        <div class="game-head"><a class="btn ghost sm" href="#/ngu-phap">${I('chevron-left')}Thoát</a><span class="spacer"></span><span class="timer ${endAt - Date.now() < 10000 ? 'low' : ''}" id="tm">${I('timer')}${fmtTime(endAt - Date.now())}</span><span class="pill">Điểm <b>${score}</b></span><span class="pill combo ${m > 1 ? 'hot' : ''}">${I('flame')}x${m}</span></div>
        <div class="card q-card"><div class="q-inner">
          <div class="q-meta">${q.src === 'ai' ? '<span class="badge soft">AI soạn</span>' : '<span class="badge soft">Cơ bản</span>'}<span>${esc(q.topic)}</span><span class="spacer"></span><b>${stage === 'spot' ? 'Bước 1/2: Chọn chỗ sai' : 'Bước 2/2: Chọn cách sửa'}</b>${q.src === 'ai' ? `<button type="button" class="btn ghost sm" data-act="drop-q" title="Bỏ câu AI lỗi thời hoặc sai này (không tính sai hay mất combo)">${I('trash-2')}Bỏ câu này</button>` : ''}</div>
          <div class="seg-sentence">${q.segments.map((seg, si) => {
            const cls = stage === 'fix' ? (si === q.error_index ? ' sel' : ' dim') : '';
            return `<button class="seg-chip${cls}" data-gseg="${si}" ${stage !== 'spot' ? 'disabled' : ''}><span class="key">${si + 1}</span><span>${esc(seg)}</span></button>`;
          }).join('')}</div>
          ${stage === 'fix' ? `<div class="opts">${q.fixes.map((fx, fi) => `<button class="opt" data-gfix="${fi}"><span class="key">${fi + 1}</span><span class="txt">${esc(fx)}</span></button>`).join('')}</div>` : ''}
        </div></div>`, 'game');
    }

    function touchTopicLeitner(q, good) {
      if (!q.topicId || reviewedTopics.has(q.topicId)) return;
      const t = grammarTopicFor(q.topicId);
      if (!t) return;
      reviewedTopics.add(q.topicId);
      const st = C.grammarEntry(t, S.grammar, k);
      if (good && st.due <= k) reviewGrammarTopic(q.topicId, true);
      else if (!good) reviewGrammarTopic(q.topicId, false);
    }

    function countProgress() {
      if (!questCounted) { questCounted = true; progress('grammar', 1); }
    }

    function pickSeg(si) {
      if (locked || finished || stage !== 'spot') return;
      const q = qs[idx];
      if (!q || si < 0 || si >= q.segments.length) return;
      pickedSeg = si;
      if (si === q.error_index) {
        stage = 'fix';
        beepShort();
        renderQ();
      } else {
        locked = true;
        answered++;
        combo = 0;
        countProgress();
        wrong.push(Object.assign({ missStep: 'spot', pickedSeg: si }, q));
        touchTopicLeitner(q, false);
        $$('[data-gseg]').forEach((b, x) => { b.disabled = true; if (x === q.error_index) b.classList.add('right'); else if (x === si) b.classList.add('wrong'); });
        later(950, () => { locked = false; idx++; stage = 'spot'; pickedSeg = null; if (Date.now() < endAt) renderQ(); else finish(); });
      }
    }

    function pickFix(fi) {
      if (locked || finished || stage !== 'fix') return;
      const q = qs[idx];
      if (!q || fi < 0 || fi >= q.fixes.length) return;
      locked = true;
      answered++;
      countProgress();
      const good = fi === q.fix_answer;
      $$('[data-gfix]').forEach((b, x) => { b.disabled = true; if (x === q.fix_answer) b.classList.add('right'); else if (x === fi) b.classList.add('wrong'); });
      if (good) { score += 10 * mult(); combo++; bestCombo = Math.max(bestCombo, combo); correct++; beepShort(); touchTopicLeitner(q, true); }
      else { combo = 0; wrong.push(Object.assign({ missStep: 'fix', pickedFix: fi }, q)); touchTopicLeitner(q, false); }
      later(good ? 350 : 1000, () => { locked = false; idx++; stage = 'spot'; pickedSeg = null; if (Date.now() < endAt) renderQ(); else finish(); });
    }

    function finish() {
      if (finished) return;
      finished = true;
      const xp = correct * C.XP.grammar_spot_ok;
      addXp(xp);
      S.best = S.best || {};
      const rec = score > (S.best.grammarSpot || 0);
      if (rec) S.best.grammarSpot = score;
      save(); renderTop();
      if (rec && score > 0) celebrate();
      const mist = wrong.map((q, x) => {
        const sent = q.segments.map((s, si) => si === q.error_index ? `<s>${esc(s)}</s> → <b>${esc(q.fixes[q.fix_answer])}</b>` : esc(s)).join(' ');
        const link = q.topicId && grammarTopicFor(q.topicId) ? `<a class="btn sm ghost" href="#/ngu-phap/${encodeURIComponent(q.topicId)}">Ôn chủ điểm${I('arrow-right')}</a>` : '';
        const rep = q.src === 'ai' ? `<button class="btn sm ghost" data-report="${x}">${I('flag')}Báo sai</button>` : '';
        return `<div class="issue"><div>${sent}</div><span>${esc(q.explain_vi || '')}</span>${link || rep ? `<div class="row">${link}${rep}</div>` : ''}</div>`;
      }).join('');
      view.innerHTML = page(gameHead('Sửa lỗi 60 giây', 'Hết giờ!', '', '#/ngu-phap') + `<div class="card card-pad center-col endcard">
        <div class="big-emoji">🏁</div>
        <h2>${rec && score > 0 ? 'Kỷ lục mới!' : 'Hết giờ!'}</h2>
        <div class="endstats">
          <div><b>${score}</b><span>Điểm</span></div>
          <div><b>${correct}/${answered}</b><span>Đúng</span></div>
          <div><b>${bestCombo}</b><span>Combo dài nhất</span></div>
          <div><b>+${xp}</b><span>XP</span></div>
        </div>
        ${wrong.length ? `<div class="mistakes"><div class="res-title">Câu sai, xem lại cho nhớ</div>${mist}</div>` : ''}
        <div class="row center"><button class="btn primary" data-act="again">${I('rotate-ccw')}Chơi lại</button><a class="btn" href="#/ngu-phap">Về Ngữ pháp</a><a class="btn ghost" href="#/">Hôm nay</a></div>
      </div>`, 'game');
    }

    function tick() {
      if (finished || !endAt) return;
      const left = endAt - Date.now();
      const tm = $('#tm');
      if (tm) { tm.innerHTML = I('timer') + fmtTime(left); tm.classList.toggle('low', left < 10000); }
      if (left <= 0 && !locked) finish();
    }

    view.onclick = async e => {
      if (e.target.closest('[data-act="go"]')) { endAt = Date.now() + 60000; every(250, tick); return renderQ(); }
      if (e.target.closest('[data-act="drop-q"]')) {
        if (locked || finished) return;
        const curQ = qs[idx];
        if (!curQ || curQ.src !== 'ai') return;
        dropBufferItem('grammar_spot', curQ);
        toast('Đã bỏ câu này');
        idx++;
        stage = 'spot';
        pickedSeg = null;
        return renderQ();
      }
      if (e.target.closest('[data-act="wait-ai"]')) {
        if (waitingAi) return;
        waitingAi = true; intro();
        try {
          const r = await api('/buffer/take?kind=grammar_spot&n=10&wait=1');
          if (location.hash !== myHash) return;
          aiItems = r.items || [];
          rebuildQueue();
        } catch (err) {
          if (location.hash !== myHash) return;
          toast('AI chưa soạn được: ' + err.message, 'bad');
        }
        waitingAi = false;
        return intro();
      }
      const sg = e.target.closest('[data-gseg]');
      if (sg) return pickSeg(Number(sg.dataset.gseg));
      const fx = e.target.closest('[data-gfix]');
      if (fx) return pickFix(Number(fx.dataset.gfix));
      if (e.target.closest('[data-act="again"]')) return route();
      const rep = e.target.closest('[data-report]');
      if (rep) report({ kind: 'grammar_spot', item: wrong[Number(rep.dataset.report)] });
    };
    document.onkeydown = e => {
      if (!endAt || finished || !/^[1-4]$/.test(e.key)) return;
      const n = Number(e.key) - 1;
      if (stage === 'spot') pickSeg(n);
      else if (stage === 'fix') pickFix(n);
    };
    intro();
  }

  // ================= TOEIC =================
  function cleanImageCreator(s) {
    let out = String(s || '').trim();
    out = out.replace(/%u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    try { out = decodeURIComponent(out); } catch (e) { out = out.replace(/%20/g, ' '); }
    return out || 'StockSnap';
  }
  function renderToeicImage(img, opts) {
    if (!img || !img.file) return '';
    const o = opts || {};
    const src = img.source || {};
    const creator = cleanImageCreator(src.creator);
    const creditInner = src.page
      ? `<a href="${esc(src.page)}" target="_blank" rel="noopener">Ảnh: ${esc(creator)} · StockSnap (CC0)</a>`
      : `Ảnh: ${esc(creator)} · StockSnap (CC0)`;
    const outdatedBtn = img.id && !o.noOutdated
      ? ` <span class="muted">·</span> <button type="button" class="img-outdated-btn" data-outdated="image" data-oid="${esc(img.id)}" title="Sửa mô tả ảnh tiếng Anh (desc_en) và cặp từ mà AI dùng để chấm">${I('pen-line')}Báo lỗi thời</button>`
      : '';
    return `<figure class="toeic-fig${o.compact ? ' compact' : ''}">
      <img src="data/toeic-images/${esc(img.file)}" alt="${esc(src.title || img.setting || img.id || 'Ảnh TOEIC')}" loading="lazy">
      <figcaption class="img-credit">${creditInner}${outdatedBtn}</figcaption>
    </figure>`;
  }
  function renderToeicTargetLine(mode) {
    const tgt = C.normalizeToeicTarget(SET && SET.toeicTarget);
    const est = C.latestMockEstimates((S && S.mocks) || [], (S && S.attempts) || []);
    const fmtOne = (label, eObj, targetVal) => {
      if (!eObj) return `${label}: mục tiêu <b>${targetVal}</b>/200 <span class="muted">(chưa thi thử)</span>`;
      const gap = C.toeicTargetGap(eObj.score, targetVal);
      const cls = gap.reached ? 'ok' : 'warn';
      const stTxt = gap.reached
        ? (gap.overBy > 0 ? 'đạt mục tiêu (+' + gap.overBy + ')' : 'đạt mục tiêu')
        : ('thiếu ' + gap.shortBy + ' điểm');
      return `${label}: ước lượng <b>${eObj.score}</b>/200 · mục tiêu ${targetVal} <span class="badge ${cls}">${stTxt}</span>`;
    };
    const rows = [];
    if (mode !== 'writing') rows.push(fmtOne('Speaking', est.speaking, tgt.speaking));
    if (mode !== 'speaking') rows.push(fmtOne('Writing', est.writing, tgt.writing));
    return `<div class="small toeic-target-line">${rows.join('<span class="muted"> · </span>')}</div>`;
  }

  const TASK_INFO = {
    s_q12: { title: 'Speaking Q1–2 · Đọc to đoạn văn', short: 'Speaking Q1–2', desc: 'Đoạn văn 40–70 từ. Chuẩn bị 45 giây, đọc to 45 giây. Máy so bản nghe được với đoạn văn để tìm từ đọc sai.', icon: 'mic', quest: 'speaking' },
    s_q34: { title: 'Speaking Q3–4 · Mô tả tranh', short: 'Speaking Q3–4', desc: '2 ảnh thực tế (Q3 và Q4). Mỗi ảnh chuẩn bị 45 giây, nói mô tả trong 30 giây. Chọn ngay từ bộ ảnh trên máy.', icon: 'mic', quest: 'speaking', local: true },
    s_q57: { title: 'Speaking Q5–7 · Trả lời câu hỏi', short: 'Speaking Q5–7', desc: '3 câu hỏi, mỗi câu chuẩn bị 3 giây, nói 15 / 15 / 30 giây.', icon: 'mic', quest: 'speaking' },
    s_q810: { title: 'Speaking Q8–10 · Trả lời theo thông tin', short: 'Speaking Q8–10', desc: 'Đọc bảng thông tin 45 giây, rồi nghe 3 câu hỏi (không hiện chữ) và trả lời 15 / 15 / 30 giây.', icon: 'mic', quest: 'speaking' },
    s_q11: { title: 'Speaking Q11 · Nêu ý kiến', short: 'Speaking Q11', desc: 'Máy đọc đề, chuẩn bị 45 giây, nói 60 giây.', icon: 'mic', quest: 'speaking' },
    w_q15: { title: 'Writing Q1–5 · Viết câu theo tranh', short: 'Writing Q1–5', desc: '5 ảnh, mỗi ảnh kèm 2 từ bắt buộc. Viết MỘT câu cho mỗi ảnh dùng cả 2 từ (được đổi dạng từ, thứ tự tùy ý) trong tổng 8 phút.', icon: 'pen-line', quest: 'writing', minutes: 8, local: true },
    w_email: { title: 'Writing Q6–7 · Trả lời email', short: 'Writing email', desc: 'Đọc email và viết thư trả lời trong 10 phút.', icon: 'pen-line', quest: 'writing', minutes: 10 },
    w_essay: { title: 'Writing Q8 · Bài luận nêu ý kiến', short: 'Writing Q8', desc: 'Viết khoảng 300 từ trong 30 phút.', icon: 'pen-line', quest: 'writing', minutes: 30 },
  };
  const taskHead = (info, item) => {
    const backHref = info && info.quest === 'speaking' ? '#/speaking' : info && info.quest === 'writing' ? '#/writing' : '#/toeic';
    const backLbl = info && info.quest === 'speaking' ? 'Speaking' : info && info.quest === 'writing' ? 'Writing' : 'TOEIC';
    return `<div class="game-head"><a class="btn ghost sm" href="${backHref}">${I('chevron-left')}${backLbl}</a><b>${esc(info.title)}</b><span class="spacer"></span>${item && item.topic ? `<span class="pill hide-sm">${esc(item.topic)}</span>` : ''}</div>${toeicReviewNote()}`;
  };
  // Ôn tập TOEIC (?on=<id lượt cũ>): làm đề mới cùng dạng, nhắc lại lỗi của lượt làm kém trước đó
  function toeicReviewNote() {
    const id = routeQuery().get('on');
    const att = id ? (S.attempts || []).find(a => a && a.id === id) : null;
    if (!att || !att.result) return '';
    const r = att.result;
    const issues = (Array.isArray(r.issues) ? r.issues : []).concat(...(Array.isArray(r.parts) ? r.parts.map(p => (p && Array.isArray(p.issues)) ? p.issues : []) : [])).filter(x => x && (x.quote || x.fix)).slice(0, 4);
    const raw = C.attemptRawScore(att);
    return `<div class="card card-pad review-note">${I('rotate-ccw')}<div><b>Ôn tập bằng đề mới.</b> Lần trước (${esc(fmtDate(att.t))}${raw ? ', ' + raw.score + '/' + raw.max : ''}) ở dạng này${issues.length ? ' bạn mắc mấy lỗi sau, lần này tránh nhé:' : ' điểm còn thấp, lần này để ý nội dung đủ ý và rõ ràng.'}${issues.length ? '<ul>' + issues.map(x => `<li>${x.quote ? '<s>' + esc(x.quote) + '</s> → ' : ''}<b>${esc(x.fix || '')}</b>${x.why_vi ? ' · <span class="small muted">' + esc(x.why_vi) + '</span>' : ''}</li>`).join('') + '</ul>' : ''}</div></div>`;
  }
  function taskText(kind, item) {
    if (kind === 'w_q15') {
      return ((item && item.questions) || []).map((q, i) => 'Q' + (i + 1) + ' (' + (q.words || []).join(' / ') + '): ' + (q.desc_en || '')).join('\n');
    }
    if (kind === 'w_email') { const m = item.email; return 'Directions: ' + item.directions + '\n\nFrom: ' + m.from + '\nTo: ' + m.to + '\nSubject: ' + m.subject + '\nSent: ' + m.sent + '\n\n' + m.body; }
    if (kind === 's_q34') return ((item && item.images) || []).map((img, i) => 'Q' + (i + 3) + ': ' + (img.desc_en || '')).join('\n');
    if (kind === 's_q57') return item.intro + '\n' + item.questions.map((q, i) => 'Q' + (i + 5) + '. ' + q).join('\n');
    return item.question;
  }
  function taskHtml(kind, item) {
    if (kind === 'w_q15') {
      const qs = (item && item.questions) || [];
      return `<div class="directions">Viết MỘT câu cho mỗi ảnh, dùng cả 2 từ bắt buộc (được đổi dạng từ, thứ tự tùy ý).</div>
        <div class="toeic-img-grid">${qs.map((q, i) => `<div class="toeic-img-item"><div class="row" style="margin-bottom:6px"><b>Q${i + 1}</b>${(q.words || []).map(w => `<span class="badge soft">${esc(w)}</span>`).join('')}</div>${renderToeicImage(q, { compact: true })}</div>`).join('')}</div>`;
    }
    if (kind === 'w_email') { const m = item.email; return `<div class="directions">${esc(item.directions)}</div><div class="email"><div><b>From:</b> ${esc(m.from)}</div><div><b>To:</b> ${esc(m.to)}</div><div><b>Subject:</b> ${esc(m.subject)}</div><div><b>Sent:</b> ${esc(m.sent)}</div><div class="email-body">${nl2br(m.body)}</div></div>`; }
    if (kind === 's_q34') {
      const imgs = (item && item.images) || [];
      return `<div class="directions">Describe each picture in as much detail as possible (45s prep, 30s speaking).</div>
        <div class="toeic-img-grid">${imgs.map((img, i) => `<div class="toeic-img-item"><div class="small" style="margin-bottom:6px"><b>Q${i + 3}</b></div>${renderToeicImage(img, { compact: true })}</div>`).join('')}</div>`;
    }
    if (kind === 's_q57') return `<div class="directions">${esc(item.intro)}</div><ol start="5" class="qlist">${item.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol>`;
    if (kind === 's_q12') return `<div class="read-passage">${nl2br(item.text)}</div>`;
    if (kind === 's_q810') return infoHtml(item) + (item.caller ? `<div class="directions">${esc(item.caller)}</div>` : '') + `<ol start="8" class="qlist">${item.questions.map((q, i) => `<li>${esc(q)}${i === 2 ? ' <span class="badge soft">đọc 2 lần</span>' : ''}</li>`).join('')}</ol>`;
    return `<div class="prompt-text">${nl2br(item.question)}</div>`;
  }
  // Bảng thông tin Q8–10: dòng có " | " là một hàng của bảng, các hàng liền nhau gộp thành một bảng.
  function infoHtml(item) {
    let html = '', rows = [];
    // Đề mới có tiêu đề cột (item.cols): dòng bảng trùng với tiêu đề thì vẽ thành hàng tiêu đề như tài liệu thật
    const cols = Array.isArray(item.cols) && item.cols.length ? item.cols.join(' | ') : null;
    const flush = () => {
      if (!rows.length) return;
      const head = cols && rows[0].join(' | ') === cols;
      html += `<div class="info-table"><table>${head ? `<thead><tr>${rows[0].map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.slice(head ? 1 : 0).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      rows = [];
    };
    (item.lines || []).forEach(l => {
      if (l.includes('|')) rows.push(l.split('|').map(c => c.trim()));
      else { flush(); html += `<div class="info-line">${esc(l)}</div>`; }
    });
    flush();
    return `<div class="info-sheet"><div class="info-title">${esc(item.title)}</div>${html}</div>`;
  }
  const PART_MAX = { s_q12: 3, s_q34: 3, s_q57: 3, s_q810: 3, s_q11: 5, w_q15: 3 };
  const partLabel = (kind, i) => (
    kind === 's_q34' ? 'Q' + (i + 3)
      : kind === 's_q57' ? 'Q' + (i + 5)
      : kind === 's_q810' ? 'Q' + (i + 8)
      : kind === 's_q12' ? 'Đọc to'
      : kind === 'w_q15' ? 'Q' + (i + 1)
      : 'Câu trả lời'
  );
  function scoreOf(a) {
    return C.attemptRawScore(a);
  }
  function attemptRow(a) {
    const sc = scoreOf(a);
    const mockTag = a.mockId ? `<span class="badge soft">Thi thử${a.mockRange ? ' · ' + esc(a.mockRange) : ''}</span>` : '';
    return `<a class="list-row" href="#/lich-su/${a.id}"><div class="title"><b>${esc(TASK_INFO[a.kind] ? TASK_INFO[a.kind].short : a.kind)} · ${esc(a.topic || '')} ${mockTag}</b><span>${fmtDate(a.t)}</span></div>${sc ? `<span class="score-chip">${fmtScore(sc.score)}<small>/${sc.max}</small></span>` : '<span class="badge">chưa chấm</span>'}<span class="chev">${I('chevron-right')}</span></a>`;
  }

  function buildGradeInput(att) {
    if (att.kind === 'w_q15') {
      const qs = (att.item && att.item.questions) || [];
      const ans = Array.isArray(att.answer) ? att.answer : [];
      return {
        kind: 'w_q15',
        items: qs.map((q, idx) => ({
          desc_en: q.desc_en || '',
          words: Array.isArray(q.words) ? q.words : [],
          answer: String(ans[idx] || '').trim(),
        })),
        minutes: Math.max(1, Math.round((att.seconds || 480) / 60)),
        recurring: topRecurring(),
      };
    }
    if (att.kind.startsWith('w_')) {
      return {
        kind: att.kind,
        task: taskText(att.kind, att.item),
        answer: String(att.answer || ''),
        minutes: Math.max(1, Math.round((att.seconds || 600) / 60)),
        recurring: topRecurring(),
      };
    }
    return {
      kind: att.kind,
      // Server dùng mã bài để lấy bản ghi đã lưu cho AI nghe giọng khi chấm
      attemptId: att.id,
      intro: att.kind === 's_q57' ? ((att.item && att.item.intro) || '') : '',
      parts: (att.parts || []).map((p, idx) => {
        const out = { question: p.question, seconds: p.seconds, transcript: p.transcript };
        if (C.daNgheLai(p)) { out.asr = p.asr; if (p.speech) out.speech = p.speech; }
        if (att.kind === 's_q34') {
          out.desc_en = p.desc_en || (att.item && att.item.images && att.item.images[idx] && att.item.images[idx].desc_en) || '';
        }
        return out;
      }),
      recurring: topRecurring(),
      passage: att.kind === 's_q12' ? (att.item && att.item.text) : undefined,
      info: att.kind === 's_q810' && att.item ? { title: att.item.title, lines: att.item.lines, caller: att.item.caller } : undefined,
    };
  }

  function viewToeic(filterMode) {
    const mode = filterMode === 'speaking' || filterMode === 'writing' ? filterMode : 'all';
    const entries = Object.entries(TASK_INFO).filter(([id]) => (
      mode === 'speaking' ? id.startsWith('s_') : mode === 'writing' ? id.startsWith('w_') : true
    ));
    const bufferKinds = entries.filter(([, t]) => !t.local).map(([id]) => id);
    if (bufferKinds.length) api('/buffer/warm', 'POST', { kinds: bufferKinds }).catch(() => {});
    const k = today();
    const toe = C.toeicReadiness(V, S.attempts);
    const dT = C.diffDays(k, SET.toeicDate);
    const recent = S.attempts.filter(a => (
      mode === 'speaking' ? String(a.kind).startsWith('s_') : mode === 'writing' ? String(a.kind).startsWith('w_') : true
    )).slice(-6).reverse();

    const dayObj = ensureDay();
    const planSteps = (dayObj && Array.isArray(dayObj.quests)) ? dayObj.quests : [];
    const spStep = planSteps.find(q => q.kind === 'speaking');
    const wrStep = planSteps.find(q => q.kind === 'writing');
    const suggestedIds = new Set();
    if (mode !== 'writing' && spStep && !spStep.done) {
      suggestedIds.add(spStep.rerolled && spStep.suggestedKind ? spStep.suggestedKind : C.nextSpeakingKind(S.attempts));
    }
    if (mode !== 'speaking' && wrStep && !wrStep.done) {
      suggestedIds.add(wrStep.rerolled && wrStep.suggestedKind ? wrStep.suggestedKind : C.nextWritingKind(S.attempts));
    }

    const drafts = mode === 'speaking' ? [] : C.writeDraftList(S.writeDraft, Date.now());
    const draftByKind = new Map(drafts.map(d => [d.kind, d]));
    const draftBannerHtml = drafts.length
      ? `<div class="section-title">${I('pen-line')}Bài Writing đang viết dở (${drafts.length})</div>
        <div class="card write-draft-card">${drafts.map(({ kind: dk, draft, status }) => {
          const tInfo = TASK_INFO[dk] || { title: dk, short: dk };
          const progressTxt = dk === 'w_q15' ? status.answeredCount + '/5 câu · ' + status.words + ' từ' : status.words + ' từ';
          return `<div class="list-row write-draft-row">
            <div class="title">
              <b>${esc(tInfo.short)}${draft.item && draft.item.topic ? ' · ' + esc(draft.item.topic) : ''} <span class="badge ${status.expired ? 'bad' : 'warn'}" data-wd-badge="${esc(dk)}">${status.expired ? 'Đã hết giờ' : 'Đang viết dở'}</span></b>
              <span>${progressTxt} · bắt đầu ${fmtDate(status.startedAt)} · <b data-wd-time="${esc(dk)}">${status.expired ? 'Hết giờ — mở để nộp chấm ngay' : 'còn ' + fmtTime(status.leftMs)}</b></span>
            </div>
            <div class="row">
              <a class="btn sm primary" href="#/toeic/${esc(dk)}?resume=1" data-wd-go="${esc(dk)}">${I(status.expired ? 'send' : 'play')}${status.expired ? 'Nộp chấm ngay' : 'Làm tiếp'}</a>
              <button class="btn sm ghost" data-drop-draft="${esc(dk)}" title="Xóa nháp này">${I('trash-2')}Bỏ nháp</button>
            </div>
          </div>`;
        }).join('')}</div>`
      : '';

    const imgAllCount = (IMAGES.images || []).length;
    const imgSpeakCount = (IMAGES.images || []).filter(x => x && x.speak).length;

    const timeNote = dT >= 0 ? `Thi ngày ${viDate(SET.toeicDate)}, còn ${dT} ngày.` : `Ngày thi dự kiến ${viDate(SET.toeicDate)}.`;
    const pageTitle = mode === 'speaking' ? 'TOEIC Speaking' : mode === 'writing' ? 'TOEIC Writing' : 'TOEIC Speaking & Writing';
    const pageDesc = mode === 'speaking'
      ? `${timeNote} Đủ 5 dạng Speaking (11 câu như thi thật). Q3–4 dùng bộ ảnh sẵn trên máy; các dạng còn lại AI soạn đề mới mỗi lần.`
      : mode === 'writing'
        ? `${timeNote} Đủ 3 dạng Writing (8 câu như thi thật). Q1–5 dùng bộ ảnh sẵn trên máy; Q6–7 và Q8 AI soạn đề mới, tự lưu nháp theo giờ thật.`
        : `${timeNote} Đủ 11 câu Speaking và 8 câu Writing như thi thật, kèm chế độ Thi thử đầy đủ có quy đổi điểm ước lượng 0–200.`;

    const todayHereHtml = mode === 'speaking'
      ? renderTodayHereCard('speaking')
      : mode === 'writing'
        ? renderTodayHereCard('writing')
        : (renderTodayHereCard('speaking') + renderTodayHereCard('writing'));
    const reviewKinds = mode === 'speaking' ? C.SPEAKING_ORDER : mode === 'writing' ? C.WRITING_ORDER : C.SPEAKING_ORDER.concat(C.WRITING_ORDER);
    const kindBoxes = C.toeicKindBoxes(S.attempts, reviewKinds);
    const toeicReviewHtml = reviewSectionHtml({
      desc: 'Dạng đề bạn làm kém (dưới 55% điểm) trong 30 ngày gần đây: ôn bằng một ĐỀ MỚI cùng dạng, trên đầu đề nhắc lại lỗi lần trước để tránh. Đề mới đạt thì mục đó rời Ôn tập. Dạng đề đến hạn hoặc còn yếu theo hộp cũng nằm ở đây.',
      empty: 'Chưa có đề nào cần ôn. Lượt làm điểm thấp sẽ vào đây để làm lại.',
      boxes: C.srsBoxCounts(Object.values(kindBoxes)),
      items: C.toeicReviewList(S.attempts, reviewKinds, today()).map(x => ({
        href: x.type === 'redo' ? '#/toeic/' + x.kind + '?on=' + encodeURIComponent(x.att.id) : '#/toeic/' + x.kind,
        title: (TASK_INFO[x.kind] ? TASK_INFO[x.kind].short : x.kind) + (x.type === 'redo' ? ' · ' + (x.att.topic || 'đề đã làm') : ' · luyện thêm dạng này'),
        sub: x.type === 'redo' ? 'Ôn bằng đề mới cùng dạng, kèm lỗi cần tránh · lần trước ' + x.score + '/' + x.max + ' (' + fmtDate(x.att.t) + ')' : 'Lần gần nhất ' + x.srs.last + '/5 · ' + (x.srs.due <= today() ? 'đến hạn' : 'ôn lại ' + viDate(x.srs.due)),
        reason: x.reason, srs: x.type === 'kind' ? x.srs : null,
      })),
    });

    const bossHtml = mode === 'all'
      ? `<div class="card boss"><div class="boss-head"><b>Boss TOEIC S&amp;W</b>${dT >= 0 ? `<span class="badge ${dT <= 7 ? 'bad' : ''}">còn ${dT} ngày</span>` : ''}</div><div class="hpbar"><i style="width:${toe.pct}%"></i><span>Sẵn sàng ${toe.pct}%</span></div><div class="small muted">Speaking ${toe.sp}/30 bài · Writing ${toe.wr}/20 bài · từ thuộc ${Math.round(toe.parts.vocab * 100)}%</div>${renderToeicTargetLine('all')}<div class="row"><a class="btn sm primary" href="#/thi-thu">${I('gauge')}Thi thử đầy đủ</a></div></div>`
      : `<div class="card boss boss-mini"><div class="boss-head"><b>Boss TOEIC S&amp;W</b><span class="small muted">Sẵn sàng ${toe.pct}% · ${mode === 'speaking' ? 'Speaking ' + toe.sp + '/30 bài' : 'Writing ' + toe.wr + '/20 bài'}</span>${dT >= 0 ? `<span class="badge ${dT <= 7 ? 'bad' : ''}">còn ${dT} ngày</span>` : ''}</div><div class="progress thin"><i style="width:${toe.pct}%"></i></div>${renderToeicTargetLine(mode)}<div class="row"><a class="btn sm" href="#/thi-thu">${I('gauge')}Thi thử ${mode === 'speaking' ? 'Speaking' : 'Writing'} đầy đủ</a></div></div>`;

    view.innerHTML = page(`${head(pageTitle, pageDesc, 'TOEIC S&W')}
      ${todayHereHtml}
      ${toeicReviewHtml}
      ${bossHtml}
      ${!window.MediaRecorder && mode !== 'writing' ? `<div class="banner warn">${I('circle-alert')}<span>Trình duyệt này không ghi âm được nên máy không có bản ghi để nghe lại. Mở bằng Chrome hoặc Edge để làm Speaking; nếu không, bạn sẽ phải gõ lại câu trả lời.</span></div>` : ''}
      ${draftBannerHtml}
      <div class="section-title">${I('target')}Chọn dạng bài</div>
      <div class="grid cols-2">${entries.map(([id, t]) => {
        const wd = draftByKind.get(id);
        const isSug = suggestedIds.has(id);
        const wdChip = wd
          ? `<span class="badge ${wd.status.expired ? 'bad' : 'warn'}" data-wd-card="${esc(id)}">${wd.status.expired ? 'Hết giờ · chờ nộp' : 'Đang viết dở · ' + fmtTime(wd.status.leftMs)}</span>`
          : '';
        const statusChip = t.local
          ? `<span class="badge soft">Sẵn trên máy · ${id === 's_q34' ? imgSpeakCount : imgAllCount} ảnh</span>`
          : `<span class="badge soft" data-buf="${id}">…</span>`;
        return `<a class="card game-card ${isSug ? 'is-suggested' : ''}" href="#/toeic/${id}"><span class="gicon">${I(t.icon, 'i-lg')}</span><div><b>${t.title}</b><p>${t.desc}</p><div class="row">${isSug ? '<span class="badge ok">Gợi ý hôm nay</span>' : ''}${statusChip}${wdChip}</div></div></a>`;
      }).join('')}</div>
      <div class="section-title">${I('history')}${mode === 'speaking' ? 'Bài Speaking gần đây' : mode === 'writing' ? 'Bài Writing gần đây' : 'Bài gần đây'} <span class="spacer"></span><a class="btn ghost sm" href="#/lich-su">Xem hết</a></div>
      <div class="card">${recent.length ? recent.map(attemptRow).join('') : '<div class="empty">Chưa có bài nào. Làm thử một câu đi!</div>'}</div>`);
    if (bufferKinds.length) {
      const paint = st => bufferKinds.forEach(id => {
        const el = $(`[data-buf="${id}"]`);
        if (el && st[id]) el.textContent = st[id].count ? 'Sẵn ' + st[id].count + ' đề' : st[id].pending ? 'AI đang soạn đề…' : 'Chưa có đề sẵn';
      });
      api('/buffer/status').then(paint).catch(() => {});
      every(4000, () => api('/buffer/status').then(paint).catch(() => {}));
    }
    if (drafts.length) {
      every(1000, () => {
        const now = Date.now();
        C.writeDraftList(S.writeDraft, now).forEach(({ kind: dk, status }) => {
          const tmEl = $(`[data-wd-time="${dk}"]`);
          if (tmEl) tmEl.textContent = status.expired ? 'Hết giờ — mở để nộp chấm ngay' : 'còn ' + fmtTime(status.leftMs);
          const bgEl = $(`[data-wd-badge="${dk}"]`);
          if (bgEl) {
            bgEl.className = 'badge ' + (status.expired ? 'bad' : 'warn');
            bgEl.textContent = status.expired ? 'Đã hết giờ' : 'Đang viết dở';
          }
          const cardEl = $(`[data-wd-card="${dk}"]`);
          if (cardEl) {
            cardEl.className = 'badge ' + (status.expired ? 'bad' : 'warn');
            cardEl.textContent = status.expired ? 'Hết giờ · chờ nộp' : 'Đang viết dở · ' + fmtTime(status.leftMs);
          }
          const goEl = $(`[data-wd-go="${dk}"]`);
          if (goEl && status.expired) goEl.innerHTML = I('send') + 'Nộp chấm ngay';
        });
      });
    }
    view.onclick = e => {
      const drop = e.target.closest('[data-drop-draft]');
      if (!drop) return;
      const dk = drop.dataset.dropDraft;
      const tInfo = TASK_INFO[dk] || { short: dk };
      if (!confirm('Xóa bản nháp bài ' + tInfo.short + '?')) return;
      S.writeDraft = C.writeDraftClear(S.writeDraft, dk);
      save(true);
      toast('Đã xóa bản nháp ' + tInfo.short);
      route();
    };
  }

  async function viewTask(kind) {
    const info = TASK_INFO[kind];
    if (!info) return viewToeic();
    const myHash = location.hash;

    function launchWriting(item, resumeDraft) {
      if (kind === 'w_q15') return runWritingQ15(item, resumeDraft);
      return runWriting(kind, item, resumeDraft);
    }

    async function loadFreshTask() {
      // Làm lại đúng đề của một lượt cũ (nút "Làm lại đúng đề này" ở trang kết quả / Lịch sử)
      const redoId = routeQuery().get('lam-lai');
      const redo = redoId ? (S.attempts || []).find(a => a && a.id === redoId && a.kind === kind && a.item) : null;
      if (redo) {
        toast('Làm lại đúng đề lần trước (' + fmtDate(redo.t) + ').', 'ok');
        const item = JSON.parse(JSON.stringify(redo.item));
        if (kind.startsWith('w_')) return launchWriting(item, null);
        return runSpeaking(kind, item);
      }
      if (kind === 's_q34') {
        const built = C.buildSpeakingQ34Item(IMAGES.images, S.imgRecent);
        if (!built) return showError(new Error('Chưa tải được bộ ảnh cho Speaking Q3–4 (data/toeic-images/images.json)'), route);
        S.imgRecent = built.recentIds;
        save();
        return runSpeaking('s_q34', built.item);
      }
      if (kind === 'w_q15') {
        const built = C.buildWritingQ15Item(IMAGES.images, S.imgRecent);
        if (!built) return showError(new Error('Chưa tải được bộ ảnh cho Writing Q1–5 (data/toeic-images/images.json)'), route);
        S.imgRecent = built.recentIds;
        save();
        return runWritingQ15(built.item, null);
      }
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
      if (kind.startsWith('w_')) launchWriting(item, null); else runSpeaking(kind, item);
    }

    if (kind.startsWith('w_')) {
      const existing = S.writeDraft && S.writeDraft[kind];
      const st = C.writeDraftStatus(existing, Date.now());
      if (st.exists) {
        if (st.expired || routeQuery().get('resume') === '1') {
          return launchWriting(existing.item, existing);
        }
        const preview = Array.isArray(existing.answer)
          ? existing.answer.map((s, i) => String(s || '').trim() ? 'Q' + (i + 1) + ': ' + String(s).trim() : '').filter(Boolean).join('\n')
          : String(existing.answer || '').trim();
        const snippet = preview.length > 260 ? preview.slice(0, 260) + '…' : preview;
        const writtenInfo = kind === 'w_q15'
          ? `đã viết <b>${st.answeredCount}/5</b> câu (<b>${st.words}</b> từ)`
          : `đã viết <b>${st.words}</b> từ`;
        view.innerHTML = page(`${taskHead(info, existing.item)}
          <div class="card card-pad write-resume-card">
            <div class="row" style="margin-bottom:8px">
              <span class="badge warn">${I('pen-line')}Bài đang viết dở</span>
              <span class="spacer"></span>
              <span class="timer ${st.leftMs < 60000 ? 'low' : ''}" id="wdAskTm">${I('timer')}${fmtTime(st.leftMs)}</span>
            </div>
            <h2 style="margin:0 0 6px">Làm tiếp bài đang viết?</h2>
            <p class="small muted" style="margin:0 0 12px">Bắt đầu lúc <b>${fmtDate(st.startedAt)}</b> · ${writtenInfo}${st.topic ? ' · ' + esc(st.topic) : ''}. Đồng hồ vẫn tính theo giờ thật như thi thật; nếu hết giờ bản nháp sẽ được nộp ngay để chấm.</p>
            ${snippet ? `<div class="answer-box" style="margin:0 0 14px">${nl2br(snippet)}</div>` : ''}
            <div class="row">
              <button class="btn primary" data-act="resume-draft">${I('play')}Làm tiếp bài đang viết</button>
              <button class="btn" data-act="discard-draft">${I('shuffle')}Bỏ nháp, lấy đề mới</button>
              <a class="btn ghost" href="#/writing">Về Writing</a>
            </div>
          </div>`, 'narrow');
        let resolved = false;
        const promptTk = every(500, () => {
          if (resolved) return;
          const curSt = C.writeDraftStatus(S.writeDraft && S.writeDraft[kind], Date.now());
          if (!curSt.exists) { resolved = true; clearInterval(promptTk); return; }
          const el = $('#wdAskTm');
          if (el) { el.innerHTML = I('timer') + fmtTime(curSt.leftMs); el.classList.toggle('low', curSt.leftMs < 60000); }
          if (curSt.expired) {
            resolved = true;
            clearInterval(promptTk);
            launchWriting(existing.item, existing);
          }
        });
        view.onclick = e => {
          const b = e.target.closest('[data-act]');
          if (!b || resolved) return;
          if (b.dataset.act === 'resume-draft') {
            resolved = true;
            clearInterval(promptTk);
            launchWriting(existing.item, existing);
          } else if (b.dataset.act === 'discard-draft') {
            if (st.words >= 5 && !confirm('Xóa bản nháp ' + st.words + ' từ này để lấy đề mới?')) return;
            resolved = true;
            clearInterval(promptTk);
            S.writeDraft = C.writeDraftClear(S.writeDraft, kind);
            save(true);
            loadFreshTask();
          }
        };
        return;
      }
    }

    loadFreshTask();
  }

  function runWriting(kind, item, resumeDraft) {
    const info = TASK_INFO[kind];
    const minutes = (resumeDraft && Number(resumeDraft.minutes)) || info.minutes;
    let started = resumeDraft ? Number(resumeDraft.startedAt) : 0;
    let endAt = started ? started + minutes * 60000 : 0;
    let answerDraft = resumeDraft ? String(resumeDraft.answer || '') : '';
    let submitted = false;
    let draftTimer = null;
    let clockStarted = false;

    function persistDraft(immediate) {
      if (!started || submitted) return;
      clearTimeout(draftTimer); draftTimer = null;
      const ta = $('#ans');
      if (ta) answerDraft = ta.value;
      const now = Date.now();
      const base = (S.writeDraft && S.writeDraft[kind]) || C.writeDraftCreate(kind, item, { startedAt: started, minutes, answer: answerDraft, now });
      S.writeDraft = C.writeDraftSet(S.writeDraft, kind, C.writeDraftUpdate(base, answerDraft, now));
      save(!!immediate);
    }

    function scheduleDraftSave() {
      if (!started || submitted) return;
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        draftTimer = null;
        persistDraft(false);
        const dn = $('#draftNote');
        if (dn) dn.textContent = 'Đã lưu nháp lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · rời trang đồng hồ vẫn chạy.';
      }, 1000);
    }

    onBeforeFlush(() => {
      if (started && !submitted && draftTimer) persistDraft(false);
    });
    onCleanup(() => {
      if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
      if (started && !submitted) persistDraft(false);
    });

    function render() {
      const left = started ? Math.max(0, endAt - Date.now()) : minutes * 60000;
      view.innerHTML = page(`${taskHead(info, item)}
        <div class="write-layout">
          <div class="card card-pad task-box">${taskHtml(kind, item)}</div>
          <div class="card card-pad write-box">
            <div class="row"><span class="timer ${started && left < 60000 ? 'low' : ''}" id="tm">${I('timer')}${fmtTime(left)}</span><span class="pill">Số từ <b id="wc">${C.countWords(answerDraft)}</b></span><span class="spacer"></span>${started ? '' : `<button class="btn ghost sm" data-act="drop-item" title="Bỏ đề AI lỗi thời/chưa ổn này và lấy đề khác ngay">${I('trash-2')}Bỏ câu này</button><button class="btn ghost sm" data-act="other">${I('shuffle')}Đổi đề</button>`}</div>
            <textarea class="input essay" id="ans" placeholder="${started ? 'Viết bài ở đây…' : 'Bấm Bắt đầu để tính giờ'}" ${started ? '' : 'disabled'} spellcheck="false">${esc(answerDraft)}</textarea>
            <div class="row">${started ? `<button class="btn primary" data-act="submit">${I('send')}Nộp bài</button><span class="small muted" id="draftNote">${resumeDraft ? 'Đã khôi phục bài đang viết · tự lưu nháp mỗi 1 giây.' : 'Như thi thật: không có kiểm tra chính tả · tự lưu nháp mỗi 1 giây.'}</span>` : `<button class="btn primary" data-act="start">${I('play')}Bắt đầu (${minutes} phút)</button>`}</div>
          </div>
        </div>`);
    }

    function submit(auto) {
      if (submitted) return;
      const ta = $('#ans');
      const answer = ta ? ta.value : answerDraft;
      if (!auto && C.countWords(answer) < 5) return toast('Viết thêm chút nữa rồi hãy nộp nhé', 'bad');
      submitted = true;
      clearTimeout(draftTimer); draftTimer = null;
      const now = Date.now();
      const st = C.writeDraftStatus({ kind, item, answer, startedAt: started || now, minutes }, now);
      S.writeDraft = C.writeDraftClear(S.writeDraft, kind);
      const att = { id: uid(), t: now, kind, topic: item.topic, item, answer, seconds: Math.max(1, st.elapsedSec || Math.round((now - started) / 1000)), result: null };
      S.attempts.push(att);
      save(true);
      gain(kind === 'w_email' ? C.XP.writing_email : C.XP.writing_essay, 'nộp bài ' + info.short);
      progress('writing', 1);
      toeicReviewProgress(att);
      gradeAttempt(att);
    }

    function startClock() {
      if (clockStarted) return;
      clockStarted = true;
      every(500, () => {
        if (submitted || !started) return;
        const left = endAt - Date.now();
        const tm = $('#tm');
        if (tm) { tm.innerHTML = I('timer') + fmtTime(left); tm.classList.toggle('low', left < 60000); }
        if (left <= 0) { toast('Hết giờ! Bài được nộp tự động.', 'quest'); submit(true); }
      });
    }

    view.oninput = e => {
      if (e.target.id === 'ans') {
        answerDraft = e.target.value;
        const wc = $('#wc');
        if (wc) wc.textContent = C.countWords(answerDraft);
        scheduleDraftSave();
      }
    };
    view.onclick = async e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'other') return route();
      if (act === 'drop-item') {
        if (started) return;
        b.disabled = true;
        await dropBufferItem(kind, item);
        toast('Đã bỏ đề này, đang lấy đề khác…');
        return route();
      }
      if (act === 'start') {
        started = Date.now();
        endAt = started + minutes * 60000;
        S.writeDraft = C.writeDraftSet(S.writeDraft, kind, C.writeDraftCreate(kind, item, { startedAt: started, minutes, answer: '', now: started }));
        save();
        render();
        const ta = $('#ans');
        if (ta) ta.focus();
        startClock();
      }
      if (act === 'submit' && confirm('Nộp bài để AI chấm?')) submit(false);
    };

    if (resumeDraft) {
      const st = C.writeDraftStatus(resumeDraft, Date.now());
      if (st.expired) {
        toast('Đã hết giờ làm bài! Bản nháp được nộp tự động để chấm.', 'quest');
        submit(true);
        return;
      }
      render();
      const ta = $('#ans');
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      startClock();
    } else {
      render();
    }
  }

  function renderWq15CardHtml(q, idx, ansText, started) {
    const chk = C.checkWordPair(ansText, q.words);
    const hasText = String(ansText || '').trim().length > 0;
    const badgeCls = !hasText ? 'soft' : chk.ok ? 'ok' : 'warn';
    const badgeTxt = !hasText ? 'Chưa viết' : chk.ok ? 'Đủ 2 từ' : 'Thiếu: ' + chk.missing.join(', ');
    return `<div class="card card-pad wq15-card" data-wq-card="${idx}">
      <div class="row" style="margin-bottom:8px">
        <b>Câu ${idx + 1} (Q${idx + 1})</b>
        <span class="spacer"></span>
        <span class="badge ${badgeCls}" data-wq-st="${idx}">${esc(badgeTxt)}</span>
      </div>
      <div class="wq15-body">
        <div class="wq15-img">${renderToeicImage(q, { compact: true })}</div>
        <div class="wq15-right">
          <div class="wq15-words" data-wq-words="${idx}">
            <span class="small muted">2 từ bắt buộc:</span>
            ${(chk.results || []).map((r, wi) => `<span class="wq15-word ${r.found ? 'hit' : ''}" data-wq-w="${idx}-${wi}">${r.found ? I('check') : ''}${esc(r.word)}</span>`).join('')}
          </div>
          <textarea class="input wq15-input" data-wq="${idx}" rows="3" spellcheck="false" placeholder="Viết MỘT câu mô tả ảnh, dùng cả 2 từ bắt buộc (được đổi dạng từ, thứ tự tùy ý)…" ${started ? '' : 'disabled'}>${esc(ansText)}</textarea>
          <div class="small muted">Gợi ý: viết câu trọn vẹn (chủ ngữ + động từ), kết thúc bằng dấu chấm.</div>
        </div>
      </div>
    </div>`;
  }

  function updateWq15CardUI(idx, q, text, answers) {
    const chk = C.checkWordPair(text, q.words);
    const hasText = String(text || '').trim().length > 0;
    const stEl = $(`[data-wq-st="${idx}"]`);
    if (stEl) {
      stEl.className = 'badge ' + (!hasText ? 'soft' : chk.ok ? 'ok' : 'warn');
      stEl.textContent = !hasText ? 'Chưa viết' : chk.ok ? 'Đủ 2 từ' : 'Thiếu: ' + chk.missing.join(', ');
    }
    (chk.results || []).forEach((r, wi) => {
      const wEl = $(`[data-wq-w="${idx}-${wi}"]`);
      if (wEl) {
        wEl.classList.toggle('hit', !!r.found);
        wEl.innerHTML = (r.found ? I('check') : '') + esc(r.word);
      }
    });
    const doneEl = $('#wqDone');
    if (doneEl) doneEl.textContent = answers.filter(s => String(s || '').trim().length > 0).length + '/' + answers.length;
    const wcEl = $('#wc');
    if (wcEl) wcEl.textContent = answers.reduce((a, s) => a + C.countWords(s), 0);
  }

  function renderWq15WarnHtml(chk, forceAct, forceLabel) {
    if (!chk || chk.allOk) return '';
    return `<div class="card card-pad wq15-warn" id="wqWarnCard">
      <div class="row" style="margin-bottom:6px">${I('circle-alert')}<b>Kiểm tra nhanh trước khi nộp: có ${chk.warnings.length} câu chưa đủ yêu cầu</b></div>
      <ul class="small" style="margin:4px 0 12px;padding-left:20px">
        ${chk.warnings.map(w => `<li><b>Q${w.index + 1}:</b> ${w.empty ? 'chưa viết câu nào' : 'chưa thấy đủ từ bắt buộc (' + w.missing.map(m => '<code>' + esc(m) + '</code>').join(', ') + ')'}</li>`).join('')}
      </ul>
      <div class="small muted" style="margin-bottom:10px">Bạn vẫn có thể nộp bài ngay (máy kiểm gốc từ cơ bản nên đôi khi từ đổi dạng đặc biệt vẫn đúng; AI sẽ chấm chính xác).</div>
      <div class="row">
        <button class="btn primary" data-act="${esc(forceAct)}">${I('send')}${esc(forceLabel)}</button>
        <button class="btn ghost" data-act="dismiss-warn">Quay lại sửa</button>
      </div>
    </div>`;
  }

  function runWritingQ15(item, resumeDraft) {
    const kind = 'w_q15';
    const info = TASK_INFO[kind];
    const qs = (item && item.questions) || [];
    const minutes = (resumeDraft && Number(resumeDraft.minutes)) || info.minutes || 8;
    let started = resumeDraft ? Number(resumeDraft.startedAt) : 0;
    let endAt = started ? started + minutes * 60000 : 0;
    let answers = qs.map((_, i) => (resumeDraft && Array.isArray(resumeDraft.answer) ? String(resumeDraft.answer[i] || '') : ''));
    let submitted = false;
    let draftTimer = null;
    let clockStarted = false;

    function syncAnswersFromDom() {
      $$('[data-wq]').forEach(el => {
        const idx = Number(el.dataset.wq);
        if (idx >= 0 && idx < answers.length) answers[idx] = el.value;
      });
    }
    function persistDraft(immediate) {
      if (!started || submitted) return;
      clearTimeout(draftTimer); draftTimer = null;
      syncAnswersFromDom();
      const now = Date.now();
      const base = (S.writeDraft && S.writeDraft[kind]) || C.writeDraftCreate(kind, item, { startedAt: started, minutes, answer: answers.slice(), now });
      S.writeDraft = C.writeDraftSet(S.writeDraft, kind, C.writeDraftUpdate(base, answers.slice(), now));
      save(!!immediate);
    }
    function scheduleDraftSave() {
      if (!started || submitted) return;
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        draftTimer = null;
        persistDraft(false);
        const dn = $('#draftNote');
        if (dn) dn.textContent = 'Đã lưu nháp lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · rời trang đồng hồ vẫn chạy.';
      }, 1000);
    }

    onBeforeFlush(() => { if (started && !submitted && draftTimer) persistDraft(false); });
    onCleanup(() => {
      if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
      if (started && !submitted) persistDraft(false);
    });
    onContentUpdated((knd, oid, updated) => {
      if (knd !== 'image' || !updated) return;
      qs.forEach(q => {
        if (q && q.id === oid) {
          q.desc_en = updated.desc_en;
        }
      });
      return true;
    });

    function render() {
      if (!started) {
        view.innerHTML = page(`${taskHead(info, item)}
          <div class="card card-pad">
            <div class="directions"><b>Format TOEIC Writing Q1–5:</b> Bạn sẽ xem <b>5 ảnh</b>, mỗi ảnh kèm <b>2 từ (hoặc cụm từ) bắt buộc</b>. Viết <b>MỘT câu</b> mô tả mỗi ảnh và dùng cả 2 từ đó (được đổi dạng từ như số nhiều/chia thì, thứ tự tùy ý). Tổng thời gian cho cả 5 câu là <b>${minutes} phút</b>.</div>
            <p class="small muted" style="margin:0 0 14px">Bộ 5 ảnh đã được chọn sẵn từ kho ảnh CC0 trên máy. Bấm <b>Bắt đầu</b> để mở 5 ảnh và chạy đồng hồ 8 phút (tự lưu nháp theo giờ thật).</p>
            <div class="row">
              <button class="btn primary" data-act="start">${I('play')}Bắt đầu (${minutes} phút)</button>
              <button class="btn ghost" data-act="other">${I('shuffle')}Đổi bộ 5 ảnh khác</button>
            </div>
          </div>`, 'narrow');
        return;
      }
      const left = Math.max(0, endAt - Date.now());
      const answeredCount = answers.filter(s => String(s || '').trim().length > 0).length;
      const totalWords = answers.reduce((a, s) => a + C.countWords(s), 0);
      view.innerHTML = page(`${taskHead(info, item)}
        <div class="card card-pad wq15-toolbar">
          <div class="row">
            <span class="timer ${left < 60000 ? 'low' : ''}" id="tm">${I('timer')}${fmtTime(left)}</span>
            <span class="pill">Đã viết <b id="wqDone">${answeredCount}/${qs.length}</b></span>
            <span class="pill hide-sm">Số từ <b id="wc">${totalWords}</b></span>
            <span class="spacer"></span>
            <button class="btn primary" data-act="submit">${I('send')}Nộp bài</button>
          </div>
          <div class="small muted" id="draftNote" style="margin-top:6px">${resumeDraft ? 'Đã khôi phục bản nháp · tự lưu mỗi 1 giây, rời trang đồng hồ vẫn chạy.' : 'Không có kiểm tra chính tả như thi thật · tự lưu nháp mỗi 1 giây.'}</div>
        </div>
        <div id="wqWarnSlot"></div>
        <div class="wq15-list">${qs.map((q, i) => renderWq15CardHtml(q, i, answers[i], true)).join('')}</div>
        <div class="row" style="margin-top:14px">
          <button class="btn primary" data-act="submit">${I('send')}Nộp cả 5 câu để AI chấm</button>
        </div>`);
    }

    function submit(auto) {
      if (submitted) return;
      syncAnswersFromDom();
      if (!auto && !answers.some(s => String(s || '').trim())) {
        return toast('Hãy viết ít nhất một câu trước khi nộp nhé', 'bad');
      }
      submitted = true;
      clearTimeout(draftTimer); draftTimer = null;
      const now = Date.now();
      const st = C.writeDraftStatus({ kind, item, answer: answers.slice(), startedAt: started || now, minutes }, now);
      S.writeDraft = C.writeDraftClear(S.writeDraft, kind);
      const att = {
        id: uid(),
        t: now,
        kind,
        topic: item.topic,
        item,
        answer: answers.slice(),
        seconds: Math.max(1, st.elapsedSec || Math.round((now - started) / 1000)),
        result: null,
      };
      S.attempts.push(att);
      save(true);
      gain(C.XP.writing_q15, 'nộp bài ' + info.short);
      progress('writing', 1);
      toeicReviewProgress(att);
      gradeAttempt(att);
    }

    function startClock() {
      if (clockStarted) return;
      clockStarted = true;
      every(500, () => {
        if (submitted || !started) return;
        const left = endAt - Date.now();
        const tm = $('#tm');
        if (tm) { tm.innerHTML = I('timer') + fmtTime(left); tm.classList.toggle('low', left < 60000); }
        if (left <= 0) { toast('Hết 8 phút! Bài Writing Q1–5 được nộp tự động.', 'quest'); submit(true); }
      });
    }

    view.oninput = e => {
      const ta = e.target.closest('[data-wq]');
      if (!ta) return;
      const idx = Number(ta.dataset.wq);
      if (idx >= 0 && idx < qs.length) {
        answers[idx] = ta.value;
        updateWq15CardUI(idx, qs[idx], ta.value, answers);
        const slot = $('#wqWarnSlot');
        if (slot && slot.innerHTML) slot.innerHTML = '';
        scheduleDraftSave();
      }
    };
    view.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'other') return route();
      if (act === 'start') {
        started = Date.now();
        endAt = started + minutes * 60000;
        S.writeDraft = C.writeDraftSet(S.writeDraft, kind, C.writeDraftCreate(kind, item, { startedAt: started, minutes, answer: answers.slice(), now: started }));
        save();
        render();
        const firstTa = $('[data-wq="0"]');
        if (firstTa) firstTa.focus();
        startClock();
        return;
      }
      if (act === 'dismiss-warn') {
        const slot = $('#wqWarnSlot');
        if (slot) slot.innerHTML = '';
        return;
      }
      if (act === 'force-submit') return submit(false);
      if (act === 'submit') {
        syncAnswersFromDom();
        if (!answers.some(s => String(s || '').trim())) return toast('Hãy viết ít nhất một câu trước khi nộp nhé', 'bad');
        const chk = C.checkWritingQ15(answers, qs);
        if (!chk.allOk) {
          const slot = $('#wqWarnSlot');
          if (slot) {
            slot.innerHTML = renderWq15WarnHtml(chk, 'force-submit', 'Vẫn nộp bài để chấm');
            slot.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
        if (confirm('Nộp cả 5 câu để AI chấm?')) submit(false);
      }
    };

    if (resumeDraft) {
      const st = C.writeDraftStatus(resumeDraft, Date.now());
      if (st.expired) {
        toast('Đã hết giờ làm bài! Bản nháp được nộp tự động để chấm.', 'quest');
        submit(true);
        return;
      }
      render();
      startClock();
    } else {
      render();
    }
  }

  // Các bước của một bài Speaking. say: số lần máy đọc câu hỏi (0 = không đọc). hidden: câu hỏi chỉ nghe, không hiện chữ.
  function speakSteps(kind, item) {
    if (kind === 's_q11') return [{ question: item.question, prep: 45, seconds: 60, say: 1 }];
    if (kind === 's_q12') return [{ question: 'Read the text aloud.', prep: 45, seconds: 45, say: 0 }];
    if (kind === 's_q34') {
      return ((item && item.images) || []).map((img, i) => ({
        question: 'Describe picture Q' + (i + 3) + ' in as much detail as possible.',
        prep: 45,
        seconds: 30,
        say: 0,
        image: img,
        desc_en: img.desc_en || '',
      }));
    }
    if (kind === 's_q810') return item.questions.map((q, i) => ({ question: q, prep: 3, seconds: i === 2 ? 30 : 15, say: i === 2 ? 2 : 1, hidden: true }));
    return item.questions.map((q, i) => ({ question: q, prep: 3, seconds: i === 2 ? 30 : 15, say: 1 }));
  }
  const READY_NOTE = {
    s_q11: 'Máy đọc đề, sau đó bạn có 45 giây chuẩn bị và 60 giây để nói.',
    s_q57: 'Máy đọc phần giới thiệu rồi đọc từng câu. Mỗi câu chuẩn bị 3 giây, sau đó nói 15, 15 và 30 giây.',
    s_q12: 'Bấm Bắt đầu thì đoạn văn hiện ra. Bạn có 45 giây đọc thầm để chuẩn bị, nghe tiếng bíp thì đọc to trong 45 giây. Máy không đọc mẫu.',
    s_q34: 'Bấm Bắt đầu thì ảnh Q3 rồi Q4 lần lượt hiện ra. Mỗi ảnh chuẩn bị 45 giây rồi nói mô tả trong 30 giây. Ảnh hiện suốt lúc chuẩn bị và lúc nói.',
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
  async function uploadMockRecording(attemptId, partIdx, blob) {
    if (!blob || !blob.size || blob.size > 3 * 1024 * 1024) return;
    try {
      await api('/recording', 'POST', { attemptId, i: partIdx, data: await blobToBase64(blob) });
      let changed = false;
      if (S.mockActive && Array.isArray(S.mockActive.sections)) {
        const sec = S.mockActive.sections.find(s => s.attemptId === attemptId);
        if (sec) { sec.rec = sec.rec || []; sec.rec[partIdx] = true; changed = true; }
      }
      const att = S.attempts.find(x => x.id === attemptId);
      if (att) { att.rec = att.rec || []; att.rec[partIdx] = true; changed = true; }
      if (changed) save();
    } catch (e) { /* bỏ qua lỗi lưu audio nền */ }
  }

  function runSpeaking(kind, item) {
    const info = TASK_INFO[kind];
    const canSay = !!window.speechSynthesis;
    const steps = speakSteps(kind, item);
    const parts = steps.map(s => {
      const p = { question: s.question, seconds: s.seconds, transcript: '' };
      if (s.desc_en) p.desc_en = s.desc_en;
      return p;
    });
    const audio = [], blobs = [];
    let recorder = null, phase = 'ready', stepI = 0, phaseEnd = 0, skipNow = false, dead = false, sayN = 0, stopMeter = () => {}, daHoiKhongKhop = false;
    // Chỉ máy nghe lại (Gemini, lỗi thì Whisper) chuyển bản ghi thành chữ (không dùng nhận dạng của trình duyệt). Mỗi phần chạy nền ngay khi nói xong phần đó.
    // whisper: 'cho' | 'xong' | 'loi' | '' (máy chưa có Whisper). gen tăng khi Làm lại để bỏ kết quả của lượt cũ về muộn.
    const whisperJobs = [];
    let gen = 0;
    function startWhisper(i, blob) {
      const g = gen;
      parts[i].whisper = 'cho';
      whisperJobs[i] = whisperTranscribe(blob, kind).then(res => {
        if (g !== gen) return;
        if (!res) { parts[i].whisper = ''; return; }
        parts[i].whisperText = res.text;
        if (!parts[i].userEdited) parts[i].transcript = res.text;
        parts[i].speech = res.speech;
        parts[i].words = kind === 's_q12' ? res.words : undefined;
        parts[i].asr = res.engine;
        parts[i].asrFallback = res.fallback;
        parts[i].whisper = 'xong';
      }).catch(e => { if (g === gen) { parts[i].whisper = 'loi'; parts[i].whisperErr = e.message; } })
        .then(() => { if (g === gen && !dead && phase === 'review') updateReviewPart(i); });
    }
    const typeNote = kind === 's_q12' ? 'gõ lại những gì bạn đã đọc' : 'gõ lại ý bạn đã nói';
    const whisperLine = i => {
      const p = parts[i];
      const ten = asrTen(p.asr);
      const luiVe = p.asrFallback ? ` (Gemini lỗi: ${esc(String(p.asrFallback).slice(0, 120))}, đã dùng Whisper)` : '';
      if (p.whisper === 'cho') return `<div class="wsp-line" data-wst="${i}"><span class="spinner sm"></span>${ten} đang nghe lại bản ghi… ${ten === 'Gemini' ? 'thường mất 10–30 giây.' : 'thường mất gần bằng thời gian bạn nói.'}</div>`;
      if (p.whisper === 'xong' && !p.whisperText) return `<div class="wsp-line bad" data-wst="${i}">${I('circle-alert')}${ten} không nghe ra chữ nào${luiVe}. Nghe lại bản ghi để kiểm tra micro, hoặc ${typeNote}.</div>`;
      // Đọc to: bản chữ gần như không khớp đoạn văn và phần lớn chữ không có trong bài: máy không nghe ra hoặc tự bịa
      const kk = kind === 's_q12' && p.whisper === 'xong' ? C.readingUnheard(item.text, p.whisperText) : null;
      if (kk && kk.unheard) return `<div class="wsp-line bad" data-wst="${i}">${I('circle-alert')}Bản chữ của ${ten} gần như không khớp đoạn văn (khớp ${kk.pct}%, phần lớn chữ không có trong bài)${luiVe}: nhiều khả năng máy không nghe ra bản ghi (micro kém, tiếng nhỏ hoặc bị nghẹt) chứ không phải bạn đọc sai cả bài. Nghe lại bản ghi; nếu tiếng không rõ thì bấm "Làm lại đề này" và kiểm tra micro.</div>`;
      if (p.whisper === 'xong' && p.speech && (p.speech.boSot || []).length) {
        const viec = kind === 's_q12'
          ? 'Nghe lại bản ghi xem chỗ đó bạn đọc có rõ không; AI chấm sẽ không coi đoạn này là bỏ đọc hay ngừng đọc.'
          : 'Nghe lại bản ghi: nếu chỗ đó bạn nói rõ thì gõ bổ sung vào bản chữ (đừng thêm ý mới).';
        return `<div class="wsp-line bad" data-wst="${i}">${I('circle-alert')}${ten} không nghe ra đoạn ${esc(boSotText(p.speech))} dù bản ghi có tiếng nói${luiVe}. ${viec}</div>`;
      }
      if (p.whisper === 'xong') return `<div class="wsp-line ${luiVe ? 'bad' : 'ok'}" data-wst="${i}">${I(luiVe ? 'circle-alert' : 'circle-check-big')}Bản chữ do ${ten} nghe lại từ bản ghi${luiVe}${p.speech ? ' · ' + esc(speechSummary(p.speech)) : ''}</div>`;
      if (p.whisper === 'loi') return `<div class="wsp-line bad" data-wst="${i}">${I('circle-alert')}Nghe lại bản ghi bị lỗi (${esc(p.whisperErr || '')}).<button class="btn sm ghost" data-act="wsp-retry" data-i="${i}">${I('rotate-ccw')}Thử lại</button> hoặc ${typeNote}.</div>`;
      if (!blobs[i]) return `<div class="wsp-line bad" data-wst="${i}">${I('circle-alert')}Không ghi được âm phần này, hãy ${typeNote}.</div>`;
      return `<div class="wsp-line bad" data-wst="${i}">${I('circle-alert')}Không có công cụ nghe bản ghi (agy hoặc Whisper ở E:\\Whisper) nên không tự ra chữ, hãy ${typeNote}.</div>`;
    };
    // Server đo thấy bản ghi mất hết âm cao (micro kiểu điện thoại, thường là tai nghe Bluetooth)
    // Gemini vẫn nghe tốt loại micro này (thử 29/11: khớp 99%) nên chỉ nhắc nhẹ; Whisper thì nghe rất kém nên cảnh báo mạnh.
    const hepLine = i => {
      const p = parts[i];
      if (!(p.whisper === 'xong' && p.speech && p.speech.bangHep)) return `<div data-wsh="${i}"></div>`;
      if (p.asr === 'gemini') return `<div class="wsp-line" data-wsh="${i}">${I('mic')}Micro đang thu kiểu cuộc gọi điện thoại (mất âm cao như s, sh, t, f). Gemini thường vẫn nghe đúng, nhưng đuôi -s, -ed có thể nghe nhầm. Nếu bản chữ sai nhiều so với lời bạn nói, thử micro laptop hoặc tai nghe có dây.</div>`;
      return `<div class="wsp-line bad" data-wsh="${i}">${I('mic')}Bản ghi chỉ có âm trầm như cuộc gọi điện thoại, mất hết âm cao (s, sh, t, f), thường do micro tai nghe Bluetooth. Whisper nghe loại này rất kém: đổi sang micro laptop hoặc tai nghe có dây rồi làm lại, hoặc chọn Gemini trong Cài đặt.</div>`;
    };
    function updateReviewPart(i) {
      const line = view.querySelector('[data-wst="' + i + '"]');
      if (line) line.outerHTML = whisperLine(i);
      const hep = view.querySelector('[data-wsh="' + i + '"]');
      if (hep) hep.outerHTML = hepLine(i);
      const ta = view.querySelector('[data-tr="' + i + '"]');
      if (ta) {
        ta.disabled = parts[i].whisper === 'cho';
        if (!parts[i].userEdited) ta.value = parts[i].transcript;
      }
    }
    onCleanup(() => { dead = true; stopMeter(); if (recorder) recorder.close(); });
    onContentUpdated((knd, oid, updated) => {
      if (knd !== 'image' || kind !== 's_q34' || !updated) return;
      ((item && item.images) || []).forEach(im => { if (im && im.id === oid) { im.desc_en = updated.desc_en; im.word_pairs = updated.word_pairs; } });
      steps.forEach((st, idx) => {
        if (st && st.image && st.image.id === oid) {
          st.image.desc_en = updated.desc_en;
          st.desc_en = updated.desc_en;
          if (parts[idx]) parts[idx].desc_en = updated.desc_en;
        }
      });
      return true;
    });
    const qLabel = i => (kind === 's_q34' || kind === 's_q57' || kind === 's_q810' ? `<b>${partLabel(kind, i)}.</b> ` : '');
    const hideQ = s => s.hidden && canSay; // không có giọng đọc thì đành hiện chữ
    const qText = i => (hideQ(steps[i])
      ? `<div class="prompt-text hidden-q">${qLabel(i)}<span class="muted">Câu hỏi chỉ được đọc, không hiện chữ (như thi thật).</span></div>`
      : `<div class="prompt-text">${qLabel(i)}${esc(steps[i].question)}</div>`);
    const picNow = () => (kind === 's_q34' && steps[stepI] && steps[stepI].image ? renderToeicImage(steps[stepI].image) : '');
    const below = () => (kind === 's_q810' ? infoHtml(item) : '');
    const timer = () => `<div class="bigtime" id="tm">${fmtTime(phaseEnd - Date.now())}</div>`;
    function render() {
      let body = '';
      if (phase === 'ready' || phase === 'starting') {
        const showTask = kind === 's_q11' || kind === 's_q57';
        const dropBtn = !info.local && phase === 'ready'
          ? `<button class="btn ghost" data-act="drop-item" title="Bỏ đề AI lỗi thời/chưa ổn này và lấy đề khác ngay">${I('trash-2')}Bỏ câu này</button>`
          : '';
        body = `<div class="card card-pad">${showTask ? taskHtml(kind, item) : ''}<p class="small muted">${READY_NOTE[kind]} Nói vào micro; nói xong, ${asrTen()} nghe lại bản ghi và chép thành chữ. Nhớ bấm Cho phép khi trình duyệt hỏi micro.</p><div class="row"><button class="btn primary" data-act="begin" ${phase === 'starting' ? 'disabled' : ''}>${I('play')}Bắt đầu</button>${dropBtn}<button class="btn ghost" data-act="other">${I('shuffle')}Đổi đề</button></div></div>`;
      } else if (phase === 'info') body = `<div class="card card-pad stage"><div class="stage-label">Đọc thông tin, câu hỏi bắt đầu sau</div>${timer()}${infoHtml(item)}</div>`;
      else if (phase === 'intro') body = `<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}${kind === 's_q810' ? 'Đang nghe người gọi…' : 'Đang đọc giới thiệu…'}</div>${kind === 's_q810' ? (canSay ? '' : `<div class="directions">${esc(item.caller)}</div>`) + infoHtml(item) : `<div class="directions">${esc(item.intro)}</div>`}</div>`;
      else if (phase === 'listen') body = `<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}${sayN > 1 ? 'Đọc lại câu hỏi lần 2…' : 'Đang đọc câu hỏi…'}</div>${qText(stepI)}${below()}</div>`;
      else if (phase === 'prep') body = `<div class="card card-pad stage"><div class="stage-label">${kind === 's_q12' ? 'Chuẩn bị: đọc thầm đoạn văn' : kind === 's_q34' ? 'Chuẩn bị mô tả tranh (' + partLabel(kind, stepI) + ')' : 'Chuẩn bị'}</div>${kind === 's_q12' ? `<div class="read-passage">${nl2br(item.text)}</div>` : qText(stepI)}${picNow()}${timer()}${below()}</div>`;
      else if (phase === 'speak') body = `<div class="card card-pad stage speaking"><div class="stage-label"><span class="recdot"></span>${kind === 's_q12' ? 'Đang ghi âm, đọc to đi!' : kind === 's_q34' ? 'Đang ghi âm, mô tả bức tranh này đi! (' + partLabel(kind, stepI) + ')' : 'Đang ghi âm, nói đi!'}</div>${kind === 's_q12' ? `<div class="read-passage">${nl2br(item.text)}</div>` : qText(stepI)}${picNow()}${timer()}${micMeterHtml(recorder)}<button class="btn sm ghost" data-act="done-now">Nói xong rồi</button>${below()}</div>`;
      else if (phase === 'review') {
        const note = kind === 's_q12'
          ? 'Đừng sửa bản chữ cho giống đoạn văn: chỗ máy nghe sai thường là chỗ bạn đọc chưa rõ, AI cần thấy đúng như vậy. Chỉ gõ khi máy không nhận được gì.'
          : 'Máy có thể nghe nhầm vài chữ. Sửa những chỗ máy nghe nhầm (đừng thêm ý mới), rồi bấm Chấm bài.';
        body = `<div class="card card-pad"><h3 style="margin-top:0">Xem lại trước khi chấm</h3><p class="small muted">${note}</p>${steps.map((st, i) => `<div class="review-part"><div class="small">${kind === 's_q12' ? '<b>Bản máy nghe được khi bạn đọc to</b>' : qLabel(i) + esc(st.question)}</div>${st.image ? renderToeicImage(st.image, { compact: true }) : ''}${audio[i] ? `<audio controls src="${audio[i]}"></audio>` : ''}${whisperLine(i)}${hepLine(i)}<textarea class="input" data-tr="${i}" rows="3" ${parts[i].whisper === 'cho' ? 'disabled' : ''} placeholder="(chưa có chữ, hãy ${typeNote})">${esc(parts[i].transcript)}</textarea></div>`).join('')}<div class="row"><button class="btn primary" data-act="grade">${I('sparkles')}Chấm bài</button><button class="btn ghost" data-act="redo">${I('rotate-ccw')}Làm lại đề này</button></div></div>`;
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
        if (item.caller) { phase = 'intro'; render(); await speak(item.caller, { role: 'caller' }); if (dead) return; }
      }
      runStep();
    }
    async function runStep() {
      const s = steps[stepI];
      for (sayN = 1; sayN <= s.say; sayN++) {
        phase = 'listen'; render();
        if (sayN > 1) { await pause(700); if (dead) return; }
        await speak(s.question, kind === 's_q810' ? { role: 'caller' } : undefined);
        if (dead) return;
      }
      phase = 'prep'; phaseEnd = Date.now() + s.prep * 1000; render(); beepShort();
      await waitUntil(phaseEnd);
      if (dead) return;
      phase = 'speak'; skipNow = false; phaseEnd = Date.now() + s.seconds * 1000; render(); beep();
      if (recorder) recorder.start();
      stopMeter = startMicMeter(recorder);
      await waitUntil(phaseEnd);
      stopMeter();
      skipNow = false;
      if (dead) return;
      parts[stepI].transcript = '';
      const r = recorder ? await recorder.stop() : null;
      audio[stepI] = r && r.url; blobs[stepI] = r && r.blob;
      if (r && r.blob) startWhisper(stepI, r.blob);
      if (dead) return;
      stepI++;
      if (stepI < steps.length) return runStep();
      if (recorder) { recorder.close(); recorder = null; }
      phase = 'review'; render();
    }
    async function grade() {
      // Còn phần Whisper chưa nghe xong: chờ tối đa 90 giây rồi mới chấm
      if (parts.some(p => p.whisper === 'cho')) {
        const btn = view.querySelector('[data-act="grade"]');
        if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner sm"></span>Đang chờ ' + asrTen() + ' nghe lại…'; }
        await Promise.race([Promise.all(whisperJobs.filter(Boolean)), new Promise(r => later(90000, r))]);
        if (dead) return;
      }
      $$('[data-tr]').forEach(t => { parts[Number(t.dataset.tr)].transcript = t.value.trim(); });
      if (!parts.some(p => p.transcript)) { render(); return toast('Chưa có câu trả lời nào để chấm', 'bad'); }
      // Đọc to mà bản chữ gần như không khớp đoạn văn (máy không nghe ra): hỏi lại trước khi chấm, bấm lần nữa mới chấm
      if (kind === 's_q12' && !daHoiKhongKhop && parts.some(p => C.readingUnheard(item.text, p.transcript).unheard)) {
        daHoiKhongKhop = true;
        const btn = view.querySelector('[data-act="grade"]');
        if (btn) { btn.disabled = false; btn.innerHTML = I('sparkles') + 'Vẫn chấm'; }
        return toast('Bản chữ gần như không khớp đoạn văn, có thể máy không nghe ra bản ghi. Nên bấm "Làm lại đề này"; muốn chấm vẫn bấm "Vẫn chấm".', 'bad');
      }
      const giu = p => {
        const out = { question: p.question, seconds: p.seconds, transcript: p.transcript };
        if (p.desc_en) out.desc_en = p.desc_en;
        if (C.daNgheLai(p)) {
          out.asr = p.asr;
          if (p.speech) out.speech = p.speech;
          // Từng từ (độ tin cậy) chỉ giữ khi bản chữ chưa bị sửa tay, để tô màu đối chiếu Q1–2 cho đúng
          if (p.words && p.transcript === p.whisperText) out.words = p.words;
        }
        return out;
      };
      const att = { id: uid(), t: Date.now(), kind, topic: item.topic, item, parts: parts.map(giu), seconds: steps.reduce((a, s) => a + s.seconds, 0), result: null, rec: [] };
      S.attempts.push(att);
      gain(C.XP.speaking, 'làm bài ' + info.short);
      progress('speaking', 1);
      toeicReviewProgress(att);
      // Lưu bản ghi lên máy trước (vài giây) để AI chấm nghe được giọng; lỗi lưu thì vẫn chấm theo chữ
      const nut = view.querySelector('[data-act="grade"]');
      if (nut) { nut.disabled = true; nut.innerHTML = '<span class="spinner sm"></span>Đang lưu bản ghi…'; }
      await uploadRecordings(att.id, blobs.slice());
      if (dead) return;
      gradeAttempt(att);
    }
    view.onclick = async e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'other') return route();
      if (act === 'drop-item') {
        if (phase !== 'ready' || info.local) return;
        b.disabled = true;
        await dropBufferItem(kind, item);
        toast('Đã bỏ đề này, đang lấy đề khác…');
        return route();
      }
      if (act === 'begin') return begin();
      if (act === 'done-now') { skipNow = true; return; }
      if (act === 'grade') return grade();
      if (act === 'wsp-retry') {
        const i = Number(b.dataset.i);
        if (parts[i] && blobs[i] && parts[i].whisper === 'loi') { startWhisper(i, blobs[i]); updateReviewPart(i); }
        return;
      }
      if (act === 'redo') { gen++; parts.forEach(p => { p.transcript = ''; delete p.whisper; delete p.whisperText; delete p.whisperErr; delete p.speech; delete p.words; delete p.asr; delete p.asrFallback; delete p.userEdited; }); daHoiKhongKhop = false; whisperJobs.length = 0; audio.length = 0; blobs.length = 0; phase = 'ready'; render(); }
    };
    // Sửa tay bản chữ: Whisper về sau (ví dụ bấm Thử lại) không ghi đè nữa
    view.oninput = e => {
      const ta = e.target.closest && e.target.closest('[data-tr]');
      if (ta && parts[Number(ta.dataset.tr)]) parts[Number(ta.dataset.tr)].userEdited = true;
    };
    render();
    // Biết sớm máy nghe nào đang dùng (Gemini/Whisper) để màn đầu ghi đúng tên
    if (whisperInfo === null) whisperOk().then(() => { if (!dead && phase === 'ready') render(); });
  }

  function renderAttemptGradingScreen(att, job) {
    const info = TASK_INFO[att.kind] || { title: att.kind, short: att.kind };
    const ngheGiong = Boolean(job && job.ngheGiong);
    const t0 = (job && job.startedAt) || Date.now();
    view.innerHTML = page(taskHead(info, att.item) + `<div class="card card-pad center-col"><div class="spinner"></div><p>${ngheGiong ? 'AI đang nghe giọng và chấm bài' : 'AI đang chấm bài'}… <span id="el">${Math.max(0, Math.round((Date.now() - t0) / 1000))}</span> giây</p><p class="small muted">Model ${esc(SET.modelStrong)} thường mất ${ngheGiong ? '1–2 phút vì nghe lại cả bản ghi để chấm phát âm, ngữ điệu, trọng âm' : '20–60 giây'}. Bài đã được lưu; bạn cứ chuyển sang mục khác ngay trong tab này (không cần mở tab mới), chấm xong sẽ có thông báo và xem lại trong Lịch sử.</p></div>`);
    every(1000, () => {
      const el = $('#el');
      if (el) el.textContent = Math.max(0, Math.round((Date.now() - t0) / 1000));
    });
  }
  function isViewingAttempt(attemptId, myHash) {
    const cur = location.hash || '';
    if (myHash && cur === myHash) return true;
    const parts = cur.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    return parts[0] === 'lich-su' && parts[1] && decodeURIComponent(parts[1]) === attemptId;
  }
  async function gradeAttempt(att) {
    const info = TASK_INFO[att.kind];
    const myHash = location.hash;
    if (ATTEMPT_GRADES.has(att.id)) {
      renderAttemptGradingScreen(att, ATTEMPT_GRADES.get(att.id));
      return;
    }
    const ngheGiong = att.kind.startsWith('s_') && (att.rec || []).some(Boolean);
    const job = { attemptId: att.id, kind: att.kind, short: info.short, ngheGiong, startedAt: Date.now() };
    ATTEMPT_GRADES.set(att.id, job);
    notifyGradeUi();
    renderAttemptGradingScreen(att, job);
    try {
      await flushStateNow();
      const isW = att.kind.startsWith('w_');
      const curAtt = (S.attempts || []).find(x => x && x.id === att.id) || att;
      const input = buildGradeInput(curAtt);
      const r = await runAI(isW ? 'grade_writing' : 'grade_speaking', input);
      await saveStatePatch({
        kind: 'attempt_result',
        attemptId: att.id,
        result: r,
        mockId: curAtt.mockId || null,
      });
      ATTEMPT_GRADES.delete(att.id);
      notifyGradeUi();
      // Mục 8: gửi lỗi vừa chấm cho Neon điều chỉnh kế hoạch ôn (chạy nền, không chặn màn kết quả).
      triggerStudyPlanUpdate({
        source: info.short + (att.topic ? ' · ' + att.topic : ''),
        kind: att.kind,
        summary: r.summary_vi || '',
        mistakes: {
          issues: (r.issues || []).slice(0, 10),
          upgrades: (r.upgrades || []).slice(0, 5),
          recurring: (r.recurring || []).slice(0, 8),
          tips_vi: (r.tips_vi || []).slice(0, 4),
          task_unmet: (r.task_check || []).filter(t => !t.met).slice(0, 5),
          reading_check: (r.reading_check || []).slice(0, 8),
        },
        useGrammar: true,
        useCards: false,
      });
      const latest = (S.attempts || []).find(x => x && x.id === att.id) || att;
      if (isViewingAttempt(att.id, myHash)) showAttempt(latest);
      else toast('Đã chấm xong bài ' + info.short + '. Xem trong Lịch sử.', 'ok');
    } catch (e) {
      ATTEMPT_GRADES.delete(att.id);
      notifyGradeUi();
      const latest = (S.attempts || []).find(x => x && x.id === att.id) || att;
      if (isViewingAttempt(att.id, myHash)) showError(e, () => gradeAttempt(latest), 'Bài đã được lưu. Bạn có thể chấm lại sau trong Lịch sử.');
      else toast('Chấm bài lỗi: ' + e.message, 'bad');
    }
  }

  const section = (title, inner) => `<div class="card card-pad res-sec"><div class="res-title">${title}</div>${inner}</div>`;
  function renderResult(a) {
    const r = a.result;
    const sc = scoreOf(a);
    const pct = Math.round((100 * sc.score) / (sc.max || 1));
    // Speaking: ghi rõ AI có nghe giọng khi chấm không (bài cũ hoặc thiếu bản ghi thì chỉ chấm theo bản chữ)
    const cachCham = !a.kind.startsWith('s_') ? ''
      : r.ngheGiong ? `<span class="badge ok">${I('volume-2')}AI đã nghe giọng của bạn</span>`
        : `<span class="badge warn" title="Phát âm, ngữ điệu, trọng âm chỉ được đoán từ chữ">Chấm theo bản chữ, chưa nghe giọng</span>${(a.rec || []).some(Boolean) ? ' <button class="btn ghost sm" data-act="regrade">' + I('sparkles') + 'Chấm lại có nghe giọng</button>' : ''}`;
    let html = `<div class="card score-hero"><div class="ring" style="--p:${pct}"><div><b>${fmtScore(sc.score)}</b><small>/ ${sc.max}</small></div></div><div style="flex:1;min-width:240px"><div class="eyebrow">Điểm ước lượng của AI (thang ETS)</div>${cachCham ? `<div class="row" style="gap:6px;margin:4px 0">${cachCham}</div>` : ''}<p>${esc(r.summary_vi)}</p><button class="btn ghost sm" data-act="report">${I('flag')}Báo sai</button></div></div>`;
    if (a.kind === 'w_q15') {
      const qs = (a.item && a.item.questions) || [];
      const ans = Array.isArray(a.answer) ? a.answer : [];
      html += section('Kết quả từng câu (Q1–5)', (r.parts || []).map((p, i) => {
        const q = qs[i] || {};
        const userSent = String(ans[i] || '').trim();
        return `<div class="part-res wq15-res-part">
          <div class="row" style="margin-bottom:8px">
            <b>Q${i + 1}</b>
            ${(q.words || []).map(w => `<span class="badge soft">${esc(w)}</span>`).join('')}
            <span class="spacer"></span>
            <span class="score-chip">${p.score}<small>/${p.score_max || 3}</small></span>
          </div>
          <div class="wq15-res-body">
            ${q.file ? `<div class="wq15-res-img">${renderToeicImage(q, { compact: true })}</div>` : ''}
            <div class="wq15-res-main">
              <div class="row" style="gap:6px;margin-bottom:8px">
                <span class="badge ${p.used_both_words ? 'ok' : 'bad'}">${p.used_both_words ? 'Đủ 2 từ' : 'Thiếu từ bắt buộc'}</span>
                <span class="badge ${p.matches_picture ? 'ok' : 'warn'}">${p.matches_picture ? 'Khớp tranh' : 'Chưa khớp tranh'}</span>
                <span class="badge ${p.grammar_ok ? 'ok' : 'warn'}">${p.grammar_ok ? 'Ngữ pháp ổn' : 'Có lỗi ngữ pháp'}</span>
              </div>
              <div class="small muted">Câu của bạn:</div>
              <div class="answer-box" style="margin:4px 0 8px">${userSent ? esc(userSent) : '<i class="muted">(bỏ trống)</i>'}</div>
              ${p.comment_vi ? `<p style="margin:0 0 8px">${esc(p.comment_vi)}</p>` : ''}
              ${p.issues && p.issues.length ? p.issues.map(x => `<div class="issue"><div><s>${esc(x.quote)}</s> → <b>${esc(x.fix)}</b>${x.type ? ` <span class="badge soft">${esc(x.type)}</span>` : ''}</div><span>${esc(x.why_vi)}</span></div>`).join('') : ''}
              ${p.fixed ? `<div class="wq15-line"><b>Câu đã sửa:</b> ${esc(p.fixed)}</div>` : ''}
              ${p.sample ? `<div class="wq15-line row" style="gap:8px"><span><b>Câu mẫu:</b> ${esc(p.sample)}</span><button class="btn sm ghost" data-say="${esc(p.sample)}">${I('volume-2')}Nghe</button></div>` : ''}
            </div>
          </div>
        </div>`;
      }).join(''));
    } else if (a.kind.startsWith('w_')) {
      if (r.task_check && r.task_check.length) html += section('Yêu cầu của đề', r.task_check.map(t => `<div class="check-row ${t.met ? 'ok' : 'bad'}">${I(t.met ? 'circle-check-big' : 'circle-x')}<div><b>${esc(t.requirement)}</b><span>${esc(t.note_vi)}</span></div></div>`).join(''));
    } else {
      const isRead = a.kind === 's_q12';
      const isPic = a.kind === 's_q34';
      html += section(isRead ? 'Nhận xét' : 'Từng câu', (r.parts || []).map((p, i) => {
        const pic = isPic && a.item && a.item.images && a.item.images[i] ? renderToeicImage(a.item.images[i], { compact: true }) : '';
        // Q1–2 chấm có nghe giọng: hai điểm riêng như ETS (phát âm; ngữ điệu và trọng âm), điểm câu là trung bình
        const haiDiem = isRead && typeof p.pronunciation === 'number' && typeof p.intonation_stress === 'number'
          ? `<span class="badge soft">Phát âm ${fmtScore(p.pronunciation)}/3</span><span class="badge soft">Ngữ điệu & trọng âm ${fmtScore(p.intonation_stress)}/3</span>` : '';
        return `<div class="part-res"><div class="row"><b>${partLabel(a.kind, i)}</b>${haiDiem}<span class="score-chip">${fmtScore(p.score)}<small>/${p.score_max || PART_MAX[a.kind] || 3}</small></span></div>${pic}<p>${esc(p.comment_vi)}</p>${p.better_answer ? `<details><summary>${isRead ? 'Đoạn văn có đánh dấu chỗ ngắt hơi ( / )' : isPic ? 'Bài mẫu 30 giây' : 'Câu trả lời mẫu'}</summary><div class="model">${nl2br(p.better_answer)}</div><button class="btn sm ghost" data-say="${esc(String(p.better_answer).replace(/\s*\/\s*/g, ' '))}">${I('volume-2')}Nghe mẫu</button></details>` : ''}</div>`;
      }).join(''));
      // Dẫn chứng phát âm / ngữ điệu / trọng âm / trôi chảy AI nghe được, kèm mốc giây bấm để nghe lại đúng chỗ
      const coDanChung = (r.parts || []).some(p => p && Array.isArray(p.delivery) && p.delivery.length);
      if (coDanChung) {
        const loai = { pronunciation: 'Phát âm', intonation: 'Ngữ điệu', stress: 'Trọng âm', fluency: 'Trôi chảy' };
        const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
        html += section('Phát âm, ngữ điệu, trọng âm (AI nghe giọng của bạn)', (r.parts || []).map((p, i) => {
          const ds = (p && Array.isArray(p.delivery)) ? p.delivery : [];
          if (!ds.length) return '';
          const coBanGhi = a.rec && a.rec[i];
          return `<div class="deliv-part">${(r.parts || []).length > 1 ? `<b>${esc(partLabel(a.kind, i))}</b>` : ''}${coBanGhi ? `<audio controls preload="none" data-audio-part="${i}" src="/api/recording?attemptId=${encodeURIComponent(a.id)}&i=${i}"></audio>` : ''}` +
            ds.map(x => `<div class="deliv-row">${typeof x.t === 'number' && coBanGhi ? `<button class="ts" data-seek="${i}:${x.t}" title="Nghe lại đoạn này">${I('play')}${mmss(x.t)}</button>` : typeof x.t === 'number' ? `<span class="ts">${mmss(x.t)}</span>` : ''}<span class="badge soft">${esc(loai[x.type] || 'Phát âm')}</span><span>${esc(x.note_vi)}</span></div>`).join('') + '</div>';
        }).join('') + '<p class="small muted">Bấm mốc giây để nghe lại đúng đoạn đó trong bản ghi của bạn.</p>');
      }
      if (isRead && a.parts[0]) {
        const p0 = a.parts[0];
        const d = C.readingDiff(a.item.text, p0.transcript, { heardWords: C.daNgheLai(p0) && Array.isArray(p0.words) ? p0.words : null });
        const tuHtml = w => w.state === 'miss' ? `<mark class="miss">${esc(w.w)}</mark>`
          : w.state === 'near' ? `<mark class="near" title="Máy nghe thành: ${esc(w.heard)}">${esc(w.w)}</mark>`
            : w.unclear ? `<span class="unclear" title="Máy nghe chưa chắc chỗ này">${esc(w.w)}</span>` : esc(w.w);
        const nguon = p0.asr === 'gemini' ? 'Gemini (nghe lại bản ghi)' : p0.asr === 'whisper' ? 'Whisper (nghe lại bản ghi)' : 'trình duyệt hoặc gõ tay';
        const kk = C.readingUnheard(a.item.text, p0.transcript);
        const canhBaoKk = kk.unheard ? `<div class="banner warn">${I('circle-alert')}<span>Bản chữ gần như không khớp đoạn văn (${kk.pct}%) và phần lớn chữ không có trong bài: nhiều khả năng máy không nghe ra bản ghi (micro kém, tiếng nhỏ hoặc nghẹt), không phải bạn đọc sai cả bài. Điểm phần này không phản ánh cách bạn đọc; nên làm lại đề sau khi kiểm tra micro.</span></div>` : '';
        html += section('Đối chiếu với đoạn văn', canhBaoKk + `<p class="small muted">Bản chữ của ${nguon} khớp <b>${d.matched}/${d.total}</b> từ${d.near ? ', gần đúng ' + d.near + ' từ' : ''} (${d.pct}%). <mark class="miss">Đỏ</mark>: không nghe ra (đọc sai, bỏ sót, hoặc máy nghe nhầm). <mark class="near">Vàng</mark>: gần đúng, thường do thiếu hoặc thừa đuôi -s, -ed. ${C.daNgheLai(p0) ? '<span class="unclear">Gạch chấm</span>: máy nghe chưa chắc, có thể phát âm chưa rõ. ' : ''}Số, giờ, phần trăm, viết tắt đã được quy về cách đọc nên không bị báo oan.</p><div class="read-passage diff">${d.words.map(tuHtml).join(' ')}</div>` +
          (r.reading_check && r.reading_check.length ? `<div class="res-title" style="margin-top:14px">Từ cần luyện đọc</div>` + r.reading_check.map(x => `<div class="issue"><div><button class="icon-btn" data-say="${esc(x.word)}">${I('volume-2')}</button><b>${esc(x.word)}</b>${x.heard ? ` → máy nghe thành <s>${esc(x.heard)}</s>` : ' <span class="badge soft">bỏ sót</span>'}</div><span>${esc(x.note_vi || '')}</span></div>`).join('') : ''));
        if (r.intonation_vi && r.intonation_vi.length) html += section('Ngữ điệu và chỗ ngắt hơi', '<ul>' + r.intonation_vi.map(t => `<li>${esc(t)}</li>`).join('') + `</ul><p class="small muted">${r.ngheGiong ? 'Góp ý dựa trên giọng đọc của bạn trong bản ghi.' : 'Bài này được chấm theo bản chữ nên đây là góp ý chung cho đoạn văn, không phải nhận xét giọng của bạn.'}</p>`);
      }
      // Số liệu nói do Whisper đo từ bản ghi + nhận xét của AI dựa trên số liệu đó
      const coSoLieu = (a.parts || []).some(p => p && p.speech);
      if (coSoLieu || (r.fluency_vi && r.fluency_vi.length)) {
        html += section('Tốc độ và độ trôi chảy', (a.parts || []).map((p, i) => p && p.speech ? `<div class="issue"><div><b>${a.parts.length > 1 ? esc(partLabel(a.kind, i)) : 'Bài nói'}</b>: ${esc(speechSummary(p.speech))}</div>${(p.speech.tuChuaRo || []).length ? `<span>Máy nghe chưa chắc: ${esc(p.speech.tuChuaRo.map(x => x.w).join(', '))}</span>` : ''}</div>` : '').join('') +
          (r.fluency_vi && r.fluency_vi.length ? '<ul>' + r.fluency_vi.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>' : '') +
          '<p class="small muted">Câu trả lời TOEIC tự nhiên thường khoảng 110–150 từ/phút. Số liệu do máy đo từ bản ghi của bạn.</p>');
      }
    }
    if (a.kind !== 'w_q15' && r.issues && r.issues.length) html += section('Lỗi cần sửa', r.issues.map(x => `<div class="issue"><div><s>${esc(x.quote)}</s> → <b>${esc(x.fix)}</b>${x.type ? ` <span class="badge soft">${esc(x.type)}</span>` : ''}</div><span>${esc(x.why_vi)}</span></div>`).join(''));
    if (r.upgrades && r.upgrades.length) html += section('Nâng cấp cách diễn đạt', r.upgrades.map(u => `<div class="issue"><div>${esc(u.from)} → <b>${esc(u.to)}</b></div></div>`).join(''));
    if (r.pronunciation_hints_vi && r.pronunciation_hints_vi.length) html += section('Có thể phát âm chưa rõ', '<ul>' + r.pronunciation_hints_vi.map(t => `<li>${esc(t)}</li>`).join('') + '</ul><p class="small muted">Chỉ là phỏng đoán dựa trên những chữ máy nghe nhầm.</p>');
    if (r.improved) html += `<details class="card card-pad res-sec"><summary><b>Bài đã sửa và nâng cấp</b></summary><div class="model">${nl2br(r.improved)}</div></details>`;
    if (r.tips_vi && r.tips_vi.length) html += section('Lần sau nhớ', '<ul>' + r.tips_vi.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>');
    return html;
  }
  function showAttempt(a) {
    const info = TASK_INFO[a.kind] || { title: a.kind, short: a.kind };
    let answerHtml = '';
    if (a.kind === 'w_q15') {
      const qs = (a.item && a.item.questions) || [];
      const ans = Array.isArray(a.answer) ? a.answer : [];
      const totalWords = ans.reduce((acc, s) => acc + C.countWords(s), 0);
      answerHtml = qs.map((q, i) => {
        const txt = String(ans[i] || '').trim();
        const chk = C.checkWordPair(txt, q.words);
        return `<div class="review-part"><div class="row" style="margin-bottom:4px"><b>Q${i + 1}</b>${(q.words || []).map(w => `<span class="badge soft">${esc(w)}</span>`).join('')}${txt ? `<span class="badge ${chk.ok ? 'ok' : 'warn'}">${chk.ok ? 'Đủ 2 từ' : 'Thiếu: ' + esc(chk.missing.join(', '))}</span>` : ''}</div><div class="answer-box">${txt ? esc(txt) : '<i class="muted">(bỏ trống)</i>'}</div></div>`;
      }).join('') + `<div class="small muted">${totalWords} từ · ${Math.max(1, Math.round((a.seconds || 0) / 60))} phút</div>`;
    } else if (a.kind.startsWith('w_')) {
      answerHtml = `<div class="answer-box">${nl2br(a.answer)}</div><div class="small muted">${C.countWords(a.answer)} từ · ${Math.max(1, Math.round(a.seconds / 60))} phút</div>`;
    } else {
      answerHtml = (a.parts || []).map((p, i) => {
        const pic = a.kind === 's_q34' && a.item && a.item.images && a.item.images[i] ? renderToeicImage(a.item.images[i], { compact: true }) : '';
        return `<div class="review-part"><div class="small">${a.kind === 's_q12' ? '<b>Bản máy nghe được khi bạn đọc to</b>' : (a.kind === 's_q34' || a.kind === 's_q57' || a.kind === 's_q810' ? `<b>${partLabel(a.kind, i)}.</b> ` : '') + esc(p.question)}${p.asr === 'whisper' ? ' <span class="badge soft">Whisper</span>' : ''}</div>${pic}${a.rec && a.rec[i] ? `<audio controls preload="none" src="/api/recording?attemptId=${encodeURIComponent(a.id)}&i=${i}"></audio>` : ''}<div class="answer-box">${p.transcript ? esc(p.transcript) : '<i class="muted">(không có câu trả lời)</i>'}</div></div>`;
      }).join('');
    }
    view.innerHTML = page(`${taskHead(info, a.item)}
      ${a.mockId ? `<div class="row" style="margin-bottom:12px"><a class="btn sm" href="#/thi-thu/${encodeURIComponent(a.mockId)}">${I('chevron-left')}Về kết quả bài thi thử</a></div>` : ''}
      <details class="card card-pad res-sec" ${a.result ? '' : 'open'}><summary><b>Đề bài và bài làm của bạn</b> <span class="small muted">· ${fmtDate(a.t)}</span></summary>${taskHtml(a.kind, a.item)}<div class="res-title" style="margin-top:14px">Bài làm</div>${answerHtml}</details>
      ${a.result ? renderResult(a) : `<div class="card card-pad center-col"><p>Bài này chưa được chấm.</p><button class="btn primary" data-act="regrade">${I('sparkles')}Chấm ngay</button></div>`}
      <div class="row" style="margin-top:16px">${a.item ? `<a class="btn" href="#/toeic/${encodeURIComponent(a.kind)}?lam-lai=${encodeURIComponent(a.id)}">${I('rotate-ccw')}Làm lại đúng đề này</a>` : ''}<button class="btn primary" data-act="another">${I('shuffle')}Làm đề ${esc(info.short)} khác</button><a class="btn" href="${a.kind.startsWith('s_') ? '#/speaking' : '#/writing'}">Về ${a.kind.startsWith('s_') ? 'Speaking' : 'Writing'}</a></div>`);
    if (a.kind === 's_q34' || a.kind === 'w_q15') {
      onContentUpdated((knd, oid, updated) => {
        if (knd !== 'image' || !updated) return;
        let touched = false;
        if (a.kind === 's_q34' && a.item && Array.isArray(a.item.images)) {
          a.item.images.forEach((im, idx) => {
            if (im && im.id === oid) {
              im.desc_en = updated.desc_en;
              if (a.parts && a.parts[idx]) a.parts[idx].desc_en = updated.desc_en;
              touched = true;
            }
          });
        }
        if (a.kind === 'w_q15' && a.item && Array.isArray(a.item.questions)) {
          a.item.questions.forEach(q => {
            if (q && q.id === oid) { q.desc_en = updated.desc_en; touched = true; }
          });
        }
        if (touched) save();
        return true;
      });
    }
    // Nghe lại bản ghi từ một mốc giây. Bản ghi webm của MediaRecorder không có độ dài/chỉ mục nên khó tua khi phát qua mạng:
    // tải cả file về bộ nhớ, ép trình duyệt tính độ dài, rồi nhảy tới trước mốc 1 giây.
    async function ngheTuMoc(i, t) {
      const el = view.querySelector('audio[data-audio-part="' + i + '"]');
      if (!el) return;
      if (!el.dataset.taiXong) {
        try {
          const res = await fetch('/api/recording?attemptId=' + encodeURIComponent(a.id) + '&i=' + i);
          if (!res.ok) throw new Error('Lỗi ' + res.status);
          el.src = URL.createObjectURL(await res.blob());
          el.dataset.taiXong = '1';
          await new Promise(r => { el.onloadedmetadata = r; later(3000, r); });
          if (!isFinite(el.duration)) {
            el.currentTime = 1e101;
            await new Promise(r => { el.ondurationchange = r; later(2000, r); });
          }
        } catch (err) { return toast('Không mở được bản ghi: ' + err.message, 'bad'); }
      }
      el.currentTime = Math.max(0, t - 1);
      el.play().catch(() => {});
    }
    view.onclick = e => {
      const s = e.target.closest('[data-say]');
      if (s) return speak(s.dataset.say);
      const sk = e.target.closest('[data-seek]');
      if (sk) { const [i, t] = sk.dataset.seek.split(':').map(Number); return ngheTuMoc(i, t); }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'regrade') {
        const mj = a.mockId && MOCK_GRADES.get(a.mockId);
        if (mj && mj.running && mj.curAttemptId === a.id) return toast('Phần này đang được chấm nền rồi.', 'ok');
        return gradeAttempt(a);
      }
      if (act === 'another') { if (location.hash === '#/toeic/' + a.kind) route(); else location.hash = '#/toeic/' + a.kind; }
      if (act === 'report') report({ kind: a.kind, item: a.item, result: a.result });
    };
  }
  function viewAttempt(id) {
    const a = S.attempts.find(x => x.id === id);
    if (!a) return viewHistory();
    if (!a.result) {
      const activeJob = ATTEMPT_GRADES.get(a.id);
      if (activeJob) { renderAttemptGradingScreen(a, activeJob); return; }
      const mockJob = a.mockId && MOCK_GRADES.get(a.mockId);
      if (mockJob && mockJob.running && mockJob.curAttemptId === a.id) {
        const ngheGiong = a.kind.startsWith('s_') && (a.rec || []).some(Boolean);
        renderAttemptGradingScreen(a, { ngheGiong, startedAt: mockJob.stepStartedAt });
        return;
      }
    }
    showAttempt(a);
  }

  // ================= THI THỬ TOEIC ĐẦY ĐỦ (#/thi-thu) =================
  const MOCK_MODE_LABEL = { both: 'Cả bài (Speaking + Writing)', speaking: 'Chỉ Speaking', writing: 'Chỉ Writing' };
  function mockRowHtml(m) {
    const byId = new Map((S.attempts || []).map(a => [a.id, a]));
    const sum = C.summarizeMockResult(m.sections, byId, SET.toeicTarget);
    const chips = [];
    if (sum.speaking) {
      chips.push(sum.speaking.estimated !== null
        ? `<span class="score-chip">Sp ${sum.speaking.estimated}<small>/200</small></span>`
        : `<span class="badge soft">Sp ${sum.speaking.graded}/${sum.speaking.total}</span>`);
    }
    if (sum.writing) {
      chips.push(sum.writing.estimated !== null
        ? `<span class="score-chip">Wr ${sum.writing.estimated}<small>/200</small></span>`
        : `<span class="badge soft">Wr ${sum.writing.graded}/${sum.writing.total}</span>`);
    }
    if (!sum.allGraded) chips.push(`<span class="badge warn">chưa chấm xong (${sum.gradedCount}/${sum.totalCount})</span>`);
    return `<a class="list-row" href="#/thi-thu/${encodeURIComponent(m.id)}"><div class="title"><b>Thi thử · ${esc(MOCK_MODE_LABEL[m.mode] || m.mode)}</b><span>${fmtDate(m.finishedAt || m.startedAt)}</span></div><div class="row" style="gap:6px">${chips.join('')}</div><span class="chev">${I('chevron-right')}</span></a>`;
  }

  function viewMockExam() {
    const act = C.mockNormalizeActive(S.mockActive);
    S.mockActive = act;
    if (act && routeQuery().get('run') === '1') return runMockExam();

    const mocks = (S.mocks || []).slice().reverse();
    let resumeHtml = '';
    if (act) {
      const prog = C.mockProgress(act);
      const curW = prog.curSection && prog.curSection.skill === 'writing' ? prog.curSection : null;
      const wst = curW ? C.mockWritingSectionStatus(curW, Date.now()) : null;
      const wTimeMeta = curW && wst && wst.started
        ? `<span>Đồng hồ ${esc(curW.qRange)}: ${wst.paused ? '<b>đang tạm dừng · còn ' + fmtTime(wst.leftMs) + '</b>' : (wst.expired ? '<b style="color:var(--bad)">đã hết giờ</b>' : '<b>còn ' + fmtTime(wst.leftMs) + '</b>')}</span>`
        : '';
      resumeHtml = `<div class="card card-pad iv-resume-card">
        <div class="row" style="margin-bottom:8px">
          <b>${I('gauge')}Bài thi thử đang làm dở</b>
          <span class="badge warn">${prog.doneSections}/${prog.totalSections} phần</span>
          <span class="spacer"></span>
          <span class="small muted">Bắt đầu ${fmtDate(act.startedAt)}</span>
        </div>
        <div class="iv-resume-meta" style="margin-bottom:10px">
          <span>Chế độ: <b>${esc(MOCK_MODE_LABEL[act.mode] || act.mode)}</b></span>
          <span>${prog.curSection ? 'Đang tới: <b>' + esc(prog.curSection.label) + '</b>' : '<b>Đã xong tất cả phần, chờ nộp chấm</b>'}</span>
          ${wTimeMeta}
        </div>
        <p class="small muted" style="margin:0 0 12px">Tiến độ đã lưu sau từng câu; phần Writing tạm dừng sẽ đứng đồng hồ. Nếu đang ghi âm dở câu Speaking trước đó thì sẽ làm lại đúng câu đó.</p>
        <div class="row">
          <button class="btn primary" data-act="mock-resume">${I('play')}${prog.allDone ? 'Nộp bài & chấm ngay' : 'Tiếp tục làm bài'}</button>
          ${curW && wst && wst.started ? `<button class="btn" data-act="mock-reset-sec">${I('rotate-ccw')}Làm lại từ đầu ${esc(curW.qRange)} (đủ ${curW.minutes} phút)</button>` : ''}
          ${prog.doneSections > 0 && !prog.allDone ? `<button class="btn" data-act="mock-submit-partial">${I('send')}Nộp các phần đã làm để chấm</button>` : ''}
          <button class="btn ghost" data-act="mock-discard">${I('trash-2')}Hủy bài thi dở</button>
        </div>
      </div>`;
    }

    view.innerHTML = page(`${head('Thi thử TOEIC S&W đầy đủ', 'Đúng thứ tự câu và đồng hồ như thi thật. Không chấm giữa chừng, lưu tiến độ sau mỗi câu, nộp xong AI chấm lần lượt từng phần và quy đổi điểm ước lượng 0–200.', 'TOEIC S&W')}
      ${resumeHtml}
      ${!window.MediaRecorder ? `<div class="banner warn">${I('circle-alert')}<span>Trình duyệt này không ghi âm được nên máy không có bản ghi để nghe lại. Nên mở bằng Chrome hoặc Edge khi thi phần Speaking (nếu không bạn sẽ cần gõ lại câu vừa nói sau mỗi câu).</span></div>` : ''}
      <div class="card card-pad" style="margin-bottom:14px">
        <div class="row" style="margin-bottom:6px">
          <b>Mục tiêu hiện tại</b>
          <span class="spacer"></span>
          <a class="btn sm ghost" href="#/cai-dat">${I('settings-2')}Đổi mục tiêu</a>
        </div>
        ${renderToeicTargetLine('all')}
      </div>
      <div class="section-title">${I('target')}Chọn hình thức thi thử</div>
      <div class="grid cols-3 mock-mode-grid">
        <div class="card card-pad mock-mode-card">
          <div class="row" style="margin-bottom:6px"><span class="badge">~80 phút</span><span class="badge soft">19 câu</span></div>
          <h3>Cả bài (Speaking + Writing)</h3>
          <p class="small muted">Đầy đủ 11 câu Speaking (~20 phút) rồi chuyển sang 8 câu Writing (~60 phút). Đề được chuẩn bị trước toàn bộ để không phải chờ AI giữa chừng.</p>
          <button class="btn primary" data-start-mock="both">${I('play')}Bắt đầu cả bài</button>
        </div>
        <div class="card card-pad mock-mode-card">
          <div class="row" style="margin-bottom:6px"><span class="badge">~20 phút</span><span class="badge soft">11 câu</span></div>
          <h3>Chỉ Speaking</h3>
          <p class="small muted">Q1, Q2 (đọc to 45s/45s) → Q3–4 (mô tả 2 tranh 45s/30s) → Q5–7 (3 câu hỏi) → Q8–10 (bảng thông tin) → Q11 (nêu ý kiến 45s/60s).</p>
          <button class="btn primary" data-start-mock="speaking">${I('mic')}Thi Speaking</button>
        </div>
        <div class="card card-pad mock-mode-card">
          <div class="row" style="margin-bottom:6px"><span class="badge">~60 phút</span><span class="badge soft">8 câu</span></div>
          <h3>Chỉ Writing</h3>
          <p class="small muted">Q1–5 (5 ảnh, 8 phút) → Q6 (email 1, 10 phút) → Q7 (email 2, 10 phút) → Q8 (bài luận, 30 phút). Hết giờ tự chuyển phần tiếp.</p>
          <button class="btn primary" data-start-mock="writing">${I('pen-line')}Thi Writing</button>
        </div>
      </div>
      <div class="section-title">${I('history')}Lịch sử thi thử (${mocks.length})</div>
      <div class="card">${mocks.length ? mocks.map(mockRowHtml).join('') : '<div class="empty">Chưa có bài thi thử nào. Chọn một hình thức ở trên để bắt đầu!</div>'}</div>`);

    view.onclick = e => {
      const stBtn = e.target.closest('[data-start-mock]');
      if (stBtn) {
        const mode = stBtn.dataset.startMock;
        if (act && !confirm('Bạn đang có một bài thi thử làm dở. Bắt đầu bài mới sẽ xóa bài đang dở?')) return;
        if (act) { S.mockActive = null; save(true); renderSidebar(); }
        return prepareMockExam(mode);
      }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'mock-resume') return runMockExam();
      if (a === 'mock-reset-sec') {
        const curAct = C.mockNormalizeActive(S.mockActive);
        if (!curAct) return route();
        const prog = C.mockProgress(curAct);
        const sec = prog.curSection;
        if (!sec || sec.skill !== 'writing') return runMockExam();
        const hasAns = sec.kind === 'w_q15'
          ? (Array.isArray(sec.answer) && sec.answer.some(x => String(x || '').trim().length > 0))
          : String(sec.answer || '').trim().length > 0;
        if (hasAns && !confirm('Đặt lại đồng hồ về đủ ' + sec.minutes + ' phút và xóa nháp đang viết ở ' + sec.qRange + '? Các phần trước đã xong vẫn giữ nguyên.')) return;
        S.mockActive = C.mockResetWritingSection(curAct, prog.sectionIdx, { clearAnswer: hasAns, now: Date.now() });
        save(true);
        return runMockExam();
      }
      if (a === 'mock-submit-partial') {
        if (!confirm('Nộp các phần đã hoàn thành để chấm điểm ngay?')) return;
        return finalizeMockExamSauWhisper({ onlyDone: true });
      }
      if (a === 'mock-discard') {
        if (!confirm('Hủy bài thi thử đang làm dở? Tiến độ bài này sẽ bị xóa.')) return;
        S.mockActive = null;
        save(true);
        renderSidebar();
        route();
      }
    };
  }

  async function prepareMockExam(mode) {
    const specs = C.mockPlanSpecs(mode);
    const statuses = specs.map(() => 'pending'); // 'pending' | 'loading' | 'ready' | 'error'
    const prepared = new Array(specs.length).fill(null);
    let dead = false, t0 = Date.now();
    onCleanup(() => { dead = true; });

    function renderPrep(errMsg) {
      const readyN = statuses.filter(s => s === 'ready').length;
      view.innerHTML = page(`
        <div class="game-head"><a class="btn ghost sm" href="#/thi-thu">${I('chevron-left')}Thi thử</a><b>Chuẩn bị đề · ${esc(MOCK_MODE_LABEL[mode] || mode)}</b></div>
        <div class="card card-pad">
          <div class="row" style="margin-bottom:10px">
            ${errMsg ? I('circle-alert') : '<div class="spinner"></div>'}
            <div>
              <b>${errMsg ? 'Chưa chuẩn bị đủ đề' : `Đang chuẩn bị đề (${readyN}/${specs.length} phần)…`}</b>
              <div class="small muted">${errMsg ? esc(errMsg) : `Đã chờ <span id="mpEl">${Math.round((Date.now() - t0) / 1000)}</span> giây · lấy từ kho soạn sẵn và soạn bù phần thiếu để lúc thi không bị gián đoạn.`}</div>
            </div>
          </div>
          <div class="mock-prep-list">
            ${specs.map((sp, i) => {
              const st = statuses[i];
              const badgeCls = st === 'ready' ? 'ok' : st === 'loading' ? 'warn' : st === 'error' ? 'bad' : 'soft';
              const badgeTxt = st === 'ready' ? 'Sẵn sàng' : st === 'loading' ? 'Đang soạn…' : st === 'error' ? 'Lỗi' : 'Chờ';
              return `<div class="mock-prep-row"><span><b>${esc(sp.qRange)}</b> · ${esc(sp.label)}</span><span class="badge ${badgeCls}">${badgeTxt}</span></div>`;
            }).join('')}
          </div>
          <div class="row" style="margin-top:14px">
            ${errMsg ? `<button class="btn primary" data-act="prep-retry">${I('rotate-ccw')}Thử lại</button>` : ''}
            <a class="btn ghost" href="#/thi-thu">Hủy</a>
          </div>
        </div>`, 'narrow');
    }

    renderPrep('');
    const tk = every(1000, () => { const el = $('#mpEl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); });

    const usedImgIds = [];
    // 1) Chuẩn bị các phần dùng ảnh trên máy trước (không trùng ảnh giữa Q3–4 và Q1–5).
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      if (sp.source !== 'local') continue;
      statuses[i] = 'loading';
      renderPrep('');
      const built = sp.kind === 's_q34'
        ? C.buildSpeakingQ34Item(IMAGES.images, S.imgRecent, { excludeIds: usedImgIds })
        : C.buildWritingQ15Item(IMAGES.images, S.imgRecent, { excludeIds: usedImgIds });
      if (!built) {
        clearInterval(tk);
        statuses[i] = 'error';
        renderPrep('Thiếu ảnh trong data/toeic-images/images.json cho ' + sp.label);
        view.onclick = e => { if (e.target.closest('[data-act="prep-retry"]')) prepareMockExam(mode); };
        return;
      }
      const pickedIds = sp.kind === 's_q34' ? built.item.images.map(x => x.id) : built.item.questions.map(x => x.id);
      pickedIds.forEach(id => usedImgIds.push(id));
      prepared[i] = Object.assign({}, sp, { item: built.item });
      statuses[i] = 'ready';
      renderPrep('');
    }

    // 2) Lấy từng nhóm đề từ kho AI (buffer/take?wait=1).
    const kindGroups = new Map();
    specs.forEach((sp, idx) => {
      if (sp.source === 'local') return;
      if (!kindGroups.has(sp.kind)) kindGroups.set(sp.kind, []);
      kindGroups.get(sp.kind).push(idx);
    });

    for (const [kind, idxs] of kindGroups.entries()) {
      if (dead) return;
      idxs.forEach(i => { statuses[i] = 'loading'; });
      renderPrep('');
      const collected = [];
      try {
        let tries = 0;
        while (collected.length < idxs.length && tries < 3) {
          tries++;
          const needN = idxs.length - collected.length;
          const res = await api('/buffer/take?kind=' + encodeURIComponent(kind) + '&n=' + needN + '&wait=1');
          if (dead) return;
          (res.items || []).forEach(it => { if (it && collected.length < idxs.length) collected.push(it); });
        }
        if (collected.length < idxs.length) {
          throw new Error('AI mới soạn được ' + collected.length + '/' + idxs.length + ' đề cho ' + kind);
        }
        idxs.forEach((secIdx, j) => {
          prepared[secIdx] = Object.assign({}, specs[secIdx], { item: collected[j] });
          statuses[secIdx] = 'ready';
        });
        renderPrep('');
      } catch (e) {
        clearInterval(tk);
        if (dead) return;
        idxs.forEach(i => { if (statuses[i] !== 'ready') statuses[i] = 'error'; });
        renderPrep(e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message);
        view.onclick = ev => {
          if (ev.target.closest('[data-act="prep-retry"]')) {
            (e.code === 'het_luot' ? api('/ai/retry', 'POST') : Promise.resolve()).catch(() => {}).then(() => prepareMockExam(mode));
          }
        };
        return;
      }
    }

    clearInterval(tk);
    if (dead) return;

    if (usedImgIds.length) S.imgRecent = C.recordRecentImages(S.imgRecent, usedImgIds);
    const mockId = 'mock_' + uid();
    const withIds = prepared.map((p, idx) => Object.assign({}, p, { attemptId: mockId + '_s' + idx }));
    S.mockActive = C.mockCreateActive(mode, withIds, { id: mockId, now: Date.now() });
    save(true);
    renderSidebar();

    view.innerHTML = page(`
      <div class="game-head"><a class="btn ghost sm" href="#/thi-thu">${I('chevron-left')}Thi thử</a><b>Đề thi đã sẵn sàng</b></div>
      <div class="card card-pad">
        <div class="row" style="margin-bottom:8px"><span class="badge ok">${I('circle-check-big')}Đã chuẩn bị xong ${specs.length}/${specs.length} phần</span></div>
        <h2 style="margin:0 0 8px">${esc(MOCK_MODE_LABEL[mode] || mode)}</h2>
        <p class="small muted" style="margin:0 0 12px">Toàn bộ đề đã lưu trên máy — trong lúc thi sẽ không phải chờ AI và không hiện điểm giữa chừng. ${mode !== 'writing' ? 'Nhớ bật loa/tai nghe và bấm Cho phép micro khi trình duyệt hỏi.' : ''}</p>
        <div class="mock-prep-list" style="margin-bottom:14px">
          ${specs.map(sp => `<div class="mock-prep-row"><span><b>${esc(sp.qRange)}</b> · ${esc(sp.label)}</span><span class="badge ok">Sẵn sàng</span></div>`).join('')}
        </div>
        <div class="row">
          <button class="btn primary" data-act="enter-mock">${I('play')}Bắt đầu làm bài ngay</button>
          <a class="btn ghost" href="#/thi-thu">Để sau (đã lưu đề)</a>
        </div>
      </div>`, 'narrow');
    view.onclick = e => {
      if (e.target.closest('[data-act="enter-mock"]')) runMockExam();
    };
  }

  function runMockExam() {
    let act = C.mockNormalizeActive(S.mockActive);
    S.mockActive = act;
    if (!act) return viewMockExam();
    if (C.mockProgress(act).allDone) return finalizeMockExamSauWhisper({ onlyDone: false });

    let dead = false;
    let sharedRecorder = null;
    let stopMeter = () => {};
    let activeTimer = null;
    let skipNow = false;
    let writingDraftTimer = null;
    let activeWriteFlush = null;
    let activeWritingSecIdx = null;

    function stopTimers() {
      if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
      if (writingDraftTimer) { clearTimeout(writingDraftTimer); writingDraftTimer = null; }
    }
    function pauseActiveWritingIfAny() {
      if (activeWriteFlush) activeWriteFlush();
      if (activeWritingSecIdx !== null && S.mockActive) {
        S.mockActive = C.mockPauseWritingSection(S.mockActive, activeWritingSecIdx, Date.now());
        activeWritingSecIdx = null;
      }
    }
    onBeforeFlush(() => { if (activeWriteFlush) activeWriteFlush(); });
    onCleanup(() => {
      dead = true;
      stopTimers();
      const hadWriting = activeWritingSecIdx !== null;
      pauseActiveWritingIfAny();
      if (hadWriting) save(true);
      stopMeter();
      if (sharedRecorder) { try { sharedRecorder.close(); } catch (e) { /* bỏ qua */ } sharedRecorder = null; }
    });

    function mockHeaderHtml(curAct, sec) {
      const prog = C.mockProgress(curAct);
      const pct = Math.round((100 * prog.doneSections) / Math.max(1, prog.totalSections));
      return `<div class="card card-pad mock-bar">
        <div class="row">
          <span class="badge">${I('gauge')}Thi thử TOEIC</span>
          <b>Phần ${Math.min(prog.sectionIdx + 1, prog.totalSections)}/${prog.totalSections}: ${esc(sec ? sec.label : '')}</b>
          <span class="spacer"></span>
          <button class="btn sm ghost" data-mock-act="pause">${I('square')}Tạm dừng (lưu tiến độ)</button>
        </div>
        <div class="progress thin" style="margin-top:8px"><i style="width:${pct}%"></i></div>
        <div class="small muted" style="margin-top:6px">Đang thi thật: không chấm và không hiện kết quả giữa chừng · tiến độ tự lưu sau mỗi câu.</div>
      </div>`;
    }

    function waitUntil(t) {
      return new Promise(res => {
        if (activeTimer) clearInterval(activeTimer);
        activeTimer = setInterval(() => {
          const left = t - Date.now();
          const el = $('#tm');
          if (el) { el.textContent = fmtTime(left); el.classList.toggle('low', left < 5000); }
          if (left <= 0 || dead || skipNow) { clearInterval(activeTimer); activeTimer = null; res(); }
        }, 200);
        onCleanup(() => { res(); });
      });
    }
    const pause = ms => new Promise(res => { later(ms, res); onCleanup(res); });

    function bindPauseHandler(extraHandler) {
      view.onclick = e => {
        const mp = e.target.closest('[data-mock-act="pause"]');
        if (mp) {
          pauseActiveWritingIfAny();
          save(true);
          toast('Đã tạm dừng đồng hồ và lưu tiến độ bài thi thử.', 'ok');
          if (location.hash === '#/thi-thu') route();
          else location.hash = '#/thi-thu';
          return;
        }
        if (extraHandler) extraHandler(e);
      };
    }

    function runCurrent() {
      if (dead) return;
      stopTimers();
      activeWriteFlush = null;
      activeWritingSecIdx = null;
      view.oninput = null;
      act = C.mockNormalizeActive(S.mockActive);
      S.mockActive = act;
      if (!act) return viewMockExam();
      const prog = C.mockProgress(act);
      if (prog.allDone) {
        if (sharedRecorder) { sharedRecorder.close(); sharedRecorder = null; }
        return finalizeMockExamSauWhisper({ onlyDone: false });
      }
      const secIdx = prog.sectionIdx;
      const sec = act.sections[secIdx];
      if (sec.skill === 'speaking') {
        if (!sharedRecorder) {
          view.innerHTML = page(`${mockHeaderHtml(act, sec)}
            <div class="card card-pad">
              <div class="eyebrow">Phần Speaking · ${esc(sec.qRange)}</div>
              <h2 style="margin:0 0 8px">${esc(sec.label)}</h2>
              <p class="small muted" style="margin:0 0 14px">${esc(READY_NOTE[sec.kind] || '')} ${act.partIdx > 0 ? 'Tiếp tục từ câu số ' + (act.partIdx + 1) + ' của phần này.' : ''}</p>
              <div class="row">
                <button class="btn primary" data-act="open-mic">${I('mic')}Mở micro &amp; bắt đầu ${esc(sec.qRange)}</button>
              </div>
            </div>`, 'narrow');
          bindPauseHandler(async e => {
            const b = e.target.closest('[data-act="open-mic"]');
            if (!b) return;
            b.disabled = true;
            sharedRecorder = await makeRecorder();
            if (dead) return;
            runSpeakingSection(secIdx, act.partIdx);
          });
          return;
        }
        return runSpeakingSection(secIdx, act.partIdx);
      }
      // Phần Writing: đóng micro nếu vừa xong Speaking
      const cameFromSpeaking = !!sharedRecorder;
      if (sharedRecorder) { sharedRecorder.close(); sharedRecorder = null; }
      if (cameFromSpeaking && !sec.startedAt) {
        view.innerHTML = page(`${mockHeaderHtml(act, sec)}
          <div class="card card-pad">
            <div class="row" style="margin-bottom:8px"><span class="badge ok">${I('circle-check-big')}Hoàn thành phần Speaking (11 câu)</span></div>
            <h2 style="margin:0 0 8px">Chuyển sang phần Writing (~60 phút)</h2>
            <p class="small muted" style="margin:0 0 14px">Thứ tự: <b>Q1–5</b> (8 phút) → <b>Q6 Email 1</b> (10 phút) → <b>Q7 Email 2</b> (10 phút) → <b>Q8 Essay</b> (30 phút). Hết giờ phần nào máy tự chuyển phần sau.</p>
            <div class="row">
              <button class="btn primary" data-act="enter-writing">${I('pen-line')}Bắt đầu Writing (${esc(sec.qRange)})</button>
            </div>
          </div>`, 'narrow');
        bindPauseHandler(e => {
          if (e.target.closest('[data-act="enter-writing"]')) runWritingSection(secIdx);
        });
        return;
      }
      runWritingSection(secIdx);
    }

    async function runSpeakingSection(secIdx, startPartIdx) {
      if (dead) return;
      const curAct = C.mockNormalizeActive(S.mockActive);
      const sec = curAct && curAct.sections[secIdx];
      if (!sec) return runCurrent();
      const kind = sec.kind;
      const item = sec.item;
      const canSay = !!window.speechSynthesis;
      const steps = speakSteps(kind, item);

      const qLabel = i => (kind === 's_q34' || kind === 's_q57' || kind === 's_q810' ? `<b>${partLabel(kind, i)}.</b> ` : `<b>${esc(sec.qRange)}.</b> `);
      const hideQ = s => s.hidden && canSay;
      const qText = i => (hideQ(steps[i])
        ? `<div class="prompt-text hidden-q">${qLabel(i)}<span class="muted">Câu hỏi chỉ được đọc, không hiện chữ (như thi thật).</span></div>`
        : `<div class="prompt-text">${qLabel(i)}${esc(steps[i].question)}</div>`);
      const below = () => (kind === 's_q810' ? infoHtml(item) : '');

      bindPauseHandler(e => {
        if (e.target.closest('[data-act="done-now"]')) skipNow = true;
      });

      if (startPartIdx === 0) {
        if (kind === 's_q57') {
          view.innerHTML = page(`${mockHeaderHtml(curAct, sec)}<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}Đang đọc giới thiệu…</div><div class="directions">${esc(item.intro)}</div></div>`);
          await speak(item.intro);
          if (dead) return;
        }
        if (kind === 's_q810') {
          if (!sec.infoDone) {
            const endAt = Date.now() + 45000;
            view.innerHTML = page(`${mockHeaderHtml(curAct, sec)}<div class="card card-pad stage"><div class="stage-label">Đọc thông tin, câu hỏi bắt đầu sau</div><div class="bigtime" id="tm">${fmtTime(endAt - Date.now())}</div>${infoHtml(item)}</div>`);
            beepShort();
            skipNow = false;
            await waitUntil(endAt);
            if (dead) return;
            if (S.mockActive && S.mockActive.sections[secIdx]) { S.mockActive.sections[secIdx].infoDone = true; save(); }
          }
          if (item.caller) {
            view.innerHTML = page(`${mockHeaderHtml(curAct, sec)}<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}Đang nghe người gọi…</div>${canSay ? '' : `<div class="directions">${esc(item.caller)}</div>`}${infoHtml(item)}</div>`);
            await speak(item.caller, { role: 'caller' });
            if (dead) return;
          }
        }
      }

      for (let pIdx = startPartIdx; pIdx < steps.length; pIdx++) {
        if (dead) return;
        const s = steps[pIdx];
        const pic = kind === 's_q34' && s.image ? renderToeicImage(s.image) : '';

        for (let sayN = 1; sayN <= s.say; sayN++) {
          view.innerHTML = page(`${mockHeaderHtml(S.mockActive, sec)}<div class="card card-pad stage"><div class="stage-label">${I('volume-2')}${sayN > 1 ? 'Đọc lại câu hỏi lần 2…' : 'Đang đọc câu hỏi…'}</div>${qText(pIdx)}${below()}</div>`);
          if (sayN > 1) { await pause(700); if (dead) return; }
          await speak(s.question, kind === 's_q810' ? { role: 'caller' } : undefined);
          if (dead) return;
        }

        // Prep
        const prepEnd = Date.now() + s.prep * 1000;
        view.innerHTML = page(`${mockHeaderHtml(S.mockActive, sec)}<div class="card card-pad stage"><div class="stage-label">${kind === 's_q12' ? 'Chuẩn bị: đọc thầm đoạn văn (' + esc(sec.qRange) + ')' : 'Chuẩn bị'}</div>${kind === 's_q12' ? `<div class="read-passage">${nl2br(item.text)}</div>` : qText(pIdx)}${pic}<div class="bigtime" id="tm">${fmtTime(prepEnd - Date.now())}</div>${below()}</div>`);
        beepShort();
        skipNow = false;
        await waitUntil(prepEnd);
        if (dead) return;

        // Speak
        skipNow = false;
        const speakEnd = Date.now() + s.seconds * 1000;
        view.innerHTML = page(`${mockHeaderHtml(S.mockActive, sec)}<div class="card card-pad stage speaking"><div class="stage-label"><span class="recdot"></span>${kind === 's_q12' ? 'Đang ghi âm, đọc to đi!' : 'Đang ghi âm, nói đi!'}</div>${kind === 's_q12' ? `<div class="read-passage">${nl2br(item.text)}</div>` : qText(pIdx)}${pic}<div class="bigtime" id="tm">${fmtTime(speakEnd - Date.now())}</div>${micMeterHtml(sharedRecorder)}<button class="btn sm ghost" data-act="done-now">Nói xong rồi</button>${below()}</div>`);
        beep();
        if (sharedRecorder) sharedRecorder.start();
        stopMeter = startMicMeter(sharedRecorder);
        await waitUntil(speakEnd);
        stopMeter();
        skipNow = false;
        if (dead) return;

        // Bản chữ chỉ do máy nghe lại bản ghi (Gemini hoặc Whisper, chạy nền, điền vào sau); không dùng nhận dạng của trình duyệt.
        let transcript = '';
        const recOut = sharedRecorder ? await sharedRecorder.stop() : null;
        if (dead) return;
        const coWhisper = Boolean(recOut && recOut.blob) && await whisperOk();
        if (dead) return;

        if (recOut && recOut.blob) {
          uploadMockRecording(sec.attemptId, pIdx, recOut.blob);
          if (coWhisper) startMockWhisper(act0Id(), secIdx, pIdx, sec.attemptId, kind, recOut.blob);
        }

        // Máy chưa có Whisper hoặc không ghi được âm: cho người dùng gõ nhanh lại nội dung vừa nói trước khi sang câu tiếp.
        if (!coWhisper) {
          transcript = await new Promise(resolve => {
            view.innerHTML = page(`${mockHeaderHtml(S.mockActive, sec)}<div class="card card-pad">
              <h3 style="margin-top:0">Gõ lại câu trả lời vừa nói (${esc(partLabel(kind, pIdx))})</h3>
              ${pic}
              ${recOut && recOut.url ? `<audio controls src="${recOut.url}" style="margin-bottom:8px"></audio>` : ''}
              <textarea class="input" id="mockManualTr" rows="3" placeholder="Gõ lại những gì bạn vừa nói…"></textarea>
              <div class="row" style="margin-top:10px"><button class="btn primary" data-act="mock-tr-ok">${I('arrow-right')}Lưu &amp; câu tiếp</button></div>
            </div>`, 'narrow');
            bindPauseHandler(e => {
              if (e.target.closest('[data-act="mock-tr-ok"]')) {
                const ta = $('#mockManualTr');
                resolve(ta ? ta.value.trim() : '');
              }
            });
            onCleanup(() => resolve(''));
          });
          if (dead) return;
          bindPauseHandler(e => {
            if (e.target.closest('[data-act="done-now"]')) skipNow = true;
          });
        }

        const res = C.mockCompleteSpeakingPart(S.mockActive, secIdx, pIdx, transcript, { now: Date.now() });
        S.mockActive = res.active;
        save(true);
      }

      runCurrent();
    }

    function runWritingSection(secIdx) {
      if (dead) return;
      S.mockActive = C.mockStartWritingSection(S.mockActive, secIdx, Date.now());
      save();
      const sec = S.mockActive.sections[secIdx];
      const kind = sec.kind;
      const item = sec.item;
      const st0 = C.mockWritingSectionStatus(sec, Date.now());
      if (st0.expired) {
        const doneRes = C.mockCompleteWritingSection(S.mockActive, secIdx, Date.now());
        S.mockActive = doneRes.active;
        save(true);
        toast('Đã hết giờ ' + sec.qRange + '! Tự chuyển sang phần tiếp theo.', 'quest');
        return runCurrent();
      }

      let finishedSec = false;
      activeWritingSecIdx = secIdx;
      const isLast = secIdx >= S.mockActive.sections.length - 1;
      const nextBtnLabel = isLast ? 'Nộp bài thi thử' : 'Xong phần này → Phần tiếp';

      function readAnswer() {
        if (kind === 'w_q15') {
          const qs = (item && item.questions) || [];
          const arr = Array.isArray(sec.answer) ? sec.answer.slice() : qs.map(() => '');
          $$('[data-wq]').forEach(el => {
            const idx = Number(el.dataset.wq);
            if (idx >= 0 && idx < qs.length) arr[idx] = el.value;
          });
          return arr;
        }
        const ta = $('#ans');
        return ta ? ta.value : String(sec.answer || '');
      }

      function persistAnswer(immediate) {
        if (finishedSec || !S.mockActive) return;
        clearTimeout(writingDraftTimer); writingDraftTimer = null;
        const val = readAnswer();
        S.mockActive = C.mockUpdateWritingAnswer(S.mockActive, secIdx, val, Date.now());
        save(!!immediate);
      }
      function scheduleAnswerSave() {
        if (finishedSec) return;
        clearTimeout(writingDraftTimer);
        writingDraftTimer = setTimeout(() => { writingDraftTimer = null; persistAnswer(false); }, 1000);
      }
      activeWriteFlush = () => { if (!finishedSec) persistAnswer(false); };

      function finishSection(auto) {
        if (finishedSec) return;
        finishedSec = true;
        activeWritingSecIdx = null;
        stopTimers();
        const val = readAnswer();
        S.mockActive = C.mockUpdateWritingAnswer(S.mockActive, secIdx, val, Date.now());
        const res = C.mockCompleteWritingSection(S.mockActive, secIdx, Date.now());
        S.mockActive = res.active;
        save(true);
        if (auto) toast('Hết giờ ' + sec.qRange + '! ' + (isLast ? 'Đang nộp bài thi thử…' : 'Chuyển sang phần tiếp theo.'), 'quest');
        runCurrent();
      }

      if (kind === 'w_q15') {
        const qs = (item && item.questions) || [];
        const ans = Array.isArray(sec.answer) ? sec.answer.slice() : qs.map(() => '');
        const answeredCount = ans.filter(s => String(s || '').trim().length > 0).length;
        const totalWords = ans.reduce((a, s) => a + C.countWords(s), 0);
        view.innerHTML = page(`${mockHeaderHtml(S.mockActive, sec)}
          <div class="card card-pad wq15-toolbar">
            <div class="row">
              <span class="timer ${st0.leftMs < 60000 ? 'low' : ''}" id="tm">${I('timer')}${fmtTime(st0.leftMs)}</span>
              <span class="pill">Đã viết <b id="wqDone">${answeredCount}/${qs.length}</b></span>
              <span class="pill hide-sm">Số từ <b id="wc">${totalWords}</b></span>
              <span class="spacer"></span>
              <button class="btn primary" data-act="mock-next-w">${I(isLast ? 'send' : 'arrow-right')}${esc(nextBtnLabel)}</button>
            </div>
            <div class="small muted" style="margin-top:6px">8 phút cho cả 5 câu · hết giờ tự chuyển sang Writing Q6 (Email 1).</div>
          </div>
          <div id="wqWarnSlot"></div>
          <div class="wq15-list">${qs.map((q, i) => renderWq15CardHtml(q, i, ans[i] || '', true)).join('')}</div>
          <div class="row" style="margin-top:14px">
            <button class="btn primary" data-act="mock-next-w">${I(isLast ? 'send' : 'arrow-right')}${esc(nextBtnLabel)}</button>
          </div>`);
        view.oninput = e => {
          const ta = e.target.closest('[data-wq]');
          if (!ta) return;
          const idx = Number(ta.dataset.wq);
          if (idx >= 0 && idx < qs.length) {
            ans[idx] = ta.value;
            updateWq15CardUI(idx, qs[idx], ta.value, ans);
            const slot = $('#wqWarnSlot');
            if (slot && slot.innerHTML) slot.innerHTML = '';
            scheduleAnswerSave();
          }
        };
      } else {
        const ansText = String(sec.answer || '');
        view.innerHTML = page(`${mockHeaderHtml(S.mockActive, sec)}
          <div class="write-layout">
            <div class="card card-pad task-box">${taskHtml(kind, item)}</div>
            <div class="card card-pad write-box">
              <div class="row">
                <span class="timer ${st0.leftMs < 60000 ? 'low' : ''}" id="tm">${I('timer')}${fmtTime(st0.leftMs)}</span>
                <span class="pill">Số từ <b id="wc">${C.countWords(ansText)}</b></span>
                <span class="spacer"></span>
                <span class="badge soft">${esc(sec.qRange)} · ${sec.minutes} phút</span>
              </div>
              <textarea class="input essay" id="ans" placeholder="Viết bài ở đây…" spellcheck="false">${esc(ansText)}</textarea>
              <div class="row">
                <button class="btn primary" data-act="mock-next-w">${I(isLast ? 'send' : 'arrow-right')}${esc(nextBtnLabel)}</button>
                <span class="small muted">Hết giờ sẽ tự lưu và ${isLast ? 'nộp bài thi thử.' : 'chuyển sang phần tiếp theo.'}</span>
              </div>
            </div>
          </div>`);
        view.oninput = e => {
          if (e.target.id === 'ans') {
            const wc = $('#wc');
            if (wc) wc.textContent = C.countWords(e.target.value);
            scheduleAnswerSave();
          }
        };
      }

      bindPauseHandler(e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const a = b.dataset.act;
        if (a === 'dismiss-warn') { const slot = $('#wqWarnSlot'); if (slot) slot.innerHTML = ''; return; }
        if (a === 'mock-force-next-w') return finishSection(false);
        if (a === 'mock-next-w') {
          if (kind === 'w_q15') {
            const curAns = readAnswer();
            const chk = C.checkWritingQ15(curAns, (item && item.questions) || []);
            if (!chk.allOk) {
              const slot = $('#wqWarnSlot');
              if (slot) {
                slot.innerHTML = renderWq15WarnHtml(chk, 'mock-force-next-w', isLast ? 'Vẫn nộp bài thi thử' : 'Vẫn chuyển phần tiếp');
                slot.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
              return;
            }
          }
          if (confirm(isLast ? 'Nộp toàn bộ bài thi thử để bắt đầu chấm điểm?' : 'Chuyển sang phần tiếp theo? Bạn sẽ không quay lại phần này được nữa.')) {
            finishSection(false);
          }
        }
      });

      activeTimer = setInterval(() => {
        if (dead || finishedSec) return;
        const curSec = S.mockActive && S.mockActive.sections[secIdx];
        const st = C.mockWritingSectionStatus(curSec, Date.now());
        const tm = $('#tm');
        if (tm) { tm.innerHTML = I('timer') + fmtTime(st.leftMs); tm.classList.toggle('low', st.leftMs < 60000); }
        if (st.expired) finishSection(true);
      }, 500);
    }

    runCurrent();
  }

  // Whisper cho bài thi thử: chạy nền sau mỗi phần nói; xong thì thay bản chữ trong bài đang thi
  // (hoặc trong bài làm đã tạo, nếu đã nộp bài mà chưa chấm).
  const mockWhisperJobs = new Set();
  function act0Id() { return S.mockActive && S.mockActive.id; }
  function startMockWhisper(mockId, secIdx, pIdx, attemptId, kind, blob) {
    // Whisper lỗi thì thử lại một lần (bản chữ của phần nói chỉ đến từ Whisper)
    const job = whisperTranscribe(blob, kind).catch(() => whisperTranscribe(blob, kind)).then(res => {
      if (!res) return;
      const data = { text: res.text, speech: res.speech, words: kind === 's_q12' ? res.words : undefined, engine: res.engine };
      if (S.mockActive && S.mockActive.id === mockId) {
        S.mockActive = C.mockApplyWhisper(S.mockActive, secIdx, pIdx, data);
      } else {
        const att = S.attempts.find(x => x.id === attemptId);
        if (att && !att.result && att.parts && att.parts[pIdx]) {
          const p = att.parts[pIdx];
          if (data.text) p.transcript = data.text;
          p.asr = data.engine;
          if (data.speech) p.speech = data.speech;
          if (data.words) p.words = data.words;
        }
      }
      save(true);
    }).catch(() => { /* nghe lỗi cả hai lần: phần này không có bản chữ */ }).then(() => mockWhisperJobs.delete(job));
    mockWhisperJobs.add(job);
  }
  // Nộp bài thi thử: chờ Whisper nghe xong các phần cuối (tối đa 90 giây) rồi mới tạo bài làm để chấm
  async function finalizeMockExamSauWhisper(opts) {
    if (mockWhisperJobs.size) {
      view.innerHTML = page(`<div class="card card-pad center-col"><div class="spinner"></div><p>${asrTen()} đang nghe lại các phần nói cuối…</p><p class="small muted">Thường mất vài giây đến nửa phút.</p></div>`, 'narrow');
      await Promise.race([Promise.all(Array.from(mockWhisperJobs)), new Promise(r => setTimeout(r, 90000))]);
    }
    return finalizeMockExam(opts);
  }
  function finalizeMockExam(opts) {
    const o = opts || {};
    const act = C.mockNormalizeActive(S.mockActive);
    if (!act) return viewMockExam();
    const now = Date.now();
    const kept = o.onlyDone ? act.sections.filter(s => s.done) : act.sections.slice();
    if (!kept.length) {
      S.mockActive = null;
      save(true);
      renderSidebar();
      return viewMockExam();
    }

    let spCount = 0, wrCount = 0;
    const mockSections = [];
    kept.forEach(sec => {
      const exists = S.attempts.find(x => x.id === sec.attemptId);
      if (!exists) {
        if (sec.skill === 'speaking') {
          spCount++;
          S.attempts.push({
            id: sec.attemptId,
            t: now,
            kind: sec.kind,
            topic: (sec.item && sec.item.topic) || sec.label,
            item: sec.item,
            parts: (sec.parts || []).map(p => {
              const out = { question: p.question, seconds: p.seconds, transcript: p.transcript };
              if (p.desc_en) out.desc_en = p.desc_en;
              if (C.daNgheLai(p)) { out.asr = p.asr; if (p.speech) out.speech = p.speech; if (p.words) out.words = p.words; }
              return out;
            }),
            seconds: (sec.parts || []).reduce((a, p) => a + (Number(p.seconds) || 0), 0),
            result: null,
            rec: (sec.rec || []).slice(),
            mockId: act.id,
            mockRange: sec.qRange,
          });
        } else {
          wrCount++;
          S.attempts.push({
            id: sec.attemptId,
            t: now,
            kind: sec.kind,
            topic: (sec.item && sec.item.topic) || sec.label,
            item: sec.item,
            answer: Array.isArray(sec.answer) ? sec.answer.slice() : String(sec.answer || ''),
            seconds: Math.max(1, Number(sec.seconds) || (sec.minutes * 60)),
            result: null,
            mockId: act.id,
            mockRange: sec.qRange,
          });
        }
      }
      mockSections.push({
        key: sec.key,
        kind: sec.kind,
        skill: sec.skill,
        qRange: sec.qRange,
        label: sec.label,
        rawMax: sec.rawMax,
        attemptId: sec.attemptId,
      });
    });

    const mockRec = {
      id: act.id,
      mode: act.mode,
      startedAt: act.startedAt,
      finishedAt: now,
      status: 'grading',
      sections: mockSections,
    };
    S.mocks = Array.isArray(S.mocks) ? S.mocks : [];
    const oldIdx = S.mocks.findIndex(m => m.id === mockRec.id);
    if (oldIdx >= 0) S.mocks[oldIdx] = mockRec; else S.mocks.push(mockRec);
    S.mockActive = null;

    gain(C.XP.mock_test, 'hoàn thành thi thử TOEIC');
    if (spCount > 0) progress('speaking', spCount);
    if (wrCount > 0) progress('writing', wrCount);
    save(true);
    renderSidebar();
    location.hash = '#/thi-thu/' + encodeURIComponent(mockRec.id) + '?grade=1';
  }

  function isViewingMockResult(mockId) {
    const parts = (location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    return parts[0] === 'thi-thu' && parts[1] && decodeURIComponent(parts[1]) === mockId;
  }

  // Vòng chấm bài thi thử chạy ở cấp ứng dụng: rời trang trong cùng 1 tab vẫn tiếp tục chấm nền và lưu từng phần qua /api/state/patch
  async function startMockGrading(mockId) {
    const existing = MOCK_GRADES.get(mockId);
    if (existing && existing.running) return;
    const initMock = (S.mocks || []).find(m => m && m.id === mockId);
    if (!initMock) return;
    await flushStateNow();

    const curMock0 = (S.mocks || []).find(m => m && m.id === mockId);
    if (!curMock0) return;
    const toGrade = (curMock0.sections || []).filter(s => {
      const att = (S.attempts || []).find(x => x && x.id === s.attemptId);
      return att && !att.result;
    });
    if (!toGrade.length) {
      if (curMock0.status !== 'done') {
        curMock0.status = 'done';
        save();
      }
      MOCK_GRADES.delete(mockId);
      notifyGradeUi();
      return;
    }

    const job = {
      mockId,
      running: true,
      curStep: 0,
      totalSteps: curMock0.sections.length,
      curLabel: '',
      curAttemptId: '',
      stepStartedAt: Date.now(),
      err: '',
    };
    MOCK_GRADES.set(mockId, job);
    notifyGradeUi();

    const allIssues = [], allRecurring = [], allTips = [];
    const total = curMock0.sections.length;
    for (let i = 0; i < total; i++) {
      const curMock = (S.mocks || []).find(m => m && m.id === mockId);
      const sec = curMock && curMock.sections && curMock.sections[i];
      const att = sec && (S.attempts || []).find(x => x && x.id === sec.attemptId);
      if (!att || att.result || ATTEMPT_GRADES.has(att.id)) continue;
      job.curStep = i + 1;
      job.curLabel = sec.label;
      job.curAttemptId = att.id;
      job.stepStartedAt = Date.now();
      notifyGradeUi();
      try {
        const isW = att.kind.startsWith('w_');
        const r = await runAI(isW ? 'grade_writing' : 'grade_speaking', buildGradeInput(att));
        (r.issues || []).slice(0, 4).forEach(x => allIssues.push(x));
        (r.recurring || []).forEach(x => allRecurring.push(x));
        (r.tips_vi || []).slice(0, 2).forEach(x => allTips.push(x));
        await saveStatePatch({
          kind: 'attempt_result',
          attemptId: att.id,
          result: r,
          mockId,
        });
        notifyGradeUi();
        if (isViewingAttempt(att.id, null)) {
          const latestAtt = (S.attempts || []).find(x => x && x.id === att.id);
          if (latestAtt && latestAtt.result) showAttempt(latestAtt);
        }
      } catch (e) {
        job.err = e.code === 'het_luot'
          ? 'Tài khoản Antigravity hết lượt khi đang chấm ' + sec.label + '. Đổi tài khoản rồi bấm Chấm tiếp.'
          : 'Lỗi khi chấm ' + sec.label + ': ' + e.message;
        break;
      }
    }

    job.running = false;
    job.curAttemptId = '';
    const finalMock = (S.mocks || []).find(m => m && m.id === mockId);
    const byId = new Map((S.attempts || []).map(a => [a && a.id, a]));
    const sum = finalMock ? C.summarizeMockResult(finalMock.sections, byId, SET.toeicTarget) : null;
    if (sum && sum.allGraded) {
      if (finalMock.status !== 'done') {
        finalMock.status = 'done';
        if (!staleTab) save(true);
      }
      MOCK_GRADES.delete(mockId);
      if (allIssues.length || allRecurring.length) {
        triggerStudyPlanUpdate({
          source: 'Thi thử TOEIC (' + (MOCK_MODE_LABEL[finalMock.mode] || finalMock.mode) + ')',
          kind: 'mock_test',
          summary: 'Tổng hợp lỗi từ bài thi thử TOEIC.',
          mistakes: {
            issues: allIssues.slice(0, 12),
            recurring: Array.from(new Set(allRecurring)).slice(0, 8),
            tips_vi: allTips.slice(0, 4),
          },
          useGrammar: true,
          useCards: false,
        });
      }
    }
    notifyGradeUi();
    if (!isViewingMockResult(mockId)) {
      if (sum && sum.allGraded) toast('Đã chấm xong toàn bộ bài thi thử TOEIC! Xem trong Lịch sử.', 'ok');
      else if (job.err) toast(job.err, 'bad');
    }
  }

  function viewMockResult(mockId) {
    if (!(S.mocks || []).find(m => m && m.id === mockId)) return viewMockExam();
    let dead = false;

    function renderScaleCard(title, obj) {
      if (!obj) return '';
      const estTxt = obj.estimated !== null ? String(obj.estimated) : '…';
      const gap = obj.gap;
      let gapHtml = '';
      if (obj.estimated !== null) {
        const cls = gap.reached ? 'ok' : 'warn';
        const txt = gap.reached
          ? (gap.overBy > 0 ? 'Đạt mục tiêu ' + gap.target + ' (+' + gap.overBy + ')' : 'Đạt mục tiêu ' + gap.target)
          : ('Mục tiêu ' + gap.target + ' · còn thiếu ' + gap.shortBy + ' điểm');
        gapHtml = `<div class="mock-target-gap"><span class="badge ${cls}">${esc(txt)}</span><a class="small muted" href="#/cai-dat" style="text-decoration:underline">Đổi mục tiêu</a></div>`;
      } else {
        gapHtml = `<div class="small muted">Mục tiêu ${gap.target}/200 · đang chờ chấm đủ ${obj.total} phần (${obj.graded}/${obj.total}).</div>`;
      }
      const pct = obj.max > 0 ? Math.round((100 * obj.raw) / obj.max) : 0;
      return `<div class="card card-pad mock-score-card">
        <div class="row" style="margin-bottom:6px">
          <b>${esc(title)}</b>
          <span class="spacer"></span>
          <span class="badge soft">Ước lượng (không phải ETS)</span>
        </div>
        <div class="mock-score-num"><b>${estTxt}</b><small>/ 200</small></div>
        <div class="small muted" style="margin-bottom:8px">Điểm thô: <b>${obj.raw}/${obj.max || '?'}</b>${obj.max > 0 ? ' (' + pct + '%)' : ''}</div>
        <div class="progress thin" style="margin-bottom:10px"><i style="width:${obj.estimated !== null ? Math.round((100 * obj.estimated) / 200) : 0}%"></i></div>
        ${gapHtml}
      </div>`;
    }

    function render() {
      if (dead) return;
      const mockRec = (S.mocks || []).find(m => m && m.id === mockId);
      if (!mockRec) return;
      const job = MOCK_GRADES.get(mockId) || null;
      const grading = Boolean(job && job.running);
      const gradingErr = (job && job.err) || '';
      const byId = new Map((S.attempts || []).map(a => [a && a.id, a]));
      const sum = C.summarizeMockResult(mockRec.sections, byId, SET.toeicTarget);
      const pendingCount = sum.totalCount - sum.gradedCount;

      let statusBanner = '';
      if (grading) {
        statusBanner = `<div class="card card-pad" style="margin-bottom:14px">
          <div class="row">
            <div class="spinner"></div>
            <div>
              <b>Đang chấm ${job.curStep}/${job.totalSteps}: ${esc(job.curLabel)}…</b>
              <div class="small muted">Đã chạy <span id="mgEl">${Math.max(0, Math.round((Date.now() - job.stepStartedAt) / 1000))}</span> giây (model ${esc(SET.modelStrong)}). Mỗi phần chấm xong được lưu ngay; bạn cứ chuyển sang mục khác ngay trong tab này, bài vẫn tiếp tục chấm nền.</div>
            </div>
          </div>
        </div>`;
      } else if (pendingCount > 0) {
        statusBanner = `<div class="card card-pad iv-resume-card" style="margin-bottom:14px">
          <div class="row" style="margin-bottom:6px">
            <b>${I('circle-alert')}Còn ${pendingCount}/${sum.totalCount} phần chưa chấm</b>
          </div>
          ${gradingErr ? `<p class="small" style="margin:0 0 10px;color:var(--bad)">${esc(gradingErr)}</p>` : ''}
          <div class="row">
            <button class="btn primary" data-act="grade-rest">${I('sparkles')}Chấm tiếp ${pendingCount} phần còn lại</button>
          </div>
        </div>`;
      }

      const scaleCardsHtml = (sum.speaking || sum.writing)
        ? `<div class="grid ${sum.speaking && sum.writing ? 'cols-2' : ''} mock-score-grid" style="margin-bottom:12px">
            ${renderScaleCard('TOEIC Speaking', sum.speaking)}
            ${renderScaleCard('TOEIC Writing', sum.writing)}
          </div>
          <p class="small muted" style="margin:0 0 16px">${I('info')} Điểm quy đổi 0–200 chỉ là <b>ước lượng, không phải điểm ETS chính thức</b> (nội suy tuyến tính từ tỉ lệ điểm thô và làm tròn tới bội số 10).</p>`
        : '';

      const renderGroup = (title, skill) => {
        const secs = sum.sections.filter(s => s.skill === skill);
        if (!secs.length) return '';
        return `<div class="section-title">${I(skill === 'speaking' ? 'mic' : 'pen-line')}${title}</div>
          <div class="card">${secs.map(s => {
            const partChips = s.graded && s.parts.length > 1
              ? `<div class="row" style="gap:6px;margin-top:4px">${s.parts.map((pt, pi) => `<span class="badge soft">${esc(partLabel(s.kind, pi))}: ${pt.score}/${pt.max}</span>`).join('')}</div>`
              : '';
            return `<a class="list-row" href="#/lich-su/${encodeURIComponent(s.attemptId)}">
              <div class="title">
                <b>${esc(s.qRange)} · ${esc(s.label)}</b>
                ${partChips || `<span>${s.graded ? 'Bấm để xem nhận xét, bài sửa và bài mẫu' : 'Chưa chấm'}</span>`}
              </div>
              ${s.graded ? `<span class="score-chip">${s.score}<small>/${s.max}</small></span>` : '<span class="badge soft">chờ chấm</span>'}
              <span class="chev">${I('chevron-right')}</span>
            </a>`;
          }).join('')}</div>`;
      };

      view.innerHTML = page(`
        <div class="game-head">
          <a class="btn ghost sm" href="#/thi-thu">${I('chevron-left')}Thi thử</a>
          <b>Kết quả thi thử · ${esc(MOCK_MODE_LABEL[mockRec.mode] || mockRec.mode)}</b>
          <span class="spacer"></span>
          <span class="small muted hide-sm">${fmtDate(mockRec.finishedAt || mockRec.startedAt)}</span>
        </div>
        ${statusBanner}
        ${scaleCardsHtml}
        ${renderGroup('Điểm thô Speaking (từng phần & từng câu)', 'speaking')}
        ${renderGroup('Điểm thô Writing (từng phần & từng câu)', 'writing')}
        <div class="row" style="margin-top:16px">
          <button class="btn" data-act="redo-mock">${I('rotate-ccw')}Thi lại đúng đề này</button>
          <a class="btn primary" href="#/thi-thu">${I('gauge')}Thi thử bài khác</a>
          <a class="btn" href="#/lich-su">${I('history')}Về Lịch sử</a>
        </div>
        <p class="small muted">Muốn làm lại riêng một phần: bấm vào phần đó ở trên, rồi chọn "Làm lại đúng đề này".</p>`);

      view.onclick = e => {
        const b = e.target.closest('[data-act="grade-rest"]');
        const curJob = MOCK_GRADES.get(mockId);
        if (b && !(curJob && curJob.running)) api('/ai/retry', 'POST').catch(() => {}).then(() => startMockGrading(mockId));
        if (e.target.closest('[data-act="redo-mock"]')) redoMock();
      };
    }

    // Thi lại đúng bộ đề này: tạo bài thi thử mới (mã mới) từ đề của từng phần, bài cũ và điểm cũ giữ nguyên
    function redoMock() {
      const mockRec = (S.mocks || []).find(m => m && m.id === mockId);
      if (!mockRec) return;
      if (C.mockNormalizeActive(S.mockActive)) return toast('Đang có một bài thi thử làm dở. Vào Thi thử để làm tiếp hoặc bỏ bài đó trước.', 'bad');
      const prep = C.mockRedoSections(mockRec, S.attempts);
      if (!prep) return toast('Không tìm thấy đủ đề của bài thi này để làm lại.', 'bad');
      const nextMockId = 'mock_' + uid();
      S.mockActive = C.mockCreateActive(mockRec.mode, prep.map((p, idx) => Object.assign({}, p, { attemptId: nextMockId + '_s' + idx })), { id: nextMockId, now: Date.now() });
      save(true);
      renderSidebar();
      toast('Thi lại đúng bộ đề ngày ' + fmtDate(mockRec.finishedAt || mockRec.startedAt) + '.', 'ok');
      location.hash = '#/thi-thu?run=1';
    }

    const onUpdate = () => {
      if (dead) return;
      animateNext = false;
      render();
    };
    gradeUiListeners.add(onUpdate);
    every(1000, () => {
      const job = MOCK_GRADES.get(mockId);
      const el = $('#mgEl');
      if (el && job && job.running && job.stepStartedAt) {
        el.textContent = Math.max(0, Math.round((Date.now() - job.stepStartedAt) / 1000));
      }
    });
    onCleanup(() => {
      dead = true;
      gradeUiListeners.delete(onUpdate);
    });

    render();
    if (routeQuery().get('grade') === '1') startMockGrading(mockId);
  }

  function viewHistory() {
    const list = S.attempts.slice().reverse();
    const rec = Object.entries(S.recurring || {}).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const actMock = C.mockNormalizeActive(S.mockActive);
    const mocks = (S.mocks || []).slice().reverse();
    const mockTotal = mocks.length + (actMock ? 1 : 0);
    const actMockRow = actMock ? (() => {
      const p = C.mockProgress(actMock);
      return `<a class="list-row iv-active-row" href="#/thi-thu"><div class="title"><b>Thi thử · ${esc(MOCK_MODE_LABEL[actMock.mode] || actMock.mode)} <span class="badge warn">Đang thi dở</span></b><span>${fmtDate(actMock.startedAt)} · xong ${p.doneSections}/${p.totalSections} phần</span></div><span class="badge soft">Tiếp tục</span><span class="chev">${I('chevron-right')}</span></a>`;
    })() : '';
    const actIv = C.ivNormalizeActive(S.ivActive);
    const ivs = S.interviews.slice().reverse();
    const ivTotal = ivs.length + (actIv ? 1 : 0);
    const ivRowsHtml = (actIv ? activeInterviewRowHtml(actIv) : '') + ivs.map(interviewRowHtml).join('');
    const dsaDone = Object.entries(S.dsa || {})
      .filter(([, e]) => e && (e.attempts || 0) > 0)
      .sort((a, b) => (b[1].lastAt || 0) - (a[1].lastAt || 0))
      .slice(0, 15);
    const gAll = Array.isArray(S.grammarSessions) ? S.grammarSessions : [];
    const gSessions = gAll.slice().reverse().slice(0, 15);
    view.innerHTML = page(`${head('Lịch sử', 'Mọi bài thi thử, Speaking, Writing, ngữ pháp, buổi phỏng vấn và bài DSA đã nộp, kèm điểm và nhận xét.', 'Khác')}
      ${rec.length ? `<div class="card card-pad"><div class="res-title">Lỗi bạn hay lặp lại</div><div class="row">${rec.map(([k2, n]) => `<span class="badge">${esc(k2)} · ${n}</span>`).join('')}</div><p class="small muted">AI được nhắc các lỗi này khi chấm bài sau để theo dõi.</p></div>` : ''}
      <div class="section-title">${I('gauge')}Thi thử TOEIC (${mockTotal})</div>
      <div class="card">${(actMockRow + mocks.map(mockRowHtml).join('')) || '<div class="empty">Chưa có bài thi thử nào.</div>'}</div>
      <div class="section-title">${I('mic')}TOEIC (${list.length})</div>
      <div class="card">${list.length ? list.map(attemptRow).join('') : '<div class="empty">Chưa có bài nào.</div>'}</div>
      <div class="section-title">${I('book-open')}Ngữ pháp (${gAll.length})</div>
      <div class="card">${gSessions.length ? gSessions.map(gs => {
        const discussN = (gs.items || []).reduce((acc, it) => acc + ((it.discuss && it.discuss.length) || 0), 0);
        const cls = (gs.outcome === 'up' || gs.passed) ? 'ok' : (gs.outcome === 'hold' ? 'warn' : 'soft');
        return `<a class="list-row" href="#/ngu-phap/${encodeURIComponent(gs.topicId)}"><div class="title"><b>${esc(gs.topicTitle || gs.topicId)}</b><span>${fmtDate(gs.t)} · Hộp ${gs.prevBox} → ${gs.nextBox}${gs.difficulty === 'hard' ? ' · Khó' : ''}${discussN ? ' · ' + discussN + ' tin bàn luận' : ''}</span></div><span class="badge ${cls}">${fmtScore(gs.ok)}/${gs.total}</span><span class="chev">${I('chevron-right')}</span></a>`;
      }).join('') : '<div class="empty">Chưa có bài luyện ngữ pháp nào được lưu.</div>'}</div>
      <div class="section-title">${I('message-square')}Phỏng vấn (${ivTotal})</div>
      <div class="card">${ivRowsHtml || '<div class="empty">Chưa có buổi nào.</div>'}</div>
      <div class="section-title">${I('code-xml')}DSA nộp code (${dsaDone.length})</div>
      <div class="card">${dsaDone.length ? dsaDone.map(([pid, e]) => {
        const p = dsaProblemFor(pid);
        const vCls = e.lastVerdict === 'Accepted' ? 'ok' : e.lastVerdict ? 'bad' : 'soft';
        return `<a class="list-row" href="#/dsa/${encodeURIComponent(pid)}"><div class="title"><b>${esc(p ? p.title : pid)}</b><span>${e.lastAt ? fmtDate(e.lastAt) + ' · ' : ''}${e.attempts} lượt nộp${e.lang ? ' · ' + dsaLangLabel(e.lang) : ''}</span></div><span class="badge ${vCls}">${esc(e.lastVerdict || (e.solved ? 'Accepted' : 'Đang làm'))}</span><span class="chev">${I('chevron-right')}</span></a>`;
      }).join('') : '<div class="empty">Chưa nộp bài DSA nào.</div>'}</div>`);
    view.onclick = e => {
      const iv = e.target.closest('[data-iv]');
      if (iv) { e.preventDefault(); const p = S.interviews.find(x => x.id === iv.dataset.iv); if (p) showSavedInterview(p); }
    };
  }

  // ================= PHỎNG VẤN =================
  function pickCards(track, n) {
    return C.pickInterviewCards(CARDS.cards, S.concepts, S.studyPlan, track, n, today());
  }
  // Lịch sử một thẻ gửi kèm cho AI: điểm lần trước, chỗ còn thiếu, câu từng hỏi lại khi chưa hiểu
  function ivHistoryFor(cardId) {
    const st = C.ivCardState(S.concepts[cardId], today());
    if (!st || (!st.n && !st.misses.length && !st.hoiLai.length)) return null;
    return { n: st.n, last: st.last, misses: st.misses, hoiLai: st.hoiLai };
  }
  // Ghi điểm một câu vào lịch ôn (ngay khi AI nhận xét xong câu đó). Trả lời tốt thì gỡ khỏi danh sách ưu tiên ôn.
  function ivRecordItem(it, override) {
    if (!it || !it.cardId) return;
    const rv = it.review || {};
    const o = override || {};
    const sc = o.score !== undefined ? o.score : rv.score;
    S.concepts[it.cardId] = C.ivRecordAnswer(S.concepts[it.cardId], { score: sc, step: it.step, missing: o.missing !== undefined ? o.missing : rv.missing }, today());
    if (Number(sc) >= 4 && S.studyPlan && Array.isArray(S.studyPlan.conceptBoost)) {
      S.studyPlan.conceptBoost = S.studyPlan.conceptBoost.filter(b => b.cardId !== it.cardId);
    }
  }
  const boMdNgan = (t, n) => { const x = String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/[`*_#>]/g, '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
  // Dòng mô tả lịch ôn của một thẻ trong danh sách
  function ivScheduleText(st, k) {
    if (!st || !st.n) return st && st.asked === k ? 'Chưa học · hôm nay đã hỏi nhưng chưa trả lời xong' : 'Chưa học';
    const con = C.diffDays(k, st.due);
    const khi = con <= 0 ? 'đến hạn ôn' : con === 1 ? 'ôn lại ngày mai' : 'ôn lại sau ' + con + ' ngày';
    return 'Lần gần nhất ' + st.last + '/5 · đã hỏi ' + st.n + ' lần · ' + (st.asked === k ? 'vừa ôn hôm nay, ' : '') + khi;
  }
  const flatTurns = it => it.turns.map(t => ({ role: t.role, text: t.role === 'interviewer' ? [t.feedback, t.text].filter(Boolean).join(' ') : t.text }));
  const stars = n => '<span class="stars">' + [1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('') + '</span>';
  // "Dự án của bạn": không dùng thẻ kiến thức mà hỏi về code thật; mỗi "thẻ" là một đoạn của một file (id project:<file>#<đoạn>).
  const PROJECT_TRACK = 'project';
  const allTracks = () => Object.assign({}, CARDS.tracks, { [C.IV_MIX]: 'Trộn chủ đề', [PROJECT_TRACK]: 'Dự án của bạn' });
  const ivCardsOf = track => (CARDS.cards || []).filter(c => c && (track === C.IV_MIX ? c.track !== PROJECT_TRACK : c.track === track));
  // Một dòng thẻ trong danh sách: lịch ôn, hộp hiện tại, điểm lần trước, lỗi lần trước
  function ivCardRowHtml(c, k, opts) {
    const o = opts || {};
    const st = C.ivCardState(S.concepts[c.id], k);
    const m = st && st.n ? st : null;
    const denHan = m && m.asked !== k && m.due <= k;
    const stale = C.cardStale(c, k);
    return `<div class="list-row"><div class="title"><b>${esc(c.concept)}</b><span>${o.showTrack ? esc(trackName(c.track)) + ' · ' : ''}${esc(ivScheduleText(st, k))}${o.showTrack ? '' : ' · ' + esc(c.applies_to || '')}</span>${st && st.misses.length ? `<span class="iv-miss">${I('circle-alert')}Lần trước còn thiếu: ${esc(boMdNgan(st.misses[0], 160))}</span>` : ''}</div>${o.reason === 'con-yeu' ? '<span class="badge bad">còn yếu</span>' : denHan ? '<span class="badge warn">đến hạn ôn</span>' : ''}${stale && !o.compact ? `<span class="badge warn" title="Kiểm lần cuối ${esc(c.verified || '?')}, quá ${C.CARD_STALE_DAYS} ngày. Xem docs/cap-nhat-the-kien-thuc.md">cần kiểm lại</span>` : ''}${m ? `<span class="badge soft" title="Hộp càng cao càng nhớ chắc: hộp 1 ôn sau 1 ngày, hộp 5 sau 30 ngày">Hộp ${m.box}/5</span><span class="badge ${m.last >= 4 ? 'ok' : m.last <= 2 ? 'bad' : ''}">${m.last}/5</span>` : ''}${o.compact ? '' : `<button type="button" class="btn sm ghost" data-outdated="card" data-oid="${esc(c.id)}" title="Báo thẻ lỗi thời để AI sửa ngay">${I('pen-line')}Báo lỗi thời</button>`}</div>`;
  }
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
    // Cùng lịch ôn như thẻ kiến thức: đến hạn trước, luôn có đoạn mới, đoạn vừa hỏi hôm nay để cuối
    const first = C.pickInterviewCards(all, S.concepts, S.studyPlan, PROJECT_TRACK, n, k);
    const order = C.pickInterviewCards(all, S.concepts, S.studyPlan, PROJECT_TRACK, all.length, k);
    const hoiHomNay = c => { const st = C.ivCardState(S.concepts[c.id], k); return !!(st && st.asked === k); };
    const out = [], usedFiles = new Set();
    first.forEach(c => {
      if (!usedFiles.has(c.file)) { out.push(c); usedFiles.add(c.file); return; }
      const alt = order.find(x => !out.includes(x) && !first.includes(x) && !usedFiles.has(x.file) && !hoiHomNay(x));
      if (alt) { out.push(alt); usedFiles.add(alt.file); } else out.push(c);
    });
    return out;
  }
  function renderProjectBox() {
    api('/project/files').then(info => {
      const box = $('#projBox');
      if (!box) return;
      const nm = $('#projName'); if (nm) nm.textContent = info.name || '';
      if (!info.exists) { box.innerHTML = `<div class="empty">Không thấy thư mục <code>${esc(info.dir)}</code>. Sửa trong <a href="#/cai-dat">Cài đặt</a>.</div>`; return; }
      box.innerHTML = info.files.length ? info.files.map(f => {
        const asked = f.ok ? f.chunks.map((c, i) => S.concepts['project:' + f.path + '#' + i]).filter(m => m && m.n > 0) : [];
        const last = asked.length ? Math.min(...asked.map(m => m.last)) : null;
        return `<div class="list-row"><div class="title"><b><code>${esc(f.path)}</code></b><span>${f.ok ? f.lines + ' dòng · ' + f.chunks.length + ' đoạn · ' + (asked.length ? 'đã hỏi ' + asked.length + ' đoạn' : 'chưa hỏi') : esc(f.error)}</span></div>${f.ok ? (last !== null ? `<span class="badge ${last >= 4 ? 'ok' : last <= 2 ? 'bad' : ''}">thấp nhất ${last}/5</span>` : '') : '<span class="badge bad">không đọc được</span>'}</div>`;
      }).join('') : '<div class="empty">Chưa chọn file nào. Thêm danh sách file trong <a href="#/cai-dat">Cài đặt</a>.</div>';
    }).catch(e => { const box = $('#projBox'); if (box) box.innerHTML = `<div class="empty">Không đọc được danh sách file: ${esc(e.message)}</div>`; });
  }

  function renderLadder(step, maxStep) {
    return `<div class="ladder">${C.INTERVIEW_STEPS.map(s => {
      const cls = s.step > maxStep ? 'cap' : s.step < step ? 'done' : s.step === step ? 'cur' : '';
      return `<span class="ladder-step ${cls}" title="${esc(s.desc)}${s.step > maxStep ? ' (mức Dễ dừng ở bậc 2–3)' : ''}"><i>${s.step}</i>${esc(s.label)}</span>`;
    }).join('')}</div>`;
  }

  // Markdown gọn cho lời giải thích của AI: **đậm**, `code`, khối ``` có tô màu, danh sách
  function mdHtml(text) {
    return C.renderSimpleMarkdown(text, { highlight: (code, lang) => highlightCodeReadOnly(code, lang) });
  }
  const boMd = t => String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/[`*]/g, '');   // cho giọng đọc mẫu

  function renderReviewCard(card, review, lang, title) {
    if (!review) return '';
    const isProj = card && card.track === PROJECT_TRACK;
    const isRealCard = !isProj && card && card.id && (CARDS.cards || []).some(x => x && x.id === card.id);
    const sourcesHtml = (card && card.sources && card.sources.length)
      ? `<div class="small muted src">Nguồn để đối chiếu: ${card.sources.map(s => `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.replace(/^https?:\/\//, '').slice(0, 60))}</a>`).join(' · ')}</div>`
      : (isProj ? `<div class="small muted src">Nguồn mã nguồn: <code>${esc(card.concept)}</code></div>` : '');
    const outdatedRow = isRealCard
      ? `<div class="row" style="margin-top:10px;justify-content:flex-end"><button type="button" class="btn sm ghost" data-outdated="card" data-oid="${esc(card.id)}" title="Thẻ kiến thức đang hỏi bị lỗi thời? Nhờ AI sửa ngay">${I('pen-line')}Báo lỗi thời</button></div>`
      : '';
    return `<div class="card card-pad iv-review">
      <div class="row" style="margin-bottom:10px"><b>${esc(title || 'Nhận xét câu vừa rồi')}</b><span class="spacer"></span>${stars(Math.max(1, Math.min(5, Math.round(Number(review.score) || 3))))}</div>
      <div class="iv-rev-grid">
        <div class="check-row ok">${I('circle-check-big')}<div><b>Bạn nói đúng</b><div class="iv-md">${mdHtml(review.good)}</div></div></div>
        <div class="check-row bad">${I('circle-alert')}<div><b>Chỗ cần sửa</b><div class="iv-md">${mdHtml(review.missing)}</div></div></div>
      </div>
      ${review.example ? `<div class="iv-rev-block iv-example"><div class="small muted"><b>${I('lightbulb')}Dễ hình dung</b></div><div class="iv-md">${mdHtml(review.example)}</div></div>` : ''}
      ${review.rewrite ? `<div class="iv-rev-block"><div class="small muted"><b>Câu của bạn viết lại cho đúng</b></div><div class="iv-rewrite iv-md">${mdHtml(review.rewrite)}</div></div>` : ''}
      <div class="iv-rev-block">
        <div class="small muted"><b>${review.rewrite ? 'Đáp án mẫu ngắn' : 'Nói thế này khi phỏng vấn'}</b></div>
        <div class="model iv-md">${mdHtml(review.model_answer)}</div>
        ${lang === 'en' && review.model_answer ? `<button class="btn sm ghost" style="margin-top:6px" data-say="${esc(boMd(review.model_answer))}">${I('volume-2')}Nghe mẫu</button>` : ''}
      </div>
      ${review.code ? `<div class="iv-rev-block"><div class="small muted"><b>Ví dụ code</b></div><div class="iv-md">${mdHtml(review.code)}</div></div>` : ''}
      ${sourcesHtml}${outdatedRow}
    </div>`;
  }

  // Bộ điều phối phiên phỏng vấn đang dở: sống ngoài viewInterview để kết quả AI luôn được ghi vào S.ivActive kể cả khi rời trang.
  const ivLive = {
    mainOp: null,       // { sessionId, type, qIndex, forceDone, startedAt }
    discussOp: null,    // { sessionId, qIndex, startedAt }
    codeCache: new Map(), // cardId -> đoạn code dự án (chỉ giữ trong RAM, không lưu vào state.json)
    viewRefresh: null,  // hàm vẽ lại màn chat phỏng vấn khi đang mở
    setupRefresh: null, // hàm vẽ lại màn #/phong-van setup khi đang đứng ở đó
    onCompleted: null,  // hàm hiện màn tổng kết khi tổng kết xong ngay lúc đang mở phỏng vấn
  };

  function resolveIvCard(cardId, concept) {
    const base = cardFor(cardId);
    return concept ? Object.assign({}, base, { concept }) : base;
  }
  function isIvMainLive(sess) {
    return !!(ivLive.mainOp && sess && ivLive.mainOp.sessionId === sess.id);
  }
  function isIvDiscussLive(sess, qIndex) {
    return !!(ivLive.discussOp && sess && ivLive.discussOp.sessionId === sess.id && ivLive.discussOp.qIndex === qIndex);
  }
  function ivPendingLabel(p) {
    if (!p) return 'Người phỏng vấn đang suy nghĩ…';
    if (p.type === 'ask') return 'Người phỏng vấn đang chọn câu hỏi…';
    if (p.type === 'reply') return p.forceDone ? 'Người phỏng vấn đang tổng hợp nhận xét câu này…' : 'Người phỏng vấn đang nghe và suy nghĩ…';
    if (p.type === 'summary') return 'Người phỏng vấn đang tổng kết buổi (model mạnh, khoảng 20–60 giây)…';
    return 'Người phỏng vấn đang suy nghĩ…';
  }
  function ivInterruptedLabel(p) {
    if (!p) return 'Lượt gọi AI trước đó bị ngắt khi tải lại trang.';
    if (p.type === 'ask') return 'Lượt tạo câu hỏi cho Câu ' + (p.qIndex + 1) + ' bị ngắt khi tải lại trang.';
    if (p.type === 'reply') return p.forceDone
      ? 'Lượt AI tổng hợp nhận xét cho Câu ' + (p.qIndex + 1) + ' bị ngắt khi tải lại trang.'
      : 'Lượt AI nhận xét câu trả lời ở Câu ' + (p.qIndex + 1) + ' bị ngắt khi tải lại trang.';
    if (p.type === 'summary') return 'Lượt AI tổng kết buổi phỏng vấn bị ngắt khi tải lại trang.';
    return 'Lượt gọi AI trước đó bị ngắt khi tải lại trang.';
  }
  function notifyIvViews() {
    renderSidebar(routeKey());
    if (ivLive.viewRefresh) ivLive.viewRefresh();
    else if (ivLive.setupRefresh) ivLive.setupRefresh();
  }
  function ensureProjectCode(card) {
    if (!card || card.track !== PROJECT_TRACK || !card.file || ivLive.codeCache.has(card.id)) return;
    ivLive.codeCache.set(card.id, '');
    api('/project/excerpt?file=' + encodeURIComponent(card.file) + '&chunk=' + card.chunk).then(ex => {
      if (ex && ex.text) {
        ivLive.codeCache.set(card.id, ex.text);
        if (ivLive.viewRefresh) ivLive.viewRefresh();
      } else {
        ivLive.codeCache.delete(card.id);
      }
    }).catch(() => { ivLive.codeCache.delete(card.id); });
  }

  function activeInterviewRowHtml(act) {
    const prog = C.ivProgressInfo(act);
    const pend = C.ivDetectPending(act, { main: isIvMainLive(act), discuss: isIvDiscussLive(act, act.i) });
    let stNote = '';
    if ((pend.main && pend.main.status === 'waiting') || (pend.discuss && pend.discuss.status === 'waiting')) stNote = ' · đang chờ AI trả lời…';
    else if ((pend.main && pend.main.status !== 'waiting') || (pend.discuss && pend.discuss.status !== 'waiting')) stNote = ' · cần hỏi lại AI';
    return `<a class="list-row iv-active-row" href="#/phong-van?resume=1" data-iv-resume="1">
      <div class="title">
        <b>${esc(trackName(act.track))} · Câu ${prog.current}/${prog.total} <span class="badge soft">${esc(C.interviewLevelConfig(act.level).label)}</span> <span class="badge warn">Đang dở</span></b>
        <span>Bắt đầu ${fmtDate(act.t)}${stNote} · bấm để tiếp tục</span>
      </div>
      <span class="badge ok">Tiếp tục</span>
      <span class="chev">${I('chevron-right')}</span>
    </a>`;
  }

  function interviewRowHtml(p) {
    const abandoned = p.status === 'abandoned' || !p.summary;
    const totalN = (p.items || []).length;
    const ansN = typeof p.answeredCount === 'number'
      ? p.answeredCount
      : (p.items || []).filter(it => Array.isArray(it.turns) && it.turns.some(t => t.role === 'candidate')).length;
    const titleMeta = abandoned ? (ansN + '/' + totalN + ' câu') : (totalN + ' câu');
    const rightBadge = abandoned
      ? '<span class="badge warn">Bỏ dở</span>'
      : `<span class="score-chip">${p.avg}<small>/5</small></span>`;
    return `<a class="list-row" href="#/phong-van" data-iv="${esc(p.id)}">
      <div class="title">
        <b>${esc(trackName(p.track))} · ${titleMeta}${p.level ? ` <span class="badge soft">${esc(C.interviewLevelConfig(p.level).label)}</span>` : ''}</b>
        <span>${fmtDate(p.t)}${abandoned ? ' · lưu hội thoại để xem lại' : ''}</span>
      </div>
      ${rightBadge}
      <span class="chev">${I('chevron-right')}</span>
    </a>`;
  }

  async function ivCallAsk(sessionId, qIndex) {
    if (!S.ivActive || S.ivActive.id !== sessionId || isIvMainLive(S.ivActive)) return;
    const it = S.ivActive.items[qIndex];
    if (!it) return;
    const now = Date.now();
    S.ivActive = C.ivSetPending(S.ivActive, { type: 'ask', qIndex, forceDone: false, startedAt: now }, now);
    save(true);
    ivLive.mainOp = { sessionId, type: 'ask', qIndex, forceDone: false, startedAt: now };
    notifyIvViews();

    const card = resolveIvCard(it.cardId, it.concept);
    const isProj = S.ivActive.track === PROJECT_TRACK;
    const avoid = S.askedQs[card.id] || [];
    const history = ivHistoryFor(card.id);
    try {
      const r = isProj
        ? await runAI('interview_ask_project', { file: card.file, chunk: card.chunk, lang: S.ivActive.lang, level: S.ivActive.level, step: it.step, avoid, history })
        : await runAI('interview_ask', { card, lang: S.ivActive.lang, level: S.ivActive.level, step: it.step, avoid, history });
      if (isProj && !ivLive.codeCache.get(card.id)) {
        try {
          const ex = await api('/project/excerpt?file=' + encodeURIComponent(card.file) + '&chunk=' + card.chunk);
          if (ex && ex.text) ivLive.codeCache.set(card.id, ex.text);
        } catch (e) { /* chỉ để xem, không bắt buộc */ }
      }
      if (ivLive.mainOp && ivLive.mainOp.sessionId === sessionId && ivLive.mainOp.startedAt === now) ivLive.mainOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      S.ivActive = C.ivApplyAsk(S.ivActive, qIndex, r.question, Date.now());
      S.askedQs[card.id] = (S.askedQs[card.id] || []).concat(r.question).slice(-10);
      save(true);
      if (ivLive.viewRefresh) {
        ivLive.viewRefresh();
        if (S.ivActive.lang === 'en') speak(r.question);
      } else {
        if (ivLive.setupRefresh) ivLive.setupRefresh();
        toast('AI đã đặt câu hỏi phỏng vấn (Câu ' + (qIndex + 1) + '). Quay lại Phòng phỏng vấn để trả lời.', 'ok');
      }
    } catch (e) {
      if (ivLive.mainOp && ivLive.mainOp.sessionId === sessionId && ivLive.mainOp.startedAt === now) ivLive.mainOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      const msg = e.code === 'het_luot'
        ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản trong Antigravity rồi bấm Hỏi lại AI.'
        : 'AI lỗi: ' + e.message;
      S.ivActive = C.ivSetPending(S.ivActive, { type: 'ask', qIndex, forceDone: false, startedAt: now, error: msg, errorCode: e.code || '' }, Date.now());
      save(true);
      notifyIvViews();
      if (!ivLive.viewRefresh) toast('Phỏng vấn: tạo câu hỏi bị lỗi, quay lại để Hỏi lại AI.', 'bad');
    }
  }

  async function ivCallReply(sessionId, qIndex, forceDone) {
    if (!S.ivActive || S.ivActive.id !== sessionId || isIvMainLive(S.ivActive)) return;
    const it = S.ivActive.items[qIndex];
    if (!it) return;
    const now = Date.now();
    S.ivActive = C.ivSetPending(S.ivActive, { type: 'reply', qIndex, forceDone: !!forceDone, startedAt: now }, now);
    save(true);
    ivLive.mainOp = { sessionId, type: 'reply', qIndex, forceDone: !!forceDone, startedAt: now };
    notifyIvViews();

    const card = resolveIvCard(it.cardId, it.concept);
    const isProj = S.ivActive.track === PROJECT_TRACK;
    const left = forceDone ? 0 : it.followupsLeft;
    const history = ivHistoryFor(card.id);
    try {
      const r = isProj
        ? await runAI('interview_reply_project', { file: card.file, chunk: card.chunk, lang: S.ivActive.lang, level: S.ivActive.level, step: it.step, maxStep: it.maxStep, turns: flatTurns(it), followupsLeft: left, history })
        : await runAI('interview_reply', { card, lang: S.ivActive.lang, level: S.ivActive.level, step: it.step, maxStep: it.maxStep, turns: flatTurns(it), followupsLeft: left, history });
      if (ivLive.mainOp && ivLive.mainOp.sessionId === sessionId && ivLive.mainOp.startedAt === now) ivLive.mainOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      const applied = C.ivApplyReply(S.ivActive, qIndex, r, !!forceDone, Date.now());
      S.ivActive = applied.active;
      let planKind = '';
      if (applied.finishedQuestion) {
        const xong = S.ivActive.items[qIndex];
        // Xét trước khi ghi điểm: thẻ đang đến hạn/còn yếu thì câu này là một mục Ôn tập
        planKind = xong && C.ivCountsAsReview(S.concepts[xong.cardId], today()) ? 'on_tap' : 'interview';
        if (xong && xong.review && !xong.recorded) {
          ivRecordItem(xong);
          S.ivActive = C.ivMarkRecorded(S.ivActive, qIndex, Date.now());
        }
      }
      // Tính từng câu ngay khi xong lượt hỏi đáp (tránh mất nếu rời giữa chừng hoặc tổng kết lỗi).
      if (applied.shouldCountQuest) S.ivActive = C.ivMarkQuestCounted(S.ivActive, Date.now());
      if (planKind) progress(planKind, 1);
      save(true);
      if (ivLive.viewRefresh) {
        ivLive.viewRefresh();
        if (!applied.finishedQuestion && S.ivActive.lang === 'en' && r.followup) speak(r.followup);
      } else {
        if (ivLive.setupRefresh) ivLive.setupRefresh();
        toast(applied.finishedQuestion
          ? 'AI đã nhận xét xong Câu ' + (qIndex + 1) + ' phỏng vấn. Quay lại Phòng phỏng vấn để xem.'
          : 'AI đã hỏi vặn Câu ' + (qIndex + 1) + ' phỏng vấn. Quay lại Phòng phỏng vấn để trả lời.', 'ok');
      }
    } catch (e) {
      if (ivLive.mainOp && ivLive.mainOp.sessionId === sessionId && ivLive.mainOp.startedAt === now) ivLive.mainOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      const msg = e.code === 'het_luot'
        ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản trong Antigravity rồi bấm Hỏi lại AI.'
        : 'AI lỗi: ' + e.message;
      S.ivActive = C.ivSetPending(S.ivActive, { type: 'reply', qIndex, forceDone: !!forceDone, startedAt: now, error: msg, errorCode: e.code || '' }, Date.now());
      save(true);
      notifyIvViews();
      if (!ivLive.viewRefresh) toast('Phỏng vấn: AI chưa phản hồi được, quay lại để Hỏi lại AI.', 'bad');
    }
  }

  async function ivCallDiscuss(sessionId, qIndex) {
    if (!S.ivActive || S.ivActive.id !== sessionId || isIvDiscussLive(S.ivActive, qIndex)) return;
    const it = S.ivActive.items[qIndex];
    if (!it) return;
    const now = Date.now();
    S.ivActive = C.ivSetDiscussPending(S.ivActive, qIndex, { startedAt: now }, now);
    save(true);
    ivLive.discussOp = { sessionId, qIndex, startedAt: now };
    notifyIvViews();

    const card = resolveIvCard(it.cardId, it.concept);
    try {
      const r = await runAI('interview_discuss', {
        card,
        lang: S.ivActive.lang,
        level: S.ivActive.level,
        turns: flatTurns(it),
        review: it.review,
        discuss: it.discuss.slice(-10).map(m => ({ role: m.role, text: m.text })),
      });
      if (ivLive.discussOp && ivLive.discussOp.sessionId === sessionId && ivLive.discussOp.startedAt === now) ivLive.discussOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      S.ivActive = C.ivApplyDiscussReply(S.ivActive, qIndex, r, Date.now());
      save(true);
      if (ivLive.viewRefresh) ivLive.viewRefresh();
      else {
        if (ivLive.setupRefresh) ivLive.setupRefresh();
        toast('AI đã trả lời trong khung Bàn luận thêm. Quay lại Phòng phỏng vấn để xem.', 'ok');
      }
    } catch (e) {
      if (ivLive.discussOp && ivLive.discussOp.sessionId === sessionId && ivLive.discussOp.startedAt === now) ivLive.discussOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      const msg = e.code === 'het_luot'
        ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Hỏi lại AI.'
        : 'AI chưa trả lời được: ' + e.message;
      S.ivActive = C.ivSetDiscussPending(S.ivActive, qIndex, { startedAt: now, error: msg, errorCode: e.code || '' }, Date.now());
      save(true);
      notifyIvViews();
      if (!ivLive.viewRefresh) toast('Bàn luận thêm bị lỗi, quay lại Phòng phỏng vấn để Hỏi lại AI.', 'bad');
    }
  }

  async function ivCallSummary(sessionId) {
    if (!S.ivActive || S.ivActive.id !== sessionId || isIvMainLive(S.ivActive)) return;
    const sumItems = C.ivItemsForSummary(S.ivActive);
    if (!sumItems.length) {
      toast('Bạn chưa trả lời câu nào nên chưa thể tổng kết. Bấm Tiếp tục hoặc Bỏ buổi này nhé.', 'bad');
      return;
    }
    const now = Date.now();
    S.ivActive = C.ivSetPending(S.ivActive, { type: 'summary', qIndex: S.ivActive.i, forceDone: false, startedAt: now }, now);
    save(true);
    ivLive.mainOp = { sessionId, type: 'summary', qIndex: S.ivActive.i, forceDone: false, startedAt: now };
    notifyIvViews();

    try {
      const r = await runAI('interview_summary', {
        lang: S.ivActive.lang,
        items: sumItems.map(it => ({ card: resolveIvCard(it.cardId, it.concept), turns: flatTurns(it) })),
      });
      if (ivLive.mainOp && ivLive.mainOp.sessionId === sessionId && ivLive.mainOp.startedAt === now) ivLive.mainOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      const snap = S.ivActive;
      const built = C.ivToCompletedRecord(snap, r, Date.now());
      // Điểm từng câu đã ghi vào lịch ôn ngay khi xong câu; ở đây chỉ ghi câu nào chưa ghi.
      built.record.items.forEach((it, idx) => {
        const src = (snap.items || []).find(x => x.cardId === it.cardId);
        if (src && src.recorded) return;
        ivRecordItem({ cardId: it.cardId, step: src ? src.step : 1 }, { score: built.scores[idx], missing: (r.items[idx] && r.items[idx].missing) || '' });
      });
      S.interviews.push(built.record);
      S.ivActive = null;
      ivLive.codeCache.clear();
      gain(C.XP.interview + C.XP.interview_q * built.record.items.length, 'buổi phỏng vấn');
      if (!snap.questCounted) progress('interview', 1);
      save(true);
      renderSidebar(routeKey());
      if (built.avg >= 4) celebrate();
      // Mục 8: gửi lỗi phỏng vấn cho Neon điều chỉnh kế hoạch ôn (chạy nền).
      const lvlCfg = C.interviewLevelConfig(snap.level);
      triggerStudyPlanUpdate({
        source: 'Phỏng vấn ' + trackName(snap.track) + ' (' + lvlCfg.label + ')',
        kind: 'interview',
        summary: r.overall || '',
        mistakes: r.items.map((x, idx) => {
          const it = built.record.items[idx];
          const card = resolveIvCard(it.cardId, it.concept);
          return { cardId: card.id, concept: card.concept, score: built.scores[idx], missing: x.missing || '' };
        }),
        useGrammar: snap.lang === 'en',
        useCards: true,
      });
      if (ivLive.onCompleted) {
        ivLive.onCompleted(built.record);
      } else {
        if (ivLive.setupRefresh) ivLive.setupRefresh();
        toast('Đã tổng kết xong buổi phỏng vấn! Xem kết quả trong Lịch sử.', 'ok');
      }
    } catch (e) {
      if (ivLive.mainOp && ivLive.mainOp.sessionId === sessionId && ivLive.mainOp.startedAt === now) ivLive.mainOp = null;
      if (!S.ivActive || S.ivActive.id !== sessionId) return;
      const msg = e.code === 'het_luot'
        ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản trong Antigravity rồi bấm Hỏi lại AI.'
        : 'AI lỗi: ' + e.message;
      S.ivActive = C.ivSetPending(S.ivActive, { type: 'summary', qIndex: S.ivActive.i, forceDone: false, startedAt: now, error: msg, errorCode: e.code || '' }, Date.now());
      save(true);
      notifyIvViews();
      if (!ivLive.viewRefresh) toast('Tổng kết phỏng vấn bị lỗi, quay lại để Hỏi lại AI.', 'bad');
    }
  }

  function abandonActiveInterview(silent) {
    if (!C.hasActiveInterview(S.ivActive)) return null;
    const act = S.ivActive;
    if (ivLive.mainOp && ivLive.mainOp.sessionId === act.id) ivLive.mainOp = null;
    if (ivLive.discussOp && ivLive.discussOp.sessionId === act.id) ivLive.discussOp = null;
    const k = today();
    (act.items || []).forEach(it => {
      if (it.review && !it.recorded) ivRecordItem(it);
      else if (!it.review && (it.turns || []).some(t => t.role === 'interviewer' && t.text)) S.concepts[it.cardId] = C.ivNoteAsked(S.concepts[it.cardId], k);
    });
    const rec = C.ivToAbandonedRecord(act, Date.now());
    S.interviews.push(rec);
    S.ivActive = null;
    ivLive.codeCache.clear();
    save(true);
    renderSidebar(routeKey());
    if (!silent) toast('Đã lưu buổi bỏ dở vào Lịch sử để xem lại hội thoại.');
    return rec;
  }

  function viewInterview() {
    if (routeQuery().get('resume') === '1' && C.hasActiveInterview(S.ivActive)) {
      return openActiveInterview();
    }
    const cfg = Object.assign({ track: 'rn', level: 'easy', n: 3, lang: 'vi', mode: 'type' }, S.ivCfg || {});
    const qTrack = routeQuery().get('track');
    if (qTrack && allTracks()[qTrack]) cfg.track = qTrack;
    if (!allTracks()[cfg.track]) cfg.track = Object.keys(CARDS.tracks)[0] || 'rn';
    cfg.level = C.interviewLevelConfig(cfg.level).id;

    function renderActiveCard() {
      const act = C.ivNormalizeActive(S.ivActive);
      if (!act) return '';
      const prog = C.ivProgressInfo(act);
      const pend = C.ivDetectPending(act, { main: isIvMainLive(act), discuss: isIvDiscussLive(act, act.i) });
      const waitingNow = (pend.main && pend.main.status === 'waiting') || (pend.discuss && pend.discuss.status === 'waiting');
      const needRetry = (!waitingNow) && ((pend.main && pend.main.status !== 'waiting') || (pend.discuss && pend.discuss.status !== 'waiting'));
      const statusBadge = waitingNow
        ? '<span class="badge warn">AI đang trả lời…</span>'
        : needRetry
          ? '<span class="badge bad">Lượt AI bị ngắt · cần hỏi lại</span>'
          : '<span class="badge warn">Đang dở</span>';
      const draftHint = (act.draft || '').trim() || (act.discussDraft || '').trim()
        ? ' · có bản nháp đang gõ dở'
        : '';
      return `<div class="card card-pad iv-resume-card">
        <div class="row" style="margin-bottom:8px">
          <b>${I('clock')}Buổi phỏng vấn đang dở</b>
          ${statusBadge}
          <span class="spacer"></span>
          <span class="badge soft">Câu ${prog.current}/${prog.total}</span>
        </div>
        <div class="iv-resume-meta">
          <span><b>Chủ đề:</b> ${esc(trackName(act.track))}</span>
          <span><b>Mức độ:</b> ${esc(C.interviewLevelConfig(act.level).label)}</span>
          <span><b>Ngôn ngữ:</b> ${act.lang === 'en' ? 'English' : 'Tiếng Việt'}</span>
          <span><b>Bắt đầu:</b> ${fmtDate(act.t)}</span>
        </div>
        <p class="small muted" style="margin:6px 0 12px">Đã trả lời ${prog.answeredCount}/${prog.total} câu${draftHint}. Toàn bộ câu hỏi, nhận xét, khung Bàn luận thêm và bản nháp đang gõ đã được lưu lại.</p>
        <div class="row">
          <button class="btn primary" data-act="iv-resume">${I('play')}Tiếp tục</button>
          <button class="btn" data-act="iv-finish" ${prog.canSummarize && !waitingNow ? '' : 'disabled'} title="${prog.canSummarize ? 'Tổng kết các câu đã trả lời và lưu vào Lịch sử' : 'Cần trả lời ít nhất 1 câu mới tổng kết được'}">${I('trophy')}Kết thúc và tổng kết</button>
          <button class="btn danger" data-act="iv-abandon">${I('trash-2')}Bỏ buổi này</button>
        </div>
      </div>`;
    }

    function renderSetup() {
      const k = today();
      const isProj = cfg.track === PROJECT_TRACK;
      const lvlCfg = C.interviewLevelConfig(cfg.level);
      const isMix = cfg.track === C.IV_MIX;
      const cardsOf = ivCardsOf(cfg.track);
      const staleN = cardsOf.filter(c => C.cardStale(c, k)).length;
      const sch = C.ivTrackSchedule(CARDS.cards, S.concepts, cfg.track, k);
      const lower = isProj
        ? `<div class="section-title">${I('code-xml')}Dự án của bạn · <span id="projName"></span><span class="spacer"></span><a class="btn ghost sm" href="#/cai-dat">Đổi trong Cài đặt</a></div>
          <div class="card" id="projBox"><div class="empty">Đang đọc danh sách file…</div></div>
          <p class="small muted">AI hỏi như người phỏng vấn thật về chính code của bạn: vì sao thiết kế vậy, luồng chạy, xử lý lỗi, mở rộng thế nào. Mỗi câu dựa trên một đoạn khoảng 200 dòng. Server chỉ đọc những file trong danh sách này; file .env và file có tên kiểu secret, credential không bao giờ được đọc, và chuỗi trông như khóa bí mật được che trước khi gửi cho AI.</p>`
        : (() => {
          const rl = C.ivReviewList(CARDS.cards, S.concepts, cfg.track, k);
          const nOn = Math.min(rl.length, cfg.n);
          const boxes = [1, 2, 3, 4, 5].map(b => `<span class="iv-box b${b}" title="Hộp ${b}: ôn lại sau ${C.IV_BOX_DAYS[b]} ngày">Hộp ${b} <b>${sch.hop[b]}</b></span>`).join('');
          const reviewBlock = `<div class="section-title">${I('rotate-ccw')}Ôn tập · ${esc(trackName(cfg.track))}<span class="spacer"></span><button type="button" class="btn sm primary" data-act="review" ${rl.length ? '' : 'disabled'}>${I('play')}Ôn tập ngay${rl.length ? ' (' + nOn + ' câu)' : ''}</button></div>
            <p class="small muted">Thẻ bạn trả lời sai hoặc còn thiếu (hộp 1, điểm ≤ 2/5, còn lỗi cũ) và thẻ đến hạn ôn nằm ở đây, kể cả thẻ vừa sai hôm nay. Ôn tập chỉ hỏi những thẻ này, AI hỏi lại đúng chỗ bạn còn thiếu; trả lời tốt thì thẻ lên hộp và rời danh sách.</p>
            <div class="iv-boxes">${boxes}<span class="small muted">· ${sch.moi} thẻ chưa học</span></div>
            <div class="card">${rl.length ? rl.slice(0, 12).map(x => ivCardRowHtml(x.card, k, { showTrack: isMix, compact: true, reason: x.reason })).join('') + (rl.length > 12 ? `<div class="empty small">… và ${rl.length - 12} thẻ nữa</div>` : '') : '<div class="empty small">Chưa có thẻ cần ôn. Thẻ nào trả lời sai hoặc còn thiếu sẽ vào đây để hỏi lại.</div>'}</div>`;
          const listBlock = isMix
            ? `<div class="section-title">${I('shuffle')}Trộn chủ đề<span class="spacer"></span><span class="small muted">${cardsOf.length} thẻ của ${Object.keys(CARDS.tracks).length} chủ đề</span></div>
              <p class="small muted iv-sched">${I('calendar-days')}<span>Mỗi buổi lấy thẻ từ nhiều chủ đề khác nhau rồi xáo thứ tự (React Native, JS/TS, OOP C++, DSA, Kotlin, Android): thẻ đến hạn trước, luôn có thẻ mới, mỗi câu cố gắng một chủ đề khác. Lịch ôn: <b>${sch.denHan}</b> thẻ đến hạn · <b>${sch.moi}</b> thẻ chưa học · ${sch.homNay} thẻ đã ôn hôm nay.</span></p>`
            : `<div class="section-title">${I('brain')}Thẻ kiến thức · ${esc(trackName(cfg.track))} <span class="spacer"></span><span class="small muted">${cardsOf.length} thẻ${staleN ? ' · ' + staleN + ' thẻ cần kiểm lại' : ''} · AI chỉ hỏi trong phạm vi thẻ</span></div>
              <p class="small muted iv-sched">${I('calendar-days')}<span>Lịch ôn: <b>${sch.denHan}</b> thẻ đến hạn · <b>${sch.moi}</b> thẻ chưa học · ${sch.homNay} thẻ đã ôn hôm nay · ${sch.dangCho} thẻ chờ tới lượt. Buổi phỏng vấn thường hỏi thẻ đến hạn trước và luôn có thẻ mới. Trả lời tốt thì thẻ lên hộp, giãn ra 1 → 3 → 7 → 14 → 30 ngày; trả lời chưa tốt thì về hộp 1 và vào phần Ôn tập ở trên.</span></p>
              <div class="card">${cardsOf.map(c => ivCardRowHtml(c, k)).join('')}</div>`;
          return reviewBlock + listBlock;
        })();
      const actIv = C.ivNormalizeActive(S.ivActive);
      const past = S.interviews.slice(-5).reverse();
      const recentHtml = (actIv ? activeInterviewRowHtml(actIv) : '') + past.map(interviewRowHtml).join('');
      view.innerHTML = page(`${head('Phòng phỏng vấn', 'Chọn mức độ vừa sức (mặc định Dễ, hỏi từng ý nhỏ theo thang bậc). Ngay sau mỗi câu có thẻ nhận xét chi tiết, câu viết lại, đáp án mẫu và khung Bàn luận thêm.', 'Đi làm Android / React Native')}
        ${renderTodayHereCard('interview')}
        ${renderActiveCard()}
        <div class="card card-pad setup">
          <div class="setup-row"><span>Chủ đề</span><div class="seg">${Object.entries(allTracks()).map(([k2, v]) => `<button class="${cfg.track === k2 ? 'on' : ''}" data-cfg="track" data-v="${k2}">${esc(v)}</button>`).join('')}</div></div>
          <div class="setup-row"><span>Mức độ</span><div class="seg">${['easy', 'medium', 'hard'].map(lv => `<button class="${cfg.level === lv ? 'on' : ''}" data-cfg="level" data-v="${lv}">${esc(C.INTERVIEW_LEVELS[lv].label)}</button>`).join('')}</div></div>
          <div class="small muted" style="margin-top:-6px">${esc(lvlCfg.desc)}</div>
          <div class="setup-row"><span>Số câu</span><div class="seg">${[3, 5].map(n => `<button class="${cfg.n === n ? 'on' : ''}" data-cfg="n" data-v="${n}">${n} câu</button>`).join('')}</div></div>
          <div class="setup-row"><span>Ngôn ngữ</span><div class="seg"><button class="${cfg.lang === 'vi' ? 'on' : ''}" data-cfg="lang" data-v="vi">Tiếng Việt</button><button class="${cfg.lang === 'en' ? 'on' : ''}" data-cfg="lang" data-v="en">English</button></div></div>
          <div class="setup-row"><span>Trả lời bằng</span><div class="seg"><button class="${cfg.mode === 'type' ? 'on' : ''}" data-cfg="mode" data-v="type">Gõ phím</button><button class="${cfg.mode === 'voice' ? 'on' : ''}" data-cfg="mode" data-v="voice" ${SR ? '' : 'disabled title="Trình duyệt không hỗ trợ"'}>Giọng nói</button></div></div>
          <div class="row"><button class="btn primary" data-act="start">${I('play')}Bắt đầu phỏng vấn</button><span class="small muted">Mỗi lượt AI cần khoảng 10–15 giây để suy nghĩ.</span></div>
        </div>
        ${lower}
        ${recentHtml ? `<div class="section-title">${I('history')}Buổi gần đây</div><div class="card">${recentHtml}</div>` : ''}`);
      if (isProj) renderProjectBox();
    }

    ivLive.setupRefresh = renderSetup;
    onCleanup(() => { if (ivLive.setupRefresh === renderSetup) ivLive.setupRefresh = null; });
    onContentUpdated(knd => { if (knd === 'card') { renderSetup(); return true; } });

    view.onclick = e => {
      const c = e.target.closest('[data-cfg]');
      if (c) { cfg[c.dataset.cfg] = c.dataset.cfg === 'n' ? Number(c.dataset.v) : c.dataset.v; S.ivCfg = Object.assign({}, cfg); save(); return renderSetup(); }
      const resumeLink = e.target.closest('[data-iv-resume]');
      if (resumeLink) { e.preventDefault(); return openActiveInterview(); }
      const b = e.target.closest('[data-act]');
      if (b) {
        const act = b.dataset.act;
        if (act === 'start') return startSession(Object.assign({}, cfg));
        if (act === 'review') return startSession(Object.assign({}, cfg, { review: true }));
        if (act === 'iv-resume') return openActiveInterview();
        if (act === 'iv-finish') {
          const curAct = C.ivNormalizeActive(S.ivActive);
          if (!curAct) return renderSetup();
          const prog = C.ivProgressInfo(curAct);
          if (!prog.canSummarize) return toast('Bạn chưa trả lời câu nào nên chưa thể tổng kết. Bấm Tiếp tục hoặc Bỏ buổi này nhé.', 'bad');
          if (!confirm('Kết thúc buổi phỏng vấn này (đã trả lời ' + prog.answeredCount + '/' + prog.total + ' câu) và nhờ AI tổng kết ngay?')) return;
          ivLive.setupRefresh = null;
          ivCallSummary(curAct.id);
          openActiveInterview();
          return;
        }
        if (act === 'iv-abandon') {
          if (!confirm('Bỏ buổi phỏng vấn đang dở này? Hội thoại đã làm vẫn được lưu trong Lịch sử với trạng thái "bỏ dở".')) return;
          abandonActiveInterview(false);
          return renderSetup();
        }
      }
      const iv = e.target.closest('[data-iv]');
      if (iv) { e.preventDefault(); const p = S.interviews.find(x => x.id === iv.dataset.iv); if (p) showSavedInterview(p); }
    };
    renderSetup();
  }

  async function startSession(cfg) {
    if (C.hasActiveInterview(S.ivActive)) {
      if (!confirm('Bạn đang có một buổi phỏng vấn dở. Bắt đầu buổi mới sẽ chuyển buổi cũ vào Lịch sử với trạng thái "bỏ dở". Tiếp tục?')) return;
      abandonActiveInterview(true);
    }
    const isProj = cfg.track === PROJECT_TRACK;
    let cards;
    if (isProj) {
      const myHash = location.hash;
      let info;
      try { info = await api('/project/files'); } catch (e) { return toast('Không đọc được danh sách file dự án: ' + e.message, 'bad'); }
      if (location.hash !== myHash) return;
      cards = pickProjectCards(info, cfg.n);
      if (!cards.length) return toast('Chưa đọc được file nào của dự án. Kiểm tra thư mục và danh sách file trong Cài đặt.', 'bad');
    } else if (cfg.review) {
      // Ôn tập: chỉ thẻ đến hạn và thẻ còn yếu, theo thứ tự ưu tiên của danh sách ôn
      cards = C.ivReviewList(CARDS.cards, S.concepts, cfg.track, today()).slice(0, cfg.n).map(x => x.card);
      if (!cards.length) return toast('Chưa có thẻ nào cần ôn ở chủ đề này.', 'bad');
    } else cards = pickCards(cfg.track, cfg.n);
    if (!cards.length) return toast('Chủ đề này chưa có thẻ kiến thức', 'bad');
    const startSteps = {};
    cards.forEach(c => { if (c && c.id) startSteps[c.id] = C.ivStartStep(S.concepts[c.id], cfg.level, today()); });
    S.ivActive = C.ivCreateSession(cfg, cards, { id: uid(), now: Date.now(), startSteps });
    ivLive.codeCache.clear();
    ivLive.setupRefresh = null;
    ivCallAsk(S.ivActive.id, 0);
    openActiveInterview();
  }

  function openActiveInterview() {
    const restored0 = C.ivRestoreSession(S.ivActive, resolveIvCard);
    if (!restored0) return viewInterview();
    ivLive.setupRefresh = null;
    let rec = null;

    function syncDraftFromDom() {
      if (!S.ivActive) return;
      const msgEl = $('#msg');
      const dMsgEl = $('#dMsg');
      let changed = false;
      if (msgEl && msgEl.value !== S.ivActive.draft) {
        S.ivActive = C.ivSetDraft(S.ivActive, 'draft', msgEl.value, Date.now());
        changed = true;
      }
      if (dMsgEl && dMsgEl.value !== S.ivActive.discussDraft) {
        S.ivActive = C.ivSetDraft(S.ivActive, 'discussDraft', dMsgEl.value, Date.now());
        changed = true;
      }
      if (changed) save();
    }

    onBeforeFlush(syncDraftFromDom);
    onCleanup(() => {
      syncDraftFromDom();
      if (rec) { rec.stop(); rec = null; }
      if (ivLive.viewRefresh === render) ivLive.viewRefresh = null;
      if (ivLive.onCompleted === handleCompleted) ivLive.onCompleted = null;
    });

    function handleCompleted(record) {
      if (rec) { rec.stop(); rec = null; }
      if (ivLive.viewRefresh === render) ivLive.viewRefresh = null;
      if (ivLive.onCompleted === handleCompleted) ivLive.onCompleted = null;
      showSavedInterview(record);
    }

    function discussChipsFor(lang) {
      return lang === 'en'
        ? ['Explain it again more simply', 'Give me an everyday example', 'Show me a short code example', 'Why was my answer wrong?', 'Sum it up in one sentence']
        : ['Giải thích lại thật dễ hiểu', 'Cho ví dụ đời thường', 'Cho ví dụ code ngắn', 'Vì sao câu của mình sai?', 'Tóm lại một câu'];
    }

    function renderDiscussBox(sess, it, card, dPend) {
      const nextLabel = sess.i < sess.items.length - 1 ? 'Câu tiếp theo' + I('arrow-right') : I('trophy') + 'Kết thúc và xem tổng kết';
      const dBusy = !!(dPend && dPend.status === 'waiting');
      const dElapsed = dBusy ? Math.max(0, Math.round((Date.now() - (dPend.pending.startedAt || Date.now())) / 1000)) : 0;
      const dAlert = dPend && dPend.status === 'interrupted'
        ? `<div class="bubble err"><span>Lượt trả lời bàn luận bị ngắt khi tải lại trang.</span><button class="btn sm primary" data-act="discuss-retry">${I('rotate-ccw')}Hỏi lại AI</button></div>`
        : dPend && dPend.status === 'error'
          ? `<div class="bubble err"><span>${esc(dPend.error)}</span><button class="btn sm primary" data-act="discuss-retry">${I('rotate-ccw')}Hỏi lại AI</button></div>`
          : '';
      const msgs = it.discuss.map(m => m.role === 'user'
        ? `<div class="bubble me">${nl2br(m.text)}</div>`
        : `<div class="bubble ai"><div class="iv-md">${mdHtml(m.text)}</div>${m.follow_hint ? `<button class="discuss-hint" data-dhint="${esc(m.follow_hint)}">${I('lightbulb')}<span>${esc(m.follow_hint)}</span></button>` : ''}</div>`).join('');
      return `<div class="card card-pad discuss-box">
        <div class="discuss-head">
          <div><b>${I('message-square')}Bàn luận thêm · ${esc(card.concept)}</b><div class="small muted">Hỏi tự do về câu vừa rồi. AI bám đúng thẻ kiến thức để giải thích và gợi mở.</div></div>
          <button class="btn sm ghost" data-act="discuss-close">Thu gọn</button>
        </div>
        <div class="discuss-chips">${discussChipsFor(sess.lang).map(ch => `<button class="discuss-chip" data-dchip="${esc(ch)}" ${dBusy ? 'disabled' : ''}>${esc(ch)}</button>`).join('')}</div>
        <div class="discuss-chat">
          ${msgs || `<div class="small muted">Chọn một gợi ý nhanh ở trên hoặc gõ thắc mắc của bạn bên dưới.</div>`}
          ${dBusy ? `<div class="bubble ai thinking"><span class="dots"><i></i><i></i><i></i></span>Đang trả lời bàn luận… <span id="del">${dElapsed}</span>s</div>` : ''}
          ${dAlert}
        </div>
        <div class="discuss-input-row">
          <textarea class="input" id="dMsg" rows="2" placeholder="Hỏi thêm về câu này… (Ctrl+Enter để gửi)" ${dBusy ? 'disabled' : ''}>${esc(sess.discussDraft || '')}</textarea>
          <button class="btn primary" data-act="discuss-send" ${dBusy ? 'disabled' : ''}>${I('send')}Gửi</button>
        </div>
        <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn primary" data-act="next">${nextLabel}</button></div>
      </div>`;
    }

    function render() {
      const restored = C.ivRestoreSession(S.ivActive, resolveIvCard);
      if (!restored) {
        if (ivLive.viewRefresh === render) ivLive.viewRefresh = null;
        return viewInterview();
      }
      const sess = restored.active;
      const cards = restored.cards;
      const lvlCfg = C.interviewLevelConfig(sess.level);
      const it = sess.items[sess.i];
      const curCard = cards[sess.i];
      const pend = C.ivDetectPending(sess, { main: isIvMainLive(sess), discuss: isIvDiscussLive(sess, sess.i) });
      const mPend = pend.main;
      const dPend = pend.discuss;
      const mainWaiting = !!(mPend && mPend.status === 'waiting');
      const mainElapsed = mainWaiting ? Math.max(0, Math.round((Date.now() - (mPend.pending.startedAt || Date.now())) / 1000)) : 0;

      if (sess.track === PROJECT_TRACK) {
        sess.items.slice(0, sess.i + 1).forEach((x, qi) => {
          if (x.turns.length > 0) ensureProjectCode(cards[qi]);
        });
      }

      const bubbles = sess.items.slice(0, sess.i + 1).map((x, qi) => {
        const card = cards[qi];
        const isCurrent = qi === sess.i;
        const turnHtml = x.turns.map(t => {
          const stepTag = t.role === 'interviewer' && t.step ? `<div class="step-tag">Bậc ${t.step} · ${esc(C.interviewStepInfo(t.step).label)}</div>` : '';
          return `<div class="bubble ${t.role === 'interviewer' ? 'ai' : 'me'}">${stepTag}${t.feedback ? `<div class="fb iv-md">${mdHtml(t.feedback)}</div>` : ''}${t.text ? (t.role === 'interviewer' ? `<div class="iv-md">${mdHtml(t.text)}</div>` : `<div>${nl2br(t.text)}</div>`) : ''}</div>`;
        }).join('');
        const revHtml = x.review
          ? (isCurrent
            ? renderReviewCard(card, x.review, sess.lang, 'Nhận xét câu ' + (qi + 1))
            : `<details class="card card-pad res-sec"><summary><b>Nhận xét câu ${qi + 1}</b> · ${stars(x.review.score)}</summary>${renderReviewCard(card, x.review, sess.lang, 'Nhận xét câu ' + (qi + 1))}</details>`)
          : '';
        const codeText = sess.track === PROJECT_TRACK ? (ivLive.codeCache.get(card.id) || '') : '';
        return `<div class="qsep">Câu ${qi + 1} · ${esc(card.concept)}</div>${renderLadder(x.step, x.maxStep)}` +
          (codeText ? `<details class="code-peek"><summary>Xem đoạn code đang được hỏi</summary><pre><code>${esc(codeText)}</code></pre></details>` : '') +
          turnHtml + revHtml;
      }).join('');

      let statusBubble = '';
      if (mainWaiting) {
        statusBubble = `<div class="bubble ai thinking"><span class="dots"><i></i><i></i><i></i></span>${esc(ivPendingLabel(mPend.pending))} <span id="el">${mainElapsed}</span>s</div>`;
      } else if (mPend && mPend.status === 'interrupted') {
        statusBubble = `<div class="bubble err"><span>${esc(ivInterruptedLabel(mPend.pending))}</span><button class="btn sm primary" data-act="retry-pending">${I('rotate-ccw')}Hỏi lại AI</button></div>`;
      } else if (mPend && mPend.status === 'error') {
        statusBubble = `<div class="bubble err"><span>${esc(mPend.error)}</span><button class="btn sm primary" data-act="retry-pending">${I('rotate-ccw')}Hỏi lại AI</button></div>`;
      }

      let foot = '';
      if (!mPend) {
        if (it.state === 'answer') {
          const answeredOnce = it.turns.some(t => t.role === 'candidate');
          const stepInfo = C.interviewStepInfo(it.step);
          foot = `<div class="card card-pad composer"><textarea class="input" id="msg" rows="4" placeholder="${sess.mode === 'voice' ? 'Bấm micro rồi nói, chữ sẽ hiện ở đây. Sửa lại nếu cần.' : 'Trả lời như đang phỏng vấn thật… (Ctrl+Enter để gửi)'}">${esc(sess.draft || '')}</textarea><div class="row">${SR ? `<button class="btn ${rec ? 'danger' : ''}" data-act="mic">${I(rec ? 'square' : 'mic')}${rec ? 'Dừng ghi' : 'Nói'}</button>` : ''}<button class="btn primary" data-act="send">${I('send')}Gửi</button>${answeredOnce ? `<button class="btn ghost sm" data-act="finish-q">Chốt câu &amp; xem nhận xét</button>` : ''}<span class="small muted">Bậc ${it.step}/${it.maxStep}: ${esc(stepInfo.label)} · còn ${it.followupsLeft} lượt hỏi vặn</span></div></div>`;
        } else if (it.state === 'next') {
          if (it.discussing || dPend) foot = renderDiscussBox(sess, it, curCard, dPend);
          else {
            const nextLabel = sess.i < sess.items.length - 1 ? 'Câu tiếp theo' + I('arrow-right') : I('trophy') + 'Kết thúc và xem tổng kết';
            foot = `<div class="row center"><button class="btn" data-act="discuss">${I('message-square')}Bàn luận thêm${it.discuss.length ? ' (' + it.discuss.length + ')' : ''}</button><button class="btn primary" data-act="next">${nextLabel}</button></div>`;
          }
        }
      }

      view.innerHTML = page(`<div class="game-head"><button class="btn ghost sm" data-act="exit-iv">${I('chevron-left')}Tạm rời</button><b>${sess.review ? 'Ôn tập' : 'Phỏng vấn'} ${esc(trackName(sess.track))}</b>${sess.review ? '<span class="badge warn">Ôn tập</span>' : ''}<span class="badge soft">Mức ${esc(lvlCfg.label)}</span><span class="spacer"></span><span class="pill">Câu ${sess.i + 1}/${sess.items.length}</span></div>
        <div class="chat">${bubbles}${statusBubble}</div>${foot}`, 'interview');
      const dc = $('.discuss-chat');
      if (dc) dc.scrollTop = dc.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
      const ta = $('#dMsg') || $('#msg');
      if (ta && !ta.disabled && (it.discussing || sess.mode === 'type')) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    }

    every(1000, () => {
      if (!S.ivActive) return;
      if (isIvMainLive(S.ivActive) && ivLive.mainOp) {
        const el = document.getElementById('el');
        if (el) el.textContent = String(Math.max(0, Math.round((Date.now() - ivLive.mainOp.startedAt) / 1000)));
      }
      if (isIvDiscussLive(S.ivActive, S.ivActive.i) && ivLive.discussOp) {
        const del = document.getElementById('del');
        if (del) del.textContent = String(Math.max(0, Math.round((Date.now() - ivLive.discussOp.startedAt) / 1000)));
      }
    });

    ivLive.viewRefresh = render;
    ivLive.onCompleted = handleCompleted;
    onContentUpdated(knd => { if (knd === 'card') { render(); return true; } });

    async function toggleMic() {
      if (!S.ivActive) return;
      const ta = $('#msg');
      if (rec) {
        const r = rec; rec = null;
        const val = ta ? ta.value : (S.ivActive.draft || '');
        await r.stop();
        if (S.ivActive) { S.ivActive = C.ivSetDraft(S.ivActive, 'draft', val, Date.now()); save(); }
        return render();
      }
      const curVal = ta ? ta.value : (S.ivActive.draft || '');
      const base = curVal ? curVal.trim() + ' ' : '';
      rec = makeRecognizer(S.ivActive.lang === 'en' ? 'en-US' : 'vi-VN', t => {
        const nextVal = base + t;
        const el = $('#msg');
        if (el) el.value = nextVal;
        if (S.ivActive) { S.ivActive = C.ivSetDraft(S.ivActive, 'draft', nextVal, Date.now()); save(); }
      });
      if (rec) rec.start();
      render();
    }

    async function send() {
      if (!S.ivActive || isIvMainLive(S.ivActive)) return;
      const ta = $('#msg');
      const text = (ta ? ta.value : (S.ivActive.draft || '')).trim();
      if (!text) return toast('Trả lời vài câu đã nhé', 'bad');
      if (rec) { const r = rec; rec = null; await r.stop(); }
      const sid = S.ivActive.id;
      const qi = S.ivActive.i;
      S.ivActive = C.ivApplyCandidateAnswer(S.ivActive, qi, text, { forceDone: false }, Date.now());
      ivCallReply(sid, qi, false);
    }

    async function finishQuestionEarly() {
      if (!S.ivActive || isIvMainLive(S.ivActive)) return;
      if (rec) { const r = rec; rec = null; await r.stop(); }
      const sid = S.ivActive.id;
      const qi = S.ivActive.i;
      const text = S.ivActive.lang === 'en'
        ? '(I would like to wrap up this question and see the feedback.)'
        : '(Mình xin chốt câu này để xem nhận xét và đáp án mẫu.)';
      S.ivActive = C.ivApplyCandidateAnswer(S.ivActive, qi, text, { forceDone: true }, Date.now());
      ivCallReply(sid, qi, true);
    }

    function sendDiscuss(presetText, kind) {
      if (!S.ivActive) return;
      const qi = S.ivActive.i;
      const it = S.ivActive.items[qi];
      if (!it || it.state !== 'next' || isIvDiscussLive(S.ivActive, qi)) return;
      const ta = $('#dMsg');
      const text = (presetText !== undefined ? String(presetText) : (ta ? ta.value : (S.ivActive.discussDraft || ''))).trim();
      if (!text) return toast('Nhập câu hỏi bạn muốn bàn luận nhé', 'bad');
      const sid = S.ivActive.id;
      S.ivActive = C.ivAddDiscussUser(S.ivActive, qi, text, Date.now());
      if (kind !== 'hint') {
        const ghi = kind === 'chip' ? 'Chưa hiểu lời giải thích, đã bấm "' + text + '"' : text;
        S.concepts[it.cardId] = C.ivNoteQuestion(S.concepts[it.cardId], ghi, today());
      }
      ivCallDiscuss(sid, qi);
    }

    function retryPendingMain() {
      if (!S.ivActive || isIvMainLive(S.ivActive)) return;
      const pend = C.ivDetectPending(S.ivActive, { main: false, discuss: isIvDiscussLive(S.ivActive, S.ivActive.i) }).main;
      if (!pend || !pend.pending) return render();
      const p = pend.pending;
      const sid = S.ivActive.id;
      const pre = pend.errorCode === 'het_luot' ? api('/ai/retry', 'POST').catch(() => {}) : Promise.resolve();
      pre.then(() => {
        if (!S.ivActive || S.ivActive.id !== sid) return;
        if (p.type === 'ask') ivCallAsk(sid, p.qIndex);
        else if (p.type === 'reply') ivCallReply(sid, p.qIndex, !!p.forceDone);
        else if (p.type === 'summary') ivCallSummary(sid);
      });
    }

    function retryPendingDiscuss() {
      if (!S.ivActive) return;
      const qi = S.ivActive.i;
      if (isIvDiscussLive(S.ivActive, qi)) return;
      const dPend = C.ivDetectPending(S.ivActive, { main: isIvMainLive(S.ivActive), discuss: false }).discuss;
      const sid = S.ivActive.id;
      const pre = dPend && dPend.errorCode === 'het_luot' ? api('/ai/retry', 'POST').catch(() => {}) : Promise.resolve();
      pre.then(() => {
        if (!S.ivActive || S.ivActive.id !== sid) return;
        ivCallDiscuss(sid, qi);
      });
    }

    view.onclick = e => {
      const say = e.target.closest('[data-say]');
      if (say) return speak(say.dataset.say);
      const chip = e.target.closest('[data-dchip]');
      if (chip) return sendDiscuss(chip.dataset.dchip, 'chip');
      const hint = e.target.closest('[data-dhint]');
      if (hint) return sendDiscuss(hint.dataset.dhint, 'hint');
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'exit-iv') {
        syncDraftFromDom();
        save(true);
        if (location.hash !== '#/phong-van') location.hash = '#/phong-van';
        else route();
        return;
      }
      if (act === 'send') return send();
      if (act === 'finish-q') return finishQuestionEarly();
      if (act === 'mic') return toggleMic();
      if (act === 'retry-pending') return retryPendingMain();
      if (act === 'discuss') {
        if (!S.ivActive) return;
        S.ivActive = C.ivSetDiscussing(S.ivActive, S.ivActive.i, true, false, Date.now());
        save();
        return render();
      }
      if (act === 'discuss-close') {
        if (!S.ivActive) return;
        syncDraftFromDom();
        S.ivActive = C.ivSetDiscussing(S.ivActive, S.ivActive.i, false, false, Date.now());
        save();
        return render();
      }
      if (act === 'discuss-send') return sendDiscuss();
      if (act === 'discuss-retry') return retryPendingDiscuss();
      if (act === 'next') {
        if (!S.ivActive || isIvMainLive(S.ivActive)) return;
        const sid = S.ivActive.id;
        const adv = C.ivAdvanceQuestion(S.ivActive, Date.now());
        S.ivActive = adv.active;
        if (!adv.readyToSummarize) return ivCallAsk(sid, S.ivActive.i);
        return ivCallSummary(sid);
      }
    };
    view.oninput = e => {
      if (!S.ivActive) return;
      if (e.target.id === 'msg') {
        S.ivActive = C.ivSetDraft(S.ivActive, 'draft', e.target.value, Date.now());
        save();
      }
      if (e.target.id === 'dMsg') {
        S.ivActive = C.ivSetDraft(S.ivActive, 'discussDraft', e.target.value, Date.now());
        save();
      }
    };
    document.onkeydown = e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        if ($('#dMsg')) { e.preventDefault(); return sendDiscuss(); }
        if ($('#msg')) { e.preventDefault(); return send(); }
      }
    };

    render();
  }

  function renderSummary(sess, saved) {
    const r = sess.summary;
    const lvlLabel = sess.level ? ' · Mức ' + C.interviewLevelConfig(sess.level).label : '';
    const items = r.items.map((x, i) => {
      const it = sess.items[i] || {};
      const card = it.card || { concept: x.cardId, sources: [] };
      const rev = it.review || null;
      const score = Math.max(1, Math.min(5, Math.round(Number(x.score) || 1)));
      const isRealCard = card && card.id && card.track !== PROJECT_TRACK && (CARDS.cards || []).some(c => c && c.id === card.id);
      return `<div class="card card-pad res-sec">
        <div class="row"><b>Câu ${i + 1} · ${esc(card.concept)}</b><span class="spacer"></span>${stars(score)}${isRealCard ? `<button type="button" class="btn sm ghost" data-outdated="card" data-oid="${esc(card.id)}" title="Sửa thẻ kiến thức này nếu lỗi thời">${I('pen-line')}Báo lỗi thời</button>` : ''}</div>
        <div class="iv-md"><b>Làm tốt:</b> ${mdHtml(x.good)}</div>
        <div class="iv-md"><b>Còn thiếu / sai:</b> ${mdHtml(x.missing)}</div>
        ${rev && rev.example ? `<div class="iv-rev-block iv-example"><div class="small muted"><b>${I('lightbulb')}Dễ hình dung</b></div><div class="iv-md">${mdHtml(rev.example)}</div></div>` : ''}
        ${rev && rev.rewrite ? `<div class="iv-rev-block"><div class="small muted"><b>Câu của bạn viết lại cho đúng</b></div><div class="iv-rewrite iv-md">${mdHtml(rev.rewrite)}</div></div>` : ''}
        <details><summary>Câu trả lời mẫu</summary><div class="model iv-md">${mdHtml(x.model_answer)}</div>${rev && rev.code ? `<div class="iv-md" style="margin-top:8px">${mdHtml(rev.code)}</div>` : ''}</details>
        ${saved && rev ? `<details><summary>Nhận xét ngay sau câu (${rev.score}/5)</summary><div class="iv-saved-rev iv-md"><p><b>Đúng:</b></p>${mdHtml(rev.good)}<p><b>Cần sửa:</b></p>${mdHtml(rev.missing)}<p><b>Nói thế này khi phỏng vấn:</b></p>${mdHtml(rev.model_answer)}</div></details>` : ''}
        ${saved && it.turns ? `<details><summary>Xem lại cuộc hỏi đáp</summary>${it.turns.map(t => `<div class="bubble ${t.role === 'interviewer' ? 'ai' : 'me'}">${t.feedback ? `<div class="fb iv-md">${mdHtml(t.feedback)}</div>` : ''}${t.text ? (t.role === 'interviewer' ? `<div class="iv-md">${mdHtml(t.text)}</div>` : nl2br(t.text)) : ''}</div>`).join('')}</details>` : ''}
        ${saved && it.discuss && it.discuss.length ? `<details><summary>Xem lại phần bàn luận (${it.discuss.length} tin nhắn)</summary>${it.discuss.map(m => m.role === 'user' ? `<div class="bubble me">${nl2br(m.text)}</div>` : `<div class="bubble ai iv-md">${mdHtml(m.text)}</div>`).join('')}</details>` : ''}
        ${(card.sources || []).length ? `<div class="small muted src">Nguồn để đối chiếu: ${card.sources.map(s => `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.replace(/^https?:\/\//, '').slice(0, 60))}</a>`).join(' · ')}</div>` : ''}
      </div>`;
    }).join('');
    view.innerHTML = page(`${head('Tổng kết buổi phỏng vấn', esc(r.overall), esc(trackName(sess.track) + lvlLabel))}${items}<div class="row" style="margin-top:12px"><button class="btn primary" data-act="again">${I('rotate-ccw')}Phỏng vấn tiếp</button><button class="btn ghost" data-act="report">${I('flag')}Báo sai</button><a class="btn" href="#/">Về Hôm nay</a></div>`);
  }

  function renderAbandonedInterview(p) {
    const lvlLabel = p.level ? ' · Mức ' + C.interviewLevelConfig(p.level).label : '';
    const items = (p.items || []).map((x, qi) => {
      const card = resolveIvCard(x.cardId, x.concept);
      const turns = Array.isArray(x.turns) ? x.turns : [];
      const discuss = Array.isArray(x.discuss) ? x.discuss : [];
      const badge = x.review
        ? stars(Math.max(1, Math.min(5, Math.round(Number(x.review.score) || 3))))
        : (turns.length ? '<span class="badge soft">Chưa chốt câu</span>' : '<span class="badge">Chưa hỏi</span>');
      const chatHtml = turns.length
        ? `<div class="chat" style="margin-top:10px;margin-bottom:8px">${turns.map(t => {
          const stepTag = t.role === 'interviewer' && t.step ? `<div class="step-tag">Bậc ${t.step} · ${esc(C.interviewStepInfo(t.step).label)}</div>` : '';
          return `<div class="bubble ${t.role === 'interviewer' ? 'ai' : 'me'}">${stepTag}${t.feedback ? `<div class="fb iv-md">${mdHtml(t.feedback)}</div>` : ''}${t.text ? (t.role === 'interviewer' ? `<div class="iv-md">${mdHtml(t.text)}</div>` : `<div>${nl2br(t.text)}</div>`) : ''}</div>`;
        }).join('')}</div>`
        : '<p class="small muted" style="margin:8px 0 0">Câu này chưa được hỏi trước khi bỏ buổi.</p>';
      const revHtml = x.review ? renderReviewCard(card, x.review, p.lang || 'vi', 'Nhận xét câu ' + (qi + 1)) : '';
      const discHtml = discuss.length
        ? `<details open><summary>Bàn luận thêm (${discuss.length} tin nhắn)</summary><div class="chat" style="margin-top:8px;margin-bottom:4px">${discuss.map(m => m.role === 'user' ? `<div class="bubble me">${nl2br(m.text)}</div>` : `<div class="bubble ai iv-md">${mdHtml(m.text)}</div>`).join('')}</div></details>`
        : '';
      const srcHtml = !x.review && (card.sources || []).length
        ? `<div class="small muted src">Nguồn để đối chiếu: ${card.sources.map(s => `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.replace(/^https?:\/\//, '').slice(0, 60))}</a>`).join(' · ')}</div>`
        : '';
      return `<div class="card card-pad res-sec">
        <div class="row"><b>Câu ${qi + 1} · ${esc(card.concept)}</b><span class="spacer"></span>${badge}</div>
        ${chatHtml}${revHtml}${discHtml}${srcHtml}
      </div>`;
    }).join('');
    view.innerHTML = page(`${head('Xem lại buổi phỏng vấn (bỏ dở)', 'Bắt đầu lúc ' + fmtDate(p.t) + (p.abandonedAt ? ' · bỏ dở lúc ' + fmtDate(p.abandonedAt) : '') + '. Hội thoại vẫn được giữ lại để bạn ôn tập.', esc(trackName(p.track) + lvlLabel))}
      ${items || '<div class="card card-pad empty">Buổi này chưa có hội thoại nào.</div>'}
      <div class="row" style="margin-top:14px"><button class="btn primary" data-act="again">${I('play')}Bắt đầu buổi mới</button><a class="btn" href="#/lich-su">Về Lịch sử</a><a class="btn ghost" href="#/">Về Hôm nay</a></div>`);
  }

  function showSavedInterview(p) {
    document.onkeydown = null;
    view.oninput = null;
    function paintSaved() {
      if (p.status === 'abandoned' || !p.summary) {
        renderAbandonedInterview(p);
      } else {
        const sess = {
          track: p.track, level: p.level || null, lang: p.lang || 'vi', summary: p.summary,
          items: p.items.map(x => ({
            card: resolveIvCard(x.cardId, x.concept),
            turns: x.turns || [],
            step: x.step || null,
            review: x.review || null,
            discuss: x.discuss || [],
          })),
        };
        renderSummary(sess, true);
      }
    }
    paintSaved();
    view.onclick = e => {
      const say = e.target.closest('[data-say]');
      if (say) return speak(say.dataset.say);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'again') { if (location.hash === '#/phong-van') route(); else location.hash = '#/phong-van'; }
      if (b.dataset.act === 'report') report({ kind: 'interview', saved: p.id, summary: p.summary });
    };
    onContentUpdated(knd => {
      if (knd === 'card') { paintSaved(); return true; }
    });
  }

  // ================= DSA NỘP CODE (Mục 6 & Đợt G: C++ mặc định) =================
  const CPP_INSTALL_CMD = 'winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT';
  function dsaLangLabel(l) {
    if (l === 'cpp') return 'C++17';
    if (l === 'python') return 'Python';
    return 'JavaScript';
  }
  function dsaCppSignature(prob) {
    if (!prob || !prob.cpp || !Array.isArray(prob.cpp.params) || !prob.cpp.return) {
      return (prob ? prob.fn : '') + '(' + ((prob && prob.params) || []).join(', ') + ')';
    }
    const ps = (prob.params || []).map((nm, i) => C.dsaCppParamDecl(prob.cpp.params[i] || 'int', nm));
    return C.dsaNormalizeCppType(prob.cpp.return) + ' ' + prob.fn + '(' + ps.join(', ') + ')';
  }
  function renderGppInstallGuide(opts) {
    const o = opts || {};
    const cmd = o.installCommand || CPP_INSTALL_CMD;
    return `<div class="dsa-gpp-guide">
      <div class="row" style="gap:8px;align-items:flex-start">
        ${I('circle-alert')}
        <div style="flex:1;min-width:0">
          <b>Chưa tìm thấy trình biên dịch C++ (g++) trên máy</b>
          <p class="small" style="margin:4px 0 8px">Trạm học đã tự tìm theo thứ tự: <i>Đường dẫn g++</i> trong Cài đặt, <code>PATH</code>, MSYS2 (<code>C:\\msys64\\ucrt64</code> / <code>mingw64</code>) và WinLibs nhưng chưa thấy <code>g++</code>. Hãy mở PowerShell/Terminal rồi chạy lệnh sau để cài WinLibs (không tự cài):</p>
          <div class="dsa-gpp-cmd">
            <code>${esc(cmd)}</code>
            <button type="button" class="btn sm" data-copy-cmd="${esc(cmd)}">Sao chép lệnh</button>
          </div>
          <p class="small muted" style="margin:8px 0 0">Sau khi cài xong, <b>đóng và mở lại terminal rồi khởi động lại Trạm học</b> (hoặc dán đường dẫn <code>g++.exe</code> vào mục <b>Đường dẫn g++</b> trong Cài đặt). Trong lúc chờ, bạn vẫn có thể chuyển sang JavaScript hoặc Python.</p>
          ${o.showSettingsLink ? `<div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-act="recheck-gpp" ${o.checking ? 'disabled' : ''}>${I('rotate-ccw')}${o.checking ? 'Đang kiểm tra…' : 'Kiểm tra lại g++'}</button><a class="btn sm ghost" href="#/cai-dat">${I('settings-2')}Mở Cài đặt</a></div>` : ''}
        </div>
      </div>
    </div>`;
  }
  function copyTextToClipboard(text, okMsg) {
    if (navigator.clipboard && text) {
      navigator.clipboard.writeText(text).then(() => toast(okMsg || 'Đã sao chép!', 'ok')).catch(() => toast('Không sao chép tự động được, bạn bôi đen và Ctrl+C nhé', 'bad'));
    } else {
      toast('Bạn bôi đen lệnh rồi bấm Ctrl+C để sao chép nhé');
    }
  }
  function dsaProblemFor(id) {
    return (DSA.problems || []).find(p => p && p.id === id) || null;
  }
  function dsaEntry(id) {
    S.dsa = S.dsa || {};
    if (!S.dsa[id] || typeof S.dsa[id] !== 'object') {
      S.dsa[id] = { solved: false, attempts: 0, failStreak: 0, lastVerdict: '', lastAt: 0, lang: 'cpp', code: {}, hintsOpen: 0, review: null, solvedLangs: [] };
    }
    if (!S.dsa[id].code || typeof S.dsa[id].code !== 'object') S.dsa[id].code = {};
    if (!Array.isArray(S.dsa[id].solvedLangs)) S.dsa[id].solvedLangs = [];
    return S.dsa[id];
  }
  function dsaDiffBadge(diff) {
    return diff === 'medium'
      ? '<span class="badge warn">Medium</span>'
      : '<span class="badge ok">Easy</span>';
  }
  function dsaVerdictBadge(verdict) {
    if (!verdict) return '';
    if (verdict === 'Accepted') return '<span class="badge ok">Accepted</span>';
    if (verdict === 'Time Limit') return '<span class="badge warn">Time Limit</span>';
    return `<span class="badge bad">${esc(verdict)}</span>`;
  }
  function formatDsaText(text) {
    return String(text || '')
      .split(/\n\s*\n/)
      .map(para => {
        let html = esc(para.trim());
        html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
        html = html.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
        html = html.replace(/\n/g, '<br>');
        return '<p>' + html + '</p>';
      })
      .join('');
  }
  function formatDsaArgs(params, args) {
    const pList = Array.isArray(params) ? params : [];
    const aList = Array.isArray(args) ? args : [];
    return aList.map((val, i) => (pList[i] ? pList[i] + ' = ' : '') + C.dsaFormatValue(val, 220)).join(', ');
  }
  function dsaErrorTitle(verdict, errText, testIndex) {
    if (typeof testIndex === 'number') {
      if (verdict === 'TLE' || verdict === 'Time Limit') return 'Quá thời gian ở test #' + (testIndex + 1);
      return 'Lỗi khi chạy test #' + (testIndex + 1);
    }
    if (verdict === 'Compile Error') return 'Lỗi biên dịch';
    if (verdict === 'Time Limit') return 'Quá thời gian';
    const msg = String(errText || '');
    if (/Segmentation Fault|Stack Overflow|Aborted|thoát với mã lỗi|tín hiệu|DLL/i.test(msg)) return 'Chương trình gặp sự cố khi chạy (Crash)';
    if (/Không tìm thấy|Không khởi chạy|Không chạy được|Không gọi được/i.test(msg)) return 'Không chạy được chương trình';
    return 'Lỗi khi chạy chương trình';
  }
  function formatDsaDiffValue(val, diff, side) {
    const raw = C.dsaFormatValue(val, 400);
    if (!diff || diff.kind === 'equal') return esc(raw);
    const cls = side === 'expected' ? 'dsa-diff-mark expected' : 'dsa-diff-mark actual';
    if (diff.kind === 'primitive' || diff.kind === 'null' || diff.kind === 'type' || diff.kind === 'object') {
      return `<mark class="${cls}">${esc(raw)}</mark>`;
    }
    if (diff.kind === 'string' && typeof val === 'string' && val.length <= 360) {
      if (val === '') return `<mark class="${cls}">&quot;&quot;</mark>`;
      const ci = Math.max(0, Number(diff.charIndex) || 0);
      const minL = Math.min(diff.expectedLen || 0, diff.actualLen || 0);
      if (ci < val.length) {
        const hiLen = (diff.expectedLen !== diff.actualLen && ci >= minL) ? (val.length - ci) : 1;
        return '&quot;' + esc(val.slice(0, ci)) + `<mark class="${cls}">${esc(val.slice(ci, ci + hiLen))}</mark>` + esc(val.slice(ci + hiLen)) + '&quot;';
      }
      return '&quot;' + esc(val) + `<mark class="${cls}" title="Thiếu ký tự từ vị trí này">…</mark>` + '&quot;';
    }
    if ((diff.kind === 'array-elem' || diff.kind === 'array-len') && Array.isArray(val) && raw.length <= 400) {
      const path = Array.isArray(diff.path) ? diff.path : [];
      const renderNode = (node, depth) => {
        if (depth === path.length) {
          if (diff.kind === 'array-len' && Array.isArray(node)) {
            const minL = Math.min(diff.expectedLen || 0, diff.actualLen || 0);
            if (!node.length) return `<mark class="${cls}">[]</mark>`;
            const parts = node.map((el, i) => {
              const s = esc(C.dsaFormatValue(el, 120));
              return i >= minL ? `<mark class="${cls}">${s}</mark>` : s;
            });
            if (node.length === minL) parts.push(`<mark class="${cls}" title="Thiếu phần tử">…</mark>`);
            return '[' + parts.join(', ') + ']';
          }
          return `<mark class="${cls}">${esc(C.dsaFormatValue(node, 160))}</mark>`;
        }
        if (Array.isArray(node)) {
          const idx = path[depth];
          return '[' + node.map((el, i) => (i === idx ? renderNode(el, depth + 1) : esc(C.dsaFormatValue(el, 120)))).join(', ') + ']';
        }
        return esc(C.dsaFormatValue(node, 160));
      };
      return renderNode(val, 0);
    }
    return esc(raw);
  }

  function viewDsaList() {
    const problems = DSA.problems || [];
    if (!problems.length) {
      view.innerHTML = page(`${head('DSA nộp code', 'Chưa tải được bộ đề DSA (data/dsa/problems.json).', 'Học')}<div class="card card-pad empty">Kiểm tra lại file <code>data/dsa/problems.json</code>.</div>`);
      return;
    }
    const stats = C.dsaStats(problems, S.dsa);
    const indexById = new Map(problems.map((p, idx) => [p.id, idx + 1]));
    const priList = ((S.studyPlan && S.studyPlan.dsaPriority) || []).filter(d => d && dsaProblemFor(d.id));
    const tagsTouched = stats.byTag.filter(t => t.solved > 0).length;
    const tagPct = stats.byTag.length ? Math.round((100 * tagsTouched) / stats.byTag.length) : 0;

    let query = '', difficulty = '', status = '', tag = '';

    function renderTagChips() {
      const box = $('#dsaTagChips');
      if (!box) return;
      box.innerHTML = stats.byTag.map(t => `
        <button class="dsa-tag-chip ${tag === t.id ? 'on' : ''} ${t.solved === t.total ? 'done' : ''}" data-dtag="${esc(t.id)}">
          <span>${esc(t.label)}</span>
          <b>${t.solved}/${t.total}</b>
        </button>`).join('');
    }

    function renderList() {
      const el = $('#dsaList');
      if (!el) return;
      const filtered = C.filterDsaProblems(problems, { query, difficulty, status, tag, dsaMap: S.dsa });
      const countEl = $('#dsaFoundCount');
      if (countEl) countEl.textContent = filtered.length + '/' + problems.length + ' bài';
      if (!filtered.length) {
        el.innerHTML = '<div class="empty">Không có bài nào khớp với bộ lọc hiện tại.</div>';
        return;
      }
      el.innerHTML = filtered.map(p => {
        const e = (S.dsa && S.dsa[p.id]) || null;
        const st = C.dsaProblemStatus(e);
        const stIcon = st === 'solved'
          ? `<span class="dsa-st solved" title="Đã giải">${I('circle-check-big')}</span>`
          : st === 'attempted'
            ? `<span class="dsa-st attempted" title="Đang làm">${I('clock')}</span>`
            : `<span class="dsa-st todo" title="Chưa làm"></span>`;
        const num = String(indexById.get(p.id) || 0).padStart(2, '0');
        const tagsHtml = (p.tags || []).map(tid => `<span class="badge soft">${esc(C.DSA_TAG_LABELS[tid] || tid)}</span>`).join(' ');
        const meta = e && e.attempts
          ? `${e.attempts} lượt nộp${e.lastVerdict ? ' · ' + e.lastVerdict : ''}`
          : 'Chưa nộp';
        return `<a class="list-row dsa-row" href="#/dsa/${encodeURIComponent(p.id)}">
          ${stIcon}
          <div class="title">
            <b><span class="dsa-num">#${num}</span> ${esc(p.title)}</b>
            <div class="dsa-row-tags">${tagsHtml} <span class="small muted hide-sm">· ${esc(meta)}</span></div>
          </div>
          ${dsaDiffBadge(p.difficulty)}
          <span class="chev">${I('chevron-right')}</span>
        </a>`;
      }).join('');
    }

    const priHtml = priList.length
      ? `<div class="section-title">${I('sparkles')}Bài cần củng cố (${priList.length})</div>
        <div class="card">${priList.map(d => {
          const p = dsaProblemFor(d.id);
          return `<a class="list-row dsa-row" href="#/dsa/${encodeURIComponent(p.id)}">
            <span class="dsa-st attempted">${I('circle-alert')}</span>
            <div class="title"><b>${esc(p.title)}</b><span>${esc(d.why_vi || 'Đã gặp khó ở bài này — thử làm lại sau khi xem review nhé.')}</span></div>
            ${dsaDiffBadge(p.difficulty)}
            <span class="chev">${I('chevron-right')}</span>
          </a>`;
        }).join('')}</div>`
      : '';

    const dsaReview = C.dsaReviewList(problems, S.dsa, today());
    const dsaReviewHtml = reviewSectionHtml({
      desc: 'Bài đã giải đến hạn ôn, bài giải chật vật (nhiều lần sai hoặc phải mở gợi ý) và bài nộp sai rồi bỏ dở. Ôn bài đã giải là làm một bài KHÁC cùng chủ đề (ưu tiên bài chưa làm), giải tốt thì bài gốc lên hộp, giãn ra 1 → 3 → 7 → 14 → 30 ngày.',
      empty: 'Chưa có bài nào cần ôn. Bài nộp sai rồi bỏ dở hoặc giải chật vật sẽ vào đây.',
      boxes: C.srsBoxCounts(problems.map(p => C.dsaSrsOf(S.dsa && S.dsa[p.id]))),
      items: dsaReview.map(x => ({
        // Bài đã giải: ôn bằng một bài KHÁC cùng chủ đề (chưa làm trước); không còn bài nào thì viết lại bài cũ từ đầu
        href: dsaReviewHref(x),
        title: x.problem.title,
        sub: x.reason === 'chua-xong' ? 'Đã nộp ' + (x.entry.attempts || 0) + ' lần, chưa Accepted' : 'Lần trước ' + x.srs.last + '/5 · ' + (x.srs.due <= today() ? 'đến hạn' : 'ôn lại ' + viDate(x.srs.due)),
        reason: x.reason, srs: x.srs,
      })),
    });
    view.innerHTML = page(`
      ${head('DSA nộp code', 'Bộ 40 bài Easy/Medium tự viết bằng tiếng Việt cho phỏng vấn thực tập. Mặc định nộp bằng C++17 (biên dịch g++ trên máy), kèm JavaScript (Web Worker) và Python, có gợi ý 3 nấc và AI review.', 'Đi làm Android / React Native')}
      ${renderTodayHereCard('dsa')}
      ${dsaReviewHtml}
      <div class="grid cols-3">
        <div class="card stat">
          <div class="k">${I('circle-check-big')}Đã giải</div>
          <div class="v">${stats.solved} <small>/ ${stats.total}</small></div>
          <div class="s">Easy ${stats.easySolved}/${stats.easyTotal} · Medium ${stats.mediumSolved}/${stats.mediumTotal}</div>
        </div>
        <div class="card stat">
          <div class="k">${I('send')}Lượt nộp</div>
          <div class="v">${stats.submissions}</div>
          <div class="s">${stats.attempted} bài đang làm · ${stats.todo} bài chưa mở</div>
        </div>
        <div class="card stat">
          <div class="k">${I('layers')}Chủ đề đã chạm</div>
          <div class="v">${tagsTouched} <small>/ ${stats.byTag.length}</small></div>
          <div class="progress thin" style="margin-top:8px"><i style="width:${tagPct}%"></i></div>
          <div class="s">Bấm thẻ chủ đề bên dưới để lọc nhanh</div>
        </div>
      </div>
      <div class="section-title">${I('code-xml')}Thống kê theo chủ đề</div>
      <div class="dsa-tag-grid" id="dsaTagChips"></div>
      ${priHtml}
      <div class="section-title">${I('list-checks')}Danh sách bài tập <span class="spacer"></span><span class="small muted" id="dsaFoundCount">${problems.length}/${problems.length} bài</span></div>
      <div class="card toolbar dsa-toolbar">
        <input class="input" id="dsaSearch" placeholder="Tìm theo tên bài, hàm, chủ đề…" style="flex:1;min-width:190px">
        <div class="seg" id="dsaDiffSeg">
          <button class="on" data-ddiff="">Tất cả</button>
          <button data-ddiff="easy">Easy</button>
          <button data-ddiff="medium">Medium</button>
        </div>
        <div class="seg" id="dsaStatSeg">
          <button class="on" data-dstat="">Mọi trạng thái</button>
          <button data-dstat="todo">Chưa làm</button>
          <button data-dstat="attempted">Đang làm</button>
          <button data-dstat="solved">Đã giải</button>
        </div>
        <div class="select">
          <select id="dsaTagSel">
            <option value="">Tất cả chủ đề (${stats.byTag.length})</option>
            ${stats.byTag.map(t => `<option value="${esc(t.id)}">${esc(t.label)} (${t.solved}/${t.total})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="card" id="dsaList"></div>`);

    renderTagChips();
    renderList();

    view.oninput = e => {
      if (e.target.id === 'dsaSearch') { query = e.target.value; renderList(); }
    };
    view.onchange = e => {
      if (e.target.id === 'dsaTagSel') { tag = e.target.value; renderTagChips(); renderList(); }
    };
    view.onclick = e => {
      const df = e.target.closest('[data-ddiff]');
      if (df) {
        difficulty = df.dataset.ddiff;
        $$('#dsaDiffSeg button').forEach(b => b.classList.toggle('on', b.dataset.ddiff === difficulty));
        return renderList();
      }
      const st = e.target.closest('[data-dstat]');
      if (st) {
        status = st.dataset.dstat;
        $$('#dsaStatSeg button').forEach(b => b.classList.toggle('on', b.dataset.dstat === status));
        return renderList();
      }
      const tg = e.target.closest('[data-dtag]');
      if (tg) {
        const clicked = tg.dataset.dtag;
        tag = tag === clicked ? '' : clicked;
        const sel = $('#dsaTagSel');
        if (sel) sel.value = tag;
        renderTagChips();
        return renderList();
      }
    };
  }

  function viewDsaProblem(id) {
    const problems = DSA.problems || [];
    const idx = problems.findIndex(p => p && p.id === id);
    if (idx < 0) {
      view.innerHTML = page(`${head('Không tìm thấy bài DSA', 'Bài toán này không có trong bộ đề.', 'DSA')}<div class="card card-pad"><a class="btn primary" href="#/dsa">Về danh sách DSA</a></div>`);
      return;
    }
    const prob = problems[idx];
    const prevProb = idx > 0 ? problems[idx - 1] : null;
    const nextProb = idx < problems.length - 1 ? problems[idx + 1] : null;
    const entry = dsaEntry(prob.id);
    // Ôn tập cho một bài khác cùng chủ đề (?on-cho=<bài gốc>): giải bài này thì bài gốc được ghi kết quả ôn
    const onCho = (() => { const id = routeQuery().get('on-cho'); return id && id !== prob.id && dsaProblemFor(id) ? id : ''; })();
    // Mở từ phần Ôn tập (?on=1): cất code cũ, viết lại từ đầu không nhìn bài cũ, đóng gợi ý
    if (routeQuery().get('on') === '1') {
      if (entry.solved && entry.code && Object.keys(entry.code).length) { entry.codeTruocOn = Object.assign({}, entry.code); entry.code = {}; }
      entry.hintsOpen = 0; entry.srsFails = 0; entry.srsHints = 0;
      save();
      toast('Ôn tập: viết lại bài này từ đầu, không nhìn code cũ nhé. Code cũ vẫn được cất lại.', 'ok');
      location.replace('#/dsa/' + encodeURIComponent(prob.id));
      return;
    }

    let lang = 'cpp';
    if (entry.lang === 'cpp') lang = 'cpp';
    else if ((entry.lang === 'js' || entry.lang === 'python') && (entry.attempts > 0 || (entry.code && typeof entry.code[entry.lang] === 'string' && entry.code[entry.lang].trim()))) {
      lang = entry.lang;
    }
    let cppStatus = null;
    let cppChecking = false;
    let running = false;
    let runMode = '';
    let lastRun = null;
    let selTestIdx = 0;
    let reviewBusy = false;
    let reviewErr = '';
    let reviewTimer = null;
    let activeWorker = null;
    let editor = null;
    let dead = false;

    function destroyEditor() {
      if (editor) {
        try { editor.destroy(); } catch (e) { /* bỏ qua */ }
        editor = null;
      }
    }

    onCleanup(() => {
      dead = true;
      destroyEditor();
      if (reviewTimer) { clearInterval(reviewTimer); reviewTimer = null; }
      if (activeWorker) { try { activeWorker.terminate(); } catch (e) { /* bỏ qua */ } activeWorker = null; }
    });

    const getCode = l => (entry.code && typeof entry.code[l] === 'string' ? entry.code[l] : C.dsaStarterCode(prob, l));
    const saveEditorCode = immediate => {
      const ta = $('#dsaCode');
      if (ta) entry.code[lang] = ta.value;
      entry.lang = lang;
      save(immediate);
    };

    function renderCppBanner() {
      const box = $('#dsaCppBanner');
      if (!box) return;
      if (lang === 'cpp' && cppStatus && !cppStatus.found) {
        box.innerHTML = renderGppInstallGuide({ showSettingsLink: true, checking: cppChecking, installCommand: cppStatus.installCommand });
      } else {
        box.innerHTML = '';
      }
    }

    async function checkCppCompiler(showToast) {
      cppChecking = true;
      renderCppBanner();
      try {
        const st = await api('/dsa/cpp-status');
        if (dead) return;
        cppStatus = st;
        cppChecking = false;
        renderCppBanner();
        renderRunBar();
        if (showToast) {
          toast(st.found ? 'Đã tìm thấy g++: ' + st.path : 'Vẫn chưa tìm thấy g++ trên máy', st.found ? 'ok' : 'bad');
        }
      } catch (e) {
        if (dead) return;
        cppChecking = false;
        renderCppBanner();
      }
    }

    const pTypes = (prob.types && Array.isArray(prob.types.params)) ? prob.types.params : [];
    const retType = (prob.types && prob.types.return) || 'raw';
    const usesList = pTypes.includes('list') || retType === 'list';
    const usesTree = pTypes.includes('tree') || retType === 'tree';

    function runJsInWorker(code, tests) {
      return new Promise(resolve => {
        if (activeWorker) { try { activeWorker.terminate(); } catch (e) { /* bỏ qua */ } activeWorker = null; }
        let settled = false;
        let worker;
        try {
          worker = new Worker('js/dsa-worker.js');
        } catch (e) {
          return resolve(C.dsaEvaluateRun({ error: 'Không khởi tạo được Web Worker: ' + e.message, totalMs: 0, results: [] }, tests, prob));
        }
        activeWorker = worker;
        const finish = out => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (activeWorker === worker) activeWorker = null;
          try { worker.terminate(); } catch (e) { /* bỏ qua */ }
          resolve(out);
        };
        const timer = setTimeout(() => {
          finish(C.dsaEvaluateRun({
            timedOut: true,
            totalMs: 2000,
            error: 'Quá giới hạn 2 giây trong Web Worker (Time Limit Exceeded). Kiểm tra xem code có vòng lặp vô hạn không nhé!',
            results: [],
          }, tests, prob));
        }, 2000);
        worker.onmessage = ev => finish(ev.data);
        worker.onerror = err => finish(C.dsaEvaluateRun({
          error: 'Lỗi chạy Web Worker: ' + (err && err.message ? err.message : 'Runtime Error'),
          totalMs: 0,
          results: [],
        }, tests, prob));
        worker.postMessage({
          problem: { id: prob.id, fn: prob.fn, params: prob.params, types: prob.types, compare: prob.compare },
          code,
          tests,
        });
      });
    }

    function renderHeadMeta() {
      const box = $('#dsaHeadMeta');
      if (!box) return;
      const st = C.dsaProblemStatus(entry);
      box.innerHTML = `${dsaDiffBadge(prob.difficulty)}
        ${st === 'solved' ? '<span class="badge ok">' + I('check') + 'Đã giải</span>' : st === 'attempted' ? '<span class="badge warn">Đang làm</span>' : ''}
        ${entry.attempts ? `<span class="small muted">${entry.attempts} lượt nộp</span>` : ''}`;
    }

    function renderHints() {
      const box = $('#dsaHintsBox');
      if (!box) return;
      const hints = Array.isArray(prob.hints) ? prob.hints : [];
      const opened = Math.max(0, Math.min(hints.length, Number(entry.hintsOpen) || 0));
      const labels = ['Nấc 1 · Hướng tiếp cận', 'Nấc 2 · Cấu trúc dữ liệu / Kỹ thuật', 'Nấc 3 · Các bước chi tiết'];
      const listHtml = hints.slice(0, opened).map((h, i) => `
        <div class="dsa-hint-item">
          <div class="dsa-hint-lbl">${I('lightbulb')}<b>${labels[i] || ('Gợi ý ' + (i + 1))}</b></div>
          <div>${esc(h)}</div>
        </div>`).join('');
      box.innerHTML = `
        <div class="row" style="margin-bottom:${opened ? '10px' : '0'}">
          <b>${I('lightbulb')}Gợi ý 3 nấc</b>
          <span class="small muted">(${opened}/${hints.length} đã mở)</span>
          <span class="spacer"></span>
          ${opened > 0 ? '<button class="btn sm ghost" data-act="hint-hide">Thu gọn</button>' : ''}
          ${opened < hints.length ? `<button class="btn sm" data-act="hint-more">Mở gợi ý nấc ${opened + 1}/${hints.length}</button>` : ''}
        </div>
        ${listHtml}`;
    }

    function renderRunBar() {
      const box = $('#dsaRunBar');
      if (!box) return;
      const hint = lang === 'cpp'
        ? (cppStatus && !cppStatus.found ? 'C++17 · chưa thấy g++' : 'C++17 · g++ -O2 · biên dịch 20s / chạy 5s')
        : (lang === 'python' ? 'Python · server · tối đa 5s' : 'JS · Web Worker · tối đa 2s');
      box.innerHTML = `
        <button class="btn" data-act="run-sample" ${running ? 'disabled' : ''}>${I('play')}${running && runMode === 'sample' ? 'Đang chạy…' : 'Chạy (test ví dụ)'}</button>
        <button class="btn primary" data-act="run-submit" ${running ? 'disabled' : ''}>${I('send')}${running && runMode === 'submit' ? 'Đang chấm…' : 'Nộp bài (' + prob.tests.length + ' test)'}</button>
        <span class="spacer"></span>
        <span class="small muted">${hint}</span>`;
    }

    function renderLangBar() {
      $$('#dsaLangSeg button[data-dlang]').forEach(b => b.classList.toggle('on', b.dataset.dlang === lang));
      const sigEl = $('#dsaSigCode');
      if (sigEl) {
        sigEl.textContent = lang === 'cpp'
          ? dsaCppSignature(prob)
          : (prob.fn + '(' + (prob.params || []).join(', ') + ')');
      }
      const note = $('#dsaLangNote');
      if (note) {
        if (lang === 'cpp') {
          note.textContent = 'Biên dịch một lần bằng g++ -std=c++17 -O2 (timeout 20s) và chạy toàn bộ test (timeout 5s). Viết trong class Solution (giữ nguyên tên hàm ' + prob.fn + ') · Tab chèn 2 dấu cách · Ctrl+Enter Chạy · Ctrl+Shift+Enter Nộp.';
        } else if (lang === 'python') {
          note.textContent = 'Chạy trong thư mục tạm trên server bằng Python (giới hạn 5 giây). Dùng tên hàm ' + prob.fn + (C.dsaCamelToSnake(prob.fn) !== prob.fn ? ' hoặc ' + C.dsaCamelToSnake(prob.fn) : '') + ' · Tab chèn 2 dấu cách · Ctrl+Enter Chạy · Ctrl+Shift+Enter Nộp.';
        } else {
          note.textContent = 'Chạy ngay trong Web Worker ở trình duyệt (giới hạn 2 giây). Tab chèn 2 dấu cách · Ctrl+Enter Chạy · Ctrl+Shift+Enter Nộp.';
        }
      }
      renderCppBanner();
      renderRunBar();
    }

    function renderResults() {
      const box = $('#dsaResultsBox');
      if (!box) return;
      if (running) {
        const busyText = lang === 'cpp'
          ? (runMode === 'submit' ? 'Đang biên dịch C++17 và chấm toàn bộ ' + prob.tests.length + ' test…' : 'Đang biên dịch C++17 và chạy các test ví dụ…')
          : (runMode === 'submit' ? 'Đang chấm toàn bộ ' + prob.tests.length + ' test…' : 'Đang chạy các test ví dụ…');
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>${busyText}</p></div>`;
        return;
      }
      if (!lastRun) {
        box.innerHTML = `<div class="card card-pad small muted">Bấm <b>Chạy</b> để thử nhanh với các test ví dụ, hoặc bấm <b>Nộp bài</b> để chấm toàn bộ ${prob.tests.length} test (gồm test biên).</div>`;
        return;
      }
      const r = lastRun;
      if (r.compilerMissing) {
        box.innerHTML = `<div class="card card-pad dsa-res-card">
          <div class="dsa-verdict-bar warn">
            ${I('circle-alert', 'i-lg')}
            <div>
              <b>Chưa tìm thấy g++</b>
              <div class="small">Cần cài trình biên dịch C++ để chạy &amp; chấm code C++ trên máy.</div>
            </div>
          </div>
          ${renderGppInstallGuide({ showSettingsLink: true, checking: cppChecking, installCommand: r.installCommand })}
        </div>`;
        return;
      }
      const vCls = r.verdict === 'Accepted' ? 'ok' : r.verdict === 'Time Limit' ? 'warn' : 'bad';
      const vIcon = r.verdict === 'Accepted' ? 'circle-check-big' : r.verdict === 'Time Limit' ? 'clock' : 'circle-x';
      const results = Array.isArray(r.results) ? r.results : [];
      if (selTestIdx >= results.length) selTestIdx = 0;

      const tabsHtml = results.length
        ? `<div class="dsa-test-tabs">${results.map((tc, i) => {
          const cls = tc.passed ? 'ok' : tc.status === 'TLE' ? 'warn' : 'bad';
          return `<button class="dsa-tc-tab ${cls} ${i === selTestIdx ? 'on' : ''}" data-tc="${i}">${tc.passed ? I('check') : I('x')}<span>Test ${i + 1}</span></button>`;
        }).join('')}</div>`
        : '';

      let detailHtml = '';
      if (results.length && results[selTestIdx]) {
        const cur = results[selTestIdx];
        const statusText = cur.passed ? 'Đạt' : cur.status === 'RE' ? 'Runtime Error' : cur.status === 'TLE' ? 'Time Limit' : 'Sai kết quả';
        const statusCls = cur.passed ? 'ok' : cur.status === 'TLE' ? 'warn' : 'bad';
        const waDiff = (!cur.passed && !cur.error) ? C.dsaDiffDetail(cur.expected, cur.actual) : null;
        detailHtml = `<div class="dsa-tc-detail">
          <div class="row" style="margin-bottom:8px">
            <b>Test #${cur.index + 1}${cur.sample ? ' (ví dụ)' : ' (kiểm thử)'}</b>
            <span class="badge ${statusCls}">${statusText}</span>
            <span class="spacer"></span>
            <span class="small muted">${cur.ms} ms</span>
          </div>
          <div class="dsa-kv"><span>Đầu vào</span><code>${esc(formatDsaArgs(prob.params, cur.input))}</code></div>
          ${waDiff && waDiff.hint ? `<div class="dsa-diff-hint">${I('circle-alert')}<span>${esc(waDiff.hint)}</span></div>` : ''}
          ${cur.error
            ? `<div class="dsa-kv"><span>Mong đợi</span><code>${esc(C.dsaFormatValue(cur.expected, 400))}</code></div>
               <div class="dsa-err-box ${cur.status === 'TLE' ? 'warn' : ''}">
                 <div class="dsa-err-title">${I(cur.status === 'TLE' ? 'clock' : 'circle-alert')}<b>${esc(dsaErrorTitle(cur.status, cur.error, cur.index))}</b></div>
                 <pre class="dsa-err-pre">${esc(cur.error)}</pre>
               </div>`
            : `<div class="dsa-kv"><span>Mong đợi</span><code>${waDiff ? formatDsaDiffValue(cur.expected, waDiff, 'expected') : esc(C.dsaFormatValue(cur.expected, 400))}</code></div>
               <div class="dsa-kv ${cur.passed ? 'ok' : 'bad'}"><span>Nhận được</span><code>${waDiff ? formatDsaDiffValue(cur.actual, waDiff, 'actual') : esc(C.dsaFormatValue(cur.actual, 400))}</code></div>`}
          ${cur.stdout ? `<div class="dsa-kv"><span>Console / Print / cout</span><pre class="dsa-stdout-pre">${esc(cur.stdout)}</pre></div>` : ''}
        </div>`;
      }

      const compileMeta = (r.lang === 'cpp' && typeof r.compileMs === 'number' && r.verdict !== 'Compile Error')
        ? ` · biên dịch ${r.compileMs} ms`
        : '';
      const subMeta = r.verdict === 'Compile Error'
        ? `${r.mode === 'submit' ? 'Nộp bài' : 'Chạy thử'} · ${dsaLangLabel(r.lang)}${typeof r.compileMs === 'number' ? ' · ' + r.compileMs + ' ms' : ''}`
        : `${r.mode === 'submit' ? 'Nộp bài' : 'Chạy thử'} · ${r.passed}/${r.total} test đạt · ${r.totalMs} ms${compileMeta} · ${dsaLangLabel(r.lang)}`;

      const topErrBox = r.error
        ? `<div class="dsa-err-box ${r.verdict === 'Time Limit' ? 'warn' : ''}">
            <div class="dsa-err-title">${I(r.verdict === 'Time Limit' ? 'clock' : 'circle-alert')}<b>${esc(dsaErrorTitle(r.verdict, r.error))}</b></div>
            <pre class="dsa-err-pre">${esc(r.error)}</pre>
          </div>`
        : '';

      box.innerHTML = `<div class="card card-pad dsa-res-card">
        <div class="dsa-verdict-bar ${vCls}">
          ${I(vIcon, 'i-lg')}
          <div>
            <b>${esc(r.verdict)}</b>
            <div class="small">${subMeta}</div>
          </div>
          <span class="spacer"></span>
          ${r.mode === 'submit' && r.verdict !== 'Accepted' && entry.failStreak > 0 && entry.failStreak < 3 ? `<span class="badge soft">Sai liên tiếp ${entry.failStreak}/3</span>` : ''}
        </div>
        ${topErrBox}
        ${tabsHtml}
        ${detailHtml}
      </div>`;
    }

    function renderReview() {
      const box = $('#dsaReviewBox');
      if (!box) return;
      if (reviewBusy) {
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>Neon đang review code của bạn… <b id="dsaRevEl">0</b> giây</p><p class="small muted">Phân tích độ phức tạp, chất lượng code, cách tối ưu và 2 câu hỏi vặn kiểu phỏng vấn, sau đó tự cập nhật kế hoạch ôn.</p></div>`;
        return;
      }
      if (reviewErr) {
        box.innerHTML = `<div class="card card-pad"><div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}Chưa review được code</div><p>${esc(reviewErr)}</p></div><div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="review-now">${I('rotate-ccw')}Thử lại</button></div></div>`;
        return;
      }
      const rv = entry.review;
      const canManualReview = entry.solved || (entry.failStreak || 0) >= 3 || (entry.attempts || 0) >= 3;
      if (!rv) {
        box.innerHTML = `<div class="card card-pad">
          <div class="row">
            <div style="flex:1;min-width:200px">
              <b>${I('sparkles')}AI Review (Neon)</b>
              <div class="small muted" style="margin-top:3px">Sau khi bạn nộp đạt <b>Accepted</b> hoặc nộp sai <b>3 lần</b>, Neon sẽ tự động phân tích độ phức tạp, chất lượng code, cách tốt hơn và hỏi vặn 2 câu phỏng vấn.</div>
            </div>
            ${canManualReview ? `<button class="btn sm primary" data-act="review-now">${I('sparkles')}Nhờ Neon review</button>` : ''}
          </div>
        </div>`;
        return;
      }
      const reasonBadge = rv.reason === 'wrong_3'
        ? '<span class="badge warn">Gỡ vướng sau 3 lần sai</span>'
        : '<span class="badge ok">Review sau Accepted</span>';
      box.innerHTML = `<div class="card card-pad dsa-review-card">
        <div class="row">
          <b>${I('sparkles')}AI Review · Neon</b>
          ${reasonBadge}
          <span class="badge soft">${dsaLangLabel(rv.lang)}</span>
          <span class="spacer"></span>
          ${rv.t ? `<span class="small muted">${fmtDate(rv.t)}</span>` : ''}
        </div>
        <p class="dsa-rev-summary">${nl2br(rv.summary_vi)}</p>
        <div class="grid cols-2 dsa-cx-grid">
          <div class="dsa-cx-box"><span>Độ phức tạp thời gian</span><b>${esc(rv.time_complexity)}</b></div>
          <div class="dsa-cx-box"><span>Độ phức tạp bộ nhớ</span><b>${esc(rv.space_complexity)}</b></div>
        </div>
        ${rv.complexity_note_vi ? `<div class="small muted">${esc(rv.complexity_note_vi)}</div>` : ''}
        <div class="dsa-rev-sec">
          <div class="res-title">Chất lượng code &amp; biên</div>
          <ul class="dsa-rev-list">${(rv.code_quality_vi || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
        <div class="dsa-rev-sec">
          <div class="res-title">Cách tốt hơn / Tối ưu</div>
          <div class="directions" style="margin-bottom:0">${nl2br(rv.better_approach_vi)}</div>
        </div>
        <div class="dsa-rev-sec">
          <div class="res-title">Câu hỏi vặn kiểu phỏng vấn</div>
          <div class="dsa-iq-list">${(rv.interview_questions || []).map((q, i) => `
            <div class="dsa-iq-item">
              <div><b>Câu ${i + 1}:</b> ${esc(q.q_vi)}</div>
              ${q.hint_vi ? `<details style="margin-top:6px"><summary>Gợi ý hướng trả lời</summary><div class="small muted" style="margin-top:4px">${esc(q.hint_vi)}</div></details>` : ''}
            </div>`).join('')}</div>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="btn sm" data-act="review-now">${I('rotate-ccw')}Review bản code hiện tại</button>
          <button class="btn sm ghost" data-act="report-review">${I('flag')}Báo sai</button>
        </div>
      </div>`;
    }

    async function requestDsaReview(reason, runRes) {
      if (reviewBusy) return;
      saveEditorCode(false);
      const code = getCode(lang);
      const resObj = runRes || lastRun || { verdict: entry.lastVerdict || (entry.solved ? 'Accepted' : 'Wrong Answer'), passed: 0, total: prob.tests.length, results: [] };
      const firstFail = (resObj.results || []).find(x => !x.passed);
      const failedSample = firstFail
        ? { input: firstFail.input, expected: firstFail.expected, actual: firstFail.actual, error: firstFail.error || '' }
        : (resObj.error ? { error: resObj.error } : null);

      reviewBusy = true;
      reviewErr = '';
      renderReview();
      const t0 = Date.now();
      if (reviewTimer) clearInterval(reviewTimer);
      reviewTimer = setInterval(() => {
        const el = $('#dsaRevEl');
        if (el) el.textContent = Math.round((Date.now() - t0) / 1000);
      }, 1000);

      try {
        const rv = await runAI('dsa_review', {
          problem: { id: prob.id, title: prob.title, difficulty: prob.difficulty, tags: prob.tags, fn: prob.fn, params: prob.params, cpp: prob.cpp, statement: prob.statement },
          lang,
          code,
          verdict: resObj.verdict,
          passed: resObj.passed,
          total: resObj.total,
          failedSample,
          triggerReason: reason,
        });
        if (reviewTimer) { clearInterval(reviewTimer); reviewTimer = null; }
        reviewBusy = false;
        entry.review = Object.assign({ t: Date.now(), lang, verdict: resObj.verdict, reason }, rv);
        if (reason === 'wrong_3' && !entry.solved) {
          const curP = (S.studyPlan && Array.isArray(S.studyPlan.dsaPriority)) ? S.studyPlan.dsaPriority.filter(x => x && x.id !== prob.id) : [];
          curP.unshift({ id: prob.id, title: prob.title, why_vi: rv.summary_vi, added: today(), updated: today(), count: 1 });
          S.studyPlan = Object.assign(C.blankStudyPlan(), S.studyPlan || {}, { dsaPriority: curP.slice(0, 20) });
        }
        save();
        if (!dead) renderReview();
        // Mục 8: đẩy kết quả review DSA sang Neon để điều chỉnh danh sách ôn (thẻ kiến thức DSA/JS + lời khuyên).
        triggerStudyPlanUpdate({
          source: 'DSA · ' + prob.title + ' (' + resObj.verdict + ')',
          kind: 'dsa',
          summary: rv.summary_vi || '',
          mistakes: {
            problemId: prob.id,
            title: prob.title,
            difficulty: prob.difficulty,
            tags: prob.tags,
            verdict: resObj.verdict,
            passed: resObj.passed,
            total: resObj.total,
            time_complexity: rv.time_complexity,
            space_complexity: rv.space_complexity,
            code_quality_vi: rv.code_quality_vi,
            better_approach_vi: rv.better_approach_vi,
            weak_concepts: rv.weak_concepts,
          },
          useGrammar: false,
          useCards: true,
        });
      } catch (e) {
        if (reviewTimer) { clearInterval(reviewTimer); reviewTimer = null; }
        reviewBusy = false;
        reviewErr = e.code === 'het_luot'
          ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.'
          : 'AI lỗi: ' + e.message;
        if (!dead) renderReview();
      }
    }

    async function executeCode(mode) {
      if (running) return;
      saveEditorCode(true);
      const code = getCode(lang);
      if (!code.trim()) return toast('Viết code trước khi chạy nhé!', 'bad');
      running = true;
      runMode = mode;
      renderRunBar();
      renderResults();

      const sampleTests = prob.tests.filter(tc => tc && tc.sample);
      const testsToRun = mode === 'sample' ? (sampleTests.length ? sampleTests : prob.tests.slice(0, 3)) : prob.tests;
      let res;
      try {
        if (lang === 'cpp' || lang === 'python') {
          res = await api('/dsa/run', 'POST', { problemId: prob.id, code, mode, lang });
        } else {
          const out = await runJsInWorker(code, testsToRun);
          res = Object.assign(out, { mode, lang: 'js' });
        }
      } catch (e) {
        res = Object.assign(
          C.dsaEvaluateRun({ error: e.message || 'Không gọi được runner', totalMs: 0, results: [] }, testsToRun, prob),
          { mode, lang }
        );
      }

      if (dead) return;
      running = false;
      lastRun = res;
      if (res.compilerMissing) {
        cppStatus = { found: false, installCommand: res.installCommand || CPP_INSTALL_CMD };
        renderCppBanner();
        renderRunBar();
        renderResults();
        return;
      }
      if (editor) {
        editor.setDiagnostics(C.dsaErrorDiagnostics(res, lang));
      }
      const failIdx = (res.results || []).findIndex(tc => !tc.passed);
      selTestIdx = failIdx >= 0 ? failIdx : 0;

      if (mode === 'submit') {
        // Xét trước khi cập nhật lượt nộp: bài này (hoặc bài gốc ?on-cho=) có đang là mục Ôn tập không
        const isReviewSolve = C.dsaCountsAsReview(entry, today()) || !!(onCho && C.dsaCountsAsReview(dsaEntry(onCho), today()));
        entry.attempts = (entry.attempts || 0) + 1;
        entry.lastVerdict = res.verdict;
        entry.lastAt = Date.now();
        if (res.verdict === 'Accepted') {
          const firstSolve = !entry.solved;
          entry.solved = true;
          entry.failStreak = 0;
          const qNow = C.dsaSolveQuality(entry.srsFails, entry.srsHints);
          Object.assign(entry, C.dsaRecordSolve(entry, today()));   // hộp ôn tập theo số lần sai và gợi ý
          if (onCho) { const pe = dsaEntry(onCho); Object.assign(pe, C.dsaRecordReviewFor(pe, qNow, today())); toast('Đã ghi kết quả ôn cho bài "' + dsaProblemFor(onCho).title + '"', 'ok'); }
          if (!entry.solvedLangs.includes(lang)) entry.solvedLangs.push(lang);
          if (S.studyPlan && Array.isArray(S.studyPlan.dsaPriority)) {
            S.studyPlan.dsaPriority = S.studyPlan.dsaPriority.filter(x => x && x.id !== prob.id);
          }
          if (firstSolve) {
            gain(prob.difficulty === 'medium' ? C.XP.dsa_medium : C.XP.dsa_easy, 'giải bài DSA: ' + prob.title);
            celebrate();
          } else {
            toast('Accepted! Đạt ' + res.passed + '/' + res.total + ' test.', 'ok');
          }
          // Bài mới tính vào bước DSA; giải lại bài cũ để ôn chỉ tính vào Ôn tập
          if (!isReviewSolve || firstSolve) progress('dsa', 1);
          if (isReviewSolve) progress('on_tap', 1);
          renderSidebar('dsa');
        } else {
          entry.failStreak = (entry.failStreak || 0) + 1;
          entry.srsFails = (Number(entry.srsFails) || 0) + 1;
          save();
        }
        renderHeadMeta();
        renderRunBar();
        renderResults();
        renderReview();

        const trig = C.dsaShouldTriggerReview(res.verdict, entry.failStreak);
        if (trig.trigger) {
          requestDsaReview(trig.reason, res);
        }
      } else {
        renderRunBar();
        renderResults();
      }
    }

    const structNoteHtml = (usesList || usesTree)
      ? `<div class="directions dsa-struct-note">${usesList ? '<div><b>ListNode:</b> <code>val</code>, <code>next</code> (C++: <code>struct ListNode { int val; ListNode* next; ... };</code>). Đã khai báo sẵn; đầu vào và kết quả tự chuyển đổi giữa mảng và <code>ListNode</code>.</div>' : ''}${usesTree ? '<div><b>TreeNode:</b> <code>val</code>, <code>left</code>, <code>right</code> (C++: <code>struct TreeNode { int val; TreeNode* left; TreeNode* right; ... };</code>). Đã khai báo sẵn; đầu vào và kết quả tự chuyển đổi giữa mảng level-order và <code>TreeNode</code>.</div>' : ''}</div>`
      : '';

    const examplesHtml = (prob.examples || []).map((ex, i) => `
      <div class="dsa-example">
        <div class="dsa-ex-lbl">Ví dụ ${i + 1}</div>
        <div><b>Đầu vào:</b> <code>${esc(ex.input)}</code></div>
        <div><b>Đầu ra:</b> <code>${esc(ex.output)}</code></div>
        ${ex.explain ? `<div class="small muted"><b>Giải thích:</b> ${esc(ex.explain)}</div>` : ''}
      </div>`).join('');

    const numStr = String(idx + 1).padStart(2, '0');
    const onChoHtml = onCho ? `<div class="card card-pad review-note">${I('rotate-ccw')}<div>Ôn tập cho bài "<b>${esc(dsaProblemFor(onCho).title)}</b>": đây là bài khác cùng chủ đề. Giải xong thì bài gốc được ghi kết quả ôn.</div></div>` : '';
    view.innerHTML = page(`${onChoHtml}
      <div class="game-head dsa-top-head">
        <a class="btn ghost sm" href="#/dsa">${I('chevron-left')}Danh sách</a>
        <b>#${numStr} · ${esc(prob.title)}</b>
        <span class="row" id="dsaHeadMeta"></span>
        <span class="spacer"></span>
        <div class="row">
          <button type="button" class="btn sm ghost" data-outdated="dsa" data-oid="${esc(prob.id)}" title="Báo đề bài, ràng buộc hoặc gợi ý bị lỗi thời/sai (không sửa test hay lời giải)">${I('pen-line')}Báo lỗi thời</button>
          ${prevProb ? `<a class="btn sm ghost" href="#/dsa/${encodeURIComponent(prevProb.id)}" title="${esc(prevProb.title)}">${I('chevron-left')}Bài trước</a>` : ''}
          ${nextProb ? `<a class="btn sm ghost" href="#/dsa/${encodeURIComponent(nextProb.id)}" title="${esc(nextProb.title)}">Bài tiếp${I('chevron-right')}</a>` : ''}
        </div>
      </div>
      <div class="dsa-split">
        <section class="dsa-left">
          <div class="card card-pad dsa-stmt-card">
            <div class="row" style="margin-bottom:10px">
              ${(prob.tags || []).map(tid => `<span class="badge soft">${esc(C.DSA_TAG_LABELS[tid] || tid)}</span>`).join('')}
              <span class="spacer"></span>
              <code class="small" id="dsaSigCode">${esc(lang === 'cpp' ? dsaCppSignature(prob) : (prob.fn + '(' + (prob.params || []).join(', ') + ')'))}</code>
            </div>
            <div class="dsa-stmt-body">${formatDsaText(prob.statement)}</div>
            ${structNoteHtml}
            <div class="res-title" style="margin-top:16px">Ví dụ</div>
            <div class="dsa-examples">${examplesHtml}</div>
            <div class="res-title" style="margin-top:16px">Ràng buộc</div>
            <ul class="dsa-constraints">${(prob.constraints || []).map(c => `<li><code>${esc(c)}</code></li>`).join('')}</ul>
          </div>
          <div class="card card-pad dsa-hints-card" id="dsaHintsBox"></div>
        </section>
        <section class="dsa-right">
          <div class="card card-pad dsa-editor-card">
            <div class="dsa-editor-head">
              <div class="seg" id="dsaLangSeg">
                <button class="${lang === 'cpp' ? 'on' : ''}" data-dlang="cpp">C++</button>
                <button class="${lang === 'js' ? 'on' : ''}" data-dlang="js">JavaScript</button>
                <button class="${lang === 'python' ? 'on' : ''}" data-dlang="python">Python</button>
              </div>
              <span class="spacer"></span>
              <button class="btn sm ghost" data-act="reset-code" title="Khôi phục code khung ban đầu">${I('rotate-ccw')}Code mẫu</button>
            </div>
            <div id="dsaCppBanner"></div>
            <div class="small muted dsa-lang-note" id="dsaLangNote"></div>
            <textarea id="dsaCode" class="dsa-editor" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
            <div class="row dsa-run-bar" id="dsaRunBar"></div>
          </div>
          <div id="dsaResultsBox"></div>
          <div id="dsaReviewBox"></div>
        </section>
      </div>`, 'dsa-page');

    const ta = $('#dsaCode');
    ta.value = getCode(lang);

    ta.addEventListener('input', () => {
      entry.code[lang] = ta.value;
      entry.lang = lang;
      save();
    });

    ta.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        return executeCode(e.shiftKey ? 'submit' : 'sample');
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const val = ta.value;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        if (e.shiftKey) {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const block = val.slice(lineStart, end);
          const lines = block.split('\n');
          let removedFirst = 0;
          let totalRemoved = 0;
          const updated = lines.map((ln, li) => {
            const m = ln.match(/^ {1,2}|\t/);
            if (!m) return ln;
            const n = m[0].length;
            if (li === 0) removedFirst = n;
            totalRemoved += n;
            return ln.slice(n);
          }).join('\n');
          ta.value = val.slice(0, lineStart) + updated + val.slice(end);
          ta.selectionStart = Math.max(lineStart, start - removedFirst);
          ta.selectionEnd = Math.max(ta.selectionStart, end - totalRemoved);
        } else if (start === end) {
          ta.value = val.slice(0, start) + '  ' + val.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 2;
        } else {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const block = val.slice(lineStart, end);
          const lines = block.split('\n');
          const updated = lines.map(ln => '  ' + ln).join('\n');
          ta.value = val.slice(0, lineStart) + updated + val.slice(end);
          ta.selectionStart = start + 2;
          ta.selectionEnd = end + lines.length * 2;
        }
        entry.code[lang] = ta.value;
        save();
        if (editor) editor.refresh();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = ta.value;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const lineBefore = val.slice(lineStart, start);
        const baseIndent = (lineBefore.match(/^[ \t]*/) || [''])[0];
        const trimmed = lineBefore.trimEnd();
        const extra = (trimmed.endsWith('{') || trimmed.endsWith(':')) ? '  ' : '';
        const ins = '\n' + baseIndent + extra;
        ta.value = val.slice(0, start) + ins + val.slice(end);
        ta.selectionStart = ta.selectionEnd = start + ins.length;
        entry.code[lang] = ta.value;
        save();
        if (editor) editor.refresh();
      }
    });

    destroyEditor();
    if (window.CodeEditor && ta) {
      editor = window.CodeEditor.mount(ta, {
        lang,
        lint: (code, curLang) => api('/lint', 'POST', { lang: curLang || lang, code }),
      });
    }

    view.onclick = e => {
      const cp = e.target.closest('[data-copy-cmd]');
      if (cp) return copyTextToClipboard(cp.dataset.copyCmd, 'Đã sao chép lệnh cài g++!');
      const lb = e.target.closest('[data-dlang]');
      if (lb) {
        const nextLang = lb.dataset.dlang;
        if (nextLang !== lang) {
          saveEditorCode(false);
          lang = nextLang;
          entry.lang = lang;
          ta.value = getCode(lang);
          save();
          if (editor) editor.setLang(lang);
          renderLangBar();
        }
        return;
      }
      const tc = e.target.closest('[data-tc]');
      if (tc) {
        selTestIdx = Number(tc.dataset.tc) || 0;
        return renderResults();
      }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'run-sample') return executeCode('sample');
      if (act === 'run-submit') return executeCode('submit');
      if (act === 'recheck-gpp') return checkCppCompiler(true);
      if (act === 'reset-code') {
        if (!confirm('Khôi phục code ' + dsaLangLabel(lang) + ' của bài này về khung mẫu ban đầu?')) return;
        const starter = C.dsaStarterCode(prob, lang);
        entry.code[lang] = starter;
        ta.value = starter;
        save();
        if (editor) {
          editor.setDiagnostics([]);
          editor.refresh();
        }
        toast('Đã khôi phục code mẫu', 'ok');
        return;
      }
      if (act === 'hint-more') {
        entry.hintsOpen = Math.min((prob.hints || []).length, (Number(entry.hintsOpen) || 0) + 1);
        entry.srsHints = Math.max(Number(entry.srsHints) || 0, entry.hintsOpen);
        save();
        return renderHints();
      }
      if (act === 'hint-hide') {
        entry.hintsOpen = 0;
        save();
        return renderHints();
      }
      if (act === 'review-now') {
        return requestDsaReview(entry.solved ? 'accepted' : 'wrong_3', lastRun);
      }
      if (act === 'report-review') {
        return report({ kind: 'dsa_review', problemId: prob.id, lang, review: entry.review });
      }
    };

    renderHeadMeta();
    renderHints();
    renderLangBar();
    renderResults();
    renderReview();
    checkCppCompiler(false);
  }

  // ================= LỘ TRÌNH & DỰ ÁN (Mục 7) =================
  function ensureRoadmapState() {
    S.roadmap = S.roadmap && typeof S.roadmap === 'object' ? S.roadmap : {};
    S.roadmap.done = S.roadmap.done && typeof S.roadmap.done === 'object' ? S.roadmap.done : {};
    S.roadmap.rewarded = S.roadmap.rewarded && typeof S.roadmap.rewarded === 'object' ? S.roadmap.rewarded : {};
    S.roadmap.kotlin = S.roadmap.kotlin && typeof S.roadmap.kotlin === 'object' ? S.roadmap.kotlin : {};
    S.roadmap.mentor = S.roadmap.mentor && typeof S.roadmap.mentor === 'object' ? S.roadmap.mentor : {};
    return S.roadmap;
  }
  function roadmapTrackById(id) {
    return (ROADMAP && Array.isArray(ROADMAP.tracks) ? ROADMAP.tracks : []).find(t => t && t.id === id) || null;
  }
  function kotlinModulesList() {
    const t = roadmapTrackById('kotlin-android');
    return t ? C.roadmapTrackItems(t) : [];
  }
  function kotlinModuleById(id) {
    return kotlinModulesList().find(m => m && m.id === id) || null;
  }
  function kotlinEntry(moduleId) {
    const rm = ensureRoadmapState();
    if (!rm.kotlin[moduleId] || typeof rm.kotlin[moduleId] !== 'object') {
      rm.kotlin[moduleId] = { lessonTurns: [], lessonDone: false, takeaways: [], quizDone: false, quizBest: 0, code: '', codeDone: false, review: null };
    }
    const e = rm.kotlin[moduleId];
    if (!Array.isArray(e.lessonTurns)) e.lessonTurns = [];
    if (!Array.isArray(e.takeaways)) e.takeaways = [];
    return e;
  }
  function cardsForList(ids) {
    const list = Array.isArray(ids) ? ids : [];
    return list.map(id => (CARDS.cards || []).find(c => c && c.id === id)).filter(Boolean);
  }
  function toggleMilestoneDone(track, item) {
    if (!track || !item || !item.id) return false;
    const rm = ensureRoadmapState();
    const k = today();
    const res = C.toggleRoadmapItem(rm.done, item.id, k);
    rm.done = res.doneMap;
    if (res.done) {
      if (!rm.rewarded[item.id]) {
        rm.rewarded[item.id] = k;
        gain(C.XP.roadmap_milestone, 'xong mốc: ' + item.title);
      } else {
        toast('Đã đánh dấu xong mốc: ' + item.title, 'ok');
      }
      if (track.questKey === 'kotlin' || track.questKey === 'project_rn' || track.questKey === 'project_kt') {
        progress(track.questKey, 1);
      }
    }
    save();
    renderSidebar(routeKey());
    return res.done;
  }
  function renderTodayRoadmapStrip(k) {
    if (!ROADMAP || !Array.isArray(ROADMAP.tracks) || !ROADMAP.tracks.length) return '';
    const ov = C.roadmapOverview(ROADMAP, S && S.roadmap && S.roadmap.done, k);
    const hot = ov.tracks.filter(x => x.status.highlight).slice(0, 3);
    const shown = hot.length ? hot : ov.tracks.slice(0, 3);
    return `<div class="section-title">${I('flag')}Lộ trình &amp; Dự án <span class="spacer"></span><a class="btn ghost sm" href="#/lo-trinh">Xem dòng thời gian (${ov.doneMilestones}/${ov.totalMilestones})${I('arrow-right')}</a></div>
      <div class="grid cols-3">${shown.map(({ track, progress: pr, status }) => `
        <a class="card card-pad rm-mini-card ${status.highlight ? 'is-hot' : ''}" href="#/lo-trinh/${encodeURIComponent(track.id)}">
          <div class="row" style="margin-bottom:6px"><b>${esc(track.short || track.title)}</b><span class="spacer"></span><span class="badge ${status.state === 'completed' ? 'ok' : status.highlight ? 'warn' : 'soft'}">${pr.done}/${pr.total}</span></div>
          <div class="progress thin"><i style="width:${pr.pct}%"></i></div>
          <div class="small muted" style="margin-top:8px">${esc(status.label)}</div>
        </a>`).join('')}</div>`;
  }
  function openCardPeek(cardId) {
    const c = (CARDS.cards || []).find(x => x && x.id === cardId);
    if (!c) return toast('Chưa tìm thấy thẻ kiến thức: ' + cardId, 'bad');
    closeCardPeek();
    const stale = C.cardStale(c, today());
    const wrap = document.createElement('div');
    wrap.id = 'cardPeekModal';
    wrap.dataset.cardId = c.id;
    wrap.className = 'rm-modal-backdrop';
    wrap.innerHTML = `<div class="card card-pad rm-modal" role="dialog" aria-modal="true">
      <div class="row" style="margin-bottom:10px">
        <span class="badge soft">${esc(trackName(c.track))}</span>
        ${c.applies_to ? `<span class="small muted">${esc(c.applies_to)}</span>` : ''}
        ${stale ? `<span class="badge warn" title="Kiểm lần cuối ${esc(c.verified || '?')}, quá ${C.CARD_STALE_DAYS} ngày">cần kiểm lại</span>` : ''}
        <span class="spacer"></span>
        <button class="icon-btn" data-close-peek aria-label="Đóng">${I('x')}</button>
      </div>
      <h3 style="margin:0 0 8px">${esc(c.concept)}</h3>
      <p style="margin:0 0 12px">${esc(c.summary)}</p>
      ${(c.key_points || []).length ? `<div class="res-title">Ý chính</div><ul class="dsa-rev-list">${c.key_points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${(c.pitfalls || []).length ? `<div class="res-title" style="margin-top:12px">Lỗi hay gặp</div><ul class="dsa-rev-list">${c.pitfalls.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${(c.sources || []).length ? `<div class="small muted" style="margin-top:12px">Nguồn chính thức: ${c.sources.map(s => `<a href="${esc(s)}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(s.replace(/^https?:\/\//, '').slice(0, 62))}</a>`).join(' · ')}</div>` : ''}
      <div class="row" style="margin-top:16px">
        <a class="btn primary sm" href="#/phong-van?track=${encodeURIComponent(c.track)}" data-close-peek>${I('message-square')}Phỏng vấn chủ đề ${esc(trackName(c.track))}</a>
        <button type="button" class="btn sm ghost" data-outdated="card" data-oid="${esc(c.id)}">${I('pen-line')}Báo lỗi thời</button>
        <span class="spacer"></span>
        <button class="btn sm" data-close-peek>Đóng</button>
      </div>
    </div>`;
    wrap.addEventListener('click', ev => {
      if (ev.target === wrap || ev.target.closest('[data-close-peek]')) closeCardPeek();
    });
    document.body.appendChild(wrap);
    if (!cardPeekEscBound) {
      cardPeekEscBound = true;
      window.addEventListener('keydown', onCardPeekEsc);
    }
  }
  let cardPeekEscBound = false;
  function onCardPeekEsc(ev) {
    if (ev.key === 'Escape' && !document.getElementById('outdatedModal') && document.getElementById('cardPeekModal')) closeCardPeek();
  }
  function closeCardPeek() {
    const el = document.getElementById('cardPeekModal');
    if (el) el.remove();
  }
  function renderCardChips(cardIds) {
    const cards = cardsForList(cardIds);
    if (!cards.length) return '';
    return `<div class="rm-card-chips">${cards.map(c => `<button type="button" class="rm-card-chip" data-peek-card="${esc(c.id)}" title="${esc(c.summary)}">${I('brain')}<span>${esc(c.concept)}</span></button>`).join('')}</div>`;
  }
  function shortDateVi(iso) {
    const p = String(iso || '').split('-');
    return p.length === 3 ? p[2] + '/' + p[1] : iso;
  }
  function attachCodeEditorKeys(ta, onUpdate, onCtrlEnter) {
    ta.addEventListener('keydown', e => {
      if (onCtrlEnter && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        return onCtrlEnter(e.shiftKey);
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const val = ta.value, start = ta.selectionStart, end = ta.selectionEnd;
        if (e.shiftKey) {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const lines = val.slice(lineStart, end).split('\n');
          let removedFirst = 0, totalRemoved = 0;
          const updated = lines.map((ln, li) => {
            const m = ln.match(/^ {1,2}|\t/);
            if (!m) return ln;
            const n = m[0].length;
            if (li === 0) removedFirst = n;
            totalRemoved += n;
            return ln.slice(n);
          }).join('\n');
          ta.value = val.slice(0, lineStart) + updated + val.slice(end);
          ta.selectionStart = Math.max(lineStart, start - removedFirst);
          ta.selectionEnd = Math.max(ta.selectionStart, end - totalRemoved);
        } else if (start === end) {
          ta.value = val.slice(0, start) + '  ' + val.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 2;
        } else {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const lines = val.slice(lineStart, end).split('\n');
          ta.value = val.slice(0, lineStart) + lines.map(ln => '  ' + ln).join('\n') + val.slice(end);
          ta.selectionStart = start + 2;
          ta.selectionEnd = end + lines.length * 2;
        }
        onUpdate(ta.value);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = ta.value, start = ta.selectionStart, end = ta.selectionEnd;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const lineBefore = val.slice(lineStart, start);
        const baseIndent = (lineBefore.match(/^[ \t]*/) || [''])[0];
        const trimmed = lineBefore.trimEnd();
        const extra = (trimmed.endsWith('{') || trimmed.endsWith('(')) ? '  ' : '';
        const ins = '\n' + baseIndent + extra;
        ta.value = val.slice(0, start) + ins + val.slice(end);
        ta.selectionStart = ta.selectionEnd = start + ins.length;
        onUpdate(ta.value);
      }
    });
  }

  function viewRoadmap() {
    ensureRoadmapState();
    const k = today();
    const tracks = (ROADMAP && Array.isArray(ROADMAP.tracks)) ? ROADMAP.tracks : [];
    if (!tracks.length) {
      view.innerHTML = page(`${head('Lộ trình & Dự án', 'Chưa tải được file data/roadmap.json.', 'Học')}<div class="card card-pad empty">Kiểm tra lại file <code>data/roadmap.json</code>.</div>`);
      return;
    }
    const expanded = {};
    const ktCount = (CARDS.cards || []).filter(c => c.track === 'kotlin').length;
    const andCount = (CARDS.cards || []).filter(c => c.track === 'android').length;
    const enabled = C.normalizeEnabledTracks(SET.enabledTracks);

    const rangeStart = (ROADMAP.range && ROADMAP.range.start) || '2026-11-28';
    const rangeEnd = (ROADMAP.range && ROADMAP.range.end) || '2027-03-31';
    const spanDays = Math.max(1, C.diffDays(rangeStart, rangeEnd));
    const clampPct = d => Math.max(0, Math.min(100, (100 * C.diffDays(rangeStart, d)) / spanDays));
    const todayPct = clampPct(k);

    onCleanup(() => closeCardPeek());

    function render() {
      const ov = C.roadmapOverview(ROADMAP, S.roadmap.done, k);
      const hotNames = ov.tracks.filter(x => x.status.highlight).map(x => x.track.short || x.track.title);

      const timelineRows = ov.tracks.map(({ track, progress: pr, status }) => {
        const left = clampPct(track.start);
        const right = clampPct(track.end);
        const width = Math.max(8, right - left);
        return `<a class="rm-tl-row ${status.highlight ? 'is-hot' : ''}" href="#/lo-trinh/${encodeURIComponent(track.id)}">
          <div class="rm-tl-lbl">
            <b>${esc(track.short || track.title)}</b>
            <span>${shortDateVi(track.start)} – ${shortDateVi(track.end)}</span>
          </div>
          <div class="rm-tl-lane">
            <span class="rm-tl-today" style="left:${todayPct.toFixed(1)}%"></span>
            <div class="rm-tl-bar ${status.state === 'completed' ? 'ok' : status.highlight ? 'hot' : ''}" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%">
              <i style="width:${pr.pct}%"></i>
              <span>${pr.done}/${pr.total}</span>
            </div>
          </div>
        </a>`;
      }).join('');

      const trackCards = ov.tracks.map(({ track, progress: pr, status }) => {
        const items = C.roadmapTrackItems(track);
        const isOpen = expanded[track.id] !== undefined ? expanded[track.id] : status.highlight;
        const inDaily = !track.questKey || enabled[track.questKey] !== false;
        const ctaLabel = track.type === 'modules'
          ? 'Mở ' + items.length + ' module Kotlin & Android'
          : track.type === 'project'
            ? 'Mở mốc & Mentor dự án'
            : 'Xem chi tiết track';
        const statusCls = status.state === 'completed' ? 'ok' : status.state === 'overdue' ? 'bad' : status.highlight ? 'warn' : 'soft';

        const msRows = isOpen
          ? `<div class="rm-ms-preview">${items.map((it, idx) => {
              const checked = !!S.roadmap.done[it.id];
              const modProg = track.type === 'modules' ? C.kotlinModuleProgress(it.id, S.roadmap.kotlin) : null;
              return `<div class="rm-ms-mini ${checked ? 'done' : ''}">
                <input type="checkbox" class="check" data-tick="${esc(track.id)}::${esc(it.id)}" ${checked ? 'checked' : ''} aria-label="Đánh dấu xong ${esc(it.title)}">
                <div class="rm-ms-mini-body">
                  <div class="row" style="gap:6px">
                    <b>${String(idx + 1).padStart(2, '0')}. ${esc(it.title)}</b>
                    ${modProg && modProg.count ? `<span class="badge ${modProg.complete ? 'ok' : 'soft'}">${modProg.count}/3 phần</span>` : ''}
                  </div>
                  <div class="small muted"><b>Xong khi:</b> ${esc(it.doneWhen)}</div>
                </div>
                ${track.type === 'modules' ? `<a class="btn sm ghost" href="#/lo-trinh/kotlin/${encodeURIComponent(it.id)}">Học${I('arrow-right')}</a>` : ''}
              </div>`;
            }).join('')}</div>`
          : '';

        return `<div class="card card-pad rm-track-card ${status.highlight ? 'is-hot' : ''} ${status.state === 'completed' ? 'is-done' : ''}">
          <div class="rm-track-head">
            <div style="flex:1;min-width:220px">
              <div class="row" style="gap:6px;margin-bottom:4px">
                <span class="badge ${statusCls}">${esc(status.label)}</span>
                <span class="badge soft">${I('calendar-days')}Gợi ý ${viDate(track.start)} – ${viDate(track.end)}</span>
                <span class="badge ${inDaily ? 'ok' : 'soft'}">${inDaily ? 'Có trong nhiệm vụ ngày' : 'Đang tắt ở nhiệm vụ ngày'}</span>
              </div>
              <h3 class="rm-track-title">${esc(track.title)}</h3>
              <p class="small muted" style="margin:4px 0 0">${esc(track.summary)}</p>
            </div>
            <div class="rm-track-pct">
              <b>${pr.done}/${pr.total}</b>
              <span class="small muted">${track.type === 'modules' ? 'module' : 'mốc'} (${pr.pct}%)</span>
            </div>
          </div>
          <div class="progress thin" style="margin:12px 0"><i style="width:${pr.pct}%"></i></div>
          ${Array.isArray(track.stack) && track.stack.length ? `<div class="row" style="gap:6px;margin-bottom:12px">${track.stack.map(s => `<span class="badge soft">${esc(s)}</span>`).join('')}</div>` : ''}
          <div class="row">
            <a class="btn sm primary" href="${track.id === 'kotlin-android' ? '#/kotlin' : '#/lo-trinh/' + encodeURIComponent(track.id)}">${track.id === 'kotlin-android' ? 'Học trong Xưởng Kotlin' : esc(ctaLabel)}${I('arrow-right')}</a>
            ${track.id === 'kotlin-android' ? `<a class="btn sm" href="#/lo-trinh/kotlin-android">Xem ${items.length} module (bản cũ)</a>` : ''}
            ${track.actionHref ? `<a class="btn sm" href="${esc(track.id === 'thesis' ? '#/khoa-luan' : track.actionHref)}">${esc(track.actionLabel || 'Mở')}</a>` : ''}
            <button class="btn sm ghost" data-toggle-track="${esc(track.id)}">${isOpen ? 'Ẩn danh sách mốc' : 'Xem & tick nhanh ' + items.length + (track.type === 'modules' ? ' module' : ' mốc')}</button>
          </div>
          ${msRows}
        </div>`;
      }).join('');

      view.innerHTML = page(`
        ${head('Lộ trình', 'Tổng quan dòng thời gian 6 track từ nay tới 31/03/2027. Mọi trang luôn mở ngay, không khóa theo ngày; ngày gợi ý chỉ quyết định thời điểm tự đưa vào kế hoạch hằng ngày.', 'Khác')}
        <div class="grid cols-3">
          <div class="card stat">
            <div class="k">${I('flag')}Tổng tiến độ lộ trình</div>
            <div class="v">${ov.doneMilestones} <small>/ ${ov.totalMilestones}</small></div>
            <div class="progress thin" style="margin-top:8px"><i style="width:${ov.pct}%"></i></div>
            <div class="s">Hoàn thành ${ov.pct}% tổng số mốc &amp; module</div>
          </div>
          <div class="card stat">
            <div class="k">${I('clock')}Đang tới hạn gợi ý</div>
            <div class="v">${ov.highlightedCount} <small>/ ${ov.tracks.length} track</small></div>
            <div class="s">${hotNames.length ? esc(hotNames.join(' · ')) : 'Mọi track đang đúng nhịp'}</div>
          </div>
          <div class="card stat">
            <div class="k">${I('brain')}Kho thẻ Kotlin &amp; Android</div>
            <div class="v">${ktCount + andCount} <small>thẻ</small></div>
            <div class="s">${ktCount} thẻ Kotlin · ${andCount} thẻ Android · <a href="#/phong-van?track=kotlin" style="text-decoration:underline">Phỏng vấn ngay</a></div>
          </div>
        </div>
        <div class="section-title">${I('calendar-days')}Dòng thời gian (11/2026 – 03/2027) <span class="spacer"></span><span class="small muted">Vạch dọc là hôm nay (${viDate(k)}) · bấm track để mở</span></div>
        <div class="card card-pad rm-timeline">
          <div class="rm-tl-axis"><span>11/2026</span><span>12/2026</span><span>01/2027</span><span>02/2027</span><span>03/2027</span></div>
          ${timelineRows}
        </div>
        <div class="section-title">${I('list-checks')}6 Track lộ trình <span class="spacer"></span><a class="btn sm ghost" href="#/cai-dat">${I('settings-2')}Bật/tắt track trong nhiệm vụ ngày</a></div>
        <div class="rm-track-list">${trackCards}</div>`);
    }

    render();
    view.onchange = e => {
      const cb = e.target.closest('[data-tick]');
      if (!cb) return;
      const [tid, iid] = cb.dataset.tick.split('::');
      const tr = roadmapTrackById(tid);
      const item = tr && C.roadmapTrackItems(tr).find(x => x.id === iid);
      if (tr && item) {
        toggleMilestoneDone(tr, item);
        render();
      }
    };
    view.onclick = e => {
      const pk = e.target.closest('[data-peek-card]');
      if (pk) return openCardPeek(pk.dataset.peekCard);
      const tg = e.target.closest('[data-toggle-track]');
      if (tg) {
        const id = tg.dataset.toggleTrack;
        const tr = roadmapTrackById(id);
        const st = tr ? C.roadmapTrackStatus(tr, S.roadmap.done, k) : { highlight: false };
        const cur = expanded[id] !== undefined ? expanded[id] : st.highlight;
        expanded[id] = !cur;
        return render();
      }
    };
  }

  function viewRoadmapTrack(trackId) {
    ensureRoadmapState();
    const track = roadmapTrackById(trackId);
    if (!track) {
      view.innerHTML = page(`${head('Không tìm thấy track', 'Track này không có trong lộ trình.', 'Lộ trình')}<div class="card card-pad"><a class="btn primary" href="#/lo-trinh">Về Lộ trình</a></div>`);
      return;
    }
    const k = today();
    const items = C.roadmapTrackItems(track);
    const isAndroidProject = track.id === 'kotlin-project-1' || track.id === 'kotlin-project-2';
    let dead = false;
    let folderInfo = null;
    let folderBusy = false;
    let mentorBusy = false;
    let mentorErr = '';
    let mentorFocusId = '';
    let mentorNote = '';
    let mentorTimer = null;
    let androidTestWidget = null;
    let lastProjectTest = null;
    let dirDraft = (SET.roadmapProjects && SET.roadmapProjects[track.id] && SET.roadmapProjects[track.id].dir) || '';
    let filesDraft = (SET.roadmapProjects && SET.roadmapProjects[track.id] && SET.roadmapProjects[track.id].files) || '';

    onCleanup(() => {
      dead = true;
      closeCardPeek();
      if (mentorTimer) { clearInterval(mentorTimer); mentorTimer = null; }
      if (androidTestWidget) { androidTestWidget.destroy(); androidTestWidget = null; }
    });

    function renderFolderInfo() {
      const box = $('#rmFolderInfo');
      if (!box) return;
      if (folderBusy) { box.innerHTML = '<div class="small muted">Đang kiểm tra thư mục dự án…</div>'; return; }
      if (!folderInfo) {
        box.innerHTML = dirDraft
          ? '<div class="small muted">Bấm <b>Lưu &amp; kiểm tra thư mục</b> để xem danh sách file an toàn mà Mentor sẽ đọc.</div>'
          : '<div class="small muted">Nhập đường dẫn thư mục dự án trên máy bạn (ví dụ <code>' + esc(track.defaultDir || 'E:\\baitap\\my-project') + '</code>) rồi bấm <b>Lưu &amp; kiểm tra thư mục</b>. File <code>.env</code>, khóa bí mật và thư mục build luôn bị chặn.</div>';
        return;
      }
      if (!folderInfo.exists) {
        box.innerHTML = `<div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}Chưa đọc được thư mục</div><p>${esc(folderInfo.error || 'Không thấy thư mục')} <code>${esc(folderInfo.dir || dirDraft)}</code></p></div>`;
        return;
      }
      const okFiles = (folderInfo.files || []).filter(f => f.ok);
      box.innerHTML = `<div class="rm-folder-ok">
        <div class="row" style="margin-bottom:6px">
          <span class="badge ok">${I('circle-check-big')}Đọc được ${okFiles.length}/${(folderInfo.files || []).length} file chính</span>
          <span class="badge soft">${folderInfo.auto ? 'Tự quét file chính' : 'Theo danh sách chỉ định'}</span>
          <span class="small muted">Tìm thấy ${folderInfo.totalFound || (folderInfo.tree || []).length} file an toàn (đã bỏ qua .git, node_modules, build và file bí mật)</span>
        </div>
        <div class="rm-file-list">${(folderInfo.files || []).map(f => `<div class="small">${f.ok ? I('circle-check-big') : I('circle-x')} <code>${esc(f.path)}</code> · ${f.ok ? f.lines + ' dòng' + (f.truncated ? ' (gửi đoạn đầu)' : '') : esc(f.error)}</div>`).join('') || '<div class="small muted">Thư mục hiện chưa có file code nào.</div>'}</div>
      </div>`;
    }

    function renderMentorBox() {
      const box = $('#rmMentorBox');
      if (!box) return;
      if (mentorBusy) {
        const focusItem = mentorFocusId ? items.find(x => x.id === mentorFocusId) : null;
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>Mentor dự án (Neon) đang đọc code và đối chiếu mốc… <b id="rmMenEl">0</b> giây</p><p class="small muted">${focusItem ? 'Đang xem kỹ mốc: ' + esc(focusItem.title) : 'Đang đánh giá tổng thể toàn dự án theo các tiêu chí "xong khi".'}</p></div>`;
        return;
      }
      if (mentorErr) {
        box.innerHTML = `<div class="card card-pad"><div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}Mentor chưa xem được dự án</div><p>${esc(mentorErr)}</p></div><div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="mentor-run" data-mid="${esc(mentorFocusId)}">${I('rotate-ccw')}Thử lại</button></div></div>`;
        return;
      }
      const saved = S.roadmap.mentor[track.id];
      if (!saved) {
        box.innerHTML = `<div class="card card-pad small muted">Chưa có nhận xét nào từ Mentor cho dự án này. Hãy chọn thư mục dự án ở trên rồi bấm <b>Nhờ mentor xem tổng thể</b> hoặc bấm <b>Nhờ mentor xem</b> ngay trên từng mốc bên dưới.</div>`;
        return;
      }
      const stLabel = { done: ['ok', 'Đạt'], in_progress: ['warn', 'Đang làm'], not_started: ['soft', 'Chưa bắt đầu'] };
      const focusItem = saved.milestoneId ? items.find(x => x.id === saved.milestoneId) : null;
      box.innerHTML = `<div class="card card-pad dsa-review-card">
        <div class="row">
          <b>${I('sparkles')}Nhận xét Mentor dự án · Neon</b>
          ${focusItem ? `<span class="badge soft">Mốc: ${esc(focusItem.title)}</span>` : '<span class="badge soft">Tổng thể dự án</span>'}
          <span class="spacer"></span>
          ${saved.t ? `<span class="small muted">${fmtDate(saved.t)}</span>` : ''}
        </div>
        <p class="dsa-rev-summary">${nl2br(saved.summary_vi)}</p>
        ${(saved.milestone_status || []).length ? `<div class="dsa-rev-sec"><div class="res-title">Đối chiếu tiến độ theo mốc</div>
          <div class="rm-mentor-ms">${saved.milestone_status.map(ms => {
            const it = items.find(x => x.id === ms.id);
            const [cls, txt] = stLabel[ms.status] || ['soft', ms.status];
            return `<div class="rm-mentor-ms-row"><span class="badge ${cls}">${txt}</span><div><b>${esc(it ? it.title : ms.id)}</b>${ms.note_vi ? `<div class="small muted">${esc(ms.note_vi)}</div>` : ''}</div></div>`;
          }).join('')}</div></div>` : ''}
        ${(saved.strengths_vi || []).length ? `<div class="dsa-rev-sec"><div class="res-title">Điểm làm tốt</div><ul class="dsa-rev-list">${saved.strengths_vi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${(saved.gaps_vi || []).length ? `<div class="dsa-rev-sec"><div class="res-title">Chỗ còn thiếu / Cần sửa</div><ul class="dsa-rev-list">${saved.gaps_vi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${(saved.next_steps_vi || []).length ? `<div class="dsa-rev-sec"><div class="res-title">Bước tiếp theo đề xuất</div>
          <div class="dsa-iq-list">${saved.next_steps_vi.map((st, i) => `<div class="dsa-iq-item"><b>Bước ${i + 1}: ${esc(st.step)}</b>${st.detail_vi ? `<div class="small muted" style="margin-top:4px">${esc(st.detail_vi)}</div>` : ''}</div>`).join('')}</div></div>` : ''}
        ${saved.interview_tip_vi ? `<div class="directions" style="margin-bottom:0"><b>Mẹo kể khi phỏng vấn:</b> ${esc(saved.interview_tip_vi)}</div>` : ''}
        <div class="row" style="margin-top:6px">
          <button class="btn sm ghost" data-act="report-mentor">${I('flag')}Báo sai</button>
        </div>
      </div>`;
    }

    async function saveAndCheckFolder(silentToast) {
      const dEl = $('#rmProjDir');
      const fEl = $('#rmProjFiles');
      if (dEl) dirDraft = dEl.value.trim();
      if (fEl) filesDraft = fEl.value;
      folderBusy = true;
      renderFolderInfo();
      try {
        const j = await api('/roadmap/project', 'PUT', { projectId: track.id, dir: dirDraft, files: filesDraft });
        if (j && j.settings) SET = j.settings;
        folderInfo = j.info || null;
        folderBusy = false;
        if (!dead) {
          renderFolderInfo();
          if (!silentToast) toast(folderInfo && folderInfo.exists ? 'Đã lưu thư mục dự án' : 'Đã lưu đường dẫn (chưa thấy thư mục này trên máy)', folderInfo && folderInfo.exists ? 'ok' : 'bad');
        }
        return folderInfo;
      } catch (e) {
        folderBusy = false;
        if (!dead) {
          folderInfo = { exists: false, dir: dirDraft, error: e.message };
          renderFolderInfo();
          toast('Không lưu được thư mục: ' + e.message, 'bad');
        }
        return null;
      }
    }

    async function askMentor(milestoneId) {
      if (mentorBusy) return;
      const dEl = $('#rmProjDir');
      const fEl = $('#rmProjFiles');
      const qEl = $('#rmMentorQ');
      if (dEl) dirDraft = dEl.value.trim();
      if (fEl) filesDraft = fEl.value;
      if (qEl) mentorNote = qEl.value.trim();
      if (!dirDraft) {
        toast('Hãy nhập đường dẫn thư mục dự án trước khi nhờ mentor xem nhé!', 'bad');
        if (dEl) { dEl.focus(); dEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        return;
      }
      const savedDir = (SET.roadmapProjects && SET.roadmapProjects[track.id] && SET.roadmapProjects[track.id].dir) || '';
      const savedFiles = (SET.roadmapProjects && SET.roadmapProjects[track.id] && SET.roadmapProjects[track.id].files) || '';
      if (dirDraft !== savedDir || filesDraft !== savedFiles) {
        const chk = await saveAndCheckFolder(true);
        if (!chk || !chk.exists) return;
      }
      mentorFocusId = milestoneId || '';
      mentorBusy = true;
      mentorErr = '';
      renderMentorBox();
      const box = $('#rmMentorBox');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      const t0 = Date.now();
      if (mentorTimer) clearInterval(mentorTimer);
      mentorTimer = setInterval(() => { const el = $('#rmMenEl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);

      try {
        const r = await runAI('project_mentor', {
          projectId: track.id,
          trackTitle: track.title,
          projectGoal: track.summary,
          milestoneId: mentorFocusId || undefined,
          milestones: items.map(m => ({ id: m.id, title: m.title, doneWhen: m.doneWhen, done: !!S.roadmap.done[m.id] })),
          question: mentorNote || undefined,
        });
        if (mentorTimer) { clearInterval(mentorTimer); mentorTimer = null; }
        mentorBusy = false;
        S.roadmap.mentor[track.id] = Object.assign({ t: Date.now(), milestoneId: mentorFocusId }, r);
        gain(C.XP.project_mentor, 'Mentor xem dự án');
        if (track.questKey === 'project_rn' || track.questKey === 'project_kt') progress(track.questKey, 1);
        save();
        if (!dead) renderMentorBox();
      } catch (e) {
        if (mentorTimer) { clearInterval(mentorTimer); mentorTimer = null; }
        mentorBusy = false;
        mentorErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        if (!dead) renderMentorBox();
      }
    }

    function render() {
      const pr = C.roadmapTrackProgress(track, S.roadmap.done);
      const st = C.roadmapTrackStatus(track, S.roadmap.done, k);
      const statusCls = st.state === 'completed' ? 'ok' : st.state === 'overdue' ? 'bad' : st.highlight ? 'warn' : 'soft';
      let bodyHtml = '';

      if (track.type === 'modules') {
        let partsDone = 0;
        items.forEach(m => { partsDone += C.kotlinModuleProgress(m.id, S.roadmap.kotlin).count; });
        const klNext = C.kotlinNextLesson(KOTLIN_CURRICULUM, S.kotlinLab);
        bodyHtml = `
          <div class="card card-pad ktl-promo-banner" style="margin-bottom:16px">
            <div class="row" style="gap:12px;align-items:center">
              <div style="flex:1;min-width:220px">
                <div class="row" style="gap:6px;margin-bottom:4px">
                  <span class="badge ok">${I('sparkles')}Mới · Tự code và chấm bằng test thật</span>
                </div>
                <h3 style="margin:0 0 4px">Học trong Xưởng Kotlin</h3>
                <p class="small muted" style="margin:0">Học Kotlin chi tiết theo từng bước so sánh với TypeScript, biên dịch &amp; chấm bằng test thật ngay trên máy${klNext ? ' · tiếp theo: ' + esc(klNext.title) : ''}.</p>
              </div>
              <a class="btn primary" href="#/kotlin">${I('code-xml')}Học trong Xưởng Kotlin${I('arrow-right')}</a>
            </div>
          </div>
          <div class="grid cols-3" style="margin-bottom:16px">
            <div class="card stat"><div class="k">${I('graduation-cap')}Module hoàn thành</div><div class="v">${pr.done} <small>/ ${pr.total}</small></div><div class="progress thin" style="margin-top:8px"><i style="width:${pr.pct}%"></i></div></div>
            <div class="card stat"><div class="k">${I('layers')}Phần học đã xong</div><div class="v">${partsDone} <small>/ ${pr.total * 3}</small></div><div class="s">Mỗi module có Đối thoại · Đoán code · Viết code</div></div>
            <div class="card stat"><div class="k">${I('message-square')}Phỏng vấn liên kết</div><div class="row" style="margin-top:10px"><a class="btn sm" href="#/phong-van?track=kotlin">Kotlin</a><a class="btn sm" href="#/phong-van?track=android">Android</a></div></div>
          </div>
          <div class="section-title">${I('book-open')}${items.length} Module Kotlin &amp; Android</div>
          <div class="rm-ms-list">${items.map((mod, idx) => {
            const done = !!S.roadmap.done[mod.id];
            const mp = C.kotlinModuleProgress(mod.id, S.roadmap.kotlin);
            return `<div class="card card-pad rm-ms-card ${done ? 'done' : ''}">
              <div class="rm-ms-top">
                <input type="checkbox" class="check" data-tick="${esc(mod.id)}" ${done ? 'checked' : ''} aria-label="Đánh dấu xong module ${idx + 1}">
                <div style="flex:1;min-width:200px">
                  <div class="row" style="gap:6px;margin-bottom:4px">
                    <span class="badge soft">Module ${String(mod.number || (idx + 1)).padStart(2, '0')}</span>
                    <span class="badge ${mp.lesson ? 'ok' : 'soft'}">${mp.lesson ? I('check') : ''}Đối thoại</span>
                    <span class="badge ${mp.quiz ? 'ok' : 'soft'}">${mp.quiz ? I('check') : ''}Đoán code</span>
                    <span class="badge ${mp.code ? 'ok' : 'soft'}">${mp.code ? I('check') : ''}Viết code</span>
                  </div>
                  <h3 class="rm-ms-title">${esc(mod.title)}</h3>
                  <p class="small muted" style="margin:4px 0 8px">${esc(mod.summary)}</p>
                  <div class="rm-donewhen"><b>Xong khi:</b> ${esc(mod.doneWhen)}</div>
                  ${renderCardChips(mod.cardIds)}
                </div>
                <div class="rm-ms-acts">
                  <a class="btn sm primary" href="#/lo-trinh/kotlin/${encodeURIComponent(mod.id)}">Vào học${I('arrow-right')}</a>
                  <button type="button" class="btn sm ghost" data-outdated="milestone" data-oid="${esc(mod.id)}" title="Báo module lỗi thời để AI sửa ngay">${I('pen-line')}Báo lỗi thời</button>
                </div>
              </div>
            </div>`;
          }).join('')}</div>`;
      } else if (track.type === 'project') {
        bodyHtml = `
          <div class="section-title">${I('sparkles')}Thư mục dự án &amp; Mentor dự án (Neon)${isAndroidProject ? `<span class="spacer"></span><a class="btn sm" href="#/kotlin/dien-thoai">${I('smartphone')}Điện thoại &amp; Logcat</a>` : ''}</div>
          <div class="card card-pad rm-mentor-cfg">
            <div class="row" style="align-items:flex-end">
              <label style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:4px">
                <span class="small"><b>Thư mục dự án trên máy</b> <span class="muted">(lưu riêng cho ${esc(track.short)})</span></span>
                <input class="input" id="rmProjDir" value="${esc(dirDraft)}" placeholder="${esc(track.defaultDir || 'E:\\baitap\\my-project')}" spellcheck="false">
              </label>
              <button class="btn" data-act="folder-save">${I('code-xml')}Lưu &amp; kiểm tra thư mục</button>
              <button class="btn primary" data-act="mentor-run" data-mid="">${I('sparkles')}Nhờ mentor xem tổng thể</button>
            </div>
            <details style="margin-top:10px">
              <summary>Tùy chọn: chỉ định danh sách file ưu tiên (bỏ trống để tự quét tối đa 12 file chính)</summary>
              <textarea class="input" id="rmProjFiles" rows="4" style="margin-top:8px" placeholder="Ví dụ:\nREADME.md\napp/src/main/java/.../MainViewModel.kt" spellcheck="false">${esc(filesDraft)}</textarea>
            </details>
            <div style="margin-top:10px">
              <input class="input" id="rmMentorQ" value="${esc(mentorNote)}" placeholder="Câu hỏi hoặc ghi chú gửi Mentor (không bắt buộc, ví dụ: Mình tách Room và Repository vậy ổn chưa?)">
            </div>
            <div id="rmFolderInfo" style="margin-top:10px"></div>
          </div>
          ${isAndroidProject ? `<div class="section-title">${I('code-xml')}Chạy test project Android</div><div id="rmAndroidTestHost" style="margin-bottom:14px"></div>` : ''}
          <div id="rmMentorBox" style="margin-top:12px"></div>
          <div class="section-title">${I('list-checks')}Các mốc dự án (${pr.done}/${pr.total})</div>
          <div class="rm-ms-list">${items.map((m, idx) => {
            const done = !!S.roadmap.done[m.id];
            const stepsHtml = (Array.isArray(m.steps) && m.steps.length)
              ? renderStepsChecklistHtml('rm:' + m.id, m.steps, { title: 'Các bước thực hiện', compact: true })
              : '';
            // Mốc có bài hướng dẫn trong Xưởng Kotlin Phần 3: làm phần lõi trong ô chấm trước, rồi ghép vào project.
            const msLesson = C.kotlinLessonForMilestone(KOTLIN_CURRICULUM, m.id);
            const msLessonSt = msLesson ? C.kotlinLessonStatus(msLesson.id, ensureKotlinLab()) : '';
            const msLessonHtml = msLesson
              ? `<div><a class="rm-ms-lesson ${msLessonSt === 'done' ? 'is-done' : ''}" href="#/kotlin/bai/${encodeURIComponent(msLesson.id)}">${I('book-open')}<span>Bài hướng dẫn: ${esc(msLesson.title)}${msLessonSt === 'done' ? ' · đã xong' : ''}</span></a></div>`
              : '';
            return `<div class="card card-pad rm-ms-card ${done ? 'done' : ''}">
              <div class="rm-ms-top">
                <input type="checkbox" class="check" data-tick="${esc(m.id)}" ${done ? 'checked' : ''} aria-label="Đánh dấu xong mốc ${idx + 1}">
                <div style="flex:1;min-width:200px">
                  <div class="row" style="gap:6px;margin-bottom:4px">
                    <span class="badge ${done ? 'ok' : 'soft'}">Mốc ${idx + 1}/${items.length}</span>
                    ${done ? `<span class="small muted">Hoàn thành ${viDate(S.roadmap.done[m.id])}</span>` : ''}
                  </div>
                  <h3 class="rm-ms-title">${esc(m.title)}</h3>
                  <p class="small muted" style="margin:4px 0 8px">${esc(m.desc)}</p>
                  <div class="rm-donewhen"><b>Xong khi:</b> ${esc(m.doneWhen)}</div>
                  ${msLessonHtml}
                  ${renderCardChips(m.cardIds)}
                  ${stepsHtml}
                </div>
                <div class="rm-ms-acts">
                  <button class="btn sm" data-act="mentor-run" data-mid="${esc(m.id)}">${I('sparkles')}Nhờ mentor xem</button>
                  <button type="button" class="btn sm ghost" data-outdated="milestone" data-oid="${esc(m.id)}" title="Báo mốc dự án lỗi thời để AI sửa ngay">${I('pen-line')}Báo lỗi thời</button>
                </div>
              </div>
            </div>`;
          }).join('')}</div>`;
      } else {
        bodyHtml = `
          <div class="section-title">${I('list-checks')}Các mốc mục tiêu (${pr.done}/${pr.total}) <span class="spacer"></span>${track.actionHref ? `<a class="btn sm primary" href="${esc(track.id === 'thesis' ? '#/khoa-luan' : track.actionHref)}">${esc(track.actionLabel || 'Mở ngay')}${I('arrow-right')}</a>` : ''}</div>
          <div class="rm-ms-list">${items.map((m, idx) => {
            const done = !!S.roadmap.done[m.id];
            const stepsHtml = (Array.isArray(m.steps) && m.steps.length)
              ? renderStepsChecklistHtml('rm:' + m.id, m.steps, { title: 'Các bước thực hiện', compact: true })
              : '';
            return `<div class="card card-pad rm-ms-card ${done ? 'done' : ''}">
              <div class="rm-ms-top">
                <input type="checkbox" class="check" data-tick="${esc(m.id)}" ${done ? 'checked' : ''} aria-label="Đánh dấu xong mốc ${idx + 1}">
                <div style="flex:1;min-width:200px">
                  <div class="row" style="gap:6px;margin-bottom:4px"><span class="badge ${done ? 'ok' : 'soft'}">Mốc ${idx + 1}/${items.length}</span></div>
                  <h3 class="rm-ms-title">${esc(m.title)}</h3>
                  <p class="small muted" style="margin:4px 0 8px">${esc(m.desc)}</p>
                  <div class="rm-donewhen"><b>Xong khi:</b> ${esc(m.doneWhen)}</div>
                  ${stepsHtml}
                </div>
                <div class="rm-ms-acts">
                  <button type="button" class="btn sm ghost" data-outdated="milestone" data-oid="${esc(m.id)}" title="Báo mốc lộ trình lỗi thời để AI sửa ngay">${I('pen-line')}Báo lỗi thời</button>
                </div>
              </div>
            </div>`;
          }).join('')}</div>`;
      }

      const backHref = track.type === 'project' ? '#/du-an' : '#/lo-trinh';
      const backLabel = track.type === 'project' ? 'Dự án' : 'Lộ trình';
      const trackTodayHere = track.id === 'kotlin-android'
        ? renderTodayHereCard('kotlin')
        : (track.type === 'project' ? renderTodayHereCard('projects', { trackId: track.id }) : '');

      if (androidTestWidget) { androidTestWidget.destroy(); androidTestWidget = null; }

      view.innerHTML = page(`
        <div class="game-head">
          <a class="btn ghost sm" href="${backHref}">${I('chevron-left')}${backLabel}</a>
          <b>${esc(track.short || track.title)}</b>
          <span class="badge ${statusCls}">${esc(st.label)}</span>
          <span class="spacer"></span>
          <span class="badge soft">${pr.done}/${pr.total} (${pr.pct}%)</span>
        </div>
        ${trackTodayHere}
        <div class="card card-pad" style="margin-bottom:16px">
          <div class="row" style="gap:6px;margin-bottom:6px">
            <span class="badge soft">${I('calendar-days')}Gợi ý ${viDate(track.start)} – ${viDate(track.end)}</span>
            <span class="badge ok">Mở ngay · không khóa theo ngày</span>
          </div>
          <h2 style="margin:4px 0 6px;font-size:1.3rem">${esc(track.title)}</h2>
          <p class="small muted" style="margin:0 0 12px">${esc(track.summary)}</p>
          <div class="progress thin"><i style="width:${pr.pct}%"></i></div>
          ${Array.isArray(track.stack) && track.stack.length ? `<div class="row" style="gap:6px;margin-top:12px">${track.stack.map(s => `<span class="badge soft">${esc(s)}</span>`).join('')}</div>` : ''}
        </div>
        ${bodyHtml}`);

      if (track.type === 'project') {
        renderFolderInfo();
        renderMentorBox();
        if (isAndroidProject) {
          const tHost = $('#rmAndroidTestHost');
          if (tHost) {
            androidTestWidget = mountAndroidProjectTestWidget(tHost, track.id, {
              showProjectLink: false,
              initialResult: lastProjectTest,
              onResult: res => { lastProjectTest = res; },
              beforeRun: async () => {
                const dEl = $('#rmProjDir');
                const fEl = $('#rmProjFiles');
                if (dEl) dirDraft = dEl.value.trim();
                if (fEl) filesDraft = fEl.value;
                if (!dirDraft) {
                  toast('Nhập đường dẫn thư mục project Android ở trên trước khi chạy test nhé!', 'bad');
                  if (dEl) { dEl.focus(); dEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
                  return false;
                }
                const savedDir = (SET.roadmapProjects && SET.roadmapProjects[track.id] && SET.roadmapProjects[track.id].dir) || '';
                const savedFiles = (SET.roadmapProjects && SET.roadmapProjects[track.id] && SET.roadmapProjects[track.id].files) || '';
                if (dirDraft !== savedDir || filesDraft !== savedFiles) {
                  const chk = await saveAndCheckFolder(true);
                  if (!chk || !chk.exists) return false;
                }
                return true;
              },
            });
          }
        }
      }
    }

    render();
    if (track.type === 'project' && dirDraft) {
      api('/roadmap/project/files?projectId=' + encodeURIComponent(track.id)).then(info => {
        if (dead) return;
        folderInfo = info;
        renderFolderInfo();
      }).catch(() => {});
    }

    view.oninput = e => {
      if (e.target.id === 'rmProjDir') dirDraft = e.target.value;
      if (e.target.id === 'rmProjFiles') filesDraft = e.target.value;
      if (e.target.id === 'rmMentorQ') mentorNote = e.target.value;
    };
    view.onchange = e => {
      const stepCb = e.target.closest('[data-step-key]');
      if (stepCb) {
        handleStepCheckboxChange(stepCb);
        return;
      }
      const cb = e.target.closest('[data-tick]');
      if (!cb) return;
      const item = items.find(x => x.id === cb.dataset.tick);
      if (item) {
        toggleMilestoneDone(track, item);
        render();
      }
    };
    view.onclick = e => {
      const pk = e.target.closest('[data-peek-card]');
      if (pk) return openCardPeek(pk.dataset.peekCard);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'folder-save') return saveAndCheckFolder(false);
      if (act === 'mentor-run') return askMentor(b.dataset.mid || '');
      if (act === 'report-mentor') return report({ kind: 'project_mentor', projectId: track.id, review: S.roadmap.mentor[track.id] });
    };
  }

  function viewKotlinModule(moduleId) {
    ensureRoadmapState();
    const track = roadmapTrackById('kotlin-android');
    const mods = kotlinModulesList();
    const idx = mods.findIndex(m => m && m.id === moduleId);
    if (idx < 0) {
      view.innerHTML = page(`${head('Không tìm thấy module', 'Module Kotlin & Android này không tồn tại.', 'Kotlin & Android')}<div class="card card-pad"><a class="btn primary" href="#/kotlin">Về lộ trình Kotlin &amp; Android</a></div>`);
      return;
    }
    const mod = mods[idx];
    const prevMod = idx > 0 ? mods[idx - 1] : null;
    const nextMod = idx < mods.length - 1 ? mods[idx + 1] : null;
    const cards = cardsForList(mod.cardIds);
    const entry = kotlinEntry(mod.id);
    if (!entry.code && mod.exercise && mod.exercise.starterCode) entry.code = mod.exercise.starterCode;

    let tab = 'lesson'; // 'lesson' | 'quiz' | 'code'
    let dead = false;
    let lessonBusy = false, lessonErr = '', lessonDraft = '', lessonTimer = null;
    let quiz = { state: 'idle', src: 'ai', items: [], i: 0, picked: null, ok: 0, xp: 0, err: '', bufCount: null };
    let revBusy = false, revErr = '', revTimer = null;

    onCleanup(() => {
      dead = true;
      closeCardPeek();
      if (lessonTimer) { clearInterval(lessonTimer); lessonTimer = null; }
      if (revTimer) { clearInterval(revTimer); revTimer = null; }
    });

    api('/buffer/warm', 'POST', { kinds: ['kotlin_quiz'], moduleId: mod.id }).catch(() => {});
    api('/buffer/status').then(st => {
      if (dead) return;
      if (st && st.kotlin_quiz) {
        quiz.bufCount = st.kotlin_quiz.count;
        const el = $('[data-kqbuf]');
        if (el) el.textContent = st.kotlin_quiz.count + ' câu AI trong kho' + (st.kotlin_quiz.pending ? ' · đang soạn thêm' : '');
      }
    }).catch(() => {});

    const modPayload = { id: mod.id, title: mod.title, summary: mod.summary, objectives: mod.objectives || [] };
    const cardsPayload = cards.map(c => ({ id: c.id, concept: c.concept, summary: c.summary, key_points: c.key_points, pitfalls: c.pitfalls }));

    function markPartDone(part) {
      if (part === 'lesson' && !entry.lessonDone) {
        entry.lessonDone = true;
        gain(C.XP.kotlin_lesson, 'bài học đối thoại: ' + mod.title);
      } else if (part === 'quiz') {
        entry.quizDone = true;
      } else if (part === 'code' && !entry.codeDone) {
        entry.codeDone = true;
        gain(C.XP.kotlin_review, 'review code Kotlin: ' + mod.title);
      }
      progress('kotlin', 1);
      save();
      renderTabs();
    }

    function renderTabs() {
      const box = $('#ktTabBar');
      if (!box) return;
      const mp = C.kotlinModuleProgress(mod.id, S.roadmap.kotlin);
      box.innerHTML = `<div class="seg">
        <button class="${tab === 'lesson' ? 'on' : ''}" data-ktab="lesson">${mp.lesson ? I('check') : ''}1. Bài học đối thoại</button>
        <button class="${tab === 'quiz' ? 'on' : ''}" data-ktab="quiz">${mp.quiz ? I('check') : ''}2. Đoán kết quả code</button>
        <button class="${tab === 'code' ? 'on' : ''}" data-ktab="code">${mp.code ? I('check') : ''}3. Bài tập viết code</button>
      </div>`;
    }

    function renderDoneBtn() {
      const btn = $('#ktModDoneBtn');
      if (!btn) return;
      const done = !!S.roadmap.done[mod.id];
      btn.className = 'btn sm ' + (done ? 'ok' : '');
      btn.innerHTML = (done ? I('circle-check-big') + 'Đã xong module' : I('check') + 'Đánh dấu xong module');
    }

    function renderLessonPanel() {
      const box = $('#ktPanel');
      if (!box) return;
      const turns = entry.lessonTurns || [];
      const lastTutor = turns.slice().reverse().find(t => t.role === 'tutor');
      const chips = (lastTutor && !entry.lessonDone && Array.isArray(lastTutor.quick_replies)) ? lastTutor.quick_replies : [];

      if (!turns.length && !lessonBusy && !lessonErr) {
        box.innerHTML = `<div class="card card-pad center-col">
          <div class="big-emoji">💬</div>
          <h3>Bài học đối thoại · ${esc(mod.title)}</h3>
          <p class="muted">AI sẽ dạy từng ý nhỏ bám sát ${cards.length} thẻ kiến thức của module này, so sánh nhanh với TypeScript/React Native và đặt câu hỏi gợi mở để bạn hiểu sâu chứ không chỉ đọc lý thuyết.</p>
          <div class="row center"><button class="btn primary" data-act="lesson-start">${I('play')}Bắt đầu bài học đối thoại</button></div>
        </div>`;
        return;
      }

      const bubbles = turns.map(t => {
        if (t.role === 'learner') return `<div class="bubble me">${nl2br(t.text)}</div>`;
        return `<div class="bubble ai">
          <div>${nl2br(t.text)}</div>
          ${t.code ? `<pre class="kt-code-snip"><code>${esc(t.code)}</code></pre>` : ''}
          ${t.question ? `<div class="kt-q-prompt"><b>Gợi mở:</b> ${nl2br(t.question)}</div>` : ''}
        </div>`;
      }).join('');

      const takeawaysHtml = entry.lessonDone && (entry.takeaways || []).length
        ? `<div class="card card-pad model" style="margin-top:12px">
            <b>${I('circle-check-big')}Điểm cốt lõi cần nhớ</b>
            <ul style="margin:8px 0 0;padding-left:1.3em">${entry.takeaways.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <div class="row" style="margin-top:12px">
              <button class="btn sm primary" data-ktab="quiz">Sang phần 2: Đoán kết quả code${I('arrow-right')}</button>
              <button class="btn sm ghost" data-act="lesson-reset">${I('rotate-ccw')}Học lại từ đầu</button>
            </div>
          </div>`
        : '';

      const composerHtml = !lessonBusy && !entry.lessonDone && turns.length
        ? `<div class="card card-pad composer" style="margin-top:12px">
            ${chips.length ? `<div class="discuss-chips" style="margin-bottom:8px">${chips.map(ch => `<button class="discuss-chip" data-lchip="${esc(ch)}">${esc(ch)}</button>`).join('')}</div>` : ''}
            <textarea class="input" id="ktLessonMsg" rows="3" placeholder="Trả lời câu hỏi gợi mở hoặc hỏi lại chỗ chưa rõ… (Ctrl+Enter để gửi)">${esc(lessonDraft)}</textarea>
            <div class="row">
              <button class="btn primary" data-act="lesson-send">${I('send')}Gửi</button>
              <button class="btn sm ghost" data-act="lesson-finish">Tổng kết bài học</button>
              <span class="spacer"></span>
              <button class="btn sm ghost" data-act="lesson-reset">${I('rotate-ccw')}Học lại</button>
            </div>
          </div>`
        : '';

      box.innerHTML = `<div class="chat">
        ${bubbles}
        ${lessonBusy ? `<div class="bubble ai thinking"><span class="dots"><i></i><i></i><i></i></span>Gia sư Kotlin đang chuẩn bị… <span id="ktLEl">0</span>s</div>` : ''}
        ${lessonErr ? `<div class="bubble err">${esc(lessonErr)} <button class="btn sm" data-act="lesson-retry">${I('rotate-ccw')}Thử lại</button></div>` : ''}
      </div>${takeawaysHtml}${composerHtml}`;

      const ta = $('#ktLessonMsg');
      if (ta) ta.focus();
    }

    async function callLesson(finish) {
      if (lessonBusy) return;
      lessonBusy = true;
      lessonErr = '';
      renderLessonPanel();
      const t0 = Date.now();
      if (lessonTimer) clearInterval(lessonTimer);
      lessonTimer = setInterval(() => { const el = $('#ktLEl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
      try {
        const flat = entry.lessonTurns.map(t => ({
          role: t.role,
          text: t.role === 'tutor' ? [t.text, t.code ? '\n```\n' + t.code + '\n```' : '', t.question ? '\nQuestion: ' + t.question : ''].filter(Boolean).join('') : t.text,
        }));
        const r = await runAI('kotlin_lesson', { module: modPayload, cards: cardsPayload, turns: flat, finish: !!finish });
        if (lessonTimer) { clearInterval(lessonTimer); lessonTimer = null; }
        lessonBusy = false;
        entry.lessonTurns.push({ role: 'tutor', text: r.reply, code: r.code || '', question: r.question || '', quick_replies: r.quick_replies || [] });
        if (r.done) {
          entry.takeaways = r.takeaways || [];
          markPartDone('lesson');
        } else {
          save();
        }
        if (!dead && tab === 'lesson') renderLessonPanel();
      } catch (e) {
        if (lessonTimer) { clearInterval(lessonTimer); lessonTimer = null; }
        lessonBusy = false;
        lessonErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        if (!dead && tab === 'lesson') renderLessonPanel();
      }
    }

    function sendLesson(textOpt) {
      if (lessonBusy) return;
      const ta = $('#ktLessonMsg');
      const txt = (textOpt !== undefined ? String(textOpt) : (ta ? ta.value : lessonDraft)).trim();
      if (!txt) return toast('Nhập câu trả lời hoặc câu hỏi đã nhé', 'bad');
      lessonDraft = '';
      entry.lessonTurns.push({ role: 'learner', text: txt });
      save();
      callLesson(false);
    }

    function renderQuizPanel() {
      const box = $('#ktPanel');
      if (!box) return;
      if (quiz.state === 'loading') {
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>Đang lấy 5 câu đoán kết quả code Kotlin…</p><p class="small muted">Lấy từ kho soạn sẵn (<code>kotlin_quiz</code>) hoặc nhờ AI soạn mới cho module này.</p></div>`;
        return;
      }
      if (quiz.state === 'error') {
        box.innerHTML = `<div class="card card-pad"><div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}Chưa lấy được câu AI</div><p>${esc(quiz.err)}</p></div><div class="row" style="margin-top:12px"><button class="btn primary" data-act="quiz-ai">${I('rotate-ccw')}Thử lại</button><button class="btn" data-act="quiz-local">Chơi bộ offline ngay</button></div></div>`;
        return;
      }
      if (quiz.state === 'done') {
        box.innerHTML = `<div class="card card-pad center-col endcard">
          <div class="big-emoji">${quiz.ok >= Math.ceil(quiz.items.length * 0.8) ? '🎯' : '⚡'}</div>
          <h2>Xong lượt đoán kết quả code!</h2>
          <p class="muted">Đọc hiểu code trước khi chạy giúp nhớ sâu cơ chế null safety, scope function, coroutine và Compose.</p>
          <div class="endstats">
            <div><b>${quiz.ok}/${quiz.items.length}</b><span>Số câu đúng</span></div>
            <div><b>+${quiz.xp}</b><span>XP</span></div>
          </div>
          <div class="row center">
            <button class="btn primary" data-act="quiz-ai">${I('rotate-ccw')}Lượt 5 câu AI mới</button>
            <button class="btn" data-ktab="code">Sang phần 3: Bài tập viết code${I('arrow-right')}</button>
          </div>
        </div>`;
        return;
      }
      if (quiz.state === 'idle') {
        box.innerHTML = `<div class="card card-pad">
          <div class="row" style="margin-bottom:8px">
            <b>${I('zap')}Đoán kết quả đoạn code Kotlin</b>
            <span class="spacer"></span>
            <span class="badge soft" data-kqbuf>${quiz.bufCount !== null ? quiz.bufCount + ' câu AI trong kho' : 'Kho soạn sẵn AI'}</span>
          </div>
          <p class="small muted" style="margin:0 0 14px">Đọc đoạn code ngắn dựa trên các thẻ của module <b>${esc(mod.title)}</b>, đoán kết quả in ra hoặc hành vi chạy rồi xem giải thích ngay. Hỗ trợ phím <code>1–4</code> và <code>Enter</code>.</p>
          <div class="row">
            <button class="btn primary" data-act="quiz-ai">${I('sparkles')}Chơi 5 câu AI (kho soạn sẵn)</button>
            <button class="btn" data-act="quiz-local">${I('play')}Chơi nhanh 5 câu offline</button>
          </div>
        </div>`;
        return;
      }

      const q = quiz.items[quiz.i];
      const pct = Math.round((100 * (quiz.i + (quiz.picked !== null ? 1 : 0))) / Math.max(1, quiz.items.length));
      box.innerHTML = `<div class="card q-card">
        <div class="progress"><i style="width:${pct}%"></i></div>
        <div class="q-inner">
          <div class="q-meta">
            <span class="badge soft">Câu ${quiz.i + 1}/${quiz.items.length}</span>
            <span class="badge">${esc(q.topic || 'Kotlin')}</span>
            <span class="badge soft">${quiz.src === 'local' ? 'Offline' : 'AI soạn sẵn'}</span>
            <span class="spacer"></span>
            ${quiz.src === 'ai' ? `<button type="button" class="btn ghost sm" data-act="drop-kq" title="Bỏ câu đoán code AI lỗi thời/sai này">${I('trash-2')}Bỏ câu này</button>` : ''}
            <span>Đúng <b>${quiz.ok}</b></span>
          </div>
          <pre class="kt-code-snip"><code>${esc(q.code)}</code></pre>
          <div class="q-body" style="margin-top:12px">${esc(q.question_vi)}</div>
          <div class="opts">${q.options.map((o, j) => {
            let cls = '';
            if (quiz.picked !== null) cls = j === q.answer ? ' right' : (j === quiz.picked ? ' wrong' : ' dim');
            return `<button class="opt${cls}" data-qopt="${j}" ${quiz.picked !== null ? 'disabled' : ''}><span class="key">${j + 1}</span><span class="txt">${esc(o)}</span></button>`;
          }).join('')}</div>
          ${quiz.picked !== null ? `<div class="explain ${quiz.picked === q.answer ? 'ok' : 'bad'}"><div class="verdict">${I(quiz.picked === q.answer ? 'circle-check-big' : 'circle-x')}${quiz.picked === q.answer ? 'Chuẩn xác!' : 'Chưa đúng rồi'}</div><p>${esc(q.explain_vi)}</p></div>` : ''}
        </div>
        ${quiz.picked !== null ? `<div class="q-foot"><button class="btn ghost sm" data-act="report-kq">${I('flag')}Báo sai</button><span class="spacer"></span><button class="btn primary" data-act="quiz-next">${quiz.i < quiz.items.length - 1 ? 'Câu tiếp theo' : 'Xem kết quả'} <kbd>Enter</kbd></button></div>` : ''}
      </div>`;
    }

    async function startQuizAI() {
      quiz = Object.assign(quiz, { state: 'loading', src: 'ai', items: [], i: 0, picked: null, ok: 0, xp: 0, err: '' });
      renderQuizPanel();
      try {
        let items = [];
        try {
          const r = await api('/buffer/take?kind=kotlin_quiz&moduleId=' + encodeURIComponent(mod.id) + '&n=5&wait=1');
          items = (r && Array.isArray(r.items)) ? r.items : [];
        } catch (be) { /* thử gọi trực tiếp bên dưới */ }
        if (!items.length) {
          items = await runAI('kotlin_quiz', { n: 5, module: modPayload, cards: cardsPayload });
        }
        if (dead) return;
        if (!Array.isArray(items) || !items.length) throw new Error('Không nhận được câu hỏi nào');
        quiz.items = items.slice(0, 5);
        quiz.state = 'active';
        if (tab === 'quiz') renderQuizPanel();
      } catch (e) {
        if (dead) return;
        quiz.state = 'error';
        quiz.err = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại, hoặc chơi bộ offline.' : e.message;
        if (tab === 'quiz') renderQuizPanel();
      }
    }

    function startQuizLocal() {
      const same = C.LOCAL_KOTLIN_QUIZ.filter(q => q.moduleId === mod.id);
      const rest = C.shuffle(C.LOCAL_KOTLIN_QUIZ.filter(q => q.moduleId !== mod.id));
      const pool = same.concat(rest).slice(0, 5).map(q => {
        const ans = q.options[q.answer];
        const opts = C.shuffle(q.options);
        return Object.assign({}, q, { options: opts, answer: opts.indexOf(ans) });
      });
      quiz = Object.assign(quiz, { state: 'active', src: 'local', items: pool, i: 0, picked: null, ok: 0, xp: 0, err: '' });
      renderQuizPanel();
    }

    function pickQuizOpt(j) {
      if (tab !== 'quiz' || quiz.state !== 'active' || quiz.picked !== null) return;
      const q = quiz.items[quiz.i];
      if (!q || j < 0 || j >= q.options.length) return;
      quiz.picked = j;
      if (j === q.answer) { quiz.ok++; quiz.xp += C.XP.kotlin_quiz_ok; beepShort(); }
      renderQuizPanel();
    }

    function nextQuiz() {
      if (tab !== 'quiz' || quiz.state !== 'active' || quiz.picked === null) return;
      if (quiz.i < quiz.items.length - 1) {
        quiz.i++;
        quiz.picked = null;
        renderQuizPanel();
        return;
      }
      quiz.state = 'done';
      if (quiz.ok > (entry.quizBest || 0)) entry.quizBest = quiz.ok;
      if (quiz.xp > 0) addXp(quiz.xp);
      markPartDone('quiz');
      if (quiz.ok === quiz.items.length) celebrate();
      renderQuizPanel();
    }

    async function dropKotlinQuizQuestion() {
      if (tab !== 'quiz' || quiz.state !== 'active' || quiz.src !== 'ai') return;
      const q = quiz.items[quiz.i];
      if (!q) return;
      await dropBufferItem('kotlin_quiz', q, { moduleId: mod.id });
      if (dead) return;
      if (quiz.picked !== null) {
        toast('Đã bỏ câu này');
        return nextQuiz();
      }
      let replacement = null;
      try {
        const r = await api('/buffer/take?kind=kotlin_quiz&moduleId=' + encodeURIComponent(mod.id) + '&n=1');
        const cand = r && Array.isArray(r.items) ? r.items[0] : null;
        if (cand && (!cand.id || !quiz.items.some(x => x && x.id === cand.id))) replacement = cand;
      } catch (e) { /* bỏ qua */ }
      if (dead) return;
      if (replacement) {
        quiz.items[quiz.i] = replacement;
        quiz.picked = null;
        toast('Đã bỏ câu này và lấy câu mới');
        return renderQuizPanel();
      }
      quiz.items.splice(quiz.i, 1);
      toast('Đã bỏ câu này');
      if (!quiz.items.length) {
        quiz.state = 'idle';
        return renderQuizPanel();
      }
      if (quiz.i >= quiz.items.length) {
        quiz.state = 'done';
        if (quiz.ok > (entry.quizBest || 0)) entry.quizBest = quiz.ok;
        if (quiz.xp > 0) addXp(quiz.xp);
        markPartDone('quiz');
        return renderQuizPanel();
      }
      quiz.picked = null;
      renderQuizPanel();
    }

    function renderCodeReview() {
      const box = $('#ktRevBox');
      if (!box) return;
      if (revBusy) {
        box.innerHTML = `<div class="card card-pad center-col"><div class="spinner"></div><p>Neon đang review code Kotlin của bạn… <b id="ktREl">0</b> giây</p><p class="small muted">Kiểm tra cú pháp, null safety, yêu cầu đề bài và gợi ý viết đúng idiom Kotlin.</p></div>`;
        return;
      }
      if (revErr) {
        box.innerHTML = `<div class="card card-pad"><div class="explain bad" style="margin-top:0"><div class="verdict">${I('circle-alert')}Chưa review được code Kotlin</div><p>${esc(revErr)}</p></div><div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="code-review">${I('rotate-ccw')}Thử lại</button></div></div>`;
        return;
      }
      const rv = entry.review;
      if (!rv) {
        box.innerHTML = `<div class="card card-pad small muted">Viết lời giải Kotlin ở ô trên rồi bấm <b>Nhờ Neon review code</b> — AI đọc code và nhận xét trực tiếp, không cần chạy trên máy (muốn chạy thử thì dán vào Playground, không bắt buộc).</div>`;
        return;
      }
      box.innerHTML = `<div class="card card-pad dsa-review-card">
        <div class="row">
          <b>${I('sparkles')}Review code Kotlin · Neon</b>
          <span class="badge ${rv.passed ? 'ok' : 'warn'}">${rv.passed ? 'Đạt yêu cầu' : 'Cần chỉnh thêm'}</span>
          <span class="score-chip">${rv.score}<small>/5</small></span>
          <span class="spacer"></span>
          ${rv.t ? `<span class="small muted">${fmtDate(rv.t)}</span>` : ''}
        </div>
        <p class="dsa-rev-summary">${nl2br(rv.summary_vi)}</p>
        <div class="directions" style="margin-bottom:0"><b>Tính đúng đắn &amp; null safety:</b> ${nl2br(rv.correctness_vi)}</div>
        ${(rv.issues || []).length ? `<div class="dsa-rev-sec"><div class="res-title">Điểm cần sửa</div>${rv.issues.map(x => `<div class="issue"><div>${x.line_or_part ? `<code>${esc(x.line_or_part)}</code> · ` : ''}${esc(x.problem_vi)}</div>${x.fix_kotlin ? `<span>Gợi ý sửa: <code>${esc(x.fix_kotlin)}</code></span>` : ''}</div>`).join('')}</div>` : ''}
        ${(rv.idiomatic_tips_vi || []).length ? `<div class="dsa-rev-sec"><div class="res-title">Mẹo viết chuẩn idiom Kotlin</div><ul class="dsa-rev-list">${rv.idiomatic_tips_vi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <details class="dsa-rev-sec" ${rv.passed ? '' : 'open'}>
          <summary><b>Code Kotlin mẫu đã tối ưu</b></summary>
          <pre class="kt-code-snip" style="margin-top:8px"><code>${esc(rv.improved_code)}</code></pre>
          <div class="row" style="margin-top:6px"><button class="btn sm ghost" data-act="copy-improved">Sao chép code mẫu</button></div>
        </details>
        ${rv.next_challenge_vi ? `<div class="small muted"><b>Thử thách thêm:</b> ${esc(rv.next_challenge_vi)}</div>` : ''}
        <div class="row" style="margin-top:6px"><button class="btn sm ghost" data-act="report-kt-rev">${I('flag')}Báo sai</button></div>
      </div>`;
    }

    function renderCodePanel() {
      const box = $('#ktPanel');
      if (!box) return;
      const ex = mod.exercise || { title: 'Bài tập viết code', prompt_vi: 'Viết một đoạn code Kotlin áp dụng kiến thức của module này.', requirements: [], starterCode: 'fun main() {\n  \n}\n' };
      box.innerHTML = `
        <div class="card card-pad" style="margin-bottom:12px">
          <div class="row" style="margin-bottom:8px">
            <b>${I('code-xml')}${esc(ex.title)}</b>
            <span class="spacer"></span>
            <a class="btn sm ghost" href="https://play.kotlinlang.org" target="_blank" rel="noopener" title="Không bắt buộc — muốn chạy thử thì dán vào Playground">${I('external-link')}Playground (không bắt buộc)</a>
          </div>
          <p style="margin:0 0 10px">${nl2br(ex.prompt_vi)}</p>
          ${(ex.requirements || []).length ? `<div class="res-title">Yêu cầu</div><ul class="dsa-rev-list">${ex.requirements.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
        </div>
        <div class="card card-pad dsa-editor-card" style="margin-bottom:12px">
          <div class="dsa-editor-head">
            <span class="badge soft">Kotlin</span>
            <span class="small muted">Tab chèn 2 dấu cách · Ctrl+Enter gửi Neon review (không cần chạy trên máy)</span>
            <span class="spacer"></span>
            <button class="btn sm ghost" data-act="copy-code">Sao chép code</button>
            <button class="btn sm ghost" data-act="reset-kt-code">${I('rotate-ccw')}Code mẫu</button>
          </div>
          <textarea id="ktCode" class="dsa-editor" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
          <div class="row">
            <button class="btn primary" data-act="code-review" ${revBusy ? 'disabled' : ''}>${I('sparkles')}${revBusy ? 'Đang review…' : 'Nhờ Neon review code'}</button>
            <a class="btn ghost" href="https://play.kotlinlang.org" target="_blank" rel="noopener">${I('external-link')}Muốn chạy thử thì dán vào Playground (không bắt buộc)</a>
          </div>
        </div>
        <div id="ktRevBox"></div>`;

      const ta = $('#ktCode');
      ta.value = entry.code || ex.starterCode || '';
      ta.addEventListener('input', () => { entry.code = ta.value; save(); });
      attachCodeEditorKeys(ta, val => { entry.code = val; save(); }, () => runCodeReview());
      renderCodeReview();
    }

    async function runCodeReview() {
      if (revBusy) return;
      const ta = $('#ktCode');
      if (ta) entry.code = ta.value;
      const code = String(entry.code || '').trim();
      if (!code) return toast('Viết code Kotlin trước khi gửi review nhé!', 'bad');
      save(true);
      revBusy = true;
      revErr = '';
      renderCodeReview();
      const t0 = Date.now();
      if (revTimer) clearInterval(revTimer);
      revTimer = setInterval(() => { const el = $('#ktREl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
      try {
        const r = await runAI('kotlin_review', {
          module: modPayload,
          exercise: mod.exercise || {},
          cards: cardsPayload,
          code,
        });
        if (revTimer) { clearInterval(revTimer); revTimer = null; }
        revBusy = false;
        entry.review = Object.assign({ t: Date.now() }, r);
        markPartDone('code');
        if (r.passed) celebrate();
        if (!dead && tab === 'code') renderCodeReview();
      } catch (e) {
        if (revTimer) { clearInterval(revTimer); revTimer = null; }
        revBusy = false;
        revErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        if (!dead && tab === 'code') renderCodeReview();
      }
    }

    function renderActivePanel() {
      renderTabs();
      if (tab === 'lesson') renderLessonPanel();
      else if (tab === 'quiz') renderQuizPanel();
      else renderCodePanel();
    }

    view.innerHTML = page(`
      <div class="game-head">
        <a class="btn ghost sm" href="#/lo-trinh/kotlin-android">${I('chevron-left')}16 Module (cũ)</a>
        <b>Module ${String(mod.number || (idx + 1)).padStart(2, '0')} · ${esc(mod.title)}</b>
        <span class="spacer"></span>
        <div class="row">
          <a class="btn sm ghost" href="#/kotlin">${I('code-xml')}Xưởng Kotlin</a>
          ${prevMod ? `<a class="btn sm ghost" href="#/lo-trinh/kotlin/${encodeURIComponent(prevMod.id)}">${I('chevron-left')}Trước</a>` : ''}
          ${nextMod ? `<a class="btn sm ghost" href="#/lo-trinh/kotlin/${encodeURIComponent(nextMod.id)}">Tiếp${I('chevron-right')}</a>` : ''}
          <button type="button" class="btn sm ghost" data-outdated="milestone" data-oid="${esc(mod.id)}" title="Báo module Kotlin lỗi thời để AI sửa ngay">${I('pen-line')}Báo lỗi thời</button>
          <button class="btn sm" id="ktModDoneBtn" data-act="toggle-mod-done"></button>
        </div>
      </div>
      <div class="card card-pad" style="margin-bottom:14px">
        <p style="margin:0 0 8px">${esc(mod.summary)}</p>
        ${(mod.objectives || []).length ? `<ul class="dsa-rev-list" style="margin-bottom:10px">${mod.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
        <div class="rm-donewhen"><b>Xong khi:</b> ${esc(mod.doneWhen)}</div>
        ${renderCardChips(mod.cardIds)}
      </div>
      <div class="row" style="margin-bottom:14px" id="ktTabBar"></div>
      <div id="ktPanel"></div>`, 'narrow');

    renderDoneBtn();
    renderActivePanel();

    view.oninput = e => {
      if (e.target.id === 'ktLessonMsg') lessonDraft = e.target.value;
    };
    view.onclick = e => {
      const pk = e.target.closest('[data-peek-card]');
      if (pk) return openCardPeek(pk.dataset.peekCard);
      const kt = e.target.closest('[data-ktab]');
      if (kt) { tab = kt.dataset.ktab; return renderActivePanel(); }
      const lc = e.target.closest('[data-lchip]');
      if (lc) return sendLesson(lc.dataset.lchip);
      const qo = e.target.closest('[data-qopt]');
      if (qo) return pickQuizOpt(Number(qo.dataset.qopt));
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'toggle-mod-done') { toggleMilestoneDone(track, mod); renderDoneBtn(); return; }
      if (act === 'lesson-start' || act === 'lesson-retry') return callLesson(false);
      if (act === 'lesson-send') return sendLesson();
      if (act === 'lesson-finish') return callLesson(true);
      if (act === 'lesson-reset') {
        if (!confirm('Bắt đầu lại cuộc đối thoại bài học này từ đầu?')) return;
        entry.lessonTurns = [];
        entry.lessonDone = false;
        entry.takeaways = [];
        lessonDraft = '';
        save();
        renderTabs();
        return callLesson(false);
      }
      if (act === 'quiz-ai') return startQuizAI();
      if (act === 'quiz-local') return startQuizLocal();
      if (act === 'quiz-next') return nextQuiz();
      if (act === 'drop-kq') return dropKotlinQuizQuestion();
      if (act === 'report-kq') return report({ kind: 'kotlin_quiz', moduleId: mod.id, item: quiz.items[quiz.i] });
      if (act === 'code-review') return runCodeReview();
      if (act === 'reset-kt-code') {
        if (!confirm('Khôi phục code Kotlin mẫu ban đầu?')) return;
        entry.code = (mod.exercise && mod.exercise.starterCode) || '';
        const ta = $('#ktCode');
        if (ta) ta.value = entry.code;
        save();
        toast('Đã khôi phục code mẫu', 'ok');
        return;
      }
      if (act === 'copy-code' || act === 'copy-improved') {
        const text = act === 'copy-improved' ? ((entry.review && entry.review.improved_code) || '') : (($('#ktCode') && $('#ktCode').value) || entry.code || '');
        if (navigator.clipboard && text) navigator.clipboard.writeText(text).then(() => toast('Đã sao chép code Kotlin (muốn chạy thử thì dán vào play.kotlinlang.org — không bắt buộc).', 'ok')).catch(() => toast('Không sao chép tự động được, bạn chọn và Ctrl+C nhé', 'bad'));
        return;
      }
      if (act === 'report-kt-rev') return report({ kind: 'kotlin_review', moduleId: mod.id, review: entry.review });
    };
    document.onkeydown = e => {
      if (e.key === 'Escape' && !document.getElementById('outdatedModal') && document.getElementById('cardPeekModal')) { closeCardPeek(); return; }
      if (tab === 'lesson' && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target && e.target.id === 'ktLessonMsg') {
        e.preventDefault();
        return sendLesson();
      }
      if (tab === 'quiz' && quiz.state === 'active') {
        const inField = e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT');
        if (!inField && quiz.picked === null && /^[1-4]$/.test(e.key)) { e.preventDefault(); return pickQuizOpt(Number(e.key) - 1); }
        if (!inField && quiz.picked !== null && e.key === 'Enter') { e.preventDefault(); return nextQuiz(); }
      }
    };
  }

  // ================= XƯỞNG KOTLIN (Đợt N: học bằng code thật, chấm bằng test thật) =================
  function ensureKotlinLab() {
    S.kotlinLab = C.normalizeKotlinLab(S.kotlinLab);
    return S.kotlinLab;
  }

  function highlightCodeReadOnly(code, lang) {
    const raw = String(code === undefined || code === null ? '' : code);
    if (window.CodeEditor && typeof window.CodeEditor.highlightHtml === 'function') {
      return window.CodeEditor.highlightHtml(raw, lang || 'kotlin', []).replace(/\n$/, '');
    }
    return esc(raw);
  }

  function loadKotlinChapter(chId) {
    const id = String(chId || '').trim();
    if (!C.kotlinIsChapterId(id)) return Promise.resolve(null);
    if (KOTLIN_CHAPTERS[id]) return Promise.resolve(KOTLIN_CHAPTERS[id]);
    if (kotlinChapterPromises[id]) return kotlinChapterPromises[id];
    const p = fetch('data/kotlin/lessons/' + encodeURIComponent(id) + '.json', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && data.id) KOTLIN_CHAPTERS[id] = data;
        return data || null;
      })
      .catch(() => null)
      .finally(() => { delete kotlinChapterPromises[id]; });
    kotlinChapterPromises[id] = p;
    return p;
  }

  function checkKotlinStatus(warm) {
    return api('/kotlin/status' + (warm ? '?warm=1' : ''))
      .then(st => {
        kotlinStatus = st;
        if (st && st.warm) kotlinWarm = true;
        return st;
      })
      .catch(e => {
        const errSt = { ok: false, error: (e && e.message) || 'Không kết nối được server để kiểm tra Kotlin' };
        kotlinStatus = errSt;
        return errSt;
      });
  }

  function formatKotlinStatusLine(st) {
    if (!st || !st.ok) return 'Chưa tìm thấy trình biên dịch Kotlin';
    const rawVer = String(st.version || '').trim();
    const vm = rawVer.match(/^(\d+\.\d+)/);
    const verLabel = vm ? ('Kotlin ' + vm[1]) : (rawVer ? ('Kotlin ' + rawVer) : 'Kotlin');
    const src = String(st.source || '');
    let srcLabel = 'dùng trình biên dịch kotlinc trên máy';
    if (/IntelliJ/i.test(src)) srcLabel = 'dùng trình biên dịch trong IntelliJ IDEA';
    else if (/Android Studio/i.test(src)) srcLabel = 'dùng trình biên dịch trong Android Studio';
    else if (src) srcLabel = 'dùng trình biên dịch tại ' + src;
    return verLabel + ' · ' + srcLabel;
  }

  function renderKotlinStatusBanner(st, checking) {
    if (checking && !st) {
      return `<div class="ktl-status-bar is-checking"><span class="ktl-sdot"></span><span>Đang kiểm tra trình biên dịch Kotlin…</span></div>`;
    }
    if (st && st.ok) {
      const readyNote = (kotlinWarm || st.warm) ? 'Máy chủ biên dịch sẵn sàng (~0,5 giây/lần)' : 'Đang khởi động sẵn máy chủ biên dịch nền…';
      return `<div class="ktl-status-bar is-ok">
        <span class="ktl-sdot"></span>
        <span><b>${esc(formatKotlinStatusLine(st))}</b> <span class="muted">· ${esc(readyNote)}</span></span>
      </div>`;
    }
    return `<div class="card card-pad ktl-missing-box">
      <div class="row" style="align-items:flex-start;gap:10px">
        ${I('circle-alert')}
        <div style="flex:1;min-width:0">
          <b>Chưa tìm thấy trình biên dịch Kotlin trên máy</b>
          <p class="small muted" style="margin:4px 0 8px">${esc((st && st.error) || 'Cần trình biên dịch Kotlin để chạy ví dụ và chấm bài tập trực tiếp.')}</p>
          <ul class="small" style="margin:0 0 10px;padding-left:1.3em">
            <li><b>Cách 1 (khuyên dùng):</b> Cài <b>IntelliJ IDEA Community</b> (miễn phí) — Trạm học tự nhận trình biên dịch Kotlin và Java có sẵn bên trong, không cần cài thêm gì.</li>
            <li><b>Cách 2:</b> Nếu đã cài IntelliJ IDEA, Android Studio hoặc <code>kotlinc</code> ở thư mục khác, vào <b>Cài đặt → Thư mục Kotlin / IntelliJ IDEA (<code>kotlinHome</code>)</b> để chỉ đường dẫn.</li>
          </ul>
          <div class="row">
            <a class="btn sm primary" href="#/cai-dat">${I('settings-2')}Mở Cài đặt (kotlinHome)</a>
            <button type="button" class="btn sm" data-ktl-recheck ${checking ? 'disabled' : ''}>${I('rotate-ccw')}${checking ? 'Đang kiểm tra…' : 'Kiểm tra lại'}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function attachKotlinEditorKeys(ta, onUpdate, onCtrlEnter, getEditor) {
    ta.addEventListener('keydown', e => {
      if (onCtrlEnter && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        return onCtrlEnter(e.shiftKey);
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const val = ta.value, start = ta.selectionStart, end = ta.selectionEnd;
        if (e.shiftKey) {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const lines = val.slice(lineStart, end).split('\n');
          let removedFirst = 0, totalRemoved = 0;
          const updated = lines.map((ln, li) => {
            const m = ln.match(/^ {1,4}|\t/);
            if (!m) return ln;
            const n = m[0].length;
            if (li === 0) removedFirst = n;
            totalRemoved += n;
            return ln.slice(n);
          }).join('\n');
          ta.value = val.slice(0, lineStart) + updated + val.slice(end);
          ta.selectionStart = Math.max(lineStart, start - removedFirst);
          ta.selectionEnd = Math.max(ta.selectionStart, end - totalRemoved);
        } else if (start === end) {
          ta.value = val.slice(0, start) + '    ' + val.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 4;
        } else {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const lines = val.slice(lineStart, end).split('\n');
          ta.value = val.slice(0, lineStart) + lines.map(ln => '    ' + ln).join('\n') + val.slice(end);
          ta.selectionStart = start + 4;
          ta.selectionEnd = end + lines.length * 4;
        }
        if (onUpdate) onUpdate(ta.value);
        const ed = getEditor && getEditor();
        if (ed) ed.refresh();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = ta.value, start = ta.selectionStart, end = ta.selectionEnd;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const lineBefore = val.slice(lineStart, start);
        const baseIndent = (lineBefore.match(/^[ \t]*/) || [''])[0];
        const trimmed = lineBefore.trimEnd();
        const extra = (trimmed.endsWith('{') || trimmed.endsWith('(')) ? '    ' : '';
        const ins = '\n' + baseIndent + extra;
        ta.value = val.slice(0, start) + ins + val.slice(end);
        ta.selectionStart = ta.selectionEnd = start + ins.length;
        if (onUpdate) onUpdate(ta.value);
        const ed = getEditor && getEditor();
        if (ed) ed.refresh();
      }
    });
  }

  function renderKotlinRunResultHtml(r) {
    if (!r) return '';
    if (r.ok === false) {
      return `<div class="ktl-err-box"><div class="ktl-err-title">${I('circle-alert')}<b>Không chạy được Kotlin</b></div><div class="ktl-err-body">${esc(r.error || 'Chưa tìm thấy trình biên dịch Kotlin')}</div></div>`;
    }
    const msMeta = [typeof r.compileMs === 'number' ? 'biên dịch ' + r.compileMs + ' ms' : '', typeof r.runMs === 'number' ? 'chạy ' + r.runMs + ' ms' : ''].filter(Boolean).join(' · ');
    if (r.verdict === 'OK') {
      const out = String(r.stdout || '');
      return `<div class="ktl-run-out is-ok">
        <div class="ktl-run-out-head"><b>${I('circle-check-big')}Kết quả chạy</b>${msMeta ? `<span class="small muted">${esc(msMeta)}</span>` : ''}</div>
        <pre class="ktl-out-pre">${out ? esc(out) : '<span class="muted">(chương trình không in gì ra stdout)</span>'}</pre>
        ${r.stderr ? `<pre class="ktl-out-pre is-err">${esc(r.stderr)}</pre>` : ''}
      </div>`;
    }
    if (r.verdict === 'Compile Error') {
      const diagList = Array.isArray(r.diagnostics) ? r.diagnostics : [];
      return `<div class="ktl-err-box">
        <div class="ktl-err-title">${I('circle-x')}<b>Lỗi biên dịch</b>${msMeta ? `<span class="small muted">${esc(msMeta)}</span>` : ''}</div>
        <div class="ktl-err-body">
          ${r.error ? `<div style="margin-bottom:6px">${esc(r.error)}</div>` : ''}
          ${diagList.length ? `<ul class="ktl-diag-ul">${diagList.slice(0, 6).map(d => `<li><b>Dòng ${d.line}:${d.col}</b> ${esc(d.message)}${d.hint ? `<div class="small muted">→ ${esc(d.hint)}</div>` : ''}</li>`).join('')}</ul>` : '<div>Biên dịch không thành công.</div>'}
        </div>
      </div>`;
    }
    const cls = r.verdict === 'Time Limit Exceeded' ? ' warn' : '';
    const title = r.verdict === 'No Main' ? 'Chưa có hàm main()' : r.verdict === 'Time Limit Exceeded' ? 'Quá thời gian chạy' : 'Lỗi khi chạy';
    return `<div class="ktl-err-box${cls}">
      <div class="ktl-err-title">${I(r.verdict === 'Time Limit Exceeded' ? 'clock' : 'circle-alert')}<b>${esc(title)}</b>${msMeta ? `<span class="small muted">${esc(msMeta)}</span>` : ''}</div>
      <div class="ktl-err-body">
        ${r.error ? `<div>${esc(r.error)}</div>` : ''}
        ${r.stderr ? `<pre class="ktl-out-pre is-err">${esc(r.stderr)}</pre>` : ''}
        ${r.stdout ? `<div class="small muted" style="margin-top:6px">Đã in trước khi dừng:</div><pre class="ktl-out-pre">${esc(r.stdout)}</pre>` : ''}
      </div>
    </div>`;
  }

  // Khối bài tập Kotlin dùng chung cho từng bài tập trong bài học và Project cuối chương.
  function mountKotlinExerciseWidget(hostEl, ex, opts) {
    const o = opts || {};
    const lab0 = ensureKotlinLab();
    const exId = ex.id;
    const hints = Array.isArray(ex.hints) ? ex.hints : [];
    const hasIoStdin = Array.isArray(ex.tests) && ex.tests.some(t => t && typeof t.stdin === 'string' && t.stdin.length > 0);

    let editor = null;
    let dead = false;
    let checking = false;
    let runningTry = false;
    let lastCheck = null;
    let lastRun = null;
    let showSolution = false;
    let stdinDraft = (hasIoStdin && ex.tests.find(t => t && t.stdin) ? ex.tests.find(t => t && t.stdin).stdin : '');
    let aiBusy = false;
    let aiErr = '';
    let aiTimer = null;
    let draftTimer = null;
    let draftDirty = false;

    const getExState = () => {
      const l = ensureKotlinLab();
      return (l.exercises[exId] && typeof l.exercises[exId] === 'object') ? l.exercises[exId] : {};
    };
    const isSolved = () => C.kotlinIsExerciseDone(getExState());

    const initialCode = (typeof lab0.drafts[exId] === 'string') ? lab0.drafts[exId] : (ex.starter || '');
    const levelLabel = o.isProject ? 'Project cuối chương' : ('Mức ' + (ex.level || 1));

    hostEl.innerHTML = `<div class="card card-pad ktl-ex-card">
      <div class="ktl-ex-head">
        <div class="row" style="gap:8px;flex:1;min-width:200px">
          <span class="badge ${o.isProject ? 'warn' : 'soft'}">${esc(levelLabel)}</span>
          <h3 class="ktl-ex-title">${esc(ex.title)}</h3>
          <span id="ktlExSolvedBadge">${isSolved() ? `<span class="badge ok">${I('circle-check-big')}Đã đạt</span>` : ''}</span>
        </div>
        <div class="row" style="gap:6px">
          <span class="small muted" id="ktlDraftNote"></span>
          <button type="button" class="btn sm ghost" data-ex-act="reset" title="Khôi phục code khởi đầu">${I('rotate-ccw')}Khôi phục</button>
        </div>
      </div>
      <div class="ktl-md ktl-ex-prompt">${C.renderSimpleMarkdown(ex.prompt)}</div>
      <div class="ktl-editor-shell">
        <textarea id="ktlExCode" class="ktl-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
      </div>
      <div id="ktlStdinWrap" class="ktl-stdin-wrap" style="display:none">
        <label class="small muted">Đầu vào mẫu (<code>stdin</code> khi bấm Chạy thử):</label>
        <textarea id="ktlStdin" class="input ktl-stdin-ta" rows="2" placeholder="Nhập dữ liệu cho readln() nếu cần…">${esc(stdinDraft)}</textarea>
      </div>
      <div class="row ktl-ex-bar">
        <button type="button" class="btn primary" id="ktlCheckBtn" data-ex-act="check">${I('check')}Chấm <kbd>Ctrl+Enter</kbd></button>
        <button type="button" class="btn" id="ktlRunTryBtn" data-ex-act="run-try" style="display:none">${I('play')}Chạy thử</button>
        <span class="spacer"></span>
        <span class="small muted">Tab chèn 4 dấu cách · tự lưu nháp</span>
      </div>
      <div id="ktlCheckOut"></div>
      <div id="ktlRunOut"></div>
      <div id="ktlAiReviewBox"></div>
      <div class="ktl-hints-panel" id="ktlHintsPanel"></div>
    </div>`;

    const ta = hostEl.querySelector('#ktlExCode');
    ta.value = initialCode;

    function flushDraft(immediate) {
      clearTimeout(draftTimer);
      draftTimer = null;
      if (!draftDirty || !ta) return;
      draftDirty = false;
      const l = ensureKotlinLab();
      l.drafts[exId] = ta.value;
      save(immediate);
      const note = hostEl.querySelector('#ktlDraftNote');
      if (note && !dead) note.textContent = 'Đã lưu nháp';
    }

    function scheduleDraft() {
      draftDirty = true;
      const note = hostEl.querySelector('#ktlDraftNote');
      if (note) note.textContent = 'Đang lưu nháp…';
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => flushDraft(false), 1000);
    }

    function syncMainButton() {
      const hasMain = C.kotlinHasMain(ta.value);
      const runBtn = hostEl.querySelector('#ktlRunTryBtn');
      if (runBtn) runBtn.style.display = hasMain ? '' : 'none';
      const stdinWrap = hostEl.querySelector('#ktlStdinWrap');
      if (stdinWrap) {
        const needsStdin = hasMain && (hasIoStdin || /\breadln/.test(ta.value));
        stdinWrap.style.display = needsStdin ? '' : 'none';
      }
    }

    function syncActionBtns() {
      const cBtn = hostEl.querySelector('#ktlCheckBtn');
      if (cBtn) {
        cBtn.disabled = checking || runningTry;
        cBtn.innerHTML = checking ? `${I('timer')}Đang chấm…` : `${I('check')}Chấm <kbd>Ctrl+Enter</kbd>`;
      }
      const rBtn = hostEl.querySelector('#ktlRunTryBtn');
      if (rBtn) {
        rBtn.disabled = checking || runningTry;
        rBtn.innerHTML = runningTry ? `${I('timer')}Đang chạy…` : `${I('play')}Chạy thử`;
      }
      const sb = hostEl.querySelector('#ktlExSolvedBadge');
      if (sb) sb.innerHTML = isSolved() ? `<span class="badge ok">${I('circle-check-big')}Đã đạt</span>` : '';
    }

    function renderCheckResults() {
      const box = hostEl.querySelector('#ktlCheckOut');
      if (!box) return;
      if (checking) {
        const msg = kotlinWarm
          ? 'Đang biên dịch và chấm bài tập…'
          : 'Đang khởi động trình biên dịch Kotlin…';
        const sub = kotlinWarm
          ? 'Thường mất khoảng 0,5 giây.'
          : 'Lần đầu chấm có thể mất khoảng 5 giây; các lần sau chỉ khoảng 0,5 giây.';
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>${esc(msg)}</b><div class="small muted">${esc(sub)}</div></div></div>`;
        return;
      }
      if (!lastCheck) { box.innerHTML = ''; return; }
      const r = lastCheck;
      if (r.ok === false) {
        box.innerHTML = `<div class="ktl-err-box"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa chấm được bài</b></div><div class="ktl-err-body">${esc(r.error || 'Chưa tìm thấy trình biên dịch Kotlin')} <a href="#/cai-dat" style="text-decoration:underline;margin-left:6px">Mở Cài đặt</a></div></div>`;
        return;
      }
      const vCls = r.verdict === 'Accepted' ? 'ok' : r.verdict === 'Time Limit Exceeded' ? 'warn' : 'bad';
      const vIcon = r.verdict === 'Accepted' ? 'circle-check-big' : r.verdict === 'Time Limit Exceeded' ? 'clock' : 'circle-x';
      const vTitle = r.verdict === 'Accepted'
        ? 'Đạt hết ' + r.passed + '/' + r.total + ' test!'
        : r.verdict === 'Compile Error'
          ? 'Lỗi biên dịch'
          : r.verdict === 'Runtime Error'
            ? 'Lỗi khi chạy (' + (r.passed || 0) + '/' + (r.total || 0) + ' test đạt)'
            : r.verdict === 'Time Limit Exceeded'
              ? 'Quá thời gian chạy (' + (r.passed || 0) + '/' + (r.total || 0) + ' test đạt)'
              : 'Chưa đúng (' + (r.passed || 0) + '/' + (r.total || 0) + ' test đạt)';
      const msText = [typeof r.compileMs === 'number' ? 'biên dịch ' + r.compileMs + ' ms' : '', typeof r.runMs === 'number' ? 'chạy ' + r.runMs + ' ms' : ''].filter(Boolean).join(' · ');
      const diagHint = (r.verdict === 'Compile Error' && Array.isArray(r.diagnostics) && r.diagnostics.length)
        ? '<div class="small">Xem dòng gạch đỏ và gợi ý tiếng Việt ngay dưới ô code (bấm vào từng lỗi để nhảy tới đúng dòng).</div>'
        : '';
      const errBox = r.error
        ? `<div class="ktl-err-box" style="margin-top:8px"><div class="ktl-err-title">${I('circle-alert')}<b>Lỗi kiểm tra</b></div><div class="ktl-err-body">${esc(r.error)}</div></div>`
        : '';

      const results = Array.isArray(r.results) ? r.results : [];
      const rowsHtml = results.length
        ? `<div class="ktl-tests-list">${results.map(tc => {
            const stCls = tc.status === 'OK' ? 'ok' : tc.status === 'TLE' ? 'warn' : tc.status === 'NR' ? 'soft' : 'bad';
            const stText = tc.status === 'OK' ? 'Đạt' : tc.status === 'WA' ? 'Sai' : tc.status === 'RE' ? 'Lỗi' : tc.status === 'TLE' ? 'Quá giờ' : 'Chưa chạy';
            const stIc = tc.status === 'OK' ? 'circle-check-big' : tc.status === 'TLE' ? 'clock' : 'circle-x';
            if (tc.hidden) {
              return `<div class="ktl-test-row is-${stCls}">
                <div class="ktl-test-head">
                  <span class="ktl-test-ic">${I(stIc)}</span>
                  <b>${esc(tc.name || 'Test ẩn')}</b>
                  <span class="badge soft">Test ẩn</span>
                  <span class="spacer"></span>
                  <span class="badge ${stCls}">${stText}</span>
                </div>
                ${tc.status === 'RE' && tc.line > 0 ? `<div class="small muted" style="margin-top:4px">Lỗi chạy ở dòng ${tc.line}.</div>` : ''}
              </div>`;
            }
            let detail = '';
            if (tc.status === 'WA') {
              detail = `<div class="ktl-test-diff">
                <div class="ktl-kv bad"><span>Nhận được</span><code>${esc(tc.actual)}</code></div>
                <div class="ktl-kv ok"><span>Mong đợi</span><code>${esc(tc.expected)}</code></div>
              </div>`;
            } else if (tc.status === 'RE' || tc.status === 'TLE' || tc.status === 'NR') {
              detail = `<div class="ktl-test-err">${tc.line > 0 ? `<b>Dòng ${tc.line}:</b> ` : ''}${esc(tc.error || 'Lỗi khi chạy test này')}</div>`;
            }
            const stdoutHtml = tc.stdout
              ? `<div class="ktl-test-stdout"><span class="small muted">stdout:</span><pre class="ktl-out-pre">${esc(tc.stdout)}</pre></div>`
              : '';
            return `<div class="ktl-test-row is-${stCls}">
              <div class="ktl-test-head">
                <span class="ktl-test-ic">${I(stIc)}</span>
                <b>${esc(tc.name)}</b>
                ${tc.expr ? `<code class="small ktl-test-expr">${esc(tc.expr)}</code>` : ''}
                <span class="spacer"></span>
                <span class="badge ${stCls}">${stText}</span>
              </div>
              ${detail}${stdoutHtml}
            </div>`;
          }).join('')}</div>`
        : '';

      const nextBanner = (r.verdict === 'Accepted' && o.nextAfterAcceptHtml)
        ? `<div class="row" style="margin-top:10px">${o.nextAfterAcceptHtml}</div>`
        : '';

      box.innerHTML = `<div class="ktl-check-res">
        <div class="dsa-verdict-bar ${vCls}">
          ${I(vIcon, 'i-lg')}
          <div style="flex:1;min-width:0">
            <b>${esc(vTitle)}</b>
            ${msText ? `<div class="small">${esc(msText)}</div>` : ''}
            ${diagHint}
          </div>
          ${r.verdict === 'Accepted' ? `<button type="button" class="btn sm" data-ex-act="ai-review" ${aiBusy ? 'disabled' : ''}>${I('sparkles')}Nhờ AI nhận xét cách viết</button>` : ''}
        </div>
        ${errBox}
        ${rowsHtml}
        ${nextBanner}
      </div>`;
    }

    function renderRunOut() {
      const box = hostEl.querySelector('#ktlRunOut');
      if (!box) return;
      if (runningTry) {
        const msg = kotlinWarm ? 'Đang chạy thử chương trình…' : 'Đang khởi động trình biên dịch Kotlin…';
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>${esc(msg)}</b></div></div>`;
        return;
      }
      box.innerHTML = renderKotlinRunResultHtml(lastRun);
    }

    function renderAiReview() {
      const box = hostEl.querySelector('#ktlAiReviewBox');
      if (!box) return;
      if (aiBusy) {
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>AI đang nhận xét cách viết Kotlin của bạn… <span id="ktlAiEl">0</span>s</b><div class="small muted">Chỉ góp ý bằng các khái niệm bạn đã học, không dùng kiến thức vượt trước.</div></div></div>`;
        return;
      }
      if (aiErr) {
        box.innerHTML = `<div class="ktl-err-box" style="margin-top:10px"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa nhận xét được</b></div><div class="ktl-err-body">${esc(aiErr)}<div class="row" style="margin-top:8px"><button type="button" class="btn sm primary" data-ex-act="ai-review">${I('rotate-ccw')}Thử lại</button></div></div></div>`;
        return;
      }
      const savedRev = ensureKotlinLab().reviews[exId];
      if (!savedRev) {
        if (isSolved() && !(lastCheck && lastCheck.verdict === 'Accepted')) {
          box.innerHTML = `<div class="ktl-ai-prompt-row">
            <span class="small muted">Bài tập này đã đạt. Muốn xem cách viết gọn và chuẩn Kotlin hơn (chỉ dùng kiến thức đã học)?</span>
            <button type="button" class="btn sm" data-ex-act="ai-review">${I('sparkles')}Nhờ AI nhận xét cách viết</button>
          </div>`;
        } else {
          box.innerHTML = '';
        }
        return;
      }
      box.innerHTML = `<div class="ktl-ai-card">
        <div class="row" style="margin-bottom:8px">
          <b>${I('sparkles')}Nhận xét cách viết Kotlin</b>
          <span class="spacer"></span>
          ${savedRev.t ? `<span class="small muted">${fmtDate(savedRev.t)}</span>` : ''}
          <button type="button" class="btn sm ghost" data-ex-act="ai-review">${I('rotate-ccw')}Nhận xét lại</button>
        </div>
        <p style="margin:0 0 8px">${nl2br(savedRev.praise_vi)}</p>
        ${(savedRev.tips_vi || []).length ? `<ul class="ktl-ai-tips">${savedRev.tips_vi.map(x => `<li>${C.renderSimpleInlineMarkdown(x)}</li>`).join('')}</ul>` : ''}
        ${savedRev.ts_note_vi ? `<div class="small muted" style="margin:8px 0">${I('info')} ${C.renderSimpleInlineMarkdown(savedRev.ts_note_vi)}</div>` : ''}
        ${savedRev.improved_code ? `<details style="margin-top:8px"><summary><b>Gợi ý viết gọn hơn (trong phạm vi kiến thức đã học)</b></summary><pre class="ktl-code-pre" style="margin-top:8px"><code>${highlightCodeReadOnly(savedRev.improved_code, 'kotlin')}</code></pre><div class="row" style="margin-top:6px"><button type="button" class="btn sm ghost" data-ex-act="copy-ai-code">Sao chép code gợi ý</button></div></details>` : ''}
        <div class="row" style="margin-top:8px"><button type="button" class="btn sm ghost" data-ex-act="report-ai-rev">${I('flag')}Báo sai</button></div>
      </div>`;
    }

    function renderHintsPanel() {
      const box = hostEl.querySelector('#ktlHintsPanel');
      if (!box) return;
      const st = getExState();
      const shown = Math.max(0, Math.min(hints.length, Number(st.hintsShown) || 0));
      const solved = isSolved();
      const canSeeSol = solved || shown >= hints.length;

      const listHtml = hints.slice(0, shown).map((h, i) => `
        <div class="ktl-hint-item">
          <span class="badge soft">Gợi ý ${i + 1}/${hints.length}</span>
          <div>${C.renderSimpleInlineMarkdown(h)}</div>
        </div>`).join('');

      const solHtml = showSolution && canSeeSol && ex.solution
        ? `<div class="ktl-sol-box">
            <div class="row" style="margin-bottom:6px">
              <b>${I('eye')}Lời giải mẫu</b>
              <span class="spacer"></span>
              <button type="button" class="btn sm ghost" data-ex-act="copy-sol">Sao chép</button>
              <button type="button" class="btn sm ghost" data-ex-act="toggle-sol">Ẩn</button>
            </div>
            <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(ex.solution, 'kotlin')}</code></pre>
          </div>`
        : '';

      box.innerHTML = `
        <div class="row ktl-hints-bar">
          ${hints.length > 0
            ? (shown < hints.length
              ? `<button type="button" class="btn sm" data-ex-act="hint-more">${I('lightbulb')}Gợi ý ${shown + 1}/${hints.length}</button>`
              : `<span class="small muted">${I('lightbulb')}Đã mở đủ ${hints.length} gợi ý</span>`)
            : ''}
          ${shown > 0 ? `<button type="button" class="btn sm ghost" data-ex-act="hint-hide">Thu gọn gợi ý</button>` : ''}
          <span class="spacer"></span>
          ${canSeeSol
            ? `<button type="button" class="btn sm ${showSolution ? 'primary' : ''}" data-ex-act="toggle-sol">${I('eye')}${showSolution ? 'Ẩn lời giải mẫu' : 'Xem lời giải mẫu'}</button>`
            : `<span class="small muted">Xem đủ ${hints.length} gợi ý hoặc làm đạt để mở lời giải mẫu</span>`}
        </div>
        ${listHtml ? `<div class="ktl-hints-list">${listHtml}</div>` : ''}
        ${solHtml}`;
    }

    async function doCheck() {
      if (checking || runningTry) return;
      flushDraft(false);
      const code = ta.value;
      if (!code.trim()) return toast('Viết code Kotlin trước khi chấm nhé!', 'bad');
      checking = true;
      lastCheck = null;
      syncActionBtns();
      renderCheckResults();
      try {
        const r = await api('/kotlin/check', 'POST', { exerciseId: exId, code });
        if (dead) return;
        checking = false;
        if (r && r.ok) kotlinWarm = true;
        lastCheck = r;
        if (editor) editor.setDiagnostics(Array.isArray(r && r.diagnostics) ? r.diagnostics : []);
        if (r && r.ok !== false) {
          const accepted = r.verdict === 'Accepted';
          const rec = C.kotlinRecordExerciseResult(ensureKotlinLab(), exId, { accepted, now: Date.now(), today: today() });
          S.kotlinLab = rec.kotlinLab;
          if (accepted) {
            if (rec.firstSolve) {
              gain(o.isProject ? C.XP.kotlin_project : C.XP.kotlin_exercise, (o.isProject ? 'xong project: ' : 'đạt bài tập Kotlin: ') + ex.title);
              celebrate();
            } else {
              beepShort();
              toast('Đạt hết ' + r.passed + '/' + r.total + ' test!', 'ok');
            }
          }
          save();
          if (accepted && typeof o.onAccepted === 'function') o.onAccepted({ firstSolve: rec.firstSolve, result: r });
          if (typeof o.onStateChange === 'function') o.onStateChange();
        }
        syncActionBtns();
        renderCheckResults();
        renderAiReview();
        renderHintsPanel();
      } catch (e) {
        if (dead) return;
        checking = false;
        lastCheck = { ok: false, error: e.message || 'Không gọi được API chấm Kotlin' };
        syncActionBtns();
        renderCheckResults();
      }
    }

    async function doRunTry() {
      if (checking || runningTry) return;
      flushDraft(false);
      const code = ta.value;
      if (!code.trim()) return toast('Viết code Kotlin trước khi chạy thử nhé!', 'bad');
      const sEl = hostEl.querySelector('#ktlStdin');
      if (sEl) stdinDraft = sEl.value;
      runningTry = true;
      lastRun = null;
      syncActionBtns();
      renderRunOut();
      try {
        const r = await api('/kotlin/run', 'POST', { code, stdin: stdinDraft });
        if (dead) return;
        runningTry = false;
        if (r && r.ok) kotlinWarm = true;
        lastRun = r;
        if (editor && Array.isArray(r && r.diagnostics)) editor.setDiagnostics(r.diagnostics);
        syncActionBtns();
        renderRunOut();
      } catch (e) {
        if (dead) return;
        runningTry = false;
        lastRun = { ok: false, error: e.message || 'Không chạy được Kotlin' };
        syncActionBtns();
        renderRunOut();
      }
    }

    async function doAiReview() {
      if (aiBusy) return;
      flushDraft(false);
      const code = ta.value.trim();
      if (!code) return toast('Chưa có code để nhận xét', 'bad');
      aiBusy = true;
      aiErr = '';
      renderAiReview();
      const t0 = Date.now();
      if (aiTimer) clearInterval(aiTimer);
      aiTimer = setInterval(() => {
        const el = hostEl.querySelector('#ktlAiEl');
        if (el) el.textContent = String(Math.round((Date.now() - t0) / 1000));
      }, 1000);
      try {
        const concepts = C.kotlinConceptsForReview(KOTLIN_CURRICULUM, ensureKotlinLab(), o.lessonId || o.chapterId);
        const r = await runAI('kotlin_lab_review', {
          lessonTitle: o.lessonTitle || '',
          exerciseTitle: ex.title || '',
          prompt: ex.prompt || '',
          code,
          learnedConcepts: concepts,
        });
        if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
        if (dead) return;
        aiBusy = false;
        const l = ensureKotlinLab();
        l.reviews[exId] = Object.assign({ t: Date.now() }, r);
        save();
        renderAiReview();
      } catch (e) {
        if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
        if (dead) return;
        aiBusy = false;
        aiErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        renderAiReview();
      }
    }

    ta.addEventListener('input', () => {
      scheduleDraft();
      syncMainButton();
    });
    attachKotlinEditorKeys(ta, () => { scheduleDraft(); syncMainButton(); }, () => doCheck(), () => editor);

    if (window.CodeEditor && ta) {
      editor = window.CodeEditor.mount(ta, {
        lang: 'kotlin',
        lintDelay: 1200,
        lint: code => api('/lint', 'POST', { lang: 'kotlin', code }).then(r => {
          if (r && r.ok) kotlinWarm = true;
          return r;
        }),
      });
    }

    hostEl.onclick = e => {
      const btn = e.target.closest('[data-ex-act]');
      if (!btn) return;
      const act = btn.dataset.exAct;
      if (act === 'check') return doCheck();
      if (act === 'run-try') return doRunTry();
      if (act === 'ai-review') return doAiReview();
      if (act === 'reset') {
        if (!confirm('Khôi phục code của bài tập này về khung mẫu ban đầu?')) return;
        clearTimeout(draftTimer); draftTimer = null; draftDirty = false;
        const starter = ex.starter || '';
        ta.value = starter;
        const l = ensureKotlinLab();
        delete l.drafts[exId];
        save();
        if (editor) { editor.setDiagnostics([]); editor.refresh(); }
        syncMainButton();
        const note = hostEl.querySelector('#ktlDraftNote');
        if (note) note.textContent = '';
        toast('Đã khôi phục code mẫu', 'ok');
        return;
      }
      if (act === 'hint-more') {
        const l = ensureKotlinLab();
        const cur = (l.exercises[exId] && typeof l.exercises[exId] === 'object') ? l.exercises[exId] : { status: 'todo', attempts: 0, solvedAt: null, hintsShown: 0 };
        const nextShown = Math.min(hints.length, (Number(cur.hintsShown) || 0) + 1);
        l.exercises[exId] = Object.assign({ status: 'todo', attempts: 0, solvedAt: null }, cur, { hintsShown: nextShown });
        save();
        renderHintsPanel();
        return;
      }
      if (act === 'hint-hide') {
        const l = ensureKotlinLab();
        if (l.exercises[exId]) {
          l.exercises[exId] = Object.assign({}, l.exercises[exId], { hintsShown: 0 });
          save();
        }
        renderHintsPanel();
        return;
      }
      if (act === 'toggle-sol') {
        showSolution = !showSolution;
        if (showSolution) {   // đã xem lời giải: lần đạt kế tiếp tính là chưa tự làm được (về hộp 1)
          const lx = ensureKotlinLab();
          lx.exercises[exId] = Object.assign({ status: 'attempted', attempts: 0, solvedAt: null, hintsShown: 0 }, lx.exercises[exId] || {}, { sawSolution: true });
          save();
        }
        renderHintsPanel();
        return;
      }
      if (act === 'copy-sol') {
        return copyTextToClipboard(ex.solution || '', 'Đã sao chép lời giải mẫu!');
      }
      if (act === 'copy-ai-code') {
        const sr = ensureKotlinLab().reviews[exId];
        return copyTextToClipboard((sr && sr.improved_code) || '', 'Đã sao chép code gợi ý!');
      }
      if (act === 'report-ai-rev') {
        return report({ kind: 'kotlin_lab_review', exerciseId: exId, review: ensureKotlinLab().reviews[exId] });
      }
    };

    syncMainButton();
    syncActionBtns();
    renderHintsPanel();
    renderAiReview();

    const beforeFlushHook = () => flushDraft(true);
    const offBeforeFlush = typeof o.registerBeforeFlush === 'function' ? o.registerBeforeFlush(beforeFlushHook) : null;

    function destroy() {
      if (dead) return;
      flushDraft(false);
      dead = true;
      if (typeof offBeforeFlush === 'function') offBeforeFlush();
      clearTimeout(draftTimer); draftTimer = null;
      if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
      if (editor) { try { editor.destroy(); } catch (err) { /* bỏ qua */ } editor = null; }
      hostEl.onclick = null;
    }
    if (typeof o.registerCleanup === 'function') o.registerCleanup(destroy);
    return { destroy, flushDraft };
  }

  // ================= XƯỞNG KOTLIN PHẦN 2: ANDROID =================
  const ANDROID_PKG_LS_KEY = 'tramhoc_android_pkg';
  const KOTLIN_PROJECT_TRACK_MAP = { p01: 'kotlin-project-1', p02: 'kotlin-project-2' };

  function androidFileLang(path) {
    return /\.xml$/i.test(String(path || '')) ? 'xml' : 'kotlin';
  }

  function androidBaseName(path) {
    return String(path || '').split(/[/\\]/).pop() || '';
  }

  function readSavedAndroidPkg() {
    try { return String(localStorage.getItem(ANDROID_PKG_LS_KEY) || '').trim(); }
    catch (e) { return ''; }
  }

  function saveAndroidPkg(pkg) {
    try { localStorage.setItem(ANDROID_PKG_LS_KEY, String(pkg || '').trim()); }
    catch (e) { /* bỏ qua khi trình duyệt chặn storage */ }
  }

  function fetchAndroidStatus() {
    return api('/android/status')
      .then(st => { androidStatus = st; return st; })
      .catch(e => {
        const errSt = { ok: false, error: (e && e.message) || 'Không kết nối được server để kiểm tra phòng lab Android' };
        androidStatus = errSt;
        return errSt;
      });
  }

  function renderUsbGuideHtml(opts) {
    const o = opts || {};
    const listHtml = `<ol class="and-usb-steps">
      <li>Bật <b>Tùy chọn nhà phát triển</b>: <i>Cài đặt → Giới thiệu điện thoại → bấm 7 lần vào Số bản dựng / Phiên bản phần mềm</i>.</li>
      <li>Bật <b>Gỡ lỗi USB</b>: <i>Cài đặt → Tùy chọn nhà phát triển → bật Gỡ lỗi USB</i>.</li>
      <li>Cắm <b>cáp dữ liệu</b> (không dùng cáp chỉ sạc) nối điện thoại với máy tính.</li>
      <li>Trên điện thoại, chọn chế độ USB là <b>Truyền tệp</b> (File Transfer / MTP).</li>
      <li>Khi hiện thông báo <i>Cho phép gỡ lỗi USB?</i>, tích nhớ máy tính này rồi bấm <b>Cho phép</b>.</li>
    </ol>`;
    if (o.collapsible) {
      return `<details class="card card-pad and-usb-guide" ${o.open ? 'open' : ''}>
        <summary class="and-usb-summary">${I('smartphone')}<b>Hướng dẫn kết nối điện thoại Android (Gỡ lỗi USB)</b><span class="small muted"> · 5 bước ngắn</span></summary>
        <div class="and-usb-body">${listHtml}</div>
      </details>`;
    }
    return `<div class="and-usb-inline">
      <div class="row" style="gap:6px;margin-bottom:6px">
        ${I('smartphone')}<b>Chưa thấy điện thoại nào đang kết nối</b>
        ${o.showPhoneLink ? `<span class="spacer"></span><a class="btn sm" href="#/kotlin/dien-thoai">${I('smartphone')}Mở trang Điện thoại &amp; Logcat</a>` : ''}
      </div>
      ${listHtml}
    </div>`;
  }

  function renderStepsChecklistHtml(stepKey, items, opts) {
    const o = opts || {};
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return '';
    const lab = ensureKotlinLab();
    const saved = Array.isArray(lab.steps && lab.steps[stepKey]) ? lab.steps[stepKey] : [];
    const doneCnt = list.reduce((acc, _, i) => acc + (saved[i] ? 1 : 0), 0);
    const title = o.title || 'Các bước thực hiện';
    return `<div class="ktl-steps-box${o.compact ? ' is-compact' : ''}">
      <div class="ktl-steps-head">
        <b>${I('list-checks')}${esc(title)}</b>
        <span class="spacer"></span>
        <span class="badge ${doneCnt === list.length ? 'ok' : 'soft'}" data-step-count="${esc(stepKey)}">${doneCnt}/${list.length} bước</span>
      </div>
      <ol class="ktl-steps-list">${list.map((md, i) => {
        const checked = !!saved[i];
        return `<li class="ktl-step-row${checked ? ' is-done' : ''}">
          <label class="ktl-step-lbl">
            <input type="checkbox" class="check" data-step-key="${esc(stepKey)}" data-step-idx="${i}" data-step-total="${list.length}" ${checked ? 'checked' : ''}>
            <span class="ktl-step-num">${i + 1}</span>
            <span class="ktl-step-txt">${C.renderSimpleInlineMarkdown(md)}</span>
          </label>
        </li>`;
      }).join('')}</ol>
    </div>`;
  }

  function handleStepCheckboxChange(cb) {
    if (!cb || !cb.dataset) return;
    const key = cb.dataset.stepKey;
    const idx = Number(cb.dataset.stepIdx);
    const total = Number(cb.dataset.stepTotal) || 0;
    if (!key || !Number.isInteger(idx) || idx < 0) return;
    const lab = ensureKotlinLab();
    if (!lab.steps || typeof lab.steps !== 'object') lab.steps = {};
    const prev = Array.isArray(lab.steps[key]) ? lab.steps[key].slice() : [];
    const len = Math.max(prev.length, total, idx + 1);
    while (prev.length < len) prev.push(false);
    prev[idx] = !!cb.checked;
    lab.steps[key] = prev;
    save();
    const row = cb.closest('.ktl-step-row');
    if (row) row.classList.toggle('is-done', !!cb.checked);
    const box = cb.closest('.ktl-steps-box');
    const badge = box ? box.querySelector('[data-step-count]') : null;
    if (badge) {
      const n = total || prev.length;
      const done = prev.slice(0, n).filter(Boolean).length;
      badge.textContent = done + '/' + n + ' bước';
      badge.className = 'badge ' + (done === n ? 'ok' : 'soft');
    }
  }

  // Thẻ trạng thái phòng lab Android: dùng chung ở đầu Phần 2 (#/kotlin) và trong ô bài Android khi needPrepare.
  function mountAndroidLabStatusCard(hostEl, opts) {
    const o = opts || {};
    let dead = false;
    let loading = !o.initialStatus;
    let st = o.initialStatus || null;
    let startingPrep = false;
    let pollTimer = null;

    function stopPoll() {
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    }

    function schedulePoll() {
      stopPoll();
      if (dead) return;
      pollTimer = setTimeout(async () => {
        if (dead) return;
        const prevPrep = Boolean(st && st.preparing);
        const next = await fetchAndroidStatus();
        if (dead) return;
        st = next;
        loading = false;
        render();
        if (st && st.preparing) {
          schedulePoll();
        } else if (prevPrep && st && st.ok && st.labReady) {
          toast('Phòng lab Android đã sẵn sàng!', 'ok');
          if (typeof o.onReady === 'function') o.onReady(st);
        }
      }, 3000);
    }

    function tailLines(text, maxLines) {
      const lines = String(text || '').replace(/\r\n/g, '\n').split('\n').filter(l => l.trim().length > 0);
      return lines.slice(-maxLines).join('\n');
    }

    function render() {
      if (dead || !hostEl) return;
      const phoneLink = o.showPhoneLink
        ? `<a class="btn sm" href="#/kotlin/dien-thoai">${I('smartphone')}Điện thoại &amp; Logcat</a>`
        : '';

      if (loading && !st) {
        hostEl.innerHTML = `<div class="ktl-status-bar is-checking and-lab-bar">
          <span class="ktl-sdot"></span>
          <span>Đang kiểm tra phòng lab Android…</span>
          <span class="spacer"></span>
          ${phoneLink}
        </div>`;
        return;
      }

      if (st && st.ok && st.labReady) {
        hostEl.innerHTML = `<div class="ktl-status-bar is-ok and-lab-bar">
          <span class="ktl-sdot"></span>
          <span><b>Phòng lab Android sẵn sàng</b> <span class="muted">· Android Studio, SDK, chấm bằng Robolectric</span></span>
          <span class="spacer"></span>
          ${phoneLink}
        </div>`;
        return;
      }

      if (st && st.ok && !st.labReady) {
        const logTail = tailLines(st.prepareLog, 12);
        const isPrep = Boolean(st.preparing || startingPrep);
        const secs = Math.max(0, Number(st.prepareSeconds) || 0);
        hostEl.innerHTML = `<div class="card card-pad and-prep-card">
          <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:wrap">
            <div style="flex:1;min-width:220px">
              <div class="row" style="gap:6px;margin-bottom:4px">
                <span class="badge warn">${I('settings-2')}Phòng lab Android chưa chuẩn bị</span>
                ${isPrep ? `<span class="badge soft">${I('timer')}Đang chuẩn bị · ${secs} giây</span>` : ''}
              </div>
              <p class="small muted" style="margin:4px 0 8px">
                ${isPrep
                  ? 'Đang tải thư viện Android &amp; Robolectric lần đầu (thường mất vài phút). Bạn cứ để yên hoặc đọc bài học, web tự kiểm tra lại mỗi 3 giây.'
                  : 'Đã thấy Android Studio và Android SDK. Lần đầu cần chuẩn bị phòng lab (tải Gradle + Robolectric) để chấm bài tập Android bằng unit test thật.'}
              </p>
              ${st.prepareError && !isPrep ? `<div class="ktl-err-box" style="margin:8px 0"><div class="ktl-err-title">${I('circle-alert')}<b>Chuẩn bị chưa thành công</b></div><div class="ktl-err-body">${esc(st.prepareError)}</div></div>` : ''}
              ${logTail ? `<pre class="and-prep-log">${esc(logTail)}</pre>` : ''}
              <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">
                ${isPrep
                  ? `<div class="row" style="gap:8px"><div class="spinner"></div><span class="small">Đang tải thư viện… (${secs}s)</span></div>`
                  : `<button type="button" class="btn sm primary" data-lab-act="prepare">${I('download')}Chuẩn bị phòng lab (lần đầu tải thư viện, vài phút)</button>`}
                ${!isPrep ? `<button type="button" class="btn sm ghost" data-lab-act="recheck">${I('rotate-ccw')}Kiểm tra lại</button>` : ''}
                ${phoneLink}
              </div>
            </div>
          </div>
        </div>`;
        return;
      }

      const errMsg = (st && st.error) || 'Chưa tìm thấy Android Studio hoặc Android SDK trên máy.';
      hostEl.innerHTML = `<div class="card card-pad ktl-missing-box and-prep-card">
        <div class="row" style="align-items:flex-start;gap:10px">
          ${I('circle-alert')}
          <div style="flex:1;min-width:0">
            <b>Chưa thiết lập xong môi trường Android</b>
            <p class="small muted" style="margin:4px 0 8px">${esc(errMsg)}</p>
            <ul class="small" style="margin:0 0 10px;padding-left:1.3em">
              <li>Cài <b>Android Studio</b> và mở một lần để trình hướng dẫn tự tải <b>Android SDK</b>.</li>
              <li>Nếu đã cài ở thư mục khác, vào <b>Cài đặt</b> nhập <code>androidStudioDir</code>, <code>androidSdkDir</code>, <code>androidLabDir</code> (để trống để tự tìm).</li>
            </ul>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <a class="btn sm primary" href="#/cai-dat">${I('settings-2')}Mở Cài đặt</a>
              <button type="button" class="btn sm" data-lab-act="recheck" ${loading ? 'disabled' : ''}>${I('rotate-ccw')}${loading ? 'Đang kiểm tra…' : 'Kiểm tra lại'}</button>
              ${phoneLink}
            </div>
          </div>
        </div>
      </div>`;
    }

    async function refresh() {
      loading = true;
      render();
      const next = await fetchAndroidStatus();
      if (dead) return;
      st = next;
      loading = false;
      render();
      if (st && st.preparing) schedulePoll();
      else if (st && st.ok && st.labReady && o.notifyReadyOnLoad && typeof o.onReady === 'function') o.onReady(st);
    }

    async function startPrepare() {
      if (startingPrep || (st && st.preparing)) return;
      startingPrep = true;
      render();
      try {
        const r = await api('/android/prepare', 'POST', {});
        if (dead) return;
        startingPrep = false;
        if (r && r.ok === false) {
          toast(r.error || 'Không bắt đầu chuẩn bị được', 'bad');
          await refresh();
          return;
        }
        const next = await fetchAndroidStatus();
        if (dead) return;
        st = next;
        render();
        if (st && st.preparing) schedulePoll();
        else if (st && st.ok && st.labReady) {
          toast('Phòng lab Android đã sẵn sàng!', 'ok');
          if (typeof o.onReady === 'function') o.onReady(st);
        }
      } catch (e) {
        if (dead) return;
        startingPrep = false;
        toast('Lỗi chuẩn bị phòng lab: ' + e.message, 'bad');
        await refresh();
      }
    }

    function onClick(e) {
      const btn = e.target.closest('[data-lab-act]');
      if (!btn || !hostEl.contains(btn)) return;
      const act = btn.dataset.labAct;
      if (act === 'prepare') return startPrepare();
      if (act === 'recheck') return refresh();
    }

    hostEl.addEventListener('click', onClick);
    render();
    if (!o.initialStatus || o.refreshOnMount !== false) {
      refresh();
    } else if (st && st.preparing) {
      schedulePoll();
    }

    return {
      refresh,
      destroy() {
        dead = true;
        stopPoll();
        hostEl.removeEventListener('click', onClick);
      },
    };
  }

  // Khối Đọc crash & Nhờ AI giải thích: dùng chung cho trang #/kotlin/dien-thoai và bài task verify 'crash'.
  function mountCrashReaderWidget(hostEl, opts) {
    const o = opts || {};
    let dead = false;
    let devices = [];
    let devLoading = false;
    let devErr = '';
    let localSerial = '';
    let pkgDraft = readSavedAndroidPkg() || o.defaultPkg || '';
    let reading = false;
    let readErr = '';
    let crashes = null;
    let selectedIdx = 0;
    let codeDraft = '';
    let aiBusy = false;
    let aiErr = '';
    let aiSecs = 0;
    let aiTimer = null;
    let aiResult = null;

    function currentSerial() {
      if (typeof o.getSerial === 'function') return o.getSerial() || '';
      return localSerial;
    }

    function stopAiTimer() {
      if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
    }

    async function loadDevices() {
      if (!o.ownDevicePicker || devLoading) return;
      devLoading = true;
      devErr = '';
      render();
      try {
        const r = await api('/android/devices');
        if (dead) return;
        devLoading = false;
        if (r && r.ok === false) {
          devErr = r.error || 'Không đọc được danh sách thiết bị';
          devices = [];
        } else {
          devices = Array.isArray(r && r.devices) ? r.devices : [];
          const ready = devices.filter(d => d && d.state === 'device');
          if (ready.length && !ready.some(d => d.serial === localSerial)) {
            localSerial = ready[0].serial;
          } else if (!ready.length) {
            localSerial = '';
          }
        }
      } catch (e) {
        if (dead) return;
        devLoading = false;
        devErr = e.message || 'Lỗi gọi /api/android/devices';
        devices = [];
      }
      render();
    }

    async function doReadCrashes() {
      if (reading) return;
      const pkgInput = hostEl.querySelector('[data-cr-pkg]');
      if (pkgInput) pkgDraft = pkgInput.value.trim();
      saveAndroidPkg(pkgDraft);

      if (o.ownDevicePicker && !currentSerial()) {
        await loadDevices();
        if (dead || !currentSerial()) return;
      }
      const serial = currentSerial();
      if (!serial) {
        readErr = 'Hãy chọn một điện thoại ở trạng thái sẵn sàng trước khi đọc crash.';
        render();
        return;
      }

      reading = true;
      readErr = '';
      aiErr = '';
      render();
      try {
        const r = await api('/android/crashes', 'POST', { serial, pkg: pkgDraft || undefined });
        if (dead) return;
        reading = false;
        if (r && r.ok === false) {
          readErr = r.error || 'Không đọc được logcat từ điện thoại.';
          crashes = null;
        } else {
          crashes = Array.isArray(r && r.crashes) ? r.crashes : [];
          selectedIdx = 0;
          aiResult = null;
          aiErr = '';
        }
      } catch (e) {
        if (dead) return;
        reading = false;
        readErr = e.message || 'Lỗi gọi API đọc crash';
        crashes = null;
      }
      render();
    }

    async function doExplainCrash() {
      if (aiBusy) return;
      const sel = Array.isArray(crashes) ? crashes[selectedIdx] : null;
      if (!sel || !sel.text) return toast('Chọn một crash trước khi nhờ AI giải thích nhé!', 'bad');
      const codeTa = hostEl.querySelector('[data-cr-code]');
      if (codeTa) codeDraft = codeTa.value;

      aiBusy = true;
      aiErr = '';
      aiSecs = 0;
      render();
      const t0 = Date.now();
      stopAiTimer();
      aiTimer = setInterval(() => {
        aiSecs = Math.round((Date.now() - t0) / 1000);
        const el = hostEl.querySelector('[data-cr-aisec]');
        if (el) el.textContent = String(aiSecs);
      }, 1000);

      try {
        const r = await runAI('android_crash_explain', {
          crash: sel.text,
          code: codeDraft.trim() || undefined,
          lessonTitle: o.lessonTitle || undefined,
        });
        stopAiTimer();
        if (dead) return;
        aiBusy = false;
        aiResult = r;
        render();
        if (typeof o.onExplained === 'function') o.onExplained(r, sel);
      } catch (e) {
        stopAiTimer();
        if (dead) return;
        aiBusy = false;
        aiErr = e.code === 'het_luot'
          ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.'
          : (e.message || 'Không gọi được AI giải thích crash');
        render();
      }
    }

    function renderDevicePickerHtml() {
      if (!o.ownDevicePicker) return '';
      const ready = devices.filter(d => d && d.state === 'device');
      const unauth = devices.filter(d => d && d.state === 'unauthorized');
      let noteHtml = '';
      if (devErr) {
        noteHtml = `<div class="ktl-err-box" style="margin-top:8px"><div class="ktl-err-title">${I('circle-alert')}<b>Không tìm được thiết bị</b></div><div class="ktl-err-body">${esc(devErr)}</div></div>`;
      } else if (!devLoading && devices.length === 0) {
        noteHtml = renderUsbGuideHtml({ compact: true, showPhoneLink: true });
      } else if (!devLoading && ready.length === 0 && unauth.length > 0) {
        noteHtml = `<div class="banner warn" style="margin-top:8px">${I('smartphone')}<span>Điện thoại đang ở trạng thái <b>Chưa cho phép (unauthorized)</b>. Mở khóa màn hình điện thoại và bấm <b>Cho phép</b> trên hộp thoại Gỡ lỗi USB, rồi bấm <b>Làm mới máy</b>.</span></div>`;
      } else if (ready.length > 1) {
        noteHtml = `<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
          <label class="small muted" for="crDevSel">Chọn máy:</label>
          <select id="crDevSel" class="input and-dev-select" data-cr-dev>${ready.map(d => `<option value="${esc(d.serial)}" ${d.serial === localSerial ? 'selected' : ''}>${esc((d.model || 'Android') + ' (' + d.serial + ')')}</option>`).join('')}</select>
        </div>`;
      } else if (ready.length === 1) {
        const d = ready[0];
        noteHtml = `<div class="row" style="gap:6px;margin-top:6px"><span class="badge ok">${I('smartphone')}${esc(d.model || 'Android')}</span><code class="small">${esc(d.serial)}</code></div>`;
      }
      return `<div class="and-cr-devbar">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="btn sm" data-cr-act="refresh-dev" ${devLoading ? 'disabled' : ''}>${I('rotate-ccw')}${devLoading ? 'Đang tìm máy…' : 'Làm mới máy'}</button>
          <a class="btn sm ghost" href="#/kotlin/dien-thoai">${I('smartphone')}Mở trang Điện thoại &amp; Logcat</a>
        </div>
        ${noteHtml}
      </div>`;
    }

    function renderExplainHtml() {
      if (aiBusy) {
        return `<div class="ktl-busy-box" style="margin-top:10px"><div class="spinner"></div><div><b>AI đang phân tích crash Android… <span data-cr-aisec>${aiSecs}</span>s</b><div class="small muted">Đang đọc stack trace để tìm nguyên nhân gốc và cách sửa.</div></div></div>`;
      }
      if (aiErr) {
        return `<div class="ktl-err-box" style="margin-top:10px"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa giải thích được crash</b></div><div class="ktl-err-body">${esc(aiErr)}<div class="row" style="margin-top:8px"><button type="button" class="btn sm primary" data-cr-act="explain">${I('rotate-ccw')}Thử lại</button></div></div></div>`;
      }
      if (!aiResult) return '';
      const r = aiResult;
      const steps = Array.isArray(r.fix_steps_vi) ? r.fix_steps_vi.filter(Boolean) : [];
      return `<div class="and-crash-explain">
        <div class="row" style="gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <b>${I('sparkles')}AI giải thích crash</b>
          ${r.exception ? `<span class="badge bad">${esc(r.exception)}</span>` : ''}
          <span class="spacer"></span>
          <button type="button" class="btn sm ghost" data-cr-act="report-crash">${I('flag')}Báo sai</button>
        </div>
        ${r.summary_vi ? `<p class="and-ce-summary">${nl2br(r.summary_vi)}</p>` : ''}
        ${r.where ? `<div class="and-ce-block"><div class="and-ce-lbl">Chỗ phát sinh lỗi</div><code class="and-ce-where">${esc(r.where)}</code></div>` : ''}
        ${r.cause_vi ? `<div class="and-ce-block"><div class="and-ce-lbl">Nguyên nhân</div><div class="ktl-md">${C.renderSimpleMarkdown(r.cause_vi)}</div></div>` : ''}
        ${steps.length ? `<div class="and-ce-block"><div class="and-ce-lbl">Các bước sửa</div><ol class="and-ce-steps">${steps.map(s => `<li>${C.renderSimpleInlineMarkdown(s)}</li>`).join('')}</ol></div>` : ''}
        ${r.fix_code ? `<div class="and-ce-block">
          <div class="row" style="margin-bottom:4px"><span class="and-ce-lbl" style="margin:0">Code sửa gợi ý</span><span class="spacer"></span><button type="button" class="btn sm ghost" data-cr-act="copy-fix">${I('copy')}Sao chép</button></div>
          <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(r.fix_code, 'kotlin')}</code></pre>
        </div>` : ''}
        ${r.prevent_vi ? `<div class="ktl-callout ktl-tip" style="margin:8px 0 0"><div class="ktl-callout-ic">${I('lightbulb')}</div><div class="ktl-callout-body"><b>Cách phòng tránh:</b> ${C.renderSimpleInlineMarkdown(r.prevent_vi)}</div></div>` : ''}
      </div>`;
    }

    function render() {
      if (dead || !hostEl) return;
      const serial = currentSerial();
      const selCrash = (Array.isArray(crashes) && crashes[selectedIdx]) ? crashes[selectedIdx] : null;
      let listHtml = '';
      if (reading) {
        listHtml = `<div class="ktl-busy-box" style="margin-top:10px"><div class="spinner"></div><div><b>Đang đọc log crash từ điện thoại…</b></div></div>`;
      } else if (readErr) {
        listHtml = `<div class="ktl-err-box" style="margin-top:10px"><div class="ktl-err-title">${I('circle-alert')}<b>Không đọc được crash</b></div><div class="ktl-err-body">${esc(readErr)}</div></div>`;
      } else if (Array.isArray(crashes) && crashes.length === 0) {
        listHtml = `<div class="small muted" style="margin-top:10px">Không tìm thấy crash nào trong bộ đệm logcat${pkgDraft ? ' cho gói <code>' + esc(pkgDraft) + '</code>' : ''}. Hãy thử mở app trên điện thoại gây crash rồi bấm <b>Đọc crash trên điện thoại</b> lại.</div>`;
      } else if (Array.isArray(crashes) && crashes.length > 0) {
        listHtml = `<div class="and-crash-list">
          ${crashes.map((c, i) => `<button type="button" class="and-crash-item${i === selectedIdx ? ' is-selected' : ''}" data-cr-pick="${i}">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <span class="badge ${i === selectedIdx ? 'bad' : 'soft'}">#${i + 1}</span>
              ${c.time ? `<span class="small muted">${esc(c.time)}</span>` : ''}
              ${c.process ? `<code class="small">${esc(c.process)}</code>` : ''}
            </div>
            <div class="and-crash-exc">${esc(c.exception || 'Crash Android')}</div>
          </button>`).join('')}
        </div>`;
      }

      const detailHtml = selCrash ? `<div class="and-crash-detail">
        <div class="row" style="margin-bottom:6px;gap:8px;flex-wrap:wrap">
          <b>${I('bug')}Stack trace đầy đủ</b>
          <span class="spacer"></span>
          <button type="button" class="btn sm ghost" data-cr-act="copy-trace">${I('copy')}Sao chép log</button>
        </div>
        <pre class="and-trace-pre">${esc(selCrash.text || '')}</pre>
        <div class="and-crash-ai-form">
          <label class="small muted" style="display:block;margin-bottom:4px">Dán thêm đoạn code liên quan (tùy chọn — giúp AI chỉ đúng dòng cần sửa):</label>
          <textarea class="input ktl-stdin-ta" rows="3" data-cr-code placeholder="Ví dụ: hàm onCreate hoặc chỗ đang nghi gây crash…" spellcheck="false">${esc(codeDraft)}</textarea>
          <div class="row" style="margin-top:8px">
            <button type="button" class="btn sm primary" data-cr-act="explain" ${aiBusy ? 'disabled' : ''}>${I('sparkles')}${aiBusy ? 'AI đang giải thích…' : 'Nhờ AI giải thích'}</button>
          </div>
        </div>
        ${renderExplainHtml()}
      </div>` : '';

      hostEl.innerHTML = `<div class="and-crash-box">
        ${renderDevicePickerHtml()}
        <div class="row and-cr-bar" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
          <label style="flex:1;min-width:190px;display:flex;flex-direction:column;gap:4px">
            <span class="small muted">Lọc theo tên gói (tùy chọn, nhớ tự động)</span>
            <input class="input" data-cr-pkg value="${esc(pkgDraft)}" placeholder="Ví dụ: com.example.myapp (để trống = tất cả)" spellcheck="false">
          </label>
          <button type="button" class="btn primary" data-cr-act="read" ${reading || (!o.ownDevicePicker && !serial) ? 'disabled' : ''}>${I('bug')}${reading ? 'Đang đọc…' : 'Đọc crash trên điện thoại'}</button>
        </div>
        ${listHtml}
        ${detailHtml}
      </div>`;
    }

    function onInput(e) {
      if (e.target && e.target.matches('[data-cr-pkg]')) {
        pkgDraft = e.target.value;
        saveAndroidPkg(pkgDraft);
      }
      if (e.target && e.target.matches('[data-cr-code]')) {
        codeDraft = e.target.value;
      }
    }

    function onChange(e) {
      if (e.target && e.target.matches('[data-cr-dev]')) {
        localSerial = e.target.value;
      }
    }

    function onClick(e) {
      const pick = e.target.closest('[data-cr-pick]');
      if (pick && hostEl.contains(pick)) {
        const idx = Number(pick.dataset.crPick);
        if (Number.isInteger(idx) && idx >= 0 && Array.isArray(crashes) && idx < crashes.length && idx !== selectedIdx) {
          selectedIdx = idx;
          aiResult = null;
          aiErr = '';
          render();
        }
        return;
      }
      const btn = e.target.closest('[data-cr-act]');
      if (!btn || !hostEl.contains(btn)) return;
      const act = btn.dataset.crAct;
      if (act === 'refresh-dev') return loadDevices();
      if (act === 'read') return doReadCrashes();
      if (act === 'explain') return doExplainCrash();
      if (act === 'copy-trace') {
        const sel = Array.isArray(crashes) ? crashes[selectedIdx] : null;
        return copyTextToClipboard((sel && sel.text) || '', 'Đã sao chép stack trace!');
      }
      if (act === 'copy-fix') {
        return copyTextToClipboard((aiResult && aiResult.fix_code) || '', 'Đã sao chép code sửa!');
      }
      if (act === 'report-crash') {
        const sel = Array.isArray(crashes) ? crashes[selectedIdx] : null;
        return report({ kind: 'android_crash_explain', crash: sel && sel.text, result: aiResult });
      }
    }

    hostEl.addEventListener('input', onInput);
    hostEl.addEventListener('change', onChange);
    hostEl.addEventListener('click', onClick);
    render();
    if (o.ownDevicePicker) loadDevices();

    return {
      refreshView: render,
      destroy() {
        dead = true;
        stopAiTimer();
        hostEl.removeEventListener('input', onInput);
        hostEl.removeEventListener('change', onChange);
        hostEl.removeEventListener('click', onClick);
      },
    };
  }

  // Khối Chạy unit test project Android: dùng chung cho task verify 'project-test' và trang dự án #/lo-trinh/kotlin-project-*.
  function mountAndroidProjectTestWidget(hostEl, projectId, opts) {
    const o = opts || {};
    let dead = false;
    let running = false;
    let secs = 0;
    let timer = null;
    let lastRes = o.initialResult || null;
    let lastErr = '';

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function configuredDir() {
      return (SET.roadmapProjects && SET.roadmapProjects[projectId] && SET.roadmapProjects[projectId].dir) || '';
    }

    async function runTests() {
      if (running) return;
      if (typeof o.beforeRun === 'function') {
        const okToGo = await o.beforeRun();
        if (!okToGo || dead) return;
      }
      const dir = configuredDir();
      if (!dir) {
        lastErr = 'Chưa đặt thư mục project trên máy cho dự án này.';
        lastRes = null;
        render();
        return;
      }
      running = true;
      lastErr = '';
      secs = 0;
      render();
      const t0 = Date.now();
      stopTimer();
      timer = setInterval(() => {
        secs = Math.round((Date.now() - t0) / 1000);
        const el = hostEl.querySelector('[data-pt-sec]');
        if (el) el.textContent = String(secs);
      }, 1000);

      try {
        const r = await api('/android/project-test', 'POST', { projectId });
        stopTimer();
        if (dead) return;
        running = false;
        lastRes = r;
        if (typeof o.onResult === 'function') o.onResult(r);
      } catch (e) {
        stopTimer();
        if (dead) return;
        running = false;
        lastErr = e.message || 'Không chạy được test của project Android';
        lastRes = null;
      }
      render();
    }

    function renderResultHtml() {
      if (running) {
        return `<div class="ktl-busy-box" style="margin-top:10px"><div class="spinner"></div><div><b>Đang chạy unit test trong project Android… <span data-pt-sec>${secs}</span>s</b><div class="small muted">Gradle đang biên dịch và chạy <code>testDebugUnitTest</code> (lần đầu có thể mất 1–2 phút).</div></div></div>`;
      }
      if (lastErr) {
        return `<div class="ktl-err-box" style="margin-top:10px">
          <div class="ktl-err-title">${I('circle-alert')}<b>Chưa chạy được test project</b></div>
          <div class="ktl-err-body">${esc(lastErr)}${o.showProjectLink ? ` <a href="#/lo-trinh/${encodeURIComponent(projectId)}" style="text-decoration:underline;margin-left:6px">Đặt thư mục ở trang dự án</a>` : ''}</div>
        </div>`;
      }
      if (!lastRes) return '';
      const r = lastRes;
      const results = Array.isArray(r.results) ? r.results : [];
      const failed = results.filter(x => x && x.status !== 'OK');
      const passed = Number(r.passed) || 0;
      const total = Number(r.total) || 0;
      const msText = typeof r.ms === 'number' ? ((r.ms / 1000).toFixed(1) + ' giây') : '';

      let tone = 'bad';
      let icon = 'circle-x';
      let title = 'Chưa đạt (' + passed + '/' + total + ' test đạt)';
      if (r.timedOut) {
        tone = 'warn'; icon = 'clock'; title = 'Quá thời gian chạy test project';
      } else if (r.buildOk === false) {
        tone = 'bad'; icon = 'circle-x'; title = 'Lỗi biên dịch project Android';
      } else if (r.ok && total > 0 && passed === total) {
        tone = 'ok'; icon = 'circle-check-big'; title = 'Đạt hết ' + passed + '/' + total + ' unit test!';
      } else if (r.ok && total === 0) {
        tone = 'warn'; icon = 'info'; title = 'Build thành công nhưng chưa có unit test nào (0 test)';
      }

      const diagHtml = (Array.isArray(r.diagnostics) && r.diagnostics.length)
        ? `<div class="ktl-err-box" style="margin-top:8px"><div class="ktl-err-title">${I('circle-alert')}<b>Lỗi biên dịch (${r.diagnostics.length})</b></div><div class="ktl-err-body"><ul class="ktl-diag-ul">${r.diagnostics.map(d => `<li><b>${esc(androidBaseName(d.file) || d.file || 'File')}${d.line ? ' dòng ' + d.line : ''}:</b> ${esc(d.message)}${d.hint ? ' · <span class="muted">' + esc(d.hint) + '</span>' : ''}</li>`).join('')}</ul></div></div>`
        : '';

      const failedHtml = failed.length
        ? `<div class="ktl-tests-list">${failed.map(tc => `<div class="ktl-test-row is-bad">
            <div class="ktl-test-head">
              <span class="ktl-test-ic">${I('circle-x')}</span>
              <b>${esc(tc.name || 'Test')}</b>
              ${tc.className ? `<code class="small ktl-test-expr">${esc(tc.className)}</code>` : ''}
              <span class="spacer"></span>
              <span class="badge bad">${tc.status === 'RE' ? 'Lỗi khi chạy' : 'Sai'}</span>
            </div>
            ${tc.message ? `<div class="ktl-test-err">${esc(tc.message)}</div>` : ''}
          </div>`).join('')}</div>`
        : '';

      const allTestsHtml = (results.length > 0 && results.length !== failed.length)
        ? `<details style="margin-top:8px"><summary class="small muted">Xem danh sách đủ ${results.length} test</summary><div class="ktl-tests-list">${results.map(tc => `<div class="ktl-test-row is-${tc.status === 'OK' ? 'ok' : 'bad'}">
            <div class="ktl-test-head">
              <span class="ktl-test-ic">${I(tc.status === 'OK' ? 'circle-check-big' : 'circle-x')}</span>
              <b>${esc(tc.name)}</b>
              ${tc.className ? `<code class="small ktl-test-expr">${esc(tc.className)}</code>` : ''}
              <span class="spacer"></span>
              <span class="badge ${tc.status === 'OK' ? 'ok' : 'bad'}">${tc.status === 'OK' ? 'Đạt' : (tc.status === 'RE' ? 'Lỗi khi chạy' : 'Sai')}</span>
            </div>
          </div>`).join('')}</div></details>`
        : '';

      const tailHtml = r.tail
        ? `<details style="margin-top:8px"><summary class="small muted">Xem log Gradle (đoạn cuối)</summary><pre class="and-prep-log" style="margin-top:6px">${esc(r.tail)}</pre></details>`
        : '';

      return `<div class="ktl-check-res" style="margin-top:10px">
        <div class="dsa-verdict-bar ${tone}">
          ${I(icon, 'i-lg')}
          <div style="flex:1;min-width:0">
            <b>${esc(title)}</b>
            ${msText ? `<div class="small">${esc(msText)}</div>` : ''}
            ${r.error ? `<div class="small">${esc(r.error)}</div>` : ''}
          </div>
        </div>
        ${diagHtml}
        ${failedHtml}
        ${allTestsHtml}
        ${tailHtml}
      </div>`;
    }

    function render() {
      if (dead || !hostEl) return;
      const dir = configuredDir();
      const missingNotice = (!dir && o.showProjectLink)
        ? `<div class="banner warn" style="margin-bottom:10px">${I('info')}<span>Chưa đặt thư mục project cho <b>${esc(projectId)}</b>. Vào <a href="#/lo-trinh/${encodeURIComponent(projectId)}" style="text-decoration:underline;font-weight:600">trang dự án</a> để chỉ đường dẫn thư mục project Android trên máy.</span></div>`
        : '';
      hostEl.innerHTML = `<div class="card card-pad and-proj-test-card">
        ${missingNotice}
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="btn primary" data-pt-act="run" ${running ? 'disabled' : ''}>${I('play')}${running ? 'Đang chạy test…' : (o.buttonLabel || 'Chạy test project')}</button>
          ${dir ? `<span class="small muted">Thư mục: <code>${esc(dir)}</code></span>` : `<span class="small muted">Chạy lệnh Gradle <code>testDebugUnitTest</code> trong thư mục project của bạn.</span>`}
          <span class="spacer"></span>
          ${o.showProjectLink ? `<a class="btn sm ghost" href="#/lo-trinh/${encodeURIComponent(projectId)}">Mở trang dự án${I('arrow-right')}</a>` : ''}
        </div>
        ${renderResultHtml()}
      </div>`;
    }

    function onClick(e) {
      const btn = e.target.closest('[data-pt-act]');
      if (!btn || !hostEl.contains(btn)) return;
      if (btn.dataset.ptAct === 'run') runTests();
    }

    hostEl.addEventListener('click', onClick);
    render();

    return {
      refreshView: render,
      destroy() {
        dead = true;
        stopTimer();
        hostEl.removeEventListener('click', onClick);
      },
    };
  }

  // Ô làm bài tập Android nhiều file (chấm bằng phòng lab Gradle + Robolectric).
  function mountAndroidExerciseWidget(hostEl, ex, opts) {
    const o = opts || {};
    const lab0 = ensureKotlinLab();
    const exId = ex.id;
    const hints = Array.isArray(ex.hints) ? ex.hints : [];
    const editFiles = Array.isArray(ex.files) ? ex.files : [];
    const supportFiles = Array.isArray(ex.support) ? ex.support : [];
    const allTabs = [
      ...editFiles.map(f => ({ path: f.path, readOnly: false, starter: f.starter || '', solution: f.solution || '' })),
      ...supportFiles.map(f => ({ path: f.path, readOnly: true, code: f.code || '' })),
    ];

    let activePath = allTabs[0] ? allTabs[0].path : '';
    let solActivePath = editFiles[0] ? editFiles[0].path : '';
    const editors = {}; // path -> CodeEditor instance
    const textareas = {}; // path -> HTMLTextAreaElement
    let diagCounts = {}; // path -> number of diagnostics

    let dead = false;
    let checking = false;
    let checkSecs = 0;
    let checkTimer = null;
    let lastCheck = null;
    let showTestCode = false;
    let showSolution = false;

    let previewBusy = false;
    let previewSecs = 0;
    let previewTimer = null;
    let previewRes = null;
    let previewSampleUrl = null;

    let inlinePrepWidget = null;
    let previewPrepWidget = null;
    let aiBusy = false;
    let aiErr = '';
    let aiTimer = null;
    let draftTimer = null;
    let draftDirty = false;

    const getExState = () => {
      const l = ensureKotlinLab();
      return (l.exercises[exId] && typeof l.exercises[exId] === 'object') ? l.exercises[exId] : {};
    };
    const isSolved = () => C.kotlinIsExerciseDone(getExState());

    const savedDraft = lab0.drafts && lab0.drafts[exId];
    const draftObj = (savedDraft && typeof savedDraft === 'object' && !Array.isArray(savedDraft)) ? savedDraft : null;

    function initialCodeFor(f) {
      if (draftObj && typeof draftObj[f.path] === 'string') return draftObj[f.path];
      if (typeof savedDraft === 'string' && editFiles.length === 1) return savedDraft;
      return f.starter || '';
    }

    function getFileCode(path) {
      const ta = textareas[path];
      if (ta) return ta.value;
      const f = editFiles.find(x => x.path === path);
      return f ? (f.starter || '') : '';
    }

    function collectFilesPayload() {
      return editFiles.map(f => ({ path: f.path, code: getFileCode(f.path) }));
    }

    function matchEditablePath(fileName) {
      if (!fileName) return editFiles.length === 1 ? editFiles[0].path : '';
      const exact = editFiles.find(f => f.path === fileName);
      if (exact) return exact.path;
      const b = androidBaseName(fileName).toLowerCase();
      const byBase = editFiles.find(f => androidBaseName(f.path).toLowerCase() === b);
      if (byBase) return byBase.path;
      return editFiles.length === 1 ? editFiles[0].path : '';
    }

    function matchAnyTabPath(fileName) {
      const edPath = matchEditablePath(fileName);
      if (edPath) return edPath;
      const b = androidBaseName(fileName).toLowerCase();
      const sup = supportFiles.find(f => f.path === fileName || androidBaseName(f.path).toLowerCase() === b);
      return sup ? sup.path : '';
    }

    function stopTimers() {
      if (checkTimer) { clearInterval(checkTimer); checkTimer = null; }
      if (previewTimer) { clearInterval(previewTimer); previewTimer = null; }
      if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
    }

    function destroyInlinePrep() {
      if (inlinePrepWidget) { inlinePrepWidget.destroy(); inlinePrepWidget = null; }
    }

    function destroyPreviewPrep() {
      if (previewPrepWidget) { previewPrepWidget.destroy(); previewPrepWidget = null; }
    }

    const levelLabel = o.isProject ? 'Project cuối chương' : ('Mức ' + (ex.level || 1));

    hostEl.innerHTML = `<div class="card card-pad ktl-ex-card and-ex-card">
      <div class="ktl-ex-head">
        <div class="row" style="gap:8px;flex:1;min-width:200px">
          <span class="badge ${o.isProject ? 'warn' : 'soft'}">${esc(levelLabel)}</span>
          <span class="badge soft">Android · Robolectric</span>
          <h3 class="ktl-ex-title">${esc(ex.title)}</h3>
          <span id="andExSolvedBadge">${isSolved() ? `<span class="badge ok">${I('circle-check-big')}Đã đạt</span>` : ''}</span>
        </div>
        <div class="row" style="gap:6px">
          <span class="small muted" id="andDraftNote"></span>
          <button type="button" class="btn sm ghost" data-and-act="reset" title="Khôi phục code ban đầu">${I('rotate-ccw')}Khôi phục code ban đầu</button>
        </div>
      </div>
      <div class="ktl-md ktl-ex-prompt">${C.renderSimpleMarkdown(ex.prompt)}</div>
      <div class="and-file-tabs" id="andFileTabs" role="tablist"></div>
      <div class="and-editor-panes" id="andEditorPanes">
        ${allTabs.map((t, i) => {
          if (t.readOnly) {
            return `<div class="and-tab-pane${t.path === activePath ? ' is-active' : ''}" data-pane-path="${esc(t.path)}">
              <div class="and-readonly-bar">
                <span class="badge soft">Cho sẵn · Chỉ đọc</span>
                <span class="small muted">${esc(t.path)}</span>
                <span class="spacer"></span>
                <button type="button" class="btn sm ghost" data-and-copy-sup="${esc(t.path)}">${I('copy')}Sao chép</button>
              </div>
              <pre class="ktl-code-pre and-sup-pre"><code>${highlightCodeReadOnly(t.code, androidFileLang(t.path))}</code></pre>
            </div>`;
          }
          return `<div class="and-tab-pane${t.path === activePath ? ' is-active' : ''}" data-pane-path="${esc(t.path)}">
            <div class="ktl-editor-shell">
              <textarea id="andExTa${i}" class="ktl-ta" data-file-path="${esc(t.path)}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="row ktl-ex-bar">
        <button type="button" class="btn primary" id="andCheckBtn" data-and-act="check">${I('check')}Chấm <kbd>Ctrl+Enter</kbd></button>
        ${ex.preview ? `<button type="button" class="btn" id="andPreviewBtn" data-and-act="preview">${I('eye')}Xem giao diện</button>` : ''}
        <span id="andTestBtnWrap"></span>
        <span class="spacer"></span>
        <span class="small muted">Tab chèn 4 dấu cách · tự lưu nháp từng file</span>
      </div>
      <div id="andCheckOut"></div>
      <div id="andPreviewOut"></div>
      <div id="andTestCodeBox"></div>
      <div id="andAiReviewBox"></div>
      <div class="ktl-hints-panel" id="andHintsPanel"></div>
    </div>`;

    function flushDraft(immediate) {
      clearTimeout(draftTimer);
      draftTimer = null;
      if (!draftDirty) return;
      draftDirty = false;
      const l = ensureKotlinLab();
      const map = {};
      editFiles.forEach(f => { map[f.path] = getFileCode(f.path); });
      l.drafts[exId] = map;
      save(immediate);
      const note = hostEl.querySelector('#andDraftNote');
      if (note && !dead) note.textContent = 'Đã lưu nháp';
    }

    function scheduleDraft() {
      draftDirty = true;
      const note = hostEl.querySelector('#andDraftNote');
      if (note) note.textContent = 'Đang lưu nháp…';
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => flushDraft(false), 1000);
    }

    function renderFileTabs() {
      const bar = hostEl.querySelector('#andFileTabs');
      if (!bar) return;
      bar.innerHTML = allTabs.map(t => {
        const errN = diagCounts[t.path] || 0;
        const active = t.path === activePath;
        return `<button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" class="and-file-tab${active ? ' on' : ''}${t.readOnly ? ' is-ro' : ''}${errN > 0 ? ' has-err' : ''}" data-and-tab="${esc(t.path)}">
          <span class="and-tab-name">${esc(androidBaseName(t.path) || t.path)}</span>
          ${t.readOnly ? '<span class="and-tab-ro">Cho sẵn</span>' : ''}
          ${errN > 0 ? `<span class="and-tab-err">${errN}</span>` : ''}
        </button>`;
      }).join('');
    }

    function switchTab(path) {
      if (!path || !allTabs.some(t => t.path === path)) return;
      activePath = path;
      renderFileTabs();
      hostEl.querySelectorAll('.and-tab-pane').forEach(p => {
        p.classList.toggle('is-active', p.dataset.panePath === activePath);
      });
      if (editors[activePath]) {
        try { editors[activePath].refresh(); } catch (e) { /* bỏ qua */ }
      }
    }

    function jumpToFileLine(fileName, line, col) {
      const target = matchAnyTabPath(fileName);
      if (target) switchTab(target);
      const ed = target ? editors[target] : null;
      if (ed && line > 0) {
        try { ed.goTo(line, col || 1); } catch (e) { /* bỏ qua */ }
      }
    }

    function applyDiagnosticsToEditors(diags) {
      const list = Array.isArray(diags) ? diags : [];
      const byPath = {};
      editFiles.forEach(f => { byPath[f.path] = []; });
      list.forEach(d => {
        if (!d) return;
        const p = matchEditablePath(d.file);
        if (p && byPath[p]) byPath[p].push(d);
      });
      diagCounts = {};
      editFiles.forEach(f => {
        const arr = byPath[f.path] || [];
        diagCounts[f.path] = arr.length;
        if (editors[f.path]) {
          try { editors[f.path].setDiagnostics(arr); } catch (e) { /* bỏ qua */ }
        }
      });
      renderFileTabs();
    }

    // Mount CodeEditor cho từng file sửa được
    const taList = Array.from(hostEl.querySelectorAll('textarea[data-file-path]'));
    editFiles.forEach(f => {
      const ta = taList.find(el => el.dataset.filePath === f.path);
      if (!ta) return;
      textareas[f.path] = ta;
      ta.value = initialCodeFor(f);
      ta.addEventListener('input', () => scheduleDraft());
      attachKotlinEditorKeys(ta, () => scheduleDraft(), () => doCheck(), () => editors[f.path]);
      if (window.CodeEditor) {
        const lang = androidFileLang(f.path);
        editors[f.path] = window.CodeEditor.mount(ta, {
          lang,
          lintDelay: 1200,
          lint: lang === 'kotlin'
            ? code => api('/lint', 'POST', { lang: 'kotlin-android', code })
            : null,
        });
      }
    });

    function syncActionBtns() {
      const cBtn = hostEl.querySelector('#andCheckBtn');
      if (cBtn) {
        cBtn.disabled = checking || previewBusy;
        cBtn.innerHTML = checking ? `${I('timer')}Đang chấm…` : `${I('check')}Chấm <kbd>Ctrl+Enter</kbd>`;
      }
      const pBtn = hostEl.querySelector('#andPreviewBtn');
      if (pBtn) {
        pBtn.disabled = checking || previewBusy;
        pBtn.innerHTML = previewBusy ? `${I('timer')}Đang dựng…` : `${I('eye')}Xem giao diện`;
      }
      const sb = hostEl.querySelector('#andExSolvedBadge');
      if (sb) sb.innerHTML = isSolved() ? `<span class="badge ok">${I('circle-check-big')}Đã đạt</span>` : '';

      const testWrap = hostEl.querySelector('#andTestBtnWrap');
      if (testWrap) {
        const st = getExState();
        const shown = Math.max(0, Number(st.hintsShown) || 0);
        const canSeeTest = Boolean(ex.testCode) && (Boolean(lastCheck) || Number(st.attempts || 0) > 0 || (hints.length > 0 && shown >= hints.length) || isSolved());
        testWrap.innerHTML = canSeeTest
          ? `<button type="button" class="btn sm ${showTestCode ? 'primary' : 'ghost'}" data-and-act="toggle-test">${I('code-xml')}${showTestCode ? 'Ẩn code test' : 'Xem code test'}</button>`
          : '';
      }
    }

    function renderDiagListHtml(diags) {
      if (!Array.isArray(diags) || !diags.length) return '';
      return `<div class="and-diag-list">${diags.map(d => {
        const fname = androidBaseName(d.file) || d.file || 'File';
        const lineTxt = d.line > 0 ? (' dòng ' + d.line) : '';
        return `<button type="button" class="and-diag-item" data-jump-file="${esc(d.file || '')}" data-jump-line="${Number(d.line) || 1}" data-jump-col="${Number(d.col) || 1}">
          <span class="and-diag-loc">${esc(fname + lineTxt)}:</span>
          <span class="and-diag-msg">${esc(d.message || '')}${d.hint ? ` · <span class="muted">${esc(d.hint)}</span>` : ''}</span>
        </button>`;
      }).join('')}</div>`;
    }

    function renderCheckResults() {
      const box = hostEl.querySelector('#andCheckOut');
      if (!box) return;
      destroyInlinePrep();
      if (checking) {
        const firstNote = androidCheckedOnce
          ? 'Thường mất khoảng 7–20 giây.'
          : 'Lần đầu có thể mất 1 phút (Gradle + Robolectric khởi động), các lần sau khoảng 7–20 giây.';
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>Đang chấm trên phòng lab Android… <span data-and-csec>${checkSecs}</span> giây</b><div class="small muted">${esc(firstNote)}</div></div></div>`;
        return;
      }
      if (!lastCheck) { box.innerHTML = ''; return; }
      const r = lastCheck;

      if (r.needPrepare) {
        box.innerHTML = `<div id="andInlinePrepHost" style="margin-top:8px"></div>`;
        const prepHost = box.querySelector('#andInlinePrepHost');
        if (prepHost) {
          inlinePrepWidget = mountAndroidLabStatusCard(prepHost, {
            inline: true,
            onReady: () => toast('Phòng lab Android đã sẵn sàng — bấm Chấm lại nhé!', 'ok'),
          });
        }
        return;
      }

      if (r.needSetup) {
        box.innerHTML = `<div class="ktl-err-box" style="margin-top:8px">
          <div class="ktl-err-title">${I('circle-alert')}<b>Chưa cài hoặc chưa tìm thấy Android Studio / SDK</b></div>
          <div class="ktl-err-body">
            <p style="margin:0 0 8px">${esc(r.error || 'Cần Android Studio và Android SDK để chấm bài Android trên máy.')}</p>
            <p class="small muted" style="margin:0 0 8px">Cài Android Studio và mở một lần để tải Android SDK, hoặc vào Cài đặt chỉ rõ <code>androidStudioDir</code> và <code>androidSdkDir</code>.</p>
            <a class="btn sm primary" href="#/cai-dat">${I('settings-2')}Mở Cài đặt</a>
          </div>
        </div>`;
        return;
      }

      const sum = C.androidCheckSummary(r);
      const vCls = sum.tone === 'ok' ? 'ok' : sum.tone === 'warn' ? 'warn' : 'bad';
      const vIcon = sum.tone === 'ok' ? 'circle-check-big' : sum.tone === 'warn' ? 'clock' : 'circle-x';
      const msText = typeof r.ms === 'number' ? ((r.ms / 1000).toFixed(1) + ' giây') : '';
      const diags = Array.isArray(r.diagnostics) ? r.diagnostics : [];
      const results = Array.isArray(r.results) ? r.results : [];

      const diagBlock = (r.verdict === 'Compile Error' || diags.length > 0)
        ? `${diags.length ? `<div class="and-diag-wrap"><div class="small muted" style="margin-bottom:6px">Bấm vào từng lỗi để nhảy sang đúng file và dòng:</div>${renderDiagListHtml(diags)}</div>` : ''}
           ${r.error ? `<div class="ktl-err-box" style="margin-top:8px"><div class="ktl-err-title">${I('circle-alert')}<b>Chi tiết lỗi biên dịch / kiểm tra</b></div><div class="ktl-err-body">${esc(r.error)}</div></div>` : ''}`
        : (r.error && r.verdict !== 'Accepted'
          ? `<div class="ktl-err-box" style="margin-top:8px"><div class="ktl-err-title">${I('circle-alert')}<b>Chi tiết lỗi</b></div><div class="ktl-err-body">${esc(r.error)}</div></div>`
          : '');

      const rowsHtml = results.length
        ? `<div class="ktl-tests-list">${results.map(tc => {
            const stCls = tc.status === 'OK' ? 'ok' : 'bad';
            const stText = tc.status === 'OK' ? 'Đạt' : tc.status === 'WA' ? 'Sai' : 'Lỗi khi chạy';
            const stIc = tc.status === 'OK' ? 'circle-check-big' : 'circle-x';
            let detail = '';
            if (tc.status === 'WA') {
              const hasExpAct = (tc.expected !== undefined && tc.expected !== null && String(tc.expected) !== '') ||
                (tc.actual !== undefined && tc.actual !== null && String(tc.actual) !== '');
              if (hasExpAct) {
                detail = `<div class="ktl-test-diff">
                  <div class="ktl-kv ok"><span>Mong đợi</span><code>${esc(tc.expected)}</code></div>
                  <div class="ktl-kv bad"><span>Nhận được</span><code>${esc(tc.actual)}</code></div>
                </div>`;
              } else if (tc.message) {
                detail = `<div class="ktl-test-err">${esc(tc.message)}</div>`;
              }
            } else if (tc.status === 'RE') {
              const locStr = [tc.file ? androidBaseName(tc.file) : '', tc.line > 0 ? ('dòng ' + tc.line) : ''].filter(Boolean).join(' ');
              const canJump = tc.file && matchAnyTabPath(tc.file) && tc.line > 0;
              detail = `<div class="ktl-test-err">
                ${locStr ? (canJump
                  ? `<button type="button" class="and-jump-inline" data-jump-file="${esc(tc.file)}" data-jump-line="${Number(tc.line)}" data-jump-col="1">${esc(locStr)}</button> `
                  : `<b>${esc(locStr)}:</b> `) : ''}
                ${esc(tc.message || 'Lỗi khi chạy test này')}
              </div>`;
            }
            return `<div class="ktl-test-row is-${stCls}">
              <div class="ktl-test-head">
                <span class="ktl-test-ic">${I(stIc)}</span>
                <b>${esc(tc.name || 'Test')}</b>
                <span class="spacer"></span>
                <span class="badge ${stCls}">${stText}</span>
              </div>
              ${detail}
            </div>`;
          }).join('')}</div>`
        : '';

      const nextBanner = (r.verdict === 'Accepted' && o.nextAfterAcceptHtml)
        ? `<div class="row" style="margin-top:10px">${o.nextAfterAcceptHtml}</div>`
        : '';

      box.innerHTML = `<div class="ktl-check-res">
        <div class="dsa-verdict-bar ${vCls}">
          ${I(vIcon, 'i-lg')}
          <div style="flex:1;min-width:0">
            <b>${esc(sum.label)}</b>
            ${msText ? `<div class="small">${esc(msText)}</div>` : ''}
          </div>
          ${r.verdict === 'Accepted' ? `<button type="button" class="btn sm" data-and-act="ai-review" ${aiBusy ? 'disabled' : ''}>${I('sparkles')}Nhờ AI nhận xét cách viết</button>` : ''}
        </div>
        ${diagBlock}
        ${rowsHtml}
        ${nextBanner}
      </div>`;
    }

    function renderPreviewOut() {
      const box = hostEl.querySelector('#andPreviewOut');
      if (!box) return;
      destroyPreviewPrep();
      if (previewBusy) {
        box.innerHTML = `<div class="ktl-busy-box" style="margin-top:10px"><div class="spinner"></div><div><b>Đang dựng giao diện… (20–100 giây) · <span data-and-psec>${previewSecs}</span>s</b><div class="small muted">Phòng lab đang render <code>@Preview</code> của Compose ra ảnh PNG.</div></div></div>`;
        return;
      }
      if (!previewRes) { box.innerHTML = ''; return; }
      const r = previewRes;
      if (r.needPrepare) {
        box.innerHTML = `<div id="andPreviewPrepHost" style="margin-top:10px"></div>`;
        const prepHost = box.querySelector('#andPreviewPrepHost');
        if (prepHost) {
          previewPrepWidget = mountAndroidLabStatusCard(prepHost, {
            inline: true,
            onReady: () => toast('Phòng lab Android đã sẵn sàng — bấm Xem giao diện lại nhé!', 'ok'),
          });
        }
        return;
      }
      if (!r.ok || !r.image) {
        const diags = Array.isArray(r.diagnostics) ? r.diagnostics : [];
        box.innerHTML = `<div class="ktl-err-box" style="margin-top:10px">
          <div class="ktl-err-title">${I('circle-alert')}<b>Chưa dựng được ảnh giao diện</b></div>
          <div class="ktl-err-body">${esc(r.error || 'Có lỗi khi dựng @Preview.')}${renderDiagListHtml(diags)}</div>
        </div>`;
        return;
      }
      const msTxt = typeof r.ms === 'number' ? ((r.ms / 1000).toFixed(1) + ' giây') : '';
      box.innerHTML = `<div class="and-preview-box">
        <div class="row" style="margin-bottom:8px;gap:8px;flex-wrap:wrap">
          <b>${I('eye')}Xem trước giao diện Compose</b>
          ${msTxt ? `<span class="small muted">(${esc(msTxt)})</span>` : ''}
          <span class="spacer"></span>
          <a class="btn sm ghost" href="${esc(r.image)}" download="${esc(exId)}-preview.png">${I('download')}Tải ảnh</a>
        </div>
        <div class="and-preview-grid${previewSampleUrl ? ' has-sample' : ''}">
          <figure class="and-preview-card">
            <figcaption><span class="badge soft">Của bạn</span></figcaption>
            <img src="${esc(r.image)}" alt="Giao diện bài làm của bạn">
          </figure>
          ${previewSampleUrl ? `<figure class="and-preview-card">
            <figcaption><span class="badge ok">Mẫu</span></figcaption>
            <img src="${esc(previewSampleUrl)}" alt="Giao diện mẫu tham khảo">
          </figure>` : ''}
        </div>
      </div>`;
    }

    function renderTestCodeBox() {
      const box = hostEl.querySelector('#andTestCodeBox');
      if (!box) return;
      if (!showTestCode || !ex.testCode) { box.innerHTML = ''; return; }
      box.innerHTML = `<div class="ktl-sol-box" style="margin-top:10px">
        <div class="row" style="margin-bottom:6px;gap:8px;flex-wrap:wrap">
          <b>${I('code-xml')}Code test dùng để chấm bài</b>
          <span class="spacer"></span>
          <button type="button" class="btn sm ghost" data-and-act="copy-test">${I('copy')}Sao chép</button>
          <button type="button" class="btn sm ghost" data-and-act="toggle-test">Ẩn</button>
        </div>
        <p class="small muted" style="margin:0 0 8px">Test này là code Kotlin bình thường (JUnit + Robolectric), chương 17 sẽ dạy viết test.</p>
        <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(ex.testCode, 'kotlin')}</code></pre>
      </div>`;
    }

    function renderAiReview() {
      const box = hostEl.querySelector('#andAiReviewBox');
      if (!box) return;
      if (aiBusy) {
        box.innerHTML = `<div class="ktl-busy-box" style="margin-top:10px"><div class="spinner"></div><div><b>AI đang nhận xét cách viết Android/Kotlin của bạn… <span id="andAiEl">0</span>s</b></div></div>`;
        return;
      }
      if (aiErr) {
        box.innerHTML = `<div class="ktl-err-box" style="margin-top:10px"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa nhận xét được</b></div><div class="ktl-err-body">${esc(aiErr)}<div class="row" style="margin-top:8px"><button type="button" class="btn sm primary" data-and-act="ai-review">${I('rotate-ccw')}Thử lại</button></div></div></div>`;
        return;
      }
      const savedRev = ensureKotlinLab().reviews[exId];
      if (!savedRev) {
        if (isSolved() && !(lastCheck && lastCheck.verdict === 'Accepted')) {
          box.innerHTML = `<div class="ktl-ai-prompt-row" style="margin-top:10px">
            <span class="small muted">Bài tập này đã đạt. Muốn AI nhận xét cách viết gọn và chuẩn Kotlin/Android hơn không?</span>
            <button type="button" class="btn sm" data-and-act="ai-review">${I('sparkles')}Nhờ AI nhận xét cách viết</button>
          </div>`;
        } else {
          box.innerHTML = '';
        }
        return;
      }
      box.innerHTML = `<div class="ktl-ai-card" style="margin-top:10px">
        <div class="row" style="margin-bottom:8px">
          <b>${I('sparkles')}Nhận xét cách viết Kotlin / Android</b>
          <span class="spacer"></span>
          ${savedRev.t ? `<span class="small muted">${fmtDate(savedRev.t)}</span>` : ''}
          <button type="button" class="btn sm ghost" data-and-act="ai-review">${I('rotate-ccw')}Nhận xét lại</button>
        </div>
        <p style="margin:0 0 8px">${nl2br(savedRev.praise_vi)}</p>
        ${(savedRev.tips_vi || []).length ? `<ul class="ktl-ai-tips">${savedRev.tips_vi.map(x => `<li>${C.renderSimpleInlineMarkdown(x)}</li>`).join('')}</ul>` : ''}
        ${savedRev.ts_note_vi ? `<div class="small muted" style="margin:8px 0">${I('info')} ${C.renderSimpleInlineMarkdown(savedRev.ts_note_vi)}</div>` : ''}
        ${savedRev.improved_code ? `<details style="margin-top:8px"><summary><b>Gợi ý viết gọn hơn</b></summary><pre class="ktl-code-pre" style="margin-top:8px"><code>${highlightCodeReadOnly(savedRev.improved_code, 'kotlin')}</code></pre><div class="row" style="margin-top:6px"><button type="button" class="btn sm ghost" data-and-act="copy-ai-code">${I('copy')}Sao chép code gợi ý</button></div></details>` : ''}
        <div class="row" style="margin-top:8px"><button type="button" class="btn sm ghost" data-and-act="report-ai-rev">${I('flag')}Báo sai</button></div>
      </div>`;
    }

    function renderHintsPanel() {
      const box = hostEl.querySelector('#andHintsPanel');
      if (!box) return;
      const st = getExState();
      const shown = Math.max(0, Math.min(hints.length, Number(st.hintsShown) || 0));
      const solved = isSolved();
      const solFiles = editFiles.filter(f => f && f.solution);
      const canSeeSol = solFiles.length > 0 && (solved || shown >= hints.length);
      if (solFiles.length && !solFiles.some(f => f.path === solActivePath)) {
        solActivePath = solFiles[0].path;
      }

      const listHtml = hints.slice(0, shown).map((h, i) => `
        <div class="ktl-hint-item">
          <span class="badge soft">Gợi ý ${i + 1}/${hints.length}</span>
          <div>${C.renderSimpleInlineMarkdown(h)}</div>
        </div>`).join('');

      const activeSol = solFiles.find(f => f.path === solActivePath) || solFiles[0];
      const solHtml = showSolution && canSeeSol && activeSol
        ? `<div class="ktl-sol-box">
            <div class="row" style="margin-bottom:6px;gap:8px;flex-wrap:wrap">
              <b>${I('eye')}Lời giải mẫu</b>
              <span class="spacer"></span>
              <button type="button" class="btn sm ghost" data-and-act="copy-sol">${I('copy')}Sao chép file này</button>
              <button type="button" class="btn sm ghost" data-and-act="toggle-sol">Ẩn</button>
            </div>
            ${solFiles.length > 1 ? `<div class="and-file-tabs and-sol-tabs">${solFiles.map(sf => `<button type="button" class="and-file-tab${sf.path === solActivePath ? ' on' : ''}" data-and-sol-tab="${esc(sf.path)}">${esc(androidBaseName(sf.path) || sf.path)}</button>`).join('')}</div>` : ''}
            <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(activeSol.solution, androidFileLang(activeSol.path))}</code></pre>
          </div>`
        : '';

      box.innerHTML = `
        <div class="row ktl-hints-bar">
          ${hints.length > 0
            ? (shown < hints.length
              ? `<button type="button" class="btn sm" data-and-act="hint-more">${I('lightbulb')}Gợi ý ${shown + 1}/${hints.length}</button>`
              : `<span class="small muted">${I('lightbulb')}Đã mở đủ ${hints.length} gợi ý</span>`)
            : ''}
          ${shown > 0 ? `<button type="button" class="btn sm ghost" data-and-act="hint-hide">Thu gọn gợi ý</button>` : ''}
          <span class="spacer"></span>
          ${solFiles.length > 0
            ? (canSeeSol
              ? `<button type="button" class="btn sm ${showSolution ? 'primary' : ''}" data-and-act="toggle-sol">${I('eye')}${showSolution ? 'Ẩn lời giải mẫu' : 'Xem lời giải mẫu'}</button>`
              : `<span class="small muted">Xem đủ ${hints.length} gợi ý hoặc làm đạt để mở lời giải mẫu</span>`)
            : ''}
        </div>
        ${listHtml ? `<div class="ktl-hints-list">${listHtml}</div>` : ''}
        ${solHtml}`;
    }

    async function doCheck() {
      if (checking || previewBusy) return;
      flushDraft(false);
      const files = collectFilesPayload();
      if (!files.some(f => f.code.trim())) return toast('Viết code trước khi chấm nhé!', 'bad');
      checking = true;
      checkSecs = 0;
      lastCheck = null;
      syncActionBtns();
      renderCheckResults();
      const t0 = Date.now();
      if (checkTimer) clearInterval(checkTimer);
      checkTimer = setInterval(() => {
        checkSecs = Math.round((Date.now() - t0) / 1000);
        const el = hostEl.querySelector('[data-and-csec]');
        if (el) el.textContent = String(checkSecs);
      }, 1000);

      try {
        const r = await api('/android/check', 'POST', { exerciseId: exId, files });
        if (checkTimer) { clearInterval(checkTimer); checkTimer = null; }
        if (dead) return;
        checking = false;
        lastCheck = r;
        if (r && r.ok !== false && !r.needPrepare && !r.needSetup) androidCheckedOnce = true;
        applyDiagnosticsToEditors(r && r.diagnostics);

        if (r && !r.needPrepare && !r.needSetup && r.ok !== false) {
          const accepted = r.verdict === 'Accepted';
          const rec = C.kotlinRecordExerciseResult(ensureKotlinLab(), exId, { accepted, now: Date.now(), today: today() });
          S.kotlinLab = rec.kotlinLab;
          if (accepted) {
            if (rec.firstSolve) {
              gain(o.isProject ? C.XP.kotlin_project : C.XP.kotlin_exercise, (o.isProject ? 'xong project: ' : 'đạt bài tập Android: ') + ex.title);
              celebrate();
            } else {
              beepShort();
              toast('Đạt hết ' + r.passed + '/' + r.total + ' test!', 'ok');
            }
          }
          save();
          if (accepted && typeof o.onAccepted === 'function') o.onAccepted({ firstSolve: rec.firstSolve, result: r });
          if (typeof o.onStateChange === 'function') o.onStateChange();
        }
        syncActionBtns();
        renderCheckResults();
        renderAiReview();
        renderHintsPanel();
      } catch (e) {
        if (checkTimer) { clearInterval(checkTimer); checkTimer = null; }
        if (dead) return;
        checking = false;
        lastCheck = { ok: false, verdict: 'Error', error: e.message || 'Không gọi được API chấm bài Android' };
        syncActionBtns();
        renderCheckResults();
      }
    }

    async function doPreview() {
      if (checking || previewBusy) return;
      flushDraft(false);
      const files = collectFilesPayload();
      previewBusy = true;
      previewSecs = 0;
      previewRes = null;
      previewSampleUrl = null;
      syncActionBtns();
      renderPreviewOut();
      const t0 = Date.now();
      if (previewTimer) clearInterval(previewTimer);
      previewTimer = setInterval(() => {
        previewSecs = Math.round((Date.now() - t0) / 1000);
        const el = hostEl.querySelector('[data-and-psec]');
        if (el) el.textContent = String(previewSecs);
      }, 1000);

      try {
        const sampleCandidate = 'data/kotlin/previews/' + encodeURIComponent(exId) + '.png';
        const [r, sampleOk] = await Promise.all([
          api('/android/preview', 'POST', { exerciseId: exId, files }),
          fetch(sampleCandidate).then(resp => resp.ok && /^image\//i.test(resp.headers.get('content-type') || '')).catch(() => false),
        ]);
        if (previewTimer) { clearInterval(previewTimer); previewTimer = null; }
        if (dead) return;
        previewBusy = false;
        previewRes = r;
        previewSampleUrl = sampleOk ? sampleCandidate : null;
        if (r && Array.isArray(r.diagnostics) && r.diagnostics.length) {
          applyDiagnosticsToEditors(r.diagnostics);
        }
      } catch (e) {
        if (previewTimer) { clearInterval(previewTimer); previewTimer = null; }
        if (dead) return;
        previewBusy = false;
        previewRes = { ok: false, error: e.message || 'Không gọi được API dựng giao diện' };
      }
      syncActionBtns();
      renderPreviewOut();
    }

    async function doAiReview() {
      if (aiBusy) return;
      flushDraft(false);
      const joinedCode = editFiles.map(f => '// File: ' + f.path + '\n' + getFileCode(f.path)).join('\n\n').trim();
      if (!joinedCode) return toast('Chưa có code để nhận xét', 'bad');
      aiBusy = true;
      aiErr = '';
      renderAiReview();
      const t0 = Date.now();
      if (aiTimer) clearInterval(aiTimer);
      aiTimer = setInterval(() => {
        const el = hostEl.querySelector('#andAiEl');
        if (el) el.textContent = String(Math.round((Date.now() - t0) / 1000));
      }, 1000);

      try {
        const concepts = C.kotlinConceptsForReview(KOTLIN_CURRICULUM, ensureKotlinLab(), o.lessonId || o.chapterId);
        const r = await runAI('kotlin_lab_review', {
          lessonTitle: o.lessonTitle || '',
          exerciseTitle: ex.title || '',
          prompt: ex.prompt || '',
          code: joinedCode,
          learnedConcepts: concepts,
        });
        if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
        if (dead) return;
        aiBusy = false;
        const l = ensureKotlinLab();
        l.reviews[exId] = Object.assign({ t: Date.now() }, r);
        save();
        renderAiReview();
      } catch (e) {
        if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
        if (dead) return;
        aiBusy = false;
        aiErr = e.code === 'het_luot' ? 'Tài khoản Antigravity hết lượt. Đổi tài khoản rồi bấm Thử lại.' : e.message;
        renderAiReview();
      }
    }

    function onClick(e) {
      const tab = e.target.closest('[data-and-tab]');
      if (tab && hostEl.contains(tab)) {
        switchTab(tab.dataset.andTab);
        return;
      }
      const solTab = e.target.closest('[data-and-sol-tab]');
      if (solTab && hostEl.contains(solTab)) {
        solActivePath = solTab.dataset.andSolTab;
        renderHintsPanel();
        return;
      }
      const jump = e.target.closest('[data-jump-file]');
      if (jump && hostEl.contains(jump)) {
        jumpToFileLine(jump.dataset.jumpFile, Number(jump.dataset.jumpLine) || 1, Number(jump.dataset.jumpCol) || 1);
        return;
      }
      const cpSup = e.target.closest('[data-and-copy-sup]');
      if (cpSup && hostEl.contains(cpSup)) {
        const sf = supportFiles.find(x => x.path === cpSup.dataset.andCopySup);
        return copyTextToClipboard((sf && sf.code) || '', 'Đã sao chép file ' + androidBaseName(cpSup.dataset.andCopySup) + '!');
      }
      const btn = e.target.closest('[data-and-act]');
      if (!btn || !hostEl.contains(btn)) return;
      const act = btn.dataset.andAct;
      if (act === 'check') return doCheck();
      if (act === 'preview') return doPreview();
      if (act === 'ai-review') return doAiReview();
      if (act === 'toggle-test') {
        showTestCode = !showTestCode;
        syncActionBtns();
        renderTestCodeBox();
        return;
      }
      if (act === 'copy-test') {
        return copyTextToClipboard(ex.testCode || '', 'Đã sao chép code test!');
      }
      if (act === 'reset') {
        if (!confirm('Khôi phục toàn bộ file của bài tập này về code ban đầu?')) return;
        clearTimeout(draftTimer); draftTimer = null; draftDirty = false;
        editFiles.forEach(f => {
          const ta = textareas[f.path];
          if (ta) ta.value = f.starter || '';
          if (editors[f.path]) {
            try { editors[f.path].setDiagnostics([]); editors[f.path].refresh(); } catch (err) { /* bỏ qua */ }
          }
        });
        diagCounts = {};
        const l = ensureKotlinLab();
        delete l.drafts[exId];
        save();
        renderFileTabs();
        const note = hostEl.querySelector('#andDraftNote');
        if (note) note.textContent = '';
        toast('Đã khôi phục code ban đầu', 'ok');
        return;
      }
      if (act === 'hint-more') {
        const l = ensureKotlinLab();
        const cur = (l.exercises[exId] && typeof l.exercises[exId] === 'object') ? l.exercises[exId] : { status: 'todo', attempts: 0, solvedAt: null, hintsShown: 0 };
        const nextShown = Math.min(hints.length, (Number(cur.hintsShown) || 0) + 1);
        l.exercises[exId] = Object.assign({ status: 'todo', attempts: 0, solvedAt: null }, cur, { hintsShown: nextShown });
        save();
        syncActionBtns();
        renderHintsPanel();
        return;
      }
      if (act === 'hint-hide') {
        const l = ensureKotlinLab();
        if (l.exercises[exId]) {
          l.exercises[exId] = Object.assign({}, l.exercises[exId], { hintsShown: 0 });
          save();
        }
        syncActionBtns();
        renderHintsPanel();
        return;
      }
      if (act === 'toggle-sol') {
        showSolution = !showSolution;
        if (showSolution) {   // đã xem lời giải: lần đạt kế tiếp tính là chưa tự làm được (về hộp 1)
          const lx = ensureKotlinLab();
          lx.exercises[exId] = Object.assign({ status: 'attempted', attempts: 0, solvedAt: null, hintsShown: 0 }, lx.exercises[exId] || {}, { sawSolution: true });
          save();
        }
        renderHintsPanel();
        return;
      }
      if (act === 'copy-sol') {
        const sf = editFiles.find(x => x.path === solActivePath) || editFiles[0];
        return copyTextToClipboard((sf && sf.solution) || '', 'Đã sao chép lời giải mẫu!');
      }
      if (act === 'copy-ai-code') {
        const sr = ensureKotlinLab().reviews[exId];
        return copyTextToClipboard((sr && sr.improved_code) || '', 'Đã sao chép code gợi ý!');
      }
      if (act === 'report-ai-rev') {
        return report({ kind: 'kotlin_lab_review', exerciseId: exId, review: ensureKotlinLab().reviews[exId] });
      }
    }

    hostEl.addEventListener('click', onClick);
    renderFileTabs();
    syncActionBtns();
    renderHintsPanel();
    renderAiReview();

    const beforeFlushHook = () => flushDraft(true);
    const offBeforeFlush = typeof o.registerBeforeFlush === 'function' ? o.registerBeforeFlush(beforeFlushHook) : null;

    function destroy() {
      if (dead) return;
      flushDraft(false);
      dead = true;
      if (typeof offBeforeFlush === 'function') offBeforeFlush();
      clearTimeout(draftTimer); draftTimer = null;
      stopTimers();
      destroyInlinePrep();
      destroyPreviewPrep();
      Object.keys(editors).forEach(k => {
        try { editors[k].destroy(); } catch (err) { /* bỏ qua */ }
        delete editors[k];
      });
      hostEl.removeEventListener('click', onClick);
    }
    if (typeof o.registerCleanup === 'function') o.registerCleanup(destroy);
    return { destroy, flushDraft };
  }

  // Ô bài tập thực hành trên Android Studio / điện thoại (kind: 'task').
  function mountTaskExerciseWidget(hostEl, ex, opts) {
    const o = opts || {};
    const exId = ex.id;
    const hints = Array.isArray(ex.hints) ? ex.hints : [];
    const steps = Array.isArray(ex.steps) ? ex.steps : [];
    const verify = ex.verify || null;

    let dead = false;
    let fgBusy = false;
    let fgDevices = null;
    let fgSerial = '';
    let fgRes = null;
    let fgErr = '';
    let crashVerifyOk = false;
    let crashWidget = null;
    let projTestWidget = null;

    const getExState = () => {
      const l = ensureKotlinLab();
      return (l.exercises[exId] && typeof l.exercises[exId] === 'object') ? l.exercises[exId] : {};
    };
    const isSolved = () => C.kotlinIsExerciseDone(getExState());

    function markTaskDone(fromVerify) {
      const rec = C.kotlinRecordExerciseResult(ensureKotlinLab(), exId, { accepted: true, now: Date.now(), today: today() });
      S.kotlinLab = rec.kotlinLab;
      if (rec.firstSolve) {
        gain(C.XP.kotlin_exercise, 'xong bài thực hành Android: ' + ex.title);
        celebrate();
      } else {
        beepShort();
        toast(fromVerify ? 'Kiểm tra đạt — đã ghi nhận hoàn thành!' : 'Đã đánh dấu hoàn thành bài thực hành!', 'ok');
      }
      save();
      if (typeof o.onAccepted === 'function') o.onAccepted({ firstSolve: rec.firstSolve });
      if (typeof o.onStateChange === 'function') o.onStateChange();
      renderStatusAndDone();
    }

    function renderStatusAndDone() {
      const sb = hostEl.querySelector('#tkSolvedBadge');
      if (sb) sb.innerHTML = isSolved() ? `<span class="badge ok">${I('circle-check-big')}Đã đạt</span>` : '';
      const bar = hostEl.querySelector('#tkDoneBar');
      if (!bar) return;
      if (isSolved()) {
        bar.innerHTML = `<div class="dsa-verdict-bar ok" style="margin-top:0">
          ${I('circle-check-big', 'i-lg')}
          <div style="flex:1;min-width:0">
            <b>Bạn đã hoàn thành bài thực hành này!</b>
            <div class="small">Bạn vẫn có thể kiểm tra lại trên điện thoại bất cứ lúc nào.</div>
          </div>
          ${o.nextAfterAcceptHtml || ''}
        </div>`;
      } else {
        bar.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap">
          <button type="button" class="btn primary" data-tk-act="mark-done">${I('circle-check-big')}Tui làm xong rồi</button>
          <span class="small muted">Tick các bước ở trên${verify ? ' và kiểm tra xong' : ''} rồi bấm để ghi nhận hoàn thành.</span>
        </div>`;
      }
    }

    function renderFgOut() {
      const box = hostEl.querySelector('#tkFgOut');
      if (!box) return;
      if (fgBusy) {
        box.innerHTML = `<div class="ktl-busy-box" style="margin-top:10px"><div class="spinner"></div><div><b>Đang kiểm tra app đang mở trên điện thoại…</b></div></div>`;
        return;
      }
      if (fgErr) {
        box.innerHTML = `<div class="ktl-err-box" style="margin-top:10px"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa kiểm tra được</b></div><div class="ktl-err-body">${esc(fgErr)}</div></div>`;
        return;
      }
      if (fgDevices !== null) {
        const ready = fgDevices.filter(d => d && d.state === 'device');
        const unauth = fgDevices.filter(d => d && d.state === 'unauthorized');
        if (fgDevices.length === 0) {
          box.innerHTML = `<div style="margin-top:10px">${renderUsbGuideHtml({ compact: true, showPhoneLink: true })}</div>`;
          return;
        }
        if (ready.length === 0 && unauth.length > 0) {
          box.innerHTML = `<div class="banner warn" style="margin-top:10px">${I('smartphone')}<span>Điện thoại đang chờ bạn xác nhận (<code>unauthorized</code>). Hãy mở khóa màn hình và bấm <b>Cho phép</b> trên hộp thoại Gỡ lỗi USB, rồi bấm <b>Kiểm tra trên điện thoại</b> lại.</span></div>`;
          return;
        }
        if (ready.length === 0) {
          box.innerHTML = `<div class="banner warn" style="margin-top:10px">${I('smartphone')}<span>Thiết bị đang ở trạng thái <code>offline</code>. Rút cáp cắm lại rồi bấm kiểm tra lại.</span></div>`;
          return;
        }
        const pickerHtml = ready.length > 1
          ? `<div class="row" style="gap:8px;margin-bottom:8px;flex-wrap:wrap">
              <label class="small muted" for="tkFgSel">Chọn điện thoại:</label>
              <select id="tkFgSel" class="input and-dev-select" data-tk-fg-dev>${ready.map(d => `<option value="${esc(d.serial)}" ${d.serial === fgSerial ? 'selected' : ''}>${esc((d.model || 'Android') + ' (' + d.serial + ')')}</option>`).join('')}</select>
              <button type="button" class="btn sm" data-tk-act="verify-fg-only">Kiểm tra máy này</button>
            </div>`
          : '';
        if (!fgRes) { box.innerHTML = `<div style="margin-top:10px">${pickerHtml}</div>`; return; }
        const chk = C.androidForegroundOk(fgRes.package, verify && verify.packagePrefix);
        box.innerHTML = `<div style="margin-top:10px">
          ${pickerHtml}
          <div class="dsa-verdict-bar ${chk.ok ? 'ok' : 'warn'}" style="margin-top:0">
            ${I(chk.ok ? 'circle-check-big' : 'circle-alert', 'i-lg')}
            <div style="flex:1;min-width:0">
              <b>${esc(chk.ok ? 'Kiểm tra đạt — đã tự đánh dấu hoàn thành!' : 'Chưa đạt — hãy kiểm tra lại')}</b>
              <div class="small">${esc(chk.reason)}</div>
              <div class="small" style="margin-top:4px">Gói đang mở: <code>${esc(fgRes.package || '(không rõ)')}</code>${fgRes.activity ? ' · Activity: <code>' + esc(fgRes.activity) + '</code>' : ''}</div>
            </div>
          </div>
        </div>`;
        return;
      }
      box.innerHTML = '';
    }

    async function runForegroundCheck(skipDeviceList) {
      if (fgBusy) return;
      fgBusy = true;
      fgErr = '';
      fgRes = null;
      renderFgOut();
      try {
        if (!skipDeviceList || !fgSerial) {
          const dr = await api('/android/devices');
          if (dead) return;
          if (dr && dr.ok === false) {
            fgBusy = false;
            fgErr = dr.error || 'Không chạy được adb để tìm điện thoại.';
            renderFgOut();
            return;
          }
          fgDevices = Array.isArray(dr && dr.devices) ? dr.devices : [];
          const ready = fgDevices.filter(d => d && d.state === 'device');
          if (ready.length === 0) {
            fgBusy = false;
            renderFgOut();
            return;
          }
          if (!ready.some(d => d.serial === fgSerial)) fgSerial = ready[0].serial;
        }
        const fr = await api('/android/foreground', 'POST', { serial: fgSerial });
        if (dead) return;
        fgBusy = false;
        if (fr && fr.ok === false) {
          fgErr = fr.error || 'Không đọc được app đang mở trên điện thoại.';
          renderFgOut();
          return;
        }
        fgRes = fr;
        const chk = C.androidForegroundOk(fr.package, verify && verify.packagePrefix);
        renderFgOut();
        if (chk.ok) markTaskDone(true);
      } catch (e) {
        if (dead) return;
        fgBusy = false;
        fgErr = e.message || 'Lỗi khi kiểm tra trên điện thoại';
        renderFgOut();
      }
    }

    function renderCrashVerifyBadge() {
      const el = hostEl.querySelector('#tkCrashBadge');
      if (!el) return;
      el.innerHTML = crashVerifyOk
        ? `<div class="banner ok" style="margin-bottom:10px">${I('circle-check-big')}<span>Đã hoàn thành bước đọc &amp; nhờ AI giải thích crash! Sau khi bạn sửa xong lỗi trong Android Studio và chạy lại app ổn định, bấm <b>Tui làm xong rồi</b> bên dưới.</span></div>`
        : '';
    }

    function renderHintsPanel() {
      const box = hostEl.querySelector('#tkHintsPanel');
      if (!box) return;
      if (!hints.length) { box.innerHTML = ''; return; }
      const st = getExState();
      const shown = Math.max(0, Math.min(hints.length, Number(st.hintsShown) || 0));
      const listHtml = hints.slice(0, shown).map((h, i) => `
        <div class="ktl-hint-item">
          <span class="badge soft">Gợi ý ${i + 1}/${hints.length}</span>
          <div>${C.renderSimpleInlineMarkdown(h)}</div>
        </div>`).join('');
      box.innerHTML = `
        <div class="row ktl-hints-bar">
          ${shown < hints.length
            ? `<button type="button" class="btn sm" data-tk-act="hint-more">${I('lightbulb')}Gợi ý ${shown + 1}/${hints.length}</button>`
            : `<span class="small muted">${I('lightbulb')}Đã mở đủ ${hints.length} gợi ý</span>`}
          ${shown > 0 ? `<button type="button" class="btn sm ghost" data-tk-act="hint-hide">Thu gọn gợi ý</button>` : ''}
        </div>
        ${listHtml ? `<div class="ktl-hints-list">${listHtml}</div>` : ''}`;
    }

    let verifyHtml = '';
    if (verify && verify.type === 'foreground') {
      verifyHtml = `<div class="and-verify-box">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="btn primary" data-tk-act="verify-fg">${I('smartphone')}Kiểm tra trên điện thoại</button>
          <a class="btn sm ghost" href="#/kotlin/dien-thoai">${I('smartphone')}Trang Điện thoại &amp; Logcat</a>
        </div>
        ${verify.packagePrefix ? `<div class="small muted" style="margin-top:6px">Yêu cầu app đang mở có tên gói bắt đầu bằng <code>${esc(verify.packagePrefix)}</code>.</div>` : ''}
        <div id="tkFgOut"></div>
      </div>`;
    } else if (verify && verify.type === 'crash') {
      verifyHtml = `<div class="and-verify-box">
        <div id="tkCrashBadge"></div>
        <div id="tkCrashHost"></div>
      </div>`;
    } else if (verify && verify.type === 'project-test') {
      verifyHtml = `<div class="and-verify-box">
        <div class="row" style="gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <b>${I('code-xml')}Kiểm tra bằng unit test trong project</b>
          <span class="spacer"></span>
          <a class="btn sm ghost" href="#/kotlin/dien-thoai">${I('smartphone')}Trang Điện thoại &amp; Logcat</a>
        </div>
        <div id="tkProjTestHost"></div>
      </div>`;
    }

    hostEl.innerHTML = `<div class="card card-pad ktl-ex-card and-task-card">
      <div class="ktl-ex-head">
        <div class="row" style="gap:8px;flex:1;min-width:200px">
          <span class="badge soft">Mức ${ex.level || 1}</span>
          <span class="badge soft">${I('smartphone')}Thực hành trên máy / điện thoại</span>
          <h3 class="ktl-ex-title">${esc(ex.title)}</h3>
          <span id="tkSolvedBadge"></span>
        </div>
      </div>
      <div class="ktl-md ktl-ex-prompt">${C.renderSimpleMarkdown(ex.prompt)}</div>
      ${renderStepsChecklistHtml(exId, steps, { title: 'Các bước thực hiện' })}
      ${verifyHtml}
      <div id="tkDoneBar" class="and-task-donebar"></div>
      <div class="ktl-hints-panel" id="tkHintsPanel"></div>
    </div>`;

    if (verify && verify.type === 'crash') {
      const ch = hostEl.querySelector('#tkCrashHost');
      if (ch) {
        crashWidget = mountCrashReaderWidget(ch, {
          ownDevicePicker: true,
          lessonTitle: o.lessonTitle || '',
          onExplained: () => {
            crashVerifyOk = true;
            renderCrashVerifyBadge();
          },
        });
      }
    } else if (verify && verify.type === 'project-test') {
      const ph = hostEl.querySelector('#tkProjTestHost');
      if (ph) {
        projTestWidget = mountAndroidProjectTestWidget(ph, verify.projectId, {
          showProjectLink: true,
          buttonLabel: 'Chạy test project',
        });
      }
    }

    function onChange(e) {
      if (e.target && e.target.matches('[data-tk-fg-dev]')) {
        fgSerial = e.target.value;
      }
    }

    function onClick(e) {
      const btn = e.target.closest('[data-tk-act]');
      if (!btn || !hostEl.contains(btn)) return;
      const act = btn.dataset.tkAct;
      if (act === 'mark-done') return markTaskDone(false);
      if (act === 'verify-fg') return runForegroundCheck(false);
      if (act === 'verify-fg-only') return runForegroundCheck(true);
      if (act === 'hint-more') {
        const l = ensureKotlinLab();
        const cur = (l.exercises[exId] && typeof l.exercises[exId] === 'object') ? l.exercises[exId] : { status: 'todo', attempts: 0, solvedAt: null, hintsShown: 0 };
        const nextShown = Math.min(hints.length, (Number(cur.hintsShown) || 0) + 1);
        l.exercises[exId] = Object.assign({ status: 'todo', attempts: 0, solvedAt: null }, cur, { hintsShown: nextShown });
        save();
        renderHintsPanel();
        return;
      }
      if (act === 'hint-hide') {
        const l = ensureKotlinLab();
        if (l.exercises[exId]) {
          l.exercises[exId] = Object.assign({}, l.exercises[exId], { hintsShown: 0 });
          save();
        }
        renderHintsPanel();
        return;
      }
    }

    hostEl.addEventListener('change', onChange);
    hostEl.addEventListener('click', onClick);
    renderStatusAndDone();
    renderHintsPanel();

    function destroy() {
      dead = true;
      if (crashWidget) { crashWidget.destroy(); crashWidget = null; }
      if (projTestWidget) { projTestWidget.destroy(); projTestWidget = null; }
      hostEl.removeEventListener('change', onChange);
      hostEl.removeEventListener('click', onClick);
    }
    if (typeof o.registerCleanup === 'function') o.registerCleanup(destroy);
    return { destroy };
  }

  // Trang Điện thoại & Logcat (#/kotlin/dien-thoai)
  function viewAndroidPhone() {
    let dead = false;
    let loadingDevs = true;
    let devErr = '';
    let devices = [];
    let selectedSerial = '';
    let shotBusy = false;
    let shotImg = '';
    let shotErr = '';
    let fgBusy = false;
    let fgRes = null;
    let fgErr = '';
    let crashWidget = null;

    onCleanup(() => {
      dead = true;
      if (crashWidget) { crashWidget.destroy(); crashWidget = null; }
    });

    function selectedDevice() {
      return devices.find(d => d && d.serial === selectedSerial) || null;
    }

    function readySerial() {
      const d = selectedDevice();
      return (d && d.state === 'device') ? d.serial : '';
    }

    function renderDevicesBox() {
      const box = $('#andPhoneDevs');
      if (!box) return;
      if (loadingDevs) {
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>Đang tìm điện thoại Android qua adb…</b></div></div>`;
        return;
      }
      if (devErr) {
        box.innerHTML = `<div class="ktl-err-box"><div class="ktl-err-title">${I('circle-alert')}<b>Không gọi được adb</b></div><div class="ktl-err-body">${esc(devErr)} <a href="#/cai-dat" style="text-decoration:underline;margin-left:6px">Mở Cài đặt</a></div></div>`;
        return;
      }
      if (!devices.length) {
        box.innerHTML = `<div class="empty small" style="padding:18px 8px">
          <p style="margin:0 0 8px">Chưa thấy điện thoại nào đang cắm vào máy tính.</p>
          <p class="muted" style="margin:0">Mở mục <b>Hướng dẫn kết nối điện thoại Android</b> ở trên, cắm cáp dữ liệu rồi bấm <b>Làm mới</b>.</p>
        </div>`;
        return;
      }
      box.innerHTML = `<div class="and-device-list">${devices.map(d => {
        const isReady = d.state === 'device';
        const isUnauth = d.state === 'unauthorized';
        const badgeCls = isReady ? 'ok' : isUnauth ? 'warn' : 'bad';
        const stateTxt = isReady ? 'Sẵn sàng' : isUnauth ? 'Chưa cho phép' : (d.state || 'Ngoại tuyến');
        const sel = d.serial === selectedSerial;
        return `<button type="button" class="and-device-row${sel ? ' is-selected' : ''}" data-ph-dev="${esc(d.serial)}">
          <span class="and-dev-ic">${I('smartphone')}</span>
          <div style="flex:1;min-width:0;text-align:left">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <b>${esc(d.model || 'Thiết bị Android')}</b>
              <code class="small">${esc(d.serial)}</code>
            </div>
            ${isUnauth ? `<div class="small" style="color:var(--warn);margin-top:3px">Mở khóa điện thoại và bấm <b>Cho phép</b> trên hộp thoại Gỡ lỗi USB, rồi bấm Làm mới.</div>` : ''}
          </div>
          <span class="badge ${badgeCls}">${esc(stateTxt)}</span>
        </button>`;
      }).join('')}</div>`;
    }

    function renderActionsBox() {
      const wrap = $('#andPhoneTools');
      if (!wrap) return;
      const serial = readySerial();
      if (!serial) {
        if (crashWidget) { crashWidget.destroy(); crashWidget = null; }
        wrap.innerHTML = `<div class="card card-pad small muted">Chọn một điện thoại ở trạng thái <b>Sẵn sàng</b> phía trên để chụp màn hình, xem app đang mở và đọc crash logcat.</div>`;
        return;
      }
      if (!wrap.querySelector('#andPhoneCrashHost')) {
        wrap.innerHTML = `
          <div class="grid cols-2 and-phone-grid">
            <div class="card card-pad">
              <div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">
                <b>${I('camera')}Chụp màn hình</b>
                <span class="spacer"></span>
                <button type="button" class="btn sm primary" id="phShotBtn" data-ph-act="shot">${I('camera')}Chụp màn hình</button>
              </div>
              <div id="phShotOut" class="small muted">Bấm để chụp ảnh màn hình hiện tại của điện thoại.</div>
            </div>
            <div class="card card-pad">
              <div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">
                <b>${I('smartphone')}App đang mở</b>
                <span class="spacer"></span>
                <button type="button" class="btn sm primary" id="phFgBtn" data-ph-act="fg">${I('eye')}Kiểm tra app đang mở</button>
              </div>
              <div id="phFgOut" class="small muted">Xem tên gói (package) và Activity đang hiện trên màn hình điện thoại.</div>
            </div>
          </div>
          <div class="section-title" style="margin-top:20px">${I('bug')}Đọc crash &amp; Nhờ AI giải thích</div>
          <div class="card card-pad" id="andPhoneCrashHost"></div>`;
        const ch = wrap.querySelector('#andPhoneCrashHost');
        crashWidget = mountCrashReaderWidget(ch, {
          getSerial: () => readySerial(),
          ownDevicePicker: false,
        });
      }
      renderShotOut();
      renderFgOut();
      if (crashWidget) crashWidget.refreshView();
    }

    function renderShotOut() {
      const box = $('#phShotOut');
      const btn = $('#phShotBtn');
      if (btn) {
        btn.disabled = shotBusy;
        btn.innerHTML = shotBusy ? `${I('timer')}Đang chụp…` : `${I('camera')}Chụp màn hình`;
      }
      if (!box) return;
      if (shotBusy) {
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>Đang chụp màn hình điện thoại…</b></div></div>`;
        return;
      }
      if (shotErr) {
        box.innerHTML = `<div class="ktl-err-box"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa chụp được</b></div><div class="ktl-err-body">${esc(shotErr)}</div></div>`;
        return;
      }
      if (!shotImg) {
        box.innerHTML = '<span class="small muted">Bấm để chụp ảnh màn hình hiện tại của điện thoại.</span>';
        return;
      }
      const fname = 'android-screenshot-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.png';
      box.innerHTML = `<div class="and-phone-shot">
        <img src="${esc(shotImg)}" alt="Ảnh chụp màn hình điện thoại">
        <div class="row" style="margin-top:8px">
          <a class="btn sm" href="${esc(shotImg)}" download="${esc(fname)}">${I('download')}Tải ảnh PNG</a>
        </div>
      </div>`;
    }

    function renderFgOut() {
      const box = $('#phFgOut');
      const btn = $('#phFgBtn');
      if (btn) {
        btn.disabled = fgBusy;
        btn.innerHTML = fgBusy ? `${I('timer')}Đang đọc…` : `${I('eye')}App đang mở`;
      }
      if (!box) return;
      if (fgBusy) {
        box.innerHTML = `<div class="ktl-busy-box"><div class="spinner"></div><div><b>Đang kiểm tra app đang mở…</b></div></div>`;
        return;
      }
      if (fgErr) {
        box.innerHTML = `<div class="ktl-err-box"><div class="ktl-err-title">${I('circle-alert')}<b>Chưa đọc được</b></div><div class="ktl-err-body">${esc(fgErr)}</div></div>`;
        return;
      }
      if (!fgRes) {
        box.innerHTML = '<span class="small muted">Xem tên gói (package) và Activity đang hiện trên màn hình điện thoại.</span>';
        return;
      }
      box.innerHTML = `<div class="and-fg-info">
        <div class="ktl-kv"><span>Package</span><code>${esc(fgRes.package || '(không rõ)')}</code></div>
        <div class="ktl-kv"><span>Activity</span><code>${esc(fgRes.activity || '(không rõ)')}</code></div>
      </div>`;
    }

    async function refreshDevices() {
      loadingDevs = true;
      devErr = '';
      renderDevicesBox();
      try {
        const r = await api('/android/devices');
        if (dead) return;
        loadingDevs = false;
        if (r && r.ok === false) {
          devErr = r.error || 'Không chạy được adb';
          devices = [];
        } else {
          devices = Array.isArray(r && r.devices) ? r.devices : [];
          const ready = devices.filter(d => d && d.state === 'device');
          if (ready.length && !ready.some(d => d.serial === selectedSerial)) {
            selectedSerial = ready[0].serial;
          } else if (!devices.some(d => d && d.serial === selectedSerial)) {
            selectedSerial = devices[0] ? devices[0].serial : '';
          }
        }
      } catch (e) {
        if (dead) return;
        loadingDevs = false;
        devErr = e.message || 'Lỗi kết nối API thiết bị';
        devices = [];
      }
      renderDevicesBox();
      renderActionsBox();
    }

    async function takeScreenshot() {
      const serial = readySerial();
      if (!serial || shotBusy) return;
      shotBusy = true;
      shotErr = '';
      renderShotOut();
      try {
        const r = await api('/android/screenshot', 'POST', { serial });
        if (dead) return;
        shotBusy = false;
        if (r && r.ok && r.image) {
          shotImg = r.image;
        } else {
          shotErr = (r && r.error) || 'Không nhận được ảnh chụp màn hình.';
        }
      } catch (e) {
        if (dead) return;
        shotBusy = false;
        shotErr = e.message || 'Lỗi chụp màn hình';
      }
      renderShotOut();
    }

    async function checkForeground() {
      const serial = readySerial();
      if (!serial || fgBusy) return;
      fgBusy = true;
      fgErr = '';
      renderFgOut();
      try {
        const r = await api('/android/foreground', 'POST', { serial });
        if (dead) return;
        fgBusy = false;
        if (r && r.ok === false) {
          fgErr = r.error || 'Không đọc được app đang mở.';
        } else {
          fgRes = r;
        }
      } catch (e) {
        if (dead) return;
        fgBusy = false;
        fgErr = e.message || 'Lỗi kiểm tra app đang mở';
      }
      renderFgOut();
    }

    view.innerHTML = page(`
      <div class="game-head">
        <a class="btn ghost sm" href="#/kotlin">${I('chevron-left')}Xưởng Kotlin</a>
        <span class="badge soft">${I('smartphone')}Công cụ Android</span>
      </div>
      ${head('Điện thoại & Logcat', 'Kết nối điện thoại Android qua USB để chụp màn hình, kiểm tra app đang mở và đọc crash logcat có AI giải thích.', 'Xưởng Kotlin · Phần 2')}
      ${renderUsbGuideHtml({ collapsible: true, open: false })}
      <div class="section-title" style="margin-top:18px">
        ${I('smartphone')}Thiết bị đang kết nối
        <span class="spacer"></span>
        <button type="button" class="btn sm" data-ph-act="refresh">${I('rotate-ccw')}Làm mới</button>
      </div>
      <div class="card card-pad" id="andPhoneDevs" style="margin-bottom:16px"></div>
      <div id="andPhoneTools"></div>`, 'narrow');

    view.onclick = e => {
      const devBtn = e.target.closest('[data-ph-dev]');
      if (devBtn) {
        selectedSerial = devBtn.dataset.phDev;
        shotImg = ''; shotErr = ''; fgRes = null; fgErr = '';
        renderDevicesBox();
        renderActionsBox();
        return;
      }
      const actBtn = e.target.closest('[data-ph-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.phAct;
      if (act === 'refresh') return refreshDevices();
      if (act === 'shot') return takeScreenshot();
      if (act === 'fg') return checkForeground();
    };

    refreshDevices();
  }

  function viewKotlinLab() {
    ensureKotlinLab();
    ensureRoadmapState();
    const cur = KOTLIN_CURRICULUM;
    if (!cur || !Array.isArray(cur.chapters)) {
      view.innerHTML = page(`${head('Xưởng Kotlin', 'Chưa tải được dữ liệu lộ trình (data/kotlin/curriculum.json).', 'Đi làm Android / React Native')}<div class="card card-pad empty">Kiểm tra lại file <code>data/kotlin/curriculum.json</code> hoặc chạy <code>node scripts/build-kotlin.js</code>.</div>`);
      return;
    }

    let dead = false;
    let statusChecking = true;
    let showConcepts = false;
    let androidLabWidget = null;

    onCleanup(() => {
      dead = true;
      if (androidLabWidget) { androidLabWidget.destroy(); androidLabWidget = null; }
    });

    function render() {
      if (dead) return;
      const k = today();
      const lab = ensureKotlinLab();
      const stats = C.kotlinLabStats(cur, lab, k, KOTLIN_CHAPTERS);
      const nextLesson = C.kotlinNextLesson(cur, lab);
      const nextUnfinishedProject = (cur.chapters || []).find(ch => ch && ch.ready && ch.project && !C.kotlinIsExerciseDone(lab.exercises[ch.project.id]));
      const readyPct = stats.readyLessons > 0 ? Math.round((100 * stats.doneLessons) / stats.readyLessons) : 0;

      // Tính tổng bài tập của các chương đã nạp để hiển thị x/y nếu đã nạp đủ
      const readyChapters = (cur.chapters || []).filter(ch => ch && ch.ready);
      const allReadyLoaded = readyChapters.length > 0 && readyChapters.every(ch => !!KOTLIN_CHAPTERS[ch.id]);
      const totalReadyExercises = allReadyLoaded
        ? readyChapters.reduce((sum, ch) => sum + ((KOTLIN_CHAPTERS[ch.id].lessons || []).reduce((s, l) => s + (l.exercises || []).length, 0)), 0)
        : null;

      let heroHtml = '';
      if (nextLesson) {
        heroHtml = `<div class="card card-pad ktl-hero">
          <div class="ktl-hero-main">
            <div class="row" style="gap:6px;margin-bottom:6px">
              <span class="badge soft">${esc(C.kotlinChapterLabel(nextLesson.chapterId))} · ${esc(nextLesson.chapterTitle)}</span>
              <span class="badge soft">${I('clock')}~${nextLesson.minutes || 20} phút</span>
            </div>
            <h2 class="ktl-hero-title">Học tiếp: ${esc(nextLesson.title)}</h2>
            ${(nextLesson.goals && nextLesson.goals.length) ? `<div class="small muted">${esc(nextLesson.goals[0])}</div>` : ''}
            <div class="progress thin" style="margin-top:12px"><i style="width:${readyPct}%"></i></div>
            <div class="small muted" style="margin-top:6px">Đã xong ${stats.doneLessons}/${stats.readyLessons} bài có nội dung (${readyPct}%)</div>
          </div>
          <div class="ktl-hero-cta">
            <a class="btn primary ktl-big-btn" href="#/kotlin/bai/${encodeURIComponent(nextLesson.id)}">${I('play')}Học tiếp: ${esc(nextLesson.title)}${I('arrow-right')}</a>
          </div>
        </div>`;
      } else if (nextUnfinishedProject) {
        heroHtml = `<div class="card card-pad ktl-hero">
          <div class="ktl-hero-main">
            <span class="badge ok">${I('trophy')}Đã xong hết các bài có nội dung!</span>
            <h2 class="ktl-hero-title">Thử sức với ${esc(nextUnfinishedProject.project.title)}</h2>
            <div class="small muted">Áp dụng kiến thức vừa học để hoàn thành project cuối chương.</div>
          </div>
          <div class="ktl-hero-cta">
            <a class="btn primary ktl-big-btn" href="#/kotlin/project/${encodeURIComponent(nextUnfinishedProject.id)}">${I('code-xml')}Làm ${esc(nextUnfinishedProject.project.title)}${I('arrow-right')}</a>
          </div>
        </div>`;
      } else {
        heroHtml = `<div class="card card-pad ktl-hero">
          <div class="ktl-hero-main">
            <span class="badge ok">${I('trophy')}Hoàn thành toàn bộ nội dung hiện có!</span>
            <h2 class="ktl-hero-title">Bạn đã xong cả ${stats.readyLessons} bài và ${stats.projectsSolved} project chương</h2>
            <div class="small muted">Ôn lại bài cũ, thử phòng phỏng vấn Kotlin hoặc bắt tay vào Project Android bên dưới.</div>
          </div>
          <div class="ktl-hero-cta">
            <a class="btn primary" href="#/phong-van?track=kotlin">${I('message-square')}Phỏng vấn Kotlin</a>
          </div>
        </div>`;
      }

      const wrongQuizHtml = stats.wrongQuizCount > 0
        ? `<div class="card card-pad ktl-wrong-box">
            <div class="row" style="margin-bottom:8px">
              <b>${I('rotate-ccw')}Câu hỏi nhanh cần ôn (${stats.wrongQuizCount} câu)</b>
              <span class="spacer"></span>
              <span class="small muted">Bấm vào bài để làm lại các câu đã trả lời sai</span>
            </div>
            <div class="ktl-wrong-list">${stats.wrongQuizLessons.map(w => `
              <a class="ktl-wrong-chip" href="#/kotlin/bai/${encodeURIComponent(w.lessonId)}?focus=quiz">
                <span>${esc(w.title)}</span>
                <span class="badge warn">${w.count} câu sai</span>
              </a>`).join('')}</div>
          </div>`
        : '';

      const conceptsPanelHtml = showConcepts
        ? `<div class="card card-pad ktl-concepts-panel">
            <div class="row" style="margin-bottom:8px"><b>${I('brain')}Khái niệm Kotlin đã học (${stats.conceptsCount})</b><span class="spacer"></span><button type="button" class="btn sm ghost" data-ktl-concepts>Đóng</button></div>
            ${stats.concepts.length
              ? `<div class="ktl-concept-chips">${stats.concepts.map(c => `<code class="ktl-concept-tag">${esc(String(c).replace(/-/g, ' '))}</code>`).join('')}</div>`
              : '<div class="small muted">Hoàn thành bài đầu tiên để bắt đầu tích lũy các khái niệm Kotlin nhé!</div>'}
          </div>`
        : '';

      const partsHtml = (cur.parts || []).map(part => {
        const partChaps = (cur.chapters || []).filter(ch => ch && ch.part === part.id);
        const chapsHtml = partChaps.map((ch, idx) => {
          // Project chưa có bài học: chỉ hiện thẻ nối sang trang dự án. Có bài học rồi thì vẽ như chương thường (bên dưới).
          if (part.id === 'project' && KOTLIN_PROJECT_TRACK_MAP[ch.id] && !ch.ready) {
            const trackId = KOTLIN_PROJECT_TRACK_MAP[ch.id];
            const track = roadmapTrackById(trackId);
            const pr = track ? C.roadmapTrackProgress(track, S.roadmap.done) : { done: 0, total: 0, pct: 0 };
            const trackItems = track ? C.roadmapTrackItems(track) : [];
            const nextMs = trackItems.find(m => !S.roadmap.done[m.id]);
            const stackHtml = (track && Array.isArray(track.stack) && track.stack.length)
              ? `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${track.stack.map(s => `<span class="badge soft">${esc(s)}</span>`).join('')}</div>`
              : '';
            return `<a class="card card-pad and-proj-card" href="#/lo-trinh/${encodeURIComponent(trackId)}">
              <div class="ktl-ch-head" style="padding:0;border:0">
                <div style="flex:1;min-width:220px">
                  <div class="row" style="gap:8px;margin-bottom:4px">
                    <span class="badge ${pr.total > 0 && pr.done === pr.total ? 'ok' : 'soft'}">Project ${idx + 1}</span>
                    <span class="small muted">${pr.done}/${pr.total} mốc hoàn thành</span>
                  </div>
                  <h3 class="ktl-ch-title">${esc((track && track.title) || ch.title)}</h3>
                  ${(track && track.summary) ? `<p class="small muted" style="margin:4px 0 0">${esc(track.summary)}</p>` : ''}
                  ${stackHtml}
                  ${nextMs ? `<div class="small muted" style="margin-top:8px">Mốc tiếp theo: <b>${esc(nextMs.title)}</b></div>` : (pr.total > 0 ? `<div class="small" style="color:var(--ok);margin-top:8px">Đã xong toàn bộ ${pr.total} mốc!</div>` : '')}
                </div>
                <div class="ktl-ch-pct">
                  <b>${pr.pct}%</b>
                  <div class="progress thin" style="width:86px;margin-top:4px"><i style="width:${pr.pct}%"></i></div>
                  <span class="btn sm primary" style="margin-top:10px">Mở dự án${I('arrow-right')}</span>
                </div>
              </div>
            </a>`;
          }

          const chData = KOTLIN_CHAPTERS[ch.id] || null;
          const chSt = C.kotlinChapterStats(ch, lab, chData);
          const chLabel = ch.id ? C.kotlinChapterLabel(ch.id) : ('Phần ' + (idx + 1));

          if (!ch.ready) {
            const previewLessons = Array.isArray(ch.lessons) && ch.lessons.length
              ? `<ul class="ktl-soon-list">${ch.lessons.map(l => `<li>${esc(l.title)}</li>`).join('')}</ul>`
              : '';
            return `<div class="card card-pad ktl-ch-card is-soon">
              <div class="row" style="gap:8px;margin-bottom:${previewLessons ? '8px' : '0'}">
                <span class="badge soft">${esc(chLabel)}</span>
                <b class="ktl-ch-title">${esc(ch.title)}</b>
                <span class="spacer"></span>
                <span class="badge soft">Sắp có</span>
              </div>
              ${previewLessons}
            </div>`;
          }

          const fullLessons = (chData && Array.isArray(chData.lessons)) ? chData.lessons : [];
          const fullById = new Map(fullLessons.map(l => [l.id, l]));

          const lessonsHtml = (ch.lessons || []).map((l, li) => {
            const fl = fullById.get(l.id) || null;
            const st = C.kotlinLessonStatus(l.id, lab, fl);
            const exCnt = C.kotlinLessonExercisesCount(l.id, lab, fl);
            const prereqs = C.kotlinUnmetPrereqs(l, cur, lab);
            const qRec = lab.quiz[l.id];
            const wrongN = (qRec && Array.isArray(qRec.wrong)) ? qRec.wrong.length : 0;
            const isNext = nextLesson && nextLesson.id === l.id;

            const stBadge = st === 'done'
              ? `<span class="badge ok">${I('check')}Xong</span>`
              : st === 'in_progress'
                ? `<span class="badge warn">Đang học</span>`
                : `<span class="badge soft">Chưa học</span>`;
            const exBadge = exCnt.total !== null
              ? `<span class="small muted ktl-ex-cnt">${exCnt.solved}/${exCnt.total} bài tập</span>`
              : (exCnt.solved > 0 ? `<span class="small muted ktl-ex-cnt">${exCnt.solved} bài tập đạt</span>` : '');
            const prereqNote = (st !== 'done' && prereqs.length)
              ? `<div class="small muted ktl-prereq-note">Nên học ${prereqs.map(p => '"' + esc(p.title) + '"').join(', ')} trước</div>`
              : '';

            return `<a class="list-row ktl-lesson-row is-${st}${isNext ? ' is-next' : ''}" href="#/kotlin/bai/${encodeURIComponent(l.id)}">
              <span class="ktl-l-dot is-${st}">${st === 'done' ? I('check') : (li + 1)}</span>
              <div class="title">
                <b>${esc(l.title)}</b>
                <div class="ktl-l-meta">
                  <span class="small muted">~${l.minutes || 20}p</span>
                  ${exBadge}
                  ${wrongN > 0 ? `<span class="badge warn">${wrongN} câu quiz cần ôn</span>` : ''}
                </div>
                ${prereqNote}
              </div>
              ${stBadge}
              <span class="chev">${I('chevron-right')}</span>
            </a>`;
          }).join('');

          const projHtml = ch.project
            ? `<a class="list-row ktl-lesson-row ktl-proj-row ${chSt.projectDone ? 'is-done' : ''}" href="#/kotlin/project/${encodeURIComponent(ch.id)}">
                <span class="ktl-l-dot is-proj ${chSt.projectDone ? 'is-done' : ''}">${I('trophy')}</span>
                <div class="title">
                  <b>${esc(ch.project.title)}</b>
                  <span class="small muted">Project cuối chương · chấm bằng test thật</span>
                </div>
                <span class="badge ${chSt.projectDone ? 'ok' : (lab.exercises[ch.project.id] && lab.exercises[ch.project.id].attempts ? 'warn' : 'soft')}">${chSt.projectDone ? 'Đã đạt' : (lab.exercises[ch.project.id] && lab.exercises[ch.project.id].attempts ? 'Đang làm' : 'Chưa làm')}</span>
                <span class="chev">${I('chevron-right')}</span>
              </a>`
            : '';

          // Chương Project thật: thêm dòng nối sang trang dự án (đánh dấu mốc, chạy test project, nhờ mentor xem).
          const trackId = KOTLIN_PROJECT_TRACK_MAP[ch.id] || '';
          const track = trackId ? roadmapTrackById(trackId) : null;
          const trackPr = track ? C.roadmapTrackProgress(track, S.roadmap.done) : null;
          const trackRowHtml = track
            ? `<a class="list-row ktl-lesson-row ktl-proj-row ${trackPr.total > 0 && trackPr.done === trackPr.total ? 'is-done' : ''}" href="#/lo-trinh/${encodeURIComponent(trackId)}">
                <span class="ktl-l-dot is-proj ${trackPr.total > 0 && trackPr.done === trackPr.total ? 'is-done' : ''}">${I('flag')}</span>
                <div class="title">
                  <b>Trang dự án: ${esc(track.short || track.title)}</b>
                  <span class="small muted">Đánh dấu mốc trong project của bạn · Chạy test project · Nhờ mentor xem</span>
                </div>
                <span class="badge ${trackPr.total > 0 && trackPr.done === trackPr.total ? 'ok' : 'soft'}">${trackPr.done}/${trackPr.total} mốc</span>
                <span class="chev">${I('chevron-right')}</span>
              </a>`
            : '';

          return `<div class="card ktl-ch-card">
            <div class="ktl-ch-head">
              <div style="flex:1;min-width:220px">
                <div class="row" style="gap:8px;margin-bottom:4px">
                  <span class="badge ${chSt.doneLessons === chSt.totalLessons && chSt.totalLessons > 0 ? 'ok' : 'soft'}">${esc(chLabel)}</span>
                  <span class="small muted">${chSt.doneLessons}/${chSt.totalLessons} bài${chSt.exercisesTotal !== null ? ' · ' + chSt.exercisesSolved + '/' + chSt.exercisesTotal + ' bài tập' : ''}</span>
                </div>
                <h3 class="ktl-ch-title">${esc(ch.title)}</h3>
                ${ch.summary ? `<p class="small muted" style="margin:4px 0 0">${esc(ch.summary)}</p>` : ''}
              </div>
              <div class="ktl-ch-pct">
                <b>${chSt.pct}%</b>
                <div class="progress thin" style="width:86px;margin-top:4px"><i style="width:${chSt.pct}%"></i></div>
              </div>
            </div>
            <div class="ktl-ch-lessons">${lessonsHtml}${projHtml}${trackRowHtml}</div>
          </div>`;
        }).join('');

        return `<section class="ktl-part">
          <div class="section-title ktl-part-head">
            <span>${esc(part.title)}</span>
            <span class="spacer"></span>
            <span class="small muted">${esc(part.where || '')}</span>
          </div>
          ${part.id === 'android' ? '<div id="ktlAndroidLabHost" style="margin-bottom:14px"></div>' : ''}
          <div class="ktl-ch-list">${chapsHtml}</div>
        </section>`;
      }).join('');

      if (androidLabWidget) { androidLabWidget.destroy(); androidLabWidget = null; }

      view.innerHTML = page(`
        ${head('Xưởng Kotlin', 'Học Kotlin từng bước từ nền tảng TypeScript/JavaScript của bạn — chạy code thật, chấm bằng test thật, xong chương có project thật.', 'Đi làm Android / React Native')}
        <div id="ktlStatusWrap">${renderKotlinStatusBanner(kotlinStatus, statusChecking)}</div>
        ${renderTodayHereCard('kotlin')}
        ${(() => {
          const lessonsById = {};
          cur.chapters.forEach(ch => (ch.lessons || []).forEach(l => { lessonsById[l.id] = { title: l.title, chapterId: ch.id }; }));
          const rl = C.kotlinReviewList(ensureKotlinLab(), lessonsById, today());
          const labNow = ensureKotlinLab();
          return reviewSectionHtml({
            desc: 'Bài tập đến hạn ôn, bài làm chật vật (nhiều lần chấm, mở gợi ý hoặc xem lời giải) và bài học có câu hỏi nhanh làm sai. Ôn là làm một bài KHÁC cùng kiến thức: bài cùng bài học mà bạn chưa làm, hoặc bài mới AI soạn (đã chạy thử lời giải). Làm tốt thì bài gốc lên hộp, giãn ra 1 → 3 → 7 → 14 → 30 ngày.',
            empty: 'Chưa có bài nào cần ôn. Bài làm chật vật hoặc câu hỏi nhanh làm sai sẽ vào đây.',
            boxes: C.srsBoxCounts(Object.values(labNow.exercises).map(e => C.kotlinSrsOf(e))),
            items: rl.map(x => ({
              href: x.type === 'quiz' ? '#/kotlin/bai/' + encodeURIComponent(x.lessonId) + '?focus=quiz' : '#/kotlin/on/' + encodeURIComponent(x.id),
              title: (x.lesson ? x.lesson.title : x.lessonId) + (x.type === 'quiz' ? ' · Câu hỏi nhanh' : ' · Bài tập ' + x.id.split('-e').pop()),
              sub: x.type === 'quiz' ? x.wrong + ' câu làm sai, bấm để ôn lại' : 'Lần trước ' + x.srs.last + '/5 · ' + (x.srs.due <= today() ? 'đến hạn' : 'ôn lại ' + viDate(x.srs.due)),
              reason: x.reason, srs: x.srs,
            })),
          });
        })()}
        ${heroHtml}
        <div class="grid cols-4 ktl-stats">
          <div class="card stat-mini">
            <div class="k">${I('book-open')}Bài đã xong</div>
            <div class="v">${stats.doneLessons} <small>/ ${stats.readyLessons}</small></div>
            <div class="s">${stats.readyChapters}/${stats.totalChapters} chương đã mở</div>
          </div>
          <div class="card stat-mini">
            <div class="k">${I('circle-check-big')}Bài tập đạt</div>
            <div class="v">${stats.exercisesSolved}${totalReadyExercises !== null ? ` <small>/ ${totalReadyExercises}</small>` : ''}</div>
            <div class="s">${stats.projectsSolved}/${stats.readyProjects} project chương</div>
          </div>
          <div class="card stat-mini">
            <div class="k">${I('flame')}Chuỗi học Kotlin</div>
            <div class="v">${stats.streak.count} <small>ngày</small></div>
            <div class="s">${stats.streak.activeToday ? 'Hôm nay đã học' : 'Học 1 bài để giữ chuỗi'}</div>
          </div>
          <button type="button" class="card stat-mini ktl-stat-btn" data-ktl-concepts title="Bấm để xem danh sách khái niệm đã học">
            <div class="k">${I('brain')}Khái niệm đã học</div>
            <div class="v">${stats.conceptsCount}</div>
            <div class="s">${showConcepts ? 'Thu gọn danh sách' : 'Bấm để xem chi tiết'}</div>
          </button>
        </div>
        ${conceptsPanelHtml}
        ${wrongQuizHtml}
        ${partsHtml}
        <div class="row" style="margin-top:20px;gap:10px">
          <a class="btn sm ghost" href="#/kotlin/dien-thoai">${I('smartphone')}Điện thoại &amp; Logcat</a>
          <a class="btn sm ghost" href="#/lo-trinh/kotlin-android">${I('flag')}Xem lộ trình 16 module (bản cũ)</a>
          <a class="btn sm ghost" href="#/phong-van?track=kotlin">${I('message-square')}Phỏng vấn thẻ Kotlin</a>
          <a class="btn sm ghost" href="#/phong-van?track=android">${I('message-square')}Phỏng vấn thẻ Android</a>
        </div>`);

      const labHost = $('#ktlAndroidLabHost');
      if (labHost) {
        androidLabWidget = mountAndroidLabStatusCard(labHost, {
          showPhoneLink: true,
          initialStatus: androidStatus,
          refreshOnMount: !androidStatus || !androidStatus.labReady || androidStatus.preparing,
        });
      }
    }

    render();

    view.onclick = e => {
      if (e.target.closest('[data-ktl-concepts]')) {
        showConcepts = !showConcepts;
        return render();
      }
      if (e.target.closest('[data-ktl-recheck]')) {
        statusChecking = true;
        render();
        checkKotlinStatus(true).then(() => {
          if (dead) return;
          statusChecking = false;
          render();
        });
      }
    };

    // Mở trang gọi /api/kotlin/status?warm=1 để khởi động sẵn máy chủ biên dịch
    checkKotlinStatus(true).then(() => {
      if (dead) return;
      statusChecking = false;
      const box = $('#ktlStatusWrap');
      if (box) box.innerHTML = renderKotlinStatusBanner(kotlinStatus, false);
    });

    // Nạp nền các chương ready để hiện chính xác số bài tập x/y của từng bài
    const toLoad = (cur.chapters || []).filter(ch => ch && ch.ready && !KOTLIN_CHAPTERS[ch.id]).map(ch => loadKotlinChapter(ch.id));
    if (toLoad.length) {
      Promise.all(toLoad).then(() => {
        if (!dead) render();
      });
    }
  }

  // Ôn tập một bài Kotlin bằng bài KHÁC cùng kiến thức: bài cùng bài học chưa làm → bài AI soạn mới → (bất đắc dĩ) bài cũ làm lại từ đầu
  function viewKotlinReview(baseId) {
    ensureKotlinLab();
    const lessonId = String(baseId || '').replace(/-e\d+$/, '');
    const chId = lessonId.slice(0, 3);
    let dead = false, widget = null, timer = null;
    onCleanup(() => { dead = true; if (widget) { try { widget.destroy(); } catch (e) { /* bỏ qua */ } widget = null; } if (timer) clearInterval(timer); });
    const back = `<a class="btn ghost sm" href="#/kotlin">${I('chevron-left')}Xưởng Kotlin</a>`;
    const fail = msg => { view.innerHTML = page(`<div class="game-head">${back}<b>Ôn tập Kotlin</b></div><div class="card card-pad empty">${esc(msg)}</div>`); };
    if (!C.kotlinIsExerciseId(baseId)) return fail('Không có bài tập ' + baseId);
    const baseSrs0 = C.kotlinSrsOf(ensureKotlinLab().exercises[baseId]);
    let onTapCounted = !!(baseSrs0 && baseSrs0.day === today());   // đã ôn bài gốc hôm nay thì không tính lại
    view.innerHTML = page(`<div class="game-head">${back}<b>Ôn tập Kotlin</b></div><div class="card card-pad center-col"><div class="spinner"></div><p>Đang chuẩn bị bài ôn…</p></div>`);
    loadKotlinChapter(chId).then(async chData => {
      if (dead) return;
      const lesson = chData && (chData.lessons || []).find(l => l.id === lessonId);
      const base = lesson && (lesson.exercises || []).find(e => e.id === baseId);
      if (!lesson || !base) return fail('Không tìm thấy bài ' + baseId);
      let ex = C.kotlinReviewSibling(lesson.exercises, ensureKotlinLab(), baseId);
      let source = ex ? 'sibling' : '';
      let aiErr = '';
      const canAi = /^c0[1-8]-/.test(baseId) && base.kind !== 'android' && base.kind !== 'task';
      async function fromAi(fresh) {
        const t0 = Date.now();
        view.innerHTML = page(`<div class="game-head">${back}<b>Ôn tập · ${esc(lesson.title)}</b></div><div class="card card-pad center-col"><div class="spinner"></div><p>AI đang soạn bài mới cùng kiến thức với "${esc(base.title)}" rồi chạy thử lời giải… <b id="kvEl">0</b> giây</p><p class="small muted">Thường mất 30–90 giây. Bài soạn xong được lưu lại để lần sau mở ra ngay.</p></div>`);
        if (timer) clearInterval(timer);
        timer = setInterval(() => { const el = document.getElementById('kvEl'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
        try {
          const lab = ensureKotlinLab();
          const solvedIds = Object.keys(lab.exercises).filter(id => C.kotlinIsVariantId(id) && C.kotlinIsExerciseDone(lab.exercises[id]));
          const r = await api('/kotlin/variant?ex=' + encodeURIComponent(baseId) + '&solved=' + encodeURIComponent(solvedIds.join(',')) + (fresh ? '&fresh=1' : ''));
          return r.ex;
        } catch (e) { aiErr = e.message; return null; }
        finally { clearInterval(timer); timer = null; }
      }
      if (!ex && canAi) { ex = await fromAi(false); if (ex) source = 'ai'; }
      if (dead) return;
      if (!ex) {
        // Không còn bài khác: làm lại bài cũ, cất bài cũ để viết lại từ đầu
        ex = base; source = 'same';
        const lx = ensureKotlinLab();
        if (lx.drafts[baseId] !== undefined) { lx.drafts[baseId + '@truoc-on'] = lx.drafts[baseId]; delete lx.drafts[baseId]; save(); }
      }
      mount(ex, source);

      function mount(cur, src) {
        if (widget) { try { widget.destroy(); } catch (e) { /* bỏ qua */ } widget = null; }
        const note = src === 'sibling'
          ? `Bài khác cùng bài học mà bạn chưa làm, luyện đúng kiến thức của "<b>${esc(base.title)}</b>".`
          : src === 'ai'
            ? `Bài mới do AI soạn cùng kiến thức với "<b>${esc(base.title)}</b>", lời giải đã được chạy thử với mọi test.`
            : `Chưa có bài khác cho bài này${aiErr ? ' (AI chưa soạn được: ' + esc(aiErr) + ')' : ''}, nên làm lại "<b>${esc(base.title)}</b>" từ code khởi đầu.`;
        view.innerHTML = page(`<div class="game-head">${back}<b>Ôn tập · ${esc(lesson.title)}</b><span class="spacer"></span>${canAi ? `<button type="button" class="btn sm ghost" data-kv="fresh">${I('rotate-ccw')}Đổi bài khác</button>` : ''}</div>
          <div class="card card-pad review-note">${I('rotate-ccw')}<div>${note} Làm tốt thì bài gốc lên hộp ôn tập.</div></div>
          <div id="kvHost"></div>`);
        widget = mountKotlinExerciseWidget(document.getElementById('kvHost'), cur, {
          lessonId: lesson.id, lessonTitle: lesson.title, chapterId: chId, isProject: false,
          nextAfterAcceptHtml: `<a class="btn sm primary" href="#/kotlin">${I('check')}Về Xưởng Kotlin</a>`,
          registerBeforeFlush: fn => onBeforeFlush(fn),
          onAccepted: () => {
            const lab = ensureKotlinLab();
            const e = lab.exercises[cur.id];
            const q = e && e.srs ? e.srs.last : 3;
            if (cur.id !== baseId) S.kotlinLab = C.kotlinRecordReview(lab, baseId, q, today());
            save();
            toast('Đã ghi kết quả ôn cho "' + base.title + '"', 'ok');
            if (!onTapCounted) { onTapCounted = true; progress('on_tap', 1); }
          },
          onStateChange: () => {},
        });
      }
      view.onclick = async e => {
        const b = e.target.closest('[data-kv]');
        if (b && b.dataset.kv === 'fresh' && canAi) {
          const nx = await fromAi(true);
          if (dead) return;
          if (nx) mount(nx, 'ai'); else { toast('AI chưa soạn được bài khác: ' + aiErr, 'bad'); mount(ex, source); }
        }
      };
    }).catch(e => { if (!dead) fail('Không tải được bài học: ' + e.message); });
  }

  function viewKotlinLesson(lessonId) {
    ensureKotlinLab();
    const cur = KOTLIN_CURRICULUM;
    const meta = C.kotlinFindLesson(cur, lessonId);
    const chId = (meta && meta.chapterId) || C.kotlinChapterIdOf(lessonId);
    if (!C.kotlinIsChapterId(chId)) {
      view.innerHTML = page(`${head('Không tìm thấy bài học', 'Bài học Kotlin này không tồn tại.', 'Xưởng Kotlin')}<div class="card card-pad"><a class="btn primary" href="#/kotlin">Về Xưởng Kotlin</a></div>`);
      return;
    }

    let dead = false;
    const exampleEditors = [];
    let exWidget = null;

    onCleanup(() => {
      dead = true;
      if (exWidget) { exWidget.destroy(); exWidget = null; }
      exampleEditors.forEach(ed => { try { ed.destroy(); } catch (e) { /* bỏ qua */ } });
      exampleEditors.length = 0;
    });

    if (!C.kotlinIsAndroidPart(meta && meta.part) && !kotlinWarm) checkKotlinStatus(true);

    view.innerHTML = page(`<div class="card card-pad center-col"><div class="spinner"></div><p>Đang tải bài học Kotlin…</p></div>`);

    loadKotlinChapter(chId).then(chData => {
      if (dead) return;
      const lesson = chData && Array.isArray(chData.lessons) ? chData.lessons.find(l => l && l.id === lessonId) : null;
      if (!lesson) {
        view.innerHTML = page(`${head('Không tìm thấy bài học', 'Bài học "' + esc(lessonId) + '" chưa có nội dung.', 'Xưởng Kotlin')}<div class="card card-pad"><a class="btn primary" href="#/kotlin">Về Xưởng Kotlin</a></div>`);
        return;
      }
      // Phần 2 (Android) và Phần 3 (Project thật) đều chấm trên phòng lab, ví dụ chỉ tô màu + Sao chép.
      const isAndroidChapter = C.kotlinIsAndroidPart(chData && chData.part) || C.kotlinIsAndroidPart(meta && meta.part);
      // Bài của Project thật: nối sang trang dự án (tiến độ mốc, chạy test project, nhờ mentor xem).
      const projTrackId = KOTLIN_PROJECT_TRACK_MAP[chId] || '';
      const projTrack = projTrackId ? roadmapTrackById(projTrackId) : null;
      const projMilestone = projTrack && lesson.milestone ? C.roadmapTrackItems(projTrack).find(m => m.id === lesson.milestone) : null;

      // Đánh dấu bắt đầu học (in_progress) nếu chưa xong
      const initSync = C.kotlinSyncLessonStatus(ensureKotlinLab(), lesson, { markStarted: true, today: today() });
      S.kotlinLab = initSync.kotlinLab;
      save();

      // Sắp xếp ổn định: bài bắt buộc trước, bài "Luyện thêm" sau; trong mỗi nhóm theo level (mức 1 -> 2 -> 3)
      const exercises = (Array.isArray(lesson.exercises) ? lesson.exercises : [])
        .map((ex, i) => ({ ex, i }))
        .sort((a, b) => (a.ex.extra ? 1 : 0) - (b.ex.extra ? 1 : 0) || (Number(a.ex.level) || 1) - (Number(b.ex.level) || 1) || a.i - b.i)
        .map(x => x.ex);
      const quizList = Array.isArray(lesson.quiz) ? lesson.quiz : [];
      const shuffledQuiz = quizList.map((q, qi) => C.kotlinQuizShuffledOptions(q, lesson.id + '#' + qi));

      const firstUnsolvedIdx = exercises.findIndex(ex => !C.kotlinIsExerciseDone(ensureKotlinLab().exercises[ex.id]));
      const qEx = routeQuery().get('ex');
      const qExIdx = qEx ? exercises.findIndex(e => e.id === qEx) : -1;
      if (qExIdx >= 0 && routeQuery().get('on') === '1') {
        // Ôn tập: cất bài cũ, làm lại từ code khởi đầu
        const lx = ensureKotlinLab();
        if (lx.drafts[qEx] !== undefined) { lx.drafts[qEx + '@truoc-on'] = lx.drafts[qEx]; delete lx.drafts[qEx]; }
        save();
        toast('Ôn tập: làm lại bài tập này từ code khởi đầu. Bài cũ vẫn được cất lại.', 'ok');
        location.replace('#/kotlin/bai/' + encodeURIComponent(lesson.id) + '?ex=' + encodeURIComponent(qEx));
        return;
      }
      let activeExIdx = qExIdx >= 0 ? qExIdx : (firstUnsolvedIdx >= 0 ? firstUnsolvedIdx : 0);

      const savedQ0 = ensureKotlinLab().quiz[lesson.id];
      const focusQuiz = routeQuery().get('focus') === 'quiz';
      const hasDoneQuiz0 = Boolean(savedQ0 && Number(savedQ0.total) >= quizList.length);
      const wrongQ0 = (savedQ0 && Array.isArray(savedQ0.wrong)) ? savedQ0.wrong : [];
      let quizReviewWrong = Boolean(focusQuiz && wrongQ0.length > 0);
      // Danh sách chỉ số câu đang mở ở dạng thẻ tương tác (null = hiện thẻ tóm tắt gọn khi đã làm xong từ trước).
      // Giữ cố định trong suốt lượt làm để người học luôn đọc được giải thích câu cuối trước khi thu gọn/làm lại.
      let quizActiveIndices = quizReviewWrong
        ? wrongQ0.slice()
        : (!hasDoneQuiz0 ? quizList.map((_, i) => i) : null);
      let quizPicks = {}; // qi -> shuffled option index

      // Trạng thái chạy/sửa thử cho từng section example
      const exSecState = {};

      const allReady = C.kotlinReadyLessons(cur);
      const readyIdx = allReady.findIndex(l => l.id === lesson.id);
      const prevLesson = readyIdx > 0 ? allReady[readyIdx - 1] : null;
      const nextTarget = C.kotlinNextAfterLesson(cur, lesson.id);
      const prereqs = C.kotlinUnmetPrereqs(lesson, cur, ensureKotlinLab());

      function syncLessonCompletion() {
        const res = C.kotlinSyncLessonStatus(ensureKotlinLab(), lesson, { today: today() });
        S.kotlinLab = res.kotlinLab;
        if (res.justDone) {
          gain(C.XP.kotlin_lesson_done, 'xong bài Kotlin: ' + lesson.title);
          progress('kotlin', 1);
          celebrate();
        }
        save();
        renderSidebar();
        renderHeaderBadge();
        renderCompletionBar();
      }

      function renderHeaderBadge() {
        const el = $('#ktlLessonStBadge');
        if (!el) return;
        const st = C.kotlinLessonStatus(lesson.id, ensureKotlinLab(), lesson);
        el.innerHTML = st === 'done'
          ? `<span class="badge ok">${I('circle-check-big')}Đã xong</span>`
          : `<span class="badge warn">Đang học</span>`;
      }

      function renderExerciseTabs() {
        const bar = $('#ktlExTabs');
        if (!bar) return;
        const lab = ensureKotlinLab();
        bar.innerHTML = exercises.map((ex, i) => {
          const solved = C.kotlinIsExerciseDone(lab.exercises[ex.id]);
          return `<button type="button" class="ktl-ex-tab ${i === activeExIdx ? 'on' : ''} ${solved ? 'done' : ''} ${ex.extra ? 'extra' : ''}" data-ktl-ex-tab="${i}" ${ex.extra ? 'title="Luyện thêm: không bắt buộc để xong bài"' : ''}>
            ${solved ? I('check') : `<span class="ktl-tab-num">${ex.extra ? '+' : i + 1}</span>`}
            <span>${esc(ex.title)}</span>
            <span class="ktl-tab-lvl">${ex.extra ? 'Thêm · ' : ''}M${ex.level || 1}</span>
          </button>`;
        }).join('');
      }

      function mountActiveExercise() {
        if (exWidget) { exWidget.destroy(); exWidget = null; }
        const host = $('#ktlExHost');
        if (!host || !exercises.length) return;
        const ex = exercises[activeExIdx];
        const nextExIdx = exercises.findIndex((item, i) => i > activeExIdx && !C.kotlinIsExerciseDone(ensureKotlinLab().exercises[item.id]));
        const fallbackNextIdx = activeExIdx + 1 < exercises.length ? activeExIdx + 1 : -1;
        const pickNext = nextExIdx >= 0 ? nextExIdx : fallbackNextIdx;
        const quizBtnHtml = quizList.length ? `<a class="btn sm primary" href="#ktlQuizAnchor" data-ktl-scroll-quiz>Sang câu hỏi nhanh${I('arrow-right')}</a>` : '';
        // Xong phần bắt buộc mà bài kế là "Luyện thêm": mời làm câu hỏi nhanh trước, luyện thêm là nút phụ.
        const nextIsExtra = pickNext >= 0 && exercises[pickNext].extra && !ex.extra;
        const nextAfterAcceptHtml = pickNext >= 0
          ? (nextIsExtra
            ? quizBtnHtml + `<button type="button" class="btn sm" data-ktl-ex-tab="${pickNext}">Luyện thêm: ${esc(exercises[pickNext].title)}${I('arrow-right')}</button>`
            : `<button type="button" class="btn sm primary" data-ktl-ex-tab="${pickNext}">${exercises[pickNext].extra ? 'Luyện thêm' : 'Sang bài tập tiếp'}: ${esc(exercises[pickNext].title)}${I('arrow-right')}</button>`)
          : quizBtnHtml;

        const widgetOpts = {
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          chapterId: chId,
          isProject: false,
          nextAfterAcceptHtml,
          registerBeforeFlush: fn => onBeforeFlush(fn),
          onAccepted: () => {
            syncLessonCompletion();
            renderExerciseTabs();
          },
          onStateChange: () => {
            renderExerciseTabs();
            renderCompletionBar();
          },
        };
        if (ex.kind === 'android') exWidget = mountAndroidExerciseWidget(host, ex, widgetOpts);
        else if (ex.kind === 'task') exWidget = mountTaskExerciseWidget(host, ex, widgetOpts);
        else exWidget = mountKotlinExerciseWidget(host, ex, widgetOpts);
      }

      function renderQuizSection() {
        const box = $('#ktlQuizBox');
        if (!box) return;
        if (!quizList.length) { box.innerHTML = ''; return; }
        const lab = ensureKotlinLab();
        const saved = lab.quiz[lesson.id];
        const hasDoneBefore = Boolean(saved && Number(saved.total) >= quizList.length);
        const wrongList = (saved && Array.isArray(saved.wrong)) ? saved.wrong : [];

        // Nếu đã làm trước đó và không đang mở lượt tương tác: hiện thẻ tóm tắt + nút ôn/làm lại
        if (hasDoneBefore && !quizActiveIndices) {
          box.innerHTML = `<div class="card card-pad ktl-quiz-done">
            <div class="row" style="gap:10px;flex-wrap:wrap">
              <span class="badge ${wrongList.length === 0 ? 'ok' : 'warn'}">${I(wrongList.length === 0 ? 'circle-check-big' : 'info')}Đã làm: ${saved.correct}/${saved.total} câu đúng</span>
              ${wrongList.length > 0 ? `<span class="small muted">Còn ${wrongList.length} câu sai trong danh sách cần ôn.</span>` : '<span class="small muted">Bạn đã trả lời đúng hết câu hỏi nhanh của bài này!</span>'}
              <span class="spacer"></span>
              ${wrongList.length > 0 ? `<button type="button" class="btn sm primary" data-ktl-quiz="review-wrong">${I('rotate-ccw')}Ôn lại ${wrongList.length} câu sai</button>` : ''}
              <button type="button" class="btn sm" data-ktl-quiz="redo-all">${I('rotate-ccw')}Làm lại cả ${quizList.length} câu</button>
            </div>
          </div>`;
          return;
        }

        const indicesToShow = Array.isArray(quizActiveIndices) && quizActiveIndices.length
          ? quizActiveIndices
          : quizList.map((_, i) => i);

        const headerNote = quizReviewWrong
          ? `<div class="row" style="margin-bottom:10px"><span class="badge warn">${I('rotate-ccw')}Đang ôn lại ${indicesToShow.length} câu sai</span><span class="spacer"></span><button type="button" class="btn sm ghost" data-ktl-quiz="cancel-review">Thu gọn</button></div>`
          : '';

        const itemsHtml = indicesToShow.map((qi, dispIdx) => {
          const q = quizList[qi];
          const sh = shuffledQuiz[qi];
          const picked = quizPicks[qi];
          const answered = picked !== undefined;
          const isRight = answered && picked === sh.answer;

          return `<div class="card card-pad ktl-q-card">
            <div class="row" style="margin-bottom:8px">
              <span class="badge soft">Câu ${quizReviewWrong ? (qi + 1) : (dispIdx + 1)}/${quizList.length}</span>
              ${answered ? `<span class="badge ${isRight ? 'ok' : 'bad'}">${isRight ? 'Đúng' : 'Sai'}</span>` : ''}
            </div>
            <div class="ktl-q-text">${C.renderSimpleInlineMarkdown(q.q)}</div>
            ${q.code ? `<pre class="ktl-code-pre" style="margin:10px 0"><code>${highlightCodeReadOnly(q.code, 'kotlin')}</code></pre>` : ''}
            <div class="opts">${sh.options.map((opt, oi) => {
              let cls = '';
              if (answered) cls = oi === sh.answer ? ' right' : (oi === picked ? ' wrong' : ' dim');
              return `<button type="button" class="opt${cls}" data-ktl-qopt="${qi}:${oi}" ${answered ? 'disabled' : ''}><span class="key">${oi + 1}</span><span class="txt">${esc(opt)}</span></button>`;
            }).join('')}</div>
            ${answered ? `<div class="explain ${isRight ? 'ok' : 'bad'}" style="margin-top:10px">
              <div class="verdict">${I(isRight ? 'circle-check-big' : 'circle-x')}${isRight ? 'Chính xác!' : 'Chưa đúng rồi · đã lưu vào danh sách ôn'}</div>
              <div class="ktl-md">${C.renderSimpleMarkdown(q.explain)}</div>
            </div>` : ''}
          </div>`;
        }).join('');

        const allAnswered = indicesToShow.every(qi => quizPicks[qi] !== undefined);
        const footHtml = allAnswered
          ? (quizReviewWrong
            ? `<div class="card card-pad ktl-quiz-done" style="margin-top:10px"><div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge ${wrongList.length === 0 ? 'ok' : 'warn'}">${wrongList.length === 0 ? I('circle-check-big') + 'Đã gỡ hết câu sai!' : 'Còn ' + wrongList.length + ' câu sai cần ôn lại'}</span><span class="spacer"></span>${wrongList.length > 0 ? `<button type="button" class="btn sm primary" data-ktl-quiz="review-wrong">${I('rotate-ccw')}Ôn tiếp ${wrongList.length} câu sai</button>` : ''}<button type="button" class="btn sm ghost" data-ktl-quiz="cancel-review">${I('check')}Hoàn tất lượt ôn</button></div></div>`
            : `<div class="card card-pad ktl-quiz-done" style="margin-top:10px"><div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge ${wrongList.length === 0 ? 'ok' : 'warn'}">${I(wrongList.length === 0 ? 'circle-check-big' : 'info')}Kết quả: ${(saved && saved.correct) || 0}/${quizList.length} câu đúng</span><span class="spacer"></span>${wrongList.length > 0 ? `<button type="button" class="btn sm primary" data-ktl-quiz="review-wrong">${I('rotate-ccw')}Ôn lại ${wrongList.length} câu sai</button>` : ''}<button type="button" class="btn sm" data-ktl-quiz="redo-all">${I('rotate-ccw')}Làm lại</button><button type="button" class="btn sm ghost" data-ktl-quiz="cancel-review">Thu gọn</button></div></div>`)
          : '';

        box.innerHTML = `${headerNote}<div class="ktl-q-list">${itemsHtml}</div>${footHtml}`;
      }

      function renderCompletionBar() {
        const box = $('#ktlDoneBox');
        if (!box) return;
        const lab = ensureKotlinLab();
        const exCnt = C.kotlinLessonExercisesCount(lesson.id, lab, lesson);
        const qRec = lab.quiz[lesson.id];
        const quizDone = !quizList.length || Boolean(qRec && Number(qRec.total) >= quizList.length);
        const isDone = C.kotlinLessonStatus(lesson.id, lab, lesson) === 'done';

        const nextBtn = nextTarget
          ? `<a class="btn primary" href="${nextTarget.href}">${nextTarget.kind === 'project' ? I('trophy') + 'Làm ' + esc(nextTarget.title) : 'Bài tiếp theo: ' + esc(nextTarget.title)}${I('arrow-right')}</a>`
          : `<a class="btn primary" href="#/kotlin">${I('trophy')}Về Xưởng Kotlin</a>`;

        if (isDone) {
          box.innerHTML = `<div class="card card-pad ktl-done-card is-done">
            <div class="row" style="gap:12px;flex-wrap:wrap">
              <div style="flex:1;min-width:220px">
                <div class="row" style="gap:6px;margin-bottom:4px">
                  <span class="badge ok">${I('circle-check-big')}Đã hoàn thành bài học!</span>
                  <span class="small muted">Bài tập ${exCnt.solved}/${exCnt.total} · Câu hỏi nhanh xong${exCnt.extraTotal ? ' · Luyện thêm ' + exCnt.extraSolved + '/' + exCnt.extraTotal : ''}</span>
                </div>
                <div class="small muted">Mọi khái niệm của bài đã được ghi nhận vào hồ sơ Kotlin của bạn.</div>
              </div>
              <div class="row" style="gap:8px">
                ${nextBtn}
              </div>
            </div>
          </div>`;
        } else {
          const exOk = exCnt.total !== null && exCnt.solved >= exCnt.total;
          box.innerHTML = `<div class="card card-pad ktl-done-card">
            <div class="row" style="gap:10px;flex-wrap:wrap">
              <div style="flex:1;min-width:220px">
                <b>Điều kiện hoàn thành bài</b>
                <div class="row" style="gap:8px;margin-top:6px">
                  <span class="badge ${exOk ? 'ok' : 'soft'}">${exOk ? I('check') : ''}Bài tập: ${exCnt.solved}/${exCnt.total} đạt</span>
                  ${quizList.length ? `<span class="badge ${quizDone ? 'ok' : 'soft'}">${quizDone ? I('check') : ''}Câu hỏi nhanh: ${quizDone ? 'Đã làm' : 'Chưa làm'}</span>` : ''}
                  ${exCnt.extraTotal ? `<span class="badge soft" title="Không bắt buộc">Luyện thêm: ${exCnt.extraSolved}/${exCnt.extraTotal}</span>` : ''}
                </div>
              </div>
              <div class="row" style="gap:8px">
                ${prevLesson ? `<a class="btn sm ghost" href="#/kotlin/bai/${encodeURIComponent(prevLesson.id)}">${I('chevron-left')}Bài trước</a>` : ''}
                ${nextTarget ? `<a class="btn sm" href="${nextTarget.href}">Bài tiếp theo${I('arrow-right')}</a>` : ''}
              </div>
            </div>
          </div>`;
        }
      }

      function renderSectionHtml(sec, idx) {
        if (sec.type === 'text') {
          return `<div class="ktl-sec ktl-md">${C.renderSimpleMarkdown(sec.md)}</div>`;
        }
        if (sec.type === 'tip') {
          return `<div class="ktl-callout ktl-tip">
            <div class="ktl-callout-ic">${I('lightbulb')}</div>
            <div class="ktl-callout-body ktl-md">${C.renderSimpleMarkdown(sec.md)}</div>
          </div>`;
        }
        if (sec.type === 'warn') {
          return `<div class="ktl-callout ktl-warn">
            <div class="ktl-callout-ic">${I('circle-alert')}</div>
            <div class="ktl-callout-body ktl-md">${C.renderSimpleMarkdown(sec.md)}</div>
          </div>`;
        }
        if (sec.type === 'steps') {
          return renderStepsChecklistHtml(lesson.id + ':' + idx, sec.items || [], { title: sec.title });
        }
        if (sec.type === 'compare') {
          const tsLbl = sec.tsLabel || (isAndroidChapter ? 'React Native' : 'TypeScript bạn đã biết');
          const ktLbl = sec.ktLabel || (isAndroidChapter ? 'Android (Kotlin)' : 'Kotlin');
          return `<div class="card ktl-compare">
            <div class="ktl-compare-grid">
              <div class="ktl-compare-col">
                <div class="ktl-compare-lbl">${esc(tsLbl)}</div>
                <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(sec.ts, 'js')}</code></pre>
              </div>
              <div class="ktl-compare-col">
                <div class="ktl-compare-lbl is-kt">${esc(ktLbl)}</div>
                <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(sec.kt, 'kotlin')}</code></pre>
              </div>
            </div>
            ${sec.note ? `<div class="ktl-compare-note ktl-md">${C.renderSimpleMarkdown(sec.note)}</div>` : ''}
          </div>`;
        }
        if (sec.type === 'example') {
          if (isAndroidChapter) {
            const exLang = /^\s*</.test(String(sec.code || '')) ? 'xml' : 'kotlin';
            return `<div class="card ktl-example" data-ktl-exsec="${idx}">
              <div class="ktl-example-head">
                <b>${I('code-xml')}${esc(sec.title || 'Ví dụ Android')}</b>
                <span class="spacer"></span>
                <button type="button" class="btn sm ghost" data-ktl-exsec-act="copy:${idx}">${I('copy')}Sao chép</button>
              </div>
              <div class="ktl-example-body" id="ktlExSecBody${idx}">
                <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(sec.code, exLang)}</code></pre>
              </div>
            </div>`;
          }
          exSecState[idx] = { code: sec.code, editing: false, running: false, result: null, editor: null };
          return `<div class="card ktl-example" data-ktl-exsec="${idx}">
            <div class="ktl-example-head">
              <b>${I('code-xml')}${esc(sec.title || 'Ví dụ Kotlin')}</b>
              <span class="spacer"></span>
              <button type="button" class="btn sm ghost" data-ktl-exsec-act="edit:${idx}">${I('pen-line')}Sửa thử</button>
              <button type="button" class="btn sm primary" data-ktl-exsec-act="run:${idx}">${I('play')}Chạy</button>
            </div>
            <div class="ktl-example-body" id="ktlExSecBody${idx}">
              <pre class="ktl-code-pre"><code>${highlightCodeReadOnly(sec.code, 'kotlin')}</code></pre>
            </div>
            <div class="ktl-example-out" id="ktlExSecOut${idx}"></div>
          </div>`;
        }
        return '';
      }

      async function runExampleSection(idx) {
        const st = exSecState[idx];
        if (!st || st.running) return;
        const ta = $('#ktlExSecTa' + idx);
        if (ta) st.code = ta.value;
        st.running = true;
        const outEl = $('#ktlExSecOut' + idx);
        const btn = view.querySelector(`[data-ktl-exsec-act="run:${idx}"]`);
        if (btn) { btn.disabled = true; btn.innerHTML = `${I('timer')}Đang chạy…`; }
        if (outEl) {
          outEl.innerHTML = `<div class="ktl-busy-box" style="margin:10px 14px"><div class="spinner"></div><div><b>${kotlinWarm ? 'Đang chạy ví dụ…' : 'Đang khởi động trình biên dịch Kotlin…'}</b></div></div>`;
        }
        try {
          const r = await api('/kotlin/run', 'POST', { code: st.code, stdin: '' });
          if (dead) return;
          if (r && r.ok) kotlinWarm = true;
          st.result = r;
          if (st.editor && Array.isArray(r && r.diagnostics)) st.editor.setDiagnostics(r.diagnostics);
        } catch (e) {
          if (dead) return;
          st.result = { ok: false, error: e.message || 'Không chạy được ví dụ' };
        } finally {
          st.running = false;
          if (!dead) {
            if (btn) { btn.disabled = false; btn.innerHTML = `${I('play')}Chạy`; }
            if (outEl) outEl.innerHTML = `<div class="ktl-example-out-inner">${renderKotlinRunResultHtml(st.result)}</div>`;
          }
        }
      }

      function toggleEditExample(idx) {
        const sec = (lesson.sections || [])[idx];
        const st = exSecState[idx];
        if (!sec || !st) return;
        const bodyEl = $('#ktlExSecBody' + idx);
        const editBtn = view.querySelector(`[data-ktl-exsec-act="edit:${idx}"]`);
        if (!bodyEl) return;
        if (!st.editing) {
          st.editing = true;
          bodyEl.innerHTML = `<div class="ktl-example-edit-wrap">
            <textarea id="ktlExSecTa${idx}" class="ktl-ta ktl-ta-sm" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
            <div class="row" style="margin-top:6px"><span class="small muted">Sửa code tự do rồi bấm <b>Chạy</b> (hoặc <code>Ctrl+Enter</code>).</span><span class="spacer"></span><button type="button" class="btn sm ghost" data-ktl-exsec-act="reset:${idx}">${I('rotate-ccw')}Khôi phục ví dụ</button></div>
          </div>`;
          const ta = $('#ktlExSecTa' + idx);
          ta.value = st.code;
          ta.addEventListener('input', () => { st.code = ta.value; });
          attachKotlinEditorKeys(ta, val => { st.code = val; }, () => runExampleSection(idx), () => st.editor);
          if (window.CodeEditor) {
            st.editor = window.CodeEditor.mount(ta, {
              lang: 'kotlin',
              lintDelay: 1200,
              lint: code => api('/lint', 'POST', { lang: 'kotlin', code }).then(r => { if (r && r.ok) kotlinWarm = true; return r; }),
            });
            exampleEditors.push(st.editor);
          }
          if (editBtn) editBtn.innerHTML = `${I('eye')}Xem gọn`;
        } else {
          if (st.editor) {
            try { st.editor.destroy(); } catch (err) { /* bỏ qua */ }
            const pos = exampleEditors.indexOf(st.editor);
            if (pos >= 0) exampleEditors.splice(pos, 1);
            st.editor = null;
          }
          st.editing = false;
          bodyEl.innerHTML = `<pre class="ktl-code-pre"><code>${highlightCodeReadOnly(st.code, 'kotlin')}</code></pre>`;
          if (editBtn) editBtn.innerHTML = `${I('pen-line')}Sửa thử`;
        }
      }

      const prereqBanner = prereqs.length
        ? `<div class="banner warn ktl-prereq-banner">${I('info')}<span>Gợi ý: nên học ${prereqs.map(p => `<a href="#/kotlin/bai/${encodeURIComponent(p.id)}" style="text-decoration:underline;font-weight:600">${esc(p.title)}</a>`).join(', ')} trước để nắm nền tảng (bạn vẫn học bài này bình thường).</span></div>`
        : '';

      view.innerHTML = page(`
        <div class="game-head ktl-lesson-head">
          <a class="btn ghost sm" href="#/kotlin">${I('chevron-left')}Xưởng Kotlin</a>
          <span class="badge soft">${esc(C.kotlinChapterLabel(chData.id))} · ${esc(chData.title)}</span>
          <span class="spacer"></span>
          ${projTrackId ? `<a class="btn sm ghost" href="#/lo-trinh/${encodeURIComponent(projTrackId)}">${I('flag')}Trang dự án</a>` : ''}
          <span class="badge soft">${I('clock')}~${lesson.minutes || 20} phút</span>
          <span id="ktlLessonStBadge"></span>
        </div>
        <div class="page-head" style="margin-bottom:16px">
          <h1>${esc(lesson.title)}</h1>
        </div>
        ${projMilestone ? `<div class="banner ktl-prereq-banner">${I('flag')}<span>Bài này là mốc <b>${esc(projMilestone.title)}</b> của project. Làm xong trong project của bạn thì đánh dấu mốc đó trên <a href="#/lo-trinh/${encodeURIComponent(projTrackId)}" style="text-decoration:underline;font-weight:600">trang dự án</a>; ở đó còn có nút Chạy test project và Nhờ mentor xem.</span></div>` : ''}
        ${prereqBanner}
        ${(lesson.goals && lesson.goals.length) ? `<div class="card card-pad ktl-goals-card">
          <div class="ktl-goals-title">${I('target')}<b>Mục tiêu bài học</b></div>
          <ul class="ktl-goals-list">${lesson.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
        </div>` : ''}
        <div class="ktl-sections">${(lesson.sections || []).map(renderSectionHtml).join('')}</div>
        ${exercises.length ? `<div class="section-title" style="margin-top:28px">${I('code-xml')}${isAndroidChapter ? `Bài tập thực hành (${exercises.length} bài)` : `Bài tập thực hành (${exercises.length} bài · chấm bằng test thật)`}</div>
          <div class="ktl-ex-tabs" id="ktlExTabs"></div>
          <div id="ktlExHost"></div>` : ''}
        ${quizList.length ? `<div class="section-title" id="ktlQuizAnchor" style="margin-top:28px">${I('list-checks')}Câu hỏi nhanh (${quizList.length} câu)</div>
          <div id="ktlQuizBox"></div>` : ''}
        <div id="ktlDoneBox" style="margin-top:20px"></div>`, 'narrow');

      renderHeaderBadge();
      renderExerciseTabs();
      mountActiveExercise();
      renderQuizSection();
      renderCompletionBar();

      view.onchange = e => {
        const stepCb = e.target.closest('[data-step-key]');
        if (stepCb) handleStepCheckboxChange(stepCb);
      };

      view.onclick = e => {
        const scrollQ = e.target.closest('[data-ktl-scroll-quiz]');
        if (scrollQ) {
          e.preventDefault();
          const el = $('#ktlQuizAnchor');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        const exTab = e.target.closest('[data-ktl-ex-tab]');
        if (exTab) {
          const nextI = Number(exTab.dataset.ktlExTab);
          if (Number.isInteger(nextI) && nextI >= 0 && nextI < exercises.length && nextI !== activeExIdx) {
            activeExIdx = nextI;
            renderExerciseTabs();
            mountActiveExercise();
          }
          return;
        }
        const exSecBtn = e.target.closest('[data-ktl-exsec-act]');
        if (exSecBtn) {
          const [act, rawIdx] = exSecBtn.dataset.ktlExsecAct.split(':');
          const idx = Number(rawIdx);
          if (act === 'copy') {
            const sec = (lesson.sections || [])[idx];
            return copyTextToClipboard((sec && sec.code) || '', 'Đã sao chép code ví dụ!');
          }
          if (act === 'run') return runExampleSection(idx);
          if (act === 'edit') return toggleEditExample(idx);
          if (act === 'reset') {
            const sec = (lesson.sections || [])[idx];
            const st = exSecState[idx];
            if (sec && st) {
              st.code = sec.code;
              const ta = $('#ktlExSecTa' + idx);
              if (ta) ta.value = sec.code;
              if (st.editor) { st.editor.setDiagnostics([]); st.editor.refresh(); }
            }
            return;
          }
        }
        const qAct = e.target.closest('[data-ktl-quiz]');
        if (qAct) {
          const act = qAct.dataset.ktlQuiz;
          if (act === 'review-wrong') {
            const curSaved = ensureKotlinLab().quiz[lesson.id];
            const curWrong = (curSaved && Array.isArray(curSaved.wrong)) ? curSaved.wrong.slice() : [];
            if (curWrong.length) {
              quizReviewWrong = true;
              quizActiveIndices = curWrong;
              quizPicks = {};
            } else {
              quizReviewWrong = false;
              quizActiveIndices = null;
            }
            return renderQuizSection();
          }
          if (act === 'redo-all') {
            quizReviewWrong = false;
            quizActiveIndices = quizList.map((_, i) => i);
            quizPicks = {};
            return renderQuizSection();
          }
          if (act === 'cancel-review') {
            quizReviewWrong = false;
            quizActiveIndices = null;
            quizPicks = {};
            return renderQuizSection();
          }
        }
        const qOpt = e.target.closest('[data-ktl-qopt]');
        if (qOpt) {
          const [rawQi, rawOi] = qOpt.dataset.ktlQopt.split(':');
          const qi = Number(rawQi), oi = Number(rawOi);
          if (!Number.isInteger(qi) || !Number.isInteger(oi) || quizPicks[qi] !== undefined) return;
          quizPicks[qi] = oi;
          const isRight = oi === shuffledQuiz[qi].answer;
          if (isRight) beepShort();

          if (quizReviewWrong) {
            const curSaved = ensureKotlinLab().quiz[lesson.id];
            const curWrong = (curSaved && Array.isArray(curSaved.wrong)) ? curSaved.wrong.slice() : [];
            if (isRight && curWrong.includes(qi)) {
              const nextWrong = curWrong.filter(x => x !== qi);
              const rec = C.kotlinRecordQuizResult(ensureKotlinLab(), lesson.id, nextWrong, quizList.length, { today: today() });
              S.kotlinLab = rec.kotlinLab;
              save();
              toast('Chuẩn rồi! Đã gỡ câu này khỏi danh sách cần ôn.', 'ok');
            }
          } else {
            const allDone = quizList.every((_, i) => quizPicks[i] !== undefined);
            if (allDone) {
              const wrongIndices = [];
              quizList.forEach((_, i) => {
                if (quizPicks[i] !== shuffledQuiz[i].answer) wrongIndices.push(i);
              });
              const rec = C.kotlinRecordQuizResult(ensureKotlinLab(), lesson.id, wrongIndices, quizList.length, { today: today() });
              S.kotlinLab = rec.kotlinLab;
              if (wrongIndices.length === 0) toast('Đúng hết ' + quizList.length + '/' + quizList.length + ' câu hỏi nhanh!', 'ok');
              else toast('Đã ghi lại ' + wrongIndices.length + ' câu sai vào danh sách cần ôn.');
              syncLessonCompletion();
            }
          }
          renderQuizSection();
          renderCompletionBar();
        }
      };

      if (focusQuiz) {
        const qa = $('#ktlQuizAnchor');
        if (qa) setTimeout(() => qa.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    });
  }

  function viewKotlinProject(chapterId) {
    ensureKotlinLab();
    const cur = KOTLIN_CURRICULUM;
    const chId = String(chapterId || '').trim();
    if (!C.kotlinIsChapterId(chId)) {
      view.innerHTML = page(`${head('Không tìm thấy project', 'Project chương này không tồn tại.', 'Xưởng Kotlin')}<div class="card card-pad"><a class="btn primary" href="#/kotlin">Về Xưởng Kotlin</a></div>`);
      return;
    }

    let dead = false;
    let exWidget = null;
    onCleanup(() => {
      dead = true;
      if (exWidget) { exWidget.destroy(); exWidget = null; }
    });

    if (!kotlinWarm) checkKotlinStatus(true);
    view.innerHTML = page(`<div class="card card-pad center-col"><div class="spinner"></div><p>Đang tải project chương…</p></div>`);

    loadKotlinChapter(chId).then(chData => {
      if (dead) return;
      if (!chData || !chData.project) {
        view.innerHTML = page(`${head('Chưa có project', 'Chương "' + esc(chId) + '" chưa có project cuối chương.', 'Xưởng Kotlin')}<div class="card card-pad"><a class="btn primary" href="#/kotlin">Về Xưởng Kotlin</a></div>`);
        return;
      }
      const proj = chData.project;
      const lab = ensureKotlinLab();
      const unmet = (chData.lessons || []).filter(l => C.kotlinLessonStatus(l.id, lab, l) !== 'done');

      // Tìm chương ready tiếp theo để gắn nút đi tiếp sau khi đạt project
      const chapters = (cur && Array.isArray(cur.chapters)) ? cur.chapters : [];
      const chIdx = chapters.findIndex(c => c && c.id === chId);
      const nextCh = chapters.slice(chIdx + 1).find(c => c && c.ready && Array.isArray(c.lessons) && c.lessons.length);
      const nextAfterAcceptHtml = nextCh
        ? `<a class="btn sm primary" href="#/kotlin/bai/${encodeURIComponent(nextCh.lessons[0].id)}">Sang ${esc(nextCh.title)}: ${esc(nextCh.lessons[0].title)}${I('arrow-right')}</a>`
        : `<a class="btn sm primary" href="#/kotlin">${I('trophy')}Về Xưởng Kotlin</a>`;

      const prereqBanner = unmet.length
        ? `<div class="banner warn ktl-prereq-banner">${I('info')}<span>Gợi ý: bạn còn ${unmet.length} bài trong chương này chưa xong (${unmet.slice(0, 3).map(l => `<a href="#/kotlin/bai/${encodeURIComponent(l.id)}" style="text-decoration:underline;font-weight:600">${esc(l.title)}</a>`).join(', ')}${unmet.length > 3 ? '…' : ''}). Bạn vẫn có thể làm project ngay nếu muốn.</span></div>`
        : '';

      view.innerHTML = page(`
        <div class="game-head">
          <a class="btn ghost sm" href="#/kotlin">${I('chevron-left')}Xưởng Kotlin</a>
          <span class="badge warn">${I('trophy')}${esc(chData.id.toUpperCase())} · Project cuối chương</span>
          <span class="spacer"></span>
          <span class="small muted">${esc(chData.title)}</span>
        </div>
        <div class="page-head" style="margin-bottom:16px">
          <h1>${esc(proj.title)}</h1>
          <p>Tổng hợp kiến thức cả chương <b>${esc(chData.title)}</b>, tự code và chấm bằng bộ test thật.</p>
        </div>
        ${prereqBanner}
        <div id="ktlProjHost"></div>
        <div class="row" style="margin-top:16px">
          <a class="btn sm ghost" href="#/kotlin">${I('chevron-left')}Về bản đồ Xưởng Kotlin</a>
          ${nextCh ? `<span class="spacer"></span><a class="btn sm" href="#/kotlin/bai/${encodeURIComponent(nextCh.lessons[0].id)}">Chương tiếp theo: ${esc(nextCh.title)}${I('arrow-right')}</a>` : ''}
        </div>`, 'narrow');

      const host = $('#ktlProjHost');
      const projOpts = {
        chapterId: chId,
        lessonTitle: chData.title,
        isProject: true,
        nextAfterAcceptHtml,
        registerBeforeFlush: fn => onBeforeFlush(fn),
        onAccepted: ({ firstSolve }) => {
          if (firstSolve) progress('kotlin', 1);
          renderSidebar();
        },
      };
      exWidget = proj.kind === 'android'
        ? mountAndroidExerciseWidget(host, proj, projOpts)
        : mountKotlinExerciseWidget(host, proj, projOpts);
    });
  }

  // ================= CÀI ĐẶT =================
  function viewSettings() {
    const modelField = (name, val) => `<input class="input" name="${name}" value="${esc(val)}" data-model>`;
    const enabledTracks = C.normalizeEnabledTracks(SET.enabledTracks);
    const toeicTarget = C.normalizeToeicTarget(SET.toeicTarget);
    const trackTogglesHtml = C.DAILY_TRACKS.map(t => `
      <label class="rm-toggle-row">
        <input type="checkbox" class="check" data-track-toggle="${esc(t.key)}" ${enabledTracks[t.key] !== false ? 'checked' : ''}>
        <div><b>${esc(t.label)}</b><span class="small muted">${esc(t.slot)}</span></div>
      </label>`).join('');

    function collectSettingsPayload() {
      const fd = new FormData($('#setForm'));
      const body = Object.fromEntries(fd.entries());
      body.toeicTarget = C.normalizeToeicTarget({
        speaking: body.toeicTargetSpeaking,
        writing: body.toeicTargetWriting,
      });
      delete body.toeicTargetSpeaking;
      delete body.toeicTargetWriting;
      const trMap = {};
      $$('[data-track-toggle]').forEach(cb => { trMap[cb.dataset.trackToggle] = !!cb.checked; });
      body.enabledTracks = trMap;
      const earlyCb = $('#earlyTracksCb');
      body.earlyTracks = !!(earlyCb && earlyCb.checked);
      const autoPipCb = $('#autoPipFocusCb');
      body.autoPipFocus = autoPipCb ? !!autoPipCb.checked : (SET.autoPipFocus !== false);
      return body;
    }

    view.innerHTML = page(`${head('Cài đặt', 'Ngày thi, mục tiêu, track nhiệm vụ hằng ngày và nguồn AI.', 'Khác')}
      <div class="card card-pad"><form id="setForm" class="form">
        <label><span>Ngày thi TOEIC</span><input class="input" type="date" name="toeicDate" value="${esc(SET.toeicDate)}"></label>
        <div class="grid cols-2">
          <label><span>Mục tiêu TOEIC Speaking <small>thang 0–200, bội số 10 (mặc định 130)</small></span><input class="input" type="number" min="0" max="200" step="10" name="toeicTargetSpeaking" value="${esc(toeicTarget.speaking)}"></label>
          <label><span>Mục tiêu TOEIC Writing <small>thang 0–200, bội số 10 (mặc định 130)</small></span><input class="input" type="number" min="0" max="200" step="10" name="toeicTargetWriting" value="${esc(toeicTarget.writing)}"></label>
        </div>
        <label><span>Hạn nộp khóa luận</span><input class="input" type="date" name="thesisDate" value="${esc(SET.thesisDate)}"></label>
        <div class="grid cols-2">
          <label><span>Mục tiêu giờ làm khóa luận <small>dùng khi chưa đọc được sheet</small></span><input class="input" type="number" min="1" name="thesisTargetHours" value="${esc(SET.thesisTargetHours)}"></label>
          <label><span>Số phiên khóa luận tối đa/ngày <small>mức trần 1–8 phiên (mặc định 4)</small></span><input class="input" type="number" min="1" max="8" name="thesisMaxSessions" value="${esc(SET.thesisMaxSessions || 4)}"></label>
        </div>
        <label><span>Mã Google Sheet kế hoạch khóa luận <small>ID sheet hoặc dán link đầy đủ (chế độ "ai có link cũng xem được")</small></span><input class="input" name="thesisSheetId" value="${esc(SET.thesisSheetId || '')}" spellcheck="false"></label>
        <label><span>Thư mục repo KLTN trên máy <small>để đọc commit gần nhất, số chữ chương trong luan_van/ và mở kế hoạch trong VS Code</small></span><input class="input" name="thesisRepoDir" value="${esc(SET.thesisRepoDir || '')}" spellcheck="false"></label>
        <label class="rm-toggle-row rm-early-row">
          <input type="checkbox" class="check" id="autoPipFocusCb" ${SET.autoPipFocus !== false ? 'checked' : ''}>
          <div><b>Tự mở đồng hồ nổi khi bắt đầu phiên</b><span class="small muted">Mặc định bật. Bấm "Bắt đầu phiên 50 phút" sẽ tự mở cửa sổ nhỏ luôn nổi trên các cửa sổ khác (dùng Chrome hoặc Edge 116 trở lên).</span></div>
        </label>
        <label><span>Số từ mới mỗi ngày <small>mặc định 10 từ/lượt ở mục Học từ mới (không tính từ bấm Đã biết rồi)</small></span><input class="input" type="number" min="1" max="50" name="dailyNewWords" value="${esc(SET.dailyNewWords || 10)}"></label>
        <div class="rm-toggle-group">
          <div class="rm-toggle-title"><b>Track đưa vào nhiệm vụ hằng ngày</b><small>Mọi trang trong <a href="#/lo-trinh" style="text-decoration:underline">Lộ trình</a> luôn mở ngay, không khóa theo ngày. Xưởng Kotlin có bước riêng hằng ngày (trừ khi tắt ở đây); các dự án chỉ vào kế hoạch hằng ngày từ ngày gợi ý trong lộ trình (trừ khi bật tùy chọn bên dưới).</small></div>
          <div class="rm-toggle-grid">${trackTogglesHtml}</div>
          <label class="rm-toggle-row rm-early-row">
            <input type="checkbox" class="check" id="earlyTracksCb" ${SET.earlyTracks ? 'checked' : ''}>
            <div><b>Đưa các dự án vào kế hoạch ngay, không chờ ngày gợi ý</b><span class="small muted">Mặc định tắt. Bật nếu muốn Project React Native 2 và Project Kotlin xuất hiện trong bước Đi làm xoay vòng ngay từ hôm nay.</span></div>
          </label>
        </div>
        <label><span>Model nhanh <small>soạn câu, hỏi đáp phỏng vấn, điền từ</small></span><span id="mFast">${modelField('modelFast', SET.modelFast)}</span></label>
        <label><span>Model mạnh <small>chấm Writing/Speaking, tổng kết phỏng vấn, review code, mentor dự án</small></span><span id="mStrong">${modelField('modelStrong', SET.modelStrong)}</span></label>
        <label><span>Model chatbot sửa app <small>nút "Sửa app" ở góc phải: đọc và sửa code của Trạm học (mặc định gemini-4-neon-xhigh: chậm nhưng kỹ)</small></span><span id="mFix">${modelField('modelFix', SET.modelFix || 'gemini-4-neon-xhigh')}</span></label>
        <div class="grid cols-2">
          <label><span>Nhánh nhận bản sửa của chatbot <small>bấm Áp dụng thì commit vào nhánh này (mặc định tram-hoc-mvp)</small></span><input class="input" name="fixBranch" value="${esc(SET.fixBranch || 'tram-hoc-mvp')}" spellcheck="false"></label>
          <label><span>Thư mục làm việc của chatbot <small>worktree riêng; để trống là thư mục dự án thêm đuôi -chatbot</small></span><input class="input" name="fixDir" value="${esc(SET.fixDir || '')}" placeholder="Để trống để tự đặt" spellcheck="false"></label>
        </div>
        <label><span>Máy nghe lại bản ghi Speaking <small>Gemini nghe giọng Việt và micro kém tốt hơn nhiều, giọng được gửi lên Google qua agy, mỗi phần nói tốn 1 lượt; lỗi thì tự dùng Whisper. Whisper chạy hoàn toàn trên máy nhưng nghe kém hơn.</small></span><select class="input" name="asrEngine"><option value="gemini" ${SET.asrEngine !== 'whisper' ? 'selected' : ''}>Gemini qua agy (lỗi thì dùng Whisper)</option><option value="whisper" ${SET.asrEngine === 'whisper' ? 'selected' : ''}>Chỉ Whisper trên máy</option></select></label>
        <label><span>Đường dẫn agy.exe</span><input class="input" name="agyPath" value="${esc(SET.agyPath)}"></label>
        <label><span>Đường dẫn g++ <small>cho DSA nộp code bằng C++ (bỏ trống để tự tìm trong PATH, MSYS2, WinLibs)</small></span><input class="input" name="gppPath" value="${esc(SET.gppPath || '')}" placeholder="Ví dụ: C:\\msys64\\ucrt64\\bin\\g++.exe (để trống để tự tìm)" spellcheck="false"></label>
        <div class="row"><button type="button" class="btn" data-act="gppcheck">${I('code-xml')}Lưu và kiểm tra g++</button></div>
        <div id="gppOut" class="small"></div>
        <label><span>Thư mục Kotlin / IntelliJ IDEA <small>cho Xưởng Kotlin — bỏ trống để tự tìm kotlinc trong IntelliJ IDEA</small></span><input class="input" name="kotlinHome" value="${esc(SET.kotlinHome || '')}" placeholder="Để trống để tự tìm hoặc nhập thư mục IntelliJ / kotlinc" spellcheck="false"></label>
        <div class="row"><button type="button" class="btn" data-act="ktcheck">${I('code-xml')}Lưu và kiểm tra Kotlin</button></div>
        <div id="ktOut" class="small"></div>
        <label><span>Thư mục Android Studio <small>cho Xưởng Kotlin Phần 2 (Android) — để trống để tự tìm</small></span><input class="input" name="androidStudioDir" value="${esc(SET.androidStudioDir || '')}" placeholder="Để trống để tự tìm (ví dụ: C:\\Program Files\\Android\\Android Studio)" spellcheck="false"></label>
        <label><span>Thư mục Android SDK <small>để trống để tự tìm</small></span><input class="input" name="androidSdkDir" value="${esc(SET.androidSdkDir || '')}" placeholder="Để trống để tự tìm (ví dụ: %LOCALAPPDATA%\\Android\\Sdk)" spellcheck="false"></label>
        <label><span>Thư mục phòng lab Android <small>nơi lưu project Gradle dùng để chấm bài — để trống để tự tìm</small></span><input class="input" name="androidLabDir" value="${esc(SET.androidLabDir || '')}" placeholder="Để trống để dùng thư mục mặc định" spellcheck="false"></label>
        <div class="row"><button type="button" class="btn" data-act="andcheck">${I('smartphone')}Kiểm tra phòng lab Android</button></div>
        <div id="andOut" class="small"></div>
        <label><span>Thư mục dự án <small>cho chủ đề "Dự án của bạn" ở Phòng phỏng vấn (riêng từng project trong Lộ trình chỉnh trực tiếp ở trang Lộ trình)</small></span><input class="input" name="projectDir" value="${esc(SET.projectDir || '')}" spellcheck="false"></label>
        <label><span>File quan trọng của dự án <small>mỗi dòng một đường dẫn tương đối trong thư mục dự án, tối đa 12 file; .env và file bí mật luôn bị bỏ qua</small></span><textarea class="input" name="projectFiles" rows="6" spellcheck="false">${esc(SET.projectFiles || '')}</textarea></label>
        <div class="row"><button type="button" class="btn" data-act="projcheck">${I('code-xml')}Lưu và kiểm tra file dự án</button></div>
        <div id="projOut" class="small"></div>
        <div class="row"><button class="btn primary">${I('check')}Lưu</button><button type="button" class="btn" data-act="test">${I('zap')}Thử gọi AI</button><span id="testOut" class="small muted"></span></div>
      </form></div>
      <div class="section-title">${I('volume-2')}Giọng đọc (Speaking, từ vựng, phỏng vấn)</div>
      <div class="card card-pad"><div class="form">
        <label><span>Giọng đọc <small>lưu riêng trên trình duyệt này; Q8–10 dùng thêm một giọng khác cho người gọi điện, như đề thật</small></span><select class="input" id="voiceSel"></select></label>
        <label><span>Tốc độ đọc <small id="rateOut"></small></span><input type="range" id="rateSel" min="0.8" max="1.15" step="0.05" value="${tocDoDoc()}"></label>
        <div class="row"><button type="button" class="btn" data-act="voice-test">${I('volume-2')}Nghe thử</button><span class="small" id="voiceNote"></span></div>
      </div></div>
      ${REMOTE ? '' : `<div class="section-title">${I('smartphone')}Học trên điện thoại (cùng Wi-Fi)</div>
      <div class="card card-pad" id="phoneBox"><div class="small muted">Đang tải…</div></div>`}
      <div class="section-title">${I('history')}Nội dung đã sửa <span class="spacer"></span><span class="small muted" id="contentLogCount"></span></div>
      <div class="card" id="contentLogBox"><div class="empty small">Đang tải lịch sử sửa nội dung…</div></div>
      <div class="section-title">${I('archive')}Dữ liệu</div>
      <div class="card card-pad"><div class="row"><button class="btn" data-act="export">Tải bản sao lưu (JSON)</button></div><p class="small muted">Tiến độ, từ vựng và bài làm nằm trong thư mục <code>data/user</code> của dự án, không đưa lên GitHub.</p></div>
      <div class="section-title">${I('lightbulb')}Vì sao câu hỏi không bị cũ</div>
      <div class="card card-pad prose small"><ul>
        <li>Không có ngân hàng câu cố định: mỗi lần chơi, AI soạn câu mới dựa trên chính những từ bạn đang cần ôn.</li>
        <li>Lặp lại từ và khái niệm, không lặp lại câu hỏi. Từ bạn hay sai sẽ quay lại dưới câu khác.</li>
        <li>Phỏng vấn dựa trên thẻ kiến thức có nguồn chính thức; AI hỏi vặn theo câu bạn vừa trả lời nên không buổi nào giống buổi nào.</li>
        <li>Thấy câu sai thì bấm Báo sai, mọi báo cáo nằm trong <code>data/user/reports.json</code> để sửa. Thấy nội dung tĩnh lỗi thời thì bấm Báo lỗi thời để AI sửa ngay.</li>
      </ul></div>`);
    let dead = false;
    onCleanup(() => { dead = true; });
    async function loadContentLog() {
      const box = $('#contentLogBox');
      const cnt = $('#contentLogCount');
      if (!box) return;
      try {
        const res = await api('/content/log');
        if (dead) return;
        const list = (res && Array.isArray(res.log)) ? res.log : [];
        if (cnt) cnt.textContent = list.length ? list.length + ' lần sửa' : '';
        if (!list.length) {
          box.innerHTML = '<div class="empty small">Chưa có mục nội dung nào được sửa trong web. Khi gặp thẻ, mốc, ngữ pháp, mô tả ảnh hay bài DSA lỗi thời, bấm <b>Báo lỗi thời</b> để AI soạn bản sửa.</div>';
          return;
        }
        box.innerHTML = list.slice().reverse().map(e => {
          const kindLbl = e.kindLabel || CONTENT_KIND_LABELS[e.kind] || e.kind;
          const noteShort = e.note && e.note.length > 180 ? e.note.slice(0, 180) + '…' : (e.note || '');
          return `<div class="content-log-row">
            <div class="content-log-main">
              <div class="row" style="gap:6px">
                <span class="badge soft">${esc(kindLbl)}</span>
                <b>${esc(e.title || e.id)}</b>
                <code class="small">${esc(e.id)}</code>
                <span class="small muted">· ${fmtDate(e.t)}</span>
              </div>
              ${(e.changes_vi && e.changes_vi.length) ? `<ul class="content-log-changes">${e.changes_vi.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
              ${noteShort ? `<div class="small muted"><b>Ghi chú:</b> ${esc(noteShort)}</div>` : ''}
              ${(e.sources && e.sources.length) ? `<div class="content-log-sources"><b>Nguồn:</b> ${e.sources.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(String(u).replace(/^https?:\/\//, '').slice(0, 72))}</a>`).join(' · ')}</div>` : ''}
            </div>
            <div class="content-log-acts">
              ${e.undoneAt
                ? `<span class="badge soft">Đã hoàn tác · ${fmtDate(e.undoneAt)}</span>`
                : `<button type="button" class="btn sm" data-undo-log="${e.index}" data-undo-title="${esc(e.title || e.id)}">${I('rotate-ccw')}Hoàn tác</button>`}
            </div>
          </div>`;
        }).join('');
      } catch (err) {
        if (!dead && box) box.innerHTML = `<div class="empty small">Không tải được lịch sử sửa nội dung: ${esc(err.message)}</div>`;
      }
    }
    loadContentLog();
    api('/models').then(j => {
      if (!j.models || !j.models.length) return;
      const sel = (name, val) => `<div class="select"><select name="${name}">${(j.models.some(m => m.id === val) ? [] : [{ id: val, name: val }]).concat(j.models).map(m => `<option value="${esc(m.id)}" ${m.id === val ? 'selected' : ''}>${esc(m.name)} (${esc(m.id)})</option>`).join('')}</select></div>`;
      const f = $('#mFast'), s = $('#mStrong'), fx = $('#mFix');
      if (f) f.innerHTML = sel('modelFast', SET.modelFast);
      if (s) s.innerHTML = sel('modelStrong', SET.modelStrong);
      if (fx) fx.innerHTML = sel('modelFix', SET.modelFix || 'gemini-4-neon-xhigh');
    }).catch(() => {});

    // Mở từ điện thoại: cài đặt chỉ đổi trên máy tính (server chặn PUT /api/settings ở cổng điện thoại); giọng đọc vẫn chỉnh được.
    if (REMOTE && $('#setForm')) {
      $('#setForm').closest('.card').outerHTML = `<div class="card card-pad"><div class="banner">${I('smartphone')}<span>Bạn đang mở Trạm học từ điện thoại. Ngày thi, mục tiêu, nguồn AI và các cài đặt khác chỉ đổi được trên máy tính (http://localhost:8777). Giọng đọc bên dưới lưu riêng cho trình duyệt này.</span></div></div>`;
    }

    // Học trên điện thoại cùng Wi-Fi: bật/tắt, mã PIN, địa chỉ để mở (chỉ hiện trên máy tính)
    let phoneSt = null, phoneBusy = false;
    function phoneBoxHtml(st) {
      if (!st) return '<div class="small muted">Đang tải…</div>';
      const urls = st.urls || [];
      const stateText = !st.on ? 'Đang tắt' : st.listening ? 'Đang bật' : st.error ? 'Chưa mở được cổng' : 'Đang mở cổng…';
      return `
        <div class="row" style="justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start">
          <div style="flex:1;min-width:220px"><b>${stateText}</b>
            <div class="small muted">Điện thoại bắt cùng Wi-Fi với máy tính thì mở địa chỉ bên dưới và nhập mã PIN một lần là học. Tiến độ dùng chung với máy tính.</div></div>
          <button type="button" class="btn ${st.on ? '' : 'primary'}" data-act="phone-toggle" ${phoneBusy ? 'disabled' : ''}>${I('smartphone')}${st.on ? 'Tắt học trên điện thoại' : 'Bật học trên điện thoại'}</button>
        </div>
        ${st.error ? `<div class="banner warn" style="margin-top:12px">${I('circle-alert')}<span>${esc(st.error)}</span></div>` : ''}
        ${st.on ? `
        <div class="phone-grid">
          <div><div class="small muted">Gõ vào trình duyệt điện thoại</div>${urls.length
            ? urls.map((u, i) => `<div class="phone-url">${esc(u.url)}</div><div class="small muted">${esc(u.name)}${i === 0 && urls.length > 1 ? ' · thử địa chỉ này trước' : ''}</div>`).join('')
            : '<div class="small bad-text">Máy tính chưa bắt mạng Wi-Fi hay mạng dây nào.</div>'}</div>
          <div><div class="small muted">Mã PIN</div><div class="phone-pin">${esc(st.pin)}</div>
            <button type="button" class="btn sm ghost" data-act="phone-newpin" ${phoneBusy ? 'disabled' : ''}>Đổi mã PIN</button></div>
        </div>
        <ul class="small muted phone-notes">
          <li>Lần đầu bật, Windows hỏi có cho Node.js qua tường lửa không: bấm <b>Allow / Cho phép</b>. Wi-Fi ở trường hay quán (mạng công cộng) thì tick cả ô <b>Public networks</b>; người khác cùng mạng vẫn phải có mã PIN mới vào được.</li>
          <li>Windows không hỏi mà điện thoại vẫn không mở được trang: tường lửa đang chặn. Mở PowerShell bằng <b>Run as administrator</b> rồi chạy:<br><code style="user-select:all;word-break:break-all">New-NetFirewallRule -DisplayName "Tram hoc dien thoai" -Direction Inbound -Protocol TCP -LocalPort ${Number(st.port) || 8787} -Action Allow -Profile Private,Public</code></li>
          <li>Vẫn không được: có thể Wi-Fi chặn các máy nói chuyện với nhau. Bật điểm phát Wi-Fi trên điện thoại, cho máy tính bắt vào, rồi gõ địa chỉ mới hiện ở đây.</li>
          <li>Máy tính phải bật và không ngủ trong lúc học (Windows: Cài đặt → Hệ thống → Nguồn → khi cắm sạc, không bao giờ ngủ).</li>
          <li>Trên điện thoại không ghi âm Speaking được (trình duyệt chặn micro khi trang không phải https) và không có nút "Sửa app".</li>
          <li>Đổi mã PIN thì điện thoại đã vào trước đó phải nhập lại mã mới.</li>
        </ul>` : ''}`;
    }
    function renderPhoneBox() {
      const box = $('#phoneBox');
      if (box) box.innerHTML = phoneBoxHtml(phoneSt);
    }
    async function phoneCall(body) {
      phoneBusy = true; renderPhoneBox();
      try { phoneSt = await api('/phone', 'POST', body); }
      catch (err) { toast('Không đổi được chế độ điện thoại: ' + err.message, 'bad'); }
      phoneBusy = false;
      if (!dead) renderPhoneBox();
    }
    if (!REMOTE) {
      api('/phone').then(st => { phoneSt = st; if (!dead) renderPhoneBox(); }).catch(err => {
        const box = $('#phoneBox');
        if (box && !dead) box.innerHTML = `<div class="small bad-text">Không tải được trạng thái: ${esc(err.message)}</div>`;
      });
    }

    if ($('#setForm')) $('#setForm').onsubmit = async e => {
      e.preventDefault();
      const prevSheet = SET.thesisSheetId;
      const prevRepo = SET.thesisRepoDir;
      const prevThesisDate = SET.thesisDate;
      const body = collectSettingsPayload();
      try {
        const j = await api('/settings', 'PUT', body);
        SET = j.settings;
        whisperInfo = null;   // đổi máy nghe bản ghi / đường dẫn agy: hỏi lại trạng thái lần sau
        SET.earlyTracks = SET.earlyTracks === true;
        SET.autoPipFocus = SET.autoPipFocus !== false;
        SET.toeicTarget = C.normalizeToeicTarget(SET.toeicTarget);
        SET.thesisMaxSessions = Math.max(1, Math.min(8, Math.round(Number(SET.thesisMaxSessions) || 4)));
        if (SET.thesisSheetId !== prevSheet || SET.thesisRepoDir !== prevRepo || SET.thesisDate !== prevThesisDate) {
          THESIS_DATA = null;
          thesisLoadErr = '';
          fetchThesisData(true).catch(() => {});
        }
        const k = today();
        S.days[k] = C.upgradeDayPlan(S.days[k], C.dailyPlan(k, buildPlanCtx(k)));
        save();
        toast('Đã lưu cài đặt và cập nhật kế hoạch hôm nay', 'ok');
        renderTop();
        renderSidebar();
      } catch (err) { toast('Không lưu được: ' + err.message, 'bad'); }
    };
    // Giọng đọc: danh sách giọng tiếng Anh của trình duyệt, xếp từ tự nhiên nhất (C.rankVoices); trình duyệt nạp giọng trễ nên điền lại khi có
    const loaiGiong = v => { const s = C.voiceScore(v); return s >= 80 ? 'tự nhiên' : s >= 50 ? 'khá' : 'giọng máy'; };
    const fillVoices = () => {
      const sel = $('#voiceSel');
      if (!sel) return;
      const ranked = C.rankVoices(voices);
      const chon = docLS(GIONG_KEY);
      const tot = ranked[0];
      sel.innerHTML = `<option value="">Tự chọn giọng tự nhiên nhất${tot ? ' (đang là ' + esc(tot.name) + ')' : ''}</option>` +
        ranked.map(v => `<option value="${esc(v.name)}" ${v.name === chon ? 'selected' : ''}>${esc(v.name)} · ${esc(v.lang)} · ${loaiGiong(v)}</option>`).join('');
      const note = $('#voiceNote');
      if (note) {
        note.className = 'small ' + (tot && C.voiceScore(tot) >= 80 ? 'muted' : 'bad-text');
        note.textContent = !ranked.length ? 'Trình duyệt chưa có giọng tiếng Anh nào.'
          : C.voiceScore(tot) >= 80 ? 'Đang có giọng tự nhiên.'
            : 'Trình duyệt này chỉ có giọng máy của Windows. Mở bằng Chrome (giọng Google) hoặc Edge (giọng Natural) để nghe tự nhiên như đề thật.';
      }
    };
    fillVoices();
    voiceListeners.push(fillVoices);
    onCleanup(() => { const k = voiceListeners.indexOf(fillVoices); if (k >= 0) voiceListeners.splice(k, 1); });
    const rateSel = $('#rateSel');
    const showRate = () => { const o = $('#rateOut'); if (o && rateSel) o.textContent = '×' + Number(rateSel.value).toFixed(2).replace('.', ',') + (Number(rateSel.value) === 0.95 ? ' (mặc định, gần tốc độ đề thật)' : ''); };
    showRate();
    if (rateSel) rateSel.oninput = () => { ghiLS(TOCDO_KEY, rateSel.value); showRate(); };
    const voiceSel = $('#voiceSel');
    if (voiceSel) voiceSel.onchange = () => ghiLS(GIONG_KEY, voiceSel.value);

    view.onclick = async e => {
      if (e.target.closest('[data-act="phone-toggle"]')) {
        if (!phoneSt || phoneBusy) return;
        return phoneCall({ on: !phoneSt.on });
      }
      if (e.target.closest('[data-act="phone-newpin"]')) {
        if (phoneBusy || !confirm('Đổi mã PIN? Điện thoại đã vào trước đó phải nhập lại mã mới.')) return;
        return phoneCall({ newPin: true });
      }
      if (e.target.closest('[data-act="voice-test"]')) {
        await speak('Imagine that a marketing firm is doing research in your area. You have agreed to participate in a telephone interview about shopping.');
        return speak("Hi, this is Mark. I'm attending the workshop next week. What time does the first session start, and is lunch provided?", { role: 'caller' });
      }
      const undoBtn = e.target.closest('[data-undo-log]');
      if (undoBtn) {
        const idx = Number(undoBtn.dataset.undoLog);
        const title = undoBtn.dataset.undoTitle || ('#' + idx);
        if (!confirm('Hoàn tác thay đổi của "' + title + '" và khôi phục bản trước đó?')) return;
        undoBtn.disabled = true;
        try {
          const r = await api('/content/undo', 'POST', { logIndex: idx });
          await reloadContentData(r.kind);
          renderSidebar();
          toast('Đã hoàn tác và khôi phục bản cũ.', 'ok');
          await loadContentLog();
        } catch (err) {
          undoBtn.disabled = false;
          toast('Không hoàn tác được: ' + err.message, 'bad');
        }
        return;
      }
      const cp = e.target.closest('[data-copy-cmd]');
      if (cp) return copyTextToClipboard(cp.dataset.copyCmd, 'Đã sao chép lệnh cài g++!');
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'gppcheck') {
        const out = $('#gppOut');
        out.textContent = 'Đang kiểm tra g++…';
        try {
          const j = await api('/settings', 'PUT', collectSettingsPayload());
          SET = j.settings;
          const info = await api('/dsa/cpp-status');
          if (info.found) {
            out.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge ok">${I('circle-check-big')}Đã tìm thấy g++</span><code>${esc(info.path)}</code>${info.version ? `<span class="muted">${esc(info.version)}</span>` : ''}</div>`;
          } else {
            out.innerHTML = renderGppInstallGuide({ showSettingsLink: false, installCommand: info.installCommand });
          }
        } catch (err) { out.textContent = 'Lỗi: ' + err.message; }
      }
      if (b.dataset.act === 'ktcheck') {
        const out = $('#ktOut');
        out.textContent = 'Đang kiểm tra trình biên dịch Kotlin…';
        try {
          const j = await api('/settings', 'PUT', collectSettingsPayload());
          SET = j.settings;
          const info = await checkKotlinStatus(false);
          if (info && info.ok) {
            out.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge ok">${I('circle-check-big')}${esc(formatKotlinStatusLine(info))}</span><code>${esc(info.source || '')}</code></div>`;
          } else {
            out.innerHTML = `<span class="badge bad">${I('circle-x')}Chưa tìm thấy Kotlin</span> <span class="muted">${esc((info && info.error) || 'Cài IntelliJ IDEA Community hoặc nhập đường dẫn thư mục IntelliJ / kotlinc.')}</span>`;
          }
        } catch (err) { out.textContent = 'Lỗi: ' + err.message; }
      }
      if (b.dataset.act === 'andcheck') {
        const out = $('#andOut');
        out.textContent = 'Đang kiểm tra phòng lab Android…';
        try {
          const j = await api('/settings', 'PUT', collectSettingsPayload());
          SET = j.settings;
          const info = await fetchAndroidStatus();
          if (info && info.ok) {
            const readyBadge = info.labReady
              ? `<span class="badge ok">${I('circle-check-big')}Phòng lab sẵn sàng</span>`
              : (info.preparing
                ? `<span class="badge warn">${I('timer')}Đang chuẩn bị (${Number(info.prepareSeconds) || 0}s)</span>`
                : `<span class="badge warn">Chưa chuẩn bị phòng lab (vào Xưởng Kotlin Phần 2 để chuẩn bị)</span>`);
            out.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:4px">${readyBadge}</div>
              <div class="muted">Studio: <code>${esc(info.studio || '—')}</code></div>
              <div class="muted">SDK: <code>${esc(info.sdk || '—')}</code>${info.adb ? ' · ADB: <code>' + esc(info.adb) + '</code>' : ''}</div>
              ${info.labDir ? `<div class="muted">Phòng lab: <code>${esc(info.labDir)}</code></div>` : ''}`;
          } else {
            out.innerHTML = `<span class="badge bad">${I('circle-x')}Chưa tìm thấy môi trường Android</span> <span class="muted">${esc((info && info.error) || 'Cài Android Studio và Android SDK hoặc điền đường dẫn phía trên.')}</span>`;
          }
        } catch (err) { out.textContent = 'Lỗi: ' + err.message; }
      }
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
          const j = await api('/settings', 'PUT', collectSettingsPayload());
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
      SYNC.state.rev = j.stateRev; SYNC.vocab.rev = j.vocabRev;
      SYNC.state.remoteRev = j.stateRev; SYNC.vocab.remoteRev = j.vocabRev;
      applyLoadedState(j.state);
      V = j.vocab || [];
      // Từ đang "AI đang điền…" lúc tải lại trang sẽ không bao giờ được điền nữa, nên bỏ nhãn đó.
      if (V.some(w => w.pending)) { V.forEach(w => { if (w.pending) w.pending = false; }); saveVocab(); }
      SET = j.settings || {};
      SET.enabledTracks = C.normalizeEnabledTracks(SET.enabledTracks);
      SET.earlyTracks = SET.earlyTracks === true;
      SET.autoPipFocus = SET.autoPipFocus !== false;
      SET.toeicTarget = C.normalizeToeicTarget(SET.toeicTarget);
      SET.thesisMaxSessions = Math.max(1, Math.min(8, Math.round(Number(SET.thesisMaxSessions) || 4)));
      SET.roadmapProjects = SET.roadmapProjects || {};
      try { const r = await fetch('data/cards/cards.json', { cache: 'no-store' }); CARDS = await r.json(); } catch (e) { /* không có thẻ */ }
      try { const r = await fetch('data/grammar/topics.json', { cache: 'no-store' }); const g = await r.json(); GRAMMAR = Array.isArray(g) ? { groups: [], topics: g } : (g || { groups: [], topics: [] }); } catch (e) { /* chưa có ngữ pháp */ }
      try { const r = await fetch('data/dsa/problems.json', { cache: 'no-store' }); const d = await r.json(); DSA = (d && Array.isArray(d.problems)) ? d : { tags: C.DSA_TAGS, problems: [] }; } catch (e) { /* chưa có đề DSA */ }
      try { const r = await fetch('data/roadmap.json', { cache: 'no-store' }); const rm = await r.json(); ROADMAP = (rm && Array.isArray(rm.tracks)) ? rm : { tracks: [] }; } catch (e) { /* chưa có lộ trình */ }
      try { const r = await fetch('data/toeic-images/images.json', { cache: 'no-store' }); const im = await r.json(); IMAGES = (im && Array.isArray(im.images)) ? im : { note: '', images: [] }; } catch (e) { /* chưa có bộ ảnh TOEIC */ }
      try { const r = await fetch('data/kotlin/curriculum.json', { cache: 'no-store' }); const kc = await r.json(); if (kc && Array.isArray(kc.chapters)) KOTLIN_CURRICULUM = kc; } catch (e) { /* chưa có Xưởng Kotlin */ }
      S.dsa = S.dsa || {};
      const prevGKeys = Object.keys(S.grammar || {}).length;
      S.grammar = C.initGrammarState(GRAMMAR.topics || [], S.grammar || {}, S.studyPlan, today());
      if (Object.keys(S.grammar).length !== prevGKeys) save();
      ensureDay();
    } catch (e) {
      view.innerHTML = '<div class="card card-pad empty">Không kết nối được server của Trạm học.<br>Nhấp đúp <code>start.bat</code> (hoặc chạy <code>node server/server.js</code>) rồi mở <b>http://localhost:8777</b>.</div>';
      return;
    }
    currentDay = today();
    initSelectionPopup();
    initOutdatedDelegate();
    initWordGuideDelegate();
    initPipDelegate();
    setInterval(checkDayRollover, 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushSaves();
      else { checkDayRollover(); syncRemoteIfIdle(); }
    });
    window.addEventListener('focus', () => { checkDayRollover(); syncRemoteIfIdle(); });
    window.addEventListener('pagehide', flushSaves);
    window.addEventListener('hashchange', route);
    route();
    pollAi();
    fetchThesisData(false).catch(() => {});
  }
  boot();
})();
