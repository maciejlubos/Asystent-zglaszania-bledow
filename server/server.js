// Serwer aplikacji: logowanie, pliki strony i pośrednik do AI (klucz Gemini jest tylko w env).
// Bez zależności npm – wymaga Node 18+. Uruchomienie: node server/server.js
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

// Lokalnie zmienne można trzymać w pliku .env; na serwerze ustawia je Docker (i mają pierwszeństwo).
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(\w+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}

const auth = require('./auth'); // po wczytaniu .env

const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
const TIMEOUT_MS = 30000;
const MAX_BODY = 8 * 1024 * 1024; // zrzut ekranu w base64 + historia rozmowy
const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_MINUTE) || 30; // zapytań na minutę z jednego adresu IP
const RATE_LIMIT_TOTAL = Number(process.env.RATE_LIMIT_TOTAL_PER_MINUTE) || 120; // łącznie od wszystkich
// Nagłówek z prawdziwym IP klienta, ustawiany przez proxy (np. cf-connecting-ip). Puste = adres połączenia.
const CLIENT_IP_HEADER = (process.env.CLIENT_IP_HEADER || '').toLowerCase();

// Dozwolone modele bierzemy z tej samej listy, którą widzi panel (js/config.js).
const sandbox = { window: {}, App: {} };
sandbox.window.App = sandbox.App;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'), sandbox);
const MODELS = new Set(sandbox.App.config.models.map((m) => m.id));

// Zgłoszenia .md – katalog ignorowany przez git, na serwerze podmontowany z dysku.
const REPORTS_DIR = process.env.REPORTS_DIR || path.join(ROOT, 'zgloszenia');
const REPORT_NAME = /^[A-Za-z0-9][\w-]{0,180}\.md$/;
const MAX_REPORT = 200 * 1024;

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

function sendJson(res, status, data) {
  if (res.destroyed) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

// Ten sam kształt błędu co w API Google, więc front obsługuje oba tak samo.
function sendError(res, httpStatus, status, message) {
  sendJson(res, httpStatus, { error: { status, message } });
}

function clientIp(req) {
  return (CLIENT_IP_HEADER && req.headers[CLIENT_IP_HEADER]) || req.socket.remoteAddress || '';
}

// --- Limit zapytań: każde zapytanie do AI kosztuje ---
const hits = new Map();
let total = 0;
setInterval(() => { hits.clear(); total = 0; }, 60000).unref();

// Nagłówek da się podrobić, omijając Cloudflare – dlatego jest też limit łączny.
function overLimit(req) {
  const ip = clientIp(req);
  const count = (hits.get(ip) || 0) + 1;
  if (count > RATE_LIMIT || total >= RATE_LIMIT_TOTAL) return true;
  hits.set(ip, count);
  total++;
  return false;
}

function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk); // nadmiar odrzucamy, nie trzymając go w pamięci
    });
    req.on('end', () => (size > limit ? reject(new Error('too_large')) : resolve(Buffer.concat(chunks).toString('utf8'))));
    req.on('error', reject);
  });
}

async function generate(req, res) {
  // Wymóg JSON blokuje też wywołania z formularzy na obcych stronach (przeglądarka zrobi preflight).
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) {
    return sendError(res, 415, 'INVALID_ARGUMENT', 'Wymagany Content-Type: application/json.');
  }
  if (overLimit(req)) return sendError(res, 429, 'RATE_LIMIT', 'Limit zapytań na minutę.');
  if (!API_KEY) return sendError(res, 500, 'NO_KEY', 'Brak GEMINI_API_KEY na serwerze.');

  let input;
  try {
    input = JSON.parse(await readBody(req));
  } catch (err) {
    return err.message === 'too_large'
      ? sendError(res, 413, 'TOO_LARGE', 'Zapytanie jest za duże.')
      : sendError(res, 400, 'INVALID_ARGUMENT', 'Niepoprawny JSON.');
  }
  if (!input || !Array.isArray(input.contents)) return sendError(res, 400, 'INVALID_ARGUMENT', 'Brak pola contents.');
  if (!MODELS.has(input.model)) return sendError(res, 404, 'NOT_FOUND', 'Model spoza listy dozwolonych.');

  // Przekazujemy tylko pola, których używa aplikacja (np. bez płatnych narzędzi).
  const body = { contents: input.contents };
  if (input.systemInstruction) body.systemInstruction = input.systemInstruction;
  if (input.generationConfig) {
    body.generationConfig = {
      responseMimeType: input.generationConfig.responseMimeType,
      responseSchema: input.generationConfig.responseSchema
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  res.on('close', () => controller.abort()); // klient się rozłączył – nie czekamy na AI
  try {
    const response = await fetch(API_URL + encodeURIComponent(input.model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data) return sendJson(res, 200, data);

    const error = (data && data.error) || {};
    const message = String(error.message || '').split(API_KEY).join('[klucz]');
    console.warn('Gemini HTTP ' + response.status, error.status || '', message);
    sendError(res, response.ok ? 502 : response.status, error.status || '', message);
  } catch (err) {
    if (res.destroyed) return;
    if (controller.signal.aborted) return sendError(res, 504, 'TIMEOUT', 'AI nie odpowiedziało na czas.');
    console.warn('Gemini – błąd połączenia:', err.message);
    sendError(res, 502, 'UNAVAILABLE', 'Serwer nie połączył się z usługą AI.');
  } finally {
    clearTimeout(timer);
  }
}

// Wszystkie pliki .md z katalogu zgłoszeń, z treścią.
async function listReports(res) {
  const names = await fs.promises.readdir(REPORTS_DIR).catch((err) => {
    if (err.code === 'ENOENT') return [];
    throw err;
  });
  const reports = await Promise.all(names.filter((n) => REPORT_NAME.test(n)).map(async (name) => {
    try {
      const file = path.join(REPORTS_DIR, name);
      const stat = await fs.promises.lstat(file);
      if (!stat.isFile()) return null;
      return { name, modifiedAt: stat.mtime.toISOString(), content: await fs.promises.readFile(file, 'utf8') };
    } catch (err) {
      if (err.code !== 'ENOENT') console.error('Nie udało się odczytać ' + name + ':', err.message);
      return null; // np. plik usunięty w międzyczasie
    }
  }));
  sendJson(res, 200, { reports: reports.filter(Boolean) });
}

async function deleteReport(res, name) {
  if (!REPORT_NAME.test(name)) return sendError(res, 400, 'INVALID_ARGUMENT', 'Niepoprawna nazwa zgłoszenia.');
  try {
    await fs.promises.unlink(path.join(REPORTS_DIR, name));
  } catch (err) {
    if (err.code !== 'ENOENT') { // brak pliku = już usunięty
      console.error('Nie udało się usunąć zgłoszenia:', err.message);
      return sendError(res, 500, 'DELETE_FAILED', 'Serwer nie usunął pliku.');
    }
  }
  sendJson(res, 200, { deleted: name });
}

// Zapisuje zgłoszenie do pliku; ponowny zapis pod tą samą nazwą (np. zmiana priorytetu) go nadpisuje.
async function saveReport(req, res, name) {
  if (!REPORT_NAME.test(name)) return sendError(res, 400, 'INVALID_ARGUMENT', 'Niepoprawna nazwa zgłoszenia.');
  const markdown = await readBody(req, MAX_REPORT);
  if (!markdown.trim()) return sendError(res, 400, 'INVALID_ARGUMENT', 'Puste zgłoszenie.');
  const target = path.join(REPORTS_DIR, name);
  const temp = target + '.' + process.pid + '-' + Date.now() + '.tmp';
  try {
    await fs.promises.mkdir(REPORTS_DIR, { recursive: true });
    await fs.promises.writeFile(temp, markdown, { mode: 0o640 });
    await fs.promises.rename(temp, target); // podmiana na koniec, żeby nie zostawić urwanego pliku
  } catch (err) {
    console.error('Nie udało się zapisać zgłoszenia:', err.message);
    fs.promises.unlink(temp).catch(() => {});
    return sendError(res, 500, 'SAVE_FAILED', 'Serwer nie zapisał pliku.');
  }
  sendJson(res, 200, { saved: name });
}

// --- Logowanie ---
const LOGIN_PAGE = fs.readFileSync(path.join(ROOT, 'login.html'), 'utf8');

function sendLoginPage(res, status, message) {
  const html = message ? '<p class="message error" role="alert">' + message + '</p>' : '';
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(LOGIN_PAGE.replace('<!--MESSAGE-->', html));
}

function redirect(res, location, cookie) {
  const headers = { Location: location, 'Cache-Control': 'no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  res.writeHead(303, headers);
  res.end();
}

async function login(req, res) {
  const form = new URLSearchParams(await readBody(req, 4096));
  const error = auth.check(clientIp(req), form.get('login') || '', form.get('password') || '');
  if (error) return sendLoginPage(res, 401, error);
  redirect(res, './', auth.sessionCookie(req));
}

// Tylko pliki frontu – nigdy .env, .git ani kod serwera.
function serveStatic(req, res, pathname) {
  const name = pathname === '/' ? '/index.html' : pathname;
  if (!/^\/(index\.html|admin\.html|css\/[\w-]+\.css|js\/[\w-]+\.js)$/.test(name)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Nie znaleziono');
  }
  fs.readFile(path.join(ROOT, name), (err, content) => {
    if (err) { res.writeHead(404); return res.end(); }
    // private: Cloudflare nie może zapisać plików zza logowania w swojej pamięci podręcznej.
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] + '; charset=utf-8', 'Cache-Control': 'private, no-cache' });
    res.end(req.method === 'HEAD' ? undefined : content);
  });
}

function handle(req, res) {
  const pathname = req.url.split('?')[0];
  const isRead = req.method === 'GET' || req.method === 'HEAD';

  // Dostępne bez logowania: strona logowania i jej style.
  if (pathname === '/login' && req.method === 'POST') return login(req, res);
  if (pathname === '/login' && isRead) return auth.isLoggedIn(req) ? redirect(res, './') : sendLoginPage(res, 200);
  if (pathname === '/css/style.css' && isRead) return serveStatic(req, res, pathname);

  // Cała reszta wymaga sesji.
  if (!auth.isLoggedIn(req)) {
    if (pathname.startsWith('/api/')) return sendError(res, 401, 'LOGIN_REQUIRED', 'Wymagane logowanie.');
    return redirect(res, '/login');
  }
  if (pathname === '/logout' && req.method === 'POST') return redirect(res, 'login', auth.clearCookie(req));
  if (pathname === '/api/generate' && req.method === 'POST') return generate(req, res);
  if (pathname === '/api/reports' && isRead) return listReports(res);
  if (pathname.startsWith('/api/reports/') && req.method === 'DELETE') return deleteReport(res, pathname.slice('/api/reports/'.length));
  if (pathname.startsWith('/api/reports/') && req.method === 'PUT') return saveReport(req, res, pathname.slice('/api/reports/'.length));
  // Front dowiaduje się tylko, czy klucz jest ustawiony – nigdy jaki.
  if (pathname === '/api/status' && isRead) return sendJson(res, 200, { configured: !!API_KEY });
  if (pathname.startsWith('/api/')) return sendError(res, 404, 'NO_ENDPOINT', 'Nie ma takiego adresu.');
  if (!isRead) { res.writeHead(405); return res.end(); }
  serveStatic(req, res, pathname);
}

http.createServer((req, res) => {
  res.setHeader('X-Frame-Options', 'DENY');
  Promise.resolve().then(() => handle(req, res)).catch((err) => {
    if (err.message !== 'too_large') console.error(err);
    if (!res.headersSent) sendError(res, err.message === 'too_large' ? 413 : 500, 'INTERNAL', 'Błąd serwera.');
  });
}).listen(PORT, HOST, () => {
  console.log('Serwer działa: http://' + HOST + ':' + PORT);
  if (!API_KEY) console.warn('UWAGA: brak GEMINI_API_KEY – asystent nie odpowie.');
  if (!auth.configured) console.warn('UWAGA: brak AUTH_LOGIN lub AUTH_PASSWORD – nikt się nie zaloguje.');
});
