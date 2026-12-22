'use strict';
// Dựng mục lục bài học ngữ pháp (data/grammar/bai-hoc/muc-luc.json) và bài kỹ năng IELTS (data/ielts/bai-hoc/muc-luc.json).
// Web đọc mục lục trước, mở bài nào mới tải file chứa bài đó.
//   node scripts/build-bai-ngu-phap.js           dựng mục lục, báo lỗi định dạng và chủ điểm chưa có bài
const fs = require('fs');
const path = require('path');
const GL = require('../server/grammar-lessons.js');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'data', 'grammar', 'bai-hoc');
const topics = JSON.parse(fs.readFileSync(path.join(root, 'data', 'grammar', 'topics.json'), 'utf8')).topics;
const ids = new Set(topics.map(t => t.id));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'muc-luc.json').sort()
  .map(file => ({ file, lessons: JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).lessons }));
let bad = 0;
files.forEach(({ file, lessons }) => (lessons || []).forEach(l => GL.lessonProblems(l, ids).forEach(p => { bad++; console.log('✗ ' + file + ' · ' + (l && l.id) + ' · ' + p); })));
const r = GL.buildIndex(files);
r.problems.forEach(p => { bad++; console.log('✗ ' + p); });
// Bài kỹ năng IELTS: thứ tự file theo SKILLS, thứ tự bài giữ như trong file
const sdir = path.join(root, 'data', 'ielts', 'bai-hoc');
const sfiles = GL.SKILLS.map(s => s + '.json').filter(f => fs.existsSync(path.join(sdir, f)))
  .map(file => ({ file, lessons: JSON.parse(fs.readFileSync(path.join(sdir, file), 'utf8')).lessons }));
sfiles.forEach(({ file, lessons }) => (lessons || []).forEach(l => GL.skillLessonProblems(l).forEach(p => { bad++; console.log('✗ ' + file + ' · ' + (l && l.id) + ' · ' + p); })));
const sr = GL.buildSkillIndex(sfiles);
sr.problems.forEach(p => { bad++; console.log('✗ ' + p); });
const missing = topics.filter(t => !r.index.topics[t.id]);
if (bad) { console.log('Có ' + bad + ' lỗi, chưa ghi mục lục.'); process.exit(1); }
fs.writeFileSync(path.join(dir, 'muc-luc.json'), JSON.stringify(r.index, null, 1) + '\n');
console.log('✓ Mục lục: ' + r.index.lessons.length + ' bài, ' + (topics.length - missing.length) + '/' + topics.length + ' chủ điểm có bài.');
if (sfiles.length) {
  fs.writeFileSync(path.join(sdir, 'muc-luc.json'), JSON.stringify(sr.index, null, 1) + '\n');
  console.log('✓ Bài kỹ năng IELTS: ' + sr.index.lessons.length + ' bài, ' + sr.index.lessons.reduce((n, l) => n + l.n, 0) + ' câu (' + GL.SKILLS.map(s => s + ' ' + sr.index.lessons.filter(l => l.skill === s).length).join(', ') + ').');
}
if (missing.length) {
  const by = {};
  missing.forEach(t => (by[t.group] = by[t.group] || []).push(t.id));
  Object.keys(by).forEach(g => console.log('  chưa có · ' + g + ' (' + by[g].length + '): ' + by[g].join(', ')));
}
