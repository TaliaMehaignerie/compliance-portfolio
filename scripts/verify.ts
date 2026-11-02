// `npm run verify`: builds three variants of the site, serves them, runs the Playwright checks in
// tests/verify/, scans for secrets, and prints a per-step summary. Exits non-zero on any failure.
// Run with Node's built-in TypeScript: node scripts/verify.ts
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { runGitleaks } from '../tests/verify/lib/gitleaks.ts';
import { checklistPath, launchProblems, launchRequested } from '../tests/verify/lib/launch.ts';
import { collectOutcomes, reportErrors, stripAnsi, type PlaywrightSuite } from '../tests/verify/lib/report.ts';
import { targets } from '../tests/verify/lib/targets.ts';

const root = process.cwd();

// `--launch` adds the launch checks (below); any other option is refused before anything is built.
let launch = false;
try {
  launch = launchRequested(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exit(2);
}
const reportFile = join(root, 'test-results', 'verify-report.json');
const screenshotsDir = join(root, 'verify-screenshots');

type Step = { name: string; status: 'pass' | 'fail' | 'skipped'; details: string[] };
const steps: Step[] = [];

const tail = (text: string, lines = 25) => stripAnsi(text).trim().split('\n').slice(-lines);

function record(name: string, failures: string[]): Step {
  const step: Step = { name, status: failures.length ? 'fail' : 'pass', details: failures };
  steps.push(step);
  console.log(`${step.status === 'pass' ? 'ok  ' : 'FAIL'} ${name}`);
  return step;
}

function skip(name: string, why: string) {
  steps.push({ name, status: 'skipped', details: [why] });
  console.log(`skip ${name} (${why})`);
}

// --- builds ---------------------------------------------------------------------------------
const astroBin = join(root, 'node_modules', 'astro', 'bin', 'astro.mjs');
const builds = [
  { name: 'Build: default', target: targets.default, env: {} },
  { name: 'Build: all flags off', target: targets.flagsOff, env: { VERIFY_FLAGS_OFF: '1' } },
  { name: `Build: non-root base ${targets.nonRoot.base}`, target: targets.nonRoot, env: { BASE: targets.nonRoot.base } },
];

let buildsOk = true;
for (const { name, target, env } of builds) {
  rmSync(join(root, target.dir), { recursive: true, force: true });
  // Clear inherited values first so a stray BASE or VERIFY_FLAGS_OFF cannot leak into a build.
  const run = spawnSync(process.execPath, [astroBin, 'build'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, BASE: '/', VERIFY_FLAGS_OFF: '', OUT_DIR: target.dir, ...env },
  });
  const failed = run.status !== 0;
  if (failed) buildsOk = false;
  record(name, failed ? [`astro build exited with ${run.status}`, ...tail((run.stdout ?? '') + (run.stderr ?? ''))] : []);
}

// --- secrets --------------------------------------------------------------------------------
const scanFolders = ['src', 'public', 'scripts', 'tests', ...Object.values(targets).map((t) => t.dir)];
record('Secrets: gitleaks', runGitleaks(root, scanFolders));

// --- launch run -----------------------------------------------------------------------------
// `npm run verify -- --launch` adds what must be gone before the site goes public: placeholder copy, the
// placeholder About photo, an empty sound file and a blank launch checklist. A plain run skips them.
if (!launch) {
  skip('Launch: placeholders, photo, sound and checklist', 'not a launch run: use `npm run verify -- --launch`');
} else if (!buildsOk) {
  skip('Launch: placeholders, photo, sound and checklist', 'a build failed');
} else {
  const found = launchProblems({ dist: join(root, targets.default.dir), checklist: checklistPath(root) });
  record('Launch: placeholder copy, photo and sound', found.content);
  record('Launch: checklist filled in', found.checklist);
}

// --- Playwright checks ----------------------------------------------------------------------
if (!buildsOk) {
  skip('Checks: tests/verify', 'a build failed');
} else {
  rmSync(screenshotsDir, { recursive: true, force: true });
  mkdirSync(screenshotsDir, { recursive: true });
  rmSync(reportFile, { force: true });
  console.log('Running Playwright checks (this takes a minute)...');
  const playwrightCli = join(root, 'node_modules', '@playwright', 'test', 'cli.js');
  const run = spawnSync(process.execPath, [playwrightCli, 'test', '-c', 'tests/verify/playwright.config.ts'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, BASE: '/', VERIFY_FLAGS_OFF: '', OUT_DIR: '' },
  });

  let report: PlaywrightSuite | undefined;
  try {
    report = JSON.parse(readFileSync(reportFile, 'utf8')) as PlaywrightSuite;
  } catch {
    // handled below: a missing or unreadable report is itself a failure
  }

  if (!report) {
    record('Checks: tests/verify', ['Playwright did not produce a readable report', ...tail((run.stdout ?? '') + (run.stderr ?? ''))]);
  } else {
    const results = collectOutcomes(report);
    const loadErrors = reportErrors(report);
    if (loadErrors.length) record('Checks: Playwright errors', loadErrors);
    const files = [...new Set(results.map((r) => r.file))].sort();
    for (const file of files) {
      const own = results.filter((r) => r.file === file);
      const failures = own.filter((r) => r.failure);
      record(
        `Checks: ${file} (${own.length - failures.length}/${own.length} passed)`,
        failures.flatMap((r) => [`${r.title}`, ...r.failure!.split('\n').slice(0, 30).map((l) => `  ${l}`)]),
      );
    }
    if (results.length === 0) record('Checks: tests/verify', ['Playwright ran no tests']);
    else if (run.status !== 0 && !results.some((r) => r.failure) && !loadErrors.length) {
      record('Checks: tests/verify', ['Playwright exited non-zero without a failing test', ...tail((run.stdout ?? '') + (run.stderr ?? ''))]);
    }
  }
}

// --- summary --------------------------------------------------------------------------------
console.log('\n=== verify summary ===');
for (const step of steps) {
  console.log(`${step.status === 'pass' ? 'PASS' : step.status === 'fail' ? 'FAIL' : 'SKIP'}  ${step.name}`);
  if (step.status !== 'pass') for (const line of step.details) console.log(`        ${line}`);
}
const failed = steps.filter((s) => s.status === 'fail').length;
if (failed) {
  console.log(`\nverify failed: ${failed} of ${steps.length} steps.`);
  process.exit(1);
}
console.log(`\nverify passed: ${steps.length} steps. Screenshots for review: verify-screenshots/`);
