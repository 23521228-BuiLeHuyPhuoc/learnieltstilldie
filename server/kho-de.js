/* Kho đề TOEIC S&W do AI soạn: tình huống gợi ý để đề đa dạng, và chặn đề trùng theo nội dung (không chỉ theo tên chủ đề).
   - Danh sách tình huống do Claude tự viết (không chép đề thật của ETS/IIG, vốn có bản quyền). Mỗi lượt soạn bốc ngẫu nhiên vài
     tình huống chưa dùng gần đây giao cho AI, nên đề phủ rộng thay vì xoay quanh vài chủ đề quen.
   - "Dấu vân tay" nội dung: tập từ nội dung của đề (bỏ từ chức năng); hai đề có độ trùng (Jaccard) từ 0,5 trở lên coi là trùng.
   Hàm thuần, test trong tests/kho-de.test.js. */
'use strict';

const TINH_HUONG = {
  s_q12: [
    'airport gate change announcement', 'train delay announcement', 'museum audio tour introduction', 'radio advertisement for a furniture store',
    'TV weather report', 'library closing-time announcement', 'supermarket weekend sale announcement', 'hotel welcome message for guests',
    'recorded phone message for a dental clinic', 'introduction of a guest speaker at a conference', 'local news report about a new bridge',
    'gym membership advertisement', 'theater performance announcement', 'city bus route change notice', 'company voicemail greeting',
    'cooking show introduction', 'farmers market advertisement', 'tour bus guide welcome', 'department store closing announcement',
    'new restaurant opening advertisement', 'podcast episode introduction', 'shopping mall parking notice', 'art gallery exhibition announcement',
    'radio traffic report', 'flight boarding announcement', 'awards ceremony introduction', 'charity fun run announcement',
    'electronics store sale advertisement', 'community center class advertisement', 'job fair announcement', 'factory safety reminder',
    'cruise ship activity announcement', 'hospital visiting hours message', 'bank holiday opening hours message', 'car rental advertisement',
    'software product launch announcement', 'science museum new exhibit', 'zoo feeding time announcement', 'stadium event announcement',
    'university open day welcome', 'real estate advertisement', 'business news report', 'bookstore author event announcement',
    'coffee shop loyalty program advertisement', 'internet service outage message', 'office building maintenance notice',
    'airline lost baggage message', 'hotel spa advertisement', 'garden center advertisement', 'local music festival announcement',
    'ferry schedule announcement', 'pharmacy recorded message', 'conference room change announcement', 'cinema snack bar advertisement',
  ],
  s_q57: [
    'shopping for clothes', 'public transportation', 'reading habits', 'exercise and fitness', 'eating out', 'online shopping',
    'vacations', 'smartphone use', 'listening to music', 'watching movies', 'cooking at home', 'coffee shops', 'public libraries',
    'museums', 'getting the news', 'working from home', 'commuting to work or school', 'weekend activities', 'pets', 'gardening',
    'volunteering', 'learning a foreign language', 'social media', 'banking', 'staying at hotels', 'favorite season', 'attending sports events',
    'grocery shopping', 'buying furniture', 'buying electronics', 'hair salons', 'cycling', 'city parks', 'live concerts', 'online courses',
    'video games', 'birthday celebrations', 'your neighborhood', 'looking for a job', 'breakfast habits', 'photography', 'board games',
    'drinking tea', 'fast food', 'streaming services', 'buying a car', 'renting an apartment', 'local festivals', 'shopping malls',
    'visiting the dentist', 'using taxis and ride-sharing', 'wearing a watch', 'mobile banking apps', 'reading magazines',
  ],
  s_q810: [
    'conference agenda', 'business trip itinerary', 'job interview schedule', 'workshop timetable', 'training course schedule',
    'company retreat program', 'trade show schedule', 'community center class schedule', 'product launch event program',
    'seminar series', 'museum guided tour schedule', 'hotel event room bookings', 'new employee orientation schedule',
    'film festival program', 'cooking class schedule', 'charity dinner program', 'sales meeting agenda', 'library events calendar',
    'fitness center class timetable', 'university open day schedule', 'clinic appointment schedule', 'summer concert series',
    'professional development day', 'restaurant group reservations', 'author book tour', 'art workshop series', 'IT training sessions',
    'city walking tours', 'volunteer shift schedule', 'staff training week', 'photography club meetings', 'investor meeting schedule',
  ],
  s_q11: [
    'working from home versus working in an office', 'learning online versus in a classroom', 'the importance of teamwork',
    'the best way to learn a new skill', 'whether companies should provide free lunch', 'living in a city versus the countryside',
    'the importance of hobbies', 'traveling alone or in a group', 'reading books versus watching films', 'public transportation versus driving',
    'whether students should have part-time jobs', 'the most important quality of a manager', 'saving money versus enjoying it now',
    'using technology in schools', 'a four-day work week', 'buying versus renting a home', 'the importance of exercise for workers',
    'learning from mistakes', 'working for a big company or a small company', 'printed newspapers in the future', 'wearing uniforms at work',
    'video meetings versus face-to-face meetings', 'whether a university degree is necessary', 'cooking at home versus eating out',
    'shopping online versus in stores', 'changing jobs often', 'the importance of first impressions', 'working long hours for high pay',
    'whether children should learn to code', 'the best age to start working', 'team leaders chosen by managers or by the team',
    'getting advice from friends or experts', 'the most useful invention of the last 50 years', 'volunteering as part of school',
  ],
  w_email: [
    'request for a refund', 'broken office equipment', 'rescheduling a meeting', 'job applicant asking about a position',
    'late delivery complaint', 'invitation to a company event', 'hotel booking inquiry', 'request for a product catalog',
    'new employee asking about training', 'supplier price change', 'conference registration', 'apartment repair request',
    'gym membership question', 'volunteer sign-up', 'catering order for an event', 'software subscription problem',
    'arranging a business trip', 'parking permit at work', 'library membership renewal', 'internship inquiry', 'office move',
    'feedback survey request', 'lost item at a hotel', 'workshop speaker invitation', 'billing error', 'shipping a sample product',
    'team lunch planning', 'customer asking about warranty', 'building cleaning schedule', 'joining a professional association',
  ],
  w_essay: [
    'working from home', 'online learning', 'teamwork versus working alone', 'job security versus high salary', 'the role of technology at work',
    'retirement age', 'company dress codes', 'learning a second language', 'the value of internships', 'competition at work',
    'public transportation funding', 'social media at work', 'business travel versus video calls', 'starting your own business',
    'the importance of work experience over grades', 'shorter working weeks', 'advertising and children', 'tourism and local communities',
    'paying for higher education', 'the best way to motivate employees', 'small shops versus big supermarkets', 'environmental rules for companies',
    'working at one company for a long time', 'the role of older workers', 'artificial intelligence in daily life', 'open-plan offices',
  ],
};

// Tối giản: bốc n tình huống ngẫu nhiên, ưu tiên cái chưa có trong danh sách đã dùng gần đây
function chonTinhHuong(kind, n, recent, rnd) {
  const list = TINH_HUONG[kind];
  if (!list || !n) return [];
  const r = rnd || Math.random;
  const daDung = new Set((recent || []).map(x => String(x).toLowerCase()));
  const tron = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const moi = tron(list.filter(x => !daDung.has(x.toLowerCase())));
  const cu = tron(list.filter(x => daDung.has(x.toLowerCase())));
  return moi.concat(cu).slice(0, n);
}

const TU_CHUC_NANG = new Set(('a an the and or but of to in on at for with from by about as is are was were be been being this that these those it its ' +
  'you your we our they their he she his her i me my will would can could should may might do does did have has had not no so if than then ' +
  'there here what which who when where how why all any each some more most very just also into out up down over please').split(' '));
function tapTu(text) {
  return new Set(String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !TU_CHUC_NANG.has(w)));
}
// Nội dung chính của đề theo dạng (để so trùng)
function noiDung(kind, it) {
  if (!it) return '';
  if (kind === 's_q12') return it.text || '';
  if (kind === 's_q57') return [it.intro].concat(it.questions || []).join(' ');
  if (kind === 's_q810') return [it.title].concat(it.lines || [], it.questions || []).join(' ');
  if (kind === 's_q11' || kind === 'w_essay') return it.question || '';
  if (kind === 'w_email') return [it.email && it.email.subject, it.email && it.email.body].join(' ');
  return it.topic || '';
}
function vanTay(kind, it) { return Array.from(tapTu(noiDung(kind, it))).sort().join(' '); }
function doTrung(a, b) {
  const A = new Set(String(a || '').split(' ').filter(Boolean)), B = new Set(String(b || '').split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let chung = 0;
  A.forEach(w => { if (B.has(w)) chung++; });
  return chung / (A.size + B.size - chung);
}
// Đề "it" có trùng với một dấu vân tay đã có không (ngưỡng mặc định 0,5)
function biTrung(kind, it, vanTayDaCo, nguong) {
  const v = vanTay(kind, it);
  if (!v) return false;
  const t = nguong === undefined ? 0.5 : nguong;
  return (vanTayDaCo || []).some(x => doTrung(v, x) >= t);
}

module.exports = { TINH_HUONG, chonTinhHuong, vanTay, doTrung, biTrung, noiDung };
