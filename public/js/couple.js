// The couple's private room. The server checks the passcode; nothing here is readable without it.
import { el } from './util.js';
import cfg from '../site.config.js';
import api from './api.js';

export default function couple(root, ctx) {
  let data, page = 'Overview', first = true;
  let only = '', find = '', sort = 'name', down = false; // how the guest table is filtered and ordered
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
  const people = () => data.invites.flatMap(i => i.guests.map((name, n) => {
    const g = i.rsvp?.guests.find(x => x.name === name);
    return { name, invitation: i.label, reply: g ? (g.coming ? 'Coming' : 'Can’t come') : 'Waiting', diet: g?.diet || '', pet: n ? '' : petOf(i) };
  }));
  const KIND = { Coming: 'yes', 'Can’t come': 'no', Waiting: 'wait' };
  const reply = r => el('span', { class: 'reply ' + KIND[r] }, r);

  // Rows are arrays of cells. The first cell names its row.
  const row = cells => el('tr', {}, cells.map((c, n) => n ? el('td', {}, c || el('span', { class: 'none', 'aria-hidden': 'true' }, '–')) : el('th', { scope: 'row' }, c)));
  const table = (name, heads, rows, empty) => el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': name }, el('table', {},
    el('thead', {}, el('tr', {}, heads.map(h => typeof h === 'string' ? el('th', { scope: 'col' }, h) : h))),
    el('tbody', {}, rows.length ? rows.map(r => Array.isArray(r) ? row(r) : r) : el('tr', {}, el('td', { colspan: String(heads.length), class: 'empty' }, empty)))));
  const panel = (title, ...kids) => el('section', { class: 'panel' }, title && el('h3', {}, title), kids);
  const go = to => { page = to; render(); scrollTo(0, 0); root.querySelector('.rail [aria-current]').focus({ preventScroll: true }); };

  const PAGES = { Overview: overview, Guests: guests, Invitations: invitations, Guestbook: notes };
  function render() {
    const main = el('div', { class: 'desk' }, el('h2', {}, page));
    root.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'rail' }, el('a', { href: '#top', class: 'mono', 'aria-label': 'Back to the site' }),
        el('nav', { 'aria-label': 'Dashboard' }, Object.keys(PAGES).map(p => el('button', { type: 'button', 'aria-current': p === page ? 'page' : null, onclick: () => go(p) }, p))),
        el('div', { class: 'leave' }, back(), el('button', { type: 'button', onclick: async () => { try { await api.logout(); } finally { signIn(); } } }, 'Sign out'))),
      main));
    if (cfg.preview) main.append(el('p', { class: 'samples' }, data.samples ? 'These are sample guests.' : 'Preview.', el('button', { type: 'button', onclick: async () => { await api.samples(!data.samples); await load(); } }, data.samples ? 'Hide samples' : 'Show samples')));
    PAGES[page](main, people());
  }

  function overview(main, all) {
    const count = r => all.filter(p => p.reply === r).length;
    const card = (n, label, kind) => el('button', { type: 'button', class: 'card ' + (kind || ''), onclick: () => { only = kind ? label : ''; find = ''; go('Guests'); } }, el('span', { class: kind && 'reply ' + kind }, label), el('b', {}, String(n)));
    const waiting = data.invites.filter(i => !i.rsvp), diets = all.filter(p => p.diet), pets = all.filter(p => p.pet);
    main.append(
      el('div', { class: 'cards' }, card(all.length, 'Invited'), Object.entries(KIND).map(([r, k]) => card(count(r), r, k))),
      all.length ? el('div', { class: 'share', 'aria-hidden': 'true' }, Object.entries(KIND).filter(([r]) => count(r)).map(([r, k]) => el('i', { class: k, style: `flex-grow:${count(r)}` }))) : '',
      el('div', { class: 'pair' },
        panel('Allergies and diet', table('Allergies and diet', ['Guest', 'Needs'], diets.map(p => [p.name, p.diet]), 'None so far.')),
        panel('Pets', table('Pets', ['Invitation', 'Pet'], pets.map(p => [p.invitation, p.pet]), 'None so far.'))),
      panel('Yet to reply', table('Yet to reply', ['Invitation', 'Guests'], waiting.map(i => [i.label, i.guests.join(', ')]), data.invites.length ? 'Everyone has replied.' : 'No invitations yet.')));
  }

  function guests(main, all) {
    const COLS = [['name', 'Guest'], ['reply', 'Reply'], ['invitation', 'Invitation'], ['diet', 'Allergies or diet'], ['pet', 'Pet']];
    const box = el('div'), told = el('p', { class: 'soft', role: 'status' });
    const draw = () => {
      const q = find.trim().toLowerCase();
      const rows = all.filter(p => (!only || p.reply === only) && (!q || Object.values(p).some(v => v.toLowerCase().includes(q))))
        .sort((a, b) => (!a[sort] - !b[sort]) || a[sort].localeCompare(b[sort]) * (down ? -1 : 1));   // blanks always last
      box.replaceChildren(table('Guests', COLS.map(([k, t]) => el('th', { scope: 'col', 'aria-sort': sort === k ? (down ? 'descending' : 'ascending') : null },
        el('button', { type: 'button', onclick: () => { down = sort === k && !down; sort = k; draw(); box.querySelector('[aria-sort] button').focus(); } }, t))),
      rows.map(p => [p.name, reply(p.reply), p.invitation, p.diet, p.pet]), all.length ? 'No guests match.' : 'No guests yet. Add your first invitation.'));
      told.textContent = `${rows.length} of ${all.length} guests`;
    };
    const search = el('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search guests', oninput: () => { find = search.value; draw(); } });
    search.value = find;
    const pick = el('select', { 'aria-label': 'Reply', onchange: () => { only = pick.value; draw(); } }, el('option', { value: '' }, 'All replies'), Object.keys(KIND).map(r => el('option', { value: r }, r)));
    pick.value = only;
    const copy = el('button', { type: 'button', class: 'btn', onclick: async () => {
      const safe = v => { v = String(v).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(v) ? "'" + v : v; };
      const tsv = [COLS.map(c => c[1]), ...all.map(p => COLS.map(([k]) => p[k]))].map(r => r.map(safe).join('\t')).join('\n');
      try { await navigator.clipboard.writeText(tsv); copy.textContent = 'Copied. Paste it in Sheets'; } catch { copy.textContent = 'Copy was blocked by the browser'; }
    } }, 'Copy for Google Sheets');
    main.append(el('div', { class: 'tools' }, search, pick, copy), panel('', box), told);
    draw();
  }

  function invitations(main) {
    const label = el('input', { id: 'inv-label', maxlength: '80', required: true, placeholder: 'Santos family' });
    const names = el('textarea', { id: 'inv-guests', rows: '3', required: true, placeholder: 'One name per line' });
    const error = el('p', { class: 'error', role: 'alert' });
    const rows = data.invites.flatMap(i => {
      const more = el('tr', { hidden: true }), box = el('td', { colspan: '4', class: 'qr' });
      more.append(box);
      const copy = el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(cfg.preview ? i.code : linkFor(i.code)); copy.textContent = 'Copied'; } catch { copy.textContent = i.code; } } }, cfg.preview ? 'Copy code' : 'Copy link');
      const qr = el('button', { type: 'button', 'aria-expanded': 'false', onclick() {
        more.hidden = !more.hidden; qr.setAttribute('aria-expanded', String(!more.hidden));
        if (more.hidden) return;
        const q = self.qrcode(0, 'M'); q.addData(linkFor(i.code)); q.make();
        const c = el('canvas', { role: 'img', 'aria-label': `QR code for ${i.label}` }), m = q.getModuleCount(), g = c.getContext('2d');
        c.width = c.height = (m + 8) * 8; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.width); g.fillStyle = '#2c1a17';
        for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
        box.replaceChildren(c, cfg.preview ? el('p', { class: 'soft' }, 'For trying out. Working codes come with the live site.') : '');
      } }, 'QR code');
      let sure = false;
      const del = el('button', { type: 'button', onclick: async () => {
        if (!sure) { sure = true; del.textContent = 'Remove it and its reply?'; return; }
        try { await api.removeInvite(i.code); await load(); ctx.reloadNotes?.(); } catch (x) { fail(error, x); }
      } }, 'Remove');
      return [row([i.label, el('span', { class: 'reply ' + (i.rsvp ? 'yes' : 'wait') }, i.rsvp ? 'Replied' : 'Waiting'), i.guests.join(', '), el('span', { class: 'acts' }, copy, qr, del)]), more];
    });
    main.append(panel('Add an invitation', el('form', { class: 'add', onsubmit: async e => {
      e.preventDefault(); error.textContent = '';
      const list = [...new Set(names.value.split('\n').map(s => s.trim()).filter(Boolean))];
      try {
        if (!list.length) throw new Error('Add at least one name.');
        await api.addInvite({ label: label.value.trim(), guests: list }); await load();
      } catch (x) { fail(error, x); }
    } }, el('label', { class: 'field', for: 'inv-label' }, 'Invitation for', label), el('label', { class: 'field', for: 'inv-guests' }, 'Names invited', names), el('button', { class: 'btn full' }, 'Add')), error),
    panel('', table('Invitations', ['Invitation', 'Reply', 'Guests', el('th', { scope: 'col' }, el('span', { class: 'sr' }, 'Actions'))], rows, 'No invitations yet.')));
  }

  function notes(main) {
    const error = el('p', { class: 'error', role: 'alert' });
    main.append(error, panel('', table('Guestbook', ['From', 'Note', 'On the site', el('th', { scope: 'col' }, el('span', { class: 'sr' }, 'Actions'))], data.notes.map(n => [n.name, n.text,
      el('span', { class: 'reply ' + (n.hidden ? 'wait' : 'yes') }, n.hidden ? 'Hidden' : 'Shown'),
      el('span', { class: 'acts' }, el('button', { type: 'button', onclick: async () => { try { await api.hideNote(n.id, !n.hidden); await load(); ctx.reloadNotes?.(); } catch (x) { fail(error, x); } } }, n.hidden ? 'Show' : 'Hide'))]), 'No notes yet.')));
  }
  return () => load().catch(signIn);
}
