// The dashboard's page for changing what the site says: story, places, times, the last day to reply, and questions.
import { el } from './util.js';
import cfg from '../site.config.js';
import api from './api.js';
import { mapFrame } from './venue.js';
import { KINDS, SLOTS, original, shown } from './content.js';

// What is being typed stays here until it is saved, also when the couple looks at another page first.
const drafts = {};
const now = {
  details: () => ({ date: cfg.date, motif: cfg.motif || '', hashtag: cfg.couple.hashtag || '', line: cfg.invitation.line || '' }),
  logo: () => ({ id: cfg.logoId || '' }),
  dress: () => ({ groups: cfg.dress.groups.map(g => ({ name: g.name, lines: g.lines.map(l => [...l]), fabrics: g.fabrics.map(({ name, color }) => ({ name, color })) })), avoid: cfg.dress.avoid || '' }),
  photos: () => ({ slots: Object.fromEntries(Object.keys(SLOTS).map(k => { const s = shown(cfg, k); return [k, { id: s?.id || '', at: s?.moved || '' }]; })) }),
  about: () => ({ line: cfg.about.line || '', text: cfg.about.text || '' }),
  venue: () => Object.fromEntries(['ceremony', 'reception'].map(k => [k, { name: cfg.venue[k].name || '', address: cfg.venue[k].address || '', map: cfg.venue[k].map || '' }])),
  program: () => ({ moments: cfg.program.moments.map(m => ({ title: m.title, time: m.time || '', at: m.at || '' })) }),
  rsvp: () => { const { deadline, title, guestsPerInvite, diet, dietText, pets, petText, asks } = cfg.rsvp; return { deadline: deadline || '', title, guestsPerInvite, diet, dietText, pets, petText, asks: structuredClone(asks) }; },
  questions: () => ({ list: cfg.questions.map(x => ({ ...x })) }),
};
// The pages of the editor, in the groups the couple thinks in, each with what it changes.
const GROUPS = [
  ['The site', [['details', 'Details', 'The date, motif, hashtag and the opening of your invitation.'], ['logo', 'Logo', 'Shown in the menu, footer, dashboard, QR codes and exports.'], ['about', 'Story', 'The words beside your photo.'], ['photos', 'Photos', 'Every photo on the site.']]],
  ['The day', [['venue', 'Place', 'Where guests should go, with a map.'], ['program', 'Time', 'The program, from arrival to the last dance.'], ['dress', 'Dress code', 'What guests and the entourage should wear.']]],
  ['Your guests', [['rsvp', 'RSVP', 'What guests are asked when they reply.'], ['questions', 'Questions', 'Answers to what guests often ask.']]],
];
const TABS = GROUPS.flatMap(g => g[1]);
// Questions many couples ask, ready to add.
const READY = [
  { q: 'Your mobile number', kind: 'text', going: true }, { q: 'A song that will get you dancing', kind: 'text', going: true }, { q: 'A message for us', kind: 'long' },
  { q: 'Do you need a ride?', kind: 'yes', going: true }, { q: 'Do you need a parking space?', kind: 'yes', going: true }, { q: 'Which meal would you like?', kind: 'pick', options: ['Beef', 'Chicken', 'Fish', 'Vegetarian'], going: true },
];
const newAsk = more => ({ id: Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join(''), q: '', kind: 'text', options: [], going: false, need: false, ...structuredClone(more) });
const SEE = { details: 'date', logo: 'top' };
let tab = 'details', n = 0;

// Makes a picture small enough for a phone on mobile data, and turns it upright.
async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    await img.decode().catch(() => { throw new Error('This picture could not be opened. Please use a JPG or PNG.'); });
    for (const [side, quality] of [[1800, .84], [1600, .76], [1300, .7]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = el('canvas'), g = c.getContext('2d');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL('image/jpeg', quality).split(',')[1];
      if (data.length < 1000000 || side === 1300) return data;
    }
  } finally { URL.revokeObjectURL(url); }
}

// Turns any logo picture into one flat shape, which the site then colours to fit each place.
async function shape(file) {
  const url = URL.createObjectURL(file), img = new Image(), S = 720;
  try {
    img.src = url; await img.decode().catch(() => { throw new Error('This picture could not be opened. Please use a PNG, SVG or JPG.'); });
    const w0 = img.naturalWidth || S, h0 = img.naturalHeight || S, k = S / Math.max(w0, h0), c = el('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k)); g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height), d = px.data; let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
    // Without a clear background, whatever differs from the corner is the logo.
    if (clear < d.length / 4 * .02) {
      const [r, y, b] = d; let far = 1; const off = i => Math.hypot(d[i] - r, d[i + 1] - y, d[i + 2] - b);
      for (let i = 0; i < d.length; i += 4) far = Math.max(far, off(i));
      for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.max(0, Math.min(255, (off(i) / far - .12) * 420));
    }
    let [l, t, R, B] = [c.width, c.height, 0, 0];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; if (d[i + 3] > 40) { l = Math.min(l, x); R = Math.max(R, x); t = Math.min(t, y); B = Math.max(B, y); } }
    if (R <= l || B <= t) throw new Error('No logo was found in this picture. Please use one on a plain or clear background.');
    g.putImageData(px, 0, 0);
    const out = el('canvas'), q = out.getContext('2d'), m = Math.min(S / (R - l + 1), S / (B - t + 1)); out.width = out.height = S;
    const w = (R - l + 1) * m, h = (B - t + 1) * m; q.drawImage(c, l, t, R - l + 1, B - t + 1, (S - w) / 2, (S - h) / 2, w, h);
    return out.toDataURL('image/png').split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}

export default function editor(main, ctx, act, fail) {
  const tabs = el('div', { class: 'parts', role: 'group', 'aria-label': 'Part of the site' }), box = el('div', { class: 'panel edit' });
  main.append(el('h2', {}, 'Site content'), el('div', { class: 'content' }, tabs, box));
  show();

  function show(focus) {
    const key = tab, draft = drafts[key] ||= now[key](), told = el('p', { class: 'soft', role: 'status' }), error = el('p', { class: 'error', role: 'alert' });
    const save = el('button', { class: 'btn full' }, 'Save');
    const [, title, about] = TABS.find(t => t[0] === key), undo = act('Undo changes', () => { delete drafts[key]; show(); }, { class: 'btn' }), foot = el('div', { class: 'foot' }, told, undo, save);
    const changed = () => JSON.stringify(draft) !== JSON.stringify(now[key]());
    const touch = () => { const on = changed(); save.disabled = !on; told.textContent = on ? 'Not saved yet.' : ''; error.textContent = ''; foot.classList.toggle('on', on); tabs.querySelector('[aria-pressed=true]')?.classList.toggle('unsaved', on); };

    // A label with its box, tied to one value of the draft.
    function field(of, name, label, { hint, tag = 'input', kids = [], ...props } = {}) {
      const id = 'edit-' + n++, input = el(tag, { id, autocomplete: 'off', oninput: () => { of[name] = props.type === 'number' ? +input.value : input.value; touch(); }, ...props, 'aria-describedby': hint ? id + '-hint' : null }, kids);
      input.value = of[name];
      return el('div', { class: 'field' }, el('label', { for: id }, label), input, hint && el('small', { id: id + '-hint' }, hint));
    }
    const check = (of, name, label, then) => {
      const input = el('input', { type: 'checkbox', onchange: () => { of[name] = input.checked; then?.(); touch(); } });
      input.checked = of[name];
      return el('label', { class: 'check' }, input, label);
    };
    // A question the site already has: it can be turned off or worded another way.
    function built(on, words, name, label, max) {
      const box = field(draft, words, 'Question', { maxlength: String(max) }), look = () => { box.hidden = !draft[on]; };
      look();
      return el('fieldset', { class: 'card' }, el('legend', { class: 'sr' }, name), check(draft, on, label, look), box);
    }
    function ask(x) {
      const choices = { get text() { return x.options.join('\n'); }, set text(v) { x.options = v.split('\n'); } };
      const pick = field(choices, 'text', 'Choices, one on each line', { tag: 'textarea', rows: '3', maxlength: '800', placeholder: 'Beef\nChicken\nVegetarian' });
      const look = () => { pick.hidden = x.kind !== 'pick'; };
      look();
      return el('div', { class: 'ask' }, el('div', { class: 'two', onchange: look }, field(x, 'q', 'Question', { maxlength: '160' }), field(x, 'kind', 'Kind of answer', { tag: 'select', kids: Object.entries(KINDS).map(([v, t]) => el('option', { value: v }, t)) })), pick,
        el('div', { class: 'checks' }, check(x, 'need', 'Must be answered'), check(x, 'going', 'Only ask guests who are coming')));
    }
    // A list whose lines can be added, moved up and removed.
    function lines(items, line, name, add, blank, max = 20, ready = []) {
      const rows = el('ol', { class: 'lines' });
      const draw = to => {
        rows.replaceChildren(...items.map((item, i) => el('li', {}, line(item), el('div', { class: 'acts' },
          i > 0 && act('Move up', () => { items.splice(i - 1, 0, items.splice(i, 1)[0]); draw(i - 1); touch(); }, { 'aria-label': `Move ${item[name] || 'this'} up` }),
          act('Remove', () => { items.splice(i, 1); draw(Math.min(i, items.length - 1)); touch(); }, { 'aria-label': `Remove ${item[name] || 'this'}` })))));
        more.hidden = items.length >= max;
        chips.replaceChildren(...ready.filter(r => !more.hidden && !items.some(x => x[name] === r[name])).map(r => act('+ ' + r[name], () => { items.push(newAsk(r)); draw(items.length - 1); touch(); })));
        quick.hidden = !chips.children.length;
        if (to != null) (rows.children[to]?.querySelector('input') || more).focus();
      };
      const chips = el('div', { class: 'chips' }), quick = el('div', { class: 'quick' }, el('small', {}, 'Ready to add'), chips);
      const more = act(add, () => { items.push(blank()); draw(items.length - 1); touch(); }, { class: 'btn small more' });
      draw();
      return [rows, more, quick];
    }

    // A photo shown whole. Pressing it marks the part that must stay in view when a screen crops it.
    function photo(k) {
      const s = draft.slots[k], img = el('img', { alt: '', draggable: 'false' }), dot = el('i'), note = el('small', { role: 'status' });
      const at = () => (s.at || (!s.id && original(k).at) || '50% 50%').split(' ').map(parseFloat);
      const mark = (x, y) => { s.at = [x, y].map(v => Math.round(Math.min(100, Math.max(0, v))) + '%').join(' '); draw(); touch(); };
      const draw = () => {
        img.src = s.id ? api.photo(s.id) : original(k).photo;
        const [x, y] = at(); dot.style.cssText = `left:${x}%;top:${y}%`;
        back.hidden = !s.id && !s.at;
      };
      const frame = el('button', { type: 'button', class: 'whole', 'aria-label': `${SLOTS[k]}: choose the part to keep in view. Arrow keys move it.`,
        onclick: e => { if (e.detail) { const r = img.getBoundingClientRect(); mark((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100); } },
        onkeydown: e => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (d) { e.preventDefault(); const [x, y] = at(); mark(x + d[0], y + d[1]); } } }, img, dot);
      const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
        const chosen = file.files[0]; file.value = '';
        if (!chosen) return;
        change.disabled = true; note.textContent = 'Adding the photo…';
        try { s.id = (await api.addPhoto(await shrink(chosen))).id; s.at = ''; note.textContent = ''; draw(); touch(); } catch (x) { note.textContent = ''; fail(error, x); } finally { change.disabled = false; }
      } });
      const change = act('Change photo', () => file.click(), { 'aria-label': `Change photo: ${SLOTS[k]}` }), back = act('Use the original', () => { s.id = s.at = ''; draw(); touch(); });
      draw();
      return el('div', { class: 'shot' }, el('b', {}, SLOTS[k]), frame, el('div', { class: 'acts' }, change, back), file, note);
    }

    // The logo on the two grounds the site uses, and a button to change it.
    function emblem() {
      const looks = ['dark', 'light'].map(k => el('span', { class: 'emblem ' + k, role: 'img', 'aria-label': `Logo on a ${k} background` })), note = el('small', { role: 'status' });
      const draw = () => { const url = draft.id ? new URL(api.photo(draft.id), document.baseURI) : ''; looks.forEach(n => { if (url) n.style.setProperty('--logo', `url("${url}")`); else n.style.setProperty('--logo', `url("${new URL('img/monogram.svg', document.baseURI)}")`); }); back.hidden = !draft.id; };
      const file = el('input', { type: 'file', accept: 'image/png,image/svg+xml,image/jpeg,image/webp', hidden: true, onchange: async () => {
        const chosen = file.files[0]; file.value = '';
        if (!chosen) return;
        change.disabled = true; note.textContent = 'Adding the logo…'; error.textContent = '';
        try { draft.id = (await api.addPhoto(await shape(chosen))).id; note.textContent = ''; draw(); touch(); } catch (x) { note.textContent = ''; fail(error, x); } finally { change.disabled = false; }
      } });
      const change = act('Change logo', () => file.click(), { class: 'btn' }), back = act('Use the original', () => { draft.id = ''; draw(); touch(); }, { class: 'btn' });
      draw();
      return el('div', { class: 'logos' }, el('div', { class: 'looks' }, looks), el('div', { class: 'acts' }, change, back), file, note,
        el('small', {}, 'Use a PNG with a clear background if you have one. The site gives the logo its color. The wax seal and envelope keep the original.'));
    }

    const FORMS = {
      details: () => [
        field(draft, 'date', 'Wedding date', { type: 'date', required: true }), field(draft, 'motif', 'Motif', { maxlength: '120', hint: 'The line under the date.' }),
        field(draft, 'hashtag', 'Hashtag', { maxlength: '60' }), field(draft, 'line', 'First line of the invitation', { maxlength: '160' })],
      logo: () => [emblem()],
      photos: () => [el('p', { class: 'soft' }, 'Press the part of a photo that must always show, such as your faces. Phones and wide screens crop it differently.'),
        el('div', { class: 'shots' }, Object.keys(SLOTS).filter(k => shown(cfg, k)).map(photo))],
      dress: () => [...draft.groups.map(g => el('fieldset', {}, el('legend', {}, g.name), field(g, 'name', 'Group', { maxlength: '60' }),
        g.lines.map(l => field(l, 1, l[0], { tag: 'textarea', rows: '2', maxlength: '400' })),
        el('div', { class: 'colors' }, el('b', {}, 'Colors'), lines(g.fabrics, f => el('div', { class: 'color' }, field(f, 'color', 'Color', { type: 'color' }), field(f, 'name', 'Name', { maxlength: '40' })), 'name', '+ Add a color', () => ({ name: '', color: '#b3bd9f' }), 8)))),
        field(draft, 'avoid', 'What to avoid', { tag: 'textarea', rows: '2', maxlength: '300' })],
      about: () => [
        field(draft, 'line', 'Opening line', { maxlength: '120' }),
        field(draft, 'text', 'Your story', { tag: 'textarea', rows: '7', maxlength: '2000', hint: 'How you met, the proposal, or anything you want guests to know.' })],
      venue: () => [['ceremony', 'Ceremony'], ['reception', 'Reception']].map(([k, title]) => {
        // The map guests will see, so a wrong pin is noticed here first.
        const map = el('div', { class: 'look' }), look = () => { const f = mapFrame(draft[k], title); if (f?.src !== map.firstChild?.src) map.replaceChildren(...(f ? [f] : [])); };
        look();
        return el('fieldset', { onchange: look }, el('legend', {}, title),
          field(draft[k], 'name', 'Venue', { maxlength: '120' }), field(draft[k], 'address', 'Address', { maxlength: '240', hint: 'The map on the site comes from the venue and address.' }), map,
          field(draft[k], 'map', 'Google Maps link (optional)', { maxlength: '2500', placeholder: 'https://', hint: 'For the “Open the map” button. If the pin above is wrong, open the place in Google Maps, choose Share, then Embed a map, and paste the code here.' }));
      }),
      program: () => [el('p', { class: 'soft' }, 'The ceremony and reception times also show beside their addresses and in the invitation. Leave a time empty to show “To follow”.'),
        ...lines(draft.moments, m => el('div', { class: 'moment' }, field(m, 'title', 'What happens', { maxlength: '60' }), field(m, 'time', 'Time', { type: 'time' })), 'title', '+ Add to the program', () => ({ title: '', time: '', at: '' }))],
      rsvp: () => [
        el('div', { class: 'pair' },
          field(draft, 'title', 'Heading', { maxlength: '60' }),
          field(draft, 'deadline', 'Last day to reply', { type: 'date', hint: 'Leave it empty to keep replies open.' }),
          field(draft, 'guestsPerInvite', 'Most people on one invitation', { type: 'number', min: '1', max: '20', required: true, inputmode: 'numeric', hint: 'Counts the names on the invitation and everyone they add.' })),
        el('h4', {}, 'Always asked'), el('p', { class: 'soft' }, 'Who is coming, and how many.'),
        el('h4', {}, 'Ready-made questions'), el('div', { class: 'pair' }, built('diet', 'dietText', 'Food', 'Ask about food', 80), built('pets', 'petText', 'Pets', 'Ask about pets', 120)),
        el('h4', {}, 'Your own questions'), el('p', { class: 'soft' }, 'Asked once for each invitation. The answers show in your guest list and replies.'),
        ...lines(draft.asks, ask, 'q', '+ Add a question', newAsk, 10, READY)],
      questions: () => lines(draft.list, x => el('div', { class: 'ask' }, field(x, 'q', 'Question', { maxlength: '120' }), field(x, 'a', 'Answer', { tag: 'textarea', rows: '2', maxlength: '600' })), 'q', '+ Add a question', () => ({ q: '', a: '' })),
    };

    const form = el('form', { onsubmit: async e => {
      e.preventDefault();
      if (!changed()) return;
      save.disabled = true; error.textContent = '';
      const sent = JSON.stringify(draft);
      try {
        const { value } = await api.saveContent(key, draft);
        ctx.content({ [key]: value });
        // Anything typed while it was saving stays.
        if (JSON.stringify(draft) === sent) { delete drafts[key]; if (form.isConnected) show().textContent = 'Saved. Guests see it now.'; } else touch();
      } catch (x) { save.disabled = false; fail(error, x); }
    } }, el('header', {}, el('div', {}, el('h3', {}, title), el('p', {}, about)), el('a', { class: 'btn small', href: '#' + (SEE[key] || key) }, 'See it on the site')),
      el('div', { class: 'fields f-' + key }, FORMS[key]()), error, foot);
    box.replaceChildren(form);
    tabs.replaceChildren(...GROUPS.map(([name, list]) => el('div', { role: 'group', 'aria-label': name }, el('small', {}, name),
      list.map(([k, t]) => act(t, () => { tab = k; show(true); if (scrollY > main.offsetTop) scrollTo({ top: main.offsetTop, behavior: 'smooth' }); }, { class: drafts[k] && JSON.stringify(drafts[k]) !== JSON.stringify(now[k]()) ? 'unsaved' : '', 'aria-pressed': String(k === tab) })))));
    if (focus) tabs.querySelector('[aria-pressed=true]').focus();
    touch();
    return told;
  }
}
