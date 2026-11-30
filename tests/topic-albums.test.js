// node tests/topic-albums.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const TA = require('../server/topic-albums.js');
const WL = require('../server/wordlists.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const CSV = [
  'headword,pos,CEFR,CoreInventory 1,CoreInventory 2,Threshold',
  'a,determiner,A1,,,',
  'abandon,verb,B1,,,',
  'access,noun,B1,Ways of travelling,,Travel',
  'access,verb,B2,,,',
  'ache,noun,B1,Travel and services vocab,,Health and body care',
  'airplane/aeroplane,noun,A1,Ways of travelling,,Travel',
  'book,noun,A1,,,',
  'book,verb,B1,,,',
  'symptom,noun,B2,,,',
  'dose,noun,B2,,,',
  'vaccine,noun,B2,Travel and services vocab,,Health and body care',
  'damn,adverb,B2,,,',
  'moreover,adverb,B2,,,',
  'abnormal,adjective,B1,,,',
].join('\n');

const CFG = {
  topics: [
    { id: 'suc-khoe', vi: 'Sức khỏe & y tế' },
    { id: 'du-lich', vi: 'Du lịch & đi lại' },
    { id: 'lap-luan', vi: 'Lập luận' },
    { id: 'da-dung-dong-tu', vi: 'Từ đa dụng · động từ' },
    { id: 'da-dung-tinh-tu', vi: 'Từ đa dụng · tính từ & trạng từ' },
    { id: 'da-dung-danh-tu', vi: 'Từ đa dụng · danh từ & từ khác' },
  ],
  tagMap: {
    'Health and body care': ['suc-khoe', 6],
    'Travel and services vocab': ['du-lich', 3],
    'Ways of travelling': ['du-lich', 5],
    Travel: ['du-lich', 4],
  },
  exclude: 'damn',
  assign: {
    'suc-khoe': 'symptom, dose, headache',
    'lap-luan': 'moreover',
    'du-lich': 'symptom',
  },
};

t('parseCefrjRows: gộp theo từ, lấy mức thấp nhất, từ loại ở mức đó, cách viết đầu của "a/b"', () => {
  const e = TA.parseCefrjRows(WL.parseCsv(CSV));
  const by = new Map(e.map(x => [x.word, x]));
  assert.ok(by.has('airplane') && !by.has('airplane/aeroplane'));
  assert.strictEqual(by.get('access').level, 'B1');
  assert.deepStrictEqual(by.get('access').pos, ['noun']);
  assert.deepStrictEqual(by.get('access').tags, ['Ways of travelling', 'Travel']);
  assert.strictEqual(by.get('book').level, 'A1'); // book (động từ B1) vẫn là từ A1
  assert.deepStrictEqual(by.get('book').pos, ['noun']);
  assert.strictEqual(by.get('abandon').level, 'B1');
});

t('levelMap + levelMix: đếm A1–A2, B1, B2 và từ ngoài danh sách', () => {
  const lv = TA.levelMap(TA.parseCefrjRows(WL.parseCsv(CSV)));
  assert.strictEqual(lv.get('airplane'), 'A1');
  assert.strictEqual(lv.get('symptom'), 'B2');
  const mix = TA.levelMix(['book', 'abandon', 'Symptom', 'zebra', ''], lv);
  assert.deepStrictEqual(mix, { A: 1, B1: 1, B2: 1, other: 1, total: 4 });
});

t('topicFor: "assign" thắng nhãn CEFR-J; nhãn nặng ký hơn thắng; không nhãn thì theo từ loại', () => {
  const entries = TA.parseCefrjRows(WL.parseCsv(CSV));
  const by = new Map(entries.map(x => [x.word, x]));
  const { idx, dups } = TA.buildAssignIndex(CFG);
  assert.deepStrictEqual(TA.topicFor(by.get('symptom'), CFG, idx), { topic: 'suc-khoe', by: 'assign' });
  assert.deepStrictEqual(TA.topicFor(by.get('ache'), CFG, idx), { topic: 'suc-khoe', by: 'cefrj' }); // Health (6) > Travel and services (3)
  assert.deepStrictEqual(TA.topicFor(by.get('access'), CFG, idx), { topic: 'du-lich', by: 'cefrj' });
  assert.deepStrictEqual(TA.topicFor(by.get('abandon'), CFG, idx), { topic: 'da-dung-dong-tu', by: 'pos' });
  assert.deepStrictEqual(TA.topicFor(by.get('abnormal'), CFG, idx), { topic: 'da-dung-tinh-tu', by: 'pos' });
  // symptom nằm ở 2 đề tài: giữ đề tài đầu (thứ tự trong topics) và báo lại.
  assert.strictEqual(dups.length, 1);
  assert.strictEqual(dups[0].word, 'symptom');
  assert.strictEqual(dups[0].kept, 'suc-khoe');
});

t('buildTopicAlbums: chỉ B1–B2, bỏ từ trong exclude, xếp theo tần suất, tên album dễ chọn', () => {
  const entries = TA.parseCefrjRows(WL.parseCsv(CSV));
  const rank = new Map([['vaccine', 900], ['dose', 3000], ['symptom', 2000]]);
  const r = TA.buildTopicAlbums(entries, CFG, { rank });
  const names = r.albums.map(a => a.album);
  assert.ok(names.includes('B2 · Sức khỏe & y tế'), names.join(' | '));
  assert.ok(names.includes('B1 · Sức khỏe & y tế'));
  const b2h = r.albums.find(a => a.album === 'B2 · Sức khỏe & y tế');
  assert.deepStrictEqual(b2h.words, ['vaccine', 'symptom', 'dose']);
  assert.strictEqual(b2h.group, 'Đề tài B1–B2');
  assert.strictEqual(b2h.level, 'B2');
  assert.strictEqual(b2h.topicVi, 'Sức khỏe & y tế');
  const all = r.albums.flatMap(a => a.words);
  assert.ok(!all.includes('damn'), 'từ trong exclude phải bị bỏ');
  assert.ok(!all.includes('airplane') && !all.includes('book') && !all.includes('a'), 'không lấy từ A1–A2');
  assert.strictEqual(r.stats.excluded, 1);
  assert.deepStrictEqual(r.unknownAssigned, ['headache']); // không có trong CEFR-J B1–B2
  // Thứ tự album: theo thứ tự đề tài, trong mỗi đề tài B1 rồi B2.
  assert.strictEqual(names.indexOf('B1 · Sức khỏe & y tế') < names.indexOf('B2 · Sức khỏe & y tế'), true);
});

t('partCount + chunkEven: album không quá 60 từ, chia đều', () => {
  assert.strictEqual(TA.partCount(23), 1);
  assert.strictEqual(TA.partCount(60), 1);
  assert.strictEqual(TA.partCount(61), 2);
  assert.strictEqual(TA.partCount(441), 8);
  const chunks = TA.chunkEven(Array.from({ length: 61 }, (_, i) => 'w' + i), 2);
  assert.deepStrictEqual(chunks.map(c => c.length), [31, 30]);
  assert.strictEqual(TA.albumName('B2', 'Sức khỏe & y tế', 1, 2), 'B2 · Sức khỏe & y tế · phần 1/2');
  assert.strictEqual(TA.albumName('B1', 'Du lịch & đi lại', 1, 1), 'B1 · Du lịch & đi lại');
});

t('data/wordlists/topic-albums.json: khớp topic-assign.json, mỗi từ một album, tên album không trùng', () => {
  const root = path.join(__dirname, '..');
  const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'wordlists', 'topic-albums.json'), 'utf8'));
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'data', 'wordlists', 'topic-assign.json'), 'utf8'));
  assert.ok(data.source && /CEFR-J/.test(data.source.name) && data.source.citation, 'phải ghi nguồn CEFR-J');
  assert.ok(data.albums.length >= 80, 'ít nhất 80 album, hiện ' + data.albums.length);
  const names = new Set();
  const words = new Set();
  const topicIds = new Set(cfg.topics.map(x => x.id));
  data.albums.forEach(a => {
    assert.ok(!names.has(a.album), 'trùng tên album ' + a.album);
    names.add(a.album);
    assert.ok(a.level === 'B1' || a.level === 'B2');
    assert.ok(topicIds.has(a.topic), 'đề tài lạ ' + a.topic);
    assert.ok(a.album.startsWith(a.level + ' · '), a.album);
    assert.ok(a.words.length >= 20 && a.words.length <= 60, a.album + ': ' + a.words.length);
    a.words.forEach(w => {
      assert.ok(!words.has(w.toLowerCase()), 'từ nằm ở 2 album: ' + w);
      words.add(w.toLowerCase());
    });
  });
  assert.strictEqual(words.size, data.counts.words);
  // Ít nhất 15 đề tài thật (không tính 3 nhóm "đa dụng").
  const realTopics = new Set(data.albums.filter(a => !/^da-dung/.test(a.topic)).map(a => a.topic));
  assert.ok(realTopics.size >= 15, 'mới có ' + realTopics.size + ' đề tài');
  const exclude = new Set(TA.splitList(cfg.exclude).map(w => w.toLowerCase()));
  exclude.forEach(w => assert.ok(!words.has(w), 'từ bị loại vẫn còn: ' + w));
});

console.log(pass + ' test topic-albums đạt');
