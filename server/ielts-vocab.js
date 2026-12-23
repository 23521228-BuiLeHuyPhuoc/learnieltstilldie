/* Hàm thuần cho bộ từ vựng 20 chủ đề IELTS Academic (data/wordlists/ielts-topics.json):
   mỗi chủ đề gồm từ học thuật kèm IPA, từ loại, nghĩa tiếng Việt, word family, collocations, câu ví dụ IELTS (Anh-Việt),
   cấp CEFR theo Oxford 5000 (wordlist 'Oxford 5000'), nhãn 'OPAL', hoặc để trống nếu là từ chuyên đề ngoài hai danh sách
   (từ này xếp vào Kho mở rộng, không vào lộ trình chính), và idiom chỉ để nhận ra khi nghe, đọc, mỗi idiom có link Oxford.
   - validateIeltsVocab(doc): kiểm schema (scripts/check-content.js và test gọi chung).
   - buildIeltsAlbums(doc): dựng 20 album theo chủ đề cho Kho album, kind 'ielts'.
   - ieltsImportItems(album): chuyển album thành danh sách từ để nhập vào sổ vocab.json giữ đủ collocations/word_family. */
'use strict';

const path = require('path');
const Core = require('../js/core.js');

const IELTS_GROUP = 'IELTS 20 chủ đề';
const IELTS_SOURCE = 'Trạm học (IELTS 20 chủ đề)';
const IELTS_VOCAB_FILE = path.join('data', 'wordlists', 'ielts-topics.json');
const IELTS_ALBUM_PREFIX = 'IELTS · ';
const IELTS_POS = ['noun', 'verb', 'adj', 'adv', 'phrase'];
const IELTS_CEFR = ['a1', 'a2', 'b1', 'b2', 'c1'];
const IELTS_WORDLISTS = ['Oxford 5000', 'OPAL'];
const IDIOM_SOURCE_RE = /^https:\/\/www\.oxfordlearnersdictionaries\.com\/definition\/english\/[a-z0-9_-]+$/;
const IELTS_REGISTERS = ['than-mat', 'trung-tinh', 'trang-trong'];
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const VI_MARK_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const clean = s => String(s === undefined || s === null ? '' : s).replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
const wordKey = s => clean(s).toLowerCase();

function exampleHasWord(example, word) {
  return Core.splitHighlight(example, word).some(p => p.hit);
}

function validateIeltsVocab(doc) {
  const errors = [];
  const byTopic = {};
  const topics = [];
  let idiomCount = 0;
  const err = (where, msg) => errors.push(where + ': ' + msg);
  const F = 'ielts-topics.json';
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    err(F, 'gốc JSON phải là object');
    return { ok: false, errors, byTopic, topics, total: 0, idiomCount: 0 };
  }
  if (!nonEmpty(doc._note)) err(F, 'thiếu _note');
  if (!nonEmpty(doc.source_vi)) err(F, 'thiếu source_vi');

  const expectedIds = new Set((Core.IELTS_TOPICS || []).map(t => t.id));
  const validTopics = new Set();
  const seenIdioms = new Set();

  if (!Array.isArray(doc.topics) || !doc.topics.length) {
    err(F, 'thiếu mảng topics hoặc mảng rỗng');
  } else {
    doc.topics.forEach((tp, i) => {
      const lbl = F + '#topics[' + i + ']';
      if (!tp || typeof tp !== 'object') { err(lbl, 'chủ đề không phải object'); return; }
      if (!nonEmpty(tp.id) || !ID_RE.test(tp.id)) err(lbl, 'id chủ đề không hợp lệ');
      else if (validTopics.has(tp.id)) err(lbl, 'trùng id chủ đề "' + tp.id + '"');
      else {
        validTopics.add(tp.id);
        byTopic[tp.id] = 0;
        topics.push({ id: tp.id, en: clean(tp.en), vi: clean(tp.vi) || tp.id });
      }
      if (!nonEmpty(tp.en)) err(lbl, 'thiếu tên tiếng Anh (en)');
      if (!nonEmpty(tp.vi) || !VI_MARK_RE.test(tp.vi)) err(lbl, 'thiếu tên tiếng Việt có dấu (vi)');
      if (!nonEmpty(tp.summary_vi) || !VI_MARK_RE.test(tp.summary_vi)) err(lbl, 'thiếu mô tả chủ đề (summary_vi)');
      if (!Array.isArray(tp.idioms) || tp.idioms.length > 3) {
        err(lbl, 'idioms phải là mảng 0–3 mục');
      } else {
        tp.idioms.forEach((idObj, j) => {
          const ilbl = lbl + '.idioms[' + j + ']';
          if (!idObj || typeof idObj !== 'object') { err(ilbl, 'idiom không phải object'); return; }
          const ph = idObj.idiom;
          if (!nonEmpty(ph) || ph !== clean(ph)) err(ilbl, 'idiom rỗng hoặc có khoảng trắng thừa');
          else {
            const k = wordKey(ph);
            if (seenIdioms.has(k)) err(ilbl, 'trùng idiom "' + ph + '"');
            seenIdioms.add(k);
          }
          if (!nonEmpty(idObj.meaning_vi) || !VI_MARK_RE.test(idObj.meaning_vi)) err(ilbl, 'meaning_vi phải là tiếng Việt có dấu');
          if (!IELTS_REGISTERS.includes(idObj.register)) err(ilbl, 'register phải thuộc ' + IELTS_REGISTERS.join(', '));
          if (!nonEmpty(idObj.source) || !IDIOM_SOURCE_RE.test(idObj.source)) err(ilbl, 'thiếu source: link mục từ Oxford Learner\'s Dictionaries có idiom này');
          if (!nonEmpty(idObj.example_en) || VI_MARK_RE.test(idObj.example_en) || !/[.?!]$/.test(idObj.example_en.trim())) {
            err(ilbl, 'example_en không hợp lệ');
          }
          if (!nonEmpty(idObj.example_vi) || !VI_MARK_RE.test(idObj.example_vi)) err(ilbl, 'example_vi phải là tiếng Việt có dấu');
          idiomCount++;
        });
      }
    });
    expectedIds.forEach(id => {
      if (!validTopics.has(id)) err(F + '#topics', 'thiếu chủ đề chuẩn IELTS "' + id + '"');
    });
  }

  if (!Array.isArray(doc.items) || !doc.items.length) {
    err(F, 'thiếu mảng items hoặc mảng rỗng');
    return { ok: false, errors, byTopic, topics, total: 0, idiomCount };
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
    if (!IELTS_POS.includes(it.pos)) err(lbl, 'pos phải thuộc ' + IELTS_POS.join(', '));
    if (!nonEmpty(it.ipa) || !/^\/[^/A-Z0-9]+\/$/.test(it.ipa)) err(lbl, 'ipa phải dạng /.../, không chữ hoa hay số');
    if (it.band !== undefined) err(lbl, 'bỏ trường band: không có nguồn chính thức chấm band cho từng từ');
    const wl = String(it.wordlist === undefined ? '' : it.wordlist);
    const cefr = String(it.cefr === undefined ? '' : it.cefr);
    if (wl && !IELTS_WORDLISTS.includes(wl)) err(lbl, 'wordlist phải thuộc ' + IELTS_WORDLISTS.join(', ') + ' hoặc để trống');
    if (wl === 'Oxford 5000' ? !IELTS_CEFR.includes(cefr) : cefr !== '') err(lbl, 'cefr chỉ ghi khi wordlist là Oxford 5000, và phải thuộc ' + IELTS_CEFR.join(', '));
    if (!nonEmpty(it.meaning_vi) || !VI_MARK_RE.test(it.meaning_vi)) err(lbl, 'meaning_vi phải là tiếng Việt có dấu');
    else if (it.meaning_vi.length > 110) err(lbl, 'meaning_vi dài quá 110 ký tự');

    if (!Array.isArray(it.word_family) || it.word_family.length < 1 || it.word_family.length > 4) {
      err(lbl, 'word_family cần 1–4 mục');
    } else {
      it.word_family.forEach((f, j) => {
        if (!f || !nonEmpty(f.word) || !IELTS_POS.includes(f.pos) || !nonEmpty(f.meaning_vi) || !VI_MARK_RE.test(f.meaning_vi)) {
          err(lbl + '.word_family[' + j + ']', 'mục họ từ thiếu pos/word/meaning_vi hợp lệ');
        }
      });
    }

    if (!Array.isArray(it.collocations) || it.collocations.length < 2 || it.collocations.length > 4) {
      err(lbl, 'collocations cần 2–4 cụm');
    } else {
      it.collocations.forEach((c, j) => {
        if (!c || !nonEmpty(c.en) || VI_MARK_RE.test(c.en) || !nonEmpty(c.vi) || !VI_MARK_RE.test(c.vi)) {
          err(lbl + '.collocations[' + j + ']', 'collocation thiếu en/vi hợp lệ');
        }
      });
    }

    if (!nonEmpty(it.example_en)) err(lbl, 'thiếu example_en');
    else {
      const ex = it.example_en.trim();
      if (VI_MARK_RE.test(ex)) err(lbl, 'example_en có chữ tiếng Việt');
      if (!/[.?!]$/.test(ex)) err(lbl, 'example_en phải kết thúc bằng dấu câu');
      const n = ex.split(/\s+/).length;
      if (n < 6 || n > 34) err(lbl, 'example_en nên dài 6–34 chữ (hiện ' + n + ')');
      if (nonEmpty(word) && !exampleHasWord(ex, word)) err(lbl, 'example_en không chứa đúng "' + word + '"');
    }
    if (!nonEmpty(it.example_vi) || !VI_MARK_RE.test(it.example_vi)) err(lbl, 'example_vi phải là tiếng Việt có dấu');
  });

  topics.forEach(tp => {
    if ((byTopic[tp.id] || 0) < 10) err(F + '#topics.' + tp.id, 'chủ đề cần ít nhất 10 từ (hiện ' + (byTopic[tp.id] || 0) + ')');
  });

  return { ok: errors.length === 0, errors, byTopic, topics, total: doc.items.length, idiomCount };
}

function buildIeltsAlbums(doc) {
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
    const list = byTopic.get(tpId) || [];
    if (!list.length) return;
    const info = {};
    list.forEach(it => {
      info[it.word] = {
        pos: clean(it.pos),
        ipa: clean(it.ipa),
        cefr: String(it.cefr || '').trim(),
        wordlist: String(it.wordlist || '').trim(),
        meaning_vi: clean(it.meaning_vi),
        word_family: Array.isArray(it.word_family) ? it.word_family.map(f => ({ pos: clean(f.pos), word: clean(f.word), meaning_vi: clean(f.meaning_vi) })) : [],
        collocations: Array.isArray(it.collocations) ? it.collocations.map(c => ({ en: clean(c.en), vi: clean(c.vi) })) : [],
        example_en: clean(it.example_en),
        example_vi: clean(it.example_vi),
      };
    });
    albums.push({
      album: IELTS_ALBUM_PREFIX + tpVi,
      group: IELTS_GROUP,
      source: IELTS_SOURCE,
      kind: 'ielts',
      topic: tpId,
      topicEn: clean(tp.en),
      topicVi: tpVi,
      summary_vi: clean(tp.summary_vi),
      part: 1,
      parts: 1,
      words: list.map(it => it.word),
      // Chỉ từ có trong Oxford 5000 hoặc OPAL vào lộ trình chính (tầng 3); từ chuyên đề còn lại thuộc Kho mở rộng.
      pathWords: list.filter(it => String(it.wordlist || '').trim()).map(it => it.word),
      info,
    });
  });
  return albums;
}

// Chuyển album IELTS thành danh sách mục nhập vào sổ từ vựng: giữ sẵn nghĩa, IPA, cấp CEFR, collocations, word_family và câu ví dụ IELTS.
function ieltsImportItems(album) {
  const infoMap = (album && album.info && typeof album.info === 'object') ? album.info : {};
  return (album && Array.isArray(album.words) ? album.words : []).map(w => {
    const meta = infoMap[w] || {};
    const item = {
      word: w,
      pos: String(meta.pos || '').trim(),
      ipa: String(meta.ipa || '').trim(),
      meaning: String(meta.meaning_vi || '').trim(),
      cefr: String(meta.cefr || '').trim(),
      wordlist: String(meta.wordlist || '').trim(),
      ieltsTopic: String((album && album.topic) || '').trim(),
    };
    if (Array.isArray(meta.word_family) && meta.word_family.length) item.word_family = meta.word_family.slice(0, 4);
    if (Array.isArray(meta.collocations) && meta.collocations.length) item.collocations = meta.collocations.slice(0, 4);
    if (meta.example_en) {
      item.examples = [{ en: String(meta.example_en).trim(), vi: String(meta.example_vi || '').trim() }];
      item.context = String(meta.example_en).trim();
    }
    return item;
  });
}

// ---- Danh sách từ theo chủ đề của một nguồn ngoài (23/12: IELTS Jacky, 12 chủ đề) ----
// File nằm trong máy người học (bản quyền của nguồn, không lên git), do người giữ dữ liệu tách từ PDF:
// { short, source, topics: [{ id, vi, topic (mã chủ đề IELTS trong Core.IELTS_TOPICS), items: [{ word, pattern, def, example }] }] }
// Nguồn không ghi cấp CEFR nên không vào lộ trình: album thuộc nhóm sách từ vựng, người học tự chọn từ thấy cần.
// have: chữ đã có trong lộ trình hoặc dưới B1, không đưa lại. Nghĩa gốc tiếng Anh để ở senses cho AI soạn thẻ đúng nghĩa.
function buildTopicListAlbums(doc, have, prefix) {
  const skip = have instanceof Set ? have : new Set(have || []);
  const short = clean(doc && doc.short), out = [];
  if (!short) return out;
  (Array.isArray(doc.topics) ? doc.topics : []).forEach(tp => {
    const words = [], info = {}, seen = new Set();
    (Array.isArray(tp && tp.items) ? tp.items : []).forEach(it => {
      const word = clean(it && it.word), key = Core.normalizeText(word);
      if (!key || seen.has(key) || skip.has(key)) return;
      seen.add(key);
      words.push(word);
      const m = {};
      if (/\s/.test(word)) m.kind = 'phrase';
      if (clean(it.pattern) && clean(it.pattern) !== word) m.pattern = clean(it.pattern);
      if (clean(it.def)) m.senses = [{ def: clean(it.def).slice(0, 200) }];
      if (clean(it.example)) m.example_en = clean(it.example).slice(0, 240);
      info[word] = m;
    });
    if (words.length) out.push({ album: String(prefix || '') + short + ' · ' + clean(tp.vi), source: clean(doc.source), kind: 'book', words, info });
  });
  return out;
}

module.exports = {
  buildTopicListAlbums,
  IELTS_GROUP,
  IELTS_SOURCE,
  IELTS_VOCAB_FILE,
  IELTS_ALBUM_PREFIX,
  IELTS_POS,
  IELTS_CEFR,
  IELTS_WORDLISTS,
  exampleHasWord,
  validateIeltsVocab,
  buildIeltsAlbums,
  ieltsImportItems,
};
