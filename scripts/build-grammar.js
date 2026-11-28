/* Dựng data/grammar/topics.json từ data/user/import/grammar.csv và 12 chủ điểm bổ sung cho TOEIC S&W.
   Chạy: node scripts/build-grammar.js */
'use strict';

const fs = require('fs');
const path = require('path');

const GROUPS = [
  'Cấu trúc câu',
  'Thì',
  'Hòa hợp chủ vị',
  'Động từ khuyết thiếu',
  'To V / V-ing',
  'Bị động',
  'Điều kiện',
  'Wish / giả định',
  'Tường thuật',
  'Mệnh đề',
  'Liên từ',
  'Đảo ngữ / nhấn mạnh',
  'Phân biệt từ',
  'Lỗi thường gặp',
  'TOEIC S&W',
];

// Đọc CSV theo chuẩn RFC 4180: hỗ trợ ngoặc kép, "" thoát ngoặc kép, dấu phẩy và xuống dòng trong ô.
function parseCsv(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

function slugify(text) {
  return String(text || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseLevel(raw) {
  const s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (!s) return null;
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Math.round(Number(m[1]));
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, n));
}

function classifyGroup(title) {
  const t = String(title || '').trim();
  const lo = t.toLowerCase();

  // 1. Lỗi thường gặp (kiểm trước Hòa hợp chủ vị để "Lỗi hòa hợp..." vào đúng nhóm)
  if (/^lỗi(?:\s|$)|comma splice/.test(lo)) return 'Lỗi thường gặp';

  // 2. Điều kiện (kiểm trước Đảo ngữ để "Đảo ngữ câu điều kiện" vào nhóm Điều kiện)
  if (/điều kiện|conditional|unless\s*&\s*in case/.test(lo)) return 'Điều kiện';

  // 3. Đảo ngữ / nhấn mạnh
  if (/đảo ngữ|inversion|cleft|câu chẻ|nhấn mạnh|no sooner/.test(lo)) return 'Đảo ngữ / nhấn mạnh';

  // 4. Wish / giả định
  if (/wish|would rather|it is time|giả định|subjunctive|as if\s*\/\s*as though/.test(lo)) return 'Wish / giả định';

  // 5. Bị động (trước Causative vì "Cấu trúc sai khiến bị động" thuộc nhóm To V / V-ing & động từ)
  if (/^câu bị động|^bị động/.test(lo)) return 'Bị động';

  // 6. Hòa hợp chủ vị
  if (/hòa hợp chủ/.test(lo)) return 'Hòa hợp chủ vị';

  // 7. Động từ khuyết thiếu
  if (/modal/.test(lo)) return 'Động từ khuyết thiếu';

  // 8. Tường thuật
  if (/tường thuật|lùi thì/.test(lo)) return 'Tường thuật';

  // 9. Thì (kiểm trước Mệnh đề để "Quy tắc thì trong mệnh đề thời gian tương lai" vào nhóm Thì)
  if (/^hiện tại\s|^quá khứ\s|^tương lai\s|be about to|be due to|be to v1|quy tắc thì/.test(lo)) return 'Thì';

  // 10. To V / V-ing (bao gồm động từ đổi nghĩa, bare infinitive, sai khiến, tri giác)
  if (/to-infinitive|gerund|v-ing|động từ đổi nghĩa|nguyên mẫu|sai khiến|tri giác/.test(lo)) return 'To V / V-ing';

  // 11. Mệnh đề (mệnh đề quan hệ, mệnh đề danh từ, phân từ rút gọn, what/that, whether/if)
  if (/mệnh đề|what.*và.*that|whether.*và.*if/.test(lo)) return 'Mệnh đề';

  // 12. Liên từ
  if (/because\s+vs\s+because of|although\s+vs\s+despite|so that|so\.\.\.\s*that/.test(lo)) return 'Liên từ';

  // 13. Phân biệt từ
  if (/^phân biệt\s/.test(lo)) return 'Phân biệt từ';

  // 14. Mặc định: Cấu trúc câu (câu đơn/ghép/phức, mẫu câu 1-7, chủ ngữ giả, trật tự từ, câu hỏi đuôi, so sánh...)
  return 'Cấu trúc câu';
}

const EXTRA_TOPICS = [
  {
    id: 'bo-sung-mao-tu-a-an-the',
    group: 'Cấu trúc câu',
    title: 'Mạo từ (a / an / the / không mạo từ)',
    rule: 'a/an + N đếm được số ít (nhắc lần đầu, chưa xác định) | the + N đã xác định / duy nhất / so sánh nhất | Ø (không mạo từ) + N số nhiều hoặc không đếm được nói chung',
    example: 'We hired an experienced engineer. The engineer starts on Monday. / Good communication builds trust.',
    note: "Dùng 'an' theo âm nguyên âm (an hour, an MBA), không theo chữ cái (a university). Không dùng 'a/an' trước danh từ số nhiều hoặc không đếm được (information, advice, equipment).",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-danh-tu-so-it-so-nhieu',
    group: 'Cấu trúc câu',
    title: 'Danh từ số ít, số nhiều & quy tắc bất quy tắc',
    rule: 'N đếm được số ít phải có từ hạn định (a/the/this/my) | N số nhiều: +s/es, y->ies, f/fe->ves, bất quy tắc (child->children, person->people, criterion->criteria, datum->data)',
    example: 'Every employee needs a badge. / Many companies updated their policies for remote workers.',
    note: "Lỗi rất hay gặp ở TOEIC Writing: để danh từ đếm được số ít đứng trơ không có mạo từ hoặc không thêm -s khi nói chung (Sai: 'Company should train employee' -> Đúng: 'Companies should train employees').",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-danh-tu-ghep',
    group: 'Cấu trúc câu',
    title: 'Danh từ ghép (Compound Nouns)',
    rule: 'N1 (bổ nghĩa, thường ở số ít) + N2 (danh từ chính, chia số ít/nhiều theo N2) | Cụm đo lường có gạch nối: a two-hour meeting, a five-day workshop',
    example: 'Please review the customer feedback report before the three-day conference.',
    note: "Danh từ đứng trước đóng vai trò như tính từ nên thường không thêm -s (nói 'a ten-minute break', không nói 'a ten-minutes break'; nói 'shoe store', không nói 'shoes store').",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-tu-loai-word-form',
    group: 'Cấu trúc câu',
    title: 'Từ loại & hậu tố (Word Form: N / V / Adj / Adv)',
    rule: 'Danh từ (-tion, -ment, -ness, -ity, -ance) làm S/O | Tính từ (-al, -ive, -ful, -able, -ous) bổ nghĩa N hoặc sau linking verb | Trạng từ (-ly) bổ nghĩa V, Adj, Adv hoặc cả câu',
    example: 'The team completed the project efficiently and achieved impressive results.',
    note: 'Chú ý các từ đuôi -ly nhưng là tính từ (friendly, timely, costly, weekly) và động từ nối (seem, become, feel, remain) đi với tính từ, không đi với trạng từ.',
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-so-sanh-hon-so-sanh-nhat',
    group: 'Cấu trúc câu',
    title: 'So sánh hơn & So sánh nhất (Comparatives & Superlatives)',
    rule: 'So sánh hơn: Adj/Adv ngắn + -er / more + Adj/Adv dài + than | So sánh nhất: the + Adj/Adv ngắn + -est / the most + Adj/Adv dài | So sánh bằng: as + Adj/Adv + as',
    example: 'Online meetings are more cost-effective than business trips. / This is the most reliable option available.',
    note: "Không dùng kép 'more better' hay 'more easier'. Bất quy tắc: good/well -> better -> best; bad/badly -> worse -> worst. Dùng 'much / far' (không dùng 'very') để nhấn mạnh so sánh hơn.",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-gioi-tu-thoi-gian-noi-chon',
    group: 'Phân biệt từ',
    title: 'Giới từ thời gian & nơi chốn (in / on / at / for / since)',
    rule: 'at + giờ / điểm cụ thể (at 9 AM, at the entrance) | on + ngày / thứ / bề mặt (on Monday, on May 5, on the second floor) | in + tháng / năm / buổi / không gian kín (in July, in 2026, in the office) | for + khoảng thời gian | since + mốc thời gian',
    example: 'The workshop starts at 9:00 AM on Friday in Room 302. / We have partnered with them for three years.',
    note: "Không dùng giới từ trước last, next, this, every (nói 'next Monday', không nói 'on next Monday'). Phân biệt 'on time' (đúng giờ) với 'in time' (kịp lúc).",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-lien-ket-y-bai-luan',
    group: 'Liên từ',
    title: 'Liên kết ý trong bài luận (because / so / therefore / however)',
    rule: 'Liên từ nối 2 mệnh đề trong 1 câu: clause, so/but + clause | Trạng từ nối giữa 2 câu: Clause 1. Therefore, / However, / Moreover, + Clause 2 (hoặc dùng ; therefore,)',
    example: 'The budget is limited; therefore, we should prioritize essential upgrades. / However, remote work requires strong self-discipline.',
    note: "Không ghép 'Because ... so ...' trong cùng một câu. 'Therefore / However / Furthermore' là trạng từ nối, không phải liên từ nên không nối 2 mệnh đề chỉ bằng dấu phẩy.",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-loi-nguoi-viet-dong-tu-chu-ngu',
    group: 'Lỗi thường gặp',
    title: "Lỗi người Việt hay mắc: ghép 'to be' + V thường & thiếu chủ ngữ",
    rule: 'Không ghép am/is/are + V1 nguyên mẫu (chỉ dùng be + V-ing / V3 bị động / Adj / N) | Mọi câu tiếng Anh chuẩn phải có chủ ngữ rõ ràng (dùng It / There khi không có chủ thể cụ thể)',
    example: 'Đúng: I agree with this idea. (Sai: I am agree) / Đúng: It is convenient to work remotely. (Sai: Very convenient to work remotely.)',
    note: "Kiểm tra mỗi câu trong Writing có đúng 1 động từ chính chia thì và chủ ngữ phù hợp; tránh dịch sát từng chữ từ tiếng Việt như 'Have many people...' (đúng: 'There are many people...').",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-cum-tu-neu-y-kien',
    group: 'TOEIC S&W',
    title: 'Cụm từ nêu ý kiến & lập luận (TOEIC Speaking Q11 & Writing Q8)',
    rule: 'Nêu quan điểm: In my opinion / From my perspective / I strongly believe that... | Đưa lý do: First of all / Another key reason is that... | Đưa ví dụ: For instance / Take ... as an example',
    example: 'From my perspective, flexible working hours improve productivity. For instance, employees can avoid rush-hour traffic and focus better.',
    note: "Tránh lặp mãi 'I think...' ở mọi đoạn. Sau 'In my opinion,' cần dấu phẩy và đi thẳng vào mệnh đề chính (không viết 'In my opinion, I think...').",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-de-nghi-yeu-cau-email',
    group: 'TOEIC S&W',
    title: 'Câu đề nghị, yêu cầu & hỏi thông tin lịch sự trong email (TOEIC Writing Q6–7)',
    rule: "Yêu cầu: Could you please + V1...? / Would you mind + V-ing...? | Hỏi thông tin: I would like to know if/whether + S + V | Đề xuất: I suggest + V-ing / Why don't we + V1...? | Kết thư: I look forward to hearing from you.",
    example: 'Could you please send me the updated schedule by Thursday? Also, I suggest holding a brief call to confirm the details.',
    note: "Dùng giọng điệu chuyên nghiệp, lịch sự trong email công sở; tránh câu mệnh lệnh cụt lủn ('Send me the file'). Đảm bảo trả lời đủ mọi yêu cầu trong đề bài.",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-cau-truc-mo-ta-tranh',
    group: 'TOEIC S&W',
    title: 'Cấu trúc mô tả tranh (TOEIC Speaking Q3–4 & Writing Q1–5)',
    rule: 'Toàn cảnh: This photo shows... / The scene takes place in... | Hành động: S + am/is/are + V-ing | Vị trí: In the foreground / background, on the left/right, next to | Suy đoán nhẹ: They appear to be + V-ing / It looks like...',
    example: 'This picture was taken in a bright office. In the foreground, two colleagues are reviewing a document on a laptop while another person is standing near the whiteboard.',
    note: "Luôn dùng thì hiện tại tiếp diễn (is/are + V-ing) để tả hành động đang diễn ra trong ảnh, và 'There is/are + N + cụm giới từ' để tả đồ vật hoặc bối cảnh.",
    level: null,
    source: 'bo-sung',
  },
  {
    id: 'bo-sung-bo-cuc-bai-luan-bai-noi',
    group: 'TOEIC S&W',
    title: 'Bố cục bài luận & bài nói nêu ý kiến (TOEIC Writing Q8 & Speaking Q11)',
    rule: 'Mở bài: Nêu rõ lập trường ngay từ đầu | Thân bài (2 ý): Câu chủ đề (Topic sentence) -> Giải thích (Why) -> Ví dụ cụ thể (Example) | Nhượng bộ: While some argue that..., I believe... | Kết bài: In conclusion / To sum up, nhắc lại quan điểm',
    example: 'While working in an office encourages quick discussions, I believe remote work offers greater overall benefits. First, it saves commuting time...',
    note: 'Với Writing Q8 (khoảng 300 từ), 2 đoạn thân bài phát triển sâu kèm ví dụ thực tế hiệu quả hơn nhiều đoạn ngắn rời rạc. Với Speaking Q11 (60 giây), chốt ý kiến trong 10 giây đầu rồi nêu 2 lý do rõ ràng.',
    level: null,
    source: 'bo-sung',
  },
];

function preserveEditedTopics(topics, existingDoc) {
  const prevTopics = Array.isArray(existingDoc)
    ? existingDoc
    : (existingDoc && Array.isArray(existingDoc.topics) ? existingDoc.topics : []);
  if (!prevTopics.length) return { topics, kept: 0 };
  const editedById = new Map();
  prevTopics.forEach(t => {
    if (t && t.id && typeof t.edited === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.edited.trim())) {
      editedById.set(t.id, Object.assign({}, t));
    }
  });
  if (!editedById.size) return { topics, kept: 0 };
  let kept = 0;
  const merged = topics.map(t => {
    if (t && editedById.has(t.id)) {
      kept++;
      return editedById.get(t.id);
    }
    return t;
  });
  return { topics: merged, kept };
}

function buildFromCsv(csvText, includeExtra, existingDoc) {
  const rows = parseCsv(csvText);
  const dataRows = rows.slice(1); // bỏ dòng tiêu đề gộp đầu tiên
  const usedIds = new Set();
  const topics = [];

  dataRows.forEach((r, idx) => {
    const title = String(r[1] || '').trim();
    if (!title) return;
    const base = slugify(title) || ('topic-' + (idx + 1));
    let id = base;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = base + '-' + suffix;
      suffix++;
    }
    usedIds.add(id);
    topics.push({
      id,
      group: classifyGroup(title),
      title,
      rule: String(r[2] || '').trim(),
      example: String(r[3] || '').trim(),
      note: String(r[4] || '').trim(),
      level: parseLevel(r[5]),
      source: 'sheet',
    });
  });

  if (includeExtra !== false) {
    EXTRA_TOPICS.forEach(item => {
      let id = item.id;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = item.id + '-' + suffix;
        suffix++;
      }
      usedIds.add(id);
      topics.push(Object.assign({}, item, { id }));
    });
  }

  const finalTopics = existingDoc ? preserveEditedTopics(topics, existingDoc).topics : topics;
  return { groups: GROUPS.slice(), topics: finalTopics };
}

function main() {
  const root = path.join(__dirname, '..');
  const inPath = path.join(root, 'data', 'user', 'import', 'grammar.csv');
  const outDir = path.join(root, 'data', 'grammar');
  const outPath = path.join(outDir, 'topics.json');
  const csv = fs.readFileSync(inPath, 'utf8');
  let existingDoc = null;
  try { existingDoc = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch (e) { /* chưa có file cũ */ }
  const result = buildFromCsv(csv, true, existingDoc);
  const keptEdited = result.topics.filter(t => t && t.edited).length;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');

  const sheetN = result.topics.filter(t => t.source === 'sheet').length;
  const extraN = result.topics.filter(t => t.source === 'bo-sung').length;
  const byGroup = {};
  result.groups.forEach(g => { byGroup[g] = 0; });
  result.topics.forEach(t => { byGroup[t.group] = (byGroup[t.group] || 0) + 1; });
  console.log('Đã tạo data/grammar/topics.json: ' + result.topics.length + ' chủ điểm (' + sheetN + ' từ sheet, ' + extraN + ' bổ sung' + (keptEdited ? ', giữ nguyên ' + keptEdited + ' chủ điểm đã sửa trong web' : '') + ').');
  Object.entries(byGroup).forEach(([g, n]) => console.log('  - ' + g + ': ' + n));
}

if (require.main === module) main();

module.exports = { GROUPS, EXTRA_TOPICS, parseCsv, slugify, parseLevel, classifyGroup, preserveEditedTopics, buildFromCsv };
