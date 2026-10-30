import { fileURLToPath } from 'node:url';
import { defineConfig, fontProviders } from 'astro/config';
import { site, base } from './src/config/site.ts';
// Importing the flags also fails the build on an invalid combination (egg without cat).
import { scenery, cat, easterEgg } from './src/config/flags.ts';

// A flourish whose flag is off must leave no JS or CSS in the build. Bundlers emit anything they can
// reach, even behind a false condition, so the layout imports each flourish by an alias that points
// at the real component when its flag is on and at an empty one when it is off.
const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const flourishes = {
  'flourish:scenery': file(scenery ? './src/enhancements/scenery/Scenery.astro' : './src/enhancements/Nothing.astro'),
  'flourish:cat': file(cat ? './src/enhancements/cat/Cat.astro' : './src/enhancements/Nothing.astro'),
  'flourish:egg': file(easterEgg ? './src/enhancements/easter-egg/Egg.astro' : './src/enhancements/Nothing.astro'),
};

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
  vite: {
    build: {
      assetsInlineLimit: 0,
      // The cat's controller is the one door other flourishes use (the easter egg's own script imports it),
      // so it is its own chunk: every importer then shares the one instance the cat registers itself in.
      rollupOptions: {
        // Exports keep their names, so a script that imports the controller (and a test) finds `acquire` and `onPet`.
        output: { minifyInternalExports: false, manualChunks: (id) => (id.replace(/\\/g, '/').endsWith('/src/enhancements/cat/controller.ts') ? 'cat-controller' : undefined) },
      },
    },
    resolve: { alias: flourishes },
  },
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
