import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { projectSchema } from '../../src/config/projects-schema.ts';

const seed: Record<string, unknown>[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8'));
const byId = (id: string) => seed.find((p) => p.id === id)!;

// Parses `entry` and returns the dotted paths of every issue (empty when it is valid). An unknown
// key has no path of its own, so it is reported as `(unknown key: name)`.
function issues(entry: unknown): string[] {
  const result = projectSchema.safeParse(entry);
  if (result.success) return [];
  return result.error.issues.flatMap((i) => {
    if (i.code === 'unrecognized_keys') return i.keys.map((k) => `(unknown key: ${k})`);
    return [i.path.join('.') || '(entry)'];
  });
}

const live = byId('nist-browser');
// A complete three-part AI note, for the cases that need one (the NIST browser has no AI note).
const threeParts = { usedFor: 'Drafting the parser tests.', gotWrong: 'It skipped the withdrawn controls.', corrected: 'I added them back and checked each one.' };
const inProgress = byId('azure');
const without = (entry: Record<string, unknown>, key: string) => Object.fromEntries(Object.entries(entry).filter(([k]) => k !== key));

test('the seed holds gap-analysis, nist-browser, azure and nessus-lab in that order, and all parse', () => {
  expect(seed.map((p) => p.id)).toEqual(['gap-analysis', 'nist-browser', 'azure', 'nessus-lab']);
  expect(seed.map((p) => [p.track, p.stage, p.status])).toEqual([
    ['compliance', 'Assess', 'in-progress'],
    ['compliance', 'Manage', 'live'],
    ['compliance', 'Enforce', 'in-progress'],
    ['soc', undefined, 'live'],
  ]);
  for (const entry of seed) expect(issues(entry), String(entry.id)).toEqual([]);
  expect(seed.every((p) => p.anchor === p.id)).toBe(true);
});

test('the Nessus lab is a live card with a public repo, all its copy written, and a setup list instead of a stack line', () => {
  const nessus = byId('nessus-lab');
  expect(nessus.status).toBe('live');
  expect((nessus.evidence as { kind: string; url: string }[]).map((e) => [e.kind, e.url])).toEqual([
    ['repo', 'https://github.com/TaliaMehaignerie/nessus-vulnerability-management-lab'],
  ]);
  const decision = nessus.decision as { point: string; why: string };
  // Its AI note is one summary line, written; nothing on the card is a placeholder any more.
  expect(Object.keys(nessus.aiNote as object)).toEqual(['summary']);
  expect(JSON.stringify(nessus)).not.toContain('[TAL:');
  for (const text of [nessus.description, decision.point, decision.why]) expect(text).not.toContain('TAL:');
  expect(nessus.stack).toBeUndefined();
  expect((nessus.setup as { label: string; value: string }[]).map((s) => s.label)).toEqual(['Hypervisor', 'Scanner OS', 'Scanner', 'Target']);
});

test('the Nessus lab shows its three scans, each total the sum of its severities, and its three fixes', () => {
  const nessus = byId('nessus-lab');
  const rows = (nessus.results as { rows: Record<string, number | string>[] }).rows;
  expect(rows.map((r) => [r.scan, r.critical, r.high, r.medium, r.low, r.info, r.total])).toEqual([
    ['Non-credentialed', 10, 6, 25, 8, 140, 189],
    ['Credentialed', 28, 94, 140, 17, 233, 512],
    ['Verification rescan', 25, 94, 140, 16, 182, 457],
  ]);
  const fixes = (nessus.remediation as { fixes: { finding: string; plugin: number }[] }).fixes;
  expect(fixes.map((f) => [f.finding, f.plugin])).toEqual([
    ['Bind shell backdoor', 51988],
    ['VNC default password', 61708],
    ['Ghostcat (Tomcat AJP)', 134862],
  ]);
});

test.describe('scan results and remediation', () => {
  const nessus = () => byId('nessus-lab');
  const results = () => nessus().results as { caption?: string; rows: Record<string, number | string>[] };

  test('a total that is not the sum of its severities is rejected', () => {
    const rows = results().rows.map((r, i) => (i === 0 ? { ...r, total: 169 } : r));
    expect(issues({ ...nessus(), results: { ...results(), rows } })).toContain('results.rows.0.total');
  });

  test('a negative or fractional count is rejected', () => {
    const rows = results().rows.map((r, i) => (i === 1 ? { ...r, low: -1 } : i === 2 ? { ...r, info: 1.5 } : r));
    const found = issues({ ...nessus(), results: { ...results(), rows } });
    expect(found).toContain('results.rows.1.low');
    expect(found).toContain('results.rows.2.info');
  });

  test('a fix without its reason, action or verification is rejected', () => {
    const remediation = nessus().remediation as { fixes: Record<string, unknown>[] };
    for (const key of ['why', 'did', 'verified']) {
      const fixes = remediation.fixes.map((f, i) => (i === 0 ? without(f, key) : f));
      expect(issues({ ...nessus(), remediation: { ...remediation, fixes } })).toContain(`remediation.fixes.0.${key}`);
    }
  });

  test('a live project needs a stack line or a setup list, and either one is enough', () => {
    expect(issues(without(nessus(), 'setup'))).toContain('stack');
    expect(issues({ ...without(nessus(), 'setup'), stack: 'Nessus on Ubuntu.' })).toEqual([]);
    expect(issues({ ...nessus(), setup: [] })).toContain('setup');
    expect(issues({ ...nessus(), setup: [{ label: 'Scanner', value: '' }] })).toContain('setup.0.value');
  });

  test('both are optional on a live project and rejected on an in-progress one, which has nothing finished to report', () => {
    expect(issues(without(without(nessus(), 'results'), 'remediation'))).toEqual([]);
    expect(issues({ ...inProgress, results: results() })).toContain('(unknown key: results)');
    expect(issues({ ...inProgress, remediation: nessus().remediation })).toContain('(unknown key: remediation)');
  });
});

test('NIST carries live-tool and repo evidence', () => {
  const evidence = live.evidence as { kind: string; url: string }[];
  expect(evidence.map((e) => e.kind).sort()).toEqual(['live-tool', 'repo']);
});

test.describe('live', () => {
  test('an AI note is optional: the NIST browser has none', () => {
    expect(live.aiNote).toBeUndefined();
    expect(issues(live)).toEqual([]);
    expect(issues({ ...live, aiNote: threeParts })).toEqual([]);
  });

  test('the decision may be its point alone, without a why', () => {
    expect((live.decision as Record<string, unknown>).why).toBeUndefined();
    expect(issues({ ...live, decision: { point: 'A point.', why: 'Its reason.' } })).toEqual([]);
  });

  test('an AI note may be one summary line instead of the three parts, but not a mix and not only some parts', () => {
    expect(issues({ ...live, aiNote: { summary: 'I used AI to draft the parser tests, and I checked each one.' } })).toEqual([]);
    expect(issues({ ...live, aiNote: { ...threeParts, summary: 'Also this.' } })).toContain('aiNote');
    expect(issues({ ...live, aiNote: without(threeParts, 'corrected') })).toContain('aiNote');
    expect(issues({ ...live, aiNote: {} })).toContain('aiNote');
    expect(issues({ ...live, aiNote: { summary: '  ' } })).toContain('aiNote.summary');
  });

  test('with a partial AI note is rejected, naming the empty part', () => {
    expect(issues({ ...live, aiNote: { ...threeParts, corrected: '  ' } })).toContain('aiNote.corrected');
  });

  test('without evidence is rejected, whether missing or empty', () => {
    expect(issues(without(live, 'evidence'))).toContain('evidence');
    expect(issues({ ...live, evidence: [] })).toContain('evidence');
  });

  test('without a description is rejected', () => {
    expect(issues(without(live, 'description'))).toContain('description');
  });

  test('without a decision, or with a partial one, is rejected, naming the field', () => {
    expect(issues(without(live, 'decision'))).toContain('decision');
    expect(issues({ ...live, decision: { ...(live.decision as object), why: ' ' } })).toContain('decision.why');
    expect(issues({ ...live, decision: { ...(live.decision as object), point: '' } })).toContain('decision.point');
    expect(issues({ ...live, decision: { ...(live.decision as object), extra: 'x' } })).toContain('(unknown key: extra)');
  });

  test('without a stack line, or with an empty or multi-line one, is rejected', () => {
    expect(issues(without(live, 'stack'))).toContain('stack');
    expect(issues({ ...live, stack: '  ' })).toContain('stack');
    expect(issues({ ...live, stack: 'one\ntwo' })).toContain('stack');
  });

  test('evidence must be https', () => {
    const evidence = [{ kind: 'repo', label: 'Repo', url: 'http://example.com/x' }];
    expect(issues({ ...live, evidence })).toContain('evidence.0.url');
  });

  test('may carry mockups', () => {
    expect(issues({ ...live, mockups: ['a.png'] })).toEqual([]);
  });
});

test.describe('in-progress', () => {
  test('with an AI note is rejected', () => {
    expect(issues({ ...inProgress, aiNote: threeParts })).toContain('(unknown key: aiNote)');
  });

  test('with a mockup is rejected', () => {
    expect(issues({ ...inProgress, mockups: ['a.png'] })).toContain('(unknown key: mockups)');
  });

  test('with a decision or a stack line is rejected', () => {
    expect(issues({ ...inProgress, decision: live.decision })).toContain('(unknown key: decision)');
    expect(issues({ ...inProgress, stack: 'Astro' })).toContain('(unknown key: stack)');
  });

  test('with evidence or a description (completion claims) is rejected', () => {
    expect(issues({ ...inProgress, evidence: live.evidence })).toContain('(unknown key: evidence)');
    expect(issues({ ...inProgress, description: 'Done.' })).toContain('(unknown key: description)');
  });

  test('without a goal, or without planned deliverables, is rejected', () => {
    expect(issues(without(inProgress, 'goal'))).toContain('goal');
    expect(issues({ ...inProgress, goal: 'one\ntwo' })).toContain('goal');
    expect(issues(without(inProgress, 'planned'))).toContain('planned');
    expect(issues({ ...inProgress, planned: [] })).toContain('planned');
  });
});

test.describe('every entry', () => {
  test('an anchor that differs from the id is rejected', () => {
    expect(issues({ ...inProgress, anchor: 'other' })).toContain('anchor');
  });

  test('a compliance project needs a stage, and any other track must not have one', () => {
    expect(issues(without(inProgress, 'stage'))).toContain('stage');
    expect(issues(without(live, 'stage'))).toContain('stage');
    expect(issues({ ...live, track: 'soc' })).toContain('stage');
    expect(issues({ ...inProgress, track: 'soc' })).toContain('stage');
    expect(issues(without({ ...live, track: 'soc' }, 'stage'))).toEqual([]);
    expect(issues(without({ ...inProgress, track: 'soc' }, 'stage'))).toEqual([]);
  });

  test('a missing track is rejected, for a live and an in-progress project', () => {
    expect(issues(without(inProgress, 'track'))).toContain('track');
    expect(issues(without(live, 'track'))).toContain('track');
  });

  test('an unknown or misspelled track is rejected', () => {
    expect(issues({ ...inProgress, track: 'grc' })).toContain('track');
    expect(issues({ ...live, track: 'Compliance' })).toContain('track');
    expect(issues({ ...live, track: '' })).toContain('track');
  });

  test('both tracks parse', () => {
    expect(issues(without({ ...inProgress, track: 'soc' }, 'stage'))).toEqual([]);
    expect(issues({ ...live, track: 'compliance' })).toEqual([]);
  });

  test('an unknown stage or status is rejected', () => {
    expect(issues({ ...inProgress, stage: 'Plan' })).toContain('stage');
    expect(issues({ ...inProgress, status: 'done' })).not.toEqual([]);
  });
});

test('flipping azure to live with the live fields parses with no code change', () => {
  const flipped = {
    id: 'azure',
    anchor: 'azure',
    track: 'compliance',
    stage: 'Enforce',
    title: inProgress.title,
    status: 'live',
    description: 'Controls enforced as Deny-mode guardrails.',
    decision: live.decision,
    stack: 'Bicep, GitHub Actions, Azure Policy.',
    evidence: live.evidence,
    aiNote: live.aiNote,
  };
  expect(issues(flipped)).toEqual([]);
});
