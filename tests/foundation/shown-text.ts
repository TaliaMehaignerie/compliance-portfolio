import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { plainText, type Glossary } from '../../src/config/term-markup.ts';

export const glossaryEntries: { id: string; term: string; definition: string }[] = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'content', 'glossary.json'), 'utf8'),
);
export const glossary: Glossary = new Map(glossaryEntries.map((e) => [e.id, e]));

// The text a reader sees for a project string that may carry [[term]] markers.
export const shown = (text: string) => plainText(text, glossary);
