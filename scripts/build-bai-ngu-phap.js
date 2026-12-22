'use strict';
// Dựng mục lục bài học ngữ pháp: data/grammar/bai-hoc/muc-luc.json (web đọc mục lục trước, mở chủ điểm nào mới tải file nhóm đó).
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
const missing = topics.filter(t => !r.index.topics[t.id]);
if (bad) { console.log('Có ' + bad + ' lỗi, chưa ghi mục lục.'); process.exit(1); }
fs.writeFileSync(path.join(dir, 'muc-luc.json'), JSON.stringify(r.index, null, 1) + '\n');
console.log('✓ Mục lục: ' + r.index.lessons.length + ' bài, ' + (topics.length - missing.length) + '/' + topics.length + ' chủ điểm có bài.');
if (missing.length) {
  const by = {};
  missing.forEach(t => (by[t.group] = by[t.group] || []).push(t.id));
  Object.keys(by).forEach(g => console.log('  chưa có · ' + g + ' (' + by[g].length + '): ' + by[g].join(', ')));
}
