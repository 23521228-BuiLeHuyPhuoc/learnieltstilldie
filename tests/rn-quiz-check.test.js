// node tests/rn-quiz-check.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('../scripts/check-rn-quiz.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

const MAU = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'rn-quiz-mau.json'), 'utf8'));
const TOC_M6 = { module: 6, title: 'Navigation trong React Native', quiz: true, lessons: [{ lesson: 30, title: 'Xử lý Params trong React Navigation' }] };
const clone = () => JSON.parse(JSON.stringify(MAU));
const L0 = d => d.lessons[0];
const check = d => R.validateRnModule(d, TOC_M6);
// Đúng một lỗi, và lỗi đó chứa đoạn chữ mong đợi
function oneError(d, needle) {
  const r = check(d);
  assert.strictEqual(r.errors.length, 1, 'cần đúng 1 lỗi, có: ' + JSON.stringify(r.errors));
  assert.ok(r.errors[0].includes(needle), r.errors[0]);
}

t('mẫu hợp lệ: không lỗi, thống kê đúng', () => {
  const r = check(clone());
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.stats.lessons, 1);
  assert.strictEqual(r.stats.items, 7);
  assert.strictEqual(r.stats.questions, 14);
  assert.ok(r.stats.theoryWords > 100);
});

t('đáp án đúng là phương án dài nhất → lỗi', () => {
  const d = clone();
  const q = L0(d).questions[0];
  q.options[q.answer] = q.options[q.answer] + ' (đúng rồi đó, chọn câu này)';
  oneError(d, 'dài nhất');
});

t('đáp án đúng dài bằng phương án sai dài nhất → vẫn lỗi (phải có phương án sai dài hơn hẳn)', () => {
  const d = clone();
  const q = L0(d).questions[1];   // ["setParams","goBack","navigate","getState"], đúng là navigate
  q.options = ['setParam', 'goBack', 'navigate', 'getState'];
  oneError(d, 'dài nhất');
});

t('hai phương án trùng nhau (khác hoa thường, khoảng trắng) → lỗi', () => {
  const d = clone();
  const q = L0(d).questions[2];
  q.options[0] = '  ' + q.options[1].toUpperCase() + ' ';
  const r = check(d);
  assert.ok(r.errors.some(e => e.includes('khác nhau')), JSON.stringify(r.errors));
});

t('mục kiến thức chỉ còn 1 câu → lỗi', () => {
  const d = clone();
  L0(d).questions = L0(d).questions.filter(q => q.id !== 'm06-l30-q14');
  oneError(d, 'ít nhất 2 câu');
});

t('2 câu của một mục cùng type → lỗi', () => {
  const d = clone();
  const q = L0(d).questions.find(x => x.id === 'm06-l30-q14');
  q.type = 'cong-dung-ra-ten';
  delete q.code;
  oneError(d, '2 type khác nhau');
});

t('section trỏ tới mục lý thuyết không có → lỗi', () => {
  const d = clone();
  L0(d).items[0].section = 's9';
  oneError(d, 'section phải trỏ tới');
});

t('name không có trong md của mục lý thuyết → lỗi; kind concept thì không kiểm', () => {
  const d = clone();
  L0(d).items[2].section = 's1';        // useRoute nằm ở s2, không có trong s1
  oneError(d, 'không xuất hiện trong md');
  const d2 = clone();
  L0(d2).items[5].section = 's1';       // concept: không bắt name có trong md
  assert.deepStrictEqual(check(d2).errors, []);
});

t('tên bài lệch mục lục → lỗi', () => {
  const d = clone();
  L0(d).title = 'Params trong React Navigation';
  oneError(d, 'title phải đúng mục lục');
});

t('id câu hỏi trùng → lỗi; id trùng giữa hai module cũng bắt được qua seen', () => {
  const d = clone();
  L0(d).questions[1].id = L0(d).questions[0].id;
  oneError(d, 'id câu hỏi bị trùng');
  const seen = { items: new Set(), questions: new Set() };
  assert.deepStrictEqual(R.validateRnModule(clone(), TOC_M6, seen).errors, []);
  const again = R.validateRnModule(clone(), TOC_M6, seen);
  assert.ok(again.errors.length >= 21 && again.errors.every(e => /bị trùng/.test(e)));
});

t('id mục kiến thức sai tiền tố bài → lỗi', () => {
  const d = clone();
  const it = L0(d).items[0];
  L0(d).questions.filter(q => q.item === it.id).forEach(q => { q.item = 'm06-l31-navigate-params'; });
  it.id = 'm06-l31-navigate-params';
  const r = check(d);
  assert.ok(r.errors.some(e => e.includes('id phải dạng m06-l30-')), JSON.stringify(r.errors));
});

t('md có dòng tiêu đề # ngoài khối code → lỗi; "# chú thích" trong ``` thì không', () => {
  const d = clone();
  L0(d).theory.sections[0].md = '## Tiêu đề\n' + L0(d).theory.sections[0].md;
  oneError(d, 'tiêu đề');
  const d2 = clone();
  L0(d2).theory.sections[0].md += '\n\n```bash\n# cài gói\nnpx expo install @react-navigation/native\n```';
  assert.deepStrictEqual(check(d2).errors, []);
});

t('recap_vi ít hơn 3 dòng hoặc sources không có URL → lỗi', () => {
  const d = clone();
  L0(d).theory.recap_vi = ['a', 'b'];
  oneError(d, 'recap_vi');
  const d2 = clone();
  L0(d2).theory.sources = ['sách giáo khoa'];
  oneError(d2, 'sources');
});

t('bài chỉ xem không dùng câu code-*; code-dien-cho-trong phải có ____', () => {
  const d = clone();
  L0(d).watchOnly = true;
  const r = check(d);
  assert.ok(r.errors.length > 0 && r.errors.every(e => e.includes('bài chỉ xem')), JSON.stringify(r.errors));
  const d2 = clone();
  L0(d2).questions[1].code = "navigation.navigate('Details', { productId: 42 });";
  oneError(d2, '____');
});

t('đáp án đúng là phương án ngắn nhất ở quá 40% số câu → lỗi cấp module', () => {
  const d = clone();
  // Đẩy mọi phương án sai dài hơn đáp án đúng
  L0(d).questions.forEach(q => { q.options = q.options.map((o, i) => (i === q.answer ? o : o + ' (sai, dài thêm cho đủ)')); });
  const r = check(d);
  assert.ok(r.errors.some(e => e.includes('ngắn nhất')), JSON.stringify(r.errors));
});

t('đáp án đúng gần như không bao giờ là phương án ngắn nhất → cảnh báo (không chặn)', () => {
  const d = clone();
  // Mọi câu: phương án đúng dài hơn ít nhất một phương án sai → không câu nào "đúng là ngắn nhất"
  L0(d).questions.forEach(q => {
    // thu ngắn phương án sai NGẮN nhất (phương án sai dài nhất vẫn dài hơn đáp án đúng)
    let wrong = -1;
    q.options.forEach((o, i) => { if (i !== q.answer && (wrong < 0 || o.length < q.options[wrong].length)) wrong = i; });
    q.options[wrong] = 'x' + wrong;
  });
  const r = check(d);
  assert.deepStrictEqual(r.errors, []);
  assert.ok(r.warnings.some(w => w.includes('ngắn nhất chỉ ở 0/14')), JSON.stringify(r.warnings));
  assert.ok(!check(clone()).warnings.some(w => w.includes('ngắn nhất chỉ ở')), 'mẫu chuẩn (3/14) không bị cảnh báo');
});

t('luật cốt lõi: thiếu mục "cot-loi" đứng đầu, hoặc cot-loi không có code → lỗi', () => {
  const d = clone();
  L0(d).theory.sections.push(L0(d).theory.sections.shift());   // đẩy cot-loi xuống cuối
  oneError(d, 'Code cốt lõi');
  const d2 = clone();
  L0(d2).theory.sections[0].md = 'Chỉ có chữ, không có code.';
  oneError(d2, 'phải có khối code');
});

t('luật cốt lõi: dưới 60% câu code → lỗi (bài chỉ xem thì không áp); quá 8 mục → lỗi', () => {
  const d = clone();
  // Đổi các câu code thành câu chữ cho tới khi còn dưới 60%
  L0(d).questions.forEach((q, i) => { if (i < 6 && q.code) { delete q.code; if (q.type.startsWith('code-')) q.type = 'ten-ra-cong-dung'; q.options = q.options.map(o => 'Phương án ' + o); } });
  const r = check(d);
  assert.ok(r.errors.some(e => e.includes('câu là câu code')), JSON.stringify(r.errors));
  const d2 = clone();
  for (let i = 0; i < 2; i++) {
    const it = Object.assign({}, L0(d2).items[5], { id: 'm06-l30-them-' + i });
    L0(d2).items.push(it);
    // nhân bản 2 câu code khác type (code-dien-cho-trong, code-lam-gi) để không kéo tỉ lệ câu code xuống
    L0(d2).questions.push(Object.assign({}, L0(d2).questions[1], { id: 'm06-l30-qx' + i + 'a', item: it.id }));
    L0(d2).questions.push(Object.assign({}, L0(d2).questions[9], { id: 'm06-l30-qx' + i + 'b', item: it.id }));
  }
  oneError(d2, 'tối đa 8');
  const R2 = require('../scripts/check-rn-quiz.js');
  assert.ok(R2.isCodeQuestion({ options: ['useRef', 'useState', 'useMemo', 'useId'] }));
  assert.ok(!R2.isCodeQuestion({ options: ['Đọc params', 'Gửi params', 'Xóa params', 'Lưu params'] }));
});

t('validateRnQuiz: thiếu file module → lỗi "chưa có file"', () => {
  const toc = { modules: [TOC_M6, { module: 7, title: 'X', quiz: true, lessons: [] }, { module: 18, title: 'Cook', quiz: false, lessons: [] }] };
  const r = R.validateRnQuiz({ 6: clone() }, toc);
  assert.deepStrictEqual(r.errors, ['m07.json: chưa có file']);
  assert.strictEqual(r.total.questions, 14);
});

t('muc-luc.json thật: 18 module, quiz cho 1–17 (114 bài)', () => {
  const toc = R.loadToc();
  assert.strictEqual(toc.modules.length, 18);
  const q = toc.modules.filter(m => m.quiz);
  assert.deepStrictEqual(q.map(m => m.module), Array.from({ length: 17 }, (_, i) => i + 1));
  assert.strictEqual(q.reduce((a, m) => a + m.lessons.length, 0), 114);
});

t('verify-rn-quiz-apis searchToken: lấy đúng tên để tìm trong .d.ts', () => {
  const { searchToken } = require('../scripts/verify-rn-quiz-apis.js');
  assert.strictEqual(searchToken('route.params'), 'params');
  assert.strictEqual(searchToken('<Stack.Screen />'), 'Screen');
  assert.strictEqual(searchToken('useRoute()'), 'useRoute');
  assert.strictEqual(searchToken('NativeStackScreenProps<RootStackParamList>'), 'NativeStackScreenProps');
  assert.strictEqual(searchToken(''), '');
});

console.log(pass + ' test rn-quiz-check đạt');
