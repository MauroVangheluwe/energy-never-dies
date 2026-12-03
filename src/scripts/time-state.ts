/**
 * The site is static, so "upcoming" and "past" must be decided in the browser,
 * otherwise they would be frozen at build time.
 *
 * - [data-when="ISO date"] (+ optional data-until) gets data-state="past" | "now" | "upcoming".
 * - [data-upcoming-list] shows only upcoming items; data-limit limits the count.
 * - [data-countdown="ISO date"] shows the number of days left.
 * - [data-progress-from][data-progress-to] sets --progress (0–1) and the text of [data-progress-text].
 */
const now = Date.now();
const DAY = 86400000;

function endOf(el: HTMLElement) {
  const until = el.dataset.until ?? el.dataset.when!;
  const t = new Date(until).getTime();
  // All-day dates (YYYY-MM-DD) last until the end of that day.
  return /^\d{4}-\d{2}-\d{2}$/.test(until) ? t + DAY : t;
}

document.querySelectorAll<HTMLElement>('[data-when]').forEach((el) => {
  const start = new Date(el.dataset.when!).getTime();
  const end = endOf(el);
  el.dataset.state = end < now ? 'past' : start <= now ? 'now' : 'upcoming';
});

document.querySelectorAll<HTMLElement>('[data-upcoming-list]').forEach((list) => {
  const limit = Number(list.dataset.limit ?? Infinity);
  let shown = 0;
  list.querySelectorAll<HTMLElement>('[data-when]').forEach((el) => {
    const visible = el.dataset.state !== 'past' && shown < limit;
    el.hidden = !visible;
    if (visible) shown++;
  });
  const empty = list.parentElement?.querySelector<HTMLElement>('[data-upcoming-empty]');
  if (empty) empty.hidden = shown > 0;
});

document.querySelectorAll<HTMLElement>('[data-countdown]').forEach((el) => {
  const days = Math.ceil((new Date(el.dataset.countdown!).getTime() - now) / DAY);
  el.textContent = days > 1 ? `${days} days` : days === 1 ? '1 day' : days === 0 ? 'today' : 'done';
});

document.querySelectorAll<HTMLElement>('[data-progress-from]').forEach((el) => {
  const from = new Date(el.dataset.progressFrom!).getTime();
  const to = new Date(el.dataset.progressTo!).getTime();
  const p = Math.min(1, Math.max(0, (now - from) / (to - from)));
  el.style.setProperty('--progress', String(p));
  const text = el.querySelector<HTMLElement>('[data-progress-text]');
  if (text) text.textContent = `${Math.round(p * 100)}%`;
});
