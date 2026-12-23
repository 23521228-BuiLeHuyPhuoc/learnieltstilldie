// Kho từ và thư mục khóa luận: đọc file không giữ luồng chính (ổ bận thì cả web đứng theo). Chạy: node tests/doc-file-nen.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WL = require('../server/wordlists.js');
const T = require('../server/thesis.js');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; } catch (e) { fail++; console.error('✗', name, '\n ', e.message); }
}
// Ghi lại mọi lần luồng chính đọc đồng bộ file trong `dirs`, từ lúc gọi tới lúc có kết quả
async function docDongBo(dirs, fn) {
  const ten = ['readFileSync', 'readdirSync', 'statSync', 'existsSync'], cu = {}, goi = [];
  ten.forEach(k => { cu[k] = fs[k]; fs[k] = function (p) { if (dirs.some(d => String(p).startsWith(d))) goi.push(k + ' ' + p); return cu[k].apply(fs, arguments); }; });
  try { return { kq: await fn(), goi }; } finally { ten.forEach(k => { fs[k] = cu[k]; }); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tram-doc-nen-'));
  try {
    const user = path.join(tmp, 'user');
    fs.mkdirSync(path.join(user, 'import'), { recursive: true });
    fs.writeFileSync(path.join(user, 'import', 'new-words.json'), JSON.stringify([{ album: 'Album thử', group: 'Nền tảng (dễ)', words: ['apple', 'river'] }]));

    await t('kho từ: nạp ở luồng riêng cho kết quả y như bản đồng bộ, hỏi trùng lúc thì chung một lượt', async () => {
      const { kq: [a, b], goi } = await docDongBo([tmp, path.join(ROOT, 'data')], () => Promise.all([WL.loadWordlistCatalogAsync(ROOT, user), WL.loadWordlistCatalogAsync(ROOT, user)]));
      assert.strictEqual(a, b);
      assert.deepStrictEqual(a, WL.loadWordlistCatalog(ROOT, user));
      assert.ok(a.albums.some(x => x.album === 'Album thử'));
      assert.deepStrictEqual(goi, []);
    });

    await t('kho từ: file người học hỏng thì vẫn ra kho có sẵn, không ném lỗi', async () => {
      const hong = path.join(tmp, 'hong');
      fs.mkdirSync(path.join(hong, 'import'), { recursive: true });
      fs.writeFileSync(path.join(hong, 'import', 'new-words.json'), '{ hỏng');
      const c = await WL.loadWordlistCatalogAsync(ROOT, hong);
      assert.ok(c.albums.length > 0);
    });

    const repo = path.join(tmp, 'kltn');
    fs.mkdirSync(path.join(repo, 'luan_van'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'luan_van', 'chuong_10.md'), 'một hai ba');
    fs.writeFileSync(path.join(repo, 'luan_van', 'chuong_2.md'), '# Tựa\nmột hai');
    fs.writeFileSync(path.join(repo, 'luan_van', 'ghi_chu.md'), 'bỏ qua');
    fs.writeFileSync(path.join(repo, 'CHI_TIET_TUYEN_TINH_KHOA_LUAN.md'), 'đầu\n### Bước 3: làm\nchữ\n### 🏁 Mốc 1: xong\n');

    await t('khóa luận: đếm chữ, xếp chương theo số, dò dòng của bước và mốc mà không đọc đồng bộ', async () => {
      const { kq: r, goi } = await docDongBo([tmp], () => T.repoInfo(repo));
      assert.strictEqual(r.exists, true);
      assert.deepStrictEqual(r.chapters.map(c => [c.file, c.no, c.words]), [['luan_van/chuong_2.md', 2, 3], ['luan_van/chuong_10.md', 10, 3]]);
      assert.ok(/^\d{4}-\d\d-\d\d$/.test(r.chapters[0].modified));
      assert.deepStrictEqual(r.planSteps, { b3: 2, m1: 4 });
      assert.deepStrictEqual(goi, []);
    });

    await t('khóa luận: thư mục không có, hoặc là một file, hoặc chưa có luan_van', async () => {
      assert.strictEqual((await T.repoInfo(path.join(tmp, 'khong-co'))).exists, false);
      assert.strictEqual((await T.repoInfo(path.join(repo, 'luan_van', 'chuong_2.md'))).exists, false);
      const r = await T.repoInfo(user);
      assert.deepStrictEqual([r.exists, r.chapters, r.planFile, r.planSteps], [true, [], '', {}]);
    });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(fail ? `${pass} đạt, ${fail} lỗi` : `${pass} test đọc file nền đạt`);
  process.exitCode = fail ? 1 : 0;
})();
