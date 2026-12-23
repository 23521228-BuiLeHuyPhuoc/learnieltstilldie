/* Mỗi trang, mỗi bài trong unit sách thuộc loại phần nào (23/12/2026).
   Một unit của sách tổng hợp thường trộn nhiều kỹ năng: Grammar for IELTS mở đầu unit nào cũng bằng bài nghe, Complete IELTS có đủ
   Reading, Listening, Speaking, Writing. Bảng này để trang bài học chỉ mở và chỉ tính phần đúng với bài (hàm btKinds, btNeed trong js/core.js).
   Đã đối chiếu từng trang với ảnh sách. Chỉ ghi số trang, số bài và loại phần, KHÔNG chép nội dung sách.

   Loại: nghe, doc, viet, noi, np (ngữ pháp), tv (từ vựng), pa (phát âm), mo (khởi động đầu unit). Khớp BT_LOAI trong js/core.js.
   - nghe gồm cả bài phải làm bài nghe trước mới trả lời được. Bài tự làm được rồi mới "nghe để kiểm tra" thì giữ loại của nó.
   - mac: loại của trang và bài không ghi riêng; don: loại riêng của cả unit.
   - trang (số trang trong file PDF): "nghe" là cả trang; "nghe 1-3; viet 1-2" là các bài theo thứ tự in trên trang;
     "doc; np cuoi" là bài cuối trang (ô Grammar focus task) thuộc loại khác.
   - bai (số unit): bài lẻ khác loại với cả unit, dùng khi số bài không lặp lại trong unit ("nghe 1.2,1.3").
   - khongBang: true là máy không có file nghe của cả sách, hoặc danh sách unit không có. */
const PHAN = {
  gfi: { mac: 'np', khongBang: true, trang: {
    14: 'nghe', 19: 'nghe', 20: 'nghe; np cuoi', 21: 'nghe', 27: 'doc', 28: 'doc', 29: 'doc', 30: 'doc; np cuoi', 31: 'nghe', 38: 'viet',
    40: 'nghe', 41: 'nghe', 47: 'doc', 48: 'doc', 49: 'doc', 50: 'doc; np cuoi', 51: 'nghe', 57: 'doc', 58: 'doc', 59: 'doc', 61: 'nghe', 67: 'viet; np cuoi',
    // Bản scan đổi chỗ hai trang đầu unit 7: trang 68 là ngữ pháp, 69 là bài nghe mở đầu
    69: 'nghe', 73: 'doc', 74: 'doc', 75: 'doc', 77: 'nghe', 84: 'nghe', 85: 'nghe; np cuoi', 86: 'nghe', 92: 'viet; np cuoi',
    93: 'nghe', 100: 'doc', 101: 'doc', 102: 'doc; np cuoi', 103: 'nghe', 110: 'viet; np cuoi', 111: 'nghe', 116: 'doc', 117: 'doc', 118: 'doc', 119: 'doc; np cuoi',
    120: 'nghe', 126: 'nghe; np cuoi', 127: 'nghe', 133: 'doc', 134: 'doc', 135: 'doc; np cuoi', 136: 'nghe', 137: 'nghe', 144: 'nghe',
    146: 'nghe', 153: 'doc', 154: 'doc', 155: 'doc', 156: 'doc; np cuoi', 157: 'nghe', 163: 'doc', 164: 'doc', 165: 'doc', 166: 'doc; np cuoi',
    167: 'nghe', 173: 'doc', 174: 'doc', 175: 'doc', 177: 'nghe', 184: 'nghe', 186: 'nghe', 193: 'doc', 194: 'doc', 195: 'doc',
    197: 'nghe', 203: 'viet; np cuoi', 204: 'nghe', 210: 'viet; np cuoi', 211: 'nghe', 212: 'nghe', 219: 'doc', 220: 'doc', 221: 'doc', 222: 'doc; np cuoi',
    223: 'nghe', 228: 'viet; np cuoi', 229: 'nghe', 235: 'viet; np cuoi',
  } },
  agiu: { mac: 'np' },
  vfi: { mac: 'tv', don: { 22: 'doc', 23: 'viet', 24: 'nghe', 25: 'noi' }, khongBang: true,
    // Trang Test practice cuối unit
    trang: {
      15: 'nghe', 19: 'doc', 20: 'doc', 21: 'doc', 25: 'viet', 29: 'doc', 30: 'doc', 31: 'doc', 35: 'noi', 41: 'doc', 42: 'doc', 43: 'doc', 47: 'viet', 51: 'viet',
      55: 'doc', 56: 'doc', 57: 'doc', 61: 'nghe', 67: 'doc', 68: 'doc', 69: 'doc', 73: 'doc', 74: 'doc', 75: 'doc', 77: 'nghe', 81: 'viet', 85: 'nghe', 91: 'viet',
      95: 'doc', 96: 'doc', 97: 'doc', 101: 'viet', 105: 'noi', 109: 'doc', 110: 'doc', 111: 'doc',
    },
    bai: {
      1: 'nghe 1.2', 2: 'nghe 1.2,1.3,3.1,3.2', 3: 'nghe 1.2,1.3,3.1,3.2,5.2', 4: 'nghe 3', 5: 'nghe 1.2,1.3', 6: 'nghe 1.2,1.3,1.4,6', 7: 'nghe 1.2,3.1', 8: 'nghe 1.2',
      9: 'nghe 1.2,1.3', 10: 'nghe 5.1,5.2', 11: 'nghe 5.1,5.2,6.2', 12: 'nghe 1.2,1.3,1.4; noi 3', 13: 'nghe 5; noi 6', 14: 'nghe 5.2,5.3', 15: 'nghe 5.1,5.2',
      16: 'nghe 1.3,1.4,4.1,4.2', 17: 'nghe 1.1,1.2', 18: 'nghe 1.2,1.3,4', 19: 'nghe 1.2,1.3', 20: 'nghe 1.1',
    } },
  evu: { mac: 'tv' }, coll: { mac: 'tv' }, idi: { mac: 'tv' }, pviu: { mac: 'tv' },
  epu: { mac: 'pa' },
  // Part 1 của unit là phần từ vựng
  collinsR: { mac: 'doc', trang: Object.assign({ 53: 'tv 8; doc 1' }, ...[8, 9, 16, 17, 24, 25, 26, 27, 34, 35, 42, 43, 50, 51, 52, 60, 61, 62, 68, 69, 78, 79, 80, 86, 87, 88, 94, 95, 96].map(p => ({ [p]: 'tv' }))) },
  collinsW: { mac: 'viet', trang: Object.assign({}, ...[8, 9, 16, 17, 24, 25, 32, 33, 40, 41, 48, 49, 56, 57, 64, 65, 72, 73, 80, 81, 88, 89].map(p => ({ [p]: 'tv' }))) },
  collinsL: { mac: 'nghe' },
  // Unit nào cũng đánh số lại từ 1 ở phần Exam skills
  collinsS: { mac: 'noi', khongBang: true, trang: {
    8: 'tv', 9: 'tv 2-5; nghe 6-7', 10: 'nghe 8; tv 9-10', 11: 'nghe 11-12; noi 13', 12: 'np 14; nghe 15; noi 16; pa 17; nghe 18', 13: 'nghe', 14: 'tv', 15: 'nghe',
    16: 'tv', 17: 'tv 4; nghe 5-7; tv 8', 18: 'tv', 19: 'nghe 14; noi 15; nghe 16', 20: 'nghe 17-19; noi 20; tv 21-22', 21: 'nghe 23; tv 24; nghe 25; tv 26', 22: 'tv 27; nghe 28; noi 1', 23: 'noi',
    24: 'tv 1-2; nghe 3', 25: 'nghe 4; tv 5', 26: 'tv 6; nghe 7', 27: 'noi 8; nghe 9; np 10', 28: 'np', 29: 'noi 14; nghe 15; pa 16-17', 30: 'pa 18-20; nghe 21; noi 1', 31: 'nghe',
    32: 'tv', 33: 'tv 3; nghe 4-5; tv 6', 34: 'tv 7-8; nghe 9', 35: 'np 10; nghe 11; np 12', 36: 'noi 13; np 14', 37: 'np 15; noi 16; nghe 17-20', 38: 'nghe 21; pa 22-23', 39: 'noi 1-2; nghe 3',
    40: 'nghe', 41: 'tv', 42: 'nghe 7; np 8', 43: 'np', 44: 'np 12-13; tv 14', 45: 'tv 15; noi 16; nghe 17', 46: 'nghe 18; pa 19; nghe 20-21', 47: 'nghe 1-3; noi 4',
    48: 'tv', 49: 'tv', 50: 'tv 6-7; nghe 8; tv 9', 51: 'tv 10; noi 11; nghe 12', 52: 'nghe 13-15; pa 16', 53: 'nghe', 54: 'noi 1-2; nghe 3; noi 4; nghe 5', 55: 'noi 6; nghe 7',
    56: 'tv', 57: 'tv', 58: 'tv 4-5; nghe 6-7', 59: 'noi 8; np 9; nghe 10', 60: 'np', 61: 'np 12; nghe 13-16', 62: 'nghe', 63: 'nghe',
    64: 'nghe', 65: 'nghe 2; tv 3-4', 66: 'nghe 5-6; noi 7; pa 8', 67: 'pa 9; nghe 10-11; pa 12', 68: 'np', 69: 'np', 70: 'np 21-22; noi 23; nghe 24', 71: 'noi',
    72: 'tv', 73: 'tv 3-4; nghe 5-6', 74: 'nghe 7; tv 8-10', 75: 'tv 11-14; noi 15', 76: 'nghe 16; pa 17; nghe 18', 77: 'np', 78: 'np 23-25; nghe 1', 79: 'nghe 2-3; noi 4',
    80: 'tv', 81: 'tv', 82: 'tv 6-7; nghe 8-10', 83: 'nghe 11-13; noi 14', 84: 'nghe 15-17; np 18; nghe 19', 85: 'np 20; nghe 21; np 22-23', 86: 'np 24-25; nghe 26', 87: 'noi',
    88: 'tv', 89: 'tv 3-7; np 8', 90: 'np 8; nghe 9', 91: 'nghe 10; tv 11-13', 92: 'noi 14; pa 15; nghe 16-18', 93: 'np 19; nghe 20; np 21-22; nghe 23', 94: 'noi', 95: 'noi',
    96: 'nghe',
  } },
  og: {
    mac: 'noi', don: Object.assign({}, ...Array.from({ length: 22 }, (_, i) => ({ [i + 1]: i < 8 ? 'nghe' : i < 15 ? 'doc' : 'viet' }))),
    // Bốn unit Speaking dùng video trên DVD, máy không có
    khongBang: [23, 24, 25, 26],
    bai: {
      23: 'nghe 1.1,1.3,2.3,3.1,3.2,3.7', 24: 'nghe 1.1,1.4,1.5,1.6,1.8,1.9,1.10,2.1,2.3,2.6', 25: 'nghe 1.1,1.2,1.3,3.4,3.5',
      26: 'nghe 1.1,1.2,1.4,2.1,2.2,2.5,2.6,2.7,2.9,2.10,2.11,2.13,3.1; pa 2.3,2.4,2.8,2.12',
    } },
  // Trang nào cũng ghi riêng. Khung Key grammar tính vào kỹ năng mà nó phục vụ.
  cplt: { mac: '', trang: {
    9: 'mo', 10: 'nghe', 11: 'tv 1-3; doc 1-4', 12: 'doc', 13: 'doc', 14: 'doc', 15: 'nghe 1-2; noi 3-5', 16: 'nghe 1-3; viet 1-2', 17: 'viet', 18: 'viet',
    19: 'mo 1-2; doc 1-3', 20: 'doc', 21: 'doc', 22: 'doc', 23: 'doc 7; tv 1-5', 24: 'nghe', 25: 'noi 1; nghe 2-3; noi 4-5', 26: 'nghe 1-3; viet 1-2', 27: 'viet', 28: 'viet',
    31: 'mo', 32: 'nghe', 33: 'doc', 34: 'doc', 35: 'doc', 36: 'tv 1-2; noi 1; nghe 2-3; noi 4', 37: 'noi 5-6; nghe 1-4', 38: 'viet', 39: 'viet', 40: 'viet',
    41: 'mo 1-2; doc 1-3', 42: 'doc', 43: 'doc', 44: 'doc', 45: 'tv 1-3; nghe 1-4', 46: 'nghe 3; noi 1-3', 47: 'noi 4-6; nghe 7; noi 8-9', 48: 'nghe 1-4; pa 5; viet 1-2', 49: 'viet', 50: 'viet',
    53: 'mo 1-2; nghe 1', 54: 'nghe', 55: 'nghe 6-8; doc 1-2', 56: 'doc', 57: 'doc', 58: 'doc 7; tv 1-3; noi 1', 59: 'nghe 2-3; noi 4-6', 60: 'nghe 7; noi 8-9; pa 1; nghe 2; pa 3-4', 61: 'noi 1-4; viet 1-2', 62: 'viet',
    63: 'mo', 64: 'doc', 65: 'doc', 66: 'doc', 67: 'doc 7-8; nghe 1-2', 68: 'nghe 3-5; tv 1', 69: 'tv 2; noi 1; nghe 2-3; noi 4-5; nghe 6', 70: 'nghe 7; noi 8-9; nghe 1-4', 71: 'viet', 72: 'viet',
    75: 'mo', 76: 'nghe', 77: 'nghe 5-7; tv 1-3', 78: 'doc', 79: 'doc', 80: 'doc 4-7; noi 1', 81: 'nghe 2-3; noi 4-5; nghe 6-7; noi 8', 82: 'pa 1-2; noi 1-3', 83: 'viet', 84: 'viet',
    85: 'mo', 86: 'doc', 87: 'doc', 88: 'doc', 89: 'tv 1-3; nghe 1-2', 90: 'nghe 3-5; noi 1-2', 91: 'noi 3-4; nghe 5-6; noi 7-8', 92: 'nghe 1-4; viet 1-2', 93: 'viet', 94: 'viet',
  } },
  // Sách xếp lần lượt Reading, Writing, Listening, Speaking
  mind: {
    mac: 'doc', don: Object.assign({}, ...Array.from({ length: 32 }, (_, i) => ({ [i + 1]: ['doc', 'viet', 'nghe', 'noi'][i % 4] }))),
    bai: { 4: 'nghe 4,6,7-10,14,15', 8: 'nghe 3,6,8', 12: 'nghe 4-6,13,14', 16: 'nghe 2,6', 20: 'nghe 4,7,8,9,11', 24: 'nghe 4', 32: 'nghe 7-13' },
  },
};

// Bảng loại phần của unit n (trang from đến to trong PDF), gửi kèm unit cho trang web: { mac, trang?, bai?, bang? }.
// bang: 0 là máy không có file nghe cho unit này. Sách chưa có trong bảng thì trả null (trang web coi mọi bài như nhau).
function unitPhan(key, n, from, to) {
  const b = PHAN[key];
  if (!b || !(from > 0) || !(to >= from)) return null;
  const out = { mac: (b.don && b.don[n]) || b.mac }, trang = {};
  for (let p = from; p <= to; p++) if (b.trang && b.trang[p]) trang[p] = b.trang[p];
  if (Object.keys(trang).length) out.trang = trang;
  if (b.bai && b.bai[n]) out.bai = b.bai[n];
  if (b.khongBang === true || (Array.isArray(b.khongBang) && b.khongBang.includes(n))) out.bang = 0;
  return out;
}

module.exports = { PHAN, unitPhan };
