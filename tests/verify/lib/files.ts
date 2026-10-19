import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export function walk(dir: string, keep: (path: string) => boolean = () => true, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, keep, out);
    else if (keep(full)) out.push(full);
  }
  return out;
}

export function toPosix(path: string): string {
  return path.split(sep).join('/');
}

// Every index.html under a build folder is a page. `route` is its path below the base.
export function listPages(distDir: string): { file: string; route: string }[] {
  if (!existsSync(distDir)) {
    throw new Error(`${distDir} does not exist. Run \`npm run verify\` so the builds exist first.`);
  }
  const pages = walk(distDir, (f) => f.endsWith('index.html'))
    .map((file) => ({ file, route: toPosix(relative(distDir, file)).replace(/index\.html$/, '') }))
    .sort((a, b) => a.route.localeCompare(b.route));
  // Zero pages would make every per-page check pass by generating no tests.
  if (pages.length === 0) throw new Error(`${distDir} contains no index.html page.`);
  return pages;
}

const textExtensions = /\.(html|css|js|mjs|json|svg|txt|xml|webmanifest|map)$/;

export function readTextFiles(dir: string): { path: string; text: string }[] {
  return walk(dir, (f) => textExtensions.test(f)).map((path) => ({
    path: toPosix(relative(process.cwd(), path)),
    text: readFileSync(path, 'utf8'),
  }));
}

export function pageSlug(route: string): string {
  return route.replace(/\/$/, '').replace(/\//g, '-') || 'home';
}
