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

/** Link back to the source page, used by the importer to avoid duplicates. */
const notion = z
  .object({ id: z.string(), source: z.string().optional(), importedAt: z.union([z.string(), z.date()]).optional(), bodyHash: z.string().optional() })
  .optional();

/**
 * The browser editor (/admin) can write empty fields as `null` or "".
 * `opt()` treats those as "not filled in", so an empty field never breaks the build.
 */
const blank = (v: unknown) => (v === null || v === '' ? undefined : v);
const opt = <T extends z.ZodType>(schema: T) => z.preprocess(blank, schema.optional());
const list = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v == null ? [] : v), z.array(schema));

const link = z.object({ label: z.string(), url: z.string() });

const galleryItem = (image: any) =>
  z.object({ src: image(), alt: z.string().default(''), caption: opt(z.string()) });

const journal = defineCollection({
  loader: glob({ base: './src/content/journal', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      endDate: opt(z.coerce.date()),
      pillars: z.array(pillar).min(1),
      themes: list(z.string()),
      status: z.enum(postStatuses),
      summary: z.string(),
      milestone: opt(z.string()),
      lang: z.enum(['en', 'nl']).default('en'),
      origin,
      /** Shown as a notice at the top of the post, e.g. "drafted from project files, needs review". */
      reviewNote: opt(z.string()),
      cover: z.preprocess((v: any) => (v && v.src ? v : undefined), z.object({ src: image(), alt: z.string().default('') }).optional()),
      gallery: list(galleryItem(image)),
      videos: list(z.object({ url: z.string(), title: z.string() })),
      evidence: list(link),
      documents: list(link),
      sources: list(z.object({ label: z.string(), url: opt(z.string()) })),
      /** Ids of related posts, shown under "Related" next to automatic suggestions. */
      related: list(z.string()),
      /** AI transparency for this post. Link to entries in src/content/ai by id. */
      ai: z.preprocess((v: any) => (v && typeof v.used === 'boolean' ? v : undefined), z
        .object({
          used: z.boolean(),
          tools: z.array(z.string()).default([]),
          note: z.string().optional(),
          entries: z.array(z.string()).default([]),
        })
        .optional()),
      /** Optional structured block for technical tests and experiments. */
      test: z.preprocess((v: any) => (v && v.question ? v : undefined), z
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
        .optional()),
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
      participants: list(z.string()),
      status: opt(z.string()),
      pillars: list(pillar),
      summary: opt(z.string()),
      lang: z.enum(['en', 'nl']).default('en'),
      origin,
      reviewNote: opt(z.string()),
      gallery: list(galleryItem(image)),
      related: list(z.string()),
      notion,
    }),
});

const agenda = defineCollection({
  loader: glob({ base: './src/content/agenda', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    start: z.coerce.date(),
    end: opt(z.coerce.date()),
    allDay: z.boolean().default(false),
    type: z.string(),
    pillars: list(pillar),
    /** The pillar exactly as written in the original agenda ("UX Research", "Other", ...). */
    pillarLabel: opt(z.string()),
    priority: opt(z.string()),
    status: opt(z.string()),
    location: opt(z.string()),
    notes: opt(z.string()),
    origin,
    notion,
  }).transform((d) => {
    // All-day items are handled as UTC midnight. The editor saves "2026-12-07T00:00:00+01:00",
    // so move those to the same calendar day in UTC to avoid a shift of one day.
    if (!d.allDay) return d;
    const day = (x: Date) => new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(x)}T00:00:00Z`);
    return { ...d, start: day(d.start), end: d.end ? day(d.end) : undefined };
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
    endDate: opt(z.coerce.date()),
    tools: z.array(z.string()),
    purposes: z.array(z.string()),
    pillars: list(pillar),
    summary: z.string(),
    /** Ids of related journal posts. */
    related: list(z.string()),
    /** What went wrong or what the AI could not do. Only fill in what is documented. */
    limitations: z.array(z.string()).default([]),
    /** Mauro's own decisions and contribution. Left empty until he fills it in. */
    decisions: z.string().optional(),
    origin,
    reviewNote: opt(z.string()),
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
