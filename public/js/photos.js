// One wide photograph, then a row of prints. Touch a print to straighten it, press to see it whole.
import { el } from './util.js';
import { picture } from './picture.js';

const TILT = [-3.2, 2.1, -1.4, 3, -2.3];
export default function photos(root, cfg) {
  const big = el('img', { alt: '' }), view = el('dialog', { 'aria-label': 'Photograph' }, big, el('button', { type: 'button', onclick: () => view.close() }, 'Close'));
  view.addEventListener('click', e => { if (e.target === view) view.close(); });
  const open = p => { big.src = p.photo; big.alt = p.alt; view.showModal(); };
  root.append(el('button', { type: 'button', class: 'wide', 'aria-label': 'Open: ' + cfg.photos.wide.alt, onclick: () => open(cfg.photos.wide) }, picture(cfg.photos.wide)),
    el('div', { class: 'prints' }, cfg.photos.prints.map((p, i) => el('button', { type: 'button', class: 'print words', 'aria-label': 'Open: ' + p.alt, style: `--tilt:${TILT[i % 5]}deg;--late:${i * 90}ms`, onclick: () => open(p) },
      el('span', {}, el('i', {}, el('img', { src: p.photo, alt: '', draggable: 'false', loading: 'lazy', style: `object-position:${p.at || '50% 50%'};transform-origin:${p.at || '50% 50%'};scale:${p.zoom || 1}` })))))), view);
}
