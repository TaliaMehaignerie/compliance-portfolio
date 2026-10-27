import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { projectSchema } from './config/projects-schema.ts';
import { glossarySchema } from './config/glossary-schema.ts';
import { demoBeatSchema } from './config/demo-beats-schema.ts';

// Each entry's `id` is its key; the schema (src/config/projects-schema.ts) enforces honest status.
const projects = defineCollection({
  loader: file('src/content/projects.json'),
  schema: projectSchema,
});

// Plain-language definitions for jargon; copy marks a term as [[id]] (see src/config/term-markup.ts).
const glossary = defineCollection({
  loader: file('src/content/glossary.json'),
  schema: glossarySchema,
});

// The hand-authored words of the seven NIST demo beats (see src/config/demo-beats.ts for the ids).
const demoBeats = defineCollection({
  loader: file('src/content/demo-beats.json'),
  schema: demoBeatSchema,
});

export const collections = { projects, glossary, demoBeats };
