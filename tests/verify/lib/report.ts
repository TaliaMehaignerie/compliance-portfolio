// Turns Playwright's JSON report into per-test outcomes for the verify summary.

export type PlaywrightSuite = {
  file?: string;
  suites?: PlaywrightSuite[];
  specs?: { title: string; tests: { results: { status: string; error?: { message?: string } }[] }[] }[];
  errors?: { message?: string }[];
};

export type Outcome = { file: string; title: string; failure?: string };

// eslint-disable-next-line no-control-regex
export const stripAnsi = (text: string): string => text.replace(/\x1b\[[0-9;]*m/g, '');

// Anything other than "passed" fails the gate: a timeout, an interruption, a skip, or a test
// that never ran must not read as a pass.
export function collectOutcomes(suite: PlaywrightSuite, out: Outcome[] = [], file = suite.file ?? ''): Outcome[] {
  for (const spec of suite.specs ?? []) {
    const results = spec.tests.flatMap((t) => t.results);
    const bad = results.find((r) => r.status !== 'passed');
    let failure: string | undefined;
    if (results.length === 0) failure = 'the test did not run';
    else if (bad) failure = stripAnsi(bad.error?.message ?? `status: ${bad.status}`);
    out.push({ file, title: spec.title, failure });
  }
  for (const child of suite.suites ?? []) collectOutcomes(child, out, child.file ?? file);
  return out;
}

// Load-time errors (a spec that failed to import) are reported on the report itself.
export function reportErrors(report: PlaywrightSuite): string[] {
  return (report.errors ?? []).map((e) => stripAnsi(e.message ?? 'unknown Playwright error'));
}
