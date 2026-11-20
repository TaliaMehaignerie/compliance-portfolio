import type { Stage } from './projects-schema.ts';

// The Compliance page shows projects in lifecycle order, never in collection or file order. A Record, so
// adding a stage to the schema fails `astro check` until it is ranked here.
const rank: Record<Stage, number> = { Assess: 0, Manage: 1, Enforce: 2 };

// A project with no stage (any track but compliance) goes after the staged ones, in file order.
const rankOf = (stage: Stage | undefined): number => (stage === undefined ? Number.MAX_SAFE_INTEGER : rank[stage]);

export function sortByStage<T extends { stage?: Stage | undefined }>(projects: readonly T[]): T[] {
  return [...projects].sort((a, b) => rankOf(a.stage) - rankOf(b.stage));
}
