import type { Flags } from '../../../src/config/flags.ts';

// A flag that is off must leave none of its hook attributes anywhere in the build.
const hooks: Record<keyof Flags, RegExp> = {
  scenery: /data-scenery-[\w-]*/g,
  cat: /data-cat-[\w-]*/g,
  easterEgg: /data-egg[\w-]*/g,
};

// Markup that is not a data attribute but belongs to one flourish, such as the id of the cat's grain filter.
// The design token `--color-cat-grain` stays in tokens.css whatever the flag says, so a name that is part
// of a longer one (`--color-cat-grain`) does not count.
const markers: Partial<Record<keyof Flags, RegExp>> = {
  cat: /(?<![\w-])cat-grain(?![\w-])/g,
};

export function findResidue(files: { path: string; text: string }[], flags: Flags): string[] {
  const failures: string[] = [];
  for (const [flag, pattern] of Object.entries(hooks) as [keyof Flags, RegExp][]) {
    if (flags[flag]) continue;
    for (const { path, text } of files) {
      for (const hook of new Set(text.match(pattern) ?? [])) {
        failures.push(`${path}: flag "${flag}" is off but the build contains \`${hook}\``);
      }
      const markerPattern = markers[flag];
      if (!markerPattern) continue;
      for (const marker of new Set(text.match(markerPattern) ?? [])) {
        failures.push(`${path}: flag "${flag}" is off but the build contains \`${marker}\``);
      }
    }
  }
  return failures;
}
