// Jargon markers in project copy. A string may mark a glossary term as:
//   [[id]]        shown as the glossary's term, for example [[oscal]] -> "OSCAL"
//   [[text|id]]   shown as `text`, for example [[organization-defined parameter|odp]]
// splitTerms() turns a string into text and term segments. Only the first marker for an id,
// per `seen` set, becomes a term segment; later ones come back as plain text. The caller owns
// the set, so each data-section passes a fresh one. An unknown id throws, which fails the build.
// Pure and free of Astro imports so tests can import it directly.

export type GlossaryEntry = { term: string; definition: string };
export type Glossary = ReadonlyMap<string, GlossaryEntry>;

export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'term'; id: string; text: string; term: string; definition: string };

const marker = /\[\[([^[\]|]*)(?:\|([^[\]|]*))?\]\]/g;

export function splitTerms(source: string, glossary: Glossary, seen: Set<string>): Segment[] {
  const segments: Segment[] = [];
  const pushText = (text: string) => {
    if (/\[\[|\]\]/.test(text)) throw new Error(`Malformed term marker in "${source}"`);
    if (!text) return;
    const last = segments[segments.length - 1];
    if (last?.kind === 'text') last.text += text;
    else segments.push({ kind: 'text', text });
  };

  let cursor = 0;
  for (const match of source.matchAll(marker)) {
    pushText(source.slice(cursor, match.index));
    cursor = match.index + match[0].length;

    const hasText = match[2] !== undefined;
    const id = (hasText ? match[2]! : match[1]!).trim();
    const entry = glossary.get(id);
    if (!entry) throw new Error(`Unknown glossary term "${id}" in "${source}"`);
    const text = hasText ? match[1]!.trim() : entry.term;
    if (!text) throw new Error(`Term marker for "${id}" has no text in "${source}"`);

    if (seen.has(id)) {
      pushText(text);
    } else {
      seen.add(id);
      segments.push({ kind: 'term', id, text, term: entry.term, definition: entry.definition });
    }
  }
  pushText(source.slice(cursor));
  return segments;
}

// The text a reader sees, with every marker replaced by its shown text.
export function plainText(source: string, glossary: Glossary): string {
  return splitTerms(source, glossary, new Set()).map((s) => s.text).join('');
}
