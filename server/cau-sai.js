'use strict';
// 22/12/2026: câu nghe, câu đọc làm sai phải hiện người nói nói gì (hoặc bài viết gì), vì sao, và phát lại đúng đoạn.
// - Trang cần đưa AI đọc: trang câu hỏi + trang lời thoại (nghe) hoặc bài đọc, cắt từ PDF người học tự có.
// - Mốc giờ của audio: Whisper trên máy nghe một lượt ở nền, có chữ tới đâu trả tới đó, lưu ở data/user/ielts-nghe-moc.json.
// Nội dung sách chỉ nằm trong data/user (đã gitignore), không đưa vào repo.
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

// File lời thoại gộp cả cuốn (4 đề): khoảng trang chứa đề t, thừa mỗi đầu một trang vì các đề dài ngắn khác nhau.
function transcriptWindow(pages, testNum, tests) {
  const n = Math.max(1, Math.round(Number(pages) || 1)), k = tests || 4, t = Math.max(1, Math.round(Number(testNum) || 1));
  if (n <= 6 || t > k) return { from: 1, to: n };
  return { from: Math.max(1, Math.floor((t - 1) * n / k)), to: Math.min(n, Math.ceil(t * n / k) + 1) };
}

// Một dòng whisper-cli in ra: "[00:01:43.000 --> 00:01:49.220]   chữ" → [103, 109.2, 'chữ']; dòng khác hoặc nhãn [Music] thì null
function parseMocLine(line) {
  const m = /^\s*\[(\d+):(\d+):(\d+(?:\.\d+)?)\s*-->\s*(\d+):(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(String(line || ''));
  if (!m) return null;
  const sec = i => Math.round((Number(m[i]) * 3600 + Number(m[i + 1]) * 60 + Number(m[i + 2])) * 10) / 10;
  const text = m[7].replace(/\s+/g, ' ').trim();
  if (!text || /^[[(*][^\])*]*[\])*]$/.test(text)) return null;
  const a = sec(1), b = sec(4);
  return b >= a ? [a, b, text] : null;
}

// Chạy ở mức ưu tiên thấp, 4 luồng: người học vẫn đang dùng máy trong lúc web dò mốc giờ
function mocArgs(model, file, from, to) {
  const args = ['-m', model, '-f', file, '-l', 'en', '-t', String(Math.max(2, Math.min(4, (os.cpus() || []).length))), '-np', '-mc', '0', '-bs', '1', '-bo', '1', '-ml', '48', '-sow'];
  if (from > 0 || to > from) args.push('-ot', String(Math.round(from * 1000)));
  if (to > from) args.push('-d', String(Math.round((to - from) * 1000)));
  return args;
}

const IM_LANG_MS = 300000;   // 5 phút không ra chữ nào thì coi là treo (máy đang kín CPU thì một khung 30 giây có khi mất vài phút)
const NGHE_TIEP = 2;          // bị đứt giữa chừng mà đã có thêm chữ: nghe tiếp từ chỗ dừng, nhiều nhất chừng này lần

class NgheMoc {
  constructor({ cacheFile, whisper, spawnFn }) {
    this.cacheFile = cacheFile;
    this.whisper = whisper;          // () → { ok, exe, model, error }
    this.spawn = spawnFn || spawn;
    this.jobs = new Map();           // mã → { key, file, from, to, segs, state, error }
    this.queue = [];
    this.running = null;
  }
  static key(rel, size, from, to) { return rel + '|' + size + (to > from ? '|' + from + '-' + to : ''); }
  _cache() { try { return JSON.parse(fs.readFileSync(this.cacheFile, 'utf8')) || {}; } catch (e) { return {}; } }
  // Hỏi mốc giờ của một file (hoặc đoạn from–to giây trong file dài). Chưa có thì xếp hàng chạy; nen: việc làm trước, xếp cuối.
  // hoi: trang đang chờ hỏi lại. Lượt đó gặp file nghe hỏng thì báo lỗi, không chạy lại (trước đây cứ 3 giây lại chạy lại, trang chờ mãi).
  ask({ file, rel, size, from, to, nen, hoi }) {
    const a = Math.max(0, Number(from) || 0), b = Math.max(0, Number(to) || 0), key = NgheMoc.key(rel, size, a, b);
    const old = this._cache()[key];
    if (old) return { state: 'xong', segs: old.segs };
    let j = this.jobs.get(key);
    if (!j || (j.state === 'loi' && !nen && !hoi)) {
      const w = this.whisper();
      if (!w.ok) return { state: 'loi', segs: [], error: w.error, needSetup: true };
      j = { key, file, from: a, to: b, segs: [], state: 'cho', error: '' };
      this.jobs.set(key, j);
      if (nen) this.queue.push(j); else this.queue.unshift(j);
      this._pump();
    } else if (!nen && j.state === 'cho' && this.queue[0] !== j) {
      this.queue = [j].concat(this.queue.filter(x => x !== j));
    }
    return { state: j.state, segs: j.segs, upTo: j.segs.length ? j.segs[j.segs.length - 1][1] : 0, error: j.error || undefined };
  }
  // Chờ tới khi xong hoặc hỏng (đề không kèm lời thoại: AI cần cả bản chữ mới giải thích được)
  async wait(o) {
    for (;;) {
      const r = this.ask(o);
      if (r.state === 'xong' || r.state === 'loi') return r;
      await new Promise(x => setTimeout(x, 1000));
    }
  }
  _pump() {
    if (this.running || !this.queue.length) return;
    const j = this.running = this.queue.shift();
    j.state = 'dang';
    this._listen(j).then(() => {
      if (!j.segs.length) throw new Error('Whisper không nghe ra chữ nào trong file này');
      const c = this._cache();
      c[j.key] = { t: Date.now(), segs: j.segs };
      const tmp = this.cacheFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(c));
      fs.renameSync(tmp, this.cacheFile);
      this.jobs.delete(j.key);
    }).catch(e => { j.state = 'loi'; j.error = e.message; }).finally(() => { this.running = null; this._pump(); });
  }
  // Đứt giữa chừng (máy kín CPU, bị tắt) mà lượt vừa rồi có thêm chữ thì nghe tiếp từ chỗ dừng, khỏi bỏ mấy phút đã nghe
  async _listen(j) {
    for (let lan = 0; ; lan++) {
      const n = j.segs.length;
      try { return await this._run(j, n ? j.segs[n - 1][1] : j.from); } catch (e) { if (lan >= NGHE_TIEP || j.segs.length === n) throw e; }
    }
  }
  _run(j, from) {
    const w = this.whisper();
    if (!w.ok) return Promise.reject(new Error(w.error));
    // whisper-cli trên Windows không mở được đường dẫn có dấu: chép ra tên tạm
    let src = j.file, tmp = '';
    if (/[^\x20-\x7e]/.test(src)) {
      tmp = path.join(os.tmpdir(), 'tram-hoc-moc-' + crypto.randomBytes(6).toString('hex') + path.extname(src));
      try { fs.copyFileSync(src, tmp); } catch (e) { return Promise.reject(new Error('Không đọc được file audio: ' + e.message)); }
      src = tmp;
    }
    return new Promise((resolve, reject) => {
      let child, buf = '', err = '', timer = null, done = false;
      const end = e => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        process.removeListener('exit', kill);
        this.child = null;
        if (tmp) { try { fs.unlinkSync(tmp); } catch (x) { /* đã xóa */ } }
        if (e) reject(e); else resolve();
      };
      const kill = () => { try { child.kill(); } catch (e) { /* đã thoát */ } };
      const beat = () => { clearTimeout(timer); timer = setTimeout(() => { kill(); end(new Error('Whisper đứng yên quá lâu')); }, IM_LANG_MS); timer.unref(); };
      try { child = this.spawn(w.exe, mocArgs(w.model, src, from, j.to), { windowsHide: true }); } catch (e) { return end(new Error('Không chạy được Whisper: ' + e.message)); }
      this.child = child;
      try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* không đổi được thì chạy thường */ }
      process.once('exit', kill);
      beat();
      const line = l => { const s = parseMocLine(l); if (s) j.segs.push(s); };
      child.stdout.on('data', d => { beat(); buf += d.toString('utf8'); const ls = buf.split(/\r?\n/); buf = ls.pop(); ls.forEach(line); });
      child.stderr.on('data', d => { err = (err + d.toString('utf8')).slice(-2000); });
      child.on('error', e => end(new Error('Không chạy được Whisper: ' + e.message)));
      child.on('close', code => { line(buf); end(code === 0 ? null : new Error('Whisper dừng giữa chừng' + (err.trim() ? ': ' + err.trim().split(/\r?\n/).pop().slice(0, 160) : ''))); });
    });
  }
}

module.exports = { NgheMoc, transcriptWindow, parseMocLine, mocArgs };
