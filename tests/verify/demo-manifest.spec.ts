import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { staleFrames, validateManifest, type DemoManifest } from '../../src/config/demo-beats.ts';
import { fetchDeployedSha } from '../../scripts/lib/deployed-sha.ts';

const demoDir = join(process.cwd(), 'src', 'assets', 'demo');
const manifestPath = join(demoDir, 'manifest.json');

function readManifest(): unknown {
  if (!existsSync(manifestPath)) throw new Error('src/assets/demo/manifest.json is missing; run `npm run capture-demo`');
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    throw new Error('src/assets/demo/manifest.json is not valid JSON; run `npm run capture-demo`');
  }
}

test('demo manifest lists a frame for every beat, all from one run and one tool version', () => {
  const manifest = readManifest();
  expect(validateManifest(manifest, readdirSync(demoDir))).toEqual([]);
});

test('demo frames come from the commit the live tool is serving now', async () => {
  const manifest = readManifest() as DemoManifest;
  if (!Array.isArray(manifest?.frames) || manifest.frames.length === 0) throw new Error('manifest.json lists no frames; run `npm run capture-demo`');
  const deployed = await fetchDeployedSha().catch((error: unknown) => {
    throw new Error(`cannot confirm the demo is current: ${error instanceof Error ? error.message : String(error)}`);
  });
  expect(staleFrames(manifest.frames, deployed), `frames captured from another tool commit than the deployed ${deployed.slice(0, 7)}; run \`npm run capture-demo\``).toEqual([]);
});
