/* Logic thuần dùng chung cho trình duyệt và Node (test). Không đụng DOM. */
(function (root) {
  'use strict';

  // PRNG có seed (mulberry32) để đề thi thử tái lập được.
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, seed) {
    const out = arr.slice();
    const rand = seed === undefined ? Math.random : rng(seed);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // "0,96" -> 0.96 ; "96%" -> 0.96 ; "1 000" -> 1000 ; "35/12" -> 2.9166…
  function parseNumber(str) {
    if (str === null || str === undefined) return NaN;
    let s = String(str).replace(/[\s ]/g, '').replace(/,/g, '.');
    if (s === '') return NaN;
    let pct = false;
    if (s.endsWith('%')) { pct = true; s = s.slice(0, -1); }
    let v;
    const frac = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    if (frac) v = Number(frac[1]) / Number(frac[2]);
    else if (/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(s)) v = Number(s);
    else return NaN;
    return pct ? v / 100 : v;
  }

  function isBlank(ans) {
    return ans === undefined || ans === null || (typeof ans === 'string' && ans.trim() === '');
  }

  function gradeObjective(q, ans) {
    if (isBlank(ans)) return false;
    if (q.type === 'numeric') {
      const x = parseNumber(ans);
      if (Number.isNaN(x)) return false;
      const tol = q.tol !== undefined ? q.tol : Math.max(1e-9, Math.abs(q.answer) * 1e-6);
      return Math.abs(x - q.answer) <= tol + 1e-12;
    }
    return Number(ans) === q.answer;
  }

  const MODULES = ['A', 'B', 'C', 'D'];
  const PER_MODULE = 10;
  const POINTS_PER_OBJECTIVE = 2;

  function buildMock(bank, essays, seed) {
    const s = seed === undefined ? Math.floor(Math.random() * 1e9) : seed;
    const objective = [];
    MODULES.forEach((m, i) => {
      const pool = bank.filter(q => q.module === m);
      objective.push(...shuffle(pool, s + i * 101).slice(0, PER_MODULE));
    });
    const codes = shuffle(essays.filter(e => e.type === 'code'), s + 7);
    const cases = shuffle(essays.filter(e => e.type === 'essay'), s + 13);
    const written = [];
    if (codes[0]) written.push(codes[0]);
    if (cases[0]) written.push(cases[0]);
    return { seed: s, objective, written };
  }

  function scoreMock(mock, answers, selfScores) {
    let correct = 0, blank = 0;
    mock.objective.forEach(q => {
      const a = answers[q.id];
      if (isBlank(a)) blank++;
      else if (gradeObjective(q, a)) correct++;
    });
    let written = 0;
    mock.written.forEach(e => {
      const v = Number(selfScores[e.id]) || 0;
      written += Math.min(Math.max(v, 0), e.points);
    });
    const objective = correct * POINTS_PER_OBJECTIVE;
    return { correct, blank, wrong: mock.objective.length - correct - blank, objective, written, total: objective + written };
  }

  // ---------- Markdown rút gọn ----------
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function inline(text) {
    const codes = [];
    let s = esc(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[Number(i)] + '</code>');
    return s;
  }

  function splitRow(line) {
    return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  }

  function md(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^(```|~~~)/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^(```|~~~)/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) { const n = h[1].length; out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
      if (/^\s*\|/.test(line)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const body = rows.filter(r => !/^\s*\|[\s:|-]+\|?\s*$/.test(r));
        const hasHead = rows.length > 1 && /^\s*\|[\s:|-]+\|?\s*$/.test(rows[1]);
        let html = '<table>';
        body.forEach((r, k) => {
          const tag = hasHead && k === 0 ? 'th' : 'td';
          html += '<tr>' + splitRow(r).map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>';
        });
        out.push(html + '</table>');
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
        out.push('<ul>' + items.map(t => `<li>${inline(t)}</li>`).join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
        const start = parseInt(line.trim(), 10);
        out.push(`<ol${start > 1 ? ` start="${start}"` : ''}>` + items.map(t => `<li>${inline(t)}</li>`).join('') + '</ol>');
        continue;
      }
      if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
        out.push('<blockquote>' + buf.map(inline).join('<br>') + '</blockquote>');
        continue;
      }
      if (line.trim() === '') { i++; continue; }
      const buf = [];
      while (i < lines.length && lines[i].trim() !== '' && !/^(```|~~~|#{1,4}\s|\s*\||\s*[-*]\s+|\s*\d+[.)]\s+|>)/.test(lines[i])) buf.push(lines[i++]);
      if (buf.length === 0) { buf.push(lines[i++]); }
      out.push('<p>' + buf.map(inline).join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  const Core = { rng, shuffle, parseNumber, isBlank, gradeObjective, buildMock, scoreMock, md, esc, MODULES, PER_MODULE, POINTS_PER_OBJECTIVE };
  root.Core = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
