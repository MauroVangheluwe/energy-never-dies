/**
 * Content schemas. Every Markdown/JSON file in src/content is validated against these
 * schemas when you run `npm run dev` or `npm run build`. A missing or wrong field
 * gives a clear error instead of a broken page.
 */
import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { pillarIds, postStatuses } from './config/taxonomy';

const pillar = z.enum(pillarIds);

/** Where a piece of content comes from. Shown on the page for transparency. */
const origin = z.enum(['notion', 'project-files', 'ai-draft', 'manual']).default('manual');

/** Link back to the Notion page, used by the importer to avoid duplicates. */
const notion = z
  .object({ id: z.string(), source: z.string().optional(), importedAt: z.union([z.string(), z.date()]).optional(), bodyHash: z.string().optional() })
  .optional();

const link = z.object({ label: z.string(), url: z.string() });

const galleryItem = (image: any) =>
  z.object({ src: image(), alt: z.string(), caption: z.string().optional() });

const journal = defineCollection({
  loader: glob({ base: './src/content/journal', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      endDate: z.coerce.date().optional(),
      pillars: z.array(pillar).min(1),
      themes: z.array(z.string()).default([]),
      status: z.enum(postStatuses),
      summary: z.string(),
      milestone: z.string().optional(),
      lang: z.enum(['en', 'nl']).default('en'),
      origin,
      /** Shown as a notice at the top of the post, e.g. "drafted from project files, needs review". */
      reviewNote: z.string().optional(),
      cover: z.object({ src: image(), alt: z.string() }).optional(),
      gallery: z.array(galleryItem(image)).default([]),
      videos: z.array(z.object({ url: z.string(), title: z.string() })).default([]),
      evidence: z.array(link).default([]),
      documents: z.array(link).default([]),
      sources: z.array(z.object({ label: z.string(), url: z.string().optional() })).default([]),
      /** Ids of related posts, shown under "Related" next to automatic suggestions. */
      related: z.array(z.string()).default([]),
      /** AI transparency for this post. Link to entries in src/content/ai by id. */
      ai: z
        .object({
          used: z.boolean(),
          tools: z.array(z.string()).default([]),
          note: z.string().optional(),
          entries: z.array(z.string()).default([]),
        })
        .optional(),
      /** Optional structured block for technical tests and experiments. */
      test: z
        .object({
          id: z.string().optional(),
          question: z.string(),
          objective: z.string().optional(),
          hypothesis: z.string().optional(),
          evidenceLevel: z.number().int().min(1).max(6).optional(),
          equipment: z.array(z.string()).default([]),
          setup: z.string().optional(),
          procedure: z.array(z.string()).default([]),
          iterations: z.array(z.object({ label: z.string(), notes: z.string() })).default([]),
          settings: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
          measurements: z
            .array(z.object({ name: z.string(), value: z.string(), note: z.string().optional() }))
            .default([]),
          data: z.array(link).default([]),
          results: z.string().optional(),
          conclusion: z.string().optional(),
          limitations: z.string().optional(),
          nextSteps: z.string().optional(),
        })
        .optional(),
      notion,
    }),
});

const meetings = defineCollection({
  loader: glob({ base: './src/content/meetings', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      type: z.string(),
      participants: z.array(z.string()).default([]),
      status: z.string().optional(),
      pillars: z.array(pillar).default([]),
      summary: z.string().optional(),
      lang: z.enum(['en', 'nl']).default('en'),
      origin,
      reviewNote: z.string().optional(),
      gallery: z.array(galleryItem(image)).default([]),
      related: z.array(z.string()).default([]),
      notion,
    }),
});

const agenda = defineCollection({
  loader: glob({ base: './src/content/agenda', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    start: z.coerce.date(),
    end: z.coerce.date().optional(),
    allDay: z.boolean().default(false),
    type: z.string(),
    pillars: z.array(pillar).default([]),
    /** The pillar exactly as written in Notion ("UX Research", "Other", ...). */
    pillarLabel: z.string().optional(),
    priority: z.string().optional(),
    status: z.string().optional(),
    location: z.string().optional(),
    notes: z.string().optional(),
    origin,
    notion,
  }),
});

/** Time entries: one JSON file with an array. Use `npm run new:time-entry` to add one. */
const time = defineCollection({
  loader: file('./src/content/time/entries.json'),
  schema: z.object({
    id: z.string(),
    date: z.coerce.date(),
    hours: z.number().positive().max(24),
    task: z.string(),
    pillar: pillar.optional(),
    notes: z.string().optional(),
    post: z.string().optional(),
  }),
});

const ai = defineCollection({
  loader: glob({ base: './src/content/ai', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    endDate: z.coerce.date().optional(),
    tools: z.array(z.string()),
    purposes: z.array(z.string()),
    pillars: z.array(pillar).default([]),
    summary: z.string(),
    /** Ids of related journal posts. */
    related: z.array(z.string()).default([]),
    /** What went wrong or what the AI could not do. Only fill in what is documented. */
    limitations: z.array(z.string()).default([]),
    /** Mauro's own decisions and contribution. Left empty until he fills it in. */
    decisions: z.string().optional(),
    origin,
    reviewNote: z.string().optional(),
  }),
});

/** The 47 tests of the technical R&D lab, generated by `npm run import:lab`. */
const lab = defineCollection({
  loader: file('./src/content/lab/tests.json'),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    nameNl: z.string(),
    category: z.string(),
    priority: z.number(),
    evidence: z.number(),
    status: z.string(),
    needsPhysical: z.boolean(),
    duration: z.number().optional(),
    question: z.string().optional(),
    tested: z.string().optional(),
    preview: z.string().optional(),
  }),
});

export const collections = { journal, meetings, agenda, time, ai, lab };
