// node tests/prompts.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { BUFFER, TASKS, cppAlgoUnsafe } = require('../server/prompts.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('Kho IELTS lọc đúng dạng Writing Task 2, không soạn Task 1 và giữ liên kết ba phần Speaking', () => {
  assert.ok(!BUFFER.ielts_w1, 'Task 1 chỉ lấy đề có hình thật trong sách, AI không bịa số liệu để web vẽ');
  const w2 = { type: 'opinion', topic: 'Libraries', question: 'Some people think that public libraries should be open at weekends for all local residents. To what extent do you agree?' };
  assert.strictEqual(BUFFER.ielts_w2.validate([w2], { type: 'opinion' })[0].question, w2.question);
  assert.throws(() => BUFFER.ielts_w2.validate([w2], { type: 'discussion' }));
  const set = {
    topic: 'Reading', part1: { theme: 'Books', questions: ['What?', 'Where?', 'When?', 'Why?'] },
    part2: { title: 'Describe a book.', points: ['what', 'when', 'where'], explain: 'Explain why.' },
    part3: ['Why?', 'Who?', 'How?', 'When?'],
  };
  assert.deepStrictEqual(BUFFER.ielts_s_set.validate([set])[0], set);
  assert.throws(() => BUFFER.ielts_s_set.validate([{ ...set, part3: [] }]));
});

t('Chấm IELTS tính band từ bốn tiêu chí và kiểm số câu đã nói', () => {
  const w = TASKS.grade_ielts_writing, s = TASKS.grade_ielts_speaking;
  assert.strictEqual(w.tier, 'strong');
  assert.strictEqual(s.tier, 'strong');
  assert.strictEqual(s.audio, true);
  const writing = { bands: { ta: 6, cc: 7, lr: 6, gra: 7 }, summary_vi: 'Đủ ý.' };
  assert.strictEqual(w.validate(writing, { answer: 'Test.' }).band, 6.5);
  assert.throws(() => w.validate({ ...writing, bands: { ...writing.bands, ta: null } }));
  const speaking = { bands: { fc: 7, p: 6, lr: 7, gra: 6 }, summary_vi: 'Rõ ý.', parts: [{}], heard: true };
  const input = { parts: [{}], audioFiles: ['cham-112233-0.webm'] };
  assert.strictEqual(s.validate(speaking, input).band, 6.5);
  assert.strictEqual(s.validate(speaking, input).ngheGiong, true);
  assert.throws(() => s.validate({ ...speaking, parts: [] }, input));
});

t('mọi task và buffer đều có prompt, validate và tier hợp lệ', () => {
  Object.entries(TASKS).forEach(([k, spec]) => {
    assert.ok(spec.tier === 'fast' || spec.tier === 'strong', k + ' sai tier');
    assert.strictEqual(typeof spec.prompt, 'function', k + ' thiếu prompt');
    assert.strictEqual(typeof spec.validate, 'function', k + ' thiếu validate');
  });
  Object.entries(BUFFER).forEach(([k, spec]) => {
    assert.strictEqual(typeof spec.prompt, 'function', k + ' thiếu prompt');
    assert.strictEqual(typeof spec.validate, 'function', k + ' thiếu validate');
  });
});

t('word_fill: hỗ trợ context và validate đúng', () => {
  assert.strictEqual(TASKS.word_fill.tier, 'fast');
  const pNoCtx = TASKS.word_fill.prompt({ word: 'charge' });
  const pWithCtx = TASKS.word_fill.prompt({ word: 'charge', context: 'The hotel will charge a late fee.' });
  assert.ok(!pNoCtx.includes('Context sentence'));
  assert.ok(pWithCtx.includes('The hotel will charge a late fee.'));
  const ok = TASKS.word_fill.validate({ word: 'charge', ipa: '/tʃɑːrdʒ/', pos: 'verb', meaning: 'tính phí', examples: [{ en: 'They charge $10.', vi: 'Họ tính 10 đô.' }] });
  assert.strictEqual(ok.examples.length, 1);
  assert.throws(() => TASKS.word_fill.validate({ word: 'charge' }));
});

t('update_study_plan: tier strong, lọc id hợp lệ và chống trùng', () => {
  const spec = TASKS.update_study_plan;
  assert.strictEqual(spec.tier, 'strong');
  const input = {
    source: 'Writing email',
    summary: 'Thiếu mạo từ',
    mistakes: [{ quote: 'send report', fix: 'send the report' }],
    grammarIds: [{ id: 'bo-sung-mao-tu-a-an-the', title: 'Mạo từ' }],
    cardIds: [{ id: 'rn-useeffect', concept: 'useEffect' }],
  };
  const pr = spec.prompt(input);
  assert.ok(pr.includes('bo-sung-mao-tu-a-an-the'));
  assert.ok(pr.includes('rn-useeffect'));
  assert.ok(pr.includes('send report'));

  const out = spec.validate({
    grammar: [
      { id: 'bo-sung-mao-tu-a-an-the', why_vi: 'Thiếu the' },
      { id: 'bo-sung-mao-tu-a-an-the', why_vi: 'Trùng' },
      { id: 'id-bia-ra', why_vi: 'Không có trong danh sách' },
    ],
    words: [
      { word: 'reimburse', context: 'We will reimburse you.' },
      { word: 'Reimburse', context: 'Duplicate case' },
    ],
    concepts: [
      { cardId: 'rn-useeffect', why_vi: 'Thiếu cleanup' },
      { cardId: 'khong-ton-tai', why_vi: 'Bịa' },
    ],
    note_vi: 'Tập trung ôn mạo từ trước khi viết bài tiếp theo.',
  }, input);
  assert.deepStrictEqual(out.grammar, [{ id: 'bo-sung-mao-tu-a-an-the', why_vi: 'Thiếu the' }]);
  assert.deepStrictEqual(out.words, [{ word: 'reimburse', context: 'We will reimburse you.' }]);
  assert.deepStrictEqual(out.concepts, [{ cardId: 'rn-useeffect', why_vi: 'Thiếu cleanup' }]);

  // Khi truyền cardIds rỗng thì lọc bỏ toàn bộ concepts AI bịa ra
  const outNoCards = spec.validate({
    grammar: [{ id: 'bo-sung-mao-tu-a-an-the', why_vi: 'OK' }],
    words: [],
    concepts: [{ cardId: 'rn-useeffect', why_vi: 'Không yêu cầu' }],
    note_vi: 'Ôn ngữ pháp.',
  }, { grammarIds: input.grammarIds, cardIds: [] });
  assert.deepStrictEqual(outNoCards.concepts, []);

  assert.throws(() => spec.validate({ grammar: [], words: [], concepts: [] }, input));
});

t('update_study_plan: prompt thật với đủ ngữ pháp + toàn bộ kho thẻ vẫn dưới 25.000 ký tự (quá 150 thẻ thì chỉ gửi id)', () => {
  const root = path.join(__dirname, '..');
  const grammar = JSON.parse(fs.readFileSync(path.join(root, 'data', 'grammar', 'topics.json'), 'utf8'));
  const cards = JSON.parse(fs.readFileSync(path.join(root, 'data', 'cards', 'cards.json'), 'utf8'));
  const pr = TASKS.update_study_plan.prompt({
    source: 'Phỏng vấn React Native',
    kind: 'interview',
    summary: 'Cần củng cố useEffect và mạo từ tiếng Anh.',
    mistakes: [{ cardId: 'rn-useeffect', score: 2, missing: 'Thiếu cleanup và dependency array.' }],
    grammarIds: grammar.topics.map(t => ({ id: t.id, title: t.title })),
    cardIds: cards.cards.map(c => ({ id: c.id, concept: c.concept })),
  });
  assert.ok(pr.length < 25000, 'prompt quá dài: ' + pr.length);
  assert.ok(pr.includes('cvt-tq-invalidate-setdata'), 'phải còn id thẻ');
  // Ít thẻ thì vẫn kèm tên chủ đề rút gọn
  const few = TASKS.update_study_plan.prompt({ cardIds: [{ id: 'rn-useeffect', concept: 'useEffect and the dependency array in React Native' }] });
  assert.ok(few.includes('rn-useeffect: useEffect and the dependency array'));
});

t('grade_cv_answer: tier fast, prompt có câu hỏi + ý chính + câu trả lời, validate lọc rác và ép điểm', () => {
  const spec = TASKS.grade_cv_answer;
  assert.strictEqual(spec.tier, 'fast', 'model mạnh chấm ngang mà chậm gấp 3 (thử 4/12/2026)');
  const card = { id: 'cvt-tq-stale-gc', concept: 'TanStack Query: staleTime vs gcTime', summary: 'x', key_points: ['staleTime is how long data counts as fresh.'], pitfalls: ['Nhầm hai khái niệm'], applies_to: 'CopyPro' };
  const pr = spec.prompt({ card, answer: 'staleTime means data is fresh for some time' });
  assert.ok(pr.includes('TanStack Query: staleTime vs gcTime') && pr.includes('staleTime is how long data counts as fresh.') && pr.includes('data is fresh for some time'));
  assert.ok(!pr.includes('Judge the answer against exactly what this question asks'), 'thẻ chưa có câu hỏi đầy đủ thì không thêm luật chấm theo câu hỏi');
  // Thẻ có câu hỏi đầy đủ: chấm theo đúng câu hỏi, không chỉ theo tiêu đề
  const prQ = spec.prompt({ card: Object.assign({}, card, { question: 'What is the difference between staleTime and gcTime in TanStack Query?' }), answer: 'x' });
  assert.ok(prQ.includes('Interview question: "What is the difference between staleTime and gcTime in TanStack Query?"'));
  assert.ok(prQ.includes('a reference point the question does not ask for is a bonus, never a missing idea'));
  const out = spec.validate({
    score: '4', covered_vi: ['hiểu staleTime', '', 3],
    mistakes: [{ said: '', kind: 'missing', why_vi: 'Bạn chưa nói gcTime là gì.', fix_vi: 'gcTime là thời gian giữ cache không dùng.', fix_en: 'gcTime is how long unused cache is kept.', example: '' }, { said: 'x' }],
    english_fixes: [{ said: 'data is fresh', better: 'the data stays fresh', why_vi: 'tự nhiên hơn' }, { said: 'x' }],
    better_answer_en: '  staleTime controls freshness...  ', better_answer_vi: ' staleTime quyết định dữ liệu còn tươi bao lâu... ', comment_vi: 'Tốt, thêm gcTime.',
  });
  assert.strictEqual(out.score, 4);
  assert.deepStrictEqual(out.covered, ['hiểu staleTime']);
  assert.strictEqual(out.mistakes.length, 1, 'mục lỗi không có giải thích bị bỏ');
  assert.deepStrictEqual(out.missing, ['gcTime là thời gian giữ cache không dùng.']);
  assert.strictEqual(out.english_fixes.length, 1);
  assert.strictEqual(out.better_answer_en, 'staleTime controls freshness...');
  assert.strictEqual(out.better_answer_vi, 'staleTime quyết định dữ liệu còn tươi bao lâu...');
  assert.throws(() => spec.validate({ score: 7, better_answer_en: 'a', better_answer_vi: 'c', comment_vi: 'b' }));
  assert.throws(() => spec.validate({ score: 3, better_answer_en: '', better_answer_vi: 'c', comment_vi: 'b' }));
  assert.throws(() => spec.validate({ score: 4, better_answer_en: 'a', comment_vi: 'b' }), /tiếng Việt/);
  assert.throws(() => spec.validate({ score: 2, mistakes: [], better_answer_en: 'a', better_answer_vi: 'c', comment_vi: 'b' }), /ít nhất một lỗi/);
  // Prompt đòi giải thích từng lỗi bằng tiếng Việt và câu mẫu tiếng Việt đầy đủ như tiếng Anh
  assert.ok(pr.includes('"mistakes"') && pr.includes('why_vi') && pr.includes('fix_en'));
  assert.ok(pr.includes('better_answer_vi') && pr.includes('never shorten or summarize'));
  // Câu mẫu tiếng Anh ngắn, từ vựng B1–B2 (người học 6/12/2026), cả câu mẫu, câu nói từng ý và câu sửa lỗi
  assert.ok(pr.includes('"better_answer_en": a short spoken answer (50-90 words)') && !pr.includes('80-140 words'));
  assert.ok((pr.match(/simple B1-B2 English/g) || []).length >= 3, 'better_answer_en, say_en, fix_en đều phải theo luật B1–B2');
  const prCpp = spec.prompt({ card: { id: 'cpp-ptr-vs-ref', track: 'cpp', concept: 'Pointer vs reference', summary: 'x', key_points: ['a', 'b', 'c'], pitfalls: ['y'] }, answer: 'x' });
  assert.ok(prCpp.includes('(50-90 words)') && prCpp.includes('simple B1-B2 English'));
  // Trả lời tiếng Việt: chấm kiến thức, không sửa tiếng Anh
  const prVi = spec.prompt({ card, answer: 'staleTime là thời gian dữ liệu còn mới', lang: 'vi' });
  assert.ok(prVi.includes('answered in VIETNAMESE') && prVi.includes('"english_fixes": [] (the student answered in Vietnamese)'));
  // Nhận xét bằng đúng tiếng người học dùng: tiếng Việt → giải thích tiếng Việt; tiếng Anh → giải thích tiếng Anh
  assert.ok(prVi.includes('in Vietnamese, the language the student used') && prVi.includes('2-4 short Vietnamese sentences'));
  assert.ok(pr.includes('in English, the language the student used') && pr.includes('2-4 short plain English sentences'));
  assert.ok(pr.includes('never lower the score because of the language chosen'));
  // Thẻ CV vẫn là vai Motorola, không nhắc Endava
  assert.ok(pr.includes('Motorola Solutions') && !pr.includes('Endava'));
});

t('grade_cv_answer: chấm từng ý chính của thẻ (ideas), điểm khớp bảng từng ý, ý thiếu không lặp ở mistakes', () => {
  const spec = TASKS.grade_cv_answer;
  const card = { id: 'cpp-ptr-vs-ref', track: 'cpp', concept: 'Pointer vs reference', question: 'What is the difference between a pointer and a reference?', summary: 'x',
    key_points: ['A reference is an alias and cannot be null.', 'A pointer stores an address and can be nullptr.', 'Use references for required parameters.'], pitfalls: ['y'] };
  const pr = spec.prompt({ card, answer: 'pointer can be null' });
  // Mỗi ý chính là một dòng của thang chấm, AI phải trả đúng 3 mục theo thứ tự
  assert.ok(pr.includes('IDEA CHECK') && pr.includes('1. A reference is an alias and cannot be null.') && pr.includes('3. Use references for required parameters.'));
  assert.ok(pr.includes('"ideas": exactly 3 item(s)'));
  assert.ok(pr.includes('Judge understanding by meaning, not wording') && pr.includes('"fixed_answer"'));
  assert.ok(pr.includes('never repeat them here'));
  assert.ok(pr.includes('cover EVERY key point'));
  assert.ok(pr.includes('"extra"'), 'ý câu hỏi không hỏi: vẫn dạy nhưng không trừ điểm');
  const base = { better_answer_en: 'a', better_answer_vi: 'b', comment_vi: 'c' };
  const idea = (status, extra) => Object.assign({ point: 'ý ' + status, status, said: '', explain_vi: 'Giải thích ' + status, say_en: 'Say it.' }, extra);
  // Đủ 3 ý đúng: giữ điểm 5, covered lấy từ ideas, fixed_answer được giữ lại nếu có
  const ok = spec.validate(Object.assign({ score: 5, ideas: [idea('ok'), idea('ok'), idea('ok')], mistakes: [], fixed_answer: '  A pointer holds an address, whereas a reference is an alias.  ' }, base));
  assert.strictEqual(ok.score, 5);
  assert.strictEqual(ok.fixed_answer, 'A pointer holds an address, whereas a reference is an alias.');
  assert.deepStrictEqual(ok.covered, ['ý ok', 'ý ok', 'ý ok']);
  assert.strictEqual(ok.ideas.length, 3);
  // Còn một ý partial: không được 5
  assert.strictEqual(spec.validate(Object.assign({ score: 5, ideas: [idea('ok'), idea('ok'), idea('partial', { said: 'pointer can be null' })] }, base)).score, 4);
  // Quá nửa số ý chưa có: tối đa 3, và missing (ghi vào lịch ôn) nêu các ý đó
  const low = spec.validate(Object.assign({ score: 5, ideas: [idea('ok'), idea('missing'), idea('wrong', { said: 'x' })] }, base));
  assert.strictEqual(low.score, 3);
  assert.deepStrictEqual(low.missing.slice(0, 2), ['ý missing', 'ý wrong']);
  // Ý "extra" (câu hỏi không hỏi) không làm giảm điểm
  assert.strictEqual(spec.validate(Object.assign({ score: 5, ideas: [idea('ok'), idea('ok'), idea('extra')] }, base)).score, 5);
  // Điểm thấp mà chỉ có ý thiếu (không có câu sai) vẫn hợp lệ; mục ý rác bị bỏ, trạng thái lạ được đoán
  const v = spec.validate(Object.assign({ score: 2, ideas: [idea('missing'), { point: 'x' }, { point: 'y', status: 'zz', said: 'abc', explain_vi: 'e' }], mistakes: [] }, base));
  assert.strictEqual(v.ideas.length, 2);
  assert.strictEqual(v.ideas[1].status, 'partial');
  assert.throws(() => spec.validate(Object.assign({ score: 2, ideas: [idea('ok')], mistakes: [] }, base)), /ít nhất một lỗi/);
  // Kết quả kiểu cũ (không có ideas) vẫn qua
  assert.deepStrictEqual(spec.validate(Object.assign({ score: 4, covered_vi: ['a'] }, base)).ideas, []);
});

t('grade_cv_answer với thẻ C++ (track cpp): vai C++ Intern Endava, chỉ C++, mức intern, không bịa dự án, gửi kèm ví dụ code', () => {
  const card = { id: 'cpp-ptr-vs-ref', track: 'cpp', concept: 'What is the difference between a pointer and a reference?', summary: 'x', key_points: ['A reference must be initialized and cannot be reseated.'], pitfalls: ['Trả về tham chiếu tới biến cục bộ'], example: 'int x = 1;\nint& r = x;' };
  const pr = TASKS.grade_cv_answer.prompt({ card, answer: 'A reference is an alias for a variable' });
  assert.ok(pr.includes('Endava') && pr.includes('C++ Software Developer Intern'));
  assert.ok(pr.includes('C++ ONLY') && pr.includes('C++17/20'));
  assert.ok(pr.includes('INTERN level'));
  assert.ok(pr.includes('Do NOT invent projects'));
  assert.ok(pr.includes('not on the card still counts as correct'));
  assert.ok(pr.includes('int& r = x;'), 'gửi kèm ví dụ code của thẻ');
  assert.ok(!pr.includes('Motorola'));
});

t('thẻ JD Endava (jd-*): vai CSCF, không bó chỉ C++, ngôn ngữ code theo chủ đề, câu hành vi không bịa', () => {
  const sip = { id: 'jd-sip-call-flow', track: 'cpp', concept: 'Walk me through a basic SIP call flow.', summary: 'x', key_points: ['INVITE, 180 Ringing, 200 OK, ACK, BYE.'], pitfalls: ['y'], answer_vi: 'Luồng gọi SIP cơ bản...' };
  const pr = TASKS.grade_cv_answer.prompt({ card: sip, answer: 'INVITE then 200 OK' });
  assert.ok(pr.includes('CSCF') && pr.includes('basic SIP theory only (RFC 3261') && pr.includes('RFCs and 3GPP'));
  assert.ok(pr.includes('JD lists it as a plus'), 'SIP chỉ hỏi sơ sơ');
  assert.ok(!pr.includes('STRICT SCOPE (C++ ONLY)'), 'thẻ SIP không bị luật chỉ C++');
  assert.ok(pr.includes('Luồng gọi SIP cơ bản'), 'gửi kèm câu trả lời tiếng Việt của thẻ');
  const lx = { id: 'jd-linux-pipe', track: 'cpp', concept: 'What does a pipe do?', summary: 'x', key_points: ['a'], pitfalls: ['b'] };
  assert.ok(TASKS.grade_cv_answer.prompt({ card: lx, answer: 'x y z' }).includes('```bash'));
  const hr = { id: 'jd-hr-why-endava', track: 'cpp', concept: 'Why Endava?', summary: 'x', key_points: ['a'], pitfalls: ['b'] };
  const prHr = TASKS.grade_cv_answer.prompt({ card: hr, answer: 'I like telecom' });
  assert.ok(prHr.includes('NEVER invent experiences') && prHr.includes('[your detail]'));
  const ask = TASKS.interview_ask.prompt({ card: sip, lang: 'en', level: 'medium', step: 1 });
  assert.ok(ask.includes('SCOPE: JD topic') && !ask.includes('C++ ONLY'));
});

t('thẻ lệnh (jd-linux-, cpp-tools-) chấm theo lệnh, thẻ thuật toán (cpp-algo-) chấm cách làm và độ phức tạp', () => {
  const base = { summary: 'x', key_points: ['a'], pitfalls: ['b'], track: 'cpp' };
  const gdb = Object.assign({ id: 'cpp-tools-gdb', concept: 'Debugging in GDB' }, base);
  const prG = TASKS.grade_cv_answer.prompt({ card: gdb, answer: 'break, run, next' });
  assert.ok(prG.includes('COMMAND question') && prG.includes('```bash') && prG.includes('C++ ONLY'));
  const git = Object.assign({ id: 'jd-linux-git-undo', concept: 'Undoing a commit' }, base);
  assert.ok(TASKS.grade_cv_answer.prompt({ card: git, answer: 'git reset' }).includes('COMMAND question'));
  const algo = Object.assign({ id: 'cpp-algo-two-sum', concept: 'Two Sum' }, base);
  const prA = TASKS.grade_cv_answer.prompt({ card: algo, answer: 'hash map' });
  assert.ok(prA.includes('ALGORITHM question') && prA.includes('time and space complexity') && prA.includes('```cpp'));
  const ptr = Object.assign({ id: 'cpp-ptr-vs-ref', concept: 'Pointer vs reference' }, base);
  const prP = TASKS.grade_cv_answer.prompt({ card: ptr, answer: 'x' });
  assert.ok(!prP.includes('COMMAND question') && !prP.includes('ALGORITHM question'));
  assert.ok(TASKS.interview_ask.prompt({ card: algo, lang: 'en', level: 'easy', step: 1 }).includes('ALGORITHM question'));
  // Phỏng vấn thử: hỏi vặn đúng kiểu (lệnh / độ phức tạp / viễn thông chỉ mức cơ bản)
  const mr = c => TASKS.mock_reply.prompt({ card: c, turns: [], followupsLeft: 1, lang: 'en', nextQuestion: '' });
  assert.ok(mr(git).includes('exact command'));
  assert.ok(mr(algo).includes('time or space complexity'));
  assert.ok(mr(Object.assign({ id: 'jd-dia-avp', concept: 'AVP' }, base)).includes('only a plus in the JD'));
  assert.ok(!mr(ptr).includes('only a plus in the JD') && !mr(ptr).includes('exact command'));
});

t('theory_ask: tier fast, prompt đủ bài học/đoạn/lịch sử/câu hỏi, validate trả reply + follow_hint', () => {
  const spec = TASKS.theory_ask;
  assert.strictEqual(spec.tier, 'fast');
  const pr = spec.prompt({
    lessonTitle: 'RAII & Smart Pointers',
    goals: ['Chọn unique_ptr làm mặc định', 'Dùng weak_ptr phá vòng lặp'],
    sectionTitle: 'Bẫy vòng lặp shared_ptr',
    sectionText: 'Nếu A giữ shared_ptr tới B và B giữ shared_ptr tới A thì use_count không bao giờ về 0.',
    history: [{ role: 'user', text: 'shared_ptr đếm thế nào?' }, { role: 'ai', text: 'Dùng reference count trong control block.' }],
    question: 'Thế weak_ptr.lock() trả về gì nếu đối tượng đã hủy?',
  });
  assert.ok(pr.includes('RAII & Smart Pointers'));
  assert.ok(pr.includes('Bẫy vòng lặp shared_ptr'));
  assert.ok(pr.includes('weak_ptr.lock()'));
  assert.ok(pr.includes('shared_ptr đếm thế nào?'));
  const out = spec.validate({ reply: '  Trả về shared_ptr rỗng (nullptr).  ', follow_hint: '  Vậy vì sao phải check if (auto p = w.lock())?  ' });
  assert.deepStrictEqual(out, { reply: 'Trả về shared_ptr rỗng (nullptr).', follow_hint: 'Vậy vì sao phải check if (auto p = w.lock())?' });
  assert.deepStrictEqual(spec.validate({ reply: 'OK' }), { reply: 'OK', follow_hint: '' });
  assert.throws(() => spec.validate({ reply: '' }), /Thiếu nội dung/);
  assert.throws(() => spec.validate(null), /Thiếu câu trả lời/);
  assert.ok(pr.includes('C++ engineer'), 'bài C++ giữ vai kỹ sư C++');
});

t('theory_ask kind project: vai kỹ sư full-stack, chỉ nói theo nội dung bài dự án, không bịa', () => {
  const pr = TASKS.theory_ask.prompt({
    kind: 'project',
    lessonTitle: 'Dự án Travel Booking',
    goals: ['Vẽ lại kiến trúc'],
    sectionTitle: 'Kiến trúc tổng thể',
    sectionText: 'Express + MongoDB',
    history: [],
    question: 'Vì sao dùng MongoDB?',
  });
  assert.ok(pr.includes('full-stack'));
  assert.ok(!pr.includes('C++ engineer'));
  assert.ok(pr.includes('Never invent'), 'phải cấm bịa chi tiết dự án');
  assert.ok(pr.includes('Vì sao dùng MongoDB?'));
});

t('Phòng phỏng vấn: nhận xét có chữa từng lỗi (mistakes) và câu mẫu ở ngôn ngữ còn lại', () => {
  const card = { id: 'cpp-mem-raii', track: 'cpp', concept: 'What is RAII?', summary: 'x', key_points: ['Resources are tied to object lifetime.'], pitfalls: ['y'] };
  const reply = TASKS.interview_reply.prompt({ card, lang: 'vi', turns: [{ role: 'interviewer', text: 'RAII là gì?' }, { role: 'candidate', text: 'là con trỏ' }], followupsLeft: 0, level: 'easy', step: 1 });
  assert.ok(reply.includes('"mistakes"') && reply.includes('"model_answer_alt"') && reply.includes('natural spoken English'));
  const out = TASKS.interview_reply.validate({ feedback: 'ok', action: 'done', followup: '', review: {
    score: 2, good: 'a', missing: 'b', model_answer: 'RAII gắn tài nguyên với vòng đời đối tượng.', model_answer_alt: 'RAII ties a resource to an object lifetime.',
    mistakes: [{ said: 'là con trỏ', kind: 'wrong', why_vi: 'RAII không phải là con trỏ.', fix_vi: 'RAII là cách gắn tài nguyên vào đối tượng.', fix_en: 'RAII ties resources to objects.', example: '' }],
  } }, { level: 'easy', step: 1, followupsLeft: 0 });
  assert.strictEqual(out.review.mistakes.length, 1);
  assert.strictEqual(out.review.mistakes[0].said, 'là con trỏ');
  assert.strictEqual(out.review.model_answer_alt, 'RAII ties a resource to an object lifetime.');
});

t('Phòng phỏng vấn hiểu track cpp: vai Endava, luật chỉ C++, code ```cpp, mentor C++, tổng kết', () => {
  const card = { id: 'cpp-mem-raii', track: 'cpp', concept: 'What is RAII?', summary: 'x', key_points: ['Resources are tied to object lifetime.'], pitfalls: ['y'] };
  const ask = TASKS.interview_ask.prompt({ card, lang: 'en', level: 'easy', step: 1 });
  assert.ok(ask.includes('Endava') && ask.includes('STRICT SCOPE (C++ ONLY)'));
  assert.ok(!ask.includes('React Native / Android') && !ask.includes('OOP in C++ ONLY'));
  const reply = TASKS.interview_reply.prompt({ card, lang: 'en', turns: [{ role: 'interviewer', text: 'What is RAII?' }], followupsLeft: 0, level: 'easy', step: 1 });
  assert.ok(reply.includes('Endava') && reply.includes('```cpp'));
  const discuss = TASKS.interview_discuss.prompt({ card, lang: 'vi', level: 'easy', turns: [], discuss: [{ role: 'user', text: 'Cho ví dụ?' }] });
  assert.ok(discuss.includes('senior C++ software engineer') && discuss.includes('C++ ONLY'));
  const items = [{ card, turns: [{ role: 'interviewer', text: 'Q?' }, { role: 'candidate', text: 'A.' }] }];
  const sum = TASKS.interview_summary.prompt({ lang: 'en', items });
  assert.ok(sum.includes('Endava') && sum.includes('STRICT SCOPE for track "cpp" cards'));
  // Trộn thẻ cpp với thẻ oop: vai C++ chung; trộn với thẻ rn: vai mobile
  const oop = { id: 'oop-a', track: 'oop', concept: 'c', key_points: [], pitfalls: [] };
  assert.ok(TASKS.interview_summary.prompt({ lang: 'en', items: items.concat([{ card: oop, turns: [] }]) }).includes('C++ / software engineering internship'));
  const rn = { id: 'rn-a', track: 'rn', concept: 'c', key_points: [], pitfalls: [] };
  assert.ok(TASKS.interview_summary.prompt({ lang: 'en', items: items.concat([{ card: rn, turns: [] }]) }).includes('mobile developer internship'));
  // Sửa thẻ cpp qua "Báo lỗi thời": giữ phạm vi C++
  const fix = TASKS.content_fix.prompt({ kind: 'card', item: Object.assign({ applies_to: 'C++', sources: ['https://en.cppreference.com/w/cpp/language/raii'] }, card), note: 'sai', today: '2026-12-03' });
  assert.ok(fix.includes('STRICT SCOPE (track "cpp")'));
});

t('grammar_spot buffer: lọc câu hợp lệ, chống sửa y nguyên và lọc topicId', () => {
  const spec = BUFFER.grammar_spot;
  const input = { n: 2, topics: [{ id: 'bo-sung-mao-tu-a-an-the', title: 'Mạo từ', rule: 'a/an/the' }] };
  const pr = spec.prompt(input);
  assert.ok(pr.includes('bo-sung-mao-tu-a-an-the'));
  const out = spec.validate([
    {
      topicId: 'bo-sung-mao-tu-a-an-the',
      topic: 'Articles',
      segments: ['She hired', 'a experienced dev', 'for the', 'new project.'],
      error_index: 1,
      fixes: ['an experienced dev', 'the experienced devs', 'experienced dev', 'a experience dev'],
      fix_answer: 0,
      explain_vi: 'Dùng an trước âm nguyên âm.',
    },
    {
      topicId: 'id-khong-co',
      topic: 'Same fix rejected',
      segments: ['He', 'go', 'to work', 'daily.'],
      error_index: 1,
      fixes: ['go', 'goes', 'went', 'going'],
      fix_answer: 0, // trùng nguyên đoạn sai -> phải loại
      explain_vi: 'Sai.',
    },
    {
      topicId: 'id-khong-co',
      topic: 'Valid with unknown id',
      segments: ['He', 'go', 'to work', 'every day.'],
      error_index: 1,
      fixes: ['goes', 'going', 'gone', 'are going'],
      fix_answer: 0,
      explain_vi: 'Chủ ngữ số ít thêm es.',
    },
  ], input);
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out[0].topicId, 'bo-sung-mao-tu-a-an-the');
  assert.strictEqual(out[1].topicId, '');
  assert.throws(() => spec.validate([], input));
});

t('grammar_explain, grammar_practice và grammar_check: tier fast và validate chặt', () => {
  const topic = { id: 'inversion-dao-ngu', group: 'Đảo ngữ / nhấn mạnh', title: 'Inversion', rule: 'Not only + Aux + S + V', example: 'Not only is she smart, but she is also kind.', note: 'Đảo trợ động từ.' };
  assert.strictEqual(TASKS.grammar_explain.tier, 'fast');
  assert.strictEqual(TASKS.grammar_practice.tier, 'fast');
  assert.strictEqual(TASKS.grammar_check.tier, 'fast');

  assert.ok(TASKS.grammar_explain.prompt({ topic }).includes('Inversion'));
  const exp = TASKS.grammar_explain.validate({
    summary_vi: 'Đảo ngữ dùng để nhấn mạnh.',
    examples: [{ en: 'Not only did we finish early, but we also stayed under budget.', vi: 'Không những xong sớm mà còn dưới ngân sách.', highlight: 'Not only did we' }],
    vietnamese_mistakes: [{ wrong: 'Not only she is smart.', right: 'Not only is she smart.', why_vi: 'Quên đảo động từ.' }],
    ielts_usage_vi: 'Dùng trong đoạn thân bài Writing Task 2 để nâng điểm cấu trúc câu.',
  });
  assert.strictEqual(exp.examples.length, 1);
  assert.throws(() => TASKS.grammar_explain.validate({ summary_vi: 'Thiếu ví dụ', examples: [], vietnamese_mistakes: [], ielts_usage_vi: 'ok' }));
  // Bản chỉ có toeic_usage_vi (kiểu cũ thời ôn TOEIC) không được nhận là bản IELTS
  assert.throws(() => TASKS.grammar_explain.validate({
    summary_vi: 'Đảo ngữ.', examples: [{ en: 'Not only did we finish.', vi: 'Không những.' }],
    vietnamese_mistakes: [{ wrong: 'a', right: 'b', why_vi: 'c' }], toeic_usage_vi: 'Dùng trong TOEIC Part 5.',
  }));

  const validPractice = {
    items: [
      { type: 'mcq', prompt_vi: 'Chọn đáp án', sentence: 'Not only ____ the budget approved, but the timeline was extended.', options: ['was', 'is', 'were', 'did'], answer: 0, explain_vi: 'Bị động quá khứ đơn.' },
      { type: 'mcq', prompt_vi: 'Chọn đáp án', sentence: 'Rarely ____ such a smooth deployment.', options: ['have we seen', 'we have seen', 'we saw', 'did we saw'], answer: 0, explain_vi: 'Đảo trợ động từ have.' },
      { type: 'fix_error', prompt_vi: 'Sửa lỗi', segments: ['Not only', 'she finished', 'the report,', 'but she also tested it.'], error_index: 1, fixes: ['did she finish', 'she did finish', 'does she finished', 'was she finish'], fix_answer: 0, explain_vi: 'Phải đảo did lên trước she.' },
      { type: 'rewrite', prompt_vi: 'Viết lại câu', original: 'He speaks English and French.', starter: 'Not only', answer: 'Not only does he speak English, but he also speaks French.', accept: ['Not only does he speak English but also French.'], explain_vi: 'Đảo trợ động từ does.' },
      { type: 'write', prompt_vi: 'Viết 1 câu khen đồng nghiệp.', hint_en: 'Not only ... but also ...', sample: 'Not only does Lan write clean code, but she also reviews PRs quickly.' },
    ],
  };
  const prac = TASKS.grammar_practice.validate(validPractice);
  assert.strictEqual(prac.items.length, 5);
  // Thiếu dạng write -> phải báo lỗi
  assert.throws(() => TASKS.grammar_practice.validate({ items: validPractice.items.slice(0, 4) }));

  const chkPrompt = TASKS.grammar_check.prompt({ topic, mode: 'write', prompt_vi: 'Viết 1 câu', sample: 'Not only did we launch on time, but we also gained users.', sentence: 'Not only did we finish, we also saved cost.' });
  assert.ok(chkPrompt.includes('Inversion'));
  const chk = TASKS.grammar_check.validate({ ok: true, used_structure: true, why_vi: 'Đúng cấu trúc đảo ngữ.' }, { sentence: 'Not only did we finish, we also saved cost.', sample: 'Sample.' });
  assert.strictEqual(chk.fixed, 'Not only did we finish, we also saved cost.');
  assert.strictEqual(chk.better, 'Sample.');
  assert.throws(() => TASKS.grammar_check.validate({ ok: true }, { sentence: 'x' }));
});

t('phỏng vấn kiểu mới: interview_ask, interview_reply, interview_reply_project và interview_discuss', () => {
  const card = { id: 'rn-flatlist', track: 'rn', concept: 'FlatList', summary: 'Ảo hóa danh sách.', key_points: ['windowSize'], pitfalls: ['index key'] };
  const askEasy = TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 1 });
  assert.ok(askEasy.includes('EASY'));
  assert.ok(askEasy.includes('Maximum 2 short sentences'));
  assert.ok(askEasy.includes('DEFINITION'));

  const askHard = TASKS.interview_ask.prompt({ card, lang: 'en', level: 'hard', step: 4 });
  assert.ok(askHard.includes('HARD'));
  assert.ok(askHard.includes('SCENARIO'));

  // followup hợp lệ khi còn lượt
  const rFollow = TASKS.interview_reply.validate({ feedback: 'Đúng ý cơ bản.', action: 'followup', followup: 'Vì sao không dùng ScrollView cho 1000 dòng?', review: null }, { level: 'easy', step: 1, maxStep: 3, followupsLeft: 2 });
  assert.strictEqual(rFollow.action, 'followup');
  assert.strictEqual(rFollow.review, null);

  // Hết lượt hỏi vặn mà vẫn trả followup -> lỗi
  assert.throws(() => TASKS.interview_reply.validate({ feedback: 'Ok', action: 'followup', followup: 'Hỏi nữa?', review: null }, { level: 'easy', step: 2, maxStep: 3, followupsLeft: 0 }));
  // Mức Dễ ở bậc 3/3 mà vẫn trả followup -> lỗi
  assert.throws(() => TASKS.interview_reply.validate({ feedback: 'Ok', action: 'followup', followup: 'Hỏi bậc 4?', review: null }, { level: 'easy', step: 3, maxStep: 3, followupsLeft: 1 }));
  // action done mà thiếu review -> lỗi
  assert.throws(() => TASKS.interview_reply.validate({ feedback: 'Xong câu.', action: 'done', followup: '' }, { level: 'easy', step: 2, maxStep: 3, followupsLeft: 0 }));

  // action done kèm đầy đủ review -> hợp lệ
  const rDone = TASKS.interview_reply.validate({
    feedback: 'Bạn nắm được ý chính.',
    action: 'done',
    followup: '',
    review: {
      score: 4,
      good: 'Nêu đúng FlatList chỉ render item gần màn hình.',
      missing: 'Chưa nhắc keyExtractor ổn định.',
      rewrite: 'FlatList ảo hóa danh sách nên chỉ render item trong vùng nhìn thấy, và cần keyExtractor ổn định để tránh render sai.',
      model_answer: 'FlatList chỉ render các phần tử gần viewport nhờ VirtualizedList, giúp tiết kiệm RAM với danh sách dài.',
    },
  }, { level: 'easy', step: 2, maxStep: 3, followupsLeft: 0 });
  assert.strictEqual(rDone.action, 'done');
  assert.strictEqual(rDone.review.score, 4);

  // Nhận xét kiểu mới (28/11): không bắt buộc rewrite; có thêm example (ví dụ đời thường) và code (khối ```)
  const rMoi = TASKS.interview_reply.validate({
    feedback: 'Ổn rồi.', action: 'done', followup: '',
    review: { score: 3, good: 'Bạn đúng: interceptor là lớp trung gian.', missing: 'Bạn nghĩ interceptor kiểm tra token, thật ra server mới kiểm tra.', example: 'Giống bảo vệ chỉ đưa thẻ, còn phòng nhân sự mới kiểm tra thẻ.', model_answer: 'Interceptor tự gắn token vào mọi request.', code: '```ts\nconfig.headers.Authorization = token\n```' },
  }, { level: 'easy', step: 2, maxStep: 3, followupsLeft: 0 });
  assert.deepStrictEqual([rMoi.review.rewrite, rMoi.review.example.slice(0, 9), rMoi.review.code.slice(0, 5)], ['', 'Giống bảo', '```ts']);
  const pReply = TASKS.interview_reply.prompt({ card, lang: 'vi', turns: [{ role: 'interviewer', text: 'Q?' }, { role: 'candidate', text: 'A.' }], followupsLeft: 0, level: 'easy', step: 2 });
  assert.ok(pReply.includes('EXPLANATION STYLE') && pReply.includes('absolutely no advanced details') && pReply.includes('"example"'));
  assert.ok(!pReply.includes('"rewrite"'), 'không còn bắt AI viết thêm "câu viết lại" trùng với đáp án mẫu');

  // interview_discuss cho cả thẻ thường và dự án: dùng model mạnh, đổi cách khi người học chưa hiểu
  assert.strictEqual(TASKS.interview_discuss.tier, 'strong');
  const dCard = TASKS.interview_discuss.prompt({ card, lang: 'vi', level: 'easy', turns: [{ role: 'interviewer', text: 'FlatList là gì?' }], review: rDone.review, discuss: [{ role: 'user', text: 'Ảo hóa nghĩa là gì?' }] });
  assert.ok(dCard.includes('FlatList'));
  assert.ok(dCard.includes('Ảo hóa nghĩa là gì?'));
  assert.ok(dCard.includes('the previous explanation FAILED') && dCard.includes('Code language for any example: ts'));

  const dProj = TASKS.interview_discuss.prompt({
    card: { id: 'project:a.ts#0', track: 'project', concept: 'a.ts', file: 'a.ts', chunk: 0 },
    project: { name: 'xom-lay' },
    excerpt: { file: 'a.ts', start: 1, end: 10, totalLines: 10, index: 0, total: 1, text: 'function start() {}' },
    lang: 'vi', level: 'medium', turns: [], discuss: [{ role: 'user', text: 'Giải thích hàm start?' }],
  });
  assert.ok(dProj.includes('function start()'));

  const dOut = TASKS.interview_discuss.validate({ reply: 'Ảo hóa nghĩa là chỉ giữ các item quanh màn hình.', follow_hint: 'Bạn muốn xem ví dụ keyExtractor không?' });
  assert.strictEqual(dOut.follow_hint, 'Bạn muốn xem ví dụ keyExtractor không?');
  assert.throws(() => TASKS.interview_discuss.validate({ reply: '' }));

  // Track OOP chỉ hỏi, chấm, bàn luận và sửa thẻ theo C++ (không nhắc ngôn ngữ khác như Kotlin/Java/TypeScript)
  const oopCard = {
    id: 'oop-pillars',
    track: 'oop',
    concept: 'Bốn tính chất của OOP trong C++',
    summary: 'Đóng gói, trừu tượng, kế thừa, đa hình trong C++.',
    key_points: ['virtual và override'],
    pitfalls: ['Quên virtual destructor'],
    applies_to: 'C++ (C++17/20)',
  };
  const oopAsk = TASKS.interview_ask.prompt({ card: oopCard, lang: 'vi', level: 'easy', step: 1 });
  assert.ok(oopAsk.includes('OOP in C++ ONLY'));
  assert.ok(oopAsk.includes('C++17/20'));
  assert.ok(!oopAsk.includes('React Native / Android'));
  const oopReply = TASKS.interview_reply.prompt({ card: oopCard, lang: 'vi', turns: [{ role: 'interviewer', text: 'Đa hình là gì?' }], followupsLeft: 1, level: 'easy', step: 1 });
  assert.ok(oopReply.includes('OOP in C++ ONLY'));
  const oopDiscuss = TASKS.interview_discuss.prompt({ card: oopCard, lang: 'vi', level: 'easy', turns: [], discuss: [{ role: 'user', text: 'Cho ví dụ virtual?' }] });
  assert.ok(oopDiscuss.includes('senior C++ software engineer'));
  assert.ok(oopDiscuss.includes('OOP in C++ ONLY'));
  const oopSummary = TASKS.interview_summary.prompt({ lang: 'vi', items: [{ card: oopCard, turns: [{ role: 'interviewer', text: 'Q?' }, { role: 'candidate', text: 'A.' }] }] });
  assert.ok(oopSummary.includes('STRICT SCOPE for track "oop" cards'));
  assert.ok(oopSummary.includes('C++ / software engineering internship'));
  const oopFix = TASKS.content_fix.prompt({ kind: 'card', item: oopCard, note: 'Bổ sung ví dụ C++', today: '2026-11-28' });
  assert.ok(oopFix.includes('STRICT SCOPE (track "oop")'));
  assert.ok(oopFix.includes('en.cppreference.com'));
});

t('phỏng vấn dùng lịch sử thẻ: hỏi lại đúng chỗ còn thiếu, nhận xét nói rõ đã sửa được chưa', () => {
  const card = { id: 'oop-solid', track: 'oop', concept: 'SOLID', summary: 'Năm nguyên tắc thiết kế', sources: [] };
  const turns = [{ role: 'interviewer', text: 'SRP là gì?' }, { role: 'candidate', text: 'Mỗi lớp một hàm' }];
  const history = { n: 2, last: 2, misses: ['Nhầm SRP là mỗi lớp chỉ có một hàm'], hoiLai: ['Chưa hiểu lời giải thích, đã bấm "Giải thích lại thật dễ hiểu"'] };
  const ask = TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 1, avoid: [], history });
  assert.ok(ask.includes('Nhầm SRP là mỗi lớp chỉ có một hàm'));
  assert.ok(ask.includes('checks whether the FIRST gap'));
  assert.ok(ask.includes('practiced 2 time(s)'));
  // Lần trước làm tốt (không còn lỗi): hỏi góc mới
  const askGood = TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 2, avoid: [], history: { n: 3, last: 5, misses: [], hoiLai: [] } });
  assert.ok(askGood.includes('NEW angle'));
  // Không có lịch sử: không thêm gì
  const askNew = TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 1, avoid: [] });
  assert.ok(!askNew.includes('Learning history'));
  assert.ok(!TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 1, history: { n: 0, misses: [], hoiLai: [] } }).includes('Learning history'));
  const rep = TASKS.interview_reply.prompt({ card, lang: 'vi', level: 'easy', step: 1, maxStep: 3, turns, followupsLeft: 1, history });
  assert.ok(rep.includes('Earlier gaps'));
  assert.ok(rep.includes('Lần trước bạn còn thiếu'));
  assert.ok(rep.includes('asked again: Chưa hiểu lời giải thích'));
  const repEn = TASKS.interview_reply.prompt({ card, lang: 'en', level: 'easy', step: 1, maxStep: 3, turns, followupsLeft: 1, history });
  assert.ok(repEn.includes('Last time you missed'));
  assert.ok(!TASKS.interview_reply.prompt({ card, lang: 'vi', level: 'easy', step: 1, maxStep: 3, turns, followupsLeft: 1, history: { n: 3, last: 5, misses: [], hoiLai: [] } }).includes('Earlier gaps'));
  // Câu hỏi về dự án cũng nhận lịch sử
  const proj = { name: 'kltn', readme: '' };
  const excerpt = { file: 'a.ts', start: 1, end: 3, totalLines: 3, total: 1, index: 0, text: 'const a = 1' };
  assert.ok(TASKS.interview_ask_project.prompt({ project: proj, excerpt, lang: 'vi', level: 'easy', step: 1, avoid: [], history }).includes('Gaps found last time'));
  assert.ok(TASKS.interview_reply_project.prompt({ project: proj, excerpt, lang: 'vi', level: 'easy', step: 1, maxStep: 3, turns, followupsLeft: 0, history }).includes('Earlier gaps'));
  // Dữ liệu lạ không làm hỏng prompt
  assert.ok(!TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 1, history: 'abc' }).includes('Learning history'));
  const dai = TASKS.interview_ask.prompt({ card, lang: 'vi', level: 'easy', step: 1, history: { n: 1, misses: ['x'.repeat(1000), 5, '', 'b', 'c', 'd'] } });
  assert.ok(!dai.includes('x'.repeat(241)));
  assert.ok(!dai.includes('"d"'));
});

t('học từ mới: BUFFER.new_word_cards (lô 5) và TASKS.word_learn (tier fast, kèm gợi ý gốc từ)', () => {
  assert.strictEqual(BUFFER.new_word_cards.batch, 5);
  assert.strictEqual(TASKS.word_learn.tier, 'fast');
  assert.strictEqual(TASKS.word_learn.etymology, true);

  const input = {
    words: [
      { id: 'retain_v', word: 'retain', album: 'TOEIC · 1' },
      { id: 'invoice_n', word: 'invoice', album: 'TOEIC · 1' },
    ],
    etymology: [
      { target: 'retain', match: 'exact', root: 'TAIN / TEN (Giữ)', breakdown: 're- + tain', sampleWord: 'retain', logic: 'giữ lại ở phía sau' },
    ],
  };
  const pr = TASKS.word_learn.prompt(input);
  assert.ok(pr.includes('retain_v'));
  assert.ok(pr.includes('TAIN / TEN'));
  assert.ok(pr.length < 25000);

  const prNoEty = TASKS.word_learn.prompt({ words: input.words });
  assert.ok(!prNoEty.includes('Etymology Notebook'));

  const validCard = {
    wordId: 'retain_v',
    word: 'retain',
    ipa: '/rɪˈteɪn/',
    pos: 'verb',
    meaning_vi: 'giữ lại, duy trì',
    definition_en: 'to keep or continue to have something',
    guess_sentence: 'The firm offered bonuses to retain experienced engineers.',
    distractors_vi: ['hủy bỏ hợp đồng', 'phân phối hàng hóa', 'đề xuất ý tưởng'],
    mnemonic_vi: 're- (lại) + tain (giữ) → giữ lại không để mất.',
    etymology_vi: 're- (lại) + tain (nắm giữ)',
    word_family: [{ pos: 'noun', word: 'retention', meaning_vi: 'sự giữ chân' }],
    collocations: [{ en: 'retain customers', vi: 'giữ chân khách hàng' }],
    examples: [{ en: 'Good leadership helps retain top talent.', vi: 'Lãnh đạo tốt giúp giữ chân nhân tài.' }],
    synonyms: ['keep', 'preserve'],
    antonyms: ['lose'],
    check_fill: {
      sentence: 'We need clear policies to ____ skilled staff.',
      options: ['retain', 'cancel', 'export', 'borrow'],
      answer: 0,
      explain_vi: 'retain staff = giữ chân nhân sự.',
    },
  };
  const badCard = Object.assign({}, validCard, { wordId: 'invoice_n', word: 'invoice', check_fill: { sentence: 'No blank here', options: ['a', 'b', 'c', 'd'], answer: 0, explain_vi: 'x' } });
  const out = TASKS.word_learn.validate([validCard, badCard, validCard], input);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].wordId, 'retain_v');
  assert.strictEqual(out[0].distractors_vi.length, 3);
  assert.strictEqual(out[0].check_fill.answer, 0);
  assert.throws(() => TASKS.word_learn.validate([badCard], input));
});

t('dsa_review: tier strong, dựng prompt gọn và validate đủ độ phức tạp + 2 câu hỏi vặn', () => {
  const spec = TASKS.dsa_review;
  assert.strictEqual(spec.tier, 'strong');
  const input = {
    problem: { id: 'two-sum', title: 'Tìm cặp số có tổng cho trước', difficulty: 'easy', tags: ['array-hash'], fn: 'twoSum', params: ['nums', 'target'], statement: 'Tìm hai chỉ số có tổng bằng target.' },
    lang: 'js',
    code: 'function twoSum(nums, target) { const m = new Map(); for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); } }',
    verdict: 'Accepted',
    passed: 11,
    total: 11,
    triggerReason: 'accepted',
  };
  const pr = spec.prompt(input);
  assert.ok(pr.includes('two-sum'));
  assert.ok(pr.includes('Accepted'));
  assert.ok(pr.length < 25000);

  const prCpp = spec.prompt(Object.assign({}, input, {
    lang: 'cpp',
    problem: Object.assign({}, input.problem, { cpp: { params: ['vector<int>', 'int'], return: 'vector<int>' } }),
  }));
  assert.ok(prCpp.includes('Language: C++17'));
  assert.ok(prCpp.includes('vector<int> twoSum(vector<int> nums, int target)'));

  const valid = spec.validate({
    summary_vi: 'Lời giải dùng Hash Map đạt O(n), xử lý sạch và đúng mọi biên.',
    time_complexity: 'O(n)',
    space_complexity: 'O(n)',
    complexity_note_vi: 'Duyệt mảng một lần và lưu tối đa n phần tử vào Map.',
    code_quality_vi: ['Đặt tên biến rõ ràng.', 'Tránh dùng 2 vòng lặp O(n²).'],
    better_approach_vi: 'Đã đạt độ phức tạp thời gian tối ưu O(n); nếu mảng đã sắp xếp có thể dùng hai con trỏ O(1) bộ nhớ.',
    interview_questions: [
      { q_vi: 'Nếu mảng đã sắp xếp sẵn thì tối ưu bộ nhớ thành O(1) thế nào?', hint_vi: 'Dùng hai con trỏ l và r.' },
      { q_vi: 'Nếu đề yêu cầu trả về tất cả các cặp không trùng giá trị thì sửa ra sao?', hint_vi: 'Sắp xếp rồi bỏ qua giá trị lặp.' },
    ],
    weak_concepts: ['edge case return value'],
  });
  assert.strictEqual(valid.time_complexity, 'O(n)');
  assert.strictEqual(valid.interview_questions.length, 2);

  // Thiếu 2 câu hỏi vặn hoặc thiếu độ phức tạp -> phải báo lỗi
  assert.throws(() => spec.validate({
    summary_vi: 'OK', time_complexity: 'O(n)', space_complexity: 'O(n)',
    code_quality_vi: ['Tốt'], better_approach_vi: 'Tối ưu',
    interview_questions: [{ q_vi: 'Chỉ có 1 câu' }],
  }));
  assert.throws(() => spec.validate({ summary_vi: 'Thiếu complexity' }));
});

t('mục 7: kotlin_lesson, kotlin_quiz (buffer + task), kotlin_review (strong) và project_mentor (strong)', () => {
  const mod = { id: 'kt-m02-null-safety', title: 'Null safety', summary: '?, ?., ?:, !!', objectives: ['Tránh !!'] };
  const cards = [{ id: 'kt-null-safety', concept: 'Null safety', summary: 'String vs String?', key_points: ['?.', '?:'], pitfalls: ['!!'] }];

  // 1. kotlin_lesson (tier fast)
  assert.strictEqual(TASKS.kotlin_lesson.tier, 'fast');
  const lp = TASKS.kotlin_lesson.prompt({ module: mod, cards, turns: [] });
  assert.ok(lp.includes('Null safety') && lp.length < 25000);
  const lOut = TASKS.kotlin_lesson.validate({ reply: 'Trong Kotlin String khác String?.', code: 'val s: String? = null', question: 'Theo bạn s?.length trả về gì?', done: false, takeaways: [], quick_replies: ['Trả về null', 'Ném lỗi'] });
  assert.strictEqual(lOut.done, false);
  assert.strictEqual(lOut.quick_replies.length, 2);
  assert.throws(() => TASKS.kotlin_lesson.validate({ reply: 'Chưa xong nhưng quên câu hỏi', done: false, question: '' }));
  const lDone = TASKS.kotlin_lesson.validate({ reply: 'Tuyệt vời!', done: true, takeaways: ['Dùng ?. và ?: thay cho !!'] });
  assert.strictEqual(lDone.done, true);
  assert.strictEqual(lDone.question, '');

  // 2. kotlin_quiz (BUFFER + TASKS, tier fast)
  assert.strictEqual(TASKS.kotlin_quiz.tier, 'fast');
  assert.strictEqual(BUFFER.kotlin_quiz.batch, 5);
  const qp = BUFFER.kotlin_quiz.prompt({ n: 5, module: mod, cards, avoid: [] });
  assert.ok(qp.includes('kt-m02-null-safety') && qp.length < 25000);
  const qOut = BUFFER.kotlin_quiz.validate([
    { moduleId: 'kt-m02-null-safety', cardId: 'kt-null-safety', topic: 'Elvis', code: 'val s: String? = null\nprintln(s?.length ?: 0)', question_vi: 'In ra gì?', options: ['0', 'null', '-1', 'Lỗi'], answer: 0, explain_vi: 'Elvis trả 0.' },
    { moduleId: 'kt-m02-null-safety', cardId: 'kt-null-safety', topic: 'Trùng đáp án', code: 'println(1)', question_vi: 'In gì?', options: ['1', '1', '2', '3'], answer: 0, explain_vi: 'Sai.' },
  ], { module: mod, cards });
  assert.strictEqual(qOut.length, 1);
  assert.strictEqual(qOut[0].cardId, 'kt-null-safety');
  assert.throws(() => BUFFER.kotlin_quiz.validate([], { module: mod, cards }));

  // 3. kotlin_review (tier strong)
  assert.strictEqual(TASKS.kotlin_review.tier, 'strong');
  const rp = TASKS.kotlin_review.prompt({ module: mod, exercise: { title: 'Test', prompt_vi: 'Viết hàm không dùng !!', requirements: ['Không !!'] }, cards, code: 'fun main() { println("hi") }' });
  assert.ok(rp.includes('Viết hàm không dùng !!') && rp.length < 25000);
  const rOut = TASKS.kotlin_review.validate({
    passed: true,
    score: 5,
    summary_vi: 'Code sạch, dùng an toàn ?. và ?:.',
    correctness_vi: 'Biên dịch tốt, không có nguy cơ NPE.',
    issues: [],
    idiomatic_tips_vi: ['Có thể dùng takeIf cho chuỗi trống.'],
    improved_code: 'fun main() { println("ok") }',
    next_challenge_vi: 'Thử thêm kiểm tra email hợp lệ.',
  });
  assert.strictEqual(rOut.passed, true);
  assert.strictEqual(rOut.score, 5);
  assert.throws(() => TASKS.kotlin_review.validate({ passed: true, summary_vi: 'Thiếu improved_code' }));

  // 4. project_mentor (tier strong, mentor: true)
  assert.strictEqual(TASKS.project_mentor.tier, 'strong');
  assert.strictEqual(TASKS.project_mentor.mentor, true);
  const mInput = {
    projectId: 'rn-project-2',
    trackTitle: 'Project React Native 2',
    projectGoal: 'App học từ vựng offline-first',
    milestoneId: 'rn2-m1',
    milestones: [{ id: 'rn2-m1', title: 'Khung Expo Router', doneWhen: 'Chạy 4 tab', done: false }],
    projectBundle: { name: 'rn-vocab', tree: ['package.json', 'app/_layout.tsx'], files: [{ path: 'package.json', ok: true, lines: 20, excerpt: '{"name":"rn-vocab"}', truncated: false }] },
  };
  const mp = TASKS.project_mentor.prompt(mInput);
  assert.ok(mp.includes('rn-vocab') && mp.includes('app/_layout.tsx') && mp.length < 25000);
  const mOut = TASKS.project_mentor.validate({
    summary_vi: 'Dự án mới có khung khởi tạo ban đầu.',
    milestone_status: [
      { id: 'rn2-m1', status: 'in_progress', note_vi: 'Đã có package.json và _layout.tsx.' },
      { id: 'id-bia', status: 'done', note_vi: 'Bị lọc bỏ.' },
    ],
    strengths_vi: ['Cấu trúc thư mục gọn.'],
    gaps_vi: ['Chưa thấy schema SQLite.'],
    next_steps_vi: [{ step: 'Tạo tầng SQLite', detail_vi: 'Tạo src/db/schema.ts dùng expo-sqlite.' }],
    interview_tip_vi: 'Nhấn mạnh lý do chọn SQLite thay AsyncStorage.',
  }, mInput);
  assert.strictEqual(mOut.milestone_status.length, 1);
  assert.strictEqual(mOut.milestone_status[0].id, 'rn2-m1');
  assert.strictEqual(mOut.next_steps_vi.length, 1);
  assert.throws(() => TASKS.project_mentor.validate({ summary_vi: 'Thiếu next_steps', next_steps_vi: [] }, mInput));
});

t('Đợt J: content_fix (tier strong, prompt gọn dưới 25k, validate schema & chặn đổi id / trường cấm DSA)', () => {
  const spec = TASKS.content_fix;
  assert.strictEqual(spec.tier, 'strong');

  const card = {
    id: 'rn-flatlist',
    track: 'rn',
    concept: 'FlatList',
    summary: 'Ảo hóa danh sách dài.',
    key_points: ['windowSize', 'keyExtractor'],
    pitfalls: ['index làm key'],
    applies_to: 'React Native 0.74',
    sources: ['https://reactnative.dev/docs/flatlist'],
    verified: '2026-01-01',
  };
  const cardInput = {
    kind: 'card',
    item: card,
    note: 'Cập nhật applies_to sang React Native 0.76+ theo docs chính thức.',
    today: '2026-11-28',
    meta: { tracks: { rn: 'React Native' } },
    validateCtx: { tracks: { rn: 'React Native' }, strict: true },
  };
  const prCard = spec.prompt(cardInput);
  assert.ok(prCard.includes('rn-flatlist'));
  assert.ok(prCard.includes('2026-11-28'));
  assert.ok(prCard.length < 25000);

  // verdict: update hợp lệ -> tự đặt verified = today
  const updCard = spec.validate({
    verdict: 'update',
    item: Object.assign({}, card, { applies_to: 'React Native 0.76+' }),
    changes_vi: ['Cập nhật phiên bản áp dụng lên React Native 0.76+.'],
    sources: ['https://reactnative.dev/docs/flatlist'],
    reason_vi: 'Đã cập nhật phiên bản theo tài liệu chính thức.',
  }, cardInput);
  assert.strictEqual(updCard.verdict, 'update');
  assert.strictEqual(updCard.item.id, 'rn-flatlist');
  assert.strictEqual(updCard.item.verified, '2026-11-28');

  // verdict: need_info và no_change hợp lệ
  const needInfo = spec.validate({
    verdict: 'need_info',
    item: null,
    changes_vi: [],
    sources: [],
    reason_vi: 'Bạn hãy dán link release notes chính thức để kiểm tra phiên bản mới.',
  }, cardInput);
  assert.strictEqual(needInfo.verdict, 'need_info');
  assert.strictEqual(needInfo.item, null);

  const noChg = spec.validate({
    verdict: 'no_change',
    item: null,
    changes_vi: [],
    sources: ['https://reactnative.dev/docs/flatlist'],
    reason_vi: 'Nội dung thẻ hiện vẫn chính xác.',
  }, cardInput);
  assert.strictEqual(noChg.verdict, 'no_change');

  // Chặn đổi id, chặn nguồn http://, chặn thiếu changes_vi
  assert.throws(() => spec.validate({
    verdict: 'update',
    item: Object.assign({}, card, { id: 'rn-flatlist-new' }),
    changes_vi: ['Đổi id'],
    sources: ['https://reactnative.dev/docs/flatlist'],
    reason_vi: 'Sai',
  }, cardInput));
  assert.throws(() => spec.validate({
    verdict: 'update',
    item: Object.assign({}, card, { applies_to: 'RN 0.76' }),
    changes_vi: ['Sửa'],
    sources: ['http://blog.example.com/rn'],
    reason_vi: 'Nguồn không phải https',
  }, cardInput));
  assert.throws(() => spec.validate({
    verdict: 'update',
    item: Object.assign({}, card, { applies_to: 'RN 0.76' }),
    changes_vi: [],
    sources: ['https://reactnative.dev/docs/flatlist'],
    reason_vi: 'Thiếu changes_vi',
  }, cardInput));

  // Bài DSA thật kèm ghi chú tối đa 4.000 ký tự: prompt không nhét solution_js/tests và dưới 25.000 ký tự
  const root = path.join(__dirname, '..');
  const dsaDoc = JSON.parse(fs.readFileSync(path.join(root, 'data', 'dsa', 'problems.json'), 'utf8'));
  const dsaProb = dsaDoc.problems[0];
  const dsaInput = {
    kind: 'dsa',
    item: dsaProb,
    note: 'Làm rõ ràng buộc mảng. ' + 'x'.repeat(4000),
    today: '2026-11-28',
    validateCtx: { strict: true },
  };
  const prDsa = spec.prompt(dsaInput);
  assert.ok(prDsa.length < 25000, 'prompt content_fix DSA quá dài: ' + prDsa.length);
  // Tên trường "solution_js" được nhắc trong danh sách CẤM sửa; cái không được có là CODE lời giải và test.
  assert.ok(!prDsa.includes(String(dsaProb.solution_js || '').slice(0, 60)), 'prompt DSA không nên nhét code solution_js');
  assert.ok(!prDsa.includes('"tests"' + ':'), 'prompt DSA không nên nhét bộ test');

  // Chặn AI sửa trường cấm của DSA (tests, fn, solution_js)
  assert.throws(() => spec.validate({
    verdict: 'update',
    item: { id: dsaProb.id, title: dsaProb.title, statement: dsaProb.statement, constraints: dsaProb.constraints, hints: dsaProb.hints, fn: 'hackedFn' },
    changes_vi: ['Đổi tên hàm'],
    sources: [],
    reason_vi: 'Cấm',
  }, dsaInput));
  assert.throws(() => spec.validate({
    verdict: 'update',
    item: { id: dsaProb.id, title: dsaProb.title, statement: dsaProb.statement, constraints: dsaProb.constraints, hints: dsaProb.hints, tests: [] },
    changes_vi: ['Xóa test'],
    sources: [],
    reason_vi: 'Cấm',
  }, dsaInput));

  // Sửa 4 trường hợp lệ của DSA -> giữ nguyên tests & solution_js từ item gốc
  const okDsa = spec.validate({
    verdict: 'update',
    item: {
      id: dsaProb.id,
      title: dsaProb.title,
      statement: dsaProb.statement + '\n\nGhi chú thêm cho rõ ràng.',
      constraints: dsaProb.constraints,
      hints: dsaProb.hints,
    },
    changes_vi: ['Bổ sung một dòng giải thích cuối đề bài.'],
    sources: [],
    reason_vi: 'Làm rõ đề bài.',
  }, dsaInput);
  assert.strictEqual(okDsa.item.fn, dsaProb.fn);
  assert.deepStrictEqual(okDsa.item.tests, dsaProb.tests);
  assert.strictEqual(okDsa.item.solution_js, dsaProb.solution_js);
});

t('Đợt L: grammar_discuss (tier fast, hỗ trợ ngữ pháp + đặt câu từ vựng, validate chặt)', () => {
  const spec = TASKS.grammar_discuss;
  assert.strictEqual(spec.tier, 'fast');

  const topic = {
    id: 'inversion-dao-ngu',
    group: 'Đảo ngữ / nhấn mạnh',
    title: 'Inversion (Đảo ngữ)',
    rule: 'Not only + Aux + S + V, but S + also + V',
    example: 'Not only did she finish on time, but she also mentored new hires.',
    note: 'Đảo trợ động từ lên trước chủ ngữ.',
  };
  const pr = spec.prompt({
    topic,
    question: {
      mode: 'write',
      prompt_vi: 'Viết 1 câu về đồng nghiệp vừa hoàn thành dự án đúng hạn vừa hỗ trợ thành viên mới, dùng Not only…',
      hint_en: 'Not only did ... but ... also ...',
      sample: 'Not only did Minh complete the project on time, but he also supported new team members.',
    },
    sentence: 'Not only did Phuc complete the project in time, but he also helped me a lot with my course-work',
    result: {
      ok: false,
      used_structure: true,
      fixed: 'Not only did Phuc complete the project on time, but he also supported new team members.',
      why_vi: 'Đúng cấu trúc đảo ngữ nhưng dùng in time thay vì on time và lệch ý đề đồng nghiệp.',
      better: 'Not only did Phuc finish the project on time, but he also guided the new interns.',
    },
    discuss: [
      { role: 'user', text: 'in time sai hẳn hay chỉ kém tự nhiên?' },
    ],
  });
  assert.ok(pr.includes('Inversion'));
  assert.ok(pr.includes('Not only did Phuc complete the project in time'));
  assert.ok(pr.includes('in time sai hẳn hay chỉ kém tự nhiên?'));
  assert.ok(pr.includes('NEVER be defensive') || pr.includes('acknowledge'));
  assert.ok(pr.length < 25000);

  // Chế độ Đặt câu từ vựng (truyền word thay vì topic)
  const prVocab = spec.prompt({
    word: { word: 'reimburse', pos: 'verb', meaning: 'hoàn trả chi phí' },
    question: { mode: 'sentence', prompt_vi: 'Đặt 1 câu tiếng Anh dùng từ "reimburse".' },
    sentence: 'The company will reimburse me the flight ticket.',
    result: { ok: false, fixed: 'The company will reimburse me for the flight ticket.', why_vi: 'Thiếu giới từ for.', better: 'Our finance team will reimburse you for all travel expenses.' },
    discuss: [{ role: 'user', text: 'Bỏ for có sai ngữ pháp không?' }],
  });
  assert.ok(prVocab.includes('reimburse'));
  assert.ok(prVocab.includes('Bỏ for có sai ngữ pháp không?'));

  const valid = spec.validate({
    reply: '  "In time" không sai ngữ pháp, nhưng nghĩa là kịp lúc trước khi quá muộn; còn đúng hạn (deadline) nên dùng "on time". Ví dụ: He finished the project on time.  ',
    follow_hint: '  Bạn muốn xem thêm ví dụ phân biệt on time và in time không?  ',
  });
  assert.strictEqual(valid.reply, '"In time" không sai ngữ pháp, nhưng nghĩa là kịp lúc trước khi quá muộn; còn đúng hạn (deadline) nên dùng "on time". Ví dụ: He finished the project on time.');
  assert.strictEqual(valid.follow_hint, 'Bạn muốn xem thêm ví dụ phân biệt on time và in time không?');

  const noHint = spec.validate({ reply: 'Đúng ngữ pháp rồi, chỉ cần chỉnh lại ý cho sát đề.' });
  assert.strictEqual(noHint.follow_hint, '');

  assert.throws(() => spec.validate({ reply: '   ', follow_hint: 'abc' }));
  assert.throws(() => spec.validate(null));
});

t('chấm theo mức hiểu: phỏng vấn chỉ chấm điều đã hỏi, có thang điểm; đặt câu chấm theo nghĩa', () => {
  const card = { id: 'oop-solid', track: 'oop', concept: 'SOLID', summary: 's', key_points: ['a', 'b', 'c'], pitfalls: [], sources: [] };
  const turns = [{ role: 'interviewer', text: 'SRP là gì?' }, { role: 'candidate', text: 'mỗi class lo một việc thôi' }];
  const rep = TASKS.interview_reply.prompt({ card, lang: 'vi', level: 'easy', step: 1, maxStep: 3, turns, followupsLeft: 1 });
  assert.ok(rep.includes('Grade ONLY what was actually asked') && rep.includes('not a checklist'));
  assert.ok(rep.includes('5 = correct core idea') && rep.includes('speech-to-text'));
  assert.ok(!rep.includes('(the reference truth)'));
  const proj = TASKS.interview_reply_project.prompt({ project: { name: 'x', readme: '' }, excerpt: { file: 'a.ts', start: 1, end: 2, totalLines: 2, total: 1, index: 0, text: 'const a = 1' }, lang: 'vi', level: 'easy', step: 1, maxStep: 3, turns, followupsLeft: 0 });
  assert.ok(proj.includes('Grade ONLY what was actually asked') && proj.includes('code excerpt'));
  const sum = TASKS.interview_summary.prompt({ lang: 'vi', items: [{ card, turns }] });
  assert.ok(sum.includes('Grade ONLY what was actually asked') && sum.includes('EACH question separately'));
  // Nhận xét nói "không có thiếu sót lớn" mà chấm 3 → nâng lên 4
  const v = TASKS.interview_reply.validate({ feedback: 'Ổn', action: 'done', followup: '', review: { score: 3, good: 'Đúng ý', missing: 'Không có thiếu sót lớn.', model_answer: 'x' } }, { level: 'easy', step: 1, maxStep: 3, followupsLeft: 0 });
  assert.strictEqual(v.review.score, 4);
  const v2 = TASKS.interview_reply.validate({ feedback: 'Ổn', action: 'done', followup: '', review: { score: 2, good: 'Chưa có ý đúng.', missing: 'Bạn nhầm X với Y.', model_answer: 'x' } }, { level: 'easy', step: 1, maxStep: 3, followupsLeft: 0 });
  assert.strictEqual(v2.review.score, 2);
  assert.ok(TASKS.grade_sentence.prompt({ word: 'reimburse', sentence: 'The company will reimburse you.' }).includes('Judge meaning generously'));
});

t('grade_sentence: có ý tiếng Việt thì sửa theo ý, không có thì AI phải ghi đang hiểu câu thế nào', () => {
  const T = TASKS.grade_sentence;
  const base = { word: 'a noticeable exception', pos: 'phrase', meaning: 'một ngoại lệ đáng chú ý', sentence: 'They have a noticeable exception.' };
  const no = T.prompt(base), yes = T.prompt(Object.assign({ intent: ' các bạn đó được miễn thi ' }, base));
  assert.ok(no.includes('did not say what they meant') && no.includes('"understood_vi"'));
  assert.ok(yes.includes('"""các bạn đó được miễn thi"""') && !yes.includes('understood_vi') && !yes.includes('did not say'));
  const out = () => ({ ok: false, fixed: 'x', why_vi: 'y', understood_vi: ' các bạn đó bị cấm thi ' });
  assert.strictEqual(T.validate(out(), base).understood_vi, 'các bạn đó bị cấm thi');
  assert.strictEqual(T.validate(out(), Object.assign({ intent: 'miễn thi' }, base)).understood_vi, '');
  assert.strictEqual(T.validate({ ok: true, why_vi: 'y' }, base).understood_vi, '', 'AI bỏ sót thì để trống, không báo lỗi');
});

t('kotlin_variant: bài ôn MỚI cùng kiến thức, đúng định dạng, chặn code đụng file/mạng/hệ thống', () => {
  const T = TASKS.kotlin_variant;
  assert.strictEqual(T.tier, 'strong');
  const p = T.prompt({ base: { id: 'c01-l04-e1', title: 'Xếp loại', prompt: 'p', starter: 's', tests: [{ expr: 'grade(9)', expect: '"Giỏi"' }], solution: 'x', level: 2 }, lesson: { title: 'if và when', concepts: ['when'] }, learned: ['val', 'when'], avoid: ['Bài ôn 1'], retryNote: 'not accepted' });
  assert.ok(p.includes('genuinely DIFFERENT problem') && p.includes('WITHOUT imports') && p.includes('Bài ôn 1') && p.includes('failed automatic verification'));
  const good = { title: 'Tính phí', prompt: 'Viết `fee(x: Int): Int`', starter: 'fun fee(x: Int) = 0', solution: 'fun fee(x: Int) = x * 2', tests: [{ name: 'a', expr: 'fee(2)', expect: '4' }, { expr: 'fee(0)', expect: '0', hidden: true }, { stdin: '1', stdout: '2' }], hints: ['a', 'b', 'c'] };
  const v = T.validate(good);
  assert.strictEqual(v.tests.length, 3);
  assert.strictEqual(v.tests[1].name, 'test 2');
  assert.strictEqual(v.tests[1].hidden, true);
  assert.throws(() => T.validate(Object.assign({}, good, { hints: ['a'] })), /3 gợi ý/);
  assert.throws(() => T.validate(Object.assign({}, good, { tests: [good.tests[0]] })), /2 test/);
  assert.throws(() => T.validate(Object.assign({}, good, { solution: 'fun fee(x: Int): Int { java.io.File("a").delete(); return x * 2 }' })), /file, mạng/);
  assert.throws(() => T.validate(Object.assign({}, good, { tests: [{ expr: 'Runtime.getRuntime().exec("x")', expect: '1' }, good.tests[0]] })), /file, mạng/);
});

t('phục dựng lượt chatbot: giải thích từ vựng kèm phiên âm Latin, chấm ngữ pháp có nửa điểm', () => {
  // word_explain: bắt buộc giải thích, phiên âm Latin và mẹo nhớ; giữ id từ
  const we = TASKS.word_explain;
  assert.ok(we.tier === 'fast' && we.etymology === true);
  const p = we.prompt({ word: 'reimburse', meaning: 'hoàn tiền' });
  assert.ok(/Latin/i.test(p) && p.includes('reimburse'));
  const good = we.validate({ word: 'reimburse', phonetic_vi: 'ri-im-BƠS', explain_vi: 'Trả lại tiền', mnemonic_vi: 're + burse', examples: [{ en: 'x', vi: 'y' }] }, { id: 'w1', word: 'reimburse' });
  assert.deepStrictEqual([good.wordId, good.phonetic_vi, good.examples.length], ['w1', 'ri-im-BƠS', 1]);
  assert.throws(() => we.validate({ word: 'reimburse', explain_vi: 'x', mnemonic_vi: 'y' }, { word: 'reimburse' }));   // thiếu phiên âm Latin
  // grammar_check: đúng cấu trúc nhưng còn lỗi phụ → 0,5 điểm; sai cấu trúc → 0
  const gc = TASKS.grammar_check;
  assert.deepStrictEqual([gc.validate({ ok: true, why_vi: 'Đúng' }).score, gc.validate({ ok: false, used_structure: true, why_vi: 'Sai chính tả' }).score, gc.validate({ ok: false, used_structure: false, why_vi: 'Sai thì' }).score], [1, 0.5, 0]);
  assert.ok(TASKS.word_explain_batch && typeof TASKS.word_explain_batch.validate === 'function');
});

t('Đợt N: kotlin_lab_review (tier strong, chỉ góp ý theo khái niệm đã học, validate chặt)', () => {
  const spec = TASKS.kotlin_lab_review;
  assert.strictEqual(spec.tier, 'strong');

  const input = {
    lessonTitle: 'Biến và kiểu dữ liệu',
    exerciseTitle: 'Tính tiền đơn hàng',
    prompt: 'Viết hàm `calcTotal(price: Int, qty: Int): Int` trả về tổng tiền.',
    code: 'fun calcTotal(price: Int, qty: Int): Int {\n    var res = price * qty\n    return res\n}',
    learnedConcepts: ['fun', 'main', 'println', 'val', 'var', 'Int', 'String'],
  };
  const pr = spec.prompt(input);
  assert.ok(pr.includes('Tính tiền đơn hàng'));
  assert.ok(pr.includes('STRICT SCOPE'));
  assert.ok(pr.includes('"val"') && pr.includes('"var"'));
  assert.ok(pr.includes('PASSED all automated tests'));
  assert.ok(pr.length < 25000);

  const ok = spec.validate({
    praise_vi: '  Hàm viết rõ ràng và đã vượt qua hết test!  ',
    tips_vi: ['  Biến `res` không đổi giá trị sau khi gán, nên dùng `val` thay vì `var`.  ', '   '],
    improved_code: 'fun calcTotal(price: Int, qty: Int): Int {\n    val res = price * qty\n    return res\n}\n',
    ts_note_vi: '  Giống `const` thay vì `let` trong TypeScript.  ',
  }, input);
  assert.strictEqual(ok.praise_vi, 'Hàm viết rõ ràng và đã vượt qua hết test!');
  assert.deepStrictEqual(ok.tips_vi, ['Biến `res` không đổi giá trị sau khi gán, nên dùng `val` thay vì `var`.']);
  assert.strictEqual(ok.improved_code, 'fun calcTotal(price: Int, qty: Int): Int {\n    val res = price * qty\n    return res\n}');
  assert.strictEqual(ok.ts_note_vi, 'Giống `const` thay vì `let` trong TypeScript.');

  // Thiếu improved_code -> tự fallback về input.code
  const fb = spec.validate({ praise_vi: 'Code đã rất gọn rồi!' }, input);
  assert.strictEqual(fb.improved_code, input.code);
  assert.deepStrictEqual(fb.tips_vi, []);
  assert.strictEqual(fb.ts_note_vi, '');

  assert.throws(() => spec.validate({ praise_vi: '' }, input));
  assert.throws(() => spec.validate(null, input));
});

t('word_learn: có cụm từ thì thêm hướng dẫn soạn thẻ cụm (pattern, mức trang trọng), chỉ có từ đơn thì không', () => {
  const p = TASKS.word_learn.prompt({ words: [{ id: 'a', word: 'account for', kind: 'phrase', pattern: 'account for sth', album: 'Cụm B2 · Oxford Phrase List' }] });
  assert.ok(p.includes('MULTI-WORD PHRASES'));
  assert.ok(p.includes('"pattern":"account for sth"'));
  assert.ok(/register/.test(p));
  assert.ok(!p.includes('ENGLISH IDIOMS'));
  const w = TASKS.word_learn.prompt({ words: [{ id: 'b', word: 'summit' }] });
  assert.ok(!w.includes('MULTI-WORD PHRASES'));
  assert.ok(!w.includes('ENGLISH IDIOMS'));
});

t('Đợt S: word_learn với kind idiom (thêm hướng dẫn nghĩa đen → nghĩa bóng, mức trang trọng, truyền vn_equivalent & register)', () => {
  const input = {
    words: [{
      id: 'id_ktb',
      word: 'kill two birds with one stone',
      kind: 'idiom',
      pos: 'phrase',
      meaning: 'làm một việc mà đạt được hai mục đích',
      vn_equivalent: 'một công đôi việc',
      register: 'trung-tinh',
      literal_vi: 'ném một hòn đá trúng hai con chim',
      album: 'Idiom · Công việc & hợp tác',
    }],
  };
  const p = TASKS.word_learn.prompt(input);
  assert.ok(p.includes('ENGLISH IDIOMS'));
  assert.ok(!p.includes('MULTI-WORD PHRASES'));
  assert.ok(p.includes('"kind":"idiom"'));
  assert.ok(p.includes('"meaning_hint":"làm một việc mà đạt được hai mục đích"'));
  assert.ok(p.includes('"vn_equivalent":"một công đôi việc"'));
  assert.ok(p.includes('"register":"trung-tinh"'));
  assert.ok(p.includes('nghĩa đen') && p.includes('nghĩa bóng'));
  assert.ok(p.includes('do NOT invent Latin roots'));
  assert.ok(p.length < 25000);
  assert.ok(!p.includes('TECHNICAL TERMS'));

  // Thẻ idiom hợp lệ (etymology_vi rỗng và word_family rỗng vẫn qua validate)
  const out = TASKS.word_learn.validate([{
    wordId: 'id_ktb',
    word: 'kill two birds with one stone',
    ipa: '/kɪl tuː bɜːrdz wɪð wʌn stoʊn/',
    phonetic_vi: 'kil tu BỚDZ with wăn STÔN',
    pos: 'phrase',
    meaning_vi: 'làm một việc mà đạt được hai mục đích',
    definition_en: 'to achieve two goals with a single action',
    explain_vi: 'Nghĩa đen là ném một hòn đá trúng hai con chim, từ đó thành nghĩa bóng làm một việc được hai lợi ích. Mức trung tính: dùng tự nhiên khi nói và email thân mật, hạn chế trong bài luận Writing.',
    guess_sentence: 'By cycling to work, I kill two birds with one stone: I save money and get daily exercise.',
    distractors_vi: ['làm hỏng kế hoạch của cả hai bên cùng lúc', 'trì hoãn công việc sang ngày hôm sau vì mệt', 'chia nhỏ nhiệm vụ lớn thành nhiều bước nhỏ'],
    mnemonic_vi: 'Tưởng tượng một viên đá bay qua trúng hai con chim cùng lúc — khớp hệt thành ngữ Việt "một công đôi việc".',
    etymology_vi: '',
    word_family: [],
    collocations: [{ en: 'kill two birds with one stone', vi: 'một công đôi việc' }],
    examples: [{ en: 'We combined the two meetings to kill two birds with one stone.', vi: 'Chúng tôi gộp hai cuộc họp lại để một công đôi việc.' }],
    synonyms: ['achieve two goals at once'],
    antonyms: [],
    check_fill: {
      sentence: 'By listening to English podcasts while commuting, she can ____.',
      options: ['kill two birds with one stone', 'cry over spilt milk', 'miss the boat', 'sit on the fence'],
      answer: 0,
      explain_vi: 'Một hoạt động (đi làm) nhưng đạt hai mục tiêu (di chuyển + luyện nghe).',
    },
  }], input);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].wordId, 'id_ktb');
  assert.strictEqual(out[0].etymology_vi, '');
  assert.deepStrictEqual(out[0].word_family, []);
});

t('Đợt R: BUFFER.paraphrase_items (lô 5, giữ sẵn 10, đúng kỹ thuật, chống trùng theo source)', () => {
  const spec = BUFFER.paraphrase_items;
  assert.strictEqual(spec.batch, 5);
  assert.strictEqual(spec.target, 10);

  const pr = spec.prompt({ n: 5, tech: 'doi-tu-loai', avoid: ['The team decided to launch early.'] });
  assert.ok(pr.includes('doi-tu-loai'));
  assert.ok(pr.includes('NEVER copy'));
  assert.ok(pr.includes('The team decided to launch early.'));
  assert.ok(pr.length < 25000);

  const prQ8 = spec.prompt({ n: 5, tech: 'q8-mo-bai', avoid: [] });
  assert.ok(prQ8.includes('Writing Task 2') && prQ8.includes('opinion'));
  const prQ11 = spec.prompt({ n: 5, tech: 'q11-nhac-lai', avoid: [] });
  assert.ok(prQ11.includes('Speaking Part 3') && prQ11.includes('spoken'));

  const validItem = {
    tech: 'doi-tu-loai',
    source: 'The committee decided quickly to renovate the main training center before summer.',
    hint_vi: 'Đổi động từ decided thành cụm danh từ make a decision và renovate thành danh từ.',
    samples: [
      'The committee made a quick decision on the renovation of the main training center before summer.',
      'A quick decision was reached by the committee regarding the renovation of the main training center before summer.',
    ],
  };
  const out = spec.validate([
    validItem,
    // Trùng source với validItem (chỉ khác chữ hoa/dấu câu) -> phải loại
    Object.assign({}, validItem, { source: 'the committee decided quickly to renovate the main training center before summer!' }),
    // Trùng với input.avoid -> phải loại
    Object.assign({}, validItem, { source: 'The team decided to launch the new feature early in March.' }),
    // Sai kỹ thuật yêu cầu -> phải loại
    Object.assign({}, validItem, { tech: 'dong-nghia', source: 'Our office plans to cut printing costs by forty percent this year.' }),
    // Thiếu trường (chỉ có 1 sample) -> phải loại
    Object.assign({}, validItem, { source: 'Managers noticed a sharp rise in remote applications during the winter.', samples: ['Only one sample here.'] }),
    // Thiếu hint_vi -> phải loại
    Object.assign({}, validItem, { source: 'Staff members strongly prefer flexible schedules over fixed shifts.', hint_vi: '' }),
  ], { tech: 'doi-tu-loai', avoid: ['The team decided to launch the new feature early in March.'] });

  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].tech, 'doi-tu-loai');
  assert.strictEqual(out[0].samples.length, 2);

  // Toàn bộ mục không hợp lệ -> phải ném lỗi
  assert.throws(() => spec.validate([], { tech: 'doi-tu-loai' }));
  assert.throws(() => spec.validate([Object.assign({}, validItem, { samples: [] })], { tech: 'doi-tu-loai' }));
});

t('Đợt R: TASKS.grade_paraphrase (tier strong, validate đủ trường, score 0–5, ok = score >= 4 && meaning_ok)', () => {
  const spec = TASKS.grade_paraphrase;
  assert.strictEqual(spec.tier, 'strong');

  const input = {
    tech: 'lien-tu-gioi-tu',
    source: 'Although the budget was limited, the marketing team delivered an impressive campaign.',
    answer: 'Despite the limited budget, the marketing team launched a strong campaign.',
    samples: ['In spite of the tight budget, the marketing team produced an impressive campaign.'],
  };
  const pr = spec.prompt(input);
  assert.ok(pr.includes('lien-tu-gioi-tu'));
  assert.ok(pr.includes(input.source));
  assert.ok(pr.includes(input.answer));
  assert.ok(pr.includes('changed_enough'));
  assert.ok(pr.length < 25000);

  const good = {
    meaning_ok: true,
    grammar_ok: true,
    changed_enough: true,
    natural: true,
    score: 5,
    ok: true,
    feedback_vi: 'Bạn đổi cấu trúc Although sang Despite + cụm danh từ rất chuẩn. Nghĩa gốc giữ trọn vẹn và câu tự nhiên.',
    fixed: 'Despite the limited budget, the marketing team launched a strong campaign.',
    better: [
      'Despite working with a limited budget, the marketing team rolled out a compelling campaign.',
      'In spite of budget constraints, the marketing team delivered a standout campaign.',
    ],
  };
  const vOk = spec.validate(good, input);
  assert.strictEqual(vOk.ok, true);
  assert.strictEqual(vOk.score, 5);
  assert.strictEqual(vOk.better.length, 2);

  // Biên score = 0 hợp lệ; score >= 4 nhưng meaning_ok = false -> ok phải là false; score = 3 -> ok = false
  assert.strictEqual(spec.validate(Object.assign({}, good, { score: 0, meaning_ok: false, ok: true }), input).ok, false);
  assert.strictEqual(spec.validate(Object.assign({}, good, { score: 4, meaning_ok: false, ok: true }), input).ok, false);
  assert.strictEqual(spec.validate(Object.assign({}, good, { score: 3, meaning_ok: true, ok: true }), input).ok, false);
  assert.strictEqual(spec.validate(Object.assign({}, good, { score: 4, meaning_ok: true, ok: false }), input).ok, true);

  // score ngoài 0–5 hoặc không phải số nguyên -> bị loại
  assert.throws(() => spec.validate(Object.assign({}, good, { score: -1 }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { score: 6 }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { score: 4.5 }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { score: '4' }), input));

  // Thiếu trường bắt buộc -> bị loại
  assert.throws(() => spec.validate(Object.assign({}, good, { meaning_ok: undefined }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { changed_enough: 'yes' }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { feedback_vi: '' }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { fixed: '   ' }), input));
  assert.throws(() => spec.validate(Object.assign({}, good, { better: ['Only one option'] }), input));
  assert.throws(() => spec.validate(null, input));
});

t('word_gloss_batch: nghĩa ngắn cho cả lô khi lướt album', () => {
  const spec = TASKS.word_gloss_batch;
  assert.strictEqual(spec.tier, 'fast');
  const input = { words: [
    { id: 'charge', word: 'charge' },
    { id: 'account-for', word: 'account for', kind: 'phrase', pattern: 'account for sth' },
    { id: 'record_noun', word: 'record', pos: 'noun' },
  ] };
  const p = spec.prompt(input);
  assert.ok(p.includes('"charge"') && p.includes('account for sth') && p.includes('"pos":"noun"'));
  assert.ok(p.includes('meaning_vi'));
  // Prompt chỉ gửi tối đa 40 từ
  const many = { words: Array.from({ length: 50 }, (_, i) => ({ id: 'w' + i, word: 'word' + i })) };
  assert.ok(spec.prompt(many).includes('"w39"') && !spec.prompt(many).includes('"w40"'));

  const out = spec.validate([
    { id: 'charge', word: 'charge', pos: 'v', meaning_vi: 'tính phí, phụ trách; buộc tội' },
    { word: 'Account for', pos: 'phrase', meaning_vi: '"chiếm (tỉ lệ)", giải thích' },
    { id: 'record_noun', pos: 'xyz', meaning_vi: 'hồ sơ, kỷ lục' },
    { id: 'charge', meaning_vi: 'trùng thì bỏ' },
    { id: 'la', word: 'lạ', meaning_vi: 'từ không có trong lô thì bỏ' },
    { id: 'record_noun', meaning_vi: '' },
  ], input);
  assert.deepStrictEqual(out, [
    { wordId: 'charge', word: 'charge', pos: 'verb', meaning: 'tính phí, phụ trách' },
    { wordId: 'account-for', word: 'account for', pos: 'phrase', meaning: 'chiếm' },
    { wordId: 'record_noun', word: 'record', pos: '', meaning: 'hồ sơ, kỷ lục' },
  ]);
  assert.strictEqual(spec.validate({ items: [{ id: 'charge', meaning: 'tính phí' }] }, input)[0].meaning, 'tính phí');
  assert.throws(() => spec.validate([{ id: 'charge', meaning_vi: '' }], input));
  assert.throws(() => spec.validate([], input));
});

t('word_pre_batch: nghĩa theo câu của bài, câu ví dụ phải có từ đó và không phải câu của bài', () => {
  const spec = TASKS.word_pre_batch;
  assert.strictEqual(spec.tier, 'fast');
  const input = { words: [{ id: 'yield_x', word: 'yield', ctx: 'The crop yield fell sharply in 2010.' }, { id: 'swift_x', word: 'swift' }, { id: 'honk_x', word: 'honk' }] };
  const p = spec.prompt(input);
  assert.ok(p.includes('The crop yield fell sharply in 2010.') && p.includes('NEVER copy') && p.includes('"swift_x"'));
  const many = { words: Array.from({ length: 30 }, (_, i) => ({ id: 'w' + i, word: 'word' + i })) };
  assert.ok(spec.prompt(many).includes('"w19"') && !spec.prompt(many).includes('"w20"'));
  const out = spec.validate([
    { id: 'yield_x', word: 'yield', pos: 'n', ipa: '/jiːld/', meaning_vi: 'sản lượng', ex: 'The crop yield fell sharply in 2010.', ex_vi: 'x' },
    { word: 'Swift', pos: 'adj', ipa: 'swift', meaning_vi: 'nhanh chóng', ex: 'She gave a swift answer to the first question.', ex_vi: 'Cô ấy trả lời nhanh câu đầu tiên.' },
    { id: 'swift_x', meaning_vi: 'trùng thì bỏ' },
    { id: 'la', word: 'lạ', meaning_vi: 'không có trong lô' },
  ], input);
  assert.deepStrictEqual(out, [
    { wordId: 'yield_x', word: 'yield', pos: 'noun', ipa: '/jiːld/', meaning: 'sản lượng' },
    { wordId: 'swift_x', word: 'swift', pos: 'adj', ipa: '', meaning: 'nhanh chóng', ex: 'She gave a swift answer to the first question.', ex_vi: 'Cô ấy trả lời nhanh câu đầu tiên.' },
  ]);
  // Câu không chứa từ, hay AI chép lại chính từ tiếng Anh làm nghĩa thì bỏ
  assert.strictEqual(spec.validate([{ id: 'honk_x', word: 'honk', meaning_vi: 'bấm còi', ex: 'The car made a very loud noise.' }], input)[0].ex, undefined);
  assert.throws(() => spec.validate([{ id: 'honk_x', word: 'honk', meaning_vi: 'honk' }], input));
  assert.throws(() => spec.validate(null, input));
});

t('grade_flow_retell: tier strong, hỗ trợ nghe audio như grade_ielts_speaking, validate chặt output', () => {
  const spec = TASKS.grade_flow_retell;
  assert.strictEqual(spec.tier, 'strong');
  assert.strictEqual(spec.audio, true);
  const steps = [
    { id: 's1', en: 'Express receives the request.', code: 'index.js' },
    { id: 's2', en: 'Router matches the URL.', code: 'routes/client/index.route.js' },
    { id: 's3', en: 'Controller queries MongoDB and renders Pug.', code: 'controllers/client/tour.controller.js' },
  ];
  const baseInput = {
    projectName: 'Travel Booking',
    flowTitle: 'Một request đi qua MVC',
    flowTitleEn: 'Request lifecycle (MVC)',
    steps,
    retell_en: 'Express receives the request, routes it, queries MongoDB, and renders Pug.',
    transcript: 'First Express get the request and go to controller to render Pug.',
    asr: 'whisper',
  };

  // Không có audio -> dùng HEAD (chấm theo chữ)
  const pText = spec.prompt(baseInput);
  assert.ok(pText.includes('Do not use any tools'));
  assert.ok(pText.includes('"s1"') && pText.includes('Request lifecycle (MVC)'));
  assert.ok(pText.includes('Whisper'));
  assert.ok(pText.length < 25000);

  // Có audio hợp lệ -> dùng AUDIO_HEAD + tên file; tên file độc hại bị bỏ qua
  const pAudio = spec.prompt(Object.assign({}, baseInput, { audioFiles: ['cham-0a1b2c3d4e-0.webm'] }));
  assert.ok(pAudio.includes('Open and listen ONLY to the audio files'));
  assert.ok(pAudio.includes('"cham-0a1b2c3d4e-0.webm"'));
  const pBadAudio = spec.prompt(Object.assign({}, baseInput, { audioFiles: ['../../.env'] }));
  assert.ok(!pBadAudio.includes('.env'));
  assert.ok(pBadAudio.includes('Do not use any tools'));

  // validate chuẩn: lọc step ID lạ, loại trùng giữa covered và missing, giữ english_fixes hợp lệ
  const good = {
    heard: true,
    covered_steps: ['s1', 's3', 's1', 'unknown-id'],
    missing_steps: ['s2', 's3', 'fake'],
    wrong_order: false,
    english_fixes: [
      { said: 'Express get the request', better: 'Express receives the request', why_vi: 'Chia động từ ngôi thứ 3 số ít.' },
      { said: 'bad entry missing fields' },
    ],
    score: 4,
    model_en: 'First, Express receives the request, routes it to the controller, queries MongoDB, and renders Pug.',
    comment_vi: 'Bạn nắm tốt đầu và cuối luồng, chỉ sót bước router ở giữa.',
  };
  const vAudio = spec.validate(good, Object.assign({}, baseInput, { audioFiles: ['cham-0a1b2c3d4e-0.webm'] }));
  assert.deepStrictEqual(vAudio.covered_steps, ['s1', 's3']);
  assert.deepStrictEqual(vAudio.missing_steps, ['s2']);
  assert.strictEqual(vAudio.wrong_order, false);
  assert.strictEqual(vAudio.score, 4);
  assert.strictEqual(vAudio.english_fixes.length, 1);
  assert.strictEqual(vAudio.ngheGiong, true);

  // Không có audio -> ngheGiong = false
  const vText = spec.validate(good, baseInput);
  assert.strictEqual(vText.ngheGiong, false);
  // Có audio nhưng AI báo heard: false -> ngheGiong = false
  const vUnheard = spec.validate(Object.assign({}, good, { heard: false }), Object.assign({}, baseInput, { audioFiles: ['cham-0a1b2c3d4e-0.webm'] }));
  assert.strictEqual(vUnheard.ngheGiong, false);

  // Các trường hợp không hợp lệ bị reject
  assert.throws(() => spec.validate(Object.assign({}, good, { score: 0 }), baseInput));
  assert.throws(() => spec.validate(Object.assign({}, good, { score: 6 }), baseInput));
  assert.throws(() => spec.validate(Object.assign({}, good, { score: 3.5 }), baseInput));
  assert.throws(() => spec.validate(Object.assign({}, good, { wrong_order: 'no' }), baseInput));
  assert.throws(() => spec.validate(Object.assign({}, good, { missing_steps: 's2' }), baseInput));
  assert.throws(() => spec.validate(Object.assign({}, good, { model_en: '' }), baseInput));
  assert.throws(() => spec.validate(Object.assign({}, good, { comment_vi: '   ' }), baseInput));
  assert.throws(() => spec.validate(null, baseInput));
});

t('mock_reply: người phỏng vấn trung lập, không chữa bài, nói đúng tiếng ứng viên dùng; validate ép "next" khi hết lượt hỏi vặn hoặc câu kết', () => {
  const spec = TASKS.mock_reply;
  assert.strictEqual(spec.tier, 'fast');
  const card = { id: 'cpp-mem-raii', track: 'cpp', concept: 'What is RAII?', key_points: ['a', 'b'] };
  const turns = [{ role: 'interviewer', text: 'What is RAII?' }, { role: 'candidate', text: 'RAII là gắn tài nguyên với object' }];
  const pVi = spec.prompt({ card, turns, followupsLeft: 2, lang: 'vi', nextQuestion: 'What is a virtual destructor?' });
  assert.ok(/NEVER teach/.test(pVi) && /Speak VIETNAMESE/.test(pVi), 'phải trung lập và nói tiếng Việt khi ứng viên trả lời tiếng Việt');
  assert.ok(pVi.includes('RAII là gắn tài nguyên') && pVi.includes('What is a virtual destructor?') && pVi.includes('Follow-ups left for this question: 2'));
  const pEn = spec.prompt({ card, turns, followupsLeft: 0, lang: 'en', nextQuestion: '' });
  assert.ok(/Speak ENGLISH/.test(pEn) && /this was the last question/.test(pEn));
  const pClose = spec.prompt({ card: { id: 'jd-hr-questions', track: 'cpp', concept: 'Any questions?' }, turns, followupsLeft: 1, lang: 'en' });
  assert.ok(/WITHOUT inventing specific facts about Endava/.test(pClose));
  // validate
  const fu = spec.validate({ action: 'followup', say: ' Why? ', next_question: 'Câu kế?' }, { followupsLeft: 1, nextQuestion: 'Next?' });
  assert.deepStrictEqual(fu, { action: 'followup', say: 'Why?', next_question: 'Câu kế?' });
  assert.strictEqual(spec.validate({ action: 'followup', say: 'Why?' }, { followupsLeft: 0, nextQuestion: 'Next?' }).action, 'next');
  assert.strictEqual(spec.validate({ action: 'followup', say: 'Why?' }, { followupsLeft: 2, card: { id: 'jd-hr-questions' } }).action, 'next');
  assert.strictEqual(spec.validate({ action: 'next', say: 'Okay.' }, { followupsLeft: 2, nextQuestion: ' Next Q ' }).next_question, 'Next Q');
  assert.strictEqual(spec.validate({ action: 'next', say: 'Okay.', next_question: 'Bỏ' }, { followupsLeft: 2 }).next_question, '');
  assert.throws(() => spec.validate({ action: 'followup', say: '' }, { followupsLeft: 2 }));
  assert.throws(() => spec.validate(null, {}));
});

t('mock_summary: tổng kết tiếng Việt từ điểm từng câu, không bịa; validate cắt danh sách và bắt buộc nhận định', () => {
  const spec = TASKS.mock_summary;
  assert.strictEqual(spec.tier, 'fast');
  const p = spec.prompt({ minutes: 31.6, items: [{ part: 'cpp', question: 'What is RAII?', lang: 'vi', score: 2, comment: 'thiếu destructor', answer: 'RAII là…' }, { part: 'open', question: 'Intro', lang: 'en', score: 0, answer: '' }] });
  assert.ok(p.includes('about 32 minutes') && p.includes('What is RAII?') && p.includes('Answer language: Vietnamese') && p.includes('Score: not answered'));
  assert.ok(/Never invent facts/.test(p) && /without blaming/.test(p));
  const out = spec.validate({ verdict_vi: ' Ổn. ', strengths_vi: ['a', 2, ' ', 'b', 'c', 'd'], fix_first_vi: 'x', communication_vi: 5 });
  assert.deepStrictEqual(out, { verdict_vi: 'Ổn.', strengths_vi: ['a', 'b', 'c'], fix_first_vi: [], communication_vi: '', next_steps_vi: '' });
  assert.throws(() => spec.validate({ strengths_vi: [] }));
});

t('word_learn với kind tech (từ phỏng vấn IT): giữ nghĩa kỹ thuật, ngữ cảnh phỏng vấn, không coi là cụm TOEIC', () => {
  const p = TASKS.word_learn.prompt({
    words: [
      { id: 'cb', word: 'curly brace', kind: 'tech', pos: 'noun', meaning: 'dấu ngoặc nhọn { }', album: 'Phỏng vấn IT · Ký hiệu & dấu trong code', context: 'The function body goes inside curly brace pairs.' },
      { id: 'st', word: 'stack', kind: 'tech', pos: 'noun', meaning: 'ngăn xếp (LIFO)' },
    ],
  });
  assert.ok(p.includes('TECHNICAL TERMS'));
  assert.ok(p.includes('"kind":"tech"'));
  assert.ok(p.includes('"meaning_hint":"dấu ngoặc nhọn { }"'));
  assert.ok(p.includes('"context":"The function body goes inside curly brace pairs."'));
  assert.ok(p.includes('TECHNICAL sense'));
  assert.ok(p.includes('show the symbol'));
  assert.ok(p.includes('NOT IELTS Academic topics'));
  assert.ok(p.includes('never invent details about the learner'));
  assert.ok(!p.includes('MULTI-WORD PHRASES'), 'cụm kỹ thuật nhiều chữ không dùng khối cụm TOEIC');
  assert.ok(!p.includes('ENGLISH IDIOMS'));
  const plain = TASKS.word_learn.prompt({ words: [{ id: 'a', word: 'symptom' }] });
  assert.ok(!plain.includes('TECHNICAL TERMS'));
});

t('vocab_quiz, word_explain, word_explain_batch, grade_sentence giữ ngữ cảnh kỹ thuật khi kind là tech', () => {
  const qTech = BUFFER.vocab_quiz.prompt({ words: [{ id: 'w1', word: 'mutex', pos: 'noun', meaning: 'khóa loại trừ tương hỗ', kind: 'tech' }] });
  assert.ok(qTech.includes('"kind":"tech"') && qTech.includes('technical interview context'));
  const qPlain = BUFFER.vocab_quiz.prompt({ words: [{ id: 'w2', word: 'invoice', pos: 'noun', meaning: 'hóa đơn' }] });
  assert.ok(!qPlain.includes('technical interview context'));

  const exTech = TASKS.word_explain.prompt({ word: 'stack', pos: 'noun', meaning: 'ngăn xếp (LIFO)', kind: 'tech' });
  assert.ok(exTech.includes('TECHNICAL TERM') && exTech.includes('technical IT interview'));
  const exPlain = TASKS.word_explain.prompt({ word: 'stack', pos: 'noun', meaning: 'chồng, đống' });
  assert.ok(!exPlain.includes('TECHNICAL TERM'));

  const exBatch = TASKS.word_explain_batch.prompt({ words: [{ id: 's1', word: 'stack', pos: 'noun', meaning: 'ngăn xếp', kind: 'tech' }] });
  assert.ok(exBatch.includes('TECHNICAL TERMS') && exBatch.includes('"kind":"tech"'));

  const gsTech = TASKS.grade_sentence.prompt({ word: 'dereference', pos: 'verb', meaning: 'truy cập giá trị tại địa chỉ con trỏ', sentence: 'Never dereference a null pointer in C++.', kind: 'tech' });
  assert.ok(gsTech.includes('technical interview') && gsTech.includes('technical IT term'));
  const gsPlain = TASKS.grade_sentence.prompt({ word: 'reimburse', pos: 'verb', meaning: 'hoàn tiền', sentence: 'We will reimburse you.' });
  assert.ok(gsPlain.includes('IELTS Academic Writing') && !gsPlain.includes('technical IT term'));
});

t('cpp_algo_variant: tier strong, kiểm tra bảo mật cppAlgoUnsafe và validate đủ test + 3 gợi ý', () => {
  const spec = TASKS.cpp_algo_variant;
  assert.strictEqual(spec.tier, 'strong');
  assert.ok(cppAlgoUnsafe('#include <fstream>'));
  assert.ok(cppAlgoUnsafe('system("dir");'));
  assert.ok(cppAlgoUnsafe('popen("ls", "r");'));
  assert.ok(cppAlgoUnsafe('remove("a.txt");'));
  assert.ok(!cppAlgoUnsafe('a.erase(std::remove(a.begin(), a.end(), 0), a.end());'));
  assert.ok(!cppAlgoUnsafe('v.remove(3);'));

  const p = spec.prompt({
    base: { title: 'Two Sum', difficulty: 'easy', level: 1, prompt: 'Tìm 2 số', starter: 'vector<int> twoSum(...){}', tests: [], solution: '...' },
    lesson: { title: 'Hash Map', concepts: ['unordered_map'], goals: ['O(n)'] },
    learned: ['vector', 'unordered_map'],
    avoid: ['Bài cũ 1'],
    retryNote: 'Compile error on line 2',
  });
  assert.ok(p.includes('Two Sum') && p.includes('Hash Map') && p.includes('Bài cũ 1') && p.includes('Compile error on line 2'));

  const ok = spec.validate({
    title: '  Pair Product ',
    difficulty: 'medium',
    prompt: ' Tìm cặp có tích bằng k ',
    starter: 'vector<int> pairProd(const vector<int>& a, int k) { return {}; }',
    solution: 'vector<int> pairProd(const vector<int>& a, int k) { return {0, 1}; }',
    tests: [
      { name: 't1', expr: 'pairProd({2, 3}, 6)', expect: '{0, 1}', compare: 'unordered' },
      { name: 't2', expr: 'pairProd({1, 2}, 9)', expect: '{}', hidden: true },
    ],
    hints: ['h1', 'h2', 'h3'],
  });
  assert.strictEqual(ok.title, 'Pair Product');
  assert.strictEqual(ok.difficulty, 'medium');
  assert.strictEqual(ok.tests.length, 2);
  assert.strictEqual(ok.tests[0].compare, 'unordered');
  assert.strictEqual(ok.tests[1].hidden, true);
  assert.strictEqual(ok.hints.length, 3);

  assert.throws(() => spec.validate({ title: 'x', prompt: 'p', starter: 's', solution: 'sol', tests: [{ expr: 'f()', expect: '1' }], hints: ['a', 'b', 'c'] }));
  assert.throws(() => spec.validate({ title: 'x', prompt: 'p', starter: 's', solution: 'sol', tests: [{ expr: 'f()', expect: '1' }, { expr: 'g()', expect: '2' }], hints: ['a', 'b'] }));
  assert.throws(() => spec.validate({ title: 'x', prompt: 'p', starter: 'system("whoami");', solution: 'sol', tests: [{ expr: 'f()', expect: '1' }, { expr: 'g()', expect: '2' }], hints: ['a', 'b', 'c'] }));
});

t('cpp_algo_lab_review: tier strong, phân tích Big-O và không vượt phạm vi kiến thức đã học', () => {
  const spec = TASKS.cpp_algo_lab_review;
  assert.strictEqual(spec.tier, 'strong');
  const p = spec.prompt({
    lessonTitle: 'Two Pointers',
    exerciseTitle: 'Two Sum Sorted',
    prompt: 'Cho mảng đã sắp xếp...',
    code: 'vector<int> f(const vector<int>& a, int t) { return {}; }',
    learnedConcepts: ['two-pointers', 'const-ref'],
  });
  assert.ok(p.includes('Two Pointers') && p.includes('Two Sum Sorted') && p.includes('two-pointers'));

  const ok = spec.validate({
    time_complexity: ' O(n) ',
    space_complexity: ' O(1) ',
    praise_vi: '  Code gọn gàng! ',
    tips_vi: ['Dùng const& rất chuẩn', 123, ' Kiểm tra a.empty() '],
    improved_code: '  int f() { return 0; }\r\n',
    interview_note_vi: '  Nhấn mạnh tính đơn điệu giúp giảm từ O(n^2) xuống O(n). ',
  }, { code: 'fallback' });
  assert.deepStrictEqual(ok, {
    time_complexity: 'O(n)',
    space_complexity: 'O(1)',
    praise_vi: 'Code gọn gàng!',
    tips_vi: ['Dùng const& rất chuẩn', 'Kiểm tra a.empty()'],
    improved_code: 'int f() { return 0; }',
    interview_note_vi: 'Nhấn mạnh tính đơn điệu giúp giảm từ O(n^2) xuống O(n).',
  });
  const fb = spec.validate({ praise_vi: 'Tốt' }, { code: 'int x() { return 1; }\r\n' });
  assert.strictEqual(fb.improved_code, 'int x() { return 1; }');
  assert.throws(() => spec.validate({ praise_vi: '   ' }, { code: 'x' }));
});

t('grade_cv_quick: chấm nền 1–3 câu một lượt, mỗi câu chỉ 1 chỗ sửa + 1 câu nên nói + tối đa 2 lỗi tiếng Anh', () => {
  const spec = TASKS.grade_cv_quick;
  assert.strictEqual(spec.tier, 'fast');
  const cpp = { id: 'cpp-ptr-raii', track: 'cpp', concept: 'RAII', question: 'What is RAII in C++?', key_points: ['Resource tied to object lifetime.', 'Destructor releases it.'] };
  const hr = { id: 'jd-hr-intro', track: 'cpp', concept: 'Introduce yourself', question: 'Tell me about yourself.', key_points: ['Name, school, major.'] };
  const cv = { id: 'cv-cp-auth', track: 'cv', concept: 'CopyPro auth', question: 'How does login work in CopyPro?', key_points: ['JWT in httpOnly cookie.'] };
  const items = [
    { id: 'q0', card: cpp, answer: 'RAII mean the resource is free in destructor', lang: 'en' },
    { id: 'q1', card: hr, answer: 'Em là sinh viên năm cuối', lang: 'vi' },
    { id: 'q2', card: cv, answer: 'we use jwt token', lang: 'en' },
    { id: 'q3', card: cpp, answer: 'câu thứ tư bị bỏ', lang: 'en' },
  ];
  const pr = spec.prompt({ items });
  assert.ok(pr.includes('What is RAII in C++?') && pr.includes('Destructor releases it.') && pr.includes('RAII mean the resource is free in destructor'));
  assert.ok(pr.includes('"q0"') && pr.includes('"q2"') && !pr.includes('câu thứ tư bị bỏ'), 'tối đa 3 câu một lượt');
  assert.ok(pr.includes('[your detail]') && pr.includes('never invent features') && pr.includes('speech-to-text'));
  assert.ok(pr.includes('thieu-y') && pr.includes('dong-tu') && pr.includes('B1-B2'));
  const out = spec.validate({ results: [
    { id: 'q2', score: '3', verdict_vi: ' Đúng là dùng JWT. ', fix_kind: 'thieu-y', fix_vi: 'Nói thêm token lưu trong cookie httpOnly.', say_en: 'We use JWT stored in an httpOnly cookie.', english: [] },
    { id: 'q0', score: 2, verdict_vi: 'Hiểu ý giải phóng.', fix_kind: 'lạ', fix_vi: 'Nói rõ tài nguyên gắn với vòng đời đối tượng.', say_en: 'RAII ties a resource to an object lifetime.',
      english: [{ said: 'RAII mean', better: 'RAII means', kind: 'dong-tu' }, { said: 'is free', better: 'is freed', kind: 'xyz' }, { said: 'a', better: 'b', kind: 'thi' }, { said: 'same', better: 'Same' }] },
    { id: 'q1', score: 5, verdict_vi: 'Đủ ý.', fix_kind: 'none', fix_vi: '', say_en: 'I am a final-year student.', english: [{ said: 'Em', better: 'I', kind: 'tu-vung' }] },
  ] }, { items });
  assert.deepStrictEqual(out.results.map(r => [r.id, r.score]), [['q0', 2], ['q1', 5], ['q2', 3]], 'trả theo đúng thứ tự câu gửi đi');
  assert.strictEqual(out.results[0].fix_kind, 'thieu-y', 'mã lạ đổi về thieu-y');
  assert.deepStrictEqual(out.results[0].english, [{ said: 'RAII mean', better: 'RAII means', kind: 'dong-tu' }, { said: 'is free', better: 'is freed', kind: 'cau-truc' }], 'tối đa 2 lỗi, mã lạ thành cau-truc');
  assert.deepStrictEqual([out.results[1].fix_kind, out.results[1].english], ['none', []], 'trả lời tiếng Việt thì không có lỗi tiếng Anh');
  assert.strictEqual(out.results[2].verdict_vi, 'Đúng là dùng JWT.');
  // Thiếu kết quả của một câu, điểm sai, dưới 5 điểm mà không chỉ chỗ sửa: báo lỗi để chấm lại
  assert.throws(() => spec.validate({ results: out.results.slice(0, 2) }, { items: items.slice(0, 3) }));
  assert.throws(() => spec.validate({ results: [{ id: 'q0', score: 7, verdict_vi: 'x', fix_vi: 'y', say_en: 'z' }] }, { items: items.slice(0, 1) }));
  assert.throws(() => spec.validate({ results: [{ id: 'q0', score: 3, verdict_vi: 'x', fix_vi: ' ', say_en: 'z' }] }, { items: items.slice(0, 1) }));
  // AI quên id nhưng đủ số câu: khớp theo thứ tự
  const byOrder = spec.validate([{ score: 4, verdict_vi: 'x', fix_vi: 'y', say_en: 'z' }], { items: items.slice(0, 1) });
  assert.deepStrictEqual([byOrder.results[0].id, byOrder.results[0].score], ['q0', 4]);
});

t('Đợt 7: đọc đề Writing/Speaking và đáp án trong PDF sách: chỉ mở file tạm, gọt tên biểu đồ, bỏ ngoặc câu hỏi phụ, kiểm đủ phần', () => {
  const ws = TASKS.ielts_book_ws, key = TASKS.ielts_book_key;
  assert.strictEqual(ws.tier, 'strong');
  assert.ok(ws.serverOnly && key.serverOnly, 'không cho trang gọi thẳng qua /api/ai/run');
  assert.ok(ws.prompt({ file: 'sach-abc123.pdf' }).includes('"sach-abc123.pdf"'));
  const bad = ws.prompt({ file: '../state.json' });
  assert.ok(!bad.includes('state.json') && bad.includes('sach-khong-hop-le.pdf'), 'tên file ngoài mẫu sach-<hex>.pdf không lọt vào prompt');
  const good = {
    read: true,
    w1: { prompt: 'The chart below shows the number of visitors to three museums between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Museum visitors', type: 'line', visual: 'Line graph', data: 'A 2000: 10' },
    w2: { prompt: 'Some people think museums should be free for everyone. To what extent do you agree or disagree?', type: 'opinion' },
    s1: { topic: 'Weekends', questions: ['How do you usually spend your weekends? [Why?]', 'Are your weekends long enough? [Why/Why not?]'] },
    s2: { title: 'Describe a museum you visited.', points: ['where it is', 'when you went'], explain: 'and explain how you felt.' },
    s3: { topics: ['Museums'], questions: ['Should museums be free?', 'Why do people visit museums?'] },
  };
  const r = ws.validate(good);
  assert.ok(/where relevant\.$/.test(r.w1.prompt), 'tên biểu đồ không dính vào đề');
  assert.ok(r.w1.visual.includes('Museum visitors'), 'tên biểu đồ chuyển sang mô tả hình');
  assert.deepStrictEqual(r.s1.questions, ['How do you usually spend your weekends? Why?', 'Are your weekends long enough? Why/Why not?']);
  assert.strictEqual(ws.validate({ ...good, w1: { ...good.w1, type: 'radar' } }).w1.type, '', 'dạng lạ để trống');
  assert.throws(() => ws.validate({ read: false }));
  assert.throws(() => ws.validate({ ...good, s2: { ...good.s2, title: 'A museum' } }), 'cue card phải bắt đầu bằng Describe');
  assert.throws(() => ws.validate({ ...good, w2: { prompt: 'Too short.' } }));
  const answers = {};
  for (let i = 1; i <= 40; i++) answers[i] = i === 21 || i === 22 ? 'B/D' : i % 2 ? 'TRUE' : '  (the)  river ';
  answers[41] = 'x';
  const k = key.validate({ found: true, answers });
  assert.strictEqual(k.count, 40, 'câu ngoài 1–40 bị bỏ');
  assert.strictEqual(k.key[2], '(the) river');
  assert.strictEqual(k.key[21], 'B/D');
  assert.throws(() => key.validate({ found: true, answers: { 1: 'A' } }), 'quá ít đáp án');
  assert.throws(() => key.validate({ found: false }));
  assert.ok(key.prompt({ file: 'sach-ff00aa.pdf', skill: 'reading', testNum: 2, printTest: 6, page: 3 }).includes('Test 6'), 'sách đánh số Test theo bản in');
});

t('Đợt 7: AI đọc dạng câu theo đoạn từ trang đề: chỉ nhận mã dạng của web, gộp lại thành đoạn, cần đủ câu', () => {
  const ty = TASKS.ielts_book_types;
  assert.ok(ty.serverOnly && ty.tier === 'strong');
  const pr = ty.prompt({ file: 'sach-0a1b2c.pdf', skill: 'reading', testNum: 3, page: 111 });
  assert.ok(pr.includes('"sach-0a1b2c.pdf"') && pr.includes('Test 3') && pr.includes('"match-features"') && pr.includes('page 111'));
  assert.ok(!ty.prompt({ file: 'x', skill: 'listening' }).includes('"tfng"'), 'Listening không có dạng của Reading');
  const r = ty.validate({ found: true, ranges: [
    { from: 1, to: 6, type: 'TFNG' }, { from: 7, to: 13, type: 'summary' }, { from: 14, to: 19, type: 'headings' },
    { from: 20, to: 26, type: 'radar' }, { from: 27, to: 30, type: 'mcq' }, { from: 30, to: 50, type: 'ynng' },
  ] }, { skill: 'reading' });
  assert.strictEqual(r.types[1], 'tfng', 'mã viết hoa vẫn nhận');
  assert.ok(!r.types[20], 'dạng lạ bị bỏ');
  assert.ok(!r.types[31], 'đoạn vượt 40 bị bỏ cả đoạn');
  assert.deepStrictEqual(r.ranges.map(x => [x.from, x.to, x.type]), [[1, 6, 'tfng'], [7, 13, 'summary'], [14, 19, 'headings'], [27, 30, 'mcq']]);
  assert.strictEqual(r.count, 23);
  assert.throws(() => ty.validate({ found: true, ranges: [{ from: 1, to: 5, type: 'form' }] }, { skill: 'listening' }), 'quá ít câu');
  assert.throws(() => ty.validate({ found: false }, { skill: 'reading' }));
});

t('câu luyện từ vựng (22/12): word_learn kèm drills, word_drills lọc câu hỏng, câu cũ và không làm hỏng thẻ', () => {
  const T = TASKS.word_drills;
  assert.strictEqual(T.tier, 'fast');
  const input = { words: [
    { id: 'w1', word: 'retain', pos: 'verb', meaning: 'giữ lại', avoid: ['Firms retain staff by offering flexible hours.'], mixed: ['obtain'] },
    { id: 'w2', word: 'cache', kind: 'tech', meaning: 'bộ nhớ đệm' },
  ] };
  const p = T.prompt(input);
  assert.ok(p.includes('"w1"') && p.includes('flexible hours') && p.includes('obtain') && p.includes('software engineering terms'));
  assert.ok(!T.prompt({ words: [input.words[0]] }).includes('software engineering terms'));
  assert.ok(T.prompt({ words: Array.from({ length: 9 }, (_, i) => ({ id: 'n' + i, word: 'word' })) }).includes('"n5"'));
  assert.ok(!T.prompt({ words: Array.from({ length: 9 }, (_, i) => ({ id: 'n' + i, word: 'word' })) }).includes('"n6"'), 'tối đa 6 từ mỗi lượt');
  const gap = { sentence: 'Many universities struggle to ____ international students after graduation.', options: ['retain', 'obtain', 'contain', 'remain'], answer: 0, explain_vi: 'retain students = giữ chân sinh viên.' };
  const old = { sentence: 'Firms ____ staff by offering flexible hours.', options: ['retain', 'obtain', 'contain', 'remain'], answer: 0, explain_vi: 'x' };
  const wrongKey = Object.assign({}, gap, { sentence: 'The soil can ____ water for several weeks in summer.', answer: 2 });
  const leak = Object.assign({}, gap, { sentence: 'Schools retain teachers and also ____ them with better pay.' });
  const fix = { sentence: 'The museum retains on its original character despite the changes.', wrong: 'retains on', options: ['retains', 'retains to', 'retains with'], answer: 0, explain_vi: 'retain + tân ngữ trực tiếp.' };
  const form = { sentence: 'Staff ____ is a serious problem in small hospitals.', base: 'retain', answer: 'retention', explain_vi: 'Cần danh từ.' };
  const out = T.validate([{ wordId: 'w1', gaps: [gap, old, wrongKey, leak], fix, form }, { wordId: 'w2', gaps: [], fix: null, form: null }, { wordId: 'la', gaps: [gap] }], input);
  assert.strictEqual(out.length, 1, 'từ không có câu nào dùng được thì bỏ');
  assert.deepStrictEqual(out[0].drills.map(d => d.k), ['gap', 'fix', 'form'], 'bỏ câu cần tránh, câu sai đáp án, câu lộ đáp án');
  assert.strictEqual(out[0].drills[2].r, 'retention');
  assert.throws(() => T.validate([{ wordId: 'w1', gaps: [old] }], input), /câu luyện/);
  const card = {
    wordId: 'w1', word: 'retain', ipa: '/rɪˈteɪn/', pos: 'verb', meaning_vi: 'giữ lại, duy trì', definition_en: 'to keep something',
    guess_sentence: 'The firm offered bonuses to retain experienced engineers.', distractors_vi: ['hủy bỏ hợp đồng', 'phân phối hàng hóa', 'đề xuất ý tưởng'],
    mnemonic_vi: 're- (lại) + tain (giữ).', etymology_vi: '', word_family: [], collocations: [{ en: 'retain customers', vi: 'giữ chân khách hàng' }],
    examples: [{ en: 'Good leadership helps retain top talent.', vi: 'Lãnh đạo tốt giúp giữ chân nhân tài.' }], synonyms: [], antonyms: [],
    check_fill: { sentence: 'We need clear policies to ____ skilled staff.', options: ['retain', 'cancel', 'export', 'borrow'], answer: 0, explain_vi: 'retain staff.' },
  };
  assert.ok(TASKS.word_learn.prompt(input).includes('"drills"'));
  assert.deepStrictEqual(TASKS.word_learn.validate([Object.assign({ drills: { gap, fix, form } }, card)], input)[0].drills.map(d => d.k), ['gap', 'fix', 'form']);
  assert.deepStrictEqual(TASKS.word_learn.validate([Object.assign({ drills: { gap: 'hỏng', fix: { sentence: 1 } } }, card)], input)[0].drills, [], 'câu luyện hỏng không làm mất thẻ');
  assert.deepStrictEqual(TASKS.word_learn.validate([card], input)[0].drills, [], 'thẻ kho cũ chưa có drills vẫn nhận');
});

console.log(pass + ' test prompt đạt');
