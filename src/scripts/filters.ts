/**
 * Client-side filtering for lists rendered at build time.
 * - Search: every word must appear in the item's data-search text.
 * - Chip groups: OR within a group, AND between groups.
 * - Selects: exact match.
 * - State is synced to the URL query string.
 */
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initFilters() {
  document.querySelectorAll<HTMLElement>('[data-filters]').forEach((root) => {
    if (root.dataset.ready) return;
    root.dataset.ready = 'true';
    const found = document.getElementById(root.dataset.target!);
    if (!found) return;
    const list: HTMLElement = found;
    const items = [...list.querySelectorAll<HTMLElement>('[data-filter-item]')];
    const groups = [...root.querySelectorAll<HTMLElement>('[data-filter-group]')];
    const selects = [...root.querySelectorAll<HTMLSelectElement>('[data-filter-select]')];
    const search = root.querySelector<HTMLInputElement>('[data-filter-search]');
    const count = root.querySelector<HTMLElement>('[data-filter-count]');
    const reset = root.querySelector<HTMLButtonElement>('[data-filter-reset]');
    const empty = document.querySelector<HTMLElement>(`[data-filter-empty="${root.dataset.target}"]`);
    const noun = root.dataset.noun ?? 'items';

    // Restore state from the URL.
    const params = new URLSearchParams(location.search);
    groups.forEach((b) => {
      const values = params.getAll(b.dataset.filterGroup!);
      if (values.includes(b.dataset.value!)) b.setAttribute('aria-pressed', 'true');
    });
    selects.forEach((s) => { s.value = params.get(s.dataset.filterSelect!) ?? ''; });
    if (search) search.value = params.get('q') ?? '';

    function state() {
      const chips: Record<string, string[]> = {};
      groups.filter((b) => b.getAttribute('aria-pressed') === 'true').forEach((b) => {
        (chips[b.dataset.filterGroup!] ??= []).push(b.dataset.value!);
      });
      const sel: Record<string, string> = {};
      selects.forEach((s) => { if (s.value) sel[s.dataset.filterSelect!] = s.value; });
      const q = (search?.value ?? '').trim().toLowerCase();
      return { chips, sel, q };
    }

    function apply(animate = true) {
      const { chips, sel, q } = state();
      const words = q.split(/\s+/).filter(Boolean);
      let shown = 0;
      items.forEach((item) => {
        const okChips = Object.entries(chips).every(([name, values]) => {
          const have = (item.dataset[name] ?? '').split(' ');
          return values.some((v) => have.includes(v));
        });
        const okSel = Object.entries(sel).every(([name, v]) => (item.dataset[name] ?? '').split(' ').includes(v));
        const text = item.dataset.search ?? item.textContent?.toLowerCase() ?? '';
        const okSearch = words.every((w) => text.includes(w));
        const visible = okChips && okSel && okSearch;
        const wasHidden = item.hidden;
        item.hidden = !visible;
        if (visible) shown++;
        if (visible && wasHidden && animate && !reduced()) {
          item.style.opacity = '1';
          item.style.transform = 'none';
          item.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2,0.7,0.1,1)' });
        }
      });
      // Hide group headings (e.g. months) without visible items below them.
      let heading: HTMLElement | null = null;
      let headingHasItems = false;
      [...list.children].forEach((el) => {
        const node = el as HTMLElement;
        if (node.hasAttribute('data-filter-heading')) {
          if (heading) heading.hidden = !headingHasItems;
          heading = node; headingHasItems = false;
        } else if (node.hasAttribute('data-filter-item') && !node.hidden) headingHasItems = true;
      });
      if (heading) (heading as HTMLElement).hidden = !headingHasItems;
      if (count) count.textContent = shown === items.length ? `${items.length} ${noun}` : `Showing ${shown} of ${items.length} ${noun}`;
      if (empty) empty.hidden = shown !== 0;
      const active = Object.keys(chips).length > 0 || Object.keys(sel).length > 0 || q.length > 0;
      if (reset) reset.hidden = !active;
      // URL
      const next = new URLSearchParams();
      Object.entries(chips).forEach(([k, vs]) => vs.forEach((v) => next.append(k, v)));
      Object.entries(sel).forEach(([k, v]) => next.set(k, v));
      if (q) next.set('q', q);
      const qs = next.toString();
      history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
    }

    groups.forEach((b) => b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      apply();
    }));
    selects.forEach((s) => s.addEventListener('change', () => apply()));
    search?.addEventListener('input', () => apply());
    reset?.addEventListener('click', () => {
      groups.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      selects.forEach((s) => (s.value = ''));
      if (search) search.value = '';
      apply();
    });
    apply(false);
  });
}
