/* Logic thuần của Trạm học, dùng chung cho trình duyệt và Node (server + test). Không đụng DOM. */
(function (root) {
  'use strict';

  // ---------------- Ngày tháng (theo giờ máy, dạng YYYY-MM-DD) ----------------
  function dayKey(d) {
    const x = d === undefined ? new Date() : new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function parseDay(k) { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(k, n) { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }
  function diffDays(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); } // b - a
  function weekKey(k) { // tuần bắt đầu từ thứ Hai
    const d = parseDay(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return dayKey(d);
  }

  // ---------------- Ngẫu nhiên ----------------
  function hashStr(s) { let h = 5381; s = String(s); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; }
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rand) {
    const r = rand || Math.random; const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  // ---------------- Từ vựng: hộp Leitner ----------------
  const BOX_DAYS = [0, 1, 2, 4, 8, 16]; // chỉ số = hộp 1..5
  const LEVEL_BOX = { 'Mới học hôm bữa': 1, 'Nhớ sương sương': 2, 'Thuộc luôn': 4 };

  // "Perseverance /ˌpɜː.sɪˈvɪə.rəns/ (n)" -> { word, ipa, pos }
  function parseSheetWord(raw) {
    const s = String(raw || '').trim();
    const posM = s.match(/\(([^()]+)\)\s*$/);
    const pos = posM ? posM[1].trim() : '';
    const rest = posM ? s.slice(0, posM.index).trim() : s;
    const slash = rest.indexOf('/');
    return { word: (slash >= 0 ? rest.slice(0, slash) : rest).trim(), ipa: slash >= 0 ? rest.slice(slash).trim() : '', pos };
  }
  const POS_SHORT = { n: 'noun', v: 'verb', adj: 'adj', adv: 'adv', prep: 'prep' };
  function normPos(p) { const k = String(p || '').toLowerCase().trim(); return POS_SHORT[k] || k; }
  function wordId(word, pos) {
    const w = String(word).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const p = normPos(pos).replace(/[^a-z]+/g, '');
    return p ? w + '_' + p : w;
  }

  // Nhập từ sheet. Rải ngày ôn đầu tiên để không dồn hết vào hôm nay.
  function importSheet(rows, levels, today) {
    const out = []; const seen = new Set();
    rows.forEach((r, i) => {
      const p = parseSheetWord(r[0]);
      if (!p.word) return;
      const pos = normPos(p.pos);
      const id = wordId(p.word, pos);
      if (seen.has(id)) return;
      seen.add(id);
      const box = LEVEL_BOX[(levels[i] && levels[i][0]) || ''] || 1;
      const spread = box === 1 ? hashStr(id) % 3 : hashStr(id) % BOX_DAYS[box];
      out.push({ id, word: p.word, ipa: p.ipa, pos, meaning: String(r[1] || '').trim(), examples: [], box, due: addDays(today, spread), n: 0, ok: 0, lapses: 0, added: today, src: 'sheet' });
    });
    return out;
  }

  function isDue(w, today) { return w.due <= today; }
  function dueList(vocab, today) {
    return vocab.filter(w => isDue(w, today)).sort((a, b) => a.box - b.box || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  }
  function review(w, correct, today) {
    const n = Object.assign({}, w);
    n.n = (n.n || 0) + 1; n.last = today;
    if (correct) { n.ok = (n.ok || 0) + 1; n.box = Math.min(5, (n.box || 1) + 1); n.due = addDays(today, BOX_DAYS[n.box]); }
    else { n.lapses = (n.lapses || 0) + 1; n.box = 1; n.due = addDays(today, 1); }
    return n;
  }
  function vocabStats(vocab, today) {
    const boxes = [0, 0, 0, 0, 0, 0];
    vocab.forEach(w => { boxes[w.box || 1]++; });
    return { total: vocab.length, due: vocab.filter(w => isDue(w, today)).length, mastered: boxes[4] + boxes[5], boxes };
  }
  // Chọn từ để chơi: từ đến hạn trước, thiếu thì lấy thêm từ hộp thấp.
  function pickWords(vocab, today, n, rand) {
    const due = shuffle(dueList(vocab, today), rand).sort((a, b) => a.box - b.box);
    if (due.length >= n) return due.slice(0, n);
    const ids = new Set(due.map(w => w.id));
    const extra = shuffle(vocab.filter(w => !ids.has(w.id)), rand).sort((a, b) => a.box - b.box);
    return due.concat(extra).slice(0, n);
  }
  // Trắc nghiệm tạo ngay trên máy (không cần AI): cho nghĩa, chọn từ.
  function localMcq(vocab, target, rand) {
    const r = rand || Math.random;
    const pool = vocab.filter(w => w.id !== target.id && w.word.toLowerCase() !== target.word.toLowerCase());
    const same = shuffle(pool.filter(w => w.pos === target.pos), r);
    const other = shuffle(pool.filter(w => w.pos !== target.pos), r);
    const picked = []; const words = new Set([target.word.toLowerCase()]);
    for (const w of same.concat(other)) {
      if (picked.length >= 3) break;
      if (words.has(w.word.toLowerCase())) continue;
      words.add(w.word.toLowerCase()); picked.push(w.word);
    }
    const options = shuffle([target.word].concat(picked), r);
    return { src: 'local', wordId: target.id, prompt: target.meaning, options, answer: options.indexOf(target.word) };
  }
  // Boss từ khó: các từ sai nhiều nhất (lapses cao), rồi tới từ hộp 1. Chỉ lấy từ có nghĩa để ra câu hỏi.
  // Nếu chưa đủ `min` từ khó (mới cài, chưa sai từ nào) thì lấy thêm từ hộp thấp cho đủ một trận.
  function hardWords(vocab, n, min) {
    const lo = Math.min(n, min === undefined ? 4 : min);
    const has = vocab.filter(w => String(w.meaning || '').trim());
    const rank = (a, b) => (b.lapses || 0) - (a.lapses || 0) || (a.box || 1) - (b.box || 1) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
    const hard = has.filter(w => (w.lapses || 0) > 0 || (w.box || 1) === 1).sort(rank).slice(0, n);
    if (hard.length >= lo) return hard;
    const ids = new Set(hard.map(w => w.id));
    return hard.concat(has.filter(w => !ids.has(w.id)).sort(rank)).slice(0, lo);
  }
  // Một đòn trong trận boss. Đúng: boss mất 1 máu. Sai: boss hồi 1 máu (không quá máu tối đa), tính 1 lần sai liên tiếp.
  // Thắng khi máu về 0; thua khi sai liên tiếp `maxMiss` lần.
  function bossHit(st, correct, maxMiss) {
    const lim = maxMiss || 3;
    const n = Object.assign({}, st);
    if (correct) { n.hp = Math.max(0, n.hp - 1); n.miss = 0; }
    else { n.hp = Math.min(n.max, n.hp + 1); n.miss = (n.miss || 0) + 1; }
    n.won = n.hp === 0; n.lost = !n.won && n.miss >= lim;
    return n;
  }
  function normalizeText(s) {
    return String(s || '').toLowerCase().normalize('NFKC').replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Speaking Q1–2: so đoạn văn gốc với bản máy nghe được (LCS theo từ, không phân biệt hoa thường, dấu câu).
  // Mỗi từ gốc có ok=true nếu máy nghe thấy đúng từ đó. "9:30" được tách thành "9" và "30" khi so.
  function readingDiff(reference, heard) {
    const ref = String(reference || '').split(/\s+/).filter(Boolean);
    const subs = []; // từng mảnh của từ gốc, kèm chỉ số từ gốc
    ref.forEach((w, i) => normalizeText(w).replace(/'/g, '').split(' ').filter(Boolean).forEach(t => subs.push({ t, i })));
    const b = normalizeText(heard).replace(/'/g, '').split(' ').filter(Boolean);
    const n = subs.length, m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) dp[x][y] = subs[x].t === b[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
    const hit = new Array(n).fill(false);
    for (let x = 0, y = 0; x < n && y < m;) {
      if (subs[x].t === b[y]) { hit[x] = true; x++; y++; } else if (dp[x + 1][y] >= dp[x][y + 1]) x++; else y++;
    }
    const okWord = ref.map(() => true);
    subs.forEach((s, x) => { if (!hit[x]) okWord[s.i] = false; });
    const scored = ref.filter((w, i) => subs.some(s => s.i === i));
    const good = ref.filter((w, i) => okWord[i] && subs.some(s => s.i === i)).length;
    return { words: ref.map((w, i) => ({ w, ok: okWord[i] })), matched: good, total: scored.length, pct: scored.length ? Math.round((100 * good) / scored.length) : 0 };
  }

  // ---------------- Thẻ kiến thức ----------------
  // Thẻ cần kiểm lại khi verified quá maxDays ngày (mặc định 45) hoặc không có/không đúng dạng ngày.
  const CARD_STALE_DAYS = 45;
  function cardStale(card, today, maxDays) {
    const v = String((card && card.verified) || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return true;
    return diffDays(v, today) > (maxDays === undefined ? CARD_STALE_DAYS : maxDays);
  }

  // ---------------- XP, cấp, chuỗi ----------------
  const XP = {
    review_ok: 2, review_fail: 1, quick_ok: 3, match_round: 15, dictation_ok: 3, boss_hit: 3, boss_win: 30, sentence_ok: 8, sentence_try: 3,
    speaking: 30, writing_email: 40, writing_essay: 60, interview: 50, interview_q: 10, thesis: 40, full_day: 50,
  };
  function levelInfo(xp) {
    let level = 1, base = 0, need = 100;
    while (xp >= base + need) { base += need; level++; need = 100 * level; }
    return { level, into: xp - base, need, pct: Math.round((100 * (xp - base)) / need) };
  }
  function touchStreak(st, today) {
    const s = Object.assign({ count: 0, last: null, shields: 1, week: null, best: 0 }, st || {});
    const wk = weekKey(today);
    if (s.week !== wk) { s.week = wk; s.shields = 1; }
    if (s.last === today) return s;
    if (!s.last) s.count = 1;
    else {
      const gap = diffDays(s.last, today);
      if (gap === 1) s.count++;
      else if (gap === 2 && s.shields > 0) { s.shields--; s.count++; s.shieldUsed = today; }
      else s.count = 1;
    }
    s.last = today; s.best = Math.max(s.best || 0, s.count);
    return s;
  }
  // Chuỗi đang hiển thị: còn giữ được nếu hôm qua có học, hoặc lỡ 1 ngày mà còn khiên.
  function streakNow(st, today) {
    if (!st || !st.last) return { count: 0, shields: 1, atRisk: false };
    const gap = diffDays(st.last, today);
    const shields = st.week === weekKey(today) ? st.shields : 1;
    if (gap <= 0) return { count: st.count, shields, atRisk: false };
    if (gap === 1) return { count: st.count, shields, atRisk: true };
    if (gap === 2 && shields > 0) return { count: st.count, shields, atRisk: true, needShield: true };
    return { count: 0, shields, atRisk: false };
  }

  // ---------------- Nhiệm vụ trong ngày ----------------
  function makeQuests(today, ctx) {
    const c = ctx || {};
    const n = Math.max(10, Math.min(20, c.dueCount || 10));
    const odd = parseDay(today).getDate() % 2 === 1;
    return [
      { id: 'vocab', kind: 'vocab', label: 'Ôn ' + n + ' từ (chơi game nào cũng tính)', target: n, progress: 0, xp: 40, href: '#/tu-vung' },
      odd
        ? { id: 'toeic', kind: 'speaking', label: 'Speaking: làm 1 câu', target: 1, progress: 0, xp: 30, href: '#/toeic' }
        : { id: 'toeic', kind: 'writing', label: 'Writing: làm 1 bài', target: 1, progress: 0, xp: 40, href: '#/toeic' },
      { id: 'thesis', kind: 'thesis', label: 'Khóa luận: 2 phiên tập trung 50 phút', target: 2, progress: 0, xp: 40, href: '#/' },
      { id: 'interview', kind: 'interview', label: 'Phỏng vấn: 1 buổi', target: 1, progress: 0, xp: 40, href: '#/phong-van' },
    ];
  }
  const QUEST_ALT = {
    vocab: { kind: 'vocab', label: 'Ôn 10 từ', target: 10, xp: 25, href: '#/tu-vung' },
    speaking: { kind: 'writing', label: 'Writing: làm 1 bài', target: 1, xp: 40, href: '#/toeic' },
    writing: { kind: 'speaking', label: 'Speaking: làm 1 câu', target: 1, xp: 30, href: '#/toeic' },
    thesis: { kind: 'thesis', label: 'Khóa luận: 1 phiên tập trung 50 phút', target: 1, xp: 25, href: '#/' },
    interview: { kind: 'speaking', label: 'Speaking: làm thêm 1 câu', target: 1, xp: 30, href: '#/toeic' },
  };
  function rerollQuest(day, questId) {
    if (day.rerolled) return day;
    const quests = day.quests.map(q => {
      if (q.id !== questId || q.done) return q;
      const alt = QUEST_ALT[q.kind];
      return alt ? Object.assign({ id: q.id, progress: 0, rerolled: true }, alt) : q;
    });
    return Object.assign({}, day, { quests, rerolled: true });
  }
  function applyEvent(day, kind, amount) {
    const completed = [];
    const quests = day.quests.map(q => {
      if (q.kind !== kind || q.done) return q;
      const nq = Object.assign({}, q, { progress: Math.min(q.target, q.progress + (amount || 1)) });
      if (nq.progress >= nq.target) { nq.done = true; completed.push(nq); }
      return nq;
    });
    const allDone = quests.every(q => q.done);
    const fullDay = allDone && !day.full;
    return { day: Object.assign({}, day, { quests, full: day.full || allDone }), completed, fullDay };
  }

  // ---------------- Boss ----------------
  function toeicReadiness(vocab, attempts) {
    const total = vocab.length || 1;
    const learned = vocab.filter(w => (w.box || 1) >= 3).length / total;
    const sp = attempts.filter(a => String(a.kind).startsWith('s_')).length;
    const wr = attempts.filter(a => String(a.kind).startsWith('w_')).length;
    const parts = { vocab: Math.min(1, learned), speaking: Math.min(1, sp / 30), writing: Math.min(1, wr / 20) };
    return { pct: Math.round(100 * (0.4 * parts.vocab + 0.3 * parts.speaking + 0.3 * parts.writing)), parts, sp, wr };
  }

  // ---------------- Đọc JSON từ câu trả lời của AI ----------------
  function extractJson(text) {
    let t = String(text || '').trim();
    const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) t = fence[1].trim();
    try { return JSON.parse(t); } catch (e) { /* thử cắt phần JSON */ }
    const starts = ['[', '{'].map(ch => t.indexOf(ch)).filter(i => i >= 0);
    const s = starts.length ? Math.min.apply(null, starts) : -1;
    const e = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    if (s >= 0 && e > s) { try { return JSON.parse(t.slice(s, e + 1)); } catch (err) { /* hỏng */ } }
    throw new Error('Không đọc được JSON trong câu trả lời của AI');
  }

  function countWords(s) { const m = String(s || '').trim().match(/[A-Za-z0-9'’-]+/g); return m ? m.length : 0; }

  const Core = {
    dayKey, parseDay, addDays, diffDays, weekKey, hashStr, rng, shuffle,
    BOX_DAYS, LEVEL_BOX, parseSheetWord, normPos, wordId, importSheet, isDue, dueList, review, vocabStats, pickWords, localMcq, hardWords, bossHit, normalizeText, readingDiff, CARD_STALE_DAYS, cardStale,
    XP, levelInfo, touchStreak, streakNow, makeQuests, rerollQuest, applyEvent, toeicReadiness, extractJson, countWords,
  };
  root.Core = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
