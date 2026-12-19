'use strict';
// Cho AI đọc dạng câu (bảng "Questions X–Y") của mọi đề trong kho luyện Listening/Reading còn thiếu, qua server đang chạy.
// Giống nút "AI đọc dạng câu cho … đề còn lại" ở trang bài chiến thuật, nhưng chạy cả hai kỹ năng một lần.
//   node scripts/doc-dang-cau.js [http://127.0.0.1:8777]
// Chỉ đọc data/user/state.json, không ghi. Server tự ghi cache data/user/ielts-book-types.json.
// Gặp lỗi hết lượt AI (429) thì dừng; chạy lại sau khi đổi tài khoản Antigravity sẽ đọc tiếp đề còn thiếu.
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
const Cam = require('../server/cambridge.js');

const ROOT = path.join(__dirname, '..');
const BASE = process.argv[2] || 'http://127.0.0.1:8777';
const USER = process.env.TRAM_USER_DIR ? path.resolve(process.env.TRAM_USER_DIR) : path.join(ROOT, 'data', 'user');
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a);

async function main() {
  const st = JSON.parse(fs.readFileSync(path.join(USER, 'state.json'), 'utf8'));
  let settings = {};
  try { settings = JSON.parse(fs.readFileSync(path.join(USER, 'settings.json'), 'utf8')); } catch (e) { /* mặc định */ }
  const dir = String(settings.cambridgeDir || '').trim() ? path.resolve(settings.cambridgeDir) : path.join(USER, 'ielts');
  const ie = C.ieltsAutoLibrary(st.ielts || {}, Cam.scanLibrary(dir).books).ielts;
  const cache = (await (await fetch(BASE + '/api/ielts/book-read?kind=types')).json()).cache || {};
  const jobs = [];
  for (const sk of ['reading', 'listening']) {
    const q = C.ieltsTypeQueue(ie, sk, '_', cache);
    q.need.forEach(x => jobs.push(Object.assign({ skill: sk }, x)));
    log(sk + ': ' + q.tests + ' đề luyện, còn ' + q.need.length + ' đề chưa có bảng dạng');
  }
  let i = 0, ok = 0, bad = 0, stop = '';
  const one = async () => {
    while (!stop && i < jobs.length) {
      const j = jobs[i++];
      const it = ie.library[j.libId];
      if (!it || !it.pdf) { bad++; log('Bỏ (không có file đề):', j.name); continue; }
      const pg = C.ieltsTypesPages(it, j.skill);
      const body = { kind: 'types', cacheKey: j.canon, pdf: it.pdf, page: pg.page, pageTo: pg.pageTo, skill: j.skill, testNum: Number(it.testNum) || C.ieltsTestNumOf(it.name) || 1, printTest: it.printTest || 0, name: it.name };
      try {
        const r = await fetch(BASE + '/api/ielts/book-read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const d = await r.json();
        if (r.ok && d.item) { ok++; log('Được', j.skill, j.name, d.item.count + '/40:', d.item.ranges.map(x => x.from + '-' + x.to + ' ' + x.type).join(', ')); }
        else if (r.status === 429) { stop = d.error || 'AI hết lượt'; }
        else { bad++; log('Lỗi', j.skill, j.name, r.status, d.error || ''); }
      } catch (e) { bad++; log('Lỗi', j.skill, j.name, e.message); }
    }
  };
  await Promise.all([one(), one()]);
  log('Đọc được ' + ok + ' đề, lỗi ' + bad + (stop ? '. Dừng vì: ' + stop + ' Còn ' + (jobs.length - ok - bad) + ' đề, chạy lại sau.' : '.'));
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
