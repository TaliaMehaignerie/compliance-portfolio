import type { Project } from './projects-schema.ts';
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

// A project's link text. Compliance projects lead with their lifecycle stage; the others have none to show.
export function projectLabel(project: Pick<Project, 'track' | 'stage' | 'title'>): string {
  return project.track === 'compliance' ? `${project.stage}: ${project.title}` : project.title;
}

// The projects of one track, in the order that track shows them. Compliance runs in lifecycle order, never in
// file order; the others keep file order.
export function projectsInTrack<T extends Pick<Project, 'track' | 'stage'>>(projects: readonly T[], track: Track): T[] {
  const own = projects.filter((p) => p.track === track);
  return track === 'compliance' ? sortByStage(own) : own;
}

// Every track that has at least one project, in `trackOrder`, with its projects. An empty track is left out.
export function groupByTrack<T extends Pick<Project, 'track' | 'stage'>>(projects: readonly T[]): { track: Track; projects: T[] }[] {
  return trackOrder.map((track) => ({ track, projects: projectsInTrack(projects, track) })).filter((group) => group.projects.length > 0);
}
