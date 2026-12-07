/* Mẫu prompt và hàm kiểm kết quả cho từng loại việc gửi agy. */
'use strict';

const Content = require('./content.js');
const Core = require('../js/core.js');
const HEAD = 'Do not use any tools. Do not read or write files. Do not browse the web. Reply with ONLY valid JSON (no markdown fences, no extra text).';

const isStr = x => typeof x === 'string' && x.trim().length > 0;
const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const arr = x => (Array.isArray(x) ? x : x && Array.isArray(x.items) ? x.items : []);
function need(cond, msg) { if (!cond) throw new Error(msg); }
const words = s => (String(s || '').match(/[A-Za-z0-9'’$:.-]+/g) || []).length;
// Đoạn code dự án của người dùng (đã che bí mật trên server).
function codeBlock(ex) {
  return 'Code excerpt from ' + ex.file + ' (lines ' + ex.start + '-' + ex.end + ' of ' + ex.totalLines + (ex.total > 1 ? ', part ' + (ex.index + 1) + ' of ' + ex.total : '') + '):\n"""\n' + ex.text + '\n"""';
}
// Lịch sử học một thẻ phỏng vấn (app gửi kèm): số lần đã hỏi, điểm lần trước, chỗ còn thiếu lần trước
// và câu người học từng hỏi lại khi chưa hiểu. Dùng để câu hỏi mới kiểm lại đúng chỗ yếu và nhận xét bám vào đó.
function ivHistory(h) {
  if (!h || typeof h !== 'object') return null;
  const n = Math.max(0, Math.round(Number(h.n) || 0));
  const last = Math.max(0, Math.min(5, Math.round(Number(h.last) || 0)));
  const misses = arr(h.misses).filter(isStr).map(x => x.trim().slice(0, 240)).slice(0, 3);
  const hoiLai = arr(h.hoiLai).filter(isStr).map(x => x.trim().slice(0, 160)).slice(0, 3);
  if (!n && !misses.length && !hoiLai.length) return null;
  return { n, last, misses, hoiLai };
}
function historyForAsk(h) {
  const x = ivHistory(h);
  if (!x) return '';
  const gaps = x.misses.length || x.hoiLai.length;
  return '\nLearning history of THIS candidate on this card: practiced ' + x.n + ' time(s) before' + (x.last ? ', last score ' + x.last + '/5' : '') + '.' +
    (x.misses.length ? ' Gaps found last time: ' + JSON.stringify(x.misses) + '.' : '') +
    (x.hoiLai.length ? ' Questions they asked because they did not understand: ' + JSON.stringify(x.hoiLai) + '.' : '') +
    '\nUse this history: ' + (gaps
      ? 'ask ONE question that checks whether the FIRST gap above is fixed now, with NEW wording or a small concrete situation (not the same definition question as before, and do not reveal the answer inside the question).'
      : 'they answered well last time, so ask from a NEW angle that the questions asked before did not cover.') +
    ' Stay inside the card and the ladder step.';
}
function historyForReply(h, lang) {
  const x = ivHistory(h);
  if (!x || (!x.misses.length && !x.hoiLai.length)) return '';
  const vi = lang !== 'en';
  return '\nEarlier gaps of this candidate on this card: ' + JSON.stringify(x.misses.concat(x.hoiLai.map(q => 'asked again: ' + q))) + '.' +
    ' When you write the review: if an earlier gap is handled correctly now, say so explicitly in "good" (' + (vi ? 'e.g. "Lần trước bạn còn thiếu …, lần này bạn đã nói đúng."' : 'e.g. "Last time you missed …, this time you got it right."') + ').' +
    ' If the same gap shows up again, explain it in "missing" in a DIFFERENT way from last time (simpler words, not a textbook definition) and always fill "example" with an everyday analogy.';
}
// Q8–10: tài liệu gồm vài dòng thông tin, một bảng có tiêu đề cột, và ghi chú. Ghép thành "lines" (dòng bảng nối bằng " | ",
// dòng tiêu đề cột đứng đầu bảng) để các chỗ đang dùng lines vẫn chạy; "cols" giúp giao diện vẽ dòng đó thành tiêu đề bảng.
function q810Normalize(it) {
  if (!it || typeof it !== 'object') return null;
  const clean = x => String(x === undefined || x === null ? '' : x).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  const cols = arr(it.columns).map(clean).filter(Boolean);
  if (cols.length < 2 || cols.length > 5) return null;
  const rows = arr(it.rows).filter(r => Array.isArray(r)).map(r => r.map(clean));
  if (rows.length < 3 || rows.some(r => r.length !== cols.length || r.every(c => !c))) return null;
  const details = arr(it.details).filter(isStr).map(clean).slice(0, 4);
  const notes = arr(it.notes).filter(isStr).map(clean).slice(0, 3);
  return Object.assign({}, it, {
    details, notes, cols, rows,
    lines: details.concat([cols.join(' | ')], rows.map(r => r.join(' | ')), notes),
  });
}
// Tình huống gợi ý cho từng lượt soạn đề TOEIC (server/kho-de.js), để đề đa dạng thay vì xoay quanh vài chủ đề quen
function seedLine(seeds) { return seeds && seeds.length ? '\nBase the items on these situations, one situation per item (adapt freely; invent new names, places, dates and numbers): ' + JSON.stringify(seeds.slice(0, 8)) + '.' : ''; }
function avoidLine(avoid) { return avoid && avoid.length ? '\nAvoid these topics that were used recently: ' + JSON.stringify(avoid.slice(-40)) + '.' : ''; }

// Mức độ và thang hỏi 4 bậc cho Phỏng vấn kiểu mới (mục 3).
const INTERVIEW_LEVEL_GUIDE = {
  easy: 'Difficulty: EASY (gentle, confidence-building). Ask ONE very short question about ONE single idea only. Maximum 2 short sentences. Simple wording, no bundled sub-questions, no complex architectural trade-offs.',
  medium: 'Difficulty: MEDIUM. Focus on "why" and clear comparisons between approaches. Keep the question focused (2-3 sentences max).',
  hard: 'Difficulty: HARD. Focus on realistic production scenarios, edge cases, debugging, and engineering trade-offs.',
};
const INTERVIEW_STEP_GUIDE = {
  1: 'Ladder step 1/4 — DEFINITION: ask simply what the concept is or what problem it solves.',
  2: 'Ladder step 2/4 — WHY: ask why it works this way, or compare it briefly with an alternative.',
  3: 'Ladder step 3/4 — EXAMPLE: ask for a concrete example or how to apply it in code.',
  4: 'Ladder step 4/4 — SCENARIO & TRADE-OFF: ask how to handle a realistic scenario, pitfall, or trade-off.',
};
function normLevel(level) {
  return level === 'medium' || level === 'hard' ? level : 'easy';
}
// Quy tắc viết lời giải thích cho người học (người dùng báo: "càng giải thích càng không hiểu").
// Dùng chung cho nhận xét sau mỗi câu phỏng vấn và phần Bàn luận thêm.
function explainRules(lang, level) {
  const vi = lang !== 'en';
  return `EXPLANATION STYLE (the learner told us earlier explanations were confusing; follow strictly):
- Write for a Vietnamese final-year student in plain everyday ${vi ? 'Vietnamese' : 'English'}: short sentences, ONE idea per sentence, no academic tone.
- Start from what the learner actually said: name their exact idea (right or wrong) in their own words, then correct it directly (e.g. ${vi ? '"Bạn nghĩ X, thật ra là Y"' : '"You said X; actually Y"'}).
- The first time an English technical term appears, add a short ${vi ? 'Vietnamese ' : ''}gloss in parentheses, e.g. ${vi ? '"interceptor (đoạn code tự chạy chen vào mọi request)"' : '"interceptor (code that runs on every request)"'}.
- Explain only what this question needs. Do NOT introduce new concepts, edge cases or advanced tricks${normLevel(level) === 'easy' ? ' (EASY level: absolutely no advanced details)' : ''}.
- Markdown only: **bold** for the one key idea; \`backticks\` ONLY for real code identifiers (function, variable, class names); ordinary technical terms (token, interceptor, header, ViewModel...) stay as plain words. Any code goes in a fenced code block (\`\`\`kotlin / \`\`\`ts / \`\`\`cpp), never inside a sentence, at most 12 lines with short ${vi ? 'Vietnamese ' : ''}comments.`;
}
// Ngôn ngữ cho ví dụ code theo track của thẻ (OOP chỉ C++).
function codeLangFor(card) {
  const tr = card && card.track;
  const id = String((card && card.id) || '');
  if (/^(jd-linux|cpp-tools)-/.test(id)) return 'bash';
  if (/^jd-c-/.test(id)) return 'c';
  if (tr === 'oop' || tr === 'dsa' || tr === 'cpp') return 'cpp';
  if (tr === 'kotlin' || tr === 'android') return 'kotlin';
  return 'ts';
}
// Câu mẫu tiếng Anh để người học nói lại khi phỏng vấn: từ vựng B1–B2, câu ngắn (người học 6/12/2026:
// "chỉ dành cho người có từ vựng B1 B2 thui, câu trả lời ngắn gọn, dễ hiểu").
const EASY_EN = 'simple B1-B2 English that is easy to say aloud: common everyday words, short sentences (about 15 words or fewer), active voice, no idioms or rare words; keep the standard technical terms (pointer, vector, mutex, hash map, SIP...) and explain a rare one in a few plain words';
// Chữa từng lỗi thật chi tiết (người học ôn gấp cho phỏng vấn Endava, 3/12/2026: "giải thích chi tiết các lỗi tui sai").
// Phần giải thích luôn bằng tiếng Việt, kèm câu nói đúng bằng tiếng Anh.
const MISTAKES_SPEC = (codeLang, vi = true) => `"mistakes": 0-4 items, most important first, ONE per real misunderstanding, vague point or missing key idea in what was ASKED (never for extra or advanced points; [] when the answer is fully correct). Each item:
  {"said": the exact phrase from the candidate's answer that is wrong or vague, copied word for word (max 15 words); "" when the idea is simply missing,
   "kind": "wrong" | "missing" | "vague",
   "why_vi": 2-4 short ${vi ? 'Vietnamese' : 'plain English'} sentences explaining WHY: name the real rule or mechanism behind it and what would actually happen (the bug, crash, wrong result, or the interviewer's doubt) if someone believed the candidate's version,
   "fix_vi": 1-2 ${vi ? 'Vietnamese sentences with the correct idea in plain words (gloss English terms the first time)' : 'plain English sentences with the correct idea'},
   "fix_en": ONE sentence the candidate could say instead in the interview, in ${EASY_EN},
   "example": "" or ONE tiny illustration that makes the difference obvious: an everyday analogy (1-2 sentences) OR a fenced \`\`\`${codeLang} block of at most 8 lines with short comments}`;
// Câu trả lời mẫu bằng tiếng Việt phải đầy đủ như bản tiếng Anh (người học: "đang tập trung vô tiếng Anh mà bỏ bê tiếng Việt").
const VI_ANSWER_RULE = 'the SAME answer in natural spoken Vietnamese: same ideas, same order, same level of detail and similar length as the English one (never shorten or summarize it); keep standard English technical terms (pointer, reference, nullptr, SIP, socket...) and add a short Vietnamese gloss the first time';
const REVIEW_SPEC = (vi, codeLang) => `When "action" is "done", "review" MUST be an object:
{"score": integer 1-5,
 "good": ONE short sentence naming what the candidate got right (use their idea), or ${vi ? '"Chưa có ý đúng."' : '"Nothing correct yet."'},
 "missing": 2-4 short sentences: first restate the candidate's wrong or missing idea in their own words, then give the correct idea in plain language (${vi ? '"Không có thiếu sót lớn."' : '"No major gaps."'} if complete),
 ${MISTAKES_SPEC(codeLang, vi)},
 "example": ONE everyday-life analogy or tiny concrete scenario that makes the correct idea obvious (1-2 sentences). Almost always include it (it is what helps this learner most); use "" only when the answer was already fully correct,
 "model_answer": what the candidate should SAY in the interview, in the interview language: 2-4 short sentences, keep their correct ideas, match the difficulty level, no extra advanced details${vi ? '' : '; write it in ' + EASY_EN},
 "model_answer_alt": the same model answer in ${vi ? 'natural spoken English (same ideas, same length), written in ' + EASY_EN : VI_ANSWER_RULE},
 "code": "" unless a tiny snippet really helps understanding; then ONE fenced \`\`\`${codeLang} block of at most 10 lines with short comments}`;
function cleanMistakes(list) {
  const str = (v, n) => (isStr(v) ? v.trim().slice(0, n) : '');
  return arr(list).filter(m => m && typeof m === 'object' && (isStr(m.why_vi) || isStr(m.fix_vi)))
    .slice(0, 4)
    .map(m => ({
      said: str(m.said, 200),
      kind: ['wrong', 'missing', 'vague'].includes(m.kind) ? m.kind : (isStr(m.said) ? 'wrong' : 'missing'),
      why_vi: str(m.why_vi, 900),
      fix_vi: str(m.fix_vi, 500),
      fix_en: str(m.fix_en, 400),
      example: str(m.example, 900),
    }));
}
// Chấm từng ý chính của thẻ (4/12/2026, người học: "chữa đáp án hời hợt, chưa chấm đúng để tui học hỏi ý").
const IDEA_STATUS = ['ok', 'partial', 'missing', 'wrong', 'extra'];
function cleanIdeas(list) {
  const str = (v, n) => (isStr(v) ? v.trim().slice(0, n) : '');
  return arr(list).filter(x => x && typeof x === 'object' && isStr(x.point) && isStr(x.explain_vi))
    .slice(0, 8)
    .map(x => ({
      point: str(x.point, 200),
      status: IDEA_STATUS.includes(x.status) ? x.status : (isStr(x.said) ? 'partial' : 'missing'),
      said: str(x.said, 300),
      explain_vi: str(x.explain_vi, 1400),
      say_en: str(x.say_en, 400),
    }));
}
// Điểm phải khớp bảng từng ý: còn ý chưa đạt thì không được 5; quá nửa số ý chưa có hoặc sai thì tối đa 3.
function capScoreByIdeas(score, ideas) {
  const asked = ideas.filter(x => x.status !== 'extra');   // ý câu hỏi không hỏi thì không tính
  if (!asked.length) return score;
  const bad = asked.filter(x => x.status === 'missing' || x.status === 'wrong').length;
  const notOk = asked.filter(x => x.status !== 'ok').length;
  let cap = 5;
  if (notOk > 0) cap = 4;
  if (bad * 2 > asked.length) cap = 3;
  return Math.min(score, cap);
}
function normStep(step, level) {
  const n = Math.round(Number(step));
  if (n >= 1 && n <= 4) return n;
  return level === 'hard' ? 3 : level === 'medium' ? 2 : 1;
}
// Track OOP chỉ hỏi, chấm và bàn luận theo C++ (không đưa Kotlin/Java/TypeScript/React vào).
function isOopTrack(card) {
  return !!(card && card.track === 'oop');
}
// Track cpp: kiến thức C++ để phỏng vấn C++ Software Developer Intern (Endava, TP.HCM), chỉ C++.
function isCppTrack(card) {
  return !!(card && card.track === 'cpp');
}
// Vai phỏng vấn kiểu C++ (track oop hoặc cpp) thay cho vai mobile.
function isCppRole(card) {
  return isOopTrack(card) || isCppTrack(card);
}
const CPP_ENDAVA_ROLE = 'a C++ Software Developer Intern role at Endava (Ho Chi Minh City), CSCF team (IMS telecom core: SIP, Diameter)';
// Thẻ theo JD Endava (id jd-*): hành vi, C, Linux, mạng, SIP, IMS, Diameter. Cùng track cpp nhưng không bó "chỉ C++".
const JD_AREAS = {
  'jd-hr-': 'introduction, motivation (why Endava, why telecom/C++) and behavioral questions',
  'jd-ps-': 'problem solving and production debugging scenarios at intern level (approaching an unseen coding problem step by step, investigating crashes/core dumps, memory growth/leaks, slowdowns, intermittent/race bugs)',
  'jd-c-': 'the C language for a C++ developer (C strings, malloc/free, structs, bit operations, parsing)',
  'jd-linux-': 'everyday Linux and Git commands (plus awk/sed, chown and basic Docker). This is a COMMAND question: the candidate should name the concrete commands and options that do the job; accept any equivalent command that works (e.g. pgrep instead of ps aux | grep)',
  'jd-net-': 'basic networking theory only (OSI/TCP-IP layers, TCP vs UDP, 3-way handshake, flow vs congestion control, SCTP, socket call flow, DNS, HTTP/HTTPS, tcpdump/Wireshark); the JD lists it as a plus, so expect a short, simple explanation',
  'jd-sip-': 'basic SIP theory only (RFC 3261: what SIP is, main methods, response classes, a basic call); the JD lists it as a plus, so expect a short, simple explanation',
  'jd-ims-': 'basic IMS theory only (what IMS is, the P-/I-/S-CSCF roles, the HSS); the JD lists it as a plus, so expect a short, simple explanation',
  'jd-dia-': 'basic Diameter theory only (RFC 6733: what it is, AVPs, Result-Code, its use on Cx in IMS); the JD lists it as a plus, so expect a short, simple explanation',
};
// Thẻ C++ hỏi lệnh (g++, Make/CMake, GDB, Valgrind/ASan) và thẻ thuật toán (người học: "debug phải hỏi câu lệnh", "DSA phải nói thuật toán").
function cppFocusRule(card) {
  const id = String((card && card.id) || '');
  if (/^cpp-tools-/.test(id)) return '\nFOCUS: a COMMAND question about building and debugging C++ on Linux (g++, Make/CMake, GDB, core dumps, Valgrind/AddressSanitizer). The candidate should name the concrete commands and options or concepts asked; accept equivalent commands that work. Do not expect unrelated tools that the question does not ask for.';
  if (/^cpp-algo-/.test(id)) return '\nFOCUS: an ALGORITHM question at intern level (LeetCode easy). The candidate should explain the idea step by step, give the time and space complexity, and name the C++ container or STL algorithm they would use. Accept any correct approach with correct complexity; a different valid approach is not a mistake.';
  return '';
}
function isJdCard(card) { return /^jd-/.test(String((card && card.id) || '')); }
function isHrCard(card) { return /^jd-hr-/.test(String((card && card.id) || '')); }
function jdScopeRule(card) {
  const id = String((card && card.id) || '');
  const key = Object.keys(JD_AREAS).find(p => id.startsWith(p));
  const area = key ? JD_AREAS[key] : 'the Endava JD topics';
  if (isHrCard(card)) {
    return 'SCOPE: behavioral / HR question for the Endava CSCF C++ intern role (' + area + '). Judge clarity, specific examples (STAR for stories), relevance to Endava and telecom C++ work, honesty and English communication. NEVER invent experiences, companies, numbers or projects: model answers use only what the candidate said plus the reference card, and write [your detail] where a personal detail is needed.';
  }
  return 'SCOPE: JD topic for the Endava CSCF C++ intern role: ' + area + '. Stay within it at intern level. Code examples only in C/C++' + (/^jd-linux-/.test(id) ? ' or bash' : '') + '. Facts about SIP, Diameter and IMS must follow the RFCs and 3GPP specs; if you are not sure about a detail, leave it out instead of guessing.';
}
const CPP_ONLY_RULE = 'STRICT SCOPE (C++ ONLY): Discuss, question, and grade strictly in C++ (C++17/20). Do NOT mention, compare with, or give examples in other languages (Kotlin, Java, TypeScript, JavaScript, C#, Python, React).';
function oopCppRule(card) {
  if (isJdCard(card)) return '\n' + jdScopeRule(card);
  if (isCppTrack(card)) return '\n' + CPP_ONLY_RULE + cppFocusRule(card);
  return isOopTrack(card)
    ? '\nSTRICT SCOPE (OOP in C++ ONLY): Discuss, question, and grade OOP strictly in C++ (C++17/20). Do NOT mention, compare with, or give examples in Kotlin, Java, TypeScript, JavaScript, C#, Python, or React.'
    : '';
}
// Chấm phỏng vấn theo mức hiểu. Người dùng báo: "chấm gò bó quá, không chấm theo ý hiểu của tui".
// Lý do cũ: không có thang điểm, thẻ được gọi là "reference truth" nên AI trừ điểm vì thiếu ý mà câu hỏi không hỏi.
function interviewGrading(ref) {
  return `GRADING RULES (grade understanding, not wording; the learner told us grading felt rigid):
- Grade ONLY what was actually asked in this exchange (this question and its follow-ups), not everything in the ${ref}. Points the questions did not ask about are never deductions; mentioning them is a bonus.
- Judge the idea, not the words: accept the learner's own words, Vietnamese/English mixing, everyday analogies, informal or imprecise terms, typos and speech-to-text errors. Never require a textbook definition or exact terminology. If the substance is right, it is right.
- Read charitably: if an answer can reasonably be understood as correct, treat it as correct. If it is ambiguous and follow-ups are left, ask ONE clarifying follow-up instead of marking it wrong.
- Use the whole exchange: if the learner corrected or completed their idea later, grade their best final understanding, not the first attempt.
- A short answer that is correct for what was asked deserves 5, especially at EASY level.
- Score scale: 5 = correct core idea for what was asked (informal wording is fine); 4 = correct with one small gap or imprecision; 3 = right direction but an important part of what was asked is missing or vague; 2 = mostly wrong or very vague, with only a small correct piece; 1 = wrong, off-topic, or "I don't know".
- "missing" lists only real misunderstandings or gaps in what was asked; never list extra or advanced points as missing.
- The ${ref} is a reference for checking facts, not a checklist the answer must cover.`;
}
// Mô tả mức điểm theo hướng dẫn chấm ETS (diễn giải ngắn) để AI chấm sát chuẩn: không gắt quá, không dễ quá
const FAIR_RATING = 'Be an accurate, fair rater: grade what the learner communicates, not native-like perfection. Do not deduct twice for the same mistake. Accept natural paraphrases and synonyms. When torn between two adjacent levels and the meaning is clear, choose the higher one; when meaning is unclear, choose the lower one.';
const ETS_LEVELS = {
  w_q15: 'Score levels for each sentence: 3 = one sentence, no grammatical errors, both key words used appropriately (forms may change), consistent with the picture; 2 = grammatical errors that do NOT obscure meaning, or a key word in the wrong form, still uses both words and is consistent with the picture; 1 = errors that interfere with meaning, OR one or both key words missing, OR not consistent with the picture; 0 = blank, not English, or unrelated.',
  w_email: 'Score levels: 4 = every required task done effectively, clear organization, appropriate tone and register, only minor errors; 3 = tasks addressed but one is incomplete or unclear, or noticeable errors that rarely obscure meaning; 2 = only one task addressed well or several incomplete, weak connections, errors that sometimes obscure meaning; 1 = little relevant content, hard to understand; 0 = blank or unrelated.',
  w_essay: 'Score levels: 5 = well developed opinion with clear reasons and specific examples, well organized, varied sentences and vocabulary, only minor errors; 4 = generally well developed but some points less supported or explained, occasional errors that do not obscure meaning; 3 = somewhat developed, connections sometimes unclear, limited range, errors that occasionally obscure meaning; 2 = limited development, few or unsuitable examples, frequent errors; 1 = seriously underdeveloped or largely off-topic; 0 = blank or unrelated.',
  s3: 'Score levels for each part: 3 = fully addresses the task, highly intelligible, appropriate vocabulary and grammar, only minor lapses; 2 = addresses the task but with limits (some unclear parts, limited vocabulary or grammar, or partly incomplete/inaccurate), meaning mostly understandable; 1 = very limited, mostly unclear, or largely off-task/inaccurate; 0 = no response or unrelated.',
  s_q12: 'Score levels: 3 = highly intelligible, only minor lapses in pronunciation, stress or pacing; 2 = generally intelligible with some lapses; 1 = often hard to understand; 0 = no response.',
  s_q11: 'Score levels: 5 = clear opinion with well-supported reasons and examples, highly intelligible, sustained, only minor errors; 4 = clear opinion, generally well supported, some lapses that do not obscure meaning; 3 = opinion with limited support, intelligible but with noticeable problems; 2 = limited support, intelligibility problems; 1 = very limited or barely relevant; 0 = no response.',
};
// Chấm Speaking có nghe giọng (server chép bản ghi vào thư mục của agy, xem nghe-gemini.js: ganBanGhi)
const AUDIO_HEAD = 'Open and listen ONLY to the audio files named below. Do not read or write any other file, do not run commands, do not browse the web. Reply with ONLY valid JSON (no markdown fences, no extra text).';
const NGHE_GIONG = 'You can HEAR the learner: each part below names its audio file. Open and listen to every audio file completely before rating. Judge pronunciation, intonation, stress and fluency ONLY from what you hear. The transcript was made by a machine listening to the same recording and only helps you locate words; when your ears and the transcript disagree, trust your ears.';
const ETS_READ_AUDIO = 'ETS rates reading aloud on TWO separate 0-3 scales. Pronunciation: 3 = highly intelligible, only minor lapses or a slight accent; 2 = generally intelligible with some lapses (some sounds or word endings unclear, some words mispronounced); 1 = often hard to understand; 0 = no response. Intonation and stress: 3 = appropriate word stress, stress on content words, pauses at thought groups and punctuation, natural rise and fall (lists, questions, sentence ends); 2 = generally appropriate with some lapses (flat or choppy in places, some misplaced stress or pauses); 1 = often inappropriate (mostly flat, word by word, wrong stress) and hard to follow; 0 = no response.';
const READ_AUDIO_RATE = 'Listen while following the original text: note skipped, added, repeated or wrong words, mispronounced sounds and word endings (-s, -ed), wrong word stress, missing pauses at commas and periods, flat or wrong intonation in lists and questions, and the pace. Do not penalize punctuation or numbers read in a natural way.';
const DELIVERY_RULE = 'Delivery is part of every TOEIC Speaking score: listen for pronunciation, intonation and stress, and fluency (pace, long pauses, fillers, self-corrections) and let them affect the score together with grammar, vocabulary, cohesion and content, as ETS does. Correct words alone are not enough: if the delivery makes the answer hard to follow, it cannot get the top score; a slight accent that does not hurt understanding is fine.';
const DELIVERY_TYPES = ['pronunciation', 'intonation', 'stress', 'fluency'];
const safeAudioFile = x => (/^cham-[a-f0-9]{6,32}-\d{1,2}\.webm$/.test(String(x || '')) ? x : null);
// Code do AI viết sẽ được biên dịch và chạy trên máy: chặn mọi thứ đụng tới file, mạng, tiến trình, hệ thống
const KOTLIN_UNSAFE = /\b(java\.io|java\.nio|java\.net|kotlin\.io\.path|ProcessBuilder|Runtime\s*\.|System\s*\.\s*(exit|getenv|setProperty|load)|File\s*\(|Paths?\s*\.|URL\s*\(|Socket|Thread\s*\(|ClassLoader|reflect|deleteRecursively|writeText|readText|appendText|exec\s*\()/;
function kotlinUnsafe(code) { return KOTLIN_UNSAFE.test(String(code || '')); }
const CPP_ALGO_UNSAFE = /(?:<\s*(?:fstream|filesystem|thread|sys\/[^>\s]+|windows\.h|winsock[^>\s]*|unistd\.h)\s*>|\b(?:system|popen|fopen|freopen|getenv|exit|_exit|abort|asm)\s*\(|(?<![:.\w])(?:remove|rename)\s*\(|__asm|\b(?:ifstream|ofstream|filesystem)\b)/;
function cppAlgoUnsafe(code) { return CPP_ALGO_UNSAFE.test(String(code || '')); }
function cardRefObj(card, includeSummary) {
  const o = { concept: card.concept };
  if (includeSummary) o.summary = card.summary;
  o.key_points = card.key_points;
  o.pitfalls = card.pitfalls;
  if (card.applies_to) o.applies_to = card.applies_to;
  return o;
}
function validateInterviewReply(out, input) {
  need(out && isStr(out.feedback) && (out.action === 'followup' || out.action === 'done'), 'Sai định dạng lượt trả lời');
  const lvl = normLevel(input && input.level);
  const curStep = normStep(input && input.step, lvl);
  const cap = isInt(Number(input && input.maxStep), 1, 4) ? Number(input.maxStep) : (lvl === 'easy' ? 3 : 4);
  const hasLeft = input && input.followupsLeft !== undefined && input.followupsLeft !== null;
  const canFollow = (!hasLeft || Number(input.followupsLeft) > 0) && !(lvl === 'easy' && curStep >= cap);
  if (!canFollow) {
    need(out.action === 'done', 'Đã hết lượt hỏi vặn hoặc đạt bậc tối đa, phải trả action="done" kèm review');
  }
  if (out.action === 'followup') {
    need(isStr(out.followup), 'Thiếu câu hỏi vặn');
    return { feedback: out.feedback.trim(), action: 'followup', followup: out.followup.trim(), review: null };
  }
  const rv = out.review;
  need(rv && typeof rv === 'object', 'Thiếu thẻ nhận xét review khi kết thúc câu');
  need(isStr(rv.good) && isStr(rv.missing) && isStr(rv.model_answer), 'Thẻ nhận xét phải đủ good, missing và model_answer');
  let sc = Math.round(Number(rv.score));
  // Tự mâu thuẫn: nói không có thiếu sót lớn mà chấm dưới 4 → tin phần nhận xét, nâng lên 4
  if (isInt(sc, 1, 3) && /không có thiếu sót lớn|no major gaps/i.test(rv.missing)) sc = 4;
  return {
    feedback: out.feedback.trim(),
    action: 'done',
    followup: '',
    review: {
      score: isInt(sc, 1, 5) ? sc : 3,
      good: rv.good.trim(),
      missing: rv.missing.trim(),
      example: isStr(rv.example) ? rv.example.trim() : '',
      // rewrite: bản cũ (trước 28/11) có "câu viết lại"; bản mới gộp vào model_answer
      rewrite: isStr(rv.rewrite) ? rv.rewrite.trim() : '',
      model_answer: rv.model_answer.trim(),
      model_answer_alt: isStr(rv.model_answer_alt) ? rv.model_answer_alt.trim() : '',
      mistakes: cleanMistakes(rv.mistakes),
      code: isStr(rv.code) ? rv.code.trim() : '',
    },
  };
}

// Học từ mới (mục 4): dùng chung cho kho soạn sẵn new_word_cards và task chạy ngay word_learn (lô 5 từ).
function wordLearnPrompt({ words: wordList, etymology }) {
  const list = (Array.isArray(wordList) ? wordList : []).slice(0, 5).map(w => {
    const o = { id: w.id, word: w.word };
    if (w.pos) o.pos = w.pos;
    if (w.meaning) o.meaning_hint = w.meaning;
    if (w.album) o.album = w.album;
    if (w.context) o.context = String(w.context).slice(0, 200);
    if (w.kind) o.kind = w.kind;
    if (w.pattern) o.pattern = w.pattern;
    if (w.vn_equivalent) o.vn_equivalent = w.vn_equivalent;
    if (w.register) o.register = w.register;
    if (w.literal_vi) o.literal_vi = w.literal_vi;
    return o;
  });
  const hasIdiom = list.some(o => o.kind === 'idiom');
  const hasTech = list.some(o => o.kind === 'tech');
  const hasPhrase = list.some(o => o.kind !== 'idiom' && o.kind !== 'tech' && (o.kind === 'phrase' || String(o.word || '').trim().indexOf(' ') > 0));
  const phraseBlock = hasPhrase ? `
Some items are MULTI-WORD PHRASES (they have "kind":"phrase" or contain a space; "pattern" shows the full form, e.g. "account for sth"). For each phrase:
- "pos": "phrase"; "ipa"/"phonetic_vi" cover the whole phrase.
- "meaning_vi": the meaning of the whole phrase, not word by word.
- "explain_vi": say what it combines with (sb / sth / doing sth / a clause), its register (trang trọng / trung tính / thân mật) and whether it suits a TOEIC Writing essay, an email or Speaking; give the commonest mistake Vietnamese learners make with it if there is one.
- "mnemonic_vi": tie memory to the literal image of its parts or to its function (e.g. "rào đón ý kiến"); do NOT invent Latin roots. "etymology_vi" may be "" and "word_family" may be [].
- "collocations": 2-3 frequent combinations or near-synonymous phrases (with Vietnamese meanings), e.g. for "account for": "account for 30% of", "explain".
- "guess_sentence", "examples", "check_fill": use the phrase naturally (fill the blank with the whole phrase or its key words); options must be phrases of the same kind.
` : '';
  const idiomBlock = hasIdiom ? `
Some items are ENGLISH IDIOMS (they have "kind":"idiom"; optional "vn_equivalent" is the Vietnamese idiom equivalent, "register" is "than-mat" | "trung-tinh" | "trang-trong"). For each idiom:
- "pos": "phrase"; "ipa"/"phonetic_vi" cover the whole idiom.
- "meaning_vi": the figurative meaning (nghĩa bóng) of the idiom, matching "meaning_hint" when provided.
- "explain_vi": clearly explain how the literal image (nghĩa đen) leads to the figurative meaning (nghĩa bóng), state its register clearly (thân mật / trung tính / trang trọng) and whether it fits Speaking, workplace email, or should be avoided in formal TOEIC Writing essays.
- "mnemonic_vi": build a vivid visual memory image linking the literal picture to the figurative meaning, and tie it to "vn_equivalent" (thành ngữ Việt tương đương) when provided; do NOT invent Latin roots. "etymology_vi" may be "" and "word_family" may be [].
- "collocations": 2-3 natural patterns, common variations, or near-synonymous expressions (with Vietnamese meanings) showing how the idiom is used in context.
- "guess_sentence", "examples", "check_fill": realistic workplace or everyday life situations using the idiom naturally; in "check_fill", replace the idiom (or its key figurative word) with "____" and make all 4 options idioms/phrases of the same kind.
` : '';
  const techBlock = hasTech ? `
Some items are TECHNICAL TERMS for a software engineering job interview held fully in English (they have "kind":"tech"; "meaning_hint" is the checked technical meaning and "context" is an interview-style example). The learner is a Vietnamese final-year student applying for C++ / software engineer intern roles: C++, OOP, STL, DSA, Linux, Git, networking, basic telecom (SIP, IMS, Diameter), web and AI projects. For each tech item:
- "meaning_vi": keep the TECHNICAL sense given in "meaning_hint" (shorten it if needed); never switch to an everyday sense (e.g. "stack" = ngăn xếp, not a pile of things).
- If the term names a symbol or an operator, show the symbol in "meaning_vi" and "explain_vi" (e.g. "dấu ngoặc nhọn { }").
- Abbreviations (TCP, SIP, API): "ipa" spells the letters; "meaning_vi" gives the full name and the main idea.
- "explain_vi": how the term is used when answering a technical interview question, plus a quick distinction from a commonly confused term when there is one.
- "guess_sentence", "examples", "check_fill": sentences an interviewer or a candidate would really say in a technical interview or when describing a software project, NOT TOEIC/IELTS topics. Keep facts correct and at intern level; never invent details about the learner's own projects. In "examples", the Vietnamese translation keeps technical terms the way Vietnamese developers say them. "check_fill" options are terms from the same technical area.
- "collocations": 2-3 technical collocations (e.g. "dereference a pointer", "throw an exception").
- "mnemonic_vi": tie memory to the pronunciation or to what the term does; do NOT invent Latin roots. "etymology_vi" may be "" (only give real, obvious parts such as "poly- (nhiều) + morph (hình dạng)"); "word_family" may be [].
` : '';
  const hasEty = Array.isArray(etymology) && etymology.length > 0;
  const etyBlock = hasEty
    ? '\nWord-root hints from the learner\'s Etymology Notebook (ONLY use a hint when it genuinely matches the target word\'s real etymology; ignore coincidental spelling overlap):\n' +
      JSON.stringify(etymology.slice(0, 8).map(e => ({
        target: e.target,
        root: e.root,
        breakdown: e.breakdown,
        sample: e.sampleWord,
        logic: e.logic,
      })))
    : '';
  return `${HEAD}
You are an engaging English vocabulary coach for a Vietnamese learner preparing for TOEIC & IELTS.
Create a rich, memory-boosting learning card for EACH English word below (copy each exact "id" into "wordId").
Words: ${JSON.stringify(list)}${etyBlock}${phraseBlock}${idiomBlock}${techBlock}
Requirements for EACH word:
- "wordId": exact "id" from the list above.
- "word": the English word.
- "ipa": American IPA between slashes (e.g. "/rɪˈteɪn/").
- "phonetic_vi": easy-to-read Latin-script pronunciation guide for a Vietnamese learner, separating syllables with hyphens and UPPERCASING the primary stressed syllable (e.g. "ri-TÊN", "pơ-sơ-VÍA-rơns").
- "pos": one of "noun","verb","adj","adv","phrase","prep".
- "meaning_vi": concise, accurate Vietnamese meaning (max 12 words).
- "definition_en": one short, clear English definition (max 18 words).
- "explain_vi": 1-2 plain, friendly Vietnamese sentences explaining how the word is actually used (in the topic named by its "album" when given, e.g. health, travel, environment; otherwise everyday/workplace/TOEIC/IELTS contexts) and any quick distinction from commonly confused words.
- "guess_sentence": one natural context sentence (10-22 words) containing the target word so the learner can guess its meaning from context; set it in the word's album topic when given, in a style that could appear in TOEIC or IELTS.
- "distractors_vi": array of 3 unique, plausible WRONG Vietnamese meanings (same part of speech/register, clearly different from "meaning_vi"). Each distractor must look like "meaning_vi": the same number of comma-separated senses and roughly the same length (within about 30% of its characters), so the correct answer is never the longest or most detailed option.
- "mnemonic_vi": 1-2 vivid, easy-to-remember Vietnamese sentences. PRIORITIZE tying memory to the Latin-script pronunciation ("phonetic_vi") and real Latin/Greek word roots (prefix + root + suffix)${hasEty ? ' — incorporate the matching Etymology Notebook root when genuinely applicable' : ''}. Make the sound/root link intuitive and sticky.
- "etymology_vi": concise Vietnamese breakdown of real Latin/Greek roots/prefixes/suffixes (plus 1-2 familiar sibling words sharing that root if helpful; e.g. "re- (lại) + tain < Latin tenere (giữ) → giữ lại; cùng gốc: contain, maintain"). Never fabricate fake Latin roots; if Germanic/compound, briefly note the real parts or return "".
- "word_family": array of 1-4 related word forms [{"pos":"noun|verb|adj|adv","word":string,"meaning_vi":short Vietnamese meaning}].
- "collocations": array of 2-3 useful collocations [{"en":string,"vi":short Vietnamese meaning}].
- "examples": array of 2 realistic IELTS/TOEIC example sentences [{"en":string,"vi":Vietnamese translation}] (different from "guess_sentence").
- "synonyms": array of 1-3 English synonyms (strings; may be [] if none).
- "antonyms": array of 0-3 English antonyms (strings).
- "check_fill": {"sentence": a NEW natural IELTS/TOEIC sentence (different from "guess_sentence") with the target word (in the right grammatical form) replaced by "____" exactly once, "options": [4 unique English strings: correct form + 3 plausible distractors of same POS], "answer": integer 0-3, "explain_vi": 1 short Vietnamese sentence}.
Return a JSON array of objects matching this schema (one per word).`;
}

function validateWordLearn(out, input) {
  const inputWords = Array.isArray(input && input.words) ? input.words : [];
  const byId = new Map(inputWords.map(w => [w.id, w]));
  const byWord = new Map(inputWords.map(w => [String(w.word || '').trim().toLowerCase(), w]));
  const seen = new Set();
  const items = [];

  arr(out).forEach(it => {
    if (!it || typeof it !== 'object') return;
    const matched = (isStr(it.wordId) && byId.get(it.wordId.trim())) ||
      (isStr(it.word) && byWord.get(it.word.trim().toLowerCase())) ||
      null;
    if (inputWords.length && !matched) return;
    const wordId = matched ? matched.id : (isStr(it.wordId) ? it.wordId.trim() : '');
    if (inputWords.length && !wordId) return;
    if (wordId && seen.has(wordId)) return;

    const word = isStr(it.word) ? it.word.trim() : (matched ? matched.word : '');
    const meaning_vi = isStr(it.meaning_vi) ? it.meaning_vi.trim() : '';
    const definition_en = isStr(it.definition_en) ? it.definition_en.trim() : '';
    const guess_sentence = isStr(it.guess_sentence) ? it.guess_sentence.trim() : '';
    const mnemonic_vi = isStr(it.mnemonic_vi) ? it.mnemonic_vi.trim() : '';
    if (!word || !meaning_vi || !definition_en || !guess_sentence || !mnemonic_vi) return;

    let rawDist = arr(it.distractors_vi).filter(isStr);
    if (rawDist.length < 3 && Array.isArray(it.guess_options)) {
      rawDist = it.guess_options.filter(isStr);
    }
    const distSeen = new Set([meaning_vi.toLowerCase()]);
    const distractors_vi = [];
    rawDist.forEach(d => {
      const s = d.trim();
      if (!s || distSeen.has(s.toLowerCase()) || distractors_vi.length >= 3) return;
      distSeen.add(s.toLowerCase());
      distractors_vi.push(s);
    });
    if (distractors_vi.length < 3) return;

    const cf = it.check_fill;
    if (!cf || typeof cf !== 'object' || !isStr(cf.sentence) || !cf.sentence.includes('____') ||
      !Array.isArray(cf.options) || cf.options.length !== 4 || !cf.options.every(isStr) ||
      new Set(cf.options.map(x => x.trim().toLowerCase())).size !== 4 ||
      !isInt(cf.answer, 0, 3) || !isStr(cf.explain_vi)) return;

    const collocations = arr(it.collocations)
      .filter(c => c && isStr(c.en))
      .slice(0, 4)
      .map(c => ({ en: c.en.trim(), vi: isStr(c.vi) ? c.vi.trim() : '' }));
    const examples = arr(it.examples)
      .filter(e => e && isStr(e.en))
      .slice(0, 3)
      .map(e => ({ en: e.en.trim(), vi: isStr(e.vi) ? e.vi.trim() : '' }));
    if (!collocations.length || !examples.length) return;

    const word_family = arr(it.word_family)
      .filter(f => f && isStr(f.word))
      .slice(0, 4)
      .map(f => ({
        pos: isStr(f.pos) ? f.pos.trim() : '',
        word: f.word.trim(),
        meaning_vi: isStr(f.meaning_vi) ? f.meaning_vi.trim() : '',
      }));
    const synonyms = arr(it.synonyms).filter(isStr).map(s => s.trim()).slice(0, 4);
    const antonyms = arr(it.antonyms).filter(isStr).map(s => s.trim()).slice(0, 4);

    if (wordId) seen.add(wordId);
    items.push({
      wordId,
      word,
      ipa: isStr(it.ipa) ? it.ipa.trim() : '',
      phonetic_vi: isStr(it.phonetic_vi) ? it.phonetic_vi.trim() : '',
      pos: isStr(it.pos) ? it.pos.trim() : '',
      meaning_vi,
      definition_en,
      explain_vi: isStr(it.explain_vi) ? it.explain_vi.trim() : '',
      guess_sentence,
      distractors_vi,
      mnemonic_vi,
      etymology_vi: isStr(it.etymology_vi) ? it.etymology_vi.trim() : '',
      word_family,
      collocations,
      examples,
      synonyms,
      antonyms,
      check_fill: {
        sentence: cf.sentence.trim(),
        options: cf.options.map(x => x.trim()),
        answer: cf.answer,
        explain_vi: cf.explain_vi.trim(),
      },
    });
  });

  need(items.length, 'Không có thẻ học từ mới hợp lệ');
  return items;
}

// Giải thích & hướng dẫn cách nhớ từ vựng khi ôn tập (ưu tiên phiên âm chữ Latin & gốc từ Latin).
function formatEtyHints(etymology) {
  if (!Array.isArray(etymology) || !etymology.length) return '';
  return '\nWord-root hints from the learner\'s Etymology Notebook (ONLY use when genuinely matching the word\'s real etymology):\n' +
    JSON.stringify(etymology.slice(0, 8).map(e => ({
      target: e.target,
      root: e.root,
      breakdown: e.breakdown,
      sample: e.sampleWord,
      logic: e.logic,
    })));
}

function sanitizeWordExplainItem(it, fallback) {
  const fb = fallback || {};
  const word = isStr(it && it.word) ? it.word.trim() : (isStr(fb.word) ? fb.word.trim() : '');
  const explain_vi = isStr(it && it.explain_vi) ? it.explain_vi.trim() : '';
  const mnemonic_vi = isStr(it && it.mnemonic_vi) ? it.mnemonic_vi.trim() : '';
  const phonetic_vi = isStr(it && it.phonetic_vi) ? it.phonetic_vi.trim() : '';
  if (!word || !explain_vi || !mnemonic_vi || !phonetic_vi) return null;
  const collocations = arr(it.collocations)
    .filter(c => c && isStr(c.en))
    .slice(0, 4)
    .map(c => ({ en: c.en.trim(), vi: isStr(c.vi) ? c.vi.trim() : '' }));
  const examples = arr(it.examples)
    .filter(e => e && isStr(e.en))
    .slice(0, 3)
    .map(e => ({ en: e.en.trim(), vi: isStr(e.vi) ? e.vi.trim() : '' }));
  const word_family = arr(it.word_family)
    .filter(f => f && isStr(f.word))
    .slice(0, 4)
    .map(f => ({
      pos: isStr(f.pos) ? f.pos.trim() : '',
      word: f.word.trim(),
      meaning_vi: isStr(f.meaning_vi) ? f.meaning_vi.trim() : '',
    }));
  return {
    wordId: isStr(fb.id) ? fb.id.trim() : (isStr(it.wordId) ? it.wordId.trim() : ''),
    word,
    ipa: isStr(it.ipa) ? it.ipa.trim() : (isStr(fb.ipa) ? fb.ipa.trim() : ''),
    phonetic_vi,
    pos: isStr(it.pos) ? it.pos.trim() : (isStr(fb.pos) ? fb.pos.trim() : ''),
    meaning_vi: isStr(it.meaning_vi) ? it.meaning_vi.trim() : (isStr(fb.meaning) ? fb.meaning.trim() : ''),
    definition_en: isStr(it.definition_en) ? it.definition_en.trim() : '',
    explain_vi,
    etymology_vi: isStr(it.etymology_vi) ? it.etymology_vi.trim() : '',
    mnemonic_vi,
    word_family,
    collocations,
    examples,
    synonyms: arr(it.synonyms).filter(isStr).map(s => s.trim()).slice(0, 4),
    antonyms: arr(it.antonyms).filter(isStr).map(s => s.trim()).slice(0, 4),
  };
}

const WORD_EXPLAIN_FIELDS_SPEC = `- "ipa": American IPA between slashes (e.g. "/ˌpɜːr.səˈvɪr.əns/").
- "phonetic_vi": clear, easy-to-pronounce Latin-script phonetic reading for a Vietnamese learner, separating syllables with hyphens and UPPERCASING the stressed syllable (e.g. "ri-TÊN", "pơ-sơ-VÍA-rơns", "ri-im-BỚT-s").
- "pos": one of "noun","verb","adj","adv","phrase","prep".
- "meaning_vi": concise, accurate Vietnamese meaning (max 12 words).
- "definition_en": 1 short, clear English definition (max 18 words).
- "explain_vi": 2-3 clear, friendly Vietnamese sentences explaining what the word really means in everyday / TOEIC / workplace contexts, how it feels in use, and a quick contrast if it is often confused with another word.
- "etymology_vi": concise Vietnamese breakdown of real Latin/Greek prefix + root + suffix (including the original Latin root meaning and 1-2 familiar sibling words if helpful, e.g. "re- (lại) + tain < Latin tenere (giữ) → giữ lại; cùng gốc: contain, maintain"). Never invent fake Latin roots; if not Latin/Greek, briefly break down compound parts or return "".
- "mnemonic_vi": 2-3 vivid, sticky Vietnamese sentences teaching how to memorize the word easily. PRIORITIZE using the Latin-script phonetic reading ("phonetic_vi") and/or real Latin word parts so the learner immediately connects the pronunciation/spelling to the meaning (e.g. sound-alike association from the Latin phonetic syllables + vivid mental picture).
- "collocations": 2-3 high-frequency TOEIC/workplace collocations [{"en":string,"vi":short Vietnamese meaning}].
- "word_family": 1-4 related forms [{"pos":"noun|verb|adj|adv","word":string,"meaning_vi":short Vietnamese meaning}].
- "examples": 2 natural TOEIC/workplace example sentences [{"en":string,"vi":Vietnamese translation}].
- "synonyms": 1-3 English synonyms (strings; [] if none).
- "antonyms": 0-3 English antonyms (strings).`;

function wordExplainPrompt({ word, ipa, pos, meaning, context, kind, etymology }) {
  const etyBlock = formatEtyHints(etymology);
  const techBlock = kind === 'tech'
    ? '\nTECHNICAL TERM (software engineering / IT interview): keep the technical meaning given in "meaning_vi" (NOT everyday/TOEIC meaning). "explain_vi", "collocations" and "examples" must reflect real software engineering or technical interview speech (C++, DSA, Linux/Git, networking, telecom, web, AI). Tie "mnemonic_vi" to pronunciation or what the term does; do NOT invent Latin roots.'
    : '';
  const target = { word, ipa: ipa || '', pos: pos || '', meaning_vi: meaning || '', context: context ? String(context).slice(0, 200) : '' };
  if (kind) target.kind = kind;
  return `${HEAD}
You are an engaging English vocabulary coach helping a Vietnamese university student review ${kind === 'tech' ? 'technical IT interview' : 'TOEIC'} vocabulary and remember words effortlessly.
Target word: ${JSON.stringify(target)}${etyBlock}${techBlock}
Create a concise, memorable review explanation & memory guide for this word.
IMPORTANT: The learner specifically prefers memorizing via Latin-script phonetic reading (phiên âm đọc chữ Latin dễ bật âm, viết HOA trọng âm) AND Latin word roots (gốc từ Latin / tiền tố – gốc – hậu tố) whenever genuinely applicable.
Return ONE JSON object with:
- "word": the English word.
${WORD_EXPLAIN_FIELDS_SPEC}`;
}

function wordExplainBatchPrompt({ words: wordList, etymology }) {
  const list = (Array.isArray(wordList) ? wordList : []).slice(0, 5).map(w => {
    const o = {
      id: w.id,
      word: w.word,
      ipa: w.ipa || '',
      pos: w.pos || '',
      meaning_vi: w.meaning || '',
    };
    if (w.kind) o.kind = w.kind;
    if (w.context) o.context = String(w.context).slice(0, 200);
    return o;
  });
  const hasTech = list.some(w => w.kind === 'tech');
  const techBlock = hasTech
    ? '\nTECHNICAL TERMS (items with "kind":"tech"): keep the exact technical meaning in "meaning_vi" (NOT everyday/TOEIC meaning). Write "explain_vi", "collocations" and "examples" for software engineering / technical interviews. Tie "mnemonic_vi" to pronunciation or what the term does; do NOT invent Latin roots.'
    : '';
  const etyBlock = formatEtyHints(etymology);
  return `${HEAD}
You are an engaging English vocabulary coach helping a Vietnamese university student review vocabulary and remember words effortlessly.
Create a concise, memorable review explanation & memory guide for EACH English word below (copy each exact "id" into "wordId").
Words: ${JSON.stringify(list)}${etyBlock}${techBlock}
IMPORTANT: The learner specifically prefers memorizing via Latin-script phonetic reading (phiên âm đọc chữ Latin dễ bật âm, viết HOA trọng âm) AND Latin word roots (gốc từ Latin / tiền tố – gốc – hậu tố) whenever genuinely applicable.
Requirements for EACH word:
- "wordId": exact "id" from the list above.
- "word": the English word.
${WORD_EXPLAIN_FIELDS_SPEC}
Return a JSON array of objects matching this schema (one per word).`;
}

function validateWordExplainBatch(out, input) {
  const inputWords = Array.isArray(input && input.words) ? input.words : [];
  const byId = new Map(inputWords.map(w => [w.id, w]));
  const byWord = new Map(inputWords.map(w => [String(w.word || '').trim().toLowerCase(), w]));
  const seen = new Set();
  const items = [];
  arr(out).forEach(it => {
    if (!it || typeof it !== 'object') return;
    const matched = (isStr(it.wordId) && byId.get(it.wordId.trim())) ||
      (isStr(it.word) && byWord.get(it.word.trim().toLowerCase())) ||
      null;
    if (inputWords.length && !matched) return;
    const key = matched ? matched.id : (isStr(it.wordId) ? it.wordId.trim() : String(it.word || '').trim().toLowerCase());
    if (key && seen.has(key)) return;
    const clean = sanitizeWordExplainItem(it, matched || {});
    if (!clean) return;
    if (key) seen.add(key);
    items.push(clean);
  });
  need(items.length, 'Không có hướng dẫn cách nhớ từ vựng hợp lệ');
  return items;
}

// Lướt nhanh album (mục 4): nghĩa ngắn cho cả lô để người học nhận ra từ mình đã biết.
// Từ album chủ đề lúc nhập chỉ có chữ, chưa có nghĩa.
const GLOSS_POS = new Set(['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'num', 'phrase']);
function wordGlossBatchPrompt({ words: wordList }) {
  const list = arr(wordList).slice(0, 40).map(w => {
    const o = { id: w.id, word: w.word };
    if (w.pos) o.pos = w.pos;
    if (w.pattern) o.pattern = w.pattern;
    if (w.kind) o.kind = w.kind;
    return o;
  });
  return `${HEAD}
A Vietnamese learner (TOEIC about 900, preparing for TOEIC Speaking & Writing) is skimming a word list to tick off the words they already know. For EACH item give its most common Vietnamese meaning so they can recognise it at a glance.
Items: ${JSON.stringify(list)}
Rules:
- "meaning_vi": short natural Vietnamese, the 1-3 most common senses separated by ", " (at most 8 words in total). Prefer senses frequent in everyday, office and TOEIC English. Vietnamese only: no English, no explanation, no example, no brackets.
- "pos": the main part of speech, one of "noun","verb","adj","adv","prep","conj","pron","det","num","phrase". Keep "pos" if the item already has one.
- Multi-word items (they contain a space or have "kind") are "phrase": give the meaning of the whole phrase, not word by word. "pattern" shows the full form (sb = ai đó, sth = cái gì đó).
- Copy every "id" and "word" exactly; one object per item, in the same order.
Return ONLY a JSON array: [{"id": string, "word": string, "pos": string, "meaning_vi": string}]`;
}
function validateWordGlossBatch(out, input) {
  const inputWords = arr(input && input.words);
  const byId = new Map(inputWords.map(w => [String(w.id), w]));
  const byWord = new Map(inputWords.map(w => [String(w.word || '').trim().toLowerCase(), w]));
  const seen = new Set();
  const items = [];
  arr(out).forEach(it => {
    if (!it || typeof it !== 'object') return;
    const m = (isStr(it.id) && byId.get(it.id.trim())) ||
      (isStr(it.wordId) && byId.get(it.wordId.trim())) ||
      (isStr(it.word) && byWord.get(it.word.trim().toLowerCase())) ||
      null;
    if (!m || seen.has(m.id)) return;
    const raw = isStr(it.meaning_vi) ? it.meaning_vi : (isStr(it.meaning) ? it.meaning : '');
    const meaning = Core.shortSense(raw.replace(/["“”]/g, ''), 60);
    if (!meaning) return;
    const pos = Core.normPos(it.pos);
    seen.add(m.id);
    items.push({ wordId: m.id, word: m.word, pos: GLOSS_POS.has(pos) ? pos : '', meaning });
  });
  need(items.length, 'Không có nghĩa từ hợp lệ');
  return items;
}

// Kotlin & Android: đoán kết quả code (dùng chung cho kho soạn sẵn BUFFER.kotlin_quiz và task TASKS.kotlin_quiz).
function kotlinQuizPrompt({ n, module: mod, cards, avoid }) {
  const count = Math.max(1, Math.min(8, Number(n) || 5));
  const m = mod || {};
  const cardList = (Array.isArray(cards) ? cards : []).slice(0, 8).map(c => ({
    id: c.id,
    concept: c.concept,
    summary: c.summary,
    key_points: (c.key_points || []).slice(0, 4),
    pitfalls: (c.pitfalls || []).slice(0, 3),
  }));
  return `${HEAD}
You are a patient Kotlin & Android mentor creating ${count} "predict the output / behavior" multiple-choice questions for a Vietnamese student transitioning from TypeScript/React Native.
Target module: ${m.id || 'kotlin'} — ${m.title || 'Kotlin & Android'}${m.summary ? ' (' + m.summary + ')' : ''}
Knowledge cards (base EVERY question strictly on accurate Kotlin 2 / modern Android / Jetpack Compose behavior covered in these cards):
${JSON.stringify(cardList)}${avoidLine(avoid)}
Requirements for EACH question:
- "moduleId": "${m.id || ''}"
- "cardId": exact card "id" from the list above (or "" if none)
- "topic": short label (3-6 words) describing the specific concept tested
- "code": a short, self-contained, 100% syntactically valid Kotlin / Compose snippet (3-12 lines, clean indentation) whose output or behavior is unambiguous
- "question_vi": concise Vietnamese question asking what the snippet prints, returns, or does
- "options": array of EXACTLY 4 unique strings (1 unambiguously correct option + 3 plausible misconceptions)
- "answer": integer 0-3 (index of the single correct option — double check your Kotlin semantics!)
- "explain_vi": 1-2 clear Vietnamese sentences explaining WHY that option is right
Return a JSON array of ${count} objects matching this schema.`;
}

function validateKotlinQuiz(out, input) {
  const modId = String((input && input.module && input.module.id) || '').trim();
  const validCards = new Set(((input && input.cards) || []).map(c => c && c.id).filter(Boolean));
  const seenCode = new Set();
  const items = [];
  arr(out).forEach(it => {
    if (!it || typeof it !== 'object') return;
    if (!isStr(it.code) || !isStr(it.question_vi) || !isStr(it.explain_vi)) return;
    if (!Array.isArray(it.options) || it.options.length !== 4 || !it.options.every(isStr)) return;
    const opts = it.options.map(x => x.trim());
    if (new Set(opts).size !== 4) return;
    if (!isInt(it.answer, 0, 3)) return;
    const codeKey = it.code.replace(/\s+/g, ' ').trim();
    if (seenCode.has(codeKey)) return;
    seenCode.add(codeKey);
    const cid = isStr(it.cardId) ? it.cardId.trim() : '';
    items.push({
      moduleId: isStr(it.moduleId) ? it.moduleId.trim() : modId,
      cardId: (!validCards.size || validCards.has(cid)) ? cid : '',
      topic: isStr(it.topic) ? it.topic.trim() : (input && input.module && input.module.title) || 'Kotlin',
      code: it.code.replace(/\r\n/g, '\n').trim(),
      question_vi: it.question_vi.trim(),
      options: opts,
      answer: it.answer,
      explain_vi: it.explain_vi.trim(),
    });
  });
  need(items.length, 'Không có câu đoán kết quả Kotlin hợp lệ');
  return items;
}

// ---------------- Soạn sẵn (buffer) ----------------
const BUFFER = {
  vocab_quiz: {
    target: 30, batch: 12,
    prompt: ({ words }) => {
      const hasTech = (Array.isArray(words) ? words : []).some(w => w && w.kind === 'tech');
      const items = (Array.isArray(words) ? words : []).map(w => {
        const o = { id: w.id, word: w.word, pos: w.pos, meaning_vi: w.meaning };
        if (w.kind) o.kind = w.kind;
        return o;
      });
      return `${HEAD}
Create one fill-in-the-blank question for EACH word below.
- For general words: TOEIC Part 5 business or office context, 12-24 words, realistic. Use a different situation for every question.${hasTech ? '\n- For technical terms ("kind":"tech"): software engineering or technical interview context (C++, DSA, Linux/Git, networking, telecom, web, AI) matching "meaning_vi" (NOT office/business context); distractors must be plausible technical terms from the same domain.' : ''}
- Replace the target word (in the grammatically correct form) with "____" exactly once.
- Give 4 options: the correct form of the target word plus 3 plausible distractors that are real English words or phrases of the same part of speech.
Words (copy each "id" into "wordId"): ${JSON.stringify(items)}
Return a JSON array; each item: {"wordId": string, "sentence": string containing ____, "options": [4 strings], "answer": index 0-3 of the correct option, "explain_vi": one short Vietnamese sentence, "translation_vi": Vietnamese translation of the complete sentence}`;
    },
    validate: (out, { words }) => {
      const ids = new Set(words.map(w => w.id));
      const items = arr(out).filter(it => it && ids.has(it.wordId) && isStr(it.sentence) && it.sentence.includes('____') &&
        Array.isArray(it.options) && it.options.length === 4 && it.options.every(isStr) && new Set(it.options).size === 4 && isInt(it.answer, 0, 3));
      need(items.length, 'Không có câu trắc nghiệm hợp lệ');
      return items;
    },
  },
  s_q12: {
    target: 8, batch: 4,
    prompt: ({ n, avoid, seeds }) => `${HEAD}
Create ${n} TOEIC Speaking Questions 1-2 ("Read a text aloud") passages.
- Each passage is 40-70 words, a realistic text that is read aloud: a public announcement, a radio or TV advertisement, a recorded telephone message, an introduction of a speaker or a TV/radio program, a tour or event announcement, a short news or weather report.
- Use a different type and situation for every passage. Include features that test pronunciation and intonation: at least one list of three items (e.g. "shoes, bags, and jackets"), a question, some proper nouns, and a number, time or price.${seedLine(seeds)}${avoidLine(avoid)}
Return a JSON array of {"topic": short English label (2-5 words), "type": e.g. "announcement", "text": the passage}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.text) && words(it.text) >= 30 && words(it.text) <= 90);
      need(items.length, 'Không có đoạn đọc hợp lệ'); return items;
    },
  },
  s_q810: {
    target: 5, batch: 2,
    prompt: ({ n, avoid, seeds }) => `${HEAD}
Create ${n} TOEIC Speaking Questions 8-10 sets ("Respond to questions using information provided").
Each set has:
- "title": the title of a written document such as a conference agenda, a travel itinerary, a job interview schedule, a class or workshop timetable, an event program, or a price list.
- "details": 1-3 short lines shown above the table, e.g. "Date: Saturday, May 14", "Location: Riverside Convention Center, Room 2B", "Registration fee: $45".
- "columns": 2-4 column headers of the table, exactly like a real TOEIC document, e.g. ["Time", "Session", "Speaker"], ["Date", "Destination", "Departure", "Arrival"], ["Time", "Candidate", "Position"], ["Course", "Day", "Instructor"].
- "rows": 4-8 table rows; each row is an array with exactly one short cell per column, e.g. ["9:00 A.M.", "Opening remarks", "Dr. Linda Park"].
- "notes": 0-2 short notes shown under the table (e.g. "Lunch provided in the main hall", "The 3:00 P.M. session has been canceled").
Include a date, a location, times, names and at least one note or detail that the questions use.
- "caller": 1-2 sentences in which a person calls (or asks) the test taker about the document, e.g. "Hi, this is Mark. I'm attending the workshop next week, and I'd like to ask a few questions."
- "questions": exactly 3 spoken questions from that person:
  Question 8 asks for one or two basic facts (date, time, place, price).
  Question 9 states something the caller BELIEVES that is WRONG according to the document and asks for confirmation, so the test taker must correct it.
  Question 10 asks for all details about two or more related items (e.g. "Could you tell me about all the sessions in the afternoon?").
Every answer must be findable in the details, the table or the notes.${seedLine(seeds)}${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "title": string, "details": [strings], "columns": [strings], "rows": [[strings]], "notes": [strings], "caller": string, "questions": [q8, q9, q10]}`,
    validate: out => {
      const items = arr(out).map(q810Normalize).filter(it => it && isStr(it.topic) && isStr(it.title) &&
        Array.isArray(it.questions) && it.questions.length === 3 && it.questions.every(isStr));
      items.forEach(it => { if (!isStr(it.caller)) it.caller = ''; });
      need(items.length, 'Không có bộ đề Q8–10 hợp lệ'); return items;
    },
  },
  s_q11: {
    target: 8, batch: 4,
    prompt: ({ n, avoid, seeds }) => `${HEAD}
Create ${n} TOEIC Speaking Question 11 ("Express an opinion") prompts.
Each asks for the test taker's opinion on a familiar topic (work, study, technology, community, daily life). Mix the formats: agree/disagree with a statement, choose between two or three options, or "what is the most important ...". End each prompt with "Give specific reasons and examples to support your opinion."${seedLine(seeds)}${avoidLine(avoid)}
Return a JSON array of {"topic": short English label (2-5 words), "question": the full prompt}`,
    validate: out => { const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.question)); need(items.length, 'Không có đề hợp lệ'); return items; },
  },
  s_q57: {
    target: 6, batch: 3,
    prompt: ({ n, avoid, seeds }) => `${HEAD}
Create ${n} TOEIC Speaking Questions 5-7 sets ("Respond to questions").
Each set has an intro such as "Imagine that a [company/organization] is doing research in your area. You have agreed to participate in a telephone interview about [topic]." followed by 3 questions:
- Question 5 and Question 6: short questions (when, where, how often, who with, what kind...). Question 6 may contain two small parts.
- Question 7: a longer question asking for a preference, recommendation or explanation with reasons.${seedLine(seeds)}${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "intro": string, "questions": [q5, q6, q7]}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.intro) && Array.isArray(it.questions) && it.questions.length === 3 && it.questions.every(isStr));
      need(items.length, 'Không có bộ đề hợp lệ'); return items;
    },
  },
  w_email: {
    target: 6, batch: 3,
    prompt: ({ n, avoid, seeds }) => `${HEAD}
Create ${n} TOEIC Writing Questions 6-7 tasks ("Respond to a written request").
Each task: a realistic workplace or customer email of 60-110 words with sender, recipient, subject and date, plus directions such as "Respond to the email as if you are [role]. In your email, ask TWO questions and make ONE suggestion." Vary the required elements between tasks (e.g. give TWO suggestions and ask ONE question; describe TWO problems and make ONE request; give THREE pieces of information).${seedLine(seeds)}${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "email": {"from": string, "to": string, "subject": string, "sent": string, "body": string}, "directions": string}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.directions) && it.email && isStr(it.email.body) && isStr(it.email.subject));
      need(items.length, 'Không có đề email hợp lệ'); return items;
    },
  },
  w_essay: {
    target: 6, batch: 3,
    prompt: ({ n, avoid, seeds }) => `${HEAD}
Create ${n} TOEIC Writing Question 8 prompts ("Write an opinion essay").
Each presents a familiar issue (workplace, education, technology, society) as an agree/disagree statement or a choice between options, and ends with "Give reasons or examples to support your opinion."${seedLine(seeds)}${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "question": the full prompt}`,
    validate: out => { const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.question)); need(items.length, 'Không có đề hợp lệ'); return items; },
  },
  grammar_spot: {
    target: 24, batch: 10,
    prompt: ({ n, topics, avoid }) => `${HEAD}
Create ${n || 10} English grammar error-spotting sentences for a Vietnamese learner preparing for TOEIC Speaking & Writing.
- Business, office, or realistic workplace context, 10-20 words each. Use a different situation for every sentence.
- Split each sentence into EXACTLY 4 consecutive non-empty parts ("segments") so that joining them with spaces forms the complete sentence naturally.
- Put EXACTLY ONE clear grammar mistake inside ONE segment ("error_index": 0, 1, 2, or 3). The other 3 segments MUST be 100% grammatically correct.
- Give 4 unique replacement options in "fixes" for segments[error_index]: exactly ONE ("fix_answer": 0-3) fixes the sentence cleanly and naturally (and MUST differ from segments[error_index]); the other 3 distractors must remain ungrammatical or wrong in context.${Array.isArray(topics) && topics.length ? '\nBase each sentence on one of these grammar topics and copy its exact "id" into "topicId": ' + JSON.stringify(topics.map(t => ({ id: t.id, title: t.title, rule: t.rule }))) : ''}${avoidLine(avoid)}
Return a JSON array; each item: {"topicId": string (exact id from list or ""), "topic": short label (2-5 words), "segments": [4 strings], "error_index": 0-3, "fixes": [4 unique strings], "fix_answer": 0-3, "explain_vi": one concise Vietnamese sentence explaining the error and why the fix is right}`,
    validate: (out, input) => {
      const validIds = new Set(((input && input.topics) || []).map(t => t && t.id).filter(Boolean));
      const items = arr(out).filter(it =>
        it && isStr(it.topic) && isStr(it.explain_vi) &&
        Array.isArray(it.segments) && it.segments.length === 4 && it.segments.every(isStr) &&
        isInt(it.error_index, 0, 3) &&
        Array.isArray(it.fixes) && it.fixes.length === 4 && it.fixes.every(isStr) &&
        new Set(it.fixes.map(x => x.trim().toLowerCase())).size === 4 &&
        isInt(it.fix_answer, 0, 3) &&
        it.fixes[it.fix_answer].trim().toLowerCase() !== it.segments[it.error_index].trim().toLowerCase()
      ).map(it => ({
        topicId: isStr(it.topicId) && (!validIds.size || validIds.has(it.topicId.trim())) ? it.topicId.trim() : '',
        topic: it.topic.trim(),
        segments: it.segments.map(s => s.trim()),
        error_index: it.error_index,
        fixes: it.fixes.map(s => s.trim()),
        fix_answer: it.fix_answer,
        explain_vi: it.explain_vi.trim(),
      }));
      need(items.length, 'Không có câu sửa lỗi ngữ pháp hợp lệ');
      return items;
    },
  },
  new_word_cards: {
    target: 15, batch: 5,
    prompt: wordLearnPrompt,
    validate: validateWordLearn,
  },
  kotlin_quiz: {
    target: 15, batch: 5,
    prompt: kotlinQuizPrompt,
    validate: validateKotlinQuiz,
  },
  paraphrase_items: {
    target: 10, batch: 5, tier: 'fast',
    prompt: ({ n, tech, avoid }) => {
      const count = Math.max(1, Math.min(8, Number(n) || 5));
      const techId = typeof tech === 'string' ? tech.trim() : String((tech && tech.id) || '').trim();
      const info = Core.paraphraseTechnique(techId) || Core.PARAPHRASE_TECHNIQUES[0];
      const guideMap = {
        'dong-nghia': 'Write natural workplace or everyday TOEIC-style sentences (12-28 words) with clear content words/phrases that have strong B2-C1 synonyms and natural collocations.',
        'doi-tu-loai': 'Write natural workplace or everyday TOEIC-style sentences (12-28 words) containing verbs, adjectives, or nouns that naturally shift word class (e.g., decide -> make a decision, important -> importance, expand -> expansion, efficient -> efficiency).',
        'chu-dong-bi-dong': 'Write natural workplace or everyday TOEIC-style sentences (12-28 words) with clear transitive actions. Mix active sentences ready to turn into passive and passive sentences ready to turn into active.',
        'lien-tu-gioi-tu': 'Write natural workplace or everyday TOEIC-style sentences (12-28 words) using conjunctions or prepositional phrases of cause, contrast, or time (because/since <-> due to/owing to/because of; although/even though <-> despite/in spite of; while <-> during). Mix both directions.',
        'gop-tach-cau': 'Mix two patterns across the batch: (a) TWO short related workplace/everyday sentences (12-28 words total) that combine cleanly via a relative clause or participle phrase; (b) ONE longer sentence (18-28 words) that splits neatly into two concise sentences.',
        'q8-mo-bai': 'Write ORIGINAL TOEIC Writing Question 8 opinion essay prompts (12-28 words each; workplace, education, technology, or daily life; agree/disagree or choosing between options). Each item in "samples" MUST be a 1-2 sentence essay opening that paraphrases the prompt AND clearly states an opinion without copying phrases verbatim.',
        'q11-nhac-lai': 'Write ORIGINAL TOEIC Speaking Question 11 opinion questions (12-28 words each; workplace, lifestyle, technology, or community). Each item in "samples" MUST be a natural spoken opening (1-2 sentences) that restates the question in the speaker\'s own words and states their stance before giving reasons.',
      };
      const avoidList = arr(avoid).filter(isStr).map(s => s.trim().slice(0, 180)).slice(-30);
      const avoidBlock = avoidList.length
        ? '\nDo NOT repeat or closely imitate these existing source sentences:\n' + JSON.stringify(avoidList)
        : '';
      return `${HEAD}
You are an expert English writing coach creating ${count} paraphrasing practice items for a Vietnamese learner (TOEIC 915, preparing for TOEIC Writing Q1-8 and Speaking Q11).
Target technique: "${info.id}" — ${info.vi}
Rule (Vietnamese): ${info.rule_vi}
Reference example:
- From: "${info.example.from}"
- To: "${info.example.to}"
Specific guidance for "${info.id}": ${guideMap[info.id] || ''}
Strict requirements:
- Invent 100% ORIGINAL sentences/prompts on varied workplace and daily-life TOEIC topics (a different situation for every item). NEVER copy any real ETS or published TOEIC test items.
- Every "source" MUST be natural English of 12-28 words.
- "hint_vi": 1 concise Vietnamese hint pointing out which phrase or structure to transform (do NOT give away the full rewritten sentence).
- "samples": array of EXACTLY 2 distinct, natural, high-scoring English paraphrases applying "${info.id}".${avoidBlock}
Return a JSON array of ${count} objects:
[{"tech": "${info.id}", "source": string, "hint_vi": string, "samples": [string, string]}]`;
    },
    validate: (out, input) => {
      const validTechs = new Set(Core.PARAPHRASE_TECHNIQUES.map(t => t.id));
      const rawTech = input && input.tech ? (typeof input.tech === 'string' ? input.tech.trim() : String(input.tech.id || '').trim()) : '';
      const wantTech = validTechs.has(rawTech) ? rawTech : '';
      const seen = new Set(arr(input && input.avoid).filter(isStr).map(s => Core.normalizeText(s)).filter(Boolean));
      const items = [];
      arr(out).forEach(it => {
        if (!it || typeof it !== 'object') return;
        const tech = isStr(it.tech) ? it.tech.trim() : wantTech;
        if (!validTechs.has(tech)) return;
        if (wantTech && tech !== wantTech) return;
        if (!isStr(it.source) || !isStr(it.hint_vi)) return;
        const src = it.source.trim();
        const wc = words(src);
        if (wc < 7 || wc > 42) return;
        const srcKey = Core.normalizeText(src);
        if (!srcKey || seen.has(srcKey)) return;
        const sampleSeen = new Set([srcKey]);
        const samples = [];
        arr(it.samples).forEach(s => {
          if (!isStr(s)) return;
          const clean = s.trim();
          const k = Core.normalizeText(clean);
          if (!k || sampleSeen.has(k) || samples.length >= 2) return;
          sampleSeen.add(k);
          samples.push(clean);
        });
        if (samples.length < 2) return;
        seen.add(srcKey);
        items.push({
          tech,
          source: src,
          hint_vi: it.hint_vi.trim(),
          samples,
        });
      });
      need(items.length, 'Không có câu luyện paraphrase hợp lệ');
      return items;
    },
  },
};

// Mô tả và thang điểm từng dạng Speaking (dùng khi chấm).
const SPEAK_KIND = {
  s_q12: { max: 3, desc: 'Questions 1-2, read a text aloud (45 seconds to prepare, 45 seconds to read). Score scale 0-3. ETS rates pronunciation, and intonation and stress.',
    rate: 'Compare the transcript with the original text word by word. Words that were replaced by a different word or skipped suggest a pronunciation problem or a reading slip. Intonation cannot be heard from a transcript, so give only general advice for this text. Do not penalize punctuation or capitalization differences, and treat numbers written as digits or words as equal.',
    better: 'the original text with " / " marking natural pauses' },
  s_q34: { max: 3, desc: 'Questions 3-4, describe a picture (2 pictures; for each picture, 45 seconds to prepare and 30 seconds to describe it in as much detail as possible). Score scale 0-3 for each picture.',
    rate: 'Rate with official ETS criteria: pronunciation, intonation and stress, grammar, vocabulary, cohesion, and whether the learner accurately describes the actual content of each picture based strictly on the provided desc_en (which is the ONLY ground truth of what appears in the picture). Penalize major factual contradictions against desc_en or very sparse responses.',
    better: 'a natural 30-second model spoken description (about 55-75 words) for this picture, written strictly based on desc_en' },
  s_q57: { max: 3, desc: 'Questions 5-7, respond to questions (15, 15, 30 seconds). Score scale 0-3 for each question.',
    rate: 'Rate relevance and completeness, grammar, vocabulary, cohesion, and whether the amount of speech fits the time.',
    better: 'a natural model answer the learner could say within the time limit' },
  s_q810: { max: 3, desc: 'Questions 8-10, respond to questions using information provided (15, 15, 30 seconds). Score scale 0-3 for each question.',
    rate: 'Most important: is the answer accurate and complete according to the information? Question 9 contains a wrong belief that must be corrected; Question 10 must cover every requested item. Also rate grammar, vocabulary and whether the answer sounds natural and polite.',
    better: 'a natural, accurate model answer based on the information, sayable within the time limit' },
  s_q11: { max: 5, desc: 'Question 11, express an opinion (60 seconds). Score scale 0-5.',
    rate: 'Rate relevance and completeness, grammar, vocabulary, cohesion, and whether the amount of speech fits the time.',
    better: 'a natural model answer the learner could say within the time limit' },
};

// ---------------- Việc có người đang chờ ----------------
const TASKS = {
  word_fill: {
    tier: 'fast',
    etymology: true,
    prompt: ({ word, hint, context, etymology }) => `${HEAD}
Give dictionary and memory information for the English word or phrase "${word}" as commonly used in business / TOEIC contexts${hint ? ' (Vietnamese meaning hint: ' + hint + ')' : ''}.${context ? '\nContext sentence where the learner saw it: """' + String(context).slice(0, 300) + '"""\nChoose the part of speech and Vietnamese meaning that best fits this context.' : ''}${formatEtyHints(etymology)}
Prioritize Latin-script phonetic pronunciation ("phonetic_vi") and real Latin word roots ("etymology_vi") in "mnemonic_vi".
Return a JSON object: {"word": string, "ipa": American IPA between slashes, "phonetic_vi": Latin-script syllable reading with UPPERCASE stressed syllable (e.g. "ri-TÊN"), "pos": one of "noun","verb","adj","adv","phrase","prep", "meaning": concise Vietnamese meaning (max 12 words), "explain_vi": 1-2 short friendly Vietnamese sentences explaining how the word is used, "etymology_vi": concise Latin/Greek root breakdown if genuinely applicable else "", "mnemonic_vi": 1-2 vivid Vietnamese sentences to remember the word prioritizing Latin phonetic reading or Latin roots, "examples": [{"en": string, "vi": string}, {"en": string, "vi": string}]}`,
    validate: out => {
      need(out && isStr(out.word) && isStr(out.meaning), 'Thiếu từ hoặc nghĩa');
      out.examples = arr(out.examples).filter(e => e && isStr(e.en));
      if (isStr(out.phonetic_vi)) out.phonetic_vi = out.phonetic_vi.trim();
      if (isStr(out.explain_vi)) out.explain_vi = out.explain_vi.trim();
      if (isStr(out.etymology_vi)) out.etymology_vi = out.etymology_vi.trim();
      if (isStr(out.mnemonic_vi)) out.mnemonic_vi = out.mnemonic_vi.trim();
      return out;
    },
  },

  word_learn: {
    tier: 'fast',
    etymology: true, // server tự gắn gợi ý gốc từ khớp từ data/user/import/etymology.csv
    prompt: wordLearnPrompt,
    validate: validateWordLearn,
  },

  word_explain: {
    tier: 'fast',
    etymology: true,
    prompt: wordExplainPrompt,
    validate: (out, input) => {
      const clean = sanitizeWordExplainItem(out, input);
      need(clean, 'Thiếu giải thích, phiên âm Latin hoặc mẹo nhớ từ vựng');
      return clean;
    },
  },

  word_explain_batch: {
    tier: 'fast',
    etymology: true,
    prompt: wordExplainBatchPrompt,
    validate: validateWordExplainBatch,
  },

  word_gloss_batch: {
    tier: 'fast',
    prompt: wordGlossBatchPrompt,
    validate: validateWordGlossBatch,
  },

  grade_sentence: {
    tier: 'fast',
    prompt: ({ word, pos, meaning, sentence, kind }) => {
      const isTech = kind === 'tech';
      return `${HEAD}
You are a supportive English tutor for a Vietnamese learner preparing for ${isTech ? 'a software engineering technical interview in English' : 'TOEIC Writing'}.
Target word: "${word}"${pos ? ' (' + pos + ')' : ''}${meaning ? ', Vietnamese meaning: ' + meaning : ''}.${isTech ? ' This is a technical IT term: judge it by its technical meaning above.' : ''}
The learner wrote ONE English sentence that must use the target word (any correct inflected form is fine):
"""${sentence}"""
Judge it: "ok" is true only if the sentence is grammatical, uses the target word (or its correct form) with the right meaning and part of speech, and makes sense. Small punctuation or capitalization slips alone do not make it false. Judge meaning generously: if the sentence is understandable, grammatical enough that the meaning is clear, and uses the target word with the right meaning, set "ok" true even if a native speaker would phrase it differently (put the nicer version in "better"). A typo in a word other than the target word alone does not make it false.
Return a JSON object: {"ok": boolean, "fixed": the learner's sentence with the minimal corrections needed (identical to the original if nothing is wrong), "why_vi": 1-2 short Vietnamese sentences explaining what is right or wrong, "better": one natural example sentence using the target word in a ${isTech ? 'technical interview or software development' : 'business or office'} context}`;
    },
    validate: (out, input) => {
      need(out && typeof out.ok === 'boolean' && isStr(out.why_vi), 'Thiếu kết quả chấm câu');
      if (!isStr(out.fixed)) out.fixed = input.sentence;
      if (!isStr(out.better)) out.better = '';
      return out;
    },
  },

  grade_paraphrase: {
    tier: 'strong',
    prompt: ({ tech, source, answer, samples }) => {
      const techId = typeof tech === 'string' ? tech.trim() : String((tech && tech.id) || '').trim();
      const info = Core.paraphraseTechnique(techId) || Core.PARAPHRASE_TECHNIQUES[0];
      const sampleList = arr(samples).filter(isStr).map(s => s.trim()).slice(0, 3);
      const taskNote = info.id === 'q8-mo-bai'
        ? 'Special check for "q8-mo-bai": the learner must paraphrase the TOEIC Writing Q8 essay prompt in their own words AND clearly state an opinion (1-2 sentences) without copying key phrases verbatim.'
        : info.id === 'q11-nhac-lai'
          ? 'Special check for "q11-nhac-lai": the learner must restate the TOEIC Speaking Q11 question naturally in spoken English and signal their stance/opinion before giving reasons.'
          : 'Check whether the learner applied the target paraphrasing technique accurately while preserving the complete original meaning.';
      return `${HEAD}
You are a fair, supportive English writing coach grading a paraphrasing attempt by a Vietnamese learner (TOEIC 915, preparing for TOEIC Writing & Speaking).
Target technique: "${info.id}" — ${info.vi}
Technique rule: ${info.rule_vi}
Technique example: "${info.example.from}" -> "${info.example.to}"
${taskNote}
Source ${info.id === 'q8-mo-bai' ? 'essay prompt' : info.id === 'q11-nhac-lai' ? 'question' : 'sentence'}:
"""${String(source || '').slice(0, 1000)}"""
${sampleList.length ? 'Reference sample paraphrases (NOT the only acceptable wording — accept any accurate, natural paraphrase):\n' + JSON.stringify(sampleList) + '\n' : ''}Learner's answer:
"""${String(answer || '').slice(0, 1500)}"""
FAIR GRADING RULES:
- Grade fairly on substance and skill, not similarity to the reference samples. If the learner's answer preserves the original meaning ("meaning_ok": true), is grammatically correct ("grammar_ok": true), changes the wording/structure enough using the target technique ("changed_enough": true), and sounds natural ("natural": true), award 4 or 5 ("ok": true) EVEN IF completely different from the samples.
- If the learner copied most of the source sentence verbatim (only changing 1-2 minor words or keeping long identical phrases without restructuring), set "changed_enough": false and score <= 2.
- Score scale (integer 0-5):
  5 = accurate meaning, clean grammar, clear application of the technique, natural B2+/C1 phrasing;
  4 = accurate meaning, solid grammar, changed enough (at most minor awkwardness or tiny polishable detail);
  3 = partially successful (e.g. slight meaning/grammar flaw, or only partial restructuring);
  2 = major grammar/meaning problem, wrong technique, or copied too closely from the source;
  1 = mostly wrong, copied verbatim, or barely intelligible;
  0 = blank or unrelated.
- "ok": true if and only if score >= 4 AND meaning_ok is true.
- "feedback_vi": 2-4 concise, encouraging Vietnamese sentences praising what was done well and pointing out clearly any errors or parts that were not changed enough.
- "fixed": the corrected version CLOSEST to the learner's own answer (minimal edits to fix grammar/meaning/collocation while keeping the learner's structure and idea).
- "better": array of EXACTLY 2 distinct, more natural, polished English paraphrases applying "${info.id}".
Return a JSON object:
{"meaning_ok": boolean,
 "grammar_ok": boolean,
 "changed_enough": boolean,
 "natural": boolean,
 "score": integer 0-5,
 "ok": boolean,
 "feedback_vi": string,
 "fixed": string,
 "better": [string, string]}`;
    },
    validate: out => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Thiếu kết quả chấm paraphrase');
      need(
        typeof out.meaning_ok === 'boolean' &&
        typeof out.grammar_ok === 'boolean' &&
        typeof out.changed_enough === 'boolean' &&
        typeof out.natural === 'boolean',
        'Thiếu các tiêu chí đánh giá paraphrase (meaning_ok, grammar_ok, changed_enough, natural)'
      );
      need(isInt(out.score, 0, 5), 'Điểm paraphrase phải là số nguyên từ 0 đến 5');
      need(isStr(out.feedback_vi), 'Thiếu nhận xét tiếng Việt feedback_vi');
      need(isStr(out.fixed), 'Thiếu bản sửa fixed');
      const seenBetter = new Set();
      const better = [];
      arr(out.better).forEach(s => {
        if (!isStr(s)) return;
        const clean = s.trim();
        const k = clean.toLowerCase();
        if (!k || seenBetter.has(k) || better.length >= 2) return;
        seenBetter.add(k);
        better.push(clean);
      });
      need(better.length >= 2, 'Cần 2 cách viết hay hơn trong better');
      const ok = out.score >= 4 && out.meaning_ok;
      return {
        meaning_ok: out.meaning_ok,
        grammar_ok: out.grammar_ok,
        changed_enough: out.changed_enough,
        natural: out.natural,
        score: out.score,
        ok,
        feedback_vi: out.feedback_vi.trim(),
        fixed: out.fixed.trim(),
        better,
      };
    },
  },

  grade_writing: {
    tier: 'strong',
    prompt: ({ kind, task, answer, items, minutes, recurring }) => {
      if (kind === 'w_q15') {
        const list = Array.isArray(items) ? items : [];
        return `${HEAD}
You are an experienced TOEIC Writing rater and a supportive tutor for a Vietnamese learner.
Task type: Questions 1-5, write a sentence based on a picture (5 pictures, 8 minutes total). ETS score scale 0-3 for EACH sentence (total 0-${list.length * 3}).
For each picture, the learner must write ONE complete English sentence relevant to the picture using BOTH required words/phrases (they may change word forms and use them in any order).
You cannot see the images; use each item's "desc_en" as the ONLY ground truth of what appears in the picture.
${list.map((it, i) => `Question ${i + 1}:
- Picture description (desc_en): """${it.desc_en || ''}"""
- Required words/phrases: ${JSON.stringify(it.words || [])}
- Learner's sentence: """${(it.answer || '').trim() || '(no sentence written)'}"""`).join('\n\n')}
Time taken: about ${minutes} minutes.
${recurring && recurring.length ? 'Mistake types this learner made in earlier attempts (check whether they repeat): ' + JSON.stringify(recurring) : ''}
Rate EACH sentence 0-3 using official ETS criteria. ${ETS_LEVELS.w_q15} ${FAIR_RATING}
- Grammar and sentence structure (must be ONE complete grammatical sentence).
- Accurate use of BOTH required words/phrases (inflected forms allowed).
- Relevance to the picture content described in desc_en.
Return a JSON object:
{"parts": [{"score": number 0-3, "score_max": 3, "used_both_words": boolean, "matches_picture": boolean, "grammar_ok": boolean, "comment_vi": 1-2 short Vietnamese sentences, "issues": [{"quote": exact wrong text from this sentence, "fix": corrected English, "why_vi": short Vietnamese explanation, "type": "grammar"|"vocabulary"|"spelling"|"style"|"task"}] (max 4, [] if none), "fixed": the learner's sentence with minimal corrections ("" if blank), "sample": one natural high-scoring English sentence based strictly on desc_en using both required words}] (exact length ${list.length}, same order),
 "score": total sum of part scores,
 "score_max": ${list.length * 3},
 "summary_vi": 2-3 Vietnamese sentences summarizing performance across all 5 sentences,
 "issues": [{"quote": exact wrong text, "fix": corrected English, "why_vi": short Vietnamese explanation, "type": "grammar"|"vocabulary"|"spelling"|"style"|"task"}] (most important mistakes across all 5 sentences, max 10),
 "tips_vi": [2-3 concrete Vietnamese tips],
 "recurring": [short English labels of mistake types found, e.g. "articles", "verb tense", "missing required word"]}`;
      }
      const isEmail = kind === 'w_email';
      return `${HEAD}
You are an experienced TOEIC Writing rater and a supportive tutor for a Vietnamese learner.
Task type: ${isEmail ? 'Questions 6-7, respond to a written request (email). ETS score scale 0-4.' : 'Question 8, opinion essay (about 300 words expected). ETS score scale 0-5.'}
Task:
"""${task}"""
Learner's answer (written in about ${minutes} minutes):
"""${answer}"""
${recurring && recurring.length ? 'Mistake types this learner made in earlier attempts (check whether they repeat): ' + JSON.stringify(recurring) : ''}
Rate with the official TOEIC Writing criteria (${isEmail ? 'completes every required element, quality and variety of sentences, vocabulary, organization, appropriate tone' : 'opinion supported by reasons and examples, organization, grammar, vocabulary, length'}). ${isEmail ? ETS_LEVELS.w_email : ETS_LEVELS.w_essay} ${FAIR_RATING}
Return a JSON object:
{"score": number, "score_max": ${isEmail ? 4 : 5},
 "summary_vi": 2-3 Vietnamese sentences,
 "task_check": [{"requirement": string, "met": boolean, "note_vi": string}] (${isEmail ? 'each required element from the directions' : 'clear opinion, reasons, examples, conclusion, length'}),
 "issues": [{"quote": text copied exactly from the answer, "fix": corrected English, "why_vi": short Vietnamese explanation, "type": "grammar"|"vocabulary"|"spelling"|"style"|"task"}] (most important first, max 10),
 "upgrades": [{"from": phrase from the answer, "to": a more natural or advanced alternative}] (max 5),
 "improved": the full answer corrected and improved while keeping the learner's ideas,
 "tips_vi": [2-3 concrete Vietnamese tips],
 "recurring": [short English labels of mistake types found, e.g. "articles", "verb tense"]}`;
    },
    validate: (out, input) => {
      if (input && input.kind === 'w_q15') {
        need(out && typeof out === 'object' && isStr(out.summary_vi), 'Thiếu nhận xét chung cho Writing Q1–5');
        const expected = Array.isArray(input.items) ? input.items.length : 5;
        const parts = arr(out.parts);
        need(parts.length === expected && parts.every(p => p && typeof p.score === 'number' && isStr(p.sample)), 'Số câu chấm Q1–5 không khớp hoặc thiếu câu mẫu');
        out.parts = parts.map(p => ({
          score: Math.max(0, Math.min(3, Math.round(p.score * 2) / 2)),
          score_max: 3,
          used_both_words: typeof p.used_both_words === 'boolean' ? p.used_both_words : true,
          matches_picture: typeof p.matches_picture === 'boolean' ? p.matches_picture : true,
          grammar_ok: typeof p.grammar_ok === 'boolean' ? p.grammar_ok : p.score >= 3,
          comment_vi: isStr(p.comment_vi) ? p.comment_vi.trim() : '',
          issues: arr(p.issues).filter(x => x && (isStr(x.quote) || isStr(x.why_vi))),
          fixed: isStr(p.fixed) ? p.fixed.trim() : '',
          sample: p.sample.trim(),
        }));
        out.score = Math.round(out.parts.reduce((a, p) => a + p.score, 0) * 10) / 10;
        out.score_max = expected * 3;
        out.summary_vi = out.summary_vi.trim();
        const topIssues = arr(out.issues);
        out.issues = topIssues.length ? topIssues.slice(0, 10) : out.parts.reduce((acc, p) => acc.concat(p.issues), []).slice(0, 10);
        out.task_check = arr(out.task_check);
        out.upgrades = arr(out.upgrades);
        out.tips_vi = arr(out.tips_vi);
        out.recurring = arr(out.recurring);
        return out;
      }
      need(out && typeof out.score === 'number' && isStr(out.summary_vi), 'Thiếu điểm hoặc nhận xét'); out.issues = arr(out.issues); out.task_check = arr(out.task_check); out.upgrades = arr(out.upgrades); out.tips_vi = arr(out.tips_vi); out.recurring = arr(out.recurring); return out;
    },
  },

  // Gemini nghe bản ghi Speaking (file WAV do server đặt vào thư mục làm việc của agy) và chép lại nguyên văn.
  // Không bao giờ đưa đoạn văn gốc hay câu hỏi vào: Gemini sẽ "nghe theo" và che mất lỗi nói/đọc.
  transcribe_audio: {
    tier: 'fast',
    serverOnly: true,   // chỉ server gọi (kèm file), không mở qua /api/ai/run
    toolsOk: true,      // cần công cụ đọc file của agy để nghe bản ghi
    prompt: ({ file, kind }) => {
      const f = /^ghi-[a-f0-9]{6,32}\.wav$/.test(String(file || '')) ? file : 'ghi-khong-hop-le.wav';
      return `You are a careful speech transcriber. The audio file "${f}" in the current folder is a recording of a Vietnamese learner speaking English for TOEIC Speaking practice${kind === 's_q12' ? ' (reading a short text aloud)' : ''}.
Open and listen to the whole audio file, then write down EXACTLY what the speaker says, word for word:
- Keep every mistake exactly as spoken: wrong words, wrong word forms, missing or extra endings (-s, -ed), repeated words, false starts and self-corrections. NEVER fix grammar, never complete a sentence, never guess what the speaker meant to say.
- Keep fillers (um, uh, er, hmm) where they are spoken.
- Numbers may be written as digits.
- Do not add anything that was not spoken. If a stretch is impossible to understand, leave it out instead of inventing words. If there is no speech at all, "text" is "".
- Do not translate; if the speaker says something in Vietnamese, write it as heard.
Only read this one audio file. Do not read or write any other file, do not run commands, do not browse the web.
Reply with ONLY valid JSON (no markdown fences, no extra text):
{"heard": true, "text": "<exact transcript>", "unclear": ["<words from text you are unsure about because the pronunciation was unclear>"]}
Set "heard" to false and "text" to "" ONLY if you cannot open or hear the audio file at all.`;
    },
    validate: out => {
      need(out && typeof out === 'object', 'Kết quả nghe bản ghi không hợp lệ');
      if (out.heard === false) throw new Error('Gemini không mở được file ghi âm');
      need(typeof out.text === 'string', 'Thiếu bản chữ');
      const text = out.text.replace(/\s+/g, ' ').trim().slice(0, 5000);
      const low = text.toLowerCase();
      const unclear = Array.from(new Set(arr(out.unclear).filter(isStr).map(w => w.trim().slice(0, 40)).filter(w => low.includes(w.toLowerCase())))).slice(0, 15);
      return { text, unclear };
    },
  },
  grade_speaking: {
    tier: 'strong',
    audio: true,   // server gắn bản ghi đã lưu (audioFiles) để Gemini nghe giọng khi chấm
    prompt: ({ kind, intro, parts, recurring, passage, info, audioFiles }) => {
      const k = SPEAK_KIND[kind] || SPEAK_KIND.s_q11;
      const tep = (Array.isArray(audioFiles) ? audioFiles : []).map(safeAudioFile);
      const nghe = tep.some(Boolean);
      const amThanh = i => (nghe ? (tep[i] ? ` Audio file of this part: "${tep[i]}".` : ' (No recording for this part: judge it from the transcript only.)') : '');
      const coWhisper = (parts || []).some(p => p && p.asr === 'whisper');
      const coGemini = (parts || []).some(p => p && p.asr === 'gemini');
      // Đọc to: bản chữ gần như không khớp đoạn văn và phần lớn chữ nghe được không có trong bài thì là máy không nghe ra (micro), không phải đọc sai cả bài
      const khongNgheRa = p => {
        if (kind !== 's_q12' || !passage) return '';
        const u = Core.readingUnheard(passage, p && p.transcript);
        return u.unheard ? ` WARNING: this transcript matches the original text only ${u.pct}% and most of its words are not in the text at all. The recognizer almost certainly could NOT understand the recording (bad microphone, very quiet or muffled audio) or invented text; the learner did NOT read a different text. Do not grade it as misreading and do not give feedback about reading a wrong text: this part cannot be judged, so give it score 0, set reading_check to [], and say clearly in summary_vi that the machine could not understand the recording and the learner should record again (check the microphone).` : '';
      };
      // Số liệu nói do Whisper (chạy trên máy) đo từ bản ghi thật: tốc độ, khoảng lặng, từ đệm, từ nghe chưa rõ.
      const soLieu = p => {
        const s = p && p.speech;
        if (!s || typeof s !== 'object') return '';
        const lang = (s.khoangLang || []).slice(0, 8).map(x => (x.sau ? 'after "' + String(x.sau).slice(0, 30) + '" ' : Number.isFinite(Number(x.luc)) ? 'at ' + Number(x.luc) + 's for ' : '') + (Number(x.giay) || 0) + 's');
        const ro = (s.tuChuaRo || []).slice(0, 12).map(x => String(x.w).slice(0, 30));
        const sot = (Array.isArray(s.boSot) ? s.boSot : []).slice(0, 6).filter(b => b && Number.isFinite(Number(b.tu)) && Number.isFinite(Number(b.den))).map(b => Number(b.tu) + '-' + Number(b.den) + 's');
        return ` Speech measurements from the recording: speaking time ${Number(s.giayNoi) || 0}s, ${Number(s.soTu) || 0} words, ${Number(s.tuMoiPhut) || 0} words/minute, long pauses (>=1s): ${lang.length ? lang.join('; ') : 'none'}, fillers: ${(s.tuDem || []).length ? (s.tuDem || []).slice(0, 15).join(', ') : 'none'}, words recognized with LOW confidence (possibly unclear pronunciation): ${ro.length ? ro.join(', ') : 'none'}.` +
          (sot.length ? ` The recording HAS speech at ${sot.join(', ')} but the recognizer produced no text there: do NOT treat these spans as pauses, silence or skipped content, do not lower scores for words missing there, and only say (with "có thể") that this part may have been unclear.` : '') +
          (s.bangHep === true
            ? (p.asr === 'gemini'
              // Gemini vẫn nghe tốt micro kiểu điện thoại (thử 29/11: khớp 99%), chỉ các âm cao là khó chắc chắn
              ? ' The microphone recorded telephone-quality audio (nothing above about 3.4 kHz), so high sounds like s, sh, t, f and word endings (-s, -ed) are hard to hear. The transcript is otherwise usually reliable: judge it normally, but do not mark an error ONLY because of a missing or wrong -s/-ed/-t ending or an s/sh/f/th sound; at most mention such a case as "có thể" and suggest checking it with a better microphone.'
              : ' The microphone recorded telephone-quality audio (nothing above about 3.4 kHz, typical of a Bluetooth headset in hands-free mode), so sounds like s, sh, t, f are lost and the transcript is UNRELIABLE: do not judge pronunciation, word endings or missing words from it; grade mainly what is clearly there and say in summary_vi that the microphone quality made the transcript unreliable.')
            : '');
      };
      return `${nghe ? AUDIO_HEAD : HEAD}
You are an experienced TOEIC Speaking rater and a supportive tutor for a Vietnamese learner.${nghe ? '\n' + NGHE_GIONG : ''}
${coGemini
    ? 'The transcript was produced by Gemini listening to the actual recording, instructed to write exactly what was said and keep every mistake and filler, but it may still occasionally smooth over an error or mishear a non-native accent. Each part may include speech measurements taken from the loudness of the recording (speaking time, pauses) and words the listener was unsure about; use them for concrete feedback on fluency, pace and pauses, and treat unsure words as POSSIBLE pronunciation problems (say "có thể", never state it as certain).'
    : coWhisper
    ? 'The transcript was produced by Whisper (small English model running locally) from the actual recording. It often drops fillers like "um", "uh", and it can mishear a non-native accent or invent words (for example phone numbers that make no sense in context), so a strange word may be a recognition error rather than the learner\'s mistake. Each part may include speech measurements; use them for concrete feedback on fluency, pace and pauses, and treat low-confidence or nonsensical words as POSSIBLE pronunciation problems (say "có thể", never state it as certain).'
    : 'You only get an automatic speech-to-text transcript. It may contain recognition errors; a word that looks misrecognized can hint at unclear pronunciation, so mention such cases carefully as possible pronunciation issues.'}
Task type: ${k.desc}
${kind === 's_q12' && passage ? 'Original text the learner had to read aloud: """' + passage + '"""' : ''}
${kind === 's_q810' && info ? 'Information shown to the learner (document "' + info.title + '"):\n"""' + (info.lines || []).join('\n') + '"""' + (info.caller ? '\nThe caller said first: "' + info.caller + '"' : '') : ''}
${intro ? 'Intro: """' + intro + '"""' : ''}
${parts.map((p, i) => {
  if (kind === 's_q12') return `Part ${i + 1}. Task: read the text aloud. Time limit: ${p.seconds} seconds.${amThanh(i)} Transcript: """${p.transcript || '(no speech recognized)'}"""` + soLieu(p) + khongNgheRa(p);
  if (kind === 's_q34') return `Part ${i + 1} (Question ${i + 3}). Task: describe the picture in detail. Picture description (desc_en — the ONLY reference truth of what is in the picture): """${p.desc_en || ''}""" Time limit: ${p.seconds} seconds.${amThanh(i)} Transcript: """${p.transcript || '(no speech recognized)'}"""` + soLieu(p);
  return `Part ${i + 1}. Question: """${p.question}""" Time limit: ${p.seconds} seconds.${amThanh(i)} Transcript: """${p.transcript || '(no speech recognized)'}"""` + soLieu(p);
}).join('\n')}
${recurring && recurring.length ? 'Mistake types from earlier attempts: ' + JSON.stringify(recurring) : ''}
${nghe && kind === 's_q12' ? READ_AUDIO_RATE + ' ' + ETS_READ_AUDIO : k.rate + ' ' + (kind === 's_q12' ? ETS_LEVELS.s_q12 : kind === 's_q11' ? ETS_LEVELS.s_q11 : ETS_LEVELS.s3) + (nghe ? ' ' + DELIVERY_RULE : '')} ${FAIR_RATING}
Return a JSON object:
{${nghe ? '"heard": true or false (false only if you could not open or hear the audio files), ' : ''}"parts": [{${nghe && kind === 's_q12' ? '"pronunciation": 0-3, "intonation_stress": 0-3, ' : ''}"score": number, "score_max": ${k.max}, "comment_vi": string${nghe ? ' (mention what you heard in the delivery, not only the words)' : ''}, "better_answer": ${k.better}${nghe ? ', "delivery": [{"t": second in THIS part\'s audio where it happens (number), "type": "pronunciation" | "intonation" | "stress" | "fluency", "note_vi": what you heard and how to fix it, in Vietnamese, with IPA for sounds}] (max 10, most important first, only things you actually heard)' : ''}}] (one per part, same order),
 "summary_vi": 2-3 Vietnamese sentences,
 "issues": [{"quote": text from the transcript, "fix": corrected English, "why_vi": short Vietnamese explanation}] (max 8${kind === 's_q12' ? '; may be empty' : ''}),
${nghe ? '' : ' "pronunciation_hints_vi": [Vietnamese notes about words that may have been mispronounced],'}${kind === 's_q12' ? `
 "reading_check": [{"word": word or short phrase from the original text, "heard": what the transcript shows instead ("" if it was skipped), "note_vi": short Vietnamese pronunciation tip}] (max 10, most important first),
 "intonation_vi": [2-3 Vietnamese tips about pausing, stress and intonation for THIS text${nghe ? ', based on what you heard in the recording' : ''}, e.g. where to pause, rising/falling tone in the list and the question],` : ''}
 "tips_vi": [2-3 concrete Vietnamese tips],${coWhisper || coGemini ? `
 "fluency_vi": [2-4 Vietnamese notes on pace (words/minute; natural TOEIC answers are roughly 110-150), long pauses and fillers, based ONLY on the measurements given${nghe ? ' and what you heard in the recording' : ''}],` : ''}
 "recurring": [short English labels of mistake types]}`;
    },
    validate: (out, input) => {
      out.fluency_vi = arr(out.fluency_vi).filter(isStr).slice(0, 5);
      out.parts = arr(out.parts);
      need(out.parts.length === input.parts.length && out.parts.every(p => p && typeof p.score === 'number'), 'Số phần chấm không khớp');
      const max = (SPEAK_KIND[input.kind] || SPEAK_KIND.s_q11).max;
      out.parts.forEach(p => { if (typeof p.score_max !== 'number' || p.score_max <= 0) p.score_max = max; p.score = Math.max(0, Math.min(p.score_max, p.score)); });
      out.issues = arr(out.issues); out.tips_vi = arr(out.tips_vi); out.pronunciation_hints_vi = arr(out.pronunciation_hints_vi); out.recurring = arr(out.recurring);
      if (input.kind === 's_q12') { out.reading_check = arr(out.reading_check).filter(x => x && isStr(x.word)); out.intonation_vi = arr(out.intonation_vi); }
      // Có nghe giọng: dẫn chứng theo mốc giây; Q1–2 có hai điểm riêng (phát âm; ngữ điệu và trọng âm), điểm câu là trung bình
      const nghe = (Array.isArray(input.audioFiles) ? input.audioFiles : []).some(x => safeAudioFile(x));
      out.ngheGiong = nghe && out.heard !== false;
      delete out.heard;
      const kep = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
      out.parts.forEach(p => {
        p.delivery = arr(p.delivery).filter(x => x && isStr(x.note_vi)).slice(0, 12).map(x => ({
          t: Number.isFinite(Number(x.t)) && x.t !== null && x.t !== '' ? kep(Math.round(Number(x.t) * 10) / 10, 0, 600) : null,
          type: DELIVERY_TYPES.includes(x.type) ? x.type : 'pronunciation',
          note_vi: String(x.note_vi).trim().slice(0, 400),
        }));
        if (!p.delivery.length) delete p.delivery;
        if (input.kind === 's_q12') {
          const pr = Number(p.pronunciation), it = Number(p.intonation_stress);
          if (out.ngheGiong && p.pronunciation !== undefined && p.intonation_stress !== undefined && Number.isFinite(pr) && Number.isFinite(it)) {
            p.pronunciation = kep(Math.round(pr * 2) / 2, 0, 3);
            p.intonation_stress = kep(Math.round(it * 2) / 2, 0, 3);
            p.score_max = 3;
            p.score = Math.round((p.pronunciation + p.intonation_stress)) / 2;
          } else { delete p.pronunciation; delete p.intonation_stress; }
        }
      });
      return out;
    },
  },

  grade_flow_retell: {
    tier: 'strong',
    audio: true, // server gắn bản ghi (audioFiles[0]) qua NgheGemini.ganBanGhi để Gemini nghe giọng giống grade_speaking
    prompt: ({ projectName, flowTitle, flowTitleEn, steps, retell_en, transcript, asr, speech, audioFiles }) => {
      const tep = (Array.isArray(audioFiles) ? audioFiles : []).map(safeAudioFile).filter(Boolean);
      const audioFile = tep[0] || null;
      const nghe = Boolean(audioFile);
      const stepList = arr(steps).slice(0, 12).map((s, idx) => {
        const o = {
          order: idx + 1,
          id: String((s && s.id) || ('s' + (idx + 1))),
          en: String((s && s.en) || '').trim().slice(0, 320),
        };
        if (s && isStr(s.code)) o.code = s.code.trim().slice(0, 120);
        return o;
      });
      const soLieu = () => {
        if (!speech || typeof speech !== 'object') return '';
        const lang = (speech.khoangLang || []).slice(0, 6).map(x => (Number(x.giay) || 0) + 's');
        const ro = (speech.tuChuaRo || []).slice(0, 10).map(x => String(x.w).slice(0, 30));
        return `\nSpeech measurements: ${Number(speech.giayNoi) || 0}s speaking, ${Number(speech.soTu) || 0} words, ${Number(speech.tuMoiPhut) || 0} wpm, long pauses: ${lang.length ? lang.join(', ') : 'none'}, low-confidence words: ${ro.length ? ro.join(', ') : 'none'}.`;
      };
      const asrNote = asr === 'gemini'
        ? 'The transcript below was generated by Gemini listening to the recording (may still have minor transcription slips).'
        : asr === 'whisper'
          ? 'The transcript below was generated locally by Whisper (may mishear technical terms or drop fillers; do not penalize obvious ASR misspellings of technical terms when the intended concept is clear).'
          : 'The learner provided the transcript below (typed or transcribed).';
      return `${nghe ? AUDIO_HEAD : HEAD}
You are a senior software engineer and supportive English speaking coach helping a Vietnamese final-year student practice explaining a project architecture flow in English for a software engineering internship interview.${nghe ? '\n' + NGHE_GIONG : ''}
Project: "${String(projectName || '').slice(0, 120)}"
Flow: "${String(flowTitleEn || flowTitle || '').slice(0, 160)}"${flowTitle && flowTitleEn && flowTitle !== flowTitleEn ? ' (' + String(flowTitle).slice(0, 160) + ')' : ''}
Expected flow steps in correct order (use exact "id" values in covered_steps and missing_steps):
${JSON.stringify(stepList)}
Reference sample retelling (for context only — NEVER require memorization; accept any clear explanation in the learner's own words):
"""${String(retell_en || '').slice(0, 1800)}"""
${nghe ? `Audio file of the learner's retelling: "${audioFile}".` : asrNote}
Learner's transcript:
"""${String(transcript || '(no speech recognized)').slice(0, 3000)}"""${soLieu()}
GRADING RULES:
- Judge understanding and clarity, not verbatim memorization. A step counts in "covered_steps" if the learner communicated its core action/idea even in simpler words or without naming exact filenames.
- Put any step ID that was skipped or fundamentally misstated in "missing_steps". Every ID in "covered_steps" and "missing_steps" MUST come from the expected steps list above and must NOT overlap.
- Set "wrong_order" to true ONLY if the learner narrated major steps in a genuinely backwards or confusing sequence; minor harmless reordering or brief recaps keep "wrong_order": false.
- "english_fixes": up to 6 concrete, helpful fixes [{"said": exact short phrase from learner, "better": natural interview-ready English phrasing, "why_vi": short Vietnamese explanation}]. Keep empty [] if English is already clean.
- "score": integer 1-5 (5 = all/nearly all steps clear in right order with solid English; 4 = good flow with at most 1 small omission or minor English slips; 3 = understandable overall but missed 1-2 key steps or phrasing was hesitant/awkward; 2 = missed several key steps or major ordering/clarity problems; 1 = very brief, off-topic, or barely intelligible).
- "model_en": a concise, natural spoken English model retelling (about 60-110 words) that covers every step smoothly in interview style.
- "comment_vi": 2-4 friendly, concrete Vietnamese sentences praising what was explained well, noting any missed steps or ordering issues, and giving 1 actionable tip${nghe ? ' (including a brief note on delivery/clarity you heard)' : ''}.
Return ONLY a JSON object:
{${nghe ? '"heard": true or false (false only if you could not open or hear the audio file), ' : ''}"missing_steps": [step id], "wrong_order": boolean, "covered_steps": [step id], "english_fixes": [{"said": string, "better": string, "why_vi": string}], "score": integer 1-5, "model_en": string, "comment_vi": string}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Thiếu kết quả chấm kể luồng dự án');
      need(Array.isArray(out.missing_steps) && Array.isArray(out.covered_steps), 'Thiếu danh sách bước đã kể hoặc bị sót');
      need(typeof out.wrong_order === 'boolean', 'Thiếu trạng thái wrong_order');
      need(isInt(out.score, 1, 5), 'Điểm kể luồng phải là số nguyên 1–5');
      need(isStr(out.model_en) && isStr(out.comment_vi), 'Thiếu bản kể mẫu hoặc nhận xét');
      const validIds = new Set(arr(input && input.steps).map(s => String((s && s.id) || '')).filter(Boolean));
      const cleanIds = list => Array.from(new Set(
        arr(list).filter(isStr).map(x => x.trim()).filter(id => !validIds.size || validIds.has(id))
      ));
      const covered_steps = cleanIds(out.covered_steps);
      const coveredSet = new Set(covered_steps);
      const missing_steps = cleanIds(out.missing_steps).filter(id => !coveredSet.has(id));
      const english_fixes = arr(out.english_fixes)
        .filter(x => x && typeof x === 'object' && isStr(x.said) && isStr(x.better) && isStr(x.why_vi))
        .slice(0, 8)
        .map(x => ({
          said: x.said.trim().slice(0, 300),
          better: x.better.trim().slice(0, 300),
          why_vi: x.why_vi.trim().slice(0, 400),
        }));
      const nghe = (Array.isArray(input && input.audioFiles) ? input.audioFiles : []).some(x => safeAudioFile(x));
      return {
        missing_steps,
        wrong_order: out.wrong_order,
        covered_steps,
        english_fixes,
        score: out.score,
        model_en: out.model_en.trim(),
        comment_vi: out.comment_vi.trim(),
        ngheGiong: nghe && out.heard !== false,
      };
    },
  },

  interview_ask: {
    tier: 'fast',
    prompt: ({ card, lang, avoid, level, step, history }) => {
      const lvl = normLevel(level);
      const st = normStep(step, lvl);
      const roleDesc = isCppTrack(card) ? 'for ' + CPP_ENDAVA_ROLE + '.'
        : isOopTrack(card)
          ? 'for a C++ / software engineering internship in Vietnam.'
          : 'for a mobile developer internship (React Native / Android) in Vietnam.';
      return `${HEAD}
You are a friendly, patient technical interviewer ${roleDesc}
Interview language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
${INTERVIEW_LEVEL_GUIDE[lvl]}
${INTERVIEW_STEP_GUIDE[st]}${oopCppRule(card)}
Base the question strictly on this knowledge card and do not go beyond it:
${JSON.stringify(cardRefObj(card, true))}${avoid && avoid.length ? '\nDo not repeat these questions asked before: ' + JSON.stringify(avoid.slice(-8)) : ''}${historyForAsk(history)}
Return a JSON object: {"question": string}`;
    },
    validate: out => { need(out && isStr(out.question), 'Thiếu câu hỏi'); return out; },
  },

  interview_reply: {
    tier: 'fast',
    prompt: ({ card, lang, turns, followupsLeft, level, step, maxStep, history }) => {
      const lvl = normLevel(level);
      const curStep = normStep(step, lvl);
      const cap = isInt(Number(maxStep), 1, 4) ? Number(maxStep) : (lvl === 'easy' ? 3 : 4);
      const left = Math.max(0, Number(followupsLeft) || 0);
      const canFollow = left > 0 && !(lvl === 'easy' && curStep >= cap);
      const nextStep = Math.min(cap, curStep + 1);
      const roleDesc = isCppTrack(card) ? 'for ' + CPP_ENDAVA_ROLE + '.'
        : isOopTrack(card)
          ? 'for a C++ / software engineering internship.'
          : 'for a mobile developer internship.';
      return `${HEAD}
You are a friendly, supportive technical interviewer ${roleDesc} Language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
${INTERVIEW_LEVEL_GUIDE[lvl]}
Current ladder step just answered: ${INTERVIEW_STEP_GUIDE[curStep]}${oopCppRule(card)}
Knowledge card for this question (reference for checking facts, NOT a checklist the answer must cover): ${JSON.stringify(cardRefObj(card, true))}${historyForReply(history, lang)}
${interviewGrading('knowledge card')}
Conversation for this question so far:
${turns.map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}
Follow-ups left: ${left}. Maximum step allowed for this difficulty: ${cap}/4.
${canFollow
    ? `Decision rule:
- If you should climb to the next ladder step (${INTERVIEW_STEP_GUIDE[nextStep]}) OR gently clarify an incomplete/vague answer: set "action": "followup", give 1 short encouraging sentence in "feedback" WITHOUT giving the full answer, ask ONE follow-up in "followup"${lvl === 'easy' ? ' (STRICT for EASY: max 2 short sentences, ONE single idea only, never ask complex trade-offs; if already at step 2 and the candidate answered clearly or struggled, prefer action="done")' : ''}, and set "review": null.
- Otherwise (if the candidate answered well enough to wrap up this card${lvl === 'easy' ? ' at step 2-3' : ''}): set "action": "done", "followup": "", and fill "review" completely.`
    : `Follow-ups left is 0 (or maximum ladder step reached). You MUST set "action": "done", "followup": "", give 1-2 encouraging sentences in "feedback", and fill "review" completely.`}
${explainRules(lang, lvl)}
${REVIEW_SPEC(lang !== 'en', codeLangFor(card))}
Return a JSON object: {"feedback": string, "action": "followup" or "done", "followup": string (empty when done), "review": null or review object}`;
    },
    validate: (out, input) => validateInterviewReply(out, input),
  },

  // Luyện thẻ CV (#/phong-van-cv/luyen): người học trả lời một câu hỏi phỏng vấn (tiếng Anh hoặc tiếng Việt), chấm 1 lượt.
  // 3/12/2026 (người học ôn gấp cho Endava): chữa từng lỗi chi tiết (mistakes), câu trả lời mẫu đủ cả tiếng Anh và tiếng Việt.
  // 4/12/2026: chấm từng ý chính của thẻ (ideas). Đã thử model mạnh: chất lượng ngang model nhanh nhưng 61 giây so với 19 giây, nên giữ fast.
  grade_cv_answer: {
    tier: 'fast',
    // Thẻ track cpp: vai C++ Intern Endava (nhóm CSCF). Thẻ jd-*: chủ đề theo JD (C, Linux, mạng, SIP/IMS/Diameter, hành vi).
    prompt: ({ card, answer, lang }) => {
      const c = card || {};
      const cpp = isCppTrack(c);
      const jd = isJdCard(c);
      const hr = isHrCard(c);
      // Người học trả lời tiếng nào thì nhận xét, chữa lỗi bằng tiếng đó (C.answerLang ở client); câu mẫu luôn có cả hai tiếng
      const vi = lang === 'vi';
      const LN = vi ? 'Vietnamese' : 'English';
      const ref = cardRefObj(c, true);
      if (cpp && isStr(c.example)) ref.example = c.example.slice(0, 900);
      if (isStr(c.answer_vi)) ref.answer_vi = c.answer_vi.slice(0, 1200);
      const codeLang = codeLangFor(c);
      const intro = cpp
        ? `You are a friendly senior engineer interviewing a Vietnamese final-year student for ${CPP_ENDAVA_ROLE}. ${jd ? jdScopeRule(c) : 'The question checks C++ knowledge (C++17/20), not the student\'s projects.\n' + CPP_ONLY_RULE + cppFocusRule(c)}`
        : `You are a friendly senior engineer interviewing a Vietnamese final-year student for a Software Engineer Intern role (Motorola Solutions). The question is about a technology or project on the student's CV.`;
      const refHead = cpp
        ? 'Reference card (core facts for this question; its "key_points" are the grading rubric, see IDEA CHECK):'
        : "Reference card (facts about the student's real projects and the technology; its \"key_points\" are the grading rubric, see IDEA CHECK):";
      const kps = (Array.isArray(c.key_points) ? c.key_points : []).filter(isStr).slice(0, 8);
      const factRule = hr
        ? '- Never invent experiences, numbers or projects; personal details the student did not give stay as [your detail].'
        : cpp
          ? '- Correct standard knowledge that is not on the card still counts as correct (a bonus, never a deduction).'
          : "- Never invent facts about the student's projects beyond the reference card.";
      const levelRule = cpp && !hr
        ? '- Grade at INTERN level: expect the core idea, correct use of the main terms and a simple example or use case; do not expect expert details such as exact standard wording, internals or rare edge cases.\n'
        : '';
      const betterRule = hr
        ? '"better_answer_en": a short spoken answer (60-100 words) built from the student\'s answer plus the reference card, first person, clear structure (STAR for stories), written in ' + EASY_EN + '. Do NOT invent projects, jobs, numbers or experience; write [your detail] where needed.'
        : cpp
          ? '"better_answer_en": a short spoken answer (50-90 words) the student could say in the interview, built from the student\'s answer plus the reference card: it must cover EVERY key point of the idea check in a natural order, then a short use case or tiny code idea in words. Write it in ' + EASY_EN + '. Do NOT invent projects, jobs or experience the student did not mention.'
          : '"better_answer_en": a short spoken answer (50-90 words) the student could say in the interview, built from the student\'s answer plus the reference card, covering EVERY key point of the idea check, first person when talking about the student\'s projects. Write it in ' + EASY_EN + ' (say what the code does instead of reading file paths or function names aloud). Use only facts from the reference card.';
      return `${HEAD}
${intro}
The student answered in ${vi ? 'VIETNAMESE (grade the knowledge only; do not judge English)' : 'ENGLISH'}. Both languages are allowed in this practice: never lower the score because of the language chosen.
Write every explanation field (ideas.point, ideas.explain_vi, mistakes.why_vi, mistakes.fix_vi, comment_vi) in ${LN}, the language the student used.
Interview question: "${String(c.question || c.concept || '').slice(0, 400)}"
${isStr(c.question) ? 'Judge the answer against exactly what this question asks: a reference point the question does not ask for is a bonus, never a missing idea (status "extra" in the idea check).\n' : ''}${refHead}
${JSON.stringify(ref)}
Student's answer:
"""${String(answer || '').slice(0, 3000)}"""
GRADING RULES (grade by meaning, not rigid wording; the learner prefers clear, encouraging mentoring):
- Judge understanding by meaning, not wording: accept the student's own words, everyday analogies, Vietnamese/English mixing, informal terms, typos and speech-to-text errors. An idea counts as "ok" as soon as the core meaning is right at intern level; only mark "partial" when an essential piece of what was asked is unclear or half-stated, and "wrong" only for real technical errors.
${levelRule}${factRule}
IDEA CHECK (keep feedback focused and easy to read):
${kps.map((k, i) => `  ${i + 1}. ${k}`).join('\n')}
- "ideas": exactly ${kps.length || 'one'} item(s), one per key point above, same order. Each item:
  {"point": the idea in 4-12 ${LN} words (keep English technical terms),
   "status": "ok" (core meaning stated clearly enough) | "partial" (only mentioned vaguely or misses half of what was asked) | "missing" (not in the answer) | "wrong" (the student said something factually incorrect about it) | "extra" (the question clearly does not ask for it and the student did not say it: still teach it briefly, it never lowers the score),
   "said": the exact phrase from the student's answer about this idea, copied word for word (max 20 words); "" when missing,
   "explain_vi": 2-3 short, plain, readable ${LN} sentences: confirm briefly what was right for ok, or for partial/missing/wrong explain the core idea directly, WHY it matters (what goes wrong without it), and one concrete use case. Gloss English terms the first time,
   "say_en": ONE sentence to say this idea in the interview, in ${EASY_EN}}.
- "score": integer 1-5, consistent with the idea check (5 = every asked idea ok in meaning; 4 = core ideas right with at most one partial or small imprecision; 3 = about half the ideas (a partial counts as half), or one important idea missing/vague; 2 = mostly wrong or very vague, small correct piece; 1 = empty, off-topic, "I don't know" or wrong).
- ${MISTAKES_SPEC(codeLang, vi)}
  In this task "mistakes" is ONLY for statements the student actually SAID that are factually wrong or would mislead the interviewer ("said" must be non-empty; kind "wrong" or "vague"), with a code example when it helps. Missing or incomplete ideas are already explained in "ideas": never repeat them here. Usually 0-2 items; [] when nothing said is wrong.
  Explain each mistake warmly and concretely in plain ${LN} without academic jargon (${vi ? '"chưa đủ ý"' : '"not complete"'} alone is not an explanation).
- "english_fixes": ${vi ? '[] (the student answered in Vietnamese)' : 'up to 4 fixes [{"said": exact short phrase from the answer, "better": natural interview English in ' + EASY_EN + ', "why_vi": short Vietnamese reason}]; [] if the English is fine or the answer is empty'}.
- "fixed_answer": the student's own answer lightly edited in ${LN} (same language and voice they used), keeping every correct phrase they wrote, fixing any wrong statement, and weaving in the missing key idea(s) smoothly so they see how close they were; "" if empty, off-topic, or "I don't know".
- ${betterRule}
- "better_answer_vi": ${VI_ANSWER_RULE}.
- "comment_vi": 1-2 short, encouraging, concrete ${LN} sentences: the overall verdict and the ONE thing to tighten first.
${explainRules(vi ? 'vi' : 'en', 'medium')}
Return ONLY a JSON object:
{"score": integer 1-5, "ideas": [{"point": string, "status": "ok"|"partial"|"missing"|"wrong"|"extra", "said": string, "explain_vi": string, "say_en": string}], "mistakes": [{"said": string, "kind": string, "why_vi": string, "fix_vi": string, "fix_en": string, "example": string}], "english_fixes": [{"said": string, "better": string, "why_vi": string}], "fixed_answer": string, "better_answer_en": string, "better_answer_vi": string, "comment_vi": string}`;
    },
    validate: out => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Thiếu kết quả chấm');
      const score = Math.round(Number(out.score));
      need(isInt(score, 1, 5), 'Điểm phải là số nguyên 1–5');
      need(isStr(out.better_answer_en) && isStr(out.comment_vi), 'Thiếu câu trả lời mẫu hoặc nhận xét');
      need(isStr(out.better_answer_vi), 'Thiếu câu trả lời mẫu tiếng Việt');
      const strs = (v, n, len) => arr(v).filter(isStr).map(x => x.trim().slice(0, len)).filter(Boolean).slice(0, n);
      const mistakes = cleanMistakes(out.mistakes);
      const ideas = cleanIdeas(out.ideas);
      const weakIdeas = ideas.filter(x => x.status !== 'ok' && x.status !== 'extra');
      if (score <= 3) need(mistakes.length > 0 || weakIdeas.length > 0, 'Điểm dưới 4 phải chỉ ra ít nhất một lỗi hoặc ý còn thiếu kèm giải thích');
      return {
        score: capScoreByIdeas(score, ideas),
        // Ý đã đúng: lấy từ bảng từng ý; kết quả kiểu cũ (covered_vi) vẫn đọc được
        covered: ideas.length ? ideas.filter(x => x.status === 'ok').map(x => x.point).slice(0, 8) : strs(out.covered_vi !== undefined ? out.covered_vi : out.covered, 6, 200),
        ideas,
        mistakes,
        // missing: tóm tắt ý cần sửa (tiếng Việt) để lưu vào lịch ôn của thẻ; wrong để bản cũ còn đọc được
        missing: weakIdeas.map(x => x.point).concat(mistakes.map(m => m.fix_vi || m.why_vi)).filter(Boolean).slice(0, 4),
        wrong: [],
        english_fixes: arr(out.english_fixes)
          .filter(x => x && typeof x === 'object' && isStr(x.said) && isStr(x.better))
          .slice(0, 4)
          .map(x => ({ said: x.said.trim().slice(0, 300), better: x.better.trim().slice(0, 300), why_vi: isStr(x.why_vi) ? x.why_vi.trim().slice(0, 300) : '' })),
        fixed_answer: isStr(out.fixed_answer) ? out.fixed_answer.trim().slice(0, 2000) : '',
        better_answer_en: out.better_answer_en.trim().slice(0, 1500),
        better_answer_vi: out.better_answer_vi.trim().slice(0, 2000),
        comment_vi: out.comment_vi.trim().slice(0, 600),
      };
    },
  },

  // Phỏng vấn thử Endava như thật (#/phong-van-cv/thu): người phỏng vấn trung lập, không chữa bài giữa chừng,
  // hỏi vặn khi câu trả lời mơ hồ/sai, rồi chuyển câu. Nói bằng đúng tiếng người học vừa dùng (lang theo C.answerLang).
  mock_reply: {
    tier: 'fast',
    prompt: ({ card, turns, followupsLeft, lang, nextQuestion }) => {
      const c = card || {};
      const vi = lang === 'vi';
      const hr = isHrCard(c);
      const closing = c.id === 'jd-hr-questions';
      const left = Math.max(0, Math.round(Number(followupsLeft) || 0));
      const next = isStr(nextQuestion) ? nextQuestion.trim().slice(0, 300) : '';
      const nextRule = next
        ? `"next_question": the next interview question, asked naturally in ${vi ? 'Vietnamese (keep standard English technical terms)' : 'English'}. Keep exactly its meaning and scope, add no hints: "${next}"`
        : '"next_question": "" (this was the last question)';
      return `${HEAD}
You are a real engineer from the team, running a realistic interview for ${CPP_ENDAVA_ROLE}. The candidate is a Vietnamese final-year student.
Behave exactly like a real interviewer in the middle of the interview:
- Neutral and polite. NEVER teach, NEVER give or hint the correct answer, NEVER say whether the answer was right or wrong, no praise beyond a short neutral acknowledgement ("Okay.", "I see, thanks.", ${vi ? '"Ừ, cảm ơn em."' : '"Alright."'}).
- The candidate may answer in English or Vietnamese. Speak ${vi ? 'VIETNAMESE (the candidate just answered in Vietnamese; keep English technical terms)' : 'ENGLISH'}.
Reference card for the current question (for you only, never quote it): ${JSON.stringify(cardRefObj(c, true))}
${c.track === 'cv' ? "This question is about a project on the candidate's own CV; the card holds the real facts of that project. Follow-ups stay on that project (how it works, why it was built that way, a problem they solved); never invent details about it.\n" : ''}${/^jd-(net|sip|ims|dia)-/.test(String(c.id || '')) ? 'This topic is only a plus in the JD: any follow-up stays at the basic level of the card, never deeper protocol details.\n' : ''}${/^(jd-linux|cpp-tools)-/.test(String(c.id || '')) ? 'This is a command question: a follow-up may ask for the exact command or option the candidate would type.\n' : ''}${/^cpp-algo-/.test(String(c.id || '')) ? 'This is an algorithm question: a follow-up may ask for the time or space complexity, or what happens on an edge case.\n' : ''}Conversation for the current question:
${(turns || []).map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + String(t.text || '').slice(0, 1500)).join('\n')}
Follow-ups left for this question: ${left}.
Decide "action":
${closing
    ? '- This is the closing "Do you have any questions for us?". If the candidate asked questions, answer them briefly in general terms WITHOUT inventing specific facts about Endava, the team, salary or the project (say the team will share details later if needed). Then "action": "next".'
    : `- "followup" ONLY if follow-ups left > 0 AND the answer is vague, partly wrong, too short, or misses the core of the question${hr ? ' (for behavioral questions: ask for one concrete example or detail, STAR style)' : ' (ask "why", ask for a concrete example or small code idea, or neutrally challenge the doubtful part, e.g. "What would happen if ...?")'}. Ask ONE short question (max 2 sentences) about the SAME topic, no new topic.
- "next" if the answer is good enough, if follow-ups left is 0, or if the candidate says they do not know (do not insist, move on kindly).`}
Fields:
- "say": what you say now. For "followup": the follow-up question. For "next": a short neutral acknowledgement (max 10 words)${closing ? ' plus your brief answers to their questions, then a polite closing sentence' : ''}.
- ${nextRule}
Return ONLY a JSON object: {"action": "followup" or "next", "say": string, "next_question": string}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Thiếu phản hồi của người phỏng vấn');
      const left = Math.max(0, Math.round(Number(input && input.followupsLeft) || 0));
      let action = out.action === 'followup' ? 'followup' : 'next';
      if (left <= 0 || (input && input.card && input.card.id === 'jd-hr-questions')) action = 'next';
      const say = isStr(out.say) ? out.say.trim().slice(0, 1200) : '';
      if (action === 'followup') need(say, 'Thiếu câu hỏi vặn');
      const hasNext = isStr(input && input.nextQuestion) && input.nextQuestion.trim();
      return {
        action,
        say,
        next_question: hasNext ? (isStr(out.next_question) ? out.next_question.trim().slice(0, 400) : '') || input.nextQuestion.trim() : '',
      };
    },
  },

  // Tổng kết buổi phỏng vấn thử: nhận xét chung như người phỏng vấn thật viết sau buổi, bằng tiếng Việt.
  mock_summary: {
    tier: 'fast',
    prompt: ({ items, minutes }) => `${HEAD}
You interviewed a Vietnamese final-year student for ${CPP_ENDAVA_ROLE} in a realistic mock interview (about ${Math.max(1, Math.round(Number(minutes) || 0))} minutes). They could answer in English or Vietnamese.
Per-question results (score 1-5 from a separate grader, and the grader's comment):
${(Array.isArray(items) ? items : []).slice(0, 14).map((it, i) => `${i + 1}. [${String(it.part || '')}] Q: ${String(it.question || '').slice(0, 200)}
   Answer language: ${it.lang === 'vi' ? 'Vietnamese' : 'English'} | Score: ${it.score || 'not answered'} | Comment: ${String(it.comment || '').slice(0, 300)}
   Answer: """${String(it.answer || '').slice(0, 700)}"""`).join('\n')}
Write honest, specific, encouraging feedback in Vietnamese, as the interviewer would write after the interview. Never invent facts that are not in the answers.
Return ONLY a JSON object:
{"verdict_vi": 2-3 sentences: would this performance likely pass an intern technical round and why,
 "strengths_vi": [2-3 short concrete strengths seen in the answers],
 "fix_first_vi": [3 concrete things to fix first, most important first, each naming the topic or question],
 "communication_vi": 1-2 sentences about clarity and structure of answers and about language use (English vs Vietnamese: if mostly Vietnamese, encourage moving the intro and simple answers to English, without blaming),
 "next_steps_vi": 2-3 sentences: what to review in the next days before the real interview}`,
    validate: out => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Thiếu tổng kết');
      need(isStr(out.verdict_vi), 'Thiếu nhận định chung');
      const strs = (v, n) => arr(v).filter(isStr).map(x => x.trim().slice(0, 400)).filter(Boolean).slice(0, n);
      return {
        verdict_vi: out.verdict_vi.trim().slice(0, 800),
        strengths_vi: strs(out.strengths_vi, 3),
        fix_first_vi: strs(out.fix_first_vi, 4),
        communication_vi: isStr(out.communication_vi) ? out.communication_vi.trim().slice(0, 600) : '',
        next_steps_vi: isStr(out.next_steps_vi) ? out.next_steps_vi.trim().slice(0, 800) : '',
      };
    },
  },

  // "Dự án của bạn": server gắn sẵn input.excerpt (đoạn code đã che bí mật) và input.project trước khi gọi prompt.
  interview_ask_project: {
    tier: 'fast',
    project: true,
    prompt: ({ project, excerpt, lang, avoid, level, step, history }) => {
      const lvl = normLevel(level);
      const st = normStep(step, lvl);
      return `${HEAD}
You are a senior engineer interviewing a candidate for a React Native / mobile developer internship in Vietnam. This part of the interview is about the candidate's OWN project "${project.name}", which they wrote themselves.
Interview language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
${INTERVIEW_LEVEL_GUIDE[lvl]}
${INTERVIEW_STEP_GUIDE[st]}
${project.readme ? 'Project README (excerpt):\n"""' + project.readme + '"""\n' : ''}${codeBlock(excerpt)}
Ask ONE question that a real interviewer would ask the author about this code, matching the difficulty and ladder step above:
- Easy / step 1: ask simply what a concrete function, state, or flow in this excerpt does (max 2 short sentences, ONE single idea).
- Medium / step 2-3: ask why it is designed this way, compare an alternative, or walk through a concrete input/flow.
- Hard / step 3-4: ask about edge cases, error handling, race conditions, security, testing, or scaling trade-offs.
Refer to concrete names (functions, classes, events, fields) that appear in the excerpt. Do not ask the candidate to recite code, and do not ask about things that are not in the excerpt or the README.${avoid && avoid.length ? '\nDo not repeat these questions asked before: ' + JSON.stringify(avoid.slice(-8)) : ''}${historyForAsk(history)}
Return a JSON object: {"question": string, "angle": short English label of the angle}`;
    },
    validate: out => { need(out && isStr(out.question), 'Thiếu câu hỏi'); return out; },
  },

  interview_reply_project: {
    tier: 'fast',
    project: true,
    prompt: ({ project, excerpt, lang, turns, followupsLeft, level, step, maxStep, history }) => {
      const lvl = normLevel(level);
      const curStep = normStep(step, lvl);
      const cap = isInt(Number(maxStep), 1, 4) ? Number(maxStep) : (lvl === 'easy' ? 3 : 4);
      const left = Math.max(0, Number(followupsLeft) || 0);
      const canFollow = left > 0 && !(lvl === 'easy' && curStep >= cap);
      const nextStep = Math.min(cap, curStep + 1);
      return `${HEAD}
You are a senior engineer interviewing a candidate about their OWN project "${project.name}" for a mobile developer internship. Language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
${INTERVIEW_LEVEL_GUIDE[lvl]}
Current ladder step just answered: ${INTERVIEW_STEP_GUIDE[curStep]}
${codeBlock(excerpt)}
The code above is the reference truth. If the candidate describes behaviour that contradicts the excerpt, point it out gently. If they talk about code outside the excerpt, accept plausible explanations but do not invent details about it.${historyForReply(history, lang)}
${interviewGrading('code excerpt')}
Conversation for this question so far:
${turns.map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}
Follow-ups left: ${left}. Maximum step allowed for this difficulty: ${cap}/4.
${canFollow
    ? `Decision rule:
- If the candidate's answer is vague/incomplete OR ready to climb to ${INTERVIEW_STEP_GUIDE[nextStep]}: set "action": "followup", give 1-2 encouraging sentences in "feedback" WITHOUT giving the full answer, ask ONE follow-up in "followup"${lvl === 'easy' ? ' (STRICT for EASY: max 2 short sentences, ONE single idea only; prefer action="done" once step 2 is covered)' : ''}, and set "review": null.
- Otherwise: set "action": "done", "followup": "", and fill "review" completely.`
    : `Follow-ups left is 0 (or maximum ladder step reached). You MUST set "action": "done", "followup": "", give 1-2 encouraging sentences in "feedback", and fill "review" completely.`}
${explainRules(lang, lvl)}
${REVIEW_SPEC(lang !== 'en', 'ts')}
For this project question, "missing" may also point out where the explanation contradicts the excerpt, and "example" may walk through one concrete flow of their own code.
Return a JSON object: {"feedback": string, "action": "followup" or "done", "followup": string (empty when done), "review": null or review object}`;
    },
    validate: (out, input) => validateInterviewReply(out, input),
  },

  interview_discuss: {
    // Bàn luận là lúc người học hỏi lại vì chưa hiểu: dùng model mạnh để giải thích tốt hơn (chậm hơn vài giây).
    tier: 'strong',
    project: true, // server tự kiểm: chỉ gắn excerpt nếu card.track === 'project'
    prompt: ({ card, lang, level, turns, review, discuss, excerpt, project }) => {
      const isProj = card && card.track === 'project';
      const mentorRole = isCppRole(card) ? 'senior C++ software engineer' : 'senior mobile engineer';
      const refBlock = isProj && excerpt
        ? `Candidate's project "${(project && project.name) || ''}" — ${codeBlock(excerpt)}`
        : 'Knowledge card (stay faithful to this reference and do not invent unrelated facts):\n' + JSON.stringify(cardRefObj(card, true));
      return `${HEAD}
You are a warm, patient ${mentorRole} mentoring a Vietnamese student right after an interview question.
Language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}. Difficulty level of this session: ${normLevel(level)}.${oopCppRule(card)}
${refBlock}
Interview Q&A just finished:
${(turns || []).map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}
${review ? 'Per-question review shown to candidate: ' + JSON.stringify({ good: review.good, missing: review.missing, example: review.example || undefined, model_answer: review.model_answer }) : ''}
Free discussion so far:
${(discuss || []).map(m => (m.role === 'user' ? 'Learner: ' : 'Mentor: ') + m.text).join('\n')}
${explainRules(lang, level)}
Code language for any example: ${isProj ? 'the language of the excerpt' : codeLangFor(card)}.
How to answer the learner's LATEST message:
- If it says they do not understand, asks to explain again or more simply, or asks for an example ("chưa hiểu", "không hiểu", "khó hiểu", "giải thích lại", "dễ hiểu hơn", "ví dụ"), the previous explanation FAILED. Switch to a completely different and simpler approach, never reuse the same wording, never add new terms: (1) one everyday-life analogy, (2) at most 4 numbered steps, (3) code only if they asked for code.
- If they ask for code, the main part of the reply is ONE fenced code block (at most 12 lines, short comments), followed by 1-2 sentences reading it line by line. No code inside sentences.
- If they ask for a summary ("tóm lại", "một câu"), answer in ONE sentence.
- Otherwise answer directly in 2-5 short sentences or bullets. Stay faithful to the reference card/code.
"follow_hint": ONE tiny check question that confirms understanding of the key idea (e.g. ${lang === 'en' ? '"So who checks the token: the app or the server?"' : '"Vậy ai kiểm tra token: app hay server?"'}), or "" if not needed.
Return a JSON object: {"reply": string, "follow_hint": string}`;
    },
    validate: out => {
      need(out && isStr(out.reply), 'Thiếu câu trả lời bàn luận');
      out.reply = out.reply.trim();
      out.follow_hint = isStr(out.follow_hint) ? out.follow_hint.trim() : '';
      return out;
    },
  },

  grammar_explain: {
    tier: 'fast',
    prompt: ({ topic }) => `${HEAD}
You are a supportive English grammar tutor for a Vietnamese student preparing for TOEIC Speaking & Writing.
Explain this grammar topic in clear, everyday Vietnamese (no dry academic jargon):
${JSON.stringify({ title: topic.title, group: topic.group, rule: topic.rule, example: topic.example, note: topic.note })}
Include:
- "summary_vi": 3-5 clear, memorable Vietnamese sentences explaining how the structure works and the key intuition.
- "examples": exactly 3 realistic workplace / business / TOEIC English examples, each with Vietnamese translation and a short note pointing out the structure used.
- "vietnamese_mistakes": 2-3 specific mistakes Vietnamese learners frequently make with this structure (wrong sentence, corrected sentence, short Vietnamese reason).
- "toeic_usage_vi": 2-3 concrete Vietnamese sentences on when and how to apply this structure in TOEIC Speaking & Writing.
Return a JSON object:
{"summary_vi": string,
 "examples": [{"en": string, "vi": string, "highlight": short note}],
 "vietnamese_mistakes": [{"wrong": string, "right": string, "why_vi": string}],
 "toeic_usage_vi": string}`,
    validate: out => {
      need(out && isStr(out.summary_vi) && isStr(out.toeic_usage_vi), 'Thiếu nội dung giải thích ngữ pháp');
      const examples = arr(out.examples)
        .filter(e => e && isStr(e.en) && isStr(e.vi))
        .slice(0, 4)
        .map(e => ({ en: e.en.trim(), vi: e.vi.trim(), highlight: isStr(e.highlight) ? e.highlight.trim() : '' }));
      need(examples.length >= 1, 'Thiếu ví dụ ngữ cảnh công sở');
      const mistakes = arr(out.vietnamese_mistakes)
        .filter(m => m && isStr(m.wrong) && isStr(m.right) && isStr(m.why_vi))
        .slice(0, 4)
        .map(m => ({ wrong: m.wrong.trim(), right: m.right.trim(), why_vi: m.why_vi.trim() }));
      need(mistakes.length >= 1, 'Thiếu lỗi người Việt hay mắc');
      return {
        summary_vi: out.summary_vi.trim(),
        examples,
        vietnamese_mistakes: mistakes,
        toeic_usage_vi: out.toeic_usage_vi.trim(),
      };
    },
  },

  grammar_practice: {
    tier: 'fast',
    prompt: ({ topic, difficulty, count, box, variant }) => {
      const isHard = difficulty === 'hard';
      const n = isInt(Number(count), 5, 7) ? Number(count) : 6;
      const b = isInt(Number(box), 1, 5) ? Number(box) : 1;
      const useCombine = Number(variant || 0) % 2 === 0;
      const diffGuide = isHard
        ? `DIFFICULTY: HARD (B2+ / C1 · TOEIC 850–950 level, Leitner Box ${b}/5).
- NO multiple-choice guessing! Every question demands active recall, subtle error analysis, or complex sentence production.
- Use longer realistic business/tech workplace sentences (16–28 words) with compound/complex clauses, passive/negative/perfect variants, prepositional traps, and realistic Vietnamese-learner pitfalls.`
        : `DIFFICULTY: MEDIUM TO HARD (B2 · TOEIC 750–900 level, Leitner Box ${b}/5).
- STRICTLY AVOID easy, textbook, or obvious sentences (like "She enjoys swimming").
- Use realistic workplace/office sentences (14–24 words) with intervening phrases, tricky distractors (confusing meaning shifts, verb patterns, reduced clauses, subtle Vietnamese transfer mistakes) so the learner truly has to think.`;

      const typeSpecs = isHard
        ? `Create EXACTLY 6 brand-new HARD questions, ONE of each of the 6 types below (in this exact order):
1. One item of type "cloze" (learner TYPES the exact missing grammatical form without choices — test subtle forms like negative/passive/perfect or tricky prepositions):
   {"type": "cloze", "prompt_vi": "Gõ dạng đúng để điền vào chỗ trống (không có đáp án gợi ý).", "sentence": complex workplace English sentence with "____" once, "cue": short base word / prompt clue in parentheses e.g. "not / postpone" or "submit", "answer": exact missing phrase (1-5 words), "accept": [0-3 other valid answers], "explain_vi": concise Vietnamese explanation}
2. One item of type "fix_error" (subtle disguised error inside a complex 16-26 word sentence; all 3 wrong fixes must look tempting):
   {"type": "fix_error", "prompt_vi": "Tìm phần sai ngụy trang trong câu rồi chọn cách sửa chuẩn.", "segments": [4 consecutive non-empty strings joining with spaces into 1 full sentence; ONLY segments[error_index] has a grammar error], "error_index": 0-3, "fixes": [4 unique plausible replacement strings; fixes[fix_answer] MUST differ from segments[error_index] and make the sentence grammatical], "fix_answer": 0-3, "explain_vi": concise Vietnamese explanation}
3. One item of type "rewrite" (non-trivial structural transformation preserving full meaning):
   {"type": "rewrite", "prompt_vi": concise Vietnamese instruction specifying the transformation, "original": English sentence to rewrite, "starter": optional opening words or "", "answer": one natural rewritten English sentence, "accept": [0-2 other valid rewrites], "explain_vi": concise Vietnamese explanation}
4. One item of type "combine" (combine TWO separate sentences into ONE smooth, natural workplace sentence using this grammar structure):
   {"type": "combine", "prompt_vi": "Ghép 2 câu sau thành 1 câu hoàn chỉnh dùng đúng cấu trúc ngữ pháp.", "sentences": ["First English sentence.", "Second English sentence."], "starter": optional opening cue or "", "hint_en": short structure cue, "answer": one natural combined English sentence, "accept": [0-2 other valid combinations], "explain_vi": concise Vietnamese explanation}
5. One item of type "translate" (translate a realistic Vietnamese workplace sentence into natural English applying this grammar structure):
   {"type": "translate", "prompt_vi": "Dịch câu sau sang tiếng Anh sao cho tự nhiên và dùng đúng cấu trúc.", "source_vi": realistic Vietnamese workplace sentence (15-26 Vietnamese words), "vocab_hints": [2-4 helpful English vocabulary cues so learner focuses on grammar], "hint_en": short grammar cue, "sample": one natural model English translation, "accept": [0-2 other valid translations], "explain_vi": concise Vietnamese note on the grammar structure used}
6. One item of type "write" (challenging workplace scenario requiring 2 concrete details + target structure, graded by AI):
   {"type": "write", "prompt_vi": concrete Vietnamese workplace situation (email/meeting/report) with 2 specific details to include using this structure, "hint_en": short structure pattern or key cues, "sample": one strong natural model English sentence}
Return a JSON object: {"items": [6 items in order: cloze, fix_error, rewrite, combine, translate, write]}`
        : `Create EXACTLY ${n} brand-new MEDIUM-TO-HARD questions in realistic workplace/office contexts, ONE of each distinct type below:
1. One item of type "mcq" (TOEIC 750–900 level trap: 14–24 word sentence, 3 highly plausible distractors that catch common confusions — NEVER obvious dummy choices):
   {"type": "mcq", "prompt_vi": "Chọn đáp án đúng (cẩn thận bẫy ngữ cảnh).", "sentence": English sentence with "____" once, "options": [4 unique plausible strings], "answer": 0-3, "explain_vi": concise Vietnamese explanation}
2. One item of type "cloze" (learner TYPES the exact missing form without A/B/C/D options):
   {"type": "cloze", "prompt_vi": "Tự gõ dạng đúng vào chỗ trống (không có đáp án gợi ý).", "sentence": workplace English sentence with "____" once, "cue": short base word / cue e.g. "postpone" or "not / attend", "answer": exact missing phrase (1-5 words), "accept": [0-3 other valid answers], "explain_vi": concise Vietnamese explanation}
3. One item of type "fix_error" (spot the subtle grammar error in a 14–24 word workplace sentence and pick the right fix):
   {"type": "fix_error", "prompt_vi": "Tìm phần sai trong câu rồi chọn cách sửa chuẩn.", "segments": [4 consecutive non-empty strings joining with spaces into 1 full sentence; ONLY segments[error_index] has a grammar error], "error_index": 0-3, "fixes": [4 unique plausible replacement strings; fixes[fix_answer] MUST differ from segments[error_index] and make the sentence grammatical], "fix_answer": 0-3, "explain_vi": concise Vietnamese explanation}
4. ${useCombine
  ? `One item of type "combine" (combine TWO workplace sentences into ONE complex sentence using this grammar structure):
   {"type": "combine", "prompt_vi": "Ghép 2 câu sau thành 1 câu hoàn chỉnh dùng đúng cấu trúc ngữ pháp.", "sentences": ["First English sentence.", "Second English sentence."], "starter": optional opening words or "", "hint_en": short structure cue, "answer": one natural combined English sentence, "accept": [0-2 other valid combinations], "explain_vi": concise Vietnamese explanation}`
  : `One item of type "rewrite" (non-trivial sentence rewrite using this grammar structure):
   {"type": "rewrite", "prompt_vi": concise Vietnamese instruction, "original": English sentence to rewrite, "starter": optional opening words or "", "answer": one natural rewritten English sentence, "accept": [0-2 other valid rewrites], "explain_vi": concise Vietnamese explanation}`}
5. One item of type "translate" (translate a realistic Vietnamese workplace sentence into natural English using this grammar structure):
   {"type": "translate", "prompt_vi": "Dịch câu sau sang tiếng Anh dùng đúng cấu trúc ngữ pháp.", "source_vi": realistic Vietnamese workplace sentence, "vocab_hints": [2-4 helpful English vocabulary words], "hint_en": short grammar cue, "sample": one natural model English translation, "accept": [0-2 other valid translations], "explain_vi": concise Vietnamese note}
6. One item of type "write" (realistic workplace scenario asking learner to write 1 complete English sentence using this structure, graded by AI):
   {"type": "write", "prompt_vi": concrete Vietnamese workplace situation asking learner to write 1 English sentence using this structure, "hint_en": short structure pattern or key cues, "sample": one strong natural model English sentence}
Return a JSON object: {"items": [6 items: mcq, cloze, fix_error, ${useCombine ? 'combine' : 'rewrite'}, translate, write]}`;

      return `${HEAD}
You are an expert English grammar coach creating a challenging practice set for a Vietnamese university student targeting high TOEIC Speaking & Writing scores.
Target grammar topic:
${JSON.stringify({ title: topic.title, group: topic.group, rule: topic.rule, example: topic.example, note: topic.note })}
${diffGuide}
${typeSpecs}`;
    },
    validate: (out, input) => {
      const raw = arr(out);
      const valid = [];
      raw.forEach(it => {
        if (!it || typeof it !== 'object') return;
        if (it.type === 'mcq') {
          if (isStr(it.sentence) && it.sentence.includes('____') &&
            Array.isArray(it.options) && it.options.length === 4 && it.options.every(isStr) &&
            new Set(it.options.map(x => x.trim().toLowerCase())).size === 4 &&
            isInt(it.answer, 0, 3) && isStr(it.explain_vi)) {
            valid.push({
              type: 'mcq',
              prompt_vi: isStr(it.prompt_vi) ? it.prompt_vi.trim() : 'Chọn đáp án đúng để điền vào chỗ trống.',
              sentence: it.sentence.trim(),
              options: it.options.map(x => x.trim()),
              answer: it.answer,
              explain_vi: it.explain_vi.trim(),
            });
          }
        } else if (it.type === 'cloze') {
          if (isStr(it.sentence) && it.sentence.includes('____') && isStr(it.answer) && isStr(it.explain_vi)) {
            valid.push({
              type: 'cloze',
              prompt_vi: isStr(it.prompt_vi) ? it.prompt_vi.trim() : 'Tự gõ dạng đúng vào chỗ trống.',
              sentence: it.sentence.trim(),
              cue: isStr(it.cue) ? it.cue.trim() : '',
              answer: it.answer.trim(),
              accept: arr(it.accept).filter(isStr).map(x => x.trim()).slice(0, 4),
              explain_vi: it.explain_vi.trim(),
            });
          }
        } else if (it.type === 'fix_error') {
          if (Array.isArray(it.segments) && it.segments.length === 4 && it.segments.every(isStr) &&
            isInt(it.error_index, 0, 3) &&
            Array.isArray(it.fixes) && it.fixes.length === 4 && it.fixes.every(isStr) &&
            new Set(it.fixes.map(x => x.trim().toLowerCase())).size === 4 &&
            isInt(it.fix_answer, 0, 3) &&
            it.fixes[it.fix_answer].trim().toLowerCase() !== it.segments[it.error_index].trim().toLowerCase() &&
            isStr(it.explain_vi)) {
            valid.push({
              type: 'fix_error',
              prompt_vi: isStr(it.prompt_vi) ? it.prompt_vi.trim() : 'Tìm phần sai trong câu rồi chọn cách sửa đúng.',
              segments: it.segments.map(x => x.trim()),
              error_index: it.error_index,
              fixes: it.fixes.map(x => x.trim()),
              fix_answer: it.fix_answer,
              explain_vi: it.explain_vi.trim(),
            });
          }
        } else if (it.type === 'rewrite') {
          if (isStr(it.original) && isStr(it.answer) && isStr(it.explain_vi)) {
            valid.push({
              type: 'rewrite',
              prompt_vi: isStr(it.prompt_vi) ? it.prompt_vi.trim() : 'Viết lại câu sau dùng đúng cấu trúc ngữ pháp.',
              original: it.original.trim(),
              starter: isStr(it.starter) ? it.starter.trim() : '',
              answer: it.answer.trim(),
              accept: arr(it.accept).filter(isStr).map(x => x.trim()).slice(0, 3),
              explain_vi: it.explain_vi.trim(),
            });
          }
        } else if (it.type === 'combine') {
          if (Array.isArray(it.sentences) && it.sentences.length >= 2 && it.sentences.slice(0, 2).every(isStr) &&
            isStr(it.answer) && isStr(it.explain_vi)) {
            valid.push({
              type: 'combine',
              prompt_vi: isStr(it.prompt_vi) ? it.prompt_vi.trim() : 'Ghép 2 câu sau thành 1 câu hoàn chỉnh dùng đúng cấu trúc.',
              sentences: it.sentences.slice(0, 2).map(x => x.trim()),
              starter: isStr(it.starter) ? it.starter.trim() : '',
              hint_en: isStr(it.hint_en) ? it.hint_en.trim() : '',
              answer: it.answer.trim(),
              accept: arr(it.accept).filter(isStr).map(x => x.trim()).slice(0, 3),
              explain_vi: it.explain_vi.trim(),
            });
          }
        } else if (it.type === 'translate') {
          if (isStr(it.source_vi) && isStr(it.sample)) {
            valid.push({
              type: 'translate',
              prompt_vi: isStr(it.prompt_vi) ? it.prompt_vi.trim() : 'Dịch câu sau sang tiếng Anh dùng đúng cấu trúc ngữ pháp.',
              source_vi: it.source_vi.trim(),
              vocab_hints: arr(it.vocab_hints).filter(isStr).map(x => x.trim()).slice(0, 5),
              hint_en: isStr(it.hint_en) ? it.hint_en.trim() : '',
              sample: it.sample.trim(),
              accept: arr(it.accept).filter(isStr).map(x => x.trim()).slice(0, 3),
              explain_vi: isStr(it.explain_vi) ? it.explain_vi.trim() : '',
            });
          }
        } else if (it.type === 'write') {
          if (isStr(it.prompt_vi) && isStr(it.sample)) {
            valid.push({
              type: 'write',
              prompt_vi: it.prompt_vi.trim(),
              hint_en: isStr(it.hint_en) ? it.hint_en.trim() : '',
              sample: it.sample.trim(),
            });
          }
        }
      });
      const types = new Set(valid.map(x => x.type));
      const hasProduction = types.has('write') || types.has('translate') || types.has('combine');
      need(valid.length >= 5 && types.size >= 4 && hasProduction, 'Cần ít nhất 5 câu hợp lệ trộn từ 4 dạng trở lên (có dạng tự viết/dịch/ghép câu)');
      const maxCount = (input && isInt(Number(input.count), 5, 7))
        ? Number(input.count)
        : Math.min(7, valid.length);
      // Ưu tiên giữ đủ các dạng khác nhau trước, sau đó điền đủ số câu theo đúng thứ tự.
      const picked = [];
      const usedIdx = new Set();
      const seenTypes = new Set();
      valid.forEach((x, i) => {
        if (!seenTypes.has(x.type) && picked.length < maxCount) {
          seenTypes.add(x.type);
          usedIdx.add(i);
          picked.push(i);
        }
      });
      for (let i = 0; i < valid.length && picked.length < maxCount; i++) {
        if (!usedIdx.has(i)) { usedIdx.add(i); picked.push(i); }
      }
      picked.sort((a, b) => a - b);
      return { items: picked.map(i => valid[i]) };
    },
  },

  grammar_check: {
    tier: 'fast',
    prompt: ({ topic, mode, prompt_vi, original, hint_en, sample, sentence }) => {
      const taskDesc = mode === 'rewrite'
        ? 'Rewrite the original sentence using the target grammar structure (any valid equivalent wording is acceptable).'
        : mode === 'combine'
          ? 'Combine the two original sentences into ONE sentence using the target grammar structure (any valid equivalent wording is acceptable).'
          : mode === 'translate'
            ? 'Translate the Vietnamese sentence into natural English using the target grammar structure (any accurate equivalent translation is acceptable).'
            : mode === 'cloze'
              ? 'Fill in the blank "____" in the sentence with the right grammatical form (learner may type either just the blank phrase or the whole completed sentence).'
              : 'Write one original workplace English sentence using the target grammar structure.';
      const origLabel = mode === 'translate'
        ? 'Vietnamese sentence to translate'
        : mode === 'combine'
          ? 'Two sentences to combine'
          : mode === 'cloze'
            ? 'Sentence with blank'
            : 'Original sentence';
      return `${HEAD}
You are a fair, supportive English grammar tutor grading a Vietnamese learner's answer for TOEIC Writing practice.
Target grammar topic: "${topic && topic.title ? topic.title : ''}"
Rule: "${topic && topic.rule ? topic.rule : ''}"${topic && topic.example ? '\nReference example: "' + topic.example + '"' : ''}
Task type: ${taskDesc}
${prompt_vi ? 'Instruction: ' + prompt_vi : ''}
${original ? origLabel + ': """' + original + '"""' : ''}${hint_en ? '\nCue/Hint: ' + hint_en : ''}
${sample ? 'One valid reference answer (NOT the only valid wording!): """' + sample + '"""' : ''}
Learner's answer:
"""${sentence}"""
GRADING RUBRIC — FOCUS ON THE TARGET GRAMMAR, DO NOT BE OVERLY PICKY:
1. Full credit ("ok": true, "score": 1, "used_structure": true):
   - The learner applies the target grammar structure accurately AND the answer is grammatically sound and conveys the core meaning.
   - STILL give "ok": true, "score": 1 even if:
     * There are minor punctuation, capitalization, hyphenation, or tiny harmless spelling slips outside the target structure.
     * The phrasing is slightly less idiomatic/native or uses a different valid synonym/word choice (e.g. "in time" vs "on time", "finish" vs "complete", "colleague" vs "teammate"). Mention the more natural suggestion kindly in "why_vi" and "better" — DO NOT mark it false!
     * For rewrite / combine / translate: the learner chose a valid alternative wording different from "sample" that keeps the core meaning and target structure.
     * For write: the learner's creative workplace/study example uses the target structure well even with a slightly different angle on the scenario.
2. Partial credit ("ok": false, "score": 0.5, "used_structure": true):
   - The learner CLEARLY applied the target grammar structure correctly ("used_structure": true), BUT there is a real secondary grammar mistake elsewhere (e.g. wrong verb tense, subject-verb disagreement, missing main verb) OR in rewrite/combine/translate an important part of the meaning was dropped/changed.
3. No credit ("ok": false, "score": 0, "used_structure": false):
   - The learner did NOT use the target grammar structure, OR made an error directly inside the target grammar structure itself, OR the answer is unintelligible/off-task.
Return a JSON object:
{"ok": boolean, "score": 1 or 0.5 or 0, "used_structure": boolean, "fixed": learner's answer with minimal corrections (identical if nothing is wrong), "why_vi": 1-2 short clear Vietnamese sentences explaining what is right, any minor polish tip, or what to fix, "better": one natural workplace example sentence using this grammar structure}`;
    },
    validate: (out, input) => {
      need(out && typeof out.ok === 'boolean' && isStr(out.why_vi), 'Thiếu kết quả chấm câu ngữ pháp');
      const used = typeof out.used_structure === 'boolean' ? out.used_structure : out.ok;
      const score = out.ok ? 1 : (used ? 0.5 : 0);
      return {
        ok: out.ok,
        score,
        used_structure: used,
        fixed: isStr(out.fixed) ? out.fixed.trim() : String((input && input.sentence) || ''),
        why_vi: out.why_vi.trim(),
        better: isStr(out.better) ? out.better.trim() : String((input && input.sample) || ''),
      };
    },
  },

  grammar_discuss: {
    tier: 'fast',
    prompt: ({ topic, word, question, sentence, result, discuss }) => {
      const q = (question && typeof question === 'object') ? question : {};
      const res = (result && typeof result === 'object') ? result : {};
      const hist = Array.isArray(discuss) ? discuss.slice(-10) : [];
      const isVocab = !!(word && word.word) && !(topic && topic.title);
      const subjectBlock = isVocab
        ? 'Target vocabulary word: ' + JSON.stringify({
            word: word.word,
            pos: word.pos || '',
            meaning_vi: word.meaning || '',
          })
        : 'Target grammar topic: ' + JSON.stringify({
            title: (topic && topic.title) || '',
            group: (topic && topic.group) || '',
            rule: (topic && topic.rule) || '',
            example: (topic && topic.example) || '',
            note: (topic && topic.note) || '',
          });
      const qMode = q.mode || q.type || (isVocab ? 'sentence' : 'write');
      const modeDesc = qMode === 'rewrite'
        ? 'Rewrite sentence using the target grammar structure'
        : qMode === 'combine'
          ? 'Combine two sentences into one complex sentence using the target grammar structure'
          : qMode === 'translate'
            ? 'Translate a Vietnamese sentence into natural English using the target grammar structure'
            : qMode === 'cloze'
              ? 'Fill in the blank with the correct grammatical form (typed answer)'
              : qMode === 'sentence'
                ? 'Write an English sentence using the target vocabulary word'
                : 'Write an original workplace English sentence using the target grammar structure';
      const gradeObj = {
        ok: Boolean(res.ok),
        fixed: String(res.fixed || '').slice(0, 600),
        why_vi: String(res.why_vi || res.why || '').slice(0, 800),
        better: String(res.better || '').slice(0, 600),
      };
      if (typeof res.score === 'number') gradeObj.score = res.score;
      if (typeof res.used_structure === 'boolean') gradeObj.used_structure = res.used_structure;
      return `${HEAD}
You are a warm, honest, patient English grammar and writing tutor for a Vietnamese student preparing for TOEIC Speaking & Writing.
${subjectBlock}
Practice item:
- Type: ${modeDesc}${q.prompt_vi ? '\n- Prompt/Instruction: ' + String(q.prompt_vi).slice(0, 500) : ''}${q.original ? '\n- Original sentence to rewrite: """' + String(q.original).slice(0, 400) + '"""' : ''}${q.hint_en ? '\n- Structure hint: ' + String(q.hint_en).slice(0, 200) : ''}${q.sample ? '\n- Reference answer: """' + String(q.sample).slice(0, 400) + '"""' : ''}
Learner's sentence:
"""${String(sentence || '').slice(0, 600)}"""
Grading result shown to the learner:
${JSON.stringify(gradeObj)}
Discussion so far:
${hist.map(m => (m.role === 'user' ? 'Learner: ' : 'Tutor: ') + String(m.text || '').slice(0, 600)).join('\n')}
Instructions:
- Reply in clear, natural, concise Vietnamese (2-5 short sentences or brief bullet points) and include concrete English examples when helpful.
- Clearly distinguish between strict grammar mistakes, naturalness/collocation/nuance (e.g. "in time" vs "on time"), and matching the specific task prompt.
- IMPORTANT: If the learner pushes back or makes a valid point (e.g. their phrasing is grammatically valid, only less idiomatic, or acceptable under a different nuance), acknowledge it openly and clarify why — NEVER be defensive or stubbornly insist on a harsh grading.
- Optionally provide "follow_hint": ONE short Vietnamese follow-up question the learner could ask next (or "" if not needed).
Return a JSON object: {"reply": string, "follow_hint": string}`;
    },
    validate: out => {
      need(out && isStr(out.reply), 'Thiếu câu trả lời bàn luận ngữ pháp');
      return {
        reply: out.reply.trim(),
        follow_hint: isStr(out.follow_hint) ? out.follow_hint.trim() : '',
      };
    },
  },

  interview_summary: {
    tier: 'strong',
    project: true, // server gắn đoạn code (it.code) cho những câu về dự án của người dùng
    prompt: ({ lang, items }) => {
      const list = Array.isArray(items) ? items : [];
      const hasOop = list.some(it => it && isOopTrack(it.card));
      const hasCpp = list.some(it => it && isCppTrack(it.card));
      const allCppRole = list.length > 0 && list.every(it => it && isCppRole(it.card));
      const allCpp = list.length > 0 && list.every(it => it && isCppTrack(it.card));
      const roleDesc = allCpp ? 'for ' + CPP_ENDAVA_ROLE + '.' : allCppRole ? 'for a C++ / software engineering internship.' : 'for a mobile developer internship.';
      const oopNote = (hasOop
        ? '\nSTRICT SCOPE for track "oop" cards: Grade and write model answers strictly for OOP in C++ (C++17/20). Do NOT mention, compare with, or give examples in Kotlin, Java, TypeScript, JavaScript, C#, Python, or React.'
        : '') + (hasCpp
        ? '\nSTRICT SCOPE for track "cpp" cards (C++ ONLY): Grade and write model answers strictly in C++ (C++17/20) at intern level. Do NOT compare with or give examples in other languages.'
        : '');
      return `${HEAD}
You interviewed a candidate ${roleDesc} Language for your feedback: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.${oopNote}
For each question below you get the reference (a knowledge card, or an excerpt of the candidate's own code) and the full exchange.
${list.map((it, i) => `### Question ${i + 1} (cardId: ${it.card.id})
${it.card.track === 'project'
    ? 'Excerpt of the candidate\'s own code, file ' + it.card.concept + ' (may be truncated; judge explanations about the rest of the project by plausibility):\n"""\n' + (it.code || '') + '\n"""'
    : 'Card: ' + JSON.stringify(cardRefObj(it.card, false))}
Exchange:
${it.turns.map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}`).join('\n\n')}
${interviewGrading('reference (knowledge card or code excerpt)')}
Apply these rules to EACH question separately, judging only what was asked in that question's exchange.
Return a JSON object:
{"items": [{"cardId": string, "score": integer 1-5, "good": what the candidate did well, "missing": what was missing or wrong, "model_answer": a short strong answer (2-4 sentences)${lang === 'en' ? ' in ' + EASY_EN : ''}}] (same order),
 "overall": 2-3 encouraging sentences with what to study next}`;
    },
    validate: (out, input) => {
      out.items = arr(out.items);
      need(out.items.length === input.items.length && out.items.every(it => it && isInt(Math.round(it.score), 1, 5)), 'Số câu tổng kết không khớp');
      need(isStr(out.overall), 'Thiếu nhận xét chung');
      return out;
    },
  },

  dsa_review: {
    tier: 'strong',
    prompt: ({ problem, lang, code, verdict, passed, total, failedSample, triggerReason }) => {
      const p = problem || {};
      const failBlock = failedSample
        ? '\nSample failing test / error:\n' + JSON.stringify(failedSample).slice(0, 1200)
        : '';
      const langLabel = lang === 'cpp' ? 'C++17' : lang === 'python' ? 'Python' : 'JavaScript';
      const sigLine = (lang === 'cpp' && p.cpp && Array.isArray(p.cpp.params) && p.cpp.return)
        ? `${p.cpp.return} ${p.fn || ''}(${(p.params || []).map((nm, i) => (p.cpp.params[i] || 'auto') + ' ' + nm).join(', ')})`
        : `${p.fn || ''}(${(p.params || []).join(', ')})`;
      return `${HEAD}
You are a senior software engineer reviewing a Vietnamese CS student's DSA solution for mobile / software internship preparation.
Write all feedback in clear, encouraging Vietnamese (English CS terms like HashMap, O(n), two pointers, edge case, monotonic stack are fine).
Problem: ${p.title || ''} (${p.id || ''}, difficulty: ${p.difficulty || 'easy'}, tags: ${JSON.stringify(p.tags || [])})
Function signature: ${sigLine}
Problem summary:
"""${String(p.statement || '').slice(0, 1200)}"""
Language: ${langLabel}
Submission verdict: ${verdict || 'Unknown'} (${Number(passed) || 0}/${Number(total) || 0} tests passed)
Review trigger: ${triggerReason === 'wrong_3' ? 'Failed 3 times — help pinpoint the bug/misconception clearly without discouraging them, then explain how to fix it.' : 'Accepted — analyze complexity, code quality, possible optimizations, and drill with interview follow-ups.'}${failBlock}
Learner's code:
"""
${String(code || '').slice(0, 6000)}
"""
Return a JSON object:
{"summary_vi": "2-3 concise Vietnamese sentences summarizing what worked or the root bug",
 "time_complexity": "Big-O time complexity of the learner's code (e.g. O(n), O(n log n), O(n²))",
 "space_complexity": "Big-O auxiliary space complexity (e.g. O(1), O(n))",
 "complexity_note_vi": "1-2 short Vietnamese sentences explaining that time & space complexity",
 "code_quality_vi": ["2-4 concrete Vietnamese observations about readability, naming, edge cases, or bugs"],
 "better_approach_vi": "2-4 Vietnamese sentences on a faster/cleaner approach, or confirming optimality and noting trade-offs",
 "interview_questions": [{"q_vi": "realistic interview follow-up question in Vietnamese", "hint_vi": "1-2 short Vietnamese sentences hinting how to answer"}, {"q_vi": "second interview follow-up question in Vietnamese", "hint_vi": "1-2 short Vietnamese sentences hinting how to answer"}],
 "weak_concepts": ["1-4 short labels of mistakes or DSA/programming concepts to review"]}`;
    },
    validate: out => {
      need(out && typeof out === 'object', 'Thiếu kết quả review DSA');
      need(isStr(out.summary_vi) && isStr(out.time_complexity) && isStr(out.space_complexity) && isStr(out.better_approach_vi), 'Thiếu nhận xét, độ phức tạp hoặc cách tối ưu');
      const code_quality_vi = arr(out.code_quality_vi).filter(isStr).map(s => s.trim()).slice(0, 6);
      need(code_quality_vi.length >= 1, 'Thiếu nhận xét chất lượng code');
      const interview_questions = arr(out.interview_questions).map(q => {
        if (isStr(q)) return { q_vi: q.trim(), hint_vi: '' };
        if (q && typeof q === 'object' && isStr(q.q_vi || q.question)) {
          return { q_vi: String(q.q_vi || q.question).trim(), hint_vi: isStr(q.hint_vi || q.hint) ? String(q.hint_vi || q.hint).trim() : '' };
        }
        return null;
      }).filter(Boolean).slice(0, 3);
      need(interview_questions.length >= 2, 'Cần ít nhất 2 câu hỏi vặn kiểu phỏng vấn');
      const weak_concepts = arr(out.weak_concepts).filter(isStr).map(s => s.trim()).slice(0, 8);
      return {
        summary_vi: out.summary_vi.trim(),
        time_complexity: out.time_complexity.trim(),
        space_complexity: out.space_complexity.trim(),
        complexity_note_vi: isStr(out.complexity_note_vi) ? out.complexity_note_vi.trim() : '',
        code_quality_vi,
        better_approach_vi: out.better_approach_vi.trim(),
        interview_questions,
        weak_concepts,
      };
    },
  },

  update_study_plan: {
    tier: 'strong',
    prompt: ({ source, kind, summary, mistakes, grammarIds, cardIds }) => {
      const gList = Array.isArray(grammarIds) && grammarIds.length
        ? '\nAvailable grammar topic IDs (ONLY choose IDs from this exact list):\n' + grammarIds.map(g => (typeof g === 'string' ? g : g.id + ': ' + g.title)).join('\n')
        : '';
      // Chỉ giữ 40 ký tự đầu của concept; quá 150 thẻ thì chỉ gửi id (id đã mô tả chủ đề), vì kho thẻ lớn dần (362 thẻ từ 3/12)
      const idOnly = Array.isArray(cardIds) && cardIds.length > 150;
      const cList = Array.isArray(cardIds) && cardIds.length
        ? '\nAvailable interview knowledge card IDs (ONLY choose cardIds from this exact list):\n' + cardIds.map(c => (typeof c === 'string' ? c : (idOnly ? c.id : c.id + ': ' + String(c.concept || '').slice(0, 40)))).join('\n')
        : '';
      return `${HEAD}
You are a personal study planner for a Vietnamese CS student preparing for TOEIC Speaking & Writing and mobile developer internships (React Native / Android).
The learner just completed: ${source || kind || 'a practice session'}.
${summary ? 'Evaluator summary: ' + String(summary).slice(0, 600) : ''}
Mistakes and gaps from this session:
${JSON.stringify(mistakes || []).slice(0, 4000)}${gList}${cList}
Based ONLY on the mistakes above, recommend targeted review items:
- "grammar": 0-4 grammar topic IDs from the available grammar list that directly match the learner's grammar errors (empty array if no grammar list was provided or no grammar errors).
- "words": 0-4 useful English words or short phrases (1-4 words) the learner misused, lacked, or should learn from the corrections/upgrades, each with a short English context sentence (empty array if not relevant, e.g. Vietnamese technical interview).
- "concepts": 0-4 cardIds from the available card list where the learner had gaps (empty array if no card list was provided or no gaps).
- "note_vi": 1-2 short, encouraging, concrete Vietnamese sentences summarizing what to review next.
Return a JSON object:
{"grammar": [{"id": string, "why_vi": short Vietnamese reason}],
 "words": [{"word": string, "context": short English sentence}],
 "concepts": [{"cardId": string, "why_vi": short Vietnamese reason}],
 "note_vi": string}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && isStr(out.note_vi), 'Thiếu lời khuyên cập nhật kế hoạch');
      const hasG = !!(input && Array.isArray(input.grammarIds));
      const hasC = !!(input && Array.isArray(input.cardIds));
      const validG = new Set((hasG ? input.grammarIds : []).map(x => (typeof x === 'string' ? x : x && x.id)).filter(Boolean));
      const validC = new Set((hasC ? input.cardIds : []).map(x => (typeof x === 'string' ? x : x && x.id)).filter(Boolean));

      const seenG = new Set();
      const grammar = arr(out.grammar).filter(x => {
        if (!x || !isStr(x.id)) return false;
        const id = x.id.trim();
        if (hasG && !validG.has(id)) return false;
        if (seenG.has(id)) return false;
        seenG.add(id);
        return true;
      }).slice(0, 6).map(x => ({ id: x.id.trim(), why_vi: isStr(x.why_vi) ? x.why_vi.trim() : '' }));

      const seenW = new Set();
      const wordsOut = arr(out.words).filter(x => {
        if (!x || !isStr(x.word)) return false;
        const key = x.word.trim().toLowerCase();
        if (seenW.has(key)) return false;
        seenW.add(key);
        return true;
      }).slice(0, 6).map(x => ({ word: x.word.trim(), context: isStr(x.context) ? x.context.trim().slice(0, 240) : '' }));

      const seenC = new Set();
      const concepts = arr(out.concepts).filter(x => {
        if (!x || !isStr(x.cardId)) return false;
        const id = x.cardId.trim();
        if (hasC && !validC.has(id)) return false;
        if (seenC.has(id)) return false;
        seenC.add(id);
        return true;
      }).slice(0, 6).map(x => ({ cardId: x.cardId.trim(), why_vi: isStr(x.why_vi) ? x.why_vi.trim() : '' }));

      return { grammar, words: wordsOut, concepts, note_vi: out.note_vi.trim() };
    },
  },

  // ---------------- Mục 7: Học Kotlin & Mentor dự án ----------------
  kotlin_lesson: {
    tier: 'fast',
    prompt: ({ module: mod, cards, turns, finish }) => {
      const m = mod || {};
      const cardList = (Array.isArray(cards) ? cards : []).slice(0, 8).map(c => ({
        id: c.id,
        concept: c.concept,
        summary: c.summary,
        key_points: (c.key_points || []).slice(0, 5),
        pitfalls: (c.pitfalls || []).slice(0, 3),
      }));
      const hist = Array.isArray(turns) ? turns.slice(-12) : [];
      const userCount = hist.filter(t => t && t.role === 'learner').length;
      const mustFinish = !!finish || userCount >= 4;
      return `${HEAD}
You are a friendly, patient Kotlin & Android tutor teaching a Vietnamese CS student who already knows TypeScript and React Native.
Speak in clear, natural Vietnamese (English technical terms like val, nullable, StateFlow, Composable are fine). Make helpful brief analogies to TypeScript/React Native where accurate.
Module: ${m.title || 'Kotlin & Android'}
Summary: ${m.summary || ''}
Objectives: ${JSON.stringify(m.objectives || [])}
Reference knowledge cards (stay strictly accurate and grounded in these cards):
${JSON.stringify(cardList)}
Dialogue so far:
${hist.length ? hist.map(t => (t.role === 'learner' ? 'Learner: ' : 'Tutor: ') + t.text).join('\n') : '(Start of lesson — introduce the module warmly in 2-4 concise sentences, show 1 tiny Kotlin snippet if useful, and ask ONE small guiding question to check intuition.)'}
${mustFinish
    ? 'The learner has finished the dialogue (or asked to wrap up). React briefly to their last message if any, set "done": true, "question": "", and provide 3-4 crisp Vietnamese bullet points in "takeaways".'
    : 'Respond concisely (2-5 short sentences) reacting to the learner, explaining ONE small idea clearly (with an optional short Kotlin snippet <= 10 lines in "code"), then ask ONE small guiding question in "question" to keep them thinking actively. Provide 2-3 short suggested reply chips in "quick_replies". Set "done": false unless the learner has already mastered all objectives.'}
Return a JSON object:
{"reply": string, "code": string (short valid Kotlin snippet or ""), "question": string (empty when done is true), "done": boolean, "takeaways": [strings, filled when done is true], "quick_replies": [0-3 short Vietnamese reply ideas]}`;
    },
    validate: out => {
      need(out && typeof out === 'object' && isStr(out.reply), 'Thiếu nội dung bài học đối thoại Kotlin');
      const done = Boolean(out.done);
      const question = isStr(out.question) ? out.question.trim() : '';
      if (!done) need(question.length > 0, 'Bài học chưa kết thúc nên cần câu hỏi gợi mở');
      return {
        reply: out.reply.trim(),
        code: isStr(out.code) ? out.code.replace(/\r\n/g, '\n').trim() : '',
        question: done ? '' : question,
        done,
        takeaways: arr(out.takeaways).filter(isStr).map(s => s.trim()).slice(0, 6),
        quick_replies: done ? [] : arr(out.quick_replies).filter(isStr).map(s => s.trim()).slice(0, 3),
      };
    },
  },

  kotlin_quiz: {
    tier: 'fast',
    prompt: kotlinQuizPrompt,
    validate: validateKotlinQuiz,
  },

  kotlin_review: {
    tier: 'strong',
    prompt: ({ module: mod, exercise, cards, code }) => {
      const m = mod || {};
      const ex = exercise || {};
      const cardList = (Array.isArray(cards) ? cards : []).slice(0, 6).map(c => ({
        id: c.id,
        concept: c.concept,
        key_points: (c.key_points || []).slice(0, 4),
        pitfalls: (c.pitfalls || []).slice(0, 3),
      }));
      return `${HEAD}
You are a senior Kotlin & Android engineer reviewing a Vietnamese intern candidate's Kotlin coding exercise.
Write all explanations in clear, encouraging Vietnamese (English technical terms are fine).
Module: ${m.title || ''} (${m.id || ''})
Exercise: ${ex.title || ''}
Prompt: ${String(ex.prompt_vi || '').slice(0, 1200)}
Requirements: ${JSON.stringify(ex.requirements || [])}
Reference cards: ${JSON.stringify(cardList)}
Learner's Kotlin code:
"""
${String(code || '').slice(0, 7000)}
"""
Review thoroughly like a real Kotlin/Android compiler + code reviewer:
- Check syntax, types, null safety, immutability, coroutine/Compose best practices, and every requirement above.
- Do not fabricate errors if the code is valid; conversely, point out real compile errors or subtle bugs clearly.
- Provide a clean, idiomatic "improved_code" in Kotlin (runnable on Kotlin Playground when the exercise is pure Kotlin).
Return a JSON object:
{"passed": boolean,
 "score": integer 1-5,
 "summary_vi": "2-3 concise Vietnamese sentences summarizing what worked and what needs fixing",
 "correctness_vi": "1-3 Vietnamese sentences on compile/runtime correctness, null safety and edge cases",
 "issues": [{"line_or_part": string, "problem_vi": string, "fix_kotlin": string}] (max 8; [] if none),
 "idiomatic_tips_vi": ["1-4 concrete tips to write cleaner idiomatic Kotlin"],
 "improved_code": "complete improved Kotlin solution",
 "next_challenge_vi": "1 short optional follow-up idea to practice further"}`;
    },
    validate: out => {
      need(out && typeof out === 'object' && typeof out.passed === 'boolean', 'Thiếu kết quả passed khi review Kotlin');
      need(isStr(out.summary_vi) && isStr(out.correctness_vi) && isStr(out.improved_code), 'Thiếu nhận xét hoặc code mẫu khi review Kotlin');
      const sc = Math.round(Number(out.score));
      const issues = arr(out.issues)
        .filter(x => x && isStr(x.problem_vi))
        .slice(0, 8)
        .map(x => ({
          line_or_part: isStr(x.line_or_part) ? x.line_or_part.trim() : '',
          problem_vi: x.problem_vi.trim(),
          fix_kotlin: isStr(x.fix_kotlin) ? x.fix_kotlin.trim() : '',
        }));
      const idiomatic_tips_vi = arr(out.idiomatic_tips_vi).filter(isStr).map(s => s.trim()).slice(0, 6);
      return {
        passed: out.passed,
        score: isInt(sc, 1, 5) ? sc : (out.passed ? 4 : 2),
        summary_vi: out.summary_vi.trim(),
        correctness_vi: out.correctness_vi.trim(),
        issues,
        idiomatic_tips_vi,
        improved_code: out.improved_code.replace(/\r\n/g, '\n').trim(),
        next_challenge_vi: isStr(out.next_challenge_vi) ? out.next_challenge_vi.trim() : '',
      };
    },
  },

  // Đợt N: Nhận xét cách viết sau khi bài tập Xưởng Kotlin đã chạy đạt (Accepted), chỉ góp ý trong phạm vi khái niệm đã học.
  // Ôn tập Xưởng Kotlin: bài MỚI cùng kiến thức với một bài cũ (không làm lại bài cũ). Server chạy thật lời giải trước khi đưa.
  kotlin_variant: {
    tier: 'strong',
    prompt: ({ base, lesson, learned, avoid, retryNote }) => {
      const b = base || {};
      const l = lesson || {};
      return `${HEAD}
You write ONE new practice exercise for a Vietnamese learner of Kotlin who already knows TypeScript. It is for spaced REVIEW: it must practise the SAME knowledge as the original exercise below but be a genuinely DIFFERENT problem (different situation, data and function; not a renamed copy), at the same difficulty (level ${Number(b.level) || 1}).
Lesson: "${l.title || ''}". Concepts of this lesson: ${JSON.stringify(l.concepts || [])}.
Use ONLY Kotlin features the learner has already learned (concept list): ${JSON.stringify((learned || []).slice(-80))}. Nothing more advanced.
Original exercise (do NOT copy it): ${JSON.stringify({ title: b.title, prompt: b.prompt, starter: b.starter, tests: (b.tests || []).slice(0, 4), solution: b.solution })}
${avoid && avoid.length ? 'Titles of earlier review exercises for this one (make something different from these too): ' + JSON.stringify(avoid.slice(-6)) : ''}
Rules:
- "title" and "prompt" in Vietnamese, friendly and concrete like the original. The prompt states the exact function/class signature(s) to write, in backticks.
- "starter": compiles but must NOT pass the tests (for example returns a placeholder value).
- "solution": short, correct, idiomatic Kotlin that passes ALL tests.
- "tests": 3-6 tests in the same style as the original. Each is either {"name", "expr", "expect"} where expr and expect are Kotlin expressions compared with == (for example "\\"abc\\"", "listOf(1, 2)", "true", "42L"), or {"name", "stdin", "stdout"} for a program with main() that reads input. At least one edge case (empty, zero, negative…); you may add "hidden": true to one test.
- Test expressions run in a separate file WITHOUT imports: they may only call functions or classes defined in the solution and the Kotlin standard library. If coroutines or Flow are needed, define a plain helper function (for example fun resultNow(): Int = runBlocking { … }) in BOTH starter and solution and call that from the tests.
- Never touch files, network, processes, threads, system properties or reflection.
- "hints": exactly 3 Vietnamese hints, from a nudge to almost the answer.
${retryNote ? 'Your previous attempt failed automatic verification: ' + String(retryNote).slice(0, 600) + ' Fix it.' : ''}
Return a JSON object: {"title": string, "prompt": string, "starter": string, "solution": string, "tests": [...], "hints": [string, string, string]}`;
    },
    validate: out => {
      need(out && isStr(out.title) && isStr(out.prompt) && typeof out.starter === 'string' && isStr(out.solution), 'Thiếu đề, code khởi đầu hoặc lời giải');
      const tests = arr(out.tests).filter(t => t && ((isStr(t.expr) && isStr(t.expect)) || typeof t.stdout === 'string')).slice(0, 8).map((t, i) => {
        const name = isStr(t.name) ? t.name.trim().slice(0, 60) : 'test ' + (i + 1);
        const x = isStr(t.expr) ? { name, expr: t.expr.trim(), expect: t.expect.trim() } : { name, stdin: typeof t.stdin === 'string' ? t.stdin : '', stdout: t.stdout };
        if (t.hidden === true) x.hidden = true;
        return x;
      });
      need(tests.length >= 2, 'Cần ít nhất 2 test');
      const hints = arr(out.hints).filter(isStr).map(h => h.trim()).slice(0, 3);
      need(hints.length === 3, 'Cần đúng 3 gợi ý');
      const all = [out.starter, out.solution].concat(tests.map(t => (t.expr || '') + ' ' + (t.expect || ''))).join('\n');
      need(!kotlinUnsafe(all), 'Bài có code đụng tới file, mạng hoặc hệ thống: không dùng');
      return { title: out.title.trim().slice(0, 120), prompt: out.prompt.trim(), starter: out.starter, solution: out.solution, tests, hints };
    },
  },

  kotlin_lab_review: {
    tier: 'strong',
    prompt: ({ lessonTitle, exerciseTitle, prompt: exPrompt, code, learnedConcepts }) => {
      const concepts = Array.isArray(learnedConcepts)
        ? learnedConcepts.filter(isStr).map(s => s.trim()).slice(0, 80)
        : [];
      return `${HEAD}
You are a patient, encouraging Kotlin mentor reviewing a Vietnamese student's solution in "Xưởng Kotlin" (they already know TypeScript/JavaScript and are learning Kotlin step by step).
The learner's code has ALREADY compiled cleanly and PASSED all automated tests (Accepted). Do NOT invent compile errors or ask them to add main() if the exercise only asks for a function/class.
Write all feedback in clear, friendly Vietnamese (English Kotlin identifiers/keywords are fine).
Lesson: ${String(lessonTitle || '').slice(0, 200)}
Exercise: ${String(exerciseTitle || '').slice(0, 200)}
Prompt:
"""${String(exPrompt || '').slice(0, 1800)}"""
Learner's Kotlin code (Accepted):
"""
${String(code || '').slice(0, 6000)}
"""
Concepts the learner has studied so far (STRICT SCOPE): ${JSON.stringify(concepts)}
CRITICAL RULES:
- ONLY suggest Kotlin idioms, syntax, or standard library functions that belong to the studied concepts list above (or are already used in the prompt/code).
- NEVER suggest or rewrite using features the learner has NOT studied yet (for example: do not suggest lambdas/filter/map/collections, null-safety ?./?:, data classes, extension functions, or coroutines if those are not in the studied concepts list).
- If the code is already clean and idiomatic for their current stage, praise it genuinely and keep "tips_vi" empty or with 1 small readability note, and return their code (or a minimally polished version) in "improved_code".
Return a JSON object:
{"praise_vi": "1-2 concise Vietnamese sentences praising what they wrote well",
 "tips_vi": ["0-4 concise Vietnamese tips to make the code cleaner or more idiomatic using ONLY studied concepts"],
 "improved_code": "clean Kotlin version using ONLY studied concepts (keep exact function/class signature from prompt)",
 "ts_note_vi": "optional 1 short Vietnamese sentence comparing with TypeScript if helpful, or empty string"}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && isStr(out.praise_vi), 'Thiếu lời nhận xét bài Kotlin');
      const tips_vi = arr(out.tips_vi).filter(isStr).map(s => s.trim()).slice(0, 5);
      const fallbackCode = String((input && input.code) || '').replace(/\r\n/g, '\n').trim();
      const improved_code = isStr(out.improved_code) ? out.improved_code.replace(/\r\n/g, '\n').trim() : fallbackCode;
      return {
        praise_vi: out.praise_vi.trim(),
        tips_vi,
        improved_code,
        ts_note_vi: isStr(out.ts_note_vi) ? out.ts_note_vi.trim() : '',
      };
    },
  },

  // Xưởng Thuật toán C++: soạn bài ôn MỚI cùng mẫu thuật toán và độ khó
  cpp_algo_variant: {
    tier: 'strong',
    prompt: ({ base, lesson, learned, avoid, retryNote }) => {
      const b = base || {};
      const l = lesson || {};
      return `${HEAD}
You write ONE new C++17 algorithm practice problem for a Vietnamese CS student preparing for coding interviews. It is for spaced REVIEW: it must practise the SAME algorithmic pattern and difficulty (${b.difficulty || 'easy'}, level ${Number(b.level) || 1}) as the original exercise below, but be a genuinely DIFFERENT problem (different story, input data, and function name; not a renamed copy).
Lesson: "${l.title || ''}". Concepts of this lesson: ${JSON.stringify(l.concepts || [])}.
Use ONLY C++17 / algorithm patterns the learner has already studied: ${JSON.stringify((learned || []).slice(-80))}.
Original exercise (do NOT copy it): ${JSON.stringify({ title: b.title, difficulty: b.difficulty || 'easy', prompt: b.prompt, starter: b.starter, tests: (b.tests || []).slice(0, 4), solution: b.solution })}
${avoid && avoid.length ? 'Titles of earlier review problems to avoid repeating: ' + JSON.stringify(avoid.slice(-6)) : ''}
Rules:
- "difficulty": "${b.difficulty === 'medium' ? 'medium' : 'easy'}".
- "title" and "prompt" in Vietnamese, clear and concise. The prompt must state the exact C++17 function signature (using const vector<...>& or value parameters so brace-init {1, 2} calls work in tests) and expected time/space complexity.
- STL headers (<vector>, <string>, <algorithm>, <unordered_map>, <unordered_set>, <map>, <set>, <queue>, <stack>, <deque>, <optional>, <numeric>, etc.) and "using namespace std;" are ALREADY pre-included. ListNode, TreeNode, makeList({1,2}), listToVec(head), makeTree({1,nullopt,2}), treeToVec(root) are ALREADY pre-defined if needed. Do NOT redefine struct ListNode or TreeNode in starter or solution.
- "starter": compiles cleanly as C++17 but must NOT pass the tests (returns a dummy placeholder).
- "solution": clean, optimal C++17 solution that passes ALL tests.
- "tests": 3-6 tests in the same style as the original. Each is {"name": string, "expr": string, "expect": string, "compare"?: "exact"|"unordered"|"unordered-2d", "hidden"?: boolean} (where expr is a C++ expression like "myFunc({1, 2, 3}, 4)" and expect is a C++ literal/initializer like "{0, 2}" or "true" or "makeList({3,2,1})"), OR {"name": string, "stdin": string, "stdout": string} if using main(). Include at least one edge case (empty, single element, negative, duplicate); you may mark one test "hidden": true.
- Never touch files, filesystem, threads, network, system calls, exit(), or inline assembly.
- "hints": exactly 3 Vietnamese hints, progressive from idea to data structure/complexity to implementation step.
${retryNote ? 'Your previous attempt failed automatic verification: ' + String(retryNote).slice(0, 600) + ' Fix it.' : ''}
Return a JSON object: {"title": string, "difficulty": "easy"|"medium", "prompt": string, "starter": string, "solution": string, "tests": [...], "hints": [string, string, string]}`;
    },
    validate: out => {
      need(out && isStr(out.title) && isStr(out.prompt) && typeof out.starter === 'string' && isStr(out.solution), 'Thiếu đề, code khởi đầu hoặc lời giải C++');
      const tests = arr(out.tests).filter(t => t && ((isStr(t.expr) && isStr(t.expect)) || typeof t.stdout === 'string')).slice(0, 8).map((t, i) => {
        const name = isStr(t.name) ? t.name.trim().slice(0, 60) : 'test ' + (i + 1);
        const x = isStr(t.expr) ? { name, expr: t.expr.trim(), expect: t.expect.trim() } : { name, stdin: typeof t.stdin === 'string' ? t.stdin : '', stdout: t.stdout };
        if (x.expr && (t.compare === 'unordered' || t.compare === 'unordered-2d' || t.compare === 'exact')) x.compare = t.compare;
        if (t.hidden === true) x.hidden = true;
        return x;
      });
      need(tests.length >= 2, 'Cần ít nhất 2 test');
      const hints = arr(out.hints).filter(isStr).map(h => h.trim()).slice(0, 3);
      need(hints.length === 3, 'Cần đúng 3 gợi ý');
      const all = [out.starter, out.solution].concat(tests.map(t => (t.expr || '') + ' ' + (t.expect || ''))).join('\n');
      need(!cppAlgoUnsafe(all), 'Bài C++ có code chạm tới file, thread hoặc hệ thống: không dùng');
      return {
        title: out.title.trim().slice(0, 120),
        difficulty: out.difficulty === 'medium' ? 'medium' : 'easy',
        prompt: out.prompt.trim(),
        starter: out.starter,
        solution: out.solution,
        tests,
        hints,
      };
    },
  },

  // Xưởng Thuật toán C++: nhận xét cách viết, Big-O và tối ưu sau khi bài đạt Accepted
  cpp_algo_lab_review: {
    tier: 'strong',
    prompt: ({ lessonTitle, exerciseTitle, prompt: exPrompt, code, learnedConcepts }) => {
      const concepts = Array.isArray(learnedConcepts)
        ? learnedConcepts.filter(isStr).map(s => s.trim()).slice(0, 80)
        : [];
      return `${HEAD}
You are a patient, sharp C++17 & algorithms mentor reviewing a Vietnamese student's Accepted solution in "Xưởng Thuật toán C++".
The learner's code has ALREADY compiled cleanly with g++ -std=c++17 and PASSED all automated tests (Accepted). Do NOT invent compile errors or ask them to add main() if the problem only asks for a function.
Write all feedback in clear, friendly Vietnamese (keep Big-O notation and C++ identifiers/STL names in English).
Lesson: ${String(lessonTitle || '').slice(0, 200)}
Exercise: ${String(exerciseTitle || '').slice(0, 200)}
Prompt:
"""${String(exPrompt || '').slice(0, 1800)}"""
Learner's C++17 code (Accepted):
"""
${String(code || '').slice(0, 7000)}
"""
Algorithms/concepts the learner has studied so far (STRICT SCOPE): ${JSON.stringify(concepts)}
CRITICAL RULES:
- Analyze exact time complexity and space complexity of the learner's code (considering STL copies, recursion stack, auxiliary containers).
- ONLY suggest C++17 idioms or algorithmic optimizations within the studied scope above (or already present in the prompt/code). Check const references, unnecessary copies, int overflow, and STL best practices.
- If the code is already optimal and clean, praise genuinely and keep "tips_vi" short (0-1 minor polish note).
Return a JSON object:
{"time_complexity": "e.g. O(n)",
 "space_complexity": "e.g. O(n)",
 "praise_vi": "1-2 concise Vietnamese sentences praising what they wrote well",
 "tips_vi": ["0-4 concise Vietnamese tips to optimize time/space or C++17 cleanliness"],
 "improved_code": "clean optimal C++17 version keeping exact function signature",
 "interview_note_vi": "1 short Vietnamese sentence on how to explain this approach or edge cases in an interview"}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && isStr(out.praise_vi), 'Thiếu lời nhận xét bài thuật toán C++');
      const tips_vi = arr(out.tips_vi).filter(isStr).map(s => s.trim()).slice(0, 5);
      const fallbackCode = String((input && input.code) || '').replace(/\r\n/g, '\n').trim();
      const improved_code = isStr(out.improved_code) ? out.improved_code.replace(/\r\n/g, '\n').trim() : fallbackCode;
      return {
        time_complexity: isStr(out.time_complexity) ? out.time_complexity.trim().slice(0, 60) : '',
        space_complexity: isStr(out.space_complexity) ? out.space_complexity.trim().slice(0, 60) : '',
        praise_vi: out.praise_vi.trim(),
        tips_vi,
        improved_code,
        interview_note_vi: isStr(out.interview_note_vi) ? out.interview_note_vi.trim() : '',
      };
    },
  },

  // Phần 2 Xưởng Kotlin: giải thích một crash Android (log từ adb logcat -b crash) cho người mới học.
  android_crash_explain: {
    tier: 'strong',
    prompt: ({ crash, code, lessonTitle }) => `${HEAD}
You are a patient Android mentor for a Vietnamese student who is new to Android (they know TypeScript/React Native and just learned Kotlin basics).
Their app crashed on a real phone. Explain the crash in clear, friendly Vietnamese. Use only what the log (and code, if given) actually shows; if something is uncertain, say so instead of guessing.
${lessonTitle ? 'Current lesson: ' + String(lessonTitle).slice(0, 200) + '\n' : ''}Crash log (from adb logcat, crash buffer):
"""
${String(crash || '').slice(0, 6000)}
"""
${code ? 'Related code the student pasted:\n"""\n' + String(code).slice(0, 5000) + '\n"""\n' : ''}Return a JSON object:
{"summary_vi": "1-2 sentences: what went wrong, in plain Vietnamese",
 "exception": "the exception class name, e.g. java.lang.NullPointerException",
 "where": "file:line in the student's own code where it crashed (first stack frame from their package), or empty string",
 "cause_vi": "why it happened, 2-4 sentences, explain the Android/Kotlin concept involved",
 "fix_steps_vi": ["2-5 concrete steps to fix it"],
 "fix_code": "a short corrected Kotlin snippet if you are confident, else empty string",
 "prevent_vi": "1 sentence on how to avoid this kind of crash next time"}`,
    validate: out => {
      need(out && typeof out === 'object' && isStr(out.summary_vi), 'Thiếu phần giải thích crash');
      return {
        summary_vi: out.summary_vi.trim(),
        exception: isStr(out.exception) ? out.exception.trim().slice(0, 200) : '',
        where: isStr(out.where) ? out.where.trim().slice(0, 200) : '',
        cause_vi: isStr(out.cause_vi) ? out.cause_vi.trim() : '',
        fix_steps_vi: arr(out.fix_steps_vi).filter(isStr).map(s => s.trim()).slice(0, 6),
        fix_code: isStr(out.fix_code) ? out.fix_code.replace(/\r\n/g, '\n').trim() : '',
        prevent_vi: isStr(out.prevent_vi) ? out.prevent_vi.trim() : '',
      };
    },
  },

  project_mentor: {
    tier: 'strong',
    mentor: true, // server đọc cây thư mục và file chính an toàn qua server/project.js
    prompt: ({ projectId, trackTitle, projectGoal, milestoneId, milestones, question, projectBundle }) => {
      const bundle = projectBundle || { name: projectId || 'project', tree: [], files: [] };
      const ms = (Array.isArray(milestones) ? milestones : []).map(m => ({
        id: m.id,
        title: m.title,
        doneWhen: m.doneWhen,
        markedDone: !!m.done,
      }));
      const focusMs = milestoneId ? ms.find(m => m.id === milestoneId) : null;
      const filesText = (bundle.files || [])
        .filter(f => f && f.ok && f.excerpt)
        .map(f => `--- FILE: ${f.path} (${f.lines} lines${f.truncated ? ', truncated' : ''}) ---\n${f.excerpt}`)
        .join('\n\n');
      return `${HEAD}
You are a senior mobile engineer (React Native & Android/Kotlin) mentoring a Vietnamese CS student building a portfolio project for an internship.
Write all feedback in warm, honest, concrete Vietnamese (English technical terms are fine).
Project: ${trackTitle || bundle.name} (id: ${projectId || ''})
Goal: ${String(projectGoal || '').slice(0, 600)}
${focusMs ? 'Focused milestone requested by learner: ' + JSON.stringify(focusMs) : 'Mode: overall project progress check against all milestones.'}
${question ? 'Learner note/question: """' + String(question).slice(0, 500) + '"""' : ''}
Milestones checklist:
${JSON.stringify(ms)}
Discovered safe file tree in "${bundle.name}" (${(bundle.tree || []).length} files shown):
${JSON.stringify((bundle.tree || []).slice(0, 50))}
Main file excerpts (secrets redacted; only inspect what is shown and DO NOT invent unseen code):
${filesText || '(Thư mục hiện chưa có file code nào đọc được — hướng dẫn sinh viên cách bắt đầu mốc đầu tiên thật cụ thể.)'}
Assess real progress honestly based ONLY on the files above against the milestone "doneWhen" criteria, and propose concrete, intern-level next steps.
Return a JSON object:
{"summary_vi": "2-3 concrete Vietnamese sentences evaluating current progress",
 "milestone_status": [{"id": "exact milestone id from checklist", "status": "done"|"in_progress"|"not_started", "note_vi": "1 short honest Vietnamese sentence referencing real files or what is missing"}],
 "strengths_vi": ["1-4 concrete things done well (or good setup choices)"],
 "gaps_vi": ["1-5 concrete missing items, bugs, security/architecture risks, or unmet doneWhen criteria"],
 "next_steps_vi": [{"step": "concrete next action", "detail_vi": "1-2 sentences naming specific files/components/tests to build next"}] (2-5 items),
 "interview_tip_vi": "1-2 Vietnamese sentences on how to talk about this work in an internship interview"}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && isStr(out.summary_vi), 'Thiếu đánh giá tổng quan từ Mentor dự án');
      const validIds = new Set(((input && input.milestones) || []).map(m => m && m.id).filter(Boolean));
      const allowedStatus = new Set(['done', 'in_progress', 'not_started']);
      const seenMs = new Set();
      const milestone_status = arr(out.milestone_status).filter(x => {
        if (!x || !isStr(x.id)) return false;
        const id = x.id.trim();
        if (validIds.size && !validIds.has(id)) return false;
        if (seenMs.has(id)) return false;
        seenMs.add(id);
        return true;
      }).map(x => ({
        id: x.id.trim(),
        status: allowedStatus.has(x.status) ? x.status : 'in_progress',
        note_vi: isStr(x.note_vi) ? x.note_vi.trim() : '',
      }));
      const next_steps_vi = arr(out.next_steps_vi).map(s => {
        if (isStr(s)) return { step: s.trim(), detail_vi: '' };
        if (s && typeof s === 'object' && isStr(s.step || s.title)) {
          return {
            step: String(s.step || s.title).trim(),
            detail_vi: isStr(s.detail_vi || s.detail) ? String(s.detail_vi || s.detail).trim() : '',
          };
        }
        return null;
      }).filter(Boolean).slice(0, 6);
      need(next_steps_vi.length >= 1, 'Mentor dự án cần đề xuất ít nhất 1 bước tiếp theo');
      return {
        summary_vi: out.summary_vi.trim(),
        milestone_status,
        strengths_vi: arr(out.strengths_vi).filter(isStr).map(s => s.trim()).slice(0, 6),
        gaps_vi: arr(out.gaps_vi).filter(isStr).map(s => s.trim()).slice(0, 8),
        next_steps_vi,
        interview_tip_vi: isStr(out.interview_tip_vi) ? out.interview_tip_vi.trim() : '',
      };
    },
  },

  // ---------------- Đợt J: Sửa nội dung lỗi thời ngay trong web ----------------
  content_fix: {
    tier: 'strong',
    prompt: ({ kind, item, note, today, meta }) => {
      const k = String(kind || '');
      const cur = (item && typeof item === 'object') ? item : {};
      const allowed = Content.editableFieldsFor(k, cur);
      const userNote = String(note || '').trim().slice(0, 4000);
      const day = Content.isDay(today) ? today : '';
      const m = meta || {};

      // Với bài DSA chỉ gửi phần đề & ngữ cảnh (không gửi tests hay solution_*) để prompt luôn gọn dưới 26.000 ký tự.
      const itemForPrompt = k === 'dsa'
        ? {
            id: cur.id,
            title: cur.title,
            difficulty: cur.difficulty,
            tags: cur.tags,
            fn: cur.fn,
            params: cur.params,
            types: cur.types,
            statement: cur.statement,
            examples: cur.examples,
            constraints: cur.constraints,
            hints: cur.hints,
          }
        : cur;

      const kindRules = {
        card: `Content kind: "card" (technical interview knowledge card in Vietnamese).
Editable fields ONLY: ${JSON.stringify(allowed)} (plus "verified" = "${day || 'YYYY-MM-DD'}").
Keep "id" and "track" UNCHANGED.${cur.track === 'oop' ? '\nSTRICT SCOPE (track "oop"): Keep this card strictly focused on OOP in C++ (C++17/20). Do NOT mention Kotlin, Java, TypeScript, JavaScript, C#, Python, or React; cite official C++ docs (en.cppreference.com, isocpp.github.io).' : ''}${cur.track === 'cpp' ? '\nSTRICT SCOPE (track "cpp"): Keep this card strictly about C++ (C++17/20) for an intern interview: "concept" and "key_points" in English, "summary" and "pitfalls" in Vietnamese. Leave "example" out of your answer (it is not editable here). Do NOT mention other languages; cite official docs (en.cppreference.com, isocpp.github.io, gcc.gnu.org, cmake.org, google.github.io/googletest, sourceware.org/gdb, valgrind.org).' : ''}${cur.track === 'cpp' || cur.track === 'cv' ? '\nENGLISH "key_points" are the model answer the learner says aloud (and the grading rubric): keep the same number of points and the same ideas, one short sentence each (about 18 words or fewer), written in ' + EASY_EN + '. If you change "key_points" and the card has "answer_vi", update "answer_vi" to say the same ideas in the same order in natural Vietnamese.' : ''}
Schema requirements: "concept" & "summary" non-empty; "key_points" >= 2 strings; "pitfalls" >= 1 string; "applies_to" non-empty; "sources" >= 1 official https:// documentation URLs (reactnative.dev, react.dev, docs.expo.dev, developer.android.com, kotlinlang.org, developer.mozilla.org, typescriptlang.org, en.cppreference.com, isocpp.github.io... — NEVER blogs, NEVER fabricated URLs); "verified" = "${day || 'YYYY-MM-DD'}".`,
        milestone: `Content kind: "milestone" (roadmap milestone or Kotlin/Android learning module in Vietnamese).
Editable fields ONLY: ${JSON.stringify(allowed)}.
Keep "id"${cur.number !== undefined ? ' and "number"' : ''} UNCHANGED.${Array.isArray(m.cardIds) && m.cardIds.length ? '\nIf you touch "cardIds", ONLY use IDs from this exact existing list: ' + JSON.stringify(m.cardIds) + '.' : '\nKeep "cardIds" unchanged unless the user explicitly asks to remove a bad ID.'}
Schema requirements: "title" and "doneWhen" non-empty.${cur.exercise ? ' Keep "exercise" as {title, prompt_vi, requirements: [non-empty strings], starterCode: string}.' : ''}`,
        grammar: `Content kind: "grammar" (English grammar topic for TOEIC S&W, Vietnamese explanations).
Editable fields ONLY: ${JSON.stringify(allowed)} (plus "edited" = "${day || 'YYYY-MM-DD'}").
Keep "id", "level", and "source" UNCHANGED.${Array.isArray(m.groups) && m.groups.length ? '\nAllowed "group" values: ' + JSON.stringify(m.groups) + '.' : ''}
Schema requirements: "title", "rule", "example" non-empty strings; "note" string; "edited" = "${day || 'YYYY-MM-DD'}".`,
        image: `Content kind: "image" (TOEIC Speaking Q3-4 / Writing Q1-5 photo metadata; AI grades answers strictly from "desc_en").
Editable fields ONLY: ["desc_en", "word_pairs"].
Keep "id", "file", "speak", "setting", and "source" 100% UNCHANGED.
Schema requirements: "desc_en" must be clear English description with AT LEAST 15 words; "word_pairs" must be a non-empty array of [word1, word2] pairs (each a non-empty English word/short phrase matching the photo).`,
        dsa: `Content kind: "dsa" (DSA coding problem in Vietnamese).
Editable fields ONLY: ["title", "statement", "constraints", "hints"].
STRICTLY FORBIDDEN to modify: "id", "difficulty", "tags", "fn", "params", "types", "compare", "examples", "tests", "solution_js", "solution_cpp", "cpp", or any "solution_*" field. Return ONLY the same "id" and the updated editable fields ("title", "statement", "constraints", "hints") — do NOT alter function signature or tests.
Schema requirements: "title" & "statement" non-empty; "constraints" >= 1 non-empty strings; "hints" >= 1 non-empty strings.`,
      };

      return `${HEAD}
You are a careful technical & curriculum editor maintaining the "Trạm học" study app (Vietnamese UI).
Today's date: ${day || 'unknown'}.
${kindRules[k] || ('Content kind: "' + k + '". Editable fields ONLY: ' + JSON.stringify(allowed) + '. Keep "id" unchanged.')}

Current item JSON:
${JSON.stringify(itemForPrompt, null, 2)}

User report / note (may include pasted official documentation or links):
"""
${userNote}
"""

Editing rules:
1. ONLY modify parts that the user reported as outdated or incorrect, plus anything directly dependent on that fix. Leave unrelated fields and wording untouched.
2. NEVER change "id" or any non-editable field.
3. Base technical updates ONLY on official documentation (or verified official text pasted by the user). Never guess or invent facts, version numbers, or URLs.
4. Choose "verdict" carefully:
   - "update": you are confident the reported part is outdated/wrong and have enough verified facts to fix it cleanly. Return the complete updated "item" (same "id", all required fields valid), a clear Vietnamese bullet list in "changes_vi", official https:// URLs in "sources" (may be [] for image/DSA wording fixes), and a concise summary in "reason_vi".
   - "no_change": the current item is actually still accurate and up to date. Set "item": null, "changes_vi": [], list official https:// "sources" if relevant, and explain clearly in Vietnamese in "reason_vi".
   - "need_info": you cannot verify the claim confidently (e.g. a brand-new release after your knowledge, unclear what is wrong in a photo, or missing official details). Set "item": null, "changes_vi": [], "sources": [], and in "reason_vi" ask the user specifically what information to paste (e.g. an official docs link, release note excerpt, or what they actually see in the photo).

Return a JSON object:
{"verdict": "update" | "no_change" | "need_info",
 "item": object (updated item with same "id") or null,
 "changes_vi": [short Vietnamese descriptions of each change],
 "sources": [official https:// URLs],
 "reason_vi": "concise Vietnamese explanation"}`;
    },
    validate: (out, input) => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Phản hồi content_fix phải là object JSON');
      const verdict = out.verdict;
      need(verdict === 'update' || verdict === 'no_change' || verdict === 'need_info', 'verdict phải là update, no_change hoặc need_info');

      const rawSources = arr(out.sources).filter(isStr).map(s => s.trim());
      const badSrc = rawSources.find(s => !/^https:\/\//.test(s));
      need(!badSrc, 'Mọi nguồn trong sources phải là link https:// chính thức: ' + (badSrc || ''));
      const sources = Array.from(new Set(rawSources)).slice(0, 15);
      const changes_vi = arr(out.changes_vi).filter(isStr).map(s => s.trim()).slice(0, 20);

      if (verdict === 'no_change' || verdict === 'need_info') {
        need(isStr(out.reason_vi), 'Thiếu lý do reason_vi cho verdict ' + verdict);
        return {
          verdict,
          item: null,
          changes_vi: [],
          sources,
          reason_vi: out.reason_vi.trim(),
        };
      }

      need(out.item && typeof out.item === 'object' && !Array.isArray(out.item), 'Thiếu bản item đã sửa khi verdict là update');
      const cur = input && input.item;
      need(cur && typeof cur === 'object', 'Thiếu mục gốc trong input');
      need(out.item.id === cur.id, 'AI không được đổi id (gốc "' + cur.id + '", nhận "' + String(out.item.id) + '")');
      need(changes_vi.length >= 1, 'Thiếu mô tả thay đổi changes_vi');

      const merged = Content.mergeAndCheckUpdate(input.kind, cur, out.item, {
        today: input.today,
        validateCtx: input.validateCtx,
      });
      need(merged.ok, merged.error || 'Bản sửa không khớp schema của ' + input.kind);

      const reason_vi = isStr(out.reason_vi) ? out.reason_vi.trim() : changes_vi.join('; ');
      return {
        verdict: 'update',
        item: merged.item,
        changes_vi,
        sources,
        reason_vi,
      };
    },
  },

  // Hỏi AI ngay trong bài Lý thuyết phỏng vấn C++ (#/ly-thuyet/bai/<id>)
  theory_ask: {
    tier: 'fast',
    // kind 'project' (8/12): bài Phần 6 · Dự án trong CV (Travel Booking, CopyPro, thực tập AIPOWER)
    prompt: ({ kind, lessonTitle, goals, sectionTitle, sectionText, history, question }) => {
      const isProject = kind === 'project';
      const gList = arr(goals).filter(isStr).slice(0, 6).map(x => '- ' + x.trim()).join('\n');
      const secBlock = isStr(sectionTitle) || isStr(sectionText)
        ? `Current section: "${String(sectionTitle || '').trim().slice(0, 120)}"\n"""${String(sectionText || '').trim().slice(0, 1500)}"""\n`
        : '';
      const hist = arr(history).slice(-10).map(m => (m && m.role === 'user' ? 'Student: ' : 'Mentor: ') + String((m && m.text) || '').slice(0, 600)).join('\n');
      const persona = isProject
        ? 'You are a friendly senior full-stack engineer mentoring a Vietnamese final-year student who must explain their own CV projects (web stack, architecture, data flow, design choices) clearly in internship interviews.'
        : 'You are a friendly senior C++ engineer mentoring a Vietnamese final-year student preparing for a C++ Software Developer Intern interview at Endava.';
      const accuracy = isProject
        ? "- This lesson is about the student's OWN project. Use the lesson goals and the section excerpt as the only source of project facts. Never invent features, files, numbers, libraries or results that the excerpt does not state; if the question needs a project detail that is not there, say you cannot see it in the lesson and suggest how the student could check their code or report. General web concepts (HTTP, REST, JWT, MongoDB, React...) may be explained from official documentation knowledge."
        : '- Stay strictly accurate to C++17, Linux man pages, Git, RFCs, or the section excerpt above; if unsure, say so instead of guessing.';
      const fence = '```';
      const codeLangs = isProject ? `${fence}js, ${fence}ts or ${fence}go` : `${fence}cpp or ${fence}bash`;
      return `${HEAD}
${persona}
Current theory lesson: "${String(lessonTitle || '').trim().slice(0, 160)}"
${gList ? `Lesson goals:\n${gList}\n` : ''}${secBlock}${hist ? `Recent chat in this lesson:\n${hist}\n` : ''}Student's question:
"""${String(question || '').trim().slice(0, 1000)}"""

Rules:
- Answer directly in plain, warm Vietnamese (keep standard ${isProject ? 'web/backend' : 'C++/Linux/network'} English terms and give a quick Vietnamese gloss the first time).
${accuracy}
- Keep it concise and easy to scan (2-5 short sentences or bullet points). If a small code example helps understanding, include at most ONE fenced code block (${codeLangs}, max 12 lines with brief Vietnamese comments), never inline multi-line code.
- End with an optional "follow_hint": ONE tiny Vietnamese self-check question to confirm the student grasped the point (or "" if not needed).
Return ONLY a JSON object: {"reply": string, "follow_hint": string}`;
    },
    validate: out => {
      need(out && typeof out === 'object' && !Array.isArray(out), 'Thiếu câu trả lời lý thuyết');
      need(isStr(out.reply), 'Thiếu nội dung trả lời');
      return {
        reply: out.reply.trim().slice(0, 6000),
        follow_hint: isStr(out.follow_hint) ? out.follow_hint.trim().slice(0, 400) : '',
      };
    },
  },
};

module.exports = {
  kotlinUnsafe, cppAlgoUnsafe, q810Normalize, BUFFER, TASKS };
