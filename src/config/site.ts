// The single source of truth for `site` and `base`. astro.config.ts and the URL helper both read it.
// `site` is the address the site is deployed to.
export const site = 'https://talia.e3jm.com';

// Set BASE (e.g. BASE=/portfolio/) to build under a subpath; the default is the root.
function normalizeBase(value: string): string {
  const trimmed = value.trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

export const base = normalizeBase(env?.BASE ?? '/');
