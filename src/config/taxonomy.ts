/**
 * Taxonomy: pillars, themes, statuses and types.
 *
 * Filters on the website are derived from the content itself, ordered and labelled
 * with the definitions below. To add a new theme or type, just use it in a content
 * file. Add it here as well if you want to control its order or description.
 */

export const pillars = [
  {
    id: 'experience-design',
    label: 'Experience Design',
    short: 'UX',
    number: '01',
    description:
      'UX research: target audience, the visitor experience, the location, the client brief and the emotional impact of the installation.',
    /** Other names for this pillar used in Notion (Project Agenda uses "UX Research"). */
    aliases: ['Experience Design', 'UX Research', 'UX', 'Experience'],
    color: '#d9480f',
  },
  {
    id: 'visual-design',
    label: 'Visual Design',
    short: 'Design',
    number: '02',
    description:
      'Visual direction: moodboards, styleboards, storyboards, visual explorations and the look of the projections and light.',
    aliases: ['Visual Design', 'Design'],
    color: '#8a3ffc',
  },
  {
    id: 'development',
    label: 'Development',
    short: 'Dev',
    number: '03',
    description:
      'Technical research and prototypes: audio analysis, TouchDesigner, interaction, projection and reliability tests.',
    aliases: ['Development', 'Dev', 'DEV'],
    color: '#11804a',
  },
] as const;

export type PillarId = (typeof pillars)[number]['id'];
export const pillarIds = pillars.map((p) => p.id) as [PillarId, ...PillarId[]];

export function pillarById(id: string) {
  return pillars.find((p) => p.id === id);
}

/** Map a Notion pillar name ("UX Research", "Design", ...) to a pillar id. */
export function pillarFromName(name: string | undefined | null): PillarId | undefined {
  if (!name) return undefined;
  const n = name.trim().toLowerCase();
  return pillars.find((p) => p.aliases.some((a) => a.toLowerCase() === n))?.id;
}

/** Themes from the Notion Process Journal, in display order. Unknown themes are still shown. */
export const themes = [
  'Research',
  'Concept',
  'Prototyping',
  'Testing',
  'Client Feedback',
  'Sound Design',
  'AI Usage',
  'Reflection',
  'Planning',
  'Visit',
];

/** Publication statuses. Only these are valid in the journal. Drafts are never built. */
export const postStatuses = ['Draft', 'In Progress', 'Published'] as const;
export type PostStatus = (typeof postStatuses)[number];

/** Meeting types used in Notion (Meetings & Feedback). */
export const meetingTypes = ['Client', 'Coach', 'Expert', 'Location visit', 'Feedback', 'Other'];

/** Statuses used in Notion for meetings and agenda items. */
export const workStatuses = ['Backlog', 'Not started', 'In Progress', 'Done'];

/** Agenda types used in Notion (Project Agenda). */
export const eventTypes = ['Deadline', 'Meeting', 'Expert Desk', 'Site Visit', 'Work Session', 'Other'];

/** AI usage purposes (used on the AI page and in the `ai` collection). */
export const aiPurposes = [
  'Brainstorming',
  'Research assistance',
  'Code assistance',
  'Generated visualisations',
  'Writing assistance',
  'Testing & analysis',
];

/** Sort a list of labels by a reference order; unknown labels go last, alphabetically. */
export function sortByReference(values: Iterable<string>, reference: readonly string[]) {
  return [...new Set(values)].sort((a, b) => {
    const ia = reference.indexOf(a);
    const ib = reference.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}
