import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { projectSchema } from './config/projects-schema.ts';
import { glossarySchema } from './config/glossary-schema.ts';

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

export const collections = { projects, glossary };
