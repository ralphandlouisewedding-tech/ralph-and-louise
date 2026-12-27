// Private storage for replies and notes. Runs on Cloudflare Pages with a D1 database.
// The one secret, set in Cloudflare and never in code: COUPLE_PASSCODE
import cfg from '../../public/site.config.js';
import { clean, answers } from '../../public/js/content.js';

const enc = new TextEncoder();
const DAY = 86400;
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...headers },
});
class Stop extends Error { constructor(status, message) { super(message); this.status = status; } }
const str = (v, max, need = true) => {
  const s = typeof v === 'string' ? v.trim().slice(0, max) : '';
  if (need && !s) throw new Stop(400, 'Please fill in every field.');
  return s;
};

// The tables and the key that signs the couple's session are made the first time the site runs.
const TABLES = [
  'CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, label TEXT NOT NULL, guests TEXT NOT NULL, rsvp TEXT, opened_at TEXT, replied_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL REFERENCES invites(code) ON DELETE CASCADE, name TEXT NOT NULL, text TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE INDEX IF NOT EXISTS notes_code ON notes(code)',
  'CREATE TABLE IF NOT EXISTS attempts (who TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS attempts_who ON attempts(who, at)',
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
];
let key = null;
async function setUp(DB) {
  const saved = () => DB.prepare("SELECT value FROM settings WHERE key = 'session'").first();
  let row = await saved().catch(() => null);
  if (!row) {
    await DB.batch(TABLES.map(sql => DB.prepare(sql)));
    const made = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
    await DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('session', ?)").bind(made).run();
    row = await saved();
  }
  // Kept apart from the tables above, so a database that is already in use gets it too.
  await DB.prepare('CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  // Databases made before links were tracked get the column once; the entries stay as they are.
  await DB.prepare('SELECT opened_at FROM invites LIMIT 1').first().catch(() => DB.prepare('ALTER TABLE invites ADD COLUMN opened_at TEXT').run().catch(() => {}));
  return row.value;
}

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Compares two values without revealing where they differ.
async function same(secret, a, b) {
  const [x, y] = await Promise.all([sign(secret, a), sign(secret, b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
// Changing the passcode signs every device out.
const stamp = (env, until) => sign(env.SESSION_SECRET, `couple.${until}.${env.COUPLE_PASSCODE}`);
async function signedIn(request, env) {
  const m = /(?:^|;\s*)couple=(\d+)\.([0-9a-f]{64})/.exec(request.headers.get('cookie') || '');
  if (!m || +m[1] < Date.now() / 1000 || !(await same(env.SESSION_SECRET, m[2], await stamp(env, m[1])))) throw new Stop(401, 'Please sign in.');
}

async function limit(request, env, kind, max, record) {
  const who = await sign(env.SESSION_SECRET, `${kind}.${request.headers.get('cf-connecting-ip') || 'local'}`), now = Math.floor(Date.now() / 1000);
  if (record) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM attempts WHERE at < ?').bind(now - 900),
      env.DB.prepare('INSERT INTO attempts (who, at) VALUES (?, ?)').bind(who, now),
    ]);
    return;
  }
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE who = ? AND at > ?').bind(who, now - 900).first();
  if (row.n >= max) throw new Stop(429, 'Too many tries. Please wait 15 minutes.');
}

async function findInvite(request, env, raw) {
  const code = str(raw, 20).toUpperCase();
  await limit(request, env, 'code', 30);
  const row = await env.DB.prepare('SELECT * FROM invites WHERE code = ?').bind(code).first();
  if (!row) {
    await limit(request, env, 'code', 30, true);
    throw new Stop(404, 'We couldn’t find that code.');
  }
  return { ...row, guests: JSON.parse(row.guests), rsvp: row.rsvp ? JSON.parse(row.rsvp) : null };
}
// How replies work: the couple's own settings, over the ones in the config.
async function rules(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'content.rsvp'").first();
  return { ...cfg.rsvp, ...(row && JSON.parse(row.value)) };
}
const closed = ({ deadline, utcOffset }) => !!deadline && Date.now() > Date.parse(`${deadline}T23:59:59${utcOffset}`);
const notesLeft = async (env, code) => cfg.rsvp.notesPerInvite - (await env.DB.prepare('SELECT COUNT(*) AS n FROM notes WHERE code = ?').bind(code).first()).n;

const routes = {
  async 'GET invite'({ request, env, url }) {
    const i = await findInvite(request, env, url.searchParams.get('code'));
    return json({ code: i.code, label: i.label, guests: i.guests, rsvp: i.rsvp, closed: closed(await rules(env)), notesLeft: await notesLeft(env, i.code) });
  },
  // Sent by the page itself once someone is really looking at it, so link previews in chat apps don't count.
  async 'POST opened'({ request, env, body }) {
    const i = await findInvite(request, env, body.code);
    // The couple trying out a link is not a guest opening it.
    const couple = await signedIn(request, env).then(() => true, () => false);
    if (!couple) await env.DB.prepare('UPDATE invites SET opened_at = CURRENT_TIMESTAMP WHERE code = ? AND opened_at IS NULL').bind(i.code).run();
    return json({ ok: true });
  },
  async 'POST rsvp'({ request, env, body }) {
    const i = await findInvite(request, env, body.code);
    const rsvp = await rules(env);
    if (closed(rsvp)) throw new Stop(403, 'Replies are now closed.');
    // Everyone named on the invitation answers. Whoever comes along with them is added below.
    const guests = i.guests.map(name => {
      const g = Array.isArray(body.guests) && body.guests.find(x => x?.name === name);
      if (!g || typeof g.coming !== 'boolean') throw new Stop(400, `Please answer for ${name}.`);
      return { name, coming: g.coming, diet: g.coming ? str(g.diet, 200, false) : '' };
    });
    const more = guests.some(g => g.coming) && Array.isArray(body.guests) ? body.guests.filter(g => g?.added === true) : [];
    if (more.length && guests.length + more.length > rsvp.guestsPerInvite) throw new Stop(400, `One invitation can bring up to ${Math.max(rsvp.guestsPerInvite, guests.length)} people.`);
    guests.push(...more.map(g => ({ name: str(g.name, 80, false), coming: true, diet: str(g.diet, 200, false), added: true })));
    let pet = null;
    if (rsvp.pets && body.pet && guests.some(g => g.coming)) {
      const count = Math.round(Number(body.pet.count));
      if (!(count >= 1 && count <= 9)) throw new Stop(400, 'Please check the number of pets.');
      pet = { name: str(body.pet.name, 60), type: str(body.pet.type, 60), count };
    }
    let own;
    try { own = answers(rsvp, body.answers, guests.some(g => g.coming)); } catch (e) { throw new Stop(400, e.message); }
    await env.DB.prepare('UPDATE invites SET rsvp = ?, replied_at = CURRENT_TIMESTAMP, opened_at = COALESCE(opened_at, CURRENT_TIMESTAMP) WHERE code = ?').bind(JSON.stringify({ guests, pet, answers: own }), i.code).run();
    return json({ ok: true });
  },
  // What the couple changed on the site. Only keys that start with content. ever leave the settings table.
  async 'GET content'({ env }) {
    const { results } = await env.DB.prepare("SELECT key, value FROM settings WHERE key LIKE 'content.%'").all();
    return json({ content: Object.fromEntries(results.map(r => [r.key.slice(8), JSON.parse(r.value)])) });
  },
  async 'POST admin/content'({ request, env, body }) {
    await signedIn(request, env);
    if (!Object.hasOwn(clean, body.section) || !body.value || typeof body.value !== 'object') throw new Stop(400, 'Not accepted.');
    let value;
    try { value = clean[body.section](body.value); } catch (e) { throw new Stop(400, e.message); }
    await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2').bind('content.' + body.section, JSON.stringify(value)).run();
    // Pictures nobody uses any more make room. Fresh ones may still be waiting for Save.
    if (body.section === 'photos') {
      const logo = await env.DB.prepare("SELECT value FROM settings WHERE key = 'content.logo'").first();
      const used = [...Object.values(value.slots).map(s => s.id), logo ? JSON.parse(logo.value).id : ''];
      await env.DB.prepare(`DELETE FROM photos WHERE created_at < datetime('now', '-1 day') AND id NOT IN (${used.map(() => '?').join()})`).bind(...used).run();
    }
    return json({ value });
  },
  // The couple's own pictures, made small by the browser before they are sent.
  async 'POST admin/photo'({ request, env, body }) {
    await signedIn(request, env);
    if (typeof body.data !== 'string' || !/^(\/9j\/|iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/.test(body.data)) throw new Stop(400, 'Please use a JPG or PNG picture.');
    if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM photos').first()).n >= 60) throw new Stop(403, 'Too many pictures for today. Please try again tomorrow.');
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');
    await env.DB.prepare('INSERT INTO photos (id, data) VALUES (?, ?)').bind(id, body.data).run();
    return json({ id });
  },
  async 'GET photo'({ env, url }) {
    const row = await env.DB.prepare('SELECT data FROM photos WHERE id = ?').bind(str(url.searchParams.get('id'), 16)).first();
    if (!row) throw new Stop(404, 'Not found.');
    const raw = atob(row.data), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Response(bytes, { headers: { 'content-type': row.data[0] === 'i' ? 'image/png' : 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  },
  async 'GET notes'({ env }) {
    const { results } = await env.DB.prepare('SELECT id, name, text FROM notes WHERE hidden = 0 ORDER BY id').all();
    return json({ notes: results });
  },
  async 'POST notes'({ request, env, body }) {
    const i = await findInvite(request, env, body.code);
    // Counted inside the insert, so two quick taps cannot pass the limit.
    const row = await env.DB.prepare('INSERT INTO notes (code, name, text) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM notes WHERE code = ?1) < ?4 RETURNING id')
      .bind(i.code, str(body.name, 40), str(body.text, 140), cfg.rsvp.notesPerInvite).first();
    if (!row) throw new Stop(403, 'All the notes for this invitation are already planted.');
    return json({ id: row.id, notesLeft: await notesLeft(env, i.code) });
  },
  async 'POST login'({ request, env, body }) {
    await limit(request, env, 'login', 8);
    if (!(await same(env.SESSION_SECRET, str(body.passcode, 200), env.COUPLE_PASSCODE))) {
      await limit(request, env, 'login', 8, true);
      throw new Stop(403, 'That passcode is not right.');
    }
    const until = Math.floor(Date.now() / 1000) + 14 * DAY;
    return json({ ok: true }, 200, { 'set-cookie': `couple=${until}.${await stamp(env, until)}; Path=/api; Max-Age=${14 * DAY}; HttpOnly; Secure; SameSite=Strict` });
  },
  async 'POST logout'() {
    return json({ ok: true }, 200, { 'set-cookie': 'couple=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
  },
  async 'GET admin'({ request, env }) {
    await signedIn(request, env);
    const [i, n] = await env.DB.batch([env.DB.prepare('SELECT code, label, guests, rsvp, opened_at, replied_at, created_at FROM invites ORDER BY created_at DESC, rowid DESC'), env.DB.prepare('SELECT id, name, text, hidden FROM notes ORDER BY id DESC')]);
    return json({
      invites: i.results.map(r => ({ ...r, guests: JSON.parse(r.guests), rsvp: r.rsvp ? JSON.parse(r.rsvp) : null })),
      notes: n.results.map(r => ({ ...r, hidden: !!r.hidden })),
    });
  },
  async 'POST admin/invites'({ request, env, body }) {
    await signedIn(request, env);
    const guests = [...new Set((Array.isArray(body.guests) ? body.guests : []).slice(0, 20).map(g => str(g, 80)))];
    if (!guests.length) throw new Stop(400, 'Add at least one name.');
    const label = str(body.label, 80);
    // Six characters keep the link short: about a billion codes, and wrong tries are limited. A code already in use is drawn again.
    for (let n = 0; n < 5; n++) {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
      if (await env.DB.prepare('INSERT INTO invites (code, label, guests) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING code').bind(code, label, JSON.stringify(guests)).first()) return json({ code });
    }
    throw new Error('No free code.');
  },
  async 'DELETE admin/invites'({ request, env, body }) {
    await signedIn(request, env);
    const code = str(body.code, 20);
    await env.DB.batch([env.DB.prepare('DELETE FROM notes WHERE code = ?').bind(code), env.DB.prepare('DELETE FROM invites WHERE code = ?').bind(code)]);
    return json({ ok: true });
  },
  async 'POST admin/notes'({ request, env, body }) {
    await signedIn(request, env);
    await env.DB.prepare('UPDATE notes SET hidden = ? WHERE id = ?').bind(body.hidden ? 1 : 0, Number(body.id)).run();
    return json({ ok: true });
  },
};

export async function onRequest({ request, env: bindings, params }) {
  try {
    if (!bindings.DB || (bindings.COUPLE_PASSCODE || '').length < 4) throw new Stop(503, 'The site is still being set up.');
    key ||= await setUp(bindings.DB);
    const env = { DB: bindings.DB, COUPLE_PASSCODE: bindings.COUPLE_PASSCODE, SESSION_SECRET: key };
    const run = routes[`${request.method} ${[params.route].flat().join('/')}`];
    if (!run) throw new Stop(404, 'Not found.');
    let body = {};
    if (request.method !== 'GET') {
      if (!(request.headers.get('content-type') || '').startsWith('application/json')) throw new Stop(415, 'Not accepted.');
      const text = await request.text();
      if (text.length > (params.route?.at?.(-1) === 'photo' ? 1500000 : 40000)) throw new Stop(413, 'That is too long.');
      try { body = JSON.parse(text); } catch { throw new Stop(400, 'Not accepted.'); }
      if (!body || typeof body !== 'object') throw new Stop(400, 'Not accepted.');
    }
    return await run({ request, env, body, url: new URL(request.url) });
  } catch (e) {
    if (e instanceof Stop) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
}
