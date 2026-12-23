// Kiểm file khai đề (de.json, de-nghe.json, de-doc.json…) trước khi cho web dùng.
//   node scripts/kiem-de-json.js                              mọi file khai đề trong thư mục sách
//   node scripts/kiem-de-json.js "<thư mục sách>/de-nghe.json"  một hay vài file
// Báo LỖI (web không nhận hoặc sẽ chấm sai) và NGỜ (nên mở ảnh trang xem lại). Không ghi gì. Không in đáp án ra ngoài số câu đang xét.
const fs = require('fs');
const path = require('path');
const Core = require('../js/core.js');
const Cambridge = require('../server/cambridge.js');
const { folders } = require('./dat-de-json.js');

const ROMAN = /^(x{0,1}(ix|iv|v?i{0,3})|x)$/i;
// Dạng câu → kiểu đáp án phải có. letters: chữ cái xa nhất hợp lý
const LETTER_TYPES = { mcq: 'H', matching: 'L', 'match-info': 'N', 'match-features': 'N', endings: 'L' };
const TF = { tfng: ['TRUE', 'FALSE', 'NOT GIVEN'], ynng: ['YES', 'NO', 'NOT GIVEN'] };
const alts = v => String(v).split('/').map(x => x.trim()).filter(Boolean);
const isLetters = v => alts(v).every(x => /^[A-Z](, [A-Z])*$/.test(x));   // "C, E, F": một câu chọn ba đáp án ghi chung một ô
const words = s => s.replace(/[()]/g, ' ').trim().split(/\s+/).filter(Boolean);

// Một đề: t là mục trong "tests" của file khai. → { errors: [], warns: [], units: số Part/Passage dùng được, keyed: số câu có đáp án }
function checkTest(t) {
  const errors = [], warns = [];
  const L = t.skill === 'listening', sk = L ? 'listening' : 'reading';
  const secs = Core.ieltsSecs(sk, t.secQ);
  const nSec = secs.length;
  const dup = Array.isArray(t.dupOf) ? t.dupOf : [];
  const sp = Array.isArray(t.secPages) ? t.secPages.map(Number) : [];
  const live = secs.map((_, i) => i).filter(i => (!sp.length || sp[i] > 0) && !dup[i] && !(L && (t.audio || []).filter(Boolean).length > 1 && !(t.audio || [])[i]));
  if (sp.length && sp.length !== nSec) errors.push('"secPages" có ' + sp.length + ' số, cần ' + nSec);
  if (!sp.length) warns.push('chưa khai "secPages", web chỉ mở được trang đầu của đề');
  const own = Array.isArray(t.secPdfs) ? t.secPdfs : [];
  const asc = sp.filter((p, i) => p > 0 && !own[i]);
  if (asc.some((p, i) => i && p < asc[i - 1])) errors.push('"secPages" không tăng dần: ' + sp.join(', '));
  if (L && (t.audio || []).filter(Boolean).length === 1 && !t.audioAt && live.length > 1) warns.push('một file nghe cho cả đề mà chưa khai "audioAt": không tách Part được');
  // [0, 0] ở một Part là nghe trọn file của Part đó
  if (L && Array.isArray(t.audioAt)) t.audioAt.forEach((a, i) => { if (live.includes(i) && !(Array.isArray(a) && (a[1] === 0 || (a[1] - a[0] >= 120 && a[1] - a[0] <= 900)))) warns.push('Part ' + (i + 1) + ': đoạn nghe ' + JSON.stringify(a) + ' ngắn hoặc dài bất thường'); });
  if (t.keyNotes !== undefined && !(Array.isArray(t.keyNotes) && t.keyNotes.every(x => typeof x === 'string' && x.trim() && x.length <= 400))) errors.push('"keyNotes" phải là mảng các câu chữ, mỗi câu không trống và tối đa 400 ký tự');
  const key = Core.ieltsManifestKey(t.key);
  const ty = Core.ieltsTypesFromRanges((Array.isArray(t.types) ? t.types : []).map(r => (Array.isArray(r) ? { from: r[0], to: r[1], type: r[2] } : r)), sk);
  const okType = new Set(Core.IELTS_TYPES[sk].map(x => x.id));
  (Array.isArray(t.types) ? t.types : []).forEach(r => { const id = Array.isArray(r) ? r[2] : r && r.type; if (!okType.has(id)) errors.push('dạng câu "' + id + '" không có trong ' + sk); });
  const need = [];
  // missQ: câu bản in bị mất, không đòi đáp án; khai mà vẫn có đáp án là khai nhầm
  const lost = t.missQ === undefined ? [] : Array.isArray(t.missQ) ? t.missQ : [0];
  if (lost.some(q => !Number.isInteger(q) || q < 1 || q > 40)) errors.push('"missQ" phải là mảng số câu từ 1 tới 40');
  lost.filter(q => key[q]).forEach(q => errors.push('câu ' + q + ' khai là bản in bị mất ("missQ") mà vẫn có đáp án'));
  live.forEach(i => { for (let q = secs[i][1]; q <= secs[i][2]; q++) if (!lost.includes(q)) need.push(q); });
  const noKey = t.noKey === true ? [] : need.filter(q => !key[q]), noType = need.filter(q => !ty[q]);
  // Không khai chữ nào thì web nhờ AI đọc trang sách (cách cũ của Official Guide, Trainer); khai nửa chừng mới là lỗi
  const byAi = !Object.keys(key).length && !!t.keyPdf;
  if (noKey.length && !byAi) errors.push('thiếu đáp án câu ' + rangeText(noKey));
  if (noType.length && (Object.keys(ty).length || !byAi)) errors.push('thiếu dạng câu ' + rangeText(noType));
  if (byAi) warns.push('chưa khai sẵn đáp án, web nhờ AI đọc trang đáp án');
  if (L && t.transcriptPdf && live.length > 1 && !Core.ieltsTsPages(t.transcriptPages)) warns.push('chưa khai "transcriptPages" (trang lời thoại của từng Part): đề có lời thoại dài hơn 7 trang thì web không thấy lời thoại Part cuối');
  if (t.selfKey !== true && t.noKey !== true && !t.keyPdf) warns.push('chưa khai "keyPdf" (trang đáp án để người học đối chiếu)');
  need.forEach(q => {
    const k = key[q], id = ty[q];
    if (!k || !id) return;
    const at = 'câu ' + q + ' (' + id + ')';
    // 23/12: hai bộ đáp án của đề cộng đồng ghi khác nhau mà cả hai đều có lý thì khai "FALSE / NOT GIVEN", web nhận cả hai
    if (TF[id]) { if (!alts(k).length || alts(k).length > 2 || !alts(k).every(x => TF[id].includes(x))) errors.push(at + ': đáp án "' + k + '" phải là ' + TF[id].join(', ') + ' (tối đa hai, cách nhau bằng " / ")'); return; }
    if (id === 'headings') { if (!alts(k).every(x => ROMAN.test(x)) && !isLetters(k)) errors.push(at + ': đáp án "' + k + '" không phải số La Mã hay chữ cái'); return; }
    if (LETTER_TYPES[id]) {
      if (!isLetters(k)) { if (id === 'mcq' || id === 'endings' || id === 'match-info') errors.push(at + ': đáp án "' + k + '" không phải chữ cái'); else warns.push(at + ': đáp án "' + k + '" không phải chữ cái'); return; }
      if (alts(k).some(x => x > LETTER_TYPES[id])) warns.push(at + ': chữ cái xa bất thường: ' + k);
      const n = alts(k).length;
      if (n > 1) {
        // "B / E" cho hai câu liền nhau: số chữ bằng số câu mang cùng đáp án (hai nhóm liền nhau trùng đáp án thì gấp đôi)
        let a = q, b = q; while (key[a - 1] === k) a--; while (key[b + 1] === k) b++;
        if ((b - a + 1) % n && q === a) warns.push('câu ' + a + (b > a ? '–' + b : '') + ' (' + id + '): "' + k + '" có ' + n + ' chữ cho ' + (b - a + 1) + ' câu');
      }
      return;
    }
    if (alts(k).some(x => words(x).length > 5)) warns.push(at + ': đáp án dài ' + Math.max(...alts(k).map(x => words(x).length)) + ' từ, xem lại');
    if (/[\u2018\u2019]|\.{2,}|\?|\bor\b.*\bor\b/i.test(k)) warns.push(at + ': đáp án có ký tự lạ: "' + k.slice(0, 40) + '"');
    if (/^[^()]*[()][^()]*$/.test(k)) errors.push(at + ': ngoặc không khép: "' + k.slice(0, 40) + '"');
    if (Core.ieltsKeyVariants(k).length === 0) errors.push(at + ': web không đọc được đáp án "' + k + '"');
    else if (!Core.ieltsAnswerOk(Core.ieltsKeyVariants(k)[0], k)) errors.push(at + ': gõ đúng đáp án mà web chấm sai: "' + k.slice(0, 40) + '"');
  });
  return { errors, warns, units: live.length, keyed: need.filter(q => key[q]).length, need: need.length };
}
function rangeText(list) {
  const out = [];
  list.forEach(n => { const l = out[out.length - 1]; if (l && l[1] === n - 1) l[1] = n; else out.push([n, n]); });
  return out.map(r => (r[0] === r[1] ? r[0] : r[0] + '–' + r[1])).join(', ');
}

// Một file: → { file, tests: [{ name, skill, ...checkTest }], errors: lỗi web báo khi quét }
function checkFile(full, scan) {
  const out = { file: full, tests: [], ws: 0, guide: 0, errors: [] };
  let man;
  try { man = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { out.errors.push('Không đọc được: ' + e.message); return out; }
  const size = fs.statSync(full).size, file = path.basename(full), name = path.basename(path.dirname(full));
  if (size > 256 * 1024) out.errors.push('File ' + Math.round(size / 1024) + ' KB, quá 256 KB web nhận, tách bớt');
  if (!Cambridge.MANIFEST_FILE.test(file)) out.errors.push('Tên file phải là de.json hoặc de-<chữ thường, số, gạch nối>.json');
  const book = scan.books.find(b => b.name === name);
  if (!book) { out.errors.push('Web không thấy thư mục sách ' + name); return out; }
  // Audio, PDF có thể nằm ở thư mục sách khác nên vẫn đưa đủ các thư mục, chỉ giữ lại file khai đang kiểm
  const mt = Core.ieltsManifestTests(scan.books.map(b => Object.assign({}, b, { manifest: b === book ? Core.ieltsMergeManifests([{ file, data: man }]) : undefined, manifestError: undefined })));
  out.errors.push(...mt.errors);
  out.tests = (man.tests || []).map(t => Object.assign({ name: t && t.name, skill: t && t.skill, pdf: t && t.pdf, last: Math.max(0, ...((t && t.secPages) || []).map(Number)) }, checkTest(t || {})));
  out.ws = (man.ws || []).length; out.guide = (man.guide || []).length;
  const seen = new Set();
  out.tests.forEach(t => { const c = Core.ieltsCanonTest(t.skill, t.name); if (seen.has(c)) t.errors.push('trùng tên với đề khác trong file'); seen.add(c); });
  return out;
}

function main(argv) {
  const { books } = folders(process.env.TRAM_USER_DIR || path.join(__dirname, '..', 'data', 'user'));
  const scan = Cambridge.scanLibrary(books);
  const files = argv.length ? argv.map(f => path.resolve(f)) : fs.readdirSync(books, { withFileTypes: true }).filter(d => d.isDirectory())
    .flatMap(d => fs.readdirSync(path.join(books, d.name)).filter(f => Cambridge.MANIFEST_FILE.test(f)).map(f => path.join(books, d.name, f)));
  let bad = 0, warn = 0;
  const names = {};
  files.forEach(f => {
    const r = checkFile(f, scan);
    const sum = sk => r.tests.filter(t => t.skill === sk).reduce((a, t) => a + t.units, 0);
    console.log('\n' + path.relative(books, f) + ': ' + r.tests.length + ' đề, ' + sum('listening') + ' Part, ' + sum('reading') + ' Passage' + (r.ws ? ', ' + r.ws + ' bộ Viết/Nói' : '') + (r.guide ? ', ' + r.guide + ' bài hướng dẫn' : ''));
    r.errors.forEach(e => { bad++; console.log('  LỖI ' + e); });
    r.tests.forEach(t => {
      const c = Core.ieltsCanonTest(t.skill, t.name);
      if (names[c] && names[c] !== f) t.errors.push('trùng tên với đề trong ' + path.relative(books, names[c]));
      names[c] = f;
      t.errors.forEach(e => { bad++; console.log('  LỖI ' + t.name + ' ' + t.skill + ': ' + e); });
      t.warns.forEach(e => { warn++; console.log('  NGỜ ' + t.name + ' ' + t.skill + ': ' + e); });
    });
  });
  console.log('\n' + files.length + ' file, ' + bad + ' lỗi, ' + warn + ' chỗ nên xem lại.');
  return bad ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { checkTest, checkFile, rangeText };
