// Dựng album từ vựng theo đề tài, mức B1–C2, gộp CEFR-J 1.5 + Oxford 5000 + Octanove C1/C2 (mỗi từ lấy mức cao nhất).
// Chạy: node scripts/build-topic-albums.js [cefrj.csv] [--oxford=<file>] [--octanove=<file>] [--freq=<ngsl31k.csv>]
//                                          [--out=<file>] [--todo=<file>] [--check]
//  - Mặc định tìm nguồn trong data/user/import/wordlists/ (hoặc TRAM_USER_DIR/import/wordlists/):
//      cefrj/cefrj-vocabulary-profile-1.5.csv, oxford/oxford5000-b2-c1.txt, octanove/octanove-vocabulary-profile-c1c2-1.0.csv
//  - Có Oxford thì ghi <userDir>/wordlists/topic-albums.json (KHÔNG đưa lên git, bản quyền OUP);
//    không có Oxford thì ghi data/wordlists/topic-albums.json như trước. --out ghi đè chỗ ghi.
//  - --freq: NGSL 31K (cột Lemma, RawFreq_Rank) để xếp từ hay gặp vào phần đầu; mặc định tìm cạnh CSV CEFR-J.
//  - --todo: ghi danh sách từ mới (không có ở CEFR-J) chưa được phân đề tài trong topic-assign.json, mỗi dòng "từ<TAB>mức<TAB>từ loại".
//  - --check: chỉ báo số liệu, không ghi file album.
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
const wlDir = path.join(userDir, 'import', 'wordlists');
const csvPath = args.find(a => !a.startsWith('--')) || path.join(wlDir, 'cefrj', 'cefrj-vocabulary-profile-1.5.csv');
if (!fs.existsSync(csvPath)) {
  console.error('Không thấy file CEFR-J: ' + csvPath);
  process.exit(1);
}
const oxPath = flag('oxford') || path.join(wlDir, 'oxford', 'oxford5000-b2-c1.txt');
const ocPath = flag('octanove') || path.join(wlDir, 'octanove', 'octanove-vocabulary-profile-c1c2-1.0.csv');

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
  path.join(wlDir, 'ngsl31k', 'ngsl31k.csv'),
].filter(Boolean);
const freqFile = freqCandidates.find(f => fs.existsSync(f)) || '';
const rank = loadFreq(freqFile);

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'wordlists', 'topic-assign.json'), 'utf8'));
const cefrj = TA.parseCefrjRows(WL.parseCsv(fs.readFileSync(csvPath, 'utf8')));
const hasOx = fs.existsSync(oxPath);
const hasOc = fs.existsSync(ocPath);
const oxford = hasOx ? TA.parseOxfordLevels(fs.readFileSync(oxPath, 'utf8')) : new Map();
const octanove = hasOc ? TA.parseOctanoveRows(WL.parseCsv(fs.readFileSync(ocPath, 'utf8'))) : [];
const entries = TA.mergeLevels(cefrj, oxford, octanove);

const sourceShort = ['CEFR-J'].concat(hasOx ? ['Oxford 5000'] : [], hasOc ? ['Octanove'] : []).join(' · ');
const built = TA.buildTopicAlbums(entries, cfg, { rank, maxSize: 60, minSize: 10, source: hasOx || hasOc ? sourceShort : TA.CEFRJ_SOURCE.short });

const lvCount = {};
entries.forEach(e => { lvCount[e.level] = (lvCount[e.level] || 0) + 1; });
const perTopic = {};
built.albums.forEach(a => {
  const k = a.topicVi;
  perTopic[k] = perTopic[k] || { B1: 0, B2: 0, C1: 0, C2: 0, albums: 0 };
  perTopic[k][a.level] += a.words.length;
  perTopic[k].albums++;
});
const raised = entries.filter(e => e.levels.cj && e.level !== e.levels.cj).length;

console.log('Nguồn: CEFR-J ' + cefrj.length + ' từ' + (hasOx ? ', Oxford B2/C1 ' + oxford.size : ', KHÔNG có Oxford') + (hasOc ? ', Octanove ' + octanove.length : ', KHÔNG có Octanove'));
console.log('Sau khi gộp (mức cao nhất): ' + JSON.stringify(lvCount) + '; ' + raised + ' từ CEFR-J được nâng mức');
console.log('Tần suất: ' + (freqFile ? freqFile + ' (' + rank.size + ' từ)' : 'không có, xếp theo ABC'));
console.log('Đưa vào album: ' + JSON.stringify(built.stats.byLevel) + ', bỏ ' + built.stats.excluded + ' từ (lóng/thô/tiền tố)');
console.log('Cách phân đề tài: Trạm học phân ' + built.stats.by.assign + ', nhãn CEFR-J ' + built.stats.by.cefrj + ', đa dụng theo từ loại ' + built.stats.by.pos);
console.log('Dồn ' + built.stats.merged + ' từ ở đề tài quá ít từ về nhóm đa dụng');
console.log('Album: ' + built.albums.length + ', cỡ ' + Math.min(...built.albums.map(a => a.words.length)) + '–' + Math.max(...built.albums.map(a => a.words.length)) + ' từ');
Object.keys(perTopic).forEach(k => {
  const p = perTopic[k];
  console.log('  ' + k + ': B1 ' + p.B1 + ', B2 ' + p.B2 + ', C1 ' + p.C1 + ', C2 ' + p.C2 + ' (' + p.albums + ' album)');
});
if (built.dups.length) console.log('Từ nằm ở 2 đề tài (giữ đề tài đầu): ' + built.dups.map(d => d.word + ' [' + d.kept + ' / ' + d.also + ']').join(', '));
console.log('Từ trong "assign" không có ở nguồn nào (bỏ qua): ' + built.unknownAssigned.length + (built.unknownAssigned.length ? ' (' + built.unknownAssigned.slice(0, 20).join(', ') + ')' : ''));

// Từ mới chưa phân đề tài: không có ở CEFR-J (không có nhãn đề tài) và chưa có trong 'assign'.
const { idx } = TA.buildAssignIndex(cfg);
const exclude = new Set(TA.splitList(cfg.exclude).map(w => w.toLowerCase()));
const todo = entries.filter(e => !e.levels.cj && TA.ALBUM_LEVELS.includes(e.level) && !idx.has(e.word.toLowerCase()) && !exclude.has(e.word.toLowerCase()));
console.log('Từ mới chưa phân đề tài: ' + todo.length);
const todoFile = flag('todo');
if (todoFile) {
  fs.writeFileSync(todoFile, todo.map(e => e.word + '\t' + e.level + '\t' + (e.pos || []).join('/')).join('\n') + '\n', 'utf8');
  console.log('Đã ghi danh sách cần phân đề tài: ' + todoFile);
}

if (checkOnly) process.exit(0);

const inAlbums = new Set();
built.albums.forEach(a => a.words.forEach(w => inAlbums.add(w.toLowerCase())));
const wordLevels = {};
entries.forEach(e => { if (inAlbums.has(e.word.toLowerCase())) wordLevels[e.word] = TA.packLevels(e.levels); });

const sources = [TA.CEFRJ_SOURCE].concat(hasOx ? [TA.OXFORD_SOURCE] : [], hasOc ? [TA.OCTANOVE_SOURCE] : []);
const out = {
  _note: 'File dựng bằng scripts/build-topic-albums.js từ data/wordlists/topic-assign.json và ' + sources.map(s => s.short).join(', ') + '. Mỗi từ lấy mức cao nhất giữa các nguồn. Không sửa tay.' + (hasOx ? ' Có mức Oxford nên KHÔNG đưa lên git.' : ''),
  source: TA.CEFRJ_SOURCE,
  sources,
  levels: TA.ALBUM_LEVELS.filter(l => built.stats.byLevel[l]),
  counts: {
    words: built.albums.reduce((s, a) => s + a.words.length, 0),
    albums: built.albums.length,
    byLevel: built.stats.byLevel,
    topicBy: built.stats.by,
    raised,
  },
  wordLevels,
  albums: built.albums,
};
const outFile = flag('out') || (hasOx ? path.join(userDir, 'wordlists', 'topic-albums.json') : path.join(ROOT, 'data', 'wordlists', 'topic-albums.json'));
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log('Đã ghi ' + outFile);
