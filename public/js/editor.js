// The dashboard's page for changing what the site says: story, places, times, the last day to reply, and questions.
import { el } from './util.js';
import cfg from '../site.config.js';
import api from './api.js';
import { mapFrame } from './venue.js';

// What is being typed stays here until it is saved, also when the couple looks at another page first.
const drafts = {};
const now = {
  about: () => ({ line: cfg.about.line || '', text: cfg.about.text || '' }),
  venue: () => Object.fromEntries(['ceremony', 'reception'].map(k => [k, { name: cfg.venue[k].name || '', address: cfg.venue[k].address || '', map: cfg.venue[k].map || '' }])),
  program: () => ({ moments: cfg.program.moments.map(m => ({ title: m.title, time: m.time || '', at: m.at || '' })) }),
  rsvp: () => ({ deadline: cfg.rsvp.deadline || '' }),
  questions: () => ({ list: cfg.questions.map(x => ({ ...x })) }),
};
const TABS = [['about', 'Story'], ['venue', 'Place'], ['program', 'Time'], ['rsvp', 'RSVP'], ['questions', 'Questions']];
let tab = 'about', n = 0;

export default function editor(main, ctx, act, fail) {
  const tabs = el('div', { class: 'tabs', role: 'group', 'aria-label': 'Part of the site' }), box = el('div', { class: 'panel edit' });
  main.append(el('h2', {}, 'Site content'), tabs, box);
  show();

  function show(focus) {
    const key = tab, draft = drafts[key] ||= now[key](), told = el('p', { class: 'soft', role: 'status' }), error = el('p', { class: 'error', role: 'alert' });
    const save = el('button', { class: 'btn full' }, 'Save');
    const changed = () => JSON.stringify(draft) !== JSON.stringify(now[key]());
    const touch = () => { save.disabled = !changed(); told.textContent = changed() ? 'Not saved yet.' : ''; error.textContent = ''; };

    // A label with its box, tied to one value of the draft.
    function field(of, name, label, { hint, tag = 'input', ...props } = {}) {
      const id = 'edit-' + n++, input = el(tag, { id, autocomplete: 'off', oninput: () => { of[name] = input.value; touch(); }, ...props, 'aria-describedby': hint ? id + '-hint' : null });
      input.value = of[name];
      return el('div', { class: 'field' }, el('label', { for: id }, label), input, hint && el('small', { id: id + '-hint' }, hint));
    }
    // A list whose lines can be added, moved up and removed.
    function lines(items, line, name, add, blank) {
      const rows = el('ol', { class: 'lines' });
      const draw = to => {
        rows.replaceChildren(...items.map((item, i) => el('li', {}, line(item), el('div', { class: 'acts' },
          i > 0 && act('Move up', () => { items.splice(i - 1, 0, items.splice(i, 1)[0]); draw(i - 1); touch(); }, { 'aria-label': `Move ${item[name] || 'this'} up` }),
          act('Remove', () => { items.splice(i, 1); draw(Math.min(i, items.length - 1)); touch(); }, { 'aria-label': `Remove ${item[name] || 'this'}` })))));
        more.hidden = items.length >= 20;
        if (to != null) (rows.children[to]?.querySelector('input') || more).focus();
      };
      const more = act(add, () => { items.push(blank()); draw(items.length - 1); touch(); }, { class: 'more' });
      draw();
      return [rows, more];
    }

    const FORMS = {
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
      rsvp: () => [field(draft, 'deadline', 'Last day to reply', { type: 'date', hint: 'Guests cannot reply or change their reply after this day. Leave it empty to keep replies open.' })],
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
    } }, FORMS[key](), error, el('div', { class: 'row' }, save, el('a', { href: '#' + key }, 'See it on the site'), told));
    box.replaceChildren(form);
    tabs.replaceChildren(...TABS.map(([k, t]) => act(t, () => { tab = k; show(true); }, { 'aria-pressed': String(k === tab) })));
    if (focus) tabs.querySelector('[aria-pressed=true]').focus();
    touch();
    return told;
  }
}
