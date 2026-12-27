import { el } from './util.js';
export default function program(root, cfg) {
  root.append(el('div', { class: 'grid' }, el('h2', { class: 'words' }, cfg.program.title),
    el('ol', { class: 'words' }, cfg.program.moments.map(m => el('li', {}, el('h3', {}, m.title), el('span', { class: 'soft' }, m.time || 'To follow'))))));
}
