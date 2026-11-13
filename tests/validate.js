// Kiểm tra dữ liệu câu hỏi. Chạy: node tests/validate.js
const path = require('path');
global.window = {};
const files = ['overview', 'notes', 'mcq-a', 'mcq-b', 'mcq-c', 'mcq-d', 'essays'];
files.forEach(f => require(path.join(__dirname, '..', 'data', f + '.js')));
const Core = require('../js/core.js');
const QB = window.QB;

const errors = [];
const err = m => errors.push(m);
const ids = new Set();

QB.mcq.forEach(q => {
  if (ids.has(q.id)) err(`Trùng id ${q.id}`);
  ids.add(q.id);
  if (!['A', 'B', 'C', 'D'].includes(q.module)) err(`${q.id}: module sai`);
  if (!q.topic) err(`${q.id}: thiếu topic`);
  if (![1, 2, 3].includes(q.level)) err(`${q.id}: level sai`);
  if (!q.q || !q.explain) err(`${q.id}: thiếu đề hoặc giải thích`);
  if (q.type === 'mcq') {
    if (!Array.isArray(q.options) || q.options.length < 2) err(`${q.id}: options sai`);
    else {
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) err(`${q.id}: answer ngoài phạm vi`);
      if (new Set(q.options).size !== q.options.length) err(`${q.id}: phương án trùng nhau`);
      if (!Core.gradeObjective(q, q.answer)) err(`${q.id}: tự chấm đáp án sai`);
    }
  } else if (q.type === 'numeric') {
    if (typeof q.answer !== 'number' || Number.isNaN(q.answer)) err(`${q.id}: answer không phải số`);
    if (!q.answerText) err(`${q.id}: thiếu answerText`);
    if (!Core.gradeObjective(q, String(q.answer))) err(`${q.id}: tự chấm đáp số sai`);
  } else err(`${q.id}: type lạ ${q.type}`);
});

QB.essays.forEach(e => {
  if (ids.has(e.id)) err(`Trùng id ${e.id}`);
  ids.add(e.id);
  if (!['code', 'essay'].includes(e.type)) err(`${e.id}: type sai`);
  const sum = e.rubric.reduce((s, r) => s + r.p, 0);
  if (sum !== e.points) err(`${e.id}: rubric cộng ${sum} ≠ ${e.points}`);
  if (!e.model || !e.q || !e.title) err(`${e.id}: thiếu nội dung`);
});

const count = {};
QB.mcq.forEach(q => { count[q.module] = (count[q.module] || 0) + 1; });
['A', 'B', 'C', 'D'].forEach(m => { if ((count[m] || 0) < Core.PER_MODULE) err(`Module ${m} có ít hơn ${Core.PER_MODULE} câu`); });
if (!QB.essays.some(e => e.type === 'code')) err('Không có bài code');
if (!QB.essays.some(e => e.type === 'essay')) err('Không có bài tự luận');

// Các mốc thi
(QB.examDates || []).forEach(d => { if (Number.isNaN(new Date(d.date).getTime())) err(`Ngày thi sai: ${d.date}`); });

// Đề thi thử dựng được
const mock = Core.buildMock(QB.mcq, QB.essays, 123);
if (mock.objective.length !== 40 || mock.written.length !== 2) err('Đề thi thử không đủ 40 + 2 câu');

// Mọi đoạn markdown render không lỗi
[QB.overview, ...Object.values(QB.notes), ...QB.mcq.flatMap(q => [q.q, q.explain, ...(q.options || [])]),
  ...QB.essays.flatMap(e => [e.q, e.model, ...e.rubric.map(r => r.c)])].forEach((t, i) => {
  try { Core.md(t); } catch (ex) { err(`Render markdown lỗi ở mục ${i}: ${ex.message}`); }
});

const types = QB.mcq.reduce((a, q) => (a[q.type] = (a[q.type] || 0) + 1, a), {});
console.log(`Trắc nghiệm: ${QB.mcq.length} câu`, count, types);
console.log(`Tự luận/code: ${QB.essays.length} bài (code: ${QB.essays.filter(e => e.type === 'code').length}, tình huống: ${QB.essays.filter(e => e.type === 'essay').length})`);
if (errors.length) { console.error('\nLỖI:\n- ' + errors.join('\n- ')); process.exit(1); }
console.log('✓ Dữ liệu hợp lệ');
