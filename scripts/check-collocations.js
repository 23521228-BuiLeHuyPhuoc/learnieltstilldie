/* Kiểm schema và độ nhất quán của data/wordlists/collocations.json.
   Chạy: node scripts/check-collocations.js
   Có lỗi thì in từng dòng ✗ và thoát mã 1. Export validateCollocations để scripts/check-content.js gọi chung. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'wordlists', 'collocations.json');
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const VERB_GROUPS = new Set(['make-do', 'take-have-give', 'pay-catch-keep', 'cong-so']);

const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const normKey = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

function validateCollocations(doc) {
  const errors = [];
  const warnings = [];
  const byType = { verb: 0, fix: 0 };
  const byGroup = {};
  const err = (where, msg) => errors.push(where + ': ' + msg);

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    err('collocations.json', 'gốc JSON phải là object');
    return { ok: false, errors, warnings, byType, byGroup, total: 0 };
  }
  if (!nonEmpty(doc._note)) err('collocations.json', 'thiếu _note');
  if (!nonEmpty(doc.source_vi)) err('collocations.json', 'thiếu source_vi');
  if (!Array.isArray(doc.items) || !doc.items.length) {
    err('collocations.json', 'thiếu mảng items hoặc mảng rỗng');
    return { ok: false, errors, warnings, byType, byGroup, total: 0 };
  }

  const seenIds = new Set();
  const seenPhrases = new Set();
  const seenWrongs = new Set();

  doc.items.forEach((it, idx) => {
    const label = 'collocations.json#' + (it && it.id ? it.id : idx);
    if (!it || typeof it !== 'object' || Array.isArray(it)) {
      err(label, 'mục không phải object');
      return;
    }
    if (!nonEmpty(it.id) || !ID_RE.test(it.id)) {
      err(label, 'id phải là chữ thường, số và dấu gạch nối (^[a-z0-9][a-z0-9-]*$)');
    } else if (seenIds.has(it.id)) {
      err(label, 'trùng id "' + it.id + '"');
    } else {
      seenIds.add(it.id);
    }

    if (it.type !== 'verb' && it.type !== 'fix') {
      err(label, 'type phải là "verb" hoặc "fix"');
      return;
    }
    byType[it.type]++;

    if (!nonEmpty(it.group)) {
      err(label, 'thiếu group');
    } else {
      if (it.type === 'verb' && !VERB_GROUPS.has(it.group)) {
        err(label, 'group của type "verb" không hợp lệ: "' + it.group + '"');
      }
      byGroup[it.group] = (byGroup[it.group] || 0) + 1;
    }

    if (!nonEmpty(it.explain_vi)) err(label, 'thiếu explain_vi');
    if (!nonEmpty(it.check)) err(label, 'thiếu check');

    if (it.type === 'verb') {
      if (!nonEmpty(it.sentence)) {
        err(label, 'thiếu sentence');
      } else {
        const blanks = it.sentence.match(/____/g) || [];
        if (blanks.length !== 1) {
          err(label, 'sentence phải có đúng một "____" (hiện có ' + blanks.length + ')');
        }
      }
      if (!nonEmpty(it.answer)) err(label, 'thiếu answer');
      if (!Array.isArray(it.options) || it.options.length !== 4 || !it.options.every(nonEmpty)) {
        err(label, 'options phải là mảng đúng 4 chuỗi không rỗng');
      } else {
        const optNorms = it.options.map(normKey);
        if (new Set(optNorms).size !== 4) {
          err(label, '4 options phải khác nhau: ' + JSON.stringify(it.options));
        }
        if (nonEmpty(it.answer) && !it.options.includes(it.answer)) {
          err(label, 'answer "' + it.answer + '" không nằm trong options');
        }
      }
      if (!nonEmpty(it.phrase)) {
        err(label, 'thiếu phrase');
      } else {
        const pk = normKey(it.phrase);
        if (seenPhrases.has(pk)) err(label, 'trùng phrase "' + it.phrase + '"');
        else seenPhrases.add(pk);
      }
      if (!nonEmpty(it.vi)) err(label, 'thiếu vi');
    } else {
      if (!nonEmpty(it.wrong)) {
        err(label, 'thiếu wrong');
      } else {
        const wk = normKey(it.wrong);
        if (seenWrongs.has(wk)) err(label, 'trùng wrong "' + it.wrong + '"');
        else seenWrongs.add(wk);
      }
      if (!nonEmpty(it.right)) {
        err(label, 'thiếu right');
      } else {
        const parts = it.right.split('|').map(s => s.trim());
        if (!parts.length || parts.some(p => !p)) {
          err(label, 'right có lựa chọn trống quanh dấu "|"');
        } else {
          const pNorms = parts.map(normKey);
          if (new Set(pNorms).size !== parts.length) {
            err(label, 'right có lựa chọn trùng nhau');
          }
          if (nonEmpty(it.fixed) && !normKey(it.fixed).includes(pNorms[0])) {
            err(label, 'lựa chọn đầu "' + parts[0] + '" của right không xuất hiện trong fixed');
          }
        }
      }
      if (!nonEmpty(it.fixed)) {
        err(label, 'thiếu fixed');
      } else if (nonEmpty(it.wrong) && normKey(it.fixed) === normKey(it.wrong)) {
        err(label, 'fixed không được giống hệt wrong');
      }
    }
  });

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    byType,
    byGroup,
    total: doc.items.length,
  };
}

if (require.main === module) {
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  } catch (e) {
    console.log('✗ Không đọc được data/wordlists/collocations.json: ' + e.message);
    process.exit(1);
  }
  const r = validateCollocations(doc);
  console.log(`Collocations: tổng ${r.total} mục (verb: ${r.byType.verb}, fix: ${r.byType.fix})`);
  const grpLine = Object.keys(r.byGroup).sort().map(g => `${g}: ${r.byGroup[g]}`).join(' · ');
  console.log('Theo nhóm: ' + (grpLine || '(trống)'));
  r.warnings.forEach(w => console.log('⚠ ' + w));
  r.errors.forEach(e => console.log('✗ ' + e));
  if (!r.ok) {
    console.log(`Có ${r.errors.length} lỗi collocations.`);
    process.exit(1);
  }
  console.log('✓ data/wordlists/collocations.json hợp lệ.');
}

module.exports = { validateCollocations, VERB_GROUPS };
