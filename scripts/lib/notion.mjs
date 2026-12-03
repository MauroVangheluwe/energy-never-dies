// Helpers to read a Notion "Markdown & CSV" export.
// No external dependencies except `yaml`.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

/** Minimal RFC 4180 CSV parser (quotes, commas and newlines inside quotes, BOM). */
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [header, ...data] = rows;
  return data
    .filter((r) => r.some((v) => v.trim() !== ''))
    .map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/** The 32-character Notion id at the end of an exported file name. */
export function notionIdFromName(name) {
  const m = name.match(/([0-9a-f]{32})(?:_all)?\.(md|csv)$/i);
  return m ? m[1] : undefined;
}

/** Title from an exported file name ("Coach meeting 4152....md" -> "Coach meeting"). */
export function titleFromName(name) {
  return name.replace(/\s*[0-9a-f]{32}(_all)?\.(md|csv)$/i, '').trim();
}

/**
 * Parse an exported Notion page:
 *   # Title
 *
 *   Prop: value
 *   Prop: value
 *
 *   body...
 */
export function parseNotionPage(text, knownProps = []) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  let i = 0;
  let title = '';
  if (lines[0]?.startsWith('# ')) { title = lines[0].slice(2).trim(); i = 1; }
  while (i < lines.length && lines[i].trim() === '') i++;
  const props = {};
  // Property lines look like "Key: value" and only contain known property names
  // (or any "Word: value" line directly after the title when no list is given).
  while (i < lines.length) {
    const m = lines[i].match(/^([A-Za-z][A-Za-z &/.-]{0,40}):\s(.*)$/);
    if (!m) break;
    if (knownProps.length && !knownProps.includes(m[1])) break;
    props[m[1]] = m[2].trim();
    i++;
  }
  let body = lines.slice(i).join('\n').trim();
  // Notion sometimes repeats the title as the first heading.
  const dup = new RegExp(`^#{1,2}\\s+${escapeRe(title)}\\s*\\n`, 'i');
  body = body.replace(dup, '').trim();
  // A page that only contains "/" (an unfinished slash command) is empty.
  if (/^\/?$/.test(body)) body = '';
  return { title, props, body };
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parse Notion dates:
 *   "October 29, 2026"
 *   "October 29, 2026 → October 30, 2026"
 *   "November 12, 2026 1:30 PM (GMT+1)"
 *   "December 17, 2026 9:00 AM (GMT+1) → 5:00 PM"
 * Returns ISO strings with the time zone offset, or undefined.
 */
export function parseNotionDate(value) {
  if (!value) return undefined;
  const [a, b] = value.split('→').map((s) => s.trim());
  const start = parseOne(a);
  if (!start) return undefined;
  let end;
  if (b) {
    end = parseOne(b, start);
  }
  return {
    start: start.iso,
    end: end?.iso,
    allDay: !start.hasTime,
  };
}

function parseOne(s, base) {
  const re = /^(?:([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4}))?\s*(?:(\d{1,2}):(\d{2})\s*(AM|PM))?\s*(?:\(GMT([+-]\d{1,2})(?::?(\d{2}))?\))?$/i;
  const m = s.match(re);
  if (!m) return undefined;
  let [, mon, day, year, hh, mm, ampm, tzh, tzm] = m;
  let y, mo, d;
  if (mon) {
    mo = MONTHS[mon.toLowerCase()];
    if (!mo) return undefined;
    y = Number(year); d = Number(day);
  } else if (base) {
    ({ y, mo, d } = base);
  } else return undefined;
  const hasTime = hh !== undefined;
  let h = 0, min = 0;
  if (hasTime) {
    h = Number(hh) % 12 + (ampm.toUpperCase() === 'PM' ? 12 : 0);
    min = Number(mm);
  }
  // Notion exports times in the workspace time zone (Belgium). Default offset: +01:00 (winter time).
  const tz = tzh !== undefined ? tzh : base?.tz ?? '+1';
  const sign = tz.startsWith('-') ? '-' : '+';
  const off = `${sign}${String(Math.abs(Number(tz))).padStart(2, '0')}:${tzm ?? '00'}`;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = hasTime
    ? `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(min)}:00${off}`
    : `${y}-${pad(mo)}-${pad(d)}`;
  return { iso, y, mo, d, hasTime, tz };
}

export function splitList(value) {
  if (!value) return [];
  return value.split(',').map((s) => s.trim()).filter(Boolean);
}

export function slugify(s) {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function hash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
}

/** Rough language guess, used to flag Dutch notes for review. */
export function guessLanguage(text) {
  const words = text.toLowerCase().match(/\b[a-zà-ÿ]+\b/g) ?? [];
  if (words.length < 8) return 'en';
  const nl = new Set(['de', 'het', 'een', 'en', 'ik', 'niet', 'voor', 'met', 'zijn', 'ook', 'moet', 'van', 'naar', 'wat', 'je', 'dat', 'die', 'is', 'mijn', 'kan', 'ipv', 'enige', 'bvb']);
  const en = new Set(['the', 'and', 'i', 'to', 'of', 'for', 'with', 'is', 'my', 'it', 'this', 'that', 'what', 'on', 'be']);
  let n = 0, e = 0;
  for (const w of words) { if (nl.has(w)) n++; if (en.has(w)) e++; }
  return n > e ? 'nl' : 'en';
}

/** Recursively list files under a directory. */
export function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__MACOSX' || entry.name.startsWith('.')) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}
