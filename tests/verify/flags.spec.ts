import { relative } from 'node:path';
import { test, expect } from '@playwright/test';
import * as exported from '../../src/config/flags.ts';
import { readTextFiles, toPosix, walk } from './lib/files.ts';
import { flagFileProblems } from './lib/flag-files.ts';
import { findResidue } from './lib/residue.ts';
import { targets } from './lib/targets.ts';

const declared = { scenery: exported.scenery, cat: exported.cat };
const off = { scenery: false, cat: false };

// A build's files by path below its folder, so the name of a parent folder never counts.
const filesIn = (dir: string) => walk(dir).map((file) => toPosix(relative(dir, file)));

test('flags.ts exports the two booleans, and nothing for a removed flourish', () => {
  expect(typeof exported.scenery).toBe('boolean');
  expect(typeof exported.cat).toBe('boolean');
  expect(Object.keys(exported).sort()).toEqual(['cat', 'resolveFlags', 'scenery']);
});

test('the default build has no hook attributes for any flag that is off', () => {
  expect(findResidue(readTextFiles(targets.default.dir), declared)).toEqual([]);
});

test('the all-flags-off build has no hook attributes at all', () => {
  expect(findResidue(readTextFiles(targets.flagsOff.dir), off)).toEqual([]);
});

test('the all-flags-off build has no file named for a flag and no audio file', () => {
  // The text scan above catches hook attributes; this catches an emitted file that nothing references.
  expect(flagFileProblems(filesIn(targets.flagsOff.dir), off)).toEqual([]);
});

test('the default build has no file named for a flag that is off and no audio unless a sound flag is on', () => {
  expect(flagFileProblems(filesIn(targets.default.dir), declared)).toEqual([]);
});

test('the default build carries the scenery bundle only when the flag is on', () => {
  const named = filesIn(targets.default.dir).filter((file) => /scenery/i.test(file));
  expect(named.length > 0).toBe(exported.scenery);
});

test('the default build has the cat on both pages only when the flag is on', () => {
  // Catches the alias pointing at the empty component by mistake, which the absence checks cannot.
  const pages = readTextFiles(targets.default.dir).filter((file) => /(^|\/)(compliance\/|soc-analyst\/)?index\.html$/.test(file.path));
  expect(pages.length).toBeGreaterThanOrEqual(3);
  for (const page of pages) expect(page.text.includes('data-cat-root'), page.path).toBe(exported.cat);
});

test('the default build carries the cat bundle only when the flag is on, and the all-flags-off build neither', () => {
  const chunk = (dir: string, pattern: RegExp) => filesIn(dir).filter((file) => pattern.test(file));
  // The cat's script (named for the file it comes from); the motion module of Epic 4 is gone from both builds.
  const catScript = /(^|\/)Cat\.astro_astro_type_script[^/]*\.js$/;
  const motionChunk = /(^|\/)motion\.[^/]*\.js$/;
  expect(chunk(targets.default.dir, catScript).length > 0).toBe(exported.cat);
  expect(chunk(targets.default.dir, motionChunk)).toEqual([]);
  expect(chunk(targets.flagsOff.dir, catScript)).toEqual([]);
  expect(chunk(targets.flagsOff.dir, motionChunk)).toEqual([]);
  // The purr module and its clip. There is no separate controller chunk any more.
  for (const pattern of [/(^|\/)purr\.[^/]*\.js$/, /(^|\/)purr\.[^/]*\.mp3$/]) {
    expect(chunk(targets.default.dir, pattern).length > 0, String(pattern)).toBe(exported.cat);
    expect(chunk(targets.flagsOff.dir, pattern), String(pattern)).toEqual([]);
  }
  expect(chunk(targets.default.dir, /(^|\/)cat-controller\./)).toEqual([]);
});

test('no build carries anything of the easter egg', () => {
  for (const dir of [targets.default.dir, targets.flagsOff.dir]) {
    expect(filesIn(dir).filter((file) => /egg/i.test(file)), dir).toEqual([]);
    for (const { path, text } of readTextFiles(dir)) expect(/data-egg|pf:egg|--egg-|--z-egg|flourish:egg/.test(text), path).toBe(false);
  }
});
