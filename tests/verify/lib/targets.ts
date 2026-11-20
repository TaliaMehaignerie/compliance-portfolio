// The three builds verify checks, and where each one is served.
export type Target = { dir: string; port: number; base: string };

export const targets = {
  default: { dir: 'dist', port: 4401, base: '/' },
  flagsOff: { dir: 'dist-flagsoff', port: 4402, base: '/' },
  nonRoot: { dir: 'dist-base', port: 4403, base: '/portfolio/' },
} satisfies Record<string, Target>;

export function origin(target: Target): string {
  return `http://localhost:${target.port}`;
}

// `route` is a page's path below the base, e.g. '' or 'compliance/'.
export function pageUrl(target: Target, route: string): string {
  return `${origin(target)}${target.base}${route}`;
}
