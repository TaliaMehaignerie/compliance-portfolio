import { isComplianceProject, type ComplianceProject, type Project, type Stage } from './projects-schema.ts';
import { sortByStage } from './projects-order.ts';

// The two job tracks. Each project in projects.json carries one (`track`), and each track has one page. A Record,
// so adding a track to the schema fails `astro check` until it has a label and a page here.
export type Track = Project['track'];

const trackInfo: Record<Track, { label: string; path: string }> = {
  compliance: { label: 'Compliance', path: '/compliance/' },
  soc: { label: 'SOC Analyst', path: '/soc-analyst/' },
};

// Footer order: the order of the tracks in the header.
export const trackOrder: readonly Track[] = ['compliance', 'soc'];

export const trackLabel = (track: Track): string => trackInfo[track].label;

// The page a track's projects live on, to be passed through url().
export const trackPath = (track: Track): string => trackInfo[track].path;

type Tracked = { track: Track; stage?: Stage | undefined };

// A project's link text. Compliance projects lead with their lifecycle stage; the others have none to show.
export function projectLabel(project: Tracked & { title: string }): string {
  return project.track === 'compliance' && project.stage !== undefined ? `${project.stage}: ${project.title}` : project.title;
}

// The projects of one track, in the order that track shows them: lifecycle order for compliance, never file order;
// the other tracks have no stage, so they keep file order.
export function projectsInTrack<T extends Tracked>(projects: readonly T[], track: Track): T[] {
  return sortByStage(projects.filter((p) => p.track === track));
}

// What the Compliance page and its lifecycle diagram show: the compliance projects, with their stages, in lifecycle order.
export function complianceProjects(projects: readonly Project[]): ComplianceProject[] {
  return sortByStage(projects.filter(isComplianceProject));
}

// Every track that has at least one project, in `trackOrder`, with its projects. An empty track is left out.
export function groupByTrack<T extends Tracked>(projects: readonly T[]): { track: Track; projects: T[] }[] {
  return trackOrder.map((track) => ({ track, projects: projectsInTrack(projects, track) })).filter((group) => group.projects.length > 0);
}
