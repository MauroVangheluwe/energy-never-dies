/**
 * Build an internal URL that respects the base path (e.g. /repo-name/ on GitHub Pages).
 * Always use this for internal links and files in /public.
 */
export function href(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (/^(https?:|mailto:|#)/.test(path)) return path;
  const clean = path.replace(/^\//, '');
  return `${base}/${clean}`;
}

/** True when `current` is (inside) the section `path`. */
export function isActive(current: string, path: string): boolean {
  const c = current.replace(/\/$/, '') + '/';
  const p = href(path).replace(/\/$/, '') + '/';
  return c.startsWith(p);
}
