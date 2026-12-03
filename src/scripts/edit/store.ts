/**
 * Pending changes, kept in localStorage until they are saved or copied.
 * Every entry is stored as full file text: the original (as loaded) and the current version.
 * Images that still have to be uploaded are kept in IndexedDB (they can be large).
 */
import YAML from 'yaml';
import type { Collection } from './fields';

export type Pending = {
  collection: Collection;
  /** Text as it was on GitHub when editing started; null for a new file. */
  original: string | null;
  /** Current text; null when the file will be deleted. */
  current: string | null;
};

const KEY = 'end-edit-pending';
const listeners = new Set<() => void>();

export function all(): Record<string, Pending> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}
function write(p: Record<string, Pending>, step = '') {
  remember(step);
  localStorage.setItem(KEY, JSON.stringify(p));
  listeners.forEach((l) => l());
}

/* ── Undo ────────────────────────────────────────────── */
// Every change stores the previous state. Quick successive changes (typing) count as one step.
const HISTORY = 'end-edit-history';
let lastSnap = 0;
let lastStep = '';
function history(): string[] {
  try { return JSON.parse(sessionStorage.getItem(HISTORY) ?? '[]'); } catch { return []; }
}
function remember(step: string) {
  const now = Date.now();
  // Typing in the same field counts as one step.
  if (step && step === lastStep && now - lastSnap < 2000) { lastSnap = now; return; }
  lastSnap = now;
  lastStep = step;
  const h = history();
  h.push(localStorage.getItem(KEY) ?? '{}');
  try { sessionStorage.setItem(HISTORY, JSON.stringify(h.slice(-50))); } catch { /* full: skip */ }
}
export const canUndo = () => history().length > 0;
/** Go back one step. Returns false when there is nothing to undo. */
export function undo() {
  const h = history();
  const prev = h.pop();
  if (prev === undefined) return false;
  sessionStorage.setItem(HISTORY, JSON.stringify(h));
  lastSnap = 0;
  lastStep = '';
  localStorage.setItem(KEY, prev);
  listeners.forEach((l) => l());
  return true;
}
export const clearHistory = () => sessionStorage.removeItem(HISTORY);
export const onChange = (fn: () => void) => listeners.add(fn);

export function get(path: string): Pending | undefined { return all()[path]; }

export function put(path: string, p: Pending, step = '') {
  const list = all();
  // Back to the original (and not new): nothing to save for this file.
  if (p.original !== null && p.current === p.original) delete list[path];
  else list[path] = p;
  write(list, step);
}

export function remove(path: string) { const list = all(); delete list[path]; write(list); }
export function clear() { write({}); clearUploads(); clearHistory(); }

/** Number of files with changes, plus pending uploads. */
export async function count() { return Object.keys(all()).length + (await uploadKeys()).length; }

/* ── Frontmatter ─────────────────────────────────────── */

export type Parsed = { doc: YAML.Document; body: string };

export function parse(text: string): Parsed {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { doc: new YAML.Document({}), body: text };
  return { doc: YAML.parseDocument(m[1]), body: m[2] };
}

export function serialize({ doc, body }: Parsed) {
  const fm = doc.toString({ lineWidth: 0 }).replace(/\n*$/, '\n');
  const b = body.trim() ? `\n${body.trim()}\n` : '';
  return `---\n${fm}---\n${b}`;
}

export const create = (data: Record<string, unknown>, body = ''): Parsed => ({ doc: new YAML.Document(data), body });

export const data = (p: Parsed) => (p.doc.toJS() ?? {}) as Record<string, unknown>;

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => x === '' || x == null));

/** Set (or remove, when empty) one field. */
export function setField(p: Parsed, key: string, value: unknown) {
  if (key === 'body') { p.body = String(value ?? ''); return; }
  // Lists that the schema expects are kept as [] so the layout stays predictable.
  if (isEmpty(value) && !['pillars', 'themes', 'participants'].includes(key)) {
    if (p.doc.has(key)) p.doc.delete(key);
    return;
  }
  p.doc.set(key, p.doc.createNode(value));
}

/* ── Uploads (IndexedDB) ─────────────────────────────── */

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('end-edit', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('uploads');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const r = fn(d.transaction('uploads', mode).objectStore('uploads'));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export const putUpload = (path: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, path)).then(() => listeners.forEach((l) => l()));
export const getUpload = (path: string) => tx<Blob | undefined>('readonly', (s) => s.get(path));
export const uploadKeys = () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String)).catch(() => [] as string[]);
export const deleteUpload = (path: string) => tx('readwrite', (s) => s.delete(path));
function clearUploads() { tx('readwrite', (s) => s.clear()).catch(() => {}); }
