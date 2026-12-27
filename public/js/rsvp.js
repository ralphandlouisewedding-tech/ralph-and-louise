// The envelope. It lifts a little when touched, opens when pressed, and its card rises and becomes the reply form,
// still standing in the open envelope. Sending puts the card back and seals it. The layers in img/envelope come from render/envelope.py.
import { el, calm, clamp, lerp, onFrame } from './util.js';
import api from './api.js';

const W = 1000, H = 1200, OPEN = 40, RISE = 498;       // picture size, last flap frame, how far the card climbs
const CARD = { top: .032, width: .689, ratio: .63 };     // where the risen card sits in the picture
const pictures = {};
const picture = name => pictures[name] ||= Object.assign(new Image(), { src: `img/envelope/${name}.webp` });
const flap = i => picture(String(i).padStart(3, '0'));
const swing = t => (t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
const settle = t => 1 - (1 - t) ** 3;

export default function rsvp(root, cfg, ctx) {
  root.dataset.ink = 'light'; root.dataset.over = 'wine';
  const title = el('h2', { class: 'words' }), canvas = el('canvas', { width: String(W), height: String(H) }), g = canvas.getContext('2d');
  const posies = [0, 1].map(i => el('img', { alt: '', width: '560', height: '560', draggable: 'false', class: 'posy p' + i }));
  const envelope = el('button', { type: 'button', class: 'envelope', 'aria-label': 'Open the envelope', onclick: open }, canvas);
  const hint = el('p', { class: 'hint', 'aria-hidden': 'true' }, 'Tap to open'), letter = el('div', { class: 'letter', tabindex: '-1', hidden: true });
  const cover = el('div', { class: 'cover' }, title, envelope, hint);
  // The open envelope in two layers: the paper stands between them.
  const layer = name => el('img', { alt: '', class: name, width: String(W), height: String(H), draggable: 'false' });
  const rear = layer('rear'), fore = layer('fore'), paper = el('div', { class: 'paper', hidden: true }, rear, letter, fore);
  root.append(...posies, cover, paper);
  let invite = null, moving = false, lifted = 0, risen = 0;

  // ---- drawing
  function draw() {
    const need = risen ? ['back', 'card', 'front'].map(picture) : [flap(Math.round(lifted))];
    const late = need.find(im => !im.complete);
    if (late) { late.addEventListener('load', draw, { once: true }); return; }
    if (need.some(im => !im.naturalWidth)) return;
    g.clearRect(0, 0, W, H);
    if (!risen) { g.drawImage(need[0], 0, 0, W, H); return; }
    const [back, card, front] = need, y = 734 + 22 - RISE * risen; // the card's own centre, for its slight sway
    g.drawImage(back, 0, 0, W, H);
    g.save();
    g.shadowColor = 'rgba(24,3,8,.5)'; g.shadowBlur = 26; g.shadowOffsetY = 9;
    g.translate(W / 2, y); g.rotate(Math.sin(risen * Math.PI) * -.022); g.translate(-W / 2, -y - RISE * risen);
    g.drawImage(card, 0, 0, W, H);
    g.restore();
    g.save();
    g.shadowColor = 'rgba(24,3,8,.42)'; g.shadowBlur = 16; g.shadowOffsetY = -3;
    g.drawImage(front, 0, 0, W, H);
    g.restore();
  }
  let turn = 0;
  const run = (ms, step) => new Promise(done => {
    const mine = ++turn;
    if (calm) { step(1); done(); return; }
    const start = performance.now();
    requestAnimationFrame(function next(now) {
      if (mine !== turn) { done(); return; }
      const t = clamp((now - start) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(next); else done();
    });
  });
  const lift = (to, ms, shape = swing) => { const from = lifted; return run(ms, t => { lifted = lerp(from, to, shape(t)); draw(); }); };
  const rise = (to, ms, shape) => { const from = risen; return run(ms, t => { risen = lerp(from, to, shape(t)); draw(); }); };
  draw();

  // ---- small signs of life: the flap lifts under the pointer, and the paper leans towards it
  const peek = on => { if (!moving && !calm && letter.hidden) lift(on ? 7 : 0, 650, settle); };
  envelope.addEventListener('pointerenter', e => e.pointerType === 'mouse' && peek(true));
  envelope.addEventListener('pointerleave', e => e.pointerType === 'mouse' && peek(false));
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!calm && matchMedia('(hover: hover)').matches) {
    root.addEventListener('pointermove', e => { lean.tx = e.clientX / innerWidth * 2 - 1; lean.ty = e.clientY / innerHeight * 2 - 1; });
    root.addEventListener('pointerleave', () => { lean.tx = lean.ty = 0; });
    onFrame(envelope, dt => {
      const k = Math.min(1, dt * 4), still = moving || !letter.hidden;
      lean.x += ((still ? 0 : lean.tx) - lean.x) * k; lean.y += ((still ? 0 : lean.ty) - lean.y) * k;
      envelope.style.transform = `perspective(1500px) rotateY(${(lean.x * 5).toFixed(2)}deg) rotateX(${(-lean.y * 4).toFixed(2)}deg)`;
      posies.forEach((p, i) => { p.style.translate = `${(lean.x * (i ? 9 : -7)).toFixed(1)}px ${(lean.y * (i ? 7 : -5)).toFixed(1)}px`; });
    });
  }
  const early = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    early.disconnect();
    for (let i = 0; i <= OPEN; i++) flap(i);
    ['back', 'card', 'front'].forEach(picture);
    posies.forEach((p, i) => { p.src = `img/envelope/posy${i}.webp`; });
    rear.src = picture('back').src; fore.src = picture('front').src;
  }, { rootMargin: '150% 0px' });
  early.observe(root);
  // On first sight the flap stirs once, so it reads as something to open.
  const greet = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    greet.disconnect();
    if (calm || moving || !letter.hidden) return;
    await lift(6, 900, settle);
    if (!moving && !envelope.matches(':hover')) lift(0, 900);
  }, { threshold: .7 });
  greet.observe(canvas);

  const PETALS = ['burgundy-2', 'blush-4', 'burgundy-6', 'ivory-9', 'burgundy-3', 'blush-7'].map(n => `img/envelope/petal-${n}.webp`);
  if (!calm) PETALS.forEach(src => { new Image().src = src; });
  function petals() {
    if (calm) return;
    for (let i = 0; i < 14; i++) {
      const p = el('img', { class: 'petal', src: PETALS[i % PETALS.length], alt: '', style: `width:${22 + Math.random() * 26}px` }), side = Math.random() * 2 - 1;
      const w = envelope.offsetWidth, up = -(40 + Math.random() * 150), x = side * w * (.2 + Math.random() * .4), r = Math.random() * 360;
      envelope.append(p);
      p.animate([
        { transform: `translate(${side * w * .2}px,0) rotate(${r}deg) scale(.5)`, opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' },
        { transform: `translate(${x * .8}px,${up}px) rotate(${r + 110 * side}deg) rotateX(60deg)`, opacity: 1, offset: .28, easing: 'cubic-bezier(.45,.05,.7,.8)' },
        { opacity: 1, offset: .8 },
        { transform: `translate(${x * 1.25}px,${w * (.6 + Math.random() * .3)}px) rotate(${r + 420 * side}deg) rotateX(200deg)`, opacity: 0 },
      ], { duration: 2600 + Math.random() * 1800, delay: Math.random() * 260, fill: 'both' }).finished.then(() => p.remove());
    }
  }

  // ---- card and form trade places
  const move = (node, keys, ms, late = 0) => calm ? Promise.resolve() : node.animate(keys, { duration: ms, delay: late, easing: 'cubic-bezier(.45,.05,.15,1)', fill: 'both' }).finished.then(a => a.cancel());
  const asCard = () => {
    const c = canvas.getBoundingClientRect(), l = letter.getBoundingClientRect();
    return { transform: `translate(${c.left + c.width / 2 - l.left - l.width / 2}px,${c.top + c.height * CARD.top - l.top}px) scale(${c.width * CARD.width / l.width})`,
      clipPath: `inset(0 0 ${Math.max(0, 100 - 100 * letter.offsetWidth * CARD.ratio / letter.offsetHeight)}% 0)`, backgroundColor: '#dcd4c6', boxShadow: '0 0 0 rgba(0,0,0,0)' };
  };
  const asForm = { transform: 'none', clipPath: 'inset(-90px)', backgroundColor: '#f1e9db' };
  const stamp = () => letter.querySelector('.stamp') || letter.appendChild(el('span', { class: 'stamp', 'aria-hidden': 'true' }));
  const words = () => [...letter.children].filter(n => !n.classList.contains('stamp'));

  // Where the two layers must be to lie exactly over the drawn envelope.
  const asDrawn = () => {
    const c = canvas.getBoundingClientRect(), r = rear.getBoundingClientRect();
    return { transform: `translate(${c.left - r.left}px,${c.top - r.top}px) scale(${c.width / r.width})` };
  };
  const layers = (from, to, ms) => Promise.all([rear, fore].map(n => move(n, [from, to], ms)));
  // The paper takes over from the drawing, or gives way to it. The cover keeps its place meanwhile, however long the letter is.
  function swap(on) {
    if (on) { const at = cover.offsetTop - parseFloat(getComputedStyle(root).paddingTop); cover.style.alignSelf = 'start'; cover.style.marginTop = `${at}px`; }
    letter.hidden = paper.hidden = !on;
    root.classList.toggle('opened', on);
    if (!on) cover.style.alignSelf = cover.style.marginTop = '';
    canvas.style.visibility = on ? 'hidden' : '';
  }

  // Room for the card above the envelope, clear of the bar at the top.
  let drop = 0;
  const makeRoom = on => {
    const top = canvas.getBoundingClientRect().top - root.getBoundingClientRect().top - drop + canvas.offsetHeight * CARD.top;
    drop = on ? Math.max(0, 84 - top) : 0;
    envelope.style.translate = `0 ${drop}px`;
  };

  async function open() {
    if (moving || !letter.hidden) return;
    moving = true; turn++;
    invitation();
    title.style.opacity = hint.style.opacity = 0;
    if (!calm) { root.scrollIntoView({ behavior: 'smooth' }); await envelope.animate([{ scale: 1 }, { scale: .975 }, { scale: 1 }], { duration: 320, easing: 'ease-in-out' }).finished; }
    makeRoom(true);
    await lift(OPEN, 1500);
    petals();
    await rise(1, 1350, t => settle(swing(t) * .6 + t * .4));
    swap(true);
    const mark = stamp();
    mark.hidden = false;
    move(mark, [{ opacity: 1 }, { opacity: 0 }], 450).then(() => { mark.hidden = true; });
    words().forEach((n, i) => move(n, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], 700, 480 + i * 90));
    const shown = move(letter, [asCard(), asForm], 1150);
    await Promise.all([shown, layers(asDrawn(), { transform: 'none' }, 1150)]);
    cover.classList.add('away');
    letter.focus({ preventScroll: true });
    if (Math.abs(root.getBoundingClientRect().top) > 8) root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    moving = false;
  }
  async function close() {
    moving = true;
    state();
    root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    cover.classList.remove('away');
    const mark = stamp();
    mark.hidden = false;
    move(mark, [{ opacity: 0 }, { opacity: 1 }], 400, 450);
    words().forEach(n => { n.style.opacity = 0; move(n, [{ opacity: 1 }, { opacity: 0 }], 300); });
    await Promise.all([move(letter, [asForm, asCard()], 1050), layers({ transform: 'none' }, asDrawn(), 1050)]);
    draw();
    swap(false);
    if (Math.abs(root.getBoundingClientRect().top) > 8) root.scrollIntoView({ behavior: 'auto' });
    await rise(0, 1100, swing);
    makeRoom(false);
    await lift(0, 1300);
    if (!calm) envelope.animate([{ scale: 1 }, { scale: .97 }, { scale: 1 }], { duration: 380, easing: 'ease-in-out' });
    title.style.opacity = hint.style.opacity = '';
    moving = false;
    envelope.focus({ preventScroll: true });
    ctx.replied?.();
  }
  function state() {
    const done = invite?.rsvp;
    title.textContent = done ? (done.guests.some(x => x.coming) ? 'See you on the lane.' : 'You’ll be missed.') : invite ? `Dear ${invite.label},` : 'You’re invited';
  }
  let n = 0;
  const choose = (options, value, change, required) => {
    const name = 'c' + n++, box = el('span', { class: 'choice' });
    options.forEach(([text, v], k) => {
      const i = el('input', { type: 'radio', name, id: `${name}-${k}`, required, onchange: () => change(v) });
      i.checked = value === v;
      box.append(i, el('label', { for: `${name}-${k}` }, text));
    });
    return box;
  };
  const choice = (yes, no, value, change) => choose([[yes, true], [no, false]], value, change, true);
  // One of the couple's own questions.
  function question(ask, own) {
    const change = v => { own[ask.id] = v; }, value = own[ask.id] || '', text = ask.need ? ask.q : `${ask.q} (optional)`;
    if (ask.kind === 'yes' || ask.kind === 'pick') return el('fieldset', {}, el('legend', {}, text), choose((ask.kind === 'yes' ? ['Yes', 'No'] : ask.options).map(o => [o, o]), value, change, ask.need));
    const long = ask.kind === 'long', id = 'ask-' + ask.id, input = el(long ? 'textarea' : 'input', { id, rows: long && '3', maxlength: long ? '500' : '200', required: ask.need, oninput: () => change(input.value) });
    input.value = value;
    return el('fieldset', {}, el('legend', {}, el('label', { for: id }, text)), el('div', { class: 'field' }, input));
  }
  const busy = async (button, error, work) => {
    button.disabled = true; error.textContent = '';
    try { await work(); } catch (e) { error.textContent = e.message; } finally { button.disabled = false; }
  };

  // The letter turns to another page without closing.
  async function page(write) {
    await Promise.all(words().map(n => move(n, [{ opacity: 1 }, { opacity: 0 }], 220)));
    const before = letter.offsetHeight;
    write();
    const more = letter.offsetHeight - before;
    if (more > 0) { // the paper slides further out
      move(letter, [{ clipPath: `inset(-90px -90px ${more}px)` }, { clipPath: 'inset(-90px)' }], 900);
      layers({ transform: `translateY(${-more}px)` }, { transform: 'none' }, 900);
    }
    words().forEach((n, i) => move(n, [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], 600, i * 70));
    letter.focus({ preventScroll: true });
    if (letter.getBoundingClientRect().top < 0) root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  }

  function invitation() {
    const [one, two] = cfg.couple.full.split(' & '), v = cfg.venue;
    const where = (name, p) => el('div', {}, el('h3', {}, name), el('p', {}, [p.time, p.name, p.address].filter(Boolean).join(', ') || 'Time and venue to follow'));
    letter.replaceChildren(el('div', { class: 'invitation' },
      invite && el('p', { class: 'to' }, `Dear ${invite.label},`),
      el('p', {}, cfg.invitation.line),
      el('h2', {}, el('span', {}, one), el('i', {}, '&'), el('span', {}, two)),
      el('p', { class: 'when' }, cfg.dateText),
      el('div', { class: 'where' }, where('Ceremony', v.ceremony), where('Reception', v.reception)),
      el('p', {}, cfg.couple.hashtag),
      el('button', { type: 'button', class: 'btn full', onclick: () => page(() => invite ? form(invite) : ask()) }, invite?.rsvp ? 'Change my reply' : 'Reply')));
  }

  function ask() {
    const error = el('p', { class: 'error', role: 'alert' }), go = el('button', { class: 'btn full' }, 'Continue');
    const input = (id, more) => el('input', { id, autocomplete: 'off', ...more });
    if (!cfg.preview) {
      const code = input('code', { autocapitalize: 'characters', maxlength: '20', required: true });
      letter.replaceChildren(el('h2', {}, cfg.rsvp.title), el('form', { onsubmit(e) { e.preventDefault(); busy(go, error, () => ctx.open(code.value)); } },
        el('label', { class: 'field', for: 'code' }, 'Code from your invitation', code), error, go));
      return;
    }
    const name = input('own-name', { maxlength: '80', required: true, autocomplete: 'name' }), others = input('other-names', { maxlength: '300' });
    letter.replaceChildren(el('h2', {}, cfg.rsvp.title), el('form', { onsubmit(e) {
      e.preventDefault();
      busy(go, error, async () => {
        const names = [...new Set([name.value, ...others.value.split(',')].map(t => t.trim()).filter(Boolean))];
        if (!names.length) throw new Error('Please add your name.');
        await ctx.open((await api.introduce(names)).code);
      });
    } }, el('label', { class: 'field', for: 'own-name' }, 'Your name', name),
      el('label', { class: 'field', for: 'other-names' }, 'Others on your invitation, separated by commas', others), error, go));
  }

  // How many are coming, with a line for each person added to the names on the invitation.
  function party(guests, extras, change) {
    const total = el('output', { class: 'total', 'aria-live': 'polite' }), rows = el('ul', { class: 'extras' });
    const less = el('button', { type: 'button', 'aria-label': 'One less', onclick: () => remove(extras.length - 1) }, '−');
    const plus = el('button', { type: 'button', 'aria-label': 'Add one more', onclick: () => { extras.push({ name: '', diet: '' }); draw(); show(rows.lastElementChild); } }, '+');
    const set = el('fieldset', { class: 'party' }, el('legend', {}, 'How many of you are coming?'), el('div', { class: 'stepper' }, less, total, plus),
      el('p', { class: 'soft' }, 'Press + for each person coming with you.'), rows);
    const going = () => guests.filter(g => g.coming).length;
    const show = li => { if (!calm) li.animate([{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { duration: 450, easing: 'ease-out' }); };
    function remove(i) { extras.splice(i, 1); draw(); (extras.length ? less : plus).focus({ preventScroll: true }); }
    function draw() {
      rows.replaceChildren(...extras.map((g, i) => {
        const field = (key, text, max) => el('label', { class: 'field', for: `${key}-${i}` }, text, el('input', { id: `${key}-${i}`, maxlength: String(max), autocomplete: 'off', value: g[key], oninput: e => { g[key] = e.target.value; } }));
        return el('li', {}, field('name', 'Name', 80), cfg.rsvp.diet && field('diet', cfg.rsvp.dietText, 200), el('button', { type: 'button', 'aria-label': `Remove ${g.name || `person ${going() + i + 1}`}`, onclick: () => remove(i) }, 'Remove'));
      }));
      count();
    }
    function count() {
      const n = going() + extras.length;
      total.textContent = n; set.hidden = !going() || (!extras.length && guests.length >= cfg.rsvp.guestsPerInvite);
      less.disabled = !extras.length; plus.disabled = guests.length + extras.length >= cfg.rsvp.guestsPerInvite;
      change(n);
    }
    draw();
    return { set, count };
  }

  function form(inv) {
    const reply = {
      guests: inv.guests.map(name => {
        const old = inv.rsvp?.guests.find(g => g.name === name);
        return { name, coming: old ? old.coming : null, diet: old?.diet || '' };
      }),
      extras: (inv.rsvp?.guests || []).filter(g => g.added).map(({ name, diet }) => ({ name, diet })),
      pet: inv.rsvp?.pet ? { ...inv.rsvp.pet } : null,
    };
    const rows = reply.guests.map((g, i) => {
      const diet = el('input', { id: 'diet' + i, maxlength: '200', value: g.diet, oninput: e => { g.diet = e.target.value; } });
      const more = el('label', { class: 'field', for: 'diet' + i }, cfg.rsvp.dietText, diet);
      more.hidden = !cfg.rsvp.diet || !g.coming;
      return el('fieldset', {}, el('legend', {}, g.name), choice('I’ll be there', 'I can’t', g.coming, v => { g.coming = v; more.hidden = !cfg.rsvp.diet || !v; group.count(); pets(); }), more);
    });
    const pet = reply.pet || { name: '', type: '', count: 1 };
    let bring = inv.rsvp ? !!inv.rsvp.pet : null;
    const need = [];
    const field = (key, text, extra = {}) => {
      const input = el('input', { id: 'pet-' + key, maxlength: '60', value: pet[key], oninput: e => { pet[key] = key === 'count' ? +e.target.value : e.target.value; }, ...extra });
      need.push(input);
      return el('label', { class: 'field', for: 'pet-' + key }, text, input);
    };
    const petMore = el('div', { class: 'trio' }, field('name', 'Pet’s name'), field('type', 'Type of pet'), field('count', 'Number of pets', { type: 'number', min: '1', max: '9', inputmode: 'numeric' }));
    const petChoice = choice('Yes, I’ll be bringing my pet!', 'No, just me!', bring, v => { bring = v; pets(); });
    const petSet = el('fieldset', {}, el('legend', {}, cfg.rsvp.petText), petChoice, petMore);
    const group = party(reply.guests, reply.extras, n => { petChoice.lastElementChild.textContent = n > 1 ? 'No, just us!' : 'No, just me!'; });
    const own = Object.fromEntries((inv.rsvp?.answers || []).map(x => [x.id, x.a]));
    const asks = cfg.rsvp.asks.map(ask => [ask, question(ask, own)]);
    function pets() {
      // Some questions are only for those who are coming.
      asks.forEach(([ask, set]) => { set.hidden = set.disabled = ask.going && !reply.guests.some(g => g.coming); });
      const any = cfg.rsvp.pets && reply.guests.some(g => g.coming);
      petSet.hidden = !any;
      petMore.hidden = !(any && bring);
      petChoice.querySelectorAll('input').forEach(i => { i.disabled = !any; });
      need.forEach(i => { i.disabled = petMore.hidden; i.required = !petMore.hidden; });
    }
    pets();
    const error = el('p', { class: 'error', role: 'alert' }), send = el('button', { class: 'btn' }, 'Seal and send');
    letter.replaceChildren(el('h2', {}, cfg.rsvp.title), cfg.rsvp.deadlineText && el('p', { class: 'soft' }, `Kindly reply by ${cfg.rsvp.deadlineText}.`) || '',
      inv.closed ? el('p', {}, 'Replies are now closed. Please message the couple for changes.') : el('form', { onsubmit(e) {
        e.preventDefault();
        busy(send, error, async () => {
          const going = reply.guests.some(g => g.coming);
          const extras = going ? reply.extras.map(g => ({ name: g.name.trim(), coming: true, diet: g.diet.trim(), added: true })) : [];
          const out = { guests: [...reply.guests.map(g => ({ ...g, diet: g.coming ? g.diet.trim() : '' })), ...extras], pet: cfg.rsvp.pets && going && bring ? pet : null, answers: Object.entries(own).map(([id, a]) => ({ id, a })) };
          await api.rsvp(inv.code, out);
          inv.rsvp = { ...out, answers: out.answers.filter(x => x.a) };
          await close();
        });
      } }, rows, group.set, cfg.rsvp.pets && petSet, asks.map(a => a[1]), error, send));
  }

  ctx.onInvite(inv => { invite = inv; state(); if (!letter.hidden) page(() => inv ? form(inv) : ask()); });
}
