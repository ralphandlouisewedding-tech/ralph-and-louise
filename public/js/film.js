// The opening: the couple's film, darkened, with their names over it.
import { el, calm } from './util.js';

export default function film(root, cfg, ctx) {
  root.dataset.ink = 'light'; root.dataset.over = '';
  const upright = matchMedia('(max-aspect-ratio: 4/5)');
  const video = el('video', { muted: true, loop: true, playsinline: true, preload: 'auto', 'aria-hidden': 'true', tabindex: '-1' });
  video.muted = true;
  const button = el('button', { type: 'button', onclick() { wanted = video.paused; run(); } });
  let wanted = !calm, near = true;
  const label = () => { button.textContent = video.paused ? 'Play video' : 'Pause video'; };
  const run = () => { if (wanted && near) video.play().catch(label); else video.pause(); };
  function load() {
    const k = upright.matches ? 'tall' : 'wide';
    video.poster = cfg.film[k + 'Poster'];
    video.replaceChildren(...cfg.film[k].map(src => el('source', { src, type: src.endsWith('webm') ? 'video/webm; codecs="vp9"' : 'video/mp4' })));
    video.load(); run();
  }
  video.addEventListener('play', label); video.addEventListener('pause', label);
  upright.addEventListener('change', load);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; run(); }).observe(root);
  root.append(video, el('div', { class: 'names' }, el('h1', {}, el('span', {}, cfg.couple.first), ' ', el('i', {}, '&'), ' ', el('span', {}, cfg.couple.second)),
    el('p', {}, cfg.couple.hashtag)),
    el('div', { class: 'controls' }, button, ctx.music?.button('Play music', 'Pause music')));
  load(); label();
}
