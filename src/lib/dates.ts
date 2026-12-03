import { site } from '../config/site';

const tz = site.timeZone;

/** True when the date has no time part (all-day dates are stored as UTC midnight). */
function isMidnightUtc(d: Date) {
  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
}

/** Calendar date in Belgium. All-day dates are read in UTC so they never shift a day. */
export function zoned(d: Date, allDay = isMidnightUtc(d)) {
  return allDay ? 'UTC' : tz;
}

export function formatDate(d: Date, opts: Intl.DateTimeFormatOptions = {}, allDay?: boolean) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: zoned(d, allDay), ...opts,
  }).format(d);
}

export function formatShort(d: Date, allDay?: boolean) {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', timeZone: zoned(d, allDay) }).format(d).replace('/', '.');
}

export function formatTime(d: Date) {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(d);
}

export function formatRange(start: Date, end?: Date, allDay?: boolean) {
  if (!end) return formatDate(start, {}, allDay);
  const sameDay = isoDay(start, allDay) === isoDay(end, allDay);
  if (sameDay) return formatDate(start, {}, allDay);
  const sameMonth = isoDay(start, allDay).slice(0, 7) === isoDay(end, allDay).slice(0, 7);
  if (sameMonth) return `${formatDate(start, { year: undefined, month: undefined }, allDay)}–${formatDate(end, {}, allDay)}`;
  return `${formatDate(start, { year: undefined }, allDay)} – ${formatDate(end, {}, allDay)}`;
}

/** YYYY-MM-DD in Belgian time (or UTC for all-day dates). */
export function isoDay(d: Date, allDay?: boolean) {
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zoned(d, allDay) }).format(d);
  return parts;
}

export function monthKey(d: Date, allDay?: boolean) {
  return isoDay(d, allDay).slice(0, 7);
}

export function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** ISO week key, e.g. 2026-W48, plus the Monday of that week. */
export function weekKey(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - dow);
  const thursday = new Date(monday); thursday.setUTCDate(monday.getUTCDate() + 3);
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { key: `${thursday.getUTCFullYear()}-W${String(week).padStart(2, '0')}`, monday: monday.toISOString().slice(0, 10) };
}
