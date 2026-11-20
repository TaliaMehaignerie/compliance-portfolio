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

// What AI was used for, what it got wrong, and what Tal corrected and why (FR12).
const aiNote = z.strictObject({ usedFor: text, gotWrong: text, corrected: text });

// The one decision worth pointing to, and why it was made (FR6).
const decision = z.strictObject({ point: text, why: text });

const live = z.strictObject({
  ...base,
  status: z.literal('live'),
  description: text,
  decision,
  stack: text.refine((s) => !/\n/.test(s), 'must be one line'),
  evidence: z.array(evidence).min(1, 'a live project needs at least one evidence link'),
  aiNote,
  mockups: z.array(text).optional(),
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
  .refine((p) => p.track !== 'compliance' || p.stage !== undefined, { path: ['stage'], message: 'a compliance project needs a lifecycle stage' })
  .refine((p) => p.track === 'compliance' || p.stage === undefined, { path: ['stage'], message: 'only a compliance project has a lifecycle stage' });

export type Project = z.infer<typeof projectSchema>;

// A project the Compliance page shows: its stage is known.
export type ComplianceProject = Project & { track: 'compliance'; stage: Stage };

export function isComplianceProject(project: Project): project is ComplianceProject {
  return project.track === 'compliance' && project.stage !== undefined;
}
