// Replaces a folder with a finished one so a failed or killed run leaves the old one usable.
import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const nextFolderName = (runId: string): string => `.demo-next-${runId}`;
export const prevFolderName = (runId: string): string => `.demo-prev-${runId}`;

// Moves `target` aside, moves `next` into place, and puts `target` back if that second move fails.
// Returns the path of the old folder when it could not be deleted afterwards (a file lock): the
// new folder is already in place by then, so that is a leftover to report, not a failed run.
export function swapFolder(next: string, target: string, prev: string): { leftover?: string } {
  const hadPrevious = existsSync(target);
  if (hadPrevious) renameSync(target, prev);
  try {
    renameSync(next, target);
  } catch (error) {
    if (hadPrevious) renameSync(prev, target);
    throw error;
  }
  try {
    rmSync(prev, { recursive: true, force: true });
  } catch {
    return { leftover: prev };
  }
  return {};
}

// A run killed between the two renames leaves no `target` and the old frames in a .demo-prev-*
// folder; any killed run can leave temp folders. Restores the newest old folder if `target` is
// missing, then clears every leftover. Returns one note per thing it did.
export function recoverInterruptedSwap(parent: string, targetName: string): string[] {
  const notes: string[] = [];
  const target = join(parent, targetName);
  const left = readdirSync(parent).filter((name) => name.startsWith('.demo-next-') || name.startsWith('.demo-prev-'));
  const previous = left.filter((name) => name.startsWith('.demo-prev-')).sort();
  if (!existsSync(target) && previous.length > 0) {
    const newest = previous[previous.length - 1]!;
    renameSync(join(parent, newest), target);
    notes.push(`restored the previous frames from ${newest}, left by an interrupted run`);
  }
  for (const name of left) {
    if (!existsSync(join(parent, name))) continue;
    rmSync(join(parent, name), { recursive: true, force: true });
    notes.push(`removed ${name}, left by an interrupted run`);
  }
  return notes;
}
