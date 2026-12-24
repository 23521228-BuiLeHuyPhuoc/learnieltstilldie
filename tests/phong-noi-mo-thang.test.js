/* Mở thẳng một bộ Nói trong sách bằng link (kho đề: de=<mã bộ>, kế hoạch ngày: de=tiep, bài đầu vào: de=dau-vao).
   Câu hỏi đã có sẵn thì phòng nói hiện ngay trong lệnh mở, nên lệnh mở phải đứng sau chỗ trang danh sách gắn nút.
   Đứng trước thì nút của trang danh sách đè lên phòng nói, bấm "Bắt đầu nói" không ăn (lỗi tìm ra 23/12/2026).
   Chạy đúng hàm trong js/app.js với trang giả. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const lay = ten => {
  const m = app.match(new RegExp('\\n  (?:async )?function ' + ten + '\\([\\s\\S]*?\\n  \\}\\n'));
  assert.ok(m, 'không thấy hàm ' + ten + ' trong js/app.js');
  return m[0];
};
const BO = { ref: 'vol5-s2-01', name: 'Bộ thử', units: [1, 2, 3], done: {}, use: 'luyen', wsPdf: 'noi.pdf', wsPage: 1, has: ['s1', 's2', 's3'] };
const CAU = { s1: { topic: 'Colour', questions: ['a?', 'b?'] }, s2: { title: 'Describe a book', points: [] }, s3: { topics: ['Reading'], questions: ['c?'] } };
// Mở trang rồi trả lại: phòng nói đã mở với bộ nào, nút trên trang đang thuộc về ai, có chuyển sang trang khác không
// khoa: phần học từ trước còn từ chưa học nên cổng không cho vào phòng nói
async function mo(part, de, coSan, pick, khoa) {
  const view = { innerHTML: '', onclick: null, querySelectorAll: () => [] };
  const kq = { phong: null, sang: '', view, cong: null, nho: {} };
  const nutPhong = () => {};
  const loc = { hash: '#/ielts/speaking/lam', replace: h => { kq.sang = h; } };
  const gia = {
    IELTS_S_PARTS: C.IELTS_S_PARTS, preJsonText: C.preJsonText, IELTS_FM_MIN_BOOK: C.IELTS_FM_MIN_BOOK,
    ieltsBookWSList: () => [BO], ieltsBookWSNext: () => BO, ieltsBookWSPick: () => pick,
  };
  const chu = x => String(x == null ? '' : x);
  const thamSo = {
    view, location: loc, C: gia, IE_SCAN: { books: [] }, page: chu, head: chu, esc: chu, I: () => '', $: () => null, toast: () => {}, confirm: () => true,
    ieltsScan: async () => {}, ieltsState: () => ({}), api: async () => ({ cache: coSan ? { [BO.ref]: CAU } : {} }), apiAI: async () => ({ item: CAU }), aiCho: () => '',
    ieSrcBadge: () => '', ieRowsBySource: () => '', ieltsFileUrl: () => '',
    ieltsSpeakingSession: o => { kq.phong = o; view.onclick = nutPhong; },
    WS_CACHE: kq.nho,   // bộ câu hỏi đã đọc, phần học từ trước lấy ở đây
    tt: () => ({ gate: (job, go) => { kq.cong = job; if (!khoa) go(); } }),
  };
  await new Function(...Object.keys(thamSo), lay('ieltsSpeakingOpen') + lay('ieltsSpeakingBookForm') + 'return ieltsSpeakingBookForm;')(...Object.values(thamSo))(part, de);
  await new Promise(r => setTimeout(r, 5));
  kq.nutCuaPhong = view.onclick === nutPhong;
  return kq;
}

(async () => {
  let failed = 0;
  const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };

  for (const [ten, de] of [['từ kho đề (de=mã bộ)', BO.ref], ['từ kế hoạch ngày (de=tiep)', 'tiep'], ['từ bài đầu vào (de=dau-vao)', 'dau-vao']]) {
    for (const coSan of [true, false]) {
      await t('mở phòng Nói ' + ten + ', câu hỏi ' + (coSan ? 'đã có sẵn' : 'AI mới đọc') + ': nút trên trang là nút của phòng nói', async () => {
        for (const part of [1, 2, 3]) {
          const k = await mo(part, de, coSan, BO);
          assert.ok(k.phong && k.phong.part === part && k.phong.bookRef === BO.ref, 'Part ' + part + ': phòng nói không mở đúng bộ');
          assert.ok(k.nutCuaPhong, 'Part ' + part + ': nút của trang danh sách đè lên phòng nói');
        }
      });
    }
  }
  await t('còn từ B2–C1 chưa học thì chưa vào phòng nói; bài đầu vào đo trình độ nên không khóa', async () => {
    const k = await mo(2, BO.ref, true, BO, true);
    assert.strictEqual(k.phong, null);
    assert.deepStrictEqual([k.cong.key, k.cong.kind, k.cong.texts[0].an], ['noi:' + BO.ref + '#2', 'noi', true]);
    const d = await mo(2, 'dau-vao', true, BO, true);
    assert.ok(d.phong && d.phong.part === 2 && d.cong === null);
  });
  await t('câu hỏi AI vừa đọc thì nhớ lại ngay, phần học từ trước khỏi đọc trang sách lần nữa', async () => {
    assert.strictEqual((await mo(1, BO.ref, false, BO)).nho[BO.ref], CAU);
  });
  await t('không chỉ bộ nào: ở lại trang danh sách, bấm một bộ thì vào phòng nói', async () => {
    const k = await mo(2, '', true, BO);
    assert.strictEqual(k.phong, null);
    k.view.onclick({ target: { closest: q => (q === '[data-sb]' ? { dataset: { sb: BO.ref } } : null) } });
    await new Promise(r => setTimeout(r, 5));
    assert.ok(k.phong && k.phong.bookRef === BO.ref);
  });
  await t('hết bộ phù hợp: chuyển sang bộ câu hỏi AI soạn', async () => {
    const k = await mo(2, 'tiep', true, null);
    assert.strictEqual(k.phong, null);
    assert.ok(/part=2&nguon=ai/.test(k.sang), k.sang);
  });
  process.exitCode = failed ? 1 : 0;
})();
