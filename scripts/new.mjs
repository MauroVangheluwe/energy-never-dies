#!/usr/bin/env node
/**
 * Create new content with the right structure.
 *
 *   npm run new:post        journal post
 *   npm run new:test        journal post with a technical test block
 *   npm run new:meeting     meeting / feedback session
 *   npm run new:event       agenda item (deadline, expert desk, ...)
 *   npm run new:time-entry  register hours
 *   npm run new:ai          AI usage entry
 *
 * The script asks a few questions in the terminal (press Enter to accept the default)
 * and creates a file from the templates in /templates.
 * New posts start as "Draft": they are NOT published until you change the status.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { slugify } from './lib/notion.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const kind = process.argv[2];
const rl = readline.createInterface({ input, output, terminal: input.isTTY });
// Answers are read from a queue, so the script also works with piped input.
const lines = [];
const waiting = [];
rl.on('line', (l) => (waiting.length ? waiting.shift()(l) : lines.push(l)));
rl.on('close', () => waiting.splice(0).forEach((r) => r('')));
const nextLine = () => (lines.length ? Promise.resolve(lines.shift()) : new Promise((r) => waiting.push(r)));
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Brussels' });

const PILLARS = ['experience-design', 'visual-design', 'development'];

async function ask(question, def = '') {
  output.write(`${question}${def ? ` (${def})` : ''}: `);
  const answer = (await nextLine()).trim();
  if (!input.isTTY) output.write('\n');
  return answer || def;
}

async function askPillars(def = '') {
  console.log(`  Pillars: 1 = experience-design, 2 = visual-design, 3 = development (e.g. "1,3"; empty = none)`);
  const raw = await ask('Pillar(s)', def);
  return raw
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((v) => (/^\d$/.test(v) ? PILLARS[Number(v) - 1] : v))
    .filter((v) => PILLARS.includes(v));
}

function list(values, indent = '  ') {
  return values.length ? '\n' + values.map((v) => `${indent}- ${v}`).join('\n') : ' []';
}

function q(s) {
  return JSON.stringify(s ?? '');
}

function template(name, vars) {
  let text = fs.readFileSync(path.join(ROOT, 'templates', name), 'utf8');
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{{${k}}}`, v);
  return text;
}

function writeNew(dir, slug, text) {
  fs.mkdirSync(dir, { recursive: true });
  let file = path.join(dir, `${slug}.md`);
  let i = 2;
  while (fs.existsSync(file)) file = path.join(dir, `${slug}-${i++}.md`);
  fs.writeFileSync(file, text);
  return path.relative(ROOT, file);
}

try {
  if (kind === 'post' || kind === 'test') {
    const title = await ask('Title');
    if (!title) throw new Error('A title is required.');
    const date = await ask('Date (YYYY-MM-DD)', today);
    const pillars = await askPillars('1');
    const themes = (await ask('Themes, comma separated (Research, Concept, Prototyping, Testing, Client Feedback, Sound Design, AI Usage, Reflection, Planning, Visit)', kind === 'test' ? 'Testing, Prototyping' : 'Research'))
      .split(',').map((t) => t.trim()).filter(Boolean);
    const summary = await ask('One-sentence summary', 'TODO: one sentence about this post.');
    const usedAi = (await ask('Did you use AI for this? (y/n)', 'n')).toLowerCase().startsWith('y');
    const tools = usedAi ? (await ask('Which AI tool(s)?', 'Claude (Anthropic)')).split(',').map((t) => t.trim()) : [];
    const file = writeNew(path.join(ROOT, 'src/content/journal'), slugify(title), template(kind === 'test' ? 'test.md' : 'post.md', {
      title: q(title), date, pillars: list(pillars.length ? pillars : ['experience-design']), themes: list(themes),
      summary: q(summary), aiUsed: String(usedAi), aiTools: list(tools, '    '),
    }));
    console.log(`\n✓ Created ${file}\n  Status is "Draft": it will not be published until you set it to "In Progress" or "Published".`);
  } else if (kind === 'meeting') {
    const title = await ask('Title', 'Coach meeting');
    const date = await ask('Date (YYYY-MM-DD)', today);
    const type = await ask('Type (Client, Coach, Expert, Location visit, Feedback, Other)', 'Coach');
    const participants = (await ask('Participants, comma separated', '')).split(',').map((t) => t.trim()).filter(Boolean);
    const pillars = await askPillars('');
    const file = writeNew(path.join(ROOT, 'src/content/meetings'), slugify(`${title}-${date}`), template('meeting.md', {
      title: q(title), date, type: q(type), participants: list(participants), pillars: list(pillars),
    }));
    console.log(`\n✓ Created ${file}`);
  } else if (kind === 'event') {
    const title = await ask('Event');
    if (!title) throw new Error('A title is required.');
    const day = await ask('Date (YYYY-MM-DD)', today);
    const start = await ask('Start time (HH:MM, empty = all day)', '');
    const end = start ? await ask('End time (HH:MM, empty = none)', '') : '';
    const type = await ask('Type (Deadline, Meeting, Expert Desk, Site Visit, Work Session, Other)', 'Deadline');
    const pillars = await askPillars('');
    const status = await ask('Status (Backlog, Not started, In Progress, Done)', 'Backlog');
    const notes = await ask('Notes', '');
    const tz = '+01:00'; // Belgian winter time. Use +02:00 for dates in summer time.
    const file = writeNew(path.join(ROOT, 'src/content/agenda'), slugify(title), template('event.md', {
      title: q(title),
      start: start ? `${day}T${start}:00${tz}` : day,
      end: end ? `\nend: ${day}T${end}:00${tz}` : '',
      allDay: String(!start), type: q(type), pillars: list(pillars), status: q(status), notes: q(notes),
    }));
    console.log(`\n✓ Created ${file}`);
  } else if (kind === 'time') {
    const file = path.join(ROOT, 'src/content/time/entries.json');
    const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
    const date = await ask('Date (YYYY-MM-DD)', today);
    const hours = Number((await ask('Hours (e.g. 2.5)')).replace(',', '.'));
    if (!(hours > 0 && hours <= 24)) throw new Error('Hours must be a number between 0 and 24.');
    const task = await ask('What did you work on?');
    if (!task) throw new Error('A task description is required.');
    const [pillar] = await askPillars('');
    const notes = await ask('Notes (optional)', '');
    const post = await ask('Related journal post id (optional, e.g. listening-to-breath)', '');
    const n = entries.filter((e) => e.id.startsWith(date)).length + 1;
    const entry = { id: `${date}-${n}`, date, hours, task };
    if (pillar) entry.pillar = pillar;
    if (notes) entry.notes = notes;
    if (post) entry.post = post;
    entries.push(entry);
    entries.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    fs.writeFileSync(file, JSON.stringify(entries, null, 2) + '\n');
    const total = entries.reduce((s, e) => s + e.hours, 0);
    console.log(`\n✓ Added ${hours} h on ${date}. Total registered: ${total} h in ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}.`);
  } else if (kind === 'ai') {
    const title = await ask('Title (what did you use AI for?)');
    if (!title) throw new Error('A title is required.');
    const date = await ask('Date (YYYY-MM-DD)', today);
    const tools = (await ask('Tool(s), comma separated', 'Claude (Anthropic)')).split(',').map((t) => t.trim());
    const purposes = (await ask('Purpose(s): Brainstorming, Research assistance, Code assistance, Generated visualisations, Writing assistance, Testing & analysis', 'Brainstorming'))
      .split(',').map((t) => t.trim());
    const pillars = await askPillars('');
    const summary = await ask('Summary', 'TODO: what did the AI do?');
    const file = writeNew(path.join(ROOT, 'src/content/ai'), slugify(title), template('ai.md', {
      title: q(title), date, tools: list(tools), purposes: list(purposes), pillars: list(pillars), summary: q(summary),
    }));
    console.log(`\n✓ Created ${file}`);
  } else {
    console.log('Usage: npm run new:post | new:test | new:meeting | new:event | new:time-entry | new:ai');
    process.exitCode = 1;
  }
} catch (err) {
  console.error(`\n✕ ${err.message}`);
  process.exitCode = 1;
} finally {
  rl.close();
}
