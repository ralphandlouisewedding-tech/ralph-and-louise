// The parts of the site the couple can change from their dashboard. site.config.js holds what shows until they do.
// Used by the page and by the server, so both follow the same rules.
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);
const place = v => {
  // Google's own embed code works here too: only its address is kept.
  const code = text(v?.map, 2500), map = (/<iframe[^>]*\ssrc="([^"]+)"/i.exec(code)?.[1].replaceAll('&amp;', '&') || code).slice(0, 1500);
  if (map && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(map)) throw new Error('Please paste the full map link. It starts with https://');
  return { name: text(v?.name, 120), address: text(v?.address, 240), map };
};
// Where a place is on Google Maps: the picture inside the page, and the link that opens it. Empty until there is an address.
export function maps({ name, address, map }) {
  const own = /^https:\/\/www\.google\.com\/maps\/embed\?/.test(map || ''), at = address && encodeURIComponent([name, address].filter(Boolean).join(', '));
  return {
    frame: own ? map : at ? `https://www.google.com/maps?q=${at}&z=16&output=embed` : '',
    link: map && !own ? map : at ? `https://www.google.com/maps/search/?api=1&query=${at}` : '',
  };
}
const link = (v, what) => {
  const t = text(v, 300);
  if (t && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(t)) throw new Error(`Please paste the full ${what} link. It starts with https://`);
  return t;
};
// A mobile number becomes a WhatsApp link. Numbers that start with 0 are taken as Philippine.
const chat = v => { const t = text(v, 300); return /^\+?[\d\s()-]{8,20}$/.test(t) ? 'https://wa.me/' + t.replace(/\D/g, '').replace(/^0/, '63') : link(t, 'WhatsApp'); };
const date = (v, need) => {
  const d = text(v, 10);
  if ((d || need) && !(/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)))) throw new Error('Please check the date.');
  return d;
};
// The couple's own questions for the reply. pick needs something to pick from.
export const KINDS = { text: 'Short answer', long: 'Long answer', yes: 'Yes or no', pick: 'Choose one' };
const asks = v => {
  const seen = new Set();
  return list(v, 10).map(x => ({
    id: /^[a-z0-9]{6}$/.test(x?.id) ? x.id : '', q: text(x?.q, 160), kind: Object.hasOwn(KINDS, x?.kind) ? x.kind : 'text',
    options: x?.kind === 'pick' ? [...new Set(list(x.options, 12).map(o => text(o, 60)).filter(Boolean))] : [], going: x?.going === true, need: x?.need === true,
  })).filter(x => {
    if (!x.id || !x.q || seen.has(x.id)) return false;
    if (x.kind === 'pick' && x.options.length < 2) throw new Error(`Please give “${x.q}” at least two choices.`);
    return seen.add(x.id);
  });
};
// Keeps the answers that fit the questions. Each one carries its question, so it still makes sense after the couple rewrites or removes it.
export const answers = (rsvp, given, going) => rsvp.asks.filter(x => going || !x.going).map(x => {
  const raw = list(given, 20).find(g => g?.id === x.id)?.a, a = text(raw, x.kind === 'long' ? 500 : 200);
  const fits = x.kind === 'yes' ? ['Yes', 'No'].includes(a) : x.kind === 'pick' ? x.options.includes(a) : !!a;
  if (x.need && !fits) throw new Error(`Please answer “${x.q}”`);
  return { id: x.id, q: x.q, a: fits ? a : '' };
}).filter(x => x.a);
export const SLOTS = { story: 'Our story', wide: 'Wide photo', print1: 'Print 1', print2: 'Print 2', print3: 'Print 3', print4: 'Print 4', print5: 'Print 5', venue: 'Venue' };
const slot = (cfg, k) => (k === 'story' ? cfg.about : k === 'wide' ? cfg.photos.wide : k === 'venue' ? cfg.venue : cfg.photos.prints[k.slice(5) - 1]);
// Each section is checked and trimmed to exactly what the site shows.
export const clean = {
  details: v => ({ date: date(v.date, true), motif: text(v.motif, 120), hashtag: text(v.hashtag, 60).replace(/\s+/g, ''), line: text(v.line, 160), facebook: link(v.facebook, 'Facebook'), whatsapp: chat(v.whatsapp) }),
  dress: v => ({
    groups: list(v.groups, 4).map(g => ({
      name: text(g?.name, 60), lines: list(g?.lines, 4).map(l => [text(l?.[0], 30), text(l?.[1], 400)]),
      fabrics: list(g?.fabrics, 8).filter(f => /^#[0-9a-f]{6}$/i.test(f?.color)).map(f => ({ name: text(f.name, 40), color: f.color })),
    })),
    avoid: text(v.avoid, 300),
  }),
  photos: v => ({ slots: Object.fromEntries(Object.keys(SLOTS).map(k => {
    const s = v.slots?.[k];
    return [k, { id: /^[a-z0-9]{16}$/.test(s?.id) ? s.id : '', at: /^\d{1,3}% \d{1,3}%$/.test(s?.at) ? s.at : '' }];
  })) }),
  about: v => ({ line: text(v.line, 120), text: text(v.text, 2000) }),
  venue: v => ({ ceremony: place(v.ceremony), reception: place(v.reception) }),
  program: v => ({ moments: list(v.moments, 20).map(m => ({
    title: text(m?.title, 60), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(m?.time) ? m.time : '', at: ['ceremony', 'reception'].includes(m?.at) ? m.at : '',
  })).filter(m => m.title) }),
  rsvp: v => ({
    deadline: date(v.deadline), title: text(v.title, 60) || 'Will you come?', guestsPerInvite: Math.min(20, Math.max(1, Math.round(Number(v.guestsPerInvite)) || 20)),
    diet: v.diet !== false, dietText: text(v.dietText, 80) || 'Allergies or dietary needs', pets: v.pets !== false, petText: text(v.petText, 120) || 'Will you be bringing a furry companion?', asks: asks(v.asks),
  }),
  questions: v => ({ list: list(v.list, 20).map(x => ({ q: text(x?.q, 120), a: text(x?.a, 600) })).filter(x => x.q && x.a) }),
};

export const clock = t => {
  const m = /^(\d\d):(\d\d)$/.exec(t || '');
  return m ? `${m[1] % 12 || 12}:${m[2]} ${m[1] < 12 ? 'AM' : 'PM'}` : t || '';
};
const day = d => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null);

// Puts saved sections over the ones in the config. photo turns the id of an uploaded picture into its address.
let originals;
export function apply(cfg, saved = {}, photo) {
  originals ||= Object.fromEntries(Object.keys(SLOTS).map(k => { const { photo, alt, at, zoom } = slot(cfg, k) || {}; return [k, { photo, alt, at, zoom }]; }));
  if (saved.details) {
    const { date, motif, hashtag, line, facebook, whatsapp } = saved.details;
    Object.assign(cfg, { date, motif, dateText: day(date), social: { facebook, whatsapp } });
    cfg.couple.hashtag = hashtag; cfg.invitation.line = line;
  }
  if (saved.dress) Object.assign(cfg.dress, saved.dress);
  if (saved.photos) for (const [k, { id, at }] of Object.entries(saved.photos.slots)) {
    const s = slot(cfg, k);
    if (s) Object.assign(s, originals[k], id && { photo: photo(id), alt: `${cfg.couple.first} and ${cfg.couple.second}`, at: '50% 50%', zoom: 1 }, at && { at }, { id, moved: at });
  }
  if (saved.about) { cfg.about.line = saved.about.line; cfg.about.text = saved.about.text; }
  if (saved.program) cfg.program.moments = saved.program.moments;
  if (saved.venue) for (const k of ['ceremony', 'reception']) Object.assign(cfg.venue[k], saved.venue[k]);
  if (saved.questions) cfg.questions = saved.questions.list;
  if (saved.rsvp) Object.assign(cfg.rsvp, saved.rsvp);
  cfg.rsvp.deadlineText = day(cfg.rsvp.deadline);
  // The two addresses take their times from the program, so a time is only ever written once.
  for (const k of ['ceremony', 'reception']) cfg.venue[k].time = clock(cfg.program.moments.find(m => m.at === k)?.time);
}
export const original = k => originals[k];
export const shown = slot;
