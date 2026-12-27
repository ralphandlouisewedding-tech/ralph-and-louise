// One wide picture that drifts gently behind its frame, then the two addresses.
import { el, onFrame, clamp, calm } from './util.js';
import { picture } from './picture.js';

export default function venue(root, cfg) {
  const place = (title, v) => el('div', { class: 'place words' }, el('h3', {}, title), el('p', { class: 'soft' }, v.name || 'Venue to follow'),
    v.address && el('p', { class: 'soft' }, v.address), v.time && el('p', { class: 'soft' }, v.time),
    v.map && el('a', { class: 'btn', href: v.map, target: '_blank', rel: 'noopener' }, 'Open the map'));
  const photo = picture(cfg.venue), img = photo.firstChild;
  root.append(photo, el('div', { class: 'grid' }, el('h2', { class: 'words' }, cfg.venue.title), place('Ceremony', cfg.venue.ceremony), place('Reception', cfg.venue.reception)));
  if (!calm) onFrame(photo, () => {
    if (!photo.isConnected) return;
    const r = photo.getBoundingClientRect();
    img.style.transform = `translateY(${-clamp((innerHeight - r.top) / (innerHeight + r.height)) * 13.7}%)`;
  });
}
