/* Hàm thuần cho bộ từ vựng phỏng vấn IT (data/wordlists/it-interview.json):
   tên ký hiệu, phép toán, C++, OOP, STL, DSA, Linux/Git, mạng, viễn thông (SIP/IMS/Diameter), dự án web/AI
   và các cụm người phỏng vấn hay dùng. Trạm học tự soạn; mỗi từ có nghĩa kỹ thuật tiếng Việt và một câu ví dụ.
   - validateItVocab(doc): kiểm schema (scripts/check-content.js và test gọi chung).
   - buildItAlbums(doc, { maxSize }): dựng album theo chủ đề cho Kho album, kind 'tech'. */
'use strict';

const path = require('path');
const Core = require('../js/core.js');

const IT_GROUP = 'Phỏng vấn IT';
const IT_SOURCE = 'Trạm học (phỏng vấn IT)';
const IT_VOCAB_FILE = path.join('data', 'wordlists', 'it-interview.json');
const IT_ALBUM_PREFIX = 'Phỏng vấn IT · ';
const IT_POS = ['noun', 'verb', 'adj', 'adv', 'prep', 'phrase'];
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const VI_MARK_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const clean = s => String(s === undefined || s === null ? '' : s).replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
const wordKey = s => clean(s).toLowerCase();

// Câu ví dụ phải chứa đúng từ theo luật tô sáng của thẻ học (Core.splitHighlight):
// cụm nhiều chữ phải có nguyên cụm, từ đơn từ 4 chữ cái được thêm hậu tố -s/-ed/-ing/...
function exampleHasWord(example, word) {
  return Core.splitHighlight(example, word).some(p => p.hit);
}

function validateItVocab(doc) {
  const errors = [];
  const byTopic = {};
  const topics = [];
  const err = (where, msg) => errors.push(where + ': ' + msg);
  const F = 'it-interview.json';
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    err(F, 'gốc JSON phải là object');
    return { ok: false, errors, byTopic, topics, total: 0 };
  }
  if (!nonEmpty(doc._note)) err(F, 'thiếu _note');
  if (!nonEmpty(doc.source_vi)) err(F, 'thiếu source_vi');

  const validTopics = new Set();
  if (!Array.isArray(doc.topics) || !doc.topics.length) {
    err(F, 'thiếu mảng topics hoặc mảng rỗng');
  } else {
    doc.topics.forEach((tp, i) => {
      const lbl = F + '#topics[' + i + ']';
      if (!tp || typeof tp !== 'object') { err(lbl, 'chủ đề không phải object'); return; }
      if (!nonEmpty(tp.id) || !ID_RE.test(tp.id)) err(lbl, 'id chủ đề không hợp lệ');
      else if (validTopics.has(tp.id)) err(lbl, 'trùng id chủ đề "' + tp.id + '"');
      else { validTopics.add(tp.id); byTopic[tp.id] = 0; topics.push({ id: tp.id, vi: clean(tp.vi) || tp.id }); }
      if (!nonEmpty(tp.vi)) err(lbl, 'thiếu tên tiếng Việt (vi)');
    });
  }

  if (!Array.isArray(doc.items) || !doc.items.length) {
    err(F, 'thiếu mảng items hoặc mảng rỗng');
    return { ok: false, errors, byTopic, topics, total: 0 };
  }
  const seen = new Set();
  doc.items.forEach((it, i) => {
    const lbl = F + '#' + (it && nonEmpty(it.word) ? it.word : i);
    if (!it || typeof it !== 'object' || Array.isArray(it)) { err(lbl, 'mục không phải object'); return; }
    const word = it.word;
    if (!nonEmpty(word)) err(lbl, 'thiếu word');
    else {
      if (word !== clean(word)) err(lbl, 'word có khoảng trắng thừa hoặc nháy cong');
      if (word.length > 60) err(lbl, 'word dài quá 60 ký tự');
      const k = wordKey(word);
      if (seen.has(k)) err(lbl, 'trùng từ "' + word + '"');
      seen.add(k);
    }
    if (!validTopics.has(it.topic)) err(lbl, 'topic "' + it.topic + '" không có trong topics');
    else byTopic[it.topic]++;
    if (!IT_POS.includes(it.pos)) err(lbl, 'pos phải là một trong ' + IT_POS.join(', '));
    if (typeof it.ipa !== 'string') err(lbl, 'ipa phải là chuỗi (rỗng nếu không chắc)');
    else if (it.ipa && !/^\/[^/A-Z0-9]+\/$/.test(it.ipa)) err(lbl, 'ipa phải dạng /.../, không chữ hoa hay số');
    if (!nonEmpty(it.meaning_vi)) err(lbl, 'thiếu meaning_vi');
    else {
      if (!VI_MARK_RE.test(it.meaning_vi)) err(lbl, 'meaning_vi phải là tiếng Việt có dấu');
      if (it.meaning_vi.length > 110) err(lbl, 'meaning_vi dài quá 110 ký tự');
    }
    if (!nonEmpty(it.example_en)) err(lbl, 'thiếu example_en');
    else {
      const ex = it.example_en.trim();
      if (VI_MARK_RE.test(ex)) err(lbl, 'example_en có chữ tiếng Việt');
      if (!/[.?!]$/.test(ex)) err(lbl, 'example_en phải kết thúc bằng dấu câu');
      const n = ex.split(/\s+/).length;
      if (n < 4 || n > 26) err(lbl, 'example_en nên dài 4–26 chữ (hiện ' + n + ')');
      if (nonEmpty(word) && !exampleHasWord(ex, word)) err(lbl, 'example_en không chứa đúng "' + word + '"');
    }
  });
  topics.forEach(tp => { if (!byTopic[tp.id]) err(F + '#topics.' + tp.id, 'chủ đề không có từ nào'); });
  return { ok: errors.length === 0, errors, byTopic, topics, total: doc.items.length };
}

function chunkEven(list, parts) {
  const out = [];
  for (let i = 0; i < parts; i++) {
    const start = Math.round(i * list.length / parts);
    const end = Math.round((i + 1) * list.length / parts);
    if (end > start) out.push(list.slice(start, end));
  }
  return out;
}

// Dựng album theo chủ đề, giữ thứ tự chủ đề và thứ tự từ trong file; chủ đề quá maxSize từ (mặc định 60) thì chia đều.
// Album mang kind 'tech' và info { từ: { pos, ipa, meaning_vi, example_en } }.
function buildItAlbums(doc, opts) {
  const o = opts || {};
  const maxSize = Math.max(10, Number(o.maxSize) || 60);
  const topics = Array.isArray(doc && doc.topics) ? doc.topics : [];
  const items = Array.isArray(doc && doc.items) ? doc.items : [];
  if (!topics.length || !items.length) return [];
  const byTopic = new Map();
  const seen = new Set();
  items.forEach(it => {
    if (!it || typeof it !== 'object') return;
    const word = clean(it.word);
    const topic = clean(it.topic);
    if (!word || !topic) return;
    const k = word.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    if (!byTopic.has(topic)) byTopic.set(topic, []);
    byTopic.get(topic).push(Object.assign({}, it, { word }));
  });
  const albums = [];
  topics.forEach(tp => {
    if (!tp || !tp.id) return;
    const tpId = clean(tp.id);
    const tpVi = clean(tp.vi) || tpId;
    const optional = !!tp.optional;
    const list = byTopic.get(tpId) || [];
    if (!list.length) return;
    const parts = Math.max(1, Math.ceil(list.length / maxSize));
    chunkEven(list, parts).forEach((chunk, i) => {
      const info = {};
      chunk.forEach(it => {
        info[it.word] = {
          pos: clean(it.pos),
          ipa: clean(it.ipa),
          meaning_vi: clean(it.meaning_vi),
          example_en: clean(it.example_en),
        };
      });
      albums.push({
        album: IT_ALBUM_PREFIX + tpVi + (parts > 1 ? ' · phần ' + (i + 1) + '/' + parts : ''),
        group: IT_GROUP,
        source: IT_SOURCE,
        kind: 'tech',
        topic: tpId,
        topicVi: tpVi,
        part: i + 1,
        parts,
        words: chunk.map(it => it.word),
        info,
      });
      if (optional) albums[albums.length - 1].optional = true;
    });
  });
  return albums;
}

// Mục để nhập một album IT vào sổ: mang sẵn nghĩa kỹ thuật, IPA, từ loại, câu ví dụ;
// context = câu ví dụ để AI soạn thẻ học đúng nghĩa chuyên ngành.
function itImportItems(album) {
  const infoMap = (album && album.info && typeof album.info === 'object') ? album.info : {};
  return (album && Array.isArray(album.words) ? album.words : []).map(w => {
    const meta = infoMap[w] || {};
    const item = {
      word: w,
      kind: 'tech',
      pos: String(meta.pos || '').trim(),
      ipa: String(meta.ipa || '').trim(),
      meaning: String(meta.meaning_vi || '').trim(),
    };
    if (meta.example_en) {
      item.examples = [{ en: String(meta.example_en).trim(), vi: '' }];
      item.context = String(meta.example_en).trim();
    }
    return item;
  });
}

module.exports = {
  IT_GROUP,
  IT_SOURCE,
  IT_VOCAB_FILE,
  IT_ALBUM_PREFIX,
  IT_POS,
  exampleHasWord,
  validateItVocab,
  buildItAlbums,
  itImportItems,
};
