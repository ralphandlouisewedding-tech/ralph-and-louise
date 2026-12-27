import { el, calm } from './util.js';
export const picture = (item, props = {}) => el('div', { class: 'photo', ...props }, el('img', { src: item.photo, alt: item.alt || item.title || '', draggable: 'false', style: item.at && `object-position:${item.at}` }));

// Pictures settle and words rise once, as they first come into view.
const seen = new IntersectionObserver(list => {
  for (const e of list) if (e.isIntersecting) { e.target.classList.remove('wait'); seen.unobserve(e.target); }
}, { rootMargin: '0px 0px -12% 0px' });
export function settle(root) {
  if (calm) return;
  for (const n of root.querySelectorAll('.photo,.words')) {
    if (n.getBoundingClientRect().top < innerHeight) continue;
    n.classList.add('wait');
    seen.observe(n);
  }
}
