/* Chữ tiếng Anh → âm vị cho Kokoro (giọng đọc chạy trên máy, xem server/tts.js).
   Vì sao tự làm: sherpa-onnx 2.0.3 đọc theo từ điển lexicon-us-en.txt / lexicon-gb-en.txt đi kèm model và BỎ QUA mọi từ
   không có trong từ điển, mà từ điển thiếu nhiều dạng thường gặp (programs, wanted, dogs, companies, API…).
   Ở đây tự đổi chữ thành âm vị rồi đưa thẳng âm vị cho model:
   - Chuẩn hóa: số, giờ (9:30), tiền ($25.50), %, số thứ tự (3rd), năm (2026), số điện thoại, a.m./p.m., e.g., Mr., C++, C#, .NET, Node.js.
   - Tra từ điển; không có thì ghép đuôi (-s/-es/-ies, -ed, -ing, -er, -ly, -ness…, 's, n't) từ gốc có trong từ điển,
     tách gạch nối, camelCase (TanStack, useEffect), từ ghép (frontend = front + end); viết tắt toàn chữ hoa (API, CV) và
     cụm không có nguyên âm (html, npm) thì đánh vần; tên lạ thì đọc theo quy tắc chữ → âm đơn giản.
   - Chia câu cho model: mỗi đoạn tối đa khoảng 300 ký hiệu (model nhận tối đa 510), gộp câu ngắn tới khoảng 200.
   Thuần (không đọc file): server/tts.js nạp từ điển rồi truyền vào. Có test trong tests/tts.test.js. */
'use strict';

// Từ điển: mỗi dòng "từ âm vị cách nhau bằng dấu cách" → Map(từ → chuỗi âm vị)
function parseLexicon(text) {
  const m = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const i = line.indexOf(' ');
    if (i <= 0) continue;
    const w = line.slice(0, i);
    if (!m.has(w)) m.set(w, line.slice(i + 1).trim());
  }
  return m;
}
// tokens.txt: "ký hiệu id" mỗi dòng (ký hiệu có thể là dấu cách) → Set ký hiệu model biết
function parseTokens(text) {
  const s = new Set();
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^(.+) (\d+)$/);
    if (m) s.add(m[1]);
  }
  return s;
}

// ---------------- Số → chữ ----------------
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function under100(n) { if (n < 20) return ONES[n]; const o = n % 10; return TENS[Math.floor(n / 10)] + (o ? ' ' + ONES[o] : ''); }
function under1000(n) {
  const h = Math.floor(n / 100), r = n % 100, p = [];
  if (h) p.push(ONES[h] + ' hundred');
  if (r || !h) p.push(under100(r));
  return p.join(' ');
}
const digitWords = s => String(s).split('').filter(c => /\d/.test(c)).map(c => ONES[Number(c)]).join(' ');
// Số nguyên → chữ ("1200" → "one thousand two hundred"); quá 12 chữ số thì đọc từng chữ số
function numberWords(raw) {
  const s = String(raw).replace(/,/g, '').replace(/^0+(?=\d)/, '');
  if (!/^\d+$/.test(s)) return '';
  if (s.length > 12) return digitWords(s);
  let n = Number(s);
  if (n === 0) return 'zero';
  const p = [];
  for (const [v, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) {
    if (n >= v) { p.push(under1000(Math.floor(n / v)) + ' ' + name); n %= v; }
  }
  if (n) p.push(under1000(n));
  return p.join(' ');
}
const ORD = Object.assign(Object.create(null), { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' });
function ordinalWords(raw) {
  const w = numberWords(raw);
  if (!w) return '';
  const parts = w.split(' ');
  const last = parts.pop();
  parts.push(ORD[last] || (/y$/.test(last) ? last.slice(0, -1) + 'ieth' : last + 'th'));
  return parts.join(' ');
}
// Năm: 1999 → nineteen ninety nine, 2026 → twenty twenty six, 2005 → two thousand five, 1900 → nineteen hundred
function yearWords(n) {
  if (n >= 2000 && n <= 2009) return numberWords(n);
  const hi = Math.floor(n / 100), lo = n % 100;
  if (lo === 0) return under100(hi) + ' hundred';
  return under100(hi) + ' ' + (lo < 10 ? 'oh ' + ONES[lo] : under100(lo));
}
const pluralWord = w => (/y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
// Giờ: 9:30 → nine thirty, 9:00 → nine o'clock (có a.m./p.m. phía sau thì bỏ o'clock), 9:05 → nine oh five
function timeWords(h, m, hasAmPm) {
  const hh = Number(h), mm = Number(m);
  if (mm === 0) return numberWords(hh) + (hasAmPm ? '' : " o'clock");
  return numberWords(hh) + ' ' + (mm < 10 ? 'oh ' + ONES[mm] : under100(mm));
}
function decimalWords(intPart, frac) {
  return (numberWords(intPart || '0') || 'zero') + ' point ' + digitWords(frac);
}
const CURRENCY = { '$': ['dollar', 'dollars', 'cent', 'cents'], '€': ['euro', 'euros', 'cent', 'cents'], '£': ['pound', 'pounds', 'penny', 'pence'] };
function moneyWords(sym, amount, scale) {
  const c = CURRENCY[sym] || CURRENCY.$;
  const clean = String(amount).replace(/,/g, '');
  if (scale) {
    const sc = /^k$/i.test(scale) ? 'thousand' : scale.toLowerCase();
    const [a, b] = clean.split('.');
    return (b ? decimalWords(a, b) : numberWords(a)) + ' ' + sc + ' ' + c[1];
  }
  const [a, b] = clean.split('.');
  const d = Number(a || 0), cents = b ? Number((b + '0').slice(0, 2)) : 0;
  const parts = [];
  if (d || !cents) parts.push(numberWords(String(d)) + ' ' + (d === 1 ? c[0] : c[1]));
  if (cents) parts.push(numberWords(String(cents)) + ' ' + (cents === 1 ? c[2] : c[3]));
  return parts.join(' and ');
}

// ---------------- Chuẩn hóa câu ----------------
const ABBR = [
  [/\be\.g\.(?=\W|$)/gi, 'for example'], [/\bi\.e\.(?=\W|$)/gi, 'that is'], [/\betc\.(?=\W|$)/gi, 'et cetera'],
  [/\bvs\.?(?=\s)/gi, 'versus'], [/\bapprox\.(?=\s)/gi, 'approximately'], [/\bMr\.(?=\s)/g, 'Mister'], [/\bMrs\.(?=\s)/g, 'Missus'],
  [/\bMs\.(?=\s)/g, 'Miz'], [/\bDr\.(?=\s)/g, 'Doctor'], [/\bJr\.(?=\s|$)/g, 'Junior'], [/\bInc\.(?=\s|$)/g, 'Incorporated'],
  [/\bLtd\.(?=\s|$)/g, 'Limited'], [/\bDept\.(?=\s)/g, 'Department'], [/\bext\.(?=\s*\d)/gi, 'extension'], [/\bNo\.(?=\s*\d)/g, 'number'],
];
function normalizeText(text) {
  let t = String(text || '');
  t = t.replace(/[’‘`´]/g, "'").replace(/[“”«»]/g, '"').replace(/ /g, ' ').replace(/\.{3,}/g, '…')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');   // café → cafe
  // Thuật ngữ lập trình
  t = t.replace(/\bC\+\+/g, 'C plus plus').replace(/\bC#(?!\w)/g, 'C sharp').replace(/(^|[\s(])\.NET\b/gi, '$1dot net')
    .replace(/\b([A-Za-z]+)\.js\b/g, '$1 JS');
  ABBR.forEach(([re, w]) => { t = t.replace(re, w); });
  // Tiền: $25.50, $5 million, €20, £3
  t = t.replace(/([$€£])\s?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(\s?(?:million|billion|thousand|k)\b)?/gi, (m0, sym, amt, sc) => ' ' + moneyWords(sym, amt, sc ? sc.trim() : '') + ' ');
  t = t.replace(/(\d+(?:\.\d+)?)\s?%/g, (m0, n) => (n.includes('.') ? decimalWords(...n.split('.')) : numberWords(n)) + ' percent');
  // Giờ có a.m./p.m.: 9am, 9:30 p.m. Dấu chấm của "p.m." là hết câu khi sau nó là hết đoạn hoặc chữ hoa
  // (trừ thứ/tháng: "7 p.m. Monday" vẫn là một câu).
  t = t.replace(/\b(\d{1,2})(?::(\d{2}))?\s?([ap])\.?\s?m\b(\.?)/gi, (m0, h, mm, ap, dot, off, str) => {
    const after = str.slice(off + m0.length);
    const het = dot && (/^\s*$/.test(after) || (/^\s+["']?[A-Z]/.test(after) && !/^\s+(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(after)));
    return (mm ? timeWords(h, mm, true) : numberWords(h)) + ' ' + ap.toUpperCase() + 'M' + (het ? '. ' : ' ');
  });
  // "a.m."/"p.m." đứng sau số đã viết bằng chữ ("nine a.m.")
  t = t.replace(/\b([ap])\.\s?m\.(?=[\s,;:!?]|$)/gi, (m0, ap, off, str) => {
    const after = str.slice(off + m0.length);
    const het = /^\s*$/.test(after) || (/^\s+["']?[A-Z]/.test(after) && !/^\s+(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(after));
    return ap.toUpperCase() + 'M' + (het ? '.' : '');
  });
  t = t.replace(/\b(\d{1,2}):(\d{2})\b/g, (m0, h, mm) => timeWords(h, mm, false));
  t = t.replace(/\b(\d+)(st|nd|rd|th)\b/gi, (m0, n) => ordinalWords(n));
  // Số điện thoại: đọc từng chữ số
  t = t.replace(/\(?\b(\d{3})\)?[-. ](\d{3})[-. ](\d{4})\b/g, (m0, a, b, c) => digitWords(a) + ', ' + digitWords(b) + ', ' + digitWords(c));
  t = t.replace(/\b(\d{3})-(\d{4})\b/g, (m0, a, b) => digitWords(a) + ', ' + digitWords(b));
  // Thập niên; tách chữ dính số (5G, B1, Q8); khoảng số; số thập phân; số có dấu phẩy; năm; số thường
  t = t.replace(/\b(1[1-9]|20)(\d0)s\b/g, (m0, a, b) => { const w = yearWords(Number(a + b)).split(' '); w.push(pluralWord(w.pop())); return w.join(' '); });
  t = t.replace(/(\d)([A-Za-z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2');
  t = t.replace(/\b(\d+)\s?[–-]\s?(\d+)\b/g, '$1 to $2');
  t = t.replace(/\b(\d+)\.(\d+)\b/g, (m0, a, b) => decimalWords(a, b));
  t = t.replace(/\b\d{1,3}(?:,\d{3})+\b/g, m0 => numberWords(m0));
  t = t.replace(/\b\d+\b/g, m0 => {
    const n = Number(m0);
    return m0.length === 4 && n >= 1100 && n <= 2099 ? yearWords(n) : numberWords(m0);
  });
  t = t.replace(/&/g, ' and ').replace(/@/g, ' at ').replace(/\+/g, ' plus ').replace(/=/g, ' equals ').replace(/#/g, ' number ')
    .replace(/[\/\\_*~^|<>{}\[\]]/g, ' ').replace(/[–—]/g, ', ').replace(/\s-\s/g, ', ');
  return t.replace(/\s+/g, ' ').replace(/\s+([,.;:!?…])/g, '$1').trim();
}

// ---------------- Từ → âm vị ----------------
const VOWEL_PH = new Set(['æ', 'a', 'ɛ', 'ɪ', 'ɑ', 'ɒ', 'ʌ', 'i', 'u', 'W', 'O', 'A', 'Y', 'I', 'ɔ', 'ɜ', 'ə', 'ʊ', 'e', 'o', 'ᵻ', 'ᵊ', 'Q']);
const VOICELESS = new Set(['p', 't', 'k', 'f', 'θ']);
const SIBILANT = new Set(['s', 'z', 'ʃ', 'ʒ', 'ʧ', 'ʤ']);
const STRESS = new Set(['ˈ', 'ˌ']);
const split = s => (s ? s.split(' ').filter(Boolean) : null);
function lastPhone(ph) { for (let i = ph.length - 1; i >= 0; i--) if (!STRESS.has(ph[i]) && ph[i] !== 'ː' && ph[i] !== ' ') return ph[i]; return ''; }
const reduced = acc => (acc === 'gb' ? 'ɪ' : 'ᵻ');
function addPlural(ph, acc) {
  const l = lastPhone(ph);
  if (SIBILANT.has(l)) return ph.concat(reduced(acc), 'z');
  return ph.concat(VOICELESS.has(l) ? 's' : 'z');
}
function addPast(ph, acc) {
  const l = lastPhone(ph);
  if (l === 't' || l === 'd' || l === 'ɾ') return ph.concat(reduced(acc), 'd');
  return ph.concat(VOICELESS.has(l) || l === 's' || l === 'ʃ' || l === 'ʧ' ? 't' : 'd');
}
// Đuôi ghép thêm (không đổi trọng âm của từ gốc)
const SUFFIX = {
  ing: () => ['ɪ', 'ŋ'], er: acc => (acc === 'gb' ? ['ə'] : ['ə', 'ɹ']), est: () => ['ə', 's', 't'], ly: () => ['l', 'i'],
  ness: () => ['n', 'ə', 's'], ment: () => ['m', 'ə', 'n', 't'], ful: () => ['f', 'ə', 'l'], less: () => ['l', 'ə', 's'],
  able: () => ['ə', 'b', 'ə', 'l'], ship: () => ['ʃ', 'ɪ', 'p'],
};
const PREFIX = [
  ['re', ['ɹ', 'ˌ', 'i']], ['un', ['ˌ', 'ʌ', 'n']], ['pre', ['p', 'ɹ', 'ˌ', 'i']], ['non', ['n', 'ˌ', 'ɑ', 'n']],
  ['multi', ['m', 'ˌ', 'ʌ', 'l', 't', 'i']], ['micro', ['m', 'ˌ', 'I', 'k', 'ɹ', 'O']], ['sub', ['s', 'ˌ', 'ʌ', 'b']],
  ['auto', ['ˌ', 'ɔ', 't', 'O']], ['co', ['k', 'ˌ', 'O']], ['de', ['d', 'ˌ', 'i']], ['mis', ['m', 'ˌ', 'ɪ', 's']],
];
// Cách đọc riêng (khóa viết thường) cho từ hay gặp mà từ điển không có: các từ đọc ghép (chữ hoa đơn = đánh vần),
// hoặc "/âm vị" viết thẳng theo ký hiệu của model.
const RESPELL = Object.assign(Object.create(null), {
  json: '/ʤ ˈ A s ə n', ajax: '/ˈ A ʤ æ k s', toeic: '/t ˈ O ɪ k', jpeg: '/ʤ ˈ A p ɛ ɡ', saas: '/s ˈ æ s', wifi: '/w ˈ I f I',
  yaml: '/j ˈ æ m ə l', oauth: '/ˈ O ɔ θ', nginx: 'engine X', sqlite: 'S Q lite', postgresql: 'post gress Q L', postgres: 'post gress',
  mysql: 'my S Q L', github: 'git hub', gitlab: 'git lab', ios: 'I O S', macos: 'mac O S', npm: 'N P M', js: 'J S', ts: 'T S',
  ok: 'okay', todo: 'to do', async: '/ˈ A s ɪ ŋ k', enum: '/ˈ i n ʌ m', nullptr: 'null pointer', stdout: 'standard out',
  stdin: 'standard in', std: 'standard', mutex: '/m j ˈ u t ɛ k s', endava: '/ɛ n d ˈ ɑ v ə', tailwind: 'tail wind',
  zustand: 'zoo stand', tanstack: 'tan stack', nextjs: 'next J S', nodejs: 'node J S', vite: '/v ˈ i t', axios: '/æ k s i ˈ O s',
  api: 'A P I', ui: 'U I', ux: 'U X', url: 'U R L', uri: 'U R I', cli: 'C L I', oop: 'O O P', dsa: 'D S A', faq: 'F A Q', utf: 'U T F',
  sdk: 'S D K', adb: 'A D B', mongodb: 'mongo D B', bcrypt: 'B crypt', okhttp: 'okay H T T P', tsconfig: 'T S config',
  kotlinx: 'kotlin X', androidx: 'android X', utils: '/j u t ˈ ɪ l z', int: '/ˈ ɪ n t', struct: '/s t ɹ ˈ ʌ k t', println: 'print line',
  sizeof: 'size of', typeof: 'type of', noexcept: 'no except', constexpr: '/k ˈ ɑ n s t ˌ ɛ k s p ə ɹ', iterator: '/ˈ ɪ t ə ɹ ˌ A t ə ɹ',
  stringify: '/s t ɹ ˈ ɪ ŋ ɪ f ˌ I', app: '/ˈ æ p', apps: '/ˈ æ p s', auth: '/ˈ ɔ θ', jsx: 'J S X', tsx: 'T S X', css: 'C S S',
  motorola: '/m ˌ O t ə ɹ ˈ O l ə', cloudinary: '/k l ˈ W d ɪ n ˌ ɛ ɹ i', multer: '/m ˈ ʌ l t ə ɹ', tuple: '/t ˈ u p ə l',
  deque: '/d ˈ ɛ k', vtable: 'V table', rvalue: 'R value', lvalue: 'L value', args: '/ˈ ɑ ɹ ɡ z', gmail: 'G mail', plugin: 'plug in',
  plugins: 'plug ins', malloc: '/m ˈ æ l ɑ k', pthread: 'P thread', fstream: 'F stream', jthread: 'J thread', cmake: 'C make',
  ctest: 'C test', uint: '/j ˈ u ˌ ɪ n t', consteval: 'const eval', pragma: '/p ɹ ˈ æ ɡ m ə', memoize: '/m ˈ ɛ m ə w ˌ I z',
  instanceof: 'instance of', vnpay: 'V N pay', zalopay: 'zalo pay', liskov: '/l ˈ ɪ s k ɑ f', gaussian: '/ɡ ˈ W s i ə n',
  qwen: '/k w ˈ ɛ n', groq: '/ɡ ɹ ˈ ɑ k', slugify: '/s l ˈ ʌ ɡ ɪ f ˌ I', slugified: '/s l ˈ ʌ ɡ ɪ f ˌ I d', urlencoded: 'U R L encoded',
  vertexai: 'vertex A I', tinymce: 'tiny M C E', id: '/ˌ I d ˈ i', ids: '/ˌ I d ˈ i z', req: '/ɹ ˈ ɛ k', res: '/ɹ ˈ ɛ z',
  dev: '/d ˈ ɛ v', devs: '/d ˈ ɛ v z', repo: '/ɹ ˈ i p O', repos: '/ɹ ˈ i p O z', config: '/k ˈ ɑ n f ɪ ɡ', regex: '/ɹ ˈ ɛ ɡ ɛ k s',
});
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
function spell(word, ctx) {
  const out = [];
  for (const ch of String(word).toLowerCase()) {
    if (!LETTERS.includes(ch)) continue;
    const ph = ch === 'a' ? ['ˈ', 'A'] : split(ctx.lex.get(ch));
    if (!ph) continue;
    if (out.length) out.push(' ');
    out.push(...ph);
  }
  return out;
}
const demote = ph => ph.map(p => (p === 'ˈ' ? 'ˌ' : p));
const hasVowelLetter = w => /[aeiouy]/i.test(w);

// Quy tắc chữ → âm đơn giản cho tên lạ (Zustand, Nguyen…): khớp dài nhất trước, trọng âm ở nguyên âm đầu
const LTS = [
  ['tion', 'ʃ ə n'], ['sion', 'ʒ ə n'], ['ough', 'O'], ['igh', 'I'], ['tch', 'ʧ'], ['sch', 's k'],
  ['ch', 'ʧ'], ['sh', 'ʃ'], ['th', 'θ'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'ŋ'], ['qu', 'k w'], ['gh', 'ɡ'],
  ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['ou', 'W'], ['ow', 'O'], ['ai', 'A'], ['ay', 'A'], ['ei', 'A'], ['ey', 'A'],
  ['oi', 'Y'], ['oy', 'Y'], ['au', 'ɔ'], ['aw', 'ɔ'], ['ie', 'i'], ['ue', 'u'], ['ew', 'u'], ['oa', 'O'],
  ['ar', 'ɑ ɹ', 'ɑ ː'], ['er', 'ɜ ɹ', 'ɜ ː'], ['ir', 'ɜ ɹ', 'ɜ ː'], ['ur', 'ɜ ɹ', 'ɜ ː'], ['or', 'ɔ ɹ', 'ɔ ː'],
  ['a', 'æ', 'a'], ['e', 'ɛ'], ['i', 'ɪ'], ['o', 'ɑ', 'ɒ'], ['u', 'ʌ'],
  ['b', 'b'], ['d', 'd'], ['f', 'f'], ['g', 'ɡ'], ['h', 'h'], ['j', 'ʤ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'],
  ['p', 'p'], ['q', 'k'], ['r', 'ɹ'], ['s', 's'], ['t', 't'], ['v', 'v'], ['w', 'w'], ['x', 'k s'], ['z', 'z'],
];
function letterToSound(word, acc) {
  let w = String(word).toLowerCase().replace(/[^a-z]/g, '');
  if (w.length > 3 && /[^aeiou]e$/.test(w)) w = w.slice(0, -1);   // e câm cuối từ
  w = w.replace(/([b-df-hj-np-tv-z])\1/g, '$1');                   // phụ âm đôi đọc như đơn
  const out = [];
  let i = 0, stressed = false;
  while (i < w.length) {
    const ch = w[i];
    let ph = null, len = 1;
    if (ch === 'c') ph = /[eiy]/.test(w[i + 1] || '') ? 's' : 'k';
    else if (ch === 'y') ph = i === 0 ? 'j' : (i === w.length - 1 ? 'i' : 'ɪ');
    else {
      const r = LTS.find(([g]) => w.startsWith(g, i));
      if (r) { ph = (acc === 'gb' && r[2]) ? r[2] : r[1]; len = r[0].length; }
    }
    i += len;
    if (!ph) continue;
    const syms = ph.split(' ');
    if (!stressed && VOWEL_PH.has(syms[0])) { out.push('ˈ'); stressed = true; }
    out.push(...syms);
  }
  return out;
}

// Ghép đuôi từ một gốc có trong từ điển. Trả mảng âm vị hoặc null.
function morph(w, ctx, depth) {
  if (depth <= 0 || w.length < 3) return null;
  const acc = ctx.acc;
  const base = (s, min) => (s && s.length >= (min || 3) ? resolveLower(s, ctx, depth - 1) : null);
  const tryBases = (stems, f, min) => { for (const s of stems) { const ph = base(s, min); if (ph) return f(ph); } return null; };
  let r;
  if (/'s$/.test(w)) { r = tryBases([w.slice(0, -2)], ph => addPlural(ph, acc), 1); if (r) return r; }
  if (/s'$/.test(w)) { r = tryBases([w.slice(0, -1)], ph => ph, 1); if (r) return r; }
  if (/n't$/.test(w)) { r = tryBases([w.slice(0, -3)], ph => ph.concat('n', 't'), 1); if (r) return r; }
  for (const [suf, add] of [["'ll", ['l']], ["'re", ['ɹ']], ["'ve", ['v']], ["'d", ['d']], ["'m", ['m']]]) {
    if (w.endsWith(suf)) { r = tryBases([w.slice(0, -suf.length)], ph => ph.concat(add), 1); if (r) return r; }
  }
  if (w.includes("'")) return null;
  if (/ies$/.test(w) && w.length > 4) { r = tryBases([w.slice(0, -3) + 'y'], ph => addPlural(ph, acc)); if (r) return r; }
  if (/[^s]s$/.test(w)) { r = tryBases([w.slice(0, -1)], ph => addPlural(ph, acc)); if (r) return r; }
  if (/(s|x|z|ch|sh)es$/.test(w)) { r = tryBases([w.slice(0, -2)], ph => addPlural(ph, acc)); if (r) return r; }
  if (/ied$/.test(w)) { r = tryBases([w.slice(0, -3) + 'y'], ph => addPast(ph, acc)); if (r) return r; }
  if (/ed$/.test(w)) {
    const st = w.slice(0, -2);
    const stems = [w.slice(0, -1), st];
    if (/([b-df-hj-np-tv-z])\1$/.test(st)) stems.push(st.slice(0, -1));
    r = tryBases(stems, ph => addPast(ph, acc)); if (r) return r;
  }
  if (/ying$/.test(w)) { r = tryBases([w.slice(0, -4) + 'ie'], ph => ph.concat(SUFFIX.ing())); if (r) return r; }
  if (/ing$/.test(w) && w.length > 5) {
    const st = w.slice(0, -3);
    const stems = [st + 'e', st];
    if (/([b-df-hj-np-tv-z])\1$/.test(st)) stems.push(st.slice(0, -1));
    r = tryBases(stems, ph => ph.concat(SUFFIX.ing())); if (r) return r;
  }
  for (const suf of ['ness', 'ment', 'ful', 'less', 'able', 'ship', 'est', 'er', 'ly']) {
    if (!w.endsWith(suf) || w.length < suf.length + 3) continue;
    const st = w.slice(0, -suf.length);
    const stems = [st];
    if (/i$/.test(st)) stems.push(st.slice(0, -1) + 'y');
    if (suf === 'er' || suf === 'est' || suf === 'able') stems.push(st + 'e');
    if (/([b-df-hj-np-tv-z])\1$/.test(st)) stems.push(st.slice(0, -1));
    r = tryBases(stems, ph => ph.concat(SUFFIX[suf](acc))); if (r) return r;
  }
  for (const [pre, pph] of PREFIX) {
    if (w.startsWith(pre) && w.length >= pre.length + 3) {
      const ph = resolveLower(w.slice(pre.length), ctx, depth - 1);
      if (ph) return pph.concat(ph);
    }
  }
  return null;
}
const SHORT_HEAD = new Set(['in', 'on', 'up', 'at', 'by', 'to', 'do', 'go', 'no', 'my', 'we', 'he', 'so', 'of', 'it', 'an', 'or', 'if']);
// Từ ghép hai phần có trong từ điển (frontend = front + end, codebase = code + base); phần sau được ghép đuôi
function compound(w, ctx, depth) {
  if (depth <= 0 || w.length < 6) return null;
  for (let i = w.length - 3; i >= 2; i--) {
    if (i === 2 && !SHORT_HEAD.has(w.slice(0, 2))) continue;
    const a = ctx.lex.get(w.slice(0, i));
    if (!a) continue;
    const b = resolveLower(w.slice(i), ctx, depth - 1, true);
    if (b) return split(a).concat(demote(b));
  }
  return null;
}
// Từ viết thường (đã bỏ dấu câu): tra từ điển → ghép đuôi → từ ghép. Trả mảng âm vị hoặc null.
function resolveLower(w, ctx, depth, noCompound) {
  const key = w + '|' + depth + (noCompound ? 'n' : '');
  if (ctx.memo.has(key)) return ctx.memo.get(key);
  let ph = split(ctx.lex.get(w));
  if (!ph && RESPELL[w]) ph = phraseToPhones(RESPELL[w], ctx);
  if (!ph) ph = morph(w, ctx, depth);
  if (!ph && !noCompound) ph = compound(w, ctx, depth);
  ctx.memo.set(key, ph || null);
  return ph || null;
}
function phraseToPhones(phrase, ctx) {
  if (phrase[0] === '/') return phrase.slice(1).split(' ').filter(Boolean);
  const out = [];
  phrase.split(' ').forEach(p => {
    const ph = /^[A-Z]$/.test(p) ? spell(p, ctx) : wordToPhones(p, ctx);
    if (!ph.length) return;
    if (out.length) out.push(' ');
    out.push(...ph);
  });
  return out;
}
// Một từ như trong câu (giữ chữ hoa để nhận ra viết tắt). Luôn trả mảng (có thể rỗng); ' ' ngăn các phần.
function wordToPhones(word, ctx) {
  const w = String(word).replace(/^'+|'+$/g, '');
  if (!w) return [];
  const lower = w.toLowerCase();
  if (RESPELL[lower]) return phraseToPhones(RESPELL[lower], ctx);
  if (w.length === 1) return lower === 'a' ? ['ɐ'] : (split(ctx.lex.get(lower)) || spell(w, ctx));
  // Viết tắt toàn chữ hoa: API, CV, SQL. Từ dài có trong từ điển (REST, CRUD) thì đọc như từ. Câu viết hoa hết thì đọc như thường.
  if (!ctx.shout && /^[A-Z]{2,6}s?$/.test(w)) {
    const core = /[A-Z]s$/.test(w) ? w.slice(0, -1) : w;
    if (!(core.length >= 4 && ctx.lex.get(core.toLowerCase()) && hasVowelLetter(core))) {
      const ph = spell(core, ctx);
      return core !== w ? addPlural(ph, ctx.acc) : ph;
    }
  }
  if (w.includes('-')) {
    const d = split(ctx.lex.get(lower));
    return d || phraseToPhones(w.split('-').filter(Boolean).join(' '), ctx);
  }
  const direct = split(ctx.lex.get(lower));
  if (direct) return direct;
  // camelCase / PascalCase / có chữ hoa giữa từ: TanStack, useEffect, MongoDB, iOS. Tách trước khi đoán từ ghép
  // (useState = use + State, không phải uses + tate).
  const parts = /[a-z][A-Z]|[A-Z]{2}[a-z]/.test(w) ? w.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z']+|\d+/g) || [] : [];
  if (parts.length > 1) {
    const out = [];
    parts.forEach(p => { const q = /^[A-Z]{2,}$/.test(p) ? spell(p, ctx) : wordToPhones(p, ctx); if (!q.length) return; if (out.length) out.push(' '); out.push(...q); });
    if (out.length) return out;
  }
  const ph = resolveLower(lower, ctx, 3);
  if (ph) return ph;
  if (!hasVowelLetter(lower)) return spell(lower, ctx);   // html, npm, mp
  // Tên lạ có đuôi số nhiều: đọc gốc theo quy tắc rồi thêm -s
  if (/[^s']s$/.test(lower) && lower.length > 4 && hasVowelLetter(lower.slice(0, -1))) return addPlural(letterToSound(lower.slice(0, -1), ctx.acc), ctx.acc);
  return letterToSound(lower, ctx.acc);
}

// ---------------- Câu → các đoạn âm vị cho model ----------------
const PUNCT_KEEP = new Set([',', '.', '!', '?', ';', ':', '…']);
const END = new Set(['.', '!', '?', '…']);
// ctx: { lex: Map, acc: 'us'|'gb', tokens?: Set ký hiệu model biết }. Trả mảng đoạn, mỗi đoạn là mảng ký hiệu.
function textToPhonemes(text, opts) {
  const o = opts || {};
  const ctx = { lex: o.lex || new Map(), acc: o.acc === 'gb' ? 'gb' : 'us', memo: new Map(), shout: false };
  const norm = normalizeText(text);
  const letters = norm.replace(/[^A-Za-z]/g, '');
  ctx.shout = letters.length >= 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.6;
  const toks = (norm.match(/[A-Za-z][A-Za-z']*(?:-[A-Za-z']+)*|[.!?…]+|[,;:]/g) || [])
    .map(tk => (/^[A-Za-z]/.test(tk) ? { w: tk, ph: wordToPhones(tk, ctx) } : { p: tk }));
  // "A" viết hoa giữa câu hoặc đứng ngay trước dấu câu là chữ cái (Plan A, mã bưu điện "E, H, three, nine, Q, A", "A or B"),
  // không phải mạo từ "ɐ". Câu viết hoa hết thì vẫn là mạo từ.
  toks.forEach((t, i) => {
    if (t.w !== 'A') return;
    const prev = toks[i - 1], next = toks[i + 1];
    const mid = !ctx.shout && prev && !(prev.p && END.has(prev.p[0]));
    if (mid || !next || next.p) t.ph = spell('A', ctx);
  });
  // "the" đọc "ðə" trước phụ âm, "ði" trước nguyên âm (từ điển chỉ có một cách)
  toks.forEach((t, i) => {
    if (!t.w || t.w.toLowerCase() !== 'the') return;
    const nx = toks[i + 1];
    const first = nx && nx.ph ? nx.ph.find(x => !STRESS.has(x)) : '';
    t.ph = VOWEL_PH.has(first) ? ['ð', 'i'] : ['ð', 'ə'];
  });
  const sentences = [];
  let cur = [];
  const pushSentence = () => { while (cur.length && cur[cur.length - 1] === ' ') cur.pop(); if (cur.length) sentences.push(cur); cur = []; };
  toks.forEach(t => {
    if (t.w) {
      if (!t.ph.length) return;
      if (cur.length && cur[cur.length - 1] !== ' ') cur.push(' ');
      cur.push(...t.ph);
      return;
    }
    const tk = t.p;
    const p = tk[0] === '…' ? '…' : tk[0];
    if (!PUNCT_KEEP.has(p) || !cur.length) return;
    if (cur[cur.length - 1] === ' ') cur.pop();
    if (PUNCT_KEEP.has(cur[cur.length - 1])) cur.pop();   // ",." → "."
    cur.push(p);
    if (END.has(p)) pushSentence(); else cur.push(' ');
  });
  pushSentence();
  const allowed = o.tokens instanceof Set && o.tokens.size ? o.tokens : null;
  const clean = sentences.map(s => (allowed ? s.filter(x => allowed.has(x)) : s)).filter(s => s.some(x => x !== ' ' && !PUNCT_KEEP.has(x)));
  return packSentences(clean, o.maxLen || 300, o.joinLen || 200);
}
// Câu dài quá maxLen ký hiệu thì cắt ở dấu phẩy/chấm phẩy gần nhất (không có thì ở ranh giới từ); câu ngắn gộp tới joinLen
function packSentences(sentences, maxLen, joinLen) {
  const pieces = [];
  sentences.forEach(s => {
    let rest = s.slice();
    while (rest.length > maxLen) {
      let cut = -1;
      for (let i = maxLen - 1; i > maxLen / 3; i--) if (rest[i] === ',' || rest[i] === ';' || rest[i] === ':') { cut = i + 1; break; }
      if (cut < 0) for (let i = maxLen - 1; i > 0; i--) if (rest[i] === ' ') { cut = i; break; }
      if (cut < 0) cut = maxLen;
      pieces.push(rest.slice(0, cut));
      rest = rest.slice(cut);
      while (rest[0] === ' ') rest.shift();
    }
    if (rest.length) pieces.push(rest);
  });
  const out = [];
  pieces.forEach(p => {
    const last = out[out.length - 1];
    if (last && last.length + 1 + p.length <= joinLen) last.push(' ', ...p);
    else out.push(p.slice());
  });
  return out.map(s => { while (s.length && s[s.length - 1] === ' ') s.pop(); return s; }).filter(s => s.length);
}

module.exports = {
  parseLexicon, parseTokens, numberWords, ordinalWords, yearWords, timeWords, moneyWords, normalizeText,
  wordToPhones: (word, opts) => wordToPhones(word, { lex: (opts && opts.lex) || new Map(), acc: opts && opts.acc === 'gb' ? 'gb' : 'us', memo: new Map(), shout: false }),
  letterToSound, textToPhonemes, packSentences, RESPELL,
};
