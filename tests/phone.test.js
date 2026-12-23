// node tests/phone.test.js
const assert = require('assert');
const P = require('../server/phone.js');

let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } }

t('normalizeConfig: tạo PIN 6 số và bí mật khi thiếu, giữ cấu hình hợp lệ', () => {
  const a = P.normalizeConfig(null);
  assert.strictEqual(a.on, false);
  assert.ok(/^\d{6}$/.test(a.pin));
  assert.ok(/^[0-9a-f]{48}$/.test(a.secret));
  const keep = P.normalizeConfig({ on: true, pin: '012345', secret: 'ab'.repeat(20) });
  assert.deepStrictEqual(keep, { on: true, pin: '012345', secret: 'ab'.repeat(20) });
  const bad = P.normalizeConfig({ on: 'yes', pin: '12a4', secret: 'xyz' });
  assert.strictEqual(bad.on, false);
  assert.ok(/^\d{6}$/.test(bad.pin) && bad.pin !== '12a4');
  assert.notStrictEqual(bad.secret, 'xyz');
});

t('cookie: đúng PIN + bí mật mới hợp lệ; đổi PIN thì cookie cũ hết hạn', () => {
  const cfg = { on: true, pin: '482913', secret: 'cd'.repeat(24) };
  const set = P.cookieHeader(cfg);
  assert.ok(/HttpOnly/.test(set) && /SameSite=Strict/.test(set) && /Max-Age=2592000/.test(set));
  const value = set.split(';')[0];
  assert.strictEqual(P.hasValidCookie('a=1; ' + value + '; b=2', cfg), true);
  assert.strictEqual(P.hasValidCookie('', cfg), false);
  assert.strictEqual(P.hasValidCookie(P.COOKIE + '=sai', cfg), false);
  assert.strictEqual(P.hasValidCookie(value, Object.assign({}, cfg, { pin: '000000' })), false);
  assert.strictEqual(P.hasValidCookie(value, null), false);
});

t('isPrivateHost: chỉ IP mạng nội bộ hoặc localhost, không nhận tên miền', () => {
  ['10.105.100.194:8787', '192.168.1.5:8787', '172.20.3.4', 'localhost:8787', '127.0.0.1:8787', '[::1]:8787', '127.0.0.2:8790'].forEach(h => assert.ok(P.isPrivateHost(h), h));
  ['evil.com', 'evil.com:8787', '8.8.8.8:8787', '172.32.0.1', '192.169.1.1', '10.0.0.256', '', '10.0.0.1.evil.com'].forEach(h => assert.ok(!P.isPrivateHost(h), h));
});

t('sameOrigin: không có Origin thì cho qua, có thì phải đúng http://<host>', () => {
  assert.ok(P.sameOrigin(undefined, '10.0.0.2:8787'));
  assert.ok(P.sameOrigin('http://10.0.0.2:8787', '10.0.0.2:8787'));
  assert.ok(!P.sameOrigin('http://evil.com', '10.0.0.2:8787'));
  assert.ok(!P.sameOrigin('null', '10.0.0.2:8787'));
  assert.ok(!P.sameOrigin('https://10.0.0.2:8787', '10.0.0.2:8787'));
});

t('blockedApi: chặn Sửa app, đổi cài đặt, thư mục dự án và bật tắt chế độ điện thoại; cho học bình thường', () => {
  assert.ok(P.blockedApi('/api/fixbot', 'GET'));
  assert.ok(P.blockedApi('/api/fixbot/apply', 'POST'));
  assert.ok(P.blockedApi('/api/phone', 'GET'));
  assert.ok(P.blockedApi('/api/phone/pin', 'POST'));
  assert.ok(P.blockedApi('/api/settings', 'PUT'));
  assert.ok(P.blockedApi('/api/roadmap/project', 'PUT'));
  assert.ok(!P.blockedApi('/api/state', 'GET'));
  assert.ok(!P.blockedApi('/api/state', 'PUT'));
  assert.ok(!P.blockedApi('/api/vocab', 'PUT'));
  assert.ok(!P.blockedApi('/api/ai/run', 'POST'));
  assert.ok(!P.blockedApi('/api/wordlists', 'GET'));
  assert.ok(!P.blockedApi('/api/roadmap/project/files', 'GET'));
  assert.ok(!P.blockedApi('/api/fixbotx', 'GET'));
});

t('createLimiter: khóa sau FAIL_MAX lần sai trong khung thời gian, hết khung thì mở lại', () => {
  const lim = P.createLimiter({ max: 3, windowMs: 1000 });
  assert.ok(!lim.blocked('1.1.1.1', 0));
  lim.fail('1.1.1.1', 0); lim.fail('1.1.1.1', 100); lim.fail('1.1.1.1', 200);
  assert.ok(lim.blocked('1.1.1.1', 300));
  assert.ok(!lim.blocked('2.2.2.2', 300));
  assert.ok(!lim.blocked('1.1.1.1', 1250));
  lim.fail('1.1.1.1', 1300); lim.reset('1.1.1.1');
  assert.ok(!lim.blocked('1.1.1.1', 1300));
});

t('lanUrls: IPv4 thật, bỏ card ảo, Wi-Fi đứng đầu', () => {
  const ifaces = {
    Ethernet: [{ family: 'IPv4', address: '192.168.0.10', internal: false }],
    'VMware Network Adapter VMnet8': [{ family: 'IPv4', address: '192.168.25.1', internal: false }],
    'Wi-Fi': [{ family: 'IPv4', address: '10.105.100.194', internal: false }, { family: 'IPv6', address: 'fe80::1', internal: false }],
    'Loopback Pseudo-Interface 1': [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
    'vEthernet (WSL)': [{ family: 'IPv4', address: '172.18.0.1', internal: false }],
  };
  const urls = P.lanUrls(ifaces, 8787);
  assert.deepStrictEqual(urls.map(u => u.url), ['http://10.105.100.194:8787', 'http://192.168.0.10:8787']);
  assert.strictEqual(urls[0].wifi, true);
  assert.deepStrictEqual(P.lanUrls({}, 8787), []);
});

t('cookie hay nội dung có dấu % hỏng (ứng dụng khác trên cùng máy đặt) thì bỏ qua, không làm lỗi trang', () => {
  const cfg = { on: true, pin: '482913', secret: 'cd'.repeat(24) };
  const value = P.cookieHeader(cfg).split(';')[0];
  assert.strictEqual(P.hasValidCookie('a=%; b=50%zz; ' + value, cfg), true);
  assert.strictEqual(P.hasValidCookie(P.COOKIE + '=%', cfg), false);
  assert.strictEqual(P.parseCookies('a=%; c=x%20y').a, '%');
  assert.strictEqual(P.parseCookies('a=%; c=x%20y').c, 'x y');
  assert.strictEqual(P.parseLoginBody('pin=%').pin, '');
});

t('parseLoginBody + loginPageHtml: đọc PIN từ form hoặc JSON, trang đăng nhập có ô PIN và thông báo lỗi', () => {
  assert.strictEqual(P.parseLoginBody('pin=123456').pin, '123456');
  assert.strictEqual(P.parseLoginBody('x=1&pin=12+34%2056').pin, '123456');
  assert.strictEqual(P.parseLoginBody('{"pin":"654321"}').pin, '654321');
  assert.strictEqual(P.parseLoginBody('').pin, '');
  const html = P.loginPageHtml('Sai mã <b>');
  assert.ok(/name="pin"/.test(html) && /action="\/dang-nhap"/.test(html));
  assert.ok(html.includes('Sai mã &lt;b&gt;'));
  assert.ok(!/Sai mã/.test(P.loginPageHtml('')));
});

console.log(pass + ' test học trên điện thoại đạt');
