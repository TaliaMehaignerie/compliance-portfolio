import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { contrastFailures, type TextSample } from './lib/contrast.ts';
import { listPages } from './lib/files.ts';
import { pageUrl, targets } from './lib/targets.ts';

const pages = listPages(targets.default.dir);
const viewports = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];

// Runs in the page: one sample per rendered line of text, with its computed color (and the
// opacity of its ancestors folded into alpha) and its rect in viewport pixels.
function collectSamples() {
  const samples: { text: string; color: number[]; rect: { x: number; y: number; width: number; height: number } }[] = [];
  const unreadable: string[] = [];
  const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    const el = node.parentElement;
    if (!text || !el || skip.has(el.tagName)) continue;
    const style = getComputedStyle(el);
    if (style.visibility !== 'visible' || style.display === 'none') continue;
    const match = style.color.match(/rgba?\(([^)]+)\)/);
    if (!match) {
      unreadable.push(`"${text}" has a color the check cannot read: ${style.color}`);
      continue;
    }
    const parts = match[1]!.split(/[,\s/]+/).filter(Boolean).map(Number);
    let alpha = parts.length > 3 ? parts[3]! : 1;
    for (let e: Element | null = el; e; e = e.parentElement) alpha *= Number(getComputedStyle(e).opacity);
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of Array.from(range.getClientRects())) {
      const x = Math.max(0, r.left);
      const y = Math.max(0, r.top);
      const right = Math.min(window.innerWidth, r.right);
      const bottom = Math.min(window.innerHeight, r.bottom);
      // Skip visually-hidden slivers and anything scrolled out of the viewport.
      if (right - x < 2 || bottom - y < 4) continue;
      samples.push({ text, color: [parts[0]!, parts[1]!, parts[2]!, alpha], rect: { x, y, width: right - x, height: bottom - y } });
    }
  }
  return { samples, unreadable };
}

for (const { route } of pages) {
  for (const viewport of viewports) {
    test(`text contrast is at least 4.5:1: /${route} at ${viewport.width}px`, async ({ browser }) => {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      // Closed disclosures render no text boxes, so open them to sample their body text too.
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));

      // Samples the viewport as it is now and appends any contrast failures.
      const failures: string[] = [];
      async function sampleViewport(where: string) {
        const { samples, unreadable } = await page.evaluate(collectSamples);
        failures.push(...unreadable.map((u) => `${where}: ${u}`));

        // With the text (and its underline, which is not text) hidden, the pixels under each text rect
        // are the true background.
        await page.evaluate(() => {
          const style = document.createElement('style');
          style.id = 'verify-hide-text';
          style.textContent = '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;text-shadow:none!important}';
          document.head.append(style);
        });
        const png = await page.screenshot({ scale: 'css', animations: 'disabled' });
        await page.evaluate(() => document.getElementById('verify-hide-text')?.remove());

        const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const image = { data, width: info.width, height: info.height, channels: info.channels };
        failures.push(...contrastFailures(samples as unknown as TextSample[], image, where));
      }

      const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const y = Math.round(Math.max(0, maxScroll) * fraction);
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await sampleViewport(`/${route} at ${viewport.width}px, scrolled to ${y}px`);
      }

      // The sticky demo's own text (bar, caption, tracker) only exists once the stage is built, so build
      // it and sample inside its track: on the first beat and on the Hard block beat.
      if (route === '' && viewport.width === 1280) {
        await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
        await page.locator('[data-demo-root][data-demo-ready]').waitFor({ timeout: 10_000 });
        for (const fraction of [0.05, 0.4]) {
          await page.evaluate((f) => {
            const root = document.querySelector<HTMLElement>('[data-demo-root]')!;
            const stage = document.querySelector<HTMLElement>('[data-demo-stage]')!;
            const line = parseFloat(getComputedStyle(stage).top);
            const top = root.getBoundingClientRect().top + scrollY - line + f * (root.getBoundingClientRect().height - stage.offsetHeight);
            scrollTo({ top, behavior: 'instant' });
          }, fraction);
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
          await sampleViewport(`/${route} at ${viewport.width}px, demo track at ${fraction}`);
        }
      }

      // Each toggletip, open: its popover and the highlighted term sit over the page.
      const terms = page.locator('.term__btn');
      for (let i = 0; i < (await terms.count()); i++) {
        await terms.nth(i).scrollIntoViewIfNeeded();
        await terms.nth(i).click();
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const name = (await terms.nth(i).textContent()) ?? String(i);
        await sampleViewport(`/${route} at ${viewport.width}px, toggletip "${name}" open`);
        await page.keyboard.press('Escape');
      }
      await context.close();
      expect([...new Set(failures)]).toEqual([]);
    });
  }
}
