/* Hàm thuần dựng album từ vựng theo đề tài, mức B1–C2, gộp 3 nguồn:
   - CEFR-J Wordlist 1.5 (A1–B2, Tono Lab, Tokyo University of Foreign Studies),
   - Oxford 5000 (B2–C1, Oxford University Press; chỉ dùng trong máy, không đưa lên git),
   - Octanove Vocabulary Profile C1/C2 (Octanove Labs, CC BY-SA 4.0).
   Mỗi từ lấy mức CAO NHẤT giữa CEFR-J và Oxford; Octanove chỉ quyết định mức cho từ hai nguồn kia không có (nó ghi mức theo nghĩa hiếm).
   Giữ mức từng nguồn ở levels { cj, ox, oc } để hiện nhãn trên thẻ.
   - Đề tài: danh sách 'assign' do Trạm học phân trong data/wordlists/topic-assign.json (ưu tiên),
     còn lại dùng nhãn CoreInventory/Threshold của CEFR-J qua 'tagMap'; không nhãn thì vào "Từ đa dụng" theo từ loại.
   File dựng ra: <userDir>/wordlists/topic-albums.json khi có Oxford (không đưa lên git),
   chỉ có CEFR-J thì data/wordlists/topic-albums.json (scripts/build-topic-albums.js). */
'use strict';

const TOPIC_GROUP = 'Đề tài B1–C2';
const LEVEL_ORDER = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const ALBUM_LEVELS = ['B1', 'B2', 'C1', 'C2'];

const OXFORD_SOURCE = {
  name: 'The Oxford 3000 and Oxford 5000',
  short: 'Oxford 5000',
  author: 'Oxford University Press',
  url: 'https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000',
  terms: 'Bản quyền Oxford University Press. Trạm học chỉ dùng mức B2/C1 trong máy để xếp mức, không phát hành lại danh sách.',
};

const OCTANOVE_SOURCE = {
  name: 'Octanove Vocabulary Profile C1/C2 1.0',
  short: 'Octanove C1/C2',
  author: 'Octanove Labs',
  url: 'https://github.com/openlanguageprofiles/olp-en-cefrj',
  license: 'CC BY-SA 4.0',
  terms: 'Creative Commons Attribution-ShareAlike 4.0 International.',
};

const CEFRJ_SOURCE = {
  name: 'CEFR-J Wordlist 1.5',
  short: 'CEFR-J 1.5',
  author: 'Yukio Tono, Tono Laboratory, Tokyo University of Foreign Studies (TUFS)',
  url: 'http://www.cefr-j.org/download.html',
  mirror: 'https://github.com/openlanguageprofiles/olp-en-cefrj',
  terms: 'Dùng miễn phí cho nghiên cứu và thương mại, phải ghi nguồn. Bản quyền thuộc Tono Laboratory (TUFS).',
  citation: 'The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from http://www.cefr-j.org/download.html',
};

function splitList(s) {
  return String(s || '').split(',').map(x => x.trim()).filter(Boolean);
}

// Gộp các dòng CEFR-J theo từ (headword): mức thấp nhất, mọi từ loại ở mức đó, mọi nhãn đề tài.
// "airplane/aeroplane" lấy cách viết đầu (Anh-Mỹ, hợp TOEIC).
function parseCefrjRows(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let start = 0;
  if (list[0] && String(list[0][0]).trim().toLowerCase() === 'headword') start = 1;
  const map = new Map();
  for (let i = start; i < list.length; i++) {
    const r = list[i] || [];
    const word = headword(r[0]);
    const level = String(r[2] || '').trim().toUpperCase();
    if (!word || !LEVEL_ORDER[level] || LEVEL_ORDER[level] > LEVEL_ORDER.B2) continue;
    const pos = String(r[1] || '').trim().toLowerCase();
    const tags = [r[3], r[4], r[5]].map(t => String(t || '').trim()).filter(Boolean);
    let e = map.get(word);
    if (!e) {
      e = { word, level, pos: [], tags: [] };
      map.set(word, e);
    }
    if (LEVEL_ORDER[level] < LEVEL_ORDER[e.level]) {
      e.level = level;
      e.pos = [];
    }
    if (level === e.level && pos && !e.pos.includes(pos)) e.pos.push(pos);
    tags.forEach(t => { if (!e.tags.includes(t)) e.tags.push(t); });
  }
  return Array.from(map.values());
}

// Cách viết đầu của "a/b", bỏ khoảng trắng thừa.
function headword(raw) {
  return String(raw || '').split('/')[0].replace(/\s+/g, ' ').trim();
}

// Octanove C1/C2 (headword,pos,CEFR,notes): gộp theo từ, mức thấp nhất, từ loại ở mức đó. Dòng thiếu/sai từ loại vẫn nhận.
function parseOctanoveRows(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let start = 0;
  if (list[0] && String(list[0][0]).trim().toLowerCase() === 'headword') start = 1;
  const map = new Map();
  for (let i = start; i < list.length; i++) {
    const r = list[i] || [];
    const word = headword(r[0]);
    const level = String(r[2] || '').trim().toUpperCase();
    if (!word || (level !== 'C1' && level !== 'C2')) continue;
    const pos = String(r[1] || '').trim().toLowerCase();
    const key = word.toLowerCase();
    let e = map.get(key);
    if (!e) { e = { word, level, pos: [] }; map.set(key, e); }
    if (LEVEL_ORDER[level] < LEVEL_ORDER[e.level]) { e.level = level; e.pos = []; }
    if (level === e.level && pos && !e.pos.includes(pos)) e.pos.push(pos);
  }
  return Array.from(map.values());
}

// Oxford 5000 lưu trong máy: mỗi dòng "B2: từ từ …" hoặc "C1: …". Trả Map từ (chữ thường) → mức.
function parseOxfordLevels(text) {
  const m = new Map();
  String(text || '').split(/\r?\n/).forEach(line => {
    const hit = line.match(/^\s*(B2|C1)\s*:\s*(.*)$/i);
    if (!hit) return;
    const lv = hit[1].toUpperCase();
    hit[2].split(/\s+/).forEach(w => {
      const k = w.trim().toLowerCase();
      if (k && !m.has(k)) m.set(k, lv);
    });
  });
  return m;
}

// Mức dùng để xếp album: cao nhất giữa CEFR-J và Oxford; từ hai nguồn đó không có thì lấy Octanove.
// (Octanove ghi mức theo nghĩa hiếm, ví dụ behind A1 có một nghĩa C1, nên không để nó nâng từ đã có.)
function effectiveLevel(l) {
  const x = l || {};
  return (x.cj || x.ox) ? higher(x.cj, x.ox) : (x.oc || '');
}

function higher(a, b) {
  if (!a) return b || '';
  if (!b) return a;
  return LEVEL_ORDER[b] > LEVEL_ORDER[a] ? b : a;
}

// Gộp 3 nguồn. Mỗi từ: level = mức cao nhất giữa CEFR-J và Oxford; từ chỉ có ở Octanove lấy mức Octanove.
// levels = { cj, ox, oc } ('' khi nguồn đó không có). Từ chỉ có ở Oxford/Octanove được thêm mới (từ loại lấy từ Octanove nếu có).
function mergeLevels(cefrjEntries, oxfordMap, octanoveEntries) {
  const ox = oxfordMap instanceof Map ? oxfordMap : new Map();
  const oc = new Map((Array.isArray(octanoveEntries) ? octanoveEntries : []).map(e => [String(e.word).toLowerCase(), e]));
  const out = [];
  const seen = new Set();
  (Array.isArray(cefrjEntries) ? cefrjEntries : []).forEach(e => {
    if (!e || !e.word) return;
    const k = String(e.word).toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    const levels = { cj: e.level || '', ox: ox.get(k) || '', oc: oc.has(k) ? oc.get(k).level : '' };
    // Octanove ghi mức theo từng nghĩa hiếm (behind A1 có một nghĩa C1), nên với từ đã có ở CEFR-J/Oxford
    // nó không nâng mức, chỉ hiện ở nhãn nguồn. Mức = cao nhất giữa CEFR-J và Oxford (Oxford lấy mức thấp nhất của từ = nghĩa chính).
    out.push({ word: e.word, level: effectiveLevel(levels), pos: (e.pos || []).slice(), tags: (e.tags || []).slice(), levels });
  });
  const extra = new Map();
  ox.forEach((lv, k) => { if (!seen.has(k)) extra.set(k, { word: k, pos: [], levels: { cj: '', ox: lv, oc: '' } }); });
  oc.forEach((e, k) => {
    if (seen.has(k)) return;
    const x = extra.get(k) || { word: e.word, pos: [], levels: { cj: '', ox: '', oc: '' } };
    x.levels.oc = e.level;
    x.pos = (e.pos || []).slice();
    extra.set(k, x);
  });
  extra.forEach(x => {
    out.push({ word: x.word, level: effectiveLevel(x.levels), pos: x.pos, tags: [], levels: x.levels });
  });
  return out;
}

// Mức từng nguồn ở dạng gọn "cj,ox,oc" (ví dụ "B1,B2,") để gửi về giao diện.
function packLevels(l) {
  const x = l || {};
  return [x.cj || '', x.ox || '', x.oc || ''].join(',');
}
function unpackLevels(s) {
  const p = String(s || '').split(',');
  return { cj: p[0] || '', ox: p[1] || '', oc: p[2] || '' };
}
// Nhãn nguồn cho thẻ: "CEFR-J B1 · Oxford B2". Nhận { cj, ox, oc } hoặc chuỗi gọn.
function levelLabel(levels) {
  if (!levels) return '';
  const l = typeof levels === 'string' ? unpackLevels(levels) : levels;
  const parts = [];
  if (l.cj) parts.push('CEFR-J ' + l.cj);
  if (l.ox) parts.push('Oxford ' + l.ox);
  if (l.oc) parts.push('Octanove ' + l.oc);
  return parts.join(' · ');
}

// Bản đồ từ (chữ thường) → mức CEFR-J thấp nhất.
function levelMap(entries) {
  const m = new Map();
  (entries || []).forEach(e => {
    if (!e || !e.word) return;
    const k = String(e.word).toLowerCase();
    if (!m.has(k) || LEVEL_ORDER[e.level] < LEVEL_ORDER[m.get(k)]) m.set(k, e.level);
  });
  return m;
}

function posGroup(posList) {
  const p = Array.isArray(posList) ? posList : [];
  if (p.includes('verb')) return 'da-dung-dong-tu';
  if (p.includes('adjective') || p.includes('adverb')) return 'da-dung-tinh-tu';
  return 'da-dung-danh-tu';
}

// Chọn đề tài cho từng từ. Trả { topic, by: 'assign' | 'cefrj' | 'pos' }.
function topicFor(entry, cfg, assignIndex) {
  const key = String(entry.word).toLowerCase();
  if (assignIndex.has(key)) return { topic: assignIndex.get(key), by: 'assign' };
  const tagMap = (cfg && cfg.tagMap) || {};
  let best = null;
  (entry.tags || []).forEach(t => {
    const m = tagMap[t];
    if (!m) return;
    if (!best || m[1] > best[1]) best = m;
  });
  if (best) return { topic: best[0], by: 'cefrj' };
  return { topic: posGroup(entry.pos), by: 'pos' };
}

// Chỉ mục 'assign': từ → đề tài. Từ nằm ở 2 đề tài thì giữ đề tài đầu tiên và ghi vào dups.
function buildAssignIndex(cfg) {
  const idx = new Map();
  const dups = [];
  const topics = ((cfg && cfg.topics) || []).map(t => t.id);
  const assign = (cfg && cfg.assign) || {};
  topics.forEach(tid => {
    splitList(assign[tid]).forEach(w => {
      const k = w.toLowerCase();
      if (idx.has(k)) {
        if (idx.get(k) !== tid) dups.push({ word: w, kept: idx.get(k), also: tid });
        return;
      }
      idx.set(k, tid);
    });
  });
  Object.keys(assign).forEach(tid => { if (!topics.includes(tid)) dups.push({ word: '*', kept: '', also: tid, unknownTopic: true }); });
  return { idx, dups };
}

function chunkEven(list, parts) {
  const out = [];
  const n = list.length;
  let start = 0;
  for (let i = 0; i < parts; i++) {
    const size = Math.floor(n / parts) + (i < n % parts ? 1 : 0);
    out.push(list.slice(start, start + size));
    start += size;
  }
  return out;
}

// Số phần để mỗi album không quá max từ (mặc định 60), chia đều nên phần nào cũng gần bằng nhau.
function partCount(n, max) {
  const m = Math.max(10, Number(max) || 60);
  return Math.max(1, Math.ceil(n / m));
}

function albumName(level, topicVi, part, parts) {
  return level + ' · ' + topicVi + (parts > 1 ? ' · phần ' + part + '/' + parts : '');
}

// Dựng album theo đề tài × mức (B1, B2). rank: Map từ → hạng tần suất (nhỏ = hay gặp) để xếp từ hay gặp vào phần đầu.
function buildTopicAlbums(entries, cfg, opts) {
  const o = opts || {};
  const levels = Array.isArray(o.levels) && o.levels.length ? o.levels : ALBUM_LEVELS;
  const source = o.source || CEFRJ_SOURCE.short;
  const rank = o.rank instanceof Map ? o.rank : new Map();
  const maxSize = o.maxSize || 60;
  const exclude = new Set(splitList(cfg && cfg.exclude).map(w => w.toLowerCase()));
  const { idx, dups } = buildAssignIndex(cfg);
  const topics = (cfg && cfg.topics) || [];
  const buckets = new Map();
  const minSize = Math.max(0, Number(o.minSize) || 0);
  const stats = { byLevel: {}, by: { assign: 0, cefrj: 0, pos: 0 }, excluded: 0, merged: 0 };
  const posOf = new Map();

  (entries || []).forEach(e => {
    if (!e || !levels.includes(e.level)) return;
    if (exclude.has(String(e.word).toLowerCase())) { stats.excluded++; return; }
    const t = topicFor(e, cfg, idx);
    stats.by[t.by]++;
    stats.byLevel[e.level] = (stats.byLevel[e.level] || 0) + 1;
    posOf.set(e.word, e.pos);
    const key = t.topic + '|' + e.level;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(e.word);
  });

  // Đề tài có quá ít từ ở một mức (dưới minSize) thì dồn về nhóm đa dụng cùng mức theo từ loại, để không có album 1–2 từ.
  if (minSize > 0) {
    Array.from(buckets.keys()).forEach(key => {
      const [topic, level] = key.split('|');
      const words = buckets.get(key);
      if (/^da-dung/.test(topic) || words.length >= minSize) return;
      buckets.delete(key);
      words.forEach(w => {
        const k2 = posGroup(posOf.get(w)) + '|' + level;
        if (!buckets.has(k2)) buckets.set(k2, []);
        buckets.get(k2).push(w);
        stats.merged++;
      });
    });
  }

  const byRank = (a, b) => {
    const ra = rank.has(a.toLowerCase()) ? rank.get(a.toLowerCase()) : Infinity;
    const rb = rank.has(b.toLowerCase()) ? rank.get(b.toLowerCase()) : Infinity;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  };

  const albums = [];
  topics.forEach(t => {
    levels.forEach(level => {
      const words = (buckets.get(t.id + '|' + level) || []).slice().sort(byRank);
      if (!words.length) return;
      const parts = partCount(words.length, maxSize);
      chunkEven(words, parts).forEach((chunk, i) => {
        albums.push({
          album: albumName(level, t.vi, i + 1, parts),
          group: TOPIC_GROUP,
          source,
          level,
          topic: t.id,
          topicVi: t.vi,
          part: i + 1,
          parts,
          words: chunk,
        });
      });
    });
  });
  const unknownAssigned = [];
  const known = new Set((entries || []).filter(e => e && levels.includes(e.level)).map(e => String(e.word).toLowerCase()));
  idx.forEach((tid, w) => { if (!known.has(w)) unknownAssigned.push(w); });
  return { albums, stats, dups, unknownAssigned };
}

// Đếm tỉ lệ trình độ của một danh sách từ theo bản đồ mức (A1–B2). Từ không có trong CEFR-J tính là 'other'.
// upToC: bản đồ mức có cả C1/C2 (gộp Oxford/Octanove) thì đếm thêm C1, C2 và ghi scale 'C2'.
function levelMix(words, lvMap, upToC) {
  const out = upToC ? { A: 0, B1: 0, B2: 0, C1: 0, C2: 0, other: 0, total: 0, scale: 'C2' } : { A: 0, B1: 0, B2: 0, other: 0, total: 0 };
  (Array.isArray(words) ? words : []).forEach(w => {
    const k = String(w || '').toLowerCase().trim();
    if (!k) return;
    out.total++;
    const l = lvMap && lvMap.get ? lvMap.get(k) : '';
    if (l === 'A1' || l === 'A2') out.A++;
    else if (l === 'B1') out.B1++;
    else if (l === 'B2') out.B2++;
    else if (upToC && (l === 'C1' || l === 'C2')) out[l]++;
    else out.other++;
  });
  return out;
}

// Bản đồ từ → mức cao nhất từ wordLevels ({ từ: "cj,ox,oc" }), bổ sung vào bản đồ CEFR-J (A1–B2) có sẵn.
function maxLevelMap(baseMap, wordLevels) {
  const m = new Map(baseMap instanceof Map ? baseMap : []);
  Object.keys(wordLevels || {}).forEach(w => {
    const l = unpackLevels(wordLevels[w]);
    const top = effectiveLevel(l);
    const k = w.toLowerCase();
    if (top) m.set(k, higher(m.get(k), top));
  });
  return m;
}

module.exports = {
  TOPIC_GROUP,
  LEVEL_ORDER,
  ALBUM_LEVELS,
  CEFRJ_SOURCE,
  OXFORD_SOURCE,
  OCTANOVE_SOURCE,
  headword,
  parseOctanoveRows,
  parseOxfordLevels,
  mergeLevels,
  effectiveLevel,
  packLevels,
  unpackLevels,
  levelLabel,
  maxLevelMap,
  splitList,
  parseCefrjRows,
  levelMap,
  posGroup,
  topicFor,
  buildAssignIndex,
  chunkEven,
  partCount,
  albumName,
  buildTopicAlbums,
  levelMix,
};
