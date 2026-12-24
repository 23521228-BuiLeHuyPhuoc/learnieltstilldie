'use strict';
// Bảng cụm động từ để web nhận ra trong bài hôm nay (mục "Học từ trước khi làm bài", 24/12/2026).
// Nguồn người học đã tải về data/user/import/wordlists (bản quyền của nguồn, không lên git, thiếu file thì bảng rỗng):
// - English Vocabulary Profile, mục "phrasal verb" mọi mức A1–C2, xếp mức theo từng nghĩa: evp/EVP-phrasal-verbs.json.
//   Chưa có file này thì dùng tạm phần B2–C1 trong evp/EVP-B2-C1.json.
// - Oxford Phrase List B1–C1: oxford/oxford-phrase-list-b1-c1.txt.
// - PHaVE List, 150 cụm hay gặp nhất (album đã dựng, xem server/phrasal-verbs.js).
// Lấy cụm nào: có nghĩa mức B2 hoặc C1; hoặc chỉ có mức B1 nhưng nằm trong 150 cụm hay gặp nhất (carry out, end up).
// Bỏ: cụm chỉ có mức C2, cụm chưa nguồn nào xếp mức, cụm đã học từ A1–A2, động từ B2–C1 cộng giới từ (rely on: web dạy sẵn
// rely rồi), và danh sách BO bên dưới.
const fs = require('fs');
const path = require('path');
const Core = require('../js/core.js');

const EVP_PV_FILE = path.join('import', 'wordlists', 'evp', 'EVP-phrasal-verbs.json');
const EVP_FILE = path.join('import', 'wordlists', 'evp', 'EVP-B2-C1.json');
const OXFORD_FILE = path.join('import', 'wordlists', 'oxford', 'oxford-phrase-list-b1-c1.txt');

const RANK = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const PARTICLES = new Set(('up down out off on in into over away back through about around round along across apart aside by for from to with of at against after upon '
  + 'forward together under ahead behind as onto').split(' '));
// Giới từ đi sau động từ mà không đổi nghĩa động từ
const PREPS = new Set('to with on upon from of for as by at'.split(' '));

// Không đưa vào bài học trước, vì đoán được nghĩa thẳng từ hai chữ (go back, focus on), hoặc trong bài gần như luôn là động từ thường
// cộng giới từ (come to the city, live on the island). Đọc câu mẫu trong 141 bài và unit sách ngày 24/12/2026 rồi chọn.
const BO = new Set(('add to|agree with|believe in|come back|come down|come on|come to|depend on|depend upon|engage in|engaged in|finish with|focus on|focus upon|get in|get into|get out|get out of|get to|'
  + 'go back|go down|go up|have heard of|hurry up|keep to|key in|know of|live for|live on|live together|live with|look around|look at|make for|make into|move in|move out|put back|run on|see to|stand up|subject to|'
  + 'take around|take back|take round|take to|taken in|work at|work on|write down').split('|'));
// Cụm có nghĩa A1–A2 (nhấc lên, cất cánh) mà nghĩa B2 khác hẳn và hay gặp: vẫn lấy, AI bỏ khi bài dùng nghĩa dễ
const GIU = new Set(['pick up', 'take off']);

// Tân ngữ luôn chen giữa: "get down", "talk into" viết liền là nghĩa thường. Các cụm khác nguồn chỉ ghi dạng tách (bring sth about)
// thì ngoài đời vẫn viết liền được (bring about change, was brought about).
const CHI_TACH = new Set(['get down', 'keep from', 'talk into', 'throw into', 'look on as', 'look upon as']);

const SLOT = /^(?:sb|sth|swh|doing_sth|yourself)(?:\/(?:sb|sth|swh|doing_sth|yourself))*$/;

// Tách mẫu của từ điển thành từng dạng: chữ thường là từ của cụm, [..] là chỗ của tân ngữ.
// "back up sb or back sb up" → [['back', 'up', ['sb']], ['back', ['sb'], 'up']]. "keep (sth) away" có hai dạng, "read over/through sth" là hai cụm.
function parsePattern(base) {
  const text = String(base || '').toLowerCase()
    .replace(/check in\/check into sth/, 'check in or check into sth')
    .replace(/squeeze \(sb\/sth\) in\/squeeze \(sb\/sth\) into sth/, 'squeeze (sb/sth) in or squeeze (sb/sth) into sth')
    .replace('pull in/into sth', 'pull in or pull into sth').replace(/ \(somewhere\)/g, '')
    .replace(/ to do sth\b/g, ' ').replace(/\bbe\/get\b/g, 'be').replace(/\/ ?doing sth/g, '/doing_sth').replace(/doing sth/g, 'doing_sth')
    .replace(/([a-z])\(/g, '$1 (').replace(/\s+/g, ' ').trim();
  const out = [];
  text.split(/\s+or\s+/).forEach(form => {
    let forms = [[]];
    form.split(' ').filter(Boolean).forEach(raw => {
      const x = raw.replace(/^\(|\)$/g, ''), slot = SLOT.test(x), alts = slot ? [x.split('/')] : x.split('/').filter(Boolean);
      const next = [];
      forms.forEach(f => {
        if (raw !== x) next.push(f);   // trong ngoặc: có cũng được, không cũng được
        alts.forEach(v => next.push(slot && Array.isArray(f[f.length - 1]) ? f.slice(0, -1).concat([f[f.length - 1].concat(v)]) : f.concat([v])));
      });
      forms = next;
    });
    // "be taken in", "be getting at": động từ chính là chữ sau be
    forms.map(f => (f[0] === 'be' ? f.slice(1) : f)).forEach(f => { if (f.filter(x => typeof x === 'string').length > 1 && typeof f[0] === 'string') out.push(f); });
  });
  return out;
}
const isWord = x => typeof x === 'string';

// Mẫu để hiện cạnh cụm: "carry out sth / carry sth out". Cụm vừa có tân ngữ vừa không ("take off") thì để trống, vì chưa biết bài dùng dạng nào.
function showPattern(words, forms, be) {
  const obj = forms.filter(f => f.some(x => !isWord(x)));
  if (!obj.length || obj.length < forms.length) return '';
  const label = at => {   // tân ngữ chen giữa (at 0) hoặc đứng sau cùng (at 1): gộp sb, sth của mọi nghĩa
    const xs = new Set([].concat(...obj.map(f => { const n = f.length - 1; return at ? (isWord(f[n]) ? [] : f[n]) : [].concat(...f.slice(0, n).filter(x => !isWord(x))); })));
    if (!xs.size) return '';
    if (xs.has('yourself') && xs.size === 1) return 'yourself';
    return xs.has('sb') ? (xs.has('sth') || xs.has('doing_sth') ? 'sb/sth' : 'sb') : xs.has('sth') ? 'sth' : xs.has('doing_sth') ? 'doing sth' : '';
  };
  const end = label(1), mid = label(0), front = be ? 'be ' : '', at = obj.map(f => f.findIndex(x => !isWord(x)));
  const split = o => words.slice(0, Math.min(...at)).join(' ') + ' ' + o + ' ' + words.slice(Math.min(...at)).join(' ');
  const last = f => !isWord(f[f.length - 1]), tight = obj.some((f, i) => at[i] === f.length - 1), gap = obj.some((f, i) => at[i] < f.length - 1 && !last(f));
  if (!tight) return mid ? front + split(mid) + (obj.some(last) && end ? ' ' + end : '') : '';
  if (!gap || !mid) return end ? front + words.join(' ') + ' ' + end : '';
  const both = mid === end ? mid : 'sb/sth';
  return words.join(' ') + ' ' + both + ' / ' + split(both);
}

// rows: [{ base_word, guideword, level }] của EVP; oxford: chữ của file Oxford Phrase List; phave: [cụm]; cefr: { từ: mức }.
// → [[cụm, cờ, [mức B1–C1], [gợi ý nghĩa], [nghĩa dễ A1–A2], mẫu]]
// cờ: 1 tân ngữ chen giữa được ("carry it out"), 2 viết liền được, 4 có tân ngữ, 8 chen giữa chỉ nhận myself, themselves…,
// 16 tân ngữ đứng sau tiểu từ đầu ("look on sb as sth")
function pvTable(rows, oxford, phave, cefr) {
  const all = new Map(), lv = cefr || {};
  const add = (base, level, guide) => parsePattern(base).forEach(f => {
    const words = f.filter(isWord), key = words.join(' '), at = f.findIndex(x => !isWord(x)), last = f.lastIndexOf(words[words.length - 1]);
    const e = all.get(key) || { key, words, senses: [] };
    e.senses.push({ level, guide: String(guide || '').trim().toLowerCase(), f, be: /^be[ /]/i.test(base), flag: (at > 0 && at < last ? 1 : 2) | (at > 0 ? 4 : 0) | (at > 0 && at < last && f[at].join() === 'yourself' ? 8 : 0) | (at > 1 && at < last ? 16 : 0) });
    all.set(key, e);
  });
  (Array.isArray(rows) ? rows : []).forEach(r => { if (r && RANK[r.level]) add(r.base_word, r.level, r.guideword); });
  const verbs = new Set(Array.from(all.values()).map(e => e.words[0]));
  String(oxford || '').split(/\r?\n/).forEach(line => {
    const m = line.match(/^(B1|B2|C1):\s*(.*)$/);
    if (m) m[2].split(' | ').forEach(p => {
      if (parsePattern(p).every(f => {
        // Danh sách Oxford có đủ loại cụm (in terms of, benefit from): chỉ lấy động từ đi với tiểu từ
        const words = f.filter(isWord), verb = verbs.has(words[0]) || /^(?:account|aim|apply|appeal|charge|result)(?:s|d|ed)?$/.test(words[0]);
        return words.length <= 4 && verb && words.slice(1).every(x => PARTICLES.has(x));
      })) add(p, m[1], '');
    });
  });
  const top = new Set((Array.isArray(phave) ? phave : []).map(x => Core.normalizeText(x)));
  const levelOf = v => [v].concat(Core.vocabLemmaCands(v)).map(c => lv[Core.normalizeText(c)]).find(Boolean) || '';
  const uniq = xs => Array.from(new Set(xs.filter(Boolean)));
  const out = [];
  all.forEach(e => {
    const use = e.senses.filter(s => RANK[s.level] < 6), hard = use.filter(s => RANK[s.level] > 2).sort((a, b) => RANK[a.level] - RANK[b.level]), easy = use.filter(s => RANK[s.level] < 3);
    if (BO.has(e.key) || !(hard.some(s => RANK[s.level] > 3) || (hard.length && !easy.length && top.has(e.key))) || (easy.length && !GIU.has(e.key))) return;
    if (e.words.length === 2 && PREPS.has(e.words[1]) && /^(?:B2|C1)$/.test(levelOf(e.words[0]))) return;
    const flag = use.reduce((n, s) => n | (s.flag & 23), 0) | (use.filter(s => s.flag & 1).length && use.filter(s => s.flag & 1).every(s => s.flag & 8) ? 8 : 0) | (CHI_TACH.has(e.key) ? 0 : 2);
    out.push([e.key, flag, uniq(hard.map(s => s.level)), uniq(hard.map(s => s.guide)), uniq(easy.map(s => s.guide)), showPattern(e.words, hard.map(s => s.f), hard.every(s => s.be))]);
  });
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

// Đọc file nguồn trong máy. → { rows, oxford }
function loadPvSources(userDir) {
  const text = f => { try { return fs.readFileSync(path.join(userDir, f), 'utf8'); } catch (e) { return ''; } };
  const json = f => { try { const x = JSON.parse(text(f)); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
  if (!userDir) return { rows: [], oxford: '' };
  const full = json(EVP_PV_FILE);
  return { rows: full.length ? full : json(EVP_FILE).filter(r => r && r.part_of_speech === 'phrasal verb'), oxford: text(OXFORD_FILE) };
}

module.exports = { EVP_PV_FILE, parsePattern, pvTable, loadPvSources };
