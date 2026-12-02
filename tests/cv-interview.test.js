// node tests/cv-interview.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const Phone = require('../server/phone.js');

const ROOT = path.join(__dirname, '..');
const DSA_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'dsa', 'problems.json'), 'utf8'));
const FLOWS_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'project-flows.json'), 'utf8'));
const CARDS_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cards', 'cards.json'), 'utf8'));

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}

t('ivCreateSession / ivNormalizeActive / ivToCompletedRecord / ivToAbandonedRecord giữ projectId cho track project', () => {
  const card = { id: 'project:travel-booking:controllers/order.js#0', concept: 'controllers/order.js · dòng 1–80' };
  const sess = C.ivCreateSession(
    { track: 'project', projectId: 'travel-booking', level: 'easy', lang: 'en', mode: 'type' },
    [card],
    { id: 'iv_proj_1', now: 1000 }
  );
  assert.strictEqual(sess.projectId, 'travel-booking');

  const asked = C.ivApplyAsk(sess, 0, 'How does createOrder validate stock?', 1100);
  assert.strictEqual(asked.projectId, 'travel-booking');

  const norm = C.ivNormalizeActive(asked);
  assert.strictEqual(norm.projectId, 'travel-booking');

  const abandoned = C.ivToAbandonedRecord(norm, 1200);
  assert.strictEqual(abandoned.projectId, 'travel-booking');

  const completed = C.ivToCompletedRecord(
    norm,
    { overall: 'Tốt', items: [{ score: 4, good: 'Đúng luồng', missing: '', model_answer: 'Model' }] },
    1300
  );
  assert.strictEqual(completed.record.projectId, 'travel-booking');

  // Track không phải project không gán projectId (giữ nguyên cấu trúc cũ)
  const cvSess = C.ivCreateSession(
    { track: 'cv', projectId: 'travel-booking', level: 'easy', lang: 'en' },
    [{ id: 'cv-intro' }],
    { id: 'iv_cv_1', now: 1000 }
  );
  assert.strictEqual('projectId' in cvSess, false);
  assert.strictEqual('projectId' in C.ivNormalizeActive(cvSess), false);
});

t('cvPickProjectId: chọn đúng id nếu có, ngược lại lấy dự án đầu hoặc rỗng', () => {
  const dirs = [
    { id: 'travel-booking', name: 'Travel Booking', dir: 'E:\\p1' },
    { id: 'copypro', name: 'CopyPro', dir: 'E:\\p2' },
  ];
  assert.strictEqual(C.cvPickProjectId(dirs, 'copypro'), 'copypro');
  assert.strictEqual(C.cvPickProjectId(dirs, 'khong-co'), 'travel-booking');
  assert.strictEqual(C.cvPickProjectId(dirs, ''), 'travel-booking');
  assert.strictEqual(C.cvPickProjectId([], 'copypro'), '');
});

t('cvInterviewCounts: đếm tổng thẻ cần ôn của track cv + net + số luồng dự án cần ôn', () => {
  const today = '2026-12-02';
  const cards = [
    { id: 'cv-1', track: 'cv' },
    { id: 'cv-2', track: 'cv' },
    { id: 'net-1', track: 'net' },
    { id: 'net-2', track: 'net' },
    { id: 'rn-1', track: 'rn' },
  ];
  const concepts = {
    'cv-1': { box: 1, last: 2, n: 1, asked: '2026-12-01', due: '2026-12-02', misses: [] }, // đến hạn -> cần ôn
    'cv-2': { box: 3, last: 5, n: 2, asked: '2026-12-01', due: '2026-12-08', misses: [] }, // chờ -> không cần ôn
    'net-1': { box: 1, last: 2, n: 1, asked: '2026-12-02', due: '2026-12-03', misses: ['thiếu ACK'] }, // còn yếu -> cần ôn
    'rn-1': { box: 1, last: 1, n: 1, asked: '2026-11-30', due: '2026-12-01', misses: [] }, // khác track -> bỏ qua
  };
  const projects = [
    {
      id: 'travel-booking',
      name: 'Travel Booking',
      flows: [
        { id: 'request-mvc', title: 'Request MVC' },
        { id: 'auth-jwt-rbac', title: 'Auth JWT' },
      ],
    },
  ];
  const flows = {
    'travel-booking/request-mvc': { box: 1, due: '2026-12-02', day: '2026-12-01' }, // đến hạn
    'travel-booking/auth-jwt-rbac': { box: 4, due: '2026-12-16', day: '2026-12-01' }, // chưa đến hạn
  };

  const c1 = C.cvInterviewCounts({ cards, concepts, projects, flows }, today);
  assert.deepStrictEqual(c1, { cv: 1, net: 1, flows: 1, total: 3 });

  // Khi không truyền projects thì fallback về flowDueCount
  const c2 = C.cvInterviewCounts({ cards, concepts, flows }, today);
  assert.deepStrictEqual(c2, { cv: 1, net: 1, flows: 1, total: 3 });

  // Không có dữ liệu -> toàn 0
  assert.deepStrictEqual(C.cvInterviewCounts({}, today), { cv: 0, net: 0, flows: 0, total: 0 });
});

t('cvDsaNewProblems: lọc và nhóm đúng 20 bài DSA mới thêm ngày 2/12 theo trạng thái đã giải', () => {
  const dsaMap = {
    'first-unique-char': { solved: true, attempts: 1 },
    'subarray-sum-k': { solved: false, attempts: 2 },
    'sort-colors': { solved: true, attempts: 3 },
  };
  const res = C.cvDsaNewProblems(DSA_DATA.problems, dsaMap);
  assert.strictEqual(res.total, 20, 'phải gom đủ đúng 20 bài mới (hiện có ' + res.total + ')');
  assert.strictEqual(res.solved, 2);

  // Đủ 5 tag cốt lõi từ brief + nhóm sắp xếp/gộp hai con trỏ
  const groupTags = res.groups.map(g => g.tag);
  C.CV_DSA_TAGS.forEach(tg => {
    assert.ok(groupTags.includes(tg), 'thiếu nhóm tag ' + tg);
  });
  assert.ok(groupTags.includes('two-pointers'), 'thiếu nhóm 2 bài sắp xếp/gộp mới');

  // Tổng số bài trong các nhóm đúng bằng res.total (không lặp bài có nhiều tag như generate-parentheses)
  const sumGroups = res.groups.reduce((a, g) => a + g.items.length, 0);
  assert.strictEqual(sumGroups, 20);
  const gen = res.items.find(x => x.id === 'generate-parentheses');
  assert.ok(gen && gen.primaryTag === 'backtracking', 'generate-parentheses phải thuộc nhóm backtracking');

  // Không lẫn các bài cũ (40 bài gốc)
  assert.strictEqual(res.items.some(x => x.id === 'two-sum'), false);
  assert.strictEqual(res.items.some(x => x.id === 'valid-palindrome'), false);

  // Trạng thái từng bài
  assert.strictEqual(res.items.find(x => x.id === 'first-unique-char').status, 'solved');
  assert.strictEqual(res.items.find(x => x.id === 'subarray-sum-k').status, 'attempted');
  assert.strictEqual(res.items.find(x => x.id === 'single-number').status, 'todo');
});

t('dữ liệu thật: cards.json có track cv và net, project-flows.json tương thích cvInterviewCounts, phone.js chặn đổi settings', () => {
  assert.ok(CARDS_DATA.tracks && CARDS_DATA.tracks.cv, 'thiếu track cv trong cards.json');
  assert.ok(CARDS_DATA.tracks && CARDS_DATA.tracks.net, 'thiếu track net trong cards.json');
  const zero = C.cvInterviewCounts({ cards: CARDS_DATA.cards, concepts: {}, projects: FLOWS_DATA.projects, flows: {} }, '2026-12-02');
  assert.deepStrictEqual(zero, { cv: 0, net: 0, flows: 0, total: 0 });

  // Chế độ điện thoại vẫn chặn đổi cài đặt (bao gồm projectDirs), nhưng cho đọc file dự án khi phỏng vấn
  assert.strictEqual(Phone.blockedApi('/api/settings', 'PUT'), true);
  assert.strictEqual(Phone.blockedApi('/api/project/files', 'GET'), false);
  assert.strictEqual(Phone.blockedApi('/api/project/excerpt', 'GET'), false);
});

console.log(pass + ' test phỏng vấn theo CV đạt');
