// Dựng album cụm từ (Oxford Phrase List B1–C1 + OPAL theo chức năng) vào <userDir>/wordlists/phrase-albums.json.
// Chạy: node scripts/build-phrase-albums.js [--check]
// Nguồn (bản quyền OUP, chỉ trong máy): data/user/import/wordlists/oxford/oxford-phrase-list-b1-c1.txt và opal-phrases.tsv
// (hoặc TRAM_USER_DIR/import/wordlists/oxford/). File dựng ra không đưa lên git.
'use strict';

const fs = require('fs');
const path = require('path');
const PA = require('../server/phrase-albums.js');

const ROOT = path.join(__dirname, '..');
const userDir = process.env.TRAM_USER_DIR ? path.resolve(process.env.TRAM_USER_DIR) : path.join(ROOT, 'data', 'user');
const dir = path.join(userDir, 'import', 'wordlists', 'oxford');
const plFile = path.join(dir, 'oxford-phrase-list-b1-c1.txt');
const opalFile = path.join(dir, 'opal-phrases.tsv');
if (!fs.existsSync(plFile) && !fs.existsSync(opalFile)) {
  console.error('Không thấy nguồn cụm từ trong ' + dir);
  process.exit(1);
}
const pl = fs.existsSync(plFile) ? PA.parsePhraseList(fs.readFileSync(plFile, 'utf8')) : [];
const opal = fs.existsSync(opalFile) ? PA.parseOpal(fs.readFileSync(opalFile, 'utf8')) : [];
const built = PA.buildPhraseAlbums(pl, opal, { maxSize: 40 });

const byLevel = {};
pl.forEach(p => { byLevel[p.level] = (byLevel[p.level] || 0) + 1; });
console.log('Oxford Phrase List: ' + pl.length + ' cụm ' + JSON.stringify(byLevel));
console.log('OPAL (nhóm hợp Writing/Speaking): ' + opal.length + ' cụm, bỏ ' + built.stats.opalDup + ' cụm đã có ở Oxford Phrase List, còn ' + built.stats.opal);
built.albums.forEach(a => console.log('  ' + a.album + ': ' + a.words.length));
if (process.argv.includes('--check')) process.exit(0);

const out = {
  _note: 'Dựng bằng scripts/build-phrase-albums.js từ Oxford Phrase List và OPAL (bản quyền OUP). KHÔNG đưa lên git, không sửa tay.',
  sources: [PA.PHRASE_LIST_SOURCE, PA.OPAL_SOURCE],
  counts: { phrases: built.albums.reduce((s, a) => s + a.words.length, 0), albums: built.albums.length },
  albums: built.albums,
};
const outFile = path.join(userDir, 'wordlists', 'phrase-albums.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log('Đã ghi ' + outFile);
