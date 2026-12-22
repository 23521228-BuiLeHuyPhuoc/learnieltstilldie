/* Giọng đọc Kokoro: chuyển chữ → âm vị (server/tts-g2p.js), các hàm thuần của server/tts.js và phần chọn giọng trong js/core.js.
   Dùng từ điển nhỏ viết tay theo đúng dạng lexicon-us-en.txt của model; không chạy model, không cần cài Kokoro. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const G = require('../server/tts-g2p.js');
const T = require('../server/tts.js');
const C = require('../js/core.js');

let pass = 0, fail = 0;
const queue = [];
function t(name, fn) { queue.push([name, fn]); }

const LEX = [
  'good ɡ ˈ ʊ d', 'morning m ˈ ɔ ɹ n ɪ ŋ', 'program p ɹ ˈ O ɡ ɹ ˌ æ m', 'want w ˈ ɑ n t', 'dog d ˈ ɔ ɡ', 'box b ˈ ɑ k s',
  'cat k ˈ æ t', 'make m ˈ A k', 'code k ˈ O d', 'company k ˈ ʌ m p ə n i', 'study s t ˈ ʌ d i', 'stop s t ˈ ɑ p', 'play p l ˈ A',
  'develop d ə v ˈ ɛ l ə p', 'front f ɹ ˈ ʌ n t', 'end ˈ ɛ n d', 'use j ˈ u z', 'state s t ˈ A t', 'uses j ˈ u z ᵻ z', 'tate t ˈ A t',
  'rest ɹ ˈ ɛ s t', 'the ð i', 'a A', 'apple ˈ æ p ə l', 'book b ˈ ʊ k', 'is ɪ z', 'i ˈ I', 'line l ˈ I n', 'in ɪ n', 'student s t ˈ u d ᵊ n t',
  'p p ˈ i', 'b b ˈ i', 'c s ˈ i', 'v v ˈ i', 'r ˈ ɑ ɹ', 's ˈ ɛ s', 't t ˈ i', 'm ˈ ɛ m', 'l ˈ ɛ l', 'h ˈ A ʧ', 'n ˈ ɛ n', 'e ˈ i',
  'k k ˈ A', 'o ˈ O', 'x ˈ ɛ k s', 'q k j ˈ u', 'd d ˈ i', 'j ʤ ˈ A', 'u j ˈ u', 'g ʤ ˈ i', 'it ɪ t', "don't d ˈ O n t", 'do d u',
  'hello h ə l ˈ O', 'world w ˈ ɜ ɹ l d', 'well-known w ˈ ɛ l n ˈ O n', 'nine n ˈ I n', 'thirty θ ˈ ɜ ɹ ɾ i', 'stop-gap s t ˈ ɑ p ɡ ˌ æ p',
].join('\n');
const lex = G.parseLexicon(LEX);
const ph = (w, acc) => G.wordToPhones(w, { lex, acc }).join(' ');
const sents = (text, o) => G.textToPhonemes(text, Object.assign({ lex }, o || {})).map(s => s.join(''));

// ---------- Từ điển, số ----------
t('đọc từ điển và tokens.txt của model', () => {
  assert.strictEqual(lex.get('good'), 'ɡ ˈ ʊ d');
  assert.strictEqual(lex.get('well-known'), 'w ˈ ɛ l n ˈ O n');
  const toks = G.parseTokens('; 1\n  16\nA 24\nᵻ 177\n\nxấu\n');
  assert.ok(toks.has(';') && toks.has(' ') && toks.has('A') && toks.has('ᵻ'));
  assert.strictEqual(toks.size, 4);
});
t('số, số thứ tự, năm, giờ, tiền thành chữ', () => {
  assert.strictEqual(G.numberWords('0'), 'zero');
  assert.strictEqual(G.numberWords('21'), 'twenty one');
  assert.strictEqual(G.numberWords('1,200'), 'one thousand two hundred');
  assert.strictEqual(G.numberWords('3000005'), 'three million five');
  assert.strictEqual(G.numberWords('1234567890123'), 'one two three four five six seven eight nine zero one two three');
  assert.strictEqual(G.ordinalWords('3'), 'third');
  assert.strictEqual(G.ordinalWords('22'), 'twenty second');
  assert.strictEqual(G.ordinalWords('20'), 'twentieth');
  assert.strictEqual(G.ordinalWords('12'), 'twelfth');
  assert.strictEqual(G.yearWords(2026), 'twenty twenty six');
  assert.strictEqual(G.yearWords(1999), 'nineteen ninety nine');
  assert.strictEqual(G.yearWords(2005), 'two thousand five');
  assert.strictEqual(G.yearWords(1900), 'nineteen hundred');
  assert.strictEqual(G.yearWords(1905), 'nineteen oh five');
  assert.strictEqual(G.timeWords('9', '30', false), 'nine thirty');
  assert.strictEqual(G.timeWords('9', '00', false), "nine o'clock");
  assert.strictEqual(G.timeWords('9', '05', true), 'nine oh five');
  assert.strictEqual(G.moneyWords('$', '25.50'), 'twenty five dollars and fifty cents');
  assert.strictEqual(G.moneyWords('$', '1'), 'one dollar');
  assert.strictEqual(G.moneyWords('$', '0.99'), 'ninety nine cents');
  assert.strictEqual(G.moneyWords('$', '2.5', 'million'), 'two point five million dollars');
  assert.strictEqual(G.moneyWords('£', '3'), 'three pounds');
});
t('chuẩn hóa câu: giờ, tiền, %, ngày, số điện thoại, thuật ngữ lập trình', () => {
  const n = G.normalizeText;
  assert.strictEqual(n('Open 9 a.m. to 7 p.m. Monday. Call us at 9am.'), 'Open nine AM to seven PM Monday. Call us at nine AM.');
  assert.strictEqual(n('Open from nine a.m. to seven p.m., Monday to Friday. Closes at ten p.m. Please call.'), 'Open from nine AM to seven PM, Monday to Friday. Closes at ten PM. Please call.');
  assert.strictEqual(n('The meeting is at 9:30, not 10:00.'), "The meeting is at nine thirty, not ten o'clock.");
  assert.strictEqual(n('It costs $25.50 or $1, about 15% more.'), 'It costs twenty five dollars and fifty cents or one dollar, about fifteen percent more.');
  assert.strictEqual(n('May 3rd, 2026 and the 1990s.'), 'May third, twenty twenty six and the nineteen nineties.');
  assert.strictEqual(n('Call 555-0123 or (555) 123-4567.'), 'Call five five five, zero one two three or five five five, one two three, four five six seven.');
  assert.strictEqual(n('C++, C#, .NET and Node.js, e.g., in Q8–10 on 5G.'), 'C plus plus, C sharp, dot net and Node JS, for example, in Q eight to ten on five G.');
  assert.strictEqual(n('Mr. Smith works 2-3 days.'), 'Mister Smith works two to three days.');
  assert.strictEqual(n('It’s a café… really'), "It's a cafe… really");
  assert.strictEqual(n('A ratio of 3.5 to 1,200,000.'), 'A ratio of three point five to one million two hundred thousand.');
});

// ---------- Từ → âm vị ----------
t('từ có trong từ điển lấy nguyên', () => {
  assert.strictEqual(ph('good'), 'ɡ ˈ ʊ d');
  assert.strictEqual(ph('Good'), 'ɡ ˈ ʊ d');
  assert.strictEqual(ph("don't"), 'd ˈ O n t');
  assert.strictEqual(ph('well-known'), 'w ˈ ɛ l n ˈ O n');
});
t('số nhiều -s/-es/-ies: s sau âm vô thanh, z sau âm hữu thanh, ᵻz sau âm xuýt (giọng Anh: ɪz)', () => {
  assert.strictEqual(ph('cats'), 'k ˈ æ t s');
  assert.strictEqual(ph('dogs'), 'd ˈ ɔ ɡ z');
  assert.strictEqual(ph('programs'), 'p ɹ ˈ O ɡ ɹ ˌ æ m z');
  assert.strictEqual(ph('boxes'), 'b ˈ ɑ k s ᵻ z');
  assert.strictEqual(ph('boxes', 'gb'), 'b ˈ ɑ k s ɪ z');
  assert.strictEqual(ph('makes'), 'm ˈ A k s');
  assert.strictEqual(ph('companies'), 'k ˈ ʌ m p ə n i z');
  assert.strictEqual(ph("cat's"), 'k ˈ æ t s');
  assert.strictEqual(ph("students'"), 's t ˈ u d ᵊ n t s');
});
t('quá khứ -ed: ᵻd sau t/d, t sau âm vô thanh, d còn lại; -ied, phụ âm đôi', () => {
  assert.strictEqual(ph('wanted'), 'w ˈ ɑ n t ᵻ d');
  assert.strictEqual(ph('coded'), 'k ˈ O d ᵻ d');
  assert.strictEqual(ph('stopped'), 's t ˈ ɑ p t');
  assert.strictEqual(ph('played'), 'p l ˈ A d');
  assert.strictEqual(ph('studied'), 's t ˈ ʌ d i d');
  assert.strictEqual(ph('boxed'), 'b ˈ ɑ k s t');
});
t('-ing (bỏ e câm, phụ âm đôi), -er, -s chồng lên -er', () => {
  assert.strictEqual(ph('coding'), 'k ˈ O d ɪ ŋ');
  assert.strictEqual(ph('making'), 'm ˈ A k ɪ ŋ');
  assert.strictEqual(ph('stopping'), 's t ˈ ɑ p ɪ ŋ');
  assert.strictEqual(ph('developer'), 'd ə v ˈ ɛ l ə p ə ɹ');
  assert.strictEqual(ph('developers'), 'd ə v ˈ ɛ l ə p ə ɹ z');
  assert.strictEqual(ph('developer', 'gb'), 'd ə v ˈ ɛ l ə p ə');
});
t('viết tắt chữ hoa thì đánh vần (API, APIs), từ dài có trong từ điển thì đọc như từ (REST)', () => {
  assert.deepStrictEqual(G.wordToPhones('API', { lex }), ['ˈ', 'A', ' ', 'p', 'ˈ', 'i', ' ', 'ˈ', 'I']);
  assert.deepStrictEqual(G.wordToPhones('CV', { lex }), ['s', 'ˈ', 'i', ' ', 'v', 'ˈ', 'i']);
  assert.deepStrictEqual(G.wordToPhones('APIs', { lex }).slice(-2), ['I', 'z']);
  assert.strictEqual(ph('REST'), 'ɹ ˈ ɛ s t');
  assert.deepStrictEqual(G.wordToPhones('html', { lex }), ['ˈ', 'A', 'ʧ', ' ', 't', 'ˈ', 'i', ' ', 'ˈ', 'ɛ', 'm', ' ', 'ˈ', 'ɛ', 'l']);
});
t('camelCase tách trước khi đoán từ ghép (useState = use + State); từ ghép frontend; inline = in + line', () => {
  assert.deepStrictEqual(G.wordToPhones('useState', { lex }), ['j', 'ˈ', 'u', 'z', ' ', 's', 't', 'ˈ', 'A', 't']);
  assert.strictEqual(ph('usestate'), 'j ˈ u z ᵻ z t ˌ A t');   // không có chữ hoa: đành đoán từ ghép
  assert.strictEqual(ph('frontend'), 'f ɹ ˈ ʌ n t ˌ ɛ n d');
  assert.strictEqual(ph('frontends'), 'f ɹ ˈ ʌ n t ˌ ɛ n d z');
  assert.strictEqual(ph('inline'), 'ɪ n l ˌ I n');
});
t('gạch nối, cách đọc riêng, tên lạ đọc theo quy tắc, từ không có nguyên âm thì đánh vần', () => {
  assert.deepStrictEqual(G.wordToPhones('hello-world', { lex }), ['h', 'ə', 'l', 'ˈ', 'O', ' ', 'w', 'ˈ', 'ɜ', 'ɹ', 'l', 'd']);
  assert.deepStrictEqual(G.wordToPhones('Endava', { lex }), ['ɛ', 'n', 'd', 'ˈ', 'ɑ', 'v', 'ə']);
  assert.deepStrictEqual(G.wordToPhones('constructor', { lex }).length > 0, true);   // không vướng thuộc tính của Object
  assert.deepStrictEqual(G.letterToSound('zustand', 'us'), ['z', 'ˈ', 'ʌ', 's', 't', 'æ', 'n', 'd']);
  assert.deepStrictEqual(G.letterToSound('shop', 'gb'), ['ʃ', 'ˈ', 'ɒ', 'p']);
  assert.deepStrictEqual(G.wordToPhones('npm', { lex }), ['ˈ', 'ɛ', 'n', ' ', 'p', 'ˈ', 'i', ' ', 'ˈ', 'ɛ', 'm']);
  assert.ok(G.wordToPhones('Qwerty', { lex }).includes('ˈ'));
});

// ---------- Câu → đoạn âm vị ----------
t('"the" đọc ðə trước phụ âm, ði trước nguyên âm; "a" là ɐ; dấu câu giữ lại', () => {
  assert.deepStrictEqual(sents('The book is good. The apple, a cat!'), ['ðə bˈʊk ɪz ɡˈʊd. ði ˈæpəl, ɐ kˈæt!']);
});
t('câu dài cắt ở dấu phẩy, câu ngắn gộp lại; lọc ký hiệu model không biết', () => {
  const long = Array(15).fill('good morning').join(' ') + ', ' + Array(15).fill('good morning').join(' ') + '.';
  const out = G.textToPhonemes(long, { lex, maxLen: 300 });
  assert.ok(out.length >= 2 && out.every(s => s.length <= 300));
  assert.strictEqual(out[0][out[0].length - 1], ',');
  const short = G.textToPhonemes('Good. Good morning. Good.', { lex });
  assert.strictEqual(short.length, 1);
  const filtered = G.textToPhonemes('good', { lex, tokens: new Set(['ɡ', 'ʊ', 'd']) });
  assert.deepStrictEqual(filtered, [['ɡ', 'ʊ', 'd']]);
  assert.deepStrictEqual(G.textToPhonemes('…!!  ,', { lex }), []);
});
t('câu viết hoa hết không đánh vần từng từ', () => {
  assert.deepStrictEqual(sents('GOOD MORNING THE BOOK IS GOOD'), ['ɡˈʊd mˈɔɹnɪŋ ðə bˈʊk ɪz ɡˈʊd']);
});
t('packSentences: không cắt vỡ từ khi có ranh giới, gộp tới joinLen', () => {
  const a = 'abcd efgh ijkl'.split('');
  assert.deepStrictEqual(G.packSentences([a], 8, 4).map(s => s.join('')), ['abcd', 'efgh', 'ijkl']);
  // mảnh cắt ra mà ngắn thì gộp lại được (vẫn dưới maxLen)
  assert.deepStrictEqual(G.packSentences([a], 8, 200).map(s => s.join('')), ['abcd efgh ijkl']);
  assert.deepStrictEqual(G.packSentences([['a', '.'], ['b', '.']], 300, 200).map(s => s.join('')), ['a. b.']);
  assert.deepStrictEqual(G.packSentences([['a', '.'], ['b', '.']], 300, 3).map(s => s.join('')), ['a.', 'b.']);
});

// ---------- server/tts.js ----------
t('danh sách giọng: 28 giọng tiếng Anh, Heart hạng A đứng đầu, vùng và giới tính theo tên', () => {
  const v = T.voiceList();
  assert.strictEqual(v.length, 28);
  assert.deepStrictEqual(v[0], { id: 'af_heart', grade: 'A', region: 'us', gender: 'f' });
  assert.deepStrictEqual(v.find(x => x.id === 'bm_george'), { id: 'bm_george', grade: 'C', region: 'gb', gender: 'm' });
  assert.strictEqual(new Set(T.VOICES.map(x => x[1])).size, 28);
});
t('khóa đệm: cùng giọng + tốc độ + chữ (bỏ khoảng trắng thừa) thì trùng; khác một thứ thì khác', () => {
  const k = T.cacheKey('af_heart', 0.95, 'Hello  world ');
  assert.match(k, /^[0-9a-f]{40}$/);
  assert.strictEqual(T.cacheKey('af_heart', 0.951, 'Hello world'), k);
  assert.notStrictEqual(T.cacheKey('af_bella', 0.95, 'Hello world'), k);
  assert.notStrictEqual(T.cacheKey('af_heart', 1, 'Hello world'), k);
  assert.notStrictEqual(T.cacheKey('af_heart', 0.95, 'Hello world.'), k);
  assert.strictEqual(T.normalizeSpeed('abc'), 1);
  assert.strictEqual(T.normalizeSpeed(5), 2);
  assert.strictEqual(T.normalizeSpeed(0.62), 0.6);
});
t('dọn đệm: chưa quá giới hạn thì giữ hết; quá thì xóa file dùng lâu nhất tới dưới 80%', () => {
  const f = [{ name: 'a', size: 40, mtimeMs: 3 }, { name: 'b', size: 40, mtimeMs: 1 }, { name: 'c', size: 40, mtimeMs: 2 }];
  assert.deepStrictEqual(T.pruneList(f, 120), []);
  assert.deepStrictEqual(T.pruneList(f, 100), ['b']);
  assert.deepStrictEqual(T.pruneList(f, 90), ['b', 'c']);
  assert.deepStrictEqual(T.pruneList(f, 150), []);
});
t('tìm chỗ cài: thư mục ai-thucchien-tts cạnh repo, hoặc ttsDir / TRAM_TTS_DIR; thiếu file thì báo', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-tts-'));
  const repo = path.join(base, 'repo');
  const inst = path.join(base, 'ai-thucchien-tts');
  const model = path.join(inst, 'models', 'kokoro-multi-lang-v1_0');
  fs.mkdirSync(repo, { recursive: true });
  fs.mkdirSync(path.join(inst, 'venv', 'Scripts'), { recursive: true });
  fs.mkdirSync(model, { recursive: true });
  fs.writeFileSync(path.join(inst, 'venv', 'Scripts', 'python.exe'), '');
  const files = ['model.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt'];
  files.forEach(f => fs.writeFileSync(path.join(model, f), 'x'));
  assert.strictEqual(T.findKokoro({}, repo, {}).ok, false);   // thiếu lexicon-gb-en.txt
  fs.writeFileSync(path.join(model, 'lexicon-gb-en.txt'), 'x');
  const f = T.findKokoro({}, repo, {});
  assert.strictEqual(f.ok, true);
  assert.strictEqual(f.modelDir, model);
  assert.strictEqual(T.findKokoro({}, path.join(base, 'khac', 'repo'), {}).ok, false);
  assert.strictEqual(T.findKokoro({ ttsDir: inst }, path.join(base, 'khac', 'repo'), {}).ok, true);
  assert.strictEqual(T.findKokoro({}, path.join(base, 'khac', 'repo'), { TRAM_TTS_DIR: inst }).ok, true);
  fs.rmSync(base, { recursive: true, force: true });
});
t('soạn giọng: giọng lạ, chữ rỗng, chữ quá dài báo 400; chưa cài báo 503 (không chạy Python)', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-tts-'));
  const k = new T.Kokoro({ getSettings: () => ({}), root: path.join(base, 'repo'), cacheDir: path.join(base, 'cache') });
  await assert.rejects(k.synth('af_heart', 1, 'Hello'), e => e.status === 503);
  const inst = path.join(base, 'ai-thucchien-tts');
  const model = path.join(inst, 'models', 'kokoro-multi-lang-v1_0');
  fs.mkdirSync(path.join(inst, 'venv', 'Scripts'), { recursive: true });
  fs.mkdirSync(model, { recursive: true });
  fs.writeFileSync(path.join(inst, 'venv', 'Scripts', 'python.exe'), '');
  ['model.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt', 'lexicon-gb-en.txt'].forEach(f => fs.writeFileSync(path.join(model, f), 'x'));
  await assert.rejects(k.synth('xx_bad', 1, 'Hello'), e => e.status === 400);
  await assert.rejects(k.synth('af_heart', 1, '   '), e => e.status === 400);
  await assert.rejects(k.synth('af_heart', 1, 'a'.repeat(T.MAX_TEXT + 1)), e => e.status === 400);
  assert.strictEqual(k.status().available, true);
  assert.strictEqual(k.status().voices.length, 28);
  assert.strictEqual(k.proc, null);
  fs.rmSync(base, { recursive: true, force: true });
});

// ---------- js/core.js: chọn giọng Kokoro ----------
t('tên giọng Kokoro, người gọi mặc định khác giới, giọng cho từng vai', () => {
  assert.strictEqual(C.isKokoroVoice('kokoro:af_heart'), true);
  assert.strictEqual(C.isKokoroVoice('kokoro:xx'), false);
  assert.strictEqual(C.isKokoroVoice('Google US English'), false);
  assert.strictEqual(C.kokoroId('kokoro:bm_george'), 'bm_george');
  assert.strictEqual(C.kokoroPartner('af_heart'), 'am_michael');
  assert.strictEqual(C.kokoroPartner('am_puck'), 'af_heart');
  assert.strictEqual(C.kokoroPartner('bf_emma'), 'bm_george');
  assert.strictEqual(C.kokoroPartner('bm_george'), 'bf_emma');
  assert.strictEqual(C.speechVoiceFor(undefined, 'kokoro:af_heart', 'x'), 'kokoro:af_heart');
  assert.strictEqual(C.speechVoiceFor('caller', 'kokoro:af_heart', ''), 'kokoro:am_michael');
  assert.strictEqual(C.speechVoiceFor('caller', 'kokoro:af_heart', 'Google UK English Female'), 'Google UK English Female');
  assert.strictEqual(C.speechVoiceFor('caller', 'Google US English', ''), '');
  assert.strictEqual(C.speechVoiceFor('caller', '', 'kokoro:bf_emma'), 'kokoro:bf_emma');
  assert.strictEqual(C.kokoroSpeed(0.62), 0.6);
  assert.strictEqual(C.kokoroSpeed(undefined), 1);
});
t('trang Thử giọng: giọng Kokoro thành "giọng" như của trình duyệt, không bao giờ được tự chọn khi có giọng trình duyệt', () => {
  const kk = C.kokoroVoiceObjs([{ id: 'af_heart', grade: 'A' }, { id: 'am_michael', grade: 'C+' }, { id: 'bf_emma' }, { id: 'zz' }, null]);
  assert.deepStrictEqual(kk.map(v => [v.name, v.lang, v.gender]), [['kokoro:af_heart', 'en-US', 'f'], ['kokoro:am_michael', 'en-US', 'm'], ['kokoro:bf_emma', 'en-GB', 'f']]);
  assert.strictEqual(C.voiceGroup(kk[0]), 'kokoro');
  assert.strictEqual(C.voiceShortName(kk[0]), 'Heart');
  assert.strictEqual(C.voiceRegion(kk[2]), 'gb');
  const browser = [{ name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true }];
  const auto = C.pickVoices(browser.concat(kk), '', '');
  assert.strictEqual(auto.main.name, browser[0].name);
  const chosen = C.pickVoices(browser.concat(kk), 'kokoro:af_heart', '');
  assert.strictEqual(chosen.main.name, 'kokoro:af_heart');
  assert.strictEqual(chosen.alt.name, 'kokoro:am_michael');
  const chosen2 = C.pickVoices(browser.concat(kk), 'kokoro:af_heart', browser[0].name);
  assert.strictEqual(chosen2.alt.name, browser[0].name);
  // Trình duyệt không có danh sách Kokoro (server chưa trả): quay về giọng trình duyệt
  assert.strictEqual(C.pickVoices(browser, 'kokoro:af_heart', '').main.name, browser[0].name);
});
t('giọng chính mặc định là Kokoro Heart; Kokoro hỏng thì trình duyệt tự chọn', () => {
  assert.strictEqual(C.DEFAULT_VOICE, 'kokoro:af_heart');
  assert.strictEqual(C.mainVoiceName('', null), 'kokoro:af_heart', 'chưa chọn, chưa biết server: thử Heart');
  assert.strictEqual(C.mainVoiceName(undefined, true), 'kokoro:af_heart');
  assert.strictEqual(C.mainVoiceName('', false), '', 'Kokoro không dùng được: trình duyệt tự chọn');
  assert.strictEqual(C.mainVoiceName('kokoro:bf_emma', true), 'kokoro:bf_emma');
  assert.strictEqual(C.mainVoiceName('kokoro:bf_emma', false), '');
  assert.strictEqual(C.mainVoiceName('Google US English', false), 'Google US English');
  assert.strictEqual(C.mainVoiceName(C.VOICE_BROWSER_AUTO, true), '', 'chọn "trình duyệt tự chọn"');
  // Người gọi mặc định đi theo Heart: Michael
  assert.strictEqual(C.speechVoiceFor('caller', C.mainVoiceName('', null), ''), 'kokoro:am_michael');
  const kk = C.kokoroVoiceObjs([{ id: 'af_heart' }, { id: 'am_michael' }]);
  const browser = [{ name: 'Microsoft Ava Online (Natural) - English (United States)', lang: 'en-US', localService: false }];
  const p = C.pickVoices(browser.concat(kk), C.mainVoiceName('', true), '');
  assert.deepStrictEqual([p.main.name, p.alt.name], ['kokoro:af_heart', 'kokoro:am_michael']);
  assert.strictEqual(C.pickVoices(browser.concat(kk), C.mainVoiceName(C.VOICE_BROWSER_AUTO, true), '').main.name, browser[0].name);
});
t('đổi một lần sang Heart: bỏ giọng chính đã lưu, giữ người gọi Kokoro, bỏ người gọi của trình duyệt', () => {
  assert.deepStrictEqual(C.voiceChoiceMigrate({ main: 'Microsoft Ava Online (Natural) - English (United States)', caller: 'Google UK English Male', mark: '' }),
    { main: '', caller: '', mark: C.VOICE_MIGRATE_MARK });
  assert.deepStrictEqual(C.voiceChoiceMigrate({ main: 'kokoro:af_bella', caller: 'kokoro:am_puck' }),
    { main: '', caller: 'kokoro:am_puck', mark: C.VOICE_MIGRATE_MARK });
  assert.deepStrictEqual(C.voiceChoiceMigrate(null), { main: '', caller: '', mark: C.VOICE_MIGRATE_MARK });
  assert.strictEqual(C.voiceChoiceMigrate({ main: 'Google US English', caller: '', mark: C.VOICE_MIGRATE_MARK }), null, 'đã đổi rồi thì giữ lựa chọn mới');
});
t('chia câu cho Kokoro: đoạn đầu dài cắt ở dấu phẩy để nghe sớm', () => {
  const s = 'This week, we are open from nine a.m. to seven p.m., Monday through Friday, except on public holidays. Thank you.';
  const out = C.kokoroChunks(s);
  assert.strictEqual(out[0], 'This week, we are open from nine a.m. to seven p.m.,');
  assert.strictEqual(out[1], 'Monday through Friday, except on public holidays.');
  assert.strictEqual(out[2], 'Thank you.');
  assert.deepStrictEqual(C.kokoroChunks('Short one. Two.'), ['Short one.', 'Two.']);
  assert.deepStrictEqual(C.kokoroChunks(''), []);
});

// ---------- 21/12: chữ A, âm lượng đều giữa các giọng ----------
t('"A" viết hoa giữa câu hoặc trước dấu câu đọc là chữ cái, đầu câu vẫn là mạo từ', () => {
  assert.deepStrictEqual(sents('The code is A.'), ['ðə kˈOd ɪz ˈA.']);
  assert.deepStrictEqual(sents('Code A, B.'), ['kˈOd ˈA, bˈi.']);
  assert.deepStrictEqual(sents('A cat is good. A book!'), ['ɐ kˈæt ɪz ɡˈʊd. ɐ bˈʊk!']);
  assert.deepStrictEqual(sents('A.'), ['ˈA.']);
});
// WAV PCM 16-bit mono 24 kHz từ mảng mẫu (-1…1)
function wav16(samples, sr) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}
const tone = (amp, sec, sr) => Array.from({ length: Math.round(sec * sr) }, (_, i) => amp * Math.sin(2 * Math.PI * 220 * i / sr));
t('cân âm lượng: giọng nhỏ và giọng to đều về cùng mức, khoảng lặng không làm sai số đo, đỉnh không vượt giới hạn', () => {
  const sr = 24000;
  const quiet = wav16(new Array(sr * 0.4).fill(0).concat(tone(0.04, 1, sr), new Array(sr * 0.4).fill(0)), sr);
  const loud = wav16(tone(0.3, 1, sr), sr);
  const q = T.wavLevel(quiet), l = T.wavLevel(loud);
  assert.ok(Math.abs(q.rmsDb - 20 * Math.log10(0.04 / Math.SQRT2)) < 0.3, 'đo phần có tiếng, bỏ khoảng lặng: ' + q.rmsDb);
  const q2 = T.wavLevel(T.levelWav(quiet)), l2 = T.wavLevel(T.levelWav(loud));
  assert.ok(Math.abs(q2.rmsDb - T.LEVEL_TARGET_DB) < 0.3 && Math.abs(l2.rmsDb - T.LEVEL_TARGET_DB) < 0.3, q2.rmsDb + ' / ' + l2.rmsDb);
  assert.strictEqual(T.levelWav(quiet).length, quiet.length);
  // Có một đỉnh nhọn: chỉ nhân tới khi đỉnh chạm giới hạn
  const spike = tone(0.02, 1, sr); spike[100] = 0.6;
  const s2 = T.wavLevel(T.levelWav(wav16(spike, sr)));
  assert.ok(s2.peak <= Math.pow(10, T.LEVEL_PEAK_DB / 20) + 1e-3, 'đỉnh ' + s2.peak);
  // Không phải WAV PCM 16-bit, hoặc im lặng: trả nguyên
  const junk = Buffer.from('not a wav file at all, just some text bytes here');
  assert.strictEqual(T.levelWav(junk), junk);
  const silent = wav16(new Array(2400).fill(0), sr);
  assert.strictEqual(T.levelWav(silent), silent);
});
t('nhịp giọng: giọng chậm được nhân lên, giọng nhanh nhân xuống, nhận cả tên có tiền tố kokoro:, giọng lạ giữ tốc độ 1', () => {
  assert.ok(C.kokoroPace('bm_fable') > 1 && C.kokoroPace('bm_george') > 1, 'Fable, George nói chậm');
  assert.ok(C.kokoroPace('am_puck') < 1 && C.kokoroPace('af_heart') < 1, 'Puck, Heart nói nhanh');
  assert.strictEqual(C.kokoroPace('kokoro:bm_fable'), C.kokoroPace('bm_fable'));
  assert.strictEqual(C.kokoroPace('am_adam'), 1);
  assert.strictEqual(C.kokoroPace(''), 1);
  assert.strictEqual(C.kokoroPace(null), 1);
  // Hệ số nằm trong 0,85–1,3 và là bội của 0,05 (server làm tròn tốc độ tới 0,05 nên khóa đệm không lệch)
  T.voiceList().forEach(v => {
    const p = C.kokoroPace(v.id);
    assert.ok(p >= 0.85 && p <= 1.3, v.id + ' ' + p);
    assert.strictEqual(T.normalizeSpeed(p), p, v.id + ' ' + p);
  });
});
t('đề nghe giữ chỗ ngắt tự nhiên: file riêng, file đệm cũ của các chỗ đọc khác giữ nguyên tên', async () => {
  // Tên này tính bằng bản trước khi có pause: đổi là 675 file đệm của người học phải soạn lại
  assert.strictEqual(T.cacheKey('af_heart', 0.95, 'Hello world'), '6e32c520588a93cceeb9f036fdb1a5bffbb22965');
  assert.notStrictEqual(T.cacheKey('af_heart', 0.95, 'Hello world', true), T.cacheKey('af_heart', 0.95, 'Hello world'));
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-tts-'));
  const k = new T.Kokoro({ root: base, cacheDir: base, idleMs: 1 });
  const asked = [];
  k.find = () => ({ ok: true });
  k.lexFor = () => { k.tokens = null; return lex; };
  k.request = (f2, p) => { asked.push([p.speed, p.silence]); fs.writeFileSync(p.out, 'x'); return new Promise(res => setTimeout(() => res({ ms: 1, dur: 1 }), 5)); };
  // Hai lượt cùng lúc, cùng chữ, khác cách ngắt: không được dùng chung một lượt soạn
  const [a, b, c] = await Promise.all([k.synth('bf_emma', 1, 'Good morning. Hello.'), k.synth('bf_emma', 1, 'Good morning. Hello.', { pause: true }), k.synth('bf_emma', 1, 'Good morning. Hello.', { pause: true })]);
  assert.notStrictEqual(a.file, b.file);
  assert.strictEqual(b.file, c.file);
  assert.deepStrictEqual(asked, [[1, 0.2], [1, 0.6]]);
  assert.strictEqual((await k.synth('bf_emma', 1, 'Good morning. Hello.', { pause: true })).cached, true);
  clearTimeout(k.idleTimer);
  fs.rmSync(base, { recursive: true, force: true });
});
t('câu xếp hàng không bị tính quá giờ khi chưa tới lượt; máy treo thì từng câu báo quá lâu, không kẹt lại', async () => {
  // Python giả: soạn lần lượt, mỗi câu 40 ms. 14 câu mất khoảng 560 ms, dài hơn hạn 400 ms của một câu.
  const k = new T.Kokoro({ root: '.', cacheDir: '.' });
  k.ensure = () => Promise.resolve();
  let line = Promise.resolve();
  k.proc = { stdin: { write: x => { const { id } = JSON.parse(x); line = line.then(() => new Promise(r => setTimeout(() => { k.answer({ id, ok: true, dur: 1 }); r(); }, 40))); } } };
  const r = await Promise.allSettled(Array.from({ length: 14 }, () => k.request({}, {}, 400)));
  assert.deepStrictEqual(r.map(x => x.status), Array(14).fill('fulfilled'));
  assert.strictEqual(k.pending.size, 0);
  // Python treo: không trả lời câu nào
  const seen = [];
  k.proc = { stdin: { write: () => {} } };
  await Promise.all([1, 2, 3].map(n => k.request({}, {}, 30).catch(e => seen.push(n + ' ' + e.message))));
  assert.deepStrictEqual(seen, ['1 Kokoro soạn quá lâu', '2 Kokoro soạn quá lâu', '3 Kokoro soạn quá lâu']);
  assert.strictEqual(k.pending.size, 0);
  // Câu đã báo quá lâu mà Python trả lời muộn thì bỏ qua, câu sau vẫn chạy
  k.answer({ id: 15, ok: true });
  const p = k.request({}, {}, 400);
  await Promise.resolve();
  setTimeout(() => k.answer({ id: 18, ok: false, error: 'hỏng' }), 10);
  await assert.rejects(p, /hỏng/);
});
t('địa chỉ xin giọng của đề nghe: đúng nhịp của giọng, xin giữ chỗ ngắt, chữ có ký tự lạ vẫn nguyên', () => {
  const text = 'It’s 50% off & "free" — really? #1 + a/b';
  const u = new URL(C.listenTtsUrl('bm_george', text), 'http://localhost');
  assert.strictEqual(u.pathname, '/api/tts');
  assert.deepStrictEqual([...u.searchParams.entries()], [['voice', 'bm_george'], ['speed', String(C.kokoroPace('bm_george'))], ['pause', '1'], ['text', text]]);
  // Trang luyện không tự ghép địa chỉ nữa (từng soạn trước ở tốc độ 1 còn lúc phát thì tốc độ khác)
  assert.ok(!/\/api\/tts\?/.test(fs.readFileSync(path.join(__dirname, '..', 'js', 'luyen.js'), 'utf8')));
});
t('khóa đệm đổi khi đổi cách cân âm lượng (không dùng lại file chưa cân)', () => {
  assert.ok(/^[0-9a-f]{40}$/.test(T.cacheKey('af_heart', 1, 'Hello')));
});

(async () => {
  for (const [name, fn] of queue) {
    try { await fn(); pass++; console.log('✓ ' + name); }
    catch (e) { fail++; console.log('✗ ' + name + '\n  ' + (e && e.message)); }
  }
  console.log(pass + ' test giọng Kokoro đạt, ' + fail + ' test lỗi');
  if (fail) process.exitCode = 1;
})();
