// The one schema for src/content/demo-beats.json: the hand-authored words of each demo beat.
// The set as a whole (eight beats, in order, "Hard block") is checked by validateDemoBeats in
// demo-beats.ts. Kept free of `astro:content` so tests can import it directly.
import { z } from 'astro/zod';
import { demoBeatIds } from './demo-beats.ts';

const oneLine = (s: string) => !/[\r\n]/.test(s);
// One sentence: a single closing full stop, so a second sentence is caught.
const oneSentence = (s: string) => /^[^.]*(?:\.\d[^.]*)*\.$/.test(s.replace(/\([^)]*\)/g, ''));
const firstPerson = (s: string) => /\b(?:I|my|me)\b/.test(s);

const label = z
  .string()
  .trim()
  .min(1)
  .max(24, 'must be 24 characters or fewer')
  .refine(oneLine, 'must be one line');

const caption = z
  .string()
  .trim()
  .min(1)
  .refine(oneLine, 'must be one line')
  .refine((s) => !/[!?]/.test(s), 'must not use an exclamation or question mark')
  .refine(firstPerson, 'must be first person')
  .refine(oneSentence, 'must be one sentence ending in a full stop');

const alt = z
  .string()
  .trim()
  .min(1)
  .refine(oneLine, 'must be one line');

export const demoBeatSchema = z.strictObject({
  id: z.enum(demoBeatIds),
  label,
  caption,
  alt,
});

export type DemoBeat = z.infer<typeof demoBeatSchema>;
