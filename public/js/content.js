// The parts of the site the couple can change from their dashboard. site.config.js holds what shows until they do.
// Used by the page and by the server, so both follow the same rules.
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);
const place = v => {
  const map = text(v?.map, 600);
  if (map && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(map)) throw new Error('Please paste the full map link. It starts with https://');
  return { name: text(v?.name, 120), address: text(v?.address, 240), map };
};
// Each section is checked and trimmed to exactly what the site shows.
export const clean = {
  about: v => ({ line: text(v.line, 120), text: text(v.text, 2000) }),
  venue: v => ({ ceremony: place(v.ceremony), reception: place(v.reception) }),
  program: v => ({ moments: list(v.moments, 20).map(m => ({
    title: text(m?.title, 60), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(m?.time) ? m.time : '', at: ['ceremony', 'reception'].includes(m?.at) ? m.at : '',
  })).filter(m => m.title) }),
  rsvp: v => {
    const day = text(v.deadline, 10);
    if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)))) throw new Error('Please check the date.');
    return { deadline: day };
  },
  questions: v => ({ list: list(v.list, 20).map(x => ({ q: text(x?.q, 120), a: text(x?.a, 600) })).filter(x => x.q && x.a) }),
};

export const clock = t => {
  const m = /^(\d\d):(\d\d)$/.exec(t || '');
  return m ? `${m[1] % 12 || 12}:${m[2]} ${m[1] < 12 ? 'AM' : 'PM'}` : t || '';
};
const day = d => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null);

// Puts saved sections over the ones in the config.
export function apply(cfg, saved = {}) {
  if (saved.about) { cfg.about.line = saved.about.line; cfg.about.text = saved.about.text; }
  if (saved.program) cfg.program.moments = saved.program.moments;
  if (saved.venue) for (const k of ['ceremony', 'reception']) Object.assign(cfg.venue[k], saved.venue[k]);
  if (saved.questions) cfg.questions = saved.questions.list;
  if (saved.rsvp) cfg.rsvp.deadline = saved.rsvp.deadline || null;
  cfg.rsvp.deadlineText = day(cfg.rsvp.deadline);
  // The two addresses take their times from the program, so a time is only ever written once.
  for (const k of ['ceremony', 'reception']) cfg.venue[k].time = clock(cfg.program.moments.find(m => m.at === k)?.time);
}
