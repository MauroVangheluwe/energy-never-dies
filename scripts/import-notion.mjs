#!/usr/bin/env node
/**
 * Import a Notion "Markdown & CSV" export into the website.
 *
 *   npm run import:notion                       # uses _private/notion-export.zip
 *   npm run import:notion -- path/to/export.zip # or a zip / extracted folder
 *   npm run import:notion -- --dry-run          # only write the report
 *
 * What it does
 * - Reads the Process Journal, Meetings & Feedback and Project Agenda databases.
 * - Writes one Markdown file per Notion page to src/content/{journal,meetings,agenda}.
 * - Never creates duplicates: an existing file with the same Notion id is updated.
 * - Keeps fields you added yourself (gallery, reviewNote, test, ai, ...).
 * - Keeps your local text edits: if you changed the body after the last import,
 *   the body is not overwritten (the report tells you).
 * - Attachments are NOT published by default. They are copied to _private/attachments
 *   and listed in the report. Add a file name to "publishAttachments" in
 *   scripts/import.config.json to publish it under public/documents.
 * - Writes reports/import-report.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import {
  parseCsv, parseNotionPage, parseNotionDate, splitList, slugify, hash,
  guessLanguage, walk, notionIdFromName, titleFromName,
} from './lib/notion.mjs';
import { readMarkdown, writeMarkdown } from './lib/frontmatter.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/import.config.json'), 'utf8'));
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sourceArg = args.find((a) => !a.startsWith('--')) ?? config.defaultSource;
const source = path.resolve(ROOT, sourceArg);
const now = new Date().toISOString().slice(0, 10);

/** Pillar names used in Notion -> pillar ids. Keep in sync with src/config/taxonomy.ts. */
const PILLARS = {
  'experience design': 'experience-design', 'ux research': 'experience-design', ux: 'experience-design',
  'visual design': 'visual-design', design: 'visual-design',
  development: 'development', dev: 'development',
};
const pillarId = (name) => (name ? PILLARS[name.trim().toLowerCase()] : undefined);

const report = {
  created: [], updated: [], unchanged: [], keptLocal: [],
  missing: [], assets: [], links: [], duplicates: [], review: [], skipped: [],
};

// ---------------------------------------------------------------------------
// 1. Locate the export
// ---------------------------------------------------------------------------
if (!fs.existsSync(source)) {
  console.error(`Export not found: ${source}\nPut your Notion export at ${config.defaultSource} or pass a path.`);
  process.exit(1);
}
let exportDir = source;
if (source.endsWith('.zip')) {
  exportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-'));
  execFileSync('unzip', ['-q', '-o', source, '-d', exportDir]);
  // Notion sometimes nests a second zip inside the export.
  for (const inner of walk(exportDir).filter((f) => f.endsWith('.zip'))) {
    execFileSync('unzip', ['-q', '-o', inner, '-d', path.dirname(inner)]);
  }
}
const files = walk(exportDir);
const csvs = files.filter((f) => f.endsWith('.csv'));

function findDatabase(name) {
  const candidates = csvs.filter((f) => titleFromName(path.basename(f)) === name);
  // Prefer the "_all" CSV: it contains every property, also hidden ones.
  const csv = candidates.find((f) => f.endsWith('_all.csv')) ?? candidates[0];
  if (!csv) return undefined;
  const folder = path.join(path.dirname(csv), name);
  return { csv, folder, rows: parseCsv(fs.readFileSync(csv, 'utf8')) };
}

for (const f of csvs) {
  const name = titleFromName(path.basename(f));
  if (config.ignoreDatabases.includes(name)) {
    report.skipped.push(`\`${path.basename(f)}\`: linked database view without its own pages (ignored).`);
  }
}

// ---------------------------------------------------------------------------
// 2. Existing content, indexed by Notion id (prevents duplicates)
// ---------------------------------------------------------------------------
function indexExisting(dir) {
  const map = new Map();
  if (!fs.existsSync(dir)) return map;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const file = path.join(dir, f);
    const { data } = readMarkdown(file);
    if (data?.notion?.id) map.set(data.notion.id, file);
  }
  return map;
}

function uniqueFile(dir, slug, taken) {
  let name = slug;
  let i = 2;
  while (taken.has(name) || fs.existsSync(path.join(dir, `${name}.md`))) name = `${slug}-${i++}`;
  taken.add(name);
  return path.join(dir, `${name}.md`);
}

/**
 * Write a content file. Notion-owned fields are replaced, all other fields are kept.
 * The body is only replaced when you did not edit it locally since the last import.
 */
function upsert(kind, dir, notionId, slug, owned, body, label) {
  const existing = indexes[kind].get(notionId);
  const bodyHash = hash(body);
  if (!existing) {
    const file = uniqueFile(dir, slug, taken[kind]);
    const data = { ...owned, notion: { ...owned.notion, bodyHash } };
    if (!dryRun) writeMarkdown(file, data, body);
    report.created.push(`${kind}: ${label} → \`${rel(file)}\``);
    return file;
  }
  const current = readMarkdown(existing);
  const localEdit = current.data.notion?.bodyHash && hash(current.body) !== current.data.notion.bodyHash;
  const nextBody = localEdit ? current.body : body;
  const data = { ...current.data, ...owned, notion: { ...owned.notion, bodyHash: localEdit ? current.data.notion.bodyHash : bodyHash } };
  const before = JSON.stringify({ d: { ...current.data, notion: { ...current.data.notion, importedAt: '' } }, b: current.body });
  const after = JSON.stringify({ d: { ...data, notion: { ...data.notion, importedAt: '' } }, b: nextBody });
  if (localEdit) report.keptLocal.push(`${kind}: ${label} (\`${rel(existing)}\`): you edited the text locally, so the Notion text was not applied.`);
  if (before === after) {
    report.unchanged.push(`${kind}: ${label}`);
    return existing;
  }
  if (!dryRun) writeMarkdown(existing, data, nextBody);
  report.updated.push(`${kind}: ${label} → \`${rel(existing)}\``);
  return existing;
}

const rel = (p) => path.relative(ROOT, p);
const contentDir = (k) => path.join(ROOT, 'src/content', k);
const indexes = { journal: indexExisting(contentDir('journal')), meetings: indexExisting(contentDir('meetings')), agenda: indexExisting(contentDir('agenda')) };
const taken = { journal: new Set(), meetings: new Set(), agenda: new Set() };

// ---------------------------------------------------------------------------
// 3. Shared page reading
// ---------------------------------------------------------------------------
function readPages(db, knownProps) {
  if (!db || !fs.existsSync(db.folder)) return [];
  return fs.readdirSync(db.folder)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const file = path.join(db.folder, f);
      const page = parseNotionPage(fs.readFileSync(file, 'utf8'), knownProps);
      return { ...page, file, id: notionIdFromName(f), title: page.title || titleFromName(f) };
    });
}

function checkCsvVsPages(dbName, db, pagesList, titleKey) {
  const seen = new Map();
  for (const row of db.rows) {
    const t = row[titleKey];
    if (!t) continue;
    const key = `${t}|${row.Date ?? row['Date & Time'] ?? ''}`;
    if (seen.has(key)) report.duplicates.push(`${dbName}: "${t}" appears twice in the CSV with the same date.`);
    seen.set(key, true);
    if (!pagesList.some((p) => p.title === t)) report.missing.push(`${dbName}: CSV row "${t}" has no exported page.`);
  }
  const titles = pagesList.map((p) => p.title);
  for (const t of new Set(titles)) {
    const n = titles.filter((x) => x === t).length;
    if (n > 1 && t !== 'Untitled') report.duplicates.push(`${dbName}: ${n} pages are called "${t}". They are kept as separate entries (different Notion ids/dates); the file names get a date suffix.`);
  }
}

/** Find relative links and images in a body, copy images, report missing files. */
function processBody(body, pageFile, slug, kind) {
  return body.replace(/(!?)\[([^\]]*)\]\(([^)]+)\)/g, (all, bang, text, target) => {
    if (/^(https?:|mailto:|#)/.test(target)) return all;
    const decoded = decodeURIComponent(target);
    const abs = path.resolve(path.dirname(pageFile), decoded);
    if (!fs.existsSync(abs)) {
      report.links.push(`${kind} "${slug}": link to \`${decoded}\` points to a file that is not in the export.`);
      return text;
    }
    if (bang && /\.(png|jpe?g|webp|gif|avif)$/i.test(abs)) {
      const destDir = path.join(ROOT, 'src/assets/media', slug);
      const dest = path.join(destDir, slugify(path.parse(abs).name) + path.extname(abs).toLowerCase());
      if (!dryRun) { fs.mkdirSync(destDir, { recursive: true }); fs.copyFileSync(abs, dest); }
      report.assets.push(`${kind} "${slug}": image \`${path.basename(abs)}\` copied to \`${rel(dest)}\` (EXIF/GPS is removed at build time).`);
      return `![${text || 'Image'}](${path.relative(contentDir(kind), dest)})`;
    }
    return handleAttachment(abs, slug, kind, text);
  });
}

function handleAttachment(abs, slug, kind, text) {
  const name = path.basename(abs);
  if (config.publishAttachments.includes(name)) {
    const dest = path.join(ROOT, 'public/documents', slug, name);
    if (!dryRun) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(abs, dest); }
    report.assets.push(`${kind} "${slug}": \`${name}\` published as \`${rel(dest)}\`.`);
    return `[${text || name}](documents/${slug}/${encodeURIComponent(name)})`;
  }
  const dest = path.join(ROOT, '_private/attachments', slug, name);
  if (!dryRun) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(abs, dest); }
  report.review.push(`${kind} "${slug}": attachment \`${name}\` kept private in \`${rel(dest)}\`. Check it for personal data, then add it to "publishAttachments" in scripts/import.config.json to publish it.`);
  return text || name;
}

function evidenceFrom(value, slug, kind, pageFile) {
  const out = { evidence: [], documents: [] };
  for (const raw of splitList(value)) {
    if (/^https?:/.test(raw)) {
      const host = new URL(raw).hostname.replace(/^www\./, '');
      const label = host.includes('figma.com') ? 'Figma prototype' : host;
      out.evidence.push({ label, url: raw });
    } else {
      // Local attachment. Paths in the CSV start at the export root, paths in pages are relative to the page.
      const decoded = decodeURIComponent(raw);
      const candidates = [path.resolve(path.dirname(pageFile), decoded), path.resolve(exportDir, decoded)];
      const abs = candidates.find((c) => fs.existsSync(c));
      if (!abs) { report.assets.push(`${kind} "${slug}": evidence file \`${decoded}\` is missing from the export.`); continue; }
      const name = path.basename(abs);
      if (config.publishAttachments.includes(name)) {
        handleAttachment(abs, slug, kind, name);
        out.documents.push({ label: name, url: `documents/${slug}/${encodeURIComponent(name)}` });
      } else {
        handleAttachment(abs, slug, kind, name);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 4. Process Journal
// ---------------------------------------------------------------------------
const journalDb = findDatabase(config.databases.journal);
if (!journalDb) report.missing.push('Process Journal database not found in the export.');
else {
  const props = ['Date', 'Evidence', 'Pillar', 'Related milestone', 'Status', 'Summary', 'Themes'];
  const list = readPages(journalDb, props);
  checkCsvVsPages('Process Journal', journalDb, list, 'Name');
  for (const p of list) {
    if (p.title === 'Untitled' && !Object.keys(p.props).length && !p.body) {
      report.skipped.push(`Process Journal: empty "Untitled" page (${p.id}) skipped.`);
      continue;
    }
    const slug = slugify(p.title);
    const date = parseNotionDate(p.props.Date);
    const pillar = pillarId(p.props.Pillar);
    const status = p.props.Status;
    const missing = [];
    if (!date) missing.push('Date');
    if (!pillar) missing.push('Pillar');
    if (!status) missing.push('Status');
    if (!p.props.Summary) missing.push('Summary');
    if (!p.props.Themes) missing.push('Themes');
    if (missing.length) report.missing.push(`Journal "${p.title}": missing ${missing.join(', ')}.`);
    if (!date || !pillar) { report.skipped.push(`Journal "${p.title}": not imported (no date or pillar).`); continue; }
    const ev = evidenceFrom(p.props.Evidence, slug, 'journal', p.file);
    const body = processBody(p.body, p.file, slug, 'journal');
    const lang = guessLanguage(body);
    if (lang === 'nl') report.review.push(`Journal "${p.title}" is written in Dutch. The site is in English.`);
    if (!body) report.missing.push(`Journal "${p.title}": page has no text.`);
    const owned = {
      title: p.title,
      date: date.start,
      endDate: date.end,
      pillars: [pillar],
      themes: splitList(p.props.Themes),
      status: ['Draft', 'In Progress', 'Published'].includes(status) ? status : 'Draft',
      summary: p.props.Summary ?? '',
      milestone: p.props['Related milestone'] || undefined,
      lang,
      origin: 'notion',
      evidence: ev.evidence,
      ...(ev.documents.length ? { documents: ev.documents } : {}),
      notion: { id: p.id, source: 'Process Journal', importedAt: now },
    };
    if (status && !['Draft', 'In Progress', 'Published'].includes(status)) report.review.push(`Journal "${p.title}": unknown status "${status}", imported as Draft (not published).`);
    upsert('journal', contentDir('journal'), p.id, slug, owned, body, `"${p.title}"`);
  }
}

// ---------------------------------------------------------------------------
// 5. Meetings & Feedback
// ---------------------------------------------------------------------------
const meetingsDb = findDatabase(config.databases.meetings);
if (!meetingsDb) report.missing.push('Meetings & Feedback database not found in the export.');
else {
  const props = ['Date', 'Participants', 'Status', 'Type'];
  const list = readPages(meetingsDb, props);
  checkCsvVsPages('Meetings & Feedback', meetingsDb, list, 'Meeting');
  for (const p of list) {
    const date = parseNotionDate(p.props.Date);
    if (!date) {
      report.skipped.push(`Meetings: "${p.title}" (${p.id}) has no date${p.body ? '' : ' and no text'}; skipped.`);
      continue;
    }
    const slug = slugify(`${p.title}-${date.start.slice(0, 10)}`);
    const body = processBody(p.body, p.file, slug, 'meetings');
    const lang = guessLanguage(body);
    // Pillars are not a Notion property for meetings; infer them from the title.
    const pillars = Object.entries(config.meetingPillarKeywords)
      .filter(([, words]) => words.some((w) => new RegExp(`\\b${w}\\b`).test(p.title)))
      .map(([id]) => id);
    if (pillars.length) report.review.push(`Meeting "${p.title}" (${date.start}): pillar(s) ${pillars.join(', ')} inferred from the title.`);
    const participants = (p.props.Participants ?? '')
      .split(/\s*(?:&|,)\s*/)
      .map((s) => s.trim())
      .filter((s) => s && s !== '…');
    const missing = [];
    if (!participants.length) missing.push('Participants');
    if (!p.props.Type) missing.push('Type');
    if (!body) missing.push('notes (page is empty)');
    if (missing.length) report.missing.push(`Meeting "${p.title}" (${date.start}): missing ${missing.join(', ')}.`);
    if (body && p.props.Status === 'Not started') report.review.push(`Meeting "${p.title}" (${date.start}) has notes but its status is "Not started". Update the status in Notion.`);
    if (lang === 'nl') report.review.push(`Meeting "${p.title}" (${date.start}) is written in Dutch. Shown with a "Notes in Dutch" label.`);
    const owned = {
      title: p.title,
      date: date.start,
      type: p.props.Type || 'Other',
      participants,
      status: p.props.Status,
      pillars,
      lang,
      origin: 'notion',
      notion: { id: p.id, source: 'Meetings & Feedback', importedAt: now },
    };
    upsert('meetings', contentDir('meetings'), p.id, slug, owned, body, `"${p.title}" (${date.start})`);
  }
}

// ---------------------------------------------------------------------------
// 6. Project Agenda
// ---------------------------------------------------------------------------
const agendaDb = findDatabase(config.databases.agenda);
if (!agendaDb) report.missing.push('Project Agenda database not found in the export.');
else {
  const props = ['Date & Time', 'Notes', 'Pillar', 'Status', 'Type', 'Priority', 'Location / Link', 'Location'];
  const list = readPages(agendaDb, props);
  checkCsvVsPages('Project Agenda', agendaDb, list, 'Event');
  const today = new Date();
  for (const p of list) {
    const date = parseNotionDate(p.props['Date & Time']);
    if (!date) { report.skipped.push(`Agenda: "${p.title}" has no date; skipped.`); continue; }
    const slug = slugify(`${p.title}`);
    const pillar = pillarId(p.props.Pillar);
    const body = processBody(p.body, p.file, slug, 'agenda');
    const status = p.props.Status;
    if (new Date(date.end ?? date.start) < today && status && status !== 'Done') {
      report.review.push(`Agenda "${p.title}" (${date.start}) is in the past but its status is "${status}".`);
    }
    if (!p.props.Pillar) report.missing.push(`Agenda "${p.title}": no Pillar.`);
    const owned = {
      title: p.title,
      start: date.start,
      end: date.end,
      allDay: date.allDay,
      type: p.props.Type || 'Other',
      pillars: pillar ? [pillar] : [],
      pillarLabel: p.props.Pillar || undefined,
      priority: p.props.Priority || undefined,
      status,
      location: p.props['Location / Link'] || p.props.Location || undefined,
      notes: p.props.Notes || undefined,
      origin: 'notion',
      notion: { id: p.id, source: 'Project Agenda', importedAt: now },
    };
    upsert('agenda', contentDir('agenda'), p.id, slug, owned, body, `"${p.title}"`);
  }
}

// ---------------------------------------------------------------------------
// 7. Report
// ---------------------------------------------------------------------------
const section = (title, items, empty = 'None.') =>
  `## ${title}\n\n${items.length ? items.map((i) => `- ${i}`).join('\n') : empty}\n`;

const md = `# Notion import report

Generated: ${new Date().toISOString()}${dryRun ? ' (dry run, nothing written)' : ''}
Source: \`${path.relative(ROOT, source)}\`

| | Count |
|---|---|
| Created | ${report.created.length} |
| Updated | ${report.updated.length} |
| Unchanged | ${report.unchanged.length} |
| Local edits kept | ${report.keptLocal.length} |
| Skipped | ${report.skipped.length} |
| Missing or incomplete metadata | ${report.missing.length} |
| Needs manual review | ${report.review.length} |

${section('Successfully imported (created)', report.created)}
${section('Updated', report.updated)}
${section('Unchanged', report.unchanged)}
${section('Local edits kept', report.keptLocal)}
${section('Missing or incomplete metadata', report.missing)}
${section('Assets', report.assets)}
${section('Broken links', report.links)}
${section('Duplicate entries', report.duplicates)}
${section('Requires manual review', report.review)}
${section('Skipped', report.skipped)}
## Not in the Notion export

- **Time tracking.** The export contains no time entries. The Time page stays empty until hours are added with \`npm run new:time-entry\`.
`;
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports/import-report.md'), md);
console.log(`Import ${dryRun ? '(dry run) ' : ''}done: ${report.created.length} created, ${report.updated.length} updated, ${report.unchanged.length} unchanged, ${report.skipped.length} skipped.`);
console.log('Report: reports/import-report.md');
