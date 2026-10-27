import { defineConfig } from '@playwright/test';

const port = 4322;

export default defineConfig({
  testDir: 'tests',
  // tests/verify has its own config and runs through `npm run verify`.
  testIgnore: '**/verify/**',
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${port}`,
    url: `http://localhost:${port}/`,
    timeout: 180_000,
    reuseExistingServer: false,
    // A BASE left over from a subpath build, or a VERIFY_FLAGS_OFF left in the shell, must not leak
    // into the test build.
    env: { BASE: '/', VERIFY_FLAGS_OFF: '' },
  },
});
