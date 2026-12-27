import cfg from '../site.config.js';
import { el, calm, onFrame } from './util.js';
import api from './api.js';
import film from './film.js';
import about from './about.js';
import photos from './photos.js';
import date from './date.js';
import program from './program.js';
import venue from './venue.js';
import dress from './dress.js';
import questions from './questions.js';
import rsvp from './rsvp.js';
import guestbook from './guestbook.js';
import couple from './couple.js';
import music from './music.js';
import footer from './footer.js';
import { settle } from './picture.js';
import { apply } from './content.js';

const sections = { film, about, photos, date, program, venue, dress, questions, rsvp, guestbook };
const labels = { about: 'Our story', photos: 'Photographs', date: 'The date', program: 'The day', venue: 'Venue', dress: 'What to wear', questions: 'Good to know', rsvp: 'RSVP' };
for (const [k, v] of Object.entries(cfg.theme)) document.documentElement.style.setProperty('--' + k, v);

const SHOWS = { details: ['date'], about: ['about'], venue: ['venue'], program: ['program', 'venue'], dress: ['dress'], photos: ['about', 'photos', 'venue'], questions: ['questions'] };

// The invitation a guest opened, shared by every section that needs it.
let invite = null;
const listeners = [];
const ctx = {
  music: music(cfg),
  // Takes in what the couple wrote and redraws only the parts it touches.
  content(saved) {
    apply(cfg, saved, api.photo);
    if (saved.logo) { const root = document.documentElement.style; if (cfg.logo) root.setProperty('--logo', `url("${new URL(cfg.logo, document.baseURI)}")`); else root.removeProperty('--logo'); }
    new Set(Object.keys(saved).flatMap(k => SHOWS[k] || [])).forEach(paint);
    if (saved.details) { site.querySelector('#film .names p').textContent = cfg.couple.hashtag; site.querySelector('footer').replaceWith(footer(cfg, labels)); }
  },
  onInvite(fn) { listeners.push(fn); fn(invite); },
  async open(code) {
    invite = await api.invite(String(code).trim().toUpperCase());
    try { localStorage.setItem('invite', invite.code); } catch { /* fine without */ }
    listeners.forEach(fn => fn(invite));
    seen(invite.code);
  },
};
// Tells the couple their link was opened: only after the page has been on screen for a moment, and once a visit.
const told = new Set();
function seen(code) {
  if (told.has(code)) return;
  told.add(code);
  let timer;
  const watch = () => {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(() => { document.removeEventListener('visibilitychange', watch); api.opened(code).catch(() => told.delete(code)); }, 2000);
  };
  document.addEventListener('visibilitychange', watch);
  watch();
}

const site = document.getElementById('site'), room = document.getElementById('couple');
function paint(name) {
  const node = document.getElementById(name);
  if (!node) return;
  node.replaceChildren();
  try { sections[name](node, cfg, ctx); } catch (e) { console.error(name, e); }
}
apply(cfg);
for (const name of cfg.sections) {
  site.append(el('section', { id: name, class: 's-' + name + (name === 'film' ? '' : ' page') }));
  paint(name);
}
// What the couple wrote takes its place below the opening film as soon as it arrives.
api.content().then(saved => { if (Object.keys(saved).length) { ctx.content(saved); settle(site); } }).catch(e => console.info(e.message));
site.append(footer(cfg, labels));

const menu = document.getElementById('menu'), toggle = document.getElementById('toggle');
menu.append(...cfg.sections.filter(s => labels[s]).map(s => el('a', { href: '#' + s }, labels[s])));
const setMenu = on => { menu.hidden = !on; toggle.setAttribute('aria-expanded', String(on)); toggle.textContent = on ? 'Close' : 'Menu'; document.documentElement.classList.toggle('still', on); };
toggle.addEventListener('click', () => { setMenu(menu.hidden); if (!menu.hidden) menu.firstChild.focus(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });

// The song can be started and stopped from anywhere on the page.
if (ctx.music) toggle.before(ctx.music.button);

// The bar's ink follows whichever section is behind it.
const bar = document.querySelector('.bar');
const reink = () => {
  if (!menu.hidden) { bar.dataset.ink = 'light'; bar.dataset.over = ''; return; }
  const under = [...site.children].find(n => !n.hidden && n.getBoundingClientRect().bottom > 90);
  if (under) { bar.dataset.ink = under.dataset.ink || 'dark'; bar.dataset.over = under.dataset.over ?? (under.id && under.id !== 'film' ? 'page' : ''); }
};
onFrame(document.body, reink);

const enter = couple(room, ctx);
function route(first) {
  const id = location.hash.slice(1), inside = id === 'couple';
  if (room.hidden === inside) { // moving between the site and the private room
    room.hidden = !inside; site.hidden = inside; document.querySelector('.bar').hidden = inside;
    if (inside) { enter(); scrollTo(0, 0); }
  }
  setMenu(false);
  if (!inside && id) (id === 'top' ? site : document.getElementById(id))?.scrollIntoView({ behavior: calm || first === true ? 'auto' : 'smooth' });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  const id = a.getAttribute('href');
  if (location.hash === id) route(); else location.hash = id;
});
addEventListener('hashchange', route);

// A guest's link ends in their code: /ABC234
const linked = /^\/([a-z2-9]{6,10})\/?$/i.exec(location.pathname)?.[1];
let saved = null;
try { saved = localStorage.getItem('invite'); } catch { /* fine without */ }
const code = linked || saved;
if (code) ctx.open(code).catch(e => console.info(e.message));
if (calm) document.documentElement.classList.add('calm');
route(true);
settle(site);
