// The couple's song, behind one small play button. It starts only when someone asks for it, and always fades in and out.
// The file is itself quiet and faded at both ends, since iPhones ignore the volume a page asks for.
import { el } from './util.js';

const PLAY = 'M8 5.6v12.8L18.6 12z', PAUSE = 'M7.5 6h3.2v12H7.5zM13.3 6h3.2v12h-3.2z';

export default function music(cfg) {
  if (!cfg.music) return null;
  const song = new Audio();
  song.preload = 'none'; song.loop = true; song.src = cfg.music;
  let on = false, timer = 0;
  const button = el('button', { type: 'button', class: 'tune', onclick: () => set(!on) });
  const label = () => {
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${on ? PAUSE : PLAY}"/></svg>`;
    button.setAttribute('aria-label', on ? 'Pause our song' : 'Play our song'); button.title = on ? 'Pause' : 'Play our song';
    button.classList.toggle('on', on);
  };
  function fade(to, ms, then) {
    clearInterval(timer);
    const from = song.volume, start = performance.now();
    timer = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / ms);
      song.volume = from + (to - from) * t * t * (3 - 2 * t);
      if (t === 1) { clearInterval(timer); then?.(); }
    }, 40);
  }
  const start = () => song.play().then(() => fade(1, 2600)).catch(() => { on = false; label(); });
  function set(want) {
    on = want; label();
    if (on) { if (song.paused) song.volume = 0; start(); } else fade(0, 1400, () => song.pause());
  }
  // Quiet while the guest is in another tab or app.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearInterval(timer); song.pause(); } else if (on) { song.volume = 0; start(); }
  });
  label();
  return { button };
}
