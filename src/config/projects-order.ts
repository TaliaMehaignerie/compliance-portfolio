import type { Project } from './projects-schema.ts';

// The Compliance page shows projects in lifecycle order, never in collection or file order. A Record, so
// adding a stage to the schema fails `astro check` until it is ranked here.
const rank: Record<Project['stage'], number> = { Assess: 0, Manage: 1, Enforce: 2 };

export function sortByStage<T extends { stage: Project['stage'] }>(projects: readonly T[]): T[] {
  return [...projects].sort((a, b) => rank[a.stage] - rank[b.stage]);
}
