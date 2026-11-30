// Dựng data/wordlists/topic-albums.json: album từ vựng theo đề tài, mức B1–B2 (CEFR-J Wordlist 1.5).
// Chạy: node scripts/build-topic-albums.js <cefrj-vocabulary-profile-1.5.csv> [--freq=<ngsl31k.csv>] [--check]
//  - Không đưa đường dẫn CSV thì tìm ở data/user/import/wordlists/cefrj/ (hoặc TRAM_USER_DIR/import/wordlists/cefrj/).
//  - --freq: danh sách tần suất NGSL 31K (cột Lemma, RawFreq_Rank) để xếp từ hay gặp vào phần đầu; mặc định tìm cạnh CSV CEFR-J.
//  - --check: chỉ báo số liệu, không ghi file.
'use strict';

const fs = require('fs');
const path = require('path');
const WL = require('../server/wordlists.js');
const TA = require('../server/topic-albums.js');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const flag = name => {
  const hit = args.find(a => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : '';
};
const checkOnly = args.includes('--check');

const userDir = process.env.TRAM_USER_DIR ? path.resolve(process.env.TRAM_USER_DIR) : path.join(ROOT, 'data', 'user');
const csvPath = args.find(a => !a.startsWith('--')) || path.join(userDir, 'import', 'wordlists', 'cefrj', 'cefrj-vocabulary-profile-1.5.csv');
if (!fs.existsSync(csvPath)) {
  console.error('Không thấy file CEFR-J: ' + csvPath);
  process.exit(1);
}

function loadFreq(file) {
  const rank = new Map();
  if (!file || !fs.existsSync(file)) return rank;
  const rows = WL.parseCsv(fs.readFileSync(file, 'utf8'));
  const head = (rows.shift() || []).map(h => String(h).trim());
  const iWord = Math.max(0, head.indexOf('Lemma'));
  let iRank = head.indexOf('RawFreq_Rank');
  if (iRank < 0) iRank = head.findIndex(h => /rank/i.test(h));
  rows.forEach(r => {
    const w = String(r[iWord] || '').toLowerCase().trim();
    const n = Number(r[iRank]);
    if (w && Number.isFinite(n) && !rank.has(w)) rank.set(w, n);
  });
  return rank;
}

const freqCandidates = [
  flag('freq'),
  path.join(path.dirname(csvPath), '..', 'ngsl31k', 'ngsl31k.csv'),
  path.join(userDir, 'import', 'wordlists', 'ngsl31k', 'ngsl31k.csv'),
].filter(Boolean);
const freqFile = freqCandidates.find(f => fs.existsSync(f)) || '';
const rank = loadFreq(freqFile);

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'wordlists', 'topic-assign.json'), 'utf8'));
const entries = TA.parseCefrjRows(WL.parseCsv(fs.readFileSync(csvPath, 'utf8')));
const built = TA.buildTopicAlbums(entries, cfg, { rank, maxSize: 60 });

const lvCount = {};
entries.forEach(e => { lvCount[e.level] = (lvCount[e.level] || 0) + 1; });
const perTopic = {};
built.albums.forEach(a => {
  const k = a.topicVi;
  perTopic[k] = perTopic[k] || { B1: 0, B2: 0, albums: 0 };
  perTopic[k][a.level] += a.words.length;
  perTopic[k].albums++;
});

console.log('CEFR-J: ' + entries.length + ' từ (theo mức thấp nhất): ' + JSON.stringify(lvCount));
console.log('Tần suất: ' + (freqFile ? freqFile + ' (' + rank.size + ' từ)' : 'không có, xếp theo ABC'));
console.log('B1–B2 đưa vào album: ' + JSON.stringify(built.stats.byLevel) + ', bỏ ' + built.stats.excluded + ' từ (lóng/thô/tiền tố)');
console.log('Cách phân đề tài: Trạm học phân ' + built.stats.by.assign + ', nhãn CEFR-J ' + built.stats.by.cefrj + ', đa dụng theo từ loại ' + built.stats.by.pos);
console.log('Album: ' + built.albums.length + ', cỡ ' + Math.min(...built.albums.map(a => a.words.length)) + '–' + Math.max(...built.albums.map(a => a.words.length)) + ' từ');
Object.keys(perTopic).forEach(k => console.log('  ' + k + ': B1 ' + perTopic[k].B1 + ', B2 ' + perTopic[k].B2 + ' (' + perTopic[k].albums + ' album)'));
if (built.dups.length) console.log('Từ nằm ở 2 đề tài (giữ đề tài đầu): ' + built.dups.map(d => d.word + ' [' + d.kept + ' / ' + d.also + ']').join(', '));
console.log('Từ trong "assign" không thuộc B1–B2 của CEFR-J (bỏ qua): ' + built.unknownAssigned.length);

if (checkOnly) process.exit(0);

const out = {
  _note: 'File dựng bằng scripts/build-topic-albums.js từ data/wordlists/topic-assign.json và CEFR-J Wordlist 1.5. Không sửa tay.',
  source: TA.CEFRJ_SOURCE,
  levels: ['B1', 'B2'],
  counts: {
    words: built.albums.reduce((s, a) => s + a.words.length, 0),
    albums: built.albums.length,
    byLevel: built.stats.byLevel,
    topicBy: built.stats.by,
  },
  albums: built.albums,
};
const outFile = path.join(ROOT, 'data', 'wordlists', 'topic-albums.json');
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log('Đã ghi ' + path.relative(ROOT, outFile));
