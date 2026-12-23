/* Trình phát đề nghe tự soạn (js/luyen.js makePlayer) và giọng trình duyệt (js/app.js speakBrowser), chạy đúng hàm thật với âm thanh giả.
   23/12/2026: Kokoro và giọng trình duyệt cùng hỏng thì trước đây 14 câu trôi qua trong 6 giây không ra tiếng rồi báo "Đã nghe hết". */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const doc = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').replace(/\r\n/g, '\n');
const lay = (src, ten) => {
  const m = src.match(new RegExp('\\n  (?:async )?function ' + ten + '\\([\\s\\S]*?\\n  \\}\\n'));
  assert.ok(m, 'không thấy hàm ' + ten);
  return m[0];
};
const wait = ms => new Promise(r => setTimeout(r, ms));

// giong: { kokoro(url), trinhDuyet(text) } quyết định câu nào đọc được
function mayPhat(giong, items, opt) {
  const nghe = [], bao = [];
  class Audio {
    constructor(src) { this.src = src; }
    play() { nghe.push(this.src); setTimeout(() => this.onended && this.onended(), 1); return Promise.resolve(); }
    pause() { this.onended = null; }
  }
  const K = {
    fetchTts: u => giong.kokoro(u),
    speakBrowser: async text => { const ok = await giong.trinhDuyet(text); if (ok !== false) nghe.push('td:' + text); return ok; },
  };
  const C = { listenTtsUrl: (v, t) => v + ':' + t };
  const tao = new Function('K', 'C', 'Audio', 'window', 'speechSynthesis', 'toast', lay(doc('luyen.js'), 'makePlayer') + 'return makePlayer;');
  const p = tao(K, C, Audio, { speechSynthesis: {} }, { cancel() {} }, m => bao.push(m))(items, opt);
  return { p, nghe, bao };
}
const cau = ['mot', 'hai', 'ba'].map(t => ({ voice: 'bf_emma', text: t }));

(async () => {
  let failed = 0, n = 0;
  const t = async (name, fn) => { n++; try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };

  await t('đủ giọng: đọc hết từng câu rồi mới báo hết', async () => {
    let het = 0;
    const m = mayPhat({ kokoro: async u => 'blob:' + u, trinhDuyet: async () => true }, cau, { onEnd: () => het++ });
    m.p.play();
    await wait(900);
    assert.deepStrictEqual(m.nghe, ['blob:bf_emma:mot', 'blob:bf_emma:hai', 'blob:bf_emma:ba']);
    assert.strictEqual(het, 1);
    assert.strictEqual(m.p.loi, false);
  });
  await t('cả hai giọng hỏng: đứng ở câu đang đọc, không nhảy câu, không báo hết; bấm lại thì đọc tiếp đúng câu đó', async () => {
    let song = true, het = 0, hong = 0;
    const st = [];
    const m = mayPhat({ kokoro: async u => { if (!song) throw new Error('503'); return 'blob:' + u; }, trinhDuyet: async () => false }, cau,
      { onEnd: () => het++, onFail: () => hong++, onState: s => st.push(s) });
    const cu = m.p;
    song = false;
    cu.play();
    await wait(300);
    assert.deepStrictEqual([het, hong, cu.index, cu.on, cu.loi, m.nghe.length], [0, 1, 0, false, true, 0]);
    assert.ok(st[st.length - 1].loi);
    song = true;
    cu.play();
    await wait(900);
    assert.deepStrictEqual([het, cu.loi, m.nghe], [1, false, ['blob:bf_emma:mot', 'blob:bf_emma:hai', 'blob:bf_emma:ba']]);
  });
  await t('hỏng mà trang không nhận báo thì tự hiện thông báo', async () => {
    const m = mayPhat({ kokoro: async () => { throw new Error('x'); }, trinhDuyet: async () => false }, cau, {});
    m.p.play();
    await wait(100);
    assert.strictEqual(m.bao.length, 1);
  });
  await t('Kokoro hỏng nhưng giọng trình duyệt đọc được thì vẫn nghe đủ', async () => {
    let het = 0;
    const m = mayPhat({ kokoro: async () => { throw new Error('x'); }, trinhDuyet: async () => true }, cau, { onEnd: () => het++ });
    m.p.play();
    await wait(1700);
    assert.deepStrictEqual([m.nghe, het], [['td:mot', 'td:hai', 'td:ba'], 1]);
  });
  await t('đợi giọng lâu thì báo đang chuẩn bị, có giọng thì thôi báo', async () => {
    const cho = [];
    const m = mayPhat({ kokoro: u => wait(1800).then(() => 'blob:' + u), trinhDuyet: async () => true }, cau.slice(0, 1), { onState: s => cho.push(s.cho) });
    m.p.play();
    await wait(2300);
    const i = cho.indexOf(true);
    assert.ok(i > 0 && cho.slice(i + 1).length && !cho.slice(i + 1).includes(true), JSON.stringify(cho));
  });

  // Giọng trình duyệt: trả false khi không câu nào phát ra được
  const doBang = (su, gen) => {
    const speechSynthesis = { speak(u) { setTimeout(() => su(u), 1); } };
    class SpeechSynthesisUtterance { constructor(t) { this.text = t; } }
    const f = new Function('window', 'speechSynthesis', 'SpeechSynthesisUtterance', 'C', 'voices', 'giongChinh', 'docLS', 'GIONG2_KEY', 'tocDoDoc', 'speakGen',
      lay(doc('app.js'), 'speakBrowser') + 'return speakBrowser;')({ speechSynthesis }, speechSynthesis, SpeechSynthesisUtterance,
      { pickVoices: () => ({ main: null, alt: null }), splitSpeech: x => x.split('|') }, [], () => '', () => '', '', () => 1, 1);
    return f('a|b', { lang: 'en-GB' }, gen === undefined ? 1 : gen);
  };
  await t('speakBrowser: đọc được thì true, trình duyệt báo lỗi mọi câu thì false, người học bấm dừng thì không tính là hỏng', async () => {
    assert.strictEqual(await doBang(u => { u.onstart(); u.onend(); }), true);
    assert.strictEqual(await doBang(u => u.onerror()), false);
    assert.strictEqual(await doBang(u => u.onerror(), 2), true);
  });

  console.log(n - failed + '/' + n + ' test trình phát đề nghe tự soạn');
  if (failed) process.exitCode = 1;
})();
