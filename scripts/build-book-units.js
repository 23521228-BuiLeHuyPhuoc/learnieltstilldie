// Tách mục từ theo unit từ chỉ mục cuối bốn cuốn "in Use Advanced" (Vocabulary, Collocations, Idioms, Phrasal Verbs)
// vào <userDir>/wordlists/book-unit-albums.json. Mỗi unit một album, nhập vào sổ từ ở trang Tủ sách hoặc Kho album.
// Chạy: node scripts/build-book-units.js [--check] [--fresh]
//   --check  chỉ in kết quả, không ghi file
//   --fresh  rút lại chữ từ PDF, bỏ bản chữ đã lưu
// Sách là bản người học tự có trong <userDir>/ielts (hoặc thư mục cambridgeDir trong Cài đặt). Nội dung sách không lên git.
// Rút chữ bằng Python + PyMuPDF (pip install pymupdf), lưu ở <userDir>/import/book-index/<mã sách>.json để lần sau khỏi cần.
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const BU = require('../server/book-units.js');
const Cambridge = require('../server/cambridge.js');

const ROOT = path.join(__dirname, '..');
const userDir = process.env.TRAM_USER_DIR ? path.resolve(process.env.TRAM_USER_DIR) : path.join(ROOT, 'data', 'user');
const check = process.argv.includes('--check');
const fresh = process.argv.includes('--fresh');

let booksDir = path.join(userDir, 'ielts');
try {
  const st = JSON.parse(fs.readFileSync(path.join(userDir, 'settings.json'), 'utf8'));
  if (String(st.cambridgeDir || '').trim()) booksDir = path.resolve(String(st.cambridgeDir).trim());
} catch (e) { /* chưa có settings.json thì dùng thư mục mặc định */ }

const PY = [
  'import sys, json, fitz',
  'sys.stdout.reconfigure(encoding="utf-8")',
  'd = fitz.open(sys.argv[1])',
  'print(json.dumps([d[i].get_text() for i in range(int(sys.argv[2]) - 1, d.page_count)], ensure_ascii=False))',
].join('\n');

function indexPages(def, pdfFile) {
  const cache = path.join(userDir, 'import', 'book-index', def.key + '.json');
  if (!fresh && fs.existsSync(cache)) {
    try { const j = JSON.parse(fs.readFileSync(cache, 'utf8')); if (j && j.from === def.index.from && Array.isArray(j.pages)) return j.pages; } catch (e) { /* hỏng thì rút lại */ }
  }
  const r = spawnSync('python', ['-P', '-c', PY, pdfFile, String(def.index.from)], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) throw new Error('Không rút được chữ (cần Python và PyMuPDF): ' + String((r.error && r.error.message) || r.stderr || '').trim().slice(-300));
  const pages = JSON.parse(r.stdout);
  if (!check) {
    fs.mkdirSync(path.dirname(cache), { recursive: true });
    fs.writeFileSync(cache, JSON.stringify({ _note: 'Chữ của trang chỉ mục, rút từ PDF người học tự có. KHÔNG đưa lên git.', from: def.index.from, pages }), 'utf8');
  }
  return pages;
}

const library = Cambridge.scanLibrary(booksDir);
const units = BU.bookUnitsFor(library.books, null);
console.log('Sách có bảng unit: ' + units.length + '/' + BU.BOOKS.length + ' (' + booksDir + ')');
BU.BOOKS.filter(d => !units.some(u => u.key === d.key)).forEach(d => console.log('  chưa có trên máy: ' + d.book));

const albums = [];
let failed = 0;
BU.BOOKS.filter(d => d.index).forEach(def => {
  const bk = units.find(u => u.key === def.key);
  if (!bk) return;
  try {
    const list = BU.buildBookAlbums(def, BU.parseBookIndex(def.index.kind, indexPages(def, path.join(booksDir, bk.pdf))));
    const uniq = new Set([].concat(...list.map(a => a.words.map(w => w.toLowerCase()))));
    const miss = def.titles.map((x, i) => i + 1).filter(n => !list.some(a => a.unit === n));
    console.log('  ' + def.short + ': ' + list.length + '/' + def.titles.length + ' unit, ' + uniq.size + ' mục khác nhau' + (miss.length ? ' (thiếu unit ' + miss.join(', ') + ')' : ''));
    if (miss.length) failed++;
    albums.push(...list);
  } catch (e) { failed++; console.error('  ' + def.short + ': ' + e.message); }
});
if (!albums.length) { console.error('Không dựng được album nào.'); process.exit(1); }
if (check) process.exit(failed ? 1 : 0);

const outFile = path.join(userDir, 'wordlists', 'book-unit-albums.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({
  _note: 'Dựng bằng scripts/build-book-units.js từ chỉ mục của sách người học tự có. KHÔNG đưa lên git, không sửa tay.',
  albums,
}, null, 1) + '\n', 'utf8');
console.log('Đã ghi ' + albums.length + ' album vào ' + outFile);
if (failed) process.exitCode = 1;
