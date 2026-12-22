// Dựng album phrasal verb (tầng 5 lộ trình từ vựng) vào <userDir>/wordlists/phrasal-verb-albums.json.
// Chạy: node scripts/build-phrasal-verbs.js [--check]
// Nguồn (chỉ trong máy, không lên git), trong <userDir>/import/wordlists/:
//   phave/phave-list.txt  bản chữ của phave-list.pdf (Garnier & Schmitt 2015). Rút một lần bằng PyMuPDF:
//                         python -c "import fitz;d=fitz.open('phave-list.pdf');open('phave-list.txt','w',encoding='utf-8').write('\n'.join(p.get_text() for p in d))"
//   evp/EVP-B2-C1.json    English Vocabulary Profile mức B2, C1 (mục "phrasal verb").
'use strict';

const fs = require('fs');
const path = require('path');
const PV = require('../server/phrasal-verbs.js');

const ROOT = path.join(__dirname, '..');
const userDir = process.env.TRAM_USER_DIR ? path.resolve(process.env.TRAM_USER_DIR) : path.join(ROOT, 'data', 'user');
const dir = path.join(userDir, 'import', 'wordlists');
const phaveFile = path.join(dir, 'phave', 'phave-list.txt');
const evpFile = path.join(dir, 'evp', 'EVP-B2-C1.json');
if (!fs.existsSync(phaveFile) && !fs.existsSync(evpFile)) {
  console.error('Không thấy ' + phaveFile + ' hay ' + evpFile);
  process.exit(1);
}
const phave = fs.existsSync(phaveFile) ? PV.parsePhaveText(fs.readFileSync(phaveFile, 'utf8')) : [];
let evp = [];
try { evp = fs.existsSync(evpFile) ? JSON.parse(fs.readFileSync(evpFile, 'utf8')) : []; } catch (e) { console.error('EVP lỗi: ' + e.message); process.exit(1); }
const albums = PV.buildPvAlbums(phave, evp);

const senses = phave.reduce((n, p) => n + p.senses.length, 0);
const noEx = phave.reduce((n, p) => n + p.senses.filter(s => !s.example).length, 0);
const noPct = phave.reduce((n, p) => n + p.senses.filter(s => !s.pct).length, 0);
console.log('PHaVE: ' + phave.length + ' phrasal verb, ' + senses + ' nghĩa (thiếu ví dụ ' + noEx + ', thiếu % ' + noPct + ')');
const evpPv = PV.evpPhrasalVerbs(evp);
console.log('EVP B2–C1: ' + evpPv.size + ' phrasal verb (gộp theo dạng)');
albums.forEach(a => console.log('  ' + a.album + ': ' + a.words.length));
if (phave.length !== 150) console.warn('Cảnh báo: PHaVE phải có 150 phrasal verb, đọc được ' + phave.length);
if (process.argv.includes('--check')) process.exit(0);

const out = {
  _note: 'Dựng bằng scripts/build-phrasal-verbs.js từ PHaVE List và English Vocabulary Profile. KHÔNG đưa lên git, không sửa tay.',
  sources: [PV.PHAVE_SOURCE + ', https://www.norbertschmitt.co.uk/vocabulary-resources', PV.EVP_SOURCE + ', https://englishprofile.org/?menu=evp-online'],
  counts: { phrasalVerbs: albums.reduce((s, a) => s + a.words.length, 0), albums: albums.length },
  albums,
};
const outFile = path.join(userDir, 'wordlists', 'phrasal-verb-albums.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log('Đã ghi ' + outFile);
