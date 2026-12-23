/* Hàm thuần dựng album từ English Vocabulary Profile B2–C1 và danh sách động từ Writing cho lộ trình từ vựng (22/12).
   Nguồn (© Cambridge University Press & Assessment, chỉ dùng cá nhân, không đưa lên git) nằm trong máy người học:
   - import/wordlists/evp/EVP-B2-C1.json: mảng { base_word, guideword, level, part_of_speech, topic }
   - import/wordlists/ielts-verb-practice/40-dong-tu.json: mảng { word, level, guideword, meaning_vi, collocation, example }
   - import/wordlists/ielts-c1-23-12/60-tu-C1.json: từ C1 chọn cho IELTS, mảng { word, level, part_of_speech, meaning_vi, collocation, example, topic }
   Album dựng trong bộ nhớ mỗi lần nạp kho, thiếu file thì không có album nào.
   Từ đơn chưa có ở các danh sách khác vào tầng 6; cụm từ (part_of_speech "phrase" và mục nhiều chữ) là tầng 7.
   Phrasal verb của EVP đã nằm ở tầng 5 (server/phrasal-verbs.js) nên bỏ qua ở đây. */
'use strict';

const Core = require('../js/core.js');
const { EVP_SOURCE } = require('./phrasal-verbs.js');

const EVP_GROUP = 'EVP B2–C1';
const EVP_ALBUM_SIZE = 30;
const VERB_ALBUM = 'Động từ cho Writing';
const C1_ALBUM = 'C1 cho IELTS';
const LEVELS = ['B2', 'C1'];
const WORD_POS = { noun: 'noun', verb: 'verb', adjective: 'adj', adverb: 'adv' };
const PLACEHOLDER = /^(sb|sth|sb's|sth's|somebody|something|someone)$/i;   // giữ yourself: bỏ thì "make yourself at home" mất nghĩa

const clean = s => String(s === undefined || s === null ? '' : s).replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

// Mục có lựa chọn nhiều chữ ("climb into/out of/through") cắt máy ra câu cụt: khóa cắt máy → dạng đúng, viết tay.
const FORM_FIX = {
  'be at the point of doing': 'be on the point of', 'be designed for do': 'be designed to do', 'be nothing to do with': 'have nothing to do with',
  'be to do with': 'have to do with', 'be no good or be not any good': 'be no good', 'beyond your of control': 'beyond your control',
  'from of nowhere': 'out of nowhere', 'in stock of stock': 'in stock', 'in terms terms of': 'in terms of', 'I only hope only wish': 'I only hope',
  'make no difference make any difference': 'make no difference', 'on behalf of or on behalf': 'on behalf of', 'pay a visit or pay a visit to': 'pay a visit to',
  'push for do': 'push for', 'range from to and': 'range from', 'sit up up straight': 'sit up straight', 'take turns or take it in turns': 'take turns',
  'what struck me first thing that struck me': 'what struck me', "what's is more": "what's more", 'drive to': 'drive to do', 'in no way in any way': 'in no way',
  'put mind at ease rest': "put someone's mind at ease", 'speak for behalf of': 'speak on behalf of', 'can work': 'know how to work',
  'a week months years from now': 'a week from now', 'climb into of': 'climb into', 'day by day by little by one': 'day by day', 'first, round': 'first round',
  'gaze at of': 'gaze at', 'have over stay': 'have someone over', 'one metre ft deep': 'one metre deep', 'take pleasure interest': 'take pleasure',
  'from then day on': 'from then on', 'be everything': 'mean everything',
};
// "keep/break a promise" → "keep a promise"; "direct sth against/at/towards, etc. sb/sth" → "direct against"; "Good for you!" → "Good for you".
// Dạng đầy đủ giữ ở pattern, hiện trên thẻ.
function evpPhraseForm(base) {
  let s = clean(base).split(';')[0].replace(/\([^)]*\)/g, ' ').replace(/…|\.\.\./g, ' ');
  // "to some extent/to a certain extent": hai cụm trọn vẹn thì lấy cụm đầu; "looks, opinions, views, etc." thì lấy mục đầu
  if (/^\S+ \S+ \S+\/\S+ \S+ \S+/.test(s) && s.split('/').length === 2 && s.split('/')[0].split(' ')[0] === s.split('/')[1].split(' ')[0]) s = s.split('/')[0];
  const list = s.match(/^(.*?),.*?,?\s*etc\.?(.*)$/i);
  s = list ? list[1] + ' ' + list[2] : s.replace(/\s*etc\.?/gi, ' ');
  s = clean(s).split(' ').map(t => t.split('/')[0]).filter(t => t && !PLACEHOLDER.test(t.replace(/[,.!?]+$/, ''))).join(' ');
  s = clean(s).replace(/\s+([,.!?])/g, '$1').replace(/[,.!?]+$/, '');
  return FORM_FIX[s] || s;
}

// Gộp các dòng cùng chữ: mức thấp nhất, các guideword (nghĩa) và dạng gốc theo thứ tự gặp.
function group(rows, formOf) {
  const map = new Map();
  rows.forEach(e => {
    const word = formOf(e);
    const key = Core.normalizeText(word);
    if (!key) return;
    const cur = map.get(key) || { word, key, level: e.level, pos: '', pattern: '', senses: [] };
    if (e.level === 'B2') cur.level = 'B2';
    if (!cur.pos) cur.pos = WORD_POS[e.part_of_speech] || '';
    if (!cur.pattern && clean(e.base_word) !== word) cur.pattern = clean(e.base_word);
    const gw = clean(e.guideword);
    if (gw && !/^idiom$/i.test(gw) && cur.senses.indexOf(gw.toLowerCase()) < 0) cur.senses.push(gw.toLowerCase());
    map.set(key, cur);
  });
  return map;
}
function evpRows(entries) {
  return (Array.isArray(entries) ? entries : []).filter(e => e && clean(e.base_word))
    .map(e => Object.assign({}, e, { level: clean(e.level).toUpperCase(), part_of_speech: clean(e.part_of_speech).toLowerCase() }))
    .filter(e => LEVELS.indexOf(e.level) >= 0 && e.part_of_speech !== 'phrasal verb');
}

// Cách viết Mỹ của một từ Anh-Anh (analyse, programme, neighbour…): đã có cách viết kia trong lộ trình thì không đưa vào lần nữa.
const US = { programme: 'program', grey: 'gray', pyjamas: 'pajamas', practise: 'practice', skilful: 'skillful', storey: 'story', cheque: 'check', tyre: 'tire', disc: 'disk', jewellery: 'jewelry' };
function usSpelling(key) {
  if (US[key]) return US[key];
  return key.replace(/our(?=$|s$|ed$|ing$|able$|ite$|hood$|ful$)/, 'or').replace(/ys(e|ed|es|ing)$/, 'yz$1').replace(/is(e|ed|es|ing|ation)$/, 'iz$1')
    .replace(/(^|[a-z])tre$/, '$1ter').replace(/ell(ed|ing|er)$/, 'el$1').replace(/ence$/, 'ense');
}

// have: Set chữ (đã chuẩn hóa) của các tầng khác và từ dưới B2, để không đưa lại từ đã có trong lộ trình.
function buildEvpAlbums(entries, have) {
  const skip = have instanceof Set ? have : new Set(have || []);
  const rows = evpRows(entries);
  const isWord = e => !/\s/.test(clean(e.base_word));
  const words = group(rows.filter(e => isWord(e) && WORD_POS[e.part_of_speech] && !/\//.test(e.base_word)), e => clean(e.base_word));
  const phrases = group(rows.filter(e => !isWord(e)), e => evpPhraseForm(e.base_word));
  const out = [];
  const add = (map, kind, prefix, ok) => LEVELS.forEach(level => {
    const list = Array.from(map.values()).filter(v => v.level === level && !skip.has(v.key) && !skip.has(usSpelling(v.key)) && ok(v)).sort((a, b) => a.key.localeCompare(b.key));
    const parts = Math.ceil(list.length / EVP_ALBUM_SIZE);
    // Trải đều theo vần (mục i vào phần i % parts) để một album không toàn cụm bắt đầu bằng cùng một chữ ("in …", "be …")
    for (let p = 0; p < parts; p++) {
      const part = list.filter((v, i) => i % parts === p);
      const info = {};
      part.forEach(v => { info[v.word] = { cefr: level, pos: v.pos, pattern: v.pattern, senses: v.senses.slice(0, 4) }; });
      out.push({ album: prefix + level + (parts > 1 ? ' · phần ' + (p + 1) + '/' + parts : ''), source: EVP_SOURCE, kind, level, words: part.map(v => v.word), info });
    }
  });
  add(words, 'evp', Core.VOCAB_EVP_PREFIX + 'Từ ', () => true);
  add(phrases, 'evpc', Core.VOCAB_EVPC_PREFIX, v => v.word.indexOf(' ') > 0);
  return out;
}

// Mục nhập sổ: từ đơn giữ loại từ; cụm có kind 'phrase' và dạng đầy đủ. guideword của EVP là nhãn nghĩa cho AI soạn đúng nghĩa.
function evpImportItems(album) {
  const infoMap = (album && album.info) || {};
  return ((album && album.words) || []).map(w => {
    const m = infoMap[w] || {};
    const item = album.kind === 'evpc' ? { word: w, kind: 'phrase', pos: 'phrase' } : { word: w, pos: m.pos || '' };
    if (m.pattern) item.pattern = m.pattern;
    if (m.cefr) item.cefr = m.cefr;
    if (Array.isArray(m.senses) && m.senses.length) item.senses = m.senses.map(def => ({ def, pct: 0 }));
    // Album C1 chọn cho IELTS mang sẵn nghĩa, cụm hay đi cùng và câu ví dụ
    if (m.meaning_vi) item.meaning = m.meaning_vi;
    if (m.collocation) item.collocations = [{ en: m.collocation, vi: '' }];
    if (m.example_en) { item.examples = [{ en: m.example_en, vi: '' }]; item.context = m.example_en; }
    return item;
  });
}

// Từ C1 chọn cho IELTS (23/12): mỗi chủ đề một album, khoảng một bài học, đứng trước các từ C1 khác của EVP và mang sẵn nghĩa.
// have: chữ đã có ở các tầng khác. Từ nằm trong album này thì buildEvpAlbums không đưa lại (nơi gọi thêm chúng vào have).
function buildC1Albums(list, have) {
  const skip = have instanceof Set ? have : new Set(have || []);
  const byTopic = new Map(), seen = new Set();
  (Array.isArray(list) ? list : []).forEach(v => {
    const word = clean(v && v.word), key = Core.normalizeText(word), level = clean(v && v.level).toUpperCase();
    if (!key || seen.has(key) || skip.has(key) || skip.has(usSpelling(key)) || LEVELS.indexOf(level) < 0 || !clean(v.meaning_vi)) return;
    seen.add(key);
    const topic = clean(v.topic) || 'Chung', id = level + '|' + topic;
    if (!byTopic.has(id)) byTopic.set(id, { album: Core.VOCAB_EVP_PREFIX + C1_ALBUM + ' · ' + topic, source: EVP_SOURCE, kind: 'evp', level, words: [], info: {} });
    const a = byTopic.get(id), gw = clean(v.guideword).toLowerCase();
    a.words.push(word);
    a.info[word] = { cefr: level, pos: WORD_POS[clean(v.part_of_speech).toLowerCase()] || '', pattern: '', senses: gw ? [gw] : [], meaning_vi: clean(v.meaning_vi), collocation: clean(v.collocation), example_en: clean(v.example) };
  });
  return Array.from(byTopic.values());
}

// "climb from X to Y" → "climb to"; "push someone to do something" → "push to do"; "replace X with Y" → "replace with".
function verbForm(collocation) {
  const s = clean(collocation).split(' ').filter(t => !/^[XY]$/.test(t) && !PLACEHOLDER.test(t)).join(' ');
  return s.replace(/\bfrom to\b/, 'to');
}
// 40 động từ (nghĩa C1/B2 của từ quen: cap, record, reach…) học theo cụm, vì chữ trơ của chúng đã có trong sổ với nghĩa thường.
// Một album cụm chức năng (tầng 4), mang sẵn nghĩa và câu ví dụ.
function buildVerbAlbum(list) {
  const info = {}, words = [];
  (Array.isArray(list) ? list : []).forEach(v => {
    const word = verbForm(v && v.collocation);
    if (!word || word.indexOf(' ') < 0 || !clean(v.meaning_vi) || info[word]) return;
    const verb = clean(v.word), gw = clean(v.guideword).toLowerCase(), level = clean(v.level).toUpperCase();
    words.push(word);
    info[word] = {
      meaning_vi: clean(v.meaning_vi),
      pattern: clean(v.collocation) === word ? '' : clean(v.collocation),
      note_vi: 'Động từ "' + verb + '"' + (gw ? ', nghĩa "' + gw + '"' : '') + ' (EVP ' + level + ').',
      example_en: clean(v.example),
      example_vi: '',
      cefr: level,
    };
  });
  if (!words.length) return [];
  return [{ album: Core.VOCAB_FUNC_PREFIX + VERB_ALBUM, source: EVP_SOURCE, kind: 'func', func: 'dong-tu', funcVi: VERB_ALBUM, summary_vi: 'Động từ quen mang nghĩa B2–C1, học theo cụm để dùng trong Writing.', words, info }];
}

module.exports = { EVP_GROUP, EVP_ALBUM_SIZE, VERB_ALBUM, C1_ALBUM, buildC1Albums, evpPhraseForm, usSpelling, buildEvpAlbums, evpImportItems, verbForm, buildVerbAlbum };
