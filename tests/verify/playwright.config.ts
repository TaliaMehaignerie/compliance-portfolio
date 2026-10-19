import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { origin, targets } from './lib/targets.ts';

// Run through `npm run verify`, which builds the three outputs first. Each one is served by
// scripts/serve-static.ts; the non-root build only answers under its base.
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  timeout: 120_000,
  reporter: [['json', { outputFile: join(process.cwd(), 'test-results', 'verify-report.json') }]],
  outputDir: join(process.cwd(), 'test-results', 'verify'),
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: Object.values(targets).map((target) => ({
    command: `node scripts/serve-static.ts ${target.dir} ${target.port} ${target.base}`,
    url: `${origin(target)}${target.base}`,
    cwd: process.cwd(),
    timeout: 30_000,
    reuseExistingServer: false,
  })),
});
