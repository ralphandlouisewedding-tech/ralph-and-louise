import { el } from './util.js';
export default function dress(root, cfg) {
  const cloth = (f, i) => el('li', {}, el('span', { class: 'cloth', style: `background-color:${f.color};background-image:url(img/satin${i % 3}.webp)` }), f.name);
  root.append(el('div', { class: 'grid' }, el('h2', { class: 'words' }, cfg.dress.title),
    cfg.dress.groups.map(g => el('div', { class: 'group words' }, el('div', {}, el('h3', {}, g.name), g.lines.filter(l => l[1]).map(([who, text]) => el('p', { class: 'soft' }, el('b', {}, who), text))), el('ul', {}, g.fabrics.map(cloth)))),
    el('p', { class: 'soft' }, cfg.dress.avoid)));
}
