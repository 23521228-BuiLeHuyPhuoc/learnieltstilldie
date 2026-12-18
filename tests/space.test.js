// node tests/space.test.js — hai khu IELTS / Sự nghiệp (Đợt 1b)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }
const ROOT = path.join(__dirname, '..');

t('normSpace: chỉ "career" là Sự nghiệp, mọi giá trị khác về IELTS', () => {
  assert.strictEqual(C.normSpace('career'), 'career');
  assert.strictEqual(C.normSpace('ielts'), 'ielts');
  assert.strictEqual(C.normSpace(undefined), 'ielts');
  assert.strictEqual(C.normSpace('xyz'), 'ielts');
});

t('routeSpace: đường dẫn phỏng vấn, DSA, Kotlin, khóa luận thuộc Sự nghiệp; IELTS, từ vựng, ngữ pháp thuộc IELTS', () => {
  ['#/phong-van', '#/phong-van-cv/luyen?topic=jd-hr', '#/ly-thuyet/x', '#/dsa/two-sum', '#/thuat-toan/bai/a', '#/kotlin/bai/k1',
    '#/react-native', '#/du-an', '#/lo-trinh/rn-project-2', '#/khoa-luan', '#/luong-du-an', '#/on-tap/tiep-theo']
    .forEach(h => assert.strictEqual(C.routeSpace(h), 'career', h));
  ['#/ielts', '#/ielts/writing/bai/x', '#/tu-vung/lat-the', '#/ngu-phap/articles', 'ielts/speaking']
    .forEach(h => assert.strictEqual(C.routeSpace(h), 'ielts', h));
  ['', '#/', '#/cai-dat', '#/lich-su', '#/home'].forEach(h => assert.strictEqual(C.routeSpace(h), '', h));
  assert.strictEqual(C.routeSpace('#/tu-vung/lat-the?scope=tech'), 'career');   // ôn từ IT
  assert.strictEqual(C.routeSpace('#/tu-vung/lat-the?scope=technical'), 'ielts');
});

t('planStepSpace: Đi làm, Khóa luận, Ôn tập chung, Endava sang Sự nghiệp; từ vựng, ngữ pháp, IELTS ở lại IELTS', () => {
  assert.strictEqual(C.planStepSpace({ id: 'job', kind: 'interview', group: 'job' }), 'career');
  assert.strictEqual(C.planStepSpace({ id: 'thesis', kind: 'thesis', group: 'thesis' }), 'career');
  assert.strictEqual(C.planStepSpace({ id: 'on_tap', kind: 'on_tap', group: 'review' }), 'career');
  assert.strictEqual(C.planStepSpace({ id: 'motorola', kind: 'motorola' }), 'career');
  assert.strictEqual(C.planStepSpace({ id: 'review', kind: 'vocab', group: 'job' }), 'career');   // đang tập trung ôn từ IT
  assert.strictEqual(C.planStepSpace({ id: 'review', kind: 'vocab', group: 'ielts' }), 'ielts');
  assert.strictEqual(C.planStepSpace({ id: 'ielts_w', kind: 'ielts_w', group: 'ielts' }), 'ielts');
  assert.strictEqual(C.planStepSpace({ id: 'grammar', kind: 'grammar' }), 'ielts');
  assert.strictEqual(C.planStepSpace(null), 'ielts');
});

t('filterPlanBySpace: chia một kế hoạch thành hai, không mất và không trùng bước nào', () => {
  const steps = [
    { id: 'review', kind: 'vocab', group: 'ielts' }, { id: 'grammar', kind: 'grammar', group: 'ielts' },
    { id: 'job', kind: 'dsa', group: 'job' }, { id: 'thesis', kind: 'thesis', group: 'thesis' },
    { id: 'on_tap', kind: 'on_tap', group: 'review' }, null,
  ];
  const a = C.filterPlanBySpace(steps, 'ielts').map(s => s.id);
  const b = C.filterPlanBySpace(steps, 'career').map(s => s.id);
  assert.deepStrictEqual(a, ['review', 'grammar']);
  assert.deepStrictEqual(b, ['job', 'thesis', 'on_tap']);
  assert.deepStrictEqual(C.filterPlanBySpace(undefined, 'ielts'), []);
  // planSummary trên phần đã lọc chỉ tính bước của khu đó
  const sum = C.planSummary(C.filterPlanBySpace([{ id: 'x', group: 'ielts', minutes: 20, done: true }, { id: 'y', group: 'job', minutes: 30 }], 'ielts'));
  assert.strictEqual(sum.totalSteps, 1);
  assert.strictEqual(sum.studyMinutes, 20);
  assert.ok(sum.allDone);
});

t('Hai trang vào: index.html là IELTS, su-nghiep.html là Sự nghiệp, cùng nạp một bộ script', () => {
  const a = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const b = fs.readFileSync(path.join(ROOT, 'su-nghiep.html'), 'utf8');
  assert.ok(/<html[^>]*data-space="ielts"/.test(a), 'index.html thiếu data-space="ielts"');
  assert.ok(/<html[^>]*data-space="career"/.test(b), 'su-nghiep.html thiếu data-space="career"');
  const scripts = s => (s.match(/<script src="[^"]+"><\/script>/g) || []).join('\n');
  assert.strictEqual(scripts(a), scripts(b));
  assert.strictEqual(C.SPACE_PAGE.career, 'su-nghiep.html');
});

console.log(pass + ' test hai khu đạt');
