import { getCollection, type CollectionEntry } from 'astro:content';
import { pillars, themes, sortByReference } from '../config/taxonomy';

export type Post = CollectionEntry<'journal'>;
export type Meeting = CollectionEntry<'meetings'>;
export type AgendaItem = CollectionEntry<'agenda'>;

/**
 * Published journal posts, newest first.
 * Drafts are never returned, so they can never end up on the public website.
 */
export async function getPosts(): Promise<Post[]> {
  const all = await getCollection('journal', ({ data }) => data.status !== 'Draft');
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.data.title.localeCompare(b.data.title));
}

/** Chronological number of a post (01 = oldest). */
export function postNumbers(posts: Post[]) {
  const chrono = [...posts].reverse();
  return new Map(chrono.map((p, i) => [p.id, String(i + 1).padStart(2, '0')]));
}

export async function getMeetings(): Promise<Meeting[]> {
  const all = await getCollection('meetings');
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getAgenda(): Promise<AgendaItem[]> {
  const all = await getCollection('agenda');
  return all.sort((a, b) => a.data.start.getTime() - b.data.start.getTime() || a.data.title.localeCompare(b.data.title));
}

export async function getTimeEntries() {
  const all = await getCollection('time');
  return all.map((e) => e.data).sort((a, b) => a.date.getTime() - b.date.getTime());
}

export async function getAiEntries() {
  const all = await getCollection('ai');
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getLabTests() {
  const all = await getCollection('lab');
  return all.map((e) => e.data);
}

/** Filter options derived from the content, ordered by the taxonomy. */
export function themeOptions(posts: Post[]) {
  return sortByReference(posts.flatMap((p) => p.data.themes), themes);
}

export function pillarOptions() {
  return pillars;
}

/** Manual related posts first, then posts that share pillars and themes. */
export function relatedPosts(post: Post, posts: Post[], limit = 3) {
  const manual = post.data.related
    .map((id) => posts.find((p) => p.id === id))
    .filter((p): p is Post => Boolean(p));
  const scored = posts
    .filter((p) => p.id !== post.id && !manual.includes(p))
    .map((p) => {
      const pillarScore = p.data.pillars.filter((x) => post.data.pillars.includes(x)).length * 2;
      const themeScore = p.data.themes.filter((x) => post.data.themes.includes(x)).length;
      return { p, score: pillarScore + themeScore };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.p.data.date.getTime() - a.p.data.date.getTime())
    .map((x) => x.p);
  return [...manual, ...scored].slice(0, limit);
}

export const originLabels: Record<string, string> = {
  notion: 'Written during the project',
  'project-files': 'Drafted from project files',
  'ai-draft': 'AI draft — to be reviewed',
  manual: 'Written on the site',
};
