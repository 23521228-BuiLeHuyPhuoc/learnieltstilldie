/* Kiểm schema và độ nhất quán của data/wordlists/idioms.json.
   Chạy: node scripts/check-idioms.js
   Có lỗi thì in từng dòng ✗ và thoát mã 1. Export validateIdioms để scripts/check-content.js gọi chung. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'wordlists', 'idioms.json');
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const CAMBRIDGE_PREFIX = 'https://dictionary.cambridge.org/';
const REGISTERS = new Set(['than-mat', 'trung-tinh', 'trang-trong']);

const nonEmpty = s => typeof s === 'string' && s.trim().length > 0;
const normKey = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

function validateIdioms(doc) {
  const errors = [];
  const warnings = [];
  const byTopic = {};
  const byRegister = { 'than-mat': 0, 'trung-tinh': 0, 'trang-trong': 0 };
  let withVnEq = 0;
  const err = (where, msg) => errors.push(where + ': ' + msg);

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    err('idioms.json', 'gốc JSON phải là object');
    return { ok: false, errors, warnings, byTopic, byRegister, withVnEq, total: 0, topics: [] };
  }
  if (!nonEmpty(doc._note)) err('idioms.json', 'thiếu _note');
  if (!nonEmpty(doc.source_vi)) err('idioms.json', 'thiếu source_vi');

  const validTopics = new Set();
  const topics = [];
  if (!Array.isArray(doc.topics) || !doc.topics.length) {
    err('idioms.json', 'thiếu mảng topics hoặc mảng rỗng');
  } else {
    doc.topics.forEach((tp, idx) => {
      const lbl = 'idioms.json#topics[' + idx + ']';
      if (!tp || typeof tp !== 'object' || Array.isArray(tp)) {
        err(lbl, 'đề tài không phải object');
        return;
      }
      if (!nonEmpty(tp.id) || !ID_RE.test(tp.id)) {
        err(lbl, 'id đề tài không hợp lệ (^[a-z0-9][a-z0-9-]*$)');
      } else if (validTopics.has(tp.id)) {
        err(lbl, 'trùng id đề tài "' + tp.id + '"');
      } else {
        validTopics.add(tp.id);
        byTopic[tp.id] = 0;
        topics.push({ id: tp.id, vi: nonEmpty(tp.vi) ? tp.vi.trim() : tp.id });
      }
      if (!nonEmpty(tp.vi)) err(lbl, 'thiếu tên tiếng Việt (vi)');
    });
  }

  if (!Array.isArray(doc.items) || !doc.items.length) {
    err('idioms.json', 'thiếu mảng items hoặc mảng rỗng');
    return { ok: false, errors, warnings, byTopic, byRegister, withVnEq, total: 0, topics };
  }

  const seenIds = new Set();
  const seenIdioms = new Set();

  doc.items.forEach((it, idx) => {
    const label = 'idioms.json#' + (it && it.id ? it.id : idx);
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

    if (!nonEmpty(it.idiom)) {
      err(label, 'thiếu idiom');
    } else {
      const ik = normKey(it.idiom);
      if (seenIdioms.has(ik)) err(label, 'trùng idiom "' + it.idiom + '"');
      else seenIdioms.add(ik);
    }

    if (!nonEmpty(it.topic) || !validTopics.has(it.topic)) {
      err(label, 'topic không hợp lệ: "' + String(it.topic || '') + '"');
    } else {
      byTopic[it.topic] = (byTopic[it.topic] || 0) + 1;
    }

    if (!nonEmpty(it.meaning_vi)) err(label, 'thiếu meaning_vi');
    if (typeof it.vn_equivalent !== 'string') {
      err(label, 'vn_equivalent phải là chuỗi (có thể để "")');
    } else if (it.vn_equivalent.trim()) {
      withVnEq++;
    }
    if (!nonEmpty(it.literal_vi)) err(label, 'thiếu literal_vi');

    if (!nonEmpty(it.register) || !REGISTERS.has(it.register)) {
      err(label, 'register phải là "than-mat", "trung-tinh" hoặc "trang-trong" (nhận "' + String(it.register || '') + '")');
    } else {
      byRegister[it.register]++;
    }

    if (!nonEmpty(it.use_vi)) err(label, 'thiếu use_vi');
    if (!nonEmpty(it.example_en)) err(label, 'thiếu example_en');
    if (!nonEmpty(it.example_vi)) err(label, 'thiếu example_vi');

    if (!nonEmpty(it.cambridge)) {
      err(label, 'thiếu URL cambridge');
    } else {
      const u = it.cambridge.trim();
      if (!u.startsWith(CAMBRIDGE_PREFIX) || u.length <= CAMBRIDGE_PREFIX.length || /\s/.test(u)) {
        err(label, 'URL cambridge không hợp lệ (phải bắt đầu bằng ' + CAMBRIDGE_PREFIX + '): "' + u + '"');
      }
    }
  });

  topics.forEach(tp => {
    if (!byTopic[tp.id]) warnings.push('idioms.json: đề tài "' + tp.id + '" chưa có idiom nào');
  });

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    byTopic,
    byRegister,
    withVnEq,
    total: doc.items.length,
    topics,
  };
}

if (require.main === module) {
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  } catch (e) {
    console.log('✗ Không đọc được data/wordlists/idioms.json: ' + e.message);
    process.exit(1);
  }
  const r = validateIdioms(doc);
  console.log(`Idioms: tổng ${r.total} mục (${r.withVnEq} có thành ngữ Việt tương đương · thân mật: ${r.byRegister['than-mat']}, trung tính: ${r.byRegister['trung-tinh']}, trang trọng: ${r.byRegister['trang-trong']})`);
  const topicLines = r.topics.map(tp => `${tp.id} (${tp.vi}): ${r.byTopic[tp.id] || 0}`);
  console.log('Theo đề tài:');
  topicLines.forEach(line => console.log('  - ' + line));
  r.warnings.forEach(w => console.log('⚠ ' + w));
  r.errors.forEach(e => console.log('✗ ' + e));
  if (!r.ok) {
    console.log(`Có ${r.errors.length} lỗi idioms.`);
    process.exit(1);
  }
  console.log('✓ data/wordlists/idioms.json hợp lệ.');
}

module.exports = { validateIdioms, REGISTERS, CAMBRIDGE_PREFIX };
