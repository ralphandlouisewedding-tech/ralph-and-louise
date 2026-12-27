// The couple's private room. The server checks the passcode; nothing here is readable without it.
import { el } from './util.js';
import cfg from '../site.config.js';
import api from './api.js';
import editor from './editor.js';

export default function couple(root, ctx) {
  let data, page = 'Guest list', first = true, refresh = () => {}; // refresh redraws what the server may have changed
  let show = '', look = '', order = 'new';                             // the guest list: status, search, order
  let only = '', find = '', sort = 'name', down = false;                // the replies: answer, search, column
  const back = () => el('a', { href: '#top' }, 'Back to the site');
  const linkFor = code => `${location.origin}/?i=${code}`;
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
    return { name, invitation: i.label, reply: g ? (g.coming ? 'Coming' : 'Can’t come') : 'Waiting', diet: g?.diet || '', pet: n ? '' : petOf(i) };
  }), ...extras(i).map(g => ({ name: g.name, invitation: i.label, reply: 'Coming', diet: g.diet, pet: '' }))]);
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
  const act = (text, onclick, more) => el('button', { type: 'button', onclick, ...more }, text);

  const PAGES = { 'Guest list': list, Replies: replies, Guestbook: notes, 'Site content': main => editor(main, ctx, act, fail) };
  function render() {
    const main = el('div', { class: 'desk' });
    root.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'rail' }, el('a', { href: '#top', class: 'mono', 'aria-label': 'Back to the site' }),
        el('nav', { 'aria-label': 'Dashboard' }, Object.keys(PAGES).map(p => act(p, () => go(p), { 'aria-current': p === page ? 'page' : null }))),
        el('div', { class: 'leave' }, back(), act('Sign out', async () => { try { await api.logout(); } finally { signIn(); } }))),
      main));
    refresh = () => {};
    PAGES[page](main);
    if (cfg.preview) main.append(el('p', { class: 'samples' }, data.samples ? 'These are sample guests.' : 'Preview.', act(data.samples ? 'Hide samples' : 'Show samples', async () => { await api.samples(!data.samples); await load(); })));
  }

  // ---- the guest list: one row for each invitation, with its own link
  function list(main) {
    const days = Math.ceil((Date.parse(cfg.date + 'T00:00:00' + cfg.rsvp.utcOffset) - Date.now()) / 864e5);
    const sums = el('dl', { class: 'sums' }), share = el('div', { class: 'share', 'aria-hidden': 'true' }), tabs = el('div', { class: 'tabs', role: 'group', 'aria-label': 'Show' });
    const body = el('tbody'), told = el('p', { class: 'soft', role: 'status' }), error = el('p', { class: 'error', role: 'alert' });
    let fresh = '';

    refresh = () => {
      const all = people(), count = r => all.filter(p => p.reply === r).length;
      sums.replaceChildren(...[['Invitations', data.invites.length], ...Object.keys(KIND).map(r => [r, count(r), KIND[r]])].map(([t, n, k]) => el('div', {}, el('dt', { class: k && 'reply ' + k }, t), el('dd', {}, String(n)))));
      share.replaceChildren(...Object.entries(KIND).filter(([r]) => count(r)).map(([r, k]) => el('i', { class: k, style: `flex-grow:${count(r)}` })));
      tabs.replaceChildren(...[['', 'All'], ...Object.entries(STATUS)].map(([k, t]) => act([t, ' ', el('b', {}, String(data.invites.filter(i => !k || statusOf(i) === k).length))], () => { show = k; refresh(); tabs.querySelector('[aria-pressed=true]').focus(); }, { 'aria-pressed': String(show === k) })));
      const q = look.trim().toLowerCase(), last = i => i.replied_at || i.opened_at || '';
      const rows = data.invites.filter(i => (!show || statusOf(i) === show) && (!q || [i.label, ...i.guests, ...extras(i).map(g => g.name)].some(v => v.toLowerCase().includes(q))));
      if (order === 'name') rows.sort((a, b) => a.label.localeCompare(b.label));
      if (order === 'last') rows.sort((a, b) => last(b).localeCompare(last(a)));
      body.replaceChildren(...(rows.length ? rows.map(line) : [el('tr', {}, el('td', { colspan: '6', class: 'empty' }, data.invites.length ? 'No invitations match.' : 'Your list is empty. Type a name above and press Add to make the first link.'))]));
      told.textContent = data.invites.length ? `${rows.length} of ${data.invites.length} invitations` : '';
    };

    function line(i) {
      const s = statusOf(i), pet = petOf(i);
      return el('tr', { class: i.code === fresh ? 'fresh' : null },
        el('th', { scope: 'row' }, i.label),
        el('td', { class: 'state' }, el('span', { class: 'pill ' + s }, STATUS[s]), (i.rsvp || i.opened_at) && el('small', {}, i.rsvp ? `Replied ${when(i.replied_at)}` : when(i.opened_at))),
        el('td', { class: 'party' }, i.rsvp ? [el('b', {}, String(coming(i))), el('span', {}, ' coming')] : el('span', { class: 'none', 'aria-hidden': 'true' }, '–')),
        el('td', {}, el('ul', { class: 'answers' }, i.guests.map(name => {
          const g = answer(i, name), r = g ? (g.coming ? 'Coming' : 'Can’t come') : 'Waiting';
          return el('li', { class: 'reply ' + KIND[r] }, el('span', {}, name, el('small', {}, r, g?.diet && `. ${g.diet}`)));
        }), extras(i).map(g => el('li', { class: 'reply yes' }, el('span', {}, g.name, el('small', {}, 'Added in their reply', g.diet && `. ${g.diet}`)))), pet && el('li', { class: 'reply pet' }, el('span', {}, pet, el('small', {}, 'Pet'))))),
        el('td', { class: 'link' }, act('Link and QR', () => sheet(i), { 'aria-label': `Link and QR for ${i.label}` })),
        el('td', { class: 'end' }, act('Delete', () => remove(i), { 'aria-label': `Delete ${i.label}` })));
    }

    const label = el('input', { id: 'inv-label', maxlength: '80', required: true, autocomplete: 'off', placeholder: 'Santos family' });
    // One line for each name. The first is enough: whoever replies can add the rest of the family.
    const names = el('div', { class: 'people' });
    const nameLine = () => {
      const n = names.children.length, input = el('input', { id: n ? null : 'inv-guests', maxlength: '80', autocomplete: 'off', placeholder: n ? 'Another name' : 'Maria Santos', 'aria-label': n ? `Name ${n + 1}` : null });
      const line = el('div', { class: 'field' }, input, n > 0 && act('Remove', () => { line.remove(); more.hidden = false; more.focus(); }));
      names.append(line); more.hidden = names.children.length >= 20;
      return input;
    };
    const more = act('+ Add another name', () => nameLine().focus());
    nameLine();
    const add = el('button', { class: 'btn full' }, 'Add');
    const form = el('form', { class: 'panel adding', 'aria-label': 'Add an invitation', onsubmit: async e => {
      e.preventDefault(); error.textContent = '';
      const to = label.value.trim(), guests = [...new Set([...names.querySelectorAll('input')].flatMap(n => n.value.split(',')).map(s => s.trim()).filter(Boolean))];
      if (!to) return;
      add.disabled = true;
      try {
        fresh = (await api.addInvite({ label: to, guests: guests.length ? guests : [to] })).code;
        data = await api.admin();
        label.value = ''; names.replaceChildren(); nameLine(); show = look = search.value = ''; order = pick.value = 'new';
        refresh();
        sheet(data.invites.find(i => i.code === fresh), label);
      } catch (x) { fail(error, x); } finally { add.disabled = false; }
    } }, el('label', { class: 'field', for: 'inv-label' }, 'Invitation for', label),
      el('div', { class: 'who' }, el('label', { for: 'inv-guests' }, 'Who replies for them. They add how many are coming.'), names, more), add);

    function remove(i) {
      const wrong = el('p', { class: 'error', role: 'alert' });
      const d = dialog(`Delete ${i.label}?`, el('p', {}, i.rsvp ? 'Their link will stop working. Their reply and guestbook notes will be deleted too.' : 'Their link will stop working.'), wrong,
        el('div', { class: 'row' }, act('Keep', () => d.close(), { class: 'btn' }), act('Delete', async e => {
          e.target.disabled = true;
          try { await api.removeInvite(i.code); d.close(); data = await api.admin(); refresh(); ctx.reloadNotes?.(); } catch (x) { e.target.disabled = false; if (x.status === 401) d.close(); fail(wrong, x); }
        }, { class: 'btn full' })));
    }

    const search = el('input', { type: 'search', placeholder: 'Search names', 'aria-label': 'Search invitations', oninput: () => { look = search.value; refresh(); } });
    search.value = look;
    const pick = el('select', { 'aria-label': 'Order', onchange: () => { order = pick.value; refresh(); } }, [['new', 'Newest first'], ['name', 'By name'], ['last', 'Latest activity']].map(([v, t]) => el('option', { value: v }, t)));
    pick.value = order;
    main.append(
      el('header', { class: 'top' }, el('h2', {}, 'Guest list'), el('p', {}, days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} until ${cfg.dateText}` : cfg.dateText), sums, share),
      form, error, el('div', { class: 'tools' }, tabs, search, pick),
      panel('', el('table', { class: 'roll' },
        el('thead', {}, el('tr', {}, ['Invitation', 'Status', 'How many', 'Guests and answers', 'Their link'].map(t => el('th', { scope: 'col' }, t)), el('th', { scope: 'col' }, el('span', { class: 'sr' }, 'Delete')))),
        body)), told);
    refresh();
  }

  // ---- links and QR codes
  function code(i, size) {
    const q = self.qrcode(0, 'M'); q.addData(linkFor(i.code)); q.make();
    const m = q.getModuleCount(), c = el('canvas', { role: 'img', 'aria-label': `QR code for ${i.label}` }), g = c.getContext('2d');
    c.width = c.height = (m + 8) * size; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.width); g.fillStyle = '#2b0509';
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * size, (y + 4) * size, size, size);
    return c;
  }
  function copier(text, title, more) {
    const b = act(title, async () => {
      try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Copy was blocked'; }
      setTimeout(() => { b.textContent = title; }, 2000);
    }, more);
    return b;
  }
  // A picture to send or print: the names, the code, and who it is for.
  async function card(i) {
    await document.fonts.ready;
    const c = el('canvas', { width: '1000', height: '1300' }), g = c.getContext('2d'), qr = code(i, 16);
    const text = (t, font, y, max = 840) => { let s = font[0]; do g.font = `${s}px ${font[1]}`; while (g.measureText(t).width > max && (s -= 2) > 20); g.fillText(t, 500, y); };
    g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, 1000, 1300);
    g.strokeStyle = '#4f0c16'; g.lineWidth = 2; g.strokeRect(36, 36, 928, 1228);
    g.fillStyle = '#2b0509'; g.textAlign = 'center';
    text(`${cfg.couple.first} & ${cfg.couple.second}`, [130, '"Imperial Script"'], 200);
    text(cfg.dateText, [40, 'Belleza'], 275);
    g.imageSmoothingEnabled = false; g.drawImage(qr, 170, 330, 660, 660);
    text(i.label, [64, 'Belleza'], 1090);
    text('Scan to open your invitation', [34, '"Gilda Display"'], 1160);
    return new Promise(done => c.toBlob(done, 'image/png'));
  }
  function dialog(title, ...kids) {
    const from = document.activeElement;
    const d = el('dialog', { class: 'sheet', 'aria-label': title, onclose: () => { d.remove(); if (from?.isConnected) from.focus(); }, onclick: e => { if (e.target === d) d.close(); } }, el('div', {}, el('h3', {}, title), kids));
    root.append(d); d.showModal();
    return d;
  }
  function sheet(i) {
    const link = linkFor(i.code), file = `${i.label.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'invitation'}-QR.png`;
    const save = act('Save QR code', async () => {
      const url = URL.createObjectURL(await card(i));
      el('a', { href: url, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, { class: 'btn' });
    const send = navigator.share && act('Share', () => navigator.share({ title: `${cfg.couple.first} & ${cfg.couple.second}`, text: `Dear ${i.label}, ${cfg.invitation.line.replace(/^You/, 'you')} ${cfg.couple.first} & ${cfg.couple.second}. Please open your invitation and reply here:`, url: link }).catch(() => {}), { class: 'btn' });
    const d = dialog(i.label, el('p', {}, 'This link is only for them. Send it, or let them scan the code.'), code(i, 8), el('p', { class: 'address' }, cfg.preview ? 'For trying out. Working links come with the live site.' : link),
      el('div', { class: 'row' }, copier(cfg.preview ? i.code : link, cfg.preview ? 'Copy code' : 'Copy link', { class: 'btn full' }), send, save), act('Done', () => d.close(), { class: 'done' }));
  }

  // ---- every person's answer, for the caterer and the seating
  function replies(main) {
    const COLS = [['name', 'Guest'], ['reply', 'Reply'], ['invitation', 'Invitation'], ['diet', 'Allergies or diet'], ['pet', 'Pet']];
    const MORE = { diet: 'With allergies or diet', pet: 'With a pet' };
    const box = el('div'), told = el('p', { class: 'soft', role: 'status' });
    refresh = () => {
      const all = people(), q = find.trim().toLowerCase();
      const rows = all.filter(p => (!only || (MORE[only] ? p[only] : p.reply === only)) && (!q || Object.values(p).some(v => v.toLowerCase().includes(q))))
        .sort((a, b) => (!a[sort] - !b[sort]) || a[sort].localeCompare(b[sort]) * (down ? -1 : 1));   // blanks always last
      box.replaceChildren(table('Replies', COLS.map(([k, t]) => el('th', { scope: 'col', 'aria-sort': sort === k ? (down ? 'descending' : 'ascending') : null },
        act(t, () => { down = sort === k && !down; sort = k; refresh(); box.querySelector('[aria-sort] button').focus(); }))),
      rows.map(p => [p.name, reply(p.reply), p.invitation, p.diet, p.pet]), all.length ? 'No guests match.' : 'No guests yet. Add your first invitation in the guest list.'));
      told.textContent = `${rows.length} of ${all.length} guests`;
    };
    const search = el('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search guests', oninput: () => { find = search.value; refresh(); } });
    search.value = find;
    const pick = el('select', { 'aria-label': 'Reply', onchange: () => { only = pick.value; refresh(); } }, el('option', { value: '' }, 'All replies'), Object.keys(KIND).map(r => el('option', { value: r }, r)), Object.entries(MORE).map(([v, t]) => el('option', { value: v }, t)));
    pick.value = only;
    const copy = act('Copy for Google Sheets', async () => {
      const safe = v => { v = String(v).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(v) ? "'" + v : v; };
      const tsv = [COLS.map(c => c[1]), ...people().map(p => COLS.map(([k]) => p[k]))].map(r => r.map(safe).join('\t')).join('\n');
      try { await navigator.clipboard.writeText(tsv); copy.textContent = 'Copied. Paste it in Sheets'; } catch { copy.textContent = 'Copy was blocked by the browser'; }
    }, { class: 'btn' });
    main.append(el('h2', {}, 'Replies'), el('div', { class: 'tools' }, search, pick, copy), panel('', box), told);
    refresh();
  }

  function notes(main) {
    const error = el('p', { class: 'error', role: 'alert' });
    main.append(el('h2', {}, 'Guestbook'), error, panel('', table('Guestbook', ['From', 'Note', 'On the site', el('th', { scope: 'col' }, el('span', { class: 'sr' }, 'Actions'))], data.notes.map(n => [n.name, n.text,
      el('span', { class: 'reply ' + (n.hidden ? 'wait' : 'yes') }, n.hidden ? 'Hidden' : 'Shown'),
      el('span', { class: 'acts' }, el('button', { type: 'button', onclick: async () => { try { await api.hideNote(n.id, !n.hidden); await load(); ctx.reloadNotes?.(); } catch (x) { fail(error, x); } } }, n.hidden ? 'Show' : 'Hide'))]), 'No notes yet.')));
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
