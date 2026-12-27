import { el } from './util.js';

// Dark and grey colours hang as suiting wool, ties as silk, everything else as satin. The pictures are only light and shadow; the colour is the couple's.
const COUNT = { satin: 3, silk: 2, wool: 2 };
function kind({ name, color }) {
  if (/\bties?\b/i.test(name)) return 'silk';
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), top = Math.max(...rgb), low = Math.min(...rgb);
  return top < 130 && top - low < 24 ? 'wool' : 'satin';
}
export default function dress(root, cfg) {
  const seen = {};
  const cloth = f => {
    const k = kind(f), n = (seen[k] = (seen[k] ?? -1) + 1) % COUNT[k];
    return el('li', {}, el('span', { class: 'cloth', style: `background-color:${f.color};background-image:url(img/cloth/${k}${n}-shine.webp),url(img/cloth/${k}${n}-shade.webp)` }), f.name);
  };
  root.append(el('div', { class: 'grid' }, el('h2', { class: 'words' }, cfg.dress.title),
    cfg.dress.groups.map(g => el('div', { class: 'group words' }, el('div', {}, el('h3', {}, g.name), g.lines.filter(l => l[1]).map(([who, text]) => el('p', { class: 'soft' }, el('b', {}, who), text))), el('ul', {}, g.fabrics.map(cloth)))),
    el('p', { class: 'soft' }, cfg.dress.avoid)));
}
