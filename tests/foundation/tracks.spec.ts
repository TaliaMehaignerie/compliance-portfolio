import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import type { Project } from '../../src/config/projects-schema.ts';
import { complianceProjects, projectsInTrack } from '../../src/config/tracks.ts';

type Entry = { id: string; track: 'compliance' | 'soc'; stage: 'Assess' | 'Manage' | 'Enforce' };
const entry = (id: string, track: Entry['track'], stage: Entry['stage'] = 'Assess'): Entry => ({ id, track, stage });

const mixed = [entry('nessus', 'soc'), entry('azure', 'compliance', 'Enforce'), entry('gap', 'compliance', 'Assess'), entry('other-soc', 'soc')];

test.describe('projectsInTrack', () => {
  test('keeps only the track, whatever the input order', () => {
    expect(projectsInTrack(mixed, 'compliance').map((p) => p.id)).toEqual(['gap', 'azure']);
    expect(projectsInTrack(mixed, 'soc').map((p) => p.id)).toEqual(['nessus', 'other-soc']);
  });

  test('puts compliance in lifecycle order and leaves the SOC projects in file order', () => {
    const soc = [{ id: 'b', track: 'soc' as const }, { id: 'a', track: 'soc' as const }];
    expect(projectsInTrack(soc, 'soc').map((p) => p.id)).toEqual(['b', 'a']);
  });

  test('is empty for a track with no project, and does not change its input', () => {
    const input = [entry('only', 'compliance')];
    expect(projectsInTrack(input, 'soc')).toEqual([]);
    expect(input).toHaveLength(1);
  });
});

test('the Compliance page gets the compliance projects of the real data, in lifecycle order, and no SOC project', () => {
  const data = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8')) as Project[];
  expect(complianceProjects([...data].reverse()).map((p) => p.id)).toEqual(['gap-analysis', 'nist-browser', 'azure']);
  expect(projectsInTrack(data, 'soc').map((p) => p.id)).toEqual(['nessus-lab']);
});
