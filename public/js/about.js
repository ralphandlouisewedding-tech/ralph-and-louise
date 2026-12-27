import { el } from './util.js';
import { picture } from './picture.js';

export default function about(root, cfg) {
  const a = cfg.about;
  root.dataset.ink = 'light'; root.dataset.over = 'burgundy';
  const photo = picture(a);
  photo.firstChild.style.cssText = `object-position:${a.at};transform-origin:${a.at};scale:${a.zoom || 1}`;
  root.append(el('div', { class: 'grid' }, el('div', { class: 'words text' }, el('h2', {}, a.title), a.line && el('h3', {}, a.line), el('p', { class: 'story' }, a.text || 'Their story to follow.')), photo),
    el('div', { class: 'lace', 'aria-hidden': 'true' }));
}
