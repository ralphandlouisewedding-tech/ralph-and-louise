// The couple's song. It starts only when someone asks for it, and swells and fades rather than cutting.
import { el, calm } from './util.js';

export default function music(cfg) {
  if (!cfg.music) return null;
  const song = new Audio(), buttons = [];
  song.preload = 'none'; song.loop = true; song.src = cfg.music;
  let on = false, timer = 0;
  const label = () => buttons.forEach(([b, play, stop, quiet]) => { b.textContent = on ? stop : play; b.setAttribute('aria-pressed', String(on)); if (quiet) b.hidden = !on; });
  function fade(to, then) {
    clearInterval(timer);
    timer = setInterval(() => {
      const next = song.volume + Math.sign(to - song.volume) * .04;
      if (Math.abs(to - song.volume) <= .04) { song.volume = to; clearInterval(timer); then?.(); } else song.volume = next;
    }, 30);
  }
  function set(want) {
    on = want; label();
    if (on) { song.volume = calm ? .8 : Math.min(song.volume, .1); song.play().then(() => fade(.8)).catch(() => { on = false; label(); }); }
    else fade(0, () => song.pause());
  }
  document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) song.pause(); else song.play().catch(() => set(false)); });
  return {
    button(play, stop, quiet = false) {
      const b = el('button', { type: 'button', onclick: () => set(!on) });
      buttons.push([b, play, stop, quiet]); label();
      return b;
    },
  };
}
