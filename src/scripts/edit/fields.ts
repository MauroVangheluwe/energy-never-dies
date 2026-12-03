/**
 * Fields shown in the edit panel, per collection.
 * Keep these in line with src/content.config.ts (the schema) and public/admin/config.yml.
 */
import { pillars, themes, postStatuses, meetingTypes, workStatuses, eventTypes } from '../../config/taxonomy';

export type Collection = 'journal' | 'meetings' | 'agenda';

export type Field =
  | { key: string; label: string; type: 'text' | 'textarea' | 'date' | 'datetime' | 'bool' | 'richtext' | 'list'; hint?: string; required?: boolean }
  | { key: string; label: string; type: 'select'; options: Option[]; hint?: string; required?: boolean }
  | { key: string; label: string; type: 'multi'; options: Option[]; hint?: string; required?: boolean }
  | { key: string; label: string; type: 'image' | 'gallery' | 'links'; hint?: string; required?: boolean };

export type Option = { value: string; label: string };
const opts = (list: readonly string[]): Option[] => list.map((v) => ({ value: v, label: v }));
const pillarOptions: Option[] = pillars.map((p) => ({ value: p.id, label: p.label }));
const langOptions: Option[] = [{ value: 'en', label: 'English' }, { value: 'nl', label: 'Nederlands' }];

export const collections: Record<Collection, { label: string; folder: string; fields: Field[]; defaults: () => Record<string, unknown> }> = {
  journal: {
    label: 'Blogpost',
    folder: 'src/content/journal',
    fields: [
      { key: 'title', label: 'Titel', type: 'text', required: true },
      { key: 'date', label: 'Datum', type: 'date', required: true },
      { key: 'endDate', label: 'Einddatum (optioneel)', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: opts(postStatuses), hint: 'Draft = niet zichtbaar op de site.' },
      { key: 'pillars', label: 'Pijlers', type: 'multi', options: pillarOptions, required: true },
      { key: 'themes', label: 'Thema’s', type: 'multi', options: opts(themes) },
      { key: 'summary', label: 'Korte samenvatting', type: 'textarea', required: true },
      { key: 'milestone', label: 'Mijlpaal (optioneel)', type: 'text' },
      { key: 'cover', label: 'Coverfoto', type: 'image' },
      { key: 'gallery', label: 'Galerij', type: 'gallery' },
      { key: 'evidence', label: 'Links (Figma, prototype, …)', type: 'links' },
      { key: 'reviewNote', label: 'Notitie bovenaan de post (optioneel)', type: 'textarea' },
      { key: 'lang', label: 'Taal van de tekst', type: 'select', options: langOptions },
      { key: 'body', label: 'Tekst', type: 'richtext' },
    ],
    defaults: () => ({ title: '', date: today(), status: 'Draft', pillars: [], themes: [], summary: '', lang: 'en', origin: 'manual' }),
  },
  meetings: {
    label: 'Meeting',
    folder: 'src/content/meetings',
    fields: [
      { key: 'title', label: 'Titel', type: 'text', required: true },
      { key: 'date', label: 'Datum', type: 'date', required: true },
      { key: 'type', label: 'Type', type: 'select', options: opts(meetingTypes), required: true },
      { key: 'participants', label: 'Deelnemers', type: 'list', hint: 'Gescheiden door komma’s, bv. Koen, Simon' },
      { key: 'status', label: 'Status', type: 'select', options: opts(workStatuses) },
      { key: 'pillars', label: 'Pijlers', type: 'multi', options: pillarOptions },
      { key: 'summary', label: 'Korte samenvatting (optioneel)', type: 'textarea' },
      { key: 'gallery', label: 'Foto’s', type: 'gallery' },
      { key: 'lang', label: 'Taal van de notities', type: 'select', options: langOptions },
      { key: 'body', label: 'Notities en feedback', type: 'richtext' },
    ],
    defaults: () => ({ title: '', date: today(), type: 'Coach', participants: [], status: 'Done', pillars: [], lang: 'en', origin: 'manual' }),
  },
  agenda: {
    label: 'Agenda-item',
    folder: 'src/content/agenda',
    fields: [
      { key: 'title', label: 'Titel', type: 'text', required: true },
      { key: 'allDay', label: 'Hele dag', type: 'bool' },
      { key: 'start', label: 'Start', type: 'datetime', required: true },
      { key: 'end', label: 'Einde (optioneel)', type: 'datetime' },
      { key: 'type', label: 'Type', type: 'select', options: opts(eventTypes), required: true },
      { key: 'pillars', label: 'Pijlers', type: 'multi', options: pillarOptions },
      { key: 'status', label: 'Status', type: 'select', options: opts(workStatuses) },
      { key: 'priority', label: 'Prioriteit', type: 'select', options: opts(['Low', 'Medium', 'High']) },
      { key: 'location', label: 'Locatie', type: 'text' },
      { key: 'notes', label: 'Korte notitie (zichtbaar in de lijst)', type: 'text' },
      { key: 'body', label: 'Details (optioneel)', type: 'richtext' },
    ],
    defaults: () => ({ title: '', start: `${today()}T09:00:00${brusselsOffset(new Date())}`, allDay: false, type: 'Work Session', pillars: [], status: 'Not started', origin: 'manual' }),
  },
};

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
}

/** "+01:00" in winter, "+02:00" in summer. */
export function brusselsOffset(d: Date) {
  const name = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', timeZoneName: 'longOffset' })
    .formatToParts(d)
    .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  const m = name.match(/GMT([+-]\d{2}:\d{2})/);
  return m ? m[1] : '+00:00';
}

/** Stored value → value for <input type="datetime-local"> in Belgian time. */
export function toLocalInput(value: unknown) {
  if (!value) return '';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return '';
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** <input type="datetime-local"> value (Belgian time) → stored value with offset. */
export function fromLocalInput(value: string) {
  if (!value) return undefined;
  const guess = new Date(`${value}:00Z`);
  return `${value}:00${brusselsOffset(guess)}`;
}

export function slugify(s: string) {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || 'item';
}
