/**
 * Edit mode for the process blog.
 *
 * Turn it on with ?edit at the end of any URL (it stays on in this browser until you click "Stop").
 * Visitors never load this code. Without a GitHub token with write access nothing can be saved.
 *
 * - Click on a title, summary or text on a page to change it.
 * - "Gegevens" opens all fields of the page (date, status, pillars, photos, …).
 * - "+ Nieuw" adds a post, meeting or agenda item; every item can be deleted.
 * - "Ongedaan maken" goes back one step; "Alles terugzetten" drops all changes.
 * - "Opslaan" writes everything as one commit (live after 1–2 minutes).
 * - "Kopieer" puts a readable list of the changes on the clipboard, to paste in a chat.
 */
import './editor.css';
import * as store from './store';
import { collections, slugify, toLocalInput, fromLocalInput, today, type Collection, type Field } from './fields';
import { makeRich, makePlain, toHtml } from './rich';
import { readFile, rawUrl, getToken, setToken, checkToken, commit, latestRun, listFolder, type Change } from './github';

const page = {
  file: document.body.dataset.editFile,
  collection: document.body.dataset.editCollection as Collection | undefined,
};

/* ── Small DOM helpers ──────────────────────────────── */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...children: (Node | string | null | undefined | false)[]) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k in el && typeof v !== 'string') (el as any)[k] = v;
    else el.setAttribute(k, String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

function toast(text: string, kind: 'ok' | 'error' | 'info' = 'info', ms = 4000) {
  const t = h('div', { class: `ee-toast ee-toast--${kind}`, role: 'status' }, text);
  document.body.append(t);
  if (ms) setTimeout(() => t.remove(), ms);
  return t;
}

/* ── Loading and changing entries ───────────────────── */
type Loaded = { collection: Collection; original: string | null; parsed: store.Parsed };
const cache = new Map<string, Loaded>();

async function load(path: string, collection: Collection): Promise<Loaded> {
  const pending = store.get(path);
  if (pending) {
    const text = pending.current ?? pending.original ?? '';
    const l = { collection, original: pending.original, parsed: store.parse(text) };
    cache.set(path, l);
    return l;
  }
  const cached = cache.get(path);
  if (cached) return cached;
  const original = await readFile(path);
  if (original === null) throw new Error(`Bestand niet gevonden: ${path}`);
  const l = { collection, original, parsed: store.parse(original) };
  cache.set(path, l);
  return l;
}

function persist(path: string, l: Loaded, step = '') {
  store.put(path, { collection: l.collection, original: l.original, current: store.serialize(l.parsed) }, step);
}

async function setField(path: string, collection: Collection, key: string, value: unknown) {
  const l = await load(path, collection);
  store.setField(l.parsed, key, value);
  persist(path, l, `${path}#${key}`);
  if (path === page.file) reflect(key, value);
}

function isDeleted(path: string) {
  const p = store.get(path);
  return Boolean(p && p.current === null);
}

/* ── Images ─────────────────────────────────────────── */
const UPLOAD_DIR = 'src/assets/media/uploads';
const objectUrls = new Map<string, string>();

/** Repository path of an image value used in a content file. */
function repoPath(value: string, file: string) {
  return new URL(value, `https://x/${file}`).pathname.slice(1);
}

async function imageUrl(value: string, file: string) {
  const path = repoPath(value, file);
  if (objectUrls.has(path)) return objectUrls.get(path)!;
  const blob = await store.getUpload(path).catch(() => undefined);
  if (blob) { const u = URL.createObjectURL(blob); objectUrls.set(path, u); return u; }
  return rawUrl(path);
}

function pickFiles(multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept: 'image/*', multiple });
    input.addEventListener('change', () => resolve([...(input.files ?? [])]));
    input.click();
  });
}

/** Resize to max 2000 px and store as JPEG until it is saved. Returns the value for the content file. */
async function addImage(file: File, entryPath: string) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = h('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.85));
  const stem = slugify(entryPath.split('/').pop()!.replace(/\.md$/, ''));
  const name = `${stem}-${slugify(file.name.replace(/\.[^.]+$/, '')).slice(0, 30)}-${Date.now().toString(36)}.jpg`;
  const path = `${UPLOAD_DIR}/${name}`;
  await store.putUpload(path, blob);
  objectUrls.set(path, URL.createObjectURL(blob));
  return `../../assets/media/uploads/${name}`;
}

/* ── Editing the current page ───────────────────────── */
function reflect(key: string, value: unknown) {
  if (key === 'cover') return renderCover();
  if (key === 'gallery') return renderGallery();
  const el = document.querySelector<HTMLElement>(`[data-edit="${key}"]`);
  if (!el || el === document.activeElement) return;
  if (key === 'title' || key === 'summary') el.textContent = String(value ?? '');
  if (key === 'body') el.innerHTML = toHtml(String(value ?? ''));
}

async function setupPage() {
  if (!page.file || !page.collection) return;
  const { file, collection } = page;
  let l: Loaded;
  try { l = await load(file, collection); } catch (e) { toast(`Kon deze pagina niet laden: ${(e as Error).message}`, 'error', 0); return; }
  const d = store.data(l.parsed);
  const pending = Boolean(store.get(file));

  const title = document.querySelector<HTMLElement>('[data-edit="title"]');
  if (title) {
    if (pending) title.textContent = String(d.title ?? '');
    makePlain(title, (v) => setField(file, collection, 'title', v));
  }
  const summary = document.querySelector<HTMLElement>('[data-edit="summary"]');
  if (summary) {
    if (pending) summary.textContent = String(d.summary ?? '');
    makePlain(summary, (v) => setField(file, collection, 'summary', v), true);
  }
  const body = document.querySelector<HTMLElement>('[data-edit="body"]');
  if (body) {
    body.hidden = false;
    document.querySelector<HTMLElement>('[data-edit-empty]')?.setAttribute('hidden', '');
    if (pending) body.innerHTML = toHtml(l.parsed.body);
    if (!body.textContent?.trim()) body.innerHTML = '<p><br></p>';
    body.dataset.placeholder = 'Typ hier je tekst…';
    makeRich(body, (md) => setField(file, collection, 'body', md));
  }
  renderCover();
  renderGallery();
  if (isDeleted(file)) document.body.classList.add('ee-deleted');
}

async function renderCover() {
  if (!page.file || page.collection !== 'journal') return;
  const file = page.file;
  const l = await load(file, 'journal');
  const cover = store.data(l.parsed).cover as { src?: string; alt?: string } | undefined;
  let box = document.querySelector<HTMLElement>('[data-ee-cover]');
  const figure = document.querySelector<HTMLElement>('[data-edit="cover"]');
  if (!box) {
    box = h('div', { class: 'ee-cover', 'data-ee-cover': '' });
    if (figure) { figure.replaceWith(box); }
    else document.querySelector('[data-edit="body"]')?.before(box);
  }
  box.replaceChildren();
  if (cover?.src) {
    const img = h('img', { alt: cover.alt ?? '' });
    imageUrl(cover.src, file).then((u) => (img.src = u));
    const alt = h('input', { type: 'text', value: cover.alt ?? '', placeholder: 'Beschrijving van de foto (alt-tekst)', class: 'ee-input' });
    alt.addEventListener('change', () => setField(file, 'journal', 'cover', { ...cover, alt: alt.value }));
    box.append(
      img,
      h('div', { class: 'ee-cover__bar' },
        h('button', { type: 'button', class: 'ee-btn', onclick: () => chooseCover() }, 'Andere foto'),
        h('button', { type: 'button', class: 'ee-btn ee-btn--danger', onclick: () => setField(file, 'journal', 'cover', undefined) }, 'Verwijder coverfoto'),
        alt,
      ),
    );
  } else {
    box.append(h('button', { type: 'button', class: 'ee-add', onclick: () => chooseCover() }, '+ Coverfoto toevoegen'));
  }
}

async function chooseCover() {
  if (!page.file) return;
  const [f] = await pickFiles();
  if (!f) return;
  const src = await addImage(f, page.file);
  const l = await load(page.file, 'journal');
  const old = store.data(l.parsed).cover as { alt?: string } | undefined;
  await setField(page.file, 'journal', 'cover', { src, alt: old?.alt || String(store.data(l.parsed).title ?? '') });
}

type GalleryItem = { src: string; alt?: string; caption?: string };

async function renderGallery() {
  if (!page.file || !page.collection || page.collection === 'agenda') return;
  const { file, collection } = page;
  const l = await load(file, collection);
  const items = ((store.data(l.parsed).gallery as GalleryItem[] | undefined) ?? []).slice();
  let box = document.querySelector<HTMLElement>('[data-ee-gallery]');
  if (!box) {
    box = h('section', { class: 'ee-gallery', 'data-ee-gallery': '' });
    const built = document.querySelector<HTMLElement>('.gallery');
    if (built) built.replaceWith(box);
    else document.querySelector('[data-edit="body"]')?.after(box);
  }
  const save = (next: GalleryItem[]) => setField(file, collection, 'gallery', next);
  box.replaceChildren(h('h2', { class: 'mono ee-gallery__title' }, `Foto’s (${items.length})`));
  const grid = h('div', { class: 'ee-gallery__grid' });
  items.forEach((item, i) => {
    const img = h('img', { alt: item.alt ?? '' });
    imageUrl(item.src, file).then((u) => (img.src = u));
    const caption = h('input', { type: 'text', class: 'ee-input', value: item.caption ?? '', placeholder: 'Onderschrift' });
    caption.addEventListener('change', () => { items[i] = { ...item, caption: caption.value || undefined }; save(items); });
    const alt = h('input', { type: 'text', class: 'ee-input', value: item.alt ?? '', placeholder: 'Beschrijving (alt-tekst)' });
    alt.addEventListener('change', () => { items[i] = { ...item, alt: alt.value }; save(items); });
    grid.append(h('figure', { class: 'ee-gallery__item' },
      img,
      h('div', { class: 'ee-gallery__tools' },
        h('button', { type: 'button', class: 'ee-icon', title: 'Naar voor', disabled: i === 0, onclick: () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; save(items); } }, '←'),
        h('button', { type: 'button', class: 'ee-icon', title: 'Naar achter', disabled: i === items.length - 1, onclick: () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; save(items); } }, '→'),
        h('button', { type: 'button', class: 'ee-icon ee-icon--danger', title: 'Verwijder foto', onclick: () => { items.splice(i, 1); save(items); } }, '×'),
      ),
      caption, alt,
    ));
  });
  grid.append(h('button', { type: 'button', class: 'ee-add ee-add--tile', onclick: async () => {
    const files = await pickFiles(true);
    if (!files.length) return;
    const t = toast('Foto’s verwerken…', 'info', 0);
    for (const f of files) items.push({ src: await addImage(f, file), alt: f.name.replace(/\.[^.]+$/, '') });
    t.remove();
    save(items);
  } }, '+ Foto’s toevoegen'));
  box.append(grid);
}

/* ── Panel with all fields ──────────────────────────── */
let panel: HTMLElement | null = null;

function closePanel() { panel?.remove(); panel = null; }

async function openPanel(path: string, collection: Collection, opts: { isNew?: boolean } = {}) {
  closePanel();
  let l: Loaded;
  try { l = await load(path, collection); } catch (e) { toast((e as Error).message, 'error'); return; }
  const def = collections[collection];
  const d = store.data(l.parsed);
  const onPage = path === page.file;
  const form = h('div', { class: 'ee-form' });

  const set = (key: string, value: unknown) => setField(path, collection, key, value);

  for (const f of def.fields) {
    // Title, text, cover and photos are edited directly on the page when the page is open.
    if (onPage && ['body', 'cover', 'gallery'].includes(f.key)) continue;
    form.append(fieldInput(f, d, set, path, collection, () => openPanel(path, collection, opts)));
  }

  const deleted = isDeleted(path);
  panel = h('aside', { class: 'ee-panel', role: 'dialog', 'aria-label': `${def.label} bewerken` },
    h('header', { class: 'ee-panel__head' },
      h('strong', {}, opts.isNew ? `Nieuw: ${def.label}` : `${def.label} bewerken`),
      h('button', { type: 'button', class: 'ee-icon', title: 'Sluiten', onclick: closePanel }, '×'),
    ),
    h('p', { class: 'ee-panel__file mono' }, path.replace('src/content/', '')),
    form,
    h('footer', { class: 'ee-panel__foot' },
      deleted
        ? h('button', { type: 'button', class: 'ee-btn', onclick: () => { restoreEntry(path); openPanel(path, collection, opts); } }, 'Niet verwijderen')
        : h('button', { type: 'button', class: 'ee-btn ee-btn--danger', onclick: () => deleteEntry(path, collection) }, `Verwijder ${def.label.toLowerCase()}`),
      h('button', { type: 'button', class: 'ee-btn ee-btn--primary', onclick: closePanel }, 'Klaar'),
    ),
  );
  document.body.append(panel);
  panel.querySelector<HTMLElement>('input, textarea, select')?.focus();
}

function fieldInput(f: Field, d: Record<string, unknown>, set: (k: string, v: unknown) => Promise<void>, path: string, _collection: Collection, rerender: () => void): HTMLElement {
  const id = `ee-${f.key}`;
  const label = h('label', { for: id, class: 'ee-label' }, f.label, f.required ? h('span', { class: 'ee-req' }, ' *') : null);
  const hint = f.hint ? h('p', { class: 'ee-hint' }, f.hint) : null;
  const wrap = (...c: (Node | null)[]) => h('div', { class: 'ee-field' }, label, ...c, hint);
  const v = d[f.key];

  switch (f.type) {
    case 'text': {
      const i = h('input', { id, type: 'text', class: 'ee-input', value: v == null ? '' : String(v) });
      i.addEventListener('input', () => set(f.key, i.value));
      return wrap(i);
    }
    case 'textarea': {
      const i = h('textarea', { id, class: 'ee-input', rows: 3 }, v == null ? '' : String(v));
      i.addEventListener('input', () => set(f.key, i.value));
      return wrap(i);
    }
    case 'list': {
      const i = h('input', { id, type: 'text', class: 'ee-input', value: Array.isArray(v) ? v.join(', ') : '' });
      i.addEventListener('change', () => set(f.key, i.value.split(',').map((x) => x.trim()).filter(Boolean)));
      return wrap(i);
    }
    case 'date': {
      const i = h('input', { id, type: 'date', class: 'ee-input', value: v ? String(v).slice(0, 10) : '' });
      i.addEventListener('change', () => set(f.key, i.value || undefined));
      return wrap(i);
    }
    case 'datetime': {
      const allDay = Boolean(d.allDay);
      const i = allDay
        ? h('input', { id, type: 'date', class: 'ee-input', value: v ? String(v).slice(0, 10) : '' })
        : h('input', { id, type: 'datetime-local', class: 'ee-input', value: toLocalInput(v) });
      i.addEventListener('change', () => set(f.key, allDay ? i.value || undefined : fromLocalInput(i.value)));
      return wrap(i, h('p', { class: 'ee-hint' }, allDay ? 'Datum' : 'Belgische tijd'));
    }
    case 'bool': {
      const i = h('input', { id, type: 'checkbox', checked: Boolean(v) });
      i.addEventListener('change', async () => {
        await set(f.key, i.checked);
        // Switch the start/end inputs between date and date + time.
        if (f.key === 'allDay') {
          const day = (x: unknown) => (x ? String(x).slice(0, 10) : undefined);
          if (i.checked) { await set('start', day(d.start) ?? today()); if (d.end) await set('end', day(d.end)); }
          else { await set('start', fromLocalInput(`${day(d.start) ?? today()}T09:00`)); if (d.end) await set('end', fromLocalInput(`${day(d.end)}T17:00`)); }
          rerender();
        }
      });
      return h('div', { class: 'ee-field ee-field--inline' }, i, label);
    }
    case 'select': {
      const i = h('select', { id, class: 'ee-input' }, h('option', { value: '' }, '—'), ...f.options.map((o) => h('option', { value: o.value, selected: o.value === v }, o.label)));
      i.addEventListener('change', () => set(f.key, i.value || undefined));
      return wrap(i);
    }
    case 'multi': {
      const selected = new Set(Array.isArray(v) ? (v as string[]) : []);
      const extra = [...selected].filter((s) => !f.options.some((o) => o.value === s)).map((s) => ({ value: s, label: s }));
      const box = h('div', { class: 'ee-chips', id });
      for (const o of [...f.options, ...extra]) {
        const b = h('button', { type: 'button', class: 'ee-chip', 'aria-pressed': String(selected.has(o.value)) }, o.label);
        b.addEventListener('click', () => {
          selected.has(o.value) ? selected.delete(o.value) : selected.add(o.value);
          b.setAttribute('aria-pressed', String(selected.has(o.value)));
          set(f.key, [...f.options, ...extra].map((x) => x.value).filter((x) => selected.has(x)));
        });
        box.append(b);
      }
      return wrap(box);
    }
    case 'image': {
      const img = v as { src?: string; alt?: string } | undefined;
      const box = h('div', { class: 'ee-imagefield', id });
      if (img?.src) {
        const el = h('img', { alt: '' });
        imageUrl(img.src, path).then((u) => (el.src = u));
        const alt = h('input', { type: 'text', class: 'ee-input', value: img.alt ?? '', placeholder: 'Beschrijving (alt-tekst)' });
        alt.addEventListener('change', () => set(f.key, { ...img, alt: alt.value }));
        box.append(el, alt, h('button', { type: 'button', class: 'ee-btn ee-btn--danger', onclick: async () => { await set(f.key, undefined); rerender(); } }, 'Verwijder'));
      }
      box.append(h('button', { type: 'button', class: 'ee-btn', onclick: async () => {
        const [file] = await pickFiles();
        if (!file) return;
        await set(f.key, { src: await addImage(file, path), alt: img?.alt || String(d.title ?? '') });
        rerender();
      } }, img?.src ? 'Andere foto' : '+ Foto kiezen'));
      return wrap(box);
    }
    case 'gallery': {
      const items = ((v as GalleryItem[] | undefined) ?? []).slice();
      const box = h('div', { class: 'ee-minigallery', id });
      items.forEach((item, i) => {
        const el = h('img', { alt: '' });
        imageUrl(item.src, path).then((u) => (el.src = u));
        box.append(h('figure', {}, el, h('button', { type: 'button', class: 'ee-icon ee-icon--danger', title: 'Verwijder foto', onclick: async () => { items.splice(i, 1); await set(f.key, items); rerender(); } }, '×')));
      });
      box.append(h('button', { type: 'button', class: 'ee-add ee-add--tile', onclick: async () => {
        const files = await pickFiles(true);
        for (const file of files) items.push({ src: await addImage(file, path), alt: file.name.replace(/\.[^.]+$/, '') });
        if (files.length) { await set(f.key, items); rerender(); }
      } }, '+ Foto’s'));
      return wrap(box);
    }
    case 'links': {
      const items = ((v as { label: string; url: string }[] | undefined) ?? []).slice();
      const box = h('div', { class: 'ee-links', id });
      const save = () => set(f.key, items.filter((x) => x && (x.label || x.url)));
      const addRow = (item: { label: string; url: string }, i: number) => {
        const lab = h('input', { type: 'text', class: 'ee-input', value: item.label, placeholder: 'Naam' });
        const url = h('input', { type: 'url', class: 'ee-input', value: item.url, placeholder: 'https://…' });
        lab.addEventListener('change', () => { items[i] = { ...items[i], label: lab.value }; save(); });
        url.addEventListener('change', () => { items[i] = { ...items[i], url: url.value }; save(); });
        const row = h('div', { class: 'ee-links__row' }, lab, url, h('button', { type: 'button', class: 'ee-icon ee-icon--danger', title: 'Verwijder link', onclick: () => { items[i] = undefined as never; row.remove(); save(); } }, '×'));
        box.insertBefore(row, add);
        return lab;
      };
      const add = h('button', { type: 'button', class: 'ee-btn', onclick: () => { items.push({ label: '', url: '' }); addRow(items[items.length - 1], items.length - 1).focus(); } }, '+ Link');
      box.append(add);
      items.forEach(addRow);
      return wrap(box);
    }
    case 'richtext': {
      const el = h('div', { id, class: 'ee-richfield prose' });
      el.innerHTML = toHtml(d.body !== undefined ? String(d.body) : '') || '<p><br></p>';
      return wrap(el);
    }
  }
}

// Rich text fields in the panel are activated after they are in the document.
new MutationObserver(() => {
  document.querySelectorAll<HTMLElement>('.ee-richfield:not([contenteditable])').forEach((el) => {
    const p = panel?.querySelector('.ee-panel__file')?.textContent;
    if (!p) return;
    const path = `src/content/${p}`;
    const collection = path.split('/')[2] as Collection;
    makeRich(el, (md) => setField(path, collection, 'body', md));
  });
}).observe(document.body, { childList: true, subtree: true });

/* ── New, delete, drafts ────────────────────────────── */
async function createEntry(collection: Collection) {
  const def = collections[collection];
  const title = prompt(`Titel van ${collection === 'agenda' ? 'het nieuwe agenda-item' : collection === 'meetings' ? 'de nieuwe meeting' : 'de nieuwe post'}:`);
  if (!title?.trim()) return;
  const data: Record<string, unknown> = { ...def.defaults(), title: title.trim() };
  const day = String(data.date ?? data.start ?? today()).slice(0, 10);
  let name = collection === 'meetings' ? `${slugify(title)}-${day}` : slugify(title);
  const taken = (n: string) => Boolean(store.get(`${def.folder}/${n}.md`));
  let n = 2;
  const stem = name;
  while (taken(name)) name = `${stem}-${n++}`;
  const path = `${def.folder}/${name}.md`;
  store.put(path, { collection, original: null, current: store.serialize(store.create(data)) });
  cache.delete(path);
  await openPanel(path, collection, { isNew: true });
  if (collection === 'journal') toast('Nieuwe posts staan op Draft. Zet de status op Published om ze te tonen.', 'info', 6000);
}

async function deleteEntry(path: string, collection: Collection) {
  const l = await load(path, collection);
  const title = String(store.data(l.parsed).title ?? path);
  if (!confirm(`“${title}” verwijderen? Dit gebeurt pas als je op Opslaan klikt, en je kan het nog ongedaan maken.`)) return;
  if (l.original === null) store.remove(path);
  else store.put(path, { collection, original: l.original, current: null });
  cache.delete(path);
  closePanel();
  if (path === page.file) document.body.classList.add('ee-deleted');
  document.querySelectorAll(`[data-edit-file="${path}"]`).forEach((el) => el.classList.add('ee-row-deleted'));
  toast(`“${title}” wordt verwijderd bij Opslaan.`, 'info');
}

function restoreEntry(path: string) {
  const p = store.get(path);
  if (!p || p.original === null) return;
  store.remove(path);
  cache.delete(path);
  document.body.classList.remove('ee-deleted');
  document.querySelectorAll(`[data-edit-file="${path}"]`).forEach((el) => el.classList.remove('ee-row-deleted'));
}

async function openDrafts() {
  closePanel();
  const list = h('ul', { class: 'ee-drafts' }, h('li', { class: 'ee-hint' }, 'Laden…'));
  panel = h('aside', { class: 'ee-panel', role: 'dialog', 'aria-label': 'Concepten' },
    h('header', { class: 'ee-panel__head' }, h('strong', {}, 'Concepten (niet zichtbaar op de site)'), h('button', { type: 'button', class: 'ee-icon', onclick: closePanel }, '×')),
    list,
  );
  document.body.append(panel);
  try {
    const files = (await listFolder('src/content/journal')).filter((f) => f.endsWith('.md'));
    const pendingNew = Object.entries(store.all()).filter(([, v]) => v.original === null && v.collection === 'journal').map(([p]) => p);
    const items: HTMLElement[] = [];
    for (const f of [...new Set([...files, ...pendingNew])]) {
      const l = await load(f, 'journal').catch(() => null);
      if (!l) continue;
      const d = store.data(l.parsed);
      if (d.status !== 'Draft') continue;
      items.push(h('li', {}, h('button', { type: 'button', class: 'ee-link', onclick: () => openPanel(f, 'journal') }, String(d.title ?? f)), h('span', { class: 'ee-hint' }, ` ${String(d.date ?? '').slice(0, 10)}`)));
    }
    list.replaceChildren(...(items.length ? items : [h('li', { class: 'ee-hint' }, 'Geen concepten.')]));
  } catch (e) {
    list.replaceChildren(h('li', { class: 'ee-hint' }, `Kon de concepten niet laden: ${(e as Error).message}`));
  }
}

/* ── Copy changes as text ───────────────────────────── */
function show(v: unknown) {
  if (v === undefined) return '(leeg)';
  return typeof v === 'string' ? `"${v}"` : JSON.stringify(v);
}

async function changesAsText() {
  const pending = store.all();
  const uploads = await store.uploadKeys();
  const lines: string[] = [`Wijzigingen procesblog (bewerkmodus), ${new Date().toLocaleString('nl-BE')}`, ''];
  for (const [path, p] of Object.entries(pending)) {
    if (p.current === null) { lines.push(`## VERWIJDEREN: ${path}`, ''); continue; }
    if (p.original === null) { lines.push(`## NIEUW BESTAND: ${path}`, '```md', p.current.trim(), '```', ''); continue; }
    const a = store.parse(p.original);
    const b = store.parse(p.current);
    const da = store.data(a);
    const db = store.data(b);
    lines.push(`## AANGEPAST: ${path}`);
    for (const k of new Set([...Object.keys(da), ...Object.keys(db)])) {
      if (JSON.stringify(da[k]) !== JSON.stringify(db[k])) lines.push(`- ${k}: ${show(da[k])} → ${show(db[k])}`);
    }
    if (a.body.trim() !== b.body.trim()) lines.push('- tekst (body), nieuwe versie:', '```md', b.body.trim(), '```');
    lines.push('');
  }
  const used = uploads.filter((u) => Object.values(pending).some((p) => p.current?.includes(u.split('/').pop()!)));
  if (used.length) lines.push('## FOTO’S', 'Deze foto’s zitten niet in deze tekst. Sleep ze mee in de chat, of klik op Opslaan om ze te bewaren:', ...used.map((u) => `- ${u}`));
  return lines.join('\n');
}

/* ── Save ───────────────────────────────────────────── */
async function askToken(): Promise<boolean> {
  return new Promise((resolve) => {
    const input = h('input', { type: 'password', class: 'ee-input', placeholder: 'github_pat_…', autocomplete: 'off' });
    const msg = h('p', { class: 'ee-hint' });
    const dlg = h('div', { class: 'ee-modal', role: 'dialog', 'aria-label': 'GitHub-token' },
      h('div', { class: 'ee-modal__box' },
        h('strong', {}, 'Eenmalig: GitHub-token'),
        h('p', {}, 'Om op te slaan heb ik een token nodig met schrijfrechten op deze repository. Die blijft enkel in deze browser.'),
        h('ol', { class: 'ee-steps' },
          h('li', {}, 'Open ', h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'github.com › nieuwe fine-grained token'), '.'),
          h('li', {}, 'Repository access: Only select repositories › energy-never-dies.'),
          h('li', {}, 'Permissions › Contents: Read and write. Vervaldatum: na de jury.'),
          h('li', {}, 'Generate token, kopieer en plak hieronder.'),
        ),
        input, msg,
        h('div', { class: 'ee-modal__foot' },
          h('button', { type: 'button', class: 'ee-btn', onclick: () => { dlg.remove(); resolve(false); } }, 'Annuleer'),
          h('button', { type: 'button', class: 'ee-btn ee-btn--primary', onclick: async () => {
            msg.textContent = 'Controleren…';
            const ok = await checkToken(input.value.trim()).catch(() => false);
            if (!ok) { msg.textContent = 'Deze token werkt niet of mag niet schrijven. Kijk de stappen na.'; return; }
            setToken(input.value.trim());
            dlg.remove();
            resolve(true);
          } }, 'Bewaar token'),
        ),
      ),
    );
    document.body.append(dlg);
    input.focus();
  });
}

function validate(): string[] {
  const errors: string[] = [];
  for (const [path, p] of Object.entries(store.all())) {
    if (p.current === null) continue;
    const d = store.data(store.parse(p.current));
    for (const f of collections[p.collection].fields) {
      if (!f.required || f.key === 'body') continue;
      const v = d[f.key];
      if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) errors.push(`${String(d.title || path)}: “${f.label}” is leeg`);
    }
  }
  return errors;
}

async function save() {
  if (!(await store.count())) { toast('Er zijn geen wijzigingen.'); return; }
  const errors = validate();
  if (errors.length) { toast(`Nog niet opgeslagen. ${errors.join(' · ')}`, 'error', 8000); return; }
  if (!getToken() && !(await askToken())) return;
  const busy = toast('Opslaan…', 'info', 0);
  try {
    const pending = store.all();
    // Somebody (or /admin) changed the same file in the meantime?
    for (const [path, p] of Object.entries(pending)) {
      const now = await readFile(path);
      if (p.original === null && now !== null) throw new Error(`Er bestaat al een bestand ${path}. Kies een andere titel.`);
      if (p.original !== null && now !== p.original && !confirm(`${path} is intussen ook op een andere plek aangepast. Toch jouw versie bewaren?`)) throw new Error('Geannuleerd.');
    }
    const changes: Change[] = [];
    const titles: string[] = [];
    for (const [path, p] of Object.entries(pending)) {
      if (p.current === null) changes.push({ path, delete: true });
      else changes.push({ path, text: p.current });
      const d = store.data(store.parse(p.current ?? p.original ?? ''));
      titles.push(String(d.title ?? path.split('/').pop()));
    }
    for (const up of await store.uploadKeys()) {
      const name = up.split('/').pop()!;
      if (!Object.values(pending).some((p) => p.current?.includes(name))) continue;
      const blob = await store.getUpload(up);
      if (!blob) continue;
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      changes.push({ path: up, base64: btoa(bin) });
    }
    const done = await commit(changes, `Edit on site: ${titles.slice(0, 5).join(', ')}${titles.length > 5 ? ', …' : ''}`);
    store.clear();
    cache.clear();
    busy.remove();
    watchDeploy(done.sha);
  } catch (e) {
    busy.remove();
    const m = (e as Error).message;
    if (/401|403/.test(m)) { setToken(''); toast('De token werkt niet meer. Klik opnieuw op Opslaan om een nieuwe in te geven.', 'error', 8000); }
    else toast(`Niet opgeslagen: ${m}`, 'error', 10000);
  }
}

async function watchDeploy(sha: string) {
  const t = toast('Opgeslagen ✓ De site wordt bijgewerkt (1 à 2 minuten)…', 'ok', 0);
  const started = Date.now();
  await new Promise((r) => setTimeout(r, 8000));
  while (Date.now() - started < 6 * 60000) {
    const run = await latestRun();
    // The token may not be allowed to read Actions: then just say it will be live soon.
    if (!run) { t.textContent = 'Opgeslagen ✓ Binnen 1 à 2 minuten staat het live. Herlaad dan de pagina.'; setTimeout(() => t.remove(), 10000); return; }
    if (run.head_sha === sha && run.status === 'completed') {
      t.remove();
      if (run.conclusion === 'success') toast('Live ✓ Herlaad de pagina om het resultaat te zien.', 'ok', 0).append(' ', h('button', { type: 'button', class: 'ee-btn', onclick: () => location.reload() }, 'Herlaad'));
      else toast('Opgeslagen, maar het bijwerken van de site is mislukt. Je vorige versie blijft online.', 'error', 0).append(' ', h('a', { href: run.html_url, target: '_blank', rel: 'noopener' }, 'Bekijk de fout'));
      return;
    }
    await new Promise((r) => setTimeout(r, 10000));
  }
  t.remove();
}

/* ── Toolbar ────────────────────────────────────────── */
function toolbar() {
  const count = h('span', { class: 'ee-count mono' }, '');
  const undoBtn = h('button', { type: 'button', class: 'ee-btn', title: 'Ongedaan maken (Ctrl/Cmd + Shift + Z)', onclick: () => doUndo() }, '↶ Ongedaan');
  const menu = h('div', { class: 'ee-menu', hidden: true },
    h('button', { type: 'button', onclick: () => { menu.hidden = true; createEntry('journal'); } }, 'Blogpost'),
    h('button', { type: 'button', onclick: () => { menu.hidden = true; createEntry('meetings'); } }, 'Meeting'),
    h('button', { type: 'button', onclick: () => { menu.hidden = true; createEntry('agenda'); } }, 'Agenda-item'),
  );
  const more = h('div', { class: 'ee-menu ee-menu--right', hidden: true },
    h('button', { type: 'button', onclick: () => { more.hidden = true; openDrafts(); } }, 'Concepten (drafts)'),
    h('button', { type: 'button', onclick: async () => {
      more.hidden = true;
      if (!(await store.count())) { toast('Er zijn geen wijzigingen.'); return; }
      if (confirm('Alle wijzigingen die nog niet opgeslagen zijn weggooien?')) { store.clear(); location.reload(); }
    } }, 'Alles terugzetten'),
    h('button', { type: 'button', onclick: () => { more.hidden = true; setToken(''); toast('Token vergeten in deze browser.'); } }, 'Token vergeten'),
    h('button', { type: 'button', onclick: async () => {
      if ((await store.count()) && !confirm('Je hebt nog niet opgeslagen. Je wijzigingen blijven bewaard in deze browser. Bewerkmodus toch uitzetten?')) return;
      localStorage.removeItem('end-edit');
      location.href = location.pathname;
    } }, 'Bewerkmodus uit'),
  );
  const bar = h('div', { class: 'ee-bar', role: 'toolbar', 'aria-label': 'Bewerkmodus' },
    h('span', { class: 'ee-bar__label mono' }, '● Bewerken'),
    count,
    page.file ? h('button', { type: 'button', class: 'ee-btn', onclick: () => openPanel(page.file!, page.collection!) }, 'Gegevens') : null,
    h('span', { class: 'ee-menuwrap' },
      h('button', { type: 'button', class: 'ee-btn', onclick: () => { more.hidden = true; menu.hidden = !menu.hidden; } }, '+ Nieuw'),
      menu,
    ),
    undoBtn,
    h('button', { type: 'button', class: 'ee-btn', onclick: async () => {
      if (!(await store.count())) { toast('Er zijn geen wijzigingen.'); return; }
      await navigator.clipboard.writeText(await changesAsText());
      toast('Gekopieerd. Plak het in de chat met Claude.', 'ok');
    } }, 'Kopieer'),
    h('button', { type: 'button', class: 'ee-btn ee-btn--primary', onclick: save }, 'Opslaan'),
    h('span', { class: 'ee-menuwrap' },
      h('button', { type: 'button', class: 'ee-btn ee-btn--ghost', title: 'Meer', onclick: () => { menu.hidden = true; more.hidden = !more.hidden; } }, '⋯'),
      more,
    ),
  );
  document.body.append(bar);
  document.body.classList.add('ee-on');
  const update = async () => {
    const n = await store.count();
    count.textContent = n ? `${n} niet opgeslagen` : 'Alles opgeslagen';
    count.classList.toggle('ee-count--dirty', n > 0);
    undoBtn.disabled = !store.canUndo();
  };
  store.onChange(update);
  update();
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    if (e.key === 'Escape') closePanel();
  });
}

function doUndo() {
  if (!store.undo()) { toast('Niets meer om ongedaan te maken.'); return; }
  cache.clear();
  // Re-render from the restored state.
  sessionStorage.setItem('end-edit-scroll', String(window.scrollY));
  location.reload();
}

/* ── Agenda rows and lists ──────────────────────────── */
function rowButtons() {
  document.querySelectorAll<HTMLElement>('[data-edit-file]').forEach((row) => {
    if (row === document.body || row.querySelector('.ee-rowtools')) return;
    const path = row.dataset.editFile!;
    const collection = path.split('/')[2] as Collection;
    if (isDeleted(path)) row.classList.add('ee-row-deleted');
    row.classList.add('ee-row');
    row.append(h('span', { class: 'ee-rowtools' },
      h('button', { type: 'button', class: 'ee-icon', title: 'Bewerk', onclick: (e: Event) => { e.preventDefault(); openPanel(path, collection); } }, '✎'),
      h('button', { type: 'button', class: 'ee-icon ee-icon--danger', title: 'Verwijder', onclick: (e: Event) => { e.preventDefault(); deleteEntry(path, collection); } }, '×'),
    ));
  });
}

/* ── Start ──────────────────────────────────────────── */
toolbar();
setupPage();
rowButtons();
const y = sessionStorage.getItem('end-edit-scroll');
if (y) { sessionStorage.removeItem('end-edit-scroll'); requestAnimationFrame(() => window.scrollTo(0, Number(y))); }
