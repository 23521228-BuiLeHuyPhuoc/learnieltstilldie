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
  const usage = isStr(data.ielts_usage_vi)
    ? { ielts_usage_vi: data.ielts_usage_vi.trim() }
    : { toeic_usage_vi: isStr(data.toeic_usage_vi) ? data.toeic_usage_vi.trim() : '' };
  return {
    item: {
      summary_vi: data.summary_vi.trim(),
      examples,
      vietnamese_mistakes,
      ...usage,
      updatedAt: Number(now) || Date.now(),
    },
  };
}

function getCacheEntry(cache, id) {
  if (!isValidTopicId(id) || !cache || typeof cache !== 'object') return null;
  return Object.prototype.hasOwnProperty.call(cache, id) ? cache[id] : null;
}

function setCacheEntry(cache, id, data, now) {
  if (!isValidTopicId(id)) return { error: 'Mã chủ điểm ngữ pháp không hợp lệ' };
  const s = sanitizeCacheEntry(data, now);
  if (s.error) return { error: s.error };
  const next = Object.assign({}, cache && typeof cache === 'object' ? cache : {});
  next[id] = s.item;
  return { cache: next, item: s.item };
}

module.exports = { isValidTopicId, sanitizeCacheEntry, getCacheEntry, setCacheEntry };
