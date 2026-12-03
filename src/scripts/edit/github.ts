/**
 * Minimal GitHub API client for the edit mode.
 * Reads files and writes all changes as one commit on `main` (Git Data API).
 * The token is kept in this browser only (localStorage) and is never sent anywhere else.
 */
export const REPO = 'MauroVangheluwe/energy-never-dies';
export const BRANCH = 'main';
const API = `https://api.github.com/repos/${REPO}`;
const TOKEN_KEY = 'end-edit-token';

export const getToken = () => localStorage.getItem(TOKEN_KEY) ?? '';
export const setToken = (t: string) => (t ? localStorage.setItem(TOKEN_KEY, t.trim()) : localStorage.removeItem(TOKEN_KEY));

async function api(path: string, init: RequestInit = {}, token = getToken()) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });
  return res;
}

async function json(path: string, init: RequestInit = {}) {
  const res = await api(path, init);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

/** Checks that a token can write to the repository. */
export async function checkToken(token: string) {
  const res = await api('', {}, token);
  if (!res.ok) return false;
  const repo = await res.json();
  return Boolean(repo.permissions?.push);
}

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

/** Current text of a file on `main`, or null when it does not exist. */
export async function readFile(path: string): Promise<string | null> {
  if (getToken()) {
    const res = await api(`/contents/${encodePath(path)}?ref=${BRANCH}`, { headers: { Accept: 'application/vnd.github.raw' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    return res.text();
  }
  // Without a token: the public raw file (can be a few minutes behind).
  const res = await fetch(rawUrl(path), { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.text();
}

export const rawUrl = (path: string) => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${encodePath(path)}`;

/** List the files in a folder. */
export async function listFolder(path: string): Promise<string[]> {
  const items = await json(`/contents/${encodePath(path)}?ref=${BRANCH}`);
  return (items as { path: string; type: string }[]).filter((i) => i.type === 'file').map((i) => i.path);
}

export type Change =
  | { path: string; text: string }
  | { path: string; base64: string }
  | { path: string; delete: true };

/** Write all changes as one commit on main. Returns the commit URL. */
export async function commit(changes: Change[], message: string) {
  const ref = await json(`/git/ref/heads/${BRANCH}`);
  const parent = ref.object.sha as string;
  const parentCommit = await json(`/git/commits/${parent}`);
  const tree: unknown[] = [];
  for (const c of changes) {
    if ('delete' in c) tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null });
    else if ('text' in c) tree.push({ path: c.path, mode: '100644', type: 'blob', content: c.text });
    else {
      const blob = await json('/git/blobs', { method: 'POST', body: JSON.stringify({ content: c.base64, encoding: 'base64' }) });
      tree.push({ path: c.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
  }
  const newTree = await json('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree }) });
  const newCommit = await json('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [parent] }) });
  await json(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: newCommit.sha }) });
  return { sha: newCommit.sha as string, url: newCommit.html_url as string };
}

/** Status of the latest deploy run (for the "live in a moment" message). */
export async function latestRun(): Promise<{ status: string; conclusion: string | null; html_url: string; head_sha: string } | null> {
  const data = await json(`/actions/runs?branch=${BRANCH}&per_page=1`).catch(() => null);
  return data?.workflow_runs?.[0] ?? null;
}
