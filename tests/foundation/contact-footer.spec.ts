import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { scrollSettled } from './scroll.ts';
import { contact } from '../../src/config/contact.ts';
import { sortByStage } from '../../src/config/projects-order.ts';
import type { Project } from '../../src/config/projects-schema.ts';

const projects: Project[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8'));
const sorted = sortByStage(projects.filter((p) => p.track === 'compliance'));
const socProjects = projects.filter((p) => p.track === 'soc');
const footerSentence = "If you'd like to talk about a role or any of these projects, email is the best way to reach me.";

for (const route of ['/compliance/', '/', '/soc-analyst/']) {
  test.describe(`contact footer on ${route}`, () => {
    test('content: heading, sentence, contact links, project jump links, privacy line', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(route);
      const footer = page.locator('footer#contact');
      await expect(footer).toHaveCount(1);
      await expect(footer).toHaveAttribute('data-section', 'contact');
      await expect(footer.getByRole('heading', { level: 2 })).toHaveText('Contact');
      await expect(footer.locator('p').first()).toHaveText(footerSentence);

      const contactLinks = footer.getByRole('navigation', { name: 'Contact' }).getByRole('link');
      await expect(contactLinks).toHaveCount(3);
      await expect(contactLinks.nth(0)).toHaveText('Email');
      await expect(contactLinks.nth(0)).toHaveAttribute('href', `mailto:${contact.email}`);
      await expect(contactLinks.nth(0)).not.toHaveAttribute('target', /.*/);
      await expect(contactLinks.nth(1)).toHaveAttribute('href', contact.linkedin);
      await expect(contactLinks.nth(1)).toHaveAttribute('target', '_blank');
      await expect(contactLinks.nth(1)).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(contactLinks.nth(1)).toHaveAccessibleName(/LinkedIn.*opens in new tab/);
      await expect(contactLinks.nth(2)).toHaveText('About');
      await expect(contactLinks.nth(2)).toHaveAttribute('href', /^\/$/);

      // Grouped by track, compliance first, then SOC. Each link goes to its own track's page, root-relative to the
      // site base, so it works from any page.
      const nav = footer.getByRole('navigation', { name: 'Projects' });
      await expect(nav.getByRole('group')).toHaveCount(2);
      const compliance = nav.getByRole('group', { name: 'Compliance projects' });
      await expect(compliance).toContainText('Compliance');
      await expect(compliance.getByRole('link')).toHaveCount(3);
      await expect(compliance.getByRole('link')).toHaveText(sorted.map((p) => `${p.stage}: ${p.title}`));
      for (const [i, p] of sorted.entries()) {
        await expect(compliance.getByRole('link').nth(i)).toHaveAttribute('href', new RegExp(`^/compliance/#${p.anchor}$`));
      }
      const soc = nav.getByRole('group', { name: 'SOC Analyst projects' });
      await expect(soc).toContainText('SOC Analyst');
      await expect(soc.getByRole('link')).toHaveCount(socProjects.length);
      await expect(soc.getByRole('link')).toHaveText(socProjects.map((p) => p.title));
      for (const [i, p] of socProjects.entries()) {
        await expect(soc.getByRole('link').nth(i)).toHaveAttribute('href', new RegExp(`^/soc-analyst/#${p.anchor}$`));
      }
      await expect(nav.getByRole('link')).toHaveCount(sorted.length + socProjects.length);

      await expect(footer.locator('.footer__fine')).toHaveText('No tracking, cookies, or forms on this site.');
      await expect(footer.locator('form, input, button:not([data-cat-button])')).toHaveCount(0);
    });

    test('raised card: shelf edge, 22px 26px padding, ends the page after the main content', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(route);
      const style = await page.locator('footer#contact').evaluate((el) => {
        const s = getComputedStyle(el);
        const main = document.querySelector('main')!.getBoundingClientRect();
        const f = el.getBoundingClientRect();
        return {
          padding: s.padding,
          top: s.borderTopWidth,
          shadow: s.boxShadow,
          radius: s.borderTopLeftRadius,
          below: f.top - main.bottom,
          insideMain: !!el.closest('main'),
        };
      });
      expect(style.padding).toBe('22px 26px');
      expect(style.top).toBe('1px');
      expect(style.shadow).not.toBe('none');
      expect(style.radius).toBe('14px');
      expect(style.below).toBeGreaterThanOrEqual(64);
      expect(style.insideMain).toBe(false);
    });

    test('phone: tighter padding, links stack, no horizontal scroll', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      const fit = await page.locator('footer#contact').evaluate((el) => ({
        padding: getComputedStyle(el).padding,
        direction: getComputedStyle(el.querySelector('.footer__links')!).flexDirection,
        scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      expect(fit.padding).toBe('18px 16px');
      expect(fit.direction).toBe('column');
      expect(fit.scroll).toBeLessThanOrEqual(0);
    });
  });
}

test('a project jump link moves to its section from the footer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/compliance/');
  const link = page.locator('footer#contact').getByRole('link', { name: /^Manage:/ });
  await link.scrollIntoViewIfNeeded();
  await scrollSettled(page);
  await link.click();
  await expect(page).toHaveURL(/\/compliance\/#nist-browser$/);
  await expect(page.locator('#nist-browser h2')).toBeInViewport();
});

test('jump links from About lead to the Compliance sections', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer#contact').getByRole('link', { name: /^Enforce:/ }).click();
  await expect(page).toHaveURL(/\/compliance\/#azure$/);
  await expect(page.locator('#azure h2')).toBeVisible();
});

test.describe('contact footer, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('all content is present', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('footer#contact a')).toHaveCount(3 + projects.length);
    await expect(page.locator('footer#contact')).toContainText('No tracking, cookies, or forms on this site.');
  });
});

// No phone number or postal address anywhere in the built site.
function htmlFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) htmlFiles(full, out);
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

test('no phone number or postal address appears in the built pages', () => {
  const phone = /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/;
  const address =
    /\b\d{1,5}\s+(?:[A-Z][\w.]*\s+){1,3}(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Lane|Ln\.?|Way|Court|Ct\.?)\b|\bP\.?\s?O\.?\s+Box\b/;
  for (const file of htmlFiles(join(process.cwd(), 'dist'))) {
    const text = readFileSync(file, 'utf8')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
    expect(text, file).not.toMatch(phone);
    expect(text, file).not.toMatch(address);
  }
});

// The footer claims "No tracking, cookies, or forms on this site", so check it across the build.
test('the site sets no cookies, has no forms and no script touches cookies or web storage', async ({ page, context }) => {
  for (const route of ['/compliance/', '/']) {
    await page.goto(route, { waitUntil: 'networkidle' });
    await expect(page.locator('form, input, textarea, select')).toHaveCount(0);
  }
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);

  const storageApi = /document\.cookie|localStorage|sessionStorage|indexedDB/;
  const assets = join(process.cwd(), 'dist', '_astro');
  for (const name of readdirSync(assets).filter((n) => n.endsWith('.js'))) {
    expect(readFileSync(join(assets, name), 'utf8'), name).not.toMatch(storageApi);
  }
  // Inline scripts only: visible copy may mention localStorage when it describes another tool.
  for (const file of htmlFiles(join(process.cwd(), 'dist'))) {
    const inline = [...readFileSync(file, 'utf8').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    expect(inline.join(' '), file).not.toMatch(storageApi);
  }
});
