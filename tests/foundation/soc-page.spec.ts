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

  test('summary card: eyebrow "SOC Analyst", the name as the one h1, a lede that summarizes the lab, no chips, no links', async ({ page }) => {
    const card = page.locator('[data-section="summary"]');
    await expect(card.locator('.summary__eyebrow')).toHaveText('SOC Analyst');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(card.locator('h1')).toHaveText(contact.name);
    const lede = card.locator('.summary__lede');
    await expect(lede).toContainText('Nessus');
    await expect(lede).toContainText('rescanned');
    // The job-seeking line belongs to no track page.
    await expect(card).not.toContainText(/looking for/i);
    await expect(card.locator('li, ul')).toHaveCount(0);
    await expect(card).not.toContainText(/Security\+|B\.S\.|Intern/);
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

  test('the scan results table: three scans by severity, with row and column headers', async ({ page }) => {
    const table = page.locator('#nessus-lab .results__table');
    // No visible caption; the table is still named for screen readers.
    await expect(table.locator('caption')).toHaveText('Scan results by severity');
    await expect(table.locator('caption')).toHaveClass(/visually-hidden/);
    await expect(page.locator('#nessus-lab')).not.toContainText('Nessus Essentials, Basic Network Scan');
    await expect(table.locator('thead th')).toHaveText(['Scan', 'Critical', 'High', 'Medium', 'Low', 'Info', 'Total']);
    await expect(table.locator('thead th').first()).toHaveAttribute('scope', 'col');
    await expect(table.locator('tbody th[scope="row"]')).toHaveText(['Non-credentialed', 'Credentialed', 'Verification rescan']);
    const cells = await table.locator('tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].map((td) => td.textContent!.trim())));
    expect(cells).toEqual([
      ['10', '6', '25', '8', '140', '189'],
      ['28', '94', '140', '17', '233', '512'],
      ['25', '94', '140', '16', '182', '457'],
    ]);
    // It is a table to assistive technology at every width, even where the rows are restyled as blocks.
    await expect(page.getByRole('table')).toHaveCount(1);
    await expect(page.getByRole('rowheader')).toHaveText(['Non-credentialed', 'Credentialed', 'Verification rescan']);
  });

  for (const width of [390, 640]) {
    test(`the scan results fit the card at ${width}px: each scan a block, every count labelled, nothing scrolled out of sight`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const fit = await page.locator('#nessus-lab .results').evaluate((box) => {
        const card = box.closest('.project__card')!.getBoundingClientRect();
        const cells = [...box.querySelectorAll('td')];
        return {
          overflow: box.scrollWidth - box.clientWidth,
          inside: cells.every((td) => {
            const r = td.getBoundingClientRect();
            return r.left >= card.left && r.right <= card.right;
          }),
          labels: cells.slice(0, 6).map((td) => getComputedStyle(td, '::before').content.replace(/"/g, '')),
          columnHeadersShown: box.querySelector('thead')!.getBoundingClientRect().height > 1,
        };
      });
      expect(fit.overflow).toBeLessThanOrEqual(0);
      expect(fit.inside).toBe(true);
      expect(fit.labels).toEqual(['Critical', 'High', 'Medium', 'Low', 'Info', 'Total']);
      expect(fit.columnHeadersShown).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('What I fixed first: the ranking, three fixes each with why, what was done and how it was verified, then Samba', async ({ page }) => {
    const fixes = page.locator('#nessus-lab .fixes');
    await expect(fixes.getByRole('heading', { level: 3 })).toHaveText('What I fixed first');
    await expect(fixes.locator('.fixes__intro')).toHaveText('I ranked the critical and high findings from both scans by 4 metrics:');
    await expect(fixes.locator('.fixes__criteria li')).toHaveText([
      'reachable over the network without credentials',
      'exploitability (are there existing Metasploit modules for these vulnerabilities)',
      'threat data (VPR and EPSS)',
      'business impact',
    ], { useInnerText: true });
    await expect(fixes.locator('.fixes__follow-up')).toHaveText('I fixed the top three (summarized below) and confirmed with a rescan.');
    await expect(fixes.locator('.fix__finding')).toHaveText([
      'Bind shell backdoorNessus plugin 51988',
      'VNC default passwordNessus plugin 61708',
      'Ghostcat (Tomcat AJP)Nessus plugin 134862',
    ]);
    for (const fix of await fixes.locator('.fix').all()) {
      await expect(fix.locator('dt')).toHaveText(['Why it ranked high', 'What I did', 'Verified']);
    }
    await expect(fixes.locator('.fix').nth(2).locator('dd').first()).toContainText('EPSS score of 0.99');
    await expect(fixes.locator('.fixes__note')).toContainText('risk-accepted');
    // VPR and EPSS are toggletips at their first use in the section, and plain text after that.
    await expect(page.locator('#nessus-lab .term__btn')).toHaveText(['VPR', 'EPSS']);
    // The order on the card: description, results, fixes, then the decision.
    const order = await page.locator('#nessus-lab').evaluate((el) =>
      ['.project__description', '.setup', '.results', '.fixes', '.project__decision', '.project__buttons'].map((s) => el.querySelector(s)!.getBoundingClientRect().top),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test('the decision is written: disable rather than patch on end-of-life software', async ({ page }) => {
    await expect(page.locator('#nessus-lab .project__decision')).toContainText('I disabled the vulnerable service instead of patching it');
    await expect(page.locator('#nessus-lab .project__decision')).not.toContainText('TAL:');
  });

  test('the description is written, the tools and lab setup come right after it, and there is no stack line', async ({ page }) => {
    const section = page.locator('#nessus-lab');
    await expect(section.locator('.project__description')).toHaveText(nessus.description, { useInnerText: true });
    await expect(section.locator('.project__description')).toContainText('scan → prioritize → remediate → rescan to verify');
    await expect(section.locator('dl.setup dt')).toHaveText(['Hypervisor', 'Scanner OS', 'Scanner', 'Target']);
    await expect(section.locator('dl.setup dd')).toHaveText([
      'Oracle VirtualBox 7.0.20',
      'Ubuntu 20.04 (4 GB RAM, 1 CPU)',
      'Tenable Nessus Essentials 10.12.6',
      'Metasploitable 2 (Ubuntu 8.04, 2 GB RAM)',
    ]);
    await expect(section.locator('.project__stack')).toHaveCount(0);
  });

  test('its AI note is one written line, behind the closed How I used AI disclosure', async ({ page }) => {
    const section = page.locator('#nessus-lab');
    const details = section.locator('details');
    await expect(details.locator('summary')).toHaveText('How I used AI');
    expect(await details.evaluate((el: HTMLDetailsElement) => el.open)).toBe(false);
    await expect(details.locator('.ai-note__body p')).toHaveCount(1);
    await details.locator('summary').click();
    await expect(details.locator('.ai-note__body p')).toHaveText(nessus.aiNote!.summary!);
    await expect(details.locator('.ai-note__body p')).toContainText('AI did not generate the scan results or the remediations.');
    await expect(page.locator('#nessus-lab')).not.toContainText('TAL:');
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

  test('the deep link #nessus-lab opens on the card', async ({ page }) => {
    await page.goto('/soc-analyst/#nessus-lab');
    await expect(page.locator('#nessus-lab h2')).toBeInViewport();
  });

  test('an unknown hash loads the top of the page', async ({ page }) => {
    await page.goto('/soc-analyst/#nope');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('h1')).toBeInViewport();
  });

  test('About leads here: its second button goes to this page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'SOC Analyst Projects' }).click();
    await expect(page).toHaveURL(/localhost:\d+\/soc-analyst\/$/);
    await expect(page.locator('#nessus-lab h2')).toBeVisible();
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
