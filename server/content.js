/* Quản lý và kiểm schema nội dung tĩnh của Trạm học (dùng chung cho web, API và scripts/check-content.js).
   Mọi đường dẫn file đều cố định theo kind, không bao giờ nhận đường dẫn từ client. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Core = require('../js/core.js');

const DEFAULT_ROOT = path.join(__dirname, '..');

const KINDS = {
  card: { relPath: 'data/cards/cards.json', indent: 2, label: 'Thẻ kiến thức' },
  milestone: { relPath: 'data/roadmap.json', indent: 2, label: 'Mốc / Module lộ trình' },
  grammar: { relPath: 'data/grammar/topics.json', indent: 2, label: 'Chủ điểm ngữ pháp' },
  image: { relPath: 'data/toeic-images/images.json', indent: 1, label: 'Ảnh TOEIC' },
  dsa: { relPath: 'data/dsa/problems.json', indent: 2, label: 'Bài DSA' },
};

const CARD_KEYS = ['id', 'track', 'concept', 'summary', 'key_points', 'pitfalls', 'applies_to', 'sources', 'verified'];
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const ALLOWED_FIELDS = {
  card: ['concept', 'summary', 'key_points', 'pitfalls', 'applies_to', 'sources'],
  milestone: ['title', 'desc', 'summary', 'doneWhen', 'cardIds', 'objectives', 'exercise'],
  grammar: ['group', 'title', 'rule', 'example', 'note'],
  image: ['desc_en', 'word_pairs'],
  dsa: ['title', 'statement', 'constraints', 'hints'],
};

const AUTO_FIELDS = {
  card: ['verified'],
  milestone: [],
  grammar: ['edited'],
  image: [],
  dsa: [],
};

const isDay = s => DAY_RE.test(String(s || ''));
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const strList = (a, min) => Array.isArray(a) && a.length >= (min || 1) && a.every(nonEmpty);

function isValidKind(kind) {
  return typeof kind === 'string' && Object.prototype.hasOwnProperty.call(KINDS, kind);
}

function isValidId(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= 120 && ID_RE.test(id);
}

function deepClone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const aArr = Array.isArray(a);
  const bArr = Array.isArray(b);
  if (aArr !== bArr) return false;
  if (aArr) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const ak = Object.keys(a).filter(k => a[k] !== undefined);
  const bk = Object.keys(b).filter(k => b[k] !== undefined);
  if (ak.length !== bk.length) return false;
  for (let i = 0; i < ak.length; i++) {
    const k = ak[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!deepEqual(a[k], b[k])) return false;
  }
  return true;
}

function canonicalJson(val) {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(canonicalJson).join(',') + ']';
  const keys = Object.keys(val).filter(k => val[k] !== undefined).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJson(val[k])).join(',') + '}';
}

function hashItem(item) {
  return crypto.createHash('sha256').update(canonicalJson(item)).digest('hex');
}

function editableFieldsFor(kind, currentItem) {
  if (!isValidKind(kind)) return [];
  if (kind === 'milestone' && currentItem && typeof currentItem === 'object') {
    const isModule = ('summary' in currentItem) || ('objectives' in currentItem) || ('exercise' in currentItem);
    return isModule
      ? ['title', 'summary', 'doneWhen', 'cardIds', 'objectives', 'exercise']
      : ['title', 'desc', 'doneWhen', 'cardIds'];
  }
  // Thẻ có câu hỏi đầy đủ / ví dụ code / trả lời mẫu tiếng Việt: sửa nội dung thì được sửa luôn các trường này cho khớp
  if (kind === 'card' && currentItem && typeof currentItem === 'object') {
    return ALLOWED_FIELDS.card.concat(['question', 'question_vi', 'example', 'answer_vi'].filter(k => k in currentItem));
  }
  return ALLOWED_FIELDS[kind].slice();
}

// ---------------- Kiểm schema cho từng mục ----------------
function validateItem(kind, item, ctx) {
  const c = ctx || {};
  const errors = [];
  const warnings = [];
  if (!isValidKind(kind)) {
    return { ok: false, errors: ['Loại nội dung không hợp lệ: ' + String(kind)], warnings };
  }
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return { ok: false, errors: ['Mục nội dung không phải object'], warnings };
  }

  if (kind === 'card') {
    const missing = CARD_KEYS.filter(k => !(k in item));
    if (missing.length) errors.push('thiếu trường ' + missing.join(', '));
    if (!ID_RE.test(String(item.id || ''))) errors.push('id phải là chữ thường, số và dấu "-"');
    if (c.tracks && typeof c.tracks === 'object') {
      if (!c.tracks[item.track]) errors.push('track "' + item.track + '" không có trong tracks');
    } else if (!nonEmpty(item.track)) {
      errors.push('thiếu track');
    }
    if (!nonEmpty(item.concept) || !nonEmpty(item.summary)) errors.push('concept/summary trống');
    if (!strList(item.key_points, 2)) errors.push('key_points cần ít nhất 2 ý');
    if (!strList(item.pitfalls, 1)) errors.push('pitfalls cần ít nhất 1 ý');
    if (typeof item.applies_to !== 'string' || (c.strict && !nonEmpty(item.applies_to))) {
      errors.push('applies_to không hợp lệ');
    }
    if (!strList(item.sources, 1)) errors.push('cần ít nhất 1 nguồn');
    (Array.isArray(item.sources) ? item.sources : []).forEach(s => {
      if (!/^https:\/\//.test(String(s || ''))) errors.push('nguồn phải là link https: ' + s);
    });
    if (!isDay(item.verified)) errors.push('verified phải dạng YYYY-MM-DD');
    // Câu hỏi phỏng vấn đầy đủ (concept chỉ là tiêu đề): có thì phải là câu hoàn chỉnh, và có cả bản tiếng Việt
    if (item.question !== undefined && !(nonEmpty(item.question) && /[?.]$/.test(item.question.trim()))) errors.push('question phải là câu hỏi đầy đủ, kết thúc bằng "?" hoặc "."');
    if (item.question_vi !== undefined && !(nonEmpty(item.question_vi) && /[?.]$/.test(item.question_vi.trim()))) errors.push('question_vi phải là câu hỏi tiếng Việt đầy đủ, kết thúc bằng "?" hoặc "."');
    if ((item.question !== undefined) !== (item.question_vi !== undefined)) errors.push('question và question_vi phải đi cùng nhau');
    if (item.answer_vi !== undefined && !nonEmpty(item.answer_vi)) errors.push('answer_vi phải là đoạn trả lời tiếng Việt không rỗng');
    if (item.example !== undefined && !nonEmpty(item.example)) errors.push('example trống');
  } else if (kind === 'milestone') {
    if (!nonEmpty(item.id) || !nonEmpty(item.title)) errors.push('mốc thiếu id/title');
    else if (!ID_RE.test(String(item.id))) errors.push('id mốc không hợp lệ');
    if (!nonEmpty(item.doneWhen)) errors.push('thiếu doneWhen');
    if (item.desc !== undefined && !nonEmpty(item.desc)) errors.push('desc trống');
    if (item.summary !== undefined && !nonEmpty(item.summary)) errors.push('summary trống');
    if (item.cardIds !== undefined) {
      if (!Array.isArray(item.cardIds) || !item.cardIds.every(nonEmpty)) {
        errors.push('cardIds phải là mảng chuỗi không rỗng');
      } else if (c.cardIds && c.cardIds instanceof Set) {
        item.cardIds.forEach(cid => {
          if (!c.cardIds.has(cid)) errors.push('cardIds trỏ tới thẻ không có: ' + cid);
        });
      }
    }
    if (item.objectives !== undefined && !strList(item.objectives, 1)) {
      errors.push('objectives phải là mảng chuỗi không rỗng');
    }
    if (item.exercise !== undefined) {
      const ex = item.exercise;
      if (!ex || typeof ex !== 'object' || Array.isArray(ex)) {
        errors.push('exercise phải là object');
      } else {
        if (!nonEmpty(ex.title) || !nonEmpty(ex.prompt_vi)) errors.push('exercise thiếu title hoặc prompt_vi');
        if (ex.requirements !== undefined && !strList(ex.requirements, 1)) errors.push('exercise.requirements phải là mảng chuỗi không rỗng');
        if (ex.starterCode !== undefined && typeof ex.starterCode !== 'string') errors.push('exercise.starterCode phải là chuỗi');
      }
    }
  } else if (kind === 'grammar') {
    if (!ID_RE.test(String(item.id || ''))) errors.push('id không hợp lệ');
    if (!nonEmpty(item.title) || !nonEmpty(item.rule)) errors.push('thiếu title/rule');
    if (item.example !== undefined && (typeof item.example !== 'string' || (c.strict && !nonEmpty(item.example)))) {
      errors.push('example không hợp lệ');
    }
    if (item.note !== undefined && typeof item.note !== 'string') errors.push('note phải là chuỗi');
    if (item.level !== undefined && item.level !== null && (!Number.isInteger(item.level) || item.level < 0 || item.level > 100)) {
      errors.push('level phải là null hoặc số nguyên 0–100');
    }
    if (item.edited !== undefined && !isDay(item.edited)) errors.push('edited phải dạng YYYY-MM-DD');
    if (c.groups && c.groups.size && item.group && !c.groups.has(item.group)) {
      const msg = 'group "' + item.group + '" không có trong groups';
      if (c.strict) errors.push(msg);
      else warnings.push(msg);
    } else if (c.strict && !nonEmpty(item.group)) {
      errors.push('thiếu group');
    }
  } else if (kind === 'image') {
    if (!nonEmpty(item.id)) errors.push('thiếu id ảnh');
    if (c.checkFile && c.rootDir) {
      const imgFile = path.join(c.rootDir, 'data', 'toeic-images', String(item.file || ''));
      if (!nonEmpty(item.file) || !fs.existsSync(imgFile)) errors.push('không thấy file ảnh ' + item.file);
    }
    if (!nonEmpty(item.desc_en) || item.desc_en.trim().split(/\s+/).length < 15) {
      errors.push('desc_en quá ngắn (cần ít nhất 15 từ; AI chấm dựa vào mô tả này)');
    }
    if (!Array.isArray(item.word_pairs) || !item.word_pairs.length ||
      !item.word_pairs.every(p => Array.isArray(p) && p.length === 2 && p.every(nonEmpty))) {
      errors.push('word_pairs phải là các cặp 2 từ');
    }
    if (c.requireSource !== false && (!item.source || !nonEmpty(item.source.license))) {
      errors.push('thiếu nguồn/giấy phép');
    }
  } else if (kind === 'dsa') {
    if (!nonEmpty(item.id)) errors.push('thiếu id bài DSA');
    else if (!ID_RE.test(String(item.id))) errors.push('id bài DSA không hợp lệ');
    if (!nonEmpty(item.title)) errors.push('thiếu title');
    if (!nonEmpty(item.statement)) errors.push('thiếu đề bài (statement)');
    if (item.constraints !== undefined && !strList(item.constraints, 1)) {
      errors.push('constraints phải là mảng chuỗi không rỗng');
    }
    if (item.hints !== undefined && !strList(item.hints, 1)) {
      errors.push('hints phải là mảng chuỗi không rỗng');
    }
    if (!c.editableOnly && (!Array.isArray(item.tests) || !item.tests.length)) {
      errors.push('thiếu đề hoặc test');
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

// ---------------- Kiểm toàn bộ file JSON (dùng chung cho scripts/check-content.js) ----------------
function validateDocument(kind, doc, ctx) {
  const c = ctx || {};
  const errors = [];
  const warnings = [];
  const err = (where, msg) => errors.push(where + ': ' + msg);
  const warn = (where, msg) => warnings.push(where + ': ' + msg);

  if (!doc || typeof doc !== 'object') {
    err(kind, 'dữ liệu không phải object');
    return { ok: false, errors, warnings, ids: new Set() };
  }

  if (kind === 'card') {
    const ids = new Set();
    if (!doc.tracks || typeof doc.tracks !== 'object') err('cards.json', 'thiếu "tracks"');
    const list = Array.isArray(doc.cards) ? doc.cards : [];
    list.forEach((item, i) => {
      const w = 'cards.json#' + (item && item.id ? item.id : i);
      if (item && item.id) {
        if (ids.has(item.id)) err(w, 'trùng id');
        ids.add(item.id);
      }
      const r = validateItem('card', item, { tracks: doc.tracks });
      r.errors.forEach(m => err(w, m));
      r.warnings.forEach(m => warn(w, m));
    });
    if (!list.length) err('cards.json', 'không có thẻ nào');
    return { ok: errors.length === 0, errors, warnings, ids };
  }

  if (kind === 'milestone') {
    const ids = new Set();
    (Array.isArray(doc.tracks) ? doc.tracks : []).forEach(t => {
      if (!t || !nonEmpty(t.id) || !nonEmpty(t.title)) err('roadmap.json', 'track thiếu id/title');
      if (!t || !isDay(t.start) || !isDay(t.end)) err('roadmap.json#' + (t && t.id ? t.id : '?'), 'start/end phải dạng YYYY-MM-DD');
      (t && Array.isArray(t.milestones) ? t.milestones : []).forEach(m => {
        const w = 'roadmap.json#' + (t ? t.id : '?') + '/' + (m && m.id ? m.id : '?');
        if (m && m.id) {
          if (ids.has(m.id)) err(w, 'trùng id mốc');
          ids.add(m.id);
        }
        const r = validateItem('milestone', m, { cardIds: c.cardIds });
        r.errors.forEach(msg => err(w, msg));
        r.warnings.forEach(msg => warn(w, msg));
      });
    });
    return { ok: errors.length === 0, errors, warnings, ids };
  }

  if (kind === 'grammar') {
    const ids = new Set();
    const groups = new Set((Array.isArray(doc.groups) ? doc.groups : []).map(g => (typeof g === 'string' ? g : g && (g.name || g.id || g.title))).filter(Boolean));
    (Array.isArray(doc.topics) ? doc.topics : []).forEach(t => {
      const w = 'grammar#' + (t && t.id ? t.id : '?');
      if (t && t.id) {
        if (ids.has(t.id)) err(w, 'trùng id');
        ids.add(t.id);
      }
      const r = validateItem('grammar', t, { groups });
      r.errors.forEach(msg => err(w, msg));
      r.warnings.forEach(msg => warn(w, msg));
    });
    return { ok: errors.length === 0, errors, warnings, ids };
  }

  if (kind === 'image') {
    const ids = new Set();
    (Array.isArray(doc.images) ? doc.images : []).forEach(im => {
      const w = 'toeic-images#' + (im && im.id ? im.id : '?');
      if (im && im.id) {
        if (ids.has(im.id)) err(w, 'trùng id');
        ids.add(im.id);
      }
      const r = validateItem('image', im, { rootDir: c.rootDir, checkFile: c.checkFile !== false, requireSource: true });
      r.errors.forEach(msg => err(w, msg));
      r.warnings.forEach(msg => warn(w, msg));
    });
    return { ok: errors.length === 0, errors, warnings, ids };
  }

  if (kind === 'dsa') {
    const ids = new Set();
    (Array.isArray(doc.problems) ? doc.problems : []).forEach(p => {
      const w = 'dsa#' + (p && p.id ? p.id : '?');
      if (p && p.id) {
        if (ids.has(p.id)) err(w, 'trùng id');
        ids.add(p.id);
      }
      const r = validateItem('dsa', p, {});
      r.errors.forEach(msg => err(w, msg));
      r.warnings.forEach(msg => warn(w, msg));
    });
    return { ok: errors.length === 0, errors, warnings, ids };
  }

  err(String(kind), 'loại nội dung không hợp lệ');
  return { ok: false, errors, warnings, ids: new Set() };
}

// ---------------- Chuẩn hóa và kiểm quyền sửa từng trường ----------------
function cleanFieldValue(kind, field, val) {
  if (typeof val === 'string') {
    return field === 'statement' ? val.replace(/\r\n/g, '\n').trim() : val.trim();
  }
  if (field === 'word_pairs' && Array.isArray(val)) {
    return val.map(p => (Array.isArray(p) ? p.map(x => (typeof x === 'string' ? x.trim() : x)) : p));
  }
  if ((field === 'key_points' || field === 'pitfalls' || field === 'sources' ||
       field === 'cardIds' || field === 'objectives' || field === 'constraints' || field === 'hints') && Array.isArray(val)) {
    return val.map(x => (typeof x === 'string' ? x.trim() : x));
  }
  if (field === 'exercise' && val && typeof val === 'object' && !Array.isArray(val)) {
    const out = deepClone(val);
    if (typeof out.title === 'string') out.title = out.title.trim();
    if (typeof out.prompt_vi === 'string') out.prompt_vi = out.prompt_vi.replace(/\r\n/g, '\n').trim();
    if (Array.isArray(out.requirements)) out.requirements = out.requirements.map(x => (typeof x === 'string' ? x.trim() : x));
    if (typeof out.starterCode === 'string') out.starterCode = out.starterCode.replace(/\r\n/g, '\n');
    return out;
  }
  return deepClone(val);
}

function mergeAndCheckUpdate(kind, currentItem, newItem, opts) {
  const o = opts || {};
  if (!isValidKind(kind)) return { error: 'Loại nội dung không hợp lệ', code: 'bad_kind', status: 400 };
  if (!currentItem || typeof currentItem !== 'object') return { error: 'Không có bản gốc để đối chiếu', code: 'not_found', status: 404 };
  if (!newItem || typeof newItem !== 'object' || Array.isArray(newItem)) {
    return { error: 'Bản đề xuất phải là object JSON', code: 'invalid_schema', status: 400 };
  }
  if ('id' in newItem && newItem.id !== currentItem.id) {
    return { error: 'Không được đổi id (giữ nguyên "' + currentItem.id + '")', code: 'id_changed', status: 400 };
  }

  const allowed = new Set(editableFieldsFor(kind, currentItem));
  const auto = new Set(AUTO_FIELDS[kind] || []);

  // Chặn mọi nỗ lực thay đổi trường cấm (đặc biệt: DSA không được sửa tests, solution_*, fn, params, types...; ảnh không được sửa file, source...).
  const keys = Object.keys(newItem);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k === 'id' || allowed.has(k) || auto.has(k)) continue;
    const hasOld = Object.prototype.hasOwnProperty.call(currentItem, k);
    if (!hasOld || !deepEqual(newItem[k], currentItem[k])) {
      return {
        error: 'Không được phép sửa trường "' + k + '" ở mục ' + KINDS[kind].label,
        code: 'forbidden_field',
        field: k,
        status: 400,
      };
    }
  }

  // Giữ nguyên thứ tự khóa của currentItem và chỉ cập nhật các trường được phép.
  const merged = deepClone(currentItem);
  allowed.forEach(field => {
    if (Object.prototype.hasOwnProperty.call(newItem, field) && newItem[field] !== undefined) {
      merged[field] = cleanFieldValue(kind, field, newItem[field]);
    }
  });
  merged.id = currentItem.id;

  const today = isDay(o.today) ? o.today : Core.dayKey();
  if (kind === 'card') merged.verified = today;
  if (kind === 'grammar') merged.edited = today;

  const vCtx = Object.assign({ strict: true, requireSource: kind === 'image', checkFile: false }, o.validateCtx || {});
  const v = validateItem(kind, merged, vCtx);
  if (!v.ok) {
    return {
      error: 'Nội dung sau khi sửa không đúng định dạng: ' + v.errors.join('; '),
      code: 'invalid_schema',
      errors: v.errors,
      status: 400,
    };
  }
  return { ok: true, item: merged };
}

// ---------------- Đọc/ghi nguyên tử & lưu lịch sử ----------------
function contentFilePath(kind, rootDir) {
  if (!isValidKind(kind)) throw new Error('Loại nội dung không hợp lệ: ' + String(kind));
  return path.join(rootDir || DEFAULT_ROOT, KINDS[kind].relPath);
}

function detectIndent(raw, fallback) {
  const lines = String(raw || '').split(/\r?\n/);
  for (let i = 1; i < Math.min(lines.length, 15); i++) {
    const m = lines[i].match(/^([ \t]+)"/);
    if (m) return m[1] === '\t' ? '\t' : m[1].length;
  }
  return fallback || 2;
}

function readDocWithMeta(kind, rootDir) {
  const filePath = contentFilePath(kind, rootDir);
  const raw = fs.readFileSync(filePath, 'utf8');
  const doc = JSON.parse(raw);
  const indent = detectIndent(raw, KINDS[kind].indent);
  const trailingNewline = raw.endsWith('\n');
  return { doc, indent, trailingNewline, filePath };
}

function writeJsonAtomic(filePath, data, indent, trailingNewline) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = filePath + '.' + process.pid + '.' + Date.now() + '.' + Math.random().toString(36).slice(2, 6) + '.tmp';
  const text = JSON.stringify(data, null, indent === undefined ? 2 : indent) + (trailingNewline === false ? '' : '\n');
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, filePath);
}

function locateInDoc(kind, doc, id) {
  if (!doc || typeof doc !== 'object') return null;
  if (kind === 'card') {
    const list = Array.isArray(doc.cards) ? doc.cards : [];
    const idx = list.findIndex(x => x && x.id === id);
    return idx >= 0 ? { list, idx, item: list[idx], meta: { tracks: doc.tracks || {} } } : null;
  }
  if (kind === 'milestone') {
    const tracks = Array.isArray(doc.tracks) ? doc.tracks : [];
    for (let ti = 0; ti < tracks.length; ti++) {
      const tr = tracks[ti];
      const list = tr && Array.isArray(tr.milestones) ? tr.milestones : [];
      const idx = list.findIndex(x => x && x.id === id);
      if (idx >= 0) {
        return {
          list,
          idx,
          item: list[idx],
          meta: { trackId: tr.id, trackTitle: tr.title, trackType: tr.type },
        };
      }
    }
    return null;
  }
  if (kind === 'grammar') {
    const list = Array.isArray(doc.topics) ? doc.topics : [];
    const idx = list.findIndex(x => x && x.id === id);
    return idx >= 0 ? { list, idx, item: list[idx], meta: { groups: Array.isArray(doc.groups) ? doc.groups : [] } } : null;
  }
  if (kind === 'image') {
    const list = Array.isArray(doc.images) ? doc.images : [];
    const idx = list.findIndex(x => x && x.id === id);
    return idx >= 0 ? { list, idx, item: list[idx], meta: {} } : null;
  }
  if (kind === 'dsa') {
    const list = Array.isArray(doc.problems) ? doc.problems : [];
    const idx = list.findIndex(x => x && x.id === id);
    return idx >= 0 ? { list, idx, item: list[idx], meta: {} } : null;
  }
  return null;
}

function loadCardIdsSet(rootDir) {
  try {
    const raw = JSON.parse(fs.readFileSync(contentFilePath('card', rootDir), 'utf8'));
    return new Set((raw && Array.isArray(raw.cards) ? raw.cards : []).map(c => c && c.id).filter(Boolean));
  } catch (e) {
    return null;
  }
}

function buildValidateCtx(kind, doc, rootDir) {
  if (kind === 'card') return { tracks: doc && doc.tracks, strict: true };
  if (kind === 'milestone') {
    const cardIds = loadCardIdsSet(rootDir);
    return Object.assign({ strict: true }, cardIds ? { cardIds } : {});
  }
  if (kind === 'grammar') {
    const groups = new Set(((doc && doc.groups) || []).map(g => (typeof g === 'string' ? g : g && (g.name || g.id || g.title))).filter(Boolean));
    return { groups, strict: true };
  }
  if (kind === 'image') return { rootDir, checkFile: false, requireSource: true, strict: true };
  if (kind === 'dsa') return { strict: true };
  return { strict: true };
}

function itemDisplayTitle(kind, item) {
  if (!item || typeof item !== 'object') return '';
  if (kind === 'card') return String(item.concept || item.id || '');
  if (kind === 'image') return String((item.source && item.source.title) || item.id || '');
  return String(item.title || item.id || '');
}

function getItem(kind, id, opts) {
  const o = opts || {};
  if (!isValidKind(kind) || !isValidId(id)) return null;
  const rootDir = o.rootDir || DEFAULT_ROOT;
  let metaDoc;
  try { metaDoc = readDocWithMeta(kind, rootDir); } catch (e) { return null; }
  const found = locateInDoc(kind, metaDoc.doc, id);
  if (!found) return null;
  const extraMeta = Object.assign({}, found.meta);
  if (kind === 'milestone') {
    const cids = loadCardIdsSet(rootDir);
    if (cids) extraMeta.cardIds = Array.from(cids);
  }
  return {
    kind,
    id,
    item: deepClone(found.item),
    hash: hashItem(found.item),
    editableFields: editableFieldsFor(kind, found.item),
    title: itemDisplayTitle(kind, found.item),
    meta: extraMeta,
  };
}

function sanitizeFilePart(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'item';
}

function historyDirFor(userDir) {
  return path.join(userDir, 'content-history');
}

function logPathFor(userDir) {
  return path.join(userDir, 'content-log.json');
}

function readContentLog(userDir) {
  if (!userDir) return [];
  try {
    const data = JSON.parse(fs.readFileSync(logPathFor(userDir), 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

function uniqueHistoryFile(userDir, stamp, kind, id) {
  const dir = historyDirFor(userDir);
  fs.mkdirSync(dir, { recursive: true });
  const base = stamp + '-' + sanitizeFilePart(kind) + '-' + sanitizeFilePart(id);
  let name = base + '.json';
  let n = 2;
  while (fs.existsSync(path.join(dir, name))) {
    name = base + '-' + n + '.json';
    n++;
  }
  return name;
}

function applyItem(kind, id, newItem, opts) {
  const o = opts || {};
  if (!isValidKind(kind)) return { error: 'Loại nội dung không hợp lệ', code: 'bad_kind', status: 400 };
  if (!isValidId(id)) return { error: 'Mã mục nội dung không hợp lệ', code: 'bad_id', status: 400 };

  const rootDir = o.rootDir || DEFAULT_ROOT;
  const userDir = o.userDir || path.join(rootDir, 'data', 'user');
  let metaDoc;
  try { metaDoc = readDocWithMeta(kind, rootDir); }
  catch (e) { return { error: 'Không đọc được file nội dung: ' + e.message, code: 'read_error', status: 500 }; }

  const found = locateInDoc(kind, metaDoc.doc, id);
  if (!found) return { error: 'Không tìm thấy mục "' + id + '" trong ' + KINDS[kind].label, code: 'not_found', status: 404 };

  const currentItem = deepClone(found.item);
  const currentHash = hashItem(currentItem);
  if (o.hash !== undefined && o.hash !== null && String(o.hash) !== currentHash) {
    return {
      error: 'Nội dung trên máy đã thay đổi kể từ lúc xem trước. Hãy nhờ AI soạn lại trên bản mới nhất.',
      code: 'hash_mismatch',
      currentHash,
      status: 409,
    };
  }

  const validateCtx = buildValidateCtx(kind, metaDoc.doc, rootDir);
  const mergedRes = mergeAndCheckUpdate(kind, currentItem, newItem, { today: o.today, validateCtx });
  if (!mergedRes.ok) return mergedRes;

  const merged = mergedRes.item;
  const nextHash = hashItem(merged);
  const now = o.now ? new Date(o.now) : new Date();
  const isoNow = now.toISOString();
  const stamp = isoNow.replace(/[:.]/g, '-');

  let historyFile = '';
  let logEntry = null;
  let logIndex = -1;

  if (o.recordHistory !== false && userDir) {
    historyFile = uniqueHistoryFile(userDir, stamp, kind, id);
    const histPath = path.join(historyDirFor(userDir), historyFile);
    writeJsonAtomic(histPath, {
      t: isoNow,
      kind,
      id,
      prevHash: currentHash,
      nextHash,
      item: currentItem,
    }, 2, true);
  }

  // Ghi file nội dung nguyên tử, giữ nguyên thứ tự phần tử và thụt lề gốc.
  found.list[found.idx] = merged;
  writeJsonAtomic(metaDoc.filePath, metaDoc.doc, metaDoc.indent, metaDoc.trailingNewline);

  if (o.recordHistory !== false && userDir) {
    const log = readContentLog(userDir);
    logEntry = {
      t: isoNow,
      kind,
      id,
      title: itemDisplayTitle(kind, merged),
      note: String(o.note || '').trim().slice(0, 4000),
      changes_vi: Array.isArray(o.changes_vi) ? o.changes_vi.filter(nonEmpty).map(s => s.trim()).slice(0, 20) : [],
      sources: Array.isArray(o.sources) ? o.sources.filter(nonEmpty).map(s => s.trim()).slice(0, 20) : [],
      historyFile,
      prevHash: currentHash,
      appliedHash: nextHash,
    };
    log.push(logEntry);
    logIndex = log.length - 1;
    writeJsonAtomic(logPathFor(userDir), log, 2, true);
  }

  return {
    ok: true,
    kind,
    id,
    item: merged,
    hash: nextHash,
    prevHash: currentHash,
    historyFile,
    logEntry,
    logIndex,
  };
}

function isSafeHistoryBasename(name) {
  return typeof name === 'string' && name.length > 5 && name.length <= 200 && /^[a-zA-Z0-9._-]+\.json$/.test(name) && !name.includes('..');
}

function undoLogEntry(logIndex, opts) {
  const o = opts || {};
  const rootDir = o.rootDir || DEFAULT_ROOT;
  const userDir = o.userDir || path.join(rootDir, 'data', 'user');
  const idx = Number(logIndex);
  if (!Number.isInteger(idx) || idx < 0) {
    return { error: 'Chỉ số lịch sử không hợp lệ', code: 'bad_index', status: 400 };
  }
  const log = readContentLog(userDir);
  if (idx >= log.length) {
    return { error: 'Không tìm thấy dòng lịch sử #' + idx, code: 'not_found', status: 404 };
  }
  const entry = log[idx];
  if (!entry || !isValidKind(entry.kind) || !isValidId(entry.id)) {
    return { error: 'Dòng lịch sử bị hỏng', code: 'bad_log', status: 400 };
  }
  if (entry.undoneAt) {
    return { error: 'Thay đổi này đã được hoàn tác trước đó rồi', code: 'already_undone', status: 400 };
  }
  if (!isSafeHistoryBasename(entry.historyFile)) {
    return { error: 'Tên file sao lưu lịch sử không hợp lệ', code: 'bad_history_file', status: 400 };
  }

  const histPath = path.join(historyDirFor(userDir), entry.historyFile);
  let snap;
  try { snap = JSON.parse(fs.readFileSync(histPath, 'utf8')); }
  catch (e) { return { error: 'Không đọc được bản sao lưu cũ: ' + e.message, code: 'history_missing', status: 404 }; }
  const oldItem = (snap && snap.item && typeof snap.item === 'object') ? snap.item : null;
  if (!oldItem || oldItem.id !== entry.id) {
    return { error: 'Bản sao lưu cũ không khớp id', code: 'bad_history', status: 400 };
  }

  let metaDoc;
  try { metaDoc = readDocWithMeta(entry.kind, rootDir); }
  catch (e) { return { error: 'Không đọc được file nội dung: ' + e.message, code: 'read_error', status: 500 }; }
  const found = locateInDoc(entry.kind, metaDoc.doc, entry.id);
  if (!found) {
    return { error: 'Mục "' + entry.id + '" không còn tồn tại trong file', code: 'not_found', status: 404 };
  }

  const currentHash = hashItem(found.item);
  if (o.hash !== undefined && o.hash !== null && String(o.hash) !== currentHash) {
    return {
      error: 'Mục nội dung đã thay đổi so với lúc bạn mở danh sách. Tải lại danh sách rồi thử hoàn tác lại.',
      code: 'hash_mismatch',
      currentHash,
      status: 409,
    };
  }
  if (entry.appliedHash && currentHash !== entry.appliedHash) {
    return {
      error: 'Mục này đã bị chỉnh sửa thêm sau lần áp dụng đó nên không thể hoàn tác đè lên bản mới hơn.',
      code: 'hash_mismatch',
      currentHash,
      expectedHash: entry.appliedHash,
      status: 409,
    };
  }

  const vCtx = buildValidateCtx(entry.kind, metaDoc.doc, rootDir);
  const v = validateItem(entry.kind, oldItem, vCtx);
  if (!v.ok) {
    return { error: 'Bản cũ không còn hợp lệ với schema hiện tại: ' + v.errors.join('; '), code: 'invalid_schema', status: 400 };
  }

  found.list[found.idx] = deepClone(oldItem);
  writeJsonAtomic(metaDoc.filePath, metaDoc.doc, metaDoc.indent, metaDoc.trailingNewline);

  const nowIso = (o.now ? new Date(o.now) : new Date()).toISOString();
  log[idx] = Object.assign({}, entry, { undoneAt: nowIso });
  writeJsonAtomic(logPathFor(userDir), log, 2, true);

  return {
    ok: true,
    kind: entry.kind,
    id: entry.id,
    item: deepClone(oldItem),
    hash: hashItem(oldItem),
    logIndex: idx,
    undoneAt: nowIso,
  };
}

module.exports = {
  KINDS,
  CARD_KEYS,
  ALLOWED_FIELDS,
  AUTO_FIELDS,
  isDay,
  nonEmpty,
  strList,
  isValidKind,
  isValidId,
  deepEqual,
  hashItem,
  editableFieldsFor,
  validateItem,
  validateDocument,
  mergeAndCheckUpdate,
  contentFilePath,
  getItem,
  applyItem,
  readContentLog,
  undoLogEntry,
};
