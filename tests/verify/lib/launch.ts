// The extra checks of a launch run (`npm run verify -- --launch`): things that are fine in the private
// build and must be gone before the site goes public. The checks are pure functions over text, names and
// sizes, so each has a unit test; `launchProblems` reads the build and the checklist and runs them, and
// scripts/verify.ts only records what it returns.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { readTextFiles, toPosix, walk } from './files.ts';
import { audioFile } from './flag-files.ts';

// The one option verify takes. A mistyped option must not turn a launch run into a plain one that goes green.
export function launchRequested(args: string[]): boolean {
  const unknown = args.filter((arg) => arg !== '--launch');
  if (unknown.length) throw new Error(`Unknown argument ${unknown.map((arg) => `"${arg}"`).join(', ')}: the only option is --launch`);
  return args.includes('--launch');
}

// Copy Tal has not written yet is a bracketed `[TAL: …]` placeholder (any case, any spacing).
const placeholder = /\[\s*TAL\s*:[^\]]*\]/gi;
const excerptLength = 60;

// Pass built pages (path and text). Reports each placeholder, with how it starts.
export function placeholderProblems(pages: { path: string; text: string }[]): string[] {
  const problems: string[] = [];
  for (const { path, text } of pages) {
    for (const match of text.matchAll(placeholder)) {
      const flat = match[0].replace(/\s+/g, ' ');
      const excerpt = flat.length > excerptLength ? `${flat.slice(0, excerptLength)}…` : flat;
      problems.push(`${path}: placeholder text ${excerpt}: write it, or take it out`);
    }
  }
  return problems;
}

const imageFile = /\.(png|jpe?g|webp|avif|gif|svg)$/i;

// Pass paths relative to the build folder. The About photo is a stand-in until Tal adds one: its file is
// named for that, and the name goes when the image is replaced.
export function placeholderFileProblems(files: string[]): string[] {
  return files
    .filter((file) => imageFile.test(file) && /placeholder/i.test(file.split('/').pop() ?? file))
    .map((file) => `${file}: still a placeholder image: replace it with the real one`);
}

// An audio file with nothing in it plays nothing. (With the cat off there is no audio file at all.)
export function emptyAudioProblems(files: { path: string; size: number }[]): string[] {
  return files.filter((file) => audioFile.test(file.path) && file.size === 0).map((file) => `${file.path}: the sound file is empty: put the real clip in its place`);
}

// The launch-bar items every pass records, in the order the checklist lists them. A row is found by the
// words its first cell starts with (once bold, code and emphasis marks are taken off).
export const checklistItems: { name: string; row: RegExp }[] = [
  { name: 'projects confirmed complete or nearly complete', row: /^projects confirmed/i },
  { name: 'NIST repo ready', row: /^nist repo ready/i },
  { name: 'verify passes', row: /^verify passes/i },
  { name: 'text contrast', row: /^text contrast/i },
  { name: 'real phones', row: /^real phones/i },
  { name: 'reduced motion', row: /^reduced motion/i },
  { name: 'no dead links', row: /^no dead links/i },
  { name: 'no exposed IDs', row: /^no exposed ids/i },
  { name: 'demo matches the live tool', row: /^demo matches/i },
];

const filler = /^(-+|tbd|todo|\.+|…)$/i;

// A real calendar date written as YYYY-MM-DD.
function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// The checklist is a markdown table: item | how it is checked | date | devices / notes. A row is done when
// its date is a real YYYY-MM-DD and its devices / notes say something. Pass the file's text, or null if it
// is missing.
export function checklistProblems(text: string | null): string[] {
  const file = 'docs/LAUNCH-CHECKLIST.md';
  if (text === null) return [`${file} is missing: it lists each launch-bar item with the date and devices used`];
  const rows = text
    .split(/\r?\n/)
    .filter((line) => line.trim().startsWith('|'))
    .map((line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()));
  const problems: string[] = [];
  for (const { name, row } of checklistItems) {
    const found = rows.filter((cells) => row.test((cells[0] ?? '').replace(/[*_`]/g, '').trim()));
    if (found.length === 0) {
      problems.push(`${file}: no row for "${name}": add it to the table`);
      continue;
    }
    if (found.length > 1) {
      problems.push(`${file}: more than one row for "${name}": keep one`);
      continue;
    }
    const [, , date = '', notes = ''] = found[0]!;
    if (!isDate(date)) problems.push(`${file}: "${name}" has no date: write the day it was checked as YYYY-MM-DD`);
    if (!notes || filler.test(notes)) problems.push(`${file}: "${name}" has no devices or notes: write the phone or tool used`);
  }
  return problems;
}

// Reads the default build and the checklist and runs every check. `content` is the build's placeholder text,
// placeholder photo and sound; `checklist` is the launch record. A build with no page cannot be checked.
export function launchProblems({ dist, checklist }: { dist: string; checklist: string }): { content: string[]; checklist: string[] } {
  const built = walk(dist);
  const pages = readTextFiles(dist).filter((file) => file.path.endsWith('.html'));
  const content = pages.length === 0 ? [`${toPosix(dist)}: the build has no .html page to check`] : placeholderProblems(pages);
  content.push(
    ...placeholderFileProblems(built.map((file) => toPosix(relative(dist, file)))),
    ...emptyAudioProblems(built.map((file) => ({ path: toPosix(relative(dist, file)), size: statSync(file).size }))),
  );
  return { content, checklist: checklistProblems(existsSync(checklist) ? readFileSync(checklist, 'utf8') : null) };
}

// Where the checklist lives, below the repo root.
export const checklistPath = (root: string) => join(root, 'docs', 'LAUNCH-CHECKLIST.md');
