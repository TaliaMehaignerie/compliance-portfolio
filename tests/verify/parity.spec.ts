import { test, expect, type Browser } from '@playwright/test';
import { listPages } from './lib/files.ts';
import { textDifferences } from './lib/text-diff.ts';
import { pageUrl, targets } from './lib/targets.ts';

const pages = listPages(targets.default.dir);
const widths = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];

async function visibleText(browser: Browser, url: string, viewport: { width: number; height: number }, javaScriptEnabled: boolean) {
  const context = await browser.newContext({ viewport, javaScriptEnabled });
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    // The demo shows one beat at a time with JS on and all eight with it off; it has its own check below.
    return await page.evaluate(() => {
      document.querySelectorAll<HTMLElement>('[data-demo-root]').forEach((el) => (el.style.display = 'none'));
      return document.body.innerText;
    });
  } finally {
    await context.close();
  }
}

for (const { route } of pages) {
  for (const viewport of widths) {
    const label = `/${route} at ${viewport.width}px`;

    test(`visible text is the same with JS on and off: ${label}`, async ({ browser }) => {
      const url = pageUrl(targets.default, route);
      const on = await visibleText(browser, url, viewport, true);
      const off = await visibleText(browser, url, viewport, false);
      expect(textDifferences(label, 'JS on', on, 'JS off', off)).toEqual([]);
    });
  }

  test(`visible text is the same in the default and all-flags-off builds: /${route}`, async ({ browser }) => {
    const viewport = widths[0]!;
    const flagsOffRoutes = listPages(targets.flagsOff.dir).map((p) => p.route);
    expect(flagsOffRoutes, 'pages in the all-flags-off build').toContain(route);
    const normal = await visibleText(browser, pageUrl(targets.default, route), viewport, true);
    const flagsOff = await visibleText(browser, pageUrl(targets.flagsOff, route), viewport, true);
    expect(textDifferences(`/${route}`, 'default build', normal, 'all-flags-off build', flagsOff)).toEqual([]);
  });
}

// The built demo shows one beat at a time, so its words are compared beat by beat with the static sequence a reader
// without JS gets: the same eight labels and captions, in the same order.
for (const viewport of widths) {
  test(`the stepping demo shows the same labels and captions as the static sequence: ${viewport.width}px`, async ({ browser }) => {
    const url = pageUrl(targets.default, 'compliance/');
    const off = await browser.newContext({ viewport, javaScriptEnabled: false });
    const offPage = await off.newPage();
    await offPage.goto(url, { waitUntil: 'networkidle' });
    const staticBeats = await offPage.locator('[data-demo-beat]').evaluateAll((els) =>
      els.map((el) => ({ label: el.querySelector('[data-demo-label]')!.textContent!.trim(), caption: el.querySelector('[data-demo-caption]')!.textContent!.trim() })),
    );
    await off.close();
    const on = await browser.newContext({ viewport });
    const page = await on.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '', { timeout: 10_000 });
    const shown: { label: string; caption: string }[] = [];
    for (let i = 0; i < staticBeats.length; i++) {
      if (i > 0) await page.locator('[data-demo-next]').click();
      shown.push({
        label: ((await page.locator('[data-demo-stage] [aria-current="step"]').textContent()) ?? '').trim(),
        caption: ((await page.locator('.demo__stage-caption').textContent()) ?? '').trim(),
      });
    }
    await on.close();
    expect(shown.map((b) => b.caption)).toEqual(staticBeats.map((b) => b.caption));
    shown.forEach((b, i) => expect(b.label, `beat ${i + 1}`).toContain(staticBeats[i]!.label));
  });
}
