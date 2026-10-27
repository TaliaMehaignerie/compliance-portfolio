import type { Flags } from '../../../src/config/flags.ts';

// A flag that is off must leave no file of its own in a build. The text scan in residue.ts finds hook
// attributes; this finds an emitted file nothing references, by its name, and any audio file at all
// (a sound dropped into `public/` is copied whatever the alias does, and the text scan cannot read it).
// Each name pattern needs a boundary around the word, so a content hash that happens to contain "cat"
// is not mistaken for the cat: `cat` or `Cat` at the start of a name or after a separator, followed by a
// separator, the end, or a capital (so `Cat.css`, `cat.js` and `CatPurr.js` match, `category.js` does not).
// Pass paths relative to the build folder, so the name of a parent folder cannot trigger a match.
export const flagFileNames: Record<keyof Flags, RegExp> = {
  scenery: /scenery/i,
  cat: /(^|[\\/._-])[Cc]at([A-Z._-]|$)/,
  easterEgg: /easter-?egg/i,
};

// `.webm` is left out on purpose: it is mostly video, and `.weba` is its audio form.
export const audioFile = /\.(mp3|ogg|oga|opus|wav|m4a|aac|flac|weba|aif|aiff|mid|midi|caf)$/i;

// The cat and the easter egg are the only flourishes with sound, so audio is allowed only while one is on.
export function flagFileProblems(files: string[], flags: Flags): string[] {
  const problems: string[] = [];
  for (const [flag, pattern] of Object.entries(flagFileNames) as [keyof Flags, RegExp][]) {
    if (flags[flag]) continue;
    for (const file of files) if (pattern.test(file)) problems.push(`${file}: flag "${flag}" is off but the build has a file named for it`);
  }
  if (!flags.cat && !flags.easterEgg) {
    for (const file of files) if (audioFile.test(file)) problems.push(`${file}: no flag with sound is on but the build has an audio file`);
  }
  return problems;
}
