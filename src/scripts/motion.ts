/**
 * Motion, inspired by the Capita Selecta demos: short, functional transitions.
 * - Display titles slide up line by line.
 * - Elements with [data-reveal] fade up when they scroll into view (staggered in batches).
 * - Bars with [data-bar] grow from zero.
 * Nothing runs when the visitor prefers reduced motion. Pages are full page loads
 * (with native view transitions), so there is no router state to clean up.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function run() {
  if (reduced || !root.classList.contains('motion')) {
    root.classList.remove('motion');
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  root.classList.add('motion-ready');

  gsap.to('.reveal-line > span', {
    y: 0,
    duration: 0.9,
    ease: 'expo.out',
    stagger: 0.08,
    delay: 0.05,
  });

  gsap.set('[data-reveal]', { opacity: 0, y: 24 });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 92%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06, overwrite: true }),
  });

  document.querySelectorAll<HTMLElement>('[data-bar]').forEach((bar) => {
    const vertical = bar.dataset.bar === 'y';
    gsap.from(bar, {
      [vertical ? 'scaleY' : 'scaleX']: 0,
      transformOrigin: vertical ? 'bottom' : 'left',
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: { trigger: bar, start: 'top 95%', once: true },
    });
  });

  // Filtering changes the page height.
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-filters], [data-view-toggle]')) requestAnimationFrame(() => ScrollTrigger.refresh());
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
else run();
