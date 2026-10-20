import { defineConfig, fontProviders } from 'astro/config';
import { site, base } from './src/config/site.ts';
// Imported for its side effect: an invalid flag combination (egg without cat) fails the build.
import './src/config/flags.ts';

export default defineConfig({
  // verify builds three variants side by side; OUT_DIR keeps them apart.
  outDir: process.env.OUT_DIR || './dist',
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Astro inlines small scripts by default. Enhancement modules must ship as external files so the
  // motion gate stays the only inline script on the page.
  vite: { build: { assetsInlineLimit: 0 } },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Source Sans 3',
      cssVariable: '--font-sans',
      weights: [400, 500, 600],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Source Code Pro',
      cssVariable: '--font-mono',
      weights: [400, 500],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['ui-monospace', 'Cascadia Mono', 'Consolas', 'SF Mono', 'Menlo', 'monospace'],
    },
  ],
});
