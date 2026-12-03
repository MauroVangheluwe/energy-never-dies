/**
 * Rich text editing (Notion-like) on top of contenteditable.
 * The HTML is converted back to Markdown with Turndown when it changes.
 */
import TurndownService from 'turndown';
// @ts-expect-error: no types for this plugin
import { gfm } from 'turndown-plugin-gfm';
import { marked } from 'marked';

const turndown = new TurndownService({
  headingStyle: 'atx',
  bulletListMarker: '-',
  emDelimiter: '*',
  strongDelimiter: '**',
  codeBlockStyle: 'fenced',
  hr: '---',
});
turndown.use(gfm);
// Astro adds anchor ids and wrappers; keep only the text structure.
turndown.addRule('stripSpans', { filter: ['span'], replacement: (content) => content });

export const toMarkdown = (html: string) => turndown.turndown(html).replace(/\n{3,}/g, '\n\n').trim();
export const toHtml = (md: string) => marked.parse(md, { async: false, gfm: true }) as string;

// execCommand is old but still the simplest way to format text in every browser.
const exec = (cmd: string, value?: string) => (document as any).execCommand(cmd, false, value);

let bar: HTMLElement | null = null;
let active: HTMLElement | null = null;

function toolbar() {
  if (bar) return bar;
  bar = document.createElement('div');
  bar.className = 'ee-rich';
  const buttons: [string, string, () => void][] = [
    ['B', 'Vet', () => exec('bold')],
    ['I', 'Cursief', () => exec('italic')],
    ['H2', 'Kop', () => exec('formatBlock', 'h2')],
    ['H3', 'Tussenkop', () => exec('formatBlock', 'h3')],
    ['¶', 'Gewone tekst', () => exec('formatBlock', 'p')],
    ['•', 'Lijst', () => exec('insertUnorderedList')],
    ['1.', 'Genummerde lijst', () => exec('insertOrderedList')],
    ['❝', 'Citaat', () => exec('formatBlock', 'blockquote')],
    ['🔗', 'Link', () => {
      const url = prompt('Link (https://…)');
      if (url) exec('createLink', url);
    }],
    ['⌫', 'Opmaak weg', () => { exec('removeFormat'); exec('unlink'); }],
  ];
  for (const [label, title, run] of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.title = title;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => { run(); active?.dispatchEvent(new Event('input', { bubbles: true })); });
    bar.append(b);
  }
  document.body.append(bar);
  return bar;
}

function place() {
  if (!bar || !active) return;
  const r = active.getBoundingClientRect();
  const top = Math.max(8, r.top - 46);
  bar.style.top = `${Math.min(top, window.innerHeight - 56)}px`;
  bar.style.left = `${Math.max(8, r.left)}px`;
}

/** Make an element rich-text editable. `onChange` receives Markdown. */
export function makeRich(el: HTMLElement, onChange: (md: string) => void) {
  el.contentEditable = 'true';
  el.classList.add('ee-editable', 'ee-editable--rich');
  el.spellcheck = true;
  if (!el.dataset.placeholder) el.dataset.placeholder = 'Typ hier je tekst…';
  const empty = () => el.classList.toggle('ee-empty', !el.textContent?.trim());
  empty();
  let timer = 0;
  el.addEventListener('input', () => {
    empty();
    clearTimeout(timer);
    timer = window.setTimeout(() => onChange(toMarkdown(el.innerHTML)), 300);
  });
  el.addEventListener('focus', () => { active = el; toolbar().hidden = false; place(); });
  el.addEventListener('blur', () => {
    setTimeout(() => { if (active === el && document.activeElement !== el) { toolbar().hidden = true; active = null; } }, 150);
  });
  // Paste as plain text so no foreign styling ends up in the post.
  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    exec('insertText', text);
  });
  window.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);
}

/** Single-line or plain text editing (titles, summaries). */
export function makePlain(el: HTMLElement, onChange: (text: string) => void, multiline = false) {
  try { el.contentEditable = 'plaintext-only'; } catch { el.contentEditable = 'true'; }
  if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
  el.classList.add('ee-editable');
  el.addEventListener('keydown', (e) => { if (!multiline && e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData?.getData('text/plain') ?? '').replace(multiline ? /\r/g : /\s*\n\s*/g, ' ');
    exec('insertText', text);
  });
  let timer = 0;
  el.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => onChange((el.textContent ?? '').replace(/ /g, ' ').trim()), 250);
  });
}
