'use strict';
// Sách trong Tủ sách (19/12): bảng unit → trang PDF → chỗ học trong web, và tách mục từ của từng unit thành album.
// - Ngữ pháp (Cambridge Grammar for IELTS, Advanced Grammar in Use): unit gắn vào chủ điểm ngữ pháp (sid "g-<mã chủ điểm>").
// - Từ vựng (Vocabulary for IELTS Advanced, English Vocabulary / Collocations / Idioms / Phrasal Verbs in Use Advanced):
//   unit gắn vào chủ đề IELTS (sid "v-<mã chủ đề>"), phrasal verb vào "v-pv", vài unit vào bài Writing/Speaking.
// - Collins Reading / Speaking / Writing for IELTS: unit gắn vào bài chiến thuật Reading và bài học Speaking/Writing.
// Chỉ lưu số unit, tên unit (theo mục lục) và số trang in; nội dung sách không vào repo. Mục từ của từng unit lấy từ
// chỉ mục cuối sách trên máy người học (scripts/build-book-units.js), lưu ở data/user/wordlists/book-unit-albums.json.
const PV = require('./phrasal-verbs.js');
const { unitPhan } = require('./book-parts.js');

const BOOK_GROUP = 'Sách từ vựng (in Use)';
const BOOK_PREFIX = 'Sách · ';

// page(n): trang in đầu unit; offset: trang PDF = trang in + offset (đã đối chiếu ảnh trang đầu unit 19/12)
const BOOKS = [
  {
    key: 'gfi', re: /Cambridge Grammar for IELTS/i, book: 'Cambridge Grammar for IELTS', short: 'Grammar for IELTS', offset: 13,
    pages: [1, 8, 18, 27, 38, 48, 55, 64, 73, 80, 90, 98, 107, 114, 123, 133, 144, 154, 164, 173, 184, 191, 198, 210, 216],
    titles: ['Present tenses', 'Past tenses 1', 'Present perfect', 'Past tenses 2', 'Future 1', 'Future 2', 'Countable and uncountable nouns',
      'Referring to nouns', 'Pronouns and referencing', 'Adjectives and adverbs', 'Comparing things', 'The noun phrase', 'Modals 1', 'Modals 2',
      'Reported speech', 'Verb + verb patterns', 'Likelihood based on conditions 1', 'Likelihood based on conditions 2', 'Prepositions',
      'Relative clauses', 'Ways of organising texts', 'The passive', 'Linking ideas', 'Showing your position in a text', 'Nominalisation in written English'],
    map: {
      1: ['g-hien-tai-don-present-simple', 'g-hien-tai-tiep-dien-present-continuous'],
      2: ['g-qua-khu-don-past-simple', 'g-qua-khu-tiep-dien-past-continuous'],
      3: ['g-hien-tai-hoan-thanh-present-perfect', 'g-hien-tai-hoan-thanh-tiep-dien-present-perfect-continuous'],
      4: ['g-qua-khu-hoan-thanh-past-perfect', 'g-qua-khu-hoan-thanh-tiep-dien-past-perfect-continuous'],
      5: ['g-tuong-lai-don-future-simple', 'g-tuong-lai-gan-be-going-to', 'g-hien-tai-tiep-dien-mang-nghia-tuong-lai'],
      6: ['g-hien-tai-don-mang-nghia-tuong-lai-lich-trinh', 'g-cau-truc-be-about-to-v1-sap-sua', 'g-tuong-lai-tiep-dien-future-continuous',
        'g-tuong-lai-hoan-thanh-future-perfect', 'g-tuong-lai-hoan-thanh-tiep-dien-future-perfect-continuous'],
      7: ['g-danh-tu-khong-dem-duoc-luong-tu', 'g-phan-biet-few-vs-a-few-little-vs-a-little', 'g-bo-sung-danh-tu-so-it-so-nhieu'],
      8: ['g-bo-sung-mao-tu-a-an-the', 'g-phan-biet-another-vs-other-vs-the-other-vs-others'],
      9: ['g-bo-sung-lien-ket-y-bai-luan'],
      10: ['g-trat-tu-nhieu-tinh-tu-truoc-danh-tu-osascomp', 'g-vi-tri-trang-tu-tan-suat', 'g-bo-sung-tu-loai-word-form'],
      11: ['g-bo-sung-so-sanh-hon-so-sanh-nhat', 'g-so-sanh-cang-thi-cang', 'w1-tong-quan'],
      12: ['g-bo-sung-danh-tu-ghep', 'g-rut-gon-menh-de-quan-he-reduced-relative-clauses', 'g-menh-de-phan-tu-rut-gon-participle-clauses'],
      13: ['g-modal-verbs-can-vs-could-vs-be-able-to', 'g-modal-perfect-must-have-v3-cannot-have-v3'],
      14: ['g-modal-verbs-must-vs-have-to', 'g-modal-verbs-must-not-vs-do-not-have-to', 'g-modal-verbs-had-better-should-ought-to'],
      15: ['g-tuong-thuat-cau-ke-reported-statements', 'g-tuong-thuat-cau-hoi-yes-no', 'g-tuong-thuat-cau-hoi-wh', 'g-cac-dong-tu-tuong-thuat-dac-biet',
        'g-quy-tac-lui-thi-cac-ngoai-le-khong-lui-thi'],
      16: ['g-dong-tu-nhan-to-infinitive-v-to-v', 'g-dong-tu-nhan-gerund-v-v-ing', 'g-dong-tu-object-to-infinitive-v-o-to-v',
        'g-gioi-tu-di-cung-v-ing-preposition-v-ing', 'g-dong-tu-nguyen-mau-khong-to-bare-infinitive'],
      17: ['g-cau-dieu-kien-loai-0-zero-conditional', 'g-cau-dieu-kien-loai-1-first-conditional', 'g-cau-dieu-kien-loai-2-second-conditional',
        'g-lien-tu-dieu-kien-unless-in-case'],
      18: ['g-cau-dieu-kien-loai-3-third-conditional', 'g-dieu-kien-hon-hop-qua-khu-hien-tai', 'g-dieu-kien-hon-hop-hien-tai-qua-khu',
        'g-cau-truc-wish-if-only-trai-hien-tai', 'g-cau-truc-wish-if-only-trai-qua-khu', 'g-modal-perfect-should-have-v3-could-have-v3'],
      19: ['g-bo-sung-gioi-tu-thoi-gian-noi-chon', 'g-loi-hoa-hop-chu-vi-gioi-tu-thong-dung'],
      20: ['g-menh-de-quan-he-xac-dinh-defining', 'g-menh-de-quan-he-khong-xac-dinh-non-defining', 'g-menh-de-quan-he-di-cung-gioi-tu'],
      21: ['g-chu-ngu-gia-it-dummy-it', 'g-cleft-sentence-cau-nhan-manh', 'g-cau-che-nhan-manh-it-cleft', 'g-cau-che-nhan-manh-wh-cleft-pseudo-cleft'],
      22: ['g-cau-bi-dong-co-ban-passive-voice', 'g-bi-dong-tuong-thuat-khach-quan', 'g-cau-truc-sai-khien-bi-dong-causative-passive'],
      23: ['g-bo-sung-lien-ket-y-bai-luan', 'g-nhuong-bo-although-vs-despite', 'g-nguyen-nhan-because-vs-because-of', 'g-muc-dich-to-v-vs-so-that'],
      24: ['g-bo-sung-cum-tu-neu-y-kien', 'w2-opinion'],
      25: ['g-bo-sung-tu-loai-word-form', 'w2-tong-quan'],
    },
  },
  {
    key: 'agiu', re: /Advanced Grammar in Use/i, book: 'Advanced Grammar in Use (4th edition)', short: 'Advanced Grammar in Use', offset: 24,
    pageOf: n => 2 * n,
    titles: ['Present continuous and present simple: state verbs and performatives', 'Using present continuous and present simple', 'Past simple and present perfect',
      'Past continuous and past simple', 'Past perfect and past simple', 'Present perfect continuous and present perfect', 'Past perfect continuous, past perfect and past continuous',
      'Present and past time: review', 'Will and be going to', 'Present simple and present continuous for the future', 'Future continuous, future perfect and future perfect continuous',
      'Be to + infinitive; be about to + infinitive', 'Other ways of talking about the future', 'The future seen from the past', 'Can, could, be able to and be allowed to',
      'Will, would and used to', 'May and might', 'Must and have (got) to', "Need(n't), don't need to and don't have to", 'Should, ought to and had better',
      'Linking verbs: be, appear, seem; become, get, etc.', 'Using passives', 'Forming passive sentences: objects, complements and multi-word verbs',
      'Forming passive sentences: verb + -ing or to-infinitive', 'Reporting with passives; It is said that …', 'Wh-questions with who, whom, which, how and whose',
      'Negative questions; echo questions; questions with that-clauses', 'Verbs, objects and complements', 'Verb + two objects', 'Verb + -ing forms and infinitives 1',
      'Verb + -ing forms and infinitives 2', "Reporting people's words and thoughts", 'Reporting statements: that-clauses', 'Verb + wh-clause', 'Tense choice in reporting',
      'Reporting offers, suggestions, orders, intentions, etc.', 'Modal verbs in reporting', 'Reporting what people say using nouns and adjectives',
      'Should in that-clauses; the present subjunctive', 'Agreement between subject and verb 1', 'Agreement between subject and verb 2', 'Agreement between subject and verb 3',
      'Compound nouns and noun phrases', 'A / an and one', 'A / an, the and zero article 1', 'A / an, the and zero article 2', 'A / an, the and zero article 3', 'Some and any',
      'No, none (of) and not any', 'Much (of), many (of), a lot of, lots (of), etc.', 'All (of), whole, every, each', 'Few, little, less, fewer', 'Relative pronouns',
      'Other relative words: whose, when, whereby, etc.', 'Prepositions in relative clauses', 'Other ways of adding information to noun phrases 1: additional noun phrases, etc.',
      'Other ways of adding information to noun phrases 2: prepositional phrases, etc.', 'Participle clauses with adverbial meaning 1', 'Participle clauses with adverbial meaning 2',
      'Reflexive pronouns: herself, himself, themselves, etc.', 'One and ones', 'So and not as substitutes for clauses, etc.', 'Do so; such', 'More on ellipsis after auxiliary verbs',
      'Ellipsis of to-infinitives', 'Position of adjectives', 'Gradable and non-gradable adjectives: using adjectives with adverbs',
      'Gradable and non-gradable adjectives: differences in meaning', 'Participle adjectives and compound adjectives', 'Adjectives + to-infinitive, -ing, that-clause, wh-clause',
      'Adjectives and adverbs', 'Adjectives and adverbs: comparative and superlative forms', 'Comparative phrases and clauses', 'Position of adverbs: end position',
      'Position of adverbs: front and mid position', 'Adverbs of place, direction, indefinite frequency, and time', 'Degree adverbs and focus adverbs', 'Comment adverbs and viewpoint adverbs',
      'Adverbial clauses of time', 'Giving reasons: as, because, etc.; for and with', 'Purposes and results: in order to, so as to, etc.',
      'Contrasts: although and though; even though / if; while, whilst and whereas', 'If: real and unreal conditionals', 'If: other conditional patterns with if',
      'If I were you …; imagine he were to win', 'If … not and unless; if and whether; etc.', 'Connecting ideas in a sentence and between sentences',
      'Prepositions of position and movement', 'Between and among', 'Prepositions of time', 'Talking about exceptions', 'Prepositions after verbs', 'Prepositions after nouns',
      'Multi-word verbs: word order', 'There is, there was, etc.', 'It as subject (introductory it)', 'It as object (referring forward): It is / was no … versus There is / was no …',
      'Focusing: it-clauses and what-clauses', 'Inversion 1', 'Inversion 2', 'Complex noun phrases and complex prepositions', 'Expressing and reporting opinions: it-clauses',
      'Linking ideas in academic writing and speech', 'Referring to other work and sections in academic writing and speaking', 'Academic discussion: lead-in phrases'],
    map: (() => {
      const hoaHop = ['g-hoa-hop-chu-vi-cum-gioi-tu-chen-giua', 'g-hoa-hop-chu-vi-either-or-neither-nor', 'g-hoa-hop-chu-vi-dai-tu-bat-dinh',
        'g-hoa-hop-chu-vi-a-number-of-vs-the-number-of', 'g-hoa-hop-chu-vi-dai-luong-do-luong-tien-bac-thoi-gian'];
      const daoNgu = ['g-inversion-dao-ngu', 'g-dao-ngu-voi-trang-tu-phu-dinh-dung-dau', 'g-cau-truc-no-sooner-than-hardly-when', 'g-dao-ngu-voi-not-only-but-also',
        'g-dao-ngu-voi-only-only-after-then-when', 'g-dao-ngu-voi-so-such-dung-dau-cau', 'g-dao-ngu-cau-dieu-kien-conditional-inversion'];
      const mao = ['g-bo-sung-mao-tu-a-an-the'];
      return {
        1: ['g-hien-tai-don-present-simple', 'g-hien-tai-tiep-dien-present-continuous'], 2: ['g-hien-tai-don-present-simple', 'g-hien-tai-tiep-dien-present-continuous'],
        3: ['g-qua-khu-don-past-simple', 'g-hien-tai-hoan-thanh-present-perfect'], 4: ['g-qua-khu-tiep-dien-past-continuous', 'g-qua-khu-don-past-simple'],
        5: ['g-qua-khu-hoan-thanh-past-perfect'], 6: ['g-hien-tai-hoan-thanh-tiep-dien-present-perfect-continuous', 'g-hien-tai-hoan-thanh-present-perfect'],
        7: ['g-qua-khu-hoan-thanh-tiep-dien-past-perfect-continuous', 'g-qua-khu-hoan-thanh-past-perfect'],
        9: ['g-tuong-lai-don-future-simple', 'g-tuong-lai-gan-be-going-to'],
        10: ['g-hien-tai-tiep-dien-mang-nghia-tuong-lai', 'g-hien-tai-don-mang-nghia-tuong-lai-lich-trinh'],
        11: ['g-tuong-lai-tiep-dien-future-continuous', 'g-tuong-lai-hoan-thanh-future-perfect', 'g-tuong-lai-hoan-thanh-tiep-dien-future-perfect-continuous'],
        12: ['g-cau-truc-be-to-v1-ke-hoach-chinh-thuc-menh-lenh', 'g-cau-truc-be-about-to-v1-sap-sua'], 13: ['g-cau-truc-be-due-to-v1-theo-han-dinh'],
        14: ['g-tuong-lai-trong-qua-khu-future-in-the-past'], 15: ['g-modal-verbs-can-vs-could-vs-be-able-to'],
        18: ['g-modal-verbs-must-vs-have-to', 'g-modal-perfect-must-have-v3-cannot-have-v3'],
        19: ['g-modal-verbs-must-not-vs-do-not-have-to', 'g-modal-perfect-need-not-have-v3'],
        20: ['g-modal-verbs-had-better-should-ought-to', 'g-modal-perfect-should-have-v3-could-have-v3'],
        21: ['g-mau-cau-2-s-v-c-bo-ngu'], 22: ['g-cau-bi-dong-co-ban-passive-voice', 'g-bi-dong-voi-get-get-passive'], 23: ['g-cau-bi-dong-voi-hai-tan-ngu'],
        24: ['g-cau-bi-dong-co-ban-passive-voice'], 25: ['g-bi-dong-tuong-thuat-khach-quan'],
        28: ['g-mau-cau-4-s-v-o-ngoai-dong-tu', 'g-mau-cau-6-s-v-o-c-bo-ngu-tan-ngu'], 29: ['g-mau-cau-5-s-v-o-o-hai-tan-ngu'],
        30: ['g-dong-tu-nhan-to-infinitive-v-to-v', 'g-dong-tu-nhan-gerund-v-v-ing', 'g-dong-tu-doi-nghia-remember-forget', 'g-dong-tu-doi-nghia-stop-regret', 'g-dong-tu-doi-nghia-try-mean'],
        31: ['g-dong-tu-object-to-infinitive-v-o-to-v', 'g-dong-tu-nguyen-mau-khong-to-bare-infinitive', 'g-dong-tu-tri-giac-verbs-of-perception'],
        32: ['g-tuong-thuat-cau-ke-reported-statements'], 33: ['g-tuong-thuat-cau-ke-reported-statements'], 34: ['g-menh-de-danh-tu-noun-clauses'],
        35: ['g-quy-tac-lui-thi-cac-ngoai-le-khong-lui-thi'], 36: ['g-tuong-thuat-cau-menh-lenh-de-nghi', 'g-cac-dong-tu-tuong-thuat-dac-biet'],
        37: ['g-quy-tac-lui-thi-cac-ngoai-le-khong-lui-thi'], 39: ['g-gia-dinh-thuc-menh-lenh-mandative-subjunctive'],
        40: hoaHop, 41: hoaHop, 42: hoaHop, 43: ['g-bo-sung-danh-tu-ghep', 'g-bo-sung-bo-nghia-danh-tu'], 44: mao, 45: mao, 46: mao, 47: mao,
        48: ['g-danh-tu-khong-dem-duoc-luong-tu'], 49: ['g-cau-phu-dinh-tranh-phu-dinh-kep'], 50: ['g-danh-tu-khong-dem-duoc-luong-tu'],
        52: ['g-phan-biet-few-vs-a-few-little-vs-a-little'],
        53: ['g-menh-de-quan-he-xac-dinh-defining', 'g-menh-de-quan-he-khong-xac-dinh-non-defining', 'g-phan-biet-what-va-that-trong-menh-de'],
        54: ['g-menh-de-quan-he-xac-dinh-defining'], 55: ['g-menh-de-quan-he-di-cung-gioi-tu'],
        56: ['g-rut-gon-menh-de-quan-he-reduced-relative-clauses'], 57: ['g-rut-gon-menh-de-quan-he-reduced-relative-clauses'],
        58: ['g-menh-de-phan-tu-rut-gon-participle-clauses'], 59: ['g-menh-de-phan-tu-rut-gon-participle-clauses'],
        // 22/12: chủ điểm thêm để unit nào cũng có chỗ học
        8: ['g-hien-tai-hoan-thanh-present-perfect', 'g-qua-khu-hoan-thanh-past-perfect'], 16: ['g-bo-sung-used-to-will-would-thoi-quen'], 17: ['g-bo-sung-kha-nang-must-may-could'], 26: ['g-bo-sung-cau-hoi-wh-phu-dinh'], 27: ['g-bo-sung-cau-hoi-wh-phu-dinh'], 38: ['g-bo-sung-danh-tu-tuong-thuat'], 51: ['g-bo-sung-all-whole-every-each'], 60: ['g-bo-sung-dai-tu-phan-than'], 61: ['g-bo-sung-thay-the-tranh-lap-tu'], 62: ['g-bo-sung-thay-the-tranh-lap-tu'], 63: ['g-bo-sung-thay-the-tranh-lap-tu'], 64: ['g-bo-sung-tinh-luoc'], 65: ['g-bo-sung-tinh-luoc'], 67: ['g-bo-sung-tinh-tu-phan-cap'], 68: ['g-bo-sung-tinh-tu-phan-cap'], 70: ['g-bo-sung-tinh-tu-to-v-that'], 77: ['g-bo-sung-trang-tu-nhan-only-even'], 91: ['g-bo-sung-ngoai-le-except'],
        66: ['g-trat-tu-nhieu-tinh-tu-truoc-danh-tu-osascomp'], 69: ['g-bo-sung-tu-loai-word-form'], 71: ['g-bo-sung-tu-loai-word-form'],
        72: ['g-bo-sung-so-sanh-hon-so-sanh-nhat'], 73: ['g-bo-sung-so-sanh-hon-so-sanh-nhat', 'g-so-sanh-cang-thi-cang'],
        74: ['g-vi-tri-trang-tu-tan-suat'], 75: ['g-vi-tri-trang-tu-tan-suat'], 76: ['g-vi-tri-trang-tu-tan-suat'],
        78: ['g-bo-sung-cum-tu-neu-y-kien'],
        79: ['g-quy-tac-thi-trong-menh-de-thoi-gian-tuong-lai', 'g-phan-biet-during-vs-while-trong-khi'],
        80: ['g-nguyen-nhan-because-vs-because-of'], 81: ['g-muc-dich-to-v-vs-so-that', 'g-cau-truc-so-that-such-that'], 82: ['g-nhuong-bo-although-vs-despite', 'g-bo-sung-tuong-phan-whereas-much-as'],
        83: ['g-cau-dieu-kien-loai-0-zero-conditional', 'g-cau-dieu-kien-loai-1-first-conditional', 'g-cau-dieu-kien-loai-2-second-conditional', 'g-cau-dieu-kien-loai-3-third-conditional'],
        84: ['g-dieu-kien-hon-hop-qua-khu-hien-tai', 'g-dieu-kien-hon-hop-hien-tai-qua-khu'], 85: ['g-cau-dieu-kien-loai-2-second-conditional'],
        86: ['g-lien-tu-dieu-kien-unless-in-case', 'g-phan-biet-whether-va-if'],
        87: ['g-bo-sung-lien-ket-y-bai-luan', 'g-loi-pho-bien-comma-splice-ghep-lien-tu-sai'],
        88: ['g-bo-sung-gioi-tu-thoi-gian-noi-chon'], 89: ['g-bo-sung-gioi-tu-thoi-gian-noi-chon'],
        90: ['g-bo-sung-gioi-tu-thoi-gian-noi-chon', 'g-phan-biet-by-vs-until-thoi-han', 'g-phan-biet-during-vs-while-trong-khi'],
        92: ['g-loi-hoa-hop-chu-vi-gioi-tu-thong-dung'], 93: ['g-loi-hoa-hop-chu-vi-gioi-tu-thong-dung'], 94: ['v-pv', 'g-bo-sung-trat-tu-phrasal-verb'],
        95: ['g-chu-ngu-gia-there-existential-there'], 96: ['g-chu-ngu-gia-it-dummy-it'], 97: ['g-chu-ngu-gia-it-dummy-it', 'g-chu-ngu-gia-there-existential-there'],
        98: ['g-cleft-sentence-cau-nhan-manh', 'g-cau-che-nhan-manh-it-cleft', 'g-cau-che-nhan-manh-wh-cleft-pseudo-cleft'], 99: daoNgu, 100: daoNgu,
        101: ['g-bo-sung-bo-nghia-danh-tu', 'bh-w-danh-tu-hoa'], 102: ['g-bo-sung-cum-tu-neu-y-kien', 'w2-opinion'], 103: ['g-bo-sung-lien-ket-y-bai-luan'],
        104: ['g-bo-sung-danh-tu-tuong-thuat', 'bh-w-quy-chieu'], 105: ['g-bo-sung-bo-cuc-bai-luan-bai-noi', 's-p3'],
      };
    })(),
  },
  {
    key: 'vfi', re: /Vocabulary for IELTS Advanced/i, book: 'Cambridge Vocabulary for IELTS Advanced', short: 'Vocabulary for IELTS Advanced', offset: 0,
    // Trang trong file PDF. Bản scan thiếu hai trang in 72, 73 (đầu unit 13) nên trang PDF = trang in + 4 tới unit 12, từ unit 13 chỉ + 2.
    pages: [12, 16, 22, 26, 32, 38, 44, 48, 52, 58, 64, 70, 76, 78, 82, 88, 92, 98, 102, 106, 114, 118, 122, 126, 130],
    ghi: { 13: 'Bản scan trên máy thiếu hai trang đầu của unit này, nên bài đầu tiên là 4.1.' },
    titles: ['Human nature', 'Time for a change', 'No man is an island', 'Scientific discovery', 'Striving to achieve', 'Powers of persuasion', 'Ways and means',
      'State control', 'Natural history', 'Rocket science', 'Progress', 'The latest thing', 'Urban jungle', 'Tackling issues', 'This Earth', 'Energy efficient',
      'Getting down to business', 'Law enforcement', 'The media', 'A matter of taste', 'Learning vocabulary', 'IELTS Reading', 'IELTS Writing', 'IELTS Listening', 'IELTS Speaking'],
    map: {
      1: ['v-family'], 3: ['v-family'], 4: ['v-health', 'v-science'], 5: ['v-education', 'v-work'], 6: ['v-media'], 7: ['v-tourism'], 8: ['v-government'],
      9: ['v-animals'], 10: ['v-science'], 11: ['v-technology'], 12: ['v-culture', 'v-globalisation'], 13: ['v-city'], 14: ['w2-problem'],
      15: ['v-environment', 'v-food'], 16: ['v-energy'], 17: ['v-work', 'v-government'], 18: ['v-crime'], 19: ['v-media'], 20: ['v-arts'],
      22: ['r-tong-quan'], 23: ['w1-tong-quan', 'w2-tong-quan'], 24: ['l-tong-quan'], 25: ['s-p1'],
      2: ['bh-tv-tinh-tu-danh-tu'], 21: ['bh-tv-ho-tu'],
    },
  },
  {
    key: 'evu', re: /English Vocabulary in Use Advanced/i, book: 'English Vocabulary in Use Advanced (3rd edition)', short: 'English Vocabulary in Use Advanced', offset: 2,
    pageOf: n => 6 + 2 * n, index: { from: 279, kind: 'evu' },
    titles: ['Cramming for success: study and academic work', 'Education: debates and issues', 'Applying for a job', 'Job interviews', 'At work: colleagues and routines',
      'At work: job satisfaction', 'At work: careers', 'Describing people: positive and negative qualities', 'Describing people: appearance and mannerisms',
      'Describing people: personality and character traits', 'Relationships: friends forever', 'Relationships: ups and downs', 'Emotions and reactions', 'Negative feelings',
      'Birth and death: from cradle to grave', 'Free time: relaxation and leisure', 'All the rage: clothes and fashion', 'Home styles, lifestyles', 'Socialising and networking',
      'The performance arts: reviews and critiques', 'The visual arts', 'Talking about books', 'Food: a recipe for disaster', "Dinner's on me: entertaining and eating out",
      'On the road: traffic and driving', 'Travel and accommodation', 'Attracting tourists', 'Describing the world', 'Weather and climate', 'Brick walls and glass ceilings',
      'Taking root and reaping rewards', 'The animal kingdom', 'Our endangered world', 'Here to help: customer service', 'Authorities: customs and police', 'Beliefs',
      'Festivals in their cultural context', 'Talking about language', 'History: since the dawn of civilisation', 'The haves and the have-nots', 'British politics',
      'International politics', 'The letter of the law', 'War and peace', 'Economy and finance', 'Personal finance: making ends meet', 'The media: in print',
      'The media: internet and email', 'Advertising', 'The news: gathering and delivering', 'Healthcare', 'Illness: feeling under the weather', 'Medical language',
      'Diet, sport and fitness', 'Industries: from manufacturing to service', 'Technology and its impact', 'Technology of the future', 'Energy: from fossil fuels to windmills',
      'Space: no room to swing a cat', 'Time: once in a blue moon', 'Motion: taking steps', 'Manner: behaviour and body language', 'Sounds: listen up!', 'Weight and density',
      'All the colours of the rainbow', 'Speed: fast and slow', 'Cause and effect', 'Spot the difference: making comparisons', 'Difficulties and dilemmas',
      'Modality: expressing facts, opinions, desires', 'Number: statistics and quantity', 'Permission: getting the go-ahead', 'Complaining and protesting',
      'Apology, regret and reconciliation', 'A pat on the back: complimenting and praising', 'Promises and bets', 'Reminiscences and regrets',
      'Agreement, disagreement and compromise', 'Academic writing: making sense', 'Academic writing: text structure', 'Writing: style and format',
      'Whatchamacallit: being indirect', 'Give or take: more vague expressions', 'The way you say it', 'Abbreviations and acronyms', 'Prefixes: creating new meanings',
      'Suffixes: forming new words', 'Word-building and word-blending', 'English: a global language', 'Easily confused words', 'One word, many meanings',
      'Collocation: which words go together', 'Metaphor: seeing the light', 'Idioms for everyday situations and feelings', 'Brushing up on phrasal verbs',
      'Connotation: making associations', 'Register: degrees of formality', 'Divided by a common language', 'Language and gender', 'In the headlines', 'Red tape'],
    map: {
      1: ['v-education'], 2: ['v-education'], 3: ['v-work'], 4: ['v-work'], 5: ['v-work'], 6: ['v-work'], 7: ['v-work'], 8: ['s-p2'], 9: ['s-p2'], 10: ['s-p2'],
      11: ['v-family'], 12: ['v-family'], 15: ['v-family'], 16: ['v-sport'], 17: ['v-culture'], 18: ['v-city'], 20: ['v-arts'], 21: ['v-arts'], 22: ['v-arts'],
      23: ['v-food'], 24: ['v-food'], 25: ['v-transport'], 26: ['v-tourism'], 27: ['v-tourism'], 28: ['v-environment'], 29: ['v-environment'], 30: ['v-city'],
      31: ['v-food'], 32: ['v-animals'], 33: ['v-environment', 'v-animals'], 35: ['v-crime'], 36: ['v-culture'], 37: ['v-culture'], 39: ['v-culture'],
      40: ['v-family', 'v-government'], 41: ['v-government'], 42: ['v-government', 'v-globalisation'], 43: ['v-crime'], 44: ['v-government'], 45: ['v-government'],
      46: ['v-work'], 47: ['v-media'], 48: ['v-media'], 49: ['v-media'], 50: ['v-media'], 51: ['v-health'], 52: ['v-health'], 53: ['v-health'], 54: ['v-health', 'v-sport'],
      55: ['v-globalisation'], 56: ['v-technology', 'v-science'], 57: ['v-technology', 'v-science'], 58: ['v-energy'], 67: ['w2-problem'], 68: ['w1-tong-quan'],
      70: ['w2-opinion'], 71: ['w1-table'], 78: ['s-p3'], 79: ['w2-tong-quan'], 80: ['w2-tong-quan'], 81: ['w2-tong-quan'], 89: ['v-globalisation'], 95: ['v-pv'],
      97: ['w2-tong-quan'], 100: ['v-media'],
      34: ['v-work'], 69: ['w2-problem'], 82: ['bh-s-noi-vong'], 83: ['bh-s-noi-vong'], 86: ['bh-tv-ho-tu'], 87: ['bh-tv-ho-tu'], 88: ['bh-tv-ho-tu'], 90: ['bh-tv-de-nham'], 92: ['bh-tv-tinh-tu-danh-tu'], 96: ['bh-w-van-phong'],
      // 22/12: 22 bài từ vựng tự soạn, ghép theo nội dung unit
      13: ['bh-tv-cam-xuc'], 14: ['bh-tv-cam-xuc'], 19: ['bh-tv-tinh-cach'], 38: ['bh-tv-dong-tu-dan-loi'], 59: ['bh-tv-ta-noi-chon'], 60: ['bh-tv-ky-uc-thoi-gian'], 61: ['bh-tv-ta-noi-chon'],
      62: ['bh-tv-phep-lich-su'], 63: ['bh-tv-giong-noi'], 64: ['bh-tv-dac-loang-mau'], 65: ['bh-tv-ta-noi-chon', 'bh-tv-dac-loang-mau'], 66: ['bh-tv-ta-noi-chon'], 72: ['bh-tv-cho-phep-phan-nan'], 73: ['bh-tv-cho-phep-phan-nan'],
      74: ['bh-tv-cho-phep-phan-nan'], 75: ['bh-tv-cho-phep-phan-nan'], 76: ['bh-tv-cho-phep-phan-nan'], 77: ['bh-tv-ky-uc-thoi-gian'], 84: ['bh-tv-dong-tu-dan-loi'], 85: ['bh-tv-anh-my'], 91: ['bh-tv-nhieu-nghia'],
      93: ['bh-tv-nhieu-nghia'], 98: ['bh-tv-anh-my'], 99: ['bh-tv-anh-my'], 101: ['bh-tv-tu-hanh-chinh'],
    },
  },
  {
    key: 'coll', re: /English Collocations in Use Advanced/i, book: 'English Collocations in Use Advanced (2nd edition)', short: 'English Collocations in Use Advanced', offset: 4,
    pageOf: n => 4 + 2 * n, index: { from: 164, kind: 'coll' },
    titles: ['What is a collocation?', 'Strong, fixed and weak collocations', 'Grammatical categories of collocation', 'Finding and working on collocations in texts', 'Register',
      'Metaphor', 'Intensifying and softening adverbs', 'Make and verbs that mean make', 'Communicating', 'Collocations with phrasal verbs', 'Working life', 'New employment',
      'Thoughts and ideas', 'Business reports', 'Marketing', 'Customer services', 'Student life', 'Writing essays, assignments and reports', 'Social life', 'Talking',
      'In the news', 'Current affairs', 'Festivals and celebrations', 'Cosmetics and fashion', 'Commuting', 'Travel and adventure', 'Sport', 'Plans and decisions',
      'Film and book reviews', 'Regulations and authority', 'The environment', 'Town and country life', 'Personal finance', 'The economy', 'Social issues',
      'Science and technology', 'Health and medicine', 'Criminal justice', 'War and peace', 'Friendship', 'Youth and age', 'Celebrities and heroes',
      'Negative opinions about people', 'References', 'Personality and behaviour', 'Space and time', 'Sound', 'Making things easier', 'Difficulty', 'Quantity and size',
      'Change', 'Stopping and starting', 'Cause and effect', 'Describing groups and amounts', 'Comparing and contrasting', 'Making an effort', 'Social English',
      'Discussing issues', 'Negative situations and feelings', 'Positive situations and feelings'],
    map: {
      10: ['v-pv'], 11: ['v-work'], 12: ['v-work'], 14: ['v-work', 'w1-tong-quan'], 15: ['v-media'], 17: ['v-education'], 18: ['v-education', 'w2-tong-quan'],
      21: ['v-media'], 22: ['v-media'], 23: ['v-culture'], 24: ['v-culture'], 25: ['v-transport'], 26: ['v-tourism'], 27: ['v-sport'], 29: ['v-arts'],
      30: ['v-government'], 31: ['v-environment'], 32: ['v-city'], 33: ['v-work'], 34: ['v-government'], 35: ['v-family'], 36: ['v-technology', 'v-science'],
      37: ['v-health'], 38: ['v-crime'], 39: ['v-government'], 40: ['v-family'], 41: ['v-family'], 42: ['v-media'], 45: ['s-p2'], 50: ['w1-table'], 51: ['w1-line'],
      53: ['w2-problem'], 55: ['w1-tong-quan'], 57: ['s-p1'], 58: ['w2-tong-quan', 's-p3'],
      1: ['bh-tv-tinh-tu-danh-tu'], 2: ['bh-tv-tinh-tu-danh-tu'], 3: ['bh-tv-dong-tu-danh-tu'], 5: ['bh-w-van-phong'], 7: ['g-bo-sung-tinh-tu-phan-cap'], 8: ['bh-tv-dong-tu-danh-tu'], 13: ['w2-opinion'], 16: ['v-work'], 48: ['w2-problem'], 49: ['w2-problem'], 54: ['bh-w-so-sanh-so-lieu'], 56: ['bh-tv-dong-tu-danh-tu'],
      // 22/12: 22 bài từ vựng tự soạn, ghép theo nội dung unit
      4: ['bh-tv-nhieu-nghia'], 6: ['bh-tv-nhieu-nghia'], 9: ['bh-tv-dong-tu-dan-loi'], 19: ['bh-tv-tinh-cach'], 20: ['bh-tv-dong-tu-dan-loi'], 28: ['bh-tv-ke-hoach'], 43: ['bh-tv-tinh-cach'],
      44: ['bh-tv-tinh-cach'], 46: ['bh-tv-ky-uc-thoi-gian'], 47: ['bh-tv-giong-noi'], 52: ['bh-tv-ke-hoach'], 59: ['bh-tv-cam-xuc'], 60: ['bh-tv-cam-xuc'],
    },
  },
  {
    key: 'idi', re: /English Idioms in Use Advanced/i, book: 'English Idioms in Use Advanced (2nd edition)', short: 'English Idioms in Use Advanced', offset: 4,
    pageOf: n => 4 + 2 * n, index: { from: 163, kind: 'idi' },
    titles: ['What are idioms?', 'When and how are idioms used?', 'Using reference resources', 'Common metaphors in idioms', 'Using idioms accurately', 'Playing with idioms',
      'Idioms from other varieties of English', 'Modern idioms', 'Similes', 'Binomials', 'Proverbs', 'Clichés and fixed statements', 'Other languages', 'Sailing',
      'War and conflict', 'Transport', 'Animals', 'Parts of the body', 'Games and sport', 'Ancient myths and history', 'Shakespeare', 'Literature', 'Learning',
      'Science and technology', 'Films, plays and books', 'Relationships – friends and family', 'People – character and behaviour', 'Crime and punishment', 'Work',
      'Business news', 'Business meetings', 'Money', 'Society', 'Daily life', 'Positive feelings', 'Negative feelings', 'Problems', 'Arguing', 'Journalism', 'Advertising',
      'Formal writing', 'Advising and warning', 'Telling stories', 'Responding to what people say', 'Agreeing and disagreeing', 'Expressing success and failure', 'Emphasising',
      'Play and game', 'Half', 'Two', 'All', 'No', 'Hand', 'Heart', 'Life and live', 'Dead and death', 'Mind', 'Hard', 'Fall', 'Own'],
    map: {
      16: ['v-transport'], 17: ['v-animals'], 19: ['v-sport'], 23: ['v-education'], 24: ['v-science', 'v-technology'], 25: ['v-arts'], 26: ['v-family'],
      28: ['v-crime'], 29: ['v-work'], 30: ['v-work'], 32: ['v-government'], 33: ['v-family'], 39: ['v-media'], 40: ['v-media'],
      41: ['bh-w-van-phong'],
    },
  },
  {
    key: 'pviu', re: /English Phrasal Verbs in Use Advanced/i, book: 'English Phrasal Verbs in Use Advanced (2nd edition)', short: 'English Phrasal Verbs in Use Advanced', offset: 4,
    pageOf: n => 4 + 2 * n, index: { from: 166, kind: 'pviu' },
    titles: ['Phrasal verbs: what are they and how are they used?', 'Grammar of phrasal verbs', 'Phrasal nouns', 'Phrasal adjectives', 'Collocation and phrasal verbs', 'Register',
      'Meaning and metaphor', 'Idioms using phrasal verbs', 'Around and about', 'Down', 'In', 'Off', 'On', 'Out', 'Up', 'Time', 'Cause and effect', 'Memory', 'Making progress',
      'Conflict and violence', 'Sound', 'Supporting and opposing people or views', 'Agreeing', 'Understanding and having ideas', 'Arranging things',
      'Talking about size and number', 'Talking about success and failure', 'Discussing problems', 'Deciding and influencing', 'Exclamations and warnings', 'Work', 'Study',
      'Lectures and seminars', 'Writing essays', 'Business', 'Money', 'At home', 'Clothing and appearance', 'Relationships', 'Character and personal qualities', 'Feelings',
      'Social life', 'Health and symptoms', 'The body', 'How people speak', 'How people move', 'Nature', 'Weather', 'Places', 'Transport', 'The news', 'Secrets and lies',
      'Rules and laws', 'Technology', 'Food and drink', 'Come', 'Get', 'Go', 'Keep', 'Take'],
    // Cả 60 unit vào trang phrasal verb (v-pv); unit theo chủ đề thêm vào chủ đề IELTS tương ứng
    all: ['v-pv'],
    map: {
      26: ['w1-tong-quan'], 31: ['v-work'], 32: ['v-education'], 33: ['v-education'], 34: ['v-education'], 35: ['v-work'], 36: ['v-government'], 38: ['v-culture'],
      39: ['v-family'], 43: ['v-health'], 47: ['v-environment'], 48: ['v-environment'], 49: ['v-city'], 50: ['v-transport'], 51: ['v-media'], 53: ['v-crime'],
      54: ['v-technology'], 55: ['v-food'],
      2: ['g-bo-sung-trat-tu-phrasal-verb'], 6: ['bh-w-van-phong'], 17: ['bh-w-nguyen-nhan'], 22: ['w2-opinion'], 23: ['w2-opinion'], 28: ['w2-problem'],
      // 22/12: 22 bài từ vựng tự soạn, ghép theo nội dung unit
      1: ['bh-tv-danh-tu-phrasal'], 3: ['bh-tv-danh-tu-phrasal'], 4: ['bh-tv-danh-tu-phrasal'], 5: ['bh-tv-danh-tu-phrasal'], 7: ['bh-tv-tieu-tu'], 9: ['bh-tv-tieu-tu'], 10: ['bh-tv-tieu-tu'],
      11: ['bh-tv-tieu-tu'], 12: ['bh-tv-tieu-tu'], 13: ['bh-tv-tieu-tu'], 14: ['bh-tv-tieu-tu'], 15: ['bh-tv-tieu-tu'], 16: ['bh-tv-ky-uc-thoi-gian'], 18: ['bh-tv-ky-uc-thoi-gian'],
      19: ['bh-tv-thanh-cong'], 20: ['bh-tv-doi-thuong'], 21: ['bh-tv-giong-noi'], 24: ['bh-tv-nay-ra-y'], 25: ['bh-tv-ke-hoach'], 27: ['bh-tv-thanh-cong'], 29: ['bh-tv-ke-hoach'],
      30: ['bh-tv-cau-ngan'], 37: ['bh-tv-doi-thuong'], 40: ['bh-tv-tinh-cach'], 41: ['bh-tv-cam-xuc'], 42: ['bh-tv-tinh-cach'], 44: ['bh-tv-doi-thuong'], 45: ['bh-tv-dong-tu-dan-loi'],
      46: ['bh-tv-cau-ngan'], 52: ['bh-tv-doi-thuong'], 56: ['bh-tv-come-get-go-take'], 57: ['bh-tv-come-get-go-take'], 58: ['bh-tv-come-get-go-take'], 59: ['bh-tv-come-get-go-take'], 60: ['bh-tv-come-get-go-take'],
    },
  },
  {
    key: 'epu', re: /English Pronunciation in Use Advanced/i, book: 'English Pronunciation in Use Advanced (2007)', short: 'English Pronunciation in Use Advanced', offset: 5,
    pageOf: n => 2 * n,
    titles: [
      'Accents (1): varieties of English', 'Accents (2): English as an international language', 'Finding out about pronunciation (1): dictionaries',
      'Finding out about pronunciation (2): online resources', 'Pronunciation in slow and fast speech (1)',
      'Pronunciation in slow and fast speech (2)', 'Consonant clusters at the beginning of words', 'Consonant clusters at the end of words',
      'Consonant clusters within and across words', 'Word stress and prominence', 'Suffixes and word stress (1)', 'Suffixes and word stress (2)',
      'Suffixes and word stress (3)', 'Prefixes and word stress (1)', 'Prefixes and word stress (2)', 'Stress in compound nouns',
      'Stress in compound adjectives and in abbreviations', 'Stress in longer compound nouns', 'One-stress phrasal verbs', 'Two-stress phrasal verbs',
      'Weak forms of function words', 'Prominent function words', 'Vowels in unstressed syllables in content words', 'Syllabic consonants',
      'Foreign words in English', 'Linking sounds', 'Contracted forms', 'Ellipsis and near ellipsis', 'Leaving out consonant sounds (1)',
      'Leaving out consonant sounds (2)', 'Words that lose a syllable', 'Breaking speech into units', 'Prominent words in speech units (1)',
      'Prominent words in speech units (2)', 'Fixed phrases and idioms in speech units', 'Non-prominence on final empty content words',
      'Non-prominence on final vague expressions', 'Prominence in reflexive and personal pronouns', 'Falling and rising tones', 'Tails',
      'Question tags', 'Cleft sentences', 'Questions (1)', 'Questions (2)', 'Repeat questions', 'Comparisons and contrasts', 'Contradictions',
      'Requests and reservation', 'Attitude words and phrases (1)', 'Attitude words and phrases (2)', 'Exclamations', 'Keeping conversation going',
      'Adding information and changing topic', 'Dividing prepared speech into units (1)', 'Dividing prepared speech into units (2)',
      'Pronunciation of inserts', 'Step-ups: contrasts and new topics', 'Step-downs: adding information and ending topics',
      'Tones in a series of similar items', 'Level tone in quoting and building suspense',
    ],
    // Unit 1–4 (giới thiệu các giọng, cách tra phát âm) và 25 (từ mượn) không có bài riêng trên web
    map: {
      5: ['bh-pa-noi-am'], 6: ['bh-pa-noi-am'], 7: ['p-cuoi'], 8: ['p-cuoi'], 9: ['p-cuoi'], 10: ['p-nhan'], 11: ['p-nhan'], 12: ['p-nhan'],
      13: ['p-nhan'], 14: ['p-nhan'], 15: ['p-nhan'], 16: ['p-nhan'], 17: ['p-nhan'], 18: ['p-nhan'], 19: ['bh-pa-trong-am-cau'],
      20: ['bh-pa-trong-am-cau'], 21: ['bh-pa-dang-yeu'], 22: ['bh-pa-dang-yeu'], 23: ['p-nhan'], 24: ['bh-pa-dang-yeu'], 26: ['bh-pa-noi-am'],
      27: ['bh-pa-noi-am'], 28: ['g-bo-sung-tinh-luoc'], 29: ['bh-pa-noi-am'], 30: ['bh-pa-noi-am'], 31: ['bh-pa-noi-am'], 32: ['bh-pa-chia-cum'],
      33: ['bh-pa-trong-am-cau'], 34: ['bh-pa-trong-am-cau'], 35: ['bh-pa-trong-am-cau'], 36: ['bh-pa-trong-am-cau'], 37: ['bh-pa-trong-am-cau'],
      38: ['bh-pa-trong-am-cau'], 39: ['bh-pa-ngu-dieu'], 40: ['bh-pa-ngu-dieu'], 41: ['bh-pa-ngu-dieu'], 42: ['bh-pa-ngu-dieu'],
      43: ['bh-pa-ngu-dieu'], 44: ['bh-pa-ngu-dieu'], 45: ['bh-pa-ngu-dieu'], 46: ['bh-pa-trong-am-cau'], 47: ['bh-pa-trong-am-cau'],
      48: ['bh-pa-ngu-dieu'], 49: ['bh-pa-ngu-dieu'], 50: ['bh-pa-ngu-dieu'], 51: ['bh-pa-ngu-dieu'], 52: ['bh-s-tu-noi'], 53: ['bh-s-tu-noi'],
      54: ['bh-pa-chia-cum'], 55: ['bh-pa-chia-cum'], 56: ['bh-pa-chia-cum'], 57: ['bh-pa-ngu-dieu'], 58: ['bh-pa-ngu-dieu'], 59: ['bh-pa-ngu-dieu'],
      60: ['bh-pa-ngu-dieu'],
    },
  },
  {
    key: 'collinsR', re: /Collins\/Reading for IELTS/i, book: 'Collins Reading for IELTS', short: 'Collins Reading', offset: 0,
    pages: [8, 16, 24, 34, 42, 50, 60, 68, 78, 86, 94, 102],
    titles: ['Family matters', 'Healthcare', 'Getting an education', 'Water', 'Non-verbal clues', 'Scientists at work', 'The job market', 'Twenty-somethings',
      'Community spirit', 'On the move', 'Cultural differences', 'Practice test'],
    map: {
      1: ['r-headings', 'v-family'], 2: ['r-summary', 'r-diagram', 'v-health'], 3: ['r-short', 'v-education'], 4: ['r-endings', 'v-environment'], 5: ['r-mcq'],
      6: ['r-sentence', 'r-diagram', 'v-science'], 7: ['r-summary', 'v-work'], 8: ['r-tfng'], 9: ['r-match-info', 'v-city'], 10: ['r-ynng', 'v-tourism'],
      11: ['r-match-features', 'v-culture'], 12: ['r-tong-quan'],
    },
  },
  {
    key: 'collinsS', re: /Collins\/Speaking for IELTS/i, book: 'Collins Speaking for IELTS', short: 'Collins Speaking', offset: 0,
    pageOf: n => 8 * n,
    titles: ['People and relationships', 'A healthy body', 'Studies and work', 'The world around us', 'Communication', 'Technology', 'Hobbies', 'Youth', 'Home', 'Culture',
      'On the move', 'Practice exam'],
    map: {
      1: ['s-p1', 'v-family'], 2: ['s-p2', 'v-health', 'v-sport'], 3: ['s-p1', 'v-education', 'v-work'], 4: ['s-p3', 'v-environment'], 5: ['s-p3', 'v-globalisation'],
      6: ['s-p2', 'v-technology'], 7: ['s-p1', 'v-sport'], 8: ['s-p2', 'v-family'], 9: ['s-p3', 'v-city'], 10: ['s-p2', 'v-culture'], 11: ['s-p1', 'v-tourism'],
      12: ['s-p1', 's-p2', 's-p3'],
    },
  },
  {
    key: 'collinsW', re: /Collins\/Writing for IELTS/i, book: 'Collins Writing for IELTS', short: 'Collins Writing', offset: 0,
    pageOf: n => 8 * n,
    titles: ['Gender roles', 'Diet and nutrition', 'Educational goals', 'Biodiversity', 'Global English', 'The Internet', 'Consumer spending', 'Children and parents',
      'An ageing population', 'Fame', 'Transportation', 'Practice exam'],
    map: {
      1: ['w1-bar', 'w1-tong-quan', 'w2-tong-quan', 'w2-opinion', 'v-family'], 2: ['w1-line', 'w2-opinion', 'v-health', 'v-food'], 3: ['w1-bar', 'w2-tong-quan', 'v-education'],
      4: ['w1-process', 'w2-problem', 'v-environment', 'v-animals'], 5: ['w1-tong-quan', 'w2-tong-quan', 'v-globalisation'], 6: ['w1-table', 'w2-tong-quan', 'v-technology'],
      7: ['w1-mixed', 'w2-problem', 'v-government'], 8: ['w1-bar', 'w2-opinion', 'v-family'], 9: ['w1-line', 'w2-discussion', 'v-family'], 10: ['w1-table', 'w2-opinion', 'v-media'],
      11: ['w1-table', 'w2-problem', 'v-transport'], 12: ['w1-tong-quan', 'w2-tong-quan'],
    },
  },
  // 22/12: bốn cuốn dưới đây gắn vào bài học qua de.json ("guide"), ở đây chỉ khai tên unit và trang để làm bài tập tại chỗ (map để trống)
  {
    key: 'og', re: /Official Cambridge Guide to IELTS/i, book: 'The Official Cambridge Guide to IELTS', short: 'Official Guide', offset: 0,
    pages: [16, 19, 23, 26, 30, 34, 37, 40, 45, 49, 56, 60, 65, 71, 74, 94, 101, 107, 111, 120, 125, 130, 137, 141, 146, 150],
    titles: ['Listening 1: Getting ready to listen', 'Listening 2: Following a conversation', 'Listening 3: Recognising paraphrase', 'Listening 4: Places and directions',
      'Listening 5: Listening for actions and processes', 'Listening 6: Attitude and opinion', 'Listening 7: Following a lecture or talk', 'Listening 8: Contrasting ideas',
      'Reading 1: Reading strategies', 'Reading 2: Descriptive passages', 'Reading 3: Understanding the main ideas', 'Reading 4: Locating and matching information',
      'Reading 5: Discursive passages', 'Reading 6: Multiple-choice questions', 'Reading 7: Opinions and attitudes',
      'Writing 1: Describing a chart, table or graph', 'Writing 2: Comparing and contrasting graphs and tables', 'Writing 3: Describing diagrams', 'Writing 4: Describing maps',
      'Writing 6: Task 2, getting ready to write', 'Writing 7: Task 2, expressing your ideas clearly', 'Writing 8: Task 2, checking and correcting',
      'Speaking 1: Part 1', 'Speaking 2: Part 2, giving a talk', 'Speaking 3: Part 3, talking about abstract topics', 'Speaking 4: Checking, correcting and assessing'],
    map: {},
  },
  {
    key: 'cplt', re: /Complete IELTS Bands 6\.5-7\.5 - Student Book/i, book: "Complete IELTS Bands 6.5-7.5 (Student's Book)", short: 'Complete IELTS 6.5–7.5', offset: 0,
    pages: [9, 19, 31, 41, 53, 63, 75, 85],
    titles: ['Getting higher qualifications', 'Colour my world', 'A healthy life', 'Art and the artist', 'Stepping back in time', 'IT society', 'Our relationship with nature', 'Across the universe'],
    map: {},
  },
  {
    key: 'mind', re: /Mindset for IELTS Level 3 - Student Book/i, book: 'Mindset for IELTS Level 3 (2018)', short: 'Mindset 3', offset: 0,
    pages: [10, 16, 21, 27, 32, 40, 44, 49, 54, 61, 67, 71, 75, 81, 86, 90, 95, 102, 107, 112, 116, 124, 129, 135, 141, 148, 152, 157, 162, 169, 175, 180],
    titles: ['Urban and rural life', 'Health', 'Art and architecture', 'Finance and business', 'History', 'Science and technology', 'Television, news and current affairs', 'Culture']
      .reduce((a, t, i) => a.concat(['Reading', 'Writing', 'Listening', 'Speaking'].map(s => s + ' ' + (i + 1) + ': ' + t)), []),
    map: {},
  },
  {
    key: 'collinsL', re: /Collins\/Listening for IELTS/i, book: 'Collins Listening for IELTS (2011)', short: 'Collins Listening', offset: 0,
    pages: [8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96],
    titles: ['On the move', 'Being young', 'Climate', 'Family structures', 'Starting university', 'Fame', 'Alternative energy', 'Migration', 'At the gym', 'At the office', 'Local languages', 'Practice test'],
    map: {},
  },
];

// ---------- Trang bài tập và trang đáp án của từng unit (22/12) ----------
// Để web hiện đúng trang đề ngay trong bài học và AI đọc đúng trang đáp án. Số là trang trong file PDF, đã đối chiếu ảnh trang.
// len: số trang tối đa của một unit (sách "in Use" mỗi unit hai trang)
// end: trang cuối của unit cuối; ends: trang cuối của unit nào không kết thúc ngay trước unit kế
// key: trang bắt đầu đáp án của từng unit, số cuối là trang cuối phần đáp án. Đáp án một unit chạy tới trang có đáp án của unit kế.
// loi: trang bắt đầu lời thoại của từng unit (0: unit không có bài nghe)
// aud: thư mục audio trong Thư viện, dùng khi bài hướng dẫn chưa khai audio riêng; cd: số đĩa của từng unit khi sách chỉ in số track
const lap = (from, counts) => counts.reduce((a, c, i) => a.concat(Array(c).fill(from + i)), []);
const UNIT_PAGES = {
  gfi: { end: 235, key: [236, 237, 237, 238, 239, 239, 240, 240, 241, 242, 243, 243, 244, 245, 245, 246, 247, 247, 248, 248, 249, 250, 250, 251, 252, 252],
    // Không có file nghe của sách này, chỉ có lời thoại in ở cuối sách
    loi: [253, 254, 254, 255, 255, 256, 256, 257, 258, 259, 259, 259, 260, 261, 262, 263, 264, 264, 265, 266, 266, 267, 267, 268, 268] },
  agiu: { len: 2, key: lap(274, [4, 4, 2, 5, 4, 4, 4, 5, 3, 4, 4, 5, 3, 4, 2, 3, 5, 4, 5, 4, 3, 3, 4, 5, 4, 4, 4]).concat(300) },
  // Bài kiểm tra xen giữa các unit (sau unit 5, 10, 15, 20) không thuộc unit nào
  vfi: { end: 133, ends: { 5: 35, 10: 61, 15: 85, 20: 111 }, key: [136, 136, 137, 138, 139, 140, 142, 143, 143, 145, 145, 147, 148, 149, 150, 151, 152, 152, 153, 154, 155, 156, 156, 158, 159, 159],
    // Không có file nghe; unit 21, 22, 23, 25 không có bài nghe
    loi: [160, 160, 161, 161, 161, 162, 162, 163, 163, 163, 164, 164, 164, 165, 166, 167, 167, 168, 168, 168, 0, 0, 0, 169, 0] },
  evu: { len: 2, key: [212, 212, 213, 213, 214, 215, 215, 216, 216, 217, 218, 219, 219, 220, 220, 221, 222, 223, 223, 224, 225, 226, 226, 227, 228, 228, 229, 229, 230, 231, 231, 232, 233, 233,
    234, 234, 235, 235, 236, 237, 237, 238, 238, 239, 240, 240, 241, 241, 242, 243, 243, 244, 244, 245, 245, 246, 246, 247, 248, 248, 249, 250, 250, 251, 252, 252, 253, 253, 254, 254, 255, 256,
    256, 257, 258, 258, 259, 259, 260, 261, 261, 262, 262, 263, 264, 265, 265, 266, 267, 268, 268, 269, 270, 271, 271, 272, 273, 274, 275, 275, 276, 277] },
  coll: { len: 2, key: [130, 130, 131, 132, 132, 133, 134, 134, 135, 136, 136, 137, 137, 138, 138, 139, 140, 140, 141, 141, 142, 143, 143, 144, 144, 145, 145, 145, 146, 146, 147, 148, 148, 149,
    150, 150, 151, 151, 152, 152, 153, 153, 154, 154, 155, 155, 156, 156, 157, 157, 158, 158, 158, 159, 160, 160, 161, 161, 162, 162, 163] },
  idi: { len: 2, key: [130, 130, 131, 131, 132, 132, 133, 133, 134, 134, 135, 135, 136, 137, 137, 138, 138, 139, 139, 140, 141, 141, 142, 142, 143, 143, 144, 144, 144, 145, 145, 146, 146, 147,
    148, 148, 149, 149, 150, 151, 151, 152, 152, 153, 153, 154, 154, 155, 155, 156, 156, 157, 157, 158, 159, 159, 160, 160, 161, 161, 161] },
  pviu: { len: 2, key: [130, 130, 131, 132, 133, 134, 135, 135, 136, 137, 137, 138, 139, 139, 140, 140, 141, 141, 142, 143, 143, 144, 144, 144, 145, 145, 146, 147, 147, 148, 148, 149, 150, 151,
    152, 152, 153, 154, 154, 155, 155, 155, 156, 156, 157, 158, 158, 159, 160, 160, 161, 161, 162, 163, 163, 163, 164, 164, 165, 165, 165] },
  epu: { len: 2, key: [143, 145, 146, 146, 146, 147, 148, 149, 149, 150, 151, 151, 152, 153, 153, 154, 154, 155, 156, 156, 157, 158, 159, 159, 160, 161, 162, 163, 163, 164, 164, 165, 165, 166,
    166, 167, 168, 168, 169, 170, 171, 171, 172, 173, 174, 175, 175, 176, 176, 177, 177, 178, 178, 179, 179, 180, 181, 182, 183, 184, 185],
    aud: ['A', 'B', 'C', 'D', 'E'].map(x => 'Tai lieu bo sung/English Pronunciation in Use Advanced - Audio/CD-' + x) },
  collinsR: { end: 113, key: [114, 116, 118, 121, 124, 127, 130, 132, 134, 136, 139, 142, 144] },
  collinsS: { end: 96, key: [128, 128, 130, 131, 132, 133, 135, 136, 138, 140, 141, 142, 142], loi: [97, 99, 102, 104, 106, 109, 111, 114, 117, 119, 122, 125] },
  collinsW: { end: 97, key: [110, 112, 114, 117, 121, 123, 126, 129, 132, 135, 138, 141, 142] },
  og: {
    end: 154, ends: { 8: 42, 15: 78, 19: 113, 22: 134 },
    key: [363, 363, 364, 365, 366, 366, 367, 368, 368, 368, 369, 370, 371, 372, 372, 375, 376, 376, 377, 378, 379, 379, 380, 381, 382, 383, 384],
    loi: [330, 331, 332, 333, 334, 335, 335, 336, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 337, 337, 337, 337],
    aud: ['Tai lieu bo sung/Official Cambridge Guide - Listening'],
  },
  cplt: {
    // Trang 97 (Additional material): đáp án gợi ý của vài bài thuộc unit 1, 7, 8
    them: { 1: 97, 7: 97, 8: 97 },
    len: 10, end: 94, key: [166, 167, 170, 172, 175, 177, 180, 182, 184], loi: [150, 151, 152, 154, 155, 157, 158, 160], cd: [1, 1, 1, 1, 1, 2, 2, 2],
    aud: ['Tai lieu bo sung/Complete IELTS Bands 6.5-7.5 - Audio/Student Book CD1', 'Tai lieu bo sung/Complete IELTS Bands 6.5-7.5 - Audio/Student Book CD2'],
  },
  mind: {
    end: 185, key: [186, 186, 187, 188, 188, 189, 190, 190, 191, 192, 192, 193, 193, 194, 196, 196, 197, 197, 198, 198, 199, 200, 201, 201, 202, 202, 203, 203, 204, 205, 206, 206, 207],
    loi: [0, 0, 208, 209, 0, 0, 210, 212, 0, 0, 212, 214, 0, 0, 214, 215, 0, 0, 216, 218, 0, 0, 218, 220, 0, 0, 220, 222, 0, 0, 222, 224],
    aud: ['Mindset 3 - Audio bo sung', 'Mindset 3 - Unit 1-6 - audio le', 'Mindset 3 - audio le'].map(x => 'Tai lieu bo sung/' + x),
  },
  collinsL: { end: 101, key: [134, 134, 135, 136, 137, 137, 139, 140, 141, 142, 143, 144, 144], loi: [102, 104, 106, 109, 112, 116, 118, 121, 123, 126, 128, 130], cd: [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2],
    aud: ['CD1', 'CD2'].map(x => 'Tai lieu bo sung/Collins Listening for IELTS - 1st edition 2011/' + x) },
};
// Trang bài tập (page..to), trang đáp án (key: [từ, đến]) và trang lời thoại của unit n
function unitSpan(def, n) {
  const p = UNIT_PAGES[def.key];
  const page = unitPage(def, n);
  if (!p || !page) return null;
  const next = n < def.titles.length ? unitPage(def, n + 1) : 0;
  let to = (p.ends && p.ends[n]) || (next ? next - 1 : p.end || page + (p.len || 1) - 1);
  if (p.len) to = Math.min(to, page + p.len - 1);
  const k = p.key;
  return { to: Math.max(page, to), key: k && k[n - 1] ? [k[n - 1], k[n] || k[n - 1]] : null, loi: (p.loi && p.loi[n - 1]) || 0, cd: (p.cd && p.cd[n - 1]) || 0, them: (p.them && p.them[n]) || 0 };
}

function unitPage(def, n) {
  const printed = def.pages ? def.pages[n - 1] : def.pageOf(n);
  return printed ? printed + def.offset : 0;
}

// Tên album của một unit (album chỉ có ở sách có chỉ mục: EVU, Collocations, Idioms, Phrasal Verbs in Use)
function unitAlbumName(def, n) {
  const t = String(def.titles[n - 1] || '').replace(/\s+/g, ' ').trim();
  return BOOK_PREFIX + def.short + ' · Unit ' + n + (t ? ': ' + (t.length > 60 ? t.slice(0, 59).trim() + '…' : t) : '');
}

// Bảng unit của các sách có trên máy, server gửi kèm kết quả quét thư viện (/api/ielts/library):
// [{ key, book, short, pdf, units: [{ n, title, page, sids, album, phan }] }]. page là trang trong file PDF, sids là chỗ học
// trong web, album là album từ của unit ('' khi sách không có chỉ mục từ hoặc chưa chạy scripts/build-book-units.js).
// phan: trang nào, bài nào của unit là phần nghe, đọc, viết, nói, ngữ pháp, từ vựng (server/book-parts.js); ghi: lưu ý về bản sách trên máy.
function bookUnitsFor(books, albumNames) {
  const rels = [];
  (Array.isArray(books) ? books : []).forEach(b => (b && Array.isArray(b.pdfs) ? b.pdfs : []).forEach(f => { if (f && f.rel) rels.push(String(f.rel)); }));
  const out = [];
  BOOKS.forEach(def => {
    const pdf = rels.find(r => def.re.test(r) && !/chuong mau|sample chapter/i.test(r));
    if (!pdf) return;
    out.push({
      key: def.key, book: def.book, short: def.short, pdf, aud: (UNIT_PAGES[def.key] || {}).aud || [],
      units: def.titles.map((title, i) => {
        const n = i + 1;
        const name = unitAlbumName(def, n);
        const span = unitSpan(def, n) || {};
        return {
          n, title, page: unitPage(def, n), to: span.to || 0, key: span.key || null, loi: span.loi || 0, cd: span.cd || 0, them: span.them || 0,
          sids: Array.from(new Set([].concat(def.all || [], (def.map && def.map[n]) || []))),
          album: albumNames && albumNames.has(name) ? name : '',
          phan: unitPhan(def.key, n, unitPage(def, n), span.to || 0), ghi: (def.ghi && def.ghi[n]) || '',
        };
      }),
    });
  });
  return out;
}

// ---------- Đọc chỉ mục cuối sách (văn bản rút từ PDF, mỗi trang một chuỗi) ----------
// Dòng đầu hoặc chân trang: tên sách, "Index", lời dẫn của chỉ mục. Bỏ ở mọi vị trí trong trang.
const HEAD_RE = /^(index|mini dictionary|english (vocabulary|collocations|idioms|phrasal verbs) in use advanced|the numbers in the (index|mini dictionary) are unit numbers.*|this mini dictionary includes.*|adjective forms that are practised.*|other meanings which do not appear.*|dictionary of phrasal verbs.*for a full list.*)$/i;
const UNITS_RE = /\s(\d{1,3}(?:\s*,\s*\d{1,3})*)\s*$/;
// Chữ nhận sai trong bản PDF người học có (đối chiếu với ảnh trang chỉ mục)
const OCR_FIX = [[/\bboa rd\b/g, 'board'], [/\btherightbuttons(?=\d)/g, 'the right buttons '], [/\bgo I move \/ step\b/g, 'go / move / step'], [/\{(?=[a-z]+\))/g, '('],
  [/\bdo yourself up to make\b/g, 'do yourself up  to make']];

function contentLines(pages) {
  const out = [];
  (pages || []).forEach(text => {
    String(text || '').split(/\r?\n/).forEach(s => {
      let l = s.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/\s+$/, '');
      const t = l.trim();
      // Số đứng riêng một dòng: lớn hơn số unit của mọi cuốn (101) là số trang in, còn lại là số unit xuống dòng
      if (!t || HEAD_RE.test(t) || (/^\d{1,3}$/.test(t) && Number(t) > 101)) return;
      OCR_FIX.forEach(([re, to]) => { l = l.replace(re, to); });
      out.push(l);
    });
  });
  return out;
}
function unitList(s, max) { return s.split(',').map(x => Number(x.trim())).filter(n => n >= 1 && n <= max); }
function stripIpa(s) { return String(s || '').replace(/\s+\/[^/]*\/(?=\s|$)/g, ' '); }

// Mục chỉ mục → { word, pattern }. word là dạng học và hỏi trong game: một dạng duy nhất, không có dấu "/" hay ngoặc.
// pattern là dạng đầy đủ in trong sách khi khác word: "be/take centre stage", "give sb/sth a wide berth".
function indexForm(raw) {
  let full = String(raw || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/\s*\((?:v|n|adj|adv|noun|verb)\.?\)\s*$/i, '').trim();
  full = full.replace(/\s*\/\s*/g, '/')
    .replace(/\b(?:some(?:one|body)\/something|something\/some(?:one|body))\b/gi, 'sb/sth')
    .replace(/\bsome(?:one|body)'s\/something's\b/gi, "sb's/sth's");
  const bare = full.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  let word = /[a-z]{2}/i.test(bare) && !/^(a|an|the|of|end of)\W*$/i.test(bare) ? bare : full.replace(/[()]/g, '');
  word = word.split(' ').map(t => (t.indexOf('/') > 0 ? t.split('/')[0] : t)).join(' ')
    .replace(/\bsb\b/g, 'someone').replace(/\bsth\b/g, 'something').replace(/\bswh\b/g, 'somewhere')
    .replace(/\s+([!?.,])/g, '$1').trim();
  if (word.length > 6) word = word.replace(/\.$/, '');
  return { word, pattern: full !== word && full.replace(/\.$/, '') !== word ? full : '' };
}
function addTo(map, unit, item) {
  if (!map.has(unit)) map.set(unit, []);
  const arr = map.get(unit);
  const hit = arr.find(x => x.word.toLowerCase() === item.word.toLowerCase());
  if (!hit) return void arr.push(Object.assign({}, item));
  if (item.def) hit.defs = (hit.defs || []).concat(item.def);
}
function addIndexItem(map, raw, units, max) {
  const it = indexForm(raw);
  if (!it.word || /^-|-$/.test(it.word) || it.word.length > 80) return;
  unitList(units, max).forEach(u => addTo(map, u, it.pattern ? it : { word: it.word }));
}

// "word /ipa/ 1, 101" hoặc "academic journal 1"; dòng không có số unit là phần đầu của mục xuống dòng.
// opts.ipa: chỉ mục có phiên âm giữa hai dấu "/" (English Vocabulary in Use); sách khác dùng "/" cho dạng thay thế.
function parseSimpleIndex(pages, max, opts) {
  const map = new Map();
  let carry = '';
  contentLines(pages).forEach(l => {
    const line = (carry ? carry + ' ' : '') + l.trim();
    const m = line.match(UNITS_RE);
    if (!m) { carry = line; return; }
    carry = '';
    const body = line.slice(0, m.index);
    addIndexItem(map, opts && opts.ipa ? stripIpa(body) : body, m[1], max);
  });
  return map;
}

// Collocations in Use: từ khóa đứng riêng một dòng, các dòng sau dùng "~" thay cho từ khóa ("demonstrate an ~ 17").
// Từ khóa có hai từ loại thì in kèm từ loại ("address noun", "address verb"): bỏ nhãn đó.
const COLL_HEAD_RE = /^([a-z][a-z'’ -]*?)\s+(?:noun|verb|adjective|adverb)(?:\s+(.*~.*))?$/i;
const COLL_OPEN_END = /\b(?:a|an|the|of|to|into|in|on|at|for|from|with|and|or|your|someone(?:'s|’s)?|something|than|greater)$/i;
// Dòng i (không có số unit, không có "~") là từ khóa khi mục ngay sau nó dùng "~"; còn lại là mục bị xuống dòng.
function collIsHead(lines, i) {
  const l = lines[i];
  if (/~/.test(l)) return false;
  if (!/\s/.test(l)) {
    for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
      if (/~/.test(lines[j])) return true;
      if (UNITS_RE.test(lines[j])) return false;
    }
    return false;
  }
  return l.split(/\s+/).length <= 3 && !COLL_OPEN_END.test(l) && /~/.test(lines[i + 1] || '');
}
function parseCollIndex(pages, max) {
  const map = new Map();
  const lines = contentLines(pages).map(s => s.trim()).filter(Boolean);
  let head = '', carry = '';
  const fill = raw => {
    // Cột chữ đảo chỗ: "~ presenting an" là "presenting an ~"
    const r = /^~\s.*\b(?:a|an|the)$/i.test(raw.trim()) ? raw.trim().replace(/^~\s+/, '') + ' ~' : raw;
    return r.replace(/~/g, head);
  };
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i];
    if (/^\d{1,3}(\s*,\s*\d{1,3})*$/.test(l)) {   // số unit xuống dòng riêng
      if (carry) addIndexItem(map, fill(carry), l, max);
      carry = '';
      continue;
    }
    const h = l.match(COLL_HEAD_RE);
    if (h) {
      head = h[1].replace(/\s+/g, ' ');
      carry = '';
      if (!h[2]) continue;
      l = h[2];
    }
    const line = (carry ? carry + ' ' : '') + l;
    const m = line.match(UNITS_RE);
    if (!m) {
      if (!carry && collIsHead(lines, i)) { head = l.replace(/\s+/g, ' '); continue; }
      carry = line;
      continue;
    }
    carry = '';
    addIndexItem(map, fill(line.slice(0, m.index)), m[1], max);
  }
  return map;
}

// Dạng học của một phrasal verb trong Mini dictionary: "catch up on/with sth" → "catch up on".
function pviuWord(form) {
  const s = form.replace(/^\((?:not|be)\)\s*/i, '').replace(/[’‘]/g, "'").replace(/[!?]/g, ' ')
    .replace(/\/(?:doing|sb|sth|swh)\b/gi, '').replace(/\b(?:sb|sth|swh)\/(?=\S)/gi, '');
  return PV.evpPvForm(s.replace(/\b(?:swh|sb's|sth's|sb|sth|doing)\b/gi, 'sth'))
    .split(' ').map(t => t.split('/')[0]).filter(Boolean).join(' ');
}
// Mini dictionary của Phrasal Verbs in Use: "dạng  nghĩa (có thể nhiều dòng)  unit". Hai dấu cách ngăn dạng với nghĩa;
// dạng dài có thể xuống dòng trước khi tới hai dấu cách đó ("brush down/off sb/sth or brush sb/sth" + "down/off  to remove…").
function parsePviuDict(pages, max) {
  const map = new Map();
  let form = '', def = '';
  contentLines(pages).forEach(l => {
    if (!def) {
      const raw = l.trim();
      const k = raw.search(/\S\s{2,}\S/);
      if (k >= 0) { form = (form + ' ' + raw.slice(0, k + 1)).trim(); def = raw.slice(k + 1).trim(); }
      else if (form && !/\bor\b|\/$/.test(form)) def = raw;   // hai dấu cách nằm đúng cuối dòng nên bị cắt
      else { form = (form + ' ' + raw).trim(); return; }
      // Khoảng trắng đặt lệch trong PDF: "shut down (sth) or shut (sth)  down if a…": tiểu từ thuộc về dạng, không thuộc nghĩa
      const p = def.match(/^([a-z]+)\s+(?=\S)/);
      if (p && /\bor\s+\S+\s+\(?(?:sb|sth)\)?(?:\/(?:sb|sth))?$/.test(form) && new RegExp('^\\S+\\s+' + p[1] + '\\b').test(form)) {
        form += ' ' + p[1]; def = def.slice(p[0].length);
      }
    } else def += ' ' + l.trim();
    const m = (' ' + def).match(UNITS_RE);
    if (!m) return;
    const text = (' ' + def).slice(0, m.index).replace(/\s+/g, ' ').trim();
    const pattern = form.replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '/').trim();
    const word = pviuWord(pattern);
    if (word && /[a-z]{2}/.test(word) && word.length <= 40) unitList(m[1], max).forEach(u => addTo(map, u, { word, pattern: pattern !== word ? pattern : '', def: text }));
    form = ''; def = '';
  });
  // Nghĩa gộp: def của mục đầu + defs của các lần gặp sau
  map.forEach(arr => arr.forEach(x => { x.defs = [x.def].concat(x.defs || []).filter(Boolean); delete x.def; }));
  return map;
}

function parseBookIndex(kind, pages) {
  if (kind === 'evu') return parseSimpleIndex(pages, 101, { ipa: true });
  if (kind === 'idi') return parseSimpleIndex(pages, 60);
  if (kind === 'coll') return parseCollIndex(pages, 60);
  if (kind === 'pviu') return parsePviuDict(pages, 60);
  return new Map();
}

// Album từng unit từ chỉ mục: { album, group, kind: 'book', source, unit, words, info }. Không gắn mức CEFR cho từng từ:
// sách chỉ ghi mức chung của cả cuốn.
function buildBookAlbums(def, unitMap) {
  const albums = [];
  const kindOf = it => (def.key === 'idi' ? 'idiom' : !/\s/.test(it.word) ? '' : def.key === 'pviu' ? 'pv' : 'phrase');
  Array.from(unitMap.keys()).sort((a, b) => a - b).forEach(n => {
    const items = unitMap.get(n).filter(it => it.word && /[a-z]/i.test(it.word));
    if (items.length < 3) return;
    const info = {};
    items.forEach(it => {
      const e = {};
      if (kindOf(it)) e.kind = kindOf(it);
      if (it.pattern) e.pattern = it.pattern;
      if (it.defs && it.defs.length) e.senses = it.defs.slice(0, 4).map(d => ({ def: d, pct: 0 }));
      if (Object.keys(e).length) info[it.word] = e;
    });
    albums.push({
      album: unitAlbumName(def, n), group: BOOK_GROUP, kind: 'book', unit: n,
      source: def.book + ' © Cambridge University Press & Assessment (chỉ mục cuối sách, bản người học tự có)',
      words: items.map(it => it.word), info,
    });
  });
  return albums;
}

function bookImportItems(album) {
  const infoMap = (album && album.info && typeof album.info === 'object') ? album.info : {};
  return ((album && album.words) || []).map(w => {
    const meta = infoMap[w] || {};
    const item = { word: w };
    if (meta.kind) item.kind = meta.kind;
    if (meta.kind === 'pv') item.pos = 'phrasal verb';
    else if (meta.kind) item.pos = 'phrase';
    if (meta.pattern && meta.pattern !== w) item.pattern = meta.pattern;
    if (Array.isArray(meta.senses) && meta.senses.length) item.senses = meta.senses.slice(0, 4).map(s => ({ def: String(s.def || ''), pct: 0 }));
    if (meta.example_en) item.context = String(meta.example_en);   // 23/12: câu ví dụ của nguồn làm ngữ cảnh cho AI soạn thẻ
    return item;
  });
}

module.exports = {
  BOOKS, BOOK_GROUP, BOOK_PREFIX, unitPage, unitSpan, UNIT_PAGES, unitAlbumName, bookUnitsFor, indexForm,
  contentLines, parseSimpleIndex, parseCollIndex, parsePviuDict, parseBookIndex, buildBookAlbums, bookImportItems,
};
