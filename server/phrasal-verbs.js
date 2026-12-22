'use strict';
// Album phrasal verb (tầng 5 của lộ trình từ vựng), dựng từ hai danh sách người học đã tải về data/user/import/wordlists:
// - PHaVE List (Garnier & Schmitt, 2015, Language Teaching Research 19(6)): 150 phrasal verb hay gặp nhất,
//   mỗi cái có các nghĩa hay gặp kèm tỉ lệ (%) và câu ví dụ. Bản chữ rút từ phave-list.pdf.
// - English Vocabulary Profile (Cambridge), các mục "phrasal verb" mức B2 và C1.
// Kết quả chỉ nằm trong <userDir>/wordlists/phrasal-verb-albums.json (bản quyền của nguồn, không lên git).
const Core = require('../js/core.js');

const PV_GROUP = 'Phrasal verb';
const PV_ALBUM_SIZE = 25;
const PHAVE_SOURCE = 'PHaVE List (Garnier & Schmitt, 2015)';
const EVP_SOURCE = 'English Vocabulary Profile © Cambridge University Press & Assessment';

const HEAD_NAME = /^[A-Z][A-Z' ()\/-]*[A-Z)]$/;

// Văn bản phave-list.pdf: "12. FIND OUT" (tên có khi xuống dòng), rồi các nghĩa "1. <nghĩa> (64.5%)"
// (nghĩa có thể dài nhiều dòng), dưới mỗi nghĩa là câu ví dụ.
function parsePhaveText(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim());
  const out = [];
  let cur = null, sense = null, mode = '';
  const closeSense = () => {
    if (cur && sense && sense.def) {
      sense.def = sense.def.trim();
      sense.example = sense.example.trim();
      cur.senses.push(sense);
    }
    sense = null;
    mode = '';
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const head = l.match(/^(\d{1,3})\.\s*(.*)$/);
    if (head) {
      let name = head[2];
      let skip = 0;
      if (!name && HEAD_NAME.test(lines[i + 1] || '')) { name = lines[i + 1]; skip = 1; }
      if (name && HEAD_NAME.test(name) && !/[a-z]/.test(name)) {
        closeSense();
        cur = { rank: Number(head[1]), pv: name.toLowerCase(), senses: [] };
        out.push(cur);
        i += skip;
        continue;
      }
      if (cur && name) {
        closeSense();
        sense = { def: '', pct: 0, example: '' };
        mode = 'def';
        const rest = name;
        const m = rest.match(/^(.*)\((\d+(?:\.\d+)?)\s*%\)\s*$/);
        if (m) { sense.def = m[1]; sense.pct = Number(m[2]); mode = 'ex'; } else sense.def = rest;
        continue;
      }
    }
    if (!l) { if (mode === 'ex' && sense && sense.example) mode = 'done'; continue; }
    if (!sense) continue;
    if (mode === 'def') {
      const m = l.match(/^(.*)\((\d+(?:\.\d+)?)\s*%\)\s*$/);
      if (m) { sense.def += ' ' + m[1]; sense.pct = Number(m[2]); mode = 'ex'; } else sense.def += ' ' + l;
    } else if (mode === 'ex') {
      sense.example += (sense.example ? ' ' : '') + l;
    }
  }
  closeSense();
  return out.filter(x => x.senses.length);
}

// "back up sb or back sb up" → "back up"; "come up with sth" → "come up with"; "be/get carried away" → "be/get carried away".
function evpPvForm(baseWord) {
  let s = String(baseWord || '').split(/\s+or\s+/)[0];
  s = s.replace(/\([^)]*\)/g, ' ');
  s = s.split(/\s+/).filter(t => t && !/^(sb|sth|sb\/sth|sth\/sb|somebody|something|someone|oneself|yourself|itself|one's|your|doing)$/i.test(t)).join(' ');
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

// Mục "phrasal verb" của EVP gộp theo dạng: giữ mức thấp nhất (B2 trước C1), các guideword và dạng gốc.
function evpPhrasalVerbs(entries) {
  const map = new Map();
  (Array.isArray(entries) ? entries : []).forEach(e => {
    if (!e || String(e.part_of_speech || '').toLowerCase() !== 'phrasal verb') return;
    const level = String(e.level || '').toUpperCase();
    if (level !== 'B2' && level !== 'C1') return;
    const word = evpPvForm(e.base_word);
    if (!word || word.indexOf(' ') < 0) return;
    const key = Core.normalizeText(word);
    const cur = map.get(key) || { word, level, patterns: [], guidewords: [] };
    if (level === 'B2') cur.level = 'B2';
    const pat = String(e.base_word || '').trim();
    if (pat && cur.patterns.indexOf(pat) < 0) cur.patterns.push(pat);
    const gw = String(e.guideword || '').trim();
    if (gw && cur.guidewords.indexOf(gw) < 0) cur.guidewords.push(gw);
    map.set(key, cur);
  });
  return map;
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// Album: PHaVE theo thứ tự tần suất (mỗi album 25 cái), rồi phrasal verb B2, C1 của EVP chưa có trong PHaVE.
// info[word] = { rank?, senses?: [{ def, pct, example }], cefr?, pattern?, guidewords? }.
function buildPvAlbums(phave, evpEntries) {
  const ph = Array.isArray(phave) ? phave.slice().sort((a, b) => a.rank - b.rank) : [];
  const evp = evpPhrasalVerbs(evpEntries);
  const albums = [];
  const inPhave = new Set();
  chunk(ph, PV_ALBUM_SIZE).forEach(part => {
    const first = part[0].rank, last = part[part.length - 1].rank;
    const info = {};
    part.forEach(p => {
      const key = Core.normalizeText(p.pv);
      inPhave.add(key);
      const e = evp.get(key);
      info[p.pv] = { rank: p.rank, senses: p.senses.map(s => ({ def: s.def, pct: s.pct, example: s.example })) };
      if (e) { info[p.pv].cefr = e.level; info[p.pv].pattern = e.patterns[0]; }
    });
    albums.push({
      album: Core.VOCAB_PV_PREFIX + 'PHaVE ' + first + '–' + last,
      source: PHAVE_SOURCE + (part.some(p => evp.has(Core.normalizeText(p.pv))) ? '; mức CEFR theo ' + EVP_SOURCE : ''),
      kind: 'pv',
      level: '',
      words: part.map(p => p.pv),
      info,
    });
  });
  ['B2', 'C1'].forEach(level => {
    const rest = Array.from(evp.entries()).filter(([k, v]) => v.level === level && !inPhave.has(k)).map(([, v]) => v)
      .sort((a, b) => a.word.localeCompare(b.word));
    const parts = chunk(rest, PV_ALBUM_SIZE);
    parts.forEach((part, i) => {
      const info = {};
      part.forEach(v => { info[v.word] = { cefr: level, pattern: v.patterns[0], guidewords: v.guidewords }; });
      albums.push({
        album: Core.VOCAB_PV_PREFIX + 'EVP ' + level + (parts.length > 1 ? ' · phần ' + (i + 1) + '/' + parts.length : ''),
        source: EVP_SOURCE,
        kind: 'pv',
        level,
        words: part.map(v => v.word),
        info,
      });
    });
  });
  return albums;
}

// Mục nhập sổ từ một album phrasal verb: kind 'pv', dạng đầy đủ (pattern), các nghĩa hay gặp (senses) và câu ví dụ PHaVE.
function pvImportItems(album) {
  const infoMap = (album && album.info && typeof album.info === 'object') ? album.info : {};
  return ((album && album.words) || []).map(w => {
    const meta = infoMap[w] || {};
    const item = { word: w, kind: 'pv', pos: 'phrasal verb' };
    if (meta.pattern && meta.pattern !== w) item.pattern = meta.pattern;
    if (meta.cefr) item.cefr = meta.cefr;
    if (Array.isArray(meta.senses) && meta.senses.length) {
      item.senses = meta.senses.slice(0, 4).map(s => ({ def: String(s.def || ''), pct: Number(s.pct) || 0 }));
      item.examples = meta.senses.filter(s => s.example).slice(0, 2).map(s => ({ en: String(s.example), vi: '' }));
    } else if (Array.isArray(meta.guidewords) && meta.guidewords.length) {
      item.senses = meta.guidewords.slice(0, 4).map(g => ({ def: String(g).toLowerCase(), pct: 0 }));
    }
    return item;
  });
}

module.exports = { PV_GROUP, PV_ALBUM_SIZE, PHAVE_SOURCE, EVP_SOURCE, parsePhaveText, evpPvForm, evpPhrasalVerbs, buildPvAlbums, pvImportItems };
