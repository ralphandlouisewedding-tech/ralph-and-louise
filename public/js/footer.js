// The last page: monogram, hashtag to copy, and the way back through the site.
import { el } from './util.js';
import policy from './policy.js';

const SOCIAL = [['facebook', 'Facebook'], ['whatsapp', 'WhatsApp']];
export default function footer(cfg, labels) {
  const told = el('span', { class: 'told', role: 'status' });
  const tag = el('button', { type: 'button', class: 'tag', title: 'Copy the hashtag', async onclick() {
    try { await navigator.clipboard.writeText(cfg.couple.hashtag); told.textContent = 'Copied'; } catch { told.textContent = ''; }
    setTimeout(() => { told.textContent = ''; }, 1800);
  } }, cfg.couple.hashtag.replace(/([a-z])([A-Z])/g, '$1\u200b$2'));
  tag.hidden = !cfg.couple.hashtag;
  return el('footer', { 'data-ink': 'light', 'data-over': 'burgundy' }, el('div', { class: 'lace', 'aria-hidden': 'true' }),
    el('a', { href: '#top', class: 'mono', 'aria-label': 'Back to the top' }), tag, told,
    el('nav', { 'aria-label': 'Sections' }, cfg.sections.filter(s => labels[s]).map(s => el('a', { href: '#' + s }, labels[s]))),
    el('div', { class: 'ends' },
      el('p', {}, cfg.couple.full, el('br'), cfg.dateText),
      el('div', { class: 'social' }, SOCIAL.filter(([key]) => cfg.social && key in cfg.social).map(([key, name]) => {
        const logo = alt => el('img', { src: `img/${key}.svg`, alt, width: '34', height: '34' }), url = cfg.social[key];
        return url ? el('a', { href: url, target: '_blank', rel: 'noopener', 'aria-label': name }, logo('')) : logo(name);
      })),
      el('p', {}, el('span', {}, el('button', { type: 'button', class: 'terms', 'aria-haspopup': 'dialog', onclick: () => policy(cfg) }, 'Privacy and terms'), el('a', { href: '#couple' }, 'For the couple')), cfg.credit && el('small', {}, cfg.credit))));
}
