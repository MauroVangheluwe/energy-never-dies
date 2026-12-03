// Read and write Markdown files with YAML frontmatter.
import fs from 'node:fs';
import YAML from 'yaml';

export function readMarkdown(file) {
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: text.trim() };
  return { data: YAML.parse(m[1]) ?? {}, body: m[2].trim() };
}

export function stringifyMarkdown(data, body = '') {
  const clean = JSON.parse(JSON.stringify(data)); // drop undefined values
  const yaml = YAML.stringify(clean, { lineWidth: 0 }).trim();
  return `---\n${yaml}\n---\n${body ? `\n${body.trim()}\n` : ''}`;
}

export function writeMarkdown(file, data, body) {
  fs.writeFileSync(file, stringifyMarkdown(data, body));
}
