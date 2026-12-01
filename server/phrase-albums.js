/* Hàm thuần dựng album CỤM TỪ (collocation, cụm chức năng) cho mục Từ vựng.
   Nguồn (chỉ dùng trong máy, bản quyền Oxford University Press, không đưa lên git):
   - Oxford Phrase List (cụm A1–C1 xếp theo CEFR), lưu B1–C1 ở data/user/import/wordlists/oxford/oxford-phrase-list-b1-c1.txt
   - OPAL (Oxford Phrasal Academic Lexicon) phrases, có nhãn chức năng, lưu ở .../oxford/opal-phrases.tsv
   Khóa của cụm (vocab.word) bỏ chỗ trống sb/sth/…/(…): "account for sth" → "account for"; dạng đầy đủ giữ ở patterns.
   File dựng ra: <userDir>/wordlists/phrase-albums.json (scripts/build-phrase-albums.js). */
'use strict';

const PHRASE_GROUP = 'Cụm từ & collocation';
const IDIOM_GROUP = 'Idiom';

const IDIOM_SOURCE = {
  name: 'Trạm học (idiom)',
  short: 'Trạm học (idiom)',
  url: 'https://dictionary.cambridge.org/',
  terms: 'Trạm học soạn; mỗi idiom có link tra Cambridge Dictionary.',
};

const PHRASE_LIST_SOURCE = {
  name: 'Oxford Phrase List',
  short: 'Oxford Phrase List',
  author: 'Oxford University Press',
  url: 'https://www.oxfordlearnersdictionaries.com/wordlists/oxford-phrase-list',
  terms: 'Bản quyền Oxford University Press. Chỉ dùng trong máy để chọn cụm, không phát hành lại danh sách.',
};
const OPAL_SOURCE = {
  name: 'OPAL (Oxford Phrasal Academic Lexicon)',
  short: 'OPAL',
  author: 'Oxford University Press',
  url: 'https://www.oxfordlearnersdictionaries.com/wordlists/opal',
  terms: 'Bản quyền Oxford University Press. Chỉ dùng trong máy để chọn cụm, không phát hành lại danh sách.',
};

// Nhóm chức năng của OPAL → nhóm album tiếng Việt (thứ tự là thứ tự album). Nhãn không có ở đây thì bỏ
// (nhóm giảng bài: vague_language, marking_change_of_topic, ordering_content, quantity_and_increase, expressing_quantity, phrases_with_the_noun_of, relationship).
const OPAL_FUNCTIONS = [
  { id: 'ro-don', vi: 'Rào đón, nêu mức chắc chắn', tags: ['hedging', 'hedging_and_certainty'] },
  { id: 'tuong-phan', vi: 'So sánh, tương phản', tags: ['expressing_contrasts', 'contrast', 'comparing', 'classifying_and_comparing'] },
  { id: 'nguyen-nhan', vi: 'Mục đích, nguyên nhân – kết quả', tags: ['expressing_aims', 'cause_and_effect'] },
  { id: 'vi-du', vi: 'Đưa ví dụ, dẫn chứng', tags: ['giving_examples'] },
  { id: 'nhan-manh', vi: 'Nhấn mạnh, lưu ý', tags: ['drawing_attention_to', 'focusing'] },
  { id: 'giai-thich', vi: 'Giải thích, nói rõ', tags: ['explaining_and_defining', 'clarification'] },
  { id: 'chu-de', vi: 'Nêu chủ đề, phạm vi', tags: ['specifying_topics', 'expressing_the_existence_of_sth'] },
  { id: 'them-y', vi: 'Thêm ý, thời gian', tags: ['adding', 'referring_to_time'] },
];

// Cụm viết cho bài giảng / bài báo khoa học, không hợp TOEIC.
const OPAL_SKIP = /\b(course|chapter|article|book|discussed|give you|show you|see also|we shall see|we have seen)\b/i;

// Cụm có nhiều lựa chọn chồng nhau, viết tay khóa cho đúng.
const KEY_OVERRIDES = {
  'it is important to recognize/be aware of/bear in mind': 'it is important to bear in mind',
};

function cleanSpaces(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}
// Dạng đầy đủ hiện trên thẻ: viết hoa đại từ "i".
function displayPattern(p) {
  return cleanSpaces(p).replace(/\bi\b/g, 'I');
}

// Khóa của cụm: bỏ (…), sb/sth, dấu …, mỗi cụm "a/b" lấy lựa chọn đầu, "i" → "I".
function phraseKey(pattern) {
  const raw = cleanSpaces(pattern);
  if (!raw) return '';
  if (KEY_OVERRIDES[raw.toLowerCase()]) return KEY_OVERRIDES[raw.toLowerCase()];
  let s = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/…|\.\.\./g, ' ')
    .replace(/\b(sb\/sth\/yourself|sb\/sth|sth\/sb|sb|sth)\b/gi, ' ');
  s = cleanSpaces(s).split(' ').map(tok => (tok.includes('/') ? tok.split('/')[0] : tok)).filter(Boolean).join(' ');
  s = s.replace(/^i\b/, 'I').replace(/\bi\b/g, 'I');
  return cleanSpaces(s);
}

// "B1: a | b | c" / "B2: …" / "C1: …" → [{ word, pattern, level }]
function parsePhraseList(text) {
  const out = [];
  const seen = new Set();
  String(text || '').split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*(A1|A2|B1|B2|C1)\s*:\s*(.*)$/i);
    if (!m) return;
    const level = m[1].toUpperCase();
    m[2].split('|').forEach(p => {
      const pattern = displayPattern(p);
      const word = phraseKey(pattern);
      if (!word || word.indexOf(' ') < 0) return; // chỉ lấy cụm nhiều từ
      const k = word.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ word, pattern, level });
    });
  });
  return out;
}

// "W:hedging<TAB>appears to be" → [{ word, pattern, func (id nhóm), tag, mode: 'W'|'S' }], chỉ các nhãn có trong OPAL_FUNCTIONS.
function parseOpal(text) {
  const tagToFunc = new Map();
  OPAL_FUNCTIONS.forEach(f => f.tags.forEach(t => tagToFunc.set(t, f.id)));
  const out = [];
  const seen = new Set();
  String(text || '').split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*([WS]):([a-z_]+)\t(.+)$/);
    if (!m) return;
    const func = tagToFunc.get(m[2]);
    if (!func) return;
    const pattern = displayPattern(m[3]);
    if (OPAL_SKIP.test(pattern)) return;
    const word = phraseKey(pattern);
    if (!word || word.indexOf(' ') < 0) return;
    const k = word.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ word, pattern, func, tag: m[2], mode: m[1] });
  });
  return out;
}

function chunkEven(list, parts) {
  const out = [];
  let start = 0;
  for (let i = 0; i < parts; i++) {
    const size = Math.floor(list.length / parts) + (i < list.length % parts ? 1 : 0);
    out.push(list.slice(start, start + size));
    start += size;
  }
  return out;
}

// Dựng album cụm. Oxford Phrase List theo mức (B1, B2, C1), OPAL theo chức năng (bỏ cụm đã có ở Oxford Phrase List).
// Mỗi album mang kind 'phrase', patterns { khóa: dạng đầy đủ } khi khác khóa.
function buildPhraseAlbums(phraseList, opal, opts) {
  const o = opts || {};
  const maxSize = Math.max(10, Number(o.maxSize) || 40);
  const albums = [];
  const used = new Set();
  const mk = (name, source, words, extra) => {
    const parts = Math.max(1, Math.ceil(words.length / maxSize));
    chunkEven(words, parts).forEach((chunk, i) => {
      const patterns = {};
      chunk.forEach(p => { if (p.pattern && p.pattern !== p.word) patterns[p.word] = p.pattern; });
      albums.push(Object.assign({
        album: name + (parts > 1 ? ' · phần ' + (i + 1) + '/' + parts : ''),
        group: PHRASE_GROUP,
        source,
        kind: 'phrase',
        part: i + 1,
        parts,
        words: chunk.map(p => p.word),
        patterns,
      }, extra || {}));
    });
  };
  ['B1', 'B2', 'C1'].forEach(level => {
    const list = (phraseList || []).filter(p => p.level === level);
    list.forEach(p => used.add(p.word.toLowerCase()));
    if (list.length) mk('Cụm ' + level + ' · Oxford Phrase List', PHRASE_LIST_SOURCE.short, list, { level });
  });
  const stats = { phraseList: (phraseList || []).length, opal: 0, opalDup: 0 };
  OPAL_FUNCTIONS.forEach(f => {
    const list = (opal || []).filter(p => p.func === f.id && !used.has(p.word.toLowerCase()));
    stats.opalDup += (opal || []).filter(p => p.func === f.id).length - list.length;
    list.forEach(p => used.add(p.word.toLowerCase()));
    stats.opal += list.length;
    if (list.length) mk('Cụm viết & nói · ' + f.vi, OPAL_SOURCE.short, list, { func: f.id, funcVi: f.vi });
  });
  return { albums, stats };
}

// Dựng album idiom theo đề tài từ data/wordlists/idioms.json (chia phần đều nếu một đề tài quá maxSize, mặc định 40).
// Mỗi album mang kind 'idiom' và info { idiom: { meaning_vi, vn_equivalent, register, use_vi, literal_vi, cambridge } }.
function buildIdiomAlbums(data, opts) {
  const o = opts || {};
  const maxSize = Math.max(10, Number(o.maxSize) || 40);
  const topics = Array.isArray(data && data.topics) ? data.topics : [];
  const items = Array.isArray(data && data.items) ? data.items : [];
  if (!topics.length || !items.length) return [];

  const byTopic = new Map();
  const seen = new Set();
  items.forEach(it => {
    if (!it || typeof it !== 'object') return;
    const idiom = cleanSpaces(it.idiom).replace(/[’‘`]/g, "'");
    const topic = cleanSpaces(it.topic);
    if (!idiom || !topic) return;
    const key = idiom.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    if (!byTopic.has(topic)) byTopic.set(topic, []);
    byTopic.get(topic).push(Object.assign({}, it, { idiom }));
  });

  const albums = [];
  topics.forEach(tp => {
    if (!tp || !tp.id) return;
    const tpId = cleanSpaces(tp.id);
    const tpVi = cleanSpaces(tp.vi) || tpId;
    const list = byTopic.get(tpId) || [];
    if (!list.length) return;
    const parts = Math.max(1, Math.ceil(list.length / maxSize));
    chunkEven(list, parts).forEach((chunk, i) => {
      const info = {};
      chunk.forEach(it => {
        info[it.idiom] = {
          meaning_vi: cleanSpaces(it.meaning_vi),
          vn_equivalent: cleanSpaces(it.vn_equivalent),
          register: cleanSpaces(it.register),
          use_vi: cleanSpaces(it.use_vi),
          literal_vi: cleanSpaces(it.literal_vi),
          cambridge: cleanSpaces(it.cambridge),
        };
        // Câu ví dụ soạn sẵn: thẻ có ví dụ ngay cả khi AI chưa soạn thẻ học.
        if (cleanSpaces(it.example_en)) {
          info[it.idiom].example_en = cleanSpaces(it.example_en);
          if (cleanSpaces(it.example_vi)) info[it.idiom].example_vi = cleanSpaces(it.example_vi);
        }
      });
      albums.push({
        album: 'Idiom · ' + tpVi + (parts > 1 ? ' · phần ' + (i + 1) + '/' + parts : ''),
        group: IDIOM_GROUP,
        source: IDIOM_SOURCE.short,
        kind: 'idiom',
        topic: tpId,
        topicVi: tpVi,
        part: i + 1,
        parts,
        words: chunk.map(it => it.idiom),
        info,
      });
    });
  });
  return albums;
}

module.exports = {
  PHRASE_GROUP,
  IDIOM_GROUP,
  PHRASE_LIST_SOURCE,
  OPAL_SOURCE,
  IDIOM_SOURCE,
  OPAL_FUNCTIONS,
  phraseKey,
  parsePhraseList,
  parseOpal,
  buildPhraseAlbums,
  buildIdiomAlbums,
};
