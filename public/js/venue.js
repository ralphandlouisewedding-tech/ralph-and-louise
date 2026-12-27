// One wide picture that drifts gently behind its frame, then the two addresses.
import { el, onFrame, clamp, calm } from './util.js';
import { picture } from './picture.js';
import { maps } from './content.js';

export const mapFrame = (v, title) => {
  const src = maps(v).frame;
  return src && el('iframe', { class: 'map', src, title: `Map: ${title}, ${v.name || v.address}`, loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: true });
};

export default function venue(root, cfg) {
  const place = (title, v) => el('div', { class: 'place words' }, el('h3', {}, title), el('p', { class: 'soft' }, v.name || 'Venue to follow'),
    v.address && el('p', { class: 'soft' }, v.address), v.time && el('p', { class: 'soft' }, v.time),
    maps(v).link && el('a', { class: 'btn', href: maps(v).link, target: '_blank', rel: 'noopener' }, 'Open the map'));
  // One map when both are held in the same place.
  const map = () => {
    const { ceremony, reception } = cfg.venue, same = maps(ceremony).frame === maps(reception).frame;
    const shown = (same ? [['Ceremony and reception', ceremony]] : [['Ceremony', ceremony], ['Reception', reception]]).filter(([, v]) => maps(v).frame);
    return shown.length > 0 && el('div', { class: 'maps' }, shown.map(([title, v]) => el('figure', { class: 'words' }, mapFrame(v, title), shown.length > 1 && el('figcaption', { class: 'soft' }, title))));
  };
  const photo = picture(cfg.venue), img = photo.firstChild;
  root.append(photo, el('div', { class: 'grid' }, el('h2', { class: 'words' }, cfg.venue.title), place('Ceremony', cfg.venue.ceremony), place('Reception', cfg.venue.reception), map()));
  if (!calm) onFrame(photo, () => {
    if (!photo.isConnected) return;
    const r = photo.getBoundingClientRect();
    img.style.transform = `translateY(${-clamp((innerHeight - r.top) / (innerHeight + r.height)) * 13.7}%)`;
  });
}
