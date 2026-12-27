// Logowanie: jedno konto z env (AUTH_LOGIN, AUTH_PASSWORD) i sesja w podpisanym ciasteczku.
'use strict';

const crypto = require('crypto');

const COOKIE = 'zgl_session';
const SESSION_DAYS = 7;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED = 10;        // nieudanych prób z jednego IP w ciągu 15 minut
const MAX_FAILED_TOTAL = 100; // i łącznie, gdyby ktoś podrabiał adres IP

const LOGIN = (process.env.AUTH_LOGIN || '').trim();
const PASSWORD = process.env.AUTH_PASSWORD || '';
const configured = !!(LOGIN && PASSWORD);

// Klucz podpisu zależy od loginu i hasła: ich zmiana wylogowuje wszystkich, a restart serwera – nikogo.
const secret = configured
  ? crypto.scryptSync(PASSWORD, 'zgl-session\0' + LOGIN + '\0' + (process.env.GEMINI_API_KEY || ''), 32)
  : crypto.randomBytes(32);

function sign(value) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

// Porównanie w stałym czasie (skróty mają zawsze tę samą długość).
function same(a, b) {
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
}

function isLoggedIn(req) {
  if (!configured) return false;
  const match = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=(\\d+)\\.([\\w-]+)'));
  return !!match && same(match[2], sign(match[1])) && Number(match[1]) > Date.now();
}

function cookie(req, value, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return COOKIE + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + secure;
}

function sessionCookie(req) {
  const maxAge = SESSION_DAYS * 24 * 3600;
  const expires = String(Date.now() + maxAge * 1000);
  return cookie(req, expires + '.' + sign(expires), maxAge);
}

function clearCookie(req) { return cookie(req, '', 0); }

const failed = new Map();
let failedTotal = 0;
setInterval(() => { failed.clear(); failedTotal = 0; }, WINDOW_MS).unref();

// Zwraca '' po poprawnym logowaniu albo komunikat błędu.
function check(ip, login, password) {
  if (!configured) return 'Logowanie nie jest jeszcze skonfigurowane na serwerze.';
  if ((failed.get(ip) || 0) >= MAX_FAILED || failedTotal >= MAX_FAILED_TOTAL) {
    return 'Za dużo nieudanych prób. Spróbuj ponownie za 15 minut.';
  }
  const loginOk = same(login.trim(), LOGIN);
  const passwordOk = same(password, PASSWORD);
  if (loginOk && passwordOk) return '';
  failed.set(ip, (failed.get(ip) || 0) + 1);
  failedTotal++;
  return 'Nieprawidłowy login lub hasło.';
}

module.exports = { configured, isLoggedIn, sessionCookie, clearCookie, check };
