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
    { re: /^TOEIC \(TSL\) · nhóm (\d+)$/, title: 'Từ vựng công việc (TSL)' },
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

  // Nhãn độ khó của bài học, đề luyện (22/12). Band suy từ cấp CEFR theo trang "IELTS and the CEFR" của ielts.org:
  // B2 = 5.5–6.5, C1 = 7–8, C2 từ 8.5. Bài ghi band hẹp hơn thì phải nằm trong khoảng của cấp (C1 ghi 7.5–8 là hợp lệ).
  // Chỉ gắn cho bài học và đề luyện. Từ vựng lẻ vẫn chỉ ghi CEFR, không gắn band.
  // A1, A2 nằm dưới band 4.0 (bảng của ielts.org bắt đầu từ B1 = 4.0), nên chỉ ghi "dưới band 4.0", không ghi khoảng.
  const CEFR_BANDS = { A1: [1, 3.5], A2: [1, 3.5], B1: [4, 5], B2: [5.5, 6.5], C1: [7, 8], C2: [8.5, 9] };
  const CEFR_HARD = { A1: 'Cơ bản', A2: 'Cơ bản', B1: 'Nền tảng', B2: 'Vừa', C1: 'Khó', C2: 'Rất khó' };
  const bandNum = v => { const n = Number(v); return Number.isFinite(n) && n >= 1 && n <= 9 && Math.round(n * 2) === n * 2 ? n : null; };
  // x = 'C1' hoặc { cefr, band: [thấp, cao], why } → { cefr, lo, hi, hard, band, text, title } | null khi sai định dạng
  function lessonLevel(x) {
    const o = typeof x === 'string' ? { cefr: x } : (x && typeof x === 'object' ? x : null);
    const cefr = o ? String(o.cefr || '').trim().toUpperCase() : '';
    const full = CEFR_BANDS[cefr];
    if (!full) return null;
    let lo = full[0], hi = full[1];
    if (o.band !== undefined && o.band !== null) {
      if (!Array.isArray(o.band) || o.band.length !== 2) return null;
      lo = bandNum(o.band[0]); hi = bandNum(o.band[1]);
      if (lo === null || hi === null || lo > hi || lo < full[0] || hi > full[1]) return null;
    }
    const low = cefr[0] === 'A';
    if (low && o.band) return null;
    const band = low ? 'dưới 4.0' : lo === hi ? lo.toFixed(1) : lo.toFixed(1) + '–' + hi.toFixed(1);
    const hard = CEFR_HARD[cefr];
    const why = String(o.why || '').trim();
    return { cefr, lo, hi, hard, band, text: hard + (low ? ' · dưới band 4.0' : ' · band ' + band), title: 'Mức ' + cefr + (why ? ' (' + why + ')' : '') + '. Band quy đổi từ CEFR theo ielts.org, để biết bài khó cỡ nào, không phải điểm của bạn.' };
  }
  // Sắp bài dễ trước, khó sau; bài chưa có nhãn xếp cuối
  function lessonLevelRank(x) { const l = lessonLevel(x); return l ? l.lo * 10 + l.hi : 999; }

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
  // Câu báo thời gian chờ AI theo số giây của những lần trước trên chính máy này (23/12: câu cố định "20–40 giây" sai gấp đôi
  // so với đo thật). Lấy số giữa của 5 lần gần nhất, làm tròn lên. Chưa có lần nào thì '' để nơi gọi dùng câu mặc định.
  function aiWaitText(list) {
    const a = (Array.isArray(list) ? list : []).map(Number).filter(x => x >= 3 && x <= 900).slice(-5).sort((x, y) => x - y);
    if (!a.length) return '';
    const m = a[Math.floor(a.length / 2)];
    return m <= 95 ? 'khoảng ' + Math.ceil(m / 10) * 10 + ' giây như mấy lần trước' : 'khoảng ' + Math.ceil(m / 60) + ' phút như mấy lần trước';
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
    // Từ "Đã biết rồi" chỉ kiểm lại tối đa KNOWN_CHECK_CAP từ mỗi ngày như kế hoạch ngày (trước 23/12 một lượt có lúc 994 từ,
    // từ sai không bao giờ được gặp lại ở cuối lượt)
    const learn = due.filter(w => !isKnownWord(w)), known = due.filter(isKnownWord);
    const room = Math.max(0, KNOWN_CHECK_CAP - active.filter(w => isKnownWord(w) && w.last === today).length);
    if (due.length) return learn.concat(known.slice(0, learn.length || room ? room : n || 10));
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
    interview: 50, interview_q: 10, thesis: 40, full_day: 50,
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
  const IELTS_DEFAULT_DATE = '2027-12-31';
  function ieltsExamDate(set, c) {
    const s = String((set && set.ieltsDate) || (c && c.ieltsDate) || IELTS_DEFAULT_DATE);
    return isDay(s) ? s : IELTS_DEFAULT_DATE;
  }
  // Mục tiêu chốt lại 18/12/2026: mọi kỹ năng ≥ 7.0, Nghe Đọc không gánh Viết Nói. 8 + 8 + 7 + 7 = 30 → 7.5 overall.
  const IELTS_TARGET = { listening: 8, reading: 8, writing: 7, speaking: 7, overall: 7.5 };
  // Mốc nội bộ (Đợt 1c, chốt 18/12/2026): sẵn sàng thi trước 30/09/2027, thi thật tháng 10–11/2027.
  // 18–31/12/2026 là hai tuần khởi động để làm bài đầu vào; kế hoạch nghiêm chạy từ 01/01/2027.
  // (18/12 tối người học xin có IELTS ngay khi đợt Endava đang tạm ngưng IELTS nên khởi động sớm một ngày.)
  const IELTS_READY_DEFAULT = '2027-09-30';
  const IELTS_WARMUP = { start: '2026-12-18', end: '2026-12-31' };
  function ieltsReadyDate(set) {
    const s = String((set && set.ieltsReadyDate) || IELTS_READY_DEFAULT);
    return isDay(s) ? s : IELTS_READY_DEFAULT;
  }
  function ieltsInWarmup(today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    return !!k && k >= IELTS_WARMUP.start && k <= IELTS_WARMUP.end;
  }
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
  // "/" trong sách Cambridge thường chỉ thay một từ: "4/four sides" là "4 sides" hoặc "four sides". Web nhận cả cách đọc
  // theo từng từ lẫn cách tách cả cụm ("south east/SE" là "south east" hoặc "SE").
  // 23/12: "/" nằm trong ngoặc là các chữ thêm vào được, chọn một hoặc bỏ hết: "(get / wear) good shoes" nhận "get good shoes",
  // "wear good shoes", "good shoes". Mở ngoặc trước rồi mới tách "/", nếu không thì câu đúng cũng bị chấm sai.
  function ieltsOpenSlash(key) {
    let out = [String(key == null ? '' : key)];
    for (let i = 0; i < 3 && out.some(k => /\([^()]*\/[^()]*\)/.test(k)); i++) out = [].concat(...out.map(k => {
      const m = k.match(/\(([^()]*\/[^()]*)\)/);
      return m ? [''].concat(m[1].split('/')).map(v => k.replace(m[0], () => v.trim())) : [k];
    })).slice(0, 64);
    return out;
  }
  function ieltsKeyAlts(key) {
    return Array.from(new Set([].concat(...ieltsOpenSlash(key).map(ieltsSlashAlts))));
  }
  function ieltsSlashAlts(raw) {
    const alts = new Set(raw.split('/'));
    const toks = raw.trim().split(/\s+/);
    if (toks.length > 1 && toks.some(t => /[^/]\/[^/]/.test(t))) {
      let combos = [''];
      toks.forEach(t => {
        const opts = /[^/]\/[^/]/.test(t) ? t.split('/') : [t];
        combos = [].concat(...combos.map(c => opts.map(o => (c ? c + ' ' : '') + o))).slice(0, 32);
      });
      combos.forEach(c => alts.add(c));
    }
    return Array.from(alts);
  }
  function ieltsKeyVariants(key) {
    const out = new Set();
    ieltsKeyAlts(key).forEach(alt => {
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
  // Số viết tách nhóm khác sách vẫn là một số: 0208685114 với 0208 685 114, 1,200 với 1200. 23/12: giờ ghi "9:30", "9.30", "9.30pm",
  // "9:30 p.m." là một; đơn vị viết liền hay cách số ("29cm", "29 cm", "50 %") cũng là một
  function ieltsNumForm(s) {
    const d = s.replace(/[\s-]/g, '');
    if (/^\d{7,}$/.test(d)) return d;
    return s.replace(/\d{1,3}(?:,\d{3})+(?![\d,])/g, x => x.replace(/,/g, ''))
      .replace(/^(\d{1,2}):([0-5]\d)(?!\d)/, '$1.$2').replace(/(\d\s?[ap])\.\s?m\b/g, '$1m')
      .replace(/(\d)\s+(?=(?:[ap]m|km|cm|mm|m|kg|mg|g|ml|l|%)(?:$|\s))/g, '$1');
  }
  // 23/12: một ô chứa nhiều đáp án, sách ghi "C, E, F" hay "drugs, crops": thứ tự nào cũng được, nối bằng dấu phẩy, "and", "or", "&"
  // đều nhận, chữ cái viết liền "CEF" cũng nhận; thiếu hay thừa là sai. "1,200" (phẩy không có dấu cách) là một con số, không phải danh sách.
  function ieltsSameList(given, key) {
    if (!/,\s/.test(key)) return false;
    const cut = (s, comma) => s.split(new RegExp(comma + '|\\s+(?:and|or)\\s+|\\s*&\\s*')).map(x => x.trim()).filter(Boolean).sort();
    const want = cut(key, ',\\s+');
    if (want.length < 2) return false;
    const got = want.every(x => /^[a-z]$/.test(x)) ? given.replace(/\b(?:and|or)\b/g, '').replace(/[^a-z]/g, '').split('').sort()
      : cut(given, want.some(x => x.includes(',')) ? ',\\s+' : '\\s*,\\s*');
    return got.length === want.length && got.every((x, i) => x === want[i]);
  }
  // 23/12: cùng một đáp án, khác cách viết. Số ghi bằng chữ hay bằng số đều được (ielts.org), chính tả Anh hay Mỹ đều được (British Council),
  // thêm gạch nối, ký hiệu tiền, phần trăm, cách ghi ngày và giờ tròn. Chỉ nới cách viết: số ít số nhiều, thiếu chữ, thừa a/the vẫn là sai.
  const IELTS_NUM = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const IELTS_TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const IELTS_ORD = 'zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' ');
  const IELTS_SCALE = { hundred: 100, thousand: 1000, million: 1e6, billion: 1e9 };
  const IELTS_MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  // "twenty-one" → 21, "one hundred and fifty" → 150, "2 million" → 2000000, "twenty-first" → 21st. Số đứng rời nhau thì để rời: "four five" → "4 5"
  function ieltsNumWords(s) {
    const w = s.split(' ');
    const unit = x => { const i = IELTS_NUM.indexOf(x); return i > 0 ? i : 0; };
    const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
    const out = [];
    let i = 0;
    // một nhóm dưới 100 bắt đầu ở vị trí j: [giá trị, vị trí sau nó, có phải số thứ tự]
    const small = j => {
      const x = w[j] || '';
      const o = IELTS_ORD.indexOf(x);
      if (o > 0) return [o, j + 1, true];
      if (unit(x)) return [unit(x), j + 1, false];
      const t = IELTS_TENS.indexOf(x);
      if (t > 1) {
        const y = w[j + 1] || '', u = unit(y), oy = IELTS_ORD.indexOf(y);
        if (u && u < 10) return [t * 10 + u, j + 2, false];
        if (oy > 0 && oy < 10) return [t * 10 + oy, j + 2, true];
        return [t * 10, j + 1, false];
      }
      const to = IELTS_TENS.findIndex((v, k) => k > 1 && v.replace(/y$/, 'ieth') === x);
      return to > 1 ? [to * 10, j + 1, true] : null;
    };
    while (i < w.length) {
      if (w[i] === 'zero') { out.push('0'); i++; continue; }
      const digits = /^\d+(?:\.\d+)?$/.test(w[i]) && IELTS_SCALE[w[i + 1]];
      let one = digits ? [Number(w[i]), i + 1, false] : w[i] === 'a' && IELTS_SCALE[w[i + 1]] ? [1, i + 1, false] : small(i);
      if (!one) { out.push(w[i]); i++; continue; }
      let total = 0, cur = one[0], ord = one[2], j = one[1];
      while (!ord && IELTS_SCALE[w[j]]) {
        const sc = IELTS_SCALE[w[j]];
        if (sc === 100) cur *= 100; else { total += cur * sc; cur = 0; }
        j++;
        const nx = small(w[j] === 'and' ? j + 1 : j);
        if (!nx) continue;
        // "two thousand three hundred": nhóm sau phải nhỏ hơn bậc vừa đọc
        cur += nx[0]; j = nx[1]; ord = nx[2];
      }
      const v = Math.round((total + cur) * 1000) / 1000;
      out.push(ord ? nth(v) : String(v));
      i = j;
    }
    return out.join(' ');
  }
  // Chính tả Anh → Mỹ, chỉ các gốc từ có trong bảng: "advertize", "exercize" vẫn là sai chính tả
  const IELTS_US = [
    [/\b(col|fav|flav|neighb|lab|harb|hon|hum|rum|behavi|od|vap|parl|arm|endeav|savi|sav|tum|vig|cand|splend)our(?=(?:s|ed|ing|ful|fully|less|able|ably|ite|ites|al|er|ers|hood|hoods|y|ies)?\b)/g, '$1or'],
    [/\b(cent|theat|lit|fib|calib|somb|spect|lust|meag|sab|amphitheat)re(?=s?\b)/g, '$1er'],
    [/\b(kilo|centi|milli|nano)?metre(?=s?\b)/g, '$1meter'],
    [/\b((?:re|de|un|dis|over|im|mis|under)?(?:organ|real|recogn|emphas|special|general|final|minim|maxim|normal|util|standard|summar|priorit|modern|industrial|commercial|apolog|character|critic|civil|colon|computer|custom|digit|econom|energ|fertil|global|harmon|hospital|immun|legal|local|mechan|memor|mobil|monopol|neutral|optim|patron|personal|popular|privat|public|random|revolution|steril|subsid|symbol|sympath|synthes|terror|urban|vandal|victim|visual|vocal|author|categor|central|social|stabil|familiar|crystall|equal|ideal|initial|internal|international|liberal|moral|national|natural|oxid|pasteur|polar|rational|serial|western|capital|hypothes|scrutin|agon|item|penal|pressur|fossil|motor|metabol))is(?=(?:e|es|ed|er|ers|ing|ation|ations|ational|able)\b)/g, '$1iz'],
    [/\b(anal|paral|catal|breathal|dial)ys(?=(?:e|es|ed|er|ers|ing)\b)/g, '$1yz'],
    [/\b(travel|cancel|model|label|counsel|fuel|signal|channel|dial|level|marvel|total|tunnel|equal|pedal|rival|shovel|initial|panel)l(?=(?:ed|er|ers|ing|ings|or|ors|ous)\b)/g, '$1'],
    [/\b(catal|dial|anal|monol|travel)ogue(?=s?\b)/g, '$1og'],
    [/\b(def|off|lic|pret)ence(?=s?\b)/g, '$1ense'],
    [/\bpaed(?=iatric)/g, 'ped'], [/\banaesth/g, 'anesth'], [/\barchaeo/g, 'archeo'], [/\bencyclopaed/g, 'encycloped'], [/\bmediaeval/g, 'medieval'], [/\borthopaed/g, 'orthoped'],
    [/\boestrogen/g, 'estrogen'], [/\bfoetus/g, 'fetus'], [/\bdiarrhoea/g, 'diarrhea'], [/\banaemi/g, 'anemi'], [/\bleukaemi/g, 'leukemi'], [/\bhaemo/g, 'hemo'], [/\bmanoeuvre/g, 'maneuver'],
    [/\bgrey(?=(?:s|ish|ing|er)?\b)/g, 'gray'], [/\baluminium\b/g, 'aluminum'], [/\bplough/g, 'plow'], [/\bmould(?=(?:s|y|ed|ing|ings)?\b)/g, 'mold'], [/\bpyjamas\b/g, 'pajamas'], [/\bsceptic/g, 'skeptic'],
    [/\bsulph/g, 'sulf'], [/\bageing\b/g, 'aging'], [/\bartefact/g, 'artifact'], [/\bcosy\b/g, 'cozy'], [/\bmoustache/g, 'mustache'], [/\bprogramme(?=s?\b)/g, 'program'], [/\bjewellery\b/g, 'jewelry'],
    [/\bjewell(?=ers?\b)/g, 'jewel'], [/\bwoollen/g, 'woolen'], [/\benrol(?=(?:s|ment|ments)?\b)/g, 'enroll'], [/\bfulfil(?=(?:s|ment)?\b)/g, 'fulfill'], [/\binstalment/g, 'installment'], [/\bskilful/g, 'skillful'],
    [/\bjudgement/g, 'judgment'], [/\backnowledgement/g, 'acknowledgment'], [/\byoghurt/g, 'yogurt'], [/\bdoughnut/g, 'donut'], [/\blearnt\b/g, 'learned'], [/\bburnt\b/g, 'burned'], [/\bspoilt\b/g, 'spoiled'], [/\bdreamt\b/g, 'dreamed'],
    [/\bcheque(?=s?\b)/g, 'check'], [/\b(multi |single |two |three |2 |3 )?storey(?=s?\b)/g, '$1story'], [/\btyre(?=s?\b)/g, 'tire'], [/\bkerb(?=s?\b)/g, 'curb'], [/\bpractis(?=(?:e|es|ed|ing)\b)/g, 'practic'],
  ];
  // Các cặp mà chữ Mỹ cũng là một từ khác của người Anh: sách ghi "cheque" thì "check" là chính tả Mỹ, còn sách ghi "check" thì "cheque" là từ khác
  const IELTS_ONE_WAY = [[/\bcheques?\b/, /\bchecks?\b/], [/\bstoreys?\b/, /\bstor(?:y|ies)\b/], [/\btyres?\b/, /\btires?\b/], [/\bkerbs?\b/, /\bcurbs?\b/], [/\bpractises?\b/, /\bpractices?\b/], [/\bmetres?\b/, /(?:^|[a-z] )meters?\b/]];
  const IELTS_MONEY = { '$': 'dollars', '£': 'pounds', '€': 'euros' };
  function ieltsSpell(v) {
    let s = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—−]/g, '-')
      .replace(/\d{1,3}(?:,\d{3})+(?![\d,])/g, x => x.replace(/,/g, ''))
      .replace(/\b(co|re|pre|non|anti|semi|multi|e)-(?=[a-z])/g, '$1').replace(/\b(co|pre|non|anti|semi|multi) (?=[a-z])/g, '$1')
      .replace(/\bwell-being\b/g, 'wellbeing').replace(/\b(on|off)-line\b/g, '$1line').replace(/\bworld-wide\b/g, 'worldwide').replace(/\bby-product/g, 'byproduct')
      .replace(/(\d)\s*-\s*(?=\d)/g, '$1-').replace(/([a-z])-(?=[a-z\d])/g, '$1 ').replace(/(\d)-(?=[a-z])/g, '$1 ');
    s = ieltsNumWords(s);
    s = s.replace(/(\d)\s*(?:per ?cent\b|%)/g, '$1%')
      .replace(/([$£€])\s?(\d+(?:\.\d+)?)/g, (m, c, n) => n + ' ' + IELTS_MONEY[c]).replace(/\b(\d+)\.00(?!\d)/g, '$1').replace(/^(\d{1,2}):00(?!\d)/, '$1')
      .replace(/\b1 (dollar|pound|euro)\b/g, '1 $1s').replace(/\b(\d{1,2}) o'? ?clock\b/g, '$1');
    IELTS_US.forEach(r => { s = s.replace(r[0], r[1]); });
    // Ngày: "5th May", "May 5", "the 5th of May" là một; phải có cả số ngày và tên tháng thì mới xét
    const mon = m => IELTS_MON.findIndex(x => x === m || (m.length >= 3 && (x.slice(0, 3) === m || m === 'sept' && x === 'september')));
    const d = s.match(/^(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]{3,9})\.?(?:,? (\d{4}))?$/) || (s.match(/^([a-z]{3,9})\.? (?:the )?(\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/) || []).map((x, i, a) => a[[0, 2, 1, 3][i]]);
    if (d.length && mon(d[2]) >= 0 && Number(d[1]) >= 1 && Number(d[1]) <= 31) return Number(d[1]) + ' ' + IELTS_MON[mon(d[2])] + (d[3] ? ' ' + d[3] : '');
    return ieltsNumForm(s);
  }
  // g, v đều đã qua ieltsNorm
  function ieltsSameSpell(g, v) {
    if (/^[a-z]?$/.test(v) || IELTS_ONE_WAY.some(p => p[0].test(g) && !p[0].test(v) && p[1].test(ieltsNumWords(v)))) return false;
    const a = ieltsSpell(g), b = ieltsSpell(v);
    const each = x => x.split(/,\s+/).map(ieltsSpell).join(', ');
    if (a === b || ieltsSameList(each(g), each(v))) return true;
    // Đề in sẵn "£ ___", sách chỉ ghi số: người học chép thêm ký hiệu tiền vẫn là đúng. Ngược lại sách ghi "£45" mà chỉ ghi "45" là thiếu.
    return /^\d+(?:\.\d+)?$/.test(b) && /^[$£€]/.test(g) && ieltsSpell(g.replace(/^[$£€]\s?/, '')) === b;
  }
  // Không phân biệt hoa thường; gõ tắt T/F/NG, Y/N/NG chỉ được tính khi đáp án là TRUE/FALSE/NOT GIVEN/YES/NO
  // strict: không nới cách viết, dùng cho bài tập ngữ pháp (bộ chấm đó có luật nới riêng, và có câu hỏi đúng về gạch nối, số thứ tự)
  function ieltsAnswerOk(given, key, strict) {
    let g = ieltsNorm(given);
    if (!g) return false;
    const vs = ieltsKeyVariants(key);
    if (IELTS_SHORT[g] && vs.includes(IELTS_SHORT[g])) g = IELTS_SHORT[g];
    return vs.includes(g) || (/\d/.test(g) && vs.some(v => ieltsNumForm(v) === ieltsNumForm(g))) || vs.some(v => ieltsSameList(g, v)) || (!strict && vs.some(v => ieltsSameSpell(g, v)));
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
    // "IN EITHER ORDER": các câu liền nhau cùng ghi "B/D" (số chữ cái bằng số câu) thì mỗi chữ chỉ được tính một lần, ghi B cả hai câu là đúng một
    for (let i = 0; i < items.length;) {
      let j = i + 1;
      while (j < items.length && items[j].n === items[j - 1].n + 1 && items[j].key === items[i].key) j++;
      const letters = items[i].key.split('/').map(x => x.trim());
      // 22/12: đáp án là chữ cũng vậy ("schools / companies" cho hai câu liền nhau); có số thì thôi, "2/two" là hai cách ghi một đáp án
      // 23/12: hai nhóm liền nhau trùng đáp án (27–28 "D / E", 29–30 "D / E") thì xét từng nhóm một
      const size = letters.length;
      if (j - i > 1 && size > 1 && (j - i) % size === 0 && letters.every(x => x && !/\d/.test(x))) for (let g = i; g < j; g += size) {
        const seen = new Set();
        for (let q = g; q < g + size; q++) {
          if (!items[q].ok) continue;
          const hit = letters.findIndex(x => ieltsAnswerOk(items[q].given, x));
          if (hit < 0) continue;
          if (seen.has(hit)) items[q].ok = false;
          seen.add(hit);
        }
      }
      i = j;
    }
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
    // Đang đúng dạng thì giữ nguyên đối tượng: trang làm bài cầm nó suốt lượt làm, thay bằng bản sao thì giờ nộp và trang PDF ghi vào đó bị mất
    const active = a && typeof a === 'object' && IELTS_SKILLS[a.skill]
      ? (obj(a.answers) === a.answers ? a : Object.assign({}, a, { answers: {} }))
      : null;
    return {
      tests: obj(r.tests),
      attempts: Array.isArray(r.attempts) ? r.attempts.filter(x => x && x.id && IELTS_SKILLS[x.skill]) : [],
      review: obj(r.review),
      active,
      // Writing: { id, t, day, task 1|2, type, source 'ai'|'book', topic, prompt, chart, dataNote, answer, seconds, redoOf, result }
      writing: Array.isArray(r.writing) ? r.writing.filter(x => x && x.id && (Number(x.task) === 1 || Number(x.task) === 2)) : [],
      // Speaking: { id, t, day, part 1|2|3, source, topic, cue, parts: [{ question, transcript, seconds, speech, asr }], rec, redoOf, result }
      speaking: Array.isArray(r.speaking) ? r.speaking.filter(x => x && x.id && [1, 2, 3].includes(Number(x.part))) : [],
      wsReview: obj(r.wsReview),
      // Bài Writing đang viết dở (rời trang không mất) và bộ câu hỏi Speaking đang dùng (để luyện Part kế tiếp cùng chủ đề)
      wDraft: r.wDraft && typeof r.wDraft === 'object' && typeof r.wDraft.prompt === 'string' && (Number(r.wDraft.task) === 1 || Number(r.wDraft.task) === 2) ? r.wDraft : null,
      sSet: r.sSet && typeof r.sSet === 'object' && r.sSet.part1 && r.sSet.part2 && Array.isArray(r.sSet.part3) ? r.sSet : null,
      // Đợt B: cấu hình đề Cambridge trong thư viện (PDF, trang bắt đầu, audio từng Part) và các bài chiến thuật L/R đã đọc
      library: obj(r.library),
      wsExt: Array.isArray(r.wsExt) ? r.wsExt.filter(x => x && x.ref && x.name && x.wsPdf) : [],   // 22/12: đề Viết/Nói khai trong de.json (lần quét gần nhất)
      readStrategies: obj(r.readStrategies),
      // Đợt 2: lượt viết câu với cụm mới { id, t, day, phrase: { text, meaning_vi, example, src }, topic, texts: [], result, fixes, revealed },
      // hộp ôn câu viết lại (khóa 'c:<lượt>:<câu>' và 'e:<bài Writing>:<lỗi>') và lần luyện bài học trong sổ lỗi
      sentences: Array.isArray(r.sentences) ? r.sentences.filter(x => x && x.id && x.phrase && typeof x.phrase.text === 'string' && Array.isArray(x.texts)) : [],
      sentReview: obj(r.sentReview),
      errPractice: obj(r.errPractice),
      baiHoc: obj(r.baiHoc),   // 22/12: hộp ôn bài kỹ năng (data/ielts/bai-hoc) { [mã bài]: { box, due, day, last, n, ok, total, best } }
      // Đợt 4a: buổi nói nhiều Part { id, t, day, kind 'daily'|'mock', setId, topic, ids: [id bài từng Part theo thứ tự] }
      sMocks: Array.isArray(r.sMocks) ? r.sMocks.filter(x => x && x.id && Array.isArray(x.ids) && (x.kind === 'daily' || x.kind === 'mock')) : [],
      // Đợt 4b: bài nghe đã chia câu { [id]: clip }, hộp ôn 'd:<bài>:<câu>' / 'sh:<bài>:<câu>', nhật ký lượt nghe (400 lượt gần nhất)
      nghe: (() => { const o = {}; Object.values(obj(r.nghe)).forEach(c => { const n = ieltsNgheNormClip(c); if (n) o[n.id] = n; }); return o; })(),
      ngheReview: obj(r.ngheReview),
      ngheLog: Array.isArray(r.ngheLog) ? r.ngheLog.filter(x => x && x.clip && x.seg && IELTS_NGHE_MODES[x.mode]).slice(-400) : [],
      pronReview: obj(r.pronReview),   // Đợt 4c: hộp ôn phát âm 'p:<id>'
      // Đợt 5a: bộ bài đọc { [id]: { id, t, title, topic, paras: [{ l, s: [câu] }], words, gist, hunt } }, lượt luyện đọc,
      // hộp ôn 'g:<bộ>:<câu>' (ý chính) và 'h:<bộ>:<câu>' (săn paraphrase)
      // (bỏ bài có hình do web vẽ, diagram: từ 22/12 dạng điền sơ đồ chỉ làm với hình thật trong sách)
      rSets: (() => { const o = {}; Object.values(obj(r.rSets)).forEach(s => { if (s && s.id && !s.diagram && Array.isArray(s.paras) && Array.isArray(s.hunt) && Array.isArray(s.gist)) o[s.id] = s; }); return o; })(),
      rRuns: Array.isArray(r.rRuns) ? r.rRuns.filter(x => x && x.id && x.set && x.gist && x.hunt).slice(-300) : [],
      rReview: obj(r.rReview),
      // Đợt 5b: thi thử 4 kỹ năng { id, t, day, l, r, w1, w2, s } (id bài làm của từng phần, chưa làm là null)
      fullMocks: Array.isArray(r.fullMocks) ? r.fullMocks.filter(x => x && x.id && isDay(x.day)) : [],
      // Đợt 6a: buổi thi thử Listening → Reading → Writing đang làm hoặc chờ chấm (xem ieltsRTStart)
      fmRun: ieltsRTValid(r.fmRun) ? r.fmRun : null,
      // Đợt 6b: lộ trình sau mỗi lần thi thử đã áp dụng { id, fmId, fmDay, t, day, start, weeks 1|4, weekly, items, dropped, tasks: [{ id, wid, week, title, detail, href, minutes, replacesW, doneDay }] }
      roadmaps: Array.isArray(r.roadmaps) ? r.roadmaps.filter(ieltsRoadmapValid) : [],
      // Đợt 7: kệ sách trên máy { [đường dẫn PDF]: { page, day } } (trang đang đọc tới)
      shelf: obj(r.shelf),
      // 19/12: unit đã học trong sách { 'gfi:3': hộp ôn srsRecord + prev (hộp trước lượt chấm cuối, để bấm lại trong ngày) }
      units: obj(r.units),
      offDone: obj(r.offDone),
      // 20/12: đề tự soạn. Lượt làm { id, t, day, skill, set, part, mode, seconds, answers, raw, total, band, wrong: [{ n, type, given, key, pat }], redo: { [n]: { ok, day, n } } },
      // bài đang làm dở, hộp ôn câu sai 'lượt#câu', và sổ vá lỗi { [mẫu lỗi]: { seen: { [câu]: 1|0 }, rounds, stage, due, t } }
      ownRuns: Array.isArray(r.ownRuns) ? r.ownRuns.filter(x => x && x.id && x.set && IELTS_SKILLS[x.skill] && Array.isArray(x.wrong)).slice(-300) : [],
      ownDraft: r.ownDraft && typeof r.ownDraft === 'object' && r.ownDraft.set && IELTS_SKILLS[r.ownDraft.skill] ? Object.assign({}, r.ownDraft, { answers: obj(r.ownDraft.answers) }) : null,
      ownReview: obj(r.ownReview),
      fix: obj(r.fix),
      wGuide: r.wGuide && typeof r.wGuide === 'object' && typeof r.wGuide.prompt === 'string' ? r.wGuide : null,
      sOne: Array.isArray(r.sOne) ? r.sOne.filter(x => x && x.id && x.q && Array.isArray(x.tries)).slice(-120) : [],
      // Khổ luyện 20/12: nguồn đã lấy từ B2–C1 vào sổ { 'a:<bài L/R>' | 'o:<lượt đề tự soạn>' | 'r:<lượt luyện đọc>' | 'w:<bài>' | 's:<bài>': { t, n, tagged, album, err } }
      deWords: obj(r.deWords),
      // 22/12: bài tập trong sách và đề mẫu làm ngay tại bước học { 'og:9' | 'mau:<mã>': { [trang]: { t, v, day, ans, over, open, g, skip, ok, n, done, xp } } }
      exRuns: obj(r.exRuns),
      // 23/12: giờ học thật { [ngày]: { [kỹ năng]: giây } } và lượt học của từng bài (nhóm lessonRun*)
      studyTime: obj(r.studyTime),
      lessonRun: obj(r.lessonRun),
    };
  }
  // 22/12: vài đề sách chia câu khác 1–13/14–26/27–40 (ví dụ Passage 2 là 14–27). Đề đó mang secQ [[từ, đến], ...] đủ mọi phần,
  // nối nhau từ câu 1 tới câu cuối; khai sai hoặc trùng cách chia chuẩn thì trả null (dùng cách chia chuẩn).
  function ieltsSecQ(skill, raw) {
    const sd = IELTS_SKILLS[skill];
    if (!sd || !Array.isArray(raw) || raw.length !== sd.sections.length) return null;
    const q = raw.map(x => (Array.isArray(x) ? [Math.round(Number(x[0])), Math.round(Number(x[1]))] : [0, 0]));
    if (!q.every((x, i) => x[1] >= x[0] && x[0] === (i ? q[i - 1][1] + 1 : 1)) || q[q.length - 1][1] !== sd.questions) return null;
    return q.every((x, i) => x[0] === sd.sections[i][1] && x[1] === sd.sections[i][2]) ? null : q;
  }
  // Các phần [tên, câu đầu, câu cuối] của một đề, theo secQ nếu có
  function ieltsSecs(skill, secQ) {
    const sd = IELTS_SKILLS[skill] || IELTS_SKILLS.listening;
    const q = ieltsSecQ(skill, secQ);
    return q ? sd.sections.map((x, i) => [x[0], q[i][0], q[i][1]]) : sd.sections;
  }
  // secQ của một đề theo tên: Thư viện trước, rồi lượt đã làm của đề đó
  function ieltsSecQOf(ielts, skill, name) {
    const st = normalizeIelts(ielts);
    const canon = ieltsCanonTest(skill, name);
    const hit = x => x && x.skill === skill && x.secQ && ieltsCanonTest(skill, x.name) === canon;
    const x = Object.values(st.library).find(hit) || st.attempts.find(hit);
    return x ? ieltsSecQ(skill, x.secQ) : null;
  }
  // 23/12: câu mà bản in của đề bị mất (de.json missQ), theo tên đề. Web không hiện ô, không chấm và không tính các câu đó vào điểm.
  function ieltsMissQOf(ielts, skill, name) {
    const st = normalizeIelts(ielts);
    const canon = ieltsCanonTest(skill, name);
    const hit = x => x && x.skill === skill && x.missQ && ieltsCanonTest(skill, x.name) === canon;
    const x = Object.values(st.library).find(hit) || st.attempts.find(hit);
    return x ? ieltsQNums(x.missQ) : [];
  }
  // Thông số một lượt làm L/R: cả đề (40 câu) hoặc riêng 1 Part (8 phút, 10 câu) / 1 Passage (20 phút, 13–14 câu)
  // miss: câu bản in bị mất nằm trong phần này; questions không đếm các câu đó
  function ieltsSectionSpec(skill, sectionIdx, secQ, missQ) {
    const sd = IELTS_SKILLS[skill] || IELTS_SKILLS.listening;
    const secs = ieltsSecs(skill, secQ);
    const idx = (sectionIdx === null || sectionIdx === undefined || sectionIdx === '') ? -1 : Number(sectionIdx);
    if (Number.isInteger(idx) && idx >= 0 && idx < sd.sections.length) {
      const [label, from, to] = secs[idx];
      const miss = ieltsQNums(missQ).filter(n => n >= from && n <= to);
      return {
        section: idx,
        label,
        from,
        to,
        questions: to - from + 1 - miss.length,
        miss,
        minutes: skill === 'reading' ? 20 : 8,
        sections: [[label, from, to]],
        isPart: true,
      };
    }
    return {
      section: null,
      label: 'Cả đề (' + sd.questions + ' câu)',
      from: 1,
      to: sd.questions,
      questions: sd.questions - ieltsQNums(missQ).length,
      miss: ieltsQNums(missQ),
      minutes: sd.minutes,
      sections: secs,
      isPart: false,
    };
  }
  // 22/12: file nghe dài gồm nhiều Part (sách Plus 2: một file cho 6 đề) thì đề khai audioAt [[giây đầu, giây cuối], ...] theo Part.
  function ieltsAudioAt(raw) {
    if (!Array.isArray(raw) || !raw.length) return null;
    const out = [0, 1, 2, 3].map(i => {
      const x = raw[i], a = Array.isArray(x) ? Number(x[0]) : NaN, b = Array.isArray(x) ? Number(x[1]) : NaN;
      return a >= 0 && b > a && b < 86400 ? [Math.round(a * 10) / 10, Math.round(b * 10) / 10] : null;
    });
    return out.some(Boolean) ? out : null;
  }
  // Số phút cho một lượt làm. Part nghe trong file dài có khi hơn 8 phút (và cả đề hơn 30 phút) vì tính cả quãng nghỉ in trong băng:
  // lấy theo độ dài đoạn nghe cộng nửa phút, để đồng hồ không hết trước khi băng hết.
  // audioSec: tổng số giây các file nghe của phần đang làm (mỗi Part một file, trang làm bài đo lúc mở).
  // Cả đề có 2 phút soát sau khi hết băng như thi trên máy, làm riêng một Part thì 30 giây.
  function ieltsLimitMin(skill, section, audioAt, audioSec) {
    const spec = ieltsSectionSpec(skill, section);
    if (skill !== 'listening') return spec.minutes;
    const at = ieltsAudioAt(audioAt), segs = at && (spec.isPart ? [at[spec.section]] : at);
    const sec = segs ? (segs.some(x => !x) ? 0 : segs.reduce((s, x) => s + x[1] - x[0], 0)) : Number(audioSec) || 0;
    return sec > 0 && sec < (spec.isPart ? 900 : 7200) ? Math.max(spec.minutes, Math.ceil((sec + (spec.isPart ? 30 : 120)) / 30) / 2) : spec.minutes;
  }
  // Vị trí trong đoạn của Part: { pos, len, over } tính bằng giây; over khi đã nghe quá cuối đoạn, before khi đang ở trước đoạn
  function ieltsSegPos(seg, t) {
    if (!seg) return null;
    const len = seg[1] - seg[0], x = Number(t) - seg[0];
    return { pos: Math.max(0, Math.min(len, x || 0)), len, over: x >= len, before: x < -0.5 };
  }
  // ----- 22/12: câu làm sai hiện người nói nói gì, vì sao, và nghe lại đúng đoạn (js/cau-sai.js, server/cau-sai.js) -----
  // Mã lưu lời giải của một Part/Passage. part đếm từ 1.
  function ieltsWhyKey(skill, name, part) { return 'why#' + ieltsCanonTest(skill, name) + '#' + part; }
  const whyWord = w => String(w || '').toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9']+/g, '').replace(/^'+|'+$/g, '');
  const whyWords = t => String(t || '').replace(/[-–—/]/g, ' ').split(/\s+/).map(whyWord).filter(Boolean);
  // Dọn kết quả AI: chỉ giữ mã đã hỏi, mỗi mã một lời giải có câu trích và lý do (noLines: bài ngữ pháp, từ vựng có thể không có câu trích). hit không nằm trong câu trích thì bỏ (không tô bậy)
  function ieltsWhyClean(raw, ids, noLines) {
    const want = new Set((ids || []).map(String)), out = {};
    const tx = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '');
    (Array.isArray(raw) ? raw : []).forEach(x => {
      const id = x && x.id !== undefined ? String(x.id).trim() : '';
      if (!want.has(id) || out[id]) return;
      const lines = (Array.isArray(x.lines) ? x.lines : []).slice(0, 8).map(l => (typeof l === 'string' ? { who: '', t: tx(l, 700) } : { who: tx(l && l.who, 30), t: tx(l && l.t, 700) })).filter(l => l.t);
      const why = tx(x.why_vi, 700);
      if ((!lines.length && !noLines) || !why) return;
      const all = ' ' + whyWords(lines.map(l => l.t).join(' ')).join(' ') + ' ', hit = tx(x.hit, 300), hw = whyWords(hit).join(' ');
      out[id] = { q: tx(x.q, 600), set: /^\d{1,2}\s*[-–]\s*\d{1,2}$/.test(tx(x.set, 12)) ? tx(x.set, 12).replace(/\s*[-–]\s*/, '-') : '', page: Math.max(0, Math.round(Number(x.page)) || 0), todo: tx(x.todo, 300), opts: (Array.isArray(x.opts) ? x.opts : []).map(o => tx(o, 200)).filter(Boolean).slice(0, 12), para: tx(x.para, 12), lines, hit: hw && all.includes(' ' + hw + ' ') ? hit : '', vi: tx(x.vi, 500), why, you: tx(x.you_vi, 500) };
    });
    return out;
  }
  // Nguồn để giải thích câu sai của một Part/Passage trong đề ở Thư viện: trang câu hỏi, trang lời thoại, file nghe và đoạn của Part.
  // part đếm từ 1. Thiếu file đề thì null. from 0: file lời thoại gộp cả cuốn, server tự tìm khoảng trang của đề.
  function ieltsWhySrc(lib, skill, name, part) {
    const x = lib || {}, k = part - 1, own = (Array.isArray(x.secPdfs) ? x.secPdfs : [])[k] || '', pdf = own || x.pdf || '';
    if (!pdf) return null;
    const pg = own ? { page: Number((x.secPages || [])[k]) || 1, pageTo: 0 } : ieltsPartPages(x, skill, part);
    const aud = skill === 'listening' && Array.isArray(x.audio) ? x.audio[k] || x.audio.find(Boolean) || '' : '';
    const seg = aud ? (ieltsAudioAt(x.audioAt) || [])[k] || null : null, ts = skill === 'listening' ? x.transcriptPdf || '' : '', tp = ieltsPartTranscript(x, part);
    return { pdf, page: pg.page || 1, pageTo: pg.pageTo, testNum: x.testNum || ieltsTestNumOf(name) || 1, printTest: x.printTest || 0,
      src: ts ? [{ pdf: ts, from: tp.page, to: tp.pageTo }] : [], audio: aud ? { path: aud, from: seg ? seg[0] : 0, to: seg ? seg[1] : 0 } : null };
  }
  // Tách câu trích thành [trước, chỗ cần tô, sau], không phân biệt hoa thường, dấu câu và khoảng trắng. Không thấy thì null.
  function ieltsWhyHit(text, hit) {
    const t = String(text || ''), hw = whyWords(hit), at = [];
    if (!hw.length) return null;
    const re = /[^\s\-–—/]+/g;
    for (let m = re.exec(t); m; m = re.exec(t)) { const w = whyWord(m[0]); if (w) at.push([w, m.index, m.index + m[0].length]); }
    for (let i = 0; i + hw.length <= at.length; i++) if (hw.every((w, j) => at[i + j][0] === w)) {
      let b = at[i + hw.length - 1][2];
      while (/[.,;:!?'"”’)]/.test(t[b - 1])) b--;
      return [t.slice(0, at[i][1]), t.slice(at[i][1], b), t.slice(b)];
    }
    return null;
  }
  const WHY_NUM = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12', twenty: '20', thirty: '30', forty: '40', fifty: '50' };
  // Hai chữ coi là một khi khớp hẳn, cùng số (six = 6), hoặc máy nghe lệch một chữ cái ở từ từ 5 chữ trở lên
  function whySame(a, b) {
    if (a === b || (WHY_NUM[a] || a) === (WHY_NUM[b] || b)) return true;
    if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, miss = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++miss > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return miss + (a.length - i) + (b.length - j) <= 1;
  }
  // segs: [[giây đầu, giây cuối, chữ máy nghe ra]] của file nghe; quote: câu in trong lời thoại sách.
  // Dò chỗ khớp nhất (khớp từng đoạn, cho phép máy nghe sót hoặc nhầm vài chữ) → { from, to, score } giây, hoặc null khi không đủ chắc.
  function ieltsQuoteAt(segs, quote) {
    const q = whyWords(quote).slice(0, 160), w = whyTimed(segs);
    if (!q.length || !w.length) return null;
    let prev = new Array(w.length + 1).fill(null).map(() => ({ s: 0, m: 0, i: -1 })), best = { s: 0, m: 0, i: -1, j: -1 };
    for (let a = 0; a < q.length; a++) {
      const cur = [{ s: 0, m: 0, i: -1 }];
      for (let b = 0; b < w.length; b++) {
        const same = whySame(q[a], w[b][0]), dg = prev[b], up = prev[b + 1], lf = cur[b];
        let c = { s: 0, m: 0, i: -1 };
        const s1 = dg.s + (same ? 2 : -1), s2 = up.s - 1, s3 = lf.s - 1;
        if (s1 > 0 && s1 >= s2 && s1 >= s3) c = { s: s1, m: dg.m + (same ? 1 : 0), i: dg.i < 0 ? b : dg.i };
        else if (s2 > 0 && s2 >= s3) c = { s: s2, m: up.m, i: up.i };
        else if (s3 > 0) c = { s: s3, m: lf.m, i: lf.i };
        cur.push(c);
        if (same && c.s >= best.s) best = { s: c.s, m: c.m, i: c.i, j: b };   // bằng điểm thì lấy chỗ sau: đoạn mẫu đầu băng được đọc hai lần
      }
      prev = cur;
    }
    const score = best.m / q.length;
    if (best.j < 0 || best.i < 0 || score < (q.length <= 4 ? 0.75 : 0.5)) return null;
    return { from: Math.round(w[best.i][1] * 10) / 10, to: Math.round(w[best.j][2] * 10) / 10, score: Math.round(score * 100) / 100 };
  }
  // Chữ máy nghe ra → từng từ kèm giờ (chia đều trong dòng)
  function whyTimed(segs) {
    const w = [];
    (segs || []).forEach(x => { const ws = whyWords(x[2]), d = (x[1] - x[0]) / Math.max(1, ws.length); ws.forEach((v, i) => w.push([v, x[0] + d * i, x[0] + d * (i + 1)])); });
    return w;
  }
  const NUM_TENS = { twenty: 20, thirty: 30, forty: 40 }, NUM_TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  // Số câu (1–40) ở vị trí i, viết bằng chữ số hay bằng chữ ("twenty six"): [số, mấy từ] hoặc null
  function setNum(w, i) {
    const v = w[i] && w[i][0];
    if (!v) return null;
    if (/^\d{1,2}$/.test(v)) return Number(v) >= 1 && Number(v) <= 40 ? [Number(v), 1] : null;
    if (NUM_TENS[v]) { const u = w[i + 1] && Number(WHY_NUM[w[i + 1][0]]); return u >= 1 && u <= 9 ? [NUM_TENS[v] + u, 2] : [NUM_TENS[v], 1]; }
    const k = NUM_TEENS.indexOf(v);
    if (k >= 0) return [10 + k, 1];
    const o = Number(WHY_NUM[v]);
    return o >= 1 && o <= 9 ? [o, 1] : null;
  }
  // Ôn câu sai phần nghe: phát từ đầu nhóm câu chứa câu đó (câu 26 trong nhóm 21–26 thì từ lúc câu 21 bắt đầu), không phải từ đúng câu đó.
  // Băng đọc "Now listen and answer questions 21 to 26" trước mỗi nhóm, nên lấy giờ ngay sau lời dẫn. Trả { a, b, from, to } (to null khi
  // máy chưa nghe tới cuối nhóm), hoặc null khi băng không có lời dẫn hay chưa nghe tới.
  function ieltsSetAt(segs, n) {
    const w = whyTimed(segs);
    let hit = null;
    for (let i = 0; i < w.length; i++) {
      if (!/^questions?$/.test(w[i][0])) continue;
      const x = setNum(w, i + 1);
      if (!x) continue;
      let j = i + 1 + x[1];
      if (w[j] && /^(to|and|through|until)$/.test(w[j][0])) j++;
      const y = setNum(w, j), b = y && y[0] > x[0] ? y[0] : x[0], end = y && y[0] > x[0] ? j + y[1] - 1 : i + x[1];
      const before = w.slice(Math.max(0, i - 4), i).map(v => v[0]);
      if (before.includes('answer') && x[0] <= n && n <= b) hit = { a: x[0], b, from: Math.round(w[end][2] * 10) / 10, to: null, at: end };
      // "…have some time to look at questions 27 to 30": nhóm trước đã hết
      else if (hit && hit.to === null && before.includes('look') && w[i][1] > hit.from) hit.to = whyEnd(segs, w[i][1]);
    }
    if (!hit) return null;
    if (hit.to === null) { const e = w.findIndex((v, i) => i > hit.at && v[0] === 'end' && w[i + 1] && w[i + 1][0] === 'of' && w[i + 2] && /^(part|section)$/.test(w[i + 2][0])); if (e > 0) hit.to = whyEnd(segs, w[e][1]); }
    return { a: hit.a, b: hit.b, from: hit.from, to: hit.to };
  }
  // Lời dẫn hay bị ngắt làm mấy dòng ("Before you hear the rest…, you have / some time to look at…"): lùi về đầu câu dẫn
  function whyEnd(segs, t) {
    let i = segs.findIndex(x => x[1] >= t);
    while (i > 0 && t - segs[i - 1][0] < 14 && !/[.?!]["”’']?$/.test(segs[i - 1][2])) i--;
    return i < 0 ? null : segs[i][0];
  }
  // Lời thoại máy nghe ra, gộp các mẩu ngắn thành từng câu: [[giây đầu, giây cuối, câu]]
  function ieltsSegLines(segs) {
    const out = [];
    let cur = null;
    (segs || []).forEach(x => {
      if (cur && x[0] - cur[1] < 2.5) { cur[1] = x[1]; cur[2] += ' ' + x[2]; } else { if (cur) out.push(cur); cur = x.slice(0, 3); }
      // Câu quá dài thì ngắt ở dấu phẩy, hết cách mới ngắt giữa chừng
      if (/[.?!]["”’']?$/.test(cur[2]) || (cur[2].length > 160 && /[,;:]$/.test(cur[2])) || cur[2].length > 420) { out.push(cur); cur = null; }
    });
    if (cur) out.push(cur);
    return out;
  }
  // Đề tự soạn: dòng thoại đầu tiên của nhóm câu (ngay sau chỗ chứa đáp án của nhóm trước), để ôn câu sai nghe từ đầu nhóm
  function ieltsOwnGroupFrom(part, g) {
    const k = part.groups.indexOf(g), ev = x => [].concat(...x.qs.map(q => q.ev || []));
    const prev = [].concat(...part.groups.slice(0, Math.max(0, k)).map(ev)), own = ev(g), first = own.length ? Math.min(...own) : 0;
    const last = prev.length ? Math.max(...prev) + 1 : 0;
    return Math.max(0, Math.min(first, last));
  }
  // Đoạn cần phát cho một câu: ca là cả lời trích (có câu dẫn vào), dich là đúng câu chứa đáp án. Thêm chút đệm để không cụt chữ.
  function ieltsWhyClip(segs, item) {
    if (!item) return null;
    const end = (segs || []).length ? segs[segs.length - 1][1] : 0, pad = (r, a, b) => r && [Math.max(0, Math.round((r.from - a) * 10) / 10), Math.min(end, Math.round((r.to + b) * 10) / 10)];
    const all = ieltsQuoteAt(segs, item.lines.map(l => l.t).join(' '));
    if (!all) return null;
    const near = segs.filter(x => x[1] >= all.from - 3 && x[0] <= all.to + 3), line = item.lines.find(l => ieltsWhyHit(l.t, item.hit));
    const sent = line ? (line.t.match(/[^.!?]+[.!?]*/g) || [line.t]).find(t => ieltsWhyHit(t, item.hit)) || line.t : '';
    const one = sent ? ieltsQuoteAt(near, sent) : null;
    return { ca: pad(all, 1.2, 1), dich: one && (one.to - one.from) < (all.to - all.from) * 0.8 ? pad(one, 0.6, 0.6) : null };
  }
  // ----- 23/12: bài Nói nghe lại đúng câu mình đã nói; câu viết sai chỉ ra khác câu đúng ở chữ nào -----
  // Đoạn trích nằm ở câu trả lời nào của bài Speaking → { i, sentence } (câu chứa nó, tối đa 28 chữ). Không thấy trong bản chữ thì null,
  // riêng bài một câu trả lời (Part 2) thì vẫn trỏ về bản ghi duy nhất.
  function ieltsSpokenWhere(attempt, quote, i) {
    const flat = x => String(x || '').replace(/\s+/g, ' ').trim(), q = flat(quote);
    const parts = (attempt && Array.isArray(attempt.parts) ? attempt.parts : []).map(p => flat(p && p.transcript));
    if (!q || !parts.length) return null;
    const has = t => t !== undefined && t.toLowerCase().includes(q.toLowerCase());
    const at = Number.isInteger(i) && has(parts[i]) ? i : parts.findIndex(has);
    if (at < 0) return parts.length === 1 ? { i: 0, sentence: q } : null;
    return { i: at, sentence: ieltsClipAround(ieltsSentenceOf(parts[at], q), q, 28) };
  }
  // Mốc từng từ của Whisper ({ w, start, end } mili giây) → [[giây đầu, giây cuối, chữ], …] cho ieltsQuoteAt
  function ieltsSpokenSegs(words) {
    return (Array.isArray(words) ? words : []).filter(x => x && x.w && Number(x.end) >= Number(x.start)).map(x => [Number(x.start) / 1000, Number(x.end) / 1000, String(x.w)]);
  }
  // Khớp cả bản chữ của một câu trả lời với các từ máy nghe được (đi hết cả hai, cho phép nghe nhầm, sót, thừa chữ)
  // → { words, at: [giây đầu, giây cuối] | null của từng chữ }, hoặc null khi hai bên khác nhau quá nhiều.
  function ieltsSpokenAlign(segs, transcript) {
    const T = whyWords(transcript).slice(0, 700), W = [];
    (segs || []).forEach(x => { const ws = whyWords(x[2]), d = (x[1] - x[0]) / Math.max(1, ws.length); ws.forEach((v, i) => W.push([v, x[0] + d * i, x[0] + d * (i + 1)])); });
    const n = T.length, m = W.length;
    if (!n || !m) return null;
    const f = Array.from({ length: n + 1 }, (_, i) => { const r = new Int32Array(m + 1); r[0] = -i; return r; });
    for (let j = 1; j <= m; j++) f[0][j] = -j;
    const same = (i, j) => whySame(T[i - 1], W[j - 1][0]);
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) f[i][j] = Math.max(f[i - 1][j - 1] + (same(i, j) ? 2 : -1), f[i - 1][j] - 1, f[i][j - 1] - 1);
    const at = new Array(n).fill(null);
    let hit = 0;
    for (let i = n, j = m; i > 0 && j > 0;) {
      const ok = same(i, j);
      if (f[i][j] === f[i - 1][j - 1] + (ok ? 2 : -1)) { at[i - 1] = [W[j - 1][1], W[j - 1][2]]; if (ok) hit++; i--; j--; } else if (f[i][j] === f[i - 1][j] - 1) i--; else j--;
    }
    return hit / n >= 0.4 ? { words: T, at } : null;
  }
  // Đoạn [từ, đến] giây để phát lại một câu đã nói: lấy mốc của cả câu, câu dài bất thường thì chỉ lấy quanh đoạn trích.
  // Đoạn trích không có trong bản chữ (AI chép lệch) thì dò thẳng trong lời máy nghe, từ 3 chữ trở lên. Không chắc thì null để phát cả bản ghi.
  function ieltsSpokenClip(segs, transcript, sentence, quote, align) {
    const pad = (x, y) => [Math.max(0, Math.round((x - 0.4) * 10) / 10), Math.round((y + 0.4) * 10) / 10];
    const al = align === undefined ? ieltsSpokenAlign(segs, transcript) : align;
    const find = ws => { if (al && ws.length) for (let i = 0; i + ws.length <= al.words.length; i++) if (ws.every((w, k) => al.words[i + k] === w)) return [i, i + ws.length - 1]; return null; };
    const time = r => {
      if (!r) return null;
      const got = al.at.slice(r[0], r[1] + 1).filter(Boolean);
      return got.length && got[got.length - 1][1] - got[0][0] <= Math.max(6, (r[1] - r[0] + 1) * 1.5) ? pad(got[0][0], got[got.length - 1][1]) : null;
    };
    const s = find(whyWords(String(sentence || '').replace(/…/g, ' '))), q = find(whyWords(quote));
    if (s || q) return time(s) || time(q && [Math.max(0, q[0] - 3), Math.min(al.words.length - 1, q[1] + 3)]) || time(q);
    const n = whyWords(quote).length, x = n >= 3 ? ieltsQuoteAt(segs, quote) : null;
    return x && x.to - x.from <= Math.max(6, n * 1.5) ? pad(x.from, x.to) : null;
  }
  const ieltsSpokenKey = (i, quote) => i + '|' + whyWords(quote).join(' ').slice(0, 120);
  // Mọi câu mà trang kết quả cho nghe lại trong câu trả lời thứ i (lỗi phải sửa, lỗi khác, câu nâng cấp): dò một lượt → { khóa: [từ, đến] | 0 }
  function ieltsSpokenClips(attempt, i, segs) {
    const r = (attempt && attempt.result) || {}, out = {}, p = attempt && Array.isArray(attempt.parts) ? attempt.parts[i] : null, tr = (p && p.transcript) || '', al = ieltsSpokenAlign(segs, tr);
    [].concat(r.must_fix || [], r.issues || [], r.upgrades || [], r.upgrade || []).forEach(x => {
      const quote = x && (x.quote || x.from), at = ieltsSpokenWhere(attempt, quote, x && x.i);
      if (at && at.i === i) out[ieltsSpokenKey(i, quote)] = ieltsSpokenClip(segs, tr, at.sentence, quote, al) || 0;
    });
    return out;
  }
  function ieltsSpokenSave(ielts, id, clips) {
    const a = ieltsWSFind(ielts, 'speaking', id);
    return a ? ieltsWSUpdate(ielts, 'speaking', id, { selfClips: Object.assign({}, a.selfClips, clips) }) : normalizeIelts(ielts);
  }
  // So câu người học viết với (các) câu đúng → { right, mine: [{ w, x }], fix: [{ w, x }] }, x là chữ khác nhau.
  // Lấy câu đúng gần nhất. Dấu câu và 's tính là khác (có bài luyện về dấu câu), chữ hoa và dấu chấm cuối câu thì không.
  function ieltsFixDiff(mine, rights) {
    const cut = t => String(t || '').replace(/[\u2018\u2019]/g, "'").split(/\s+/).filter(Boolean);
    const key = ws => ws.map((w, k) => (k === ws.length - 1 ? w.replace(/[.!?]+$/, '') : w).toLowerCase());
    const A = cut(mine), ka = key(A);
    let best = null;
    (Array.isArray(rights) ? rights : [rights]).filter(Boolean).forEach(right => {
      const B = cut(right), kb = key(B), n = A.length, m = B.length;
      const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = ka[i] === kb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      const miss = n + m - 2 * dp[0][0];
      if (best && best.miss <= miss) return;
      const a = A.map(w => ({ w, x: true })), b = B.map(w => ({ w, x: true }));
      for (let i = 0, j = 0; i < n && j < m;) {
        if (ka[i] === kb[j]) { a[i++].x = false; b[j++].x = false; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
      }
      best = { miss, right: String(right), mine: a, fix: b };
    });
    return best ? { right: best.right, mine: best.mine, fix: best.fix } : null;
  }
  // Vì sao đáp án phát âm là vậy. items: cả kho, để chỉ ra cặp danh từ/động từ cùng chữ (a REcord, to reCORD).
  function ieltsPronWhy(it, items) {
    if (!it) return '';
    if (it.kind === 'pair') return String(it.note_vi || '');
    if (it.kind === 's' || it.kind === 'ed') return 'Âm cuối của từ gốc là /' + it.last + '/ nên đuôi đọc ' + ((IELTS_PRON_ENDINGS[it.kind].find(x => x[0] === it.ans) || [])[1] || '') + '.';
    const show = x => x.syl.map((s, k) => (k === x.st ? s.toUpperCase() : s)).join('·');
    const mate = (items || []).find(x => x && x.kind === 'stress' && x.w === it.w && x.id !== it.id && x.pos !== it.pos);
    return 'Trong phiên âm ' + it.ipa + ', dấu ˈ đứng ngay trước âm tiết được nhấn.' + (mate ? ' Cùng chữ này: ' + [it, mate].sort((a, b) => a.st - b.st).map(x => x.pos + ' đọc ' + show(x)).join(', ') + '.' : '');
  }

  // Đợt 6.0: cuốn Cambridge nào dùng vào việc gì. Thi thử dùng sách 15 trở lên (gần đề thật nhất), 10–14 để luyện theo
  // dạng câu, dưới 10 không đưa vào kế hoạch. Số sách đọc từ tên thư mục/tên đề: "Cambridge IELTS 18", "Cam18", "IELTS 18 Test 1".
  const IELTS_FM_MIN_BOOK = 15;
  const IELTS_PLAN_MIN_BOOK = 10;
  function ieltsBookNum() {
    for (let i = 0; i < arguments.length; i++) {
      const m = String(arguments[i] || '').match(/(?:cambridge|cam|ielts)[^0-9a-z]{0,3}(?:ielts|academic)?[^0-9a-z]{0,3}0?(\d{1,2})(?!\d)/i);
      if (m) { const n = Number(m[1]); if (n >= 1 && n <= 30) return n; }
    }
    return null;
  }
  // 'mock' | 'practice' | 'old' | 'unknown' (không đọc được số sách)
  function ieltsBookUse(num) {
    const n = Number(num);
    if (num === null || num === undefined || num === '' || !Number.isFinite(n)) return 'unknown';
    return n >= IELTS_FM_MIN_BOOK ? 'mock' : n >= IELTS_PLAN_MIN_BOOK ? 'practice' : 'old';
  }
  // Cambridge 1–9: đề cũ, chỉ nằm trong Kho đề để làm thêm, không vào kế hoạch, hạn mức tuần hay thi thử. Khai được trong de.json.
  function ieltsIsOldTest(name) { const n = ieltsBookNum(name); return !!n && ieltsBookUse(n) === 'old'; }
  // Lưu hoặc xóa cấu hình đề Cambridge (file PDF, trang, danh sách audio 4 Part) theo testId
  function ieltsSaveLibraryItem(ielts, testId, cfg) {
    const st = normalizeIelts(ielts);
    const id = String(testId || '').trim();
    if (!id || !cfg || typeof cfg !== 'object') return st;
    const skill = IELTS_SKILLS[cfg.skill] ? cfg.skill : 'listening';
    const page = Math.max(1, Math.min(999, Math.round(Number(cfg.page) || 1)));
    const rawAudio = Array.isArray(cfg.audio) ? cfg.audio : [];
    const audio = [0, 1, 2, 3].map(i => String(rawAudio[i] || '').trim());
    const entry = {
      id,
      skill,
      name: String(cfg.name || '').trim() || id,
      book: String(cfg.book || '').trim(),
      testNum: Math.max(1, Math.min(12, Math.round(Number(cfg.testNum) || 1))),
      pdf: String(cfg.pdf || '').trim(),
      page,
      audio,
      updatedAt: Number(cfg.updatedAt) || Date.now(),
    };
    // Đợt 7: file đáp án, trang đáp án, đề Writing/Speaking, transcript, bài mẫu đi kèm (web tự nhận hoặc giữ từ cấu hình cũ)
    // keyClear: người học bỏ chọn file đáp án trong form thì không giữ file và trang đáp án cũ
    const old = cfg.keyClear ? Object.assign({}, st.library[id] || {}, { keyPdf: '', keyPage: 0 }) : (st.library[id] || {});
    ['keyPdf', 'wsPdf', 'transcriptPdf', 'samplePdf'].forEach(k => { const v = String(cfg[k] || old[k] || '').trim(); if (v) entry[k] = v; });
    const kp = entry.keyPdf ? Math.round(Number(cfg.keyPage || old.keyPage) || 0) : 0;
    if (kp >= 1 && kp <= 999) entry.keyPage = kp;
    const pt = Math.round(Number(cfg.printTest || old.printTest) || 0);
    if (pt >= 1 && pt <= 20) entry.printTest = pt;
    if (skill === old.skill && entry.pdf === old.pdf) ['secPages', 'skipSecs', 'secPdfs', 'secQ', 'missQ', 'level'].forEach(k => { if (old[k]) entry[k] = old[k]; });
    if (old.audioAt && JSON.stringify(old.audio) === JSON.stringify(audio)) entry.audioAt = old.audioAt;
    if (old.noKey && !entry.keyPdf) entry.noKey = true;
    if (old.selfKey && !entry.keyPdf) { entry.selfKey = true; if (old.selfDoubt) entry.selfDoubt = old.selfDoubt; }
    if (cfg.auto === true) entry.auto = true;   // web tự tạo từ tên file; người học sửa tay thì bỏ cờ này
    return Object.assign({}, st, { library: Object.assign({}, st.library, { [id]: entry }) });
  }
  function ieltsDeleteLibraryItem(ielts, testId) {
    const st = normalizeIelts(ielts);
    const id = String(testId || '').trim();
    if (!id || !st.library[id]) return st;
    const nextLib = Object.assign({}, st.library);
    delete nextLib[id];
    return Object.assign({}, st, { library: nextLib });
  }
  // Đợt 7: đánh dấu đã làm một đề mẫu chính thức (khóa là đường dẫn file); bấm lại thì bỏ
  // dupRels: đường dẫn các bản trùng của cùng đề mẫu; đã đánh dấu ở bản nào thì bấm lại là bỏ hết
  function ieltsToggleOfficialDone(ielts, rel, today, dupRels) {
    const st = normalizeIelts(ielts);
    const r = String(rel || '').trim();
    if (!r) return st;
    const next = Object.assign({}, st.offDone);
    const all = [r].concat((Array.isArray(dupRels) ? dupRels : []).map(String).filter(Boolean));
    if (all.some(x => next[x])) all.forEach(x => { delete next[x]; });
    else next[r] = isDay(today) ? today : dayKey();
    return Object.assign({}, st, { offDone: next });
  }
  // Đường dẫn các file trùng một file đã gặp trước đó trong danh sách sách (theo fp của lần quét), để danh sách nghe khỏi lặp
  function ieltsDupRels(books) {
    const seen = new Set(), dup = new Set();
    (Array.isArray(books) ? books : []).forEach(b => [].concat(b.pdfs || [], b.audios || []).forEach(f => {
      if (!f || !f.fp) return;
      if (seen.has(f.fp)) dup.add(f.rel); else seen.add(f.fp);
    }));
    // 23/12: bản m4a có bản mp3 đổi ra nằm cạnh (Whisper không đọc được m4a) thì chỉ giữ mp3: đề khai mp3, để m4a hiện ra là nghe trước được đề
    (Array.isArray(books) ? books : []).forEach(b => {
      const mp3 = new Set((b.audios || []).map(f => String((f && f.rel) || '').toLowerCase()).filter(r => r.endsWith('.mp3')));
      (b.audios || []).forEach(f => { const r = String((f && f.rel) || ''); if (/\.m4a$/i.test(r) && mp3.has(r.toLowerCase().replace(/m4a$/, 'mp3'))) dup.add(r); });
    });
    return dup;
  }
  // Tên hiện cho file nghe của một thư mục sách: tên bị trùng ("Test 01 Part 1.mp3" có ở cả năm cuốn Vol) thì ghi kèm thư mục con
  function ieltsAudioLabels(audios) {
    const list = (Array.isArray(audios) ? audios : []).map(a => String((a && a.rel) || (a && a.name) || '').split('/').slice(a && a.rel ? 1 : 0));
    const count = {}, last = s => s[s.length - 1] || '';
    list.forEach(s => { const n = last(s).toLowerCase(); count[n] = (count[n] || 0) + 1; });
    let k = 0;   // bỏ các thư mục chung của mọi file
    while (list.length && list.every(s => s.length > k + 1 && s[k] === list[0][k])) k++;
    return list.map(s => (count[last(s).toLowerCase()] > 1 ? s.slice(k).join(' / ') : last(s)));
  }
  // File nghe là audio đề mẫu chính thức của bài chiến thuật nào (để Nghe chép gợi ý làm đề mẫu trước); không phải thì ''
  function ieltsOfficialAudioSid(samples, rel) {
    const r = String(rel || '');
    const map = (samples && samples.strategy) || {};
    return Object.keys(map).find(sid => map[sid].some(x => x.kind === 'audio' && (x.rel === r || (x.dupRels || []).includes(r)))) || '';
  }
  // Số đề mẫu (chỉ tính file đề, không tính audio, đáp án, transcript) và số đã làm của một bài chiến thuật
  // Đã làm đề mẫu này chưa, kể cả khi đánh dấu ở bản trùng (cùng file ở thư mục khác)
  function ieltsOfficialIsDone(ielts, item) {
    const d = (ielts && ielts.offDone) || {};
    return !!(item && (d[item.rel] || (item.dupRels || []).some(r => d[r])));
  }
  function ieltsOfficialProgress(ielts, items) {
    const st = normalizeIelts(ielts);
    const tasks = (Array.isArray(items) ? items : []).filter(x => x && x.kind === 'task');
    return { total: tasks.length, done: tasks.filter(x => ieltsOfficialIsDone(st, x)).length };
  }
  function ieltsToggleStrategyRead(ielts, stratId, today) {
    const st = normalizeIelts(ielts);
    const id = String(stratId || '').trim();
    if (!id) return st;
    const next = Object.assign({}, st.readStrategies);
    if (next[id]) delete next[id];
    else next[id] = today || dayKey();
    return Object.assign({}, st, { readStrategies: next });
  }
  // Tự đoán file nghe cho 4 Part (hoặc 1 file nghe trọn đề) của một Test trong cuốn Cambridge
  function ieltsGuessAudio(audioFiles, testNum) {
    const list = (Array.isArray(audioFiles) ? audioFiles : [])
      .map(x => (typeof x === 'string' ? { rel: x, name: x.split('/').pop() } : x))
      .filter(x => x && x.rel);
    const tn = Math.max(1, Math.min(12, Math.round(Number(testNum) || 1)));
    const empty = { parts: ['', '', '', ''], full: '' };
    if (!list.length) return empty;
    const hay = x => String(x.rel || x.name || '').toLowerCase();
    const hasTestNum = (s, n) => new RegExp('(?:^|[^a-z0-9])(?:test|t|cd)[\\s._-]*0?' + n + '(?:[^0-9]|$)', 'i').test(s)
      || new RegExp('(?:^|[^0-9])0?' + n + '[\\s._-]+0?[1-4](?:[^0-9]|$)').test(s);
    const partOf = s => {
      const m1 = s.match(/(?:^|[^a-z0-9])(?:part|section|sec|p|s|track)[\s._-]*0?([1-4])(?:[^0-9]|$)/i);
      if (m1) return Number(m1[1]);
      const m2 = s.match(new RegExp('(?:^|[^0-9])0?' + tn + '[\\s._-]+0?([1-4])(?:[^0-9]|$)'));
      if (m2) return Number(m2[1]);
      return 0;
    };
    const matched = list.filter(x => hasTestNum(hay(x), tn));
    if (matched.length === 1 && !partOf(hay(matched[0]))) {
      return { parts: [matched[0].rel, '', '', ''], full: matched[0].rel };
    }
    if (matched.length >= 1) {
      const parts = ['', '', '', ''];
      let placed = 0;
      matched.forEach(x => {
        const p = partOf(hay(x));
        if (p >= 1 && p <= 4 && !parts[p - 1]) { parts[p - 1] = x.rel; placed++; }
      });
      if (placed === 0 && matched.length === 4) {
        return { parts: matched.map(x => x.rel), full: '' };
      }
      if (placed > 0) return { parts, full: '' };
      return { parts: [matched[0].rel, matched[1] ? matched[1].rel : '', matched[2] ? matched[2].rel : '', matched[3] ? matched[3].rel : ''], full: matched.length === 1 ? matched[0].rel : '' };
    }
    // Không có số test trong tên file: nếu có đúng 4 file (1 test) hoặc 16 file (4 test × 4 part), chia theo khối 4
    if (list.length === 4 && tn === 1) return { parts: list.map(x => x.rel), full: '' };
    if (list.length >= tn * 4 && list.length <= 24 && list.length % 4 === 0) {
      const start = (tn - 1) * 4;
      return { parts: list.slice(start, start + 4).map(x => x.rel), full: '' };
    }
    return empty;
  }

  // ===== Đợt 7 (18/12/2026): dùng đề và sách đã có trên máy, không làm trùng =====
  // Số Test trong tên đề: "Cambridge 14 Test 2", "Cam14 T2". Chữ t giữa từ (Academic) không tính.
  function ieltsTestNumOf(name) {
    const m = String(name || '').match(/(?:^|[^a-z0-9])(?:test|t)[\s._-]*0?(\d{1,2})(?!\d)/i);
    return m ? Number(m[1]) : null;
  }
  // Khóa chuẩn của một đề: cùng kỹ năng, cùng quyển, cùng Test là một đề dù lưu tên khác nhau
  // ("Cambridge 14 Test 1" và "Cambridge 14 Academic Test 1"). Đề không phải Cambridge giữ testId cũ.
  function ieltsCanonTest(skill, name) {
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const b = ieltsBookNum(name), n = ieltsTestNumOf(name);
    return b && n ? sk + ':cam' + b + '-t' + n : ieltsTestId(sk, name);
  }
  // Lỗi đã biết trong bản đáp án của quyển, ghi trong file ghi chú nguồn, mỗi lỗi một dòng:
  // "Lưu ý đáp án Test 3 Reading: <nội dung>". Màn chấm của đúng Test và kỹ năng đó hiện nội dung này.
  function ieltsKeyNotes(note, testNum, skill) {
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const n = Number(testNum) || 0;
    const out = [];
    String(note || '').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*l[ưu]u\s*[ýy]\s*(?:đáp|dap)\s*án?\s*test\s*0?(\d{1,2})\s*(listening|reading)\s*:\s*(.+)$/i)
        || line.match(/^\s*luu\s*y\s*dap\s*an\s*test\s*0?(\d{1,2})\s*(listening|reading)\s*:\s*(.+)$/i);
      if (m && Number(m[1]) === n && m[2].toLowerCase() === sk) out.push(m[3].trim().slice(0, 400));
    });
    return out;
  }
  // 23/12: "keyNotes" khai ngay ở đề trong de*.json (bộ không có file ghi chú nguồn): câu nào web chấm khác bản in và vì sao
  function ieltsManifestKeyNotes(books, skill, name) {
    const canon = ieltsCanonTest(skill, name), out = [];
    (Array.isArray(books) ? books : []).forEach(b => {
      const tests = b && b.manifest && b.manifest.tests;
      (Array.isArray(tests) ? tests : []).forEach(t => {
        if (!t || t.skill !== skill || !Array.isArray(t.keyNotes)) return;
        if (ieltsCanonTest(skill, String(t.name || '').replace(/\s+/g, ' ').trim().slice(0, 80)) !== canon) return;
        t.keyNotes.forEach(x => { const s = typeof x === 'string' ? x.trim().slice(0, 400) : ''; if (s) out.push(s); });
      });
    });
    return out;
  }
  // Làm riêng một phần thì chỉ hiện ghi chú của câu trong phần đó ("Câu 33: ...", "Câu 23–24: ...", "Câu 18, 23: ..."), khỏi lộ đáp án
  // của phần chưa làm. Ghi chú không mở đầu bằng số câu nói về cả đề nên luôn hiện. section trống: làm cả đề, hiện hết.
  function ieltsNotesOfPart(notes, skill, section, secQ) {
    const list = Array.isArray(notes) ? notes : [];
    const r = section === null || section === undefined || section === '' ? null : ieltsSecs(skill, secQ)[Number(section)];
    if (!r) return list;
    return list.filter(x => {
      const m = /^\s*câu\s+(\d[\d\s,–—-]*)/i.exec(String(x)), n = m ? (m[1].match(/\d+/g) || []).map(Number) : [];
      return !n.length || (Math.min(...n) <= r[2] && Math.max(...n) >= r[1]);
    });
  }
  // Ghi chú nguồn của thư mục ("Nguon va huong dan.txt"): "Test 1 • Đáp án Listening trang 1, Reading trang 2."
  function ieltsKeyPages(note) {
    const out = {};
    String(note || '').split(/\r?\n/).forEach(line => {
      const m = line.match(/test\s*0?(\d{1,2})(?!\d)[^\n]*?listening\D*?(\d{1,3})[^\n]*?reading\D*?(\d{1,3})/i);
      if (m) out[Number(m[1])] = { listening: Number(m[2]), reading: Number(m[3]) };
    });
    return out;
  }
  // Sách in đánh số Test khác thư mục: "Trong bản in Test 5–8 tương ứng Test 1–4" → +4
  function ieltsPrintOffset(note) {
    const m = String(note || '').match(/bản in\s+test\s*(\d{1,2})\s*[–-]\s*\d{1,2}\s+tương ứng\s+test\s*(\d{1,2})/i);
    return m ? Number(m[1]) - Number(m[2]) : 0;
  }
  const IELTS_CAM_PDF = /^test\s*0?(\d{1,2})\s*[-–]\s*(listening|reading|writing\s*(?:va|and|&)\s*speaking)\.pdf$/i;
  // File trong một thư mục sách: "Test N - Listening.pdf", "Test N - Reading.pdf", "Test N - Writing va Speaking.pdf",
  // đáp án, transcript, bài mẫu Writing
  function ieltsCamFiles(book) {
    const pdfs = (book && Array.isArray(book.pdfs)) ? book.pdfs : [];
    const base = f => String((f && f.name) || String((f && f.rel) || '').split('/').pop());
    const pick = re => (pdfs.find(f => re.test(base(f))) || {}).rel || '';
    const tests = {};
    pdfs.forEach(f => {
      const m = base(f).match(IELTS_CAM_PDF);
      if (!m) return;
      const n = Number(m[1]);
      const kind = /^l/i.test(m[2]) ? 'listening' : /^r/i.test(m[2]) ? 'reading' : 'ws';
      (tests[n] = tests[n] || {})[kind] = f.rel;
    });
    return { tests, key: pick(/^(dap[\s_-]*an|answer)/i), transcript: pick(/transcript/i), sample: pick(/^(bai[\s_-]*mau|sample|model)/i) };
  }
  // Tự thêm vào Thư viện mọi Test của các thư mục "Cambridge NN ..." đặt tên chuẩn, kèm file đáp án và trang đáp án.
  // Không ghi đè cấu hình người học tự lưu (chỉ điền thêm file còn thiếu); cấu hình do web tạo thì cập nhật theo file mới.
  // Listening chỉ thêm khi có file nghe. Trả { ielts, added, updated }.
  // Đợt 7: đề khai trong "de.json" của thư mục sách (sách luyện ngoài bộ Cambridge đánh số).
  // Đường dẫn tính từ thư mục gốc đề; chỉ nhận file có thật trong lần quét. Trả { tests: [mục Thư viện], errors: [chuỗi] }.
  // de.json: { "book": "tên sách", "tests": [ { "skill": "reading"|"listening", "name", "book" (nếu khác), "testNum", "pdf", "page",
  //   "secPages": [trang Part/Passage 1, 2, ...] (0 = sách thiếu phần đó), "audio": [file Part 1..4], "keyPdf", "keyPage",
  //   "transcriptPdf", "transcriptPage", "secPdfs": [file riêng của Part/Passage 1, 2, ... hoặc ""] } ] }
  //   "transcriptPages" (23/12): [trang lời thoại bắt đầu Part 1, 2, 3, 4]. Sách in lời thoại dài (10-20 trang một đề) thì phải khai,
  //   không thì web chỉ đưa AI 7 trang đầu, câu sai ở Part 3, 4 không tìm thấy lời thoại.
  //   secPdfs (19/12): phần nào sách thiếu trang mà có bản bổ sung ở file khác thì khai file đó, secPages của phần đó là trang
  //   trong file bổ sung (mặc định 1).
  //   22/12: "secQ" [[1,13],[14,27],[28,40]] khi đề chia câu khác thường; "audioAt" [[giây đầu, giây cuối], ...] khi một file nghe
  //   gồm nhiều Part (khai cùng file ở cả bốn chỗ trong "audio"); "noKey": true khi sách không kèm đáp án; "key" (mảng 40 đáp án,
  //   hoặc { "1": "A", ... }) và "types" ([[1, 5, "headings"], ...]) đã đọc sẵn từ trang sách, server trả thay cho AI đọc;
  //   "level": nhãn độ khó từng phần [{ cefr, band, why } hoặc null, ...]. "key", "types" không vào Thư viện (state.json).
  //   "selfKey": true khi sách không kèm đáp án và "key" là đáp án tự giải (đủ mọi câu của các phần dùng được): web chấm được nhưng luôn ghi rõ đó
  //   không phải đáp án của sách; "selfDoubt": [số câu người giải còn phân vân], hiện cạnh câu đó khi chấm.
  //   23/12: "keyNotes": ["Câu 23–24: file đáp án ghi ..., nên web chấm ...", ...] (mỗi câu tối đa 400 ký tự) khi "key" khác bản
  //   in: trang chấm và trang xem lại bài hiện các câu này. Không vào Thư viện (state.json).
  //   23/12: "missQ": [24, 25, 26] khi chính bản in bị mất các câu đó: web không hiện ô, không chấm, không trừ điểm.
  // Tên hiện của một track audio: bỏ đuôi file; tên kiểu "MindsetIELTS_L3_07" hay "track-07" (bản tải từ nhiều nguồn) thành
  // "Track 07" để khớp số in cạnh ký hiệu tai nghe trong sách và xếp đúng thứ tự
  function ieltsTrackLabel(rel) {
    const n = String(rel || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
    const m = n.match(/^(?:[a-z]+ielts_l\d+_|track[-_ ]?)(\d+)$/i);
    return m ? 'Track ' + m[1].padStart(2, '0') : n;
  }
  const TRACK_ORDER = new Intl.Collator('en', { numeric: true });
  // 23/12/2026: một thư mục sách khai đề ở nhiều file được (de.json, de-nghe.json, de-doc.json...). Gộp thành một bản khai: "book"
  // và "src" ghi ở đầu file nào chỉ áp cho các mục của file đó. list: [{ file, data }] theo tên file.
  function ieltsMergeManifests(list) {
    const ms = (Array.isArray(list) ? list : []).filter(m => m && m.data && typeof m.data === 'object');
    if (!ms.length) return null;
    if (ms.length === 1 && /^de\.json$/i.test(ms[0].file || 'de.json')) return ms[0].data;
    const out = { tests: [], ws: [], guide: [], guideAudio: [] };
    ms.forEach(({ file, data }) => {
      ['tests', 'ws', 'guide'].forEach(k => (Array.isArray(data[k]) ? data[k] : []).forEach((x, i) => {
        if (!x || typeof x !== 'object') { out[k].push(x); return; }
        out[k].push(Object.assign({ _file: file, _i: i + 1 }, data.book ? { book: data.book } : {}, data.src ? { src: data.src } : {}, data.duDoan && k === 'ws' ? { duDoan: data.duDoan } : {}, x));
      }));
      (Array.isArray(data.guideAudio) ? data.guideAudio : []).forEach(a => out.guideAudio.push(a));
    });
    return out;
  }
  // Các phần của một đề Viết, Nói. Đề khai trong de*.json có thể chỉ có vài phần (tập đề Task 2, bộ câu hỏi Part 1...): "has"
  // ["w2"], hoặc suy từ "read" (lời đề khai sẵn). Không khai gì thì coi như đủ năm phần như một Test của Cambridge.
  const IELTS_WS_UNITS = ['w1', 'w2', 's1', 's2', 's3'];
  function ieltsWsHas(t) {
    const o = t && typeof t === 'object' ? t : {};
    const pick = xs => IELTS_WS_UNITS.filter(u => xs.includes(u));
    if (Array.isArray(o.has)) return pick(o.has.map(x => String(x || '').toLowerCase()));
    const read = o.read && typeof o.read === 'object' ? pick(Object.keys(o.read).filter(u => o.read[u] && typeof o.read[u] === 'object')) : [];
    return read.length ? read : IELTS_WS_UNITS.slice();
  }
  // Số Task (Viết) hoặc Part (Nói) mà một đề có
  function ieltsWsUnits(t, kind) { const c = kind === 'speaking' ? 's' : 'w'; return ieltsWsHas(t).filter(u => u[0] === c).map(u => Number(u[1])); }
  function ieltsManifestTests(books) {
    const dups = [];   // đề trùng trọn với đề khác, không vào kho
    const list = Array.isArray(books) ? books : [];
    const pdfs = new Set(), auds = new Set(), dirAuds = {};
    list.forEach(b => { (b.pdfs || []).forEach(f => pdfs.add(f.rel)); (b.audios || []).forEach(f => auds.add(f.rel)); });
    const pg = v => { const n = Math.round(Number(v) || 0); return n >= 1 && n <= 999 ? n : 0; };
    const tests = [], ws = [], guide = [], guideAudio = [], errors = [], wsRefs = new Set();
    list.forEach(b => {
      if (b.manifestError) errors.push(String(b.manifestError));
      const m = b.manifest;
      if (!m || typeof m !== 'object') return;
      const bookName = String(m.book || b.name || '').trim().slice(0, 80);
      const at = (t, i, what) => b.name + '/' + ((t && t._file) || 'de.json') + ', ' + what + ' thứ ' + ((t && t._i) || i + 1);
      (Array.isArray(m.tests) ? m.tests : []).forEach((t, i) => {
        const where = at(t, i, 'đề');
        if (!t || typeof t !== 'object' || !IELTS_SKILLS[t.skill]) { errors.push(where + ': thiếu "skill" (listening hoặc reading)'); return; }
        const sk = t.skill;
        const name = String(t.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (!name) { errors.push(where + ': thiếu "name"'); return; }
        if (ieltsBookNum(name) && !ieltsIsOldTest(name)) { errors.push(where + ': tên "' + name + '" giống tên đề Cambridge đánh số, đổi tên khác (ví dụ "Official Guide Test 1")'); return; }
        const pdf = String(t.pdf || '');
        if (pdf && !pdfs.has(pdf)) { errors.push(where + ': không thấy file ' + pdf); return; }
        if (sk === 'reading' && !pdf) { errors.push(where + ': đề Reading cần "pdf"'); return; }
        const audio = [0, 1, 2, 3].map(k => String((Array.isArray(t.audio) ? t.audio : [])[k] || ''));
        const badA = audio.find(a => a && !auds.has(a));
        if (badA) { errors.push(where + ': không thấy file ' + badA); return; }
        if (sk === 'listening' && !audio.some(Boolean)) { errors.push(where + ': đề Listening cần "audio"'); return; }
        const nSec = IELTS_SKILLS[sk].sections.length;
        const sp = Array.isArray(t.secPages) ? t.secPages.slice(0, nSec).map(pg) : [];
        const spdf = [];
        for (let k = 0; k < nSec; k++) spdf.push(String((Array.isArray(t.secPdfs) ? t.secPdfs : [])[k] || ''));
        const badS = spdf.find(v => v && !pdfs.has(v));
        if (badS) { errors.push(where + ': không thấy file ' + badS); return; }
        if (spdf.some(Boolean)) {
          if (sp.length !== nSec) { errors.push(where + ': có "secPdfs" thì cần "secPages" đủ ' + nSec + ' phần'); return; }
          spdf.forEach((v, k) => { if (v && !sp[k]) sp[k] = 1; });
        }
        const tb = String(t.book || '').trim().slice(0, 80);
        if (tb && ieltsBookNum(tb) && ieltsBookNum(tb) !== ieltsBookNum(name)) { errors.push(where + ': tên sách "' + tb + '" giống bộ Cambridge đánh số, đổi tên khác'); return; }
        const entry = { id: ieltsTestId(sk, name), skill: sk, name, book: tb || bookName, testNum: Math.max(1, Math.min(12, Math.round(Number(t.testNum) || 1))),
          pdf, page: pg(t.page) || sp.find(Boolean) || 1, audio: sk === 'listening' ? audio : ['', '', '', ''], updatedAt: 0, auto: true, ext: true };
        if (spdf.some(Boolean)) entry.secPdfs = spdf;
        if (sp.length === nSec && sp.some(Boolean)) {
          entry.secPages = sp;
          const skip = sp.map((v, k) => (v ? -1 : k)).filter(k => k >= 0);
          if (skip.length) entry.skipSecs = skip;
        }
        // 23/12: "src": "cong-dong" = đề do cộng đồng gom lại, đáp án không có bên nào bảo đảm: xếp sau sách có nguồn, không tính vào
        // band gần nhất. "dupOf": ["", "tên đề đã có bài này", ""]: phần trùng với đề khác trong kho thì bỏ qua, không giao hai lần.
        if ((t.src || m.src) === 'cong-dong') entry.cong = true;
        const dup = (Array.isArray(t.dupOf) ? t.dupOf : []).slice(0, nSec).map(v => String(v || '').trim().slice(0, 100));
        if (dup.some(Boolean)) {
          entry.dupOf = Array.from({ length: nSec }, (_, k) => dup[k] || '');
          entry.skipSecs = Array.from(new Set((entry.skipSecs || []).concat(entry.dupOf.map((v, k) => (v ? k : -1)).filter(k => k >= 0)))).sort((x, y) => x - y);
          if (entry.skipSecs.length >= nSec) { dups.push({ skill: sk, name }); return; }   // cả đề đã có ở chỗ khác
        }
        // Listening một file trọn đề thì không tách Part; file thiếu ở Part nào thì bỏ Part đó
        if (sk === 'listening' && audio.filter(Boolean).length > 1) {
          const miss = audio.map((a, k) => (a ? -1 : k)).filter(k => k >= 0);
          if (miss.length) entry.skipSecs = Array.from(new Set((entry.skipSecs || []).concat(miss))).sort((x, y) => x - y);
        }
        if (t.secQ !== undefined) {
          const q = ieltsSecQ(sk, t.secQ);
          if (q) entry.secQ = q; else errors.push(where + ': "secQ" phải đủ ' + nSec + ' khoảng câu nối nhau từ 1 tới 40 (khác cách chia chuẩn)');
        }
        if (sk === 'listening' && t.audioAt !== undefined) {
          const at = ieltsAudioAt(t.audioAt);
          if (at) entry.audioAt = at; else errors.push(where + ': "audioAt" phải là [giây đầu, giây cuối] của từng Part');
        }
        const missQ = ieltsQNums(t.missQ);
        if (missQ.length) entry.missQ = missQ;
        if (t.noKey === true) entry.noKey = true;
        else if (t.selfKey === true) {
          // Thiếu câu nào thì coi như chưa có đáp án, không chấm nửa chừng. Phần không dùng (thiếu trang, trùng đề) và câu bản in bị mất thì không đòi
          const got = ieltsManifestKey(t.key);
          const lack = [];
          ieltsSecs(sk, entry.secQ).forEach((x, k) => {
            if ((entry.skipSecs || []).includes(k)) return;
            for (let n = x[1]; n <= x[2]; n++) if (!got[n] && !missQ.includes(n)) lack.push(n);
          });
          if (lack.length) { entry.noKey = true; errors.push(where + ': đáp án tự giải ("selfKey") còn thiếu câu ' + lack.slice(0, 8).join(', ') + (lack.length > 8 ? '…' : '')); }
          else {
            entry.selfKey = true;
            const doubt = ieltsQNums(t.selfDoubt);
            if (doubt.length) entry.selfDoubt = doubt;
          }
        }
        if (Array.isArray(t.level) && t.level.length === nSec && t.level.some(Boolean)) entry.level = t.level.map(x => (x && typeof x === 'object' ? x : null));
        const keyPdf = String(t.keyPdf || ''), trPdf = String(t.transcriptPdf || '');
        if (keyPdf && pdfs.has(keyPdf)) { entry.keyPdf = keyPdf; if (pg(t.keyPage)) entry.keyPage = pg(t.keyPage); }
        if (trPdf && pdfs.has(trPdf)) { entry.transcriptPdf = trPdf; if (pg(t.transcriptPage)) entry.transcriptPage = pg(t.transcriptPage); }
        if (entry.transcriptPdf && t.transcriptPages !== undefined) {
          const tp = ieltsTsPages(t.transcriptPages);
          if (tp) { entry.transcriptPages = tp; if (!entry.transcriptPage) entry.transcriptPage = tp[0]; }
          else errors.push(where + ': "transcriptPages" phải là 4 số trang tăng dần, trang lời thoại bắt đầu từng Part');
        }
        tests.push(entry);
      });
      // Đề Writing/Speaking: { "ref": "og-t1", "name", "book", "testNum", "pdf", "page" (trang Writing; Speaking ở trang sau),
      //   "samplePdf", "samplePage" (bài mẫu, nhận xét) }. Mã riêng, không trùng mã "cam<sách>-t<test>" của bộ Cambridge.
      //   23/12: "has": các phần đề này có (["w2"], ["s2", "s3"]...); "read": lời đề đã đọc sẵn từ trang sách, cùng dạng với bản AI
      //   đọc ({ w1: { prompt, type, visual, data }, w2, s1, s2, s3 }), server trả thay cho AI; "fig": khung hình Task 1
      //   [[trang, trái, trên, phải, dưới], ...] theo phần trăm trang; "duDoan": "Q3/2026" khi là đề dự đoán của kỳ đó, không phải đề
      //   đã thi: luôn có nhãn, xếp sau mọi sách, không chia vào lịch. "read", "fig" không vào Thư viện (state.json).
      (Array.isArray(m.ws) ? m.ws : []).forEach((t, i) => {
        const where = at(t, i, 'đề Writing/Speaking');
        const ref = String((t && t.ref) || '').trim().toLowerCase();
        if (!/^[a-z][a-z0-9-]{1,24}$/.test(ref) || /^cam\d/.test(ref)) { errors.push(where + ': "ref" phải là chữ thường, số, gạch nối (ví dụ "og-t1"), không bắt đầu bằng "cam" + số'); return; }
        if (wsRefs.has(ref)) { errors.push(where + ': trùng "ref" ' + ref); return; }
        const name = String(t.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        const pdf = String(t.pdf || '');
        if (!name || (ieltsBookNum(name) && !ieltsIsOldTest(name))) { errors.push(where + ': thiếu "name" hoặc tên giống đề Cambridge đánh số'); return; }
        if (!pdfs.has(pdf)) { errors.push(where + ': không thấy file ' + (pdf || '(trống)')); return; }
        const has = ieltsWsHas(t);
        if (!has.length) { errors.push(where + ': "has" phải có ít nhất một phần trong ' + IELTS_WS_UNITS.join(', ')); return; }
        const e = { ref, name, book: String(t.book || m.book || b.name || '').trim().slice(0, 80), testNum: Math.max(1, Math.min(999, Math.round(Number(t.testNum) || 1))),
          wsPdf: pdf, wsPage: pg(t.page), samplePdf: '', samplePage: 0, ext: true };
        if (has.length < IELTS_WS_UNITS.length) e.has = has;
        const ky = String(t.duDoan || m.duDoan || '').trim().slice(0, 20);
        if (ky) e.duDoan = ky;
        if ((t.src || m.src) === 'cong-dong') e.cong = true;
        // "hang" 1–9: đề cùng loại thì số nhỏ được giao trước (đề mới trước đề cũ, đề chính trước đề biến thể). Không khai là 0
        const hang = Math.max(0, Math.min(9, Math.round(Number(t.hang) || 0)));
        if (hang) e.hang = hang;
        if (ieltsIsOldTest(name)) e.old = true;
        // 22/12: sách in Task 1, Task 2, Speaking ở các trang rời nhau thì khai thêm "t2Page", "spPage", "pageTo" (trang cuối của phần Speaking)
        ['t2Page', 'spPage', 'pageTo'].forEach(k => { const v = pg(t[k]); if (v > e.wsPage) e[k] = v; });
        const sp = String(t.samplePdf || '');
        if (sp && pdfs.has(sp)) { e.samplePdf = sp; e.samplePage = pg(t.samplePage); }
        wsRefs.add(ref);
        ws.push(e);
      });
      // Bài hướng dẫn trong sách gắn vào bài chiến thuật: { "sid": "l-map", "title", "pdf", "page", "audioDir" }; "guideAudio": [file nghe
      // dùng chung cho các bài không khai audioDir]
      (Array.isArray(m.guide) ? m.guide : []).forEach((t, i) => {
        const where = at(t, i, 'bài hướng dẫn');
        const sid = String((t && t.sid) || '');
        const pdf = String((t && t.pdf) || '');
        // l-/r-: bài chiến thuật, w1-/w2-/s-: bài học Writing/Speaking, p-: nhóm của trang Phát âm (19/12), v-: chủ đề từ vựng IELTS (23/12)
        if (!/^(([lrs]|w[12])-[a-z0-9-]{2,30}|p-[a-z0-9-]{1,30}|v-[a-z]{2,30})$/.test(sid)) { errors.push(where + ': "sid" không hợp lệ'); return; }
        if (!pdfs.has(pdf)) { errors.push(where + ': không thấy file ' + (pdf || '(trống)')); return; }
        const g = { sid, title: String(t.title || '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Bài hướng dẫn', book: String(t.book || m.book || b.name || '').slice(0, 80), pdf, page: pg(t.page) };
        // "album": album từ trong Kho album đi cùng tài liệu này, trang hiện nút học từ
        const alb = String(t.album || '').trim().slice(0, 120);
        if (alb) g.album = alb;
        // 19/12: "audioDir": thư mục (hoặc mảng thư mục) audio riêng của sách này, lấy file nằm ngay trong thư mục đó
        const dirs = [].concat(t.audioDir || []).map(d => String(d || '').replace(/\/+$/, '')).filter(Boolean);
        if (dirs.length) {
          // Vài chục bài dùng chung một thư mục nghe: xếp một lần rồi dùng lại
          const dk = dirs.join('|');
          const own = (dirAuds[dk] = dirAuds[dk] || Array.from(auds).filter(a => dirs.some(d => a.startsWith(d + '/') && !a.slice(d.length + 1).includes('/')))
            .map(a => [ieltsTrackLabel(a), a]).sort((x, y) => TRACK_ORDER.compare(x[0], y[0]) || x[1].localeCompare(y[1])).map(x => x[1])).slice();
          if (own.length) g.audio = own;
          // "track": số track in ở đầu unit ("A26", "Track 07"): web chọn sẵn track đó, người học nghe tiếp theo số in cạnh từng bài tập
          const want = String((t && t.track) || '').trim().toLowerCase().replace(/^track\s*0*/, '');
          if (want && own.length) {
            const hit = own.find(a => ieltsTrackLabel(a).toLowerCase().replace(/^track\s*0*/, '') === want);
            if (hit) g.track = hit; else errors.push(where + ': không thấy track ' + t.track);
          }
        }
        guide.push(g);
      });
      (Array.isArray(m.guideAudio) ? m.guideAudio : []).forEach(a => { const r = String(a || ''); if (auds.has(r) && !guideAudio.includes(r)) guideAudio.push(r); });
    });
    return { tests, dups, ws, guide, guideAudio, errors };
  }
  // Đáp án và dạng câu khai sẵn trong de.json, theo mã chuẩn của đề: { key: { mã: { key, count } }, types: { mã: { types, ranges, count } } }.
  // Server trả thay cho lượt AI đọc trang sách.
  // Số câu hợp lệ (1–40), bỏ trùng, xếp tăng dần
  function ieltsQNums(list) { return Array.from(new Set((Array.isArray(list) ? list : []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 40))).sort((a, b) => a - b); }
  // "key" trong de.json: mảng 40 đáp án hoặc { "1": "A", ... } → { [câu]: đáp án }
  function ieltsManifestKey(raw) {
    const key = {};
    const put = (n, v) => { const x = String(v === null || v === undefined ? '' : v).trim(); if (n >= 1 && n <= 40 && x) key[n] = x; };
    if (Array.isArray(raw)) raw.slice(0, 40).forEach((v, i) => put(i + 1, v));
    else if (raw && typeof raw === 'object') Object.keys(raw).forEach(n => put(Number(n), raw[n]));
    return key;
  }
  // 23/12: ws là lời đề Viết, Nói khai sẵn theo mã đề, kèm "has"; figs là khung hình Task 1 ({ w1: { mã: { type, pdf, fig } } }, cùng
  // dạng với hinh-sach.json).
  function ieltsManifestReads(manifests) {
    const out = { key: {}, types: {}, ws: {}, figs: { w1: {} } };
    (Array.isArray(manifests) ? manifests : []).forEach(m => (m && Array.isArray(m.ws) ? m.ws : []).forEach(t => {
      const ref = String((t && t.ref) || '').trim().toLowerCase();
      if (!ref || out.ws[ref] || out.figs.w1[ref]) return;
      const read = t.read && typeof t.read === 'object' ? t.read : null;
      const has = ieltsWsHas(t);
      // Phần nào khai là có mà chưa có lời đề thì vẫn để AI đọc cả đề
      if (read && has.every(u => read[u] && typeof read[u] === 'object')) {
        out.ws[ref] = has.reduce((o, u) => Object.assign(o, { [u]: read[u] }), { has, pdf: String(t.pdf || ''), page: Number(t.page) || 0, src: 'de.json' });
      }
      if (Array.isArray(t.fig) && t.fig.length) out.figs.w1[ref] = { type: String((read && read.w1 && read.w1.type) || ''), pdf: String(t.pdf || ''), fig: t.fig };
    }));
    (Array.isArray(manifests) ? manifests : []).forEach(m => (m && Array.isArray(m.tests) ? m.tests : []).forEach(t => {
      if (!t || !IELTS_SKILLS[t.skill] || !String(t.name || '').trim()) return;
      const canon = ieltsCanonTest(t.skill, String(t.name).replace(/\s+/g, ' ').trim().slice(0, 80));
      const key = ieltsManifestKey(t.key);
      const n = Object.keys(key).length;
      if (n && t.noKey !== true) out.key[canon] = { key, count: n, src: 'de.json' };
      const types = ieltsTypesFromRanges((Array.isArray(t.types) ? t.types : []).map(r => (Array.isArray(r) ? { from: r[0], to: r[1], type: r[2] } : r)), t.skill);
      const c = Object.keys(types).length;
      if (c) out.types[canon] = { types, ranges: ieltsRangesFromTypes(types), count: c, src: 'de.json' };
    }));
    return out;
  }
  function ieltsAutoLibrary(ielts, books) {
    const st = normalizeIelts(ielts);
    const lib = Object.assign({}, st.library);
    const byCanon = {};
    Object.keys(lib).forEach(id => { const x = lib[id]; if (x && IELTS_SKILLS[x.skill]) byCanon[ieltsCanonTest(x.skill, x.name)] = id; });
    let added = 0, updated = 0;
    (Array.isArray(books) ? books : []).forEach(book => {
      const num = ieltsBookNum(book && book.name);
      if (!num) return;
      const cf = ieltsCamFiles(book);
      const pages = ieltsKeyPages(book.note);
      const off = ieltsPrintOffset(book.note);
      Object.keys(cf.tests).map(Number).filter(n => n >= 1 && n <= 12).sort((a, b) => a - b).forEach(n => {
        const files = cf.tests[n];
        ['listening', 'reading'].forEach(skill => {
          if (!files[skill]) return;
          const audio = skill === 'listening' ? ieltsGuessAudio(book.audios, n).parts : ['', '', '', ''];
          if (skill === 'listening' && !audio.some(Boolean)) return;
          const extra = { keyPdf: cf.key, keyPage: (pages[n] && pages[n][skill]) || 0, wsPdf: files.ws || '', transcriptPdf: cf.transcript, samplePdf: cf.sample, printTest: off ? n + off : 0 };
          const name = 'Cambridge ' + num + ' Test ' + n;
          const canon = ieltsCanonTest(skill, name);
          const oldId = byCanon[canon];
          if (oldId) {
            const old = lib[oldId];
            const next = Object.assign({}, old);
            Object.keys(extra).forEach(k => { if (extra[k] && !old[k]) next[k] = extra[k]; });
            if (old.auto) {
              next.pdf = files[skill];
              if (skill === 'listening') next.audio = audio;
            }
            if (JSON.stringify(next) !== JSON.stringify(old)) { lib[oldId] = next; updated++; }
            return;
          }
          const id = ieltsTestId(skill, name);
          const entry = { id, skill, name, book: String(book.name), testNum: n, pdf: files[skill], page: 1, audio, updatedAt: 0, auto: true };
          Object.keys(extra).forEach(k => { if (extra[k]) entry[k] = extra[k]; });
          lib[id] = entry;
          byCanon[canon] = id;
          added++;
        });
      });
    });
    // Đề khai trong de.json: mục tự nhận thì cập nhật theo file khai, mục người học đã sửa tay thì chỉ điền thêm chỗ trống
    const man = ieltsManifestTests(books);
    // 23/12: đề nạp rồi mới khai trùng thì bỏ khỏi kho, trừ mục người học đã sửa tay, đã làm hay đang làm (còn cần để xem lại bài)
    const used = new Set(st.attempts.concat(st.active || []).map(a => ieltsCanonTest(a.skill, a.name)));
    man.dups.forEach(e => {
      const canon = ieltsCanonTest(e.skill, e.name), id = byCanon[canon];
      if (id && lib[id].auto && !used.has(canon)) { delete lib[id]; delete byCanon[canon]; updated++; }
    });
    man.tests.forEach(e => {
      const canon = ieltsCanonTest(e.skill, e.name);
      const oldId = byCanon[canon];
      if (oldId) {
        const old = lib[oldId];
        const next = old.auto ? Object.assign({}, e, { id: oldId }) : Object.assign({}, old);
        if (!old.auto) {
          ['keyPdf', 'keyPage', 'transcriptPdf', 'transcriptPage', 'transcriptPages', 'secPages', 'skipSecs', 'secPdfs', 'secQ', 'missQ', 'level', 'cong', 'dupOf'].forEach(k => { if (e[k] && !old[k]) next[k] = e[k]; });
          // Đoạn nghe chỉ đúng với đúng các file đã khai; người học chọn file khác thì không áp. Tự gắn file đáp án rồi thì hết là đề thiếu đáp án
          if (e.audioAt && !old.audioAt && JSON.stringify(e.audio) === JSON.stringify(old.audio)) next.audioAt = e.audioAt;
          if (e.noKey && !old.noKey && !old.keyPdf) next.noKey = true;
          // Đáp án tự giải thêm sau, sửa sau hoặc bỏ đi: mục người học sửa tay cũng theo, trừ khi đã tự gắn file đáp án
          if (e.selfKey && !old.keyPdf) { delete next.noKey; next.selfKey = true; }
          else delete next.selfKey;
          if (next.selfKey && e.selfDoubt) next.selfDoubt = e.selfDoubt; else delete next.selfDoubt;
        }
        if (JSON.stringify(next) !== JSON.stringify(old)) { lib[oldId] = next; updated++; }
        return;
      }
      lib[e.id] = e;
      byCanon[canon] = e.id;
      added++;
    });
    // Không quét được thư mục (books rỗng) thì giữ danh sách cũ. Đề dự đoán (vài trăm mục) chỉ lấy từ lần quét, không ghi vào state.json
    const ws = Array.isArray(books) && books.length ? man.ws.filter(x => !x.duDoan) : st.wsExt;
    return { ielts: Object.assign({}, st, { library: lib, wsExt: ws }), added, updated, wsChanged: JSON.stringify(ws) !== JSON.stringify(st.wsExt) };
  }
  // Phần nào của đề một lượt làm đã đụng tới: lượt ghi section thì đúng phần đó; đủ 40 câu là cả đề;
  // lượt cũ không ghi thì suy từ số câu đã gõ hoặc đã sai; không suy được thì coi như cả đề (giữ an toàn cho kho thi thử).
  function ieltsAttemptSections(a) {
    if (!a || !IELTS_SKILLS[a.skill]) return [];
    const sd = IELTS_SKILLS[a.skill];
    const secs = ieltsSecs(a.skill, a.secQ);
    const all = secs.map((_, i) => i);
    const s = Number(a.section);
    if (a.section !== null && a.section !== undefined && a.section !== '' && Number.isInteger(s) && s >= 0 && s < sd.sections.length) return [s];
    if (Number(a.total) >= sd.questions) return all;
    const nums = Object.keys(a.answers || {}).filter(k => String(a.answers[k] || '').trim()).map(Number)
      .concat((a.wrong || []).map(w => Number(w.n)));
    const out = all.filter(i => nums.some(n => n >= secs[i][1] && n <= secs[i][2]));
    return out.length ? out : all;
  }
  // { [khóa chuẩn]: [phần đã làm] } của một kỹ năng
  function ieltsDoneSections(ielts, skill) {
    const st = normalizeIelts(ielts);
    const out = {};
    st.attempts.filter(a => a.skill === skill).forEach(a => {
      const c = ieltsCanonTest(skill, a.name);
      const list = out[c] || (out[c] = []);
      ieltsAttemptSections(a).forEach(i => { if (!list.includes(i)) list.push(i); });
    });
    return out;
  }
  // Đề trong Thư viện dùng để luyện (không phải kho thi thử), mỗi đề một lần dù lưu nhiều tên. Cambridge 10–14 trước,
  // rồi đề của sách khác có số Test (Official Guide, Trainer…), theo số sách rồi số Test. Đề cộng đồng (cong) sau cùng.
  function ieltsPracticeTests(ielts, skill) {
    const st = normalizeIelts(ielts);
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const seen = new Set();
    return Object.values(st.library).filter(x => x && x.skill === sk)
      .map(x => Object.assign({}, x, { bookNum: ieltsBookNum(x.book, x.name), canon: ieltsCanonTest(sk, x.name) }))
      .filter(x => { const u = ieltsBookUse(x.bookNum); return u === 'practice' || u === 'unknown'; })
      .filter(x => (sk === 'reading' ? !!x.pdf : (x.audio || []).some(Boolean)))
      .sort((a, b) => !!a.noKey - !!b.noKey || !!a.cong - !!b.cong || (ieltsBookUse(a.bookNum) === 'unknown') - (ieltsBookUse(b.bookNum) === 'unknown') || (a.bookNum || 0) - (b.bookNum || 0)
        || (a.bookNum ? 0 : String(a.book || '').localeCompare(String(b.book || '')))
        || (Number(a.testNum) || 0) - (Number(b.testNum) || 0) || String(a.name).localeCompare(String(b.name)))
      .filter(x => { if (seen.has(x.canon)) return false; seen.add(x.canon); return true; });
  }
  // Hàng luyện theo Part (Listening) / Passage (Reading): mọi phần chưa làm của đề luyện, theo thứ tự trên.
  function ieltsPracticeQueue(ielts, skill) {
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const done = ieltsDoneSections(ielts, sk);
    const secs = IELTS_SKILLS[sk].sections;
    const out = [];
    ieltsPracticeTests(ielts, sk).forEach(x => {
      const d = done[x.canon] || [];
      // Một file nghe trọn đề thì không tách Part được: chỉ làm cả đề
      const parts = sk === 'listening' && (x.audio || []).filter(Boolean).length === 1 ? [null] : secs.map((_, i) => i);
      const skip = Array.isArray(x.skipSecs) ? x.skipSecs : [];
      parts.forEach(i => {
        if (i === null ? d.length : d.includes(i)) return;
        if (i !== null && skip.includes(i)) return;   // sách thiếu phần này (de.json ghi trang 0)
        out.push({
          libId: x.id, name: x.name, canon: x.canon, bookNum: x.bookNum, testNum: Number(x.testNum) || 1, section: i, fresh: !d.length,
          label: x.name + ' · ' + (i === null ? 'cả đề' : secs[i][0]),
          href: '#/ielts/lam/' + sk + '?lib=' + encodeURIComponent(x.id) + (i === null ? '' : '&sec=' + i),
        });
      });
    });
    return out;
  }
  // Trang đề để AI đọc dạng câu: từ trang Passage đầu tới sau trang Passage cuối vài trang (de.json có secPages),
  // không thì từ trang đầu đề thêm 14 trang (Reading) hoặc 6 trang (Listening). File một Test một file thì trang 0 = cả file.
  function ieltsTypesPages(lib, skill) {
    const x = lib || {};
    const own = (Array.isArray(x.secPdfs) ? x.secPdfs : []);
    const sp = (Array.isArray(x.secPages) ? x.secPages : []).map(Number).filter((n, k) => n > 0 && !own[k]);   // phần ở file bổ sung không tính
    const p0 = sp.length ? Math.min(...sp) : Number(x.page) || 0;
    if (!(p0 > 0)) return { page: 0, pageTo: 0 };
    return { page: p0, pageTo: sp.length ? Math.max(...sp) + 5 : p0 + (skill === 'reading' ? 14 : 6) };
  }
  // Trang của riêng một Passage (part 1–3) khi đề khai "secPages": tới hết trang đầu của Passage sau, Passage cuối thêm 5 trang.
  // Không biết thì trả khoảng trang của cả đề.
  function ieltsPartPages(lib, skill, part) {
    const x = lib || {};
    const k = Math.max(0, Math.round(Number(part) || 1) - 1);
    const own = Array.isArray(x.secPdfs) ? x.secPdfs : [];
    const sp = (Array.isArray(x.secPages) ? x.secPages : []).map((v, i) => (own[i] ? 0 : Number(v) || 0));
    if (!(sp[k] > 0)) return ieltsTypesPages(x, skill);
    const next = sp.slice(k + 1).find(v => v > sp[k]);
    return { page: sp[k], pageTo: next || sp[k] + 5 };
  }
  // "transcriptPages" hợp lệ: 4 trang, không lùi. Không hợp lệ thì null.
  function ieltsTsPages(v) {
    const p = Array.isArray(v) ? v.map(x => Math.round(Number(x)) || 0) : [];
    return p.length === 4 && p.every((x, i) => x >= 1 && x <= 999 && (!i || x >= p[i - 1])) ? p : null;
  }
  // Trang lời thoại của một Part (1–4): biết trang từng Part thì tới hết trang đầu của Part sau (Part 4 thêm 7 trang),
  // chỉ biết trang đầu của đề thì `rong` trang kể từ đó. page 0: chưa biết trang nào.
  function ieltsPartTranscript(lib, part, rong) {
    const x = lib || {}, k = Math.max(0, Math.min(3, Math.round(Number(part) || 1) - 1)), p = ieltsTsPages(x.transcriptPages);
    if (p) return { page: p[k], pageTo: k < 3 ? p[k + 1] : p[3] + 7 };
    const t = Math.round(Number(x.transcriptPage)) || 0;
    return { page: t, pageTo: t ? t + (rong || 6) : 0 };
  }
  // Mở một đề sách chọn trong Kho đề khi đang có bản nháp: 'tiep' đúng đề đó (hoặc chưa có nháp), 'doi' nháp chưa viết gì
  // thì thay bằng đề mới, 'giu' nháp đã viết hoặc đề tự chép tay thì giữ lại và báo người học.
  function ieltsWDraftFor(draft, ref, task) {
    if (!draft || !ref) return 'tiep';
    if (draft.bookRef === ref && Number(draft.task) === Number(task) && !draft.redoOf) return 'tiep';
    const started = !!draft.startedAt || !!String(draft.answer || '').trim() || !!draft.redoOf;
    return started || (draft.source === 'book' && !draft.bookRef) ? 'giu' : 'doi';
  }
  // Luyện theo dạng câu bằng đề trong sách: các Part/Passage của kho luyện có câu dạng `type`, theo bảng dạng câu AI đã đọc
  // (cache theo mã chuẩn của đề). Phần chưa làm đứng trước, giữ thứ tự hàng luyện. need: đề luyện chưa có bảng dạng.
  function ieltsTypeQueue(ielts, skill, type, typesCache) {
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const cache = typesCache && typeof typesCache === 'object' ? typesCache : {};
    const done = ieltsDoneSections(ielts, sk);
    const tests = ieltsPracticeTests(ielts, sk).filter(x => !x.noKey);   // đề không có đáp án thì không chấm được dạng câu
    const items = [], need = [];
    tests.forEach(x => {
      const c = cache[x.canon];
      if (!c || !c.types || typeof c.types !== 'object') { need.push({ libId: x.id, name: x.name, canon: x.canon }); return; }
      const d = done[x.canon] || [];
      const whole = sk === 'listening' && (x.audio || []).filter(Boolean).length === 1;
      const skip = Array.isArray(x.skipSecs) ? x.skipSecs : [];
      const count = (a, b) => { let n = 0; for (let q = a; q <= b; q++) if (c.types[q] === type) n++; return n; };
      if (whole) {
        const n = count(1, IELTS_SKILLS[sk].questions);
        if (n) items.push({ libId: x.id, name: x.name, canon: x.canon, section: null, count: n, done: d.length > 0, label: x.name + ' · cả đề', href: '#/ielts/lam/' + sk + '?lib=' + encodeURIComponent(x.id) });
        return;
      }
      ieltsSecs(sk, x.secQ).forEach(([lab, a, b], i) => {
        if (skip.includes(i)) return;
        const n = count(a, b);
        if (n) items.push({ libId: x.id, name: x.name, canon: x.canon, section: i, count: n, done: d.includes(i), label: x.name + ' · ' + lab, href: '#/ielts/lam/' + sk + '?lib=' + encodeURIComponent(x.id) + '&sec=' + i });
      });
    });
    const order = items.filter(x => !x.done).concat(items.filter(x => x.done));
    return { items: order, left: items.filter(x => !x.done).length, need, tests: tests.length };
  }
  // Phần luyện kế tiếp cho việc "Làm 1 Part có câu dạng X" của lộ trình: chưa làm trước, đúng Part/Passage đang yếu (sec) trước,
  // rồi tới phần có đủ câu dạng đó. Hết phần chưa làm thì trả phần làm lâu nhất trong hàng (done: true).
  function ieltsTypePick(ielts, skill, type, sec, typesCache) {
    const q = ieltsTypeQueue(ielts, skill, type, typesCache).items;
    const fresh = q.filter(x => !x.done);
    const want = sec === null || sec === undefined || sec === '' || !Number.isInteger(Number(sec)) ? null : Number(sec);
    const hit = want === null ? [] : fresh.filter(x => x.section === want);
    const full = x => x.count >= IELTS_WK.minQ;
    return hit.find(full) || hit[0] || fresh.find(full) || fresh[0] || q[0] || null;
  }
  // Đề đầu vào: một Test trọn chưa đụng phần nào trong sách luyện, lấy quyển mới nhất (gần đề thật hơn).
  // Hàng luyện theo Part đi từ quyển cũ lên nên hai bên không gặp nhau.
  function ieltsBaselinePick(ielts, skill) {
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const done = ieltsDoneSections(ielts, sk);
    const list = ieltsPracticeTests(ielts, sk).filter(x => x.bookNum && !(done[x.canon] || []).length)
      .sort((a, b) => b.bookNum - a.bookNum || (Number(a.testNum) || 0) - (Number(b.testNum) || 0));
    const x = list[0];
    return x ? { libId: x.id, name: x.name, canon: x.canon, bookNum: x.bookNum, testNum: Number(x.testNum) || 1, href: '#/ielts/lam/' + sk + '?lib=' + encodeURIComponent(x.id) } : null;
  }
  // Kho đề còn lại: phần luyện chưa làm, đề thi thử chưa dùng (đếm cho trang tổng quan)
  function ieltsPoolStats(ielts) {
    const out = {};
    ['listening', 'reading'].forEach(sk => {
      const tests = ieltsPracticeTests(ielts, sk);
      const q = ieltsPracticeQueue(ielts, sk);
      out[sk] = { practiceTests: tests.length, practiceLeft: q.length, practiceTotal: tests.reduce((s, x) => s + (sk === 'listening' && (x.audio || []).filter(Boolean).length === 1 ? 1 : IELTS_SKILLS[sk].sections.length - (Array.isArray(x.skipSecs) ? x.skipSecs.length : 0)), 0), mockLeft: ieltsRTCandidates(ielts, sk).length };
    });
    return out;
  }
  // Liều Listening/Reading bằng sách (chốt 19/12/2026). Kho luyện có hạn: Cambridge 10–14, Official Guide, Trainer 2 và sách
  // thêm sau. Làm mỗi ngày một đề trọn thì khoảng 9 tuần là hết, nên kế hoạch chia đều số Part/Passage còn lại cho các tuần
  // tới mốc nội bộ. Từ Q3 thi thử mỗi tuần đã có sẵn một đề trọn mỗi kỹ năng, nên tuần Q3 chỉ tính nửa phần. Qua mốc nội bộ
  // thì chia tới ngày thi. Hạn mức tính theo phần còn lại lúc đầu tuần, nên tuần nào bỏ lỡ hay có thêm sách thì tuần sau tự
  // chia lại, không dồn nợ. Mỗi ngày làm một Part hoặc Passage, kỹ năng còn nhiều phần hơn đi trước; kỹ năng tập trung của
  // tuần được thêm 1 phần (vay của các tuần sau). Chỉ tính phần làm lần đầu của đề luyện, làm lại không trừ hạn mức.
  // Tuần thi thử ngày Chủ nhật thì phần còn lại của Chủ nhật bỏ qua, tuần sau tự chia lại.
  // 22/12: trần 6 phần mỗi tuần nới thành 14 (2 phần mỗi ngày) vì kho Listening đã khoảng 200 Part. Mỗi kỹ năng trả thêm
  // finish (ngày dự kiến hết kho nếu làm đủ hạn mức, null là không kịp trước mốc) và capped (hạn mức đang bị trần chặn).
  // Đề không có đáp án (noKey) không tính vào hạn mức: làm xong không chấm được nên không biết sai chỗ nào.
  // 23/12: đề cộng đồng (cong) xếp cuối hàng. Làm đủ trần mỗi tuần tới mốc mà vẫn không hết thì phần dư của đề cộng đồng là đề làm
  // thêm (over): vẫn mở làm được, chỉ không chia vào lịch và không báo trễ. Đề sách và đề tự soạn không bao giờ bị bỏ khỏi lịch.
  const IELTS_LR_DOSE = { q3Weight: 0.5, max: 14, min: { listening: 20, reading: 30 }, unit: { listening: 'Part', reading: 'Passage' } };
  // Đề nghe, đọc tự soạn (data/ielts/tu-soan/muc-luc.json) cũng nằm trong hạn mức và đi trước đề sách, vì câu nào cũng có chữa.
  // Web nạp mục lục một lần lúc mở (ieltsSetOwnIndex); chưa nạp thì coi như không có đề tự soạn.
  let IELTS_OWN_INDEX = null;
  function ieltsSetOwnIndex(index) { IELTS_OWN_INDEX = index && Array.isArray(index.tests) ? index : null; }
  // Các Part, Passage tự soạn của một kỹ năng theo thứ tự làm: [{ src, set, part, name, label, title, href, day }], day là ngày làm lần đầu ('' = chưa)
  function ieltsOwnParts(ielts, skill, index) {
    const st = normalizeIelts(ielts);
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const ix = index === undefined ? IELTS_OWN_INDEX : index;
    const out = [];
    ((ix && ix.tests) || []).filter(x => x && x.skill === sk).forEach(x => (x.parts || []).forEach((p, i) => {
      const days = st.ownRuns.filter(r => r.set === x.id && (r.part === i || r.part === null) && isDay(r.day)).map(r => r.day).sort();
      out.push({ src: 'tu-soan', set: x.id, part: i, name: x.name, title: p.title || '', label: x.name + ' · ' + IELTS_SKILLS[sk].sections[i][0], href: '#/ielts/de/lam/' + encodeURIComponent(x.id) + '?part=' + i, day: days[0] || '' });
    }));
    return out;
  }
  // Phần kế tiếp của hạn mức tuần: bài tự soạn chưa làm, hết thì Part/Passage đầu hàng luyện trong sách. null = hết kho.
  function ieltsLRNext(ielts, skill) {
    const sk = skill === 'reading' ? 'reading' : 'listening';
    return ieltsOwnParts(ielts, sk).find(x => !x.day) || ieltsPracticeQueue(ielts, sk)[0] || null;
  }
  // Tên bài Nghe, Đọc đang làm dở mà nút "Làm" sẽ mở (cùng thứ tự với ieltsLRNextHref), '' = không có
  function ieltsLROpenName(ielts) {
    const st = normalizeIelts(ielts), a = st.active;
    if (!a || !IELTS_SKILLS[a.skill]) return st.ownDraft ? String(st.ownDraft.name || '') : '';
    const sec = Number.isInteger(a.section) && IELTS_SKILLS[a.skill].sections[a.section];
    return String(a.name || '') + (sec ? ' · ' + sec[0] : '');
  }
  // Nút "Làm" của bước IELTS: bài đang dở trước (sách rồi tự soạn), không có thì phần kế tiếp của kỹ năng
  function ieltsLRNextHref(ielts, skill) {
    const st = normalizeIelts(ielts);
    if (st.active && IELTS_SKILLS[st.active.skill]) return '#/ielts/lam/' + st.active.skill;
    const d = st.ownDraft;
    if (d) return '#/ielts/de/lam/' + encodeURIComponent(d.set) + (d.part === null || d.part === undefined ? '' : '?part=' + d.part);
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const x = ieltsLRNext(st, sk);
    return x && x.src === 'tu-soan' ? x.href : '#/ielts/lam/' + sk;
  }
  function ieltsLRDose(ielts, set, today, focusSkill, ownIndex) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    const ws = weekKey(k);
    const ready = ieltsReadyDate(set);
    const q3 = monthEndBefore(ready, 3);
    const end = k <= ready ? ready : ieltsExamDate(set);
    // Tuần có ngày trước kế hoạch nghiêm (01/01/2027 là thứ Sáu) chỉ tính phần ngày còn lại
    const start = addDays(IELTS_WARMUP.end, 1);
    const wOf = w => (w > q3 ? IELTS_LR_DOSE.q3Weight : 1) * Math.max(0, diffDays(w < start ? start : w, addDays(w, 6)) + 1) / 7;
    let sumW = 0;
    for (let w = ws; w <= end; w = addDays(w, 7)) sumW += wOf(w);
    const out = { week: ws, ready, q3, end, skills: {}, today: null, none: true };
    ['listening', 'reading'].forEach(sk => {
      const tests = ieltsPracticeTests(st, sk).filter(x => !x.noKey);
      const units = {};   // mã phần → ngày làm lần đầu ('' = chưa làm)
      const cong = [];    // các phần của đề cộng đồng theo thứ tự làm: [mã phần, số Part/Passage]
      tests.forEach(x => {
        const whole = sk === 'listening' && (x.audio || []).filter(Boolean).length === 1;
        const skip = Array.isArray(x.skipSecs) ? x.skipSecs : [];
        const secs = IELTS_SKILLS[sk].sections.map((_, i) => i).filter(i => !skip.includes(i));
        (whole ? ['all'] : secs).forEach(i => { const u = x.canon + '#' + i; units[u] = ''; if (x.cong) cong.push([u, whole ? secs.length : 1]); });
      });
      st.attempts.filter(a => a && a.skill === sk && isDay(a.day)).slice().sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0)).forEach(a => {
        const canon = ieltsCanonTest(sk, a.name);
        const keys = units[canon + '#all'] !== undefined ? [canon + '#all'] : ieltsAttemptSections(a).map(i => canon + '#' + i);
        keys.forEach(u => { if (units[u] === '' || (units[u] && a.day < units[u])) units[u] = a.day; });
      });
      const own = ieltsOwnParts(st, sk, ownIndex), ownLeft = own.filter(x => !x.day).length;
      const days = own.map(x => x.day).concat(Object.values(units));
      const weekDone = days.filter(d => d && d >= ws).length;
      const before = days.filter(d => d && d >= ws && d < k).length;
      if (days.length) out.none = false;
      // Đi hết các tuần với `left` phần còn lại: hạn mức tuần này, ngày dự kiến hết kho (tuần này làm nốt hạn mức, các tuần sau chia
      // lại theo đúng cách trên; null là không kịp mốc) và số phần còn dư ở mốc
      const run = left => {
        const left0 = left + weekDone;
        const need = left0 > 0 && sumW > 0 ? Math.max(1, Math.ceil(left0 * wOf(ws) / sumW)) : 0;
        const quota = Math.min(need && focusSkill === sk ? need + 1 : need, IELTS_LR_DOSE.max, left0);
        let rem = left0 - Math.max(quota, weekDone), finish = left ? null : k, ownFinish = ownLeft ? null : k;
        for (let w = ws, sw = sumW; finish === null && w <= end; w = addDays(w, 7)) {
          if (w > ws) rem -= Math.min(IELTS_LR_DOSE.max, sw > 0 ? Math.max(1, Math.ceil(rem * wOf(w) / sw)) : 0);
          const till = addDays(w, 6) < end ? addDays(w, 6) : end;
          if (ownFinish === null && left - Math.max(0, rem) >= ownLeft) ownFinish = till;
          if (rem <= 0) finish = till;
          sw -= wOf(w);
        }
        return { left, left0, need, quota, rem, finish, ownFinish };
      };
      // Không kịp mốc thì bớt dần phần đề cộng đồng, từ cuối hàng lên, tới khi kịp hoặc hết đề cộng đồng để bớt
      const congLeft = cong.filter(x => !units[x[0]]), all0 = days.filter(d => !d).length;
      let cut = 0, r = run(all0);
      while (r.finish === null && cut < congLeft.length) { cut = Math.min(congLeft.length, cut + Math.max(1, r.rem)); r = run(all0 - cut); }
      const over = congLeft.slice(congLeft.length - cut).reduce((a, x) => a + x[1], 0);
      const { left, left0, need, quota, finish, ownFinish } = r;
      out.skills[sk] = { total: days.length, own: { total: own.length, left: ownLeft, finish: ownFinish }, left, left0, quota, before, doneToday: days.filter(d => d === k).length, rest: Math.max(0, quota - before), finish, capped: need > IELTS_LR_DOSE.max, over };
    });
    const daysLeft = diffDays(k < start ? start : k, addDays(ws, 6)) + 1;
    const L = out.skills.listening, R = out.skills.reading;
    const all = L.rest + R.rest;
    if (all > 0) {
      // Bằng nhau thì kỹ năng đã làm ít hơn so với hạn mức đi trước (Listening, Reading xen kẽ), rồi tới kỹ năng tập trung
      const ratio = x => (x.quota ? x.before / x.quota : 1);
      const pick = L.rest !== R.rest ? (L.rest > R.rest ? 'listening' : 'reading')
        : ratio(L) !== ratio(R) ? (ratio(L) < ratio(R) ? 'listening' : 'reading')
        : (focusSkill === 'listening' || focusSkill === 'reading' ? focusSkill : (L.left >= R.left ? 'listening' : 'reading'));
      // Chia đều phần còn lại cho các ngày còn lại của tuần, làm tròn: bỏ lỡ một ngày thì phần dư dồn về cuối tuần
      const n = Math.min(out.skills[pick].rest, Math.max(1, daysLeft <= 1 ? all : Math.round(all / daysLeft)));
      // nOwn: trong n phần hôm nay có mấy phần là bài tự soạn (đi trước), còn lại lấy trong sách
      out.today = { skill: pick, n, nOwn: Math.min(n, out.skills[pick].own.left), unit: IELTS_LR_DOSE.unit[pick], minutes: n * IELTS_LR_DOSE.min[pick] };
    }
    return out;
  }
  // Tên việc của bước IELTS trong ngày: "làm 1 Part tự soạn", "làm 2 Passage trong sách", "làm 2 Part (1 tự soạn, 1 trong sách)"
  function ieltsLRStepLabel(dose) {
    const t = dose && dose.today;
    if (!t) return '';
    const src = t.nOwn >= t.n ? ' tự soạn' : t.nOwn > 0 ? ' (' + t.nOwn + ' tự soạn, ' + (t.n - t.nOwn) + ' trong sách)' : ' trong sách';
    return 'IELTS ' + IELTS_SKILLS[t.skill].label + ': làm ' + t.n + ' ' + t.unit + src;
  }
  function ieltsLRDoseText(dose) {
    if (!dose || dose.none) return '';
    const L = dose.skills.listening, R = dose.skills.reading;
    const wk = sk => { const x = dose.skills[sk]; return x.quota ? (x.before + x.doneToday) + '/' + x.quota + ' ' + IELTS_LR_DOSE.unit[sk] + ' ' + IELTS_SKILLS[sk].label : ''; };
    const parts = ['listening', 'reading'].map(wk).filter(Boolean);
    const vi = d => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
    if (!L.left0 && !R.left0) return 'Đã làm hết kho luyện trong sách. Luyện tiếp bằng Ôn câu sai, Luyện đọc và Nghe chép trên audio đã làm';
    return (parts.length ? 'Tuần này ' + parts.join(', ') : 'Tuần này đã đủ phần sách') +
      ' · kho luyện còn ' + L.left + ' Part, ' + R.left + ' Passage, chia đều tới ' + vi(dose.end) + (dose.end === dose.ready ? ' (từ Q3 thi thử mỗi tuần nên bớt một nửa)' : '') +
      (L.over || R.over ? '; thêm ' + [L.over && L.over + ' Part', R.over && R.over + ' Passage'].filter(Boolean).join(', ') + ' cộng đồng để làm thêm, ngoài lịch' : '');
  }
  // Khối lượng kho đề để chia lịch và đo tiến độ (docs/chia-viec-22-12.md): mảng { id, label, unit, total, done, minPer, href }.
  // Chỉ tính phần để luyện: Cambridge 15 trở lên giữ cho thi thử và Cambridge 1–9 không nằm trong đây. Hàng có noKey là đề
  // sách không kèm đáp án, web không giao vào hạn mức. Hàng Listening, Reading của sách và tự soạn chung một hạn mức tuần, bài tự
  // soạn làm trước: finish là ngày dự kiến hết riêng hàng đó, perDay là phần của hàng trong nhịp chung mỗi ngày (cộng hai hàng ra
  // đúng nhịp chung, tính từ nay hoặc từ 01/01/2027).
  // ctx: { today, settings, index: tu-soan/muc-luc.json, ws: tu-soan/viet-noi.json, books: lần quét thư mục sách }, thiếu mục nào
  // thì bỏ hàng của mục đó. Phút: Part, Passage theo hạn mức tuần; Writing gồm 10 phút xem lại như kế hoạch ngày.
  const IELTS_WS_PACE = 6 / 7;   // Viết, Nói: bài mỗi ngày theo kế hoạch (nghỉ ngày thi thử)
  function ieltsBankWorkload(ielts, ctx) {
    const st = normalizeIelts(ielts);
    const c = ctx || {};
    const out = [];
    const add = (id, label, unit, total, done, minPer, href, more) => { if (total > 0) out.push(Object.assign({ id, label, unit, total, done: Math.min(done, total), minPer, href }, more || {})); };
    const dose = ieltsLRDose(st, c.settings || {}, c.today, '', c.index || undefined);
    const k = toDayKey(c.today === undefined ? dayKey() : c.today);
    const from = k > IELTS_WARMUP.end ? k : addDays(IELTS_WARMUP.end, 1);
    ['listening', 'reading'].forEach(sk => {
      const L = sk === 'listening', unit = IELTS_LR_DOSE.unit[sk], ten = L ? 'Nghe' : 'Đọc', min = IELTS_LR_DOSE.min[sk];
      const nSec = IELTS_SKILLS[sk].sections.length;
      const seen = ieltsDoneSections(st, sk);
      const kho = '#/ielts/ky-nang/' + (L ? 'nghe' : 'doc') + '?tab=kho';
      const sum = { key: [0, 0], noKey: [0, 0] };
      ieltsPracticeTests(st, sk).forEach(x => {
        const skip = Array.isArray(x.skipSecs) ? x.skipSecs : [];
        const d = (seen[x.canon] || []).filter(i => !skip.includes(i)).length;
        const s = sum[x.noKey ? 'noKey' : 'key'];
        s[0] += nSec - skip.length;
        // Đề chỉ có một file nghe thì làm cả đề một lần: đã làm là đủ các Part
        s[1] += L && (x.audio || []).filter(Boolean).length === 1 && d ? nSec - skip.length : d;
      });
      const d = dose.skills[sk], span = Math.max(1, diffDays(from, d.finish || dose.end) + 1);
      const share = n => Math.round(1000 * Math.max(0, n) / span) / 1000;
      add('sach-' + (L ? 'nghe' : 'doc'), ten + ': ' + unit + ' trong sách luyện', unit, sum.key[0] - d.over, sum.key[1], min, kho, { finish: d.finish, perDay: share(d.left - d.own.left) });
      add('tu-soan-' + (L ? 'nghe' : 'doc'), ten + ': ' + unit + ' tự soạn, có chữa từng câu', unit, d.own.total, d.own.total - d.own.left, min, kho, { finish: d.own.finish, perDay: share(d.own.left) });
      add('khong-dap-an-' + (L ? 'nghe' : 'doc'), ten + ': ' + unit + ' chưa có đáp án', unit, sum.noKey[0], sum.noKey[1], min, kho, { noKey: true });
      add('them-' + (L ? 'nghe' : 'doc'), ten + ': ' + unit + ' cộng đồng làm thêm', unit, d.over, 0, min, kho, { extra: true });
    });
    // Task 1 có hướng dẫn viết theo đề trong sách (mang book) đã nằm trong hàng đề sách, không đếm hai lần
    // Đề chỉ có một Task hay vài Part thì đếm đúng phần đó. Đề dự đoán (duDoan) là phần làm thêm, đếm riêng, không chia vào lịch.
    const allW = ieltsBookWSList(st, 'writing', c.books).filter(x => x.use === 'practice'), allS = ieltsBookWSList(st, 'speaking', c.books).filter(x => x.use === 'practice');
    // Viết mỗi ngày một bài, Nói mỗi ngày đủ Part 1, 2, 3 (IELTS_WS_PACE, trừ ngày thi thử), nên từ nay tới mốc sẵn sàng chỉ còn
    // chừng này chỗ. Đề chính thức và bài có hướng dẫn xếp trước, đề cộng đồng lấp phần còn lại. Số còn dư ra hàng "làm thêm" (extra):
    // vẫn mở làm được, chỉ không bắt lịch báo trễ vì một kho không ai làm hết.
    const ready = ieltsReadyDate(c.settings || {}), room = Math.floor(Math.max(0, diffDays(from, ready) + 1) * IELTS_WS_PACE);
    const ownW = new Set(st.writing.map(a => a.own).filter(Boolean)), ws = ((c.ws && c.ws.writing) || []).filter(x => !x.book);
    const said = new Set(st.sOne.map(x => String(x.id))), ss = (c.ws && c.ws.speaking) || [];
    const wsDone = ws.filter(x => ownW.has(x.id)).length, ssDone = ss.filter(x => [1, 2, 3].every(p => said.has(x.id + ':' + p + ':0'))).length;
    const cnt = (xs, u, f) => xs.filter(x => !x.duDoan && x.units.includes(u) && (!f || f(x))).length;
    const W = [1, 2].map(t => ({ t, done: cnt(allW, t, x => x.done[t]), must: cnt(allW, t, x => !x.done[t] && !x.cong), more: cnt(allW, t, x => !x.done[t] && x.cong) }));
    const more = W[0].more + W[1].more, take = Math.min(more, Math.max(0, room - W[0].must - W[1].must - (ws.length - wsDone)));
    W[0].take = more ? Math.min(W[0].more, Math.round(take * W[0].more / more)) : 0;
    W[1].take = take - W[0].take;
    W.forEach(w => add('sach-viet-' + w.t, 'Viết: đề ' + IELTS_W_TASKS[w.t].label + ' trong sách', 'bài', w.done + w.must + w.take, w.done, IELTS_W_TASKS[w.t].minutes + 10, '#/ielts/ky-nang/viet?tab=kho'));
    // Nói: đề chỉ có Part 1 đi cùng thẻ Part 2 và Part 3 của đề khác trong một buổi, nên số buổi còn lại = Part còn nhiều đề nhất
    const top = f => Math.max(0, ...[1, 2, 3].map(p => cnt(allS, p, f && (x => f(x, p)))));
    const sAll = top(), sLeft = top((x, p) => !x.done[p]), sTake = Math.min(sLeft, Math.max(top((x, p) => !x.done[p] && !x.cong), room - (ss.length - ssDone)));
    add('sach-noi', 'Nói: bộ câu hỏi trong sách', 'bộ', sAll - sLeft + sTake, sAll - sLeft, 20, '#/ielts/ky-nang/noi?tab=kho');
    add('them-viet', 'Viết: đề cộng đồng làm thêm', 'bài', more - take, 0, 45, '#/ielts/ky-nang/viet?tab=kho', { extra: true });
    add('them-noi', 'Nói: bộ câu hỏi cộng đồng làm thêm', 'bộ', sLeft - sTake, 0, 20, '#/ielts/ky-nang/noi?tab=kho', { extra: true });
    const whole = x => x.units.every(u => x.done[u]);
    const fcW = allW.filter(x => x.duDoan), fcS = allS.filter(x => x.duDoan);
    const nU = (xs, f) => xs.reduce((a, x) => a + x.units.filter(u => !f || x.done[u]).length, 0);
    add('du-doan-viet', 'Viết: đề dự đoán 2026', 'bài', nU(fcW), nU(fcW, true), 45, '#/ielts/ky-nang/viet?tab=kho', { extra: true });
    add('du-doan-noi', 'Nói: bộ câu hỏi dự đoán 2026', 'bộ', fcS.length, fcS.filter(whole).length, 12, '#/ielts/ky-nang/noi?tab=kho', { extra: true });
    add('tu-soan-viet', 'Viết: bài có hướng dẫn', 'bài', ws.length, wsDone, 50, '#/ielts/ky-nang/viet?tab=kho');
    add('tu-soan-noi', 'Nói: bộ luyện từng câu', 'bộ', ss.length, ssDone, 20, '#/ielts/ky-nang/noi?tab=kho');
    return out;
  }
  // File nghe của đề Cambridge dùng cho Nghe chép được không. Nghe chép trước khi làm như đề là mất đề:
  // 'done' đã làm phần đó (chép thoải mái), 'test-first' đề luyện chưa làm (làm như đề trước), 'mock' để dành thi thử,
  // 'free' không thuộc đề nào (podcast, TED, VOA…).
  function ieltsAudioUse(ielts, rel) {
    const st = normalizeIelts(ielts);
    const r = String(rel || '');
    // Đề cũ (Cambridge 1–9) không nằm trong lịch nên chép lúc nào cũng được
    const libs = Object.values(st.library).filter(l => l && l.skill === 'listening' && (l.audio || []).includes(r) && !ieltsIsOldTest(l.name));
    if (!libs.length) return { use: 'free' };
    const seen = ieltsDoneSections(st, 'listening');
    // Một file có thể gồm nhiều Part, nhiều đề (Plus 2): còn phần nào chưa làm thì chưa cho chép
    const rows = [].concat(...libs.map(x => {
      const audio = x.audio || [];
      const whole = audio.filter(Boolean).length === 1;
      const idx = whole ? [0, 1, 2, 3] : audio.map((a, i) => (a === r ? i : -1)).filter(i => i >= 0);
      const done = seen[ieltsCanonTest('listening', x.name)] || [];
      const left = idx.filter(i => !done.includes(i));
      return [{ x, whole, idx, left, mock: ieltsBookUse(ieltsBookNum(x.book, x.name)) === 'mock', name: x.name + (whole || idx.length > 1 ? '' : ' · Part ' + (idx[0] + 1)) }];
    }));
    const open = rows.filter(q => q.left.length);
    if (!open.length) return { use: 'done', name: rows[0].name, libId: rows[0].x.id };
    const q = open.find(y => y.mock) || open[0];
    if (q.mock) return { use: 'mock', name: q.name, libId: q.x.id };
    return { use: 'test-first', name: q.name, libId: q.x.id, href: '#/ielts/lam/listening?lib=' + encodeURIComponent(q.x.id) + (q.whole ? '' : '&sec=' + q.left[0]) };
  }
  // Đề Writing/Speaking trong sách Cambridge ("Test N - Writing va Speaking.pdf"), mã 'cam<sách>-t<test>'.
  // Writing: thi thử lấy đề cùng Test với Reading, nên đề 15+ mà Reading chưa làm thì giữ cho thi thử (reserved);
  // Test đã dùng trong một buổi thi thử thì coi như đã viết. Speaking thi thử dùng giám khảo AI nên không giữ.
  function ieltsBookRef(bookNum, testNum) { return 'cam' + Number(bookNum) + '-t' + Number(testNum); }
  // books (lần quét thư mục, không bắt buộc): thêm đề Writing/Speaking khai trong de.json, xếp sau bộ Cambridge.
  // Kỳ của đề dự đoán ("Q3/2026") thành số để xếp kỳ mới trước
  const wsKy = x => { const m = String((x && x.duDoan) || '').match(/q(\d)\D+(\d{4})/i); return m ? Number(m[2]) * 10 + Number(m[1]) : 0; };
  // Đề còn phần này để làm: có Task hoặc Part đó, chưa làm, không phải đề cũ, không giữ cho thi thử
  const wsOpen = u => x => x.use !== 'old' && !x.reserved && x.units.includes(Number(u)) && !x.done[Number(u)];
  function ieltsBookWSList(ielts, kind, books) {
    const st = normalizeIelts(ielts);
    const sk = kind === 'speaking' ? 'speaking' : 'writing';
    const seen = {};
    Object.values(st.library).forEach(x => {
      if (!x || !x.wsPdf) return;
      const b = ieltsBookNum(x.book, x.name), n = Number(x.testNum) || ieltsTestNumOf(x.name);
      if (!b || !n) return;
      const ref = ieltsBookRef(b, n);
      if (!seen[ref]) seen[ref] = { ref, bookNum: b, testNum: n, units: sk === 'writing' ? [1, 2] : [1, 2, 3], name: 'Cambridge ' + b + ' Test ' + n, wsPdf: x.wsPdf, wsPage: 0, samplePdf: x.samplePdf || '', samplePage: 0, book: x.book || '' };
    });
    // Đề chỉ có vài phần: units là các Task hoặc Part đề có; không có phần nào của kỹ năng này thì không vào danh sách
    (books ? ieltsManifestTests(books).ws : st.wsExt).forEach(e => {
      const units = ieltsWsUnits(e, sk);
      if (!seen[e.ref] && units.length) seen[e.ref] = Object.assign({ bookNum: 0 }, e, { units });
    });
    const done = {};
    (sk === 'writing' ? st.writing : st.speaking).forEach(w => {
      if (!w.bookRef) return;
      (done[w.bookRef] = done[w.bookRef] || {})[sk === 'writing' ? Number(w.task) : Number(w.part)] = true;
    });
    const usedR = new Set(st.attempts.filter(a => a.skill === 'reading').map(a => ieltsCanonTest('reading', a.name)));
    // Test đã thi Reading trong lần thi thử: Writing cùng Test tính là đã viết khi lần đó có đủ hai Task; thi riêng từng kỹ
    // năng mà chưa tới Writing thì vẫn để dành (mockWait). Writing lần đó lấy đề của Test khác thì Test này coi như chưa dùng.
    const mockR = new Set(), mockWait = new Set();
    st.fullMocks.forEach(f => {
      const a = f.r ? st.attempts.find(z => z.id === f.r) : null;
      if (!a) return;
      const rc = ieltsCanonTest('reading', a.name);
      if (!(f.w1 && f.w2)) { mockWait.add(rc); return; }
      const w = st.writing.find(z => z.id === f.w1);
      if (!w || !w.bookRef || 'reading:' + w.bookRef === rc) mockR.add(rc);
    });
    return Object.values(seen).map(x => {
      const use = x.old ? 'old' : x.ext ? 'practice' : ieltsBookUse(x.bookNum);
      const rc = 'reading:cam' + x.bookNum + '-t' + x.testNum;
      const d = Object.assign({}, done[x.ref] || {});
      if (sk === 'writing' && mockR.has(rc)) { d[1] = true; d[2] = true; }
      return Object.assign({}, x, { use, reserved: sk === 'writing' && use === 'mock' && (!usedR.has(rc) || (mockWait.has(rc) && !mockR.has(rc))), done: d, inMock: sk === 'writing' && mockR.has(rc) });
    }).sort((a, b) => ((a.use === 'old') - (b.use === 'old')) || (a.reserved - b.reserved) || ((a.use === 'mock') - (b.use === 'mock')) || (!!a.duDoan - !!b.duDoan) || (!!a.cong - !!b.cong) || (!!a.ext - !!b.ext) || (a.hang || 0) - (b.hang || 0) || a.bookNum - b.bookNum || wsKy(b) - wsKy(a) || String(a.book).localeCompare(String(b.book)) || a.testNum - b.testNum);
  }
  // Đề khai ghép Task 1 + Task 2 đặt tên theo hình Task 1 ("Vol 1 · Test 9: Snow depth…"). Mở Task 2 thì gọi theo chính lời đề Task 2.
  function ieltsWSTaskName(x, task, prompt) {
    const name = String((x && x.name) || ''), i = name.indexOf(': '), w = String(prompt || '').trim().split(/\s+/).filter(Boolean);
    if (Number(task) !== 2 || i < 0 || !w.length || !x.ext || !(x.units || []).includes(1)) return name;
    return name.slice(0, i + 2) + w.slice(0, 8).join(' ').replace(/[,.;:?!]+$/, '') + (w.length > 8 ? '…' : '');
  }
  // Đề kế tiếp chưa làm phần này (Task 1|2 hoặc Part 1|2|3), bỏ đề đang giữ cho thi thử
  function ieltsBookWSNext(ielts, kind, unit, books) {
    return ieltsBookWSList(ielts, kind, books).find(wsOpen(unit)) || null;
  }
  // 19/12: đề Writing/Speaking cho bước kế hoạch lấy từ sách trước, hết đề trong sách mới để AI soạn.
  // mode 'dau-vao' (bài đầu vào): quyển Cambridge mới nhất của kho luyện, Test nhỏ nhất, giống ieltsBaselinePick của L/R,
  // để luyện thường ngày đi từ Cambridge 10 lên không đụng lại. mode khác: đề kế tiếp (ieltsBookWSNext).
  // Trả về null khi không còn đề phù hợp, khi đó bên gọi chuyển sang đề AI soạn.
  function ieltsBookWSPick(ielts, kind, unit, books, mode) {
    const list = ieltsBookWSList(ielts, kind, books).filter(wsOpen(unit));
    if (mode === 'dau-vao') {
      // Chỉ quyển luyện (Cambridge 10–14): Speaking không giữ đề 15+ cho thi thử nhưng bài đầu vào vẫn không lấy đề thi thử
      const cam = list.filter(x => !x.ext && x.bookNum && x.use === 'practice').sort((a, b) => b.bookNum - a.bookNum || a.testNum - b.testNum);
      return cam[0] || list.find(x => x.use !== 'mock' && !x.duDoan) || null;
    }
    return list[0] || null;
  }
  // 22/12/2026: hình của đề Task 1 (biểu đồ, bảng, bản đồ, quy trình) luôn cắt thẳng từ PDF sách, web không vẽ lại và AI không
  // soạn đề thay. figs là data/ielts/hinh-sach.json: w1[mã đề] = { type, fig }, rieng[mã hình] = { pdf, src, fig }.
  function ieltsFigEntry(figs, ma) {
    const own = (o, k) => (o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
    return own(figs && figs.rieng, ma) || own(figs && figs.w1, ma) || null;
  }
  // Dạng của một đề Writing trong sách: Task 1 theo hình đã xem (hinh-sach.json), chưa có thì theo lần AI đọc đề (cache)
  function ieltsBookWType(ref, task, figs, cache) {
    const t = Number(task) === 1 ? 1 : 2;
    const e = t === 1 && figs && figs.w1 ? ieltsFigEntry({ w1: figs.w1 }, ref) : null;
    if (e && ieltsWType(1, e.type)) return e.type;
    const w = cache && cache[ref] && cache[ref]['w' + t];
    return w && ieltsWType(t, w.type) ? w.type : '';
  }
  // Đề Writing mà bước kế hoạch mở. o: { type, figs, cache, mode }. → { ref, other: true khi hết đề đúng dạng nên lấy dạng khác }.
  // Hết đề mới: Task 1 không có đề AI soạn (hình phải là hình thật) nên viết lại đề cũ có band thấp nhất, lâu chưa viết nhất
  // → { redo: mã bài gốc }; Task 2 trả null để bên gọi dùng đề AI soạn.
  function ieltsBookWPlan(ielts, task, books, o) {
    const c = o || {};
    const t = Number(task) === 1 ? 1 : 2;
    if (c.mode === 'dau-vao') { const x = ieltsBookWSPick(ielts, 'writing', t, books, 'dau-vao'); return x ? { ref: x.ref } : null; }
    const open = ieltsBookWSList(ielts, 'writing', books).filter(wsOpen(t));
    const hit = c.type ? open.find(x => ieltsBookWType(x.ref, t, c.figs, c.cache) === c.type) : open[0];
    if (hit) return { ref: hit.ref };
    if (t !== 1) return null;
    if (open.length) return { ref: open[0].ref, other: true };
    const list = ieltsWSList(ielts, 'writing').filter(a => Number(a.task) === 1);
    const roots = list.filter(a => !a.redoOf).map(a => {
      const tries = list.filter(x => x.id === a.id || x.redoOf === a.id).sort((x, y) => (Number(y.t) || 0) - (Number(x.t) || 0));
      const last = tries.find(x => x.result && ieltsIsBand(x.result.band));
      return { id: a.id, type: a.type, band: last ? Number(last.result.band) : 0, t: Number(tries[0].t) || 0 };
    }).sort((x, y) => x.band - y.band || x.t - y.t);
    const r = roots.find(x => !c.type || x.type === c.type) || roots[0];
    return r ? { redo: r.id } : null;
  }
  // Khung đoạn của bài viết có hướng dẫn: Task 2 theo dạng đề; Task 1 bản đồ, quy trình có khung riêng vì không có số liệu để so sánh
  function ieltsGuideFrames(frames, p) {
    const f = frames && typeof frames === 'object' ? frames : {};
    const x = Number(p.task) === 1 ? f['1-' + p.type] || f['1'] : f[p.type];
    return Array.isArray(x) ? x : [];
  }
  // Bài viết có hướng dẫn còn mới: chưa làm; bài theo đề trong sách (book) thì sách phải có trên máy và Task đó chưa viết
  function ieltsGuideFresh(ielts, list, books) {
    const st = normalizeIelts(ielts);
    const all = Array.isArray(list) ? list : [];
    const used = new Set(st.writing.map(a => a.own).filter(Boolean));
    const book = {};
    if (all.some(p => p && p.book)) ieltsBookWSList(st, 'writing', books).forEach(x => { book[x.ref] = x; });
    return all.filter(p => p && !used.has(p.id) && (!p.book || (!!book[p.book] && book[p.book].units.includes(Number(p.task)) && !book[p.book].done[Number(p.task)])));
  }
  // Đường dẫn bước kế hoạch Writing/Speaking: trang đề trong sách tự mở đề kế tiếp (de=tiep) hoặc đề đầu vào (de=dau-vao)
  function ieltsWSPlanHref(kind, unit, opt) {
    const o = opt || {};
    if (kind === 'speaking') return '#/ielts/speaking/lam?part=' + (Number(unit) || 2) + '&nguon=sach&de=' + (o.de || 'tiep');
    return '#/ielts/writing/lam?task=' + (Number(unit) === 1 ? 1 : 2) + (o.type ? '&type=' + encodeURIComponent(o.type) : '') + '&nguon=sach&de=' + (o.de || 'tiep');
  }

  // Ảnh một trang PDF sách do server cắt sẵn (server/hinh-sach.js)
  function ieltsPageImgUrl(rel, page) {
    return rel ? '/api/ielts/hinh?ma=&pdf=' + encodeURIComponent(rel) + '&p=' + Math.max(1, Math.round(Number(page) || 1)) : '';
  }
  // Trình duyệt điện thoại không hiện PDF trong khung: Chrome Android chỉ cho tải về, Safari iPhone chỉ ra trang đầu.
  // Mở từ máy khác (remote) bằng màn cảm ứng, hoặc trình duyệt báo không xem được PDF, thì khung đề dùng ảnh trang sách.
  function pdfAsImage(o) {
    return !!(o && o.remote && (o.coarse || o.viewer === false));
  }

  // Kệ sách trên máy: vai trò từng cuốn để học không trùng (một cuốn học chính mỗi mảng, cuốn khác học phần còn thiếu
  // hoặc chỉ tra cứu). Khớp theo tên file.
  const IELTS_SHELF_AREAS = [
    { id: 'test', label: 'Đề luyện thêm ngoài bộ Cambridge' },
    { id: 'course', label: 'Giáo trình 4 kỹ năng' },
    { id: 'skills', label: 'Luyện riêng từng kỹ năng' },
    { id: 'grammar', label: 'Ngữ pháp' },
    { id: 'vocab', label: 'Từ vựng, collocation' },
    { id: 'pron', label: 'Phát âm' },
    { id: 'c1', label: 'Đề mẫu C1 Advanced (Cambridge)' },
    { id: 'official', label: 'Tài liệu chính thức (ielts.org, Cambridge English, IDP)' },
    { id: 'other', label: 'Tài liệu khác' },
  ];
  const IELTS_SHELF_ROLE = { main: 'Học chính', next: 'Học sau', pick: 'Chọn một', ref: 'Tra cứu', extra: 'Khi cần' };
  const IELTS_SHELF_RULES = [
    // Bổ sung 19/12 (Codex tải): ghi rõ file nào đã gắn vào đề, file nào chỉ tham khảo, file nào thuộc đề để dành thi thử
    { re: /australias? lost giants/i, area: 'test', role: 'extra', note: 'Passage 2 của Official Guide Test 6, bản dàn trang lại vì file sách thiếu trang in 255–258. Web tự mở file này khi làm Passage 2 của đề đó, đáp án vẫn theo trang 390 của sách.' },
    { re: /mike wattie/i, area: 'other', role: 'ref', note: 'Bài mẫu Writing Cambridge 20 của một giáo viên độc lập, không phải bài mẫu chính thức nên không dùng làm mốc band. Cambridge 20 để dành thi thử: chỉ mở sau khi đã làm đề đó.' },
    { re: /robots and us/i, area: 'other', role: 'ref', note: 'Giải thích cộng đồng cho Cambridge 20 Test 3 Passage 3, ghi câu 27 A, 28 C (bản đáp án gõ lại bị lỗi số câu). Cambridge 20 để dành thi thử: chỉ mở sau khi đã làm đề đó.' },
    { re: /ieltsmaterial/i, area: 'other', role: 'ref', note: 'Câu trả lời mẫu Speaking dạng văn bản của trang cộng đồng, không có band do giám khảo xác nhận. Chỉ tham khảo cách triển khai ý.' },
    { re: /luu tru - cambridge ielts 0/i, area: 'other', role: 'extra', note: 'Cambridge 1–9: đề cũ để tham khảo, không vào kế hoạch, kho luyện hay thi thử (kế hoạch chỉ dùng Cambridge 10 trở lên). Cambridge 4 thiếu transcript và bài mẫu.' },
    { re: /official cambridge guide/i, area: 'test', role: 'main', note: '8 đề luyện đủ 4 kỹ năng, kèm phần hướng dẫn từng dạng câu. Test 6 Reading Passage 2 mở bản bổ sung vì file sách thiếu trang in 255–258.' },
    { re: /ielts trainer/i, area: 'test', role: 'main', note: 'Đề luyện có hướng dẫn và giải thích đáp án (Test 1–2 là phần hướng dẫn, Test 3–6 là đề trọn).' },
    { re: /mindset/i, area: 'course', role: 'pick', note: 'Giáo trình theo kỹ năng, có audio. Mindset 3 và Complete 6.5–7.5 cùng mục tiêu, chọn một cuốn để khỏi học trùng. Unit đã gắn vào bài chiến thuật và bài học theo dạng câu.' },
    { re: /complete ielts/i, area: 'course', role: 'pick', note: 'Giáo trình theo chủ đề, có audio, bản không đáp án. Complete 6.5–7.5 và Mindset 3 cùng mục tiêu, chọn một cuốn để khỏi học trùng. Unit đã gắn vào bài chiến thuật và bài học theo dạng câu.' },
    { re: /collins\/listening for ielts/i, area: 'skills', role: 'extra', note: 'Sách luyện Listening theo dạng câu, ấn bản 1 (2011), đã có audio đúng ấn bản (CD1, CD2). 11 unit gắn vào bài chiến thuật Listening theo dạng câu, đề thực hành Unit 12 đã vào kho luyện.' },
    { re: /collins/i, area: 'skills', role: 'extra', note: 'Sách luyện riêng một kỹ năng, học khi kỹ năng đó là điểm yếu trong lộ trình. Từng unit gắn vào bài chiến thuật hoặc bài học cùng dạng.' },
    { re: /grammar for ielts/i, area: 'grammar', role: 'main', note: 'Ngữ pháp gắn với dạng bài IELTS, học trước. Từng unit hiện ở chủ điểm ngữ pháp cùng nội dung.' },
    { re: /advanced grammar in use/i, area: 'grammar', role: 'next', note: 'Ngữ pháp mức C1, học sau Grammar for IELTS. Từng unit hiện ở chủ điểm ngữ pháp cùng nội dung.' },
    { re: /practical english usage/i, area: 'grammar', role: 'ref', note: 'Sách tra cứu cách dùng, không học theo thứ tự.' },
    { re: /vocabulary for ielts/i, area: 'vocab', role: 'main', note: 'Từ vựng theo chủ đề và dạng bài IELTS, học trước. Từng unit hiện ở chủ đề IELTS tương ứng.' },
    { re: /vocabulary in use/i, area: 'vocab', role: 'next', note: 'Từ vựng C1 theo chủ đề, học các chủ đề còn thiếu sau Vocabulary for IELTS. Mỗi unit có album từ để nhập vào sổ.' },
    { re: /collocations in use/i, area: 'vocab', role: 'next', note: 'Collocation mức C1. Band descriptors chấm cách kết hợp từ ở cả Writing và Speaking. Mỗi unit có album cụm từ để nhập vào sổ.' },
    { re: /phrasal verbs in use/i, area: 'vocab', role: 'next', note: 'Phrasal verb mức C1, cần cho Listening và Speaking. Album của unit nhập vào tầng 5 của lộ trình từ vựng.' },
    { re: /idioms in use/i, area: 'vocab', role: 'extra', note: 'Thành ngữ, chủ yếu để nhận ra khi nghe và đọc. Mỗi unit có album idiom để nhập vào sổ.' },
    { re: /collocations dictionary/i, area: 'vocab', role: 'ref', note: 'Từ điển tra collocation khi viết và sửa bài.' },
    { re: /pronunciation in use/i, area: 'pron', role: 'main', note: 'Phát âm mức C1, có audio CD A–E. Các unit về âm cuối, đuôi -s/-ed, trọng âm và bảng âm gắn vào trang Phát âm.' },
  ];
  // Bộ đề cộng đồng (tải 23/12) làm ở trang Làm đề, Writing, Speaking. Không bày ở Tủ sách: hơn 600 file lẻ, có cả file đáp án.
  const IELTS_SHELF_SKIP = /^ielts vol\b|free practice/i;
  // Mục kệ sách từ kết quả quét thư mục: thư mục không phải bộ Cambridge đánh số, không phải nguồn nghe, không phải bộ đề cộng đồng
  function ieltsShelf(books, shelfState) {
    const sh = shelfState && typeof shelfState === 'object' ? shelfState : {};
    const areas = {};
    IELTS_SHELF_AREAS.forEach(a => { areas[a.id] = Object.assign({}, a, { items: [] }); });
    (Array.isArray(books) ? books : []).forEach(book => {
      const bn = String((book && book.name) || '');
      if (!bn || ieltsBookNum(bn) || /^nghe\b/i.test(bn) || IELTS_SHELF_SKIP.test(bn)) return;
      (book.pdfs || []).forEach(f => {
        const file = String(f.name || String(f.rel || '').split('/').pop());
        if (/^(dap[\s_-]*an|answer)/i.test(file) && !/ielts\.org/i.test(bn)) return;
        const title = file.replace(/\.pdf$/i, '');
        const rule = IELTS_SHELF_RULES.find(x => x.re.test(String(f.rel || file)));
        const area = rule ? rule.area : /c1 advanced/i.test(bn) ? 'c1' : /ielts\.org|chinh chu/i.test(bn) ? 'official'
          : /^de luyen them/i.test(bn) ? 'test' : /ielts vocabulary/i.test(bn) ? 'vocab' : 'other';
        const segs = String(f.rel || '').split('/');
        areas[area].items.push({
          rel: f.rel, title, book: bn, folder: segs.length > 2 ? segs.slice(1, -1).join('/') : '', size: Number(f.size) || 0,
          role: rule ? rule.role : '', roleLabel: rule ? IELTS_SHELF_ROLE[rule.role] : '', note: rule ? rule.note : '',
          page: sh[f.rel] && Number(sh[f.rel].page) > 0 ? Number(sh[f.rel].page) : 0, day: sh[f.rel] ? sh[f.rel].day || '' : '',
        });
      });
    });
    // Chương mẫu miễn phí (thư mục "Chuong mau") của sách đã có bản đầy đủ trên máy thì bỏ, để khỏi học trùng
    const isSample = x => /chuong mau|sample chapter/i.test(x.rel);
    Object.values(areas).forEach(a => {
      a.items = a.items.filter(x => {
        if (!isSample(x)) return true;
        const rule = IELTS_SHELF_RULES.find(r => r.re.test(x.rel));
        return !(rule && a.items.some(y => y !== x && !isSample(y) && rule.re.test(y.rel)));
      });
      a.items.forEach(x => { if (isSample(x)) x.note = (x.note ? x.note + ' ' : '') + 'Đây là chương mẫu miễn phí của nhà xuất bản, không phải cả cuốn.'; });
    });
    // Sách có đề khai trong de.json: ghi rõ bao nhiêu đề đã vào kho luyện, kỹ năng nào làm được
    const man = ieltsManifestTests(books);
    Object.values(areas).forEach(a => a.items.forEach(x => {
      const L = man.tests.filter(t => t.skill === 'listening' && t.pdf === x.rel).length;
      const R = man.tests.filter(t => t.skill === 'reading' && t.pdf === x.rel).length;
      const W = man.ws.filter(t => t.wsPdf === x.rel).length;
      if (!(L + R + W)) return;
      x.inPool = { listening: L, reading: R, ws: W };
      x.note = (x.note ? x.note + ' ' : '') + 'Đã vào kho luyện: ' + [L ? L + ' đề Listening' : '', R ? R + ' đề Reading' : '', W ? W + ' đề Writing/Speaking' : ''].filter(Boolean).join(', ')
        + '. Đề làm ở trang Làm đề và trang Writing/Speaking (mở đúng trang, có đồng hồ, chấm được); ở đây đọc phần hướng dẫn.' + (L ? '' : ' Chưa có audio nên Listening của sách này chưa làm được.');
    }));
    const order = { main: 0, pick: 1, next: 2, extra: 3, ref: 4, '': 5 };
    return IELTS_SHELF_AREAS.map(a => areas[a.id]).filter(a => a.items.length)
      .map(a => Object.assign(a, { items: a.items.sort((x, y) => order[x.role] - order[y.role] || String(x.folder + '/' + x.title).localeCompare(String(y.folder + '/' + y.title), undefined, { numeric: true, sensitivity: 'base' })) }));
  }
  // Bài mẫu chính thức trên máy (Cambridge English, IDP, ielts.org): gắn từng file vào bài chiến thuật cùng dạng câu
  // và vào trang Writing/Speaking theo tên file, nên file tải thêm sau cũng tự vào đúng chỗ. Chỉ xét thư mục tài liệu chính thức.
  const IELTS_OFFICIAL_DIR = /^(tai lieu chinh chu|tai lieu ielts\.org)$/i;
  const IELTS_OFFICIAL_L = [
    [/plan|map|diagram/, 'l-map'], [/multiple choice/, 'l-mcq'], [/matching/, 'l-matching'], [/sentence completion/, 'l-sentence'],
    [/short answer/, 'l-short'], [/(form|note|table|flow ?chart|summary) completion/, 'l-form'],
  ];
  const IELTS_OFFICIAL_R = [
    [/diagram label/, 'r-diagram'], [/identifying information|true false/, 'r-tfng'], [/writer ?s views|yes no/, 'r-ynng'],
    [/matching headings/, 'r-headings'], [/matching information/, 'r-match-info'], [/matching features/, 'r-match-features'],
    [/sentence endings/, 'r-endings'], [/multiple choice/, 'r-mcq'], [/sentence completion/, 'r-sentence'],
    [/(summary|note|table|flow ?chart) completion/, 'r-summary'], [/short answer/, 'r-short'],
  ];
  function ieltsOfficialSamples(books) {
    const out = { strategy: {}, writing: { w1: [], w2: [], samples: [], criteria: [] }, speaking: { s1: [], s2: [], s3: [], tasks: [], criteria: [] } };
    (Array.isArray(books) ? books : []).forEach(book => {
      if (!IELTS_OFFICIAL_DIR.test(String((book && book.name) || '').trim())) return;
      [].concat((book.pdfs || []).map(f => [f, false]), (book.audios || []).map(f => [f, true])).forEach(([f, audio]) => {
        const rel = String((f && f.rel) || '');
        if (!rel) return;
        // Trong thư mục tài liệu chính thức chỉ lấy phần của Cambridge English, IDP, British Council, ielts.org (bỏ audio sách như Collins)
        const seg = rel.split('/');
        if (/chinh chu/i.test(seg[0]) && !(seg.length > 2 && /cambridge|idp|british council|ielts/i.test(seg[1]))) return;
        const low = rel.toLowerCase().replace(/[_\-]+/g, ' ').replace(/flase/g, 'false').replace(/mutliple/g, 'multiple').replace(/flowchart/g, 'flow chart').replace(/\s+/g, ' ');
        const file = low.split('/').pop();
        const dirs = low.split('/').slice(0, -1).join('/');
        const skill = /listening/.test(dirs) ? 'listening' : /reading/.test(dirs) ? 'reading' : /writing/.test(dirs) ? 'writing' : /speaking/.test(dirs) ? 'speaking'
          : /listening/.test(file) ? 'listening' : /reading/.test(file) ? 'reading' : /writing/.test(file) ? 'writing' : /speaking/.test(file) ? 'speaking' : '';
        if (!skill) return;
        const kind = audio ? 'audio' : /answer sheet/.test(file) ? 'sheet' : /answer key|answers|dap an/.test(file) ? 'key' : /transcript/.test(file) ? 'transcript' : 'task';
        const src = /idp/.test(low) ? 'IDP' : /ielts\.org/.test(low) ? 'IELTS.org' : /cambridge/.test(low) ? 'Cambridge English' : 'Chính thức';
        const title = String(rel.split('/').pop()).replace(/\.[a-z0-9]+$/i, '').replace(/^\d+[_\s-]+/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
        const item = { rel, title, kind, src };
        if (f.fp) item.fp = String(f.fp);
        if (skill === 'listening' || skill === 'reading') {
          const rule = (skill === 'listening' ? IELTS_OFFICIAL_L : IELTS_OFFICIAL_R).find(r => r[0].test(file));
          const sid = rule ? rule[1] : skill === 'listening' ? 'l-tong-quan' : 'r-tong-quan';
          (out.strategy[sid] = out.strategy[sid] || []).push(item);
          return;
        }
        const ws = out[skill];
        const slot = /band descriptors|assessment criteria/.test(file) ? 'criteria'
          : skill === 'writing' ? (/sample scripts|example responses/.test(file) ? 'samples' : /task ?1/.test(file) ? 'w1' : /task ?2/.test(file) ? 'w2' : 'samples')
          : (/part ?1/.test(file) ? 's1' : /part ?2/.test(file) ? 's2' : /part ?3/.test(file) ? 's3' : 'tasks');
        ws[slot].push(item);
      });
    });
    // File giống nhau từng byte (cùng bài đăng ở Cambridge English và IDP) chỉ giữ một: ưu tiên chỗ khớp đúng dạng câu
    // (không phải bài tổng quan), rồi Cambridge English trước. Bản giữ nhớ đường dẫn bản bỏ (dupRels) để đánh dấu đã làm chung.
    const slots = [];
    Object.keys(out.strategy).forEach(k => slots.push({ list: out.strategy[k], general: /tong-quan$/.test(k) }));
    ['writing', 'speaking'].forEach(sk => Object.keys(out[sk]).forEach(k => slots.push({ list: out[sk][k], general: k === 'tasks' })));
    const byFp = {};
    slots.forEach(sl => sl.list.forEach(item => { if (item.fp) (byFp[item.fp] = byFp[item.fp] || []).push({ item, sl }); }));
    const srcRank = x => (x === 'Cambridge English' ? 0 : x === 'IELTS.org' ? 1 : x === 'IDP' ? 2 : 3);
    Object.values(byFp).forEach(g => {
      if (g.length < 2) return;
      g.sort((a, b) => a.sl.general - b.sl.general || srcRank(a.item.src) - srcRank(b.item.src) || a.item.rel.localeCompare(b.item.rel));
      const keep = g[0].item;
      keep.dupRels = g.slice(1).map(x => x.item.rel);
      keep.dupSrc = Array.from(new Set(g.slice(1).map(x => x.item.src).filter(x => x !== keep.src)));
      g.slice(1).forEach(x => { const i = x.sl.list.indexOf(x.item); if (i >= 0) x.sl.list.splice(i, 1); });
    });
    Object.keys(out.strategy).forEach(k => { if (!out.strategy[k].length) delete out.strategy[k]; });
    const order = { task: 0, sheet: 1, audio: 2, transcript: 3, key: 4 };
    const sortList = list => list.sort((a, b) => a.src.localeCompare(b.src) || order[a.kind] - order[b.kind] || a.rel.localeCompare(b.rel, undefined, { numeric: true }));
    Object.values(out.strategy).forEach(sortList);
    ['writing', 'speaking'].forEach(k => Object.values(out[k]).forEach(sortList));
    return out;
  }
  // ---------------- Unit trong sách của Tủ sách (19/12) ----------------
  // bookUnits: server ghép từ server/book-units.js với PDF có trên máy. Người học làm bài tập của unit, chấm bằng đáp án
  // cuối sách rồi chọn mức; unit vào hộp theo mức đó và tới hạn thì hiện ở phần Ôn tập của Tủ sách.
  const IELTS_UNIT_RATES = [{ q: 5, label: 'Đúng gần hết' }, { q: 3, label: 'Sai vài câu' }, { q: 1, label: 'Sai nhiều' }];
  const ieltsUnitId = (key, n) => key + ':' + n;
  const ieltsUnitHref = (pdf, n) => '#/ielts/sach?f=' + encodeURIComponent(pdf) + '&u=' + n;
  function ieltsUnitFind(bookUnits, id) {
    const m = String(id || '').match(/^([a-z]+):(\d{1,3})$/i);
    const bk = m && (Array.isArray(bookUnits) ? bookUnits : []).find(b => b && b.key === m[1]);
    const u = bk && (bk.units || []).find(x => x.n === Number(m[2]));
    return u ? { bk, u } : null;
  }
  // Unit gắn với một chỗ học (sid: g-<chủ điểm>, v-<chủ đề>, mã bài học hoặc bài chiến thuật), cùng dạng với "guide" của de.json
  function ieltsUnitGuide(bookUnits, sid) {
    const out = [];
    (Array.isArray(bookUnits) ? bookUnits : []).forEach(b => (b.units || []).forEach(u => {
      if ((u.sids || []).indexOf(sid) < 0) return;
      out.push({ sid, title: 'Unit ' + u.n + ': ' + u.title, book: b.book, pdf: b.pdf, page: u.page, unitId: ieltsUnitId(b.key, u.n), album: u.album || '' });
    }));
    return out;
  }
  // ----- Khối "Học trong sách" và "Đề mẫu chính thức" của trang bài học (21/12) -----
  // Tên sách gọn để hiện: "The Official Cambridge Guide to IELTS" → "Official Guide"
  const IELTS_BOOK_SHORT = [
    [/^the official cambridge guide to ielts/i, 'Official Guide'], [/^complete ielts bands 6\.5-7\.5/i, 'Complete IELTS 6.5–7.5'],
    [/^mindset for ielts level (\d)/i, m => 'Mindset ' + m[1]], [/^collins (reading|listening|speaking|writing) for ielts/i, m => 'Collins ' + m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()],
    [/^cambridge vocabulary for ielts advanced/i, 'Cambridge Vocabulary for IELTS Advanced'], [/^cambridge grammar for ielts/i, 'Cambridge Grammar for IELTS'],
  ];
  function ieltsBookShort(book) {
    const b = String(book || '').trim();
    for (const [re, v] of IELTS_BOOK_SHORT) { const m = b.match(re); if (m) return typeof v === 'function' ? v(m) : v; }
    return b.replace(/\s*\([^)]*\)\s*$/, '').trim();
  }
  // Tên một bài trong sách: có tên sách gọn đứng đầu; ngoặc bị cắt dở (tên quá dài) thì bỏ, ngoặc đủ thì tách thành ghi chú
  function ieltsGuideName(g) {
    const short = ieltsBookShort(g && g.book);
    let t = String((g && g.title) || '').trim();
    let detail = '';
    const open = t.indexOf(' (');
    if (open > 0) {
      const close = t.lastIndexOf(')');
      if (close > open) detail = t.slice(open + 2, close).trim();
      t = t.slice(0, open).trim();
    }
    const lead = short.split(' ').slice(0, 2).join(' ').toLowerCase();
    const name = !short || t.toLowerCase().startsWith(lead) ? t : short + ' · ' + t;
    return { name, detail, book: short };
  }
  // Xếp bài trong sách: unit tới hạn ôn → unit chưa làm → bài chưa theo dõi được → unit đã làm, chưa tới hạn. Mục đầu là bài nên học.
  function ieltsGuidePick(list, units, today) {
    const u = units || {};
    const k = isDay(today) ? today : dayKey();
    const score = g => {
      const e = g && g.unitId ? u[g.unitId] : null;
      if (!g || !g.unitId) return 2;
      if (!e) return 1;
      return e.due && e.due <= k ? 0 : 3;
    };
    return (Array.isArray(list) ? list : []).map((g, i) => ({ g, i, s: score(g) }))
      .sort((a, b) => a.s - b.s || a.i - b.i)
      .map(x => Object.assign({}, x.g, { pickWhy: x.s === 0 ? 'den-han' : x.s === 1 ? 'chua-lam' : x.s === 3 ? 'da-lam' : '' }));
  }
  // Tên dạng câu của một file bài mẫu chính thức: "Academic Reading sample task - Matching features (2)" → "matching features"
  const IELTS_OFF_FULLWORD = ['answer', 'answers', 'selecting', 'labelling', 'completion', 'phrases', 'choice', 'information', 'headings'];
  function ieltsOfficialTopic(x) {
    const rel = String((x && x.rel) || '');
    let t = String((x && x.title) || rel.split('/').pop().replace(/\.[a-z0-9]+$/i, '')).replace(/__\d+_?$/, '');
    if (/__\d+_?\.[a-z0-9]+$/i.test(rel)) t = t.replace(/\s\d+$/, '');   // bản tải trùng "(2)" của trình duyệt
    t = t.toLowerCase().replace(/[_\-]+/g, ' ').replace(/flase/g, 'false').replace(/mutliple/g, 'multiple').replace(/flowchart/g, 'flow chart').replace(/\s+/g, ' ').trim();
    t = t.replace(/^audio /, '').replace(/^free practice test /, '').replace(/^(academic )?(reading|listening) /, '').replace(/^ielts reading /, '')
      .replace(/^sample task /, '').replace(/^(academic )?(reading|listening) /, '');
    t = t.replace(/ (question|answer key|audio|transcript)$/, '').replace(/ task$/, '').replace(/ sample (\d+)$/, ' $1').replace(/\s+/g, ' ').trim();
    const w = t.split(' ');
    const last = w[w.length - 1] || '';
    if (last.length >= 3 && !IELTS_OFF_FULLWORD.includes(last)) { const full = IELTS_OFF_FULLWORD.find(z => z.startsWith(last)); if (full) w[w.length - 1] = full; }
    return w.join(' ').replace(/\b([a-z]+) s (?=[a-z])/g, "$1's ");
  }
  const IELTS_OFF_SRC = { 'Cambridge English': 'Cambridge English', 'IELTS.org': 'ielts.org', IDP: 'IDP' };
  // Gom file bài mẫu của một dạng câu thành từng bộ: một file đề kèm audio, transcript, đáp án cùng nguồn, cùng tên dạng.
  // done: { rel: ngày } (ielts.offDone). Bộ nên làm đứng đầu: chưa làm, (Listening) có audio, có đáp án để tự chấm, rồi theo nguồn.
  function ieltsOfficialSets(items, done, skill) {
    const od = done || {};
    const list = Array.isArray(items) ? items : [];
    const toks = s => new Set(String(s).split(' ').filter(Boolean));
    const jac = (a, b) => { const A = toks(a), B = toks(b); let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / Math.max(1, new Set([...A, ...B]).size); };
    const sets = list.filter(x => x.kind === 'task').map(task => ({ task, topic: ieltsOfficialTopic(task), src: task.src, audio: [], transcript: [], key: [], sheet: [] }));
    const loose = [];
    list.filter(x => x.kind !== 'task').forEach(x => {
      const topic = ieltsOfficialTopic(x);
      const same = sets.filter(s => s.src === x.src);
      let hit = same.filter(s => s.topic === topic);
      if (hit.length !== 1) {
        const best = same.map(s => ({ s, j: jac(s.topic, topic) })).filter(z => z.j >= 0.5);
        const top = best.length ? Math.max(...best.map(z => z.j)) : 0;
        hit = best.filter(z => z.j === top).map(z => z.s);
      }
      // Hai đề trùng tên dạng (IDP "Short Answer 1", "Short Answer 2"): file đánh số đi ngay sau file đề nào thì thuộc đề đó
      if (hit.length > 1) {
        const num = r => { const m = String(r || '').split('/').pop().match(/^(\d+)\s/); return m ? Number(m[1]) : NaN; };
        const dir = r => String(r || '').split('/').slice(0, -1).join('/');
        const n = num(x.rel);
        const near = hit.filter(z => dir(z.task.rel) === dir(x.rel) && num(z.task.rel) < n).sort((a, b) => num(b.task.rel) - num(a.task.rel));
        hit = near.length ? [near[0]] : hit;
      }
      if (hit.length === 1 && hit[0][x.kind]) hit[0][x.kind].push(x); else loose.push(x);
    });
    const srcRank = x => (x === 'Cambridge English' ? 0 : x === 'IELTS.org' ? 1 : x === 'IDP' ? 2 : 3);
    const dayOf = t => od[t.rel] || (t.dupRels || []).map(r => od[r]).find(Boolean) || '';
    const L = skill === 'listening';
    const out = sets.map((s, i) => {
      const cap = s.topic ? s.topic[0].toUpperCase() + s.topic.slice(1) : 'Đề mẫu';
      return Object.assign(s, { i, name: 'Đề mẫu ' + cap, srcLabel: IELTS_OFF_SRC[s.src] || s.src, done: dayOf(s.task), noAudio: L && !s.audio.length });
    }).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.noAudio ? 1 : 0) - (b.noAudio ? 1 : 0)
      || (a.key.length || a.transcript.length ? 0 : 1) - (b.key.length || b.transcript.length ? 0 : 1) || srcRank(a.src) - srcRank(b.src) || a.i - b.i);
    return { sets: out, loose };
  }
  function ieltsUnitRecord(ielts, id, quality, today) {
    const st = normalizeIelts(ielts);
    const k = isDay(today) ? today : dayKey();
    const key = String(id || '');
    const q = Number(quality);
    if (!/^[a-z]+:\d{1,3}$/i.test(key) || !(q >= 0 && q <= 5)) return st;
    const cur = st.units[key] || null;
    // Bấm lại trong cùng ngày là sửa mức vừa chọn: tính lại từ hộp trước đó, không lên hộp hai lần
    const base = cur && cur.day === k ? cur.prev || null : cur;
    const next = srsRecord(base, q, k);
    if (base) { next.prev = Object.assign({}, base); delete next.prev.prev; }
    return Object.assign({}, st, { units: Object.assign({}, st.units, { [key]: next }) });
  }
  // ---------------- Bài tập trong sách và đề mẫu, làm và chấm ngay tại bước học (22/12) ----------------
  // Ảnh trang đề do server cắt từ PDF; câu hỏi và đáp án do AI đọc từ chính trang đó và trang đáp án (task ielts_book_ex), mỗi lượt vài trang.
  // Một khối (block) là một bài: { page, no, do_vi, track, kind, options, items: [{ n, q, a: [đáp án], src: 'key'|'ai'|'', note_vi, options, kind }] }
  const BT_PART = 3;        // số trang tối đa AI đọc một lượt (4 trang dày chữ mất hơn 3 phút, đo 22/12)
  const BT_KEEP_ANS = 60;   // giữ câu đã gõ của 60 trang gần nhất, trang cũ hơn chỉ giữ điểm
  const btText = (x, max) => String(x === null || x === undefined ? '' : x).replace(/[ \t]+/g, ' ').trim().slice(0, max);
  function btOptions(list) {
    const out = [];
    (Array.isArray(list) ? list : []).slice(0, 40).forEach(o => { const s = btText(o, 160).replace(/\n+/g, ' '); if (s && !out.includes(s)) out.push(s); });
    return out;
  }
  // Đáp án "B", "b.", "B hotels", "A and C" → các lựa chọn tương ứng; không khớp hẳn với lựa chọn thì trả null (cho gõ)
  const BT_LABEL = /^([a-z]|[ivx]+|\d{1,2})$/i;
  function btOptionsOf(ans, options) {
    const one = s => {
      const raw = String(s).trim(), a = ieltsNorm(raw).replace(/^\((.+)\)$/, '$1');
      return options.find(o => o === raw) || (a && (options.find(o => ieltsNorm(o) === a) || options.find(o => IELTS_SHORT[a] && ieltsNorm(o) === IELTS_SHORT[a]))) || '';
    };
    const whole = one(ans);
    if (whole) return [whole];
    const many = String(ans).split(/\s*(?:,|;|&|\band\b)\s*/i).filter(Boolean).map(one);
    if (many.length > 1 && many.every(Boolean)) return many;
    // "c/g", "A or C": hai đáp án đều đúng, chọn một là được
    const any = String(ans).split(/\s*(?:\/|\bor\b)\s*/i).filter(Boolean).map(one);
    if (any.length > 1 && any.every(Boolean)) return Object.assign(Array.from(new Set(any)), { alt: true });
    // "iv. Cats", "B hotels": chỉ khi các lựa chọn là nhãn chữ cái hoặc số, để đáp án "a few" không thành mạo từ "a"
    const m = options.every(o => BT_LABEL.test(o)) && ieltsNorm(ans).match(/^([a-z]|[ivx]+|\d{1,2})[.):\s]\s*(?!(?:and|or)\b|[/,&])/);
    const lab = m && options.find(o => ieltsNorm(o) === m[1]);
    return lab ? [lab] : null;
  }
  function btCleanBlocks(list, pages) {
    const np = Math.max(1, Math.round(Number(pages)) || 1);
    const out = [];
    let last = 1;
    (Array.isArray(list) ? list : []).slice(0, 80).forEach(b => {
      if (!b || typeof b !== 'object') return;
      const pg = Math.round(Number(b.page));
      if (pg >= 1 && pg <= np) last = pg;
      const kind = ['choice', 'text', 'open'].includes(b.kind) ? b.kind : 'text';
      const options = btOptions(b.options);
      const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map((x, i) => {
        if (!x || typeof x !== 'object') return null;
        const own = btOptions(x.options);
        const opts = own.length > 1 ? own : options;
        let raw = (Array.isArray(x.a) ? x.a : [x.a]).filter(v => typeof v === 'string' || typeof v === 'number').map(v => btText(v, 1500)).filter(Boolean).slice(0, 8);
        let k = ['choice', 'text', 'open'].includes(x.kind) ? x.kind : kind, alt = false;   // câu có thể khác kiểu với cả bài (ô T/F đi kèm ô sửa câu)
        if (k === 'choice') {
          const hit = raw.map(v => btOptionsOf(v, opts));
          // Thiếu lựa chọn, hoặc đáp án của sách không nằm trong các lựa chọn: cho gõ, đừng bắt chọn trong danh sách sai
          if (opts.length < 2 || hit.some(v => !v)) k = 'text'; else { alt = !!x.alt || hit.some(v => v.alt); raw = Array.from(new Set([].concat(...hit))); }
        }
        if (k === 'text' && raw.length > 1) raw = [raw.join(' / ')];
        // Đáp án dài cả câu thì khó trùng từng chữ: để AI chấm theo ý (câu trùng khớp vẫn được tính đúng ngay)
        if (k === 'text' && raw.length && raw[0].split(/\s\/\s/).every(v => v.trim().split(/\s+/).length >= 6)) k = 'open';
        if (k === 'open' && raw.length > 1) raw = [raw.join('\n')];
        const item = { n: btText(x.n, 12) || String(i + 1), q: btText(x.q, 400), a: raw, src: raw.length ? (x.src === 'key' ? 'key' : 'ai') : '', note_vi: btText(x.note_vi, 500) };
        if (k === 'choice' && own.length > 1) item.options = own;
        if (k === 'choice' && !item.options && kind !== 'choice') item.options = opts.slice();
        if (alt && raw.length > 1) item.alt = 1;
        if (k !== kind) item.kind = k;
        if (k === 'text' && btText(x.any, 12)) item.any = btText(x.any, 12);   // các ô cùng nhãn: điền theo thứ tự nào cũng được
        return item;
      }).filter(Boolean);
      if (!items.length) return;
      // Bài sửa câu: chỗ "không cần sửa" và mọi chỗ sửa dùng chung ô viết dài, để nhìn kiểu ô không đoán ra câu nào sai
      const kd = x => x.kind || kind;
      if (items.some(x => kd(x) === 'open') && items.some(x => kd(x) !== 'choice' && btNone(x.a[0]))) items.forEach(x => { if (kd(x) !== 'text') return; if (kind === 'open') delete x.kind; else x.kind = 'open'; });
      out.push({ page: last, no: btText(b.no, 40), do_vi: btText(b.do_vi, 400), track: btText(b.track, 24), kind, options: kind === 'choice' ? options : [], items });
    });
    return out;
  }
  const btKindOf = (block, item) => (item && item.kind) || block.kind;
  // Unit chứa trang này của file này → { id, bk, u } hoặc null
  function btFindUnit(bookUnits, pdf, page) {
    const p = Math.round(Number(page)) || 0;
    const bk = (Array.isArray(bookUnits) ? bookUnits : []).find(b => b && b.pdf === pdf);
    const u = bk && (bk.units || []).find(x => x.to && x.page <= p && p <= x.to);
    return u ? { id: ieltsUnitId(bk.key, u.n), bk, u } : null;
  }
  // Chia trang thành các lượt đọc đều nhau, tối đa BT_PART trang: 45–48 → [[45,46],[47,48]]; 10–18 → [[10,12],[13,15],[16,18]]
  function btParts(from, to) {
    const a = Math.round(Number(from)) || 1, b = Math.max(a, Math.round(Number(to)) || a), len = b - a + 1;
    const n = Math.ceil(len / BT_PART), out = [];
    for (let i = 0, at = a; i < n; i++) { const size = Math.floor(len / n) + (i < len % n ? 1 : 0); out.push([at, at + size - 1]); at += size; }
    return out;
  }
  const btCacheKey = (id, part) => 'ex#' + id + '#' + part[0] + '-' + part[1];
  const btMauId = rel => 'mau:' + hashStr(String(rel || ''));
  // Số track in trong sách ("5", "CD1 01", "A26", "2.13") → file audio. cd: số đĩa của unit khi sách chỉ in số track.
  function btTrack(track, audios, cd) {
    const t = String(track || '').toUpperCase().replace(/TRACKS?/g, ' ').trim();
    if (!t || !/\d/.test(t)) return '';
    const list = Array.isArray(audios) ? audios : [];
    const file = r => String(r).split('/').pop().replace(/\.[a-z0-9]+$/i, '').toUpperCase();
    const num = s => { const m = String(s).match(/(\d+)(?!.*\d)/); return m ? Number(m[1]) : NaN; };
    const cdM = t.match(/CD\s*-?\s*(\d)/), rest = cdM ? t.replace(cdM[0], ' ') : t;
    const dot = !cdM && rest.match(/(\d+)\.(\d+)/);   // "2.13": track 13 của đĩa 2
    const disc = cdM ? Number(cdM[1]) : dot ? Number(dot[1]) : Number(cd) || 0;
    const letter = (rest.match(/^\s*([A-E])\s*\d/) || [])[1] || '';
    const n = dot ? Number(dot[2]) : num((rest.match(/\d+/) || [''])[0]);
    if (!Number.isFinite(n)) return '';
    const discOf = r => { const m = String(r).toUpperCase().match(/CD\s*-?\s*(\d)/) || file(r).match(/(\d+)\.\d+$/); return m ? Number(m[1]) : 0; };
    const fits = list.filter(r => num(file(r)) === n && (!letter || file(r).startsWith(letter)) && (!disc || !discOf(r) || discOf(r) === disc));
    // Nhiều file cùng số mà không biết chắc đĩa nào thì để người học tự chọn, đừng mở nhầm bài nghe
    const sure = fits.length > 1 && disc ? fits.filter(r => discOf(r) === disc) : fits;
    return sure.length === 1 ? sure[0] : '';
  }
  // Câu viết lại, cụm từ: bỏ qua dấu câu, gạch nối và dạng viết tắt (don't = do not) khi so với đáp án sách.
  // Dấu giữa hai chữ số thì giữ vì đổi nghĩa: 1.5 khác 15, 3-5 khác 3.5. "he's" có thể là he is hoặc he has nên trả nhiều dạng.
  const BT_NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const BT_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const BT_MONTH = /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/;
  // "six weeks" = "6 weeks", "twenty-one" = "21"; ngày: "3rd May" = "3 May" = "May 3"
  function btNums(s) {
    let t = s.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[\s-]+(one|two|three|four|five|six|seven|eight|nine))?\b/g, (m, a, b) => String(BT_TENS[a] + (b ? BT_NUM.indexOf(b) : 0)))
      .replace(/\b[a-z]+\b/g, w => { const i = BT_NUM.indexOf(w); return i < 0 ? w : String(i); });
    if (BT_MONTH.test(t)) t = t.replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/g, '$1').replace(/^(?:the )?(\d{1,2})(?: of)? ([a-z]+)\b/, (m, d, w) => (BT_MONTH.test(w) ? w + ' ' + d : m));
    return t;
  }
  // Dấu / giữa hai số của ngày (3/5) hay phân số (1/2) không phải dấu ngăn các đáp án
  const btSlash = s => String(s === null || s === undefined ? '' : s).replace(/(^|[^\d./:,])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d./:,]*\d)/g, (m, a, x, y, z) => (Number(x) <= 31 && Number(y) <= 31 && (Number(x) <= 12 || Number(y) <= 12) ? a + x + 'zz' + y + (z ? 'zz' + z : '') : m));
  function btLoose(s) {
    const base = ieltsNorm(s).replace(/[–—−]/g, '-').replace(/(\d)[.:](?=\d)/g, '$1·').replace(/(\d)-(?=\d)/g, '$1~').replace(/(^|\s)-(?=\d)/g, '$1~')
      .replace(/\bcan't\b|\bcannot\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/'re\b/g, ' are').replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/\bi'm\b/g, 'i am');
    let out = [base];
    [[/\b(it|he|she|that|there|what|who|where)'s\b/g, ['is', 'has']], [/\b(i|you|he|she|it|we|they|there|who)'d\b/g, ['would', 'had']]].forEach(([re, vs]) => {
      out = [].concat(...out.map(x => (x.search(re) < 0 ? [x] : vs.map(v => x.replace(re, '$1 ' + v)))));
    });
    return out.map(x => btNums(x.replace(/[.,;:!?"()-]/g, ' ').replace(/\s+/g, ' ').trim())).filter(Boolean);
  }
  // "(the / a) river" → "river", "the river", "a river": cùng một cách đọc với đề Nghe, Đọc
  const btKeys = ieltsOpenSlash;
  // Đáp án là một danh sách ("run, jump"): viết theo thứ tự nào, ngăn bằng dấu phẩy, "and" hay "/" cũng được, miễn đủ và không thừa
  function btListOk(given, key) {
    const ks = String(key).split(/\s*[,;]\s+(?:and\s+)?/).filter(Boolean);
    if (ks.length < 2 || ks.some(k => k.split(/\s+/).length > 4)) return false;
    const gs = String(given).split(/\s*[,;/&\n]\s*(?:and\s+)?|\s+and\s+/i).filter(x => x.trim());
    if (gs.length !== ks.length) return false;
    const left = ks.slice();
    return gs.every(g => { const i = left.findIndex(k => btTextOk(g, k)); if (i < 0) return false; left.splice(i, 1); return true; });
  }
  // Chỗ không phải điền hay sửa gì: "–", "no article", "(no correction needed)". Để trống hay ghi "không sửa" đều đúng.
  const BT_NONE = /^\(?(?:[–—-]|ø|no (?:article|preposition|correction(?: needed)?|change(?: needed)?))\)?$/i;
  const btNone = key => String(key === null || key === undefined ? '' : key).split(/\s\/\s/).some(x => BT_NONE.test(x.trim()));
  function btTextOk(given0, key0) {
    const given = btSlash(given0), key = btSlash(key0);
    const g0 = ieltsNorm(given).replace(/[–—−]/g, '-');
    if (!g0) return false;
    if (btNone(key) && (BT_NONE.test(g0) || /^(?:no|none|ok|correct|true|t|đúng|không(?: cần)? sửa|không)$/.test(g0))) return true;
    if (btListOk(given, key)) return true;
    const g = btLoose(given), tight = x => x.replace(/\s+/g, '');
    return btKeys(String(key === null || key === undefined ? '' : key).replace(/[–—−]/g, '-')).some(k => {
      if (ieltsNorm(k) === g0 || ieltsAnswerOk(g0, k, true)) return true;
      // Mã số, giờ, số đo viết liền hay cách đều được: AB123 = AB 123, 3.5m = 3.5 m
      return ieltsKeyVariants(k).concat(k).some(v => btLoose(v).some(x => g.some(y => x === y || (/\d/.test(x) && tight(x) === tight(y)))));
    });
  }
  const btBlank = v => (Array.isArray(v) ? !v.length : !String(v === null || v === undefined ? '' : v).trim());
  // Chấm một câu: true/false; null khi là câu mở hoặc câu không có đáp án
  function btItemOk(block, item, given) {
    const k = btKindOf(block, item);
    if (!item.a.length) return null;
    if (k !== 'choice' && btNone(item.a[0]) && (btBlank(given) || btTextOk(given, item.a[0]))) return true;
    if (k === 'open') return null;
    if (btBlank(given)) return false;
    if (k === 'choice') {
      const g = (Array.isArray(given) ? given : [given]).map(String);
      if (item.alt) return g.every(x => item.a.includes(x));   // một trong các đáp án là đủ
      return g.length === item.a.length && item.a.every(x => g.includes(x));
    }
    return btTextOk(Array.isArray(given) ? given.join(' ') : given, item.a[0]);
  }
  // Điểm của một trang: chỉ tính các bài đã chấm (rec.g), không tính bài bỏ qua (rec.skip).
  // rec: { ans: { 'bài.câu': trả lời }, over: { 'bài.câu': 1|0 } người học tự sửa kết quả, open: { 'bài.câu': { v: 'dung'|'gan'|'sai' } }, g: [bài], skip: [bài] }
  function btScore(blocks, rec) {
    const r = rec || {}, ans = r.ans || {}, over = r.over || {}, open = r.open || {};
    const g = new Set(r.g || []), skip = new Set(r.skip || []);
    const per = {};
    let ok = 0, n = 0;
    (blocks || []).forEach((b, i) => {
      if (!g.has(i)) return;
      const used = {};
      b.items.forEach((x, j) => {
        const k = i + '.' + j;
        let v = btItemOk(b, x, ans[k]);
        // Hai ô "điền theo thứ tự nào cũng được": gõ cùng một từ ở cả hai thì chỉ đúng một ô
        if (v === true && x.any) { const u = x.any + '|' + (btLoose(ans[k])[0] || ''); if (used[u]) v = false; used[u] = 1; }
        if (v === null && btKindOf(b, x) === 'open') v = btBlank(ans[k]) ? false : open[k] && open[k].v ? (open[k].v === 'dung' ? true : open[k].v === 'gan' ? 0.5 : false) : null;
        if (over[k] === 1) v = true; else if (over[k] === 0) v = false;
        per[k] = v;
        if (v === null) return;
        n++;
        ok += v === true ? 1 : Number(v) || 0;
      });
    });
    const left = (blocks || []).map((b, i) => i).filter(i => !g.has(i) && !skip.has(i));
    return { per, ok, n, left, done: !left.length };
  }
  const btPct = s => (s && s.n ? Math.round((100 * s.ok) / s.n) : 0);
  // Mức vào hộp ôn theo phần câu đúng, cùng thang với ba nút tự chấm. Không có câu nào tính được thì 0 (để người học tự chọn).
  function btQuality(ok, n) { return !(n > 0) ? 0 : ok / n >= 0.85 ? 5 : ok / n >= 0.6 ? 3 : 1; }
  // Lưu một trang của một bài; tự bỏ câu trả lời của các trang cũ khi đã quá BT_KEEP_ANS trang
  function btSave(ielts, id, page, rec) {
    const st = normalizeIelts(ielts);
    const key = String(id || ''), p = Math.round(Number(page)) || 0;
    if (!/^[a-z]+:\d{1,12}$/i.test(key) || !(p >= 1)) return st;
    const runs = Object.assign({}, st.exRuns);
    runs[key] = Object.assign({}, runs[key]);
    if (rec) runs[key][p] = rec; else delete runs[key][p];
    if (!Object.keys(runs[key]).length) delete runs[key];
    const all = [];
    Object.keys(runs).forEach(k => Object.keys(runs[k]).forEach(q => { if (runs[k][q] && runs[k][q].ans) all.push([k, q, Number(runs[k][q].t) || 0]); }));
    all.sort((a, b) => b[2] - a[2]).slice(BT_KEEP_ANS).forEach(([k, q]) => {
      const { t, day, ok, n, done, xp, sk, few } = runs[k][q];
      runs[k] = Object.assign({}, runs[k]);
      if (done) runs[k][q] = Object.assign({ t, day, ok, n, done, xp }, sk ? { sk } : {}, few ? { few } : {}); else delete runs[k][q];
      if (!Object.keys(runs[k]).length) delete runs[k];
    });
    return Object.assign({}, st, { exRuns: runs });
  }
  // Cả unit: pagesWith là các trang có bài tập (chỉ biết đủ khi AI đã đọc hết các lượt)
  function btUnitSum(run, pagesWith) {
    const r = run || {}, ps = pagesWith || [];
    const done = ps.filter(p => r[p] && r[p].done);
    return { pages: ps.length, done: done.length, all: ps.length > 0 && done.length === ps.length, ok: done.reduce((s, p) => s + (Number(r[p].ok) || 0), 0), n: done.reduce((s, p) => s + (Number(r[p].n) || 0), 0) };
  }
  // Câu mở gửi AI chấm theo từng mẻ, để prompt không quá dài
  function btOpenBatches(items) {
    const out = [];
    let cur = [], len = 0;
    (items || []).forEach(x => {
      const l = String(x.user || '').length + String(x.key || '').length + String(x.q || '').length;
      if (cur.length && (cur.length >= 12 || len + l > 9000)) { out.push(cur); cur = []; len = 0; }
      cur.push(x); len += l;
    });
    if (cur.length) out.push(cur);
    return out;
  }
  function ieltsUnitReviewList(ielts, bookUnits, today) {
    const st = normalizeIelts(ielts);
    const k = isDay(today) ? today : dayKey();
    const out = [];
    Object.keys(st.units).forEach(id => {
      const srs = st.units[id];
      const reason = srs && srs.day !== k ? srsReviewReason(srs, k) : '';
      const hit = reason && ieltsUnitFind(bookUnits, id);
      if (hit) out.push({ id, title: 'Unit ' + hit.u.n + ': ' + hit.u.title, sub: hit.bk.short, srs, reason, href: ieltsUnitHref(hit.bk.pdf, hit.u.n) });
    });
    return out.sort(srsSort);
  }
  // Tiến độ một cuốn: số unit đã chấm, unit kế tiếp chưa học (theo thứ tự sách)
  function ieltsUnitStats(ielts, bk) {
    const st = normalizeIelts(ielts);
    const units = (bk && bk.units) || [];
    const seen = u => !!st.units[ieltsUnitId(bk.key, u.n)];
    const next = units.find(u => !seen(u));
    return { total: units.length, done: units.filter(seen).length, next: next ? next.n : 0 };
  }
  function ieltsUnitBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).units)); }
  function ieltsShelfSetPage(ielts, rel, page, today) {
    const st = normalizeIelts(ielts);
    const r = String(rel || '').trim();
    const p = Math.round(Number(page) || 0);
    if (!r || !(p >= 1 && p <= 20000)) return st;
    return Object.assign({}, st, { shelf: Object.assign({}, st.shelf, { [r]: { page: p, day: isDay(today) ? today : dayKey() } }) });
  }
  function ieltsAttemptBand(a) {
    if (!a) return null;
    if (ieltsIsBand(a.bookBand)) return Number(a.bookBand);
    return ieltsIsBand(a.band) ? Number(a.band) : null;
  }
  // Đề Nghe/Đọc nộp khi bỏ ngang: còn trống nguyên một Part/Passage mà chưa dùng hết giờ. Hết giờ mới trống thì vẫn là kết quả thật.
  function ieltsQuit(a) {
    if (!a || !IELTS_SKILLS[a.skill] || (a.section !== null && a.section !== undefined) || ieltsIsBand(a.bookBand)) return false;
    const sec = Number(a.seconds) || 0;
    if (!sec || sec >= IELTS_SKILLS[a.skill].minutes * 60 * 0.9) return false;
    const ans = a.answers || {};
    return ieltsSecs(a.skill, a.secQ).some(s => { for (let n = s[1]; n <= s[2]; n++) if (String(ans[n] === undefined || ans[n] === null ? '' : ans[n]).trim()) return false; return true; });
  }
  // Band đang có của Nghe/Đọc (người học chốt 23/12): lần thi cả đề gần nhất có kết quả cuối cùng. Bài lẻ một Part/Passage,
  // đề đang làm dở, đề bỏ ngang và đề chưa chấm được đều không thay band cũ. low: làm hết đề mà chưa tới mốc band 5.
  function ieltsBandNow(ielts, skill) {
    const full = a => (a.section === null || a.section === undefined) && Number(a.total) >= IELTS_SKILLS[skill].questions;
    const a = normalizeIelts(ielts).attempts.filter(x => x.skill === skill && !x.noKey && !x.cong && !ieltsQuit(x) && (ieltsAttemptBand(x) !== null || full(x)))
      .reduce((m, x) => (!m || Number(x.t) >= Number(m.t) ? x : m), null);
    return { attempt: a, band: ieltsAttemptBand(a), low: !!a && ieltsAttemptBand(a) === null };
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
    const had = opt.noKey && st.tests[testId];   // chưa có đáp án thì không đè lên đáp án đã nhớ của đề
    const t = Number(opt.t) || Date.now();
    const secN = Number(opt.section);
    const att = {
      id: String(opt.id || ('ie' + t.toString(36))),
      t, day: isDay(opt.day) ? opt.day : dayKey(new Date(t)), skill, testId, name,
      // Đợt 7: làm riêng Part/Passage nào (null = cả đề) để hàng luyện không đưa lại phần đã làm
      section: opt.section !== null && opt.section !== undefined && opt.section !== '' && Number.isInteger(secN) && secN >= 0 && secN < IELTS_SKILLS[skill].sections.length ? secN : null,
      seconds: Math.max(0, Math.round(Number(opt.seconds) || 0)),
      answers: Object.assign({}, opt.answers || {}),
      types,
      raw: g.raw, total: g.total, band: g.band,
      bookBand: ieltsIsBand(opt.bookBand) ? Number(opt.bookBand) : null,
      wrong: g.items.filter(x => !x.ok).map(x => ({ n: x.n, given: x.given, key: x.key, type: x.type, cause: '' })),
    };
    if (opt.keyBy === 'ai' || opt.keyBy === 'self') att.keyBy = opt.keyBy;   // ai: AI đọc từ trang sách, người học chưa soát; self: đáp án tự giải
    if (opt.cong) att.cong = true;   // 23/12: đề cộng đồng gom lại, đáp án không ai bảo đảm: có điểm và band tham khảo, không vào band gần nhất
    const secQ = ieltsSecQ(skill, opt.secQ);
    if (secQ) att.secQ = secQ;
    const missQ = ieltsQNums(opt.missQ);
    if (missQ.length) att.missQ = missQ;
    if (skill === 'listening' && Number(opt.audioSec) > 0) att.audioSec = Math.round(Number(opt.audioSec));   // để trang kết quả tính giờ theo đúng độ dài băng
    if (opt.noKey && !g.total) att.noKey = true;   // sách không kèm đáp án: ghi là đã làm, chưa có điểm
    const rec = had || { id: testId, skill, name, key, types };
    if (!had) {
      // selfQ: câu đang nhớ theo đáp án tự giải. Đáp án tự giải sửa sau thì lượt sau dùng bản mới; câu người học tự nhập thì giữ
      const was = st.tests[testId] || {}, wasSelf = ieltsQNums(was.selfQ);
      const qs = Object.keys(key).map(Number), mine = new Set(wasSelf.filter(n => !qs.includes(n)));
      const typed = n => !wasSelf.includes(n) && !!was.key && was.key[n] !== undefined && String(was.key[n]) === String(key[n]);
      if (opt.keyBy === 'self') qs.filter(n => !typed(n)).forEach(n => mine.add(n));
      const selfQ = ieltsQNums(Array.from(mine));
      if (selfQ.length) rec.selfQ = selfQ;
    }
    const tests = Object.assign({}, st.tests, { [testId]: rec });
    return { ielts: Object.assign({}, st, { tests, attempts: st.attempts.concat([att]), active: null }), attempt: att };
  }
  // 19/12: tự chấm khi nộp. Lấy phần đáp án của bài đang chấm (cả đề hoặc một Part/Passage); ready khi không thiếu câu nào.
  function ieltsKeyPart(skill, section, key, secQ, missQ) {
    const spec = ieltsSectionSpec(skill, section, secQ, missQ);
    const part = {}, miss = [];
    for (let n = spec.from; n <= spec.to; n++) {
      if (spec.miss.includes(n)) continue;
      const v = key && key[n] !== undefined && key[n] !== null ? String(key[n]).trim() : '';
      if (v) part[n] = v; else miss.push(n);
    }
    return { key: part, miss, ready: !miss.length, count: Object.keys(part).length };
  }
  // Đáp án để chấm đề có đáp án tự giải: câu người học đã tự nhập hoặc sửa thì theo người học, còn lại theo bản tự giải mới nhất.
  // self: phần này có dùng đáp án tự giải.
  function ieltsSelfKeyPart(skill, section, test, declared, secQ, missQ) {
    const t = test || {};
    const own = {}, auto = new Set(ieltsQNums(t.selfQ));
    Object.keys(t.key || {}).forEach(n => { if (!auto.has(Number(n))) own[n] = t.key[n]; });
    const part = ieltsKeyPart(skill, section, Object.assign({}, declared || {}, own), secQ, missQ);
    return Object.assign(part, { self: Object.keys(part.key).some(n => own[n] === undefined) });
  }
  // Điểm hiện ở danh sách bài đã làm
  function ieltsScoreText(a) { return !a || a.noKey || !a.total ? 'đã làm, chưa chấm' : a.raw + '/' + a.total + ' câu đúng' + (a.cong && ieltsAttemptBand(a) !== null ? ' · band tham khảo' : ''); }
  // Đề cộng đồng làm trọn thì trang kết quả có hiện band (kể cả "< 5.0"), nên phải nói rõ band đó không tính
  function ieltsCongNote(a) {
    const sd = a && IELTS_SKILLS[a.skill];
    return sd && a.cong && !a.noKey && a.total >= sd.questions ? 'Đề cộng đồng, đáp án không có bên nào bảo đảm: band này chỉ để tham khảo, không tính vào band gần nhất.' : '';
  }
  // Đáp án của một lượt đã chấm (để soát, sửa): đáp án nhớ theo đề, câu sai thì theo đúng đáp án lúc chấm
  function ieltsAttemptKey(ielts, attemptId) {
    const st = normalizeIelts(ielts);
    const a = st.attempts.find(x => x.id === attemptId);
    if (!a) return {};
    const test = st.tests[a.testId] || {};
    const key = ieltsKeyPart(a.skill, a.section, test.key, a.secQ, a.missQ).key;
    (a.wrong || []).forEach(w => { key[w.n] = w.key; });
    return key;
  }
  // Sửa đáp án (AI đọc nhầm) hoặc thêm dạng câu rồi chấm lại đúng lượt đó. Giữ nguyên nhân đã chọn của câu vẫn sai;
  // câu nay thành đúng thì rời hộp ôn. ok: người học đã soát đáp án.
  function ieltsRegrade(ielts, attemptId, o) {
    const st = normalizeIelts(ielts);
    const opt = o || {};
    const a = st.attempts.find(x => x.id === attemptId);
    if (!a) return { ielts: st, attempt: null };
    const key = opt.key ? Object.assign({}, opt.key) : ieltsAttemptKey(st, attemptId);
    const types = Object.assign({}, a.types || {}, opt.types || {});
    const g = ieltsGrade(a.skill, a.answers, key, types);
    const cause = {};
    (a.wrong || []).forEach(w => { if (w.cause) cause[w.n] = w.cause; });
    const att = Object.assign({}, a, {
      types, raw: g.raw, total: g.total, band: g.band,
      bookBand: opt.bookBand === undefined ? a.bookBand : ieltsIsBand(opt.bookBand) ? Number(opt.bookBand) : null,
      wrong: g.items.filter(x => !x.ok).map(x => ({ n: x.n, given: x.given, key: x.key, type: x.type, cause: cause[x.n] || '' })),
    });
    if (opt.ok) att.keyOk = true;
    if (opt.keyBy === 'self') att.keyBy = 'self';   // đề nay mới có đáp án tự giải
    if (g.total) delete att.noKey;
    const still = new Set(att.wrong.map(w => ieltsReviewId(a.id, w.n)));
    const review = {};
    Object.keys(st.review).forEach(id => { if (id.indexOf(a.id + '#') !== 0 || still.has(id)) review[id] = st.review[id]; });
    const t0 = st.tests[a.testId] || { id: a.testId, skill: a.skill, name: a.name };
    const t1 = Object.assign({}, t0, { key: Object.assign({}, t0.key || {}, key), types: Object.assign({}, t0.types || {}, types) });
    // Câu người học sửa khác đáp án tự giải thì từ nay theo người học
    if (opt.keyBy === 'self' && opt.key) t1.selfQ = ieltsQNums((t0.selfQ || []).concat(Object.keys(key).filter(n => (t0.key || {})[n] === undefined)));
    else if (t0.selfQ && opt.key) t1.selfQ = ieltsQNums(t0.selfQ).filter(n => key[n] === undefined || String(key[n]).trim() === String((t0.key || {})[n] || '').trim());
    const tests = Object.assign({}, st.tests, { [a.testId]: t1 });
    return { ielts: Object.assign({}, st, { tests, review, attempts: st.attempts.map(x => (x.id === a.id ? att : x)) }), attempt: att };
  }
  // Kết quả một lượt theo dạng câu: câu đã chấm (có đáp án, trong phần đã làm) gom theo dạng, dạng sai nhiều đứng trước.
  // Câu chưa ghi dạng không tính.
  function ieltsAttemptTypeStats(ielts, attempt) {
    const st = normalizeIelts(ielts);
    const a = attempt || {};
    const skill = IELTS_SKILLS[a.skill] ? a.skill : 'listening';
    const spec = ieltsSectionSpec(skill, a.section, a.secQ);
    const test = st.tests[a.testId] || {};
    const key = test.key || {};
    const types = Object.assign({}, test.types || {}, a.types || {});
    const wrong = new Set((a.wrong || []).map(w => Number(w.n)));
    const by = {};
    for (let n = spec.from; n <= spec.to; n++) {
      const ty = types[n];
      if (!ty || key[n] === undefined || key[n] === '') continue;
      if (!by[ty]) by[ty] = { type: ty, label: ieltsTypeLabel(skill, ty), total: 0, right: 0, from: n };
      by[ty].total++;
      if (!wrong.has(n)) by[ty].right++;
    }
    return Object.values(by).sort((x, y) => x.right / x.total - y.right / y.total || x.from - y.from);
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
      if (a.noKey) return;   // chưa chấm được thì không có điểm, không có dạng yếu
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
  // Boss IELTS: tiến độ 4 kỹ năng từ band 4 tới đích, mỗi kỹ năng 1/4; overall khi đủ 4 band
  function ieltsReadiness(ielts) {
    const s = ieltsStats(ielts);
    const ws = { writing: ieltsWSStats(ielts, 'writing'), speaking: ieltsWSStats(ielts, 'speaking') };
    const l = ieltsBandNow(ielts, 'listening'), r = ieltsBandNow(ielts, 'reading');
    const bands = { listening: l.band, reading: r.band, writing: ws.writing.band, speaking: ws.speaking.band };
    const part = sk => (bands[sk] === null || bands[sk] === undefined ? 0 : Math.max(0, Math.min(1, (bands[sk] - 4) / (IELTS_TARGET[sk] - 4))));
    const count = Object.assign({}, s.count, { writing: ws.writing.count, speaking: ws.speaking.count });
    return { pct: Math.round(25 * (part('listening') + part('reading') + part('writing') + part('speaking'))), bands, low: { listening: l.low, reading: r.low }, count, overall: ieltsOverall([bands.listening, bands.reading, bands.writing, bands.speaking]) };
  }
  // Kỹ năng nên làm hôm nay: chưa đo thì đo trước (Reading trước); đều có thì kỹ năng còn xa đích hơn, hòa thì kỹ năng làm lâu hơn
  function ieltsNextSkill(ielts) {
    const s = ieltsStats(ielts);
    if (!s.latest.reading) return 'reading';
    if (!s.latest.listening) return 'listening';
    const gap = sk => IELTS_TARGET[sk] - (ieltsBandNow(ielts, sk).band || 0);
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

  // ---------------- IELTS Writing & Speaking (đợt A, 16/12/2026) ----------------
  // 20 chủ đề hay ra trong Writing Task 2 và Speaking; dùng để chia đề luyện, câu hỏi và album từ vựng
  const IELTS_TOPICS = [
    { id: 'education', en: 'Education', vi: 'Giáo dục' },
    { id: 'environment', en: 'Environment', vi: 'Môi trường' },
    { id: 'technology', en: 'Technology', vi: 'Công nghệ' },
    { id: 'health', en: 'Health', vi: 'Sức khỏe' },
    { id: 'work', en: 'Work and careers', vi: 'Công việc' },
    { id: 'crime', en: 'Crime and law', vi: 'Tội phạm và pháp luật' },
    { id: 'media', en: 'Media and advertising', vi: 'Truyền thông và quảng cáo' },
    { id: 'globalisation', en: 'Globalisation', vi: 'Toàn cầu hóa' },
    { id: 'city', en: 'Cities and housing', vi: 'Đô thị và nhà ở' },
    { id: 'transport', en: 'Transport', vi: 'Giao thông' },
    { id: 'family', en: 'Family and society', vi: 'Gia đình và xã hội' },
    { id: 'culture', en: 'Culture and tradition', vi: 'Văn hóa và truyền thống' },
    { id: 'tourism', en: 'Travel and tourism', vi: 'Du lịch' },
    { id: 'government', en: 'Government and economy', vi: 'Nhà nước và kinh tế' },
    { id: 'science', en: 'Science and research', vi: 'Khoa học' },
    { id: 'food', en: 'Food and agriculture', vi: 'Thực phẩm và nông nghiệp' },
    { id: 'sport', en: 'Sport and leisure', vi: 'Thể thao và giải trí' },
    { id: 'arts', en: 'The arts', vi: 'Nghệ thuật' },
    { id: 'animals', en: 'Animals and wildlife', vi: 'Động vật' },
    { id: 'energy', en: 'Energy and resources', vi: 'Năng lượng và tài nguyên' },
  ];
  // Writing Academic: Task 1 tối thiểu 150 chữ trong khoảng 20 phút, Task 2 tối thiểu 250 chữ trong khoảng 40 phút (ielts.org)
  const IELTS_W_TASKS = {
    1: {
      label: 'Task 1', minutes: 20, minWords: 150,
      types: [
        { id: 'line', label: 'Line graph' },
        { id: 'bar', label: 'Bar chart' },
        { id: 'pie', label: 'Pie chart' },
        { id: 'table', label: 'Table' },
        { id: 'mixed', label: 'Hai biểu đồ (mixed)' },
        { id: 'map', label: 'Map' },
        { id: 'process', label: 'Process diagram' },
      ],
    },
    2: {
      label: 'Task 2', minutes: 40, minWords: 250,
      types: [
        { id: 'opinion', label: 'Opinion (agree or disagree)' },
        { id: 'discussion', label: 'Discuss both views' },
        { id: 'problem', label: 'Problem / cause – solution' },
        { id: 'advdis', label: 'Advantages – disadvantages' },
        { id: 'two-part', label: 'Two-part question' },
      ],
    },
  };
  const IELTS_W_CRITERIA = [
    { key: 'ta', label: 'Task Achievement / Task Response', short: 'TA/TR' },
    { key: 'cc', label: 'Coherence and Cohesion', short: 'CC' },
    { key: 'lr', label: 'Lexical Resource', short: 'LR' },
    { key: 'gra', label: 'Grammatical Range and Accuracy', short: 'GRA' },
  ];
  const IELTS_S_CRITERIA = [
    { key: 'fc', label: 'Fluency and Coherence', short: 'FC' },
    { key: 'lr', label: 'Lexical Resource', short: 'LR' },
    { key: 'gra', label: 'Grammatical Range and Accuracy', short: 'GRA' },
    { key: 'p', label: 'Pronunciation', short: 'P' },
  ];
  // Speaking 11–14 phút: Part 1 hỏi đáp ngắn 4–5 phút, Part 2 chuẩn bị 1 phút rồi nói 1–2 phút, Part 3 thảo luận 4–5 phút (ielts.org)
  const IELTS_S_PARTS = {
    1: { label: 'Part 1', seconds: 40, desc: 'Câu hỏi ngắn về bản thân và chủ đề quen thuộc' },
    2: { label: 'Part 2', prep: 60, seconds: 120, desc: 'Cue card: 1 phút ghi chú, nói 1–2 phút' },
    3: { label: 'Part 3', seconds: 75, desc: 'Thảo luận ý tưởng trừu tượng hơn quanh chủ đề Part 2' },
  };
  function ieltsTopic(id) { return IELTS_TOPICS.find(t => t.id === id) || null; }
  function ieltsWType(task, type) {
    const t = IELTS_W_TASKS[Number(task)];
    return (t && t.types.find(x => x.id === type)) || null;
  }
  // Band một bài Writing/Speaking từ 4 tiêu chí: trung bình rồi làm tròn XUỐNG tới 0.5 (ước lượng thận trọng)
  function ieltsCriteriaBand(bands, criteria) {
    const list = criteria || IELTS_W_CRITERIA;
    const xs = list.map(c => (bands ? bands[c.key] : null));
    if (xs.some(x => !ieltsIsBand(x))) return null;
    const avg = xs.reduce((a, b) => a + Number(b), 0) / xs.length;
    return Math.floor(avg * 2 + 1e-9) / 2;
  }
  // Writing của kỳ thi: Task 2 nặng gấp đôi Task 1, làm tròn tới 0.5 gần nhất
  function ieltsWritingBand(t1, t2) {
    if (!ieltsIsBand(t1) || !ieltsIsBand(t2)) return null;
    return Math.round(((Number(t1) + 2 * Number(t2)) / 3) * 2) / 2;
  }
  function ieltsWordCheck(text, task) {
    const t = IELTS_W_TASKS[Number(task)] || IELTS_W_TASKS[2];
    const words = countWords(text);
    return { words, min: t.minWords, ok: words >= t.minWords, short: Math.max(0, t.minWords - words) };
  }
  // Điểm ôn: đạt đích 5, thiếu nửa band 4, thiếu 1 band 3, xa hơn 1 (về hộp 1)
  function ieltsWSQuality(band, target) {
    if (!ieltsIsBand(band)) return 1;
    const gap = Number(target) - Number(band);
    return gap <= 0 ? 5 : gap <= 0.5 ? 4 : gap <= 1 ? 3 : 1;
  }
  const IELTS_WS = ['writing', 'speaking'];
  function ieltsWSList(ielts, skill) {
    const st = normalizeIelts(ielts);
    return skill === 'speaking' ? st.speaking : st.writing;
  }
  function ieltsWSFind(ielts, skill, id) {
    return ieltsWSList(ielts, skill).find(a => a.id === id) || null;
  }
  // Thêm một bài Writing/Speaking (chưa chấm). Bài làm lại ghi redoOf = id bài gốc.
  function ieltsWSAdd(ielts, skill, att) {
    const st = normalizeIelts(ielts);
    const key = skill === 'speaking' ? 'speaking' : 'writing';
    const t = Number(att && att.t) || Date.now();
    const a = Object.assign({ result: null, redoOf: null }, att, { t, day: isDay(att && att.day) ? att.day : dayKey(new Date(t)) });
    return Object.assign({}, st, { [key]: st[key].concat([a]) });
  }
  function ieltsWSUpdate(ielts, skill, id, patch) {
    const st = normalizeIelts(ielts);
    const key = skill === 'speaking' ? 'speaking' : 'writing';
    return Object.assign({}, st, { [key]: st[key].map(a => (a.id === id ? Object.assign({}, a, patch) : a)) });
  }
  // Lưu kết quả chấm và xếp bài gốc vào hộp ôn: chưa tới đích thì sẽ được hỏi viết/nói lại đúng đề đó
  function ieltsWSSetResult(ielts, skill, id, result, today) {
    const st0 = normalizeIelts(ielts);
    const att = ieltsWSFind(st0, skill, id);
    if (!att) return st0;
    const st = ieltsWSUpdate(st0, skill, id, { result });
    // Chấm lại hoặc nhận lại bản vá từ tab khác không phải một lượt ôn mới.
    if (att.result) return st;
    const rootId = att.redoOf || att.id;
    const rid = (skill === 'speaking' ? 's:' : 'w:') + rootId;
    const target = IELTS_TARGET[skill === 'speaking' ? 'speaking' : 'writing'];
    const q = ieltsWSQuality(result && result.band, target);
    return Object.assign({}, st, { wsReview: Object.assign({}, st.wsReview, { [rid]: srsRecord(st.wsReview[rid], q, today) }) });
  }
  function ieltsWSLabel(skill, a) {
    if (!a) return '';
    if (skill === 'speaking') return IELTS_S_PARTS[a.part] ? IELTS_S_PARTS[a.part].label + (a.topic ? ' · ' + a.topic : '') : 'Speaking';
    const ty = ieltsWType(a.task, a.type);
    return (IELTS_W_TASKS[a.task] ? IELTS_W_TASKS[a.task].label : 'Writing') + (ty ? ' · ' + ty.label : '') + (a.topic ? ' · ' + a.topic : '');
  }
  // Ôn tập Writing/Speaking: bài gốc chưa tới đích (hoặc tới hạn hộp) → viết/nói lại đúng đề đó. Ôn hôm nay rồi thì thôi.
  function ieltsWSReviewList(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const out = [];
    IELTS_WS.forEach(skill => {
      const list = st[skill];
      const byId = new Map(list.map(a => [a.id, a]));
      Object.keys(st.wsReview).forEach(rid => {
        const pre = skill === 'speaking' ? 's:' : 'w:';
        if (rid.indexOf(pre) !== 0) return;
        const root = byId.get(rid.slice(2));
        if (!root) return;
        const srs = st.wsReview[rid];
        if (!srs || srs.day === k) return;
        const reason = srsReviewReason(srs, k);
        if (!reason) return;
        const tries = list.filter(a => a.id === root.id || a.redoOf === root.id);
        const last = tries.reduce((m, a) => (a.result && (!m || a.t > m.t) ? a : m), null);
        out.push({
          id: rid, skill, attemptId: root.id, srs, reason,
          band: last && last.result ? last.result.band : null,
          title: ieltsWSLabel(skill, root),
          sub: (skill === 'speaking' ? 'Nói lại' : 'Viết lại') + ' đúng đề này' + (last && last.result && ieltsIsBand(last.result.band) ? ' · lần gần nhất ' + ieltsBandText(last.result.band) : ''),
          href: '#/ielts/' + skill + '/lai/' + encodeURIComponent(root.id),
        });
      });
    });
    return out.sort(srsSort);
  }
  function ieltsWSReviewBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).wsReview)); }
  // Thống kê Writing/Speaking: band gần nhất, trung bình 3 bài chấm gần nhất, trung bình từng tiêu chí 5 bài gần nhất, lỗi lặp lại
  function ieltsWSStats(ielts, skill) {
    const list = ieltsWSList(ielts, skill).filter(a => a.result && ieltsIsBand(a.result.band)).sort((a, b) => a.t - b.t);
    const crit = skill === 'speaking' ? IELTS_S_CRITERIA : IELTS_W_CRITERIA;
    const last5 = list.slice(-5);
    const criteria = crit.map(c => {
      const xs = last5.map(a => a.result.bands && a.result.bands[c.key]).filter(ieltsIsBand).map(Number);
      return { key: c.key, label: c.label, short: c.short, avg: xs.length ? Math.round((xs.reduce((x, y) => x + y, 0) / xs.length) * 10) / 10 : null };
    });
    const last3 = list.slice(-3).map(a => Number(a.result.band));
    const rec = {};
    list.slice(-10).forEach(a => (a.result.recurring || []).forEach(r => { const key = String(r).toLowerCase().trim(); if (key) rec[key] = (rec[key] || 0) + 1; }));
    const recurring = Object.keys(rec).map(k => ({ label: k, n: rec[k] })).sort((x, y) => y.n - x.n).slice(0, 8);
    let band = null;
    if (skill === 'speaking') band = list.length ? Number(list[list.length - 1].result.band) : null;
    else {
      const lastOf = t => { const xs = list.filter(a => Number(a.task) === t); return xs.length ? Number(xs[xs.length - 1].result.band) : null; };
      const t1 = lastOf(1), t2 = lastOf(2);
      band = t1 !== null && t2 !== null ? ieltsWritingBand(t1, t2) : (t2 !== null ? t2 : t1);
    }
    return {
      count: ieltsWSList(ielts, skill).length, graded: list.length, band,
      avg3: last3.length ? Math.round((last3.reduce((x, y) => x + y, 0) / last3.length) * 2) / 2 : null,
      criteria, recurring,
    };
  }
  // ---------- Bài đầu vào và mốc quý (Đợt 1c) ----------
  // Bài đầu vào = band đầu tiên đo được của từng kỹ năng: đề Listening/Reading có band, bài Writing Task 2 và bài Speaking đã chấm.
  // Chưa có bài thì để null: web không đoán band của người học.
  const IELTS_DIAG_ORDER = ['writing', 'speaking', 'listening', 'reading'];
  const IELTS_DIAG_STEP = {
    writing: { label: 'Writing Task 2', minutes: 50, href: '#/ielts/writing/lam?task=2&nguon=sach&de=dau-vao', kind: 'ielts_diag_w' },
    speaking: { label: 'Speaking Part 2 có ghi âm', minutes: 20, href: '#/ielts/speaking/lam?part=2&nguon=sach&de=dau-vao', kind: 'ielts_diag_s' },
    listening: { label: 'một đề Listening Cambridge có bấm giờ', minutes: 40, href: '#/ielts/lam/listening', kind: 'ielts_diag_l' },
    reading: { label: 'một đề Reading Cambridge có bấm giờ', minutes: 70, href: '#/ielts/lam/reading', kind: 'ielts_diag_r' },
  };
  function ieltsDiagnostic(ielts) {
    const st = normalizeIelts(ielts);
    const firstOf = list => list.slice().sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0))[0] || null;
    const pack = (a, band) => (a ? { band, day: isDay(a.day) ? a.day : dayKey(new Date(Number(a.t) || 0)), id: a.id } : null);
    const lr = sk => { const a = firstOf(st.attempts.filter(x => x.skill === sk && !x.cong && ieltsAttemptBand(x) !== null)); return pack(a, a ? ieltsAttemptBand(a) : null); };
    const wsOk = (sk, x) => sk !== 'writing' || Number(x.task) === 2;
    const ws = sk => { const a = firstOf(ieltsWSList(st, sk).filter(x => wsOk(sk, x) && x.result && ieltsIsBand(x.result.band))); return pack(a, a ? Number(a.result.band) : null); };
    const out = { listening: lr('listening'), reading: lr('reading'), writing: ws('writing'), speaking: ws('speaking') };
    // Đã nộp mà còn chờ chấm cũng tính là đã làm, để kế hoạch không bắt làm lại
    const taken = sk => !!out[sk] || ((sk === 'writing' || sk === 'speaking') && ieltsWSList(st, sk).some(x => wsOk(sk, x)));
    const done = IELTS_DIAG_ORDER.filter(sk => out[sk]).length;
    return Object.assign(out, { done, complete: done === 4, next: IELTS_DIAG_ORDER.find(sk => !taken(sk)) || null, pending: IELTS_DIAG_ORDER.filter(sk => taken(sk) && !out[sk]) });
  }
  // Bài vừa nộp có tính cho bước "Bài đầu vào" của hôm nay không: đúng phần web gợi ý, hoặc là lần đầu của một phần khác
  // (làm Listening trước cũng là làm bài đầu vào).
  function ieltsDiagStepHit(step, ielts, skill, attId) {
    if (!step || step.done || step.id !== 'ielts_diag') return false;
    if (step.suggestedKind === skill) return true;
    const dg = ieltsDiagnostic(ielts);
    if (dg[skill]) return dg[skill].id === attId;
    if (!dg.pending.includes(skill)) return false;
    const mine = ieltsWSList(normalizeIelts(ielts), skill).filter(x => skill !== 'writing' || Number(x.task) === 2);
    return mine.length > 0 && mine.slice().sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0))[0].id === attId;
  }
  // Mốc quý: Q3 là mốc nội bộ, Q2 sớm hơn 3 tháng, Q1 sớm hơn 6 tháng (ngày cuối tháng).
  // Band mốc đi 1/3, 2/3 quãng từ điểm xuất phát (ieltsBaseline, Đợt 6b; trước đó là bài đầu vào) tới đích, làm tròn tới 0.5. Cần tăng từ IELTS_FAR_GAP band trở lên thì báo "quãng xa".
  const IELTS_FAR_GAP = 2;
  function monthEndBefore(day, months) {
    const p = String(day).split('-').map(Number);
    const total = p[0] * 12 + (p[1] - 1) - months;
    const yy = Math.floor(total / 12), mm = (total % 12) + 1;
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return yy + '-' + String(mm).padStart(2, '0') + '-' + String(last).padStart(2, '0');
  }
  function ieltsMilestones(diag, set, target) {
    const ready = ieltsReadyDate(set);
    const tg = target || IELTS_TARGET;
    const qs = [['q1', monthEndBefore(ready, 6), 1 / 3], ['q2', monthEndBefore(ready, 3), 2 / 3], ['q3', ready, 1]];
    const out = {};
    ['listening', 'reading', 'writing', 'speaking'].forEach(sk => {
      const d = diag && diag[sk] && ieltsIsBand(diag[sk].band) ? Number(diag[sk].band) : null;
      const t = Number(tg[sk]);
      out[sk] = {
        start: d, target: t,
        gap: d === null ? null : Math.max(0, t - d),
        far: d !== null && t - d >= IELTS_FAR_GAP,
        quarters: qs.map(q => ({ id: q[0], date: q[1], band: q[2] === 1 ? t : (d === null ? null : (d >= t ? t : Math.round((d + (t - d) * q[2]) * 2) / 2)) })),
      };
    });
    return out;
  }
  // Mốc đang nhắm: mốc quý gần nhất chưa qua; qua cả Q3 thì vẫn là Q3
  function ieltsCurrentQuarter(quarters, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const list = Array.isArray(quarters) ? quarters : [];
    return list.find(q => q.date >= k) || list[list.length - 1] || null;
  }
  // ---------- Đợt 2: sổ lỗi chung Writing và Speaking ----------
  // 10 nhóm trong IELTS_ERR_LESSONS có bài học ngắn và 5 câu luyện trong data/ielts/error-lessons.json.
  const IELTS_ERR_CATS = {
    article: 'Mạo từ',
    plural: 'Số nhiều',
    verb_form: 'Chia động từ',
    agreement: 'Hòa hợp chủ vị',
    word_form: 'Dạng từ',
    comma_splice: 'Nối câu bằng dấu phẩy',
    preposition: 'Giới từ',
    collocation: 'Kết hợp từ',
    word_choice: 'Chọn từ',
    sentence_structure: 'Cấu trúc câu',
    spelling: 'Chính tả',
    punctuation: 'Dấu câu',
    other: 'Lỗi khác',
  };
  const IELTS_ERR_KEYS = Object.keys(IELTS_ERR_CATS);
  const IELTS_ERR_LESSONS = ['article', 'plural', 'verb_form', 'agreement', 'word_form', 'comma_splice', 'preposition', 'collocation', 'spelling', 'punctuation'];
  // Đổi nhãn lỗi tự do của bài chấm cũ ("subject-verb agreement", "articles"…) về một nhóm của sổ lỗi
  function ieltsErrCat(label) {
    const s = String(label || '').toLowerCase().trim();
    if (IELTS_ERR_CATS[s]) return s;
    if (!s) return 'other';
    if (/comma splice|run-?on|fused sentence/.test(s)) return 'comma_splice';
    if (/article|determiner/.test(s)) return 'article';
    if (/subject.?verb|agreement|concord/.test(s)) return 'agreement';
    if (/plural|countable|singular/.test(s)) return 'plural';
    if (/word form|part of speech|derivation|adjective|adverb|noun form/.test(s)) return 'word_form';
    if (/tense|verb|gerund|infinitive|modal|passive|auxiliar/.test(s)) return 'verb_form';
    if (/preposition/.test(s)) return 'preposition';
    if (/collocation/.test(s)) return 'collocation';
    if (/spelling/.test(s)) return 'spelling';
    if (/punctuation|comma|apostrophe|capital/.test(s)) return 'punctuation';
    if (/word choice|vocabulary|lexical|wrong word|register/.test(s)) return 'word_choice';
    if (/sentence|fragment|clause|word order|structure|parallel/.test(s)) return 'sentence_structure';
    return 'other';
  }
  const IELTS_ERR_ISSUE_TYPES = ['grammar', 'vocabulary', 'collocation', 'spelling', 'punctuation'];
  const errExample = x => ({ quote: String(x.quote || ''), fix: String(x.fix || ''), why_vi: String(x.why_vi || '') });
  // Mỗi "bài" (bài viết, bài nói, một lượt viết câu) góp các nhóm lỗi của nó; một nhóm tính tối đa 1 lần mỗi bài.
  function ieltsErrPieces(ielts) {
    const st = normalizeIelts(ielts);
    const pieces = [];
    const fromResult = (r, src, a) => {
      const cats = {};
      const put = (cat, x) => { if (!cats[cat]) cats[cat] = errExample(x); };
      (Array.isArray(r.must_fix) ? r.must_fix : []).forEach(x => x && put(ieltsErrCat(x.cat), x));
      (Array.isArray(r.issues) ? r.issues : []).forEach(x => {
        if (!x || (x.type && !IELTS_ERR_ISSUE_TYPES.includes(x.type))) return;
        put(ieltsErrCat(x.grammar_topic || x.type), x);
      });
      pieces.push({ t: Number(a.t) || 0, src, id: a.id, cats });
    };
    st.writing.forEach(a => a.result && fromResult(a.result, 'writing', a));
    st.speaking.forEach(a => a.result && fromResult(a.result, 'speaking', a));
    st.sentences.forEach(s => {
      if (!s.result || !Array.isArray(s.result.sentences)) return;
      const cats = {};
      s.result.sentences.forEach(x => (x && Array.isArray(x.must_fix) ? x.must_fix : []).forEach(m => {
        const cat = ieltsErrCat(m && m.cat);
        if (m && !cats[cat]) cats[cat] = errExample(m);
      }));
      pieces.push({ t: Number(s.t) || 0, src: 'sentence', id: s.id, cats });
    });
    return pieces.sort((a, b) => a.t - b.t);
  }
  // Sổ lỗi: số bài có lỗi đó, số lần trong 5 bài gần nhất, ví dụ mới nhất. Đang lặp: ≥ 2 trong 5 bài gần nhất;
  // theo dõi: 1; hết lặp: không còn trong 5 bài gần nhất.
  const IELTS_ERR_WINDOW = 5;
  function ieltsErrorLog(ielts) {
    const pieces = ieltsErrPieces(ielts);
    const recent = new Set(pieces.slice(-IELTS_ERR_WINDOW));
    const out = {};
    pieces.forEach(p => Object.keys(p.cats).forEach(cat => {
      const e = out[cat] || (out[cat] = { cat, label: IELTS_ERR_CATS[cat], n: 0, recent: 0, last: 0, examples: [] });
      e.n++;
      e.last = Math.max(e.last, p.t);
      if (recent.has(p)) e.recent++;
      e.examples.unshift(Object.assign({ src: p.src, id: p.id, t: p.t }, p.cats[cat]));
    }));
    return Object.values(out)
      .map(e => Object.assign(e, { examples: e.examples.slice(0, 3), status: e.recent >= 2 ? 'lap' : e.recent === 1 ? 'theo-doi' : 'het-lap' }))
      .sort((a, b) => b.recent - a.recent || b.n - a.n || b.last - a.last);
  }
  // Nhóm lỗi còn lặp, đưa cho AI khi chấm để nó để ý
  function ieltsErrRecurring(ielts) {
    return ieltsErrorLog(ielts).filter(e => e.status !== 'het-lap' && e.cat !== 'other').slice(0, 6).map(e => e.cat);
  }
  // log: [{ a: câu đã viết, ok }] để lần sau mở lại xem được bài làm
  function ieltsErrPracticeRecord(ielts, cat, score, total, today, log) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const prev = st.errPractice[cat] || {};
    const pct = total > 0 ? Math.round((100 * Math.max(0, Number(score) || 0)) / total) : 0;
    const rec = { day: k, last: pct, best: Math.max(pct, Number(prev.best) || 0), n: (Number(prev.n) || 0) + 1 };
    if (Array.isArray(log)) Object.assign(rec, { ok: Number(score) || 0, total: Number(total) || 0, log: log.map(x => ({ a: String((x && x.a) || '').slice(0, 300), ok: x && x.ok ? 1 : 0 })) });
    return Object.assign({}, st, { errPractice: Object.assign({}, st.errPractice, { [cat]: rec }) });
  }

  // ---------- Đợt 2: kiểm câu người học tự sửa ----------
  // Dấu câu . , ; : ! ? giữ thành từ riêng (lỗi nối câu bằng dấu phẩy nằm ở dấu câu); bỏ dấu chấm cuối câu
  function ieltsNormSent(s) {
    return String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d"]/g, ' ')
      .replace(/([.,;:!?])/g, ' $1 ').replace(/[^a-z0-9'%.,;:!?\s-]/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/(\s?[.!?])+$/, '').trim();
  }
  function ieltsHasPhrase(hay, needle) {
    const n = ieltsNormSent(needle);
    return !!n && (' ' + ieltsNormSent(hay) + ' ').includes(' ' + n + ' ');
  }
  // Câu tự sửa đã sửa từng lỗi chưa: có phần sửa và hết phần sai (nếu phần sửa chứa luôn phần sai thì chỉ cần có phần sửa)
  function ieltsSentCheckFix(text, mustFix, corrected) {
    const exact = !!corrected && ieltsNormSent(text) === ieltsNormSent(corrected);
    const fixed = (Array.isArray(mustFix) ? mustFix : []).map(m => {
      if (exact) return true;
      if (!ieltsNormSent(m.fix)) return !ieltsHasPhrase(text, m.quote);
      return ieltsHasPhrase(text, m.fix) && (ieltsHasPhrase(m.fix, m.quote) || !ieltsHasPhrase(text, m.quote));
    });
    return { exact, fixed, allFixed: fixed.every(Boolean) };
  }
  // Câu chứa đoạn sai trong một bài viết (bài chấm cũ không ghi câu)
  function ieltsSentenceOf(text, quote) {
    const q = String(quote || '').trim();
    const parts = String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
    return parts.find(s => q && s.includes(q)) || parts.find(s => q && s.toLowerCase().includes(q.toLowerCase())) || q;
  }
  function ieltsApplyFix(sentence, quote, fix) {
    const s = String(sentence || ''), q = String(quote || '');
    if (q && s.includes(q)) return s.replace(q, () => String(fix || '')).replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
    return String(fix || s);
  }

  // ---------- Đợt 2: chấm bài Writing theo tầng ----------
  // "Phải sửa": tối đa 5 lỗi, xếp theo mức nặng rồi số lần lặp trong sổ lỗi. Bài chấm cũ chưa có must_fix thì lấy từ issues.
  function ieltsMustFix(result, answer, log) {
    if (!result) return [];
    const rep = {};
    (Array.isArray(log) ? log : []).forEach(e => { rep[e.cat] = e.recent * 10 + e.n; });
    const base = Array.isArray(result.must_fix) && result.must_fix.length
      ? result.must_fix
      : (Array.isArray(result.issues) ? result.issues : []).filter(x => x && (!x.type || IELTS_ERR_ISSUE_TYPES.includes(x.type))).map(x => ({
        quote: x.quote, fix: x.fix, why_vi: x.why_vi || '', cat: ieltsErrCat(x.grammar_topic || x.type),
        severity: x.type === 'spelling' || x.type === 'punctuation' ? 1 : 2,
      }));
    return base.map((x, i) => ({ x, i }))
      .sort((a, b) => (Number(b.x.severity) || 2) - (Number(a.x.severity) || 2) || (rep[b.x.cat] || 0) - (rep[a.x.cat] || 0) || a.i - b.i)
      .slice(0, 5)
      .map(({ x }) => {
        const sentence = x.sentence && String(x.sentence).includes(String(x.quote || '')) ? String(x.sentence) : ieltsSentenceOf(answer, x.quote);
        return { sentence, quote: String(x.quote || ''), fix: String(x.fix || ''), why_vi: String(x.why_vi || ''), cat: ieltsErrCat(x.cat), severity: Number(x.severity) || 2 };
      });
  }
  // Lưu lượt viết lại các câu "Phải sửa" của một bài Writing hoặc Speaking; mỗi câu vào hộp ôn câu
  // (viết đúng thì hộp 2, chưa thì hộp 1). Khóa hộp: 'e:<bài Writing>:<j>', 'sp:<bài Speaking>:<j>'.
  function ieltsWSRewriteSave(ielts, skill, attemptId, rewrite, today) {
    const st = normalizeIelts(ielts);
    const sk = skill === 'speaking' ? 'speaking' : 'writing';
    const a = ieltsWSFind(st, sk, attemptId);
    if (!a || !rewrite || !Array.isArray(rewrite.items)) return st;
    const k = today || dayKey();
    const next = ieltsWSUpdate(st, sk, attemptId, { rewrite: Object.assign({ t: Date.now(), day: k }, rewrite) });
    const sr = Object.assign({}, next.sentReview);
    rewrite.items.forEach((it, j) => {
      const id = (sk === 'speaking' ? 'sp:' : 'e:') + attemptId + ':' + j;
      if (!sr[id]) sr[id] = srsRecord(null, it && it.ok ? 4 : 1, k);
    });
    return Object.assign({}, next, { sentReview: sr });
  }
  function ieltsWRewriteSave(ielts, attemptId, rewrite, today) { return ieltsWSRewriteSave(ielts, 'writing', attemptId, rewrite, today); }

  // ---------- Đợt 2: viết câu với cụm mới ----------
  const IELTS_SENT_EPOCH = '2027-01-04';   // thứ Hai đầu tiên của kế hoạch nghiêm
  // Chủ đề Writing của tuần: xoay vòng 20 chủ đề, mỗi tuần một chủ đề
  function ieltsWeekTopic(topics, today) {
    const list = Array.isArray(topics) ? topics : [];
    if (!list.length) return null;
    const w = Math.floor(diffDays(IELTS_SENT_EPOCH, toDayKey(today === undefined ? dayKey() : today)) / 7);
    return list[((w % list.length) + list.length) % list.length];
  }
  const IELTS_SENT_SKIP_SRC = /phỏng vấn IT|__tech__/i;
  // Cụm để viết câu: từ đang học trong hộp (không lấy từ IT) và collocation của chủ đề tuần
  function ieltsSentCandidates(topicData, vocab, topicId) {
    const out = [];
    const seen = new Set();
    const add = c => { const k = String(c.text || '').toLowerCase().trim(); if (!k || seen.has(k)) return; seen.add(k); out.push(c); };
    (Array.isArray(vocab) ? vocab : []).forEach(v => {
      if (!v || !v.word || v.status !== 'learning' || IELTS_SENT_SKIP_SRC.test(String(v.src || ''))) return;
      const ex = Array.isArray(v.examples) && v.examples[0] && v.examples[0].en ? String(v.examples[0].en) : '';
      add({ text: String(v.word).trim(), meaning_vi: String(v.meaning || ''), example: ex, src: 'vocab', vocabId: v.id || '' });
    });
    const items = topicData && Array.isArray(topicData.items) ? topicData.items : [];
    items.filter(it => it && it.topic === topicId).forEach(it => (Array.isArray(it.collocations) ? it.collocations : []).forEach(cl => {
      if (!cl || !cl.en) return;
      const ex = it.example_en && String(it.example_en).toLowerCase().includes(String(cl.en).toLowerCase()) ? String(it.example_en) : '';
      add({ text: String(cl.en).trim(), meaning_vi: String(cl.vi || ''), example: ex, src: 'topic', topic: topicId, word: it.word || '' });
    }));
    return out;
  }
  // Chọn cụm hôm nay: bỏ cụm đã viết trong 30 ngày; ngày chẵn ưu tiên từ trong hộp, ngày lẻ ưu tiên cụm chủ đề tuần.
  // offset > 0 là bấm "Đổi cụm khác".
  function ieltsSentPick(cands, ielts, today, offset) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const list = Array.isArray(cands) ? cands : [];
    const used = new Set(normalizeIelts(ielts).sentences.filter(s => isDay(s.day) && diffDays(s.day, k) <= 30).map(s => String(s.phrase.text).toLowerCase().trim()));
    const fresh = list.filter(c => !used.has(String(c.text).toLowerCase().trim()));
    const pool = fresh.length ? fresh : list;
    if (!pool.length) return null;
    const hv = Math.abs(hashStr(k));
    const prefer = hv % 2 === 0 ? 'vocab' : 'topic';
    const rot = xs => (xs.length ? xs.slice(hv % xs.length).concat(xs.slice(0, hv % xs.length)) : xs);
    const ordered = rot(pool.filter(c => c.src === prefer)).concat(rot(pool.filter(c => c.src !== prefer)));
    return ordered[(Math.max(0, Number(offset) || 0)) % ordered.length];
  }
  function ieltsSentAdd(ielts, set) {
    const st = normalizeIelts(ielts);
    const t = Number(set && set.t) || Date.now();
    const s = Object.assign({ result: null, fixes: null, revealed: false }, set, { t, day: isDay(set && set.day) ? set.day : dayKey(new Date(t)) });
    return Object.assign({}, st, { sentences: st.sentences.concat([s]) });
  }
  function ieltsSentFind(ielts, id) { return normalizeIelts(ielts).sentences.find(s => s.id === id) || null; }
  function ieltsSentUpdate(ielts, id, patch) {
    const st = normalizeIelts(ielts);
    return Object.assign({}, st, { sentences: st.sentences.map(s => (s.id === id ? Object.assign({}, s, patch) : s)) });
  }
  // Lưu kết quả chấm một lượt; câu có lỗi phải sửa vào hộp ôn câu (hộp 1, ôn lại ngày mai)
  function ieltsSentSetResult(ielts, id, result, today) {
    const st0 = normalizeIelts(ielts);
    const s = ieltsSentFind(st0, id);
    if (!s || !result || !Array.isArray(result.sentences)) return st0;
    const st = ieltsSentUpdate(st0, id, { result });
    if (s.result) return st;
    const k = today || dayKey();
    const sr = Object.assign({}, st.sentReview);
    result.sentences.forEach((x, i) => {
      const rid = 'c:' + id + ':' + i;
      if (x && Array.isArray(x.must_fix) && x.must_fix.length && !sr[rid]) sr[rid] = srsRecord(null, 1, k);
    });
    return Object.assign({}, st, { sentReview: sr });
  }
  // Mọi câu có thể ôn: câu viết với cụm mới có lỗi phải sửa, câu "Phải sửa" của bài Writing đã viết lại
  function ieltsSentReviewItems(ielts) {
    const st = normalizeIelts(ielts);
    const out = [];
    st.sentences.forEach(s => (s.result && Array.isArray(s.result.sentences) ? s.result.sentences : []).forEach((x, i) => {
      if (!x || !Array.isArray(x.must_fix) || !x.must_fix.length) return;
      out.push({ id: 'c:' + s.id + ':' + i, src: 'sentence', original: String(s.texts[i] || ''), mustFix: x.must_fix, corrected: String(x.corrected || ''), phrase: s.phrase.text });
    }));
    [['writing', 'e:'], ['speaking', 'sp:']].forEach(([sk, pre]) => st[sk].forEach(a => {
      if (!a.rewrite || !Array.isArray(a.rewrite.items)) return;
      a.rewrite.items.forEach((it, j) => {
        if (!it || !it.sentence) return;
        const mf = [{ quote: it.quote || '', fix: it.fix || '', cat: ieltsErrCat(it.cat), why_vi: it.why_vi || '' }];
        out.push({ id: pre + a.id + ':' + j, src: sk, original: String(it.sentence), mustFix: mf, corrected: ieltsApplyFix(it.sentence, it.quote, it.fix), attemptId: a.id });
      });
    }));
    return out;
  }
  function ieltsSentReviewList(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    return ieltsSentReviewItems(st).map(x => {
      const srs = st.sentReview[x.id];
      if (!srs || srs.day === k) return null;
      const reason = srsReviewReason(srs, k);
      if (!reason) return null;
      const cats = Array.from(new Set(x.mustFix.map(m => IELTS_ERR_CATS[ieltsErrCat(m.cat)])));
      return Object.assign({}, x, {
        srs, reason,
        title: x.original.length > 90 ? x.original.slice(0, 87) + '…' : x.original,
        sub: 'Viết lại câu cho đúng · ' + cats.join(', ') + (x.src === 'writing' ? ' · từ bài Writing' : x.src === 'speaking' ? ' · từ bài Speaking' : ''),
        href: '#/ielts/viet-cau/on/' + encodeURIComponent(x.id),
      });
    }).filter(Boolean).sort(srsSort);
  }
  function ieltsSentReviewRecord(ielts, id, quality, today) {
    const st = normalizeIelts(ielts);
    return Object.assign({}, st, { sentReview: Object.assign({}, st.sentReview, { [id]: srsRecord(st.sentReview[id], quality, today) }) });
  }
  function ieltsSentReviewBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).sentReview)); }

  // Task nên viết hôm nay: 3 bài gần nhất chưa có Task 1 thì Task 1, còn lại Task 2 (Task 2 nặng gấp đôi)
  function ieltsNextWritingTask(ielts) {
    const recent = ieltsWSList(ielts, 'writing').slice(-3);
    return recent.length >= 2 && !recent.some(a => Number(a.task) === 1) ? 1 : 2;
  }
  // Part nên luyện hôm nay: lần lượt 1 → 2 → 3 theo bài gần nhất
  function ieltsNextSpeakingPart(ielts) {
    const list = ieltsWSList(ielts, 'speaking');
    const last = list[list.length - 1];
    if (!last) return 1;
    return last.part === 1 ? 2 : last.part === 2 ? 3 : 1;
  }

  // ---------- Đợt 4a: Speaking theo tầng, Nói hằng ngày, Giám khảo thử ----------
  // Số liệu nói của cả bài (nhiều câu trả lời) từ bản chép của máy: tốc độ là trung bình theo thời gian nói
  // (chỉ phần máy nghe được), số chỗ ngập ngừng từ 1 giây, từ đệm. Không có số liệu nào thì null.
  function ieltsSpeechTotals(parts) {
    const ps = (Array.isArray(parts) ? parts : []).map(p => p && p.speech).filter(s => s && typeof s === 'object');
    if (!ps.length) return null;
    const num = x => Number(x) || 0;
    const seconds = ps.reduce((t, s) => t + num(s.giayNoi), 0);
    const rated = ps.filter(s => num(s.tuMoiPhut) > 0 && num(s.giayNoi) > 0);
    const wsec = rated.reduce((t, s) => t + num(s.giayNoi), 0);
    const fillers = [].concat(...ps.map(s => (Array.isArray(s.tuDem) ? s.tuDem : [])));
    const pauses = ps.reduce((t, s) => t + (Array.isArray(s.khoangLang) ? s.khoangLang.length : 0), 0);
    return {
      words: ps.reduce((t, s) => t + num(s.soTu), 0),
      seconds: Math.round(seconds),
      wpm: wsec ? Math.round(rated.reduce((t, s) => t + num(s.tuMoiPhut) * num(s.giayNoi), 0) / wsec) : 0,
      pauses,
      pausesPerMin: seconds >= 20 ? Math.round((pauses / (seconds / 60)) * 10) / 10 : null,
      fillers: fillers.length,
      fillerWords: Array.from(new Set(fillers.map(String))).slice(0, 8),
    };
  }
  // Tốc độ nói trung bình của 5 bài Speaking gần nhất trước bài này (để so với chính mình, không so với chuẩn chung)
  function ieltsSpeechTrend(ielts, beforeT) {
    const list = ieltsWSList(ielts, 'speaking').filter(a => !beforeT || Number(a.t) < Number(beforeT)).slice(-5);
    const xs = list.map(a => ieltsSpeechTotals(a.parts)).filter(x => x && x.wpm > 0);
    return xs.length ? { n: xs.length, wpm: Math.round(xs.reduce((t, x) => t + x.wpm, 0) / xs.length) } : null;
  }
  // "Phải sửa" của bài Speaking: tối đa 3 lỗi (AI trả must_fix kèm số câu trả lời i). Bài chấm cũ thì lấy từ issues,
  // bỏ lỗi phát âm (phần đó nằm ở nhận xét giọng). Mỗi lỗi kèm câu nói chứa nó để người học nói/viết lại.
  const IELTS_S_MUST_FIX = 3;
  function ieltsSpeakingMustFix(result, attempt, log) {
    if (!result) return [];
    const parts = attempt && Array.isArray(attempt.parts) ? attempt.parts : [];
    const low = x => String(x || '').toLowerCase();
    const rep = {};
    (Array.isArray(log) ? log : []).forEach(e => { rep[e.cat] = e.recent * 10 + e.n; });
    const base = Array.isArray(result.must_fix) && result.must_fix.length
      ? result.must_fix
      : (Array.isArray(result.issues) ? result.issues : []).filter(x => x && x.type !== 'pronunciation' && (!x.type || IELTS_ERR_ISSUE_TYPES.includes(x.type))).map(x => ({
        quote: x.quote, fix: x.fix, why_vi: x.why_vi || '', cat: ieltsErrCat(x.grammar_topic || x.type), severity: 2,
      }));
    return base.filter(x => x && String(x.quote || '').trim()).map((x, n) => ({ x, n }))
      .sort((a, b) => (Number(b.x.severity) || 2) - (Number(a.x.severity) || 2) || (rep[ieltsErrCat(b.x.cat)] || 0) - (rep[ieltsErrCat(a.x.cat)] || 0) || a.n - b.n)
      .slice(0, IELTS_S_MUST_FIX)
      .map(({ x }) => {
        const q = String(x.quote).trim();
        let i = Number.isInteger(x.i) && parts[x.i] && low(parts[x.i].transcript).includes(low(q)) ? x.i : parts.findIndex(p => low(p && p.transcript).includes(low(q)));
        if (i < 0) i = Number.isInteger(x.i) && parts[x.i] ? x.i : 0;
        return { i, sentence: ieltsClipAround(ieltsSentenceOf(parts[i] ? parts[i].transcript : '', q), q, 28), quote: q, fix: String(x.fix || ''), why_vi: String(x.why_vi || ''), cat: ieltsErrCat(x.cat), severity: Number(x.severity) || 2 };
      });
  }
  // Lời nói chép lại thường thiếu dấu chấm nên "câu" có thể rất dài: giữ khoảng maxWords từ quanh đoạn sai, thêm "…" ở chỗ cắt
  function ieltsClipAround(sentence, quote, maxWords) {
    const s = String(sentence || '').trim();
    const words = s.split(/\s+/).filter(Boolean);
    const max = Math.max(8, Number(maxWords) || 28);
    if (words.length <= max) return s;
    const q = String(quote || '').trim().toLowerCase();
    const at = q ? s.toLowerCase().indexOf(q) : -1;
    if (at < 0) return words.slice(0, max).join(' ') + ' …';
    const qStart = s.slice(0, at).split(/\s+/).filter(Boolean).length;
    const qLen = q.split(/\s+/).filter(Boolean).length;
    let a = Math.max(0, qStart - Math.floor((max - qLen) / 2));
    const b = Math.min(words.length, a + max);
    a = Math.max(0, b - max);
    return (a > 0 ? '… ' : '') + words.slice(a, b).join(' ') + (b < words.length ? ' …' : '');
  }
  // Một câu nâng cấp: AI trả upgrade; bài chấm cũ thì lấy cái đầu của upgrades
  function ieltsSpeakingUpgrade(result) {
    if (!result) return null;
    const u = result.upgrade && result.upgrade.from && result.upgrade.to ? result.upgrade : (Array.isArray(result.upgrades) && result.upgrades[0]) || null;
    return u && u.from && u.to ? { i: Number.isInteger(u.i) ? u.i : null, from: String(u.from), to: String(u.to), why_vi: String(u.why_vi || '') } : null;
  }
  // Buổi nói nhiều Part: Nói hằng ngày (Part 1 + Part 2 cùng bộ câu hỏi) và Giám khảo thử (Part 1–3 liền một mạch).
  // Mỗi Part là một bài Speaking riêng (chấm riêng, vào hộp ôn riêng); buổi chỉ giữ danh sách id.
  const IELTS_S_SESSIONS = {
    daily: { label: 'Nói hằng ngày', parts: [1, 2], desc: 'Part 1 rồi Part 2 cùng một bộ câu hỏi, khoảng 15 phút' },
    mock: { label: 'Giám khảo thử', parts: [1, 2, 3], desc: 'Part 1, 2, 3 liền một mạch như phòng thi, khoảng 15 phút nói' },
  };
  function ieltsSMockAdd(ielts, mock) {
    const st = normalizeIelts(ielts);
    const t = Number(mock && mock.t) || Date.now();
    const m = Object.assign({}, mock, { t, day: isDay(mock && mock.day) ? mock.day : dayKey(new Date(t)) });
    if (!m.id || !Array.isArray(m.ids) || !IELTS_S_SESSIONS[m.kind]) return st;
    return Object.assign({}, st, { sMocks: st.sMocks.filter(x => x.id !== m.id).concat([m]) });
  }
  function ieltsSMockFind(ielts, id) { return normalizeIelts(ielts).sMocks.find(x => x.id === id) || null; }
  // Kết quả cả buổi: band từng Part; khi mọi Part đã chấm thì mỗi tiêu chí lấy trung bình các Part rồi làm tròn
  // tới số nguyên (giám khảo cho một band mỗi tiêu chí cho cả bài thi), band chung tính như một bài (ieltsCriteriaBand).
  function ieltsSMockResult(ielts, mock) {
    const st = normalizeIelts(ielts);
    const m = mock && typeof mock === 'object' ? mock : null;
    if (!m) return null;
    const parts = m.ids.map(id => {
      const a = ieltsWSFind(st, 'speaking', id);
      return { id, attempt: a, part: a ? a.part : null, band: a && a.result && ieltsIsBand(a.result.band) ? Number(a.result.band) : null };
    });
    const graded = parts.filter(p => p.band !== null);
    let bands = null, band = null;
    if (parts.length && graded.length === parts.length) {
      bands = {};
      IELTS_S_CRITERIA.forEach(c => {
        const xs = graded.map(p => p.attempt.result.bands && p.attempt.result.bands[c.key]).filter(ieltsIsBand).map(Number);
        bands[c.key] = xs.length ? Math.round(xs.reduce((x, y) => x + y, 0) / xs.length) : null;
      });
      band = ieltsCriteriaBand(bands, IELTS_S_CRITERIA);
    }
    return { parts, graded: graded.length, total: parts.length, bands, band };
  }
  // Buổi nói dở dang: câu kế tiếp chưa nói. answers: [{ blk, seconds }] theo thứ tự hỏi; seconds > 0 là đã nói.
  // Trả { bi, qi, said, total, done }: bi là Part thứ mấy của buổi, qi là câu thứ mấy trong Part đó
  function ieltsSNextAt(answers) {
    const xs = Array.isArray(answers) ? answers : [], i = xs.findIndex(a => !(Number(a && a.seconds) > 0));
    const said = xs.filter(a => Number(a && a.seconds) > 0).length;
    if (i < 0) return { bi: xs.length ? xs[xs.length - 1].blk : 0, qi: 0, said, total: xs.length, done: xs.length > 0 };
    return { bi: xs[i].blk, qi: xs.slice(0, i).filter(a => a.blk === xs[i].blk).length, said, total: xs.length, done: false };
  }
  // Giám khảo thử của tuần (thứ Hai tới Chủ nhật) chứa ngày today, nếu đã làm
  function ieltsSMockThisWeek(ielts, today) {
    const wk = weekKey(toDayKey(today === undefined ? dayKey() : today));
    const xs = normalizeIelts(ielts).sMocks.filter(m => m.kind === 'mock' && isDay(m.day) && weekKey(m.day) === wk);
    return xs.length ? xs[xs.length - 1] : null;
  }
  // ---------- Đợt 4b: Nghe chép theo câu và Nhại theo trên audio thật ----------
  // Một bài nghe = một file audio người học tự có (sách Cambridge, VOA, TED… trong thư mục IELTS), chia thành từng câu có mốc
  // thời gian (giây). Bản chữ do Whisper chép hoặc người học gõ; chỉ lưu trong data/user, không đưa vào repo.
  const IELTS_NGHE_MODES = { d: 'Nghe chép', sh: 'Nhại theo' };
  // Khổ luyện (20/12/2026, người học thấy Nghe khoảng 3 giờ/tuần là quá ít): mỗi ngày 30 câu, khoảng 45 phút,
  // làm theo từng lượt IELTS_NGHE_BATCH câu. Trước đó 10 câu/ngày.
  const IELTS_NGHE_DAILY = 30;
  const IELTS_NGHE_BATCH = 10;
  const IELTS_NGHE_MIN_PER = 1.5;   // phút cho một câu: nghe, chép hoặc nhại, xem chỗ sai
  // Khổ luyện Viết (20/12): mỗi ngày 6 câu với cụm mới (2 lượt × 3 câu), trước đó 3 câu
  const IELTS_SENT_DAILY = 6;
  // Bài Writing/Speaking đã chấm trong 7 ngày gần nhất, là bài gốc và chưa làm lại: kế hoạch giao làm lại theo góp ý.
  // Lấy bài mới nhất trước (góp ý còn nhớ). Trả null nếu không có.
  const IELTS_REDO_DAYS = 7;
  function ieltsRedoPick(ielts, skill, today) {
    const list = ieltsWSList(ielts, skill === 'speaking' ? 'speaking' : 'writing');
    const k = toDayKey(today === undefined ? dayKey() : today);
    const from = addDays(k, -IELTS_REDO_DAYS);
    const redone = new Set(list.filter(a => a.redoOf).map(a => a.redoOf));
    const c = list.filter(a => !a.redoOf && !redone.has(a.id) && a.result && ieltsIsBand(a.result.band) && isDay(a.day) && a.day >= from && a.day <= k)
      .sort((a, b) => (Number(b.t) || 0) - (Number(a.t) || 0));
    return c[0] || null;
  }
  function ieltsNgheNormClip(c) {
    if (!c || typeof c !== 'object' || !c.id || !c.rel) return null;
    const segs = (Array.isArray(c.segs) ? c.segs : [])
      .filter(s => s && s.id && Number.isFinite(Number(s.s)) && Number.isFinite(Number(s.e)) && Number(s.e) > Number(s.s))
      .map(s => ({ id: String(s.id), s: Number(s.s), e: Number(s.e), text: typeof s.text === 'string' ? s.text : '' }))
      .sort((a, b) => a.s - b.s);
    const pos = x => (Number.isInteger(x) && x >= 0 ? x : 0);
    return Object.assign({}, c, { id: String(c.id), rel: String(c.rel), name: String(c.name || c.rel), segs, pos: pos(c.pos), shPos: pos(c.shPos), src: c.src === 'tay' ? 'tay' : 'whisper' });
  }
  // Tách lời Whisper (từ có mốc ms) thành câu: hết câu ở dấu . ? ! (đủ 3 từ) hoặc khoảng lặng từ 0,8 giây (đủ 4 từ);
  // câu dài quá 25 từ hoặc 12 giây thì cắt ở chỗ nghỉ dài nhất (ưu tiên sau dấu phẩy) trong nửa sau. Mẩu 1–2 từ gộp vào câu bên cạnh.
  // Mốc nới ra một chút (đầu 0,15 giây, cuối 0,35 giây) nhưng không lấn sang câu kề. Trả [{ s, e, text }] theo giây.
  function ieltsSegmentWords(words, opts) {
    const o = opts || {};
    const maxWords = o.maxWords || 25, maxMs = (o.maxSec || 12) * 1000, gapMs = o.gapMs || 800;
    const ws = (Array.isArray(words) ? words : [])
      .filter(w => w && String(w.w || '').trim() && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)))
      .map(w => ({ w: String(w.w).trim(), start: Number(w.start), end: Math.max(Number(w.end), Number(w.start)) }));
    const groups = [];
    let cur = [];
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i], next = ws[i + 1];
      cur.push(w);
      if (!next) break;
      const gap = next.start - w.end;
      if ((/[.?!]["')\]]*$/.test(w.w) && cur.length >= 3) || (gap >= gapMs && cur.length >= 4)) { groups.push(cur); cur = []; continue; }
      if (cur.length >= maxWords || w.end - cur[0].start >= maxMs) {
        let best = cur.length - 1, bestScore = -Infinity;
        for (let j = Math.floor(cur.length / 2); j < cur.length; j++) {
          const nx = j + 1 < cur.length ? cur[j + 1] : next;
          const sc = nx.start - cur[j].end + (/[,;:]$/.test(cur[j].w) ? 400 : 0);
          if (sc > bestScore) { bestScore = sc; best = j; }
        }
        groups.push(cur.slice(0, best + 1));
        cur = cur.slice(best + 1);
      }
    }
    if (cur.length) groups.push(cur);
    // Gộp mẩu ngắn: vào câu trước nếu sát (dưới 1,5 giây), không thì vào câu sau
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].length >= 3 || groups.length === 1) continue;
      const g = groups[i];
      const prev = groups[i - 1], nxt = groups[i + 1];
      if (prev && g[0].start - prev[prev.length - 1].end < 1500) { groups[i - 1] = prev.concat(g); groups.splice(i, 1); i--; }
      else if (nxt) { groups[i + 1] = g.concat(nxt); groups.splice(i, 1); i--; }
    }
    const r2 = x => Math.round(x * 100) / 100;
    // Đệm đầu 0,15 giây, đuôi 0,35 giây; khoảng lặng giữa hai câu quá ngắn thì cắt ở giữa để hai câu không chồng nhau
    const cut = i => {
      const b = groups[i][groups[i].length - 1].end / 1000, a = groups[i + 1][0].start / 1000;
      return b + 0.35 <= a - 0.15 ? null : (b + Math.max(a, b)) / 2;
    };
    return groups.map((g, i) => {
      const a = g[0].start / 1000, b = g[g.length - 1].end / 1000;
      const cPrev = i > 0 ? cut(i - 1) : null, cNext = i < groups.length - 1 ? cut(i) : null;
      return { s: r2(cPrev !== null ? cPrev : Math.max(0, a - 0.15)), e: r2(cNext !== null ? cNext : b + 0.35), text: g.map(w => w.w).join(' ') };
    });
  }
  // Chọn chỗ cắt file dài thành đoạn ≤ maxSec để Whisper chép: trong khoảng 60–100% độ dài tối đa, lấy chỗ lặng nhất
  // (trung bình mức âm của 5 khung liền nhau thấp nhất). levels: mức âm từng khung, frameSec: độ dài một khung. Trả mốc cắt (giây).
  function ieltsPickCuts(levels, frameSec, maxSec) {
    const lv = Array.isArray(levels) || ArrayBuffer.isView(levels) ? levels : [];
    const fsec = Number(frameSec) || 0.05;
    const maxF = Math.max(10, Math.floor((Number(maxSec) || 110) / fsec));
    const n = lv.length;
    const cuts = [];
    let pos = 0;
    while (n - pos > maxF) {
      const a = pos + Math.floor(maxF * 0.6), b = pos + maxF;
      let best = b, bestV = Infinity;
      for (let i = a; i <= b - 2; i++) {
        let s = 0, c = 0;
        for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { s += Number(lv[j]) || 0; c++; }
        const v = s / c;
        if (v <= bestV) { bestV = v; best = i; }
      }
      cuts.push(Math.round(best * fsec * 100) / 100);
      pos = best;
    }
    return cuts;
  }
  // Ô tìm file nghe: chữ nào cũng phải có, không cần dấu; "vol 5" chỉ khớp Vol 5 hay Vol 05, không khớp "Vol 01 / test 5"
  function ieltsTimFile(q) {
    const s = stripDiacritics(String(q || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const cap = [], le = s.replace(/([a-z]+) ?0*(\d+)(?![a-z0-9])/g, (m, w, n) => { cap.push(new RegExp('(^|[^a-z])' + w + '[a-z]*[^a-z0-9]*0*' + n + '(?!\\d)')); return ' '; }).split(' ').filter(Boolean);
    return text => { const t = stripDiacritics(String(text || '')).toLowerCase(); return cap.every(r => r.test(t)) && le.every(w => t.includes(w)); };
  }
  // Bản chia câu đang dở (giữ ở trình duyệt để rời trang, tải lại hay tắt máy không phải nghe lại từ đầu):
  // { rel, n: số đoạn, next: đoạn kế tiếp, words: [[chữ, đầu, cuối]…], segs: các câu đang soát (đã nghe xong), name, src, t }
  function ieltsNgheNhap(raw) {
    const x = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    if (!x || !x.rel) return null;
    const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const words = (Array.isArray(x.words) ? x.words : []).filter(w => Array.isArray(w) && w[0]).map(w => [String(w[0]), num(w[1]), num(w[2])]);
    const segs = (Array.isArray(x.segs) ? x.segs : []).filter(s => s && s.id && num(s.e) > num(s.s)).map(s => ({ id: String(s.id), s: num(s.s), e: num(s.e), text: String(s.text || '') }));
    const n = Math.max(0, Math.round(num(x.n))), next = Math.max(0, Math.min(n, Math.round(num(x.next))));
    if (!segs.length && !next) return null;
    return { rel: String(x.rel), n, next, words, segs, name: String(x.name || ''), src: x.src === 'tay' ? 'tay' : 'whisper', t: num(x.t) };
  }
  // Nghe tiếp được từ đoạn nào: đúng file, đúng số đoạn (file đổi thì chỗ cắt đổi theo) thì trả { next, words }, không thì nghe từ đầu
  function ieltsNgheNhapTiep(raw, rel, n) {
    const d = ieltsNgheNhap(raw);
    if (!d || d.segs.length || d.rel !== String(rel || '') || d.n !== n) return { next: 0, words: [] };
    return { next: d.next, words: d.words.map(w => ({ w: w[0], start: w[1], end: w[2] })) };
  }
  // Tách chữ để so: chữ thường, bỏ dấu câu, giữ số thập phân, tách gạch nối, số viết bằng chữ (zero…twenty, thirty…ninety) thành số
  const NGHE_NUM = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50', sixty: '60', seventy: '70', eighty: '80', ninety: '90' };
  function ieltsDictTokens(text) {
    const raw = String(text || '').toLowerCase()
      .replace(/[’‘`]/g, "'").replace(/(\d),(\d{3})/g, '$1$2').replace(/(\d)\.(\d)/g, '$1_$2').replace(/%/g, ' percent ')
      .replace(/[^a-z0-9'_]+/g, ' ').split(' ')
      .map(w => w.replace(/^'+|'+$/g, '').replace(/_/g, '.'))
      .filter(Boolean);
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const v = NGHE_NUM[raw[i]];
      const u = NGHE_NUM[raw[i + 1]];
      // twenty-five / twenty five → 25
      if (v && Number(v) >= 20 && u && Number(u) >= 1 && Number(u) <= 9) { out.push(String(Number(v) + Number(u))); i++; continue; }
      out.push(v || raw[i]);
    }
    return out;
  }
  // Chính tả Anh–Mỹ coi như nhau: colour/color, realise/realize, centre/center, catalogue/catalog, travelled/traveled, programme/program
  function ieltsSpellKey(w) {
    let s = String(w || '');
    if (s === 'programme' || s === 'programmes') return s.replace('programme', 'program');
    if (s.length >= 6) s = s.replace(/isation(s)?$/, 'ization$1').replace(/is(e|ed|es|ing)$/, 'iz$1').replace(/ys(e|ed|es|ing)$/, 'yz$1').replace(/our(s|ed|ing|ful|ite|ites)?$/, 'or$1');
    if (s.length >= 5) s = s.replace(/tre(s)?$/, 'ter$1');
    if (s.length >= 7) s = s.replace(/ogue(s)?$/, 'og$1');
    if (s.length >= 8) s = s.replace(/ll(ed|ing|er|ers)$/, 'l$1');
    return s;
  }
  function editDist(a, b) {
    const m = a.length, n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  // So câu gõ với bản chữ: căn theo dãy con chung dài nhất. ops: ok (đúng), sai (gõ từ khác; ct = chỉ sai chính tả), thieu (bỏ sót), thua (gõ thừa).
  // score = số từ đúng / (số từ của câu + số từ gõ thừa).
  function ieltsDictDiff(refText, typedText) {
    const R = ieltsDictTokens(refText), T = ieltsDictTokens(typedText);
    const eq = (a, b) => a === b || ieltsSpellKey(a) === ieltsSpellKey(b);
    const n = R.length, m = T.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = eq(R[i], T[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const ops = [];
    let i = 0, j = 0, rRun = [], tRun = [];
    const flush = () => {
      const k = Math.min(rRun.length, tRun.length);
      for (let x = 0; x < k; x++) {
        const a = rRun[x], b = tRun[x];
        const close = a.length >= 3 && editDist(a, b) <= Math.max(1, Math.floor(a.length / 4));
        ops.push({ t: 'sai', w: a, typed: b, ct: close });
      }
      rRun.slice(k).forEach(w => ops.push({ t: 'thieu', w }));
      tRun.slice(k).forEach(w => ops.push({ t: 'thua', typed: w }));
      rRun = []; tRun = [];
    };
    while (i < n || j < m) {
      if (i < n && j < m && eq(R[i], T[j]) && dp[i][j] === dp[i + 1][j + 1] + 1) { flush(); ops.push({ t: 'ok', w: R[i], typed: T[j] }); i++; j++; }
      else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { tRun.push(T[j]); j++; }
      else { rRun.push(R[i]); i++; }
    }
    flush();
    const ok = ops.filter(x => x.t === 'ok').length;
    const thua = ops.filter(x => x.t === 'thua').length;
    return { ops, ok, total: n, thua, score: n + thua ? Math.round((ok / (n + thua)) * 1000) / 1000 : 0 };
  }
  // Điểm ôn từ tỉ lệ đúng: đúng hết 5, từ 90% 4, từ 75% 3, từ 50% 2, thấp hơn 1
  function ieltsNgheQuality(score) {
    const s = Number(score) || 0;
    return s >= 0.999 ? 5 : s >= 0.9 ? 4 : s >= 0.75 ? 3 : s >= 0.5 ? 2 : 1;
  }
  function ieltsNgheSaveClip(ielts, clip) {
    const st = normalizeIelts(ielts);
    const c = ieltsNgheNormClip(Object.assign({ t: Date.now() }, clip));
    if (!c) return st;
    return Object.assign({}, st, { nghe: Object.assign({}, st.nghe, { [c.id]: c }) });
  }
  function ieltsNgheRemoveClip(ielts, id) {
    const st = normalizeIelts(ielts);
    const nghe = Object.assign({}, st.nghe);
    delete nghe[id];
    const ngheReview = {};
    Object.keys(st.ngheReview).forEach(k => { if (k.split(':')[1] !== id) ngheReview[k] = st.ngheReview[k]; });
    return Object.assign({}, st, { nghe, ngheReview });
  }
  // Ghi một lượt nghe chép (d) hoặc nhại (sh) của một câu. Câu chưa có trong hộp chỉ vào hộp khi chưa tốt
  // (nghe chép chưa đúng hết, nhại dưới 75%); câu đã trong hộp thì lên/xuống hộp, làm lại trong ngày chỉ ghi điểm.
  function ieltsNgheRecord(ielts, clipId, segId, mode, score, today) {
    const st = normalizeIelts(ielts);
    if (!IELTS_NGHE_MODES[mode] || !st.nghe[clipId]) return st;
    const k = today || dayKey();
    const key = mode + ':' + clipId + ':' + segId;
    const q = ieltsNgheQuality(score);
    const prev = st.ngheReview[key];
    const ngheReview = Object.assign({}, st.ngheReview);
    if (prev) { if (prev.day !== k) ngheReview[key] = srsRecord(prev, q, k); }
    else if (mode === 'd' ? q < 5 : q < 3) ngheReview[key] = srsRecord(null, q, k);
    const log = st.ngheLog.concat([{ t: Date.now(), day: k, clip: clipId, seg: segId, mode, score: Math.round((Number(score) || 0) * 1000) / 1000 }]).slice(-400);
    return Object.assign({}, st, { ngheReview, ngheLog: log });
  }
  function ieltsNgheSegLabel(clip, segId) {
    const i = clip.segs.findIndex(s => s.id === segId);
    return i < 0 ? null : { i, seg: clip.segs[i] };
  }
  // Ôn tập: câu nghe chép sai / nhại chưa tốt tới hạn hộp (câu bị xóa khi chia lại thì bỏ)
  function ieltsNgheReviewList(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const out = [];
    Object.keys(st.ngheReview).forEach(key => {
      const [mode, clipId, segId] = key.split(':');
      const clip = st.nghe[clipId];
      if (!clip || !IELTS_NGHE_MODES[mode]) return;
      const at = ieltsNgheSegLabel(clip, segId);
      if (!at || (mode === 'd' && !at.seg.text.trim())) return;
      const srs = st.ngheReview[key];
      if (!srs || srs.day === k) return;
      const reason = srsReviewReason(srs, k);
      if (!reason) return;
      const last = st.ngheLog.slice().reverse().find(x => x.clip === clipId && x.seg === segId && x.mode === mode);
      out.push({
        id: key, mode, clipId, segId, srs, reason,
        title: clip.name + ' · câu ' + (at.i + 1),
        sub: IELTS_NGHE_MODES[mode] + (last ? ' · lần trước đúng ' + Math.round(last.score * 100) + '%' : ''),
        href: '#/ielts/nghe-chep/on',
      });
    });
    return out.sort(srsSort);
  }
  function ieltsNgheBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).ngheReview)); }
  // Số câu đã luyện trong ngày (mỗi câu mỗi kiểu tính một lần) và tỉ lệ đúng trung bình 50 lượt nghe chép gần nhất
  function ieltsNgheStats(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const todayKeys = new Set(st.ngheLog.filter(x => x.day === k).map(x => x.mode + ':' + x.clip + ':' + x.seg));
    const d = st.ngheLog.filter(x => x.mode === 'd').slice(-50);
    const clips = Object.values(st.nghe);
    return {
      today: todayKeys.size,
      dictAvg: d.length ? Math.round((d.reduce((t, x) => t + x.score, 0) / d.length) * 100) : null,
      clips: clips.length,
      segs: clips.reduce((t, c) => t + c.segs.length, 0),
    };
  }
  // ---------- Đợt 4c: Phát âm theo lỗi hay gặp của người Việt (data/ielts/pron-drills.json) ----------
  // Bài luyện: cặp từ dễ nhầm (pair), đuôi -s/-es (s), đuôi -ed (ed), trọng âm từ (stress). Hộp ôn 'p:<id>'.
  const IELTS_PRON_ENDINGS = { s: [['s', '/s/'], ['z', '/z/'], ['iz', '/ɪz/']], ed: [['t', '/t/'], ['d', '/d/'], ['id', '/ɪd/']] };
  // Đọc đuôi theo âm cuối (IPA) của từ gốc: -s → /ɪz/ sau âm xuýt, /s/ sau âm vô thanh, còn lại /z/; -ed → /ɪd/ sau /t d/, /t/ sau âm vô thanh, còn lại /d/
  function ieltsPronEndingRule(kind, last) {
    const p = String(last || '');
    if (kind === 's') return ['s', 'z', 'ʃ', 'ʒ', 'tʃ', 'dʒ'].includes(p) ? 'iz' : ['p', 't', 'k', 'f', 'θ'].includes(p) ? 's' : 'z';
    if (kind === 'ed') return ['t', 'd'].includes(p) ? 'id' : ['p', 'k', 'f', 's', 'ʃ', 'tʃ', 'θ'].includes(p) ? 't' : 'd';
    return null;
  }
  // Ghi một câu: đúng → điểm 4, sai → 1 (về hộp 1). Làm lại trong ngày không đẩy hộp thêm.
  function ieltsPronRecord(ielts, id, ok, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const key = 'p:' + id;
    const prev = st.pronReview[key];
    if (prev && prev.day === k) return st;
    return Object.assign({}, st, { pronReview: Object.assign({}, st.pronReview, { [key]: srsRecord(prev, ok ? 4 : 1, k) }) });
  }
  // Câu phát âm tới hạn ôn. items (nếu có) để bỏ câu không còn trong dữ liệu và gắn nội dung.
  function ieltsPronReviewList(ielts, items, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const byId = Array.isArray(items) ? new Map(items.map(x => [x.id, x])) : null;
    const out = [];
    Object.keys(st.pronReview).forEach(key => {
      if (key.indexOf('p:') !== 0) return;
      const id = key.slice(2);
      if (byId && !byId.has(id)) return;
      const srs = st.pronReview[key];
      if (!srs || srs.day === k) return;
      const reason = srsReviewReason(srs, k);
      if (reason) out.push({ id: key, itemId: id, srs, reason, item: byId ? byId.get(id) : null });
    });
    return out.sort(srsSort);
  }
  function ieltsPronBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).pronReview)); }
  // Chọn câu cho một lượt: câu tới hạn trước, rồi câu chưa luyện xen kẽ các nhóm (group: chỉ một nhóm), tối đa n
  function ieltsPronPick(ielts, items, today, n, group) {
    const st = normalizeIelts(ielts);
    const list = (Array.isArray(items) ? items : []).filter(x => x && x.id && (!group || x.group === group));
    const due = ieltsPronReviewList(st, list, today).map(x => x.item);
    const seen = new Set(Object.keys(st.pronReview).map(key => key.slice(2)));
    const byG = new Map();
    list.filter(x => !seen.has(x.id)).forEach(x => { if (!byG.has(x.group)) byG.set(x.group, []); byG.get(x.group).push(x); });
    const fresh = [];
    for (let more = true; more;) { more = false; byG.forEach(a => { if (a.length) { fresh.push(a.shift()); more = true; } }); }
    return due.concat(fresh).slice(0, Number(n) || 12);
  }
  // Mỗi nhóm: tổng số câu, đã luyện, đã chắc (hộp 3 trở lên)
  function ieltsPronStats(ielts, items) {
    const st = normalizeIelts(ielts);
    const out = {};
    (Array.isArray(items) ? items : []).forEach(x => {
      const g = out[x.group] || (out[x.group] = { total: 0, seen: 0, strong: 0 });
      g.total++;
      const r = st.pronReview['p:' + x.id];
      if (r) { g.seen++; if ((Number(r.box) || 0) >= 3) g.strong++; }
    });
    return out;
  }
  // ---------- Đợt 5a: Luyện đọc = đọc lướt có bấm giờ + săn paraphrase (bài học thuật AI soạn mới, không chép sách) ----------
  // Một bộ: bài đọc 5–7 đoạn (A, B, C…) đã tách câu, 4 câu ý chính (làm ngay sau khi đọc lướt, không nhìn bài),
  // 5 câu True/False/Not Given và 3 câu "đoạn nào chứa thông tin", mỗi câu có câu chứng cứ trong bài và cặp paraphrase.
  const IELTS_R_ABBR = new Set(['e.g', 'i.e', 'etc', 'vs', 'dr', 'mr', 'mrs', 'ms', 'prof', 'st', 'no', 'approx', 'fig', 'al', 'jr', 'sr', 'inc', 'ltd', 'co', 'mt', 'ca', 'c']);
  // Tách đoạn văn thành câu; không cắt sau chữ viết tắt (e.g., Dr., U.S.) hay chữ cái đầu tên riêng
  function ieltsRSplit(text) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    const out = [];
    let from = 0;
    const re = /([.!?])(["'”’)\]]*)\s+(?=["'“‘(]?[A-Z0-9])/g;
    let m;
    while ((m = re.exec(s))) {
      if (m[1] === '.') {
        const before = s.slice(from, m.index).split(' ').pop().replace(/^["'“‘(]+/, '');
        if (IELTS_R_ABBR.has(before.toLowerCase()) || /^[A-Z]$/.test(before) || /^([a-z]\.)+[a-z]$/i.test(before)) continue;
      }
      out.push(s.slice(from, m.index + m[1].length + m[2].length).trim());
      from = re.lastIndex;
    }
    if (from < s.length) out.push(s.slice(from).trim());
    return out.filter(Boolean);
  }
  const rNorm = x => String(x || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9%' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Tìm câu chứng cứ: câu chứa trọn trích dẫn (trích dẫn hai câu thì từng câu), không có thì câu trùng ≥ 75% số từ
  function ieltsRFindSents(sents, quote) {
    const nq = rNorm(quote);
    if (nq.split(' ').length < 3) return [];
    const ns = sents.map(rNorm);
    const whole = ns.findIndex(x => x.includes(nq));
    if (whole >= 0) return [whole];
    const parts = ieltsRSplit(quote).map(rNorm).filter(x => x.split(' ').length >= 3);
    if (parts.length > 1) {
      const idx = parts.map(p => ns.findIndex(x => x.includes(p)));
      if (idx.every(i => i >= 0)) return Array.from(new Set(idx)).sort((a, b) => a - b);
    }
    const qs = new Set(nq.split(' '));
    let best = -1, bestR = 0;
    ns.forEach((x, i) => {
      const w = x.split(' ');
      const r = w.filter(t => qs.has(t)).length / Math.max(w.length, qs.size);
      if (r > bestR) { bestR = r; best = i; }
    });
    return bestR >= 0.75 ? [best] : [];
  }
  const IELTS_R_TFNG = { 'true': 'T', 't': 'T', 'false': 'F', 'f': 'F', 'not given': 'NG', 'ng': 'NG', 'notgiven': 'NG' };
  const IELTS_R_TFNG_LABEL = { T: 'True', F: 'False', NG: 'Not Given' };
  // Đợt 6c: bài luyện theo một dạng câu (focus). Mã trùng mã dạng câu Reading trong IELTS_TYPES để nối với điểm yếu;
  // Summary completion ở đây là điền từ lấy trong bài (dạng "summary" của đề gồm cả note/table/flow-chart completion).
  const IELTS_R_FOCUS = {
    headings: { label: 'Matching headings', min: 4 },
    summary: { label: 'Summary completion', min: 4 },
    mcq: { label: 'Multiple choice', min: 3 },
    // 22/12/2026: năm dạng nữa của đề Reading Academic (ielts.org, mục Types of question). Diagram label completion không có ở đây:
    // hình phải là hình thật nên dạng đó luyện bằng đề trong sách (Kho đề, lọc theo dạng).
    ynng: { label: 'Yes/No/Not Given', min: 4 },
    'match-features': { label: 'Matching features', min: 4 },
    endings: { label: 'Matching sentence endings', min: 4 },
    sentence: { label: 'Sentence completion', min: 4 },
    short: { label: 'Short-answer questions', min: 4 },
  };
  const IELTS_R_HUNT_LABEL = {
    tfng: 'True/False/Not Given', match: 'Đoạn nào chứa thông tin', heading: 'Matching headings', summary: 'Summary completion', mcq: 'Multiple choice',
    ynng: 'Yes/No/Not Given', feature: 'Matching features', ending: 'Matching sentence endings', sentence: 'Sentence completion', short: 'Short-answer questions',
  };
  const IELTS_R_YNNG = { yes: 'Y', y: 'Y', no: 'N', n: 'N', 'not given': 'NG', ng: 'NG', notgiven: 'NG' };
  const IELTS_R_YNNG_LABEL = { Y: 'Yes', N: 'No', NG: 'Not Given' };
  // Các dạng gõ từ lấy trong bài
  const IELTS_R_GAP_TYPES = ['summary', 'sentence', 'short'];
  function ieltsRIsGap(h) { return !!h && IELTS_R_GAP_TYPES.includes(h.type); }
  // Độ dài một bài: ielts.org ghi ba bài dài tổng cộng 2.150–2.750 từ, tức khoảng 717–917 từ một bài. Bài AI soạn hụt quá 10% thì bỏ.
  const IELTS_R_WORDS = { lo: 750, hi: 900, min: 645 };
  const IELTS_R_ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
  function ieltsRFocusOk(f) { return Object.prototype.hasOwnProperty.call(IELTS_R_FOCUS, f) ? f : ''; }
  // Khóa lọc trùng cho kho đề IELTS do AI soạn (18/12/2026): theo nội dung đã chuẩn hóa, không theo nhãn topic.
  // Trước đây khóa là topic: cùng một đề Task 2 đổi nhãn thì lọt, hai đề khác nhau cùng nhãn thì mất một.
  function ieltsBufKey(kind, it) {
    if (!it || typeof it !== 'object') return '';
    if (kind === 'ielts_w2') return normalizeText(it.question);
    if (kind === 'ielts_s_set') return it.part2 && typeof it.part2 === 'object' ? normalizeText(it.part2.title) : '';
    if (kind === 'ielts_r_set') {
      // Bài đã qua ieltsRFromAI có paras [{ l, s: [câu] }]; dữ liệu thô của AI có paragraphs [chuỗi]
      const text = Array.isArray(it.paras)
        ? it.paras.map(p => (p && Array.isArray(p.s) ? p.s.join(' ') : '')).join(' ')
        : (Array.isArray(it.paragraphs) ? it.paragraphs.join(' ') : '');
      return normalizeText(text).slice(0, 400);
    }
    return '';
  }
  // Giữ mục đầu tiên của mỗi khóa; seen là các khóa đã có (kho, lịch sử) và được thêm khóa mới vào. Khóa rỗng không lọc.
  function dedupeByKey(items, keyOf, seen) {
    const s = seen instanceof Set ? seen : new Set();
    return (Array.isArray(items) ? items : []).filter(it => {
      if (!it) return false;
      const k = keyOf(it);
      if (k && s.has(k)) return false;
      if (k) s.add(k);
      return true;
    });
  }
  // Xáo cố định theo chữ (AI hay xếp tiêu đề theo thứ tự đoạn; xáo theo băm để thứ tự không lộ đáp án và test lặp lại được)
  function rHashSort(list, key) {
    const h = x => { let v = 2166136261; const t = String(key(x)); for (let i = 0; i < t.length; i++) { v ^= t.charCodeAt(i); v = Math.imul(v, 16777619) >>> 0; } return v; };
    return list.map(x => [h(x), x]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  }
  // Đếm từ như đề thi: từ có gạch nối tính là một từ; num (đề ghi AND/OR A NUMBER) thì con số không tính vào số từ
  function ieltsRWordCount(text, num) {
    const list = String(text || '').trim().split(/\s+/).filter(w => /[a-z0-9]/i.test(w));
    return num ? list.filter(w => !/^\D?\d[\d.,]*(%|s)?$/.test(w) && !w.toLowerCase().split('-').every(x => NGHE_NUM[x])).length : list.length;
  }
  // So đáp án: bỏ hoa/thường, dấu câu, gạch nối; số viết bằng chữ hay bằng số như nhau; chính tả Anh hay Mỹ đều được
  const rGapKey = x => ieltsDictTokens(String(x || '').replace(/\bper cent\b/gi, 'percent')).map(ieltsSpellKey).join(' ');
  // Điền từ: đúng khi khớp đáp án (hoặc đáp án khác AI ghi, cũng lấy trong bài); quá số từ là sai như phòng thi. Thêm a, an, the ở
  // đầu vẫn được nếu còn trong số từ và trước chỗ trống chưa có từ hạn định.
  function ieltsRGapOk(given, h) {
    const g = rGapKey(given);
    if (!g || !h || ieltsROverLimit(given, h)) return false;
    const keys = [h.ans].concat(h.alts || []).map(rGapKey);
    if (keys.includes(g)) return true;
    const lead = String(h.q || '').split(/_{3,}/)[0];
    const before = ((lead.match(/([A-Za-z]+)\s*$/) || [])[1] || '').toLowerCase();
    if (/['’]s?\s*$/.test(lead)) return false;
    if (/_{3,}/.test(String(h.q || '')) && ['a', 'an', 'the', 'this', 'that', 'these', 'those', 'its', 'their', 'his', 'her', 'our', 'my', 'your', 'some', 'any', 'no', 'each', 'every', 'many', 'several', 'few', 'two', 'three'].includes(before)) return false;
    return /^(a|an|the) /.test(g) && keys.includes(g.replace(/^(a|an|the) /, ''));
  }
  // Cú bấm thứ hai trở đi của một lần bấm đúp (count > 1) rơi vào nút khác với cú trước thì là bấm lạc
  function strayPress(prev, sig, count) { return count > 1 && sig !== prev; }
  function ieltsROverLimit(given, h) { return ieltsRWordCount(given, !!(h && h.num)) > (Number(h && h.limit) || 2); }
  // Kiểm và đổi bài AI soạn sang dạng lưu; câu nào không tìm được chứng cứ đúng trong bài thì bỏ (không đoán).
  // focus (Đợt 6c): '' là bài thường (T/F/NG + đoạn nào); headings/summary/mcq là bài luyện riêng dạng đó.
  function ieltsRFromAI(raw, focus) {
    const fx = ieltsRFocusOk(focus);
    const r = raw && typeof raw === 'object' ? raw : {};
    const str = x => (typeof x === 'string' ? x.trim() : '');
    const paras = (Array.isArray(r.paragraphs) ? r.paragraphs : []).map(str)
      .map(t => t.replace(/^\(?[A-H][).:]\s+/, '')).filter(t => t.split(/\s+/).length >= 15)
      .slice(0, 8).map((t, i) => ({ l: String.fromCharCode(65 + i), s: ieltsRSplit(t) }));
    if (paras.length < 4) return null;
    const sents = [], paraOf = [];
    paras.forEach((p, pi) => p.s.forEach(x => { sents.push(x); paraOf.push(pi); }));
    const words = sents.join(' ').split(/\s+/).filter(Boolean).length;
    if (words < 350) return null;
    const pairsOf = (list, q, ev) => (Array.isArray(list) ? list : [])
      .map(p => (Array.isArray(p) ? { q: str(p[0]), p: str(p[1]) } : p && typeof p === 'object' ? { q: str(p.q || p.question), p: str(p.p || p.passage) } : null))
      .filter(p => p && p.q && p.p && rNorm(q).includes(rNorm(p.q)) && ev.some(i => rNorm(sents[i]).includes(rNorm(p.p))))
      .slice(0, 4).map(p => [p.q, p.p]);
    const gist = (Array.isArray(r.gist) ? r.gist : []).map((g, i) => {
      const q = str(g && (g.q || g.question));
      const opts = (Array.isArray(g && g.options) ? g.options : []).map(str).filter(Boolean);
      const ans = Number(g && g.answer);
      if (!q || opts.length !== 4 || new Set(opts.map(rNorm)).size !== 4 || !Number.isInteger(ans) || ans < 0 || ans > 3) return null;
      return { id: 'g' + (i + 1), q, opts, ans, why: str(g.why_vi) };
    }).filter(Boolean).slice(0, 5);
    const hunt = [];
    (Array.isArray(r.tfng) ? r.tfng : []).forEach((x, i) => {
      const q = str(x && (x.statement || x.q));
      const ans = IELTS_R_TFNG[rNorm(x && x.answer)];
      const ev = ieltsRFindSents(sents, x && x.evidence);
      if (!q || !ans || !ev.length) return;
      hunt.push({ id: 't' + (i + 1), type: 'tfng', q, ans, ev, pairs: pairsOf(x.pairs, q, ev), why: str(x.why_vi) });
    });
    (Array.isArray(r.matching) ? r.matching : []).forEach((x, i) => {
      const q = str(x && (x.statement || x.q));
      const letter = str(x && x.paragraph).toUpperCase().replace(/[^A-H]/g, '').slice(0, 1);
      const pi = paras.findIndex(p => p.l === letter);
      const ev = ieltsRFindSents(sents, x && x.evidence);
      // Chứng cứ phải nằm đúng đoạn AI ghi là đáp án; lệch nhau là câu hỏng
      if (!q || pi < 0 || !ev.length || ev.some(j => paraOf[j] !== pi)) return;
      hunt.push({ id: 'm' + (i + 1), type: 'match', q, ans: letter, ev, pairs: pairsOf(x.pairs, q, ev), why: str(x.why_vi) });
    });
    const base = { title: str(r.title) || 'Bài đọc', topic: str(r.topic) || str(r.title), paras, words, gist };
    if (fx === 'headings') {
      // Mỗi đoạn một tiêu đề (chứng cứ = câu mang ý chính, phải nằm trong đúng đoạn) + 2–3 tiêu đề nhiễu
      const list = [], qs = [];
      (Array.isArray(r.headings) ? r.headings : []).forEach(x => {
        const text = str(x && (x.text || x.heading));
        if (!text || text.split(/\s+/).length > 14 || list.some(y => rNorm(y.text) === rNorm(text))) return;
        const letter = str(x && x.paragraph).toUpperCase().replace(/[^A-H]/g, '').slice(0, 1);
        const pi = letter ? paras.findIndex(p => p.l === letter) : -1;
        const item = { text };
        list.push(item);
        if (pi < 0 || qs.some(q => q.pi === pi)) return;
        const ev = ieltsRFindSents(sents, x.evidence);
        if (!ev.length || ev.some(j => paraOf[j] !== pi)) return;
        qs.push({ pi, item, ev, pairs: pairsOf(x.pairs, text, ev), why: str(x.why_vi) });
      });
      if (qs.length < IELTS_R_FOCUS.headings.min || list.length < qs.length + 2 || list.length > IELTS_R_ROMAN.length) return null;
      const headings = rHashSort(list, x => x.text).map((x, i) => Object.assign(x, { id: IELTS_R_ROMAN[i] }));
      const hunt = qs.sort((a, b) => a.pi - b.pi).map(q => ({ id: 'h' + paras[q.pi].l, type: 'heading', q: 'Đoạn ' + paras[q.pi].l, para: paras[q.pi].l, ans: q.item.id, ev: q.ev, pairs: q.pairs, why: q.why }));
      if (gist.length < 3) return null;
      return Object.assign(base, { focus: fx, headings: headings.map(x => ({ id: x.id, text: x.text })), hunt });
    }
    if (fx === 'summary') {
      // Đoạn tóm tắt có chỗ trống [1], [2]…; đáp án chép đúng từ câu chứng cứ, không quá limit từ
      const sm = r.summary && typeof r.summary === 'object' ? r.summary : {};
      const text = str(sm.text);
      const limit = [1, 2, 3].includes(Number(sm.limit)) ? Number(sm.limit) : 2;
      const sumSents = ieltsRSplit(text);
      const hunt = [];
      (Array.isArray(sm.gaps) ? sm.gaps : []).forEach(x => {
        const n = Number(x && x.n);
        const mark = '[' + n + ']';
        const ans = str(x && x.answer);
        if (!Number.isInteger(n) || n < 1 || text.split(mark).length !== 2 || !ans || ans.split(/\s+/).length > limit) return;
        const ev = ieltsRFindSents(sents, x.evidence);
        if (!ev.length || !ev.some(i => (' ' + rNorm(sents[i]) + ' ').includes(' ' + rNorm(ans) + ' '))) return;
        const sq = sumSents.find(t => t.includes(mark)) || text;
        const q = sq.replace(mark, '____').replace(/\[\d+\]/g, '…');
        const alts = (Array.isArray(x.alts) ? x.alts : []).map(str).filter(a => a && a.split(/\s+/).length <= limit && rNorm(a) !== rNorm(ans) && ev.some(i => (' ' + rNorm(sents[i]) + ' ').includes(' ' + rNorm(a) + ' '))).slice(0, 3);
        hunt.push({ id: 's' + n, type: 'summary', n, q, ans, alts, limit, ev, pairs: pairsOf(x.pairs, q, ev), why: str(x.why_vi) });
      });
      hunt.sort((a, b) => a.n - b.n);
      if (gist.length < 3 || hunt.length < IELTS_R_FOCUS.summary.min) return null;
      // Chỗ trống bị loại thì hiện đáp án luôn trong đoạn tóm tắt (không để trống mà không hỏi)
      let shown = text;
      (Array.isArray(sm.gaps) ? sm.gaps : []).forEach(x => { const n = Number(x && x.n); if (!hunt.some(h => h.n === n) && str(x && x.answer)) shown = shown.replace('[' + n + ']', str(x.answer)); });
      if (/\[\d+\]/.test(shown.replace(/\[(\d+)\]/g, (m, d) => (hunt.some(h => h.n === Number(d)) ? '' : m)))) return null;
      return Object.assign(base, { focus: fx, summary: { title: str(sm.title), text: shown, limit }, hunt });
    }
    if (fx === 'mcq') {
      const hunt = [];
      (Array.isArray(r.mcq) ? r.mcq : []).forEach((x, i) => {
        const q = str(x && (x.q || x.question));
        const opts = (Array.isArray(x && x.options) ? x.options : []).map(str).filter(Boolean);
        const a = Number(x && x.answer);
        const ev = ieltsRFindSents(sents, x && x.evidence);
        if (!q || opts.length !== 4 || new Set(opts.map(rNorm)).size !== 4 || !Number.isInteger(a) || a < 0 || a > 3 || !ev.length) return;
        hunt.push({ id: 'c' + (i + 1), type: 'mcq', q, opts, ans: 'ABCD'[a], ev, pairs: pairsOf(x.pairs, q + ' ' + opts[a], ev), why: str(x.why_vi) });
      });
      if (gist.length < 3 || hunt.length < IELTS_R_FOCUS.mcq.min) return null;
      return Object.assign(base, { focus: fx, hunt });
    }
    if (fx) return ieltsRExtraFocus(fx, r, { str, paras, sents, paraOf, base, gist, pairsOf });
    if (gist.length < 3 || hunt.filter(h => h.type === 'tfng').length < 3 || hunt.length < 5) return null;
    return Object.assign(base, { hunt });
  }
  // 22/12/2026: sáu dạng thêm. Câu hỏng thì bỏ: không có câu chứng cứ trong bài, đáp án không nằm trong câu chứng cứ, hoặc còn đáp án
  // khác cũng đúng (AI tự ghi ở "also", hoặc web thấy hai đáp án như nhau). Còn ít câu quá thì bỏ cả bài để soạn lại.
  function ieltsRExtraFocus(fx, r, o) {
    const { str, paras, sents, paraOf, base, gist, pairsOf } = o;
    const arrOf = x => (Array.isArray(x) ? x : []);
    const solo = x => !!x && typeof x === 'object' && !arrOf(x.also).concat(typeof x.also === 'string' ? [x.also] : []).map(str).some(Boolean);
    const has = (text, part) => (' ' + rNorm(text) + ' ').includes(' ' + rNorm(part) + ' ');
    // Cùng một câu hỏi: đáp án khác nhau thì bỏ hết, giống nhau thì giữ một
    const uniq = list => list.filter(x => { const same = list.filter(y => rNorm(y.q) === rNorm(x.q)); return same.every(y => String(y.ans) === String(x.ans)) && same[0] === x; });
    const byText = list => list.sort((a, b) => a.ev[0] - b.ev[0]);
    const out = (list, id, extra) => {
      if (gist.length < 3 || list.length < IELTS_R_FOCUS[fx].min) return null;
      return Object.assign(base, { focus: fx }, extra || {}, { hunt: list.map((h, i) => Object.assign({ id: id + (h.n || i + 1) }, h)) });
    };
    if (fx === 'ynng') {
      const list = byText(uniq(arrOf(r.ynng).map(x => {
        const q = str(x && (x.statement || x.q));
        const ans = IELTS_R_YNNG[rNorm(x && x.answer)];
        const ev = ieltsRFindSents(sents, x && x.evidence);
        return q && ans && ev.length && solo(x) ? { type: 'ynng', q, ans, ev, pairs: pairsOf(x.pairs, q, ev), why: str(x.why_vi) } : null;
      }).filter(Boolean)));
      if (['Y', 'N', 'NG'].some(a => !list.some(h => h.ans === a))) return null;
      return out(list, 'y');
    }
    if (fx === 'match-features') {
      // Danh sách đặc điểm (thường là tên người) xếp theo chữ cái; câu chứng cứ phải nói về đúng một mục trong danh sách
      const f = r.features && typeof r.features === 'object' && !Array.isArray(r.features) ? r.features : {};
      const names = arrOf(f.options).map(x => str(x && typeof x === 'object' ? x.text || x.name : x).replace(/^[A-H][).:]\s+/, '')).filter(Boolean);
      if (names.length < 3 || names.length > 8 || new Set(names.map(rNorm)).size !== names.length) return null;
      const last = names.map(x => rNorm(x).split(' ').pop());
      const opts = names.map((text, i) => ({ text, keys: [text].concat(last[i].length >= 4 && last.filter(y => y === last[i]).length === 1 ? [last[i]] : []) }));
      const named = i => opts.filter(x => x.keys.some(k => has(sents[i].replace(/['’]s\b/g, ''), k)));
      if (opts.some(x => !sents.some((_, i) => named(i).includes(x)))) return null;   // mục không hề có trong bài
      opts.sort((a, b) => (a.text < b.text ? -1 : 1)).forEach((x, i) => { x.id = String.fromCharCode(65 + i); });
      const owner = i => { for (let j = i; j >= 0 && paraOf[j] === paraOf[i]; j--) { const n = named(j); if (n.length) return n.length === 1 ? n[0] : null; } return null; };
      const list = uniq(arrOf(f.items).map(x => {
        const q = str(x && (x.statement || x.q));
        const want = rNorm(x && x.feature);
        const a = opts.find(y => rNorm(y.text) === want) || opts.find(y => y.keys.some(k => rNorm(k) === want));
        const ev = ieltsRFindSents(sents, x && x.evidence);
        if (!q || !a || !ev.length || !solo(x) || !ev.every(i => owner(i) === a) || a.keys.some(k => has(q, k))) return null;
        return { type: 'feature', q, ans: a.id, ev, pairs: pairsOf(x.pairs, q, ev), why: str(x.why_vi) };
      }).filter(Boolean));
      if (new Set(list.map(h => h.ans)).size < 2) return null;
      return out(list, 'f', { features: { title: str(f.title), options: opts.map(x => ({ id: x.id, text: x.text })) } });
    }
    if (fx === 'endings') {
      const e = r.endings && typeof r.endings === 'object' && !Array.isArray(r.endings) ? r.endings : {};
      const tidy = x => str(x).replace(/^(\.{2,}|…)\s*/, '').replace(/[.…]+$/, '').trim();
      const near = (a, b) => { const x = new Set(rNorm(a).split(' ')), y = new Set(rNorm(b).split(' ')); const both = Array.from(x).filter(w => y.has(w)).length; return both / (x.size + y.size - both) >= 0.75; };
      const good = t => { const n = t.split(/\s+/).filter(Boolean).length; return n >= 3 && n <= 22; };
      const rows = arrOf(e.items).map(x => ({ x, q: tidy(x && (x.start || x.q)), end: tidy(x && x.ending) })).filter(y => y.q && good(y.end));
      const extra = arrOf(e.extra).map(tidy).filter(good);
      const all = rows.map(y => y.end).concat(extra);
      const twin = t => all.filter(z => near(z, t)).length > 1;   // hai vế gần như một thì cả hai cùng đúng
      const pool = Array.from(new Set(all.filter(t => !twin(t))));
      const list = byText(uniq(rows.map(y => {
        const ev = ieltsRFindSents(sents, y.x.evidence);
        if (!ev.length || !solo(y.x) || !pool.includes(y.end)) return null;
        return { type: 'ending', q: y.q + ' …', ans: y.end, ev, pairs: pairsOf(y.x.pairs, y.q + ' ' + y.end, ev), why: str(y.x.why_vi) };
      }).filter(Boolean)));
      if (pool.length < list.length + 2 || pool.length > 10) return null;
      const ends = rHashSort(pool, t => t).map((text, i) => ({ id: String.fromCharCode(65 + i), text }));
      list.forEach(h => { h.ans = ends.find(z => z.text === h.ans).id; });
      return out(list, 'e', { endings: ends });
    }
    // Ba dạng gõ từ lấy trong bài. Trả null khi câu hỏng.
    const gap = (x, q, limit) => {
      const ans = str(x && x.answer).replace(/[.;:,]+$/, '');
      const ev = ieltsRFindSents(sents, x && x.evidence);
      if (!ans || !ev.length || !solo(x) || ieltsRWordCount(ans, true) > limit || /[a-z]['’](t|re|ve|ll|d|m)\b/i.test(ans)) return null;
      const inEv = a => ev.some(i => has(sents[i], a));
      if (!inEv(ans) || has(q, ans)) return null;
      // "clay and straw": điền clay hay straw đều được, trừ khi câu hỏi đã nhắc từ kia
      const esc = rNorm(ans).replace(/[^a-z0-9%' ]/g, '');
      const pair = ev.map(i => rNorm(sents[i])).some(t => [new RegExp('(?:^| )' + esc + ' (?:and|or) ([a-z0-9%\']+)'), new RegExp('(?:^| )([a-z0-9%\']+) (?:and|or) ' + esc + '(?: |$)')]
        .some(re => { const m = t.match(re); return m && !has(q, m[1]) && !IELTS_R_STOP.has(m[1]); }));
      if (pair) return null;
      const alts = arrOf(x.alts).map(str).filter(a => a && ieltsRWordCount(a, true) <= limit && rNorm(a) !== rNorm(ans) && inEv(a)).slice(0, 3);
      return { q, ans, alts, limit, num: true, ev, pairs: pairsOf(x.pairs, q, ev), why: str(x.why_vi) };
    };
    const limitOf = (v, d) => ([1, 2, 3].includes(Number(v)) ? Number(v) : d);
    if (fx === 'sentence' || fx === 'short') {
      const limit = limitOf(r.limit, fx === 'short' ? 3 : 2);
      const src = arrOf(fx === 'short' ? r.short : r.sentences);
      const list = byText(uniq(src.map(x => {
        const q = str(x && (x.q || x.question || x.text)).replace(/_{2,}|\[\d+\]/g, '____');
        const holes = q.split('____').length - 1;
        if (!q || (fx === 'short' ? holes !== 0 || !/\?$/.test(q) : holes !== 1)) return null;
        const g = gap(x, q, limit);
        // Câu chép nguyên văn bài đọc thì chỉ cần dò chữ, không còn là câu hỏi đọc hiểu
        if (!g || (fx === 'sentence' && g.ev.some(i => has(sents[i], q.replace('____', g.ans))))) return null;
        return Object.assign({ type: fx }, g);
      }).filter(Boolean)));
      return out(list, fx === 'short' ? 'q' : 'n', { limit });
    }
    return null;
  }
  const IELTS_R_STOP = new Set(['the', 'a', 'an', 'then', 'so', 'is', 'are', 'was', 'were', 'has', 'have', 'had', 'can', 'could', 'will', 'would', 'may', 'might', 'it', 'they', 'he', 'she', 'its', 'their', 'to', 'in', 'on', 'at', 'by', 'for', 'from', 'with', 'not', 'even', 'also', 'only', 'more', 'less', 'later', 'this', 'that', 'which']);
  function ieltsRSents(set) {
    const out = [];
    ((set && set.paras) || []).forEach((p, pi) => (p.s || []).forEach(x => out.push({ text: x, para: pi, l: p.l })));
    return out;
  }
  function ieltsRWpm(words, sec) { const s = Number(sec) || 0; return s >= 10 ? Math.round((Number(words) || 0) * 60 / s) : null; }
  // Chấm một câu săn: vị trí đúng khi câu bấm là câu chứng cứ; câu "đoạn nào" lấy đáp án từ đoạn của câu đã bấm
  function ieltsRHuntCheck(set, qid, pick, given) {
    const h = ((set && set.hunt) || []).find(x => x.id === qid);
    if (!h) return null;
    const si = pick === null || pick === undefined || pick === '' ? -1 : Number(pick);
    const sents = ieltsRSents(set);
    const loc = Number.isInteger(si) && h.ev.includes(si);
    if (ieltsRIsGap(h)) { const g = String(given || '').replace(/\s+/g, ' ').trim(); return { loc, ok: ieltsRGapOk(g, h), given: g }; }
    if (h.type === 'heading') { const g = String(given || '').toLowerCase().trim(); return { loc, ok: g === h.ans, given: g }; }
    const g = h.type === 'match' ? (sents[si] ? sents[si].l : String(given || '').toUpperCase()) : String(given || '').toUpperCase();
    return { loc, ok: g === h.ans, given: g };
  }
  // Điểm hộp ôn: ý chính đúng 5 / sai 1; săn: đúng cả chỗ lẫn đáp án 5, đúng đáp án mà sai chỗ 3, sai đáp án 1
  function ieltsRQuality(kind, loc, ok) { return kind === 'g' ? (ok ? 5 : 1) : (ok ? (loc ? 5 : 3) : 1); }
  function ieltsRSaveSet(ielts, set) {
    const st = normalizeIelts(ielts);
    if (!set || !set.id) return st;
    return Object.assign({}, st, { rSets: Object.assign({}, st.rSets, { [set.id]: Object.assign({ t: Date.now() }, set) }) });
  }
  // Dọn bộ cũ: giữ 12 bộ làm gần nhất, bộ còn câu ôn chưa vững (hộp ≤ 3) và 3 bộ mới lấy chưa làm; câu ôn mất bộ thì bỏ
  const IELTS_R_KEEP = 12;
  function ieltsRPrune(st) {
    const recent = new Set(st.rRuns.slice(-IELTS_R_KEEP).map(x => x.set));
    const need = new Set(Object.keys(st.rReview).filter(key => (Number(st.rReview[key].box) || 1) <= 3).map(key => key.split(':')[1]));
    const ran = new Set(st.rRuns.map(x => x.set));
    const fresh = new Set(Object.values(st.rSets).filter(s => !ran.has(s.id)).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 3).map(s => s.id));
    const rSets = {};
    Object.keys(st.rSets).forEach(id => { if (recent.has(id) || need.has(id) || fresh.has(id)) rSets[id] = st.rSets[id]; });
    const rReview = {};
    Object.keys(st.rReview).forEach(key => { if (rSets[key.split(':')[1]]) rReview[key] = st.rReview[key]; });
    return Object.assign({}, st, { rSets, rReview });
  }
  // Lưu một lượt luyện đọc. items: [{ kind 'g'|'h', id, ok, loc, given, pick, sec }]. Câu sai mới vào hộp ôn;
  // câu đã có trong hộp thì cập nhật (trừ khi hôm nay đã ôn).
  function ieltsRRecordRun(ielts, run, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const o = run || {};
    const set = st.rSets[o.set];
    if (!set) return { ielts: st, run: null };
    const t = Number(o.t) || Date.now();
    const items = (Array.isArray(o.items) ? o.items : []).filter(x => x && (x.kind === 'g' || x.kind === 'h') && x.id).map(x => {
      const h = x.kind === 'h' ? set.hunt.find(y => y.id === x.id) : null;
      return { kind: x.kind, id: String(x.id), ok: !!x.ok, loc: !!x.loc, given: String(x.given === undefined || x.given === null ? '' : x.given), pick: Number.isInteger(x.pick) ? x.pick : null, sec: Math.max(0, Math.round(Number(x.sec) || 0)), type: h ? h.type : 'gist', ans: h ? h.ans : '' };
    });
    const rv = Object.assign({}, st.rReview);
    items.forEach(x => {
      const key = x.kind + ':' + o.set + ':' + x.id;
      const q = ieltsRQuality(x.kind, x.loc, x.ok);
      const prev = rv[key];
      if (prev) { if (prev.day !== k) rv[key] = srsRecord(prev, q, k); }
      else if (q < 4) rv[key] = srsRecord(null, q, k);
    });
    const g = items.filter(x => x.kind === 'g'), h = items.filter(x => x.kind === 'h');
    const readSec = Math.max(0, Math.round(Number(o.readSec) || 0));
    const rec = {
      id: String(o.id || ('rr' + t.toString(36))), t, day: k, set: o.set, title: set.title, words: set.words, readSec, focus: set.focus || '',
      wpm: ieltsRWpm(set.words, readSec),
      gist: { ok: g.filter(x => x.ok).length, total: g.length },
      hunt: { loc: h.filter(x => x.loc).length, ok: h.filter(x => x.ok).length, total: h.length, sec: h.length ? Math.round(h.reduce((a, x) => a + x.sec, 0) / h.length) : null },
      items,
    };
    const next = ieltsRPrune(Object.assign({}, st, { rRuns: st.rRuns.concat([rec]).slice(-300), rReview: rv }));
    return { ielts: next, run: rec };
  }
  function ieltsRReviewList(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const out = [];
    Object.keys(st.rReview).forEach(key => {
      const srs = st.rReview[key];
      if (!srs || srs.day === k) return;
      const reason = srsReviewReason(srs, k);
      if (!reason) return;
      const [kind, setId, qid] = key.split(':');
      const set = st.rSets[setId];
      const item = set ? (kind === 'g' ? set.gist : set.hunt).find(x => x.id === qid) : null;
      if (!item) return;
      out.push({
        key, kind, setId, qid, item, srs, reason,
        title: (kind === 'g' ? 'Ý chính' : item.type === 'match' ? 'Đoạn nào' : IELTS_R_HUNT_LABEL[item.type] || item.type) + ' · ' + set.title,
        sub: item.q, href: '#/ielts/doc/on',
      });
    });
    return out.sort(srsSort);
  }
  function ieltsRReviewRecord(ielts, key, quality, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    if (!st.rReview[key]) return st;
    return Object.assign({}, st, { rReview: Object.assign({}, st.rReview, { [key]: srsRecord(st.rReview[key], quality, k) }) });
  }
  function ieltsRBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).rReview)); }
  // Số đo 5 lượt gần nhất: tốc độ đọc lướt, % ý chính, % bấm đúng câu chứng cứ, % đáp án đúng, giây trung bình mỗi câu;
  // theo dạng câu và riêng Not Given (dạng hay nhầm nhất)
  function ieltsRStats(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const last = st.rRuns.slice(-5);
    const avg = xs => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
    const pct = (a, b) => (b ? Math.round((a * 100) / b) : null);
    const sum = f => last.reduce((a, r) => a + f(r), 0);
    const byType = {};
    Object.keys(IELTS_R_HUNT_LABEL).forEach(t => { byType[t] = { n: 0, ok: 0, loc: 0 }; });
    const ng = { n: 0, wrong: 0, asF: 0, asT: 0 };
    st.rRuns.slice(-10).forEach(r => (r.items || []).forEach(x => {
      if (x.kind !== 'h' || !byType[x.type]) return;
      const b = byType[x.type];
      b.n++; if (x.ok) b.ok++; if (x.loc) b.loc++;
      if (x.ans === 'NG') { ng.n++; if (!x.ok) { ng.wrong++; if (x.given === 'F' || x.given === 'N') ng.asF++; if (x.given === 'T' || x.given === 'Y') ng.asT++; } }
    }));
    return {
      runs: st.rRuns.length, today: st.rRuns.filter(r => r.day === k).length,
      wpm: avg(last.map(r => r.wpm).filter(x => Number.isFinite(x))),
      gistPct: pct(sum(r => r.gist.ok), sum(r => r.gist.total)),
      locPct: pct(sum(r => r.hunt.loc), sum(r => r.hunt.total)),
      okPct: pct(sum(r => r.hunt.ok), sum(r => r.hunt.total)),
      sec: avg(last.map(r => r.hunt.sec).filter(x => Number.isFinite(x))),
      byType, ng,
    };
  }

  // Đợt 6c: dạng bài luyện đọc theo lộ trình sau thi thử. Điểm yếu Reading của lộ trình đang chạy là Matching headings,
  // Summary completion hoặc Multiple choice thì Luyện đọc ra bài riêng dạng đó; hai dạng thì dạng nào ít lượt hơn từ lúc áp dụng.
  function ieltsRFocusPlan(ielts, today) {
    const st = normalizeIelts(ielts);
    const now = ieltsRoadmapNow(st, today);
    if (!now || !now.active) return null;
    const types = now.rm.items.filter(w => w.skill === 'reading' && w.kind === 'type' && ieltsRFocusOk(w.key)).map(w => w.key);
    if (!types.length) return null;
    const runs = st.rRuns.filter(r => r.day >= now.rm.start);
    const cnt = f => runs.filter(r => r.focus === f).length;
    const focus = types.slice().sort((a, b) => cnt(a) - cnt(b))[0];
    return { focus, label: IELTS_R_FOCUS[focus].label, types, rmId: now.rm.id };
  }

  // ---------- Đợt 5b: Thi thử 4 kỹ năng ----------
  // Một lần thi thử ghép bài làm thật của các luồng có sẵn: đề Listening và Reading Cambridge cả đề (l, r), Writing Task 1
  // và Task 2 (w1, w2), buổi Giám khảo thử Speaking Part 1–3 (s). Trước Q3 mỗi tháng một lần, từ Q3 mỗi tuần.
  const IELTS_FM_SLOTS = ['l', 'r', 'w1', 'w2', 's'];
  const IELTS_FM_OPEN_DAYS = 6;   // bắt đầu rồi thì có 7 ngày (tính cả hôm bắt đầu) để làm cho đủ
  function ieltsFMFilled(m) { return !!m && IELTS_FM_SLOTS.every(s => !!m[s]); }
  function ieltsFMFind(ielts, id) { return normalizeIelts(ielts).fullMocks.find(m => m.id === id) || null; }
  function ieltsFMOpen(ielts, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const xs = normalizeIelts(ielts).fullMocks.filter(m => !ieltsFMFilled(m) && m.day <= k && diffDays(m.day, k) <= IELTS_FM_OPEN_DAYS);
    return xs.length ? xs[xs.length - 1] : null;
  }
  function ieltsFMStart(ielts, today, now) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    const open = ieltsFMOpen(st, k);
    if (open) return { ielts: st, fm: open };
    const t = Number(now) || Date.now();
    const fm = { id: 'fm' + t.toString(36), t, day: k, l: null, r: null, w1: null, w2: null, s: null };
    return { ielts: Object.assign({}, st, { fullMocks: st.fullMocks.concat([fm]) }), fm };
  }
  // Gắn bài vào ô còn trống của lần thi thử; ô đã có bài thì giữ nguyên
  function ieltsFMAttach(ielts, id, slot, value) {
    const st = normalizeIelts(ielts);
    if (!IELTS_FM_SLOTS.includes(slot) || !value) return st;
    let changed = false;
    const fullMocks = st.fullMocks.map(m => {
      if (m.id !== id || m[slot]) return m;
      changed = true;
      return Object.assign({}, m, { [slot]: String(value) });
    });
    return changed ? Object.assign({}, st, { fullMocks }) : st;
  }
  function ieltsFMResult(ielts, fm) {
    const st = normalizeIelts(ielts);
    const m = fm && typeof fm === 'object' ? fm : null;
    if (!m) return null;
    const la = m.l ? st.attempts.find(a => a.id === m.l) : null;
    const ra = m.r ? st.attempts.find(a => a.id === m.r) : null;
    const wb = id => { const a = id ? ieltsWSFind(st, 'writing', id) : null; return a && a.result && ieltsIsBand(a.result.band) ? Number(a.result.band) : null; };
    const sm = m.s ? ieltsSMockFind(st, m.s) : null;
    const sr = sm ? ieltsSMockResult(st, sm) : null;
    const w1 = wb(m.w1), w2 = wb(m.w2);
    const bands = {
      listening: la ? ieltsAttemptBand(la) : null,
      reading: ra ? ieltsAttemptBand(ra) : null,
      writing: w1 !== null && w2 !== null ? ieltsWritingBand(w1, w2) : null,
      speaking: sr ? sr.band : null,
    };
    const done = { listening: !!m.l, reading: !!m.r, writing: !!(m.w1 && m.w2), speaking: !!m.s };
    const skills = ['listening', 'reading', 'writing', 'speaking'];
    return {
      bands, done,
      parts: skills.filter(sk => done[sk]).length,
      // Chỉ Writing, Speaking chờ AI chấm. Listening, Reading chấm xong ngay; band trống là điểm chưa tới mốc band 5
      pending: skills.filter(sk => done[sk] && bands[sk] === null && (sk === 'writing' || sk === 'speaking')),
      // Đề mới có đáp án của một phần số câu nên không quy đổi được band: số câu đã chấm, 0 là chấm đủ
      partial: { listening: lrPartial(la), reading: lrPartial(ra) },
      overall: ieltsOverall(skills.map(sk => bands[sk])),
    };
  }
  function lrPartial(a) {
    return a && ieltsAttemptBand(a) === null && Number(a.total) < IELTS_SKILLS[a.skill].questions ? Math.max(1, Number(a.total) || 0) : 0;
  }
  // Có cần thi thử không: trước Q3 mỗi tháng một lần, từ sau mốc Q2 mỗi tuần một lần
  function ieltsFMDue(ielts, set, today) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    const weekly = k > monthEndBefore(ieltsReadyDate(set), 3);
    const same = weekly ? (m => weekKey(m.day) === weekKey(k)) : (m => m.day.slice(0, 7) === k.slice(0, 7));
    return { weekly, due: !st.fullMocks.some(same), open: ieltsFMOpen(st, k) };
  }

  // ---------- Đợt 6a: buổi thi thử như thi trên máy ----------
  // Listening → Reading → Writing liền một mạch, không có nút tạm dừng. Đồng hồ tính theo giờ thật nên rời trang không dừng giờ.
  // Theo British Council (IELTS on paper vs computer): Listening nghe một lần, gõ đáp án trong lúc nghe, hết audio có
  // 2 phút soát rồi bài tự đóng; Reading 60 phút, không cộng giờ chép đáp án; Writing 60 phút cho cả Task 1 và Task 2.
  // state.ielts.fmRun = { fmId, t, phases: ['l', 'r', 'w'], phase: 'l' | 'r' | 'w' | 'done', l, r, w }
  //   l: { testId, name, book, pdf, page, audio: [file], dur: [giây từng file], playAt, endAt, startAt, doneAt, auto, answers }
  //   r: { testId, name, book, pdf, page, startAt, doneAt, auto, answers }
  //   w: { name, pdf, page, startAt, doneAt, auto, tab 1|2, since, sec: { 1, 2 }, t1, t2 }
  // 19/12: phases có thể chỉ là một phần (thi riêng từng kỹ năng), và dừng được sau bất kỳ phần nào (ieltsRTStop). Phần để
  // trống bị bỏ khỏi buổi thi (ieltsRTTrim) nên lần thi thử vẫn ghi là chưa làm, không thành 0 điểm.
  const IELTS_RT = { lCheckSec: 120, rSec: 3600, wSec: 3600 };
  const IELTS_RT_PHASES = ['l', 'r', 'w'];
  function ieltsRTValid(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r) || !r.fmId || !Array.isArray(r.phases) || !r.phases.length) return false;
    if (!r.phases.every(p => IELTS_RT_PHASES.includes(p) && r[p] && typeof r[p] === 'object')) return false;
    return r.phase === 'done' || r.phases.includes(r.phase);
  }
  // Phần nào của lần thi thử còn trống thì buổi thi làm phần đó (Writing tính là xong khi có đủ Task 1 và Task 2)
  function ieltsRTPhases(fm) {
    if (!fm) return [];
    return IELTS_RT_PHASES.filter(p => (p === 'w' ? !(fm.w1 && fm.w2) : !fm[p]));
  }
  // Đề dùng được cho buổi thi: trong Thư viện, từ Cambridge 15 trở lên, chưa làm lần nào (kể cả làm lẻ một Part);
  // Listening cần file nghe, Reading cần PDF. Xếp theo số sách rồi số test.
  function ieltsRTCandidates(ielts, skill) {
    const st = normalizeIelts(ielts);
    // Đợt 7: so theo khóa chuẩn (quyển + Test), nên cùng một đề lưu hai tên khác nhau vẫn tính là đã dùng
    const used = new Set(st.attempts.map(a => a.testId).concat(st.attempts.map(a => ieltsCanonTest(a.skill, a.name))));
    const seen = new Set();
    return Object.keys(st.library).map(id => Object.assign({}, st.library[id], { id, bookNum: ieltsBookNum(st.library[id] && st.library[id].book, st.library[id] && st.library[id].name) }))
      .filter(x => x.skill === skill && !used.has(x.id) && !used.has(ieltsCanonTest(skill, x.name)) && ieltsBookUse(x.bookNum) === 'mock')
      .filter(x => { const c = ieltsCanonTest(skill, x.name); if (seen.has(c)) return false; seen.add(c); return true; })
      .filter(x => (skill === 'listening' ? (Array.isArray(x.audio) ? x.audio : []).some(Boolean) : !!x.pdf))
      .sort((a, b) => a.bookNum - b.bookNum || (Number(a.testNum) || 0) - (Number(b.testNum) || 0) || String(a.name).localeCompare(String(b.name)));
  }
  // Mã Test ('cam15-t1') của các phần đã có bài trong lần thi thử, để phần làm sau lấy đúng Test đó
  function ieltsRTFmRefs(st, fm) {
    if (!fm) return [];
    const refOf = (book, name) => { const b = ieltsBookNum(book, name), n = ieltsTestNumOf(name); return b && n ? ieltsBookRef(b, n) : ''; };
    const out = [fm.r, fm.l].map(id => { const a = id ? st.attempts.find(x => x.id === id) : null; return a ? refOf('', a.name) : ''; });
    const w = fm.w1 ? st.writing.find(x => x.id === fm.w1) : null;
    if (w) out.push(w.bookRef || refOf('', w.topic));
    return out.filter(Boolean);
  }
  function ieltsRTByRef(list, refs) {
    for (const ref of refs) { const x = list.find(y => ieltsBookRef(y.bookNum, Number(y.testNum) || 1) === ref); if (x) return x; }
    return null;
  }
  // Đề Writing dùng được khi thi riêng Writing: Test của Cambridge 15 trở lên có PDF, chưa viết Task nào
  function ieltsRTWCandidates(ielts) {
    const st = normalizeIelts(ielts);
    const used = new Set(ieltsBookWSList(st, 'writing').filter(x => x.done[1] || x.done[2]).map(x => x.ref));
    st.writing.forEach(w => { if (!w.bookRef && w.source === 'book') { const b = ieltsBookNum(w.topic), n = ieltsTestNumOf(w.topic); if (b && n) used.add(ieltsBookRef(b, n)); } });
    return Object.keys(st.library).map(id => Object.assign({}, st.library[id], { id, bookNum: ieltsBookNum(st.library[id] && st.library[id].book, st.library[id] && st.library[id].name) }))
      .filter(x => x.skill === 'reading' && ieltsBookUse(x.bookNum) === 'mock' && !!(x.wsPdf || x.pdf))
      .filter(x => { const ref = ieltsBookRef(x.bookNum, Number(x.testNum) || 1); if (used.has(ref)) return false; used.add(ref); return true; })
      .sort((a, b) => a.bookNum - b.bookNum || (Number(a.testNum) || 0) - (Number(b.testNum) || 0));
  }
  function ieltsRTPickW(ielts, fm) {
    const st = normalizeIelts(ielts);
    const W = ieltsRTWCandidates(st);
    return ieltsRTByRef(W, ieltsRTFmRefs(st, fm)) || W[0] || null;
  }
  // Ưu tiên Listening và Reading cùng một Test của cùng quyển (Writing lấy đề cùng Test với Reading).
  // fm (không bắt buộc): lần thi thử đang làm; đã có phần nào thì phần còn lại lấy cùng Test nếu đề đó chưa làm.
  function ieltsRTPick(ielts, fm) {
    const L = ieltsRTCandidates(ielts, 'listening');
    const R = ieltsRTCandidates(ielts, 'reading');
    const key = x => x.bookNum + '#' + (Number(x.testNum) || 1);
    const refs = fm ? ieltsRTFmRefs(normalizeIelts(ielts), fm) : [];
    const l0 = ieltsRTByRef(L, refs), r0 = ieltsRTByRef(R, refs);
    if (l0 || r0) {
      const l = l0 || L[0] || null, r = r0 || R[0] || null;
      return { l, r, same: !!(l && r && key(l) === key(r)), nL: L.length, nR: R.length };
    }
    for (const l of L) {
      const r = R.find(x => key(x) === key(l));
      if (r) return { l, r, same: true, nL: L.length, nR: R.length };
    }
    return { l: L[0] || null, r: R[0] || null, same: false, nL: L.length, nR: R.length };
  }
  function ieltsRTWName(src) {
    if (!src) return '';
    const n = ieltsBookNum(src.book, src.name);
    return n ? 'Cambridge ' + n + ' Test ' + (Number(src.testNum) || 1) : String(src.name || '');
  }
  // Bắt đầu buổi thi: phần đầu tiên tính giờ ngay (Listening phát audio ngay lúc bấm). dur: số giây từng file nghe.
  // phases (không bắt buộc): chỉ thi các phần này, ví dụ ['r']; không truyền thì làm mọi phần còn trống. w: đề Writing khi không có Reading.
  function ieltsRTStart(ielts, o) {
    const st = normalizeIelts(ielts);
    const opt = o || {};
    const fm = ieltsFMFind(st, opt.fmId);
    if (!fm || st.fmRun) return st;
    const phases = ieltsRTPhases(fm).filter(p => !Array.isArray(opt.phases) || opt.phases.includes(p));
    if (!phases.length) return st;
    if ((phases.includes('l') && !opt.l) || (phases.includes('r') && !opt.r)) return st;
    const now = Number(opt.now) || Date.now();
    const pack = x => ({ testId: x.id, name: x.name, book: x.book || '', pdf: x.pdf || '', page: Number(x.page) || 1 });
    const run = { fmId: fm.id, t: now, phases, phase: phases[0] };
    if (phases.includes('l')) {
      const audio = (Array.isArray(opt.l.audio) ? opt.l.audio : []).filter(Boolean);
      const dur = audio.map((_, i) => Math.max(0, Number((opt.dur || [])[i]) || 0));
      if (!audio.length || dur.some(d => !(d > 0))) return st;
      run.l = Object.assign(pack(opt.l), { audio, dur, playAt: null, endAt: null, startAt: null, doneAt: null, auto: false, answers: {} });
    }
    if (phases.includes('r')) run.r = Object.assign(pack(opt.r), { startAt: null, doneAt: null, auto: false, answers: {} });
    if (phases.includes('w')) {
      const src = (phases.includes('r') ? opt.r : opt.w) || opt.w || opt.r || null;
      // Đợt 7: quyển có file "Test N - Writing va Speaking.pdf" thì mở đúng file đó (trang 1), không thì lật tiếp PDF Reading
      run.w = { name: ieltsRTWName(src), pdf: src ? src.wsPdf || src.pdf || '' : '', page: src && !src.wsPdf ? Number(src.page) || 1 : 1, startAt: null, doneAt: null, auto: false, tab: 1, since: null, sec: { 1: 0, 2: 0 }, t1: '', t2: '' };
    }
    const first = run[phases[0]];
    first.startAt = now;
    if (phases[0] === 'l') first.playAt = now;
    if (phases[0] === 'w') first.since = now;
    return Object.assign({}, st, { fmRun: run });
  }
  // Lúc audio hết: theo sự kiện hết file thật nếu trang đang mở, không thì tính từ lúc phát + tổng độ dài các file
  function ieltsRTAudioEnd(l) {
    if (!l) return null;
    if (Number(l.endAt)) return Number(l.endAt);
    const dur = Array.isArray(l.dur) ? l.dur : [];
    if (!Number(l.playAt) || !dur.length || dur.some(d => !(Number(d) > 0))) return null;
    return Number(l.playAt) + Math.round(dur.reduce((a, b) => a + Number(b), 0) * 1000);
  }
  function ieltsRTDeadline(run, phase) {
    const p = phase || (run && run.phase);
    const x = run && IELTS_RT_PHASES.includes(p) ? run[p] : null;
    if (!x || !Number(x.startAt)) return null;
    if (p === 'l') { const e = ieltsRTAudioEnd(x); return e === null ? null : e + IELTS_RT.lCheckSec * 1000; }
    return Number(x.startAt) + (p === 'r' ? IELTS_RT.rSec : IELTS_RT.wSec) * 1000;
  }
  // Vị trí trong chuỗi file nghe sau `sec` giây kể từ lúc bắt đầu phát (các file phát nối nhau)
  function ieltsRTAudioPos(dur, sec) {
    const d = (Array.isArray(dur) ? dur : []).map(x => Math.max(0, Number(x) || 0));
    let left = Math.max(0, Number(sec) || 0);
    for (let i = 0; i < d.length; i++) {
      if (left < d[i]) return { idx: i, pos: left, ended: false };
      left -= d[i];
    }
    return { idx: Math.max(0, d.length - 1), pos: d.length ? d[d.length - 1] : 0, ended: true };
  }
  // Cộng giờ đang ở Task hiện tại vào sec (để biết mỗi Task viết bao lâu), dùng khi đổi Task và khi nộp
  function ieltsRTWClose(w, at) {
    const tab = Number(w.tab) === 2 ? 2 : 1;
    const sec = Object.assign({ 1: 0, 2: 0 }, w.sec);
    if (Number(w.since)) sec[tab] = (Number(sec[tab]) || 0) + Math.max(0, Math.round((at - Number(w.since)) / 1000));
    return Object.assign({}, w, { sec, since: null, tab });
  }
  function ieltsRTWTab(run, tab, now) {
    if (!ieltsRTValid(run) || run.phase !== 'w') return run;
    const t = Number(now) || Date.now();
    const nt = Number(tab) === 2 ? 2 : 1;
    if (nt === (Number(run.w.tab) === 2 ? 2 : 1)) return run;
    return Object.assign({}, run, { w: Object.assign(ieltsRTWClose(run.w, t), { tab: nt, since: t }) });
  }
  // Nộp phần đang làm rồi sang phần kế ngay (không nghỉ giữa các phần). Audio Listening chưa hết thì phải có force
  // (người học đã xác nhận nộp sớm, hoặc file nghe lỗi). Quá giờ thì giờ nộp tính đúng lúc hết giờ và phần sau bắt đầu từ lúc đó.
  function ieltsRTSubmit(run, now, opts) {
    const o = opts || {};
    if (!ieltsRTValid(run) || run.phase === 'done') return run;
    const p = run.phase;
    const t = Number(now) || Date.now();
    if (p === 'l' && !o.force) { const e = ieltsRTAudioEnd(run.l); if (e === null || t < e) return run; }
    const dl = ieltsRTDeadline(run, p);
    const at = dl !== null && t > dl ? dl : t;
    let cur = Object.assign({}, run[p], { doneAt: at, auto: !!o.auto || (dl !== null && t >= dl) });
    if (p === 'w') cur = ieltsRTWClose(cur, at);
    const next = run.phases[run.phases.indexOf(p) + 1] || 'done';
    const out = Object.assign({}, run, { [p]: cur, phase: next });
    if (next !== 'done') out[next] = Object.assign({}, run[next], { startAt: at }, next === 'w' ? { since: at } : {});
    // Đề Writing in ngay sau Reading Passage 3 trong cùng quyển: mở PDF Writing tiếp từ trang Reading đang xem
    if (next === 'w' && p === 'r' && cur.pdf && cur.pdf === out.w.pdf && Number(cur.page) > Number(out.w.page)) out.w.page = Number(cur.page);
    return out;
  }
  // Hết giờ thì tự nộp, kể cả khi đã rời trang: mở lại là các phần quá hạn đã nộp đúng lúc hết giờ.
  // playing: audio Listening còn đang phát trên trang thì chờ file nghe hết thật mới tính 2 phút soát.
  function ieltsRTAdvance(run, now, opts) {
    const o = opts || {};
    const t = Number(now) || Date.now();
    let cur = run;
    const auto = [];
    while (ieltsRTValid(cur) && cur.phase !== 'done') {
      const p = cur.phase;
      if (p === 'l' && o.playing) break;
      const dl = ieltsRTDeadline(cur, p);
      if (dl === null || t < dl) break;
      cur = ieltsRTSubmit(cur, t, { auto: true, force: true });
      auto.push(p);
    }
    return { run: cur, auto };
  }
  // Phần chưa điền câu nào, chưa viết chữ nào
  function ieltsRTBlank(run, p) {
    const x = run && run[p];
    if (!x) return true;
    if (p === 'w') return !String(x.t1 || '').trim() && !String(x.t2 || '').trim();
    return !Object.keys(x.answers || {}).some(n => String(x.answers[n] || '').trim());
  }
  // Buổi thi đã xong: bỏ phần để trống ra khỏi buổi thi, lần thi thử giữ phần đó là chưa làm. Trống hết thì run = null.
  function ieltsRTTrim(run) {
    if (!ieltsRTValid(run) || run.phase !== 'done') return { run, dropped: [] };
    const dropped = run.phases.filter(p => ieltsRTBlank(run, p));
    if (!dropped.length) return { run, dropped };
    const out = Object.assign({}, run, { phases: run.phases.filter(p => !dropped.includes(p)) });
    dropped.forEach(p => { delete out[p]; });
    return { run: out.phases.length ? out : null, dropped };
  }
  // Dừng buổi thi ở phần đang làm: phần đã có câu trả lời thì nộp, phần trống và các phần sau để làm hôm khác
  function ieltsRTStop(run, now) {
    if (!ieltsRTValid(run) || run.phase === 'done') return ieltsRTTrim(run);
    const p = run.phase;
    const upTo = run.phases.slice(0, run.phases.indexOf(p) + 1);
    const done = ieltsRTBlank(run, p) ? run : ieltsRTSubmit(Object.assign({}, run, { phases: upTo }), now, { force: true });
    return ieltsRTTrim(Object.assign({}, done, { phases: run.phases, phase: 'done' }));
  }
  // Sau buổi thi: phần nào còn phải chấm (Listening, Reading nhập đáp án trong sách; Writing chép đề để AI chấm)
  // 20/12: phần đã nộp, có làm, chưa chấm; tính cả khi buổi thi còn chạy, để chấm và ghi Lịch sử ngay từng phần
  function ieltsRTSubmitted(ielts) {
    const st = normalizeIelts(ielts);
    const run = st.fmRun;
    const fm = run ? ieltsFMFind(st, run.fmId) : null;
    if (!fm) return [];
    const open = ieltsRTPhases(fm);
    const upTo = run.phase === 'done' ? run.phases.length : run.phases.indexOf(run.phase);
    return run.phases.slice(0, upTo).filter(p => open.includes(p) && !ieltsRTBlank(run, p));
  }
  function ieltsRTToGrade(ielts) {
    const st = normalizeIelts(ielts);
    const run = st.fmRun;
    if (!run || run.phase !== 'done') return [];
    const fm = ieltsFMFind(st, run.fmId);
    return fm ? ieltsRTPhases(fm).filter(p => run.phases.includes(p)) : [];
  }
  // Hai bài Writing của buổi thi, lưu như luồng thường (chấm, sổ lỗi, hộp ôn không đổi); đề chép từ sách sau giờ thi
  // Task để trống trong buổi thi: thang điểm chính thức (Writing band descriptors, ielts.org) cho band 0 khi không làm bài. Web tự ghi, không gửi AI.
  function ieltsWBlankResult(task) {
    const same = v => IELTS_W_CRITERIA.reduce((o, c) => Object.assign(o, { [c.key]: v }), {});
    return {
      bands: same(0), band: 0, criteria_vi: same(''), blank: true, words: 0, aim: null,
      summary_vi: 'Bạn để trống Task ' + (Number(task) === 1 ? 1 : 2) + ' nên phần này band 0, như thi thật. Web tự ghi, không dùng AI.',
      structure: [], issues: [], upgrades: [], collocations: [], improved: '', tips_vi: [], recurring: [], must_fix: [], next_band: same(''),
    };
  }
  function ieltsRTWritingAtts(run, o) {
    const w = run && run.w;
    const opt = o || {};
    if (!w) return [];
    const t = Number(opt.t) || Date.now();
    const sec = Object.assign({ 1: 0, 2: 0 }, w.sec);
    return [1, 2].map(task => {
      const d = opt['task' + task] || {};
      return {
        id: String((opt.ids || [])[task - 1] || 'w' + task + t.toString(36)),
        t: t + task - 1, day: isDay(opt.day) ? opt.day : dayKey(new Date(t)),
        task, type: ieltsWType(task, d.type) ? d.type : '', source: 'book', topic: w.name || '',
        prompt: String(d.prompt || '').trim(), charts: [], dataNote: task === 1 ? String(d.dataNote || '').trim() : '',
        answer: String(w['t' + task] || ''), seconds: Math.max(60, Math.round(Number(sec[task]) || 0)), redoOf: null, fm: run.fmId,
        result: String(w['t' + task] || '').trim() ? null : ieltsWBlankResult(task),
      };
    });
  }
  // Trang kết quả thi thử: band từng kỹ năng so với lần trước, mốc lúc thi, mốc quý và đích; chi tiết lấy từ bài làm thật
  function ieltsFMReport(ielts, fm, set) {
    const st = normalizeIelts(ielts);
    if (!fm) return null;
    const res = ieltsFMResult(st, fm);
    const earlier = st.fullMocks.filter(m => m.id !== fm.id && Number(m.t) < Number(fm.t)).sort((a, b) => b.t - a.t).map(m => ({ m, r: ieltsFMResult(st, m) }));
    // Đợt 6b: mốc quý tính từ điểm xuất phát (lần thi thử đủ 4 kỹ năng đầu tiên, chưa có thì bài có band đầu tiên)
    const dg = ieltsBaseline(st);
    const ms = ieltsMilestones(dg, set);
    const skills = {};
    ['listening', 'reading', 'writing', 'speaking'].forEach(sk => {
      const band = res.bands[sk];
      const pv = earlier.find(x => x.r.bands[sk] !== null);
      const startDay = dg[sk] ? dg[sk].day : null;
      const expected = startDay && startDay <= fm.day ? ieltsExpectedBand(ms[sk], startDay, fm.day) : null;
      const q = ieltsCurrentQuarter(ms[sk].quarters, fm.day);
      const behind = band !== null && expected !== null ? Math.round((expected - band) * 10) / 10 : null;
      skills[sk] = {
        band, prev: pv ? pv.r.bands[sk] : null, prevDay: pv ? pv.m.day : null, expected,
        quarter: q && q.band !== null ? q : null, target: Number(IELTS_TARGET[sk]), behind, warn: behind !== null && behind > IELTS_TRACK_WARN,
      };
    });
    const lr = {};
    [['l', 'listening'], ['r', 'reading']].forEach(([slot, sk]) => {
      const a = fm[slot] ? st.attempts.find(x => x.id === fm[slot]) : null;
      if (!a) { lr[sk] = null; return; }
      const wrong = Array.isArray(a.wrong) ? a.wrong : [];
      const totals = {};
      Object.keys(a.types || {}).forEach(n => { const ty = a.types[n]; if (ty) totals[ty] = (totals[ty] || 0) + 1; });
      const wrongBy = {};
      wrong.forEach(w => { const ty = w.type || ''; wrongBy[ty] = (wrongBy[ty] || 0) + 1; });
      const byType = Object.keys(Object.assign({}, totals, wrongBy))
        .map(ty => ({ type: ty, label: ty ? ieltsTypeLabel(sk, ty) : 'Chưa ghi dạng', total: totals[ty] || 0, wrong: wrongBy[ty] || 0 }))
        .sort((x, y) => y.wrong - x.wrong || (y.total ? y.wrong / y.total : 0) - (x.total ? x.wrong / x.total : 0) || x.label.localeCompare(y.label));
      const causes = ieltsCausesFor(sk).map(c => ({ id: c.id, label: c.label, n: wrong.filter(w => w.cause === c.id).length })).filter(c => c.n);
      lr[sk] = {
        id: a.id, name: a.name, raw: a.raw, total: a.total, band: ieltsAttemptBand(a), seconds: a.seconds, wrong: wrong.length,
        byType, causes, noCause: wrong.filter(w => !w.cause).length, typed: Object.keys(totals).length > 0,
      };
    });
    const log = ieltsErrorLog(st);
    const writing = ['w1', 'w2'].map(slot => {
      const a = fm[slot] ? ieltsWSFind(st, 'writing', fm[slot]) : null;
      if (!a) return null;
      const r = a.result;
      const groups = {};
      (r ? ieltsMustFix(r, a.answer, log) : []).forEach(x => { (groups[x.cat] = groups[x.cat] || []).push(x); });
      return {
        slot, id: a.id, task: Number(a.task), topic: a.topic || '', words: countWords(a.answer), graded: !!r,
        band: r && ieltsIsBand(r.band) ? Number(r.band) : null, bands: (r && r.bands) || {},
        mustFix: Object.keys(groups).map(cat => ({ cat, label: IELTS_ERR_CATS[cat] || cat, items: groups[cat] })),
        nextBand: (r && r.next_band) || {},
      };
    });
    const sm = fm.s ? ieltsSMockFind(st, fm.s) : null;
    const sr = sm ? ieltsSMockResult(st, sm) : null;
    const speaking = sm ? { id: sm.id, t: sm.t, band: sr.band, bands: sr.bands, graded: sr.graded, total: sr.total, parts: [].concat(...sr.parts.map(p => (p.attempt && p.attempt.parts) || [])) } : null;
    return { res, skills, lr, writing, speaking, rStats: ieltsRStats(st, fm.day) };
  }

  // ---------- Đợt 5c: band theo thời gian, lệch mốc, báo cáo tuần, tự chỉnh kế hoạch theo tuần ----------
  // Điểm band theo thời gian: đề L/R có band, Writing Task 2 đã chấm, Speaking theo buổi (bài lẻ ngoài buổi tính riêng)
  function ieltsBandHistory(ielts) {
    const st = normalizeIelts(ielts);
    const out = { listening: [], reading: [], writing: [], speaking: [] };
    const dayOf = a => (isDay(a.day) ? a.day : dayKey(new Date(Number(a.t) || 0)));
    st.attempts.forEach(a => { const b = ieltsQuit(a) || a.cong ? null : ieltsAttemptBand(a); if (b !== null) out[a.skill].push({ t: a.t, day: dayOf(a), band: b }); });
    ieltsWSList(st, 'writing').forEach(a => { if (Number(a.task) === 2 && a.result && ieltsIsBand(a.result.band)) out.writing.push({ t: a.t, day: dayOf(a), band: Number(a.result.band) }); });
    const inSess = new Set();
    st.sMocks.forEach(m => {
      m.ids.forEach(id => inSess.add(id));
      const r = ieltsSMockResult(st, m);
      if (r && r.band !== null) out.speaking.push({ t: m.t, day: dayOf(m), band: r.band });
    });
    ieltsWSList(st, 'speaking').forEach(a => { if (!inSess.has(a.id) && a.result && ieltsIsBand(a.result.band)) out.speaking.push({ t: a.t, day: dayOf(a), band: Number(a.result.band) }); });
    Object.keys(out).forEach(sk => out[sk].sort((x, y) => x.t - y.t));
    return out;
  }
  // Band mốc ở một ngày: nối thẳng bài đầu vào → Q1 → Q2 → Q3 (mốc nội bộ); qua Q3 là đích
  function ieltsExpectedBand(m, startDay, today) {
    if (!m || m.start === null || m.start === undefined || !isDay(startDay)) return null;
    const k = toDayKey(today === undefined ? dayKey() : today);
    const pts = [[startDay, Number(m.start)]].concat((m.quarters || []).filter(q => q.date > startDay && q.band !== null).map(q => [q.date, Number(q.band)]));
    if (k <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (k <= pts[i][0]) {
        const a = pts[i - 1], b = pts[i];
        const span = diffDays(a[0], b[0]);
        const f = span > 0 ? diffDays(a[0], k) / span : 1;
        return Math.round((a[1] + (b[1] - a[1]) * f) * 10) / 10;
      }
    }
    return Number(m.target);
  }
  // Từng kỹ năng: band hiện tại (trung bình 3 điểm gần nhất, làm tròn 0.5), band mốc lúc này, chậm bao nhiêu; chậm quá 0.5 thì cảnh báo
  const IELTS_TRACK_WARN = 0.5;
  function ieltsSkillTrack(ielts, set, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const dg = ieltsBaseline(ielts);
    const ms = ieltsMilestones(dg, set);
    const hist = ieltsBandHistory(ielts);
    const out = {};
    ['listening', 'reading', 'writing', 'speaking'].forEach(sk => {
      const pts = hist[sk].filter(p => p.day <= k);
      const last3 = pts.slice(-3).map(p => p.band);
      const current = last3.length ? Math.round((last3.reduce((a, b) => a + b, 0) / last3.length) * 2) / 2 : null;
      const startDay = dg[sk] ? dg[sk].day : null;
      const expected = startDay && startDay <= k ? ieltsExpectedBand(ms[sk], startDay, k) : null;
      const behind = current !== null && expected !== null ? Math.round((expected - current) * 10) / 10 : null;
      out[sk] = { points: pts, current, expected, behind, warn: behind !== null && behind > IELTS_TRACK_WARN, m: ms[sk], startDay };
    });
    return out;
  }
  // Đợt 6c: mức nhắm khi chấm Writing, Speaking. Band hiện tại tính như cột "Gần nhất" ở trang Tiến độ (trung bình 3 band gần
  // nhất trước bài đang chấm, làm tròn 0.5); lời khuyên nhắm band hiện tại + 0.5 đến + 1. Chưa có band nào thì không đoán.
  function ieltsCoachLevel(ielts, skill, beforeT) {
    if (skill !== 'writing' && skill !== 'speaking') return null;
    const lim = Number(beforeT) || Infinity;
    const pts = ieltsBandHistory(ielts)[skill].filter(p => Number(p.t) < lim);
    if (!pts.length) return null;
    const last3 = pts.slice(-3).map(p => p.band);
    return ieltsAim({ band: Math.round((last3.reduce((a, b) => a + b, 0) / last3.length) * 2) / 2, n: last3.length });
  }
  // Kiểm mức nhắm (dữ liệu từ trình duyệt gửi lên server): band hợp lệ dưới 9 thì nhắm lo = band + 0.5, hi = band + 1
  function ieltsAim(level) {
    const b = level && typeof level === 'object' ? Number(level.band) : NaN;
    if (!ieltsIsBand(b) || b >= 9) return null;
    const n = Math.max(1, Math.min(3, Math.round(Number(level.n) || 1)));
    return { band: b, lo: Math.min(9, b + 0.5), hi: Math.min(9, b + 1), n };
  }
  // Báo cáo một tuần (thứ Hai → Chủ nhật): phút đã làm theo kế hoạch khu IELTS, số ngày đủ phần sàn.
  // Đích 2.010 phút/tuần (270 × 5 + 330 × 2, khổ luyện cả 4 kỹ năng 20/12; trước đó 960 rồi 1.380), tối thiểu 630 (90 phút/ngày,
  // dưới mức này hai tuần liền thì gợi ý dời mốc). Chỉ tính từ tuần kế hoạch nghiêm đầu tiên.
  const IELTS_WEEK_MIN = { target: 2010, min: 630 };
  const IELTS_FLOOR_IDS = ['review', 'new', 'ielts_sent', 'ielts_s', 'ielts_nghe'];
  function ieltsWeekReport(state, weekStart, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const ws = weekKey(toDayKey(weekStart || k));
    const days = [];
    let minutes = 0, floorDays = 0, planDays = 0;
    for (let i = 0; i < 7; i++) {
      const dk = addDays(ws, i);
      if (dk > k) break;
      const day = ((state && state.days) || {})[dk];
      const qs = filterPlanBySpace(day && Array.isArray(day.quests) ? day.quests : [], 'ielts');
      let m = 0;
      qs.forEach(s => { const tg = Number(s.target) || 1; m += (Number(s.minutes) || 0) * (s.done ? 1 : Math.min(1, (Number(s.progress) || 0) / tg)); });
      const fl = qs.filter(s => IELTS_FLOOR_IDS.includes(s.id));
      const floorOk = fl.length > 0 && fl.every(s => s.done);
      if (fl.length) planDays++;
      if (floorOk) floorDays++;
      minutes += m;
      days.push({ day: dk, minutes: Math.round(m), floor: fl.length ? (floorOk ? 'du' : 'thieu') : '' });
    }
    const counted = ws >= IELTS_SENT_EPOCH;
    const complete = addDays(ws, 6) < k;
    minutes = Math.round(minutes);
    return { week: ws, days, minutes, target: IELTS_WEEK_MIN.target, min: IELTS_WEEK_MIN.min, floorDays, planDays, counted, complete, short: counted && complete && minutes < IELTS_WEEK_MIN.min };
  }
  // Hụt giờ hai tuần liền (tuần đã qua) thì đề nghị dời mốc nội bộ, không âm thầm cắt phần sàn
  function ieltsWeekMoveHint(state, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const ws = weekKey(k);
    const prev2 = ieltsWeekReport(state, addDays(ws, -14), k);
    const prev1 = ieltsWeekReport(state, addDays(ws, -7), k);
    return { suggest: prev1.short && prev2.short, weeks: [prev2, prev1] };
  }
  // Kỹ năng tập trung của tuần: tính một lần bằng dữ liệu tới hết Chủ nhật tuần trước nên cả tuần không đổi.
  // Ưu tiên kỹ năng chậm mốc nhiều nhất; không kỹ năng nào chậm thì kỹ năng còn xa đích nhất.
  const IELTS_SKILL_VI = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };
  function ieltsWeekFocus(state, set, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const ws = weekKey(k);
    if (ws < IELTS_SENT_EPOCH) return null;
    const tr = ieltsSkillTrack(state && state.ielts, set, addDays(ws, -1));
    const sks = ['listening', 'reading', 'writing', 'speaking'];
    const beh = sks.filter(sk => tr[sk].behind !== null && tr[sk].behind > 0).sort((a, b) => tr[b].behind - tr[a].behind);
    if (beh.length) return { skill: beh[0], why: 'cham-moc', behind: tr[beh[0]].behind, week: ws };
    const gapOf = sk => (tr[sk].current === null ? null : IELTS_TARGET[sk] - tr[sk].current);
    const gap = sks.filter(sk => gapOf(sk) !== null && gapOf(sk) > 0).sort((a, b) => gapOf(b) - gapOf(a));
    if (gap.length) return { skill: gap[0], why: 'xa-dich', gap: gapOf(gap[0]), week: ws };
    return null;
  }
  function ieltsFocusNote(fc) {
    if (!fc) return '';
    return 'Tuần này tập trung ' + IELTS_SKILL_VI[fc.skill] + (fc.why === 'cham-moc' ? ' (đang chậm mốc ' + fc.behind + ' band)' : ' (còn xa đích nhất)');
  }
  // Kỹ năng của đề Cambridge chính hôm nay: tuần tập trung Listening/Reading thì làm kỹ năng đó, không thì như cũ
  function ieltsMainSkill(state, set, today) {
    const fc = ieltsWeekFocus(state, set, today);
    const focus = fc && IELTS_SKILLS[fc.skill] ? fc.skill : '';
    const dose = ieltsLRDose(state && state.ielts, set, today, focus);
    if (!dose.none && dose.today) return dose.today.skill;
    return focus || ieltsNextSkill(state && state.ielts);
  }
  // Kỹ năng mà nút "Làm" của bước đề Nghe, Đọc hôm nay mở: theo đúng bước đã ghi trong kế hoạch. Không dùng thẳng ieltsMainSkill vì
  // hàm đó luôn tính kỹ năng tập trung của tuần, còn kế hoạch bỏ phần này khi lộ trình sau thi thử còn việc: 23/12 bước ghi
  // "Listening: làm 4 Part" mà nút mở bài Đọc.
  function ieltsTodaySkill(state, set, today) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const d = state && state.days && state.days[k];
    const q = d && Array.isArray(d.quests) ? d.quests.find(x => x && x.id === 'ielts' && IELTS_SKILLS[x.suggestedKind]) : null;
    return q && (q.unit === 'đề' || ieltsLRNext(state.ielts, q.suggestedKind)) ? q.suggestedKind : ieltsMainSkill(state, set, k);
  }
  // ---------- Đợt 6b: điểm xuất phát, điểm yếu sau thi thử, lộ trình tới lần thi thử sau ----------
  const IELTS_SK4 = ['listening', 'reading', 'writing', 'speaking'];
  // Điểm xuất phát để tính mốc quý (chốt 18/12): lần thi thử đủ 4 kỹ năng đầu tiên. Chưa có lần nào đủ 4 thì mỗi kỹ năng
  // lấy band của lần thi thử đầu tiên có kỹ năng đó; kỹ năng chưa thi thử lần nào thì lấy bài có band đầu tiên (bài đầu vào).
  function ieltsBaseline(ielts) {
    const st = normalizeIelts(ielts);
    const dg = ieltsDiagnostic(st);
    const mocks = st.fullMocks.slice().sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0)).map(m => ({ m, r: ieltsFMResult(st, m) }));
    const full = mocks.find(x => IELTS_SK4.every(sk => x.r.bands[sk] !== null)) || null;
    const out = {};
    IELTS_SK4.forEach(sk => {
      const x = full || mocks.find(y => y.r.bands[sk] !== null);
      out[sk] = x ? { band: x.r.bands[sk], day: x.m.day, id: x.m.id, src: 'mock' } : (dg[sk] ? Object.assign({}, dg[sk], { src: 'diag' }) : null);
    });
    out.fullMock = full ? full.m.id : null;
    return out;
  }

  // Nhóm lỗi của sổ lỗi thuộc tiêu chí nào, theo band descriptors (05/2023): Lexical Resource gồm chọn từ, kết hợp từ,
  // chính tả, dạng từ; Grammatical Range and Accuracy gồm cấu trúc câu, ngữ pháp, dấu câu.
  const IELTS_ERR_CRIT = {
    word_form: 'lr', collocation: 'lr', word_choice: 'lr', spelling: 'lr',
    article: 'gra', plural: 'gra', verb_form: 'gra', agreement: 'gra', comma_splice: 'gra', preposition: 'gra', sentence_structure: 'gra', punctuation: 'gra',
  };
  // Luật chọn điểm yếu (chốt 18/12): tối đa 3 mục, nhiều nhất 2 mục một kỹ năng. Dạng câu L/R chỉ xét khi có từ 4 câu
  // trở lên trong đề thi thử cộng các bài luyện 4 tuần trước.
  // Khổ luyện 20/12 (người học: thi Reading xong phải có lộ trình cho Reading): bỏ trần 3 mục cả buổi, mỗi kỹ năng đã làm
  // được tối đa 2 mục (4 kỹ năng là 8 mục).
  const IELTS_WK = { minQ: 4, lookback: 28, max: 8, perSkill: 2 };
  const IELTS_LR_SEC = { listening: 'Part', reading: 'Passage' };
  function ieltsWeakErrRec(log, crit) {
    const xs = (Array.isArray(log) ? log : []).filter(e => IELTS_ERR_CRIT[e.cat] === crit);
    const top = xs.filter(e => e.status === 'lap').sort((a, b) => b.recent - a.recent || b.n - a.n)[0] || null;
    return { n: xs.reduce((t, e) => t + (Number(e.recent) || 0), 0), top, cats: xs.filter(e => e.status !== 'het-lap').map(e => e.cat) };
  }
  function ieltsWeakLinks(w, lib) {
    const L = lib || {};
    const has = (list, id) => !Array.isArray(list) || list.some(x => (typeof x === 'string' ? x : x && x.id) === id);
    const lessonTitle = id => { const l = Array.isArray(L.lessons) ? L.lessons.find(x => x && x.id === id) : null; return l ? l.title : ''; };
    const out = [];
    const push = (label, href) => { if (!out.some(x => x.href === href)) out.push({ label, href }); };
    const lesson = (skill, id) => { if (has(L.lessons, id)) push('Bài học: ' + (lessonTitle(id) || id), '#/ielts/' + skill + '/bai-hoc/' + encodeURIComponent(id)); };
    const errLesson = cat => { if (has(L.errLessons, cat) && IELTS_ERR_LESSONS.includes(cat)) push('Sổ lỗi: ' + IELTS_ERR_CATS[cat] + ' (bài học + 5 câu luyện)', '#/ielts/so-loi/' + cat); };
    if (w.kind === 'type') {
      const sid = (w.skill === 'reading' ? 'r-' : 'l-') + w.key;
      if (has(L.strategies, sid)) push('Chiến thuật: ' + ieltsTypeLabel(w.skill, w.key), '#/ielts/chien-thuat/' + encodeURIComponent(sid));
      const cause = w.cause && w.cause.id;
      // Đợt 6c: Matching headings, Summary completion, Multiple choice có bài luyện đọc riêng dạng đó
      if (w.skill === 'reading' && ieltsRFocusOk(w.key)) push('Luyện đọc dạng ' + IELTS_R_FOCUS[w.key].label + ' (bài AI soạn mới)', '#/ielts/doc/lam?dang=' + w.key);
      else if (w.skill === 'reading' && (w.key === 'tfng' || w.key === 'match-info' || cause === 'paraphrase')) push('Luyện đọc: đọc lướt + săn paraphrase', '#/ielts/doc/lam');
      if (w.skill === 'listening' && (cause === 'missed' || cause === 'spelling')) push('Nghe chép, nhại theo', '#/ielts/nghe-chep');
      if (cause === 'vocab') push('Từ vựng 20 chủ đề IELTS', '#/ielts/tu-vung');
    } else if (w.skill === 'writing') {
      const t = w.task === 1 ? 1 : 2;
      if (w.key === 'ta' || w.key === 'cc') {
        if (w.wtype) lesson('writing', 'w' + t + '-' + w.wtype);
        lesson('writing', 'w' + t + '-tong-quan');
      }
      (w.rec ? w.rec.cats : []).forEach(errLesson);
      if (w.key === 'lr') { push('Viết câu với cụm mới', '#/ielts/viet-cau'); push('Từ vựng 20 chủ đề IELTS', '#/ielts/tu-vung'); }
    } else if (w.skill === 'speaking') {
      if (w.key === 'p') { push('Phát âm theo nhóm âm', '#/ielts/phat-am'); push('Nhại theo câu trên audio thật', '#/ielts/nghe-chep'); }
      else lesson('speaking', 's-p' + (w.part || 2));
      (w.rec ? w.rec.cats : []).forEach(errLesson);
      if (w.key === 'lr') push('Từ vựng 20 chủ đề IELTS', '#/ielts/tu-vung');
    }
    return out;
  }
  // Part/Passage mà dạng câu này sai từ mức chung của dạng trở lên, sai nhiều nhất trước: lộ trình luyện đúng các phần đó.
  // Phần có dưới minQ câu không xét; dạng chỉ nằm trong một phần thì không có gì để so nên trả rỗng.
  function ieltsTypeWeakSecs(att, type) {
    const sd = att && IELTS_SKILLS[att.skill];
    if (!sd || !att.types) return [];
    const wrong = new Set((att.wrong || []).map(w => Number(w.n)));
    const rows = ieltsSecs(att.skill, att.secQ).map((x, i) => {
      let total = 0, bad = 0;
      for (let n = x[1]; n <= x[2]; n++) if (att.types[n] === type) { total++; if (wrong.has(n)) bad++; }
      return { i, total, bad };
    }).filter(x => x.total);
    const T = rows.reduce((t, x) => t + x.total, 0), W = rows.reduce((t, x) => t + x.bad, 0);
    if (rows.length < 2 || !W) return [];
    return rows.filter(x => x.total >= IELTS_WK.minQ && x.bad * T >= W * x.total)
      .sort((a, b) => b.bad * a.total - a.bad * b.total || b.bad - a.bad || a.i - b.i).map(x => x.i);
  }
  // Chọn điểm yếu của một lần thi thử. Trả { items, order, notes }: mỗi mục { id, skill, kind 'type'|'crit', key, label, reason, links, ... }
  function ieltsWeaknesses(ielts, fm, set, lib) {
    const st = normalizeIelts(ielts);
    const rep = fm ? ieltsFMReport(st, fm, set) : null;
    if (!rep) return null;
    const notes = [];
    const log = ieltsErrorLog(st);
    const sk = rep.skills;
    const ready = IELTS_SK4.filter(s => rep.res.done[s] && !rep.res.pending.includes(s) && !rep.res.partial[s]);
    IELTS_SK4.filter(s => !rep.res.done[s]).forEach(s => notes.push(IELTS_SKILL_VI[s] + ' chưa làm trong lần thi thử này nên chưa xét.'));
    rep.res.pending.forEach(s => notes.push(IELTS_SKILL_VI[s] + ' đang chờ chấm.'));
    IELTS_SK4.filter(s => rep.res.partial[s]).forEach(s => notes.push(IELTS_SKILL_VI[s] + ' mới chấm ' + rep.res.partial[s] + ' câu nên chưa xét. Mở bài đó, nhập đủ đáp án rồi chấm lại.'));
    // 1. Thứ tự kỹ năng: chậm mốc nhiều nhất trước, rồi còn xa đích nhất (L/R dưới mốc band 5 coi là xa nhất)
    const under5 = s => (s === 'listening' || s === 'reading') && rep.res.bands[s] === null;
    const behind = ready.filter(s => sk[s].behind !== null && sk[s].behind > 0).sort((a, b) => sk[b].behind - sk[a].behind);
    const gapOf = s => (under5(s) ? 99 : sk[s].band === null ? null : sk[s].target - sk[s].band);
    const rest = ready.filter(s => !behind.includes(s) && gapOf(s) !== null && gapOf(s) > 0).sort((a, b) => gapOf(b) - gapOf(a));
    const order = behind.concat(rest);
    ready.filter(s => !order.includes(s)).forEach(s => notes.push(IELTS_SKILL_VI[s] + ' đã tới đích ' + ieltsBandText(sk[s].target) + ' nên không xét.'));
    const why = s => (behind.includes(s) ? 'chậm mốc ' + sk[s].behind + ' band' : under5(s) ? 'dưới mốc band 5' : 'còn cách đích ' + ieltsBandText(gapOf(s)).replace(/\.0$/, '') + ' band');
    // 2. Ứng viên trong từng kỹ năng, yếu nhất trước
    const untyped = new Set();
    const lrCands = s => {
      const ra = rep.lr[s];
      const mock = ra ? st.attempts.find(x => x.id === ra.id) : null;
      if (!mock) return [];
      if (!ra.typed) { untyped.add(s); notes.push('Đề ' + IELTS_SKILL_VI[s] + ' trong lần thi thử chưa ghi dạng câu nên chưa tìm được dạng yếu. Mở trang kết quả của đề đó để AI đọc dạng câu.'); return []; }
      const from = addDays(fm.day, -IELTS_WK.lookback);
      const prac = st.attempts.filter(x => x.skill === s && x.id !== mock.id && isDay(x.day) && x.day >= from && Number(x.t) < Number(mock.t));
      const tally = (att, acc) => {
        const wrongBy = {};
        (att.wrong || []).forEach(w => { wrongBy[Number(w.n)] = w; });
        Object.keys(att.types || {}).forEach(nk => {
          const ty = att.types[nk];
          if (!ty) return;
          const e = acc[ty] || (acc[ty] = { total: 0, wrong: 0, causes: {}, nums: [] });
          e.total++;
          const w = wrongBy[Number(nk)];
          if (w) { e.wrong++; e.nums.push(Number(nk)); if (w.cause) e.causes[w.cause] = (e.causes[w.cause] || 0) + 1; }
        });
      };
      const mk = {}, pr = {};
      tally(mock, mk);
      prac.forEach(x => tally(x, pr));
      const z = { total: 0, wrong: 0, causes: {}, nums: [] };
      return Object.keys(Object.assign({}, mk, pr)).map(ty => {
        const m = mk[ty] || z, p = pr[ty] || z;
        const total = m.total + p.total, wrong = m.wrong + p.wrong;
        const causes = {};
        [m, p].forEach(e => Object.keys(e.causes).forEach(c => { causes[c] = (causes[c] || 0) + e.causes[c]; }));
        const top = Object.keys(causes).sort((a, b) => causes[b] - causes[a])[0] || '';
        return {
          skill: s, kind: 'type', key: ty, label: ieltsTypeLabel(s, ty), total, wrong, rate: total ? wrong / total : 0,
          mock: { total: m.total, wrong: m.wrong, nums: m.nums.slice().sort((a, b) => a - b) }, prac: { total: p.total, wrong: p.wrong },
          cause: top && causes[top] >= 2 ? { id: top, n: causes[top] } : null, attemptId: mock.id, testId: mock.testId, secs: ieltsTypeWeakSecs(mock, ty),
        };
      }).filter(c => c.total >= IELTS_WK.minQ && c.wrong > 0)
        .sort((a, b) => b.rate - a.rate || b.wrong - a.wrong || b.total - a.total || a.label.localeCompare(b.label));
    };
    const critCands = s => {
      const crits = s === 'writing' ? IELTS_W_CRITERIA : IELTS_S_CRITERIA;
      const tg = IELTS_TARGET[s];
      const idx = c => crits.findIndex(x => x.key === c.key);
      let list = [];
      if (s === 'writing') {
        const ws = rep.writing.filter(w => w && w.graded && w.bands);
        list = crits.map(cr => {
          const v = {};
          ws.forEach(w => { if (ieltsIsBand(w.bands[cr.key])) v[w.task] = Number(w.bands[cr.key]); });
          const ts = Object.keys(v).map(Number);
          if (!ts.length) return null;
          const both = v[1] !== undefined && v[2] !== undefined;
          // Task 2 tính gấp đôi Task 1 trong band Writing
          const value = both ? (v[1] + 2 * v[2]) / 3 : v[ts[0]];
          const task = both ? (v[1] < v[2] ? 1 : 2) : ts[0];
          const wa = ws.find(w => w.task === task);
          const att0 = wa ? ieltsWSFind(st, 'writing', wa.id) : null, att = att0 && att0.result && att0.result.blank ? null : att0;   // Task để trống thì không có gì để viết lại
          return { skill: s, kind: 'crit', key: cr.key, label: cr.label, short: cr.short, value, tasks: v, task, wtype: att && ieltsWType(task, att.type) ? att.type : '', attemptId: att ? att.id : '', rec: ieltsWeakErrRec(log, cr.key) };
        }).filter(Boolean);
      } else {
        const sm = fm.s ? ieltsSMockFind(st, fm.s) : null;
        const sr = sm ? ieltsSMockResult(st, sm) : null;
        if (!sr || !sr.bands) return [];
        const parts = sr.parts.filter(p => p.attempt && p.attempt.result && p.attempt.result.bands);
        const cur = ieltsSpeechTotals([].concat(...parts.map(p => p.attempt.parts || [])));
        const prev = ieltsWSList(st, 'speaking').filter(a => Number(a.t) < Number(sm.t) && !sm.ids.includes(a.id)).slice(-5)
          .map(a => ieltsSpeechTotals(a.parts)).filter(x => x && x.pausesPerMin !== null);
        const p2 = parts.find(p => p.part === 2);
        const p2sec = p2 && p2.attempt.parts && p2.attempt.parts[0] && p2.attempt.parts[0].speech ? Math.round(Number(p2.attempt.parts[0].speech.giayNoi) || 0) : 0;
        list = crits.map(cr => {
          const val = sr.bands[cr.key];
          if (!ieltsIsBand(val)) return null;
          let part = null, pb = null;
          parts.forEach(p => { const b = p.attempt.result.bands[cr.key]; if (ieltsIsBand(b) && (pb === null || Number(b) < pb)) { pb = Number(b); part = p.part; } });
          const pa = parts.find(p => p.part === part);
          const o = { skill: s, kind: 'crit', key: cr.key, label: cr.label, short: cr.short, value: Number(val), part: part || 2, attemptId: pa ? pa.id : '', rec: ieltsWeakErrRec(log, cr.key) };
          if (cr.key === 'fc') {
            o.speech = {
              pausesPerMin: cur ? cur.pausesPerMin : null,
              prevPauses: prev.length ? Math.round((prev.reduce((t, x) => t + x.pausesPerMin, 0) / prev.length) * 10) / 10 : null,
              prevN: prev.length, p2sec,
            };
          }
          return o;
        }).filter(Boolean);
      }
      return list.filter(c => c.value < tg).sort((a, b) => a.value - b.value || b.rec.n - a.rec.n || idx(a) - idx(b));
    };
    const cands = {};
    order.forEach(s => { cands[s] = s === 'listening' || s === 'reading' ? lrCands(s) : critCands(s); });
    // 3. Lấy xoay vòng: mỗi kỹ năng một mục theo thứ tự, còn chỗ thì vòng hai (tối đa 2 mục một kỹ năng)
    const picked = [];
    for (let round = 0; round < IELTS_WK.perSkill && picked.length < IELTS_WK.max; round++) {
      order.forEach(s => { if (picked.length < IELTS_WK.max && cands[s][round]) picked.push(Object.assign({ rank: round }, cands[s][round])); });
    }
    order.filter(s => !cands[s].length && (s === 'writing' || s === 'speaking')).forEach(s => notes.push(IELTS_SKILL_VI[s] + ': chưa đủ số liệu tiêu chí để chọn mục yếu.'));
    const bt = b => ieltsBandText(b);
    const items = picked.map(c => {
      let reason = '';
      if (c.kind === 'type') {
        const seg = [];
        if (c.mock.total) seg.push('Sai ' + c.mock.wrong + '/' + c.mock.total + ' câu trong đề thi thử');
        if (c.prac.total) seg.push(c.prac.wrong + '/' + c.prac.total + ' câu khi luyện 4 tuần trước');
        reason = seg.join(', ') + '.';
        if (c.cause) reason += ' Nguyên nhân bạn ghi nhiều nhất: "' + ((IELTS_CAUSES.find(x => x.id === c.cause.id) || {}).label || c.cause.id) + '" (' + c.cause.n + ' lần).';
      } else {
        const crits = c.skill === 'writing' ? IELTS_W_CRITERIA : IELTS_S_CRITERIA;
        const where = c.skill === 'writing'
          ? Object.keys(c.tasks).map(t => 'Task ' + t + ': ' + bt(c.tasks[t])).join(', ')
          : 'cả buổi nói, Part ' + c.part + ' thấp nhất';
        reason = c.short + ' ' + (c.skill === 'writing' ? '' : bt(c.value) + ' ') + (c.rank ? 'thấp thứ hai' : 'thấp nhất') + ' trong ' + crits.length + ' tiêu chí (' + where + ').';
        if (c.rec.top && c.rec.top.recent >= 2) reason += ' Sổ lỗi: "' + c.rec.top.label + '" lặp ' + c.rec.top.recent + ' lần trong 5 bài gần nhất.';
        if (c.speech && c.speech.pausesPerMin !== null && c.speech.prevPauses !== null) {
          reason += ' Ngập ngừng ' + c.speech.pausesPerMin + ' lần/phút, ' + c.speech.prevN + ' bài trước trung bình ' + c.speech.prevPauses + '.';
        }
        if (c.speech && c.speech.p2sec > 0 && c.speech.p2sec < 120) reason += ' Part 2 nói ' + Math.floor(c.speech.p2sec / 60) + ':' + String(c.speech.p2sec % 60).padStart(2, '0') + ' trên tối đa 2 phút.';
      }
      const it = Object.assign({}, c, { id: c.skill + ':' + c.key, title: IELTS_SKILL_VI[c.skill] + ' · ' + c.label, why: why(c.skill), reason });
      it.links = ieltsWeakLinks(it, lib);
      return it;
    });
    if (items.length && items.length < Math.min(IELTS_WK.max, order.length * IELTS_WK.perSkill)) notes.push('Chỉ tìm được ' + items.length + ' mục đủ số liệu. Dạng câu có dưới ' + IELTS_WK.minQ + ' câu (đề thi thử cộng bài luyện 4 tuần trước) chưa được tính.');
    // skills: kỹ năng đã đủ số liệu để xét (đã chấm, L/R đã có dạng câu). Lộ trình tự cập nhật khi có thêm kỹ năng mới.
    const skills = ready.filter(s => !untyped.has(s));
    return { fmId: fm.id, day: fm.day, items, order, notes, skills };
  }

  // Lộ trình tới lần thi thử sau. Trước mốc 30/06 (thi thử mỗi tháng) dài 4 tuần: học lại → luyện đúng dạng → có giờ → kiểm tra.
  // Sau mốc đó thi thử mỗi tuần nên chỉ 1 tuần luyện đúng dạng có giờ. Mỗi tuần khoảng 6 việc chia đều cho các điểm yếu.
  const IELTS_RM_WEEK_TASKS = 6;
  // Khổ luyện 20/12: mỗi điểm yếu ít nhất 2 việc một tuần (tuần 1–3); lộ trình nhiều việc thì kế hoạch ngày giao tới 2 việc
  const IELTS_RM_MIN_PER = 2;
  const IELTS_RM_DAY_MAX = 2;
  const IELTS_RM_WEEKS = { 1: 'Học lại cách làm, làm lại câu sai', 2: 'Luyện đúng dạng', 3: 'Luyện có giờ, ôn câu sai mới', 4: 'Kiểm tra nhỏ, rồi thi thử lần sau' };
  // redo: { attemptId: [ngắn của các tiêu chí cùng rút từ bài đó] }, xóa khỏi redo sau khi đã giao việc viết lại
  function ieltsRoadmapTasks(ielts, w, week, count, weekly, redo) {
    const st = normalizeIelts(ielts);
    const tasks = [];
    const add = (title, detail, href, minutes, extra) => tasks.push(Object.assign({ title, detail: detail || '', href: href || '', minutes }, extra || {}));
    const link0 = (w.links || []).find(x => /\/(bai-hoc|chien-thuat)\//.test(x.href)) || null;
    if (w.kind === 'type') {
      const sec = IELTS_LR_SEC[w.skill];
      const spec = ieltsSectionSpec(w.skill, 0);
      // 20/12: việc mở thẳng phần chưa làm có dạng này trong kho luyện (ieltsTypePick), xoay vòng các Part/Passage sai nhiều nhất
      const secName = i => IELTS_SKILLS[w.skill].sections[i][0];
      const secs = Array.isArray(w.secs) ? w.secs : [];
      let nth = week - 1;
      const pick = () => {
        const i = secs.length ? secs[nth++ % secs.length] : null;
        return { one: i === null ? '1 ' + sec : '1 đề ' + secName(i), href: '#/ielts/lam/' + w.skill + '?dang=' + encodeURIComponent(w.key) + (i === null ? '' : '&phan=' + i), extra: { lrType: w.key, lrSec: i } };
      };
      const where = 'Bấm Làm ngay là web mở phần chưa làm có dạng này trong kho luyện.' + (secs.length ? ' Đề thi thử bạn sai dạng này nhiều nhất ở ' + secs.map(secName).join(', ') + '.' : '');
      const after = w.skill === 'listening' ? 'Chấm xong mở transcript, xem mỗi câu sai có phải do ghi một từ được nói gần đó mà không phải đáp án. ' : '';
      const practice = timed => {
        const p = pick();
        add('Làm ' + p.one + ' có câu ' + w.label + (timed ? ', bấm ' + spec.minutes + ' phút' : ''),
          (timed ? (w.skill === 'listening' ? 'Nghe một lần, không dừng, không tua, như phòng thi. ' : 'Không tra từ, hết giờ là dừng, như phòng thi. ') : 'Chưa cần bấm giờ: làm chậm, tìm đúng chỗ chứng cứ cho từng câu. ' + after) + where,
          p.href, spec.minutes + 10, p.extra);
      };
      // Đợt 6c: dạng có bài luyện đọc riêng thì tuần 1–2 xen bài AI soạn đúng dạng với đề Cambridge
      const df = w.skill === 'reading' ? ieltsRFocusOk(w.key) : '';
      const doc = () => add('Luyện đọc dạng ' + IELTS_R_FOCUS[df].label + ': 1 bài AI soạn', 'Bài mới soạn riêng cho dạng này, không chép sách: đọc lướt có bấm giờ, rồi bấm câu chứng cứ cho từng câu. Làm xong web tự đánh dấu việc này.', '#/ielts/doc/lam?dang=' + df, 20, { docFocus: df });
      if (weekly) { while (tasks.length < count) practice(true); return tasks; }
      if (week === 1) {
        if (link0) add('Đọc bài ' + link0.label.replace(/^Chiến thuật: /, 'chiến thuật '), 'Đọc kỹ các bước và bẫy của dạng này trước khi làm lại câu sai.', link0.href, 15);
        if (w.mock && w.mock.wrong) add('Làm lại ' + w.mock.wrong + ' câu ' + w.label + ' đã sai trong đề thi thử', 'Câu ' + w.mock.nums.join(', ') + '. Mở đề trong sách, làm lại không xem đáp án; các câu này đã có trong hộp ôn.', '#/ielts/on', 20);
        else add('Làm lại các câu ' + w.label + ' đã sai khi luyện 4 tuần trước', 'Các câu sai đã có trong hộp ôn: mở đề trong sách, làm lại không xem đáp án.', '#/ielts/on', 20);
        while (tasks.length < count) (df && tasks.length % 2 === 0 ? doc() : practice(false));
      } else if (week === 2) {
        while (tasks.length < count) (df && tasks.length % 2 === 1 ? doc() : practice(false));
      } else if (week === 3) {
        practice(true);
        if (tasks.length < count) add('Ôn câu sai mới phát sinh', 'Làm lại các câu sai từ hai tuần luyện vừa rồi trong hộp ôn.', '#/ielts/on', 15);
        while (tasks.length < count) practice(true);
      } else {
        const p = pick();
        add('Kiểm tra: ' + p.one + ' có câu ' + w.label + ' như phòng thi', 'So với lúc thi thử: sai ' + w.mock.wrong + '/' + w.mock.total + ' câu dạng này. ' + where, p.href, spec.minutes + 10, p.extra);
      }
      return tasks;
    }
    if (w.skill === 'writing') {
      const t = w.task === 1 ? 1 : 2;
      const T = IELTS_W_TASKS[t];
      const ty = w.wtype ? ieltsWType(t, w.wtype) : null;
      const href = ieltsWSPlanHref('writing', t, { type: ty ? w.wtype : '' });
      const essay = (timed, check) => add((check ? 'Kiểm tra: viết' : 'Viết') + ' 1 bài ' + T.label + (ty ? ' dạng ' + ty.label : '') + (timed ? ' trong ' + T.minutes + ' phút' : ''),
        (check ? 'So ' + w.short + ' với lúc thi thử (' + Object.keys(w.tasks).map(k => 'Task ' + k + ': ' + ieltsBandText(w.tasks[k])).join(', ') + '). ' : '') +
        'Viết xong AI chấm theo 4 tiêu chí; chú ý ' + w.label + '. Bài này thay bài Writing của ngày.', href, T.minutes + 10, { replacesW: true });
      if (weekly) { while (tasks.length < count) essay(true, false); return tasks; }
      if (week === 1) {
        if (link0) add('Đọc ' + link0.label.replace(/^Bài học: /, 'bài học '), 'Đọc lại phần liên quan tới ' + w.label + ' rồi đối chiếu với bài thi thử.', link0.href, 15);
        const shorts = redo && w.attemptId ? redo[w.attemptId] : [w.short];
        if (redo && w.attemptId) redo[w.attemptId] = null;
        if (w.attemptId && shorts) add('Viết lại bài ' + T.label + ' của buổi thi thử, sửa theo nhận xét ' + shorts.join(' và '), 'Mở nhận xét của bài thi thử, viết lại cả bài; AI chấm lại để so. Bài này thay bài Writing của ngày.', '#/ielts/writing/lai/' + encodeURIComponent(w.attemptId), T.minutes + 10, { replacesW: true });
        const el = (w.links || []).find(x => x.href.indexOf('#/ielts/so-loi/') === 0);
        if (el && tasks.length < count) add('Học ' + el.label, 'Nhóm lỗi này đang lặp trong sổ lỗi và thuộc tiêu chí ' + w.short + '.', el.href, 15);
        while (tasks.length < count) essay(false, false);
      } else if (week === 2) {
        while (tasks.length < count) essay(false, false);
      } else if (week === 3) {
        while (tasks.length < count) essay(true, false);
      } else essay(true, true);
      return tasks;
    }
    // Speaking
    const P = IELTS_S_PARTS[w.part] || IELTS_S_PARTS[2];
    const href = ieltsWSPlanHref('speaking', w.part || 2);
    const talk = timed => add('Luyện Speaking ' + P.label + ', chú ý ' + w.label + (timed ? ' (giờ như phòng thi)' : ''),
      (timed ? (w.part === 2 ? '1 phút ghi chú rồi nói tới 2 phút, không dừng lại làm lại. ' : 'Trả lời ngay, không chuẩn bị trước. ') : '') + 'AI nghe bản ghi và chỉ ra lỗi phải sửa.', href, 15);
    const pron = () => add('Luyện Phát âm: 1 nhóm âm', 'Luyện nhóm âm web đề xuất, rồi nhại theo vài câu trên audio thật.', '#/ielts/phat-am', 15);
    if (weekly) { while (tasks.length < count) talk(true); return tasks; }
    if (week === 1) {
      if (link0) add('Đọc ' + link0.label.replace(/^Bài học: /, 'bài học '), 'Đọc phần liên quan tới ' + w.label + ' rồi nghe lại bản ghi buổi thi thử.', link0.href, 15);
      const shorts = redo && w.attemptId ? redo[w.attemptId] : [w.short];
      if (redo && w.attemptId) redo[w.attemptId] = null;
      if (w.attemptId && shorts) add('Nói lại ' + P.label + ' của buổi thi thử', 'Cùng câu hỏi, sửa theo nhận xét ' + shorts.join(' và ') + '; AI chấm lại để so.', '#/ielts/speaking/lai/' + encodeURIComponent(w.attemptId), 15);
      while (tasks.length < count) (w.key === 'p' && tasks.length % 2 ? pron() : talk(false));
    } else if (week === 2) {
      while (tasks.length < count) (w.key === 'p' && tasks.length % 2 ? pron() : talk(false));
    } else if (week === 3) {
      while (tasks.length < count) talk(true);
    } else {
      add('Kiểm tra: 1 buổi Giám khảo thử Part 1–3', 'So ' + w.short + ' với lúc thi thử (' + ieltsBandText(w.value) + ').', '#/ielts/speaking/thi-thu/lam', 20);
    }
    return tasks;
  }
  // Soạn lộ trình từ các điểm yếu còn giữ (keepIds; bỏ trống là giữ hết). Chưa lưu: bấm "Áp dụng lộ trình" mới lưu.
  function ieltsRoadmapDraft(ielts, fm, set, weak, keepIds, today) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    const wk = weak || ieltsWeaknesses(st, fm, set);
    if (!fm || !wk) return null;
    const keep = Array.isArray(keepIds) ? wk.items.filter(w => keepIds.includes(w.id)) : wk.items;
    const weekly = ieltsFMDue(st, set, k).weekly;
    const weeks = weekly ? 1 : 4;
    const tasks = [];
    if (keep.length) {
      for (let wn = 1; wn <= weeks; wn++) {
        const per = keep.map((w, i) => (wn === 4 ? 1 : Math.max(IELTS_RM_MIN_PER, Math.floor(IELTS_RM_WEEK_TASKS / keep.length) + (i < IELTS_RM_WEEK_TASKS % keep.length ? 1 : 0))));
        const redo = {};
        keep.forEach(w => { if (w.kind === 'crit' && w.attemptId) (redo[w.attemptId] = redo[w.attemptId] || []).push(w.short); });
        const lists = keep.map((w, i) => ieltsRoadmapTasks(st, w, wn, per[i], weekly, redo).slice(0, Math.max(per[i], 1)).map((t, j) => Object.assign(t, { id: w.id + ':' + wn + ':' + (j + 1), wid: w.id, week: wn })));
        // Xoay vòng giữa các điểm yếu để mỗi ngày một việc của một điểm yếu khác
        const maxLen = Math.max(...lists.map(l => l.length));
        for (let j = 0; j < maxLen; j++) lists.forEach(l => { if (l[j]) tasks.push(l[j]); });
      }
    }
    const items = keep.map(w => ({ id: w.id, skill: w.skill, kind: w.kind, key: w.key, title: w.title, reason: w.reason, links: w.links || [],
      before: w.kind === 'type' ? { wrong: w.mock.wrong, total: w.mock.total } : { band: w.value, tasks: w.tasks || null } }));
    return { fmId: fm.id, fmDay: fm.day, weekly, weeks, items, tasks, dropped: wk.items.filter(w => !keep.includes(w)).map(w => w.id), skills: Array.isArray(wk.skills) ? wk.skills.slice() : [] };
  }
  function ieltsRoadmapValid(r) {
    return !!(r && typeof r === 'object' && r.id && r.fmId && isDay(r.start) && Array.isArray(r.items) && Array.isArray(r.tasks) && [1, 4].includes(Number(r.weeks)));
  }
  // Kỹ năng chưa thi lại trong lần này thì việc còn dở của lộ trình trước vẫn giữ, cùng luật với band (chưa thi lại thì band cũ vẫn còn).
  // Mục mang sang có carry { fmId, day, since, start } của lần thi cũ; thi lại kỹ năng đó xong thì nhường chỗ cho điểm yếu mới.
  function rmCarry(st, draft, old, k) {
    const none = { items: [], tasks: [] };
    const seen = new Set((Array.isArray(draft.skills) ? draft.skills : []).concat(draft.items.map(i => i.skill)));
    if (old) {
      const items = old.items.filter(i => i.carry && !seen.has(i.skill)), ids = items.map(i => i.id);
      return { items, tasks: old.tasks.filter(x => ids.includes(x.wid)) };
    }
    const now = ieltsRoadmapNow(st, k);
    if (!now || !now.active || now.rm.fmDay > draft.fmDay) return none;
    const src = now.rm, left = src.tasks.filter(x => !x.doneDay && x.week - now.week < draft.weeks);
    const items = src.items.filter(i => !seen.has(i.skill) && left.some(x => x.wid === i.id))
      .map(i => (i.carry ? i : Object.assign({}, i, { carry: { fmId: src.fmId, day: src.fmDay, since: Number(src.since) || Number(src.t) || 0, start: src.start } })));
    const ids = items.map(i => i.id);
    return { items, tasks: left.filter(x => ids.includes(x.wid)).map(x => Object.assign({}, x, { week: Math.max(1, x.week - now.week + 1) })) };
  }
  // Mốc để đo một điểm yếu: của chính lộ trình, hoặc của lần thi cũ nếu mục đó mang sang
  function rmBase(rm, it) {
    return (it && it.carry) || { fmId: rm.fmId, day: rm.fmDay, since: Number(rm.since) || Number(rm.t) || 0, start: rm.start };
  }
  // Áp dụng lộ trình: lưu vào state.ielts.roadmaps (mới nhất ở cuối). Áp dụng lại cho cùng lần thi thử thì thay bản cũ, giữ việc đã đánh dấu xong.
  function ieltsRoadmapApply(ielts, draft, today, t) {
    const st = normalizeIelts(ielts);
    if (!draft || !draft.tasks || !draft.tasks.length) return st;
    const k = toDayKey(today === undefined ? dayKey() : today);
    const old = st.roadmaps.find(r => r.fmId === draft.fmId) || null;
    const cr = rmCarry(st, draft, old, k);
    const wasCarry = new Set((old ? old.items : []).filter(i => i.carry).map(i => i.id));
    const doneOld = {};
    (old ? old.tasks : []).forEach(x => { if (x.doneDay && !wasCarry.has(x.wid)) doneOld[x.id] = x.by ? { doneDay: x.doneDay, by: x.by } : { doneDay: x.doneDay }; });
    const fresh = draft.tasks.map(x => Object.assign({}, x, doneOld[x.id] || { doneDay: '' }));
    // Trong một tuần, việc mới và việc mang sang xen kẽ nhau
    const tasks = [];
    if (cr.tasks.length) {
      for (let w = 1; w <= draft.weeks; w++) {
        const a = fresh.filter(x => x.week === w), b = cr.tasks.filter(x => x.week === w);
        for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) tasks.push(a[i]); if (b[i]) tasks.push(b[i]); }
      }
    } else tasks.push(...fresh);
    const rm = {
      id: old ? old.id : 'rm' + (Number(t) || Date.now()).toString(36), fmId: draft.fmId, fmDay: draft.fmDay, t: Number(t) || Date.now(),
      // Mốc tính tiến bộ: lúc áp dụng lần đầu (áp dụng lại không đếm lại từ đầu)
      since: old ? (Number(old.since) || Number(old.t)) : (Number(t) || Date.now()),
      day: k, start: old ? old.start : k, weeks: draft.weeks, weekly: !!draft.weekly, items: draft.items.concat(cr.items), dropped: draft.dropped || [],
      skills: Array.isArray(draft.skills) ? draft.skills.slice() : [],
      tasks,
    };
    return Object.assign({}, st, { roadmaps: st.roadmaps.filter(r => r.fmId !== draft.fmId).concat([rm]) });
  }
  // Khổ luyện 20/12: lộ trình tự áp dụng và tự cập nhật, không chờ người học bấm. Chỉ xét lần thi thử mới nhất đã có kỹ năng chấm xong.
  // Trả { keep } khi cần áp dụng: lần này chưa có lộ trình mà đã có điểm yếu, hoặc có kỹ năng mới đủ số liệu từ lần áp dụng trước
  // (mục người học đã bỏ chọn "Giữ" vẫn bỏ). Lộ trình cũ chưa ghi skills thì coi các kỹ năng có trong danh sách điểm yếu là đã xét.
  function ieltsRoadmapAutoKeep(ielts, wk) {
    const st = normalizeIelts(ielts);
    if (!wk || !wk.fmId || !Array.isArray(wk.items) || !wk.items.length) return null;
    const fm = st.fullMocks.find(m => m.id === wk.fmId);
    if (!fm) return null;
    const later = st.fullMocks.some(m => m.id !== fm.id && (m.day > fm.day || (m.day === fm.day && Number(m.t) > Number(fm.t))) && st.roadmaps.some(r => r.fmId === m.id));
    if (later) return null;
    const applied = st.roadmaps.find(r => r.fmId === fm.id) || null;
    const ids = wk.items.map(w => w.id);
    if (!applied) return { keep: ids, fresh: true, added: ids };
    const seen = Array.isArray(applied.skills) && applied.skills.length ? applied.skills : Array.from(new Set(applied.items.map(x => x.skill)));
    const newSkills = (wk.skills || []).filter(s => !seen.includes(s));
    if (!newSkills.length) return null;
    const dropped = applied.dropped || [];
    const keep = ids.filter(id => !dropped.includes(id));
    if (!keep.length) return null;
    return { keep, fresh: false, added: keep.filter(id => !applied.items.some(x => x.id === id)), skills: newSkills };
  }
  // Số việc lộ trình kế hoạch ngày giao hôm nay: tuần hiện tại nhiều hơn 7 việc thì 2 việc một ngày
  function ieltsRoadmapPerDay(now) {
    if (!now || !now.rm) return 1;
    const n = now.rm.tasks.filter(x => x.week === now.week).length;
    return Math.max(1, Math.min(IELTS_RM_DAY_MAX, Math.ceil(n / 7)));
  }
  // by: bằng chứng của việc vừa xong { k, id } (ieltsRoadmapTaskState), hoặc { k: 'tay' } khi người học tự đánh dấu
  function ieltsRoadmapToggle(ielts, rmId, taskId, today, by) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    return Object.assign({}, st, {
      roadmaps: st.roadmaps.map(r => {
        if (r.id !== rmId) return r;
        const me = r.tasks.find(x => x.id === taskId);
        const done = me && !me.doneDay ? k : '';
        return Object.assign({}, r, { tasks: r.tasks.map(x => {
          if (x.id !== taskId && !rmSameRedo(me, x)) return x;
          const y = Object.assign({}, x, { doneDay: done });
          delete y.by;
          if (done && by) y.by = by;
          return y;
        }) });
      }),
    });
  }
  // Lộ trình soạn trước 22/12 có thể giao "viết lại bài Task 2" hai lần cho hai tiêu chí của cùng một bài: viết lại một lần là xong cả hai
  function rmSameRedo(a, b) {
    return !!(a && b && /\/lai\//.test(String(a.href || '')) && a.href === b.href);
  }
  // Vá lộ trình đã lưu theo luật trên. Không có gì phải sửa thì trả nguyên ielts.
  function ieltsRoadmapFixRedo(ielts) {
    const rms = ielts && Array.isArray(ielts.roadmaps) ? ielts.roadmaps : [];
    let changed = false;
    const next = rms.map(r => {
      if (!r || !Array.isArray(r.tasks)) return r;
      const tasks = r.tasks.map(x => {
        if (x.doneDay) return x;
        const twin = r.tasks.find(y => y !== x && y.doneDay && rmSameRedo(x, y));
        if (!twin) return x;
        changed = true;
        return Object.assign({}, x, { doneDay: twin.doneDay }, twin.by ? { by: twin.by } : {});
      });
      return Object.assign({}, r, { tasks });
    });
    return changed ? Object.assign({}, ielts, { roadmaps: next }) : ielts;
  }
  // Lộ trình đang chạy hôm nay: bản áp dụng gần nhất còn trong khung tuần. Việc của hôm nay là việc chưa xong đầu tiên
  // thuộc tuần hiện tại hoặc tuần trước đó (việc tuần sau làm trước ở trang lộ trình vẫn được, nhưng kế hoạch ngày không giao).
  function ieltsRoadmapNow(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    const rm = st.roadmaps.slice().sort((a, b) => a.t - b.t).filter(r => r.start <= k).pop() || null;
    if (!rm) return null;
    const end = addDays(rm.start, rm.weeks * 7 - 1);
    const week = Math.min(rm.weeks, Math.floor(diffDays(rm.start, k) / 7) + 1);
    const done = rm.tasks.filter(x => x.doneDay).length;
    const doneToday = rm.tasks.filter(x => x.doneDay === k);
    const due = rm.tasks.filter(x => !x.doneDay && x.week <= week);
    const active = k <= end && done < rm.tasks.length;
    return { rm, end, week, done, total: rm.tasks.length, active, expired: k > end, next: active ? (due[0] || null) : null, due: active ? due : [], doneToday, finished: done === rm.tasks.length };
  }
  // Bài Listening/Reading vừa chấm là việc nào của lộ trình (để tự đánh dấu xong): bài phải có câu đúng dạng. Ưu tiên việc hôm nay
  // đúng Part/Passage, rồi việc tới hạn khác đúng phần, sau cùng là việc hôm nay dù làm ở phần khác. Không có thì trả null.
  function ieltsRoadmapLrTask(ielts, att, stepTaskId, today) {
    const now = att ? ieltsRoadmapNow(ielts, today) : null;
    if (!now || !now.active || !att.types || Number(att.t) < Number(now.rm.since || now.rm.t)) return null;
    if (normalizeIelts(ielts).fullMocks.some(m => m.l === att.id || m.r === att.id)) return null;   // đề thi thử để đo, không phải bài luyện
    const secs = ieltsAttemptSections(att);
    const has = ty => Object.keys(att.types).some(n => att.types[n] === ty);
    const list = now.rm.tasks.filter(x => !x.doneDay && x.lrType && (x.week <= now.week || x.open) && has(x.lrType) &&
      (now.rm.items.find(i => i.id === x.wid) || {}).skill === att.skill);
    const secOk = x => x.lrSec === null || x.lrSec === undefined || secs.includes(Number(x.lrSec));
    const mine = list.find(x => x.id === stepTaskId) || null;
    return mine && secOk(mine) ? mine : list.find(secOk) || mine;
  }
  // Bài Writing vừa nộp có đúng là việc Writing của lộ trình không (để tự đánh dấu xong): viết lại đúng bài thi thử,
  // hoặc đúng Task (và đúng dạng nếu việc có ghi dạng)
  function ieltsRoadmapWritingMatch(task, att) {
    if (!task || !task.replacesW || !att) return false;
    const h = String(task.href || '');
    const m = h.match(/^#\/ielts\/writing\/lai\/([^?]+)/);
    if (m) return String(att.redoOf || '') === decodeURIComponent(m[1]);
    const p = {};
    (h.split('?')[1] || '').split('&').forEach(kv => { const i = kv.indexOf('='); if (i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    if (!p.task || Number(p.task) !== Number(att.task)) return false;
    return !p.type || p.type === att.type;
  }
  // Tiến bộ của từng điểm yếu từ lúc áp dụng: L/R là tỉ lệ sai của dạng đó trong các bài làm sau đó; W/S là band tiêu chí.
  // Chỉ tính bài làm sau lúc áp dụng (bài của chính lần thi thử không tính, kể cả khi áp dụng cùng ngày).
  function ieltsRoadmapProgress(ielts, rm) {
    const st = normalizeIelts(ielts);
    if (!rm) return {};
    // Lộ trình tự áp dụng khi mới xong một kỹ năng (20/12), nên các kỹ năng thi sau của cùng lần đó có giờ nộp sau mốc: phải loại ra theo id
    const ownOf = id => {
      const fm = st.fullMocks.find(m => m.id === id) || {};
      const sm = fm.s ? ieltsSMockFind(st, fm.s) : null;
      return new Set([fm.l, fm.r, fm.w1, fm.w2].concat(sm && Array.isArray(sm.ids) ? sm.ids : []).filter(Boolean));
    };
    const out = {};
    rm.items.forEach(it => {
      const base = rmBase(rm, it), since = base.since, own = ownOf(base.fmId);
      if (it.kind === 'type') {
        let total = 0, wrong = 0;
        st.attempts.filter(a => a.skill === it.skill && Number(a.t) > since && !own.has(a.id)).forEach(a => {
          const wn = new Set((a.wrong || []).map(w => Number(w.n)));
          Object.keys(a.types || {}).forEach(n => { if (a.types[n] === it.key) { total++; if (wn.has(Number(n))) wrong++; } });
        });
        out[it.id] = { total, wrong };
      } else {
        const xs = ieltsWSList(st, it.skill).filter(a => Number(a.t) > since && !own.has(a.id) && a.result && a.result.bands && ieltsIsBand(a.result.bands[it.key]))
          .map(a => Number(a.result.bands[it.key]));
        out[it.id] = { n: xs.length, last: xs.length ? xs[xs.length - 1] : null, avg: xs.length ? Math.round((xs.reduce((t, x) => t + x, 0) / xs.length) * 2) / 2 : null };
      }
    });
    return out;
  }

  // ---------------- Đo học thật (23/12/2026): giờ học từng kỹ năng, bài tự tính xong, việc lộ trình tự đánh dấu ----------------
  // Đồng hồ chỉ chạy khi có thao tác (js/do-hoc.js báo lại): mở trang rồi để đó không được tính.
  const STUDY_SKILLS = { listening: 'Nghe', reading: 'Đọc', writing: 'Viết', speaking: 'Nói', nen: 'Từ vựng, ngữ pháp' };
  const STUDY_IDLE = 60;        // giây không cuộn, bấm, gõ, nghe hay nói thì ngừng đếm
  const STUDY_IDLE_PDF = 300;   // con trỏ đang ở trong khung PDF: trình duyệt không cho web thấy thao tác trong đó nên chờ lâu hơn
  // o: { now, act: lúc thao tác gần nhất, hidden: tab bị che, sound: đang phát băng hoặc đang ghi âm, pdf: con trỏ ở trong khung PDF }
  function studyActive(o) {
    const x = o || {};
    if (x.sound) return true;      // vừa nghe vừa xem đề ở tab khác vẫn là đang nghe
    if (x.hidden || !(Number(x.act) > 0)) return false;
    return Number(x.now) - Number(x.act) <= (x.pdf ? STUDY_IDLE_PDF : STUDY_IDLE) * 1000;
  }
  // Trang đang mở thuộc kỹ năng nào. Trang danh sách, trang chọn bài và trang ngoài khu học trả ''.
  // look: { running: kỹ năng của đề đang làm, mock: phần thi thử đang làm, attempt(id), own(id), ownRun(id), lesson(id), fix(id), unit() } → kỹ năng
  function studySkillOf(parts, look) {
    const p = Array.isArray(parts) ? parts : [], L = look || {};
    const map = { 'phat-am': 'speaking', 'tu-vung': 'nen' };
    const ok = s => (STUDY_SKILLS[s] ? s : STUDY_SKILLS[map[s]] ? map[s] : '');
    const ask = (f, id) => ok(typeof L[f] === 'function' ? L[f](id) : L[f]);
    if (p[0] === 'tu-vung' || p[0] === 'ngu-phap') return p[1] ? 'nen' : '';
    if (p[0] !== 'ielts') return '';
    const a = p[1], b = p[2];
    if (a === 'lam') return IELTS_SKILLS[b] && ask('running') === b ? b : '';
    if (a === 'bai') return b ? ask('attempt', b) : '';
    if (a === 'on') return ask('review');
    if (a === 'nghe-chep') return ['bai', 'nhai', 'on', 'danh-dau', 'sua'].includes(b) ? 'listening' : '';
    if (a === 'doc') return b ? 'reading' : '';
    if (a === 'chien-thuat') return /^l-/.test(b || '') ? 'listening' : /^r-/.test(b || '') ? 'reading' : '';
    if (a === 'bai-hoc') return b ? ask('lesson', b) : '';
    if (a === 'writing' || a === 'speaking') return b ? a : '';
    if (a === 'viet-cau' || a === 'paraphrase') return 'writing';
    if (a === 'so-loi') return b ? 'writing' : '';
    if (a === 'viet') return b ? 'writing' : '';
    if (a === 'phat-am') return b ? 'speaking' : '';
    if (a === 'noi') return b ? 'speaking' : '';
    if (a === 'de') return b === 'ket-qua' || b === 'sua' ? ask('ownRun', p[3]) : b ? ask('own', p[3]) : '';
    if (a === 'va-loi') return b ? ask('fix', b) : '';
    if (a === 'tu-vung') return b ? 'nen' : '';
    if (a === 'sach') return ask('unit');
    if (a === 'thi-thu') return b === 'lam' ? ask('mock') : '';
    return '';
  }
  function studyTimeAdd(ielts, skill, sec, today) {
    const st = normalizeIelts(ielts), k = toDayKey(today === undefined ? dayKey() : today), s = Math.round(Number(sec) || 0);
    if (!STUDY_SKILLS[skill] || !(s > 0)) return st;
    const d = Object.assign({}, st.studyTime[k]);
    d[skill] = (Number(d[skill]) || 0) + s;
    return Object.assign({}, st, { studyTime: Object.assign({}, st.studyTime, { [k]: d }) });
  }
  // Tuần này học mỗi kỹ năng bao lâu và chấm được bao nhiêu: có cả hai số để biết ngồi lâu mà ít làm bài
  function studyWeek(ielts, today) {
    const st = normalizeIelts(ielts), k = toDayKey(today === undefined ? dayKey() : today), mon = weekKey(k);
    const inW = x => x && isDay(x.day) && x.day >= mon && x.day <= k;
    const out = {};
    Object.keys(STUDY_SKILLS).forEach(s => { out[s] = { sec: 0, today: 0, n: 0, unit: s === 'writing' ? 'bài' : s === 'speaking' ? 'phần' : 'câu' }; });
    Object.keys(st.studyTime).forEach(d => {
      if (!isDay(d) || d < mon || d > k) return;
      Object.keys(out).forEach(s => { const v = Number(st.studyTime[d][s]) || 0; out[s].sec += v; if (d === k) out[s].today += v; });
    });
    st.attempts.filter(inW).forEach(a => { out[a.skill].n += Number(a.total) || 0; });
    st.ownRuns.filter(inW).forEach(a => { out[a.skill].n += Number(a.total) || 0; });
    st.rRuns.filter(inW).forEach(r => { out.reading.n += (Number(r.gist && r.gist.total) || 0) + (Number(r.hunt && r.hunt.total) || 0); });
    Object.values(st.exRuns).forEach(run => Object.values(run || {}).forEach(p => { if (p && p.done && inW(p) && (p.sk === 'listening' || p.sk === 'reading')) out[p.sk].n += Number(p.n) || 0; }));
    // Câu sai làm lại cũng là bài đã chấm
    const skOf = new Map(st.attempts.map(a => [a.id, a.skill]));
    Object.keys(st.review).forEach(id => { const s = skOf.get(id.slice(0, id.lastIndexOf('#'))); if (s && inW(st.review[id])) out[s].n++; });
    out.writing.n = st.writing.filter(a => inW(a) && a.result).length;
    out.speaking.n = st.speaking.filter(a => inW(a) && a.result).length;
    delete out.nen.unit;
    return { week: mon, skills: out, sec: Object.keys(out).reduce((t, s) => t + out[s].sec, 0), today: Object.keys(out).reduce((t, s) => t + out[s].today, 0) };
  }
  function studyTimeText(sec) {
    const m = Math.round((Number(sec) || 0) / 60);
    if (!(Number(sec) > 0)) return '0 phút';
    if (m < 1) return 'dưới 1 phút';
    return m < 60 ? m + ' phút' : Math.floor(m / 60) + ' giờ' + (m % 60 ? ' ' + (m % 60) + ' phút' : '');
  }

  // ----- Bài chiến thuật và bài theo dạng đề: xem hết, đọc đủ lâu, chấm ít nhất một bài tập thì web tự tính xong -----
  // state.ielts.lessonRun[mã bài] = { d: ngày bắt đầu lượt học, s: giây đọc, p: [phần đã xem], n: số phần, need: số giây cần, x: [mã bài tập trong bài], done, how: 'web' | 'tay' }
  // Số giây cần: chữ của bài / 250 chữ mỗi phút, tối thiểu 1 phút, tối đa 5 phút. Lướt nhanh xuống cuối bài thì chưa đủ.
  function lessonNeedSec(words) { return Math.max(60, Math.min(300, Math.round((Number(words) || 0) / 250 * 6) * 10)); }
  // again: ngày lộ trình bắt đầu, khi lộ trình giao đọc lại bài đã học từ trước đó
  function lessonRunOpen(ielts, id, info, today, again) {
    const st = normalizeIelts(ielts), o = info || {}, cur = st.lessonRun[id] || null, read = st.readStrategies[id];
    if (!id) return st;
    const next = { n: Math.max(0, Math.round(Number(o.n) || 0)), need: Math.max(0, Math.round(Number(o.need) || 0)) };
    if (Array.isArray(o.x)) next.x = o.x.map(String);
    const put = r => Object.assign({}, st, { lessonRun: Object.assign({}, st.lessonRun, { [id]: r }) });
    if (!read || (isDay(again) && read < again)) {
      if (cur && !cur.done) {
        const r = Object.assign({}, cur, next, { p: (cur.p || []).filter(i => i < next.n) });
        return JSON.stringify(r) === JSON.stringify(cur) ? st : put(r);
      }
      return put(Object.assign({ d: toDayKey(today === undefined ? dayKey() : today), s: 0, p: [], x: [], done: '' }, next));
    }
    return cur && next.x && JSON.stringify(cur.x) !== JSON.stringify(next.x) ? put(Object.assign({}, cur, { x: next.x })) : st;
  }
  function lessonRunAdd(ielts, id, add) {
    const st = normalizeIelts(ielts), cur = st.lessonRun[id], a = add || {};
    if (!cur || cur.done) return st;
    const p = Array.from(new Set((cur.p || []).concat(Array.isArray(a.p) ? a.p : []))).filter(i => Number.isInteger(i) && i >= 0 && i < cur.n).sort((x, y) => x - y);
    const r = Object.assign({}, cur, { s: (Number(cur.s) || 0) + Math.max(0, Math.round(Number(a.s) || 0)), p });
    return Object.assign({}, st, { lessonRun: Object.assign({}, st.lessonRun, { [id]: r }) });
  }
  // Các trang đã chấm của một bài tập trong sách hoặc đề mẫu: { pages, ok, n, day, t }. Trang bỏ qua hết câu không tính.
  function btRunSum(ielts, id) {
    const run = normalizeIelts(ielts).exRuns[id] || {}, ps = Object.values(run).filter(p => p && p.done && Number(p.n) > 0);
    return { pages: ps.length, ok: ps.reduce((s, p) => s + (Number(p.ok) || 0), 0), n: ps.reduce((s, p) => s + Number(p.n), 0),
      day: ps.map(p => String(p.day || '')).sort().pop() || '', t: Math.max(0, ...ps.map(p => Number(p.t) || 0)), few: ps.length > 0 && ps.every(p => p.few) };
  }
  // Bài tập đã chấm thuộc một bài học, từ ngày since, mới nhất đứng đầu.
  // kind: 'sach' (bài tập của unit), 'mau' (đề mẫu chính thức), 'de' (đề Cambridge, đề tự soạn, bài luyện đọc, bài Viết, bài Nói đã chấm)
  function lessonWork(ielts, lesson, since, exIds) {
    const st = normalizeIelts(ielts), l = lesson || {}, sk = l.skill, from = isDay(since) ? since : '0000-00-00', e = encodeURIComponent, out = [];
    const put = (kind, day, t, x) => { if (isDay(day) && day >= from) out.push(Object.assign({ kind, day, t: Number(t) || 0 }, x)); };
    (Array.isArray(exIds) ? exIds : []).forEach(id => {
      const s = btRunSum(st, id), u = st.units[id];
      if (s.pages) put(/^mau:/.test(id) ? 'mau' : 'sach', s.day, s.t, Object.assign({ id, ok: s.ok, n: s.n }, s.few ? { few: 1 } : {}));
      else if (u && isDay(u.day)) put('sach', u.day, 0, { id, giay: 1 });
    });
    if (sk === 'listening' || sk === 'reading') {
      const own = ieltsMockIds(st);
      st.attempts.filter(a => a.skill === sk && !own.has(a.id)).forEach(a => {
        let ok = Number(a.raw) || 0, n = Number(a.total) || 0, of = Object.keys(a.answers || {});
        if (l.type) {
          const bad = new Set((a.wrong || []).map(w => Number(w.n))), qs = Object.keys(a.types || {}).filter(q => a.types[q] === l.type);
          n = qs.length; ok = qs.filter(q => !bad.has(Number(q))).length; of = a.answers ? qs : [];
        }
        const few = of.length > 0 && of.filter(q => !String((a.answers || {})[q] || '').trim()).length * 2 > n;
        const s = a.section === null || a.section === undefined ? null : IELTS_SKILLS[sk].sections[a.section];
        if (n) put('de', a.day, a.t, Object.assign({ id: a.id, ok, n, label: a.name + (s ? ' · ' + s[0] : ''), href: '#/ielts/bai/' + e(a.id) }, few ? { few: 1 } : {}));
      });
      st.ownRuns.filter(a => a.skill === sk).forEach(a => {
        const c = l.type ? (a.types || {})[l.type] : [Number(a.raw) || 0, Number(a.total) || 0];
        if (c && c[1]) put('de', a.day, a.t, { id: a.id, ok: c[0], n: c[1], label: 'Đề tự soạn', href: '#/ielts/de/ket-qua/' + e(a.id) });
      });
      if (sk === 'reading') st.rRuns.filter(r => !l.type || r.focus === l.type).forEach(r => put('de', r.day, r.t, { id: r.id, ok: Number(r.hunt.ok) || 0, n: Number(r.hunt.total) || 0, label: 'Luyện đọc: ' + String(r.title || ''), href: '#/ielts/doc/ket-qua/' + e(r.id) }));
    } else if (sk === 'writing' || sk === 'speaking') {
      const own = ieltsMockIds(st);
      ieltsWSList(st, sk).filter(a => a.result && !own.has(a.id) && (sk === 'writing' ? Number(a.task) === Number(l.task) && (!l.type || a.type === l.type) : Number(a.part) === Number(l.part)))
        .forEach(a => put('de', a.day, a.t, { id: a.id, band: ieltsIsBand(a.result.band) ? Number(a.result.band) : null, label: ieltsWSLabel(sk, a), href: '#/ielts/' + sk + '/bai/' + e(a.id) }));
    }
    return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.t - a.t));
  }
  // Bài làm của các buổi thi thử: để đo, không phải bài luyện
  function ieltsMockIds(ielts) {
    const st = normalizeIelts(ielts), out = new Set();
    st.fullMocks.forEach(m => {
      [m.l, m.r, m.w1, m.w2].filter(Boolean).forEach(id => out.add(id));
      const sm = m.s ? st.sMocks.find(x => x.id === m.s) : null;
      (sm ? sm.ids : []).forEach(id => out.add(id));
    });
    return out;
  }
  function lessonRunState(ielts, lesson, exIds) {
    const st = normalizeIelts(ielts), id = lesson && lesson.id, r = (id && st.lessonRun[id]) || null, read = (id && st.readStrategies[id]) || '';
    const done = !!read && !(r && !r.done);
    const n = r ? Number(r.n) || 0 : 0, need = r ? Number(r.need) || 0 : 0, s = r ? Number(r.s) || 0 : 0, p = r && Array.isArray(r.p) ? r.p.length : 0;
    const works = lessonWork(st, lesson, r ? r.d : isDay(read) ? read : '9999-12-31', exIds || (r && r.x) || []);
    const seen = { have: Math.min(p, n), need: n, ok: n > 0 && p >= n }, time = { have: s, need, ok: need > 0 && s >= need };
    const graded = works.some(w => !w.few);   // bài bỏ trống quá nửa số câu thì vẫn hiện nhưng không tính là đã làm
    return { done, day: done ? String(read) : '', how: done ? (r && r.how) || 'tay' : '', again: !!read && !done, begun: !done && !!r && (p > 0 || s >= 10), seen, time, works, graded, read: done || (seen.ok && time.ok), ready: !done && seen.ok && time.ok && graded };
  }
  // Ghi bài đã học xong (how: 'web' do web tự tính, 'tay' do người học tự đánh dấu khi học trên giấy), hoặc bỏ dấu khi day rỗng
  function lessonMark(ielts, id, day, how) {
    const st = normalizeIelts(ielts);
    if (!id) return st;
    const read = Object.assign({}, st.readStrategies), run = Object.assign({}, st.lessonRun);
    if (isDay(day)) {
      read[id] = day;
      run[id] = Object.assign({ d: day, s: 0, p: [], n: 0, need: 0, x: [] }, run[id], { done: day, how: how === 'web' ? 'web' : 'tay' });
      return Object.assign({}, st, { readStrategies: read, lessonRun: run });
    }
    delete read[id];
    if (run[id]) { run[id] = Object.assign({}, run[id], { done: '' }); delete run[id].how; }
    // Việc lộ trình đã xong nhờ bài này cũng mở lại
    const roadmaps = st.roadmaps.map(r => (r.tasks.some(t => t.by && t.by.k === 'bai' && t.by.id === id)
      ? Object.assign({}, r, { tasks: r.tasks.map(t => { if (!(t.by && t.by.k === 'bai' && t.by.id === id)) return t; const y = Object.assign({}, t, { doneDay: '' }); delete y.by; return y; }) }) : r));
    return Object.assign({}, st, { readStrategies: read, lessonRun: run, roadmaps });
  }
  // Các bài vừa đủ điều kiện. ix: mục lục bài học { strategies, ws }
  function lessonsReady(ielts, ix) {
    const st = normalizeIelts(ielts), x = ix || {}, open = Object.keys(st.lessonRun).filter(id => !st.lessonRun[id].done);
    if (!open.length) return [];
    return [].concat(Array.isArray(x.strategies) ? x.strategies : [], Array.isArray(x.ws) ? x.ws : []).filter(l => l && open.includes(l.id) && lessonRunState(st, l).ready);
  }

  // ----- Việc của lộ trình sau thi thử: web tự đánh dấu khi có bài đã chấm làm bằng chứng -----
  function ieltsRoadmapKind(t) {
    const h = String((t && t.href) || '').split('?')[0];
    if (!t) return { k: '' };
    if (t.lrType) return { k: 'lr' };
    if (t.docFocus) return { k: 'doc' };
    if (t.replacesW) return { k: 'w' };
    const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    let m = h.match(/^#\/ielts\/(?:chien-thuat|writing\/bai-hoc|speaking\/bai-hoc)\/([^/]+)$/);
    if (m) return { k: 'bai', id: dec(m[1]) };
    m = h.match(/^#\/ielts\/so-loi\/([^/]+)$/);
    if (m) return { k: 'loi', id: dec(m[1]) };
    if (h === '#/ielts/on') return { k: 'on' };
    if (h === '#/ielts/phat-am') return { k: 'pron' };
    if (h === '#/ielts/speaking/thi-thu/lam') return { k: 'sm' };
    m = h.match(/^#\/ielts\/speaking\/lai\/([^/]+)$/);
    if (m) return { k: 's', redo: dec(m[1]) };
    m = String(t.href).match(/^#\/ielts\/speaking\/lam\?(?:.*&)?part=([123])/);
    return m ? { k: 's', part: Number(m[1]) } : { k: '' };
  }
  // Câu sai mà việc "Làm lại các câu đã sai" nhắm tới. Tuần 1 là câu sai của lần thi thử, tuần sau là câu sai mới từ các bài luyện
  // (chưa có câu sai mới thì lấy lại câu của lần thi thử). Câu đã ôn từ khi lộ trình bắt đầu, hoặc đã nhớ và chưa tới hạn hỏi lại, là xong.
  function ieltsRoadmapOnPool(ielts, rm, task, today) {
    const st = normalizeIelts(ielts), it = rm && (rm.items || []).find(x => x.id === (task && task.wid));
    if (!it || it.kind !== 'type') return [];
    const k = toDayKey(today === undefined ? dayKey() : today), base = rmBase(rm, it), fm = st.fullMocks.find(m => m.id === base.fmId) || {}, own = [fm.l, fm.r].filter(Boolean), since = base.since;
    const list = f => [].concat(...st.attempts.filter(a => a.skill === it.skill && f(a)).map(a => (a.wrong || []).filter(w => w.type === it.key).map(w => ({ id: ieltsReviewId(a.id, w.n), n: Number(w.n) }))));
    const mock = list(a => own.includes(a.id)), after = list(a => !own.includes(a.id) && Number(a.t) > since);
    const pool = Number(task.week) === 1 ? (mock.length ? mock : list(a => !own.includes(a.id) && Number(a.t) <= since && Number(a.t) > since - 28 * 86400000)) : after.length ? after : mock;
    return pool.map(x => { const r = st.review[x.id]; return Object.assign(x, { ok: !!(r && (r.day >= base.start || r.due > k)), right: !!(r && Number(r.last) >= 4) }); });
  }
  // Bài đã chấm ứng với một việc Viết, Nói của lộ trình, mới nhất đứng cuối. fromDay: chỉ lấy bài từ ngày đó
  function rmWorkList(st, rm, task, kind) {
    const since = Number(rm.since) || Number(rm.t) || 0, own = ieltsMockIds(st);
    if (kind.k === 'w') {
      const redo = /\/lai\//.test(String(task.href));
      return st.writing.filter(a => Number(a.t) > since && !own.has(a.id) && (redo || !a.redoOf) && ieltsRoadmapWritingMatch(task, a)).sort((a, b) => a.t - b.t);
    }
    if (kind.k === 's') return st.speaking.filter(a => Number(a.t) > since && !own.has(a.id) && (kind.redo ? String(a.redoOf || '') === kind.redo : !a.redoOf && Number(a.part) === kind.part)).sort((a, b) => a.t - b.t);
    if (kind.k === 'sm') return st.sMocks.filter(x => x.kind === 'mock' && Number(x.t) > since && !st.fullMocks.some(m => m.s === x.id)).sort((a, b) => a.t - b.t);
    return [];
  }
  // Bằng chứng của việc đã xong: ghi sẵn ở task.by, việc xong từ trước 23/12 thì dò theo ngày xong. Không có thì null (tự đánh dấu).
  function ieltsRoadmapBy(ielts, rm, task) {
    if (!task || !task.doneDay) return null;
    if (task.by) return task.by;
    const st = normalizeIelts(ielts), kd = ieltsRoadmapKind(task);
    if (kd.k === 'w' || kd.k === 's' || kd.k === 'sm') {
      const hit = rmWorkList(st, rm, task, kd).filter(a => a.day === task.doneDay).pop();
      return hit ? { k: kd.k, id: hit.id } : null;
    }
    if (kd.k === 'lr') {
      const it = (rm.items || []).find(x => x.id === task.wid) || {}, own = ieltsMockIds(st);
      const hit = st.attempts.filter(a => a.skill === it.skill && a.day === task.doneDay && !own.has(a.id) && Object.values(a.types || {}).includes(task.lrType)).pop();
      return hit ? { k: 'lr', id: hit.id } : null;
    }
    if (kd.k === 'doc') { const hit = st.rRuns.filter(r => r.focus === task.docFocus && r.day === task.doneDay).pop(); return hit ? { k: 'doc', id: hit.id } : null; }
    if (kd.k === 'loi') { const e = st.errPractice[kd.id]; return e && e.day >= task.doneDay ? { k: 'loi', id: kd.id } : null; }
    return null;
  }
  // Một việc chưa xong đã làm tới đâu: { k, have, need, unit, met, by }. ix: mục lục bài học { strategies, ws }
  function ieltsRoadmapTaskState(ielts, rm, task, ix, today) {
    const st = normalizeIelts(ielts), kd = ieltsRoadmapKind(task), k = toDayKey(today === undefined ? dayKey() : today);
    const out = { k: kd.k, id: kd.id || '', have: 0, need: 1, unit: 'bài', met: false, by: null };
    const hit = by => Object.assign(out, { have: out.need, met: true, by });
    if (kd.k === 'bai') {
      const x = ix || {}, l = [].concat(Array.isArray(x.strategies) ? x.strategies : [], Array.isArray(x.ws) ? x.ws : []).find(y => y && y.id === kd.id);
      const read = st.readStrategies[kd.id];
      out.lesson = lessonRunState(st, l || { id: kd.id });
      return isDay(read) && read >= rm.start ? hit({ k: 'bai', id: kd.id }) : out;
    }
    if (kd.k === 'loi') { const e = st.errPractice[kd.id]; out.need = 5; out.unit = 'câu'; return e && isDay(e.day) && e.day >= rm.start ? hit({ k: 'loi', id: kd.id }) : out; }
    if (kd.k === 'on') {
      const pool = ieltsRoadmapOnPool(st, rm, task, k);
      Object.assign(out, { need: pool.length, have: pool.filter(x => x.ok).length, unit: 'câu' });
      return pool.length && out.have >= out.need ? hit({ k: 'on', ok: pool.filter(x => x.right).length, n: pool.length }) : out;
    }
    if (kd.k === 'w' || kd.k === 's' || kd.k === 'sm') {
      // Mỗi bài làm chỉ tính cho một việc, và phải làm từ tuần của việc đó trở đi. Việc cùng một bài viết lại thì xong chung (rmSameRedo).
      const used = new Set(rm.tasks.filter(t => t !== task && t.doneDay && !rmSameRedo(t, task)).map(t => ieltsRoadmapBy(st, rm, t)).filter(b => b && b.k === kd.k).map(b => b.id));
      const start = addDays(rm.start, (Math.max(1, Number(task.week) || 1) - 1) * 7), from = isDay(task.open) && task.open < start ? task.open : start;
      const a = rmWorkList(st, rm, task, kd).find(x => !used.has(x.id) && x.day >= from);
      return a ? hit({ k: kd.k, id: a.id }) : out;
    }
    return out;
  }
  // Nút "Làm trên giấy" và "Bỏ" ở lộ trình. Việc đọc bài đi cùng dấu "đã học" của chính bài đó: chỉ bỏ dấu ở lộ trình
  // mà bài vẫn ghi đã học thì lần xét sau việc lại tự xong.
  function ieltsRoadmapHand(ielts, rmId, taskId, today) {
    const st = normalizeIelts(ielts), find = x => { const r = x.roadmaps.find(y => y.id === rmId); return r && r.tasks.find(y => y.id === taskId); };
    const t = find(st), kd = t ? ieltsRoadmapKind(t) : {}, k = toDayKey(today === undefined ? dayKey() : today);
    if (!t) return st;
    if (kd.k !== 'bai') return ieltsRoadmapToggle(st, rmId, taskId, k, { k: 'tay' });
    if (!t.doneDay) return ieltsRoadmapToggle(lessonMark(st, kd.id, k, 'tay'), rmId, taskId, k, { k: 'bai', id: kd.id });
    const out = lessonMark(st, kd.id, '');
    return find(out).doneDay ? ieltsRoadmapToggle(out, rmId, taskId, k) : out;
  }
  // Người học mở việc của tuần sau để làm trước
  function ieltsRoadmapOpen(ielts, rmId, taskId, today) {
    const st = normalizeIelts(ielts), k = toDayKey(today === undefined ? dayKey() : today);
    return Object.assign({}, st, { roadmaps: st.roadmaps.map(r => (r.id !== rmId ? r : Object.assign({}, r, { tasks: r.tasks.map(t => (t.id === taskId && !t.doneDay && !t.open ? Object.assign({}, t, { open: k }) : t)) }))) });
  }
  // Đánh dấu mọi việc tới hạn đã có bằng chứng. Việc Listening, Reading, luyện đọc và phát âm do lúc chấm xong bài báo (ieltsRoadmapLrTask, ieltsRoadmapFinish).
  function ieltsRoadmapSync(ielts, ix, today) {
    const k = toDayKey(today === undefined ? dayKey() : today), now = ieltsRoadmapNow(ielts, k), done = [];
    if (!now || !now.active) return { ielts, done };
    let ie = ielts;
    now.rm.tasks.filter(t => !t.doneDay && (t.week <= now.week || t.open)).forEach(t => {
      const rm = normalizeIelts(ie).roadmaps.find(r => r.id === now.rm.id), cur = rm && rm.tasks.find(x => x.id === t.id);
      if (!cur || cur.doneDay) return;
      const s = ieltsRoadmapTaskState(ie, rm, cur, ix, k);
      if (!s.met) return;
      ie = ieltsRoadmapToggle(ie, rm.id, t.id, k, s.by);
      done.push(t);
    });
    return { ielts: ie, done };
  }
  // Xong một lượt luyện không lưu lại từng bài (phát âm): đánh dấu việc tới hạn đầu tiên cùng loại
  function ieltsRoadmapFinish(ielts, k0, by, today) {
    const k = toDayKey(today === undefined ? dayKey() : today), now = ieltsRoadmapNow(ielts, k);
    const t = now && now.active ? now.due.find(x => ieltsRoadmapKind(x).k === k0) : null;
    return t ? { ielts: ieltsRoadmapToggle(ielts, now.rm.id, t.id, k, by), task: t } : null;
  }
  // Dòng "đã làm" của một việc đã xong: { how: 'web' | 'tay', text, href }
  function ieltsRoadmapDoneInfo(ielts, rm, task) {
    const st = normalizeIelts(ielts), by = ieltsRoadmapBy(st, rm, task), e = encodeURIComponent;
    const of = (ok, n, unit) => (n ? 'đúng ' + String(Math.round(ok * 10) / 10).replace('.', ',') + '/' + n + (unit || ' câu') : '');
    if (!by || by.k === 'tay') return { how: 'tay', text: '', href: '' };
    if (by.k === 'lr') {
      const a = st.attempts.find(x => x.id === by.id);
      if (!a) return { how: 'web', text: '', href: '' };
      const bad = new Set((a.wrong || []).map(w => Number(w.n))), qs = Object.keys(a.types || {}).filter(q => a.types[q] === task.lrType);
      return { how: 'web', text: of(qs.filter(q => !bad.has(Number(q))).length, qs.length, ' câu dạng này'), href: '#/ielts/bai/' + e(a.id) };
    }
    if (by.k === 'doc') { const r = st.rRuns.find(x => x.id === by.id); return r ? { how: 'web', text: of(Number(r.hunt.ok) || 0, Number(r.hunt.total) || 0), href: '#/ielts/doc/ket-qua/' + e(r.id) } : { how: 'web', text: '', href: '' }; }
    if (by.k === 'w' || by.k === 's') {
      const a = ieltsWSFind(st, by.k === 'w' ? 'writing' : 'speaking', by.id);
      return a ? { how: 'web', text: a.result ? 'band ' + ieltsBandText(a.result.band) : 'chờ chấm', href: '#/ielts/' + (by.k === 'w' ? 'writing' : 'speaking') + '/bai/' + e(a.id) } : { how: 'web', text: '', href: '' };
    }
    if (by.k === 'sm') return { how: 'web', text: '', href: '#/ielts/speaking/buoi/' + e(by.id) };
    if (by.k === 'bai') {
      const r = st.lessonRun[by.id];
      return { how: r && r.how === 'tay' ? 'tay' : 'web', text: '', href: String(task.href || '') };
    }
    if (by.k === 'loi') { const x = st.errPractice[by.id]; return { how: 'web', text: x && x.total ? of(x.ok, x.total) : x ? 'đúng ' + x.last + '%' : '', href: String(task.href || '') }; }
    return { how: 'web', text: of(Number(by.ok) || 0, Number(by.n) || 0), href: '' };
  }

  // ---------------- Kế hoạch hằng ngày & Bật/tắt track (đợt H, mục 5 & mục 7) ----------------
  // Không bao giờ khóa trang nào theo ngày: mọi trang luôn mở; ngày trong lộ trình chỉ quyết định việc gì được đưa vào kế hoạch hằng ngày.
  const DAILY_TRACKS = [
    { key: 'ielts', label: 'IELTS Academic', slot: 'Mỗi ngày một Part Listening hoặc một Passage Reading trong sách (chia đều kho luyện theo tuần), một bài Writing và một phần Speaking tới ngày thi', roadmapIds: ['ielts'] },
    { key: 'thesis', label: 'Khóa luận tốt nghiệp', slot: 'Phiên tập trung 50 phút (tới hạn nộp)', roadmapIds: ['thesis'] },
    { key: 'grammar', label: 'Ngữ pháp', slot: 'Chủ điểm ngữ pháp hằng ngày', roadmapIds: [] },
    { key: 'interview', label: 'Phòng phỏng vấn', slot: 'Đi làm · luôn sẵn sàng', roadmapIds: [] },
    { key: 'dsa', label: 'DSA nộp code', slot: 'Đi làm · luôn sẵn sàng', roadmapIds: [] },
    { key: 'kotlin', label: 'Xưởng Kotlin & Android', slot: 'Đi làm · bước riêng hằng ngày (1 bài/ngày)', roadmapIds: ['kotlin-android'] },
    { key: 'rn_quiz', label: 'Ôn React Native (trắc nghiệm)', slot: 'Đi làm · vào bước Ôn tập khi có mục đến hạn', roadmapIds: [] },
    { key: 'motorola', label: 'Ôn phỏng vấn Endava C++ vòng 2 (17/12–21/12)', slot: 'Đi làm · 5 ngày 17/12–21/12, luyện nói liên tục, đứng đầu kế hoạch ngày', roadmapIds: [] },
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
  // planV 7 (19/12/2026): đợt tập trung có bước ôn từ IT riêng (vocab_it), từ IELTS mới học lại khi kế hoạch chỉ dừng 'new-it'; ngày đã lưu tự tính lại, giữ tiến độ.
  // planV 8 (20/12/2026, khổ luyện): Nghe chép/nhại 30 câu mỗi ngày, có cả trong hai tuần khởi động (trừ ngày đợt phỏng vấn gác IELTS);
  // thêm bước Vá lỗi (1–2 vòng) mỗi ngày có kiểu lỗi đang lặp, tới hạn kiểm lại hay tái phát.
  // planV 9 (20/12/2026, khổ luyện Đọc/Viết/Nói): luyện đọc mỗi ngày (2 bài ngày không làm Passage sách), viết câu 6 câu,
  // viết lại và nói lại bài đã chấm theo góp ý, nói hằng ngày đủ Part 1–3; luyện đọc có cả trong hai tuần khởi động.
  // planV 10 (22/12/2026, học hết kho trước mốc sẵn sàng thi): ngữ pháp tách suất bài mới khỏi suất ôn và chạy từ hôm nay; thêm bước
  // Học bài (ielts_bai: chiến thuật Nghe/Đọc, bài Viết/Nói, phát âm, sổ lỗi). Phần mỗi ngày tính từ kho còn lại (coverShare).
  const PLAN_V = 10;
  const PLAN_KEEP_V = 9;   // từ bản này, soạn lại trong ngày giữ chỉ tiêu của bước đã bắt đầu, kể cả khi vừa lên bản kế hoạch mới
  const ON_TAP_CAP = 6;
  // Số mục ôn IELTS mỗi ngày: ít nhất 8, tồn nhiều thì một phần năm số tồn, tối đa 15
  const ieltsReviewTarget = due => Math.min(Math.max(0, due), Math.max(8, Math.min(15, Math.ceil(due / 5))));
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
  // Danh sách chủ điểm ngữ pháp cần ôn kế tiếp: bỏ qua những chủ điểm đã luyện hôm nay (last === today).
  function nextGrammarDueList(topics, grammarMap, studyPlan, today) {
    const k = today || dayKey();
    return grammarDueList(topics, grammarMap, studyPlan, k).filter(item => !(item && item.state && item.state.last === k));
  }
  // Hàng ngữ pháp tách làm hai: chủ điểm chưa học lần nào (fresh) và chủ điểm đã học tới hạn ôn (review). Trước 22/12 hai loại chung
  // một hàng với một suất mỗi ngày, nên càng học nhiều thì bài ôn càng chiếm hết chỗ của bài mới.
  // fresh: chủ điểm được ưu tiên vì lỗi gần đây đứng trước, rồi theo cấp từ dễ tới khó, rồi theo thứ tự trong sách.
  function grammarQueue(topics, grammarMap, studyPlan, today) {
    const k = today || dayKey();
    const list = (Array.isArray(topics) ? topics : []).filter(t => t && t.id);
    const prio = new Map();
    ((studyPlan && Array.isArray(studyPlan.grammarPriority)) ? studyPlan.grammarPriority : []).forEach((p, i) => { if (p && p.id && !prio.has(p.id)) prio.set(p.id, i); });
    const st = t => grammarEntry(t, grammarMap, k);
    const CEFR_ORDER = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
    const rank = t => CEFR_ORDER[t.lv && t.lv.cefr] || 4.5;   // bài chưa có nhãn cấp xếp giữa B2 và C1
    const fresh = list.map((topic, i) => ({ topic, state: st(topic), i }))
      .filter(x => !(Number(x.state.n) > 0))
      .sort((a, b) => (prio.has(a.topic.id) ? prio.get(a.topic.id) : 1e6) - (prio.has(b.topic.id) ? prio.get(b.topic.id) : 1e6) || rank(a.topic) - rank(b.topic) || a.i - b.i)
      .map(x => ({ topic: x.topic, state: x.state, priority: prio.has(x.topic.id) }));
    const review = nextGrammarDueList(list, grammarMap, studyPlan, k).filter(x => Number(x.state.n) > 0);
    const today0 = list.map(st).filter(x => Number(x.n) > 0 && x.last === k);
    const newToday = today0.filter(x => x.first === k).length;
    return { fresh, review, newToday, reviewedToday: today0.length - newToday, total: list.length };
  }
  // Gắn cấp CEFR của bài học (mục lục: topics { chủ điểm: bài }, lessons[].level) vào chủ điểm để grammarQueue xếp thứ tự
  function grammarTagLevels(topics, index) {
    const ix = index || {}, by = {};
    (Array.isArray(ix.lessons) ? ix.lessons : []).forEach(l => { if (l && l.level && l.level.cefr) by[l.id] = l.level; });
    (Array.isArray(topics) ? topics : []).forEach(t => { const lv = t && ix.topics && by[ix.topics[t.id]]; if (lv) t.lv = lv; });
    return topics;
  }
  // newN: số chủ điểm mới kế hoạch giao hôm nay. Chưa đủ thì ra bài mới trước, đủ rồi thì ra bài ôn, hết bài ôn thì cho học thêm bài mới.
  // Không truyền newN thì theo hàng chung như trước.
  function nextGrammarTopic(topics, grammarMap, studyPlan, today, newN) {
    if (newN === undefined || newN === null) {
      const list = nextGrammarDueList(topics, grammarMap, studyPlan, today);
      return list.length ? list[0].topic : null;
    }
    const q = grammarQueue(topics, grammarMap, studyPlan, today);
    const it = (q.newToday < Number(newN) && q.fresh[0]) || q.review[0] || q.fresh[0] || null;
    return it ? it.topic : null;
  }
  // Số chủ điểm mới trong bước Ngữ pháp của kế hoạch hôm nay (chưa có kế hoạch thì 1)
  function grammarNewToday(state, today) {
    const d = state && state.days && state.days[today || dayKey()];
    const q = d && Array.isArray(d.quests) ? d.quests.find(x => x && x.kind === 'grammar') : null;
    return q && q.newN !== undefined ? Math.max(0, Number(q.newN) || 0) : 1;
  }
  // Tính route đích cho các đường dẫn "việc tiếp theo" lúc người dùng bấm.
  function resolveNextRoute(route, ctx) {
    const r = String(route || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)[0] || '';
    const c = ctx || {};
    const state = c.state || {};
    const k = c.today || dayKey();
    if (r === 'ngu-phap' || r === 'grammar') {
      const topics = Array.isArray(c.grammarTopics) ? c.grammarTopics : [];
      const next = nextGrammarTopic(topics, state.grammar || {}, state.studyPlan || c.studyPlan, k, grammarNewToday(state, k));
      return next && next.id ? '#/ngu-phap/' + encodeURIComponent(next.id) : '#/ngu-phap';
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
    if (step.kind === 'ielts_w') {
      const ws = ieltsWSStats(state.ielts, 'writing');
      const t = ieltsNextWritingTask(state.ielts);
      return 'Gợi ý: ' + IELTS_W_TASKS[t].label + ', ' + IELTS_W_TASKS[t].minutes + ' phút, tối thiểu ' + IELTS_W_TASKS[t].minWords + ' chữ · ' +
        (ws.band === null ? 'chưa có band Writing' : 'band gần nhất ' + ieltsBandText(ws.band) + ', đích ' + ieltsBandText(IELTS_TARGET.writing));
    }
    if (step.kind === 'ielts_nghe') {
      const ns = ieltsNgheStats(state.ielts, k);
      return ns.segs
        ? 'Có ' + ns.clips + ' bài nghe đã chia ' + ns.segs + ' câu. Nghe từng câu rồi gõ lại, web so từng từ; hoặc nhại theo để luyện âm và ngữ điệu' + (ns.dictAvg !== null ? ' · nghe chép gần đây đúng ' + ns.dictAvg + '%' : '')
        : 'Chưa có bài nào được chia câu. Mở trang này, chọn một file nghe rồi bấm "Chia câu" (chỉ làm một lần cho mỗi bài), xong là nghe chép được';
    }
    if (step.kind === 'ielts_s') {
      const ws = ieltsWSStats(state.ielts, 'speaking');
      const bandTxt = ws.band === null ? 'chưa có band Speaking' : 'band gần nhất ' + ieltsBandText(ws.band) + ', đích ' + ieltsBandText(IELTS_TARGET.speaking);
      if (step.suggestedKind === 'daily') return 'Part 1 (4 câu) rồi Part 2 cùng chủ đề. AI nghe bản ghi, chỉ ra tối đa 3 lỗi phải sửa và 1 câu nâng cấp · ' + bandTxt;
      if (step.suggestedKind === 'daily3') return 'Part 1, Part 2 rồi Part 3 cùng chủ đề. AI chỉ ra tối đa 3 lỗi phải sửa mỗi Part · ' + bandTxt;
      if (step.suggestedKind === 'mock') return 'Mỗi tuần một lần: Part 1, 2, 3 liền một mạch, giám khảo đọc câu hỏi, AI chấm cả buổi theo 4 tiêu chí · ' + bandTxt;
      const p = ieltsNextSpeakingPart(state.ielts);
      return 'Gợi ý: ' + IELTS_S_PARTS[p].label + ' (' + IELTS_S_PARTS[p].desc + ') · ' + bandTxt;
    }
    if (step.kind === 'ielts_doc') {
      const rs = ieltsRStats(state.ielts, k);
      return 'Đọc lướt bài học thuật AI soạn mới có bấm giờ, trả lời 4 câu ý chính, rồi làm từng câu hỏi và bấm đúng câu chứng cứ trong bài' +
        (rs.runs ? ' · gần đây ' + (rs.wpm ? rs.wpm + ' từ/phút, ' : '') + 'bấm đúng chỗ ' + rs.locPct + '%' : '');
    }
    if (step.kind === 'ielts_tt') {
      const fm = ieltsFMOpen(state.ielts, k);
      const res = fm ? ieltsFMResult(state.ielts, fm) : null;
      return (res ? 'Đã xong ' + res.parts + '/4 kỹ năng. ' : '') + 'Làm như ngày thi: Listening rồi Reading (đề Cambridge cả đề, có bấm giờ), Writing Task 1 + Task 2, Speaking Part 1–3 với giám khảo AI. Thi liền một buổi hoặc thi riêng từng kỹ năng, xong trong 7 ngày là được tính.';
    }
    if ((step.kind === 'ielts' || step.id === 'ielts') && (step.unit === 'Part' || step.unit === 'Passage')) {
      const sk = IELTS_SKILLS[step.suggestedKind] ? step.suggestedKind : 'listening';
      const q = ieltsLRNext(state.ielts, sk);
      const open = ieltsLROpenName(state.ielts);
      if (open) return 'Đang làm dở: ' + open + ', bấm vào là làm tiếp · ' + ieltsLRDoseText(ieltsLRDose(state.ielts, set, k));
      return (q ? 'Tiếp theo: ' + q.label + ', ' + (q.src === 'tu-soan' ? 'làm xong có chữa từng câu' : sk === 'reading' ? '20 phút làm, 10 phút soát câu sai trong bài' : 'nghe một lần như thi thật, rồi 10 phút nghe lại chỗ sai, dò audioscript cuối sách') + ' · ' : '') +
        ieltsLRDoseText(ieltsLRDose(state.ielts, set, k));
    }
    if (step.kind === 'ielts' || step.id === 'ielts') {
      const sk = IELTS_SKILLS[step.suggestedKind] ? step.suggestedKind : ieltsNextSkill(state.ielts);
      const st = ieltsStats(state.ielts);
      const bn = ieltsBandNow(state.ielts, sk), b = bn.band;
      const left = diffDays(k, ieltsExamDate(set, c));
      const why = st.latest[sk]
        ? (b === null ? (bn.low ? 'lần thi gần nhất dưới 5.0' : 'chưa làm trọn đề nào') : 'lần trước ' + ieltsBandText(b) + ', đích ' + ieltsBandText(IELTS_TARGET[sk]))
        : 'chưa có điểm ' + IELTS_SKILLS[sk].label;
      return 'Gợi ý: ' + IELTS_SKILLS[sk].label + ' (' + why + ') · đề Cambridge, ' + IELTS_SKILLS[sk].minutes + ' phút' + (left >= 0 ? ' · còn ' + left + ' ngày tới thi IELTS' : '');
    }

    if (step.kind === 'ielts_bai') {
      const lq = lessonMix(c.lessonQueue);
      if (!lq.length) return Number(step.progress) > 0 || step.done ? 'Đã học hết bài trong kho' : String(step.detail || '');
      const share = coverShare(lq.length, k, coverBy('bai', set, k), COVER_RULES.bai.max);
      const next = lq[0];
      return 'Tiếp theo: ' + next.title + (Number(next.min) > 0 ? ' (khoảng ' + Math.round(next.min) + ' phút)' : '') +
        ' · còn ' + lq.length + ' bài, theo lịch này học hết khoảng ' + viDay(share.finish);
    }
    if ((step.kind === 'grammar' || step.id === 'grammar') && step.newN !== undefined && Array.isArray(c.grammarTopics) && c.grammarTopics.length) {
      const q = grammarQueue(c.grammarTopics, state.grammar || {}, sp, k);
      const parts = [];
      const newLeft = Math.max(0, Number(step.newN) - q.newToday);
      if (newLeft && q.fresh[0]) parts.push('Bài mới: ' + q.fresh[0].topic.title);
      if (q.review[0] && !step.done) parts.push((newLeft ? 'rồi ôn: ' : 'Ôn: ') + q.review[0].topic.title);
      const left = q.fresh.length;
      if (left) parts.push('còn ' + left + ' chủ điểm chưa học, theo lịch này học hết khoảng ' + viDay(coverShare(left, k, coverBy('grammar', set, k), COVER_RULES.grammar.max).finish));
      else parts.push('đã học hết ' + q.total + ' chủ điểm, từ giờ chỉ ôn tới hạn');
      return parts.join(' · ');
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
        const rv = hasTopics ? nextItems.filter(grammarIsReview).length : dueCount;
        let detail = (rv ? rv + ' chủ điểm cần ôn' : 'Chủ điểm chưa luyện lần nào') + ' · duy trì 1 chủ điểm/ngày';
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

    if (step.kind === 'on_tap_ie') {
      const n = planReviewCounts(c, k).ielts;
      return n ? 'Còn ' + n + ' mục tới hạn: câu sai Nghe và Đọc, câu viết, câu phát âm, bài học làm chưa tốt. Đúng thì lên hộp, sai thì mai hỏi lại' : 'Đã ôn hết các mục IELTS tới hạn';
    }
    if (step.kind === 'on_tap' || step.id === 'on_tap') {
      const parts = planReviewParts(Object.assign({}, planReviewCounts(c, k), { ielts: 0 }));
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
  // Màn chọn game để ôn từ cũ: bước ôn của kế hoạch ngày và nút "Ôn ngay" đều mở màn này.
  const REVIEW_PICK_HREF = '#/tu-vung/on';
  // Tự đổi href cố định của kế hoạch planV 2 đã lưu trước đợt L sang route động "việc tiếp theo", giữ nguyên tiến độ.
  // 22/12: bước ôn từ đã lưu với link vào thẳng Lật thẻ thì đổi sang màn chọn game.
  function migrateDayPlanRoutes(day) {
    if (!day || !Array.isArray(day.quests)) return { day, changed: false };
    let changed = false;
    const quests = day.quests.map(q => {
      if (!q || typeof q !== 'object') return q;
      let wantHref = null;
      if (q.kind === 'grammar' || q.id === 'grammar') {
        wantHref = '#/ngu-phap/tiep-theo';
      } else if (q.id === 'kotlin' || q.kind === 'kotlin') {
        wantHref = '#/kotlin/tiep-theo';
      } else if ((q.id === 'review' || q.id === 'review-it') && /^#\/tu-vung\/lat-the(\?|$)/.test(String(q.href || ''))) {
        wantHref = q.href.replace('#/tu-vung/lat-the', REVIEW_PICK_HREF);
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
  // Số mục Ôn tập đang chờ ở Phỏng vấn, DSA, Kotlin, IELTS, React Native (từ vựng và ngữ pháp đã có bước riêng). Mục vừa làm hôm nay không tính.
  function planReviewCounts(ctx, today) {
    const c = ctx || {};
    const k = today || c.today || dayKey();
    const state = c.state || {};
    const set = c.settings || {};
    const en = normalizeEnabledTracks(set.enabledTracks !== undefined ? set.enabledTracks : c.enabledTracks);
    const concepts = state.concepts || {};
    const dsaMap = state.dsa || {};
    // Đang tập trung ôn phỏng vấn: bước Ôn tập bỏ qua các mục trong focus.onTapSkip ('kotlin', 'rn', 'interview', 'ielts', 'flows')
    const fc = en.motorola !== false ? planFocus(c.motorolaPlan, k) : null;
    const skip = x => !!(fc && fc.onTapSkip.includes(x));
    const interview = (en.interview === false || skip('interview')) ? 0 : Object.keys(concepts).filter(id => ivCountsAsReview(concepts[id], k)).length;
    const dsa = en.dsa === false ? 0 : Object.keys(dsaMap).filter(id => dsaCountsAsReview(dsaMap[id], k)).length;
    const kotlin = (en.kotlin === false || skip('kotlin')) ? 0 : kotlinReviewList(state.kotlinLab, {}, k).filter(x => !(x.srs && x.srs.day === k)).length;
    const rn = (en.rn_quiz === false || skip('rn')) ? 0 : rnQuizDueCount(state.rnQuiz, k);
    const flows = ((set.enabledTracks && set.enabledTracks.flows === false) || skip('flows')) ? 0 : flowDueCount(state.flows, k);
    const cppAlgo = en.dsa === false ? 0 : cppAlgoReviewList(state.cppAlgoLab, {}, k).filter(x => !(x.srs && x.srs.day === k)).length;
    const ielts = (en.ielts === false || skip('ielts')) ? 0 : ieltsReviewList(state.ielts, k).length + ieltsWSReviewList(state.ielts, k).length + ieltsSentReviewList(state.ielts, k).length + ieltsNgheReviewList(state.ielts, k).length + ieltsPronReviewList(state.ielts, null, k).length + ieltsRReviewList(state.ielts, k).length + ieltsOwnReviewList(state.ielts, k).length + skillLessonDue(state.ielts, k).length;   // bài học kỹ năng tới hạn, câu sai L/R, bài W/S cần làm lại, câu nghe chép sai, câu phát âm, câu đọc, chưa ôn hôm nay
    return { interview, dsa, kotlin, rn, flows, cppAlgo, ielts, total: interview + dsa + kotlin + rn + flows + cppAlgo + ielts };
  }
  function planReviewParts(rc) {
    const r = rc || {};
    return [['IELTS', r.ielts], ['Phỏng vấn', r.interview], ['DSA', r.dsa], ['Thuật toán C++', r.cppAlgo], ['Kotlin', r.kotlin], ['React Native', r.rn], ['Luồng dự án', r.flows]]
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

  // ---------------- Số từ mới mỗi ngày: tính ngược từ kho, trong sức học ----------------
  // 22/12, người học: "từ vựng học 1 ngày có 11 từ mới có đủ không vậy?". Trước đây chỉ tính theo sức (phút ÷ công mỗi từ).
  // Giờ có hai số: cần (từ chưa biết còn lại ÷ số ngày tới mốc sẵn sàng) và sức (phút ÷ công mỗi từ); lấy số lớn hơn,
  // chặn bởi mức tối đa trong Cài đặt và thời gian còn lại sau khi ôn.
  // Căn cứ phần công ôn: Anki Manual (học đều 20 thẻ mới/ngày ≈ 200 lượt ôn/ngày, ôn dồn thì giảm thẻ mới),
  // Nakata & Webb 2016 (giãn cách quyết định, không phải cỡ lô), Nation 1980 (học lần đầu nhanh, tốn công ở phần ôn).
  const VOCAB_MIN_DEFAULT = 30;
  const NEW_WORD_MIN = 1.6;        // xem thẻ, đoán nghĩa, khoảng 3 câu luyện trộn
  const REVIEWS_PER_MIN = 6;       // khoảng 10 giây mỗi lượt lật thẻ
  const BOX1_WORD_MIN = 0.45;      // một từ hộp 1 hỏi tới khi đạt: khoảng 2 câu
  const BOX1_DAY = 80;             // hộp 1 mỗi ngày: hết sạch nếu tối đa 80 từ (khoảng 36 phút), dồn nhiều hơn thì làm ít nhất hai phần ba
  const KNOWN_CHECK_CAP = 30;      // mỗi ngày kiểm lại tối đa 30 từ "Đã biết rồi"
  const RECALL_DAYS = 14, RECALL_MIN_N = 30, RECALL_DEFAULT = 0.8;
  const RECALL_PRIOR_N = 40;       // cộng 40 lượt giả định nhớ 80% để một ngày xấu không kéo số từ mới xuống nửa
  const RECALL_DAY_MAX = 40;       // một ngày nặng tối đa bằng 40 lượt (21/12 ôn dồn 176 lượt, tỉ lệ rớt 81% → 62%)
  const RECALL_LATE = 3;           // quá hạn hơn 3 ngày: quên là do nghỉ ôn, đếm riêng (ln, lok), không tính vào tỉ lệ nhớ
  // 60 ngày cuối trước mốc sẵn sàng chỉ ôn, không học từ mới. Đo bằng mô phỏng thang ôn này với tỉ lệ nhớ 70%: 90% số từ lên hộp 5
  // trong 51 ngày. Nghỉ 90 ngày thì tỉ lệ từ ở hộp 4–5 ngày 30/09 chỉ hơn 1–2 điểm mà mỗi ngày phải học thêm 3 từ, ôn thêm 10 phút.
  const VOCAB_REST_DAYS = 60;
  const VOCAB_MIN_MAX = 120;       // kế hoạch không bao giờ giao quá số phút từ vựng này một ngày
  // Từ đến hạn dồn lại: mỗi ngày dọn thêm một phần ba chỗ dồn, hết từ mới rồi thì dọn hết (trong trần 120 phút). Giả lập nhớ 70% tới 30/09/2027:
  // không dọn thêm thì tồn lên 1.107 từ (tháng 7); dọn một phần ba thì cao nhất khoảng 300, tháng nặng nhất thêm chừng 20 phút/ngày.
  const VOCAB_CATCH_UP = 3, VOCAB_CATCH_UP_REST = 1;
  const VOCAB_UNK_FROM = '2026-12-20';   // từ ngày này mới có lướt biết / chưa biết trước khi học; trước đó đánh dấu hàng loạt từ dễ
  const VOCAB_UNK_PRIOR = 0.6, VOCAB_UNK_PRIOR_N = 40, VOCAB_UNK_DAYS = 45;
  function addRecallTally(tally, ok, late) {
    const t = tally && typeof tally === 'object' ? tally : {};
    const out = { n: Number(t.n) || 0, ok: Number(t.ok) || 0 };
    if (t.ln || late) { out.ln = (Number(t.ln) || 0) + (late ? 1 : 0); out.lok = (Number(t.lok) || 0) + (late && ok ? 1 : 0); }
    if (!late) { out.n++; out.ok += ok ? 1 : 0; }
    return out;
  }
  function reviewIsLate(w, today) {
    return !!(w && isDay(w.due) && diffDays(w.due, today || dayKey()) > RECALL_LATE);
  }
  // Tỉ lệ nhớ đúng của từ đang học: 14 ngày gần nhất (đủ 30 lượt) → cả sổ từ (đủ 30 lượt) → tạm 0,8. Không tính lượt kiểm từ đã biết.
  function recallRate(state, vocab, today) {
    const k = today || dayKey();
    const days = (state && state.days) || {};
    const mix = (ok, n) => Math.min(1, (ok + RECALL_DEFAULT * RECALL_PRIOR_N) / (n + RECALL_PRIOR_N));
    let n = 0, wn = 0, wok = 0;
    for (let i = 0; i < RECALL_DAYS; i++) {
      const d = days[addDays(k, -i)];
      const rv = d && d.rv;
      const dn = Math.max(0, Number(rv && rv.n) || 0);
      if (!dn) continue;
      const w = Math.min(dn, RECALL_DAY_MAX);
      n += dn; wn += w; wok += w * Math.min(1, Math.max(0, Number(rv.ok) || 0) / dn);
    }
    if (n >= RECALL_MIN_N) return { p: mix(wok, wn), n, src: 'days' };
    let vn = 0, vok = 0;
    (Array.isArray(vocab) ? vocab : []).forEach(w => {
      if (!w || isNewWord(w) || isKnownWord(w)) return;
      vn += Math.max(0, Number(w.n) || 0);
      vok += Math.max(0, Number(w.ok) || 0);
    });
    if (vn >= RECALL_MIN_N) return { p: mix(vok, vn), n: vn, src: 'vocab' };
    return { p: RECALL_DEFAULT, n: n + vn, src: 'default' };
  }
  // Công ôn một từ từ lúc vào hộp 1 tới khi qua hộp 5. Sai ở hộp nào cũng về hộp 1, nhưng từ 22/12 hộp 1 hỏi tới khi đạt trong
  // ngày rồi lên hộp 2, nên chỉ cần đúng 4 lần liên tiếp (hộp 2 → 5): ghé hộp 1 trung bình 1/p⁴ lần.
  function vocabReviewCost(p) {
    const q = clampNum(Number(p) || 0, 0.5, 0.97);
    const p4 = Math.pow(q, 4);
    const box1 = 1 / p4, reviews = (1 - p4) / ((1 - q) * p4);
    return { box1, reviews, total: box1 + reviews, minutes: box1 * BOX1_WORD_MIN + reviews / REVIEWS_PER_MIN };
  }
  function expectedReviews(p) { return vocabReviewCost(p).total; }
  function vocabBudgetPlan(o) {
    const opt = o || {};
    const minutes = clampNum(Math.round(Number(opt.minutes) || VOCAB_MIN_DEFAULT), 10, 120);
    const cap = clampNum(Math.round(Number(opt.cap) || 10), 1, 50);
    const rawP = opt.recall == null || !Number.isFinite(Number(opt.recall)) ? RECALL_DEFAULT : Number(opt.recall);
    const p = clampNum(rawP, 0.5, 0.97);
    const cost = vocabReviewCost(p), expReviews = cost.total;
    const perWordMin = NEW_WORD_MIN + cost.minutes;
    const steady = Math.max(1, Math.round(minutes / perWordMin));
    const need = Math.max(0, Math.ceil(Number(opt.need) || 0));   // số từ học mỗi ngày để kịp mốc thi; 0 = chưa biết
    const learnDue = Math.max(0, Math.round(Number(opt.learnDue) || 0));
    const box1Due = clampNum(Math.round(Number(opt.box1Due) || 0), 0, learnDue);
    const knownDue = Math.max(0, Math.round(Number(opt.knownDue) || 0));
    const minOf = (b, r) => b * BOX1_WORD_MIN + r / REVIEWS_PER_MIN;
    const box1Want = vocabBox1Target(box1Due), restDue = learnDue - box1Due;
    // Kịp mốc thi là việc chính: biết số cần thì giao đủ số đó (trần là "tối đa từ mới" trong Cài đặt), số phút tính theo nhịp ấy
    // nên có thể hơn số phút đã đặt; màn hình ghi rõ. Chỉ dừng từ mới khi ôn đã dồn quá ba ngày sức học.
    // Chưa đếm được kho (lần mở web đầu tiên): giữ chỗ như cách tính trước 22/12, coi từ hộp 1 cũng ôn nhanh như từ khác.
    const planBase = Math.min(Math.max(VOCAB_MIN_MAX, minutes), Math.max(minutes, Math.ceil(Math.min(need, cap) * perWordMin)));
    const flooded = minOf(box1Due, restDue) > 3 * planBase;
    const keep = flooded ? 0 : need ? Math.min(need, cap) : Math.min(steady, cap, Math.floor(Math.max(0, minutes - learnDue / REVIEWS_PER_MIN) / NEW_WORD_MIN + 1e-9));
    const revMax = planBase - keep * NEW_WORD_MIN;
    // Thiếu giờ thì hộp 1 dùng tối đa hai phần ba thời gian ôn, để hộp 2–5 không bị bỏ rồi rớt ngược về hộp 1
    const box1First = Math.min(box1Want, Math.floor((revMax - Math.min(restDue / REVIEWS_PER_MIN, revMax / 3)) / BOX1_WORD_MIN + 1e-9));
    const restBase = Math.min(restDue, Math.max(0, Math.floor((revMax - box1First * BOX1_WORD_MIN) * REVIEWS_PER_MIN + 1e-9)));
    // Ôn hộp 2–5 xong mà còn thời gian thì dọn thêm hộp 1, không để dành sang mai
    const box1Base = Math.min(box1Due, box1First + Math.max(0, Math.floor((revMax - minOf(box1First, restBase)) / BOX1_WORD_MIN + 1e-9)));
    // Còn dồn thì dọn thêm ngoài số phút trên, không lấn chỗ của từ mới. Chỉ khi đã đếm được kho từ.
    const catchPart = opt.left === 0 ? VOCAB_CATCH_UP_REST : VOCAB_CATCH_UP;
    const catch1 = Math.ceil((box1Due - box1Base) / catchPart), catch2 = Math.ceil((restDue - restBase) / catchPart), catchMin = minOf(catch1, catch2);
    const catchFit = opt.left == null || !catchMin ? 0 : Math.min(1, Math.max(0, VOCAB_MIN_MAX - planBase) / catchMin);   // chạm trần thì hai phần cùng bớt theo tỉ lệ
    const box1Target = box1Base + Math.floor(catch1 * catchFit), restTarget = restBase + Math.floor(catch2 * catchFit);
    const catchUp = box1Target - box1Base + restTarget - restBase;
    const planMinutes = Math.ceil(planBase + minOf(box1Target - box1Base, restTarget - restBase) - 1e-9);
    const reviewTarget = box1Target + restTarget;
    const knownTarget = Math.min(knownDue, KNOWN_CHECK_CAP);              // không tính vào thời gian, không chặn từ mới
    const reviewMinutes = minOf(box1Target, restTarget);
    const roomWords = Math.max(keep, Math.floor((planBase - minOf(box1Base, restBase)) / NEW_WORD_MIN + 1e-9), 0);
    const want = Math.max(steady, need);
    const pending = opt.pending == null ? null : Math.max(0, Math.round(Number(opt.pending) || 0));
    const empty = opt.left === 0 && pending === 0;
    const newTarget = empty ? 0 : Math.max(0, Math.min(want, cap, roomWords));
    let limitedBy = need > steady ? 'need' : 'steady';
    if (empty) limitedBy = 'done';                                       // đã học hết kho, không còn từ nào chờ
    else if (newTarget === 0) limitedBy = 'full';
    else if (roomWords < Math.min(want, cap)) limitedBy = 'room';
    else if (cap < want) limitedBy = 'cap';
    const weeksToFinish = pending ? Math.ceil(pending / Math.min(want, cap) / 7) : 0;
    const needMinutes = need ? Math.ceil(need * perWordMin) : 0;          // số phút mỗi ngày để giữ được nhịp "cần" về lâu dài
    return { minutes, planMinutes, cap, p, expReviews, perWordMin, steady, need, needMinutes, learnDue, box1Due, box1Target, knownDue, reviewTarget, restLeft: restDue - restTarget, restCatch: restTarget - restBase, catchUp, knownTarget, reviewMinutes, newTarget, limitedBy, pending, weeksToFinish };
  }
  function vocabPlanFor(ctx, today) {
    const c = ctx || {};
    const k = today || c.today || dayKey();
    const set = c.settings || {};
    const pick = (key, def) => (set[key] !== undefined ? set[key] : (c[key] !== undefined ? c[key] : def));
    const vocab = Array.isArray(c.vocab) ? c.vocab : null;
    const split = vocab ? dueSplit(vocab, k) : { learn: Math.max(0, Math.round(Number(c.dueCount) || 0)), known: 0 };
    const rec = recallRate(c.state || {}, vocab, k);
    // Ảnh chụp kho từ do trang Từ vựng ghi lại (S.vocabKho); chỉ dùng cho từ IELTS, kế hoạch riêng của từ IT không có.
    const kho = c.state && c.state.vocabKho;
    const onlyTech = vocab && vocab.length && vocab.every(isTechWord);
    const pace = kho && !onlyTech ? vocabPace(kho, k, { ready: ieltsReadyDate(set) }) : null;
    const vb = vocabBudgetPlan({
      minutes: pick('vocabMinutes', VOCAB_MIN_DEFAULT),
      cap: pick('dailyNewWords', 10),
      recall: rec.p,
      need: pace ? pace.need : 0,
      left: pace ? pace.left : null,
      learnDue: split.learn,
      box1Due: vocab ? vocab.filter(w => vocabInBox1(w) && isDue(w, k)).length : 0,
      knownDue: split.known,
      pending: vocab ? vocab.filter(isPendingNewWord).length : null,
    });
    return Object.assign(vb, { recallSrc: rec.src, recallN: rec.n, pace });
  }
  const fmtNum = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fmtDay = d => (isDay(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
  function newWordsDetail(vb) {
    const pct = Math.round(vb.p * 100);
    if (vb.pace && vb.pace.need) {
      const pc = vb.pace;
      let d = 'Kho còn ' + fmtNum(pc.left) + ' từ và cụm, ước ' + fmtNum(pc.learnLeft) + ' từ bạn chưa biết · học hết trước ' + fmtDay(pc.last) + ' cần ' + pc.need + ' từ/ngày';
      if (vb.newTarget < pc.need) d += vb.limitedBy === 'cap' ? ' · Cài đặt đang chặn ở ' + vb.cap + ' từ/ngày' : ' · hôm nay ôn chiếm ' + Math.round(vb.reviewMinutes) + ' phút nên còn chỗ cho ' + vb.newTarget + ' từ';
      else if (vb.newTarget > pc.need) d += ' · hôm nay còn sức nên học ' + vb.newTarget;
      if (vb.planMinutes > vb.minutes) d += ' · cả ôn khoảng ' + vb.planMinutes + ' phút, hơn mức ' + vb.minutes + ' phút trong Cài đặt để kịp mốc';
      return d + ' · nhớ đúng ' + pct + '%';
    }
    let d = (vb.recallSrc === 'default' ? 'Chưa đủ lượt ôn để đo, tạm tính nhớ đúng ' + pct + '%' : 'Nhớ đúng ' + pct + '%')
      + ' → mỗi từ cần khoảng ' + Math.round(vb.expReviews) + ' lượt ôn · ' + vb.minutes + ' phút đủ cho ' + vb.steady + ' từ/ngày';
    if (vb.limitedBy === 'cap') d += ' (tối đa ' + vb.cap + ' theo Cài đặt)';
    if (vb.limitedBy === 'room') d += ' · hôm nay ôn chiếm ' + Math.round(vb.reviewMinutes) + ' phút nên còn chỗ cho ' + vb.newTarget + ' từ';
    if (vb.pending) d += ' · ' + vb.pending + ' từ chờ học, hết trong khoảng ' + vb.weeksToFinish + ' tuần';
    return d;
  }

  // ---------------- Chia lịch học hết kho (22/12/2026) ----------------
  // Mỗi loại kiến thức có hạn xong riêng, lùi từ mốc sẵn sàng thi (30/09/2027): lý thuyết xong trước để còn thời gian dùng vào đề,
  // tháng cuối chỉ ôn và thi thử. Phần mỗi ngày = phần còn lại ÷ số ngày còn lại, nên kho có thêm bài hay bỏ lỡ ngày nào thì
  // phần mỗi ngày tự tăng. Chạm trần một ngày (max) thì ngày xong lùi lại và báo trễ, không lặng lẽ bỏ bớt bài.
  const COVER_EPOCH = '2026-12-22';
  const COVER_RULES = {
    bai: { label: 'Bài học', unit: 'bài', back: 7, max: 3 },            // tới 28/02/2027
    grammar: { label: 'Ngữ pháp', unit: 'chủ điểm', back: 5, max: 3 },  // tới 30/04/2027
    vocab: { label: 'Từ vựng', unit: 'từ', back: 1, max: 60 },          // tới 31/08/2027
    bank: { label: 'Kho đề', unit: 'phần', back: 0, max: 4 },           // tới 30/09/2027
  };
  const COVER_CATCH_UP = 14;   // hạn đã qua mà còn bài (kho có thêm bài về sau): rải trong 14 ngày tới
  const GRAMMAR_NEW_MIN = 20, GRAMMAR_REV_MIN = 8, GRAMMAR_REV_CAP = 3, LESSON_MIN = 15;
  const viDay = fmtDay;
  function coverBy(kind, set, today) {
    const k = today || dayKey();
    const r = COVER_RULES[kind] || COVER_RULES.bank;
    const ready = ieltsReadyDate(set);
    const by = r.back ? monthEndBefore(ready, r.back) : ready;
    if (k <= by) return by;
    const soon = addDays(k, COVER_CATCH_UP - 1);
    return k <= ready && soon > ready ? ready : soon;
  }
  // left: số bài còn lại (tính cả bài đã học hôm nay để soạn lại giữa ngày không đổi số). Trả n = số bài hôm nay.
  // Còn bài thì mỗi ngày ít nhất một bài; phần lẻ (ví dụ 1,4 bài/ngày) rải đều thành ngày 1 bài, ngày 2 bài.
  function coverShare(left, today, by, max) {
    const k = today || dayKey();
    const n = Math.max(0, Math.round(Number(left) || 0));
    if (!n) return { n: 0, left: 0, rate: 0, perWeek: 0, finish: '', by: by || '', late: false };
    const cap = Math.max(1, Math.round(Number(max) || 1));
    const days = Math.max(1, isDay(by) ? diffDays(k, by) + 1 : 1);
    const need = n / days;
    const rate = Math.max(1, Math.min(cap, need));
    const base = Math.floor(rate + 1e-9), frac = rate - base > 1e-9 ? rate - base : 0;
    const i = Math.max(0, diffDays(COVER_EPOCH, k));
    const extra = Math.floor((i + 1) * frac + 1e-9) - Math.floor(i * frac + 1e-9);
    const finish = addDays(k, Math.ceil(n / rate - 1e-9) - 1);
    return { n: Math.min(n, cap, base + extra), left: n, rate, perWeek: Math.min(n, Math.round(rate * 7)), finish, by: by || '', late: isDay(by) && finish > by };
  }
  // Xếp xen kẽ các loại bài (chiến thuật, Viết, Nói, phát âm, sổ lỗi) để không học liền một tuần toàn một loại; trong mỗi loại giữ đúng thứ tự.
  function lessonMix(queue) {
    const list = (Array.isArray(queue) ? queue : []).filter(x => x && x.id && x.href);
    const by = new Map();
    list.forEach(x => { const t = String(x.kind || ''); if (!by.has(t)) by.set(t, []); by.get(t).push(x); });
    const rows = Array.from(by.values());
    const out = [];
    for (let i = 0; out.length < list.length; i++) rows.forEach(r => { if (i < r.length) out.push(r[i]); });
    return out;
  }
  // Bảng "học hết kho" cho trang Tiến độ. groups: [{ kind: 'bai'|'grammar'|'vocab'|'bank', merge?, id?, label?, unit?, rate?, from?, rows }],
  // rows: [{ id, label, unit, total, done, minPer, href, perDay?, finish?, daily?, noKey? }].
  // merge: gộp các dòng thành một, vẫn giữ từng phần trong parts. rate: nhịp chung của cả nhóm mỗi ngày (ví dụ Viết 1 bài/ngày),
  // from: ngày bắt đầu tính nhịp đó. Dòng tự mang perDay/finish thì giữ số của nó (finish null = không kịp mốc).
  // daily: việc ôn của riêng hôm nay, chỉ cộng vào số phút. noKey: đề không có đáp án, extra: đề dự đoán để làm thêm; cả hai để riêng,
  // không chia vào lịch.
  function coveragePlan(groups, today, set) {
    const k = today || dayKey();
    const num = v => Math.max(0, Math.round(Number(v) || 0));
    const ready = ieltsReadyDate(set);
    const rows = [], daily = [], extra = [];
    (Array.isArray(groups) ? groups : []).forEach(g => {
      const rule = g && COVER_RULES[g.kind];
      if (!rule) return;
      const list = ((g && g.rows) || []).filter(r => r && num(r.total) > 0).map(r => {
        const total = num(r.total), done = Math.min(total, num(r.done));
        return Object.assign({}, r, { kind: g.kind, total, done, left: total - done, minPer: Math.max(0, Number(r.minPer) || 0) });
      });
      list.filter(r => r.daily).forEach(r => daily.push(Object.assign(r, { minutes: r.left * r.minPer })));
      list.filter(r => (r.noKey || r.extra) && !r.daily).forEach(r => extra.push(r));
      const main = list.filter(r => !r.daily && !r.noKey && !r.extra);
      if (!main.length) return;
      const by = coverBy(g.kind, set, k);
      const from = isDay(g.from) && g.from > k ? g.from : k;
      const pace = (left, own) => {
        if (!left) return { perDay: 0, perWeek: 0, finish: '', by, late: false };
        const s = coverShare(left, from, by, rule.max);
        const perDay = own && Number(own.perDay) > 0 ? Number(own.perDay) : s.rate;
        const missed = !!own && own.finish === null;
        const finish = own && isDay(own.finish) ? own.finish : own && Number(own.perDay) > 0 ? addDays(from, Math.ceil(left / perDay - 1e-9) - 1) : s.finish;
        return { perDay, perWeek: Math.min(left, Math.round(perDay * 7)), finish, by, late: missed || finish > by };
      };
      main.forEach(r => Object.assign(r, pace(r.left, r)));
      main.forEach(r => { r.minPerDay = r.perDay * r.minPer; });
      if (!g.merge && g.kind !== 'bai') { rows.push(...main); return; }
      const total = main.reduce((a, r) => a + r.total, 0), done = main.reduce((a, r) => a + r.done, 0), left = total - done;
      const open = main.filter(r => r.left > 0), mins = open.reduce((a, r) => a + r.left * r.minPer, 0);
      const row = { kind: g.kind, id: g.id || g.kind, label: g.label || rule.label, unit: g.unit || rule.unit, total, done, left, minPer: left ? mins / left : 0, href: g.href || main[0].href, parts: main };
      // Nhịp chung: nhóm có rate, hoặc nhóm bài học (mỗi ngày học vài bài, trộn các loại). Còn lại thì cộng nhịp từng phần.
      if (Number(g.rate) > 0 || g.kind === 'bai') {
        Object.assign(row, pace(left, Number(g.rate) > 0 ? { perDay: Number(g.rate) } : null));
        row.minPerDay = row.perDay * row.minPer;
        // từng phần trong nhóm chung nhịp thì không có ngày xong riêng
        main.forEach(r => { r.perDay = 0; r.perWeek = 0; r.finish = ''; r.late = false; r.minPerDay = 0; });
      } else {
        const perDay = open.reduce((a, r) => a + r.perDay, 0);
        Object.assign(row, { perDay, perWeek: Math.min(left, Math.round(perDay * 7)), finish: open.map(r => r.finish).sort().pop() || '', by, late: open.some(r => r.late), minPerDay: open.reduce((a, r) => a + r.minPerDay, 0) });
      }
      rows.push(row);
    });
    const open = rows.filter(r => r.left > 0);
    return {
      rows, daily, extra, ready,
      minPerDay: Math.round(open.reduce((a, r) => a + r.minPerDay, 0)),
      dailyMinutes: Math.round(daily.reduce((a, r) => a + r.minutes, 0)),
      finish: open.map(r => r.finish).sort().pop() || '',
      late: open.filter(r => r.late).map(r => r.id),
    };
  }

  // Tỉ lệ chưa biết của từ lấy ra từ lộ trình: đếm 45 ngày gần nhất (chưa biết = bấm Chưa biết hoặc đã học; biết = Biết rồi),
  // cộng 40 từ giả định 60% chưa biết khi số liệu còn ít. Tầng 1 (từ lõi, dễ) đo riêng với các tầng sau để không ước thiếu.
  function vocabUnkRate(vocab, today, sets) {
    const k = today || dayKey();
    const from = [addDays(k, -VOCAB_UNK_DAYS), VOCAB_UNK_FROM].sort()[1];
    const g = { base: { unk: 0, known: 0 }, high: { unk: 0, known: 0 } };
    (Array.isArray(vocab) ? vocab : []).forEach(w => {
      if (!w || isTechWord(w)) return;
      const unk = (w.qc && w.qc >= from) || (w.learnedAt && w.learnedAt >= from), kn = !unk && w.knownAt && w.knownAt >= from;
      if (!unk && !kn) return;
      const x = vocabTierOf(w, sets) === 1 ? g.base : g.high;
      if (unk) x.unk++; else x.known++;
    });
    const rate = x => (x.unk + VOCAB_UNK_PRIOR * VOCAB_UNK_PRIOR_N) / (x.unk + x.known + VOCAB_UNK_PRIOR_N);
    return { base: rate(g.base), high: rate(g.high), n: g.base.unk + g.base.known + g.high.unk + g.high.known };
  }
  // Kho từ của lộ trình: tổng, đã qua (đang ôn + đã biết), còn lại (chờ học trong sổ + chưa nhập), ước số từ còn phải học thật.
  // Từ trong đề (de) ngoài các tầng cũng tính vì bài học lấy chúng. Từ IT và Kho mở rộng không tính.
  function vocabKho(vocab, sets, today) {
    const k = today || dayKey();
    const s = sets || vocabPathSets(null);
    const st = vocabPathStats(vocab, s);
    let learned = 0, known = 0;
    const left = { base: 0, high: 0 }, sure = { base: 0, high: 0 };
    st.tiers.forEach(r => { learned += r.learning; known += r.known; left[r.tier === 1 ? 'base' : 'high'] += r.remaining; });
    (Array.isArray(vocab) ? vocab : []).forEach(w => {
      if (!w || !isPendingNewWord(w)) return;
      const t = vocabTierOf(w, s);
      if (t === VOCAB_TIER_IT) return;
      if (t === VOCAB_TIER_KHO) { if (!w.de) return; left.high++; }
      if (w.qc || w.wantLearn) sure[t === 1 ? 'base' : 'high']++;
    });
    const r = vocabUnkRate(vocab, k, s);
    const est = g => sure[g] + (left[g] - sure[g]) * r[g];
    const all = left.base + left.high, learnLeft = Math.min(all, Math.round(est('base') + est('high')));
    return { day: k, total: learned + known + all, learned, known, left: all, sure: sure.base + sure.high, learnLeft, u: all ? Math.round((1000 * learnLeft) / all) / 1000 : 0, un: r.n };
  }
  // Nhịp học: cần bao nhiêu từ mới mỗi ngày để hết kho trước mốc sẵn sàng (chừa VOCAB_REST_DAYS ngày cuối chỉ ôn).
  // perDay: nhịp thật (mặc định bằng nhịp cần) để tính ngày xong. pass: số mục phải lướt qua mỗi ngày, gồm từ đã biết.
  function vocabPace(kho, today, o) {
    const x = kho || {}, opt = o || {};
    const k = today || dayKey();
    const ready = isDay(opt.ready) ? opt.ready : IELTS_READY_DEFAULT;
    const last = addDays(ready, -VOCAB_REST_DAYS);
    const days = Math.max(1, diffDays(k, last) + 1);
    const learnLeft = Math.max(0, Math.round(Number(x.learnLeft) || 0)), left = Math.max(learnLeft, Math.round(Number(x.left) || 0));
    const need = Math.ceil(learnLeft / days), pass = Math.ceil(left / days);
    const perDay = Math.max(0, Math.round(Number(opt.perDay) || 0)) || need;
    const finish = perDay && learnLeft ? addDays(k, Math.ceil(learnLeft / perDay) - 1) : k;
    return { ready, last, days, total: Number(x.total) || 0, learned: Number(x.learned) || 0, known: Number(x.known) || 0, left, learnLeft, u: Number(x.u) || 0, need, pass, perDay, finish, late: finish > last };
  }
  // Khối lượng từ vựng cho kế hoạch và trang Tiến độ. Hàng không có daily: việc phải học hết trước mốc (total, done, perDay, finish).
  // Hàng daily: việc của riêng hôm nay. minPer là số phút cho một đơn vị.
  function vocabWorkload(vocab, sets, today, ctx) {
    const k = today || dayKey();
    const c = ctx || {};
    const list = (Array.isArray(vocab) ? vocab : []).filter(w => w && !isTechWord(w));
    const kho = sets ? vocabKho(list, sets, k) : (c.state && c.state.vocabKho) || null;
    const vb = vocabPlanFor({ vocab: list, state: Object.assign({}, c.state, { vocabKho: kho }), settings: c.settings }, k);
    const b1 = vocabBox1Stats(list, k);
    const rows = [];
    if (kho) {
      const steadyNew = Math.min(Math.max(vb.steady, vb.need), vb.cap);
      const pc = vocabPace(kho, k, { ready: ieltsReadyDate(c.settings), perDay: steadyNew });
      rows.push({ id: 'tu-moi', label: 'Từ mới theo lộ trình', unit: 'từ', total: kho.learned + kho.learnLeft, done: kho.learned, minPer: NEW_WORD_MIN,
        perDay: steadyNew, need: pc.need, finish: pc.finish, last: pc.last, href: '#/tu-vung/hoc-moi?album=' + encodeURIComponent(VOCAB_PATH_KEY), kho, pace: pc });
    }
    rows.push({ id: 'hop-1', label: 'Hộp 1 hôm nay', unit: 'từ', total: b1.target, done: b1.done, minPer: BOX1_WORD_MIN, daily: true, perDay: b1.target, href: '#/tu-vung/hop-1' });
    const rest = Math.max(0, vb.reviewTarget - vb.box1Target);
    rows.push({ id: 'on-tu', label: 'Ôn từ hộp 2–5 đến hạn', unit: 'từ', total: rest, done: 0, minPer: 1 / REVIEWS_PER_MIN, daily: true, perDay: rest, href: REVIEW_PICK_HREF });
    rows.push({ id: 'kiem-tu', label: 'Kiểm lại từ đã biết', unit: 'từ', total: vb.knownTarget, done: 0, minPer: 1 / REVIEWS_PER_MIN, daily: true, perDay: vb.knownTarget, href: REVIEW_PICK_HREF });
    return rows;
  }

  // ---------------- Hộp 1 theo ngày (22/12) ----------------
  // Người học: "hộp 1 tồn tại rất rất nhiều... đừng có để hộp 1 diễn tiếp miết". Từ hộp 1 đến hạn được hỏi tới khi đạt ngay trong
  // ngày rồi lên hộp 2. Từ chờ học (status new) cũng ghi box = 1 nhưng chưa phải hộp 1, không đếm ở đây.
  function vocabInBox1(w) { return !!w && isLearnedWord(w) && !isKnownWord(w) && (Number(w.box) || 1) === 1; }
  function vocabBox1Target(n) { const x = Math.max(0, Math.round(Number(n) || 0)); return Math.min(x, Math.max(BOX1_DAY, Math.ceil((x * 2) / 3))); }
  // b1d: ngày từ này được hỏi xong ở màn Hộp 1 (đạt hoặc để mai). goal: chỉ tiêu của bước hộp 1 trong kế hoạch hôm nay nếu có,
  // để trang Từ vựng, màn Hộp 1 và trang Hôm nay cùng một con số.
  function vocabBox1Stats(vocab, today, goal) {
    const k = today || dayKey();
    let due = 0, done = 0, total = 0, noMeaning = 0, later = 0;
    (Array.isArray(vocab) ? vocab : []).forEach(w => {
      if (!w || !isLearnedWord(w)) return;
      if (w.b1d === k) done++;
      if (!vocabInBox1(w)) return;
      total++;
      if (!isDue(w, k)) { later++; return; }
      if (vtMeaning(w)) due++; else noMeaning++;
    });
    const want = Number(goal) > 0 ? Math.min(due + done, Math.round(Number(goal))) : vocabBox1Target(due + done);
    const target = Math.max(done, want);
    return { total, due, done, target, left: Math.max(0, target - done), noMeaning, later };
  }
  // Trang Từ vựng chỉ có một khối "hôm nay": việc xếp đúng thứ tự làm (Hộp 1, ôn, từ mới), việc đầu tiên còn dở là nút chính (first).
  // steps: các bước của kế hoạch hôm nay; b1: số hộp 1 hôm nay; o: { it: trang bộ Phỏng vấn IT, restDue: từ hộp 2–5 đến hạn khi kế hoạch
  // không có bước ôn cho bộ này }. Bước ôn bộ IT (vocab_it) đếm cả hộp 1 nên có bước đó thì không tách hàng Hộp 1.
  function vocabTodayRows(steps, b1, o) {
    const opt = o || {}, s = b1 || {}, qs = (Array.isArray(steps) ? steps : []).filter(Boolean);
    const num = x => Math.max(0, Math.round(Number(x) || 0));
    const rows = [];
    const fromStep = (id, q) => {
      const total = num(q.target), done = Math.min(total, num(q.progress)), finished = !!q.done || done >= total;
      if (total) rows.push({ id, total, done: finished ? total : done, left: finished ? 0 : total - done, finished, more: 0 });
    };
    const itStep = opt.it ? qs.find(q => q.kind === 'vocab_it') : null;
    if (!itStep && (num(s.due) || num(s.done))) rows.push({ id: 'hop1', total: num(s.target), done: num(s.done), left: num(s.left), finished: !num(s.left), more: Math.max(0, num(s.due) - num(s.left)) });
    const rest = opt.it ? itStep : qs.find(q => q.kind === 'vocab');
    if (rest) fromStep('on', rest);
    else if (opt.it && num(opt.restDue)) fromStep('on', { target: num(opt.restDue), progress: 0 });
    const nw = qs.find(q => q.kind === 'vocab_new' && (q.group === 'job') === !!opt.it);
    if (nw) fromStep('moi', nw);
    return { rows, first: rows.find(r => !r.finished) || null };
  }
  // Hàng đợi một lượt: từ hay sai và quá hạn lâu trước, xáo trong từng nhóm để không học thuộc thứ tự.
  function vocabBox1Queue(vocab, today, n, rand) {
    const k = today || dayKey();
    const list = shuffle((Array.isArray(vocab) ? vocab : []).filter(w => vocabInBox1(w) && isDue(w, k) && vtMeaning(w)), rand);
    const key = w => (Math.min(3, Number(w.lapses) || 0)) * 10 + Math.min(9, Math.max(0, diffDays(w.due || k, k)));
    return list.sort((a, b) => key(b) - key(a)).slice(0, Math.max(1, Math.round(Number(n) || 12)));
  }
  // Xong một từ hộp 1. passed: đã đạt trong lượt; firstOk: đúng ngay câu đầu. Đạt thì lên hộp 2 (đúng ngay: 2 ngày sau, phải hỏi lại
  // mới đạt: ngày mai); chưa đạt thì ở lại hộp 1, mai hỏi tiếp.
  function vocabBox1Done(w, passed, firstOk, today) {
    const k = today || dayKey();
    const n = Object.assign({}, w);
    n.n = (Number(n.n) || 0) + 1;
    n.last = k;
    n.b1d = k;
    delete n.ivl;
    if (firstOk) n.ok = (Number(n.ok) || 0) + 1; else n.lapses = (Number(n.lapses) || 0) + 1;
    n.box = passed ? 2 : 1;
    n.due = addDays(k, passed && firstOk ? BOX_DAYS[2] : 1);
    if (!n.status || n.status === 'new' || n.status === 'known') n.status = 'learning';
    return n;
  }

  // Kế hoạch hôm nay: trả về mảng các bước theo đúng thứ tự nên làm, tính theo khối lượng kiến thức còn lại.
  function dailyPlan(today, ctx) {
    const k = today || dayKey();
    const c = ctx || {};
    const state = c.state || {};
    const set = c.settings || {};
    const sp = state.studyPlan || c.studyPlan || {};
    const enabled = normalizeEnabledTracks(set.enabledTracks !== undefined ? set.enabledTracks : c.enabledTracks);
    const thesisDate = String(set.thesisDate || c.thesisDate || '2026-12-31');
    const thesisTargetHours = Math.max(1, Number(set.thesisTargetHours !== undefined ? set.thesisTargetHours : c.thesisTargetHours) || 40);
    const thesisMaxSessions = clampNum(Math.round(Number(set.thesisMaxSessions !== undefined ? set.thesisMaxSessions : c.thesisMaxSessions) || 4), 1, 8);
    // Giai đoạn tập trung ôn phỏng vấn (chỉ khi track phỏng vấn theo kế hoạch đang bật)
    const focus = enabled.motorola !== false ? planFocus(c.motorolaPlan, k) : null;
    const paused = id => !!(focus && focus.pause.includes(id));
    const focusEnd = focus ? focus.end.slice(8, 10) + '/' + focus.end.slice(5, 7) : '';
    // vocabTech: đợt tập trung phỏng vấn có bước ôn riêng cho từ Phỏng vấn IT (khu Sự nghiệp, kind vocab_it).
    // 19/12: từ phổ thông không còn bị gác tới hết đợt (từng dồn 1.200+ từ đến hạn): khu IELTS vẫn có bước ôn của nó.
    const techFocus = !!(focus && focus.vocabTech);
    const vb = techFocus && Array.isArray(c.vocab)
      ? vocabPlanFor(Object.assign({}, c, { vocab: c.vocab.filter(w => !isTechWord(w)) }), k)
      : vocabPlanFor(c, k);
    const vbIt = techFocus && Array.isArray(c.vocab) ? vocabPlanFor(Object.assign({}, c, { vocab: c.vocab.filter(isTechWord) }), k) : null;

    const thesisDiff = diffDays(k, thesisDate);
    const pastThesis = thesisDiff < 0;
    const daysToThesis = Math.max(1, thesisDiff);

    const steps = [];

    // 1a. Dọn hộp 1 (22/12): từ hay quên nhất có bước riêng để ngày nào hộp 1 cũng vơi. Màn Hộp 1 đổi dạng bài liên tục, hỏi tới khi
    // từ đạt thì lên hộp 2; mỗi từ xong ghi một sự kiện 'vocab_b1'.
    const b1 = vb.box1Target;
    if (b1 > 0) {
      steps.push({
        id: 'hop1', kind: 'vocab_b1', group: 'ielts',
        label: 'Dọn hộp 1: ' + b1 + ' từ hay quên',
        detail: 'Mỗi từ hỏi bằng dạng bài khác lần trước, đạt thì lên hộp 2' + (vb.box1Due > b1 ? ' · còn ' + (vb.box1Due - b1) + ' từ hộp 1 để mai' : ' · xong là hết hộp 1 đến hạn'),
        target: b1, progress: 0, xp: clampNum(15 + Math.round(b1 / 3), 15, 50),
        href: '#/tu-vung/hop-1', unit: 'từ', minutes: Math.max(1, Math.round(b1 * BOX1_WORD_MIN)),
      });
    }
    // 1. Ôn từ đến hạn (hộp 2–5): dùng tối đa hết thời gian dành cho từ vựng, cộng tối đa 30 từ "đã biết" chờ kiểm.
    const restTarget = Math.max(0, vb.reviewTarget - b1), restDue = Math.max(0, vb.learnDue - vb.box1Due);
    const revTotal = restTarget + vb.knownTarget;
    if (revTotal > 0) {
      const parts = [];
      if (restDue > restTarget) parts.push(restTarget + ' của ' + restDue + ' từ hộp 2–5 đến hạn, ' + (vb.restCatch ? 'còn dồn ' + fmtNum(vb.restLeft) + ' từ, mỗi ngày dọn thêm một ít (hôm nay thêm ' + vb.restCatch + ' từ)' : 'phần còn lại dời sang mai'));
      else if (restDue > 0) parts.push('Ôn hết ' + restDue + ' từ hộp 2–5 đến hạn');
      if (vb.knownTarget > 0) {
        let ks = 'kiểm lại ' + vb.knownTarget + ' từ đã biết';
        if (vb.knownDue > vb.knownTarget) ks += ' (còn ' + (vb.knownDue - vb.knownTarget) + ' từ, mỗi ngày tối đa ' + KNOWN_CHECK_CAP + ')';
        parts.push(parts.length ? ks : 'Hôm nay ' + ks);
      }
      if (techFocus) parts.push('không tính từ Phỏng vấn IT (ôn riêng ở khu Sự nghiệp)');
      steps.push({
        id: 'review',
        kind: 'vocab',
        group: 'ielts',
        label: 'Ôn ' + revTotal + ' từ đến hạn',
        detail: parts.join(' · '),
        target: revTotal,
        progress: 0,
        xp: clampNum(20 + Math.round((revTotal / REVIEW_CAP) * 40), 20, 60),
        href: REVIEW_PICK_HREF, // chọn game rồi mới ôn (22/12), không vào thẳng Lật thẻ
        unit: 'từ',
        minutes: Math.max(1, Math.round(vb.reviewMinutes - b1 * BOX1_WORD_MIN + vb.knownTarget / REVIEWS_PER_MIN)),
      });
    }
    // Hôm nay không có từ mới thì nói lý do ở bước từ vựng cuối cùng
    const noNew = paused('new') ? 'tạm ngưng học từ mới tới ' + focusEnd + ' để tập trung ôn phỏng vấn'
      : vb.newTarget > 0 ? '' : vb.limitedBy === 'done' ? 'đã học hết từ trong lộ trình nên chỉ còn ôn' : 'ôn đã chiếm hết ' + vb.planMinutes + ' phút dành cho từ vựng nên hôm nay chưa học từ mới';
    if (noNew && steps.length) steps[steps.length - 1].detail += ' · ' + noNew;
    // 1b. Đợt tập trung phỏng vấn: bước ôn từ Phỏng vấn IT đến hạn, đếm riêng (kind vocab_it) để ôn từ này không cộng vào bước trên
    const revIt = vbIt ? vbIt.reviewTarget + vbIt.knownTarget : 0;
    if (revIt > 0) {
      steps.push({
        id: 'review-it',
        kind: 'vocab_it',
        group: 'job',
        label: 'Ôn ' + revIt + ' từ IT đến hạn',
        detail: (vbIt.learnDue > vbIt.reviewTarget ? vbIt.reviewTarget + ' của ' + vbIt.learnDue + ' từ Phỏng vấn IT đến hạn, phần còn lại dời sang mai' : 'Ôn hết ' + vbIt.learnDue + ' từ Phỏng vấn IT đến hạn') + ' · đợt tập trung tới ' + focusEnd,
        target: revIt,
        progress: 0,
        xp: clampNum(20 + Math.round((revIt / REVIEW_CAP) * 40), 20, 60),
        href: REVIEW_PICK_HREF + '?scope=tech',
        unit: 'từ',
        minutes: Math.max(1, Math.round(revIt / REVIEWS_PER_MIN)),
      });
    }

    // 2a. Đợt tập trung vocabTech: học hết từ Phỏng vấn IT chờ học, chia đều cho số ngày còn lại của kế hoạch (không theo ngân sách phút),
    // nhưng không quá focus.techNewMax từ một ngày (từ chưa học hết để lại sau đợt).
    // Đợt có thể bắt đầu sớm hơn ngày 1 của kế hoạch (tối 6/12 chỉ ôn): trước ngày 1 chưa giao học từ mới.
    // pause 'new' dừng mọi từ mới; 'new-it' chỉ dừng từ Phỏng vấn IT, từ IELTS vẫn học theo bước 2 (19/12: người dùng mở lại từ IELTS trước 21/12).
    const planStart = c.motorolaPlan && isDay(c.motorolaPlan.start) ? c.motorolaPlan.start : (focus ? focus.start : k);
    let itNewStep = false;
    if (techFocus && !paused('new') && !paused('new-it') && k >= planStart) {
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
        itNewStep = true;
      }
    }

    // 2. Học từ mới: số từ vừa sức theo thời gian và tỉ lệ nhớ đúng (vocabBudgetPlan); ôn chiếm hết thời gian thì bỏ bước.
    // Trong đợt tập trung, vb chỉ tính từ không phải IT; đã có bước từ IT mới (cùng id 'new', kind vocab_new) thì không thêm bước này.
    // Tối trước ngày 1 của đợt tập trung chỉ ôn, chưa giao từ mới nào.
    if (!itNewStep && vb.newTarget > 0 && !paused('new') && !(techFocus && k < planStart)) {
      const target = vb.newTarget;
      steps.push({
        id: 'new',
        kind: 'vocab_new',
        group: 'ielts',
        label: 'Học ' + target + ' từ mới',
        detail: newWordsDetail(vb),
        target,
        progress: 0,
        xp: clampNum(Math.round(15 + target * 2.5), 25, 55),
        href: '#/tu-vung/hoc-moi?album=' + encodeURIComponent(VOCAB_PATH_KEY),   // học theo lộ trình 4 tầng (Đợt 3)
        unit: 'từ',
        minutes: Math.max(1, Math.round(NEW_WORD_MIN * target)),
      });
    }

    // 3. Ngữ pháp: suất bài mới chia đều để học hết trước hạn (coverBy 'grammar'), cộng suất ôn các chủ điểm tới hạn.
    // 22/12: chạy cả trong hai tuần khởi động, người học muốn mọi phần kiến thức được chia từ bây giờ.
    const ieWarm = ieltsInWarmup(k) && diffDays(k, ieltsExamDate(set, c)) >= 0;   // 18–31/12/2026: chưa có bài viết và đề sách mỗi ngày
    const gTopics = Array.isArray(c.grammarTopics) ? c.grammarTopics : [];
    if (enabled.grammar !== false && !paused('grammar') && gTopics.length) {
      const gq = grammarQueue(gTopics, state.grammar || {}, sp, k);
      const newN = Math.min(ieWarm ? 1 : COVER_RULES.grammar.max, coverShare(gq.fresh.length + gq.newToday, k, coverBy('grammar', set, k), COVER_RULES.grammar.max).n);
      const revN = Math.min(ieWarm ? 1 : GRAMMAR_REV_CAP, gq.review.length + gq.reviewedToday);
      const target = newN + revN;
      if (target > 0) {
        const gStep = {
          id: 'grammar', kind: 'grammar', group: 'ielts',
          label: 'Ngữ pháp: ' + [newN ? 'học ' + newN + ' bài mới' : '', revN ? 'ôn ' + revN + ' chủ điểm' : ''].filter(Boolean).join(', '),
          detail: '', target, newN, progress: 0, xp: clampNum(15 + newN * 20 + revN * 10, 25, 85),
          href: '#/ngu-phap/tiep-theo', unit: 'chủ điểm', minutes: newN * GRAMMAR_NEW_MIN + revN * GRAMMAR_REV_MIN,
        };
        gStep.detail = planStepDetail(gStep, k, c);
        steps.push(gStep);
      }
    } else if (enabled.grammar !== false && !paused('grammar') && !ieWarm) {   // chưa nạp được danh sách chủ điểm: giữ một chủ điểm mỗi ngày
      const target = 1;
      const gStep = {
        id: 'grammar',
        kind: 'grammar',
        group: 'ielts',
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

    // Bước "Học bài" (22/12): bài chưa học trong kho bài học, xen kẽ các loại. lessonsToday: bài đã học hôm nay, để soạn lại giữa ngày không đổi số.
    const lessonStep = () => {
      const lq = lessonMix(c.lessonQueue);
      const n = coverShare(lq.length + Math.max(0, Number(c.lessonsToday) || 0), k, coverBy('bai', set, k), COVER_RULES.bai.max).n;
      if (!lq.length || !n) return null;
      const s = {
        id: 'ielts_bai', kind: 'ielts_bai', group: 'ielts',
        label: 'Học ' + n + ' bài mới trong kho bài học',
        detail: '', target: n, progress: 0, xp: Math.min(90, 30 * n), href: lq[0].href, unit: 'bài',
        minutes: lq.slice(0, n).reduce((t, x) => t + (Number(x.min) > 0 ? Math.round(Number(x.min)) : LESSON_MIN), 0) || LESSON_MIN,
      };
      s.detail = planStepDetail(s, k, c);
      return s;
    };

    // Bước "Sửa điểm yếu": việc tới hạn đầu tiên của lộ trình đang chạy. Khổ luyện 20/12: tuần nhiều việc (nhiều điểm yếu)
    // thì giao 2 việc tới hạn đầu tiên; làm việc nào của lộ trình cũng tính.
    const rmStep = (now, task) => {
      const list = (now.due && now.due.length ? now.due : [task]).slice(0, ieltsRoadmapPerDay(now));
      const w = now.rm.items.find(x => x.id === task.wid);
      const one = list.length === 1;
      return {
        id: 'ielts_yeu', kind: 'ielts_yeu', group: 'ielts',
        label: 'Sửa điểm yếu: ' + (one ? task.title : list.length + ' việc của lộ trình'),
        detail: one
          ? 'Tuần ' + task.week + '/' + now.rm.weeks + (w ? ' · ' + w.title : '') + ' · ' + task.detail
          : 'Tuần ' + task.week + '/' + now.rm.weeks + ' · ' + list.map((x, i) => (i + 1) + ') ' + x.title).join(' ') + '. Việc nào xong cũng tính.',
        target: list.length, progress: 0, xp: 40 * list.length, href: '#/ielts/lo-trinh?viec=' + encodeURIComponent(task.id), unit: 'việc',
        minutes: list.reduce((t, x) => t + (Number(x.minutes) || 0), 0), rmId: now.rm.id, taskId: task.id, taskIds: list.map(x => x.id),
      };
    };

    // Phần sàn Nghe (Đợt 4b, khổ luyện 20/12): nghe chép hoặc nhại theo trên audio thật
    const ngheStep = () => {
      const s = {
        id: 'ielts_nghe', kind: 'ielts_nghe', group: 'ielts',
        label: 'Nghe chép hoặc nhại theo: ' + IELTS_NGHE_DAILY + ' câu',
        detail: '', target: IELTS_NGHE_DAILY, progress: 0, xp: 50,
        href: '#/ielts/nghe-chep', unit: 'câu', minutes: Math.round(IELTS_NGHE_DAILY * IELTS_NGHE_MIN_PER),
      };
      s.detail = planStepDetail(s, k, c);
      return s;
    };
    // Luyện đọc bài AI soạn (Đợt 5a); Đợt 6c: lộ trình đang sửa Matching headings/Summary completion/Multiple choice thì ra đúng dạng đó
    const docStep = n => {
      const rFocus = ieltsRFocusPlan(state.ielts, k);
      const s = {
        id: 'ielts_doc', kind: 'ielts_doc', group: 'ielts',
        label: (rFocus ? 'Luyện đọc dạng ' + rFocus.label + ': đọc lướt + săn câu chứng cứ' : 'Luyện đọc: đọc lướt có bấm giờ + săn paraphrase') + (n > 1 ? ' (' + n + ' bài)' : ''),
        detail: '', target: n, progress: 0, xp: 35 * n, href: '#/ielts/doc/lam' + (rFocus ? '?dang=' + rFocus.focus : ''), unit: 'bài', minutes: 20 * n,
      };
      s.detail = planStepDetail(s, k, c);
      return s;
    };
    // Làm lại bài Writing/Speaking đã chấm theo góp ý (khổ luyện 20/12)
    const redoStep = (skill, n) => {
      const a = ieltsRedoPick(state.ielts, skill, k);
      if (!a) return null;
      const W = skill === 'writing';
      const what = W ? 'bài ' + (IELTS_W_TASKS[a.task] ? IELTS_W_TASKS[a.task].label : 'Writing') : (IELTS_S_PARTS[a.part] ? IELTS_S_PARTS[a.part].label : 'phần nói');
      return {
        id: W ? 'ielts_wre' : 'ielts_sre', kind: W ? 'ielts_wre' : 'ielts_sre', group: 'ielts',
        label: (W ? 'Viết lại ' : 'Nói lại ') + what + ' theo góp ý',
        detail: 'Bài ngày ' + a.day.slice(8, 10) + '/' + a.day.slice(5, 7) + ', band ' + ieltsBandText(Number(a.result.band)) + '. Sửa đúng các lỗi AI chỉ ra rồi nộp lại, web so hai bản' + (n > 1 ? ' · tuần tập trung Speaking: ' + n + ' lượt' : ''),
        target: n || 1, progress: 0, xp: (W ? 35 : 25) * (n || 1), href: '#/ielts/' + skill + '/lai/' + encodeURIComponent(a.id), unit: 'lượt',
        minutes: (W ? (Number(a.task) === 1 ? 20 : 25) : 10) * (n || 1),
      };
    };
    // Vá lỗi hay lặp (20/12): kiểu lỗi đang lặp, tới hạn kiểm lại hay tái phát thì mỗi ngày 1–2 vòng 5 câu mới
    const vaStep = () => {
      const todo = ieltsFixTodo(state.ielts, k);
      if (!todo.length) return null;
      const n = Math.min(2, todo.length), f = todo[0];
      const why = { 'tai-phat': 'tái phát ở bài thật', 'den-han': 'tới hạn kiểm lại', lap: 'đang lặp', 'dang-va': 'vòng trước chưa đạt' }[f.status] || '';
      return {
        id: 'ielts_va', kind: 'ielts_va', group: 'ielts',
        label: 'Vá lỗi: ' + f.label + (n > 1 ? ' và 1 kiểu nữa' : ''),
        detail: (why ? f.label + ' ' + why + '. ' : '') + 'Mỗi vòng 5 câu chưa gặp, đúng 4/5 là đạt' + (todo.length > n ? ' · còn ' + (todo.length - n) + ' kiểu lỗi khác trong Vá lỗi' : ''),
        target: n, progress: 0, xp: 20 * n, href: '#/ielts/va-loi/' + encodeURIComponent(f.id), unit: 'vòng', minutes: 10 * n,
      };
    };

    // 4a. Hai tuần khởi động: mỗi ngày một phần bài đầu vào (Writing Task 2 → Speaking → Listening → Reading), kể cả khi đang tập trung ôn phỏng vấn.
    if (ieWarm && enabled.ielts !== false) {
      const bai = paused('ielts') ? null : lessonStep();
      if (bai) steps.push(bai);
      const dg = ieltsDiagnostic(state.ielts);
      if (dg.next) {
        const D = IELTS_DIAG_STEP[dg.next];
        steps.push({
          id: 'ielts_diag', kind: D.kind, group: 'ielts',
          label: 'Bài đầu vào: ' + D.label,
          detail: 'Phần ' + (dg.done + dg.pending.length + 1) + '/4 · làm như thi thật, không tra từ. Kết quả là điểm xuất phát để web tính mốc quý cho từng kỹ năng.',
          target: 1, progress: 0, xp: 60, href: D.href, suggestedKind: dg.next, unit: 'phần', minutes: D.minutes,
        });
      } else if (!paused('ielts')) {
        const sPart = ieltsNextSpeakingPart(state.ielts);
        steps.push({
          id: 'ielts_s', kind: 'ielts_s', group: 'ielts',
          label: 'IELTS Speaking: luyện ' + IELTS_S_PARTS[sPart].label,
          detail: 'Bài đầu vào đã đủ 4 phần, khởi động nhẹ cho tới 01/01/2027.', target: 1, progress: 0, xp: 40,
          href: '#/ielts/speaking/tiep-theo', suggestedKind: 'part' + sPart, unit: 'phần', minutes: 15,
        });
      }
      // 20/12: lộ trình người học đã bấm áp dụng thì chạy ngay, không đợi 01/01 và không gác theo đợt phỏng vấn (mỗi ngày một việc 15–20 phút)
      const rmWarm = ieltsRoadmapNow(state.ielts, k);
      if (rmWarm && rmWarm.next) steps.push(rmStep(rmWarm, rmWarm.next));
      // Khổ luyện 20/12: Nghe chép từ hai tuần khởi động luôn, trừ ngày đợt phỏng vấn gác IELTS; Vá lỗi chạy như lộ trình (không gác)
      if (!paused('ielts')) { steps.push(ngheStep()); steps.push(docStep(1)); }
      const va = vaStep();
      if (va) steps.push(va);
    }

    // 4. IELTS: Listening/Reading bằng sách theo hạn mức tuần (ieltsLRDose), tới ngày thi IELTS (track 'ielts').
    // Thời gian theo kỹ năng gợi ý: giờ làm bài cộng khoảng 10 phút nhập đáp án và xem câu sai.
    const ieMain = !ieWarm && enabled.ielts !== false && !paused('ielts') && diffDays(k, ieltsExamDate(set, c)) >= 0;
    // Đợt 5: kỹ năng tập trung của tuần (tính từ dữ liệu tới hết tuần trước) và thi thử 4 kỹ năng vào Chủ nhật
    // (mỗi tháng một lần, từ Q3 mỗi tuần), chỉ từ tuần kế hoạch nghiêm đầu tiên
    const fmInfo = ieMain && k >= IELTS_SENT_EPOCH && parseDay(k).getDay() === 0 ? ieltsFMDue(state.ielts, set, k) : null;
    const fmToday = !!(fmInfo && (fmInfo.due || fmInfo.open));
    // Đợt 6b: lộ trình sau thi thử đang chạy và còn việc tới hạn thì bước "Sửa điểm yếu" thay phần kỹ năng tập trung của tuần
    // (luyện đọc mỗi ngày, Writing Task 2, nói thêm Part 3) để tổng giờ ngày không đổi. Hết việc tới hạn thì quay về kỹ năng tập trung.
    const rmNow = ieMain && !fmToday ? ieltsRoadmapNow(state.ielts, k) : null;
    const rmTask = rmNow && rmNow.next ? rmNow.next : null;
    const ieFocus = ieMain && !rmTask ? ieltsWeekFocus(state, set, k) : null;
    const focusNote = ieltsFocusNote(ieFocus);
    // Ngày thi thử 4 kỹ năng (khoảng 3 giờ) không giao bài học, phần đó tự chia lại cho các ngày sau
    if (ieMain && !fmToday) { const bai = lessonStep(); if (bai) steps.push(bai); }
    if (ieMain && fmToday) {
      // Thi thử thay đề Cambridge, bài Writing và bài nói của ngày; phần sàn còn lại (viết câu, nghe chép) giữ nguyên
      const fmStep = {
        id: 'ielts_tt', kind: 'ielts_tt', group: 'ielts',
        label: 'Thi thử 4 kỹ năng: Nghe, Đọc, Viết, Nói',
        detail: '', target: 4, progress: 0, xp: 150, href: '#/ielts/thi-thu', unit: 'kỹ năng', minutes: 175,
      };
      fmStep.detail = planStepDetail(fmStep, k, c);
      steps.push(fmStep);
    } else if (ieMain) {
      // Chốt 19/12: có kho luyện trong Thư viện thì làm theo hạn mức Part/Passage của tuần (ieltsLRDose), đủ hạn mức thì
      // ngày đó không có phần sách. Chưa có đề nào trong Thư viện thì giữ bước cũ: một đề tự nhập tên.
      const lrFocus = ieFocus && IELTS_SKILLS[ieFocus.skill] ? ieFocus.skill : '';
      const dose = ieltsLRDose(state.ielts, set, k, lrFocus);
      const ieSkill = dose.none ? (lrFocus || ieltsNextSkill(state.ielts)) : (dose.today ? dose.today.skill : '');
      if (ieSkill) {
        const n = dose.today ? dose.today.n : 1;
        const ieStep = dose.none ? {
          id: 'ielts', kind: 'ielts', group: 'ielts',
          label: 'IELTS: làm 1 đề Listening hoặc Reading',
          detail: '', target: 1, progress: 0, xp: 50, href: '#/ielts/tiep-theo', suggestedKind: ieSkill, unit: 'đề',
          minutes: IELTS_SKILLS[ieSkill].minutes + 10,
        } : {
          id: 'ielts', kind: 'ielts', group: 'ielts',
          label: ieltsLRStepLabel(dose),
          detail: '', target: n, progress: 0, xp: Math.min(80, n * (ieSkill === 'reading' ? 40 : 30)), href: '#/ielts/tiep-theo',
          suggestedKind: ieSkill, unit: dose.today.unit, minutes: dose.today.minutes,
        };
        ieStep.detail = planStepDetail(ieStep, k, c) + (ieFocus && ieFocus.skill === ieSkill ? ' · ' + focusNote : '');
        steps.push(ieStep);
      }
      // Đợt 5a, khổ luyện 20/12: luyện đọc mỗi ngày; ngày không làm Passage sách (hoặc tuần tập trung Reading) thì 2 bài
      steps.push(docStep(ieSkill !== 'reading' || (ieFocus && ieFocus.skill === 'reading') ? 2 : 1));
      if (rmTask) steps.push(rmStep(rmNow, rmTask));
    }

    // 5 & 6. IELTS Writing và Speaking mỗi ngày (track 'ielts', tới ngày thi): Writing 1 bài, Speaking 1 phần
    if (ieMain) {
      // Phần sàn (Đợt 2): 3 câu với cụm mới, AI chỉ sửa lỗi buộc phải sửa
      steps.push({
        id: 'ielts_sent', kind: 'ielts_sent', group: 'ielts',
        label: 'Viết câu với cụm mới: ' + IELTS_SENT_DAILY + ' câu',
        detail: 'Hai lượt, mỗi lượt 3 câu dùng một cụm trong hộp từ hoặc chủ đề Writing của tuần. AI chỉ sửa lỗi buộc phải sửa, bạn tự sửa trước rồi mới xem đáp án.',
        target: IELTS_SENT_DAILY, progress: 0, xp: 40, href: '#/ielts/viet-cau', unit: 'câu', minutes: 20,
      });
      const wFocus = !!(ieFocus && ieFocus.skill === 'writing');
      const wTask = wFocus ? 2 : ieltsNextWritingTask(state.ielts);
      const wStep = {
        id: 'ielts_w', kind: 'ielts_w', group: 'ielts',
        label: 'IELTS Writing: viết 1 bài ' + IELTS_W_TASKS[wTask].label,
        detail: '', target: 1, progress: 0, xp: 50,
        href: '#/ielts/writing/tiep-theo', suggestedKind: 'task' + wTask, unit: 'bài',
        minutes: IELTS_W_TASKS[wTask].minutes + 10,
      };
      wStep.detail = planStepDetail(wStep, k, c) + (wFocus ? ' · ' + focusNote + ', nên viết Task 2' : '');
      if (!fmToday && !(rmTask && rmTask.replacesW)) steps.push(wStep);
      const wre = fmToday ? null : redoStep('writing', 1);
      if (wre) steps.push(wre);
      // Phần sàn (Đợt 4a): mỗi ngày Part 1 + Part 2 có ghi âm; thứ Bảy, nếu tuần này chưa thi thử, thay bằng Giám khảo thử Part 1–3
      const mockDay = parseDay(k).getDay() === 6 && !ieltsSMockThisWeek(state.ielts, k);
      const sFocus = !!(ieFocus && ieFocus.skill === 'speaking');
      const sStep = mockDay ? {
        id: 'ielts_s', kind: 'ielts_s', group: 'ielts',
        label: 'Giám khảo thử Speaking: Part 1–3',
        detail: '', target: 3, progress: 0, xp: 60,
        href: '#/ielts/speaking/thi-thu/lam', suggestedKind: 'mock', unit: 'phần',
        minutes: 20,
      } : {
        // Khổ luyện 20/12: mỗi ngày đủ Part 1, 2 và 3 (trước đó Part 1 + 2, chỉ tuần tập trung Speaking mới có Part 3)
        id: 'ielts_s', kind: 'ielts_s', group: 'ielts',
        label: 'Nói hằng ngày: Part 1, 2 và 3 có ghi âm',
        detail: '', target: 3, progress: 0, xp: 55,
        href: '#/ielts/speaking/hang-ngay?p3=1', suggestedKind: 'daily3', unit: 'phần',
        minutes: 20,
      };
      sStep.detail = planStepDetail(sStep, k, c) + (sFocus && !mockDay ? ' · ' + focusNote : '');
      if (!fmToday) steps.push(sStep);
      // Nói lại phần đã chấm theo góp ý; tuần tập trung Speaking thì 2 lượt
      const sre = fmToday ? null : redoStep('speaking', sFocus ? 2 : 1);
      if (sre) steps.push(sre);
      steps.push(ngheStep());
      const va = vaStep();
      if (va) steps.push(va);
    }

    // 5b. Ôn tập: câu/bài MỚI cùng kiến thức cho các mục cũ đến hạn hoặc còn yếu (Phỏng vấn, DSA, Kotlin, IELTS).
    // 22/12: mỗi khu một bước. Mục IELTS làm nhanh (khoảng 2 phút) và về nhiều hơn nên có chỉ tiêu riêng, tồn càng nhiều giao càng nhiều.
    const rc = planReviewCounts(c, k);
    if (rc.ielts > 0) {
      const target = ieltsReviewTarget(rc.ielts);
      const otIe = {
        id: 'on_tap_ie', kind: 'on_tap_ie', group: 'ielts', label: 'Ôn tập IELTS: làm lại ' + target + ' mục tới hạn', detail: '',
        target, progress: 0, xp: clampNum(20 + target * 3, 25, 60), href: '#/on-tap/tiep-theo?khu=ielts', unit: 'mục', minutes: target * 2,
      };
      otIe.detail = planStepDetail(otIe, k, c);
      steps.push(otIe);
    }
    const otN = rc.total - rc.ielts;
    if (otN > 0) {
      const target = Math.min(otN, ON_TAP_CAP);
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

  // ---------- Hai khu (Đợt 1b, 18/12/2026) ----------
  // Khu IELTS ở index.html, khu Sự nghiệp (phỏng vấn, DSA, Kotlin, React Native, dự án, khóa luận) ở su-nghiep.html.
  // Hai khu dùng chung server và dữ liệu; đường dẫn cũ vẫn mở được ở cả hai tab, chỉ thanh bên và kế hoạch ngày tách riêng.
  const SPACES = ['ielts', 'career'];
  const SPACE_LABEL = { ielts: 'IELTS', career: 'Sự nghiệp' };
  const SPACE_PAGE = { ielts: 'index.html', career: 'su-nghiep.html' };
  const CAREER_ROUTES = ['phong-van', 'phong-van-cv', 'luong-du-an', 'ly-thuyet', 'dsa', 'thuat-toan', 'kotlin', 'react-native', 'du-an', 'lo-trinh', 'khoa-luan', 'on-tap'];
  // ---------------- 20/12: đề tự soạn, làm lại câu sai theo bước, vá lỗi hay lặp ----------------
  // Mẫu lỗi web tự nhận ra từ câu sai. Nghe, Đọc: so câu trả lời với đáp án. Viết, Nói: lấy từ sổ lỗi (bài AI đã chấm).
  const IELTS_FIX = [
    { id: 'trap', label: 'Bắt nhầm từ hoặc chi tiết', skills: ['listening'], tip: 'Nghe thấy một từ rồi chốt luôn, trong khi người nói đang sửa lại, so sánh hoặc nói về thứ khác.' },
    { id: 'number', label: 'Số, giờ, ngày, đánh vần', skills: ['listening'], tip: 'Sót hoặc lẫn chữ số, nhầm -teen với -ty, không kịp ghi khi nghe đánh vần.' },
    { id: 'plural', label: 'Số ít, số nhiều', skills: ['listening', 'reading', 'writing', 'speaking'], tip: 'Thiếu hoặc thừa -s. Nghe, Đọc mất trọn câu; Viết, Nói kéo điểm ngữ pháp.' },
    { id: 'wordform', label: 'Dạng từ', skills: ['listening', 'reading', 'writing', 'speaking'], tip: 'Đúng gốc từ nhưng sai dạng: dry và dried, economy và economic.' },
    { id: 'spelling', label: 'Chính tả', skills: ['listening', 'reading', 'writing'], tip: 'Biết từ nhưng viết sai một hai chữ.' },
    { id: 'limit', label: 'Quá số từ cho phép', skills: ['listening', 'reading'], tip: 'Đề ghi ONE WORD mà viết hai từ thì không được điểm.' },
    { id: 'para', label: 'Không nhận ra cách nói khác', skills: ['reading', 'listening'], tip: 'Bài dùng từ khác với câu hỏi nên bỏ qua đúng chỗ chứa đáp án.' },
    { id: 'ng', label: 'Nhầm với NOT GIVEN', skills: ['reading'], tip: 'FALSE khi bài nói ngược lại. NOT GIVEN khi bài không đủ thông tin để kết luận đúng hay sai.' },
    { id: 'scope', label: 'Bỏ sót từ giới hạn', skills: ['reading'], tip: 'Một chữ như all, only, most, always đổi cả câu từ đúng thành sai.' },
    { id: 'article', label: 'Mạo từ', skills: ['writing', 'speaking'], tip: 'Danh từ đếm được số ít luôn cần một từ đứng trước.' },
    { id: 'verb_form', label: 'Chia động từ', skills: ['writing', 'speaking'], tip: 'Thì, hòa hợp chủ vị, to V hay V-ing.' },
    { id: 'comma_splice', label: 'Nối câu bằng dấu phẩy', skills: ['writing'], tip: 'Hai câu trọn vẹn không nối nhau chỉ bằng một dấu phẩy.' },
    { id: 'preposition', label: 'Giới từ', skills: ['writing', 'speaking'], tip: 'Giới từ đi cố định với danh từ, động từ, tính từ.' },
    { id: 'collocation', label: 'Kết hợp từ', skills: ['writing', 'speaking'], tip: 'Từ đúng nghĩa nhưng người bản ngữ không ghép như vậy.' },
  ];
  const IELTS_FIX_IDS = IELTS_FIX.map(x => x.id);
  const IELTS_FIX_OF_CAT = { plural: 'plural', word_form: 'wordform', spelling: 'spelling', article: 'article', verb_form: 'verb_form', agreement: 'verb_form', comma_splice: 'comma_splice', preposition: 'preposition', collocation: 'collocation' };
  const IELTS_FIX_ROUND = 5, IELTS_FIX_PASS = 0.8, IELTS_FIX_WAIT = 3;   // mỗi vòng 5 câu mới, đúng từ 4; 3 ngày sau kiểm lại
  function ieltsFixDef(id) { return IELTS_FIX.find(x => x.id === id) || null; }

  function ieltsLev(a, b) {
    const x = String(a), y = String(b);
    let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
    for (let i = 1; i <= x.length; i++) {
      const cur = [i];
      for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[y.length];
  }
  const fixSing = w => (/ies$/.test(w) && w.length > 4 ? w.slice(0, -3) + 'y' : /(ch|sh|x|ss|z)es$/.test(w) ? w.slice(0, -2) : /s$/.test(w) && !/ss$/.test(w) && w.length > 2 ? w.slice(0, -1) : w);
  const fixStem = w => {
    let s = String(w).replace(/(ied|ier|iest|ily|iness)$/, 'y').replace(/(ically|ation|ition|ing|edly|ed|ment|ness|ful|less|ive|ion|ous|ity|ty|al|ic|er|or|ly|able|ible)$/, '');
    if (/([bdgklmnprt])\1$/.test(s)) s = s.slice(0, -1);
    return s.replace(/[ey]$/, '');
  };
  // Câu sai này thuộc mẫu lỗi nào. 'blank' = bỏ trống, 'map' = nhầm vị trí trên bản đồ (không có bài vá, luyện bằng dạng bản đồ)
  function ieltsDiagnose(o) {
    const x = o || {};
    const g0 = ieltsNorm(x.given);
    if (!g0) return 'blank';
    const keys = ieltsKeyVariants(x.key);
    const listening = x.skill !== 'reading';
    if (x.type === 'tfng' || x.type === 'ynng' || keys.some(k => /^(true|false|not given)$/.test(k))) {
      const g = IELTS_SHORT[g0] || g0;
      const kNG = keys.includes('not given'), gNG = g === 'not given';
      if (kNG) return 'ng';
      if (gNG) return keys.includes('false') || keys.includes('no') ? 'ng' : 'para';   // đúng là TRUE mà chọn NOT GIVEN: bài có nói, chỉ là nói cách khác
      return 'scope';
    }
    if (x.type === 'map') return 'map';
    if (keys.every(k => /^([a-z]|[ivx]+)$/.test(k))) return listening ? 'trap' : 'para';
    const nw = g0.split(' ').length;
    for (const k of keys) if (g0 !== k && fixSing(g0) === fixSing(k)) return 'plural';
    if ((x.words && nw > x.words) || keys.some(k => nw > k.split(' ').length && (' ' + g0 + ' ').includes(' ' + k + ' '))) return 'limit';
    if (x.trap && Object.keys(x.trap).some(t => ieltsNorm(t) === g0)) return listening ? 'trap' : 'para';
    if (/\d/.test(g0) || keys.some(k => /\d/.test(k))) return 'number';
    // cùng đuôi mà lệch một hai chữ là viết sai (goverment), khác đuôi mới là sai dạng từ (economy, economic)
    const near = k => Math.min(k.length, g0.length) >= 4 && ieltsLev(g0, k) <= (k.length >= 7 ? 2 : 1);
    if (keys.some(k => near(k) && g0.slice(-3) === k.slice(-3))) return 'spelling';
    for (const k of keys) {
      const a = fixStem(g0), b = fixStem(k);
      if (a.length >= 2 && (a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a))))) return 'wordform';
    }
    if (keys.some(near)) return 'spelling';
    return listening ? 'trap' : 'para';
  }

  // ----- Đề tự soạn -----
  function ieltsOwnQs(test, part) {
    const out = [];
    ((test && test.parts) || []).forEach((p, i) => {
      if (part !== null && part !== undefined && Number(part) !== i) return;
      (p.groups || []).forEach((g, gi) => (g.qs || []).forEach(q => out.push(Object.assign({}, q, { part: i, group: gi, type: g.type, words: g.words || 0 }))));
    });
    return out;
  }
  function ieltsOwnGrade(test, answers, part) {
    const ans = answers || {};
    const skill = test.skill === 'reading' ? 'reading' : 'listening';
    const items = ieltsOwnQs(test, part).map(q => {
      const given = String(ans[q.n] === undefined || ans[q.n] === null ? '' : ans[q.n]).trim();
      const ok = ieltsAnswerOk(given, q.a);
      return { n: q.n, part: q.part, type: q.type, given, key: q.a, ok, pat: ok ? '' : ieltsDiagnose({ skill, type: q.type, given, key: q.a, trap: q.trap, words: q.words }) };
    });
    const raw = items.filter(x => x.ok).length;
    return { raw, total: items.length, band: items.length === 40 ? ieltsBandFromRaw(skill, raw) : null, items };
  }
  function ieltsOwnRecord(ielts, test, o) {
    const st = normalizeIelts(ielts);
    const opt = o || {};
    const part = opt.part === null || opt.part === undefined ? null : Number(opt.part);
    const g = ieltsOwnGrade(test, opt.answers, part);
    const t = Number(opt.t) || Date.now();
    const run = {
      id: 'ts' + t.toString(36), t, day: isDay(opt.day) ? opt.day : dayKey(new Date(t)), skill: test.skill === 'reading' ? 'reading' : 'listening',
      set: test.id, name: test.name, part, mode: opt.mode === 'thi' ? 'thi' : 'luyen', seconds: Math.max(0, Math.round(Number(opt.seconds) || 0)),
      answers: Object.assign({}, opt.answers || {}), raw: g.raw, total: g.total, band: g.band,
      types: g.items.reduce((a, x) => { const c = a[x.type] || (a[x.type] = [0, 0]); c[1]++; if (x.ok) c[0]++; return a; }, {}),
      wrong: g.items.filter(x => !x.ok).map(x => ({ n: x.n, type: x.type, given: x.given, key: x.key, pat: x.pat })), redo: {},
    };
    return { ielts: Object.assign({}, st, { ownRuns: st.ownRuns.concat([run]).slice(-300), ownDraft: null }), run };
  }
  function ieltsOwnFind(ielts, id) { return normalizeIelts(ielts).ownRuns.find(x => x.id === id) || null; }
  // Làm lại một câu sai: lần đầu ghi vào lượt làm, mọi lần đều vào hộp ôn (đúng lên hộp, sai về hộp 1)
  function ieltsOwnRedo(ielts, runId, n, ok, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const key = runId + '#' + Number(n);
    const ownRuns = st.ownRuns.map(r => (r.id !== runId ? r : Object.assign({}, r, { redo: Object.assign({}, r.redo, { [n]: { ok: !!ok, day: k, n: ((r.redo && r.redo[n] && r.redo[n].n) || 0) + 1 } }) })));
    return Object.assign({}, st, { ownRuns, ownReview: Object.assign({}, st.ownReview, { [key]: srsRecord(st.ownReview[key], ok ? 4 : 1, k) }) });
  }
  function ieltsOwnReviewList(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const out = [];
    const taken = new Set();
    st.ownRuns.slice().reverse().forEach(r => r.wrong.forEach(w => {
      const qk = r.set + '#' + w.n;
      if (taken.has(qk)) return;   // cùng một câu sai ở nhiều lượt thì chỉ hỏi theo lượt mới nhất
      taken.add(qk);
      const srs = st.ownReview[r.id + '#' + w.n] || null;
      if (srs && srs.day === k) return;
      const reason = srs ? srsReviewReason(srs, k) : 'cau-sai';
      if (!reason) return;
      out.push({ runId: r.id, n: w.n, skill: r.skill, type: w.type, pat: w.pat, srs, reason, title: r.name + ' · câu ' + w.n,
        sub: IELTS_SKILLS[r.skill].label + ' · ' + ieltsTypeLabel(r.skill, w.type), href: '#/ielts/de/sua/' + encodeURIComponent(r.id) + '?cau=' + w.n });
    }));
    return out.sort((x, y) => (x.reason === y.reason ? 0 : x.reason === 'cau-sai' ? -1 : y.reason === 'cau-sai' ? 1 : 0) || srsSort(x, y));
  }
  function ieltsOwnBoxes(ielts) { return srsBoxCounts(Object.values(normalizeIelts(ielts).ownReview)); }

  // Kiểm một đề tự soạn: đủ 40 câu liền nhau, đáp án và cụm dẫn chứng có thật trong đúng câu được trỏ, bẫy hợp lệ. Trả mảng lỗi.
  const ROMANS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  function ieltsOwnEvidence(part, q) {
    if (part.lines) return (q.ev || []).map(i => part.lines[i] && part.lines[i][1]).filter(Boolean);
    return [q.ev, q.ev2].filter(Boolean).map(([l, i]) => { const p = part.paras.find(x => x.l === l); return p && p.s[i]; }).filter(Boolean);
  }
  // Hình của nhóm câu bản đồ, sơ đồ (22/12/2026): fig { ma, alt } trỏ tới hình cắt từ PDF sách trong hinh-sach.json (o.figs), không tự vẽ.
  function validateOwnTest(test, o) {
    const errs = [];
    const voices = (o && o.voices) || null, figs = (o && o.figs) || null;
    if (!test || !test.id || !IELTS_SKILLS[test.skill] || !Array.isArray(test.parts)) return ['thiếu id, skill hoặc parts'];
    const types = new Set((IELTS_TYPES[test.skill] || []).map(x => x.id));
    const letters = n => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    const flat = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
    let next = 1;
    test.parts.forEach(p => {
      const lb = p.id || '?';
      if (test.skill === 'listening') {
        if (!Array.isArray(p.lines) || p.lines.length < 8) return errs.push(lb + ': thiếu lời thoại');
        p.lines.forEach((l, i) => { if (!p.voices[l[0]]) errs.push(lb + ' dòng ' + i + ': người nói chưa có giọng'); if (l[1].length > 600) errs.push(lb + ' dòng ' + i + ': quá 600 ký tự'); });
        if (voices) Object.values(p.voices).forEach(v => { if (!voices.has(v)) errs.push(lb + ': giọng lạ ' + v); });
      } else if (!Array.isArray(p.paras) || p.paras.length < 5) return errs.push(lb + ': thiếu đoạn văn');
      (p.groups || []).forEach(g => {
        if (!types.has(g.type)) errs.push(lb + ': dạng lạ ' + g.type);
        if (!g.ins) errs.push(lb + ': nhóm ' + g.from + ' thiếu lời dặn');
        const nums = g.qs.map(q => q.n);
        if (g.map || g.dia) errs.push(lb + ': nhóm ' + g.from + ' có hình tự vẽ, phải dùng hình trong PDF sách (fig)');
        if (g.type === 'map' || g.type === 'diagram' || g.fig) {
          if (!g.fig || !g.fig.ma || !String(g.fig.alt || '').trim()) errs.push(lb + ': nhóm ' + g.from + ' thiếu hình trong sách (fig.ma, fig.alt)');
          else if (figs && !ieltsFigEntry(figs, g.fig.ma)) errs.push(lb + ': hình ' + g.fig.ma + ' không có trong hinh-sach.json');
        }
        if (g.type === 'map' && !(g.letters && g.letters.length) && !(g.box && g.box.length)) errs.push(lb + ': nhóm ' + g.from + ' thiếu các chữ cái để chọn');
        if (nums[0] !== g.from || nums[nums.length - 1] !== g.to) errs.push(lb + ': nhóm ' + g.from + '–' + g.to + ' không khớp số câu');
        if (g.body) { const inBody = [...g.body.join(' ').matchAll(/\{(\d+)\}/g)].map(m => +m[1]); if (inBody.join() !== nums.join()) errs.push(lb + ': chỗ trống trong bài tóm tắt không khớp câu ' + g.from + '–' + g.to); }
        g.qs.forEach(q => {
          const ql = 'câu ' + q.n;
          if (q.n !== next++) errs.push(ql + ': số câu không liền');
          if (!q.why) errs.push(ql + ': thiếu giải thích');
          const ev = ieltsOwnEvidence(p, q);
          const want = p.lines ? (q.ev || []).length : [q.ev, q.ev2].filter(Boolean).length;
          if (!ev.length || ev.length !== want) return errs.push(ql + ': dẫn chứng trỏ sai chỗ');
          const text = flat(ev.join(' '));
          if (!Array.isArray(q.pair) || q.pair.length !== 2) errs.push(ql + ': thiếu cặp diễn đạt');
          else if (g.type !== 'map') q.pair[1].split('…').map(flat).filter(Boolean).forEach(f => { if (!text.includes(f)) errs.push(ql + ': cụm "' + f + '" không có trong dẫn chứng'); });
          const opts = g.type === 'mcq' ? letters(q.opts.length) : g.type === 'headings' ? ROMANS.slice(0, g.box.length) : g.type === 'match-info' ? g.letters : g.type === 'map' && g.letters ? g.letters : g.box ? letters(g.box.length) : g.type === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : g.type === 'ynng' ? ['YES', 'NO', 'NOT GIVEN'] : null;
          if (opts) {
            if (!opts.includes(q.a)) errs.push(ql + ': đáp án ' + q.a + ' ngoài danh sách');
            Object.keys(q.trap || {}).forEach(k => { if (!opts.includes(k) || k === q.a) errs.push(ql + ': bẫy ' + k + ' không hợp lệ'); });
            if (g.type === 'match-info' && q.ev[0] !== q.a) errs.push(ql + ': đoạn chứa dẫn chứng khác đáp án');
          } else {
            const vs = String(q.a).split('/');
            if (!vs.some(v => text.includes(flat(v))) && !vs.some(v => /\d/.test(v))) errs.push(ql + ': đáp án không có trong dẫn chứng');
            if (!g.words) errs.push(ql + ': thiếu giới hạn số từ');
            else if (vs.some(v => v.split(/\s+/).length > g.words + (/\d|hundred|thousand|million/.test(v) ? 2 : 0))) errs.push(ql + ': đáp án dài hơn giới hạn');
            Object.keys(q.trap || {}).forEach(k => { if (ieltsAnswerOk(k, q.a)) errs.push(ql + ': bẫy ' + k + ' lại là đáp án đúng'); });
          }
          if (!ieltsAnswerOk(String(q.a).split('/')[0], q.a)) errs.push(ql + ': bộ chấm không nhận đáp án của chính nó');
        });
      });
    });
    if (next !== 41) errs.push('cần đúng 40 câu, đang có ' + (next - 1));
    return errs;
  }
  function validateFixItem(x) {
    if (!x || typeof x.q !== 'string' || !x.q.trim()) return 'thiếu câu hỏi';
    if (typeof x.why !== 'string' || !x.why.trim()) return 'thiếu giải thích';
    if (x.say && (!Array.isArray(x.say) || !x.say.length || x.say.some(l => !Array.isArray(l) || !l[1] || l[1].length > 600))) return 'lời đọc không hợp lệ';
    if (x.k === 'mcq') {
      if (!Array.isArray(x.opts) || x.opts.length < 3 || new Set(x.opts).size !== x.opts.length) return 'cần ít nhất 3 lựa chọn khác nhau';
      return Number.isInteger(x.a) && x.a >= 0 && x.a < x.opts.length ? '' : 'đáp án ngoài danh sách';
    }
    if (x.k === 'fix') {
      if (!Array.isArray(x.right) || !x.right.length || x.right.some(r => typeof r !== 'string' || !r.trim())) return 'thiếu cách sửa đúng';
      return ieltsFixAnswerOk({ kind: 'fix', right: x.right }, x.q) ? 'câu sai trùng câu đúng' : '';
    }
    if (x.k !== 'gap') return 'kiểu câu lạ: ' + x.k;
    if (!x.a || !x.q.includes('___')) return 'câu điền thiếu chỗ trống hoặc đáp án';
    if (x.ctx && !String(x.a).split('/').some(v => x.ctx.toLowerCase().includes(v.toLowerCase()))) return 'đáp án không có trong đoạn';
    return '';
  }
  function validateFixBank(data) {
    const errs = [], ids = new Set();
    ((data && data.banks) || []).forEach(b => {
      if (!ieltsFixDef(b.id)) errs.push('mẫu lỗi lạ: ' + b.id);
      if (!Array.isArray(b.rules) || b.rules.length < 2) errs.push(b.id + ': cần ít nhất 2 quy tắc');
      if (!Array.isArray(b.items) || b.items.length < IELTS_FIX_ROUND * 2) errs.push(b.id + ': cần ít nhất ' + IELTS_FIX_ROUND * 2 + ' câu (hai vòng)');
      (b.items || []).forEach(x => {
        if (!x.id || ids.has(x.id)) errs.push((x.id || b.id) + ': thiếu hoặc trùng id');
        ids.add(x.id);
        const m = validateFixItem(x);
        if (m) errs.push(x.id + ': ' + m);
      });
    });
    return errs;
  }

  // ----- Vá lỗi hay lặp -----
  // Mỗi bài làm góp các mẫu lỗi của nó
  function ieltsFixPieces(ielts) {
    const st = normalizeIelts(ielts);
    const out = [];
    const lr = (a, name, href) => {
      const pats = {};
      (a.wrong || []).forEach(w => {
        const p = w.pat || ieltsDiagnose({ skill: a.skill, type: w.type, given: w.given, key: w.key });
        (pats[p] || (pats[p] = [])).push({ n: w.n, given: w.given, key: w.key });
      });
      out.push({ t: Number(a.t) || 0, day: a.day, skill: a.skill, id: a.id, name, href, pats });
    };
    st.attempts.forEach(a => lr(a, a.name, '#/ielts/bai/' + encodeURIComponent(a.id)));
    st.ownRuns.forEach(a => lr(a, a.name + (a.part === null ? '' : ' · ' + (a.skill === 'reading' ? 'Bài ' : 'Part ') + (a.part + 1)), '#/ielts/de/ket-qua/' + encodeURIComponent(a.id)));
    ieltsErrPieces(st).forEach(p => {
      const pats = {};
      Object.keys(p.cats).forEach(c => { const f = IELTS_FIX_OF_CAT[c]; if (f) (pats[f] || (pats[f] = [])).push({ quote: p.cats[c].quote, fix: p.cats[c].fix }); });
      out.push({ t: p.t, day: dayKey(new Date(p.t || 0)), skill: p.src === 'speaking' ? 'speaking' : 'writing', id: p.id, name: p.src === 'speaking' ? 'Bài nói' : p.src === 'sentence' ? 'Viết câu' : 'Bài viết', href: '', pats });
    });
    return out.sort((a, b) => a.t - b.t);
  }
  // Trạng thái từng mẫu lỗi:
  //   tai-phat  đã vá mà bài làm mới lại sai · den-han  tới ngày kiểm lại · lap  từ 3 câu hoặc từ 2 bài trong 6 bài gần nhất
  //   dang-va   đã luyện mà chưa đạt · cho-kiem  đạt rồi, chờ kiểm lại · theo-doi  mới sai 1–2 câu · da-va  đạt cả lần kiểm lại
  const IELTS_FIX_ORDER = ['tai-phat', 'den-han', 'lap', 'dang-va', 'cho-kiem', 'theo-doi', 'da-va'];
  function ieltsFixBoard(ielts, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const pieces = ieltsFixPieces(st);
    return IELTS_FIX.map(def => {
      const mine = pieces.filter(p => p.pats[def.id]);
      const rec = st.fix[def.id] || null;
      const recent = pieces.filter(p => def.skills.includes(p.skill)).slice(-6).filter(p => p.pats[def.id]);
      const hits = recent.reduce((a, p) => a + p.pats[def.id].length, 0);
      const since = rec && rec.t ? mine.filter(p => p.t > rec.t).reduce((a, p) => a + p.pats[def.id].length, 0) : 0;
      let status = '';
      if (rec && rec.stage === 'da-va') status = since ? 'tai-phat' : 'da-va';
      else if (rec && rec.stage === 'cho-kiem') status = since >= 2 ? 'lap' : (rec.due <= k ? 'den-han' : 'cho-kiem');
      else if (hits >= 3 || recent.length >= 2) status = rec ? 'dang-va' : 'lap';
      else if (rec) status = 'dang-va';
      else if (hits) status = 'theo-doi';
      if (!status) return null;
      const examples = [];
      mine.slice().reverse().forEach(p => p.pats[def.id].forEach(e => { if (examples.length < 4) examples.push(Object.assign({ name: p.name, href: p.href, skill: p.skill }, e)); }));
      return { id: def.id, label: def.label, tip: def.tip, skills: def.skills, hits, total: mine.reduce((a, p) => a + p.pats[def.id].length, 0), pieces: mine.length, last: mine.length ? mine[mine.length - 1].day : '', status, due: rec ? rec.due || '' : '', rounds: rec && Array.isArray(rec.rounds) ? rec.rounds : [], examples };
    }).filter(Boolean).sort((a, b) => IELTS_FIX_ORDER.indexOf(a.status) - IELTS_FIX_ORDER.indexOf(b.status) || b.hits - a.hits || b.total - a.total);
  }
  const IELTS_FIX_TODO = ['tai-phat', 'den-han', 'lap', 'dang-va'];
  function ieltsFixTodo(ielts, today, skill) { return ieltsFixBoard(ielts, today).filter(x => IELTS_FIX_TODO.includes(x.status) && (!skill || x.skills.includes(skill))); }
  // Một vòng vá: chỉ lấy câu chưa từng gặp, xếp câu đúng kỹ năng đang sai lên trước. Hết câu mới thì fresh = false và trả câu từng sai rồi tới câu cũ.
  function ieltsFixPick(ielts, id, bank, size, skill) {
    const st = normalizeIelts(ielts);
    const seen = (st.fix[id] && st.fix[id].seen) || {};
    const n = size || IELTS_FIX_ROUND;
    const items = (bank || []).filter(x => x && x.id);
    const pref = a => (skill && Array.isArray(a.skills) && !a.skills.includes(skill) ? 1 : 0);
    const nw = items.filter(x => seen[x.id] === undefined).sort((a, b) => pref(a) - pref(b));
    if (nw.length >= n) return { items: nw.slice(0, n), fresh: true, left: nw.length - n };
    const old = items.filter(x => seen[x.id] !== undefined).sort((a, b) => seen[a.id] - seen[b.id]);
    return { items: nw.concat(old).slice(0, n), fresh: false, left: nw.length };
  }
  function ieltsFixRecord(ielts, id, results, today, t) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const prev = st.fix[id] || {};
    const rs = (results || []).filter(x => x && x.id);
    const score = rs.filter(x => x.ok).length;
    const pass = rs.length > 0 && score / rs.length >= IELTS_FIX_PASS;
    const seen = Object.assign({}, prev.seen || {});
    rs.forEach(x => { seen[x.id] = x.ok ? 1 : 0; });
    let stage = 'dang-va', due = '';
    if (pass && prev.stage === 'cho-kiem' && prev.due <= k) stage = 'da-va';
    else if (pass && prev.stage === 'cho-kiem') { stage = 'cho-kiem'; due = prev.due; }
    else if (pass) { stage = 'cho-kiem'; due = addDays(k, IELTS_FIX_WAIT); }
    const rec = { seen, stage, due, t: Number(t) || Date.now(), rounds: (Array.isArray(prev.rounds) ? prev.rounds : []).concat([{ day: k, score, total: rs.length }]).slice(-20) };
    return { ielts: Object.assign({}, st, { fix: Object.assign({}, st.fix, { [id]: rec }) }), pass, score, total: rs.length, stage, due };
  }
  function ieltsFixAnswerOk(item, given) {
    if (!item) return false;
    const kind = item.k || item.kind;
    if (kind === 'mcq') return String(given) === String(item.a);
    if (kind === 'fix') {
      const norm = s => ieltsNormSent(String(s || '')).replace(/\s+/g, ' ').trim();
      return (Array.isArray(item.right) ? item.right : [item.right]).some(r => norm(r) === norm(given));
    }
    return ieltsAnswerOk(given, item.a);
  }

  // ----- Trang kỹ năng: tỉ lệ đúng theo dạng, mức tuần, trạng thái module -----
  // Dòng "Tuần này" ở trang kỹ năng: đếm đúng các việc kế hoạch ngày giao cho kỹ năng đó. Part/Passage sách có hạn mức tuần
  // (ieltsLRDose) từ 01/01/2027; việc hằng ngày ghi mức mỗi ngày. [{ label, done, target|null, per|'' }]
  function ieltsWeekLine(ielts, settings, skill, today) {
    const st = normalizeIelts(ielts);
    const k = toDayKey(today === undefined ? dayKey() : today);
    const mon = weekKey(k);
    const inW = x => x && isDay(x.day) && x.day >= mon && x.day <= k;
    const main = k > IELTS_WARMUP.end;
    if (skill === 'listening' || skill === 'reading') {
      const q = main ? ((ieltsLRDose(st, settings || {}, k).skills[skill] || {}).quota || 0) : 0;
      const out = [{ label: skill === 'listening' ? 'Part đề' : 'Passage đề', done: ieltsWeekDone(st, skill, k), target: q || null, per: '' }];
      if (skill === 'listening') out.push({ label: 'câu nghe chép, nhại theo', done: st.ngheLog.filter(inW).length, target: null, per: IELTS_NGHE_DAILY + ' câu/ngày' });
      else out.push({ label: 'bài luyện đọc', done: st.rRuns.filter(inW).length, target: null, per: main ? '2 bài ngày không làm Passage, 1 bài ngày có Passage' : '1 bài/ngày' });
      return out;
    }
    if (skill === 'writing') return [{ label: 'bài viết', done: st.writing.filter(inW).length, target: null, per: main ? '1 bài mới/ngày, cộng viết lại bài đã chấm' : '' }, { label: 'câu với cụm mới', done: st.sentences.filter(inW).reduce((a, x) => a + x.texts.length, 0), target: null, per: main ? IELTS_SENT_DAILY + ' câu/ngày' : '' }];
    return [{ label: 'phần nói', done: st.speaking.filter(inW).length, target: null, per: main ? 'Part 1–3 mỗi ngày, cộng nói lại phần đã chấm' : '' }];
  }
  // Mức đạt một dạng câu Nghe, Đọc tính từ đích của kỹ năng: số câu đúng trên 40 của mốc band đó (band 8 là 35/40 nên cần 88%).
  function ieltsPassRate(skill) {
    const raws = (IELTS_BAND_ANCHORS[skill] || IELTS_BAND_ANCHORS.listening).filter(a => a[1] >= IELTS_TARGET[skill]).map(a => a[0]);
    return Math.ceil((100 * (raws.length ? Math.min(...raws) : 40)) / 40) / 100;
  }
  const IELTS_MODULE_PASS = { rate: Math.max(ieltsPassRate('listening'), ieltsPassRate('reading')), n: 20 };
  function ieltsTypeRows(ielts, skill) {
    const st = normalizeIelts(ielts);
    const log = {};
    const put = (t, type, ok, total) => { if (type && total) (log[type] || (log[type] = [])).push({ t, ok, total }); };
    st.attempts.filter(a => a.skill === skill).forEach(a => {
      const c = {};
      const bad = new Set((a.wrong || []).map(w => Number(w.n)));
      Object.keys(a.types || {}).forEach(n => {
        const key = st.tests[a.testId] && st.tests[a.testId].key;
        if (key && key[n] === undefined) return;
        if (a.section !== null && a.section !== undefined) { const sp = ieltsSectionSpec(skill, a.section, a.secQ); if (Number(n) < sp.from || Number(n) > sp.to) return; }
        const x = c[a.types[n]] || (c[a.types[n]] = [0, 0]);
        x[1]++; if (!bad.has(Number(n))) x[0]++;
      });
      Object.keys(c).forEach(type => put(a.t, type, c[type][0], c[type][1]));
    });
    st.ownRuns.filter(a => a.skill === skill).forEach(a => Object.keys(a.types || {}).forEach(type => put(a.t, type, a.types[type][0], a.types[type][1])));
    return (IELTS_TYPES[skill] || []).map(ty => {
      const l = (log[ty.id] || []).sort((a, b) => a.t - b.t);
      let ok = 0, n = 0;
      for (let i = l.length - 1; i >= 0 && n < IELTS_MODULE_PASS.n; i--) { ok += l[i].ok; n += l[i].total; }
      const first = l[0] || null;
      const sum = l.reduce((a, x) => [a[0] + x.ok, a[1] + x.total], [0, 0]);
      return { id: ty.id, label: ty.label, ok, n, rate: n ? ok / n : null, allOk: sum[0], all: sum[1], times: l.length,
        first: first && l.length > 1 ? first.ok / first.total : null, last: l.length > 1 ? l[l.length - 1].ok / l[l.length - 1].total : null,
        pass: n >= IELTS_MODULE_PASS.n && ok / n >= IELTS_MODULE_PASS.rate };
    });
  }
  function ieltsWeekDone(ielts, skill, today) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const d = new Date(k + 'T12:00:00');
    const mon = addDays(k, -((d.getDay() + 6) % 7));
    const inW = x => x && x.day >= mon && x.day <= k;
    if (skill === 'writing' || skill === 'speaking') return st[skill].filter(inW).length;
    const secs = IELTS_SKILLS[skill].sections.length;
    return st.attempts.filter(a => a.skill === skill && inW(a)).reduce((a, x) => a + (x.section === null || x.section === undefined ? secs : 1), 0)
      + st.ownRuns.filter(a => a.skill === skill && inW(a)).reduce((a, x) => a + (x.part === null ? secs : 1), 0);
  }
  // m: { types: [mã dạng], lessons: [mã bài] }, rows: ieltsTypeRows, read: mã bài đã đọc → { state: 'dat'|'yeu'|'dang-hoc'|'moi', ok, n }
  function ieltsModuleState(m, rows, read) {
    const rs = (rows || []).filter(r => (m.types || []).includes(r.id));
    const ok = rs.reduce((a, r) => a + r.ok, 0), n = rs.reduce((a, r) => a + r.n, 0);
    const opened = (m.lessons || []).some(l => read && read[l]);
    if (rs.length && rs.every(r => r.pass)) return { state: 'dat', ok, n };
    if (n >= 5 && ok / n < 0.7) return { state: 'yeu', ok, n };
    if (n || opened) return { state: 'dang-hoc', ok, n };
    return { state: 'moi', ok, n };
  }

  // Viết, Nói đạt một dạng khi chừng này đề mới gần nhất liên tiếp tới đích. Một đề dễ do may (đề dễ, AI chấm rộng tay), hai đề thì chắc hơn.
  const IELTS_PASS_RUN = 2;
  // Band của các đề mới đúng dạng, cũ trước mới sau. Chỉ tính lần đầu làm một đề, tự làm: viết lại, nói lại thì đã thấy bản sửa,
  // bài "Có hướng dẫn" thì đã được gợi ý ý và dàn bài, nên band cao hơn sức thật.
  function ieltsFreshBands(m, ielts, skill) {
    const S0 = skill === 'speaking', seen = new Set();
    return normalizeIelts(ielts)[S0 ? 'speaking' : 'writing'].filter(a => (S0
      ? Number(a.part) === Number(m.part)
      : Number(a.task) === Number(m.task) && (!(m.wtypes || []).length || m.wtypes.includes(a.type)))).sort((a, b) => a.t - b.t).filter(a => {
      const text = S0 ? (a.parts || []).map(p => p && p.question).join(' ') : a.prompt;
      const key = a.redoOf || a.bookRef || a.own || a.setId || String(text || '').toLowerCase().replace(/\s+/g, ' ').trim() || a.id;
      const again = !!a.redoOf || seen.has(key);
      seen.add(key);
      return !again && !a.guided && a.result && ieltsIsBand(a.result.band);
    }).map(a => Number(a.result.band));
  }
  const ieltsPassHit = (bands, target) => { let n = 0; while (n < IELTS_PASS_RUN && n < bands.length && bands[bands.length - 1 - n] >= target) n++; return n; };
  // Writing, Speaking: trạng thái module tính theo bài đã chấm đúng dạng đó. Đạt khi hai đề mới gần nhất đều tới đích kỹ năng.
  function ieltsWSModuleState(m, ielts, skill) {
    const st = normalizeIelts(ielts);
    const mine = st[skill === 'speaking' ? 'speaking' : 'writing'].filter(a => (skill === 'speaking'
      ? Number(a.part) === Number(m.part)
      : Number(a.task) === Number(m.task) && (!(m.wtypes || []).length || m.wtypes.includes(a.type)))).sort((a, b) => a.t - b.t);
    const graded = mine.filter(a => a.result && ieltsIsBand(a.result.band));
    const band = graded.length ? Number(graded[graded.length - 1].result.band) : null;
    const tgt = IELTS_TARGET[skill];
    const state = ieltsPassHit(ieltsFreshBands(m, st, skill), tgt) >= IELTS_PASS_RUN ? 'dat' : band !== null && band < tgt - 1 ? 'yeu' : mine.length ? 'dang-hoc' : 'moi';
    return { state, n: mine.length, band };
  }

  // ----- Bài đang luyện: đã đọc xong nhưng điểm luyện đúng dạng chưa tới đích (22/12) -----
  // l: bài trong lessons.json (Viết, Nói) hoặc lr-strategies.json (Nghe, Đọc). Bài tổng quan không gắn dạng nào thì nhìn cả Task, cả kỹ năng.
  // → { by: 'band', target, need, hit, bands, best, pass, unit } hoặc { by: 'rate', target, rate, ok, n, minN, pass }; bài không có đích thì null.
  function ieltsLessonAim(l, ielts, typeRows) {
    const sk = l && l.skill, target = IELTS_TARGET[sk];
    if (!target || sk === 'overall') return null;
    const st = normalizeIelts(ielts);
    if ((sk === 'listening' || sk === 'reading') && l.type) {
      const r = (typeRows || ieltsTypeRows(st, sk)).find(x => x.id === l.type) || { ok: 0, n: 0, pass: false };
      return { by: 'rate', target, rate: IELTS_MODULE_PASS.rate, ok: r.ok, n: r.n, minN: IELTS_MODULE_PASS.n, pass: !!r.pass };
    }
    let bands;
    if (sk === 'writing' || sk === 'speaking') bands = ieltsFreshBands(sk === 'writing' ? { task: l.task, wtypes: l.type ? [l.type] : [] } : { part: l.part }, st, sk);
    else {
      const seen = new Set();
      bands = st.attempts.filter(a => a.skill === sk && (a.section === null || a.section === undefined)).sort((a, b) => a.t - b.t)
        .filter(a => { const k = a.testId || a.id, again = seen.has(k); seen.add(k); return !again && !a.cong && ieltsAttemptBand(a) !== null; }).map(ieltsAttemptBand);
    }
    const hit = ieltsPassHit(bands, target);
    return { by: 'band', target, need: IELTS_PASS_RUN, hit, bands: bands.slice(-IELTS_PASS_RUN), best: bands.length ? Math.max(...bands) : null, pass: hit >= IELTS_PASS_RUN,
      unit: sk === 'writing' ? (l.type ? 'đề mới dạng này' : 'đề Task ' + l.task + ' mới') : sk === 'speaking' ? 'đề Part ' + l.part + ' mới' : 'đề đủ 40 câu' };
  }
  // Chữ hiện cho người học: badge ngắn ở cuối dòng, sub là điểm đang có, rule là luật rời khu này, now là điểm đang có để nối sau rule
  function ieltsAimText(aim) {
    if (!aim) return { badge: '', sub: '', rule: '', now: '' };
    if (aim.by === 'rate') {
      const need = Math.round(aim.rate * 100) + '%';
      return {
        badge: aim.pass ? 'đạt ' + need : aim.n ? Math.floor((100 * aim.ok) / aim.n) + '% / ' + need : 'cần ' + need,
        sub: aim.n ? 'Đúng ' + aim.ok + '/' + aim.n + ' câu gần nhất' + (aim.n < aim.minN ? ', cần ít nhất ' + aim.minN + ' câu' : '') : 'Chưa làm câu nào dạng này',
        rule: 'đúng từ ' + need + ' trong ít nhất ' + aim.minN + ' câu gần nhất của dạng này (mức band ' + ieltsBandText(aim.target) + ')',
        now: aim.n ? 'hiện đúng ' + aim.ok + '/' + aim.n + ' câu' : 'hiện chưa làm câu nào',
      };
    }
    const t = ieltsBandText(aim.target), b = aim.bands.map(ieltsBandText);
    return {
      badge: aim.pass ? 'đạt ' + t : aim.hit + '/' + aim.need + ' đề đạt ' + t,
      sub: !b.length ? 'Chưa có ' + aim.unit + ' nào được chấm'
        : (b.length === 1 ? 'Mới có 1 đề được chấm: ' : b.length + ' đề gần nhất: ') + b.join(', ') + (aim.best > Math.max(...aim.bands) ? ', cao nhất ' + ieltsBandText(aim.best) : ''),
      rule: aim.need + ' ' + aim.unit + ' gần nhất đều từ band ' + t,
      now: b.length ? 'hiện là ' + b.join(' và ') : 'hiện chưa có đề nào được chấm',
    };
  }
  // ix: { ws: [bài Viết, Nói], strategies: [bài chiến thuật] } → bài đã đọc mà chưa đạt, mới đọc trước. Kế hoạch ngày không đọc hàm này:
  // đọc xong là bước học bài của ngày đã xong. Tụt dưới đích thì bài tự quay lại, vì trạng thái luôn tính từ bài làm.
  function lessonsInTraining(state, ix) {
    const st = normalizeIelts(state && state.ielts), x = ix || {}, rows = {};
    const e = encodeURIComponent;
    const out = [];
    [].concat(Array.isArray(x.ws) ? x.ws : [], Array.isArray(x.strategies) ? x.strategies : []).forEach(l => {
      const day = l && l.id && st.readStrategies[l.id];
      if (!day) return;
      const lr = l.skill === 'listening' || l.skill === 'reading';
      if (lr && !rows[l.skill]) rows[l.skill] = ieltsTypeRows(st, l.skill);
      const aim = ieltsLessonAim(l, st, rows[l.skill]);
      if (!aim || aim.pass) return;
      out.push({
        id: l.id, skill: l.skill, title: String(l.title || ''), day: isDay(day) ? day : '', aim,
        href: lr ? '#/ielts/chien-thuat/' + e(l.id) : '#/ielts/' + l.skill + '/bai-hoc/' + e(l.id),
        practice: lr ? '#/ielts/lam/' + l.skill + (l.type ? '?dang=' + e(l.type) : '') : ieltsWSPlanHref(l.skill, l.skill === 'writing' ? l.task : l.part, { type: l.type || '' }),
      });
    });
    return out.map((v, i) => [v, i]).sort((a, b) => (a[0].day < b[0].day ? 1 : a[0].day > b[0].day ? -1 : a[1] - b[1])).map(v => v[0]);
  }

  // ----- Kho đề L/R: Part tự soạn rồi tới Part/Passage trong sách luyện -----
  // index: data/ielts/tu-soan/muc-luc.json · typesCache: bảng dạng câu AI đã đọc trong sách (chưa đọc thì types rỗng)
  function ieltsBankRows(ielts, skill, index, typesCache) {
    const st = normalizeIelts(ielts);
    const sk = skill === 'reading' ? 'reading' : 'listening';
    const secs = IELTS_SKILLS[sk].sections;
    const out = [];
    ((index && index.tests) || []).filter(x => x.skill === sk).forEach(x => (x.parts || []).forEach((p, i) => {
      const runs = st.ownRuns.filter(r => r.set === x.id && (r.part === i || r.part === null)).sort((a, b) => b.t - a.t);
      const r = runs[0] || null;
      const total = p.to - p.from + 1;
      const score = r ? { raw: total - r.wrong.filter(w => w.n >= p.from && w.n <= p.to).length, total, day: r.day } : null;
      out.push({ src: 'tu-soan', book: 'Tự soạn', test: x.id, name: x.name, part: i, label: secs[i][0], title: p.title, topic: p.topic || '', types: p.types || [], done: !!r, score, level: p.level || null, from: p.from, to: p.to,
        href: '#/ielts/de/lam/' + encodeURIComponent(x.id) + '?part=' + i, resultHref: r ? '#/ielts/de/ket-qua/' + encodeURIComponent(r.id) : '' });
    }));
    const done = ieltsDoneSections(st, sk);
    const cache = typesCache && typeof typesCache === 'object' ? typesCache : {};
    ieltsPracticeTests(st, sk).concat(ieltsOldTests(st, sk)).forEach(x => {
      const d = done[x.canon] || [];
      const whole = sk === 'listening' && (x.audio || []).filter(Boolean).length === 1;
      const skip = Array.isArray(x.skipSecs) ? x.skipSecs : [];
      const tmap = (cache[x.canon] && cache[x.canon].types) || {};
      const atts = st.attempts.filter(a => a.skill === sk && ieltsCanonTest(sk, a.name) === x.canon).sort((a, b) => b.t - a.t);
      const xs = ieltsSecs(sk, x.secQ);
      (whole ? [null] : secs.map((_, i) => i)).forEach(i => {
        if (i !== null && skip.includes(i)) return;
        const from = i === null ? 1 : xs[i][1], to = i === null ? IELTS_SKILLS[sk].questions : xs[i][2];
        const types = [];
        for (let q = from; q <= to; q++) if (tmap[q] && !types.includes(tmap[q])) types.push(tmap[q]);
        const a = atts.find(y => ieltsAttemptSections(y).includes(i === null ? 0 : i)) || null;
        const isDone = i === null ? d.length > 0 : d.includes(i);
        const nQ = to - from + 1 - ieltsQNums(x.missQ).filter(q => q >= from && q <= to).length;   // câu bản in bị mất thì không tính là làm đúng
        const score = a && !a.noKey ? { raw: nQ - (a.wrong || []).filter(w => w.n >= from && w.n <= to).length, total: nQ, day: a.day } : null;
        out.push({ src: 'sach', book: x.bookNum ? 'Cambridge ' + x.bookNum : (x.book || 'Sách khác'), test: x.id, name: x.name, part: i, label: i === null ? 'Cả đề' : secs[i][0], title: '', topic: '', types, done: isDone, score, noKey: !!x.noKey, self: !!x.selfKey, cong: !!x.cong, old: !!x.old, level: (x.level && i !== null && x.level[i]) || null, from, to,
          href: '#/ielts/lam/' + sk + '?lib=' + encodeURIComponent(x.id) + (i === null ? '' : '&sec=' + i), resultHref: a ? '#/ielts/bai/' + encodeURIComponent(a.id) : '' });
      });
    });
    return out;
  }
  // f: { src: ''|'tu-soan'|'sach', book, part: ''|số, type, cefr: ''|'B2'|'C1'…, all: hiện cả bài đã làm, old: chỉ đề cũ }. Đề cũ
  // (Cambridge 1–9) chỉ hiện khi chọn old hoặc chọn đúng quyển đó.
  function ieltsBankFilter(rows, f) {
    const o = f || {};
    return (rows || []).filter(r => (!o.src || r.src === o.src) && (!o.book || r.book === o.book)
      && (o.part === '' || o.part === undefined || o.part === null || r.part === Number(o.part))
      && (!o.type || r.types.includes(o.type)) && (!o.cefr || (!!r.level && r.level.cefr === o.cefr)) && (o.old ? !!r.old : !r.old || r.book === o.book) && (o.all || !r.done));
  }
  // Các quyển của kho kèm số phần và số đã làm, theo thứ tự trong kho: [{ book, total, done, noKey, old }]
  function ieltsBankBooks(rows) {
    const by = new Map();
    (rows || []).forEach(r => {
      const b = by.get(r.book) || { book: r.book, total: 0, done: 0, noKey: !!r.noKey, cong: !!r.cong, old: !!r.old };
      b.total++; if (r.done) b.done++;
      by.set(r.book, b);
    });
    return Array.from(by.values());
  }
  // Đề cũ trong Thư viện: Cambridge 1–9, đủ file để làm
  function ieltsOldTests(ielts, skill) {
    const st = normalizeIelts(ielts);
    const sk = skill === 'reading' ? 'reading' : 'listening';
    return Object.values(st.library).filter(x => x && x.skill === sk && ieltsIsOldTest(x.name) && (sk === 'reading' ? !!x.pdf : (x.audio || []).some(Boolean)))
      .map(x => Object.assign({}, x, { bookNum: ieltsBookNum(x.name), canon: ieltsCanonTest(sk, x.name), old: true }))
      .sort((a, b) => a.bookNum - b.bookNum || (Number(a.testNum) || 0) - (Number(b.testNum) || 0));
  }
  // Cả kho của một kỹ năng, để trang kỹ năng nói ngay có bao nhiêu và đã làm bao nhiêu. ctx như ieltsBankWorkload.
  // → { unit, total, done, rows: các hàng khối lượng, mock: { total, left } đề Cambridge 15+ để thi thử, old: { total, done } đề cũ }
  function ieltsBankSummary(ielts, skill, ctx) {
    const st = normalizeIelts(ielts);
    const c = ctx || {};
    const re = { listening: /-nghe$/, reading: /-doc$/, writing: /-viet(-\d)?$/, speaking: /-noi$/ }[skill] || /-nghe$/;
    const every = ieltsBankWorkload(st, c).filter(r => re.test(r.id)), rows = every.filter(r => !r.extra), more = every.filter(r => r.extra);
    const sum = (k, xs) => (xs || rows).reduce((a, r) => a + r[k], 0);
    const out = { unit: rows.length ? rows[0].unit : '', total: sum('total'), done: sum('done'), rows, extra: { total: sum('total', more), done: sum('done', more), cong: sum('total', more.filter(r => /^them-/.test(r.id))), duDoan: sum('total', more.filter(r => /^du-doan-/.test(r.id))) }, mock: { total: 0, left: 0 }, old: { total: 0, done: 0 } };
    if (skill === 'writing' || skill === 'speaking') {
      const list = ieltsBookWSList(st, skill, c.books);
      const mock = list.filter(x => x.use === 'mock'), old = list.filter(x => x.use === 'old');
      out.mock = { total: mock.length, left: mock.filter(x => !x.units.some(u => x.done[u])).length };
      out.old = skill === 'writing' ? { total: old.reduce((a, x) => a + x.units.length, 0), done: old.reduce((a, x) => a + x.units.filter(u => x.done[u]).length, 0) }
        : { total: old.length, done: old.filter(x => x.units.every(u => x.done[u])).length };
      return out;
    }
    const canons = new Set(Object.values(st.library).filter(x => x && x.skill === skill && ieltsBookUse(ieltsBookNum(x.book, x.name)) === 'mock').map(x => ieltsCanonTest(skill, x.name)));
    out.mock = { total: canons.size, left: ieltsRTCandidates(st, skill).length };
    ieltsBankRows(st, skill, null, {}).filter(r => r.old).forEach(r => { out.old.total++; if (r.done) out.old.done++; });
    return out;
  }
  // Đề Viết, Nói trong sách thành danh sách như Nghe, Đọc: mỗi Test một dòng, mỗi Task hoặc Part một nút.
  // cache: đề AI đã đọc { [ref]: { w1, w2, s1, s2, s3 } }; figs: hinh-sach.json, để biết dạng Task 1 mà không cần AI đọc.
  // → [{ ref, name, book, use, reserved, old, done, units: [{ u, label, done, note, type, href }] }], units chỉ gồm phần đề có.
  function ieltsBankWSRows(ielts, skill, books, cache, figs) {
    const W = skill === 'writing';
    const st = normalizeIelts(ielts);
    const read = cache && typeof cache === 'object' ? cache : {};
    return ieltsBookWSList(st, W ? 'writing' : 'speaking', books).map(x => {
      const it = read[x.ref] || {};
      const note = u => {
        if (W) { const t = ieltsWType(u, ieltsBookWType(x.ref, u, figs, read)); return t ? t.label : ''; }
        return u === 1 ? (it.s1 && it.s1.topic) || '' : u === 2 ? (it.s2 && it.s2.title) || '' : ((it.s3 && it.s3.topics) || []).join(', ');
      };
      const units = x.units.map(u => ({
        u, label: (W ? 'Task ' : 'Part ') + u, done: !!x.done[u], note: note(u), type: W ? ieltsBookWType(x.ref, u, figs, read) : '',
        href: '#/ielts/' + (W ? 'writing/lam?task=' : 'speaking/lam?part=') + u + '&nguon=sach&de=' + encodeURIComponent(x.ref),
      }));
      return { ref: x.ref, name: x.name, book: x.bookNum ? 'Cambridge ' + x.bookNum : (x.old ? 'Cambridge ' + ieltsBookNum(x.name) : x.book || 'Sách khác'), use: x.use, reserved: !!x.reserved, old: x.use === 'old', cong: !!x.cong, duDoan: x.duDoan || '', level: x.level || null, done: units.every(y => y.done), units };
    });
  }
  // Part chưa làm nên luyện cho một dạng câu: Part tự soạn trước (có giải thích từng câu), rồi tới sách
  function ieltsBankPick(rows, types) {
    const want = [].concat(types || []).filter(Boolean);
    const fresh = (rows || []).filter(r => !r.done && !r.old && !(want.length && r.noKey));   // luyện dạng thì cần đề chấm được
    if (!want.length) return fresh[0] || null;
    return fresh.find(r => r.types.some(x => want.includes(x))) || null;
  }

  // ----- Làm gì tiếp -----
  // Câu sai của đề tự soạn chưa làm lại lần nào, gom theo lượt làm (mới nhất trước)
  function ieltsOwnPending(ielts, skill) {
    const st = normalizeIelts(ielts);
    const seen = new Set();
    return st.ownRuns.slice().sort((a, b) => b.t - a.t).map(r => {
      if (skill && r.skill !== skill) return null;
      const left = r.wrong.filter(w => { const k = r.set + '#' + w.n; if (seen.has(k)) return false; seen.add(k); return !(r.redo && r.redo[w.n]); });
      return left.length ? { run: r, left: left.length, first: left[0].n } : null;
    }).filter(Boolean);
  }
  const ieltsRunName = r => r.name + (r.part === null ? '' : ' · ' + IELTS_SKILLS[r.skill].sections[r.part][0]);
  const IELTS_SKILL_SLUG = { listening: 'nghe', reading: 'doc', writing: 'viet', speaking: 'noi' };
  // Bài viết có hướng dẫn đã có chữ nào chưa (mới mở xem thì chưa tính là bài dở)
  const ieltsGuideStarted = g => !!g && [g.mine, g.own].concat(Object.values(g.outline || {}), Object.values(g.paras || {})).some(x => String(x || '').trim());
  const IELTS_SLUG_SKILL = { nghe: 'listening', doc: 'reading', viet: 'writing', noi: 'speaking' };
  const IELTS_SKILL_TEN = { listening: 'Nghe', reading: 'Đọc', writing: 'Viết', speaking: 'Nói' };
  // Một việc nên làm ngay cho một kỹ năng: bài dở → lỗi tới hạn → câu sai chưa chữa → lỗi đang lặp → dạng yếu nhất → module kế tiếp.
  // ctx: { today, index, typesCache, course (khoa-hoc.json), ws (viet-noi.json) } → { kind, label, why, href }
  function ieltsSkillNext(ielts, skill, ctx) {
    const st = normalizeIelts(ielts);
    const c = ctx || {};
    const k = c.today || dayKey();
    const lr = skill === 'listening' || skill === 'reading';
    if (lr && st.ownDraft && st.ownDraft.skill === skill) return { kind: 'do', label: 'Làm tiếp bài đang dở', why: st.ownDraft.name || '', href: '#/ielts/de/lam/' + encodeURIComponent(st.ownDraft.set) + (st.ownDraft.part === null || st.ownDraft.part === undefined ? '' : '?part=' + st.ownDraft.part) };
    if (lr && st.active && st.active.skill === skill) return { kind: 'do', label: 'Làm tiếp đề đang dở', why: ieltsLROpenName(st), href: '#/ielts/lam/' + skill };
    if (skill === 'writing' && st.wDraft && (st.wDraft.startedAt || String(st.wDraft.answer || '').trim())) return { kind: 'do', label: 'Viết tiếp bản nháp', why: ieltsWSLabel('writing', st.wDraft), href: '#/ielts/writing/lam' };
    if (skill === 'writing' && ieltsGuideStarted(st.wGuide)) return { kind: 'do', label: 'Viết tiếp bài có hướng dẫn', why: st.wGuide.topic || '', href: '#/ielts/viet/huong-dan/' + encodeURIComponent(st.wGuide.id) };
    // Chỉ nhắc lỗi đã gặp ở chính kỹ năng này (lỗi số nhiều ở bài Nghe không đẩy sang trang Nói)
    const mine = ieltsFixPieces(st).filter(p => p.skill === skill);
    const nHit = x => mine.reduce((a, p) => a + (p.pats[x.id] || []).length, 0);
    const todo = ieltsFixTodo(st, k, skill).filter(x => nHit(x) >= (x.status === 'lap' ? 2 : 1));
    const due = todo.find(x => x.status === 'tai-phat' || x.status === 'den-han');
    const fixHref = x => '#/ielts/va-loi/' + x.id;
    if (due) return { kind: 'va', label: (due.status === 'den-han' ? 'Kiểm lại: ' : 'Vá lại: ') + due.label, why: due.status === 'den-han' ? 'Bạn đã luyện đạt lỗi này, giờ kiểm lại bằng 5 câu mới.' : 'Lỗi này đã vá nhưng bài mới lại sai.', href: fixHref(due) };
    const pend = lr ? ieltsOwnPending(st, skill)[0] : null;
    if (pend) return { kind: 'chua', label: 'Chữa ' + pend.left + ' câu sai', why: ieltsRunName(pend.run), href: '#/ielts/de/ket-qua/' + encodeURIComponent(pend.run.id) };
    const lap = todo.find(x => x.status === 'lap' || x.status === 'dang-va');
    if (lap) return { kind: 'va', label: 'Vá lỗi: ' + lap.label, why: 'Sai ' + nHit(lap) + ' lần', href: fixHref(lap) };
    if (lr) {
      const rows = ieltsBankRows(st, skill, c.index, c.typesCache);
      const weak = ieltsTypeRows(st, skill).filter(r => r.n >= 5 && r.ok / r.n < 0.7).sort((a, b) => a.ok / a.n - b.ok / b.n);
      for (const w of weak) {
        const p = ieltsBankPick(rows, w.id);
        if (p) return { kind: 'dang', label: 'Luyện dạng ' + w.label, why: 'Mới đúng ' + w.ok + '/' + w.n + ' câu dạng này', href: p.href };
      }
      const tr = ieltsTypeRows(st, skill);
      for (const m of ((c.course || [])).filter(x => (x.types || []).length)) {
        if (ieltsModuleState(m, tr, st.readStrategies).state === 'dat') continue;
        const missing = m.types.filter(x => !tr.some(r => r.id === x && r.pass));
        const p = ieltsBankPick(rows, missing);
        if (p) return { kind: 'hoc', label: 'Học module: ' + m.title, why: 'Làm ' + p.name + ' · ' + p.label, href: p.href };
      }
      const any = ieltsBankPick(rows);
      return any ? { kind: 'hoc', label: 'Làm ' + any.label + ' tiếp theo', why: any.name, href: any.href } : { kind: 'hoc', label: 'Mở kho đề', why: 'Đã làm hết kho luyện hiện có', href: '#/ielts/ky-nang/' + IELTS_SKILL_SLUG[skill] + '?tab=kho' };
    }
    const rv = ieltsWSReviewList(st, k).find(x => x.skill === skill);
    if (rv) return { kind: 'lai', label: skill === 'writing' ? 'Viết lại một đề cũ' : 'Nói lại một đề cũ', why: rv.title, href: rv.href };
    if (skill === 'writing') {
      const t = ieltsNextWritingTask(st);
      const list = ieltsGuideFresh(st, c.ws && c.ws.writing, c.books);
      const p = list.find(x => x.task === t) || list[0];
      if (p) return { kind: 'hoc', label: 'Viết có hướng dẫn: Task ' + p.task, why: p.topic, href: '#/ielts/viet/huong-dan/' + encodeURIComponent(p.id) };
      return { kind: 'hoc', label: 'Viết một bài mới', why: 'Đề trong sách luyện', href: ieltsWSPlanHref('writing', t) };
    }
    const part = ieltsNextSpeakingPart(st);
    const said = new Set(st.sOne.map(x => x.id));
    const set = ((c.ws && c.ws.speaking) || []).find(x => !said.has(x.id + ':' + part + ':0'));
    if (set) return { kind: 'hoc', label: 'Nói từng câu: Part ' + part, why: part === 1 ? set.part1.theme : set.topic, href: '#/ielts/noi/cau/' + encodeURIComponent(set.id) + '?part=' + part };
    return { kind: 'hoc', label: 'Nói Part ' + part, why: 'Câu hỏi trong sách luyện', href: ieltsWSPlanHref('speaking', part) };
  }
  // "Hôm nay cần sửa gì": tối đa 3 việc lấy từ chính bài đã làm. Không có dữ liệu thì nói rõ kỹ năng nào chưa đo.
  function ieltsTodayFix(ielts, today, max) {
    const st = normalizeIelts(ielts);
    const k = today || dayKey();
    const out = [];
    const todo = ieltsFixTodo(st, k);
    const isDue = x => x.status === 'tai-phat' || x.status === 'den-han';
    const names = x => x.skills.filter(s => ieltsFixPieces(st).some(p => p.skill === s && p.pats[x.id])).map(s => IELTS_SKILL_TEN[s]).join(', ');
    todo.filter(isDue).slice(0, 1).concat(todo.filter(x => !isDue(x)).slice(0, 1)).forEach(x => out.push({
      kind: 'va', id: x.id, title: x.label, skills: names(x), href: '#/ielts/va-loi/' + x.id,
      why: x.status === 'den-han' ? 'Đến hạn kiểm lại bằng 5 câu mới' : x.status === 'tai-phat' ? 'Đã vá rồi lại sai ở bài mới' : 'Sai ' + x.hits + ' lần trong các bài gần đây',
      ex: x.examples[0] || null, cta: x.status === 'den-han' ? 'Kiểm lại' : 'Vá lỗi',
    }));
    const pend = ieltsOwnPending(st)[0];
    if (pend) out.push({ kind: 'chua', title: 'Chữa ' + pend.left + ' câu sai', skills: IELTS_SKILL_TEN[pend.run.skill], why: ieltsRunName(pend.run), href: '#/ielts/de/ket-qua/' + encodeURIComponent(pend.run.id), cta: 'Chữa bài' });
    ['listening', 'reading'].map(sk => ieltsTypeRows(st, sk).filter(r => r.n >= 5 && r.ok / r.n < 0.7).map(r => Object.assign({ skill: sk }, r))).reduce((a, b) => a.concat(b), [])
      .sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 1)
      .forEach(r => out.push({ kind: 'dang', title: 'Dạng ' + r.label, skills: IELTS_SKILL_TEN[r.skill], why: 'Mới đúng ' + r.ok + '/' + r.n + ' câu', href: '#/ielts/ky-nang/' + IELTS_SKILL_SLUG[r.skill] + '?tab=dang&dang=' + r.id, cta: 'Luyện dạng này' }));
    ['writing', 'speaking'].forEach(sk => {
      const s = ieltsWSStats(st, sk);
      const low = s.criteria.filter(x => x.avg !== null && x.avg < IELTS_TARGET[sk]).sort((a, b) => a.avg - b.avg)[0];
      if (low) out.push({ kind: 'tieu-chi', title: low.label, skills: IELTS_SKILL_TEN[sk], why: 'Tiêu chí thấp nhất, trung bình ' + low.avg.toFixed(1) + ' ở 5 bài gần nhất (AI ước lượng)', href: '#/ielts/ky-nang/' + IELTS_SKILL_SLUG[sk], cta: 'Xem cách luyện' });
    });
    const none = ['listening', 'reading', 'writing', 'speaking'].filter(sk => (sk === 'writing' || sk === 'speaking' ? !st[sk].length : !st.attempts.some(a => a.skill === sk) && !st.ownRuns.some(a => a.skill === sk)));
    if (none.length) out.push({ kind: 'chua-do', title: 'Chưa biết điểm yếu: ' + none.map(sk => IELTS_SKILL_TEN[sk]).join(', '), skills: '', why: 'Chưa có bài nào để phân tích. Làm một bài ngắn là web chỉ ra được chỗ cần sửa.', href: '#/ielts/ky-nang/' + IELTS_SKILL_SLUG[none[0]], cta: 'Bắt đầu với ' + IELTS_SKILL_TEN[none[0]] });
    return out.slice(0, max || 3);
  }

  // ----- So hai bản của cùng một đề Writing/Speaking -----
  function ieltsWSCompare(ielts, skill, rootId) {
    const root = ieltsWSFind(ielts, skill, rootId);
    if (!root) return null;
    const base = root.redoOf || root.id;
    const list = ieltsWSList(ielts, skill).filter(a => a.id === base || a.redoOf === base).sort((a, b) => a.t - b.t);
    const graded = list.filter(a => a.result && ieltsIsBand(a.result.band));
    if (graded.length < 2) return { versions: list, graded, crit: [], errs: null };
    const a = graded[graded.length - 2], b = graded[graded.length - 1];
    const defs = skill === 'speaking' ? IELTS_S_CRITERIA : IELTS_W_CRITERIA;
    const crit = defs.map(c => { const x = (a.result.bands || {})[c.key], y = (b.result.bands || {})[c.key]; return { key: c.key, label: c.label, short: c.short, a: ieltsIsBand(x) ? Number(x) : null, b: ieltsIsBand(y) ? Number(y) : null }; });
    const pieces = ieltsErrPieces(ielts);
    const cats = x => { const p = pieces.find(q => q.id === x.id); return p ? p.cats : {}; };
    const ca = cats(a), cb = cats(b);
    return { versions: list, graded, a, b, crit, errs: {
      fixed: Object.keys(ca).filter(x => !cb[x]).map(x => ({ cat: x, label: IELTS_ERR_CATS[x] })),
      still: Object.keys(ca).filter(x => cb[x]).map(x => ({ cat: x, label: IELTS_ERR_CATS[x], ex: cb[x] })),
      fresh: Object.keys(cb).filter(x => !ca[x]).map(x => ({ cat: x, label: IELTS_ERR_CATS[x], ex: cb[x] })),
    } };
  }
  // Nói từng câu: lưu từng lượt nói của một câu hỏi (tối đa 6 lượt một câu, 120 câu)
  function ieltsSayAdd(ielts, o) {
    const st = normalizeIelts(ielts);
    const old = st.sOne.find(x => x.id === o.id) || { id: o.id, q: o.q, part: o.part, tries: [] };
    const tries = (old.tries || []).concat([{ t: Number(o.t) || Date.now(), day: o.day || dayKey(), text: String(o.text || '').slice(0, 4000), seconds: Math.round(Number(o.seconds) || 0), speech: o.speech || null, fb: o.fb || null }]).slice(-6);
    return Object.assign({}, st, { sOne: st.sOne.filter(x => x.id !== o.id).concat([Object.assign({}, old, { q: o.q, part: o.part, tries })]).slice(-120) });
  }

  // Kiểm đề Writing, bộ câu hỏi Speaking tự soạn và file khóa học. Trả mảng lỗi. Task 1 có hướng dẫn đi theo đề trong sách:
  // book là mã đề, lời đề và hình lấy từ PDF trên máy người học nên file này không mang prompt hay số liệu. figs: hinh-sach.json.
  function validateOwnWS(d, figs) {
    const errs = [], ids = new Set(), books = new Set();
    const str = x => typeof x === 'string' && x.trim().length > 0;
    const uniq = x => { if (!str(x.id) || ids.has(x.id)) errs.push((x.id || '?') + ': thiếu hoặc trùng id'); ids.add(x.id); };
    const frames = (d && d.frames) || {};
    ((d && d.writing) || []).forEach(w => {
      uniq(w);
      if (!ieltsWType(w.task, w.type)) errs.push(w.id + ': dạng đề lạ ' + w.type);
      if (!str(w.topic) || (w.task === 2 && !str(w.prompt))) errs.push(w.id + ': thiếu đề');
      if (!Array.isArray(w.ask) || w.ask.length < 2 || !str(w.trap)) errs.push(w.id + ': thiếu phần phân tích đề');
      if (!ieltsGuideFrames(frames, w).length) errs.push(w.id + ': thiếu khung đoạn');
      if (w.task === 1) {
        if (w.charts || w.prompt) errs.push(w.id + ': Task 1 lấy lời đề và hình từ sách (book), không tự soạn số liệu hay chép đề');
        if (!str(w.book) || !str(w.bookName) || books.has(w.book)) errs.push(w.id + ': thiếu hoặc trùng đề trong sách (book, bookName)');
        else if (figs && ieltsBookWType(w.book, 1, figs) !== w.type) errs.push(w.id + ': ' + w.book + ' chưa có hình hoặc khác dạng trong hinh-sach.json');
        books.add(w.book);
        if (!Array.isArray(w.key) || w.key.length < 2) errs.push(w.id + ': thiếu đặc điểm chính');
      } else if (!Array.isArray(w.ideas) || w.ideas.length < 4 || w.ideas.some(x => x.length !== 3 || !x.every(str))) errs.push(w.id + ': thiếu gợi ý ý tưởng');
    });
    ((d && d.speaking) || []).forEach(s => {
      uniq(s);
      const okQ = (x, lb) => { if (!str(x.q) || !Array.isArray(x.ideas) || x.ideas.length < 2 || !Array.isArray(x.use) || !x.use.length) errs.push(s.id + ' ' + lb + ': thiếu câu hỏi hoặc gợi ý'); };
      if (!s.part1 || !str(s.part1.theme) || (s.part1.questions || []).length !== 4) errs.push(s.id + ': Part 1 cần 4 câu'); else s.part1.questions.forEach(x => okQ(x, 'Part 1'));
      if (!s.part2 || !/^Describe /.test(s.part2.title || '') || (s.part2.points || []).length !== 3 || !/^and explain/.test(s.part2.explain || '') || !(s.part2.ideas || []).length) errs.push(s.id + ': cue card không đủ');
      if ((s.part3 || []).length !== 4) errs.push(s.id + ': Part 3 cần 4 câu'); else s.part3.forEach(x => okQ(x, 'Part 3'));
    });
    return errs;
  }
  function validateCourse(d, lessonIds) {
    const errs = [], ids = new Set();
    ['listening', 'reading', 'writing', 'speaking'].forEach(sk => {
      const ms = (d && d.courses && d.courses[sk]) || [];
      if (!ms.length) errs.push(sk + ': chưa có module');
      const cover = new Set();
      ms.forEach(m => {
        if (!m.id || ids.has(m.id)) errs.push((m.id || sk) + ': thiếu hoặc trùng id');
        ids.add(m.id);
        if (!m.title || !m.goal) errs.push(m.id + ': thiếu tên hoặc mục tiêu');
        if (!(m.lessons || []).length) errs.push(m.id + ': chưa gắn bài giảng');
        (m.lessons || []).forEach(x => { if (!lessonIds.has(x)) errs.push(m.id + ': bài giảng không có thật: ' + x); });
        (m.types || m.wtypes || []).forEach(x => cover.add(x));
      });
      if (IELTS_TYPES[sk]) IELTS_TYPES[sk].forEach(t => { if (!cover.has(t.id)) errs.push(sk + ': chưa module nào dạy dạng ' + t.id); });
    });
    return errs;
  }

  const IELTS_ROUTES = ['ielts', 'tu-vung', 'ngu-phap'];
  function normSpace(s) {
    return s === 'career' ? 'career' : 'ielts';
  }
  // Khu của một đường dẫn hash; '' là trang dùng chung (Hôm nay, Lịch sử, Cài đặt).
  function routeSpace(hash) {
    const p0 = String(hash || '').replace(/^#?\/?/, '').split('?')[0].split('/').filter(Boolean)[0] || '';
    if (CAREER_ROUTES.includes(p0)) return 'career';
    // Từ vựng IT thuộc Sự nghiệp: trang ?scope=tech, game ôn bộ IT, Học / Lướt nhanh album IT (Đợt 3).
    if (p0 === 'tu-vung') {
      let h = String(hash || '');
      try { h = decodeURIComponent(h); } catch (e) { /* giữ nguyên */ }
      if (/[?&](scope=tech(&|$)|album=(__tech__(&|$)|Phỏng vấn IT\b))/.test(h)) return 'career';
    }
    if (IELTS_ROUTES.includes(p0)) return 'ielts';
    return '';
  }
  // Bước kế hoạch thuộc khu nào: Đi làm, Khóa luận, Ôn tập chung (phỏng vấn, DSA, Kotlin…) sang Sự nghiệp; còn lại là IELTS.
  function planStepSpace(step) {
    if (!step || typeof step !== 'object') return 'ielts';
    const g = step.group;
    if (g === 'job' || g === 'thesis' || g === 'review' || step.kind === 'thesis' || step.kind === 'motorola') return 'career';
    return 'ielts';
  }
  function filterPlanBySpace(steps, space) {
    const sp = normSpace(space);
    return (Array.isArray(steps) ? steps : []).filter(s => s && planStepSpace(s) === sp);
  }

  // Gom các bước của kế hoạch ngày theo loại việc để trang Hôm nay nhìn một lượt là thấy (22/12). Nhóm nào có bước đứng trước trong
  // kế hoạch thì nhóm đó đứng trước, thứ tự bước trong nhóm giữ nguyên.
  const PLAN_SECTION_LABEL = { 'tu-vung': 'Từ vựng', 'bai-moi': 'Kiến thức mới', 'ky-nang': 'Luyện kỹ năng', 'sua-on': 'Sửa lỗi và ôn lại', 'khoa-luan': 'Khóa luận', 'di-lam': 'Đi làm' };
  function planSectionOf(step) {
    const s = step || {}, kd = String(s.kind || '');
    if (s.group === 'thesis' || kd === 'thesis') return 'khoa-luan';
    if (['on_tap', 'on_tap_ie', 'ielts_yeu', 'ielts_va', 'ielts_wre', 'ielts_sre'].includes(kd)) return 'sua-on';
    if (s.group === 'job' || kd === 'motorola') return 'di-lam';
    if (kd === 'vocab' || kd === 'vocab_b1' || kd === 'vocab_it' || kd === 'vocab_new') return 'tu-vung';
    if (kd === 'grammar' || kd === 'ielts_bai') return 'bai-moi';
    return 'ky-nang';
  }
  function planSections(steps) {
    const out = [], by = {};
    (Array.isArray(steps) ? steps : []).forEach(s => {
      if (!s) return;
      const id = planSectionOf(s);
      if (!by[id]) { by[id] = { id, label: PLAN_SECTION_LABEL[id], steps: [], minutes: 0, minutesLeft: 0, done: 0 }; out.push(by[id]); }
      const g = by[id], m = Math.max(0, Number(s.minutes) || 0), t = Math.max(1, Number(s.target) || 1);
      g.steps.push(s);
      g.minutes += m;
      if (s.done) g.done++;
      else g.minutesLeft += Math.round(m * (1 - Math.min(1, Math.max(0, Number(s.progress) || 0) / t)));
    });
    return out;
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
    if (q.kind === 'vocab_b1') return 'Dọn hộp 1: ' + newTarget + ' từ hay quên (bản nhẹ)';
    if (q.kind === 'vocab_it') return 'Ôn ' + newTarget + ' từ IT đến hạn (bản nhẹ)';
    if (q.kind === 'vocab_new') return 'Học ' + newTarget + ' từ mới (bản nhẹ)';
    if (q.kind === 'grammar') return 'Ngữ pháp: luyện ' + newTarget + ' chủ điểm (bản nhẹ)';
    if (q.kind === 'thesis') return 'Khóa luận: ' + newTarget + ' phiên tập trung 50 phút (bản nhẹ)';
    if (q.kind === 'kotlin') return 'Kotlin: học ' + newTarget + ' bài (bản nhẹ)';
    if (q.kind === 'interview') return 'Phỏng vấn: trả lời ' + newTarget + ' câu mới (bản nhẹ)';
    if (q.kind === 'on_tap_ie') return 'Ôn tập IELTS: làm lại ' + newTarget + ' mục tới hạn (bản nhẹ)';
    if (q.kind === 'on_tap') return 'Ôn tập: làm ' + newTarget + ' mục cũ bằng câu/bài mới (bản nhẹ)';
    // Nhãn có ghi số việc thì đổi theo chỉ tiêu mới (22/12: trước đó giảm còn 15 câu mà nhãn vẫn ghi 30 câu)
    if (q.kind === 'ielts_s' && q.suggestedKind === 'daily3') return 'Nói hằng ngày: ' + newTarget + ' Part có ghi âm (bản nhẹ)';
    if (q.kind === 'ielts_va' && newTarget === 1) return base.replace(/ và \d+ kiểu nữa$/, '') + ' (bản nhẹ)';
    if (['ielts_nghe', 'ielts_sent', 'ielts_yeu', 'ielts_bai'].includes(q.kind)) return base.replace(new RegExp('(^|\\D)' + (Number(q.target) || 0) + '(?!\\d)'), (m, p) => p + newTarget) + ' (bản nhẹ)';
    return base + ' (bản nhẹ)';
  }
  // Bước còn giảm được: từ 2 việc trở lên. Bước 1 việc mà "giảm một nửa" thì không bớt gì, chỉ mất lượt đổi trong ngày.
  const canLighten = q => !!q && !q.done && q.kind !== 'motorola' && !String(q.kind).startsWith('ielts_diag') && (q.id === 'job' || (Number(q.target) || 1) > 1);
  function lightStepMinutes(q, newTarget) {
    if (q.kind === 'vocab' || q.kind === 'vocab_it') return Math.max(1, Math.round(newTarget / 6));
    if (q.kind === 'vocab_new') return Math.max(1, Math.round(1.2 * newTarget));
    if (q.kind === 'thesis') return newTarget * 50;
    const oldT = Math.max(1, Number(q.target) || 1);
    return Math.max(1, Math.round((Number(q.minutes) || 10) * (newTarget / oldT)));
  }

  // Đổi việc (1 lần/ngày):
  // - bước 'job' đổi sang loại Đi làm hợp lệ kế tiếp;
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
      if (!q || q.id !== questId || !canLighten(q)) return q;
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

  // 22/12: dấu của kế hoạch ngày (bản kế hoạch + các mục đang bật). Trùng dấu thì cả ngày giữ nguyên kế hoạch đã soạn;
  // khác dấu (bật/tắt mục, web lên bản kế hoạch mới) thì mới soạn lại một lần. Trước đó web tự hỏi "thiếu bước nào không", mà ngày
  // không có bước đề sách hay bài viết thì luôn bị coi là thiếu: mỗi lần mở trang lại soạn lại kế hoạch và ghi cả file dữ liệu.
  function dayPlanSig(set, extra) {
    const on = normalizeEnabledTracks(set && set.enabledTracks);
    return PLAN_V + ':' + Object.keys(on).filter(x => on[x]).sort().join(',') + (extra ? ':' + extra : '');
  }
  function dayPlanStale(day, sig) {
    return !day || !Array.isArray(day.quests) || !!day.preplanned || !(Number(day.planV) >= PLAN_V) || day.sig !== sig;
  }

  // Các bước có chỉ tiêu đếm theo phần CÒN LẠI (từ đến hạn, mục cần ôn, việc lộ trình chưa xong). Soạn lại giữa ngày thì phần còn lại
  // đã trừ phần vừa làm, nên bước đã bắt đầu phải giữ chỉ tiêu cũ; lấy chỉ tiêu mới thì ôn được nửa số từ đã báo xong (21/12: 174/174
  // trong khi sáng đó có 348 từ đến hạn).
  const PLAN_LEFT_KINDS = ['vocab', 'vocab_b1', 'vocab_it', 'vocab_new', 'on_tap', 'on_tap_ie', 'ielts_yeu', 'ielts_va', 'grammar', 'ielts_bai'];
  function keepStartedStep(prev, fq, opts) {
    if (!prev || !fq || prev.kind !== fq.kind || !PLAN_LEFT_KINDS.includes(fq.kind)) return null;
    const prog = Math.max(0, Number(prev.progress) || 0);
    if (!prev.done && prog <= 0) return null;
    const o = opts || {};
    const words = fq.kind === 'vocab' || fq.kind === 'vocab_b1' || fq.kind === 'vocab_it';
    if (o.vocab && fq.kind === 'vocab_new' && !prev.done) return null;   // vừa đổi số từ mới hay số phút trong Cài đặt: theo chỉ tiêu mới
    let target = Math.max(1, Number(prev.target) || 1);
    if (o.vocab && words && !prev.done) target = prog + Math.max(0, Number(fq.target) || 0);
    if (fq.kind === 'ielts_yeu') {
      if (prev.rmId !== fq.rmId) return null;   // lộ trình khác (lần thi thử mới): theo việc mới
      const F = Array.isArray(fq.taskIds) ? fq.taskIds : [], P = Array.isArray(prev.taskIds) ? prev.taskIds : [];
      const doneIds = P.filter(id => !F.includes(id)).slice(0, prog);
      const ids = P.filter(id => doneIds.includes(id) || F.includes(id));
      F.forEach(id => { if (ids.length < target && !ids.includes(id)) ids.push(id); });
      const next = ids.find(id => F.includes(id)) || ids[0] || fq.taskId;
      const nq = Object.assign({}, prev, { taskIds: ids.slice(0, target), taskId: next, href: '#/ielts/lo-trinh?viec=' + encodeURIComponent(next) });
      return nq;
    }
    const nq = Object.assign({}, prev, { href: fq.href || prev.href, target, progress: Math.min(target, prog) });
    if (target !== Number(prev.target)) {
      nq.label = String(prev.label || '').replace(/\d+/, String(target));
      nq.minutes = Math.max(1, Math.round(((Number(prev.minutes) || 1) * target) / Math.max(1, Number(prev.target) || 1)));
    }
    if (nq.progress >= target) nq.done = true;
    return nq;
  }
  // Chỗ bấm "Đi" của một bước: việc đang tới lượt lúc bấm, không phải việc đầu tiên lúc soạn kế hoạch
  function planStepHref(step, today, ctx) {
    if (!step) return '';
    const ie = ctx && ctx.state && ctx.state.ielts;
    if (step.kind === 'ielts_bai') {
      const next = lessonMix(ctx && ctx.lessonQueue)[0];
      return next ? next.href : step.href;
    }
    if (ie && step.kind === 'ielts_va') {
      const f = ieltsFixTodo(ie, today)[0];
      return f ? '#/ielts/va-loi/' + encodeURIComponent(f.id) : step.href;
    }
    if (ie && step.kind === 'ielts_yeu') {
      const rm = (Array.isArray(ie.roadmaps) ? ie.roadmaps : []).find(r => r && r.id === step.rmId);
      const ids = Array.isArray(step.taskIds) && step.taskIds.length ? step.taskIds : [step.taskId];
      const open = rm ? ids.map(id => (rm.tasks || []).find(x => x.id === id)).find(x => x && !x.doneDay) : null;
      return open ? '#/ielts/lo-trinh?viec=' + encodeURIComponent(open.id) : step.href;
    }
    return step.href || '';
  }

  // Chuyển ngày cũ (không có planV) hoặc cập nhật khi đổi Cài đặt sang kế hoạch mới nhưng vẫn GIỮ tiến độ.
  // opts.vocab: vừa đổi số từ mới hay số phút từ vựng trong Cài đặt.
  function upgradeDayPlan(day, fresh, opts) {
    const freshList = Array.isArray(fresh) ? fresh.map(q => Object.assign({}, q)) : [];
    if (!day || !Array.isArray(day.quests) || !day.quests.length) {
      return Object.assign({ rerolled: false, full: false, xp: 0 }, day || {}, { planV: PLAN_V, quests: freshList });
    }
    const isV2 = Number(day.planV) >= 2;
    const samePlan = Number(day.planV) >= PLAN_KEEP_V && !day.preplanned;   // soạn lại trong cùng một ngày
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

    // Lần đầu có bước Dọn hộp 1 riêng (bản 10): chỉ tiêu ôn cũ gồm cả từ hộp 1, nên lấy phần đã ôn cộng phần còn lại cho khỏi đếm hai lần
    const splitB1 = freshList.some(q => q && q.kind === 'vocab_b1') && !prevByKind.has('vocab_b1');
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
      const kept = samePlan && pKind && !usedKinds.has(pKind.kind) ? keepStartedStep(pKind, fq, splitB1 && fq.kind === 'vocab' ? Object.assign({}, opts, { vocab: true }) : opts) : null;
      if (kept) {
        out.push(Object.assign(kept, { id: fq.id }));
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
  const AHEAD_SKIP_KINDS = ['vocab', 'vocab_b1', 'vocab_it', 'on_tap', 'on_tap_ie', 'motorola', 'ielts_diag_w', 'ielts_diag_s', 'ielts_diag_l', 'ielts_diag_r'];   // bài đầu vào làm một lần, không làm trước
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
      first: isDay(entry.first) ? entry.first : '',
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
      first: firstTime ? k : prev.first,   // ngày luyện lần đầu ('' với dữ liệu trước 16/12/2026)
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
  // Ô tìm trong sổ từ: tìm trong từ, nghĩa, album. Gõ không dấu thì bỏ dấu cả hai bên, gõ có dấu thì phải đúng dấu.
  function wordSearchHit(w, query, albumTitle) {
    const q = String(query || '').normalize('NFC').toLowerCase().trim();
    if (!q) return true;
    const x = w || {}, fold = stripDiacritics(q) === q;
    return [x.word, x.meaning, x.album, albumTitle].some(v => (fold ? stripDiacritics(v) : String(v || '').normalize('NFC').toLowerCase()).includes(q));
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
    if (!(Number(n.n) > 0)) n.first = k;   // ngày học lần đầu: đếm bài mới của hôm nay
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

  // Chủ điểm chưa luyện lần nào cũng có hộp và ngày hạn (chia sẵn lúc đầu) nên từng bị đếm là "cần ôn" (133 mục dù mới luyện 7).
  // Cần ôn = đã luyện và tới hạn, hoặc được ưu tiên vì lỗi gần đây; còn lại là chưa luyện.
  const grammarIsReview = item => !!(item && (item.priority || (item.state && (item.state.priority || Number(item.state.n) > 0))));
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
    const review = dueItems.filter(grammarIsReview).length;
    const fresh = list.filter(t => !(Number(grammarEntry(t, grammarMap, k).n) > 0)).length;
    return { total: list.length, due: dueItems.length, review, fresh, priorityCount, mastered: boxes[4] + boxes[5], boxes };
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
      if (mode === 'review' && !(priIds.has(t.id) || st.priority || (Number(st.n) > 0 && st.due <= k))) return false;
      if (mode === 'new' && Number(st.n) > 0) return false;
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

  // ---------- Bài học ngữ pháp tự soạn (data/grammar/bai-hoc) ----------
  // Các cách viết được coi là một: bỏ dấu câu, hoa thường, dấu của chữ mượn (café), dạng rút gọn. 's là "is" hoặc "has", 'd là "had" hoặc "would".
  function grammarAnswerForms(s) {
    const base = normalizeText(stripDiacritics(String(s || '')));
    if (!base) return [];
    const out = new Set([normalizeGrammarSentence(base)]);
    const spread = (re, reps) => { Array.from(out).forEach(x => { if (re.test(x)) reps.forEach(r => out.add(x.replace(re, r))); }); };
    spread(/\b(he|she|it|that|there|who|what|where|here|let)'s\b/g, ['$1 is', '$1 has', '$1 us']);
    spread(/\b([a-z]+)'s\b/g, ['$1 is', '$1 has']);
    spread(/\b(i|you|he|she|it|we|they|who|there)'d\b/g, ['$1 had', '$1 would']);
    spread(/\b([a-z]+)n't\b/g, ['$1 not']);
    spread(/\b([a-z]+)'ll\b/g, ['$1 will']);
    spread(/\b([a-z]+)'ve\b/g, ['$1 have']);
    spread(/\b([a-z]+)'re\b/g, ['$1 are']);
    return Array.from(out);
  }
  const grammarSame = (a, b) => { const x = grammarAnswerForms(a); return grammarAnswerForms(b).some(y => x.includes(y)); };
  // Giữ dấu phẩy, chấm phẩy, chấm giữa câu thành từ riêng để so được (dấu cuối câu thì bỏ)
  const grammarPunct = s => String(s || '').trim().replace(/[.,;:!?\s]+$/, '').replace(/(\d)[.,](?=\d)/g, '$1').replace(/,/g, ' zphay ').replace(/;/g, ' zchamphay ').replace(/[.!?]/g, ' zcham ');
  // Đáp án chỉ khác câu sai ở dấu câu (comma splice…) thì phải so cả dấu câu
  const grammarPunctOnly = (q, a) => q.type === 'fix' && grammarSame(a, q.q);
  function grammarPunctMatters(q) { return !!q && (Array.isArray(q.answer) ? q.answer : [q.answer]).some(a => grammarPunctOnly(q, a)); }
  function grammarLessonOk(q, user) {
    const u = grammarAnswerForms(user);
    if (!q || !u.length) return false;
    let list = (Array.isArray(q.answer) ? q.answer : [q.answer]).filter(Boolean).map(String);
    if (q.type === 'mcq') return list.includes(String(user));
    let typed = user;
    if (q.type === 'gap' && /_{3,}/.test(String(q.q))) {
      // Gõ phần điền, hoặc gõ nguyên câu đã điền (bỏ gợi ý trong ngoặc ngay sau chỗ trống).
      // Câu tiếng Anh có thể nằm trong ngoặc kép hoặc sau dấu →, phần dẫn tiếng Việt không phải gõ.
      const whole = String(q.q).replace(/(_{3,})\s*\([^)]*\)/, '$1');
      const quoted = (whole.match(/“[^”]*”/g) || []).find(x => /_{3,}/.test(x));
      const sent = quoted ? quoted.slice(1, -1) : whole.split('→').find(x => /_{3,}/.test(x));
      // Chữ ngay trước chỗ trống dính vào dạng rút gọn: "I ___" thì gõ "'ll carry" hay "I'll carry" đều được
      const prev = (sent.split(/_{3,}/)[0].match(/([A-Za-z]+)\s*$/) || [])[1] || '';
      const full = list.map(a => sent.replace(/_{3,}/, () => a)).concat(list.map(a => whole.replace(/_{3,}/, () => a)));
      if (prev) {
        if (/^\s*['’‘](ll|s|re|ve|d|m)\b/i.test(user)) typed = prev + String(user).trim();
        list.slice().forEach(a => full.push(prev + ' ' + a));
      }
      list = list.concat(full);
    }
    return list.some(a => grammarPunctOnly(q, a) ? grammarSame(grammarPunct(a), grammarPunct(typed)) : grammarSame(a, typed));
  }
  // Chấm cả bài: answers[i] là chuỗi người học chọn hoặc gõ. log có dạng của lượt luyện cũ nên trang lịch sử đọc được ngay.
  function grammarLessonGrade(lesson, answers) {
    const qs = (lesson && Array.isArray(lesson.practice)) ? lesson.practice : [];
    const ans = Array.isArray(answers) ? answers : [];
    const log = qs.map((q, i) => {
      const user = String(ans[i] || '').trim();
      const ok = grammarLessonOk(q, user);
      const sentence = String(q.q).replace(/_{3,}/, '____');
      const old = q.type === 'mcq' ? { type: 'mcq', sentence, options: q.options, answer: q.options.indexOf(q.answer[0]) }
        : q.type === 'gap' ? { type: 'cloze', sentence, answer: q.answer[0] }
          : { type: 'rewrite', original: sentence, answer: q.answer[0] };
      return { q: old, ok, score: ok ? 1 : 0, user, why: String(q.why || '') };
    });
    const ok = log.filter(x => x.ok).length;
    return Object.assign({ ok, blank: log.filter(x => !x.user).length, log }, { result: grammarSessionOutcome(ok, qs.length || 1) });
  }

  // ---------- Bài kỹ năng (data/ielts/bai-hoc, 22/12): cùng cách chấm và xếp hộp với bài ngữ pháp ----------
  // Mỗi bài mỗi ngày tính điểm một lần. Từ 2/3 số câu đúng thì lên hộp, đúng hết ngay lần đầu thì vào thẳng hộp 3.
  // answers: câu trả lời theo thứ tự câu, để lần sau mở lại xem được bài làm
  function skillLessonRecord(ielts, id, ok, total, today, answers) {
    const st = normalizeIelts(ielts), k = today || dayKey(), prev = st.baiHoc[id];
    if (!id || (prev && prev.day === k)) return { ielts: st, entry: prev || null, prev: prev || null, counted: false };
    const o = grammarSessionOutcome(ok, total).outcome;
    const srs = srsRecord(prev, o === 'up' ? (ok >= total ? 5 : 4) : o === 'hold' ? 3 : 2, k);
    const pct = Math.round((100 * ok) / Math.max(1, total));
    const entry = Object.assign(srs, { ok, total, best: Math.max(pct, (prev && Number(prev.best)) || 0) });
    if (Array.isArray(answers)) entry.a = answers.map(x => String(x || '').slice(0, 300));
    return { ielts: Object.assign({}, st, { baiHoc: Object.assign({}, st.baiHoc, { [id]: entry }) }), entry, prev: prev || null, counted: true };
  }
  // 'chua' chưa học · 'den-han' tới hạn ôn · 'con-yeu' đang ở hộp 1 · 'nho' đã học, chưa tới hạn
  function skillLessonState(entry, today) {
    if (!entry || !entry.box) return 'chua';
    return srsReviewReason(entry, today) || 'nho';
  }
  // Bài đã học cần ôn: đến hạn trước, rồi hộp thấp trước
  function skillLessonReview(ielts, lessons, today) {
    const map = normalizeIelts(ielts).baiHoc;
    return (lessons || []).filter(l => l && map[l.id]).map(l => ({ lesson: l, srs: map[l.id], reason: srsReviewReason(map[l.id], today) })).filter(x => x.reason).sort(srsSort);
  }
  // Mã các bài kỹ năng cần ôn mà hôm nay chưa làm (cho bước Ôn tập của kế hoạch ngày, không cần mục lục)
  function skillLessonDue(ielts, today) {
    const k = today || dayKey(), map = normalizeIelts(ielts).baiHoc;
    return Object.keys(map).filter(id => map[id] && map[id].day !== k && srsReviewReason(map[id], k));
  }
  // Khối lượng bài học còn lại để chia lịch. ix: { grammar: mục lục bài ngữ pháp, skill: mục lục bài kỹ năng, strategies: [bài chiến thuật], ws: [bài Writing/Speaking],
  // errors: [bài sổ lỗi], pron: [câu phát âm], units: [unit trong Tủ sách { key: mã sách, n: số unit }] }. Thiếu mục nào thì bỏ dòng đó. minPer là số phút cho một đơn vị.
  function lessonWorkload(state, ix) {
    const s = state || {}, x = ix || {}, ie = normalizeIelts(s.ielts), g = s.grammar && typeof s.grammar === 'object' ? s.grammar : {};
    const avg = (ls, d) => { const m = ls.map(l => Number(l.min)).filter(n => n > 0); return m.length ? Math.round(m.reduce((a, b) => a + b, 0) / m.length) : d; };
    const out = [];
    const add = (id, label, unit, xs, isDone, minPer, href) => { if (Array.isArray(xs) && xs.length) out.push({ id, label, unit, total: xs.length, done: xs.filter(isDone).length, minPer, href }); };
    const gl = x.grammar && Array.isArray(x.grammar.lessons) ? x.grammar.lessons : [], gt = (x.grammar && x.grammar.topics) || {};
    // Bài gắn nhiều chủ điểm: học một lần là các chủ điểm cùng lên lịch, nên có một chủ điểm đã luyện là bài đã học
    const seen = new Set(Object.keys(gt).filter(t => g[t] && Number(g[t].n) > 0).map(t => gt[t]));
    add('ngu-phap', 'Bài ngữ pháp', 'bài', gl, l => seen.has(l.id), avg(gl, 12), '#/ngu-phap');
    const sk = x.skill && Array.isArray(x.skill.lessons) ? x.skill.lessons : [];
    [['writing', 'Bài kỹ năng Viết'], ['speaking', 'Bài kỹ năng Nói'], ['reading', 'Bài kỹ năng Đọc'], ['listening', 'Bài kỹ năng Nghe'], ['phat-am', 'Bài phát âm'], ['tu-vung', 'Bài cách dùng từ']].forEach(([k, label]) => {
      const ls = sk.filter(l => l.skill === k);
      add('ky-nang-' + k, label, 'bài', ls, l => !!ie.baiHoc[l.id], avg(ls, 12), '#/ielts/bai-hoc?ky-nang=' + k);
    });
    // Bài chiến thuật, bài Writing/Speaking theo dạng đề và unit sách là bài đọc: đã đọc thì tính xong
    add('chien-thuat', 'Bài chiến thuật Nghe, Đọc', 'bài', x.strategies, l => !!ie.readStrategies[l.id], 10, '#/ielts/chien-thuat');
    add('dang-de', 'Bài theo dạng đề Viết, Nói', 'bài', x.ws, l => !!ie.readStrategies[l.id], 12, '#/ielts/bai-hoc');
    add('so-loi', 'Bài sửa lỗi hay gặp', 'bài', x.errors, l => !!ie.errPractice[l.id], 8, '#/ielts/so-loi');
    add('phat-am-cau', 'Câu luyện phát âm', 'câu', x.pron, i => !!ie.pronReview['p:' + i.id], 1, '#/ielts/phat-am');
    add('unit-sach', 'Unit trong Tủ sách', 'unit', x.units, u => !!ie.units[ieltsUnitId(u.key, u.n)], 30, '#/ielts/sach');
    return out;
  }

  // Hàng bài chưa học cho bước "Học bài mới" của ngày: { id, kind, title, href, min, level }, cùng cách tính "đã học" với lessonWorkload.
  // Bài ngữ pháp có bước riêng trong kế hoạch; câu phát âm và unit Tủ sách không nằm trong hàng này.
  function lessonQueue(state, ix) {
    const s = state || {}, x = ix || {}, ie = normalizeIelts(s.ielts), e = encodeURIComponent, out = [];
    const push = (kind, xs, isDone, href, min) => (Array.isArray(xs) ? xs : []).forEach(l => {
      if (l && l.id && !isDone(l)) out.push({ id: l.id, kind, title: String(l.title || l.label || ''), href: href(l), min: Number(l.min) || min, level: l.level || null });
    });
    const read = l => !!ie.readStrategies[l.id];
    const sk = x.skill && Array.isArray(x.skill.lessons) ? x.skill.lessons.filter(Boolean) : [];
    push('dang-de', x.ws, read, l => '#/ielts/' + l.skill + '/bai-hoc/' + e(l.id), 12);
    push('chien-thuat', x.strategies, read, l => '#/ielts/chien-thuat/' + e(l.id), 10);
    Array.from(new Set(sk.map(l => l.skill))).forEach(k => push('ky-nang-' + k, sk.filter(l => l.skill === k), l => !!ie.baiHoc[l.id], l => '#/ielts/bai-hoc/' + e(l.id), 12));
    push('so-loi', x.errors, l => !!ie.errPractice[l.id], l => '#/ielts/so-loi/' + e(l.id), 8);
    return out;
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
    if (m.lesson) out.lesson = String(m.lesson);   // bài học trên web: lần sau mở lại xem được bài làm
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
    { topicId: 'bo-sung-cum-tu-neu-y-kien', topic: 'Nêu ý kiến', segments: ['In my opinion,', 'I think that', 'flexible hours', 'boost employee morale.'], error_index: 1, fixes: ['it is clear that', 'that I think', 'thinking that', 'I am think that'], fix_answer: 0, explain_vi: 'Tránh lặp ý "In my opinion, I think..."; sau "In my opinion," đi thẳng vào mệnh đề chính.' },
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

  // ---------------- Học từ mới & kho IELTS (mục 4) ----------------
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

  // ---------------- Lộ trình từ vựng 4 tầng (thiết kế lại IELTS, Đợt 3) ----------------
  // Tầng tính theo chữ của từ có nằm trong danh sách gốc hay không (NGSL, NAWL, 20 chủ đề IELTS, cụm chức năng),
  // không theo album: từ NGSL nhập từ album đề tài vẫn ở tầng 1. Từ IT thuộc khu Sự nghiệp; từ còn lại vào Kho mở rộng.
  const VOCAB_PATH_KEY = '__lo_trinh__';
  const VOCAB_TIER_IT = -1;
  const VOCAB_TIER_KHO = 0;
  const VOCAB_TIERS = [
    { tier: 1, label: 'Nền', desc: 'Từ lõi NGSL bạn chưa biết' },
    { tier: 2, label: 'Học thuật', desc: 'NAWL, cho Reading và Writing' },
    { tier: 3, label: '20 chủ đề IELTS', desc: 'Từ, collocation và idiom cho Speaking' },
    { tier: 4, label: 'Cụm theo chức năng', desc: 'Tả xu hướng, so sánh, nêu quan điểm, nguyên nhân và kết quả' },
    // 19/12: tầng 5–6 cho người học đi hết bốn tầng đầu vẫn còn từ để học tới lúc thi (đích 7.5 ≈ C1).
    { tier: 5, label: 'Phrasal verb', desc: '150 phrasal verb hay gặp nhất (PHaVE), rồi phrasal verb B2–C1 của EVP' },
    { tier: 6, label: 'Từ B2–C1', desc: 'Từ đơn theo Oxford 5000, CEFR-J, Octanove: B1 hỏi nhanh, rồi B2, C1; không lấy C2' },
    // 22/12: cụm B2–C1 của English Vocabulary Profile người học đã tải (server/evp-albums.js); chưa tải thì tầng này trống.
    { tier: 7, label: 'Cụm B2–C1', desc: 'Cụm từ B2, rồi C1 của English Vocabulary Profile (Cambridge)' },
  ];
  const VOCAB_IELTS_PREFIX = 'IELTS · ';
  const VOCAB_FUNC_PREFIX = 'Cụm chức năng · ';
  const VOCAB_PV_PREFIX = 'Phrasal verb · ';
  const VOCAB_EVP_PREFIX = 'EVP · ';
  const VOCAB_EVPC_PREFIX = 'Cụm EVP · ';
  const VOCAB_CEFR_RANK = { B1: 1, B2: 2, C1: 3 };
  // Tầng có bước Hỏi nhanh (biết / chưa biết) trước khi vào bài: tầng 1 (NGSL), và từ B1 của tầng 6.
  function vocabNeedsQuick(w, tier, sets) {
    if (tier === 1) return true;
    return tier === 6 && !!(sets && sets.cefr && sets.cefr.get(normalizeText(w && w.word)) === 'B1');
  }
  const VOCAB_LESSON_SIZE = 10;
  const VOCAB_WEEK_SHARE = 0.3;
  // path = { ngsl, nawl, ielts, func, pv, cum, cefr }: mảng chữ của từng tầng (server gửi kèm /api/wordlists);
  // cefr là { từ: 'B1' | 'B2' | 'C1' } của album đề tài (tầng 6).
  function vocabPathSets(path) {
    const p = path && typeof path === 'object' ? path : {};
    const mk = a => new Set((Array.isArray(a) ? a : []).map(x => normalizeText(x)).filter(Boolean));
    const cefr = new Map();
    if (p.cefr && typeof p.cefr === 'object') Object.keys(p.cefr).forEach(w => { const k = normalizeText(w); const L = String(p.cefr[w] || ''); if (k && VOCAB_CEFR_RANK[L]) cefr.set(k, L); });
    return { ngsl: mk(p.ngsl), nawl: mk(p.nawl), ielts: mk(p.ielts), func: mk(p.func), pv: mk(p.pv), cum: mk(p.cum), cefr };
  }
  function vocabTierOf(w, sets) {
    if (!w) return VOCAB_TIER_KHO;
    if (isTechWord(w)) return VOCAB_TIER_IT;
    const alb = String(w.album || '');
    if (alb.indexOf(VOCAB_FUNC_PREFIX) === 0) return 4;
    const s = sets || {};
    const k = normalizeText(w.word);
    // Album IELTS 20 chủ đề: chỉ từ có trong Oxford 5000/OPAL (sets.ielts) là tầng 3; từ chuyên đề ngoài danh sách
    // xếp theo chữ như mọi từ khác (NGSL, NAWL…), không khớp đâu thì về Kho mở rộng.
    if (alb.indexOf(VOCAB_IELTS_PREFIX) === 0 && (!s.ielts || !s.ielts.size || s.ielts.has(k))) return 3;
    if (!k) return VOCAB_TIER_KHO;
    if (s.ngsl && s.ngsl.has(k)) return 1;
    if (s.nawl && s.nawl.has(k)) return 2;
    if (s.ielts && s.ielts.has(k)) return 3;
    if (s.func && s.func.has(k)) return 4;
    if (alb.indexOf(VOCAB_PV_PREFIX) === 0 || w.kind === 'pv' || (s.pv && s.pv.has(k))) return 5;
    if (s.cefr && s.cefr.has(k)) return 6;
    if (alb.indexOf(VOCAB_EVP_PREFIX) === 0) return 6;
    if (alb.indexOf(VOCAB_EVPC_PREFIX) === 0 || (s.cum && s.cum.has(k))) return 7;
    return VOCAB_TIER_KHO;
  }
  // Tiến độ từng tầng. pending: từ chờ học đã có trong sổ; unchecked: từ tầng 1 chưa qua Hỏi nhanh;
  // notImported: mục của danh sách tầng 2–4 chưa có trong sổ (tầng 1 không nhập thêm, chỉ lọc từ đang chờ học).
  // open: tầng thấp nhất còn việc, 0 khi đã đi hết lộ trình.
  function vocabPathStats(vocab, sets) {
    const list = Array.isArray(vocab) ? vocab : [];
    const s = sets || vocabPathSets(null);
    const rows = {};
    VOCAB_TIERS.forEach(t => { rows[t.tier] = { tier: t.tier, label: t.label, desc: t.desc, pending: 0, unchecked: 0, learning: 0, known: 0, notNeeded: 0, notImported: 0, remaining: 0 }; });
    const it = { pending: 0 }, kho = { pending: 0 };
    const inVocab = new Set();
    list.forEach(w => {
      if (!w) return;
      const t = vocabTierOf(w, s);
      if (t !== VOCAB_TIER_IT) { const k = normalizeText(w.word); if (k) inVocab.add(k); }
      if (t === VOCAB_TIER_IT) { if (isPendingNewWord(w)) it.pending++; return; }
      if (t === VOCAB_TIER_KHO) { if (isPendingNewWord(w)) kho.pending++; return; }
      const r = rows[t];
      if (isNotNeededWord(w)) r.notNeeded++;
      else if (isNewWord(w)) { r.pending++; if (!w.qc && vocabNeedsQuick(w, t, s)) r.unchecked++; }
      else if (w.status === 'known') r.known++;
      else r.learning++;
    });
    // Chưa nhập của tầng 5–6: không đếm từ thuộc tầng thấp hơn (từ B2 có trong NAWL đã tính ở tầng 2), giống thứ tự xếp
    // tầng của vocabTierOf với từ nhập từ album đề tài. Tầng 2–4 giữ cách đếm cũ (từ nhập từ album IELTS, cụm chức năng
    // xếp theo album).
    const lower = (k, t) => t >= 5 && ((s.ngsl && s.ngsl.has(k)) || (s.nawl && s.nawl.has(k)) || (s.ielts && s.ielts.has(k)) || (s.func && s.func.has(k)) || (t > 5 && s.pv && s.pv.has(k)) || (t > 6 && s.cefr && s.cefr.has(k)));
    const cefrKeys = s.cefr ? new Set(s.cefr.keys()) : null;
    [[2, s.nawl], [3, s.ielts], [4, s.func], [5, s.pv], [6, cefrKeys], [7, s.cum]].forEach(([t, set]) => {
      let n = 0;
      if (set) set.forEach(k => { if (!inVocab.has(k) && !lower(k, t)) n++; });
      rows[t].notImported = n;
    });
    const tiers = VOCAB_TIERS.map(t => { const r = rows[t.tier]; r.remaining = r.pending + r.notImported; return r; });
    const openRow = tiers.find(r => r.remaining > 0);
    const open = openRow ? openRow.tier : 0;
    // Hỏi nhanh: tầng 1 trước; từ B1 của tầng 6 chỉ hỏi khi đã tới tầng 6.
    const quickTier = rows[1].unchecked ? 1 : (open === 6 && rows[6].unchecked ? 6 : 0);
    return { tiers, open, quickCheck: quickTier ? rows[quickTier].unchecked : 0, quickTier, it, kho };
  }
  // Album IELTS và album cụm chức năng của tuần. topicId: chủ đề Writing của tuần (ieltsWeekTopic);
  // cụm chức năng xoay vòng theo tuần cùng mốc với chủ đề.
  function vocabPathWeek(albums, topicId, today) {
    const list = Array.isArray(albums) ? albums : [];
    const ie = list.find(a => a && a.kind === 'ielts' && a.topic === topicId) || null;
    const fn = ieltsWeekTopic(list.filter(a => a && a.kind === 'func'), today);
    return { ielts: ie ? ie.album : '', ieltsVi: ie ? (ie.topicVi || '') : '', func: fn ? fn.album : '', funcVi: fn ? (fn.funcVi || '') : '' };
  }
  function vocabIsNawlAlbum(a) { return !!a && (a.group === 'Học thuật (IELTS)' || /\(NAWL\)/.test(String(a.album || ''))); }
  // Album phải nhập vào sổ trước một bài: album IELTS và cụm chức năng của tuần khi chưa nhập đủ,
  // và album kế tiếp của tầng đang mở khi tầng đó còn ít từ chờ học hơn một bài.
  // albums: danh sách album của /api/wordlists (có count, inVocab). stats: vocabPathStats.
  function vocabPathImports(albums, stats, week, count) {
    const list = Array.isArray(albums) ? albums : [];
    const st = stats || { tiers: [], open: 0 };
    const n = Math.max(1, Math.round(Number(count) || VOCAB_LESSON_SIZE));
    const out = [];
    const notFull = a => a && Number(a.inVocab) < Number(a.count);
    const add = name => { if (name && out.indexOf(name) < 0) out.push(name); };
    const w = week || {};
    [w.ielts, w.func].forEach(name => { const a = list.find(x => x && x.album === name); if (notFull(a)) add(a.album); });
    const open = st.open;
    const row = (st.tiers || []).find(r => r.tier === open);
    // Tầng 6: từ B1 phải qua Hỏi nhanh nên không tính vào số từ học được ngay.
    const ready = row ? row.pending - (open === 6 ? row.unchecked : 0) : 0;
    if (row && open >= 2 && ready < n && row.notImported > 0) {
      let pick;
      if (open === 2) pick = list.filter(vocabIsNawlAlbum);
      else if (open === 5) pick = list.filter(a => a && a.kind === 'pv');
      else if (open === 6) pick = vocabCefrAlbums(list, ['B2', 'C1']);
      else if (open === 7) pick = list.filter(a => a && a.kind === 'evpc');
      else pick = list.filter(a => a && a.kind === (open === 3 ? 'ielts' : 'func'));
      const next = pick.find(a => notFull(a) && out.indexOf(a.album) < 0);
      if (next) add(next.album);
    }
    // Tầng 6: hết từ B1 chờ hỏi nhanh thì nhập thêm một album B1 để hỏi tiếp.
    if (row && open === 6 && !row.unchecked) {
      const b1 = vocabCefrAlbums(list, ['B1']).find(a => notFull(a) && out.indexOf(a.album) < 0);
      if (b1) add(b1.album);
    }
    return out;
  }
  // Album đề tài (CEFR-J · Oxford 5000 · Octanove) và từ đơn EVP theo mức, mức thấp trước.
  function vocabCefrAlbums(albums, levels) {
    return (Array.isArray(albums) ? albums : []).filter(a => a && ((!a.kind && a.topic) || a.kind === 'evp') && levels.indexOf(a.level) >= 0)
      .sort((a, b) => (VOCAB_CEFR_RANK[a.level] || 9) - (VOCAB_CEFR_RANK[b.level] || 9));
  }
  // Từ cho một bài "Học bài tiếp": khoảng 70% ở tầng đang mở, 30% là từ chủ đề IELTS và cụm chức năng của tuần.
  // Thiếu bên nào thì lấy bù bên kia, rồi tới các tầng sau. Chỉ lấy từ chờ học (chưa vào hộp);
  // tầng 1 chỉ lấy từ đã qua Hỏi nhanh là "chưa biết" (qc). ctx = { sets, week: vocabPathWeek(...) }.
  function vocabPathPick(vocab, ctx, count, excludeIds) {
    const c = ctx || {};
    const s = c.sets || vocabPathSets(null);
    const wk = c.week || {};
    const n = Math.max(0, Math.round(Number(count) || 0));
    if (!n) return [];
    const excl = excludeIds instanceof Set ? excludeIds : new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const TIERS = VOCAB_TIERS.map(t => t.tier);
    const byTier = {};
    TIERS.forEach(t => { byTier[t] = []; });
    const deList = [];
    (Array.isArray(vocab) ? vocab : []).forEach(w => {
      if (!isPendingNewWord(w) || excl.has(w.id)) return;
      if (w.de) { deList.push(w); return; }   // khổ luyện 20/12: từ B2–C1 lấy từ đề và bài làm của người học
      const t = vocabTierOf(w, s);
      if (byTier[t] && (w.qc || !vocabNeedsQuick(w, t, s))) byTier[t].push(w);
    });
    // Tầng 6 đi từ mức thấp lên (B1 đã hỏi nhanh, B2, rồi C1); tầng 5 theo thứ tự tần suất PHaVE (thứ tự nhập sổ).
    if (s.cefr && byTier[6]) {
      const rk = w => VOCAB_CEFR_RANK[s.cefr.get(normalizeText(w.word))] || 9;
      byTier[6] = byTier[6].map((w, i) => [w, i]).sort((a, b) => rk(a[0]) - rk(b[0]) || a[1] - b[1]).map(x => x[0]);
    }
    const chosen = (arr) => arr.filter(w => w.wantLearn).concat(arr.filter(w => !w.wantLearn));
    const isWeek = w => (wk.ielts && w.album === wk.ielts) || (wk.func && w.album === wk.func);
    // Từ của tuần: xen kẽ từ chủ đề IELTS và cụm chức năng để bài nào cũng có cả hai.
    const wI = chosen(byTier[3].filter(w => wk.ielts && w.album === wk.ielts));
    const wF = chosen(byTier[4].filter(w => wk.func && w.album === wk.func));
    const week = [];
    for (let i = 0; i < Math.max(wI.length, wF.length); i++) { if (wI[i]) week.push(wI[i]); if (wF[i]) week.push(wF[i]); }
    const open = TIERS.find(t => byTier[t].some(w => !isWeek(w))) || 0;
    const main = open ? chosen(byTier[open].filter(w => !isWeek(w))) : [];
    const later = TIERS.filter(t => t > open).reduce((acc, t) => acc.concat(chosen(byTier[t].filter(w => !isWeek(w)))), []);
    const weekN = Math.min(week.length, Math.round(n * VOCAB_WEEK_SHARE));
    const out = [];
    const seen = new Set();
    const take = (arr, k) => { for (let i = 0; i < arr.length && k > 0 && out.length < n; i++) { if (seen.has(arr[i].id)) continue; seen.add(arr[i].id); out.push(arr[i]); k--; } };
    // Từ trong đề đi trước, tới VOCAB_DE_SHARE số từ của bài; phần còn lại theo lộ trình, lộ trình hết từ thì lấy thêm từ trong đề
    const de = vocabDeOrder(deList);
    const deN = de.length ? Math.min(de.length, Math.max(1, Math.round(n * VOCAB_DE_SHARE))) : 0;
    take(de, deN);
    const left = n - out.length;
    const weekLeft = Math.min(weekN, left);
    take(main, left - weekLeft);
    take(week, n - out.length);
    take(later, n - out.length);
    take(de, n - out.length);
    return out;
  }

  // ---------------- Từ B2–C1 trong đề và bài làm vào sổ từ (khổ luyện 20/12) ----------------
  // Người học: "luyện đề xong từ vựng B2 C1 vứt đó". Đề sách (AI đọc passage/transcript một lần), đề tự soạn, bài luyện đọc AI,
  // góp ý và bài tham khảo Writing/Speaking: lấy từ có cấp B2 hoặc C1 trong bảng cấp của kho từ (CEFR-J, Oxford 5000, Octanove;
  // web tự tra, không để AI đoán cấp), chưa có trong sổ thì thêm vào album "Từ trong đề · …" kèm câu gốc làm ngữ cảnh.
  // Từ đã nằm trong sổ mà chưa học thì gắn cờ để học trước; từ đã học thì bỏ qua. Câu gốc chỉ lưu trong data/user, không lên git.
  const VOCAB_DE_PREFIX = 'Từ trong đề · ';
  const VOCAB_DE_LEVELS = ['B2', 'C1'];
  const VOCAB_DE_SHARE = 0.7;
  const VOCAB_DE_CTX_MAX = 240;
  // Thứ tự học từ trong đề: từ nằm trong câu chứa đáp án câu làm sai trước, rồi đề mới làm trước, rồi theo thứ tự xuất hiện
  function vocabDeOrder(list) {
    return (Array.isArray(list) ? list : []).map((w, i) => [w, i]).sort((a, b) => {
      const x = a[0].de || {}, y = b[0].de || {};
      return (y.wrong ? 1 : 0) - (x.wrong ? 1 : 0) || (Number(y.t) || 0) - (Number(x.t) || 0) || (Number(x.i) || 0) - (Number(y.i) || 0) || a[1] - b[1];
    }).map(p => p[0]);
  }
  // Dạng gốc có thể của một chữ gặp trong bài: chính nó, rồi bỏ -s/-es/-ies, -ed/-ied, -ing (kể cả phụ âm đôi, thêm lại -e).
  // Không bỏ -er/-est/-ly vì dễ ra nhầm từ khác (corner → corn); Oxford 5000 ghi trạng từ -ly thành mục riêng.
  function vocabLemmaCands(tok) {
    const w = String(tok || '').toLowerCase().replace(/[’‘]/g, "'").replace(/^'+|'+$/g, '').replace(/'s$/, '');
    const out = [];
    const add = x => { if (x && x.length > 2 && !out.includes(x)) out.push(x); };
    add(w);
    if (w.length < 4) return out;
    if (/ies$/.test(w)) add(w.slice(0, -3) + 'y');
    if (/(ss|sh|ch|x|z|o)es$/.test(w)) add(w.slice(0, -2));
    if (/[^su]s$/.test(w)) add(w.slice(0, -1));
    if (/ied$/.test(w)) add(w.slice(0, -3) + 'y');
    if (/ed$/.test(w)) {
      const b = w.slice(0, -2);
      add(b); add(w.slice(0, -1));
      if (/([b-df-hj-np-tv-z])\1$/.test(b)) add(b.slice(0, -1));
    }
    if (/ing$/.test(w)) {
      const b = w.slice(0, -3);
      add(b); add(b + 'e');
      if (/([b-df-hj-np-tv-z])\1$/.test(b)) add(b.slice(0, -1));
      if (/y$/.test(b)) add(b.slice(0, -1) + 'ie');
    }
    return out;
  }
  // Dạng quá khứ bất quy tắc của động từ cơ bản: bảng cấp có cả "found" (thành lập), "known"… nên phải nhận ra để không lấy nhầm
  const VOCAB_IRREG = { found: 'find', known: 'know', given: 'give', taken: 'take', shown: 'show', grown: 'grow', left: 'leave', led: 'lead',
    held: 'hold', built: 'build', sought: 'seek', thought: 'think', brought: 'bring', caught: 'catch', taught: 'teach', bought: 'buy', fought: 'fight',
    spent: 'spend', meant: 'mean', felt: 'feel', kept: 'keep', lost: 'lose', paid: 'pay', laid: 'lay', said: 'say', sold: 'sell', told: 'tell',
    stood: 'stand', understood: 'understand', won: 'win', struck: 'strike', dealt: 'deal', spoken: 'speak', written: 'write', driven: 'drive',
    risen: 'rise', chosen: 'choose', broken: 'break', frozen: 'freeze', stolen: 'steal', forgotten: 'forget', fallen: 'fall', hidden: 'hide',
    drawn: 'draw', thrown: 'throw', flown: 'fly', worn: 'wear', torn: 'tear', begun: 'begin', lying: 'lie', dying: 'die' };
  // Cấp của một chữ theo bảng: sets = { cefr: Map từ → 'B1'|'B2'|'C1', ngsl: Set từ lõi NGSL } (hoặc chỉ Map cefr).
  // Trả { word: dạng gốc, level } khi là B2/C1, không thì null. Chữ chia từ một từ gốc thì theo cấp của từ gốc: gốc có trong
  // bảng thì lấy cấp gốc, gốc là từ lõi NGSL (cấp A1–A2, bảng không có) thì bỏ ("times" là số nhiều của time, không phải "nhân").
  function vocabDeLevel(sets, tok) {
    const cefr = sets instanceof Map || !sets || !sets.cefr ? sets : sets.cefr;
    const ngsl = sets && !(sets instanceof Map) && sets.ngsl ? sets.ngsl : null;
    if (!cefr) return null;
    const get = k => (cefr instanceof Map ? cefr.get(k) : cefr[k]);
    const cands = vocabLemmaCands(tok);
    if (!cands.length) return null;
    const ok = (w, lv) => (VOCAB_DE_LEVELS.includes(lv) ? { word: w, level: lv } : null);   // B1 (hoặc thấp hơn) thì bỏ
    const ir = VOCAB_IRREG[cands[0]];
    const bases = (ir ? [ir] : []).concat(cands.slice(1));
    for (let i = 0; i < bases.length; i++) {
      const k = normalizeText(bases[i]);
      const lv = get(k);
      if (lv) return ok(bases[i], lv);
      if (ngsl && ngsl.has(k)) return null;
    }
    const lv0 = get(normalizeText(cands[0]));
    return lv0 ? ok(cands[0], lv0) : null;
  }
  // Tách câu đơn giản theo . ! ? (giữ nguyên câu, bỏ khoảng trắng thừa)
  function vocabSentences(text) {
    return String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z0-9"'“‘(])/).map(x => x.trim()).filter(Boolean);
  }
  const vocabDeCtx = s => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > VOCAB_DE_CTX_MAX ? t.slice(0, VOCAB_DE_CTX_MAX - 1).replace(/\s+\S*$/, '') + '…' : t; };
  // Quét các câu có sẵn chữ (đề tự soạn, bài luyện đọc, bài tham khảo): sents = [{ s, p?, wrong? }] hoặc mảng chuỗi.
  // Chữ viết hoa giữa câu coi là tên riêng, bỏ. Trả [{ word, level, ctx, p, wrong, i }], mỗi dạng gốc một lần (ưu tiên câu có câu sai).
  function vocabDeScan(sents, cefr, opts) {
    const o = opts || {};
    const skip = new Set((o.skip || []).map(x => normalizeText(x)));
    const by = new Map();
    let i = 0;
    (Array.isArray(sents) ? sents : []).forEach(raw => {
      const x = typeof raw === 'string' ? { s: raw } : raw || {};
      const toks = String(x.s || '').match(/[A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z]/g) || [];
      toks.forEach((tk, j) => {
        if (j > 0 && /^[A-Z]/.test(tk) && !/^[A-Z]+$/.test(tk)) return;
        if (/^[A-Z]{2,}$/.test(tk)) return;
        tk.split('-').forEach(part => {
          const hit = vocabDeLevel(cefr, part);
          if (!hit) return;
          const k = normalizeText(hit.word);
          if (skip.has(k)) return;
          const cur = by.get(k);
          if (!cur) by.set(k, { word: hit.word, level: hit.level, ctx: vocabDeCtx(x.s), p: x.p === undefined ? null : x.p, wrong: !!x.wrong, i: i++ });
          else if (x.wrong && !cur.wrong) Object.assign(cur, { ctx: vocabDeCtx(x.s), p: x.p === undefined ? cur.p : x.p, wrong: true });
        });
      });
    });
    return Array.from(by.values()).sort((a, b) => a.i - b.i);
  }
  // Danh sách AI đọc từ đề sách: items = [{ w, s, p, q }]. parts: chỉ lấy các Passage/Part đã làm (số 1..n), bỏ trống là tất cả.
  // wrongQs: số câu làm sai; câu gốc chứa đáp án câu sai thì từ đó học trước. Cấp vẫn tra bảng cefr: AI chỉ gợi ý chữ.
  function vocabDeFromBook(items, cefr, opts) {
    const o = opts || {};
    const parts = Array.isArray(o.parts) && o.parts.length ? o.parts.map(Number) : null;
    const wrong = new Set((o.wrongQs || []).map(Number));
    const sents = [];
    const extra = [];
    (Array.isArray(items) ? items : []).forEach(it => {
      if (!it || !it.w) return;
      const p = Number(it.p) || null;
      if (parts && p && !parts.includes(p)) return;
      const isWrong = (Array.isArray(it.q) ? it.q : []).some(n => wrong.has(Number(n)));
      const hit = vocabDeLevel(cefr, it.w) || String(it.w).split(/\s+/).length === 1 && vocabDeLevel(cefr, String(it.w).replace(/[^A-Za-z'-]/g, ''));
      if (hit) extra.push({ word: hit.word, level: hit.level, ctx: vocabDeCtx(it.s), p, wrong: isWrong });
      else if (it.s) sents.push({ s: it.s, p, wrong: isWrong });   // chữ AI đưa không có trong bảng: vẫn quét câu gốc tìm từ B2–C1 khác
    });
    const by = new Map();
    let i = 0;
    extra.concat(vocabDeScan(sents, cefr)).forEach(x => {
      const k = normalizeText(x.word);
      const cur = by.get(k);
      if (!cur) by.set(k, Object.assign({}, x, { i: i++ }));
      else if (x.wrong && !cur.wrong) Object.assign(cur, { ctx: x.ctx, p: x.p, wrong: true });
    });
    return Array.from(by.values()).sort((a, b) => a.i - b.i);
  }
  // Ghép vào sổ từ. words từ vocabDeScan/vocabDeFromBook; o = { album, source, skill, ref, today, t }.
  // Trả { vocab, added: [mục mới], tagged: số từ chờ học đã có trong sổ được gắn cờ học trước, skipped: số từ đã học }.
  function vocabDeMerge(vocab, words, opts) {
    const o = opts || {};
    const base = Array.isArray(vocab) ? vocab.slice() : [];
    const today = o.today || dayKey();
    const t = Number(o.t) || Date.now();
    const album = String(o.album || (VOCAB_DE_PREFIX + 'khác')).trim();
    const ids = new Set(base.map(w => w && w.id).filter(Boolean));
    const byWord = new Map();
    base.forEach((w, idx) => { if (w && w.kind !== 'tech') { const k = normalizeText(w.word); if (k && !byWord.has(k)) byWord.set(k, idx); } });
    const added = [];
    let tagged = 0, skipped = 0;
    (Array.isArray(words) ? words : []).forEach((x, n) => {
      const k = normalizeText(x && x.word);
      if (!k) return;
      const de = { skill: o.skill || '', ref: o.ref || '', wrong: !!x.wrong, t, i: n };
      if (byWord.has(k)) {
        const idx = byWord.get(k);
        const w = base[idx];
        if (isPendingNewWord(w) && !w.de) {
          base[idx] = Object.assign({}, w, { de }, w.context ? {} : { context: x.ctx || '' }, w.cefr ? {} : { cefr: x.level });
          tagged++;
        } else skipped++;
        return;
      }
      let id = wordId(x.word, '') || ('w-' + hashStr(k).toString(36));
      if (ids.has(id)) { let j = 2; while (ids.has(id + '_de' + j)) j++; id = id + '_de' + j; }
      ids.add(id);
      const e = { id, word: x.word, ipa: '', pos: '', meaning: '', examples: [], box: 1, n: 0, ok: 0, lapses: 0, added: today,
        src: String(o.source || 'de').trim(), status: 'new', album, cefr: x.level, de };
      if (x.ctx) e.context = x.ctx;
      byWord.set(k, base.length);
      base.push(e);
      added.push(e);
    });
    return { vocab: base, added, tagged, skipped };
  }
  // Tên album: "Từ trong đề · Cambridge 15 Test 1 Reading", "Từ trong đề · Bài luyện đọc AI", "Từ trong đề · Writing"…
  function vocabDeAlbum(name, skill) {
    const sk = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' }[skill] || '';
    const n = String(name || '').trim();
    return VOCAB_DE_PREFIX + (n ? n + (sk && n.indexOf(sk) < 0 ? ' ' + sk : '') : sk || 'khác');
  }
  // Hỏi nhanh: từ chờ học chưa được hỏi "biết / chưa biết" của tầng tier (1: NGSL; 6: từ B1 của album đề tài).
  function vocabQuickList(vocab, sets, tier) {
    const t = Number(tier) === 6 ? 6 : 1;
    return (Array.isArray(vocab) ? vocab : []).filter(w => isPendingNewWord(w) && !w.qc && vocabTierOf(w, sets) === t && vocabNeedsQuick(w, t, sets));
  }
  // "Chưa biết": giữ là từ chờ học, ghi ngày hỏi để vào lộ trình. "Biết rồi" dùng markWordKnown (vào hộp 4, kiểm lại sau).
  function markQuickUnknown(w, today) {
    const n = Object.assign({}, w);
    n.qc = toDayKey(today === undefined ? dayKey() : today);
    return n;
  }
  // Lướt trước khi AI soạn thẻ (21/12, người học: "đã lướt coi từ đã biết rồi còn đem cho AI soạn"): từ chờ học chưa được hỏi
  // biết / chưa biết (Hỏi nhanh, màn lướt đầu bài) và chưa chọn học ở Lướt nhanh thì hỏi trước, chỉ từ chưa biết mới cho AI soạn.
  // Từ IT không hỏi vì bộ IT không có nút Đã biết (xem techKnownToNotNeeded).
  function newWordNeedsPrecheck(w) {
    return isPendingNewWord(w) && !isTechWord(w) && !w.qc && !w.wantLearn;
  }
  // Từ được soạn sẵn thẻ học (kho new_word_cards): từ chờ học đã biết chắc là cần học.
  function newWordReadyForCard(w) {
    return isPendingNewWord(w) && !newWordNeedsPrecheck(w);
  }
  // Vị trí từ đầu tiên (từ from trở đi) cần hỏi trước; -1 khi không còn. live(w) trả bản mới nhất của từ trong sổ
  // (hàng đợi giữ bản cũ), không có thì dùng chính w.
  function newWordPrecheckIndex(queue, from, live) {
    const q = Array.isArray(queue) ? queue : [];
    const get = typeof live === 'function' ? live : (x => x);
    for (let i = Math.max(0, Number(from) || 0); i < q.length; i++) {
      const cur = q[i] && get(q[i]);
      if (cur && newWordNeedsPrecheck(cur)) return i;
    }
    return -1;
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
    return applyLearnCard(n, card);
  }
  // Chép nội dung thẻ học vào mục từ (sửa thẳng n), kèm câu luyện để những lần ôn sau có câu khác.
  function applyLearnCard(n, card) {
    if (card && typeof card === 'object') {
      const drills = vtCardDrills(card);
      if (drills.length) n.drills = drills;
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
      if (Array.isArray(card.distractors_vi) && card.distractors_vi.length) n.distractors_vi = card.distractors_vi.slice(0, 3);   // nghĩa nhiễu cùng lĩnh vực, Hộp 1 dùng lại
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

  // ---------------- Bài tập từ vựng nhiều dạng (22/12) ----------------
  // Người học: "học 1 từ mới mà làm 4 bài tập y chang nhau về từ đó, biết đáp án luôn", "luyện lại hộp 1 phải liên tục thay đổi".
  // Một bộ dựng câu dùng chung cho Học từ mới và Hộp 1. Luật:
  //  - không hỏi một từ hai câu liền nhau; mỗi lần gặp lại là dạng khác lần trước, câu khác câu trước;
  //  - đáp án không nằm trên màn vừa xem; phương án nhiễu lấy từ dễ nhầm (gần mặt chữ, cùng từ loại, gần đề tài, từng chọn nhầm);
  //  - chỉ hỏi từ đã học hoặc đang học trong lượt này; từ chưa học chỉ làm phương án nhiễu khi sổ còn quá ít từ.
  // Mục trong sổ lưu thêm: bt = ['dạng|mã câu', ...] 8 lần gần nhất, mx = từ hay chọn nhầm [{ w, m, n }],
  // drills = câu luyện AI soạn riêng cho từ (bỏ khi từ lên hộp 4).
  const VT_KINDS = {
    nghia: { label: 'Nghĩa trong câu', ask: 'Từ tô đậm nghĩa là gì?' },
    tu: { label: 'Nghĩa → từ', ask: 'Từ tiếng Anh nào hợp với nghĩa này?' },
    cau: { label: 'Điền vào câu', ask: 'Từ nào hợp với chỗ trống?' },
    cum: { label: 'Collocation', ask: 'Từ nào đi được với cụm này?' },
    dongnghia: { label: 'Gần nghĩa', ask: 'Từ nào gần nghĩa nhất?' },
    nghe: { label: 'Nghe → nghĩa', ask: 'Nghe rồi chọn nghĩa', audio: true },
    dang: { label: 'Dạng từ', ask: 'Chọn dạng đúng', deep: true },
    sua: { label: 'Sửa lỗi dùng từ', ask: 'Chỗ tô đậm dùng sai. Chọn cách sửa đúng', deep: true },
    go: { label: 'Tự gõ từ', ask: 'Gõ từ tiếng Anh', deep: true },
    gocau: { label: 'Gõ vào câu', ask: 'Gõ từ còn thiếu, đúng dạng trong câu', deep: true },
    nghego: { label: 'Nghe → gõ', ask: 'Nghe rồi gõ lại từ', audio: true, deep: true },
  };
  // Kiểu bài người học chọn trước khi luyện (22/12). Không chọn gì, hoặc chọn đủ cả bốn, là trộn mọi dạng như cũ.
  const VT_GROUPS = [
    { id: 'chon', label: 'Chọn nghĩa, chọn từ', note: 'nghĩa trong câu, nghĩa → từ, gần nghĩa', kinds: ['nghia', 'tu', 'dongnghia'] },
    { id: 'cau', label: 'Điền vào câu', note: 'điền từ, collocation, dạng từ, sửa lỗi', kinds: ['cau', 'cum', 'dang', 'sua'] },
    { id: 'go', label: 'Gõ từ', note: 'gõ từ theo nghĩa, gõ vào câu', kinds: ['go', 'gocau'] },
    { id: 'nghe', label: 'Nghe', note: 'nghe → nghĩa, nghe → gõ', kinds: ['nghe', 'nghego'] },
  ];
  // Lưu trong dữ liệu dạng chuỗi 'go,nghe'; chuỗi rỗng là trộn. Kiểu bài (VT_GROUPS) và kiểu thẻ của Lật thẻ dùng chung hai hàm này.
  function mixPick(v, all) {
    const has = new Set((Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x).trim()));
    const ids = all.filter(id => has.has(id));
    return ids.length === all.length ? [] : ids;
  }
  function mixToggle(v, id, all) {
    if (!id) return '';
    const cur = mixPick(v, all);
    return mixPick(cur.includes(id) ? cur.filter(x => x !== id) : cur.concat([id]), all).join(',');
  }
  const VT_GROUP_IDS = VT_GROUPS.map(g => g.id);
  const vtGroups = v => mixPick(v, VT_GROUP_IDS);
  const vtGroupToggle = (v, id) => mixToggle(v, id, VT_GROUP_IDS);
  const vtGroupsText = v => vtGroups(v).map(id => VT_GROUPS.find(g => g.id === id).label).join(' + ') || 'Trộn';
  // Đổi kiểu bài của lượt đang chạy; trả tập dạng câu được chọn, null là trộn.
  function vtUseGroups(st, v) {
    const ids = vtGroups(v);
    st.only = ids.length ? new Set([].concat(...VT_GROUPS.filter(g => ids.includes(g.id)).map(g => g.kinds))) : null;
    return st.only;
  }
  const VT_HIST = 12;         // nhớ 12 lần hỏi gần nhất của mỗi từ
  const VT_GAP = 3;           // câu kế của cùng một từ cách ít nhất 2 câu khác (khi còn từ để xen)
  const VT_MAX_WRONG = 6;     // sai tới 6 lần trong một lượt thì để mai hỏi tiếp
  const VT_LEECH = 3;         // sai từ 3 lần trở lên qua các ngày: từ khó, đổi cách học ngay lần sai đầu
  const VT_CLUSTER = 4;       // Học từ mới: xem thẻ 4 từ rồi mới luyện trộn cả cụm
  const VT_DRILL_MAX = 8;
  const VT_POS_VI = { noun: 'danh từ', verb: 'động từ', adj: 'tính từ', adv: 'trạng từ', adjective: 'tính từ', adverb: 'trạng từ' };
  const vtVi = s => stripDiacritics(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const vtSid = s => hashStr(normalizeText(s) || String(s)).toString(36);
  const vtMeaning = w => String((w && (w.meaning || w.meaning_vi)) || '').trim();
  function vtSenses(m) {
    return String(m || '').split(/[;,/()]|\s+hoặc\s+/).map(vtVi).filter(x => x.length >= 2);
  }
  // Hai nghĩa tiếng Việt có thể coi là một (trùng một nét nghĩa, hoặc nét này nằm trọn trong nét kia) thì không dùng làm nhiễu cho nhau.
  function vtSameMeaning(a, b) {
    const x = vtSenses(a), y = vtSenses(b);
    return x.some(p => y.some(q => p === q || (' ' + p + ' ').includes(' ' + q + ' ') || (' ' + q + ' ').includes(' ' + p + ' ')));
  }
  // Mục trong sổ ghép với thẻ AI vừa soạn (từ đang học chưa ghi thẻ vào sổ).
  function vtMerge(w, card) {
    const n = applyLearnCard(Object.assign({}, w), card);
    if (card && Array.isArray(card.distractors_vi)) n.distractors_vi = card.distractors_vi;
    return n;
  }
  // Câu luyện AI soạn kèm thẻ: check_fill cũng là một câu đục lỗ chưa hiện trên thẻ.
  function vtCardDrills(card) {
    const out = [];
    const cf = card && card.check_fill;
    if (cf && cf.sentence && Array.isArray(cf.options)) out.push({ k: 'gap', s: String(cf.sentence), o: cf.options.slice(), a: Number(cf.answer) || 0, v: String(cf.explain_vi || '') });
    return vtCleanDrills(out.concat(Array.isArray(card && card.drills) ? card.drills : []));
  }
  // Lọc câu luyện: gap { s có đúng một ____, o 3–4 phương án khác nhau, a }, fix { s, b (đoạn sai có trong câu), o, a },
  // form { s có ____, b (từ gốc), r (dạng đúng) }. Mục không đủ thì bỏ.
  function vtCleanDrills(list) {
    const seen = new Set(), out = [];
    const uniq = o => Array.isArray(o) && o.length >= 3 && o.length <= 4 && o.every(x => typeof x === 'string' && x.trim()) && new Set(o.map(x => x.trim().toLowerCase())).size === o.length;
    (Array.isArray(list) ? list : []).forEach(d => {
      if (!d || typeof d !== 'object') return;
      const s = String(d.s || '').replace(/\*\*/g, '').replace(/_{3,}/g, '____').trim();
      const v = String(d.v || '').trim();
      const blanks = s.split('____').length - 1;
      const a = Math.round(Number(d.a));
      let x = null;
      if (d.k === 'gap' && blanks === 1 && uniq(d.o) && a >= 0 && a < d.o.length) x = { k: 'gap', s, o: d.o.map(t => t.trim()), a, v };
      else if (d.k === 'fix' && !blanks && uniq(d.o) && a >= 0 && a < d.o.length) {
        const b = String(d.b || '').trim();
        if (b && s.includes(b) && !d.o.some(t => t.trim().toLowerCase() === b.toLowerCase())) x = { k: 'fix', s, b, o: d.o.map(t => t.trim()), a, v };
      } else if (d.k === 'form' && blanks === 1) {
        const b = String(d.b || '').trim(), r = String(d.r || '').trim();
        if (/^[a-z-]{2,}$/i.test(b) && /^[a-z-]{2,}$/i.test(r) && b.toLowerCase() !== r.toLowerCase()) x = { k: 'form', s, b, r, v };
      }
      if (!x || s.length < 12) return;
      const id = x.k + vtSid(s);
      if (seen.has(id)) return;
      seen.add(id);
      out.push(x);
    });
    return out;
  }
  // Thêm câu luyện mới cho một từ: giữ câu chưa dùng, đầy thì bỏ câu đã hỏi trước.
  function vtAddDrills(w, list) {
    const used = vtUsedSids(w);
    const old = Array.isArray(w.drills) ? w.drills : [];
    const all = vtCleanDrills(old.concat(Array.isArray(list) ? list : []));
    const fresh = all.filter(d => !used.has(vtDrillSid(d))), stale = all.filter(d => used.has(vtDrillSid(d)));
    const n = Object.assign({}, w);
    n.drills = fresh.slice(-VT_DRILL_MAX).concat(stale.slice(0, Math.max(0, VT_DRILL_MAX - fresh.length)));
    if (!n.drills.length) delete n.drills;
    return n;
  }
  const vtFill = (s, x) => String(s).split('____').join(x);
  const vtDrillSid = d => vtSid(d.k === 'gap' ? vtFill(d.s, d.o[d.a]) : d.k === 'form' ? vtFill(d.s, d.r) : d.s);
  const vtHist = w => (w && Array.isArray(w.bt) ? w.bt : []).map(x => { const p = String(x).split('|'); return { k: p[0], s: p[1] || '' }; });
  function vtUsedSids(w) { return new Set(vtHist(w).map(x => x.s).filter(Boolean)); }
  function vtLastKind(w) { const h = vtHist(w); return h.length ? h[h.length - 1].k : ''; }
  // Từ cần AI soạn thêm câu luyện: còn dưới 2 câu chưa hỏi.
  function vtNeedDrills(words, n) {
    return (Array.isArray(words) ? words : []).filter(w => {
      if (!w || !w.word || !vtMeaning(w)) return false;
      const used = vtUsedSids(w);
      return (Array.isArray(w.drills) ? w.drills : []).filter(d => !used.has(vtDrillSid(d))).length < 2;
    }).slice(0, n || 6);
  }

  // Câu ví dụ có chứa từ (kể cả dạng chia có quy tắc; cụm từ thì chữ đầu được chia) → câu đục lỗ.
  function vtCloze(word, en) {
    const w = String(word || '').trim(), text = String(en || '').replace(/\*\*/g, '');
    if (!w || !text) return null;
    const esc = s => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
    const parts = w.split(/\s+/), head = parts[0];
    const stem = head.length > 3 && /e$/i.test(head) ? esc(head.slice(0, -1)) : esc(head);
    const iy = /[^aeiou]y$/i.test(head) ? '|' + esc(head.slice(0, -1)) + '(?:ies|ied)' : '';
    const dbl = /[^aeiou][aeiou][bdgklmnprt]$/i.test(head) ? '|' + esc(head + head.slice(-1)) + '(?:ed|ing)' : '';
    const tail = parts.slice(1).map(x => '\\s+' + esc(x)).join('');
    const re = new RegExp('(^|[^A-Za-z])((?:' + esc(head) + '(?:s|es|d|ed|ing)?|' + stem + '(?:ing|ed)' + iy + dbl + ')' + tail + ')(?![A-Za-z])', 'gi');
    const hits = [];
    let m;
    while ((m = re.exec(text)) !== null) { hits.push({ i: m.index + m[1].length, t: m[2] }); re.lastIndex = m.index + m[0].length; }
    if (hits.length !== 1) return null;   // từ lặp hai lần thì chỗ còn lại làm lộ đáp án
    const h = hits[0];
    return { s: text.slice(0, h.i) + '____' + text.slice(h.i + h.t.length), ans: h.t };
  }
  // Mọi câu đục lỗ có sẵn của một từ: câu luyện AI (có phương án), câu ví dụ, câu người học tự đặt (đã chấm đúng).
  function vtGaps(w) {
    const out = [];
    (Array.isArray(w.drills) ? w.drills : []).forEach(d => {
      if (d.k === 'gap') out.push({ s: d.s, ans: d.o[d.a], o: d.o, a: d.a, v: d.v, vi: '' });
    });
    (Array.isArray(w.examples) ? w.examples : []).forEach(e => {
      const c = vtCloze(w.word, e && e.en);
      if (c) out.push({ s: c.s, ans: c.ans, vi: String((e && e.vi) || '') });
    });
    const mine = vtCloze(w.word, w.mySent);
    if (mine) out.push({ s: mine.s, ans: mine.ans, vi: '', mine: true });
    return out.map(x => Object.assign(x, { sid: vtSid(vtFill(x.s, x.ans)) }));
  }
  // Câu chưa hỏi trước; hết câu mới thì lấy câu hỏi lâu nhất, không bao giờ lấy lại câu gần nhất.
  function vtFresh(list, w, rand, shown) {
    const h = vtHist(w).map(x => x.s).filter(Boolean);
    const last = h.length ? h[h.length - 1] : '';
    const ok = list.filter(x => x.sid !== last && !(shown && shown.has(x.sid)));
    if (!ok.length) return null;
    const fresh = ok.filter(x => h.indexOf(x.sid) < 0);
    if (fresh.length) return fresh[Math.floor(rand() * fresh.length)];
    return ok.slice().sort((a, b) => h.lastIndexOf(a.sid) - h.lastIndexOf(b.sid))[0];
  }

  const vtTail = k => { const m = String(k).match(/(ing|ed|ly|tion|sion|ity|ment|ness|[^s]s)$/); return m ? (/^[^s]s$/.test(m[1]) ? 's' : m[1]) : ''; };
  // Kiểu cụm từ, để phương án nhiễu của một cụm cũng là cụm cùng kiểu ("lead to" đi với "settle on", không đi với "light fixture").
  // p: mở đầu bằng giới từ (as a result) · v: cụm động từ (lead to, follow the rules) · n: cụm danh từ · s: mở đầu câu (it is often argued that)
  const VT_PREPS = new Set('in on at of to for from with by as into onto out up down off over about against under through behind between after before around away back along across within without forward'.split(' '));
  function vtShape(word) {
    const t = String(word || '').toLowerCase().replace(/[’']/g, "'").split(/\s+/).filter(Boolean);
    if (t.length < 2) return '';
    if (/^(i|i'd|i'm|it|it's|we|you|they|there|this|that|what|while)$/.test(t[0])) return 's';
    if (VT_PREPS.has(t[0]) && t[0] !== 'back') return 'p';   // back order, back pain là cụm danh từ
    if (/^(a|an|the)$/.test(t[0])) return 'n';
    return t[0] === 'be' || t[0] === 'was' || VT_PREPS.has(t[t.length - 1]) || t.slice(1).some(x => /^(the|a|an|one's|your|into|onto|up|out|off|down|over|through|away)$/.test(x)) ? 'v' : 'n';
  }
  // Đề tài của album "C1 · Sức khỏe & y tế · phần 1/2"; album từ đa dụng hay theo tần suất thì không có đề tài
  const albumTopicKey = a => { const m = String(a || '').match(/^(?:A1|A2|B1|B2|C1|C2) · ([^·]+)/); const t = m ? m[1].trim() : ''; return /^Từ đa dụng/.test(t) ? '' : t; };
  // Nghĩa chỉ người, chỉ sự việc trừu tượng hay vật: lẫn một "sự…" giữa ba "người…" là loại được ngay
  const vtMeanType = m => { const t = String(m || '').trim().toLowerCase(); return /^(người|nhà (?!máy|ở|hàng|kho|ga|vệ|thờ|trọ|tù|nghỉ)|kẻ|nhân viên|chuyên (gia|viên)|thương nhân|bác sĩ|luật sư|kiến trúc sư|thợ|chủ (?!đề|yếu|nghĩa|động|quyền)|công nhân|đại diện|khách|giáo viên|học sinh|sinh viên)/.test(t) ? 'nguoi' : /^(sự|việc|tính|tình trạng|cảm giác|mức|khả năng|quá trình|lòng|nỗi|niềm)(?=\s)/.test(t) ? 'suviec' : ''; };
  // Từ dễ nhầm với w, xếp từ dễ nhầm nhất. Bỏ từ cùng nghĩa, từ đồng nghĩa và từ cùng họ (dễ thành hai đáp án đúng).
  function vtConfusers(w, pool, opt) {
    const o = opt || {};
    const key = normalizeText(w && w.word);
    if (!key) return [];
    const single = key.indexOf(' ') < 0;
    const stem = single && key.length > 4 ? fixStem(key) : '';
    const ban = new Set([key]);
    [w.synonyms, (w.word_family || []).map(f => f && f.word)].forEach(a => (Array.isArray(a) ? a : []).forEach(x => ban.add(normalizeText(x))));
    const mates = o.mates || null;
    const mixed = new Map((Array.isArray(w.mx) ? w.mx : []).map(x => [normalizeText(x && x.w), Number(x && x.n) || 1]));
    const pos = normPos(w.pos), tech = isTechWord(w), meaning = vtMeaning(w), tail = vtTail(key);
    const shape = vtShape(w.word), mType = vtMeanType(meaning), topic = albumTopicKey(w.album);
    const toks = new Set(vtVi(meaning).split(' ').filter(t => t.length >= 2 && !VI_STOP_WORDS.has(t)));
    const run = includeNew => {
      const seen = new Set(), out = [];
      (Array.isArray(pool) ? pool : []).forEach(v => {
        if (!v || v.id === w.id) return;
        const m = vtMeaning(v), k = normalizeText(v.word);
        if (!m || !k || ban.has(k) || seen.has(k) || isTechWord(v) !== tech) return;
        const mate = !!(mates && mates.has(v.id));
        if (isNewWord(v) && !mate && !includeNew) return;
        if (stem && k.indexOf(' ') < 0 && fixStem(k) === stem) return;
        if (vtSameMeaning(meaning, m)) return;
        let sc = 0;
        if (normPos(v.pos) === pos && pos) sc += single ? 0.9 : 0.4;
        if ((k.indexOf(' ') < 0) === single) sc += 0.4;
        const sameShape = shape === vtShape(v.word);
        if (!single) sc += sameShape ? 0.7 : -0.2;
        if (!single && /^I\b/.test(v.word) !== /^I\b/.test(w.word)) sc -= 0.4;   // ba phương án "I…" bên cạnh "it is…" thì nhìn là ra
        if (mType && vtMeanType(m) === mType) sc += 0.3;
        if (topic && albumTopicKey(v.album) === topic) sc += 0.2;
        if (/^[A-Z][a-z]+$/.test(v.word) && !/^[A-Z]/.test(w.word)) sc -= 0.9;   // tên riêng hoặc mục viết hoa: lạc loài
        if (isNewWord(v) && !mate) sc -= 0.15;
        if (single && k.indexOf(' ') < 0) {
          if (vtTail(k) === tail) sc += 0.35;   // cùng đuôi (số nhiều, -ing, -ed, -ly…): khỏi loại phương án nhờ ngữ pháp
          const near = Math.abs(k.length - key.length) <= 3 && (k.slice(0, 2) === key.slice(0, 2) || k.slice(-3) === key.slice(-3) || k[0] === key[0]);
          if (near) {
            const sim = 1 - ieltsLev(k, key) / Math.max(k.length, key.length);
            if (sim >= 0.45) sc += sim * 1.9;
          }
          if (key.length >= 5 && k.slice(0, 4) === key.slice(0, 4)) sc += 0.3;
        }
        const over = vtVi(m).split(' ').filter(t => toks.has(t)).length;
        sc += Math.min(2, over) * 0.4;
        if (v.album && v.album === w.album) sc += 0.2;
        if (mate) sc += (single ? normPos(v.pos) === pos : sameShape) ? 0.45 : 0.1;
        if (mixed.has(k)) sc += 0.8 + Math.min(3, mixed.get(k)) * 0.2;
        seen.add(k);
        // gram: khớp ngữ pháp với chỗ trống (cùng loại từ, rồi cùng đuôi -ing/-ed/-s/-ly hoặc cùng kiểu cụm)
        const gram = (pos && normPos(v.pos) === pos ? 2 : 0) + (single ? (k.indexOf(' ') < 0 && vtTail(k) === tail ? 1 : 0) : (sameShape ? 3 : 0));
        out.push({ id: v.id, word: v.word, meaning: m, pos: v.pos || '', score: sc, sameShape, gram });
      });
      return out;
    };
    let list = run(false);
    if (list.length < 6 || (!single && list.filter(x => x.sameShape).length < 6)) list = run(true);
    const r = typeof o.rand === 'function' ? o.rand : () => 0;
    const ranked = list.map(x => [x, x.score + r() * 0.35]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    // byGram: phương án điền vào câu phải hợp ngữ pháp trước, rồi mới xét giống mặt chữ
    return (o.byGram ? ranked.map((x, i) => [x, i]).sort((a, b) => b[0].gram - a[0].gram || a[1] - b[1]).map(x => x[0]) : ranked).slice(0, o.n || 9);
  }
  // like: mục từ giả để tìm phương án nhiễu theo đáp án (câu gần nghĩa: đáp án là từ đồng nghĩa, có thể khác kiểu với từ đang học)
  function vtWordOpts(w, ctx, answer, like) {
    const all = ctx.confusers(like || w, true);
    const key = normalizeText(answer);
    // Đủ ba từ hợp ngữ pháp nhất thì chỉ chọn trong nhóm đó
    const fit = all.filter(x => x.gram === all[0].gram && normalizeText(x.word) !== key);
    const list = fit.length >= 3 ? fit : all;
    const three = [];
    // Luôn có một trong hai từ dễ nhầm nhất, hai chỗ còn lại đổi mỗi lần hỏi
    const lead = shuffle(list.slice(0, 2), ctx.rand)[0];
    (lead ? [lead] : []).concat(shuffle(list.slice(0, 6).filter(x => x !== lead), ctx.rand), list.slice(6)).forEach(x => { if (three.length < 3 && normalizeText(x.word) !== key) three.push(x); });
    if (three.length < 3) return null;
    const items = shuffle([{ word: answer, meaning: vtMeaning(w), ok: true }].concat(three), ctx.rand);
    return { options: items.map(x => x.word), answer: items.findIndex(x => x.ok), behind: items.map(x => ({ word: x.word, meaning: x.meaning })) };
  }
  function vtMeaningOpts(w, ctx) {
    const list = ctx.confusers(w);
    // Một nghĩa của từ dễ nhầm nhất, tối đa hai nghĩa cùng lĩnh vực do AI soạn (đổi mỗi lần), còn lại lấy trong sổ
    const lead = shuffle(list.slice(0, 2), ctx.rand)[0];
    const ai = (lead ? [lead.meaning] : []).concat(shuffle(Array.isArray(w.distractors_vi) ? w.distractors_vi : [], ctx.rand).slice(0, 2));
    const b = balancedMeaningOptions(vtMeaning(w), ai, shuffle(list, ctx.rand).map(x => x.meaning));
    let ds = b.distractors;
    if (ds.length < 3) ds = balancedMeaningOptions(vtMeaning(w), w.distractors_vi || [], list.map(x => x.meaning)).distractors;
    if (!b.correct || ds.length < 3) return null;
    // Sổ có mục viết hoa đầu, có mục không: đưa về cùng kiểu, không thì chữ hoa chỉ ra đáp án.
    const low = t => (/^[^\s][^\s]*[A-Z]/.test(t.slice(1)) ? t : t.charAt(0).toLowerCase() + t.slice(1));
    const items = shuffle([{ t: low(b.correct), ok: true, word: w.word }].concat(ds.map(t => {
      const src = list.find(x => shortSense(x.meaning) === t);
      return { t: low(t), word: src ? src.word : '' };
    })), ctx.rand);
    return { options: items.map(x => x.t), answer: items.findIndex(x => x.ok), behind: items.map(x => ({ word: x.word, meaning: x.t })) };
  }
  const vtTypable = w => { const k = normalizeText(w && w.word); return k.length >= 2 && /^[a-z' ]+$/.test(k) && k.split(' ').length <= 5 && !/[^A-Za-z' -]/.test(String(w.word)); };
  // Gợi ý khi tự gõ: chữ đầu mỗi từ và số chữ, đủ để không gõ nhầm sang từ đồng nghĩa.
  function vtHint(answer) {
    return String(answer || '').trim().split(/\s+/).map(x => x[0] + '_'.repeat(Math.max(0, x.length - 1))).join(' ');
  }
  function vtMaskWord(text, word) {
    const c = String(text || '');
    const k = String(word || '').trim();
    if (!c || k.length < 3) return c;
    // Cụm từ: che cả cụm và từng từ mang nghĩa của cụm (định nghĩa hay nhắc lại một nửa cụm)
    if (/\s/.test(k)) return k.split(/\s+/).filter(x => x.length >= 5).reduce((t, x) => vtMaskWord(t, x), c.replace(new RegExp(k.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'gi'), '____'));
    const stem = k.indexOf(' ') < 0 && k.length > 5 ? k.slice(0, Math.max(4, k.length - 3)) : k;
    return c.replace(new RegExp('\\b' + stem.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&') + '[a-z]*', 'gi'), '____');
  }

  // Phương án tiếng Anh cùng một kiểu viết hoa (chỗ trống đầu câu thì viết hoa hết), không thì chữ hoa chỉ ra đáp án.
  function vtEvenCase(q) {
    if (!q || q.type !== 'mcq' || !Array.isArray(q.options) || q.kind === 'nghia' || q.kind === 'nghe' || q.kind === 'sua') return q;
    const start = /(^|[.!?]\s+)["“']?____/.test(q.text);
    const fix = t => (start ? t.charAt(0).toUpperCase() + t.slice(1) : /^[A-Z][a-z-]+$/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
    q.options = q.options.map(fix);
    // "an ____" loại được mọi phương án mở đầu bằng phụ âm
    q.text = q.text.replace(/\b(an?) ____/gi, (all, a) => (a[0] === 'A' ? 'A/An' : 'a/an') + ' ____');
    return q;
  }
  function vtBuild(kind, w, ctx) { return vtEvenCase(vtBuildRaw(kind, w, ctx)); }
  // Dựng một câu dạng `kind` cho từ w; thiếu dữ liệu thì trả null để thử dạng khác.
  function vtBuildRaw(kind, w, ctx) {
    const def = VT_KINDS[kind];
    if (!def || !w || !w.word) return null;
    const m = vtMeaning(w), r = ctx.rand, shown = ctx.shown;
    const q = { kind, label: def.label, ask: def.ask, type: 'mcq', wordId: w.id, word: w.word, ipa: w.ipa || '', meaning: m, text: '', mark: '', sub: '', say: '', full: '', vi: '', explain: '', sid: '' };
    const put = o => (o ? Object.assign(q, o) : null);
    if (kind === 'sua') {
      const d = vtFresh((w.drills || []).filter(x => x.k === 'fix').map(x => Object.assign({ sid: vtDrillSid(x) }, x)), w, r, shown);
      if (!d) return null;
      const items = shuffle(d.o.map((t, i) => ({ t, ok: i === d.a })), r);
      return put({ text: d.s, mark: d.b, options: items.map(x => x.t), answer: items.findIndex(x => x.ok), full: d.s.replace(d.b, d.o[d.a]), explain: d.v, sid: d.sid });
    }
    if (kind === 'nghego') {
      if (!vtTypable(w)) return null;
      return put({ type: 'type', say: w.word, answerText: w.word, explain: m });
    }
    if (!m) return null;
    if (kind === 'nghia') {
      const g = vtFresh(vtGaps(w), w, r, shown);
      const o = vtMeaningOpts(w, ctx);
      if (!o) return null;
      put(o);
      return g ? put({ text: vtFill(g.s, g.ans), mark: g.ans, vi: g.vi, sid: g.sid }) : put({ text: w.word, mark: w.word, ask: 'Từ này nghĩa là gì?' });
    }
    if (kind === 'nghe') {
      const o = vtMeaningOpts(w, ctx);
      return o ? put(Object.assign({ say: w.word }, o)) : null;
    }
    if (kind === 'tu') {
      const o = vtWordOpts(w, ctx, w.word);
      return o ? put(Object.assign({ text: vtMaskWord(m, w.word), sub: vtMaskWord(w.definition_en, w.word) }, o)) : null;
    }
    if (kind === 'go') {
      if (!vtTypable(w)) return null;
      return put({ type: 'type', text: vtMaskWord(m, w.word), sub: vtMaskWord(w.definition_en, w.word), hint: vtHint(w.word), answerText: w.word });
    }
    if (kind === 'cau') {
      const base = normalizeText(w.word);
      const g = vtFresh(vtGaps(w).filter(x => x.o || (normalizeText(x.ans) === base && base.split(' ').length <= 2)), w, r, shown);
      if (!g) return null;
      let o;
      if (g.o) {
        const items = shuffle(g.o.map((t, i) => ({ t, ok: i === g.a })), r);
        o = { options: items.map(x => x.t), answer: items.findIndex(x => x.ok), behind: items.map(x => ({ word: x.t, meaning: x.ok ? m : ctx.meaningOf(x.t) })) };
      } else o = vtWordOpts(w, ctx, g.ans);
      return o ? put(Object.assign({ text: g.s, full: vtFill(g.s, g.ans), vi: g.vi, explain: g.v || '', sid: g.sid }, o)) : null;
    }
    if (kind === 'gocau') {
      if (!vtTypable(w)) return null;
      const g = vtFresh(vtGaps(w).filter(x => /^[A-Za-z' -]+$/.test(x.ans)), w, r, shown);
      if (!g) return null;
      return put({ type: 'type', text: g.s, sub: vtMaskWord(m, w.word), hint: vtHint(g.ans), answerText: g.ans, full: vtFill(g.s, g.ans), vi: g.vi, explain: g.v || '', sid: g.sid });
    }
    if (kind === 'cum') {
      const base = normalizeText(w.word);
      if (base.split(' ').length > 2) return null;   // cụm dài ("strictly ____" → follow the landlord's rules) nhìn phương án là ra
      const list = (Array.isArray(w.collocations) ? w.collocations : []).map(c => {
        const z = vtCloze(w.word, c && c.en);
        return z && normalizeText(z.ans) === base && normalizeText(c.en) !== base ? { s: z.s, ans: z.ans, vi: String((c && c.vi) || ''), sid: vtSid(c.en) } : null;
      }).filter(Boolean);
      const g = vtFresh(list, w, r, shown);
      const o = g && vtWordOpts(w, ctx, g.ans);
      return o ? put(Object.assign({ text: g.s, sub: g.vi, full: vtFill(g.s, g.ans), vi: g.vi, sid: g.sid }, o)) : null;
    }
    if (kind === 'dongnghia') {
      const key = normalizeText(w.word);
      // Từ đồng nghĩa có chung một từ với đề ("sense of ownership" và "pride of ownership") thì nhìn chữ là ra, bỏ.
      // Từ đơn mà đồng nghĩa là cả cụm giải thích ("seismic sea wave") cũng bỏ: cụm duy nhất giữa ba từ đơn.
      const stems = s => normalizeText(s).split(' ').filter(x => x.length >= 4).map(x => x.slice(0, 5));
      const mine = new Set(stems(key));
      const syn = (Array.isArray(w.synonyms) ? w.synonyms : []).filter(s => typeof s === 'string' && normalizeText(s) && !(' ' + normalizeText(s) + ' ').includes(' ' + key + ' ')
        && !stems(s).some(x => mine.has(x)) && (key.indexOf(' ') >= 0 || normalizeText(s).indexOf(' ') < 0)).map(s => ({ s, sid: vtSid('syn ' + s) }));
      const g = vtFresh(syn, w, r, shown);
      const shapePos = { v: 'verb', p: 'adv', n: 'noun', s: '' }[vtShape(w.word)];
      const o = g && vtWordOpts(w, ctx, g.s, Object.assign({}, w, { word: g.s, pos: normalizeText(g.s).indexOf(' ') < 0 && shapePos !== undefined ? shapePos : w.pos, synonyms: (w.synonyms || []).concat([w.word]) }));
      if (!o) return null;
      o.behind[o.answer] = { word: g.s, meaning: m };
      return put(Object.assign({ text: w.word, mark: w.word, sid: g.sid }, o));
    }
    if (kind === 'dang') {
      const f1 = vtFresh((w.drills || []).filter(x => x.k === 'form').map(x => Object.assign({ sid: vtDrillSid(x) }, x)), w, r, shown);
      if (f1) return put({ type: 'type', ask: 'Gõ dạng đúng của "' + f1.b + '" vào chỗ trống', text: f1.s, hint: '', answerText: f1.r, full: vtFill(f1.s, f1.r), explain: f1.v, sid: f1.sid });
      const key = normalizeText(w.word);
      const fam = (Array.isArray(w.word_family) ? w.word_family : []).filter(f => f && f.word && /^[A-Za-z-]+$/.test(f.word) && VT_POS_VI[normPos(f.pos)] && normalizeText(f.word) !== key);
      const cnt = {};
      fam.forEach(f => { const p = VT_POS_VI[normPos(f.pos)]; cnt[p] = (cnt[p] || 0) + 1; });
      const own = VT_POS_VI[normPos(w.pos)] || '';
      const g = vtFresh(fam.filter(f => { const p = VT_POS_VI[normPos(f.pos)]; return cnt[p] === 1 && p !== own; }).map(f => Object.assign({ sid: vtSid('fam ' + f.word) }, f)), w, r, shown);
      if (!g || key.indexOf(' ') >= 0) return null;
      const posVi = VT_POS_VI[normPos(g.pos)], full = g.word + (g.meaning_vi ? ': ' + g.meaning_vi : '');
      // Phương án chỉ lấy trong đúng họ từ, không đưa từ gốc (đề hỏi loại từ khác nên từ gốc luôn sai) hay từ lạ. Họ ít từ thì cho tự gõ.
      const words = [];
      shuffle(fam.map(f => f.word), r).forEach(x => { if (words.length < 3 && normalizeText(x) !== normalizeText(g.word) && !words.some(y => normalizeText(y) === normalizeText(x))) words.push(x); });
      if (words.length < 2) return put({ type: 'type', ask: 'Gõ ' + posVi + ' cùng họ với "' + w.word + '"', text: vtMaskWord(g.meaning_vi, g.word), hint: vtHint(g.word), answerText: g.word, full, sid: g.sid });
      const opts = shuffle([g.word].concat(words), r);
      return put({ ask: 'Chọn ' + posVi + ' cùng họ với "' + w.word + '"', text: vtMaskWord(g.meaning_vi, g.word), options: opts, answer: opts.indexOf(g.word), full, sid: g.sid });
    }
    return null;
  }

  // Chấm câu tự gõ. variant: đúng từ nhưng khác dạng chia; near: sai một chữ cái (vẫn tính sai, IELTS sai chính tả là mất điểm).
  function vtCheck(q, typed) {
    const t = normalizeText(typed).replace(/ /g, ''), a = normalizeText(q && q.answerText).replace(/ /g, '');
    if (!t || !a) return { ok: false };
    if (t === a) return { ok: true };
    if (q.kind !== 'dang') {
      const base = normalizeText(q.word).replace(/ /g, '');
      if (t === base || isRegularForm(t, a) || ieltsSpellKey(t) === ieltsSpellKey(a)) return { ok: true, variant: true };   // colour và color đều đúng
    }
    if (a.length < 4) return { ok: false };
    if (ieltsLev(t, a) === 1) return { ok: false, near: true };
    // hai chữ cái đứng cạnh nhau bị đổi chỗ (recieve)
    const i = t.length === a.length ? t.split('').findIndex((c, j) => c !== a[j]) : -1;
    return i >= 0 && t[i] === a[i + 1] && t[i + 1] === a[i] && t.slice(i + 2) === a.slice(i + 2) ? { ok: false, near: true, swap: true } : { ok: false };
  }

  // Chữ hiện trên màn của một câu (cả phần giải thích sau khi trả lời), để câu kế không bị lộ đáp án.
  function vtTexts(q, extra) {
    if (!q) return { en: '', vi: '' };
    const parts = [q.word, q.meaning, q.text, q.sub, q.full, q.vi, q.explain, q.ask, q.answerText].concat(q.options || [], extra || []).filter(Boolean).join(' . ');
    return { en: ' ' + normalizeText(parts) + ' ', vi: ' ' + vtVi(parts) + ' ' };
  }
  // 2: lộ hẳn (câu gõ mà chữ đáp án vừa hiện, hoặc cả từ và nghĩa vừa hiện cùng lúc); 1: từ đáp án vừa hiện làm phương án; 0: không lộ.
  function vtLeak(q, prev) {
    if (!q || !prev || !prev.en) return 0;
    const has = s => { const k = normalizeText(s); return !!k && prev.en.includes(' ' + k + ' '); };
    if (q.type === 'type' && (has(q.answerText) || has(q.word))) return 2;
    const wordSeen = has(q.word);
    const m = vtVi(shortSense(q.meaning));
    if (wordSeen && m && prev.vi.includes(' ' + m + ' ')) return 2;
    return wordSeen || (q.options && (q.kind === 'dang' || q.kind === 'dongnghia') && has(q.options[q.answer])) ? 1 : 0;
  }

  // ---------------- Lượt luyện trộn: Học từ mới và Hộp 1 dùng chung ----------------
  // words: mục từ (đã ghép thẻ). opts: { vocab, need (số lần đúng liên tiếp để đạt, mặc định 2), rand, fillers (từ xen khi còn một từ),
  // shown: { id: [câu đã hiện trên thẻ] }, noAudio, groups (kiểu bài đã chọn, xem VT_GROUPS) }.
  function vtSession(words, opts) {
    const o = opts || {};
    const map = new Map();
    const items = [];
    (Array.isArray(words) ? words : []).forEach(w => {
      if (!w || !w.id || map.has(w.id)) return;
      map.set(w.id, w);
      items.push({ id: w.id, need: Math.max(1, Number(o.need) || 2), again: Math.max(0, Number(o.again) || 0), got: [], wrong: 0, asked: 0, last: -99, done: false, failed: false, rescued: false, first: null });
    });
    const fillers = [];
    (Array.isArray(o.fillers) ? o.fillers : []).forEach(w => { if (w && w.id && !map.has(w.id)) { map.set(w.id, w); fillers.push(w.id); } });
    const shown = {};
    Object.keys(o.shown || {}).forEach(id => { shown[id] = new Set((o.shown[id] || []).map(vtSid)); });
    const base = Array.isArray(o.vocab) ? o.vocab : [];
    const pool = base.map(v => (v && map.has(v.id) ? map.get(v.id) : v)).concat(Array.from(map.values()).filter(w => !base.some(v => v && v.id === w.id)));
    const st = { words: map, items, fillers, shown, pool, rand: typeof o.rand === 'function' ? o.rand : Math.random, noAudio: !!o.noAudio, step: 0, prevId: '', prev: { en: '', vi: '' }, lastAsk: {}, only: null };
    vtUseGroups(st, o.groups);
    return st;
  }
  function vtCtx(st, id) {
    const mates = new Set(st.items.map(x => x.id));
    return {
      rand: st.rand,
      shown: st.shown[id] || null,
      confusers: (w, byGram) => vtConfusers(w, st.pool, { mates, rand: st.rand, byGram: !!byGram }),
      meaningOf: t => { const k = normalizeText(t); const v = st.pool.find(x => x && normalizeText(x.word) === k && vtMeaning(x)); return v ? vtMeaning(v) : ''; },
    };
  }
  // Chọn dạng cho một từ: khác dạng lần trước (kể cả lần trước ở hôm khác); lần đầu nhận diện, lần chốt thì tự gõ / dạng từ / sửa lỗi.
  // strict: chỉ dựng dạng thuộc kiểu bài người học chọn. Không strict mà có chọn kiểu: dạng ngoài kiểu xếp sau cùng, chỉ dùng khi từ thiếu dữ liệu.
  function vtPick(st, id, it, maxLeak, any, strict) {
    const w = st.words.get(id);
    if (!w) return null;
    const ctx = vtCtx(st, id);
    const hist = vtHist(w).map(x => x.k), last = vtLastKind(w), inRun = new Set(it ? it.kinds || [] : []);
    const wantDeep = it ? (it.need > 1 ? it.got.length >= it.need - 1 : true) : false;
    // Dạng vừa hỏi gần đây xếp sau dạng hỏi lâu rồi, dạng chưa hỏi đứng đầu
    const ago = k => { const i = hist.lastIndexOf(k); return i < 0 ? 0 : Math.max(0.3, 1.7 - 0.13 * (hist.length - 1 - i)); };
    const only = st.only, askedNow = it ? inRun.has(last) : st.lastAsk[id] !== undefined;
    // Một kiểu chỉ có hai đến bốn dạng nên cho hỏi lại đúng dạng lần trước, miễn là câu khác (hoặc lần trước ở hôm khác).
    const all = Object.keys(VT_KINDS).filter(k => (strict ? only.has(k) : any || k !== last) && !(st.noAudio && VT_KINDS[k].audio));
    const rank = k => (!!VT_KINDS[k].deep === wantDeep ? 0 : 4) + (inRun.has(k) ? 2 : 0) + ago(k) + st.rand() * 0.9 + (strict && k === last ? 5 : 0) + (only && !only.has(k) ? 20 : 0);
    const order = all.map(k => [k, rank(k)]).sort((a, b) => a[1] - b[1]);
    // Câu vừa làm rồi thì người học nhớ đáp án chứ không nhớ từ: để sau mọi dạng còn câu mới cùng nhóm.
    const used = vtUsedSids(w);
    let old = null;
    for (let i = 0; i < order.length; i++) {
      if (old && old[1] <= order[i][1]) break;
      const q = vtBuild(order[i][0], w, ctx);
      if (!q || vtLeak(q, st.prev) > maxLeak) continue;
      if (strict && q.kind === last && askedNow && (!q.sid || used.has(q.sid))) continue;
      if (!q.sid || !used.has(q.sid)) return q;
      if (!old || order[i][1] + 3.9 < old[1]) old = [q, order[i][1] + 3.9];
    }
    return old && old[0];
  }
  // Câu kế tiếp; null khi mọi từ đã đạt. Còn đúng một từ thì xen một từ khác (đã đạt trong lượt, hoặc fillers) để không hỏi liền hai câu.
  function vtNext(st) {
    const open = st.items.filter(x => !x.done);
    if (!open.length) return null;
    const cand = open.filter(x => x.id !== st.prevId);
    const jit = list => list.map(x => [x, x.last + st.rand() * 1.5]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const far = jit(cand.filter(x => st.step - x.last >= VT_GAP)), near = jit(cand.filter(x => st.step - x.last < VT_GAP));
    const spare = st.items.filter(x => x.done && x.id !== st.prevId).map(x => x.id).concat(st.fillers.filter(id => id !== st.prevId))
      .map(id => [id, (st.lastAsk[id] === undefined ? -99 : st.lastAsk[id]) + st.rand()]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const tryItems = (list, leak, any, strict) => { for (let i = 0; i < list.length; i++) { const q = vtPick(st, list[i].id, list[i], leak, any, strict); if (q) return q; } return null; };
    const trySpare = (leak, strict) => {
      for (let i = 0; i < Math.min(spare.length, 6); i++) { const q = vtPick(st, spare[i], null, leak, false, strict); if (q) { q.filler = true; return q; } }
      return null;
    };
    // Người học chọn kiểu bài: từ nào còn câu thuộc kiểu đó thì hỏi trước. Hết mới tới các từ thiếu câu, hỏi bằng kiểu khác.
    if (st.only) {
      const q = tryItems(far, 0, false, true) || tryItems(far, 1, false, true) || (near.length === 1 ? trySpare(1, true) : null) || tryItems(near, 0, false, true) || tryItems(near, 1, false, true);
      if (q) return q;
    }
    return tryItems(far, 0) || tryItems(far, 1) || (near.length && near.length < 2 ? trySpare(1) : null) || tryItems(near, 0) || tryItems(near, 1) || trySpare(1)
      || tryItems(open, 1) || tryItems(open, 2) || tryItems(open, 2, true) || null;   // cuối cùng: từ thiếu dữ liệu, chỉ có một dạng
  }
  // Ghi lần hỏi vào mục từ (dạng + mã câu) để lần sau, kể cả hôm khác, không lặp.
  function vtMark(w, q) {
    const n = Object.assign({}, w);
    n.bt = (Array.isArray(w.bt) ? w.bt : []).concat([q.kind + '|' + (q.sid || '')]).slice(-VT_HIST);
    return n;
  }
  // Ghi từ vừa chọn nhầm để lần sau đem ra đối chiếu và làm phương án nhiễu.
  function vtAddMix(w, wrong) {
    const x = wrong && String(wrong.word || '').trim();
    if (!x || normalizeText(x) === normalizeText(w && w.word)) return w;
    const n = Object.assign({}, w);
    const list = (Array.isArray(w.mx) ? w.mx : []).map(y => Object.assign({}, y));
    const cur = list.find(y => normalizeText(y.w) === normalizeText(x));
    if (cur) cur.n = (Number(cur.n) || 1) + 1; else list.push({ w: x, m: String(wrong.meaning || ''), n: 1 });
    n.mx = list.sort((a, b) => b.n - a.n).slice(0, 4);
    return n;
  }
  const vtIsLeech = w => (Number(w && w.lapses) || 0) >= VT_LEECH;
  // Ghi kết quả một câu. picked: phương án đã chọn (câu trắc nghiệm). Trả { passed, failed, rescue, filler, wrong, contrast, word }.
  // word: mục từ kèm lịch sử dạng bài mới; người gọi chép bt, mx vào sổ.
  function vtAnswer(st, q, ok, picked) {
    let w = vtMark(st.words.get(q.wordId) || { id: q.wordId, word: q.word }, q);
    let contrast = null;
    if (!ok && Array.isArray(q.behind) && q.behind[picked] && q.behind[picked].word) {
      contrast = q.behind[picked];
      if (q.kind !== 'dongnghia') w = vtAddMix(w, contrast);
    }
    st.words.set(q.wordId, w);
    st.lastAsk[q.wordId] = st.step;
    const out = { passed: false, failed: false, rescue: false, filler: !!q.filler, wrong: 0, contrast, word: w };
    const it = st.items.find(x => x.id === q.wordId);
    if (it && !q.filler) {
      it.last = st.step;
      it.asked++;
      it.kinds = (it.kinds || []).concat([q.kind]);
      if (it.first === null) it.first = !!ok;
      if (ok) {
        it.got.push(q.kind);
        if (it.got.length >= it.need) { it.done = true; out.passed = true; }
      } else {
        it.wrong++;
        it.got = [];
        it.need = Math.max(it.need, it.again || 0);   // Hộp 1: đúng ngay câu đầu là đạt, đã sai thì phải đúng 2 câu liền
        if (it.wrong >= VT_MAX_WRONG) { it.done = true; it.failed = true; out.failed = true; }
        else if (!it.rescued && (it.wrong >= 2 || vtIsLeech(w))) { it.rescued = true; out.rescue = true; }
      }
      out.wrong = it.wrong;
    }
    st.step++;
    st.prevId = q.wordId;
    st.prev = vtTexts(q, contrast ? [contrast.word, contrast.meaning] : []);
    return out;
  }
  // Báo cho lượt luyện biết màn vừa rồi còn hiện thêm chữ gì (màn đối chiếu), để câu kế không trùng đáp án.
  function vtShown(st, parts) {
    const t = (Array.isArray(parts) ? parts : [parts]).filter(Boolean).join(' . ');
    st.prev = { en: st.prev.en + normalizeText(t) + ' ', vi: st.prev.vi + vtVi(t) + ' ' };
  }
  function vtProgress(st) {
    const need = st.items.reduce((s, x) => s + x.need, 0);
    const got = st.items.reduce((s, x) => s + (x.done ? x.need : x.got.length), 0);
    return { total: st.items.length, done: st.items.filter(x => x.done).length, pct: need ? Math.round((100 * got) / need) : 100 };
  }
  // Từ đang luyện trong lượt. Từ mới chưa đạt thì bản trong sổ còn trống nghĩa, ví dụ, mẹo nhớ (nằm ở thẻ học), nên lấy bản trong lượt
  // làm chính, sổ lấp chỗ trống. Riêng phần "Cách nhớ" ghi thẳng vào sổ giữa lượt thì theo sổ.
  function vtLive(inBook, inRound) {
    if (!inBook || !inRound) return inBook || inRound || null;
    const has = v => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null);
    const n = Object.assign({}, inBook);
    Object.keys(inRound).forEach(k => {
      if (has(inRound[k]) && !(['mnemonic_vi', 'explain_vi', 'etymology_vi', 'phonetic_vi', 'mySent'].includes(k) && has(inBook[k]))) n[k] = inRound[k];
    });
    return n;
  }
  // Màn đổi cách học cho từ sai nhiều: tối đa 2 từ hay nhầm (từng chọn nhầm trước, rồi từ gần mặt chữ), mẹo nhớ, câu tự đặt.
  function vtRescue(w, pool) {
    const byKey = k => (Array.isArray(pool) ? pool : []).find(v => v && v.id !== w.id && normalizeText(v.word) === k);
    const rivals = [];
    const add = (word, meaning) => {
      const k = normalizeText(word);
      if (!k || rivals.length >= 2 || rivals.some(x => normalizeText(x.word) === k)) return;
      const v = byKey(k);
      const mean = (v && vtMeaning(v)) || String(meaning || '');
      if (mean) rivals.push({ word, meaning: mean, ipa: (v && v.ipa) || '', pos: (v && v.pos) || '' });
    };
    (Array.isArray(w.mx) ? w.mx : []).forEach(x => add(x.w, x.m));
    if (rivals.length < 2) vtConfusers(w, pool, { n: 2 }).forEach(x => add(x.word, x.meaning));
    const ex = (Array.isArray(w.examples) ? w.examples : [])[0];
    return { word: w.word, ipa: w.ipa || '', meaning: vtMeaning(w), rivals, mnemonic: String(w.mnemonic_vi || ''), explain: String(w.explain_vi || ''), example: ex && ex.en ? ex : null, mySent: String(w.mySent || '') };
  }
  // Thẻ học chỉ hiện một phần: câu ví dụ thứ hai trở đi và collocation cuối để dành cho phần luyện, nên câu trong bài tập khác câu trên thẻ.
  // Phrasal verb giữ đủ ví dụ vì mỗi câu ứng với một nghĩa.
  function vtHoldout(card, w) {
    const ex = Array.isArray(card && card.examples) ? card.examples : [];
    const col = Array.isArray(card && card.collocations) ? card.collocations : [];
    const pv = w && w.kind === 'pv';
    const examples = pv ? ex : ex.slice(0, 1), collocations = col.length >= 3 ? col.slice(0, -1) : col;
    return { examples, collocations, heldEx: ex.length - examples.length, shown: [card && card.guess_sentence].concat(examples.map(e => e.en), collocations.map(c => c.en)).filter(Boolean) };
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
    // Dấu câu, dấu gạch coi như dấu cách: gõ "two sum" ra bài có mã "two-sum" hay hàm "twoSum"
    const norm = x => stripDiacritics(x).replace(/[^a-z0-9]+/g, ' ').trim();
    const q = norm(o.query);
    return list.filter(p => {
      if (!p || !p.id) return false;
      if (diff && p.difficulty !== diff) return false;
      if (tag && (!Array.isArray(p.tags) || !p.tags.includes(tag))) return false;
      const st = dsaProblemStatus(dsaMap[p.id]);
      if (status && st !== status) return false;
      if (q) {
        const tagText = (p.tags || []).map(t => t + ' ' + (DSA_TAG_LABELS[t] || '')).join(' ');
        const hay = norm([p.id, p.title, p.fn, String(p.fn || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2'), tagText, p.statement].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ---------------- Ôn tập theo hộp dùng chung (DSA, Kotlin, IELTS) ----------------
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
  // Kiểu thẻ người học chọn ở Lật thẻ ('word,listen'); rỗng là trộn đủ bốn kiểu.
  const flashKinds = v => mixPick(v, VOCAB_PROMPT_KINDS);
  const flashKindToggle = (v, id) => mixToggle(v, id, VOCAB_PROMPT_KINDS);
  // Kiểu câu hỏi cho lần ôn thứ n của một từ: lần lượt từ → nghĩa, nghĩa → từ, câu đục lỗ, nghe → nghĩa (bỏ kiểu không đủ dữ liệu)
  // only: kiểu thẻ đã chọn. Từ không có dữ liệu cho kiểu nào trong đó thì vẫn hỏi bằng kiểu khác, không bỏ qua từ.
  function vocabPromptKind(w, extra, only) {
    const n = Math.max(0, Number(w && w.n) || 0) + Math.max(0, Number(extra) || 0);
    // Chỉ xoay trong các kiểu từ này có đủ dữ liệu (nghĩa, câu ví dụ), để các kiểu đều nhau; hash (không âm) cho mỗi từ một điểm bắt đầu
    const have = VOCAB_PROMPT_KINDS.filter(kind =>
      (kind !== 'meaning' || String((w && w.meaning) || '').trim()) && (kind !== 'cloze' || vocabCloze(w)));
    const want = flashKinds(only), picked = have.filter(kind => want.includes(kind));
    const avail = picked.length ? picked : have;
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
  // Nhịp nói tự nhiên của các giọng Kokoro lệch nhau, nên máy đọc lời thoại nhân tốc độ theo bảng này để mọi người nói khoảng 11,5 chữ cái
  // mỗi giây (khoảng 2,8 từ/giây, tính cả chỗ ngắt). Mốc lấy từ audio thật, đo 22/12/2026: Cambridge 11 Part 2–4 khoảng 10,8, tám đoạn mẫu
  // của ielts.org khoảng 12,0. Nhịp từng giọng đo trên cùng ba lượt nói (98 từ) của đề tự soạn, giữ chỗ ngắt tự nhiên (pause = 1):
  // chậm nhất Nicole 9,8, nhanh nhất Puck 13,2. Hệ số là bội của 0,05 (server làm tròn tới 0,05), giữ trong 0,85–1,3 cho giọng khỏi méo.
  const KOKORO_PACE = { bf_isabella: 1, bm_george: 1.1, bm_fable: 1.1, bf_emma: 0.95, am_puck: 0.85, af_bella: 0.95, af_heart: 0.9, am_fenrir: 0.9,
    am_michael: 1.05, bm_lewis: 1.05, bm_daniel: 1, am_echo: 1.05, af_sarah: 1, af_nicole: 1.15, af_kore: 0.9, af_aoede: 0.9 };
  const kokoroPace = id => KOKORO_PACE[String(id || '').replace(KOKORO_PREFIX, '')] || 1;
  // Địa chỉ xin một câu của đề nghe tự soạn: đúng nhịp của giọng, giữ chỗ ngắt tự nhiên (pause = 1, xem NATURAL_SILENCE ở server/tts.js).
  // Chỗ soạn trước và chỗ phát đều gọi hàm này để dùng chung file đệm.
  const listenTtsUrl = (voice, text) => '/api/tts?voice=' + encodeURIComponent(voice) + '&speed=' + kokoroPace(voice) + '&pause=1&text=' + encodeURIComponent(text);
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
  // Chọn giọng chính (theo tên người dùng chọn nếu còn) và giọng thứ hai cho "người gọi".
  // callerName: giọng người gọi người dùng chọn tay; trùng giọng chính hoặc không còn thì tự chọn giọng khác chất lượng gần bằng.
  function pickVoices(voices, preferredName, callerName) {
    const ranked = rankVoices(voices);
    const main = ranked.find(v => v.name === preferredName) || ranked[0] || null;
    let chosen = main && callerName ? ranked.find(v => v.name === callerName && v.name !== main.name) : null;
    if (!chosen && main && isKokoroVoice(main.name)) chosen = ranked.find(v => v.name === KOKORO_PREFIX + kokoroPartner(kokoroId(main.name))) || null;
    const alt = main ? (chosen || ranked.find(v => v !== main && v.name !== main.name && !voiceIsChild(v) && voiceScore(v) >= voiceScore(main) - 25) || main) : null;
    return { main, alt, ranked };
  }
  // Vùng giọng theo mã ngôn ngữ ( giọng Mỹ, Anh, Úc, Canada)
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
    if (!patch || typeof patch !== 'object') return { state, applied: false };
    if (patch.kind === 'ielts_result') {
      const { skill, attemptId, result, today } = patch;
      if (!state || !IELTS_WS.includes(skill) || !result || !ieltsIsBand(result.band) ||
          !ieltsWSFind(state.ielts, skill, attemptId)) return { state, applied: false };
      const ielts = ieltsWSSetResult(state.ielts, skill, attemptId, result, today);
      return { state: Object.assign({}, state, { ielts }), applied: true };
    }
    if (patch.kind === 'ielts_sent_result') {
      const { setId, result, today } = patch;
      if (!state || !result || !Array.isArray(result.sentences) || !ieltsSentFind(state.ielts, setId)) return { state, applied: false };
      return { state: Object.assign({}, state, { ielts: ieltsSentSetResult(state.ielts, setId, result, today) }), applied: true };
    }
    if (patch.kind === 'study_plan') return applyStudyPlanPatch(state, patch);
    return { state, applied: false };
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

  // ---------------- Gộp dữ liệu khi hai tab cùng lưu (22/12/2026) ----------------
  // Web mở hai khu ở hai tab, chung một file dữ liệu. Tab lưu sau bị server từ chối (409) vì lệch số phiên bản; trước đây tab đó ngừng lưu
  // hẳn, bài viết dở trong tab coi như mất. Giờ so ba bản: gốc (lần đồng bộ gần nhất), bản của tab này, bản trên server.
  // Chỗ nào chỉ một bên sửa thì lấy bên đó. Cùng một chỗ mà hai bên sửa khác nhau thì trả ok: false, tab báo tải lại như cũ, không đoán.
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function sameData(a, b) {
    if (a === b) return true;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => sameData(x, b[i]));
    if (!isObj(a) || !isObj(b)) return false;
    const has = o => Object.keys(o).filter(x => o[x] !== undefined);
    const ka = has(a);
    return ka.length === has(b).length && ka.every(x => sameData(a[x], b[x]));
  }
  // Số cộng dồn: XP, tiến độ bước, số từ mới, số lượt nhớ đúng trong ngày. Hai tab cùng cộng thì cộng cả hai phần.
  const MERGE_SUM = /^(xp|days\/[^/]+\/(xp|newLearned|rv\/[^/]+|quests\/[^/]+\/progress))$/;
  // Hai tab cùng đánh dấu xong thì là xong
  const MERGE_OR = /^days\/[^/]+\/(full|rerolled|quests\/[^/]+\/(done|rewarded))$/;
  // Lựa chọn hiển thị, số liệu chép từ sheet, chữ mô tả của kế hoạch ngày: khác nhau thì giữ bản của tab đang dùng
  const MERGE_MINE = /^(days\/|thesisSummary|vocabKho|vocabTab$|vocabScope$|vtKinds$|flashKinds$|reviewGame$|newWordAlbum$|grammarDiff$|ivCfg|imgRecent$)/;
  const hasIds = a => Array.isArray(a) && a.every(x => isObj(x) && x.id !== undefined && x.id !== null) && new Set(a.map(x => String(x.id))).size === a.length;
  function mergeNode(b, l, r, path) {
    if (sameData(l, r) || sameData(b, r)) return l;
    if (sameData(b, l)) return r;
    if (path === 'streak' && isObj(l) && isObj(r)) {
      const newer = String(l.last || '') !== String(r.last || '') ? String(l.last || '') > String(r.last || '') : (Number(l.count) || 0) >= (Number(r.count) || 0);
      return newer ? l : r;
    }
    if (MERGE_SUM.test(path)) return (Number(l) || 0) + (Number(r) || 0) - (Number(b) || 0);
    if (MERGE_OR.test(path)) return !!(l || r);
    if (isObj(l) && isObj(r)) {
      const bb = isObj(b) ? b : {};
      const out = {};
      Object.keys(l).concat(Object.keys(r).filter(k => !(k in l))).forEach(k => {
        const v = mergeNode(bb[k], l[k], r[k], path ? path + '/' + k : k);
        if (v !== undefined) out[k] = v;
      });
      if (/^days\/[^/]+\/quests\/[^/]+$/.test(path) && Number(out.target) > 0) {
        out.progress = Math.min(Number(out.target), Number(out.progress) || 0);
        if (out.progress >= Number(out.target)) out.done = true;
      }
      return out;
    }
    if (Array.isArray(l) && Array.isArray(r)) {
      const bb = Array.isArray(b) ? b : [];
      if (hasIds(l) && hasIds(r) && hasIds(bb)) {
        const by = a => new Map(a.map(x => [String(x.id), x]));
        const B = by(bb), L = by(l), R = by(r);
        const pick = id => mergeNode(B.get(id), L.get(id), R.get(id), path + '/' + id);
        const out = l.map(x => pick(String(x.id))).filter(x => x !== undefined);
        // Mục mới của bên kia: danh sách xếp mới trước thì vẫn để đầu, không thì nối vào cuối
        const firstShared = r.findIndex(x => L.has(String(x.id)));
        const head = [], tail = [];
        r.forEach((x, i) => {
          if (L.has(String(x.id))) return;
          const v = pick(String(x.id));
          if (v !== undefined) (firstShared > i ? head : tail).push(v);
        });
        return head.concat(out, tail);
      }
      // Danh sách chỉ nối thêm: gốc còn nguyên ở đầu cả hai bản
      const grown = a => a.length >= bb.length && sameData(a.slice(0, bb.length), bb);
      if (grown(l) && grown(r)) return r.concat(l.slice(bb.length));
    }
    if (MERGE_MINE.test(path)) return l;
    // Một bên xóa, bên kia sửa tiếp: giữ bản đã sửa
    if (l === undefined) return r;
    if (r === undefined) return l;
    throw new Error('gop:' + path);
  }
  // Trả { ok, data, remoteKeys } (remoteKeys: các phần bên kia đã đổi so với gốc) hoặc { ok: false, at: chỗ hai bên sửa khác nhau }
  function mergeData3(base, mine, theirs) {
    try {
      const top = isObj(theirs) && isObj(mine) && isObj(base);
      const remoteKeys = top ? Object.keys(theirs).filter(k => theirs[k] !== undefined && !sameData(base[k], theirs[k])) : [];
      if (!top) return { ok: true, data: mergeNode(base, mine, theirs, ''), remoteKeys };
      const data = Object.assign({}, mine);
      remoteKeys.forEach(k => { data[k] = mergeNode(base[k], mine[k], theirs[k], k); });
      return { ok: true, data, remoteKeys };
    } catch (e) {
      const m = /^gop:(.*)$/.exec(String(e && e.message));
      if (!m) throw e;
      return { ok: false, at: m[1], remoteKeys: [] };
    }
  }
  // ---------------- Phần chưa kịp lưu lúc đóng trang ----------------
  // Dữ liệu vài MB không gửi kịp khi trang đang đóng (trình duyệt chỉ cho 64 KB), nên web ghi lại đúng những chỗ khác bản đã lưu
  // gần nhất, lần mở sau áp vào bản lấy từ server. Mỗi chỗ: { p: đường dẫn, h: dấu của giá trị gốc, v: giá trị mới (thiếu là đã xóa) }.
  // Mảng mà phần tử nào cũng có id thì đi theo id (khóa '#<id>').
  const UNSAVED_DEPTH = 5;
  const idArray = a => Array.isArray(a) && a.length > 0 && a.every(x => isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number')) && new Set(a.map(x => String(x.id))).size === a.length;
  const unsavedMark = v => { const j = v === undefined ? '' : JSON.stringify(v); return hashStr(j).toString(36) + '.' + j.length; };
  function unsavedDiff(base, cur) {
    const out = [];
    const walk = (a, b, p) => {
      if (a === b) return;
      if (p.length < UNSAVED_DEPTH && isObj(a) && isObj(b)) {
        new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => walk(a[k], b[k], p.concat(k)));
        return;
      }
      if (p.length < UNSAVED_DEPTH && idArray(a) && idArray(b)) {
        const old = new Map(a.map(x => [String(x.id), x])), now = new Set(b.map(x => String(x.id)));
        b.forEach(x => walk(old.get(String(x.id)), x, p.concat('#' + x.id)));
        a.forEach(x => { if (!now.has(String(x.id))) out.push({ p: p.concat('#' + x.id), h: unsavedMark(x) }); });
        return;
      }
      if (unsavedMark(a) !== unsavedMark(b)) out.push(b === undefined ? { p, h: unsavedMark(a) } : { p, h: unsavedMark(a), v: b });
    };
    walk(base, cur, []);
    return out;
  }
  // Chỗ nào trên server vẫn y như lúc ghi lại thì áp; đã giống bản mới (gửi kịp) hoặc nơi khác đã đổi thì bỏ qua.
  function unsavedApply(data, list) {
    const out = JSON.parse(JSON.stringify(data === undefined ? null : data));
    let applied = 0, skipped = 0;
    const at = (node, k) => (Array.isArray(node) && String(k)[0] === '#' ? node.find(x => x && String(x.id) === String(k).slice(1)) : node[k]);
    (Array.isArray(list) ? list : []).forEach(d => {
      if (!d || !Array.isArray(d.p) || !d.p.length) { skipped++; return; }
      let node = out;
      for (let i = 0; i < d.p.length - 1 && node && typeof node === 'object'; i++) node = at(node, d.p[i]);
      if (!node || typeof node !== 'object') { skipped++; return; }
      const k = d.p[d.p.length - 1], mark = unsavedMark(at(node, k));
      if (mark === unsavedMark(d.v)) return;
      if (mark !== d.h) { skipped++; return; }
      applied++;
      if (Array.isArray(node) && String(k)[0] === '#') {
        const i = node.findIndex(x => x && String(x.id) === String(k).slice(1));
        if (d.v === undefined) node.splice(i, 1); else if (i < 0) node.push(d.v); else node[i] = d.v;
      } else if (d.v === undefined) delete node[k]; else node[k] = d.v;
    });
    return { data: out, applied, skipped };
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
      vi: 'Mở bài Writing Task 2',
      rule_vi: 'Diễn đạt lại vấn đề trong đề IELTS Writing Task 2 bằng từ và cấu trúc của mình rồi nêu rõ quan điểm ngay trong 1–2 câu mở bài (không chép nguyên đề).',
      example: {
        from: 'Do you agree or disagree that employees are more productive when working from home?',
        to: 'Whether remote work improves staff efficiency is widely debated, and I firmly believe that working from home allows employees to accomplish more.',
      },
    },
    {
      id: 'q11-nhac-lai',
      vi: 'Nhắc lại câu hỏi Speaking',
      rule_vi: 'Mở đầu câu trả lời Speaking bằng cách diễn giải lại câu hỏi bằng lời tự nhiên, dễ nói thành tiếng trước khi nêu lập trường và lý do.',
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
    return !!(item && (Array.isArray(item.cards) || Array.isArray(item.say)));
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
    // Mục "nói" (đợt Endava 17/12–21/12): lượt Luyện nói liên tục theo chủ đề, 'new' câu mới hoặc 'weak'/'worst' nói lại câu yếu;
    // đếm câu đã chấm từ ngày của mục trở đi (cvqCountsFor), nên việc dồn từ hôm trước vẫn đếm đúng.
    const from = isDay(item.date) ? item.date : '';
    const say = (Array.isArray(item.say) ? item.say : []).filter(x => x && (x.topic || Array.isArray(x.topics))).map(x => {
      const topics = cvqTopicList(Array.isArray(x.topics) ? x.topics : [x.topic]);
      const mode = cvqMode(x.mode);
      const n = Math.max(0, Math.round(Number(x.n) || 0));
      const prefixes = topics.map(ivPlanTopicPrefix).filter(Boolean);
      const ids = prefixes.length ? Object.keys(concepts).filter(id => prefixes.some(p => id.startsWith(p)) && cvqCountsFor(concepts[id], mode, from)) : [];
      return { topic: topics[0] || '', topics, mode, from, say: true, title: String(x.title || ''), n, count: Math.min(n, ids.length), today: ids.some(id => concepts[id].day === k), carry };
    }).filter(x => x.topics.length);
    cards.push(...say);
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
    // noCarry: ngày không nhận việc dồn từ hôm trước (ngày phỏng vấn chỉ ôn nhẹ)
    for (let i = 0; i < (item.noCarry ? 0 : idx); i++) {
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
    if (tp) return tp.say ? cvqHref(tp.topics, tp.mode, tp.from) : '#/phong-van-cv/luyen?topic=' + encodeURIComponent(tp.topic);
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
      const minutes = st.cards.reduce((s, x) => s + Math.max(0, x.n - x.count) * (x.say ? 3 : 4), 0) + (st.lt.length - st.ltDone) * 15 + (st.algo.length - st.algoDone) * 25 + (st.mock && !st.mockDone ? 45 : 0);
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
          cards: st.cards.map(x => (x.say
            ? { topic: x.topic, topics: x.topics.slice(), mode: x.mode, from: x.from, say: true, title: x.title, n: x.n, count: x.count, carry: x.carry }
            : { topic: x.topic, n: x.n, count: x.count, carry: x.carry })),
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
  // bỏ các bước trong focus.pause, khóa luận tối đa focus.thesisMax phiên,
  // bước Ôn tập không tính Kotlin/React Native. Người học chọn ngày 3/12/2026 (phỏng vấn khoảng 17/12).
  // Cờ thêm cho đợt Endava 7/12–10/12 (kéo dài tới 13/12): thesisOff (bỏ khóa luận),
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

  // ---------- Luyện nói liên tục (#/phong-van-cv/noi, 16/12/2026, ôn gấp phỏng vấn Endava) ----------
  // Người học: "trả lời phỏng vấn liên tục để luyện nói tiếng Anh, không chậm như bây giờ; sửa lỗi dàn trải, không biết sửa chỗ nào".
  // Nói xong là sang câu tiếp, AI chấm nền theo lô (prompt grade_cv_quick, tối đa CVQ_MAX_BATCH câu một lượt).
  // Mỗi câu chỉ có 1 chỗ sửa quan trọng nhất + 1 câu nên nói + tối đa 2 lỗi tiếng Anh; cuối lượt gom lỗi lặp lại.
  const CVQ_MAX_BATCH = 3;
  const CVQ_ROUND_N = 10;
  const CVQ_FIX_KINDS = {
    'thieu-y': 'Thiếu ý chính',
    'sai': 'Nói sai kiến thức',
    'thieu-vi-du': 'Thiếu ví dụ hoặc lúc nào dùng',
    'mo-ho': 'Nói chung chung, chưa rõ ý',
    'lac-de': 'Trả lời lạc đề',
    'none': '',
  };
  const CVQ_EN_KINDS = {
    'dong-tu': 'Thiếu hoặc sai động từ (is/are, does, has…)',
    'thi': 'Sai thì của động từ',
    'mao-tu': 'Mạo từ a / an / the',
    'so-nhieu': 'Số ít, số nhiều',
    'tu-vung': 'Dùng từ chưa đúng',
    'cau-truc': 'Câu lủng củng, sai trật tự từ',
  };
  // new: câu chưa luyện bao giờ (giống nút Luyện). weak: câu đã luyện còn yếu (giống nút Ôn). worst: câu điểm thấp nhất đã luyện.
  const CVQ_MODES = ['new', 'weak', 'worst'];
  const cvqMode = m => (CVQ_MODES.includes(m) ? m : 'new');
  function cvqTopicList(topics) {
    const raw = Array.isArray(topics) ? topics : String(topics || '').split(',');
    const out = [];
    raw.map(t => String(t || '').trim()).filter(t => t && cvTopicById(t)).forEach(t => { if (!out.includes(t)) out.push(t); });
    return out;
  }
  // Chọn n thẻ cho một lượt nói. Câu đã nói hôm nay và câu trong exclude (đã có trong lượt) không chọn lại.
  // weak: điểm lần cuối ≤ 2 hoặc đang cần ôn (đến hạn), điểm thấp trước rồi hạn gần trước; không lấy câu mới bù cho đủ.
  // worst: mọi câu đã luyện, điểm lần cuối thấp trước, rồi điểm trung bình thấp trước.
  // from (mục trong kế hoạch ngày): câu chưa nói lại từ ngày đó được chọn trước, để việc dồn sang hôm sau không lặp câu đã tính.
  function cvqPickCards(cards, concepts, topics, mode, n, today, exclude, from) {
    const k = toDayKey(today === undefined ? dayKey() : today);
    const want = Math.max(1, Math.round(Number(n) || CVQ_ROUND_N));
    const cmap = (concepts && typeof concepts === 'object') ? concepts : {};
    const skip = new Set(Array.isArray(exclude) ? exclude : []);
    const pool = [];
    const seen = new Set();
    cvqTopicList(topics).forEach(t => cvTopicCards(cards, t).forEach(c => { if (!seen.has(c.id)) { seen.add(c.id); pool.push(c); } }));
    const m = cvqMode(mode);
    const since = isDay(from) ? from : '';
    const rows = pool.filter(c => !skip.has(c.id)).map((c, i) => ({ c, i, st: ivCardState(cmap[c.id], k) }));
    const fresh = r => (since && r.st && r.st.day >= since ? 1 : 0);
    let picked;
    if (m === 'new') {
      picked = rows.filter(r => !r.st || !r.st.n);
    } else {
      const done = rows.filter(r => r.st && r.st.n && r.st.day !== k);
      const avg = r => r.st.sum / Math.max(1, r.st.n);
      if (m === 'weak') {
        picked = done.filter(r => r.st.last <= 2 || ivStateReviewReason(r.st, k))
          .sort((a, b) => fresh(a) - fresh(b) || a.st.last - b.st.last || (a.st.due < b.st.due ? -1 : a.st.due > b.st.due ? 1 : 0) || a.i - b.i);
      } else {
        picked = done.sort((a, b) => fresh(a) - fresh(b) || a.st.last - b.st.last || avg(a) - avg(b) || b.st.misses.length - a.st.misses.length || a.i - b.i);
      }
    }
    return picked.slice(0, want).map(r => r.c.id);
  }
  // Số câu còn có thể chọn cho lượt nói (để hiện "còn N câu" và nút Lượt tiếp)
  function cvqAvailable(cards, concepts, topics, mode, today, exclude) {
    return cvqPickCards(cards, concepts, topics, mode, 100000, today, exclude).length;
  }
  // Chọn lô chấm tiếp theo: các câu đã trả lời đang chờ (status 'wait'), theo thứ tự, tối đa max câu
  function cvqPickBatch(items, max) {
    const lim = Math.max(1, Math.min(CVQ_MAX_BATCH, Math.round(Number(max) || CVQ_MAX_BATCH)));
    const out = [];
    (Array.isArray(items) ? items : []).forEach((it, i) => { if (out.length < lim && it && it.status === 'wait') out.push(i); });
    return out;
  }
  // Tổng kết một lượt: điểm TB và câu yếu tính lần nói đầu (không tính lượt Nói lại), lỗi gom theo loại,
  // 3 loại lỗi xuất hiện nhiều nhất (nội dung trước tiếng Anh khi bằng số lần), kèm số câu và một ví dụ.
  // Lượt "Nói lại" là một mục riêng trong danh sách, retryOf = chỉ số câu gốc (có thể là 0)
  const cvqIsRetry = it => !!it && Number.isInteger(it.retryOf) && it.retryOf >= 0;
  function cvqRoundSummary(items) {
    const list = Array.isArray(items) ? items : [];
    const first = list.map((it, i) => ({ it, i })).filter(x => x.it && !cvqIsRetry(x.it)).map((x, n) => ({ it: x.it, q: n + 1 }));
    const graded = first.filter(x => x.it.result && Number.isFinite(Number(x.it.result.score)));
    const best = {};
    list.forEach(it => {
      if (!it || !it.result) return;
      const id = it.cardId;
      best[id] = Math.max(best[id] || 0, Number(it.result.score) || 0);
    });
    const weakIds = [];
    // Câu yếu: lần đầu ≤ 2 điểm hoặc bấm "Không biết", và chưa có lượt nói lại nào được từ 3 điểm (theo thứ tự câu)
    first.forEach(x => {
      const low = x.it.status === 'skip' || (x.it.result && Number.isFinite(Number(x.it.result.score)) && Number(x.it.result.score) <= 2);
      if (low && (best[x.it.cardId] || 0) <= 2 && !weakIds.includes(x.it.cardId)) weakIds.push(x.it.cardId);
    });
    const groups = new Map();
    const add = (key, group, label, q, example) => {
      if (!groups.has(key)) groups.set(key, { kind: key.split(':')[1], group, label, count: 0, qs: [], example, order: groups.size });
      const g = groups.get(key);
      g.count++;
      if (!g.qs.includes(q)) g.qs.push(q);
    };
    graded.forEach(x => {
      const r = x.it.result;
      if (r.fix_kind && r.fix_kind !== 'none' && CVQ_FIX_KINDS[r.fix_kind] && r.fix_vi) add('content:' + r.fix_kind, 'content', CVQ_FIX_KINDS[r.fix_kind], x.q, { fix: r.fix_vi });
      (Array.isArray(r.english) ? r.english : []).forEach(e => {
        if (e && CVQ_EN_KINDS[e.kind]) add('en:' + e.kind, 'en', CVQ_EN_KINDS[e.kind], x.q, { said: e.said, better: e.better });
      });
    });
    const top = Array.from(groups.values())
      .sort((a, b) => b.count - a.count || (a.group === b.group ? 0 : a.group === 'content' ? -1 : 1) || a.order - b.order)
      .slice(0, 3)
      .map(g => ({ kind: g.kind, group: g.group, label: g.label, count: g.count, qs: g.qs, repeated: g.count >= 2, example: g.example }));
    const sum = graded.reduce((s, x) => s + Number(x.it.result.score), 0);
    return {
      answered: first.filter(x => x.it.status && x.it.status !== 'ask').length,
      graded: graded.length,
      avg: graded.length ? Math.round(sum / graded.length * 10) / 10 : null,
      low: graded.filter(x => Number(x.it.result.score) <= 2).length,
      weakIds,
      pending: list.filter(it => it && (it.status === 'wait' || it.status === 'grading')).length,
      errors: list.filter(it => it && it.status === 'error').length,
      top,
    };
  }
  // Kế hoạch ngày: một câu tính cho mục "nói" (say) của ngày bắt đầu từ ngày from khi đã chấm từ ngày đó trở đi.
  // Mục 'new' chỉ tính câu mới luyện lần đầu (n = 1), mục 'weak'/'worst' tính câu đã luyện từ trước (n ≥ 2).
  // Lượt "Nói lại câu này" không ghi vào hộp nên không làm lệch số đếm.
  function cvqCountsFor(entry, mode, from) {
    if (!entry || typeof entry !== 'object') return false;
    const n = Math.round(Number(entry.n) || 0);
    if (n <= 0) return false;
    if (from && !(isDay(entry.day) && entry.day >= from)) return false;
    const first = isDay(entry.first) ? entry.first : '';
    const isNew = first ? (!from || first >= from) : n === 1;
    return cvqMode(mode) === 'new' ? isNew : (n >= 2 && !isNew);
  }
  function cvqHref(topics, mode, from) {
    return '#/phong-van-cv/noi?topic=' + encodeURIComponent(cvqTopicList(topics).join(',')) + '&mode=' + cvqMode(mode) + (isDay(from) ? '&from=' + from : '');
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
    IELTS_TOPICS, IELTS_W_TASKS, IELTS_W_CRITERIA, IELTS_S_CRITERIA, IELTS_S_PARTS, ieltsTopic, ieltsWType, ieltsCriteriaBand, ieltsWritingBand, ieltsWordCheck, ieltsWSQuality, ieltsWSList, ieltsWSFind, ieltsWSAdd, ieltsWSUpdate, ieltsWSSetResult, ieltsWSLabel, ieltsWSReviewList, ieltsWSReviewBoxes, ieltsWSStats, ieltsNextWritingTask, ieltsNextSpeakingPart, ieltsSpeechTotals, ieltsSpeechTrend, IELTS_S_MUST_FIX, ieltsClipAround, ieltsSpeakingMustFix, ieltsSpeakingUpgrade, IELTS_S_SESSIONS, ieltsSMockAdd, ieltsSMockFind, ieltsSMockResult, ieltsSMockThisWeek, ieltsSNextAt, ieltsWBlankResult, IELTS_NGHE_MODES, IELTS_NGHE_DAILY, IELTS_NGHE_BATCH, IELTS_SENT_DAILY, ieltsRedoPick, ieltsNgheNormClip, ieltsSegmentWords, ieltsPickCuts, ieltsDictTokens, ieltsSpellKey, ieltsDictDiff, ieltsNgheQuality, ieltsNgheSaveClip, ieltsNgheRemoveClip, ieltsNgheRecord, ieltsNgheReviewList, ieltsNgheBoxes, ieltsNgheStats, IELTS_PRON_ENDINGS, ieltsPronEndingRule, ieltsPronRecord, ieltsPronReviewList, ieltsPronBoxes, ieltsPronPick, ieltsPronStats,
    IELTS_R_TFNG_LABEL, ieltsRSplit, ieltsRFindSents, ieltsRFromAI, ieltsRSents, ieltsRWpm, ieltsRHuntCheck, ieltsRQuality, ieltsRSaveSet, ieltsRRecordRun, ieltsRReviewList, ieltsRReviewRecord, ieltsRBoxes, ieltsRStats,
    IELTS_FM_SLOTS, ieltsFMFilled, ieltsFMFind, ieltsFMOpen, ieltsFMStart, ieltsFMAttach, ieltsFMResult, ieltsFMDue,
    IELTS_RT, ieltsRTValid, ieltsRTPhases, ieltsRTCandidates, ieltsRTPick, ieltsRTStart, ieltsRTAudioEnd, ieltsRTDeadline, ieltsRTAudioPos, ieltsRTWTab, ieltsRTSubmit, ieltsRTAdvance, ieltsRTBlank, ieltsRTTrim, ieltsRTStop, ieltsRTWCandidates, ieltsRTPickW, ieltsRTToGrade, ieltsRTWritingAtts, ieltsFMReport,
    ieltsBandHistory, ieltsExpectedBand, IELTS_TRACK_WARN, ieltsSkillTrack, IELTS_WEEK_MIN, IELTS_FLOOR_IDS, ieltsWeekReport, ieltsWeekMoveHint, ieltsWeekFocus, ieltsFocusNote, IELTS_SKILL_VI, ieltsMainSkill, ieltsTodaySkill,
    ieltsCoachLevel, ieltsAim, IELTS_R_FOCUS, IELTS_R_HUNT_LABEL, ieltsRFocusOk, ieltsBufKey, dedupeByKey, ieltsRGapOk, ieltsRFocusPlan, ieltsBaseline, IELTS_ERR_CRIT, IELTS_WK, ieltsWeaknesses, ieltsWeakLinks, IELTS_RM_WEEKS, IELTS_RM_WEEK_TASKS, STUDY_SKILLS, STUDY_IDLE, STUDY_IDLE_PDF, studyActive, studySkillOf, studyTimeAdd, studyWeek, studyTimeText, lessonNeedSec, lessonRunOpen, lessonRunAdd, lessonRunState, lessonWork, lessonMark, lessonsReady, btRunSum, ieltsMockIds, ieltsRoadmapKind, ieltsRoadmapOnPool, ieltsRoadmapBy, ieltsRoadmapHand, ieltsRoadmapOpen, ieltsRoadmapTaskState, ieltsRoadmapSync, ieltsRoadmapFinish, ieltsRoadmapDoneInfo, ieltsRoadmapTasks, ieltsRoadmapDraft, ieltsRoadmapValid, vocabDeOrder, vocabLemmaCands, vocabDeLevel, vocabSentences, vocabDeScan, vocabDeFromBook, vocabDeMerge, vocabDeAlbum, VOCAB_DE_PREFIX, VOCAB_DE_LEVELS, VOCAB_DE_SHARE, ieltsRoadmapApply, ieltsRoadmapAutoKeep, ieltsRoadmapPerDay, IELTS_RM_MIN_PER, ieltsRoadmapToggle, ieltsRoadmapFixRedo, ieltsRoadmapNow, ieltsRoadmapProgress, ieltsRoadmapWritingMatch,
    IELTS_DEFAULT_DATE, ieltsExamDate, IELTS_TARGET, IELTS_READY_DEFAULT, IELTS_WARMUP, ieltsReadyDate, ieltsInWarmup, IELTS_DIAG_ORDER, IELTS_DIAG_STEP, ieltsDiagnostic, ieltsDiagStepHit, IELTS_FAR_GAP, monthEndBefore, ieltsMilestones, ieltsCurrentQuarter,
    IELTS_ERR_CATS, IELTS_ERR_KEYS, IELTS_ERR_LESSONS, ieltsErrCat, ieltsErrPieces, IELTS_ERR_WINDOW, ieltsErrorLog, ieltsErrRecurring, ieltsErrPracticeRecord,
    ieltsNormSent, ieltsHasPhrase, ieltsSentCheckFix, ieltsSentenceOf, ieltsApplyFix, ieltsMustFix, ieltsWRewriteSave, ieltsWSRewriteSave,
    IELTS_SENT_EPOCH, ieltsWeekTopic, ieltsSentCandidates, ieltsSentPick, ieltsSentAdd, ieltsSentFind, ieltsSentUpdate, ieltsSentSetResult,
    ieltsKeyPart, ieltsSelfKeyPart, ieltsAttemptKey, ieltsRegrade, ieltsRTSubmitted,
    ieltsSentReviewItems, ieltsSentReviewList, ieltsSentReviewRecord, ieltsSentReviewBoxes, IELTS_SKILLS, IELTS_BAND_ANCHORS, ieltsBandFromRaw, ieltsIsBand, ieltsBandText, ieltsOverall, IELTS_TYPES, IELTS_CAUSES, ieltsTypeLabel, ieltsCausesFor, ieltsNorm, ieltsKeyVariants, ieltsAnswerOk, ieltsParseKey, ieltsKeyText, ieltsTypesFromRanges, ieltsRangesFromTypes, ieltsTypesPages, ieltsTypeQueue, ieltsTypePick, ieltsTypeWeakSecs, ieltsRoadmapLrTask, ieltsAttemptTypeStats, ieltsGrade, ieltsTestId, normalizeIelts, ieltsSectionSpec, IELTS_FM_MIN_BOOK, IELTS_PLAN_MIN_BOOK, ieltsBookNum, ieltsBookUse, ieltsSaveLibraryItem, ieltsDeleteLibraryItem, ieltsToggleStrategyRead, ieltsGuessAudio,
    ieltsTestNumOf, ieltsCanonTest, ieltsKeyPages, ieltsPrintOffset, ieltsCamFiles, ieltsAutoLibrary, ieltsAttemptSections, ieltsDoneSections,
    ieltsAudioLabels, ieltsTimFile, ieltsNgheNhap, ieltsNgheNhapTiep, ieltsNotesOfPart, ieltsPartTranscript, ieltsTsPages, ieltsPracticeTests, ieltsPracticeQueue, ieltsBaselinePick, ieltsPoolStats, ieltsWSTaskName, ieltsTrackLabel, IELTS_LR_DOSE, ieltsLRDose, ieltsLRDoseText, ieltsAudioUse, ieltsBookRef, ieltsBookWSList, ieltsBookWSNext, ieltsBookWSPick, ieltsFigEntry, ieltsBookWType, ieltsBookWPlan, ieltsGuideFrames, ieltsGuideFresh, ieltsWSPlanHref, ieltsOfficialSamples, ieltsToggleOfficialDone, ieltsOfficialProgress, ieltsOfficialIsDone, ieltsDupRels, ieltsKeyNotes, ieltsMergeManifests, ieltsManifestTests, ieltsManifestKey, ieltsOfficialAudioSid,
    ieltsPageImgUrl, pdfAsImage, IELTS_SHELF_AREAS, IELTS_SHELF_ROLE, ieltsShelf, ieltsShelfSetPage,
    BT_PART, BT_KEEP_ANS, btCleanBlocks, btKindOf, btFindUnit, btParts, btCacheKey, btMauId, btTrack, btTextOk, btBlank, btItemOk, btScore, btPct, btQuality, btSave, btUnitSum, btOpenBatches,
    IELTS_UNIT_RATES, ieltsUnitId, ieltsUnitHref, ieltsUnitFind, ieltsUnitGuide, ieltsBookShort, ieltsGuideName, ieltsGuidePick, ieltsOfficialTopic, ieltsOfficialSets, ieltsUnitRecord, ieltsUnitReviewList, ieltsUnitStats, ieltsUnitBoxes, ieltsAttemptBand, ieltsRecordAttempt, ieltsSetCause, ieltsStats, ieltsReadiness, ieltsBandNow, ieltsQuit, ieltsNextSkill, ieltsWhyKey, ieltsWhySrc, ieltsWhyClean, ieltsWhyHit, ieltsQuoteAt, ieltsSetAt, ieltsSegLines, ieltsOwnGroupFrom, ieltsWhyClip, ieltsReviewId, ieltsReviewList, ieltsReviewRecord, ieltsReviewBoxes, ieltsSpokenWhere, ieltsSpokenSegs, ieltsSpokenAlign, ieltsSpokenClip, ieltsSpokenClips, ieltsSpokenKey, ieltsSpokenSave, ieltsFixDiff, ieltsPronWhy,
    aiWaitText,
    BOX_DAYS, IVL_LADDER, KNOWN_PASS_IVL, dueSplit, VOCAB_MIN_DEFAULT, KNOWN_CHECK_CAP, addRecallTally, recallRate, expectedReviews, vocabBudgetPlan, vocabPlanFor, LEVEL_BOX, parseSheetWord, normPos, wordId, importSheet, ALBUM_TITLE_RULES, albumTitle, levelMixLabel, wordLevelLabel, TECH_ALBUM_KEY, VOCAB_SCOPES, isTechWord, wordMatchesAlbum, normVocabScope, isTechScope, isNewWord, isLearnedWord, learnedWords, isNotNeededWord, isPendingNewWord, techOrderFromAlbums, newWordsList, notNeededList, vocabPool, isDue, dueList, review, setWordBox, wordBoxFilter, pageList, dictationOutcome, dictationQueue, dictationQueueForScope, dictationKeyAction, vocabStats, vocabStatsForScope, pickWords, pickWordsForScope, localMcq, hardWords, hardWordsForScope, bossHit, normalizeText, parseSelectionWord, extractContextSentence, findInVocab, encodeWav16, CARD_STALE_DAYS, cardStale,
    SPACES, SPACE_LABEL, SPACE_PAGE, CAREER_ROUTES, IELTS_ROUTES, normSpace, routeSpace, planStepSpace, filterPlanBySpace,
    XP, levelInfo, touchStreak, streakNow, DAILY_TRACKS, DEFAULT_ENABLED_TRACKS, normalizeEnabledTracks, FOCUS_ORDER, FOCUS_QUESTS, enabledFocusKinds, pickFocusKind, REVIEW_CAP, JOB_ORDER, nextGrammarDueList, nextGrammarTopic, resolveNextRoute, planStepDetail, migrateDayPlanRoutes, eligibleJobKinds, rotatingJobKinds, planReviewCounts, planReviewParts, PLAN_V, ON_TAP_CAP, AHEAD_SKIP_KINDS, canWorkAhead, armWorkAhead, applyEventAhead, aheadProgressList, dailyPlan, planSummary, makeQuests, rerollQuest, upgradeDayPlan, dayPlanSig, dayPlanStale, planStepHref, syncTodayQuests, applyEvent, albumStatusInfo, blankStudyPlan, applyStudyPlan, pickInterviewCards, IV_MIX, ivReviewList, ivCountsAsReview, ivStateReviewReason, IV_BOX_DAYS, ivCardState, ivRecordAnswer, ivNoteAsked, ivNoteQuestion, ivStartStep, ivTrackSchedule, extractJson, countWords,
    stripDiacritics, wordSearchHit, grammarInitBox, grammarEntry, initGrammarState, reviewGrammar, grammarDueList, grammarStats, grammarIsReview, grammarAnswerForms, grammarPunctMatters, grammarLessonOk, grammarLessonGrade, filterGrammarTopics, normalizeGrammarSentence, matchGrammarRewrite, matchGrammarCloze, grammarItemScore, grammarPassTarget, grammarSessionOutcome, grammarVerdictInfo, grammarSanitizeDiscuss, grammarBuildSessionRecord, LOCAL_GRAMMAR_SPOT,
    INTERVIEW_STEPS, INTERVIEW_LEVELS, interviewLevelConfig, interviewStepInfo, nextInterviewStep,
    ivCreateSession, ivSanitizeReview, answerLang, cardQuestion, ivMarkRecorded, ivNormalizeActive, hasActiveInterview, ivRestoreSession, ivSetPending, ivSetDraft, ivApplyAsk, ivApplyCandidateAnswer, ivApplyReply, ivMarkQuestCounted, ivSetDiscussing, ivAddDiscussUser, ivSetDiscussPending, ivApplyDiscussReply, ivAdvanceQuestion, ivDetectPending, ivItemsForSummary, ivProgressInfo, ivToCompletedRecord, ivToAbandonedRecord,
    dailyNewQuota, newVocabStats, pickNewWordsForSession, VOCAB_PATH_KEY, VOCAB_TIER_IT, VOCAB_TIER_KHO, VOCAB_TIERS, VOCAB_IELTS_PREFIX, VOCAB_FUNC_PREFIX, VOCAB_PV_PREFIX, VOCAB_EVP_PREFIX, VOCAB_EVPC_PREFIX, VOCAB_CEFR_RANK, vocabNeedsQuick, vocabCefrAlbums, VOCAB_LESSON_SIZE, VOCAB_WEEK_SHARE, vocabPathSets, vocabTierOf, vocabPathStats, vocabPathWeek, vocabIsNawlAlbum, vocabPathImports, vocabPathPick, vocabQuickList, markQuickUnknown, newWordNeedsPrecheck, newWordReadyForCard, newWordPrecheckIndex, completeNewWord, hasWordMemoryGuide, applyWordMemoryGuide, markWordKnown, markWordWantLearn, markWordNotNeeded, unmarkWordNotNeeded, techKnownToNotNeeded, unmarkWordSkim, wordSkimMeaning, pickGlossBatch, applyWordGloss, buildGuessOptions, shortSense, balancedMeaningOptions, meaningPool, matchNewWordGuess, splitHighlight, buildNewWordMixQuestions,
    DSA_TAGS, DSA_TAG_LABELS, ListNode, TreeNode, arrayToList, listToArray, arrayToTree, treeToArray, dsaClone, dsaPrepArgs, dsaConvertOutput, dsaDeepEqual, dsaFloatEqual, dsaCanonical, dsaCompare, dsaFormatValue, dsaVerdict, dsaEvaluateRun, dsaCamelToSnake, dsaNormalizeCppType, dsaIsValidCppType, dsaCppParamDecl, dsaCppDefaultReturn, dsaStarterCode, dsaProblemStatus, filterDsaProblems, dsaStats, dsaShouldTriggerReview, dsaErrorDiagnostics, dsaDiffDetail, dsaDiffHint,
    roadmapTrackItems, roadmapTrackProgress, roadmapTrackStatus, roadmapOverview, toggleRoadmapItem, kotlinModuleProgress, LOCAL_KOTLIN_QUIZ,
    voiceScore, rankVoices, pickVoices, voiceIsChild, voiceRegion, voiceGroup, voiceShortName, splitSpeech, KOKORO_PREFIX, isKokoroVoice, kokoroId, kokoroPartner, kokoroPace, listenTtsUrl, kokoroVoiceObjs, DEFAULT_VOICE, VOICE_BROWSER_AUTO, mainVoiceName, VOICE_MIGRATE_MARK, voiceChoiceMigrate, speechVoiceFor, kokoroSpeed, kokoroChunks,
    IELTS_FIX, IELTS_FIX_IDS, IELTS_FIX_ROUND, IELTS_FIX_PASS, IELTS_FIX_WAIT, IELTS_FIX_TODO, ieltsFixDef, ieltsLev, ieltsDiagnose, ieltsOwnQs, ieltsOwnGrade, ieltsOwnRecord, ieltsOwnFind, ieltsOwnRedo, ieltsOwnReviewList, ieltsOwnBoxes, ieltsOwnEvidence, validateOwnTest, validateFixItem, validateFixBank,
    ieltsFixPieces, ieltsFixBoard, ieltsFixTodo, ieltsFixPick, ieltsFixRecord, ieltsFixAnswerOk, ieltsWeekLine, IELTS_MODULE_PASS, ieltsTypeRows, ieltsWeekDone, ieltsModuleState, ieltsWSModuleState, ieltsBankRows, ieltsBankFilter, ieltsBankPick, ieltsOwnPending, ieltsRunName, IELTS_SKILL_SLUG, IELTS_SLUG_SKILL, IELTS_SKILL_TEN, ieltsGuideStarted, ieltsSkillNext, ieltsTodayFix, ieltsWSCompare, ieltsSayAdd, validateOwnWS, validateCourse,
    contentValuesEqual, contentDiffFields,
    FOCUS_MIN_CREDIT, FOCUS_DEFAULT_MIN, BREAK_DEFAULT_MIN, focusIsPaused, focusElapsedMs, focusElapsedMin, focusLeft, focusPause, focusResume, focusAddMinutes, breakLeft,
    thesisIsDoneStatus, thesisMinutesByStep, thesisVscodeUrl, thesisNormalizeSummary,
    renderSimpleInlineMarkdown, renderSimpleMarkdown, blankKotlinLab, normalizeKotlinLab, kotlinIsChapterId, kotlinChapterIdOf, kotlinIsExerciseId, kotlinChapterLabel, kotlinLessonForMilestone, kotlinIsAndroidPart, kotlinIsExerciseDone, kotlinHasMain, kotlinReadyLessons, kotlinFindLesson, kotlinLessonExercisesCount, kotlinCheckLessonDone, kotlinLessonStatus, kotlinNextLesson, kotlinNextAfterLesson, kotlinUnmetPrereqs, kotlinChapterStats, kotlinLearnedConcepts, kotlinConceptsForReview, kotlinLabStreak, kotlinLabStats, kotlinRecordExerciseResult, kotlinRecordQuizResult, kotlinSyncLessonStatus, kotlinQuizShuffledOptions,
    blankCppAlgoLab, normalizeCppAlgoLab, cppAlgoIsChapterId, cppAlgoChapterIdOf, cppAlgoIsExerciseId, cppAlgoIsVariantId, cppAlgoVariantBaseId, cppAlgoChapterLabel, cppAlgoIsExerciseDone, cppAlgoHasMain, cppAlgoVisibleTests, cppAlgoReadyLessons, cppAlgoFindLesson, cppAlgoLessonExercisesCount, cppAlgoCheckLessonDone, cppAlgoLessonStatus, cppAlgoNextLesson, cppAlgoNextAfterLesson, cppAlgoUnmetPrereqs, cppAlgoChapterStats, cppAlgoLearnedConcepts, cppAlgoConceptsForReview, cppAlgoLabStreak, cppAlgoLabStats, cppAlgoSrsOf, cppAlgoRecordExerciseResult, cppAlgoRecordQuizResult, cppAlgoSyncLessonStatus, cppAlgoReviewList, cppAlgoReviewSibling, cppAlgoRecordReview,
    androidForegroundOk, androidCheckSummary,
    parseUnifiedDiff, fixbotContext,
    VOCAB_PROMPT_KINDS, flashKinds, flashKindToggle, REVIEW_PICK_HREF, vocabCloze, vocabPromptKind, dsaReviewPick, dsaRecordReviewFor, kotlinIsVariantId, kotlinVariantBaseId, kotlinReviewSibling, kotlinRecordReview,
    srsRecord, srsReviewReason, srsBoxCounts, dsaSolveQuality, dsaRecordSolve, dsaSrsOf, dsaReviewList, dsaReviewReason, dsaCountsAsReview, kotlinSolveQuality, kotlinSrsOf, kotlinReviewList,
    applyStudyPlanPatch, applyStatePatch, applyStatePatches, mergeData3, sameData,
    collocNormalize, collocCheck, collocHint, collocReviewList, collocPick,
    PARAPHRASE_SOURCE, PARAPHRASE_TECHNIQUES, paraphraseTechnique, paraphraseReviewList, paraphrasePickTechnique, paraphraseRecordResult, paraphraseWordDiff,
    rnQuizModuleOf, rnQuizPickQuestion, rnQuizRecord, rnQuizReviewList, rnQuizDueCount, rnQuizPruneOrphans, rnQuizModuleStats, rnQuizSession, rnQuizShuffleOptions,
    flowKey, flowShuffleSteps, flowCheckOrder, flowRecord, flowReviewList, flowDueCount,
    motorolaDayIndex, motorolaDayStatus, motorolaNextHref, motorolaCvTopic, motorolaPlanLinks, motorolaProgressText, syncMotorolaStep, planFocus, focusTechPending, ivPlanIsTopics,
    CV_DSA_TAGS, CV_DSA_EXTRA_IDS, cvPickProjectId, cvInterviewCounts, cvDsaNewProblems,
    MOCK_PARTS, mockAgenda, mockStats, MOCK_PICK_SIZES, MOCK_PICK_DEFAULT, mockPickTopics, mockPartOfCard, mockCustomAgenda,
    LT_DRILL_NEW, LT_DRILL_ON, LT_DRILL_ALL, LT_CHAT_MAX, LT_PROJECT_PREFIX, LT_CV_PREFIX, ltLessonTrack, ltSodoTextLayout, ltSodoSvg, ltSodoPlainText, ltSodoNode, ltSodoFlows, ltSodoAnswerOpts, ltParseTopic, blankLyThuyet, normalizeLyThuyet, ltMarkOpened, ltMarkRead, ltQuizQuality, ltRecordQuiz, ltLessonStatus, ltCardStats, ltStats, ltReviewList, ltDrillPick, ltNextLesson, ltLessonOfCard, ltChatAppend, ltChatClear,
    CV_TOPICS, CV_TOPICS_ALL, CV_ONLY_PROJECTS, cvCardHidden, cvVisibleCards, cvTopicIsHidden, CV_DRILL_ALL, CV_DRILL_CPP, CV_REVIEW_CV, CV_REVIEW_CPP, cvIsReview, CV_TOPIC_REVIEW, cvTopicReviewBase, cvIsFullReview, ivFullReviewStats, cvTopicById, cvTopicOfCard, cvDrillTrack, cvTopicCards, cvTopicStats, cvReviewList, cvDrillPick, cvFreshCount, cvDrillNote, studyPlanCardPool,
    CVQ_MAX_BATCH, CVQ_ROUND_N, CVQ_FIX_KINDS, CVQ_EN_KINDS, CVQ_MODES, cvqIsRetry, cvqTopicList, cvqPickCards, cvqAvailable, cvqPickBatch, cvqRoundSummary, cvqCountsFor, cvqHref,
    CEFR_BANDS, lessonLevel, lessonLevelRank,
    // Chỗ export riêng của từng gói việc 22/12 (docs/chia-viec-22-12.md): thêm tên hàm mới ngay dưới dòng của mình để khỏi đụng khi gộp.
    // [tu-vung]
    BOX1_DAY, BOX1_WORD_MIN, newWordsDetail, NEW_WORD_MIN, REVIEWS_PER_MIN, VOCAB_REST_DAYS, reviewIsLate, vocabReviewCost, vocabUnkRate, vocabKho, vocabPace, vocabWorkload, vocabTodayRows, vocabInBox1, vocabBox1Target, vocabBox1Stats, vocabBox1Queue, vocabBox1Done,
    VT_KINDS, VT_GROUPS, vtGroups, vtGroupToggle, vtGroupsText, vtUseGroups, VT_HIST, VT_GAP, VT_MAX_WRONG, VT_LEECH, VT_CLUSTER, applyLearnCard, vtMerge, vtCardDrills, vtCleanDrills, vtAddDrills, vtDrillSid, vtSid, vtHist, vtNeedDrills, vtSameMeaning, vtCloze, vtGaps, vtConfusers, vtBuild, vtCheck, vtTexts, vtLeak, vtSession, vtCtx, vtNext, vtAnswer, vtShown, vtProgress, vtMark, vtAddMix, vtIsLeech, vtLive, vtRescue, vtHoldout,

    // [kho-de]
    strayPress, IELTS_R_YNNG_LABEL, IELTS_R_WORDS, ieltsRIsGap, ieltsRWordCount, ieltsROverLimit,
    ieltsPartPages, ieltsWDraftFor, ieltsIsOldTest, ieltsOldTests, ieltsBankBooks, ieltsBankSummary, ieltsBankWSRows, ieltsSetOwnIndex, ieltsOwnParts, ieltsLRNext, ieltsLROpenName, ieltsLRNextHref, ieltsLRStepLabel,
    ieltsBankWorkload, IELTS_WS_PACE, IELTS_WS_UNITS, ieltsWsHas, ieltsWsUnits, ieltsSecQ, ieltsSecs, ieltsSecQOf, ieltsMissQOf, ieltsAudioAt, ieltsSegPos, ieltsLimitMin, ieltsManifestReads, ieltsManifestKeyNotes, ieltsScoreText, ieltsCongNote,

    // [bai-hoc]
    IELTS_PASS_RUN, ieltsPassRate, ieltsFreshBands, ieltsLessonAim, ieltsAimText, lessonsInTraining,
    skillLessonRecord, skillLessonState, skillLessonReview, skillLessonDue, lessonWorkload, lessonQueue, ieltsReviewTarget, canLighten,

    // [ke-hoach]
    PLAN_SECTION_LABEL, planSectionOf, planSections,
    COVER_RULES, COVER_EPOCH, coverBy, coverShare, coveragePlan, lessonMix, grammarQueue, grammarTagLevels, grammarNewToday, viDay, unsavedDiff, unsavedApply,

  };
  root.Core = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
