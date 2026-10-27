import { test, expect } from '@playwright/test';
import * as exported from '../../src/config/flags.ts';
import { readTextFiles, walk } from './lib/files.ts';
import { findResidue } from './lib/residue.ts';
import { targets } from './lib/targets.ts';

test('flags.ts exports the three booleans', () => {
  expect(typeof exported.scenery).toBe('boolean');
  expect(typeof exported.cat).toBe('boolean');
  expect(typeof exported.easterEgg).toBe('boolean');
});

test('the default build has no hook attributes for any flag that is off', () => {
  const flags = { scenery: exported.scenery, cat: exported.cat, easterEgg: exported.easterEgg };
  expect(findResidue(readTextFiles(targets.default.dir), flags)).toEqual([]);
});

test('the all-flags-off build has no hook attributes at all', () => {
  const off = { scenery: false, cat: false, easterEgg: false };
  expect(findResidue(readTextFiles(targets.flagsOff.dir), off)).toEqual([]);
});

test('the all-flags-off build has no file named for the scenery', () => {
  // The text scan above catches hook attributes; this catches an emitted bundle that nothing references.
  const named = walk(targets.flagsOff.dir).filter((file) => /scenery/i.test(file));
  expect(named).toEqual([]);
});

test('the default build carries the scenery bundle only when the flag is on', () => {
  const named = walk(targets.default.dir).filter((file) => /scenery/i.test(file));
  expect(named.length > 0).toBe(exported.scenery);
});
