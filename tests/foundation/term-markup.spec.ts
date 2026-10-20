import { test, expect } from '@playwright/test';
import { splitTerms, plainText, type Glossary } from '../../src/config/term-markup.ts';

const glossary: Glossary = new Map([
  ['odp', { term: 'ODP', definition: 'A blank in a control.' }],
  ['oscal', { term: 'OSCAL', definition: 'A machine-readable format.' }],
]);
const split = (text: string, seen = new Set<string>()) => splitTerms(text, glossary, seen);

test('a string with no marker is one text segment', () => {
  expect(split('Plain words only.')).toEqual([{ kind: 'text', text: 'Plain words only.' }]);
  expect(split('')).toEqual([]);
});

test('[[id]] shows the glossary term', () => {
  expect(split('Export to [[oscal]] now.')).toEqual([
    { kind: 'text', text: 'Export to ' },
    { kind: 'term', id: 'oscal', text: 'OSCAL', term: 'OSCAL', definition: 'A machine-readable format.' },
    { kind: 'text', text: ' now.' },
  ]);
});

test('[[text|id]] shows its own text and keeps the glossary term for the popover', () => {
  expect(split('each [[organization-defined parameter|odp]], then')).toEqual([
    { kind: 'text', text: 'each ' },
    { kind: 'term', id: 'odp', text: 'organization-defined parameter', term: 'ODP', definition: 'A blank in a control.' },
    { kind: 'text', text: ', then' },
  ]);
});

test('only the first marker per id in a seen set is a term; later ones are plain text', () => {
  const seen = new Set<string>();
  const segments = split('[[odp]] and [[odp]] and [[parameters|odp]] and [[oscal]]', seen);
  expect(segments.filter((s) => s.kind === 'term').map((s) => s.kind === 'term' && s.id)).toEqual(['odp', 'oscal']);
  expect(segments.map((s) => s.text).join('')).toBe('ODP and ODP and parameters and OSCAL');
  // Adjacent text is merged into one segment: term, text, term.
  expect(segments).toHaveLength(3);
  expect([...seen]).toEqual(['odp', 'oscal']);
});

test('a fresh seen set makes the same id a term again (a new section)', () => {
  const first = split('[[odp]]');
  const second = split('[[odp]]');
  expect(first[0]!.kind).toBe('term');
  expect(second[0]!.kind).toBe('term');
});

test('a shared seen set carries across calls in one section', () => {
  const seen = new Set<string>();
  expect(split('[[odp]]', seen)[0]!.kind).toBe('term');
  expect(split('[[odp]]', seen)[0]!.kind).toBe('text');
});

test('an unknown id throws and names the id', () => {
  expect(() => split('See [[nope]] here')).toThrow(/"nope"/);
  expect(() => split('See [[text|nope]] here')).toThrow(/"nope"/);
});

test('an empty marker or a malformed one throws', () => {
  expect(() => split('[[]]')).toThrow();
  expect(() => split('[[|odp]]')).toThrow();
  expect(() => split('An unclosed [[odp marker')).toThrow(/Malformed/);
  expect(() => split('A stray ]] closer')).toThrow(/Malformed/);
});

test('plainText gives what the reader sees', () => {
  expect(plainText('A [[odp]] and [[a blank|odp]] and [[oscal]].', glossary)).toBe('A ODP and a blank and OSCAL.');
});
