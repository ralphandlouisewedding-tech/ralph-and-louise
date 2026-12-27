// The couple's QR code: soft burgundy shapes with their monogram in the middle, and a card to send or print.
// The code carries enough spare data (level H) for a phone to read it around the monogram.
import { el } from './util.js';

const load = src => { const img = new Image(); img.src = src; return img; };
const lace = load('img/lace.svg'), marks = {};
const markOf = cfg => marks[cfg.logo || ''] ||= load(cfg.logo || 'img/monogram.svg');

export function qr(link, size, label, cfg) {
  const mark = markOf(cfg);
  const q = self.qrcode(0, 'H'); q.addData(link); q.make();
  const m = q.getModuleCount(), quiet = 3, c = el('canvas', { role: 'img', 'aria-label': label }), g = c.getContext('2d');
  const s = Math.max(4, Math.round(size / (m + quiet * 2)));
  c.width = c.height = (m + quiet * 2) * s;
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, c.width, c.width);
  g.translate(quiet * s, quiet * s);
  const mid = m / 2, hole = m * .145;
  const eye = (x, y) => (x < 7 && y < 7) || (x >= m - 7 && y < 7) || (x < 7 && y >= m - 7);
  const on = (x, y) => x >= 0 && y >= 0 && x < m && y < m && q.isDark(y, x) && !eye(x, y) && Math.hypot(x + .5 - mid, y + .5 - mid) > hole + .5;
  // Neighbours flow into each other; loose ends are round.
  g.fillStyle = '#4f0c16';
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (on(x, y)) {
    const [u, r, d, l] = [on(x, y - 1), on(x + 1, y), on(x, y + 1), on(x - 1, y)], k = s * .5, e = .3; // e closes hairlines
    g.beginPath(); g.roundRect(x * s, y * s, s + (r ? e : 0), s + (d ? e : 0), [u || l ? 0 : k, u || r ? 0 : k, d || r ? 0 : k, d || l ? 0 : k]); g.fill();
  }
  for (const [x, y] of [[0, 0], [m - 7, 0], [0, m - 7]]) {
    const box = (o, w, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect((x + o) * s, (y + o) * s, w * s, w * s, r * s); g.fill(); };
    box(0, 7, 2.1, '#4f0c16'); box(1, 5, 1.3, '#fffdf8'); box(2, 3, .95, '#454f2d');
  }
  const stamp = () => {
    const w = hole * 1.62 * s, t = el('canvas', { width: String(Math.ceil(w * 2)), height: String(Math.ceil(w * 2)) }), p = t.getContext('2d');
    p.drawImage(mark, 0, 0, t.width, t.height); p.globalCompositeOperation = 'source-in'; p.fillStyle = '#4f0c16'; p.fillRect(0, 0, t.width, t.height);
    g.drawImage(t, mid * s - w / 2, mid * s - w / 2, w, w);
  };
  if (mark.complete && mark.naturalWidth) stamp(); else mark.addEventListener('load', stamp, { once: true });
  return c;
}

export async function card(link, label, cfg) {
  await Promise.all([document.fonts.load('60px "Imperial Script"'), document.fonts.load('40px Belleza'), document.fonts.load('30px "Gilda Display"'), ...[markOf(cfg), lace].map(i => i.decode().catch(() => {}))]);
  const W = 1080, H = 1440, c = el('canvas', { width: String(W), height: String(H) }), g = c.getContext('2d');
  const text = (t, [size, face], y, max = 860) => { let s = size; do g.font = `${s}px ${face}`; while (g.measureText(t).width > max && (s -= 2) > 20); g.fillText(t, W / 2, y); };
  g.fillStyle = '#4f0c16'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f7f2e6'; g.fillRect(0, 400, W, H - 400);
  if (lace.naturalWidth) for (let x = 0; x < W; x += 90) g.drawImage(lace, x, 400 - 70, 90, 71.5);
  g.textAlign = 'center';
  text(`${cfg.couple.first} & ${cfg.couple.second}`, [150, '"Imperial Script"'], 190);
  text(cfg.dateText, [44, 'Belleza'], 272);
  const code = qr(link, 640, '', cfg);
  g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(79,12,22,.28)'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(W / 2 - 345, 452, 690, 690, 26); g.fill(); g.stroke();
  g.drawImage(code, W / 2 - 325, 472, 650, 650);
  g.fillStyle = '#2b0509';
  text(label, [66, 'Belleza'], 1246);
  text('Scan to open your invitation', [34, '"Gilda Display"'], 1308);
  text(link.replace('https://', ''), [30, '"Gilda Display"'], 1360);
  return new Promise(done => c.toBlob(done, 'image/png'));
}
