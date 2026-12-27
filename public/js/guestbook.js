import { el } from './util.js';
import api from './api.js';

export default function guestbook(root, cfg, ctx) {
  const list = el('ul', { 'aria-live': 'polite' }), more = el('button', { type: 'button', class: 'btn', onclick: () => { shown += 12; draw(); } }, 'More notes');
  const text = el('input', { id: 'note', maxlength: '140', required: true, autocomplete: 'off' });
  const name = el('input', { id: 'note-name', maxlength: '40', required: true, autocomplete: 'off' });
  const error = el('p', { class: 'error', role: 'alert' }), go = el('button', { class: 'btn' }, 'Leave it here');
  const form = el('form', { onsubmit: send }, el('label', { class: 'field', for: 'note' }, 'A few words', text), el('label', { class: 'field', for: 'note-name' }, 'From', name), error, go);
  const locked = el('p', { class: 'soft' }, el('a', { href: '#rsvp' }, 'Open your invitation'), ' to leave a note.');
  root.append(el('div', { class: 'grid' }, el('div', { class: 'side' }, el('h2', { class: 'words' }, 'Leave a note'), form, locked), list));
  let notes = [], invite = null, shown = 6;
  function draw() {
    // newest first
    const some = notes.slice().reverse().slice(0, shown).map(n => el('li', {}, el('p', {}, n.text), el('span', { class: 'soft' }, n.name)));
    if (notes.length > shown) some.push(el('li', {}, more));
    list.replaceChildren(...(some.length ? some : [el('li', { class: 'soft' }, 'Be the first.')]));
  }
  async function send(e) {
    e.preventDefault();
    error.textContent = ''; go.disabled = true;
    try {
      const note = { text: text.value.trim(), name: name.value.trim() };
      if (!note.text || !note.name) throw new Error('Please add a few words and your name.');
      const r = await api.addNote(invite.code, note);
      notes.push({ id: r.id, ...note });
      invite.notesLeft = r.notesLeft;
      form.reset(); draw(); gate();
    } catch (x) { error.textContent = x.message; }
    go.disabled = false;
  }
  const gate = () => { locked.hidden = !!invite; form.hidden = !invite || invite.notesLeft < 1; };
  const show = () => { root.hidden = !invite?.rsvp; };
  ctx.onInvite(i => { invite = i; gate(); show(); });
  ctx.replied = show;
  const load = () => api.notes().then(r => { notes = r; draw(); }).catch(() => { list.replaceChildren(el('li', { class: 'soft' }, 'The notes could not load. Please refresh.')); });
  ctx.reloadNotes = load;
  load();
}
