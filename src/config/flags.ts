// Feature flags for the optional flourishes. A flag stays false until its epic lands, so each
// flourish can be built, shipped or dropped in any order. A false flag leaves no JS, CSS or
// `data-scenery-*` / `data-cat-*` hook attributes in the build.
export type Flags = { scenery: boolean; cat: boolean };

const declared: Flags = {
  scenery: true,
  cat: true,
};

export function resolveFlags(input: Flags, forceOff = false): Flags {
  return forceOff ? { scenery: false, cat: false } : { ...input };
}

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

// `npm run verify` sets VERIFY_FLAGS_OFF=1 for its all-flags-off build.
const resolved = resolveFlags(declared, env?.VERIFY_FLAGS_OFF === '1');

export const scenery = resolved.scenery;
export const cat = resolved.cat;
