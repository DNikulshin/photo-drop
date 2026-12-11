// Photo drop — приёмник фото с телефона и веб-камеры. Без зависимостей.
// Файлы ложатся в DROP_ROOT/<YYYY-MM-DD>/<HHMMSS>-<имя>.
import http from 'node:http';
import { createReadStream, createWriteStream } from 'node:fs';
import { stat, mkdir, rename, unlink, readdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { networkInterfaces, homedir } from 'node:os';

const PORT = Number(process.env.DROP_PORT || 4000);
const BIND = process.env.DROP_BIND || '0.0.0.0';
const ROOT = resolve(process.env.DROP_ROOT || join(homedir(), 'inbox', 'photodrop'));
const PUBLIC = resolve(import.meta.dirname, 'public');
const MAX_BYTES = Number(process.env.DROP_MAX_GB || 2) * 1024 ** 3;
const TOKEN_FILE = join(import.meta.dirname, '.token');

const EXT_OK = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.avif', '.tif', '.tiff',
  '.mp4', '.mov', '.webm', '.mkv', '.3gp', '.m4v', '.pdf', '.txt', '.bin',
]);

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.gif': 'image/gif', '.heic': 'image/heic', '.heif': 'image/heif', '.avif': 'image/avif',
  '.tif': 'image/tiff', '.tiff': 'image/tiff',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.mkv': 'video/x-matroska', '.3gp': 'video/3gpp', '.m4v': 'video/x-m4v',
  '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8',
};

// ── Токен доступа ───────────────────────────────────────────────────────────
// Один секрет на всё приложение: первый заход по ?t=<token> ставит cookie.
let TOKEN = process.env.DROP_TOKEN || '';
if (!TOKEN) {
  try {
    TOKEN = (await readFile(TOKEN_FILE, 'utf8')).trim();
  } catch {
    TOKEN = randomBytes(9).toString('base64url');
    await writeFile(TOKEN_FILE, TOKEN + '\n', { mode: 0o600 });
  }
}

function tokenOk(given) {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function authorized(req, url) {
  if (tokenOk(url.searchParams.get('t'))) return 'query';
  if (tokenOk(cookies(req).drop)) return 'cookie';
  if (tokenOk(req.headers['x-drop-token'])) return 'header';
  return false;
}

// ── Утилиты ─────────────────────────────────────────────────────────────────
const json = (res, code, body) => {
  const raw = JSON.stringify(body);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(raw),
  });
  res.end(raw);
};

const text = (res, code, body, type = 'text/plain; charset=utf-8') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
};

function lanAddress() {
  const nets = networkInterfaces();
  const order = ['wlp', 'wl', 'enp', 'eth', 'eno'];
  const cands = [];
  for (const [name, addrs] of Object.entries(nets)) {
    for (const a of addrs || []) {
      if (a.family === 'IPv4' && !a.internal) cands.push({ name, address: a.address });
    }
  }
  cands.sort((x, y) => {
    const rank = (n) => order.findIndex((p) => n.startsWith(p)) + 1 || 99;
    return rank(x.name) - rank(y.name);
  });
  return cands[0]?.address || '127.0.0.1';
}

function safeName(raw, fallbackExt = '.jpg') {
  let name = String(raw || '').split(/[\\/]/).pop().trim();
  name = name.replace(/[\u0000-\u001f<>:"|?*]/g, '').replace(/\s+/g, ' ').slice(-120);
  if (!name) name = 'photo';
  let ext = extname(name).toLowerCase();
  if (!EXT_OK.has(ext)) ext = fallbackExt;
  const base = name.slice(0, name.length - extname(name).length) || 'photo';
  return `${base}${ext}`;
}

function dayDir(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function stamp(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
}

// Путь внутри ROOT по имени файла из запроса — с защитой от выхода за пределы.
function resolveInRoot(name) {
  const clean = String(name || '').replace(/\\/g, '/');
  if (!clean || clean.includes('\u0000')) return null;
  const full = resolve(ROOT, clean);
  if (full !== ROOT && !full.startsWith(ROOT + sep)) return null;
  return full;
}

// Список всех принятых файлов, свежие сверху.
async function listFiles() {
  const out = [];
  let days = [];
  try {
    days = await readdir(ROOT, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const d of days) {
    if (!d.isDirectory()) continue;
    const dir = join(ROOT, d.name);
    let names = [];
    try {
      names = await readdir(dir);
    } catch {
      continue;
    }
    for (const n of names) {
      if (n.startsWith('.')) continue;
      const full = join(dir, n);
      try {
        const s = await stat(full);
        if (!s.isFile()) continue;
        out.push({
          path: `${d.name}/${n}`,
          name: n,
          day: d.name,
          size: s.size,
          mtime: s.mtimeMs,
          kind: (MIME[extname(n).toLowerCase()] || 'application/octet-stream').split('/')[0],
        });
      } catch { /* файл исчез между readdir и stat */ }
    }
  }
  out.sort((a, b) => b.mtime - a.mtime);
  return out;
}

// ── Приём файла ─────────────────────────────────────────────────────────────
// Тело запроса — сырые байты, имя в ?name=. Один запрос = один файл:
// так прогресс на клиенте считается без парсинга multipart.
async function receive(req, res, url) {
  const name = safeName(url.searchParams.get('name'));
  const day = dayDir();
  const dir = join(ROOT, day);
  await mkdir(dir, { recursive: true });

  const ts = stamp();
  const fileName = `${ts}-${name}`;
  const target = join(dir, fileName);
  const tmp = join(dir, `.${ts}-${randomBytes(4).toString('hex')}.part`);
  const out = createWriteStream(tmp);

  let bytes = 0;
  let aborted = false;

  const fail = async (code, msg) => {
    if (aborted) return;
    aborted = true;
    out.destroy();
    await unlink(tmp).catch(() => {});
    json(res, code, { ok: false, error: msg });
  };

  req.on('data', (chunk) => {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) {
      req.destroy();
      fail(413, `файл больше ${Math.round(MAX_BYTES / 1024 ** 2)} МБ`);
    }
  });
  req.on('aborted', () => fail(499, 'клиент оборвал загрузку'));
  out.on('error', (e) => fail(500, e.message));

  req.pipe(out);
  out.on('finish', async () => {
    if (aborted) return;
    if (!bytes) return fail(400, 'пустое тело запроса');
    try {
      await rename(tmp, target);
      json(res, 201, { ok: true, path: `${day}/${fileName}`, size: bytes });
    } catch (e) {
      await unlink(tmp).catch(() => {});
      json(res, 500, { ok: false, error: e.message });
    }
  });
}

// ── Статика ─────────────────────────────────────────────────────────────────
const ASSETS = {
  '/app.css': ['app.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/i18n.js': ['i18n.js', 'text/javascript; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
};

async function staticFile(res, path, type) {
  const full = resolve(PUBLIC, path);
  if (!full.startsWith(PUBLIC + sep)) return text(res, 403, 'no');
  try {
    const s = await stat(full);
    res.writeHead(200, {
      'content-type': type,
      'content-length': s.size,
      'cache-control': 'no-store',
    });
    createReadStream(full).pipe(res);
  } catch {
    text(res, 404, 'not found');
  }
}

// ── Сервер ──────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  // Здоровье — без токена, чтобы было чем проверить доступность.
  if (p === '/healthz') return json(res, 200, { ok: true });

  const auth = authorized(req, url);
  if (!auth) {
    res.writeHead(401, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(page401());
  }
  if (auth === 'query') {
    // Заход по ссылке с токеном — запоминаем и убираем секрет из адресной строки.
    res.setHeader('set-cookie', `drop=${TOKEN}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`);
    res.writeHead(302, { location: '/' });
    return res.end();
  }

  try {
    if (p === '/' && req.method === 'GET') return staticFile(res, 'index.html', 'text/html; charset=utf-8');
    if (ASSETS[p] && req.method === 'GET') return staticFile(res, ...ASSETS[p]);

    if (p === '/api/state' && req.method === 'GET') {
      const files = await listFiles();
      return json(res, 200, {
        files,
        total: files.reduce((n, f) => n + f.size, 0),
        root: ROOT,
        lan: `http://${lanAddress()}:${PORT}`,
        link: `http://${lanAddress()}:${PORT}/?t=${TOKEN}`,
      });
    }

    if (p === '/api/upload' && req.method === 'POST') return receive(req, res, url);

    if (p === '/api/file' && req.method === 'DELETE') {
      const full = resolveInRoot(url.searchParams.get('path'));
      if (!full) return json(res, 400, { ok: false, error: 'плохой путь' });
      try {
        await unlink(full);
        return json(res, 200, { ok: true });
      } catch (e) {
        return json(res, 404, { ok: false, error: e.code === 'ENOENT' ? 'нет такого файла' : e.message });
      }
    }

    if (p.startsWith('/f/') && req.method === 'GET') {
      const full = resolveInRoot(decodeURIComponent(p.slice(3)));
      if (!full) return text(res, 400, 'bad path');
      let s;
      try {
        s = await stat(full);
      } catch {
        return text(res, 404, 'not found');
      }
      const type = MIME[extname(full).toLowerCase()] || 'application/octet-stream';
      const range = req.headers.range;
      const name = full.split(sep).pop();

      // Range нужен для видео: iOS не проигрывает ролик без 206.
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range);
        if (m) {
          const start = m[1] ? Number(m[1]) : 0;
          const end = m[2] ? Math.min(Number(m[2]), s.size - 1) : s.size - 1;
          if (start >= s.size || end < start) {
            res.writeHead(416, { 'content-range': `bytes */${s.size}` });
            return res.end();
          }
          res.writeHead(206, {
            'content-type': type,
            'content-length': end - start + 1,
            'content-range': `bytes ${start}-${end}/${s.size}`,
            'accept-ranges': 'bytes',
            'cache-control': 'no-store',
          });
          return createReadStream(full, { start, end }).pipe(res);
        }
      }

      res.writeHead(200, {
        'content-type': type,
        'content-length': s.size,
        'accept-ranges': 'bytes',
        'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
        'cache-control': 'no-store',
      });
      return createReadStream(full).pipe(res);
    }

    text(res, 404, 'not found');
  } catch (e) {
    if (!res.headersSent) json(res, 500, { ok: false, error: e.message });
    else res.end();
  }
});

function page401() {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Photo drop</title>
<style>
 :root{color-scheme:dark}
 body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0d1117;color:#e6edf3;
      font:13px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif}
 main{max-width:340px;padding:28px}
 h1{font-size:15px;margin:0 0 6px}
 p{margin:0;color:#8b949e}
 code{font-family:ui-monospace,Menlo,monospace;color:#58a6ff}
</style>
<main><h1>Нужен токен доступа</h1>
<p>Открой адрес из ссылки на ноутбуке — вида <code>?t=…</code>. Токен уже сохранён в
<code>~/.pi</code>-сессии и печатается в консоли сервера.</p></main>`;
}

server.listen(PORT, BIND, () => {
  const lan = `http://${lanAddress()}:${PORT}`;
  console.log(`photo drop → ${lan}/?t=${TOKEN}`);
  console.log(`             http://127.0.0.1:${PORT}/?t=${TOKEN}  (веб-камера работает только тут)`);
  console.log(`файлы: ${ROOT}`);
  if (BIND === '0.0.0.0') console.log('слушаю все интерфейсы — доступно всей локальной сети');
});
