import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { cat, easterEgg, scenery } from '../../src/config/flags.ts';
import { demoBeatIds } from '../../src/config/demo-beats.ts';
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
      // Skip page text that an open toggletip covers, even in part: the reader sees the popover there, whose own text
      // is sampled, and the pixels under the line would mix the popover with the page.
      if (!el.closest(':popover-open')) {
        const xs = [x + 1, (x + right) / 2, right - 1];
        const ys = [y + 1, (y + bottom) / 2, bottom - 1];
        const covered = xs.some((px) => ys.some((py) => document.elementFromPoint(px, py)?.closest(':popover-open')));
        if (covered) continue;
      }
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
      // `only` narrows what is sampled to what the reader can see (the egg's window hides the page text outside
      // its opening behind the frame and the wall, so that text is not read there).
      async function sampleViewport(where: string, only?: (sample: { text: string; rect: { x: number; y: number; width: number; height: number } }) => { x: number; y: number; width: number; height: number } | null) {
        const collected = await page.evaluate(collectSamples);
        const { unreadable } = collected;
        const samples = only
          ? collected.samples.flatMap((s) => {
              const rect = only(s);
              return rect ? [{ ...s, rect }] : [];
            })
          : collected.samples;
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

      // Where the scenery is showing, the five samples must span its three states (night, middle, dawn),
      // or a pass would say nothing about the scene. Scrolling is instant: full motion makes it smooth.
      // It is expected wherever the flag is on and the width allows it, and then it must arrive: waiting
      // here means a scene that never appears fails this check instead of quietly skipping it.
      const sceneryShown = scenery && viewport.width === 1280;
      if (sceneryShown) await page.locator('html[data-scenery-ready]').waitFor({ timeout: 10_000 });
      const states: { w1: number; w2: number }[] = [];
      const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const y = Math.round(Math.max(0, maxScroll) * fraction);
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        if (sceneryShown) {
          states.push(
            await page.evaluate(() => {
              const style = (document.querySelector('[data-scenery-root]') as HTMLElement).style;
              return { w1: Number(style.getPropertyValue('--scenery-w1')), w2: Number(style.getPropertyValue('--scenery-w2')) };
            }),
          );
        }
        await sampleViewport(`/${route} at ${viewport.width}px, scrolled to ${y}px`);
      }
      if (sceneryShown) {
        const label = `/${route} at ${viewport.width}px`;
        // Scroll positions are whole pixels, so a weight can sit a hair off 0 or 1: compare with a margin.
        const near = (value: number, target: number) => Math.abs(value - target) <= 0.01;
        const at = (i: number, w1: number, w2: number) => near(states[i]!.w1, w1) && near(states[i]!.w2, w2);
        expect(at(0, 0, 0), `${label}: night sample ${JSON.stringify(states[0])}`).toBe(true);
        expect(at(2, 1, 0), `${label}: middle sample ${JSON.stringify(states[2])}`).toBe(true);
        expect(at(4, 1, 1), `${label}: dawn sample ${JSON.stringify(states[4])}`).toBe(true);
      }

      // The demo's own text (bar, caption, tracker) is only in the built stage, so sample it on its first beat
      // and on the Hard block beat (stepped to by its id).
      if (route === 'compliance/') {
        await page.locator('[data-demo-root][data-demo-ready]').waitFor({ timeout: 10_000 });
        await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await sampleViewport(`/${route} at ${viewport.width}px, demo on its first beat`);
        for (let i = 0; i < demoBeatIds.indexOf('hard-block'); i++) await page.locator('[data-demo-next]').click();
        await expect(page.locator('[data-demo-stage] ol.demo__tracker [aria-current="step"]')).toContainText('Hard block');
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await sampleViewport(`/${route} at ${viewport.width}px, demo on the Hard block beat`);
      }

      // About with the egg's window open: the page text shows through the opening over the scene, and the Close
      // window button sits on the wall. Five pets open it; it is sampled once it has settled.
      if (route === '' && easterEgg && cat) {
        for (let i = 0; i < 5; i++) await page.locator('[data-cat-button]').first().click({ force: true });
        await page.locator('html[data-egg="open"]').waitFor({ timeout: 10_000 });
        await page.locator('[data-egg-window][data-egg-shown]').waitFor({ timeout: 10_000 });
        await page.waitForTimeout(1000);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const opening = (await page.locator('[data-egg-opening]').boundingBox())!;
        await sampleViewport(`/${route} at ${viewport.width}px, the egg's window open`, (sample) => {
          // The window's own text (the Close button on the wall, the labels on the sill and floor) is read where it is;
          // the page's text only inside the opening.
          if (['Close window', 'Esc', 'Feed the cat', 'Give water', 'Play'].includes(sample.text)) return sample.rect;
          const x = Math.max(sample.rect.x, opening.x);
          const y = Math.max(sample.rect.y, opening.y);
          const right = Math.min(sample.rect.x + sample.rect.width, opening.x + opening.width);
          const bottom = Math.min(sample.rect.y + sample.rect.height, opening.y + opening.height);
          return right - x >= 2 && bottom - y >= 4 ? { x, y, width: right - x, height: bottom - y } : null;
        });
        await page.keyboard.press('Escape');
        await page.locator('html[data-egg]').waitFor({ state: 'detached', timeout: 10_000 });
        // The window fades out for a moment after that; its fading labels are not for the next sample to read.
        await page.locator('[data-egg-window]').waitFor({ state: 'hidden', timeout: 10_000 });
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
