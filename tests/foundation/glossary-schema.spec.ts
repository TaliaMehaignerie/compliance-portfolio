import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { glossarySchema } from '../../src/config/glossary-schema.ts';

const seed: Record<string, unknown>[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'glossary.json'), 'utf8'));
const valid = { id: 'odp', term: 'ODP', definition: 'A blank in a control that an organization fills in.' };

// The dotted paths of every issue (empty when valid); an unknown key is `(unknown key: name)`.
function issues(entry: unknown): string[] {
  const result = glossarySchema.safeParse(entry);
  if (result.success) return [];
  return result.error.issues.flatMap((i) =>
    i.code === 'unrecognized_keys' ? i.keys.map((k) => `(unknown key: ${k})`) : [i.path.join('.') || '(entry)'],
  );
}

test('the seed holds at least the six required terms and every entry parses', () => {
  const ids = seed.map((e) => e.id);
  for (const required of ['odp', 'oscal', 'deny-mode', 'request-disallowed-by-policy', 'iso-27001', 'bcp']) {
    expect(ids).toContain(required);
  }
  expect(new Set(ids).size).toBe(ids.length);
  for (const entry of seed) expect(issues(entry), String(entry.id)).toEqual([]);
});

test('a missing term, id or definition is rejected', () => {
  expect(issues({ id: valid.id, definition: valid.definition })).toEqual(['term']);
  expect(issues({ term: valid.term, definition: valid.definition })).toEqual(['id']);
  expect(issues({ id: valid.id, term: valid.term })).toEqual(['definition']);
});

test('an empty or blank definition is rejected', () => {
  expect(issues({ ...valid, definition: '' })).toEqual(['definition']);
  expect(issues({ ...valid, definition: '   ' })).toEqual(['definition']);
});

test('a multi-line definition or term is rejected', () => {
  expect(issues({ ...valid, definition: 'First line.\nSecond line.' })).toEqual(['definition']);
  expect(issues({ ...valid, term: 'O\nDP' })).toEqual(['term']);
});

test('markup in a definition is rejected', () => {
  for (const definition of ['A <b>bold</b> claim.', 'See [[odp]].', 'Use `code` here.', 'A **bold** claim.']) {
    expect(issues({ ...valid, definition }), definition).toEqual(['definition']);
  }
});

test('an id must be kebab-case', () => {
  for (const id of ['ODP', 'odp_2', 'two words', '-odp', 'odp-']) expect(issues({ ...valid, id }), id).toEqual(['id']);
});

test('unknown keys are rejected', () => {
  expect(issues({ ...valid, extra: 'x' })).toEqual(['(unknown key: extra)']);
});
