// The one schema for src/content/glossary.json: plain-language definitions for jargon (FR20).
// Each definition is a single line of plain text, because it is shown verbatim in a toggletip.
// Kept free of `astro:content` so tests can import it directly.
import { z } from 'astro/zod';

const oneLine = (s: string) => !/[\r\n]/.test(s);
// Markup would be shown as literal characters in the popover, so none is allowed.
const noMarkup = (s: string) => !/[<>`]|\[\[|\]\]|\*\*|__/.test(s);

const term = z.string().trim().min(1).refine(oneLine, 'must be one line');

const definition = z
  .string()
  .trim()
  .min(1)
  .refine(oneLine, 'must be one line')
  .refine(noMarkup, 'must be plain text, with no markup');

export const glossarySchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case'),
  term,
  definition,
});

export type GlossaryTerm = z.infer<typeof glossarySchema>;
