/* Mẫu prompt và hàm kiểm kết quả cho từng loại việc gửi agy. */
'use strict';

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
function avoidLine(avoid) { return avoid && avoid.length ? '\nAvoid these topics that were used recently: ' + JSON.stringify(avoid.slice(-25)) + '.' : ''; }

// ---------------- Soạn sẵn (buffer) ----------------
const BUFFER = {
  vocab_quiz: {
    target: 30, batch: 12,
    prompt: ({ words }) => `${HEAD}
Create one TOEIC Part 5 style fill-in-the-blank question for EACH word below.
- Business or office context, 12-24 words, realistic. Use a different situation for every question.
- Replace the target word (in the grammatically correct form) with "____" exactly once.
- Give 4 options: the correct form of the target word plus 3 plausible distractors that are real English words of the same part of speech.
Words (copy each "id" into "wordId"): ${JSON.stringify(words.map(w => ({ id: w.id, word: w.word, pos: w.pos, meaning_vi: w.meaning })))}
Return a JSON array; each item: {"wordId": string, "sentence": string containing ____, "options": [4 strings], "answer": index 0-3 of the correct option, "explain_vi": one short Vietnamese sentence, "translation_vi": Vietnamese translation of the complete sentence}`,
    validate: (out, { words }) => {
      const ids = new Set(words.map(w => w.id));
      const items = arr(out).filter(it => it && ids.has(it.wordId) && isStr(it.sentence) && it.sentence.includes('____') &&
        Array.isArray(it.options) && it.options.length === 4 && it.options.every(isStr) && new Set(it.options).size === 4 && isInt(it.answer, 0, 3));
      need(items.length, 'Không có câu trắc nghiệm hợp lệ');
      return items;
    },
  },
  s_q12: {
    target: 4, batch: 4,
    prompt: ({ n, avoid }) => `${HEAD}
Create ${n} TOEIC Speaking Questions 1-2 ("Read a text aloud") passages.
- Each passage is 40-70 words, a realistic text that is read aloud: a public announcement, a radio or TV advertisement, a recorded telephone message, an introduction of a speaker or a TV/radio program, a tour or event announcement, a short news or weather report.
- Use a different type and situation for every passage. Include features that test pronunciation and intonation: at least one list of three items (e.g. "shoes, bags, and jackets"), a question, some proper nouns, and a number, time or price.${avoidLine(avoid)}
Return a JSON array of {"topic": short English label (2-5 words), "type": e.g. "announcement", "text": the passage}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.text) && words(it.text) >= 30 && words(it.text) <= 90);
      need(items.length, 'Không có đoạn đọc hợp lệ'); return items;
    },
  },
  s_q810: {
    target: 2, batch: 2,
    prompt: ({ n, avoid }) => `${HEAD}
Create ${n} TOEIC Speaking Questions 8-10 sets ("Respond to questions using information provided").
Each set has:
- "title": the title of a written document such as a conference agenda, a travel itinerary, a job interview schedule, a class or workshop timetable, an event program, or a price list.
- "lines": 7-12 lines of that document as plain text. Use " | " to separate columns in table rows (e.g. "9:00 A.M. | Opening remarks | Dr. Linda Park"). Include a date, a location, times, names and one or two notes (e.g. a cancellation, a fee, "lunch provided").
- "caller": 1-2 sentences in which a person calls (or asks) the test taker about the document, e.g. "Hi, this is Mark. I'm attending the workshop next week, and I'd like to ask a few questions."
- "questions": exactly 3 spoken questions from that person:
  Question 8 asks for one or two basic facts (date, time, place, price).
  Question 9 states something the caller BELIEVES that is WRONG according to the document and asks for confirmation, so the test taker must correct it.
  Question 10 asks for all details about two or more related items (e.g. "Could you tell me about all the sessions in the afternoon?").
Every answer must be findable in the lines.${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "title": string, "lines": [strings], "caller": string, "questions": [q8, q9, q10]}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.title) && Array.isArray(it.lines) && it.lines.length >= 4 && it.lines.every(isStr) &&
        Array.isArray(it.questions) && it.questions.length === 3 && it.questions.every(isStr));
      items.forEach(it => { if (!isStr(it.caller)) it.caller = ''; });
      need(items.length, 'Không có bộ đề Q8–10 hợp lệ'); return items;
    },
  },
  s_q11: {
    target: 4, batch: 4,
    prompt: ({ n, avoid }) => `${HEAD}
Create ${n} TOEIC Speaking Question 11 ("Express an opinion") prompts.
Each asks for the test taker's opinion on a familiar topic (work, study, technology, community, daily life). Mix the formats: agree/disagree with a statement, choose between two or three options, or "what is the most important ...". End each prompt with "Give specific reasons and examples to support your opinion."${avoidLine(avoid)}
Return a JSON array of {"topic": short English label (2-5 words), "question": the full prompt}`,
    validate: out => { const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.question)); need(items.length, 'Không có đề hợp lệ'); return items; },
  },
  s_q57: {
    target: 3, batch: 3,
    prompt: ({ n, avoid }) => `${HEAD}
Create ${n} TOEIC Speaking Questions 5-7 sets ("Respond to questions").
Each set has an intro such as "Imagine that a [company/organization] is doing research in your area. You have agreed to participate in a telephone interview about [topic]." followed by 3 questions:
- Question 5 and Question 6: short questions (when, where, how often, who with, what kind...). Question 6 may contain two small parts.
- Question 7: a longer question asking for a preference, recommendation or explanation with reasons.${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "intro": string, "questions": [q5, q6, q7]}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.intro) && Array.isArray(it.questions) && it.questions.length === 3 && it.questions.every(isStr));
      need(items.length, 'Không có bộ đề hợp lệ'); return items;
    },
  },
  w_email: {
    target: 3, batch: 3,
    prompt: ({ n, avoid }) => `${HEAD}
Create ${n} TOEIC Writing Questions 6-7 tasks ("Respond to a written request").
Each task: a realistic workplace or customer email of 60-110 words with sender, recipient, subject and date, plus directions such as "Respond to the email as if you are [role]. In your email, ask TWO questions and make ONE suggestion." Vary the required elements between tasks (e.g. give TWO suggestions and ask ONE question; describe TWO problems and make ONE request; give THREE pieces of information).${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "email": {"from": string, "to": string, "subject": string, "sent": string, "body": string}, "directions": string}`,
    validate: out => {
      const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.directions) && it.email && isStr(it.email.body) && isStr(it.email.subject));
      need(items.length, 'Không có đề email hợp lệ'); return items;
    },
  },
  w_essay: {
    target: 3, batch: 3,
    prompt: ({ n, avoid }) => `${HEAD}
Create ${n} TOEIC Writing Question 8 prompts ("Write an opinion essay").
Each presents a familiar issue (workplace, education, technology, society) as an agree/disagree statement or a choice between options, and ends with "Give reasons or examples to support your opinion."${avoidLine(avoid)}
Return a JSON array of {"topic": short English label, "question": the full prompt}`,
    validate: out => { const items = arr(out).filter(it => it && isStr(it.topic) && isStr(it.question)); need(items.length, 'Không có đề hợp lệ'); return items; },
  },
};

// Mô tả và thang điểm từng dạng Speaking (dùng khi chấm).
const SPEAK_KIND = {
  s_q12: { max: 3, desc: 'Questions 1-2, read a text aloud (45 seconds to prepare, 45 seconds to read). Score scale 0-3. ETS rates pronunciation, and intonation and stress.',
    rate: 'Compare the transcript with the original text word by word. Words that were replaced by a different word or skipped suggest a pronunciation problem or a reading slip. Intonation cannot be heard from a transcript, so give only general advice for this text. Do not penalize punctuation or capitalization differences, and treat numbers written as digits or words as equal.',
    better: 'the original text with " / " marking natural pauses' },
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
    prompt: ({ word, hint }) => `${HEAD}
Give dictionary information for the English word or phrase "${word}" as commonly used in business / TOEIC contexts${hint ? ' (Vietnamese meaning hint: ' + hint + ')' : ''}.
Return a JSON object: {"word": string, "ipa": American IPA between slashes, "pos": one of "noun","verb","adj","adv","phrase","prep", "meaning": concise Vietnamese meaning (max 12 words), "examples": [{"en": string, "vi": string}, {"en": string, "vi": string}]}`,
    validate: out => { need(out && isStr(out.word) && isStr(out.meaning), 'Thiếu từ hoặc nghĩa'); out.examples = arr(out.examples).filter(e => e && isStr(e.en)); return out; },
  },

  grade_sentence: {
    tier: 'fast',
    prompt: ({ word, pos, meaning, sentence }) => `${HEAD}
You are a supportive English tutor for a Vietnamese learner preparing for TOEIC Writing.
Target word: "${word}"${pos ? ' (' + pos + ')' : ''}${meaning ? ', Vietnamese meaning: ' + meaning : ''}.
The learner wrote ONE English sentence that must use the target word (any correct inflected form is fine):
"""${sentence}"""
Judge it: "ok" is true only if the sentence is grammatical, uses the target word (or its correct form) with the right meaning and part of speech, and makes sense. Small punctuation or capitalization slips alone do not make it false.
Return a JSON object: {"ok": boolean, "fixed": the learner's sentence with the minimal corrections needed (identical to the original if nothing is wrong), "why_vi": 1-2 short Vietnamese sentences explaining what is right or wrong, "better": one natural example sentence using the target word in a business or office context}`,
    validate: (out, input) => {
      need(out && typeof out.ok === 'boolean' && isStr(out.why_vi), 'Thiếu kết quả chấm câu');
      if (!isStr(out.fixed)) out.fixed = input.sentence;
      if (!isStr(out.better)) out.better = '';
      return out;
    },
  },

  grade_writing: {
    tier: 'strong',
    prompt: ({ kind, task, answer, minutes, recurring }) => {
      const isEmail = kind === 'w_email';
      return `${HEAD}
You are an experienced TOEIC Writing rater and a supportive tutor for a Vietnamese learner.
Task type: ${isEmail ? 'Questions 6-7, respond to a written request (email). ETS score scale 0-4.' : 'Question 8, opinion essay (about 300 words expected). ETS score scale 0-5.'}
Task:
"""${task}"""
Learner's answer (written in about ${minutes} minutes):
"""${answer}"""
${recurring && recurring.length ? 'Mistake types this learner made in earlier attempts (check whether they repeat): ' + JSON.stringify(recurring) : ''}
Rate with the official TOEIC Writing criteria (${isEmail ? 'completes every required element, quality and variety of sentences, vocabulary, organization, appropriate tone' : 'opinion supported by reasons and examples, organization, grammar, vocabulary, length'}).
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
    validate: out => { need(out && typeof out.score === 'number' && isStr(out.summary_vi), 'Thiếu điểm hoặc nhận xét'); out.issues = arr(out.issues); out.task_check = arr(out.task_check); out.upgrades = arr(out.upgrades); out.tips_vi = arr(out.tips_vi); out.recurring = arr(out.recurring); return out; },
  },

  grade_speaking: {
    tier: 'strong',
    prompt: ({ kind, intro, parts, recurring, passage, info }) => {
      const k = SPEAK_KIND[kind] || SPEAK_KIND.s_q11;
      return `${HEAD}
You are an experienced TOEIC Speaking rater and a supportive tutor for a Vietnamese learner.
You only get an automatic speech-to-text transcript. It may contain recognition errors; a word that looks misrecognized can hint at unclear pronunciation, so mention such cases carefully as possible pronunciation issues.
Task type: ${k.desc}
${kind === 's_q12' && passage ? 'Original text the learner had to read aloud: """' + passage + '"""' : ''}
${kind === 's_q810' && info ? 'Information shown to the learner (document "' + info.title + '"):\n"""' + (info.lines || []).join('\n') + '"""' + (info.caller ? '\nThe caller said first: "' + info.caller + '"' : '') : ''}
${intro ? 'Intro: """' + intro + '"""' : ''}
${parts.map((p, i) => `Part ${i + 1}. ${kind === 's_q12' ? 'Task: read the text aloud.' : 'Question: """' + p.question + '"""'} Time limit: ${p.seconds} seconds. Transcript: """${p.transcript || '(no speech recognized)'}"""`).join('\n')}
${recurring && recurring.length ? 'Mistake types from earlier attempts: ' + JSON.stringify(recurring) : ''}
${k.rate}
Return a JSON object:
{"parts": [{"score": number, "score_max": ${k.max}, "comment_vi": string, "better_answer": ${k.better}}] (one per part, same order),
 "summary_vi": 2-3 Vietnamese sentences,
 "issues": [{"quote": text from the transcript, "fix": corrected English, "why_vi": short Vietnamese explanation}] (max 8${kind === 's_q12' ? '; may be empty' : ''}),
 "pronunciation_hints_vi": [Vietnamese notes about words that may have been mispronounced],${kind === 's_q12' ? `
 "reading_check": [{"word": word or short phrase from the original text, "heard": what the transcript shows instead ("" if it was skipped), "note_vi": short Vietnamese pronunciation tip}] (max 10, most important first),
 "intonation_vi": [2-3 Vietnamese tips about pausing, stress and intonation for THIS text, e.g. where to pause, rising/falling tone in the list and the question],` : ''}
 "tips_vi": [2-3 concrete Vietnamese tips],
 "recurring": [short English labels of mistake types]}`;
    },
    validate: (out, input) => {
      out.parts = arr(out.parts);
      need(out.parts.length === input.parts.length && out.parts.every(p => p && typeof p.score === 'number'), 'Số phần chấm không khớp');
      const max = (SPEAK_KIND[input.kind] || SPEAK_KIND.s_q11).max;
      out.parts.forEach(p => { if (typeof p.score_max !== 'number' || p.score_max <= 0) p.score_max = max; p.score = Math.max(0, Math.min(p.score_max, p.score)); });
      out.issues = arr(out.issues); out.tips_vi = arr(out.tips_vi); out.pronunciation_hints_vi = arr(out.pronunciation_hints_vi); out.recurring = arr(out.recurring);
      if (input.kind === 's_q12') { out.reading_check = arr(out.reading_check).filter(x => x && isStr(x.word)); out.intonation_vi = arr(out.intonation_vi); }
      return out;
    },
  },

  interview_ask: {
    tier: 'fast',
    prompt: ({ card, lang, avoid }) => `${HEAD}
You are a friendly but rigorous technical interviewer for a mobile developer internship (React Native / Android) in Vietnam.
Interview language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
Base the question strictly on this knowledge card and do not go beyond it:
${JSON.stringify({ concept: card.concept, summary: card.summary, key_points: card.key_points, pitfalls: card.pitfalls })}
Ask ONE open interview question that checks real understanding (why / how / when / trade-offs / a small realistic scenario), not a pure definition question.${avoid && avoid.length ? '\nDo not repeat these questions asked before: ' + JSON.stringify(avoid.slice(-8)) : ''}
Return a JSON object: {"question": string}`,
    validate: out => { need(out && isStr(out.question), 'Thiếu câu hỏi'); return out; },
  },

  interview_reply: {
    tier: 'fast',
    prompt: ({ card, lang, turns, followupsLeft }) => `${HEAD}
You are a friendly but rigorous technical interviewer for a mobile developer internship. Language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
Knowledge card for this question (the reference truth): ${JSON.stringify({ concept: card.concept, summary: card.summary, key_points: card.key_points, pitfalls: card.pitfalls })}
Conversation for this question so far:
${turns.map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}
Follow-ups left: ${followupsLeft}.
If the candidate's last answer is vague, incomplete or partly wrong AND follow-ups left > 0: give 1-2 sentences of encouraging feedback that names what is missing WITHOUT giving the full answer, then ask ONE deeper follow-up question.
Otherwise: give 1-2 sentences of feedback and end this question.
Return a JSON object: {"feedback": string, "action": "followup" or "done", "followup": string (empty string when done)}`,
    validate: out => {
      need(out && isStr(out.feedback) && (out.action === 'followup' || out.action === 'done'), 'Sai định dạng lượt trả lời');
      if (out.action === 'followup' && !isStr(out.followup)) out.action = 'done';
      return out;
    },
  },

  // "Dự án của bạn": server gắn sẵn input.excerpt (đoạn code đã che bí mật) và input.project trước khi gọi prompt.
  interview_ask_project: {
    tier: 'fast',
    project: true,
    prompt: ({ project, excerpt, lang, avoid }) => `${HEAD}
You are a senior engineer interviewing a candidate for a React Native / mobile developer internship in Vietnam. This part of the interview is about the candidate's OWN project "${project.name}", which they wrote themselves.
Interview language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
${project.readme ? 'Project README (excerpt):\n"""' + project.readme + '"""\n' : ''}${codeBlock(excerpt)}
Ask ONE question that a real interviewer would ask the author about this code. Pick one angle: why it is designed this way and the trade-offs; how a concrete flow runs step by step (for example what happens when a player disconnects or sends an invalid move); error handling and edge cases; race conditions or concurrency; security (cheating, trusting the client); how it is tested; or how to extend or scale it.
Refer to concrete names (functions, classes, events, fields) that appear in the excerpt. Do not ask the candidate to recite code, and do not ask about things that are not in the excerpt or the README.${avoid && avoid.length ? '\nDo not repeat these questions asked before: ' + JSON.stringify(avoid.slice(-8)) : ''}
Return a JSON object: {"question": string, "angle": short English label of the angle}`,
    validate: out => { need(out && isStr(out.question), 'Thiếu câu hỏi'); return out; },
  },

  interview_reply_project: {
    tier: 'fast',
    project: true,
    prompt: ({ project, excerpt, lang, turns, followupsLeft }) => `${HEAD}
You are a senior engineer interviewing a candidate about their OWN project "${project.name}" for a mobile developer internship. Language: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
${codeBlock(excerpt)}
The code above is the reference truth. If the candidate describes behaviour that contradicts the excerpt, point it out gently. If they talk about code outside the excerpt, accept plausible explanations but do not invent details about it.
Conversation for this question so far:
${turns.map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}
Follow-ups left: ${followupsLeft}.
If the candidate's last answer is vague, incomplete or contradicts the code AND follow-ups left > 0: give 1-2 sentences of encouraging feedback that names what is missing WITHOUT giving the full answer, then ask ONE deeper follow-up (why this choice, what happens if..., how would you test or extend it).
Otherwise: give 1-2 sentences of feedback and end this question.
Return a JSON object: {"feedback": string, "action": "followup" or "done", "followup": string (empty string when done)}`,
    validate: out => {
      need(out && isStr(out.feedback) && (out.action === 'followup' || out.action === 'done'), 'Sai định dạng lượt trả lời');
      if (out.action === 'followup' && !isStr(out.followup)) out.action = 'done';
      return out;
    },
  },

  interview_summary: {
    tier: 'strong',
    project: true, // server gắn đoạn code (it.code) cho những câu về dự án của người dùng
    prompt: ({ lang, items }) => `${HEAD}
You interviewed a candidate for a mobile developer internship. Language for your feedback: ${lang === 'en' ? 'English' : 'Vietnamese (English technical terms are fine)'}.
For each question below you get the reference (a knowledge card, or an excerpt of the candidate's own code) and the full exchange.
${items.map((it, i) => `### Question ${i + 1} (cardId: ${it.card.id})
${it.card.track === 'project'
    ? 'Excerpt of the candidate\'s own code, file ' + it.card.concept + ' (may be truncated; judge explanations about the rest of the project by plausibility):\n"""\n' + (it.code || '') + '\n"""'
    : 'Card: ' + JSON.stringify({ concept: it.card.concept, key_points: it.card.key_points, pitfalls: it.card.pitfalls })}
Exchange:
${it.turns.map(t => (t.role === 'interviewer' ? 'Interviewer: ' : 'Candidate: ') + t.text).join('\n')}`).join('\n\n')}
Return a JSON object:
{"items": [{"cardId": string, "score": integer 1-5, "good": what the candidate did well, "missing": what was missing or wrong, "model_answer": a concise strong answer (3-6 sentences)}] (same order),
 "overall": 2-3 encouraging sentences with what to study next}`,
    validate: (out, input) => {
      out.items = arr(out.items);
      need(out.items.length === input.items.length && out.items.every(it => it && isInt(Math.round(it.score), 1, 5)), 'Số câu tổng kết không khớp');
      need(isStr(out.overall), 'Thiếu nhận xét chung');
      return out;
    },
  },
};

module.exports = { BUFFER, TASKS };
