// node tests/content.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Content = require('../server/content.js');
const GrammarBuild = require('../scripts/build-grammar.js');
const Core = require('../js/core.js');

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}

function makeFixtureRoot() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-content-test-'));
  const write = (rel, obj, indent) => {
    const p = path.join(tmp, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(obj, null, indent) + '\n', 'utf8');
  };

  write('data/cards/cards.json', {
    tracks: { rn: 'React Native', kotlin: 'Kotlin' },
    cards: [
      {
        id: 'rn-flatlist',
        track: 'rn',
        concept: 'FlatList',
        summary: 'Ảo hóa danh sách dài.',
        key_points: ['Chỉ render item quanh viewport', 'Dùng keyExtractor ổn định'],
        pitfalls: ['Dùng index làm key'],
        applies_to: 'React Native 0.74',
        sources: ['https://reactnative.dev/docs/flatlist'],
        verified: '2026-01-10',
      },
      {
        id: 'kt-null-safety',
        track: 'kotlin',
        concept: 'Null safety',
        summary: 'Phân biệt kiểu nullable và non-null tại thời điểm biên dịch.',
        key_points: ['Toán tử ?. gọi an toàn', 'Toán tử ?: Elvis fallback'],
        pitfalls: ['Lạm dụng !! gây NullPointerException'],
        applies_to: 'Kotlin 2.0',
        sources: ['https://kotlinlang.org/docs/null-safety.html'],
        verified: '2026-11-28',
      },
    ],
  }, 2);

  write('data/roadmap.json', {
    version: 1,
    tracks: [
      {
        id: 'kotlin-android',
        title: 'Kotlin & Android',
        type: 'modules',
        start: '2026-11-28',
        end: '2027-02-01',
        milestones: [
          {
            id: 'kt-m01-basics',
            number: 1,
            title: 'Kotlin cơ bản',
            summary: 'Cú pháp val/var và hàm.',
            doneWhen: 'Hoàn thành 3 phần của module.',
            cardIds: ['kt-null-safety'],
            objectives: ['Phân biệt val và var'],
            exercise: {
              title: 'Bài tập 1',
              prompt_vi: 'Viết hàm chào hỏi.',
              requirements: ['Dùng val'],
              starterCode: 'fun main() {}\n',
            },
          },
          {
            id: 'kt-m02-null',
            number: 2,
            title: 'Null safety',
            summary: 'Dùng ?., ?: an toàn.',
            doneWhen: 'Không dùng !! trong bài tập.',
            cardIds: ['kt-null-safety'],
            objectives: ['Tránh NPE'],
          },
        ],
      },
      {
        id: 'rn-project-2',
        title: 'Project React Native 2',
        type: 'project',
        start: '2026-12-01',
        end: '2027-01-15',
        milestones: [
          {
            id: 'rn2-m1',
            title: 'Khung Expo Router',
            desc: 'Tạo cấu trúc 4 tab ban đầu.',
            doneWhen: 'Mở được cả 4 tab không lỗi.',
            cardIds: ['rn-flatlist'],
          },
        ],
      },
    ],
  }, 2);

  write('data/grammar/topics.json', {
    groups: ['Cấu trúc câu', 'Thì', 'Đảo ngữ / nhấn mạnh'],
    topics: [
      {
        id: 'inversion-dao-ngu',
        group: 'Đảo ngữ / nhấn mạnh',
        title: 'Inversion (Đảo ngữ)',
        rule: 'Not only + Aux + S + V, but S also + V',
        example: 'Not only is she smart, but she is also kind.',
        note: 'Đảo trợ động từ ở vế đầu.',
        level: 50,
        source: 'sheet',
      },
      {
        id: 'cau-don-simple-sentence',
        group: 'Cấu trúc câu',
        title: 'Câu đơn (Simple Sentence)',
        rule: 'S + V',
        example: 'The app runs smoothly.',
        note: 'Một mệnh đề độc lập.',
        level: 100,
        source: 'sheet',
      },
    ],
  }, 2);

  // images.json cố ý dùng thụt lề 1 dấu cách giống file thật data/toeic-images/images.json
  write('data/toeic-images/images.json', {
    note: 'Ảnh mẫu kiểm thử',
    images: [
      {
        id: 'img01',
        file: 'img01.jpg',
        speak: true,
        setting: 'office',
        desc_en: 'Four colleagues are sitting around a wooden table in a bright modern office discussing documents with laptops and coffee cups nearby.',
        word_pairs: [['woman', 'notebook'], ['cup', 'next to']],
        source: { site: 'StockSnap.io', page: 'https://stocksnap.io/photo/demo', title: 'Team Meeting', creator: 'Tester', license: 'CC0 1.0' },
      },
      {
        id: 'img02',
        file: 'img02.jpg',
        speak: false,
        setting: 'cafe',
        desc_en: 'A person is typing on a silver laptop at a quiet white wooden table next to a takeaway coffee cup and a smartphone.',
        word_pairs: [['laptop', 'table'], ['coffee', 'next to']],
        source: { site: 'StockSnap.io', page: 'https://stocksnap.io/photo/demo2', title: 'Cafe Desk', creator: 'Tester', license: 'CC0 1.0' },
      },
    ],
  }, 1);

  write('data/dsa/problems.json', {
    version: 1,
    tags: [{ id: 'array-hash', label: 'Mảng / Hash' }],
    problems: [
      {
        id: 'two-sum',
        title: 'Tìm cặp số có tổng cho trước',
        difficulty: 'easy',
        tags: ['array-hash'],
        fn: 'twoSum',
        params: ['nums', 'target'],
        types: { params: ['raw', 'raw'], return: 'raw' },
        compare: 'unordered',
        statement: 'Cho mảng số nguyên nums và số target, tìm hai chỉ số khác nhau có tổng bằng target.',
        examples: [{ input: 'nums = [2, 7], target = 9', output: '[0, 1]', explain: '2 + 7 = 9' }],
        constraints: ['2 <= nums.length <= 10^4'],
        hints: ['Dùng Hash Map để tra phần bù trong O(1).'],
        tests: [{ args: [[2, 7], 9], expected: [0, 1], sample: true }],
        solution_js: 'function twoSum(nums, target) { return [0, 1]; }',
        solution_cpp: 'class Solution { public: vector<int> twoSum(vector<int>& nums, int target) { return {0, 1}; } };',
        cpp: { params: ['vector<int>&', 'int'], return: 'vector<int>', starter: 'class Solution {};' },
      },
      {
        id: 'valid-anagram',
        title: 'Kiểm tra đảo chữ',
        difficulty: 'easy',
        tags: ['array-hash'],
        fn: 'isAnagram',
        params: ['s', 't'],
        types: { params: ['raw', 'raw'], return: 'raw' },
        compare: 'exact',
        statement: 'Kiểm tra hai chuỗi có phải đảo chữ của nhau hay không.',
        examples: [{ input: 's = "anagram", t = "nagaram"', output: 'true', explain: 'Đủ ký tự' }],
        constraints: ['1 <= s.length <= 5 * 10^4'],
        hints: ['Đếm tần suất 26 chữ cái.'],
        tests: [{ args: ['ab', 'ba'], expected: true, sample: true }],
        solution_js: 'function isAnagram(s, t) { return true; }',
      },
    ],
  }, 2);

  return { rootDir: tmp, userDir: path.join(tmp, 'user') };
}

t('validateItem: kiểm schema đúng và bắt lỗi đủ 5 loại nội dung', () => {
  // card
  const okCard = {
    id: 'rn-hooks', track: 'rn', concept: 'Hooks', summary: 'Dùng state trong function component.',
    key_points: ['Gọi ở top-level', 'Không gọi trong điều kiện'], pitfalls: ['Quên deps'],
    applies_to: 'React 19', sources: ['https://react.dev/reference/react/hooks'], verified: '2026-11-28',
  };
  assert.strictEqual(Content.validateItem('card', okCard, { tracks: { rn: 'React Native' }, strict: true }).ok, true);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, okCard, { sources: ['http://insecure.example'] }), { tracks: { rn: 'RN' } }).ok, false);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, okCard, { key_points: ['Chỉ có 1 ý'] }), { tracks: { rn: 'RN' } }).ok, false);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, okCard, { verified: '28-11-2026' }), { tracks: { rn: 'RN' } }).ok, false);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, okCard, { track: 'unknown' }), { tracks: { rn: 'RN' } }).ok, false);
  // Câu hỏi đầy đủ: phải là câu hoàn chỉnh và đi cùng bản tiếng Việt
  const qCard = Object.assign({}, okCard, { question: 'What are the rules of hooks?', question_vi: 'Luật của hooks là gì?' });
  assert.strictEqual(Content.validateItem('card', qCard, { tracks: { rn: 'RN' } }).ok, true);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, qCard, { question: 'Rules of hooks' }), { tracks: { rn: 'RN' } }).ok, false);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, qCard, { question_vi: '' }), { tracks: { rn: 'RN' } }).ok, false);
  assert.strictEqual(Content.validateItem('card', Object.assign({}, okCard, { question: 'What are the rules of hooks?' }), { tracks: { rn: 'RN' } }).ok, false);
  assert.ok(Content.editableFieldsFor('card', qCard).includes('question_vi'));
  assert.ok(!Content.editableFieldsFor('card', okCard).includes('question'));

  // milestone
  const okMs = {
    id: 'kt-m01', title: 'Kotlin', summary: 'Cơ bản', doneWhen: 'Xong 3 phần',
    cardIds: ['rn-hooks'], objectives: ['Hiểu val'], exercise: { title: 'BT', prompt_vi: 'Viết hàm', requirements: ['Không !!'], starterCode: '' },
  };
  assert.strictEqual(Content.validateItem('milestone', okMs, { cardIds: new Set(['rn-hooks']) }).ok, true);
  assert.strictEqual(Content.validateItem('milestone', Object.assign({}, okMs, { cardIds: ['khong-ton-tai'] }), { cardIds: new Set(['rn-hooks']) }).ok, false);
  assert.strictEqual(Content.validateItem('milestone', Object.assign({}, okMs, { doneWhen: '' })).ok, false);
  assert.strictEqual(Content.validateItem('milestone', Object.assign({}, okMs, { exercise: { title: 'BT', prompt_vi: '' } })).ok, false);

  // grammar
  const okGr = { id: 'past-simple', group: 'Thì', title: 'Quá khứ đơn', rule: 'S + V2', example: 'She went home.', note: 'Hành động đã chấm dứt.', edited: '2026-11-28' };
  assert.strictEqual(Content.validateItem('grammar', okGr, { groups: new Set(['Thì']), strict: true }).ok, true);
  assert.strictEqual(Content.validateItem('grammar', Object.assign({}, okGr, { edited: 'sai-ngay' }), { groups: new Set(['Thì']), strict: true }).ok, false);
  assert.strictEqual(Content.validateItem('grammar', Object.assign({}, okGr, { group: 'Nhóm lạ' }), { groups: new Set(['Thì']), strict: true }).ok, false);

  // image
  const okImg = {
    id: 'img01', file: 'img01.jpg',
    desc_en: 'Two coworkers are talking beside a large window while holding notebooks and looking at a laptop screen in an office.',
    word_pairs: [['talk', 'window'], ['hold', 'notebook']],
    source: { license: 'CC0 1.0' },
  };
  assert.strictEqual(Content.validateItem('image', okImg, { requireSource: true }).ok, true);
  assert.strictEqual(Content.validateItem('image', Object.assign({}, okImg, { desc_en: 'Too short photo.' }), { requireSource: true }).ok, false);
  assert.strictEqual(Content.validateItem('image', Object.assign({}, okImg, { word_pairs: [['only-one']] }), { requireSource: true }).ok, false);

  // dsa
  const okDsa = { id: 'two-sum', title: 'Two Sum', statement: 'Tìm 2 số', constraints: ['n >= 2'], hints: ['Dùng map'], tests: [{ args: [[1, 2], 3], expected: [0, 1] }] };
  assert.strictEqual(Content.validateItem('dsa', okDsa).ok, true);
  assert.strictEqual(Content.validateItem('dsa', Object.assign({}, okDsa, { statement: '' })).ok, false);
  assert.strictEqual(Content.validateItem('dsa', Object.assign({}, okDsa, { constraints: [] })).ok, false);
  assert.strictEqual(Content.validateItem('dsa', Object.assign({}, okDsa, { tests: [] })).ok, false);
});

t('validateDocument: toàn bộ dữ liệu thật trong data/ hợp lệ qua module dùng chung', () => {
  const root = path.join(__dirname, '..');
  const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const cardsRes = Content.validateDocument('card', read('data/cards/cards.json'), { rootDir: root });
  assert.strictEqual(cardsRes.ok, true, 'Lỗi cards: ' + cardsRes.errors.join('; '));
  const rmRes = Content.validateDocument('milestone', read('data/roadmap.json'), { rootDir: root, cardIds: cardsRes.ids });
  assert.strictEqual(rmRes.ok, true, 'Lỗi roadmap: ' + rmRes.errors.join('; '));
  const grRes = Content.validateDocument('grammar', read('data/grammar/topics.json'), { rootDir: root });
  assert.strictEqual(grRes.ok, true, 'Lỗi grammar: ' + grRes.errors.join('; '));
  const imgRes = Content.validateDocument('image', read('data/toeic-images/images.json'), { rootDir: root, checkFile: true });
  assert.strictEqual(imgRes.ok, true, 'Lỗi images: ' + imgRes.errors.join('; '));
  const dsaRes = Content.validateDocument('dsa', read('data/dsa/problems.json'), { rootDir: root });
  assert.strictEqual(dsaRes.ok, true, 'Lỗi dsa: ' + dsaRes.errors.join('; '));
});

t('applyItem: cập nhật giữ id, giữ thứ tự mảng, giữ thụt lề, tự đặt verified/edited và lưu lịch sử', () => {
  const { rootDir, userDir } = makeFixtureRoot();
  try {
    // 1. Card: đặt verified = today, giữ nguyên thứ tự [rn-flatlist, kt-null-safety]
    const gotCard = Content.getItem('card', 'rn-flatlist', { rootDir });
    assert.ok(gotCard && gotCard.hash);
    const updatedCard = Object.assign({}, gotCard.item, {
      applies_to: 'React Native 0.76+',
      summary: 'Ảo hóa danh sách dài dựa trên VirtualizedList.',
      sources: ['https://reactnative.dev/docs/flatlist'],
    });
    const rCard = Content.applyItem('card', 'rn-flatlist', updatedCard, {
      rootDir, userDir, hash: gotCard.hash, today: '2026-12-01',
      note: 'Cập nhật phiên bản RN mới', changes_vi: ['Đổi applies_to sang RN 0.76+'], sources: ['https://reactnative.dev/docs/flatlist'],
    });
    assert.strictEqual(rCard.ok, true);
    assert.strictEqual(rCard.item.id, 'rn-flatlist');
    assert.strictEqual(rCard.item.verified, '2026-12-01');
    const cardsDisk = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/cards/cards.json'), 'utf8'));
    assert.deepStrictEqual(cardsDisk.cards.map(c => c.id), ['rn-flatlist', 'kt-null-safety']);
    assert.strictEqual(cardsDisk.cards[0].verified, '2026-12-01');
    assert.strictEqual(cardsDisk.cards[0].applies_to, 'React Native 0.76+');
    assert.ok(fs.existsSync(path.join(userDir, 'content-history', rCard.historyFile)));

    // 2. Grammar: đặt edited = today, giữ nguyên level & source
    const gotGr = Content.getItem('grammar', 'inversion-dao-ngu', { rootDir });
    const rGr = Content.applyItem('grammar', 'inversion-dao-ngu', Object.assign({}, gotGr.item, {
      note: 'Đảo trợ động từ ở vế đầu; dùng để nhấn mạnh trang trọng.',
    }), { rootDir, userDir, hash: gotGr.hash, today: '2026-12-01', note: 'Bổ sung lưu ý' });
    assert.strictEqual(rGr.ok, true);
    assert.strictEqual(rGr.item.edited, '2026-12-01');
    assert.strictEqual(rGr.item.level, 50);
    assert.strictEqual(rGr.item.source, 'sheet');

    // 3. Milestone (Kotlin module): giữ number & thứ tự, sửa objectives/exercise
    const gotMs = Content.getItem('milestone', 'kt-m01-basics', { rootDir });
    const rMs = Content.applyItem('milestone', 'kt-m01-basics', Object.assign({}, gotMs.item, {
      objectives: ['Phân biệt val và var', 'Viết hàm biểu thức đơn gọn'],
    }), { rootDir, userDir, hash: gotMs.hash, today: '2026-12-01', note: 'Thêm mục tiêu' });
    assert.strictEqual(rMs.ok, true);
    assert.strictEqual(rMs.item.number, 1);
    const rmDisk = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/roadmap.json'), 'utf8'));
    assert.deepStrictEqual(rmDisk.tracks[0].milestones.map(m => m.id), ['kt-m01-basics', 'kt-m02-null']);

    // 4. Image: chỉ đổi desc_en & word_pairs, giữ nguyên thụt lề 1 dấu cách của images.json
    const gotImg = Content.getItem('image', 'img01', { rootDir });
    const rImg = Content.applyItem('image', 'img01', {
      id: 'img01',
      desc_en: 'Four colleagues are gathered around a wooden office table while a woman writes notes in a spiral notebook next to two laptops and a white coffee cup.',
      word_pairs: [['woman', 'notebook'], ['laptop', 'table'], ['cup', 'next to']],
    }, { rootDir, userDir, hash: gotImg.hash, today: '2026-12-01', note: 'Mô tả rõ hơn' });
    assert.strictEqual(rImg.ok, true);
    const imgRaw = fs.readFileSync(path.join(rootDir, 'data/toeic-images/images.json'), 'utf8');
    assert.ok(imgRaw.includes('\n "images": [\n'), 'phải giữ thụt lề 1 dấu cách của images.json');
    const imgDisk = JSON.parse(imgRaw);
    assert.strictEqual(imgDisk.images[0].file, 'img01.jpg');
    assert.strictEqual(imgDisk.images[0].source.license, 'CC0 1.0');
    assert.strictEqual(imgDisk.images[0].word_pairs.length, 3);

    // Chặn sửa trường cấm ở image (file, source, speak, setting)
    const gotImg2 = Content.getItem('image', 'img01', { rootDir });
    const badImg = Content.applyItem('image', 'img01', Object.assign({}, gotImg2.item, { file: 'hack.jpg' }), { rootDir, userDir, hash: gotImg2.hash });
    assert.strictEqual(badImg.status, 400);
    assert.strictEqual(badImg.code, 'forbidden_field');

    // Log ghi đủ 4 lần áp dụng thành công
    const log = Content.readContentLog(userDir);
    assert.strictEqual(log.length, 4);
    assert.deepStrictEqual(log.map(x => x.kind), ['card', 'grammar', 'milestone', 'image']);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

t('DSA: chỉ cho sửa title/statement/constraints/hints và chặn tuyệt đối tests, solution_*, fn, params, types, id', () => {
  const { rootDir, userDir } = makeFixtureRoot();
  try {
    const got = Content.getItem('dsa', 'two-sum', { rootDir });
    const diskBefore = fs.readFileSync(path.join(rootDir, 'data/dsa/problems.json'), 'utf8');

    const forbiddenMutations = [
      { id: 'two-sum-v2' },
      { tests: [{ args: [[1, 1], 2], expected: [0, 1] }] },
      { solution_js: 'function twoSum() { return []; }' },
      { solution_cpp: 'class Solution {};' },
      { solution_py: 'def twoSum(a, b): return []' },
      { fn: 'findTwoSum' },
      { params: ['arr', 'k'] },
      { types: { params: ['list', 'raw'], return: 'raw' } },
      { compare: 'exact' },
      { cpp: { params: ['vector<int>', 'int'], return: 'vector<int>', starter: '' } },
    ];
    forbiddenMutations.forEach(mut => {
      const r = Content.applyItem('dsa', 'two-sum', Object.assign({}, got.item, mut), { rootDir, userDir, hash: got.hash });
      assert.strictEqual(r.ok, undefined, 'Phải chặn sửa: ' + Object.keys(mut).join(','));
      assert.strictEqual(r.status, 400);
      assert.ok(r.code === 'forbidden_field' || r.code === 'id_changed');
    });
    assert.strictEqual(fs.readFileSync(path.join(rootDir, 'data/dsa/problems.json'), 'utf8'), diskBefore, 'File DSA không được đổi khi bị chặn');

    // Sửa 4 trường hợp lệ (chỉ truyền 4 trường + id, không cần truyền tests/solution_*)
    const okRes = Content.applyItem('dsa', 'two-sum', {
      id: 'two-sum',
      title: 'Tìm cặp chỉ số có tổng bằng target',
      statement: 'Cho mảng số nguyên nums và số nguyên target. Trả về hai chỉ số khác nhau có tổng bằng target.',
      constraints: ['2 <= nums.length <= 10^4', 'Luôn có duy nhất 1 đáp án'],
      hints: ['Thử Hash Map lưu giá trị -> chỉ số để đạt O(n).'],
    }, { rootDir, userDir, hash: got.hash, note: 'Làm rõ đề bài' });
    assert.strictEqual(okRes.ok, true);
    const dsaDisk = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/dsa/problems.json'), 'utf8'));
    assert.deepStrictEqual(dsaDisk.problems.map(p => p.id), ['two-sum', 'valid-anagram']);
    assert.strictEqual(dsaDisk.problems[0].title, 'Tìm cặp chỉ số có tổng bằng target');
    assert.strictEqual(dsaDisk.problems[0].fn, 'twoSum');
    assert.deepStrictEqual(dsaDisk.problems[0].tests, got.item.tests);
    assert.strictEqual(dsaDisk.problems[0].solution_js, got.item.solution_js);
    assert.strictEqual(dsaDisk.problems[0].solution_cpp, got.item.solution_cpp);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

t('Hash lệch (409) và Undo (khôi phục bản cũ, chặn hoàn tác đè bản mới hơn, chặn hoàn tác 2 lần)', () => {
  const { rootDir, userDir } = makeFixtureRoot();
  try {
    const got0 = Content.getItem('card', 'rn-flatlist', { rootDir });
    const origSummary = got0.item.summary;
    const origVerified = got0.item.verified;

    // Hash sai -> 409
    const rBadHash = Content.applyItem('card', 'rn-flatlist', Object.assign({}, got0.item, { summary: 'Mới' }), {
      rootDir, userDir, hash: 'deadbeef', today: '2026-12-01',
    });
    assert.strictEqual(rBadHash.status, 409);
    assert.strictEqual(rBadHash.code, 'hash_mismatch');

    // Lần sửa 1 thành công
    const r1 = Content.applyItem('card', 'rn-flatlist', Object.assign({}, got0.item, { summary: 'Sửa lần 1' }), {
      rootDir, userDir, hash: got0.hash, today: '2026-12-01', note: 'Lần 1',
    });
    assert.strictEqual(r1.ok, true);
    assert.strictEqual(r1.logIndex, 0);

    // Dùng lại hash cũ của got0 -> 409
    const rStale = Content.applyItem('card', 'rn-flatlist', Object.assign({}, got0.item, { summary: 'Ghi đè' }), {
      rootDir, userDir, hash: got0.hash, today: '2026-12-01',
    });
    assert.strictEqual(rStale.status, 409);
    assert.strictEqual(rStale.code, 'hash_mismatch');

    // Lần sửa 2 với hash mới r1.hash
    const r2 = Content.applyItem('card', 'rn-flatlist', Object.assign({}, r1.item, { summary: 'Sửa lần 2' }), {
      rootDir, userDir, hash: r1.hash, today: '2026-12-02', note: 'Lần 2',
    });
    assert.strictEqual(r2.ok, true);
    assert.strictEqual(r2.logIndex, 1);

    // Thử undo lần 1 khi đang có bản lần 2 -> 409 (chống ghi đè bản mới hơn)
    const uOld = Content.undoLogEntry(0, { rootDir, userDir });
    assert.strictEqual(uOld.status, 409);
    assert.strictEqual(uOld.code, 'hash_mismatch');

    // Thử undo lần 2 nhưng truyền hash sai -> 409
    const uBadHash = Content.undoLogEntry(1, { rootDir, userDir, hash: 'wrong' });
    assert.strictEqual(uBadHash.status, 409);
    assert.strictEqual(uBadHash.code, 'hash_mismatch');

    // Undo lần 2 đúng -> quay về bản lần 1
    const u2 = Content.undoLogEntry(1, { rootDir, userDir });
    assert.strictEqual(u2.ok, true);
    assert.strictEqual(u2.item.summary, 'Sửa lần 1');
    assert.strictEqual(Content.getItem('card', 'rn-flatlist', { rootDir }).item.summary, 'Sửa lần 1');

    // Undo lần 2 thêm lần nữa -> already_undone
    const u2Again = Content.undoLogEntry(1, { rootDir, userDir });
    assert.strictEqual(u2Again.status, 400);
    assert.strictEqual(u2Again.code, 'already_undone');

    // Giờ bản hiện tại khớp lại r1.hash -> undo lần 1 thành công, khôi phục nguyên bản gốc + verified gốc
    const u1 = Content.undoLogEntry(0, { rootDir, userDir });
    assert.strictEqual(u1.ok, true);
    const restored = Content.getItem('card', 'rn-flatlist', { rootDir }).item;
    assert.strictEqual(restored.summary, origSummary);
    assert.strictEqual(restored.verified, origVerified);
    const logAfter = Content.readContentLog(userDir);
    assert.ok(logAfter[0].undoneAt && logAfter[1].undoneAt);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

t('build-grammar giữ nguyên chủ điểm có trường edited và cập nhật chủ điểm chưa sửa', () => {
  const csv = [
    '"STT","Chủ điểm","Công thức","Ví dụ","Lưu ý","Mức"',
    '"1","Inversion (Đảo ngữ)","Công thức mới từ CSV","Ví dụ mới từ CSV","Lưu ý mới từ CSV","75%"',
    '"2","Câu đơn (Simple Sentence)","S + V (bản mới CSV)","The server runs fast.","Cập nhật từ CSV.","100%"',
  ].join('\n') + '\n';

  const existingDoc = {
    groups: GrammarBuild.GROUPS.slice(),
    topics: [
      {
        id: 'inversion-dao-ngu',
        group: 'Đảo ngữ / nhấn mạnh',
        title: 'Inversion (Đảo ngữ — đã sửa trong web)',
        rule: 'Not only + Aux + S + V, but S also + V (giữ nguyên)',
        example: 'Not only did we ship early, but we also passed every check.',
        note: 'Bản người dùng đã duyệt trong web.',
        level: 50,
        source: 'sheet',
        edited: '2026-11-28',
      },
      {
        id: 'cau-don-simple-sentence',
        group: 'Cấu trúc câu',
        title: 'Câu đơn bản cũ',
        rule: 'S + V cũ',
        example: 'Old example.',
        note: 'Bản cũ chưa sửa trong web.',
        level: 50,
        source: 'sheet',
      },
    ],
  };

  const rebuilt = GrammarBuild.buildFromCsv(csv, false, existingDoc);
  assert.strictEqual(rebuilt.topics.length, 2);
  const inv = rebuilt.topics.find(x => x.id === 'inversion-dao-ngu');
  const simp = rebuilt.topics.find(x => x.id === 'cau-don-simple-sentence');
  assert.strictEqual(inv.edited, '2026-11-28');
  assert.strictEqual(inv.title, 'Inversion (Đảo ngữ — đã sửa trong web)');
  assert.strictEqual(inv.rule, 'Not only + Aux + S + V, but S also + V (giữ nguyên)');
  assert.strictEqual(simp.rule, 'S + V (bản mới CSV)');
  assert.strictEqual(simp.edited, undefined);
});

t('Core.contentDiffFields: phát hiện đúng trường thay đổi và trường giữ nguyên', () => {
  const before = { id: 'rn-flatlist', concept: 'FlatList', applies_to: 'RN 0.74', key_points: ['A', 'B'], verified: '2026-01-01' };
  const after = { id: 'rn-flatlist', concept: 'FlatList', applies_to: 'RN 0.76', key_points: ['A', 'B', 'C'], verified: '2026-11-28' };
  const rows = Core.contentDiffFields(before, after, ['concept', 'applies_to', 'key_points', 'verified']);
  assert.strictEqual(rows.length, 4);
  assert.strictEqual(rows[0].changed, false);
  assert.strictEqual(rows[1].changed, true);
  assert.strictEqual(rows[2].changed, true);
  assert.strictEqual(rows[3].changed, true);
  assert.strictEqual(Core.contentValuesEqual([['a', 'b']], [['a', 'b']]), true);
  assert.strictEqual(Core.contentValuesEqual([['a', 'b']], [['a', 'c']]), false);
});

console.log(pass + ' test content đạt');
