// node tests/grammar.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const G = require('../scripts/build-grammar.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('parseCsv: ngoặc kép, dấu phẩy trong ô, thoát ngoặc kép, xuống dòng trong ô', () => {
  const raw = '\uFEFF"Cột 1, có phẩy","Cột ""hai""","Dòng 1\nDòng 2",thường\r\n"A","B, C","D","100%"\n\n';
  const rows = G.parseCsv(raw);
  assert.strictEqual(rows.length, 2);
  assert.deepStrictEqual(rows[0], ['Cột 1, có phẩy', 'Cột "hai"', 'Dòng 1\nDòng 2', 'thường']);
  assert.deepStrictEqual(rows[1], ['A', 'B, C', 'D', '100%']);
});

t('parseCsv: ô trống và dòng chỉ có dấu phẩy bị bỏ qua', () => {
  const raw = '"H1","H2"\n"a",""\n"",""\n';
  const rows = G.parseCsv(raw);
  assert.strictEqual(rows.length, 2);
  assert.deepStrictEqual(rows[1], ['a', '']);
});

t('slugify và parseLevel', () => {
  assert.strictEqual(G.slugify('Đảo ngữ với "Not only... but also"'), 'dao-ngu-voi-not-only-but-also');
  assert.strictEqual(G.slugify('Câu điều kiện Loại 2 (Second Conditional)'), 'cau-dieu-kien-loai-2-second-conditional');
  assert.strictEqual(G.parseLevel('50%'), 50);
  assert.strictEqual(G.parseLevel('100%'), 100);
  assert.strictEqual(G.parseLevel('0%'), 0);
  assert.strictEqual(G.parseLevel(''), null);
  assert.strictEqual(G.parseLevel(null), null);
  assert.strictEqual(G.parseLevel('150%'), 100);
});

t('classifyGroup: đúng nhóm cho các chủ điểm dễ nhầm', () => {
  assert.strictEqual(G.classifyGroup('Inversion (Đảo ngữ)'), 'Đảo ngữ / nhấn mạnh');
  assert.strictEqual(G.classifyGroup('Đảo ngữ câu điều kiện (Conditional Inversion)'), 'Điều kiện');
  assert.strictEqual(G.classifyGroup('Lỗi hòa hợp Chủ - Vị & Giới từ thông dụng'), 'Lỗi thường gặp');
  assert.strictEqual(G.classifyGroup('Hòa hợp Chủ - Vị: Either/Or & Neither/Nor'), 'Hòa hợp chủ vị');
  assert.strictEqual(G.classifyGroup('Quy tắc thì trong mệnh đề thời gian tương lai'), 'Thì');
  assert.strictEqual(G.classifyGroup('Mệnh đề phân từ rút gọn (Participle Clauses)'), 'Mệnh đề');
  assert.strictEqual(G.classifyGroup("Phân biệt 'Whether' và 'If'"), 'Mệnh đề');
  assert.strictEqual(G.classifyGroup('Phân biệt By vs Until (Thời hạn)'), 'Phân biệt từ');
  assert.strictEqual(G.classifyGroup('Cấu trúc sai khiến bị động (Causative Passive)'), 'To V / V-ing');
  assert.strictEqual(G.classifyGroup('Câu bị động cơ bản (Passive Voice)'), 'Bị động');
  assert.strictEqual(G.classifyGroup('Quá khứ đơn (Past Simple)'), 'Thì');
  assert.strictEqual(G.classifyGroup('Động từ đổi nghĩa: Remember & Forget'), 'To V / V-ing');
});

t('buildFromCsv: tạo đủ 121 chủ điểm sheet + 12 bổ sung, id duy nhất, nhóm hợp lệ', () => {
  const csvPath = path.join(__dirname, '..', 'data', 'user', 'import', 'grammar.csv');
  const csv = fs.readFileSync(csvPath, 'utf8');
  const res = G.buildFromCsv(csv, true);
  const sheet = res.topics.filter(x => x.source === 'sheet');
  const extra = res.topics.filter(x => x.source === 'bo-sung');
  assert.strictEqual(sheet.length, 121);
  assert.strictEqual(extra.length, 12);
  const ids = new Set(res.topics.map(x => x.id));
  assert.strictEqual(ids.size, res.topics.length);
  const groupSet = new Set(res.groups);
  res.topics.forEach(item => {
    assert.ok(groupSet.has(item.group), 'nhóm lạ: ' + item.group);
    assert.ok(item.title && item.rule && item.example && item.note, 'thiếu trường ở ' + item.id);
    assert.ok(item.level === null || (Number.isInteger(item.level) && item.level >= 0 && item.level <= 100));
  });
  // Kiểm các mức % thật trong sheet
  assert.strictEqual(sheet[0].level, 50);
  assert.strictEqual(sheet[2].level, 100);
  assert.strictEqual(sheet[12].level, null);
});

t('data/grammar/topics.json khớp với buildFromCsv(grammar.csv)', () => {
  const root = path.join(__dirname, '..');
  const csv = fs.readFileSync(path.join(root, 'data', 'user', 'import', 'grammar.csv'), 'utf8');
  const expected = G.buildFromCsv(csv, true);
  const actual = JSON.parse(fs.readFileSync(path.join(root, 'data', 'grammar', 'topics.json'), 'utf8'));
  assert.deepStrictEqual(actual, expected);
});

t('Đợt J — buildFromCsv giữ nguyên chủ điểm có trường edited và cập nhật các chủ điểm còn lại', () => {
  const csv = [
    '"STT","Chủ điểm","Công thức","Ví dụ","Lưu ý","Mức"',
    '"1","Inversion (Đảo ngữ)","Rule mới từ CSV","Example mới","Note mới","80%"',
    '"2","Quá khứ đơn (Past Simple)","S + V2/ed (CSV)","I worked yesterday.","Đã kết thúc.","100%"',
  ].join('\n') + '\n';
  const prev = {
    groups: G.GROUPS.slice(),
    topics: [
      {
        id: 'inversion-dao-ngu',
        group: 'Đảo ngữ / nhấn mạnh',
        title: 'Inversion (đã sửa tay trong web)',
        rule: 'Rule đã sửa trong web',
        example: 'Not only did we finish on time, but we also cut costs.',
        note: 'Giữ lại khi rebuild.',
        level: 50,
        source: 'sheet',
        edited: '2026-11-28',
      },
      {
        id: 'qua-khu-don-past-simple',
        group: 'Thì',
        title: 'Quá khứ đơn cũ',
        rule: 'Rule cũ',
        example: 'Old.',
        note: 'Chưa từng sửa trong web.',
        level: 0,
        source: 'sheet',
      },
    ],
  };
  const out = G.buildFromCsv(csv, false, prev);
  assert.strictEqual(out.topics.length, 2);
  const t1 = out.topics.find(x => x.id === 'inversion-dao-ngu');
  const t2 = out.topics.find(x => x.id === 'qua-khu-don-past-simple');
  assert.strictEqual(t1.edited, '2026-11-28');
  assert.strictEqual(t1.rule, 'Rule đã sửa trong web');
  assert.strictEqual(t2.rule, 'S + V2/ed (CSV)');
  assert.strictEqual(t2.edited, undefined);
});

console.log(pass + ' test ngữ pháp đạt');
