'use strict';
// Dựng mục lục đề tự soạn: data/ielts/tu-soan/muc-luc.json (web đọc mục lục trước, mở bài nào mới tải đề đó)
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'data', 'ielts', 'tu-soan');
// Chỉ đề Nghe/Đọc (có parts); viet-noi.json là đề Viết/Nói, web đọc thẳng file đó
const tests = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'muc-luc.json').sort()
  .map(f => ({ f, t: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }))
  .filter(x => Array.isArray(x.t.parts) && (x.t.skill === 'listening' || x.t.skill === 'reading'))
  .map(({ f, t }) => {
  return {
    id: t.id, file: f, skill: t.skill, name: t.name, note: t.note || '',
    parts: t.parts.map(p => ({
      id: p.id, part: p.part, title: p.title, topic: p.topic || '', types: [...new Set(p.groups.map(g => g.type))],
      from: p.groups[0].from, to: p.groups[p.groups.length - 1].to,
      words: (p.lines ? p.lines.map(l => l[1]) : p.paras.flatMap(x => x.s)).join(' ').split(/\s+/).length,
    })),
  };
});
fs.writeFileSync(path.join(dir, 'muc-luc.json'), JSON.stringify({ tests }, null, 1) + '\n');
console.log('Mục lục: ' + tests.length + ' đề, ' + tests.reduce((a, t) => a + t.parts.length, 0) + ' bài');
