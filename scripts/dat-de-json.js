// Đặt các bản khai đề (de.json) đã soạn sẵn vào thư mục sách trên máy.
//   node scripts/dat-de-json.js          chỉ in ra sẽ làm gì, không ghi
//   node scripts/dat-de-json.js --ghi    chép thật (không bao giờ ghi đè file đã có)
// Bản nháp nằm ở data/user/ielts-de-nhap/<tên thư mục sách>/de.json (hoặc de-nghe.json, de-doc.json…, web gộp lại). Bản khai có đáp án của sách nên chỉ để trong data/user
// (đã gitignore), không đưa lên git. Thư mục sách lấy theo Cài đặt (cambridgeDir), để trống thì là data/user/ielts.
// data/user/ielts-de-nhap/dang-cau.json (nếu có): dạng câu đọc thêm cho đề đã có sẵn, { "<mã chuẩn của đề>": [[từ, đến, "dạng"], ...] }.
// Chỉ điền câu còn trống trong ielts-book-types.json, không sửa câu đã có dạng.
// Chỉ chạy --ghi khi Trạm học đang chạy bản hiểu secQ, audioAt, noKey (từ 22/12/2026): bản cũ quét vào thì phát sai đoạn nghe.
const fs = require('fs');
const path = require('path');
const Core = require('../js/core.js');
const Cambridge = require('../server/cambridge.js');

const ROOT = path.join(__dirname, '..');

function folders(userDir) {
  let set = {};
  try { set = JSON.parse(fs.readFileSync(path.join(userDir, 'settings.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { /* chưa có cài đặt */ }
  const own = String((set && (set.cambridgeDir || (set.data && set.data.cambridgeDir))) || '').trim();
  return { draft: path.join(userDir, 'ielts-de-nhap'), books: own || path.join(userDir, 'ielts') };
}

// Xem từng bản nháp: { name, from, to, status: 'moi'|'da-co'|'khac'|'loi', errors, count }
function plan(userDir) {
  const { draft, books } = folders(userDir);
  const out = { draft, books, items: [] };
  let names = [];
  try { names = fs.readdirSync(draft, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort(); } catch (e) { return out; }
  const scan = Cambridge.scanLibrary(books);
  const files = names.flatMap(name => fs.readdirSync(path.join(draft, name)).filter(f => Cambridge.MANIFEST_FILE.test(f)).sort().map(file => ({ name, file })));
  files.forEach(({ name, file }) => {
    const from = path.join(draft, name, file), to = path.join(books, name, file);
    const it = { name: file === 'de.json' ? name : name + '/' + file, from, to, status: 'moi', errors: [], count: null };
    out.items.push(it);
    const raw = fs.readFileSync(from, 'utf8');
    let man = null;
    try { man = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch (e) { it.errors.push('Không đọc được bản nháp: ' + e.message); }
    const book = scan.books.find(b => b.name === name);
    if (!book) it.errors.push('Chưa có thư mục sách ' + path.join(books, name));
    if (man && book) {
      // Kiểm như web sẽ đọc: file PDF, audio phải có thật, trang và đoạn nghe phải hợp lệ
      const one = scan.books.map(b => Object.assign({}, b, { manifest: b === book ? man : undefined, manifestError: undefined }));   // audio có thể nằm ở thư mục khác
      const mt = Core.ieltsManifestTests(one);
      it.errors.push(...(mt.errors || []).map(String));
      if (mt.tests.length !== (man.tests || []).length) it.errors.push('Chỉ nhận được ' + mt.tests.length + '/' + (man.tests || []).length + ' đề');
      it.count = tally(man, Core.ieltsManifestReads([man]));
    }
    if (it.errors.length) it.status = 'loi';
    else if (fs.existsSync(to)) it.status = fs.readFileSync(to, 'utf8') === raw ? 'da-co' : 'khac';
  });
  return out;
}

// Đếm Part/Passage của một bản khai, chia theo có đáp án hay không; đề thiếu đáp án, thiếu file nghe
function tally(man, reads) {
  const c = { part: 0, partNoKey: 0, passage: 0, passageNoKey: 0, ws: ((man && man.ws) || []).length, noKey: [], noAudio: [] };
  ((man && man.tests) || []).forEach(t => {
    const L = t.skill === 'listening';
    const skip = (t.secPages || []).filter(p => !(Number(p) > 0)).length;
    const n = Core.IELTS_SKILLS[L ? 'listening' : 'reading'].sections.length - skip;
    const k = (reads.key[Core.ieltsCanonTest(t.skill, t.name)] || {}).count || 0;
    const ten = t.name + (L ? ' Listening' : ' Reading');
    c[(L ? 'part' : 'passage') + (t.noKey ? 'NoKey' : '')] += n;
    if (k < 40) c.noKey.push(ten + (k ? ' (' + k + '/40)' : ''));
    if (L && (t.audio || []).filter(Boolean).length < 4) c.noAudio.push(ten);
  });
  return c;
}

// Điền dạng câu còn thiếu: { file, items: [{ canon, add: số câu thêm, before, after, types }] }
function planTypes(userDir) {
  const from = path.join(folders(userDir).draft, 'dang-cau.json'), file = path.join(userDir, 'ielts-book-types.json');
  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { if (e.code === 'ENOENT') return {}; throw new Error('Không đọc được ' + f + ': ' + e.message); } };
  const draft = read(from), now = read(file);
  const items = Object.keys(draft).map(canon => {
    const sk = canon.split(':')[0] === 'reading' ? 'reading' : 'listening';
    const more = Core.ieltsTypesFromRanges((draft[canon] || []).map(r => ({ from: r[0], to: r[1], type: r[2] })), sk);
    const had = (now[canon] && now[canon].types) || {};
    const types = Object.assign({}, more, had);
    return { canon, before: Object.keys(had).length, after: Object.keys(types).length, add: Object.keys(types).length - Object.keys(had).length, types };
  });
  return { file, items };
}
function writeTypes(q) {
  const todo = q.items.filter(x => x.add > 0);
  if (!todo.length) return 0;
  let now = {};
  try { now = JSON.parse(fs.readFileSync(q.file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  todo.forEach(x => { now[x.canon] = Object.assign({ t: Date.now(), found: true }, now[x.canon], { types: x.types, ranges: Core.ieltsRangesFromTypes(x.types), count: x.after }); });
  const tmp = q.file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(now));
  fs.renameSync(tmp, q.file);
  return todo.length;
}

function write(p) {
  return p.items.filter(it => it.status === 'moi').map(it => {
    fs.copyFileSync(it.from, it.to, fs.constants.COPYFILE_EXCL);   // có file rồi thì báo lỗi, không đè
    return it.to;
  });
}

function main(argv) {
  const go = argv.includes('--ghi');
  const userDir = process.env.TRAM_USER_DIR || path.join(ROOT, 'data', 'user');
  const p = plan(userDir), q = planTypes(userDir);
  console.log('Bản nháp: ' + p.draft + '\nThư mục sách: ' + p.books);
  if (!p.items.length && !q.items.length) { console.log('Không có bản nháp nào.'); return 0; }
  const ST = { moi: go ? 'chép vào' : 'sẽ chép vào', 'da-co': 'đã có, giống hệt, bỏ qua', khac: 'ĐÃ CÓ FILE KHÁC, không đè', loi: 'LỖI, không chép' };
  p.items.forEach(it => {
    console.log('\n' + it.name + ': ' + ST[it.status] + (it.status === 'moi' || it.status === 'khac' ? ' ' + it.to : ''));
    it.errors.slice(0, 20).forEach(e => console.log('  - ' + e));
    const c = it.count;
    if (!c) return;
    console.log('  Chấm được: ' + c.part + ' Part, ' + c.passage + ' Passage. Không có đáp án: ' + c.partNoKey + ' Part, ' + c.passageNoKey + ' Passage. Viết và Nói: ' + c.ws + ' bộ.');
    if (c.noKey.length) console.log('  Đề thiếu đáp án: ' + c.noKey.join(', '));
    if (c.noAudio.length) console.log('  Đề thiếu file nghe: ' + c.noAudio.join(', '));
  });
  if (q.items.length) console.log('\nDạng câu điền thêm vào ' + q.file + ':');
  q.items.forEach(x => console.log('  ' + x.canon + ': ' + (x.add ? x.before + ' → ' + x.after + '/40' : 'đã đủ, bỏ qua (' + x.before + '/40)')));
  if (go) console.log('\nĐã điền dạng câu cho ' + writeTypes(q) + ' đề.');
  if (go) console.log('\nĐã chép ' + write(p).length + ' file. Mở Trạm học, vào Thư viện đề và bấm Quét lại.');
  else console.log('\nMới xem thử, chưa ghi gì. Thêm --ghi để chép.');
  return p.items.some(it => it.status === 'loi') ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { folders, plan, tally, write, planTypes, writeTypes };
