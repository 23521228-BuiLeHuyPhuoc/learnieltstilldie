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
  // Hộp 5 trả lời đúng thì khoảng ôn giãn tiếp (giống Anki), để lượng ôn không phình mãi theo số từ đã học.
  const IVL_LADDER = [16, 30, 60, 120];
  const KNOWN_PASS_IVL = 120;   // từ "Đã biết rồi" kiểm đúng 1 lần: 4 tháng sau mới hỏi lại
  function nextIvl(cur) {
    const c = Number(cur) || BOX_DAYS[5];
    return IVL_LADDER.find(x => x > c) || IVL_LADDER[IVL_LADDER.length - 1];
  }
  const isKnownWord = w => !!(w && w.status === 'known');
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

  // Tên hiển thị dễ chọn cho album cũ (khóa album lưu trong sổ từ giữ nguyên, chỉ đổi chữ hiện ra).
  // total: số phần của nhóm (nếu biết) để ghi "phần 3/13".
  const ALBUM_TITLE_RULES = [
    { re: /^TOEIC \(TSL\) · nhóm (\d+)$/, title: 'TOEIC · Từ hay gặp trong đề' },
    { re: /^Công sở \(BSL\) · nhóm (\d+)$/, title: 'Kinh doanh & công sở' },
    { re: /^IELTS học thuật \(NAWL\) · nhóm (\d+)$/, title: 'Học thuật (IELTS)' },
    { re: /^Cốt lõi \(NGSL\) · nhóm (\d+)$/, title: 'Nền tảng A1–B1 (dễ, nên Lướt nhanh)' },
    { re: /^Mở rộng \(tần suất tới hạng 15\.000\) · nhóm (\d+)$/, title: 'Tần suất tới hạng 15.000 (lẫn lộn đề tài)' },
  ];
  function albumTitle(key, total) {
    const k = String(key || '').trim();
    if (!k) return '';
    for (let i = 0; i < ALBUM_TITLE_RULES.length; i++) {
      const m = k.match(ALBUM_TITLE_RULES[i].re);
      if (m) {
        const n = Number(total) > 0 ? '/' + Number(total) : '';
        return ALBUM_TITLE_RULES[i].title + ' · phần ' + m[1] + n;
      }
    }
    return k;
  }
  // mix = { A, B1, B2, other, total } (đếm theo CEFR-J) → "B1 30% · B2 45% · A1–A2 20% · ngoài A1–B2 5%".
  // Có scale 'C2' (đã gộp Oxford/Octanove) thì thêm C1, C2 và phần còn lại ghi "ngoài A1–C2".
  function levelMixLabel(mix) {
    const t = Math.max(0, Number(mix && mix.total) || 0);
    if (!t) return '';
    const pct = n => Math.round((100 * (Number(n) || 0)) / t);
    const parts = [];
    const upToC = mix.scale === 'C2';
    [['B1', mix.B1], ['B2', mix.B2], ['C1', upToC ? mix.C1 : 0], ['C2', upToC ? mix.C2 : 0], ['A1–A2', mix.A], [upToC ? 'ngoài A1–C2' : 'ngoài A1–B2', mix.other]].forEach(([label, n]) => {
      const p = pct(n);
      if (p > 0) parts.push(label + ' ' + p + '%');
    });
    return parts.join(' · ');
  }

  // Mức từng nguồn của một từ, dạng gọn "cj,ox,oc" (CEFR-J, Oxford 5000, Octanove) → "CEFR-J B1 · Oxford B2".
  function wordLevelLabel(packed) {
    const p = String(packed || '').split(',');
    const parts = [];
    if (p[0]) parts.push('CEFR-J ' + p[0]);
    if (p[1]) parts.push('Oxford ' + p[1]);
    if (p[2]) parts.push('Octanove ' + p[2]);
    return parts.join(' · ');
  }

  const TECH_ALBUM_KEY = '__tech__';
  const VOCAB_SCOPES = ['all', 'tech'];
  function isTechWord(w) { return !!(w && w.kind === 'tech'); }
  function wordMatchesAlbum(w, album) {
    if (!w) return false;
    if (!album || album === '__all__') return true;
    if (album === '__unassigned__') return !w.album;
    if (album === TECH_ALBUM_KEY) return isTechWord(w);
    return w.album === album;
  }
  function normVocabScope(scope) {
    const s = String(scope || '').trim();
    // 'tech_all' (bản cũ cho game hỏi cả từ chưa học) quy về 'tech': ôn tập chỉ lấy từ đã vào hộp.
    return s === 'tech' || s === 'tech_all' ? 'tech' : 'all';
  }
  function isTechScope(scope) {
    const s = normVocabScope(scope);
    return s === 'tech';
  }
  function isNewWord(w) { return !!(w && w.status === 'new'); }
  function isLearnedWord(w) { return !!(w && w.status !== 'new'); }
  function learnedWords(vocab) { return (Array.isArray(vocab) ? vocab : []).filter(isLearnedWord); }
  // "Không cần học": từ vẫn giữ status 'new' nên không bao giờ vào hộp hay game ôn, thêm cờ notNeeded
  // để khỏi hiện ở Học từ mới, Lướt nhanh và danh sách chờ học. Bỏ cờ (unmarkWordNotNeeded) là học lại được.
  function isNotNeededWord(w) { return !!(w && w.status === 'new' && w.notNeeded); }
  function isPendingNewWord(w) { return isNewWord(w) && !w.notNeeded; }
  // Thứ tự học bộ Phỏng vấn IT lấy từ kho album (albums kind 'tech' theo đúng thứ tự trong file dữ liệu):
  // rank[tên album] = vị trí, optional = album chỉ học khi chọn riêng (DSA).
  function techOrderFromAlbums(albums) {
    const rank = {};
    const optional = [];
    (Array.isArray(albums) ? albums : []).filter(a => a && a.kind === 'tech' && a.album).forEach((a, i) => {
      rank[a.album] = i;
      if (a.optional) optional.push(a.album);
    });
    return { rank, optional };
  }
  // Từ chờ học của một album. Với cả bộ IT (TECH_ALBUM_KEY) và có techOrder: xếp theo thứ tự chủ đề,
  // bỏ album optional trừ từ người học đã bấm "Học từ này".
  function newWordsList(vocab, album, techOrder) {
    const list = (Array.isArray(vocab) ? vocab : []).filter(w => isPendingNewWord(w) && wordMatchesAlbum(w, album));
    if (album !== TECH_ALBUM_KEY || !techOrder) return list;
    const rank = techOrder.rank || {};
    const opt = new Set(techOrder.optional || []);
    const r = w => (Object.prototype.hasOwnProperty.call(rank, w.album) ? rank[w.album] : 1e6);
    return list
      .filter(w => w.wantLearn || !opt.has(w.album))
      .map((w, i) => ({ w, i }))
      .sort((a, b) => r(a.w) - r(b.w) || a.i - b.i)
      .map(x => x.w);
  }
  function notNeededList(vocab, album) {
    return (Array.isArray(vocab) ? vocab : []).filter(w => isNotNeededWord(w) && (!album || wordMatchesAlbum(w, album)));
  }
  // Danh sách từ dùng để ôn tập theo phạm vi: 'all' = mọi từ đang ôn, 'tech' = chỉ từ IT đã vào hộp.
  // Từ chưa học (status new) không bao giờ vào game ôn: phải học qua 4 bước Học từ mới trước.
  function vocabPool(vocab, scope) {
    const list = Array.isArray(vocab) ? vocab : [];
    const s = normVocabScope(scope);
    if (s === 'tech') return list.filter(w => isTechWord(w) && isLearnedWord(w));
    return learnedWords(list);
  }
  function isDue(w, today) { return !!w && !isNewWord(w) && w.due <= today; }
  function dueList(vocab, today) {
    // Từ đang học trước, từ "đã biết" chờ kiểm sau.
    return (Array.isArray(vocab) ? vocab : []).filter(w => isDue(w, today))
      .sort((a, b) => (isKnownWord(a) - isKnownWord(b)) || a.box - b.box || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  }
  function dueSplit(vocab, today) {
    let learn = 0, known = 0;
    (Array.isArray(vocab) ? vocab : []).forEach(w => { if (isDue(w, today)) { if (isKnownWord(w)) known++; else learn++; } });
    return { learn, known };
  }
  function review(w, correct, today) {
    const n = Object.assign({}, w);
    n.n = (n.n || 0) + 1; n.last = today;
    if (n.status === 'new') n.status = 'learning';
    const box = n.box || 1;
    if (correct) {
      n.ok = (n.ok || 0) + 1;
      if (n.status === 'known' && box < 5) { n.box = 5; n.ivl = KNOWN_PASS_IVL; }   // kiểm từ "đã biết" đúng
      else if (box >= 5) { n.box = 5; n.ivl = nextIvl(n.ivl); }
      else { n.box = box + 1; if (n.box === 5) n.ivl = BOX_DAYS[5]; else delete n.ivl; }
      n.due = addDays(today, n.box === 5 ? n.ivl : BOX_DAYS[n.box]);
    } else {
      n.lapses = (n.lapses || 0) + 1; n.box = 1; n.due = addDays(today, 1); delete n.ivl;
      if (n.status === 'known') n.status = 'learning';   // bấm "Đã biết rồi" nhầm: học lại như từ đang học
    }
    return n;
  }
  // Người học tự chuyển một từ đang ôn sang hộp khác (thấy từ nằm sai hộp).
  // Hộp 1: ôn ngay hôm nay; hộp 2–5: ôn lại sau BOX_DAYS ngày tính từ hôm nay. Giữ nguyên số lần ôn/đúng/sai.
  // Từ "đã biết sẵn" (status known) bị chuyển xuống dưới hộp 4 thì thành từ đang học. Từ mới chưa học thì không đổi.
  function setWordBox(w, box, today) {
    if (!w || w.status === 'new') return w;
    const b = Math.max(1, Math.min(5, Math.round(Number(box) || 1)));
    const n = Object.assign({}, w);
    n.box = b;
    n.due = b === 1 ? today : addDays(today, BOX_DAYS[b]);
    delete n.ivl;
    n.boxSetAt = today;
    if (n.status === 'known' && b < 4) n.status = 'learning';
    return n;
  }
  // Lọc sổ từ theo hộp: '' = mọi hộp, 'due' = đến hạn hôm nay, 'new' = chưa luyện, '1'..'5' = đúng hộp đó.
  function wordBoxFilter(w, filter, today) {
    const f = String(filter || '');
    if (!f) return true;
    if (f === 'due') return isDue(w, today);
    if (f === 'new') return isPendingNewWord(w);
    if (isNewWord(w)) return false;
    return (Number(w && w.box) || 1) === Number(f);
  }
  // Chia trang danh sách: page bắt đầu từ 1, tự kẹp vào khoảng hợp lệ.
  function pageList(list, page, perPage) {
    const arr = Array.isArray(list) ? list : [];
    const per = Math.max(1, Math.round(Number(perPage) || 50));
    const pages = Math.max(1, Math.ceil(arr.length / per));
    const p = Math.max(1, Math.min(pages, Math.round(Number(page) || 1)));
    const start = (p - 1) * per;
    const items = arr.slice(start, start + per);
    return { items, page: p, pages, total: arr.length, from: arr.length ? start + 1 : 0, to: start + items.length };
  }
  // Nghe rồi gõ: chấm một từ theo 2 bước. Gõ sai (hoặc bỏ qua) thì xong luôn, về hộp 1.
  // Gõ đúng chính tả thì hiện nghĩa ngay, người học so với nghĩa mình nghĩ (recall 'nho' = khớp | 'quen' = nhớ sai/không nhớ);
  // nhớ sai cũng về hộp 1, vì nghe ra từ không có nghĩa là nhớ nghĩa.
  // Nghe rồi gõ: lấy HẾT từ đến hạn (từ đang học trước, từ "đã biết" chờ kiểm sau, trong nhóm xáo trộn).
  // Không còn từ đến hạn thì luyện thêm n từ, từ đã gặp hôm nay xếp cuối để từ vừa sai không lặp lại mỗi lượt.
  function dictationQueue(vocab, today, n, rand) {
    const active = learnedWords(vocab);
    const due = shuffle(dueList(active, today), rand).sort((a, b) => isKnownWord(a) - isKnownWord(b));
    if (due.length) return due;
    return shuffle(active, rand).sort((a, b) => ((a.last === today) - (b.last === today)) || (a.box || 1) - (b.box || 1)).slice(0, n || 10);
  }
  // Gõ dạng chia đều đặn của từ (reassure → reassured/reassures/reassuring, study → studied, stop → stopped)
  // hoặc ngược lại vẫn tính đúng. Chỉ một từ trong cụm được khác (give up → gives up). Bất quy tắc thì không đoán.
  function isRegularForm(a, b) {
    if (a === b) return true;
    const forms = base => {
      if (base.length < 3) return [];
      const out = [base + 's', base + 'es', base + 'd', base + 'ed', base + 'ing'];
      if (base.endsWith('e')) out.push(base.slice(0, -1) + 'ing');
      if (/[^aeiou]y$/.test(base)) out.push(base.slice(0, -1) + 'ies', base.slice(0, -1) + 'ied');
      if (/[^aeiou][aeiou][bdgklmnprt]$/.test(base)) { const c = base.slice(-1); out.push(base + c + 'ed', base + c + 'ing'); }
      return out;
    };
    return forms(a).includes(b) || forms(b).includes(a);
  }
  function dictationOutcome(typed, word, recall) {
    const t = normalizeText(typed), wd = normalizeText(word);
    const tt = t.split(' '), wt = wd.split(' ');
    const variant = !!t && t !== wd && tt.length === wt.length
      && tt.filter((x, k) => x !== wt[k]).length === 1 && tt.every((x, k) => isRegularForm(x, wt[k]));
    const spelled = !!t && (t === wd || variant);
    if (!spelled) return { spelled: false, needRecall: false, done: true, ok: false, reason: 'nghe-sai' };
    const v = variant ? { variant: true } : {};
    if (recall !== 'nho' && recall !== 'quen') return { spelled: true, needRecall: true, done: false, ok: null, reason: '', ...v };
    return { spelled: true, needRecall: false, done: true, ok: recall === 'nho', reason: recall === 'nho' ? 'nho' : 'quen-nghia', ...v };
  }
  // Phím trong Nghe rồi gõ (đỡ phải bấm chuột). phase: 'type' | 'recall' | 'result'.
  // Đang gõ: Enter với ô trống = nghe lại, Shift+Enter = nghe chậm (không chấm), Enter có chữ = chấm.
  // Gõ đúng, đã hiện nghĩa: Enter (hoặc 2) = nghĩa khớp, qua từ tiếp; 1 = nhớ sai/không nhớ. Xem kết quả: Enter = từ tiếp.
  function dictationKeyAction(phase, key, typed, shift) {
    if (phase === 'recall') {
      if (key === '1') return 'quen';
      if (key === '2' || key === 'Enter') return 'nho';
      return '';
    }
    if (key !== 'Enter') return '';
    if (phase === 'result') return 'next';
    if (shift) return 'replay-slow';
    return String(typed || '').trim() ? 'check' : 'replay';
  }
  function vocabStats(vocab, today) {
    const list = Array.isArray(vocab) ? vocab : [];
    const active = learnedWords(list);
    const boxes = [0, 0, 0, 0, 0, 0];
    active.forEach(w => { boxes[Math.max(1, Math.min(5, w.box || 1))]++; });
    const newCount = list.length - active.length;
    return { total: active.length, due: active.filter(w => isDue(w, today)).length, mastered: boxes[4] + boxes[5], boxes, newCount };
  }
  function vocabStatsForScope(vocab, today, scope) {
    const s = normVocabScope(scope);
    const list = Array.isArray(vocab) ? vocab : [];
    const base = isTechScope(s) ? list.filter(isTechWord) : list;
    const st = vocabStats(base, today);
    return Object.assign({}, st, {
      scope: s,
      learnedCount: st.total,
      total: st.total,
    });
  }
  // Chọn từ để chơi: chỉ lấy từ đã học (status khác 'new'), từ đến hạn trước, thiếu thì lấy thêm từ hộp thấp.
  function pickWords(vocab, today, n, rand) {
    const active = learnedWords(vocab);
    const due = shuffle(dueList(active, today), rand).sort((a, b) => (isKnownWord(a) - isKnownWord(b)) || a.box - b.box);
    if (due.length >= n) return due.slice(0, n);
    const ids = new Set(due.map(w => w.id));
    const extra = shuffle(active.filter(w => !ids.has(w.id)), rand).sort((a, b) => a.box - b.box);
    return due.concat(extra).slice(0, n);
  }
  // Chọn từ ôn theo phạm vi; 'tech' chỉ lấy từ IT đã vào hộp, vẫn theo logic hộp (đến hạn trước).
  function pickWordsForScope(vocab, today, n, scope, rand) {
    const list = Array.isArray(vocab) ? vocab : [];
    return pickWords(isTechScope(scope) ? list.filter(isTechWord) : list, today, n, rand);
  }
  function dictationQueueForScope(vocab, today, n, scope, rand) {
    const list = Array.isArray(vocab) ? vocab : [];
    return dictationQueue(isTechScope(scope) ? list.filter(isTechWord) : list, today, n, rand);
  }
  // Trắc nghiệm tạo ngay trên máy (không cần AI): cho nghĩa, chọn từ.
  function localMcq(vocab, target, rand, opts) {
    const r = rand || Math.random;
    const base = (opts && opts.includeNew) ? (Array.isArray(vocab) ? vocab : []) : learnedWords(vocab);
    const pool = base.filter(w => w && w.id !== target.id && String(w.word || '').toLowerCase() !== String(target.word || '').toLowerCase());
    const same = shuffle(pool.filter(w => w.pos === target.pos), r);
    const other = shuffle(pool.filter(w => w.pos !== target.pos), r);
    const picked = []; const words = new Set([String(target.word || '').toLowerCase()]);
    for (const w of same.concat(other)) {
      if (picked.length >= 3) break;
      const lw = String(w.word || '').toLowerCase();
      if (!lw || words.has(lw)) continue;
      words.add(lw); picked.push(w.word);
    }
    const options = shuffle([target.word].concat(picked), r);
    return { src: 'local', wordId: target.id, prompt: target.meaning, options, answer: options.indexOf(target.word) };
  }
  // Boss từ khó: các từ đã học sai nhiều nhất (lapses cao), rồi tới từ hộp 1. Chỉ lấy từ có nghĩa để ra câu hỏi.
  // Nếu chưa đủ `min` từ khó (mới cài, chưa sai từ nào) thì lấy thêm từ hộp thấp cho đủ một trận.
  function hardWords(vocab, n, min) {
    const lo = Math.min(n, min === undefined ? 4 : min);
    const has = learnedWords(vocab).filter(w => String(w.meaning || '').trim());
    const rank = (a, b) => (b.lapses || 0) - (a.lapses || 0) || (a.box || 1) - (b.box || 1) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
    const hard = has.filter(w => (w.lapses || 0) > 0 || (w.box || 1) === 1).sort(rank).slice(0, n);
    if (hard.length >= lo) return hard;
    const ids = new Set(hard.map(w => w.id));
    return hard.concat(has.filter(w => !ids.has(w.id)).sort(rank)).slice(0, lo);
  }
  function hardWordsForScope(vocab, n, min, scope) {
    const list = Array.isArray(vocab) ? vocab : [];
    return hardWords(isTechScope(scope) ? list.filter(isTechWord) : list, n, min);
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

  // Bôi đen trên trang để thêm từ: chấp nhận 1–6 từ tiếng Anh (chữ Latin, dấu cách, '-', "'").
  function parseSelectionWord(raw) {
    if (typeof raw !== 'string') return null;
    let s = raw.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
    s = s.replace(/^["“”()[\]{}.,;:!?]+|["“”()[\]{}.,;:!?]+$/g, '').trim();
    if (!s || s.length < 2 || s.length > 80) return null;
    if (!/^[A-Za-z][A-Za-z\s'-]*[A-Za-z]$/.test(s)) return null;
    const parts = s.split(' ').filter(Boolean);
    if (parts.length < 1 || parts.length > 6) return null;
    if (!parts.every(p => /[A-Za-z]/.test(p) && /^[A-Za-z'-]+$/.test(p))) return null;
    return parts.join(' ');
  }

  // Tách câu ngữ cảnh chứa từ đang bôi đen (giới hạn 240 ký tự).
  function extractContextSentence(fullText, selectedText, offset) {
    const text = String(fullText || '').replace(/\r\n/g, '\n');
    const sel = String(selectedText || '').trim();
    if (!text.trim() || !sel) return '';
    let idx = typeof offset === 'number' && offset >= 0 && offset <= text.length ? offset : text.indexOf(sel);
    if (idx < 0) idx = text.toLowerCase().indexOf(sel.toLowerCase());
    if (idx < 0) return text.replace(/\s+/g, ' ').trim().slice(0, 240);
    let start = idx;
    while (start > 0) {
      const ch = text[start - 1];
      if (ch === '\n' || ch === '!' || ch === '?') break;
      if (ch === '.' && (start >= text.length || /\s/.test(text[start]))) break;
      start--;
    }
    let end = idx + sel.length;
    while (end < text.length) {
      const ch = text[end];
      if (ch === '\n') break;
      if (ch === '!' || ch === '?') { end++; break; }
      if (ch === '.' && (end + 1 >= text.length || /\s/.test(text[end + 1]))) { end++; break; }
      end++;
    }
    let sent = text.slice(start, end).replace(/\s+/g, ' ').trim();
    if (sent.length > 240) {
      const rel = Math.max(0, sent.toLowerCase().indexOf(sel.toLowerCase()));
      const cutStart = Math.max(0, rel - 100);
      sent = sent.slice(cutStart, cutStart + 240).trim();
    }
    return sent;
  }

  function findInVocab(vocab, text) {
    const needle = normalizeText(text);
    if (!needle || !Array.isArray(vocab)) return null;
    return vocab.find(w => w && normalizeText(w.word) === needle) || null;
  }

  // Speaking Q1–2: so đoạn văn gốc với bản máy nghe được (LCS theo từ, không phân biệt hoa thường, dấu câu).
  // Mỗi từ gốc có ok=true nếu máy nghe thấy đúng từ đó. "9:30" được tách thành "9" và "30" khi so.
  // ---- Chuẩn hóa cách đọc để so đoạn văn gốc với bản máy nghe (Speaking Q1–2) ----
  // Đưa về "dạng đọc": số → chữ (15 → fifteen, 9:30 → nine thirty), % → percent, a.m. → am, viết tắt → từ đầy đủ,
  // từ đồng âm về một dạng (two/too → to). Nhờ vậy không báo "đọc sai" oan chỉ vì máy ghi khác cách viết.
  const SO_DEM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const SO_CHUC = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function numberWords(n) {
    if (n < 20) return SO_DEM[n];
    if (n < 100) return SO_CHUC[Math.floor(n / 10)] + (n % 10 ? ' ' + SO_DEM[n % 10] : '');
    if (n < 1000) return SO_DEM[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberWords(n % 100) : '');
    if (n < 1000000) return numberWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + numberWords(n % 1000) : '');
    return String(n);
  }
  const THU_DAC_BIET = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
  function ordinalWords(n) {
    const parts = numberWords(n).split(' ');
    const cuoi = parts[parts.length - 1];
    parts[parts.length - 1] = THU_DAC_BIET[cuoi] || (/y$/.test(cuoi) ? cuoi.replace(/y$/, 'ieth') : cuoi + 'th');
    return parts.join(' ');
  }
  const VIET_TAT = { dr: 'doctor', mr: 'mister', mrs: 'missus', st: 'street', ave: 'avenue', rd: 'road', blvd: 'boulevard', dept: 'department', apt: 'apartment', jan: 'january', feb: 'february', aug: 'august', sept: 'september', oct: 'october', nov: 'november', dec: 'december', mon: 'monday', tues: 'tuesday', wed: 'wednesday', thurs: 'thursday', fri: 'friday', sat: 'saturday', sun: 'sunday', ok: 'okay', vs: 'versus', etc: 'etcetera' };
  const DONG_AM = {};
  [['to', 'too', 'two'], ['for', 'four'], ['there', 'their', 'theyre'], ['here', 'hear'], ['right', 'write'], ['no', 'know'], ['one', 'won'], ['by', 'buy', 'bye'], ['where', 'wear'], ['whether', 'weather'], ['eight', 'ate'], ['meet', 'meat'], ['week', 'weak'], ['new', 'knew'], ['see', 'sea'], ['hour', 'our'], ['its', 'it\'s'], ['your', 'youre']]
    .forEach(g => g.forEach(w => { DONG_AM[w.replace(/'/g, '')] = g[0]; }));
  function spokenTokens(text) {
    let s = String(text || '').normalize('NFKC').replace(/[’‘`]/g, "'");
    s = s.replace(/\b([ap])\.?\s?m\b\.?/gi, (m0, a) => ' ' + a.toLowerCase() + 'm ');                       // 9 a.m. / 9am / 9 A.M.
    s = s.replace(/(\d+(?:\.\d+)?)\s*%/g, '$1 percent');
    s = s.replace(/\$\s?(\d[\d,]*)(?:\.(\d\d))?/g, (m0, d, c) => d + ' dollars' + (c && c !== '00' ? ' ' + c + ' cents' : ''));
    s = s.replace(/\b(\d{1,2}):(\d{2})\b/g, (m0, h, mm) => h + ' ' + (mm === '00' ? '' : (mm[0] === '0' ? 'oh ' + mm[1] : mm)));
    s = s.replace(/\b(\d+)(st|nd|rd|th)\b/gi, (m0, d) => ' ' + ordinalWords(Number(d)) + ' ');
    s = s.replace(/(\d),(\d{3})/g, '$1$2');
    s = s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '');
    const out = [];
    s.split(/\s+/).filter(Boolean).forEach(t => {
      if (/^\d+$/.test(t)) { numberWords(Number(t)).split(' ').forEach(x => out.push(x)); return; }
      const full = VIET_TAT[t] || t;
      out.push(DONG_AM[full] || full);
    });
    return out;
  }
  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let diag = prev[0]; prev[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = prev[j];
        prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
        diag = tmp;
      }
    }
    return prev[b.length];
  }
  // reference: đoạn văn gốc; heard: chuỗi máy nghe; opts.heardWords: [{ w, p }] từ Whisper (p = độ tin cậy 0–1) để đánh dấu "nghe chưa rõ".
  // Mỗi từ gốc có state: 'ok' (khớp), 'near' (gần đúng, sai 1 chữ cái ở từ dài: có thể đọc thiếu đuôi -s/-ed), 'miss' (không nghe ra).
  function readingDiff(reference, heard, opts) {
    const o = opts || {};
    const lowP = o.lowP === undefined ? 0.5 : o.lowP;
    const ref = String(reference || '').split(/\s+/).filter(Boolean);
    const subs = [];
    ref.forEach((w, i) => spokenTokens(w).forEach(t => subs.push({ t, i })));
    let b;
    if (Array.isArray(o.heardWords) && o.heardWords.length) {
      b = [];
      o.heardWords.forEach(hw => spokenTokens(hw.w).forEach(t => b.push({ t, p: typeof hw.p === 'number' ? hw.p : 1, raw: hw.w })));
    } else b = spokenTokens(heard).map(t => ({ t, p: 1, raw: t }));
    const n = subs.length, m = b.length;
    const diem = (x, y) => subs[x].t === b[y].t ? 2 : (subs[x].t.length >= 4 && b[y].t.length >= 4 && editDistance(subs[x].t, b[y].t) === 1 ? 1 : -1);
    const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) {
      const d = diem(x, y);
      dp[x][y] = Math.max(dp[x + 1][y], dp[x][y + 1], d > 0 ? dp[x + 1][y + 1] + d : -1);
    }
    const khop = new Array(n).fill(null);
    for (let x = 0, y = 0; x < n && y < m;) {
      const d = diem(x, y);
      if (d > 0 && dp[x][y] === dp[x + 1][y + 1] + d) { khop[x] = { kieu: d === 2 ? 'ok' : 'near', p: b[y].p, raw: b[y].raw }; x++; y++; }
      else if (dp[x + 1][y] >= dp[x][y + 1]) x++; else y++;
    }
    const words = ref.map((w, i) => {
      const cua = subs.map((s, x) => (s.i === i ? x : -1)).filter(x => x >= 0);
      if (!cua.length) return { w, ok: true, state: 'ok', scored: false };
      const ks = cua.map(x => khop[x]);
      const state = ks.some(k => !k) ? 'miss' : ks.some(k => k.kieu === 'near') ? 'near' : 'ok';
      // Số, $, % và viết tắt kiểu a.m.: Whisper chỉ lưỡng lự cách viết, không phải phát âm, nên không đánh dấu
      const unclear = state !== 'miss' && ks.some(k => k && k.p < lowP && !/\d|[$%]|^[a-z]\.[a-z]\.?[,.!?;:]*$/i.test(k.raw));
      const heardAs = state === 'near' ? ks.filter(k => k && k.kieu === 'near').map(k => k.raw).join(' ') : '';
      return { w, ok: state === 'ok', state, unclear, heard: heardAs, scored: true };
    });
    const scored = words.filter(x => x.scored);
    const good = scored.filter(x => x.state === 'ok').length;
    const near = scored.filter(x => x.state === 'near').length;
    return {
      words: words.map(({ scored: _s, ...rest }) => rest),
      matched: good, near, total: scored.length,
      pct: scored.length ? Math.round((100 * (good + near * 0.5)) / scored.length) : 0,
      // Phía bản chữ máy nghe: số âm tiết/từ đã nghe và số khớp được với đoạn văn
      heardTotal: m, heardMatched: khop.filter(Boolean).length,
    };
  }

  // Bài đọc to: bản chữ gần như không khớp đoạn văn VÀ phần lớn chữ nghe được không có trong đoạn văn thì nhiều khả năng
  // máy không nghe ra bản ghi (micro kém, tiếng nhỏ) hoặc tự bịa chữ, chứ không phải người học đọc sai cả bài.
  // Đọc dở dang (chỉ đọc vài câu đầu) vẫn khớp được phần lớn chữ đã nghe nên không bị coi là "không nghe ra".
  const DOC_TO_KHOP_TOI_THIEU = 25;
  function readingUnheard(passage, transcript) {
    const t = String(transcript || '').trim();
    if (!String(passage || '').trim() || !t) return { unheard: false, pct: null };
    const d = readingDiff(passage, t, {});
    const dungChuNghe = d.heardTotal ? d.heardMatched / d.heardTotal : 0;
    return { unheard: d.pct < DOC_TO_KHOP_TOI_THIEU && dungChuNghe < 0.5, pct: d.pct, dungChuNghe: Math.round(dungChuNghe * 100) };
  }

  // ---- WAV 16-bit PCM mono (gửi bản ghi cho Whisper) ----
  function encodeWav16(samples, sampleRate) {
    const n = samples.length;
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const ghi = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    ghi(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ghi(8, 'WAVE');
    ghi(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    ghi(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const s = Math.max(-1, Math.min(1, samples[i] || 0));
      v.setInt16(44 + i * 2, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
    }
    return new Uint8Array(buf);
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
    colloc_ok: 3, colloc_hint: 2,
    paraphrase_ok: 12, paraphrase_try: 5,
    new_word: 6, new_word_session: 20,
    grammar_q: 4, grammar_done: 20, grammar_spot_ok: 4,
    dsa_easy: 35, dsa_medium: 50, dsa_try: 5,
    kotlin_lesson: 20, kotlin_quiz_ok: 5, kotlin_review: 30, kotlin_exercise: 15, kotlin_project: 50, kotlin_lesson_done: 25, roadmap_milestone: 35, project_mentor: 25,
    cpp_algo_exercise: 15, cpp_algo_project: 50, cpp_algo_lesson_done: 25,
    rn_ok: 3, flow_order: 15, flow_retell: 25,
    speaking: 30, writing_q15: 35, writing_email: 40, writing_essay: 60, mock_test: 100, interview: 50, interview_q: 10, thesis: 40, full_day: 50,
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

  // ---------------- IELTS Academic: Listening & Reading (16/12/2026, giai đoạn 1 của web IELTS) ----------------
  // Đề lấy từ sách Cambridge IELTS người học tự có. Web chỉ lưu đáp án người học gõ, đáp án và dạng câu người học
  // tự nhập từ sách (state.ielts trong data/user, không lên git), rồi quy đổi band, thống kê câu sai và đưa câu sai vào Ôn tập.
  // TOEIC S&W đã thi ngày 16/12/2026: sau ngày này kế hoạch ngày không giao Speaking/Writing TOEIC nữa (trang TOEIC vẫn mở).
  const TOEIC_EXAM_DAY = '2026-12-16';
  // Ngày thi TOEIC dùng cho kế hoạch: trước 16/12 giữ ngày trong Cài đặt (kế hoạch cũ không đổi), từ 16/12 là ngày đã thi
  function toeicExamDate(set, c, today) {
    const s = String((set && set.toeicDate) || (c && c.toeicDate) || TOEIC_EXAM_DAY);
    const k = today || (c && c.today) || dayKey();
    if (!isDay(s)) return TOEIC_EXAM_DAY;
    return k >= TOEIC_EXAM_DAY && s > TOEIC_EXAM_DAY ? TOEIC_EXAM_DAY : s;
  }
  const IELTS_DEFAULT_DATE = '2027-12-31';
  function ieltsExamDate(set, c) {
    const s = String((set && set.ieltsDate) || (c && c.ieltsDate) || IELTS_DEFAULT_DATE);
    return isDay(s) ? s : IELTS_DEFAULT_DATE;
  }
  // Mục tiêu chốt 16/12/2026: L, R 8.0–8.5 và W, S 6.5–7.0. Mốc dưới là mức phải đạt: 8 + 8 + 6.5 + 6.5 = 29 → 7.25 → 7.5 overall.
  const IELTS_TARGET = { listening: 8, reading: 8, writing: 6.5, speaking: 6.5, overall: 7.5 };
  const IELTS_SKILLS = {
    listening: { label: 'Listening', minutes: 30, questions: 40, sections: [['Part 1', 1, 10], ['Part 2', 11, 20], ['Part 3', 21, 30], ['Part 4', 31, 40]] },
    reading: { label: 'Reading', minutes: 60, questions: 40, sections: [['Passage 1', 1, 13], ['Passage 2', 14, 26], ['Passage 3', 27, 40]] },
  };
  // Mốc trung bình của ielts.org (How IELTS is scored): số câu đúng trên 40 thường đạt band 5, 6, 7, 8.
  // Số câu cần thật lệch chút theo từng đề và trang không cho mốc nửa band, nên web chỉ báo band nguyên đã chạm mốc;
  // muốn sát hơn thì nhập band theo bảng quy đổi in trong sách (bookBand).
  const IELTS_BAND_ANCHORS = {
    listening: [[35, 8], [30, 7], [23, 6], [16, 5]],
    reading: [[35, 8], [30, 7], [23, 6], [15, 5]],
  };
  function ieltsBandFromRaw(skill, raw) {
    const r = Math.max(0, Math.round(Number(raw) || 0));
    const hit = (IELTS_BAND_ANCHORS[skill] || IELTS_BAND_ANCHORS.listening).find(a => r >= a[0]);
    return hit ? hit[1] : null;
  }
  function ieltsIsBand(b) {
    if (b === null || b === undefined || b === '') return false;
    const n = Number(b);
    return isFinite(n) && n >= 0 && n <= 9 && Math.round(n * 2) === n * 2;
  }
  function ieltsBandText(b) { return ieltsIsBand(b) ? Number(b).toFixed(1) : '—'; }
  // Overall = trung bình 4 kỹ năng làm tròn tới 0.5 gần nhất; .25 lên nửa band, .75 lên band nguyên (ielts.org)
  function ieltsOverall(bands) {
    const xs = Array.isArray(bands) ? bands : [];
    if (xs.length !== 4 || xs.some(x => !ieltsIsBand(x))) return null;
    const avg = xs.reduce((a, b) => a + Number(b), 0) / 4;
    return Math.round(avg * 2) / 2;
  }
  // Dạng câu theo trang mô tả đề của ielts.org: Listening 6 dạng, Reading Academic 11 dạng
  const IELTS_TYPES = {
    listening: [
      { id: 'form', label: 'Form/note/table/flow-chart/summary completion' },
      { id: 'mcq', label: 'Multiple choice' },
      { id: 'matching', label: 'Matching' },
      { id: 'map', label: 'Plan/map/diagram labelling' },
      { id: 'sentence', label: 'Sentence completion' },
      { id: 'short', label: 'Short-answer questions' },
    ],
    reading: [
      { id: 'tfng', label: 'True/False/Not Given' },
      { id: 'ynng', label: 'Yes/No/Not Given' },
      { id: 'headings', label: 'Matching headings' },
      { id: 'match-info', label: 'Matching information' },
      { id: 'match-features', label: 'Matching features' },
      { id: 'endings', label: 'Matching sentence endings' },
      { id: 'mcq', label: 'Multiple choice' },
      { id: 'sentence', label: 'Sentence completion' },
      { id: 'summary', label: 'Summary/note/table/flow-chart completion' },
      { id: 'diagram', label: 'Diagram label completion' },
      { id: 'short', label: 'Short-answer questions' },
    ],
  };
  // Nguyên nhân sai, người học chọn 1 chạm sau khi chấm
  const IELTS_CAUSES = [
    { id: 'vocab', label: 'Không biết từ' },
    { id: 'paraphrase', label: 'Không nhận ra paraphrase' },
    { id: 'missed', label: 'Nghe sót', skill: 'listening' },
    { id: 'spelling', label: 'Sai chính tả' },
    { id: 'time', label: 'Hết giờ' },
  ];
  function ieltsTypeLabel(skill, id) {
    const t = (IELTS_TYPES[skill] || []).find(x => x.id === id);
    return t ? t.label : (id ? String(id) : 'Chưa ghi dạng');
  }
  function ieltsCausesFor(skill) { return IELTS_CAUSES.filter(x => !x.skill || x.skill === skill); }

  function ieltsNorm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ').trim().replace(/[.,;:!?]+$/, '').trim();
  }
  const IELTS_SHORT = { t: 'true', f: 'false', ng: 'not given', y: 'yes', n: 'no' };
  // Đáp án trong sách: "/" ngăn các đáp án đều đúng, chữ trong ngoặc không bắt buộc: "(the) river/stream"
  function ieltsKeyVariants(key) {
    const out = new Set();
    String(key == null ? '' : key).split('/').forEach(alt => {
      let forms = [alt];
      for (let guard = 0; guard < 4 && forms.some(f => /\([^()]*\)/.test(f)); guard++) {
        const next = [];
        forms.forEach(f => {
          const m = f.match(/\(([^()]*)\)/);
          if (!m) { next.push(f); return; }
          next.push(f.replace(m[0], m[1]));
          next.push(f.replace(m[0], ''));
        });
        forms = next;
      }
      forms.forEach(f => { const v = ieltsNorm(f); if (v) out.add(v); });
    });
    return Array.from(out);
  }
  // Không phân biệt hoa thường; gõ tắt T/F/NG, Y/N/NG chỉ được tính khi đáp án là TRUE/FALSE/NOT GIVEN/YES/NO
  function ieltsAnswerOk(given, key) {
    let g = ieltsNorm(given);
    if (!g) return false;
    const vs = ieltsKeyVariants(key);
    if (IELTS_SHORT[g] && vs.includes(IELTS_SHORT[g])) g = IELTS_SHORT[g];
    return vs.includes(g);
  }
  // Dán đáp án từ sách, mỗi dòng một câu: "1 A", "2. NOT GIVEN", "3) (the) river/stream"; dòng trống bỏ qua
  function ieltsParseKey(text) {
    const key = {};
    const bad = [];
    String(text || '').split(/\r?\n/).forEach(line => {
      const s = line.trim();
      if (!s) return;
      const m = s.match(/^(\d{1,2})\s*[.):\-–]?\s+(.+)$/) || s.match(/^(\d{1,2})[.):\-–](.+)$/);
      const n = m ? Number(m[1]) : 0;
      if (!m || n < 1 || n > 40 || !m[2].trim()) { bad.push(s); return; }
      key[n] = m[2].trim();
    });
    return { key, count: Object.keys(key).length, bad };
  }
  function ieltsKeyText(key) {
    return Object.keys(key || {}).map(Number).filter(n => n >= 1 && n <= 40).sort((a, b) => a - b).map(n => n + ' ' + key[n]).join('\n');
  }
  // Dạng câu theo đoạn: [{ from: 1, to: 6, type: 'tfng' }] → { 1: 'tfng', … }; đoạn sai hoặc dạng lạ thì bỏ
  function ieltsTypesFromRanges(ranges, skill) {
    const ok = new Set((IELTS_TYPES[skill] || []).map(x => x.id));
    const out = {};
    (Array.isArray(ranges) ? ranges : []).forEach(r => {
      const a = Math.round(Number(r && r.from)), b = Math.round(Number(r && r.to));
      if (!r || !ok.has(r.type) || !(a >= 1) || !(b >= a) || b > 40) return;
      for (let n = a; n <= b; n++) out[n] = r.type;
    });
    return out;
  }
  function ieltsRangesFromTypes(types) {
    const nums = Object.keys(types || {}).map(Number).filter(n => n >= 1 && n <= 40).sort((a, b) => a - b);
    const out = [];
    nums.forEach(n => {
      const last = out[out.length - 1];
      if (last && last.type === types[n] && last.to === n - 1) last.to = n;
      else out.push({ from: n, to: n, type: types[n] });
    });
    return out;
  }
  // Chấm: chỉ những câu có trong đáp án; band chỉ khi đủ 40 câu (một đề trọn)
  function ieltsGrade(skill, answers, key, types) {
    const ans = answers || {};
    const k = key || {};
    const ty = types || {};
    const nums = Object.keys(k).map(Number).filter(n => n >= 1 && n <= 40).sort((a, b) => a - b);
    const items = nums.map(n => ({ n, given: String(ans[n] == null ? '' : ans[n]).trim(), key: String(k[n]), ok: ieltsAnswerOk(ans[n], k[n]), type: ty[n] || '' }));
    const raw = items.filter(x => x.ok).length;
    return { raw, total: items.length, band: items.length === 40 ? ieltsBandFromRaw(skill, raw) : null, items };
  }
  function ieltsTestId(skill, name) {
    const slug = stripDiacritics(String(name || '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return (skill === 'reading' ? 'reading' : 'listening') + ':' + (slug || 'de');
  }
  // state.ielts = { tests: { id: { id, skill, name, key, types } }, attempts: [...], review: { 'attemptId#n': srs }, active: lượt đang làm | null }
  function normalizeIelts(raw) {
    const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const a = r.active;
    const active = a && typeof a === 'object' && IELTS_SKILLS[a.skill]
      ? Object.assign({}, a, { answers: obj(a.answers) })
      : null;
    return {
      tests: obj(r.tests),
      attempts: Array.isArray(r.attempts) ? r.attempts.filter(x => x && x.id && IELTS_SKILLS[x.skill]) : [],
      review: obj(r.review),
      active,
    };
  }
  function ieltsAttemptBand(a) {
    if (!a) return null;
    if (ieltsIsBand(a.bookBand)) return Number(a.bookBand);
    return ieltsIsBand(a.band) ? Number(a.band) : null;
  }
  // Lưu một lượt làm (không sửa bản cũ): chấm, ghi câu sai, nhớ đáp án của đề để lần sau khỏi nhập, xóa lượt đang làm
  function ieltsRecordAttempt(ielts, o) {
    const st = normalizeIelts(ielts);
    const opt = o || {};
    const skill = IELTS_SKILLS[opt.skill] ? opt.skill : 'listening';
    const name = String(opt.name || '').trim() || 'Đề không tên';
    const testId = ieltsTestId(skill, name);
    const key = Object.assign({}, opt.key || {});
    const types = Object.assign({}, opt.types || {});
    const g = ieltsGrade(skill, opt.answers, key, types);
    const t = Number(opt.t) || Date.now();
    const att = {
      id: String(opt.id || ('ie' + t.toString(36))),
      t, day: isDay(opt.day) ? opt.day : dayKey(new Date(t)), skill, testId, name,
      seconds: Math.max(0, Math.round(Number(opt.seconds) || 0)),
      answers: Object.assign({}, opt.answers || {}),
      types,
      raw: g.raw, total: g.total, band: g.band,
      bookBand: ieltsIsBand(opt.bookBand) ? Number(opt.bookBand) : null,
      wrong: g.items.filter(x => !x.ok).map(x => ({ n: x.n, given: x.given, key: x.key, type: x.type, cause: '' })),
    };
    const tests = Object.assign({}, st.tests, { [testId]: { id: testId, skill, name, key, types } });
    return { ielts: Object.assign({}, st, { tests, attempts: st.attempts.concat([att]), active: null }), attempt: att };
  }
  // Chọn nguyên nhân cho một câu sai; chọn lại đúng nguyên nhân đang có thì bỏ chọn
  function ieltsSetCause(ielts, attemptId, n, cause) {
    const st = normalizeIelts(ielts);
    const attempts = st.attempts.map(a => {
      if (a.id !== attemptId) return a;
      const wrong = (a.wrong || []).map(w => (w.n === Number(n) ? Object.assign({}, w, { cause: w.cause === cause ? '' : String(cause || '') }) : w));
      return Object.assign({}, a, { wrong });
    });
    return Object.assign({}, st, { attempts });
  }
  // Thống kê: lượt mới nhất mỗi kỹ năng, tỉ lệ sai theo dạng câu (cao trước), số lần theo nguyên nhân
  function ieltsStats(ielts) {
    const st = normalizeIelts(ielts);
    const latest = {};
    const count = { listening: 0, reading: 0 };
    const typeMap = {};
    const causeMap = {};
    st.attempts.forEach(a => {
      count[a.skill]++;
      if (!latest[a.skill] || a.t >= latest[a.skill].t) latest[a.skill] = a;
      const wrongNums = new Set((a.wrong || []).map(w => Number(w.n)));
      const types = a.types || {};
      Object.keys(types).forEach(nk => {
        const id = a.skill + '|' + types[nk];
        const e = typeMap[id] || (typeMap[id] = { skill: a.skill, type: types[nk], label: ieltsTypeLabel(a.skill, types[nk]), total: 0, wrong: 0 });
        e.total++;
        if (wrongNums.has(Number(nk))) e.wrong++;
      });
      (a.wrong || []).forEach(w => { if (w.cause) causeMap[w.cause] = (causeMap[w.cause] || 0) + 1; });
    });
    const byType = Object.values(typeMap).map(e => Object.assign(e, { rate: e.wrong / e.total }))
      .sort((x, y) => y.rate - x.rate || y.wrong - x.wrong || x.label.localeCompare(y.label));
    const byCause = IELTS_CAUSES.map(x => ({ id: x.id, label: x.label, n: causeMap[x.id] || 0 })).filter(x => x.n > 0).sort((x, y) => y.n - x.n);
    return { latest, count, byType, byCause, total: st.attempts.length };
  }
  // Boss IELTS: tiến độ Listening và Reading từ band 4 tới đích (Writing/Speaking chưa có ở giai đoạn 1)
  function ieltsReadiness(ielts) {
    const s = ieltsStats(ielts);
    const bands = { listening: ieltsAttemptBand(s.latest.listening), reading: ieltsAttemptBand(s.latest.reading) };
    const part = sk => (bands[sk] === null ? 0 : Math.max(0, Math.min(1, (bands[sk] - 4) / (IELTS_TARGET[sk] - 4))));
    return { pct: Math.round(50 * (part('listening') + part('reading'))), bands, count: s.count };
  }
  // Kỹ năng nên làm hôm nay: chưa đo thì đo trước (Reading trước); đều có thì kỹ năng còn xa đích hơn, hòa thì kỹ năng làm lâu hơn
  function ieltsNextSkill(ielts) {
    const s = ieltsStats(ielts);
    if (!s.latest.reading) return 'reading';
    if (!s.latest.listening) return 'listening';
    const gap = sk => IELTS_TARGET[sk] - (ieltsAttemptBand(s.latest[sk]) || 0);
    const gl = gap('listening'), gr = gap('reading');
    if (gl !== gr) return gl > gr ? 'listening' : 'reading';
    return s.latest.listening.t <= s.latest.reading.t ? 'listening' : 'reading';
  }
  // Ôn tập: mỗi câu sai là một mục. Mở lại bài trong sách, làm lại câu đó (không xem đáp án) rồi gõ đáp án mới;
  // đúng/sai ghi vào hộp bằng srsRecord. Mục vừa ôn hôm nay không hiện lại trong ngày.
  function ieltsReviewId(attemptId, n) { return String(attemptId) + '#' + Number(n); }
  function ieltsReviewList(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const out = [];
    st.attempts.forEach(a => (a.wrong || []).forEach(w => {
      const id = ieltsReviewId(a.id, w.n);
      const srs = st.review[id] || null;
      if (srs && srs.day === k) return;
      const reason = srs ? srsReviewReason(srs, k) : 'cau-sai';
      if (!reason) return;
      out.push({
        id, attemptId: a.id, n: Number(w.n), skill: a.skill, name: a.name, type: w.type, key: w.key, given: w.given, srs, reason,
        title: a.name + ' · câu ' + w.n,
        sub: IELTS_SKILLS[a.skill].label + ' · ' + ieltsTypeLabel(a.skill, w.type),
        href: '#/ielts/on?id=' + encodeURIComponent(id),
      });
    }));
    return out.sort((x, y) => (x.reason === y.reason ? 0 : x.reason === 'cau-sai' ? -1 : y.reason === 'cau-sai' ? 1 : 0) || srsSort(x, y));
  }
  function ieltsReviewRecord(ielts, id, ok, today) {
    const st = normalizeIelts(ielts);
    return Object.assign({}, st, { review: Object.assign({}, st.review, { [id]: srsRecord(st.review[id], ok ? 5 : 1, today) }) });
  }
  function ieltsReviewBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).review)); }

  // ---------------- Kế hoạch hằng ngày & Bật/tắt track (đợt H, mục 5 & mục 7) ----------------
  // Không bao giờ khóa trang nào theo ngày: mọi trang luôn mở; ngày trong lộ trình chỉ quyết định việc gì được đưa vào kế hoạch hằng ngày.
  const DAILY_TRACKS = [
    { key: 'ielts', label: 'IELTS Academic (Listening & Reading)', slot: 'Một đề Listening hoặc Reading mỗi ngày (tới ngày thi IELTS)', roadmapIds: [] },
    { key: 'toeic', label: 'TOEIC Speaking & Writing (đã thi 16/12/2026)', slot: 'Speaking & Writing (tới ngày thi, đã qua)', roadmapIds: ['toeic'] },
    { key: 'thesis', label: 'Khóa luận tốt nghiệp', slot: 'Phiên tập trung 50 phút (tới hạn nộp)', roadmapIds: ['thesis'] },
    { key: 'grammar', label: 'Ngữ pháp', slot: 'Chủ điểm ngữ pháp hằng ngày', roadmapIds: [] },
    { key: 'interview', label: 'Phòng phỏng vấn', slot: 'Đi làm · luôn sẵn sàng', roadmapIds: [] },
    { key: 'dsa', label: 'DSA nộp code', slot: 'Đi làm · luôn sẵn sàng', roadmapIds: [] },
    { key: 'kotlin', label: 'Xưởng Kotlin & Android', slot: 'Đi làm · bước riêng hằng ngày (1 bài/ngày)', roadmapIds: ['kotlin-android'] },
    { key: 'rn_quiz', label: 'Ôn React Native (trắc nghiệm)', slot: 'Đi làm · vào bước Ôn tập khi có mục đến hạn', roadmapIds: [] },
    { key: 'motorola', label: 'Ôn phỏng vấn Endava C++ (tới 13/12)', slot: 'Đi làm · thêm 3 ngày 11/12–13/12, đứng đầu kế hoạch ngày, tạm tắt TOEIC và khóa luận', roadmapIds: [] },
    { key: 'project_rn', label: 'Project React Native 2', slot: 'Đi làm · từ ngày gợi ý trong lộ trình', roadmapIds: ['rn-project-2'] },
    { key: 'project_kt', label: 'Project Kotlin 1 & 2', slot: 'Đi làm · từ ngày gợi ý trong lộ trình', roadmapIds: ['kotlin-project-1', 'kotlin-project-2'] },
  ];
  const DEFAULT_ENABLED_TRACKS = Object.fromEntries(DAILY_TRACKS.map(t => [t.key, true]));
  const TRACK_ALIASES = {
    'rn-project-2': 'project_rn',
    'kotlin-android': 'kotlin',
    'kotlin-project-1': 'project_kt',
    'kotlin-project-2': 'project_kt',
  };
  function normalizeEnabledTracks(raw) {
    const out = Object.assign({}, DEFAULT_ENABLED_TRACKS);
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach(k => {
      const target = Object.prototype.hasOwnProperty.call(out, k) ? k : TRACK_ALIASES[k];
      if (target) out[target] = raw[k] !== false;
    });
    return out;
  }

  // Giữ export cũ FOCUS_ORDER / FOCUS_QUESTS / enabledFocusKinds / pickFocusKind để không gãy code/test cũ, nhưng đường chạy chính dùng dailyPlan.
  const FOCUS_ORDER = ['grammar', 'interview', 'dsa', 'kotlin', 'project_rn', 'project_kt'];
  const FOCUS_QUESTS = {
    grammar: { id: 'focus', kind: 'grammar', label: 'Ngữ pháp: luyện 1 chủ điểm', target: 1, progress: 0, xp: 35, href: '#/ngu-phap' },
    interview: { id: 'focus', kind: 'interview', label: 'Phỏng vấn: hoàn thành ít nhất 1 câu', target: 1, progress: 0, xp: 40, href: '#/phong-van' },
    dsa: { id: 'focus', kind: 'dsa', label: 'DSA: giải 1 bài', target: 1, progress: 0, xp: 40, href: '#/dsa' },
    kotlin: { id: 'focus', kind: 'kotlin', label: 'Kotlin & Android: học 1 phần trong module', target: 1, progress: 0, xp: 40, href: '#/kotlin' },
    project_rn: { id: 'focus', kind: 'project_rn', label: 'Project React Native 2: xong 1 mốc hoặc hỏi mentor', target: 1, progress: 0, xp: 45, href: '#/lo-trinh/rn-project-2' },
    project_kt: { id: 'focus', kind: 'project_kt', label: 'Project Kotlin: xong 1 mốc hoặc hỏi mentor', target: 1, progress: 0, xp: 45, href: '#/lo-trinh/kotlin-project-1' },
  };
  function enabledFocusKinds(enabledTracks) {
    const en = normalizeEnabledTracks(enabledTracks);
    return FOCUS_ORDER.filter(k => en[k] !== false);
  }
  function pickFocusKind(today, ctx) {
    const c = ctx || {};
    const active = enabledFocusKinds(c.enabledTracks);
    if (!active.length) return null;
    const sp = c.studyPlan || {};
    const counts = {
      grammar: Array.isArray(sp.grammarPriority) ? sp.grammarPriority.length : (Number(c.grammarErrors) || 0),
      interview: Array.isArray(sp.conceptBoost) ? sp.conceptBoost.length : (Number(c.conceptErrors) || 0),
      dsa: Array.isArray(sp.dsaPriority) ? sp.dsaPriority.length : (Number(c.dsaErrors) || 0),
      kotlin: 0,
      project_rn: 0,
      project_kt: 0,
    };
    const dayIdx = diffDays('2026-01-01', today);
    const max = Math.max.apply(null, active.map(k => counts[k] || 0));
    if (max > 0) {
      const tied = active.filter(k => (counts[k] || 0) === max);
      return tied[((dayIdx % tied.length) + tied.length) % tied.length];
    }
    return active[((dayIdx % active.length) + active.length) % active.length];
  }

  const REVIEW_CAP = 80;
  // planV 3: thêm bước Ôn tập (on_tap), Phỏng vấn & DSA thành bước riêng mỗi ngày, Kotlin 2 bài; ngày lưu bản cũ tự nâng cấp và giữ tiến độ.
  // planV 4: số từ mới vừa sức theo thời gian dành cho từ vựng và tỉ lệ nhớ đúng; từ "đã biết" kiểm lại tối đa 30/ngày.
  // planV 5: giai đoạn tập trung ôn phỏng vấn (planFocus) từ kế hoạch phỏng vấn 15 ngày 3/12–17/12.
  const PLAN_V = 5;
  const ON_TAP_CAP = 6;
  const SPEAKING_ORDER = ['s_q12', 's_q34', 's_q57', 's_q810', 's_q11'];
  const SPEAKING_NAMES = {
    s_q12: 'Speaking Q1–2 · Đọc to đoạn văn',
    s_q34: 'Speaking Q3–4 · Mô tả tranh',
    s_q57: 'Speaking Q5–7 · Trả lời câu hỏi',
    s_q810: 'Speaking Q8–10 · Trả lời theo thông tin',
    s_q11: 'Speaking Q11 · Nêu ý kiến',
  };
  const WRITING_ORDER = ['w_q15', 'w_email', 'w_essay'];
  const WRITING_NAMES = {
    w_q15: 'Writing Q1–5 · Viết câu theo tranh',
    w_email: 'Writing Q6–7 · Trả lời email',
    w_essay: 'Writing Q8 · Bài luận nêu ý kiến',
  };
  const WRITING_MINUTES = { w_q15: 8, w_email: 12, w_essay: 30 };
  const JOB_ORDER = ['interview', 'dsa', 'project_rn', 'project_kt'];
  const DEFAULT_TRACK_STARTS = {
    kotlin: '2027-01-01',
    project_rn: '2026-12-26',
    project_kt: '2027-02-01',
  };
  const JOB_ROADMAP_IDS = {
    kotlin: ['kotlin-android'],
    project_rn: ['rn-project-2'],
    project_kt: ['kotlin-project-1', 'kotlin-project-2'],
  };

  function clampNum(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function countToeicAttempts(attempts) {
    const spByKind = { s_q12: 0, s_q34: 0, s_q57: 0, s_q810: 0, s_q11: 0 };
    let spTotal = 0;
    const wrByKind = { w_q15: 0, w_email: 0, w_essay: 0 };
    let wrTotal = 0;
    (Array.isArray(attempts) ? attempts : []).forEach(a => {
      if (!a || !a.kind) return;
      const kind = String(a.kind);
      if (kind.startsWith('s_')) {
        spTotal++;
        if (Object.prototype.hasOwnProperty.call(spByKind, kind)) spByKind[kind]++;
      } else if (kind.startsWith('w_')) {
        wrTotal++;
        if (Object.prototype.hasOwnProperty.call(wrByKind, kind)) wrByKind[kind]++;
      }
    });
    return { spByKind, spTotal, wrByKind, wrTotal };
  }
  function nextSpeakingKind(attempts) {
    const { spByKind } = countToeicAttempts(attempts);
    let best = SPEAKING_ORDER[0];
    SPEAKING_ORDER.forEach(sk => { if (spByKind[sk] < spByKind[best]) best = sk; });
    return best;
  }
  function nextWritingKind(attempts) {
    const { wrByKind } = countToeicAttempts(attempts);
    let best = WRITING_ORDER[0];
    WRITING_ORDER.forEach(wk => { if (wrByKind[wk] < wrByKind[best]) best = wk; });
    return best;
  }
  // Danh sách chủ điểm ngữ pháp cần ôn kế tiếp: bỏ qua những chủ điểm đã luyện hôm nay (last === today).
  function nextGrammarDueList(topics, grammarMap, studyPlan, today) {
    const k = today || dayKey();
    return grammarDueList(topics, grammarMap, studyPlan, k).filter(item => !(item && item.state && item.state.last === k));
  }
  function nextGrammarTopic(topics, grammarMap, studyPlan, today) {
    const list = nextGrammarDueList(topics, grammarMap, studyPlan, today);
    return list.length ? list[0].topic : null;
  }
  // Tính route đích cho các đường dẫn "việc tiếp theo" lúc người dùng bấm.
  function resolveNextRoute(route, ctx) {
    const r = String(route || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)[0] || '';
    const c = ctx || {};
    const state = c.state || {};
    const k = c.today || dayKey();
    if (r === 'ngu-phap' || r === 'grammar') {
      const topics = Array.isArray(c.grammarTopics) ? c.grammarTopics : [];
      const next = nextGrammarTopic(topics, state.grammar || {}, state.studyPlan || c.studyPlan, k);
      return next && next.id ? '#/ngu-phap/' + encodeURIComponent(next.id) : '#/ngu-phap';
    }
    if (r === 'speaking') {
      return '#/toeic/' + nextSpeakingKind(state.attempts);
    }
    if (r === 'writing') {
      return '#/toeic/' + nextWritingKind(state.attempts);
    }
    if (r === 'kotlin') {
      const next = kotlinNextLesson(c.kotlinCurriculum, state.kotlinLab || c.kotlinLab);
      return next && next.id ? '#/kotlin/bai/' + encodeURIComponent(next.id) : '#/kotlin';
    }
    if (r === 'thuat-toan' || r === 'cpp-algo') {
      const next = cppAlgoNextLesson(c.cppAlgoCurriculum, state.cppAlgoLab || c.cppAlgoLab);
      return next && next.id ? '#/thuat-toan/bai/' + encodeURIComponent(next.id) : '#/thuat-toan';
    }
    return '#/';
  }
  // Tính lại dòng detail động cho từng bước mỗi khi vẽ trang Hôm nay (không dùng chữ cố định lúc sáng).
  function planStepDetail(step, today, ctx) {
    if (!step || typeof step !== 'object') return '';
    const k = today || dayKey();
    const c = ctx || {};
    const state = c.state || {};
    const set = c.settings || {};
    const sp = state.studyPlan || c.studyPlan || {};
    const toeicDate = toeicExamDate(set, c, k);
    const toeicDiff = diffDays(k, toeicDate);
    const pastToeic = toeicDiff < 0;
    const daysToToeic = Math.max(1, toeicDiff);

    if (step.kind === 'ielts' || step.id === 'ielts') {
      const sk = ieltsNextSkill(state.ielts);
      const st = ieltsStats(state.ielts);
      const b = ieltsAttemptBand(st.latest[sk]);
      const left = diffDays(k, ieltsExamDate(set, c));
      const why = st.latest[sk]
        ? (b === null ? 'lần trước chưa ra band' : 'lần trước ' + ieltsBandText(b) + ', đích ' + ieltsBandText(IELTS_TARGET[sk]))
        : 'chưa có điểm ' + IELTS_SKILLS[sk].label;
      return 'Gợi ý: ' + IELTS_SKILLS[sk].label + ' (' + why + ') · đề Cambridge, ' + IELTS_SKILLS[sk].minutes + ' phút' + (left >= 0 ? ' · còn ' + left + ' ngày tới thi IELTS' : '');
    }

    if (step.kind === 'grammar' || step.id === 'grammar') {
      const topics = Array.isArray(c.grammarTopics) ? c.grammarTopics : [];
      const hasTopics = topics.length > 0;
      const nextItems = hasTopics ? nextGrammarDueList(topics, state.grammar || {}, sp, k) : [];
      const allDueCount = hasTopics
        ? grammarDueList(topics, state.grammar || {}, sp, k).length
        : Math.max(0, Math.round(Number(c.grammarDueCount) || 0));
      const dueCount = hasTopics ? nextItems.length : allDueCount;
      if (dueCount > 0) {
        let detail = pastToeic
          ? (dueCount + ' chủ điểm cần ôn · duy trì 1 chủ điểm/ngày')
          : (dueCount + ' chủ điểm cần ôn · còn ' + daysToToeic + ' ngày tới thi TOEIC');
        if (nextItems[0] && nextItems[0].topic) {
          detail += ((Number(step.progress) || 0) > 0 ? ' · tiếp theo: ' : ' · bắt đầu: ') + nextItems[0].topic.title;
        }
        return detail;
      }
      if (hasTopics && allDueCount > 0) {
        return 'Đã luyện hết các chủ điểm đến hạn hôm nay · xem danh sách hoặc chơi Sửa lỗi 60 giây';
      }
      return 'Ôn chủ điểm đến hạn Leitner hoặc chơi Sửa lỗi 60 giây';
    }

    if (step.kind === 'speaking' || step.id === 'speaking') {
      const { spTotal } = countToeicAttempts(state.attempts);
      if (step.rerolled && step.suggestedKind && SPEAKING_NAMES[step.suggestedKind]) {
        return 'Gợi ý: ' + SPEAKING_NAMES[step.suggestedKind] + ' (đã đổi dạng · đã làm ' + spTotal + '/30 bài)';
      }
      const bestSp = nextSpeakingKind(state.attempts);
      return 'Gợi ý: ' + SPEAKING_NAMES[bestSp] + ' (đã làm ' + spTotal + '/30 bài)';
    }

    if (step.kind === 'writing' || step.id === 'writing') {
      const { wrTotal } = countToeicAttempts(state.attempts);
      if (step.rerolled && step.suggestedKind && WRITING_NAMES[step.suggestedKind]) {
        return 'Gợi ý: ' + WRITING_NAMES[step.suggestedKind] + ' (đã đổi dạng · đã làm ' + wrTotal + '/20 bài)';
      }
      const bestWr = nextWritingKind(state.attempts);
      return 'Gợi ý: ' + WRITING_NAMES[bestWr] + ' (đã làm ' + wrTotal + '/20 bài)';
    }

    if (step.kind === 'thesis' || step.id === 'thesis') {
      const rawTS = c.thesisSummary !== undefined ? c.thesisSummary : (state.thesisSummary || null);
      const ts = thesisNormalizeSummary(rawTS);
      const maxSess = clampNum(Math.round(Number(set.thesisMaxSessions !== undefined ? set.thesisMaxSessions : c.thesisMaxSessions) || 4), 1, 8);
      if (ts) {
        let detail = 'Sheet: còn ~' + ts.hoursLeft + ' giờ / ' + ts.daysLeft + ' ngày ≈ ' + ts.hoursPerDay + ' giờ/ngày · mức trần ' + maxSess + ' phiên';
        const firstNext = (Array.isArray(c.thesisNext) && c.thesisNext[0])
          || (ts && ts.nextTask)
          || (rawTS && Array.isArray(rawTS.next) && rawTS.next[0])
          || null;
        if (firstNext) {
          const stepPart = [firstNext.stepLabel, firstNext.stepTitle].filter(Boolean).join(' · ');
          const taskText = (firstNext.task && firstNext.task.text) || firstNext.taskText || '';
          const nextStr = taskText ? (stepPart ? stepPart + ': ' + taskText : taskText) : stepPart;
          if (nextStr) detail += ' · Làm tiếp: ' + nextStr;
        }
        return detail;
      }
      return String(step.detail || '');
    }

    if (step.kind === 'on_tap' || step.id === 'on_tap') {
      const rc = planReviewCounts(c, k);
      const parts = planReviewParts(rc);
      return parts.length
        ? 'Đang chờ ôn: ' + parts.join(' · ') + ' · mỗi mục là câu/bài MỚI cùng kiến thức'
        : 'Đã ôn hết các mục đến hạn · làm thêm ở mục Ôn tập của từng phần nếu muốn';
    }

    if (step.id === 'kotlin' || step.kind === 'kotlin') {
      const cur = c.kotlinCurriculum || null;
      const lab = state.kotlinLab || c.kotlinLab || null;
      if (cur && Array.isArray(cur.chapters)) {
        const next = kotlinNextLesson(cur, lab);
        if (next && next.title) return 'Tiếp theo: ' + next.title;
        const ready = kotlinReadyLessons(cur);
        if (ready.length > 0) return 'Đã xong ' + ready.length + '/' + ready.length + ' bài có nội dung · làm project chương hoặc ôn lại';
      }
      return String(step.detail || 'Tiếp theo: mở Xưởng Kotlin để học bài kế tiếp');
    }

    if (step.kind === 'motorola' || step.id === 'motorola') {
      const mPlan = c.motorolaPlan || null;
      if (mPlan && motorolaDayIndex(mPlan, k) >= 0) {
        return motorolaProgressText(motorolaDayStatus(mPlan, k, state));
      }
      return String(step.detail || '');
    }

    return String(step.detail || '');
  }
  // Tự đổi href cố định của kế hoạch planV 2 đã lưu trước đợt L sang route động "việc tiếp theo", giữ nguyên tiến độ.
  function migrateDayPlanRoutes(day) {
    if (!day || !Array.isArray(day.quests)) return { day, changed: false };
    let changed = false;
    const quests = day.quests.map(q => {
      if (!q || typeof q !== 'object') return q;
      let wantHref = null;
      if (q.kind === 'grammar' || q.id === 'grammar') {
        wantHref = '#/ngu-phap/tiep-theo';
      } else if ((q.kind === 'speaking' || q.id === 'speaking') && !q.rerolled) {
        wantHref = '#/speaking/tiep-theo';
      } else if ((q.kind === 'writing' || q.id === 'writing') && !q.rerolled) {
        wantHref = '#/writing/tiep-theo';
      } else if (q.id === 'kotlin' || q.kind === 'kotlin') {
        wantHref = '#/kotlin/tiep-theo';
      }
      if (wantHref && q.href !== wantHref) {
        changed = true;
        return Object.assign({}, q, { href: wantHref });
      }
      return q;
    });
    if (!changed) return { day, changed: false };
    return { day: Object.assign({}, day, { quests }), changed: true };
  }
  function planTrackStart(kind, roadmap) {
    const ids = JOB_ROADMAP_IDS[kind];
    if (!ids) return '';
    const tracks = (roadmap && Array.isArray(roadmap.tracks)) ? roadmap.tracks : [];
    const starts = ids
      .map(id => tracks.find(t => t && t.id === id))
      .map(t => t && typeof t.start === 'string' ? t.start : '')
      .filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s))
      .sort();
    return starts[0] || DEFAULT_TRACK_STARTS[kind] || '';
  }
  function pickKtProjectId(roadmap, doneMap) {
    const tracks = (roadmap && Array.isArray(roadmap.tracks)) ? roadmap.tracks : [];
    const kt1 = tracks.find(t => t && t.id === 'kotlin-project-1');
    const kt2 = tracks.find(t => t && t.id === 'kotlin-project-2');
    if (kt1 && kt2) {
      const p1 = roadmapTrackProgress(kt1, doneMap);
      const p2 = roadmapTrackProgress(kt2, doneMap);
      if (p1.total > 0 && p1.done >= p1.total && p2.done < p2.total) return 'kotlin-project-2';
    }
    return 'kotlin-project-1';
  }
  function eligibleJobKinds(today, ctx) {
    const k = today || dayKey();
    const c = ctx || {};
    const set = c.settings || {};
    const enabled = normalizeEnabledTracks(set.enabledTracks !== undefined ? set.enabledTracks : c.enabledTracks);
    const earlyTracks = Boolean(set.earlyTracks !== undefined ? set.earlyTracks : c.earlyTracks);
    const roadmap = c.roadmap || null;
    return JOB_ORDER.filter(kind => {
      if (enabled[kind] === false) return false;
      if (kind === 'interview' || kind === 'dsa') return true;
      if (earlyTracks) return true;
      const start = planTrackStart(kind, roadmap);
      return !start || k >= start;
    });
  }
  // Bước 'job' xoay vòng chỉ còn các project (Phỏng vấn và DSA đã thành bước riêng mỗi ngày).
  function rotatingJobKinds(today, ctx) {
    return eligibleJobKinds(today, ctx).filter(kind => kind !== 'interview' && kind !== 'dsa');
  }
  // Số mục Ôn tập đang chờ ở Phỏng vấn, DSA, Kotlin, TOEIC, React Native (từ vựng và ngữ pháp đã có bước riêng). Mục vừa làm hôm nay không tính.
  function planReviewCounts(ctx, today) {
    const c = ctx || {};
    const k = today || c.today || dayKey();
    const state = c.state || {};
    const set = c.settings || {};
    const en = normalizeEnabledTracks(set.enabledTracks !== undefined ? set.enabledTracks : c.enabledTracks);
    const toeicDate = toeicExamDate(set, c, k);
    const concepts = state.concepts || {};
    const dsaMap = state.dsa || {};
    const interview = en.interview === false ? 0 : Object.keys(concepts).filter(id => ivCountsAsReview(concepts[id], k)).length;
    const dsa = en.dsa === false ? 0 : Object.keys(dsaMap).filter(id => dsaCountsAsReview(dsaMap[id], k)).length;
    // Đang tập trung ôn phỏng vấn: bước Ôn tập bỏ qua các mục trong focus.onTapSkip ('kotlin', 'rn')
    const fc = en.motorola !== false ? planFocus(c.motorolaPlan, k) : null;
    const skip = x => !!(fc && fc.onTapSkip.includes(x));
    const kotlin = (en.kotlin === false || skip('kotlin')) ? 0 : kotlinReviewList(state.kotlinLab, {}, k).filter(x => !(x.srs && x.srs.day === k)).length;
    const toeic = (en.toeic === false || skip('toeic') || diffDays(k, toeicDate) < 0) ? 0
      : toeicReviewList(state.attempts, null, k).filter(x => (x.type === 'redo' ? dayKey(x.att.t) !== k : !(x.srs && x.srs.day === k))).length;
    const rn = (en.rn_quiz === false || skip('rn')) ? 0 : rnQuizDueCount(state.rnQuiz, k);
    const flows = (set.enabledTracks && set.enabledTracks.flows === false) ? 0 : flowDueCount(state.flows, k);
    const cppAlgo = en.dsa === false ? 0 : cppAlgoReviewList(state.cppAlgoLab, {}, k).filter(x => !(x.srs && x.srs.day === k)).length;
    const ielts = en.ielts === false ? 0 : ieltsReviewList(state.ielts, k).length;   // câu sai IELTS chưa ôn hôm nay
    return { interview, dsa, kotlin, toeic, rn, flows, cppAlgo, ielts, total: interview + dsa + kotlin + toeic + rn + flows + cppAlgo + ielts };
  }
  function planReviewParts(rc) {
    const r = rc || {};
    return [['IELTS', r.ielts], ['Phỏng vấn', r.interview], ['DSA', r.dsa], ['Thuật toán C++', r.cppAlgo], ['Kotlin', r.kotlin], ['TOEIC', r.toeic], ['React Native', r.rn], ['Luồng dự án', r.flows]]
      .filter(x => Number(x[1]) > 0).map(x => x[0] + ' ' + x[1]);
  }
  function buildJobStep(kind, ctx, pool, planDate) {
    const c = ctx || {};
    const state = c.state || {};
    const sp = state.studyPlan || c.studyPlan || {};
    const roadmap = c.roadmap || null;
    const doneMap = (state.roadmap && state.roadmap.done) || {};
    const tracks = (roadmap && Array.isArray(roadmap.tracks)) ? roadmap.tracks : [];
    const jobPool = Array.isArray(pool) && pool.length ? pool.slice() : [kind];
    const meta = planDate ? { jobPool, planDate } : { jobPool };
    if (kind === 'interview') {
      const boostN = Array.isArray(sp.conceptBoost) ? sp.conceptBoost.length : 0;
      return Object.assign({
        id: 'job', kind: 'interview', group: 'job',
        label: 'Phỏng vấn: hoàn thành ít nhất 1 câu',
        detail: boostN ? ('Có ' + boostN + ' thẻ kiến thức cần củng cố từ lỗi gần đây') : 'Luyện 1 phiên ngắn (tính ngay sau câu đầu tiên)',
        target: 1, progress: 0, xp: 40, href: '#/phong-van', unit: 'câu', minutes: 15,
      }, meta);
    }
    if (kind === 'dsa') {
      const dsaN = Array.isArray(sp.dsaPriority) ? sp.dsaPriority.length : 0;
      return Object.assign({
        id: 'job', kind: 'dsa', group: 'job',
        label: 'DSA: giải 1 bài',
        detail: dsaN ? ('Có ' + dsaN + ' bài cần củng cố từ review gần đây') : 'Chọn 1 bài Easy/Medium và nộp đạt Accepted',
        target: 1, progress: 0, xp: 40, href: '#/dsa', unit: 'bài', minutes: 30,
      }, meta);
    }
    if (kind === 'kotlin') {
      const ktTrack = tracks.find(t => t && t.id === 'kotlin-android');
      const nextMod = ktTrack ? roadmapTrackProgress(ktTrack, doneMap).nextItem : null;
      return Object.assign({
        id: 'job', kind: 'kotlin', group: 'job',
        label: 'Kotlin & Android: học 1 phần trong module',
        detail: nextMod ? ('Tiếp theo: ' + nextMod.title) : 'Đối thoại AI, đoán kết quả code hoặc bài tập viết code',
        target: 1, progress: 0, xp: 40, href: '#/kotlin', unit: 'phần', minutes: 20,
      }, meta);
    }
    if (kind === 'project_rn') {
      const rnTrack = tracks.find(t => t && t.id === 'rn-project-2');
      const nextMs = rnTrack ? roadmapTrackProgress(rnTrack, doneMap).nextItem : null;
      return Object.assign({
        id: 'job', kind: 'project_rn', group: 'job',
        label: 'Project React Native 2: xong 1 mốc hoặc hỏi mentor',
        detail: nextMs ? ('Mốc tiếp theo: ' + nextMs.title) : 'Hoàn thành 1 mốc hoặc nhờ Mentor xem code',
        target: 1, progress: 0, xp: 45, href: '#/lo-trinh/rn-project-2', unit: 'mốc', minutes: 40, projectId: 'rn-project-2',
      }, meta);
    }
    const projId = pickKtProjectId(roadmap, doneMap);
    const ktProj = tracks.find(t => t && t.id === projId);
    const nextKt = ktProj ? roadmapTrackProgress(ktProj, doneMap).nextItem : null;
    return Object.assign({
      id: 'job', kind: 'project_kt', group: 'job',
      label: (projId === 'kotlin-project-2' ? 'Project Kotlin 2' : 'Project Kotlin 1') + ': xong 1 mốc hoặc hỏi mentor',
      detail: nextKt ? ('Mốc tiếp theo: ' + nextKt.title) : 'Hoàn thành 1 mốc hoặc nhờ Mentor xem code',
      target: 1, progress: 0, xp: 45, href: '#/lo-trinh/' + projId, unit: 'mốc', minutes: 40, projectId: projId,
    }, meta);
  }

  // ---------------- Số từ mới mỗi ngày vừa sức ----------------
  // Số từ mới = thời gian dành cho từ vựng ÷ (công học lần đầu + công ôn lại cho tới khi qua hộp 5).
  // Căn cứ: Anki Manual (học đều 20 thẻ mới/ngày ≈ 200 lượt ôn/ngày, ôn dồn thì giảm thẻ mới),
  // Nakata & Webb 2016 (giãn cách quyết định, không phải cỡ lô), Nation 1980 (học lần đầu nhanh, tốn công ở phần ôn).
  const VOCAB_MIN_DEFAULT = 30;
  const NEW_WORD_MIN = 1.2;        // luồng Học từ mới 4 bước
  const REVIEWS_PER_MIN = 6;       // khoảng 10 giây mỗi lượt ôn
  const KNOWN_CHECK_CAP = 30;      // mỗi ngày kiểm lại tối đa 30 từ "Đã biết rồi"
  const RECALL_DAYS = 14, RECALL_MIN_N = 30, RECALL_DEFAULT = 0.8;
  function addRecallTally(tally, ok) {
    const t = tally && typeof tally === 'object' ? tally : {};
    return { n: (Number(t.n) || 0) + 1, ok: (Number(t.ok) || 0) + (ok ? 1 : 0) };
  }
  // Tỉ lệ nhớ đúng của từ đang học: 14 ngày gần nhất (đủ 30 lượt) → cả sổ từ (đủ 30 lượt) → tạm 0,8. Không tính lượt kiểm từ đã biết.
  function recallRate(state, vocab, today) {
    const k = today || dayKey();
    const days = (state && state.days) || {};
    let n = 0, ok = 0;
    for (let i = 0; i < RECALL_DAYS; i++) {
      const d = days[addDays(k, -i)];
      const rv = d && d.rv;
      if (rv) { n += Math.max(0, Number(rv.n) || 0); ok += Math.max(0, Number(rv.ok) || 0); }
    }
    if (n >= RECALL_MIN_N) return { p: Math.min(1, ok / n), n, src: 'days' };
    let vn = 0, vok = 0;
    (Array.isArray(vocab) ? vocab : []).forEach(w => {
      if (!w || isNewWord(w) || isKnownWord(w)) return;
      vn += Math.max(0, Number(w.n) || 0);
      vok += Math.max(0, Number(w.ok) || 0);
    });
    if (vn >= RECALL_MIN_N) return { p: Math.min(1, vok / vn), n: vn, src: 'vocab' };
    return { p: RECALL_DEFAULT, n: n + vn, src: 'default' };
  }
  // Sai thì về hộp 1, nên số lượt ôn kỳ vọng = số lượt để đúng 5 lần liên tiếp (hộp 1 → qua hộp 5).
  function expectedReviews(p) {
    const q = clampNum(Number(p) || 0, 0.5, 0.97);
    const p5 = Math.pow(q, 5);
    return (1 - p5) / ((1 - q) * p5);
  }
  function vocabBudgetPlan(o) {
    const opt = o || {};
    const minutes = clampNum(Math.round(Number(opt.minutes) || VOCAB_MIN_DEFAULT), 10, 120);
    const cap = clampNum(Math.round(Number(opt.cap) || 10), 1, 50);
    const rawP = opt.recall == null || !Number.isFinite(Number(opt.recall)) ? RECALL_DEFAULT : Number(opt.recall);
    const p = clampNum(rawP, 0.5, 0.97);
    const expReviews = expectedReviews(p);
    const perWordMin = NEW_WORD_MIN + expReviews / REVIEWS_PER_MIN;
    const steady = Math.max(1, Math.round(minutes / perWordMin));
    const learnDue = Math.max(0, Math.round(Number(opt.learnDue) || 0));
    const knownDue = Math.max(0, Math.round(Number(opt.knownDue) || 0));
    const reviewTarget = Math.min(learnDue, minutes * REVIEWS_PER_MIN);   // ôn được dùng hết thời gian dành cho từ vựng
    const knownTarget = Math.min(knownDue, KNOWN_CHECK_CAP);              // không tính vào thời gian, không chặn từ mới
    const reviewMinutes = reviewTarget / REVIEWS_PER_MIN;
    const roomWords = Math.max(0, Math.floor((minutes - reviewMinutes) / NEW_WORD_MIN + 1e-9));
    const newTarget = Math.max(0, Math.min(steady, cap, roomWords));
    let limitedBy = 'steady';
    if (newTarget === 0) limitedBy = 'full';
    else if (roomWords < Math.min(steady, cap)) limitedBy = 'room';
    else if (cap < steady) limitedBy = 'cap';
    const pending = opt.pending == null ? null : Math.max(0, Math.round(Number(opt.pending) || 0));
    const weeksToFinish = pending ? Math.ceil(pending / Math.min(steady, cap) / 7) : 0;
    return { minutes, cap, p, expReviews, perWordMin, steady, learnDue, knownDue, reviewTarget, knownTarget, reviewMinutes, newTarget, limitedBy, pending, weeksToFinish };
  }
  function vocabPlanFor(ctx, today) {
    const c = ctx || {};
    const k = today || c.today || dayKey();
    const set = c.settings || {};
    const pick = (key, def) => (set[key] !== undefined ? set[key] : (c[key] !== undefined ? c[key] : def));
    const vocab = Array.isArray(c.vocab) ? c.vocab : null;
    const split = vocab ? dueSplit(vocab, k) : { learn: Math.max(0, Math.round(Number(c.dueCount) || 0)), known: 0 };
    const rec = recallRate(c.state || {}, vocab, k);
    const vb = vocabBudgetPlan({
      minutes: pick('vocabMinutes', VOCAB_MIN_DEFAULT),
      cap: pick('dailyNewWords', 10),
      recall: rec.p,
      learnDue: split.learn,
      knownDue: split.known,
      pending: vocab ? vocab.filter(isPendingNewWord).length : null,
    });
    return Object.assign(vb, { recallSrc: rec.src, recallN: rec.n });
  }
  function newWordsDetail(vb) {
    const pct = Math.round(vb.p * 100);
    let d = (vb.recallSrc === 'default' ? 'Chưa đủ lượt ôn để đo, tạm tính nhớ đúng ' + pct + '%' : 'Nhớ đúng ' + pct + '%')
      + ' → mỗi từ cần khoảng ' + Math.round(vb.expReviews) + ' lượt ôn · ' + vb.minutes + ' phút đủ cho ' + vb.steady + ' từ/ngày';
    if (vb.limitedBy === 'cap') d += ' (tối đa ' + vb.cap + ' theo Cài đặt)';
    if (vb.limitedBy === 'room') d += ' · hôm nay ôn chiếm ' + Math.round(vb.reviewMinutes) + ' phút nên còn chỗ cho ' + vb.newTarget + ' từ';
    if (vb.pending) d += ' · ' + vb.pending + ' từ chờ học, hết trong khoảng ' + vb.weeksToFinish + ' tuần';
    return d;
  }

  // Kế hoạch hôm nay: trả về mảng các bước theo đúng thứ tự nên làm, tính theo khối lượng kiến thức còn lại.
  function dailyPlan(today, ctx) {
    const k = today || dayKey();
    const c = ctx || {};
    const state = c.state || {};
    const set = c.settings || {};
    const sp = state.studyPlan || c.studyPlan || {};
    const enabled = normalizeEnabledTracks(set.enabledTracks !== undefined ? set.enabledTracks : c.enabledTracks);
    const toeicDate = toeicExamDate(set, c, k);
    const thesisDate = String(set.thesisDate || c.thesisDate || '2026-12-31');
    const thesisTargetHours = Math.max(1, Number(set.thesisTargetHours !== undefined ? set.thesisTargetHours : c.thesisTargetHours) || 40);
    const thesisMaxSessions = clampNum(Math.round(Number(set.thesisMaxSessions !== undefined ? set.thesisMaxSessions : c.thesisMaxSessions) || 4), 1, 8);
    // Giai đoạn tập trung ôn phỏng vấn (chỉ khi track phỏng vấn theo kế hoạch đang bật)
    const focus = enabled.motorola !== false ? planFocus(c.motorolaPlan, k) : null;
    const paused = id => !!(focus && focus.pause.includes(id));
    const focusEnd = focus ? focus.end.slice(8, 10) + '/' + focus.end.slice(5, 7) : '';
    // vocabTech: bước ôn chỉ đếm từ Phỏng vấn IT đến hạn (từ TOEIC tạm để đó tới hết đợt)
    const techFocus = !!(focus && focus.vocabTech);
    const vb = techFocus && Array.isArray(c.vocab)
      ? vocabPlanFor(Object.assign({}, c, { vocab: c.vocab.filter(isTechWord) }), k)
      : vocabPlanFor(c, k);

    const toeicDiff = diffDays(k, toeicDate);
    const pastToeic = toeicDiff < 0;
    const daysToToeic = Math.max(1, toeicDiff);

    const thesisDiff = diffDays(k, thesisDate);
    const pastThesis = thesisDiff < 0;
    const daysToThesis = Math.max(1, thesisDiff);

    const steps = [];

    // 1. Ôn từ đến hạn: từ đang học dùng tối đa hết thời gian dành cho từ vựng, cộng tối đa 30 từ "đã biết" chờ kiểm.
    const revTotal = vb.reviewTarget + vb.knownTarget;
    if (revTotal > 0) {
      const parts = [];
      if (vb.learnDue > vb.reviewTarget) parts.push(vb.reviewTarget + ' của ' + vb.learnDue + ' từ đang học đến hạn, phần còn lại dời sang mai');
      else if (vb.learnDue > 0) parts.push('Ôn hết ' + vb.learnDue + ' từ đang học đến hạn');
      if (vb.knownTarget > 0) {
        let ks = 'kiểm lại ' + vb.knownTarget + ' từ đã biết';
        if (vb.knownDue > vb.knownTarget) ks += ' (còn ' + (vb.knownDue - vb.knownTarget) + ' từ, mỗi ngày tối đa ' + KNOWN_CHECK_CAP + ')';
        parts.push(parts.length ? ks : 'Hôm nay ' + ks);
      }
      if (techFocus) parts.push('chỉ từ Phỏng vấn IT, từ TOEIC tạm để tới sau ' + focusEnd);
      else if (paused('new')) parts.push('tạm ngưng học từ mới tới ' + focusEnd + ' để tập trung ôn phỏng vấn');
      else if (vb.newTarget === 0) parts.push('ôn đã chiếm hết ' + vb.minutes + ' phút dành cho từ vựng nên hôm nay chưa học từ mới');
      steps.push({
        id: 'review',
        kind: 'vocab',
        group: techFocus ? 'job' : 'toeic',
        label: 'Ôn ' + revTotal + (techFocus ? ' từ IT đến hạn' : ' từ đến hạn'),
        detail: parts.join(' · '),
        target: revTotal,
        progress: 0,
        xp: clampNum(20 + Math.round((revTotal / REVIEW_CAP) * 40), 20, 60),
        href: techFocus ? '#/tu-vung/lat-the?scope=tech' : '#/tu-vung/lat-the', // "Làm bước tiếp theo" vào thẳng bài ôn, không dừng ở trang Từ vựng
        unit: 'từ',
        minutes: Math.max(1, Math.round(revTotal / REVIEWS_PER_MIN)),
      });
    }

    // 2a. Đợt tập trung vocabTech: học hết từ Phỏng vấn IT chờ học, chia đều cho số ngày còn lại của kế hoạch (không theo ngân sách phút),
    // nhưng không quá focus.techNewMax từ một ngày (từ chưa học hết để lại sau đợt).
    // Đợt có thể bắt đầu sớm hơn ngày 1 của kế hoạch (tối 6/12 chỉ ôn): trước ngày 1 chưa giao học từ mới.
    const planStart = c.motorolaPlan && isDay(c.motorolaPlan.start) ? c.motorolaPlan.start : (focus ? focus.start : k);
    if (techFocus && !paused('new') && k >= planStart) {
      const pendingIt = focusTechPending(c.vocab, focus).length;
      const daysLeft = Math.max(1, diffDays(k, focus.end) + 1);
      const even = Math.ceil(pendingIt / daysLeft);
      const target = focus.techNewMax > 0 ? Math.min(even, focus.techNewMax) : even;
      if (target > 0) {
        steps.push({
          id: 'new',
          kind: 'vocab_new',
          group: 'job',
          label: 'Học ' + target + ' từ IT mới',
          detail: pendingIt + ' từ Phỏng vấn IT chờ học' + (focus.itSkipAlbums.length ? ' (không tính album DSA chỉ học khi chọn riêng)' : '') +
            (target < even ? ', mỗi ngày tối đa ' + target + ' từ để dành sức cho câu phỏng vấn' : ', chia đều ' + daysLeft + ' ngày tới hết ' + focusEnd),
          target,
          progress: 0,
          xp: clampNum(Math.round(15 + target * 2.5), 25, 55),
          href: '#/tu-vung/hoc-moi?album=' + encodeURIComponent(TECH_ALBUM_KEY),
          unit: 'từ',
          minutes: Math.max(1, Math.round(NEW_WORD_MIN * target)),
        });
      }
    }

    // 2. Học từ mới: số từ vừa sức theo thời gian và tỉ lệ nhớ đúng (vocabBudgetPlan); ôn chiếm hết thời gian thì bỏ bước.
    if (!techFocus && vb.newTarget > 0 && !paused('new')) {
      const target = vb.newTarget;
      steps.push({
        id: 'new',
        kind: 'vocab_new',
        group: 'toeic',
        label: 'Học ' + target + ' từ mới',
        detail: newWordsDetail(vb),
        target,
        progress: 0,
        xp: clampNum(Math.round(15 + target * 2.5), 25, 55),
        href: '#/tu-vung/hoc-moi',
        unit: 'từ',
        minutes: Math.max(1, Math.round(NEW_WORD_MIN * target)),
      });
    }

    // 3. Ngữ pháp: tính theo số chủ điểm cần ôn chia số ngày còn tới toeicDate (kẹp 1..3; qua ngày thi hoặc hết tồn thì 1).
    if (enabled.grammar !== false && !paused('grammar')) {
      const topics = Array.isArray(c.grammarTopics) ? c.grammarTopics : [];
      const gNextItems = topics.length ? nextGrammarDueList(topics, state.grammar || {}, sp, k) : [];
      const gDueCount = topics.length
        ? gNextItems.length
        : Math.max(0, Math.round(Number(c.grammarDueCount) || 0));
      // Trước ngày thi: ít nhất 2 chủ điểm khi còn từ 2 chủ điểm cần ôn.
      const target = (pastToeic || gDueCount <= 0) ? 1 : clampNum(Math.ceil(gDueCount / daysToToeic), Math.min(2, gDueCount), 3);
      const gStep = {
        id: 'grammar',
        kind: 'grammar',
        group: 'toeic',
        label: 'Ngữ pháp: luyện ' + target + ' chủ điểm',
        detail: '',
        target,
        progress: 0,
        xp: clampNum(25 + target * 10, 30, 55),
        href: '#/ngu-phap/tiep-theo',
        unit: 'chủ điểm',
        minutes: target * 8,
      };
      gStep.detail = planStepDetail(gStep, k, c);
      steps.push(gStep);
    }

    // 4. IELTS: mỗi ngày 1 đề Listening hoặc Reading trong sách Cambridge, tới ngày thi IELTS (track 'ielts').
    // Thời gian theo kỹ năng gợi ý: giờ làm bài cộng khoảng 10 phút nhập đáp án và xem câu sai.
    if (enabled.ielts !== false && diffDays(k, ieltsExamDate(set, c)) >= 0) {
      const ieSkill = ieltsNextSkill(state.ielts);
      const ieStep = {
        id: 'ielts',
        kind: 'ielts',
        group: 'toeic',
        label: 'IELTS: làm 1 đề Listening hoặc Reading',
        detail: '',
        target: 1,
        progress: 0,
        xp: 50,
        href: '#/ielts/tiep-theo',
        suggestedKind: ieSkill,
        unit: 'đề',
        minutes: IELTS_SKILLS[ieSkill].minutes + 10,
      };
      ieStep.detail = planStepDetail(ieStep, k, c);
      steps.push(ieStep);
    }

    // 4 & 5. Speaking và Writing (chỉ khi track 'toeic' đang bật và chưa qua toeicDate; từ ngày thi 16/12/2026 thì thôi giao).
    const attempts = Array.isArray(state.attempts) ? state.attempts : [];
    if (enabled.toeic !== false && !pastToeic && k < TOEIC_EXAM_DAY && !(focus && focus.toeicOff)) {
      const { spTotal, wrTotal } = countToeicAttempts(attempts);

      // Giai đoạn tập trung phỏng vấn: mỗi ngày 1 bài, ngày chẵn Speaking, ngày lẻ Writing (tính từ ngày bắt đầu)
      const oneKind = focus && focus.toeicOne ? (diffDays(focus.start, k) % 2 === 0 ? 'speaking' : 'writing') : '';
      const spTarget = oneKind ? 1 : clampNum(Math.ceil(Math.max(0, 30 - spTotal) / daysToToeic), 2, 3);
      const bestSp = nextSpeakingKind(attempts);
      const spStep = {
        id: 'speaking',
        kind: 'speaking',
        group: 'toeic',
        label: 'Speaking: làm ' + spTarget + ' bài',
        detail: '',
        target: spTarget,
        progress: 0,
        xp: clampNum(15 + spTarget * 15, 30, 60),
        href: '#/speaking/tiep-theo',
        suggestedKind: bestSp,
        unit: 'bài',
        minutes: spTarget * 8,
      };
      spStep.detail = planStepDetail(spStep, k, c);
      if (oneKind !== 'writing') steps.push(spStep);

      const wrTarget = oneKind ? 1 : clampNum(Math.ceil(Math.max(0, 20 - wrTotal) / daysToToeic), 1, 2);
      const bestWr = nextWritingKind(attempts);
      const wrStep = {
        id: 'writing',
        kind: 'writing',
        group: 'toeic',
        label: 'Writing: làm ' + wrTarget + ' bài',
        detail: '',
        target: wrTarget,
        progress: 0,
        xp: clampNum(25 + wrTarget * 15, 35, 60),
        href: '#/writing/tiep-theo',
        suggestedKind: bestWr,
        unit: 'bài',
        minutes: wrTarget * (WRITING_MINUTES[bestWr] || 12),
      };
      wrStep.detail = planStepDetail(wrStep, k, c);
      if (oneKind !== 'speaking') steps.push(wrStep);
    }

    // 5b. Ôn tập: câu/bài MỚI cùng kiến thức cho các mục cũ đến hạn hoặc còn yếu (Phỏng vấn, DSA, Kotlin, TOEIC).
    const rc = planReviewCounts(c, k);
    if (rc.total > 0) {
      const target = Math.min(rc.total, ON_TAP_CAP);
      const otStep = {
        id: 'on_tap',
        kind: 'on_tap',
        group: 'review',
        label: 'Ôn tập: làm ' + target + ' mục cũ bằng câu/bài mới',
        detail: '',
        target,
        progress: 0,
        xp: clampNum(20 + target * 6, 25, 60),
        href: '#/on-tap/tiep-theo',
        unit: 'mục',
        minutes: target * 6,
      };
      otStep.detail = planStepDetail(otStep, k, c);
      steps.push(otStep);
    }

    // 6. Khóa luận: ưu tiên ước tính theo sheet (thesisSummary), không có dữ liệu sheet thì dùng thesisTargetHours.
    if (enabled.thesis !== false && !pastThesis && !(focus && focus.thesisOff)) {
      const rawTS = c.thesisSummary !== undefined ? c.thesisSummary : (state.thesisSummary || null);
      const ts = thesisNormalizeSummary(rawTS);
      if (ts) {
        if (ts.hoursLeft > 0) {
          const target = clampNum(Math.ceil((ts.hoursPerDay * 60) / 50), 1, focus ? Math.min(thesisMaxSessions, focus.thesisMax) : thesisMaxSessions);
          const tStep = {
            id: 'thesis',
            kind: 'thesis',
            group: 'thesis',
            label: 'Khóa luận: ' + target + ' phiên tập trung 50 phút',
            detail: '',
            target,
            progress: 0,
            xp: clampNum(20 + target * 15, 30, 80),
            href: '#/khoa-luan',
            unit: 'phiên',
            minutes: target * 50,
          };
          tStep.detail = planStepDetail(tStep, k, c);
          steps.push(tStep);
        }
      } else {
        const thesisList = Array.isArray(state.thesis) ? state.thesis : [];
        const doneMin = thesisList.reduce((sum, x) => sum + (Number(x && x.min) || 0), 0);
        const remainMin = thesisTargetHours * 60 - doneMin;
        if (remainMin > 0) {
          const target = clampNum(Math.ceil(remainMin / (50 * daysToThesis)), 1, focus ? Math.min(thesisMaxSessions, focus.thesisMax) : thesisMaxSessions);
          const doneHrs = Math.round((doneMin / 60) * 10) / 10;
          steps.push({
            id: 'thesis',
            kind: 'thesis',
            group: 'thesis',
            label: 'Khóa luận: ' + target + ' phiên tập trung 50 phút',
            detail: 'Đã làm ' + doneHrs + '/' + thesisTargetHours + ' giờ · còn ' + daysToThesis + ' ngày',
            target,
            progress: 0,
            xp: clampNum(20 + target * 15, 30, 80),
            href: '#/khoa-luan',
            unit: 'phiên',
            minutes: target * 50,
          });
        }
      }
    }

    // 6a. Ôn phỏng vấn Motorola (14 ngày): bật theo track 'motorola' và chỉ hiện khi hôm nay nằm trong 14 ngày của kế hoạch.
    const motorolaPlan = c.motorolaPlan || null;
    if (enabled.motorola !== false && motorolaPlan && motorolaDayIndex(motorolaPlan, k) >= 0) {
      const mStep = buildMotorolaStep(motorolaPlan, k, state);
      if (mStep && focus) steps.unshift(mStep);   // đang tập trung ôn phỏng vấn: bước phỏng vấn làm đầu tiên
      else if (mStep) steps.push(mStep);
    }

    // 6b. Xưởng Kotlin: bước riêng luôn có (không chờ ngày gợi ý của lộ trình), trừ khi tắt track Kotlin trong Cài đặt.
    if (enabled.kotlin !== false && !paused('kotlin')) {
      const ktStep = {
        id: 'kotlin',
        kind: 'kotlin',
        group: 'job',
        label: 'Kotlin: học 2 bài',
        detail: '',
        target: 2,
        progress: 0,
        xp: 60,
        href: '#/kotlin/tiep-theo',
        unit: 'bài',
        minutes: 40,
      };
      ktStep.detail = planStepDetail(ktStep, k, c);
      steps.push(ktStep);
    }

    // 7. Phỏng vấn và DSA: bước riêng mỗi ngày (câu/bài ôn lại tính vào bước Ôn tập, không tính ở đây).
    if (enabled.interview !== false && !paused('job-iv')) {
      const boostN = Array.isArray(sp.conceptBoost) ? sp.conceptBoost.length : 0;
      steps.push({
        id: 'job-iv', kind: 'interview', group: 'job',
        label: 'Phỏng vấn: trả lời 3 câu mới',
        detail: boostN ? ('Có ' + boostN + ' thẻ kiến thức cần củng cố từ lỗi gần đây') : 'Mỗi câu xong lượt hỏi đáp được tính ngay · có thể chọn Trộn chủ đề',
        target: 3, progress: 0, xp: 45, href: '#/phong-van', unit: 'câu', minutes: 20,
      });
    }
    if (enabled.dsa !== false && !paused('job-dsa')) {
      const dsaN = Array.isArray(sp.dsaPriority) ? sp.dsaPriority.length : 0;
      steps.push({
        id: 'job-dsa', kind: 'dsa', group: 'job',
        label: 'DSA: giải 1 bài',
        detail: dsaN ? ('Có ' + dsaN + ' bài cần củng cố từ review gần đây') : 'Chọn 1 bài Easy/Medium và nộp đạt Accepted',
        target: 1, progress: 0, xp: 40, href: '#/dsa', unit: 'bài', minutes: 30,
      });
    }

    // 8. Project xoay vòng theo ngày (chỉ khi tới ngày gợi ý của lộ trình hoặc bật "mở sớm").
    const pool = paused('project') ? [] : rotatingJobKinds(k, c);
    if (pool.length) {
      const dayIdx = diffDays('2026-01-01', k);
      const chosen = pool[((dayIdx % pool.length) + pool.length) % pool.length];
      steps.push(buildJobStep(chosen, c, pool, k));
    }

    return steps;
  }

  function planSummary(steps) {
    const list = Array.isArray(steps) ? steps : [];
    let doneSteps = 0;
    let studyMinutes = 0;
    let thesisSessions = 0;
    let thesisMinutes = 0;
    let nextStep = null;
    list.forEach(s => {
      if (!s) return;
      if (s.done) doneSteps++;
      else if (!nextStep) nextStep = s;
      if (s.group === 'thesis' || s.kind === 'thesis') {
        thesisSessions += Number(s.target) || 0;
        thesisMinutes += Number(s.minutes) || ((Number(s.target) || 0) * 50);
      } else {
        studyMinutes += Number(s.minutes) || 0;
      }
    });
    return {
      totalSteps: list.length,
      doneSteps,
      remainingSteps: list.length - doneSteps,
      studyMinutes,
      thesisSessions,
      thesisMinutes,
      nextStep,
      allDone: list.length > 0 && doneSteps >= list.length,
    };
  }

  function makeQuests(today, ctx) {
    return dailyPlan(today, ctx);
  }

  function lightStepLabel(q, newTarget) {
    const base = String(q.label || '').replace(/\s*\(bản nhẹ\)\s*$/i, '').trim();
    if (q.kind === 'vocab') return 'Ôn ' + newTarget + ' từ đến hạn (bản nhẹ)';
    if (q.kind === 'vocab_new') return 'Học ' + newTarget + ' từ mới (bản nhẹ)';
    if (q.kind === 'grammar') return 'Ngữ pháp: luyện ' + newTarget + ' chủ điểm (bản nhẹ)';
    if (q.kind === 'thesis') return 'Khóa luận: ' + newTarget + ' phiên tập trung 50 phút (bản nhẹ)';
    if (q.kind === 'kotlin') return 'Kotlin: học ' + newTarget + ' bài (bản nhẹ)';
    if (q.kind === 'interview') return 'Phỏng vấn: trả lời ' + newTarget + ' câu mới (bản nhẹ)';
    if (q.kind === 'on_tap') return 'Ôn tập: làm ' + newTarget + ' mục cũ bằng câu/bài mới (bản nhẹ)';
    return base + ' (bản nhẹ)';
  }
  function lightStepMinutes(q, newTarget) {
    if (q.kind === 'vocab') return Math.max(1, Math.round(newTarget / 6));
    if (q.kind === 'vocab_new') return Math.max(1, Math.round(1.2 * newTarget));
    if (q.kind === 'grammar') return newTarget * 8;
    if (q.kind === 'thesis') return newTarget * 50;
    const oldT = Math.max(1, Number(q.target) || 1);
    return Math.max(1, Math.round((Number(q.minutes) || 10) * (newTarget / oldT)));
  }

  // Đổi việc (1 lần/ngày):
  // - bước 'job' đổi sang loại Đi làm hợp lệ kế tiếp;
  // - bước 'speaking' hoặc 'writing' đổi dạng bài gợi ý;
  // - các bước khác thành "bản nhẹ" (target giảm một nửa, tối thiểu 1, label thêm "(bản nhẹ)").
  function rerollQuest(day, questId, ctxOrEnabled) {
    if (!day || day.rerolled || !Array.isArray(day.quests)) return day;
    let ctx = null;
    if (ctxOrEnabled && typeof ctxOrEnabled === 'object') {
      const hasCtxKey = ['settings', 'roadmap', 'state', 'vocab', 'today', 'earlyTracks', 'enabledTracks', 'grammarTopics', 'thesisSummary', 'thesisNext', 'kotlinCurriculum', 'kotlinLab', 'cppAlgoCurriculum', 'cppAlgoLab', 'motorolaPlan'].some(k => Object.prototype.hasOwnProperty.call(ctxOrEnabled, k));
      ctx = hasCtxKey ? ctxOrEnabled : { enabledTracks: ctxOrEnabled };
    }
    let changed = false;
    const quests = day.quests.map(q => {
      if (!q || q.id !== questId || q.done || q.kind === 'motorola') return q;
      changed = true;
      if (q.id === 'job') {
        const refDay = (ctx && ctx.today) || day.date || q.planDate || dayKey();
        // Ngày đã có bước Phỏng vấn/DSA riêng thì chỉ đổi giữa các project để khỏi trùng loại.
        const hasOwnIvDsa = day.quests.some(x => x && (x.id === 'job-iv' || x.id === 'job-dsa'));
        const pool = ctx
          ? (hasOwnIvDsa ? rotatingJobKinds(refDay, ctx) : eligibleJobKinds(refDay, ctx))
          : (Array.isArray(q.jobPool) && q.jobPool.length ? q.jobPool : ['interview', 'dsa']);
        const idx = pool.indexOf(q.kind);
        const nextKind = pool.length > 1
          ? pool[idx >= 0 ? (idx + 1) % pool.length : 0]
          : null;
        if (nextKind && nextKind !== q.kind) {
          return Object.assign(buildJobStep(nextKind, ctx || {}, pool, refDay), { id: q.id, progress: 0, rerolled: true });
        }
        return Object.assign({}, q, { rerolled: true });
      }
      if (q.kind === 'speaking') {
        const liveSp = ctx && ctx.state ? nextSpeakingKind(ctx.state.attempts) : null;
        const cur = (q.rerolled && q.suggestedKind) || liveSp || q.suggestedKind || (String(q.href || '').startsWith('#/toeic/') ? String(q.href).slice(8) : SPEAKING_ORDER[0]);
        const idx = SPEAKING_ORDER.indexOf(cur);
        const nextSp = SPEAKING_ORDER[(idx + 1) % SPEAKING_ORDER.length];
        return Object.assign({}, q, {
          href: '#/toeic/' + nextSp,
          suggestedKind: nextSp,
          detail: 'Gợi ý: ' + SPEAKING_NAMES[nextSp] + ' (đã đổi dạng)',
          rerolled: true,
        });
      }
      if (q.kind === 'writing') {
        const liveWr = ctx && ctx.state ? nextWritingKind(ctx.state.attempts) : null;
        const cur = (q.rerolled && q.suggestedKind) || liveWr || q.suggestedKind || (String(q.href || '').startsWith('#/toeic/') ? String(q.href).slice(8) : WRITING_ORDER[0]);
        const idx = WRITING_ORDER.indexOf(cur);
        const nextWr = WRITING_ORDER[(idx + 1) % WRITING_ORDER.length];
        const target = Math.max(1, Number(q.target) || 1);
        return Object.assign({}, q, {
          href: '#/toeic/' + nextWr,
          suggestedKind: nextWr,
          detail: 'Gợi ý: ' + WRITING_NAMES[nextWr] + ' (đã đổi dạng)',
          minutes: target * (WRITING_MINUTES[nextWr] || 12),
          rerolled: true,
        });
      }
      const oldTarget = Math.max(1, Number(q.target) || 1);
      const newTarget = Math.max(1, Math.floor(oldTarget / 2));
      const newProg = Math.min(newTarget, Math.max(0, Number(q.progress) || 0));
      const nq = Object.assign({}, q, {
        target: newTarget,
        progress: newProg,
        label: lightStepLabel(q, newTarget),
        minutes: lightStepMinutes(q, newTarget),
        xp: Math.max(15, Math.round((Number(q.xp) || 30) * (newTarget < oldTarget ? 0.7 : 1))),
        rerolled: true,
        light: true,
      });
      if (newProg >= newTarget) nq.done = true;
      return nq;
    });
    if (!changed) return day;
    const allDone = quests.length > 0 && quests.every(q => q.done);
    return Object.assign({}, day, { quests, rerolled: true, full: Boolean(day.full || allDone) });
  }

  // Chuyển ngày cũ (không có planV) hoặc cập nhật khi đổi Cài đặt sang kế hoạch mới nhưng vẫn GIỮ tiến độ.
  function upgradeDayPlan(day, fresh) {
    const freshList = Array.isArray(fresh) ? fresh.map(q => Object.assign({}, q)) : [];
    if (!day || !Array.isArray(day.quests) || !day.quests.length) {
      return Object.assign({ rerolled: false, full: false, xp: 0 }, day || {}, { planV: PLAN_V, quests: freshList });
    }
    const isV2 = Number(day.planV) >= 2;
    const prevById = new Map();
    const prevByKind = new Map();
    day.quests.forEach(q => {
      if (!q) return;
      if (q.id && !prevById.has(q.id)) prevById.set(q.id, q);
      if (q.kind) {
        const cur = prevByKind.get(q.kind);
        const curProg = cur ? (Number(cur.progress) || 0) : -1;
        const qProg = Number(q.progress) || 0;
        if (!cur || qProg > curProg || (q.done && !cur.done)) prevByKind.set(q.kind, q);
      }
    });

    // Ngày cũ đã làm (hoặc xong) một việc Đi làm khác loại với bước job mới: giữ loại cũ để không mất công sức trong ngày.
    if (!isV2) {
      const jobIdx = freshList.findIndex(q => q && q.id === 'job');
      const oldJob = day.quests.find(q => q && JOB_ORDER.includes(q.kind) && (q.done || (Number(q.progress) || 0) > 0));
      if (jobIdx >= 0 && oldJob && oldJob.kind !== freshList[jobIdx].kind) {
        freshList[jobIdx] = Object.assign({}, freshList[jobIdx], {
          kind: oldJob.kind, label: oldJob.label || freshList[jobIdx].label, href: oldJob.href || freshList[jobIdx].href,
          detail: 'Đã làm từ trước khi đổi sang kế hoạch mới',
        });
      }
    }

    const out = [];
    const usedIds = new Set();
    const usedKinds = new Set();

    freshList.forEach(fq => {
      const pId = prevById.get(fq.id);
      if (fq.kind === 'motorola' || fq.id === 'motorola') {
        const nq = Object.assign({}, fq);
        if (pId && pId.rewarded) nq.rewarded = true;
        out.push(nq);
        usedIds.add(nq.id);
        if (nq.kind) usedKinds.add(nq.kind);
        return;
      }
      if (isV2 && pId && pId.rerolled && !usedKinds.has(pId.kind)) {
        out.push(Object.assign({}, pId));
        usedIds.add(pId.id);
        if (pId.kind) usedKinds.add(pId.kind);
        return;
      }
      if (isV2 && pId && pId.kind !== fq.kind && !usedKinds.has(pId.kind) && (pId.done || (Number(pId.progress) || 0) > 0)) {
        out.push(Object.assign({}, pId));
        usedIds.add(pId.id);
        if (pId.kind) usedKinds.add(pId.kind);
        return;
      }
      const pKind = (pId && pId.kind === fq.kind) ? pId : prevByKind.get(fq.kind);
      // Bước đã làm trước từ hôm qua: giữ đã xong, không tăng chỉ tiêu theo kế hoạch tính lại.
      if (pKind && pKind.done && pKind.doneAhead && !usedKinds.has(pKind.kind)) {
        out.push(Object.assign({}, fq, { label: pKind.label || fq.label, target: pKind.target, progress: pKind.progress, done: true, doneAhead: true }));
        usedIds.add(fq.id);
        usedKinds.add(fq.kind);
        return;
      }
      let rawProg = pKind ? (Number(pKind.progress) || 0) : 0;
      if (!isV2 && !pKind && fq.kind === 'vocab_new' && Number(day.newLearned) > 0) {
        rawProg = Number(day.newLearned) || 0;
      }
      const target = Math.max(1, Number(fq.target) || 1);
      const prog = Math.min(target, Math.max(0, rawProg));
      const nq = Object.assign({}, fq, { progress: prog });
      if (prog >= target) nq.done = true;
      else delete nq.done;
      if (pKind && pKind.ahead) nq.ahead = true;   // giữ lựa chọn "làm luôn phần ngày mai" khi kế hoạch được tính lại
      out.push(nq);
      usedIds.add(nq.id);
      if (nq.kind) usedKinds.add(nq.kind);
    });

    // Khi đã ở planV >= 2 và người dùng vừa tắt một track đã bắt đầu/xong hôm nay, vẫn giữ bước đó để không mất công sức.
    if (isV2) {
      day.quests.forEach(prev => {
        if (!prev || prev.kind === 'motorola') return;
        const hasProgress = prev.done || (Number(prev.progress) || 0) > 0;
        if (hasProgress && !usedIds.has(prev.id) && !usedKinds.has(prev.kind)) {
          out.push(Object.assign({}, prev));
          usedIds.add(prev.id);
          if (prev.kind) usedKinds.add(prev.kind);
        }
      });
    }

    const allDone = out.length > 0 && out.every(q => q.done);
    return migrateDayPlanRoutes(Object.assign({}, day, { planV: PLAN_V, quests: out, full: Boolean(day.full || allDone) })).day;
  }

  function syncTodayQuests(day, today, ctx) {
    return upgradeDayPlan(day, dailyPlan(today, ctx));
  }

  // Bước kind 'vocab' chỉ nhận 'vocab'; 'vocab_new' chỉ nhận 'vocab_new'.
  // Riêng ngày cũ (chưa có planV >= 2 và không có bước 'vocab_new') thì 'vocab' nhận cả hai như trước.
  function applyEvent(day, kind, amount) {
    const list = day && Array.isArray(day.quests) ? day.quests : [];
    const inc = amount === undefined ? 1 : Number(amount);
    if (!kind || !(inc > 0) || !list.length) return { day, completed: [], fullDay: false };
    const hasVocabNewStep = list.some(q => q && q.kind === 'vocab_new');
    const isLegacyVocab = !(day && Number(day.planV) >= 2) && !hasVocabNewStep;
    const completed = [];
    const quests = list.map(q => {
      const match = q.kind === kind || (isLegacyVocab && q.kind === 'vocab' && kind === 'vocab_new');
      if (!match || q.done) return q;
      const nq = Object.assign({}, q, { progress: Math.min(q.target, (Number(q.progress) || 0) + inc) });
      if (nq.progress >= nq.target) { nq.done = true; completed.push(nq); }
      return nq;
    });
    const allDone = quests.length > 0 && quests.every(q => q.done);
    const fullDay = allDone && !day.full;
    return { day: Object.assign({}, day, { quests, full: day.full || allDone }), completed, fullDay };
  }

  // ---------------- Làm trước việc ngày mai ----------------
  // Bước đã xong hôm nay có thể bật "làm luôn phần ngày mai": phần làm thêm cùng loại ghi vào kế hoạch ngày mai,
  // tới mai bước đó đã xong sẵn. Không áp dụng cho ôn từ đến hạn và Ôn tập (mục của ngày mai chưa tới hạn).
  const AHEAD_SKIP_KINDS = ['vocab', 'on_tap', 'motorola'];
  function canWorkAhead(step) {
    return !!(step && step.done && step.kind && !AHEAD_SKIP_KINDS.includes(step.kind));
  }
  function armWorkAhead(day, stepId) {
    if (!day || !Array.isArray(day.quests)) return day;
    let changed = false;
    const quests = day.quests.map(q => {
      if (!q || q.id !== stepId || q.ahead || !canWorkAhead(q)) return q;
      changed = true;
      return Object.assign({}, q, { ahead: true });
    });
    return changed ? Object.assign({}, day, { quests }) : day;
  }
  // Ghi một sự kiện tiến độ; phần dư sau khi bước hôm nay đã xong (và đã bật làm trước) chuyển sang nextDay.
  function applyEventAhead(day, nextDay, kind, amount) {
    const inc = amount === undefined ? 1 : Number(amount);
    const list = day && Array.isArray(day.quests) ? day.quests : [];
    const step = list.find(q => q && q.kind === kind);
    const room = step && !step.done ? Math.max(0, (Number(step.target) || 0) - (Number(step.progress) || 0)) : 0;
    const r = applyEvent(day, kind, inc);
    const out = { day: r.day, completed: r.completed, fullDay: r.fullDay, nextDay: nextDay || null, aheadCompleted: [], aheadFullDay: false, aheadUsed: 0 };
    const after = (r.day && Array.isArray(r.day.quests) ? r.day.quests : []).find(q => q && q.kind === kind);
    const left = (inc > 0 ? inc : 0) - room;
    if (!after || !after.ahead || !after.done || left <= 0 || AHEAD_SKIP_KINDS.includes(kind)) return out;
    if (!nextDay || !Array.isArray(nextDay.quests)) return out;
    const nStep = nextDay.quests.find(q => q && q.kind === kind && !q.done);
    if (!nStep) return out;
    const use = Math.min(left, Math.max(0, (Number(nStep.target) || 0) - (Number(nStep.progress) || 0)));
    if (use <= 0) return out;
    const r2 = applyEvent(nextDay, kind, use);
    const quests = r2.day.quests.map(q => (q && q.kind === kind && q.done && r2.completed.some(c => c.id === q.id) ? Object.assign({}, q, { doneAhead: true }) : q));
    out.nextDay = Object.assign({}, r2.day, { quests });
    out.aheadCompleted = r2.completed;
    out.aheadFullDay = r2.fullDay;
    out.aheadUsed = use;
    return out;
  }
  // Các bước của ngày mai đã làm trước được một phần hoặc xong hẳn.
  function aheadProgressList(nextDay) {
    return (nextDay && Array.isArray(nextDay.quests) ? nextDay.quests : [])
      .filter(q => q && (q.done || (Number(q.progress) || 0) > 0))
      .map(q => ({ id: q.id, kind: q.kind, label: q.label, progress: Number(q.progress) || 0, target: Number(q.target) || 0, unit: q.unit || '', done: !!q.done }));
  }

  // Trạng thái hiển thị cho thẻ album trong kho từ mới (mục 7 đợt H):
  // chỉ ghi "đã học hết" khi cả album đã có trong sổ và không còn từ chờ học.
  // elsewhereCount: từ của album này đang chờ học dưới album khác (đã nhập từ trước), học ở album kia.
  // ownCount (nếu có): số từ đã nhập đúng từ album này; 0 nghĩa là chưa nhập dù sổ đã có vài từ từ nguồn khác.
  function albumStatusInfo(a) {
    const count = Math.max(0, Number(a && a.count) || 0);
    const inVocab = Math.max(0, Number(a && a.inVocab) || 0);
    const newCount = Math.max(0, Number(a && a.newCount) || 0);
    const elsewhere = Math.max(0, Number(a && a.elsewhereCount) || 0);
    const done = (Number(a && a.learnedCount) || 0) + (Number(a && a.knownCount) || 0);
    const fullImported = !!(a && a.custom) || (count > 0 && inVocab >= count);
    const notImported = !(a && a.custom) && a && a.ownCount !== undefined && Number(a.ownCount) === 0 && !fullImported;
    if (inVocab === 0 || notImported) {
      return { badge: 'chưa nhập', cls: 'soft', needsImport: !a || !a.custom, importLabel: 'Nhập sổ', fullyDone: false, done };
    }
    if (newCount > 0) {
      return { badge: newCount + ' chờ học', cls: 'soft', needsImport: !fullImported, importLabel: 'Nhập tiếp', fullyDone: false, done };
    }
    if (fullImported && elsewhere > 0) {
      return { badge: elsewhere + ' từ đang chờ ở album khác', cls: 'soft', needsImport: false, importLabel: '', fullyDone: false, done };
    }
    if (fullImported) {
      return { badge: 'đã học hết', cls: 'ok', needsImport: false, importLabel: '', fullyDone: true, done };
    }
    return {
      badge: 'đã học hết phần đã nhập (' + inVocab + '/' + count + ')',
      cls: 'soft',
      needsImport: true,
      importLabel: 'Nhập tiếp',
      fullyDone: false,
      done,
    };
  }

  // ---------------- Vòng điều chỉnh kế hoạch ôn (mục 8) ----------------
  function blankStudyPlan() {
    return { grammarPriority: [], conceptBoost: [], dsaPriority: [], note_vi: '', updatedAt: null, source: '', history: [] };
  }
  function applyStudyPlan(current, plan, meta) {
    const m = meta || {};
    const today = m.today || dayKey();
    const now = m.now || Date.now();
    const source = String(m.source || '');
    const vocab = Array.isArray(m.vocab) ? m.vocab : [];
    const base = Object.assign(blankStudyPlan(), current || {});
    const gp = (base.grammarPriority || []).map(x => Object.assign({}, x));
    const cb = (base.conceptBoost || []).map(x => Object.assign({}, x));
    const dp = (base.dsaPriority || []).map(x => Object.assign({}, x));
    const hist = (base.history || []).slice();

    const grammarIn = Array.isArray(plan && plan.grammar) ? plan.grammar : [];
    const wordsIn = Array.isArray(plan && plan.words) ? plan.words : [];
    const conceptsIn = Array.isArray(plan && plan.concepts) ? plan.concepts : [];
    const dsaIn = Array.isArray(plan && plan.dsa) ? plan.dsa : [];
    const note_vi = String((plan && plan.note_vi) || '').trim();

    grammarIn.slice().reverse().forEach(item => {
      if (!item || !item.id) return;
      const id = String(item.id).trim();
      if (!id) return;
      const idx = gp.findIndex(x => x.id === id);
      const prev = idx >= 0 ? gp.splice(idx, 1)[0] : null;
      gp.unshift({
        id,
        why_vi: String(item.why_vi || (prev && prev.why_vi) || '').trim(),
        due: today,
        priority: true,
        added: (prev && prev.added) || today,
        updated: today,
        count: prev ? (prev.count || 1) + 1 : 1,
      });
    });

    conceptsIn.slice().reverse().forEach(item => {
      if (!item || !item.cardId) return;
      const cardId = String(item.cardId).trim();
      if (!cardId) return;
      const idx = cb.findIndex(x => x.cardId === cardId);
      const prev = idx >= 0 ? cb.splice(idx, 1)[0] : null;
      cb.unshift({
        cardId,
        why_vi: String(item.why_vi || (prev && prev.why_vi) || '').trim(),
        boost: Math.min(5, prev ? (prev.boost || 1) + 1 : 1),
        added: (prev && prev.added) || today,
        updated: today,
      });
    });

    dsaIn.slice().reverse().forEach(item => {
      if (!item || !item.id) return;
      const id = String(item.id).trim();
      if (!id) return;
      const idx = dp.findIndex(x => x.id === id);
      const prev = idx >= 0 ? dp.splice(idx, 1)[0] : null;
      dp.unshift({
        id,
        title: String(item.title || (prev && prev.title) || '').trim(),
        why_vi: String(item.why_vi || (prev && prev.why_vi) || '').trim(),
        added: (prev && prev.added) || today,
        updated: today,
        count: prev ? (prev.count || 1) + 1 : 1,
      });
    });

    const newWords = [];
    const seenW = new Set();
    wordsIn.forEach(item => {
      if (!item || !item.word) return;
      const clean = parseSelectionWord(String(item.word)) || String(item.word).trim();
      if (!clean) return;
      const key = normalizeText(clean);
      if (!key || seenW.has(key) || findInVocab(vocab, clean)) return;
      seenW.add(key);
      newWords.push({
        word: clean,
        context: String(item.context || '').trim().slice(0, 240),
        meaning_vi: String(item.meaning_vi || '').trim(),
      });
    });

    if (note_vi || grammarIn.length || conceptsIn.length || wordsIn.length || dsaIn.length) {
      hist.unshift({
        t: now,
        day: today,
        source,
        note_vi,
        grammar: grammarIn.map(x => ({ id: x.id, why_vi: x.why_vi || '' })),
        words: wordsIn.map(x => ({ word: x.word, context: x.context || '' })),
        concepts: conceptsIn.map(x => ({ cardId: x.cardId, why_vi: x.why_vi || '' })),
        dsa: dsaIn.map(x => ({ id: x.id, why_vi: x.why_vi || '' })),
      });
    }

    return {
      studyPlan: {
        grammarPriority: gp.slice(0, 20),
        conceptBoost: cb.slice(0, 20),
        dsaPriority: dp.slice(0, 20),
        note_vi: note_vi || base.note_vi,
        updatedAt: now,
        source: source || base.source,
        history: hist.slice(0, 30),
      },
      newWords,
    };
  }

  // ---------------- Lịch ôn thẻ phỏng vấn (ôn ngắt quãng) ----------------
  // Mỗi thẻ có hộp 1–5: trả lời tốt thì lên hộp (ôn thưa dần), kém thì về hộp 1 (ôn lại ngày mai, KHÔNG phải ngay trong ngày).
  // Ghi ngay khi xong từng câu (bỏ dở buổi vẫn giữ). Lưu thêm lỗi của lần trước (misses) và câu người học hỏi lại khi chưa hiểu (hoiLai)
  // để câu hỏi và nhận xét lần sau bám vào đúng chỗ yếu.
  const IV_BOX_DAYS = [0, 1, 3, 7, 14, 30];   // hộp 1 → 1 ngày, 2 → 3, 3 → 7, 4 → 14, 5 → 30
  const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  function ivCardState(entry, today) {
    if (!entry || typeof entry !== 'object') return null;
    const k = today || dayKey();
    const n = Math.max(0, Math.round(Number(entry.n) || 0));
    const last = Math.round(Number(entry.last) || 0);
    let box = Math.round(Number(entry.box));
    if (!(box >= 1 && box <= 5)) box = last >= 4 ? 2 : 1;   // dữ liệu cũ chỉ có điểm lần cuối
    const day = isDay(entry.day) ? entry.day : '';
    const due = isDay(entry.due) ? entry.due : (day ? addDays(day, IV_BOX_DAYS[box]) : k);
    return {
      n, sum: Number(entry.sum) || 0, last, day, box, due,
      asked: isDay(entry.asked) ? entry.asked : day,
      topStep: Math.max(0, Math.min(4, Math.round(Number(entry.topStep) || 0))),
      misses: Array.isArray(entry.misses) ? entry.misses.filter(x => typeof x === 'string' && x.trim()).slice(0, 3) : [],
      hoiLai: Array.isArray(entry.hoiLai) ? entry.hoiLai.filter(x => typeof x === 'string' && x.trim()).slice(0, 3) : [],
    };
  }
  const KHONG_THIEU = /không có thiếu sót|no major gaps|chưa có ý đúng/i;
  // Xong một câu phỏng vấn: cập nhật hộp, ngày ôn lại, bậc cao nhất đã qua và lỗi còn thiếu.
  function ivRecordAnswer(entry, res, today) {
    const k = today || dayKey();
    const r = res || {};
    const prev = ivCardState(entry, k);
    const sc = Math.max(1, Math.min(5, Math.round(Number(r.score) || 1)));
    const step = Math.max(1, Math.min(4, Math.round(Number(r.step) || 1)));
    const firstTime = !prev || !prev.n;
    let box = firstTime ? 1 : prev.box;
    if (sc >= 4) box = firstTime ? 2 : Math.min(5, box + 1);
    else if (sc <= 2) box = 1;
    // Ôn tự chọn (nút Ôn chủ đề / Ôn lại cả bài) câu chưa đến hạn: trả lời tốt không lên hộp và giữ hạn cũ
    // (ôn sớm chưa chứng tỏ nhớ lâu, ôn 2 lần trong ngày không được đẩy 2 bậc); trả lời kém vẫn về Hộp 1.
    const keepSlot = !!r.noPromote && !firstTime && prev.due > k && sc >= 3;
    if (keepSlot) box = prev.box;
    let misses = prev ? prev.misses.slice() : [];
    const thieu = String(r.missing || '').replace(/\s+/g, ' ').trim();
    const coThieu = thieu && !KHONG_THIEU.test(thieu);
    // Đã nắm (>= 4): lỗi cũ coi như xong, chỉ giữ chỗ nhận xét vừa chỉ ra (nếu có) để lần ôn sau kiểm lại
    if (sc >= 4) misses = coThieu && sc < 5 ? [thieu.slice(0, 240)] : [];
    else if (coThieu) misses = [thieu.slice(0, 240)].concat(misses).slice(0, 3);
    return {
      n: (prev ? prev.n : 0) + 1,
      sum: (prev ? prev.sum : 0) + sc,
      last: sc,
      day: k,
      asked: k,
      box,
      due: keepSlot ? prev.due : addDays(k, IV_BOX_DAYS[box]),
      topStep: sc >= 3 ? Math.max(prev ? prev.topStep : 0, step) : (prev ? prev.topStep : 0),
      misses,
      hoiLai: sc >= 4 ? [] : (prev ? prev.hoiLai : []),
    };
  }
  // Thẻ đã được hỏi nhưng chưa trả lời (bỏ dở): chỉ ghi "đã hỏi hôm nay" để không bị hỏi lại trong ngày, không đổi hộp.
  function ivNoteAsked(entry, today) {
    const k = today || dayKey();
    const prev = ivCardState(entry, k);
    if (!prev) return { n: 0, sum: 0, last: 0, day: '', asked: k, box: 1, due: k, topStep: 0, misses: [], hoiLai: [] };
    return Object.assign({}, prev, { asked: k });
  }
  // Người học hỏi lại trong phần Bàn luận (dấu hiệu chưa hiểu): lưu câu hỏi để lần sau kiểm tra lại đúng chỗ đó.
  function ivNoteQuestion(entry, text, today) {
    const k = today || dayKey();
    const prev = ivCardState(entry, k) || { n: 0, sum: 0, last: 0, day: '', asked: k, box: 1, due: k, topStep: 0, misses: [], hoiLai: [] };
    const q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!q) return prev;
    return Object.assign({}, prev, { hoiLai: [q].concat(prev.hoiLai.filter(x => x !== q)).slice(0, 3) });
  }
  // Bậc bắt đầu cho thẻ đã học: trả lời tốt lần trước thì leo lên bậc kế (không hỏi lại định nghĩa), kém thì bắt đầu lại từ đầu.
  function ivStartStep(entry, level, today) {
    const cfg = interviewLevelConfig(level);
    const st = ivCardState(entry, today);
    if (!st || !st.n) return cfg.startStep;
    if (st.last >= 4) return Math.max(cfg.startStep, Math.min(cfg.maxStep, (st.topStep || cfg.startStep) + 1));
    if (st.last === 3) return Math.max(cfg.startStep, Math.min(cfg.maxStep, st.topStep || cfg.startStep));
    return cfg.startStep;
  }
  // Chọn thẻ cho một buổi: thẻ đến hạn ôn trước (hộp thấp, quá hạn lâu), luôn chừa chỗ cho thẻ MỚI để đi hết chủ đề,
  // thẻ đã hỏi hôm nay để cuối cùng. conceptBoost (AI lập kế hoạch ôn) chỉ xếp trước trong cùng nhóm, không phá lịch ôn.
  // Chủ đề "Trộn": mọi thẻ trừ "Dự án của bạn"
  const IV_MIX = 'mix';
  const ivTrackMatch = (c, track) => !!c && (track === IV_MIX ? c.track !== 'project' : c.track === track);
  function pickInterviewCards(cards, concepts, studyPlan, track, n, today, rand) {
    const r = rand || Math.random;
    const mix = track === IV_MIX;
    const k = today || dayKey();
    const cmap = concepts || {};
    const boosts = new Map();
    ((studyPlan && studyPlan.conceptBoost) || []).forEach(b => {
      if (b && b.cardId) boosts.set(b.cardId, Number(b.boost) || 1);
    });
    const due = [], moi = [], sau = [], homNay = [];
    (cards || []).filter(c => ivTrackMatch(c, track)).forEach(c => {
      const st = ivCardState(cmap[c.id], k);
      const x = { c, st, boost: boosts.get(c.id) || 0, rnd: r() };
      if (!st || !st.n) { if (st && st.asked === k) homNay.push(x); else moi.push(x); }
      else if (st.asked === k) homNay.push(x);
      else if (st.due <= k) due.push(x);
      else sau.push(x);
    });
    due.sort((a, b) => (b.boost - a.boost) || (a.st.box - b.st.box) || (a.st.due < b.st.due ? -1 : a.st.due > b.st.due ? 1 : 0) || (a.rnd - b.rnd));
    moi.sort((a, b) => (b.boost - a.boost) || (a.rnd - b.rnd));
    sau.sort((a, b) => (a.st.due < b.st.due ? -1 : a.st.due > b.st.due ? 1 : 0) || (a.st.box - b.st.box) || (a.rnd - b.rnd));
    homNay.sort((a, b) => a.rnd - b.rnd);
    const want = Math.max(1, Math.round(Number(n) || 1));
    const quotaMoi = moi.length ? Math.max(1, Math.floor(want / 3)) : 0;
    const out = [];
    const used = new Set();
    // Trộn chủ đề: trong mỗi nhóm ưu tiên thẻ thuộc chủ đề chưa có trong buổi, để mỗi câu một chủ đề khác
    const takeOne = list => {
      let i = 0;
      if (mix) { const j = list.findIndex(x => !used.has(x.c.track)); if (j >= 0) i = j; }
      const x = list.splice(i, 1)[0];
      used.add(x.c.track);
      return x;
    };
    const lay = (list, limit) => { while (out.length < limit && list.length) out.push(takeOne(list)); };
    lay(due, want - Math.min(quotaMoi, moi.length));
    lay(moi, want);
    lay(due, want);
    lay(sau, want);
    lay(homNay, want);
    if (mix) {   // xáo thứ tự câu trong buổi
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
    }
    return out.map(x => x.c);
  }
  // Danh sách "Ôn tập" phỏng vấn: thẻ đã học mà đến hạn, hoặc còn yếu (hộp 1, điểm lần trước ≤ 2, hay còn lỗi cũ ở hộp ≤ 2).
  // Thẻ vừa trả lời sai hôm nay cũng có ở đây (bấm Ôn tập là hỏi lại được ngay). Thứ tự: đến hạn trước, rồi hộp thấp, điểm thấp, nhiều lỗi.
  // Thẻ đã học đang đến hạn ('den-han') hoặc còn yếu ('con-yeu'); thẻ chưa học trả ''.
  function ivStateReviewReason(st, k) {
    if (!st || !st.n) return '';
    if (st.due <= k) return 'den-han';
    if (st.box <= 1 || st.last <= 2 || (st.misses.length > 0 && st.box <= 2)) return 'con-yeu';
    return '';
  }
  // Trả lời thẻ này có tính là một mục Ôn tập của kế hoạch ngày không (đã trả lời hôm nay rồi thì không tính lại).
  function ivCountsAsReview(entry, today) {
    const k = today || dayKey();
    const st = ivCardState(entry, k);
    return !!(st && st.day !== k && ivStateReviewReason(st, k));
  }
  function ivReviewList(cards, concepts, track, today) {
    const k = today || dayKey();
    const cmap = concepts || {};
    const out = [];
    (cards || []).filter(c => ivTrackMatch(c, track)).forEach(c => {
      const st = ivCardState(cmap[c.id], k);
      const reason = ivStateReviewReason(st, k);
      if (reason) out.push({ card: c, state: st, reason });
    });
    out.sort((a, b) =>
      (a.reason === b.reason ? 0 : a.reason === 'den-han' ? -1 : 1) ||
      (a.state.box - b.state.box) || (a.state.last - b.state.last) ||
      (b.state.misses.length - a.state.misses.length) ||
      (a.state.due < b.state.due ? -1 : a.state.due > b.state.due ? 1 : 0));
    return out;
  }
  // Tóm tắt lịch ôn của một chủ đề (hiện ở Phòng phỏng vấn)
  function ivTrackSchedule(cards, concepts, track, today) {
    const k = today || dayKey();
    let denHan = 0, moi = 0, dangCho = 0, homNay = 0;
    const hop = [0, 0, 0, 0, 0, 0];   // hop[1..5]: số thẻ đã học đang ở mỗi hộp
    (cards || []).filter(c => ivTrackMatch(c, track)).forEach(c => {
      const st = ivCardState((concepts || {})[c.id], k);
      if (st && st.n) hop[st.box]++;
      if (st && st.asked === k) homNay++;
      else if (!st || !st.n) moi++;
      else if (st.due <= k) denHan++;
      else dangCho++;
    });
    return { denHan, moi, dangCho, homNay, hop, canOn: ivReviewList(cards, concepts, track, k).length };
  }

  // ---------------- Boss ----------------
  function toeicReadiness(vocab, attempts) {
    const active = learnedWords(vocab);
    const total = active.length || 1;
    const learned = active.filter(w => (w.box || 1) >= 3).length / total;
    const sp = attempts.filter(a => String(a.kind).startsWith('s_')).length;
    const wr = attempts.filter(a => String(a.kind).startsWith('w_')).length;
    const parts = { vocab: Math.min(1, learned), speaking: Math.min(1, sp / 30), writing: Math.min(1, wr / 20) };
    return { pct: Math.round(100 * (0.4 * parts.vocab + 0.3 * parts.speaking + 0.3 * parts.writing)), parts, sp, wr };
  }

  // ---------------- Đọc JSON từ câu trả lời của AI ----------------
  // Ký tự xuống dòng/tab thật nằm TRONG chuỗi JSON (AI hay viết vậy khi trả code) → đổi thành \n, \t để JSON.parse đọc được.
  function escapeRawControlInStrings(t) {
    let out = '', inStr = false, esc = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (inStr) {
        if (esc) { out += ch; esc = false; continue; }
        if (ch === '\\') { out += ch; esc = true; continue; }
        if (ch === '"') { inStr = false; out += ch; continue; }
        if (ch === '\n') { out += '\\n'; continue; }
        if (ch === '\r') continue;
        if (ch === '\t') { out += '\\t'; continue; }
        out += ch;
      } else {
        if (ch === '"') inStr = true;
        out += ch;
      }
    }
    return out;
  }
  function extractJson(text) {
    const goc = String(text || '').trim();
    const thu = t => { try { return { ok: true, v: JSON.parse(t) }; } catch (e) { /* thử cách khác */ } try { return { ok: true, v: JSON.parse(escapeRawControlInStrings(t)) }; } catch (e) { return { ok: false }; } };
    let r = thu(goc);
    if (r.ok) return r.v;
    // Chỉ bỏ cặp ``` khi nó BỌC cả câu trả lời; khối ``` nằm trong chuỗi JSON (code ví dụ) thì giữ nguyên.
    const boc = goc.match(/^```(?:json)?\s*([\s\S]*)```\s*$/i);
    if (boc) { r = thu(boc[1].trim()); if (r.ok) return r.v; }
    const t = boc ? boc[1].trim() : goc;
    const starts = ['[', '{'].map(ch => t.indexOf(ch)).filter(i => i >= 0);
    const s = starts.length ? Math.min.apply(null, starts) : -1;
    const e = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    if (s >= 0 && e > s) { r = thu(t.slice(s, e + 1)); if (r.ok) return r.v; }
    throw new Error('Không đọc được JSON trong câu trả lời của AI');
  }

  function countWords(s) { const m = String(s || '').trim().match(/[A-Za-z0-9'’-]+/g); return m ? m.length : 0; }

  // ---------------- Ngữ pháp: Leitner, tìm kiếm, chấm viết lại & câu sửa lỗi mẫu (mục 2) ----------------
  function stripDiacritics(s) {
    return String(s || '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  // Mức hiểu % trong sheet đổi sang hộp Leitner ban đầu: 100% -> hộp 3, 50% (hoặc trống) -> hộp 1.
  function grammarInitBox(level) {
    if (typeof level === 'number' && Number.isFinite(level)) {
      if (level >= 90) return 3;
      if (level >= 70) return 2;
    }
    return 1;
  }

  function grammarEntry(topic, map, today) {
    const k = today || dayKey();
    const id = topic && topic.id;
    const existing = id && map && map[id];
    if (existing && typeof existing === 'object') {
      return Object.assign({ box: grammarInitBox(topic && topic.level), due: k, n: 0, ok: 0, lapses: 0, priority: false }, existing);
    }
    const box = grammarInitBox(topic && topic.level);
    const h = hashStr(id || '');
    const spread = box === 1 ? (h % 3) : (1 + (h % BOX_DAYS[box]));
    return { box, due: addDays(k, spread), n: 0, ok: 0, lapses: 0, priority: false };
  }

  function initGrammarState(topics, existingMap, studyPlan, today) {
    const k = today || dayKey();
    const out = {};
    if (existingMap && typeof existingMap === 'object') {
      Object.keys(existingMap).forEach(id => {
        if (existingMap[id] && typeof existingMap[id] === 'object') out[id] = Object.assign({}, existingMap[id]);
      });
    }
    (topics || []).forEach(t => {
      if (!t || !t.id) return;
      if (!out[t.id]) out[t.id] = grammarEntry(t, null, k);
    });
    const gp = (studyPlan && Array.isArray(studyPlan.grammarPriority)) ? studyPlan.grammarPriority : [];
    gp.forEach(item => {
      if (!item || !item.id) return;
      const cur = out[item.id] || { box: 1, due: k, n: 0, ok: 0, lapses: 0, priority: true };
      out[item.id] = Object.assign({}, cur, { due: cur.due && cur.due < k ? cur.due : k, priority: true });
    });
    return out;
  }

  function reviewGrammar(entry, outcome, today) {
    const k = today || dayKey();
    const n = Object.assign({ box: 1, due: k, n: 0, ok: 0, lapses: 0, priority: false }, entry || {});
    n.n = (n.n || 0) + 1;
    n.last = k;
    if (outcome === true || outcome === 'up') {
      n.ok = (n.ok || 0) + 1;
      n.box = Math.min(5, (n.box || 1) + 1);
      n.due = addDays(k, BOX_DAYS[n.box]);
      n.priority = false;
    } else if (outcome === 'hold') {
      n.box = Math.max(1, Math.min(5, n.box || 1));
      n.due = addDays(k, 1);
    } else {
      n.lapses = (n.lapses || 0) + 1;
      n.box = 1;
      n.due = addDays(k, 1);
    }
    return n;
  }

  // Danh sách "Chủ điểm cần ôn": ưu tiên các chủ điểm từ mục 8 (S.studyPlan.grammarPriority) trước,
  // sau đó đến các chủ điểm đến hạn Leitner theo hộp thấp -> hạn cũ -> sai nhiều.
  function grammarDueList(topics, grammarMap, studyPlan, today) {
    const k = today || dayKey();
    const list = Array.isArray(topics) ? topics : [];
    const byId = new Map(list.map(t => [t.id, t]));
    const seen = new Set();
    const out = [];
    const gp = (studyPlan && Array.isArray(studyPlan.grammarPriority)) ? studyPlan.grammarPriority : [];
    gp.forEach(p => {
      if (!p || !p.id || seen.has(p.id) || !byId.has(p.id)) return;
      seen.add(p.id);
      const topic = byId.get(p.id);
      const state = Object.assign({}, grammarEntry(topic, grammarMap, k), { priority: true });
      out.push({ topic, state, priority: true, why_vi: String(p.why_vi || '').trim() });
    });
    const dueOthers = [];
    list.forEach(topic => {
      if (!topic || !topic.id || seen.has(topic.id)) return;
      const state = grammarEntry(topic, grammarMap, k);
      if (state.due <= k || state.priority) {
        dueOthers.push({ topic, state, priority: !!state.priority, why_vi: '' });
      }
    });
    dueOthers.sort((a, b) =>
      Number(b.priority) - Number(a.priority) ||
      (a.state.box || 1) - (b.state.box || 1) ||
      (a.state.due < b.state.due ? -1 : a.state.due > b.state.due ? 1 : 0) ||
      (b.state.lapses || 0) - (a.state.lapses || 0)
    );
    return out.concat(dueOthers);
  }

  function grammarStats(topics, grammarMap, studyPlan, today) {
    const k = today || dayKey();
    const list = Array.isArray(topics) ? topics : [];
    const boxes = [0, 0, 0, 0, 0, 0];
    list.forEach(t => {
      const st = grammarEntry(t, grammarMap, k);
      const b = Math.max(1, Math.min(5, st.box || 1));
      boxes[b]++;
    });
    const dueItems = grammarDueList(list, grammarMap, studyPlan, k);
    const byId = new Set(list.map(t => t.id));
    const priorityCount = ((studyPlan && studyPlan.grammarPriority) || []).filter(p => p && byId.has(p.id)).length;
    return { total: list.length, due: dueItems.length, priorityCount, mastered: boxes[4] + boxes[5], boxes };
  }

  function filterGrammarTopics(topics, opts) {
    const o = opts || {};
    const list = Array.isArray(topics) ? topics : [];
    const k = o.today || dayKey();
    const q = stripDiacritics(o.query || '').trim();
    const group = String(o.group || '').trim();
    const mode = String(o.mode || 'all');
    const priIds = new Set(((o.studyPlan && o.studyPlan.grammarPriority) || []).map(p => p && p.id).filter(Boolean));
    return list.filter(t => {
      if (!t || !t.id) return false;
      if (group && t.group !== group) return false;
      const st = grammarEntry(t, o.grammarMap, k);
      if (mode === 'due' && !(priIds.has(t.id) || st.priority || st.due <= k)) return false;
      if (mode === 'bo-sung' && t.source !== 'bo-sung') return false;
      if (mode === 'mastered' && (st.box || 1) < 4) return false;
      if (q) {
        const hay = stripDiacritics([t.title, t.group, t.rule, t.example, t.note].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  const CONTRACTIONS = [
    [/\bcan't\b/g, 'cannot'], [/\bcan not\b/g, 'cannot'],
    [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'],
    [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bdidn't\b/g, 'did not'],
    [/\bisn't\b/g, 'is not'], [/\baren't\b/g, 'are not'], [/\bwasn't\b/g, 'was not'], [/\bweren't\b/g, 'were not'],
    [/\bhaven't\b/g, 'have not'], [/\bhasn't\b/g, 'has not'], [/\bhadn't\b/g, 'had not'],
    [/\bwouldn't\b/g, 'would not'], [/\bcouldn't\b/g, 'could not'], [/\bshouldn't\b/g, 'should not'], [/\bmustn't\b/g, 'must not'],
    [/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'],
    [/\bit's\b/g, 'it is'], [/\bthat's\b/g, 'that is'], [/\bthere's\b/g, 'there is'],
    [/\bi've\b/g, 'i have'], [/\byou've\b/g, 'you have'], [/\bwe've\b/g, 'we have'], [/\bthey've\b/g, 'they have'],
    [/\bi'll\b/g, 'i will'], [/\byou'll\b/g, 'you will'], [/\bwe'll\b/g, 'we will'], [/\bthey'll\b/g, 'they will'], [/\bhe'll\b/g, 'he will'], [/\bshe'll\b/g, 'she will'],
  ];
  function normalizeGrammarSentence(s) {
    let t = normalizeText(s);
    CONTRACTIONS.forEach(([re, rep]) => { t = t.replace(re, rep); });
    return t.replace(/\s+/g, ' ').trim();
  }
  function matchGrammarRewrite(userInput, accepted) {
    const u = normalizeGrammarSentence(userInput);
    if (!u) return false;
    const list = Array.isArray(accepted) ? accepted : [accepted];
    return list.some(a => a && (normalizeGrammarSentence(a) === u || normalizeText(a) === normalizeText(userInput)));
  }

  // So khớp câu điền tự gõ (cloze): chấp nhận gõ đúng phần điền HOẶC gõ nguyên cả câu đã điền.
  function matchGrammarCloze(userInput, accepted, sentence) {
    const list = (Array.isArray(accepted) ? accepted : [accepted]).filter(Boolean);
    if (!list.length) return false;
    if (matchGrammarRewrite(userInput, list)) return true;
    const sent = String(sentence || '');
    if (sent.includes('____')) {
      const fullVariants = list.map(a => sent.replace('____', String(a)));
      if (matchGrammarRewrite(userInput, fullVariants)) return true;
    }
    return false;
  }

  // Điểm từng câu ngữ pháp: đúng trọn 1đ, đúng cấu trúc/đúng một phần +0,5đ, sai 0đ.
  function grammarItemScore(entry) {
    if (!entry || typeof entry !== 'object') return 0;
    if (entry.ok) return 1;
    if (typeof entry.score === 'number' && Number.isFinite(entry.score)) {
      return Math.max(0, Math.min(1, Math.round(entry.score * 2) / 2));
    }
    if (entry.used_structure === true) return 0.5;
    return 0;
  }

  // Mức điểm tối thiểu để lên hộp Leitner (≥ 2/3 làm tròn lên theo bước 0,5: 6 câu -> 4đ, 5 câu -> 3,5đ).
  function grammarPassTarget(total) {
    const t = Math.max(1, Math.round(Number(total) || 1));
    return Math.ceil((t * 4) / 3 - 1e-9) / 2;
  }

  // Kết quả 3 mức cho 1 lượt luyện ngữ pháp: lên hộp (≥ 2/3), giữ nguyên hộp (≥ 1/2), hoặc về hộp 1 (< 1/2).
  function grammarSessionOutcome(score, total) {
    const t = Math.max(1, Math.round(Number(total) || 1));
    const s = Math.max(0, Math.min(t, Math.round((Number(score) || 0) * 2) / 2));
    const passNeed = grammarPassTarget(t);
    const holdNeed = Math.ceil(t - 1e-9) / 2;
    const outcome = s >= passNeed ? 'up' : (s >= holdNeed ? 'hold' : 'down');
    return { outcome, passed: outcome === 'up', score: s, total: t, passNeed, holdNeed };
  }

  // Nhãn & trạng thái thẻ kết quả chấm câu ngữ pháp (đợt L): tách rõ ca đúng cấu trúc nhưng chưa khớp ý đề / còn lỗi phụ (+0,5đ).
  function grammarVerdictInfo(res) {
    const r = (res && typeof res === 'object') ? res : {};
    if (r.ok) {
      return {
        cls: 'ok',
        icon: 'circle-check-big',
        title: 'Chính xác!',
        badgeText: r.used_structure === true ? 'Đúng cấu trúc' : '',
        badgeCls: 'ok',
      };
    }
    if (r.score === 0.5 && r.used_structure === true) {
      return {
        cls: 'warn',
        icon: 'circle-alert',
        title: 'Đúng cấu trúc · còn lỗi phụ',
        badgeText: '+0,5 điểm',
        badgeCls: 'warn',
      };
    }
    if (r.score === 0.5) {
      return {
        cls: 'warn',
        icon: 'circle-alert',
        title: 'Đúng một phần',
        badgeText: '+0,5 điểm',
        badgeCls: 'warn',
      };
    }
    if (r.used_structure === true) {
      return {
        cls: 'warn',
        icon: 'circle-alert',
        title: 'Đúng cấu trúc · chưa khớp ý đề',
        badgeText: '',
        badgeCls: '',
      };
    }
    return {
      cls: 'bad',
      icon: 'circle-x',
      title: 'Chưa đúng rồi',
      badgeText: r.used_structure === false ? 'Chưa dùng đúng cấu trúc' : '',
      badgeCls: 'warn',
    };
  }

  function grammarSanitizeDiscuss(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    list.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const role = m.role === 'user' ? 'user' : (m.role === 'assistant' ? 'assistant' : '');
      const text = String(m.text || '').trim();
      if (!role || !text) return;
      const item = { role, text };
      if (role === 'assistant' && m.follow_hint) item.follow_hint = String(m.follow_hint).trim();
      out.push(item);
    });
    return out;
  }

  function grammarBuildSessionRecord(topic, log, meta) {
    const m = meta || {};
    const items = (Array.isArray(log) ? log : []).map(entry => {
      const q = (entry && entry.q) || {};
      const rec = {
        type: String(q.type || 'write'),
        prompt_vi: String(q.prompt_vi || ''),
        ok: Boolean(entry && entry.ok),
        user: String((entry && entry.user) || ''),
        fixed: String((entry && entry.fixed) || ''),
        why: String((entry && entry.why) || ''),
        better: String((entry && entry.better) || ''),
      };
      if (typeof (entry && entry.score) === 'number' && Number.isFinite(entry.score)) {
        rec.score = Math.max(0, Math.min(1, Math.round(entry.score * 2) / 2));
      }
      if (typeof (entry && entry.used_structure) === 'boolean') rec.used_structure = entry.used_structure;
      if (q.sentence) rec.sentence = String(q.sentence);
      if (q.original) rec.original = String(q.original);
      if (q.cue) rec.cue = String(q.cue);
      if (q.source_vi) rec.source_vi = String(q.source_vi);
      if (Array.isArray(q.sentences) && q.sentences.length) rec.sentences = q.sentences.slice(0, 2).map(s => String(s));
      if (q.type === 'mcq' && Array.isArray(q.options) && Number.isInteger(q.answer)) {
        rec.answerText = String(q.options[q.answer] || '');
      } else if (q.type === 'fix_error' && Array.isArray(q.segments) && Array.isArray(q.fixes)) {
        rec.answerText = q.segments.map((s, si) => si === q.error_index ? (q.fixes[q.fix_answer] || s) : s).join(' ');
      } else if ((q.type === 'rewrite' || q.type === 'cloze' || q.type === 'combine') && q.answer) {
        rec.answerText = String(q.answer);
      } else if (q.sample) {
        rec.answerText = String(q.sample);
      }
      const rechecks = Array.isArray(entry && entry.rechecks)
        ? entry.rechecks.filter(rc => rc && rc.sentence).slice(-5).map(rc => ({
            sentence: String(rc.sentence),
            ok: Boolean(rc.ok),
            score: typeof rc.score === 'number' && Number.isFinite(rc.score) ? Math.max(0, Math.min(1, Math.round(rc.score * 2) / 2)) : undefined,
            used_structure: typeof rc.used_structure === 'boolean' ? rc.used_structure : undefined,
            fixed: String(rc.fixed || ''),
            why_vi: String(rc.why_vi || rc.why || ''),
            better: String(rc.better || ''),
            t: Number(rc.t) || 0,
          }))
        : [];
      if (rechecks.length) rec.rechecks = rechecks;
      const discuss = grammarSanitizeDiscuss(entry && entry.discuss).slice(-20);
      if (discuss.length) rec.discuss = discuss;
      return rec;
    });
    const okCount = m.ok !== undefined
      ? Math.round(Math.max(0, Number(m.ok) || 0) * 2) / 2
      : Math.round(items.reduce((sum, x) => sum + grammarItemScore(x), 0) * 2) / 2;
    const total = m.total !== undefined ? Math.max(items.length, Number(m.total) || 0) : items.length;
    const out = {
      id: String(m.id || ('gp_' + (Number(m.t) || Date.now()))),
      t: Number(m.t) || Date.now(),
      day: String(m.day || dayKey()),
      topicId: String((topic && topic.id) || m.topicId || ''),
      topicTitle: String((topic && topic.title) || m.topicTitle || ''),
      ok: okCount,
      total,
      passed: Boolean(m.passed),
      prevBox: Number(m.prevBox) || 1,
      nextBox: Number(m.nextBox) || 1,
      items,
    };
    if (m.outcome === 'up' || m.outcome === 'hold' || m.outcome === 'down') out.outcome = m.outcome;
    if (m.difficulty === 'medium' || m.difficulty === 'hard') out.difficulty = m.difficulty;
    return out;
  }

  // Kho dự phòng offline cho game "Sửa lỗi 60 giây" (khi kho AI grammar_spot chưa kịp soạn hoặc đang offline).
  const LOCAL_GRAMMAR_SPOT = [
    { topicId: 'bo-sung-mao-tu-a-an-the', topic: 'Mạo từ a/an/the', segments: ['Our department hired', 'a experienced designer', 'to lead', 'the mobile project.'], error_index: 1, fixes: ['an experienced designer', 'the experienced designers', 'experienced designer', 'a experiencing designer'], fix_answer: 0, explain_vi: 'Trước âm nguyên âm "experienced" phải dùng mạo từ "an", không dùng "a".' },
    { topicId: 'bo-sung-loi-nguoi-viet-dong-tu-chu-ngu', topic: 'Ghép to be + V thường', segments: ['Most employees', 'are agree', 'with the new', 'remote work policy.'], error_index: 1, fixes: ['agree', 'are agreed', 'is agreeing', 'agreeing'], fix_answer: 0, explain_vi: '"Agree" là động từ thường nên không ghép với "are" ở thể chủ động (viết: "agree").' },
    { topicId: 'bo-sung-gioi-tu-thoi-gian-noi-chon', topic: 'Giới từ thời gian', segments: ['The quarterly review', 'will take place', 'in Friday morning', 'at Conference Room B.'], error_index: 2, fixes: ['on Friday morning', 'at Friday morning', 'by Friday morning', 'for Friday morning'], fix_answer: 0, explain_vi: 'Trước thứ/ngày cụ thể (kể cả buổi của ngày đó) dùng giới từ "on", không dùng "in".' },
    { topicId: 'bo-sung-so-sanh-hon-so-sanh-nhat', topic: 'So sánh hơn', segments: ['Automated testing is', 'much more faster', 'than checking', 'every screen manually.'], error_index: 1, fixes: ['much faster', 'more fast', 'very faster', 'the fastest'], fix_answer: 0, explain_vi: 'Không dùng kép "more" với tính từ ngắn đã thêm "-er"; dùng "much faster".' },
    { topicId: 'bo-sung-tu-loai-word-form', topic: 'Từ loại (Word Form)', segments: ['The support team', 'responded quick', 'to every urgent', 'customer request.'], error_index: 1, fixes: ['responded quickly', 'response quick', 'responded quickness', 'responding quick'], fix_answer: 0, explain_vi: 'Bổ nghĩa cho động từ thường "responded" phải dùng trạng từ "quickly", không dùng tính từ "quick".' },
    { topicId: 'bo-sung-danh-tu-ghep', topic: 'Danh từ ghép', segments: ['We scheduled', 'a two-hours workshop', 'for all new', 'software interns.'], error_index: 1, fixes: ['a two-hour workshop', 'two-hours workshop', 'a two-hours workshops', 'the two hours workshop'], fix_answer: 0, explain_vi: 'Cụm đo lường có gạch nối bổ nghĩa cho danh từ không thêm "-s": "a two-hour workshop".' },
    { topicId: 'bo-sung-lien-ket-y-bai-luan', topic: 'Liên từ Because/So', segments: ['Because the server', 'crashed last night,', 'so the release', 'was delayed today.'], error_index: 2, fixes: ['the release', 'therefore the release', 'but the release', 'and so the release'], fix_answer: 0, explain_vi: 'Trong tiếng Anh không dùng cả "Because" lẫn "so" trong cùng một câu; bỏ "so".' },
    { topicId: 'bo-sung-danh-tu-so-it-so-nhieu', topic: 'Danh từ không đếm được', segments: ['Thank you for', 'providing these useful', 'informations before', 'our client meeting.'], error_index: 2, fixes: ['information before', 'an information before', 'informative before', 'informings before'], fix_answer: 0, explain_vi: '"Information" là danh từ không đếm được nên không thêm "-s" (và không đi với "a/an").' },
    { topicId: 'loi-hoa-hop-chu-vi-gioi-tu-thong-dung', topic: 'Discuss không có about', segments: ['Let us meet', 'at 3 P.M. to', 'discuss about the budget', 'for next quarter.'], error_index: 2, fixes: ['discuss the budget', 'discuss on the budget', 'discussed about the budget', 'discussing about the budget'], fix_answer: 0, explain_vi: '"Discuss" là ngoại động từ, đi thẳng với tân ngữ ("discuss the budget"), không dùng "about".' },
    { topicId: 'loi-pho-bien-comma-splice-ghep-lien-tu-sai', topic: 'Although không đi với but', segments: ['Although the deadline', 'was very tight,', 'but the team', 'delivered on time.'], error_index: 2, fixes: ['the team', 'however the team', 'yet but the team', 'so the team'], fix_answer: 0, explain_vi: 'Không ghép cặp "Although ... but" trong cùng một câu; chỉ giữ một liên từ.' },
    { topicId: 'inversion-dao-ngu', topic: 'Đảo ngữ Not only', segments: ['Not only', 'the app loads faster,', 'but it also', 'uses less battery.'], error_index: 1, fixes: ['does the app load faster,', 'the app loaded faster,', 'is the app load faster,', 'the app does load faster,'], fix_answer: 0, explain_vi: 'Khi "Not only" đứng đầu câu phải đảo trợ động từ lên trước chủ ngữ: "Not only does the app load...".' },
    { topicId: 'phan-biet-by-vs-until-thoi-han', topic: 'By vs Until', segments: ['Please submit', 'your expense receipts', 'until Friday afternoon', 'to get reimbursed.'], error_index: 2, fixes: ['by Friday afternoon', 'during Friday afternoon', 'since Friday afternoon', 'for Friday afternoon'], fix_answer: 0, explain_vi: 'Hành động hoàn tất trước hạn chót dùng "by" ("by Friday"), không dùng "until".' },
    { topicId: 'phan-biet-during-vs-while-trong-khi', topic: 'During vs While', segments: ['Several questions', 'came up', 'during we were', 'testing the checkout flow.'], error_index: 2, fixes: ['while we were', 'during of we were', 'for we were', 'since we are'], fix_answer: 0, explain_vi: '"During" chỉ đi với cụm danh từ; trước mệnh đề đầy đủ (S + V) phải dùng "while".' },
    { topicId: 'phan-biet-say-vs-tell-vs-speak-vs-talk', topic: 'Say vs Tell', segments: ['The manager', 'said me that', 'the interview', 'was moved to Tuesday.'], error_index: 1, fixes: ['told me that', 'spoke me that', 'talked me that', 'saying me that'], fix_answer: 0, explain_vi: 'Trước tân ngữ chỉ người trực tiếp phải dùng "told me", không dùng "said me".' },
    { topicId: 'bo-sung-de-nghi-yeu-cau-email', topic: 'Đề nghị trong email', segments: ['Would you mind', 'to send me', 'the updated slides', 'before tomorrow noon?'], error_index: 1, fixes: ['sending me', 'send me', 'sent me', 'to sending me'], fix_answer: 0, explain_vi: 'Sau "Would you mind" phải dùng V-ing ("Would you mind sending me...").' },
    { topicId: 'bo-sung-cum-tu-neu-y-kien', topic: 'Nêu ý kiến TOEIC', segments: ['In my opinion,', 'I think that', 'flexible hours', 'boost employee morale.'], error_index: 1, fixes: ['it is clear that', 'that I think', 'thinking that', 'I am think that'], fix_answer: 0, explain_vi: 'Tránh lặp ý "In my opinion, I think..."; sau "In my opinion," đi thẳng vào mệnh đề chính.' },
  ];

  // ---------------- Phỏng vấn kiểu mới: mức độ và thang hỏi (mục 3) ----------------
  const INTERVIEW_STEPS = [
    { step: 1, key: 'define', label: 'Định nghĩa', desc: 'Khái niệm là gì, dùng để làm gì' },
    { step: 2, key: 'why', label: 'Vì sao', desc: 'Cơ chế, lý do và so sánh cơ bản' },
    { step: 3, key: 'example', label: 'Ví dụ', desc: 'Ví dụ cụ thể hoặc áp dụng trong code' },
    { step: 4, key: 'scenario', label: 'Tình huống', desc: 'Tình huống thực tế, lỗi hay gặp và trade-off' },
  ];
  const INTERVIEW_LEVELS = {
    easy: {
      id: 'easy',
      label: 'Dễ',
      desc: 'Hỏi từng ý nhỏ, mỗi câu tối đa 2 câu ngắn và 1 ý duy nhất. Đi từ định nghĩa → vì sao → ví dụ (dừng ở bậc 2–3).',
      startStep: 1,
      maxStep: 3,
      followups: 2,
    },
    medium: {
      id: 'medium',
      label: 'Vừa',
      desc: 'Hỏi "vì sao" và so sánh. Đi từ vì sao → ví dụ → tình huống.',
      startStep: 2,
      maxStep: 4,
      followups: 2,
    },
    hard: {
      id: 'hard',
      label: 'Khó',
      desc: 'Tình huống thực tế, edge case và đánh đổi (trade-off).',
      startStep: 3,
      maxStep: 4,
      followups: 2,
    },
  };
  function interviewLevelConfig(level) {
    return INTERVIEW_LEVELS[level] || INTERVIEW_LEVELS.easy;
  }
  function interviewStepInfo(step) {
    const n = Math.max(1, Math.min(4, Math.round(Number(step) || 1)));
    return INTERVIEW_STEPS[n - 1];
  }
  function nextInterviewStep(level, currentStep, followupsLeft) {
    const cfg = interviewLevelConfig(level);
    const cur = Math.max(1, Math.min(4, Math.round(Number(currentStep) || cfg.startStep)));
    const left = Math.max(0, Math.round(Number(followupsLeft) || 0));
    if (left <= 0) return { canFollowup: false, nextStep: Math.min(cfg.maxStep, cur), nextFollowupsLeft: 0 };
    if (cfg.id === 'easy' && cur >= cfg.maxStep) return { canFollowup: false, nextStep: cfg.maxStep, nextFollowupsLeft: 0 };
    const nextStep = Math.min(cfg.maxStep, cur + 1);
    return { canFollowup: true, nextStep, nextFollowupsLeft: left - 1 };
  }

  // ---------------- Lưu bền buổi phỏng vấn đang dở (đợt F) ----------------
  function ivSanitizeTurns(turns) {
    if (!Array.isArray(turns)) return [];
    const out = [];
    turns.forEach(t => {
      if (!t || typeof t !== 'object') return;
      const role = t.role === 'candidate' ? 'candidate' : (t.role === 'interviewer' ? 'interviewer' : '');
      if (!role) return;
      const item = { role, text: String(t.text || '') };
      if (role === 'interviewer') {
        const st = Math.round(Number(t.step));
        if (st >= 1 && st <= 4) item.step = st;
        if (t.feedback) item.feedback = String(t.feedback);
      }
      out.push(item);
    });
    return out;
  }

  function ivSanitizeReview(rv) {
    if (!rv || typeof rv !== 'object') return null;
    const sc = Math.round(Number(rv.score));
    const out = {
      score: sc >= 1 && sc <= 5 ? sc : 3,
      good: String(rv.good || ''),
      missing: String(rv.missing || ''),
      rewrite: String(rv.rewrite || ''),
      example: String(rv.example || ''),
      model_answer: String(rv.model_answer || ''),
      code: String(rv.code || ''),
    };
    // Câu mẫu bằng ngôn ngữ còn lại, chữa từng lỗi, ngôn ngữ người học đã trả lời câu này (đổi theo từng câu)
    if (rv.model_answer_alt) out.model_answer_alt = String(rv.model_answer_alt);
    const ms = Array.isArray(rv.mistakes) ? rv.mistakes.filter(m => m && typeof m === 'object' && (m.why_vi || m.fix_vi)).slice(0, 4) : [];
    if (ms.length) {
      out.mistakes = ms.map(m => ({
        said: String(m.said || ''), kind: ['wrong', 'missing', 'vague'].includes(m.kind) ? m.kind : 'wrong',
        why_vi: String(m.why_vi || ''), fix_vi: String(m.fix_vi || ''), fix_en: String(m.fix_en || ''), example: String(m.example || ''),
      }));
    }
    if (rv.lang === 'en' || rv.lang === 'vi') out.lang = rv.lang;
    return out;
  }

  // Người học trả lời bằng tiếng nào: 'vi' khi đủ nhiều từ tiếng Việt (có dấu, hoặc từ thông dụng gõ không dấu), còn lại 'en'.
  // Câu tiếng Việt chen thuật ngữ tiếng Anh vẫn là 'vi'. Không có chữ nào thì trả fallback (mặc định 'en').
  const VI_MARK_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
  const VI_PLAIN_WORDS = new Set(['khong', 'duoc', 'cua', 'nhung', 'minh', 'toi', 'la', 'va', 'thi', 'nay', 'cai', 'mot', 'cac', 'nhu', 'neu', 'voi', 'cho', 'roi', 'gi', 'sao', 'vay', 'nen', 'hay', 'lam', 'biet', 'trong', 'khi', 'nhieu', 'dung', 'phai', 'se', 'da', 'dang', 'ma', 'cung', 'vao', 'ra', 'tu', 'den']);
  function answerLang(text, fallback) {
    const words = String(text || '').toLowerCase().split(/[^\p{L}\p{N}+#_]+/u).filter(w => /\p{L}/u.test(w));
    if (!words.length) return fallback === 'vi' ? 'vi' : 'en';
    const vi = words.filter(w => VI_MARK_RE.test(w) || VI_PLAIN_WORDS.has(w)).length;
    return vi / words.length >= 0.25 ? 'vi' : 'en';
  }

  // Câu hỏi phỏng vấn đầy đủ của một thẻ (concept chỉ là tiêu đề chủ đề, vd. "Stack vs heap memory").
  // lang 'vi' lấy question_vi; thẻ chưa có câu hỏi riêng thì dùng concept như trước.
  function cardQuestion(card, lang) {
    const c = card || {};
    const pick = v => (typeof v === 'string' && v.trim() ? v.trim() : '');
    return (lang === 'vi' ? pick(c.question_vi) : '') || pick(c.question) || pick(c.concept) || String(c.id || '');
  }

  function ivSanitizeDiscuss(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    list.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const role = m.role === 'user' ? 'user' : (m.role === 'assistant' ? 'assistant' : '');
      if (!role) return;
      const item = { role, text: String(m.text || '') };
      if (role === 'assistant' && m.follow_hint) item.follow_hint = String(m.follow_hint);
      out.push(item);
    });
    return out;
  }

  function ivSanitizePending(p, maxIdx) {
    if (!p || typeof p !== 'object') return null;
    const type = (p.type === 'ask' || p.type === 'reply' || p.type === 'summary') ? p.type : '';
    if (!type) return null;
    const hi = maxIdx === undefined ? 99 : Math.max(0, maxIdx);
    const qIndex = Math.max(0, Math.min(hi, Math.round(Number(p.qIndex) || 0)));
    return {
      type,
      qIndex,
      forceDone: !!p.forceDone,
      startedAt: Number(p.startedAt) || 0,
      error: p.error ? String(p.error) : '',
      errorCode: p.errorCode ? String(p.errorCode) : '',
    };
  }

  function ivSanitizeDiscussPending(p) {
    if (!p || typeof p !== 'object') return null;
    return {
      startedAt: Number(p.startedAt) || 0,
      error: p.error ? String(p.error) : '',
      errorCode: p.errorCode ? String(p.errorCode) : '',
    };
  }

  // Tạo trạng thái buổi phỏng vấn đang dở. Chỉ lưu cardId (không chép nội dung thẻ vào state).
  function ivCreateSession(cfg, cards, opts) {
    const c = cfg || {};
    const o = opts || {};
    const lvl = interviewLevelConfig(c.level);
    const now = Number(o.now) || Date.now();
    const track = String(c.track || 'rn');
    const isProj = track === 'project';
    const items = [];
    (Array.isArray(cards) ? cards : []).forEach(card => {
      const cardId = typeof card === 'string'
        ? card.trim()
        : String((card && (card.cardId || card.id)) || '').trim();
      if (!cardId) return;
      // Bậc bắt đầu riêng từng thẻ (thẻ đã nắm thì không hỏi lại định nghĩa), nằm trong khoảng của mức độ
      const ss = Math.round(Number(o.startSteps && o.startSteps[cardId]));
      const entry = {
        cardId,
        turns: [],
        step: ss >= lvl.startStep && ss <= lvl.maxStep ? ss : lvl.startStep,
        maxStep: lvl.maxStep,
        followupsLeft: lvl.followups,
        state: 'asking',
        review: null,
        discussing: false,
        discuss: [],
        discussPending: null,
      };
      if (isProj && card && typeof card === 'object' && card.concept) {
        entry.concept = String(card.concept);
      }
      items.push(entry);
    });
    if (!items.length) return null;
    const session = {
      id: String(o.id || ('iv_' + now)),
      t: now,
      updatedAt: now,
      track,
      level: lvl.id,
      lang: c.lang === 'en' ? 'en' : 'vi',
      mode: c.mode === 'voice' ? 'voice' : 'type',
      review: c.review === true,
      i: 0,
      questCounted: false,
      draft: '',
      discussDraft: '',
      pending: null,
      items,
    };
    if (isProj) {
      const pid = String(c.projectId || '').trim();
      if (pid) session.projectId = pid;
    }
    return session;
  }

  // Chuẩn hóa dữ liệu S.ivActive đọc từ file (đồng thời loại bỏ hoàn toàn nếu lỡ có object card/code thừa).
  function ivNormalizeActive(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items) || !raw.items.length) return null;
    const lvl = interviewLevelConfig(raw.level);
    const track = String(raw.track || 'rn');
    const isProj = track === 'project';
    const items = [];
    raw.items.forEach(x => {
      if (!x || typeof x !== 'object') return;
      const cardId = String(x.cardId || (x.card && x.card.id) || '').trim();
      if (!cardId) return;
      const turns = ivSanitizeTurns(x.turns);
      const review = ivSanitizeReview(x.review);
      const validState = x.state === 'asking' || x.state === 'answer' || x.state === 'wait' || x.state === 'next';
      const inferredState = review
        ? 'next'
        : (turns.length ? (turns[turns.length - 1].role === 'candidate' ? 'wait' : 'answer') : 'asking');
      const step = Math.max(1, Math.min(4, Math.round(Number(x.step) || lvl.startStep)));
      const maxStep = Math.max(step, Math.min(4, Math.round(Number(x.maxStep) || lvl.maxStep)));
      const fLeft = Math.max(0, Math.round(x.followupsLeft === undefined ? lvl.followups : Number(x.followupsLeft) || 0));
      const entry = {
        cardId,
        turns,
        step,
        maxStep,
        followupsLeft: fLeft,
        state: validState ? x.state : inferredState,
        review,
        discussing: !!x.discussing,
        discuss: ivSanitizeDiscuss(x.discuss),
        discussPending: ivSanitizeDiscussPending(x.discussPending),
      };
      if (isProj) {
        const concept = String(x.concept || (x.card && x.card.concept) || '').trim();
        if (concept) entry.concept = concept;
      }
      if (x.recorded && review) entry.recorded = true;   // điểm câu này đã ghi vào lịch ôn
      items.push(entry);
    });
    if (!items.length) return null;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(Number(raw.i) || 0)));
    const t = Number(raw.t) || 0;
    const updatedAt = Number(raw.updatedAt) || t;
    const out = {
      id: String(raw.id || ('iv_' + (t || 0))),
      t,
      updatedAt,
      track,
      level: lvl.id,
      lang: raw.lang === 'en' ? 'en' : 'vi',
      mode: raw.mode === 'voice' ? 'voice' : 'type',
      review: raw.review === true,
      i,
      questCounted: !!raw.questCounted,
      draft: String(raw.draft || ''),
      discussDraft: String(raw.discussDraft || ''),
      pending: ivSanitizePending(raw.pending, items.length - 1),
      items,
    };
    if (isProj) {
      const pid = String(raw.projectId || '').trim();
      if (pid) out.projectId = pid;
    }
    return out;
  }

  function hasActiveInterview(raw) {
    return !!ivNormalizeActive(raw);
  }

  function ivRestoreSession(raw, resolveCard) {
    const active = ivNormalizeActive(raw);
    if (!active) return null;
    const cards = active.items.map(it => (
      typeof resolveCard === 'function'
        ? resolveCard(it.cardId, it.concept)
        : { id: it.cardId, track: active.track, concept: it.concept || it.cardId, sources: [] }
    ));
    return { active, cards };
  }

  // Đánh dấu câu đã ghi vào lịch ôn (ghi ngay khi xong câu) để lúc tổng kết hay bỏ dở không ghi lần nữa
  function ivMarkRecorded(active, qIndex, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    const it = next.items[Math.round(Number(qIndex) || 0)];
    if (it && it.review) it.recorded = true;
    return next;
  }
  function ivCloneActive(active, now) {
    const norm = ivNormalizeActive(active);
    if (!norm) return null;
    if (now !== undefined) norm.updatedAt = Number(now) || norm.updatedAt;
    return norm;
  }

  function ivSetPending(active, pending, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    next.pending = ivSanitizePending(pending, next.items.length - 1);
    return next;
  }

  function ivSetDraft(active, field, value, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    if (field === 'discussDraft') next.discussDraft = String(value || '');
    else next.draft = String(value || '');
    return next;
  }

  function ivApplyAsk(active, qIndex, question, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    const it = next.items[idx];
    it.turns.push({ role: 'interviewer', step: it.step, text: String(question || '') });
    it.state = 'answer';
    if (next.pending && next.pending.type === 'ask' && next.pending.qIndex === idx) next.pending = null;
    return next;
  }

  function ivApplyCandidateAnswer(active, qIndex, text, opts, now) {
    const tNow = Number(now) || Date.now();
    const next = ivCloneActive(active, tNow);
    if (!next) return null;
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    const it = next.items[idx];
    it.turns.push({ role: 'candidate', text: String(text || '') });
    it.state = 'wait';
    next.draft = '';
    next.pending = ivSanitizePending({
      type: 'reply',
      qIndex: idx,
      forceDone: !!(opts && opts.forceDone),
      startedAt: tNow,
    }, next.items.length - 1);
    return next;
  }

  function ivApplyReply(active, qIndex, replyRes, forceDone, now) {
    const next = ivCloneActive(active, now);
    if (!next) return { active: null, finishedQuestion: false, shouldCountQuest: false };
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    const it = next.items[idx];
    const left = forceDone ? 0 : it.followupsLeft;
    const adv = nextInterviewStep(next.level, it.step, left);
    let finishedQuestion = false;
    if (replyRes && replyRes.action === 'followup' && adv.canFollowup) {
      it.step = adv.nextStep;
      it.followupsLeft = adv.nextFollowupsLeft;
      const turn = { role: 'interviewer', step: it.step, text: String(replyRes.followup || '') };
      if (replyRes.feedback) turn.feedback = String(replyRes.feedback);
      it.turns.push(turn);
      it.state = 'answer';
    } else {
      const turn = { role: 'interviewer', text: '' };
      if (replyRes && replyRes.feedback) turn.feedback = String(replyRes.feedback);
      it.turns.push(turn);
      it.review = ivSanitizeReview(replyRes && replyRes.review);
      it.state = 'next';
      finishedQuestion = true;
    }
    if (next.pending && next.pending.type === 'reply' && next.pending.qIndex === idx) next.pending = null;
    return { active: next, finishedQuestion, shouldCountQuest: finishedQuestion && !next.questCounted };
  }

  function ivMarkQuestCounted(active, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    next.questCounted = true;
    return next;
  }

  function ivSetDiscussing(active, qIndex, open, clearDraft, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    next.items[idx].discussing = !!open;
    if (clearDraft) next.discussDraft = '';
    return next;
  }

  function ivAddDiscussUser(active, qIndex, text, now) {
    const tNow = Number(now) || Date.now();
    const next = ivCloneActive(active, tNow);
    if (!next) return null;
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    const it = next.items[idx];
    it.discussing = true;
    it.discuss.push({ role: 'user', text: String(text || '') });
    it.discussPending = { startedAt: tNow, error: '', errorCode: '' };
    next.discussDraft = '';
    return next;
  }

  function ivSetDiscussPending(active, qIndex, pending, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    next.items[idx].discussPending = ivSanitizeDiscussPending(pending);
    return next;
  }

  function ivApplyDiscussReply(active, qIndex, replyRes, now) {
    const next = ivCloneActive(active, now);
    if (!next) return null;
    const idx = Math.max(0, Math.min(next.items.length - 1, Math.round(Number(qIndex) || 0)));
    const it = next.items[idx];
    const msg = { role: 'assistant', text: String((replyRes && replyRes.reply) || '') };
    if (replyRes && replyRes.follow_hint) msg.follow_hint = String(replyRes.follow_hint);
    it.discuss.push(msg);
    it.discussPending = null;
    return next;
  }

  function ivAdvanceQuestion(active, now) {
    const next = ivCloneActive(active, now);
    if (!next) return { active: null, readyToSummarize: false };
    const curItem = next.items[next.i];
    if (curItem) curItem.discussing = false;
    next.draft = '';
    next.discussDraft = '';
    if (next.i < next.items.length - 1) {
      next.i++;
      if (!next.items[next.i].turns.length) next.items[next.i].state = 'asking';
      return { active: next, readyToSummarize: false };
    }
    return { active: next, readyToSummarize: true };
  }

  // Phát hiện lượt gọi AI đang chờ, bị lỗi, hoặc bị ngắt do tải lại trang (để hiện nút "Hỏi lại AI").
  function ivDetectPending(active, liveFlags) {
    const norm = ivNormalizeActive(active);
    if (!norm) return { main: null, discuss: null };
    const live = liveFlags || {};
    const it = norm.items[norm.i];

    let main = null;
    if (norm.pending) {
      if (live.main) main = { status: 'waiting', pending: norm.pending };
      else if (norm.pending.error) main = { status: 'error', pending: norm.pending, error: norm.pending.error, errorCode: norm.pending.errorCode || '' };
      else main = { status: 'interrupted', pending: norm.pending };
    } else if (it) {
      if (it.state === 'asking' && it.turns.length === 0) {
        main = {
          status: live.main ? 'waiting' : 'interrupted',
          pending: { type: 'ask', qIndex: norm.i, forceDone: false, startedAt: norm.updatedAt || norm.t, error: '', errorCode: '' },
        };
      } else if (it.state === 'wait' || (it.state !== 'next' && it.turns.length > 0 && it.turns[it.turns.length - 1].role === 'candidate')) {
        main = {
          status: live.main ? 'waiting' : 'interrupted',
          pending: { type: 'reply', qIndex: norm.i, forceDone: false, startedAt: norm.updatedAt || norm.t, error: '', errorCode: '' },
        };
      }
    }

    let discuss = null;
    if (it) {
      if (it.discussPending) {
        if (live.discuss) discuss = { status: 'waiting', pending: it.discussPending, qIndex: norm.i };
        else if (it.discussPending.error) discuss = { status: 'error', pending: it.discussPending, qIndex: norm.i, error: it.discussPending.error, errorCode: it.discussPending.errorCode || '' };
        else discuss = { status: 'interrupted', pending: it.discussPending, qIndex: norm.i };
      } else if (it.discuss.length > 0 && it.discuss[it.discuss.length - 1].role === 'user') {
        discuss = {
          status: live.discuss ? 'waiting' : 'interrupted',
          pending: { startedAt: norm.updatedAt || norm.t, error: '', errorCode: '' },
          qIndex: norm.i,
        };
      }
    }

    return { main, discuss };
  }

  function ivItemsForSummary(active) {
    const norm = ivNormalizeActive(active);
    if (!norm) return [];
    return norm.items.filter(it => it.turns.some(t => t.role === 'candidate'));
  }

  function ivProgressInfo(active) {
    const norm = ivNormalizeActive(active);
    if (!norm) return null;
    const askedCount = norm.items.filter(it => it.turns.length > 0).length;
    const answeredCount = norm.items.filter(it => it.turns.some(t => t.role === 'candidate')).length;
    const reviewedCount = norm.items.filter(it => !!it.review).length;
    return {
      current: norm.i + 1,
      total: norm.items.length,
      askedCount,
      answeredCount,
      reviewedCount,
      canSummarize: answeredCount > 0,
      startedAt: norm.t,
      updatedAt: norm.updatedAt,
    };
  }

  function ivPackHistoryItems(items, isProj) {
    return items.map(it => Object.assign(
      { cardId: it.cardId, turns: it.turns, step: it.step, review: it.review || null },
      it.discuss && it.discuss.length ? { discuss: it.discuss } : {},
      isProj && it.concept ? { concept: it.concept } : {}
    ));
  }

  function ivToCompletedRecord(active, summaryRes, now) {
    const norm = ivNormalizeActive(active);
    if (!norm || !summaryRes || !Array.isArray(summaryRes.items)) return null;
    const isProj = norm.track === 'project';
    const answered = ivItemsForSummary(norm);
    const chosen = summaryRes.items.length === norm.items.length
      ? norm.items
      : (summaryRes.items.length === answered.length ? answered : norm.items.slice(0, summaryRes.items.length));
    const scores = summaryRes.items.map(x => Math.max(1, Math.min(5, Math.round(Number(x && x.score) || 1))));
    const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
    const record = {
      id: norm.id,
      t: norm.t,
      finishedAt: Number(now) || Date.now(),
      status: 'completed',
      track: norm.track,
      level: norm.level,
      lang: norm.lang,
      review: norm.review === true,
      avg,
      items: ivPackHistoryItems(chosen, isProj),
      summary: summaryRes,
    };
    if (isProj && norm.projectId) record.projectId = norm.projectId;
    return { record, scores, avg };
  }

  function ivToAbandonedRecord(active, now) {
    const norm = ivNormalizeActive(active);
    if (!norm) return null;
    const isProj = norm.track === 'project';
    const prog = ivProgressInfo(norm);
    const rec = {
      id: norm.id,
      t: norm.t,
      abandonedAt: Number(now) || Date.now(),
      status: 'abandoned',
      track: norm.track,
      level: norm.level,
      lang: norm.lang,
      avg: null,
      i: norm.i,
      answeredCount: prog.answeredCount,
      items: ivPackHistoryItems(norm.items, isProj),
      summary: null,
    };
    if (isProj && norm.projectId) rec.projectId = norm.projectId;
    return rec;
  }

  // ---------------- Lưu nháp Writing theo giờ thật (đợt F & đợt I) ----------------
  const WRITE_DRAFT_MINUTES = { w_q15: 8, w_email: 10, w_essay: 30 };

  function writeDraftCreate(kind, item, opts) {
    if (!kind || !item || typeof item !== 'object') return null;
    const o = opts || {};
    const now = Number(o.now) || Date.now();
    const startedAt = Number(o.startedAt) || now;
    const minutes = Math.max(1, Math.round(Number(o.minutes) || WRITE_DRAFT_MINUTES[kind] || 10));
    const isQ15 = kind === 'w_q15' || Array.isArray(o.answer);
    const qLen = (item.questions && item.questions.length) || 5;
    const answer = isQ15
      ? (Array.isArray(o.answer) ? o.answer.map(x => String(x || '')) : Array.from({ length: qLen }, () => ''))
      : String(o.answer || '');
    return {
      kind: String(kind),
      item,
      answer,
      startedAt,
      minutes,
      updatedAt: now,
    };
  }

  function writeDraftUpdate(draft, answer, now) {
    if (!draft || typeof draft !== 'object' || !draft.item) return null;
    const nextAns = answer === undefined
      ? (Array.isArray(draft.answer) ? draft.answer.slice() : String(draft.answer || ''))
      : (Array.isArray(answer) ? answer.map(x => String(x || '')) : String(answer));
    return Object.assign({}, draft, {
      answer: nextAns,
      updatedAt: Number(now) || Date.now(),
    });
  }

  function writeDraftStatus(draft, now) {
    const tNow = now === undefined ? Date.now() : Number(now);
    if (!draft || typeof draft !== 'object' || !draft.item || !Number.isFinite(Number(draft.startedAt)) || Number(draft.startedAt) <= 0) {
      return { exists: false, expired: false, leftMs: 0, elapsedSec: 0, durationMs: 0, endAt: 0, words: 0, answeredCount: 0 };
    }
    const kind = String(draft.kind || '');
    const minutes = Math.max(1, Math.round(Number(draft.minutes) || WRITE_DRAFT_MINUTES[kind] || 10));
    const startedAt = Number(draft.startedAt);
    const durationMs = minutes * 60000;
    const endAt = startedAt + durationMs;
    const leftMs = Math.max(0, endAt - tNow);
    const expired = leftMs <= 0;
    const rawElapsed = Math.max(0, Math.round((tNow - startedAt) / 1000));
    const elapsedSec = Math.min(minutes * 60, rawElapsed);
    const isArr = Array.isArray(draft.answer);
    const answerText = isArr ? draft.answer.join(' ') : String(draft.answer || '');
    const words = countWords(answerText);
    const answeredCount = isArr ? draft.answer.filter(s => String(s || '').trim()).length : (answerText.trim() ? 1 : 0);
    return {
      exists: true,
      expired,
      leftMs,
      endAt,
      durationMs,
      elapsedSec,
      words,
      answeredCount,
      startedAt,
      minutes,
      kind,
      topic: String((draft.item && draft.item.topic) || ''),
    };
  }

  function writeDraftSet(draftMap, kind, draft) {
    const next = Object.assign({}, draftMap && typeof draftMap === 'object' ? draftMap : {});
    if (kind && draft) next[kind] = draft;
    return next;
  }

  function writeDraftClear(draftMap, kind) {
    const next = Object.assign({}, draftMap && typeof draftMap === 'object' ? draftMap : {});
    if (kind) delete next[kind];
    return next;
  }

  function writeDraftList(draftMap, now) {
    if (!draftMap || typeof draftMap !== 'object') return [];
    const out = [];
    Object.keys(draftMap).forEach(kind => {
      const draft = draftMap[kind];
      const status = writeDraftStatus(draft, now);
      if (status.exists) out.push({ kind, draft, status });
    });
    out.sort((a, b) => (Number(b.draft.updatedAt) || 0) - (Number(a.draft.updatedAt) || 0));
    return out;
  }

  // ---------------- Học từ mới & kho TOEIC/IELTS (mục 4) ----------------
  // Trần 150: Cài đặt chỉ cho tối đa 50 từ/ngày, riêng đợt tập trung từ IT (kế hoạch Endava) có thể giao hơn 50 từ một ngày.
  function dailyNewQuota(dayObj, limit) {
    const lim = Math.max(1, Math.min(150, Math.round(Number(limit) || 10)));
    const learned = Math.max(0, Math.round(Number(dayObj && dayObj.newLearned) || 0));
    return { limit: lim, learned, remaining: Math.max(0, lim - learned) };
  }

  function newVocabStats(vocab, dayObj, limit) {
    const list = Array.isArray(vocab) ? vocab : [];
    const byAlbum = new Map();
    let pending = 0, wantLearn = 0, learnedFromAlbums = 0, knownCount = 0, notNeeded = 0;
    list.forEach(w => {
      if (!w) return;
      if (isNotNeededWord(w)) {
        // Từ "Không cần học" không tính chờ học, chỉ đếm riêng theo album để còn tìm lại được.
        notNeeded++;
        if (w.album) {
          const cur0 = byAlbum.get(w.album) || { album: w.album, key: w.album, total: 0, pending: 0, wantLearn: 0, learned: 0, known: 0, notNeeded: 0 };
          cur0.total++;
          cur0.notNeeded = (cur0.notNeeded || 0) + 1;
          byAlbum.set(w.album, cur0);
        }
        return;
      }
      const isNew = isNewWord(w);
      if (isNew) {
        pending++;
        if (w.wantLearn) wantLearn++;
      } else if (w.status === 'known') {
        knownCount++;
      } else if (w.album || w.learnedAt) {
        learnedFromAlbums++;
      }
      if (w.album || isNew) {
        const key = w.album || '__unassigned__';
        const cur = byAlbum.get(key) || { album: w.album || '', key, total: 0, pending: 0, wantLearn: 0, learned: 0, known: 0, notNeeded: 0 };
        cur.total++;
        if (isNew) {
          cur.pending++;
          if (w.wantLearn) cur.wantLearn++;
        } else if (w.status === 'known') {
          cur.known++;
        } else {
          cur.learned++;
        }
        byAlbum.set(key, cur);
      }
    });
    return {
      pending,
      wantLearn,
      learnedFromAlbums,
      knownCount,
      notNeeded,
      albums: Array.from(byAlbum.values()),
      quota: dailyNewQuota(dayObj, limit),
    };
  }

  // Chọn từ mới cho lượt học: ưu tiên từ người dùng đã chọn ở "Lướt nhanh album" (wantLearn) trước.
  // techOrder (tùy chọn): thứ tự chủ đề của bộ IT, xem newWordsList.
  function pickNewWordsForSession(vocab, album, count, excludeIds, techOrder) {
    const excl = excludeIds instanceof Set ? excludeIds : new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const pool = newWordsList(vocab, album, techOrder).filter(w => !excl.has(w.id));
    const wanted = pool.filter(w => w.wantLearn);
    const rest = pool.filter(w => !w.wantLearn);
    return wanted.concat(rest).slice(0, Math.max(0, Number(count) || 0));
  }

  // Hoàn tất học 1 từ mới: chuyển vào hộp 1, hẹn ôn ngày mai, lưu đầy đủ thông tin thẻ học.
  function completeNewWord(w, card, today) {
    const k = today || dayKey();
    const n = Object.assign({}, w);
    n.status = 'learning';
    n.box = 1;
    n.due = addDays(k, 1);
    n.learnedAt = k;
    n.last = k;
    n.n = (n.n || 0) + 1;
    n.ok = (n.ok || 0) + 1;
    n.pending = false;
    delete n.wantLearn;
    delete n.learnCard;
    if (card && typeof card === 'object') {
      if (card.word) n.word = String(card.word).trim();
      if (card.ipa) n.ipa = String(card.ipa).trim();
      if (card.phonetic_vi) n.phonetic_vi = String(card.phonetic_vi).trim();
      if (card.pos) n.pos = normPos(card.pos);
      if (card.meaning_vi) n.meaning = String(card.meaning_vi).trim();
      if (card.definition_en) n.definition_en = String(card.definition_en).trim();
      if (card.explain_vi) n.explain_vi = String(card.explain_vi).trim();
      if (card.mnemonic_vi) n.mnemonic_vi = String(card.mnemonic_vi).trim();
      if (card.etymology_vi) n.etymology_vi = String(card.etymology_vi).trim();
      if (Array.isArray(card.word_family) && card.word_family.length) n.word_family = card.word_family.slice(0, 4);
      if (Array.isArray(card.collocations) && card.collocations.length) n.collocations = card.collocations.slice(0, 4);
      if (Array.isArray(card.examples) && card.examples.length) n.examples = card.examples.slice(0, 3);
      if (Array.isArray(card.synonyms) && card.synonyms.length) n.synonyms = card.synonyms.slice(0, 4);
      if (Array.isArray(card.antonyms) && card.antonyms.length) n.antonyms = card.antonyms.slice(0, 4);
    }
    return n;
  }

  // Kiểm tra một từ đã có giải thích + cách nhớ (ưu tiên gốc/phiên âm Latin) để ôn tập hay chưa.
  function hasWordMemoryGuide(w) {
    if (!w || typeof w !== 'object') return false;
    return Boolean(
      (typeof w.explain_vi === 'string' && w.explain_vi.trim()) ||
      (typeof w.phonetic_vi === 'string' && w.phonetic_vi.trim())
    );
  }

  // Gắn kết quả word_explain vào một từ đang ôn, giữ nguyên hộp Leitner, hạn ôn và nghĩa sẵn có.
  function applyWordMemoryGuide(w, guide) {
    const n = Object.assign({}, w || {});
    if (!guide || typeof guide !== 'object') return n;
    if (guide.ipa && !String(n.ipa || '').trim()) n.ipa = String(guide.ipa).trim();
    else if (guide.ipa && !String(n.ipa || '').includes('/')) n.ipa = String(guide.ipa).trim();
    if (guide.phonetic_vi) n.phonetic_vi = String(guide.phonetic_vi).trim();
    if (guide.pos && !String(n.pos || '').trim()) n.pos = normPos(guide.pos);
    if ((guide.meaning_vi || guide.meaning) && !String(n.meaning || '').trim()) {
      n.meaning = String(guide.meaning_vi || guide.meaning).trim();
    }
    if (guide.definition_en) n.definition_en = String(guide.definition_en).trim();
    if (guide.explain_vi) n.explain_vi = String(guide.explain_vi).trim();
    if (guide.etymology_vi !== undefined) {
      const ety = String(guide.etymology_vi || '').trim();
      if (ety) n.etymology_vi = ety;
    }
    if (guide.mnemonic_vi) n.mnemonic_vi = String(guide.mnemonic_vi).trim();
    if (Array.isArray(guide.word_family) && guide.word_family.length) n.word_family = guide.word_family.slice(0, 4);
    if (Array.isArray(guide.collocations) && guide.collocations.length) n.collocations = guide.collocations.slice(0, 4);
    if (Array.isArray(guide.examples) && guide.examples.length) n.examples = guide.examples.slice(0, 3);
    if (Array.isArray(guide.synonyms) && guide.synonyms.length) n.synonyms = guide.synonyms.slice(0, 4);
    if (Array.isArray(guide.antonyms) && guide.antonyms.length) n.antonyms = guide.antonyms.slice(0, 4);
    return n;
  }

  // "Đã biết rồi": chuyển thẳng vào hộp 4, không tính vào hạn mức từ mới trong ngày.
  function markWordKnown(w, today) {
    const k = today || dayKey();
    const n = Object.assign({}, w);
    n.status = 'known';
    n.box = 4;
    n.due = addDays(k, BOX_DAYS[4]);
    n.knownAt = k;
    n.pending = false;
    delete n.wantLearn;
    // Thẻ học soạn sẵn bị bỏ, nhưng giữ lại nghĩa để từ này còn vào được các trò ôn (trò nào cũng cần nghĩa).
    const c = n.learnCard;
    if (c && typeof c === 'object') {
      if (!String(n.meaning || '').trim() && typeof c.meaning_vi === 'string' && c.meaning_vi.trim()) n.meaning = c.meaning_vi.trim();
      if (!String(n.pos || '').trim() && c.pos) n.pos = normPos(c.pos);
    }
    delete n.learnCard;
    return n;
  }

  function markWordWantLearn(w) {
    const n = Object.assign({}, w);
    n.status = 'new';
    n.wantLearn = true;
    delete n.notNeeded;
    delete n.notNeededAt;
    return n;
  }

  // "Không cần học": từ người học thấy không hợp. Không vào hộp, không vào game ôn, không hiện ở Học từ mới.
  // Chỉ dùng cho từ chưa ôn lần nào (gọi từ Lướt nhanh, bước 1 Học từ mới, tab Từ mới).
  function markWordNotNeeded(w, today) {
    const k = today || dayKey();
    const n = Object.assign({}, w);
    n.status = 'new';
    n.box = 1;
    n.due = k;
    n.notNeeded = true;
    n.notNeededAt = k;
    n.pending = false;
    delete n.wantLearn;
    delete n.knownAt;
    delete n.ivl;
    delete n.boxSetAt;
    return n;
  }
  function unmarkWordNotNeeded(w) {
    const n = Object.assign({}, w);
    delete n.notNeeded;
    delete n.notNeededAt;
    return n;
  }
  // Chuyển một lần (5/12/2026): ở bộ Phỏng vấn IT, nút "Đã biết" của Lướt nhanh được người học dùng cho từ
  // thấy không hợp. Từ IT status 'known' chưa ôn lần nào (n = 0) chuyển sang "Không cần học" để khỏi vào game ôn.
  // Từ thường và từ IT đã ôn ít nhất một lần giữ nguyên.
  function techKnownToNotNeeded(vocab, today) {
    let changed = 0;
    const out = (Array.isArray(vocab) ? vocab : []).map(w => {
      if (!w || !isTechWord(w) || w.status !== 'known' || (Number(w.n) || 0) > 0) return w;
      changed++;
      return markWordNotNeeded(w, today);
    });
    return { vocab: out, changed };
  }

  function unmarkWordSkim(w, prevSnapshot) {
    if (prevSnapshot && typeof prevSnapshot === 'object') {
      const back = Object.assign({}, prevSnapshot);
      // Nghĩa AI soạn tới sau lúc bấm thì giữ lại, hoàn tác không làm mất.
      if (w && !String(back.meaning || '').trim() && String(w.meaning || '').trim()) {
        back.meaning = w.meaning;
        if (!String(back.pos || '').trim() && w.pos) back.pos = w.pos;
      }
      return back;
    }
    const n = Object.assign({}, w);
    n.status = 'new';
    n.box = 1;
    delete n.wantLearn;
    delete n.knownAt;
    delete n.notNeeded;
    delete n.notNeededAt;
    return n;
  }

  // Lướt nhanh album: nghĩa để nhận ra từ trong nháy mắt. Từ album chủ đề lúc nhập chỉ có chữ,
  // nên lấy nghĩa đã có trong sổ, rồi tới nghĩa trên thẻ học soạn sẵn; vẫn trống thì AI soạn theo lô (word_gloss_batch).
  function wordSkimMeaning(w) {
    if (!w) return '';
    const m = String(w.meaning || '').trim();
    if (m) return m;
    const c = w.learnCard;
    return c && typeof c === 'object' && typeof c.meaning_vi === 'string' ? c.meaning_vi.trim() : '';
  }
  // Lô từ cần AI soạn nghĩa: tính từ từ đang xem trở đi, bỏ từ đã có nghĩa và từ trong skipIds (đang soạn hoặc vừa lỗi).
  function pickGlossBatch(list, fromIdx, size, skipIds) {
    const skip = skipIds instanceof Set ? skipIds : new Set(skipIds || []);
    const src = Array.isArray(list) ? list : [];
    const lim = Math.max(0, Number(size) || 0);
    const out = [];
    for (let i = Math.max(0, Number(fromIdx) || 0); i < src.length && out.length < lim; i++) {
      const w = src[i];
      if (!w || !w.id || skip.has(w.id) || wordSkimMeaning(w)) continue;
      out.push(w);
    }
    return out;
  }
  // Ghi nghĩa AI soạn vào từ trong sổ. Chỉ điền ô đang trống, không đè nghĩa hay loại từ đã có.
  function applyWordGloss(w, g) {
    if (!w || !g) return w;
    const meaning = String(g.meaning || g.meaning_vi || '').replace(/\s+/g, ' ').trim();
    if (!meaning || String(w.meaning || '').trim()) return w;
    const n = Object.assign({}, w, { meaning });
    const pos = normPos(g.pos || '');
    if (pos && !String(w.pos || '').trim()) n.pos = pos;
    return n;
  }

  // Một nghĩa ngắn để làm phương án trắc nghiệm: bỏ phần sau ";" hoặc trong ngoặc, dài quá thì giữ 1–2 nghĩa đầu.
  // Mục đích: phương án đúng không được dài và "đủ ý" hơn hẳn các phương án nhiễu (người học đoán theo độ dài là trúng).
  function shortSense(s, maxLen) {
    const lim = maxLen || 30;
    let t = String(s || '').replace(/\s+/g, ' ').trim();
    t = t.split(/\s*[;(\[]\s*/)[0].replace(/[\s.,:]+$/, '').trim();
    if (t.length <= lim) return t;
    const parts = t.split(/\s*,\s*/).filter(Boolean);
    let out = parts[0] || t;
    for (let i = 1; i < parts.length && (out + ', ' + parts[i]).length <= lim; i++) out += ', ' + parts[i];
    return out;
  }
  // Ghép đáp án đúng với 3 phương án nhiễu có độ dài gần bằng nó.
  // distractors: phương án nhiễu AI soạn (ưu tiên); pool: nghĩa của các từ khác trong sổ (dự phòng, cùng loại từ càng tốt).
  function balancedMeaningOptions(correct, distractors, pool) {
    const key = s => stripDiacritics(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    let c = shortSense(correct);
    const cKey = key(c);
    const cands = [];
    const seen = new Set([cKey]);
    const add = (s, ai) => {
      const t = shortSense(s);
      const k = key(t);
      if (!t || !k || seen.has(k) || k.includes(cKey) || cKey.includes(k)) return;
      seen.add(k);
      cands.push({ t, ai });
    };
    (distractors || []).forEach(d => add(d, true));
    (pool || []).forEach(p => add(p, false));
    const pick = len => cands
      .map((x, i) => ({ t: x.t, i, score: Math.abs(x.t.length - len) + (x.ai ? 0 : 6) }))
      .sort((a, b) => a.score - b.score || a.i - b.i)
      .slice(0, 3).map(x => x.t);
    let ds = pick(c.length);
    // Vẫn dài hẳn so với mọi phương án nhiễu: rút về nghĩa đầu tiên.
    const maxD = ds.reduce((m, d) => Math.max(m, d.length), 0);
    if (ds.length && c.length > maxD * 1.3 && c.includes(',')) {
      c = c.split(/\s*,\s*/)[0];
      ds = pick(c.length);
    }
    return { correct: c, distractors: ds };
  }

  // pool (tùy chọn): nghĩa của các từ khác để có thêm phương án nhiễu cùng độ dài.
  function buildGuessOptions(card, seed, rand, pool) {
    const meaning = String((card && (card.meaning_vi || card.meaning)) || '').trim();
    const rawDist = (card && Array.isArray(card.distractors_vi)) ? card.distractors_vi : [];
    const b = balancedMeaningOptions(meaning, rawDist, pool);
    const opts = b.correct ? [b.correct].concat(b.distractors) : b.distractors.slice();
    const r = rand || rng(hashStr((card && (card.wordId || card.word) || 'w') + ':' + (seed || 0)));
    const shuffled = shuffle(opts, r);
    return { options: shuffled, answer: shuffled.indexOf(b.correct) };
  }
  // Nghĩa của các từ khác trong sổ, ưu tiên cùng loại từ, để làm phương án nhiễu dự phòng.
  function meaningPool(vocab, card, limit) {
    const word = String((card && card.word) || '').toLowerCase();
    const pos = String((card && card.pos) || '').toLowerCase();
    const list = (Array.isArray(vocab) ? vocab : []).filter(w => w && w.meaning && String(w.word || '').toLowerCase() !== word);
    const same = list.filter(w => pos && String(w.pos || '').toLowerCase() === pos);
    const other = list.filter(w => !(pos && String(w.pos || '').toLowerCase() === pos));
    return same.concat(other).slice(0, limit || 80).map(w => w.meaning);
  }

  const VI_STOP_WORDS = new Set(['su', 'viec', 'cach', 'cua', 'mot', 'nhung', 'cac', 'cho', 'voi', 'trong', 'nguoi', 'dieu', 'tinh', 'lam', 'co', 'bi', 'duoc', 'hay', 'hoac', 'va', 'la']);
  function matchNewWordGuess(typed, meaningVi) {
    const u = stripDiacritics(typed).replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    const m = stripDiacritics(meaningVi).replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!u || !m || u.length < 2) return false;
    if (m.includes(u) || u.includes(m)) return true;
    const uTokens = u.split(' ').filter(t => t.length >= 2 && !VI_STOP_WORDS.has(t));
    const mTokens = new Set(m.split(' ').filter(t => t.length >= 2 && !VI_STOP_WORDS.has(t)));
    if (!uTokens.length || !mTokens.size) return false;
    const hits = uTokens.filter(t => mTokens.has(t)).length;
    return hits >= Math.min(2, mTokens.size) || (hits >= 1 && uTokens.length === 1 && mTokens.size <= 3);
  }

  // Tách câu thành các đoạn để tô sáng từ mục tiêu (kể cả biến thể thêm hậu tố -s/-ed/-ing/-er/-ly) một cách an toàn.
  function splitHighlight(sentence, word) {
    const text = String(sentence || '');
    const w = String(word || '').trim();
    if (!text || !w) return [{ text, hit: false }];
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stems = [escRe(w)];
    if (!w.includes(' ') && w.length >= 4) {
      const noE = w.endsWith('e') ? w.slice(0, -1) : w;
      const noY = w.endsWith('y') ? w.slice(0, -1) + 'i' : null;
      stems.push(escRe(noE) + '(?:s|es|ed|ing|er|ers|est|ly|al|tion|ation|ment|ity|ive)?');
      if (noY) stems.push(escRe(noY) + '(?:es|ed|er|est|ly)');
    }
    const re = new RegExp('\\b(?:' + stems.join('|') + ')\\b', 'gi');
    const out = [];
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out.push({ text: text.slice(last, m.index), hit: false });
      out.push({ text: m[0], hit: true });
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    if (last < text.length) out.push({ text: text.slice(last), hit: false });
    return out.length ? out : [{ text, hit: false }];
  }

  // Dựng bộ câu ôn trộn lẫn cuối lượt học từ mới (mỗi từ vừa học ít nhất 1 câu, trộn 3 dạng).
  function buildNewWordMixQuestions(learnedItems, allVocab, rand) {
    const items = Array.isArray(learnedItems) ? learnedItems.filter(x => x && x.card) : [];
    if (!items.length) return [];
    const r = rand || Math.random;
    const wordPool = [];
    const seenPool = new Set();
    items.forEach(x => {
      const w = String((x.card && x.card.word) || (x.wordObj && x.wordObj.word) || '').trim();
      if (w && !seenPool.has(w.toLowerCase())) { seenPool.add(w.toLowerCase()); wordPool.push(w); }
    });
    (Array.isArray(allVocab) ? allVocab : []).forEach(v => {
      const w = String((v && v.word) || '').trim();
      if (w && !seenPool.has(w.toLowerCase()) && wordPool.length < 40) { seenPool.add(w.toLowerCase()); wordPool.push(w); }
    });

    const makeWordToMeaning = (it, salt) => {
      const g = buildGuessOptions(it.card, 'mix-w2m-' + salt, r, meaningPool(allVocab, it.card));
      return {
        type: 'word_to_meaning',
        wordId: (it.wordObj && it.wordObj.id) || it.card.wordId,
        word: it.card.word,
        ipa: it.card.ipa || '',
        pos: it.card.pos || '',
        prompt: 'Chọn nghĩa đúng của từ này:',
        options: g.options,
        answer: g.answer,
        explain_vi: it.card.meaning_vi + (it.card.mnemonic_vi ? ' · ' + it.card.mnemonic_vi : ''),
      };
    };

    const makeFill = (it) => {
      const cf = it.card.check_fill;
      if (!cf || !cf.sentence || !Array.isArray(cf.options) || cf.options.length < 2) return null;
      const ansWord = cf.options[cf.answer];
      const opts = shuffle(cf.options, r);
      return {
        type: 'fill',
        wordId: (it.wordObj && it.wordObj.id) || it.card.wordId,
        word: it.card.word,
        sentence: cf.sentence,
        prompt: 'Chọn từ điền vào chỗ trống:',
        options: opts,
        answer: opts.indexOf(ansWord),
        explain_vi: cf.explain_vi || it.card.meaning_vi,
      };
    };

    const makeMeaningToWord = (it) => {
      const target = String(it.card.word || '').trim();
      const cand = [];
      const seen = new Set([target.toLowerCase()]);
      const cfOpts = (it.card.check_fill && Array.isArray(it.card.check_fill.options)) ? it.card.check_fill.options : [];
      shuffle(wordPool, r).concat(shuffle(cfOpts, r)).forEach(w => {
        const s = String(w || '').trim();
        if (!s || seen.has(s.toLowerCase()) || cand.length >= 3) return;
        seen.add(s.toLowerCase());
        cand.push(s);
      });
      if (cand.length < 3) return null;
      const opts = shuffle([target].concat(cand), r);
      return {
        type: 'meaning_to_word',
        wordId: (it.wordObj && it.wordObj.id) || it.card.wordId,
        word: target,
        meaning_vi: it.card.meaning_vi,
        definition_en: it.card.definition_en || '',
        prompt: 'Từ tiếng Anh nào có nghĩa là:',
        options: opts,
        answer: opts.indexOf(target),
        explain_vi: target + (it.card.ipa ? ' ' + it.card.ipa : '') + ' — ' + it.card.meaning_vi,
      };
    };

    const ordered = shuffle(items, r);
    const qs = [];
    ordered.forEach((it, idx) => {
      const mod = idx % 3;
      let q = null;
      if (mod === 0) q = makeFill(it) || makeWordToMeaning(it, idx);
      else if (mod === 1) q = makeMeaningToWord(it) || makeWordToMeaning(it, idx);
      else q = makeWordToMeaning(it, idx);
      if (q) qs.push(q);
    });
    if (ordered.length === 1) {
      const extra = makeWordToMeaning(ordered[0], 99);
      if (extra && (!qs[0] || qs[0].type !== 'word_to_meaning')) qs.push(extra);
    }
    return qs;
  }

  // ---------------- DSA nộp code: cấu trúc dữ liệu, so sánh sâu, phán quyết & thống kê (mục 6) ----------------
  const DSA_TAGS = [
    { id: 'array-hash', label: 'Mảng / Hash' },
    { id: 'two-pointers', label: 'Hai con trỏ' },
    { id: 'sliding-window', label: 'Cửa sổ trượt' },
    { id: 'stack', label: 'Stack' },
    { id: 'binary-search', label: 'Binary Search' },
    { id: 'linked-list', label: 'Danh sách liên kết' },
    { id: 'tree', label: 'Cây nhị phân' },
    { id: 'graph', label: 'Đồ thị / BFS / DFS' },
    { id: 'dp', label: 'Quy hoạch động' },
    { id: 'interval', label: 'Khoảng (Interval)' },
    { id: 'heap', label: 'Heap' },
    { id: 'string', label: 'Chuỗi' },
    { id: 'prefix-sum', label: 'Prefix sum' },
    { id: 'matrix', label: 'Ma trận' },
    { id: 'backtracking', label: 'Đệ quy / Backtracking' },
    { id: 'bit', label: 'Thao tác bit' },
  ];
  const DSA_TAG_LABELS = Object.fromEntries(DSA_TAGS.map(t => [t.id, t.label]));

  class ListNode {
    constructor(val = 0, next = null) {
      this.val = val;
      this.next = next;
    }
  }
  class TreeNode {
    constructor(val = 0, left = null, right = null) {
      this.val = val;
      this.left = left;
      this.right = right;
    }
  }

  function arrayToList(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    const dummy = new ListNode(0);
    let cur = dummy;
    for (let i = 0; i < arr.length; i++) {
      cur.next = new ListNode(arr[i]);
      cur = cur.next;
    }
    return dummy.next;
  }

  function listToArray(head, maxLen) {
    const lim = maxLen === undefined ? 10000 : maxLen;
    if (head === null || head === undefined) return [];
    const out = [];
    const seen = new Set();
    let cur = head;
    while (cur !== null && cur !== undefined) {
      if (typeof cur !== 'object' || !('val' in cur)) {
        throw new Error('Giá trị trả về không phải ListNode hợp lệ');
      }
      if (seen.has(cur)) throw new Error('Phát hiện chu trình trong danh sách liên kết trả về');
      if (out.length >= lim) throw new Error('Danh sách liên kết trả về quá dài (>' + lim + ' nút)');
      seen.add(cur);
      out.push(cur.val);
      cur = cur.next === undefined ? null : cur.next;
    }
    return out;
  }

  function arrayToTree(arr) {
    if (!Array.isArray(arr) || !arr.length || arr[0] === null || arr[0] === undefined) return null;
    const root = new TreeNode(arr[0]);
    const q = [root];
    let head = 0;
    let i = 1;
    while (head < q.length && i < arr.length) {
      const node = q[head++];
      if (i < arr.length && arr[i] !== null && arr[i] !== undefined) {
        node.left = new TreeNode(arr[i]);
        q.push(node.left);
      }
      i++;
      if (i < arr.length && arr[i] !== null && arr[i] !== undefined) {
        node.right = new TreeNode(arr[i]);
        q.push(node.right);
      }
      i++;
    }
    return root;
  }

  function treeToArray(root, maxNodes) {
    const lim = maxNodes === undefined ? 10000 : maxNodes;
    if (root === null || root === undefined) return [];
    if (typeof root !== 'object' || !('val' in root)) {
      throw new Error('Giá trị trả về không phải TreeNode hợp lệ');
    }
    const out = [];
    const seen = new Set();
    const q = [root];
    let head = 0;
    let count = 0;
    while (head < q.length) {
      const node = q[head++];
      if (node === null || node === undefined) {
        out.push(null);
        continue;
      }
      if (typeof node !== 'object' || !('val' in node)) {
        throw new Error('Nút con trong cây trả về không phải TreeNode hợp lệ');
      }
      if (seen.has(node)) throw new Error('Phát hiện chu trình trong cây trả về');
      count++;
      if (count > lim) throw new Error('Cây trả về quá lớn (>' + lim + ' nút)');
      seen.add(node);
      out.push(node.val);
      q.push(node.left === undefined ? null : node.left);
      q.push(node.right === undefined ? null : node.right);
    }
    while (out.length && out[out.length - 1] === null) out.pop();
    return out;
  }

  function dsaClone(val) {
    if (val === null || val === undefined || typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.map(dsaClone);
    const out = {};
    Object.keys(val).forEach(k => { out[k] = dsaClone(val[k]); });
    return out;
  }

  function dsaPrepArgs(rawArgs, problem) {
    const args = dsaClone(Array.isArray(rawArgs) ? rawArgs : []);
    const pTypes = problem && problem.types && Array.isArray(problem.types.params) ? problem.types.params : [];
    return args.map((arg, i) => {
      const tp = pTypes[i];
      if (tp === 'list') return arrayToList(arg);
      if (tp === 'tree') return arrayToTree(arg);
      return arg;
    });
  }

  function dsaConvertOutput(value, problem) {
    const ret = problem && problem.types ? problem.types.return : 'raw';
    if (ret === 'list') return listToArray(value);
    if (ret === 'tree') return treeToArray(value);
    return value;
  }

  function dsaDeepEqual(a, b) {
    if (a === b) return true;
    if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const aArr = Array.isArray(a);
    const bArr = Array.isArray(b);
    if (aArr !== bArr) return false;
    if (aArr) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!dsaDeepEqual(a[i], b[i])) return false;
      }
      return true;
    }
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
      const k = ka[i];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!dsaDeepEqual(a[k], b[k])) return false;
    }
    return true;
  }

  function dsaFloatEqual(a, b, eps) {
    const tol = eps === undefined ? 1e-5 : eps;
    if (typeof a === 'number' && typeof b === 'number') {
      if (Number.isNaN(a) && Number.isNaN(b)) return true;
      if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b;
      return Math.abs(a - b) <= tol;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!dsaFloatEqual(a[i], b[i], tol)) return false;
      }
      return true;
    }
    return dsaDeepEqual(a, b);
  }

  function dsaCanonical(val) {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    const tp = typeof val;
    if (tp === 'number') return Number.isNaN(val) ? 'n:NaN' : 'n:' + (Object.is(val, -0) ? 0 : val);
    if (tp === 'boolean') return 'b:' + (val ? '1' : '0');
    if (tp === 'string') return 's:' + JSON.stringify(val);
    if (Array.isArray(val)) return '[' + val.map(dsaCanonical).join(',') + ']';
    if (tp === 'object') {
      const keys = Object.keys(val).sort();
      return '{' + keys.map(k => JSON.stringify(k) + ':' + dsaCanonical(val[k])).join(',') + '}';
    }
    return String(val);
  }

  function dsaCmpCanonical(x, y) {
    const sx = dsaCanonical(x);
    const sy = dsaCanonical(y);
    return sx < sy ? -1 : sx > sy ? 1 : 0;
  }

  function dsaCompare(actual, expected, mode) {
    const m = mode || 'exact';
    if (m === 'float') return dsaFloatEqual(actual, expected);
    if (m === 'unordered') {
      if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== expected.length) return false;
      const sa = actual.slice().sort(dsaCmpCanonical);
      const se = expected.slice().sort(dsaCmpCanonical);
      return dsaDeepEqual(sa, se);
    }
    if (m === 'unordered-2d') {
      if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== expected.length) return false;
      if (!actual.every(Array.isArray) || !expected.every(Array.isArray)) return false;
      const sa = actual.map(row => row.slice().sort(dsaCmpCanonical)).sort(dsaCmpCanonical);
      const se = expected.map(row => row.slice().sort(dsaCmpCanonical)).sort(dsaCmpCanonical);
      return dsaDeepEqual(sa, se);
    }
    return dsaDeepEqual(actual, expected);
  }

  function dsaFormatValue(val, maxLen) {
    const lim = maxLen === undefined ? 240 : maxLen;
    if (val === undefined) return 'undefined';
    if (typeof val === 'number' && Number.isNaN(val)) return 'NaN';
    let s;
    try {
      s = JSON.stringify(val);
    } catch (e) {
      s = String(val);
    }
    if (s === undefined) s = String(val);
    return s.length > lim ? s.slice(0, lim - 1) + '…' : s;
  }

  function dsaVerdict(results, timedOut, runtimeError, compileError) {
    if (compileError) return 'Compile Error';
    if (timedOut) return 'Time Limit';
    const list = Array.isArray(results) ? results : [];
    if (list.some(r => r && r.status === 'TLE')) return 'Time Limit';
    if (runtimeError || list.some(r => r && r.status === 'RE')) return 'Runtime Error';
    if (list.length > 0 && list.every(r => r && r.passed)) return 'Accepted';
    return 'Wrong Answer';
  }

  function dsaEvaluateRun(rawRun, tests, problem) {
    const run = rawRun || {};
    const list = Array.isArray(tests) ? tests : [];
    const mode = (problem && problem.compare) || 'exact';
    if (run.compileError) {
      return {
        verdict: 'Compile Error',
        passed: 0,
        total: list.length,
        totalMs: Number(run.totalMs) || 0,
        error: String(run.error || (typeof run.compileError === 'string' ? run.compileError : 'Lỗi biên dịch C++.')),
        results: [],
      };
    }
    if (run.timedOut) {
      return {
        verdict: 'Time Limit',
        passed: 0,
        total: list.length,
        totalMs: Number(run.totalMs) || 0,
        error: run.error || 'Quá thời gian cho phép (vòng lặp vô hạn hoặc thuật toán quá chậm).',
        results: [],
      };
    }
    if (run.error && (!Array.isArray(run.results) || !run.results.length)) {
      return {
        verdict: 'Runtime Error',
        passed: 0,
        total: list.length,
        totalMs: Number(run.totalMs) || 0,
        error: String(run.error),
        results: [],
      };
    }
    const rawRes = Array.isArray(run.results) ? run.results : [];
    const evaluated = list.map((tc, i) => {
      const r = rawRes[i];
      if (!r) {
        return { index: i, sample: !!tc.sample, passed: false, status: 'RE', input: tc.args, expected: tc.expected, actual: undefined, error: 'Không nhận được kết quả cho test này', ms: 0, stdout: '' };
      }
      if (r.status === 'TLE') {
        return { index: i, sample: !!tc.sample, passed: false, status: 'TLE', input: tc.args, expected: tc.expected, actual: undefined, error: r.error || 'Quá thời gian', ms: Number(r.ms) || 0, stdout: String(r.stdout || '') };
      }
      if (r.ok_run === false || r.error) {
        return { index: i, sample: !!tc.sample, passed: false, status: 'RE', input: tc.args, expected: tc.expected, actual: undefined, error: String(r.error || 'Lỗi khi chạy'), ms: Number(r.ms) || 0, stdout: String(r.stdout || '') };
      }
      const passed = dsaCompare(r.actual, tc.expected, mode);
      return {
        index: i,
        sample: !!tc.sample,
        passed,
        status: passed ? 'OK' : 'WA',
        input: tc.args,
        expected: tc.expected,
        actual: r.actual,
        error: '',
        ms: Number(r.ms) || 0,
        stdout: String(r.stdout || ''),
      };
    });
    const passed = evaluated.filter(r => r.passed).length;
    const totalMs = Number(run.totalMs) || Math.round(evaluated.reduce((a, r) => a + (r.ms || 0), 0) * 100) / 100;
    const verdict = dsaVerdict(evaluated, false, run.error, false);
    return { verdict, passed, total: list.length, totalMs, error: run.error ? String(run.error) : '', results: evaluated };
  }

  function dsaCamelToSnake(name) {
    return String(name || '')
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
      .toLowerCase();
  }

  const DSA_CPP_SCALARS = new Set(['int', 'long long', 'double', 'bool', 'char', 'string', 'ListNode*', 'TreeNode*']);
  function dsaNormalizeCppType(raw) {
    let s = String(raw || '').trim().replace(/\s+/g, ' ');
    s = s.replace(/\s*\*\s*/g, '*').replace(/\s*<\s*/g, '<').replace(/\s*>\s*/g, '>');
    s = s.replace(/^std::/, '').replace(/<std::/g, '<');
    return s;
  }
  function dsaIsValidCppType(raw, depth) {
    const d = depth || 0;
    if (d > 3) return false;
    const t = dsaNormalizeCppType(raw);
    if (DSA_CPP_SCALARS.has(t)) return true;
    if (t.startsWith('vector<') && t.endsWith('>')) {
      return dsaIsValidCppType(t.slice(7, -1), d + 1);
    }
    return false;
  }
  function dsaCppParamDecl(type, name) {
    const t = dsaNormalizeCppType(type);
    const nm = String(name || 'arg').trim();
    if (t.startsWith('vector<')) return t + '& ' + nm;
    return t + ' ' + nm;
  }
  function dsaCppDefaultReturn(retType) {
    const t = dsaNormalizeCppType(retType);
    if (t === 'bool') return 'false';
    if (t === 'double') return '0.0';
    if (t === 'char') return "'\\0'";
    if (t === 'string') return '""';
    if (t === 'ListNode*' || t === 'TreeNode*') return 'nullptr';
    if (t.startsWith('vector<')) return '{}';
    return '0';
  }

  function dsaStarterCode(problem, lang) {
    if (!problem) return '';
    const fn = problem.fn || 'solve';
    const params = Array.isArray(problem.params) ? problem.params : [];
    const pTypes = problem.types && Array.isArray(problem.types.params) ? problem.types.params : [];
    const rType = problem.types ? problem.types.return : 'raw';
    const usesList = pTypes.includes('list') || rType === 'list';
    const usesTree = pTypes.includes('tree') || rType === 'tree';
    if (lang === 'cpp') {
      if (problem.cpp && typeof problem.cpp.starter === 'string' && problem.cpp.starter.trim()) {
        return problem.cpp.starter.endsWith('\n') ? problem.cpp.starter : problem.cpp.starter + '\n';
      }
      const cppParams = (problem.cpp && Array.isArray(problem.cpp.params)) ? problem.cpp.params : [];
      const cppRet = (problem.cpp && problem.cpp.return)
        ? dsaNormalizeCppType(problem.cpp.return)
        : (rType === 'list' ? 'ListNode*' : rType === 'tree' ? 'TreeNode*' : 'int');
      const sigParams = params.map((nm, i) => {
        const tp = cppParams[i]
          ? dsaNormalizeCppType(cppParams[i])
          : (pTypes[i] === 'list' ? 'ListNode*' : pTypes[i] === 'tree' ? 'TreeNode*' : 'int');
        return dsaCppParamDecl(tp, nm);
      }).join(', ');
      const notes = [];
      if (usesList || cppParams.some(t => dsaNormalizeCppType(t) === 'ListNode*') || cppRet === 'ListNode*') {
        notes.push('// struct ListNode { int val; ListNode* next; ... }; đã khai báo sẵn (đầu vào/ra tự chuyển đổi với mảng).');
      }
      if (usesTree || cppParams.some(t => dsaNormalizeCppType(t) === 'TreeNode*') || cppRet === 'TreeNode*') {
        notes.push('// struct TreeNode { int val; TreeNode* left; TreeNode* right; ... }; đã khai báo sẵn (đầu vào/ra tự chuyển đổi với mảng).');
      }
      return (notes.length ? notes.join('\n') + '\n' : '') +
        'class Solution {\npublic:\n  ' + cppRet + ' ' + fn + '(' + sigParams + ') {\n    // Viết lời giải của bạn ở đây\n    return ' + dsaCppDefaultReturn(cppRet) + ';\n  }\n};\n';
    }
    if (lang === 'python') {
      const notes = [];
      if (usesList) notes.push('# ListNode(val=0, next=None) đã khai báo sẵn (đầu vào/ra tự chuyển đổi với mảng).');
      if (usesTree) notes.push('# TreeNode(val=0, left=None, right=None) đã khai báo sẵn (đầu vào/ra tự chuyển đổi với mảng).');
      return (notes.length ? notes.join('\n') + '\n' : '') + 'def ' + fn + '(' + params.join(', ') + '):\n  # Viết lời giải của bạn ở đây\n  pass\n';
    }
    const notes = [];
    if (usesList) notes.push('// ListNode(val, next) đã khai báo sẵn (đầu vào/ra tự chuyển đổi với mảng).');
    if (usesTree) notes.push('// TreeNode(val, left, right) đã khai báo sẵn (đầu vào/ra tự chuyển đổi với mảng).');
    return (notes.length ? notes.join('\n') + '\n' : '') + 'function ' + fn + '(' + params.join(', ') + ') {\n  // Viết lời giải của bạn ở đây\n  \n}\n';
  }

  function dsaProblemStatus(entry) {
    if (!entry || typeof entry !== 'object') return 'todo';
    if (entry.solved) return 'solved';
    if ((entry.attempts || 0) > 0) return 'attempted';
    return 'todo';
  }

  function filterDsaProblems(problems, opts) {
    const o = opts || {};
    const list = Array.isArray(problems) ? problems : [];
    const dsaMap = o.dsaMap && typeof o.dsaMap === 'object' ? o.dsaMap : {};
    const diff = String(o.difficulty || '').trim().toLowerCase();
    const tag = String(o.tag || '').trim();
    const status = String(o.status || '').trim();
    const q = stripDiacritics(o.query || '').trim();
    return list.filter(p => {
      if (!p || !p.id) return false;
      if (diff && p.difficulty !== diff) return false;
      if (tag && (!Array.isArray(p.tags) || !p.tags.includes(tag))) return false;
      const st = dsaProblemStatus(dsaMap[p.id]);
      if (status && st !== status) return false;
      if (q) {
        const tagText = (p.tags || []).map(t => t + ' ' + (DSA_TAG_LABELS[t] || '')).join(' ');
        const hay = stripDiacritics([p.id, p.title, p.fn, tagText, p.statement].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ---------------- Ôn tập theo hộp dùng chung (DSA, Kotlin, TOEIC Speaking/Writing) ----------------
  // Hộp 1–5 giống phỏng vấn (IV_BOX_DAYS): hộp 1 ôn sau 1 ngày, 2 → 3, 3 → 7, 4 → 14, 5 → 30.
  // quality 0–5: lần đầu 5 → hộp 3, 4 → hộp 2, còn lại hộp 1; lần sau ≥ 4 lên một hộp, 3 giữ hộp, ≤ 2 về hộp 1.
  function srsRecord(entry, quality, today) {
    const k = today || dayKey();
    const q = Math.max(0, Math.min(5, Math.round(Number(quality) || 0)));
    const prev = entry && typeof entry === 'object' && entry.box ? entry : null;
    let box;
    if (!prev) box = q >= 5 ? 3 : q >= 4 ? 2 : 1;
    else if (q >= 4) box = Math.min(5, (Number(prev.box) || 1) + 1);
    else if (q <= 2) box = 1;
    else box = Math.max(1, Math.min(5, Number(prev.box) || 1));
    return {
      box, last: q, day: k, due: addDays(k, IV_BOX_DAYS[box]),
      n: (prev ? Number(prev.n) || 0 : 0) + 1,
      lapses: (prev ? Number(prev.lapses) || 0 : 0) + (prev && q <= 2 ? 1 : 0),
    };
  }
  // Đến hạn hoặc còn yếu (hộp 1 / điểm lần trước ≤ 2) → nằm trong Ôn tập
  function srsReviewReason(entry, today) {
    if (!entry || !entry.box) return '';
    const k = today || dayKey();
    if (entry.due <= k) return 'den-han';
    if (entry.box <= 1 || entry.last <= 2) return 'con-yeu';
    return '';
  }
  const srsSort = (a, b) =>
    (a.reason === b.reason ? 0 : a.reason === 'den-han' ? -1 : b.reason === 'den-han' ? 1 : a.reason === 'con-yeu' ? -1 : 1) ||
    ((a.srs ? a.srs.box : 0) - (b.srs ? b.srs.box : 0)) || ((a.srs ? a.srs.last : 0) - (b.srs ? b.srs.last : 0)) ||
    String(a.srs ? a.srs.due : '').localeCompare(String(b.srs ? b.srs.due : ''));
  function srsBoxCounts(entries) {
    const hop = [0, 0, 0, 0, 0, 0];
    (entries || []).forEach(e => { if (e && e.box >= 1 && e.box <= 5) hop[e.box]++; });
    return hop;
  }

  // DSA: chất lượng một lần giải theo số lần nộp sai và số gợi ý đã mở trước khi Accepted
  function dsaSolveQuality(fails, hints) {
    const f = Math.max(0, Number(fails) || 0), h = Math.max(0, Number(hints) || 0);
    if (!f && !h) return 5;
    if (f <= 1 && !h) return 4;
    if (f <= 3 && h <= 1) return 3;
    return 2;
  }
  // Ghi một lần Accepted vào hộp (mỗi bài tối đa một lần mỗi ngày). Trả bản entry mới.
  function dsaRecordSolve(entry, today) {
    const k = today || dayKey();
    const e = Object.assign({}, entry || {});
    if (!(e.srs && e.srs.day === k)) e.srs = srsRecord(e.srs, dsaSolveQuality(e.srsFails, e.srsHints), k);
    e.srsFails = 0;
    e.srsHints = 0;
    return e;
  }
  // Bài đã giải trước khi có hộp: suy hộp từ số lượt nộp, mốc là lần nộp cuối
  function dsaSrsOf(entry) {
    if (!entry || typeof entry !== 'object') return null;
    if (entry.srs && entry.srs.box) return entry.srs;
    if (!entry.solved) return null;
    const att = Number(entry.attempts) || 1;
    return srsRecord(null, att <= 1 ? 5 : att <= 2 ? 4 : att <= 4 ? 3 : 2, entry.lastAt ? dayKey(entry.lastAt) : dayKey());
  }
  // Ôn tập DSA: bài đã giải đến hạn/còn yếu, và bài đã nộp sai rồi bỏ dở (chưa từng Accepted) từ hôm trước
  function dsaReviewList(problems, dsaMap, today) {
    const k = today || dayKey();
    const m = dsaMap || {};
    const out = [];
    (problems || []).forEach(p => {
      const e = p && m[p.id];
      const reason = dsaReviewReason(e, k);
      if (reason) out.push({ problem: p, entry: e, srs: reason === 'chua-xong' ? null : dsaSrsOf(e), reason });
    });
    return out.sort(srsSort);
  }
  function dsaReviewReason(e, today) {
    const k = today || dayKey();
    if (!e || typeof e !== 'object') return '';
    if (!e.solved) return ((Number(e.attempts) || 0) > 0 && e.lastAt && dayKey(e.lastAt) < k) ? 'chua-xong' : '';
    return srsReviewReason(dsaSrsOf(e), k);
  }
  // Giải bài này có tính là một mục Ôn tập của kế hoạch ngày không (bài đã ôn hôm nay rồi thì không tính lại).
  function dsaCountsAsReview(e, today) {
    const k = today || dayKey();
    return !!dsaReviewReason(e, k) && !(e.srs && e.srs.day === k);
  }

  // Kotlin: chất lượng theo số lần chấm, số gợi ý và việc đã xem lời giải mẫu
  function kotlinSolveQuality(tries, hints, sawSolution) {
    if (sawSolution) return 1;
    const t = Math.max(1, Number(tries) || 1), h = Math.max(0, Number(hints) || 0);
    if (t === 1 && !h) return 5;
    if (t <= 2 && !h) return 4;
    if (t <= 4 && h <= 1) return 3;
    return 2;
  }
  function kotlinSrsOf(entry) {
    if (!entry || typeof entry !== 'object') return null;
    if (entry.srs && entry.srs.box) return entry.srs;
    if (!kotlinIsExerciseDone(entry) || !entry.solvedAt) return null;
    return srsRecord(null, kotlinSolveQuality(entry.attempts, entry.hintsShown, false), dayKey(entry.solvedAt));
  }
  // Ôn tập Kotlin: bài tập đến hạn/còn yếu (cả bài "Luyện thêm") và bài học có câu hỏi nhanh làm sai.
  // lessonsById: { lessonId: { title, chapterId } } từ curriculum; exercise id dạng cNN-lMM-eK.
  function kotlinReviewList(kotlinLab, lessonsById, today) {
    const k = today || dayKey();
    const lab = normalizeKotlinLab(kotlinLab);
    const L = lessonsById || {};
    const out = [];
    Object.keys(lab.exercises).forEach(id => {
      const lessonId = (id.match(/^([cp]\d{2}-l\d{2})-e\d+$/) || [])[1];   // cả bài Project thật (pNN)
      if (!lessonId) return;
      const srs = kotlinSrsOf(lab.exercises[id]);
      const reason = srsReviewReason(srs, k);
      if (reason) out.push({ type: 'exercise', id, lessonId, lesson: L[lessonId] || null, srs, reason });
    });
    Object.keys(lab.quiz).forEach(lessonId => {
      const q = lab.quiz[lessonId];
      const wrong = q && Array.isArray(q.wrong) ? q.wrong.length : 0;
      if (wrong) out.push({ type: 'quiz', id: lessonId + '#quiz', lessonId, lesson: L[lessonId] || null, wrong, srs: null, reason: 'cau-sai' });
    });
    return out.sort(srsSort);
  }

  // TOEIC: chất lượng theo tỉ lệ điểm của một lượt đã chấm
  function toeicAttemptQuality(att) {
    const raw = attemptRawScore(att);
    if (!raw || !raw.max) return null;
    const r = raw.score / raw.max;
    return r >= 0.85 ? 5 : r >= 0.7 ? 4 : r >= 0.55 ? 3 : r >= 0.4 ? 2 : 1;
  }
  const toeicItemKey = att => (att && att.kind ? att.kind : '') + '|' + hashStr(JSON.stringify((att && att.item) || {}));
  // Hộp của từng dạng đề, tính lại từ lịch sử các lượt đã chấm (không cần lưu thêm)
  function toeicKindBoxes(attempts, kinds) {
    const want = new Set(kinds || SPEAKING_ORDER.concat(WRITING_ORDER));
    const out = {};
    (attempts || []).filter(a => a && want.has(a.kind) && a.result).slice().sort((a, b) => (a.t || 0) - (b.t || 0)).forEach(a => {
      const q = toeicAttemptQuality(a);
      if (q === null) return;
      out[a.kind] = srsRecord(out[a.kind], q, dayKey(a.t));
    });
    return out;
  }
  // Lượt TOEIC vừa nộp có tính là một mục Ôn tập không: mở từ mục Ôn tập (?on=) hoặc dạng đề đang đến hạn/còn yếu trước lượt này.
  function toeicCountsAsReview(attempts, att, today, fromReview) {
    if (fromReview) return true;
    if (!att || !att.kind) return false;
    const k = today || dayKey();
    const t = Number(att.t) || Infinity;
    const before = (attempts || []).filter(a => a && a !== att && (Number(a.t) || 0) < t);
    const box = toeicKindBoxes(before, [att.kind])[att.kind];
    return !!(box && box.day !== k && srsReviewReason(box, k));
  }
  // Ôn tập TOEIC: (1) đề làm kém (điểm < 55%) trong 30 ngày, chưa làm lại đạt; (2) dạng đề đến hạn/còn yếu theo hộp
  function toeicReviewList(attempts, kinds, today) {
    const k = today || dayKey();
    const want = new Set(kinds || SPEAKING_ORDER.concat(WRITING_ORDER));
    const graded = (attempts || []).filter(a => a && want.has(a.kind) && a.result && toeicAttemptQuality(a) !== null);
    const bestByItem = new Map();
    graded.forEach(a => { const key = toeicItemKey(a); bestByItem.set(key, Math.max(bestByItem.get(key) || 0, toeicAttemptQuality(a))); });
    const out = [];
    const seen = new Set();
    graded.slice().sort((a, b) => (b.t || 0) - (a.t || 0)).forEach(a => {
      const key = toeicItemKey(a);
      if (seen.has(key)) return;
      seen.add(key);
      const q = toeicAttemptQuality(a);
      if (q > 2 || bestByItem.get(key) > 2) return;
      // đã ôn bằng một đề mới cùng dạng (làm sau, đạt) thì thôi
      if (graded.some(b => b.kind === a.kind && (b.t || 0) > (a.t || 0) && toeicAttemptQuality(b) >= 3)) return;
      if (diffDays(dayKey(a.t), k) > 30) return;
      const raw = attemptRawScore(a);
      out.push({ type: 'redo', kind: a.kind, att: a, quality: q, score: raw.score, max: raw.max, reason: 'lam-kem' });
    });
    const boxes = toeicKindBoxes(attempts, kinds);
    Object.keys(boxes).forEach(kind => {
      const reason = srsReviewReason(boxes[kind], k);
      if (reason) out.push({ type: 'kind', kind, srs: boxes[kind], reason });
    });
    return out.sort((a, b) => (a.type === b.type ? 0 : a.type === 'redo' ? -1 : 1) || (a.type === 'redo' ? (a.quality - b.quality) || ((b.att.t || 0) - (a.att.t || 0)) : srsSort(a, b)));
  }

  // ---------------- Ôn tập bằng câu/bài KHÁC cùng kiến thức (người dùng: "ôn bài cũ phải cho làm bài khác chứ") ----------------
  // Từ vựng: mỗi lần ôn hỏi một kiểu khác nhau, xoay theo số lần đã ôn
  const VOCAB_PROMPT_KINDS = ['word', 'meaning', 'cloze', 'listen'];
  // Câu ví dụ có chứa từ (hoặc dạng chia đơn giản) → câu đục lỗ "____" để đoán từ
  function vocabCloze(w) {
    const word = String((w && w.word) || '').trim();
    if (!word || /\s/.test(word) && word.split(/\s+/).length > 3) return null;
    const esc = word.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
    const stem = word.length > 3 && /e$/i.test(word) ? esc.slice(0, -1) : esc;
    const re = new RegExp('\\b(' + esc + '(?:s|es|d|ed|ing)?|' + stem + '(?:ing|ed))\\b', 'i');
    for (const x of ((w && w.examples) || [])) {
      const en = String((x && x.en) || '');
      const m = en.match(re);
      if (m) return { text: en.slice(0, m.index) + '____' + en.slice(m.index + m[0].length), answer: m[0], vi: String((x && x.vi) || '') };
    }
    return null;
  }
  // Kiểu câu hỏi cho lần ôn thứ n của một từ: lần lượt từ → nghĩa, nghĩa → từ, câu đục lỗ, nghe → nghĩa (bỏ kiểu không đủ dữ liệu)
  function vocabPromptKind(w, extra) {
    const n = Math.max(0, Number(w && w.n) || 0) + Math.max(0, Number(extra) || 0);
    // Chỉ xoay trong các kiểu từ này có đủ dữ liệu (nghĩa, câu ví dụ), để các kiểu đều nhau; hash (không âm) cho mỗi từ một điểm bắt đầu
    const avail = VOCAB_PROMPT_KINDS.filter(kind =>
      (kind !== 'meaning' || String((w && w.meaning) || '').trim()) && (kind !== 'cloze' || vocabCloze(w)));
    const start = Math.floor(rng(hashStr(String((w && w.id) || (w && w.word) || '')))() * avail.length);
    return avail[(start + n) % avail.length] || 'word';
  }

  // DSA: ôn một bài bằng bài KHÁC cùng chủ đề (tag): ưu tiên bài chưa giải cùng độ khó, rồi bài chưa giải, rồi bài đã giải lâu nhất
  function dsaReviewPick(problems, dsaMap, pid) {
    const list = Array.isArray(problems) ? problems : [];
    const base = list.find(p => p && p.id === pid);
    if (!base) return null;
    const tags = new Set(base.tags || []);
    const m = dsaMap || {};
    const cands = list.filter(p => p && p.id !== pid && (p.tags || []).some(t => tags.has(t)));
    if (!cands.length) return null;
    const rank = p => {
      const e = m[p.id];
      const solved = !!(e && e.solved);
      return [solved ? 1 : 0, p.difficulty === base.difficulty ? 0 : 1, solved ? Number(e.lastAt) || 0 : 0, list.indexOf(p)];
    };
    return cands.slice().sort((a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; })[0];
  }
  // Ghi kết quả ôn cho bài gốc khi người học giải một bài khác thay cho nó (mỗi ngày một lần)
  function dsaRecordReviewFor(entry, quality, today) {
    const k = today || dayKey();
    const e = Object.assign({}, entry || {});
    const prev = dsaSrsOf(e);
    if (!(prev && prev.day === k && e.srs)) e.srs = srsRecord(prev, quality, k);
    return e;
  }

  // Kotlin: bài ôn tập là bài KHÁC: bài cùng bài học chưa làm, hoặc bài AI soạn mới (id <bài gốc>-btN), chấm và lưu riêng
  const kotlinIsVariantId = id => /^[cp]\d{2}-l\d{2}-e\d+-bt\d+$/.test(String(id || ''));
  const kotlinVariantBaseId = id => (String(id || '').match(/^([cp]\d{2}-l\d{2}-e\d+)-bt\d+$/) || [])[1] || '';
  function kotlinReviewSibling(lessonExercises, kotlinLab, baseId) {
    const lab = normalizeKotlinLab(kotlinLab);
    const list = (Array.isArray(lessonExercises) ? lessonExercises : []).filter(ex => ex && ex.id !== baseId && ex.kind !== 'task');
    const base = (lessonExercises || []).find(ex => ex && ex.id === baseId);
    const lv = base ? Number(base.level) || 1 : 1;
    const todo = list.filter(ex => !kotlinIsExerciseDone(lab.exercises[ex.id]));
    todo.sort((a, b) => Math.abs((Number(a.level) || 1) - lv) - Math.abs((Number(b.level) || 1) - lv));
    return todo[0] || null;
  }
  // Ghi kết quả ôn (chất lượng của bài thay thế) vào hộp của bài gốc
  function kotlinRecordReview(kotlinLab, baseId, quality, today) {
    const lab = normalizeKotlinLab(kotlinLab);
    const k = today || dayKey();
    const prev = (lab.exercises[baseId] && typeof lab.exercises[baseId] === 'object') ? lab.exercises[baseId] : null;
    if (!prev) return lab;
    const cur = kotlinSrsOf(prev);
    if (cur && cur.day === k && prev.srs) return lab;
    const next = Object.assign({}, prev, { srs: srsRecord(cur, quality, k) });
    return Object.assign({}, lab, { exercises: Object.assign({}, lab.exercises, { [baseId]: next }) });
  }

  function dsaStats(problems, dsaMap) {
    const list = Array.isArray(problems) ? problems : [];
    const map = dsaMap && typeof dsaMap === 'object' ? dsaMap : {};
    let solved = 0, attempted = 0, easyTotal = 0, easySolved = 0, mediumTotal = 0, mediumSolved = 0, submissions = 0;
    const tagMap = new Map();
    DSA_TAGS.forEach(t => tagMap.set(t.id, { id: t.id, label: t.label, total: 0, solved: 0 }));

    list.forEach(p => {
      if (!p || !p.id) return;
      const e = map[p.id];
      const st = dsaProblemStatus(e);
      if (st === 'solved') solved++;
      else if (st === 'attempted') attempted++;
      if (p.difficulty === 'easy') { easyTotal++; if (st === 'solved') easySolved++; }
      else if (p.difficulty === 'medium') { mediumTotal++; if (st === 'solved') mediumSolved++; }
      if (e && e.attempts) submissions += Number(e.attempts) || 0;
      (p.tags || []).forEach(tid => {
        const cur = tagMap.get(tid) || { id: tid, label: DSA_TAG_LABELS[tid] || tid, total: 0, solved: 0 };
        cur.total++;
        if (st === 'solved') cur.solved++;
        tagMap.set(tid, cur);
      });
    });
    const byTag = Array.from(tagMap.values()).filter(t => t.total > 0);
    return {
      total: list.length,
      solved,
      attempted,
      todo: Math.max(0, list.length - solved - attempted),
      easyTotal,
      easySolved,
      mediumTotal,
      mediumSolved,
      submissions,
      byTag,
    };
  }

  // Kích hoạt AI review sau khi Accepted hoặc sau mỗi lần sai chạm mốc 3 lần liên tiếp.
  function dsaShouldTriggerReview(verdict, failStreak) {
    if (verdict === 'Accepted') return { trigger: true, reason: 'accepted' };
    const streak = Math.max(0, Math.round(Number(failStreak) || 0));
    if (streak >= 3 && streak % 3 === 0) return { trigger: true, reason: 'wrong_3' };
    return { trigger: false, reason: '' };
  }

  // Chuyển lỗi trong kết quả Chạy/Nộp DSA sang diagnostics cho CodeEditor.setDiagnostics (đợt M).
  function dsaErrorDiagnostics(result, lang) {
    if (!result) return [];
    const resObj = typeof result === 'string' ? { error: result, results: [] } : result;
    if (resObj.verdict === 'Accepted') return [];
    const l = String(lang || resObj.lang || '').toLowerCase();
    const isCpp = l === 'cpp' || l === 'c++';
    const isPy = l === 'python' || l === 'py';

    const texts = [];
    if (resObj.error) texts.push(String(resObj.error));
    if (Array.isArray(resObj.results)) {
      resObj.results.forEach(tc => {
        if (tc && tc.error) texts.push(String(tc.error));
      });
    }
    if (!texts.length) return [];

    const out = [];
    const seen = new Set();
    const push = (line, col, severity, message) => {
      const ln = Math.round(Number(line));
      if (!Number.isFinite(ln) || ln < 1) return;
      const cl = Math.max(1, Math.round(Number(col) || 1));
      const sev = severity === 'warning' ? 'warning' : 'error';
      const msg = String(message || '').trim();
      if (!msg) return;
      const key = ln + ':' + cl + ':' + sev + ':' + msg;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ line: ln, col: cl, severity: sev, message: msg });
    };

    const cppRe = /(?:^|[\\/])solution\.cpp:(\d+):(?:(\d+):)?\s*(fatal error|error|warning):\s*(.+)$/i;
    const lineMsgRe = /([A-Za-z_]\w*)\s*\(dòng\s+(\d+)(?:,\s*cột\s+(\d+))?\)\s*:\s*([^\r\n]+)/i;
    const genericLineRe = /\(dòng\s+(\d+)(?:,\s*cột\s+(\d+))?\)\s*:\s*([^\r\n]+)/i;
    const pyFileRe = /File\s+["']solution\.py["'],\s*line\s+(\d+)/i;

    texts.forEach(raw => {
      const lines = raw.replace(/\r\n/g, '\n').split('\n');
      let matchedAny = false;
      lines.forEach(lnText => {
        const trimmed = lnText.trim();
        if (!trimmed) return;
        const cm = trimmed.match(cppRe);
        if (cm) {
          matchedAny = true;
          push(cm[1], cm[2] || 1, cm[3].toLowerCase() === 'warning' ? 'warning' : 'error', cm[4]);
          return;
        }
        if (!isCpp) {
          const lm = trimmed.match(lineMsgRe);
          if (lm) {
            matchedAny = true;
            push(lm[2], lm[3] || 1, 'error', lm[1] + ': ' + lm[4].trim());
            return;
          }
          const gm = trimmed.match(genericLineRe);
          if (gm) {
            matchedAny = true;
            push(gm[1], gm[2] || 1, 'error', gm[3].trim());
          }
        }
      });
      if (!matchedAny && isPy) {
        const pm = raw.match(pyFileRe);
        if (pm) {
          const lastNonEmpty = lines.map(s => s.trim()).filter(Boolean).pop() || 'Lỗi Python';
          push(pm[1], 1, 'error', lastNonEmpty);
        }
      }
    });

    return out.sort((a, b) => a.line - b.line || a.col - b.col).slice(0, 20);
  }

  function dsaTypeLabel(v) {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    if (Array.isArray(v)) return 'mảng';
    const t = typeof v;
    if (t === 'string') return 'chuỗi';
    if (t === 'boolean') return 'boolean';
    if (t === 'number') return 'số';
    if (t === 'object') return 'đối tượng';
    return t;
  }

  // Tìm chỗ lệch đầu tiên giữa Mong đợi và Nhận được (đợt M).
  function dsaDiffDetail(expected, actual) {
    if (dsaDeepEqual(expected, actual)) {
      return { hint: '', kind: 'equal', path: [], charIndex: -1, expectedLen: 0, actualLen: 0 };
    }
    const fmt = v => dsaFormatValue(v, 80);
    const fmtPath = p => p.map(i => '[' + i + ']').join('');

    function walk(exp, act, path) {
      const pStr = fmtPath(path);

      if (act === undefined) {
        return {
          hint: pStr
            ? ('Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ', nhận undefined')
            : ('Mong đợi ' + fmt(exp) + ', nhận undefined (không có giá trị trả về)'),
          kind: path.length ? 'array-elem' : 'null',
          path,
          charIndex: -1,
          expectedLen: 0,
          actualLen: 0,
        };
      }
      if (exp === null || act === null) {
        return {
          hint: pStr
            ? ('Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ', nhận ' + fmt(act))
            : ('Mong đợi ' + fmt(exp) + ', nhưng nhận ' + fmt(act)),
          kind: path.length ? 'array-elem' : 'null',
          path,
          charIndex: -1,
          expectedLen: 0,
          actualLen: 0,
        };
      }

      const expArr = Array.isArray(exp);
      const actArr = Array.isArray(act);
      if (expArr && actArr) {
        if (exp.length !== act.length) {
          let hint;
          if (!pStr) {
            if (act.length === 0) hint = 'Mong đợi ' + exp.length + ' phần tử, nhận 0 (mảng rỗng)';
            else if (exp.length === 0) hint = 'Mong đợi 0 phần tử (mảng rỗng), nhận ' + act.length;
            else hint = 'Mong đợi ' + exp.length + ' phần tử, nhận ' + act.length;
          } else {
            hint = 'Khác ở vị trí ' + pStr + ': mong đợi ' + exp.length + ' phần tử, nhận ' + act.length;
          }
          return {
            hint,
            kind: 'array-len',
            path,
            charIndex: -1,
            expectedLen: exp.length,
            actualLen: act.length,
          };
        }
        for (let i = 0; i < exp.length; i++) {
          if (!dsaDeepEqual(exp[i], act[i])) {
            return walk(exp[i], act[i], path.concat(i));
          }
        }
      }

      if (typeof exp === 'string' && typeof act === 'string') {
        const minL = Math.min(exp.length, act.length);
        let ci = 0;
        while (ci < minL && exp[ci] === act[ci]) ci++;
        let hint;
        if (pStr) {
          if (ci < exp.length && ci < act.length) {
            hint = 'Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ', nhận ' + fmt(act) + ' (khác từ ký tự [' + ci + '])';
          } else {
            hint = 'Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ' (' + exp.length + ' ký tự), nhận ' + fmt(act) + ' (' + act.length + ' ký tự)';
          }
          return { hint, kind: 'array-elem', path, charIndex: ci, expectedLen: exp.length, actualLen: act.length };
        }
        if (act === '') {
          hint = 'Mong đợi chuỗi ' + fmt(exp) + ' (' + exp.length + ' ký tự), nhận chuỗi rỗng ""';
        } else if (exp === '') {
          hint = 'Mong đợi chuỗi rỗng "", nhận ' + fmt(act) + ' (' + act.length + ' ký tự)';
        } else if (ci < exp.length && ci < act.length) {
          hint = 'Khác ở ký tự vị trí [' + ci + ']: mong đợi ' + JSON.stringify(exp[ci]) + ', nhận ' + JSON.stringify(act[ci]);
        } else if (exp.length > act.length) {
          hint = 'Khác từ ký tự vị trí [' + ci + ']: mong đợi độ dài ' + exp.length + ', nhận ' + act.length + ' (thiếu ' + fmt(exp.slice(ci)) + ')';
        } else {
          hint = 'Khác từ ký tự vị trí [' + ci + ']: mong đợi độ dài ' + exp.length + ', nhận ' + act.length + ' (thừa ' + fmt(act.slice(ci)) + ')';
        }
        return { hint, kind: 'string', path: [], charIndex: ci, expectedLen: exp.length, actualLen: act.length };
      }

      if (typeof exp === 'boolean' && typeof act === 'boolean') {
        return {
          hint: pStr
            ? ('Khác ở vị trí ' + pStr + ': mong đợi ' + exp + ', nhận ' + act)
            : ('Mong đợi ' + exp + ', nhưng nhận ' + act),
          kind: path.length ? 'array-elem' : 'primitive',
          path,
          charIndex: -1,
          expectedLen: 0,
          actualLen: 0,
        };
      }

      if (typeof exp === 'number' && typeof act === 'number') {
        return {
          hint: pStr
            ? ('Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ', nhận ' + fmt(act))
            : ('Mong đợi ' + fmt(exp) + ', nhận ' + fmt(act)),
          kind: path.length ? 'array-elem' : 'primitive',
          path,
          charIndex: -1,
          expectedLen: 0,
          actualLen: 0,
        };
      }

      if (expArr !== actArr || typeof exp !== typeof act) {
        return {
          hint: pStr
            ? ('Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ' (' + dsaTypeLabel(exp) + '), nhận ' + fmt(act) + ' (' + dsaTypeLabel(act) + ')')
            : ('Khác kiểu dữ liệu: mong đợi ' + dsaTypeLabel(exp) + ' (' + fmt(exp) + '), nhận ' + dsaTypeLabel(act) + ' (' + fmt(act) + ')'),
          kind: path.length ? 'array-elem' : 'type',
          path,
          charIndex: -1,
          expectedLen: 0,
          actualLen: 0,
        };
      }

      if (typeof exp === 'object' && typeof act === 'object') {
        const keys = Array.from(new Set(Object.keys(exp).concat(Object.keys(act))));
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          if (!Object.prototype.hasOwnProperty.call(exp, k) || !Object.prototype.hasOwnProperty.call(act, k) || !dsaDeepEqual(exp[k], act[k])) {
            return {
              hint: (pStr ? ('Khác ở vị trí ' + pStr + ', ') : 'Khác ở ') + 'khóa "' + k + '": mong đợi ' + fmt(exp[k]) + ', nhận ' + fmt(act[k]),
              kind: path.length ? 'array-elem' : 'object',
              path,
              charIndex: -1,
              expectedLen: 0,
              actualLen: 0,
            };
          }
        }
      }

      return {
        hint: pStr
          ? ('Khác ở vị trí ' + pStr + ': mong đợi ' + fmt(exp) + ', nhận ' + fmt(act))
          : ('Mong đợi ' + fmt(exp) + ', nhận ' + fmt(act)),
        kind: path.length ? 'array-elem' : 'primitive',
        path,
        charIndex: -1,
        expectedLen: 0,
        actualLen: 0,
      };
    }

    return walk(expected, actual, []);
  }

  function dsaDiffHint(expected, actual) {
    return dsaDiffDetail(expected, actual).hint;
  }

  // ---------------- Lộ trình, Dự án & Kotlin (mục 7) ----------------
  function roadmapTrackItems(track) {
    if (!track || typeof track !== 'object') return [];
    if (Array.isArray(track.milestones)) return track.milestones;
    if (Array.isArray(track.modules)) return track.modules;
    return [];
  }

  function roadmapTrackProgress(track, doneMap) {
    const items = roadmapTrackItems(track);
    const map = doneMap && typeof doneMap === 'object' ? doneMap : {};
    let done = 0;
    let nextItem = null;
    items.forEach(it => {
      if (it && it.id && map[it.id]) done++;
      else if (!nextItem && it) nextItem = it;
    });
    const total = items.length;
    return { done, total, pct: total ? Math.round((100 * done) / total) : 0, nextItem };
  }

  // Không bao giờ khóa track theo ngày: unlocked luôn là true. Ngày bắt đầu/kết thúc chỉ dùng để gợi ý và làm nổi track đang tới hạn.
  function roadmapTrackStatus(track, doneMap, today) {
    const k = today || dayKey();
    const prog = roadmapTrackProgress(track, doneMap);
    const start = String((track && track.start) || k);
    const end = String((track && track.end) || k);
    const daysToStart = diffDays(k, start);
    const daysToEnd = diffDays(k, end);
    const isActiveWindow = k >= start && k <= end;

    if (prog.total > 0 && prog.done >= prog.total) {
      return { state: 'completed', label: 'Đã hoàn thành', highlight: false, unlocked: true, daysToStart, daysToEnd, isActiveWindow };
    }
    if (daysToEnd < 0) {
      return { state: 'overdue', label: 'Quá hạn gợi ý ' + Math.abs(daysToEnd) + ' ngày', highlight: true, unlocked: true, daysToStart, daysToEnd, isActiveWindow };
    }
    if (isActiveWindow || daysToEnd <= 14 || (daysToStart >= 0 && daysToStart <= 7)) {
      const label = isActiveWindow
        ? (daysToEnd === 0 ? 'Tới hạn gợi ý hôm nay' : 'Đang tới hạn · còn ' + daysToEnd + ' ngày')
        : ('Sắp tới · gợi ý sau ' + daysToStart + ' ngày');
      return { state: 'due_soon', label, highlight: true, unlocked: true, daysToStart, daysToEnd, isActiveWindow };
    }
    return { state: 'open', label: 'Mở ngay · gợi ý ' + start.slice(5).split('-').reverse().join('/'), highlight: false, unlocked: true, daysToStart, daysToEnd, isActiveWindow };
  }

  function roadmapOverview(roadmap, doneMap, today) {
    const k = today || dayKey();
    const list = (roadmap && Array.isArray(roadmap.tracks)) ? roadmap.tracks : [];
    let totalMilestones = 0;
    let doneMilestones = 0;
    let highlightedCount = 0;
    const tracks = list.map(track => {
      const progress = roadmapTrackProgress(track, doneMap);
      const status = roadmapTrackStatus(track, doneMap, k);
      totalMilestones += progress.total;
      doneMilestones += progress.done;
      if (status.highlight) highlightedCount++;
      return { track, progress, status };
    });
    return {
      totalMilestones,
      doneMilestones,
      pct: totalMilestones ? Math.round((100 * doneMilestones) / totalMilestones) : 0,
      highlightedCount,
      tracks,
    };
  }

  function toggleRoadmapItem(doneMap, itemId, today) {
    const k = today || dayKey();
    const next = Object.assign({}, doneMap && typeof doneMap === 'object' ? doneMap : {});
    if (!itemId) return { doneMap: next, done: false };
    if (next[itemId]) {
      delete next[itemId];
      return { doneMap: next, done: false };
    }
    next[itemId] = k;
    return { doneMap: next, done: true };
  }

  function kotlinModuleProgress(moduleId, ktMap) {
    const entry = (ktMap && typeof ktMap === 'object' && ktMap[moduleId]) || {};
    const lesson = !!entry.lessonDone;
    const quiz = !!entry.quizDone;
    const code = !!entry.codeDone;
    const count = Number(lesson) + Number(quiz) + Number(code);
    return { lesson, quiz, code, count, complete: count === 3 };
  }

  // Kho dự phòng offline cho phần "Đoán kết quả code" trong các module Kotlin & Android.
  const LOCAL_KOTLIN_QUIZ = [
    {
      moduleId: 'kt-m01-basics',
      cardId: 'kt-types-strings',
      topic: 'Biểu thức when và String template',
      code: 'val x = 7\nval label = when (x) {\n  in 1..5 -> "low"\n  in 6..10 -> "mid"\n  else -> "high"\n}\nprintln("$x:$label")',
      question_vi: 'Đoạn code Kotlin trên in ra kết quả nào?',
      options: ['7:mid', '7:low', '$x:$label', 'Lỗi biên dịch vì thiếu break'],
      answer: 0,
      explain_vi: 'when trong Kotlin là biểu thức (không cần break), 7 nằm trong khoảng 6..10 nên label = "mid", string template in "7:mid".',
    },
    {
      moduleId: 'kt-m01-basics',
      cardId: 'kt-val-var',
      topic: 'val với MutableList',
      code: 'val nums = mutableListOf(1, 2)\nnums.add(3)\nprintln(nums.size)',
      question_vi: 'Đoạn code trên chạy ra kết quả gì?',
      options: ['3', '2', 'Lỗi biên dịch vì nums là val', 'RuntimeException'],
      answer: 0,
      explain_vi: 'val chỉ cấm gán lại biến nums sang tham chiếu khác, còn nội dung bên trong MutableList vẫn gọi add() được nên size là 3.',
    },
    {
      moduleId: 'kt-m02-null-safety',
      cardId: 'kt-null-safety',
      topic: 'Safe call ?. và toán tử Elvis ?:',
      code: 'val name: String? = null\nval len = name?.length ?: -1\nprintln(len)',
      question_vi: 'Giá trị được in ra là gì?',
      options: ['-1', 'null', '0', 'NullPointerException'],
      answer: 0,
      explain_vi: 'name là null nên name?.length trả về null; toán tử Elvis ?: lấy giá trị dự phòng bên phải là -1.',
    },
    {
      moduleId: 'kt-m02-null-safety',
      cardId: 'kt-safe-cast-lateinit',
      topic: 'Ép kiểu an toàn as?',
      code: 'val raw: Any = "42"\nval n = (raw as? Int) ?: 0\nprintln(n)',
      question_vi: 'Đoạn code trên in ra gì?',
      options: ['0', '42', 'null', 'ClassCastException'],
      answer: 0,
      explain_vi: 'raw là String chứ không phải Int nên raw as? Int trả về null (không ném lỗi), sau đó ?: chọn 0.',
    },
    {
      moduleId: 'kt-m03-collections-lambda',
      cardId: 'kt-collection-ops',
      topic: 'filter và map trên List',
      code: 'val out = listOf(1, 2, 3, 4)\n  .filter { it % 2 == 0 }\n  .map { it * 10 }\nprintln(out)',
      question_vi: 'Kết quả in ra là gì?',
      options: ['[20, 40]', '[10, 30]', '[2, 4]', '[10, 20, 30, 40]'],
      answer: 0,
      explain_vi: 'filter giữ số chẵn [2, 4], sau đó map nhân 10 cho mỗi phần tử thành [20, 40].',
    },
    {
      moduleId: 'kt-m03-collections-lambda',
      cardId: 'kt-scope-functions',
      topic: 'Giá trị trả về của apply so với let',
      code: 'val a = StringBuilder("Hi").apply { append("!") }\nval b = "Hi".let { it.length }\nprintln("$a-$b")',
      question_vi: 'Đoạn code trên in ra gì?',
      options: ['Hi!-2', 'Unit-2', 'Hi!-Hi', '2-Hi!'],
      answer: 0,
      explain_vi: 'apply trả về chính đối tượng receiver (StringBuilder chứa "Hi!"), còn let trả về kết quả dòng cuối của lambda (2).',
    },
    {
      moduleId: 'kt-m03-collections-lambda',
      cardId: 'kt-sequences',
      topic: 'Đánh giá lười của Sequence',
      code: 'val seq = listOf(1, 2, 3).asSequence()\n  .map { println("m$it"); it * 2 }\nprintln("end")',
      question_vi: 'Đoạn code trên in ra chính xác những gì?',
      options: ['Chỉ in "end"', 'In m1, m2, m3 rồi end', 'In end rồi m1, m2, m3', 'Lỗi biên dịch'],
      answer: 0,
      explain_vi: 'Sequence đánh giá lười: vì không có toán tử kết thúc (như toList() hay first()), khối map hoàn toàn không chạy.',
    },
    {
      moduleId: 'kt-m04-oop',
      cardId: 'kt-data-classes',
      topic: 'So sánh == và copy() trên data class',
      code: 'data class User(val id: Int, val name: String)\nval u1 = User(1, "An")\nval u2 = u1.copy()\nprintln("${u1 == u2} ${u1 === u2}")',
      question_vi: 'Kết quả in ra là gì?',
      options: ['true false', 'true true', 'false false', 'false true'],
      answer: 0,
      explain_vi: 'data class tự sinh equals so sánh theo giá trị (== là true), còn copy() tạo thể hiện mới nên so tham chiếu (===) là false.',
    },
    {
      moduleId: 'kt-m04-oop',
      cardId: 'kt-extensions',
      topic: 'Phân giải tĩnh của Extension function',
      code: 'open class A\nclass B : A()\nfun A.tag() = "A"\nfun B.tag() = "B"\nval x: A = B()\nprintln(x.tag())',
      question_vi: 'Đoạn code trên in ra chữ nào?',
      options: ['A', 'B', 'AB', 'Lỗi biên dịch'],
      answer: 0,
      explain_vi: 'Extension function được phân giải tĩnh theo kiểu khai báo lúc biên dịch: x khai báo kiểu A nên gọi A.tag() trả về "A".',
    },
    {
      moduleId: 'kt-m04-oop',
      cardId: 'kt-sealed-enum',
      topic: 'when trên sealed interface',
      code: 'sealed interface Res {\n  data class Ok(val v: Int) : Res\n  data object Err : Res\n}\nfun msg(r: Res) = when (r) {\n  is Res.Ok -> "ok:${r.v}"\n  Res.Err -> "err"\n}\nprintln(msg(Res.Ok(5)))',
      question_vi: 'Kết quả in ra là gì?',
      options: ['ok:5', 'err', 'Res.Ok(v=5)', 'Lỗi vì thiếu else'],
      answer: 0,
      explain_vi: 'sealed interface đóng toàn bộ nhánh nên when không cần else; Res.Ok(5) khớp nhánh is Res.Ok (smart cast) và in "ok:5".',
    },
    {
      moduleId: 'kt-m05-coroutines-flow',
      cardId: 'kt-flow-basics',
      topic: 'Cold Flow và collect',
      code: 'var runs = 0\nval f = flow { runs++; emit(1) }\n// giả sử chạy trong runBlocking:\nval a = f.first()\nval b = f.first()\nprintln("$a-$b-$runs")',
      question_vi: 'Giá trị được in ra là gì?',
      options: ['1-1-2', '1-1-1', '1-2-2', '0-0-0'],
      answer: 0,
      explain_vi: 'Flow là cold stream: mỗi lần collect/first() lại chạy khối builder flow {} từ đầu, nên runs tăng lên 2 và cả hai lần đều nhận 1.',
    },
    {
      moduleId: 'kt-m05-coroutines-flow',
      cardId: 'kt-stateflow-sharedflow',
      topic: 'StateFlow bỏ qua giá trị trùng',
      code: 'val s = MutableStateFlow(1)\ns.value = 1\ns.value = 2\nprintln(s.value)',
      question_vi: 'Phát biểu nào đúng về StateFlow ở đoạn trên?',
      options: ['s.value là 2; lần gán s.value = 1 trùng giá trị cũ nên không phát lại cho collector', 'Collector nhận đủ 3 lần: 1, 1, 2', 'StateFlow ném lỗi khi gán giá trị trùng', 'StateFlow không có thuộc tính .value'],
      answer: 0,
      explain_vi: 'StateFlow luôn giữ giá trị mới nhất qua .value và tự lọc trùng bằng equals(), nên gán lại 1 không kích hoạt phát mới.',
    },
    {
      moduleId: 'kt-m06-compose-basics',
      cardId: 'and-compose-layouts',
      topic: 'Thứ tự chuỗi Modifier trong Compose',
      code: 'Box(\n  Modifier\n    .padding(16.dp)\n    .background(Color.Blue)\n    .clickable { onTap() }\n)',
      question_vi: 'Thứ tự Modifier trên tạo hiệu ứng nào?',
      options: ['Khoảng trống 16.dp nằm NGOÀI nền xanh và KHÔNG bấm được', 'Nền xanh phủ cả phần padding 16.dp và bấm được cả 16.dp', 'Thứ tự Modifier không ảnh hưởng giao diện', 'Lỗi biên dịch vì padding phải đứng cuối'],
      answer: 0,
      explain_vi: 'Modifier áp dụng tuần tự từ trên xuống: padding(16.dp) chừa lề ngoài trước, rồi background và clickable chỉ áp cho vùng bên trong.',
    },
    {
      moduleId: 'kt-m07-state-viewmodel',
      cardId: 'and-compose-state',
      topic: 'mutableStateOf thiếu remember',
      code: '@Composable\nfun BadCounter() {\n  var n by mutableStateOf(0)\n  Button(onClick = { n++ }) { Text("$n") }\n}',
      question_vi: 'Điều gì xảy ra khi người dùng bấm nút trên?',
      options: ['Sau mỗi lần recompose, n bị tạo lại về 0 nên số vẫn hiện 0', 'n tăng 1, 2, 3 bình thường', 'App crash ngay khi mở màn hình', 'n tăng nhưng chỉ khi xoay màn hình'],
      answer: 0,
      explain_vi: 'Không bọc remember { mutableStateOf(0) } nên mỗi lần BadCounter recompose, biến n lại được khởi tạo mới về 0.',
    },
  ];

  // ---------------- Đợt I: Bộ ảnh TOEIC, kiểm 2 từ Writing Q1–5, quy đổi điểm & Thi thử ----------------
  const IMG_RECENT_MAX = 20;

  function recordRecentImages(recentIds, usedIds, max) {
    const lim = Math.max(1, Math.round(Number(max) || IMG_RECENT_MAX));
    const cur = Array.isArray(recentIds) ? recentIds.map(x => String(x || '').trim()).filter(Boolean) : [];
    const add = Array.isArray(usedIds) ? usedIds.map(x => String(x || '').trim()).filter(Boolean) : [];
    const addSet = new Set(add);
    const merged = cur.filter(id => !addSet.has(id));
    add.forEach(id => {
      if (!merged.includes(id)) merged.push(id);
    });
    return merged.slice(-lim);
  }

  // Đếm mỗi ảnh đã hiện trong bao nhiêu lượt làm bài (Speaking Q3–4, Writing Q1–5), kể cả bài thi thử đang dở.
  // recentIds chỉ nhớ 20 ảnh nên ảnh gặp từ lâu bị coi là mới; số đếm này nhớ hết lịch sử.
  function toeicImageUseCounts(attempts, mockActive) {
    const counts = {};
    const addItem = item => {
      if (!item || typeof item !== 'object') return;
      const imgs = [].concat(Array.isArray(item.images) ? item.images : [], Array.isArray(item.questions) ? item.questions : []);
      const ids = new Set(imgs.filter(x => x && typeof x === 'object' && x.id && x.file).map(x => String(x.id)));
      ids.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
    };
    const seen = new Set();
    (Array.isArray(attempts) ? attempts : []).forEach(a => {
      if (!a || (a.kind !== 's_q34' && a.kind !== 'w_q15')) return;
      if (a.id) seen.add(a.id);
      addItem(a.item);
    });
    const secs = mockActive && Array.isArray(mockActive.sections) ? mockActive.sections : [];
    secs.forEach(sec => {
      if (!sec || (sec.kind !== 's_q34' && sec.kind !== 'w_q15')) return;
      if (sec.attemptId && seen.has(sec.attemptId)) return;
      addItem(sec.item);
    });
    return counts;
  }

  // Chọn n ảnh: ít lần gặp nhất trước (useCounts), cùng số lần thì ảnh chưa dùng gần đây trước,
  // rồi tới ảnh cũ nhất trong recentIds (recentIds: cũ nhất ở đầu, mới dùng nhất ở cuối).
  function pickToeicImages(images, count, opts) {
    const o = opts || {};
    const n = Math.max(0, Math.round(Number(count) || 0));
    if (!n || !Array.isArray(images) || !images.length) return [];
    const r = o.rand || Math.random;
    const excl = new Set(Array.isArray(o.excludeIds) ? o.excludeIds : []);
    const pool = images.filter(img => {
      if (!img || !img.id || !img.file) return false;
      if (excl.has(img.id)) return false;
      if (o.speakOnly && !img.speak) return false;
      if (o.requirePairs && (!Array.isArray(img.word_pairs) || !img.word_pairs.length)) return false;
      return true;
    });
    if (!pool.length) return [];

    const recent = Array.isArray(o.recentIds) ? o.recentIds : [];
    const recRank = new Map();
    recent.forEach((id, idx) => { recRank.set(id, idx); });

    const fresh = shuffle(pool.filter(img => !recRank.has(img.id)), r);
    const old = pool.filter(img => recRank.has(img.id)).sort((a, b) => recRank.get(a.id) - recRank.get(b.id));
    const ordered = fresh.concat(old);
    const uc = o.useCounts && typeof o.useCounts === 'object' ? o.useCounts : null;
    if (uc) {
      const useOf = img => Math.max(0, Number(uc[img.id]) || 0);
      ordered.sort((a, b) => useOf(a) - useOf(b)); // sort ổn định: cùng số lần thì giữ thứ tự mới/cũ ở trên
    }
    return ordered.slice(0, n);
  }

  function cleanToeicImageObj(img) {
    return {
      id: img.id,
      file: img.file,
      setting: img.setting || '',
      desc_en: img.desc_en || '',
      source: img.source ? Object.assign({}, img.source) : null,
    };
  }

  function buildSpeakingQ34Item(images, recentIds, opts) {
    const o = opts || {};
    const picked = pickToeicImages(images, 2, { speakOnly: true, recentIds, excludeIds: o.excludeIds, useCounts: o.useCounts, rand: o.rand });
    if (picked.length < 2) return null;
    const topic = picked.map(x => (x.source && x.source.title) || x.setting || x.id).join(' · ');
    return {
      item: {
        topic,
        images: picked.map(cleanToeicImageObj),
      },
      recentIds: recordRecentImages(recentIds, picked.map(x => x.id), o.maxRecent),
    };
  }

  function buildWritingQ15Item(images, recentIds, opts) {
    const o = opts || {};
    const r = o.rand || Math.random;
    const picked = pickToeicImages(images, 5, { speakOnly: false, requirePairs: true, recentIds, excludeIds: o.excludeIds, useCounts: o.useCounts, rand: r });
    if (picked.length < 5) return null;
    const questions = picked.map(img => {
      const pairs = (img.word_pairs || []).filter(p => Array.isArray(p) && p.length >= 2 && p[0] && p[1]);
      const chosen = pairs[Math.floor(r() * pairs.length)] || pairs[0];
      return Object.assign(cleanToeicImageObj(img), { words: [String(chosen[0]).trim(), String(chosen[1]).trim()] });
    });
    return {
      item: {
        topic: '5 tranh (' + picked.map(x => x.id).join(', ') + ')',
        questions,
      },
      recentIds: recordRecentImages(recentIds, picked.map(x => x.id), o.maxRecent),
    };
  }

  // So khớp gốc từ đơn giản cho Writing Q1–5 (đổi dạng từ hợp lệ; cụm nhiều chữ phải đủ cụm liên tiếp).
  const WORD_IRREGULAR_GROUPS = [
    ['write', 'writes', 'writing', 'wrote', 'written', 'writer', 'writers'],
    ['wear', 'wears', 'wearing', 'wore', 'worn'],
    ['make', 'makes', 'making', 'made'],
    ['stand', 'stands', 'standing', 'stood'],
    ['hang', 'hangs', 'hanging', 'hung', 'hanged'],
    ['read', 'reads', 'reading', 'reader', 'readers'],
    ['sit', 'sits', 'sitting', 'sat'],
    ['hold', 'holds', 'holding', 'held'],
    ['ride', 'rides', 'riding', 'rode', 'ridden', 'rider', 'riders'],
    ['sing', 'sings', 'singing', 'sang', 'sung', 'singer', 'singers'],
    ['lie', 'lies', 'lying', 'lay', 'lain', 'lied'],
    ['shake', 'shakes', 'shaking', 'shook', 'shaken'],
    ['run', 'runs', 'running', 'ran', 'runner', 'runners'],
    ['jog', 'jogs', 'jogging', 'jogged', 'jogger', 'joggers'],
    ['woman', 'women'],
    ['man', 'men'],
    ['person', 'persons', 'people'],
    ['leaf', 'leaves'],
    ['child', 'children'],
    ['foot', 'feet'],
    ['tooth', 'teeth'],
    ['shelf', 'shelves'],
    ['travel', 'travels', 'traveling', 'travelling', 'traveled', 'travelled', 'traveler', 'travelers', 'traveller', 'travellers'],
    ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'],
    ['have', 'has', 'had', 'having'],
    ['do', 'does', 'did', 'done', 'doing'],
    ['go', 'goes', 'went', 'gone', 'going'],
    ['take', 'takes', 'took', 'taken', 'taking'],
    ['give', 'gives', 'gave', 'given', 'giving'],
    ['get', 'gets', 'got', 'gotten', 'getting'],
    ['put', 'puts', 'putting'],
    ['set', 'sets', 'setting'],
    ['cut', 'cuts', 'cutting'],
    ['buy', 'buys', 'bought', 'buying'],
    ['bring', 'brings', 'brought', 'bringing'],
    ['sell', 'sells', 'sold', 'selling'],
    ['eat', 'eats', 'ate', 'eaten', 'eating'],
    ['drink', 'drinks', 'drank', 'drunk', 'drinking'],
    ['speak', 'speaks', 'spoke', 'spoken', 'speaking'],
    ['drive', 'drives', 'drove', 'driven', 'driving', 'driver', 'drivers'],
    ['fly', 'flies', 'flew', 'flown', 'flying'],
    ['swim', 'swims', 'swam', 'swum', 'swimming', 'swimmer', 'swimmers'],
    ['draw', 'draws', 'drew', 'drawn', 'drawing'],
    ['see', 'sees', 'saw', 'seen', 'seeing'],
    ['show', 'shows', 'showed', 'shown', 'showing'],
    ['send', 'sends', 'sent', 'sending'],
    ['leave', 'leaves', 'left', 'leaving'],
    ['meet', 'meets', 'met', 'meeting', 'meetings'],
    ['pay', 'pays', 'paid', 'paying'],
    ['say', 'says', 'said', 'saying'],
    ['tell', 'tells', 'told', 'telling'],
    ['think', 'thinks', 'thought', 'thinking'],
    ['find', 'finds', 'found', 'finding'],
    ['keep', 'keeps', 'kept', 'keeping'],
    ['begin', 'begins', 'began', 'begun', 'beginning'],
    ['break', 'breaks', 'broke', 'broken', 'breaking'],
    ['build', 'builds', 'built', 'building', 'buildings'],
    ['choose', 'chooses', 'chose', 'chosen', 'choosing'],
    ['come', 'comes', 'came', 'coming'],
    ['fall', 'falls', 'fell', 'fallen', 'falling'],
    ['feel', 'feels', 'felt', 'feeling'],
    ['grow', 'grows', 'grew', 'grown', 'growing'],
    ['hear', 'hears', 'heard', 'hearing'],
    ['know', 'knows', 'knew', 'known', 'knowing'],
    ['lead', 'leads', 'led', 'leading'],
    ['lose', 'loses', 'lost', 'losing'],
    ['sleep', 'sleeps', 'slept', 'sleeping'],
    ['spend', 'spends', 'spent', 'spending'],
    ['teach', 'teaches', 'taught', 'teaching', 'teacher', 'teachers'],
    ['throw', 'throws', 'threw', 'thrown', 'throwing'],
    ['understand', 'understands', 'understood', 'understanding'],
    ['win', 'wins', 'won', 'winning', 'winner', 'winners'],
  ];
  const IRREGULAR_MAP = new Map();
  WORD_IRREGULAR_GROUPS.forEach(group => {
    group.forEach(w => {
      if (!IRREGULAR_MAP.has(w)) IRREGULAR_MAP.set(w, new Set());
      group.forEach(g => IRREGULAR_MAP.get(w).add(g));
    });
  });

  const INVARIABLE_WORDS = new Set([
    'a', 'an', 'the', 'on', 'in', 'at', 'to', 'of', 'by', 'for', 'with', 'into', 'onto', 'from',
    'over', 'under', 'above', 'below', 'along', 'behind', 'between', 'through', 'across', 'around',
    'near', 'next', 'past', 'out', 'up', 'down', 'off', 'while', 'because', 'although', 'since',
    'until', 'before', 'after', 'when', 'where', 'if', 'as', 'and', 'or', 'but', 'so', 'yet',
    'than', 'that', 'this', 'these', 'those',
  ]);

  function tokenizeEnWords(text) {
    const clean = String(text || '')
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[’‘`]/g, "'")
      .replace(/'s\b/g, '')
      .replace(/[^a-z0-9'-]+/g, ' ')
      .trim();
    if (!clean) return [];
    const out = [];
    clean.split(/\s+/).forEach(tok => {
      const t = tok.replace(/^['-]+|['-]+$/g, '');
      if (!t) return;
      if (t.includes('-')) {
        t.split('-').filter(Boolean).forEach(sub => out.push(sub));
      } else {
        out.push(t);
      }
    });
    return out;
  }

  function addRegularForms(set, base) {
    if (!base || base.length < 3 || INVARIABLE_WORDS.has(base)) return;
    set.add(base);
    set.add(base + 's');
    set.add(base + 'es');
    set.add(base + 'ed');
    set.add(base + 'ing');
    set.add(base + 'er');
    set.add(base + 'ers');
    set.add(base + 'est');
    set.add(base + 'ly');
    if (base.endsWith('e')) {
      const noE = base.slice(0, -1);
      set.add(base + 'd');
      set.add(base + 'r');
      set.add(base + 'rs');
      set.add(base + 'st');
      if (noE.length >= 2) set.add(noE + 'ing');
    }
    if (/[^aeiou]y$/.test(base)) {
      const stem = base.slice(0, -1);
      set.add(stem + 'ies');
      set.add(stem + 'ied');
      set.add(stem + 'ier');
      set.add(stem + 'iest');
      set.add(stem + 'ily');
    }
    if (base.endsWith('ie') && base.length >= 3) {
      set.add(base.slice(0, -2) + 'ying');
    }
    // Gấp đôi phụ âm cuối cho động từ/tính từ ngắn kết thúc bằng nguyên âm + 1 phụ âm (vd: jog -> jogging, red -> redder)
    if (/[aeiou][^aeiouwxy]$/.test(base) && !/[aeiou]{2}[^aeiou]$/.test(base)) {
      const dbl = base + base[base.length - 1];
      set.add(dbl + 'ed');
      set.add(dbl + 'ing');
      set.add(dbl + 'er');
      set.add(dbl + 'ers');
      set.add(dbl + 'est');
    }
  }

  function expandWordForms(token) {
    const w = String(token || '').toLowerCase().trim();
    const forms = new Set();
    if (!w) return forms;
    forms.add(w);
    if (INVARIABLE_WORDS.has(w)) return forms;
    if (IRREGULAR_MAP.has(w)) {
      IRREGULAR_MAP.get(w).forEach(x => forms.add(x));
    }
    const bases = [w];
    if (w.endsWith('ies') && w.length >= 5) bases.push(w.slice(0, -3) + 'y');
    if (w.endsWith('ied') && w.length >= 5) bases.push(w.slice(0, -3) + 'y');
    if (w.endsWith('es') && w.length >= 4) bases.push(w.slice(0, -2));
    if (w.endsWith('s') && !w.endsWith('ss') && w.length >= 4) bases.push(w.slice(0, -1));
    if (w.endsWith('ed') && w.length >= 5) {
      bases.push(w.slice(0, -2));
      bases.push(w.slice(0, -1)); // striped -> stripe, worried handled above
    }
    if (w.endsWith('ing') && w.length >= 6) {
      bases.push(w.slice(0, -3));
      bases.push(w.slice(0, -3) + 'e');
    }
    if (w.endsWith('ers') && w.length >= 6) {
      bases.push(w.slice(0, -1));
      bases.push(w.slice(0, -3));
      bases.push(w.slice(0, -3) + 'e');
    } else if (w.endsWith('er') && w.length >= 5) {
      bases.push(w.slice(0, -2));
      bases.push(w.slice(0, -2) + 'e');
    }
    bases.forEach(b => {
      if (IRREGULAR_MAP.has(b)) IRREGULAR_MAP.get(b).forEach(x => forms.add(x));
      addRegularForms(forms, b);
    });
    return forms;
  }

  function matchRequiredWord(sentence, target) {
    const sTokens = tokenizeEnWords(sentence);
    const tTokens = tokenizeEnWords(target);
    if (!sTokens.length || !tTokens.length) return false;
    if (tTokens.length === 1) {
      const forms = expandWordForms(tTokens[0]);
      return sTokens.some(tok => forms.has(tok));
    }
    const formSets = tTokens.map(expandWordForms);
    const span = formSets.length;
    for (let i = 0; i <= sTokens.length - span; i++) {
      let all = true;
      for (let j = 0; j < span; j++) {
        if (!formSets[j].has(sTokens[i + j])) { all = false; break; }
      }
      if (all) return true;
    }
    return false;
  }

  function checkWordPair(sentence, pair) {
    const list = Array.isArray(pair) ? pair.map(x => String(x || '').trim()).filter(Boolean) : [];
    const results = list.map(word => ({ word, found: matchRequiredWord(sentence, word) }));
    const missing = results.filter(r => !r.found).map(r => r.word);
    return { ok: list.length > 0 && missing.length === 0, missing, results };
  }

  function checkWritingQ15(answers, questions) {
    const qs = Array.isArray(questions) ? questions : [];
    const ans = Array.isArray(answers) ? answers : [];
    const warnings = [];
    let emptyCount = 0;
    qs.forEach((q, idx) => {
      const text = String(ans[idx] || '').trim();
      const empty = !text;
      if (empty) emptyCount++;
      const chk = checkWordPair(text, q && q.words);
      if (empty || !chk.ok) {
        warnings.push({ index: idx, empty, missing: chk.missing, results: chk.results });
      }
    });
    return { allOk: warnings.length === 0, emptyCount, warnings };
  }

  // ---------------- Quy đổi điểm TOEIC ước lượng (0–200) & mục tiêu ----------------
  const DEFAULT_TOEIC_TARGET = { speaking: 130, writing: 130 };
  function normalizeToeicTarget(raw) {
    const r = (raw && typeof raw === 'object') ? raw : {};
    const normOne = v => {
      const n = Number(v);
      if (!Number.isFinite(n)) return 130;
      return clampNum(Math.round(n / 10) * 10, 0, 200);
    };
    return {
      speaking: normOne(r.speaking !== undefined ? r.speaking : DEFAULT_TOEIC_TARGET.speaking),
      writing: normOne(r.writing !== undefined ? r.writing : DEFAULT_TOEIC_TARGET.writing),
    };
  }

  // Bảng nội suy tuyến tính tỉ lệ điểm thô -> điểm ước lượng thang 0–200 (không phải thang chính thức của ETS).
  const TOEIC_SCALE_TABLE = {
    speaking: [
      [0.00, 0],
      [0.20, 40],
      [0.40, 80],
      [0.60, 120],
      [0.75, 150],
      [0.88, 180],
      [1.00, 200],
    ],
    writing: [
      [0.00, 0],
      [0.20, 40],
      [0.40, 80],
      [0.60, 120],
      [0.75, 150],
      [0.88, 180],
      [1.00, 200],
    ],
  };

  function toeicEstimateScale(raw, max, skill) {
    const rVal = Number(raw);
    const mVal = Number(max);
    if (!Number.isFinite(rVal) || !Number.isFinite(mVal) || mVal <= 0 || rVal <= 0) return 0;
    const ratio = clampNum(rVal / mVal, 0, 1);
    const tbl = TOEIC_SCALE_TABLE[skill === 'writing' ? 'writing' : 'speaking'];
    for (let i = 0; i < tbl.length - 1; i++) {
      const [x0, y0] = tbl[i];
      const [x1, y1] = tbl[i + 1];
      if (ratio <= x1 || i === tbl.length - 2) {
        const t = x1 > x0 ? (ratio - x0) / (x1 - x0) : 0;
        const est = y0 + t * (y1 - y0);
        return clampNum(Math.round(est / 10) * 10, 0, 200);
      }
    }
    return 200;
  }

  function toeicTargetGap(score, target) {
    const tgt = clampNum(Math.round((Number(target) || 130) / 10) * 10, 0, 200);
    if (score === null || score === undefined || !Number.isFinite(Number(score))) {
      return { score: null, target: tgt, diff: null, shortBy: null, overBy: null, reached: false };
    }
    const sc = clampNum(Math.round(Number(score) / 10) * 10, 0, 200);
    const diff = sc - tgt;
    return {
      score: sc,
      target: tgt,
      diff,
      shortBy: Math.max(0, tgt - sc),
      overBy: Math.max(0, sc - tgt),
      reached: sc >= tgt,
    };
  }

  // ---------------- Thi thử TOEIC S&W đầy đủ (đợt I, mục 5) ----------------
  const MOCK_SPEAKING_SPECS = [
    { key: 'sp_q1', kind: 's_q12', skill: 'speaking', qRange: 'Q1', label: 'Speaking Q1 · Đọc to đoạn 1', rawMax: 3, source: 'buffer' },
    { key: 'sp_q2', kind: 's_q12', skill: 'speaking', qRange: 'Q2', label: 'Speaking Q2 · Đọc to đoạn 2', rawMax: 3, source: 'buffer' },
    { key: 'sp_q34', kind: 's_q34', skill: 'speaking', qRange: 'Q3–4', label: 'Speaking Q3–4 · Mô tả tranh', rawMax: 6, source: 'local' },
    { key: 'sp_q57', kind: 's_q57', skill: 'speaking', qRange: 'Q5–7', label: 'Speaking Q5–7 · Trả lời câu hỏi', rawMax: 9, source: 'buffer' },
    { key: 'sp_q810', kind: 's_q810', skill: 'speaking', qRange: 'Q8–10', label: 'Speaking Q8–10 · Trả lời theo thông tin', rawMax: 9, source: 'buffer' },
    { key: 'sp_q11', kind: 's_q11', skill: 'speaking', qRange: 'Q11', label: 'Speaking Q11 · Nêu ý kiến', rawMax: 5, source: 'buffer' },
  ];
  const MOCK_WRITING_SPECS = [
    { key: 'wr_q15', kind: 'w_q15', skill: 'writing', qRange: 'Q1–5', label: 'Writing Q1–5 · Viết câu theo tranh', minutes: 8, rawMax: 15, source: 'local' },
    { key: 'wr_q6', kind: 'w_email', skill: 'writing', qRange: 'Q6', label: 'Writing Q6 · Trả lời email 1', minutes: 10, rawMax: 4, source: 'buffer' },
    { key: 'wr_q7', kind: 'w_email', skill: 'writing', qRange: 'Q7', label: 'Writing Q7 · Trả lời email 2', minutes: 10, rawMax: 4, source: 'buffer' },
    { key: 'wr_q8', kind: 'w_essay', skill: 'writing', qRange: 'Q8', label: 'Writing Q8 · Bài luận nêu ý kiến', minutes: 30, rawMax: 5, source: 'buffer' },
  ];

  function mockPlanSpecs(mode) {
    if (mode === 'speaking') return MOCK_SPEAKING_SPECS.map(s => Object.assign({}, s));
    if (mode === 'writing') return MOCK_WRITING_SPECS.map(s => Object.assign({}, s));
    return MOCK_SPEAKING_SPECS.concat(MOCK_WRITING_SPECS).map(s => Object.assign({}, s));
  }

  function mockDefaultSpeakingParts(kind, item) {
    if (kind === 's_q12') return [{ question: 'Read the text aloud.', seconds: 45, transcript: '', done: false }];
    if (kind === 's_q34') {
      return ((item && item.images) || []).map((img, i) => ({
        question: 'Describe picture Q' + (i + 3) + ' in as much detail as possible.',
        seconds: 30,
        desc_en: img.desc_en || '',
        transcript: '',
        done: false,
      }));
    }
    if (kind === 's_q57' || kind === 's_q810') {
      return ((item && item.questions) || []).map((q, i) => ({
        question: q,
        seconds: i === 2 ? 30 : 15,
        transcript: '',
        done: false,
      }));
    }
    return [{ question: (item && item.question) || '', seconds: 60, transcript: '', done: false }];
  }

  function mockCreateActive(mode, preparedSections, opts) {
    const o = opts || {};
    const now = Number(o.now) || Date.now();
    const list = Array.isArray(preparedSections) ? preparedSections : [];
    if (!list.length) return null;
    const m = mode === 'speaking' || mode === 'writing' ? mode : 'both';
    const sections = list.map((s, idx) => {
      const kind = String(s.kind || '');
      const isSp = kind.startsWith('s_');
      const base = {
        key: String(s.key || ('sec_' + idx)),
        kind,
        skill: isSp ? 'speaking' : 'writing',
        qRange: String(s.qRange || ''),
        label: String(s.label || kind),
        rawMax: Number(s.rawMax) || 0,
        attemptId: String(s.attemptId || ('m' + now.toString(36) + 's' + idx)),
        item: s.item,
        done: false,
      };
      if (isSp) {
        base.parts = mockDefaultSpeakingParts(kind, s.item);
        base.rec = [];
        base.infoDone = false;
      } else {
        base.minutes = Math.max(1, Math.round(Number(s.minutes) || WRITE_DRAFT_MINUTES[kind] || 10));
        const qLen = (s.item && s.item.questions && s.item.questions.length) || 5;
        base.answer = kind === 'w_q15' ? Array.from({ length: qLen }, () => '') : '';
        base.startedAt = 0;
        base.seconds = 0;
      }
      return base;
    });
    return {
      id: String(o.id || ('mock_' + now)),
      mode: m,
      startedAt: now,
      updatedAt: now,
      sectionIdx: 0,
      partIdx: 0,
      sections,
    };
  }

  function mockNormalizeActive(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sections) || !raw.sections.length) return null;
    const mode = raw.mode === 'speaking' || raw.mode === 'writing' ? raw.mode : 'both';
    const sections = raw.sections.map((s, idx) => {
      if (!s || typeof s !== 'object' || !s.kind || !s.item) return null;
      const kind = String(s.kind);
      const isSp = kind.startsWith('s_');
      const sec = {
        key: String(s.key || ('sec_' + idx)),
        kind,
        skill: isSp ? 'speaking' : 'writing',
        qRange: String(s.qRange || ''),
        label: String(s.label || kind),
        rawMax: Number(s.rawMax) || 0,
        attemptId: String(s.attemptId || ('m0s' + idx)),
        item: s.item,
        done: !!s.done,
      };
      if (isSp) {
        const defParts = mockDefaultSpeakingParts(kind, s.item);
        const rawParts = Array.isArray(s.parts) && s.parts.length ? s.parts : defParts;
        sec.parts = rawParts.map((p, pi) => ({
          question: String((p && p.question) || (defParts[pi] && defParts[pi].question) || ''),
          seconds: Number((p && p.seconds) || (defParts[pi] && defParts[pi].seconds) || 30),
          desc_en: (p && p.desc_en) || (defParts[pi] && defParts[pi].desc_en) || '',
          transcript: String((p && p.transcript) || ''),
          done: !!(p && p.done),
          // Máy nghe lại bản ghi (Gemini hoặc Whisper): số liệu nói và từng từ (độ tin cậy) để chấm, đối chiếu Q1–2
          ...(p && p.speech && typeof p.speech === 'object' ? { speech: p.speech } : {}),
          ...(p && Array.isArray(p.words) ? { words: p.words.slice(0, 600) } : {}),
          ...(daNgheLai(p) ? { asr: p.asr } : {}),
        }));
        sec.rec = Array.isArray(s.rec) ? s.rec.map(Boolean) : [];
        sec.infoDone = !!s.infoDone;
        if (sec.parts.length && sec.parts.every(p => p.done)) sec.done = true;
      } else {
        sec.minutes = Math.max(1, Math.round(Number(s.minutes) || WRITE_DRAFT_MINUTES[kind] || 10));
        const qLen = (s.item && s.item.questions && s.item.questions.length) || 5;
        sec.answer = kind === 'w_q15'
          ? (Array.isArray(s.answer) ? s.answer.map(x => String(x || '')) : Array.from({ length: qLen }, () => ''))
          : String(s.answer || '');
        sec.startedAt = Number(s.startedAt) || 0;
        sec.pausedAt = s.pausedAt && Number(s.pausedAt) > 0 ? Number(s.pausedAt) : null;
        sec.pausedMs = Math.max(0, Number(s.pausedMs) || 0);
        sec.seconds = Math.max(0, Number(s.seconds) || 0);
      }
      return sec;
    }).filter(Boolean);
    if (!sections.length) return null;

    let sectionIdx = sections.findIndex(s => !s.done);
    if (sectionIdx < 0) sectionIdx = sections.length;
    let partIdx = 0;
    if (sectionIdx < sections.length && sections[sectionIdx].skill === 'speaking') {
      const pIdx = sections[sectionIdx].parts.findIndex(p => !p.done);
      partIdx = pIdx >= 0 ? pIdx : 0;
    }
    return {
      id: String(raw.id || ('mock_' + (raw.startedAt || 0))),
      mode,
      startedAt: Number(raw.startedAt) || 0,
      updatedAt: Number(raw.updatedAt) || Number(raw.startedAt) || 0,
      sectionIdx,
      partIdx,
      sections,
    };
  }

  function mockProgress(active) {
    const m = mockNormalizeActive(active);
    if (!m) return null;
    const totalSections = m.sections.length;
    const doneSections = m.sections.filter(s => s.done).length;
    const spSecs = m.sections.filter(s => s.skill === 'speaking');
    const wrSecs = m.sections.filter(s => s.skill === 'writing');
    return {
      sectionIdx: m.sectionIdx,
      partIdx: m.partIdx,
      totalSections,
      doneSections,
      curSection: m.sectionIdx < totalSections ? m.sections[m.sectionIdx] : null,
      speakingDone: spSecs.filter(s => s.done).length,
      speakingTotal: spSecs.length,
      writingDone: wrSecs.filter(s => s.done).length,
      writingTotal: wrSecs.length,
      allDone: doneSections >= totalSections,
    };
  }

  function mockCompleteSpeakingPart(active, secIdx, partIdx, transcript, opts) {
    const o = opts || {};
    const m = mockNormalizeActive(active);
    if (!m || !m.sections[secIdx] || m.sections[secIdx].skill !== 'speaking') {
      return { active: m, finishedSection: false, finishedExam: false };
    }
    const sec = m.sections[secIdx];
    if (!sec.parts[partIdx]) return { active: m, finishedSection: false, finishedExam: false };
    // Whisper đã điền bản chữ trước (chạy nền) thì không ghi đè bằng chuỗi rỗng
    const tr = String(transcript || '').trim();
    if (tr || !daNgheLai(sec.parts[partIdx])) sec.parts[partIdx].transcript = tr;
    sec.parts[partIdx].done = true;
    if (o.hasRec) sec.rec[partIdx] = true;
    if (sec.kind === 's_q810') sec.infoDone = true;
    const nextP = sec.parts.findIndex(p => !p.done);
    let finishedSection = false;
    if (nextP < 0) {
      sec.done = true;
      finishedSection = true;
    }
    m.updatedAt = Number(o.now) || Date.now();
    const norm = mockNormalizeActive(m);
    const finishedExam = norm.sectionIdx >= norm.sections.length;
    return { active: norm, finishedSection, finishedExam };
  }

  // ---- Giọng đọc tiếng Anh (Web Speech) ----
  // Xếp giọng từ tự nhiên nhất: giọng thần kinh "Natural/Online" (Edge) > giọng Google (Chrome, qua mạng) > giọng mạng khác
  // > giọng tự nhiên cài trên Windows > giọng SAPI cũ (Microsoft David/Zira/Mark, nghe như máy). Giọng Mỹ trước, rồi Anh/Canada/Úc.
  // Giọng người lớn đọc tự nhiên, theo thứ tự nên chọn trước (cộng điểm để Edge không xếp theo bảng chữ cái).
  const VOICE_PREFERRED = ['ava', 'andrew', 'emma', 'brian', 'jenny', 'aria', 'guy', 'christopher', 'eric', 'michelle', 'roger', 'steffan', 'sonia', 'ryan', 'libby', 'thomas', 'natasha', 'william', 'clara', 'liam'];
  // Giọng trẻ em của Edge (Ana: Mỹ, Maisie: Anh): không để tự chọn làm giọng đọc đề.
  const VOICE_CHILD = /\b(ana|maisie)\b/i;
  function voiceIsChild(v) { return VOICE_CHILD.test(String((v && v.name) || '')); }
  // Giọng Kokoro (đọc trên máy, server/tts.js) mang tên 'kokoro:af_heart': a = Mỹ, b = Anh; f = nữ, m = nam.
  const KOKORO_PREFIX = 'kokoro:';
  const isKokoroVoice = name => /^kokoro:[ab][fm]_[a-z]+$/.test(String(name || ''));
  const kokoroId = name => (isKokoroVoice(name) ? String(name).slice(KOKORO_PREFIX.length) : '');
  // Người gọi mặc định khi giọng chính là Kokoro: giọng Kokoro khác giới, cùng vùng
  function kokoroPartner(id) {
    const us = String(id || '')[0] !== 'b', female = String(id || '')[1] === 'f';
    return us ? (female ? 'am_michael' : 'af_heart') : (female ? 'bm_george' : 'bf_emma');
  }
  // Danh sách giọng Kokoro server trả về → "giọng" cho trang Thử giọng (cùng dạng với giọng của trình duyệt)
  function kokoroVoiceObjs(list) {
    return (Array.isArray(list) ? list : []).filter(v => v && /^[ab][fm]_[a-z]+$/.test(String(v.id)))
      .map(v => ({ name: KOKORO_PREFIX + v.id, lang: v.id[0] === 'b' ? 'en-GB' : 'en-US', localService: true, kokoro: true, grade: String(v.grade || ''), gender: v.id[1] }));
  }
  // Giọng chính mặc định khi người học chưa chọn gì: Kokoro Heart (hạng A, người học chọn ngày 3/12/2026).
  // Muốn để trình duyệt tự chọn giọng của nó thì lưu VOICE_BROWSER_AUTO.
  const DEFAULT_VOICE = 'kokoro:af_heart';
  const VOICE_BROWSER_AUTO = 'trinh-duyet';
  // Giọng chính thật sự dùng từ lựa chọn đã lưu ('' = mặc định). kokoroOk: true/false khi server đã trả lời, null khi chưa biết.
  // Biết chắc Kokoro không dùng được thì trả '' (trình duyệt tự chọn, C.pickVoices) để khỏi gửi yêu cầu hỏng.
  function mainVoiceName(saved, kokoroOk) {
    const s = String(saved || '');
    if (s === VOICE_BROWSER_AUTO) return '';
    const name = s || DEFAULT_VOICE;
    return isKokoroVoice(name) && kokoroOk === false ? '' : name;
  }
  // Đổi một lần sang Heart (3/12/2026, người học bảo "thay bằng Heart"): bỏ giọng chính đã lưu để về mặc định,
  // bỏ giọng người gọi của trình duyệt để người gọi thành Kokoro Michael; giọng người gọi Kokoro đã chọn thì giữ.
  // Trả null khi đã đổi rồi (mark trùng).
  const VOICE_MIGRATE_MARK = 'heart-1';
  function voiceChoiceMigrate(st) {
    const s = st || {};
    if (s.mark === VOICE_MIGRATE_MARK) return null;
    return { main: '', caller: isKokoroVoice(s.caller) ? String(s.caller) : '', mark: VOICE_MIGRATE_MARK };
  }
  // Tên giọng sẽ đọc cho một vai. 'caller' dùng giọng người gọi đã chọn; chưa chọn mà giọng chính là Kokoro thì lấy giọng Kokoro khác giới.
  // Trả '' khi để trình duyệt tự chọn (C.pickVoices).
  function speechVoiceFor(role, mainName, callerName) {
    if (role !== 'caller') return String(mainName || '');
    if (callerName && callerName !== mainName) return String(callerName);
    return isKokoroVoice(mainName) ? KOKORO_PREFIX + kokoroPartner(kokoroId(mainName)) : '';
  }
  // Tốc độ gửi cho Kokoro: làm tròn 0,05 trong [0,5; 2] (để file đệm trên server dùng lại được)
  function kokoroSpeed(rate) {
    const r = Number(rate);
    return Math.round(Math.min(2, Math.max(0.5, Number.isFinite(r) && r > 0 ? r : 1)) * 20) / 20;
  }
  // Chia câu cho Kokoro: như splitSpeech, nhưng đoạn đầu dài thì cắt ở dấu phẩy đầu tiên để nghe được sớm
  // (máy soạn mất khoảng 2/3 thời lượng câu; câu sau được soạn trong lúc đang đọc câu trước).
  function kokoroChunks(text) {
    const out = splitSpeech(text, 160);
    if (out.length && out[0].length > 90) {
      const m = out[0].slice(25, 90).search(/[,;:]\s/);
      if (m >= 0) { const cut = 25 + m + 1; out.splice(0, 1, out[0].slice(0, cut).trim(), out[0].slice(cut).trim()); }
    }
    return out.filter(Boolean);
  }
  function voiceScore(v) {
    const n = String((v && v.name) || '');
    const lang = String((v && v.lang) || '').replace('_', '-');
    if (!/^en(-|$)/i.test(lang)) return -1000;
    if (isKokoroVoice(n)) return 1;   // chỉ dùng khi người học tự chọn ở trang Thử giọng
    let s = /natural/i.test(n) ? 100 : /online/i.test(n) ? 90 : /google/i.test(n) ? 80 : v.localService === false ? 60 : /\b(aria|jenny|guy|ava|andrew|emma|brian|sonia|ryan|libby)\b/i.test(n) ? 50 : 10;
    s += /^en-US/i.test(lang) ? 5 : /^en-(GB|CA|AU|IE|NZ)/i.test(lang) ? 3 : 1;
    const i = VOICE_PREFERRED.findIndex(x => new RegExp('\\b' + x + '\\b', 'i').test(n));
    if (i >= 0) s += VOICE_PREFERRED.length - i;
    if (voiceIsChild(v)) s -= 45;
    return s;
  }
  function rankVoices(voices) {
    return (voices || []).filter(v => voiceScore(v) > 0).slice().sort((a, b) => voiceScore(b) - voiceScore(a) || String(a.name).localeCompare(String(b.name)));
  }
  // Chọn giọng chính (theo tên người dùng chọn nếu còn) và giọng thứ hai cho "người gọi" ở Q8–10.
  // callerName: giọng người gọi người dùng chọn tay; trùng giọng chính hoặc không còn thì tự chọn giọng khác chất lượng gần bằng.
  function pickVoices(voices, preferredName, callerName) {
    const ranked = rankVoices(voices);
    const main = ranked.find(v => v.name === preferredName) || ranked[0] || null;
    let chosen = main && callerName ? ranked.find(v => v.name === callerName && v.name !== main.name) : null;
    if (!chosen && main && isKokoroVoice(main.name)) chosen = ranked.find(v => v.name === KOKORO_PREFIX + kokoroPartner(kokoroId(main.name))) || null;
    const alt = main ? (chosen || ranked.find(v => v !== main && v.name !== main.name && !voiceIsChild(v) && voiceScore(v) >= voiceScore(main) - 25) || main) : null;
    return { main, alt, ranked };
  }
  // Vùng giọng theo mã ngôn ngữ (đề TOEIC dùng giọng Mỹ, Anh, Úc, Canada)
  function voiceRegion(v) {
    const lang = String((v && v.lang) || '').replace('_', '-').toUpperCase();
    return /^EN-US/.test(lang) ? 'us' : /^EN-GB/.test(lang) ? 'gb' : /^EN-AU/.test(lang) ? 'au' : /^EN-CA/.test(lang) ? 'ca' : 'other';
  }
  // Nhóm giọng cho trang Thử giọng: natural (giọng thần kinh Natural/Online của Edge), google (Chrome), may (giọng cài trong máy, giọng khác)
  function voiceGroup(v) {
    const n = String((v && v.name) || '');
    return isKokoroVoice(n) ? 'kokoro' : /natural|online/i.test(n) ? 'natural' : /google/i.test(n) ? 'google' : 'may';
  }
  // Tên gọn để hiện: "Microsoft Ava Online (Natural) - English (United States)" → "Ava", "kokoro:af_heart" → "Heart"
  function voiceShortName(v) {
    const n = String((v && v.name) || '').trim();
    if (isKokoroVoice(n)) { const w = kokoroId(n).slice(3); return w[0].toUpperCase() + w.slice(1); }
    const m = n.match(/^Microsoft\s+(.+?)(?:\s+Online)?(?:\s+\(Natural\))?(?:\s+-\s+.*)?$/i);
    return (m ? m[1] : n.replace(/\s+-\s+English.*$/i, '')).trim() || n;
  }
  // Tách đoạn dài thành câu để đọc lần lượt (giọng Google của Chrome hay tự ngắt khi một lượt đọc dài quá khoảng 15 giây)
  function splitSpeech(text, maxLen) {
    const max = maxLen || 180;
    const parts = String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(Boolean);
    const out = [];
    parts.forEach(p => {
      if (p.length <= max) { out.push(p); return; }
      let cur = '';
      p.split(/(?<=[,;:])\s+/).forEach(c => { if (cur && (cur + ' ' + c).length > max) { out.push(cur); cur = c; } else cur = cur ? cur + ' ' + c : c; });
      if (cur) out.push(cur);
    });
    return out;
  }

  // Thi lại đúng bộ đề của một bài thi thử cũ: lấy đề của từng phần từ bài làm đã lưu (phần thi thử không lưu đề riêng).
  // Trả danh sách phần thi để đưa vào mockCreateActive, hoặc null nếu thiếu đề của phần nào.
  function mockRedoSections(mockRec, attempts) {
    if (!mockRec || !Array.isArray(mockRec.sections) || !mockRec.sections.length) return null;
    const byId = new Map((attempts || []).filter(Boolean).map(a => [a.id, a]));
    const specs = new Map(MOCK_SPEAKING_SPECS.concat(MOCK_WRITING_SPECS).map(s => [s.key, s]));
    const out = [];
    for (const s of mockRec.sections) {
      const att = byId.get(s.attemptId);
      if (!att || !att.item) return null;
      const spec = specs.get(s.key) || {};
      out.push({
        key: s.key, kind: s.kind, qRange: s.qRange || spec.qRange || '', label: s.label || spec.label || s.kind,
        rawMax: s.rawMax || spec.rawMax || 0, minutes: spec.minutes, item: JSON.parse(JSON.stringify(att.item)),
      });
    }
    return out;
  }

  // Bản chữ do máy nghe lại bản ghi (asr: 'gemini' hoặc 'whisper'), khác bản gõ tay
  function daNgheLai(p) { return Boolean(p && (p.asr === 'whisper' || p.asr === 'gemini')); }

  // Máy nghe lại xong một phần nói (chạy nền, có thể về sau khi đã sang câu khác): điền bản chữ của Gemini/Whisper (res.engine).
  // Bản chữ rỗng thì giữ bản cũ. Trả về bản active mới (không đổi trạng thái làm bài).
  function mockApplyWhisper(active, secIdx, partIdx, res) {
    const m = mockNormalizeActive(active);
    const sec = m && m.sections[secIdx];
    if (!sec || sec.skill !== 'speaking' || !sec.parts[partIdx] || !res) return m;
    const p = sec.parts[partIdx];
    const text = String(res.text || '').trim();
    if (text) p.transcript = text;
    if (res.speech) p.speech = res.speech;
    if (Array.isArray(res.words)) p.words = res.words.slice(0, 600);
    p.asr = res.engine === 'gemini' ? 'gemini' : 'whisper';
    return mockNormalizeActive(m);
  }

  function mockStartWritingSection(active, secIdx, now) {
    const m = mockNormalizeActive(active);
    if (!m || !m.sections[secIdx] || m.sections[secIdx].skill !== 'writing') return m;
    const tNow = Number(now) || Date.now();
    const sec = m.sections[secIdx];
    if (!sec.startedAt) {
      sec.startedAt = tNow;
      sec.pausedAt = null;
      sec.pausedMs = 0;
    } else if (sec.pausedAt) {
      sec.pausedMs = Math.max(0, Number(sec.pausedMs) || 0) + Math.max(0, tNow - sec.pausedAt);
      sec.pausedAt = null;
    }
    m.updatedAt = tNow;
    return m;
  }

  function mockPauseWritingSection(active, secIdx, now) {
    const m = mockNormalizeActive(active);
    if (!m || !m.sections[secIdx] || m.sections[secIdx].skill !== 'writing') return m;
    const sec = m.sections[secIdx];
    if (sec.done || !sec.startedAt || sec.pausedAt) return m;
    const tNow = Number(now) || Date.now();
    sec.pausedAt = tNow;
    m.updatedAt = tNow;
    return m;
  }

  function mockResetWritingSection(active, secIdx, opts) {
    const o = opts || {};
    const m = mockNormalizeActive(active);
    if (!m || !m.sections[secIdx] || m.sections[secIdx].skill !== 'writing') return m;
    const sec = m.sections[secIdx];
    if (sec.done) return m;
    sec.startedAt = 0;
    sec.pausedAt = null;
    sec.pausedMs = 0;
    sec.seconds = 0;
    if (o.clearAnswer) {
      const qLen = (sec.item && sec.item.questions && sec.item.questions.length) || 5;
      sec.answer = sec.kind === 'w_q15' ? Array.from({ length: qLen }, () => '') : '';
    }
    m.updatedAt = Number(o.now) || Date.now();
    return m;
  }

  function mockUpdateWritingAnswer(active, secIdx, answer, now) {
    const m = mockNormalizeActive(active);
    if (!m || !m.sections[secIdx] || m.sections[secIdx].skill !== 'writing') return m;
    const sec = m.sections[secIdx];
    sec.answer = sec.kind === 'w_q15'
      ? (Array.isArray(answer) ? answer.map(x => String(x || '')) : sec.answer)
      : String(answer === undefined ? '' : answer);
    m.updatedAt = Number(now) || Date.now();
    return m;
  }

  function mockWritingSectionStatus(sec, now) {
    const tNow = now === undefined ? Date.now() : Number(now);
    if (!sec || sec.skill !== 'writing') return { started: false, paused: false, expired: false, leftMs: 0, elapsedSec: 0, durationMs: 0 };
    const minutes = Math.max(1, Math.round(Number(sec.minutes) || WRITE_DRAFT_MINUTES[sec.kind] || 10));
    const durationMs = minutes * 60000;
    const startedAt = Number(sec.startedAt) || 0;
    if (!startedAt) return { started: false, paused: false, expired: false, leftMs: durationMs, elapsedSec: 0, durationMs };
    const paused = Boolean(sec.pausedAt && Number(sec.pausedAt) > 0);
    const pausedMs = Math.max(0, Number(sec.pausedMs) || 0);
    const refNow = paused ? Math.max(startedAt, Number(sec.pausedAt)) : tNow;
    const activeMs = Math.max(0, refNow - startedAt - pausedMs);
    const leftMs = Math.max(0, durationMs - activeMs);
    const elapsedSec = Math.min(minutes * 60, Math.max(0, Math.round(activeMs / 1000)));
    return { started: true, paused, expired: leftMs <= 0, leftMs, elapsedSec, durationMs };
  }

  function mockCompleteWritingSection(active, secIdx, now) {
    const m = mockNormalizeActive(active);
    if (!m || !m.sections[secIdx] || m.sections[secIdx].skill !== 'writing') {
      return { active: m, finishedExam: false };
    }
    const tNow = Number(now) || Date.now();
    const sec = m.sections[secIdx];
    const st = mockWritingSectionStatus(sec, tNow);
    sec.seconds = Math.max(1, st.elapsedSec || (sec.minutes * 60));
    sec.done = true;
    m.updatedAt = tNow;
    const norm = mockNormalizeActive(m);
    return { active: norm, finishedExam: norm.sectionIdx >= norm.sections.length };
  }

  function attemptRawScore(att) {
    if (!att || !att.result) return null;
    const r = att.result;
    const kind = String(att.kind || '');
    if (kind.startsWith('s_') || kind === 'w_q15') {
      const parts = Array.isArray(r.parts) ? r.parts : [];
      if (!parts.length && typeof r.score === 'number') {
        const defMax = kind === 'w_q15' ? 15 : kind === 's_q11' ? 5 : 3;
        return { score: Math.round(r.score * 10) / 10, max: Number(r.score_max) || defMax, parts: [] };
      }
      const defPartMax = kind === 's_q11' ? 5 : 3;
      const score = Math.round(parts.reduce((acc, p) => acc + (Number(p && p.score) || 0), 0) * 10) / 10;
      const max = parts.reduce((acc, p) => acc + (Number(p && p.score_max) || defPartMax), 0);
      return { score, max, parts: parts.map(p => ({ score: Number(p && p.score) || 0, max: Number(p && p.score_max) || defPartMax })) };
    }
    const max = Number(r.score_max) || (kind === 'w_email' ? 4 : 5);
    return { score: Math.round((Number(r.score) || 0) * 10) / 10, max, parts: [{ score: Number(r.score) || 0, max }] };
  }

  function summarizeMockResult(mockSections, attemptsById, toeicTarget) {
    const list = Array.isArray(mockSections) ? mockSections : [];
    const map = attemptsById instanceof Map ? attemptsById : new Map(Object.entries(attemptsById || {}));
    const tgt = normalizeToeicTarget(toeicTarget);

    let spRaw = 0, spMax = 0, spCount = 0, spGraded = 0;
    let wrRaw = 0, wrMax = 0, wrCount = 0, wrGraded = 0;
    const sections = list.map(s => {
      const att = map.get(s.attemptId) || null;
      const sc = attemptRawScore(att);
      const skill = s.skill || (String(s.kind || '').startsWith('s_') ? 'speaking' : 'writing');
      if (skill === 'speaking') {
        spCount++;
        if (sc) { spRaw += sc.score; spMax += sc.max; spGraded++; }
      } else {
        wrCount++;
        if (sc) { wrRaw += sc.score; wrMax += sc.max; wrGraded++; }
      }
      return {
        key: s.key,
        kind: s.kind,
        skill,
        qRange: s.qRange,
        label: s.label,
        attemptId: s.attemptId,
        graded: !!sc,
        score: sc ? sc.score : null,
        max: sc ? sc.max : (Number(s.rawMax) || 0),
        parts: sc ? sc.parts : [],
      };
    });

    const speaking = spCount > 0 ? {
      raw: Math.round(spRaw * 10) / 10,
      max: spMax,
      graded: spGraded,
      total: spCount,
      complete: spGraded === spCount,
      estimated: spGraded === spCount && spMax > 0 ? toeicEstimateScale(spRaw, spMax, 'speaking') : null,
      gap: spGraded === spCount && spMax > 0 ? toeicTargetGap(toeicEstimateScale(spRaw, spMax, 'speaking'), tgt.speaking) : toeicTargetGap(null, tgt.speaking),
    } : null;

    const writing = wrCount > 0 ? {
      raw: Math.round(wrRaw * 10) / 10,
      max: wrMax,
      graded: wrGraded,
      total: wrCount,
      complete: wrGraded === wrCount,
      estimated: wrGraded === wrCount && wrMax > 0 ? toeicEstimateScale(wrRaw, wrMax, 'writing') : null,
      gap: wrGraded === wrCount && wrMax > 0 ? toeicTargetGap(toeicEstimateScale(wrRaw, wrMax, 'writing'), tgt.writing) : toeicTargetGap(null, tgt.writing),
    } : null;

    return {
      sections,
      gradedCount: spGraded + wrGraded,
      totalCount: list.length,
      allGraded: list.length > 0 && (spGraded + wrGraded) === list.length,
      speaking,
      writing,
    };
  }

  function latestMockEstimates(mocks, attempts) {
    const mockList = Array.isArray(mocks) ? mocks : [];
    const byId = new Map((Array.isArray(attempts) ? attempts : []).filter(a => a && a.id).map(a => [a.id, a]));
    let speaking = null;
    let writing = null;
    for (let i = mockList.length - 1; i >= 0; i--) {
      const m = mockList[i];
      if (!m || !Array.isArray(m.sections)) continue;
      const sum = summarizeMockResult(m.sections, byId, null);
      if (speaking === null && sum.speaking && sum.speaking.estimated !== null) {
        speaking = { score: sum.speaking.estimated, raw: sum.speaking.raw, max: sum.speaking.max, mockId: m.id, t: m.finishedAt || m.t };
      }
      if (writing === null && sum.writing && sum.writing.estimated !== null) {
        writing = { score: sum.writing.estimated, raw: sum.writing.raw, max: sum.writing.max, mockId: m.id, t: m.finishedAt || m.t };
      }
      if (speaking !== null && writing !== null) break;
    }
    return { speaking, writing };
  }

  // ---------------- So sánh bản cũ và bản mới theo từng trường (đợt J: Báo lỗi thời) ----------------
  function contentValuesEqual(a, b) {
    if (a === b) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    const aArr = Array.isArray(a);
    const bArr = Array.isArray(b);
    if (aArr !== bArr) return false;
    if (aArr) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!contentValuesEqual(a[i], b[i])) return false;
      }
      return true;
    }
    const ak = Object.keys(a).filter(k => a[k] !== undefined);
    const bk = Object.keys(b).filter(k => b[k] !== undefined);
    if (ak.length !== bk.length) return false;
    for (let i = 0; i < ak.length; i++) {
      const k = ak[i];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!contentValuesEqual(a[k], b[k])) return false;
    }
    return true;
  }

  function contentDiffFields(oldItem, newItem, fieldOrder) {
    const a = (oldItem && typeof oldItem === 'object') ? oldItem : {};
    const b = (newItem && typeof newItem === 'object') ? newItem : {};
    const keys = [];
    const seen = new Set();
    const pushKey = k => { if (k && !seen.has(k)) { seen.add(k); keys.push(k); } };
    if (Array.isArray(fieldOrder) && fieldOrder.length) {
      fieldOrder.forEach(pushKey);
    } else {
      Object.keys(a).forEach(pushKey);
      Object.keys(b).forEach(pushKey);
    }
    return keys
      .filter(k => Object.prototype.hasOwnProperty.call(a, k) || Object.prototype.hasOwnProperty.call(b, k))
      .map(key => {
        const before = a[key];
        const after = b[key];
        return { key, changed: !contentValuesEqual(before, after), before, after };
      });
  }

  // ---------------- Phiên tập trung & nghỉ giữa phiên (đợt K) ----------------
  const FOCUS_MIN_CREDIT = 25;
  const FOCUS_DEFAULT_MIN = 50;
  const BREAK_DEFAULT_MIN = 10;

  function focusIsPaused(run) {
    return !!(run && typeof run === 'object' && run.pausedAt !== undefined && run.pausedAt !== null && Number.isFinite(Number(run.pausedAt)));
  }

  function focusElapsedMs(run, now) {
    if (!run || typeof run !== 'object' || !Number.isFinite(Number(run.start))) return 0;
    const tNow = now === undefined ? Date.now() : Number(now);
    const start = Number(run.start);
    const pausedMs = Math.max(0, Number(run.pausedMs) || 0);
    const ref = focusIsPaused(run) ? Number(run.pausedAt) : tNow;
    return Math.max(0, ref - start - pausedMs);
  }

  function focusElapsedMin(run, now) {
    return focusElapsedMs(run, now) / 60000;
  }

  function focusLeft(run, now) {
    if (!run || typeof run !== 'object' || !Number.isFinite(Number(run.start))) return 0;
    const min = Math.max(1, Number(run.min) || FOCUS_DEFAULT_MIN);
    return Math.max(0, min * 60000 - focusElapsedMs(run, now));
  }

  function focusPause(run, now) {
    if (!run || typeof run !== 'object' || !Number.isFinite(Number(run.start))) return null;
    const tNow = now === undefined ? Date.now() : Number(now);
    const pausedMs = Math.max(0, Number(run.pausedMs) || 0);
    if (focusIsPaused(run)) {
      return Object.assign({}, run, { pausedAt: Number(run.pausedAt), pausedMs });
    }
    return Object.assign({}, run, { pausedAt: tNow, pausedMs });
  }

  function focusResume(run, now) {
    if (!run || typeof run !== 'object' || !Number.isFinite(Number(run.start))) return null;
    const tNow = now === undefined ? Date.now() : Number(now);
    const pausedMs = Math.max(0, Number(run.pausedMs) || 0);
    if (!focusIsPaused(run)) {
      return Object.assign({}, run, { pausedAt: null, pausedMs });
    }
    const extra = Math.max(0, tNow - Number(run.pausedAt));
    return Object.assign({}, run, { pausedAt: null, pausedMs: pausedMs + extra });
  }

  function focusAddMinutes(run, n) {
    if (!run || typeof run !== 'object' || !Number.isFinite(Number(run.start))) return null;
    const curMin = Math.max(1, Number(run.min) || FOCUS_DEFAULT_MIN);
    const add = Number(n);
    const nextMin = Number.isFinite(add) ? Math.max(1, curMin + add) : curMin;
    return Object.assign({}, run, {
      min: nextMin,
      pausedAt: focusIsPaused(run) ? Number(run.pausedAt) : null,
      pausedMs: Math.max(0, Number(run.pausedMs) || 0),
    });
  }

  function breakLeft(run, now) {
    if (!run || typeof run !== 'object' || !Number.isFinite(Number(run.start))) return 0;
    const tNow = now === undefined ? Date.now() : Number(now);
    const min = Math.max(1, Number(run.min) || BREAK_DEFAULT_MIN);
    const elapsed = Math.max(0, tNow - Number(run.start));
    return Math.max(0, min * 60000 - elapsed);
  }

  // ---------------- Khóa luận từ sheet kế hoạch (đợt M) ----------------
  function thesisIsDoneStatus(status) {
    const s = String(status || '').trim().toLowerCase();
    return s === 'xong' || s === 'bỏ qua';
  }

  function thesisMinutesByStep(sessions) {
    const out = {};
    (Array.isArray(sessions) ? sessions : []).forEach(x => {
      if (!x || typeof x !== 'object') return;
      const step = String(x.step || '').trim();
      const min = Number(x.min);
      if (!step || !Number.isFinite(min) || min <= 0) return;
      out[step] = (out[step] || 0) + Math.round(min);
    });
    return out;
  }

  function thesisVscodeUrl(planFile, line) {
    const raw = String(planFile || '').trim();
    if (!raw) return '';
    const norm = raw.replace(/\\/g, '/');
    const pathPart = norm.startsWith('/') ? encodeURI(norm) : ('/' + encodeURI(norm));
    const ln = Math.round(Number(line));
    return 'vscode://file' + pathPart + (Number.isFinite(ln) && ln > 0 ? ':' + ln : '');
  }

  function thesisNormalizeSummary(data) {
    if (!data || typeof data !== 'object') return null;
    const sum = data.summary && typeof data.summary === 'object' ? data.summary : data;
    const hoursLeft = Number(sum.hoursLeft);
    const daysLeft = Number(sum.daysLeft);
    const hoursPerDay = Number(sum.hoursPerDay);
    if (!Number.isFinite(hoursLeft) || !Number.isFinite(daysLeft) || !Number.isFinite(hoursPerDay)) return null;
    const firstNext = (Array.isArray(data.next) && data.next[0])
      || (sum.nextTask && typeof sum.nextTask === 'object' ? sum.nextTask : null)
      || (Array.isArray(sum.next) && sum.next[0])
      || null;
    const nextTask = firstNext && typeof firstNext === 'object'
      ? {
          step: String(firstNext.step || '').trim(),
          stepLabel: String(firstNext.stepLabel || '').trim(),
          stepTitle: String(firstNext.stepTitle || '').trim(),
          taskText: String((firstNext.task && firstNext.task.text) || firstNext.taskText || '').trim(),
          overdue: Boolean(firstNext.overdue),
        }
      : null;
    const out = {
      hoursLeft: Math.max(0, Math.round(hoursLeft * 10) / 10),
      daysLeft: Math.max(1, Math.round(daysLeft)),
      hoursPerDay: Math.max(0, Math.round(hoursPerDay * 10) / 10),
      fetchedAt: String(data.fetchedAt || sum.fetchedAt || ''),
    };
    if (Number.isFinite(Number(sum.tasksDone))) out.tasksDone = Math.max(0, Math.round(Number(sum.tasksDone)));
    if (Number.isFinite(Number(sum.tasks))) out.tasks = Math.max(0, Math.round(Number(sum.tasks)));
    if (Number.isFinite(Number(sum.pct))) out.pct = clampNum(Math.round(Number(sum.pct)), 0, 100);
    if (nextTask && (nextTask.step || nextTask.stepTitle || nextTask.taskText)) out.nextTask = nextTask;
    return out;
  }

  // ---------------- Xưởng Kotlin: Markdown rút gọn an toàn & Tiến độ học (đợt N) ----------------
  function escapeHtmlPure(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  // Định dạng nội dòng an toàn: escape HTML TRƯỚC, giữ nguyên code trong `...`, rồi mới xử lý **đậm**.
  function renderSimpleInlineMarkdown(raw) {
    const clean = String(raw === undefined || raw === null ? '' : raw).replace(/\u0000/g, '');
    const escaped = escapeHtmlPure(clean);
    const codeSlots = [];
    const withSlots = escaped.replace(/`([^`\n]+)`/g, (_, inner) => {
      const idx = codeSlots.length;
      codeSlots.push('<code>' + inner + '</code>');
      return '\u0000C' + idx + '\u0000';
    });
    const bolded = withSlots.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    return bolded.replace(/\u0000C(\d+)\u0000/g, (_, i) => codeSlots[Number(i)] || '');
  }

  // Markdown rút gọn cho text/tip/warn/prompt: đoạn văn, **đậm**, `code`, dòng bắt đầu bằng "- " là danh sách.
  // Markdown rút gọn an toàn: đoạn văn, **đậm**, `code`, danh sách "- " và "1. ", khối code ```lang … ```.
  // opts.highlight(code, lang) → HTML đã tô màu (giao diện truyền CodeEditor.highlightHtml); không có thì chỉ escape.
  function renderSimpleMarkdown(md, opts) {
    const o = opts || {};
    const src = String(md === undefined || md === null ? '' : md).replace(/\r\n/g, '\n').trim();
    if (!src) return '';
    const lines = src.split('\n');
    const blocks = [];
    let pBuf = [];
    let liBuf = [];
    let liKind = 'ul';
    let codeBuf = null;
    let codeLang = '';
    const flushP = () => {
      if (!pBuf.length) return;
      blocks.push('<p>' + pBuf.map(renderSimpleInlineMarkdown).join('<br>') + '</p>');
      pBuf = [];
    };
    const flushLi = () => {
      if (!liBuf.length) return;
      blocks.push('<' + liKind + '>' + liBuf.map(item => '<li>' + renderSimpleInlineMarkdown(item) + '</li>').join('') + '</' + liKind + '>');
      liBuf = [];
    };
    const LANG_ALIAS = { kt: 'kotlin', kotlin: 'kotlin', ts: 'js', tsx: 'js', typescript: 'js', js: 'js', jsx: 'js', javascript: 'js', cpp: 'cpp', 'c++': 'cpp', c: 'cpp', py: 'python', python: 'python' };
    lines.forEach(line => {
      if (codeBuf) {
        if (/^\s*```\s*$/.test(line)) {
          const code = codeBuf.join('\n');
          const lang = LANG_ALIAS[codeLang.toLowerCase()] || '';
          let body = '';
          if (typeof o.highlight === 'function' && lang) { try { body = o.highlight(code, lang); } catch (e) { body = ''; } }
          if (!body) body = escapeHtmlPure(code);
          blocks.push('<pre class="md-code"' + (codeLang ? ' data-lang="' + escapeHtmlPure(codeLang) + '"' : '') + '><code>' + body + '</code></pre>');
          codeBuf = null;
        } else codeBuf.push(line);
        return;
      }
      const fence = line.match(/^\s*```\s*([\w+#.-]*)\s*$/);
      if (fence) { flushP(); flushLi(); codeBuf = []; codeLang = fence[1] || ''; return; }
      if (!line.trim()) {
        flushP();
        flushLi();
        return;
      }
      const lm = line.match(/^\s*-\s+(.+)$/);
      const om = line.match(/^\s*\d{1,2}[.)]\s+(.+)$/);
      if (lm || om) {
        flushP();
        const kind = lm ? 'ul' : 'ol';
        if (liBuf.length && kind !== liKind) flushLi();
        liKind = kind;
        liBuf.push((lm || om)[1].trim());
      } else {
        flushLi();
        pBuf.push(line.trim());
      }
    });
    if (codeBuf) blocks.push('<pre class="md-code"><code>' + escapeHtmlPure(codeBuf.join('\n')) + '</code></pre>');   // quên đóng ``` vẫn hiện được
    flushP();
    flushLi();
    return blocks.join('');
  }

  function blankKotlinLab() {
    return { lessons: {}, exercises: {}, quiz: {}, drafts: {}, reviews: {}, steps: {}, days: [] };
  }

  function normalizeKotlinLab(raw) {
    const r = (raw && typeof raw === 'object') ? raw : {};
    const daysSet = new Set();
    if (Array.isArray(r.days)) {
      r.days.forEach(d => { if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) daysSet.add(d); });
    }
    const drafts = {};
    if (r.drafts && typeof r.drafts === 'object' && !Array.isArray(r.drafts)) {
      Object.keys(r.drafts).forEach(k => {
        const v = r.drafts[k];
        if (typeof v === 'string') {
          drafts[k] = v;
        } else if (v && typeof v === 'object' && !Array.isArray(v)) {
          const fileMap = {};
          Object.keys(v).forEach(p => {
            if (typeof v[p] === 'string') fileMap[p] = v[p];
          });
          drafts[k] = fileMap;
        }
      });
    }
    const steps = {};
    if (r.steps && typeof r.steps === 'object' && !Array.isArray(r.steps)) {
      Object.keys(r.steps).forEach(k => {
        if (Array.isArray(r.steps[k])) steps[k] = r.steps[k].map(Boolean);
      });
    }
    return {
      lessons: (r.lessons && typeof r.lessons === 'object' && !Array.isArray(r.lessons)) ? Object.assign({}, r.lessons) : {},
      exercises: (r.exercises && typeof r.exercises === 'object' && !Array.isArray(r.exercises)) ? Object.assign({}, r.exercises) : {},
      quiz: (r.quiz && typeof r.quiz === 'object' && !Array.isArray(r.quiz)) ? Object.assign({}, r.quiz) : {},
      drafts,
      reviews: (r.reviews && typeof r.reviews === 'object' && !Array.isArray(r.reviews)) ? Object.assign({}, r.reviews) : {},
      steps,
      days: Array.from(daysSet).sort(),
    };
  }

  // Id chương Xưởng Kotlin: c01–c17 là chương bài học, p01–p02 là Project thật (Phần 3).
  function kotlinIsChapterId(id) {
    return /^[cp]\d{2}$/.test(String(id || '').trim());
  }
  // Id chương của một bài học ("p01-l03"), bài tập ("c13-l01-e2", "c08-project") hoặc chính chương ("p02"); không khớp thì ''.
  function kotlinChapterIdOf(id) {
    const m = String(id || '').trim().match(/^([cp]\d{2})(?:-|$)/);
    return m ? m[1] : '';
  }
  // Id bài tập server được phép tra để chấm: "<chương>-lNN-eN" hoặc "<chương>-project".
  function kotlinIsExerciseId(id) {
    return /^[cp]\d{2}-(l\d{2}-e\d+|project)$/.test(String(id || ''));
  }
  // Nhãn ngắn của chương: "Chương 13", "Project 1".
  function kotlinChapterLabel(id) {
    const s = String(id || '').trim();
    const m = s.match(/^([cp])(\d{2})$/);
    if (!m) return s.toUpperCase();
    return (m[1] === 'p' ? 'Project ' : 'Chương ') + Number(m[2]);
  }
  // Bài học Xưởng Kotlin (Phần 3) hướng dẫn một mốc trên trang dự án (lesson.milestone trong curriculum.json); không có thì null.
  function kotlinLessonForMilestone(curriculum, milestoneId) {
    const mid = String(milestoneId || '').trim();
    if (!mid) return null;
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    for (const ch of chapters) {
      if (!ch || !ch.ready || !Array.isArray(ch.lessons)) continue;
      const l = ch.lessons.find(x => x && x.milestone === mid);
      if (l) return { id: l.id, title: l.title, chapterId: ch.id };
    }
    return null;
  }
  // Phần 2 (Android) và Phần 3 (Project thật) đều làm trên phòng lab Android, không chạy bằng kotlinc.
  function kotlinIsAndroidPart(part) {
    return part === 'android' || part === 'project';
  }

  function kotlinIsExerciseDone(entry) {
    if (!entry || typeof entry !== 'object') return false;
    return entry.status === 'done' || entry.status === 'solved' || entry.status === 'accepted' || Boolean(entry.solvedAt);
  }

  function kotlinHasMain(code) {
    return /\bfun\s+main\s*\(/.test(String(code || ''));
  }

  function kotlinReadyLessons(curriculum) {
    const out = [];
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    chapters.forEach((ch, chIdx) => {
      if (!ch || !ch.ready) return;
      (Array.isArray(ch.lessons) ? ch.lessons : []).forEach((l, lIdx) => {
        if (!l || !l.id || l.ready === false) return;
        out.push(Object.assign({}, l, {
          chapterId: ch.id,
          chapterTitle: ch.title || ch.id,
          chapterIndex: chIdx,
          lessonIndex: lIdx,
          part: ch.part || 'kotlin',
        }));
      });
    });
    return out;
  }

  function kotlinFindLesson(curriculum, lessonId) {
    const id = String(lessonId || '').trim();
    if (!id) return null;
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      if (!ch || !Array.isArray(ch.lessons)) continue;
      for (let j = 0; j < ch.lessons.length; j++) {
        const l = ch.lessons[j];
        if (l && l.id === id) {
          return Object.assign({}, l, { chapterId: ch.id, chapterTitle: ch.title || ch.id, ready: Boolean(ch.ready && l.ready !== false), part: ch.part || 'kotlin' });
        }
      }
    }
    return null;
  }

  function kotlinLessonExercisesCount(lessonId, kotlinLab, fullLesson) {
    const lab = normalizeKotlinLab(kotlinLab);
    const id = String(lessonId || '').trim();
    if (fullLesson && Array.isArray(fullLesson.exercises)) {
      // Bài "Luyện thêm" (extra: true) không bắt buộc để xong bài học: đếm riêng.
      const all = fullLesson.exercises.filter(Boolean);
      const core = all.filter(ex => !ex.extra);
      const extra = all.filter(ex => ex.extra);
      const done = ex => kotlinIsExerciseDone(lab.exercises[ex.id]);
      return { solved: core.filter(done).length, total: core.length, extraSolved: extra.filter(done).length, extraTotal: extra.length };
    }
    const prefix = id + '-e';
    let solved = 0;
    Object.keys(lab.exercises).forEach(k => {
      if (k.startsWith(prefix) && kotlinIsExerciseDone(lab.exercises[k])) solved++;
    });
    return { solved, total: null };
  }

  function kotlinCheckLessonDone(fullLesson, kotlinLab) {
    if (!fullLesson || !fullLesson.id) return false;
    const lab = normalizeKotlinLab(kotlinLab);
    const exs = (Array.isArray(fullLesson.exercises) ? fullLesson.exercises : []).filter(ex => !(ex && ex.extra));
    const allExDone = exs.every(ex => ex && kotlinIsExerciseDone(lab.exercises[ex.id]));
    if (!allExDone) return false;
    const quizList = Array.isArray(fullLesson.quiz) ? fullLesson.quiz : [];
    if (!quizList.length) return true;
    const qRec = lab.quiz[fullLesson.id];
    return Boolean(qRec && Number(qRec.total) >= quizList.length);
  }

  function kotlinLessonStatus(lessonId, kotlinLab, fullLesson) {
    const id = String(lessonId || '').trim();
    if (!id) return 'todo';
    const lab = normalizeKotlinLab(kotlinLab);
    if (fullLesson && kotlinCheckLessonDone(fullLesson, lab)) return 'done';
    const rec = lab.lessons[id];
    if (rec && rec.status === 'done') return 'done';
    if (rec && (rec.status === 'in_progress' || rec.startedAt)) return 'in_progress';
    const prefix = id + '-e';
    const hasExActivity = Object.keys(lab.exercises).some(k => {
      if (!k.startsWith(prefix)) return false;
      const e = lab.exercises[k];
      return e && (kotlinIsExerciseDone(e) || (Number(e.attempts) || 0) > 0 || (Number(e.hintsShown) || 0) > 0);
    });
    if (hasExActivity) return 'in_progress';
    const qRec = lab.quiz[id];
    if (qRec && Number(qRec.total) > 0) return 'in_progress';
    const hasDraft = Object.keys(lab.drafts).some(k => {
      if (!k.startsWith(prefix)) return false;
      const v = lab.drafts[k];
      if (typeof v === 'string') return Boolean(v.trim());
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        return Object.values(v).some(code => typeof code === 'string' && Boolean(code.trim()));
      }
      return false;
    });
    if (hasDraft) return 'in_progress';
    const stepPrefix = id + ':';
    const hasSteps = Object.keys(lab.steps).some(k => (k.startsWith(stepPrefix) || k.startsWith(prefix)) && Array.isArray(lab.steps[k]) && lab.steps[k].some(Boolean));
    if (hasSteps) return 'in_progress';
    return 'todo';
  }

  function kotlinNextLesson(curriculum, kotlinLab) {
    const ready = kotlinReadyLessons(curriculum);
    for (let i = 0; i < ready.length; i++) {
      if (kotlinLessonStatus(ready[i].id, kotlinLab) !== 'done') return ready[i];
    }
    return null;
  }

  // Mục kế tiếp ngay sau một bài học: bài kế tiếp trong cùng chương, hoặc project của chương (nếu là bài cuối chương), hoặc bài đầu chương tiếp theo.
  function kotlinNextAfterLesson(curriculum, lessonId) {
    const id = String(lessonId || '').trim();
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      if (!ch || !ch.ready || !Array.isArray(ch.lessons)) continue;
      const idx = ch.lessons.findIndex(l => l && l.id === id);
      if (idx < 0) continue;
      if (idx + 1 < ch.lessons.length) {
        const nl = ch.lessons[idx + 1];
        return { kind: 'lesson', id: nl.id, title: nl.title, href: '#/kotlin/bai/' + encodeURIComponent(nl.id) };
      }
      if (ch.project && ch.project.id) {
        return { kind: 'project', id: ch.id, title: ch.project.title || ('Project chương ' + ch.id), href: '#/kotlin/project/' + encodeURIComponent(ch.id) };
      }
      for (let j = i + 1; j < chapters.length; j++) {
        const nch = chapters[j];
        if (nch && nch.ready && Array.isArray(nch.lessons) && nch.lessons.length) {
          const fl = nch.lessons[0];
          return { kind: 'lesson', id: fl.id, title: fl.title, href: '#/kotlin/bai/' + encodeURIComponent(fl.id) };
        }
      }
      return null;
    }
    return null;
  }

  function kotlinUnmetPrereqs(lesson, curriculum, kotlinLab) {
    const prereqs = (lesson && Array.isArray(lesson.prereq)) ? lesson.prereq : [];
    const out = [];
    prereqs.forEach(pid => {
      if (!pid) return;
      if (kotlinLessonStatus(pid, kotlinLab) === 'done') return;
      const found = kotlinFindLesson(curriculum, pid);
      out.push({ id: pid, title: found ? found.title : pid });
    });
    return out;
  }

  function kotlinChapterStats(chapter, kotlinLab, chapterData) {
    const ch = chapter || {};
    const lab = normalizeKotlinLab(kotlinLab);
    const lessons = Array.isArray(ch.lessons) ? ch.lessons : [];
    const fullLessons = (chapterData && Array.isArray(chapterData.lessons)) ? chapterData.lessons : [];
    const fullById = new Map(fullLessons.map(l => [l.id, l]));
    let doneLessons = 0;
    let inProgressLessons = 0;
    let exercisesSolved = 0;
    let exercisesTotal = fullLessons.length ? 0 : null;

    lessons.forEach(l => {
      if (!l || !l.id) return;
      const fl = fullById.get(l.id) || null;
      const st = ch.ready ? kotlinLessonStatus(l.id, lab, fl) : 'todo';
      if (st === 'done') doneLessons++;
      else if (st === 'in_progress') inProgressLessons++;
      const exCnt = kotlinLessonExercisesCount(l.id, lab, fl);
      exercisesSolved += exCnt.solved;
      if (exercisesTotal !== null && exCnt.total !== null) exercisesTotal += exCnt.total;
    });

    const hasProject = Boolean(ch.project && ch.project.id);
    const projectDone = hasProject && kotlinIsExerciseDone(lab.exercises[ch.project.id]);
    const totalLessons = lessons.length;
    const pct = totalLessons > 0 ? Math.round((100 * doneLessons) / totalLessons) : 0;

    return {
      id: ch.id || '',
      ready: Boolean(ch.ready),
      totalLessons,
      doneLessons,
      inProgressLessons,
      exercisesSolved,
      exercisesTotal,
      hasProject,
      projectDone,
      pct,
    };
  }

  function kotlinLearnedConcepts(curriculum, kotlinLab) {
    const ready = kotlinReadyLessons(curriculum);
    const seen = new Set();
    const out = [];
    ready.forEach(l => {
      if (kotlinLessonStatus(l.id, kotlinLab) !== 'done') return;
      (Array.isArray(l.concepts) ? l.concepts : []).forEach(c => {
        const s = String(c || '').trim();
        if (s && !seen.has(s)) { seen.add(s); out.push(s); }
      });
    });
    return out;
  }

  // Danh sách khái niệm gửi AI khi nhận xét code: gồm mọi khái niệm đã xong + khái niệm của bài/chương đang làm
  // để AI không góp ý dùng cú pháp người học chưa học tới.
  function kotlinConceptsForReview(curriculum, kotlinLab, targetId) {
    const base = kotlinLearnedConcepts(curriculum, kotlinLab);
    const seen = new Set(base);
    const out = base.slice();
    const addConcepts = list => {
      (Array.isArray(list) ? list : []).forEach(c => {
        const s = String(c || '').trim();
        if (s && !seen.has(s)) { seen.add(s); out.push(s); }
      });
    };
    const id = String(targetId || '').trim();
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    const chMatch = chapters.find(c => c && (c.id === id || (c.project && c.project.id === id)));
    if (chMatch) {
      (chMatch.lessons || []).forEach(l => addConcepts(l && l.concepts));
      return out;
    }
    const lesson = kotlinFindLesson(curriculum, id);
    if (lesson) addConcepts(lesson.concepts);
    return out;
  }

  function kotlinLabStreak(kotlinLab, today) {
    const k = today || dayKey();
    const lab = normalizeKotlinLab(kotlinLab);
    const set = new Set(lab.days);
    const addTs = v => {
      if (!v) return;
      if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { set.add(v); return; }
      const num = typeof v === 'number' ? v : Date.parse(v);
      if (Number.isFinite(num) && num > 0) set.add(dayKey(num));
    };
    Object.values(lab.lessons).forEach(l => { if (l && l.doneAt) addTs(l.doneAt); });
    Object.values(lab.exercises).forEach(e => { if (e && e.solvedAt) addTs(e.solvedAt); });

    const validDays = Array.from(set).filter(d => d <= k).sort();
    const lastDay = validDays.length ? validDays[validDays.length - 1] : null;
    const activeToday = set.has(k);
    let count = 0;
    let cursor = activeToday ? k : (set.has(addDays(k, -1)) ? addDays(k, -1) : null);
    while (cursor && set.has(cursor)) {
      count++;
      cursor = addDays(cursor, -1);
    }
    return { count, activeToday, lastDay, totalDays: validDays.length };
  }

  function kotlinLabStats(curriculum, kotlinLab, today, chapterMap) {
    const k = today || dayKey();
    const lab = normalizeKotlinLab(kotlinLab);
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    const chMap = (chapterMap && typeof chapterMap === 'object') ? chapterMap : {};
    let readyChapters = 0;
    let readyLessons = 0;
    let doneLessons = 0;
    let totalLessonsAll = 0;
    let projectsSolved = 0;
    let readyProjects = 0;

    chapters.forEach(ch => {
      if (!ch) return;
      const lessons = Array.isArray(ch.lessons) ? ch.lessons : [];
      totalLessonsAll += lessons.length;
      if (!ch.ready) return;
      readyChapters++;
      const st = kotlinChapterStats(ch, lab, chMap[ch.id]);
      readyLessons += st.totalLessons;
      doneLessons += st.doneLessons;
      if (st.hasProject) {
        readyProjects++;
        if (st.projectDone) projectsSolved++;
      }
    });

    const exercisesSolved = Object.keys(lab.exercises).filter(id => !id.endsWith('-project') && !kotlinIsVariantId(id) && kotlinIsExerciseDone(lab.exercises[id])).length;
    const concepts = kotlinLearnedConcepts(curriculum, lab);
    const streak = kotlinLabStreak(lab, k);

    const wrongQuizLessons = [];
    let wrongQuizCount = 0;
    Object.keys(lab.quiz).forEach(lid => {
      const q = lab.quiz[lid];
      const wrong = (q && Array.isArray(q.wrong)) ? q.wrong.filter(n => Number.isInteger(n) && n >= 0) : [];
      if (!wrong.length) return;
      const l = kotlinFindLesson(curriculum, lid);
      wrongQuizCount += wrong.length;
      wrongQuizLessons.push({ lessonId: lid, title: l ? l.title : lid, count: wrong.length, wrong: wrong.slice() });
    });

    return {
      readyChapters,
      totalChapters: chapters.length,
      readyLessons,
      doneLessons,
      totalLessonsAll,
      exercisesSolved,
      projectsSolved,
      readyProjects,
      streak,
      conceptsCount: concepts.length,
      concepts,
      wrongQuizCount,
      wrongQuizLessons,
    };
  }

  function kotlinAddActiveDay(days, day) {
    const list = Array.isArray(days) ? days.slice() : [];
    if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && !list.includes(day)) {
      list.push(day);
      list.sort();
    }
    return list;
  }

  function kotlinRecordExerciseResult(kotlinLab, exerciseId, opts) {
    const o = opts || {};
    const lab = normalizeKotlinLab(kotlinLab);
    const id = String(exerciseId || '').trim();
    if (!id) return { kotlinLab: lab, entry: null, firstSolve: false };
    const now = Number(o.now) || Date.now();
    const k = o.today || dayKey(now);
    const prev = (lab.exercises[id] && typeof lab.exercises[id] === 'object') ? lab.exercises[id] : {};
    const wasDone = kotlinIsExerciseDone(prev);
    const accepted = Boolean(o.accepted);
    const nextEntry = {
      status: accepted || wasDone ? 'done' : 'attempted',
      attempts: (Number(prev.attempts) || 0) + 1,
      solvedAt: wasDone ? prev.solvedAt : (accepted ? now : null),
      hintsShown: Math.max(0, Number(o.hintsShown !== undefined ? o.hintsShown : prev.hintsShown) || 0),
    };
    // Hộp ôn tập: số lần chấm từ lần đạt trước (tries), gợi ý đã mở và việc xem lời giải quyết định chất lượng
    const tries = (Number(prev.tries) || 0) + 1;
    const saw = Boolean(o.sawSolution || prev.sawSolution);
    if (accepted) {
      const prevSrs = kotlinSrsOf(prev);
      nextEntry.srs = prevSrs && prevSrs.day === k && prev.srs ? prev.srs : srsRecord(prev.srs && prev.srs.box ? prev.srs : (wasDone ? prevSrs : null), kotlinSolveQuality(tries, nextEntry.hintsShown, saw), k);
      nextEntry.tries = 0;
      nextEntry.sawSolution = false;
    } else {
      if (prev.srs) nextEntry.srs = prev.srs;
      nextEntry.tries = tries;
      nextEntry.sawSolution = saw;
    }
    const nextExercises = Object.assign({}, lab.exercises, { [id]: nextEntry });
    const nextDays = accepted ? kotlinAddActiveDay(lab.days, k) : lab.days;
    return {
      kotlinLab: Object.assign({}, lab, { exercises: nextExercises, days: nextDays }),
      entry: nextEntry,
      firstSolve: accepted && !wasDone,
    };
  }

  function kotlinRecordQuizResult(kotlinLab, lessonId, wrongIndices, total, opts) {
    const o = opts || {};
    const lab = normalizeKotlinLab(kotlinLab);
    const id = String(lessonId || '').trim();
    const tot = Math.max(0, Math.round(Number(total) || 0));
    if (!id || tot <= 0) return { kotlinLab: lab, quiz: null };
    const now = Number(o.now) || Date.now();
    const k = o.today || dayKey(now);
    const wrong = Array.from(new Set((Array.isArray(wrongIndices) ? wrongIndices : []).filter(i => Number.isInteger(i) && i >= 0 && i < tot))).sort((a, b) => a - b);
    const rec = { correct: Math.max(0, tot - wrong.length), total: tot, wrong };
    const nextQuiz = Object.assign({}, lab.quiz, { [id]: rec });
    return {
      kotlinLab: Object.assign({}, lab, { quiz: nextQuiz, days: kotlinAddActiveDay(lab.days, k) }),
      quiz: rec,
    };
  }

  function kotlinSyncLessonStatus(kotlinLab, fullLesson, opts) {
    const o = opts || {};
    const lab = normalizeKotlinLab(kotlinLab);
    if (!fullLesson || !fullLesson.id) return { kotlinLab: lab, status: 'todo', justDone: false };
    const id = fullLesson.id;
    const now = Number(o.now) || Date.now();
    const k = o.today || dayKey(now);
    const prev = (lab.lessons[id] && typeof lab.lessons[id] === 'object') ? lab.lessons[id] : {};
    const prevDone = prev.status === 'done';
    const isDoneNow = kotlinCheckLessonDone(fullLesson, lab);

    if (isDoneNow) {
      const nextRec = {
        status: 'done',
        startedAt: prev.startedAt || now,
        doneAt: prev.doneAt || now,
      };
      const nextLessons = Object.assign({}, lab.lessons, { [id]: nextRec });
      return {
        kotlinLab: Object.assign({}, lab, { lessons: nextLessons, days: kotlinAddActiveDay(lab.days, k) }),
        status: 'done',
        justDone: !prevDone,
      };
    }
    if (o.markStarted && !prevDone) {
      const nextRec = {
        status: 'in_progress',
        startedAt: prev.startedAt || now,
        doneAt: null,
      };
      const nextLessons = Object.assign({}, lab.lessons, { [id]: nextRec });
      return {
        kotlinLab: Object.assign({}, lab, { lessons: nextLessons }),
        status: 'in_progress',
        justDone: false,
      };
    }
    return { kotlinLab: lab, status: kotlinLessonStatus(id, lab, fullLesson), justDone: false };
  }

  // Xáo trộn 4 phương án quiz cố định theo seed (tránh đáp án đúng luôn là vị trí 0 trong JSON).
  function kotlinQuizShuffledOptions(q, seed) {
    const rawOpts = (q && Array.isArray(q.options)) ? q.options : [];
    const ansIdx = Number.isInteger(q && q.answer) ? q.answer : 0;
    const tagged = rawOpts.map((text, origIdx) => ({ text, isAns: origIdx === ansIdx }));
    const mixed = shuffle(tagged, rng(hashStr(String(seed || 'kotlin-quiz'))));
    return {
      options: mixed.map(x => x.text),
      answer: mixed.findIndex(x => x.isAns),
    };
  }

  // ---------------- Xưởng Thuật toán C++ (#/thuat-toan) ----------------
  function blankCppAlgoLab() {
    return { lessons: {}, exercises: {}, quiz: {}, drafts: {}, reviews: {}, days: [] };
  }

  function normalizeCppAlgoLab(raw) {
    const r = (raw && typeof raw === 'object') ? raw : {};
    const daysSet = new Set();
    if (Array.isArray(r.days)) {
      r.days.forEach(d => { if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) daysSet.add(d); });
    }
    const drafts = {};
    if (r.drafts && typeof r.drafts === 'object' && !Array.isArray(r.drafts)) {
      Object.keys(r.drafts).forEach(k => {
        if (typeof r.drafts[k] === 'string') drafts[k] = r.drafts[k];
      });
    }
    return {
      lessons: (r.lessons && typeof r.lessons === 'object' && !Array.isArray(r.lessons)) ? Object.assign({}, r.lessons) : {},
      exercises: (r.exercises && typeof r.exercises === 'object' && !Array.isArray(r.exercises)) ? Object.assign({}, r.exercises) : {},
      quiz: (r.quiz && typeof r.quiz === 'object' && !Array.isArray(r.quiz)) ? Object.assign({}, r.quiz) : {},
      drafts,
      reviews: (r.reviews && typeof r.reviews === 'object' && !Array.isArray(r.reviews)) ? Object.assign({}, r.reviews) : {},
      days: Array.from(daysSet).sort(),
    };
  }

  function cppAlgoIsChapterId(id) { return /^c\d{2}$/.test(String(id || '').trim()); }
  function cppAlgoChapterIdOf(id) {
    const m = String(id || '').trim().match(/^(c\d{2})(?:-|$)/);
    return m ? m[1] : '';
  }
  function cppAlgoIsExerciseId(id) { return /^c\d{2}-(l\d{2}-e\d+|project)$/.test(String(id || '')); }
  function cppAlgoIsVariantId(id) { return /^c\d{2}-l\d{2}-e\d+-bt\d+$/.test(String(id || '')); }
  function cppAlgoVariantBaseId(id) { return (String(id || '').match(/^(c\d{2}-l\d{2}-e\d+)-bt\d+$/) || [])[1] || ''; }
  function cppAlgoChapterLabel(id) {
    const m = String(id || '').trim().match(/^c(\d{2})$/);
    return m ? ('Chương ' + Number(m[1])) : String(id || '').toUpperCase();
  }
  function cppAlgoIsExerciseDone(entry) {
    if (!entry || typeof entry !== 'object') return false;
    return entry.status === 'done' || entry.status === 'solved' || entry.status === 'accepted' || Boolean(entry.solvedAt);
  }
  function cppAlgoHasMain(code) {
    const stripped = String(code || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    return /\bint\s+main\s*\(/.test(stripped);
  }
  function cppAlgoVisibleTests(tests) {
    const visible = [];
    let hiddenCount = 0;
    (Array.isArray(tests) ? tests : []).forEach((t, i) => {
      if (!t || typeof t !== 'object') return;
      if (t.hidden) { hiddenCount++; return; }
      const name = (typeof t.name === 'string' && t.name.trim()) ? t.name.trim() : ('Test ' + (i + 1));
      if (typeof t.expr === 'string' && t.expr.trim()) {
        visible.push({
          kind: 'expr',
          name,
          expr: t.expr.trim(),
          expect: String(t.expect === undefined || t.expect === null ? '' : t.expect).trim(),
          compare: (t.compare === 'unordered' || t.compare === 'unordered-2d') ? t.compare : 'exact',
        });
      } else if (typeof t.stdout === 'string') {
        visible.push({
          kind: 'io',
          name,
          stdin: typeof t.stdin === 'string' ? t.stdin : '',
          stdout: t.stdout,
          compare: 'exact',
        });
      }
    });
    return { visible, hiddenCount };
  }

  function cppAlgoReadyLessons(curriculum) {
    const out = [];
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    chapters.forEach((ch, chIdx) => {
      if (!ch || !ch.ready) return;
      (Array.isArray(ch.lessons) ? ch.lessons : []).forEach((l, lIdx) => {
        if (!l || !l.id || l.ready === false) return;
        out.push(Object.assign({}, l, {
          chapterId: ch.id,
          chapterTitle: ch.title || ch.id,
          chapterIndex: chIdx,
          lessonIndex: lIdx,
          part: ch.part || 'core',
        }));
      });
    });
    return out;
  }

  function cppAlgoFindLesson(curriculum, lessonId) {
    const id = String(lessonId || '').trim();
    if (!id) return null;
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      if (!ch || !Array.isArray(ch.lessons)) continue;
      for (let j = 0; j < ch.lessons.length; j++) {
        const l = ch.lessons[j];
        if (l && l.id === id) {
          return Object.assign({}, l, { chapterId: ch.id, chapterTitle: ch.title || ch.id, ready: Boolean(ch.ready && l.ready !== false), part: ch.part || 'core' });
        }
      }
    }
    return null;
  }

  function cppAlgoLessonExercisesCount(lessonId, cppAlgoLab, fullLesson) {
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const id = String(lessonId || '').trim();
    if (fullLesson && Array.isArray(fullLesson.exercises)) {
      const all = fullLesson.exercises.filter(Boolean);
      const core = all.filter(ex => !ex.extra);
      const extra = all.filter(ex => ex.extra);
      const done = ex => cppAlgoIsExerciseDone(lab.exercises[ex.id]);
      return { solved: core.filter(done).length, total: core.length, extraSolved: extra.filter(done).length, extraTotal: extra.length };
    }
    const prefix = id + '-e';
    let solved = 0;
    Object.keys(lab.exercises).forEach(k => {
      if (k.startsWith(prefix) && !cppAlgoIsVariantId(k) && cppAlgoIsExerciseDone(lab.exercises[k])) solved++;
    });
    return { solved, total: null };
  }

  function cppAlgoCheckLessonDone(fullLesson, cppAlgoLab) {
    if (!fullLesson || !fullLesson.id) return false;
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const exs = (Array.isArray(fullLesson.exercises) ? fullLesson.exercises : []).filter(ex => !(ex && ex.extra));
    if (!exs.every(ex => ex && cppAlgoIsExerciseDone(lab.exercises[ex.id]))) return false;
    const quizList = Array.isArray(fullLesson.quiz) ? fullLesson.quiz : [];
    if (!quizList.length) return true;
    const qRec = lab.quiz[fullLesson.id];
    return Boolean(qRec && Number(qRec.total) >= quizList.length);
  }

  function cppAlgoLessonStatus(lessonId, cppAlgoLab, fullLesson) {
    const id = String(lessonId || '').trim();
    if (!id) return 'todo';
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    if (fullLesson && cppAlgoCheckLessonDone(fullLesson, lab)) return 'done';
    const rec = lab.lessons[id];
    if (rec && rec.status === 'done') return 'done';
    if (rec && (rec.status === 'in_progress' || rec.startedAt)) return 'in_progress';
    const prefix = id + '-e';
    const hasExActivity = Object.keys(lab.exercises).some(k => {
      if (!k.startsWith(prefix)) return false;
      const e = lab.exercises[k];
      return e && (cppAlgoIsExerciseDone(e) || (Number(e.attempts) || 0) > 0 || (Number(e.hintsShown) || 0) > 0);
    });
    if (hasExActivity) return 'in_progress';
    const qRec = lab.quiz[id];
    if (qRec && Number(qRec.total) > 0) return 'in_progress';
    const hasDraft = Object.keys(lab.drafts).some(k => k.startsWith(prefix) && typeof lab.drafts[k] === 'string' && Boolean(lab.drafts[k].trim()));
    if (hasDraft) return 'in_progress';
    return 'todo';
  }

  function cppAlgoNextLesson(curriculum, cppAlgoLab) {
    const ready = cppAlgoReadyLessons(curriculum);
    for (let i = 0; i < ready.length; i++) {
      if (cppAlgoLessonStatus(ready[i].id, cppAlgoLab) !== 'done') return ready[i];
    }
    return null;
  }

  function cppAlgoNextAfterLesson(curriculum, lessonId) {
    const id = String(lessonId || '').trim();
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      if (!ch || !ch.ready || !Array.isArray(ch.lessons)) continue;
      const idx = ch.lessons.findIndex(l => l && l.id === id);
      if (idx < 0) continue;
      if (idx + 1 < ch.lessons.length) {
        const nl = ch.lessons[idx + 1];
        return { kind: 'lesson', id: nl.id, title: nl.title, href: '#/thuat-toan/bai/' + encodeURIComponent(nl.id) };
      }
      if (ch.project && ch.project.id) {
        return { kind: 'project', id: ch.id, title: ch.project.title || ('Thử thách chương ' + ch.id), href: '#/thuat-toan/project/' + encodeURIComponent(ch.id) };
      }
      for (let j = i + 1; j < chapters.length; j++) {
        const nch = chapters[j];
        if (nch && nch.ready && Array.isArray(nch.lessons) && nch.lessons.length) {
          const fl = nch.lessons[0];
          return { kind: 'lesson', id: fl.id, title: fl.title, href: '#/thuat-toan/bai/' + encodeURIComponent(fl.id) };
        }
      }
      return null;
    }
    return null;
  }

  function cppAlgoUnmetPrereqs(lesson, curriculum, cppAlgoLab) {
    const prereqs = (lesson && Array.isArray(lesson.prereq)) ? lesson.prereq : [];
    const out = [];
    prereqs.forEach(pid => {
      if (!pid || cppAlgoLessonStatus(pid, cppAlgoLab) === 'done') return;
      const found = cppAlgoFindLesson(curriculum, pid);
      out.push({ id: pid, title: found ? found.title : pid });
    });
    return out;
  }

  function cppAlgoChapterStats(chapter, cppAlgoLab, chapterData) {
    const ch = chapter || {};
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const lessons = Array.isArray(ch.lessons) ? ch.lessons : [];
    const fullLessons = (chapterData && Array.isArray(chapterData.lessons)) ? chapterData.lessons : [];
    const fullById = new Map(fullLessons.map(l => [l.id, l]));
    let doneLessons = 0, inProgressLessons = 0, exercisesSolved = 0;
    let exercisesTotal = fullLessons.length ? 0 : null;
    lessons.forEach(l => {
      if (!l || !l.id) return;
      const fl = fullById.get(l.id) || null;
      const st = ch.ready ? cppAlgoLessonStatus(l.id, lab, fl) : 'todo';
      if (st === 'done') doneLessons++;
      else if (st === 'in_progress') inProgressLessons++;
      const exCnt = cppAlgoLessonExercisesCount(l.id, lab, fl);
      exercisesSolved += exCnt.solved;
      if (exercisesTotal !== null && exCnt.total !== null) exercisesTotal += exCnt.total;
    });
    const hasProject = Boolean(ch.project && ch.project.id);
    const projectDone = hasProject && cppAlgoIsExerciseDone(lab.exercises[ch.project.id]);
    const totalLessons = lessons.length;
    const pct = totalLessons > 0 ? Math.round((100 * doneLessons) / totalLessons) : 0;
    return {
      id: ch.id || '', ready: Boolean(ch.ready),
      totalLessons, doneLessons, inProgressLessons,
      exercisesSolved, exercisesTotal,
      hasProject, projectDone, pct,
    };
  }

  function cppAlgoLearnedConcepts(curriculum, cppAlgoLab) {
    const ready = cppAlgoReadyLessons(curriculum);
    const seen = new Set();
    const out = [];
    ready.forEach(l => {
      if (cppAlgoLessonStatus(l.id, cppAlgoLab) !== 'done') return;
      (Array.isArray(l.concepts) ? l.concepts : []).forEach(c => {
        const s = String(c || '').trim();
        if (s && !seen.has(s)) { seen.add(s); out.push(s); }
      });
    });
    return out;
  }

  function cppAlgoConceptsForReview(curriculum, cppAlgoLab, targetId) {
    const base = cppAlgoLearnedConcepts(curriculum, cppAlgoLab);
    const seen = new Set(base);
    const out = base.slice();
    const addConcepts = list => {
      (Array.isArray(list) ? list : []).forEach(c => {
        const s = String(c || '').trim();
        if (s && !seen.has(s)) { seen.add(s); out.push(s); }
      });
    };
    const id = String(targetId || '').trim();
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    const chMatch = chapters.find(c => c && (c.id === id || (c.project && c.project.id === id)));
    if (chMatch) { (chMatch.lessons || []).forEach(l => addConcepts(l && l.concepts)); return out; }
    const lesson = cppAlgoFindLesson(curriculum, id);
    if (lesson) addConcepts(lesson.concepts);
    return out;
  }

  function cppAlgoLabStreak(cppAlgoLab, today) {
    const k = today || dayKey();
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const set = new Set(lab.days);
    const addTs = v => {
      if (!v) return;
      if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { set.add(v); return; }
      const num = typeof v === 'number' ? v : Date.parse(v);
      if (Number.isFinite(num) && num > 0) set.add(dayKey(num));
    };
    Object.values(lab.lessons).forEach(l => { if (l && l.doneAt) addTs(l.doneAt); });
    Object.values(lab.exercises).forEach(e => { if (e && e.solvedAt) addTs(e.solvedAt); });
    const validDays = Array.from(set).filter(d => d <= k).sort();
    const lastDay = validDays.length ? validDays[validDays.length - 1] : null;
    const activeToday = set.has(k);
    let count = 0;
    let cursor = activeToday ? k : (set.has(addDays(k, -1)) ? addDays(k, -1) : null);
    while (cursor && set.has(cursor)) { count++; cursor = addDays(cursor, -1); }
    return { count, activeToday, lastDay, totalDays: validDays.length };
  }

  function cppAlgoLabStats(curriculum, cppAlgoLab, today, chapterMap) {
    const k = today || dayKey();
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const chapters = (curriculum && Array.isArray(curriculum.chapters)) ? curriculum.chapters : [];
    const chMap = (chapterMap && typeof chapterMap === 'object') ? chapterMap : {};
    let readyChapters = 0, readyLessons = 0, doneLessons = 0, totalLessonsAll = 0, projectsSolved = 0, readyProjects = 0;
    chapters.forEach(ch => {
      if (!ch) return;
      const lessons = Array.isArray(ch.lessons) ? ch.lessons : [];
      totalLessonsAll += lessons.length;
      if (!ch.ready) return;
      readyChapters++;
      const st = cppAlgoChapterStats(ch, lab, chMap[ch.id]);
      readyLessons += st.totalLessons;
      doneLessons += st.doneLessons;
      if (st.hasProject) { readyProjects++; if (st.projectDone) projectsSolved++; }
    });
    const exercisesSolved = Object.keys(lab.exercises).filter(id => !id.endsWith('-project') && !cppAlgoIsVariantId(id) && cppAlgoIsExerciseDone(lab.exercises[id])).length;
    const concepts = cppAlgoLearnedConcepts(curriculum, lab);
    const streak = cppAlgoLabStreak(lab, k);
    const wrongQuizLessons = [];
    let wrongQuizCount = 0;
    Object.keys(lab.quiz).forEach(lid => {
      const q = lab.quiz[lid];
      const wrong = (q && Array.isArray(q.wrong)) ? q.wrong.filter(n => Number.isInteger(n) && n >= 0) : [];
      if (!wrong.length) return;
      const l = cppAlgoFindLesson(curriculum, lid);
      wrongQuizCount += wrong.length;
      wrongQuizLessons.push({ lessonId: lid, title: l ? l.title : lid, count: wrong.length, wrong: wrong.slice() });
    });
    return {
      readyChapters, totalChapters: chapters.length,
      readyLessons, doneLessons, totalLessonsAll,
      exercisesSolved, projectsSolved, readyProjects,
      streak, conceptsCount: concepts.length, concepts,
      wrongQuizCount, wrongQuizLessons,
    };
  }

  function cppAlgoSrsOf(entry) {
    if (!entry || typeof entry !== 'object') return null;
    if (entry.srs && entry.srs.box) return entry.srs;
    if (!cppAlgoIsExerciseDone(entry) || !entry.solvedAt) return null;
    return srsRecord(null, kotlinSolveQuality(entry.attempts, entry.hintsShown, false), dayKey(entry.solvedAt));
  }

  function cppAlgoRecordExerciseResult(cppAlgoLab, exerciseId, opts) {
    const o = opts || {};
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const id = String(exerciseId || '').trim();
    if (!id) return { cppAlgoLab: lab, entry: null, firstSolve: false };
    const now = Number(o.now) || Date.now();
    const k = o.today || dayKey(now);
    const prev = (lab.exercises[id] && typeof lab.exercises[id] === 'object') ? lab.exercises[id] : {};
    const wasDone = cppAlgoIsExerciseDone(prev);
    const accepted = Boolean(o.accepted);
    const nextEntry = {
      status: accepted || wasDone ? 'done' : 'attempted',
      attempts: (Number(prev.attempts) || 0) + 1,
      solvedAt: wasDone ? prev.solvedAt : (accepted ? now : null),
      hintsShown: Math.max(0, Number(o.hintsShown !== undefined ? o.hintsShown : prev.hintsShown) || 0),
    };
    const tries = (Number(prev.tries) || 0) + 1;
    const saw = Boolean(o.sawSolution || prev.sawSolution);
    if (accepted) {
      const prevSrs = cppAlgoSrsOf(prev);
      nextEntry.srs = prevSrs && prevSrs.day === k && prev.srs ? prev.srs : srsRecord(prev.srs && prev.srs.box ? prev.srs : (wasDone ? prevSrs : null), kotlinSolveQuality(tries, nextEntry.hintsShown, saw), k);
      nextEntry.tries = 0;
      nextEntry.sawSolution = false;
    } else {
      if (prev.srs) nextEntry.srs = prev.srs;
      nextEntry.tries = tries;
      nextEntry.sawSolution = saw;
    }
    const nextExercises = Object.assign({}, lab.exercises, { [id]: nextEntry });
    const nextDays = accepted ? kotlinAddActiveDay(lab.days, k) : lab.days;
    return {
      cppAlgoLab: Object.assign({}, lab, { exercises: nextExercises, days: nextDays }),
      entry: nextEntry,
      firstSolve: accepted && !wasDone,
    };
  }

  function cppAlgoRecordQuizResult(cppAlgoLab, lessonId, wrongIndices, total, opts) {
    const o = opts || {};
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const id = String(lessonId || '').trim();
    const tot = Math.max(0, Math.round(Number(total) || 0));
    if (!id || tot <= 0) return { cppAlgoLab: lab, quiz: null };
    const now = Number(o.now) || Date.now();
    const k = o.today || dayKey(now);
    const wrong = Array.from(new Set((Array.isArray(wrongIndices) ? wrongIndices : []).filter(i => Number.isInteger(i) && i >= 0 && i < tot))).sort((a, b) => a - b);
    const rec = { correct: Math.max(0, tot - wrong.length), total: tot, wrong };
    const nextQuiz = Object.assign({}, lab.quiz, { [id]: rec });
    return {
      cppAlgoLab: Object.assign({}, lab, { quiz: nextQuiz, days: kotlinAddActiveDay(lab.days, k) }),
      quiz: rec,
    };
  }

  function cppAlgoSyncLessonStatus(cppAlgoLab, fullLesson, opts) {
    const o = opts || {};
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    if (!fullLesson || !fullLesson.id) return { cppAlgoLab: lab, status: 'todo', justDone: false };
    const id = fullLesson.id;
    const now = Number(o.now) || Date.now();
    const k = o.today || dayKey(now);
    const prev = (lab.lessons[id] && typeof lab.lessons[id] === 'object') ? lab.lessons[id] : {};
    const prevDone = prev.status === 'done';
    const isDoneNow = cppAlgoCheckLessonDone(fullLesson, lab);
    if (isDoneNow) {
      const nextRec = { status: 'done', startedAt: prev.startedAt || now, doneAt: prev.doneAt || now };
      const nextLessons = Object.assign({}, lab.lessons, { [id]: nextRec });
      return {
        cppAlgoLab: Object.assign({}, lab, { lessons: nextLessons, days: kotlinAddActiveDay(lab.days, k) }),
        status: 'done',
        justDone: !prevDone,
      };
    }
    if (o.markStarted && !prevDone) {
      const nextRec = { status: 'in_progress', startedAt: prev.startedAt || now, doneAt: null };
      const nextLessons = Object.assign({}, lab.lessons, { [id]: nextRec });
      return { cppAlgoLab: Object.assign({}, lab, { lessons: nextLessons }), status: 'in_progress', justDone: false };
    }
    return { cppAlgoLab: lab, status: cppAlgoLessonStatus(id, lab, fullLesson), justDone: false };
  }

  function cppAlgoReviewList(cppAlgoLab, lessonsById, today) {
    const k = today || dayKey();
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const L = lessonsById || {};
    const out = [];
    Object.keys(lab.exercises).forEach(id => {
      const lessonId = (id.match(/^(c\d{2}-l\d{2})-e\d+$/) || [])[1];
      if (!lessonId) return;
      const srs = cppAlgoSrsOf(lab.exercises[id]);
      const reason = srsReviewReason(srs, k);
      if (reason) out.push({ type: 'exercise', id, lessonId, lesson: L[lessonId] || null, srs, reason });
    });
    Object.keys(lab.quiz).forEach(lessonId => {
      const q = lab.quiz[lessonId];
      const wrong = q && Array.isArray(q.wrong) ? q.wrong.length : 0;
      if (wrong) out.push({ type: 'quiz', id: lessonId + '#quiz', lessonId, lesson: L[lessonId] || null, wrong, srs: null, reason: 'cau-sai' });
    });
    return out.sort(srsSort);
  }

  function cppAlgoReviewSibling(lessonExercises, cppAlgoLab, baseId) {
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const list = (Array.isArray(lessonExercises) ? lessonExercises : []).filter(ex => ex && ex.id !== baseId);
    const base = (lessonExercises || []).find(ex => ex && ex.id === baseId);
    const lv = base ? Number(base.level) || 1 : 1;
    const todo = list.filter(ex => !cppAlgoIsExerciseDone(lab.exercises[ex.id]));
    todo.sort((a, b) => Math.abs((Number(a.level) || 1) - lv) - Math.abs((Number(b.level) || 1) - lv));
    return todo[0] || null;
  }

  function cppAlgoRecordReview(cppAlgoLab, baseId, quality, today) {
    const lab = normalizeCppAlgoLab(cppAlgoLab);
    const k = today || dayKey();
    const prev = (lab.exercises[baseId] && typeof lab.exercises[baseId] === 'object') ? lab.exercises[baseId] : null;
    if (!prev) return lab;
    const cur = cppAlgoSrsOf(prev);
    if (cur && cur.day === k && prev.srs) return lab;
    const next = Object.assign({}, prev, { srs: srsRecord(cur, quality, k) });
    return Object.assign({}, lab, { exercises: Object.assign({}, lab.exercises, { [baseId]: next }) });
  }

  // ---------------- Xưởng Kotlin Phần 2 (Android, đợt O) ----------------
  function androidForegroundOk(pkg, packagePrefix) {
    const p = String(pkg || '').trim();
    const pref = String(packagePrefix || '').trim();
    if (!p) {
      return { ok: false, reason: 'Không đọc được tên gói của app đang mở. Hãy mở khóa điện thoại và mở app của bạn rồi kiểm tra lại.' };
    }
    const low = p.toLowerCase();
    if (low.includes('launcher') || low.includes('home')) {
      return { ok: false, reason: 'Đang ở màn hình chính (' + p + '), hãy mở app của bạn rồi kiểm tra lại.' };
    }
    if (low.includes('systemui')) {
      return { ok: false, reason: 'Đang ở màn hình khóa hoặc giao diện hệ thống (' + p + '), hãy mở app của bạn rồi kiểm tra lại.' };
    }
    if (pref && !p.startsWith(pref)) {
      return { ok: false, reason: 'App đang mở là ' + p + ', chưa bắt đầu bằng "' + pref + '". Hãy mở đúng app của bài học (hoặc bấm "Tui làm xong rồi" nếu bạn đặt tên gói khác).' };
    }
    return { ok: true, reason: 'Đã xác nhận app ' + p + ' đang mở trên điện thoại.' };
  }

  function androidCheckSummary(res) {
    if (!res || typeof res !== 'object') {
      return { label: 'Chưa chấm được bài', tone: 'bad', lines: ['Không nhận được phản hồi từ phòng lab Android.'] };
    }
    if (res.ok === false) {
      if (res.needSetup) {
        return {
          label: 'Chưa tìm thấy Android Studio hoặc SDK',
          tone: 'warn',
          lines: [String(res.error || 'Cần cài Android Studio và Android SDK, hoặc chỉ đường dẫn trong Cài đặt.')],
        };
      }
      if (res.needPrepare) {
        return {
          label: 'Phòng lab Android chưa chuẩn bị',
          tone: 'warn',
          lines: [String(res.error || 'Lần đầu cần tải thư viện cho phòng lab Android (mất vài phút).')],
        };
      }
      return {
        label: 'Chưa chấm được bài',
        tone: 'bad',
        lines: [String(res.error || 'Không kết nối được phòng lab Android.')],
      };
    }
    const verdict = String(res.verdict || '');
    const results = Array.isArray(res.results) ? res.results : [];
    const diags = Array.isArray(res.diagnostics) ? res.diagnostics : [];
    const total = Number.isFinite(Number(res.total)) ? Number(res.total) : results.length;
    const passed = Number.isFinite(Number(res.passed))
      ? Number(res.passed)
      : results.filter(t => t && t.status === 'OK').length;
    const errMsg = String(res.error || '').trim();

    if (verdict === 'Accepted') {
      return {
        label: total > 0 ? ('Đạt hết ' + passed + '/' + total + ' test!') : 'Đạt!',
        tone: 'ok',
        lines: [],
      };
    }
    if (verdict === 'Compile Error') {
      const lines = [];
      diags.filter(d => d && d.severity !== 'warning').slice(0, 6).forEach(d => {
        const where = (d.file ? d.file + ' ' : '') + 'dòng ' + (d.line || 1);
        lines.push(where + ': ' + String(d.message || '') + (d.hint ? ' · ' + d.hint : ''));
      });
      if (errMsg) lines.push(errMsg);
      if (!lines.length) lines.push('Code chưa biên dịch được. Kiểm tra lại cú pháp, tên hàm và kiểu dữ liệu.');
      return { label: 'Lỗi biên dịch', tone: 'bad', lines };
    }
    if (verdict === 'Wrong Answer') {
      const failed = results.filter(t => t && t.status !== 'OK');
      const lines = failed.slice(0, 4).map(t => {
        if (t.expected !== undefined && t.actual !== undefined) {
          return t.name + ': mong đợi ' + t.expected + ', nhận được ' + t.actual;
        }
        return t.name + (t.message ? ': ' + t.message : '');
      });
      if (failed.length > 4) lines.push('… và còn ' + (failed.length - 4) + ' test sai khác.');
      if (!lines.length && errMsg) lines.push(errMsg);
      return { label: 'Chưa đúng (' + passed + '/' + total + ' test đạt)', tone: 'bad', lines };
    }
    if (verdict === 'Runtime Error') {
      const crashed = results.filter(t => t && t.status === 'RE');
      const lines = crashed.slice(0, 4).map(t => {
        const loc = t.file && t.line ? (' (' + t.file + ' dòng ' + t.line + ')') : (t.line ? (' (dòng ' + t.line + ')') : '');
        return t.name + loc + (t.message ? ': ' + t.message : '');
      });
      if (!lines.length && errMsg) lines.push(errMsg);
      if (!lines.length) lines.push('Chương trình gặp lỗi trong lúc chạy test.');
      return { label: 'Lỗi khi chạy (' + passed + '/' + total + ' test đạt)', tone: 'bad', lines };
    }
    if (verdict === 'Time Limit Exceeded') {
      return {
        label: 'Quá thời gian chạy',
        tone: 'warn',
        lines: [errMsg || 'Quá thời gian chạy test. Kiểm tra vòng lặp vô hạn hoặc coroutine/Flow không kết thúc.'],
      };
    }
    return {
      label: 'Lỗi chấm bài',
      tone: 'bad',
      lines: [errMsg || (verdict ? 'Phán quyết: ' + verdict : 'Không đọc được kết quả chấm.')],
    };
  }

  // ---------------- Chatbot sửa app ----------------
  // Diff dạng unified (git diff) → [{ file, status: A|M|D, add, del, lines: [{ t: 'add'|'del'|'ctx'|'hunk'|'meta', text }] }]
  function parseUnifiedDiff(text) {
    const files = [];
    let cur = null;
    String(text || '').split(/\r?\n/).forEach(line => {
      if (line.startsWith('diff --git ')) {
        const m = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
        cur = { file: m ? m[2] : line.slice(11), status: 'M', add: 0, del: 0, lines: [], inHunk: false };
        files.push(cur);
        return;
      }
      if (!cur) return;
      if (!cur.inHunk) {
        if (line.startsWith('new file mode')) cur.status = 'A';
        else if (line.startsWith('deleted file mode')) cur.status = 'D';
        else if (line.startsWith('Binary files')) cur.lines.push({ t: 'meta', text: 'File nhị phân, không hiện nội dung' });
        else if (line.startsWith('@@')) { cur.inHunk = true; cur.lines.push({ t: 'hunk', text: line }); }
        return;
      }
      if (line.startsWith('@@')) cur.lines.push({ t: 'hunk', text: line });
      else if (line[0] === '+') { cur.add++; cur.lines.push({ t: 'add', text: line.slice(1) }); }
      else if (line[0] === '-') { cur.del++; cur.lines.push({ t: 'del', text: line.slice(1) }); }
      else if (line[0] === ' ') cur.lines.push({ t: 'ctx', text: line.slice(1) });
    });
    files.forEach(x => { delete x.inHunk; });
    return files;
  }
  // Ngữ cảnh trang gửi kèm tin nhắn cho chatbot: gọn khoảng trắng, cắt ngắn; includePage = false thì không gửi chữ trên trang
  function fixbotContext(o) {
    const x = o || {};
    const sq = (v, n) => {
      const t = String(v || '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return t.length > n ? t.slice(0, n) + '…' : t;
    };
    const out = { route: sq(x.route, 200), title: sq(x.title, 200) };
    const sel = sq(x.selection, 1500);
    if (sel) out.selection = sel;
    if (x.includePage !== false) { const v = sq(x.visible, 3500); if (v) out.visible = v; }
    return out;
  }

  // ---------------- Cập nhật từng phần state (chấm bài nền, kế hoạch ôn) ----------------
  // Áp dụng kết quả chấm một bài Speaking/Writing vào state mà không ghi đè các mục khác; không đột biến đầu vào.
  function applyAttemptGradeResult(state, patch) {
    if (!state || typeof state !== 'object' || !patch || typeof patch !== 'object') {
      return { state, applied: false, mockDone: false };
    }
    const attemptId = typeof patch.attemptId === 'string' ? patch.attemptId : '';
    const result = patch.result && typeof patch.result === 'object' ? patch.result : null;
    if (!attemptId || !result) return { state, applied: false, mockDone: false };
    const list = Array.isArray(state.attempts) ? state.attempts : [];
    const idx = list.findIndex(a => a && a.id === attemptId);
    if (idx < 0) return { state, applied: false, mockDone: false };

    const prev = list[idx];
    const hadResult = Boolean(prev && prev.result);
    const nextAttempts = list.slice();
    nextAttempts[idx] = Object.assign({}, prev, { result });

    let nextRecurring = state.recurring;
    if (!hadResult && Array.isArray(result.recurring) && result.recurring.length) {
      nextRecurring = Object.assign({}, state.recurring || {});
      result.recurring.forEach(l => {
        const key = String(l || '').toLowerCase().trim().slice(0, 40);
        if (key) nextRecurring[key] = (nextRecurring[key] || 0) + 1;
      });
    }

    let nextMocks = state.mocks;
    let mockDone = false;
    const mid = (typeof patch.mockId === 'string' && patch.mockId) || (prev && prev.mockId) || null;
    if (mid && Array.isArray(state.mocks)) {
      const mIdx = state.mocks.findIndex(m => m && m.id === mid);
      if (mIdx >= 0) {
        const m = state.mocks[mIdx];
        const byId = new Map(nextAttempts.map(a => [a && a.id, a]));
        const sum = summarizeMockResult(m.sections, byId);
        if (sum.allGraded) {
          mockDone = true;
          if (m.status !== 'done') {
            nextMocks = state.mocks.slice();
            nextMocks[mIdx] = Object.assign({}, m, { status: 'done' });
          }
        }
      }
    }

    return {
      state: Object.assign({}, state, {
        attempts: nextAttempts,
        recurring: nextRecurring || {},
        mocks: nextMocks,
      }),
      applied: true,
      mockDone,
    };
  }

  // Áp dụng bản cập nhật kế hoạch ôn (studyPlan + ưu tiên ngữ pháp) vào state mà không ghi đè tiến độ mục khác.
  function applyStudyPlanPatch(state, patch) {
    if (!state || typeof state !== 'object' || !patch || typeof patch !== 'object') {
      return { state, applied: false };
    }
    if (!patch.studyPlan || typeof patch.studyPlan !== 'object') {
      return { state, applied: false };
    }
    const k = typeof patch.today === 'string' && patch.today ? patch.today : dayKey();
    const list = Array.isArray(patch.grammarDue) ? patch.grammarDue : [];
    let nextGrammar = state.grammar || {};
    if (list.length) {
      nextGrammar = Object.assign({}, nextGrammar);
      list.forEach(item => {
        const id = typeof item === 'string' ? item : (item && typeof item.id === 'string' ? item.id : '');
        if (!id) return;
        const level = item && typeof item === 'object' ? item.level : undefined;
        const cur = grammarEntry({ id, level }, nextGrammar, k);
        nextGrammar[id] = Object.assign({}, cur, { due: k, priority: true });
      });
    }
    return {
      state: Object.assign({}, state, {
        studyPlan: patch.studyPlan,
        grammar: nextGrammar,
      }),
      applied: true,
    };
  }

  function applyStatePatch(state, patch) {
    if (!patch || typeof patch !== 'object') return { state, applied: false, mockDone: false };
    if (patch.kind === 'attempt_result') return applyAttemptGradeResult(state, patch);
    if (patch.kind === 'study_plan') return Object.assign({ mockDone: false }, applyStudyPlanPatch(state, patch));
    return { state, applied: false, mockDone: false };
  }

  function applyStatePatches(state, patches) {
    if (!Array.isArray(patches) || !patches.length) return { ok: true, state };
    let cur = state;
    for (let i = 0; i < patches.length; i++) {
      const r = applyStatePatch(cur, patches[i]);
      if (!r.applied) return { ok: false, state };
      cur = r.state;
    }
    return { ok: true, state: cur };
  }

  // ---------------- Bẫy collocation (đợt Q) ----------------
  function collocNormalize(s) {
    return String(s === undefined || s === null ? '' : s)
      .normalize('NFKC')
      .replace(/[’‘`]/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[\s.,;:!?'"“”()[\]{}\-–—]+|[\s.,;:!?'"“”()[\]{}\-–—]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function collocCheck(item, answer) {
    if (!item || typeof item !== 'object') return { ok: false, expected: '' };
    const got = collocNormalize(answer);
    if (item.type === 'verb') {
      const exp = String(item.answer || '').trim();
      const ok = !!got && got === collocNormalize(exp);
      return { ok, expected: exp };
    }
    const choices = String(item.right || '')
      .split('|')
      .map(s => s.trim())
      .filter(Boolean);
    const expected = choices.join(' / ');
    if (!got) return { ok: false, expected };
    const matchRight = choices.some(c => collocNormalize(c) === got);
    const fixedNorm = collocNormalize(item.fixed);
    const matchFixed = !!fixedNorm && fixedNorm === got;
    return { ok: matchRight || matchFixed, expected };
  }

  function collocHint(itemOrRight) {
    const raw = (itemOrRight && typeof itemOrRight === 'object') ? itemOrRight.right : itemOrRight;
    const first = String(raw || '').split('|').map(s => s.trim()).filter(Boolean)[0] || '';
    if (!first) return '';
    return first
      .split(/\s+/)
      .map(w => (w.length <= 1 ? w : w[0] + w.slice(1).replace(/[A-Za-z0-9]/g, '_')))
      .join(' ');
  }

  function collocReviewList(items, state, today) {
    const k = today || dayKey();
    const list = Array.isArray(items) ? items : [];
    const st = state && typeof state === 'object' ? state : {};
    const out = [];
    list.forEach(item => {
      if (!item || !item.id) return;
      const entry = st[item.id];
      const reason = srsReviewReason(entry, k);
      if (reason) out.push({ item, srs: entry, reason });
    });
    return out.sort(srsSort);
  }

  function collocPick(items, state, n, today, opts) {
    const o = opts || {};
    const k = today || dayKey();
    const limit = Math.max(0, Math.round(Number(n) || 0));
    const list = (Array.isArray(items) ? items : []).filter(it => it && it.id);
    if (!limit || !list.length) return [];
    const st = state && typeof state === 'object' ? state : {};
    const rand = typeof o.rand === 'function' ? o.rand : Math.random;
    const reviewOnly = !!o.reviewOnly;
    const focusId = o.focusId ? String(o.focusId) : '';

    const interleave = (a, b) => {
      const out = [];
      let i = 0, j = 0;
      let takeA = a.length >= b.length;
      while (i < a.length || j < b.length) {
        if (takeA && i < a.length) out.push(a[i++]);
        else if (!takeA && j < b.length) out.push(b[j++]);
        else if (i < a.length) out.push(a[i++]);
        else if (j < b.length) out.push(b[j++]);
        takeA = !takeA;
      }
      return out;
    };

    const picked = [];
    const used = new Set();
    const addOne = it => {
      if (!it || !it.id || used.has(it.id) || picked.length >= limit) return;
      used.add(it.id);
      picked.push(it);
    };

    if (focusId) {
      const hit = list.find(it => it.id === focusId);
      if (hit) addOne(hit);
    }

    const rev = collocReviewList(list, st, k).map(x => x.item).filter(it => !used.has(it.id));
    rev.forEach(addOne);
    if (reviewOnly || picked.length >= limit) return picked;

    const unseen = list.filter(it => !used.has(it.id) && !(st[it.id] && st[it.id].box));
    const unseenVerb = shuffle(unseen.filter(it => it.type === 'verb'), rand);
    const unseenFix = shuffle(unseen.filter(it => it.type === 'fix'), rand);
    const unseenOther = shuffle(unseen.filter(it => it.type !== 'verb' && it.type !== 'fix'), rand);
    interleave(unseenVerb, unseenFix).concat(unseenOther).forEach(addOne);
    if (picked.length >= limit) return picked;

    const later = list
      .filter(it => !used.has(it.id) && st[it.id] && st[it.id].box)
      .map(item => ({ item, srs: st[item.id] }))
      .sort((a, b) =>
        String(a.srs.due || '').localeCompare(String(b.srs.due || '')) ||
        ((a.srs.box || 1) - (b.srs.box || 1)) ||
        ((a.srs.last || 0) - (b.srs.last || 0))
      )
      .map(x => x.item);
    later.forEach(addOne);

    return picked;
  }

  // ---------------- Paraphrasing trong mục Writing (đợt R) ----------------
  const PARAPHRASE_SOURCE = {
    label: 'Purdue OWL — Paraphrasing',
    url: 'https://owl.purdue.edu/owl/research_and_citation/using_research/quoting_paraphrasing_and_summarizing/paraphrasing.html',
  };

  const PARAPHRASE_TECHNIQUES = [
    {
      id: 'dong-nghia',
      vi: 'Thay từ/cụm đồng nghĩa',
      rule_vi: 'Đổi các từ khóa sang từ hoặc cụm đồng nghĩa cùng sắc thái và đúng collocation; tránh thay máy móc từng từ khiến câu gượng.',
      example: {
        from: 'The company plans to cut operating costs before the end of the quarter.',
        to: 'The firm intends to reduce its running costs before the quarter ends.',
      },
    },
    {
      id: 'doi-tu-loai',
      vi: 'Đổi từ loại',
      rule_vi: 'Chuyển động từ ↔ danh từ, tính từ ↔ danh từ/trạng từ (như decide → make a decision, important → importance) để đổi khung câu tự nhiên.',
      example: {
        from: 'The board decided quickly to relocate the regional warehouse.',
        to: 'The board made a quick decision on the relocation of the regional warehouse.',
      },
    },
    {
      id: 'chu-dong-bi-dong',
      vi: 'Chủ động ↔ bị động',
      rule_vi: 'Đảo tân ngữ lên làm chủ ngữ (hoặc ngược lại) để thay đổi điểm nhấn câu mà vẫn giữ nguyên thì và nghĩa gốc.',
      example: {
        from: 'The IT department will upgrade all office computers next weekend.',
        to: 'All office computers will be upgraded by the IT department next weekend.',
      },
    },
    {
      id: 'lien-tu-gioi-tu',
      vi: 'Đổi liên từ ↔ giới từ / cụm',
      rule_vi: 'Chuyển mệnh đề đi với liên từ sang cụm danh từ/V-ing đi với giới từ và ngược lại (because ↔ due to / owing to, although ↔ despite).',
      example: {
        from: 'Although the weather was severe, the outdoor conference started on schedule.',
        to: 'Despite the severe weather, the outdoor conference began as scheduled.',
      },
    },
    {
      id: 'gop-tach-cau',
      vi: 'Gộp hoặc tách câu',
      rule_vi: 'Gộp hai câu rời bằng mệnh đề quan hệ (which/who) hay cụm phân từ (V-ing/V3), hoặc tách một câu dài nhiều ý thành hai câu gọn rõ.',
      example: {
        from: 'The sales team launched a loyalty program last month. The program attracted hundreds of repeat buyers.',
        to: 'The loyalty program launched by the sales team last month attracted hundreds of repeat buyers.',
      },
    },
    {
      id: 'q8-mo-bai',
      vi: 'Mở bài luận Q8 từ đề bài',
      rule_vi: 'Diễn đạt lại vấn đề trong đề TOEIC Writing Q8 bằng từ và cấu trúc của mình rồi nêu rõ quan điểm ngay trong 1–2 câu mở bài (không chép nguyên đề).',
      example: {
        from: 'Do you agree or disagree that employees are more productive when working from home?',
        to: 'Whether remote work improves staff efficiency is widely debated, and I firmly believe that working from home allows employees to accomplish more.',
      },
    },
    {
      id: 'q11-nhac-lai',
      vi: 'Nhắc lại câu hỏi Speaking Q11',
      rule_vi: 'Mở đầu câu trả lời Speaking Q11 bằng cách diễn giải lại câu hỏi bằng lời tự nhiên, dễ nói thành tiếng trước khi nêu lập trường và lý do.',
      example: {
        from: 'Would you prefer to work for a large corporation or a small startup?',
        to: 'If I had to choose between joining a major corporation and working at a small startup, I would definitely prefer a smaller business.',
      },
    },
  ];

  function paraphraseTechnique(id) {
    const k = String(id || '').trim();
    if (!k) return null;
    return PARAPHRASE_TECHNIQUES.find(t => t.id === k) || null;
  }

  function paraphraseMapOf(state) {
    if (!state || typeof state !== 'object') return {};
    if (state.paraphrase && typeof state.paraphrase === 'object' && !Array.isArray(state.paraphrase)) {
      return state.paraphrase;
    }
    return state;
  }

  function paraphraseReviewList(state, today) {
    const k = today || dayKey();
    const map = paraphraseMapOf(state);
    const out = [];
    PARAPHRASE_TECHNIQUES.forEach(tech => {
      const entry = map[tech.id];
      const reason = srsReviewReason(entry, k);
      if (reason) out.push({ tech, srs: entry, reason });
    });
    return out.sort(srsSort);
  }

  function paraphrasePickTechnique(state, today, opts) {
    const k = today || dayKey();
    const o = opts || {};
    const excludeId = o.excludeId ? String(o.excludeId).trim() : '';
    const map = paraphraseMapOf(state);
    const log = Array.isArray(state && state.paraphraseLog) ? state.paraphraseLog : [];

    const pickFrom = list => {
      if (!list.length) return null;
      if (!excludeId) return list[0];
      return list.find(t => t.id !== excludeId) || null;
    };

    // 1. Kỹ thuật đến hạn hoặc còn yếu trước
    const rev = paraphraseReviewList(state, k).map(x => x.tech);
    const hitRev = pickFrom(rev);
    if (hitRev) return hitRev;

    // 2. Kỹ thuật chưa làm
    const unseen = PARAPHRASE_TECHNIQUES.filter(t => !(map[t.id] && map[t.id].box));
    const hitUnseen = pickFrom(unseen);
    if (hitUnseen) return hitUnseen;

    // 3. Xoay vòng các kỹ thuật đã làm (đến hạn sớm nhất -> làm lâu nhất -> hộp thấp -> ít lượt -> ít gần nhất trong log)
    const lastLogPos = new Map();
    log.forEach((entry, idx) => {
      if (entry && entry.tech) lastLogPos.set(entry.tech, idx);
    });
    const lastTechId = log.length && log[log.length - 1] ? String(log[log.length - 1].tech || '') : '';
    const lastTechIdx = lastTechId ? PARAPHRASE_TECHNIQUES.findIndex(t => t.id === lastTechId) : -1;
    const len = PARAPHRASE_TECHNIQUES.length;
    const rotBase = lastTechIdx >= 0
      ? (lastTechIdx + 1) % len
      : (((diffDays('2026-01-01', k) % len) + len) % len);

    const practiced = PARAPHRASE_TECHNIQUES
      .map((tech, idx) => ({
        tech,
        srs: map[tech.id] || {},
        logPos: lastLogPos.has(tech.id) ? lastLogPos.get(tech.id) : -1,
        rot: (idx - rotBase + len) % len,
      }))
      .sort((a, b) =>
        String(a.srs.due || '').localeCompare(String(b.srs.due || '')) ||
        String(a.srs.day || '').localeCompare(String(b.srs.day || '')) ||
        ((a.srs.box || 1) - (b.srs.box || 1)) ||
        ((a.srs.n || 0) - (b.srs.n || 0)) ||
        (a.logPos - b.logPos) ||
        (a.rot - b.rot)
      )
      .map(x => x.tech);

    return pickFrom(practiced) || paraphraseTechnique(excludeId) || PARAPHRASE_TECHNIQUES[0];
  }

  function paraphraseRecordResult(paraphraseMap, log, rec, today) {
    const k = today || dayKey();
    const baseMap = (paraphraseMap && typeof paraphraseMap === 'object' && !Array.isArray(paraphraseMap))
      ? paraphraseMap
      : {};
    const baseLog = Array.isArray(log) ? log.slice() : [];
    const techId = String((rec && rec.tech) || '').trim();
    const rawScore = Math.max(0, Math.min(5, Math.round(Number(rec && rec.score) || 0)));
    const ok = Boolean(rec && rec.ok);
    const quality = ok ? Math.max(4, rawScore) : (rawScore >= 4 ? 2 : rawScore);
    const nextSrs = srsRecord(baseMap[techId], quality, k);
    const nextMap = techId ? Object.assign({}, baseMap, { [techId]: nextSrs }) : Object.assign({}, baseMap);
    const logItem = {
      day: k,
      tech: techId,
      source: String((rec && rec.source) || '').trim(),
      answer: String((rec && rec.answer) || '').trim(),
      ok,
      score: rawScore,
    };
    const nextLog = baseLog.concat([logItem]).slice(-20);
    return { paraphrase: nextMap, paraphraseLog: nextLog, srs: nextSrs, logItem };
  }

  // So sánh từng từ giữa câu người học viết và bản sửa fixed (LCS) để tô nổi chỗ thay đổi.
  function paraphraseWordDiff(answer, fixed) {
    const a = String(answer || '').trim().split(/\s+/).filter(Boolean);
    const b = String(fixed || '').trim().split(/\s+/).filter(Boolean);
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
    const ops = [];
    const fixedParts = [];
    let i = 0, j = 0, sameCount = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        ops.push({ type: 'same', text: b[j] });
        fixedParts.push({ text: b[j], changed: false });
        sameCount++;
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: 'del', text: a[i] });
        i++;
      } else {
        ops.push({ type: 'add', text: b[j] });
        fixedParts.push({ text: b[j], changed: true });
        j++;
      }
    }
    while (i < n) { ops.push({ type: 'del', text: a[i++] }); }
    while (j < m) {
      ops.push({ type: 'add', text: b[j] });
      fixedParts.push({ text: b[j], changed: true });
      j++;
    }
    const maxLen = Math.max(n, m, 1);
    const hasDiff = ops.some(o => o.type !== 'same');
    return { ops, fixedParts, hasDiff, similarity: sameCount / maxLen };
  }

  // ---------------- Trắc nghiệm React Native theo mục lục Unicode (đợt T) ----------------
  function rnQuizModuleKey(mod) {
    if (typeof mod === 'number' && Number.isFinite(mod) && mod >= 1) {
      return 'm' + String(Math.floor(mod)).padStart(2, '0');
    }
    const m = String(mod === undefined || mod === null ? '' : mod).trim().match(/^m?(\d{1,2})$/i);
    if (!m) return '';
    const num = Number(m[1]);
    return num >= 1 ? ('m' + String(num).padStart(2, '0')) : '';
  }

  function rnQuizModuleOf(itemId) {
    const m = String(itemId === undefined || itemId === null ? '' : itemId).trim().match(/^(m\d{2})(?:-|$)/i);
    return m ? m[1].toLowerCase() : '';
  }

  function rnQuizPickQuestion(item, questions, entry, rand) {
    const itemId = typeof item === 'string' ? item : (item && item.id ? String(item.id) : '');
    if (!itemId) return null;
    const list = Array.isArray(questions) ? questions.filter(q => q && q.item === itemId) : [];
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    const lastQ = entry && typeof entry === 'object' && entry.lastQ ? String(entry.lastQ) : '';
    const alt = lastQ ? list.filter(q => String(q.id || '') !== lastQ) : list;
    const pool = alt.length ? alt : list;
    const r = typeof rand === 'function' ? rand : Math.random;
    const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(r() * pool.length)));
    return pool[idx];
  }

  function rnQuizRecord(entry, ok, qId, today) {
    const k = today || dayKey();
    const srs = srsRecord(entry, ok ? 5 : 1, k);
    return Object.assign(srs, { lastQ: qId ? String(qId) : '' });
  }

  function rnQuizReviewList(state, today) {
    const k = today || dayKey();
    const map = (state && typeof state === 'object' && !Array.isArray(state)) ? state : {};
    const out = [];
    Object.keys(map).forEach(id => {
      const entry = map[id];
      const reason = srsReviewReason(entry, k);
      if (reason) out.push({ id, srs: entry, reason });
    });
    return out.sort((a, b) => srsSort(a, b) || String(a.id).localeCompare(String(b.id)));
  }

  function rnQuizDueCount(state, today) {
    const k = today || dayKey();
    return rnQuizReviewList(state, k).filter(x => !(x.srs && x.srs.day === k)).length;
  }

  // Bỏ bản ghi tiến độ của mục kiến thức đã bị xóa khỏi kho (sau khi làm lại nội dung).
  // Chỉ xét module ĐÃ tải được trong docs ({ m07: doc }); module chưa tải hoặc id lạ thì giữ nguyên.
  // Không sửa state đầu vào. Trả { state: bản mới, removed: [id bị bỏ] }.
  function rnQuizPruneOrphans(state, docs) {
    const map = (state && typeof state === 'object' && !Array.isArray(state)) ? state : {};
    const valid = {};
    Object.keys(docs && typeof docs === 'object' ? docs : {}).forEach(key => {
      const doc = docs[key];
      if (!doc || !Array.isArray(doc.lessons)) return;
      const mk = rnQuizModuleKey(key) || rnQuizModuleKey(doc.module);
      if (!mk) return;
      const ids = new Set();
      doc.lessons.forEach(L => (L && Array.isArray(L.items) ? L.items : []).forEach(it => { if (it && it.id) ids.add(String(it.id)); }));
      valid[mk] = ids;
    });
    const out = {};
    const removed = [];
    Object.keys(map).forEach(id => {
      const mk = rnQuizModuleOf(id);
      if (mk && valid[mk] && !valid[mk].has(id)) removed.push(id);
      else out[id] = map[id];
    });
    return { state: out, removed };
  }

  function rnQuizModuleStats(moduleDoc, state, today) {
    const k = today || dayKey();
    const map = (state && typeof state === 'object' && !Array.isArray(state)) ? state : {};
    let items = 0, practiced = 0, solid = 0, due = 0;
    const lessons = (moduleDoc && Array.isArray(moduleDoc.lessons)) ? moduleDoc.lessons : [];
    lessons.forEach(lesson => {
      const list = (lesson && Array.isArray(lesson.items)) ? lesson.items : [];
      list.forEach(it => {
        if (!it || !it.id) return;
        items++;
        const e = map[it.id];
        if (e && typeof e === 'object' && e.box) {
          practiced++;
          if (Number(e.box) >= 4) solid++;
          if (srsReviewReason(e, k)) due++;
        }
      });
    });
    return { items, practiced, solid, due };
  }

  function rnQuizSession(scope, docs, state, n, today, rand) {
    const sc = scope && typeof scope === 'object' ? scope : { kind: 'review' };
    const k = today || dayKey();
    const map = (state && typeof state === 'object' && !Array.isArray(state)) ? state : {};
    const r = typeof rand === 'function' ? rand : Math.random;
    const limit = n === undefined || n === null ? 10 : Math.max(0, Math.floor(Number(n) || 0));
    if (limit <= 0) return [];

    const docsMap = {};
    if (docs && typeof docs === 'object') {
      Object.keys(docs).forEach(key => {
        const doc = docs[key];
        if (!doc || typeof doc !== 'object') return;
        const norm = rnQuizModuleKey(key) || rnQuizModuleKey(doc.module) || String(key).toLowerCase();
        docsMap[norm] = doc;
      });
    }

    const findItemInDoc = (doc, itemId) => {
      if (!doc || !Array.isArray(doc.lessons)) return null;
      for (let i = 0; i < doc.lessons.length; i++) {
        const lesson = doc.lessons[i];
        if (!lesson || !Array.isArray(lesson.items)) continue;
        const item = lesson.items.find(it => it && it.id === itemId);
        if (item) return { item, lesson };
      }
      return null;
    };

    const pickFromCandidates = (candidates) => {
      const out = [];
      const seen = new Set();
      for (let i = 0; i < candidates.length && out.length < limit; i++) {
        const cand = candidates[i];
        if (!cand || !cand.item || !cand.item.id || !cand.lesson) continue;
        if (seen.has(cand.item.id)) continue;
        const q = rnQuizPickQuestion(cand.item, cand.lesson.questions, map[cand.item.id], r);
        if (!q) continue;
        seen.add(cand.item.id);
        out.push({ item: cand.item, question: q, lesson: cand.lesson });
      }
      return out;
    };

    if (sc.kind === 'review') {
      const reviewList = rnQuizReviewList(map, k);
      const candidates = [];
      reviewList.forEach(x => {
        const mk = rnQuizModuleOf(x.id);
        const doc = mk ? docsMap[mk] : null;
        const found = findItemInDoc(doc, x.id);
        if (found) candidates.push(found);
      });
      return pickFromCandidates(candidates);
    }

    if (sc.kind === 'items') {
      const ids = Array.isArray(sc.ids) ? sc.ids : [];
      const candidates = [];
      ids.forEach(id => {
        const mk = rnQuizModuleOf(id);
        let found = mk && docsMap[mk] ? findItemInDoc(docsMap[mk], id) : null;
        if (!found) {
          const keys = Object.keys(docsMap);
          for (let i = 0; i < keys.length && !found; i++) {
            found = findItemInDoc(docsMap[keys[i]], id);
          }
        }
        if (found) candidates.push(found);
      });
      return pickFromCandidates(candidates);
    }

    const mk = rnQuizModuleKey(sc.module);
    const targetDoc = mk ? docsMap[mk] : null;
    let targetLessons = [];
    if (sc.kind === 'lesson') {
      const lNum = Number(sc.lesson);
      if (targetDoc && Array.isArray(targetDoc.lessons)) {
        const found = targetDoc.lessons.find(l => l && Number(l.lesson) === lNum);
        if (found) targetLessons = [found];
      } else {
        const keys = Object.keys(docsMap);
        for (let i = 0; i < keys.length && !targetLessons.length; i++) {
          const d = docsMap[keys[i]];
          const found = d && Array.isArray(d.lessons) && d.lessons.find(l => l && Number(l.lesson) === lNum);
          if (found) targetLessons = [found];
        }
      }
    } else if (sc.kind === 'module') {
      if (targetDoc && Array.isArray(targetDoc.lessons)) {
        targetLessons = targetDoc.lessons;
      }
    }

    const raw = [];
    const rawSeen = new Set();
    targetLessons.forEach(lesson => {
      if (!lesson || !Array.isArray(lesson.items)) return;
      lesson.items.forEach(item => {
        if (!item || !item.id || rawSeen.has(item.id)) return;
        rawSeen.add(item.id);
        raw.push({ item, lesson, idx: raw.length });
      });
    });

    const dueOrWeak = [];
    const unseen = [];
    const practiced = [];
    raw.forEach(x => {
      const e = map[x.item.id];
      const reason = srsReviewReason(e, k);
      if (reason) {
        dueOrWeak.push({ item: x.item, lesson: x.lesson, idx: x.idx, srs: e, reason });
      } else if (!(e && typeof e === 'object' && e.box)) {
        unseen.push(x);
      } else {
        practiced.push({ item: x.item, lesson: x.lesson, idx: x.idx, srs: e });
      }
    });

    dueOrWeak.sort((a, b) => srsSort(a, b) || (a.idx - b.idx));
    practiced.sort((a, b) =>
      String((a.srs && a.srs.due) || '').localeCompare(String((b.srs && b.srs.due) || '')) ||
      ((a.srs ? a.srs.box : 1) - (b.srs ? b.srs.box : 1)) ||
      ((a.srs ? a.srs.last : 0) - (b.srs ? b.srs.last : 0)) ||
      (a.idx - b.idx)
    );

    return pickFromCandidates(dueOrWeak.concat(unseen, practiced));
  }

  function rnQuizShuffleOptions(question, rand) {
    const opts = (question && Array.isArray(question.options)) ? question.options.slice() : [];
    const origAnswer = Number(question && question.answer);
    if (!opts.length) return { options: [], answer: -1 };
    const r = typeof rand === 'function' ? rand : Math.random;
    const tagged = opts.map((text, idx) => ({ text, isAnswer: idx === origAnswer }));
    const mixed = shuffle(tagged, r);
    const answer = mixed.findIndex(x => x.isAnswer);
    return {
      options: mixed.map(x => x.text),
      answer,
    };
  }

  // ---------------- Luồng dự án (sắp xếp bước + ôn SRS) ----------------
  function flowKey(projectId, flowId) {
    return String(projectId || '') + '/' + String(flowId || '');
  }

  function flowMapOf(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) return {};
    if (Object.prototype.hasOwnProperty.call(state, 'flows')) {
      return state.flows && typeof state.flows === 'object' && !Array.isArray(state.flows) ? state.flows : {};
    }
    return state;
  }

  // Trộn thứ tự các bước để luyện, bảo đảm không trả về đúng thứ tự gốc khi có từ 2 bước trở lên.
  function flowShuffleSteps(steps, rand) {
    if (!Array.isArray(steps)) return [];
    if (steps.length < 2) return steps.slice();
    const r = typeof rand === 'function' ? rand : Math.random;
    const isSameOrder = (a, b) => a.length === b.length && a.every((x, i) => {
      const y = b[i];
      if (x && typeof x === 'object' && y && typeof y === 'object' && x.id !== undefined && y.id !== undefined) {
        return String(x.id) === String(y.id);
      }
      return x === y;
    });
    let out = shuffle(steps, r);
    for (let tries = 0; tries < 8 && isSameOrder(out, steps); tries++) {
      out = shuffle(steps, r);
    }
    if (isSameOrder(out, steps)) {
      const tmp = out[0];
      out[0] = out[1];
      out[1] = tmp;
    }
    return out;
  }

  // Chấm thứ tự người học chọn so với steps gốc. Trả { ok, firstWrongIndex, correctCount }.
  function flowCheckOrder(steps, pickedIds) {
    const list = Array.isArray(steps) ? steps : [];
    const picked = Array.isArray(pickedIds) ? pickedIds : [];
    const expected = list.map(s => (s && typeof s === 'object' ? String(s.id || '') : String(s || '')));
    let correctCount = 0;
    let firstWrongIndex = -1;
    for (let i = 0; i < expected.length; i++) {
      if (i < picked.length && String(picked[i] === undefined || picked[i] === null ? '' : picked[i]) === expected[i]) {
        correctCount++;
      } else if (firstWrongIndex === -1) {
        firstWrongIndex = i;
      }
    }
    if (firstWrongIndex === -1 && picked.length > expected.length) {
      firstWrongIndex = expected.length;
    }
    const ok = picked.length === expected.length && firstWrongIndex === -1;
    return { ok, firstWrongIndex, correctCount };
  }

  // Ghi nhận kết quả sắp xếp vào hộp SRS dùng chung (đúng hết quality 5, sai quality 2).
  function flowRecord(entry, ok, today) {
    const k = today || dayKey();
    return srsRecord(entry, ok ? 5 : 2, k);
  }

  // Danh sách các luồng dự án đến hạn hoặc còn yếu cần ôn lại.
  function flowReviewList(projects, state, today) {
    const k = today || dayKey();
    const map = flowMapOf(state);
    const list = Array.isArray(projects)
      ? projects
      : (projects && Array.isArray(projects.projects) ? projects.projects : []);
    const out = [];
    list.forEach(p => {
      if (!p || !p.id || !Array.isArray(p.flows)) return;
      p.flows.forEach(f => {
        if (!f || !f.id) return;
        const key = flowKey(p.id, f.id);
        const entry = map[key];
        const reason = srsReviewReason(entry, k);
        if (reason) {
          out.push({
            key,
            projectId: p.id,
            projectName: p.name || p.id,
            flowId: f.id,
            flow: f,
            srs: entry,
            reason,
          });
        }
      });
    });
    return out.sort((a, b) => srsSort(a, b) || String(a.key).localeCompare(String(b.key)));
  }

  // Số luồng dự án đang đến hạn hoặc còn yếu (bỏ qua luồng vừa luyện hôm nay).
  function flowDueCount(state, today) {
    const k = today || dayKey();
    const map = flowMapOf(state);
    let count = 0;
    Object.keys(map).forEach(key => {
      const entry = map[key];
      if (!entry || typeof entry !== 'object') return;
      if (srsReviewReason(entry, k) && entry.day !== k) count++;
    });
    return count;
  }

  // ---------------- Kế hoạch 14 ngày ôn phỏng vấn Motorola ----------------
  function toDayKey(val) {
    if (val === undefined || val === null || val === '') return '';
    if (typeof val === 'string') {
      const s = val.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      const ms = Date.parse(s);
      return Number.isFinite(ms) ? dayKey(ms) : '';
    }
    if (typeof val === 'number' && Number.isFinite(val)) return dayKey(val);
    if (val instanceof Date && Number.isFinite(val.getTime())) return dayKey(val);
    return '';
  }

  function motorolaDayIndex(plan, today) {
    if (!plan || typeof plan !== 'object') return -1;
    const start = typeof plan.start === 'string' ? plan.start.trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return -1;
    const days = Array.isArray(plan.days) ? plan.days : [];
    if (!days.length) return -1;
    const k = toDayKey(today === undefined ? dayKey() : today);
    if (!k) return -1;
    const idx = diffDays(start, k);
    return idx >= 0 && idx < days.length ? idx : -1;
  }

  function dsaAcceptedOnDay(entry, k) {
    if (!entry || typeof entry !== 'object') return false;
    if (entry.solved && entry.srs && toDayKey(entry.srs.day) === k) return true;
    if (entry.lastVerdict === 'Accepted' && toDayKey(entry.lastAt) === k) return true;
    if (entry.solved && entry.solvedAt && toDayKey(entry.solvedAt) === k) return true;
    return false;
  }

  function isMotorolaPracticeTrack(track) {
    return track === 'cv';
  }

  function interviewHasAnswer(iv) {
    if (!iv || typeof iv !== 'object') return false;
    if (Number(iv.answeredCount) > 0) return true;
    const items = Array.isArray(iv.items) ? iv.items : [];
    return items.some(it => it && (
      it.review ||
      it.score != null ||
      (Array.isArray(it.turns) && it.turns.some(t => t && (t.role === 'candidate' || t.role === 'me') && String(t.text || '').trim()))
    ));
  }

  function interviewOnDay(iv, k) {
    if (!iv || typeof iv !== 'object') return false;
    if (toDayKey(iv.day) === k) return true;
    if (toDayKey(iv.finishedAt) === k) return true;
    if (toDayKey(iv.abandonedAt) === k) return true;
    if (toDayKey(iv.t) === k) return true;
    return false;
  }

  // Kế hoạch ôn phỏng vấn kiểu mới (3/12–17/12, Motorola + Endava): mỗi ngày có cvTopic/cvN (số câu CV),
  // kt/ktN (chủ đề và số câu kiến thức C++ & JD Endava), dsa, mock (phỏng vấn thử). Đếm câu theo thẻ đã chấm trong ngày.
  const IV_PLAN_CV_ID = /^cvt?-/;
  const IV_PLAN_KT_ID = /^(cpp|jd)-/;
  function ivPlanAnsweredOn(concepts, k, re) {
    const map = (concepts && typeof concepts === 'object') ? concepts : {};
    return Object.keys(map).filter(id => re.test(id) && map[id] && (map[id].day === k || map[id].asked === k) && Number(map[id].n) > 0).length;
  }
  function ivPlanIsNew(item) {
    return !!(item && (Number(item.cvN) > 0 || Number(item.ktN) > 0 || item.mock));
  }
  function mockDoneOn(st, k) {
    // Phỏng vấn thử Endava (#/phong-van-cv/thu): buổi đã kết thúc trong ngày, có ít nhất một câu đã trả lời
    const cvm = Array.isArray(st.cvMocks) ? st.cvMocks : [];
    if (cvm.some(m => m && m.day === k && Number(m.answered) > 0)) return true;
    const interviews = Array.isArray(st.interviews) ? st.interviews : [];
    if (interviews.some(iv => iv && iv.mock && interviewOnDay(iv, k) && interviewHasAnswer(iv))) return true;
    const a = st.ivActive;
    return !!(a && a.mock && (toDayKey(a.updatedAt) === k || toDayKey(a.t) === k) && interviewHasAnswer(a) && Array.isArray(a.items) && a.items.length && a.items.every(it => it && it.review));
  }

  // Chủ đề CV của một ngày trong kế hoạch: chủ đề đang ẩn tạm (CV_ONLY_PROJECTS) thì luyện trộn 'all' (chỉ còn câu dự án).
  // Kế hoạch gốc giữ nguyên trong motorola-plan.json, mở lại chủ đề là tự về như cũ.
  function motorolaCvTopic(item) {
    const t = String((item && item.cvTopic) || '');
    return cvTopicIsHidden(t) ? CV_DRILL_ALL : t;
  }
  // Link của ngày: link Luyện tới chủ đề CV đang ẩn đổi thành luyện trộn các dự án, link Đọc tới chủ đề ẩn thì bỏ; không lặp link.
  function motorolaPlanLinks(links) {
    const out = [];
    const seen = new Set();
    (Array.isArray(links) ? links : []).forEach(l => {
      if (!l || !l.label || !l.href) return;
      let link = { label: String(l.label), href: String(l.href) };
      const m = link.href.match(/^#\/phong-van-cv\/(luyen|doc)\?topic=([a-z0-9-]+)$/);
      if (m && cvTopicIsHidden(m[2])) {
        if (m[1] === 'doc') return;
        link = { label: 'Luyện CV: Trộn các dự án', href: '#/phong-van-cv/luyen?topic=' + CV_DRILL_ALL };
      }
      if (seen.has(link.href)) return;
      seen.add(link.href);
      out.push(link);
    });
    return out;
  }

  // Kế hoạch theo chủ đề (đợt Endava 7/12–13/12): mỗi ngày có cards [{topic, n}] (n câu phỏng vấn của chủ đề, đếm câu đã luyện
  // từ trước tới giờ), lt (bài Lý thuyết C++, xong khi đã làm quiz cuối bài), algo [{id, lesson, title}] (bài Xưởng Thuật toán C++ đã đạt),
  // mock (phỏng vấn thử trong ngày). Việc của các ngày trước chưa xong dồn sang hôm nay (carry), việc dồn sang mà xong hôm nay vẫn hiện
  // để thanh tiến độ không tụt; hết đợt là xong hết.
  function ivPlanIsTopics(item) {
    return !!(item && Array.isArray(item.cards));
  }
  function ivPlanTopicPrefix(topicId) {
    const tp = CV_TOPICS_ALL.find(t => t.id === topicId);
    return tp ? tp.prefix : '';
  }
  function motorolaTopicItems(item, st, k, carry) {
    const concepts = (st.concepts && typeof st.concepts === 'object') ? st.concepts : {};
    const lessons = (st.lyThuyet && st.lyThuyet.lessons && typeof st.lyThuyet.lessons === 'object') ? st.lyThuyet.lessons : {};
    const exMap = (st.cppAlgoLab && st.cppAlgoLab.exercises && typeof st.cppAlgoLab.exercises === 'object') ? st.cppAlgoLab.exercises : {};
    const cards = (Array.isArray(item.cards) ? item.cards : []).filter(x => x && x.topic).map(x => {
      const topic = String(x.topic);
      const n = Math.max(0, Math.round(Number(x.n) || 0));
      const prefix = ivPlanTopicPrefix(topic);
      const ids = prefix ? Object.keys(concepts).filter(id => id.startsWith(prefix) && concepts[id] && Number(concepts[id].n) > 0) : [];
      return { topic, n, count: Math.min(n, ids.length), today: ids.some(id => concepts[id].day === k), carry };
    });
    const lt = (Array.isArray(item.lt) ? item.lt : []).map(x => String(x || '').trim()).filter(Boolean).map(id => {
      const q = lessons[id] && lessons[id].quiz;
      const done = !!(q && Number(q.total) > 0);
      return { id, done, today: done && q.day === k, carry };
    });
    const algo = (Array.isArray(item.algo) ? item.algo : []).filter(a => a && a.id).map(a => {
      const e = exMap[a.id];
      const done = cppAlgoIsExerciseDone(e);
      return { id: String(a.id), lesson: String(a.lesson || ''), title: String(a.title || a.id), done, today: done && !!e.solvedAt && toDayKey(e.solvedAt) === k, carry };
    });
    return { cards, lt, algo };
  }
  function motorolaTopicStatus(plan, idx, k, st) {
    const item = plan.days[idx] || {};
    const cards = [], lt = [], algo = [];
    for (let i = 0; i < idx; i++) {
      if (!ivPlanIsTopics(plan.days[i])) continue;
      const p = motorolaTopicItems(plan.days[i], st, k, true);
      cards.push(...p.cards.filter(x => x.count < x.n || x.today));
      lt.push(...p.lt.filter(x => !x.done || x.today));
      algo.push(...p.algo.filter(x => !x.done || x.today));
    }
    const cur = motorolaTopicItems(item, st, k, false);
    cards.push(...cur.cards);
    lt.push(...cur.lt);
    algo.push(...cur.algo);
    const cardsN = cards.reduce((s, x) => s + x.n, 0);
    const cardsCount = cards.reduce((s, x) => s + x.count, 0);
    const ltDone = lt.filter(x => x.done).length;
    const algoDone = algo.filter(x => x.done).length;
    const mock = !!item.mock;
    const mockDone = mock && mockDoneOn(st, k);
    const practiced = cardsCount >= cardsN;
    const done = practiced && ltDone === lt.length && algoDone === algo.length && (!mock || mockDone);
    return {
      day: Number(item.day) || (idx + 1), topics: true, dsaDone: [], dsaTotal: 0,
      cards, cardsN, cardsCount, lt, ltDone, algo, algoDone, mock, mockDone, practiced, done,
    };
  }
  // Việc kế tiếp của ngày theo chủ đề: bài Lý thuyết chưa làm quiz → chủ đề còn câu chưa luyện → bài Thuật toán → phỏng vấn thử.
  function motorolaTopicNextHref(st) {
    const lt = st.lt.find(x => !x.done);
    if (lt) return '#/phong-van-cv/ly-thuyet/' + encodeURIComponent(lt.id);
    const tp = st.cards.find(x => x.count < x.n);
    if (tp) return '#/phong-van-cv/luyen?topic=' + encodeURIComponent(tp.topic);
    const al = st.algo.find(x => !x.done);
    if (al) return '#/thuat-toan/bai/' + encodeURIComponent(al.lesson) + '?ex=' + encodeURIComponent(al.id);
    if (st.mock && !st.mockDone) return '#/phong-van-cv/thu';
    return '#/on-tap/tiep-theo';
  }

  function motorolaDayStatus(plan, today, state) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const idx = motorolaDayIndex(plan, k);
    if (idx < 0) return { day: 0, dsaDone: [], dsaTotal: 0, practiced: false, done: false };
    const item = plan.days[idx] || {};
    if (ivPlanIsTopics(item)) return motorolaTopicStatus(plan, idx, k, (state && typeof state === 'object') ? state : {});
    const dayNum = Number(item.day) || (idx + 1);
    const dsaIds = Array.isArray(item.dsa) ? item.dsa.map(x => String(x || '').trim()).filter(Boolean) : [];
    const st = (state && typeof state === 'object') ? state : {};
    const dsaMap = (st.dsa && typeof st.dsa === 'object') ? st.dsa : {};
    const dsaDone = dsaIds.filter(id => dsaAcceptedOnDay(dsaMap[id], k));
    if (ivPlanIsNew(item)) {
      const cvN = Math.max(0, Math.round(Number(item.cvN) || 0));
      const ktN = Math.max(0, Math.round(Number(item.ktN) || 0));
      const cvCount = ivPlanAnsweredOn(st.concepts, k, IV_PLAN_CV_ID);
      const ktCount = ivPlanAnsweredOn(st.concepts, k, IV_PLAN_KT_ID);
      const mock = !!item.mock;
      const mockDone = mock && mockDoneOn(st, k);
      const practiced = cvCount >= cvN && ktCount >= ktN;
      const done = dsaDone.length === dsaIds.length && practiced && (!mock || mockDone);
      return { day: dayNum, dsaDone, dsaTotal: dsaIds.length, practiced, done, cvN, cvCount, ktN, ktCount, mock, mockDone };
    }

    const interviews = Array.isArray(st.interviews) ? st.interviews : [];
    const hasCompletedIv = interviews.some(iv => {
      if (!iv || !isMotorolaPracticeTrack(iv.track)) return false;
      if (!interviewOnDay(iv, k)) return false;
      if (iv.status === 'abandoned') return interviewHasAnswer(iv);
      return true;
    });
    const actIv = st.ivActive;
    const hasActiveIv = !!(
      actIv &&
      isMotorolaPracticeTrack(actIv.track) &&
      (toDayKey(actIv.updatedAt) === k || toDayKey(actIv.t) === k) &&
      interviewHasAnswer(actIv)
    );
    const flows = (st.flows && typeof st.flows === 'object' && !Array.isArray(st.flows)) ? st.flows : {};
    const hasFlow = Object.keys(flows).some(fk => {
      const e = flows[fk];
      return !!(e && typeof e === 'object' && (toDayKey(e.day) === k || toDayKey(e.retellDay) === k));
    });
    // Luyện thẻ CV (#/phong-van-cv/luyen): mỗi câu đã chấm cộng vào cvDrill.days[ngày]
    const drillDays = (st.cvDrill && typeof st.cvDrill === 'object' && st.cvDrill.days && typeof st.cvDrill.days === 'object') ? st.cvDrill.days : {};
    const hasDrill = Number(drillDays[k]) > 0;
    const practiced = hasCompletedIv || hasActiveIv || hasFlow || hasDrill;
    const done = dsaDone.length === dsaIds.length && practiced;
    return { day: dayNum, dsaDone, dsaTotal: dsaIds.length, practiced, done };
  }

  function motorolaNextHref(plan, today, state) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const idx = motorolaDayIndex(plan, k);
    if (idx < 0) return '#/luong-du-an';
    const item = plan.days[idx] || {};
    const st = motorolaDayStatus(plan, k, state);
    if (st.topics) return motorolaTopicNextHref(st);
    const dsaIds = Array.isArray(item.dsa) ? item.dsa.map(x => String(x || '').trim()).filter(Boolean) : [];
    const doneSet = new Set(st.dsaDone);
    const nextDsa = dsaIds.find(id => !doneSet.has(id));
    // Kế hoạch mới: CV trước, rồi kiến thức (chủ đề đầu còn câu chưa luyện), DSA, cuối cùng phỏng vấn thử
    if (ivPlanIsNew(item)) {
      const cvTopic = motorolaCvTopic(item);
      if (st.cvCount < st.cvN && cvTopic) return '#/phong-van-cv/luyen?topic=' + encodeURIComponent(cvTopic);
      const kt = Array.isArray(item.kt) ? item.kt.filter(Boolean) : [];
      if (st.ktCount < st.ktN && kt.length) {
        const half = Math.ceil(st.ktN / kt.length);
        return '#/phong-van-cv/luyen?topic=' + encodeURIComponent(kt[Math.min(kt.length - 1, Math.floor(st.ktCount / Math.max(1, half)))]);
      }
      if (nextDsa) return '#/dsa/' + encodeURIComponent(nextDsa);
      if (st.mock && !st.mockDone) return '#/phong-van-cv/thu';
      return cvTopic ? '#/phong-van-cv/luyen?topic=' + encodeURIComponent(cvTopic) : '#/phong-van-cv';
    }
    if (nextDsa) return '#/dsa/' + encodeURIComponent(nextDsa);
    const links = Array.isArray(item.links) ? item.links.filter(l => l && l.href) : [];
    if (!st.practiced) {
      const qualLink = links.find(l => {
        const h = String(l.href || '');
        if (h.startsWith('#/luong-du-an')) return true;
        if (h.startsWith('#/phong-van-cv/luyen')) return true;
        if (h.startsWith('#/phong-van?') && /[?&]track=cv(?:&|$)/.test(h)) return true;
        return false;
      });
      if (qualLink) return String(qualLink.href);
      const nonDsa = links.find(l => !String(l.href || '').startsWith('#/dsa'));
      if (nonDsa) return String(nonDsa.href);
      return '#/phong-van-cv/luyen?topic=all';
    }
    return links[0] ? String(links[0].href) : '#/luong-du-an';
  }

  function motorolaProgressText(st) {
    if (!st || !st.day) return '';
    if (st.topics) {
      const parts = [];
      if (st.cardsN) parts.push('Câu phỏng vấn ' + st.cardsCount + '/' + st.cardsN);
      if (st.lt.length) parts.push('Lý thuyết ' + st.ltDone + '/' + st.lt.length + ' bài');
      if (st.algo.length) parts.push('Thuật toán ' + st.algoDone + '/' + st.algo.length + ' bài');
      if (st.mock) parts.push('Phỏng vấn thử: ' + (st.mockDone ? 'xong' : 'chưa làm'));
      return parts.join(' · ');
    }
    if (st.cvN !== undefined) {
      const parts = [];
      if (st.cvN) parts.push('CV ' + Math.min(st.cvCount, st.cvN) + '/' + st.cvN + ' câu');
      if (st.ktN) parts.push('Kiến thức ' + Math.min(st.ktCount, st.ktN) + '/' + st.ktN + ' câu');
      if (st.dsaTotal) parts.push('DSA ' + st.dsaDone.length + '/' + st.dsaTotal + ' bài');
      if (st.mock) parts.push('Phỏng vấn thử: ' + (st.mockDone ? 'xong' : 'chưa làm'));
      return parts.join(' · ');
    }
    const dsaPart = st.dsaTotal > 0
      ? ('DSA ' + st.dsaDone.length + '/' + st.dsaTotal + ' bài')
      : 'DSA: ôn lại bài đã sai';
    const pracPart = st.practiced
      ? 'Đã luyện nói / luồng dự án'
      : 'Chưa luyện nói (Luyện thẻ CV, Phỏng vấn CV hoặc Luồng dự án)';
    return dsaPart + ' · ' + pracPart;
  }

  function buildMotorolaStep(plan, today, state) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const idx = motorolaDayIndex(plan, k);
    if (idx < 0) return null;
    const item = plan.days[idx] || {};
    const st = motorolaDayStatus(plan, k, state);
    if (st.topics) {
      // Mỗi phần việc: 1 chủ đề câu phỏng vấn (đủ số câu), 1 bài Lý thuyết, 1 bài Thuật toán, buổi phỏng vấn thử
      const parts = st.cards.map(x => x.count >= x.n).concat(st.lt.map(x => x.done), st.algo.map(x => x.done), st.mock ? [st.mockDone] : []);
      const minutes = (st.cardsN - st.cardsCount) * 4 + (st.lt.length - st.ltDone) * 15 + (st.algo.length - st.algoDone) * 25 + (st.mock && !st.mockDone ? 45 : 0);
      return {
        id: 'motorola',
        kind: 'motorola',
        group: 'job',
        label: String(plan.label || 'Phỏng vấn') + ' – Ngày ' + st.day + '/' + plan.days.length,
        detail: motorolaProgressText(st),
        target: Math.max(1, parts.length),
        progress: parts.filter(Boolean).length,
        done: st.done,
        xp: 100,
        href: motorolaNextHref(plan, k, state),
        unit: 'phần',
        minutes: Math.max(5, minutes),
        motorola: {
          day: st.day,
          days: plan.days.length,
          topics: true,
          title: String(item.title || ''),
          note: String(item.note || ''),
          cards: st.cards.map(x => ({ topic: x.topic, n: x.n, count: x.count, carry: x.carry })),
          cardsN: st.cardsN, cardsCount: st.cardsCount,
          lt: st.lt.map(x => ({ id: x.id, done: x.done, carry: x.carry })),
          ltDone: st.ltDone,
          algo: st.algo.map(x => ({ id: x.id, lesson: x.lesson, title: x.title, done: x.done, carry: x.carry })),
          algoDone: st.algoDone,
          mock: st.mock, mockDone: st.mockDone,
          practiced: st.practiced,
          dsa: [], dsaDone: [], dsaTotal: 0, links: [],
        },
      };
    }
    const dsa = Array.isArray(item.dsa) ? item.dsa.map(x => String(x || '').trim()).filter(Boolean) : [];
    const links = motorolaPlanLinks(item.links);
    if (ivPlanIsNew(item)) {
      // Mỗi mục là 1 phần việc: CV, kiến thức, từng bài DSA, phỏng vấn thử
      const parts = [st.cvN ? st.cvCount >= st.cvN : null, st.ktN ? st.ktCount >= st.ktN : null, st.mock ? st.mockDone : null].filter(x => x !== null);
      const kt = Array.isArray(item.kt) ? item.kt.map(x => String(x || '')).filter(Boolean) : [];
      return {
        id: 'motorola',
        kind: 'motorola',
        group: 'job',
        label: String(plan.label || 'Phỏng vấn') + ' – Ngày ' + st.day + '/' + plan.days.length,
        detail: motorolaProgressText(st),
        target: st.dsaTotal + parts.length,
        progress: st.dsaDone.length + parts.filter(Boolean).length,
        done: st.done,
        xp: 100,
        href: motorolaNextHref(plan, k, state),
        unit: 'phần',
        minutes: st.cvN * 4 + st.ktN * 5 + (kt.length ? 20 : 0) + st.dsaTotal * 30 + (st.mock ? 45 : 0) + (item.speak ? 15 : 0),
        motorola: {
          day: st.day,
          days: plan.days.length,
          dsa,
          dsaText: String(item.dsaText || ''),
          cvTopic: motorolaCvTopic(item),
          cvN: st.cvN, cvCount: st.cvCount,
          kt, ktN: st.ktN, ktCount: st.ktCount,
          mock: st.mock, mockDone: st.mockDone,
          speak: String(item.speak || ''),
          note: String(item.note || ''),
          links,
          dsaDone: st.dsaDone.slice(),
          dsaTotal: st.dsaTotal,
          practiced: st.practiced,
        },
      };
    }
    const target = st.dsaTotal + 1;
    const progress = st.dsaDone.length + (st.practiced ? 1 : 0);
    return {
      id: 'motorola',
      kind: 'motorola',
      group: 'job',
      label: 'Motorola – Ngày ' + st.day,
      detail: motorolaProgressText(st),
      target,
      progress,
      done: st.done,
      xp: 80,
      href: motorolaNextHref(plan, k, state),
      unit: 'mục',
      minutes: 240,
      motorola: {
        day: st.day,
        dsa,
        dsaText: String(item.dsaText || ''),
        project: String(item.project || ''),
        cv: String(item.cv || ''),
        speak: String(item.speak || ''),
        links,
        dsaDone: st.dsaDone.slice(),
        dsaTotal: st.dsaTotal,
        practiced: st.practiced,
      },
    };
  }
  // Giai đoạn tập trung ôn phỏng vấn (plan.focus): trong khoảng start..end thì kế hoạch ngày đưa bước phỏng vấn lên đầu,
  // bỏ các bước trong focus.pause, TOEIC còn 1 bài/ngày (Speaking và Writing xen kẽ), khóa luận tối đa focus.thesisMax phiên,
  // bước Ôn tập không tính Kotlin/React Native. Người học chọn ngày 3/12/2026 (phỏng vấn khoảng 17/12).
  // Cờ thêm cho đợt Endava 7/12–10/12 (kéo dài tới 13/12): toeicOff (bỏ hẳn Speaking/Writing), thesisOff (bỏ khóa luận),
  // vocabTech (bước ôn và học từ mới chỉ lấy từ Phỏng vấn IT, học hết từ IT chờ học chia đều số ngày còn lại),
  // techNewMax (trần số từ IT mới mỗi ngày, 0 hoặc không đặt thì không có trần), itSkipAlbums (tiền tố album IT không tính, ví dụ 2 album DSA chỉ học khi chọn riêng).
  function planFocus(plan, today) {
    const f = plan && plan.focus;
    if (!f || typeof f !== 'object') return null;
    const k = toDayKey(today === undefined ? dayKey() : today);
    if (!isDay(f.start) || !isDay(f.end) || !k || k < f.start || k > f.end) return null;
    return {
      start: f.start,
      end: f.end,
      pause: Array.isArray(f.pause) ? f.pause.map(String) : [],
      toeicOne: f.toeicOne !== false,
      toeicOff: f.toeicOff === true,
      thesisMax: Math.max(1, Math.round(Number(f.thesisMax) || 2)),
      thesisOff: f.thesisOff === true,
      vocabTech: f.vocabTech === true,
      techNewMax: Math.max(0, Math.round(Number(f.techNewMax) || 0)),
      itSkipAlbums: Array.isArray(f.itSkipAlbums) ? f.itSkipAlbums.map(String).filter(Boolean) : [],
      onTapSkip: Array.isArray(f.onTapSkip) ? f.onTapSkip.map(String) : [],
    };
  }
  // Từ IT chờ học tính vào kế hoạch tập trung: bỏ từ thuộc album có tiền tố trong itSkipAlbums, trừ khi đã chọn học riêng (wantLearn).
  function focusTechPending(vocab, focus) {
    const skip = (focus && Array.isArray(focus.itSkipAlbums)) ? focus.itSkipAlbums : [];
    return (Array.isArray(vocab) ? vocab : []).filter(w => isTechWord(w) && isPendingNewWord(w) &&
      (w.wantLearn || !skip.some(p => String(w.album || '').startsWith(p))));
  }

  function syncMotorolaStep(day, plan, today, state) {
    if (!day || !Array.isArray(day.quests) || !plan) return { day, changed: false, completedStep: null, fullDay: false };
    const idx = day.quests.findIndex(q => q && (q.kind === 'motorola' || q.id === 'motorola'));
    if (idx < 0) return { day, changed: false, completedStep: null, fullDay: false };
    const prev = day.quests[idx];
    const fresh = buildMotorolaStep(plan, today, state);
    if (!fresh) return { day, changed: false, completedStep: null, fullDay: false };
    const justCompleted = !!(fresh.done && !prev.done && !prev.rewarded);
    const rewarded = Boolean(prev.rewarded || justCompleted);
    const next = Object.assign({}, fresh);
    if (rewarded) next.rewarded = true;
    const same =
      prev.progress === next.progress &&
      Boolean(prev.done) === Boolean(next.done) &&
      Boolean(prev.rewarded) === Boolean(next.rewarded) &&
      prev.href === next.href &&
      prev.detail === next.detail &&
      prev.label === next.label &&
      prev.target === next.target &&
      JSON.stringify(prev.motorola || null) === JSON.stringify(next.motorola || null);
    if (same) return { day, changed: false, completedStep: null, fullDay: false };
    const quests = day.quests.slice();
    quests[idx] = next;
    const allDone = quests.length > 0 && quests.every(q => q && q.done);
    const fullDay = allDone && !day.full;
    return {
      day: Object.assign({}, day, { quests, full: Boolean(day.full || allDone) }),
      changed: true,
      completedStep: justCompleted ? next : null,
      fullDay,
    };
  }

  // ---------------- Đợt U3: Tab Phỏng vấn theo CV & chọn dự án ----------------
  const CV_DSA_TAGS = ['string', 'prefix-sum', 'matrix', 'backtracking', 'bit'];
  const CV_DSA_EXTRA_IDS = ['sort-colors', 'merge-sorted-arrays'];

  function cvPickProjectId(projectDirs, wantedId) {
    const list = Array.isArray(projectDirs) ? projectDirs.filter(p => p && p.id) : [];
    const w = String(wantedId || '').trim();
    if (w && list.some(p => p.id === w)) return w;
    return list[0] ? String(list[0].id) : '';
  }

  // Đếm tổng số mục cần ôn của tab "Phỏng vấn theo CV": thẻ track cv + thẻ C++ (track cpp) + luồng dự án.
  function cvInterviewCounts(ctx, today) {
    const c = ctx && typeof ctx === 'object' ? ctx : {};
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cards = cvVisibleCards(c.cards);   // thẻ CV đang ẩn tạm không tính vào số cần ôn
    const concepts = (c.concepts && typeof c.concepts === 'object') ? c.concepts : {};
    const projects = Array.isArray(c.projects) ? c.projects : [];
    const flowsState = (c.flows && typeof c.flows === 'object') ? c.flows : {};
    const cv = ivTrackSchedule(cards, concepts, 'cv', k).canOn;
    const cpp = ivTrackSchedule(cards, concepts, 'cpp', k).canOn;
    const flows = projects.length
      ? flowReviewList(projects, flowsState, k).length
      : flowDueCount(flowsState, k);
    return { cv, cpp, flows, total: cv + cpp + flows };
  }

  // ---------------- Luyện thẻ CV theo chủ đề (#/phong-van-cv/luyen?topic=…) ----------------
  // Mỗi chủ đề gom các thẻ track cv có id bắt đầu bằng prefix. Thứ tự ở đây là thứ tự hiện trong bảng.
  // Bộ CV chỉ hỏi kiến thức, kinh nghiệm và dự án trong CV: đã bỏ chủ đề giới thiệu bản thân (cv-intro-) và hành vi STAR (cv-star-) theo yêu cầu 4/12/2026.
  // Đã mở lại toàn bộ 24 chủ đề công nghệ cvt-* cùng 3 dự án trong CV (12/12/2026) để học kèm Phần 7–8 Lý thuyết phỏng vấn.
  const CV_ONLY_PROJECTS = false;
  const CV_TOPICS_ALL = [
    { id: 'aipower', prefix: 'cv-aipower-', title: 'Thực tập AIPOWER (React, TypeScript, Go)', group: 'Dự án & thực tập', project: true },
    { id: 'travel', prefix: 'cv-p1-', title: 'Dự án Travel Booking', group: 'Dự án & thực tập', project: true },
    { id: 'copypro', prefix: 'cv-cp-', title: 'Dự án CopyPro', group: 'Dự án & thực tập', project: true },
    { id: 'js', prefix: 'cvt-js-', title: 'JavaScript', group: 'Frontend' },
    { id: 'ts', prefix: 'cvt-ts-', title: 'TypeScript', group: 'Frontend' },
    { id: 'react', prefix: 'cvt-react-', title: 'React', group: 'Frontend' },
    { id: 'next', prefix: 'cvt-next-', title: 'Next.js (App Router)', group: 'Frontend' },
    { id: 'tq', prefix: 'cvt-tq-', title: 'TanStack Query', group: 'Frontend' },
    { id: 'zustand', prefix: 'cvt-zustand-', title: 'Zustand', group: 'Frontend' },
    { id: 'rhf', prefix: 'cvt-rhf-', title: 'React Hook Form', group: 'Frontend' },
    { id: 'axios', prefix: 'cvt-axios-', title: 'axios & tầng service', group: 'Frontend' },
    { id: 'web', prefix: 'cvt-web-', title: 'HTML & CSS', group: 'Frontend' },
    { id: 'tw', prefix: 'cvt-tw-', title: 'Tailwind, shadcn/Radix, daisyUI', group: 'Frontend' },
    { id: 'node', prefix: 'cvt-node-', title: 'Node.js', group: 'Backend' },
    { id: 'express', prefix: 'cvt-express-', title: 'Express.js', group: 'Backend' },
    { id: 'auth', prefix: 'cvt-auth-', title: 'Xác thực & bảo mật (JWT, bcrypt, OTP, RBAC)', group: 'Backend' },
    { id: 'joi', prefix: 'cvt-joi-', title: 'Joi & kiểm tra dữ liệu', group: 'Backend' },
    { id: 'mongo', prefix: 'cvt-mongo-', title: 'MongoDB & Mongoose', group: 'Backend' },
    { id: 'upload', prefix: 'cvt-upload-', title: 'Upload file (Multer, Cloudinary)', group: 'Backend' },
    { id: 'mail', prefix: 'cvt-mail-', title: 'Gửi email (Nodemailer)', group: 'Backend' },
    { id: 'pug', prefix: 'cvt-pug-', title: 'Pug & render phía server', group: 'Backend' },
    { id: 'cache', prefix: 'cvt-cache-', title: 'Cache (LRU, HTTP cache)', group: 'Backend' },
    { id: 'deploy', prefix: 'cvt-deploy-', title: 'Triển khai & cấu hình (Vercel, .env)', group: 'Backend' },
    { id: 'pay', prefix: 'cvt-pay-', title: 'Thanh toán (VNPay, ZaloPay)', group: 'Tích hợp' },
    { id: 'ai', prefix: 'cvt-ai-', title: 'Tích hợp AI/LLM', group: 'Tích hợp' },
    { id: 'rec', prefix: 'cvt-rec-', title: 'Hệ gợi ý (recommendation)', group: 'Tích hợp' },
    { id: 'git', prefix: 'cvt-git-', title: 'Git & làm việc nhóm', group: 'Tích hợp' },
    // Module C++ cho vị trí C++ Software Developer Intern (Endava): thẻ track cpp, câu hỏi và ý chính tiếng Anh
    { id: 'cpp-core', prefix: 'cpp-core-', title: 'C++ nền tảng (biên dịch, kiểu, const, static, ép kiểu)', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-ptr', prefix: 'cpp-ptr-', title: 'Con trỏ & tham chiếu', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-mem', prefix: 'cpp-mem-', title: 'Bộ nhớ, RAII & smart pointer', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-class', prefix: 'cpp-class-', title: 'Lớp & vòng đời đối tượng', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-oop', prefix: 'cpp-oop-', title: 'OOP trong C++', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-move', prefix: 'cpp-move-', title: 'Move semantics & C++ hiện đại', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-tmpl', prefix: 'cpp-tmpl-', title: 'Template', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-stl', prefix: 'cpp-stl-', title: 'STL: container & iterator', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-algo', prefix: 'cpp-algo-', title: 'Thuật toán (DSA): giải thích cách làm', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-err', prefix: 'cpp-err-', title: 'Ngoại lệ & xử lý lỗi', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-conc', prefix: 'cpp-conc-', title: 'Đa luồng', group: 'C++ (Endava)', track: 'cpp' },
    { id: 'cpp-tools', prefix: 'cpp-tools-', title: 'Lệnh build & debug (g++, Make/CMake, GDB, Valgrind)', group: 'C++ (Endava)', track: 'cpp' },
    // Theo JD Endava (Software Developer Intern C++, nhóm CSCF/IMS, đăng 30/11/2026): C, Linux, mạng, SIP/IMS/Diameter, hành vi. Cùng track cpp.
    // 5/12/2026: Linux/Git và g++/GDB hỏi lệnh cụ thể; mạng, SIP, IMS, Diameter là "a plus" trong JD nên chỉ còn vài câu lý thuyết cơ bản.
    { id: 'jd-hr', prefix: 'jd-hr-', title: 'Giới thiệu, Why Endava & câu hỏi hành vi', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-ps', prefix: 'jd-ps-', title: 'Giải quyết vấn đề & tình huống debug', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-c', prefix: 'jd-c-', title: 'C cho người viết C++ (chuỗi, bộ nhớ, struct, bit)', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-linux', prefix: 'jd-linux-', title: 'Lệnh Linux & Git', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-net', prefix: 'jd-net-', title: 'Mạng cơ bản: TCP/IP, socket, DNS, HTTP', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-sip', prefix: 'jd-sip-', title: 'SIP cơ bản', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-ims', prefix: 'jd-ims-', title: 'IMS & CSCF cơ bản', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
    { id: 'jd-dia', prefix: 'jd-dia-', title: 'Diameter cơ bản', group: 'JD Endava (Linux, mạng, viễn thông)', track: 'cpp' },
  ];
  // Chủ đề đang hiện: bỏ chủ đề kiến thức của bộ CV khi CV_ONLY_PROJECTS. Mọi hàm của tab dùng danh sách này.
  const cvTopicShown = tp => !(CV_ONLY_PROJECTS && ((tp && tp.track) || 'cv') === 'cv' && !tp.project);
  const CV_TOPICS = CV_TOPICS_ALL.filter(cvTopicShown);
  // Thẻ CV đang bị ẩn tạm (không thuộc chủ đề nào đang hiện). Thẻ track khác không bao giờ bị ẩn.
  function cvCardHidden(card) {
    if (!CV_ONLY_PROJECTS || !card || card.track !== 'cv') return false;
    const id = String(card.id || '');
    return !CV_TOPICS.some(tp => id.startsWith(tp.prefix));
  }
  function cvVisibleCards(cards) {
    return (Array.isArray(cards) ? cards : []).filter(c => !cvCardHidden(c));
  }
  // Chủ đề CV có trong danh sách đầy đủ nhưng đang ẩn (vd. 'js' khi chỉ hỏi dự án)
  const cvTopicIsHidden = id => !CV_TOPICS.some(tp => tp.id === id) && CV_TOPICS_ALL.some(tp => tp.id === id);
  // Hai id giả cho lượt luyện trộn: 'all' = mọi chủ đề CV (track cv), 'cpp' = mọi chủ đề C++ (track cpp)
  const CV_DRILL_ALL = 'all';
  const CV_DRILL_CPP = 'cpp';
  // Hai id giả cho lượt Ôn tập: chỉ hỏi lại thẻ đã luyện mà đến hạn hoặc còn yếu của bộ CV ('on-cv') hay bộ C++ & JD ('on-cpp')
  const CV_REVIEW_CV = 'on-cv';
  const CV_REVIEW_CPP = 'on-cpp';
  const cvIsReview = id => id === CV_REVIEW_CV || id === CV_REVIEW_CPP;
  const cvIsMix = id => id === CV_DRILL_ALL || id === CV_DRILL_CPP || cvIsReview(id);
  const cvTopicTrack = tp => (tp && tp.track) || 'cv';
  function cvTopicById(id) {
    return CV_TOPICS.find(t => t.id === id) || null;
  }
  // Ôn chủ đề tự chọn (7/12): 'on-cd:<id chủ đề>' hỏi lại mọi câu đã luyện của chủ đề, kể cả câu chưa đến hạn.
  const CV_TOPIC_REVIEW = 'on-cd:';
  function cvTopicReviewBase(topicId) {
    const s = typeof topicId === 'string' ? topicId : '';
    const id = s.startsWith(CV_TOPIC_REVIEW) ? s.slice(CV_TOPIC_REVIEW.length) : '';
    return id && cvTopicById(id) ? id : '';
  }
  // Lượt ôn tự chọn: Ôn chủ đề ('on-cd:<id>') hoặc Ôn lại cả bài lý thuyết ('on-ca-bai:<id>')
  function cvIsFullReview(topicId) {
    if (cvTopicReviewBase(topicId)) return true;
    const lt = ltParseTopic(topicId);
    return !!(lt && lt.mode === 'all');
  }
  // Thứ tự câu của lượt ôn tự chọn: chỉ câu đã luyện; chưa làm hôm nay trước, rồi điểm lần trước thấp, hộp thấp, hạn gần.
  function ivFullReviewOrder(pool, cmap, k) {
    return (Array.isArray(pool) ? pool : [])
      .map((c, i) => ({ c, i, st: c ? ivCardState(cmap[c.id], k) : null }))
      .filter(x => x.st && x.st.n)
      .sort((a, b) => ((a.st.day === k) - (b.st.day === k)) || (a.st.last - b.st.last) || (a.st.box - b.st.box) ||
        (a.st.due < b.st.due ? -1 : a.st.due > b.st.due ? 1 : 0) || (a.i - b.i))
      .map(x => x.c);
  }
  // Số câu đã luyện trong danh sách thẻ và số câu chưa ôn hôm nay (cho nút "Ôn tiếp" sau một lượt ôn tự chọn)
  function ivFullReviewStats(cardList, concepts, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    let practiced = 0, leftToday = 0;
    (Array.isArray(cardList) ? cardList : []).forEach(c => {
      const st = c ? ivCardState(cmap[c.id], k) : null;
      if (st && st.n) { practiced++; if (st.day !== k) leftToday++; }
    });
    return { practiced, leftToday };
  }
  function cvTopicOfCard(cardId) {
    const id = String(cardId || '');
    return CV_TOPICS.find(t => id.startsWith(t.prefix)) || null;
  }
  // Track thẻ của một lượt luyện: 'cpp' (trộn C++ hoặc một chủ đề C++) hay 'cv'
  function cvDrillTrack(topicId) {
    const base = cvTopicReviewBase(topicId);
    if (base) return cvTopicTrack(cvTopicById(base));
    const ltTopic = ltParseTopic(topicId);
    if (ltTopic) return ltLessonTrack(ltTopic.lessonId);
    if (topicId === CV_DRILL_CPP || topicId === CV_REVIEW_CPP) return 'cpp';
    if (topicId === CV_DRILL_ALL || topicId === CV_REVIEW_CV) return 'cv';
    return cvTopicTrack(cvTopicById(topicId));
  }
  // Thẻ của một chủ đề; 'all'/'on-cv' = mọi thẻ cv thuộc một chủ đề CV, 'cpp'/'on-cpp' = mọi thẻ cpp thuộc một chủ đề C++. Chủ đề lạ trả [].
  function cvTopicCards(cards, topicId) {
    const base = cvTopicReviewBase(topicId);
    if (base) return cvTopicCards(cards, base);
    const list = (Array.isArray(cards) ? cards : []).filter(c => c && c.id);
    if (cvIsMix(topicId)) {
      const tr = cvDrillTrack(topicId);
      return list.filter(c => { const tp = c.track === tr && cvTopicOfCard(c.id); return !!tp && cvTopicTrack(tp) === tr; });
    }
    const tp = cvTopicById(topicId);
    return tp ? list.filter(c => c.track === cvTopicTrack(tp) && String(c.id).startsWith(tp.prefix)) : [];
  }
  // Bảng chủ đề: tổng thẻ, đã luyện (đã chấm ít nhất 1 lần), điểm TB (trung bình điểm lần gần nhất), cần ôn (đến hạn hoặc còn yếu),
  // vững (hộp 4–5). bySet: số tổng riêng của bộ CV (track cv) và bộ C++ (track cpp), kèm hop[1..5] = số thẻ đã luyện đang ở mỗi hộp.
  function cvTopicStats(cards, concepts, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    let total = 0, practiced = 0, due = 0;
    const set0 = () => ({ total: 0, practiced: 0, due: 0, solid: 0, hop: [0, 0, 0, 0, 0, 0] });
    const bySet = { cv: set0(), cpp: set0() };
    const topics = CV_TOPICS.map(tp => {
      const list = cvTopicCards(cards, tp.id);
      const tr = cvTopicTrack(tp);
      let p = 0, sum = 0, d = 0, v = 0;
      list.forEach(c => {
        const st = ivCardState(cmap[c.id], k);
        if (st && st.n) { p++; sum += st.last; bySet[tr].hop[st.box]++; if (st.box >= 4) v++; }
        if (ivStateReviewReason(st, k)) d++;
      });
      total += list.length; practiced += p; due += d;
      bySet[tr].total += list.length; bySet[tr].practiced += p; bySet[tr].due += d; bySet[tr].solid += v;
      return { id: tp.id, title: tp.title, group: tp.group, track: tr, total: list.length, practiced: p, avg: p ? Math.round(sum / p * 10) / 10 : null, due: d, solid: v };
    }).filter(t => t.total > 0);
    return { topics, total, practiced, due, bySet };
  }
  // Danh sách Ôn tập của tab Phỏng vấn theo CV cho một bộ ('cv' hoặc 'cpp'): thẻ đã luyện đến hạn hoặc còn yếu,
  // cùng thứ tự với Phòng phỏng vấn (đến hạn trước, rồi hộp thấp, điểm thấp). Trả [{ card, state, reason, topic }].
  function cvReviewList(cards, concepts, set, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const tr = set === 'cpp' ? 'cpp' : 'cv';
    const pool = cvTopicCards(cards, tr === 'cpp' ? CV_DRILL_CPP : CV_DRILL_ALL);
    return ivReviewList(pool, (concepts && typeof concepts === 'object') ? concepts : {}, tr, k)
      .map(x => Object.assign({}, x, { topic: cvTopicOfCard(x.card.id) }));
  }
  // Chọn n thẻ cho một lượt luyện: (1) đến hạn/còn yếu, (2) chưa học (lượt trộn 'all'/'cpp' thì xoay vòng qua các chủ đề),
  // (3) đã học chưa đến hạn (điểm thấp, hạn gần trước), (4) cuối cùng mới tới thẻ vừa chấm hôm nay.
  // Lượt Ôn tập ('on-cv'/'on-cpp') chỉ lấy thẻ trong danh sách Ôn tập: chưa làm hôm nay trước, rồi thẻ hôm nay vừa sai.
  // firstId (tùy chọn): thẻ được bấm trong danh sách Ôn tập, luôn đứng đầu nếu thuộc chủ đề.
  function cvDrillPick(cards, concepts, topicId, n, today, firstId) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const want = Math.max(1, Math.round(Number(n) || 5));
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    const pool = cvTopicCards(cards, topicId);
    const track = cvDrillTrack(topicId);
    const stOf = c => ivCardState(cmap[c.id], k);
    const doneToday = c => { const st = stOf(c); return !!(st && st.n && st.day === k); };
    const out = [];
    const seen = new Set();
    const add = c => { if (out.length < want && c && !seen.has(c.id)) { seen.add(c.id); out.push(c.id); } };
    if (firstId) add(pool.find(c => c.id === firstId));
    // Ôn chủ đề tự chọn (on-cd:<id>): mọi câu đã luyện của chủ đề, kể cả chưa đến hạn (điểm thấp trước)
    if (cvTopicReviewBase(topicId)) {
      ivFullReviewOrder(pool, cmap, k).forEach(add);
      return out;
    }
    // Lượt Ôn tập (on-cv / on-cpp): chỉ câu trong hộp đến hạn hoặc còn yếu, câu chưa làm hôm nay trước
    if (cvIsReview(topicId)) {
      const review = ivReviewList(pool, cmap, track, k);
      review.filter(x => !doneToday(x.card)).forEach(x => add(x.card));
      review.filter(x => doneToday(x.card)).forEach(x => add(x.card));
      return out;
    }
    // Lượt Luyện (một chủ đề, 'all' hoặc 'cpp'): chỉ câu chưa luyện bao giờ. Câu đã luyện nằm trong hộp, chỉ hỏi lại khi bấm Ôn.
    // Hết câu mới thì trả về [] (giao diện mời sang Ôn).
    const fresh = pool.filter(c => { const st = stOf(c); return !st || !st.n; });
    if (cvIsMix(topicId)) {
      const byTopic = CV_TOPICS.filter(tp => cvTopicTrack(tp) === track).map(tp => fresh.filter(c => String(c.id).startsWith(tp.prefix))).filter(a => a.length);
      for (let i = 0; out.length < want && byTopic.some(a => i < a.length); i++) byTopic.forEach(a => add(a[i]));
    } else {
      fresh.forEach(add);
    }
    return out;
  }
  // Số câu chưa luyện bao giờ của một chủ đề hoặc lượt trộn ('all' / 'cpp'): số câu nút Luyện còn có thể hỏi
  function cvFreshCount(cards, concepts, topicId, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    if (cvIsReview(topicId) || cvTopicReviewBase(topicId)) return 0;
    return cvTopicCards(cards, topicId).filter(c => { const st = ivCardState(cmap[c.id], k); return !st || !st.n; }).length;
  }
  // Ghi một câu đã chấm vào nhật ký luyện thẻ CV (đếm theo ngày, giữ 60 ngày gần nhất).
  function cvDrillNote(drill, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const src = (drill && typeof drill === 'object' && drill.days && typeof drill.days === 'object') ? drill.days : {};
    const days = {};
    Object.keys(src).filter(isDay).sort().slice(-59).forEach(d => { days[d] = Math.max(0, Math.round(Number(src[d]) || 0)); });
    days[k] = (days[k] || 0) + 1;
    return { days };
  }

  // ---------- Lý thuyết phỏng vấn C++ (#/ly-thuyet, 5/12/2026) ----------
  // Người học: "câu hỏi phỏng vấn chưa có phần lý thuyết để học". Mỗi bài (data/ly-thuyet) gồm lý thuyết + ví dụ code,
  // hỏi AI, kiểm tra nhanh (trắc nghiệm, vào hộp ôn như mọi mục khác) và các câu hỏi phỏng vấn của bài (thẻ track cpp,
  // trả lời rồi chấm ở màn Luyện của tab Phỏng vấn theo CV với topic 'bai:<id>' = câu chưa luyện, 'on-bai:<id>' = câu cần ôn).
  // S.lyThuyet = { lessons: { [id]: { opened, read, quiz: { correct, total, wrong, day }, srs } }, chat: { [id]: [{ role, text, sec }] } }
  const LT_DRILL_NEW = 'bai:';
  const LT_DRILL_ON = 'on-bai:';
  const LT_DRILL_ALL = 'on-ca-bai:';   // Ôn lại cả bài: mọi câu đã luyện của bài, kể cả chưa đến hạn (7/12)
  const LT_CHAT_MAX = 20;
  // Phần 6 · Dự án trong CV ('du-an-…') và Phần 7–8 · Công nghệ 2 dự án CV ('cv-…') dạy các thẻ track cv,
  // nên Luyện/Ôn trong bài chấm theo bộ CV; mọi bài khác là bài C++ (track cpp).
  const LT_PROJECT_PREFIX = 'du-an-';
  const LT_CV_PREFIX = 'cv-';
  function ltLessonTrack(lessonId) {
    return (typeof lessonId === 'string' && (lessonId.startsWith(LT_PROJECT_PREFIX) || lessonId.startsWith(LT_CV_PREFIX))) ? 'cv' : 'cpp';
  }
  // Sơ đồ kiến trúc dự án (section 'sodo', 8/12): khối + mũi tên vẽ bằng SVG, chạy offline.
  // sec = { w, h, groups: [{ x, y, w, h, tone, dashed? }], nodes: [{ x, y, w, h, title, lines?, tone?, mine?, dashed? }],
  //         edges: [{ pts: [[x, y], …], arrow?: 'end'|'both'|'none', dashed? }], texts: [{ x, y, t, anchor?, bold? }] }
  // tone của group: fe (frontend), be (backend), ext (dịch vụ ngoài), data; tone của node: data, ext (mặc định ô trắng).
  // Chữ trong ô tự căn giữa theo chiều dọc: dòng tiêu đề đậm rồi các dòng giải thích.
  function ltSodoTextLayout(node) {
    const n = Array.isArray(node.lines) ? node.lines.length : 0;
    const tall = node.h >= 80;
    const titleGap = tall ? 22 : 20, lineGap = tall ? 16 : 15;
    const block = n ? titleGap + (n - 1) * lineGap : 0;
    const titleY = node.y + node.h / 2 - block / 2;
    const lineYs = [];
    for (let i = 0; i < n; i++) lineYs.push(titleY + titleGap + i * lineGap);
    return { titleY, lineYs };
  }
  function ltSodoSvg(sec, uid) {
    const e = escapeHtmlPure;
    const num = v => Math.round(Number(v) * 10) / 10;
    const id = 'sdA-' + String(uid || 0).replace(/[^a-z0-9-]/gi, '');
    const parts = [];
    const tones = ['fe', 'be', 'ext', 'data'];
    (Array.isArray(sec.groups) ? sec.groups : []).forEach(g => {
      const tone = tones.includes(g.tone) ? g.tone : 'ext';
      parts.push(`<rect class="sd-g sd-g-${tone}${g.dashed ? ' sd-dash' : ''}" x="${num(g.x)}" y="${num(g.y)}" width="${num(g.w)}" height="${num(g.h)}" rx="14"/>`);
    });
    (Array.isArray(sec.edges) ? sec.edges : []).forEach(ed => {
      const pts = Array.isArray(ed.pts) ? ed.pts : [];
      if (pts.length < 2) return;
      const d = pts.map((p, i) => (i ? 'L' : 'M') + num(p[0]) + ' ' + num(p[1])).join(' ');
      const arrow = ed.arrow === 'none' || ed.arrow === 'both' ? ed.arrow : 'end';
      const mk = (arrow !== 'none' ? ` marker-end="url(#${id})"` : '') + (arrow === 'both' ? ` marker-start="url(#${id})"` : '');
      const eid = typeof ed.id === 'string' && ed.id ? ` data-sd-edge="${e(ed.id)}"` : '';
      parts.push(`<path class="sd-e${ed.dashed ? ' sd-dash' : ''}"${eid} d="${d}"${mk}/>`);
    });
    (Array.isArray(sec.nodes) ? sec.nodes : []).forEach(nd => {
      const cls = ['sd-n'];
      if (nd.tone === 'data' || nd.tone === 'ext') cls.push('sd-n-' + nd.tone);
      if (nd.mine) cls.push('sd-mine');
      if (nd.dashed) cls.push('sd-dash');
      // Ô bấm được (8/12): bấm hoặc Enter mở giải thích và câu hỏi của ô
      const click = typeof nd.id === 'string' && nd.id;
      if (click) cls.push('sd-click');
      const attrs = click ? ` data-sd-node="${e(nd.id)}" tabindex="0" role="button" aria-label="${e(nd.title)}: xem vai trò và câu hỏi"` : '';
      const cx = num(nd.x + nd.w / 2);
      const lay = ltSodoTextLayout(nd);
      parts.push(`<g class="${cls.join(' ')}"${attrs}><rect x="${num(nd.x)}" y="${num(nd.y)}" width="${num(nd.w)}" height="${num(nd.h)}" rx="6"/>` +
        `<text class="sd-th" x="${cx}" y="${num(lay.titleY)}" text-anchor="middle" dominant-baseline="central">${e(nd.title)}</text>` +
        lay.lineYs.map((y, i) => `<text class="sd-ts" x="${cx}" y="${num(y)}" text-anchor="middle" dominant-baseline="central">${e(nd.lines[i])}</text>`).join('') +
        '</g>');
    });
    (Array.isArray(sec.texts) ? sec.texts : []).forEach(t => {
      const anchor = t.anchor === 'middle' || t.anchor === 'end' ? t.anchor : 'start';
      parts.push(`<text class="${t.bold ? 'sd-th' : 'sd-lbl'}" x="${num(t.x)}" y="${num(t.y)}" text-anchor="${anchor}" dominant-baseline="central">${e(t.t)}</text>`);
    });
    const label = sec.title ? ` aria-label="${e(sec.title)}"` : '';
    return `<svg class="lt-sodo-svg" viewBox="0 0 ${num(sec.w)} ${num(sec.h)}" role="img"${label} xmlns="http://www.w3.org/2000/svg">` +
      `<defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">` +
      '<path d="M2 1L8 5L2 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>' +
      parts.join('') + '</svg>';
  }
  // Chữ thuần của sơ đồ cho AI đọc (nút Hỏi AI): mỗi ô một dòng, ô mine đánh dấu phần người học tự làm.
  function ltSodoPlainText(sec) {
    const nodes = Array.isArray(sec.nodes) ? sec.nodes : [];
    const lines = nodes.map(nd => '- ' + nd.title + (nd.chip ? ' (' + nd.chip + ')' : '') + (nd.mine ? ' [phần người học tự làm]' : '') +
      (Array.isArray(nd.lines) && nd.lines.length ? ': ' + nd.lines.join(' ') : '') + (nd.here ? ' | Trong dự án: ' + nd.here : ''));
    const labels = (Array.isArray(sec.texts) ? sec.texts : []).filter(t => !t.bold).map(t => t.t);
    return 'Các khối trong sơ đồ:\n' + lines.join('\n') + (labels.length ? '\nNhãn mũi tên: ' + labels.join('; ') : '') + (sec.md ? '\n' + sec.md : '');
  }
  // Ô theo id trong một sơ đồ (null nếu không có)
  function ltSodoNode(sec, nodeId) {
    const nodes = sec && Array.isArray(sec.nodes) ? sec.nodes : [];
    return (typeof nodeId === 'string' && nodeId && nodes.find(n => n && n.id === nodeId)) || null;
  }
  // Các luồng của bài chạy được trên sơ đồ: flow có ít nhất một bước gắn at { nodes, edges }.
  // Trả [{ secIdx, title, card, steps: [{ h, md, who, nodes: [id ô], edges: [id mũi tên] }] }]
  function ltSodoFlows(lesson) {
    const secs = lesson && Array.isArray(lesson.sections) ? lesson.sections : [];
    const ids = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x) : []);
    const out = [];
    secs.forEach((s, secIdx) => {
      if (!s || s.type !== 'flow' || !Array.isArray(s.nodes) || !s.nodes.some(n => n && n.at)) return;
      out.push({
        secIdx, title: s.title || 'Luồng ' + (out.length + 1), card: typeof s.card === 'string' ? s.card : '',
        steps: s.nodes.filter(Boolean).map(n => ({ h: n.h, md: n.md, who: n.who || '', nodes: ids(n.at && n.at.nodes), edges: ids(n.at && n.at.edges) })),
      });
    });
    return out;
  }
  // Trả lời câu của ô ngay trên sơ đồ: câu đã luyện mà chưa đến hạn (tự chọn ôn sớm) thì trả lời tốt cũng không lên hộp,
  // giống lượt Ôn chủ đề; câu mới hoặc đến hạn/còn yếu thì tính như bình thường.
  function ltSodoAnswerOpts(state, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const st = ivCardState(state, k);
    return { noPromote: !!(st && st.n && !ivStateReviewReason(st, k)) };
  }
  const ltIdOk = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{1,40}$/.test(id);
  // 'bai:con-tro' → { mode: 'new', lessonId: 'con-tro' }; 'on-bai:con-tro' → { mode: 'on', … };
  // 'on-ca-bai:con-tro' → { mode: 'all', … }; còn lại null
  function ltParseTopic(topicId) {
    const s = typeof topicId === 'string' ? topicId : '';
    const mode = s.startsWith(LT_DRILL_ALL) ? 'all' : s.startsWith(LT_DRILL_ON) ? 'on' : s.startsWith(LT_DRILL_NEW) ? 'new' : '';
    const id = mode ? s.slice((mode === 'all' ? LT_DRILL_ALL : mode === 'on' ? LT_DRILL_ON : LT_DRILL_NEW).length) : '';
    return ltIdOk(id) ? { mode, lessonId: id } : null;
  }
  function blankLyThuyet() { return { lessons: {}, chat: {} }; }
  function normalizeLyThuyet(raw) {
    const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const lessons = {};
    const src = (r.lessons && typeof r.lessons === 'object' && !Array.isArray(r.lessons)) ? r.lessons : {};
    Object.keys(src).filter(ltIdOk).forEach(id => {
      const e = src[id] && typeof src[id] === 'object' ? src[id] : {};
      const o = {};
      if (isDay(e.opened)) o.opened = e.opened;
      if (isDay(e.read)) o.read = e.read;
      if (e.quiz && typeof e.quiz === 'object') {
        const total = Math.max(0, Math.round(Number(e.quiz.total) || 0));
        const wrong = Array.isArray(e.quiz.wrong) ? e.quiz.wrong.map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < total) : [];
        o.quiz = { correct: Math.max(0, Math.min(total, Math.round(Number(e.quiz.correct) || 0))), total, wrong: Array.from(new Set(wrong)), day: isDay(e.quiz.day) ? e.quiz.day : '' };
      }
      if (e.srs && typeof e.srs === 'object' && e.srs.box >= 1 && e.srs.box <= 5 && isDay(e.srs.due)) o.srs = Object.assign({}, e.srs);
      lessons[id] = o;
    });
    const chat = {};
    const csrc = (r.chat && typeof r.chat === 'object' && !Array.isArray(r.chat)) ? r.chat : {};
    Object.keys(csrc).filter(ltIdOk).forEach(id => {
      const list = (Array.isArray(csrc[id]) ? csrc[id] : [])
        .filter(m => m && (m.role === 'user' || m.role === 'ai') && typeof m.text === 'string' && m.text.trim())
        .map(m => Object.assign({ role: m.role, text: m.text.slice(0, 6000) }, typeof m.sec === 'string' && m.sec ? { sec: m.sec.slice(0, 120) } : {}, m.err ? { err: true } : {}))
        .slice(-LT_CHAT_MAX);
      if (list.length) chat[id] = list;
    });
    return { lessons, chat };
  }
  const ltEntry = (lt, id) => (lt && lt.lessons && lt.lessons[id]) || {};
  function ltWithLesson(lt, id, patch) {
    const base = normalizeLyThuyet(lt);
    if (!ltIdOk(id)) return base;
    base.lessons[id] = Object.assign({}, base.lessons[id] || {}, patch);
    return base;
  }
  function ltMarkOpened(lt, id, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    return ltEntry(lt, id).opened ? normalizeLyThuyet(lt) : ltWithLesson(lt, id, { opened: k });
  }
  function ltMarkRead(lt, id, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const e = ltEntry(lt, id);
    return ltWithLesson(lt, id, { opened: e.opened || k, read: k });
  }
  // Điểm hộp của một lượt kiểm tra nhanh: đúng hết 5, sai ≤ 1/4 là 4, sai ≤ 1/2 là 3, còn lại 2
  function ltQuizQuality(correct, total) {
    const t = Math.max(0, Math.round(Number(total) || 0));
    if (!t) return 0;
    const r = Math.max(0, Math.min(t, Math.round(Number(correct) || 0))) / t;
    return r >= 1 ? 5 : r >= 0.75 ? 4 : r >= 0.5 ? 3 : 2;
  }
  // Ghi một lượt kiểm tra nhanh (làm cả bài hoặc ôn lại): wrong = chỉ số câu còn sai sau lượt này.
  // Điểm hộp tính theo số câu sai còn lại trên tổng số câu của bài.
  function ltRecordQuiz(lt, id, wrong, total, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const t = Math.max(0, Math.round(Number(total) || 0));
    if (!ltIdOk(id) || !t) return normalizeLyThuyet(lt);
    const w = Array.from(new Set((Array.isArray(wrong) ? wrong : []).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < t)));
    const correct = t - w.length;
    const e = ltEntry(lt, id);
    return ltWithLesson(lt, id, {
      opened: e.opened || k,
      quiz: { correct, total: t, wrong: w, day: k },
      srs: srsRecord(e.srs, ltQuizQuality(correct, t), k),
    });
  }
  // 'new' (chưa mở), 'doing' (đã mở, chưa làm kiểm tra nhanh), 'done' (đã làm đủ kiểm tra nhanh, hoặc bài không có trắc nghiệm mà đã đọc xong)
  function ltLessonStatus(lt, lesson) {
    const id = lesson && typeof lesson === 'object' ? lesson.id : lesson;
    const e = ltEntry(lt, id);
    const quizN = lesson && typeof lesson === 'object' ? Math.round(Number(lesson.quiz) || 0) : 0;
    if (e.quiz && e.quiz.total) return 'done';
    if (!quizN && e.read) return 'done';
    return e.opened || e.read ? 'doing' : 'new';
  }
  // Câu phỏng vấn của một bài: tổng, đã luyện, điểm TB lần gần nhất, cần ôn, chưa luyện
  function ltCardStats(cardIds, cards, concepts, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    const have = new Set((Array.isArray(cards) ? cards : []).filter(c => c && c.id).map(c => c.id));
    const ids = (Array.isArray(cardIds) ? cardIds : []).filter(id => have.has(id));
    let practiced = 0, sum = 0, due = 0;
    ids.forEach(id => {
      const st = ivCardState(cmap[id], k);
      if (st && st.n) { practiced++; sum += st.last; }
      if (ivStateReviewReason(st, k)) due++;
    });
    return { total: ids.length, practiced, fresh: ids.length - practiced, due, avg: practiced ? Math.round(sum / practiced * 10) / 10 : null };
  }
  const ltIndexLessons = index => (index && Array.isArray(index.lessons) ? index.lessons : []).filter(l => l && ltIdOk(l.id));
  // Tổng quan module: số bài xong/đang học theo phần, dải hộp của kiểm tra nhanh, số bài cần ôn
  function ltStats(index, lt, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const lessons = ltIndexLessons(index);
    const parts = (index && Array.isArray(index.parts) ? index.parts : []).map(p => {
      const ls = lessons.filter(l => l.part === p.id);
      return { id: p.id, title: p.title, total: ls.length, done: ls.filter(l => ltLessonStatus(lt, l) === 'done').length };
    });
    const st = lessons.map(l => ltLessonStatus(lt, l));
    const srsList = lessons.map(l => ltEntry(lt, l.id).srs).filter(Boolean);
    return {
      total: lessons.length,
      done: st.filter(s => s === 'done').length,
      doing: st.filter(s => s === 'doing').length,
      parts,
      hop: srsBoxCounts(srsList),
      quizDue: lessons.filter(l => srsReviewReason(ltEntry(lt, l.id).srs, k)).length,
    };
  }
  // Ôn tập của module: bài có kiểm tra nhanh đến hạn hoặc còn yếu, và bài có câu phỏng vấn đến hạn hoặc còn yếu.
  // Trả [{ lesson, quizReason, srs, wrong, cardsDue, reason }], đến hạn trước, hộp thấp trước.
  function ltReviewList(index, lt, cards, concepts, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const out = [];
    ltIndexLessons(index).forEach(l => {
      const e = ltEntry(lt, l.id);
      const quizReason = srsReviewReason(e.srs, k);
      const cs = ltCardStats(l.cards, cards, concepts, k);
      if (!quizReason && !cs.due) return;
      out.push({ lesson: l, quizReason, srs: e.srs || null, wrong: e.quiz ? e.quiz.wrong.length : 0, cardsDue: cs.due, reason: quizReason || 'den-han' });
    });
    return out.sort((a, b) =>
      (a.reason === b.reason ? 0 : a.reason === 'den-han' ? -1 : 1) ||
      ((a.srs ? a.srs.box : 9) - (b.srs ? b.srs.box : 9)) || (b.cardsDue - a.cardsDue));
  }
  // Chọn n câu phỏng vấn của một bài cho màn Luyện. mode 'new': chỉ câu chưa luyện (theo thứ tự trong bài);
  // mode 'on': chỉ câu đến hạn hoặc còn yếu (chưa làm hôm nay trước). firstId (câu được bấm) luôn đứng đầu.
  function ltDrillPick(cards, concepts, cardIds, mode, n, today, firstId) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const want = Math.max(1, Math.round(Number(n) || 5));
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    const byId = new Map((Array.isArray(cards) ? cards : []).filter(c => c && c.id).map(c => [c.id, c]));
    const pool = (Array.isArray(cardIds) ? cardIds : []).map(id => byId.get(id)).filter(Boolean);
    const out = [];
    const seen = new Set();
    const add = c => { if (out.length < want && c && !seen.has(c.id)) { seen.add(c.id); out.push(c.id); } };
    if (firstId) add(pool.find(c => c.id === firstId));
    if (mode === 'all') {
      ivFullReviewOrder(pool, cmap, k).forEach(add);
      return out;
    }
    if (mode === 'on') {
      const list = pool.map(c => ({ c, st: ivCardState(cmap[c.id], k) })).filter(x => ivStateReviewReason(x.st, k));
      list.filter(x => x.st.day !== k).forEach(x => add(x.c));
      list.filter(x => x.st.day === k).forEach(x => add(x.c));
      return out;
    }
    pool.filter(c => { const st = ivCardState(cmap[c.id], k); return !st || !st.n; }).forEach(add);
    return out;
  }
  // Bài nên học tiếp: bài đang học dở đầu tiên, nếu không có thì bài chưa mở đầu tiên (theo thứ tự trong index)
  function ltNextLesson(index, lt) {
    const lessons = ltIndexLessons(index);
    return lessons.find(l => ltLessonStatus(lt, l) === 'doing') || lessons.find(l => ltLessonStatus(lt, l) === 'new') || null;
  }
  // Bài lý thuyết dạy một câu phỏng vấn (bài đầu tiên có thẻ đó)
  function ltLessonOfCard(index, cardId) {
    return ltIndexLessons(index).find(l => Array.isArray(l.cards) && l.cards.includes(cardId)) || null;
  }
  // Thêm tin nhắn vào khung Hỏi AI của một bài (giữ LT_CHAT_MAX tin gần nhất)
  function ltChatAppend(lt, id, msgs) {
    const base = normalizeLyThuyet(lt);
    if (!ltIdOk(id)) return base;
    const add = (Array.isArray(msgs) ? msgs : [msgs]).filter(m => m && (m.role === 'user' || m.role === 'ai') && typeof m.text === 'string' && m.text.trim());
    base.chat[id] = (base.chat[id] || []).concat(add.map(m => Object.assign({ role: m.role, text: m.text.slice(0, 6000) }, m.sec ? { sec: String(m.sec).slice(0, 120) } : {}, m.err ? { err: true } : {}))).slice(-LT_CHAT_MAX);
    return base;
  }
  function ltChatClear(lt, id) {
    const base = normalizeLyThuyet(lt);
    delete base.chat[id];
    return base;
  }
  // ---------- Phỏng vấn thử Endava (#/phong-van-cv/thu) ----------
  // Chương trình một buổi như thật: mở đầu → 3 câu C++ → 1 câu thuật toán → 1 câu lệnh Linux/Git/GDB → 1 câu C hoặc mạng/viễn thông
  // → hành vi → "bạn có câu hỏi gì". (5/12/2026, người học: SIP/IMS/Diameter/mạng là "a plus" trong JD nên chỉ hỏi sơ sơ một câu.)
  // Mỗi khối chọn thẻ theo thứ tự: còn yếu (điểm lần cuối < 4) → chưa hỏi → đã hỏi; cùng mức thì xoay theo ngày (hash id + ngày).
  // Không lấy hai thẻ cùng chủ đề trong một khối. Trả về [{ cardId, part }] với part: 'open' | 'cpp' | 'dsa' | 'cmd' | 'jd' | 'hr' | 'close'.
  const MOCK_PARTS = [
    { part: 'open', ids: ['jd-hr-intro'] },
    { part: 'open', ids: ['jd-hr-why-endava', 'jd-hr-why-cpp'] },
    { part: 'cpp', prefix: 'cpp-', exclude: ['cpp-tools-', 'cpp-algo-'], n: 3 },
    { part: 'dsa', prefixes: ['cpp-algo-'], n: 1 },
    { part: 'cmd', prefixes: ['jd-linux-', 'cpp-tools-'], n: 1 },
    { part: 'jd', prefixes: ['jd-c-', 'jd-net-', 'jd-sip-', 'jd-ims-', 'jd-dia-'], n: 1 },
    { part: 'hr', ids: ['jd-hr-bug-story', 'jd-hr-teamwork', 'jd-hr-stuck', 'jd-hr-learn-fast', 'jd-hr-ai-tools', 'jd-hr-agile', 'jd-ps-approach', 'jd-ps-crash', 'jd-ps-memory-growth', 'jd-ps-slow', 'jd-ps-intermittent'] },
    { part: 'close', ids: ['jd-hr-questions'] },
  ];
  function mockHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mockAgenda(cards, concepts, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    const byId = new Map((Array.isArray(cards) ? cards : []).filter(c => c && c.id && c.track === 'cpp').map(c => [c.id, c]));
    // Câu C++ chưa hỏi: ưu tiên các chủ đề hay bị hỏi nhất ở vòng intern (con trỏ, bộ nhớ, lớp, OOP, move, STL, đa luồng)
    const HOT = ['cpp-ptr-', 'cpp-mem-', 'cpp-class-', 'cpp-oop-', 'cpp-move-', 'cpp-stl-', 'cpp-conc-'];
    const rank = id => {
      const st = ivCardState(cmap[id], k);
      if (st && st.n) return st.last < 4 ? 0 : 3;
      const cppTheory = id.startsWith('cpp-') && !id.startsWith('cpp-tools-') && !id.startsWith('cpp-algo-');
      return !cppTheory || HOT.some(px => id.startsWith(px)) ? 1 : 2;
    };
    const order = ids => ids.filter(id => byId.has(id)).sort((a, b) => (rank(a) - rank(b)) || (mockHash(k + '|' + a) - mockHash(k + '|' + b)));
    const topicOf = id => { const tp = cvTopicOfCard(id); return tp ? tp.id : id; };
    const out = [];
    const used = new Set();
    MOCK_PARTS.forEach(p => {
      if (p.ids && p.part !== 'hr' && p.ids.length > 1) {
        // Hai câu mở đầu thay phiên theo ngày, không xét điểm
        const pick = p.ids.filter(id => byId.has(id))[mockHash(k) % Math.max(1, p.ids.filter(id => byId.has(id)).length)];
        if (pick && !used.has(pick)) { used.add(pick); out.push({ cardId: pick, part: p.part }); }
        return;
      }
      const pool = p.ids ? p.ids : [...byId.keys()].filter(id => (p.prefix ? [p.prefix] : p.prefixes).some(px => id.startsWith(px))
        && !(p.exclude || []).some(px => id.startsWith(px)));
      const topics = new Set();
      let n = p.n || 1;
      order(pool).forEach(id => {
        if (n <= 0 || used.has(id) || (p.n && topics.has(topicOf(id)))) return;
        used.add(id); topics.add(topicOf(id)); out.push({ cardId: id, part: p.part }); n--;
      });
    });
    return out;
  }
  // Phỏng vấn thử tự chọn chủ đề (yêu cầu 4/12/2026): người học tick chủ đề dự án trong CV, C++ và JD Endava, chọn số câu.
  // Chủ đề chọn được: dự án trong CV (project: true) và mọi chủ đề track cpp đang hiện.
  const MOCK_PICK_SIZES = [5, 8, 10, 12, 15];
  const MOCK_PICK_DEFAULT = 8;
  const MOCK_PART_ORDER = ['cv', 'cpp', 'dsa', 'cmd', 'jd', 'hr'];
  function mockPickTopics() {
    return CV_TOPICS.slice();
  }
  // Phần của một câu trong buổi tự chọn: 'cv' (dự án), 'cpp' (lý thuyết C++), 'dsa' (thuật toán), 'cmd' (lệnh Linux, Git, g++, GDB),
  // 'jd' (C, mạng, viễn thông), 'hr' (hành vi)
  function mockPartOfCard(cardId) {
    const id = String(cardId || '');
    if (id.startsWith('jd-hr-') || id.startsWith('jd-ps-')) return 'hr';
    if (id.startsWith('jd-linux-') || id.startsWith('cpp-tools-')) return 'cmd';
    if (id.startsWith('cpp-algo-')) return 'dsa';
    if (id.startsWith('jd-')) return 'jd';
    if (id.startsWith('cpp-')) return 'cpp';
    return 'cv';
  }
  // Chia n câu cho các chủ đề đã chọn theo vòng (chủ đề nào lên trước xoay theo ngày), trong mỗi chủ đề lấy câu
  // còn yếu → chưa hỏi → đã ổn. Câu kết "Bạn có câu hỏi gì" không lấy vào. Kết quả xếp theo khối: dự án → C++ → JD → hành vi.
  function mockCustomAgenda(cards, concepts, opts, today) {
    const o = opts || {};
    const k = toDayKey(today === undefined ? dayKey() : today);
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    const want = new Set((Array.isArray(o.topics) ? o.topics : []).map(String));
    const topics = mockPickTopics().filter(tp => want.has(tp.id));
    const rank = id => {
      const st = ivCardState(cmap[id], k);
      if (st && st.n) return st.last < 4 ? 0 : 2;
      return 1;
    };
    const pools = topics.map(tp => ({
      tp,
      ids: cvTopicCards(cards, tp.id).map(c => c.id).filter(id => id !== 'jd-hr-questions')
        .sort((a, b) => (rank(a) - rank(b)) || (mockHash(k + '|' + a) - mockHash(k + '|' + b))),
      take: [],
    })).filter(p => p.ids.length);
    const total = pools.reduce((a, p) => a + p.ids.length, 0);
    const n = Math.min(total, Math.max(1, Math.min(30, Math.round(Number(o.n) || MOCK_PICK_DEFAULT))));
    const turn = pools.slice().sort((a, b) => mockHash(k + '#' + a.tp.id) - mockHash(k + '#' + b.tp.id));
    let left = n;
    for (let round = 0; left > 0; round++) {
      turn.forEach(p => { if (left > 0 && round < p.ids.length) { p.take.push(p.ids[round]); left--; } });
    }
    const pos = tp => CV_TOPICS.indexOf(tp);
    const partOf = p => MOCK_PART_ORDER.indexOf(mockPartOfCard(p.ids[0]));
    return pools.slice().sort((a, b) => (partOf(a) - partOf(b)) || (pos(a.tp) - pos(b.tp)))
      .reduce((out, p) => out.concat(p.take.map(id => ({ cardId: id, part: mockPartOfCard(id) }))), []);
  }

  // Thống kê một buổi: số câu, số câu đã trả lời (có điểm), điểm trung bình chung và theo phần, các câu dưới 4 điểm.
  function mockStats(items) {
    const list = (Array.isArray(items) ? items : []).filter(it => it && it.cardId);
    const scored = list.filter(it => Number(it.score) >= 1);
    const avg = arr => (arr.length ? Math.round(arr.reduce((a, it) => a + Number(it.score), 0) / arr.length * 10) / 10 : null);
    const byPart = {};
    ['open', 'cv', 'cpp', 'dsa', 'cmd', 'jd', 'hr', 'close'].forEach(p => { byPart[p] = avg(scored.filter(it => it.part === p)); });
    return {
      n: list.length,
      answered: list.filter(it => it.answered).length,
      scored: scored.length,
      avg: avg(scored),
      byPart,
      weak: scored.filter(it => Number(it.score) < 4).map(it => it.cardId),
    };
  }

  // Danh sách thẻ gửi kèm prompt cập nhật kế hoạch ôn: chỉ lấy các track liên quan để prompt không phình theo kho thẻ.
  function studyPlanCardPool(cards, tracks) {
    const list = (Array.isArray(cards) ? cards : []).filter(c => c && c.id);
    const want = new Set((Array.isArray(tracks) ? tracks : []).map(t => String(t || '')).filter(Boolean));
    return want.size ? list.filter(c => want.has(c.track)) : list;
  }

  // Danh sách 20 bài DSA thêm ngày 2/12 theo các tag phỏng vấn (string, prefix-sum, matrix, backtracking, bit + 2 bài sắp xếp/gộp hai con trỏ).
  function cvDsaNewProblems(problems, dsaMap, opts) {
    const o = opts || {};
    const list = Array.isArray(problems) ? problems : [];
    const dm = (dsaMap && typeof dsaMap === 'object') ? dsaMap : {};
    const tags = (Array.isArray(o.tags) && o.tags.length) ? o.tags.slice() : CV_DSA_TAGS.slice();
    const extraIds = o.extraIds !== undefined
      ? (Array.isArray(o.extraIds) ? o.extraIds : [])
      : (o.tags ? [] : CV_DSA_EXTRA_IDS);
    const extraSet = new Set(extraIds);
    const tagSet = new Set(tags);
    const buckets = {};
    tags.forEach(tg => { buckets[tg] = []; });
    const extraBucket = [];
    const items = [];

    list.forEach(p => {
      if (!p || !p.id) return;
      const pTags = Array.isArray(p.tags) ? p.tags : [];
      let primaryTag = pTags.find(tg => tagSet.has(tg)) || '';
      let isExtra = false;
      if (!primaryTag && extraSet.has(p.id)) {
        primaryTag = 'two-pointers';
        isExtra = true;
      }
      if (!primaryTag) return;
      const status = dsaProblemStatus(dm[p.id]);
      const item = {
        problem: p,
        id: p.id,
        title: String(p.title || p.id),
        difficulty: p.difficulty || 'easy',
        tags: pTags.slice(),
        primaryTag,
        status,
        solved: status === 'solved',
      };
      items.push(item);
      if (isExtra) extraBucket.push(item);
      else buckets[primaryTag].push(item);
    });

    const groups = [];
    tags.forEach(tg => {
      const arr = buckets[tg];
      if (!arr || !arr.length) return;
      groups.push({
        tag: tg,
        label: DSA_TAG_LABELS[tg] || tg,
        solved: arr.filter(x => x.solved).length,
        total: arr.length,
        items: arr,
      });
    });
    if (extraBucket.length) {
      groups.push({
        tag: 'two-pointers',
        label: 'Sắp xếp & Gộp (Hai con trỏ)',
        solved: extraBucket.filter(x => x.solved).length,
        total: extraBucket.length,
        items: extraBucket,
      });
    }
    return {
      items,
      groups,
      total: items.length,
      solved: items.filter(x => x.solved).length,
    };
  }

  const Core = {
    dayKey, parseDay, addDays, diffDays, weekKey, hashStr, rng, shuffle,
    TOEIC_EXAM_DAY, toeicExamDate, IELTS_DEFAULT_DATE, ieltsExamDate, IELTS_TARGET, IELTS_SKILLS, IELTS_BAND_ANCHORS, ieltsBandFromRaw, ieltsIsBand, ieltsBandText, ieltsOverall, IELTS_TYPES, IELTS_CAUSES, ieltsTypeLabel, ieltsCausesFor, ieltsNorm, ieltsKeyVariants, ieltsAnswerOk, ieltsParseKey, ieltsKeyText, ieltsTypesFromRanges, ieltsRangesFromTypes, ieltsGrade, ieltsTestId, normalizeIelts, ieltsAttemptBand, ieltsRecordAttempt, ieltsSetCause, ieltsStats, ieltsReadiness, ieltsNextSkill, ieltsReviewId, ieltsReviewList, ieltsReviewRecord, ieltsReviewBoxes,
    BOX_DAYS, IVL_LADDER, KNOWN_PASS_IVL, dueSplit, VOCAB_MIN_DEFAULT, KNOWN_CHECK_CAP, addRecallTally, recallRate, expectedReviews, vocabBudgetPlan, vocabPlanFor, LEVEL_BOX, parseSheetWord, normPos, wordId, importSheet, ALBUM_TITLE_RULES, albumTitle, levelMixLabel, wordLevelLabel, TECH_ALBUM_KEY, VOCAB_SCOPES, isTechWord, wordMatchesAlbum, normVocabScope, isTechScope, isNewWord, isLearnedWord, learnedWords, isNotNeededWord, isPendingNewWord, techOrderFromAlbums, newWordsList, notNeededList, vocabPool, isDue, dueList, review, setWordBox, wordBoxFilter, pageList, dictationOutcome, dictationQueue, dictationQueueForScope, dictationKeyAction, vocabStats, vocabStatsForScope, pickWords, pickWordsForScope, localMcq, hardWords, hardWordsForScope, bossHit, normalizeText, parseSelectionWord, extractContextSentence, findInVocab, readingDiff, readingUnheard, spokenTokens, numberWords, encodeWav16, CARD_STALE_DAYS, cardStale,
    XP, levelInfo, touchStreak, streakNow, DAILY_TRACKS, DEFAULT_ENABLED_TRACKS, normalizeEnabledTracks, FOCUS_ORDER, FOCUS_QUESTS, enabledFocusKinds, pickFocusKind, REVIEW_CAP, SPEAKING_ORDER, SPEAKING_NAMES, WRITING_ORDER, WRITING_NAMES, WRITING_MINUTES, JOB_ORDER, countToeicAttempts, nextSpeakingKind, nextWritingKind, nextGrammarDueList, nextGrammarTopic, resolveNextRoute, planStepDetail, migrateDayPlanRoutes, eligibleJobKinds, rotatingJobKinds, planReviewCounts, planReviewParts, PLAN_V, ON_TAP_CAP, AHEAD_SKIP_KINDS, canWorkAhead, armWorkAhead, applyEventAhead, aheadProgressList, dailyPlan, planSummary, makeQuests, rerollQuest, upgradeDayPlan, syncTodayQuests, applyEvent, albumStatusInfo, blankStudyPlan, applyStudyPlan, pickInterviewCards, IV_MIX, ivReviewList, ivCountsAsReview, ivStateReviewReason, IV_BOX_DAYS, ivCardState, ivRecordAnswer, ivNoteAsked, ivNoteQuestion, ivStartStep, ivTrackSchedule, toeicReadiness, extractJson, countWords,
    stripDiacritics, grammarInitBox, grammarEntry, initGrammarState, reviewGrammar, grammarDueList, grammarStats, filterGrammarTopics, normalizeGrammarSentence, matchGrammarRewrite, matchGrammarCloze, grammarItemScore, grammarPassTarget, grammarSessionOutcome, grammarVerdictInfo, grammarSanitizeDiscuss, grammarBuildSessionRecord, LOCAL_GRAMMAR_SPOT,
    INTERVIEW_STEPS, INTERVIEW_LEVELS, interviewLevelConfig, interviewStepInfo, nextInterviewStep,
    ivCreateSession, ivSanitizeReview, answerLang, cardQuestion, ivMarkRecorded, ivNormalizeActive, hasActiveInterview, ivRestoreSession, ivSetPending, ivSetDraft, ivApplyAsk, ivApplyCandidateAnswer, ivApplyReply, ivMarkQuestCounted, ivSetDiscussing, ivAddDiscussUser, ivSetDiscussPending, ivApplyDiscussReply, ivAdvanceQuestion, ivDetectPending, ivItemsForSummary, ivProgressInfo, ivToCompletedRecord, ivToAbandonedRecord,
    WRITE_DRAFT_MINUTES, writeDraftCreate, writeDraftUpdate, writeDraftStatus, writeDraftSet, writeDraftClear, writeDraftList,
    dailyNewQuota, newVocabStats, pickNewWordsForSession, completeNewWord, hasWordMemoryGuide, applyWordMemoryGuide, markWordKnown, markWordWantLearn, markWordNotNeeded, unmarkWordNotNeeded, techKnownToNotNeeded, unmarkWordSkim, wordSkimMeaning, pickGlossBatch, applyWordGloss, buildGuessOptions, shortSense, balancedMeaningOptions, meaningPool, matchNewWordGuess, splitHighlight, buildNewWordMixQuestions,
    DSA_TAGS, DSA_TAG_LABELS, ListNode, TreeNode, arrayToList, listToArray, arrayToTree, treeToArray, dsaClone, dsaPrepArgs, dsaConvertOutput, dsaDeepEqual, dsaFloatEqual, dsaCanonical, dsaCompare, dsaFormatValue, dsaVerdict, dsaEvaluateRun, dsaCamelToSnake, dsaNormalizeCppType, dsaIsValidCppType, dsaCppParamDecl, dsaCppDefaultReturn, dsaStarterCode, dsaProblemStatus, filterDsaProblems, dsaStats, dsaShouldTriggerReview, dsaErrorDiagnostics, dsaDiffDetail, dsaDiffHint,
    roadmapTrackItems, roadmapTrackProgress, roadmapTrackStatus, roadmapOverview, toggleRoadmapItem, kotlinModuleProgress, LOCAL_KOTLIN_QUIZ,
    IMG_RECENT_MAX, recordRecentImages, toeicImageUseCounts, pickToeicImages, buildSpeakingQ34Item, buildWritingQ15Item,
    tokenizeEnWords, expandWordForms, matchRequiredWord, checkWordPair, checkWritingQ15,
    DEFAULT_TOEIC_TARGET, normalizeToeicTarget, TOEIC_SCALE_TABLE, toeicEstimateScale, toeicTargetGap,
    MOCK_SPEAKING_SPECS, MOCK_WRITING_SPECS, mockPlanSpecs, mockCreateActive, mockNormalizeActive, mockProgress, mockCompleteSpeakingPart, mockApplyWhisper, daNgheLai, mockRedoSections, voiceScore, rankVoices, pickVoices, voiceIsChild, voiceRegion, voiceGroup, voiceShortName, splitSpeech, KOKORO_PREFIX, isKokoroVoice, kokoroId, kokoroPartner, kokoroVoiceObjs, DEFAULT_VOICE, VOICE_BROWSER_AUTO, mainVoiceName, VOICE_MIGRATE_MARK, voiceChoiceMigrate, speechVoiceFor, kokoroSpeed, kokoroChunks, mockStartWritingSection, mockPauseWritingSection, mockResetWritingSection, mockUpdateWritingAnswer, mockWritingSectionStatus, mockCompleteWritingSection, attemptRawScore, summarizeMockResult, latestMockEstimates,
    contentValuesEqual, contentDiffFields,
    FOCUS_MIN_CREDIT, FOCUS_DEFAULT_MIN, BREAK_DEFAULT_MIN, focusIsPaused, focusElapsedMs, focusElapsedMin, focusLeft, focusPause, focusResume, focusAddMinutes, breakLeft,
    thesisIsDoneStatus, thesisMinutesByStep, thesisVscodeUrl, thesisNormalizeSummary,
    renderSimpleInlineMarkdown, renderSimpleMarkdown, blankKotlinLab, normalizeKotlinLab, kotlinIsChapterId, kotlinChapterIdOf, kotlinIsExerciseId, kotlinChapterLabel, kotlinLessonForMilestone, kotlinIsAndroidPart, kotlinIsExerciseDone, kotlinHasMain, kotlinReadyLessons, kotlinFindLesson, kotlinLessonExercisesCount, kotlinCheckLessonDone, kotlinLessonStatus, kotlinNextLesson, kotlinNextAfterLesson, kotlinUnmetPrereqs, kotlinChapterStats, kotlinLearnedConcepts, kotlinConceptsForReview, kotlinLabStreak, kotlinLabStats, kotlinRecordExerciseResult, kotlinRecordQuizResult, kotlinSyncLessonStatus, kotlinQuizShuffledOptions,
    blankCppAlgoLab, normalizeCppAlgoLab, cppAlgoIsChapterId, cppAlgoChapterIdOf, cppAlgoIsExerciseId, cppAlgoIsVariantId, cppAlgoVariantBaseId, cppAlgoChapterLabel, cppAlgoIsExerciseDone, cppAlgoHasMain, cppAlgoVisibleTests, cppAlgoReadyLessons, cppAlgoFindLesson, cppAlgoLessonExercisesCount, cppAlgoCheckLessonDone, cppAlgoLessonStatus, cppAlgoNextLesson, cppAlgoNextAfterLesson, cppAlgoUnmetPrereqs, cppAlgoChapterStats, cppAlgoLearnedConcepts, cppAlgoConceptsForReview, cppAlgoLabStreak, cppAlgoLabStats, cppAlgoSrsOf, cppAlgoRecordExerciseResult, cppAlgoRecordQuizResult, cppAlgoSyncLessonStatus, cppAlgoReviewList, cppAlgoReviewSibling, cppAlgoRecordReview,
    androidForegroundOk, androidCheckSummary,
    parseUnifiedDiff, fixbotContext,
    VOCAB_PROMPT_KINDS, vocabCloze, vocabPromptKind, dsaReviewPick, dsaRecordReviewFor, kotlinIsVariantId, kotlinVariantBaseId, kotlinReviewSibling, kotlinRecordReview,
    srsRecord, srsReviewReason, srsBoxCounts, dsaSolveQuality, dsaRecordSolve, dsaSrsOf, dsaReviewList, dsaReviewReason, dsaCountsAsReview, kotlinSolveQuality, kotlinSrsOf, kotlinReviewList, toeicAttemptQuality, toeicItemKey, toeicKindBoxes, toeicReviewList, toeicCountsAsReview,
    applyAttemptGradeResult, applyStudyPlanPatch, applyStatePatch, applyStatePatches,
    collocNormalize, collocCheck, collocHint, collocReviewList, collocPick,
    PARAPHRASE_SOURCE, PARAPHRASE_TECHNIQUES, paraphraseTechnique, paraphraseReviewList, paraphrasePickTechnique, paraphraseRecordResult, paraphraseWordDiff,
    rnQuizModuleOf, rnQuizPickQuestion, rnQuizRecord, rnQuizReviewList, rnQuizDueCount, rnQuizPruneOrphans, rnQuizModuleStats, rnQuizSession, rnQuizShuffleOptions,
    flowKey, flowShuffleSteps, flowCheckOrder, flowRecord, flowReviewList, flowDueCount,
    motorolaDayIndex, motorolaDayStatus, motorolaNextHref, motorolaCvTopic, motorolaPlanLinks, motorolaProgressText, syncMotorolaStep, planFocus, focusTechPending, ivPlanIsTopics,
    CV_DSA_TAGS, CV_DSA_EXTRA_IDS, cvPickProjectId, cvInterviewCounts, cvDsaNewProblems,
    MOCK_PARTS, mockAgenda, mockStats, MOCK_PICK_SIZES, MOCK_PICK_DEFAULT, mockPickTopics, mockPartOfCard, mockCustomAgenda,
    LT_DRILL_NEW, LT_DRILL_ON, LT_DRILL_ALL, LT_CHAT_MAX, LT_PROJECT_PREFIX, LT_CV_PREFIX, ltLessonTrack, ltSodoTextLayout, ltSodoSvg, ltSodoPlainText, ltSodoNode, ltSodoFlows, ltSodoAnswerOpts, ltParseTopic, blankLyThuyet, normalizeLyThuyet, ltMarkOpened, ltMarkRead, ltQuizQuality, ltRecordQuiz, ltLessonStatus, ltCardStats, ltStats, ltReviewList, ltDrillPick, ltNextLesson, ltLessonOfCard, ltChatAppend, ltChatClear,
    CV_TOPICS, CV_TOPICS_ALL, CV_ONLY_PROJECTS, cvCardHidden, cvVisibleCards, cvTopicIsHidden, CV_DRILL_ALL, CV_DRILL_CPP, CV_REVIEW_CV, CV_REVIEW_CPP, cvIsReview, CV_TOPIC_REVIEW, cvTopicReviewBase, cvIsFullReview, ivFullReviewStats, cvTopicById, cvTopicOfCard, cvDrillTrack, cvTopicCards, cvTopicStats, cvReviewList, cvDrillPick, cvFreshCount, cvDrillNote, studyPlanCardPool,
  };
  root.Core = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
