/* Khóa luận: đọc sheet kế hoạch (Google Sheets, chế độ "ai có link cũng xem được") và repo KLTN trên máy.
   - Sheet có các trang "Tháng 10", "Tháng 11", "Tháng 12". Dòng "Bước N" / "🏁 Mốc N": cột A mã, B bắt đầu, C kết thúc,
     D giờ dự kiến, E tên + "Mục đích:" + "Lưu ý:" + "Thuộc:", F bàn giao, G xong khi, H trạng thái, K loại.
     Dòng việc "N.M": E nội dung (bắt đầu bằng •), H trạng thái, I ngày xong, J ghi chú.
   - Repo: vài commit gần nhất, số chữ từng chương trong luan_van/, vị trí từng bước trong CHI_TIET_TUYEN_TINH_KHOA_LUAN.md.
   Chỉ ĐỌC. Trạng thái việc vẫn sửa trong sheet. */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const MONTH_SHEETS = ['Tháng 10', 'Tháng 11', 'Tháng 12'];
const DONE = new Set(['xong', 'bỏ qua']);

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// "27/11" → "2026-11-27". Tháng 9–12 thuộc năm học bắt đầu (baseYear), tháng 1–8 thuộc năm sau.
function toIso(dm, baseYear) {
  const m = String(dm || '').trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (!m) return '';
  const mon = Number(m[2]);
  const year = m[3] ? Number(m[3]) : (mon >= 9 ? baseYear : baseYear + 1);
  return year + '-' + String(mon).padStart(2, '0') + '-' + String(Number(m[1])).padStart(2, '0');
}
const normStatus = s => {
  const t = String(s || '').trim();
  return t || 'Chưa làm';
};
const isDone = s => DONE.has(String(s || '').trim().toLowerCase());

// Tách ô "Công việc": dòng đầu là tên, các dòng "Mục đích:", "Lưu ý:", "Thuộc:".
function splitStepText(text) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
  const out = { title: lines[0] || '', purpose: '', note: '', belongs: '' };
  lines.slice(1).forEach(l => {
    if (/^Mục đích:/i.test(l)) out.purpose = l.replace(/^Mục đích:\s*/i, '');
    else if (/^Lưu ý:/i.test(l)) out.note = l.replace(/^Lưu ý:\s*/i, '');
    else if (/^Thuộc:/i.test(l)) out.belongs = l.replace(/^Thuộc:\s*/i, '');
    else if (/^(Mốc kiểm tra|Phải có:)/i.test(l)) out.purpose = (out.purpose ? out.purpose + ' ' : '') + l;
  });
  return out;
}

// Một trang tháng → danh sách bước (kèm việc con) theo đúng thứ tự trong sheet.
function parseMonth(csvText, sheetName, baseYear) {
  const year = baseYear || 2026;
  const rows = parseCsv(csvText);
  const steps = [];
  let cur = null;
  let summary = '';
  rows.forEach((r, idx) => {
    const a = String(r[0] || '').trim();
    if (idx === 0 && a && !/^Bước|^🏁/.test(a)) summary = a;
    const stepM = a.match(/^Bước\s+(\d+)$/);
    const mileM = a.match(/^🏁\s*Mốc\s+(\d+)$/);
    if (stepM || mileM) {
      const t = splitStepText(r[4]);
      const hours = Number(String(r[3] || '').replace(',', '.').match(/[\d.]+/) ? String(r[3]).replace(',', '.').match(/[\d.]+/)[0] : 0) || 0;
      cur = {
        id: stepM ? 'b' + stepM[1] : 'm' + mileM[1],
        kind: stepM ? 'step' : 'milestone',
        no: Number((stepM || mileM)[1]),
        label: stepM ? 'Bước ' + stepM[1] : 'Mốc ' + mileM[1],
        month: sheetName,
        start: toIso(r[1], year),
        end: toIso(r[2], year),
        hours,
        title: t.title.replace(/^Mốc kiểm tra với CBHD:\s*/i, ''),
        purpose: t.purpose,
        note: t.note,
        belongs: t.belongs,
        deliverable: String(r[5] || '').trim(),
        doneWhen: String(r[6] || '').trim(),
        status: normStatus(r[7]),
        tasks: [],
      };
      steps.push(cur);
      return;
    }
    if (cur && /^\d+\.\d+$/.test(a)) {
      cur.tasks.push({
        id: a,
        text: String(r[4] || '').replace(/^\s*•\s*/, '').trim(),
        status: normStatus(r[7]),
        doneDate: String(r[8] || '').trim(),
        note: String(r[9] || '').trim(),
      });
    }
  });
  return { sheet: sheetName, summary, steps };
}

const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

// Tổng hợp cho trang Khóa luận và kế hoạch hôm nay.
function summarize(months, today, deadline) {
  const steps = [];
  (months || []).forEach(m => (m.steps || []).forEach(s => steps.push(s)));
  const real = steps.filter(s => s.kind === 'step');
  const tasks = real.reduce((a, s) => a.concat(s.tasks.map(t => Object.assign({ step: s.id }, t))), []);
  const doneTasks = tasks.filter(t => isDone(t.status)).length;
  const open = real.filter(s => !isDone(s.status));
  // Giờ còn lại: giờ của bước chưa xong, trừ phần việc con đã xong (chia đều theo số việc).
  const hoursLeft = open.reduce((sum, s) => {
    const n = s.tasks.length;
    const left = n ? s.tasks.filter(t => !isDone(t.status)).length / n : 1;
    return sum + s.hours * left;
  }, 0);
  const dl = deadline || '2026-12-31';
  const daysLeft = Math.max(1, daysBetween(today, dl));
  const overdue = steps.filter(s => s.end && s.end < today && !isDone(s.status));
  const current = open.filter(s => s.start && s.start <= today).sort((a, b) => (a.end < b.end ? -1 : a.end > b.end ? 1 : a.no - b.no))[0] || open[0] || null;
  const inProgress = real.filter(s => /đang làm/i.test(s.status));
  const milestones = steps.filter(s => s.kind === 'milestone');
  const nextMilestone = milestones.find(m => !isDone(m.status)) || null;
  const byMonth = (months || []).map(m => {
    const ts = (m.steps || []).filter(s => s.kind === 'step').reduce((a, s) => a.concat(s.tasks), []);
    return { sheet: m.sheet, total: ts.length, done: ts.filter(t => isDone(t.status)).length };
  });
  return {
    steps: real.length,
    stepsDone: real.length - open.length,
    tasks: tasks.length,
    tasksDone: doneTasks,
    pct: tasks.length ? Math.round((100 * doneTasks) / tasks.length) : 0,
    hoursLeft: Math.round(hoursLeft * 10) / 10,
    daysLeft,
    hoursPerDay: Math.round((hoursLeft / daysLeft) * 10) / 10,
    current: current ? current.id : null,
    inProgress: inProgress.map(s => s.id),
    overdue: overdue.map(s => s.id),
    nextMilestone: nextMilestone ? nextMilestone.id : null,
    byMonth,
  };
}

// Việc nên làm tiếp: việc con chưa xong của bước đang làm, ưu tiên bước trễ hạn trước.
function nextTasks(months, today, limit) {
  const steps = [];
  (months || []).forEach(m => (m.steps || []).forEach(s => { if (s.kind === 'step' && !isDone(s.status)) steps.push(s); }));
  steps.sort((a, b) => {
    const ao = a.end && a.end < today ? 0 : 1, bo = b.end && b.end < today ? 0 : 1;
    return ao - bo || (a.end < b.end ? -1 : a.end > b.end ? 1 : a.no - b.no);
  });
  const out = [];
  for (const s of steps) {
    for (const t of s.tasks) {
      if (!isDone(t.status)) out.push({ step: s.id, stepLabel: s.label, stepTitle: s.title, overdue: Boolean(s.end && s.end < today), task: t });
      if (out.length >= (limit || 5)) return out;
    }
  }
  return out;
}

// ---------- Đọc sheet ----------
async function fetchSheetCsv(sheetId, sheetName, timeoutMs) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(String(sheetId || ''))) throw new Error('Mã sheet không hợp lệ');
  const url = 'https://docs.google.com/spreadsheets/d/' + sheetId + '/gviz/tq?tqx=out:csv&sheet=' + encodeURIComponent(sheetName);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs || 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow' });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !/csv/.test(ct)) throw new Error('Không đọc được sheet (cần để "Bất kỳ ai có đường liên kết đều xem được")');
    return await r.text();
  } finally { clearTimeout(t); }
}
async function loadPlan(sheetId, opts) {
  const o = opts || {};
  const months = [];
  for (const name of MONTH_SHEETS) {
    const csv = await fetchSheetCsv(sheetId, name, o.timeoutMs);
    months.push(parseMonth(csv, name, o.baseYear || 2026));
  }
  return { fetchedAt: new Date().toISOString(), months };
}

// ---------- Repo KLTN ----------
function git(dir, args) {
  return new Promise(resolve => {
    execFile('git', ['-C', dir].concat(args), { windowsHide: true, timeout: 10000, maxBuffer: 1024 * 1024 }, (e, out) => resolve(e ? '' : String(out || '')));
  });
}
function countWords(text) {
  return String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`|\-]/g, ' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
}
async function repoInfo(dir) {
  const out = { dir, exists: false, commits: [], chapters: [], planFile: '', planSteps: {} };
  const fsp = fs.promises;   // đọc đồng bộ thì lúc ổ bận cả web đứng theo
  try { if (!(await fsp.stat(dir)).isDirectory()) return out; } catch (e) { return out; }
  out.exists = true;
  const log = await git(dir, ['log', '-15', '--date=short', '--pretty=format:%h%x1f%ad%x1f%s']);
  out.commits = log.split('\n').filter(Boolean).map(l => { const [hash, date, subject] = l.split('\x1f'); return { hash, date, subject }; });
  const lv = path.join(dir, 'luan_van');
  try {
    const files = (await fsp.readdir(lv)).filter(f => /^chuong_\d+\.md$/i.test(f)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
    out.chapters = await Promise.all(files.map(async f => {
      const full = path.join(lv, f);
      const [st, text] = await Promise.all([fsp.stat(full), fsp.readFile(full, 'utf8')]);
      return { file: 'luan_van/' + f, no: Number(f.match(/\d+/)[0]), words: countWords(text), modified: st.mtime.toISOString().slice(0, 10) };
    }));
  } catch (e) { /* chưa có luan_van */ }
  const plan = path.join(dir, 'CHI_TIET_TUYEN_TINH_KHOA_LUAN.md');
  try {
    const lines = (await fsp.readFile(plan, 'utf8')).split('\n');
    out.planFile = plan;
    lines.forEach((l, i) => {
      const m = l.match(/^###\s+(?:Bước\s+(\d+)|🏁\s*Mốc\s+(\d+))/);
      if (m) out.planSteps[m[1] ? 'b' + m[1] : 'm' + m[2]] = i + 1;
    });
  } catch (e) { /* không có file kế hoạch */ }
  return out;
}

module.exports = { MONTH_SHEETS, parseCsv, toIso, splitStepText, parseMonth, summarize, nextTasks, isDone, fetchSheetCsv, loadPlan, repoInfo, countWords };
