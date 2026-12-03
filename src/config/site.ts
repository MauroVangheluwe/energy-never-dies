/**
 * Central project configuration.
 * Everything that describes the project itself lives here, so pages never hardcode it.
 */
export const site = {
  title: 'Energy Never Dies',
  tagline: 'Process blog — Bachelor’s thesis',
  description:
    'Process blog for Energy Never Dies, an immersive audiovisual installation for Transfo Intiem in Zwevegem. Research, design, development, feedback, planning and AI usage by Mauro Vangheluwe (DEVINE, Howest).',
  lang: 'en',
  student: 'Mauro Vangheluwe',
  education: 'Digital Design & Development (DEVINE), Howest',
  academicYear: '2026–2027',
  client: 'Transfo Intiem, Zwevegem',
  coach: 'Koen De Weggheleire',
  team: 'Individual project',
  /** Time zone used to display all dates (the project takes place in Belgium). */
  timeZone: 'Europe/Brussels',
  /** Key dates. These match the Project Agenda. */
  event: { label: 'Transfo Intiem event', date: '2026-12-12T17:00:00+01:00' },
  jury: { label: 'BAP Jury', date: '2026-12-17T09:00:00+01:00' },
  start: '2026-10-27',
};

/** Main navigation. `href` is relative to the base path. */
export const nav = [
  { href: 'journal/', label: 'Journal' },
  { href: 'pillars/', label: 'Pillars' },
  { href: 'meetings/', label: 'Meetings' },
  { href: 'planning/', label: 'Planning' },
  { href: 'time/', label: 'Time' },
  { href: 'lab/', label: 'Lab' },
  { href: 'ai/', label: 'AI' },
  { href: 'about/', label: 'About' },
];

/** People involved, as listed on the Notion start page. */
export const people = [
  { name: 'Mauro Vangheluwe', role: 'Student — responsible for UX research, visual design and development' },
  { name: 'Transfo Zwevegem', role: 'Project partner' },
  { name: 'Simon Vanwynghene & Dieter Declercq', role: 'Client contacts' },
  { name: 'Bart Noels', role: 'Soundscape production (Breath)' },
  { name: 'Koen De Weggheleire', role: 'Howest coach' },
];
