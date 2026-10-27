import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { declarationProblems, parseTokens, toneProblems } from './lib/luminance.ts';

test('every scenery tone, and every glow blended over what it sits on, is at or under the luminance ceiling', () => {
  const css = readFileSync(join(process.cwd(), 'src', 'styles', 'tokens.css'), 'utf8');
  expect([...declarationProblems(css), ...toneProblems(parseTokens(css))]).toEqual([]);
});
