/* Kiểm tên hàm / component / hook / prop / type trong kho trắc nghiệm React Native có thật trong thư viện
   đúng phiên bản người dùng đã cài (node_modules trong E:\ReactNative). Chỉ ĐỌC, không sửa gì.
   Chạy tay (không nằm trong tests/ vì cần thư mục E:\ReactNative trên máy người dùng):
     node scripts/verify-rn-quiz-apis.js --rn E:\ReactNative             (cả 17 module)
     node scripts/verify-rn-quiz-apis.js --rn E:\ReactNative --module 7  (một module)
   Tên không tìm thấy KHÔNG chắc là sai (có thể nằm ở gói phụ thuộc sâu hơn, hoặc là tên lệnh/khái niệm):
   người soát mở tài liệu chính thức để xác nhận rồi sửa hoặc ghi lý do. */
'use strict';
const fs = require('fs');
const path = require('path');
const { loadToc, loadDocs } = require('./check-rn-quiz.js');

const CHECK_KINDS = new Set(['component', 'hook', 'function', 'prop', 'type']);
// Module → thư mục code trong E:\ReactNative (theo Oauth/PROMPT-BAN-GIAO.md và bản thiết kế)
const FOLDERS = {
  1: ['Project-1'], 2: ['Project-1'], 3: ['Project-1'], 4: ['Project-1'], 5: ['Project-1'], 6: ['Project-1'],
  7: ['Project-01'], 8: ['Project-01'],
  9: ['Project-01', 'Project-02', 'project-03'],
  10: ['project-04', 'axios'],
  11: ['Passcode/secure-notes'], 12: ['biometric'], 13: ['Oauth'],
  14: ['device-apis'], 15: ['offline-first'], 16: ['realtime-chat'], 17: ['firebase-auth'],
};

function argOf(flag) { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : ''; }

// Các thư mục node_modules của một project: <dir>/node_modules và <dir>/*/node_modules (ví dụ server/ của realtime-chat)
function nodeModulesRoots(rnRoot, folder) {
  const base = path.join(rnRoot, folder);
  const out = [];
  const nm = path.join(base, 'node_modules');
  if (fs.existsSync(nm)) out.push(nm);
  try {
    fs.readdirSync(base, { withFileTypes: true }).forEach(d => {
      if (!d.isDirectory() || d.name === 'node_modules' || d.name.startsWith('.')) return;
      const sub = path.join(base, d.name, 'node_modules');
      if (fs.existsSync(sub)) out.push(sub);
    });
  } catch (e) { /* thư mục không có */ }
  const rootNm = path.join(rnRoot, 'node_modules');
  if (fs.existsSync(rootNm)) out.push(rootNm);
  return out;
}

const dtsCache = new Map();
// Toàn bộ nội dung *.d.ts / *.d.mts / *.d.cts trong một gói (bỏ node_modules lồng bên trong)
function packageTypes(pkgDir) {
  if (dtsCache.has(pkgDir)) return dtsCache.get(pkgDir);
  let text = '';
  const walk = dir => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    entries.forEach(e => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walk(p); }
      else if (/\.d\.[cm]?ts$/.test(e.name)) { try { text += fs.readFileSync(p, 'utf8') + '\n'; } catch (err) { /* bỏ qua */ } }
    });
  };
  walk(pkgDir);
  dtsCache.set(pkgDir, text);
  return text;
}
function readDeps(pkgDir) {
  try {
    const pj = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
    return Object.keys(Object.assign({}, pj.dependencies || {}, pj.peerDependencies || {}));
  } catch (e) { return []; }
}

// "route.params" → "params"; "<Stack.Screen />" → "Screen"; "useRoute()" → "useRoute"; "Foo<Bar>" → "Foo"
function searchToken(name) {
  let s = String(name || '').trim();
  if (s.startsWith('<')) s = s.replace(/^<\s*/, '').replace(/\s*\/?>$/, '').split(/\s/)[0];   // thẻ JSX
  else s = s.replace(/<.*$/, '');                                                                 // bỏ tham số generic
  s = s.replace(/\(.*$/, '');                                                                      // bỏ "()"
  const last = s.split('.').pop();
  const m = last.match(/[A-Za-z_$][\w$]*/);
  return m ? m[0] : '';
}

/* Tìm token trong gói pkg ở các node_modules roots; không thấy thì thử các gói phụ thuộc trực tiếp (1 tầng).
   Trả: { found: bool, where: string, reason: string } */
function findInPackage(roots, pkg, token) {
  const re = new RegExp('(^|[^\\w$])' + token.replace(/[$]/g, '\\$') + '([^\\w$]|$)', 'm');
  let anyPkg = false;
  for (const nm of roots) {
    const dir = path.join(nm, ...pkg.split('/'));
    if (!fs.existsSync(dir)) continue;
    anyPkg = true;
    if (re.test(packageTypes(dir))) return { found: true, where: path.relative(path.dirname(nm), dir) };
    // Gói không tự kèm kiểu (ví dụ react): kiểu nằm ở @types/<gói>
    const typesDir = path.join(nm, '@types', pkg.startsWith('@') ? pkg.slice(1).replace('/', '__') : pkg);
    if (fs.existsSync(typesDir) && re.test(packageTypes(typesDir))) return { found: true, where: path.relative(path.dirname(nm), typesDir) };
    for (const dep of readDeps(dir)) {
      const depDir = path.join(nm, ...dep.split('/'));
      if (fs.existsSync(depDir) && re.test(packageTypes(depDir))) return { found: true, where: path.relative(path.dirname(nm), depDir) + ' (gói phụ thuộc của ' + pkg + ')' };
    }
  }
  return { found: false, reason: anyPkg ? 'không thấy "' + token + '" trong .d.ts của gói và gói phụ thuộc trực tiếp' : 'không có gói ' + pkg + ' để kiểm' };
}

function verifyModule(rnRoot, doc) {
  const folders = FOLDERS[doc.module] || [];
  const roots = [].concat(...folders.map(f => nodeModulesRoots(rnRoot, f)));
  const res = { checked: 0, found: 0, missing: [], noPkg: [] };
  (doc.lessons || []).forEach(L => (L.items || []).forEach(it => {
    if (!CHECK_KINDS.has(it.kind) || !it.pkg) return;
    const token = searchToken(it.name);
    if (!token) return;
    res.checked++;
    const r = findInPackage(roots, it.pkg, token);
    if (r.found) res.found++;
    else if (/^không có gói/.test(r.reason)) res.noPkg.push({ id: it.id, name: it.name, pkg: it.pkg });
    else res.missing.push({ id: it.id, name: it.name, pkg: it.pkg, reason: r.reason });
  }));
  return { folders, res };
}

if (require.main === module) {
  const rnRoot = argOf('--rn');
  if (!rnRoot || !fs.existsSync(rnRoot)) { console.log('Cần --rn <thư mục ReactNative>, ví dụ: --rn E:\\ReactNative'); process.exit(1); }
  const only = parseInt(argOf('--module'), 10) || 0;
  const toc = loadToc();
  const { docs, loadErrors } = loadDocs(toc, only);
  loadErrors.forEach(e => console.log('✗ ' + e));
  let totalMissing = 0;
  Object.keys(docs).map(Number).sort((a, b) => a - b).forEach(m => {
    const { folders, res } = verifyModule(rnRoot, docs[m]);
    totalMissing += res.missing.length;
    console.log(`M${String(m).padStart(2, '0')} (${folders.join(', ')}): kiểm ${res.checked} tên, thấy ${res.found}, không thấy ${res.missing.length}, không có gói ${res.noPkg.length}`);
    res.missing.forEach(x => console.log(`  ? ${x.id}  ${x.name}  [${x.pkg}]  ${x.reason}`));
    res.noPkg.forEach(x => console.log(`  - ${x.id}  ${x.name}  [${x.pkg}]  không có gói trong thư mục này (kiểm bằng tài liệu chính thức)`));
  });
  if (!Object.keys(docs).length) console.log('Chưa có file module nào để kiểm.');
  console.log(totalMissing ? `Có ${totalMissing} tên cần xem lại bằng tài liệu chính thức.` : '✓ Mọi tên có gói để kiểm đều tìm thấy.');
}

module.exports = { searchToken, findInPackage, nodeModulesRoots, verifyModule, FOLDERS };
