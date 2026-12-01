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
  // Gộp mức Oxford/Octanove: abandon (CEFR-J B1, Oxford B2) thành B2, exude (Octanove C2) thành C2.
  const lv2 = TA.maxLevelMap(lv, { abandon: 'B1,B2,', exude: ',,C2', book: 'A1,,', symptom: 'B2,B2,C1' });
  assert.strictEqual(lv2.get('abandon'), 'B2');
  assert.strictEqual(lv2.get('book'), 'A1');
  assert.strictEqual(lv2.get('symptom'), 'B2', 'cùng luật với album: Octanove không nâng từ đã có ở CEFR-J/Oxford');
  assert.strictEqual(TA.effectiveLevel({ cj: 'A1', ox: '', oc: 'C1' }), 'A1');
  assert.strictEqual(TA.effectiveLevel({ cj: '', ox: '', oc: 'C2' }), 'C2');
  assert.strictEqual(TA.effectiveLevel({ cj: 'B1', ox: 'C1', oc: '' }), 'C1');
  const mix2 = TA.levelMix(['book', 'abandon', 'exude', 'zebra'], lv2, true);
  assert.deepStrictEqual(mix2, { A: 1, B1: 0, B2: 1, C1: 0, C2: 1, other: 1, total: 4, scale: 'C2' });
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
  assert.strictEqual(b2h.group, TA.TOPIC_GROUP);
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

// ---- Gộp mức nhiều nguồn: CEFR-J 1.5 + Oxford 5000 + Octanove C1/C2 ----
const OCTA_CSV = [
  'headword,pos,CEFR,notes',
  'exterior,noun,C1,',
  'lapse,noun,C1,',
  'lapse,noun,C1,',
  'batter,,C1,one who bats',
  'favorably/favourably,adverb,C1,',
  'laud ,verb,C2,',
  'marvel,verb,C1,',
  'marvel,noun,C2,',
  'remonstrate,vern,C2,',
  'mull over,verb,C2,',
  'exude,verb,C2,',
  'symptom,noun,C1,',
].join('\n');

t('parseOctanoveRows: gộp dòng trùng, nhận dòng hỏng, mức thấp nhất, cách viết đầu', () => {
  const list = TA.parseOctanoveRows(WL.parseCsv(OCTA_CSV));
  const by = new Map(list.map(e => [e.word, e]));
  assert.strictEqual(list.filter(e => e.word === 'lapse').length, 1);
  assert.strictEqual(by.get('batter').level, 'C1');
  assert.ok(by.has('favorably') && !by.has('favourably'));
  assert.ok(by.has('laud'), 'bỏ khoảng trắng thừa');
  assert.strictEqual(by.get('marvel').level, 'C1');
  assert.deepStrictEqual(by.get('marvel').pos, ['verb']);
  assert.strictEqual(by.get('remonstrate').level, 'C2');
  assert.strictEqual(by.get('mull over').level, 'C2');
});

t('parseOxfordLevels: đọc dòng "B2: …" và "C1: …", bỏ dòng lạ', () => {
  const m = TA.parseOxfordLevels('B2: abandon Absorb  symptom\nC1: abolish albeit\nghi chú gì đó\n');
  assert.strictEqual(m.get('abandon'), 'B2');
  assert.strictEqual(m.get('absorb'), 'B2');
  assert.strictEqual(m.get('abolish'), 'C1');
  assert.strictEqual(m.size, 5);
});

t('mergeLevels: lấy mức cao nhất, giữ mức từng nguồn, thêm từ mới', () => {
  const cj = TA.parseCefrjRows(WL.parseCsv(CSV));
  const ox = TA.parseOxfordLevels('B2: abandon symptom\nC1: abolish ache');
  const oc = TA.parseOctanoveRows(WL.parseCsv(OCTA_CSV));
  const merged = TA.mergeLevels(cj, ox, oc);
  const by = new Map(merged.map(e => [e.word.toLowerCase(), e]));
  assert.strictEqual(by.get('abandon').level, 'B2');
  assert.deepStrictEqual(by.get('abandon').levels, { cj: 'B1', ox: 'B2', oc: '' });
  assert.strictEqual(by.get('ache').level, 'C1');
  assert.strictEqual(by.get('symptom').level, 'B2', 'Octanove (mức theo nghĩa hiếm) không nâng từ đã có ở CEFR-J/Oxford');
  assert.deepStrictEqual(by.get('symptom').levels, { cj: 'B2', ox: 'B2', oc: 'C1' });
  assert.strictEqual(by.get('abolish').level, 'C1');
  assert.deepStrictEqual(by.get('abolish').levels, { cj: '', ox: 'C1', oc: '' });
  assert.strictEqual(by.get('exude').level, 'C2');
  assert.strictEqual(by.get('dose').level, 'B2', 'chỉ có CEFR-J thì giữ mức cũ');
  assert.strictEqual(by.get('book').level, 'A1');
  assert.deepStrictEqual(by.get('access').tags, ['Ways of travelling', 'Travel'], 'giữ nhãn đề tài CEFR-J');
  // Không có Oxford, Octanove: như CEFR-J.
  const only = TA.mergeLevels(cj, null, null);
  assert.strictEqual(only.length, cj.length);
  assert.strictEqual(only.find(e => e.word === 'abandon').level, 'B1');
});

t('buildTopicAlbums minSize: đề tài quá ít từ ở một mức thì dồn về nhóm đa dụng theo từ loại', () => {
  const cj = TA.parseCefrjRows(WL.parseCsv(CSV));
  const oc = TA.parseOctanoveRows(WL.parseCsv(OCTA_CSV));
  const cfg = Object.assign({}, CFG, { assign: Object.assign({}, CFG.assign, { 'suc-khoe': 'symptom, dose, exude' }) });
  const r = TA.buildTopicAlbums(TA.mergeLevels(cj, null, oc), cfg, { minSize: 2 });
  const names = r.albums.map(a => a.album);
  assert.ok(!names.includes('C2 · Sức khỏe & y tế'), 'C2 Sức khỏe chỉ có 1 từ, phải dồn đi: ' + names.join(' | '));
  const c2v = r.albums.find(a => a.album === 'C2 · Từ đa dụng · động từ');
  assert.ok(c2v && c2v.words.includes('exude'), names.join(' | '));
  assert.ok(r.stats.merged >= 1);
  // Nhóm đa dụng không bị dồn tiếp dù ít từ.
  assert.ok(r.albums.some(a => /đa dụng/.test(a.album) && a.words.length < 2));
});

t('levelLabel: ghi đủ nguồn có mặt', () => {
  assert.strictEqual(TA.levelLabel({ cj: 'B1', ox: 'B2', oc: '' }), 'CEFR-J B1 · Oxford B2');
  assert.strictEqual(TA.levelLabel({ cj: '', ox: '', oc: 'C2' }), 'Octanove C2');
  assert.strictEqual(TA.levelLabel('B1,B2,C1'), 'CEFR-J B1 · Oxford B2 · Octanove C1');
  assert.strictEqual(TA.levelLabel(null), '');
  assert.strictEqual(TA.packLevels({ cj: 'B1', ox: '', oc: 'C1' }), 'B1,,C1');
});

t('buildTopicAlbums: dựng cả C1, C2; nguồn ghi đủ; bỏ từ trong exclude', () => {
  const cj = TA.parseCefrjRows(WL.parseCsv(CSV));
  const ox = TA.parseOxfordLevels('B2: abandon\nC1: abolish ache damn');
  const oc = TA.parseOctanoveRows(WL.parseCsv(OCTA_CSV));
  const cfg = Object.assign({}, CFG, { assign: Object.assign({}, CFG.assign, { 'suc-khoe': 'ache, symptom, exude' }) });
  const r = TA.buildTopicAlbums(TA.mergeLevels(cj, ox, oc), cfg, { source: 'CEFR-J · Oxford 5000 · Octanove' });
  const names = r.albums.map(a => a.album);
  assert.ok(names.includes('C1 · Sức khỏe & y tế'), names.join(' | '));
  assert.ok(names.includes('C2 · Sức khỏe & y tế'), names.join(' | '));
  const c1 = r.albums.find(a => a.album === 'C1 · Sức khỏe & y tế');
  assert.ok(c1.words.includes('ache'), 'ache: CEFR-J B1, Oxford C1 → C1');
  assert.ok(!c1.words.includes('symptom'), 'symptom: Octanove C1 không nâng từ CEFR-J/Oxford B2');
  assert.strictEqual(c1.group, TA.TOPIC_GROUP);
  assert.strictEqual(c1.source, 'CEFR-J · Oxford 5000 · Octanove');
  assert.ok(!r.albums.some(a => a.words.includes('damn')), 'exclude vẫn áp dụng cho từ mới');
  assert.ok(r.stats.byLevel.C1 >= 3 && r.stats.byLevel.C2 >= 1, JSON.stringify(r.stats.byLevel));
  assert.ok(!r.albums.some(a => a.level === 'A1'));
});

console.log(pass + ' test topic-albums đạt');
