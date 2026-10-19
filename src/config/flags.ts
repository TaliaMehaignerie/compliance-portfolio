// Feature flags for the optional flourishes. A flag stays false until its epic lands, so each
// flourish can be built, shipped or dropped in any order. A false flag leaves no JS, CSS or
// `data-scenery-*` / `data-cat-*` / `data-egg*` hook attributes in the build.
export type Flags = { scenery: boolean; cat: boolean; easterEgg: boolean };

const declared: Flags = {
  scenery: false,
  cat: false,
  easterEgg: false,
};

// The easter egg lives in the cat's room, so it cannot ship without the cat (FR24).
export function resolveFlags(input: Flags, forceOff = false): Flags {
  const flags = forceOff ? { scenery: false, cat: false, easterEgg: false } : { ...input };
  if (flags.easterEgg && !flags.cat) {
    throw new Error('Invalid flags: `easterEgg` is true while `cat` is false. The easter egg requires the cat.');
  }
  return flags;
}

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

// `npm run verify` sets VERIFY_FLAGS_OFF=1 for its all-flags-off build.
const resolved = resolveFlags(declared, env?.VERIFY_FLAGS_OFF === '1');

export const scenery = resolved.scenery;
export const cat = resolved.cat;
export const easterEgg = resolved.easterEgg;
