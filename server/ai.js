/* Gọi Antigravity CLI (agy) theo hàng đợi một luồng. Việc có người đang chờ (high) chạy trước việc soạn sẵn (low). */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const { extractJson } = require('../js/core.js');

const OUT_OF_CREDITS = /credits? balance is too low|RESOURCE_EXHAUSTED|\b429\b/i;
// Mỗi lượt agy chờ tối đa 180 giây. Bài luyện đọc dài 750–900 từ kèm câu hỏi đo được 135–200 giây (22/12/2026) nên chờ lâu hơn.
const PRINT_TIMEOUT_SEC = 180;
const PRINT_TIMEOUT_OF = { ielts_r_set: 300, ielts_book_ex: 420, ielts_book_why: 300 };
function printTimeoutSec(kind) { return PRINT_TIMEOUT_OF[kind] || PRINT_TIMEOUT_SEC; }
const MAX_PROMPT_CHARS = 26000;
// 22/12/2026: người dùng chốt mọi model AI từ mức high trở lên, không dùng low hay medium.
function modelTooLow(id) { return /-(none|minimal|low|medium)$/i.test(String(id || '').trim()); }

function err(message, code) { return Object.assign(new Error(message), { code }); }
const HET_LUOT = 'Tài khoản Antigravity này hết lượt. Đổi tài khoản trong Antigravity rồi bấm Thử lại.';

class AiQueue {
  constructor({ getSettings, cwd }) {
    this.getSettings = getSettings;
    this.cwd = cwd;
    fs.mkdirSync(cwd, { recursive: true });
    this.queue = [];
    this.wanted = new Set();   // loại|mã của việc người học đang chờ mà chưa kịp vào hàng (còn cắt trang sách)
    this.running = null;
    this.state = 'idle'; // idle | busy | het_luot | missing
    this.lastError = null;
    this.done = 0;
  }

  status() {
    return {
      state: this.state,
      running: this.running ? { kind: this.running.kind, since: this.running.started } : null,
      queued: this.queue.map(j => j.kind),
      lastError: this.lastError,
      done: this.done,
    };
  }

  isPending(kind) {
    return (this.running && this.running.kind === kind) || this.queue.some(j => j.kind === kind);
  }

  // job: { kind, tier: 'fast'|'strong', priority: 'high'|'low', prompt, validate?, json?, wait? }
  // wait: việc nền (low) nhưng có trang đang chờ câu trả lời. Vẫn nhường việc high; AI hết lượt hay thiếu thì báo ngay, không nằm im trong hàng.
  enqueue(job) {
    if (job.id !== undefined && this.wanted.delete(job.kind + '|' + job.id)) job = Object.assign({}, job, { priority: 'high' });
    return new Promise((resolve, reject) => {
      // Lần trước không thấy agy: người dùng đang chờ thì thử lại ngay (chỉ là kiểm file có chưa), không để việc nằm im trong hàng
      const waited = job.priority === 'high' || job.wait;
      if (this.state === 'missing' && waited) this.state = 'idle';
      if (this.state === 'het_luot' && waited) return reject(err(HET_LUOT, 'het_luot'));
      // Prompt đi qua dòng lệnh; Windows giới hạn khoảng 32.767 ký tự cho cả dòng lệnh (dấu " còn bị thêm \ khi truyền).
      if (String(job.prompt || '').length > MAX_PROMPT_CHARS) return reject(err('Prompt quá dài (' + job.prompt.length + ' ký tự, tối đa ' + MAX_PROMPT_CHARS + '). Bớt nội dung gửi cho AI.', 'too_long'));
      const j = Object.assign({ priority: 'low', tier: 'fast', json: true }, job, { resolve, reject, added: Date.now() });
      if (j.priority === 'high') {
        const i = this.queue.findIndex(x => x.priority !== 'high');
        if (i < 0) this.queue.push(j); else this.queue.splice(i, 0, j);
      } else this.queue.push(j);
      this._pump();
    });
  }

  // Người dùng đang chờ một việc soạn nền: đưa nó lên nhóm ưu tiên cao.
  // id: chỉ đúng lượt có mã đó (nhiều lượt cùng loại đang chờ)
  promote(kind, id) {
    const same = j => j && j.kind === kind && (id === undefined || j.id === id);
    const i = this.queue.findIndex(j => same(j) && j.priority !== 'high');
    if (i < 0) {
      if (id !== undefined && !same(this.running) && !this.queue.some(same)) this.wanted.add(kind + '|' + id);
      return;
    }
    const [j] = this.queue.splice(i, 1);
    j.priority = 'high';
    // Đã có người chờ thì xử lý như enqueue: hết lượt báo ngay, thiếu agy thì thử lại, đừng để nằm im trong hàng
    if (this.state === 'het_luot') return j.reject(err(HET_LUOT, 'het_luot'));
    if (this.state === 'missing') this.state = 'idle';
    const k = this.queue.findIndex(x => x.priority !== 'high');
    if (k < 0) this.queue.push(j); else this.queue.splice(k, 0, j);
    this._pump();
  }

  retry() {
    if (this.state === 'het_luot' || this.state === 'missing') this.state = 'idle';
    this.lastError = null;
    this._pump();
  }

  _pump() {
    if (this.running || this.state === 'het_luot' || this.state === 'missing') return;
    const job = this.queue.shift();
    if (!job) { this.state = 'idle'; return; }
    job.started = Date.now();
    this.running = job;
    this.state = 'busy';
    this._exec(job)
      .then(text => {
        let out = text;
        if (job.json !== false) {
          out = extractJson(text);
          if (job.validate) out = job.validate(out);
        }
        this.done++;
        job.resolve(out);
      })
      .catch(e => this._fail(job, e))
      .finally(() => {
        this.running = null;
        if (this.state === 'busy') this.state = 'idle';
        setImmediate(() => this._pump());
      });
  }

  _fail(job, e) {
    if (e.code === 'het_luot') {
      this.state = 'het_luot';
      this.lastError = e.message;
      job.reject(e);
      this.queue = this.queue.filter(j => { if (j.priority === 'high' || j.wait) { j.reject(e); return false; } return true; });
      return;
    }
    if (e.code === 'missing') {
      this.state = 'missing';
      this.lastError = e.message;
      job.reject(e);
      this.queue.forEach(j => j.reject(e));
      this.queue = [];
      return;
    }
    if (!job.retried) {
      job.retried = true;
      // Việc cần đọc file (nghe bản ghi) vẫn được dùng công cụ đọc file khi thử lại
      job.prompt += '\n\nIMPORTANT: your previous reply could not be used (' + String(e.message).slice(0, 120) + '). Reply with ONLY valid JSON that matches the schema exactly.' + (job.toolsOk ? ' Only open the audio file(s) named above.' : ' Do not use any tools.');
      this.queue.unshift(job);
      return;
    }
    this.lastError = e.message;
    job.reject(e);
  }

  _exec(job) {
    const s = this.getSettings();
    const exe = s.agyPath;
    const model = job.tier === 'strong' ? s.modelStrong : s.modelFast;
    const sec = printTimeoutSec(job.kind);
    return new Promise((resolve, reject) => {
      if (!exe || !fs.existsSync(exe)) return reject(err('Không tìm thấy agy.exe ở "' + exe + '". Sửa đường dẫn trong Cài đặt.', 'missing'));
      if (/^claude-/i.test(model)) return reject(err('Không gọi model Claude qua agy. Chọn model Gemini trong Cài đặt.', 'bad_model'));
      const args = ['-p', job.prompt, '--model', model, '--print-timeout', sec + 's', '--output-format', 'json'];
      let cmd = exe, argv = args;
      if (/\.(c?js|mjs)$/i.test(exe)) { cmd = process.execPath; argv = [exe].concat(args); } // agy giả dùng khi test
      let child;
      try { child = spawn(cmd, argv, { cwd: this.cwd, windowsHide: true }); }
      catch (e) { return reject(err('Không chạy được agy: ' + e.message, 'missing')); }
      let out = '', errOut = '';
      child.stdout.on('data', d => { out += d; });
      child.stderr.on('data', d => { errOut += d; });
      const timer = setTimeout(() => { try { child.kill(); } catch (e) { /* đã thoát */ } }, (sec + 20) * 1000);
      child.on('error', e => { clearTimeout(timer); reject(err('Không chạy được agy: ' + e.message, 'missing')); });
      child.on('close', code => {
        clearTimeout(timer);
        let obj = null;
        try { obj = JSON.parse(out.trim()); } catch (e) {
          const m = out.match(/\{[\s\S]*"response"[\s\S]*\}\s*$/);
          if (m) { try { obj = JSON.parse(m[0]); } catch (e2) { /* bỏ qua */ } }
        }
        if (obj && obj.status === 'SUCCESS' && typeof obj.response === 'string') return resolve(obj.response);
        const all = out + '\n' + errOut;
        if (OUT_OF_CREDITS.test(all)) return reject(err(HET_LUOT, 'het_luot'));
        reject(err('agy báo lỗi (mã ' + code + '): ' + (errOut || out || 'không có nội dung').trim().slice(0, 300), 'agy_error'));
      });
    });
  }
}

module.exports = { AiQueue, printTimeoutSec, modelTooLow };
