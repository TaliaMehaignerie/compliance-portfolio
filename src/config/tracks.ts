import { isComplianceProject, type ComplianceProject, type Project, type Stage } from './projects-schema.ts';
import { sortByStage } from './projects-order.ts';

// The two job tracks. Each project in projects.json carries one (`track`), and each track has one page.
export type Track = Project['track'];

type Tracked = { track: Track; stage?: Stage | undefined };

// The projects of one track, in the order that track shows them: lifecycle order for compliance, never file order;
// the other tracks have no stage, so they keep file order.
export function projectsInTrack<T extends Tracked>(projects: readonly T[], track: Track): T[] {
  return sortByStage(projects.filter((p) => p.track === track));
}

// What the Compliance page and its lifecycle diagram show: the compliance projects, with their stages, in lifecycle order.
export function complianceProjects(projects: readonly Project[]): ComplianceProject[] {
  return sortByStage(projects.filter(isComplianceProject));
}
