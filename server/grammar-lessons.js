'use strict';
// Bài học ngữ pháp tự soạn: data/grammar/bai-hoc/<nhóm>.json = { lessons: [...] }.
// Module thuần (không đọc đĩa): kiểm một bài và dựng mục lục. scripts/build-bai-ngu-phap.js và scripts/check-content.js dùng chung.
const Core = require('../js/core.js');

const BLOCKS = ['p', 'ex', 'list', 'table', 'wrong', 'read', 'say'];   // read = đoạn đọc, say = câu nghe bằng giọng máy (chữ ẩn, bấm mới hiện)
const SKILLS = ['writing', 'speaking', 'reading', 'listening', 'phat-am', 'tu-vung'];
const TYPES = ['mcq', 'gap', 'fix'];
const str = x => typeof x === 'string' && x.trim() !== '';
const strs = xs => Array.isArray(xs) && xs.length > 0 && xs.every(str);
const BLANK = /_{3,}/g;

function textProblems(s, where) {
  const out = [];
  if (/<[a-z/][^>]*>/i.test(s)) out.push(where + ': không dùng thẻ HTML, chữ đậm viết **như vầy**');
  if (((s.match(/\*\*/g) || []).length) % 2) out.push(where + ': dấu ** bị lẻ');
  return out;
}

// Mọi chuỗi sẽ hiện ra màn hình, kèm vị trí
function lessonTexts(l) {
  const out = [[l.title, 'title'], [l.lead, 'lead']];
  (l.sections || []).forEach((s, i) => {
    const at = 'mục ' + (i + 1);
    out.push([s && s.h, at]);
    ((s && s.blocks) || []).forEach((b, j) => {
      const w = at + ', khối ' + (j + 1);
      if (!b) return;
      if (b.p) out.push([b.p, w]);
      (b.list || []).concat(b.read || []).forEach(x => out.push([x, w]));
      (b.say || []).forEach(x => out.push([x && x.en, w], [x && x.vi, w]));
      (b.ex || []).forEach(x => out.push([x && x.en, w], [x && x.vi, w]));
      (b.wrong || []).forEach(x => out.push([x && x.wrong, w], [x && x.right, w], [x && x.why, w]));
      if (b.table) (b.table.head || []).concat(...(b.table.rows || [])).forEach(x => out.push([x, w]));
    });
  });
  (l.practice || []).forEach((q, i) => { if (q) out.push([q.q, 'câu ' + (i + 1)], [q.why, 'câu ' + (i + 1)], [q.text, 'câu ' + (i + 1)], [q.say, 'câu ' + (i + 1)]); });
  return out.filter(x => typeof x[0] === 'string');
}

function blockProblems(b, w) {
  if (!b || typeof b !== 'object') return [w + ': không phải khối'];
  const kinds = Object.keys(b);
  if (kinds.length !== 1 || !BLOCKS.includes(kinds[0])) return [w + ': mỗi khối đúng một kiểu trong ' + BLOCKS.join(', ') + ' (đang có ' + kinds.join(', ') + ')'];
  if (kinds[0] === 'p') return str(b.p) ? [] : [w + ': đoạn trống'];
  if (kinds[0] === 'read') return strs(b.read) ? [] : [w + ': read phải là mảng đoạn văn'];
  if (kinds[0] === 'say') return Array.isArray(b.say) && b.say.length && b.say.every(x => x && str(x.en) && !/\*\*/.test(x.en) && (x.vi === undefined || str(x.vi))) ? [] : [w + ': say phải có en (không có **) và vi nếu cần'];
  if (kinds[0] === 'list') return strs(b.list) ? [] : [w + ': list phải là mảng chuỗi'];
  if (kinds[0] === 'ex') return Array.isArray(b.ex) && b.ex.length && b.ex.every(x => x && str(x.en) && (x.vi === undefined || str(x.vi))) ? [] : [w + ': ex phải có en (và vi nếu cần)'];
  if (kinds[0] === 'wrong') return Array.isArray(b.wrong) && b.wrong.length && b.wrong.every(x => x && str(x.wrong) && str(x.right) && str(x.why)) ? [] : [w + ': wrong phải có wrong, right, why'];
  const t = b.table;
  if (!t || !strs(t.head) || !Array.isArray(t.rows) || !t.rows.length) return [w + ': bảng phải có head và rows'];
  return t.rows.every(r => Array.isArray(r) && r.length === t.head.length && r.every(c => typeof c === 'string')) ? [] : [w + ': có hàng khác số cột của đầu bảng'];
}

function questionProblems(q, i) {
  const w = 'câu ' + (i + 1);
  if (!q || !TYPES.includes(q.type)) return [w + ': type phải là ' + TYPES.join(', ')];
  const out = [];
  if (!str(q.q)) return [w + ': thiếu q'];
  if (!str(q.why)) out.push(w + ': thiếu why');
  ['text', 'say'].filter(k => q[k] !== undefined && (!str(q[k]) || /\*\*/.test(q[k]))).forEach(k => out.push(w + ': ' + k + ' phải là chuỗi, không có **'));
  if ([q.q].concat(q.options || []).some(x => /\*\*/.test(String(x)))) out.push(w + ': câu hỏi và lựa chọn hiện chữ thường, không dùng **, cần nhấn thì để trong “”');
  if (!strs(q.answer)) return out.concat(w + ': answer phải là mảng chuỗi');
  const blanks = (q.q.match(BLANK) || []).length;
  if (q.type === 'mcq') {
    if (!strs(q.options) || q.options.length < 2) return out.concat(w + ': mcq cần ít nhất 2 options');
    if (new Set(q.options.map(x => x.trim())).size !== q.options.length) out.push(w + ': options bị trùng');
    if (q.answer.length !== 1 || !q.options.includes(q.answer[0])) out.push(w + ': mcq cần đúng một answer, chép y một option');
    if (blanks > 1) out.push(w + ': mcq chỉ được một chỗ trống');
  } else {
    if (q.options) out.push(w + ': chỉ mcq mới có options');
    if (q.type === 'gap' && blanks !== 1) out.push(w + ': gap cần đúng một chỗ trống ___');
    if (q.type === 'fix' && blanks) out.push(w + ': fix là câu sai trọn vẹn, không có chỗ trống');
    if (q.type === 'fix' && Core.grammarLessonOk(q, q.q)) out.push(w + ': đáp án trùng câu sai (web bỏ qua hoa thường, dấu cuối câu và dạng rút gọn khi so)');
    if (q.answer.some(a => /\*\*|___/.test(a))) out.push(w + ': answer không chứa ** hay ___');
  }
  return out;
}

// Nhãn độ khó: { cefr, band?, why }. A1, A2 không quy ra band vì ielts.org chỉ quy đổi từ B1. Bài chưa có căn cứ thì bỏ trống cả level.
function levelProblems(lv) {
  if (lv === undefined || lv === null) return [];
  if (typeof lv !== 'object' || Array.isArray(lv)) return ['level phải là { cefr, band, why }'];
  const out = [];
  if (!str(lv.why)) out.push('level: thiếu why (căn cứ xếp cấp)');
  if (['A1', 'A2'].includes(lv.cefr)) { if (lv.band !== undefined) out.push('level: ' + lv.cefr + ' không ghi band'); }
  else if (!Core.lessonLevel(lv)) out.push('level: cấp hoặc band sai khoảng (' + JSON.stringify([lv.cefr, lv.band]) + ')');
  return out;
}

// Trả danh sách lỗi (rỗng là đạt). topicIds: Set id trong topics.json.
function lessonProblems(l, topicIds) {
  if (!l || typeof l !== 'object') return ['không phải một bài học'];
  const out = bodyProblems(l);
  if (!strs(l.topics)) out.push('thiếu topics');
  else l.topics.filter(t => topicIds && !topicIds.has(t)).forEach(t => out.push('topics: không có chủ điểm "' + t + '"'));
  return out;
}

// Bài kỹ năng (data/ielts/bai-hoc): cùng khuôn với bài ngữ pháp, thay topics bằng skill, bắt buộc có nhãn độ khó hoặc ghi rõ vì sao chưa có.
function skillLessonProblems(l) {
  if (!l || typeof l !== 'object') return ['không phải một bài học'];
  const out = bodyProblems(l);
  if (!SKILLS.includes(l.skill)) out.push('skill phải là ' + SKILLS.join(', '));
  if (!l.level && !str(l.noLevel)) out.push('thiếu level, hoặc noLevel ghi lý do chưa có căn cứ');
  if (l.go !== undefined && !(l.go && str(l.go.label) && /^#\//.test(l.go.href))) out.push('go phải là { label, href } với href bắt đầu bằng #/');
  // Luyện Viết, Nói lấy đề trong sách trước; thiếu nguon=sach thì trang gọi AI soạn ngay
  else if (l.go && /^#\/ielts\/(speaking|writing)\/lam\?/.test(l.go.href) && !/[?&]nguon=sach(&|$)/.test(l.go.href)) out.push('go sang luyện Viết, Nói phải có nguon=sach để lấy đề sách trước');
  return out;
}

function bodyProblems(l) {
  const out = [];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(l.id || ''))) out.push('id chỉ gồm chữ thường, số, gạch nối');
  if (!str(l.title)) out.push('thiếu title');
  if (!str(l.lead)) out.push('thiếu lead');
  if (!Array.isArray(l.sections) || !l.sections.length) out.push('thiếu sections');
  else l.sections.forEach((s, i) => {
    if (!s || !str(s.h)) out.push('mục ' + (i + 1) + ': thiếu h');
    if (!s || !Array.isArray(s.blocks) || !s.blocks.length) out.push('mục ' + (i + 1) + ': thiếu blocks');
    else s.blocks.forEach((b, j) => out.push(...blockProblems(b, 'mục ' + (i + 1) + ', khối ' + (j + 1))));
  });
  if (!Array.isArray(l.practice) || l.practice.length < 6) out.push('practice cần ít nhất 6 câu');
  else {
    l.practice.forEach((q, i) => out.push(...questionProblems(q, i)));
    const qs = l.practice.map(q => q ? [q.q, q.text, q.say].join('|').trim() : '');
    if (new Set(qs).size !== qs.length) out.push('practice có câu trùng nhau');
  }
  out.push(...levelProblems(l.level));
  lessonTexts(l).forEach(([s, w]) => out.push(...textProblems(s, w)));
  return out;
}

// files: [{ file, lessons }]. Một chủ điểm chỉ thuộc một bài.
function buildIndex(files) {
  const problems = [], lessons = [], topics = {}, seen = {};
  (files || []).forEach(({ file, lessons: ls }) => (Array.isArray(ls) ? ls : []).forEach(l => {
    if (!l || !l.id) return;
    if (seen[l.id]) problems.push('trùng mã bài "' + l.id + '" ở ' + seen[l.id] + ' và ' + file);
    seen[l.id] = file;
    lessons.push(Object.assign({ id: l.id, file, title: l.title, n: (l.practice || []).length, min: lessonMinutes(l) }, l.level ? { level: l.level } : {}));
    (l.topics || []).forEach(t => {
      if (topics[t]) problems.push('chủ điểm "' + t + '" nằm ở hai bài: ' + topics[t] + ' và ' + l.id);
      else topics[t] = l.id;
    });
  }));
  return { index: { lessons, topics }, problems };
}

// Số phút ước tính: đọc 130 chữ mỗi phút, mỗi câu bài tập 40 giây
function lessonMinutes(l) {
  const words = (l.sections || []).reduce((n, s) => n + lessonTexts({ sections: [s] }).reduce((m, x) => m + x[0].split(/\s+/).length, 0), 0);
  return Math.max(5, Math.round(words / 130 + (l.practice || []).length * 2 / 3));
}

// Mục lục bài kỹ năng, giữ thứ tự trong file (dễ trước, khó sau do người soạn xếp)
function buildSkillIndex(files) {
  const problems = [], lessons = [], seen = {};
  (files || []).forEach(({ file, lessons: ls }) => (Array.isArray(ls) ? ls : []).forEach(l => {
    if (!l || !l.id) return;
    if (seen[l.id]) problems.push('trùng mã bài "' + l.id + '" ở ' + seen[l.id] + ' và ' + file);
    seen[l.id] = file;
    lessons.push(Object.assign({ id: l.id, file, skill: l.skill, title: l.title, n: (l.practice || []).length, min: lessonMinutes(l) }, l.level ? { level: l.level } : {}));
  }));
  return { index: { lessons }, problems };
}

module.exports = { lessonProblems, skillLessonProblems, levelProblems, lessonMinutes, buildIndex, buildSkillIndex, SKILLS, BLOCKS, TYPES };
