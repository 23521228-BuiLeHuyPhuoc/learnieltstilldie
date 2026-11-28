// node tests/roadmap.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const ROOT = path.join(__dirname, '..');
const roadmap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'roadmap.json'), 'utf8'));
const cardsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cards', 'cards.json'), 'utf8'));

t('cards.json có đủ track kotlin (>=25 thẻ) và android (>=15 thẻ) đúng schema và nguồn chính thức', () => {
  assert.strictEqual(cardsData.tracks.kotlin, 'Kotlin');
  assert.strictEqual(cardsData.tracks.android, 'Android');

  const ids = new Set();
  const ktCards = [];
  const andCards = [];

  cardsData.cards.forEach((c, idx) => {
    assert.ok(c && typeof c.id === 'string' && c.id.trim(), 'thiếu id ở thẻ ' + idx);
    assert.ok(!ids.has(c.id), 'trùng id thẻ: ' + c.id);
    ids.add(c.id);
    assert.ok(cardsData.tracks[c.track], 'track không hợp lệ: ' + c.track + ' ở ' + c.id);
    assert.ok(typeof c.concept === 'string' && c.concept.trim().length >= 5, 'thiếu concept: ' + c.id);
    assert.ok(typeof c.summary === 'string' && c.summary.trim().length >= 20, 'thiếu summary: ' + c.id);
    assert.ok(Array.isArray(c.key_points) && c.key_points.length >= 1, 'thiếu key_points: ' + c.id);
    assert.ok(Array.isArray(c.pitfalls) && c.pitfalls.length >= 1, 'thiếu pitfalls: ' + c.id);
    assert.ok(typeof c.applies_to === 'string' && c.applies_to.trim(), 'thiếu applies_to: ' + c.id);
    assert.ok(Array.isArray(c.sources) && c.sources.length >= 1, 'thiếu sources: ' + c.id);
    c.sources.forEach(s => assert.ok(/^https:\/\//.test(s), 'nguồn không phải https ở ' + c.id + ': ' + s));
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(c.verified), 'verified sai định dạng ở ' + c.id);
    if (c.track === 'kotlin') ktCards.push(c);
    if (c.track === 'android') andCards.push(c);
  });

  assert.ok(ktCards.length >= 25, 'cần ít nhất 25 thẻ kotlin, hiện có ' + ktCards.length);
  assert.ok(andCards.length >= 15, 'cần ít nhất 15 thẻ android, hiện có ' + andCards.length);
});

t('roadmap.json có đủ 6 track, số mốc đúng spec, ngày hợp lệ và mọi cardId đều tồn tại', () => {
  assert.ok(Array.isArray(roadmap.tracks) && roadmap.tracks.length === 6, 'phải có đúng 6 track');
  const cardIds = new Set(cardsData.cards.map(c => c.id));
  const trackIds = new Set();
  const itemIds = new Set();

  roadmap.tracks.forEach(tr => {
    assert.ok(tr.id && !trackIds.has(tr.id), 'trùng hoặc thiếu track id: ' + tr.id);
    trackIds.add(tr.id);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(tr.start), 'start sai định dạng: ' + tr.id);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(tr.end), 'end sai định dạng: ' + tr.id);
    assert.ok(tr.start <= tr.end, 'start > end ở ' + tr.id);
    const items = C.roadmapTrackItems(tr);
    assert.ok(items.length >= 4, 'quá ít mốc ở ' + tr.id);

    items.forEach(it => {
      assert.ok(it.id && !itemIds.has(it.id), 'trùng hoặc thiếu id mốc: ' + it.id);
      itemIds.add(it.id);
      assert.ok(typeof it.title === 'string' && it.title.trim(), 'thiếu title: ' + it.id);
      assert.ok(typeof it.doneWhen === 'string' && it.doneWhen.trim(), 'thiếu doneWhen: ' + it.id);
      assert.ok(Array.isArray(it.cardIds), 'thiếu mảng cardIds: ' + it.id);
      it.cardIds.forEach(cid => assert.ok(cardIds.has(cid), 'cardId không tồn tại trong cards.json: ' + cid + ' (tại ' + it.id + ')'));
    });
  });

  const byId = Object.fromEntries(roadmap.tracks.map(tr => [tr.id, tr]));
  assert.strictEqual(byId['rn-project-2'].milestones.length, 8);
  assert.strictEqual(byId['kotlin-android'].milestones.length, 12);
  assert.strictEqual(byId['kotlin-project-1'].milestones.length, 8);
  assert.strictEqual(byId['kotlin-project-2'].milestones.length, 8);

  // Mỗi module Kotlin & Android đều có cardIds, objectives và bài tập viết code
  byId['kotlin-android'].milestones.forEach(mod => {
    assert.ok(mod.cardIds.length >= 1, 'module thiếu cardIds: ' + mod.id);
    assert.ok(Array.isArray(mod.objectives) && mod.objectives.length >= 2, 'module thiếu objectives: ' + mod.id);
    assert.ok(mod.exercise && mod.exercise.title && mod.exercise.prompt_vi && mod.exercise.starterCode, 'module thiếu exercise: ' + mod.id);
  });

  // Các dự án đều gắn cardIds cho mọi mốc
  ['rn-project-2', 'kotlin-project-1', 'kotlin-project-2'].forEach(pid => {
    byId[pid].milestones.forEach(m => {
      assert.ok(m.cardIds.length >= 1, 'mốc dự án thiếu cardIds: ' + m.id);
    });
  });
});

t('LOCAL_KOTLIN_QUIZ gắn đúng moduleId và cardId hợp lệ', () => {
  const cardIds = new Set(cardsData.cards.map(c => c.id));
  const ktTrack = roadmap.tracks.find(tr => tr.id === 'kotlin-android');
  const modIds = new Set(ktTrack.milestones.map(m => m.id));
  C.LOCAL_KOTLIN_QUIZ.forEach((q, idx) => {
    assert.ok(modIds.has(q.moduleId), 'moduleId không tồn tại ở LOCAL_KOTLIN_QUIZ[' + idx + ']: ' + q.moduleId);
    assert.ok(cardIds.has(q.cardId), 'cardId không tồn tại ở LOCAL_KOTLIN_QUIZ[' + idx + ']: ' + q.cardId);
    assert.strictEqual(q.options.length, 4);
    assert.strictEqual(new Set(q.options).size, 4);
    assert.ok(q.answer >= 0 && q.answer <= 3);
    assert.ok(q.code && q.question_vi && q.explain_vi);
  });
});

console.log(pass + ' test lộ trình đạt');
