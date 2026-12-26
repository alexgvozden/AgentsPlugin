#!/usr/bin/env node
// open-page.mjs - open a local HTML page at a lasting address on this computer, not as a file.
//
// A browser remembers a permission (the microphone, for dictation) for an address. A page opened as a file has none, so
// Chrome asks again at every press. Here every page is at http://localhost:47610/..., so it asks once for all of them.
//
//   node open-page.mjs <page.html[#place]> ...         open each page in the browser
//   node open-page.mjs --no-open <page.html[#place]>   only print the address
//
// Prints one address a line, in the order given. When no server can run, the page opens as a file, as before.
//
// The server starts by itself, in the background, and ends after a day without a request. It listens on this computer
// only, and gives only the folder of a page that was opened with this script (its repository, when it's in one, so that
// relative pictures work), only pages, pictures, styles, scripts and fonts, and only under a path nobody can guess.
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const PORTS = process.env.AG_PAGES_PORT ? [Number(process.env.AG_PAGES_PORT)] : [47610, 47611, 47612];
const HOME = process.env.AG_PAGES_HOME || path.join(os.homedir(), '.claude', 'ag');
const BOOK = path.join(HOME, 'pages.json');
const HELLO = 'ag pages';
const IDLE_MS = 24 * 60 * 60 * 1000;
const KEEP = 300;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf',
};

/** { secret, roots: { <id>: <folder> } }; the newest folders are last. */
function readBook() {
  try {
    const book = JSON.parse(fs.readFileSync(BOOK, 'utf8'));
    if (book.secret && book.roots) return book;
  } catch { /* none yet */ }
  return { secret: randomBytes(24).toString('hex'), roots: {} };
}

/** The folder a page may use: its repository, or its own folder. */
function rootOf(file) {
  const dir = path.dirname(file);
  try {
    const top = execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim();
    if (top) return fs.realpathSync.native(top);
  } catch { /* not in a repository */ }
  return dir;
}

/** Notes the pages' folders and gives each page's path at the server. */
export function register(files) {
  const book = readBook();
  const paths = files.map((given) => {
    const file = fs.realpathSync.native(path.resolve(given));
    const root = rootOf(file);
    const id = createHash('sha256').update(`${book.secret}\n${root}`).digest('base64url').slice(0, 24);
    delete book.roots[id];
    book.roots[id] = root;
    return '/' + [id, ...path.relative(root, file).split(path.sep)].map(encodeURIComponent).join('/');
  });
  const ids = Object.keys(book.roots);
  for (const id of ids.slice(0, Math.max(0, ids.length - KEEP))) delete book.roots[id];
  fs.mkdirSync(HOME, { recursive: true });
  const next = `${BOOK}.${process.pid}`;
  fs.writeFileSync(next, JSON.stringify(book), { mode: 0o600 });
  fs.renameSync(next, BOOK);
  return paths;
}

/** The file behind a path of ours, or null. */
export function fileAt(pathname) {
  let parts;
  try { parts = pathname.split('/').slice(1).map(decodeURIComponent); } catch { return null; }
  const [id, ...rest] = parts;
  const roots = readBook().roots;
  const root = Object.hasOwn(roots, id) ? roots[id] : null;
  if (!root || !rest.length || rest.some((p) => !p || p.startsWith('.') || /[\\/:\0]/.test(p))) return null;
  if (!TYPES[path.extname(rest.at(-1)).toLowerCase()]) return null;
  try {
    // After links are followed it must still be in the folder.
    const file = fs.realpathSync.native(path.join(root, ...rest));
    const inside = path.relative(root, file);
    if (inside.startsWith('..') || path.isAbsolute(inside) || !fs.statSync(file).isFile()) return null;
    return file;
  } catch { return null; }
}

export function serve(port, idleMs = IDLE_MS) {
  const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
  let timer;
  const awake = () => {
    clearTimeout(timer);
    timer = setTimeout(() => process.exit(0), idleMs);
    timer.unref?.();
  };
  const server = http.createServer((request, response) => {
    awake();
    const answer = (status, type, body) => {
      response.writeHead(status, {
        'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
        'cross-origin-resource-policy': 'same-origin',
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    // Another name that points at this computer is a website trying to read these pages.
    if (!hosts.has(request.headers.host ?? '') || !['GET', 'HEAD'].includes(request.method)) return answer(403, 'text/plain', 'no');
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/') return answer(200, 'text/plain', HELLO);
    const file = fileAt(pathname);
    if (!file) return answer(404, 'text/plain; charset=utf-8', 'This page is no longer here. Ask Claude to open it again.');
    answer(200, TYPES[path.extname(file).toLowerCase()], fs.readFileSync(file));
  });
  server.listen(port, '127.0.0.1', awake);
  return server;
}

/** 'ours', 'free' or 'taken'. */
const look = (port) => new Promise((resolve) => {
  const request = http.get({ host: '127.0.0.1', port, path: '/', headers: { host: `localhost:${port}` }, timeout: 1500 }, (response) => {
    let text = '';
    response.on('data', (part) => { if (text.length < 100) text += part; }).on('end', () => resolve(text === HELLO ? 'ours' : 'taken'));
  });
  request.on('timeout', () => { request.destroy(); resolve('taken'); });
  request.on('error', (error) => resolve(error.code === 'ECONNREFUSED' ? 'free' : 'taken'));
});

/** The port our server answers on, started if need be; null when it can't run. */
async function running() {
  for (const port of PORTS) {
    const now = await look(port);
    if (now === 'ours') return port;
    if (now !== 'free') continue;
    spawn(process.execPath, [SELF, '--serve', String(port)], { detached: true, stdio: 'ignore', windowsHide: true, cwd: os.tmpdir() }).unref();
    for (let i = 0; i < 40; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      if ((await look(port)) === 'ours') return port;
    }
  }
  return null;
}

/** Each page's address: at the server, or as a file when there is none. A page may end with #place. */
export async function addressesOf(pages) {
  const asked = pages.map((page) => {
    const cut = fs.existsSync(page) ? -1 : page.lastIndexOf('#');
    const file = cut < 0 ? page : page.slice(0, cut);
    if (!fs.existsSync(file)) throw new Error(`no such file: ${file}`);
    return { file, hash: cut < 0 ? '' : page.slice(cut) };
  });
  const port = await running();
  const paths = port ? register(asked.map((a) => a.file)) : [];
  return asked.map(({ file, hash }, i) => (port ? `http://localhost:${port}${paths[i]}` : pathToFileURL(path.resolve(file)).href) + hash);
}

export function openInBrowser(url) {
  const opts = { detached: true, stdio: 'ignore', windowsHide: true };
  if (process.platform === 'win32') spawn('cmd.exe', ['/d', '/s', '/c', `start "" "${url}"`], { ...opts, windowsVerbatimArguments: true }).unref();
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], opts).unref();
}

async function main(args) {
  if (args[0] === '--serve') {
    serve(Number(args[1])).on('error', () => process.exit(1));
    return;
  }
  const pages = args.filter((a) => a !== '--no-open');
  if (!pages.length || pages.some((p) => p.startsWith('--'))) {
    console.error('usage: node open-page.mjs [--no-open] <page.html[#place]> ...');
    process.exit(2);
  }
  const urls = await addressesOf(pages);
  for (const url of urls) {
    if (pages.length === args.length) openInBrowser(url);
    console.log(url);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => { console.error(`open-page: ${error.message}`); process.exit(2); });
}
