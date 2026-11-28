/* Kiểm toàn bộ nội dung tĩnh của Trạm học sau khi sửa tay hoặc nhờ chatbot sửa phần lỗi thời.
   Chạy: node scripts/check-content.js            (kiểm, in lỗi, thoát mã 1 nếu có lỗi)
         node scripts/check-content.js --stale    (thêm: liệt kê thẻ quá hạn kiểm lại)
   Bộ đề DSA kiểm riêng: node scripts/check-dsa.js */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'js', 'core.js'));

const errors = [];
const warns = [];
const err = (where, msg) => errors.push(where + ': ' + msg);
const warn = (where, msg) => warns.push(where + ': ' + msg);
function load(rel) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
  catch (e) { err(rel, 'không đọc được JSON (' + e.message + ')'); return null; }
}
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const strList = (a, min) => Array.isArray(a) && a.length >= (min || 1) && a.every(nonEmpty);

// ---------- Thẻ kiến thức ----------
const CARD_KEYS = ['id', 'track', 'concept', 'summary', 'key_points', 'pitfalls', 'applies_to', 'sources', 'verified'];
const cardsDoc = load('data/cards/cards.json');
const cardIds = new Set();
if (cardsDoc) {
  if (!cardsDoc.tracks || typeof cardsDoc.tracks !== 'object') err('cards.json', 'thiếu "tracks"');
  (cardsDoc.cards || []).forEach((c, i) => {
    const w = 'cards.json#' + (c && c.id ? c.id : i);
    if (!c || typeof c !== 'object') return err(w, 'thẻ không phải object');
    const missing = CARD_KEYS.filter(k => !(k in c));
    if (missing.length) err(w, 'thiếu trường ' + missing.join(', '));
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(c.id || ''))) err(w, 'id phải là chữ thường, số và dấu "-"');
    if (cardIds.has(c.id)) err(w, 'trùng id');
    cardIds.add(c.id);
    if (cardsDoc.tracks && !cardsDoc.tracks[c.track]) err(w, 'track "' + c.track + '" không có trong tracks');
    if (!nonEmpty(c.concept) || !nonEmpty(c.summary)) err(w, 'concept/summary trống');
    if (!strList(c.key_points, 2)) err(w, 'key_points cần ít nhất 2 ý');
    if (!strList(c.pitfalls, 1)) err(w, 'pitfalls cần ít nhất 1 ý');
    if (!strList(c.sources, 1)) err(w, 'cần ít nhất 1 nguồn');
    (c.sources || []).forEach(s => { if (!/^https:\/\//.test(s)) err(w, 'nguồn phải là link https: ' + s); });
    if (!isDay(c.verified)) err(w, 'verified phải dạng YYYY-MM-DD');
  });
  if (!(cardsDoc.cards || []).length) err('cards.json', 'không có thẻ nào');
}

// ---------- Lộ trình ----------
const roadmap = load('data/roadmap.json');
if (roadmap) {
  const ids = new Set();
  (roadmap.tracks || []).forEach(t => {
    if (!nonEmpty(t.id) || !nonEmpty(t.title)) err('roadmap.json', 'track thiếu id/title');
    if (!isDay(t.start) || !isDay(t.end)) err('roadmap.json#' + t.id, 'start/end phải dạng YYYY-MM-DD');
    (t.milestones || []).forEach(m => {
      const w = 'roadmap.json#' + t.id + '/' + (m.id || '?');
      if (!nonEmpty(m.id) || !nonEmpty(m.title)) err(w, 'mốc thiếu id/title');
      if (ids.has(m.id)) err(w, 'trùng id mốc');
      ids.add(m.id);
      if (!nonEmpty(m.doneWhen)) err(w, 'thiếu doneWhen');
      (m.cardIds || []).forEach(cid => { if (cardsDoc && !cardIds.has(cid)) err(w, 'cardIds trỏ tới thẻ không có: ' + cid); });
    });
  });
}

// ---------- Ngữ pháp ----------
const grammar = load('data/grammar/topics.json');
if (grammar) {
  const ids = new Set();
  const groups = new Set((grammar.groups || []).map(g => (typeof g === 'string' ? g : g.name || g.id || g.title)));
  (grammar.topics || []).forEach(t => {
    const w = 'grammar#' + (t.id || '?');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(t.id || ''))) err(w, 'id không hợp lệ');
    if (ids.has(t.id)) err(w, 'trùng id');
    ids.add(t.id);
    if (!nonEmpty(t.title) || !nonEmpty(t.rule)) err(w, 'thiếu title/rule');
    if (groups.size && t.group && !groups.has(t.group)) warn(w, 'group "' + t.group + '" không có trong groups');
  });
}

// ---------- Ảnh TOEIC ----------
const imgs = load('data/toeic-images/images.json');
if (imgs) {
  const ids = new Set();
  (imgs.images || []).forEach(im => {
    const w = 'toeic-images#' + (im.id || '?');
    if (ids.has(im.id)) err(w, 'trùng id');
    ids.add(im.id);
    if (!fs.existsSync(path.join(ROOT, 'data', 'toeic-images', String(im.file || '')))) err(w, 'không thấy file ảnh ' + im.file);
    if (!nonEmpty(im.desc_en) || im.desc_en.split(/\s+/).length < 15) err(w, 'desc_en quá ngắn (AI chấm dựa vào mô tả này)');
    if (!Array.isArray(im.word_pairs) || !im.word_pairs.length || !im.word_pairs.every(p => Array.isArray(p) && p.length === 2 && p.every(nonEmpty))) err(w, 'word_pairs phải là các cặp 2 từ');
    if (!im.source || !nonEmpty(im.source.license)) err(w, 'thiếu nguồn/giấy phép');
  });
}

// ---------- Bộ đề DSA (chỉ kiểm khung; chạy lời giải bằng scripts/check-dsa.js) ----------
const dsa = load('data/dsa/problems.json');
if (dsa) {
  const ids = new Set();
  (dsa.problems || []).forEach(p => {
    const w = 'dsa#' + (p.id || '?');
    if (ids.has(p.id)) err(w, 'trùng id');
    ids.add(p.id);
    if (!nonEmpty(p.statement) || !Array.isArray(p.tests) || !p.tests.length) err(w, 'thiếu đề hoặc test');
  });
}

// ---------- Báo cáo ----------
const today = C.dayKey();
if (process.argv.includes('--stale') && cardsDoc) {
  const stale = (cardsDoc.cards || []).filter(c => C.cardStale(c, today));
  console.log('Thẻ quá ' + C.CARD_STALE_DAYS + ' ngày chưa kiểm: ' + stale.length);
  stale.forEach(c => console.log('  ' + c.verified + '  ' + c.id + '  ' + c.concept));
}
warns.forEach(w => console.log('⚠ ' + w));
errors.forEach(e => console.log('✗ ' + e));
const n = (cardsDoc && cardsDoc.cards ? cardsDoc.cards.length : 0);
console.log(errors.length ? `Có ${errors.length} lỗi nội dung.` : `✓ Nội dung hợp lệ: ${n} thẻ, ${(grammar && grammar.topics || []).length} chủ điểm ngữ pháp, ${(roadmap && roadmap.tracks || []).length} track lộ trình, ${(imgs && imgs.images || []).length} ảnh, ${(dsa && dsa.problems || []).length} bài DSA.`);
process.exitCode = errors.length ? 1 : 0;
