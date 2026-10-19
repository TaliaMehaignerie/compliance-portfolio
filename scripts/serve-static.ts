// Minimal static server for verify. Usage: node scripts/serve-static.ts <dir> <port> [base]
// With a non-root base (e.g. /portfolio/) the site is served only under that prefix, like a
// subpath host, so a link that forgets the base 404s instead of working by accident.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

const [dirArg, portArg, baseArg = '/'] = process.argv.slice(2);
if (!dirArg || !portArg) {
  console.error('Usage: node scripts/serve-static.ts <dir> <port> [base]');
  process.exit(2);
}

const root = resolve(dirArg);
const base = `/${baseArg.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');

async function find(path: string): Promise<string | null> {
  for (const candidate of path.endsWith(sep) ? [join(path, 'index.html')] : [path, join(path, 'index.html')]) {
    try {
      if ((await stat(candidate)).isFile()) return candidate;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (!pathname.startsWith(base)) {
    res.writeHead(404).end('Not found');
    return;
  }
  const relative = normalize(pathname.slice(base.length)).replace(/^[/\\]+/, '');
  const target = resolve(root, relative);
  if (target !== root && !target.startsWith(root + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  const file = await find(pathname.endsWith('/') ? join(target, sep) : target);
  if (!file) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(await readFile(file));
}

// A malformed URL must answer 400, not take the server down mid-run.
createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(400);
    res.end('Bad request');
  });
}).listen(Number(portArg), () => console.log(`serving ${dirArg} on :${portArg}${base}`));
