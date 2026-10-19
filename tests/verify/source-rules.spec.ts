import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { test, expect } from '@playwright/test';
import { phone, catPin } from '../../src/config/breakpoints.ts';
import { toPosix, walk } from './lib/files.ts';
import { findBadMedia, findRawColor, findRawZIndex, findRootRelative } from './lib/source-rules.ts';

const files = walk('src', (f) => /\.(css|astro|ts)$/.test(f)).map((f) => ({
  name: toPosix(relative(process.cwd(), f)),
  text: readFileSync(f, 'utf8'),
}));
const tokens = 'src/styles/tokens.css';
const nonToken = files.filter((f) => f.name !== tokens);

test('no hard-coded root-relative links in source', () => {
  expect(files.flatMap((f) => findRootRelative(f.name, f.text))).toEqual([]);
});

test('no raw color or z-index outside tokens.css', () => {
  const found = nonToken.flatMap((f) => [...findRawColor(f.name, f.text), ...findRawZIndex(f.name, f.text)]);
  expect(found).toEqual([]);
});

test('every @media pixel value is a breakpoint', () => {
  const found = nonToken.flatMap((f) => findBadMedia(f.name, f.text, [phone, catPin]));
  expect(found).toEqual([]);
});
