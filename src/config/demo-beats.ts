// The eight demo beats, in order. The capture script, `npm run verify` and (Story 2.2) the
// hand-authored `demo-beats.json` all take their ids from here, so none can drift.
export const demoBeatIds = [
  'overview',
  'odp-decided',
  'value-in-text',
  'hard-block',
  'second-odp-decided',
  'status-advances',
  'evidence-recorded',
  'dashboard-rises',
] as const;

export type DemoBeatId = (typeof demoBeatIds)[number];

// The project whose card carries the demo (Story 2.2).
export const demoProjectId = 'nist-browser';

// Whole-set checks that a per-entry schema cannot make: exactly the eight beats, in order, with
// the hard block named as such. Returns one readable string per problem.
export function validateDemoBeats(beats: readonly { id: string; label: string }[]): string[] {
  const failures: string[] = [];
  if (beats.length !== demoBeatIds.length) failures.push(`expected ${demoBeatIds.length} beats, found ${beats.length}`);
  demoBeatIds.forEach((id, i) => {
    const beat = beats[i];
    if (!beat) return;
    if (beat.id !== id) failures.push(`beat ${i + 1} must be "${id}", found "${beat.id}"`);
  });
  const hardBlock = beats.find((beat) => beat.id === 'hard-block');
  if (hardBlock && hardBlock.label !== 'Hard block') failures.push(`the hard-block label must be "Hard block", found "${hardBlock.label}"`);
  return failures;
}

export type ManifestFrame = {
  beat: DemoBeatId;
  file: string;
  runId: string;
  toolSha: string;
  captured: string; // ISO YYYY-MM-DD
};

// Written only by scripts/capture-demo.ts. Every frame repeats the run id so a hand-swapped frame
// from another run is visible to verify.
export type DemoManifest = {
  runId: string;
  frames: ManifestFrame[];
};

export const frameFileName = (index: number, beat: DemoBeatId): string => `${String(index + 1).padStart(2, '0')}-${beat}.png`;

// Beats whose frame came from a different tool commit than the one deployed now.
export function staleFrames(frames: readonly ManifestFrame[], deployedSha: string): DemoBeatId[] {
  return frames.filter((frame) => frame.toolSha !== deployedSha).map((frame) => frame.beat);
}

const runIdPattern = /^\d{8}T\d{6}Z$/;
const shaPattern = /^[0-9a-f]{40}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

// `folderFiles` lists the file names in `src/assets/demo/` (manifest.json included). Returns one
// readable string per problem; an empty array means the manifest and the folder agree.
export function validateManifest(manifest: unknown, folderFiles: readonly string[]): string[] {
  if (!isRecord(manifest) || typeof manifest.runId !== 'string' || !Array.isArray(manifest.frames)) {
    return ['manifest.json must be an object with a "runId" string and a "frames" array'];
  }
  const failures: string[] = [];
  if (!runIdPattern.test(manifest.runId)) failures.push(`run id "${manifest.runId}" is not a UTC timestamp like 20261022T201530Z`);

  const frames = manifest.frames.filter(isRecord);
  if (frames.length !== manifest.frames.length) failures.push('every entry in "frames" must be an object');
  const listed = new Set<string>();
  const validDate = (date: string) => datePattern.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date);

  demoBeatIds.forEach((beat) => {
    const matches = frames.filter((f) => f.beat === beat);
    if (matches.length === 0) failures.push(`beat "${beat}" has no frame`);
    if (matches.length > 1) failures.push(`beat "${beat}" has ${matches.length} frames`);
  });
  for (const frame of frames) {
    if (!demoBeatIds.includes(frame.beat as DemoBeatId)) failures.push(`frame for unknown beat "${String(frame.beat)}"`);
  }

  const shas = new Set<unknown>();
  for (const frame of frames) {
    const name = String(frame.beat);
    if (frame.runId !== manifest.runId) failures.push(`frame "${name}" is from run "${String(frame.runId)}", not "${manifest.runId}" (mixed runs)`);
    if (typeof frame.file !== 'string' || !frame.file.endsWith('.png')) {
      failures.push(`frame "${name}" needs a .png "file"`);
    } else {
      listed.add(frame.file);
      if (!folderFiles.includes(frame.file)) failures.push(`frame "${name}" points at ${frame.file}, which is not in src/assets/demo/`);
      const expected = frameFileName(demoBeatIds.indexOf(frame.beat as DemoBeatId), frame.beat as DemoBeatId);
      if (demoBeatIds.includes(frame.beat as DemoBeatId) && frame.file !== expected) failures.push(`frame "${name}" points at ${frame.file}, expected ${expected} (swapped or duplicated frame)`);
    }
    if (typeof frame.toolSha !== 'string' || !shaPattern.test(frame.toolSha)) failures.push(`frame "${name}" has no valid 40-character toolSha`);
    shas.add(frame.toolSha);
    if (typeof frame.captured !== 'string' || !validDate(frame.captured)) failures.push(`frame "${name}" capture date must be a real date as YYYY-MM-DD`);
  }
  if (shas.size > 1) failures.push('frames record more than one tool commit SHA (mixed tool versions)');

  for (const file of folderFiles) {
    if (file !== 'manifest.json' && !listed.has(file)) failures.push(`src/assets/demo/${file} is not in the manifest (stale or hand-added frame)`);
  }
  return failures;
}
