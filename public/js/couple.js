// The couple's private room. The server checks the passcode; nothing here is readable without it.
import { el } from './util.js';
import cfg from '../site.config.js';
import api from './api.js';
import editor from './editor.js';
import { qr, card } from './qr.js';

export default function couple(root, ctx) {
  let data, page = 'Guest list', first = true, refresh = () => {}; // refresh redraws what the server may have changed
  let look = '', order = 'new';                                         // the guest list: search, order,
  const sieve = { status: '', need: '', size: '' }, opened = new Set();  // filters, and the rows folded open
  let only = '', find = '', sort = 'name', down = false;                // the replies: answer, search, column
  const back = () => el('a', { href: '#top' }, 'Back to the site');
  const linkFor = code => `${location.origin}/${code}`;
  const fail = (box, e) => { if (e.status === 401) signIn(); else box.textContent = e.message; };

  function signIn() {
    const pass = el('input', { id: 'passcode', type: 'password', autocomplete: 'current-password', required: !cfg.preview });
    const error = el('p', { class: 'error', role: 'alert' });
    root.replaceChildren(el('div', { class: 'door' }, el('div', { class: 'pass' }, el('span', { class: 'mono' }),
      el('h2', {}, `${cfg.couple.first} & ${cfg.couple.second}`),
      el('form', { onsubmit: async e => {
        e.preventDefault(); error.textContent = '';
        try {
          await api.login(pass.value); pass.value = '';
          await load();
          if (cfg.preview && first && !data.invites.length) { await api.samples(true); await load(); }
          first = false;
        } catch (x) { error.textContent = x.message; }
      } }, cfg.preview ? el('p', { class: 'soft' }, 'Preview. No passcode needed yet.') : el('label', { class: 'field', for: 'passcode' }, 'Passcode', pass), error,
      el('button', { class: 'btn full' }, 'Open')), back())));
  }
  async function load() { data = await api.admin(); render(); }

  // Every invited person, with their answer.
  const petOf = i => i.rsvp?.pet ? `${i.rsvp.pet.name}, ${i.rsvp.pet.type.toLowerCase()}${i.rsvp.pet.count > 1 ? ` × ${i.rsvp.pet.count}` : ''}` : '';
  const answer = (i, name) => i.rsvp?.guests.find(g => !g.added && g.name === name);
  const extras = i => (i.rsvp?.guests || []).filter(g => g.added).map(g => ({ ...g, name: g.name || `Guest of ${i.label}` }));
  const coming = i => i.rsvp.guests.filter(g => g.coming).length;
  const people = () => data.invites.flatMap(i => [...i.guests.map((name, n) => {
    const g = answer(i, name);
    return { name, invitation: i.label, reply: g ? (g.coming ? 'Coming' : 'Can’t come') : 'Waiting', diet: g?.diet || '', pet: n ? '' : petOf(i), ...(!n && Object.fromEntries((i.rsvp?.answers || []).map(x => [x.id, x.a]))) };
  }), ...extras(i).map(g => ({ name: g.name, invitation: i.label, reply: 'Coming', diet: g.diet, pet: '' }))]);
  // The couple's own questions, also those they removed after someone answered.
  const asked = () => [...new Map([...data.invites.flatMap(i => i.rsvp?.answers || []), ...cfg.rsvp.asks].map(x => [x.id, x.q]))];
  const KIND = { Coming: 'yes', 'Can’t come': 'no', Waiting: 'wait' };
  const reply = r => el('span', { class: 'reply ' + KIND[r] }, r);

  // Where an invitation is on its way: from sent to answered.
  const STATUS = { new: 'Not opened', seen: 'Opened', yes: 'Accepted', no: 'Declined' };
  const statusOf = i => i.rsvp ? (i.rsvp.guests.some(g => g.coming) ? 'yes' : 'no') : i.opened_at ? 'seen' : 'new';
  const when = t => t ? new Date(t.replace(' ', 'T') + 'Z').toLocaleString('en-PH', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

  // Rows are arrays of cells. The first cell names its row.
  const row = cells => el('tr', {}, cells.map((c, n) => n ? el('td', {}, c || el('span', { class: 'none', 'aria-hidden': 'true' }, '–')) : el('th', { scope: 'row' }, c)));
  const table = (name, heads, rows, empty) => el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': name }, el('table', {},
    el('thead', {}, el('tr', {}, heads.map(h => typeof h === 'string' ? el('th', { scope: 'col' }, h) : h))),
    el('tbody', {}, rows.length ? rows.map(row) : el('tr', {}, el('td', { colspan: String(heads.length), class: 'empty' }, empty)))));
  const panel = (title, ...kids) => el('section', { class: 'panel' }, title && el('h3', {}, title), kids);
  const go = to => { page = to; render(); scrollTo(0, 0); root.querySelector('.rail [aria-current]').focus({ preventScroll: true }); };
  const act = (text, onclick, more) => el('button', { type: 'button', class: 'btn small', onclick, ...more }, text);

  const PAGES = { 'Guest list': list, Replies: replies, Guestbook: notes, 'Site content': main => editor(main, ctx, act, fail) };
  function render() {
    const main = el('div', { class: 'desk' });
    root.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'rail' }, el('a', { href: '#top', class: 'mono', 'aria-label': 'Back to the site' }),
        el('nav', { 'aria-label': 'Dashboard' }, Object.keys(PAGES).map(p => act(p, () => go(p), { class: '', 'aria-current': p === page ? 'page' : null }))),
        el('div', { class: 'leave' }, back(), act('Sign out', async () => { try { await api.logout(); } finally { signIn(); } }, { class: '' }))),
      main));
    refresh = () => {};
    PAGES[page](main);
    if (cfg.preview) main.append(el('p', { class: 'samples' }, data.samples ? 'These are sample guests.' : 'Preview.', act(data.samples ? 'Hide samples' : 'Show samples', async () => { await api.samples(!data.samples); await load(); })));
  }

  // ---- the guest list: one row for each invitation, with its own link
  function list(main) {
    const days = Math.ceil((Date.parse(cfg.date + 'T00:00:00' + cfg.rsvp.utcOffset) - Date.now()) / 864e5);
    const sums = el('dl', { class: 'sums' }), share = el('div', { class: 'share', 'aria-hidden': 'true' });
    const body = el('tbody'), told = el('p', { class: 'soft', role: 'status' }), error = el('p', { class: 'error', role: 'alert' });
    let fresh = '';

    const size = i => i.rsvp ? coming(i) : i.guests.length, last = i => i.replied_at || i.opened_at || '';
    const FILTERS = {
      status: ['Any status', Object.entries(STATUS).map(([k, t]) => [k, t, i => statusOf(i) === k])],
      need: ['Any answer', [['diet', 'With allergies or diet', i => i.rsvp?.guests.some(g => g.diet)], ['pet', 'With a pet', i => i.rsvp?.pet], ['more', 'Added companions', i => extras(i).length],
        ['part', 'Some can’t come', i => i.rsvp && coming(i) && i.rsvp.guests.some(g => !g.coming)]]],
      size: ['Any group size', [['1', '1 person', i => size(i) === 1], ['2', '2 to 4 people', i => size(i) > 1 && size(i) < 5], ['5', '5 or more', i => size(i) > 4]]],
    };
    const ORDER = { new: ['Newest first', () => 0], old: ['Oldest first', null], name: ['Name, A to Z', (a, b) => a.label.localeCompare(b.label)], last: ['Latest activity', (a, b) => last(b).localeCompare(last(a))], size: ['Most guests', (a, b) => size(b) - size(a)] };

    refresh = () => {
      const all = people(), count = r => all.filter(p => p.reply === r).length;
      sums.replaceChildren(...[['Invitations', data.invites.length], ...Object.keys(KIND).map(r => [r, count(r), KIND[r]])].map(([t, n, k]) => el('div', {}, el('dt', { class: k && 'reply ' + k }, t), el('dd', {}, String(n)))));
      share.replaceChildren(...Object.entries(KIND).filter(([r]) => count(r)).map(([r, k]) => el('i', { class: k, style: `flex-grow:${count(r)}` })));
      for (const [k, [any, options]] of Object.entries(FILTERS)) {
        picks[k].replaceChildren(el('option', { value: '' }, any), ...options.map(([v, t, test]) => el('option', { value: v }, `${t} (${data.invites.filter(test).length})`)));
        picks[k].value = sieve[k]; picks[k].classList.toggle('on', !!sieve[k]);
      }
      const q = look.trim().toLowerCase();
      const rows = data.invites.filter(i => Object.entries(FILTERS).every(([k, [, options]]) => !sieve[k] || options.find(o => o[0] === sieve[k])[2](i))
        && (!q || [i.label, i.code, ...i.guests, ...extras(i).map(g => g.name)].some(v => v.toLowerCase().includes(q))));
      if (order === 'old') rows.reverse(); else rows.sort(ORDER[order][1]);
      body.replaceChildren(...(rows.length ? rows.flatMap(line) : [el('tr', {}, el('td', { colspan: '6', class: 'empty' }, data.invites.length ? 'No invitations match. Try another search or clear the filters.' : 'Your list is empty. Type a name above and press Add to make the first link.'))]));
      clear.hidden = !q && !Object.values(sieve).some(Boolean);
      told.textContent = data.invites.length ? `${rows.length} of ${data.invites.length} invitations` : '';
    };

    function line(i) {
      const s = statusOf(i), pet = petOf(i), more = extras(i), isOpen = opened.has(i.code), id = 'who-' + i.code;
      const tags = [i.rsvp?.guests.some(g => g.diet) && 'Diet', pet && 'Pet'].filter(Boolean).map(t => el('span', { class: 'tag-s' }, t));
      const toggle = act(i.label, () => { if (!opened.delete(i.code)) opened.add(i.code); refresh(); body.querySelector(`[aria-controls="${id}"]`)?.focus(); }, { class: 'fold', 'aria-expanded': String(isOpen), 'aria-controls': id });
      const row = el('tr', { class: i.code === fresh ? 'fresh' : null },
        el('th', { scope: 'row' }, toggle),
        el('td', { class: 'state' }, el('span', { class: 'pill ' + s }, STATUS[s])),
        el('td', { class: 'num' }, i.rsvp ? String(coming(i)) : el('span', { class: 'none' }, '–')),
        el('td', { class: 'names-s' }, el('div', {}, el('span', {}, [...i.guests, ...more.map(g => g.name)].join(', ')), tags)),
        el('td', { class: 'when-s' }, when(last(i)) || el('span', { class: 'none' }, '–')),
        el('td', { class: 'end' }, el('div', {}, act('Link and QR', () => sheet(i), { 'aria-label': `Link and QR for ${i.label}` }), act('Delete', () => remove(i), { class: 'btn small bad', 'aria-label': `Delete ${i.label}` }))));
      if (!isOpen) return [row];
      const person = (name, r, note) => el('li', { class: 'reply ' + (KIND[r] || 'pet') }, el('span', {}, name, el('small', {}, r, note && `. ${note}`)));
      return [row, el('tr', { class: 'fold-out', id }, el('td', { colspan: '6' }, el('ul', { class: 'answers' },
        i.guests.map(name => { const g = answer(i, name); return person(name, g ? (g.coming ? 'Coming' : 'Can’t come') : 'Waiting', g?.diet); }),
        more.map(g => person(g.name, 'Coming', ['Added in their reply', g.diet].filter(Boolean).join('. '))), pet && person(pet, 'Pet')),
        i.rsvp?.answers?.length > 0 && el('dl', { class: 'said' }, i.rsvp.answers.map(x => el('div', {}, el('dt', {}, x.q), el('dd', {}, x.a))))))];
    }

    const label = el('input', { id: 'inv-label', maxlength: '80', required: true, autocomplete: 'off', placeholder: 'Santos family' });
    // One line for each name. The first is enough: whoever replies can add the rest of the family.
    const names = el('div', { class: 'people' });
    const nameLine = () => {
      const n = names.children.length, input = el('input', { id: n ? null : 'inv-guests', maxlength: '80', autocomplete: 'off', placeholder: n ? 'Another name' : 'Maria Santos', 'aria-label': n ? `Name ${n + 1}` : null });
      const row = el('div', {}, input, n > 0 && act('Remove', () => { row.remove(); more.hidden = false; more.focus(); }));
      names.append(row); more.hidden = names.children.length >= 20;
      return input;
    };
    const more = act('+ Add another name', () => nameLine().focus());
    nameLine();
    const add = el('button', { class: 'btn full' }, 'Add guest');
    const form = el('form', { class: 'panel adding', 'aria-label': 'Add an invitation', onsubmit: async e => {
      e.preventDefault(); error.textContent = '';
      const to = label.value.trim(), guests = [...new Set([...names.querySelectorAll('input')].flatMap(n => n.value.split(',')).map(s => s.trim()).filter(Boolean))];
      if (!to) return;
      add.disabled = true;
      try {
        fresh = (await api.addInvite({ label: to, guests: guests.length ? guests : [to] })).code;
        data = await api.admin();
        label.value = ''; names.replaceChildren(); nameLine(); reset();
        sheet(data.invites.find(i => i.code === fresh));
      } catch (x) { fail(error, x); } finally { add.disabled = false; }
    } }, el('div', { class: 'field' }, el('label', { for: 'inv-label' }, 'Invitation for'), label),
      el('div', { class: 'field' }, el('label', { for: 'inv-guests' }, 'Who replies for them. They add how many are coming.'), names, more), add);

    function remove(i) {
      const wrong = el('p', { class: 'error', role: 'alert' });
      const d = dialog(`Delete ${i.label}?`, el('p', {}, i.rsvp ? 'Their link will stop working. Their reply and guestbook notes will be deleted too.' : 'Their link will stop working.'), wrong,
        el('div', { class: 'foot' }, act('Keep', () => d.close(), { class: 'btn' }), act('Delete', async e => {
          e.target.disabled = true;
          try { await api.removeInvite(i.code); d.close(); data = await api.admin(); refresh(); ctx.reloadNotes?.(); } catch (x) { e.target.disabled = false; if (x.status === 401) d.close(); fail(wrong, x); }
        }, { class: 'btn full' })));
    }

    const search = el('input', { type: 'search', placeholder: 'Search a name or code', 'aria-label': 'Search invitations', oninput: () => { look = search.value; refresh(); } });
    search.value = look;
    const picks = Object.fromEntries(Object.entries({ status: 'Status', need: 'Answer', size: 'Group size' }).map(([k, t]) => [k, el('select', { 'aria-label': t, onchange: e => { sieve[k] = e.target.value; refresh(); } })]));
    const pick = el('select', { 'aria-label': 'Order', onchange: () => { order = pick.value; refresh(); } }, Object.entries(ORDER).map(([v, [t]]) => el('option', { value: v }, t)));
    pick.value = order;
    const reset = () => { look = search.value = ''; order = pick.value = 'new'; for (const k in sieve) sieve[k] = ''; refresh(); };
    const clear = act('Clear', () => { reset(); search.focus(); }, { class: 'btn' });
    main.append(
      el('header', { class: 'top' }, el('h2', {}, 'Guest list'), el('p', {}, days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} until ${cfg.dateText}` : cfg.dateText), sums, share),
      form, error, el('div', { class: 'tools' }, search, Object.values(picks), pick, clear),
      panel('', el('table', { class: 'roll' },
        el('thead', {}, el('tr', {}, [['Invitation'], ['Status'], ['Coming', 'num'], ['Guests'], ['Last activity']].map(([t, c]) => el('th', { scope: 'col', class: c }, t)), el('th', { scope: 'col' }, el('span', { class: 'sr' }, 'Actions')))),
        body)), told);
    refresh();
  }

  // ---- links and QR codes
  function copier(text, title, more) {
    const b = act(title, async () => {
      try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Copy was blocked'; }
      setTimeout(() => { b.textContent = title; }, 2000);
    }, more);
    return b;
  }
  function dialog(title, ...kids) {
    const from = document.activeElement;
    const d = el('dialog', { class: 'sheet', 'aria-label': title, onclose: () => { d.remove(); if (from?.isConnected) from.focus(); }, onclick: e => { if (e.target === d) d.close(); } },
      el('div', {}, el('header', {}, el('h3', {}, title), act('×', () => d.close(), { class: 'close', 'aria-label': 'Close' })), kids));
    root.append(d); d.showModal();
    return d;
  }
  function sheet(i) {
    const link = linkFor(i.code), file = `${i.label.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'invitation'}-QR.png`;
    const save = act('Save QR picture', async () => {
      const url = URL.createObjectURL(await card(link, i.label, cfg));
      el('a', { href: url, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, { class: 'btn' });
    const send = navigator.share && act('Share', () => navigator.share({ title: `${cfg.couple.first} & ${cfg.couple.second}`, text: `Dear ${i.label}, ${cfg.invitation.line.replace(/^You/, 'you')} ${cfg.couple.first} & ${cfg.couple.second}. Please open your invitation and reply here:`, url: link }).catch(() => {}), { class: 'btn' });
    const d = dialog(i.label, el('div', { class: 'pass-on' }, el('div', { class: 'qr' }, qr(link, 460, `QR code for ${i.label}`)),
      el('div', { class: 'ways' }, el('span', { class: 'pill ' + statusOf(i) }, STATUS[statusOf(i)]), el('p', {}, 'This link is only for them. Send it, or let them scan the code.'),
        el('div', { class: 'address' }, link.replace(/^https?:\/\//, '')),
        el('div', { class: 'row' }, copier(link, 'Copy link', { class: 'btn full' }), send, save))));
    return d;
  }

  // ---- every person's answer, for the caterer and the seating
  function replies(main) {
    const cols = () => [['name', 'Guest'], ['reply', 'Reply'], ['invitation', 'Invitation'], ['diet', 'Allergies or diet'], ['pet', 'Pet'], ...asked()];
    const MORE = { diet: 'With allergies or diet', pet: 'With a pet' };
    const box = el('div'), told = el('p', { class: 'soft', role: 'status' });
    refresh = () => {
      const COLS = cols(), all = people().map(p => Object.fromEntries(COLS.map(([k]) => [k, p[k] || '']))), q = find.trim().toLowerCase();
      if (!COLS.some(c => c[0] === sort)) sort = 'name';
      const rows = all.filter(p => (!only || (MORE[only] ? p[only] : p.reply === only)) && (!q || Object.values(p).some(v => v.toLowerCase().includes(q))))
        .sort((a, b) => (!a[sort] - !b[sort]) || a[sort].localeCompare(b[sort]) * (down ? -1 : 1));   // blanks always last
      box.replaceChildren(table('Replies', COLS.map(([k, t]) => el('th', { scope: 'col', 'aria-sort': sort === k ? (down ? 'descending' : 'ascending') : null },
        act(t, () => { down = sort === k && !down; sort = k; refresh(); box.querySelector('[aria-sort] button').focus(); }, { class: '' }))),
      rows.map(p => COLS.map(([k]) => k === 'reply' ? reply(p.reply) : p[k])), all.length ? 'No guests match.' : 'No guests yet. Add your first invitation in the guest list.'));
      told.textContent = `${rows.length} of ${all.length} guests`;
    };
    const search = el('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search guests', oninput: () => { find = search.value; refresh(); } });
    search.value = find;
    const pick = el('select', { 'aria-label': 'Reply', onchange: () => { only = pick.value; refresh(); } }, el('option', { value: '' }, 'All replies'), Object.keys(KIND).map(r => el('option', { value: r }, r)), Object.entries(MORE).map(([v, t]) => el('option', { value: v }, t)));
    pick.value = only;
    const copy = act('Copy for Google Sheets', async () => {
      const safe = v => { v = String(v).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(v) ? "'" + v : v; };
      const COLS = cols(), tsv = [COLS.map(c => c[1]), ...people().map(p => COLS.map(([k]) => p[k] || ''))].map(r => r.map(safe).join('\t')).join('\n');
      try { await navigator.clipboard.writeText(tsv); copy.textContent = 'Copied. Paste it in Sheets'; } catch { copy.textContent = 'Copy was blocked by the browser'; }
    }, { class: 'btn' });
    main.append(el('h2', {}, 'Replies'), el('div', { class: 'tools' }, search, pick, copy), panel('', box), told);
    refresh();
  }

  function notes(main) {
    const error = el('p', { class: 'error', role: 'alert' });
    main.append(el('h2', {}, 'Guestbook'), error, panel('', table('Guestbook', ['From', 'Note', 'On the site', el('th', { scope: 'col' }, el('span', { class: 'sr' }, 'Actions'))], data.notes.map(n => [n.name, n.text,
      el('span', { class: 'reply ' + (n.hidden ? 'wait' : 'yes') }, n.hidden ? 'Hidden' : 'Shown'),
      el('span', { class: 'acts' }, act(n.hidden ? 'Show' : 'Hide', async () => { try { await api.hideNote(n.id, !n.hidden); await load(); ctx.reloadNotes?.(); } catch (x) { fail(error, x); } }))]), 'No notes yet.')));
  }
  // Opens and replies show up by themselves while the dashboard is on screen.
  async function update() {
    if (document.hidden || root.hidden || !root.querySelector('.board') || root.querySelector('dialog')) return;
    try {
      const next = await api.admin(), changed = JSON.stringify(next) !== JSON.stringify(data);
      // Never redraw under someone's fingers: a focused row button keeps its place until the next round.
      if (!changed || root.querySelector('dialog') || document.activeElement?.closest('#couple tbody')) return;
      data = next; refresh();
    } catch (e) { if (e.status === 401) signIn(); }
  }
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', update);
  return () => load().catch(signIn);
}
