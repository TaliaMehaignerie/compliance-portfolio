import { defineConfig } from 'astro/config';
import { site, base } from './src/config/site.ts';

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
