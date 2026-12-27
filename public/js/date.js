// The date. countdown: true in the config adds the time left. It counts to the ceremony once its time is known (dateTime in the config).
import { el } from './util.js';

export default function date(root, cfg) {
  root.append(el('h2', { class: 'words' }, cfg.dateText), el('h3', { class: 'words' }, cfg.motif));
  if (!cfg.countdown) return;
  const end = Date.parse(cfg.dateTime || `${cfg.date}T00:00:00${cfg.rsvp.utcOffset}`);
  const cells = ['days', 'hours', 'minutes', 'seconds'].map(t => [el('b', {}), t]);
  const clock = el('div', { class: 'clock words', role: 'timer', 'aria-label': 'Time until the wedding' }, cells.map(([b, t]) => el('div', {}, b, el('span', {}, t))));
  root.append(clock);
  const tick = () => {
    const s = Math.floor((end - Date.now()) / 1000);
    if (s <= 0) { clock.remove(); clearInterval(timer); return; }
    [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((v, i) => { cells[i][0].textContent = i ? String(v).padStart(2, '0') : v; });
  };
  const timer = setInterval(tick, 1000);
  tick();
}
