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

test('the Nessus lab is a live card with a public repo, and everything Tal has not written is a placeholder', () => {
  const nessus = byId('nessus-lab');
  expect(nessus.status).toBe('live');
  expect((nessus.evidence as { kind: string; url: string }[]).map((e) => [e.kind, e.url])).toEqual([
    ['repo', 'https://github.com/TaliaMehaignerie/nessus-vulnerability-management-lab'],
  ]);
  const placeholder = /^\[TAL: [^\]]+\]$/;
  const decision = nessus.decision as { point: string; why: string };
  const aiNote = nessus.aiNote as { usedFor: string; gotWrong: string; corrected: string };
  for (const text of [nessus.description, decision.point, decision.why, nessus.stack, aiNote.usedFor, aiNote.gotWrong, aiNote.corrected]) {
    expect(text).toMatch(placeholder);
  }
});

test('NIST carries live-tool and repo evidence', () => {
  const evidence = live.evidence as { kind: string; url: string }[];
  expect(evidence.map((e) => e.kind).sort()).toEqual(['live-tool', 'repo']);
});

test.describe('live', () => {
  test('without an AI note is rejected', () => {
    expect(issues(without(live, 'aiNote'))).toContain('aiNote');
  });

  test('with a partial AI note is rejected, naming the empty part', () => {
    expect(issues({ ...live, aiNote: { ...(live.aiNote as object), corrected: '  ' } })).toContain('aiNote.corrected');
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
    expect(issues({ ...inProgress, aiNote: live.aiNote })).toContain('(unknown key: aiNote)');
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
