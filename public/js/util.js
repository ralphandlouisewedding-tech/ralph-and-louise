export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const part = (p, a, b) => clamp((p - a) / (b - a));

// Small element builder. Text always goes in as text, never as markup.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(t))).toString(16).padStart(2, '0')).join('');
}
export function ramp(stops, t) {
  const p = clamp(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p));
  return mix(stops[i], stops[i + 1], p - i);
}

// One shared frame loop. Work runs only while its element is near the screen.
const jobs = [];
export function onFrame(node, fn) {
  const job = { fn, on: false };
  new IntersectionObserver(([e]) => { job.on = e.isIntersecting; }, { rootMargin: '15% 0px' }).observe(node);
  jobs.push(job);
}
let last = 0;
requestAnimationFrame(function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const j of jobs) if (j.on) j.fn(dt, now / 1000);
  requestAnimationFrame(tick);
});

// 0 when a tall section's top meets the top of the screen, 1 when its bottom meets the bottom.
export function pinned(node) {
  const r = node.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - innerHeight));
}

export function fit(canvas, maxRatio = 2) {
  const d = Math.min(devicePixelRatio || 1, maxRatio), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
  }
  const g = canvas.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  return { g, w, h };
}
