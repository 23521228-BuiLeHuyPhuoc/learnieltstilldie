/* Trang kết quả một đề Nghe, Đọc: việc AI chạy nền xong, hay người học chọn nguyên nhân sai, không được làm mất chỗ đang xem
   (khung trang đáp án đang mở bị đóng, trình xem PDF nạp lại từ đầu). Chạy đúng các hàm trong js/app.js với trang giả. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const lay = ten => {
  const m = app.match(new RegExp('\\n  (?:async )?function ' + ten + '\\([\\s\\S]*?\\n  \\}\\n'));
  assert.ok(m, 'không thấy hàm ' + ten + ' trong js/app.js');
  return m[0];
};
// Trang giả: đủ cho querySelectorAll('[data-…]') và getElementById
const nut = (dataset, them) => Object.assign({
  dataset, style: {}, attrs: {}, lop: new Set(),
  get classList() { const s = this.lop; return { toggle: (c, on) => (on ? s.add(c) : s.delete(c)), contains: c => s.has(c) }; },
  setAttribute(k, v) { this.attrs[k] = v; },
}, them);
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const trang = els => ({
  querySelectorAll: q => { const k = camel(q.match(/^\[data-([a-z-]+)\]$/)[1]); return els.filter(e => e.dataset[k] !== undefined); },
  getElementById: id => els.find(e => e.id === id) || null,
});
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let failed = 0;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };

  await t('AI đọc xong từ vựng của bài: chỉ vẽ lại thẻ từ vựng của đúng bài đó, không vẽ lại cả trang', async () => {
    const theTu = id => Object.defineProperty(nut({ ieTu: id }, { ve: [] }), 'innerHTML', { set(v) { this.ve.push(v); } });
    const the = theTu('a1'), khac = theTu('a2');
    let veLai = 0;
    const moi = new Function('document', 'ieltsState', 'route', 'deAttSum', 'deWordsBookJob', 'ieAttWordsHtml', 'window', 'location', '$',
      'let animateNext; const DE_JOBS = new Map(), DE_FAIL = new Map(), deWordsSrc = () => ({ pdf: "de.pdf", why: "" });' + lay('ieAttWordsPaint') + lay('deWordsFromAttempt') + 'return deWordsFromAttempt;')(
      trang([the, khac]), () => ({ attempts: [{ id: 'a1' }, { id: 'a2' }] }), () => { veLai++; }, () => ({ all: false }),
      async (id, key, opt) => { await wait(5); opt.onPart(); await wait(5); return { n: 3 }; }, a => 'thẻ ' + a.id, { scrollY: 0, scrollTo() {} }, { hash: '#/ielts/bai/a1' }, () => null);
    await moi('a1');
    await wait(5);
    assert.strictEqual(veLai, 0, 'vẽ lại cả trang ' + veLai + ' lần');
    assert.ok(the.ve.length >= 3, 'thẻ phải đổi lúc bắt đầu, xong từng phần, xong hết; mới ' + the.ve.length + ' lần');
    assert.deepStrictEqual([...new Set(the.ve)], ['thẻ a1']);
    assert.strictEqual(khac.ve.length, 0, 'thẻ của bài khác giữ nguyên');
  });
  await t('chạy bù từ vựng cho các bài cũ xong cũng không vẽ lại cả trang', () => {
    assert.ok(!/\broute\(\)/.test(lay('deWordsBackfill')));
  });
  await t('chọn nguyên nhân sai: chỉ nút đang chọn sáng; bấm lại để bỏ thì tắt hết', () => {
    const f = new Function(lay('ieCausePaint') + 'return ieCausePaint;')();
    const ds = ['vocab', 'time', 'trap'].map(c => nut({ cause: c })), hang = trang(ds);
    const sang = () => ds.filter(x => x.lop.has('active')).map(x => x.dataset.cause);
    f(hang, { n: 4, cause: 'time' });
    assert.deepStrictEqual(sang(), ['time']);
    assert.deepStrictEqual(ds.map(x => x.attrs['aria-pressed']), ['false', 'true', 'false']);
    f(hang, { n: 4, cause: 'trap' });
    assert.deepStrictEqual(sang(), ['trap']);
    f(hang, { n: 4, cause: '' });
    assert.deepStrictEqual(sang(), []);
  });
  await t('bấm chọn nguyên nhân thì không vẽ lại trang kết quả', () => {
    const xem = lay('viewIeltsAttempt'), sau = xem.slice(xem.indexOf("closest('[data-cause]')"));
    assert.ok(sau.length < xem.length, 'không thấy chỗ xử lý bấm nguyên nhân');
    assert.ok(!/viewIeltsAttempt\(id\)|redraw\(\)/.test(sau), 'còn vẽ lại cả trang');
  });
  await t('buộc phải vẽ lại cả trang thì khung trang sách đang mở được mở lại đúng trang; khung đang đóng vẫn đóng', () => {
    const goi = [];
    const mo = (els, ten) => new Function('document', 'ieFrameIn', 'ieFrameGo', lay('iePdfOpenNow') + lay('iePdfReopen') + 'return ' + ten + ';')(
      trang(els), w => w.khung, (fr, rel, pg) => goi.push([fr.ten, rel, pg]));
    const bo = (kieu, trangAnh) => {   // ba khung: trang đáp án, đề, lời thoại
      const o = [['ieAttKey', 'dap-an.pdf', 118], ['ieAttQ', 'de.pdf', 3], ['ieAttTs', 'loi.pdf', 7]];
      return [].concat(...o.map(([id, rel, pg], i) => [nut({ pdfTg: id, pdfRel: rel, pdfPg: String(pg) }), nut({}, { id, style: { display: kieu[i] }, khung: { ten: id, dataset: trangAnh[i] ? { anhP: trangAnh[i] } : {} } })]));
    };
    const truoc = bo(['', 'none', ''], [120, 0, 0]);          // đáp án mở bằng ảnh, đã lật tới 120; lời thoại mở bằng trình xem PDF
    const nho = mo(truoc, 'iePdfOpenNow')();
    const sau = bo(['none', 'none', 'none'], [118, 3, 7]);
    mo(sau, 'iePdfReopen')(nho);
    assert.deepStrictEqual(goi, [['ieAttKey', 'dap-an.pdf', 120], ['ieAttTs', 'loi.pdf', 7]]);
    assert.deepStrictEqual(sau.filter(x => x.id).map(x => x.style.display), ['', 'none', '']);
    goi.length = 0;
    const doi = bo(['none', 'none', 'none'], [0, 0, 0]);
    doi[0].dataset.pdfRel = 'sach-khac.pdf';                   // vừa đổi file đáp án: đừng mở file cũ
    mo(doi, 'iePdfReopen')(nho);
    assert.deepStrictEqual(goi, [['ieAttTs', 'loi.pdf', 7]]);
  });
  await t('trang kết quả nhớ khung đang mở, nhưng chỉ của đúng bài đó', () => {
    const xem = lay('viewIeltsAttempt');
    assert.ok(/iePdfOpenNow\(\)/.test(xem) && /iePdfReopen\(/.test(xem));
    assert.ok(/dataset\.ieTu === id \? iePdfOpenNow\(\) : \[\]/.test(xem), 'mở bài khác cùng cuốn thì không được mở theo khung của bài trước');
  });
  await t('đề không có chữ để đọc (nghe không kèm lời thoại): nói thẳng, không hiện nút Thử lại bấm mãi vẫn hỏng', () => {
    const ve = (lib, skill) => new Function('ieltsLibByName', 'deAttSum', 'esc', 'I', 'vocabHome',
      'const DE_BACKFILL = false, DE_JOBS = new Map(), DE_FAIL = new Map();' + lay('deWordsSrc') + lay('ieAttWordsHtml') + 'return ieAttWordsHtml;')(
      () => lib, () => ({ done: 0, parts: 1, n: 0, tagged: 0, all: false }), x => x, () => '', () => '#/tu-vung')({ id: 'a1', skill, name: 'Đề' });
    const khong = ve({ pdf: 'de.pdf', transcriptPdf: '' }, 'listening');
    assert.ok(/chưa có file lời thoại/.test(khong) && !/<button/.test(khong), khong);
    assert.ok(/chưa có file sách/.test(ve(null, 'reading')));
    assert.ok(/Web sẽ lấy từ B2–C1/.test(ve({ pdf: 'de.pdf', transcriptPdf: 'loi.pdf' }, 'listening')));
    assert.ok(/Web sẽ lấy từ B2–C1/.test(ve({ pdf: 'de.pdf' }, 'reading')));
  });
  await t('đề không có chữ để đọc thì không xếp việc AI, có chữ thì vẫn xếp', async () => {
    const lam = async lib => {
      let goi = 0;
      await new Function('ieltsState', 'ieltsLibByName', 'deAttSum', 'deWordsBookJob', 'ieAttWordsPaint',
        'const DE_JOBS = new Map(), DE_FAIL = new Map();' + lay('deWordsSrc') + lay('deWordsFromAttempt') + 'return deWordsFromAttempt;')(
        () => ({ attempts: [{ id: 'a1', skill: 'listening', name: 'Đề' }] }), () => lib, () => ({ all: false }), async () => { goi++; }, () => {})('a1');
      return goi;
    };
    assert.strictEqual(await lam({ pdf: 'de.pdf', transcriptPdf: '' }), 0);
    assert.strictEqual(await lam({ pdf: 'de.pdf', transcriptPdf: 'loi.pdf' }), 1);
  });
  process.exitCode = failed ? 1 : 0;
})();
