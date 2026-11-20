import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { contact } from '../../src/config/contact.ts';
import { site } from '../../src/config/site.ts';
import type { Project } from '../../src/config/projects-schema.ts';

// Story 8.4: the SOC Analyst page at /soc-analyst/, with the Nessus lab as its one project.
const projects: Project[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8'));
const socProjects = projects.filter((p) => p.track === 'soc');
const nessus = socProjects.find((p) => p.id === 'nessus-lab') as Extract<Project, { status: 'live' }>;
const repo = 'https://github.com/TaliaMehaignerie/nessus-vulnerability-management-lab';
const description = "Talia Mehaignerie's defensive-security work: a Nessus vulnerability management lab, from the first scan to the verification rescan.";

test.describe('SOC Analyst page: wide', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/soc-analyst/');
  });

  test('has its own title, description and Open Graph tags with absolute URLs', async ({ page }) => {
    await expect(page).toHaveTitle('SOC Analyst');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'SOC Analyst');
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', new URL('/soc-analyst/', site).href);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new URL('/og.png', site).href);
  });

  test('summary card: eyebrow "SOC Analyst", the name as the one h1, a lede that summarizes the lab, three chips, no links', async ({ page }) => {
    const card = page.locator('[data-section="summary"]');
    await expect(card.locator('.summary__eyebrow')).toHaveText('SOC Analyst');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(card.locator('h1')).toHaveText(contact.name);
    const lede = card.locator('.summary__lede');
    await expect(lede).toContainText('Nessus');
    await expect(lede).toContainText('rescanned');
    // The job-seeking line belongs to no track page.
    await expect(card).not.toContainText(/looking for/i);
    await expect(card.locator('.summary__chips li')).toHaveText(['B.S. Computer Science', 'CompTIA Security+', 'Risk Management Intern']);
    await expect(card.locator('a')).toHaveCount(0);
  });

  test('has exactly one project card, the Nessus lab at #nessus-lab, after the summary and before the footer', async ({ page }) => {
    expect(socProjects.map((p) => p.id)).toEqual(['nessus-lab']);
    await expect(page.locator('main section.project')).toHaveCount(1);
    const section = page.locator('#nessus-lab');
    await expect(section).toHaveAttribute('data-section', 'nessus-lab');
    await expect(section.locator('h2')).toHaveText('Nessus vulnerability management lab');
    const order = await page.evaluate(() => {
      const top = (s: string) => document.querySelector(s)!.getBoundingClientRect().top;
      return [top('[data-section="summary"]'), top('#nessus-lab'), top('footer#contact')];
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test('the lab is a Live card, not a "Not built yet" scope card', async ({ page }) => {
    const section = page.locator('#nessus-lab');
    await expect(section.locator('.badge')).toHaveText('Live');
    await expect(section.locator('.scope')).toHaveCount(0);
    await expect(section).not.toContainText('Not built yet');
    await expect(section).not.toContainText('In progress');
    // No lifecycle stage line: the lifecycle is the compliance track's.
    await expect(section.locator('.project__stage')).toHaveCount(0);
  });

  test('its description, decision, stack line and AI note are [TAL: …] placeholders', async ({ page }) => {
    const section = page.locator('#nessus-lab');
    for (const part of ['.project__description', '.project__decision', '.project__stack']) {
      await expect(section.locator(part)).toContainText('[TAL:');
    }
    await expect(section.locator('.project__description')).toHaveText(nessus.description, { useInnerText: true });
    const details = section.locator('details');
    await expect(details.locator('summary')).toHaveText('How I used AI');
    expect(await details.evaluate((el: HTMLDetailsElement) => el.open)).toBe(false);
    await expect(details.locator('.ai-note__body p')).toHaveCount(3);
    for (const p of await details.locator('.ai-note__body p').all()) await expect(p).toContainText('[TAL:');
  });

  test('one "View repo" link to the public repo, opening in a new tab, and no live-tool button', async ({ page }) => {
    const buttons = page.locator('#nessus-lab .project__buttons a');
    await expect(buttons).toHaveCount(1);
    await expect(buttons.first()).toHaveText(/View repo/);
    await expect(buttons.first()).toHaveAttribute('href', repo);
    await expect(buttons.first()).toHaveAttribute('target', '_blank');
    await expect(buttons.first()).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page.getByRole('link', { name: /Open live tool/ })).toHaveCount(0);
  });

  test("keeps the compliance track's parts off the page: no lifecycle diagram, bridges, demo or egg", async ({ page }) => {
    await expect(page.locator('nav.life')).toHaveCount(0);
    await expect(page.locator('.bridge')).toHaveCount(0);
    await expect(page.locator('[data-demo-root], [data-demo-beat]')).toHaveCount(0);
    await expect(page.locator('[data-egg-root], [data-egg-window]')).toHaveCount(0);
  });

  test('has the Ridgeline scenery', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    await expect(page.locator('[data-scenery-root]')).toHaveCount(1);
  });

  test('the header is the Compliance page\'s: name, then Email, LinkedIn and About (the header links come with Story 8.1)', async ({ page }) => {
    const header = page.locator('header.page-header');
    await expect(header.locator('.page-header__name')).toHaveText(contact.name);
    await expect(header.getByRole('link')).toHaveText([/^Email$/, /^LinkedIn/, /^About$/]);
    await expect(header.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/');
  });

  test('the deep link #nessus-lab opens on the card', async ({ page }) => {
    await page.goto('/soc-analyst/#nessus-lab');
    await expect(page.locator('#nessus-lab h2')).toBeInViewport();
  });

  test('an unknown hash loads the top of the page', async ({ page }) => {
    await page.goto('/soc-analyst/#nope');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('h1')).toBeInViewport();
  });

  test('the footer jump link on another page leads here', async ({ page }) => {
    await page.goto('/');
    await page.locator('footer#contact').getByRole('link', { name: 'Nessus vulnerability management lab' }).click();
    await expect(page).toHaveURL(/\/soc-analyst\/#nessus-lab$/);
    await expect(page.locator('#nessus-lab h2')).toBeInViewport();
  });
});

test.describe('SOC Analyst page: phone', () => {
  test('no horizontal scroll at 390px, and the card and its cat fit', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/soc-analyst/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await expect(page.locator('#nessus-lab .badge')).toBeVisible();
  });
});

test.describe('SOC Analyst page, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('all the content is there', async ({ page }) => {
    await page.goto('/soc-analyst/');
    await expect(page.locator('h1')).toHaveText(contact.name);
    await expect(page.locator('#nessus-lab h2')).toBeVisible();
    await expect(page.locator('#nessus-lab .project__buttons a')).toHaveAttribute('href', repo);
    await expect(page.locator('#nessus-lab details summary')).toHaveText('How I used AI');
  });
});
