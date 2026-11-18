// `npm run capture-demo`: drives the live NIST tool through the eight demo beats (its home page, then seven AC-2(3) steps) in a
// fresh browser context, asserts the tool's state at every beat, scans each page for IDs and
// secrets, and replaces src/assets/demo/ with eight cropped frames plus manifest.json.
// The frames land in a temp folder and are swapped in only after every beat passed, so a failed
// run leaves the previous frames untouched. Run with: node scripts/capture-demo.ts
import { chromium, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { demoBeatIds, frameFileName, validateManifest, type DemoBeatId, type DemoManifest } from '../src/config/demo-beats.ts';
import { checkDashboardRose, checkHardBlock, checkOverview, checkSecondOdpDecided, checkStatusAdvanced, parseCompliantCount } from './lib/beat-checks.ts';
import { assertSameDeployment, fetchDeployedSha, toolUrl } from './lib/deployed-sha.ts';
import { findSensitive } from './lib/sensitive-text.ts';
import { nextFolderName, prevFolderName, recoverInterruptedSwap, swapFolder } from './lib/swap-folder.ts';

type Values = { baseline: string; odps: { value: string; rationale: string }[]; evidenceNote: string };

const root = process.cwd();
const demoDir = join(root, 'src', 'assets', 'demo');
// DEMO_VALUES_FILE exists for the test that proves an aborted run keeps the old frames.
const valuesFile = process.env.DEMO_VALUES_FILE ?? join(root, 'scripts', 'demo-values.json');
let values: Values;

const now = new Date();
const runId = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const captured = now.toISOString().slice(0, 10);
const assetsDir = join(root, 'src', 'assets');
const nextDir = join(assetsDir, nextFolderName(runId));
const prevDir = join(assetsDir, prevFolderName(runId));

const timeout = 20_000;
const maxValueLength = 60; // the tool's text boxes are two lines tall; longer text clipped in the first capture
const pad = 16; // left, right and bottom; the top gets none, so the row above the card never shows

function fail(message: string): never {
  throw new Error(message);
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The values themselves are scanned too: nothing sensitive may be typed into even a discarded session.
function loadValues(): Values {
  const loaded = JSON.parse(readFileSync(valuesFile, 'utf8')) as Values;
  const isText = (text: unknown): text is string => typeof text === 'string' && text.trim() !== '';
  if (!isText(loaded.baseline) || !isText(loaded.evidenceNote) || !Array.isArray(loaded.odps) || loaded.odps.length !== 2 || !loaded.odps.every((o) => isText(o?.value) && isText(o?.rationale))) {
    fail('the demo values need a baseline, an evidence note and two ODPs that each have a value and a rationale');
  }
  for (const text of [...loaded.odps.flatMap((o) => [o.value, o.rationale]), loaded.evidenceNote]) {
    const kinds = findSensitive(text);
    if (kinds.length) fail(`the demo values contain a ${kinds.join(', ')}`);
    if (text.length > maxValueLength) fail(`a demo value is ${text.length} characters; keep each to ${maxValueLength} or fewer so the tool's text boxes do not clip it`);
  }
  return loaded;
}

async function waitSettled(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

// Scans visible text, every input and textarea value, and the attributes a reader can see or hear
// (placeholder, title, alt, aria-label); innerText leaves all of those out.
async function assertNoSensitive(page: Page, beat: string): Promise<void> {
  const text = await page.evaluate(() => {
    const fields = [...document.querySelectorAll('input, textarea')].map((el) => (el as HTMLInputElement).value);
    const labels = [...document.querySelectorAll('[placeholder], [title], [alt], [aria-label]')].flatMap((el) =>
      ['placeholder', 'title', 'alt', 'aria-label'].map((name) => el.getAttribute(name) ?? ''),
    );
    return [document.body.innerText, ...fields, ...labels].join('\n');
  });
  const kinds = findSensitive(text);
  if (kinds.length) fail(`beat "${beat}": the page contains a ${kinds.join(', ')}; nothing was written`);
}

// Crops to the union of the given elements, padded. The viewport is tall enough that the union
// fits without a full-page capture, which would move popovers in the top layer.
async function shoot(page: Page, beat: DemoBeatId, index: number, targets: Locator[]): Promise<string> {
  await waitSettled(page);
  await targets[0]!.scrollIntoViewIfNeeded();
  const topOf = await targets[0]!.boundingBox();
  if (!topOf) fail(`beat "${beat}": the first element to capture is not visible`);
  await page.evaluate((y) => window.scrollBy(0, y), topOf.y - 120);
  await page.waitForTimeout(150);
  const boxes = await Promise.all(targets.map((t) => t.boundingBox()));
  if (boxes.some((b) => !b)) fail(`beat "${beat}": an element to capture is not visible`);
  const left = Math.min(...boxes.map((b) => b!.x));
  const top = Math.min(...boxes.map((b) => b!.y));
  const right = Math.max(...boxes.map((b) => b!.x + b!.width));
  const bottom = Math.max(...boxes.map((b) => b!.y + b!.height));
  const viewport = page.viewportSize()!;
  // A frame that would be cut off by the viewport is a layout change in the tool, not a frame to keep.
  if (top < 0 || bottom > viewport.height || right > viewport.width) fail(`beat "${beat}": the elements to capture do not fit in the ${viewport.width}x${viewport.height} viewport`);
  const x = Math.max(0, left - pad);
  const y = Math.max(0, top);
  const clip = { x, y, width: Math.min(viewport.width, right + pad) - x, height: Math.min(viewport.height, bottom + pad) - y };
  // Scanned last, after the page settled and scrolled, so late-rendered text is covered.
  await assertNoSensitive(page, beat);
  const file = frameFileName(index, beat);
  await page.screenshot({ path: join(nextDir, file), clip, animations: 'disabled' });
  return file;
}

async function decideOdp(page: Page, card: Locator, index: number, submit: boolean): Promise<Locator> {
  const odp = values.odps[index]!;
  await card.locator('.review-card__param').nth(index).getByRole('button').click();
  const popover = page.locator('.odp-popover:visible').first();
  await popover.waitFor({ state: 'visible', timeout });
  await popover.locator('input[data-odp-value-input]').fill(odp.value);
  await popover.locator('textarea').fill(odp.rationale);
  if (submit) {
    await popover.getByRole('button', { name: 'Override' }).click();
    await popover.waitFor({ state: 'hidden', timeout });
  }
  return popover;
}

async function run(context: BrowserContext): Promise<{ frames: DemoManifest['frames'] }> {
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);
  const shaBefore = await fetchDeployedSha();

  const files: string[] = [];
  const pick = async (beat: DemoBeatId, targets: Locator[]) => {
    files.push(await shoot(page, beat, demoBeatIds.indexOf(beat), targets));
  };

  // 1. Overview: the tool's home page in a fresh session (no baseline chosen yet), from its title through the
  // ODP explainer and the four "How it works" steps.
  await page.goto(toolUrl);
  await waitSettled(page);
  const crop = [page.locator('main section.hero'), page.locator('main section.steps')];
  for (const target of crop) {
    const found = await target.count();
    if (found !== 1) fail(`beat "overview": expected one ${target} on the home page, found ${found}; the tool's layout changed`);
  }
  // The text check reads exactly what the frame will show.
  const overview = checkOverview((await Promise.all(crop.map((target) => target.innerText()))).join('\n'));
  if (overview) fail(`beat "overview": ${overview}`);
  await pick('overview', crop);

  // Setup (not a beat): pick the baseline, then read the dashboard count before anything is decided.
  await page.goto(`${toolUrl}review/?return=${encodeURIComponent('/NIST-800-53-browser/controls/ac-2/')}`);
  await waitSettled(page);
  await page.check(`input[value="${values.baseline}"]`);
  await page.click('button[type=submit]');
  await page.waitForURL('**/controls/ac-2/');
  await page.goto(`${toolUrl}dashboard/`);
  await waitSettled(page);
  const before = parseCompliantCount(await page.locator('main').innerText());
  if (before === undefined) fail('could not read the compliant count from the dashboard before the run');

  await page.goto(`${toolUrl}controls/ac-2/`);
  await waitSettled(page);
  await page.locator('#ac-2-3 .enhancement-item__header').click();
  const item = page.locator('#ac-2-3-statement');
  const card = page.locator('#ac-2-3 [data-review-card]');
  const summary = () => card.locator('[data-review-summary]').innerText();
  const status = card.locator('select[data-status-select]');
  const save = card.locator('[data-status-save]');
  await item.waitFor({ state: 'visible' });
  if (!/0 of 2 parameters set/i.test(await summary())) fail(`AC-2(3) did not start with 0 of 2 parameters set (summary: "${await summary()}")`);

  // 2. First ODP decided with rationale: the filled-in form, because the tool does not show the rationale afterward.
  const popover = await decideOdp(page, card, 0, false);
  await pick('odp-decided', [popover, card]);

  // 3. The value fills its slot in the verbatim text.
  await popover.getByRole('button', { name: 'Override' }).click();
  await popover.waitFor({ state: 'hidden', timeout });
  // The value must sit inside the sentence itself, not just in the parameter list above it.
  const first = await item.innerText();
  if (!new RegExp(`Disable accounts within\\s+${escapeRegExp(values.odps[0]!.value)}`).test(first)) fail('beat "value-in-text": the decided value did not fill its slot in the control text');
  await pick('value-in-text', [item]);

  // 4. Hard block: marking compliant with the second parameter undecided is refused.
  await status.selectOption('compliant');
  await card.locator('[data-status-gate]').waitFor({ state: 'visible' });
  const blocked = checkHardBlock({
    gateVisible: await card.locator('[data-status-gate]').isVisible(),
    gateText: await card.locator('[data-status-gate]').innerText(),
    saveDisabled: await save.isDisabled(),
    summary: await summary(),
  });
  if (blocked) fail(`beat "hard-block": ${blocked}`);
  await pick('hard-block', [item]);

  // 5. Second ODP decided (the reader first chooses another status, as the tool's message says).
  await status.selectOption('incomplete');
  await decideOdp(page, card, 1, true);
  const second = checkSecondOdpDecided({ gateVisible: await card.locator('[data-status-gate]').isVisible(), summary: await summary() });
  if (second) fail(`beat "second-odp-decided": ${second}`);
  if (!new RegExp(`inactive for\\s+${escapeRegExp(values.odps[1]!.value)}`).test(await item.innerText())) fail('beat "second-odp-decided": the second value did not fill its slot in the control text');
  await pick('second-odp-decided', [item]);

  // 6. Status advances.
  await status.selectOption('compliant');
  await save.click();
  await card.locator('[data-status-saved]').filter({ hasText: /last updated/i }).waitFor();
  const advanced = checkStatusAdvanced(await summary());
  if (advanced) fail(`beat "status-advances": ${advanced}`);
  await pick('status-advances', [item]);

  // 7. Evidence reference recorded.
  await card.locator('[data-evidence-add]').click();
  await card.locator('[data-evidence-note]').fill(values.evidenceNote);
  await save.click();
  const row = card.locator('[data-evidence-list] [data-evidence-row]').filter({ hasText: /collected/i });
  await row.waitFor();
  if ((await row.locator('[data-evidence-note]').inputValue()) !== values.evidenceNote) fail('beat "evidence-recorded": the saved evidence row does not hold the note that was typed');
  await pick('evidence-recorded', [item]);

  // 8. Dashboard progress rises.
  await page.goto(`${toolUrl}dashboard/`);
  await waitSettled(page);
  const rose = checkDashboardRose(before, await page.locator('main').innerText());
  if (rose) fail(`beat "dashboard-rises": ${rose}`);
  await pick('dashboard-rises', [page.locator('main h1, main h2').first(), page.locator('main').getByText(/Access Control/).first()]);

  const shaAfter = await fetchDeployedSha();
  assertSameDeployment(shaBefore, shaAfter);
  return { frames: demoBeatIds.map((beat, i) => ({ beat, file: files[i]!, runId, toolSha: shaAfter, captured })) };
}

async function main(): Promise<void> {
  for (const note of recoverInterruptedSwap(assetsDir, 'demo')) console.log(`Recovered: ${note}`);
  values = loadValues();
  rmSync(nextDir, { recursive: true, force: true });
  mkdirSync(nextDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    // A fresh context, discarded below: the demo values never reach anything that outlives the run.
    const context = await browser.newContext({ viewport: { width: 1280, height: 1400 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    const { frames } = await run(context);
    await context.close();

    const manifest: DemoManifest = { runId, frames };
    writeFileSync(join(nextDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    const names = [...frames.map((f) => f.file), 'manifest.json'];
    const problems = validateManifest(manifest, names);
    if (problems.length) fail(`the captured manifest is invalid: ${problems.join('; ')}`);

    // Swap the finished folder in; the old one goes back if the swap itself fails.
    const { leftover } = swapFolder(nextDir, demoDir, prevDir);
    if (leftover) console.warn(`The new frames are in place, but ${leftover} could not be deleted (a file lock?). Delete it, or the next run will.`);
    console.log(`Captured ${frames.length} frames from tool ${frames[0]!.toolSha.slice(0, 7)} (run ${runId}) into src/assets/demo/`);
  } finally {
    await browser.close();
    rmSync(nextDir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(`capture-demo failed: ${error instanceof Error ? error.message : String(error)}`);
  console.error('The previous frames and manifest were left untouched.');
  process.exit(1);
});
