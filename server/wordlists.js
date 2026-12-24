/* Hàm thuần đọc kho từ mới (new-words.json / sample), nhập từ file JSON/CSV, và tra gợi ý gốc từ (etymology.csv). */
'use strict';

const fs = require('fs');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const Core = require('../js/core.js');
const TA = require('./topic-albums.js');
const PA = require('./phrase-albums.js');
const ITV = require('./it-vocab.js');
const IV = require('./ielts-vocab.js');
const PV = require('./phrasal-verbs.js');
const BU = require('./book-units.js');
const EVP = require('./evp-albums.js');
const CDT = require('./cum-dong-tu.js');

// Nhóm album trong Kho album. Album đề tài B1–C2 đứng đầu, tiếp theo là Phỏng vấn IT và IELTS 20 chủ đề; các nhóm sau là kho cũ chia theo danh sách nguồn.
// Tầng 4 của lộ trình từ vựng (Đợt 3): cụm theo chức năng tự soạn, mỗi chức năng một album.
const FUNC_GROUP = 'Cụm theo chức năng';
const FUNC_PHRASES_FILE = path.join('data', 'wordlists', 'function-phrases.json');
const WORDLIST_GROUPS = [TA.TOPIC_GROUP, ITV.IT_GROUP, IV.IELTS_GROUP, FUNC_GROUP, PV.PV_GROUP, EVP.EVP_GROUP, PA.PHRASE_GROUP, PA.IDIOM_GROUP, BU.BOOK_GROUP, 'Từ vựng công việc (TSL)', 'Kinh doanh & công sở', 'Học thuật (IELTS)', 'Nền tảng (dễ)', 'Tần suất (lẫn lộn)', 'Khác'];
const TOPIC_ALBUMS_FILE = path.join('data', 'wordlists', 'topic-albums.json');
const IDIOMS_FILE = path.join('data', 'wordlists', 'idioms.json');
const USER_TOPIC_ALBUMS_FILE = path.join('wordlists', 'topic-albums.json');
const USER_PHRASE_ALBUMS_FILE = path.join('wordlists', 'phrase-albums.json');
// Dựng bằng scripts/build-phrasal-verbs.js từ PHaVE và EVP người học đã tải (bản quyền của nguồn, không lên git).
const USER_PV_ALBUMS_FILE = path.join('wordlists', 'phrasal-verb-albums.json');
// Dựng bằng scripts/build-book-units.js từ chỉ mục của sách "in Use Advanced" người học tự có (không lên git).
const USER_BOOK_ALBUMS_FILE = path.join('wordlists', 'book-unit-albums.json');
// 22/12: EVP B2–C1 và 40 động từ Writing người học đã tải (server/evp-albums.js).
const EVP_FILE = path.join('import', 'wordlists', 'evp', 'EVP-B2-C1.json');
const VERB_FILE = path.join('import', 'wordlists', 'ielts-verb-practice', '40-dong-tu.json');
const C1_FILE = path.join('import', 'wordlists', 'ielts-c1-23-12', '60-tu-C1.json');
const JACKY_FILE = path.join('import', 'wordlists', 'ielts-jacky', 'tu-vung.json');
const CEFRJ_CSV = path.join('import', 'wordlists', 'cefrj', 'cefrj-vocabulary-profile-1.5.csv');

const LICENSE_INFO = {
  project: 'New General Service List (Browne, Culligan, Phillips)',
  url: 'https://www.newgeneralservicelist.com',
  license: 'CC BY-SA 4.0',
  licenseFull: 'Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)',
  lists: ['TSL 1.2', 'BSL 1.20', 'NAWL 1.2', 'NGSL 1.2', 'NGSL 31K'],
  note_vi: 'Trạm học chỉ dùng danh sách từ mở; nghĩa tiếng Việt, ví dụ, collocation và mẹo nhớ do AI soạn.',
};

// Đọc CSV theo chuẩn RFC 4180: hỗ trợ ngoặc kép, "" thoát ngoặc kép, dấu phẩy và xuống dòng trong ô.
function parseCsv(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

function classifyAlbumGroup(albumName, source) {
  const name = String(albumName || '').trim();
  const src = String(source || '').trim();
  const lo = (name + ' ' + src).toLowerCase();
  if (name.indexOf(BU.BOOK_PREFIX) === 0) return BU.BOOK_GROUP;   // trước luật "idiom": tên sách có chữ Idioms
  if (/\bcefr-j\b/.test(lo)) return TA.TOPIC_GROUP;
  if (/^ielts · /i.test(name) || /ielts 20 chủ đề/i.test(src)) return IV.IELTS_GROUP;
  if (name.indexOf(Core.VOCAB_FUNC_PREFIX) === 0) return FUNC_GROUP;
  if (name.indexOf(Core.VOCAB_PV_PREFIX) === 0) return PV.PV_GROUP;
  if (name.indexOf(Core.VOCAB_EVP_PREFIX) === 0 || name.indexOf(Core.VOCAB_EVPC_PREFIX) === 0) return EVP.EVP_GROUP;
  if (/^phỏng vấn it\b/.test(lo)) return ITV.IT_GROUP;
  if (/oxford phrase list|\bopal\b/.test(lo)) return PA.PHRASE_GROUP;
  if (/^idiom\b|\bidioms?\b/.test(lo)) return PA.IDIOM_GROUP;
  if (/^toeic\b|\btsl\b/.test(lo)) return 'Từ vựng công việc (TSL)';
  if (/^công sở\b|\bbsl\b|business/.test(lo)) return 'Kinh doanh & công sở';
  if (/^ielts\b|\bnawl\b|academic/.test(lo)) return 'Học thuật (IELTS)';
  if (/^cốt lõi\b|\bngsl 1\.2\b/.test(lo)) return 'Nền tảng (dễ)';
  if (/^mở rộng\b|31k|frequency/.test(lo)) return 'Tần suất (lẫn lộn)';
  return 'Khác';
}

function cleanWordStr(raw) {
  const s = String(raw === undefined || raw === null ? '' : raw)
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || s.length > 80) return '';
  return s;
}

function normalizeAlbums(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const album = String(item.album || ('Album ' + (idx + 1))).trim();
    const source = String(item.source || '').trim();
    const seen = new Set();
    const words = [];
    (Array.isArray(item.words) ? item.words : []).forEach(w => {
      const text = typeof w === 'string' ? cleanWordStr(w) : (w && typeof w === 'object' ? cleanWordStr(w.word) : '');
      if (!text) return;
      const key = Core.normalizeText(text);
      if (!key || seen.has(key)) return;
      seen.add(key);
      words.push(text);
    });
    if (!words.length) return;
    const entry = {
      album,
      group: classifyAlbumGroup(album, source),
      source,
      words,
    };
    // Album IELTS 20 chủ đề: chỉ các từ có nguồn danh sách (Oxford 5000/OPAL) vào lộ trình chính.
    if (Array.isArray(item.pathWords)) {
      const inAlb = new Set(words.map(w => Core.normalizeText(w)));
      entry.pathWords = item.pathWords.map(w => cleanWordStr(w)).filter(w => w && inAlb.has(Core.normalizeText(w)));
    }
    // Album đề tài (topic-albums.json) mang thêm mức, đề tài và số phần.
    if (item.level) entry.level = String(item.level);
    if (item.topic) entry.topic = String(item.topic);
    if (item.topicEn) entry.topicEn = String(item.topicEn);
    if (item.topicVi) entry.topicVi = String(item.topicVi);
    if (item.summary_vi) entry.summary_vi = String(item.summary_vi);
    if (Number(item.part) > 0) entry.part = Number(item.part);
    if (Number(item.parts) > 0) entry.parts = Number(item.parts);
    // Album cụm từ: kind 'phrase' | 'idiom', patterns { khóa: dạng đầy đủ }, info { idiom: {...} }, nhóm chức năng.
    if (item.kind) entry.kind = String(item.kind);
    // Album IT chỉ học khi chọn riêng (DSA): không vào lượt "Học từ mới IT" mặc định.
    if (item.optional) entry.optional = true;
    if (item.patterns && typeof item.patterns === 'object') entry.patterns = item.patterns;
    if (item.info && typeof item.info === 'object') entry.info = item.info;
    if (item.func) entry.func = String(item.func);
    if (item.funcVi) entry.funcVi = String(item.funcVi);
    out.push(entry);
  });
  return out;
}

function readJsonSafe(file) {
  try {
    if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) { /* bỏ qua file hỏng */ }
  return null;
}

// Album đề tài. Ưu tiên bản B1–C2 dựng trong máy (<userDir>/wordlists/topic-albums.json, có mức Oxford nên không đưa lên git),
// không có thì dùng bản B1–B2 theo CEFR-J trong git (data/wordlists/topic-albums.json).
// wordLevels: { từ: "cj,ox,oc" } mức của từng nguồn, để giao diện ghi "CEFR-J B1 · Oxford B2".
function loadTopicAlbums(rootDir, userDir) {
  const empty = { albums: [], source: null, sources: [], levels: [], wordLevels: {}, from: '' };
  const files = [];
  if (userDir) files.push({ file: path.join(userDir, USER_TOPIC_ALBUMS_FILE), from: 'user' });
  if (rootDir) files.push({ file: path.join(rootDir, TOPIC_ALBUMS_FILE), from: 'git' });
  for (let i = 0; i < files.length; i++) {
    const data = readJsonSafe(files[i].file);
    if (!data || !Array.isArray(data.albums)) continue;
    const albums = normalizeAlbums(data.albums);
    if (!albums.length) continue;
    const levels = Array.isArray(data.levels) && data.levels.length ? data.levels.map(String)
      : TA.ALBUM_LEVELS.filter(l => albums.some(a => a.level === l));
    const wordLevels = data.wordLevels && typeof data.wordLevels === 'object' ? data.wordLevels : {};
    const source = data.source || TA.CEFRJ_SOURCE;
    const sources = Array.isArray(data.sources) && data.sources.length ? data.sources : [source];
    return { albums, source, sources, levels, wordLevels, from: files[i].from };
  }
  return empty;
}

// Bản đồ từ → mức CEFR-J. Có file CEFR-J gốc (data/user/import/wordlists/cefrj/) thì đủ A1–B2,
// không có thì chỉ biết B1/B2 qua album đề tài.
function loadLevelMap(rootDir, userDir, topicAlbums) {
  const files = [];
  if (userDir) files.push(path.join(userDir, CEFRJ_CSV));
  if (rootDir) files.push(path.join(rootDir, 'data', 'user', CEFRJ_CSV));
  for (let i = 0; i < files.length; i++) {
    try {
      if (!fs.existsSync(files[i])) continue;
      const entries = TA.parseCefrjRows(parseCsv(fs.readFileSync(files[i], 'utf8')));
      if (entries.length) return { map: TA.levelMap(entries), from: 'cefrj' };
    } catch (e) { /* thử file tiếp theo */ }
  }
  const m = new Map();
  (topicAlbums || []).forEach(a => {
    if (!a.level) return;
    a.words.forEach(w => { const k = w.toLowerCase(); if (!m.has(k)) m.set(k, a.level); });
  });
  return { map: m, from: m.size ? 'topic-albums' : '' };
}

// Album cụm từ dựng trong máy (<userDir>/wordlists/phrase-albums.json; bản quyền OUP nên không có bản trong git).
function loadPhraseAlbums(userDir) {
  if (!userDir) return { albums: [], sources: [] };
  const data = readJsonSafe(path.join(userDir, USER_PHRASE_ALBUMS_FILE));
  if (!data || !Array.isArray(data.albums)) return { albums: [], sources: [] };
  return { albums: normalizeAlbums(data.albums), sources: Array.isArray(data.sources) ? data.sources : [] };
}

// Album phrasal verb (tầng 5): <userDir>/wordlists/phrasal-verb-albums.json, chưa dựng thì không có.
function loadPvAlbums(userDir) {
  if (!userDir) return { albums: [], sources: [] };
  const data = readJsonSafe(path.join(userDir, USER_PV_ALBUMS_FILE));
  if (!data || !Array.isArray(data.albums)) return { albums: [], sources: [] };
  return { albums: normalizeAlbums(data.albums), sources: Array.isArray(data.sources) ? data.sources : [] };
}

// Album EVP (tầng 6 và 7): chỉ lấy từ chưa có ở tầng khác. catalogPath: pathWordSets của các album còn lại;
// lowWords: từ có mức dưới B2 trong bảng cấp (đã biết hoặc đã hỏi ở tầng 1), không đưa vào lại.
function loadEvpAlbums(userDir, catalogPath, wordLevels) {
  const data = userDir ? readJsonSafe(path.join(userDir, EVP_FILE)) : null;
  const have = pathHave(catalogPath, wordLevels);
  // Từ C1 chọn cho IELTS đi trước, các album EVP sau đó không lặp lại
  const c1 = EVP.buildC1Albums(userDir ? readJsonSafe(path.join(userDir, C1_FILE)) : null, have);
  c1.forEach(a => a.words.forEach(w => have.add(Core.normalizeText(w))));
  return normalizeAlbums(c1.concat(Array.isArray(data) ? EVP.buildEvpAlbums(data, have) : []));
}
// Chữ đã có trong lộ trình, thêm các từ dưới B1: danh sách mới không đưa lại những từ này.
function pathHave(catalogPath, wordLevels) {
  const have = new Set();
  const p = catalogPath || {};
  [p.ngsl, p.nawl, p.ielts, p.func, p.pv, p.cum, Object.keys(p.cefr || {})].forEach(list => (list || []).forEach(k => have.add(k)));
  Object.keys(wordLevels || {}).forEach(w => { if (/^A/.test(String(wordLevels[w]))) have.add(Core.normalizeText(w)); });
  return have;
}
// Danh sách từ 12 chủ đề của IELTS Jacky, tách từ PDF trong máy người học. Chưa có file thì không có album nào.
// levelMap: mức CEFR-J, từ A1, A2 (homework, sunny) thì bỏ.
function loadTopicListAlbums(userDir, catalogPath, wordLevels, levelMap) {
  const data = userDir ? readJsonSafe(path.join(userDir, JACKY_FILE)) : null;
  if (!data) return [];
  const have = pathHave(catalogPath, wordLevels);
  if (levelMap) levelMap.forEach((lv, w) => { if (/^A/.test(String(lv))) have.add(Core.normalizeText(w)); });
  return normalizeAlbums(IV.buildTopicListAlbums(data, have, BU.BOOK_PREFIX));
}
function loadVerbAlbum(userDir) {
  const data = userDir ? readJsonSafe(path.join(userDir, VERB_FILE)) : null;
  return Array.isArray(data) ? normalizeAlbums(EVP.buildVerbAlbum(data)) : [];
}

// Album theo unit của sách: <userDir>/wordlists/book-unit-albums.json, chưa dựng thì không có.
function loadBookAlbums(userDir) {
  const data = userDir ? readJsonSafe(path.join(userDir, USER_BOOK_ALBUMS_FILE)) : null;
  return data && Array.isArray(data.albums) ? normalizeAlbums(data.albums) : [];
}

// Album idiom dựng từ data/wordlists/idioms.json trong git (không cần thư mục người dùng).
function loadIdiomAlbums(rootDir) {
  if (!rootDir) return { albums: [], source: '' };
  const data = readJsonSafe(path.join(rootDir, IDIOMS_FILE));
  if (!data || !Array.isArray(data.items)) return { albums: [], source: '' };
  const built = PA.buildIdiomAlbums(data);
  return {
    albums: normalizeAlbums(built),
    source: String(data.source_vi || '').trim(),
  };
}

// Album từ vựng phỏng vấn IT dựng từ data/wordlists/it-interview.json trong git.
function loadItAlbums(rootDir) {
  if (!rootDir) return { albums: [], source: '' };
  const data = readJsonSafe(path.join(rootDir, ITV.IT_VOCAB_FILE));
  if (!data || !Array.isArray(data.items)) return { albums: [], source: '' };
  return {
    albums: normalizeAlbums(ITV.buildItAlbums(data)),
    source: String(data.source_vi || '').trim(),
  };
}

// Album từ vựng 20 chủ đề IELTS Academic dựng từ data/wordlists/ielts-topics.json trong git.
function loadIeltsAlbums(rootDir) {
  if (!rootDir) return { albums: [], source: '' };
  const data = readJsonSafe(path.join(rootDir, IV.IELTS_VOCAB_FILE));
  if (!data || !Array.isArray(data.items)) return { albums: [], source: '' };
  return {
    albums: normalizeAlbums(IV.buildIeltsAlbums(data)),
    source: String(data.source_vi || '').trim(),
  };
}

// Danh sách mục để nhập một album vào sổ: album cụm từ mang theo kind và dạng đầy đủ (pattern);
// album idiom mang theo meaning (= meaning_vi), vn_equivalent, register, use_vi, literal_vi, cambridge;
// album IELTS (kind 'ielts') mang theo nghĩa, IPA, band, collocations, word_family và câu ví dụ;
// album IT (kind 'tech') mang theo nghĩa kỹ thuật, IPA, từ loại và câu ví dụ.
function albumImportItems(album) {
  if (!album || !Array.isArray(album.words)) return [];
  if (!album.kind) return album.words.slice();
  if (album.kind === 'ielts') return IV.ieltsImportItems(album);
  if (album.kind === 'tech') return ITV.itImportItems(album);
  if (album.kind === 'pv') return PV.pvImportItems(album);
  if (album.kind === 'evp' || album.kind === 'evpc') return EVP.evpImportItems(album);
  if (album.kind === 'book') return BU.bookImportItems(album);
  // Cụm chức năng vào sổ như cụm từ (kind 'phrase'), mang sẵn nghĩa, dạng dùng, lưu ý và câu ví dụ.
  if (album.kind === 'func') {
    const infoMap = (album.info && typeof album.info === 'object') ? album.info : {};
    return album.words.map(w => {
      const meta = infoMap[w] || {};
      const item = { word: w, kind: 'phrase', pos: 'phrase', meaning: meta.meaning_vi || '', pattern: meta.pattern || '' };
      if (meta.note_vi) item.use_vi = meta.note_vi;
      if (meta.cefr) item.cefr = meta.cefr;
      if (meta.example_en) item.examples = [{ en: meta.example_en, vi: meta.example_vi || '' }];
      return item;
    });
  }
  if (album.kind === 'idiom') {
    const infoMap = (album.info && typeof album.info === 'object') ? album.info : {};
    return album.words.map(w => {
      const meta = infoMap[w] || infoMap[String(w).toLowerCase()] || {};
      const item = {
        word: w,
        kind: 'idiom',
        pos: 'phrase',
        meaning: String(meta.meaning_vi || '').trim(),
        vn_equivalent: String(meta.vn_equivalent || '').trim(),
        register: String(meta.register || '').trim(),
        use_vi: String(meta.use_vi || '').trim(),
        cambridge: String(meta.cambridge || '').trim(),
      };
      if (meta.literal_vi) item.literal_vi = String(meta.literal_vi).trim();
      if (meta.example_en) item.examples = [{ en: String(meta.example_en).trim(), vi: String(meta.example_vi || '').trim() }];
      return item;
    });
  }
  const pat = album.patterns || {};
  return album.words.map(w => ({ word: w, kind: album.kind, pos: 'phrase', pattern: pat[w] || '' }));
}

// Album tầng 4 (kind 'func') dựng từ data/wordlists/function-phrases.json: mỗi chức năng một album,
// info giữ nghĩa, dạng dùng, lưu ý và câu ví dụ để nhập vào sổ không cần AI soạn nghĩa.
function buildFuncAlbums(doc) {
  const funcs = Array.isArray(doc && doc.functions) ? doc.functions : [];
  const items = Array.isArray(doc && doc.items) ? doc.items : [];
  const source = String((doc && doc.source_vi) || '').trim();
  const out = [];
  funcs.forEach(fn => {
    if (!fn || !fn.id) return;
    const list = items.filter(it => it && it.func === fn.id && String(it.phrase || '').trim());
    if (!list.length) return;
    const info = {};
    list.forEach(it => {
      info[String(it.phrase).trim()] = {
        meaning_vi: String(it.meaning_vi || '').trim(),
        pattern: String(it.pattern || '').trim(),
        note_vi: String(it.note_vi || '').trim(),
        example_en: String(it.example_en || '').trim(),
        example_vi: String(it.example_vi || '').trim(),
      };
    });
    out.push({
      album: Core.VOCAB_FUNC_PREFIX + String(fn.vi || fn.id).trim(),
      source,
      kind: 'func',
      func: String(fn.id),
      funcVi: String(fn.vi || fn.id).trim(),
      summary_vi: String(fn.use_vi || '').trim(),
      words: list.map(it => String(it.phrase).trim()),
      info,
    });
  });
  return out;
}
function loadFuncAlbums(rootDir) {
  if (!rootDir) return { albums: [], source: '' };
  const data = readJsonSafe(path.join(rootDir, FUNC_PHRASES_FILE));
  if (!data || !Array.isArray(data.items)) return { albums: [], source: '' };
  return { albums: normalizeAlbums(buildFuncAlbums(data)), source: String(data.source_vi || '').trim() };
}

function loadWordlistCatalog(rootDir, userDir) {
  const topic = loadTopicAlbums(rootDir, userDir);
  const ielts = loadIeltsAlbums(rootDir);
  const phrase = loadPhraseAlbums(userDir);
  const idiom = loadIdiomAlbums(rootDir);
  const it = loadItAlbums(rootDir);
  const func = loadFuncAlbums(rootDir);
  const pv = loadPvAlbums(userDir);
  const book = loadBookAlbums(userDir);
  const base = loadBaseCatalog(rootDir, userDir);
  const verbs = loadVerbAlbum(userDir);
  const evp = loadEvpAlbums(userDir, pathWordSets({ albums: topic.albums.concat(ielts.albums, func.albums, verbs, pv.albums, base.albums) }), topic.wordLevels);
  const lv = loadLevelMap(rootDir, userDir, topic.albums);
  const jacky = loadTopicListAlbums(userDir, pathWordSets({ albums: topic.albums.concat(ielts.albums, func.albums, verbs, pv.albums, evp, base.albums) }), topic.wordLevels, lv.map);
  const albums = topic.albums.concat(ielts.albums, func.albums, verbs, pv.albums, evp, it.albums, phrase.albums, idiom.albums, book, jacky, base.albums);
  const upToC = Object.keys(topic.wordLevels).length > 0;
  const map = upToC ? TA.maxLevelMap(lv.map, topic.wordLevels) : lv.map;
  // Album IT là từ chuyên ngành, không chấm mức CEFR.
  if (map.size) albums.forEach(a => { if (a.kind !== 'tech') a.mix = TA.levelMix(a.words, map, upToC); });
  return Object.assign({}, base, {
    albums,
    topicCount: topic.albums.length,
    topicSource: topic.source,
    topicSources: topic.sources,
    topicLevels: topic.levels,
    topicFrom: topic.from,
    ieltsCount: ielts.albums.length,
    ieltsSource: ielts.source,
    phraseSources: phrase.sources,
    idiomCount: idiom.albums.length,
    idiomSource: idiom.source,
    itCount: it.albums.length,
    itSource: it.source,
    funcCount: func.albums.length,
    funcSource: func.source,
    pvCount: pv.albums.length,
    pvSources: pv.sources,
    wordLevels: topic.wordLevels,
    levelSource: upToC ? 'merged' : lv.from,
    pvTable: loadPvTable(userDir, pv.albums, albums),
  });
}
// Bảng cụm động từ để web nhận ra trong bài hôm nay (mục Học từ trước khi làm bài). Mức của động từ tra trong chính các album vừa nạp.
function loadPvTable(userDir, pvAlbums, albums) {
  const src = CDT.loadPvSources(userDir), phave = [].concat(...pvAlbums.filter(a => String(a.album).indexOf(Core.VOCAB_PV_PREFIX + 'PHaVE ') === 0).map(a => a.words));
  return CDT.pvTable(src.rows, src.oxford, phave, pathWordSets({ albums }).cefr);
}

// Kho cũ: data/user/import/new-words.json (TSL/BSL/NAWL/NGSL/NGSL 31K), không có thì file mẫu.
function loadBaseCatalog(rootDir, userDir) {
  const candidates = [];
  if (userDir) candidates.push({ file: path.join(userDir, 'import', 'new-words.json'), sample: false });
  if (rootDir) {
    const mainFile = path.join(rootDir, 'data', 'user', 'import', 'new-words.json');
    if (!candidates.some(c => c.file === mainFile)) candidates.push({ file: mainFile, sample: false });
    candidates.push({ file: path.join(rootDir, 'data', 'samples', 'new-words-sample.json'), sample: true });
  }
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    try {
      if (!fs.existsSync(c.file)) continue;
      const parsed = JSON.parse(fs.readFileSync(c.file, 'utf8'));
      const albums = normalizeAlbums(parsed);
      if (albums.length) {
        return { albums, usingSample: c.sample, filePath: c.file, license: LICENSE_INFO };
      }
    } catch (e) { /* thử nguồn tiếp theo */ }
  }
  return { albums: [], usingSample: true, filePath: null, license: LICENSE_INFO };
}

// Từ của từng tầng lộ trình (dạng chuẩn hóa) để web tự xếp tầng: NGSL và NAWL theo kho cũ,
// tầng 3 theo album IELTS 20 chủ đề, tầng 4 theo album cụm chức năng.
// Tầng 5: album phrasal verb. Tầng 6: từ của album đề tài mức B1, B2, C1 (mức của album là mức cao nhất giữa
// CEFR-J, Oxford 5000 và Octanove), gửi dạng { từ: mức }; C2 không vào lộ trình. Từ đơn EVP chưa có ở đâu cũng là tầng 6.
// Tầng 7: cụm B2–C1 của EVP (cum).
function pathWordSets(catalog) {
  const out = { ngsl: new Set(), nawl: new Set(), ielts: new Set(), func: new Set(), pv: new Set(), cum: new Set() };
  const cefr = {};
  ((catalog && catalog.albums) || []).forEach(a => {
    if (((a.group === TA.TOPIC_GROUP && !a.kind) || a.kind === 'evp') && a.level && Core.VOCAB_CEFR_RANK[a.level]) {
      (a.words || []).forEach(w => {
        const k = Core.normalizeText(w);
        if (k && (!cefr[k] || Core.VOCAB_CEFR_RANK[a.level] < Core.VOCAB_CEFR_RANK[cefr[k]])) cefr[k] = a.level;
      });
      return;
    }
    const key = a.kind === 'ielts' ? 'ielts' : a.kind === 'func' ? 'func' : a.kind === 'pv' ? 'pv' : a.kind === 'evpc' ? 'cum'
      : a.group === 'Nền tảng (dễ)' ? 'ngsl' : a.group === 'Học thuật (IELTS)' ? 'nawl' : '';
    if (!key) return;
    (Array.isArray(a.pathWords) ? a.pathWords : (a.words || [])).forEach(w => { const k = Core.normalizeText(w); if (k) out[key].add(k); });
  });
  return { ngsl: Array.from(out.ngsl), nawl: Array.from(out.nawl), ielts: Array.from(out.ielts), func: Array.from(out.func), pv: Array.from(out.pv), cum: Array.from(out.cum), cefr };
}

function summarizeCatalog(catalog, vocab) {
  const list = Array.isArray(vocab) ? vocab : [];
  // Từ IT (kind 'tech') mang nghĩa chuyên ngành nên tách riêng: album IT chỉ đếm mục IT trong sổ,
  // album thường chỉ đếm mục thường (operator, stack... trong sổ có thể đang mang nghĩa đời thường).
  const byNorm = new Map();
  const techByNorm = new Map();
  list.forEach(w => {
    const k = Core.normalizeText(w && w.word);
    const m = w && w.kind === 'tech' ? techByNorm : byNorm;
    if (k && !m.has(k)) m.set(k, w);
  });
  const groupParts = {};
  (catalog.albums || []).forEach(a => { groupParts[a.group] = (groupParts[a.group] || 0) + 1; });
  const albums = (catalog.albums || []).map(a => {
    let inVocab = 0, ownCount = 0, newCount = 0, elsewhereCount = 0, wantLearnCount = 0, learnedCount = 0, knownCount = 0, notNeededCount = 0;
    const lookup = a.kind === 'tech' ? techByNorm : byNorm;
    a.words.forEach(word => {
      const found = lookup.get(Core.normalizeText(word));
      if (!found) return;
      inVocab++;
      if (found.album === a.album) ownCount++; // từ đã nhập đúng từ album này
      if (Core.isNotNeededWord(found)) { notNeededCount++; return; }
      if (Core.isNewWord(found)) {
        // Từ chờ học nằm ở album khác thì học ở album đó, không tính "chờ học" ở đây.
        if (found.album && found.album !== a.album) { elsewhereCount++; return; }
        newCount++;
        if (found.wantLearn) wantLearnCount++;
      } else if (found.status === 'known') {
        knownCount++;
      } else {
        learnedCount++;
      }
    });
    const out = {
      album: a.album,
      title: a.level ? a.album : Core.albumTitle(a.album, groupParts[a.group]),
      group: a.group,
      source: a.source,
      count: a.words.length,
      inVocab,
      ownCount,
      newCount,
      elsewhereCount,
      wantLearnCount,
      learnedCount,
      knownCount,
      notNeededCount,
    };
    ['level', 'topic', 'topicEn', 'topicVi', 'summary_vi', 'part', 'parts', 'mix', 'kind', 'optional', 'func', 'funcVi'].forEach(k => { if (a[k] !== undefined) out[k] = a[k]; });
    return out;
  });
  const topics = [];
  albums.forEach(a => {
    if (!a.kind && a.topic && !topics.some(t => t.id === a.topic)) topics.push({ id: a.topic, vi: a.topicVi || a.topic });
  });
  const groupCounts = {};
  WORDLIST_GROUPS.forEach(g => { groupCounts[g] = 0; });
  albums.forEach(a => { groupCounts[a.group] = (groupCounts[a.group] || 0) + 1; });
  return {
    usingSample: !!catalog.usingSample,
    license: catalog.license || LICENSE_INFO,
    groups: WORDLIST_GROUPS.filter(g => groupCounts[g] > 0),
    groupCounts,
    topicGroup: TA.TOPIC_GROUP,
    topics,
    topicSource: catalog.topicSource || null,
    topicSources: catalog.topicSources || (catalog.topicSource ? [catalog.topicSource] : []),
    levels: catalog.topicLevels || [],
    wordLevels: catalog.wordLevels || {},
    ieltsGroup: IV.IELTS_GROUP,
    ieltsCount: catalog.ieltsCount || 0,
    ieltsSource: catalog.ieltsSource || '',
    phraseSources: catalog.phraseSources || [],
    idiomCount: catalog.idiomCount || 0,
    idiomSource: catalog.idiomSource || '',
    itGroup: ITV.IT_GROUP,
    itCount: catalog.itCount || 0,
    itSource: catalog.itSource || '',
    funcGroup: FUNC_GROUP,
    funcSource: catalog.funcSource || '',
    path: catalog.pathWords || (catalog.pathWords = Object.assign(pathWordSets(catalog), { pvs: catalog.pvTable || [] })),
    levelSource: catalog.levelSource || '',
    totalAlbums: albums.length,
    totalWords: albums.reduce((sum, a) => sum + a.count, 0),
    albums,
  };
}

// Nhập một danh sách từ vào sổ với status: 'new' và trường album, bỏ qua từ đã có trong sổ.
function importWordsIntoVocab(vocab, items, opts) {
  const o = opts || {};
  const today = o.today || Core.dayKey();
  const defaultAlbum = String(o.album || '').trim();
  const defaultSource = String(o.source || 'wordlist').trim();
  const base = Array.isArray(vocab) ? vocab.slice() : [];
  // Chống trùng theo loại: mục IT (kind 'tech') chỉ so với mục IT, mục thường chỉ so với mục thường,
  // để "operator" nghĩa toán tử vẫn nhập được khi sổ đã có "operator" nghĩa người vận hành.
  const existingWords = new Set();
  const existingTech = new Set();
  const existingIds = new Set();
  base.forEach(w => {
    if (!w) return;
    if (w.id) existingIds.add(w.id);
    const k = Core.normalizeText(w.word);
    if (k) (w.kind === 'tech' ? existingTech : existingWords).add(k);
  });

  const addedEntries = [];
  let skipped = 0;
  let seq = 1;

  (Array.isArray(items) ? items : []).forEach(raw => {
    const obj = typeof raw === 'string' ? { word: raw } : (raw && typeof raw === 'object' ? raw : null);
    if (!obj) return;
    const word = cleanWordStr(obj.word);
    if (!word) return;
    const key = Core.normalizeText(word);
    if (!key) return;
    const seenSet = obj.kind === 'tech' ? existingTech : existingWords;
    if (seenSet.has(key)) {
      skipped++;
      return;
    }
    seenSet.add(key);
    const pos = Core.normPos(obj.pos || '');
    const idBase = Core.wordId(word, pos) || ('w-' + Core.hashStr(key).toString(36));
    let id = idBase;
    while (existingIds.has(id)) {
      id = idBase + '_' + (seq++);
    }
    existingIds.add(id);

    const entry = {
      id,
      word,
      ipa: String(obj.ipa || '').trim(),
      pos,
      meaning: String(obj.meaning || obj.meaning_vi || '').trim(),
      examples: Array.isArray(obj.examples) ? obj.examples.filter(e => e && e.en).slice(0, 3) : [],
      box: 1,
      due: today,
      n: 0,
      ok: 0,
      lapses: 0,
      added: today,
      src: String(obj.source || defaultSource || 'wordlist').trim(),
      status: 'new',
      album: String(obj.album || defaultAlbum).trim(),
    };
    // Cụm từ / idiom: loại mục, dạng đầy đủ (account for sth) và thông tin idiom khi có.
    if (obj.kind) entry.kind = String(obj.kind);
    if (obj.pattern && String(obj.pattern).trim() !== word) entry.pattern = String(obj.pattern).trim();
    if (obj.vn_equivalent && String(obj.vn_equivalent).trim()) entry.vn_equivalent = String(obj.vn_equivalent).trim();
    if (obj.register && String(obj.register).trim()) entry.register = String(obj.register).trim();
    if (obj.use_vi && String(obj.use_vi).trim()) entry.use_vi = String(obj.use_vi).trim();
    if (obj.literal_vi && String(obj.literal_vi).trim()) entry.literal_vi = String(obj.literal_vi).trim();
    if (obj.cambridge && String(obj.cambridge).trim()) entry.cambridge = String(obj.cambridge).trim();
    if (obj.cefr && String(obj.cefr).trim()) entry.cefr = String(obj.cefr).trim();
    if (obj.wordlist && String(obj.wordlist).trim()) entry.wordlist = String(obj.wordlist).trim();
    if (obj.ieltsTopic && String(obj.ieltsTopic).trim()) entry.ieltsTopic = String(obj.ieltsTopic).trim();
    // Phrasal verb: các nghĩa hay gặp (PHaVE: { def, pct }) để AI soạn thẻ theo đúng nghĩa đó.
    if (Array.isArray(obj.senses) && obj.senses.length) {
      entry.senses = obj.senses.filter(x => x && x.def).slice(0, 4).map(x => ({ def: String(x.def).trim().slice(0, 200), pct: Number(x.pct) || 0 }));
    }
    if (Array.isArray(obj.word_family) && obj.word_family.length) {
      entry.word_family = obj.word_family.filter(f => f && f.word).slice(0, 4).map(f => ({
        pos: String(f.pos || '').trim(),
        word: String(f.word).trim(),
        meaning_vi: String(f.meaning_vi || '').trim(),
      }));
    }
    if (Array.isArray(obj.collocations) && obj.collocations.length) {
      entry.collocations = obj.collocations.filter(c => c && c.en).slice(0, 4).map(c => ({
        en: String(c.en).trim(),
        vi: String(c.vi || '').trim(),
      }));
    }
    if (obj.context) entry.context = String(obj.context).trim().slice(0, 240);
    base.push(entry);
    addedEntries.push(entry);
  });

  return {
    vocab: base,
    added: addedEntries.length,
    skipped,
    addedEntries,
  };
}

// Nhập toàn bộ các album thuộc một nhóm trong kho (vd: cả 15 chủ đề "Phỏng vấn IT") trong một lượt;
// mỗi từ vẫn giữ đúng tên album chủ đề gốc của nó.
function importGroupIntoVocab(catalog, vocab, groupName, opts) {
  const g = String(groupName || '').trim();
  const matched = ((catalog && catalog.albums) || []).filter(a => a && a.group === g);
  if (!matched.length) return { error: 'Không tìm thấy nhóm album "' + g + '"' };
  const combined = [];
  matched.forEach(a => {
    albumImportItems(a).forEach(raw => {
      const obj = typeof raw === 'string' ? { word: raw } : Object.assign({}, raw);
      if (!obj.album) obj.album = a.album;
      if (!obj.source && a.source) obj.source = a.source;
      combined.push(obj);
    });
  });
  const r = importWordsIntoVocab(vocab, combined, opts);
  return Object.assign({}, r, { group: g, albums: matched.map(a => a.album) });
}

// Đọc file JSON hoặc CSV do người dùng tải lên từ trang Từ vựng.
// Trả về { items: [{ word, meaning, pos, ipa, album, source }], albums: [tên album] } hoặc { error }.
function parseUploadedWordFile(content, opts) {
  const o = opts || {};
  const text = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!text) return { error: 'Nội dung file trống' };
  const filename = String(o.filename || '').trim();
  const baseName = filename.replace(/\.[^.]+$/, '').trim() || 'Nhập thủ công';
  const defaultAlbum = String(o.album || baseName).trim();
  const defaultSource = String(o.source || ('file:' + (filename || 'custom'))).trim();
  let fmt = String(o.format || '').toLowerCase().trim();
  if (!fmt) {
    if (/\.json$/i.test(filename) || /^[\[{]/.test(text)) fmt = 'json';
    else fmt = 'csv';
  }

  const items = [];
  const albumSet = new Set();

  if (fmt === 'json') {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { error: 'File JSON không hợp lệ: ' + e.message }; }
    const pushObj = (w, alb, src) => {
      if (typeof w === 'string') {
        const word = cleanWordStr(w);
        if (!word) return;
        const a = String(alb || defaultAlbum).trim();
        albumSet.add(a);
        items.push({ word, meaning: '', pos: '', ipa: '', album: a, source: String(src || defaultSource).trim() });
      } else if (w && typeof w === 'object') {
        const word = cleanWordStr(w.word || w.term || w.en);
        if (!word) return;
        const a = String(w.album || alb || defaultAlbum).trim();
        albumSet.add(a);
        items.push({
          word,
          meaning: String(w.meaning || w.meaning_vi || w.vi || '').trim(),
          pos: String(w.pos || w.partOfSpeech || '').trim(),
          ipa: String(w.ipa || '').trim(),
          album: a,
          source: String(w.source || src || defaultSource).trim(),
          context: String(w.context || '').trim(),
        });
      }
    };

    if (Array.isArray(data)) {
      data.forEach(el => {
        if (el && typeof el === 'object' && Array.isArray(el.words)) {
          const alb = String(el.album || defaultAlbum).trim();
          const src = String(el.source || defaultSource).trim();
          el.words.forEach(w => pushObj(w, alb, src));
        } else {
          pushObj(el, defaultAlbum, defaultSource);
        }
      });
    } else if (data && typeof data === 'object' && Array.isArray(data.words)) {
      const alb = String(data.album || defaultAlbum).trim();
      const src = String(data.source || defaultSource).trim();
      data.words.forEach(w => pushObj(w, alb, src));
    } else {
      return { error: 'JSON phải là mảng album [{album, words}], mảng từ [...], hoặc đối tượng {album, words}' };
    }
  } else {
    const rows = parseCsv(text);
    if (!rows.length) return { error: 'Không đọc được dòng dữ liệu nào trong file CSV' };
    const first = rows[0].map(c => Core.stripDiacritics(String(c || '').trim()));
    const findCol = re => first.findIndex(c => re.test(c));
    const idxWord = findCol(/^(word|tu|tu vung|vocabulary|term|english|en)$/);
    const idxMean = findCol(/^(meaning|meaning_vi|nghia|nghia tieng viet|vietnamese|vi|definition)$/);
    const idxPos = findCol(/^(pos|loai tu|tu loai|part of speech)$/);
    const idxIpa = findCol(/^(ipa|phien am|pronunciation)$/);
    const idxAlbum = findCol(/^(album|nhom|group|deck|topic|chu de)$/);
    const idxSource = findCol(/^(source|nguon)$/);
    const hasHeader = idxWord >= 0 || idxMean >= 0 || idxAlbum >= 0;
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const wCol = idxWord >= 0 ? idxWord : 0;
    const mCol = hasHeader ? idxMean : (rows[0].length >= 2 ? 1 : -1);
    const aCol = idxAlbum >= 0 ? idxAlbum : -1;

    dataRows.forEach(r => {
      const rawW = String(r[wCol] || '').trim();
      if (!rawW) return;
      // Hỗ trợ cả ô kiểu sheet: "Perseverance /.../ (n)"
      const parsed = /[/(]/.test(rawW) ? Core.parseSheetWord(rawW) : { word: rawW, ipa: '', pos: '' };
      const word = cleanWordStr(parsed.word);
      if (!word) return;
      const alb = (aCol >= 0 && String(r[aCol] || '').trim()) ? String(r[aCol]).trim() : defaultAlbum;
      const src = (idxSource >= 0 && String(r[idxSource] || '').trim()) ? String(r[idxSource]).trim() : defaultSource;
      albumSet.add(alb);
      items.push({
        word,
        meaning: mCol >= 0 ? String(r[mCol] || '').trim() : '',
        pos: (idxPos >= 0 ? String(r[idxPos] || '').trim() : '') || parsed.pos || '',
        ipa: (idxIpa >= 0 ? String(r[idxIpa] || '').trim() : '') || parsed.ipa || '',
        album: alb,
        source: src,
      });
    });
  }

  if (!items.length) return { error: 'Không tìm thấy từ hợp lệ nào trong file' };
  return { items, albums: Array.from(albumSet) };
}

// ---------------- Gốc từ (data/user/import/etymology.csv) ----------------
const ROOT_VARIANTS = {
  tain: ['tain', 'ten'],
  ten: ['ten', 'tain'],
  ced: ['ced', 'cede', 'cess', 'ceed'],
  cess: ['cess', 'ced', 'cede', 'ceed'],
  ceed: ['ceed', 'ced', 'cede', 'cess'],
  plic: ['plic', 'ply', 'pli', 'plex', 'ple'],
  ply: ['ply', 'plic', 'pli', 'plex'],
  plex: ['plex', 'plic', 'ply'],
  cis: ['cis', 'cise', 'cid', 'cide'],
  cid: ['cid', 'cide', 'cis', 'cise'],
  voc: ['voc', 'vok', 'voke'],
  vok: ['vok', 'voke', 'voc'],
  pend: ['pend', 'pens', 'pense'],
  pens: ['pens', 'pense', 'pend'],
  trib: ['trib', 'tribut'],
  sta: ['sta', 'sist', 'stit'],
  sist: ['sist', 'stit', 'sta'],
  stit: ['stit', 'sist', 'sta'],
  serv: ['serv', 'serve'],
  fic: ['fic', 'fac', 'fect', 'fici'],
  fac: ['fac', 'fic', 'fect', 'facil'],
  fect: ['fect', 'fic', 'fac'],
};

const COMMON_PREFIX_RE = /^(?:re|con|com|co|de|ex|ef|in|im|en|em|pre|pro|sub|suc|sus|sup|ob|ad|ac|ap|at|per|dis|un|non|inter|trans|over|under|out|main|manu)/;

function extractRootTokens(rootCol) {
  const head = String(rootCol || '').split('(')[0];
  const rawTokens = head.split(/[/,&]+/).map(x => x.trim().toLowerCase().replace(/[^a-z]/g, '')).filter(t => t.length >= 3);
  const out = new Set();
  rawTokens.forEach(tok => {
    out.add(tok);
    if (ROOT_VARIANTS[tok]) ROOT_VARIANTS[tok].forEach(v => out.add(v));
  });
  return Array.from(out);
}

function parseEtymologyCsv(csvText) {
  const rows = parseCsv(csvText);
  if (!rows.length) return [];
  // Tìm dòng tiêu đề cột thực sự: cột 0 là "Gốc từ" và cột 2 là "Từ vựng"
  // (tránh khớp nhầm dòng tóm tắt đầu trang như "⚡ GỐC TỪ = CHÌA KHÓA TỪ VỰNG").
  let startIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const c0 = Core.stripDiacritics(String(rows[i][0] || ''));
    const c2 = Core.stripDiacritics(String(rows[i][2] || ''));
    if (c0.includes('goc tu') && c2.includes('tu vung')) {
      startIdx = i + 1;
      break;
    }
  }
  const entries = [];
  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    const root = String(r[0] || '').trim();
    const breakdown = String(r[1] || '').trim();
    const word = cleanWordStr(r[2] || '').toLowerCase();
    const posIpa = String(r[3] || '').trim();
    const meaning = String(r[4] || '').trim();
    const logic = String(r[5] || '').trim();
    if (!root || !word) continue;
    entries.push({
      root,
      roots: extractRootTokens(root),
      breakdown,
      word,
      posIpa,
      meaning,
      logic,
    });
  }
  return entries;
}

function loadEtymology(rootDir, userDir) {
  const candidates = [];
  if (userDir) candidates.push(path.join(userDir, 'import', 'etymology.csv'));
  if (rootDir) {
    const mainFile = path.join(rootDir, 'data', 'user', 'import', 'etymology.csv');
    if (!candidates.includes(mainFile)) candidates.push(mainFile);
  }
  for (let i = 0; i < candidates.length; i++) {
    try {
      if (!fs.existsSync(candidates[i])) continue;
      const entries = parseEtymologyCsv(fs.readFileSync(candidates[i], 'utf8'));
      if (entries.length) return entries;
    } catch (e) { /* bỏ qua nếu không đọc được */ }
  }
  return [];
}

function wordMatchesRootToken(wordLower, token) {
  if (!wordLower || !token || wordLower.length < 4) return false;
  if (token.length >= 4) return wordLower.includes(token);
  // Với gốc 3 chữ cái (vd: cis, cid, voc, fic, fac, ply, ten, sta, ced): chỉ khớp khi đi kèm tiền tố quen thuộc hoặc đứng đầu từ dài >= 5.
  if (wordLower.length < 5) return false;
  const idx = wordLower.indexOf(token);
  if (idx < 0) return false;
  if (idx === 0) return wordLower.length >= 5;
  const pre = wordLower.slice(0, idx);
  return COMMON_PREFIX_RE.test(pre) && pre.length <= 6;
}

// Chọn các dòng gốc từ liên quan cho một lô từ (để đưa vào prompt word_learn).
function matchEtymology(entries, targetWords, maxHints) {
  const list = Array.isArray(entries) ? entries : [];
  const lim = maxHints || 8;
  if (!list.length || !Array.isArray(targetWords) || !targetWords.length) return [];

  const byWord = new Map();
  list.forEach(e => { byWord.set(e.word, e); });

  const hints = [];
  const seenKey = new Set();

  targetWords.forEach(item => {
    if (hints.length >= lim) return;
    const raw = typeof item === 'string' ? item : (item && item.word);
    const w = cleanWordStr(raw).toLowerCase();
    if (!w) return;

    // 1. Khớp đúng từ trong sổ gốc từ
    const exact = byWord.get(w);
    if (exact) {
      const k = w + '::' + exact.word;
      if (!seenKey.has(k)) {
        seenKey.add(k);
        hints.push({
          target: w,
          match: 'exact',
          root: exact.root,
          breakdown: exact.breakdown,
          sampleWord: exact.word,
          meaning_vi: exact.meaning,
          logic: exact.logic,
        });
      }
      return;
    }

    // 2. Khớp biến thể trực tiếp của một từ trong sổ (vd: retaining -> retain, compliance -> compliant)
    const stemHit = list.find(e => e.word.length >= 5 && (w.startsWith(e.word.slice(0, -1)) && Math.abs(w.length - e.word.length) <= 5));
    if (stemHit) {
      const k = w + '::' + stemHit.word;
      if (!seenKey.has(k)) {
        seenKey.add(k);
        hints.push({
          target: w,
          match: 'family',
          root: stemHit.root,
          breakdown: stemHit.breakdown,
          sampleWord: stemHit.word,
          meaning_vi: stemHit.meaning,
          logic: stemHit.logic,
        });
      }
      return;
    }

    // 3. Khớp gốc từ (root token)
    const rootHit = list.find(e => e.roots.some(tok => wordMatchesRootToken(w, tok)));
    if (rootHit) {
      const k = w + '::' + rootHit.root;
      if (!seenKey.has(k)) {
        seenKey.add(k);
        hints.push({
          target: w,
          match: 'root',
          root: rootHit.root,
          breakdown: rootHit.breakdown,
          sampleWord: rootHit.word,
          meaning_vi: rootHit.meaning,
          logic: rootHit.logic,
        });
      }
    }
  });

  return hints.slice(0, lim);
}

// Nạp kho từ ở luồng riêng: hơn chục file JSON, CSV đọc đồng bộ thì lúc ổ bận cả web đứng vài giây.
// Nhiều nơi hỏi cùng lúc thì chung một lượt; luồng riêng hỏng thì nạp tại chỗ như trước.
const DANG_NAP = new Map();
function loadWordlistCatalogAsync(rootDir, userDir) {
  const k = String(rootDir || '') + '|' + String(userDir || '');
  if (DANG_NAP.has(k)) return DANG_NAP.get(k);
  const p = new Promise((ok, loi) => {
    const w = new Worker(__filename, { workerData: { napKhoTu: { rootDir, userDir } } });
    w.once('message', m => (m.loi ? loi(new Error(m.loi)) : ok(m.kq)));
    w.once('error', loi);
    w.once('exit', () => loi(new Error('luồng nạp kho từ dừng giữa chừng')));   // đã có kết quả thì lời báo này không còn tác dụng
  }).catch(() => loadWordlistCatalog(rootDir, userDir)).finally(() => DANG_NAP.delete(k));
  DANG_NAP.set(k, p);
  return p;
}
if (!isMainThread && workerData && workerData.napKhoTu) {
  const o = workerData.napKhoTu;
  try { parentPort.postMessage({ kq: loadWordlistCatalog(o.rootDir, o.userDir) }); } catch (e) { parentPort.postMessage({ loi: String((e && e.message) || e) }); }
}

module.exports = {
  WORDLIST_GROUPS,
  TOPIC_ALBUMS_FILE,
  IDIOMS_FILE,
  loadTopicAlbums,
  loadPhraseAlbums,
  loadIdiomAlbums,
  loadItAlbums,
  loadIeltsAlbums,
  FUNC_GROUP,
  FUNC_PHRASES_FILE,
  buildFuncAlbums,
  loadFuncAlbums,
  pathWordSets,
  albumImportItems,
  loadLevelMap,
  loadBaseCatalog,
  LICENSE_INFO,
  parseCsv,
  classifyAlbumGroup,
  normalizeAlbums,
  loadWordlistCatalog,
  loadWordlistCatalogAsync,
  summarizeCatalog,
  importWordsIntoVocab,
  importGroupIntoVocab,
  parseUploadedWordFile,
  extractRootTokens,
  parseEtymologyCsv,
  loadEtymology,
  matchEtymology,
};
