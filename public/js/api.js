// The one place the site talks to storage.
// preview: keeps everything in this browser. live: calls /api, backed by the private database.
import cfg from '../site.config.js';
import { clean, answers } from './content.js';

async function call(path, method = 'GET', body) {
  let res;
  try {
    res = await fetch('/api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  } catch { throw new Error('No connection. Please try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status });
  return data;
}
const live = {
  invite: code => call('invite?code=' + encodeURIComponent(code)),
  opened: code => call('opened', 'POST', { code }),
  rsvp: (code, reply) => call('rsvp', 'POST', { code, ...reply }),
  content: () => call('content').then(r => r.content),
  saveContent: (section, value) => call('admin/content', 'POST', { section, value }),
  photo: id => '/api/photo?id=' + id,
  addPhoto: data => call('admin/photo', 'POST', { data }),
  notes: () => call('notes').then(r => r.notes),
  addNote: (code, note) => call('notes', 'POST', { code, ...note }),
  login: passcode => call('login', 'POST', { passcode }),
  logout: () => call('logout', 'POST', {}),
  admin: () => call('admin'),
  addInvite: inv => call('admin/invites', 'POST', inv),
  removeInvite: code => call('admin/invites', 'DELETE', { code }),
  hideNote: (id, hidden) => call('admin/notes', 'POST', { id, hidden }),
};

const KEY = 'wedding-preview-2';
let store, open = false;
try { store = JSON.parse(localStorage.getItem(KEY)); } catch { /* private browsing */ }
if (!store?.invites || !store?.notes) store = { invites: [], notes: [] };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* fine without */ } };
const find = code => {
  const inv = store.invites.find(i => i.code === String(code).trim().toUpperCase());
  if (!inv) throw new Error('We couldn’t find that code.');
  return inv;
};
// The dashboard can look at made-up guests instead. They stay in memory and never mix with real replies.
let samples = null;
const desk = () => samples || store, keep = () => { if (!samples) save(); };
const signedIn = () => { if (!open) throw Object.assign(new Error('Please sign in.'), { status: 401 }); };
const left = code => cfg.rsvp.notesPerInvite - store.notes.filter(n => n.code === code).length;
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const preview = {
  // Only in the preview: whoever is trying the page types the names a real invitation would already carry.
  introduce: async names => { const code = newCode(); store.invites.push({ code, label: names[0], guests: names, rsvp: null, created_at: now() }); save(); return { code }; },
  invite: async code => { const i = find(code); return { ...structuredClone(i), notesLeft: left(i.code), closed: !!cfg.rsvp.deadline && Date.now() > Date.parse(`${cfg.rsvp.deadline}T23:59:59${cfg.rsvp.utcOffset}`) }; },
  opened: async code => { find(code).opened_at ||= now(); save(); return {}; },
  rsvp: async (code, reply) => { const i = find(code); i.rsvp = { ...structuredClone(reply), answers: answers(cfg.rsvp, reply.answers, reply.guests.some(g => g.coming)) }; i.replied_at = now(); i.opened_at ||= i.replied_at; save(); return {}; },
  content: async () => structuredClone(store.content || {}),
  saveContent: async (section, value) => { signedIn(); const v = clean[section](value); (store.content ||= {})[section] = v; save(); return { value: structuredClone(v) }; },
  photo: id => 'data:image/jpeg;base64,' + (store.photos?.[id] || ''),
  addPhoto: async data => { signedIn(); const id = (newCode() + newCode() + newCode()).slice(0, 16).toLowerCase(); (store.photos ||= {})[id] = data; save(); return { id }; },
  notes: async () => store.notes.filter(n => !n.hidden).map(({ id, name, text }) => ({ id, name, text })),
  addNote: async (code, { name, text }) => {
    const c = find(code).code;
    if (left(c) < 1) throw new Error('Your three notes are already planted.');
    const id = Math.max(0, ...store.notes.map(n => n.id)) + 1;
    store.notes.push({ id, code: c, name, text, hidden: false }); save();
    return { id, notesLeft: left(c) };
  },
  login: async () => { open = true; return {}; },
  logout: async () => { open = false; return {}; },
  samples: async on => { samples = on ? structuredClone((await import('./samples.js')).default) : null; },
  admin: async () => { signedIn(); return { ...structuredClone(desk()), samples: !!samples }; },
  addInvite: async ({ label, guests }) => {
    signedIn(); samples = null;
    const code = newCode();
    store.invites.unshift({ code, label, guests, rsvp: null, created_at: now() }); save();
    return { code };
  },
  removeInvite: async code => { signedIn(); const d = desk(); d.invites = d.invites.filter(i => i.code !== code); d.notes = d.notes.filter(n => n.code !== code); keep(); return {}; },
  hideNote: async (id, hidden) => { signedIn(); desk().notes.find(n => n.id === id).hidden = hidden; keep(); return {}; },
};
export default cfg.preview ? preview : live;
