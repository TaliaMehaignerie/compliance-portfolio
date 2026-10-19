import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { listPages } from './lib/files.ts';
import { checkExternalLink, checkInternalLinks, externalLinks } from './lib/links.ts';
import { pageUrl, targets } from './lib/targets.ts';

for (const [name, target] of [
  ['default build', targets.default],
  ['non-root base build', targets.nonRoot],
] as const) {
  const pages = listPages(target.dir);
  const files = {
    exists: (path: string) => existsSync(join(target.dir, path)) && statSync(join(target.dir, path)).isFile(),
    read: (path: string) => (existsSync(join(target.dir, path)) ? readFileSync(join(target.dir, path), 'utf8') : undefined),
  };

  test(`internal links and hash targets resolve (${name})`, () => {
    const failures = pages.flatMap(({ file, route }) =>
      checkInternalLinks({ route, html: readFileSync(file, 'utf8'), base: target.base, files }),
    );
    expect(failures).toEqual([]);
  });

  test(`every request a page makes succeeds (${name})`, async ({ page }) => {
    const bad: string[] = [];
    page.on('response', (r) => {
      if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`);
    });
    page.on('requestfailed', (r) => bad.push(`failed ${r.url()}`));
    for (const { route } of pages) {
      await page.goto(pageUrl(target, route), { waitUntil: 'networkidle' });
    }
    expect(bad).toEqual([]);
  });
}

test('external links answer 2xx', async () => {
  const urls = [...new Set(listPages(targets.default.dir).flatMap(({ file }) => externalLinks(readFileSync(file, 'utf8'))))];
  const results = await Promise.all(urls.map((url) => checkExternalLink(url)));
  expect(results.filter(Boolean)).toEqual([]);
});
