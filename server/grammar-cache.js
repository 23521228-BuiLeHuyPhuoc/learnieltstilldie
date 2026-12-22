/* Hàm thuần cho cache giải thích ngữ pháp (data/user/grammar-cache.json): mỗi chủ điểm một khóa. */
'use strict';

const TOPIC_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_ID_LEN = 120;

function isValidTopicId(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= MAX_ID_LEN && TOPIC_ID_RE.test(id);
}

function isStr(x) {
  return typeof x === 'string' && x.trim().length > 0;
}

function sanitizeCacheEntry(data, now) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { error: 'Dữ liệu giải thích không hợp lệ' };
  }
  if (!isStr(data.summary_vi)) {
    return { error: 'Thiếu phần giải thích tiếng Việt' };
  }
  const examples = (Array.isArray(data.examples) ? data.examples : [])
    .filter(e => e && isStr(e.en) && isStr(e.vi))
    .slice(0, 6)
    .map(e => ({
      en: e.en.trim(),
      vi: e.vi.trim(),
      highlight: isStr(e.highlight) ? e.highlight.trim() : '',
    }));
  const vietnamese_mistakes = (Array.isArray(data.vietnamese_mistakes) ? data.vietnamese_mistakes : [])
    .filter(m => m && isStr(m.wrong) && isStr(m.right) && isStr(m.why_vi))
    .slice(0, 6)
    .map(m => ({
      wrong: m.wrong.trim(),
      right: m.right.trim(),
      why_vi: m.why_vi.trim(),
    }));
  // Từ 18/12/2026 chỉ lưu bản cho IELTS. Bản cũ soạn cho TOEIC (toeic_usage_vi, ví dụ công sở) không ghi mới nữa.
  if (!isStr(data.ielts_usage_vi)) {
    return { error: 'Thiếu phần áp dụng trong IELTS Academic' };
  }
  return {
    item: {
      summary_vi: data.summary_vi.trim(),
      examples,
      vietnamese_mistakes,
      ielts_usage_vi: data.ielts_usage_vi.trim(),
      updatedAt: Number(now) || Date.now(),
    },
  };
}

// Bản soạn cho IELTS có ielts_usage_vi; bản không có là bản TOEIC cũ (lưu thời ôn TOEIC).
function isIeltsEntry(entry) {
  return Boolean(entry && typeof entry === 'object' && isStr(entry.ielts_usage_vi));
}

function getCacheEntry(cache, id) {
  if (!isValidTopicId(id) || !cache || typeof cache !== 'object') return null;
  return Object.prototype.hasOwnProperty.call(cache, id) ? cache[id] : null;
}

// Khu IELTS chỉ hiện bản IELTS. Còn bản TOEIC cũ thì báo legacy để giao diện mời soạn bản IELTS.
function getIeltsView(cache, id) {
  const e = getCacheEntry(cache, id);
  if (isIeltsEntry(e)) return { item: e, legacy: false };
  return { item: null, legacy: Boolean(e && typeof e === 'object') };
}

function setCacheEntry(cache, id, data, now) {
  if (!isValidTopicId(id)) return { error: 'Mã chủ điểm ngữ pháp không hợp lệ' };
  const s = sanitizeCacheEntry(data, now);
  if (s.error) return { error: s.error };
  const next = Object.assign({}, cache && typeof cache === 'object' ? cache : {});
  const prev = getCacheEntry(next, id);
  // Giữ nguyên bản TOEIC cũ bên trong bản IELTS mới (không xóa dữ liệu của người học), kể cả khi soạn lại nhiều lần
  const legacy = prev && typeof prev === 'object'
    ? (isIeltsEntry(prev) ? prev.toeic_legacy : prev)
    : null;
  next[id] = legacy ? Object.assign({}, s.item, { toeic_legacy: legacy }) : s.item;
  return { cache: next, item: s.item };
}

module.exports = { isValidTopicId, isIeltsEntry, sanitizeCacheEntry, getCacheEntry, getIeltsView, setCacheEntry };
