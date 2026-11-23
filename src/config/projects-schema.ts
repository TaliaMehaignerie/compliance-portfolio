// The one schema for src/content/projects.json. It is discriminated on `status` so an honesty
// violation fails the build instead of shipping: a Live project must carry its evidence, AI
// note, decision and stack, and an In progress project must not carry anything that implies it
// is finished.
// Kept free of `astro:content` so tests can import it directly.
import { z } from 'astro/zod';

// The compliance lifecycle's stages. Only compliance projects have one.
export const stages = ['Assess', 'Manage', 'Enforce'] as const;
export type Stage = (typeof stages)[number];

const text = z.string().trim().min(1);
const httpsUrl = z.url({ protocol: /^https$/ });

const base = {
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case'),
  // The anchor is the id (FR14); it is kept as its own field so a rename cannot go unnoticed.
  anchor: z.string(),
  // Which job track's page the project belongs to. Required: a missing or unknown track fails the build.
  track: z.enum(['compliance', 'soc']),
  // Required for a compliance project and absent from any other (checked below).
  stage: z.enum(stages).optional(),
  title: text,
};

const evidence = z.strictObject({
  kind: z.enum(['live-tool', 'repo', 'download', 'other']),
  label: text,
  url: httpsUrl,
});

// How AI was used (FR12): either all three parts (what it was used for, what it got wrong, what Tal corrected and why)
// or, where that format does not fit the project, one summary line. Never a mix, and never only some of the parts.
const aiNote = z
  .strictObject({ summary: text.optional(), usedFor: text.optional(), gotWrong: text.optional(), corrected: text.optional() })
  .refine(
    (n) => {
      const parts = [n.usedFor, n.gotWrong, n.corrected].filter((p) => p !== undefined).length;
      return n.summary !== undefined ? parts === 0 : parts === 3;
    },
    { message: 'an AI note is either one summary line or all three parts (usedFor, gotWrong, corrected)' },
  );

// Scan results: one row per scan, counts by severity. Total must be the sum, so a typo cannot ship.
const count = z.number().int().min(0);
const scanRow = z
  .strictObject({ scan: text, critical: count, high: count, medium: count, low: count, info: count, total: count })
  .refine((r) => r.total === r.critical + r.high + r.medium + r.low + r.info, { path: ['total'], message: 'total must be the sum of the severities' });
// The caption is optional: without one the table is still named for screen readers (see ProjectSection).
const results = z.strictObject({ caption: text.optional(), rows: z.array(scanRow).min(1) });

// What was fixed first and why: how the findings were ranked, then each fix with its reason, what was done and how
// it was confirmed, and an optional note (for example, what was risk-accepted).
const fix = z.strictObject({ finding: text, plugin: z.number().int().positive().optional(), why: text, did: text, verified: text });
// `criteria` lists what the ranking weighed, in order; `followUp` closes the lead-in before the fixes.
const remediation = z.strictObject({
  intro: text,
  criteria: z.array(text).min(1).optional(),
  followUp: text.optional(),
  fixes: z.array(fix).min(1),
  note: text.optional(),
});

// A lab's tools and setup, one labelled line each (for example "Hypervisor: Oracle VirtualBox 7.0.20"). A card with
// this list needs no separate stack line.
const setup = z.array(z.strictObject({ label: text, value: text })).min(1);

// The one decision worth pointing to (FR6), and why it was made where that needs saying.
const decision = z.strictObject({ point: text, why: text.optional() });

const live = z.strictObject({
  ...base,
  status: z.literal('live'),
  description: text,
  decision,
  // One of `stack` or `setup` is required (checked below).
  stack: text.refine((s) => !/\n/.test(s), 'must be one line').optional(),
  setup: setup.optional(),
  evidence: z.array(evidence).min(1, 'a live project needs at least one evidence link'),
  // Optional: a project shows one only where AI had a part worth describing.
  aiNote: aiNote.optional(),
  mockups: z.array(text).optional(),
  // Evidence a lab can show on the card itself (the SOC track's Nessus lab). Live only: they report finished work.
  results: results.optional(),
  remediation: remediation.optional(),
});

// Strict: `aiNote`, `mockups`, `description`, `evidence`, `decision` and `stack` are rejected as unknown keys.
const inProgress = z.strictObject({
  ...base,
  status: z.literal('in-progress'),
  goal: text.max(200).refine((s) => !/\n/.test(s), 'must be one line'),
  planned: z.array(text).min(1, 'list at least one planned deliverable'),
});

export const projectSchema = z
  .discriminatedUnion('status', [live, inProgress])
  .refine((p) => p.anchor === p.id, { path: ['anchor'], message: 'anchor must equal id' })
  .refine((p) => p.status !== 'live' || p.stack !== undefined || p.setup !== undefined, { path: ['stack'], message: 'a live project needs a stack line or a setup list' })
  .refine((p) => p.track !== 'compliance' || p.stage !== undefined, { path: ['stage'], message: 'a compliance project needs a lifecycle stage' })
  .refine((p) => p.track === 'compliance' || p.stage === undefined, { path: ['stage'], message: 'only a compliance project has a lifecycle stage' });

export type Project = z.infer<typeof projectSchema>;

// A project the Compliance page shows: its stage is known.
export type ComplianceProject = Project & { track: 'compliance'; stage: Stage };

export function isComplianceProject(project: Project): project is ComplianceProject {
  return project.track === 'compliance' && project.stage !== undefined;
}
