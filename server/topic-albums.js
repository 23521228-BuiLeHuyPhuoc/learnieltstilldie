/* Hàm thuần dựng album từ vựng theo đề tài, mức B1–B2, từ CEFR-J Wordlist 1.5.
   - Mức (A1–B2) lấy từ CEFR-J (Tono Lab, Tokyo University of Foreign Studies).
   - Đề tài: danh sách 'assign' do Trạm học phân trong data/wordlists/topic-assign.json (ưu tiên),
     còn lại dùng nhãn CoreInventory/Threshold của CEFR-J qua 'tagMap'; không nhãn thì vào "Từ đa dụng" theo từ loại.
   File dựng ra: data/wordlists/topic-albums.json (scripts/build-topic-albums.js). */
'use strict';

const TOPIC_GROUP = 'Đề tài B1–B2';
const LEVEL_ORDER = { A1: 1, A2: 2, B1: 3, B2: 4 };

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
    const word = String(r[0] || '').split('/')[0].replace(/\s+/g, ' ').trim();
    const level = String(r[2] || '').trim().toUpperCase();
    if (!word || !LEVEL_ORDER[level]) continue;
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
  const levels = Array.isArray(o.levels) && o.levels.length ? o.levels : ['B1', 'B2'];
  const rank = o.rank instanceof Map ? o.rank : new Map();
  const maxSize = o.maxSize || 60;
  const exclude = new Set(splitList(cfg && cfg.exclude).map(w => w.toLowerCase()));
  const { idx, dups } = buildAssignIndex(cfg);
  const topics = (cfg && cfg.topics) || [];
  const buckets = new Map();
  const stats = { byLevel: {}, by: { assign: 0, cefrj: 0, pos: 0 }, excluded: 0 };

  (entries || []).forEach(e => {
    if (!e || !levels.includes(e.level)) return;
    if (exclude.has(String(e.word).toLowerCase())) { stats.excluded++; return; }
    const t = topicFor(e, cfg, idx);
    stats.by[t.by]++;
    stats.byLevel[e.level] = (stats.byLevel[e.level] || 0) + 1;
    const key = t.topic + '|' + e.level;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(e.word);
  });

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
          source: CEFRJ_SOURCE.short,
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
function levelMix(words, lvMap) {
  const out = { A: 0, B1: 0, B2: 0, other: 0, total: 0 };
  (Array.isArray(words) ? words : []).forEach(w => {
    const k = String(w || '').toLowerCase().trim();
    if (!k) return;
    out.total++;
    const l = lvMap && lvMap.get ? lvMap.get(k) : '';
    if (l === 'A1' || l === 'A2') out.A++;
    else if (l === 'B1') out.B1++;
    else if (l === 'B2') out.B2++;
    else out.other++;
  });
  return out;
}

module.exports = {
  TOPIC_GROUP,
  LEVEL_ORDER,
  CEFRJ_SOURCE,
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
