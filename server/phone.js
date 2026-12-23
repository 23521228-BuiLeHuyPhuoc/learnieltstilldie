/* Học trên điện thoại cùng Wi-Fi: hàm thuần cho cổng mạng nội bộ có mã PIN.
   Server chính (127.0.0.1:8777) giữ nguyên chỉ nhận localhost. Khi bật chế độ điện thoại, server mở thêm cổng
   (mặc định 8787) cho mạng Wi-Fi; mọi yêu cầu ở cổng đó phải có cookie đăng nhập bằng mã PIN,
   và không được đụng tới chatbot "Sửa app", cài đặt hay chính chế độ điện thoại. */
'use strict';

const crypto = require('crypto');

const COOKIE = 'tram_phone';
const COOKIE_DAYS = 30;
const PIN_LEN = 6;
const FAIL_MAX = 8;                 // số lần nhập sai tối đa trong một khung thời gian / mỗi IP
const FAIL_WINDOW_MS = 10 * 60 * 1000;

function newPin() {
  let s = '';
  for (let i = 0; i < PIN_LEN; i++) s += String(crypto.randomInt(0, 10));
  return s;
}
function newSecret() { return crypto.randomBytes(24).toString('hex'); }

// Cấu hình đọc từ data/user/phone.json; thiếu gì thì tạo mới (PIN 6 số, bí mật ký cookie).
function normalizeConfig(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const pin = /^\d{6}$/.test(String(c.pin || '')) ? String(c.pin) : newPin();
  const secret = /^[0-9a-f]{32,}$/.test(String(c.secret || '')) ? String(c.secret) : newSecret();
  return { on: c.on === true, pin, secret };
}

function tokenFor(pin, secret) {
  return crypto.createHash('sha256').update('tram-phone:' + pin + ':' + secret).digest('hex');
}

// Cookie của ứng dụng khác trên cùng địa chỉ IP cũng gửi kèm vào đây; có dấu % hỏng thì giữ nguyên chữ, không ném lỗi
function decode(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const k = part.slice(0, i).trim();
    if (k) out[k] = decode(part.slice(i + 1).trim());
  });
  return out;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  if (x.length !== y.length || !x.length) return false;
  return crypto.timingSafeEqual(x, y);
}

function hasValidCookie(cookieHeader, cfg) {
  if (!cfg) return false;
  return safeEqual(parseCookies(cookieHeader)[COOKIE], tokenFor(cfg.pin, cfg.secret));
}

function cookieHeader(cfg) {
  return COOKIE + '=' + tokenFor(cfg.pin, cfg.secret) + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + (COOKIE_DAYS * 86400);
}

// Host phải là địa chỉ IP mạng nội bộ (hoặc localhost) chứ không phải tên miền: chặn DNS rebinding.
function isPrivateHost(host) {
  const h = String(host || '').trim().toLowerCase();
  if (!h) return false;
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(h)) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(:\d{1,5})?$/);
  if (!m) return false;
  const o = m.slice(1, 5).map(Number);
  if (o.some(n => n > 255)) return false;
  if (o[0] === 127) return true; // loopback (127.0.0.0/8), dùng khi thử
  if (o[0] === 10) return true;
  if (o[0] === 192 && o[1] === 168) return true;
  if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true;
  return false;
}

// Có Origin thì phải cùng nguồn với Host (chống trang web khác gửi lệnh chéo).
function sameOrigin(origin, host) {
  if (origin === undefined) return true;
  try {
    const u = new URL(origin);
    return u.protocol === 'http:' && u.host.toLowerCase() === String(host || '').toLowerCase();
  } catch (e) { return false; }
}

// API không cho dùng từ điện thoại: chatbot sửa code, đổi cài đặt / thư mục dự án, bật tắt chế độ điện thoại.
function blockedApi(pathname, method) {
  const p = String(pathname || '');
  const m = String(method || 'GET').toUpperCase();
  if (p === '/api/fixbot' || p.startsWith('/api/fixbot/')) return true;
  if (p === '/api/phone' || p.startsWith('/api/phone/')) return true;
  if (p === '/api/settings' && m !== 'GET') return true;
  if (p === '/api/roadmap/project' && m !== 'GET') return true;
  return false;
}

// Đếm lần nhập sai PIN theo IP; quá FAIL_MAX trong FAIL_WINDOW_MS thì tạm khóa.
function createLimiter(opts) {
  const o = opts || {};
  const max = o.max || FAIL_MAX;
  const windowMs = o.windowMs || FAIL_WINDOW_MS;
  const fails = new Map();
  function recent(ip, now) {
    const list = (fails.get(ip) || []).filter(t => now - t < windowMs);
    fails.set(ip, list);
    return list;
  }
  return {
    blocked(ip, now) { return recent(ip, now === undefined ? Date.now() : now).length >= max; },
    fail(ip, now) { const t = now === undefined ? Date.now() : now; recent(ip, t).push(t); },
    reset(ip) { fails.delete(ip); },
  };
}

// Địa chỉ để mở trên điện thoại: IPv4 thật của máy (bỏ card ảo VMware/VirtualBox/WSL/Hyper-V), Wi-Fi đứng đầu.
function lanUrls(ifaces, port) {
  const out = [];
  Object.keys(ifaces || {}).forEach(name => {
    if (/vmware|virtualbox|vethernet|wsl|hyper-v|loopback|docker|tailscale|zerotier/i.test(name)) return;
    (ifaces[name] || []).forEach(a => {
      const fam = a && (a.family === 'IPv4' || a.family === 4);
      if (!fam || a.internal) return;
      if (!isPrivateHost(a.address)) return;
      out.push({ name, address: a.address, url: 'http://' + a.address + ':' + port, wifi: /wi-?fi|wlan|wireless/i.test(name) });
    });
  });
  out.sort((a, b) => (b.wifi ? 1 : 0) - (a.wifi ? 1 : 0));
  return out;
}

function parseLoginBody(text) {
  const s = String(text || '');
  let pin = '';
  try {
    const j = JSON.parse(s);
    if (j && j.pin !== undefined) pin = String(j.pin);
  } catch (e) {
    const m = s.match(/(?:^|&)pin=([^&]*)/);
    if (m) pin = decode(m[1].replace(/\+/g, ' '));
  }
  return { pin: pin.replace(/\D/g, '').slice(0, 12) };
}

function esc(s) {
  return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function loginPageHtml(msg) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Trạm học · mã PIN</title>
<style>
:root{--bg:#f6f6f4;--card:#fff;--ink:#1d1d1b;--muted:#6b6b66;--line:#e3e2dd;--bad:#b3261e;--accent:#1d1d1b}
@media (prefers-color-scheme:dark){:root{--bg:#141413;--card:#1f1f1d;--ink:#f1f0ec;--muted:#a5a49e;--line:#33322f;--bad:#f2766d;--accent:#f1f0ec}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:16px}
.card{width:100%;max-width:360px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:24px}
h1{font-size:20px;margin:0 0 6px}p{margin:0 0 16px;color:var(--muted);font-size:14px}
input{width:100%;font-size:28px;letter-spacing:.4em;text-align:center;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink)}
button{width:100%;margin-top:12px;padding:12px;font-size:16px;font-weight:600;border:0;border-radius:12px;background:var(--accent);color:var(--bg)}
.bad{color:var(--bad);margin:10px 0 0;font-size:14px}
</style></head><body><form class="card" method="post" action="/dang-nhap">
<h1>Trạm học trên điện thoại</h1>
<p>Nhập mã PIN 6 số hiện ở <b>Cài đặt → Học trên điện thoại</b> trên máy tính.</p>
<input name="pin" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" autofocus required>
${msg ? `<p class="bad">${esc(msg)}</p>` : ''}
<button type="submit">Vào học</button>
</form></body></html>`;
}

module.exports = {
  COOKIE,
  PIN_LEN,
  FAIL_MAX,
  FAIL_WINDOW_MS,
  newPin,
  newSecret,
  normalizeConfig,
  tokenFor,
  parseCookies,
  safeEqual,
  hasValidCookie,
  cookieHeader,
  isPrivateHost,
  sameOrigin,
  blockedApi,
  createLimiter,
  lanUrls,
  parseLoginBody,
  loginPageHtml,
};
