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
     sodo    { title?, w, h, groups?: [{ x, y, w, h, tone, dashed? }], nodes: [{ x, y, w, h, title, lines?[], tone?, mine?, dashed? }],
               edges: [{ pts: [[x, y], …], arrow?: 'end'|'both'|'none', dashed? }], texts?: [{ x, y, t, anchor?, bold? }], md? }
                                                     sơ đồ kiến trúc thật (khối + mũi tên) vẽ bằng SVG theo tọa độ trong khung w×h.
                                                     group = khung lớn (tone fe/be/ext/data), node = ô có tiêu đề + dòng giải thích
                                                     "để làm gì", edge = mũi tên theo các điểm gấp khúc, texts = nhãn mũi tên/tiêu đề khung,
                                                     mine = ô người học tự làm. Ô nào cũng phải có mũi tên chạm vào (8/12).
                                                     Sơ đồ bấm được: ô thêm id, chip, what, here, link, cards[] (câu hỏi của ô,
                                                     phải thuộc cards của bài); mọi ô có id hoặc không ô nào có. Mũi tên có id?.
     flow    { title?, nodes: [{ h, md, who?, at? }], card?, md? }   một luồng: các bước nối mũi tên, who = khối xử lý bước đó,
                                                     at = { nodes?: [id ô], edges?: [id mũi tên] } làm sáng trên sơ đồ khi chạy luồng,
                                                     card = câu "kể lại cả luồng" (thuộc cards của bài)
   example nhận thêm lang (mặc định cpp); lang khác cpp thì phải run: false.
   Phần 6 (part 'du-an', id bài 'du-an-…'): bài về dự án trong CV, câu hỏi là thẻ track cv, cần ít nhất một sơ đồ sodo
   (không bắt buộc ví dụ code). Các phần khác: thẻ track cpp, cần ví dụ code. */
'use strict';

const SECTION_TYPES = ['text', 'tip', 'warn', 'compare', 'example', 'diagram', 'table', 'say', 'cmd', 'steps', 'sodo', 'flow'];
const PROJECT_PART = 'du-an';
const PROJECT_PREFIX = 'du-an-';
const CV_TECH_PARTS = ['cv-be', 'cv-fe'];
const CV_TECH_PREFIX = 'cv-';
const ID_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const optStr = v => v === undefined || nonEmpty(v);
const optBool = v => v === undefined || typeof v === 'boolean';
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const SODO_GROUP_TONES = ['fe', 'be', 'ext', 'data'];
const SODO_NODE_TONES = ['data', 'ext'];
const SODO_ARROWS = ['end', 'both', 'none'];
const SODO_ANCHORS = ['start', 'middle', 'end'];
const SODO_TOUCH = 4;   // đầu mũi tên cách mép ô tối đa 4px thì tính là chạm ô
const SODO_ID_RE = /^[a-z0-9][a-z0-9-]{0,30}$/;

function validateSodo(s, where, err) {
  if (!isNum(s.w) || !isNum(s.h) || s.w < 300 || s.w > 1200 || s.h < 200 || s.h > 3000) return err(where, 'sodo cần w (300–1200) và h (200–3000)');
  const inX = v => isNum(v) && v >= 0 && v <= s.w;
  const inY = v => isNum(v) && v >= 0 && v <= s.h;
  const rectOk = r => !!r && inX(r.x) && inY(r.y) && isNum(r.w) && isNum(r.h) && r.w > 0 && r.h > 0 && r.x + r.w <= s.w && r.y + r.h <= s.h;
  if (s.groups !== undefined && !Array.isArray(s.groups)) err(where, 'groups phải là mảng');
  (Array.isArray(s.groups) ? s.groups : []).forEach((g, i) => {
    const w = where + '/khung ' + (i + 1);
    if (!rectOk(g)) err(w, 'khung cần x, y, w, h nằm trong sơ đồ');
    else if (!SODO_GROUP_TONES.includes(g.tone)) err(w, 'tone khung phải là ' + SODO_GROUP_TONES.join('/'));
    else if (!optBool(g.dashed)) err(w, 'dashed phải là true/false');
  });
  const nodes = Array.isArray(s.nodes) ? s.nodes : [];
  if (nodes.length < 3) err(where, 'sodo cần ≥ 3 ô (nodes)');
  nodes.forEach((n, i) => {
    const w = where + '/ô ' + (i + 1);
    if (!rectOk(n)) return err(w, 'ô cần x, y, w, h nằm trong sơ đồ');
    if (!nonEmpty(n.title)) err(w, 'ô cần title');
    if (n.lines !== undefined && !(Array.isArray(n.lines) && n.lines.length <= 5 && n.lines.every(nonEmpty))) err(w, 'lines phải là mảng ≤ 5 dòng chữ');
    if (n.tone !== undefined && !SODO_NODE_TONES.includes(n.tone)) err(w, 'tone ô phải là ' + SODO_NODE_TONES.join('/'));
    if (!optBool(n.mine) || !optBool(n.dashed)) err(w, 'mine/dashed phải là true/false');
  });
  const edges = Array.isArray(s.edges) ? s.edges : [];
  if (edges.length < 2) err(where, 'sodo cần ≥ 2 mũi tên (edges)');
  edges.forEach((ed, i) => {
    const w = where + '/mũi tên ' + (i + 1);
    if (!ed || !Array.isArray(ed.pts) || ed.pts.length < 2 || !ed.pts.every(p => Array.isArray(p) && p.length === 2 && inX(p[0]) && inY(p[1]))) return err(w, 'pts cần ≥ 2 điểm [x, y] nằm trong sơ đồ');
    if (ed.arrow !== undefined && !SODO_ARROWS.includes(ed.arrow)) err(w, 'arrow phải là ' + SODO_ARROWS.join('/'));
    if (!optBool(ed.dashed)) err(w, 'dashed phải là true/false');
  });
  if (s.texts !== undefined && !Array.isArray(s.texts)) err(where, 'texts phải là mảng');
  (Array.isArray(s.texts) ? s.texts : []).forEach((t, i) => {
    const w = where + '/nhãn ' + (i + 1);
    if (!t || !inX(t.x) || !inY(t.y) || !nonEmpty(t.t)) return err(w, 'nhãn cần x, y trong sơ đồ và t');
    if (t.anchor !== undefined && !SODO_ANCHORS.includes(t.anchor)) err(w, 'anchor phải là ' + SODO_ANCHORS.join('/'));
    if (!optBool(t.bold)) err(w, 'bold phải là true/false');
  });
  // Ô nào cũng phải có ít nhất một mũi tên đi vào hoặc đi ra (người học từng chê sơ đồ có ô "đứng không").
  const ends = [];
  edges.forEach(ed => { if (ed && Array.isArray(ed.pts) && ed.pts.length >= 2) ends.push(ed.pts[0], ed.pts[ed.pts.length - 1]); });
  const touches = (n, p) => Array.isArray(p) && p[0] >= n.x - SODO_TOUCH && p[0] <= n.x + n.w + SODO_TOUCH && p[1] >= n.y - SODO_TOUCH && p[1] <= n.y + n.h + SODO_TOUCH;
  nodes.forEach((n, i) => {
    if (rectOk(n) && !ends.some(p => touches(n, p))) err(where + '/ô ' + (i + 1), 'ô "' + n.title + '" chưa có mũi tên nào chạm vào');
  });
  // Sơ đồ bấm được (8/12): ô có id thì bấm vào mở giải thích (chip, what, here, link) và câu hỏi (cards) của ô.
  // Một sơ đồ hoặc mọi ô có id, hoặc không ô nào có (bài chưa làm phần bấm được vẫn hợp lệ).
  const withId = nodes.filter(n => n && n.id !== undefined);
  if (withId.length && withId.length !== nodes.length) err(where, 'ô có id thì mọi ô của sơ đồ đều phải có id (' + withId.length + '/' + nodes.length + ' ô có)');
  const nodeIds = new Set();
  withId.forEach(n => {
    const w = where + '/ô "' + (n.title || '?') + '"';
    if (!SODO_ID_RE.test(String(n.id))) return err(w, 'id ô phải là chữ thường, số và "-" (≤ 31 ký tự)');
    if (nodeIds.has(n.id)) err(w, 'id ô bị trùng: ' + n.id);
    nodeIds.add(n.id);
    if (!nonEmpty(n.chip) || n.chip.length > 40) err(w, 'ô bấm được cần chip (nhãn ngắn ≤ 40 ký tự)');
    ['what', 'here', 'link'].forEach(k => { if (!nonEmpty(n[k])) err(w, 'ô bấm được cần ' + k); });
    if (!Array.isArray(n.cards) || !n.cards.length || !n.cards.every(nonEmpty)) err(w, 'ô bấm được cần ít nhất 1 câu hỏi (cards)');
    else if (new Set(n.cards).size !== n.cards.length) err(w, 'cards của ô bị trùng');
  });
  if (!withId.length) nodes.forEach(n => {
    if (n && ['chip', 'what', 'here', 'link', 'cards'].some(k => n[k] !== undefined)) err(where + '/ô "' + (n.title || '?') + '"', 'ô có chip/what/here/link/cards thì cần id');
  });
  const edgeIds = new Set();
  edges.forEach((ed, i) => {
    if (!ed || ed.id === undefined) return;
    if (!SODO_ID_RE.test(String(ed.id))) err(where + '/mũi tên ' + (i + 1), 'id mũi tên phải là chữ thường, số và "-"');
    else if (edgeIds.has(ed.id)) err(where + '/mũi tên ' + (i + 1), 'id mũi tên bị trùng: ' + ed.id);
    edgeIds.add(ed.id);
  });
  if (!optStr(s.md)) err(where, 'md phải là chữ');
}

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
    case 'sodo':
      validateSodo(s, where, err);
      break;
    case 'flow':
      if (!Array.isArray(s.nodes) || s.nodes.length < 2) { err(where, 'flow cần ≥ 2 bước (nodes)'); break; }
      s.nodes.forEach((n, i) => {
        if (!n || !nonEmpty(n.h) || !nonEmpty(n.md)) err(where + '/bước ' + (i + 1), 'bước cần h và md');
        else if (!optStr(n.who)) err(where + '/bước ' + (i + 1), 'who phải là chữ');
        // at: bước này làm sáng ô/mũi tên nào trên sơ đồ của bài (kiểm id ở validateLesson)
        if (n && n.at !== undefined) {
          const at = n.at;
          const ids = v => v === undefined || (Array.isArray(v) && v.every(nonEmpty));
          if (!at || typeof at !== 'object' || !ids(at.nodes) || !ids(at.edges) || !((at.nodes || []).length + (at.edges || []).length)) err(where + '/bước ' + (i + 1), 'at cần nodes/edges là mảng id (ít nhất 1 id)');
        }
      });
      if (s.card !== undefined && !nonEmpty(s.card)) err(where, 'card của luồng phải là id thẻ');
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
  const isCvTech = CV_TECH_PARTS.includes(l.part);
  const isCv = isProject || isCvTech;
  if (isProject !== String(l.id || '').startsWith(PROJECT_PREFIX)) err(where, 'bài Phần 6 (part ' + PROJECT_PART + ') phải có id bắt đầu bằng "' + PROJECT_PREFIX + '", và chỉ bài Phần 6 mới dùng tiền tố này');
  if (isCvTech !== String(l.id || '').startsWith(CV_TECH_PREFIX)) err(where, 'bài Phần 7–8 (part ' + CV_TECH_PARTS.join('/') + ') phải có id bắt đầu bằng "' + CV_TECH_PREFIX + '", và chỉ bài Phần 7–8 mới dùng tiền tố này');
  if (isProject) {
    if (!(l.sections || []).some(s => s && s.type === 'sodo')) err(where, 'bài dự án cần ít nhất một sơ đồ kiến trúc (sodo)');
  } else if (isCvTech) {
    if (!(l.sections || []).some(s => s && (s.type === 'example' || s.type === 'compare' || s.type === 'cmd' || s.type === 'sodo' || s.type === 'diagram'))) err(where, 'bài công nghệ CV cần ít nhất một ví dụ code hoặc sơ đồ');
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
    else if (c.track !== (isCv ? 'cv' : 'cpp')) err(where, 'thẻ ' + id + ' không thuộc track ' + (isCv ? 'cv' : 'cpp'));
  });
  if (new Set(l.cards || []).size !== (l.cards || []).length) err(where, 'cards bị trùng');
  // Sơ đồ bấm được: câu hỏi của ô / của luồng phải là câu của bài; at của luồng trỏ đúng ô, mũi tên của sơ đồ
  const lessonCards = new Set(Array.isArray(l.cards) ? l.cards : []);
  const sodos = (l.sections || []).filter(s => s && s.type === 'sodo');
  const nodeIds = new Set(), edgeIds = new Set();
  sodos.forEach(s => {
    (Array.isArray(s.nodes) ? s.nodes : []).forEach(n => {
      if (!n || n.id === undefined) return;
      nodeIds.add(n.id);
      (Array.isArray(n.cards) ? n.cards : []).forEach(id => { if (!lessonCards.has(id)) err(where, 'ô "' + n.title + '" có câu ' + id + ' không nằm trong cards của bài'); });
    });
    (Array.isArray(s.edges) ? s.edges : []).forEach(ed => { if (ed && ed.id !== undefined) edgeIds.add(ed.id); });
  });
  (l.sections || []).filter(s => s && s.type === 'flow').forEach(s => {
    const w = where + '/luồng "' + (s.title || '?') + '"';
    if (s.card !== undefined && !lessonCards.has(s.card)) err(w, 'card ' + s.card + ' không nằm trong cards của bài');
    (Array.isArray(s.nodes) ? s.nodes : []).forEach((n, i) => {
      if (!n || !n.at || typeof n.at !== 'object') return;
      if (!nodeIds.size) return err(w, 'bước có at nhưng sơ đồ của bài chưa có id ô');
      (Array.isArray(n.at.nodes) ? n.at.nodes : []).forEach(id => { if (!nodeIds.has(id)) err(w + '/bước ' + (i + 1), 'at trỏ tới ô lạ: ' + id); });
      (Array.isArray(n.at.edges) ? n.at.edges : []).forEach(id => { if (!edgeIds.has(id)) err(w + '/bước ' + (i + 1), 'at trỏ tới mũi tên lạ: ' + id); });
    });
  });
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

module.exports = { SECTION_TYPES, PROJECT_PART, PROJECT_PREFIX, CV_TECH_PARTS, CV_TECH_PREFIX, validateSection, validateLesson, validateAll, buildIndex };
