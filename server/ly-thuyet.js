/* Lý thuyết phỏng vấn C++ (#/ly-thuyet): kiểm định dạng bài học (data/ly-thuyet) và dựng index.
   Dùng chung cho scripts/build-ly-thuyet.js (dựng + chạy g++) và scripts/check-content.js (chỉ kiểm định dạng).
   Một bài: { id, part, title, minutes, hook, goals[], sections[], quiz[], cards[], sources[] }.
   Loại phần (sections[].type):
     text    { title?, md }                         đoạn giải thích (markdown đơn giản: **đậm**, `code`, danh sách, ```code```)
     tip     { title?, md } / warn { title?, md }   mẹo nhớ / bẫy hay gặp
     compare { title?, leftLabel, rightLabel, left, right, note?, lang? }   hai cột code: sai/chậm ↔ đúng/nhanh
     example { title, code, output?, run?, note? }  ví dụ C++17; run !== false thì bấm Chạy được và build chạy thật bằng g++
     diagram { title?, art, md? }                   hình vẽ bằng chữ (khung monospace)
     table   { title?, head[], rows[][], note? }    bảng so sánh
     say     { title?, en, vi }                     câu nói mẫu khi phỏng vấn (có nút nghe)
     cmd     { title?, code, note? }                lệnh shell (không chạy)
     steps   { title?, items: [{ h, md }] }         các bước (giải quyết vấn đề, quy trình)
     arch    { title?, layers: [{ name, role?, tech?[], boxes?: [{ name, md?, tech?[], mine? }], down? }], md? }
                                                     sơ đồ kiến trúc vẽ bằng khung HTML: mỗi layer là một tầng (người dùng, frontend,
                                                     backend, lưu trữ…), boxes là khối con, down là nhãn mũi tên xuống tầng kế,
                                                     mine = khối người học tự làm (8/12)
     flow    { title?, nodes: [{ h, md, who? }], md? }   một luồng: các bước nối mũi tên, who = khối xử lý bước đó
   example nhận thêm lang (mặc định cpp); lang khác cpp thì phải run: false.
   Phần 6 (part 'du-an', id bài 'du-an-…'): bài về dự án trong CV, câu hỏi là thẻ track cv, cần ít nhất một sơ đồ arch
   (không bắt buộc ví dụ code). Các phần khác: thẻ track cpp, cần ví dụ code. */
'use strict';

const SECTION_TYPES = ['text', 'tip', 'warn', 'compare', 'example', 'diagram', 'table', 'say', 'cmd', 'steps', 'arch', 'flow'];
const PROJECT_PART = 'du-an';
const PROJECT_PREFIX = 'du-an-';
const ID_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const optStr = v => v === undefined || nonEmpty(v);
const optTech = v => v === undefined || (Array.isArray(v) && v.length > 0 && v.every(nonEmpty));

function validateSection(s, where, err) {
  if (!s || typeof s !== 'object') return err(where, 'phần không phải object');
  if (!SECTION_TYPES.includes(s.type)) return err(where, 'loại phần lạ: ' + s.type);
  if (s.title !== undefined && !nonEmpty(s.title)) err(where, 'title trống');
  switch (s.type) {
    case 'text': case 'tip': case 'warn':
      if (!nonEmpty(s.md)) err(where, 'thiếu md');
      break;
    case 'compare':
      if (!nonEmpty(s.left) || !nonEmpty(s.right) || !nonEmpty(s.leftLabel) || !nonEmpty(s.rightLabel)) err(where, 'compare cần leftLabel, rightLabel, left, right');
      break;
    case 'example':
      if (!nonEmpty(s.title) || !nonEmpty(s.code)) err(where, 'example cần title và code');
      if (s.run !== false && !/\bint\s+main\s*\(/.test(s.code)) err(where, 'example chạy được phải có int main() (hoặc đặt run: false)');
      if (s.output !== undefined && typeof s.output !== 'string') err(where, 'output phải là chuỗi');
      if (s.run === false && s.output !== undefined) err(where, 'example run: false không được có output (output là kết quả chạy thật)');
      if (s.lang !== undefined && !nonEmpty(s.lang)) err(where, 'lang trống');
      else if (s.lang !== undefined && !['cpp', 'c++'].includes(String(s.lang).toLowerCase()) && s.run !== false) err(where, 'example lang khác cpp phải đặt run: false (chỉ chạy được C++)');
      break;
    case 'diagram':
      if (!nonEmpty(s.art)) err(where, 'diagram cần art');
      break;
    case 'table':
      if (!Array.isArray(s.head) || s.head.length < 2 || !s.head.every(nonEmpty)) err(where, 'table cần head ≥ 2 cột');
      else if (!Array.isArray(s.rows) || !s.rows.length || !s.rows.every(r => Array.isArray(r) && r.length === s.head.length && r.every(c => typeof c === 'string'))) err(where, 'mỗi hàng của table phải đủ ' + (s.head || []).length + ' ô chữ');
      break;
    case 'say':
      if (!nonEmpty(s.en) || !nonEmpty(s.vi)) err(where, 'say cần en và vi');
      break;
    case 'cmd':
      if (!nonEmpty(s.code)) err(where, 'cmd cần code');
      break;
    case 'steps':
      if (!Array.isArray(s.items) || s.items.length < 2 || !s.items.every(x => x && nonEmpty(x.h) && nonEmpty(x.md))) err(where, 'steps cần ≥ 2 bước { h, md }');
      break;
    case 'arch':
      if (!Array.isArray(s.layers) || s.layers.length < 2) { err(where, 'arch cần ≥ 2 tầng (layers)'); break; }
      s.layers.forEach((ly, i) => {
        const w = where + '/tầng ' + (i + 1);
        if (!ly || !nonEmpty(ly.name)) return err(w, 'tầng cần name');
        if (!optStr(ly.role) || !optStr(ly.down)) err(w, 'role/down phải là chữ');
        if (!optTech(ly.tech)) err(w, 'tech phải là mảng chữ khác rỗng');
        if (ly.boxes === undefined) return;
        if (!Array.isArray(ly.boxes) || !ly.boxes.length) return err(w, 'boxes phải là mảng khác rỗng');
        ly.boxes.forEach((b, j) => {
          const wb = w + '/khối ' + (j + 1);
          if (!b || !nonEmpty(b.name)) return err(wb, 'khối cần name');
          if (!optStr(b.md)) err(wb, 'md phải là chữ');
          if (!optTech(b.tech)) err(wb, 'tech phải là mảng chữ khác rỗng');
          if (b.mine !== undefined && typeof b.mine !== 'boolean') err(wb, 'mine phải là true/false');
        });
      });
      if (!optStr(s.md)) err(where, 'md phải là chữ');
      break;
    case 'flow':
      if (!Array.isArray(s.nodes) || s.nodes.length < 2) { err(where, 'flow cần ≥ 2 bước (nodes)'); break; }
      s.nodes.forEach((n, i) => {
        if (!n || !nonEmpty(n.h) || !nonEmpty(n.md)) err(where + '/bước ' + (i + 1), 'bước cần h và md');
        else if (!optStr(n.who)) err(where + '/bước ' + (i + 1), 'who phải là chữ');
      });
      if (!optStr(s.md)) err(where, 'md phải là chữ');
      break;
    default: break;
  }
}

// Kiểm một bài. ctx: { parts: Set<partId>, cardById: Map<id, card> }
function validateLesson(l, ctx, err) {
  const where = 'bài ' + ((l && l.id) || '?');
  if (!l || typeof l !== 'object') return err(where, 'không phải object');
  if (!ID_RE.test(String(l.id || ''))) err(where, 'id phải là chữ thường, số và "-"');
  if (!nonEmpty(l.title) || !nonEmpty(l.hook)) err(where, 'thiếu title hoặc hook');
  if (!ctx.parts.has(l.part)) err(where, 'part lạ: ' + l.part);
  if (!(Number(l.minutes) >= 5 && Number(l.minutes) <= 90)) err(where, 'minutes phải trong 5..90');
  if (!Array.isArray(l.goals) || l.goals.length < 2 || !l.goals.every(nonEmpty)) err(where, 'cần ít nhất 2 mục tiêu');
  if (!Array.isArray(l.sections) || l.sections.length < 3) err(where, 'cần ít nhất 3 phần lý thuyết');
  (l.sections || []).forEach((s, i) => validateSection(s, where + '/phần ' + (i + 1), err));
  const isProject = l.part === PROJECT_PART;
  if (isProject !== String(l.id || '').startsWith(PROJECT_PREFIX)) err(where, 'bài Phần 6 (part ' + PROJECT_PART + ') phải có id bắt đầu bằng "' + PROJECT_PREFIX + '", và chỉ bài Phần 6 mới dùng tiền tố này');
  if (isProject) {
    if (!(l.sections || []).some(s => s && s.type === 'arch')) err(where, 'bài dự án cần ít nhất một sơ đồ kiến trúc (arch)');
  } else if (!(l.sections || []).some(s => s && (s.type === 'example' || s.type === 'compare' || s.type === 'cmd'))) err(where, 'cần ít nhất một ví dụ code (example, compare hoặc cmd)');
  if (!Array.isArray(l.quiz) || l.quiz.length < 3) err(where, 'cần ít nhất 3 câu kiểm tra nhanh');
  (l.quiz || []).forEach((q, i) => {
    const ok = q && nonEmpty(q.q) && Array.isArray(q.options) && q.options.length === 4 && q.options.every(nonEmpty) &&
      new Set(q.options).size === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 && nonEmpty(q.explain);
    if (!ok) err(where + '/câu ' + (i + 1), 'cần q, 4 phương án khác nhau, answer 0–3 và explain');
    if (q && q.code !== undefined && !nonEmpty(q.code)) err(where + '/câu ' + (i + 1), 'code trống');
  });
  if (!Array.isArray(l.cards) || !l.cards.length) err(where, 'cần ít nhất 1 câu hỏi phỏng vấn (cards)');
  (l.cards || []).forEach(id => {
    const c = ctx.cardById.get(id);
    if (!c) err(where, 'không có thẻ ' + id + ' trong data/cards/cards.json');
    else if (c.track !== (isProject ? 'cv' : 'cpp')) err(where, 'thẻ ' + id + ' không thuộc track ' + (isProject ? 'cv' : 'cpp'));
  });
  if (new Set(l.cards || []).size !== (l.cards || []).length) err(where, 'cards bị trùng');
  if (!Array.isArray(l.sources) || !l.sources.length || !l.sources.every(u => /^https:\/\//.test(String(u)))) err(where, 'cần nguồn https');
}

// Kiểm cả bộ: outline { parts: [{ id, title, desc }], order: [lessonId…] }, lessons: [bài], cards: mảng thẻ của cards.json.
// Mọi thẻ track cpp phải có ít nhất một bài dạy (để câu hỏi nào cũng có lý thuyết).
function validateAll(outline, lessons, cards) {
  const errors = [];
  const err = (where, msg) => errors.push('ly-thuyet ' + where + ': ' + msg);
  const parts = Array.isArray(outline && outline.parts) ? outline.parts : [];
  if (!parts.length || !parts.every(p => p && ID_RE.test(String(p.id || '')) && nonEmpty(p.title) && nonEmpty(p.desc))) err('outline', 'parts cần id, title, desc');
  const ctx = { parts: new Set(parts.map(p => p && p.id)), cardById: new Map((Array.isArray(cards) ? cards : []).filter(c => c && c.id).map(c => [c.id, c])) };
  const list = Array.isArray(lessons) ? lessons : [];
  const ids = list.map(l => l && l.id);
  if (new Set(ids).size !== ids.length) err('outline', 'trùng id bài');
  const order = Array.isArray(outline && outline.order) ? outline.order : [];
  if (order.length !== list.length || !order.every(id => ids.includes(id))) err('outline', 'order phải liệt kê đúng mọi bài');
  list.forEach(l => validateLesson(l, ctx, err));
  const taught = new Set(list.flatMap(l => (l && Array.isArray(l.cards)) ? l.cards : []));
  (Array.isArray(cards) ? cards : []).filter(c => c && c.track === 'cpp' && !taught.has(c.id)).forEach(c => err('độ phủ', 'câu ' + c.id + ' chưa có bài lý thuyết nào dạy'));
  return errors;
}

// Dựng index nhẹ cho trang tổng quan và màn Luyện (không kèm nội dung bài)
function buildIndex(outline, lessons, builtAt) {
  const byId = new Map(lessons.map(l => [l.id, l]));
  return {
    builtAt,
    parts: outline.parts.map(p => ({ id: p.id, title: p.title, desc: p.desc })),
    lessons: outline.order.map(id => byId.get(id)).filter(Boolean).map(l => ({
      id: l.id, part: l.part, title: l.title, minutes: l.minutes, hook: l.hook,
      cards: l.cards.slice(), quiz: l.quiz.length, sections: l.sections.length,
      examples: l.sections.filter(s => s.type === 'example' && s.run !== false).length,
    })),
  };
}

module.exports = { SECTION_TYPES, PROJECT_PART, PROJECT_PREFIX, validateSection, validateLesson, validateAll, buildIndex };
