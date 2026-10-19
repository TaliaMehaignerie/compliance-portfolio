// The single source of truth for `site` and `base`. astro.config.ts and the URL helper both read it.
// `site` is a local placeholder until the launch host is known.
export const site = 'http://localhost:4321';

// Set BASE (e.g. BASE=/portfolio/) to build under a subpath; the default is the root.
function normalizeBase(value: string): string {
  const trimmed = value.trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

export const base = normalizeBase(env?.BASE ?? '/');
