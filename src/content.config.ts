import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { projectSchema } from './config/projects-schema.ts';

// Each entry's `id` is its key; the schema (src/config/projects-schema.ts) enforces honest status.
const projects = defineCollection({
  loader: file('src/content/projects.json'),
  schema: projectSchema,
});

export const collections = { projects };
