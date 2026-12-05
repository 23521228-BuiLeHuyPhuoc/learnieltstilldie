/* Bài ôn tập Xưởng Thuật toán C++: thay vì làm lại đúng bài cũ, người học làm một bài MỚI cùng mẫu thuật toán.
   AI (task cpp_algo_variant) soạn bài, server biên dịch và chạy thật bằng g++: lời giải phải đạt mọi test,
   code khởi đầu không được đạt. Bài đạt kiểm tra lưu ở <userDir>/cpp-algo-variants.json với id "<gốc>-btN". */
'use strict';
const fs = require('fs');
const path = require('path');

const BASE_RE = /^(c\d{2}-l\d{2}-e\d+)$/;
const VARIANT_RE = /^(c\d{2}-l\d{2}-e\d+)-bt(\d+)$/;

// Danh sách khái niệm/mẫu đã học tới bài học đó (theo thứ tự lộ trình)
function learnedUpTo(curriculum, lessonId) {
  const out = [];
  for (const ch of (curriculum && curriculum.chapters) || []) {
    for (const l of ch.lessons || []) {
      (l.concepts || []).forEach(c => { if (!out.includes(c)) out.push(c); });
      if (l.id === lessonId) return out;
    }
  }
  return out;
}

class CppAlgoVariants {
  // o: { userDir, readLesson(lessonId) → { lesson, chapter }, curriculum() → curriculum.json, generate(input), run({ code, tests }) }
  constructor(o) {
    this.o = o;
    this.file = path.join(o.userDir, 'cpp-algo-variants.json');
    this.inflight = new Map();
  }
  _load() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')) || {}; } catch (e) { return {}; } }
  _save(st) {
    const tmp = this.file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(st, null, 1));
    fs.renameSync(tmp, this.file);
  }
  get(id) {
    const m = String(id || '').match(VARIANT_RE);
    if (!m) return null;
    const v = (this._load()[m[1]] || []).find(x => x && x.ex && x.ex.id === id);
    return v ? v.ex : null;
  }
  list(baseId) { return (this._load()[baseId] || []).map(x => x.ex); }

  async variantFor(baseId, opts) {
    const o = opts || {};
    if (!BASE_RE.test(String(baseId || ''))) {
      throw Object.assign(new Error('Mã bài tập không hợp lệ để soạn bài ôn thuật toán'), { status: 400 });
    }
    const solved = new Set(o.solvedIds || []);
    const have = this.list(baseId);
    if (!o.fresh) {
      const un = have.find(ex => !solved.has(ex.id));
      if (un) return { ex: un, reused: true };
    }
    if (this.inflight.has(baseId)) return this.inflight.get(baseId);
    const p = this._generate(baseId, have).finally(() => this.inflight.delete(baseId));
    this.inflight.set(baseId, p);
    return p;
  }

  async _generate(baseId, have) {
    const lessonId = baseId.replace(/-e\d+$/, '');
    const found = this.o.readLesson(lessonId);
    if (!found || !found.lesson) throw Object.assign(new Error('Không tìm thấy bài học ' + lessonId), { status: 404 });
    const base = (found.lesson.exercises || []).find(e => e.id === baseId);
    if (!base) throw Object.assign(new Error('Không tìm thấy bài tập ' + baseId), { status: 404 });
    const input = {
      base,
      lesson: { title: found.lesson.title, concepts: found.lesson.concepts || [], goals: found.lesson.goals || [] },
      learned: learnedUpTo(this.o.curriculum(), lessonId),
      avoid: have.map(x => x.title),
    };
    let lastErr = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const ex = await this.o.generate(Object.assign({}, input, { retryNote: lastErr }));
      const good = await this.o.run({ code: ex.solution, tests: ex.tests });
      if (!good || good.verdict !== 'Accepted') {
        const bad = ((good && good.results) || []).filter(r => r.status !== 'OK').slice(0, 3)
          .map(r => r.name + ': ' + (r.error || ('got ' + r.actual + ', expected ' + r.expected)));
        lastErr = 'the solution was not accepted (' + ((good && (good.verdict || good.error)) || 'error') + '). ' +
          JSON.stringify((good && good.diagnostics) || []).slice(0, 300) + ' ' + bad.join(' | ');
        continue;
      }
      const start = await this.o.run({ code: ex.starter, tests: ex.tests });
      if (start && start.verdict === 'Accepted') {
        lastErr = 'the starter code already passes every test; make the starter return a placeholder.';
        continue;
      }
      const st = this._load();
      const list = st[baseId] || [];
      const n = list.reduce((mx, x) => Math.max(mx, Number(String(x.ex.id).split('-bt')[1]) || 0), 0) + 1;
      const saved = Object.assign({}, ex, {
        id: baseId + '-bt' + n,
        level: Number(base.level) || 1,
        difficulty: base.difficulty || ex.difficulty || 'easy',
        variantOf: baseId,
      });
      st[baseId] = list.concat([{ createdAt: new Date().toISOString(), ex: saved }]).slice(-10);
      this._save(st);
      return { ex: saved, reused: false };
    }
    throw Object.assign(new Error('AI chưa soạn được bài ôn thuật toán chạy đúng: ' + lastErr.slice(0, 200)), { status: 502 });
  }
}

module.exports = { CppAlgoVariants, learnedUpTo, BASE_RE, VARIANT_RE };
